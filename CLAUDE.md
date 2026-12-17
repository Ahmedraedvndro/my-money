# My Money: family budgeting app

## What this project is
A personal envelope-budgeting app in Egyptian pounds (EGP), built so my family can each install it on their phones and track their own money.
I (Ahmed) built the first version as a Claude artifact. The working prototype is `original-app.html` in this folder. It is the reference for features, layout and look.
Your job is to turn it into a standalone, installable app that does not depend on Claude.

I am comfortable with web apps and automation, but I'm new to Firebase and deploying. Walk me through every step I must do myself (creating accounts, clicking in consoles, copying keys) one at a time, and wait for me to confirm before moving on.

## Goal
- An installable **PWA** (Progressive Web App): family members open a link on their phone and tap "Install" / "Add to Home Screen". No app store needed.
- Each person has their **own login** and their **own private data**. Nobody can see anyone else's money.
- Free hosting and free backend tier.
- Optional later: wrap with Capacitor for Google Play. Not in the first version.

## Tech choices
- **Frontend:** plain HTML + CSS + JavaScript with Vite as the build tool. No React unless there's a strong reason; keep it simple like the prototype.
- **Backend:** Firebase
  - Firebase Authentication: **Google sign-in** + **email/password** (my mom may not want Google).
  - Cloud Firestore for data.
  - Firebase Hosting for the site.
- **PWA:** `manifest.webmanifest`, app icons (192px and 512px, a simple green wallet icon), and a service worker so it opens fast and works offline. Use Firestore offline persistence so entries made offline sync later.
- Language: English UI for now, but keep all text in one place so Arabic (RTL) can be added later.

## Data model (Firestore)
Everything for one person lives under their user id:

```
users/{uid}/categories/{catId}   { name, order, icon, color }
users/{uid}/transactions/{txId}  { kind: "pay" | "inc" | "move", amt, cat, to, alloc, note, date, ts, bill }
users/{uid}/bills/{billId}       { name, amt, day, cat }
```

- `icon` = an emoji, `color` = one of mint, sand, sky, lilac, rose, teal, peach, lime (see `src/look.js`). Both optional: older categories get a guess from their name.
- `pay` = money out of one category (`cat`), with `note` = what it was for.
- `inc` = money in, `amt` total, `alloc` = map of categoryId → amount (must add up to `amt`), `note` = where the money came from.
- `move` = move `amt` from `cat` to `to`.
- `bill` (on a pay transaction) = id of the bill it paid, used to show "Paid this month".
- `date` = "YYYY-MM-DD" in local time. Never use `toISOString()` for the date.
- Balances are **calculated** from transactions, never stored.

**Security rules (required):** a signed-in user can read and write only `users/{their own uid}/**`. Everything else is denied. Write the rules file and test it.

## Features (copy from the prototype)
1. **Home:** big total of what's left across all categories, spent this month, money in this month. A card per category showing what's left, spent this month, a progress bar, and red if overspent. Tap a card → Add tab with that category picked. Buttons: Move money (opens Add → Move), Edit categories.
2. **Categories are fully user-made.** A new user starts with none and creates their own (e.g. "Dorus" for private lessons). Optional "Start with a basic set" button (Rent, Bills, Food, Transport, Savings, Fun). Rename anytime; remove only if nothing is recorded in it.
3. **Add tab** with three buttons at the top:
   - **Money out:** pick category (chips showing each balance), amount, note "What did you pay for?", date. Warn if it takes the category below zero.
   - **Money in:** amount, note "Where did this money come from?", date, split across categories with a "Left to split" counter and a "Split rest evenly" button. Can't save until fully split.
   - **Move:** take an amount out of one category and put it into another, with an optional note. Shows both balances before → after.
4. **Bills:** monthly bills (name, amount, due day 1–31, category). Shows Due / Overdue / Paid this month. "Mark paid" creates a pay transaction. Undo and delete.
5. **History:** filter by category and month, grouped by day, totals for spent and in. Tap an entry to delete it.
6. **Undo** toast after every add or delete.
7. Bottom tab bar: Home, Add, Bills, History. Phone-first design, dark mode supported, same green look as the prototype.

## New in this version
- Sign-in screen (Google + email/password, plus "forgot password").
- Sign-out button and the signed-in person's name somewhere unobtrusive.
- **Export my data** as CSV (for backup or Excel).
- Install prompt / instructions for iPhone and Android on first visit.

## Working rules
- Build in small steps and show me how to run it locally (`npm run dev`) before deploying.
- Never put secret keys in the code. (Firebase web config is public by design; that's fine. Security comes from the rules.)
- Use git, and commit after each working step with a clear message.
- When something needs me to act (Firebase console, login, etc.), stop and give me exact click-by-click steps.

## Plan
1. Set up the project (Vite, git) and port the prototype UI as-is with local-only storage so I can see it running.
2. Create the Firebase project together (I'll do the console steps you describe).
3. Add Authentication + sign-in screen.
4. Switch storage to Firestore + write and deploy security rules.
5. Make it a PWA (manifest, icons, service worker, offline).
6. Deploy to Firebase Hosting and give me the link to send to my family.
7. Test with a second account to confirm data is private.
