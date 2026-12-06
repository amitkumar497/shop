import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Banknote, CheckCircle2, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';
import type { Order } from '../types/freshkart';
import {
  calculateOrderTotals,
  formatCurrency,
  getEffectivePrice,
  isCouponValid,
  validateCheckoutForm,
} from '../utils/commerce';
import { ProductArtwork } from './ProductArtwork';

export const CartCheckoutView: React.FC = () => {
  const {
    navigate,
    currentUser,
    cart,
    products,
    addresses,
    coupons,
    settings,
    appliedCouponCode,
    setAppliedCouponCode,
    updateCartQuantity,
    removeFromCart,
    placeCodOrder,
    signInWithGoogle,
    needsEmailVerification,
    showToast,
  } = useFreshKart();

  const userAddresses = useMemo(
    () => addresses.filter((a) => a.userId === currentUser?.uid),
    [addresses, currentUser?.uid]
  );

  const [customerName, setCustomerName] = useState(currentUser?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phone || '');
  const [houseNumber, setHouseNumber] = useState('');
  const [village, setVillage] = useState('');
  const [saveAddressForFuture, setSaveAddressForFuture] = useState(false);
  const [couponInput, setCouponInput] = useState(appliedCouponCode);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const prefilledUserRef = useRef<string | null>(null);
  const prefilledAddressUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (!currentUser) {
      prefilledUserRef.current = null;
      prefilledAddressUserRef.current = null;
      return;
    }
    if (prefilledUserRef.current !== currentUser.uid) {
      prefilledUserRef.current = currentUser.uid;
      setCustomerName(currentUser.displayName);
      setCustomerPhone(currentUser.phone || '');
    }
  }, [currentUser]);

  useEffect(() => {
    const uid = currentUser?.uid ?? null;
    if (uid && prefilledAddressUserRef.current !== uid && userAddresses.length > 0) {
      const def = userAddresses.find((a) => a.isDefault) || userAddresses[0];
      if (def) {
        prefilledAddressUserRef.current = uid;
        setHouseNumber(def.houseNumber);
        setVillage(def.village);
      }
    }
  }, [currentUser?.uid, userAddresses]);

  const cartDetails = useMemo(
    () =>
      cart
        .map((c) => {
          const product = products.find((p) => p.id === c.productId);
          if (!product) return null;
          const unitPrice = getEffectivePrice(product);
          return {
            ...c,
            product,
            unitPrice,
            lineTotal: Math.round(unitPrice * c.quantity * 100) / 100,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    [cart, products]
  );

  const activeCoupons = useMemo(() => coupons.filter((c) => c.active), [coupons]);

  const appliedCoupon = useMemo(
    () =>
      activeCoupons.find(
        (c) => c.code.toUpperCase() === appliedCouponCode.trim().toUpperCase()
      ) ?? null,
    [activeCoupons, appliedCouponCode]
  );

  const totals = useMemo(
    () => calculateOrderTotals(cartDetails, settings.deliveryFee, appliedCoupon),
    [appliedCoupon, cartDetails, settings.deliveryFee]
  );

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCouponCode('');
      return;
    }
    const found = activeCoupons.find((c) => c.code.toUpperCase() === code);
    if (!found) {
      showToast('Invalid or inactive coupon code.', 'error');
      return;
    }
    const check = isCouponValid(found, totals.subtotal);
    if (!check.valid) {
      showToast(check.reason || 'Coupon cannot be applied.', 'error');
      return;
    }
    setAppliedCouponCode(found.code);
    showToast(`Coupon ${found.code} applied!`);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCheckoutForm({
      customerName,
      customerPhone,
      houseNumber,
      village,
    });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      showToast('Please fix the highlighted checkout fields.', 'error');
      return;
    }
    setFormErrors({});
    setSubmitting(true);
    try {
      const order = await placeCodOrder({
        customerName,
        customerPhone,
        houseNumber,
        village,
        saveAddressForFuture,
      });
      setConfirmedOrder(order);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to place order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-10 pb-24">
        <div className="bg-white border border-emerald-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-700">Cash on Delivery Confirmed</p>
              <h1 className="text-2xl font-bold text-stone-900 mt-0.5">
                Order {confirmedOrder.orderNumber} Placed
              </h1>
              <p className="text-sm text-stone-600 mt-1">
                Please keep {formatCurrency(confirmedOrder.total)} ready in cash for delivery to{' '}
                <strong>
                  {confirmedOrder.houseNumber}, {confirmedOrder.village}
                </strong>
                .
              </p>
            </div>
          </div>

          <div className="border-t border-b border-stone-100 py-4 space-y-2 text-sm">
            {confirmedOrder.items.map((item) => (
              <div key={item.productId} className="flex items-center justify-between gap-2">
                <span className="text-stone-700">
                  {item.title} × {item.quantity} ({item.unit})
                </span>
                <span className="font-semibold text-stone-900 tabular-nums">
                  {formatCurrency(item.lineTotal)}
                </span>
              </div>
            ))}
            <div className="pt-2 border-t border-stone-100 flex items-center justify-between font-bold text-stone-900">
              <span>Payable on Delivery (COD)</span>
              <span className="tabular-nums text-emerald-800">
                {formatCurrency(confirmedOrder.total)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setConfirmedOrder(null);
                navigate('account');
              }}
              className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800"
            >
              Track Order Status
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmedOrder(null);
                navigate('home');
              }}
              className="px-5 py-2.5 rounded-xl border border-stone-300 text-stone-700 text-sm font-semibold hover:bg-stone-50"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12">
      <div className="flex items-center justify-between border-b border-stone-200 pb-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">Cart & COD Checkout</h1>
          <p className="text-sm text-stone-600 mt-1">
            Review your items, enter House Number and Village, and confirm Cash on Delivery.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('home')}
          className="text-xs font-semibold text-emerald-700 hover:underline"
        >
          + Add more items
        </button>
      </div>

      {cartDetails.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-3xl p-10 text-center space-y-4">
          <ShoppingBag className="w-10 h-10 text-stone-400 mx-auto" />
          <h2 className="text-lg font-semibold text-stone-900">Your FreshKart cart is empty</h2>
          <p className="text-sm text-stone-600">
            Browse fresh produce, dairy, and pantry staples to start a Cash on Delivery order.
          </p>
          <button
            type="button"
            onClick={() => navigate('home')}
            className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800"
          >
            Start Shopping
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Cart Items & Coupon */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-stone-200 rounded-2xl divide-y divide-stone-100">
              {cartDetails.map(({ product, quantity, unitPrice, lineTotal }) => (
                <div key={product.id} className="p-4 flex items-center gap-4">
                  <div className="w-20 h-16 rounded-xl overflow-hidden bg-stone-100 shrink-0">
                    <ProductArtwork
                      src={product.imageUrl}
                      alt={product.title}
                      categoryName={product.categoryName}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-stone-900 truncate">
                      {product.title}
                    </h3>
                    <p className="text-xs text-stone-500">
                      {product.unit} · {formatCurrency(unitPrice)} each
                    </p>
                    <div className="flex items-center gap-3 mt-2">
                      <div className="inline-flex items-center border border-stone-300 rounded-lg bg-stone-50">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(product.id, quantity - 1)}
                          aria-label={`Decrease ${product.title}`}
                          className="w-8 h-8 flex items-center justify-center text-stone-700 hover:bg-stone-200 rounded-l-lg"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(product.id, quantity + 1)}
                          disabled={quantity >= product.stock}
                          aria-label={`Increase ${product.title}`}
                          className="w-8 h-8 flex items-center justify-center text-stone-700 hover:bg-stone-200 rounded-r-lg disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(product.id)}
                        aria-label={`Remove ${product.title}`}
                        className="text-xs text-red-600 hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-stone-900 tabular-nums">
                      {formatCurrency(lineTotal)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Coupon entry ONLY shown when admin-enabled active coupons exist */}
            {activeCoupons.length > 0 && (
              <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="coupon-input"
                    className="text-sm font-semibold text-stone-900 flex items-center gap-2"
                  >
                    <Tag className="w-4 h-4 text-orange-600" />
                    Apply Coupon
                  </label>
                  <span className="text-xs text-stone-500">
                    Available: {activeCoupons.map((c) => c.code).join(', ')}
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    id="coupon-input"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code (e.g. FRESH10)"
                    className="flex-1 h-10 px-3.5 rounded-xl border border-stone-300 text-sm uppercase focus:outline-none focus:border-emerald-700"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-4 h-10 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 whitespace-nowrap"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Strict Two-Field Address Checkout + Fixed COD */}
          <form
            onSubmit={handlePlaceOrder}
            className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 space-y-5"
            noValidate
          >
            <h2 className="text-lg font-bold text-stone-900">Delivery Contact & Address</h2>

            {userAddresses.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-stone-600">Saved Addresses</p>
                <div className="flex flex-wrap gap-2">
                  {userAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setHouseNumber(addr.houseNumber);
                        setVillage(addr.village);
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                        houseNumber === addr.houseNumber && village === addr.village
                          ? 'bg-emerald-50 border-emerald-700 text-emerald-900'
                          : 'bg-stone-50 border-stone-200 text-stone-700 hover:border-stone-400'
                      }`}
                    >
                      {addr.label}: {addr.houseNumber}, {addr.village}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Separate Order-Contact Fields */}
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="checkout-name"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Customer Name
                </label>
                <input
                  id="checkout-name"
                  name="customerName"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full name"
                  className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-emerald-700"
                />
                {formErrors.customerName && (
                  <p className="text-xs text-red-600 mt-1">{formErrors.customerName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Mobile Number
                </label>
                <input
                  id="checkout-phone"
                  name="customerPhone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-sm tabular-nums focus:outline-none focus:border-emerald-700"
                />
                {formErrors.customerPhone && (
                  <p className="text-xs text-red-600 mt-1">{formErrors.customerPhone}</p>
                )}
              </div>
            </div>

            {/* Strictly Two Address Fields: House Number & Village */}
            <div className="pt-2 border-t border-stone-100 space-y-3">
              <p className="text-xs font-semibold text-stone-700">
                Delivery Address (House Number & Village)
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="checkout-house"
                    className="block text-xs font-medium text-stone-600 mb-1"
                  >
                    House Number
                  </label>
                  <input
                    id="checkout-house"
                    name="houseNumber"
                    type="text"
                    required
                    value={houseNumber}
                    onChange={(e) => setHouseNumber(e.target.value)}
                    placeholder="e.g. H-14"
                    className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-emerald-700"
                  />
                  {formErrors.houseNumber && (
                    <p className="text-xs text-red-600 mt-1">{formErrors.houseNumber}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-village"
                    className="block text-xs font-medium text-stone-600 mb-1"
                  >
                    Village
                  </label>
                  <input
                    id="checkout-village"
                    name="village"
                    type="text"
                    required
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder="e.g. Rampur"
                    className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-emerald-700"
                  />
                  {formErrors.village && (
                    <p className="text-xs text-red-600 mt-1">{formErrors.village}</p>
                  )}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-stone-600 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={saveAddressForFuture}
                  onChange={(e) => setSaveAddressForFuture(e.target.checked)}
                  className="rounded border-stone-300 text-emerald-700 focus:ring-emerald-600"
                />
                Save House Number & Village for future orders
              </label>
            </div>

            {/* Order Totals */}
            <div className="pt-3 border-t border-stone-100 space-y-2 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>Items Subtotal</span>
                <span className="tabular-nums">{formatCurrency(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>Delivery Fee</span>
                <span className="tabular-nums">{formatCurrency(totals.deliveryFee)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Coupon Discount ({appliedCoupon?.code})</span>
                  <span className="tabular-nums">−{formatCurrency(totals.discount)}</span>
                </div>
              )}
              <div className="pt-2 border-t border-stone-200 flex justify-between text-base font-bold text-stone-900">
                <span>Payable Total</span>
                <span className="tabular-nums text-emerald-800">
                  {formatCurrency(totals.total)}
                </span>
              </div>
            </div>

            {/* Fixed COD-Only Notice (No online payment options anywhere) */}
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <Banknote className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold text-emerald-900">
                  Payment Method: Cash on Delivery (COD)
                </p>
                <p className="text-emerald-800/80 mt-0.5">
                  Pay {formatCurrency(totals.total)} in cash directly to your delivery driver.
                </p>
              </div>
            </div>

            {!currentUser ? (
              <div className="p-4 rounded-xl bg-orange-50 border border-orange-200 space-y-3">
                <p className="text-xs font-semibold text-orange-950">
                  {needsEmailVerification
                    ? 'Please verify your email address to place a Cash on Delivery order'
                    : 'Firebase Sign-In required to place a Cash on Delivery order'}
                </p>
                {needsEmailVerification ? (
                  <button
                    type="button"
                    onClick={() => navigate('login')}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors"
                  >
                    Verify Email to Continue
                  </button>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => void signInWithGoogle()}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors"
                    >
                      Sign in with Google
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('login')}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs font-semibold transition-colors"
                    >
                      Sign in with Email
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="submit"
                disabled={submitting || totals.subtotal < settings.minOrderAmount}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-stone-300 disabled:text-stone-600 text-white text-sm font-semibold transition-colors"
              >
                {submitting
                  ? 'Confirming COD Order...'
                  : totals.subtotal < settings.minOrderAmount
                    ? `Minimum order ${formatCurrency(settings.minOrderAmount)}`
                    : `Confirm Cash on Delivery Order · ${formatCurrency(totals.total)}`}
              </button>
            )}
          </form>
        </div>
      )}
    </main>
  );
};
