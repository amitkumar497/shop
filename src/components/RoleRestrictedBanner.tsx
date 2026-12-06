import React from 'react';
import { Lock } from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';

interface RoleRestrictedBannerProps {
  requiredRoleLabel: string;
}

export const RoleRestrictedBanner: React.FC<RoleRestrictedBannerProps> = ({
  requiredRoleLabel,
}) => {
  const { authReady, currentUser, navigate } = useFreshKart();

  if (!authReady) {
    return (
      <main className="max-w-xl mx-auto px-4 py-14 text-center text-sm text-stone-600">
        Verifying your Firebase Authentication session...
      </main>
    );
  }

  return (
    <main className="max-w-xl mx-auto px-4 py-14">
      <div className="bg-white border border-red-200 rounded-3xl p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-stone-900">Access Restricted</h1>
        <p className="text-sm text-stone-600">
          This workspace requires <strong>{requiredRoleLabel}</strong> permissions. Your current
          session is signed in as{' '}
          <strong>
            {currentUser ? `${currentUser.displayName} (${currentUser.role.replace('_', ' ')})` : 'Guest'}
          </strong>
          .
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            Back to Storefront
          </button>
          <button
            type="button"
            onClick={() => navigate('login')}
            className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
          >
            Sign In with Authorized Role
          </button>
        </div>
      </div>
    </main>
  );
};
