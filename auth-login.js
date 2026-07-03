// ============================================================
// NEXUS — Login page logic
// ============================================================
import {
  auth,
  signInWithEmail,
  signInWithGoogle,
  resetPassword,
  friendlyAuthError,
  onAuthStateChanged,
} from "./firebase-config.js";

// ── If already signed in, skip the login page entirely ───────
// This is the main fix for the redirect loop:
// Firebase persists sessions in localStorage. When a logged-in
// user lands on login.html (e.g. by pressing Back), onAuthStateChanged
// fires immediately with their existing session. We send them
// straight to the builder so they never see the login form.
onAuthStateChanged(auth, (user) => {
  if (user) {
    // Respect a ?redirect= param so deep links work
    const params   = new URLSearchParams(window.location.search);
    const redirect = params.get("redirect") || "builder.html";
    window.location.replace(redirect);
  }
});

// ── DOM refs ─────────────────────────────────────────────────
const form       = document.getElementById("loginForm");
const errorBox   = document.getElementById("authError");
const submitBtn  = document.getElementById("loginSubmitBtn");
const googleBtn  = document.getElementById("googleLoginBtn");
const forgotLink = document.getElementById("forgotPasswordLink");

function showError(message, isSuccess = false) {
  errorBox.textContent = message;
  errorBox.style.display = "flex";
  errorBox.classList.toggle("auth-alert-success", isSuccess);
}

function clearError() {
  errorBox.style.display = "none";
  errorBox.textContent = "";
  errorBox.classList.remove("auth-alert-success");
}

function setLoading(btn, isLoading, idleText) {
  btn.disabled    = isLoading;
  btn.textContent = isLoading ? "Please wait…" : idleText;
}

// Where to go after a successful login
function postLoginRedirect() {
  const params   = new URLSearchParams(window.location.search);
  const redirect = params.get("redirect") || "builder.html";
  window.location.href = redirect + (redirect.includes("?") ? "&" : "?") + "welcome=1";
}

// ── Email/password login ──────────────────────────────────────
form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearError();

  const email    = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  setLoading(submitBtn, true, "Sign in");
  try {
    await signInWithEmail(email, password);
    postLoginRedirect();
  } catch (err) {
    showError(friendlyAuthError(err));
    setLoading(submitBtn, false, "Sign in");
  }
});

// ── Google sign-in ────────────────────────────────────────────
googleBtn?.addEventListener("click", async () => {
  clearError();
  setLoading(googleBtn, true, "Continue with Google");
  try {
    await signInWithGoogle();
    postLoginRedirect();
  } catch (err) {
    showError(friendlyAuthError(err));
    setLoading(googleBtn, false, "Continue with Google");
  }
});

// ── Forgot password ───────────────────────────────────────────
forgotLink?.addEventListener("click", async (e) => {
  e.preventDefault();
  clearError();

  const email = document.getElementById("email").value.trim();
  if (!email) {
    showError('Enter your email address above first, then click "Forgot password?" again.');
    return;
  }

  try {
    await resetPassword(email);
    showError(`Password reset email sent to ${email}. Check your inbox.`, true);
  } catch (err) {
    showError(friendlyAuthError(err));
  }
});
