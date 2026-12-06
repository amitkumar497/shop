import React from 'react';
import {
  Grid,
  Heart,
  Home,
  MapPin,
  ShoppingCart,
  User,
} from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';
import type { AppView } from '../types/freshkart';

export const HeaderNav: React.FC = () => {
  const {
    activeView,
    navigate,
    announcements,
    cart,
    wishlist,
    currentUser,
    addresses,
    settings,
  } = useFreshKart();

  const activeAnnouncements = announcements
    .filter((a) => a.active)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const userAddress =
    addresses.find((a) => a.userId === currentUser?.uid && a.isDefault) ||
    addresses.find((a) => a.userId === currentUser?.uid);

  return (
    <>
      {activeAnnouncements.length > 0 && (
        <div className="bg-emerald-900 text-emerald-50 text-xs py-1.5 overflow-hidden border-b border-emerald-800">
          <div className="animate-marquee whitespace-nowrap flex items-center gap-10">
            {[...activeAnnouncements, ...activeAnnouncements].map((ann, idx) => (
              <span key={`${ann.id}-${idx}`} className="inline-flex items-center gap-2 px-4">
                <span className="text-orange-300 font-semibold">FreshKart Update</span>
                <span aria-hidden="true">·</span>
                <span>{ann.message}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="text-xl sm:text-2xl font-display font-bold tracking-tight text-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
            >
              {settings.brandName || 'FreshKart'}
            </button>

            <span className="hidden lg:inline-flex items-center gap-1.5 text-xs text-stone-500 truncate max-w-[210px]">
              <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="truncate">
                {userAddress
                  ? `${userAddress.houseNumber}, ${userAddress.village}`
                  : 'COD · Village Delivery'}
              </span>
            </span>
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600"
          >
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'home'
                  ? 'border-emerald-700 text-emerald-800 font-semibold'
                  : 'border-transparent hover:text-stone-900'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigate('categories')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'categories'
                  ? 'border-emerald-700 text-emerald-800 font-semibold'
                  : 'border-transparent hover:text-stone-900'
              }`}
            >
              Categories
            </button>
            <button
              type="button"
              onClick={() => navigate('wishlist')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'wishlist'
                  ? 'border-emerald-700 text-emerald-800 font-semibold'
                  : 'border-transparent hover:text-stone-900'
              }`}
            >
              Wishlist ({wishlist.length})
            </button>
            <button
              type="button"
              onClick={() => navigate(currentUser ? 'account' : 'login')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'account' || activeView === 'login'
                  ? 'border-emerald-700 text-emerald-800 font-semibold'
                  : 'border-transparent hover:text-stone-900'
              }`}
            >
              {currentUser ? currentUser.displayName.split(' ')[0] : 'Sign In'}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('cart')}
              aria-label={`Open cart with ${cartCount} items`}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="tabular-nums">Cart ({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Fixed Mobile Bottom Navigation (Home, Categories, Wishlist, Cart, Account) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 grid grid-cols-5 h-14"
      >
        {(
          [
            { view: 'home', label: 'Home', icon: Home },
            { view: 'categories', label: 'Categories', icon: Grid },
            { view: 'wishlist', label: 'Wishlist', icon: Heart, badge: wishlist.length },
            { view: 'cart', label: 'Cart', icon: ShoppingCart, badge: cartCount },
            {
              view: currentUser ? 'account' : 'login',
              label: 'Account',
              icon: User,
            },
          ] as {
            view: AppView;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
            badge?: number;
          }[]
        ).map((item) => {
          const Icon = item.icon;
          const isActive =
            activeView === item.view || (item.view === 'account' && activeView === 'login');
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate(item.view)}
              className={`relative flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium transition-colors ${
                isActive ? 'text-emerald-700 font-semibold' : 'text-stone-500'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-orange-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="mt-0.5 leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
