import type {
  AppView,
  Coupon,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductSectionTag,
  UserRole,
} from '../types/freshkart';

export const ALLOWED_PAYMENT_METHODS = ['COD'] as const;

export const STRICT_ADDRESS_KEYS = ['houseNumber', 'village'] as const;

export const FORBIDDEN_ADDRESS_KEYS = [
  'street',
  'landmark',
  'city',
  'district',
  'state',
  'pincode',
  'postalCode',
  'zip',
] as const;

export function getEffectivePrice(product: Pick<Product, 'price' | 'discountPrice'>): number {
  if (
    typeof product.discountPrice === 'number' &&
    product.discountPrice >= 0 &&
    product.discountPrice < product.price
  ) {
    return product.discountPrice;
  }
  return product.price;
}

export function getDiscountPercent(product: Pick<Product, 'price' | 'discountPrice'>): number {
  if (
    typeof product.discountPrice === 'number' &&
    product.discountPrice >= 0 &&
    product.discountPrice < product.price &&
    product.price > 0
  ) {
    return Math.round(((product.price - product.discountPrice) / product.price) * 100);
  }
  return 0;
}

export function isCouponValid(
  coupon: Coupon,
  subtotal: number,
  nowDate: Date = new Date()
): { valid: boolean; reason?: string } {
  if (!coupon.active) {
    return { valid: false, reason: 'This coupon is currently inactive.' };
  }
  if (coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, reason: 'This coupon has reached its usage limit.' };
  }
  if (coupon.validUntil) {
    const expiry = new Date(coupon.validUntil);
    if (!Number.isNaN(expiry.getTime()) && expiry.getTime() < nowDate.getTime()) {
      return { valid: false, reason: 'This coupon has expired.' };
    }
  }
  if (subtotal < coupon.minOrder) {
    return {
      valid: false,
      reason: `Minimum order of ₹${coupon.minOrder.toFixed(0)} required for ${coupon.code}.`,
    };
  }
  return { valid: true };
}

export function calculateCouponDiscount(
  subtotal: number,
  coupon: Coupon | null | undefined,
  nowDate: Date = new Date()
): number {
  if (!coupon || subtotal <= 0) return 0;
  const check = isCouponValid(coupon, subtotal, nowDate);
  if (!check.valid) return 0;

  let discount = 0;
  if (coupon.discountType === 'percent') {
    discount = Math.round((subtotal * coupon.discountValue) / 100);
  } else {
    discount = coupon.discountValue;
  }
  return Math.max(0, Math.min(subtotal, Math.round(discount * 100) / 100));
}

export function calculateOrderTotals(
  items: Pick<OrderItem, 'unitPrice' | 'quantity'>[],
  configuredDeliveryFee: number,
  coupon?: Coupon | null,
  nowDate: Date = new Date()
): {
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
} {
  const subtotal =
    Math.round(
      items.reduce((sum, item) => sum + Math.max(0, item.unitPrice) * Math.max(0, item.quantity), 0) *
        100
    ) / 100;

  if (subtotal <= 0) {
    return { subtotal: 0, deliveryFee: 0, discount: 0, total: 0 };
  }

  const deliveryFee = Math.max(0, configuredDeliveryFee);
  const discount = calculateCouponDiscount(subtotal, coupon, nowDate);
  const total = Math.max(0, Math.round((subtotal - discount + deliveryFee) * 100) / 100);

  return { subtotal, deliveryFee, discount, total };
}

export interface CheckoutFormInput {
  customerName: string;
  customerPhone: string;
  houseNumber: string;
  village: string;
}

export interface CheckoutValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof CheckoutFormInput, string>>;
}

