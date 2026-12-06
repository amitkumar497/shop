import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, authPersistenceReady, db, googleProvider } from '../firebase/client';
import { formatFirebaseAuthError, shouldUseAuthRedirectFallback } from '../firebase/authErrors';
import { handleFirestoreError, OperationType } from '../firebase/errorHandling';
import {
  ADMIN_EMAIL,
  ADMIN_PHONE,
  SEED_ANNOUNCEMENTS,
  SEED_BANNERS,
  SEED_CATEGORIES,
  SEED_SETTINGS,
} from '../data/seedData';
import type {
  AccountStatus,
  Announcement,
  AppView,
  Banner,
  CartItem,
  Category,
  CodCollectionStatus,
  Coupon,
  Order,
  OrderStatus,
  PlatformSettings,
  Product,
  SavedAddress,
  StoreProfile,
  UserProfile,
  UserRole,
} from '../types/freshkart';
import {
  calculateOrderTotals,
  canRoleAccessView,
  formatOrderStatusLabel,
  getEffectivePrice,
  sanitizeStrictAddress,
  validateCheckoutForm,
} from '../utils/commerce';

const STORAGE_KEY = 'freshkart_state_v2';
const LEGACY_STORAGE_KEY = 'freshkart_state_v1';

interface PersistedClientShellState {
  cart: CartItem[];
  wishlist: string[];
  recentlyViewed: string[];
}

function loadClientShellState(): PersistedClientShellState {
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedClientShellState>;
      return {
        cart: Array.isArray(parsed.cart) ? parsed.cart : [],
        wishlist: Array.isArray(parsed.wishlist) ? parsed.wishlist : [],
        recentlyViewed: Array.isArray(parsed.recentlyViewed) ? parsed.recentlyViewed : [],
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    cart: [],
    wishlist: [],
    recentlyViewed: [],
  };
}

function toIsoString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

const VIEW_PATHS: Record<AppView, string> = {
  home: '/',
  categories: '/categories',
  wishlist: '/wishlist',
  cart: '/cart',
  account: '/account',
  login: '/login',
  seller: '/seller',
  driver: '/driver',
  admin: '/admin',
};

function resolveViewFromLocation(): AppView {
  try {
    if (window.location.hash === '#admin') return 'admin';
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    const matched = (Object.entries(VIEW_PATHS) as [AppView, string][]).find(
      ([, p]) => p === path
    );
    return matched ? matched[0] : 'home';
  } catch {
    return 'home';
  }
}

interface FreshKartContextValue {
  activeView: AppView;
  navigate: (view: AppView) => void;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  clearAuthError: () => void;
  needsEmailVerification: boolean;
  firebaseUser: FirebaseUser | null;
  currentUser: UserProfile | null;
  isSignedInSession: boolean;
  users: UserProfile[];
  stores: StoreProfile[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  addresses: SavedAddress[];
  banners: Banner[];
  announcements: Announcement[];
  coupons: Coupon[];
  settings: PlatformSettings;
  cart: CartItem[];
  wishlist: string[];
  recentlyViewed: string[];
  selectedProduct: Product | null;
  setSelectedProduct: (product: Product | null) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  activeCategoryId: string;
  setActiveCategoryId: (id: string) => void;
  appliedCouponCode: string;
  setAppliedCouponCode: (code: string) => void;
  toastMessage: { text: string; tone: 'success' | 'error' | 'info' } | null;
  showToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  // Firebase Auth actions
  signInWithGoogle: () => Promise<void>;
  signUpWithEmail: (input: { displayName: string; email: string; password: string }) => Promise<void>;
  signInWithEmail: (input: { email: string; password: string }) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  updateCurrentProfile: (updates: { displayName: string; phone?: string }) => Promise<void>;
  // Shopping actions
  addToCart: (productId: string, qty?: number) => void;
  updateCartQuantity: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  markProductViewed: (productId: string) => void;
  saveAddress: (input: { label: string; houseNumber: string; village: string; isDefault?: boolean }) => Promise<SavedAddress>;
  deleteAddress: (addressId: string) => Promise<void>;
  placeCodOrder: (input: {
    customerName: string;
    customerPhone: string;
    houseNumber: string;
    village: string;
    saveAddressForFuture?: boolean;
  }) => Promise<Order>;
  reorderFromOrder: (order: Order) => void;
  requestOrderCancellation: (orderId: string) => Promise<void>;
  // Seller / Store actions
  updateStoreProfile: (storeId: string, updates: Partial<StoreProfile>) => Promise<void>;
  upsertProduct: (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  updateOrderStatusBySeller: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
  // Driver actions
  toggleDriverOnline: (online: boolean) => Promise<void>;
  updateOrderStatusByDriver: (
    orderId: string,
    nextStatus: OrderStatus,
    codStatus?: CodCollectionStatus
  ) => Promise<void>;
  // Admin actions
  updateUserByAdmin: (userId: string, updates: { role?: UserRole; accountStatus?: AccountStatus; storeId?: string }) => Promise<void>;
  deleteUserByAdmin: (userId: string) => Promise<void>;
  createStoreByAdmin: (input: { ownerId: string; name: string; description: string; supportContact: string }) => Promise<void>;
  updateStoreByAdmin: (storeId: string, updates: Partial<StoreProfile>) => Promise<void>;
  deleteStoreByAdmin: (storeId: string) => Promise<void>;
  upsertCategoryByAdmin: (cat: Omit<Category, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  assignDriverByAdmin: (orderId: string, driverId: string) => Promise<void>;
  updateOrderByAdmin: (orderId: string, updates: { status?: OrderStatus; codCollectionStatus?: CodCollectionStatus }) => Promise<void>;
  upsertBannerByAdmin: (banner: Omit<Banner, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteBannerByAdmin: (bannerId: string) => Promise<void>;
  upsertAnnouncementByAdmin: (ann: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteAnnouncementByAdmin: (annId: string) => Promise<void>;
  upsertCouponByAdmin: (coupon: Omit<Coupon, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteCouponByAdmin: (couponId: string) => Promise<void>;
  updatePlatformSettingsByAdmin: (updates: Partial<PlatformSettings>) => Promise<void>;
  syncSeedToFirestore: () => Promise<void>;
}

const FreshKartContext = createContext<FreshKartContextValue | null>(null);

export const FreshKartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [shell, setShell] = useState<PersistedClientShellState>(() => loadClientShellState());
  const [activeView, setActiveView] = useState<AppView>(() => resolveViewFromLocation());
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authProfile, setAuthProfile] = useState<UserProfile | null>(null);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [stores, setStores] = useState<StoreProfile[]>([]);
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [banners, setBanners] = useState<Banner[]>(SEED_BANNERS);
  const [announcements, setAnnouncements] = useState<Announcement[]>(SEED_ANNOUNCEMENTS);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(SEED_SETTINGS);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState('all');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const showToast = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage({ text, tone });
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(shell));
    } catch {
      // ignore quota errors
    }
  }, [shell]);

