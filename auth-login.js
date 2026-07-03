// ============================================================
// NEXUS — Login page logic (Firebase Auth)
// ============================================================
import {
  signInWithEmail,
  signInWithGoogle,
  resetPassword,
  friendlyAuthError,
} from "./firebase-config.js";

const form           = document.getElementById("loginForm");
const errorBox       = document.getElementById("authError");
const submitBtn      = document.getElementById("loginSubmitBtn");
const googleBtn      = document.getElementById("googleLoginBtn");
const forgotLink     = document.getElementById("forgotPasswordLink");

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
  btn.disabled = isLoading;
  btn.textContent = isLoading ? "Please wait…" : idleText;
}

// ---- Email/password login ----
form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearError();

  const email    = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  setLoading(submitBtn, true, "Sign in");

  try {
    await signInWithEmail(email, password);
    window.location.href = "index.html?welcome=1";
  } catch (err) {
    showError(friendlyAuthError(err));
    setLoading(submitBtn, false, "Sign in");
  }
});

// ---- Google login ----
googleBtn?.addEventListener("click", async () => {
  clearError();
  setLoading(googleBtn, true, "Continue with Google");
  try {
    await signInWithGoogle();
    window.location.href = "index.html?welcome=1";
  } catch (err) {
    showError(friendlyAuthError(err));
    setLoading(googleBtn, false, "Continue with Google");
  }
});

// ---- Forgot password ----
forgotLink?.addEventListener("click", async (e) => {
  e.preventDefault();
  clearError();

  const email = document.getElementById("email").value.trim();
  if (!email) {
    showError("Enter your email address above first, then click \u201cForgot password?\u201d again.");
    return;
  }

  try {
    await resetPassword(email);
    showError(`Password reset email sent to ${email}. Check your inbox.`, true);
  } catch (err) {
    showError(friendlyAuthError(err));
  }
});
