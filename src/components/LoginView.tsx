import React, { useState } from 'react';
import {
  AlertCircle,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';
import { ADMIN_EMAIL } from '../data/seedData';

export const LoginView: React.FC = () => {
  const {
    authReady,
    authBusy,
    authError,
    clearAuthError,
    needsEmailVerification,
    firebaseUser,
    currentUser,
    navigate,
    signInWithGoogle,
    signUpWithEmail,
    signInWithEmail,
    resendVerificationEmail,
    refreshVerificationStatus,
    sendPasswordReset,
    signOutUser,
    showToast,
  } = useFreshKart();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const isAuthorizedAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email?.toLowerCase() === ADMIN_EMAIL &&
    currentUser?.role === 'super_admin';

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    if (!email.trim()) {
      showToast('Please enter your email address.', 'error');
      return;
    }
    if (password.length < 6) {
      showToast('Password must be at least 6 characters.', 'error');
      return;
    }
    if (mode === 'signup') {
      if (displayName.trim().length < 2) {
        showToast('Please enter your full name.', 'error');
        return;
      }
      await signUpWithEmail({ displayName, email, password });
    } else {
      await signInWithEmail({ email, password });
    }
  };

  const handleForgotPassword = async () => {
    clearAuthError();
    if (!email.trim()) {
      showToast('Enter your email address above first to reset your password.', 'info');
      return;
    }
    await sendPasswordReset(email);
  };

  return (
    <main className="max-w-xl mx-auto px-4 sm:px-6 py-10 pb-24 md:pb-14">
      <div className="bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="space-y-1.5 border-b border-stone-100 pb-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="w-4 h-4" />
            Firebase Authentication
          </div>
          <h1 className="text-2xl font-bold text-stone-900">
            {mode === 'signup' && !currentUser && !needsEmailVerification
              ? 'Create FreshKart Account'
              : 'Sign In to FreshKart'}
          </h1>
          <p className="text-sm text-stone-600">
            Sign in with Google or your email &amp; password to manage your Cash on Delivery orders
            and saved delivery addresses.
          </p>
        </div>

        {authError && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        {!authReady ? (
          <div className="py-6 text-center text-sm text-stone-500">
            Checking Firebase authentication session...
          </div>
        ) : firebaseUser && needsEmailVerification ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 flex items-start gap-3">
              <MailCheck className="w-5 h-5 text-orange-700 shrink-0 mt-0.5" />
              <div className="text-xs text-orange-950 space-y-1">
                <p className="font-bold text-sm">Verify your email address</p>
                <p>
                  We sent a verification link to <strong>{firebaseUser.email}</strong>. Click the
                  link in your inbox (or spam folder), then tap Continue below.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void refreshVerificationStatus()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                I&apos;ve Verified — Continue
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void resendVerificationEmail()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-stone-300 text-stone-800 text-xs font-semibold hover:bg-stone-50 disabled:opacity-60 transition-colors"
              >
                Resend Email
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signOutUser()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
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
          <div className="space-y-5">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void signInWithGoogle()}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {authBusy ? 'Signing in...' : 'Continue with Google'}
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-stone-200" />
              <span className="shrink mx-3 text-xs text-stone-400">or use email &amp; password</span>
              <div className="flex-grow border-t border-stone-200" />
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-stone-100">
              <button
                type="button"
                onClick={() => {
                  clearAuthError();
                  setMode('signin');
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'signin'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAuthError();
                  setMode('signup');
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'signup'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3" noValidate>
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-medium text-stone-600 mb-1"
                  >
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-emerald-700"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-stone-600 mb-1"
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-stone-600"
                  >
                    Password
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void handleForgotPassword()}
                      className="text-xs font-medium text-emerald-700 hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-emerald-700"
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                {authBusy
                  ? 'Please wait...'
                  : mode === 'signup'
                    ? 'Create Account with Email'
                    : 'Sign In with Email'}
              </button>
            </form>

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
