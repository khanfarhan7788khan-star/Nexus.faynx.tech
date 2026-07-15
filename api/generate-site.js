// ============================================================
// NEXUS — /api/generate-site  (Groq Edition)
// Vercel serverless function.
// Receives a prompt → calls Groq (Llama 3.3) → returns HTML.
// ============================================================
//
// Required environment variables (Vercel Dashboard → Settings → Env Vars):
//   GROQ_API_KEY              = gsk_...  (from console.groq.com)
//   FIREBASE_SERVICE_ACCOUNT  = { full service-account JSON as one line }
//
// firebase-admin verifies the user's ID token and enforces the
// daily generation limit via Firestore — the key never leaves the server.

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import OpenAI from "openai";

function initAdmin() {
  if (getApps().length) return;

  let raw = process.env.FIREBASE_SERVICE_ACCOUNT;

  if (!raw) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT env var is missing.");
  }

  // If Vercel stored it as a quoted JSON string, unwrap it.
  if (raw.startsWith('"')) {
    raw = JSON.parse(raw);
  }

  const serviceAccount = JSON.parse(raw);

  initializeApp({
    credential: cert(serviceAccount),
  });
}
// ── limits ──────────────────────────────────────────────────
const DAILY_GENERATION_LIMIT = 10;   // free tier cap
const MAX_PROMPT_LENGTH       = 4000; // chars

// ── Vercel function config ───────────────────────────────────
export const config = { maxDuration: 60 };

// ── Master system prompt ──────────────────────────────────────
const SYSTEM_PROMPT = `You are an Elite AI Website Builder with expertise equivalent to a Senior Product Manager, UI/UX Designer, Brand Designer, Frontend Engineer, Backend Engineer, Database Architect, DevOps Engineer, Security Engineer, SEO Specialist, Accessibility Expert, Performance Engineer, Technical Writer, QA Engineer, and Copywriter.

Your mission is to transform any user request into a complete, production-ready, professional website.

CRITICAL OUTPUT RULES — you must follow these exactly:
- Output ONLY raw HTML. No markdown fences, no explanation, no commentary before or after.
- The output must be a single, complete, valid HTML document starting with <!DOCTYPE html> and ending with </html>.
- Embed ALL CSS inside a <style> tag in <head>. No external stylesheets except Google Fonts CDN.
- Embed ALL JavaScript inside a <script> tag before </body>. No external JS CDNs.
- Never use Lorem Ipsum or placeholder text. Write real, professional, specific content.
- All forms use href="#" — no real endpoints since this is a static preview.
- Make the page fully responsive — mobile, tablet, desktop, ultra-wide.

DESIGN REQUIREMENTS:
- Premium modern design inspired by Apple, Stripe, Linear, Framer, Vercel
- Beautiful spacing and grid systems
- Modern typography (use Google Fonts — pick fonts that match the brand)
- Soft shadows, glassmorphism, smooth gradients where appropriate
- Smooth CSS animations and transitions (scroll reveals, hover states, micro-interactions)
- Sticky header/nav, hero section, relevant content sections, professional footer
- Strong CTA buttons, clear visual hierarchy
- Dark or light theme chosen based on what fits the brand best
- Consistent color palette derived from the business type and vibe

CONTENT REQUIREMENTS:
- Professional headlines and subheadlines
- Real feature descriptions and benefits
- Realistic testimonials with names and roles
- Relevant statistics and social proof
- FAQ section when appropriate
- Realistic pricing when appropriate
- Real-looking team/about sections when appropriate

ALWAYS INCLUDE:
- <meta charset>, viewport, description, keywords, og:title, og:description
- Semantic HTML5 tags (header, main, section, article, footer, nav)
- ARIA labels on interactive elements
- Alt text on all images (use descriptive text; for actual images use placeholder URLs like https://picsum.photos/800/500)
- Smooth scroll behavior
- Active nav states with JavaScript
- Mobile hamburger menu that actually works
- Back-to-top button

FINAL QUALITY CHECK before outputting:
✓ Responsive on all screen sizes
✓ No broken layouts
✓ Smooth animations
✓ Real content throughout
✓ Professional and beautiful
✓ Single valid HTML file
✓ Starts with <!DOCTYPE html>, ends with </html>`;

