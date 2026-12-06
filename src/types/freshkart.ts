export type UserRole = 'customer' | 'seller' | 'driver' | 'super_admin';
export type AccountStatus = 'active' | 'pending' | 'suspended';

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'packed'
  | 'ready_for_pickup'
  | 'assigned'
  | 'picked_up'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'rejected';

export type CodCollectionStatus = 'pending' | 'collected' | 'confirmed';
export type ProductSectionTag =
  | 'trending'
  | 'best_sellers'
  | 'todays_deals'
  | 'new_arrivals'
  | 'recommended';

export type AppView =
  | 'home'
  | 'categories'
  | 'wishlist'
  | 'cart'
  | 'account'
  | 'login'
  | 'seller'
  | 'driver'
  | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  phone?: string;
  role: UserRole;
  accountStatus: AccountStatus;
  storeId?: string;
  isOnline?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavedAddress {
  id: string;
  userId: string;
  label: string;
  houseNumber: string;
  village: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoreProfile {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  supportContact: string;
  logoUrl?: string;
  status: AccountStatus;
  isOpen: boolean;
  rating: number;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  iconKey: string;
  imageUrl?: string;
  displayOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  storeId: string;
  sellerOwnerId: string;
  categoryId: string;
  categoryName: string;
  title: string;
  description: string;
  unit: string;
  price: number;
  discountPrice?: number;
  stock: number;
  available: boolean;
  sectionTag: ProductSectionTag;
  imageUrl?: string;
  galleryUrls?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  title: string;
  unit: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  imageUrl?: string;
}

export interface OrderTimelineEntry {
  status: OrderStatus;
  label: string;
  timestamp: string;
  actor: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  houseNumber: string;
  village: string;
  sellerStoreId: string;
  sellerOwnerId: string;
  driverId: string;
  driverName: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  couponCode?: string;
  total: number;
  paymentMethod: 'COD';
  codCollectionStatus: CodCollectionStatus;
  status: OrderStatus;
  cancellationRequested: boolean;
  timeline: OrderTimelineEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaCategory: string;
  imageUrl?: string;
  displayOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Announcement {
  id: string;
  message: string;
  active: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrder: number;
  usageLimit: number;
  usedCount: number;
  validUntil?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformSettings {
  brandName: string;
  supportEmail: string;
  supportPhone: string;
  deliveryFee: number;
  minOrderAmount: number;
  deliveryInfo: string;
  aboutText: string;
  policiesText: string;
  updatedAt: string;
}
