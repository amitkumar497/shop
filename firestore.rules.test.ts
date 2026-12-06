import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

test('firestore.rules enforces global default deny catch-all at top', () => {
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules enforces verified email on isSignedIn and bootstrapped admin', () => {
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /amardeep989690@gmail\.com/);
});

test('firestore.rules restricts addresses to strictly houseNumber and village', () => {
  assert.match(
    rulesText,
    /data\.keys\(\)\.hasOnly\(\['userId', 'label', 'houseNumber', 'village', 'isDefault', 'createdAt', 'updatedAt'\]\)/
  );
  assert.doesNotMatch(rulesText, /pincode|landmark|district|street/);
});

test('firestore.rules enforces COD-only payment method on orders', () => {
  assert.match(rulesText, /data\.paymentMethod == 'COD'/);
  assert.match(rulesText, /incoming\(\)\.paymentMethod == 'COD'/);
});

test('firestore.rules enforces terminal state locking and action-based updates on orders', () => {
  assert.match(rulesText, /!\(existing\(\)\.status in \['delivered', 'cancelled', 'rejected'\]\)/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(\['status', 'updatedAt'\]\)/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(\['status', 'codCollectionStatus', 'updatedAt'\]\)/);
});

test('firestore.rules enforces server timestamps and covers all 12 blueprint collections', () => {
  const requiredMatches = [
    'match /admins/{userId}',
    'match /users/{userId}',
    'match /private/{docId}',
    'match /addresses/{addressId}',
    'match /stores/{storeId}',
    'match /categories/{categoryId}',
    'match /products/{productId}',
    'match /orders/{orderId}',
    'match /banners/{bannerId}',
    'match /announcements/{announcementId}',
    'match /coupons/{couponId}',
    'match /platformSettings/{settingId}',
  ];
  for (const m of requiredMatches) {
    assert.ok(rulesText.includes(m), `Missing rules block: ${m}`);
  }
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
});
