import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Heart, Minus, Plus, Store, X } from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';
import type { Product } from '../types/freshkart';
import { formatCurrency, getDiscountPercent, getEffectivePrice } from '../utils/commerce';
import { ProductArtwork } from './ProductArtwork';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({ product, onClose }) => {
  const { stores, cart, wishlist, addToCart, updateCartQuantity, toggleWishlist } = useFreshKart();
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    setActiveImgIdx(0);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  if (!product) return null;

  const gallery =
    product.galleryUrls && product.galleryUrls.length > 0
      ? product.galleryUrls
      : product.imageUrl
        ? [product.imageUrl]
        : [];
  const store = stores.find((s) => s.id === product.storeId);
  const cartItem = cart.find((c) => c.productId === product.id);
  const qty = cartItem?.quantity ?? 0;
  const isWishlisted = wishlist.includes(product.id);
  const effectivePrice = getEffectivePrice(product);
  const discountPct = getDiscountPercent(product);
  const isOutOfStock = !product.available || product.stock <= 0;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdp-title"
      >
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white w-full max-w-3xl rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl border border-stone-200 max-h-[90vh] overflow-y-auto"
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 sticky top-0 bg-white/95 backdrop-blur-sm z-10">
            <span className="text-xs font-medium text-stone-500">
              {product.categoryName} · {product.unit}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 hover:text-stone-900"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-5 sm:p-6">
            <div className="space-y-3">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-stone-100 border border-stone-200/60">
                <ProductArtwork
                  src={gallery[activeImgIdx] || product.imageUrl}
                  alt={product.title}
                  categoryName={product.categoryName}
                  className="w-full h-full object-cover"
                />
              </div>
              {gallery.length > 1 && (
                <div className="flex items-center gap-2">
                  {gallery.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setActiveImgIdx(idx)}
                      aria-label={`View product image ${idx + 1}`}
                      className={`w-16 h-12 rounded-lg overflow-hidden border-2 transition-colors ${
                        activeImgIdx === idx ? 'border-emerald-700' : 'border-stone-200'
                      }`}
                    >
                      <ProductArtwork src={url} alt={`${product.title} thumbnail ${idx + 1}`} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <h2 id="pdp-title" className="text-2xl font-bold text-stone-900 leading-tight">
                    {product.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                    className="min-w-[40px] min-h-[40px] rounded-full border border-stone-200 flex items-center justify-center text-stone-600 hover:text-orange-600 shrink-0"
                  >
                    <Heart
                      className={`w-4 h-4 ${isWishlisted ? 'fill-orange-600 text-orange-600' : ''}`}
                    />
                  </button>
                </div>

                <div className="flex items-baseline gap-2.5 tabular-nums">
                  <span className="text-2xl font-bold text-stone-900">
                    {formatCurrency(effectivePrice)}
                  </span>
                  {discountPct > 0 && (
                    <>
                      <span className="text-sm text-stone-400 line-through">
                        {formatCurrency(product.price)}
                      </span>
                      <span className="text-xs font-semibold text-orange-700">
                        Save {discountPct}%
                      </span>
                    </>
                  )}
                </div>

                <p className="text-sm text-stone-600 leading-relaxed">{product.description}</p>

                <div className="pt-2 border-t border-stone-100 space-y-2 text-xs text-stone-600">
                  <div className="flex items-center gap-2">
                    <Store className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      Sold by <strong className="text-stone-900">{store?.name ?? 'Local Store'}</strong>
                    </span>
                  </div>
                  <div>
                    Availability:{' '}
                    {isOutOfStock ? (
                      <span className="font-semibold text-red-700">Out of stock</span>
                    ) : (
                      <span className="font-semibold text-emerald-700 tabular-nums">
                        {product.stock} units ready for Cash on Delivery
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-stone-100 flex items-center gap-3">
                {qty > 0 ? (
                  <div className="flex items-center justify-between w-full bg-emerald-50 border border-emerald-700 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(product.id, qty - 1)}
                      aria-label="Decrease quantity"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-emerald-800 rounded-lg hover:bg-emerald-100"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="text-sm font-semibold text-emerald-900 tabular-nums">
                      {qty} in cart
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(product.id, qty + 1)}
                      disabled={qty >= product.stock}
                      aria-label="Increase quantity"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-emerald-800 rounded-lg hover:bg-emerald-100 disabled:opacity-40"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => addToCart(product.id, 1)}
                    className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:bg-stone-200 disabled:text-stone-500 transition-colors"
                  >
                    {isOutOfStock ? 'Out of Stock' : `Add to Cart · ${formatCurrency(effectivePrice)}`}
                  </button>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
