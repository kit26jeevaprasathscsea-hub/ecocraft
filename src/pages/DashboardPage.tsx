import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, LogOut } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { apiRequest, formatINR, formatShortDate } from '../lib/api';
import type {
  BadgeItem,
  CraftProduct,
  EcoTransaction,
  OrderRecord,
  UserProfile,
} from '../lib/types';

interface DashboardPayload {
  user: UserProfile;
  rank: number | null;
  totalUsers: number;
  monthlyPoints: number;
  environmentalScore: number;
  co2SavedKg: number;
  transactions: EcoTransaction[];
  weeklySeries: Array<{ label: string; points: number }>;
  badges: BadgeItem[];
  wishlistProducts: CraftProduct[];
  orders: OrderRecord[];
}

export function DashboardPage() {
  const { user, openAuthModal, logout, showToast } = useApp();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const [editingProfile, setEditingProfile] = useState(false);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [bio, setBio] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await apiRequest<DashboardPayload>('/api/dashboard');
      setData(res);
      setName(res.user.name);
      setLocation(res.user.location);
      setBio(res.user.bio);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleSaveProfile() {
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, location, bio }),
      });
      setEditingProfile(false);
      showToast('Profile updated.');
      await loadDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  }

  if (!user) {
    return (
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#16231B]">
          Eco Impact Dashboard
        </h1>
        <p className="text-sm text-[#4A5D50] mt-2 max-w-md mx-auto">
          Sign in to track your Eco Points, recycled waste weight, Eco Level progress, badges,
          order tracking, and saved wishlist.
        </p>
        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="px-6 py-2.5 text-sm font-semibold text-[#16231B] border border-[#E2E8DF] rounded-lg"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="h-32 bg-[#F1F5F0] rounded-xl animate-pulse" />
        <div className="h-72 bg-[#F1F5F0] rounded-xl animate-pulse" />
      </div>
    );
  }

  const profile = data?.user ?? user;
  const level = profile.level;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-10 animate-soft-in">
      {/* Profile Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-[#E2E8DF]">
        <div className="flex items-center gap-4">
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center text-white font-semibold text-lg shrink-0"
            style={{ backgroundColor: profile.avatarTone }}
          >
            {profile.avatarInitials}
          </div>
          <div>
            <h1 className="font-display text-3xl font-semibold text-[#16231B]">
              {profile.name}
            </h1>
            <p className="text-sm text-[#4A5D50] mt-0.5">
              {level.name} · {profile.location}
              {data?.rank ? ` · Rank #${data.rank} of ${data.totalUsers}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {profile.role === 'admin' && (
            <Link
              to="/admin"
              className="px-4 py-2 text-xs font-semibold text-[#1B5E3C] border border-[#1B5E3C] rounded-lg hover:bg-[#F1F5F0]"
            >
              Admin Console
            </Link>
          )}
          <button
            type="button"
            onClick={() => setEditingProfile((v) => !v)}
            className="px-4 py-2 text-xs font-semibold text-[#16231B] border border-[#E2E8DF] rounded-lg hover:bg-white"
          >
            {editingProfile ? 'Close Edit' : 'Edit Profile'}
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#4A5D50] border border-[#E2E8DF] rounded-lg hover:text-[#16231B]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {editingProfile && (
        <div className="bg-white rounded-xl border border-[#E2E8DF] p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#4A5D50] mb-1">Display Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A5D50] mb-1">City</label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A5D50] mb-1">Short Bio</label>
            <div className="flex gap-2">
              <input
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="flex-1 px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
              />
              <button
                type="button"
                onClick={() => void handleSaveProfile()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3C] rounded-lg shrink-0"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6">
        <div className="bg-white rounded-xl border border-[#E2E8DF] p-5">
          <div className="text-xs text-[#4A5D50]">Total Eco Points</div>
          <div className="font-mono text-2xl font-semibold text-[#1B5E3C] mt-1 tabular-nums">
            {profile.ecoPoints.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8DF] p-5">
          <div className="text-xs text-[#4A5D50]">Waste Recycled</div>
          <div className="font-mono text-2xl font-semibold text-[#16231B] mt-1 tabular-nums">
            {profile.wasteRecycledKg} kg
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8DF] p-5">
          <div className="text-xs text-[#4A5D50]">Monthly Points</div>
          <div className="font-mono text-2xl font-semibold text-[#16231B] mt-1 tabular-nums">
            +{data?.monthlyPoints ?? 0}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8DF] p-5">
          <div className="text-xs text-[#4A5D50]">Crafts Bought / Sold</div>
          <div className="font-mono text-2xl font-semibold text-[#16231B] mt-1 tabular-nums">
            {profile.craftsBought} / {profile.craftsSold}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8DF] p-5 col-span-2 lg:col-span-1">
          <div className="text-xs text-[#4A5D50]">Impact Score</div>
          <div className="font-mono text-2xl font-semibold text-[#16231B] mt-1 tabular-nums">
            {data?.environmentalScore ?? 0}
          </div>
        </div>
      </div>

      {/* Level Progress & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8DF] p-6 flex flex-col justify-between space-y-6">
          <div>
            <div className="text-xs text-[#4A5D50]">Current Eco Level</div>
            <h2 className="font-display text-2xl font-semibold text-[#16231B] mt-1">
              {level.name}
            </h2>
            <p className="text-sm text-[#4A5D50] mt-2">
              {level.nextThreshold
                ? `${(level.nextThreshold - profile.ecoPoints).toLocaleString('en-IN')} points away from the next Eco Level.`
                : 'You have reached the highest EcoCraft sustainability level.'}
            </p>
          </div>

          <div>
            <div className="flex justify-between text-xs font-mono text-[#4A5D50] mb-2 tabular-nums">
              <span>{profile.ecoPoints} pts</span>
              <span>{level.nextThreshold ? `${level.nextThreshold} pts` : 'Max'}</span>
            </div>
            <div className="h-2.5 w-full bg-[#F1F5F0] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1B5E3C] rounded-full transition-all duration-300"
                style={{ width: `${level.progressPercent}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 mt-5 text-xs text-[#4A5D50]">
              <div>Bronze Recycler: 0–499</div>
              <div>Silver Eco Hero: 500–1499</div>
              <div>Gold Earth Saver: 1500–2999</div>
              <div>Platinum Champion: 3000+</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-xl border border-[#E2E8DF] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-sans text-base font-semibold text-[#16231B]">
                Weekly Eco Points Activity
              </h2>
              <p className="text-xs text-[#4A5D50]">
                Estimated CO2 avoided: <span className="font-mono tabular-nums">{data?.co2SavedKg ?? 0} kg</span>
              </p>
            </div>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.weeklySeries ?? []}>
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#4A5D50' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#4A5D50' }} axisLine={false} tickLine={false} width={36} />
                <Tooltip
                  cursor={{ fill: '#F1F5F0' }}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8DF', fontSize: '12px' }}
                />
                <Bar dataKey="points" fill="#1B5E3C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Eco Badges */}
      <section>
        <h2 className="font-display text-2xl font-semibold text-[#16231B] mb-4">
          Badges & Achievements
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(data?.badges ?? []).map((badge) => (
            <div
              key={badge.id}
              className={`rounded-xl border p-5 flex items-start gap-3.5 ${
                badge.earned
                  ? 'bg-white border-[#E2E8DF]'
                  : 'bg-[#FAFBF9] border-dashed border-[#E2E8DF] opacity-65'
              }`}
            >
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-white"
                style={{ backgroundColor: badge.earned ? badge.accentHex : '#94A3B8' }}
              >
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#16231B]">
                  {badge.name}
                  <span className="ml-2 text-xs font-normal text-[#4A5D50]">
                    {badge.earned ? 'Earned' : 'Locked'}
                  </span>
                </div>
                <p className="text-xs text-[#4A5D50] mt-1">{badge.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Transactions & Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white rounded-xl border border-[#E2E8DF] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8DF]">
            <h2 className="font-sans text-base font-semibold text-[#16231B]">
              Recent Eco Point Transactions
            </h2>
          </div>
          {(data?.transactions ?? []).length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4A5D50]">
              No point transactions yet. Buy a craft, sell recyclables, or publish a tutorial to start earning.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAFBF9] text-xs text-[#4A5D50]">
                  <tr>
                    <th className="text-left font-medium px-6 py-3">Activity</th>
                    <th className="text-left font-medium px-4 py-3">Date</th>
                    <th className="text-right font-medium px-6 py-3">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F0]">
                  {(data?.transactions ?? []).map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-6 py-3 text-[#16231B]">{tx.description}</td>
                      <td className="px-4 py-3 text-xs text-[#4A5D50] whitespace-nowrap">
                        {formatShortDate(tx.createdAt)}
                      </td>
                      <td className="px-6 py-3 text-right font-mono font-semibold text-[#1B5E3C] tabular-nums whitespace-nowrap">
                        {tx.points > 0 ? `+${tx.points}` : tx.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8DF] overflow-hidden h-fit">
          <div className="px-6 py-4 border-b border-[#E2E8DF]">
            <h2 className="font-sans text-base font-semibold text-[#16231B]">
              Your Orders
            </h2>
          </div>
          {(data?.orders ?? []).length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4A5D50]">
              No orders placed yet.
              <div className="mt-3">
                <Link to="/crafts" className="text-xs font-semibold text-[#1B5E3C] hover:underline">
                  Explore crafts →
                </Link>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#F1F5F0]">
              {(data?.orders ?? []).map((order) => (
                <div key={order.id} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-mono font-semibold text-[#16231B]">
                      {order.orderNumber}
                    </div>
                    <div className="text-xs text-[#4A5D50] mt-0.5 capitalize">
                      {order.orderStatus} · {order.paymentStatus} · {formatShortDate(order.createdAt)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-semibold text-[#16231B] tabular-nums">
                      {formatINR(order.total)}
                    </div>
                    <div className="text-xs text-[#1B5E3C] font-mono tabular-nums">
                      {order.ecoPointsAwarded ? `+${order.ecoPointsEarnedBuyer} pts` : 'Pending pts'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Wishlist */}
      {(data?.wishlistProducts ?? []).length > 0 && (
        <section>
          <h2 className="font-display text-2xl font-semibold text-[#16231B] mb-4">
            Saved Wishlist
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {(data?.wishlistProducts ?? []).map((craft) => (
              <Link
                key={craft.id}
                to={`/crafts/${craft.id}`}
                className="bg-white rounded-xl border border-[#E2E8DF] overflow-hidden hover:shadow-sm transition-shadow"
              >
                <div className="aspect-[4/3] bg-[#F1F5F0]">
                  <SafeImage src={craft.images[0] || ''} alt={craft.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-4">
                  <div className="text-sm font-semibold text-[#16231B] truncate">{craft.title}</div>
                  <div className="font-mono text-xs text-[#4A5D50] mt-1 tabular-nums">
                    {formatINR(craft.price)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
