import crypto from 'node:crypto';
import type {
  BadgeRecord,
  DatabaseState,
  EcoPointRules,
  EcoPointTransactionRecord,
  OrderRecord,
  UserRecord,
  WasteCategory,
} from './types.ts';

export interface EcoLevelInfo {
  name: string;
  minPoints: number;
  nextThreshold: number | null;
  progressPercent: number;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
}

export function getEcoLevel(points: number): EcoLevelInfo {
  const safePts = Math.max(0, Math.round(points));
  if (safePts >= 3000) {
    return {
      name: 'Platinum Green Champion',
      minPoints: 3000,
      nextThreshold: null,
      progressPercent: 100,
      tier: 'platinum',
    };
  }
  if (safePts >= 1500) {
    return {
      name: 'Gold Earth Saver',
      minPoints: 1500,
      nextThreshold: 3000,
      progressPercent: Math.min(100, Math.round(((safePts - 1500) / 1500) * 100)),
      tier: 'gold',
    };
  }
  if (safePts >= 500) {
    return {
      name: 'Silver Eco Hero',
      minPoints: 500,
      nextThreshold: 1500,
      progressPercent: Math.min(100, Math.round(((safePts - 500) / 1000) * 100)),
      tier: 'silver',
    };
  }
  return {
    name: 'Bronze Recycler',
    minPoints: 0,
    nextThreshold: 500,
    progressPercent: Math.min(100, Math.round((safePts / 500) * 100)),
    tier: 'bronze',
  };
}

export function pointsPerKgForCategory(category: WasteCategory | string, rules: EcoPointRules): number {
  switch (category) {
    case 'Plastic bottles':
      return rules.sellPlasticPerKg;
    case 'Paper waste':
      return rules.sellPaperPerKg;
    case 'Cardboard':
      return rules.sellCardboardPerKg;
    case 'Textile waste':
      return rules.sellTextilePerKg;
    case 'Metal scraps':
      return rules.sellMetalPerKg;
    case 'Glass waste':
      return rules.sellGlassPerKg;
    default:
      return rules.sellPaperPerKg;
  }
}

export function evaluateBadges(user: UserRecord, allBadges: BadgeRecord[]): string[] {
  const earned = new Set(user.badges);
  for (const badge of allBadges) {
    if (earned.has(badge.code)) continue;
    if (badge.thresholdType === 'points' && user.ecoPoints >= badge.thresholdValue) {
      earned.add(badge.code);
    } else if (badge.thresholdType === 'waste_kg' && user.wasteRecycledKg >= badge.thresholdValue) {
      earned.add(badge.code);
    } else if (badge.thresholdType === 'crafts_sold' && user.craftsSold >= badge.thresholdValue) {
      earned.add(badge.code);
    } else if (badge.thresholdType === 'crafts_bought' && user.craftsBought >= badge.thresholdValue) {
      earned.add(badge.code);
    }
  }
  return Array.from(earned);
}

export function creditEcoTransaction(
  db: DatabaseState,
  params: {
    userId: string;
    orderId: string | null;
    actionType: EcoPointTransactionRecord['actionType'];
    description: string;
    points: number;
    wasteKg?: number;
    idempotencyKey: string;
  },
): EcoPointTransactionRecord | null {
  const existing = db.ecoPointTransactions.find((tx) => tx.idempotencyKey === params.idempotencyKey);
  if (existing) {
    return null;
  }
  const user = db.users.find((u) => u.id === params.userId);
  if (!user) {
    return null;
  }
  const tx: EcoPointTransactionRecord = {
    id: `tx_${crypto.randomUUID().slice(0, 12)}`,
    userId: params.userId,
    orderId: params.orderId,
    actionType: params.actionType,
    description: params.description,
    points: Math.round(params.points),
    wasteKg: Number((params.wasteKg ?? 0).toFixed(2)),
    idempotencyKey: params.idempotencyKey,
    createdAt: new Date().toISOString(),
  };
  db.ecoPointTransactions.unshift(tx);
  user.ecoPoints = Math.max(0, user.ecoPoints + tx.points);
  if (tx.wasteKg > 0) {
    user.wasteRecycledKg = Number((user.wasteRecycledKg + tx.wasteKg).toFixed(2));
  }
  user.badges = evaluateBadges(user, db.badges);
  return tx;
}

