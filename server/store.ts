import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoModels } from './models.ts';
import { createInitialSeed } from './seed.ts';
import type { DatabaseState } from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'ecocraft-db.json');

let state: DatabaseState = createInitialSeed();
let mongoConnected = false;

export function isMongoActive(): boolean {
  return mongoConnected;
}

export function getDb(): DatabaseState {
  return state;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export async function initDatabase(): Promise<void> {
  ensureDataDir();

  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.craftProducts)) {
        state = {
          ...createInitialSeed(),
          ...parsed,
          settings: {
            ...createInitialSeed().settings,
            ...(parsed.settings ?? {}),
            ecoRules: {
              ...createInitialSeed().settings.ecoRules,
              ...(parsed.settings?.ecoRules ?? {}),
            },
          },
        };
      }
    } catch {
      state = createInitialSeed();
      persistJson();
    }
  } else {
    state = createInitialSeed();
    persistJson();
  }

  const uri = process.env.MONGODB_URI?.trim();
  if (uri) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
      mongoConnected = true;
      await loadFromMongoOrSeed();
      console.log('EcoCraft connected to MongoDB via Mongoose.');
    } catch {
      mongoConnected = false;
      console.log('MongoDB unavailable; using persistent local store at data/ecocraft-db.json.');
    }
  }
}

async function loadFromMongoOrSeed(): Promise<void> {
  const userCount = await MongoModels.User.countDocuments();
  if (userCount === 0) {
    await syncAllToMongo();
    return;
  }

  const [
    users,
    craftProducts,
    wasteMaterials,
    orders,
    carts,
    ecoPointTransactions,
    tutorials,
    reviews,
    badges,
    settingsDoc,
  ] = await Promise.all([
    MongoModels.User.find().lean(),
    MongoModels.CraftProduct.find().lean(),
    MongoModels.WasteMaterial.find().lean(),
    MongoModels.Order.find().lean(),
    MongoModels.Cart.find().lean(),
    MongoModels.EcoPointTransaction.find().lean(),
    MongoModels.Tutorial.find().lean(),
    MongoModels.Review.find().lean(),
    MongoModels.Badge.find().lean(),
    MongoModels.Settings.findOne({ key: 'ecocraft' }).lean(),
  ]);

  state = {
    users: users as unknown as DatabaseState['users'],
    craftProducts: craftProducts as unknown as DatabaseState['craftProducts'],
    wasteMaterials: wasteMaterials as unknown as DatabaseState['wasteMaterials'],
    orders: orders as unknown as DatabaseState['orders'],
    carts: carts as unknown as DatabaseState['carts'],
    ecoPointTransactions: ecoPointTransactions as unknown as DatabaseState['ecoPointTransactions'],
    tutorials: tutorials as unknown as DatabaseState['tutorials'],
    reviews: reviews as unknown as DatabaseState['reviews'],
    badges: badges as unknown as DatabaseState['badges'],
    settings: settingsDoc?.value
      ? (settingsDoc.value as DatabaseState['settings'])
      : state.settings,
  };
}

function persistJson(): void {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

async function syncAllToMongo(): Promise<void> {
  if (!mongoConnected) return;
  try {
    await Promise.all([
      state.users.length
        ? MongoModels.User.bulkWrite(
            state.users.map((doc) => ({
              replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true },
            })),
          )
        : Promise.resolve(),
      state.craftProducts.length
        ? MongoModels.CraftProduct.bulkWrite(
            state.craftProducts.map((doc) => ({
              replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true },
            })),
          )
        : Promise.resolve(),
      state.wasteMaterials.length
        ? MongoModels.WasteMaterial.bulkWrite(
            state.wasteMaterials.map((doc) => ({
              replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true },
            })),
          )
        : Promise.resolve(),
      state.orders.length
        ? MongoModels.Order.bulkWrite(
            state.orders.map((doc) => ({
              replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true },
            })),
          )
        : Promise.resolve(),
      state.carts.length
        ? MongoModels.Cart.bulkWrite(
            state.carts.map((doc) => ({
              replaceOne: { filter: { userId: doc.userId }, replacement: doc, upsert: true },
            })),
          )
        : Promise.resolve(),
      state.ecoPointTransactions.length
        ? MongoModels.EcoPointTransaction.bulkWrite(
            state.ecoPointTransactions.map((doc) => ({
              replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true },
            })),
          )
        : Promise.resolve(),
      state.tutorials.length
        ? MongoModels.Tutorial.bulkWrite(
            state.tutorials.map((doc) => ({
              replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true },
            })),
          )
        : Promise.resolve(),
      state.reviews.length
        ? MongoModels.Review.bulkWrite(
            state.reviews.map((doc) => ({
              replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true },
            })),
          )
        : Promise.resolve(),
      state.badges.length
        ? MongoModels.Badge.bulkWrite(
            state.badges.map((doc) => ({
              replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true },
            })),
          )
        : Promise.resolve(),
      MongoModels.Settings.replaceOne(
        { key: 'ecocraft' },
        { key: 'ecocraft', value: state.settings },
        { upsert: true },
      ),
    ]);
  } catch {
    // Non-fatal; JSON store remains persisted as backup.
  }
}

export function saveDb(): void {
  persistJson();
  if (mongoConnected) {
    void syncAllToMongo();
  }
}
