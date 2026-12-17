// Starts the connection to Firebase. Login (Auth) and database (Firestore)
// are added on top of this in the next steps.
import { initializeApp } from 'firebase/app';
import { firebaseConfig } from './firebase-config.js';

export const app = initializeApp(firebaseConfig);
