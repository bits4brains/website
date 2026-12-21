/* Bits for Brains — Lightweight i18next-compatible Localization Engine */
(function () {
  'use strict';

  const STORAGE_KEY = 'b4b_lang';
  const SUPPORTED = {
    en: { name: 'English', dir: 'ltr' },
    zh: { name: '中文', dir: 'ltr' },
    es: { name: 'Español', dir: 'ltr' },
    fr: { name: 'Français', dir: 'ltr' },
    ar: { name: 'العربية', dir: 'rtl' },
    ru: { name: 'Русский', dir: 'ltr' },
    bin: { name: 'Binary', dir: 'ltr' }
  };

  const cache = {};
  const defaultText = new WeakMap();
  const defaultPlaceholder = new WeakMap();
  const defaultAria = new WeakMap();
  let activeLang = 'en';

  function lookup(dict, key) {
    if (!dict || !key) return undefined;
    const parts = key.split('.');
    let cur = dict;
    for (let i = 0; i < parts.length; i++) {
      if (cur && typeof cur === 'object' && Object.prototype.hasOwnProperty.call(cur, parts[i])) {
        cur = cur[parts[i]];
      } else {
        return undefined;
      }
    }
    return typeof cur === 'string' ? cur : undefined;
  }

  function snapshotDefaults() {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      if (!defaultText.has(el)) defaultText.set(el, el.textContent);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      if (!defaultPlaceholder.has(el)) defaultPlaceholder.set(el, el.getAttribute('placeholder') || '');
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      if (!defaultAria.has(el)) defaultAria.set(el, el.getAttribute('aria-label') || '');
    });
  }

  function loadLocale(lang) {
    if (lang === 'en') return Promise.resolve(null);
    if (cache[lang]) return Promise.resolve(cache[lang]);
    if (window.B4B_LOCALES && window.B4B_LOCALES[lang]) {
      cache[lang] = window.B4B_LOCALES[lang];
      return Promise.resolve(cache[lang]);
    }
    return fetch('/locales/' + lang + '.json?v=20261221c', { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('Locale HTTP ' + res.status);
        return res.json();
      })
      .then(function (json) {
        cache[lang] = json;
        return json;
      });
  }

  function updateSwitcherUI(lang) {
    const meta = SUPPORTED[lang] || SUPPORTED.en;
    const labelEl = document.getElementById('lang-current-label');
    if (labelEl) labelEl.textContent = meta.name;

    document.querySelectorAll('.lang-option').forEach(function (btn) {
      const isMatch = btn.getAttribute('data-lang') === lang;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-checked', String(isMatch));
    });
  }

  function applyLocale(lang, dict) {
    const meta = SUPPORTED[lang] || SUPPORTED.en;
    activeLang = lang;
    document.documentElement.setAttribute('lang', lang);
    document.documentElement.setAttribute('dir', meta.dir);

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const key = el.getAttribute('data-i18n');
      const translated = dict ? lookup(dict, key) : undefined;
      el.textContent = translated !== undefined ? translated : (defaultText.get(el) || el.textContent);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      const key = el.getAttribute('data-i18n-placeholder');
      const translated = dict ? lookup(dict, key) : undefined;
      el.setAttribute('placeholder', translated !== undefined ? translated : (defaultPlaceholder.get(el) || ''));
    });

    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      const key = el.getAttribute('data-i18n-aria');
      const translated = dict ? lookup(dict, key) : undefined;
      el.setAttribute('aria-label', translated !== undefined ? translated : (defaultAria.get(el) || ''));
    });

    updateSwitcherUI(lang);
  }

  function setLanguage(lang, persist) {
    const normalized = SUPPORTED[lang] ? lang : 'en';
    return loadLocale(normalized)
      .then(function (dict) {
        applyLocale(normalized, dict);
        if (persist !== false) {
          try {
            window.localStorage.setItem(STORAGE_KEY, normalized);
          } catch (e) {}
        }
        return normalized;
      })
      .catch(function () {
        applyLocale('en', null);
        return 'en';
      });
  }

  function initSwitcher() {
    snapshotDefaults();

    const switcher = document.getElementById('lang-switcher');
    const toggleBtn = document.getElementById('lang-toggle-btn');
    const menu = document.getElementById('lang-menu');
    const options = menu ? Array.from(menu.querySelectorAll('.lang-option')) : [];

    function openMenu() {
      if (!menu || !toggleBtn) return;
      menu.hidden = false;
      toggleBtn.setAttribute('aria-expanded', 'true');
      switcher.classList.add('is-open');
    }

    function closeMenu(restoreFocus) {
      if (!menu || !toggleBtn || menu.hidden) return;
      menu.hidden = true;
      toggleBtn.setAttribute('aria-expanded', 'false');
      switcher.classList.remove('is-open');
      if (restoreFocus) toggleBtn.focus();
    }

    if (toggleBtn && menu) {
      toggleBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (menu.hidden) openMenu();
        else closeMenu(false);
      });

      options.forEach(function (btn, idx) {
        btn.addEventListener('click', function () {
          const lang = btn.getAttribute('data-lang');
          closeMenu(true);
          setLanguage(lang, true);
        });
        btn.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            options[(idx + 1) % options.length].focus();
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            options[(idx - 1 + options.length) % options.length].focus();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            closeMenu(true);
          }
        });
      });

      document.addEventListener('click', function (e) {
        if (switcher && !switcher.contains(e.target)) closeMenu(false);
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !menu.hidden) closeMenu(true);
      });
    }

    // Restore explicit ?lang= param or saved localStorage preference (default: English)
    let initial = 'en';
    try {
      const params = new URLSearchParams(window.location.search);
      const qLang = (params.get('lang') || '').toLowerCase();
      const saved = (window.localStorage.getItem(STORAGE_KEY) || '').toLowerCase();
      if (SUPPORTED[qLang]) initial = qLang;
      else if (SUPPORTED[saved]) initial = saved;
    } catch (e) {}

    if (initial !== 'en') {
      setLanguage(initial, false);
    } else {
      updateSwitcherUI('en');
    }
  }

  window.B4B_I18N = {
    setLanguage: setLanguage,
    getLanguage: function () { return activeLang; },
    t: function (key) { return lookup(cache[activeLang], key); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSwitcher);
  } else {
    initSwitcher();
  }
})();
