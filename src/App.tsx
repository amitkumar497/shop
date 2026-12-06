import React from 'react';
import { MotionConfig } from 'motion/react';
import { FreshKartProvider, useFreshKart } from './context/FreshKartContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeaderNav } from './components/HeaderNav';
import { StorefrontView } from './components/StorefrontView';
import { CartCheckoutView } from './components/CartCheckoutView';
import { CustomerAccountView } from './components/CustomerAccountView';
import { LoginView } from './components/LoginView';
import { SellerPanelView } from './components/SellerPanelView';
import { DriverPanelView } from './components/DriverPanelView';
import { AdminPanelView } from './components/AdminPanelView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { FooterBar } from './components/FooterBar';

const FreshKartShell: React.FC = () => {
  const { activeView, selectedProduct, setSelectedProduct, toastMessage } = useFreshKart();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFBF9] text-[#142218]">
      <HeaderNav />

      <div className="flex-1">
        {(activeView === 'home' || activeView === 'categories' || activeView === 'wishlist') && (
          <StorefrontView />
        )}
        {activeView === 'cart' && <CartCheckoutView />}
        {activeView === 'account' && <CustomerAccountView />}
        {activeView === 'login' && <LoginView />}
        {activeView === 'seller' && <SellerPanelView />}
        {activeView === 'driver' && <DriverPanelView />}
        {activeView === 'admin' && <AdminPanelView />}
      </div>

      <FooterBar />

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-16 md:bottom-6 right-4 z-50 max-w-sm px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold ${
            toastMessage.tone === 'error'
              ? 'bg-red-900 border-red-800 text-white'
              : toastMessage.tone === 'info'
                ? 'bg-stone-900 border-stone-800 text-white'
                : 'bg-emerald-800 border-emerald-700 text-white'
          }`}
        >
          {toastMessage.text}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <FreshKartProvider>
          <FreshKartShell />
        </FreshKartProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
