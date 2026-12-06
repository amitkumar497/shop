import type {
  Announcement,
  Banner,
  Category,
  Coupon,
  Order,
  PlatformSettings,
  Product,
  SavedAddress,
  StoreProfile,
  UserProfile,
} from '../types/freshkart';

export const IMG_HERO_PRODUCE = '/src/assets/images/hero_fresh_produce_1796524503800.jpg';
export const IMG_HERO_PANTRY = '/src/assets/images/hero_pantry_staples_1796524504395.jpg';
export const IMG_CAT_FRUITS_VEG = '/src/assets/images/cat_fruits_veg_1796524504648.jpg';
export const IMG_CAT_DAIRY_BAKERY = '/src/assets/images/cat_dairy_bakery_1796524505644.jpg';
export const IMG_CAT_GRAINS_SPICES = '/src/assets/images/cat_grains_spices_1796524505882.jpg';
export const IMG_CAT_BEV_SNACKS = '/src/assets/images/cat_beverages_snacks_1796524506079.jpg';

const NOW = '2026-12-05T10:00:00.000Z';

export const ADMIN_EMAIL = 'amardeep989690@gmail.com';
export const ADMIN_PHONE = '9350883147';

// All demo customers, shop users, and riders removed — real users authenticate via Firebase Auth.
export const SEED_USERS: UserProfile[] = [];

export const SEED_STORES: StoreProfile[] = [];

export const SEED_CATEGORIES: Category[] = [
  { id: 'cat_fruits', name: 'Fruits', slug: 'fruits', iconKey: 'apple', imageUrl: IMG_CAT_FRUITS_VEG, displayOrder: 1, active: true, createdAt: NOW, updatedAt: NOW },
  { id: 'cat_vegetables', name: 'Vegetables', slug: 'vegetables', iconKey: 'carrot', imageUrl: IMG_HERO_PRODUCE, displayOrder: 2, active: true, createdAt: NOW, updatedAt: NOW },
  { id: 'cat_dairy', name: 'Dairy', slug: 'dairy', iconKey: 'milk', imageUrl: IMG_CAT_DAIRY_BAKERY, displayOrder: 3, active: true, createdAt: NOW, updatedAt: NOW },
  { id: 'cat_bakery', name: 'Bakery', slug: 'bakery', iconKey: 'croissant', imageUrl: IMG_CAT_DAIRY_BAKERY, displayOrder: 4, active: true, createdAt: NOW, updatedAt: NOW },
  { id: 'cat_rice_atta', name: 'Rice & Atta', slug: 'rice-atta', iconKey: 'wheat', imageUrl: IMG_CAT_GRAINS_SPICES, displayOrder: 5, active: true, createdAt: NOW, updatedAt: NOW },
  { id: 'cat_pulses_dal', name: 'Pulses & Dal', slug: 'pulses-dal', iconKey: 'bean', imageUrl: IMG_HERO_PANTRY, displayOrder: 6, active: true, createdAt: NOW, updatedAt: NOW },
  { id: 'cat_cooking_oil', name: 'Cooking Oil', slug: 'cooking-oil', iconKey: 'droplet', imageUrl: IMG_HERO_PANTRY, displayOrder: 7, active: true, createdAt: NOW, updatedAt: NOW },
  { id: 'cat_spices', name: 'Spices', slug: 'spices', iconKey: 'flame', imageUrl: IMG_CAT_GRAINS_SPICES, displayOrder: 8, active: true, createdAt: NOW, updatedAt: NOW },
  { id: 'cat_snacks', name: 'Snacks', slug: 'snacks', iconKey: 'cookie', imageUrl: IMG_CAT_BEV_SNACKS, displayOrder: 9, active: true, createdAt: NOW, updatedAt: NOW },
  { id: 'cat_beverages', name: 'Beverages', slug: 'beverages', iconKey: 'cup-soda', imageUrl: IMG_CAT_BEV_SNACKS, displayOrder: 10, active: true, createdAt: NOW, updatedAt: NOW },
  { id: 'cat_household', name: 'Household essentials', slug: 'household-essentials', iconKey: 'sparkles', displayOrder: 11, active: true, createdAt: NOW, updatedAt: NOW },
];

export const SEED_PRODUCTS: Product[] = [];

export const SEED_BANNERS: Banner[] = [
  {
    id: 'ban_1',
    title: 'Morning Harvest, Delivered to Your Doorstep',
    subtitle: 'Farm-fresh vegetables, orchard fruits & daily dairy — pay Cash on Delivery.',
    ctaText: 'Shop Fresh Produce',
    ctaCategory: 'cat_vegetables',
    imageUrl: IMG_HERO_PRODUCE,
    displayOrder: 1,
    active: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'ban_2',
    title: 'Pure Village Pantry Staples & Cold-Pressed Oils',
    subtitle: 'Fresh village groceries delivered directly to your House Number & Village.',
    ctaText: 'Explore Groceries',
    ctaCategory: 'cat_rice_atta',
    imageUrl: IMG_HERO_PANTRY,
    displayOrder: 2,
    active: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

export const SEED_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann_1',
    message: 'Cash on Delivery (COD) available — pay only when your groceries arrive.',
    active: true,
    displayOrder: 1,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

export const SEED_COUPONS: Coupon[] = [];

export const SEED_ADDRESSES: SavedAddress[] = [];

export const SEED_ORDERS: Order[] = [];

export const SEED_SETTINGS: PlatformSettings = {
  brandName: 'FreshKart',
  supportEmail: 'amardeep989690@gmail.com',
  supportPhone: '+91 9350883147',
  deliveryFee: 20,
  minOrderAmount: 99,
  deliveryInfo: 'Delivering across nearby villages with simple House Number & Village addressing. Cash on Delivery only.',
  aboutText: 'FreshKart connects local village stores and delivery partners directly to your doorstep with simple two-field addressing and Cash on Delivery.',
  policiesText: 'All orders are Cash on Delivery (COD). Customers may request cancellation before store fulfilment starts.',
  updatedAt: NOW,
};
