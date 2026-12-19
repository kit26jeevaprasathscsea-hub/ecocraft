import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Bookmark, Clock, Plus, Search, Upload, X } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { apiRequest, uploadImageFile } from '../lib/api';
import type { Tutorial } from '../lib/types';

export function TutorialsPage() {
  const { user, openAuthModal, refreshMe, showToast } = useApp();
  const [items, setItems] = useState<Tutorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [difficulty, setDifficulty] = useState('All');
  const [activeTutorial, setActiveTutorial] = useState<Tutorial | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  // Upload tutorial form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Plastic Upcycling');
  const [newDiff, setNewDiff] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [estimatedTime, setEstimatedTime] = useState('45 mins');
  const [description, setDescription] = useState('');
  const [materialsText, setMaterialsText] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadTutorials = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (difficulty !== 'All') params.set('difficulty', difficulty);
      const data = await apiRequest<{ items: Tutorial[] }>(`/api/tutorials?${params.toString()}`);
      setItems(data.items);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [q, difficulty]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadTutorials(), 180);
    return () => window.clearTimeout(timer);
  }, [loadTutorials]);

  async function toggleFavorite(id: string) {
    if (!user) {
      openAuthModal('login');
      return;
    }
    try {
      const res = await apiRequest<{ favorited: boolean; favoritesCount: number }>(
        `/api/tutorials/${id}/favorite`,
        { method: 'POST' },
      );
      setItems((prev) =>
        prev.map((t) => (t.id === id ? { ...t, favoritesCount: res.favoritesCount } : t)),
      );
      await refreshMe();
      showToast(res.favorited ? 'Saved to favorite tutorials.' : 'Removed from favorites.', 'info');
    } catch {
      showToast('Could not save favorite.', 'error');
    }
  }

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageFile(file);
      setImageUrl(url);
      showToast('Tutorial photo uploaded.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmitTutorial(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const requiredMaterials = materialsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const steps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((line, idx) => ({
        title: `Step ${idx + 1}`,
        instruction: line,
      }));

    try {
      const res = await apiRequest<{ pointsAwarded: number }>('/api/tutorials', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          difficulty: newDiff,
          estimatedTime,
          description,
          requiredMaterials,
          steps,
          imageUrl,
          videoUrl,
        }),
      });
      showToast(`Tutorial published! You earned +${res.pointsAwarded} Eco Points.`);
      setShowUpload(false);
      setTitle('');
      setDescription('');
      setMaterialsText('');
      setStepsText('');
      setImageUrl('');
      setVideoUrl('');
      await loadTutorials();
      await refreshMe();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not publish tutorial.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 animate-soft-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E2E8DF]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#16231B]">
            DIY Upcycling Tutorials
          </h1>
          <p className="text-sm sm:text-base text-[#4A5D50] mt-2 max-w-xl">
            Step-by-step craft guides turning everyday waste into useful objects. Share your own
            guide and earn +25 Eco Points.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (user ? setShowUpload(true) : openAuthModal('login'))}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Upload Tutorial
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-6">
        <div className="flex items-center gap-1 p-1 bg-[#F1F5F0] rounded-lg w-fit">
          {['All', 'Beginner', 'Intermediate', 'Advanced'].map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setDifficulty(level)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                difficulty === level
                  ? 'bg-white text-[#16231B] shadow-sm'
                  : 'text-[#4A5D50] hover:text-[#16231B]'
              }`}
            >
              {level}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#4A5D50] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search guides or materials"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E8DF] rounded-lg"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-72 bg-[#F1F5F0] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
          {items.map((tut) => {
            const saved = user?.favoriteTutorials.includes(tut.id) ?? false;
            return (
              <div
                key={tut.id}
                className="bg-white rounded-xl border border-[#E2E8DF] overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] bg-[#F1F5F0] overflow-hidden">
                  <SafeImage
                    src={tut.imageUrl}
                    alt={tut.title}
                    className="w-full h-full object-cover"
                    fallbackLabel={tut.category}
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-center justify-between text-xs text-[#4A5D50]">
                    <span>{tut.category} · {tut.difficulty}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {tut.estimatedTime}
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-[#16231B] mt-2">
                    {tut.title}
                  </h2>
                  <p className="text-sm text-[#4A5D50] mt-2 leading-relaxed">{tut.description}</p>

                  <div className="mt-auto pt-5 flex items-center justify-between border-t border-[#F1F5F0]">
                    <button
                      type="button"
                      onClick={() => setActiveTutorial(tut)}
                      className="text-sm font-semibold text-[#1B5E3C] hover:underline underline-offset-4"
                    >
                      Read {tut.steps.length} steps →
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleFavorite(tut.id)}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        saved ? 'text-[#1B5E3C]' : 'text-[#4A5D50] hover:text-[#16231B]'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                      <span className="font-mono tabular-nums">{tut.favoritesCount}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tutorial Detail Drawer Modal */}
      {activeTutorial && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#16231B]/45 p-4"
          onClick={() => setActiveTutorial(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-xl border border-[#E2E8DF] p-6 sm:p-8 animate-soft-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-[#4A5D50]">
                  {activeTutorial.category} · {activeTutorial.difficulty} · {activeTutorial.estimatedTime}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#16231B] mt-1">
                  {activeTutorial.title}
                </h2>
                <div className="text-xs text-[#4A5D50] mt-1">
                  By {activeTutorial.authorName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTutorial(null)}
                className="p-2 rounded-lg text-[#4A5D50] hover:bg-[#F1F5F0]"
                aria-label="Close tutorial"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="aspect-[16/9] rounded-lg overflow-hidden bg-[#F1F5F0] mt-5">
              <SafeImage src={activeTutorial.imageUrl} alt={activeTutorial.title} className="w-full h-full object-cover" />
            </div>

            <div className="mt-6">
              <h3 className="font-sans text-sm font-semibold text-[#16231B] mb-2">
                Required Waste Materials & Tools
              </h3>
              <ul className="list-disc pl-5 text-sm text-[#4A5D50] space-y-1">
                {activeTutorial.requiredMaterials.map((mat, i) => (
                  <li key={`${mat}-${i}`}>{mat}</li>
                ))}
              </ul>
            </div>

            <div className="mt-6 space-y-4">
              <h3 className="font-sans text-sm font-semibold text-[#16231B]">
                Step-by-Step Instructions
              </h3>
              {activeTutorial.steps.map((step, i) => (
                <div key={`${step.title}-${i}`} className="pb-4 border-b border-[#F1F5F0] last:border-b-0">
                  <div className="text-sm font-semibold text-[#16231B]">
                    <span className="font-mono text-[#1B5E3C] mr-2">0{i + 1}.</span>
                    {step.title}
                  </div>
                  <p className="text-sm text-[#4A5D50] mt-1 leading-relaxed">{step.instruction}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Upload Tutorial Modal */}
      {showUpload && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#16231B]/45 p-4"
          onClick={() => setShowUpload(false)}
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
                  Publish DIY Tutorial
                </h2>
                <p className="text-xs text-[#4A5D50] mt-1">
                  Earn +25 Eco Points for sharing a step-by-step craft guide.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="p-2 rounded-lg text-[#4A5D50] hover:bg-[#F1F5F0]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitTutorial} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">Tutorial Title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">Category</label>
                  <input
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">Difficulty</label>
                  <select
                    value={newDiff}
                    onChange={(e) =>
                      setNewDiff(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')
                    }
                    className="w-full px-2.5 py-2 text-sm border border-[#E2E8DF] rounded-lg bg-white"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">Est. Time</label>
                  <input
                    value={estimatedTime}
                    onChange={(e) => setEstimatedTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">Overview</label>
                <textarea
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">
                  Required Materials (one per line)
                </label>
                <textarea
                  required
                  rows={3}
                  value={materialsText}
                  onChange={(e) => setMaterialsText(e.target.value)}
                  placeholder={'2 plastic bottles\nCraft glue\nAcrylic paint'}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">
                  Steps (one step per line)
                </label>
                <textarea
                  required
                  rows={4}
                  value={stepsText}
                  onChange={(e) => setStepsText(e.target.value)}
                  placeholder={'Wash and dry the bottles.\nCut along the marked line.\nPaint two thin matte coats.'}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">Cover Photo</label>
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
                    {uploading ? '...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => void handleFileUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">Video URL (optional)</label>
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4A5D50] border border-[#E2E8DF] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploading}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#1B5E3C] rounded-lg disabled:opacity-60"
                >
                  {submitting ? 'Publishing...' : 'Publish Guide'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
