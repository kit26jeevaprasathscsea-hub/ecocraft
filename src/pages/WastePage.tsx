import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Flag, Plus, Search, ShoppingBag, Upload, X } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { apiRequest, formatINR, uploadImageFile } from '../lib/api';
import type { WasteMaterial } from '../lib/types';

export function WastePage() {
  const { user, openAuthModal, addToCart, showToast } = useApp();
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState<WasteMaterial[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [location, setLocation] = useState('All');
  const [sort, setSort] = useState('newest');
  const [showSellModal, setShowSellModal] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [newCategory, setNewCategory] = useState('Plastic bottles');
  const [weightKg, setWeightKg] = useState('5');
  const [pricePerKg, setPricePerKg] = useState('25');
  const [newLocation, setNewLocation] = useState('Bengaluru');
  const [sellerContact, setSellerContact] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadWaste = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (category !== 'All') params.set('category', category);
      if (location !== 'All') params.set('location', location);
      params.set('sort', sort);
      const data = await apiRequest<{
        items: WasteMaterial[];
        categories: string[];
        locations: string[];
      }>(`/api/waste?${params.toString()}`);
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
    const timer = window.setTimeout(() => void loadWaste(), 180);
    return () => window.clearTimeout(timer);
  }, [loadWaste]);

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageFile(file);
      setImageUrl(url);
      showToast('Photo uploaded.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  }

  async function handleCreateWaste(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/waste', {
        method: 'POST',
        body: JSON.stringify({
          name,
          category: newCategory,
          weightKg: Number(weightKg),
          pricePerKg: Number(pricePerKg),
          location: newLocation,
          sellerContact,
          description,
          imageUrl,
        }),
      });
      showToast('Recyclable waste lot listed! Points credit after order completion.');
      setShowSellModal(false);
      setName('');
      setDescription('');
      setImageUrl('');
      await loadWaste();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not publish waste lot.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReport(id: string) {
    if (!user) {
      openAuthModal('login');
      return;
    }
    try {
      await apiRequest(`/api/waste/${id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Flagged for material cleanliness verification.' }),
      });
      showToast('Listing flagged for admin review.', 'info');
    } catch {
      showToast('Could not submit report.', 'error');
    }
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 animate-soft-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E2E8DF]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#16231B]">
            Recyclable Waste Marketplace
          </h1>
          <p className="text-sm sm:text-base text-[#4A5D50] mt-2 max-w-xl">
            Buy clean, sorted waste lots for crafting or list your recyclables to earn Eco Points
            per kilogram sold.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (user ? setShowSellModal(true) : openAuthModal('login'))}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Sell Waste Material
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 py-6">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F0] rounded-lg">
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
              placeholder="Search materials"
              aria-label="Search waste materials"
              className="w-full sm:w-52 pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E8DF] rounded-lg focus:border-[#1B5E3C]"
            />
          </div>
          <select
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            aria-label="Filter by location"
            className="px-3 py-2 text-sm bg-white border border-[#E2E8DF] rounded-lg"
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
            aria-label="Sort waste materials"
            className="px-3 py-2 text-sm bg-white border border-[#E2E8DF] rounded-lg"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price/kg: Low to High</option>
            <option value="weight_desc">Largest Weight</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 rounded-xl bg-[#F1F5F0] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-20 bg-white border border-[#E2E8DF] rounded-xl">
          <p className="text-base font-medium text-[#16231B]">No recyclable lots match those filters.</p>
          <button
            type="button"
            onClick={() => {
              setQ('');
              setCategory('All');
              setLocation('All');
            }}
            className="mt-4 px-4 py-2 text-xs font-semibold text-[#1B5E3C] border border-[#1B5E3C] rounded-lg"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {items.map((w) => {
            const lotPrice = w.totalPrice ?? Math.round(w.weightKg * w.pricePerKg);
            return (
              <div
                key={w.id}
                className="flex flex-col bg-white rounded-xl border border-[#E2E8DF] overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
              >
                <div className="aspect-[4/3] bg-[#F1F5F0] overflow-hidden">
                  <SafeImage
                    src={w.imageUrl}
                    alt={w.name}
                    className="w-full h-full object-cover"
                    fallbackLabel={w.category}
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between text-xs text-[#4A5D50]">
                    <span>{w.category} · {w.location}</span>
                    <span className="font-mono text-[#1B5E3C] tabular-nums">
                      +{w.sellerEcoPoints ?? 0} seller pts
                    </span>
                  </div>
                  <h2 className="font-sans text-base font-semibold text-[#16231B] mt-1.5">
                    {w.name}
                  </h2>
                  <p className="text-xs text-[#4A5D50] mt-2 leading-relaxed line-clamp-2">
                    {w.description}
                  </p>

                  <div className="mt-4 pt-3 border-t border-[#F1F5F0] flex items-center justify-between text-xs text-[#4A5D50]">
                    <span className="font-mono text-[#16231B] tabular-nums">
                      {w.weightKg} kg × {formatINR(w.pricePerKg)}/kg
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleReport(w.id)}
                      className="inline-flex items-center gap-1 hover:text-red-700"
                      aria-label="Report listing"
                    >
                      <Flag className="w-3 h-3" />
                      Flag
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div>
                      <div className="font-mono text-base font-semibold text-[#16231B] tabular-nums">
                        {formatINR(lotPrice)}
                      </div>
                      <div className="text-xs text-[#4A5D50]">Seller: {w.sellerName}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void addToCart('waste', w.id, 1)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Buy Lot
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sell Waste Modal */}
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
                  List Recyclable Waste
                </h2>
                <p className="text-xs text-[#4A5D50] mt-1">
                  Clean, sorted lots sell faster and earn higher Eco Points per kg.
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

            <form onSubmit={handleCreateWaste} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">Material Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Washed PET Beverage Bottles"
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
                    <option>Plastic bottles</option>
                    <option>Paper waste</option>
                    <option>Cardboard</option>
                    <option>Metal scraps</option>
                    <option>Textile waste</option>
                    <option>Glass waste</option>
                  </select>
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
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">Weight (kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    required
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">Price per kg (INR)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={pricePerKg}
                    onChange={(e) => setPricePerKg(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">Seller Contact (Email or Phone)</label>
                <input
                  value={sellerContact}
                  onChange={(e) => setSellerContact(e.target.value)}
                  placeholder="optional — defaults to account email"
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
                  placeholder="Note condition, cleanliness, and pickup availability."
                  className="w-full px-3.5 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">Photo (Upload or URL)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... or upload photo"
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
                  {submitting ? 'Listing...' : 'Publish Waste Lot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
