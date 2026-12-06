import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_PAYMENT_METHODS,
  calculateOrderTotals,
  canCustomerRequestCancellation,
  canRoleAccessView,
  filterAndSortProducts,
  getAllowedNextStatusesForDriver,
  getAllowedNextStatusesForSeller,
  sanitizeStrictAddress,
  validateCheckoutForm,
} from './commerce';
import type { Coupon, Product } from '../types/freshkart';

const sampleCoupon: Coupon = {
  id: 'c1',
  code: 'FRESH10',
  discountType: 'percent',
  discountValue: 10,
  minOrder: 200,
  usageLimit: 100,
  usedCount: 5,
  active: true,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

const sampleProducts: Product[] = [
  {
    id: 'p1',
    storeId: 's1',
    sellerOwnerId: 'seller1',
    categoryId: 'cat-veg',
    categoryName: 'Vegetables',
    title: 'Organic Vine Tomatoes',
    description: 'Farm fresh ripe red tomatoes',
    unit: '1 kg',
    price: 60,
    discountPrice: 48,
    stock: 25,
    available: true,
    sectionTag: 'trending',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'p2',
    storeId: 's1',
    sellerOwnerId: 'seller1',
    categoryId: 'cat-rice',
    categoryName: 'Rice & Atta',
    title: 'Aged Basmati Rice',
    description: 'Long-grain aromatic rice',
    unit: '5 kg',
    price: 550,
    discountPrice: 495,
    stock: 15,
    available: true,
    sectionTag: 'best_sellers',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
];

test('COD is the sole allowed payment method', () => {
  assert.deepEqual([...ALLOWED_PAYMENT_METHODS], ['COD']);
});

test('order totals calculate subtotal, coupon discount, delivery fee, and payable total', () => {
  const result = calculateOrderTotals(
    [
      { unitPrice: 100, quantity: 2 },
      { unitPrice: 50, quantity: 1 },
    ],
    25,
    sampleCoupon
  );
  assert.equal(result.subtotal, 250);
  assert.equal(result.discount, 25);
  assert.equal(result.deliveryFee, 25);
  assert.equal(result.total, 250);
});

test('coupon below minimum order applies zero discount', () => {
  const result = calculateOrderTotals([{ unitPrice: 100, quantity: 1 }], 25, sampleCoupon);
  assert.equal(result.discount, 0);
  assert.equal(result.total, 125);
});

test('checkout validation enforces contact fields plus House Number and Village only', () => {
  const invalid = validateCheckoutForm({
    customerName: 'A',
    customerPhone: '123',
    houseNumber: '',
    village: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.customerName);
  assert.ok(invalid.errors.customerPhone);
  assert.ok(invalid.errors.houseNumber);
  assert.ok(invalid.errors.village);

  const valid = validateCheckoutForm({
    customerName: 'Asha Devi',
    customerPhone: '9876543210',
    houseNumber: '42-B',
    village: 'Rampur',
  });
  assert.equal(valid.valid, true);
});

test('sanitizeStrictAddress rejects extra address fields like street or pincode', () => {
  assert.throws(() =>
    sanitizeStrictAddress({
      houseNumber: '12',
      village: 'Rampur',
      pincode: '123456',
    })
  );
  assert.throws(() =>
    sanitizeStrictAddress({
      houseNumber: '12',
      village: 'Rampur',
      street: 'Main Road',
    })
  );
  assert.deepEqual(
    sanitizeStrictAddress({ houseNumber: '12A', village: 'Kishanpur' }),
    { houseNumber: '12A', village: 'Kishanpur' }
  );
});

test('role access restrictions isolate customer, seller, driver, and super_admin panels', () => {
  assert.equal(canRoleAccessView('customer', 'admin'), false);
  assert.equal(canRoleAccessView('customer', 'seller'), false);
  assert.equal(canRoleAccessView('customer', 'driver'), false);
  assert.equal(canRoleAccessView('seller', 'seller'), true);
  assert.equal(canRoleAccessView('seller', 'admin'), false);
  assert.equal(canRoleAccessView('driver', 'driver'), true);
  assert.equal(canRoleAccessView('driver', 'admin'), false);
  assert.equal(canRoleAccessView('super_admin', 'admin'), true);
});

test('seller and driver order transition state machines enforce strict progression', () => {
  assert.deepEqual(getAllowedNextStatusesForSeller('placed'), ['accepted', 'rejected']);
  assert.deepEqual(getAllowedNextStatusesForSeller('packed'), ['ready_for_pickup']);
  assert.deepEqual(getAllowedNextStatusesForSeller('delivered'), []);

  assert.deepEqual(getAllowedNextStatusesForDriver('assigned'), ['picked_up']);
  assert.deepEqual(getAllowedNextStatusesForDriver('picked_up'), ['out_for_delivery']);
  assert.deepEqual(getAllowedNextStatusesForDriver('out_for_delivery'), ['delivered']);
  assert.deepEqual(getAllowedNextStatusesForDriver('delivered'), []);

  assert.equal(
    canCustomerRequestCancellation({ status: 'placed', cancellationRequested: false }),
    true
  );
  assert.equal(
    canCustomerRequestCancellation({ status: 'preparing', cancellationRequested: false }),
    false
  );
});

test('product filtering and sorting works across query, category, and price', () => {
  const searched = filterAndSortProducts(sampleProducts, { query: 'tomato' });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, 'p1');

  const sortedDesc = filterAndSortProducts(sampleProducts, { sortBy: 'price_desc' });
  assert.equal(sortedDesc[0].id, 'p2');
});