export function awardOrderEcoPoints(db: DatabaseState, order: OrderRecord): number {
  if (order.ecoPointsAwarded || order.paymentStatus !== 'paid' || order.orderStatus === 'cancelled') {
    return 0;
  }

  const rules = db.settings.ecoRules;
  let buyerTotal = 0;

  for (let i = 0; i < order.items.length; i += 1) {
    const item = order.items[i];
    if (item.itemType === 'craft') {
      const buyerPts = rules.buyCraft * item.quantity;
      const buyerTx = creditEcoTransaction(db, {
        userId: order.buyerId,
        orderId: order.id,
        actionType: 'buy_craft',
        description: `Purchased ${item.quantity}x handmade craft: ${item.title}`,
        points: buyerPts,
        wasteKg: item.weightKg * item.quantity,
        idempotencyKey: `order:${order.id}:buyer:${item.itemId}:${i}:buy_craft`,
      });
      if (buyerTx) {
        buyerTotal += buyerPts;
        const buyer = db.users.find((u) => u.id === order.buyerId);
        if (buyer) {
          buyer.craftsBought += item.quantity;
          buyer.badges = evaluateBadges(buyer, db.badges);
        }
      }

      if (item.sellerId && item.sellerId !== order.buyerId) {
        const sellerPts = rules.sellCraft * item.quantity;
        const sellerTx = creditEcoTransaction(db, {
          userId: item.sellerId,
          orderId: order.id,
          actionType: 'sell_craft',
          description: `Sold ${item.quantity}x handmade craft: ${item.title}`,
          points: sellerPts,
          wasteKg: item.weightKg * item.quantity,
          idempotencyKey: `order:${order.id}:seller:${item.itemId}:${i}:sell_craft`,
        });
        if (sellerTx) {
          const seller = db.users.find((u) => u.id === item.sellerId);
          if (seller) {
            seller.craftsSold += item.quantity;
            seller.badges = evaluateBadges(seller, db.badges);
          }
        }
      }
    } else {
      const rate = pointsPerKgForCategory(item.category, rules);
      const totalWeight = Number((item.weightKg * item.quantity).toFixed(2));
      const sellerPts = Math.round(rate * totalWeight);
      const buyerPts = Math.max(10, Math.round(sellerPts * 0.25));

      const buyerTx = creditEcoTransaction(db, {
        userId: order.buyerId,
        orderId: order.id,
        actionType: 'sell_waste',
        description: `Sourced ${totalWeight} kg ${item.category} for upcycling (${item.title})`,
        points: buyerPts,
        wasteKg: totalWeight,
        idempotencyKey: `order:${order.id}:buyer:${item.itemId}:${i}:buy_waste`,
      });
      if (buyerTx) {
        buyerTotal += buyerPts;
      }

      if (item.sellerId && item.sellerId !== order.buyerId) {
        creditEcoTransaction(db, {
          userId: item.sellerId,
          orderId: order.id,
          actionType: 'sell_waste',
          description: `Recycled & sold ${totalWeight} kg ${item.category} (${item.title})`,
          points: sellerPts,
          wasteKg: totalWeight,
          idempotencyKey: `order:${order.id}:seller:${item.itemId}:${i}:sell_waste`,
        });
      }
    }
  }

  order.ecoPointsAwarded = true;
  order.ecoPointsEarnedBuyer = buyerTotal;
  order.updatedAt = new Date().toISOString();
  return buyerTotal;
}

export function buildLeaderboard(
  db: DatabaseState,
  period: 'all' | 'monthly' | 'weekly',
  currentUserId?: string,
) {
  const now = Date.now();
  const windowMs =
    period === 'weekly'
      ? 7 * 24 * 60 * 60 * 1000
      : period === 'monthly'
        ? 30 * 24 * 60 * 60 * 1000
        : Infinity;

  const periodPoints = new Map<string, number>();
  if (period !== 'all') {
    for (const tx of db.ecoPointTransactions) {
      const txTime = new Date(tx.createdAt).getTime();
      if (Number.isFinite(txTime) && now - txTime <= windowMs) {
        periodPoints.set(tx.userId, (periodPoints.get(tx.userId) ?? 0) + tx.points);
      }
    }
  }

  const ranked = db.users
    .map((u) => {
      const score = period === 'all' ? u.ecoPoints : Math.max(0, periodPoints.get(u.id) ?? 0);
      return {
        id: u.id,
        name: u.name,
        location: u.location,
        avatarInitials: u.avatarInitials,
        avatarTone: u.avatarTone,
        points: score,
        totalPoints: u.ecoPoints,
        wasteRecycledKg: u.wasteRecycledKg,
        craftsSold: u.craftsSold,
        level: getEcoLevel(u.ecoPoints),
        badgesCount: u.badges.length,
        isCurrentUser: currentUserId === u.id,
      };
    })
    .sort((a, b) => b.points - a.points || b.wasteRecycledKg - a.wasteRecycledKg)
    .map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));

  const currentUserEntry = currentUserId
    ? ranked.find((entry) => entry.id === currentUserId) ?? null
    : null;

  return {
    period,
    rankings: ranked,
    currentUser: currentUserEntry,
  };
}
