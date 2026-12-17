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
