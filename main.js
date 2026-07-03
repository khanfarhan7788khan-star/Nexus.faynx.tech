/* ============================================================
   NEXUS — Main JavaScript
   Version: 2.0.0
   ============================================================ */

'use strict';

/* ---- NAVBAR ---- */
(function initNav() {
  const navbar   = document.getElementById('navbar');
  const hamburger = document.getElementById('hamburger');
  const navLinks  = document.getElementById('navLinks');

  if (!navbar) return;

  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 40);
  }, { passive: true });

  if (hamburger && navLinks) {
    hamburger.addEventListener('click', () => {
      const open = hamburger.classList.toggle('open');
      navLinks.classList.toggle('open', open);
      hamburger.setAttribute('aria-expanded', open);
    });

    // Close on nav link click
    navLinks.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', () => {
        hamburger.classList.remove('open');
        navLinks.classList.remove('open');
      });
    });
  }

  // Set active link based on current page
  const current = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-link').forEach(link => {
    const href = link.getAttribute('href');
    link.classList.toggle('active', href === current || (current === '' && href === 'index.html'));
  });
})();

/* ---- SCROLL REVEAL ---- */
(function initReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;

  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        obs.unobserve(e.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

  els.forEach(el => obs.observe(el));
})();

/* ---- FAQ ACCORDION ---- */
(function initFaq() {
  document.querySelectorAll('.faq-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item   = btn.parentElement;
      const isOpen = item.classList.contains('open');

      // Close all
      document.querySelectorAll('.faq-item.open').forEach(el => el.classList.remove('open'));

      // Toggle current
      if (!isOpen) item.classList.add('open');
    });
  });
})();

/* ---- PRICING TOGGLE (annual/monthly) ---- */
(function initPricingToggle() {
  const toggle  = document.getElementById('billingToggle');
  const amounts = document.querySelectorAll('[data-monthly][data-annual]');

  if (!toggle) return;

  toggle.addEventListener('change', () => {
    const annual = toggle.checked;
    amounts.forEach(el => {
      el.textContent = annual ? el.dataset.annual : el.dataset.monthly;
    });
  });
})();

/* ---- CONTACT FORM ---- */
(function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;

  form.addEventListener('submit', e => {
    e.preventDefault();
    const btn = form.querySelector('.form-submit');
    btn.textContent = 'Sending…';
    btn.disabled = true;

    setTimeout(() => {
      showToast('✅ Message sent! We will reply within 24 hours.');
      form.reset();
      btn.textContent = 'Send message';
      btn.disabled = false;
    }, 1200);
  });
})();

/* ---- AUTH FORMS ---- */
(function initAuthForms() {
  const loginForm  = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');

  if (loginForm) {
    loginForm.addEventListener('submit', e => {
      e.preventDefault();
      const btn = loginForm.querySelector('button[type=submit]');
      btn.textContent = 'Signing in…';
      btn.disabled = true;
      setTimeout(() => {
        showToast('✅ Signed in successfully! Redirecting…');
        btn.textContent = 'Sign in';
        btn.disabled = false;
      }, 1000);
    });
  }

  if (signupForm) {
    signupForm.addEventListener('submit', e => {
      e.preventDefault();
      const btn = signupForm.querySelector('button[type=submit]');
      btn.textContent = 'Creating account…';
      btn.disabled = true;
      setTimeout(() => {
        showToast('🎉 Account created! Check your email to verify.');
        btn.textContent = 'Create account';
        btn.disabled = false;
      }, 1200);
    });
  }
})();

/* ---- NEWSLETTER / CTA FORM ---- */
(function initNewsletter() {
  const ctaForm = document.querySelector('.cta-form');
  if (!ctaForm) return;

  ctaForm.addEventListener('submit', e => {
    e.preventDefault();
    showToast('🎉 You\'re in! Check your email for the next step.');
    ctaForm.reset();
  });
})();

/* ---- TOAST ---- */
function showToast(message, duration = 4000) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.innerHTML = `<span class="toast-icon">💬</span><span>${message}</span>`;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), duration);
}
window.showToast = showToast;

/* ---- SMOOTH SCROLL for anchor links ---- */
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', e => {
    const target = document.querySelector(link.getAttribute('href'));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

/* ---- COUNTER ANIMATION ---- */
(function initCounters() {
  const counters = document.querySelectorAll('.metric-num');
  if (!counters.length) return;

  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      obs.unobserve(el);

      const target = parseFloat(el.textContent.replace(/[^0-9.]/g, ''));
      const suffix = el.textContent.replace(/[0-9.]/g, '');
      const duration = 1600;
      const step = 16;
      const steps = duration / step;
      let current = 0;

      const timer = setInterval(() => {
        current += target / steps;
        if (current >= target) {
          current = target;
          clearInterval(timer);
        }
        const display = target % 1 === 0
          ? Math.round(current).toLocaleString()
          : current.toFixed(2);
        el.textContent = display + suffix;
      }, step);
    });
  }, { threshold: 0.5 });

  counters.forEach(c => obs.observe(c));
})();
