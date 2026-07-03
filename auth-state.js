// ============================================================
// NEXUS — Shared auth-state UI
// Runs on every NON-auth page that includes it.
// Shows user menu in navbar when signed in.
// ============================================================

import { auth, logOut, onAuthStateChanged, getUserProfile } from "./firebase-config.js";

// ── Safety: never run on auth pages ─────────────────────────
// login.html and signup.html handle their own auth logic.
// If this script fires there, it would cause a redirect loop.
const currentPage = window.location.pathname.split("/").pop() || "index.html";
const AUTH_PAGES  = ["login.html", "signup.html"];
if (AUTH_PAGES.includes(currentPage)) {
  // Do nothing on auth pages — auth-login.js / auth-signup.js handle everything
  throw new Error("auth-state.js should not run on auth pages.");
}

// ── Helpers ──────────────────────────────────────────────────
function initials(nameOrEmail) {
  if (!nameOrEmail) return "?";
  const parts = nameOrEmail.trim().split(" ");
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return nameOrEmail.slice(0, 2).toUpperCase();
}

function renderLoggedIn(user) {
  const navRight = document.querySelector(".nav-right");
  if (!navRight) return;
  if (document.getElementById("userMenu")) return; // already rendered

  // Remove sign-in / sign-up buttons
  navRight.querySelector('a[href="login.html"]')?.remove();
  navRight.querySelector('a[href="signup.html"]')?.remove();

  const name = user.displayName || user.email;
  const wrap = document.createElement("div");
  wrap.className = "user-menu";
  wrap.id = "userMenu";
  wrap.innerHTML = `
    <button class="user-chip" id="userChipBtn" aria-label="User menu" aria-expanded="false">
      <span class="user-chip-avatar">${initials(name)}</span>
      <span class="user-chip-name">${user.displayName || user.email.split("@")[0]}</span>
    </button>
    <div class="user-dropdown" id="userDropdown" role="menu">
      <div class="user-dropdown-email">${user.email}</div>
      <a class="user-dropdown-item" href="builder.html" role="menuitem">🪄 AI Builder</a>
      <a class="user-dropdown-item" href="#" role="menuitem">Account settings</a>
      <button class="user-dropdown-item danger" id="signOutBtn" role="menuitem">Sign out</button>
    </div>
  `;

  const hamburger = navRight.querySelector(".hamburger");
  navRight.insertBefore(wrap, hamburger || null);

  const chipBtn  = document.getElementById("userChipBtn");
  const dropdown = document.getElementById("userDropdown");

  chipBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = dropdown.classList.toggle("open");
    chipBtn.setAttribute("aria-expanded", open);
  });

  document.addEventListener("click", () => {
    dropdown.classList.remove("open");
    chipBtn.setAttribute("aria-expanded", "false");
  });

  document.getElementById("signOutBtn").addEventListener("click", async () => {
    await logOut();
    window.location.href = "index.html";
  });
}

function renderLoggedOut() {
  document.getElementById("userMenu")?.remove();
}

// ── Auth state listener ───────────────────────────────────────
onAuthStateChanged(auth, async (user) => {
  if (user) {
    renderLoggedIn(user);

    // Load Firestore profile for use by other scripts on the page
    try {
      const profile = await getUserProfile(user.uid);
      if (profile) {
        document.dispatchEvent(
          new CustomEvent("nexus:profile-loaded", { detail: profile })
        );
      }
    } catch (err) {
      console.warn("Could not load user profile:", err);
    }

    // Show welcome toast after redirect from login/signup
    const params = new URLSearchParams(window.location.search);
    if (params.get("welcome") === "1") {
      const firstName = user.displayName?.split(" ")[0] || user.email.split("@")[0];
      if (typeof window.showToast === "function") {
        window.showToast(`👋 Welcome back, ${firstName}!`);
      }
      // Clean the URL so the toast doesn't re-appear on refresh
      params.delete("welcome");
      const cleanUrl = window.location.pathname + (params.toString() ? `?${params}` : "");
      window.history.replaceState({}, "", cleanUrl);
    }

  } else {
    renderLoggedOut();
  }
});
