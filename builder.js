// ============================================================
// NEXUS — Builder page logic (Gemini edition)
// Auth-gated, calls /api/generate-site, renders preview,
// manages Firestore history, code viewer, generation steps.
// ============================================================

import { auth, db, onAuthStateChanged } from "./firebase-config.js";
import {
  collection,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

const DAILY_LIMIT = 10;

// ── DOM refs ─────────────────────────────────────────────────
const gate             = document.getElementById("builderGate");
const shell            = document.getElementById("builderShell");
const promptInput      = document.getElementById("promptInput");
const charCount        = document.getElementById("charCount");
const generateBtn      = document.getElementById("generateBtn");
const errorBox         = document.getElementById("builderError");
const previewStage     = document.getElementById("previewStage");
const previewFrame     = document.getElementById("previewFrame");
const previewUrl       = document.getElementById("previewUrl");
const downloadBtn      = document.getElementById("downloadBtn");
const viewCodeBtn      = document.getElementById("viewCodeBtn");
const newProjectBtn    = document.getElementById("newProjectBtn");
const historyList      = document.getElementById("historyList");
const quotaDisplay     = document.getElementById("quotaDisplay");
const generationStatus = document.getElementById("generationStatus");
const genSteps         = document.querySelectorAll(".gen-step");
const exampleChips     = document.querySelectorAll(".example-chip");
const viewportBtns     = document.querySelectorAll(".viewport-btn");
const codeModal        = document.getElementById("codeModal");
const codeModalClose   = document.getElementById("codeModalClose");
const codeModalBackdrop= document.getElementById("codeModalBackdrop");
const codeContent      = document.getElementById("codeContent");
const copyCodeBtn      = document.getElementById("copyCodeBtn");

let currentUser            = null;
let lastGeneratedHtml      = "";
let generationsUsedToday   = 0;
let stepTimer              = null;

// ── Auth gate ────────────────────────────────────────────────
onAuthStateChanged(auth, (user) => {
  currentUser = user;
  if (user) {
    gate.style.display  = "none";
    shell.classList.add("active");
    loadHistory();
    loadTodayUsage();
  } else {
    gate.style.display = "flex";
    shell.classList.remove("active");
  }
});

// ── Char counter ─────────────────────────────────────────────
promptInput?.addEventListener("input", () => {
  const len = promptInput.value.length;
  charCount.textContent = len;
  charCount.style.color = len > 3500 ? "var(--pink)" : "";
});

// ── Example chips ─────────────────────────────────────────────
exampleChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    promptInput.value = chip.dataset.prompt;
    charCount.textContent = promptInput.value.length;
    promptInput.focus();
    promptInput.scrollTop = 0;
  });
});

// ── Viewport toggle ──────────────────────────────────────────
viewportBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    viewportBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    previewStage.classList.remove("viewport-desktop","viewport-tablet","viewport-mobile");
    previewStage.classList.add(`viewport-${btn.dataset.viewport}`);
  });
});

// ── Error box ────────────────────────────────────────────────
function showError(msg) {
  errorBox.textContent = msg;
  errorBox.classList.add("show");
}
function clearError() {
  errorBox.classList.remove("show");
  errorBox.textContent = "";
}

// ── Quota display ────────────────────────────────────────────
function updateQuotaDisplay() {
  const remaining = Math.max(0, DAILY_LIMIT - generationsUsedToday);
  quotaDisplay.innerHTML = `<strong>${remaining}</strong> generation${remaining === 1 ? "" : "s"} left today`;
  if (remaining === 0) generateBtn.disabled = true;
}

async function loadTodayUsage() {
  if (!currentUser) return;
  const today = new Date().toISOString().slice(0, 10);
  try {
    const q = query(collection(db, "generations"), where("uid","==",currentUser.uid));
    const snap = await getDocs(q);
    let count = 0;
    snap.forEach((d) => {
      const ts = d.data().createdAt?.toDate?.();
      if (ts && ts.toISOString().slice(0,10) === today) count++;
    });
    generationsUsedToday = count;
    updateQuotaDisplay();
  } catch (err) {
    console.warn("Could not load usage:", err);
  }
}

// ── History ──────────────────────────────────────────────────
async function loadHistory() {
  if (!currentUser) return;
  try {
    const q = query(
      collection(db, "generations"),
      where("uid","==",currentUser.uid),
      orderBy("createdAt","desc"),
      limit(10)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      historyList.innerHTML = `<p class="history-empty">Your generated sites will appear here.</p>`;
      return;
    }
    historyList.innerHTML = "";
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const item = document.createElement("div");
      item.className = "history-item";
      const time = data.createdAt?.toDate?.()?.toLocaleString() || "";
      item.innerHTML = `
        <span class="history-item-icon">🌐</span>
        <div>
          <div class="history-item-text">${esc(truncate(data.prompt, 85))}</div>
          <div class="history-item-time">${time}</div>
        </div>`;
      item.addEventListener("click", () => {
        renderPreview(data.html, data.prompt);
        promptInput.value = data.prompt;
        charCount.textContent = data.prompt.length;
      });
      historyList.appendChild(item);
    });
  } catch (err) {
    console.warn("History load error (Firestore index may still be building):", err.message);
  }
}

