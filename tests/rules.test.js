// Tests for firestore.rules. Run with: npm run test:rules
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment, assertSucceeds, assertFails,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'my-money09',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  // Mom already has data.
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'users/mom/categories/c1'), { name: 'Food', order: 1 });
    await setDoc(doc(ctx.firestore(), 'users/mom/transactions/t1'), { kind: 'pay', amt: 50, cat: 'c1', date: '2026-12-17' });
  });
});

const ahmed = () => env.authenticatedContext('ahmed').firestore();
const mom = () => env.authenticatedContext('mom').firestore();
const nobody = () => env.unauthenticatedContext().firestore();

for (const col of ['categories', 'transactions', 'bills']) {
  test(`owner can create, read, change and delete own ${col}`, async () => {
    const ref = doc(ahmed(), `users/ahmed/${col}/x1`);
    await assertSucceeds(setDoc(ref, { name: 'A', amt: 1 }));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(setDoc(ref, { name: 'B', amt: 2 }));
    await assertSucceeds(getDocs(collection(ahmed(), `users/ahmed/${col}`)));
    await assertSucceeds(deleteDoc(ref));
  });
}

test('another signed-in person cannot read someone else\'s data', async () => {
  await assertFails(getDoc(doc(ahmed(), 'users/mom/categories/c1')));
  await assertFails(getDocs(collection(ahmed(), 'users/mom/transactions')));
});

test('another signed-in person cannot write or delete someone else\'s data', async () => {
  await assertFails(setDoc(doc(ahmed(), 'users/mom/transactions/t2'), { kind: 'pay', amt: 1 }));
  await assertFails(setDoc(doc(ahmed(), 'users/mom/categories/c1'), { name: 'Hacked' }));
  await assertFails(deleteDoc(doc(ahmed(), 'users/mom/transactions/t1')));
});

test('owner still sees own data (sanity check for the test above)', async () => {
  await assertSucceeds(getDoc(doc(mom(), 'users/mom/categories/c1')));
});

test('signed-out visitors can do nothing', async () => {
  await assertFails(getDoc(doc(nobody(), 'users/mom/categories/c1')));
  await assertFails(getDocs(collection(nobody(), 'users/mom/transactions')));
  await assertFails(setDoc(doc(nobody(), 'users/mom/bills/b1'), { name: 'X' }));
});

test('nobody can list all users or write outside their own folder', async () => {
  await assertFails(getDocs(collection(ahmed(), 'users')));
  await assertFails(setDoc(doc(ahmed(), 'users/ahmed'), { x: 1 }));
  await assertFails(setDoc(doc(ahmed(), 'users/ahmed/secrets/s1'), { x: 1 }));
  await assertFails(setDoc(doc(ahmed(), 'other/thing'), { x: 1 }));
  await assertFails(getDocs(collection(ahmed(), 'other')));
});

// ---------- automatic bank SMS: users/{uid}/inbox ----------
const KEY = 'k'.repeat(20) + 'secretsecretsecret';
async function withKey() {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'users/mom/settings/capture'), { key: KEY });
  });
}
const msg = (extra = {}) => ({ text: 'Your card was charged EGP 50 at SHOP', key: KEY, ...extra });

test('new collections (merchants, settings, inbox) work for the owner only', async () => {
  for (const col of ['merchants', 'settings', 'inbox']) {
    await assertSucceeds(setDoc(doc(mom(), `users/mom/${col}/x`), { a: 1 }));
    await assertSucceeds(getDoc(doc(mom(), `users/mom/${col}/x`)));
    await assertFails(getDoc(doc(ahmed(), `users/mom/${col}/x`)));
    await assertFails(setDoc(doc(ahmed(), `users/mom/${col}/y`), { a: 1 }));
  }
});

test('the phone (not signed in) can add a message with the right key', async () => {
  await withKey();
  await assertSucceeds(setDoc(doc(nobody(), 'users/mom/inbox/m1'), msg()));
});

test('a message with a wrong or missing key is refused', async () => {
  await withKey();
  await assertFails(setDoc(doc(nobody(), 'users/mom/inbox/m2'), msg({ key: 'x'.repeat(40) })));
  await assertFails(setDoc(doc(nobody(), 'users/mom/inbox/m3'), { text: 'hi' }));
  await assertFails(setDoc(doc(ahmed(), 'users/mom/inbox/m4'), msg({ key: 'x'.repeat(40) })));
});

test('nothing can be added before the feature is turned on', async () => {
  await assertFails(setDoc(doc(nobody(), 'users/mom/inbox/m5'), msg()));
});

test('even with the key: no reading, changing, deleting or extra fields', async () => {
  await withKey();
  await assertSucceeds(setDoc(doc(nobody(), 'users/mom/inbox/m6'), msg()));
  await assertFails(getDoc(doc(nobody(), 'users/mom/inbox/m6')));
  await assertFails(getDocs(collection(nobody(), 'users/mom/inbox')));
  await assertFails(setDoc(doc(nobody(), 'users/mom/inbox/m6'), msg({ text: 'changed' })));
  await assertFails(deleteDoc(doc(nobody(), 'users/mom/inbox/m6')));
  await assertFails(setDoc(doc(nobody(), 'users/mom/inbox/m7'), msg({ extra: 'x' })));
  await assertFails(setDoc(doc(nobody(), 'users/mom/inbox/m8'), msg({ text: 'x'.repeat(1001) })));
  await assertFails(getDoc(doc(nobody(), 'users/mom/settings/capture')));
  await assertFails(setDoc(doc(nobody(), 'users/mom/transactions/t9'), { kind: 'pay', key: KEY }));
});
