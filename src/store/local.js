// Local-only storage (this device). Same interface the Firestore store will have:
//   sub(collection, callback)  -> calls callback({id: doc, ...}) now and on every change
//   set(collection, id, value) -> Promise
//   del(collection, id)        -> Promise
// Collections: 'cats', 'tx', 'bills'
const KEY = 'mymoney-v1';

export function localStore() {
  let data = { cats: {}, tx: {}, bills: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) data = { ...data, ...saved };
  } catch (e) { /* ignore broken data */ }

  const subs = {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage full */ } };
  const emit = c => subs[c] && subs[c]({ ...data[c] });

  return {
    sub(c, cb) { subs[c] = cb; emit(c); },
    async set(c, id, v) { data[c][id] = v; save(); emit(c); },
    async del(c, id) { delete data[c][id]; save(); emit(c); },
  };
}
