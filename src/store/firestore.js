// Firestore storage. Same interface as the old local store:
//   sub(collection, callback)  -> calls callback({id: doc, ...}) now and on every change
//   set(collection, id, value) -> Promise
//   del(collection, id)        -> Promise
// The app's short names map to the paths in CLAUDE.md:
//   cats  -> users/{uid}/categories
//   tx    -> users/{uid}/transactions
//   bills -> users/{uid}/bills
//   merch -> users/{uid}/merchants   (remembered shop -> category)
//   settings -> users/{uid}/settings (e.g. 'capture' holds the SMS secret key)
//   inbox -> users/{uid}/inbox       (bank messages waiting to be filed)
import { collection, doc, onSnapshot, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase.js';

const NAMES = {
  cats: 'categories', tx: 'transactions', bills: 'bills',
  merch: 'merchants', settings: 'settings', inbox: 'inbox',
};

export function firestoreStore(uid, onError) {
  const col = c => collection(db, 'users', uid, NAMES[c]);
  const unsubs = [];
  return {
    sub(c, cb) {
      unsubs.push(onSnapshot(col(c), snap => {
        const o = {};
        snap.docs.forEach(d => { o[d.id] = d.data(); });
        cb(o);
      }, onError));
    },
    // Changes show on screen right away (from the phone's copy). The promise only
    // finishes once Firebase has it, which can be much later when offline,
    // so callers must not wait on it before updating the screen.
    set(c, id, v) { return setDoc(doc(col(c), id), v); },
    del(c, id) { return deleteDoc(doc(col(c), id)); },
    stop() { unsubs.forEach(u => u()); },
  };
}
