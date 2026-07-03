// ============================================================
// NEXUS — Signup page logic (Firebase Auth)
// ============================================================
import {
  signUpWithEmail,
  signInWithGoogle,
  friendlyAuthError,
} from "./firebase-config.js";

const form        = document.getElementById("signupForm");
const errorBox    = document.getElementById("authError");
const submitBtn   = document.getElementById("signupSubmitBtn");
const googleBtn   = document.getElementById("googleSignupBtn");

function showError(message) {
  errorBox.textContent = message;
  errorBox.style.display = "flex";
}

function clearError() {
  errorBox.style.display = "none";
  errorBox.textContent = "";
}

function setLoading(btn, isLoading, idleText) {
  btn.disabled = isLoading;
  btn.textContent = isLoading ? "Please wait…" : idleText;
}

// ---- Email/password signup ----
form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearError();

  const name     = document.getElementById("fullName").value.trim();
  const email    = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;

  setLoading(submitBtn, true, "Create account");

  try {
    await signUpWithEmail(name, email, password);
    // Success — redirect to a dashboard/welcome page.
    // No dashboard exists in this static site yet, so we redirect home
    // with a query flag the home page could use to show a welcome toast.
    window.location.href = "index.html?welcome=1";
  } catch (err) {
    showError(friendlyAuthError(err));
    setLoading(submitBtn, false, "Create account");
  }
});

// ---- Google signup ----
googleBtn?.addEventListener("click", async () => {
  clearError();
  setLoading(googleBtn, true, "Sign up with Google");
  try {
    await signInWithGoogle();
    window.location.href = "index.html?welcome=1";
  } catch (err) {
    showError(friendlyAuthError(err));
    setLoading(googleBtn, false, "Sign up with Google");
  }
});
