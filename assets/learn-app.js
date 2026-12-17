/* ===================================================================== */
/* Bits for Brains — The Microscope Curriculum                           */
/* Web Crypto Access Gate + Self-Paced ADHD-Optimized Learning Engine    */
/* Strict-CSP Compliant: Zero inline JS, zero eval, zero inline handlers */
/* ===================================================================== */
(function () {
  "use strict";

  const ENC_URL = "/assets/learn-curriculum.enc.json?v=20261217g";
  const STORAGE_KEY = "b4b_microscope_progress_v1";
  const SESSION_KEY = "b4b_microscope_key_session";
  const PERSIST_KEY = "b4b_microscope_key_persist";

  let curriculum = null;
  let flatCards = [];
  let cardById = {};
  let trackById = {};
  let encryptedEnvelope = null;

  let progress = loadProgress();
  let activeView = "study";
  let timerDurations = [15 * 60, 25 * 60, 10 * 60];
  let timerIdx = 0;
  let timerRemaining = timerDurations[0];
  let timerInterval = null;
  let toastTimeout = null;
  let placementRecommendation = "1.1";

  const $ = (id) => document.getElementById(id);

  function loadProgress() {
    const def = {
      activeCardId: "1.1",
      completed: {},
      xpAwarded: {},
      bookmarks: {},
      missed: {},
      quizAnswers: {},
      notes: {},
      xp: 0,
      mathAlwaysOpen: false,
      focusMode: false,
      welcomeDismissed: false,
      lastStudyDate: todayIso(),
      streak: 1
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      const merged = Object.assign({}, def, parsed);
      updateStreak(merged);
      return merged;
    } catch (_) {
      return def;
    }
  }

  function todayIso() {
    return new Date().toISOString().slice(0, 10);
  }

  function updateStreak(p) {
    const today = todayIso();
    if (!p.lastStudyDate) {
      p.lastStudyDate = today;
      p.streak = 1;
      return;
    }
    if (p.lastStudyDate === today) return;
    const prev = new Date(p.lastStudyDate + "T00:00:00Z");
    const cur = new Date(today + "T00:00:00Z");
    const diffDays = Math.round((cur - prev) / 86400000);
    if (diffDays === 1) p.streak = (p.streak || 1) + 1;
    else if (diffDays > 1) p.streak = 1;
    p.lastStudyDate = today;
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (_) {}
  }

  function showToast(msg) {
    const t = $("learn-toast");
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      t.hidden = true;
    }, 2800);
  }

  /* =================================================================== */
  /* WEB CRYPTO PBKDF2-SHA256 + AES-256-GCM DECRYPTION                   */
  /* =================================================================== */
  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function bytesToB64(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }

  async function fetchEnvelope() {
    if (encryptedEnvelope) return encryptedEnvelope;
    const res = await fetch(ENC_URL, { cache: "no-store" });
    if (!res.ok) throw new Error("Could not load encrypted curriculum (" + res.status + ").");
    encryptedEnvelope = await res.json();
    return encryptedEnvelope;
  }

  async function deriveRawKey(passphrase, env) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
      "raw",
      enc.encode(passphrase),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const bits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: b64ToBytes(env.salt),
        iterations: env.iter,
        hash: "SHA-256"
      },
      baseKey,
      256
    );
    return new Uint8Array(bits);
  }

  async function decryptWithRawKey(rawKeyBytes, env) {
    const aesKey = await crypto.subtle.importKey(
      "raw",
      rawKeyBytes,
      { name: "AES-GCM" },
      false,
      ["decrypt"]
    );
    const plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64ToBytes(env.iv) },
      aesKey,
      b64ToBytes(env.ct)
    );
    const jsonText = new TextDecoder().decode(plainBuf);
    return JSON.parse(jsonText);
  }

  async function tryAutoUnlock() {
    const cached = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(PERSIST_KEY);
    if (!cached) return false;
    try {
      const env = await fetchEnvelope();
      const data = await decryptWithRawKey(b64ToBytes(cached), env);
      bootApp(data);
      return true;
    } catch (_) {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(PERSIST_KEY);
      return false;
    }
  }

  function setAuthStatus(msg, tone) {
    const st = $("auth-status");
    st.textContent = msg || "";
    st.classList.remove("is-error", "is-ok");
    if (tone === "error") st.classList.add("is-error");
    if (tone === "ok") st.classList.add("is-ok");
  }

  /* =================================================================== */
  /* CLOUDFLARE TURNSTILE CAPTCHA GATE                                   */
  /* =================================================================== */
  const CLOUDFLARE_TURNSTILE_SITE_KEY = "0x4AAAAAAGoEcCoue2RDWhKv";
  const TURNSTILE_VERIFY_ENDPOINT = "/api/v1/verify-turnstile";
  const LOCKED_TITLE = "Bits for Brains";
  const UNLOCKED_TITLE = "The Microscope Curriculum — Mechanistic Interpretability | Bits for Brains";

  const isLocalPreviewHost = (function () {
    const proto = window.location.protocol;
    const host = window.location.hostname || "";
    return (
      proto === "file:" ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.indexOf("192.168.") === 0 ||
      host.indexOf("10.") === 0
    );
  })();

  let cfState = "idle"; // idle | checking | verified
  let cfWidgetId = null;
  let turnstileScriptLoading = false;

  function setLocalCheckboxIcon(mode) {
    const icon = $("auth-cf-checkbox-icon");
    if (!icon) return;
    while (icon.firstChild) icon.removeChild(icon.firstChild);
    if (mode === "spinner") {
      const sp = document.createElement("span");
      sp.className = "cf-spinner";
      icon.appendChild(sp);
    } else if (mode === "check") {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("width", "14");
      svg.setAttribute("height", "14");
      svg.setAttribute("viewBox", "0 0 14 14");
      svg.setAttribute("fill", "none");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", "M2.5 7.4L5.6 10.5L11.5 3.6");
      path.setAttribute("stroke", "currentColor");
      path.setAttribute("stroke-width", "2");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      svg.appendChild(path);
      icon.appendChild(svg);
    }
  }

  function ensureTurnstileScriptLoaded() {
    if (isLocalPreviewHost || turnstileScriptLoading || typeof window.turnstile !== "undefined") return;
    turnstileScriptLoading = true;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = function () { mountAuthCaptcha(); };
    script.onerror = function () {
      turnstileScriptLoading = false;
      setAuthStatus("Verification failed to load. Refresh to try again.", "error");
    };
    document.head.appendChild(script);
  }

  function mountAuthCaptcha() {
    const widgetEl = $("auth-turnstile-widget");
    const localBox = $("auth-captcha-local");
    const tokenInput = $("auth-turnstile-token");
    if (!widgetEl || !localBox) return;

    if (isLocalPreviewHost) {
      widgetEl.hidden = true;
      localBox.hidden = false;
      return;
    }

    localBox.hidden = true;
    widgetEl.hidden = false;
    if (typeof window.turnstile === "undefined") {
      ensureTurnstileScriptLoaded();
      setTimeout(mountAuthCaptcha, 180);
      return;
    }
    if (cfWidgetId !== null) return;

    cfWidgetId = window.turnstile.render(widgetEl, {
      sitekey: CLOUDFLARE_TURNSTILE_SITE_KEY,
      theme: "light",
      size: "flexible",
      callback: function (token) {
        cfState = "verified";
        if (tokenInput) tokenInput.value = token || "";
        const st = $("auth-status");
        if (st && st.classList.contains("is-error")) setAuthStatus("", null);
      },
      "expired-callback": function () {
        cfState = "idle";
        if (tokenInput) tokenInput.value = "";
      },
      "error-callback": function () {
        cfState = "idle";
        if (tokenInput) tokenInput.value = "";
        setAuthStatus("Verification failed. Please try again.", "error");
      }
    });
  }

  function resetAuthCaptcha() {
    cfState = "idle";
    const tokenInput = $("auth-turnstile-token");
    if (tokenInput) tokenInput.value = "";

    if (!isLocalPreviewHost && cfWidgetId !== null && typeof window.turnstile !== "undefined") {
      try { window.turnstile.reset(cfWidgetId); } catch (_) {}
      return;
    }

    const localBox = $("auth-captcha-local");
    const btn = $("auth-cf-checkbox-btn");
    const txt = $("auth-cf-verify-text");
    if (localBox) localBox.classList.remove("is-verified", "is-error");
    if (btn) btn.setAttribute("aria-checked", "false");
    if (txt) txt.textContent = "Verify you are human";
    setLocalCheckboxIcon("empty");
  }

  function triggerLocalCaptcha() {
    if (!isLocalPreviewHost || cfState !== "idle") return;
    const localBox = $("auth-captcha-local");
    const btn = $("auth-cf-checkbox-btn");
    const txt = $("auth-cf-verify-text");
    const tokenInput = $("auth-turnstile-token");
    cfState = "checking";
    if (localBox) localBox.classList.remove("is-error");
    if (txt) txt.textContent = "Verifying...";
    setLocalCheckboxIcon("spinner");

    setTimeout(() => {
      if (cfState !== "checking") return;
      cfState = "verified";
      if (localBox) localBox.classList.add("is-verified");
      if (btn) btn.setAttribute("aria-checked", "true");
      if (txt) txt.textContent = "Success";
      setLocalCheckboxIcon("check");
      if (tokenInput) tokenInput.value = "local-turnstile-verified-" + Date.now();
      const st = $("auth-status");
      if (st && st.classList.contains("is-error")) setAuthStatus("", null);
    }, 260);
  }

  async function verifyTurnstileServerSide(token, honeypot) {
    const res = await fetch(TURNSTILE_VERIFY_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        "cf-turnstile-response": token,
        website: honeypot || ""
      })
    });
    let payload = null;
    try {
      payload = await res.json();
    } catch (_) {
      payload = null;
    }
    if (!res.ok || !payload || !payload.ok) {
      const msg = (payload && payload.error) || "Verification failed. Please try again.";
      throw new Error(msg);
    }
  }

  function shakeAuthCard(authCard) {
    if (!authCard) return;
    authCard.classList.remove("is-shaking");
    void authCard.offsetWidth;
    authCard.classList.add("is-shaking");
  }

  function initAuthGate() {
    const form = $("auth-form");
    const pwInput = $("auth-password");
    const visBtn = $("auth-toggle-vis");
    const rememberCb = $("auth-remember-check");
    const submitBtn = $("auth-submit");
    const authCard = document.querySelector(".auth-card");
    const localBox = $("auth-captcha-local");
    const localBtn = $("auth-cf-checkbox-btn");
    const tokenInput = $("auth-turnstile-token");
    const websiteInput = $("auth-website");

    visBtn.addEventListener("click", () => {
      const showing = pwInput.type === "text";
      pwInput.type = showing ? "password" : "text";
      visBtn.textContent = showing ? "Show" : "Hide";
      visBtn.setAttribute("aria-pressed", showing ? "false" : "true");
    });

    if (localBtn) {
      localBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        triggerLocalCaptcha();
      });
    }
    if (localBox) {
      localBox.addEventListener("click", () => {
        triggerLocalCaptcha();
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const pw = pwInput.value;
      if (!pw) {
        setAuthStatus("Enter passphrase.", "error");
        shakeAuthCard(authCard);
        return;
      }

      const honeypot = websiteInput ? websiteInput.value.trim() : "";
      if (honeypot) {
        setAuthStatus("Verification failed.", "error");
        return;
      }

      const liveToken = (!isLocalPreviewHost && cfWidgetId !== null && typeof window.turnstile !== "undefined" && typeof window.turnstile.getResponse === "function")
        ? (window.turnstile.getResponse(cfWidgetId) || (tokenInput ? tokenInput.value : ""))
        : (tokenInput ? tokenInput.value : "");

      if (!liveToken || (isLocalPreviewHost && cfState !== "verified")) {
        if (isLocalPreviewHost && localBox) localBox.classList.add("is-error");
        setAuthStatus("Complete verification to continue.", "error");
        shakeAuthCard(authCard);
        return;
      }

      submitBtn.disabled = true;
      setAuthStatus("Verifying...", null);

      try {
        if (!isLocalPreviewHost) {
          await verifyTurnstileServerSide(liveToken, honeypot);
        }
      } catch (verifyErr) {
        resetAuthCaptcha();
        setAuthStatus(verifyErr && verifyErr.message ? verifyErr.message : "Verification failed. Please try again.", "error");
        shakeAuthCard(authCard);
        submitBtn.disabled = false;
        return;
      }

      try {
        const env = await fetchEnvelope();
        const rawKey = await deriveRawKey(pw, env);
        const data = await decryptWithRawKey(rawKey, env);

        const encodedKey = bytesToB64(rawKey);
        sessionStorage.setItem(SESSION_KEY, encodedKey);
        if (rememberCb.checked) {
          localStorage.setItem(PERSIST_KEY, encodedKey);
        } else {
          localStorage.removeItem(PERSIST_KEY);
        }
        pwInput.value = "";
        resetAuthCaptcha();
        setAuthStatus("Signed in.", "ok");
        bootApp(data);
      } catch (_) {
        resetAuthCaptcha();
        setAuthStatus("Incorrect passphrase.", "error");
        shakeAuthCard(authCard);
        pwInput.select();
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  function lockSession() {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(PERSIST_KEY);
    curriculum = null;
    document.title = LOCKED_TITLE;
    $("app-shell").hidden = true;
    $("auth-gate").hidden = false;
    mountAuthCaptcha();
    resetAuthCaptcha();
    setAuthStatus("Signed out.", null);
    $("auth-password").focus();
  }

  /* =================================================================== */
  /* APP BOOTSTRAP & INDEXING                                            */
  /* =================================================================== */
  function bootApp(data) {
    document.title = UNLOCKED_TITLE;
    curriculum = data;
    flatCards = [];
    cardById = {};
    trackById = {};

    data.tracks.forEach((track) => {
      trackById[track.id] = track;
      track.cards.forEach((card, idx) => {
        const enriched = Object.assign({}, card, {
          trackId: track.id,
          trackNum: track.num,
          trackTitle: track.title,
          level: track.level,
          indexInTrack: idx,
          globalIndex: flatCards.length
        });
        flatCards.push(enriched);
        cardById[enriched.id] = enriched;
      });
    });

    if (!cardById[progress.activeCardId]) {
      progress.activeCardId = flatCards[0].id;
    }

    $("auth-gate").hidden = true;
    $("app-shell").hidden = false;

    applyPreferences();
    renderSidebar("");
    renderActiveCard();
    renderMap();
    renderReviewDeck();
    renderGlossary("");
    updateGlobalStats();
  }

  function applyPreferences() {
    document.body.classList.toggle("is-focus-mode", Boolean(progress.focusMode));
    const focusBtn = $("btn-focus-mode");
    if (focusBtn) focusBtn.setAttribute("aria-pressed", progress.focusMode ? "true" : "false");

    const mathBtn = $("btn-math-mode");
    if (mathBtn) mathBtn.setAttribute("aria-pressed", progress.mathAlwaysOpen ? "true" : "false");
  }

  /* =================================================================== */
  /* SIDEBAR RENDERING                                                   */
  /* =================================================================== */
  function renderSidebar(query) {
    if (!curriculum) return;
    const nav = $("sidebar-track-list");
    nav.textContent = "";
    const q = (query || "").trim().toLowerCase();
    let totalMatches = 0;

    curriculum.tracks.forEach((track) => {
      const matchedCards = track.cards.filter((c) => {
        if (!q) return true;
        return (
          c.id.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.hook.toLowerCase().includes(q) ||
          track.title.toLowerCase().includes(q) ||
          track.level.toLowerCase().includes(q)
        );
      });
      if (q && matchedCards.length === 0) return;
      totalMatches += matchedCards.length;

      const doneInTrack = track.cards.filter((c) => progress.completed[c.id]).length;
      const group = document.createElement("div");
      group.className = "sidebar-track-group";

      const ul = document.createElement("ul");
      ul.className = "sidebar-card-list";

      const activeCard = cardById[progress.activeCardId];
      const isCurrentTrack = activeCard && activeCard.trackId === track.id;
      let collapsed = !q && !isCurrentTrack && track.num > 2;
      ul.hidden = collapsed;

      const headBtn = document.createElement("button");
      headBtn.type = "button";
      headBtn.className = "sidebar-track-btn";
      headBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");

      const leftSpan = document.createElement("span");
      leftSpan.className = "sidebar-track-title";
      const numSpan = document.createElement("span");
      numSpan.className = "sidebar-track-num";
      numSpan.textContent = "T" + track.num;
      leftSpan.appendChild(numSpan);
      leftSpan.appendChild(document.createTextNode(track.title));

      const rightWrap = document.createElement("span");
      rightWrap.className = "sidebar-track-right";
      const countSpan = document.createElement("span");
      countSpan.className = "sidebar-track-count";
      countSpan.textContent = doneInTrack + "/" + track.cards.length;
      const chev = document.createElement("span");
      chev.className = "sidebar-track-chevron";
      chev.setAttribute("aria-hidden", "true");
      chev.textContent = collapsed ? "▸" : "▾";
      rightWrap.appendChild(countSpan);
      rightWrap.appendChild(chev);

      headBtn.appendChild(leftSpan);
      headBtn.appendChild(rightWrap);

      headBtn.addEventListener("click", () => {
        collapsed = !collapsed;
        ul.hidden = collapsed;
        headBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
        chev.textContent = collapsed ? "▸" : "▾";
      });

      matchedCards.forEach((c) => {
        const li = document.createElement("li");
        const isDone = Boolean(progress.completed[c.id]);
        const isActive = c.id === progress.activeCardId;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sidebar-card-btn" + (isActive ? " is-active" : "") + (isDone ? " is-done" : "");
        btn.setAttribute("data-card-id", c.id);

        const dot = document.createElement("span");
        dot.className = "card-dot";
        dot.textContent = isDone ? "✓" : "";

        const label = document.createElement("span");
        label.textContent = c.id + " · " + c.title;

        btn.appendChild(dot);
        btn.appendChild(label);
        btn.addEventListener("click", () => {
          openCard(c.id);
          closeMobileSidebar();
        });
        li.appendChild(btn);
        ul.appendChild(li);
      });

      group.appendChild(headBtn);
      group.appendChild(ul);
      nav.appendChild(group);
    });

    if (totalMatches === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-search-state";
      const msg = document.createElement("span");
      msg.textContent = 'No cards match "' + query.trim() + '".';
      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "quiz-retry-btn";
      clearBtn.textContent = "Clear filter";
      clearBtn.addEventListener("click", () => {
        $("sidebar-search").value = "";
        renderSidebar("");
      });
      empty.appendChild(msg);
      empty.appendChild(clearBtn);
      nav.appendChild(empty);
    }
  }

  /* =================================================================== */
  /* ACTIVE CARD RENDERING                                               */
  /* =================================================================== */
  function openCard(cardId) {
    if (!cardById[cardId]) return;
    progress.activeCardId = cardId;
    saveProgress();
    switchView("study");
    renderActiveCard();
    renderSidebar($("sidebar-search").value);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderActiveCard() {
    if (!curriculum) return;
    const card = cardById[progress.activeCardId];
    if (!card) return;
    const track = trackById[card.trackId];

    $("card-track-eyebrow").textContent = "Track " + card.trackNum + " · " + card.trackTitle;
    $("card-level-badge").textContent = card.level;
    $("card-time-pill").textContent = card.time;
    $("card-number").textContent = card.id;
    $("card-title").textContent = card.title;
    $("card-hook").textContent = card.hook;

    const isDone = Boolean(progress.completed[card.id]);
    const statusTag = $("card-status-tag");
    statusTag.textContent = isDone ? "Mastered ✓" : "In Progress";
    statusTag.classList.toggle("is-done", isDone);

    const bmBtn = $("btn-bookmark-card");
    const isBm = Boolean(progress.bookmarks[card.id]);
    bmBtn.setAttribute("aria-pressed", isBm ? "true" : "false");
    bmBtn.textContent = isBm ? "Saved ★" : "Save";

    // Track 5-card Stepper
    const stepper = $("track-stepper");
    stepper.textContent = "";
    track.cards.forEach((tc) => {
      const done = Boolean(progress.completed[tc.id]);
      const cur = tc.id === card.id;
      const seg = document.createElement("button");
      seg.type = "button";
      seg.className = "stepper-seg" + (cur ? " is-active" : "") + (done ? " is-done" : "");
      seg.title = tc.id + " — " + tc.title;
      const num = document.createElement("span");
      num.textContent = tc.id;
      seg.appendChild(num);
      if (done) {
        const chk = document.createElement("span");
        chk.className = "stepper-seg-check";
        chk.textContent = "✓";
        seg.appendChild(chk);
      }
      const lbl = document.createElement("span");
      lbl.className = "stepper-seg-label";
      lbl.textContent = tc.title;
      seg.appendChild(lbl);
      seg.addEventListener("click", () => openCard(tc.id));
      stepper.appendChild(seg);
    });

    // Mandatory Interactive Visual Lab
    $("lab-heading").textContent = card.labTitle;
    $("lab-prompt").textContent = card.labPrompt;
    $("lab-caption").textContent = card.labCaption;
    window.B4BLabs.mount(card.labId, $("lab-mount"));

    // Core Mental Model Micro-Blocks
    const intList = $("card-intuition-list");
    intList.textContent = "";
    card.intuition.forEach((item, idx) => {
      const box = document.createElement("div");
      box.className = "intuition-item";
      const head = document.createElement("div");
      head.className = "intuition-item-head";
      const num = document.createElement("span");
      num.className = "intuition-num";
      num.textContent = "0" + (idx + 1);
      const lbl = document.createElement("span");
      lbl.className = "intuition-label";
      lbl.textContent = item.label;
      head.appendChild(num);
      head.appendChild(lbl);

      const p = document.createElement("p");
      p.className = "intuition-text";
      p.textContent = item.text;
      box.appendChild(head);
      box.appendChild(p);
      intList.appendChild(box);
    });

    // Native-Basis Empirical Lens
    $("card-lens-body").textContent = card.lens;

    // Math Drawer
    $("math-title-preview").textContent = card.math.preview;
    $("card-formula").textContent = card.math.formula;
    const legendEl = $("card-math-legend");
    legendEl.textContent = "";
    card.math.legend.forEach((lg) => {
      const row = document.createElement("div");
      row.className = "legend-item";
      const sym = document.createElement("span");
      sym.className = "legend-sym";
      sym.textContent = lg.sym;
      const desc = document.createElement("span");
      desc.textContent = lg.desc;
      row.appendChild(sym);
      row.appendChild(desc);
      legendEl.appendChild(row);
    });
    $("card-math-walkthrough").textContent = card.math.walkthrough;
    setMathDrawerOpen(Boolean(progress.mathAlwaysOpen));

    // Quiz
    renderQuiz(card);

    // Strategic Reading Break (shown only on curated pause cards)
    const rbBox = $("reading-break-box");
    const rbList = $("reading-break-list");
    if (rbBox && rbList) {
      rbList.textContent = "";
      if (card.readingBreak && Array.isArray(card.readingBreak.items) && card.readingBreak.items.length > 0) {
        $("reading-break-heading").textContent = card.readingBreak.title || "Recommended Reading";
        $("reading-break-note").textContent = card.readingBreak.note || "";
        card.readingBreak.items.forEach((item) => {
          const entry = document.createElement("div");
          entry.className = "reading-item";

          const top = document.createElement("div");
          top.className = "reading-item-top";
          const tag = document.createElement("span");
          tag.className = "reading-tag";
          tag.textContent = item.tag || "Reading";
          const meta = document.createElement("span");
          meta.className = "reading-meta";
          meta.textContent = item.meta || "";
          top.appendChild(tag);
          top.appendChild(meta);

          const link = document.createElement("a");
          link.className = "reading-link";
          link.href = item.url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = item.title + " ↗";

          const snip = document.createElement("p");
          snip.className = "reading-snippet";
          snip.textContent = item.snippet;

          entry.appendChild(top);
          entry.appendChild(link);
          entry.appendChild(snip);
          rbList.appendChild(entry);
        });
        rbBox.hidden = false;
      } else {
        rbBox.hidden = true;
      }
    }

    // Personal Field Notes
    const notesInput = $("card-notes-input");
    const savedNote = progress.notes[card.id] || "";
    notesInput.value = savedNote;
    $("notes-saved-indicator").textContent = savedNote ? "Saved" : "";
    $("notes-body").hidden = !savedNote;
    $("btn-notes-toggle").setAttribute("aria-expanded", savedNote ? "true" : "false");

    // Primary Sources (clickable links when URL provided)
    const srcEl = $("card-sources");
    srcEl.textContent = "";
    card.sources.forEach((s) => {
      if (typeof s === "object" && s && s.url) {
        const a = document.createElement("a");
        a.className = "source-chip";
        a.href = s.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = s.label + " ↗";
        srcEl.appendChild(a);
      } else {
        const chip = document.createElement("span");
        chip.className = "source-chip";
        chip.textContent = typeof s === "string" ? s : s.label;
        srcEl.appendChild(chip);
      }
    });

    // Welcome strip for first-time learners on Card 1.1
    const welcome = $("welcome-strip");
    if (welcome) {
      const doneTotal = Object.keys(progress.completed).filter((k) => progress.completed[k]).length;
      welcome.hidden = !(card.id === "1.1" && doneTotal === 0 && !progress.welcomeDismissed);
    }

    // Prev / Complete / Next Footer
    const prevBtn = $("btn-prev-card");
    const nextBtn = $("btn-next-card");
    const compBtn = $("btn-mark-complete");
    prevBtn.disabled = card.globalIndex === 0;
    const isLast = card.globalIndex === flatCards.length - 1;
    nextBtn.disabled = false;
    nextBtn.textContent = isLast ? "Take Final Capstone →" : "Next Card →";
    compBtn.textContent = isDone ? "Completed ✓" : "Mark Complete";
    compBtn.classList.toggle("is-completed", isDone);
  }

  function setMathDrawerOpen(open) {
    $("math-content").hidden = !open;
    $("btn-math-toggle").setAttribute("aria-expanded", open ? "true" : "false");
    const chev = document.querySelector(".math-chevron");
    if (chev) chev.textContent = open ? "−" : "+";
  }

  function awardCardXpOnce(card) {
    if (!progress.xpAwarded) progress.xpAwarded = {};
    if (progress.xpAwarded[card.id]) return false;
    progress.xpAwarded[card.id] = true;
    progress.xp = (progress.xp || 0) + card.xp;
    return true;
  }

  function renderQuiz(card) {
    $("quiz-xp-tag").textContent = "+" + card.xp + " XP";
    $("quiz-question").textContent = card.quiz.q;
    const optsEl = $("quiz-options");
    optsEl.textContent = "";
    const fb = $("quiz-feedback");
    const prevChoice = progress.quizAnswers[card.id];
    const letters = ["A", "B", "C", "D"];

    card.quiz.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-opt-btn";
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", prevChoice === idx ? "true" : "false");

      const ltr = document.createElement("span");
      ltr.className = "quiz-opt-letter";
      ltr.textContent = letters[idx] || String(idx + 1);
      const txt = document.createElement("span");
      txt.textContent = optText;
      btn.appendChild(ltr);
      btn.appendChild(txt);

      if (typeof prevChoice === "number") {
        if (idx === card.quiz.answer) btn.classList.add("is-correct");
        else if (idx === prevChoice) btn.classList.add("is-wrong");
      }

      btn.addEventListener("click", () => handleQuizAnswer(card, idx));
      optsEl.appendChild(btn);
    });

    if (typeof prevChoice === "number") {
      showQuizFeedback(card, prevChoice === card.quiz.answer);
    } else {
      fb.hidden = true;
      fb.textContent = "";
    }
  }

  function handleQuizAnswer(card, chosenIdx) {
    const correct = chosenIdx === card.quiz.answer;
    progress.quizAnswers[card.id] = chosenIdx;

    if (correct) {
      delete progress.missed[card.id];
      progress.completed[card.id] = true;
      const earned = awardCardXpOnce(card);
      showToast(earned ? "Card " + card.id + " mastered · +" + card.xp + " XP" : "Card " + card.id + " verified");
    } else {
      progress.missed[card.id] = true;
      showToast("Added Card " + card.id + " to your Review Deck");
    }

    saveProgress();
    renderQuiz(card);
    updateGlobalStats();
    renderSidebar($("sidebar-search").value);
    renderMap();
    renderReviewDeck();

    const isDone = Boolean(progress.completed[card.id]);
    const compBtn = $("btn-mark-complete");
    compBtn.textContent = isDone ? "Completed ✓" : "Mark Complete";
    compBtn.classList.toggle("is-completed", isDone);
    const statusTag = $("card-status-tag");
    statusTag.textContent = isDone ? "Mastered ✓" : "In Progress";
    statusTag.classList.toggle("is-done", isDone);
  }

  function showQuizFeedback(card, correct) {
    const fb = $("quiz-feedback");
    fb.hidden = false;
    fb.className = "quiz-feedback " + (correct ? "is-correct" : "is-wrong");
    fb.textContent = "";
    const msg = document.createElement("div");
    msg.textContent = (correct ? "Correct — " : "Not quite — ") + card.quiz.explain;
    fb.appendChild(msg);

    const retryBtn = document.createElement("button");
    retryBtn.type = "button";
    retryBtn.id = "btn-quiz-retry";
    retryBtn.className = "quiz-retry-btn";
    retryBtn.textContent = "Retry Check";
    retryBtn.addEventListener("click", () => {
      delete progress.quizAnswers[card.id];
      saveProgress();
      renderQuiz(card);
      updateGlobalStats();
    });
    fb.appendChild(retryBtn);
  }

  /* =================================================================== */
  /* CURRICULUM MAP, REVIEW DECK & GLOSSARY                              */
  /* =================================================================== */
  function computeRank(doneCount) {
    if (doneCount >= 36) return "Active Researcher";
    if (doneCount >= 26) return "Causal Auditor";
    if (doneCount >= 16) return "Circuit Tracer";
    if (doneCount >= 8) return "Microscopist";
    return "Apprentice";
  }

  function updateGlobalStats() {
    if (!curriculum) return;
    const total = flatCards.length;
    const doneCount = flatCards.filter((c) => progress.completed[c.id]).length;
    const pct = Math.round((doneCount / total) * 100);

    $("header-progress-text").textContent = doneCount + "/" + total;
    $("header-progress-bar").style.width = pct + "%";
    const arc = $("header-progress-arc");
    if (arc) {
      const circ = 50.26;
      arc.setAttribute("stroke-dashoffset", (circ * (1 - doneCount / total)).toFixed(2));
    }

    $("sidebar-mastered").textContent = doneCount + " / " + total;
    $("sidebar-xp").textContent = String(progress.xp || 0);
    $("sidebar-streak").textContent = (progress.streak || 1) + "d";

    const reviewIds = getReviewCardIds();
    const badge = $("review-badge");
    badge.textContent = String(reviewIds.length);
    badge.hidden = reviewIds.length === 0;

    // Map KPIs
    $("map-kpi-pct").textContent = pct + "%";
    $("map-kpi-cards").textContent = doneCount + " of " + total + " cards";
    $("map-kpi-rank").textContent = computeRank(doneCount);
    $("map-kpi-xp").textContent = (progress.xp || 0) + " XP earned";

    const answeredIds = Object.keys(progress.quizAnswers);
    const correctIds = answeredIds.filter((id) => cardById[id] && progress.quizAnswers[id] === cardById[id].quiz.answer);
    $("map-kpi-acc").textContent = answeredIds.length ? Math.round((correctIds.length / answeredIds.length) * 100) + "%" : "—";
    $("map-kpi-quizzes").textContent = answeredIds.length + " checks answered";
    $("map-kpi-review").textContent = String(reviewIds.length);
  }

  function renderMap() {
    if (!curriculum) return;
    const mount = $("map-tracks-grid");
    mount.textContent = "";

    curriculum.tracks.forEach((track) => {
      const done = track.cards.filter((c) => progress.completed[c.id]).length;
      const pct = Math.round((done / track.cards.length) * 100);

      const card = document.createElement("article");
      card.className = "map-track-card";

      const head = document.createElement("div");
      head.className = "map-track-head";
      const hLeft = document.createElement("div");
      const ey = document.createElement("span");
      ey.className = "eyebrow";
      ey.textContent = "Track " + track.num + " · " + track.level;
      const h2 = document.createElement("h2");
      h2.className = "map-track-title";
      h2.textContent = track.title;
      hLeft.appendChild(ey);
      hLeft.appendChild(h2);

      const pill = document.createElement("span");
      pill.className = "meta-mono-pill";
      pill.textContent = done + "/" + track.cards.length;
      head.appendChild(hLeft);
      head.appendChild(pill);

      const desc = document.createElement("p");
      desc.className = "map-track-desc";
      desc.textContent = track.summary;

      const bar = document.createElement("div");
      bar.className = "map-track-bar";
      const fill = document.createElement("div");
      fill.className = "map-track-bar-fill";
      fill.style.width = pct + "%";
      bar.appendChild(fill);

      const list = document.createElement("div");
      list.className = "map-card-pills";
      track.cards.forEach((c) => {
        const isDone = Boolean(progress.completed[c.id]);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "map-card-row-btn";
        const left = document.createElement("span");
        left.className = "map-card-row-left";
        const dot = document.createElement("span");
        dot.className = "card-dot";
        if (isDone) {
          dot.style.backgroundColor = "#2F6F58";
          dot.style.borderColor = "#2F6F58";
          dot.style.color = "#FFFFFF";
          dot.textContent = "✓";
        }
        const titleSpan = document.createElement("span");
        titleSpan.className = "map-card-row-title";
        titleSpan.textContent = c.id + " · " + c.title;
        left.appendChild(dot);
        left.appendChild(titleSpan);

        const timeSpan = document.createElement("span");
        timeSpan.className = "meta-mono-pill";
        timeSpan.textContent = c.time;

        btn.appendChild(left);
        btn.appendChild(timeSpan);
        btn.addEventListener("click", () => openCard(c.id));
        list.appendChild(btn);
      });

      card.appendChild(head);
      card.appendChild(desc);
      card.appendChild(bar);
      card.appendChild(list);
      mount.appendChild(card);
    });
  }

  function getReviewCardIds() {
    const set = new Set([
      ...Object.keys(progress.bookmarks).filter((k) => progress.bookmarks[k]),
      ...Object.keys(progress.missed).filter((k) => progress.missed[k])
    ]);
    return Array.from(set).filter((id) => Boolean(cardById[id]));
  }

  function renderReviewDeck() {
    if (!curriculum) return;
    const mount = $("review-deck-mount");
    mount.textContent = "";
    const ids = getReviewCardIds();

    if (ids.length === 0) {
      const empty = document.createElement("div");
      empty.className = "review-empty";
      empty.textContent = "Your review queue is clear. Bookmark any card with 'Save' or miss a quiz check to queue spaced retrieval here.";
      mount.appendChild(empty);
      return;
    }

    ids.forEach((id) => {
      const c = cardById[id];
      const item = document.createElement("div");
      item.className = "review-item-card";
      const left = document.createElement("div");
      const tag = document.createElement("span");
      tag.className = "eyebrow";
      tag.textContent = (progress.missed[id] ? "Missed Check · " : "") + (progress.bookmarks[id] ? "Bookmarked · " : "") + "Track " + c.trackNum;
      const h3 = document.createElement("h3");
      h3.style.fontFamily = "var(--font-serif)";
      h3.style.fontSize = "1.12rem";
      h3.style.marginTop = "0.18rem";
      h3.textContent = c.id + " · " + c.title;
      left.appendChild(tag);
      left.appendChild(h3);

      const right = document.createElement("div");
      right.style.display = "flex";
      right.style.gap = "0.5rem";
      const goBtn = document.createElement("button");
      goBtn.type = "button";
      goBtn.className = "btn-primary";
      goBtn.textContent = "Review Card →";
      goBtn.addEventListener("click", () => openCard(id));
      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "btn-secondary";
      clearBtn.textContent = "Dismiss";
      clearBtn.addEventListener("click", () => {
        delete progress.bookmarks[id];
        delete progress.missed[id];
        saveProgress();
        renderReviewDeck();
        updateGlobalStats();
        if (progress.activeCardId === id) renderActiveCard();
      });
      right.appendChild(clearBtn);
      right.appendChild(goBtn);

      item.appendChild(left);
      item.appendChild(right);
      mount.appendChild(item);
    });
  }

  function renderGlossary(query) {
    if (!curriculum) return;
    const grid = $("glossary-grid");
    grid.textContent = "";
    const q = (query || "").trim().toLowerCase();

    const items = curriculum.glossary.filter((g) => {
      if (!q) return true;
      return g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q) || g.card.includes(q);
    });

    if (items.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-search-state";
      const msg = document.createElement("span");
      msg.textContent = 'No glossary terms match "' + query.trim() + '".';
      const clr = document.createElement("button");
      clr.type = "button";
      clr.className = "quiz-retry-btn";
      clr.textContent = "Clear search";
      clr.addEventListener("click", () => {
        $("glossary-search").value = "";
        renderGlossary("");
      });
      empty.appendChild(msg);
      empty.appendChild(clr);
      grid.appendChild(empty);
      return;
    }

    items.forEach((g) => {
      const box = document.createElement("article");
      box.className = "glossary-card";
      const term = document.createElement("h2");
      term.className = "glossary-term";
      term.textContent = g.term;
      const def = document.createElement("p");
      def.className = "glossary-def";
      def.textContent = g.def;
      const jump = document.createElement("button");
      jump.type = "button";
      jump.className = "glossary-jump";
      jump.textContent = "Explore in Card " + g.card + " →";
      jump.addEventListener("click", () => openCard(g.card));
      box.appendChild(term);
      box.appendChild(def);
      box.appendChild(jump);
      grid.appendChild(box);
    });
  }

  /* =================================================================== */
  /* VIEW SWITCHING, TIMER, PLACEMENT & BACKUP MODALS                    */
  /* =================================================================== */
  function renderCapstone() {
    if (!curriculum || !window.B4BCapstone) return;
    const mount = $("capstone-mount");
    if (!mount) return;
    window.B4BCapstone.render(mount, progress, {
      totalCards: flatCards.length,
      onSave: () => {
        saveProgress();
        updateGlobalStats();
      },
      onToast: showToast,
      onOpenCard: (id) => openCard(id)
    });
  }

  function switchView(viewName) {
    activeView = viewName;
    ["study", "map", "review", "glossary", "capstone"].forEach((v) => {
      const sec = $("view-" + v);
      if (sec) sec.hidden = v !== viewName;
      const tab = $("tab-" + v);
      if (tab) {
        tab.classList.toggle("is-active", v === viewName);
        tab.setAttribute("aria-selected", v === viewName ? "true" : "false");
      }
    });
    if (viewName === "map") renderMap();
    if (viewName === "review") renderReviewDeck();
    if (viewName === "capstone") renderCapstone();
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function toggleTimer() {
    const pill = $("timer-pill");
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
      pill.classList.remove("is-running");
      return;
    }
    pill.classList.add("is-running");
    timerInterval = setInterval(() => {
      timerRemaining--;
      if (timerRemaining <= 0) {
        clearInterval(timerInterval);
        timerInterval = null;
        pill.classList.remove("is-running");
        timerRemaining = timerDurations[timerIdx];
        showToast("Focus sprint complete — take a 3-minute visual break.");
      }
      $("timer-display").textContent = formatTime(timerRemaining);
    }, 1000);
  }

  function cycleTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
      $("timer-pill").classList.remove("is-running");
    }
    timerIdx = (timerIdx + 1) % timerDurations.length;
    timerRemaining = timerDurations[timerIdx];
    $("timer-display").textContent = formatTime(timerRemaining);
    showToast("Sprint timer set to " + Math.round(timerRemaining / 60) + " min");
  }

  const PLACEMENT_QS = [
    { id: "math", q: "1. How comfortable are you with vectors (coordinate lists), dot products and matrices?", opts: ["Brand new to me", "Need a quick refresher", "Very comfortable"] },
    { id: "tf", q: "2. Have you studied how a Transformer's attention heads and residual stream work?", opts: ["No", "Basic idea only", "Yes, in code"] },
    { id: "sae", q: "3. Are you familiar with Superposition, Sparse Autoencoders and SwiGLU sign quadrants?", opts: ["No", "Heard the terms", "Yes, in practice"] },
    { id: "causal", q: "4. Have you run activation patching or counterfactual swap experiments on a model?", opts: ["Not yet", "Once or twice", "Regularly"] }
  ];
  const placementScores = { math: 0, tf: 0, sae: 0, causal: 0 };

  function openPlacementModal() {
    const mount = $("placement-questions");
    mount.textContent = "";
    PLACEMENT_QS.forEach((pq) => {
      const box = document.createElement("div");
      box.className = "placement-q";
      const lbl = document.createElement("span");
      lbl.className = "placement-q-label";
      lbl.textContent = pq.q;
      const row = document.createElement("div");
      row.className = "placement-choice-row";
      const btns = [];
      pq.opts.forEach((txt, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "lab-chip-btn" + (placementScores[pq.id] === idx ? " is-active" : "");
        b.textContent = txt;
        b.addEventListener("click", () => {
          placementScores[pq.id] = idx;
          btns.forEach((x) => x.classList.toggle("is-active", x === b));
        });
        btns.push(b);
        row.appendChild(b);
      });
      box.appendChild(lbl);
      box.appendChild(row);
      mount.appendChild(box);
    });
    $("placement-result").hidden = true;
    $("btn-placement-go").hidden = true;
    $("placement-modal").hidden = false;
  }

  function evaluatePlacement() {
    let recId = "1.1";
    let msg = "Recommended Start: Track 1 (How to Look Inside an AI) — starts from zero background with visual labs before introducing math step by step.";
    if (placementScores.math === 2 && placementScores.tf < 2) {
      recId = "4.1";
      msg = "Recommended Start: Track 4 (Inside a Modern Language Model) — skip introductory vectors and go straight to tokens, the shared whiteboard, attention heads and SwiGLU.";
    } else if (placementScores.tf === 2 && placementScores.sae < 2) {
      recId = "5.1";
      msg = "Recommended Start: Track 5 (Reading Real Neurons Directly) — jump into activation spikes, SwiGLU sign splitting, comma checkpoints and logit lens (Cammarata, 2026; Tigges et al., 2026).";
    } else if (placementScores.sae === 2 && placementScores.causal < 2) {
      recId = "7.1";
      msg = "Recommended Start: Track 7 (Testing Cause and Effect) — focus on activation patching, counterfactual swaps, backup circuits and calibrated screening.";
    } else if (placementScores.causal === 2) {
      recId = "8.1";
      msg = "Recommended Start: Track 8 (Doing Real Open Research) — pre-registration, the 5-outcome scorecard, blind two-agent verification and your first 30-day project.";
    }
    placementRecommendation = recId;
    const res = $("placement-result");
    res.textContent = msg;
    res.hidden = false;
    $("btn-placement-go").hidden = false;
  }

  function openBackupModal() {
    $("backup-textarea").value = JSON.stringify(progress, null, 2);
    $("backup-status").textContent = "";
    $("backup-modal").hidden = false;
  }

  function openMobileSidebar() {
    $("curriculum-sidebar").classList.add("is-open");
    $("sidebar-backdrop").hidden = false;
    $("btn-sidebar-toggle").setAttribute("aria-expanded", "true");
  }

  function closeMobileSidebar() {
    $("curriculum-sidebar").classList.remove("is-open");
    $("sidebar-backdrop").hidden = true;
    $("btn-sidebar-toggle").setAttribute("aria-expanded", "false");
  }

  /* =================================================================== */
  /* GLOBAL EVENT WIRING                                                 */
  /* =================================================================== */
  function wireControls() {
    // View Tabs
    document.querySelectorAll(".view-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.getAttribute("data-view")));
    });

    $("btn-home-map").addEventListener("click", () => switchView("map"));
    $("btn-progress-summary").addEventListener("click", () => switchView("map"));
    $("btn-resume-learning").addEventListener("click", () => switchView("study"));

    // Sidebar Toggle (Mobile Drawer + Desktop Focus Toggle)
    $("btn-sidebar-toggle").addEventListener("click", () => {
      if (window.innerWidth < 1024) {
        const open = $("curriculum-sidebar").classList.contains("is-open");
        if (open) closeMobileSidebar();
        else openMobileSidebar();
      } else {
        progress.focusMode = !progress.focusMode;
        saveProgress();
        applyPreferences();
      }
    });
    $("sidebar-backdrop").addEventListener("click", closeMobileSidebar);
    const closeSideBtn = $("btn-close-sidebar");
    if (closeSideBtn) closeSideBtn.addEventListener("click", closeMobileSidebar);

    // Focus Mode & Math Mode
    $("btn-focus-mode").addEventListener("click", () => {
      progress.focusMode = !progress.focusMode;
      saveProgress();
      applyPreferences();
      showToast(progress.focusMode ? "Focus Mode enabled (press F to exit)" : "Sidebar restored");
    });

    $("btn-math-mode").addEventListener("click", () => {
      progress.mathAlwaysOpen = !progress.mathAlwaysOpen;
      saveProgress();
      applyPreferences();
      setMathDrawerOpen(progress.mathAlwaysOpen);
      showToast(progress.mathAlwaysOpen ? "Math Mode: always expanded" : "Math Mode: compact visual view");
    });

    // Timer & Lock
    $("btn-timer-toggle").addEventListener("click", toggleTimer);
    $("btn-timer-cycle").addEventListener("click", cycleTimer);
    $("btn-lock-app").addEventListener("click", lockSession);

    // Search filters
    $("sidebar-search").addEventListener("input", (e) => renderSidebar(e.target.value));
    $("glossary-search").addEventListener("input", (e) => renderGlossary(e.target.value));

    // Card interactions
    $("btn-lab-reset").addEventListener("click", () => {
      const card = cardById[progress.activeCardId];
      if (card) {
        window.B4BLabs.mount(card.labId, $("lab-mount"));
        showToast("Visual lab reset");
      }
    });

    $("btn-math-toggle").addEventListener("click", () => {
      const open = $("math-content").hidden;
      setMathDrawerOpen(open);
    });

    $("btn-notes-toggle").addEventListener("click", () => {
      const open = $("notes-body").hidden;
      $("notes-body").hidden = !open;
      $("btn-notes-toggle").setAttribute("aria-expanded", open ? "true" : "false");
    });

    $("card-notes-input").addEventListener("input", (e) => {
      const id = progress.activeCardId;
      progress.notes[id] = e.target.value;
      saveProgress();
      $("notes-saved-indicator").textContent = "Saved";
    });

    $("btn-bookmark-card").addEventListener("click", () => {
      const id = progress.activeCardId;
      progress.bookmarks[id] = !progress.bookmarks[id];
      if (!progress.bookmarks[id]) delete progress.bookmarks[id];
      saveProgress();
      renderActiveCard();
      updateGlobalStats();
      renderReviewDeck();
      showToast(progress.bookmarks[id] ? "Saved to Review Deck" : "Removed from Review Deck");
    });

    $("btn-mark-complete").addEventListener("click", () => {
      const card = cardById[progress.activeCardId];
      if (!card) return;
      const wasDone = Boolean(progress.completed[card.id]);
      if (wasDone) {
        delete progress.completed[card.id];
      } else {
        progress.completed[card.id] = true;
        const earned = awardCardXpOnce(card);
        showToast(earned ? "Card " + card.id + " complete · +" + card.xp + " XP" : "Card " + card.id + " marked complete");
      }
      saveProgress();
      renderActiveCard();
      renderSidebar($("sidebar-search").value);
      updateGlobalStats();
      renderMap();
    });

    $("btn-prev-card").addEventListener("click", () => {
      const card = cardById[progress.activeCardId];
      if (card && card.globalIndex > 0) openCard(flatCards[card.globalIndex - 1].id);
    });

    $("btn-next-card").addEventListener("click", () => {
      const card = cardById[progress.activeCardId];
      if (!card) return;
      if (card.globalIndex < flatCards.length - 1) {
        const nextCard = flatCards[card.globalIndex + 1];
        openCard(nextCard.id);
        if (nextCard.trackNum !== card.trackNum) {
          showToast("Entering Track " + nextCard.trackNum + ": " + nextCard.trackTitle);
        }
      } else {
        switchView("capstone");
        window.scrollTo({ top: 0, behavior: "smooth" });
        showToast("Final Capstone Assessment — Quiz, Hands-On Lab & Writing Workshop");
      }
    });

    // Welcome strip handlers
    const wPlace = $("btn-welcome-placement");
    if (wPlace) wPlace.addEventListener("click", openPlacementModal);
    const wDismiss = $("btn-welcome-dismiss");
    if (wDismiss) {
      wDismiss.addEventListener("click", () => {
        progress.welcomeDismissed = true;
        saveProgress();
        $("welcome-strip").hidden = true;
      });
    }

    // Placement & Backup Modals (including backdrop click-to-dismiss)
    $("placement-modal").addEventListener("click", (e) => {
      if (e.target === $("placement-modal")) $("placement-modal").hidden = true;
    });
    $("backup-modal").addEventListener("click", (e) => {
      if (e.target === $("backup-modal")) $("backup-modal").hidden = true;
    });
    $("btn-open-placement").addEventListener("click", () => { closeMobileSidebar(); openPlacementModal(); });
    $("btn-map-placement").addEventListener("click", openPlacementModal);
    const mapCapBtn = $("btn-map-capstone");
    if (mapCapBtn) mapCapBtn.addEventListener("click", () => {
      switchView("capstone");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    $("btn-close-placement").addEventListener("click", () => { $("placement-modal").hidden = true; });
    $("btn-run-placement").addEventListener("click", evaluatePlacement);
    $("btn-placement-go").addEventListener("click", () => {
      $("placement-modal").hidden = true;
      openCard(placementRecommendation);
    });

    $("btn-export-progress").addEventListener("click", () => { closeMobileSidebar(); openBackupModal(); });
    $("btn-close-backup").addEventListener("click", () => { $("backup-modal").hidden = true; });
    $("btn-copy-backup").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText($("backup-textarea").value);
        $("backup-status").textContent = "Snapshot copied to clipboard.";
      } catch (_) {
        $("backup-textarea").select();
        $("backup-status").textContent = "Selected snapshot — press Ctrl/Cmd+C to copy.";
      }
    });
    $("btn-import-backup").addEventListener("click", () => {
      try {
        const parsed = JSON.parse($("backup-textarea").value);
        if (!parsed || typeof parsed !== "object") throw new Error("Invalid JSON");
        progress = Object.assign(loadProgress(), parsed);
        saveProgress();
        applyPreferences();
        renderSidebar("");
        renderActiveCard();
        renderMap();
        renderReviewDeck();
        if (activeView === "capstone") renderCapstone();
        updateGlobalStats();
        $("backup-status").textContent = "Progress restored cleanly.";
      } catch (_) {
        $("backup-status").textContent = "Invalid snapshot JSON — nothing changed.";
      }
    });
    $("btn-reset-progress").addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY);
      progress = loadProgress();
      saveProgress();
      applyPreferences();
      renderSidebar("");
      renderActiveCard();
      renderMap();
      renderReviewDeck();
      if (activeView === "capstone") renderCapstone();
      updateGlobalStats();
      $("backup-modal").hidden = true;
      showToast("All learning progress reset.");
    });

    // Keyboard Shortcuts
    document.addEventListener("keydown", (e) => {
      if (!curriculum) return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key === "Escape") {
        $("placement-modal").hidden = true;
        $("backup-modal").hidden = true;
        closeMobileSidebar();
      } else if (e.key === "ArrowRight" && activeView === "study") {
        const c = cardById[progress.activeCardId];
        if (c && c.globalIndex < flatCards.length - 1) openCard(flatCards[c.globalIndex + 1].id);
      } else if (e.key === "ArrowLeft" && activeView === "study") {
        const c = cardById[progress.activeCardId];
        if (c && c.globalIndex > 0) openCard(flatCards[c.globalIndex - 1].id);
      } else if ((e.key === "f" || e.key === "F") && !e.metaKey && !e.ctrlKey) {
        progress.focusMode = !progress.focusMode;
        saveProgress();
        applyPreferences();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    initAuthGate();
    wireControls();
    const unlocked = await tryAutoUnlock();
    if (!unlocked) {
      mountAuthCaptcha();
      const pw = $("auth-password");
      if (pw) pw.focus();
    }
  });
})();
