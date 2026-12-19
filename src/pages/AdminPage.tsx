import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { apiRequest, formatINR, formatShortDate } from '../lib/api';
import type {
  CraftProduct,
  EcoPointRules,
  OrderRecord,
  UserProfile,
  WasteMaterial,
} from '../lib/types';

interface AdminOverview {
  storageMode: string;
  kpis: {
    totalRevenue: number;
    totalWasteRecycledKg: number;
    totalUsers: number;
    totalOrders: number;
    totalCrafts: number;
    totalWasteLots: number;
    reportedCount: number;
  };
  wasteBreakdown: Array<{ category: string; kg: number }>;
  users: UserProfile[];
  crafts: CraftProduct[];
  waste: WasteMaterial[];
  orders: OrderRecord[];
  ecoRules: EcoPointRules;
}

export function AdminPage() {
  const { user, openAuthModal, showToast } = useApp();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [rules, setRules] = useState<EcoPointRules | null>(null);
  const [tab, setTab] = useState<'overview' | 'orders' | 'users' | 'listings' | 'points'>('overview');
  const [adminStatus, setAdminStatus] = useState<{ canClaim: boolean } | null>(null);
  const [adjustUserId, setAdjustUserId] = useState('');
  const [adjustPoints, setAdjustPoints] = useState('50');
  const [adjustReason, setAdjustReason] = useState('');

  const loadAdmin = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    try {
      const res = await apiRequest<AdminOverview>('/api/admin/overview');
      setData(res);
      setRules(res.ecoRules);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin console.', 'error');
    }
  }, [user, showToast]);

  useEffect(() => {
    apiRequest<{ canClaim: boolean }>('/api/auth/admin-status')
      .then(setAdminStatus)
      .catch(() => setAdminStatus(null));
    void loadAdmin();
  }, [loadAdmin]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-[680px] mx-auto px-4 sm:px-6 py-20 text-center">
        <ShieldCheck className="w-10 h-10 text-[#1B5E3C] mx-auto mb-3 stroke-[1.5]" />
        <h1 className="font-display text-3xl font-semibold text-[#16231B]">
          Admin Console
        </h1>
        <p className="text-sm text-[#4A5D50] mt-2">
          {adminStatus?.canClaim
            ? 'No admin account has been configured yet. Complete the one-time Admin Setup to manage EcoCraft.'
            : 'Sign in with your administrator account to manage orders, users, listings, and Eco Point rules.'}
        </p>
        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            type="button"
            onClick={() => openAuthModal(adminStatus?.canClaim ? 'admin' : 'login')}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg"
          >
            {adminStatus?.canClaim ? 'Set Up Admin Account' : 'Sign In as Admin'}
          </button>
        </div>
      </div>
    );
  }

  async function saveRules(e: FormEvent) {
    e.preventDefault();
    if (!rules) return;
    try {
      await apiRequest('/api/admin/eco-rules', {
        method: 'PUT',
        body: JSON.stringify(rules),
      });
      showToast('Eco Points rules saved.');
      await loadAdmin();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save rules.', 'error');
    }
  }

  async function handleOrderStatus(id: string, orderStatus: string) {
    try {
      await apiRequest(`/api/admin/orders/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ orderStatus }),
      });
      showToast('Order status updated. Verified Eco Points synced.');
      await loadAdmin();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  }

  async function handleAdjustPoints(e: FormEvent) {
    e.preventDefault();
    if (!adjustUserId) return;
    try {
      await apiRequest(`/api/admin/users/${adjustUserId}/adjust-points`, {
        method: 'POST',
        body: JSON.stringify({ points: Number(adjustPoints), reason: adjustReason || 'Admin adjustment' }),
      });
      showToast('Eco Points adjusted.');
      setAdjustReason('');
      await loadAdmin();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Adjustment failed.', 'error');
    }
  }

  async function handleModerateCraft(id: string, status: 'active' | 'hidden', clearReport = false) {
    try {
      await apiRequest(`/api/admin/crafts/${id}/moderate`, {
        method: 'PUT',
        body: JSON.stringify({ status, clearReport }),
      });
      showToast('Craft listing updated.');
      await loadAdmin();
    } catch {
      showToast('Could not update listing.', 'error');
    }
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8 animate-soft-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E8DF]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#16231B]">
            Admin Dashboard
          </h1>
          <p className="text-sm text-[#4A5D50] mt-1">
            Marketplace operations, Eco Points configuration, moderation, and recycling impact.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F0] rounded-lg w-fit">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'orders', label: 'Orders' },
              { id: 'users', label: 'Users' },
              { id: 'listings', label: 'Listings' },
              { id: 'points', label: 'Eco Rules' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-white text-[#16231B] shadow-sm'
                  : 'text-[#4A5D50] hover:text-[#16231B]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-xl border border-[#E2E8DF] p-5">
          <div className="text-xs text-[#4A5D50]">Marketplace Revenue</div>
          <div className="font-mono text-2xl font-semibold text-[#16231B] mt-1 tabular-nums">
            {formatINR(data?.kpis.totalRevenue ?? 0)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8DF] p-5">
          <div className="text-xs text-[#4A5D50]">Total Recycled Waste</div>
          <div className="font-mono text-2xl font-semibold text-[#1B5E3C] mt-1 tabular-nums">
            {data?.kpis.totalWasteRecycledKg ?? 0} kg
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8DF] p-5">
          <div className="text-xs text-[#4A5D50]">Members & Orders</div>
          <div className="font-mono text-2xl font-semibold text-[#16231B] mt-1 tabular-nums">
            {data?.kpis.totalUsers ?? 0} / {data?.kpis.totalOrders ?? 0}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8DF] p-5">
          <div className="text-xs text-[#4A5D50]">Reported Listings</div>
          <div className="font-mono text-2xl font-semibold text-[#16231B] mt-1 tabular-nums">
            {data?.kpis.reportedCount ?? 0}
          </div>
        </div>
      </div>

      {tab === 'overview' && (
        <div className="bg-white rounded-xl border border-[#E2E8DF] p-6">
          <h2 className="font-sans text-base font-semibold text-[#16231B] mb-1">
            Recyclable Waste Supply by Category (kg)
          </h2>
          <p className="text-xs text-[#4A5D50] mb-6">
            Active storage backend: {data?.storageMode ?? 'Loading...'}
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.wasteBreakdown ?? []}>
                <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#4A5D50' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#4A5D50' }} axisLine={false} tickLine={false} width={40} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8DF', fontSize: '12px' }} />
                <Bar dataKey="kg" fill="#1B5E3C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="bg-white rounded-xl border border-[#E2E8DF] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAFBF9] text-xs text-[#4A5D50] border-b border-[#E2E8DF]">
              <tr>
                <th className="text-left font-medium px-6 py-3">Order</th>
                <th className="text-left font-medium px-4 py-3">Buyer</th>
                <th className="text-left font-medium px-4 py-3">Date</th>
                <th className="text-right font-medium px-4 py-3">Total</th>
                <th className="text-left font-medium px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F0]">
              {(data?.orders ?? []).map((ord) => (
                <tr key={ord.id}>
                  <td className="px-6 py-3 font-mono font-semibold text-[#16231B]">
                    {ord.orderNumber}
                  </td>
                  <td className="px-4 py-3 text-[#16231B]">{ord.buyerName}</td>
                  <td className="px-4 py-3 text-xs text-[#4A5D50]">{formatShortDate(ord.createdAt)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatINR(ord.total)}</td>
                  <td className="px-6 py-3">
                    <select
                      value={ord.orderStatus}
                      onChange={(e) => void handleOrderStatus(ord.id, e.target.value)}
                      className="px-2.5 py-1 text-xs border border-[#E2E8DF] rounded-md bg-white"
                    >
                      <option value="placed">placed</option>
                      <option value="confirmed">confirmed</option>
                      <option value="shipped">shipped</option>
                      <option value="delivered">delivered</option>
                      <option value="cancelled">cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAdjustPoints}
            className="bg-white rounded-xl border border-[#E2E8DF] p-5 flex flex-wrap items-end gap-3"
          >
            <div className="flex-1 min-w-[180px]">
              <label className="block text-xs font-medium text-[#4A5D50] mb-1">Member</label>
              <select
                required
                value={adjustUserId}
                onChange={(e) => setAdjustUserId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg bg-white"
              >
                <option value="">Select member...</option>
                {(data?.users ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.ecoPoints} pts)
                  </option>
                ))}
              </select>
            </div>
            <div className="w-28">
              <label className="block text-xs font-medium text-[#4A5D50] mb-1">Points (+/-)</label>
              <input
                type="number"
                required
                value={adjustPoints}
                onChange={(e) => setAdjustPoints(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg font-mono"
              />
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-medium text-[#4A5D50] mb-1">Reason</label>
              <input
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="Verified offline drop-off drive"
                className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#1B5E3C] rounded-lg"
            >
              Adjust Points
            </button>
          </form>

          <div className="bg-white rounded-xl border border-[#E2E8DF] overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAFBF9] text-xs text-[#4A5D50] border-b border-[#E2E8DF]">
                <tr>
                  <th className="text-left font-medium px-6 py-3">Name</th>
                  <th className="text-left font-medium px-4 py-3">Email</th>
                  <th className="text-left font-medium px-4 py-3">Role</th>
                  <th className="text-right font-medium px-4 py-3">Waste (kg)</th>
                  <th className="text-right font-medium px-6 py-3">Eco Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F0]">
                {(data?.users ?? []).map((u) => (
                  <tr key={u.id}>
                    <td className="px-6 py-3 font-semibold text-[#16231B]">{u.name}</td>
                    <td className="px-4 py-3 text-xs text-[#4A5D50]">{u.email}</td>
                    <td className="px-4 py-3 text-xs capitalize text-[#4A5D50]">{u.role}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{u.wasteRecycledKg}</td>
                    <td className="px-6 py-3 text-right font-mono font-semibold text-[#1B5E3C] tabular-nums">
                      {u.ecoPoints.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'listings' && (
        <div className="bg-white rounded-xl border border-[#E2E8DF] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAFBF9] text-xs text-[#4A5D50] border-b border-[#E2E8DF]">
              <tr>
                <th className="text-left font-medium px-6 py-3">Craft Listing</th>
                <th className="text-left font-medium px-4 py-3">Seller</th>
                <th className="text-left font-medium px-4 py-3">Report</th>
                <th className="text-left font-medium px-4 py-3">Status</th>
                <th className="text-right font-medium px-6 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F0]">
              {(data?.crafts ?? []).map((c) => (
                <tr key={c.id}>
                  <td className="px-6 py-3 font-medium text-[#16231B]">{c.title}</td>
                  <td className="px-4 py-3 text-xs text-[#4A5D50]">{c.sellerName}</td>
                  <td className="px-4 py-3 text-xs text-[#4A5D50]">
                    {c.reported ? `Flagged: ${c.reportReason}` : 'Clear'}
                  </td>
                  <td className="px-4 py-3 text-xs capitalize text-[#4A5D50]">{c.status}</td>
                  <td className="px-6 py-3 text-right space-x-2 whitespace-nowrap">
                    {c.reported && (
                      <button
                        type="button"
                        onClick={() => void handleModerateCraft(c.id, 'active', true)}
                        className="text-xs font-semibold text-[#1B5E3C] hover:underline"
                      >
                        Approve
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void handleModerateCraft(c.id, c.status === 'active' ? 'hidden' : 'active')
                      }
                      className="text-xs font-semibold text-[#4A5D50] hover:text-[#16231B]"
                    >
                      {c.status === 'active' ? 'Hide' : 'Restore'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'points' && rules && (
        <form onSubmit={saveRules} className="bg-white rounded-xl border border-[#E2E8DF] p-6 space-y-5 max-w-2xl">
          <h2 className="font-display text-2xl font-semibold text-[#16231B]">
            Configure Eco Points Rules
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                ['buyCraft', 'Buy 1 handmade craft'],
                ['sellCraft', 'Sell 1 handmade craft'],
                ['sellPlasticPerKg', 'Sell plastic waste (per kg)'],
                ['sellPaperPerKg', 'Sell paper waste (per kg)'],
                ['sellCardboardPerKg', 'Sell cardboard (per kg)'],
                ['sellTextilePerKg', 'Sell textile waste (per kg)'],
                ['sellMetalPerKg', 'Sell metal scraps (per kg)'],
                ['sellGlassPerKg', 'Sell glass waste (per kg)'],
                ['publishTutorial', 'Publish DIY tutorial'],
              ] as Array<[keyof EcoPointRules, string]>
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">{label}</label>
                <input
                  type="number"
                  min="0"
                  max="500"
                  value={rules[key]}
                  onChange={(e) => setRules({ ...rules, [key]: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg font-mono tabular-nums"
                />
              </div>
            ))}
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg"
          >
            Save Point Rules
          </button>
        </form>
      )}
    </div>
  );
}
