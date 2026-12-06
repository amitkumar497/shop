import React, { useState } from 'react';
import { HelpCircle, Mail, Phone, ShieldCheck, Store, Truck } from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';
import { ADMIN_EMAIL } from '../data/seedData';
import { formatCurrency } from '../utils/commerce';

export const FooterBar: React.FC = () => {
  const {
    activeView,
    navigate,
    firebaseUser,
    currentUser,
    settings,
  } = useFreshKart();

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const isStorefront =
    activeView === 'home' || activeView === 'categories' || activeView === 'wishlist';

  const isAuthorizedAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email?.toLowerCase() === ADMIN_EMAIL &&
    currentUser?.role === 'super_admin';

  return (
    <footer className="bg-white border-t border-stone-200 pt-8 pb-20 md:pb-8">
      {isStorefront && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-8 pb-8">
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-emerald-800">{settings.brandName}</h3>
            <p className="text-xs text-stone-600 leading-relaxed">{settings.aboutText}</p>
            <div className="space-y-1 text-xs text-stone-700 pt-1">
              <p className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-emerald-700" />
                <span>{settings.supportPhone}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-emerald-700" />
                <span>{settings.supportEmail}</span>
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold text-stone-900">Delivery &amp; Policies</h4>
            <p className="text-xs text-stone-600 leading-relaxed">{settings.deliveryInfo}</p>
            <p className="text-xs text-stone-500 leading-relaxed">{settings.policiesText}</p>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-emerald-700" />
              Quick FAQs
            </h4>
            <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl bg-stone-50/50">
              {[
                {
                  q: 'How do I pay for my grocery order?',
                  a: 'FreshKart operates exclusively on Cash on Delivery (COD). Pay the driver in cash when your order arrives.',
                },
                {
                  q: 'What address details are required?',
                  a: 'Only your House Number and Village are needed, along with your name and mobile number for delivery contact.',
                },
                {
                  q: 'Can I cancel my order?',
                  a: 'Yes, you can request cancellation from Order History before the seller starts preparing your order.',
                },
              ].map((faq, idx) => (
                <div key={faq.q} className="p-3">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full text-left text-xs font-semibold text-stone-900 flex items-center justify-between gap-2"
                  >
                    <span>{faq.q}</span>
                    <span className="text-stone-400">{openFaq === idx ? '−' : '+'}</span>
                  </button>
                  {openFaq === idx && (
                    <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">{faq.a}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Very bottom bar ("niche bilkul niche"): copyright + Shop Panel + Driver Panel (+ hidden Admin Panel only for authorized Super Admin) */}
      <div
        className={`max-w-7xl mx-auto px-4 sm:px-6 ${
          isStorefront ? 'pt-5 border-t border-stone-100' : ''
        } flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-stone-500`}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>© 2026 {settings.brandName}. Cash on Delivery Grocery Marketplace.</span>
          <span>
            Min order {formatCurrency(settings.minOrderAmount)} · Delivery fee{' '}
            {formatCurrency(settings.deliveryFee)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('seller')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
              activeView === 'seller'
                ? 'bg-emerald-700 border-emerald-700 text-white'
                : 'bg-stone-50 border-stone-200 text-stone-700 hover:border-emerald-500 hover:text-emerald-800'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            Shop Panel
          </button>

          <button
            type="button"
            onClick={() => navigate('driver')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
              activeView === 'driver'
                ? 'bg-emerald-700 border-emerald-700 text-white'
                : 'bg-stone-50 border-stone-200 text-stone-700 hover:border-emerald-500 hover:text-emerald-800'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            Driver Panel
          </button>

          {isAuthorizedAdmin && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                activeView === 'admin'
                  ? 'bg-orange-600 border-orange-600 text-white'
                  : 'bg-orange-50 border-orange-200 text-orange-800 hover:bg-orange-100'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin Panel
            </button>
          )}
        </div>
      </div>
    </footer>
  );
};
