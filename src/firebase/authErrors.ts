export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

export interface FirebaseEnvLike {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_DATABASE_ID?: string;
}

function cleanEnvValue(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function resolveFirebaseConfig(
  env: FirebaseEnvLike,
  fallback: Partial<FirebaseClientConfig>
): FirebaseClientConfig {
  const apiKey = cleanEnvValue(env.VITE_FIREBASE_API_KEY) || cleanEnvValue(fallback.apiKey);
  const authDomain =
    cleanEnvValue(env.VITE_FIREBASE_AUTH_DOMAIN) || cleanEnvValue(fallback.authDomain);
  const projectId =
    cleanEnvValue(env.VITE_FIREBASE_PROJECT_ID) || cleanEnvValue(fallback.projectId);
  const storageBucket =
    cleanEnvValue(env.VITE_FIREBASE_STORAGE_BUCKET) || cleanEnvValue(fallback.storageBucket);
  const messagingSenderId =
    cleanEnvValue(env.VITE_FIREBASE_MESSAGING_SENDER_ID) ||
    cleanEnvValue(fallback.messagingSenderId);
  const appId = cleanEnvValue(env.VITE_FIREBASE_APP_ID) || cleanEnvValue(fallback.appId);
  const firestoreDatabaseId =
    cleanEnvValue(env.VITE_FIREBASE_DATABASE_ID) ||
    cleanEnvValue(fallback.firestoreDatabaseId);

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
    ...(firestoreDatabaseId ? { firestoreDatabaseId } : {}),
  };
}

export function extractFirebaseAuthCode(error: unknown): string | null {
  if (error && typeof error === 'object' && 'code' in error) {
    const rawCode = (error as { code?: unknown }).code;
    if (typeof rawCode === 'string' && rawCode.trim()) {
      return rawCode.trim();
    }
  }
  if (error instanceof Error) {
    const match = error.message.match(/\((auth\/[a-z0-9-]+)\)/i);
    if (match?.[1]) return match[1].toLowerCase();
  }
  return null;
}

export interface FormattedAuthError {
  code: string | null;
  message: string;
  isUnauthorizedDomain: boolean;
  isPopupBlocked: boolean;
}

export function formatFirebaseAuthError(
  error: unknown,
  currentHostname?: string
): FormattedAuthError {
  const code = extractFirebaseAuthCode(error);
  const hostLabel = currentHostname && currentHostname.trim() ? currentHostname.trim() : 'this domain';

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        isUnauthorizedDomain: true,
        isPopupBlocked: false,
        message: `Domain "${hostLabel}" is not authorized for Firebase Authentication. Add "${hostLabel}" in Firebase Console -> Authentication -> Settings -> Authorized domains.`,
      };
    case 'auth/popup-blocked':
      return {
        code,
        isUnauthorizedDomain: false,
        isPopupBlocked: true,
        message:
          'Sign-in popup was blocked by your browser. Please allow popups for this site or try again.',
      };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code,
        isUnauthorizedDomain: false,
        isPopupBlocked: false,
        message: 'Sign-in was cancelled before completion. Please try again.',
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        isUnauthorizedDomain: false,
        isPopupBlocked: false,
        message:
          'This sign-in method is not enabled yet. Enable it in Firebase Console -> Authentication -> Sign-in method.',
      };
    case 'auth/email-already-in-use':
      return {
        code,
        isUnauthorizedDomain: false,
        isPopupBlocked: false,
        message: 'An account with this email already exists. Please sign in instead.',
      };
    case 'auth/invalid-email':
      return {
        code,
        isUnauthorizedDomain: false,
        isPopupBlocked: false,
        message: 'Please enter a valid email address.',
      };
    case 'auth/weak-password':
      return {
        code,
        isUnauthorizedDomain: false,
        isPopupBlocked: false,
        message: 'Password is too weak. Use at least 6 characters.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        isUnauthorizedDomain: false,
        isPopupBlocked: false,
        message: 'Incorrect email or password. Please check your credentials and try again.',
      };
    case 'auth/user-disabled':
      return {
        code,
        isUnauthorizedDomain: false,
        isPopupBlocked: false,
        message: 'This account has been disabled. Contact support for assistance.',
      };
    case 'auth/too-many-requests':
      return {
        code,
        isUnauthorizedDomain: false,
        isPopupBlocked: false,
        message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        isUnauthorizedDomain: false,
        isPopupBlocked: false,
        message: 'Network error while contacting Firebase Authentication. Check your connection and retry.',
      };
    default: {
      const fallbackMsg =
        error instanceof Error && error.message
          ? error.message
          : 'Authentication failed. Please try again.';
      return {
        code,
        isUnauthorizedDomain: false,
        isPopupBlocked: false,
        message: fallbackMsg,
      };
    }
  }
}

export function shouldUseAuthRedirectFallback(
  code: string | null,
  isInIframe: boolean,
  userAgent: string
): boolean {
  if (isInIframe) return false;
  if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
    return true;
  }
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
  return isMobile && code === 'auth/popup-closed-by-user';
}
