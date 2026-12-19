export type UserRole = 'user' | 'admin';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string | null;
  role: UserRole;
  isSeller: boolean;
  location: string;
  bio: string;
  avatarInitials: string;
  avatarTone: string;
  ecoPoints: number;
  wasteRecycledKg: number;
  craftsBought: number;
  craftsSold: number;
  wishlist: string[];
  favoriteTutorials: string[];
  badges: string[];
  createdAt: string;
}

export interface CraftProductRecord {
  id: string;
  title: string;
  category: string;
  description: string;
  price: number;
  stock: number;
  wasteMaterialUsed: string;
  weightSavedKg: number;
  images: string[];
  sellerId: string;
  sellerName: string;
  location: string;
  ratingAvg: number;
  ratingCount: number;
  reported: boolean;
  reportReason: string;
  status: 'active' | 'hidden';
  createdAt: string;
}

export type WasteCategory =
  | 'Plastic bottles'
  | 'Paper waste'
  | 'Cardboard'
  | 'Metal scraps'
  | 'Textile waste'
  | 'Glass waste';

export interface WasteMaterialRecord {
  id: string;
  name: string;
  category: WasteCategory;
  weightKg: number;
  pricePerKg: number;
  description: string;
  location: string;
  imageUrl: string;
  sellerId: string;
  sellerName: string;
  sellerContact: string;
  status: 'available' | 'sold';
  reported: boolean;
  reportReason: string;
  createdAt: string;
}

export interface OrderItem {
  itemType: 'craft' | 'waste';
  itemId: string;
  title: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  weightKg: number;
  category: string;
  sellerId: string;
  sellerName: string;
}

export interface ShippingAddress {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  buyerId: string;
  buyerName: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  shippingAddress: ShippingAddress;
  paymentMethod: 'razorpay' | 'cod';
  paymentStatus: 'pending' | 'paid';
  orderStatus: 'placed' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  razorpayOrderId: string;
  ecoPointsAwarded: boolean;
  ecoPointsEarnedBuyer: number;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  itemType: 'craft' | 'waste';
  itemId: string;
  quantity: number;
}

export interface CartRecord {
  userId: string;
  items: CartItem[];
  updatedAt: string;
}

export type EcoActionType =
  | 'buy_craft'
  | 'sell_craft'
  | 'sell_waste'
  | 'publish_tutorial'
  | 'admin_adjustment';

export interface EcoPointTransactionRecord {
  id: string;
  userId: string;
  orderId: string | null;
  actionType: EcoActionType;
  description: string;
  points: number;
  wasteKg: number;
  idempotencyKey: string;
  createdAt: string;
}

export interface TutorialStep {
  title: string;
  instruction: string;
}

export interface TutorialRecord {
  id: string;
  title: string;
  category: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedTime: string;
  description: string;
  requiredMaterials: string[];
  steps: TutorialStep[];
  imageUrl: string;
  videoUrl: string;
  authorId: string;
  authorName: string;
  favoritesCount: number;
  createdAt: string;
}

export interface ReviewRecord {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface BadgeRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  thresholdType: 'points' | 'waste_kg' | 'crafts_sold' | 'crafts_bought';
  thresholdValue: number;
  accentHex: string;
}

export interface EcoPointRules {
  buyCraft: number;
  sellCraft: number;
  sellPlasticPerKg: number;
  sellPaperPerKg: number;
  sellCardboardPerKg: number;
  sellTextilePerKg: number;
  sellMetalPerKg: number;
  sellGlassPerKg: number;
  publishTutorial: number;
}

export interface DatabaseState {
  users: UserRecord[];
  craftProducts: CraftProductRecord[];
  wasteMaterials: WasteMaterialRecord[];
  orders: OrderRecord[];
  carts: CartRecord[];
  ecoPointTransactions: EcoPointTransactionRecord[];
  tutorials: TutorialRecord[];
  reviews: ReviewRecord[];
  badges: BadgeRecord[];
  settings: {
    ecoRules: EcoPointRules;
    adminClaimed: boolean;
  };
}
