import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    isSeller: { type: Boolean, default: true },
    location: { type: String, default: 'Bengaluru' },
    bio: { type: String, default: '' },
    avatarInitials: { type: String, default: 'EC' },
    avatarTone: { type: String, default: '#1B5E3C' },
    ecoPoints: { type: Number, default: 0 },
    wasteRecycledKg: { type: Number, default: 0 },
    craftsBought: { type: Number, default: 0 },
    craftsSold: { type: Number, default: 0 },
    wishlist: [{ type: String }],
    favoriteTutorials: [{ type: String }],
    badges: [{ type: String }],
    createdAt: { type: String, required: true },
  },
  { collection: 'users', versionKey: false },
);

const CraftProductSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    category: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    stock: { type: Number, default: 1 },
    wasteMaterialUsed: { type: String, required: true },
    weightSavedKg: { type: Number, default: 0.5 },
    images: [{ type: String }],
    sellerId: { type: String, required: true },
    sellerName: { type: String, required: true },
    location: { type: String, required: true },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    reported: { type: Boolean, default: false },
    reportReason: { type: String, default: '' },
    status: { type: String, enum: ['active', 'hidden'], default: 'active' },
    createdAt: { type: String, required: true },
  },
  { collection: 'craft_products', versionKey: false },
);

const WasteMaterialSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    category: { type: String, required: true },
    weightKg: { type: Number, required: true },
    pricePerKg: { type: Number, required: true },
    description: { type: String, required: true },
    location: { type: String, required: true },
    imageUrl: { type: String, default: '' },
    sellerId: { type: String, required: true },
    sellerName: { type: String, required: true },
    sellerContact: { type: String, default: '' },
    status: { type: String, enum: ['available', 'sold'], default: 'available' },
    reported: { type: Boolean, default: false },
    reportReason: { type: String, default: '' },
    createdAt: { type: String, required: true },
  },
  { collection: 'waste_materials', versionKey: false },
);

const OrderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    orderNumber: { type: String, required: true, unique: true },
    buyerId: { type: String, required: true, index: true },
    buyerName: { type: String, required: true },
    items: [Schema.Types.Mixed],
    subtotal: { type: Number, required: true },
    shippingFee: { type: Number, required: true },
    total: { type: Number, required: true },
    shippingAddress: Schema.Types.Mixed,
    paymentMethod: { type: String, enum: ['razorpay', 'cod'], required: true },
    paymentStatus: { type: String, enum: ['pending', 'paid'], default: 'pending' },
    orderStatus: {
      type: String,
      enum: ['placed', 'confirmed', 'shipped', 'delivered', 'cancelled'],
      default: 'placed',
    },
    razorpayOrderId: { type: String, default: '' },
    ecoPointsAwarded: { type: Boolean, default: false },
    ecoPointsEarnedBuyer: { type: Number, default: 0 },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { collection: 'orders', versionKey: false },
);

const CartSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    items: [Schema.Types.Mixed],
    updatedAt: { type: String, required: true },
  },
  { collection: 'carts', versionKey: false },
);

const EcoPointTransactionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    orderId: { type: String, default: null },
    actionType: { type: String, required: true },
    description: { type: String, required: true },
    points: { type: Number, required: true },
    wasteKg: { type: Number, default: 0 },
    idempotencyKey: { type: String, required: true, unique: true },
    createdAt: { type: String, required: true },
  },
  { collection: 'eco_point_transactions', versionKey: false },
);

const TutorialSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    category: { type: String, required: true },
    difficulty: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Beginner' },
    estimatedTime: { type: String, required: true },
    description: { type: String, required: true },
    requiredMaterials: [{ type: String }],
    steps: [Schema.Types.Mixed],
    imageUrl: { type: String, default: '' },
    videoUrl: { type: String, default: '' },
    authorId: { type: String, required: true },
    authorName: { type: String, required: true },
    favoritesCount: { type: Number, default: 0 },
    createdAt: { type: String, required: true },
  },
  { collection: 'tutorials', versionKey: false },
);

const ReviewSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    productId: { type: String, required: true, index: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { collection: 'reviews', versionKey: false },
);

const BadgeSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, required: true },
    thresholdType: { type: String, required: true },
    thresholdValue: { type: Number, required: true },
    accentHex: { type: String, required: true },
  },
  { collection: 'badges', versionKey: false },
);

const SettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: Schema.Types.Mixed,
  },
  { collection: 'settings', versionKey: false },
);

export const MongoModels = {
  User: mongoose.models.User || mongoose.model('User', UserSchema),
  CraftProduct: mongoose.models.CraftProduct || mongoose.model('CraftProduct', CraftProductSchema),
  WasteMaterial: mongoose.models.WasteMaterial || mongoose.model('WasteMaterial', WasteMaterialSchema),
  Order: mongoose.models.Order || mongoose.model('Order', OrderSchema),
  Cart: mongoose.models.Cart || mongoose.model('Cart', CartSchema),
  EcoPointTransaction:
    mongoose.models.EcoPointTransaction || mongoose.model('EcoPointTransaction', EcoPointTransactionSchema),
  Tutorial: mongoose.models.Tutorial || mongoose.model('Tutorial', TutorialSchema),
  Review: mongoose.models.Review || mongoose.model('Review', ReviewSchema),
  Badge: mongoose.models.Badge || mongoose.model('Badge', BadgeSchema),
  Settings: mongoose.models.Settings || mongoose.model('Settings', SettingsSchema),
};
