# Choose Your Dr: interactive demo (Vite + React)

A front-end only demo of the whole platform with dummy data. No server, no database, no settings.
Show it to a client: it has **three tabs** that work together.

| Tab | What the client sees |
|---|---|
| **Patient** | City and area popup, search and filters, results, therapist profile, WhatsApp/Call with the daily limit and phone check, My contacts, reviews, report a profile |
| **Doctor** | Sign in as a demo therapist or register a new one, dashboard (clicks, days, reply time, leads, "I replied"), plan and billing (payment proof, first month free, promo code), edit profile |
| **Admin** | Overview, verify new therapists, confirm payments, therapists table (bonus clicks, suspend), all leads (refund a click), reports |

Dark theme is the default. The button at the top switches Dark, Light and Auto.

## Run it on your computer
Needs Node.js 20 or newer.

    npm install
    npm run dev

Open the address it prints (usually http://localhost:5173).

## Put it on the internet (Vercel)
1. Push this folder to GitHub (the files at the top of the repository must be `package.json`, `index.html`, `src`).
2. On vercel.com: **Add New, Project**, choose the repository, press **Deploy**. Nothing else to set: Vercel detects Vite by itself.
3. If this folder is inside a bigger repository, set **Root Directory** to this folder in Vercel.

Any other static host also works: run `npm run build` and upload the `dist` folder.

## A 5 minute story to show the client
1. **Patient**: pick DHA, search "Back Pain", open a profile, tap **WhatsApp** (it opens a message preview). Do it on 3 therapists: the 3rd asks for a phone check (the code is shown on screen in the demo). The 6th contact in a day is refused.
2. **Doctor**: sign in as *Ayesha Khan*. The patient's contact is in her leads and one click was used. Press **I replied**: her average reply time updates. Open **Plan and billing** to see how a plan works: it ends at days OR clicks, whichever comes first.
3. **Doctor**, demo controls: press **Use up all clicks**. She disappears from patient search.
4. **Doctor** (Plan and billing): send a payment proof. **Admin**, Payments: confirm it. She is listed again.
5. **Doctor**: Register as a new therapist. **Admin**, Verification: approve. The new therapist buys a plan and appears in patient search.
6. **Patient**: report a profile. **Admin**, Reports: suspend the therapist, who disappears from search. Write a review in **My contacts**.

**Reset demo** (top right) brings back the starting data. Data is saved only in the visitor's own browser.

## How the project is organised
    src/demo/data.ts    dummy data and the business settings (limit 5, plan Rs 3,000, promo BONUS5 ...)
    src/demo/logic.ts   ALL rules in plain functions (billing, listing, limits, promotions, refunds)
    src/patient.tsx     patient pages          src/doctor.tsx   doctor pages
    src/admin.tsx       admin pages            src/ui.tsx       shared parts (cards, contact buttons)
    src/styles.css      colours (edit the two blocks at the top to change the look)
    tests/              npm test runs 30 tests, including a click-through of all three sides

The rules in `src/demo/logic.ts` mirror the real system (database functions), so this demo behaves like the real product.