function truncate(str, n) { return str.length > n ? str.slice(0, n) + "…" : str; }
function esc(str) {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

// ── Preview render ────────────────────────────────────────────
function renderPreview(html, prompt) {
  lastGeneratedHtml = html;
  previewFrame.srcdoc = html;
  previewStage.classList.add("has-content");
  previewStage.classList.remove("loading");
  downloadBtn.disabled = false;
  viewCodeBtn.disabled = false;
  // Update fake URL slug from prompt
  if (previewUrl && prompt) {
    const slug = prompt.slice(0, 30).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
    previewUrl.textContent = `${slug}.nexus.app`;
  }
}

// ── Generation step animator ─────────────────────────────────
function startStepAnimation() {
  let i = 0;
  genSteps.forEach(s => { s.classList.remove("active","done"); });
  genSteps[0].classList.add("active");
  generationStatus.style.display = "block";

  stepTimer = setInterval(() => {
    if (i < genSteps.length - 1) {
      genSteps[i].classList.remove("active");
      genSteps[i].classList.add("done");
      i++;
      genSteps[i].classList.add("active");
    }
  }, 3500);
}

function stopStepAnimation() {
  clearInterval(stepTimer);
  genSteps.forEach(s => s.classList.remove("active","done"));
  generationStatus.style.display = "none";
}

function setLoading(isLoading) {
  generateBtn.disabled = isLoading;
  generateBtn.classList.toggle("loading", isLoading);
  previewStage.classList.toggle("loading", isLoading);
  if (isLoading) {
    previewStage.classList.add("has-content");
    startStepAnimation();
  } else {
    stopStepAnimation();
  }
}

// ── GENERATE ─────────────────────────────────────────────────
generateBtn?.addEventListener("click", generate);

async function generate() {
  clearError();

  const prompt = promptInput.value.trim();
  if (!prompt) { showError("Please describe the website you want to build."); return; }
  if (!currentUser) { showError("Please sign in to generate a website."); return; }
  if (generationsUsedToday >= DAILY_LIMIT) {
    showError(`You have reached today's limit of ${DAILY_LIMIT} generations. Try again tomorrow.`);
    return;
  }

  setLoading(true);

  try {
   const idToken = await currentUser.getIdToken(true);

    const response = await fetch("/api/generate-site", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${idToken}`,
      },
      body: JSON.stringify({ prompt }),
    });

   const text = await response.text();
console.log(text);

let data = {};

if (text.trim()) {
    try {
        data = JSON.parse(text);
    } catch (err) {
        console.error("Invalid JSON:", text);
        throw new Error("Server returned invalid JSON.");
    }
}

if (!response.ok) {
    console.error("Status:", response.status);
console.error("Response:", data);

throw new Error(
  data.error ||
  data.message ||
  `Server Error (${response.status})`
);
}

if (!data.html) {
    throw new Error("Server did not return any HTML.");
}

renderPreview(data.html, prompt);
generationsUsedToday++;
updateQuotaDisplay();
    generationsUsedToday++;
    updateQuotaDisplay();

    // Save to Firestore history
    try {
      await addDoc(collection(db, "generations"), {
        uid: currentUser.uid,
        prompt,
        html: data.html,
        model: data.model || "gemini-2.0-flash",
        createdAt: serverTimestamp(),
      });
      loadHistory();
    } catch (err) {
      console.warn("Could not save history:", err.message);
    }

    if (typeof window.showToast === "function") {
      window.showToast("✨ Your website is ready!");
    }

  } catch (err) {
    console.error(err);
    showError(err.message || "Something went wrong. Please try again.");
  } finally {
    setLoading(false);
  }
}

// ── Keyboard shortcut: Cmd/Ctrl + Enter ──────────────────────
promptInput?.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
    e.preventDefault();
    generate();
  }
});

// ── Download ─────────────────────────────────────────────────
downloadBtn?.addEventListener("click", () => {
  if (!lastGeneratedHtml) return;
  const blob = new Blob([lastGeneratedHtml], { type: "text/html" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = "nexus-generated-site.html";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  if (typeof window.showToast === "function") window.showToast("⬇ HTML downloaded!");
});

// ── Code viewer ──────────────────────────────────────────────
viewCodeBtn?.addEventListener("click", () => {
  if (!lastGeneratedHtml) return;
  codeContent.textContent = lastGeneratedHtml;
  codeModal.style.display = "flex";
});
codeModalClose?.addEventListener("click", () => { codeModal.style.display = "none"; });
codeModalBackdrop?.addEventListener("click", () => { codeModal.style.display = "none"; });
copyCodeBtn?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(lastGeneratedHtml);
    copyCodeBtn.textContent = "✅ Copied!";
    setTimeout(() => { copyCodeBtn.textContent = "📋 Copy all"; }, 2000);
  } catch {
    copyCodeBtn.textContent = "Copy failed";
  }
});

// ── New project ──────────────────────────────────────────────
newProjectBtn?.addEventListener("click", () => {
  promptInput.value       = "";
  charCount.textContent   = "0";
  lastGeneratedHtml       = "";
  downloadBtn.disabled    = true;
  viewCodeBtn.disabled    = true;
  if (previewUrl) previewUrl.textContent = "your-site.nexus.app";
  previewStage.classList.remove("has-content","loading");
  previewFrame.srcdoc     = "";
  clearError();
  stopStepAnimation();
  promptInput.focus();
});