export function validateCheckoutForm(input: CheckoutFormInput): CheckoutValidationResult {
  const errors: Partial<Record<keyof CheckoutFormInput, string>> = {};
  const name = input.customerName.trim();
  const phoneDigits = input.customerPhone.replace(/[^0-9]/g, '');
  const houseNumber = input.houseNumber.trim();
  const village = input.village.trim();

  if (name.length < 2 || name.length > 100) {
    errors.customerName = 'Enter full customer name (2–100 characters).';
  }
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.customerPhone = 'Enter a valid 10–15 digit mobile number.';
  }
  if (houseNumber.length < 1 || houseNumber.length > 80) {
    errors.houseNumber = 'House Number is required.';
  }
  if (village.length < 2 || village.length > 100) {
    errors.village = 'Village name is required.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function sanitizeStrictAddress(raw: Record<string, unknown>): {
  houseNumber: string;
  village: string;
} {
  for (const forbidden of FORBIDDEN_ADDRESS_KEYS) {
    if (forbidden in raw && raw[forbidden] !== undefined && raw[forbidden] !== '') {
      throw new Error(`Forbidden address field "${forbidden}" is not permitted. Use only House Number and Village.`);
    }
  }
  const houseNumber = String(raw.houseNumber ?? '').trim().slice(0, 80);
  const village = String(raw.village ?? '').trim().slice(0, 100);
  if (!houseNumber || !village) {
    throw new Error('Both House Number and Village are required.');
  }
  return { houseNumber, village };
}

export function canRoleAccessView(role: UserRole | null, view: AppView): boolean {
  if (
    view === 'home' ||
    view === 'categories' ||
    view === 'wishlist' ||
    view === 'cart' ||
    view === 'account' ||
    view === 'login'
  ) {
    return true;
  }
  if (!role) return false;
  if (view === 'seller') return role === 'seller' || role === 'super_admin';
  if (view === 'driver') return role === 'driver' || role === 'super_admin';
  if (view === 'admin') return role === 'super_admin';
  return false;
}

export function getAllowedNextStatusesForSeller(currentStatus: OrderStatus): OrderStatus[] {
  switch (currentStatus) {
    case 'placed':
      return ['accepted', 'rejected'];
    case 'accepted':
      return ['preparing', 'rejected'];
    case 'preparing':
      return ['packed'];
    case 'packed':
      return ['ready_for_pickup'];
    default:
      return [];
  }
}

export function getAllowedNextStatusesForDriver(currentStatus: OrderStatus): OrderStatus[] {
  switch (currentStatus) {
    case 'assigned':
    case 'ready_for_pickup':
      return ['picked_up'];
    case 'picked_up':
      return ['out_for_delivery'];
    case 'out_for_delivery':
      return ['delivered'];
    default:
      return [];
  }
}

export function canCustomerRequestCancellation(
  order: Pick<Order, 'status' | 'cancellationRequested'>
): boolean {
  return order.status === 'placed' && !order.cancellationRequested;
}

export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return status === 'delivered' || status === 'cancelled' || status === 'rejected';
}

export type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'discount';

export function filterAndSortProducts(
  products: Product[],
  options: {
    query?: string;
    categoryId?: string;
    sectionTag?: ProductSectionTag;
    sortBy?: SortOption;
    includeUnavailable?: boolean;
  }
): Product[] {
  const q = (options.query ?? '').trim().toLowerCase();
  const filtered = products.filter((p) => {
    if (!options.includeUnavailable && !p.available) return false;
    if (options.categoryId && options.categoryId !== 'all' && p.categoryId !== options.categoryId) {
      return false;
    }
    if (options.sectionTag && p.sectionTag !== options.sectionTag) {
      return false;
    }
    if (q) {
      const hay = `${p.title} ${p.categoryName} ${p.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (options.sortBy) {
    case 'price_asc':
      sorted.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
      break;
    case 'price_desc':
      sorted.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
      break;
    case 'discount':
      sorted.sort((a, b) => getDiscountPercent(b) - getDiscountPercent(a));
      break;
    default:
      break;
  }
  return sorted;
}

export function formatCurrency(amount: number): string {
  return `₹${amount.toFixed(0)}`;
}

export function formatOrderStatusLabel(status: OrderStatus): string {
  const labels: Record<OrderStatus, string> = {
    placed: 'Order Placed',
    accepted: 'Accepted by Store',
    preparing: 'Preparing Order',
    packed: 'Packed',
    ready_for_pickup: 'Ready for Pickup',
    assigned: 'Driver Assigned',
    picked_up: 'Picked Up',
    out_for_delivery: 'Out for Delivery',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    rejected: 'Rejected',
  };
  return labels[status];
}
