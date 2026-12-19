import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import {
  type AuthenticatedRequest,
  createInitials,
  hashPassword,
  optionalAuth,
  requireAdmin,
  requireAuth,
  safeMediaUrl,
  safeNumber,
  safeString,
  signJwt,
  verifyPassword,
} from './server/auth.ts';
import {
  awardOrderEcoPoints,
  buildLeaderboard,
  creditEcoTransaction,
  evaluateBadges,
  getEcoLevel,
  pointsPerKgForCategory,
} from './server/eco.ts';
import { getDb, initDatabase, isMongoActive, saveDb } from './server/store.ts';
import type {
  CraftProductRecord,
  OrderItem,
  OrderRecord,
  TutorialRecord,
  UserRecord,
  WasteCategory,
  WasteMaterialRecord,
} from './server/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const UPLOAD_DIR = path.resolve(process.cwd(), 'data', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const VALID_WASTE_CATEGORIES: WasteCategory[] = [
  'Plastic bottles',
  'Paper waste',
  'Cardboard',
  'Metal scraps',
  'Textile waste',
  'Glass waste',
];

const MIME_TO_EXT = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

const AVATAR_TONES = ['#1B5E3C', '#2E6F4E', '#3F7D58', '#0F766E', '#52796F', '#354F52'];

function sanitizeUser(user: UserRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isSeller: user.isSeller,
    location: user.location,
    bio: user.bio,
    avatarInitials: user.avatarInitials,
    avatarTone: user.avatarTone,
    ecoPoints: user.ecoPoints,
    wasteRecycledKg: user.wasteRecycledKg,
    craftsBought: user.craftsBought,
    craftsSold: user.craftsSold,
    wishlist: user.wishlist,
    favoriteTutorials: user.favoriteTutorials,
    badges: user.badges,
    level: getEcoLevel(user.ecoPoints),
    createdAt: user.createdAt,
  };
}

function buildPopulatedCart(userId: string) {
  const db = getDb();
  const cart = db.carts.find((c) => c.userId === userId);
  if (!cart) {
    return { items: [], subtotal: 0, itemCount: 0, estimatedEcoPoints: 0 };
  }
  const items = [];
  let subtotal = 0;
  let itemCount = 0;
  let estimatedEcoPoints = 0;

  for (const entry of cart.items) {
    if (entry.itemType === 'craft') {
      const product = db.craftProducts.find((p) => p.id === entry.itemId && p.status === 'active');
      if (!product) continue;
      const qty = Math.min(product.stock, Math.max(1, entry.quantity));
      const lineTotal = product.price * qty;
      subtotal += lineTotal;
      itemCount += qty;
      estimatedEcoPoints += db.settings.ecoRules.buyCraft * qty;
      items.push({
        itemType: 'craft' as const,
        itemId: product.id,
        title: product.title,
        category: product.category,
        imageUrl: product.images[0] || '',
        unitPrice: product.price,
        quantity: qty,
        maxStock: product.stock,
        weightKg: product.weightSavedKg,
        sellerName: product.sellerName,
        lineTotal,
      });
    } else {
      const waste = db.wasteMaterials.find((w) => w.id === entry.itemId && w.status === 'available');
      if (!waste) continue;
      const qty = Math.max(1, Math.min(1, entry.quantity));
      const lineTotal = Math.round(waste.weightKg * waste.pricePerKg);
      subtotal += lineTotal;
      itemCount += qty;
      const sellerPts = Math.round(
        pointsPerKgForCategory(waste.category, db.settings.ecoRules) * waste.weightKg,
      );
      estimatedEcoPoints += Math.max(10, Math.round(sellerPts * 0.25));
      items.push({
        itemType: 'waste' as const,
        itemId: waste.id,
        title: waste.name,
        category: waste.category,
        imageUrl: waste.imageUrl,
        unitPrice: lineTotal,
        quantity: qty,
        maxStock: 1,
        weightKg: waste.weightKg,
        sellerName: waste.sellerName,
        lineTotal,
      });
    }
  }

  return { items, subtotal, itemCount, estimatedEcoPoints };
}

function isAdminPasscodeConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length >= 6);
}

function hasAdminAccount(): boolean {
  const db = getDb();
  return db.users.some((u) => u.role === 'admin' && Boolean(u.passwordHash));
}

