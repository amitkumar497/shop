import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';
import type { ProductSectionTag } from '../types/freshkart';
import {
  filterAndSortProducts,
  formatCurrency,
  getEffectivePrice,
  type SortOption,
} from '../utils/commerce';
import { ProductArtwork } from './ProductArtwork';
import { ProductCard } from './ProductCard';

const SECTION_TABS: { key: 'all' | ProductSectionTag; label: string }[] = [
  { key: 'all', label: 'All Groceries' },
  { key: 'trending', label: 'Trending' },
  { key: 'best_sellers', label: 'Best Sellers' },
  { key: 'todays_deals', label: "Today's Deals" },
  { key: 'new_arrivals', label: 'New Arrivals' },
  { key: 'recommended', label: 'Recommended' },
];

export const StorefrontView: React.FC = () => {
  const {
    activeView,
    navigate,
    banners,
    categories,
    products,
    wishlist,
    recentlyViewed,
    searchQuery,
    setSearchQuery,
    activeCategoryId,
    setActiveCategoryId,
    setSelectedProduct,
  } = useFreshKart();

  const shouldReduceMotion = useReducedMotion();
  const [bannerIndex, setBannerIndex] = useState(0);
  const [activeSection, setActiveSection] = useState<'all' | ProductSectionTag>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [searchFocused, setSearchFocused] = useState(false);

  const activeBanners = useMemo(
    () => banners.filter((b) => b.active).sort((a, b) => a.displayOrder - b.displayOrder),
    [banners]
  );

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active).sort((a, b) => a.displayOrder - b.displayOrder),
    [categories]
  );

  useEffect(() => {
    if (activeBanners.length <= 1 || shouldReduceMotion) return;
    const timer = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % activeBanners.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [activeBanners.length, shouldReduceMotion]);

  const safeBannerIdx = activeBanners.length > 0 ? bannerIndex % activeBanners.length : 0;
  const currentBanner = activeBanners[safeBannerIdx];

  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.available &&
          (p.title.toLowerCase().includes(q) || p.categoryName.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [products, searchQuery]);

  const displayedProducts = useMemo(() => {
    if (activeView === 'wishlist') {
      return products.filter((p) => wishlist.includes(p.id));
    }
    return filterAndSortProducts(products, {
      query: searchQuery,
      categoryId: activeCategoryId,
      sectionTag: activeSection === 'all' ? undefined : activeSection,
      sortBy,
    });
  }, [activeCategoryId, activeSection, activeView, products, searchQuery, sortBy, wishlist]);

  const recentProducts = useMemo(
    () =>
      recentlyViewed
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .slice(0, 4),
    [products, recentlyViewed]
  );

  const trendingDeals = useMemo(
    () =>
      products
        .filter(
          (p) =>
            p.available && (p.sectionTag === 'todays_deals' || p.sectionTag === 'trending')
        )
        .slice(0, 8),
    [products]
  );

  const scrollToCatalog = () => {
    const el = document.getElementById('catalog-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  if (activeView === 'wishlist') {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">Saved Wishlist</h1>
            <p className="text-sm text-stone-600 mt-1">
              {displayedProducts.length} saved grocery items ready for Cash on Delivery
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('home')}
            className="px-4 py-2 rounded-xl border border-stone-300 text-sm font-medium text-stone-700 hover:bg-stone-100"
          >
            Continue Shopping
          </button>
        </div>

        {displayedProducts.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center space-y-3">
            <p className="text-base font-semibold text-stone-900">Your wishlist is empty</p>
            <p className="text-sm text-stone-600">
              Tap the heart icon on any fresh produce or pantry item to save it here.
            </p>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800"
            >
              Browse Groceries
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {displayedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpenDetail={setSelectedProduct}
              />
            ))}
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="pb-24 md:pb-12">
      {/* Search Bar Zone */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-4">
        <div className="relative max-w-2xl">
          <label htmlFor="storefront-search" className="sr-only">
            Search groceries by name or category
          </label>
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
            <input
              id="storefront-search"
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search groceries, fruits, rice, dairy..."
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-white border border-stone-300 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 p-1.5 text-stone-400 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {searchFocused && suggestions.length > 0 && (
            <div
              role="listbox"
              aria-label="Search suggestions"
              className="absolute left-0 right-0 top-12 z-30 bg-white border border-stone-200 rounded-2xl shadow-xl overflow-hidden divide-y divide-stone-100"
            >
              {suggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onMouseDown={() => {
                    setSelectedProduct(item);
                    setSearchFocused(false);
                  }}
                  className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-emerald-50/60 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-900 truncate">{item.title}</p>
                    <p className="text-xs text-stone-500">
                      {item.categoryName} · {item.unit}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-emerald-800 tabular-nums shrink-0">
                    {formatCurrency(getEffectivePrice(item))}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Hero Promotional Banner Carousel (shown on Home) */}
      {activeView === 'home' && currentBanner && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
          <div className="relative rounded-3xl overflow-hidden bg-emerald-950 border border-stone-200 shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[280px] sm:min-h-[340px]">
              <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center space-y-4 bg-gradient-to-br from-emerald-900 via-emerald-900 to-emerald-950 text-white z-10">
                <p className="text-xs font-semibold tracking-wide text-orange-300">
                  Cash on Delivery · Fresh Village Dispatch
                </p>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentBanner.id}
                    initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-3"
                  >
                    <h1 className="text-2xl sm:text-4xl font-bold leading-tight [text-wrap:balance]">
                      {currentBanner.title}
                    </h1>
                    <p className="text-sm sm:text-base text-emerald-100/90 max-w-lg leading-relaxed">
                      {currentBanner.subtitle}
                    </p>
                  </motion.div>
                </AnimatePresence>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (currentBanner.ctaCategory) {
                        setActiveCategoryId(currentBanner.ctaCategory);
                      }
                      scrollToCatalog();
                    }}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    {currentBanner.ctaText}
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {activeBanners.length > 1 && (
                    <div className="flex items-center gap-1.5 ml-auto sm:ml-2">
                      <button
                        type="button"
                        aria-label="Previous banner"
                        onClick={() =>
                          setBannerIndex(
                            (prev) => (prev - 1 + activeBanners.length) % activeBanners.length
                          )
                        }
                        className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next banner"
                        onClick={() =>
                          setBannerIndex((prev) => (prev + 1) % activeBanners.length)
                        }
                        className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-6 relative min-h-[200px] lg:min-h-full bg-stone-100">
                <ProductArtwork
                  src={currentBanner.imageUrl}
                  alt={currentBanner.title}
                  categoryName="Groceries"
                  className="w-full h-full object-cover lg:absolute lg:inset-0"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Scrollable Grocery Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg sm:text-xl font-bold text-stone-900">Shop by Category</h2>
          {activeCategoryId !== 'all' && (
            <button
              type="button"
              onClick={() => setActiveCategoryId('all')}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Show All Categories
            </button>
          )}
        </div>

        <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-2">
          <button
            type="button"
            onClick={() => {
              setActiveCategoryId('all');
              scrollToCatalog();
            }}
            className={`shrink-0 px-4 py-3 rounded-2xl border text-left transition-colors min-w-[118px] ${
              activeCategoryId === 'all'
                ? 'bg-emerald-700 border-emerald-700 text-white'
                : 'bg-white border-stone-200 text-stone-800 hover:border-emerald-400'
            }`}
          >
            <p className="text-xs font-semibold whitespace-nowrap">All Items</p>
            <p
              className={`text-[11px] mt-0.5 tabular-nums ${
                activeCategoryId === 'all' ? 'text-emerald-100' : 'text-stone-500'
              }`}
            >
              {products.filter((p) => p.available).length} items
            </p>
          </button>

          {activeCategories.map((cat) => {
            const isSelected = activeCategoryId === cat.id;
            const count = products.filter((p) => p.available && p.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCategoryId(cat.id);
                  scrollToCatalog();
                }}
                className={`shrink-0 px-4 py-3 rounded-2xl border text-left transition-colors min-w-[132px] ${
                  isSelected
                    ? 'bg-emerald-700 border-emerald-700 text-white'
                    : 'bg-white border-stone-200 text-stone-800 hover:border-emerald-400'
                }`}
              >
                <p className="text-xs font-semibold whitespace-nowrap">{cat.name}</p>
                <p
                  className={`text-[11px] mt-0.5 tabular-nums ${
                    isSelected ? 'text-emerald-100' : 'text-stone-500'
                  }`}
                >
                  {count} {count === 1 ? 'item' : 'items'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Horizontal Carousel for Trending & Today's Deals on Home */}
      {activeView === 'home' && !searchQuery && activeCategoryId === 'all' && trendingDeals.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-10">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-stone-900">
                Trending & Today&apos;s Deals
              </h2>
              <p className="text-xs text-stone-500">Fresh daily picks with instant COD savings</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveSection('todays_deals');
                scrollToCatalog();
              }}
              className="text-xs font-semibold text-orange-700 hover:underline whitespace-nowrap"
            >
              Filter Deals
            </button>
          </div>
          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
            {trendingDeals.map((product) => (
              <div key={product.id} className="w-[240px] sm:w-[260px] shrink-0">
                <ProductCard product={product} onOpenDetail={setSelectedProduct} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Catalog Grid with Section Filters & Sort */}
      <section id="catalog-section" className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-4">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {SECTION_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveSection(tab.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  activeSection === tab.key
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="sort-select" className="text-xs text-stone-500 whitespace-nowrap">
              Sort by
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-9 px-3 rounded-xl bg-white border border-stone-300 text-xs font-medium text-stone-800 focus:outline-none focus:border-emerald-700"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="discount">Biggest Discount</option>
            </select>
          </div>
        </div>

        {displayedProducts.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center space-y-3">
            {products.length === 0 ? (
              <>
                <p className="text-base font-semibold text-stone-900">
                  No groceries listed yet
                </p>
                <p className="text-sm text-stone-600">
                  Fresh groceries are being stocked now. Please check back shortly!
                </p>
              </>
            ) : (
              <>
                <p className="text-base font-semibold text-stone-900">No matching groceries found</p>
                <p className="text-sm text-stone-600">
                  Try clearing your search or switching back to all categories.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategoryId('all');
                    setActiveSection('all');
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800"
                >
                  Reset Filters
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {displayedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpenDetail={setSelectedProduct}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Viewed Strip */}
      {recentProducts.length > 0 && activeView === 'home' && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-700" />
            <h2 className="text-base font-bold text-stone-900">Recently Viewed</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {recentProducts.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedProduct(item)}
                className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-stone-200 text-left hover:border-emerald-500 transition-colors"
              >
                <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-stone-100">
                  <ProductArtwork
                    src={item.imageUrl}
                    alt={item.title}
                    categoryName={item.categoryName}
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-stone-900 truncate">{item.title}</p>
                  <p className="text-xs text-emerald-800 font-bold tabular-nums mt-0.5">
                    {formatCurrency(getEffectivePrice(item))}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

    </main>
  );
};
