import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Plus, Search, ShoppingBag, Star, Upload, X } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { apiRequest, formatINR, uploadImageFile } from '../lib/api';
import type { CraftProduct } from '../lib/types';

export function CraftsPage() {
  const { user, openAuthModal, addToCart, toggleWishlist, showToast } = useApp();
  const [items, setItems] = useState<CraftProduct[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [category, setCategory] = useState('All');
  const [location, setLocation] = useState('All');
  const [sort, setSort] = useState('newest');
  const [showSellModal, setShowSellModal] = useState(false);

  // New craft form state
  const [title, setTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Flower Pots');
  const [price, setPrice] = useState('599');
  const [stock, setStock] = useState('5');
  const [wasteMaterialUsed, setWasteMaterialUsed] = useState('Plastic bottles');
  const [weightSavedKg, setWeightSavedKg] = useState('0.5');
  const [newLocation, setNewLocation] = useState('Bengaluru');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadCrafts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (category !== 'All') params.set('category', category);
      if (location !== 'All') params.set('location', location);
      params.set('sort', sort);
      const data = await apiRequest<{
        items: CraftProduct[];
        categories: string[];
        locations: string[];
      }>(`/api/crafts?${params.toString()}`);
      setItems(data.items);
      setCategories(data.categories);
      setLocations(data.locations);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [q, category, location, sort]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadCrafts(), 180);
    return () => window.clearTimeout(timer);
  }, [loadCrafts]);

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageFile(file);
      setImageUrl(url);
      showToast('Image uploaded successfully.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  }

  async function handleCreateCraft(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/crafts', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category: newCategory,
          price: Number(price),
          stock: Number(stock),
          wasteMaterialUsed,
          weightSavedKg: Number(weightSavedKg),
          location: newLocation,
          description,
          imageUrl,
        }),
      });
      showToast('Craft listed! You earn +30 Eco Points per completed sale.');
      setShowSellModal(false);
      setTitle('');
      setDescription('');
      setImageUrl('');
      await loadCrafts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not publish listing.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 animate-soft-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E2E8DF]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#16231B]">
            Handmade Craft Marketplace
          </h1>
          <p className="text-sm sm:text-base text-[#4A5D50] mt-2 max-w-xl">
            Every purchase supports independent circular artisans and earns you +20 Eco Points upon
            order completion.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (user ? setShowSellModal(true) : openAuthModal('login'))}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Sell Handmade Craft
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 py-6">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F0] rounded-lg w-fit">
          {['All', ...categories].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-white text-[#16231B] shadow-sm'
                  : 'text-[#4A5D50] hover:text-[#16231B]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-4 h-4 text-[#4A5D50] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search crafts or materials"
              aria-label="Search craft products"
              className="w-full sm:w-56 pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E8DF] rounded-lg focus:border-[#1B5E3C]"
            />
          </div>

          <select
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            aria-label="Filter by city"
            className="px-3 py-2 text-sm bg-white border border-[#E2E8DF] rounded-lg focus:border-[#1B5E3C]"
          >
            <option value="All">All Cities</option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort crafts"
            className="px-3 py-2 text-sm bg-white border border-[#E2E8DF] rounded-lg focus:border-[#1B5E3C]"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-80 rounded-xl bg-[#F1F5F0] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-20 bg-white border border-[#E2E8DF] rounded-xl">
          <p className="text-base font-medium text-[#16231B]">No crafts match your current filters.</p>
          <p className="text-sm text-[#4A5D50] mt-1">Try clearing your search or switching category.</p>
          <button
            type="button"
            onClick={() => {
              setQ('');
              setCategory('All');
              setLocation('All');
            }}
            className="mt-4 px-4 py-2 text-xs font-semibold text-[#1B5E3C] border border-[#1B5E3C] rounded-lg hover:bg-[#F1F5F0]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {items.map((craft) => {
            const wished = user?.wishlist.includes(craft.id) ?? false;
            return (
              <div
                key={craft.id}
                className="group flex flex-col bg-white rounded-xl border border-[#E2E8DF] overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
              >
                <div className="relative aspect-[4/3] bg-[#F1F5F0] overflow-hidden">
                  <Link to={`/crafts/${craft.id}`} className="block w-full h-full">
                    <SafeImage
                      src={craft.images[0] || ''}
                      alt={craft.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      fallbackLabel={craft.category}
                    />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void toggleWishlist(craft.id)}
                    aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
                    className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center bg-white/95 border border-[#E2E8DF] transition-colors ${
                      wished ? 'text-[#1B5E3C]' : 'text-[#4A5D50] hover:text-[#16231B]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${wished ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between text-xs text-[#4A5D50]">
                    <span>
                      {craft.category} · {craft.weightSavedKg} kg upcycled
                    </span>
                    {craft.ratingCount > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#16231B]">
                        <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                        {craft.ratingAvg}
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/crafts/${craft.id}`}
                    className="font-sans text-base font-semibold text-[#16231B] mt-1.5 hover:text-[#1B5E3C] transition-colors"
                  >
                    {craft.title}
                  </Link>
                  <p className="text-xs text-[#4A5D50] mt-1">
                    {craft.sellerName} · {craft.location} ·{' '}
                    <span className="tabular-nums">{craft.stock} in stock</span>
                  </p>

                  <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#F1F5F0]">
                    <span className="font-mono text-base font-semibold text-[#16231B] tabular-nums">
                      {formatINR(craft.price)}
                    </span>
                    <button
                      type="button"
                      disabled={craft.stock <= 0}
                      onClick={() => void addToCart('craft', craft.id, 1)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      {craft.stock > 0 ? 'Add to Cart' : 'Sold Out'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sell Handmade Craft Modal */}
      {showSellModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#16231B]/45 p-4"
          onClick={() => setShowSellModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-xl border border-[#E2E8DF] p-6 animate-soft-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#16231B]">
                  List Handmade Craft
                </h2>
                <p className="text-xs text-[#4A5D50] mt-1">
                  Earn +30 Eco Points every time your craft order is completed.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSellModal(false)}
                className="p-2 rounded-lg text-[#4A5D50] hover:bg-[#F1F5F0]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCraft} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">Product Name</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Hand-painted Bottle Herb Planter"
                  className="w-full px-3.5 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg bg-white"
                  >
                    <option>Flower Pots</option>
                    <option>Wall Hangings</option>
                    <option>Organizers</option>
                    <option>Eco Jewelry</option>
                    <option>Paper Decor</option>
                    <option>Home Decor</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">Waste Used</label>
                  <input
                    required
                    value={wasteMaterialUsed}
                    onChange={(e) => setWasteMaterialUsed(e.target.value)}
                    placeholder="Plastic bottles"
                    className="w-full px-3.5 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">Price (INR)</label>
                  <input
                    type="number"
                    min="20"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">Stock</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">Weight (kg)</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.05"
                    required
                    value={weightSavedKg}
                    onChange={(e) => setWeightSavedKg(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">City</label>
                <input
                  required
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">Description</label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe how you crafted this item from recycled materials..."
                  className="w-full px-3.5 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">
                  Product Image (Upload or URL)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... or upload below"
                    className="flex-1 px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#E2E8DF] rounded-lg cursor-pointer hover:bg-[#F1F5F0] whitespace-nowrap shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? 'Uploading...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => void handleFileUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSellModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4A5D50] border border-[#E2E8DF] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploading}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg disabled:opacity-60"
                >
                  {submitting ? 'Publishing...' : 'Publish Craft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