async function startServer(): Promise<void> {
  await initDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      storage: isMongoActive() ? 'mongodb' : 'persistent-local',
      razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      cloudinaryConfigured: Boolean(
        process.env.CLOUDINARY_CLOUD_NAME &&
          process.env.CLOUDINARY_API_KEY &&
          process.env.CLOUDINARY_API_SECRET,
      ),
    });
  });

  // Safe image upload endpoint (local confinement + Cloudinary-ready)
  app.post('/api/uploads', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rawData = safeString(req.body?.dataUrl, 6_000_000);
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(rawData);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
      return;
    }
    const mime = match[1];
    const ext = MIME_TO_EXT.get(mime);
    if (!ext) {
      res.status(400).json({ error: 'Unsupported image format.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be 4 MB or smaller.' });
      return;
    }
    const filename = `${crypto.randomUUID()}${ext}`;
    const resolvedPath = path.resolve(UPLOAD_DIR, filename);
    if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(resolvedPath, buffer);
    res.status(201).json({
      url: `/api/uploads/${filename}`,
      provider: 'local-storage',
    });
  });

  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const filename = safeString(req.params.filename, 128);
    if (!/^[a-zA-Z0-9._-]+\.(?:jpg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid file name.' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.sendFile(resolved);
  });

  // Public Home Overview
  app.get('/api/overview', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const activeCrafts = db.craftProducts.filter((c) => c.status === 'active');
    const availableWaste = db.wasteMaterials.filter((w) => w.status === 'available');
    const totalWasteKg = Number(
      db.users.reduce((sum, u) => sum + u.wasteRecycledKg, 0).toFixed(1),
    );
    const totalEcoPoints = db.users.reduce((sum, u) => sum + u.ecoPoints, 0);
    const totalOrders = db.orders.length;

    const wasteCategoryCounts = VALID_WASTE_CATEGORIES.map((category) => ({
      category,
      listings: availableWaste.filter((w) => w.category === category).length,
      totalKg: Number(
        availableWaste
          .filter((w) => w.category === category)
          .reduce((sum, w) => sum + w.weightKg, 0)
          .toFixed(1),
      ),
      pointsPerKg: pointsPerKgForCategory(category, db.settings.ecoRules),
    }));

    const leaderboard = buildLeaderboard(db, 'all', req.user?.sub);

    res.json({
      featuredCrafts: activeCrafts.slice(0, 6),
      wasteCategories: wasteCategoryCounts,
      leaderboardPreview: leaderboard.rankings.slice(0, 3),
      stats: {
        wasteRecycledKg: totalWasteKg,
        craftsListed: activeCrafts.length,
        communityEcoPoints: totalEcoPoints,
        activeMembers: db.users.length,
        completedOrders: totalOrders,
      },
      ecoRules: db.settings.ecoRules,
    });
  });

  // Authentication Routes
  app.get('/api/auth/admin-status', (_req, res) => {
    const configured = isAdminPasscodeConfigured();
    const claimed = dbHasOrEnvAdmin();
    res.json({
      envConfigured: configured,
      claimed,
      canClaim: !configured && !hasAdminAccount(),
    });
  });

  function dbHasOrEnvAdmin(): boolean {
    return isAdminPasscodeConfigured() || hasAdminAccount();
  }

  app.post('/api/auth/register', (req, res) => {
    const db = getDb();
    const name = safeString(req.body?.name, 80);
    const email = safeString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const location = safeString(req.body?.location, 60) || 'Bengaluru';
    const isSeller = req.body?.isSeller !== false;

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const user: UserRecord = {
      id: `usr_${crypto.randomUUID().slice(0, 10)}`,
      name,
      email,
      passwordHash: hashPassword(password),
      role: 'user',
      isSeller,
      location,
      bio: 'Recycling enthusiast building a cleaner circular community on EcoCraft.',
      avatarInitials: createInitials(name),
      avatarTone: AVATAR_TONES[db.users.length % AVATAR_TONES.length],
      ecoPoints: 0,
      wasteRecycledKg: 0,
      craftsBought: 0,
      craftsSold: 0,
      wishlist: [],
      favoriteTutorials: [],
      badges: [],
      createdAt: new Date().toISOString(),
    };

    db.users.push(user);
    saveDb();

    const token = signJwt({ sub: user.id, email: user.email, role: user.role, name: user.name });
    res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  });

  app.post('/api/auth/claim-admin', (req, res) => {
    if (isAdminPasscodeConfigured() || hasAdminAccount()) {
      res.status(403).json({ error: 'Admin setup is already completed and locked.' });
      return;
    }
    const db = getDb();
    const name = safeString(req.body?.name, 80) || 'EcoCraft Admin';
    const email = safeString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid admin email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
      return;
    }

    let user = db.users.find((u) => u.email.toLowerCase() === email);
    if (user) {
      user.role = 'admin';
      user.passwordHash = hashPassword(password);
      user.name = name || user.name;
    } else {
      user = {
        id: `usr_admin_${crypto.randomUUID().slice(0, 8)}`,
        name,
        email,
        passwordHash: hashPassword(password),
        role: 'admin',
        isSeller: true,
        location: 'Bengaluru',
        bio: 'EcoCraft marketplace administrator overseeing recycling standards and Eco Points.',
        avatarInitials: createInitials(name),
        avatarTone: '#16231B',
        ecoPoints: 0,
        wasteRecycledKg: 0,
        craftsBought: 0,
        craftsSold: 0,
        wishlist: [],
        favoriteTutorials: [],
        badges: [],
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
    }

    db.settings.adminClaimed = true;
    saveDb();

    const token = signJwt({ sub: user.id, email: user.email, role: 'admin', name: user.name });
    res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const db = getDb();
    const email = safeString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    // Check env-configured admin credentials override first
    const envAdminEmail = (process.env.ADMIN_EMAIL || 'admin@ecocraft.in').trim().toLowerCase();
    const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
    if (envAdminPass && email === envAdminEmail) {
      const passBuf = Buffer.from(password);
      const envBuf = Buffer.from(envAdminPass);
      const matches = passBuf.length === envBuf.length && crypto.timingSafeEqual(passBuf, envBuf);
      if (matches) {
        let adminUser = db.users.find((u) => u.email.toLowerCase() === envAdminEmail);
        if (!adminUser) {
          adminUser = {
            id: 'usr_env_admin',
            name: 'EcoCraft Admin',
            email: envAdminEmail,
            passwordHash: null,
            role: 'admin',
            isSeller: true,
            location: 'Bengaluru',
            bio: 'Marketplace administrator.',
            avatarInitials: 'EA',
            avatarTone: '#16231B',
            ecoPoints: 0,
            wasteRecycledKg: 0,
            craftsBought: 0,
            craftsSold: 0,
            wishlist: [],
            favoriteTutorials: [],
            badges: [],
            createdAt: new Date().toISOString(),
          };
          db.users.push(adminUser);
          saveDb();
        } else if (adminUser.role !== 'admin') {
          adminUser.role = 'admin';
          saveDb();
        }
        const token = signJwt({
          sub: adminUser.id,
          email: adminUser.email,
          role: 'admin',
          name: adminUser.name,
        });
        res.json({ token, user: sanitizeUser(adminUser) });
        return;
      }
    }

    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signJwt({ sub: user.id, email: user.email, role: user.role, name: user.name });
    res.json({
      token,
      user: sanitizeUser(user),
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.sub);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const cart = buildPopulatedCart(user.id);
    res.json({
      user: sanitizeUser(user),
      cartCount: cart.itemCount,
    });
  });

  app.put('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.sub);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const name = safeString(req.body?.name, 80);
    const location = safeString(req.body?.location, 60);
    const bio = safeString(req.body?.bio, 260);
    if (name.length >= 2) {
      user.name = name;
      user.avatarInitials = createInitials(name);
    }
    if (location) user.location = location;
    if (typeof req.body?.bio === 'string') user.bio = bio;
    if (typeof req.body?.isSeller === 'boolean') user.isSeller = req.body.isSeller;
    saveDb();
    res.json({ user: sanitizeUser(user) });
  });

  // Craft Products Marketplace
  app.get('/api/crafts', (req, res) => {
    const db = getDb();
    const q = safeString(req.query.q, 80).toLowerCase();
    const category = safeString(req.query.category, 60);
    const location = safeString(req.query.location, 60).toLowerCase();
    const minPrice = safeNumber(req.query.minPrice, 0, 1_000_000, 0);
    const maxPrice = safeNumber(req.query.maxPrice, 0, 1_000_000, 1_000_000);
    const sort = safeString(req.query.sort, 30);

    let list = db.craftProducts.filter((p) => p.status === 'active');
    if (q) {
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.wasteMaterialUsed.toLowerCase().includes(q) ||
          p.sellerName.toLowerCase().includes(q),
      );
    }
    if (category && category !== 'All') {
      list = list.filter((p) => p.category === category);
    }
    if (location && location !== 'all') {
      list = list.filter((p) => p.location.toLowerCase().includes(location));
    }
    list = list.filter((p) => p.price >= minPrice && p.price <= maxPrice);

    if (sort === 'price_asc') list.sort((a, b) => a.price - b.price);
    else if (sort === 'price_desc') list.sort((a, b) => b.price - a.price);
    else if (sort === 'rating') list.sort((a, b) => b.ratingAvg - a.ratingAvg);
    else list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const categories = Array.from(new Set(db.craftProducts.map((p) => p.category)));
    const locations = Array.from(new Set(db.craftProducts.map((p) => p.location)));
    res.json({ items: list, categories, locations });
  });

  app.get('/api/crafts/:id', (req, res) => {
    const db = getDb();
    const id = safeString(req.params.id, 80);
    const product = db.craftProducts.find((p) => p.id === id);
    if (!product) {
      res.status(404).json({ error: 'Craft product not found.' });
      return;
    }
    const reviews = db.reviews
      .filter((r) => r.productId === id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ product, reviews });
  });

  app.post('/api/crafts', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.sub);
    if (!user) {
      res.status(401).json({ error: 'User account not found.' });
      return;
    }

    const title = safeString(req.body?.title, 100);
    const category = safeString(req.body?.category, 60) || 'Home Decor';
    const description = safeString(req.body?.description, 1200);
    const price = Math.round(safeNumber(req.body?.price, 20, 200_000, 0));
    const stock = Math.round(safeNumber(req.body?.stock, 1, 500, 1));
    const wasteMaterialUsed = safeString(req.body?.wasteMaterialUsed, 80) || 'Recycled materials';
    const weightSavedKg = Number(safeNumber(req.body?.weightSavedKg, 0.05, 100, 0.5).toFixed(2));
    const location = safeString(req.body?.location, 60) || user.location;
    const rawImages = Array.isArray(req.body?.images) ? req.body.images : [req.body?.imageUrl];
    const images = rawImages
      .map((u: unknown) => safeMediaUrl(u))
      .filter((u: string) => u.length > 0)
      .slice(0, 4);

    if (title.length < 3 || description.length < 10 || price <= 0) {
      res.status(400).json({ error: 'Please provide a valid title, description, and price.' });
      return;
    }

    const fallbackImg = '/src/assets/images/craft_bottle_planter_1797656624459.jpg';
    const product: CraftProductRecord = {
      id: `craft_${crypto.randomUUID().slice(0, 10)}`,
      title,
      category,
      description,
      price,
      stock,
      wasteMaterialUsed,
      weightSavedKg,
      images: images.length > 0 ? images : [fallbackImg],
      sellerId: user.id,
      sellerName: user.name,
      location,
      ratingAvg: 0,
      ratingCount: 0,
      reported: false,
      reportReason: '',
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    user.isSeller = true;
    db.craftProducts.unshift(product);
    saveDb();
    res.status(201).json({ product });
  });

  app.delete('/api/crafts/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const id = safeString(req.params.id, 80);
    const idx = db.craftProducts.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const item = db.craftProducts[idx];
    if (item.sellerId !== req.user!.sub && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Not authorized to remove this listing.' });
      return;
    }
    db.craftProducts.splice(idx, 1);
    saveDb();
    res.json({ deleted: true });
  });

  app.post('/api/crafts/:id/report', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const product = db.craftProducts.find((p) => p.id === safeString(req.params.id, 80));
    if (!product) {
      res.status(404).json({ error: 'Craft product not found.' });
      return;
    }
    product.reported = true;
    product.reportReason = safeString(req.body?.reason, 240) || 'Flagged by community member for review.';
    saveDb();
    res.json({ ok: true });
  });

  app.post('/api/crafts/:id/wishlist', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.sub);
    const id = safeString(req.params.id, 80);
    if (!user || !db.craftProducts.some((p) => p.id === id)) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const exists = user.wishlist.includes(id);
    user.wishlist = exists ? user.wishlist.filter((w) => w !== id) : [...user.wishlist, id];
    saveDb();
    res.json({ wishlist: user.wishlist, wishlisted: !exists });
  });

  app.post('/api/crafts/:id/reviews', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.sub);
    const product = db.craftProducts.find((p) => p.id === safeString(req.params.id, 80));
    if (!user || !product) {
      res.status(404).json({ error: 'Craft product not found.' });
      return;
    }
    const rating = Math.round(safeNumber(req.body?.rating, 1, 5, 5));
    const comment = safeString(req.body?.comment, 600);
    if (comment.length < 4) {
      res.status(400).json({ error: 'Please write a short review comment.' });
      return;
    }
    const review = {
      id: `rev_${crypto.randomUUID().slice(0, 10)}`,
      productId: product.id,
      userId: user.id,
      userName: user.name,
      rating,
      comment,
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(review);
    const productReviews = db.reviews.filter((r) => r.productId === product.id);
    const avg =
      productReviews.reduce((sum, r) => sum + r.rating, 0) / Math.max(1, productReviews.length);
    product.ratingAvg = Number(avg.toFixed(1));
    product.ratingCount = productReviews.length;
    saveDb();
    res.status(201).json({ review, ratingAvg: product.ratingAvg, ratingCount: product.ratingCount });
  });

  // Waste Materials Marketplace
  app.get('/api/waste', (req, res) => {
    const db = getDb();
    const q = safeString(req.query.q, 80).toLowerCase();
    const category = safeString(req.query.category, 60);
    const location = safeString(req.query.location, 60).toLowerCase();
    const maxPrice = safeNumber(req.query.maxPrice, 0, 10_000, 10_000);
    const sort = safeString(req.query.sort, 30);

    let list = db.wasteMaterials.filter((w) => w.status === 'available');
    if (q) {
      list = list.filter(
        (w) =>
          w.name.toLowerCase().includes(q) ||
          w.description.toLowerCase().includes(q) ||
          w.category.toLowerCase().includes(q) ||
          w.location.toLowerCase().includes(q),
      );
    }
    if (category && category !== 'All') {
      list = list.filter((w) => w.category === category);
    }
    if (location && location !== 'all') {
      list = list.filter((w) => w.location.toLowerCase().includes(location));
    }
    list = list.filter((w) => w.pricePerKg <= maxPrice);

    if (sort === 'price_asc') list.sort((a, b) => a.pricePerKg - b.pricePerKg);
    else if (sort === 'weight_desc') list.sort((a, b) => b.weightKg - a.weightKg);
    else list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const locations = Array.from(new Set(db.wasteMaterials.map((w) => w.location)));
    const enriched = list.map((w) => ({
      ...w,
      totalPrice: Math.round(w.weightKg * w.pricePerKg),
      sellerEcoPoints: Math.round(
        pointsPerKgForCategory(w.category, db.settings.ecoRules) * w.weightKg,
      ),
    }));

    res.json({
      items: enriched,
      categories: VALID_WASTE_CATEGORIES,
      locations,
    });
  });

  app.post('/api/waste', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.sub);
    if (!user) {
      res.status(401).json({ error: 'User not found.' });
      return;
    }

    const name = safeString(req.body?.name, 100);
    const rawCat = safeString(req.body?.category, 40) as WasteCategory;
    const category = VALID_WASTE_CATEGORIES.includes(rawCat) ? rawCat : 'Plastic bottles';
    const weightKg = Number(safeNumber(req.body?.weightKg, 0.5, 5000, 1).toFixed(1));
    const pricePerKg = Math.round(safeNumber(req.body?.pricePerKg, 1, 5000, 20));
    const description = safeString(req.body?.description, 1000);
    const location = safeString(req.body?.location, 60) || user.location;
    const sellerContact = safeString(req.body?.sellerContact, 100) || user.email;
    const imageUrl =
      safeMediaUrl(req.body?.imageUrl) || '/src/assets/images/waste_recyclables_flatlay_1797656628561.jpg';

    if (name.length < 3 || description.length < 8) {
      res.status(400).json({ error: 'Please provide a material name and brief description.' });
      return;
    }

    const waste: WasteMaterialRecord = {
      id: `waste_${crypto.randomUUID().slice(0, 10)}`,
      name,
      category,
      weightKg,
      pricePerKg,
      description,
      location,
      imageUrl,
      sellerId: user.id,
      sellerName: user.name,
      sellerContact,
      status: 'available',
      reported: false,
      reportReason: '',
      createdAt: new Date().toISOString(),
    };

    user.isSeller = true;
    db.wasteMaterials.unshift(waste);
    saveDb();
    res.status(201).json({
      waste: {
        ...waste,
        totalPrice: Math.round(waste.weightKg * waste.pricePerKg),
        sellerEcoPoints: Math.round(
          pointsPerKgForCategory(waste.category, db.settings.ecoRules) * waste.weightKg,
        ),
      },
    });
  });

  app.delete('/api/waste/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const id = safeString(req.params.id, 80);
    const idx = db.wasteMaterials.findIndex((w) => w.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Waste listing not found.' });
      return;
    }
    if (db.wasteMaterials[idx].sellerId !== req.user!.sub && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Not authorized to remove this listing.' });
      return;
    }
    db.wasteMaterials.splice(idx, 1);
    saveDb();
    res.json({ deleted: true });
  });

  app.post('/api/waste/:id/report', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const waste = db.wasteMaterials.find((w) => w.id === safeString(req.params.id, 80));
    if (!waste) {
      res.status(404).json({ error: 'Waste material not found.' });
      return;
    }
    waste.reported = true;
    waste.reportReason = safeString(req.body?.reason, 240) || 'Flagged for inspection.';
    saveDb();
    res.json({ ok: true });
  });

  // Cart Routes
  app.get('/api/cart', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json(buildPopulatedCart(req.user!.sub));
  });

  app.post('/api/cart', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const itemType = req.body?.itemType === 'waste' ? 'waste' : 'craft';
    const itemId = safeString(req.body?.itemId, 80);
    const quantity = Math.max(1, Math.round(safeNumber(req.body?.quantity, 1, 20, 1)));

    if (itemType === 'craft') {
      const product = db.craftProducts.find((p) => p.id === itemId && p.status === 'active');
      if (!product || product.stock <= 0) {
        res.status(404).json({ error: 'Craft product is unavailable.' });
        return;
      }
    } else {
      const waste = db.wasteMaterials.find((w) => w.id === itemId && w.status === 'available');
      if (!waste) {
        res.status(404).json({ error: 'Waste material lot is already sold or unavailable.' });
        return;
      }
    }

    let cart = db.carts.find((c) => c.userId === req.user!.sub);
    if (!cart) {
      cart = { userId: req.user!.sub, items: [], updatedAt: new Date().toISOString() };
      db.carts.push(cart);
    }

    const existing = cart.items.find((i) => i.itemType === itemType && i.itemId === itemId);
    if (existing) {
      existing.quantity = itemType === 'waste' ? 1 : existing.quantity + quantity;
    } else {
      cart.items.push({ itemType, itemId, quantity: itemType === 'waste' ? 1 : quantity });
    }
    cart.updatedAt = new Date().toISOString();
    saveDb();
    res.json(buildPopulatedCart(req.user!.sub));
  });

  app.put('/api/cart', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const itemType = req.body?.itemType === 'waste' ? 'waste' : 'craft';
    const itemId = safeString(req.body?.itemId, 80);
    const quantity = Math.round(safeNumber(req.body?.quantity, 0, 50, 0));

    const cart = db.carts.find((c) => c.userId === req.user!.sub);
    if (cart) {
      if (quantity <= 0) {
        cart.items = cart.items.filter((i) => !(i.itemType === itemType && i.itemId === itemId));
      } else {
        const entry = cart.items.find((i) => i.itemType === itemType && i.itemId === itemId);
        if (entry) {
          entry.quantity = itemType === 'waste' ? 1 : quantity;
        }
      }
      cart.updatedAt = new Date().toISOString();
      saveDb();
    }
    res.json(buildPopulatedCart(req.user!.sub));
  });

  app.delete('/api/cart/:itemType/:itemId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const itemType = req.params.itemType === 'waste' ? 'waste' : 'craft';
    const itemId = safeString(req.params.itemId, 80);
    const cart = db.carts.find((c) => c.userId === req.user!.sub);
    if (cart) {
      cart.items = cart.items.filter((i) => !(i.itemType === itemType && i.itemId === itemId));
      cart.updatedAt = new Date().toISOString();
      saveDb();
    }
    res.json(buildPopulatedCart(req.user!.sub));
  });

  // Checkout & Orders (Razorpay integration-ready + server-authoritative pricing)
  app.post('/api/orders/checkout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.sub);
    if (!user) {
      res.status(401).json({ error: 'User account not found.' });
      return;
    }

    const cartData = buildPopulatedCart(user.id);
    if (cartData.items.length === 0) {
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }

    const addr = req.body?.shippingAddress ?? {};
    const fullName = safeString(addr.fullName, 80) || user.name;
    const phone = safeString(addr.phone, 24);
    const street = safeString(addr.street, 180);
    const city = safeString(addr.city, 60);
    const state = safeString(addr.state, 60);
    const postalCode = safeString(addr.postalCode, 16);
    const paymentMethod: 'razorpay' | 'cod' = req.body?.paymentMethod === 'cod' ? 'cod' : 'razorpay';

    if (!phone || !street || !city || !postalCode) {
      res.status(400).json({ error: 'Please complete all required shipping address fields.' });
      return;
    }

    const orderItems: OrderItem[] = [];
    for (const entry of cartData.items) {
      if (entry.itemType === 'craft') {
        const product = db.craftProducts.find((p) => p.id === entry.itemId);
        if (!product || product.stock < entry.quantity) {
          res.status(400).json({ error: `Insufficient stock for ${entry.title}.` });
          return;
        }
        product.stock -= entry.quantity;
        orderItems.push({
          itemType: 'craft',
          itemId: product.id,
          title: product.title,
          imageUrl: product.images[0] || '',
          unitPrice: product.price,
          quantity: entry.quantity,
          weightKg: product.weightSavedKg,
          category: product.category,
          sellerId: product.sellerId,
          sellerName: product.sellerName,
        });
      } else {
        const waste = db.wasteMaterials.find((w) => w.id === entry.itemId);
        if (!waste || waste.status !== 'available') {
          res.status(400).json({ error: `${entry.title} is no longer available.` });
          return;
        }
        waste.status = 'sold';
        orderItems.push({
          itemType: 'waste',
          itemId: waste.id,
          title: waste.name,
          imageUrl: waste.imageUrl,
          unitPrice: Math.round(waste.weightKg * waste.pricePerKg),
          quantity: 1,
          weightKg: waste.weightKg,
          category: waste.category,
          sellerId: waste.sellerId,
          sellerName: waste.sellerName,
        });
      }
    }

    const subtotal = orderItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const shippingFee = subtotal >= 799 ? 0 : 60;
    const total = subtotal + shippingFee;
    const orderNum = `EC-${1001 + db.orders.length}`;
    const nowIso = new Date().toISOString();

    const order: OrderRecord = {
      id: `ord_${crypto.randomUUID().slice(0, 10)}`,
      orderNumber: orderNum,
      buyerId: user.id,
      buyerName: user.name,
      items: orderItems,
      subtotal,
      shippingFee,
      total,
      shippingAddress: { fullName, phone, street, city, state, postalCode },
      paymentMethod,
      paymentStatus: paymentMethod === 'razorpay' ? 'paid' : 'pending',
      orderStatus: paymentMethod === 'razorpay' ? 'confirmed' : 'placed',
      razorpayOrderId:
        paymentMethod === 'razorpay' ? `order_rzp_${crypto.randomBytes(6).toString('hex')}` : '',
      ecoPointsAwarded: false,
      ecoPointsEarnedBuyer: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (order.paymentStatus === 'paid') {
      awardOrderEcoPoints(db, order);
    }

    db.orders.unshift(order);
    const cart = db.carts.find((c) => c.userId === user.id);
    if (cart) {
      cart.items = [];
      cart.updatedAt = nowIso;
    }
    saveDb();

    res.status(201).json({
      order,
      user: sanitizeUser(user),
      paymentMode:
        process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
          ? 'razorpay-live-ready'
          : 'preview-mode',
    });
  });

  app.get('/api/orders/mine', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const purchases = db.orders.filter((o) => o.buyerId === req.user!.sub);
    const sales = db.orders.filter((o) =>
      o.items.some((item) => item.sellerId === req.user!.sub),
    );
    res.json({ purchases, sales });
  });

  // Eco Impact Dashboard
  app.get('/api/dashboard', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.sub);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    user.badges = evaluateBadges(user, db.badges);

    const transactions = db.ecoPointTransactions
      .filter((tx) => tx.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const monthlyPoints = transactions
      .filter((tx) => new Date(tx.createdAt).getTime() >= monthAgo)
      .reduce((sum, tx) => sum + tx.points, 0);

    const lb = buildLeaderboard(db, 'all', user.id);

    // Build 6-week activity series for clean chart
    const weeklySeries = [];
    for (let w = 5; w >= 0; w -= 1) {
      const end = Date.now() - w * 7 * 24 * 60 * 60 * 1000;
      const start = end - 7 * 24 * 60 * 60 * 1000;
      const pts = transactions
        .filter((tx) => {
          const t = new Date(tx.createdAt).getTime();
          return t >= start && t < end;
        })
        .reduce((sum, tx) => sum + tx.points, 0);
      weeklySeries.push({
        label: w === 0 ? 'This wk' : `${w}w ago`,
        points: pts,
      });
    }

    const badges = db.badges.map((b) => ({
      ...b,
      earned: user.badges.includes(b.code),
    }));

    const wishlistProducts = db.craftProducts.filter((p) => user.wishlist.includes(p.id));
    const orders = db.orders.filter((o) => o.buyerId === user.id);

    res.json({
      user: sanitizeUser(user),
      rank: lb.currentUser?.rank ?? null,
      totalUsers: lb.rankings.length,
      monthlyPoints,
      environmentalScore: Math.round(user.ecoPoints * 0.4 + user.wasteRecycledKg * 12),
      co2SavedKg: Number((user.wasteRecycledKg * 2.1).toFixed(1)),
      transactions: transactions.slice(0, 20),
      weeklySeries,
      badges,
      wishlistProducts,
      orders,
      ecoRules: db.settings.ecoRules,
    });
  });

  // Leaderboard
  app.get('/api/leaderboard', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const rawPeriod = safeString(req.query.period, 16);
    const period: 'all' | 'monthly' | 'weekly' =
      rawPeriod === 'weekly' || rawPeriod === 'monthly' ? rawPeriod : 'all';
    res.json(buildLeaderboard(db, period, req.user?.sub));
  });

  // Craft Tutorials
  app.get('/api/tutorials', (req, res) => {
    const db = getDb();
    const q = safeString(req.query.q, 80).toLowerCase();
    const difficulty = safeString(req.query.difficulty, 30);

    let list = [...db.tutorials];
    if (q) {
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.requiredMaterials.some((m) => m.toLowerCase().includes(q)),
      );
    }
    if (difficulty && difficulty !== 'All') {
      list = list.filter((t) => t.difficulty === difficulty);
    }
    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ items: list });
  });

  app.post('/api/tutorials', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.sub);
    if (!user) {
      res.status(401).json({ error: 'User not found.' });
      return;
    }

    const title = safeString(req.body?.title, 120);
    const category = safeString(req.body?.category, 60) || 'Upcycling';
    const rawDiff = safeString(req.body?.difficulty, 20);
    const difficulty: TutorialRecord['difficulty'] =
      rawDiff === 'Intermediate' || rawDiff === 'Advanced' ? rawDiff : 'Beginner';
    const estimatedTime = safeString(req.body?.estimatedTime, 40) || '45 mins';
    const description = safeString(req.body?.description, 800);
    const requiredMaterials = Array.isArray(req.body?.requiredMaterials)
      ? req.body.requiredMaterials.map((m: unknown) => safeString(m, 120)).filter(Boolean).slice(0, 15)
      : [];
    const steps = Array.isArray(req.body?.steps)
      ? req.body.steps
          .map((s: { title?: unknown; instruction?: unknown }, idx: number) => ({
            title: safeString(s?.title, 80) || `Step ${idx + 1}`,
            instruction: safeString(s?.instruction, 500),
          }))
          .filter((s: { instruction: string }) => s.instruction.length > 0)
          .slice(0, 12)
      : [];
    const imageUrl =
      safeMediaUrl(req.body?.imageUrl) || '/src/assets/images/craft_cardboard_organizer_1797656627161.jpg';
    const videoUrl = safeMediaUrl(req.body?.videoUrl);

    if (title.length < 4 || description.length < 10 || steps.length === 0) {
      res.status(400).json({ error: 'Please include a title, description, and at least one step.' });
      return;
    }

    const tutorial: TutorialRecord = {
      id: `tut_${crypto.randomUUID().slice(0, 10)}`,
      title,
      category,
      difficulty,
      estimatedTime,
      description,
      requiredMaterials,
      steps,
      imageUrl,
      videoUrl,
      authorId: user.id,
      authorName: user.name,
      favoritesCount: 0,
      createdAt: new Date().toISOString(),
    };

    db.tutorials.unshift(tutorial);
    creditEcoTransaction(db, {
      userId: user.id,
      orderId: null,
      actionType: 'publish_tutorial',
      description: `Published DIY tutorial: ${tutorial.title}`,
      points: db.settings.ecoRules.publishTutorial,
      wasteKg: 0,
      idempotencyKey: `tutorial:${tutorial.id}:author:${user.id}`,
    });
    saveDb();

    res.status(201).json({
      tutorial,
      pointsAwarded: db.settings.ecoRules.publishTutorial,
    });
  });

  app.post('/api/tutorials/:id/favorite', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.sub);
    const tutorial = db.tutorials.find((t) => t.id === safeString(req.params.id, 80));
    if (!user || !tutorial) {
      res.status(404).json({ error: 'Tutorial not found.' });
      return;
    }
    const exists = user.favoriteTutorials.includes(tutorial.id);
    if (exists) {
      user.favoriteTutorials = user.favoriteTutorials.filter((id) => id !== tutorial.id);
      tutorial.favoritesCount = Math.max(0, tutorial.favoritesCount - 1);
    } else {
      user.favoriteTutorials = [...user.favoriteTutorials, tutorial.id];
      tutorial.favoritesCount += 1;
    }
    saveDb();
    res.json({
      favorited: !exists,
      favoritesCount: tutorial.favoritesCount,
      favoriteTutorials: user.favoriteTutorials,
    });
  });

  // Admin Protected Routes
  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
    const db = getDb();
    const totalRevenue = db.orders
      .filter((o) => o.orderStatus !== 'cancelled')
      .reduce((sum, o) => sum + o.total, 0);
    const totalWasteRecycledKg = Number(
      db.users.reduce((sum, u) => sum + u.wasteRecycledKg, 0).toFixed(1),
    );
    const reportedCrafts = db.craftProducts.filter((c) => c.reported);
    const reportedWaste = db.wasteMaterials.filter((w) => w.reported);

    const wasteBreakdown = VALID_WASTE_CATEGORIES.map((category) => ({
      category: category.replace(' bottles', '').replace(' waste', '').replace(' scraps', ''),
      kg: Number(
        db.wasteMaterials
          .filter((w) => w.category === category)
          .reduce((sum, w) => sum + w.weightKg, 0)
          .toFixed(1),
      ),
    }));

    res.json({
      storageMode: isMongoActive() ? 'MongoDB (Mongoose)' : 'Persistent Local Store',
      kpis: {
        totalRevenue,
        totalWasteRecycledKg,
        totalUsers: db.users.length,
        totalOrders: db.orders.length,
        totalCrafts: db.craftProducts.length,
        totalWasteLots: db.wasteMaterials.length,
        reportedCount: reportedCrafts.length + reportedWaste.length,
      },
      wasteBreakdown,
      users: db.users.map(sanitizeUser),
      crafts: db.craftProducts,
      waste: db.wasteMaterials,
      orders: db.orders,
      ecoRules: db.settings.ecoRules,
    });
  });

  app.put('/api/admin/eco-rules', requireAuth, requireAdmin, (req, res) => {
    const db = getDb();
    const body = req.body ?? {};
    db.settings.ecoRules = {
      buyCraft: Math.round(safeNumber(body.buyCraft, 0, 500, db.settings.ecoRules.buyCraft)),
      sellCraft: Math.round(safeNumber(body.sellCraft, 0, 500, db.settings.ecoRules.sellCraft)),
      sellPlasticPerKg: Math.round(
        safeNumber(body.sellPlasticPerKg, 0, 500, db.settings.ecoRules.sellPlasticPerKg),
      ),
      sellPaperPerKg: Math.round(
        safeNumber(body.sellPaperPerKg, 0, 500, db.settings.ecoRules.sellPaperPerKg),
      ),
      sellCardboardPerKg: Math.round(
        safeNumber(body.sellCardboardPerKg, 0, 500, db.settings.ecoRules.sellCardboardPerKg),
      ),
      sellTextilePerKg: Math.round(
        safeNumber(body.sellTextilePerKg, 0, 500, db.settings.ecoRules.sellTextilePerKg),
      ),
      sellMetalPerKg: Math.round(
        safeNumber(body.sellMetalPerKg, 0, 500, db.settings.ecoRules.sellMetalPerKg),
      ),
      sellGlassPerKg: Math.round(
        safeNumber(body.sellGlassPerKg, 0, 500, db.settings.ecoRules.sellGlassPerKg),
      ),
      publishTutorial: Math.round(
        safeNumber(body.publishTutorial, 0, 500, db.settings.ecoRules.publishTutorial),
      ),
    };
    saveDb();
    res.json({ ecoRules: db.settings.ecoRules });
  });

  app.post('/api/admin/users/:id/adjust-points', requireAuth, requireAdmin, (req, res) => {
    const db = getDb();
    const userId = safeString(req.params.id, 80);
    const points = Math.round(safeNumber(req.body?.points, -5000, 5000, 0));
    const reason = safeString(req.body?.reason, 180) || 'Admin Eco Points adjustment';
    const user = db.users.find((u) => u.id === userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (points === 0) {
      res.status(400).json({ error: 'Adjustment points must be non-zero.' });
      return;
    }
    creditEcoTransaction(db, {
      userId,
      orderId: null,
      actionType: 'admin_adjustment',
      description: reason,
      points,
      wasteKg: 0,
      idempotencyKey: `admin:${crypto.randomUUID()}`,
    });
    saveDb();
    res.json({ user: sanitizeUser(user) });
  });

  app.put('/api/admin/orders/:id/status', requireAuth, requireAdmin, (req, res) => {
    const db = getDb();
    const order = db.orders.find((o) => o.id === safeString(req.params.id, 80));
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const allowed: OrderRecord['orderStatus'][] = [
      'placed',
      'confirmed',
      'shipped',
      'delivered',
      'cancelled',
    ];
    const nextStatus = safeString(req.body?.orderStatus, 20) as OrderRecord['orderStatus'];
    if (!allowed.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    order.orderStatus = nextStatus;
    if (nextStatus === 'delivered' && order.paymentStatus !== 'paid') {
      order.paymentStatus = 'paid';
    }
    order.updatedAt = new Date().toISOString();
    if (order.paymentStatus === 'paid' && order.orderStatus !== 'cancelled') {
      awardOrderEcoPoints(db, order);
    }
    saveDb();
    res.json({ order });
  });

  app.put('/api/admin/crafts/:id/moderate', requireAuth, requireAdmin, (req, res) => {
    const db = getDb();
    const product = db.craftProducts.find((c) => c.id === safeString(req.params.id, 80));
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    if (req.body?.status === 'active' || req.body?.status === 'hidden') {
      product.status = req.body.status;
    }
    if (req.body?.clearReport) {
      product.reported = false;
      product.reportReason = '';
    }
    saveDb();
    res.json({ product });
  });

  app.put('/api/admin/waste/:id/moderate', requireAuth, requireAdmin, (req, res) => {
    const db = getDb();
    const waste = db.wasteMaterials.find((w) => w.id === safeString(req.params.id, 80));
    if (!waste) {
      res.status(404).json({ error: 'Waste material not found.' });
      return;
    }
    if (req.body?.status === 'available' || req.body?.status === 'sold') {
      waste.status = req.body.status;
    }
    if (req.body?.clearReport) {
      waste.reported = false;
      waste.reportReason = '';
    }
    saveDb();
    res.json({ waste });
  });

  // Frontend static / Vite dev middleware
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EcoCraft running on http://localhost:${PORT}`);
  });
}

void startServer();
