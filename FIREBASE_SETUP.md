# Firebase Setup Guide — Nexus

This site is now wired to your Firebase project `nexus-faynx-tech` for real authentication (Email/Password + Google) and a Firestore user profile collection.

## 1. Enable sign-in providers

Go to [Firebase Console](https://console.firebase.google.com/) → your project → **Authentication** → **Sign-in method**, and enable:

- **Email/Password** — toggle on
- **Google** — toggle on, set a support email (required by Google)

GitHub sign-in is scaffolded in the UI (button is visible but disabled) — enable it later by adding a GitHub OAuth provider in the same screen, then wiring it in `firebase-config.js` the same way Google is wired.

## 2. Set up Firestore

Go to **Firestore Database** → **Create database** → choose a region close to your users → start in **production mode**.

Then deploy the security rules in `firestore.rules` (included in this folder):

**Option A — Firebase CLI**
```bash
npm install -g firebase-tools
firebase login
firebase init firestore   # point it at this existing project, use firestore.rules
firebase deploy --only firestore:rules
```

**Option B — Paste manually**
Open **Firestore Database → Rules** in the console and paste the contents of `firestore.rules`, then click **Publish**.

These rules ensure a user can only read/write their own `/users/{uid}` document, and can't change their own `plan` field client-side (plan upgrades should go through a backend/Cloud Function after real payment, e.g. via Stripe webhooks).

## 3. Authorize your domain

Once you deploy this site to a real domain (Vercel, Netlify, etc.), go to **Authentication → Settings → Authorized domains** and add it. `localhost` is allowed by default for local testing.

## 4. What's wired up

| File | Purpose |
|---|---|
| `firebase-config.js` | Initializes Firebase, exports auth/Firestore helper functions |
| `auth-signup.js` | Powers `signup.html` — email/password + Google signup, creates Firestore profile |
| `auth-login.js` | Powers `login.html` — email/password + Google login, password reset |
| `auth-state.js` | Included on every page — shows a user menu in the navbar when signed in, hides Sign in/Start trial buttons |
| `firestore.rules` | Security rules restricting each user to their own profile document |

On signup, a document is created at `/users/{uid}` with:
```js
{
  uid, name, email,
  plan: "starter",       // default — upgrade via backend after payment
  createdAt: <timestamp>
}
```

## 5. Local testing

Because this uses ES modules (`<script type="module">`) and Firebase's CDN imports, you **must** serve the site over `http://localhost` (not open `file://` directly) or the module imports will fail under CORS:

```bash
cd nexus-website
python3 -m http.server 8000
# visit http://localhost:8000
```

## 6. Security note on the API key

Your Firebase `apiKey` is meant to be public in client-side apps — it identifies your project, it's not a secret credential. Real security comes from:

1. **Firestore/Storage Security Rules** (see `firestore.rules`)
2. **Restricting the API key** in [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials) — set "Application restrictions" to your domain(s) so the key can't be used from arbitrary websites
3. Never trusting client-side data for sensitive operations (like setting your own `plan` to `"enterprise"`) — always verify on a server

## 7. Next steps (optional)

- Build a real `/dashboard.html` page (currently the user dropdown links to `#`) protected by checking `onAuthStateChanged` and redirecting to `login.html` if no user is present
- Add Cloud Functions to handle Stripe webhooks → update `plan` field server-side
- Add email verification (`sendEmailVerification` from Firebase Auth) and gate dashboard access on `user.emailVerified`
