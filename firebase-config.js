// ============================================================
// NEXUS — Firebase Configuration & Initialization
// ============================================================
// Uses Firebase v10 modular SDK loaded from CDN as ES modules.
// This file is imported with <script type="module"> in HTML pages.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

// ---- CONFIG ----
// NOTE: This is a public client-side config — Firebase API keys are not
// secret. Security comes from Firebase Auth + Firestore Security Rules,
// and from restricting this key's allowed HTTP referrers in Google Cloud
// Console (APIs & Services → Credentials).
const firebaseConfig = {
  apiKey: "AIzaSyCkEYkEKr07FGlj6skRzDOHyeeoaqus5Gk",
  authDomain: "nexus-faynx-tech.firebaseapp.com",
  projectId: "nexus-faynx-tech",
  storageBucket: "nexus-faynx-tech.firebasestorage.app",
  messagingSenderId: "881269767478",
  appId: "1:881269767478:web:141a06e6d1ea2ede0dc797",
  measurementId: "G-77YRQLB7LH",
};

// ---- INIT ----
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

// ============================================================
// USER PROFILE HELPERS (Firestore)
// ============================================================

/**
 * Creates a Firestore profile document for a new user under /users/{uid}.
 * Called right after signup (email/password or Google first-time sign-in).
 */
async function createUserProfile(user, extra = {}) {
  const ref = doc(db, "users", user.uid);
  const existing = await getDoc(ref);
  if (existing.exists()) return; // don't overwrite an existing profile

  await setDoc(ref, {
    uid: user.uid,
    name: user.displayName || extra.name || "",
    email: user.email,
    plan: "starter", // default plan on signup
    createdAt: serverTimestamp(),
    ...extra,
  });
}

/** Fetches a user's Firestore profile document. */
async function getUserProfile(uid) {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  return snap.exists() ? snap.data() : null;
}

// ============================================================
// AUTH ACTIONS
// ============================================================

/** Email/password signup. Also sets displayName and creates Firestore profile. */
async function signUpWithEmail(name, email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (name) {
    await updateProfile(cred.user, { displayName: name });
  }
  await createUserProfile(cred.user, { name });
  return cred.user;
}

/** Email/password login. */
async function signInWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

/** Google popup sign-in. Creates a Firestore profile on first sign-in. */
async function signInWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  await createUserProfile(cred.user);
  return cred.user;
}

/** Sends a password reset email. */
async function resetPassword(email) {
  await sendPasswordResetEmail(auth, email);
}

/** Signs the current user out. */
async function logOut() {
  await signOut(auth);
}

/** Maps Firebase error codes to friendly, non-technical messages. */
function friendlyAuthError(error) {
  const map = {
    "auth/email-already-in-use": "That email is already registered. Try signing in instead.",
    "auth/invalid-email": "That doesn't look like a valid email address.",
    "auth/weak-password": "Password should be at least 6 characters.",
    "auth/user-not-found": "No account found with that email.",
    "auth/wrong-password": "Incorrect password. Try again or reset it.",
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
    "auth/popup-closed-by-user": "Sign-in popup was closed before completing.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
  };
  return map[error.code] || error.message || "Something went wrong. Please try again.";
}

export {
  app,
  auth,
  db,
  signUpWithEmail,
  signInWithEmail,
  signInWithGoogle,
  resetPassword,
  logOut,
  onAuthStateChanged,
  getUserProfile,
  friendlyAuthError,
};
