import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Heart, Minus, Plus } from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';
import type { Product } from '../types/freshkart';
import { formatCurrency, getDiscountPercent, getEffectivePrice } from '../utils/commerce';
import { ProductArtwork } from './ProductArtwork';

interface ProductCardProps {
  product: Product;
  onOpenDetail: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onOpenDetail }) => {
  const { cart, wishlist, addToCart, updateCartQuantity, toggleWishlist, markProductViewed } =
    useFreshKart();
  const shouldReduceMotion = useReducedMotion();

  const cartItem = cart.find((c) => c.productId === product.id);
  const qtyInCart = cartItem?.quantity ?? 0;
  const isWishlisted = wishlist.includes(product.id);
  const effectivePrice = getEffectivePrice(product);
  const discountPct = getDiscountPercent(product);
  const isOutOfStock = !product.available || product.stock <= 0;
  const isLowStock = !isOutOfStock && product.stock <= 5;

  const handleOpen = () => {
    markProductViewed(product.id);
    onOpenDetail(product);
  };

  return (
    <motion.article
      whileHover={
        shouldReduceMotion
          ? undefined
          : { y: -3, scale: 1.01, rotateX: 0.8, rotateY: -0.8 }
      }
      whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      style={{ transformPerspective: 900 }}
      className="group bg-white border border-stone-200/80 rounded-2xl overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md"
    >
      <div>
        <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden">
          <button
            type="button"
            onClick={handleOpen}
            className="w-full h-full block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            aria-label={`View details for ${product.title}`}
          >
            <ProductArtwork
              src={product.imageUrl}
              alt={product.title}
              categoryName={product.categoryName}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </button>

          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={
              isWishlisted
                ? `Remove ${product.title} from wishlist`
                : `Add ${product.title} to wishlist`
            }
            aria-pressed={isWishlisted}
            className="absolute top-2.5 right-2.5 min-w-[40px] min-h-[40px] rounded-full bg-white/95 backdrop-blur-sm border border-stone-200/80 flex items-center justify-center text-stone-600 hover:text-orange-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <Heart
              className={`w-4 h-4 ${isWishlisted ? 'fill-orange-600 text-orange-600' : ''}`}
            />
          </button>

          {discountPct > 0 && (
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-orange-600 text-white text-[11px] font-semibold tracking-tight tabular-nums">
              {discountPct}% off
            </span>
          )}
        </div>

        <div className="p-4 pb-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
            <span className="truncate">{product.categoryName}</span>
            <span className="shrink-0 font-mono text-[11px]">{product.unit}</span>
          </div>

          <button
            type="button"
            onClick={handleOpen}
            className="text-left block w-full focus-visible:outline-none focus-visible:underline"
          >
            <h3 className="text-[15px] font-semibold text-stone-900 leading-snug line-clamp-2 min-h-[2.6rem]">
              {product.title}
            </h3>
          </button>

          <p className="text-xs font-medium">
            {isOutOfStock ? (
              <span className="text-red-700">Out of stock</span>
            ) : isLowStock ? (
              <span className="text-orange-700 tabular-nums">Only {product.stock} left</span>
            ) : (
              <span className="text-emerald-700">In stock</span>
            )}
          </p>
        </div>
      </div>

      <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-1.5 tabular-nums">
          <span className="text-base font-bold text-stone-900">
            {formatCurrency(effectivePrice)}
          </span>
          {discountPct > 0 && (
            <span className="text-xs text-stone-400 line-through">
              {formatCurrency(product.price)}
            </span>
          )}
        </div>

        {qtyInCart > 0 ? (
          <div className="flex items-center border border-emerald-700 rounded-xl overflow-hidden bg-emerald-50">
            <button
              type="button"
              onClick={() => updateCartQuantity(product.id, qtyInCart - 1)}
              aria-label={`Decrease quantity of ${product.title}`}
              className="min-w-[36px] min-h-[38px] flex items-center justify-center text-emerald-800 hover:bg-emerald-100 transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-xs font-semibold text-emerald-900 tabular-nums min-w-[24px] text-center">
              {qtyInCart}
            </span>
            <button
              type="button"
              onClick={() => updateCartQuantity(product.id, qtyInCart + 1)}
              disabled={qtyInCart >= product.stock}
              aria-label={`Increase quantity of ${product.title}`}
              className="min-w-[36px] min-h-[38px] flex items-center justify-center text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => addToCart(product.id, 1)}
            aria-label={`Add ${product.title} to cart`}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:bg-stone-200 disabled:text-stone-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            {isOutOfStock ? 'Unavailable' : 'Add to Cart'}
          </button>
        )}
      </div>
    </motion.article>
  );
};
