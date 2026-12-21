// Automatic payments from bank SMS.
// The iPhone's Shortcuts app sends each bank message to users/{uid}/inbox
// (allowed by firestore.rules only with the person's secret key). The app then
// reads it, throws away one-time codes, files payments at shops it knows, and
// lists the rest under "To sort" on Home.
import { firebaseConfig } from './firebase-config.js';
import { parseSms, merchantKey } from './sms-parse.js';

/** The address the iPhone shortcut sends messages to. */
export const captureLink = uid =>
  `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}` +
  `/databases/(default)/documents/users/${uid}/inbox?key=${firebaseConfig.apiKey}`;

/** A new random secret key (43 characters). */
export function newKey() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const pad = n => String(n).padStart(2, '0');
const localDate = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

/** Everything the app needs to know about one inbox message. */
export function readItem(item) {
  const p = parseSms(item.text);
  const when = item.at?.toDate ? item.at.toDate() : null;
  return {
    ...p,
    date: when ? localDate(when) : null,
    key: p.merchant ? merchantKey(p.merchant) : '',
    // Can it be filed as an EGP payment or income?
    usable: !p.otp && p.amt > 0 && p.cur === 'EGP' && !!p.dir,
  };
}
