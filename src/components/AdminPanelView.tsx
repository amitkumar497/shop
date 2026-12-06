import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Image as ImageIcon,
  LayoutDashboard,
  Megaphone,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';
import {
  ADMIN_EMAIL,
  ADMIN_PHONE,
  IMG_CAT_BEV_SNACKS,
  IMG_CAT_DAIRY_BAKERY,
  IMG_CAT_FRUITS_VEG,
  IMG_CAT_GRAINS_SPICES,
  IMG_HERO_PANTRY,
  IMG_HERO_PRODUCE,
} from '../data/seedData';
import type {
  AccountStatus,
  OrderStatus,
  ProductSectionTag,
  UserRole,
} from '../types/freshkart';
import {
  canRoleAccessView,
  formatCurrency,
  formatOrderStatusLabel,
  getEffectivePrice,
} from '../utils/commerce';
import { RoleRestrictedBanner } from './RoleRestrictedBanner';

type AdminTab =
  | 'overview'
  | 'users'
  | 'catalog'
  | 'orders'
  | 'banners'
  | 'coupons'
  | 'settings';

const IMAGE_PRESETS = [
  { label: 'Fresh Produce', url: IMG_HERO_PRODUCE },
  { label: 'Fruits & Greens', url: IMG_CAT_FRUITS_VEG },
  { label: 'Dairy & Bakery', url: IMG_CAT_DAIRY_BAKERY },
  { label: 'Pantry & Oils', url: IMG_HERO_PANTRY },
  { label: 'Grains & Spices', url: IMG_CAT_GRAINS_SPICES },
  { label: 'Snacks & Juice', url: IMG_CAT_BEV_SNACKS },
];

