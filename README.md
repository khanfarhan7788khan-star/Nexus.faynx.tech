# Nexus — AI Website Builder

A full-stack AI website builder: marketing site + real **prompt-to-website generator** powered by Claude (Anthropic), with Firebase Auth, Firestore history, daily rate limiting, and a Vercel serverless API backend.

---

## Project Structure

```
nexus-builder/
├── api/
│   └── generate-site.js     ← Vercel serverless function (AI backend)
├── index.html               ← Home / marketing page
├── builder.html             ← The AI website generator UI
├── features.html            ← Features page
├── pricing.html             ← Generation-based pricing
├── about.html               ← Company story & team
├── blog.html                ← Blog listing
├── contact.html             ← Contact form
├── login.html               ← Firebase sign-in
├── signup.html              ← Firebase sign-up
├── styles.css               ← Shared design system
├── main.js                  ← Shared UI (nav, scroll, toast)
├── firebase-config.js       ← Firebase init + auth/Firestore helpers
├── auth-login.js            ← Login page logic
├── auth-signup.js           ← Signup page logic
├── auth-state.js            ← Per-page auth state (user menu in nav)
├── builder.js               ← Builder page (prompt → API → preview → history)
├── firestore.rules          ← Firestore security rules
├── vercel.json              ← Vercel config
├── package.json             ← firebase-admin dependency
└── .env.example             ← Environment variable template
```

---

## Architecture

```
Browser (Static HTML/CSS/JS on Vercel CDN)
  └── builder.js
        └── POST /api/generate-site  +  Bearer Firebase ID Token
              └── api/generate-site.js  (Vercel Serverless)
                    ├── Verify Firebase ID token  (Admin SDK)
                    ├── Check/enforce daily limit  (Firestore)
                    ├── Call Claude API  (Anthropic)
                    └── Return { html }  →  sandboxed iframe preview

Firestore:
  /users/{uid}               ← profile (name, email, plan)
  /generations/{docId}       ← history (uid, prompt, html, createdAt)
  /generationLimits/{uid_date} ← daily counter (server-write only)
```

---

## Setup

### 1. Firebase

1. **Authentication** → Sign-in method → enable **Email/Password** and **Google**
2. **Firestore** → Create database → Production mode
3. **Firestore Rules** → paste contents of `firestore.rules` → Publish
4. **Service Account** → Project Settings → Service Accounts → Generate new private key (save the JSON)
5. After deploying: **Authentication → Authorized domains** → add your Vercel domain

### 2. Deploy to Vercel

```bash
npm install -g vercel
cd nexus-builder
npm install
vercel
```

Add these env vars in Vercel Dashboard → Project → Settings → Environment Variables:

| Variable | Value |
|---|---|
| `ANTHROPIC_API_KEY` | `sk-ant-...` from console.anthropic.com |
| `FIREBASE_SERVICE_ACCOUNT` | Full JSON content of your service account key |

```bash
vercel --prod
```

### 3. Local dev

```bash
cp .env.example .env.local
# fill in both variables
vercel dev
# open http://localhost:3000
```

---

## Generation Flow

1. User signs in (Firebase Auth)
2. Types a prompt in `builder.html`, clicks Generate
3. `builder.js` gets a Firebase ID token and sends it to `POST /api/generate-site`
4. Server verifies token, checks daily limit, calls Claude, returns HTML
5. HTML renders in a sandboxed iframe — no scripts, no parent access
6. Generation saved to Firestore history; daily counter incremented

---

## Security

| Risk | Mitigation |
|---|---|
| Anthropic key exposure | Server-only env var, never sent to browser |
| Unauthenticated API use | Firebase ID token required on every request |
| Rate limit bypass | Limit enforced server-side; clients cannot write generationLimits |
| XSS from generated HTML | iframe uses `sandbox="allow-same-origin"` — no JS execution |
| Firestore data spoofing | Rules: users can only read/write their own docs; plan field is immutable client-side |

---

## Customization

- **AI model**: change `claude-sonnet-4-6` in `api/generate-site.js`
- **Generation style**: edit `SYSTEM_PROMPT` in `api/generate-site.js`
- **Daily limit**: change `DAILY_GENERATION_LIMIT` in `api/generate-site.js` and `DAILY_LIMIT` in `builder.js`
- **Colors**: edit `:root` CSS variables in `styles.css`
- **Pricing**: update tier details in `pricing.html`
