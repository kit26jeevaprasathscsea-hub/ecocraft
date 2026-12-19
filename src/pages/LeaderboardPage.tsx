import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import type { LeaderboardEntry } from '../lib/types';

interface LeaderboardPayload {
  period: 'all' | 'monthly' | 'weekly';
  rankings: LeaderboardEntry[];
  currentUser: LeaderboardEntry | null;
}

export function LeaderboardPage() {
  const { user, openAuthModal } = useApp();
  const [period, setPeriod] = useState<'all' | 'monthly' | 'weekly'>('all');
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest<LeaderboardPayload>(`/api/leaderboard?period=${period}`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [period, user?.id]);

  const topThree = data?.rankings.slice(0, 3) ?? [];
  const rest = data?.rankings ?? [];

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 animate-soft-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E2E8DF]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#16231B]">
            Eco Points Leaderboard
          </h1>
          <p className="text-sm sm:text-base text-[#4A5D50] mt-2">
            Live rankings updated automatically whenever recycling or craft orders complete.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F1F5F0] rounded-lg w-fit">
          {(
            [
              { id: 'all', label: 'All-Time' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'weekly', label: 'Weekly' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                period === tab.id
                  ? 'bg-white text-[#16231B] shadow-sm'
                  : 'text-[#4A5D50] hover:text-[#16231B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top 3 Gold, Silver, Bronze Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-44 rounded-xl bg-[#F1F5F0] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
          {topThree.map((entry) => {
            const rankStyle =
              entry.rank === 1
                ? { label: 'Gold Leader', border: 'border-[#D97706]', bg: 'bg-[#FFFBEB]', accent: 'text-[#B45309]' }
                : entry.rank === 2
                  ? { label: 'Silver Runner-Up', border: 'border-[#94A3B8]', bg: 'bg-[#F8FAFC]', accent: 'text-[#475569]' }
                  : { label: 'Bronze Contributor', border: 'border-[#B45309]/50', bg: 'bg-[#FFF7ED]', accent: 'text-[#9A3412]' };

            return (
              <div
                key={entry.id}
                className={`rounded-xl border ${rankStyle.border} ${rankStyle.bg} p-6 flex flex-col`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className={rankStyle.accent}>#{entry.rank} · {rankStyle.label}</span>
                  <Trophy className={`w-4 h-4 ${rankStyle.accent}`} />
                </div>

                <div className="flex items-center gap-3.5 mt-5">
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center text-white font-semibold shrink-0"
                    style={{ backgroundColor: entry.avatarTone }}
                  >
                    {entry.avatarInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="font-sans text-base font-semibold text-[#16231B] truncate">
                      {entry.name}
                    </div>
                    <div className="text-xs text-[#4A5D50] truncate">
                      {entry.location} · {entry.level.name}
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-black/5 flex items-baseline justify-between">
                  <span className="font-mono text-2xl font-semibold text-[#16231B] tabular-nums">
                    {entry.points.toLocaleString('en-IN')} pts
                  </span>
                  <span className="text-xs text-[#4A5D50] font-mono tabular-nums">
                    {entry.wasteRecycledKg} kg recycled
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Current User Highlight Banner */}
      <div className="mt-8 bg-white rounded-xl border border-[#E2E8DF] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {data?.currentUser ? (
          <>
            <div>
              <div className="text-xs text-[#4A5D50]">Your Current Position ({period})</div>
              <div className="text-base font-semibold text-[#16231B] mt-0.5">
                Rank #{data.currentUser.rank} · {data.currentUser.name}
              </div>
            </div>
            <div className="font-mono text-lg font-semibold text-[#1B5E3C] tabular-nums">
              {data.currentUser.points.toLocaleString('en-IN')} Eco Points
            </div>
          </>
        ) : (
          <>
            <div className="text-sm text-[#4A5D50]">
              Sign in to highlight your live rank and track your climb toward Platinum Green Champion.
            </div>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3C] rounded-lg shrink-0"
            >
              Sign In
            </button>
          </>
        )}
      </div>

      {/* Full Ranking Table */}
      <div className="mt-8 bg-white rounded-xl border border-[#E2E8DF] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAFBF9] text-xs text-[#4A5D50] border-b border-[#E2E8DF]">
              <tr>
                <th className="text-left font-medium px-6 py-3.5 w-20">Rank</th>
                <th className="text-left font-medium px-4 py-3.5">Contributor</th>
                <th className="text-left font-medium px-4 py-3.5">Eco Level</th>
                <th className="text-right font-medium px-4 py-3.5">Waste (kg)</th>
                <th className="text-right font-medium px-4 py-3.5">Crafts Sold</th>
                <th className="text-right font-medium px-6 py-3.5">Eco Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F0]">
              {rest.map((entry) => (
                <tr
                  key={entry.id}
                  className={entry.isCurrentUser ? 'bg-[#F1F5F0]' : 'hover:bg-[#FAFBF9]'}
                >
                  <td className="px-6 py-3.5 font-mono font-semibold text-[#16231B] tabular-nums">
                    #{entry.rank}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold shrink-0"
                        style={{ backgroundColor: entry.avatarTone }}
                      >
                        {entry.avatarInitials}
                      </div>
                      <div>
                        <div className="font-semibold text-[#16231B]">
                          {entry.name} {entry.isCurrentUser ? '(You)' : ''}
                        </div>
                        <div className="text-xs text-[#4A5D50]">{entry.location}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#4A5D50]">{entry.level.name}</td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#16231B]">
                    {entry.wasteRecycledKg}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#16231B]">
                    {entry.craftsSold}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono font-semibold text-[#1B5E3C] tabular-nums">
                    {entry.points.toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
