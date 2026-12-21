# My Money

Family envelope-budgeting app in EGP. See `CLAUDE.md` for the full plan.

## Run locally
```
npm install
npm run dev
```
Then open http://localhost:5173. This uses the **real** Firebase project (real accounts).

Sign-in only works on `localhost` until the app is deployed: the phone "Network" address is not on Firebase's allowed list.

### Test mode (fake accounts, nothing touches the real project)
```
npm run dev:test
```
Starts the Firebase emulators and the app. Open the "Local" address Vite prints, and see the fake accounts at http://localhost:4000. Needs Java 21 or newer installed. The first run downloads the Firebase command-line tool (it is not part of `npm install`, to keep that small).

### Try the built app (with offline support)
```
npm run build
npm run preview
```
The offline script only runs in the built app, not in `npm run dev`.

### Test the bank-message reader
```
npm test
```

### Test the security rules
```
npm run test:rules
```
Needs Java 21 or newer.

## Publish (put the app online)
```
npm run firebase:login   # once per computer: sign in to Firebase
npm run deploy           # build, then publish the app and the security rules
```
The app is at https://my-money09.firebaseapp.com (also https://my-money09.web.app).
Share the firebaseapp.com address: it is the same address Google sign-in uses, which keeps sign-in reliable in the installed app on iPhone.

## Layout
- `index.html`: page markup
- `src/style.css`: all styles
- `src/main.js`: app logic (ported from `original-app.html`)
- `src/auth.js`: sign-in screen (Google, email + password, forgot password)
- `src/look.js`: category emojis and colors (Envelopes design)
- `src/capture.js`, `src/sms-parse.js`: automatic payments from bank SMS (inbox, reading messages, OTP filter)
- `src/strings.js`: all text shown to users, for Arabic later
- `src/firebase.js`, `src/firebase-config.js`: connection to Firebase project `my-money09`
- `src/store/local.js`: storage on this device only, one copy per signed-in person. A Firestore store with the same interface replaces it in step 4.
