import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Flag, Heart, ShoppingBag, Star } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { apiRequest, formatINR, formatShortDate } from '../lib/api';
import type { CraftProduct, Review } from '../lib/types';

export function CraftDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, openAuthModal, addToCart, toggleWishlist, showToast } = useApp();
  const [product, setProduct] = useState<CraftProduct | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [activeImage, setActiveImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await apiRequest<{ product: CraftProduct; reviews: Review[] }>(
        `/api/crafts/${id}`,
      );
      setProduct(data.product);
      setReviews(data.reviews);
    } catch {
      setProduct(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  async function handleReview(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (!product) return;
    setSubmittingReview(true);
    try {
      const res = await apiRequest<{ review: Review; ratingAvg: number; ratingCount: number }>(
        `/api/crafts/${product.id}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({ rating, comment }),
        },
      );
      setReviews((prev) => [res.review, ...prev]);
      setProduct((prev) =>
        prev ? { ...prev, ratingAvg: res.ratingAvg, ratingCount: res.ratingCount } : prev,
      );
      setComment('');
      showToast('Thank you for reviewing this craft.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not post review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  }

  async function handleReport() {
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (!product) return;
    try {
      await apiRequest(`/api/crafts/${product.id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Listing reported for admin quality check.' }),
      });
      showToast('Listing reported for moderator review.', 'info');
    } catch {
      showToast('Could not submit report.', 'error');
    }
  }

  if (loading) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="h-96 bg-[#F1F5F0] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-[#16231B]">Craft not found</h1>
        <Link to="/crafts" className="inline-block mt-4 text-sm font-semibold text-[#1B5E3C] hover:underline">
          ← Back to Craft Marketplace
        </Link>
      </div>
    );
  }

  const wished = user?.wishlist.includes(product.id) ?? false;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 animate-soft-in">
      <Link
        to="/crafts"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A5D50] hover:text-[#1B5E3C] mb-8"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Crafts
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        {/* Gallery Left */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E2E8DF] bg-[#F1F5F0]">
            <SafeImage
              src={product.images[activeImage] || product.images[0] || ''}
              alt={product.title}
              className="w-full h-full object-cover"
              fallbackLabel={product.title}
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex items-center gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`w-24 aspect-[4/3] rounded-lg overflow-hidden border transition-colors ${
                    activeImage === idx ? 'border-[#1B5E3C] ring-1 ring-[#1B5E3C]' : 'border-[#E2E8DF]'
                  }`}
                >
                  <SafeImage src={img} alt={`${product.title} view ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Purchase Module Right */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24 bg-white rounded-xl border border-[#E2E8DF] p-6 sm:p-8 space-y-6">
            <div>
              <p className="text-xs text-[#4A5D50]">
                {product.category} · {product.wasteMaterialUsed} · {product.weightSavedKg} kg upcycled
              </p>
              <h1 className="font-display text-3xl font-semibold text-[#16231B] mt-2 leading-tight">
                {product.title}
              </h1>
              <div className="flex items-center gap-3 mt-3">
                <span className="font-mono text-2xl font-semibold text-[#16231B] tabular-nums">
                  {formatINR(product.price)}
                </span>
                {product.ratingCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-[#4A5D50] tabular-nums">
                    <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                    {product.ratingAvg} ({product.ratingCount})
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm text-[#4A5D50] leading-relaxed">{product.description}</p>

            <div className="py-4 border-y border-[#E2E8DF] grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-[#4A5D50]">Artisan</div>
                <div className="font-semibold text-[#16231B] mt-0.5">{product.sellerName}</div>
              </div>
              <div>
                <div className="text-[#4A5D50]">Origin</div>
                <div className="font-semibold text-[#16231B] mt-0.5">{product.location}</div>
              </div>
              <div>
                <div className="text-[#4A5D50]">Availability</div>
                <div className="font-semibold text-[#16231B] mt-0.5 tabular-nums">
                  {product.stock > 0 ? `${product.stock} ready to ship` : 'Out of stock'}
                </div>
              </div>
              <div>
                <div className="text-[#4A5D50]">Eco Reward</div>
                <div className="font-semibold text-[#1B5E3C] mt-0.5 font-mono tabular-nums">
                  +{20 * qty} Eco Points
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center border border-[#E2E8DF] rounded-lg">
                <button
                  type="button"
                  onClick={() => setQty((v) => Math.max(1, v - 1))}
                  className="px-3 py-2.5 text-sm font-semibold text-[#16231B] hover:bg-[#F1F5F0]"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="px-3 text-sm font-mono tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((v) => Math.min(product.stock || 1, v + 1))}
                  className="px-3 py-2.5 text-sm font-semibold text-[#16231B] hover:bg-[#F1F5F0]"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => void addToCart('craft', product.id, qty)}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] disabled:opacity-40 rounded-lg transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                Add to Cart
              </button>

              <button
                type="button"
                onClick={() => void toggleWishlist(product.id)}
                className={`p-2.5 border rounded-lg transition-colors ${
                  wished
                    ? 'border-[#1B5E3C] text-[#1B5E3C] bg-[#F1F5F0]'
                    : 'border-[#E2E8DF] text-[#4A5D50] hover:text-[#16231B]'
                }`}
                aria-label="Toggle wishlist"
              >
                <Heart className={`w-5 h-5 ${wished ? 'fill-current' : ''}`} />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-[#4A5D50]">
              <span>Free shipping on orders above ₹799</span>
              <button
                type="button"
                onClick={() => void handleReport()}
                className="inline-flex items-center gap-1 hover:text-red-700 transition-colors"
              >
                <Flag className="w-3.5 h-3.5" />
                Report
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 pt-12 border-t border-[#E2E8DF] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5">
          <h2 className="font-display text-2xl font-semibold text-[#16231B]">
            Customer Reviews
          </h2>
          <p className="text-sm text-[#4A5D50] mt-1">
            Verified feedback from EcoCraft buyers.
          </p>

          <form onSubmit={handleReview} className="mt-6 bg-white rounded-xl border border-[#E2E8DF] p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#4A5D50] mb-1.5">Your Rating</label>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= rating ? 'text-[#D97706] fill-[#D97706]' : 'text-[#E2E8DF]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A5D50] mb-1.5" htmlFor="review-comment">
                Share your experience
              </label>
              <textarea
                id="review-comment"
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How does the finish and craftsmanship hold up?"
                className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={submittingReview}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg disabled:opacity-60"
            >
              {user ? (submittingReview ? 'Posting...' : 'Post Review') : 'Sign In to Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {reviews.length === 0 ? (
            <p className="text-sm text-[#4A5D50] py-8">No reviews yet. Be the first to review this handmade craft.</p>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="bg-white rounded-xl border border-[#E2E8DF] p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-[#16231B]">{rev.userName}</div>
                  <div className="text-xs text-[#4A5D50] font-mono tabular-nums">
                    {rev.rating} / 5 · {formatShortDate(rev.createdAt)}
                  </div>
                </div>
                <p className="text-sm text-[#4A5D50] mt-2 leading-relaxed">{rev.comment}</p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
