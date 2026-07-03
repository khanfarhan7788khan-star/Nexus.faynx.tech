// ============================================================
// NEXUS — Shared auth-state UI (runs on every page that includes it)
// ============================================================
// Watches Firebase auth state and swaps the navbar's
// "Sign in / Start free trial" buttons for a user menu when logged in.

import { auth, logOut, onAuthStateChanged, getUserProfile } from "./firebase-config.js";

function initials(nameOrEmail) {
  if (!nameOrEmail) return "?";
  const parts = nameOrEmail.trim().split(" ");
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return nameOrEmail.slice(0, 2).toUpperCase();
}

function renderLoggedIn(user) {
  const navRight = document.querySelector(".nav-right");
  if (!navRight) return;

  // Avoid duplicate render
  if (document.getElementById("userMenu")) return;

  const signInBtn = navRight.querySelector('a[href="login.html"]');
  const trialBtn  = navRight.querySelector('a[href="signup.html"]');
  signInBtn?.remove();
  trialBtn?.remove();

  const name  = user.displayName || user.email;
  const wrap  = document.createElement("div");
  wrap.className = "user-menu";
  wrap.id = "userMenu";
  wrap.innerHTML = `
    <button class="user-chip" id="userChipBtn">
      <span class="user-chip-avatar">${initials(name)}</span>
      <span class="user-chip-name">${user.displayName || user.email.split("@")[0]}</span>
    </button>
    <div class="user-dropdown" id="userDropdown">
      <div class="user-dropdown-email">${user.email}</div>
      <a class="user-dropdown-item" href="#">Dashboard</a>
      <a class="user-dropdown-item" href="#">Account settings</a>
      <button class="user-dropdown-item danger" id="signOutBtn" style="width:100%">Sign out</button>
    </div>
  `;
  // Insert before hamburger so mobile layout stays sane
  const hamburger = navRight.querySelector(".hamburger");
  navRight.insertBefore(wrap, hamburger);

  const chipBtn  = document.getElementById("userChipBtn");
  const dropdown = document.getElementById("userDropdown");

  chipBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    dropdown.classList.toggle("open");
  });
  document.addEventListener("click", () => dropdown.classList.remove("open"));

  document.getElementById("signOutBtn").addEventListener("click", async () => {
    await logOut();
    window.location.href = "index.html";
  });
}

function renderLoggedOut() {
  // If a user menu was previously rendered (e.g. SPA-like nav), remove it
  // and restore the original buttons. On a static multi-page site this is
  // mostly a no-op since each page load starts fresh from HTML.
  document.getElementById("userMenu")?.remove();
}

onAuthStateChanged(auth, async (user) => {
  if (user) {
    renderLoggedIn(user);

    // Optional: fetch Firestore profile (plan, etc.) for use elsewhere on the page
    try {
      const profile = await getUserProfile(user.uid);
      if (profile) {
        document.dispatchEvent(new CustomEvent("nexus:profile-loaded", { detail: profile }));
      }
    } catch (err) {
      console.warn("Could not load user profile:", err);
    }

    // Welcome toast after signup/login redirect
    const params = new URLSearchParams(window.location.search);
    if (params.get("welcome") === "1" && typeof window.showToast === "function") {
      window.showToast(`👋 Welcome, ${user.displayName || user.email.split("@")[0]}!`);
      params.delete("welcome");
      const cleanUrl = window.location.pathname + (params.toString() ? `?${params}` : "");
      window.history.replaceState({}, "", cleanUrl);
    }
  } else {
    renderLoggedOut();
  }
});
