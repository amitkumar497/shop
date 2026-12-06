import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractFirebaseAuthCode,
  formatFirebaseAuthError,
  resolveFirebaseConfig,
  shouldUseAuthRedirectFallback,
} from './authErrors';

test('resolveFirebaseConfig prefers VITE_FIREBASE_* env overrides and falls back cleanly', () => {
  const fallback = {
    apiKey: 'fallback-key',
    authDomain: 'fallback.firebaseapp.com',
    projectId: 'fallback-proj',
    storageBucket: 'fallback.firebasestorage.app',
    messagingSenderId: '123',
    appId: '1:123:web:abc',
    firestoreDatabaseId: 'db-id',
  };

  const withFallback = resolveFirebaseConfig({}, fallback);
  assert.deepEqual(withFallback, fallback);

  const overridden = resolveFirebaseConfig(
    {
      VITE_FIREBASE_API_KEY: ' vercel-key ',
      VITE_FIREBASE_AUTH_DOMAIN: 'vercel-app.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'vercel-proj',
    },
    fallback
  );
  assert.equal(overridden.apiKey, 'vercel-key');
  assert.equal(overridden.authDomain, 'vercel-app.firebaseapp.com');
  assert.equal(overridden.projectId, 'vercel-proj');
  assert.equal(overridden.firestoreDatabaseId, 'db-id');
});

test('extractFirebaseAuthCode reads code property or Firebase message suffix', () => {
  assert.equal(extractFirebaseAuthCode({ code: 'auth/unauthorized-domain' }), 'auth/unauthorized-domain');
  assert.equal(
    extractFirebaseAuthCode(new Error('Firebase: Error (auth/invalid-credential).')),
    'auth/invalid-credential'
  );
  assert.equal(extractFirebaseAuthCode(new Error('Generic error')), null);
});

test('formatFirebaseAuthError gives actionable guidance for unauthorized domain and credential errors', () => {
  const unauth = formatFirebaseAuthError(
    { code: 'auth/unauthorized-domain' },
    'local-ambulance-haryana.vercel.app'
  );
  assert.equal(unauth.isUnauthorizedDomain, true);
  assert.match(unauth.message, /local-ambulance-haryana\.vercel\.app/);
  assert.match(unauth.message, /Authorized domains/);

  const weak = formatFirebaseAuthError({ code: 'auth/weak-password' });
  assert.equal(weak.isUnauthorizedDomain, false);
  assert.match(weak.message, /at least 6 characters/i);

  const disabledMethod = formatFirebaseAuthError({ code: 'auth/operation-not-allowed' });
  assert.match(disabledMethod.message, /Sign-in method/i);
});

test('shouldUseAuthRedirectFallback only redirects outside iframes on popup blocks or mobile browsers', () => {
  assert.equal(shouldUseAuthRedirectFallback('auth/popup-blocked', true, 'Mozilla/5.0 Android'), false);
  assert.equal(shouldUseAuthRedirectFallback('auth/popup-blocked', false, 'Mozilla/5.0 Chrome'), true);
  assert.equal(shouldUseAuthRedirectFallback('auth/popup-closed-by-user', false, 'Mozilla/5.0 iPhone'), true);
  assert.equal(shouldUseAuthRedirectFallback('auth/popup-closed-by-user', false, 'Mozilla/5.0 Macintosh'), false);
});
