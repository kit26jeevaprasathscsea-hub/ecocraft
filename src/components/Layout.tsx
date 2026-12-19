import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AuthModal } from './AuthModal';

const NAV_LINKS = [
  { to: '/crafts', label: 'Crafts' },
  { to: '/waste', label: 'Waste' },
  { to: '/tutorials', label: 'Tutorials' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/dashboard', label: 'Impact' },
];

export function Layout() {
  const { user, cart, openAuthModal, logout } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFBF9] text-[#16231B]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FAFBF9]/95 backdrop-blur-sm border-b border-[#E2E8DF]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <Link
            to="/"
            className="font-display text-2xl font-semibold tracking-tight text-[#1B5E3C] whitespace-nowrap shrink-0"
          >
            EcoCraft
          </Link>

          {/* Zone 2: 5 clean single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4A5D50]">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-[#16231B] border-[#1B5E3C]'
                      : 'border-transparent hover:text-[#16231B] hover:border-[#E2E8DF]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Single primary action area (Cart + Sign In/Account) */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/cart"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#16231B] hover:bg-[#F1F5F0] transition-colors shrink-0"
              aria-label={`Shopping cart with ${cart.itemCount} items`}
            >
              <ShoppingBag className="w-5 h-5 stroke-[1.75]" />
              {cart.itemCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-[#1B5E3C] text-white text-[11px] font-mono font-semibold tabular-nums">
                  {cart.itemCount}
                </span>
              )}
            </Link>

            {user ? (
              <button
                type="button"
                onClick={() => navigate(user.role === 'admin' ? '/admin' : '/dashboard')}
                className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {user.role === 'admin' ? 'Admin' : user.name.split(' ')[0]}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#16231B] hover:bg-[#F1F5F0] transition-colors"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E2E8DF] bg-white px-4 py-4 space-y-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive ? 'bg-[#F1F5F0] text-[#1B5E3C]' : 'text-[#4A5D50] hover:bg-[#FAFBF9]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-3 mt-2 border-t border-[#E2E8DF] flex items-center gap-2">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
                    }}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#1B5E3C] rounded-lg"
                  >
                    {user.role === 'admin' ? 'Admin Panel' : 'My Dashboard'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      logout();
                    }}
                    className="py-2.5 px-4 text-sm font-medium text-[#4A5D50] border border-[#E2E8DF] rounded-lg"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal('login');
                  }}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1B5E3C] rounded-lg"
                >
                  Sign In / Register
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-[#E2E8DF] bg-white mt-20">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2 space-y-3">
            <span className="font-display text-2xl font-semibold text-[#1B5E3C]">EcoCraft</span>
            <p className="text-sm text-[#4A5D50] max-w-md leading-relaxed">
              Recycle More. Create More. Save Earth. An Indian circular marketplace uniting households,
              recyclers, and handmade craft artisans to keep usable materials out of landfills.
            </p>
            <p className="text-xs text-[#4A5D50] pt-1">
              hello@ecocraft.in · Indiranagar, Bengaluru · +91 80 4123 7890
            </p>
          </div>

          <div>
            <h3 className="font-sans text-sm font-semibold text-[#16231B] mb-3">Marketplace</h3>
            <ul className="space-y-2.5 text-sm text-[#4A5D50]">
              <li>
                <Link to="/crafts" className="hover:text-[#1B5E3C] transition-colors">
                  Handmade Crafts
                </Link>
              </li>
              <li>
                <Link to="/waste" className="hover:text-[#1B5E3C] transition-colors">
                  Waste Materials
                </Link>
              </li>
              <li>
                <Link to="/tutorials" className="hover:text-[#1B5E3C] transition-colors">
                  DIY Tutorials
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-[#1B5E3C] transition-colors">
                  Cart & Checkout
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-sm font-semibold text-[#16231B] mb-3">Community</h3>
            <ul className="space-y-2.5 text-sm text-[#4A5D50]">
              <li>
                <Link to="/leaderboard" className="hover:text-[#1B5E3C] transition-colors">
                  Eco Leaderboard
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-[#1B5E3C] transition-colors">
                  Eco Impact Dashboard
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[#1B5E3C] transition-colors">
                  Admin Console
                </Link>
              </li>
              {user && (
                <li>
                  <button
                    type="button"
                    onClick={logout}
                    className="hover:text-[#1B5E3C] transition-colors"
                  >
                    Sign Out
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="border-t border-[#E2E8DF]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#4A5D50]">
            <span>© {new Date().getFullYear()} EcoCraft Marketplace. Built for a circular India.</span>
            <span>Recycle More · Create More · Save Earth</span>
          </div>
        </div>
      </footer>

      <AuthModal />
    </div>
  );
}