  const syncVerifiedUserProfile = useCallback(async (user: FirebaseUser): Promise<UserProfile> => {
    const userRef = doc(db, 'users', user.uid);
    const contactRef = doc(db, 'users', user.uid, 'private', 'contact');
    const [snap, contactSnap] = await Promise.all([getDoc(userRef), getDoc(contactRef)]);
    const isBootstrapAdmin =
      user.email?.toLowerCase() === ADMIN_EMAIL && user.emailVerified;

    if (!snap.exists()) {
      const nowIso = new Date().toISOString();
      const role: UserRole = isBootstrapAdmin ? 'super_admin' : 'customer';
      const displayName =
        user.displayName ||
        (isBootstrapAdmin ? 'Amardeep (Super Admin)' : user.email?.split('@')[0] || 'FreshKart Member');
      const phone = isBootstrapAdmin ? ADMIN_PHONE : '';

      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        role,
        accountStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(contactRef, {
        uid: user.uid,
        email: user.email || '',
        phone,
        updatedAt: serverTimestamp(),
      });

      return {
        uid: user.uid,
        displayName,
        email: user.email || '',
        phone,
        role,
        accountStatus: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }

    const data = snap.data() as Record<string, unknown>;
    const contactData = contactSnap.exists()
      ? (contactSnap.data() as Record<string, unknown>)
      : {};
    let role = (data.role as UserRole) || 'customer';
    let phone = typeof contactData.phone === 'string' ? contactData.phone : '';

    if (isBootstrapAdmin && role !== 'super_admin') {
      role = 'super_admin';
      await updateDoc(userRef, {
        role: 'super_admin',
        accountStatus: 'active',
        updatedAt: serverTimestamp(),
      });
    }

    if (isBootstrapAdmin && !phone) {
      phone = ADMIN_PHONE;
      await setDoc(
        contactRef,
        {
          uid: user.uid,
          email: user.email || '',
          phone,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    return {
      uid: user.uid,
      displayName: (data.displayName as string) || user.displayName || 'FreshKart Member',
      email: (contactData.email as string) || user.email || '',
      phone,
      role,
      accountStatus: (data.accountStatus as AccountStatus) || 'active',
      storeId: typeof data.storeId === 'string' ? data.storeId : undefined,
      isOnline: typeof data.isOnline === 'boolean' ? data.isOnline : undefined,
      createdAt: toIsoString(data.createdAt),
      updatedAt: toIsoString(data.updatedAt),
    };
  }, []);

  // Complete any Google redirect sign-in on mobile/standalone browsers
  useEffect(() => {
    let active = true;
    void authPersistenceReady
      .then(() => getRedirectResult(auth))
      .then((res) => {
        if (!active || !res?.user) return;
        const isBootstrapAdmin =
          res.user.email?.toLowerCase() === ADMIN_EMAIL && res.user.emailVerified;
        showToast(`Signed in as ${res.user.displayName || res.user.email}`);
        const nextView: AppView = isBootstrapAdmin ? 'admin' : 'account';
        setActiveView(nextView);
      })
      .catch((err) => {
        if (!active) return;
        const formatted = formatFirebaseAuthError(err, window.location.hostname);
        setAuthError(formatted.message);
        showToast(formatted.message, 'error');
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  // Real Firebase Auth listener — strictly Firebase Authentication (zero demo users)
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;

    void authPersistenceReady.then(() => {
      if (cancelled) return;
      unsub = onAuthStateChanged(auth, async (user) => {
        setFirebaseUser(user);
        if (!user) {
          setAuthProfile(null);
          setNeedsEmailVerification(false);
          setUsers([]);
          setOrders([]);
          setAddresses([]);
          setAuthReady(true);
          return;
        }

        if (!user.emailVerified) {
          setAuthProfile(null);
          setNeedsEmailVerification(true);
          setUsers([]);
          setOrders([]);
          setAddresses([]);
          setAuthReady(true);
          return;
        }

        setNeedsEmailVerification(false);
        try {
          const resolvedProfile = await syncVerifiedUserProfile(user);
          setAuthProfile(resolvedProfile);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        } finally {
          setAuthReady(true);
        }
      });
    });

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [syncVerifiedUserProfile]);

  // Public one-time fetch for storefront shell when unauthenticated or awaiting email verification
  useEffect(() => {
    if (!authReady || (firebaseUser && firebaseUser.emailVerified)) return;
    let cancelled = false;

    const loadPublicCatalog = async () => {
      try {
        const [catsSnap, prodsSnap, storesSnap, bansSnap, annsSnap, couponsSnap, settingsSnap] =
          await Promise.all([
            getDocs(query(collection(db, 'categories'), where('active', '==', true), limit(40))),
            getDocs(query(collection(db, 'products'), where('available', '==', true), limit(80))),
            getDocs(query(collection(db, 'stores'), where('status', '==', 'active'), limit(40))),
            getDocs(query(collection(db, 'banners'), where('active', '==', true), limit(20))),
            getDocs(query(collection(db, 'announcements'), where('active', '==', true), limit(20))),
            getDocs(query(collection(db, 'coupons'), where('active', '==', true), limit(20))),
            getDoc(doc(db, 'platformSettings', 'default')),
          ]);

        if (cancelled) return;
        if (!catsSnap.empty) {
          setCategories(catsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Category));
        }
        setProducts(prodsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Product));
        setStores(storesSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as StoreProfile));
        if (!bansSnap.empty) {
          setBanners(bansSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Banner));
        }
        if (!annsSnap.empty) {
          setAnnouncements(annsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Announcement));
        }
        setCoupons(couponsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Coupon));
        if (settingsSnap.exists()) {
          setSettings(settingsSnap.data() as PlatformSettings);
        }
      } catch {
        // Keep clean empty catalog defaults if Firestore hasn't been synced yet
      }
    };

    void loadPublicCatalog();
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser]);

  const currentUser = useMemo(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return null;
    if (authProfile && authProfile.uid === firebaseUser.uid) {
      return authProfile;
    }
    const isBootstrapAdmin =
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL && firebaseUser.emailVerified;
    return {
      uid: firebaseUser.uid,
      displayName: firebaseUser.displayName || 'FreshKart Member',
      email: firebaseUser.email || '',
      phone: isBootstrapAdmin ? ADMIN_PHONE : '',
      role: isBootstrapAdmin ? 'super_admin' : 'customer',
      accountStatus: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as UserProfile;
  }, [authProfile, firebaseUser]);

  const currentRole = currentUser?.role ?? null;
  const currentUid = firebaseUser?.uid ?? null;

  // Live Firestore listeners ONLY when auth is ready and user is authenticated
  useEffect(() => {
    if (!authReady || !currentUid || !currentRole) return;
    const unsubs: (() => void)[] = [];
    const isAdminUser = currentRole === 'super_admin';

    // Categories
    const catsQ = isAdminUser
      ? query(collection(db, 'categories'), limit(50))
      : query(collection(db, 'categories'), where('active', '==', true), limit(50));
    unsubs.push(
      onSnapshot(
        catsQ,
        (snap) => {
          if (!snap.empty) {
            setCategories(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Category));
          }
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'categories')
      )
    );

    // Products
    const productsQ = isAdminUser
      ? query(collection(db, 'products'), limit(100))
      : currentRole === 'seller'
        ? query(collection(db, 'products'), where('sellerOwnerId', '==', currentUid), limit(100))
        : query(collection(db, 'products'), where('available', '==', true), limit(100));
    unsubs.push(
      onSnapshot(
        productsQ,
        (snap) => {
          setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Product));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'products')
      )
    );