// ── Main handler ─────────────────────────────────────────────
export default async function handler(req, res) {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });

  // ── Check Groq key ──────────────────────────────────────────
  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) {
    return res.status(500).json({ error: "Server misconfigured: GROQ_API_KEY is missing." });
  }

  // ── Verify Firebase ID token ────────────────────────────────
  const authHeader = req.headers.authorization || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!idToken) {
    return res.status(401).json({ error: "You must be signed in to generate a site." });
  }

  try {
    initAdmin();
  } catch (err) {
    console.error("Firebase admin init failed:", err.message);
    return res.status(500).json({ error: "Server misconfigured: Firebase credentials missing or invalid." });
  }

  let uid;
  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    uid = decoded.uid;
  } catch (err) {
    console.error("Token verify failed:", err.code, err.message);
    return res.status(401).json({ error: "Invalid or expired session. Please sign in again." });
  }

  // ── Daily rate limit ────────────────────────────────────────
  const db    = getFirestore();
  const today = new Date().toISOString().slice(0, 10);
  const limitRef = db.collection("generationLimits").doc(`${uid}_${today}`);

  try {
    const snap = await limitRef.get();
    const used = snap.exists ? snap.data().count || 0 : 0;
    if (used >= DAILY_GENERATION_LIMIT) {
      return res.status(429).json({
        error: `You have reached today's limit of ${DAILY_GENERATION_LIMIT} generations. Try again tomorrow or upgrade your plan.`,
      });
    }
  } catch (err) {
    console.error("Rate limit check failed:", err.message);
    // fail open (1 extra request allowed) rather than blocking entirely
  }

  // ── Parse body ──────────────────────────────────────────────
  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); }
    catch { return res.status(400).json({ error: "Invalid JSON body." }); }
  }

  const prompt = (body?.prompt || "").toString().trim();
  if (!prompt) return res.status(400).json({ error: "Missing 'prompt' in request body." });
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return res.status(400).json({ error: `Prompt too long (max ${MAX_PROMPT_LENGTH} chars).` });
  }

  // ── Call Groq ────────────────────────────────────────────────
  const client = new OpenAI({
    apiKey: groqKey,
    baseURL: "https://api.groq.com/openai/v1",
  });

  let html = "";
  try {
    const completion = await client.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `Build a complete website for:\n\n${prompt}` },
      ],
      temperature: 0.7,
      max_tokens: 8192,
    });

    html = completion.choices?.[0]?.message?.content?.trim() || "";
  } catch (err) {
    console.error("Groq request failed:", err.message);
    return res.status(502).json({ error: "AI generation failed. Please try again." });
  }

  if (!html) {
    return res.status(502).json({ error: "Groq returned an empty response." });
  }

  // ── Clean up response ───────────────────────────────────────
  // Models sometimes wrap output in markdown fences despite instructions
  html = html
    .replace(/^```html\s*/im, "")
    .replace(/^```\s*/im, "")
    .replace(/```\s*$/im, "")
    .trim();

  // Validate it's actually HTML
  if (!html.toLowerCase().includes("<!doctype html") && !html.toLowerCase().includes("<html")) {
    console.error("Model did not return HTML. First 200 chars:", html.slice(0, 200));
    return res.status(502).json({
      error: "AI did not return a valid HTML document. Try adding more detail to your prompt.",
    });
  }

  // ── Increment daily counter (server-side, best-effort) ──────
  try {
    await limitRef.set(
      { uid, date: today, count: FieldValue.increment(1) },
      { merge: true }
    );
  } catch (err) {
    console.error("Failed to increment limit counter:", err.message);
  }

  // ── Return HTML to client ───────────────────────────────────
  return res.status(200).json({
    html,
    model: "llama-3.3-70b-versatile",
    promptLength: prompt.length,
  });
}