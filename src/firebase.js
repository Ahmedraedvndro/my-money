// Starts the connection to Firebase. The database (Firestore) is added in step 4.
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { firebaseConfig } from './firebase-config.js';

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// `npm run dev:emulators` sets this, so testing never touches the real project.
export const useEmulators = import.meta.env.VITE_EMULATORS === '1';
if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}
