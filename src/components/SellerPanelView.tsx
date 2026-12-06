import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Edit3,
  LayoutDashboard,
  Package,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
} from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';
import {
  IMG_CAT_BEV_SNACKS,
  IMG_CAT_DAIRY_BAKERY,
  IMG_CAT_FRUITS_VEG,
  IMG_CAT_GRAINS_SPICES,
  IMG_HERO_PANTRY,
  IMG_HERO_PRODUCE,
} from '../data/seedData';
import type { Product, ProductSectionTag } from '../types/freshkart';
import {
  canRoleAccessView,
  formatCurrency,
  formatOrderStatusLabel,
  getAllowedNextStatusesForSeller,
  getEffectivePrice,
} from '../utils/commerce';
import { RoleRestrictedBanner } from './RoleRestrictedBanner';

type SellerTab = 'overview' | 'products' | 'orders' | 'earnings' | 'profile';

const IMAGE_PRESETS = [
  { label: 'Fresh Produce', url: IMG_HERO_PRODUCE },
  { label: 'Fruits & Greens', url: IMG_CAT_FRUITS_VEG },
  { label: 'Dairy & Bakery', url: IMG_CAT_DAIRY_BAKERY },
  { label: 'Pantry & Oils', url: IMG_HERO_PANTRY },
  { label: 'Grains & Spices', url: IMG_CAT_GRAINS_SPICES },
  { label: 'Snacks & Juice', url: IMG_CAT_BEV_SNACKS },
];

