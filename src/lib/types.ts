export interface EcoLevelInfo {
  name: string;
  minPoints: number;
  nextThreshold: number | null;
  progressPercent: number;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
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
  level: EcoLevelInfo;
  createdAt: string;
}

export interface CraftProduct {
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

export interface WasteMaterial {
  id: string;
  name: string;
  category: string;
  weightKg: number;
  pricePerKg: number;
  totalPrice?: number;
  sellerEcoPoints?: number;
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

export interface CartItemPopulated {
  itemType: 'craft' | 'waste';
  itemId: string;
  title: string;
  category: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
  weightKg: number;
  sellerName: string;
  lineTotal: number;
}

export interface CartSummary {
  items: CartItemPopulated[];
  subtotal: number;
  itemCount: number;
  estimatedEcoPoints: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  buyerId: string;
  buyerName: string;
  items: Array<{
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
  }>;
  subtotal: number;
  shippingFee: number;
  total: number;
  shippingAddress: {
    fullName: string;
    phone: string;
    street: string;
    city: string;
    state: string;
    postalCode: string;
  };
  paymentMethod: 'razorpay' | 'cod';
  paymentStatus: 'pending' | 'paid';
  orderStatus: 'placed' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  razorpayOrderId: string;
  ecoPointsAwarded: boolean;
  ecoPointsEarnedBuyer: number;
  createdAt: string;
  updatedAt: string;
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

export interface EcoTransaction {
  id: string;
  userId: string;
  orderId: string | null;
  actionType: string;
  description: string;
  points: number;
  wasteKg: number;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  location: string;
  avatarInitials: string;
  avatarTone: string;
  points: number;
  totalPoints: number;
  wasteRecycledKg: number;
  craftsSold: number;
  level: EcoLevelInfo;
  badgesCount: number;
  isCurrentUser: boolean;
}

export interface Tutorial {
  id: string;
  title: string;
  category: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedTime: string;
  description: string;
  requiredMaterials: string[];
  steps: Array<{ title: string; instruction: string }>;
  imageUrl: string;
  videoUrl: string;
  authorId: string;
  authorName: string;
  favoritesCount: number;
  createdAt: string;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface BadgeItem {
  id: string;
  code: string;
  name: string;
  description: string;
  thresholdType: string;
  thresholdValue: number;
  accentHex: string;
  earned: boolean;
}
