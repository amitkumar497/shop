import React from 'react';
import { LogOut, ShieldCheck, User } from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';
import { ADMIN_EMAIL } from '../data/seedData';

export const LoginView: React.FC = () => {
  const {
    authReady,
    firebaseUser,
    currentUser,
    navigate,
    signInWithGoogle,
    signOutUser,
  } = useFreshKart();

  const isAuthorizedAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email?.toLowerCase() === ADMIN_EMAIL &&
    currentUser?.role === 'super_admin';

  return (
    <main className="max-w-xl mx-auto px-4 sm:px-6 py-10 pb-24 md:pb-14">
      <div className="bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="space-y-1.5 border-b border-stone-100 pb-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="w-4 h-4" />
            Firebase Authentication
          </div>
          <h1 className="text-2xl font-bold text-stone-900">Sign In to FreshKart</h1>
          <p className="text-sm text-stone-600">
            Sign in securely with your Google account to manage your Cash on Delivery orders and
            saved delivery addresses.
          </p>
        </div>

        {!authReady ? (
          <div className="py-6 text-center text-sm text-stone-500">
            Checking Firebase authentication session...
          </div>
        ) : currentUser ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                {isAuthorizedAdmin ? (
                  <ShieldCheck className="w-5 h-5" />
                ) : (
                  <User className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-stone-900 truncate">
                  {currentUser.displayName}
                </p>
                <p className="text-xs text-emerald-900 capitalize">
                  {currentUser.role.replace('_', ' ')} · {currentUser.email || 'Verified account'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              {isAuthorizedAdmin && (
                <button
                  type="button"
                  onClick={() => navigate('admin')}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors"
                >
                  Open Admin Panel
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('account')}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-stone-300 text-stone-800 text-sm font-semibold hover:bg-stone-50 transition-colors"
              >
                My Account
              </button>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-semibold transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors"
            >
              Continue with Google
            </button>
            <p className="text-xs text-stone-500 text-center">
              All marketplace accounts, roles, stores, and COD orders are secured with Firebase
              Authentication &amp; Cloud Firestore.
            </p>
          </div>
        )}
      </div>
    </main>
  );
};