export const AdminPanelView: React.FC = () => {
  const {
    firebaseUser,
    currentUser,
    users,
    stores,
    categories,
    products,
    orders,
    banners,
    announcements,
    coupons,
    settings,
    updateUserByAdmin,
    deleteUserByAdmin,
    createStoreByAdmin,
    updateStoreByAdmin,
    deleteStoreByAdmin,
    upsertProduct,
    deleteProduct,
    upsertCategoryByAdmin,
    assignDriverByAdmin,
    updateOrderByAdmin,
    upsertBannerByAdmin,
    deleteBannerByAdmin,
    upsertAnnouncementByAdmin,
    deleteAnnouncementByAdmin,
    upsertCouponByAdmin,
    deleteCouponByAdmin,
    updatePlatformSettingsByAdmin,
    syncSeedToFirestore,
    showToast,
  } = useFreshKart();

  const [tab, setTab] = useState<AdminTab>('overview');

  // Create Store form states
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreContact, setNewStoreContact] = useState(ADMIN_PHONE);
  const [newStoreDesc, setNewStoreDesc] = useState('');
  const [newStoreOwnerId, setNewStoreOwnerId] = useState(currentUser?.uid || '');

  // Manage Product form states
  const [prodStoreId, setProdStoreId] = useState(stores[0]?.id || '');
  const [prodTitle, setProdTitle] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState(categories[0]?.id || 'cat_vegetables');
  const [prodUnit, setProdUnit] = useState('1 kg');
  const [prodPrice, setProdPrice] = useState('');
  const [prodDiscount, setProdDiscount] = useState('');
  const [prodStock, setProdStock] = useState('20');
  const [prodSection, setProdSection] = useState<ProductSectionTag>('trending');
  const [prodImageUrl, setProdImageUrl] = useState(IMG_HERO_PRODUCE);
  const [prodDesc, setProdDesc] = useState('');
  const [prodAvailable, setProdAvailable] = useState(true);

  // Form states for Banners, Announcements, Coupons, Categories, Settings
  const [newBannerTitle, setNewBannerTitle] = useState('');
  const [newBannerSub, setNewBannerSub] = useState('');
  const [newBannerCta, setNewBannerCta] = useState('Shop Now');
  const [newBannerImg, setNewBannerImg] = useState(IMG_HERO_PRODUCE);

  const [newAnnMsg, setNewAnnMsg] = useState('');
  const [newCatName, setNewCatName] = useState('');

  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percent' | 'flat'>('percent');
  const [couponValue, setCouponValue] = useState('15');
  const [couponMin, setCouponMin] = useState('150');

  const [brandName, setBrandName] = useState(settings.brandName);
  const [supportPhone, setSupportPhone] = useState(settings.supportPhone);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [deliveryFee, setDeliveryFee] = useState(String(settings.deliveryFee));
  const [minOrderAmount, setMinOrderAmount] = useState(String(settings.minOrderAmount));
  const [deliveryInfo, setDeliveryInfo] = useState(settings.deliveryInfo);
  const [aboutText, setAboutText] = useState(settings.aboutText);
  const [policiesText, setPoliciesText] = useState(settings.policiesText);

  useEffect(() => {
    if (currentUser?.uid && !newStoreOwnerId) {
      setNewStoreOwnerId(currentUser.uid);
    }
  }, [currentUser?.uid, newStoreOwnerId]);

  useEffect(() => {
    if (stores.length > 0 && !stores.some((s) => s.id === prodStoreId)) {
      setProdStoreId(stores[0].id);
    }
  }, [prodStoreId, stores]);

  useEffect(() => {
    setBrandName(settings.brandName);
    setSupportPhone(settings.supportPhone);
    setSupportEmail(settings.supportEmail);
    setDeliveryFee(String(settings.deliveryFee));
    setMinOrderAmount(String(settings.minOrderAmount));
    setDeliveryInfo(settings.deliveryInfo);
    setAboutText(settings.aboutText);
    setPoliciesText(settings.policiesText);
  }, [settings]);

  const isAuthorizedAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email?.toLowerCase() === ADMIN_EMAIL &&
    canRoleAccessView(currentUser?.role ?? null, 'admin');

  if (!isAuthorizedAdmin) {
    return <RoleRestrictedBanner requiredRoleLabel="Super Admin" />;
  }

  const drivers = users.filter((u) => u.role === 'driver' && u.accountStatus === 'active');
  const totalCodValue = orders
    .filter((o) => o.status !== 'cancelled' && o.status !== 'rejected')
    .reduce((sum, o) => sum + o.total, 0);

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newStoreName.trim().length < 2) {
      showToast('Enter a valid store name (at least 2 characters).', 'error');
      return;
    }
    const ownerId = newStoreOwnerId || currentUser?.uid || '';
    if (!ownerId) return;
    await createStoreByAdmin({
      ownerId,
      name: newStoreName.trim(),
      description: newStoreDesc.trim() || 'Fresh groceries with Cash on Delivery.',
      supportContact: newStoreContact.trim() || ADMIN_PHONE,
    });
    setNewStoreName('');
    setNewStoreDesc('');
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetStore = stores.find((s) => s.id === prodStoreId) || stores[0];
    if (!targetStore) {
      showToast('Create a store before publishing products.', 'error');
      return;
    }
    const numericPrice = Number(prodPrice);
    const numericDiscount = prodDiscount ? Number(prodDiscount) : undefined;
    const numericStock = Math.max(0, Math.floor(Number(prodStock) || 0));
    const cat = categories.find((c) => c.id === prodCategoryId) || categories[0];
    if (!cat) return;

    if (prodTitle.trim().length < 2 || Number.isNaN(numericPrice) || numericPrice <= 0) {
      showToast('Enter a valid product name and selling price.', 'error');
      return;
    }

    await upsertProduct({
      storeId: targetStore.id,
      sellerOwnerId: targetStore.ownerId,
      categoryId: cat.id,
      categoryName: cat.name,
      title: prodTitle.trim(),
      description: prodDesc.trim() || `Fresh ${prodTitle.trim()} from ${targetStore.name}.`,
      unit: prodUnit.trim() || '1 unit',
      price: numericPrice,
      discountPrice:
        numericDiscount !== undefined && numericDiscount >= 0 && numericDiscount < numericPrice
          ? numericDiscount
          : undefined,
      stock: numericStock,
      available: prodAvailable,
      sectionTag: prodSection,
      imageUrl: prodImageUrl || IMG_HERO_PRODUCE,
      galleryUrls: [prodImageUrl || IMG_HERO_PRODUCE],
    });
    setProdTitle('');
    setProdPrice('');
    setProdDiscount('');
    setProdDesc('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 bg-white border border-stone-200 rounded-2xl p-4 space-y-4">
          <div className="pb-3 border-b border-stone-100">
            <p className="text-xs font-semibold text-orange-700 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Super Admin
            </p>
            <h1 className="text-lg font-bold text-stone-900 mt-0.5">Marketplace Control</h1>
            <p className="text-xs text-stone-500 truncate">
              {currentUser?.displayName} · {currentUser?.phone || ADMIN_PHONE}
            </p>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'overview', label: 'Overview & Reports', icon: LayoutDashboard },
                { id: 'users', label: `Users & Roles (${users.length})`, icon: Users },
                { id: 'catalog', label: 'Stores, Products & Categories', icon: Store },
                { id: 'orders', label: `Orders & Dispatch (${orders.length})`, icon: Package },
                { id: 'banners', label: 'Banners & Notices', icon: ImageIcon },
                { id: 'coupons', label: 'Coupons', icon: Tag },
                { id: 'settings', label: 'Platform Settings', icon: Settings },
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

        <section className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Orders', value: orders.length },
                  { label: 'Customers', value: users.filter((u) => u.role === 'customer').length },
                  { label: 'Sellers', value: users.filter((u) => u.role === 'seller').length },
                  { label: 'Drivers', value: users.filter((u) => u.role === 'driver').length },
                  { label: 'Products', value: products.length },
                  { label: 'COD Value', value: formatCurrency(totalCodValue) },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white border border-stone-200 rounded-2xl p-4">
                    <p className="text-xs text-stone-500">{stat.label}</p>
                    <p className="text-xl font-bold text-stone-900 tabular-nums mt-1">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Seller & Driver Performance Reports */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
                  <h2 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-emerald-700" />
                    Seller Performance
                  </h2>
                  {stores.length === 0 ? (
                    <p className="text-xs text-stone-500 py-2">
                      No stores yet. Create a store in Stores, Products &amp; Categories.
                    </p>
                  ) : (
                    <div className="divide-y divide-stone-100 text-xs">
                      {stores.map((s) => {
                        const sOrders = orders.filter((o) => o.sellerStoreId === s.id);
                        const sVal = sOrders.reduce((acc, o) => acc + o.total, 0);
                        return (
                          <div key={s.id} className="py-2.5 flex items-center justify-between">
                            <div>
                              <p className="font-semibold text-stone-900">{s.name}</p>
                              <p className="text-stone-500">{sOrders.length} orders</p>
                            </div>
                            <span className="font-bold tabular-nums text-emerald-800">
                              {formatCurrency(sVal)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
                  <h2 className="text-sm font-bold text-stone-900">Driver Delivery Activity</h2>
                  {users.filter((u) => u.role === 'driver').length === 0 ? (
                    <p className="text-xs text-stone-500 py-2">
                      No drivers registered yet. Approved Google-authenticated users can be assigned
                      the Driver role in Users &amp; Roles.
                    </p>
                  ) : (
                    <div className="divide-y divide-stone-100 text-xs">
                      {users
                        .filter((u) => u.role === 'driver')
                        .map((d) => {
                          const dOrders = orders.filter((o) => o.driverId === d.uid);
                          const delivered = dOrders.filter((o) => o.status === 'delivered').length;
                          return (
                            <div key={d.uid} className="py-2.5 flex items-center justify-between">
                              <div>
                                <p className="font-semibold text-stone-900">{d.displayName}</p>
                                <p className="text-stone-500">
                                  {d.isOnline ? 'Online' : 'Offline'} · {dOrders.length} assigned
                                </p>
                              </div>
                              <span className="font-bold tabular-nums text-stone-900">
                                {delivered} delivered
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-stone-900">
                    Manage Users &amp; Roles ({users.length})
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Only users authenticated via Firebase Google Sign-In appear here.
                  </p>
                </div>
              </div>
              {users.length <= 1 && (
                <div className="px-5 py-3 bg-stone-50 border-b border-stone-100 text-xs text-stone-600">
                  No other users yet — new customers, shop owners, or riders appear here after
                  signing in with Google.
                </div>
              )}
              <div className="divide-y divide-stone-100">
                {users.map((u) => {
                  const isSelf = u.uid === currentUser?.uid;
                  return (
                    <div
                      key={u.uid}
                      className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
                    >
                      <div>
                        <p className="text-sm font-semibold text-stone-900">
                          {u.displayName}{' '}
                          {isSelf && (
                            <span className="text-xs font-medium text-emerald-700">(You)</span>
                          )}
                        </p>
                        <p className="text-stone-500">
                          {u.email || u.phone || u.uid} · Status:{' '}
                          <strong
                            className={
                              u.accountStatus === 'active' ? 'text-emerald-700' : 'text-red-700'
                            }
                          >
                            {u.accountStatus}
                          </strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Role for ${u.displayName}`}
                          value={u.role}
                          disabled={isSelf}
                          onChange={(e) =>
                            void updateUserByAdmin(u.uid, { role: e.target.value as UserRole })
                          }
                          className="h-9 px-2.5 rounded-lg border border-stone-300 bg-white text-xs disabled:bg-stone-100"
                        >
                          <option value="customer">Customer</option>
                          <option value="seller">Seller</option>
                          <option value="driver">Driver</option>
                          <option value="super_admin">Super Admin</option>
                        </select>

                        <select
                          aria-label={`Account status for ${u.displayName}`}
                          value={u.accountStatus}
                          disabled={isSelf}
                          onChange={(e) =>
                            void updateUserByAdmin(u.uid, {
                              accountStatus: e.target.value as AccountStatus,
                            })
                          }
                          className="h-9 px-2.5 rounded-lg border border-stone-300 bg-white text-xs disabled:bg-stone-100"
                        >
                          <option value="active">Active</option>
                          <option value="pending">Pending</option>
                          <option value="suspended">Suspended</option>
                        </select>

                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => void deleteUserByAdmin(u.uid)}
                            aria-label={`Remove ${u.displayName}`}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'catalog' && (
            <div className="space-y-6">
              {/* Create Store + Stores List */}
              <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
                <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                  <Store className="w-4 h-4 text-emerald-700" />
                  Stores ({stores.length})
                </h2>

                <form
                  onSubmit={(e) => void handleCreateStore(e)}
                  className="p-4 rounded-xl bg-stone-50 border border-stone-200/80 space-y-3"
                >
                  <p className="text-xs font-semibold text-stone-800">Create New Store</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="adm-store-name" className="block text-xs text-stone-600 mb-1">
                        Store Name
                      </label>
                      <input
                        id="adm-store-name"
                        type="text"
                        required
                        value={newStoreName}
                        onChange={(e) => setNewStoreName(e.target.value)}
                        placeholder="e.g. FreshKart Central Store"
                        className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-store-phone" className="block text-xs text-stone-600 mb-1">
                        Support Contact
                      </label>
                      <input
                        id="adm-store-phone"
                        type="text"
                        required
                        value={newStoreContact}
                        onChange={(e) => setNewStoreContact(e.target.value)}
                        placeholder={ADMIN_PHONE}
                        className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-store-owner" className="block text-xs text-stone-600 mb-1">
                        Store Owner
                      </label>
                      <select
                        id="adm-store-owner"
                        value={newStoreOwnerId}
                        onChange={(e) => setNewStoreOwnerId(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm"
                      >
                        {users.length === 0 && currentUser && (
                          <option value={currentUser.uid}>
                            {currentUser.displayName} (Super Admin)
                          </option>
                        )}
                        {users.map((u) => (
                          <option key={u.uid} value={u.uid}>
                            {u.displayName} ({u.role.replace('_', ' ')})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 items-center">
                    <input
                      type="text"
                      value={newStoreDesc}
                      onChange={(e) => setNewStoreDesc(e.target.value)}
                      placeholder="Store description (optional)"
                      className="flex-1 min-w-[200px] h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Create Store
                    </button>
                  </div>
                </form>

                {stores.length === 0 ? (
                  <p className="text-xs text-stone-500">
                    No stores yet. Create a store above so you can publish products.
                  </p>
                ) : (
                  <div className="divide-y divide-stone-100">
                    {stores.map((s) => (
                      <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-stone-900">{s.name}</p>
                          <p className="text-xs text-stone-500">
                            Contact: {s.supportContact} · Status: {s.status}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Status for ${s.name}`}
                            value={s.status}
                            onChange={(e) =>
                              void updateStoreByAdmin(s.id, { status: e.target.value as AccountStatus })
                            }
                            className="h-9 px-3 rounded-lg border border-stone-300 bg-white text-xs"
                          >
                            <option value="active">Approved (Active)</option>
                            <option value="pending">Pending</option>
                            <option value="suspended">Suspended</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => void deleteStoreByAdmin(s.id)}
                            aria-label={`Delete store ${s.name}`}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Manage Products */}
              <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
                <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-emerald-700" />
                  Manage Products ({products.length})
                </h2>

                {stores.length === 0 ? (
                  <p className="text-xs text-stone-500">
                    Create a store above first, then add grocery products here for the storefront.
                  </p>
                ) : (
                  <form
                    onSubmit={(e) => void handleCreateProduct(e)}
                    className="p-4 rounded-xl bg-stone-50 border border-stone-200/80 space-y-3"
                  >
                    <p className="text-xs font-semibold text-stone-800">Add Product to Storefront</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="adm-prod-store" className="block text-xs text-stone-600 mb-1">
                          Store
                        </label>
                        <select
                          id="adm-prod-store"
                          value={prodStoreId}
                          onChange={(e) => setProdStoreId(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm"
                        >
                          {stores.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="adm-prod-title" className="block text-xs text-stone-600 mb-1">
                          Product Name
                        </label>
                        <input
                          id="adm-prod-title"
                          type="text"
                          required
                          value={prodTitle}
                          onChange={(e) => setProdTitle(e.target.value)}
                          placeholder="e.g. Farm Fresh Tomatoes"
                          className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="adm-prod-cat" className="block text-xs text-stone-600 mb-1">
                          Category
                        </label>
                        <select
                          id="adm-prod-cat"
                          value={prodCategoryId}
                          onChange={(e) => setProdCategoryId(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="adm-prod-unit" className="block text-xs text-stone-600 mb-1">
                          Unit / Pack
                        </label>
                        <input
                          id="adm-prod-unit"
                          type="text"
                          value={prodUnit}
                          onChange={(e) => setProdUnit(e.target.value)}
                          placeholder="1 kg / 500 g / 1 L"
                          className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="adm-prod-price" className="block text-xs text-stone-600 mb-1">
                          Price (₹)
                        </label>
                        <input
                          id="adm-prod-price"
                          type="number"
                          min="1"
                          required
                          value={prodPrice}
                          onChange={(e) => setProdPrice(e.target.value)}
                          placeholder="45"
                          className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="adm-prod-disc" className="block text-xs text-stone-600 mb-1">
                          Offer Price (₹ optional)
                        </label>
                        <input
                          id="adm-prod-disc"
                          type="number"
                          min="0"
                          value={prodDiscount}
                          onChange={(e) => setProdDiscount(e.target.value)}
                          placeholder="38"
                          className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="adm-prod-stock" className="block text-xs text-stone-600 mb-1">
                          Stock
                        </label>
                        <input
                          id="adm-prod-stock"
                          type="number"
                          min="0"
                          value={prodStock}
                          onChange={(e) => setProdStock(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="adm-prod-sec" className="block text-xs text-stone-600 mb-1">
                          Section
                        </label>
                        <select
                          id="adm-prod-sec"
                          value={prodSection}
                          onChange={(e) => setProdSection(e.target.value as ProductSectionTag)}
                          className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm"
                        >
                          <option value="trending">Trending</option>
                          <option value="best_sellers">Best Sellers</option>
                          <option value="todays_deals">Today&apos;s Deals</option>
                          <option value="new_arrivals">New Arrivals</option>
                          <option value="recommended">Recommended</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="adm-prod-img" className="block text-xs text-stone-600 mb-1">
                          Image Preset
                        </label>
                        <select
                          id="adm-prod-img"
                          value={prodImageUrl}
                          onChange={(e) => setProdImageUrl(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm"
                        >
                          {IMAGE_PRESETS.map((preset) => (
                            <option key={preset.label} value={preset.url}>
                              {preset.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={prodDesc}
                      onChange={(e) => setProdDesc(e.target.value)}
                      placeholder="Short product description (optional)"
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 bg-white text-sm"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs text-stone-700">
                        <input
                          type="checkbox"
                          checked={prodAvailable}
                          onChange={(e) => setProdAvailable(e.target.checked)}
                          className="rounded border-stone-300 text-emerald-700"
                        />
                        Visible on Storefront
                      </label>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Publish Product
                      </button>
                    </div>
                  </form>
                )}

                {products.length > 0 && (
                  <div className="divide-y divide-stone-100">
                    {products.map((p) => (
                      <div
                        key={p.id}
                        className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="text-sm font-semibold text-stone-900">{p.title}</p>
                          <p className="text-stone-500">
                            {p.categoryName} · {p.unit} · {formatCurrency(getEffectivePrice(p))} · Stock{' '}
                            {p.stock} · {p.available ? 'Active' : 'Hidden'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void upsertProduct({ ...p, available: !p.available })}
                            className="px-3 py-1.5 rounded-lg border border-stone-200 font-medium text-stone-700 hover:bg-stone-50"
                          >
                            {p.available ? 'Hide' : 'Show'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteProduct(p.id)}
                            aria-label={`Delete product ${p.title}`}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Categories */}
              <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
                <h2 className="text-base font-bold text-stone-900">
                  Categories ({categories.length})
                </h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newCatName.trim()) return;
                    void upsertCategoryByAdmin({
                      name: newCatName.trim(),
                      slug: newCatName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                      iconKey: 'leaf',
                      displayOrder: categories.length + 1,
                      active: true,
                    });
                    setNewCatName('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="New category name"
                    className="flex-1 h-10 px-3 rounded-xl border border-stone-300 text-sm"
                  />
                  <button
                    type="submit"
                    className="px-4 h-10 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Add Category
                  </button>
                </form>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        void upsertCategoryByAdmin({ ...cat, active: !cat.active })
                      }
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium ${
                        cat.active
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-stone-100 border-stone-200 text-stone-500 line-through'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-stone-900">
                All Marketplace Orders ({orders.length})
              </h2>
              {orders.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-600">
                  No Cash on Delivery orders have been placed yet.
                </div>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.id}
                    className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-stone-900">
                          <span className="font-mono">{order.orderNumber}</span> ·{' '}
                          <span className="text-emerald-800">
                            {formatOrderStatusLabel(order.status)}
                          </span>
                        </p>
                        <p className="text-xs text-stone-600 mt-1">
                          {order.customerName} ({order.customerPhone}) · House {order.houseNumber},{' '}
                          {order.village}
                        </p>
                        <p className="text-xs text-stone-500">
                          Driver: {order.driverName || 'Unassigned'} · COD{' '}
                          {formatCurrency(order.total)} ({order.codCollectionStatus})
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Assign driver for ${order.orderNumber}`}
                          value={order.driverId || ''}
                          onChange={(e) => {
                            if (e.target.value) void assignDriverByAdmin(order.id, e.target.value);
                          }}
                          className="h-9 px-3 rounded-xl border border-stone-300 bg-white text-xs"
                        >
                          <option value="">Assign Driver...</option>
                          {drivers.map((d) => (
                            <option key={d.uid} value={d.uid}>
                              {d.displayName} {d.isOnline ? '(Online)' : '(Offline)'}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label={`Update status for ${order.orderNumber}`}
                          value={order.status}
                          onChange={(e) =>
                            void updateOrderByAdmin(order.id, {
                              status: e.target.value as OrderStatus,
                            })
                          }
                          className="h-9 px-3 rounded-xl border border-stone-300 bg-white text-xs"
                        >
                          <option value="placed">Placed</option>
                          <option value="accepted">Accepted</option>
                          <option value="preparing">Preparing</option>
                          <option value="packed">Packed</option>
                          <option value="ready_for_pickup">Ready for Pickup</option>
                          <option value="assigned">Assigned</option>
                          <option value="picked_up">Picked Up</option>
                          <option value="out_for_delivery">Out for Delivery</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                          <option value="rejected">Rejected</option>
                        </select>

                        {order.codCollectionStatus !== 'confirmed' && (
                          <button
                            type="button"
                            onClick={() =>
                              void updateOrderByAdmin(order.id, { codCollectionStatus: 'confirmed' })
                            }
                            className="h-9 px-3 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800"
                          >
                            Confirm COD Cash
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'banners' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newBannerTitle.trim()) return;
                  void upsertBannerByAdmin({
                    title: newBannerTitle.trim(),
                    subtitle: newBannerSub.trim() || 'Fresh groceries delivered with Cash on Delivery.',
                    ctaText: newBannerCta.trim() || 'Shop Now',
                    ctaCategory: 'all',
                    imageUrl: newBannerImg,
                    displayOrder: banners.length + 1,
                    active: true,
                  });
                  setNewBannerTitle('');
                  setNewBannerSub('');
                }}
                className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3"
              >
                <h2 className="text-base font-bold text-stone-900">Homepage Banners</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={newBannerTitle}
                    onChange={(e) => setNewBannerTitle(e.target.value)}
                    placeholder="Banner headline"
                    className="h-10 px-3 rounded-xl border border-stone-300 text-sm"
                  />
                  <input
                    type="text"
                    value={newBannerSub}
                    onChange={(e) => setNewBannerSub(e.target.value)}
                    placeholder="Offer subtitle"
                    className="h-10 px-3 rounded-xl border border-stone-300 text-sm"
                  />
                  <input
                    type="text"
                    value={newBannerCta}
                    onChange={(e) => setNewBannerCta(e.target.value)}
                    placeholder="CTA Button Label"
                    className="h-10 px-3 rounded-xl border border-stone-300 text-sm"
                  />
                  <select
                    value={newBannerImg}
                    onChange={(e) => setNewBannerImg(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-stone-300 text-sm bg-white"
                  >
                    <option value={IMG_HERO_PRODUCE}>Fresh Produce Hero</option>
                    <option value={IMG_HERO_PANTRY}>Pantry Staples Hero</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                >
                  Add Banner
                </button>

                <div className="divide-y divide-stone-100 pt-3">
                  {banners.map((b) => (
                    <div key={b.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-stone-900">{b.title}</p>
                        <p className="text-stone-500">{b.subtitle}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void upsertBannerByAdmin({ ...b, active: !b.active })}
                          className="px-3 py-1 rounded-lg border border-stone-200 font-medium"
                        >
                          {b.active ? 'Enabled' : 'Disabled'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteBannerByAdmin(b.id)}
                          aria-label={`Delete banner ${b.title}`}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </form>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newAnnMsg.trim()) return;
                  void upsertAnnouncementByAdmin({
                    message: newAnnMsg.trim(),
                    active: true,
                    displayOrder: announcements.length + 1,
                  });
                  setNewAnnMsg('');
                }}
                className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3"
              >
                <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-orange-600" />
                  Scrolling Announcement Bar Messages
                </h2>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={newAnnMsg}
                    onChange={(e) => setNewAnnMsg(e.target.value)}
                    placeholder="Announcement message (e.g. Sunday morning express delivery open)"
                    className="flex-1 h-10 px-3 rounded-xl border border-stone-300 text-sm"
                  />
                  <button
                    type="submit"
                    className="px-4 h-10 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Add Message
                  </button>
                </div>
                <div className="divide-y divide-stone-100">
                  {announcements.map((a) => (
                    <div key={a.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <span className={a.active ? 'text-stone-800' : 'text-stone-400 line-through'}>
                        {a.message}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void upsertAnnouncementByAdmin({ ...a, active: !a.active })
                          }
                          className="px-2.5 py-1 rounded-lg border border-stone-200"
                        >
                          {a.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteAnnouncementByAdmin(a.id)}
                          aria-label="Delete announcement"
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </form>
            </div>
          )}

          {tab === 'coupons' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!couponCode.trim()) return;
                void upsertCouponByAdmin({
                  code: couponCode.trim().toUpperCase(),
                  discountType: couponType,
                  discountValue: Number(couponValue) || 10,
                  minOrder: Number(couponMin) || 0,
                  usageLimit: 250,
                  usedCount: 0,
                  validUntil: '2027-12-31',
                  active: true,
                });
                setCouponCode('');
              }}
              className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4"
            >
              <h2 className="text-base font-bold text-stone-900">Coupon Management</h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Code (SAVE20)"
                  className="h-10 px-3 rounded-xl border border-stone-300 text-sm uppercase"
                />
                <select
                  value={couponType}
                  onChange={(e) => setCouponType(e.target.value as 'percent' | 'flat')}
                  className="h-10 px-3 rounded-xl border border-stone-300 text-sm bg-white"
                >
                  <option value="percent">Percent (%)</option>
                  <option value="flat">Flat (₹)</option>
                </select>
                <input
                  type="number"
                  min="1"
                  value={couponValue}
                  onChange={(e) => setCouponValue(e.target.value)}
                  placeholder="Value"
                  className="h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                />
                <input
                  type="number"
                  min="0"
                  value={couponMin}
                  onChange={(e) => setCouponMin(e.target.value)}
                  placeholder="Min Order (₹)"
                  className="h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
              >
                Create Coupon
              </button>

              {coupons.length === 0 ? (
                <p className="text-xs text-stone-500 pt-2">No coupons created yet.</p>
              ) : (
                <div className="divide-y divide-stone-100 pt-2">
                  {coupons.map((c) => (
                    <div key={c.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-mono font-bold text-stone-900">{c.code}</p>
                        <p className="text-stone-500 tabular-nums">
                          {c.discountType === 'percent'
                            ? `${c.discountValue}% off`
                            : `₹${c.discountValue} flat off`}{' '}
                          · Min ₹{c.minOrder} · Used {c.usedCount}/{c.usageLimit}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void upsertCouponByAdmin({ ...c, active: !c.active })}
                          className="px-3 py-1 rounded-lg border border-stone-200 font-medium"
                        >
                          {c.active ? 'Enabled' : 'Disabled'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteCouponByAdmin(c.id)}
                          aria-label={`Delete coupon ${c.code}`}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </form>
          )}

          {tab === 'settings' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void updatePlatformSettingsByAdmin({
                  brandName: brandName.trim() || 'FreshKart',
                  supportPhone: supportPhone.trim(),
                  supportEmail: supportEmail.trim(),
                  deliveryFee: Math.max(0, Number(deliveryFee) || 0),
                  minOrderAmount: Math.max(0, Number(minOrderAmount) || 0),
                  deliveryInfo: deliveryInfo.trim(),
                  aboutText: aboutText.trim(),
                  policiesText: policiesText.trim(),
                });
              }}
              className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4"
            >
              <h2 className="text-base font-bold text-stone-900">Platform Settings</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="set-brand" className="block text-xs font-medium text-stone-600 mb-1">
                    Brand Name
                  </label>
                  <input
                    id="set-brand"
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="set-fee" className="block text-xs font-medium text-stone-600 mb-1">
                    Delivery Fee (₹)
                  </label>
                  <input
                    id="set-fee"
                    type="number"
                    min="0"
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="set-min" className="block text-xs font-medium text-stone-600 mb-1">
                    Minimum Order (₹)
                  </label>
                  <input
                    id="set-min"
                    type="number"
                    min="0"
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="set-phone" className="block text-xs font-medium text-stone-600 mb-1">
                    Support Phone
                  </label>
                  <input
                    id="set-phone"
                    type="text"
                    value={supportPhone}
                    onChange={(e) => setSupportPhone(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="set-email" className="block text-xs font-medium text-stone-600 mb-1">
                    Support Email
                  </label>
                  <input
                    id="set-email"
                    type="email"
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="set-delivery" className="block text-xs font-medium text-stone-600 mb-1">
                  Delivery Info
                </label>
                <textarea
                  id="set-delivery"
                  rows={2}
                  value={deliveryInfo}
                  onChange={(e) => setDeliveryInfo(e.target.value)}
                  className="w-full p-3 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="set-about" className="block text-xs font-medium text-stone-600 mb-1">
                  About Marketplace
                </label>
                <textarea
                  id="set-about"
                  rows={2}
                  value={aboutText}
                  onChange={(e) => setAboutText(e.target.value)}
                  className="w-full p-3 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="set-policies" className="block text-xs font-medium text-stone-600 mb-1">
                  Policies
                </label>
                <textarea
                  id="set-policies"
                  rows={2}
                  value={policiesText}
                  onChange={(e) => setPoliciesText(e.target.value)}
                  className="w-full p-3 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                >
                  Save Settings
                </button>
                <button
                  type="button"
                  onClick={() => void syncSeedToFirestore()}
                  className="px-4 py-2.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                >
                  Sync Initial Categories &amp; Settings to Firestore
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
};