    // Stores
    const storesQ = isAdminUser
      ? query(collection(db, 'stores'), limit(50))
      : currentRole === 'seller'
        ? query(collection(db, 'stores'), where('ownerId', '==', currentUid), limit(20))
        : query(collection(db, 'stores'), where('status', '==', 'active'), limit(50));
    unsubs.push(
      onSnapshot(
        storesQ,
        (snap) => {
          setStores(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as StoreProfile));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'stores')
      )
    );

    // Banners
    const bannersQ = isAdminUser
      ? query(collection(db, 'banners'), limit(30))
      : query(collection(db, 'banners'), where('active', '==', true), limit(30));
    unsubs.push(
      onSnapshot(
        bannersQ,
        (snap) => {
          if (!snap.empty) {
            setBanners(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Banner));
          } else if (isAdminUser) {
            setBanners([]);
          }
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'banners')
      )
    );

    // Announcements
    const annQ = isAdminUser
      ? query(collection(db, 'announcements'), limit(30))
      : query(collection(db, 'announcements'), where('active', '==', true), limit(30));
    unsubs.push(
      onSnapshot(
        annQ,
        (snap) => {
          if (!snap.empty) {
            setAnnouncements(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Announcement));
          } else if (isAdminUser) {
            setAnnouncements([]);
          }
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'announcements')
      )
    );

    // Coupons
    const couponsQ = isAdminUser
      ? query(collection(db, 'coupons'), limit(40))
      : query(collection(db, 'coupons'), where('active', '==', true), limit(40));
    unsubs.push(
      onSnapshot(
        couponsQ,
        (snap) => {
          setCoupons(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Coupon));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'coupons')
      )
    );

    // Settings
    unsubs.push(
      onSnapshot(
        doc(db, 'platformSettings', 'default'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            setSettings({
              ...(data as PlatformSettings),
              updatedAt: toIsoString(data.updatedAt),
            });
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, 'platformSettings/default')
      )
    );

    // Addresses (scoped to owner, or all for Admin)
    const addrQ = isAdminUser
      ? query(collection(db, 'addresses'), limit(100))
      : query(collection(db, 'addresses'), where('userId', '==', currentUid), limit(30));
    unsubs.push(
      onSnapshot(
        addrQ,
        (snap) => {
          setAddresses(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SavedAddress));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'addresses')
      )
    );

    // Orders (strictly role-scoped)
    const ordersQ = isAdminUser
      ? query(collection(db, 'orders'), limit(100))
      : currentRole === 'seller'
        ? query(collection(db, 'orders'), where('sellerOwnerId', '==', currentUid), limit(80))
        : currentRole === 'driver'
          ? query(collection(db, 'orders'), where('driverId', '==', currentUid), limit(80))
          : query(collection(db, 'orders'), where('customerId', '==', currentUid), limit(80));

    unsubs.push(
      onSnapshot(
        ordersQ,
        (snap) => {
          setOrders(
            snap.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as Omit<Order, 'id' | 'createdAt' | 'updatedAt' | 'timeline'>),
                id: d.id,
                timeline: Array.isArray(raw.timeline) ? (raw.timeline as Order['timeline']) : [],
                createdAt: toIsoString(raw.createdAt),
                updatedAt: toIsoString(raw.updatedAt),
              } as Order;
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
      )
    );

    // Users list (Admin only)
    if (isAdminUser) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(100)),
          (snap) => {
            setUsers(
              snap.docs.map((d) => {
                const raw = d.data() as Record<string, unknown>;
                const isAdminRow = raw.role === 'super_admin';
                return {
                  uid: d.id,
                  displayName: (raw.displayName as string) || 'FreshKart User',
                  email: isAdminRow ? ADMIN_EMAIL : undefined,
                  phone: isAdminRow ? ADMIN_PHONE : undefined,
                  role: (raw.role as UserRole) || 'customer',
                  accountStatus: (raw.accountStatus as AccountStatus) || 'active',
                  storeId: typeof raw.storeId === 'string' ? raw.storeId : undefined,
                  isOnline: typeof raw.isOnline === 'boolean' ? raw.isOnline : undefined,
                  createdAt: toIsoString(raw.createdAt),
                  updatedAt: toIsoString(raw.updatedAt),
                } as UserProfile;
              })
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'users')
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, currentRole, currentUid]);

  const isAuthorizedAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email?.toLowerCase() === ADMIN_EMAIL &&
    currentUser?.role === 'super_admin';

  const syncUrlForView = useCallback((view: AppView) => {
    try {
      const targetPath = VIEW_PATHS[view] || '/';
      if (window.location.pathname !== targetPath || window.location.hash === '#admin') {
        window.history.pushState({ view }, '', targetPath);
      }
    } catch {
      // ignore history errors in sandboxed frames
    }
  }, []);

  // Direct #admin hash, path routing, and browser Back/Forward support
  useEffect(() => {
    if (!authReady) return;
    const syncFromLocation = () => {
      const requested = resolveViewFromLocation();
      if (requested === 'admin') {
        if (isAuthorizedAdmin) {
          setActiveView('admin');
        } else if (!firebaseUser || !firebaseUser.emailVerified) {
          setActiveView('login');
        } else {
          showToast('Access restricted.', 'error');
          setActiveView('home');
        }
        return;
      }
      setActiveView(requested);
    };
    syncFromLocation();
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, [authReady, firebaseUser, isAuthorizedAdmin, showToast]);

  const navigate = useCallback(
    (view: AppView) => {
      if (view === 'admin' && !isAuthorizedAdmin) {
        if (!firebaseUser) {
          setActiveView('login');
          syncUrlForView('login');
        } else {
          showToast('Access restricted.', 'error');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const role = currentUser?.role ?? null;
      if (!canRoleAccessView(role, view)) {
        showToast('Access restricted for your current role. Sign in with an authorized account.', 'error');
        setActiveView(view);
        syncUrlForView(view);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setActiveView(view);
      syncUrlForView(view);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentUser?.role, firebaseUser, isAuthorizedAdmin, showToast, syncUrlForView]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await authPersistenceReady;
      const res = await signInWithPopup(auth, googleProvider);
      const isBootstrapAdmin =
        res.user.email?.toLowerCase() === ADMIN_EMAIL && res.user.emailVerified;
      showToast(`Signed in as ${res.user.displayName || res.user.email}`);
      const nextView: AppView = isBootstrapAdmin ? 'admin' : 'account';
      setActiveView(nextView);
      syncUrlForView(nextView);
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, window.location.hostname);
      const inIframe = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();
      if (shouldUseAuthRedirectFallback(formatted.code, inIframe, navigator.userAgent)) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          const redirectFormatted = formatFirebaseAuthError(redirectErr, window.location.hostname);
          setAuthError(redirectFormatted.message);
          showToast(redirectFormatted.message, 'error');
          return;
        }
      }
      setAuthError(formatted.message);
      showToast(formatted.message, 'error');
    } finally {
      setAuthBusy(false);
    }
  }, [showToast, syncUrlForView]);

  const signUpWithEmail = useCallback(
    async (input: { displayName: string; email: string; password: string }) => {
      setAuthError(null);
      setAuthBusy(true);
      try {
        await authPersistenceReady;
        const cleanName = input.displayName.trim().slice(0, 100);
        const cred = await createUserWithEmailAndPassword(
          auth,
          input.email.trim(),
          input.password
        );
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }
        await sendEmailVerification(cred.user);
        setNeedsEmailVerification(true);
        showToast('Account created! Check your email for a verification link.', 'info');
      } catch (err) {
        const formatted = formatFirebaseAuthError(err, window.location.hostname);
        setAuthError(formatted.message);
        showToast(formatted.message, 'error');
      } finally {
        setAuthBusy(false);
      }
    },
    [showToast]
  );

  const signInWithEmail = useCallback(
    async (input: { email: string; password: string }) => {
      setAuthError(null);
      setAuthBusy(true);
      try {
        await authPersistenceReady;
        const cred = await signInWithEmailAndPassword(
          auth,
          input.email.trim(),
          input.password
        );
        if (!cred.user.emailVerified) {
          setNeedsEmailVerification(true);
          showToast('Please verify your email address before continuing.', 'info');
          return;
        }
        const isBootstrapAdmin =
          cred.user.email?.toLowerCase() === ADMIN_EMAIL && cred.user.emailVerified;
        showToast(`Signed in as ${cred.user.displayName || cred.user.email}`);
        const nextView: AppView = isBootstrapAdmin ? 'admin' : 'account';
        setActiveView(nextView);
        syncUrlForView(nextView);
      } catch (err) {
        const formatted = formatFirebaseAuthError(err, window.location.hostname);
        setAuthError(formatted.message);
        showToast(formatted.message, 'error');
      } finally {
        setAuthBusy(false);
      }
    },
    [showToast, syncUrlForView]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    setAuthBusy(true);
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Verification email resent. Check your inbox and spam folder.', 'info');
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, window.location.hostname);
      setAuthError(formatted.message);
      showToast(formatted.message, 'error');
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    setAuthBusy(true);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const refreshedUser = auth.currentUser;
      setFirebaseUser(refreshedUser);
      if (refreshedUser.emailVerified) {
        setNeedsEmailVerification(false);
        const resolved = await syncVerifiedUserProfile(refreshedUser);
        setAuthProfile(resolved);
        const isBootstrapAdmin =
          refreshedUser.email?.toLowerCase() === ADMIN_EMAIL && refreshedUser.emailVerified;
        showToast('Email verified! Welcome to FreshKart.');
        const nextView: AppView = isBootstrapAdmin ? 'admin' : 'account';
        setActiveView(nextView);
        syncUrlForView(nextView);
      } else {
        showToast('Email is not verified yet. Click the link in your inbox first.', 'info');
      }
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, window.location.hostname);
      setAuthError(formatted.message);
      showToast(formatted.message, 'error');
    } finally {
      setAuthBusy(false);
    }
  }, [showToast, syncUrlForView, syncVerifiedUserProfile]);

  const sendPasswordReset = useCallback(
    async (email: string) => {
      setAuthError(null);
      setAuthBusy(true);
      try {
        await sendPasswordResetEmail(auth, email.trim());
        showToast('Password reset link sent to your email.', 'info');
      } catch (err) {
        const formatted = formatFirebaseAuthError(err, window.location.hostname);
        setAuthError(formatted.message);
        showToast(formatted.message, 'error');
      } finally {
        setAuthBusy(false);
      }
    },
    [showToast]
  );

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setAuthProfile(null);
    setNeedsEmailVerification(false);
    setAuthError(null);
    setUsers([]);
    setOrders([]);
    setAddresses([]);
    showToast('Signed out cleanly.', 'info');
    setActiveView('home');
    syncUrlForView('home');
  }, [showToast, syncUrlForView]);

  const updateCurrentProfile = useCallback(
    async (updates: { displayName: string; phone?: string }) => {
      if (!firebaseUser || !currentUser) return;
      const cleanName = updates.displayName.trim().slice(0, 100);
      const cleanPhone = updates.phone !== undefined ? updates.phone.trim().slice(0, 20) : currentUser.phone || '';
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          displayName: cleanName,
          updatedAt: serverTimestamp(),
        });
        await setDoc(
          doc(db, 'users', firebaseUser.uid, 'private', 'contact'),
          {
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            phone: cleanPhone,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        setAuthProfile((prev) =>
          prev ? { ...prev, displayName: cleanName, phone: cleanPhone, updatedAt: new Date().toISOString() } : prev
        );
        showToast('Profile updated.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    },
    [currentUser, firebaseUser, showToast]
  );

  const addToCart = useCallback(
    (productId: string, qty = 1) => {
      const prod = products.find((p) => p.id === productId);
      if (!prod || !prod.available || prod.stock <= 0) {
        showToast('This item is currently out of stock.', 'error');
        return;
      }
      setShell((prev) => {
        const existing = prev.cart.find((c) => c.productId === productId);
        const nextQty = Math.min(prod.stock, (existing?.quantity ?? 0) + qty);
        const nextCart = existing
          ? prev.cart.map((c) => (c.productId === productId ? { ...c, quantity: nextQty } : c))
          : [...prev.cart, { productId, quantity: nextQty }];
        return { ...prev, cart: nextCart };
      });
      showToast(`Added ${prod.title} to cart`);
    },
    [products, showToast]
  );

  const updateCartQuantity = useCallback(
    (productId: string, qty: number) => {
      if (qty <= 0) {
        setShell((prev) => ({ ...prev, cart: prev.cart.filter((c) => c.productId !== productId) }));
        return;
      }
      const prod = products.find((p) => p.id === productId);
      const maxStock = prod ? prod.stock : qty;
      setShell((prev) => ({
        ...prev,
        cart: prev.cart.map((c) =>
          c.productId === productId ? { ...c, quantity: Math.min(qty, maxStock) } : c
        ),
      }));
    },
    [products]
  );

  const removeFromCart = useCallback((productId: string) => {
    setShell((prev) => ({ ...prev, cart: prev.cart.filter((c) => c.productId !== productId) }));
  }, []);

  const clearCart = useCallback(() => {
    setShell((prev) => ({ ...prev, cart: [] }));
    setAppliedCouponCode('');
  }, []);

  const toggleWishlist = useCallback((productId: string) => {
    setShell((prev) => {
      const exists = prev.wishlist.includes(productId);
      return {
        ...prev,
        wishlist: exists
          ? prev.wishlist.filter((id) => id !== productId)
          : [...prev.wishlist, productId],
      };
    });
  }, []);

  const markProductViewed = useCallback((productId: string) => {
    setShell((prev) => ({
      ...prev,
      recentlyViewed: [productId, ...prev.recentlyViewed.filter((id) => id !== productId)].slice(0, 10),
    }));
  }, []);

  const saveAddress = useCallback(
    async (input: { label: string; houseNumber: string; village: string; isDefault?: boolean }) => {
      if (!firebaseUser) {
        throw new Error('Sign in with Google to save addresses.');
      }
      const uid = firebaseUser.uid;
      const sanitized = sanitizeStrictAddress({
        houseNumber: input.houseNumber,
        village: input.village,
      });
      const now = new Date().toISOString();
      const id = `addr_${Date.now()}`;
      const newAddress: SavedAddress = {
        id,
        userId: uid,
        label: input.label.trim().slice(0, 40) || 'Home',
        houseNumber: sanitized.houseNumber,
        village: sanitized.village,
        isDefault: Boolean(input.isDefault),
        createdAt: now,
        updatedAt: now,
      };
      try {
        await setDoc(doc(db, 'addresses', id), {
          userId: uid,
          label: newAddress.label,
          houseNumber: newAddress.houseNumber,
          village: newAddress.village,
          isDefault: newAddress.isDefault,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `addresses/${id}`);
      }
      setAddresses((prev) => [
        newAddress,
        ...prev.map((a) =>
          newAddress.isDefault && a.userId === uid ? { ...a, isDefault: false } : a
        ),
      ]);
      showToast('Address saved (House Number & Village).');
      return newAddress;
    },
    [firebaseUser, showToast]
  );

  const deleteAddress = useCallback(
    async (addressId: string) => {
      if (!firebaseUser) return;
      try {
        await deleteDoc(doc(db, 'addresses', addressId));
        setAddresses((prev) => prev.filter((a) => a.id !== addressId));
        showToast('Saved address removed.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `addresses/${addressId}`);
      }
    },
    [firebaseUser, showToast]
  );

  const placeCodOrder = useCallback(
    async (input: {
      customerName: string;
      customerPhone: string;
      houseNumber: string;
      village: string;
      saveAddressForFuture?: boolean;
    }): Promise<Order> => {
      if (!firebaseUser) {
        throw new Error('Please sign in with Google before placing an order.');
      }
      const validation = validateCheckoutForm(input);
      if (!validation.valid) {
        const firstErr = Object.values(validation.errors)[0] || 'Please check checkout fields.';
        throw new Error(firstErr);
      }
      if (shell.cart.length === 0) {
        throw new Error('Your cart is empty.');
      }

      const sanitized = sanitizeStrictAddress({
        houseNumber: input.houseNumber,
        village: input.village,
      });

      const orderItems = shell.cart
        .map((c) => {
          const prod = products.find((p) => p.id === c.productId);
          if (!prod) return null;
          const unitPrice = getEffectivePrice(prod);
          return {
            productId: prod.id,
            title: prod.title,
            unit: prod.unit,
            unitPrice,
            quantity: c.quantity,
            lineTotal: Math.round(unitPrice * c.quantity * 100) / 100,
            imageUrl: prod.imageUrl,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (orderItems.length === 0) {
        throw new Error('No valid items in cart.');
      }

      const firstProduct = products.find((p) => p.id === orderItems[0].productId)!;
      const coupon = coupons.find(
        (c) => c.code.toUpperCase() === appliedCouponCode.trim().toUpperCase()
      );
      const totals = calculateOrderTotals(orderItems, settings.deliveryFee, coupon);

      if (totals.subtotal < settings.minOrderAmount) {
        throw new Error(
          `Minimum order subtotal is ₹${settings.minOrderAmount.toFixed(0)}.`
        );
      }

      const now = new Date().toISOString();
      const uid = firebaseUser.uid;
      const orderId = `ord_${Date.now()}`;
      const orderNumber = `FK-${Math.floor(1000 + Math.random() * 9000)}`;

      const newOrder: Order = {
        id: orderId,
        orderNumber,
        customerId: uid,
        customerName: input.customerName.trim().slice(0, 100),
        customerPhone: input.customerPhone.trim().slice(0, 20),
        houseNumber: sanitized.houseNumber,
        village: sanitized.village,
        sellerStoreId: firstProduct.storeId,
        sellerOwnerId: firstProduct.sellerOwnerId,
        driverId: '',
        driverName: '',
        items: orderItems,
        subtotal: totals.subtotal,
        deliveryFee: totals.deliveryFee,
        discount: totals.discount,
        couponCode: totals.discount > 0 && coupon ? coupon.code : undefined,
        total: totals.total,
        paymentMethod: 'COD',
        codCollectionStatus: 'pending',
        status: 'placed',
        cancellationRequested: false,
        timeline: [
          {
            status: 'placed',
            label: 'Order Placed (Cash on Delivery)',
            timestamp: now,
            actor: input.customerName.trim(),
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      try {
        await setDoc(doc(db, 'orders', orderId), {
          orderNumber: newOrder.orderNumber,
          customerId: uid,
          customerName: newOrder.customerName,
          customerPhone: newOrder.customerPhone,
          houseNumber: newOrder.houseNumber,
          village: newOrder.village,
          sellerStoreId: newOrder.sellerStoreId,
          sellerOwnerId: newOrder.sellerOwnerId,
          driverId: '',
          driverName: '',
          items: newOrder.items,
          subtotal: newOrder.subtotal,
          deliveryFee: newOrder.deliveryFee,
          discount: newOrder.discount,
          ...(newOrder.couponCode ? { couponCode: newOrder.couponCode } : {}),
          total: newOrder.total,
          paymentMethod: 'COD',
          codCollectionStatus: 'pending',
          status: 'placed',
          cancellationRequested: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }

      if (input.saveAddressForFuture) {
        await saveAddress({
          label: 'Saved',
          houseNumber: sanitized.houseNumber,
          village: sanitized.village,
          isDefault: addresses.filter((a) => a.userId === uid).length === 0,
        });
      }

      setShell((prev) => ({ ...prev, cart: [] }));
      setAppliedCouponCode('');
      showToast(`Order ${newOrder.orderNumber} confirmed! Pay ₹${newOrder.total.toFixed(0)} on delivery.`);
      return newOrder;
    },
    [
      addresses,
      appliedCouponCode,
      coupons,
      firebaseUser,
      products,
      saveAddress,
      settings.deliveryFee,
      settings.minOrderAmount,
      shell.cart,
      showToast,
    ]
  );

  const reorderFromOrder = useCallback(
    (order: Order) => {
      setShell((prev) => {
        const nextCart = [...prev.cart];
        for (const item of order.items) {
          const prod = products.find((p) => p.id === item.productId && p.available && p.stock > 0);
          if (!prod) continue;
          const existing = nextCart.find((c) => c.productId === prod.id);
          if (existing) {
            existing.quantity = Math.min(prod.stock, existing.quantity + item.quantity);
          } else {
            nextCart.push({ productId: prod.id, quantity: Math.min(prod.stock, item.quantity) });
          }
        }
        return { ...prev, cart: nextCart };
      });
      showToast(`Added items from ${order.orderNumber} to cart.`);
      setActiveView('cart');
    },
    [products, showToast]
  );

  const requestOrderCancellation = useCallback(
    async (orderId: string) => {
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          cancellationRequested: true,
          updatedAt: serverTimestamp(),
        });
        showToast('Cancellation request submitted before fulfilment.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [firebaseUser, showToast]
  );

  // Seller / Store operations
  const updateStoreProfile = useCallback(
    async (storeId: string, updates: Partial<StoreProfile>) => {
      if (!firebaseUser) return;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.name !== undefined) payload.name = updates.name;
      if (updates.description !== undefined) payload.description = updates.description;
      if (updates.supportContact !== undefined) payload.supportContact = updates.supportContact;
      if (updates.logoUrl !== undefined) payload.logoUrl = updates.logoUrl;
      if (updates.isOpen !== undefined) payload.isOpen = updates.isOpen;

      try {
        await updateDoc(doc(db, 'stores', storeId), payload);
        showToast('Store profile updated.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `stores/${storeId}`);
      }
    },
    [firebaseUser, showToast]
  );

  const upsertProduct = useCallback(
    async (input: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      if (!firebaseUser) return;
      const id = input.id || `prod_${Date.now()}`;
      const baseData = {
        storeId: input.storeId,
        sellerOwnerId: input.sellerOwnerId,
        categoryId: input.categoryId,
        categoryName: input.categoryName,
        title: input.title,
        description: input.description,
        unit: input.unit,
        price: input.price,
        ...(input.discountPrice !== undefined ? { discountPrice: input.discountPrice } : {}),
        stock: Math.floor(input.stock),
        available: input.available,
        sectionTag: input.sectionTag,
        imageUrl: input.imageUrl,
        galleryUrls: input.galleryUrls,
        updatedAt: serverTimestamp(),
      };

      try {
        if (!input.id && currentUser?.role === 'super_admin') {
          const catSnap = await getDoc(doc(db, 'categories', input.categoryId));
          if (!catSnap.exists()) {
            const localCat =
              categories.find((c) => c.id === input.categoryId) ||
              SEED_CATEGORIES.find((c) => c.id === input.categoryId);
            if (localCat) {
              await setDoc(doc(db, 'categories', localCat.id), {
                name: localCat.name,
                slug: localCat.slug,
                iconKey: localCat.iconKey || 'leaf',
                displayOrder: localCat.displayOrder,
                active: localCat.active,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }
        }
        if (input.id) {
          await updateDoc(doc(db, 'products', id), baseData);
        } else {
          await setDoc(doc(db, 'products', id), {
            ...baseData,
            createdAt: serverTimestamp(),
          });
        }
        showToast(input.id ? 'Product updated on storefront.' : 'New product published to storefront.');
      } catch (err) {
        handleFirestoreError(
          err,
          input.id ? OperationType.UPDATE : OperationType.CREATE,
          `products/${id}`
        );
      }
    },
    [categories, currentUser?.role, firebaseUser, showToast]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!firebaseUser) return;
      try {
        await deleteDoc(doc(db, 'products', productId));
        setShell((prev) => ({
          ...prev,
          cart: prev.cart.filter((c) => c.productId !== productId),
        }));
        showToast('Product removed.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
      }
    },
    [firebaseUser, showToast]
  );

  const updateOrderStatusBySeller = useCallback(
    async (orderId: string, nextStatus: OrderStatus) => {
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        showToast(`Order updated to ${formatOrderStatusLabel(nextStatus)}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [firebaseUser, showToast]
  );

  // Driver operations
  const toggleDriverOnline = useCallback(
    async (online: boolean) => {
      if (!firebaseUser || !currentUser) return;
      try {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          isOnline: online,
          updatedAt: serverTimestamp(),
        });
        setAuthProfile((prev) => (prev ? { ...prev, isOnline: online } : prev));
        showToast(online ? 'You are now Online for deliveries.' : 'You are now Offline.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
      }
    },
    [currentUser, firebaseUser, showToast]
  );

  const updateOrderStatusByDriver = useCallback(
    async (orderId: string, nextStatus: OrderStatus, codStatus?: CodCollectionStatus) => {
      if (!firebaseUser) return;
      const existing = orders.find((o) => o.id === orderId);
      const nextCod =
        codStatus ??
        (nextStatus === 'delivered' ? 'collected' : existing?.codCollectionStatus ?? 'pending');
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: nextStatus,
          codCollectionStatus: nextCod,
          updatedAt: serverTimestamp(),
        });
        showToast(`Delivery status updated to ${formatOrderStatusLabel(nextStatus)}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [firebaseUser, orders, showToast]
  );

  // Super Admin operations
  const updateUserByAdmin = useCallback(
    async (
      userId: string,
      updates: { role?: UserRole; accountStatus?: AccountStatus; storeId?: string }
    ) => {
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'users', userId), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
        showToast('User account updated.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
      }
    },
    [firebaseUser, showToast]
  );

  const deleteUserByAdmin = useCallback(
    async (userId: string) => {
      if (!firebaseUser || userId === firebaseUser.uid) {
        showToast('Cannot delete the active Super Admin account.', 'error');
        return;
      }
      try {
        await deleteDoc(doc(db, 'users', userId));
        showToast('User removed.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${userId}`);
      }
    },
    [firebaseUser, showToast]
  );

  const createStoreByAdmin = useCallback(
    async (input: { ownerId: string; name: string; description: string; supportContact: string }) => {
      if (!firebaseUser) return;
      const storeId = `store_${Date.now()}`;
      try {
        await setDoc(doc(db, 'stores', storeId), {
          ownerId: input.ownerId,
          name: input.name.trim().slice(0, 100),
          description: input.description.trim().slice(0, 500),
          supportContact: input.supportContact.trim().slice(0, 30) || ADMIN_PHONE,
          status: 'active',
          isOpen: true,
          rating: 5,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`Store "${input.name.trim()}" created.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `stores/${storeId}`);
      }
    },
    [firebaseUser, showToast]
  );

  const updateStoreByAdmin = useCallback(
    async (storeId: string, updates: Partial<StoreProfile>) => {
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'stores', storeId), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
        showToast('Store status updated.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `stores/${storeId}`);
      }
    },
    [firebaseUser, showToast]
  );

  const deleteStoreByAdmin = useCallback(
    async (storeId: string) => {
      if (!firebaseUser) return;
      try {
        await deleteDoc(doc(db, 'stores', storeId));
        showToast('Store removed.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `stores/${storeId}`);
      }
    },
    [firebaseUser, showToast]
  );

  const upsertCategoryByAdmin = useCallback(
    async (input: Omit<Category, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      if (!firebaseUser) return;
      const id = input.id || `cat_${Date.now()}`;
      const payload = {
        name: input.name,
        slug: input.slug,
        iconKey: input.iconKey || 'leaf',
        ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}),
        displayOrder: Math.floor(input.displayOrder),
        active: input.active,
        updatedAt: serverTimestamp(),
      };
      try {
        if (input.id) {
          await updateDoc(doc(db, 'categories', id), payload);
        } else {
          await setDoc(doc(db, 'categories', id), {
            ...payload,
            createdAt: serverTimestamp(),
          });
        }
        showToast('Category saved.');
      } catch (err) {
        handleFirestoreError(
          err,
          input.id ? OperationType.UPDATE : OperationType.CREATE,
          `categories/${id}`
        );
      }
    },
    [firebaseUser, showToast]
  );

  const assignDriverByAdmin = useCallback(
    async (orderId: string, driverId: string) => {
      if (!firebaseUser) return;
      const driver = users.find((u) => u.uid === driverId && u.role === 'driver');
      if (!driver) {
        showToast('Select a valid driver.', 'error');
        return;
      }
      const order = orders.find((o) => o.id === orderId);
      const nextStatus: OrderStatus =
        order &&
        ['placed', 'accepted', 'preparing', 'packed', 'ready_for_pickup'].includes(order.status)
          ? 'assigned'
          : order?.status || 'assigned';
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          driverId: driver.uid,
          driverName: driver.displayName,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        showToast(`Assigned ${driver.displayName} to order.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [firebaseUser, orders, showToast, users]
  );

  const updateOrderByAdmin = useCallback(
    async (
      orderId: string,
      updates: { status?: OrderStatus; codCollectionStatus?: CodCollectionStatus }
    ) => {
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
        showToast('Order updated by Admin.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [firebaseUser, showToast]
  );

  const upsertBannerByAdmin = useCallback(
    async (input: Omit<Banner, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      if (!firebaseUser) return;
      const id = input.id || `ban_${Date.now()}`;
      const payload = {
        title: input.title,
        subtitle: input.subtitle,
        ctaText: input.ctaText,
        ctaCategory: input.ctaCategory || 'all',
        imageUrl: input.imageUrl,
        displayOrder: Math.floor(input.displayOrder),
        active: input.active,
        updatedAt: serverTimestamp(),
      };
      try {
        if (input.id) {
          await updateDoc(doc(db, 'banners', id), payload);
        } else {
          await setDoc(doc(db, 'banners', id), {
            ...payload,
            createdAt: serverTimestamp(),
          });
        }
        showToast('Banner saved.');
      } catch (err) {
        handleFirestoreError(
          err,
          input.id ? OperationType.UPDATE : OperationType.CREATE,
          `banners/${id}`
        );
      }
    },
    [firebaseUser, showToast]
  );

  const deleteBannerByAdmin = useCallback(
    async (bannerId: string) => {
      if (!firebaseUser) return;
      try {
        await deleteDoc(doc(db, 'banners', bannerId));
        showToast('Banner deleted.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `banners/${bannerId}`);
      }
    },
    [firebaseUser, showToast]
  );

  const upsertAnnouncementByAdmin = useCallback(
    async (input: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      if (!firebaseUser) return;
      const id = input.id || `ann_${Date.now()}`;
      const payload = {
        message: input.message,
        active: input.active,
        displayOrder: Math.floor(input.displayOrder),
        updatedAt: serverTimestamp(),
      };
      try {
        if (input.id) {
          await updateDoc(doc(db, 'announcements', id), payload);
        } else {
          await setDoc(doc(db, 'announcements', id), {
            ...payload,
            createdAt: serverTimestamp(),
          });
        }
        showToast('Announcement saved.');
      } catch (err) {
        handleFirestoreError(
          err,
          input.id ? OperationType.UPDATE : OperationType.CREATE,
          `announcements/${id}`
        );
      }
    },
    [firebaseUser, showToast]
  );

  const deleteAnnouncementByAdmin = useCallback(
    async (annId: string) => {
      if (!firebaseUser) return;
      try {
        await deleteDoc(doc(db, 'announcements', annId));
        showToast('Announcement removed.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `announcements/${annId}`);
      }
    },
    [firebaseUser, showToast]
  );

  const upsertCouponByAdmin = useCallback(
    async (input: Omit<Coupon, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      if (!firebaseUser) return;
      const id = input.id || `coup_${Date.now()}`;
      const normalizedCode = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      const payload = {
        code: normalizedCode,
        discountType: input.discountType,
        discountValue: input.discountValue,
        minOrder: input.minOrder,
        usageLimit: Math.floor(input.usageLimit),
        usedCount: Math.floor(input.usedCount),
        validUntil: input.validUntil,
        active: input.active,
        updatedAt: serverTimestamp(),
      };
      try {
        if (input.id) {
          await updateDoc(doc(db, 'coupons', id), payload);
        } else {
          await setDoc(doc(db, 'coupons', id), {
            ...payload,
            createdAt: serverTimestamp(),
          });
        }
        showToast(`Coupon ${normalizedCode} saved.`);
      } catch (err) {
        handleFirestoreError(
          err,
          input.id ? OperationType.UPDATE : OperationType.CREATE,
          `coupons/${id}`
        );
      }
    },
    [firebaseUser, showToast]
  );

  const deleteCouponByAdmin = useCallback(
    async (couponId: string) => {
      if (!firebaseUser) return;
      try {
        await deleteDoc(doc(db, 'coupons', couponId));
        showToast('Coupon deleted.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `coupons/${couponId}`);
      }
    },
    [firebaseUser, showToast]
  );

  const updatePlatformSettingsByAdmin = useCallback(
    async (updates: Partial<PlatformSettings>) => {
      if (!firebaseUser) return;
      const merged = {
        brandName: updates.brandName ?? settings.brandName,
        supportEmail: updates.supportEmail ?? settings.supportEmail,
        supportPhone: updates.supportPhone ?? settings.supportPhone,
        deliveryFee: updates.deliveryFee ?? settings.deliveryFee,
        minOrderAmount: updates.minOrderAmount ?? settings.minOrderAmount,
        deliveryInfo: updates.deliveryInfo ?? settings.deliveryInfo,
        aboutText: updates.aboutText ?? settings.aboutText,
        policiesText: updates.policiesText ?? settings.policiesText,
      };
      try {
        await setDoc(doc(db, 'platformSettings', 'default'), {
          ...merged,
          updatedAt: serverTimestamp(),
        });
        showToast('Platform settings saved.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'platformSettings/default');
      }
    },
    [firebaseUser, settings, showToast]
  );

  const syncSeedToFirestore = useCallback(async () => {
    if (!firebaseUser) {
      showToast('Sign in with Google as Super Admin to sync catalog to Firestore.', 'info');
      return;
    }
    try {
      const existingCats = await getDocs(query(collection(db, 'categories'), limit(1)));
      if (!existingCats.empty) {
        showToast('Cloud Firestore already has catalog records.', 'info');
        return;
      }
      const batch = writeBatch(db);
      for (const cat of SEED_CATEGORIES.slice(0, 11)) {
        batch.set(doc(db, 'categories', cat.id), {
          name: cat.name,
          slug: cat.slug,
          iconKey: cat.iconKey,
          displayOrder: cat.displayOrder,
          active: cat.active,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'platformSettings', 'default'), {
        brandName: SEED_SETTINGS.brandName,
        supportEmail: SEED_SETTINGS.supportEmail,
        supportPhone: SEED_SETTINGS.supportPhone,
        deliveryFee: SEED_SETTINGS.deliveryFee,
        minOrderAmount: SEED_SETTINGS.minOrderAmount,
        deliveryInfo: SEED_SETTINGS.deliveryInfo,
        aboutText: SEED_SETTINGS.aboutText,
        policiesText: SEED_SETTINGS.policiesText,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('Synced grocery categories and settings to Cloud Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'categories');
    }
  }, [firebaseUser, showToast]);

  const value: FreshKartContextValue = {
    activeView,
    navigate,
    authReady,
    authBusy,
    authError,
    clearAuthError,
    needsEmailVerification,
    firebaseUser,
    currentUser,
    isSignedInSession: Boolean(currentUser),
    users,
    stores,
    categories,
    products,
    orders,
    addresses,
    banners,
    announcements,
    coupons,
    settings,
    cart: shell.cart,
    wishlist: shell.wishlist,
    recentlyViewed: shell.recentlyViewed,
    selectedProduct,
    setSelectedProduct,
    searchQuery,
    setSearchQuery,
    activeCategoryId,
    setActiveCategoryId,
    appliedCouponCode,
    setAppliedCouponCode,
    toastMessage,
    showToast,
    signInWithGoogle,
    signUpWithEmail,
    signInWithEmail,
    resendVerificationEmail,
    refreshVerificationStatus,
    sendPasswordReset,
    signOutUser,
    updateCurrentProfile,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    toggleWishlist,
    markProductViewed,
    saveAddress,
    deleteAddress,
    placeCodOrder,
    reorderFromOrder,
    requestOrderCancellation,
    updateStoreProfile,
    upsertProduct,
    deleteProduct,
    updateOrderStatusBySeller,
    toggleDriverOnline,
    updateOrderStatusByDriver,
    updateUserByAdmin,
    deleteUserByAdmin,
    createStoreByAdmin,
    updateStoreByAdmin,
    deleteStoreByAdmin,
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
  };

  return <FreshKartContext.Provider value={value}>{children}</FreshKartContext.Provider>;
};

export function useFreshKart(): FreshKartContextValue {
  const ctx = useContext(FreshKartContext);
  if (!ctx) throw new Error('useFreshKart must be used inside FreshKartProvider');
  return ctx;
}