export const SellerPanelView: React.FC = () => {
  const {
    currentUser,
    stores,
    categories,
    products,
    orders,
    updateStoreProfile,
    upsertProduct,
    deleteProduct,
    updateOrderStatusBySeller,
    showToast,
  } = useFreshKart();

  const [tab, setTab] = useState<SellerTab>('overview');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat_vegetables');
  const [unit, setUnit] = useState('1 kg');
  const [price, setPrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [stock, setStock] = useState('20');
  const [description, setDescription] = useState('');
  const [sectionTag, setSectionTag] = useState<ProductSectionTag>('trending');
  const [imageUrl, setImageUrl] = useState(IMG_HERO_PRODUCE);
  const [available, setAvailable] = useState(true);

  const sellerStore = useMemo(
    () =>
      stores.find((s) => s.ownerId === currentUser?.uid) ||
      stores.find((s) => s.id === currentUser?.storeId) ||
      stores[0],
    [currentUser?.storeId, currentUser?.uid, stores]
  );

  const [storeName, setStoreName] = useState(sellerStore?.name || '');
  const [storeDesc, setStoreDesc] = useState(sellerStore?.description || '');
  const [storeContact, setStoreContact] = useState(sellerStore?.supportContact || '');
  const [storeOpen, setStoreOpen] = useState(sellerStore?.isOpen ?? true);

  useEffect(() => {
    setStoreName(sellerStore?.name || '');
    setStoreDesc(sellerStore?.description || '');
    setStoreContact(sellerStore?.supportContact || '');
    setStoreOpen(sellerStore?.isOpen ?? true);
  }, [sellerStore?.id, sellerStore?.name, sellerStore?.description, sellerStore?.supportContact, sellerStore?.isOpen]);

  const sellerProducts = useMemo(
    () => products.filter((p) => p.storeId === sellerStore?.id),
    [products, sellerStore?.id]
  );

  const sellerOrders = useMemo(
    () => orders.filter((o) => o.sellerStoreId === sellerStore?.id),
    [orders, sellerStore?.id]
  );

  if (!canRoleAccessView(currentUser?.role ?? null, 'seller')) {
    return <RoleRestrictedBanner requiredRoleLabel="Seller" />;
  }

  const newOrdersCount = sellerOrders.filter((o) => o.status === 'placed').length;
  const processingCount = sellerOrders.filter((o) =>
    ['accepted', 'preparing', 'packed', 'ready_for_pickup', 'assigned', 'picked_up', 'out_for_delivery'].includes(o.status)
  ).length;
  const completedCount = sellerOrders.filter((o) => o.status === 'delivered').length;
  const totalCodEarnings = sellerOrders
    .filter((o) => o.status !== 'cancelled' && o.status !== 'rejected')
    .reduce((sum, o) => sum + o.total, 0);

  const resetProductForm = () => {
    setEditingProductId(null);
    setTitle('');
    setUnit('1 kg');
    setPrice('');
    setDiscountPrice('');
    setStock('20');
    setDescription('');
    setSectionTag('trending');
    setImageUrl(IMG_HERO_PRODUCE);
    setAvailable(true);
  };

  const handleEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setTitle(p.title);
    setCategoryId(p.categoryId);
    setUnit(p.unit);
    setPrice(String(p.price));
    setDiscountPrice(p.discountPrice !== undefined ? String(p.discountPrice) : '');
    setStock(String(p.stock));
    setDescription(p.description);
    setSectionTag(p.sectionTag);
    setImageUrl(p.imageUrl || IMG_HERO_PRODUCE);
    setAvailable(p.available);
    setTab('products');
  };

  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellerStore) return;
    const numericPrice = Number(price);
    const numericDiscount = discountPrice ? Number(discountPrice) : undefined;
    const numericStock = Math.max(0, Math.floor(Number(stock) || 0));
    const cat = categories.find((c) => c.id === categoryId) || categories[0];

    if (title.trim().length < 2 || Number.isNaN(numericPrice) || numericPrice <= 0) {
      showToast('Enter a valid product name and selling price.', 'error');
      return;
    }

    await upsertProduct({
      id: editingProductId || undefined,
      storeId: sellerStore.id,
      sellerOwnerId: sellerStore.ownerId,
      categoryId: cat.id,
      categoryName: cat.name,
      title: title.trim(),
      description: description.trim() || `Fresh ${title.trim()} from ${sellerStore.name}.`,
      unit: unit.trim() || '1 unit',
      price: numericPrice,
      discountPrice:
        numericDiscount !== undefined && numericDiscount >= 0 && numericDiscount < numericPrice
          ? numericDiscount
          : undefined,
      stock: numericStock,
      available,
      sectionTag,
      imageUrl: imageUrl.trim() || IMG_HERO_PRODUCE,
      galleryUrls: [imageUrl.trim() || IMG_HERO_PRODUCE],
    });
    resetProductForm();
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellerStore) return;
    await updateStoreProfile(sellerStore.id, {
      name: storeName.trim(),
      description: storeDesc.trim(),
      supportContact: storeContact.trim(),
      isOpen: storeOpen,
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop Sidebar */}
        <aside className="lg:col-span-3 bg-white border border-stone-200 rounded-2xl p-4 space-y-4">
          <div className="pb-3 border-b border-stone-100">
            <p className="text-xs font-semibold text-emerald-700">Seller Workspace</p>
            <h1 className="text-lg font-bold text-stone-900 mt-0.5 truncate">
              {sellerStore?.name ?? 'Store Panel'}
            </h1>
            <p className="text-xs text-stone-500 mt-0.5">
              Status: {sellerStore?.isOpen ? 'Open for orders' : 'Closed'} · ★ {sellerStore?.rating ?? 4.8}
            </p>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'overview', label: 'Overview', icon: LayoutDashboard },
                { id: 'products', label: 'Products & Stock', icon: ShoppingBag },
                { id: 'orders', label: `Store Orders (${sellerOrders.length})`, icon: Package },
                { id: 'earnings', label: 'COD Earnings', icon: Banknote },
                { id: 'profile', label: 'Store Profile', icon: Store },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    tab === item.id
                      ? 'bg-emerald-700 text-white'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <section className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white border border-stone-200 rounded-2xl p-4">
                  <p className="text-xs text-stone-500">Total Products</p>
                  <p className="text-2xl font-bold text-stone-900 tabular-nums mt-1">
                    {sellerProducts.length}
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-2xl p-4">
                  <p className="text-xs text-stone-500">New Orders</p>
                  <p className="text-2xl font-bold text-orange-700 tabular-nums mt-1">
                    {newOrdersCount}
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-2xl p-4">
                  <p className="text-xs text-stone-500">In Preparation</p>
                  <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
                    {processingCount}
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-2xl p-4">
                  <p className="text-xs text-stone-500">Completed / COD Value</p>
                  <p className="text-xl font-bold text-stone-900 tabular-nums mt-1">
                    {completedCount} · {formatCurrency(totalCodEarnings)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-stone-900">Low Stock & Out-of-Stock Alerts</h2>
                  <button
                    type="button"
                    onClick={() => setTab('products')}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Manage Inventory
                  </button>
                </div>
                {sellerProducts.filter((p) => p.stock <= 5).length === 0 ? (
                  <p className="text-xs text-stone-500">All store products have healthy stock levels.</p>
                ) : (
                  <div className="divide-y divide-stone-100">
                    {sellerProducts
                      .filter((p) => p.stock <= 5)
                      .map((p) => (
                        <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                          <span className="font-medium text-stone-800">{p.title}</span>
                          <span
                            className={`font-semibold tabular-nums ${
                              p.stock === 0 ? 'text-red-700' : 'text-orange-700'
                            }`}
                          >
                            {p.stock === 0 ? 'Out of stock' : `Low stock (${p.stock} left)`}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'products' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSubmitProduct}
                className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-emerald-700" />
                    {editingProductId ? 'Edit Product' : 'Add New Product'}
                  </h2>
                  {editingProductId && (
                    <button
                      type="button"
                      onClick={resetProductForm}
                      className="text-xs text-stone-500 hover:text-stone-900"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="sp-title" className="block text-xs font-medium text-stone-600 mb-1">
                      Product Name
                    </label>
                    <input
                      id="sp-title"
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Organic Green Peas"
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="sp-cat" className="block text-xs font-medium text-stone-600 mb-1">
                      Category
                    </label>
                    <select
                      id="sp-cat"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm bg-white"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="sp-unit" className="block text-xs font-medium text-stone-600 mb-1">
                      Unit / Weight
                    </label>
                    <input
                      id="sp-unit"
                      type="text"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      placeholder="500 g / 1 kg / 1 L"
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="sp-price" className="block text-xs font-medium text-stone-600 mb-1">
                      Selling Price (₹)
                    </label>
                    <input
                      id="sp-price"
                      type="number"
                      min="1"
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="sp-discount" className="block text-xs font-medium text-stone-600 mb-1">
                      Offer Price (₹ optional)
                    </label>
                    <input
                      id="sp-discount"
                      type="number"
                      min="0"
                      value={discountPrice}
                      onChange={(e) => setDiscountPrice(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="sp-stock" className="block text-xs font-medium text-stone-600 mb-1">
                      Stock Quantity
                    </label>
                    <input
                      id="sp-stock"
                      type="number"
                      min="0"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="sp-section" className="block text-xs font-medium text-stone-600 mb-1">
                      Storefront Section
                    </label>
                    <select
                      id="sp-section"
                      value={sectionTag}
                      onChange={(e) => setSectionTag(e.target.value as ProductSectionTag)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm bg-white"
                    >
                      <option value="trending">Trending</option>
                      <option value="best_sellers">Best Sellers</option>
                      <option value="todays_deals">Today&apos;s Deals</option>
                      <option value="new_arrivals">New Arrivals</option>
                      <option value="recommended">Recommended</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="sp-image" className="block text-xs font-medium text-stone-600 mb-1">
                      Product Image Preset / URL
                    </label>
                    <select
                      id="sp-image"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm bg-white"
                    >
                      {IMAGE_PRESETS.map((preset) => (
                        <option key={preset.label} value={preset.url}>
                          {preset.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="sp-desc" className="block text-xs font-medium text-stone-600 mb-1">
                    Description
                  </label>
                  <textarea
                    id="sp-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Freshness notes, farm origin, or storage tip"
                    className="w-full p-3 rounded-xl border border-stone-300 text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700">
                    <input
                      type="checkbox"
                      checked={available}
                      onChange={(e) => setAvailable(e.target.checked)}
                      className="rounded border-stone-300 text-emerald-700"
                    />
                    Visible & available on Customer Storefront
                  </label>

                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                  >
                    {editingProductId ? 'Update Product' : 'Publish Product'}
                  </button>
                </div>
              </form>

              <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-stone-100">
                  <h3 className="text-sm font-bold text-stone-900">
                    Your Store Catalogue ({sellerProducts.length})
                  </h3>
                </div>
                <div className="divide-y divide-stone-100">
                  {sellerProducts.map((p) => (
                    <div
                      key={p.id}
                      className="p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-stone-900">{p.title}</p>
                        <p className="text-xs text-stone-500">
                          {p.categoryName} · {p.unit} · Price{' '}
                          <span className="font-semibold text-stone-800 tabular-nums">
                            {formatCurrency(getEffectivePrice(p))}
                          </span>{' '}
                          · Stock{' '}
                          <span
                            className={`font-semibold tabular-nums ${
                              p.stock === 0
                                ? 'text-red-700'
                                : p.stock <= 5
                                  ? 'text-orange-700'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {p.stock}
                          </span>{' '}
                          · {p.available ? 'Active' : 'Inactive'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleEditProduct(p)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void upsertProduct({
                              ...p,
                              available: !p.available,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50"
                        >
                          {p.available ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteProduct(p.id)}
                          aria-label={`Delete ${p.title}`}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-stone-900">
                Store Orders ({sellerOrders.length})
              </h2>
              {sellerOrders.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-600">
                  No orders routed to your store yet.
                </div>
              ) : (
                sellerOrders.map((order) => {
                  const nextStatuses = getAllowedNextStatusesForSeller(order.status);
                  return (
                    <div
                      key={order.id}
                      className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                            <span className="font-mono">{order.orderNumber}</span>
                            <span>·</span>
                            <span className="text-emerald-800">
                              {formatOrderStatusLabel(order.status)}
                            </span>
                          </div>
                          <p className="text-xs text-stone-600 mt-1">
                            Customer: <strong>{order.customerName}</strong> ({order.customerPhone})
                          </p>
                          <p className="text-xs text-stone-600">
                            Delivery Address: House <strong>{order.houseNumber}</strong>, Village{' '}
                            <strong>{order.village}</strong>
                          </p>
                        </div>

                        <div className="text-right tabular-nums">
                          <p className="text-sm font-bold text-stone-900">
                            {formatCurrency(order.total)}
                          </p>
                          <p className="text-xs text-stone-500">
                            COD ({order.codCollectionStatus})
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-stone-100 pt-3 text-xs space-y-1">
                        {order.items.map((item) => (
                          <div key={item.productId} className="flex justify-between text-stone-700">
                            <span>
                              {item.title} × {item.quantity} ({item.unit})
                            </span>
                            <span className="tabular-nums">{formatCurrency(item.lineTotal)}</span>
                          </div>
                        ))}
                      </div>

                      {nextStatuses.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-stone-100">
                          {nextStatuses.map((next) => (
                            <button
                              key={next}
                              type="button"
                              onClick={() => void updateOrderStatusBySeller(order.id, next)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                                next === 'rejected'
                                  ? 'border border-red-200 text-red-700 hover:bg-red-50'
                                  : 'bg-emerald-700 text-white hover:bg-emerald-800'
                              }`}
                            >
                              Mark {formatOrderStatusLabel(next)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'earnings' && (
            <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-stone-900">COD Order Earnings Breakdown</h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  All orders are Cash on Delivery. Collection status is tracked from pending to confirmed.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-stone-200 text-stone-500">
                    <tr>
                      <th className="py-2 pr-4">Order</th>
                      <th className="py-2 pr-4">Village</th>
                      <th className="py-2 pr-4">Order Status</th>
                      <th className="py-2 pr-4">COD Collection</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {sellerOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5 pr-4 font-mono font-semibold">{o.orderNumber}</td>
                        <td className="py-2.5 pr-4">{o.village}</td>
                        <td className="py-2.5 pr-4">{formatOrderStatusLabel(o.status)}</td>
                        <td className="py-2.5 pr-4 capitalize">{o.codCollectionStatus}</td>
                        <td className="py-2.5 text-right font-semibold tabular-nums">
                          {formatCurrency(o.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'profile' && sellerStore && (
            <form
              onSubmit={handleSaveStore}
              className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4 max-w-xl"
            >
              <h2 className="text-base font-bold text-stone-900">Store Profile Settings</h2>
              <div>
                <label htmlFor="store-name" className="block text-xs font-medium text-stone-600 mb-1">
                  Store Name
                </label>
                <input
                  id="store-name"
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="store-contact" className="block text-xs font-medium text-stone-600 mb-1">
                  Support Contact
                </label>
                <input
                  id="store-contact"
                  type="text"
                  value={storeContact}
                  onChange={(e) => setStoreContact(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="store-desc" className="block text-xs font-medium text-stone-600 mb-1">
                  Description
                </label>
                <textarea
                  id="store-desc"
                  rows={3}
                  value={storeDesc}
                  onChange={(e) => setStoreDesc(e.target.value)}
                  className="w-full p-3 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
                <input
                  type="checkbox"
                  checked={storeOpen}
                  onChange={(e) => setStoreOpen(e.target.checked)}
                  className="rounded border-stone-300 text-emerald-700"
                />
                Store is currently Open for incoming orders
              </label>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                Save Store Profile
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
};
