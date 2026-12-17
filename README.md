# My Money

Family envelope-budgeting app in EGP. See `CLAUDE.md` for the full plan.

## Run locally
```
npm install
npm run dev
```
Then open the address it prints (usually http://localhost:5173). `--host` is on, so you can also open the "Network" address on your phone when it is on the same Wi-Fi.

## Layout
- `index.html`: page markup
- `src/style.css`: all styles
- `src/main.js`: app logic (ported from `original-app.html`)
- `src/store/local.js`: storage on this device only. A Firestore store with the same interface replaces it in step 4.
