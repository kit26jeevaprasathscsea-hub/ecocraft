import { type FormEvent, useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import type { UserProfile } from '../lib/types';

export function AuthModal() {
  const { authModalOpen, authModalTab, closeAuthModal, setSession, showToast } = useApp();
  const [tab, setTab] = useState<'login' | 'register' | 'admin'>(authModalTab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [location, setLocation] = useState('Bengaluru');
  const [isSeller, setIsSeller] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [adminStatus, setAdminStatus] = useState<{ canClaim: boolean; claimed: boolean } | null>(null);

  useEffect(() => {
    if (authModalOpen) {
      setTab(authModalTab);
      setError('');
      apiRequest<{ canClaim: boolean; claimed: boolean }>('/api/auth/admin-status')
        .then(setAdminStatus)
        .catch(() => setAdminStatus(null));
    }
  }, [authModalOpen, authModalTab]);

  if (!authModalOpen) {
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (tab === 'login') {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        await setSession(res.token, res.user);
        showToast(`Welcome back, ${res.user.name}.`);
      } else if (tab === 'register') {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password, location, isSeller }),
        });
        await setSession(res.token, res.user);
        showToast(`Account created. Start recycling to earn Eco Points!`);
      } else {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/claim-admin', {
          method: 'POST',
          body: JSON.stringify({ name: name || 'EcoCraft Admin', email, password }),
        });
        await setSession(res.token, res.user);
        showToast('Admin account configured and locked.');
      }
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#16231B]/45 backdrop-blur-[2px] p-4"
      onClick={closeAuthModal}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="w-full max-w-md bg-white rounded-xl border border-[#E2E8DF] shadow-lg overflow-hidden animate-soft-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <div>
            <h2 id="auth-modal-title" className="text-2xl font-semibold text-[#16231B]">
              {tab === 'login'
                ? 'Sign in to EcoCraft'
                : tab === 'register'
                  ? 'Join the marketplace'
                  : 'First-run Admin Setup'}
            </h2>
            <p className="text-sm text-[#4A5D50] mt-1">
              {tab === 'admin'
                ? 'Claim the single administrator account for this preview.'
                : 'Buy crafts, sell recyclables, and earn Eco Points.'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className="p-2 text-[#4A5D50] hover:text-[#16231B] rounded-lg hover:bg-[#F1F5F0] transition-colors"
            aria-label="Close sign in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pb-4">
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F0] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'login'
                  ? 'bg-white text-[#16231B] shadow-sm'
                  : 'text-[#4A5D50] hover:text-[#16231B]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'register'
                  ? 'bg-white text-[#16231B] shadow-sm'
                  : 'text-[#4A5D50] hover:text-[#16231B]'
              }`}
            >
              Create Account
            </button>
            {adminStatus?.canClaim && (
              <button
                type="button"
                onClick={() => {
                  setTab('admin');
                  setError('');
                }}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === 'admin'
                    ? 'bg-white text-[#16231B] shadow-sm'
                    : 'text-[#4A5D50] hover:text-[#16231B]'
                }`}
              >
                Admin Setup
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-4">
          {(tab === 'register' || tab === 'admin') && (
            <div>
              <label className="block text-xs font-medium text-[#4A5D50] mb-1.5" htmlFor="auth-name">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tab === 'admin' ? 'EcoCraft Admin' : 'Aarav Patel'}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8DF] bg-[#FAFBF9] focus:bg-white focus:border-[#1B5E3C] transition-colors"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#4A5D50] mb-1.5" htmlFor="auth-email">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8DF] bg-[#FAFBF9] focus:bg-white focus:border-[#1B5E3C] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A5D50] mb-1.5" htmlFor="auth-password">
              Password {tab === 'admin' ? '(min 8 characters)' : '(min 6 characters)'}
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={tab === 'admin' ? 8 : 6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8DF] bg-[#FAFBF9] focus:bg-white focus:border-[#1B5E3C] transition-colors"
            />
          </div>

          {tab === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1.5" htmlFor="auth-location">
                  City / Location
                </label>
                <input
                  id="auth-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Bengaluru"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8DF] bg-[#FAFBF9] focus:bg-white focus:border-[#1B5E3C] transition-colors"
                />
              </div>
              <label className="flex items-start gap-2.5 text-sm text-[#4A5D50] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isSeller}
                  onChange={(e) => setIsSeller(e.target.checked)}
                  className="mt-1 accent-[#1B5E3C]"
                />
                <span>Enable seller tools so I can list recyclable waste and handmade crafts.</span>
              </label>
            </>
          )}

          {tab === 'admin' && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#F1F5F0] text-xs text-[#4A5D50]">
              <ShieldCheck className="w-4 h-4 text-[#1B5E3C] shrink-0 mt-0.5" />
              <span>
                This one-time setup hashes your password on the server and permanently locks Admin claim once created.
              </span>
            </div>
          )}

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] disabled:opacity-60 rounded-lg transition-colors"
          >
            {loading
              ? 'Please wait...'
              : tab === 'login'
                ? 'Sign In'
                : tab === 'register'
                  ? 'Create EcoCraft Account'
                  : 'Create Admin Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
