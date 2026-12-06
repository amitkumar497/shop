import React, { useState } from 'react';
import { Leaf, Milk, ShoppingBag, Sparkles, Utensils } from 'lucide-react';

interface ProductArtworkProps {
  src?: string;
  alt: string;
  categoryName?: string;
  className?: string;
}

export const ProductArtwork: React.FC<ProductArtworkProps> = ({
  src,
  alt,
  categoryName = 'Groceries',
  className = 'w-full h-full object-cover',
}) => {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  const lower = categoryName.toLowerCase();
  let Icon = ShoppingBag;
  let bgClass = 'from-emerald-50 to-stone-100 text-emerald-700';

  if (lower.includes('fruit') || lower.includes('veg')) {
    Icon = Leaf;
    bgClass = 'from-emerald-50 to-lime-50 text-emerald-700';
  } else if (lower.includes('dairy') || lower.includes('bakery')) {
    Icon = Milk;
    bgClass = 'from-amber-50 to-stone-100 text-amber-700';
  } else if (lower.includes('rice') || lower.includes('pulses') || lower.includes('spice') || lower.includes('oil')) {
    Icon = Utensils;
    bgClass = 'from-orange-50 to-amber-50 text-orange-700';
  } else if (lower.includes('household')) {
    Icon = Sparkles;
    bgClass = 'from-teal-50 to-stone-100 text-teal-700';
  }

  return (
    <div
      className={`w-full h-full bg-gradient-to-br ${bgClass} flex flex-col items-center justify-center p-4 text-center select-none`}
      role="img"
      aria-label={alt}
    >
      <Icon className="w-8 h-8 mb-2 opacity-80" strokeWidth={1.6} />
      <span className="text-xs font-medium text-stone-700 line-clamp-2 max-w-[14ch]">{alt}</span>
    </div>
  );
};
