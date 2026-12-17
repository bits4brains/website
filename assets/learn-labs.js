/* ===================================================================== */
/* Bits for Brains — The Microscope Curriculum                           */
/* Interactive Visual Lab Engine (40 Bespoke Interactive Laboratories)   */
/* Zero inline handlers · High-DPI Canvas 2D + Accessible Controls       */
/* ===================================================================== */
(function () {
  "use strict";

  const COLORS = {
    paper: "#FAF9F5",
    surface: "#F5F3EC",
    white: "#FFFFFF",
    ink: "#1A1A18",
    muted: "#57554E",
    subtle: "#7A776E",
    hairline: "#D4D0C5",
    grid: "#EAE6DC",
    forest: "#2F6F58",
    forestLight: "rgba(47, 111, 88, 0.16)",
    forestMid: "#4F8A73",
    terracotta: "#B8422A",
    terracottaLight: "rgba(184, 66, 42, 0.16)",
    ochre: "#B27416",
    ochreLight: "rgba(178, 116, 22, 0.18)",
    blue: "#2C5E8A",
    blueLight: "rgba(44, 94, 138, 0.16)"
  };

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        if (k === "class") node.className = attrs[k];
        else if (k === "text") node.textContent = attrs[k];
        else if (k === "style") node.setAttribute("style", attrs[k]);
        else node.setAttribute(k, attrs[k]);
      });
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach((c) => {
        if (c == null) return;
        node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
      });
    }
    return node;
  }

  function setupCanvas(container, heightCss) {
    const stage = el("div", { class: "lab-canvas-stage" });
    const canvas = el("canvas", { class: "lab-canvas", role: "img", "aria-label": "Interactive visual diagram" });
    if (heightCss) canvas.style.height = heightCss + "px";
    stage.appendChild(canvas);
    container.appendChild(stage);

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(260, stage.clientWidth || 560);
      const h = canvas.clientHeight || heightCss || 260;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx, w, h };
    }
    return { stage, canvas, resize };
  }

  function makeSlider(label, min, max, step, value, formatFn, onChange) {
    const valSpan = el("span", { class: "lab-control-val", text: formatFn ? formatFn(value) : String(value) });
    const input = el("input", {
      type: "range",
      class: "lab-slider",
      min: String(min),
      max: String(max),
      step: String(step),
      value: String(value),
      "aria-label": label
    });
    input.addEventListener("input", () => {
      const v = parseFloat(input.value);
      valSpan.textContent = formatFn ? formatFn(v) : String(v);
      onChange(v);
    });
    const row = el("div", { class: "lab-control-row" }, [
      el("span", { class: "lab-control-label", text: label }),
      input,
      valSpan
    ]);
    return {
      row,
      input,
      setValue(v) {
        input.value = String(v);
        valSpan.textContent = formatFn ? formatFn(v) : String(v);
      }
    };
  }

  function makeChips(options, activeValue, onChange) {
    const row = el("div", { class: "lab-btn-row" });
    const btns = [];
    options.forEach((opt) => {
      const btn = el("button", {
        type: "button",
        class: "lab-chip-btn" + (opt.value === activeValue ? " is-active" : ""),
        "aria-pressed": opt.value === activeValue ? "true" : "false",
        text: opt.label
      });
      btn.addEventListener("click", () => {
        btns.forEach((b) => {
          const on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        onChange(opt.value);
      });
      btns.push(btn);
      row.appendChild(btn);
    });
    return { row, btns };
  }

  function makeMetrics(items) {
    const grid = el("div", { class: "lab-readout-grid" });
    const refs = {};
    items.forEach((item) => {
      const valEl = el("span", { class: "lab-metric-val", text: item.value || "—" });
      const card = el("div", { class: "lab-metric" }, [
        el("span", { class: "lab-metric-label", text: item.label }),
        valEl
      ]);
      refs[item.id] = valEl;
      grid.appendChild(card);
    });
    return { grid, refs };
  }

  function setMetric(node, text, tone) {
    if (!node) return;
    node.textContent = text;
    node.classList.remove("is-good", "is-warn");
    if (tone === "good") node.classList.add("is-good");
    if (tone === "warn") node.classList.add("is-warn");
  }

  function drawArrow(ctx, x1, y1, x2, y2, color, width) {
    const headLen = 9;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width || 2.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function silu(x) {
    return x / (1 + Math.exp(-x));
  }

  function softmax(arr, temp) {
    const t = Math.max(0.1, temp || 1);
    const scaled = arr.map((v) => v / t);
    const m = Math.max.apply(null, scaled);
    const exps = scaled.map((v) => Math.exp(v - m));
    const sum = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => e / sum);
  }

  function klDiv(p, q) {
    let kl = 0;
    for (let i = 0; i < p.length; i++) {
      if (p[i] > 1e-9) kl += p[i] * Math.log(p[i] / Math.max(1e-9, q[i]));
    }
    return Math.max(0, kl);
  }

  function registerResize(stage, drawFn) {
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => drawFn());
      ro.observe(stage);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", drawFn);
    return () => window.removeEventListener("resize", drawFn);
  }

  /* =================================================================== */
  /* LAB REGISTRY — 40 DISTINCT INTERACTIVE VISUAL LABS                  */
  /* =================================================================== */
  const LABS = {
    /* 1.1 Microscope Depth Peel */
    "microscope-peel": (mount) => {
      let depth = 0;
      const levels = [
        { name: "0 · Black Box", desc: "Only input prompt and output text are visible. Mechanisms remain opaque.", components: "1 opaque box" },
        { name: "1 · Layer Stack", desc: "Peel open the transformer into sequential residual layers (L0 to L31).", components: "32 residual blocks" },
        { name: "2 · Sub-Modules", desc: "Separate each layer into Attention Heads (routing) and Gated MLPs (computation).", components: "Attn + SwiGLU MLP" },
        { name: "3 · Neuron Poles", desc: "Inspect individual native neuron poles (L22 N2742+ / N2742-) and causal wires.", components: "Native neuron poles" }
      ];
      const { stage, resize } = setupCanvas(mount, 250);
      const controls = el("div", { class: "lab-controls" });
      const slider = makeSlider("Microscope Depth", 0, 3, 1, 0, (v) => "Level " + v, (v) => { depth = v; render(); });
      controls.appendChild(slider.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "lvl", label: "Resolution" },
        { id: "unit", label: "Visible Unit" },
        { id: "test", label: "Intervention Type" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const pad = 20;
        const bx = pad + 54;
        const bw = Math.max(120, w - 2 * bx);
        const by = 34;
        const bh = h - 72;

        // Input & Output badges
        ctx.font = "600 11px 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "center";
        ctx.fillText("PROMPT", pad + 18, h / 2 - 4);
        ctx.fillText("LOGITS", w - pad - 18, h / 2 - 4);
        drawArrow(ctx, pad + 38, h / 2, bx - 6, h / 2, COLORS.subtle, 1.8);
        drawArrow(ctx, bx + bw + 6, h / 2, w - pad - 38, h / 2, COLORS.subtle, 1.8);

        if (depth === 0) {
          drawRoundedRect(ctx, bx, by, bw, bh, 10);
          ctx.fillStyle = "#232320";
          ctx.fill();
          ctx.fillStyle = "#FAF9F5";
          ctx.font = "600 15px 'Source Serif 4', serif";
          ctx.fillText("Opaque Neural Network", bx + bw / 2, by + bh / 2 - 6);
          ctx.font = "11px 'IBM Plex Mono', monospace";
          ctx.fillStyle = "#BDB9AE";
          ctx.fillText("Slide Microscope Depth right to look inside", bx + bw / 2, by + bh / 2 + 16);
        } else if (depth === 1) {
          const n = 5;
          const gap = 8;
          const lw = (bw - gap * (n - 1)) / n;
          for (let i = 0; i < n; i++) {
            const x = bx + i * (lw + gap);
            drawRoundedRect(ctx, x, by, lw, bh, 6);
            ctx.fillStyle = COLORS.surface;
            ctx.fill();
            ctx.strokeStyle = COLORS.forestMid;
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.fillStyle = COLORS.ink;
            ctx.font = "600 11px 'IBM Plex Mono', monospace";
            ctx.fillText("L" + (i * 8), x + lw / 2, by + bh / 2 + 4);
          }
        } else if (depth === 2) {
          const n = 4;
          const gap = 8;
          const lw = (bw - gap * (n - 1)) / n;
          for (let i = 0; i < n; i++) {
            const x = bx + i * (lw + gap);
            drawRoundedRect(ctx, x, by, lw, bh / 2 - 5, 5);
            ctx.fillStyle = COLORS.blueLight;
            ctx.fill();
            ctx.strokeStyle = COLORS.blue;
            ctx.stroke();
            ctx.fillStyle = COLORS.blue;
            ctx.font = "600 10px 'IBM Plex Mono', monospace";
            ctx.fillText("ATTN", x + lw / 2, by + bh / 4);

            drawRoundedRect(ctx, x, by + bh / 2 + 5, lw, bh / 2 - 5, 5);
            ctx.fillStyle = COLORS.forestLight;
            ctx.fill();
            ctx.strokeStyle = COLORS.forest;
            ctx.stroke();
            ctx.fillStyle = COLORS.forest;
            ctx.fillText("MLP", x + lw / 2, by + (3 * bh) / 4 + 4);
          }
        } else {
          // Native neuron poles & wires
          const cols = 4;
          const rows = 3;
          const pts = [];
          for (let c = 0; c < cols; c++) {
            for (let r = 0; r < rows; r++) {
              pts.push({
                x: bx + (c + 0.5) * (bw / cols),
                y: by + (r + 0.5) * (bh / rows),
                active: (c === 0 && r === 1) || (c === 1 && r === 0) || (c === 2 && r === 1) || (c === 3 && r === 1),
                neg: c === 1 && r === 2
              });
            }
          }
          // Edges
          for (let i = 0; i < pts.length; i++) {
            for (let j = 0; j < pts.length; j++) {
              if (Math.abs(pts[j].x - pts[i].x - bw / cols) < 4) {
                ctx.beginPath();
                ctx.moveTo(pts[i].x, pts[i].y);
                ctx.lineTo(pts[j].x, pts[j].y);
                const strong = pts[i].active && pts[j].active;
                ctx.strokeStyle = strong ? COLORS.forest : "rgba(180,175,163,0.45)";
                ctx.lineWidth = strong ? 2.4 : 1;
                ctx.stroke();
              }
            }
          }
          pts.forEach((p, idx) => {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.active ? 11 : 7.5, 0, Math.PI * 2);
            ctx.fillStyle = p.active ? COLORS.forest : p.neg ? COLORS.terracotta : COLORS.white;
            ctx.fill();
            ctx.strokeStyle = p.active ? COLORS.ink : COLORS.hairline;
            ctx.lineWidth = p.active ? 1.8 : 1.2;
            ctx.stroke();
            if (p.active || p.neg) {
              ctx.fillStyle = "#FFFFFF";
              ctx.font = "600 9px 'IBM Plex Mono', monospace";
              ctx.fillText(p.neg ? "-" : "+", p.x, p.y + 3);
            }
          });
        }
        ctx.fillStyle = COLORS.muted;
        ctx.font = "12px 'Inter', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(levels[depth].desc, w / 2, h - 12);

        setMetric(refs.lvl, levels[depth].name, depth === 3 ? "good" : null);
        setMetric(refs.unit, levels[depth].components);
        setMetric(refs.test, depth === 0 ? "Behavioral only" : depth < 3 ? "Layer patching" : "Neuron-pole causal test", depth === 3 ? "good" : null);
      }
      render();
      return registerResize(stage, render);
    },

    /* 1.2 Bipolar Pole Explorer (4e:55 V vs O) */
    "bipolar-pole": (mount) => {
      let morph = 0.85; // -1 = Round O, +1 = Pointed V
      const { stage, resize } = setupCanvas(mount, 250);
      const controls = el("div", { class: "lab-controls" });
      const slider = makeSlider("Input Geometry (O ↔ V)", -1, 1, 0.05, morph, (v) => (v >= 0 ? "+" : "") + v.toFixed(2), (v) => { morph = v; render(); });
      const chips = makeChips([
        { label: "Fox / Cat Snout (+0.9)", value: 0.9 },
        { label: "Car Hood V-Angle (+0.7)", value: 0.7 },
        { label: "Neutral (0.0)", value: 0.0 },
        { label: "Tennis Ball / Clock (-0.85)", value: -0.85 }
      ], 0.9, (v) => { morph = v; slider.setValue(v); render(); });
      controls.appendChild(slider.row);
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "act", label: "Neuron 4e:55 Activation" },
        { id: "pole", label: "Active Pole" },
        { id: "route", label: "Downstream Readers" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const narrow = w < 430;
        const cx = narrow ? w / 2 : Math.min(130, w * 0.26);
        const cy = narrow ? 62 : h / 2 - 4;
        const r = narrow ? 34 : 44;

        // Draw morphing contour (V-pointed when morph > 0, Round O when morph < 0)
        ctx.save();
        ctx.beginPath();
        const steps = 60;
        for (let i = 0; i <= steps; i++) {
          const t = (i / steps) * Math.PI * 2;
          const circleX = Math.cos(t) * r;
          const circleY = Math.sin(t) * r;
          const triT = ((t + Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          let vx, vy;
          if (triT < (2 * Math.PI) / 3) {
            const u = triT / ((2 * Math.PI) / 3);
            vx = -r * 0.85 + u * (r * 0.85);
            vy = -r * 0.75 + u * (r * 1.65);
          } else if (triT < (4 * Math.PI) / 3) {
            const u = (triT - (2 * Math.PI) / 3) / ((2 * Math.PI) / 3);
            vx = u * (r * 0.85);
            vy = r * 0.9 - u * (r * 1.65);
          } else {
            const u = (triT - (4 * Math.PI) / 3) / ((2 * Math.PI) / 3);
            vx = r * 0.85 - u * (r * 1.7);
            vy = -r * 0.75;
          }
          const alpha = (morph + 1) / 2;
          const px = cx + circleX * (1 - alpha) + vx * alpha;
          const py = cy + circleY * (1 - alpha) + vy * alpha;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = morph >= 0 ? COLORS.forestLight : COLORS.terracottaLight;
        ctx.fill();
        ctx.strokeStyle = morph >= 0 ? COLORS.forest : COLORS.terracotta;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.restore();

        ctx.font = "600 10.5px 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "center";
        ctx.fillText(morph > 0.25 ? "POINTED (V)" : morph < -0.25 ? "ROUND (O)" : "NEUTRAL", cx, cy + r + 18);

        // Activation Meter Bar (below on mobile, right on desktop)
        const bx = narrow ? 18 : cx + 76;
        const bw = narrow ? w - 36 : Math.max(140, w - bx - 22);
        const midX = bx + bw / 2;
        const barY = narrow ? h - 82 : cy - 18;
        const barH = narrow ? 28 : 36;

        ctx.fillStyle = COLORS.surface;
        drawRoundedRect(ctx, bx, barY, bw, barH, 6);
        ctx.fill();
        ctx.strokeStyle = COLORS.hairline;
        ctx.stroke();

        const fillW = (morph * bw) / 2;
        ctx.fillStyle = morph >= 0 ? COLORS.forest : COLORS.terracotta;
        if (fillW >= 0) ctx.fillRect(midX, barY + 4, fillW, barH - 8);
        else ctx.fillRect(midX + fillW, barY + 4, -fillW, barH - 8);

        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(midX, barY - 5);
        ctx.lineTo(midX, barY + barH + 5);
        ctx.stroke();

        ctx.font = "600 10px 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.terracotta;
        ctx.textAlign = "left";
        ctx.fillText("N- (Round O)", bx, barY - 9);
        ctx.fillStyle = COLORS.forest;
        ctx.textAlign = "right";
        ctx.fillText("N+ (Pointed V)", bx + bw, barY - 9);

        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "center";
        ctx.font = narrow ? "10.5px 'Inter', sans-serif" : "11px 'Inter', sans-serif";
        const routeTxt = morph > 0.25
          ? (narrow ? "Feeds: flames, snouts, car fronts" : "Feeds: flames, snouts, car fronts, bullet trains")
          : morph < -0.25
          ? (narrow ? "Feeds: clocks, balls, snails" : "Feeds: clocks, balls, snails, round faces")
          : "Minimal routing signal";
        ctx.fillText(routeTxt, bx + bw / 2, barY + barH + 22);

        const actVal = (morph * 4.2).toFixed(2);
        setMetric(refs.act, (morph >= 0 ? "+" : "") + actVal, morph >= 0.25 ? "good" : morph <= -0.25 ? "warn" : null);
        setMetric(refs.pole, morph > 0.2 ? "Positive Pole (N+)" : morph < -0.2 ? "Negative Pole (N-)" : "Zero / Inactive");
        setMetric(refs.route, morph > 0.2 ? "Pointed-angle readers" : morph < -0.2 ? "Round-contour readers" : "Neutral");
      }
      render();
      return registerResize(stage, render);
    },

    /* 1.3 Microscope Error Tuning (2009 -> 2017 -> 2026) */
    "microscope-tune": (mount) => {
      let reg = 0.8;
      let ctxWin = 0.8;
      const { stage, resize } = setupCanvas(mount, 235);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Transform Robustness", 0, 1, 0.05, reg, (v) => Math.round(v * 100) + "%", (v) => { reg = v; render(); });
      const s2 = makeSlider("Context & Regularization", 0, 1, 0.05, ctxWin, (v) => Math.round(v * 100) + "%", (v) => { ctxWin = v; render(); });
      const chips = makeChips([
        { label: "2009 Raw Gradient", value: "2009" },
        { label: "2017 Lucid Defaults", value: "2017" },
        { label: "2026 Tuned Microscope", value: "2026" }
      ], "2026", (era) => {
        if (era === "2009") { reg = 0.1; ctxWin = 0.1; }
        else if (era === "2017") { reg = 0.6; ctxWin = 0.45; }
        else { reg = 0.95; ctxWin = 0.95; }
        s1.setValue(reg);
        s2.setValue(ctxWin);
        render();
      });
      controls.appendChild(s1.row);
      controls.appendChild(s2.row);
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "clarity", label: "Signal-to-Noise" },
        { id: "verdict", label: "Observer Conclusion" },
        { id: "legible", label: "Late-Layer Legibility" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const clarity = 0.55 * reg + 0.45 * ctxWin;
        const narrow = w < 430;
        const gridN = 16;
        const cell = narrow ? 8 : Math.min(11, Math.floor((h - 54) / gridN));
        const ox = narrow ? (w - gridN * cell) / 2 : Math.max(24, w * 0.25 - (gridN * cell) / 2);
        const oy = narrow ? 14 : (h - gridN * cell) / 2;

        for (let y = 0; y < gridN; y++) {
          for (let x = 0; x < gridN; x++) {
            const dx = (x - gridN / 2 + 0.5) / (gridN / 2);
            const dy = (y - gridN / 2 + 0.5) / (gridN / 2);
            const dist = Math.sqrt(dx * dx + dy * dy);
            // Clean underlying feature: curved metal canister ring
            const cleanSignal = Math.exp(-Math.pow((dist - 0.56) * 4.2, 2));
            const pseudoNoise = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 + 1) % 1;
            const val = cleanSignal * clarity + pseudoNoise * (1 - clarity);
            const gVal = Math.round(240 - val * 165);
            const rVal = Math.round(235 - val * 190 * clarity + (1 - clarity) * pseudoNoise * 60);
            ctx.fillStyle = "rgb(" + rVal + "," + gVal + "," + Math.round(220 - val * 130) + ")";
            ctx.fillRect(ox + x * cell, oy + y * cell, cell - 1, cell - 1);
          }
        }

        // Right panel (desktop) or stacked bottom panel (mobile)
        const rx = narrow ? 18 : ox + gridN * cell + 28;
        const ry = narrow ? oy + gridN * cell + 16 : oy;
        const rw = narrow ? w - 36 : Math.max(120, w - rx - 20);
        ctx.textAlign = "left";
        ctx.font = (narrow ? "600 10px" : "600 12px") + " 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.ink;
        ctx.fillText(narrow ? "SAME NEURON · CLARITY " + Math.round(clarity * 100) + "%" : "SAME NEURON · DIFFERENT LENS", rx, ry + (narrow ? 10 : 20));

        const barW = Math.min(rw, 280);
        const barY = ry + (narrow ? 18 : 36);
        ctx.fillStyle = COLORS.grid;
        drawRoundedRect(ctx, rx, barY, barW, narrow ? 10 : 14, 4);
        ctx.fill();
        ctx.fillStyle = clarity > 0.72 ? COLORS.forest : clarity > 0.42 ? COLORS.ochre : COLORS.terracotta;
        drawRoundedRect(ctx, rx, barY, barW * clarity, narrow ? 10 : 14, 4);
        ctx.fill();

        ctx.font = (narrow ? "11px" : "13px") + " 'Inter', sans-serif";
        ctx.fillStyle = COLORS.muted;
        const msg = clarity < 0.35
          ? "High-frequency static. Appears random under untuned gradient ascent."
          : clarity < 0.72
          ? "Partial structure, with optimization shortcuts in deep layers."
          : "Curved canister feature resolved cleanly under tuned regularization.";
        wrapText(ctx, msg, rx, barY + (narrow ? 24 : 40), rw, narrow ? 15 : 19);

        setMetric(refs.clarity, Math.round(clarity * 100) + "%", clarity > 0.72 ? "good" : clarity < 0.35 ? "warn" : null);
        setMetric(refs.verdict, clarity < 0.35 ? "False 'Uninterpretable'" : clarity < 0.72 ? "False 'Polysemantic'" : "Clean Native Feature", clarity > 0.72 ? "good" : "warn");
        setMetric(refs.legible, clarity < 0.35 ? "~5%" : clarity < 0.72 ? "~50%" : "~90-99%", clarity > 0.72 ? "good" : null);
      }
      render();
      return registerResize(stage, render);
    },

    /* 1.4 Crossword Constraint Graph */
    "crossword-graph": (mount) => {
      const checked = { max: true, up: false, down: false, neg: false, steer: false };
      const clues = [
        { id: "max", label: "1. Max Activations", note: "Fires on commas after bargain-win stories — ambiguous alone." },
        { id: "up", label: "2. Upstream Inputs", note: "Fed by L18 'low price' + L20 'outperforms premium brand'." },
        { id: "down", label: "3. Downstream Readers", note: "Boosts L27 'satisfaction / vindication' phrasing." },
        { id: "neg", label: "4. Negative Pole (N-)", note: "Suppresses when cheap item breaks or disappoints." },
        { id: "steer", label: "5. Causal Steering", note: "Clamping +1.5x makes the model praise smart budget finds." }
      ];
      const { stage, resize } = setupCanvas(mount, 240);
      const controls = el("div", { class: "lab-controls" });
      const btnRow = el("div", { class: "lab-btn-row" });
      clues.forEach((c) => {
        const b = el("button", {
          type: "button",
          class: "lab-chip-btn" + (checked[c.id] ? " is-active" : ""),
          "aria-pressed": checked[c.id] ? "true" : "false",
          text: c.label
        });
        b.addEventListener("click", () => {
          checked[c.id] = !checked[c.id];
          b.classList.toggle("is-active", checked[c.id]);
          b.setAttribute("aria-pressed", checked[c.id] ? "true" : "false");
          render();
        });
        btnRow.appendChild(b);
      });
      controls.appendChild(btnRow);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "count", label: "Crossword Clues Locked" },
        { id: "conf", label: "Explanation Constraint" },
        { id: "note", label: "Latest Evidence" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const cx = w / 2;
        const cy = h / 2;
        const narrow = w < 430;
        const boxW = narrow ? 82 : 106;
        const rx = narrow ? Math.min(108, w * 0.31) : Math.min(165, w * 0.34);
        const ry = narrow ? 74 : 76;
        const positions = [
          { id: "up", x: cx - rx, y: cy - ry * 0.45, title: "UPSTREAM" },
          { id: "max", x: cx, y: cy - ry, title: narrow ? "MAX EX." : "MAX EXAMPLES" },
          { id: "down", x: cx + rx, y: cy - ry * 0.45, title: narrow ? "READERS" : "DOWNSTREAM" },
          { id: "neg", x: cx - rx * 0.78, y: cy + ry * 0.76, title: narrow ? "NEG POLE" : "NEG POLE (N-)" },
          { id: "steer", x: cx + rx * 0.78, y: cy + ry * 0.76, title: "STEERING" }
        ];

        const activeCount = Object.values(checked).filter(Boolean).length;
        positions.forEach((p) => {
          const on = checked[p.id];
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = on ? COLORS.forest : COLORS.hairline;
          ctx.lineWidth = on ? 2.5 : 1.2;
          ctx.setLineDash(on ? [] : [4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          drawRoundedRect(ctx, p.x - boxW / 2, p.y - 15, boxW, 30, 6);
          ctx.fillStyle = on ? COLORS.forestLight : COLORS.white;
          ctx.fill();
          ctx.strokeStyle = on ? COLORS.forest : COLORS.hairline;
          ctx.lineWidth = on ? 1.8 : 1;
          ctx.stroke();

          ctx.fillStyle = on ? COLORS.forest : COLORS.subtle;
          ctx.font = (narrow ? "600 8.5px" : "600 9.5px") + " 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(p.title, p.x, p.y + 3);
        });

        // Center target neuron
        ctx.beginPath();
        ctx.arc(cx, cy, 32, 0, Math.PI * 2);
        ctx.fillStyle = activeCount >= 4 ? COLORS.forest : activeCount >= 2 ? COLORS.ochre : COLORS.surface;
        ctx.fill();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = activeCount >= 2 ? "#FFFFFF" : COLORS.ink;
        ctx.font = "600 10px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText("TARGET", cx, cy - 2);
        ctx.fillText("L22 N841", cx, cy + 12);

        const conf = [10, 25, 48, 72, 90, 98][activeCount];
        setMetric(refs.count, activeCount + " / 5", activeCount >= 4 ? "good" : null);
        setMetric(refs.conf, conf + "% constrained", activeCount >= 4 ? "good" : activeCount <= 1 ? "warn" : null);
        const lastOn = clues.filter((c) => checked[c.id]).slice(-1)[0];
        setMetric(refs.note, lastOn ? lastOn.label : "Select a clue");
      }
      render();
      return registerResize(stage, render);
    },

    /* 1.5 Research Scientific Loop */
    "research-loop": (mount) => {
      let step = 0;
      const stages = [
        { name: "1 · Observe", kind: "Observational", msg: "Inspect raw activations, top tokens and surrounding context without jumping to conclusions." },
        { name: "2 · Hypothesize", kind: "Falsifiable Rule", msg: "Write a sharp, testable verb-rule (what distinction does it draw? what will NOT trigger it?)." },
        { name: "3 · Blind Predict", kind: "Out-of-Sample", msg: "Predict firing on fresh positive and hard-negative prompts never seen during discovery." },
        { name: "4 · Intervene", kind: "Causal Test", msg: "Resample-ablate and KL-guarded clamp the component. Does behavior shift as predicted?" },
        { name: "5 · Falsify / Refine", kind: "Iteration", msg: "If a hard-negative breaks your rule, zoom in — the failure reveals the true mechanism." }
      ];
      const { stage, resize } = setupCanvas(mount, 235);
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips(stages.map((s, i) => ({ label: s.name, value: i })), 0, (v) => { step = v; render(); });
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "phase", label: "Active Stage" },
        { id: "epist", label: "Epistemic Rigor" },
        { id: "trap", label: "Failure Mode Prevented" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const cx = w / 2;
        const cy = h / 2 - 8;
        const rad = Math.min(82, w * 0.25);

        // Ring
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.strokeStyle = COLORS.hairline;
        ctx.lineWidth = 2;
        ctx.stroke();

        stages.forEach((s, i) => {
          const ang = -Math.PI / 2 + (i * Math.PI * 2) / stages.length;
          const x = cx + Math.cos(ang) * rad;
          const y = cy + Math.sin(ang) * rad;
          const active = i === step;
          const done = i < step;
          ctx.beginPath();
          ctx.arc(x, y, active ? 18 : 13, 0, Math.PI * 2);
          ctx.fillStyle = active ? COLORS.forest : done ? COLORS.forestLight : COLORS.white;
          ctx.fill();
          ctx.strokeStyle = active || done ? COLORS.forest : COLORS.hairline;
          ctx.lineWidth = active ? 2.4 : 1.4;
          ctx.stroke();
          ctx.fillStyle = active ? "#FFFFFF" : COLORS.ink;
          ctx.font = "600 11px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(String(i + 1), x, y + 4);
        });

        ctx.fillStyle = COLORS.ink;
        ctx.font = "600 13px 'Source Serif 4', serif";
        ctx.textAlign = "center";
        ctx.fillText(stages[step].name, cx, cy + 4);
        ctx.fillStyle = COLORS.muted;
        ctx.font = "12px 'Inter', sans-serif";
        ctx.fillText(stages[step].msg.slice(0, 74) + (stages[step].msg.length > 74 ? "..." : ""), w / 2, h - 12);

        const traps = ["Cherry-picking", "Vague storytelling", "Overfitting corpus", "Epiphenomenal probe", "Confirmation bias"];
        setMetric(refs.phase, stages[step].name, "good");
        setMetric(refs.epist, stages[step].kind);
        setMetric(refs.trap, traps[step]);
      }
      render();
      return registerResize(stage, render);
    },

    /* 2.1 Vectors as Directions of Meaning */
    "vector-space": (mount) => {
      let x = 2.4, y = 1.6, normalize = false;
      const { stage, resize } = setupCanvas(mount, 250);
      const controls = el("div", { class: "lab-controls" });
      const sx = makeSlider("Component x₁", -3, 3, 0.2, x, (v) => v.toFixed(1), (v) => { x = v; render(); });
      const sy = makeSlider("Component x₂", -3, 3, 0.2, y, (v) => v.toFixed(1), (v) => { y = v; render(); });
      const chips = makeChips([
        { label: "Raw Vector v", value: false },
        { label: "Show Unit Direction v̂ (‖v̂‖ = 1)", value: true }
      ], false, (v) => { normalize = v; render(); });
      controls.appendChild(sx.row);
      controls.appendChild(sy.row);
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "coord", label: "Vector [x₁, x₂]" },
        { id: "norm", label: "Magnitude ‖v‖₂" },
        { id: "unit", label: "Unit Direction v̂" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);
        const cx = w / 2, cy = h / 2, scale = Math.min(w, h) / 7.5;

        // Grid
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        for (let i = -4; i <= 4; i++) {
          ctx.beginPath(); ctx.moveTo(cx + i * scale, 10); ctx.lineTo(cx + i * scale, h - 10); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(10, cy + i * scale); ctx.lineTo(w - 10, cy + i * scale); ctx.stroke();
        }
        // Axes
        ctx.strokeStyle = COLORS.hairline;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(12, cy); ctx.lineTo(w - 12, cy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, 12); ctx.lineTo(cx, h - 12); ctx.stroke();

        // Unit circle
        ctx.beginPath();
        ctx.arc(cx, cy, scale, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(47,111,88,0.35)";
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        const norm = Math.sqrt(x * x + y * y) || 0.0001;
        const ux = x / norm, uy = y / norm;

        drawArrow(ctx, cx, cy, cx + x * scale, cy - y * scale, COLORS.ink, 2.5);
        if (normalize) {
          drawArrow(ctx, cx, cy, cx + ux * scale, cy - uy * scale, COLORS.forest, 3.2);
        }

        ctx.font = "600 11px 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.ink;
        ctx.fillText("v", cx + x * scale + 8, cy - y * scale - 6);
        if (normalize) {
          ctx.fillStyle = COLORS.forest;
          ctx.fillText("v̂ (unit)", cx + ux * scale + 8, cy - uy * scale + 14);
        }

        setMetric(refs.coord, "[" + x.toFixed(1) + ", " + y.toFixed(1) + "]");
        setMetric(refs.norm, norm.toFixed(2));
        setMetric(refs.unit, "[" + ux.toFixed(2) + ", " + uy.toFixed(2) + "]", normalize ? "good" : null);
      }
      render();
      return registerResize(stage, render);
    },

    /* 2.2 Dot Products & Cosine Similarity */
    "dot-product": (mount) => {
      let deg = 35;
      let magH = 2.2;
      const { stage, resize } = setupCanvas(mount, 250);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Angle θ between h and w", 0, 180, 5, deg, (v) => v + "°", (v) => { deg = v; render(); });
      const s2 = makeSlider("State Norm ‖h‖", 0.5, 3.0, 0.1, magH, (v) => v.toFixed(1), (v) => { magH = v; render(); });
      controls.appendChild(s1.row);
      controls.appendChild(s2.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "cos", label: "cos(θ) Alignment" },
        { id: "dot", label: "Dot Product h · w" },
        { id: "regime", label: "Geometric Relation" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);
        const cx = w / 2, cy = h * 0.65, scale = Math.min(w, h) / 5.4;

        ctx.strokeStyle = COLORS.hairline;
        ctx.beginPath(); ctx.moveTo(20, cy); ctx.lineTo(w - 20, cy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, 16); ctx.lineTo(cx, h - 14); ctx.stroke();

        const rad = (deg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const dot = magH * cos;
        const hx = cx + Math.cos(rad) * magH * scale;
        const hy = cy - Math.sin(rad) * magH * scale;
        const px = cx + dot * scale;

        // Projection shadow
        ctx.strokeStyle = COLORS.subtle;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(px, cy); ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = dot >= 0 ? COLORS.forest : COLORS.terracotta;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, cy); ctx.stroke();

        // Unit weight vector w along +x
        drawArrow(ctx, cx, cy, cx + scale * 1.4, cy, COLORS.blue, 2.5);
        drawArrow(ctx, cx, cy, hx, hy, COLORS.ink, 2.6);

        ctx.font = "600 11px 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.blue;
        ctx.fillText("w (neuron weight)", cx + scale * 1.45, cy + 16);
        ctx.fillStyle = COLORS.ink;
        ctx.fillText("h (hidden state)", hx + 6, hy - 8);

        setMetric(refs.cos, (cos >= 0 ? "+" : "") + cos.toFixed(2), cos > 0.3 ? "good" : cos < -0.3 ? "warn" : null);
        setMetric(refs.dot, (dot >= 0 ? "+" : "") + dot.toFixed(2));
        const rel = Math.abs(cos) < 0.09 ? "Orthogonal (Zero Read)" : cos > 0 ? "Positive Pole Alignment" : "Opposite / Negative Pole";
        setMetric(refs.regime, rel, cos > 0.3 ? "good" : cos < -0.3 ? "warn" : null);
      }
      render();
      return registerResize(stage, render);
    },

    /* 2.3 Matrix Space-Warping Machine */
    "matrix-warp": (mount) => {
      let a = 1.2, b = 0.4, c = -0.3, d = 1.0;
      const { stage, resize } = setupCanvas(mount, 250);
      const controls = el("div", { class: "lab-controls" });
      const sa = makeSlider("w₁₁ (x-stretch)", -1.5, 2, 0.1, a, (v) => v.toFixed(1), (v) => { a = v; render(); });
      const sb = makeSlider("w₁₂ (x-shear)", -1.5, 1.5, 0.1, b, (v) => v.toFixed(1), (v) => { b = v; render(); });
      const chips = makeChips([
        { label: "Identity", value: "id" },
        { label: "45° Rotation", value: "rot" },
        { label: "Rank-1 Projection", value: "proj" },
        { label: "Shear + Stretch", value: "shear" }
      ], "shear", (preset) => {
        if (preset === "id") { a = 1; b = 0; c = 0; d = 1; }
        else if (preset === "rot") { a = 0.7; b = -0.7; c = 0.7; d = 0.7; }
        else if (preset === "proj") { a = 1.0; b = 0.5; c = 0.5; d = 0.25; }
        else { a = 1.2; b = 0.5; c = -0.2; d = 1.0; }
        sa.setValue(a); sb.setValue(b);
        render();
      });
      controls.appendChild(sa.row);
      controls.appendChild(sb.row);
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "det", label: "Determinant det(W)" },
        { id: "rank", label: "Geometric Effect" },
        { id: "mat", label: "Matrix W" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);
        const cx = w / 2, cy = h / 2, s = Math.min(w, h) / 6.5;

        // Transformed grid lines
        ctx.strokeStyle = "rgba(47,111,88,0.22)";
        ctx.lineWidth = 1;
        for (let k = -3; k <= 3; k++) {
          const p1x = cx + (a * k + b * -3) * s, p1y = cy - (c * k + d * -3) * s;
          const p2x = cx + (a * k + b * 3) * s, p2y = cy - (c * k + d * 3) * s;
          ctx.beginPath(); ctx.moveTo(p1x, p1y); ctx.lineTo(p2x, p2y); ctx.stroke();

          const q1x = cx + (a * -3 + b * k) * s, q1y = cy - (c * -3 + d * k) * s;
          const q2x = cx + (a * 3 + b * k) * s, q2y = cy - (c * 3 + d * k) * s;
          ctx.beginPath(); ctx.moveTo(q1x, q1y); ctx.lineTo(q2x, q2y); ctx.stroke();
        }

        // Unit parallelogram
        ctx.fillStyle = COLORS.forestLight;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + a * s, cy - c * s);
        ctx.lineTo(cx + (a + b) * s, cy - (c + d) * s);
        ctx.lineTo(cx + b * s, cy - d * s);
        ctx.closePath();
        ctx.fill();

        drawArrow(ctx, cx, cy, cx + a * s, cy - c * s, COLORS.forest, 2.6);
        drawArrow(ctx, cx, cy, cx + b * s, cy - d * s, COLORS.terracotta, 2.6);

        const det = a * d - b * c;
        setMetric(refs.det, det.toFixed(2), Math.abs(det) < 0.08 ? "warn" : "good");
        setMetric(refs.rank, Math.abs(det) < 0.08 ? "Collapses to 1D line" : det < 0 ? "Flips orientation" : "Preserves 2D space");
        setMetric(refs.mat, "[" + a.toFixed(1) + ", " + b.toFixed(1) + " ; " + c.toFixed(1) + ", " + d.toFixed(1) + "]");
      }
      render();
      return registerResize(stage, render);
    },

    /* 2.4 ReLU, GELU & SwiGLU Quadrant Heatmap */
    "activation-swiglu": (mount) => {
      let gate = 1.4, up = 1.2, mode = "swiglu";
      const { stage, resize } = setupCanvas(mount, 250);
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips([
        { label: "SwiGLU 2D Surface", value: "swiglu" },
        { label: "ReLU vs SiLU 1D Curve", value: "1d" }
      ], "swiglu", (v) => { mode = v; render(); });
      const sg = makeSlider("Gate Input (x·W_gate)", -3, 3, 0.2, gate, (v) => (v >= 0 ? "+" : "") + v.toFixed(1), (v) => { gate = v; render(); });
      const su = makeSlider("Up Input (x·W_up)", -3, 3, 0.2, up, (v) => (v >= 0 ? "+" : "") + v.toFixed(1), (v) => { up = v; render(); });
      controls.appendChild(chips.row);
      controls.appendChild(sg.row);
      controls.appendChild(su.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "out", label: "SwiGLU Output" },
        { id: "quad", label: "Active Quadrant" },
        { id: "note", label: "Switch Behavior" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        if (mode === "1d") {
          const pad = 34;
          const x0 = pad, x1 = w - pad, y0 = h - 38, y1 = 22;
          const zeroX = x0 + (x1 - x0) / 2;
          const zeroY = y0 - (y0 - y1) * 0.25;
          ctx.strokeStyle = COLORS.hairline;
          ctx.beginPath(); ctx.moveTo(x0, zeroY); ctx.lineTo(x1, zeroY); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(zeroX, y1); ctx.lineTo(zeroX, y0); ctx.stroke();

          // ReLU
          ctx.strokeStyle = COLORS.subtle;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let px = x0; px <= x1; px += 3) {
            const xv = ((px - zeroX) / ((x1 - x0) / 2)) * 3;
            const yv = Math.max(0, xv);
            const py = zeroY - (yv / 3.2) * (zeroY - y1);
            if (px === x0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // SiLU
          ctx.strokeStyle = COLORS.forest;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          for (let px = x0; px <= x1; px += 3) {
            const xv = ((px - zeroX) / ((x1 - x0) / 2)) * 3;
            const yv = silu(xv);
            const py = zeroY - (yv / 3.2) * (zeroY - y1);
            if (px === x0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Current gate marker
          const gx = zeroX + (gate / 3) * ((x1 - x0) / 2);
          const gy = zeroY - (silu(gate) / 3.2) * (zeroY - y1);
          ctx.beginPath(); ctx.arc(gx, gy, 6, 0, Math.PI * 2);
          ctx.fillStyle = COLORS.terracotta; ctx.fill();

          ctx.font = "600 10.5px 'IBM Plex Mono', monospace";
          ctx.fillStyle = COLORS.forest; ctx.fillText("SiLU(g) dips negative near g = -1.28", x0 + 6, y1 + 14);
          ctx.fillStyle = COLORS.subtle; ctx.fillText("ReLU(g) = max(0, g)", x0 + 6, y1 + 30);
        } else {
          // 2D Quadrant Heatmap
          const size = Math.min(w - 60, h - 38);
          const ox = (w - size) / 2, oy = 18;
          const res = 24;
          const cell = size / res;
          for (let iy = 0; iy < res; iy++) {
            for (let ix = 0; ix < res; ix++) {
              const gv = -3 + (ix + 0.5) * (6 / res);
              const uv = 3 - (iy + 0.5) * (6 / res);
              const val = silu(gv) * uv;
              const clamped = Math.max(-4, Math.min(4, val)) / 4;
              ctx.fillStyle = clamped >= 0
                ? "rgba(47,111,88," + (0.08 + clamped * 0.72) + ")"
                : "rgba(184,66,42," + (0.08 + -clamped * 0.72) + ")";
              ctx.fillRect(ox + ix * cell, oy + iy * cell, cell + 0.5, cell + 0.5);
            }
          }
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(ox, oy + size / 2); ctx.lineTo(ox + size, oy + size / 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(ox + size / 2, oy); ctx.lineTo(ox + size / 2, oy + size); ctx.stroke();

          ctx.font = "600 10px 'IBM Plex Mono', monospace";
          ctx.fillStyle = COLORS.ink;
          ctx.fillText("Q1 (+/+)", ox + size - 52, oy + 14);
          ctx.fillText("Q4 (-/+)", ox + 6, oy + 14);
          ctx.fillText("Q3 (-/-)", ox + 6, oy + size - 8);
          ctx.fillText("Q2 (+/-)", ox + size - 52, oy + size - 8);

          const px = ox + ((gate + 3) / 6) * size;
          const py = oy + ((3 - up) / 6) * size;
          ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2);
          ctx.fillStyle = COLORS.ink; ctx.fill();
          ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2; ctx.stroke();
        }

        const out = silu(gate) * up;
        const quad = gate >= 0 && up >= 0 ? "Q1 (+/+)" : gate >= 0 && up < 0 ? "Q2 (+/-)" : gate < 0 && up < 0 ? "Q3 (-/- Double Neg)" : "Q4 (-/+)";
        setMetric(refs.out, (out >= 0 ? "+" : "") + out.toFixed(2), out > 0.3 ? "good" : out < -0.3 ? "warn" : null);
        setMetric(refs.quad, quad, quad.indexOf("Q3") === 0 ? "warn" : null);
        setMetric(refs.note, quad.indexOf("Q3") === 0 ? "Two negatives yield positive leak" : out > 0 ? "Fires along +W_down" : "Fires along -W_down");
      }
      render();
      return registerResize(stage, render);
    },

    /* 2.5 Softmax, Temperature & KL Divergence Guard */
    "softmax-kl": (mount) => {
      const baseLogits = [3.2, 2.0, 1.1, 0.5];
      let shift = 0.0, temp = 1.0;
      const labels = ["Paris", "Lyon", "France", "London"];
      const { stage, resize } = setupCanvas(mount, 235);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Intervention Shift on 'London'", 0, 4.5, 0.15, shift, (v) => "+" + v.toFixed(2), (v) => { shift = v; render(); });
      const s2 = makeSlider("Temperature T", 0.3, 2.5, 0.1, temp, (v) => v.toFixed(1), (v) => { temp = v; render(); });
      controls.appendChild(s1.row);
      controls.appendChild(s2.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "p0", label: "P('Paris')" },
        { id: "ent", label: "Entropy H(P)" },
        { id: "kl", label: "KL(P_base || P_new)" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const pBase = softmax(baseLogits, 1.0);
        const curLogits = [baseLogits[0], baseLogits[1], baseLogits[2], baseLogits[3] + shift];
        const pCur = softmax(curLogits, temp);
        const kl = klDiv(pBase, pCur);
        const ent = -pCur.reduce((acc, p) => acc + (p > 1e-9 ? p * Math.log(p) : 0), 0);

        const padL = 74, padR = 26, top = 26, rowH = (h - 52) / labels.length;
        const maxW = Math.max(80, w - padL - padR - 46);
        labels.forEach((lbl, i) => {
          const y = top + i * rowH;
          ctx.font = "600 11.5px 'IBM Plex Mono', monospace";
          ctx.fillStyle = COLORS.ink;
          ctx.textAlign = "right";
          ctx.fillText(lbl, padL - 10, y + 18);

          // Baseline ghost bar
          ctx.fillStyle = "#E5E1D6";
          drawRoundedRect(ctx, padL, y + 4, maxW * pBase[i], 20, 4);
          ctx.fill();

          // Current bar
          ctx.fillStyle = i === 3 && shift > 0.2 ? COLORS.terracotta : COLORS.forest;
          drawRoundedRect(ctx, padL, y + 7, Math.max(3, maxW * pCur[i]), 14, 3);
          ctx.fill();

          ctx.textAlign = "left";
          ctx.fillStyle = COLORS.muted;
          ctx.fillText((pCur[i] * 100).toFixed(1) + "%", padL + maxW + 6, y + 18);
        });

        setMetric(refs.p0, (pCur[0] * 100).toFixed(1) + "%");
        setMetric(refs.ent, ent.toFixed(2) + " nats");
        setMetric(refs.kl, kl.toFixed(2) + " nats" + (kl > 0.5 ? " (OOD)" : " (Safe)"), kl <= 0.5 ? "good" : "warn");
      }
      render();
      return registerResize(stage, render);
    },

    /* 3.1 Gradient Descent Contour */
    "gradient-contour": (mount) => {
      let wx = -2.2, wy = 1.8, lr = 0.22;
      const { stage, resize } = setupCanvas(mount, 240);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Weight w₁", -2.8, 2.8, 0.1, wx, (v) => v.toFixed(1), (v) => { wx = v; render(); });
      const s2 = makeSlider("Learning Rate η", 0.05, 0.5, 0.05, lr, (v) => v.toFixed(2), (v) => { lr = v; render(); });
      const stepBtn = el("button", { type: "button", class: "lab-chip-btn is-active", text: "Take 1 Gradient Step (-η∇L)" });
      stepBtn.addEventListener("click", () => {
        const gx = 0.9 * wx;
        const gy = 1.6 * wy;
        wx = Math.max(-2.8, Math.min(2.8, wx - lr * gx));
        wy = Math.max(-2.2, Math.min(2.2, wy - lr * gy));
        s1.setValue(wx);
        render();
      });
      controls.appendChild(s1.row);
      controls.appendChild(s2.row);
      controls.appendChild(el("div", { class: "lab-btn-row" }, stepBtn));
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "loss", label: "Loss L(w)" },
        { id: "grad", label: "Gradient ∇L" },
        { id: "state", label: "Basin Status" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);
        const cx = w / 2, cy = h / 2, sx = w / 6.5, sy = h / 5.2;

        // Elliptical loss contours
        for (let r = 0.4; r <= 3.0; r += 0.45) {
          ctx.beginPath();
          ctx.ellipse(cx, cy, r * sx * 0.9, r * sy * 0.68, 0, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(47,111,88," + Math.max(0.12, 0.45 - r * 0.1) + ")";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.fillStyle = COLORS.forest;
        ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();

        const px = cx + wx * sx, py = cy - wy * sy;
        const gx = 0.9 * wx, gy = 1.6 * wy;
        drawArrow(ctx, px, py, px - gx * lr * sx * 1.4, py + gy * lr * sy * 1.4, COLORS.terracotta, 2.5);
        ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.ink; ctx.fill();

        const loss = 0.45 * wx * wx + 0.8 * wy * wy;
        setMetric(refs.loss, loss.toFixed(3), loss < 0.25 ? "good" : null);
        setMetric(refs.grad, "[" + gx.toFixed(2) + ", " + gy.toFixed(2) + "]");
        setMetric(refs.state, loss < 0.15 ? "Converged to minimum" : "Descending slope", loss < 0.15 ? "good" : null);
      }
      render();
      return registerResize(stage, render);
    },

    /* 3.2 Backprop Chain Rule Graph */
    "backprop-graph": (mount) => {
      let x = 2.0, wVal = 1.5, target = 5.0;
      const { stage, resize } = setupCanvas(mount, 230);
      const controls = el("div", { class: "lab-controls" });
      const sx = makeSlider("Input x", -2, 4, 0.2, x, (v) => v.toFixed(1), (v) => { x = v; render(); });
      const sw = makeSlider("Weight w", -2, 3, 0.1, wVal, (v) => v.toFixed(1), (v) => { wVal = v; render(); });
      controls.appendChild(sx.row);
      controls.appendChild(sw.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "pred", label: "Forward y = ReLU(w·x)" },
        { id: "gradw", label: "Backward ∂L/∂w" },
        { id: "gate", label: "ReLU Gradient Gate" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const z = x * wVal;
        const y = Math.max(0, z);
        const loss = 0.5 * Math.pow(y - target, 2);
        const dLdy = y - target;
        const dydz = z > 0 ? 1 : 0;
        const dLdw = dLdy * dydz * x;

        const nodes = [
          { lbl: "x=" + x.toFixed(1), sub: "w=" + wVal.toFixed(1), x: w * 0.14 },
          { lbl: "z=" + z.toFixed(2), sub: "w·x", x: w * 0.38 },
          { lbl: "y=" + y.toFixed(2), sub: "ReLU", x: w * 0.62 },
          { lbl: "L=" + loss.toFixed(2), sub: "target=5", x: w * 0.86 }
        ];
        const cy = h / 2;
        const narrow = w < 430;
        const bw = narrow ? Math.min(54, w * 0.17) : 68;
        const half = bw / 2;

        for (let i = 0; i < nodes.length - 1; i++) {
          drawArrow(ctx, nodes[i].x + half + 2, cy - 11, nodes[i + 1].x - half - 2, cy - 11, COLORS.forest, 1.8);
          drawArrow(ctx, nodes[i + 1].x - half - 2, cy + 13, nodes[i].x + half + 2, cy + 13, dydz ? COLORS.terracotta : COLORS.hairline, 1.8);
        }

        nodes.forEach((n) => {
          drawRoundedRect(ctx, n.x - half, cy - 25, bw, 50, 6);
          ctx.fillStyle = COLORS.white;
          ctx.fill();
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.fillStyle = COLORS.ink;
          ctx.font = (narrow ? "600 8.5px" : "600 10.5px") + " 'IBM Plex Mono', monospace";
          ctx.fillText(n.lbl, n.x, cy - 3);
          ctx.fillStyle = COLORS.subtle;
          ctx.font = (narrow ? "8.5px" : "10px") + " 'IBM Plex Mono', monospace";
          ctx.fillText(n.sub, n.x, cy + 13);
        });

        ctx.textAlign = "center";
        ctx.font = "600 10.5px 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.forest;
        ctx.fillText("FORWARD ACTIVATIONS →", w / 2, 26);
        ctx.fillStyle = dydz ? COLORS.terracotta : COLORS.subtle;
        ctx.fillText(dydz ? "← BACKWARD GRADIENTS (∂L/∂w = " + dLdw.toFixed(2) + ")" : "← DEAD RELU: ZERO GRADIENT FLOW", w / 2, h - 18);

        setMetric(refs.pred, y.toFixed(2));
        setMetric(refs.gradw, dLdw.toFixed(2), dydz ? "good" : "warn");
        setMetric(refs.gate, dydz ? "Open (1)" : "Blocked (0)", dydz ? "good" : "warn");
      }
      render();
      return registerResize(stage, render);
    },

    /* 3.3 Architecture & Legibility (InceptionV1 vs ConvNeXt) */
    "arch-legibility": (mount) => {
      let arch = "convnext";
      const data = {
        inception: { name: "InceptionV1 (2014)", bars: [92, 85, 68, 42, 18, 5], note: "No residuals/LayerNorm: late layers exhibit diffuse activation drift." },
        retrained: { name: "InceptionV1 + Modern Reg", bars: [95, 91, 86, 79, 74, 70], note: "Same architecture, modern regularization: legibility jumps to ~70%." },
        convnext: { name: "ConvNeXt (Residuals + Norm)", bars: [98, 97, 98, 99, 99, 99], note: "Parameter-matched with residual stream + LayerNorm: 99% legible final layer" }
      };
      const { stage, resize } = setupCanvas(mount, 235);
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips([
        { label: "InceptionV1 (Original)", value: "inception" },
        { label: "InceptionV1 + Modern Reg", value: "retrained" },
        { label: "ConvNeXt (Residuals + Norm)", value: "convnext" }
      ], "convnext", (v) => { arch = v; render(); });
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "arch", label: "Architecture" },
        { id: "final", label: "Final-Layer Legibility" },
        { id: "lesson", label: "Key Insight" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const cur = data[arch];
        const padL = 42, padR = 20, baseY = h - 42, maxH = h - 78;
        const colW = (w - padL - padR) / cur.bars.length;
        cur.bars.forEach((pct, i) => {
          const x = padL + i * colW + colW * 0.18;
          const bw = colW * 0.64;
          const bh = (pct / 100) * maxH;
          drawRoundedRect(ctx, x, baseY - bh, bw, bh, 5);
          ctx.fillStyle = pct > 75 ? COLORS.forest : pct > 35 ? COLORS.ochre : COLORS.terracotta;
          ctx.fill();
          ctx.fillStyle = COLORS.ink;
          ctx.font = "600 10.5px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(pct + "%", x + bw / 2, baseY - bh - 6);
          ctx.fillStyle = COLORS.subtle;
          ctx.fillText("L" + (i + 1), x + bw / 2, baseY + 16);
        });

        setMetric(refs.arch, cur.name);
        const last = cur.bars[cur.bars.length - 1];
        setMetric(refs.final, last + "%", last > 75 ? "good" : "warn");
        setMetric(refs.lesson, last > 90 ? "Clean learning, not superposition" : "Learning bottleneck");
      }
      render();
      return registerResize(stage, render);
    },

    /* 3.4 Grokking & Phase Transition */
    "grokking-curve": (mount) => {
      let epoch = 6500;
      const { stage, resize } = setupCanvas(mount, 240);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Training Step", 0, 10000, 250, epoch, (v) => v + " steps", (v) => { epoch = v; render(); });
      controls.appendChild(s1.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "phase", label: "Learning Phase" },
        { id: "test", label: "Test Accuracy" },
        { id: "circ", label: "Fourier Circle Circuit" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        // Left: Train vs Test accuracy curves
        const plotW = w * 0.56;
        const padL = 34, top = 26, bot = h - 34;
        ctx.strokeStyle = COLORS.hairline;
        ctx.beginPath(); ctx.moveTo(padL, top); ctx.lineTo(padL, bot); ctx.lineTo(plotW, bot); ctx.stroke();

        // Train acc (fast jump)
        ctx.strokeStyle = COLORS.blue;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const e = i * 250;
          const acc = 1 / (1 + Math.exp(-(e - 800) / 220));
          const x = padL + (i / 40) * (plotW - padL);
          const y = bot - acc * (bot - top);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Test acc (delayed grokking phase transition around 5500)
        ctx.strokeStyle = COLORS.forest;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const e = i * 250;
          const acc = 1 / (1 + Math.exp(-(e - 5800) / 480));
          const x = padL + (i / 40) * (plotW - padL);
          const y = bot - acc * (bot - top);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Current epoch scrubber line
        const curX = padL + (epoch / 10000) * (plotW - padL);
        ctx.strokeStyle = COLORS.terracotta;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(curX, top); ctx.lineTo(curX, bot); ctx.stroke();
        ctx.setLineDash([]);

        // Right: Modular arithmetic circle crystallizing
        const cx = plotW + (w - plotW) / 2;
        const cy = h / 2;
        const rad = Math.min(62, (w - plotW) * 0.34);
        const grokProgress = 1 / (1 + Math.exp(-(epoch - 5800) / 650));

        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(47,111,88," + (0.15 + grokProgress * 0.7) + ")";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        const N = 12;
        for (let i = 0; i < N; i++) {
          const cleanAng = (i / N) * Math.PI * 2;
          const noisyAng = cleanAng + (1 - grokProgress) * Math.sin(i * 4.3) * 1.4;
          const noisyR = rad * (0.4 + 0.6 * grokProgress + (1 - grokProgress) * 0.45 * Math.cos(i * 3.1));
          const px = cx + Math.cos(noisyAng) * noisyR;
          const py = cy + Math.sin(noisyAng) * noisyR;
          ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = grokProgress > 0.6 ? COLORS.forest : COLORS.terracotta;
          ctx.fill();
        }
        ctx.font = "600 10px 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "center";
        ctx.fillText("mod-p embeddings", cx, h - 14);

        const testAcc = Math.round(grokProgress * 100);
        const phase = epoch < 1500 ? "1 · Memorization" : epoch < 5200 ? "2 · Circuit Formation + Weight Decay" : "3 · Grokked Cleanup";
        setMetric(refs.phase, phase, epoch >= 5800 ? "good" : null);
        setMetric(refs.test, testAcc + "%", testAcc > 85 ? "good" : "warn");
        setMetric(refs.circ, Math.round(grokProgress * 100) + "% crystallized");
      }
      render();
      return registerResize(stage, render);
    },

    /* 3.5 Training-Checkpoint Neuron Trajectory (Cammarata, 2026) */
    "checkpoint-tree": (mount) => {
      let stepIdx = 3;
      const epochs = ["Epoch 0.7", "Epoch 1.5", "Epoch 3.0", "Epoch 12.0"];
      const inc = [
        [85, 5, 5, 5, 0],
        [45, 22, 18, 12, 3],
        [20, 26, 14, 28, 12],
        [8, 32, 8, 30, 22]
      ];
      const cnx = [
        [86, 6, 4, 4, 0],
        [72, 14, 8, 6, 0],
        [88, 5, 2, 5, 0],
        [95, 1, 0, 4, 0]
      ];
      const cats = ["Rapeseed fields", "Tennis balls", "Green fruit", "Dogs in grass", "Broccoli"];
      const { stage, resize } = setupCanvas(mount, 245);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Training Checkpoint", 0, 3, 1, stepIdx, (v) => epochs[v], (v) => { stepIdx = v; render(); });
      controls.appendChild(s1.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "ep", label: "Checkpoint" },
        { id: "inc", label: "InceptionV1 N338" },
        { id: "cnx", label: "ConvNeXt N399" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const narrow = w < 430;
        const padL = narrow ? 98 : 112, midGap = narrow ? 14 : 24;
        const halfW = Math.max(48, (w - padL - midGap - 18) / 2);
        const top = 34, rowH = (h - 52) / cats.length;

        ctx.font = (narrow ? "600 9px" : "600 10.5px") + " 'IBM Plex Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillStyle = COLORS.terracotta;
        ctx.fillText(narrow ? "INCEPTION V1" : "INCEPTION V1 (DRIFT)", padL, 20);
        ctx.fillStyle = COLORS.forest;
        ctx.fillText(narrow ? "CONVNEXT" : "CONVNEXT (PRUNES)", padL + halfW + midGap, 20);

        cats.forEach((c, i) => {
          const y = top + i * rowH;
          ctx.font = "11px 'Inter', sans-serif";
          ctx.fillStyle = COLORS.ink;
          ctx.textAlign = "right";
          ctx.fillText(c, padL - 10, y + 16);

          const v1 = inc[stepIdx][i];
          const v2 = cnx[stepIdx][i];

          ctx.fillStyle = "#EAE6DC";
          ctx.fillRect(padL, y + 6, halfW, 13);
          ctx.fillStyle = i === 0 ? COLORS.ochre : COLORS.terracotta;
          ctx.fillRect(padL, y + 6, (v1 / 100) * halfW, 13);

          ctx.fillStyle = "#EAE6DC";
          ctx.fillRect(padL + halfW + midGap, y + 6, halfW, 13);
          ctx.fillStyle = COLORS.forest;
          ctx.fillRect(padL + halfW + midGap, y + 6, (v2 / 100) * halfW, 13);
        });

        setMetric(refs.ep, epochs[stepIdx]);
        setMetric(refs.inc, inc[stepIdx][0] + "% fields (recursive drift)", inc[stepIdx][0] < 30 ? "warn" : null);
        setMetric(refs.cnx, cnx[stepIdx][0] + "% fields (clean)", "good");
      }
      render();
      return registerResize(stage, render);
    },

    /* 4.1 Tokenization & Embedding Lookup */
    "token-embed": (mount) => {
      const presets = {
        mi: { toks: ["Mech", "an", "istic", " inter", "pret", "ability"], ids: [4412, 276, 3011, 987, 7312, 1842], next: [["research", 46], ["methods", 24], ["circuits", 18], ["tools", 12]] },
        code: { toks: ["def", " patch", "_", "head", "(", "x", "):"], ids: [755, 8920, 62, 2241, 7, 87, 2599], next: [["\\n    return", 52], ["\\n    act", 28], ["\\n    # ", 13], [" pass", 7]] },
        math: { toks: ["9", ".", "11", " >", " 9", ".", "9"], ids: [24, 13, 806, 1875, 860, 13, 24], next: [[" is", 58], ["?", 22], [" evaluates", 12], [" equals", 8]] }
      };
      let key = "mi", sel = 0;
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips([
        { label: "Prose", value: "mi" },
        { label: "Python Code", value: "code" },
        { label: "Decimal Split (9.11 vs 9.9)", value: "math" }
      ], "mi", (v) => { key = v; sel = 0; renderTokens(); renderCanvas(); });
      controls.appendChild(chips.row);
      const tokenStrip = el("div", { class: "lab-token-strip" });
      mount.appendChild(controls);
      mount.appendChild(tokenStrip);
      const { stage, resize } = setupCanvas(mount, 195);
      const { grid, refs } = makeMetrics([
        { id: "tok", label: "Selected Token" },
        { id: "id", label: "Vocab Row ID" },
        { id: "top", label: "Top W_U Prediction" }
      ]);
      mount.appendChild(grid);

      function renderTokens() {
        tokenStrip.textContent = "";
        presets[key].toks.forEach((t, i) => {
          const b = el("button", {
            type: "button",
            class: "lab-token" + (i === sel ? " is-selected" : ""),
            style: "background:" + (i % 2 === 0 ? "#EFF7F3" : "#FBF6EA") + ";",
            text: t
          });
          b.addEventListener("click", () => { sel = i; renderTokens(); renderCanvas(); });
          tokenStrip.appendChild(b);
        });
      }
      function renderCanvas() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);
        const cur = presets[key];
        const id = cur.ids[sel];

        const narrow = w < 440;
        // Left: Embedding vector bars W_E[id]
        ctx.font = (narrow ? "600 9.5px" : "600 10.5px") + " 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.ink;
        ctx.textAlign = "left";
        ctx.fillText(narrow ? "W_E[" + id + "] EMBED" : "W_E[" + id + "] EMBEDDING VECTOR (d_model)", 16, 22);
        const nBars = narrow ? 14 : 18;
        const bw = (w * 0.44) / nBars;
        const midY = 105;
        for (let i = 0; i < nBars; i++) {
          const val = Math.sin(id * 0.13 + i * 1.7) * 0.85;
          const bh = val * 44;
          ctx.fillStyle = val >= 0 ? COLORS.forest : COLORS.terracotta;
          ctx.fillRect(16 + i * bw, val >= 0 ? midY - bh : midY, Math.max(2, bw - 3), Math.abs(bh));
        }

        // Right: Top W_U unembedding logits
        const rx = w * 0.52;
        ctx.fillStyle = COLORS.ink;
        ctx.fillText(narrow ? "W_U NEXT LOGITS" : "TOP NEXT TOKENS (W_U · h_L)", rx, 22);
        cur.next.forEach((item, i) => {
          const y = 44 + i * 32;
          ctx.fillStyle = COLORS.muted;
          const lbl = item[0].trim().slice(0, narrow ? 8 : 12);
          ctx.fillText(lbl, rx, y + 13);
          ctx.fillStyle = COLORS.forest;
          const barX = rx + (narrow ? 62 : 76);
          const avail = Math.max(24, w - barX - 16);
          const barW = (avail * item[1]) / 65;
          drawRoundedRect(ctx, barX, y + 2, Math.max(8, barW), 14, 3);
          ctx.fill();
        });

        setMetric(refs.tok, '"' + cur.toks[sel] + '"');
        setMetric(refs.id, "#" + id);
        setMetric(refs.top, '"' + cur.next[0][0].trim() + '" (' + cur.next[0][1] + '%)', "good");
      }
      renderTokens();
      renderCanvas();
      return registerResize(stage, renderCanvas);
    },

    /* 4.2 Residual Stream Shared Bus */
    "residual-highway": (mount) => {
      const enabled = { attn0: true, mlp0: true, attn1: true, mlp1: true };
      const contrib = {
        embed: { x: 0.9, y: 0.2 },
        attn0: { x: 0.4, y: 0.8 },
        mlp0: { x: 0.7, y: -0.3 },
        attn1: { x: -0.2, y: 0.9 },
        mlp1: { x: 0.8, y: 0.5 }
      };
      const { stage, resize } = setupCanvas(mount, 235);
      const controls = el("div", { class: "lab-controls" });
      const row = el("div", { class: "lab-btn-row" });
      ["attn0", "mlp0", "attn1", "mlp1"].forEach((k) => {
        const btn = el("button", { type: "button", class: "lab-chip-btn is-active", "aria-pressed": "true", text: k.toUpperCase() + " Writer" });
        btn.addEventListener("click", () => {
          enabled[k] = !enabled[k];
          btn.classList.toggle("is-active", enabled[k]);
          btn.setAttribute("aria-pressed", enabled[k] ? "true" : "false");
          render();
        });
        row.appendChild(btn);
      });
      controls.appendChild(row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "sum", label: "Final Residual State h_L" },
        { id: "writers", label: "Active Writers" },
        { id: "prop", label: "Linearity Property" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const yBus = h * 0.52;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(26, yBus); ctx.lineTo(w - 26, yBus); ctx.stroke();

        const slots = [
          { k: "embed", lbl: "W_E", on: true, x: w * 0.12, col: COLORS.ink },
          { k: "attn0", lbl: "Attn L0", on: enabled.attn0, x: w * 0.31, col: COLORS.blue },
          { k: "mlp0", lbl: "MLP L0", on: enabled.mlp0, x: w * 0.50, col: COLORS.forest },
          { k: "attn1", lbl: "Attn L1", on: enabled.attn1, x: w * 0.69, col: COLORS.blue },
          { k: "mlp1", lbl: "MLP L1", on: enabled.mlp1, x: w * 0.88, col: COLORS.forest }
        ];

        let rx = contrib.embed.x, ry = contrib.embed.y;
        slots.forEach((s, i) => {
          if (i > 0 && s.on) { rx += contrib[s.k].x; ry += contrib[s.k].y; }
          const by = i % 2 === 1 ? yBus - 68 : yBus + 36;
          drawRoundedRect(ctx, s.x - 32, by, 64, 30, 5);
          ctx.fillStyle = s.on ? COLORS.white : COLORS.surface;
          ctx.fill();
          ctx.strokeStyle = s.on ? s.col : COLORS.hairline;
          ctx.lineWidth = s.on ? 1.8 : 1;
          ctx.stroke();
          ctx.fillStyle = s.on ? s.col : COLORS.subtle;
          ctx.font = "600 10px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(s.lbl, s.x, by + 18);

          // Additive "+" junction on bus
          ctx.beginPath();
          ctx.arc(s.x, yBus, 9, 0, Math.PI * 2);
          ctx.fillStyle = s.on ? s.col : COLORS.surface;
          ctx.fill();
          ctx.fillStyle = s.on ? "#FFFFFF" : COLORS.subtle;
          ctx.fillText("+", s.x, yBus + 3.5);
        });

        const nActive = 1 + Object.values(enabled).filter(Boolean).length;
        setMetric(refs.sum, "[" + rx.toFixed(1) + ", " + ry.toFixed(1) + "]", "good");
        setMetric(refs.writers, nActive + " / 5 additive terms");
        setMetric(refs.prop, "h_L = Σ writers (Exact sum)");
      }
      render();
      return registerResize(stage, render);
    },

    /* 4.3 QK & OV Attention Matrix */
    "qk-ov-attention": (mount) => {
      const toks = ["The", "scientist", "who", "studied", "neurons", "smiled"];
      const weights = [
        [1.0, 0, 0, 0, 0, 0],
        [0.35, 0.65, 0, 0, 0, 0],
        [0.10, 0.78, 0.12, 0, 0, 0],
        [0.05, 0.52, 0.30, 0.13, 0, 0],
        [0.04, 0.12, 0.08, 0.61, 0.15, 0],
        [0.04, 0.68, 0.06, 0.10, 0.07, 0.05]
      ];
      let queryIdx = 5;
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips(toks.map((t, i) => ({ label: "Query: " + t, value: i })), 5, (v) => { queryIdx = v; render(); });
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { stage, resize } = setupCanvas(mount, 230);
      const { grid, refs } = makeMetrics([
        { id: "qk", label: "QK Top Source" },
        { id: "wt", label: "Attention Weight" },
        { id: "ov", label: "OV Circuit Action" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const rowW = weights[queryIdx];
        const padL = 78, padR = 26, top = 26, rh = (h - 46) / toks.length;
        const maxBar = Math.max(80, w - padL - padR - 45);
        let bestI = 0;
        rowW.forEach((val, i) => { if (val > rowW[bestI]) bestI = i; });

        toks.forEach((t, i) => {
          const y = top + i * rh;
          ctx.font = "600 11px 'IBM Plex Mono', monospace";
          ctx.textAlign = "right";
          ctx.fillStyle = i <= queryIdx ? COLORS.ink : COLORS.hairline;
          ctx.fillText(t, padL - 10, y + 15);

          if (i <= queryIdx) {
            ctx.fillStyle = i === bestI ? COLORS.forest : COLORS.blue;
            drawRoundedRect(ctx, padL, y + 4, Math.max(3, maxBar * val(rowW[i])), 14, 3);
            ctx.fill();
            ctx.textAlign = "left";
            ctx.fillStyle = COLORS.muted;
            ctx.fillText(Math.round(rowW[i] * 100) + "%", padL + maxBar + 6, y + 15);
          } else {
            ctx.textAlign = "left";
            ctx.fillStyle = COLORS.hairline;
            ctx.fillText("causal mask (future)", padL + 4, y + 15);
          }
        });

        function val(x) { return x; }

        setMetric(refs.qk, '"' + toks[bestI] + '" → "' + toks[queryIdx] + '"', "good");
        setMetric(refs.wt, Math.round(rowW[bestI] * 100) + "%");
        setMetric(refs.ov, 'Copies "' + toks[bestI] + '" features via W_OV');
      }
      render();
      return registerResize(stage, render);
    },

    /* 4.4 Induction Head Step-Through */
    "induction-head": (mount) => {
      let stageStep = 2;
      const toks = ["[BOS]", "Durs", "ley", "lived", "at", "Privet", "...", "Durs", "→ ?"];
      const { stage, resize } = setupCanvas(mount, 225);
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips([
        { label: "Step 1: Layer 0 Prev-Token Head", value: 0 },
        { label: "Step 2: Layer 1 K-Composition", value: 1 },
        { label: "Step 3: OV Copies 'ley'", value: 2 }
      ], 2, (v) => { stageStep = v; render(); });
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "l0", label: "Layer 0 Role" },
        { id: "l1", label: "Layer 1 Role" },
        { id: "pred", label: "Predicted Next Token" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const pad = 16;
        const stepX = (w - pad * 2) / toks.length;
        const yTok = h * 0.62;

        toks.forEach((t, i) => {
          const x = pad + (i + 0.5) * stepX;
          const isHighlight = (i === 1 && stageStep >= 0) || (i === 2 && stageStep >= 0) || (i === 7 && stageStep >= 1) || (i === 8 && stageStep === 2);
          drawRoundedRect(ctx, x - stepX * 0.44, yTok - 15, stepX * 0.88, 30, 5);
          ctx.fillStyle = isHighlight ? (i === 2 ? COLORS.forestLight : COLORS.ochreLight) : COLORS.white;
          ctx.fill();
          ctx.strokeStyle = isHighlight ? (i === 2 ? COLORS.forest : COLORS.ochre) : COLORS.hairline;
          ctx.stroke();
          ctx.fillStyle = COLORS.ink;
          ctx.font = (w < 430 ? "600 8px" : "600 10px") + " 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          const disp = w < 430 ? t.replace("[BOS]", "BOS").replace("Privet", "Priv").replace("lived", "live") : t;
          ctx.fillText(disp, x, yTok + 3.5);
        });

        // Arc 1: Prev-token head (1 -> 2)
        const x1 = pad + 1.5 * stepX;
        const x2 = pad + 2.5 * stepX;
        const x7 = pad + 7.5 * stepX;
        const x8 = pad + 8.5 * stepX;

        ctx.strokeStyle = COLORS.blue;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x1, yTok - 18);
        ctx.quadraticCurveTo((x1 + x2) / 2, yTok - 64, x2, yTok - 18);
        ctx.stroke();
        ctx.fillStyle = COLORS.blue;
        ctx.font = "600 9.5px 'IBM Plex Mono', monospace";
        ctx.fillText("L0 Prev-Tok", (x1 + x2) / 2, yTok - 54);

        if (stageStep >= 1) {
          ctx.strokeStyle = COLORS.forest;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(x7, yTok - 18);
          ctx.quadraticCurveTo((x2 + x7) / 2, 22, x2, yTok - 18);
          ctx.stroke();
          ctx.fillStyle = COLORS.forest;
          ctx.fillText("L1 Induction matches 'prev was Durs'", (x2 + x7) / 2, 28);
        }
        if (stageStep === 2) {
          drawArrow(ctx, x2, yTok + 18, x8, yTok + 18, COLORS.terracotta, 2.2);
          ctx.fillStyle = COLORS.terracotta;
          ctx.fillText("OV copies 'ley' → boosts logit('ley')", (x2 + x8) / 2, yTok + 44);
        }

        setMetric(refs.l0, 'Stamps "prev=Durs" onto "ley"');
        setMetric(refs.l1, stageStep >= 1 ? 'Attends from "Durs" → "ley"' : "Waiting...");
        setMetric(refs.pred, stageStep === 2 ? '"ley" (94%)' : "Uncertain (12%)", stageStep === 2 ? "good" : null);
      }
      render();
      return registerResize(stage, render);
    },

    /* 4.5 SwiGLU + RMSNorm Block Inspector */
    "swiglu-rmsnorm": (mount) => {
      let g = 1.8, u = 1.4, normScale = 1.0;
      const { stage, resize } = setupCanvas(mount, 230);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Gate (W_gate·x)", -2.5, 2.5, 0.1, g, (v) => v.toFixed(1), (v) => { g = v; render(); });
      const s2 = makeSlider("Up (W_up·x)", -2.5, 2.5, 0.1, u, (v) => v.toFixed(1), (v) => { u = v; render(); });
      const s3 = makeSlider("RMSNorm Perturbation", 0.5, 2.0, 0.1, normScale, (v) => v.toFixed(1) + "×", (v) => { normScale = v; render(); });
      controls.appendChild(s1.row);
      controls.appendChild(s2.row);
      controls.appendChild(s3.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "act", label: "Neuron Activation" },
        { id: "rms", label: "RMSNorm Ratio" },
        { id: "warn", label: "Denominator Audit" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const act = silu(g / normScale) * (u / normScale);
        const narrow = w < 440;
        const bw = narrow ? Math.min(58, w * 0.185) : 80;
        const half = bw / 2;
        const nodes = [
          { x: w * 0.12, y: h / 2, lbl: narrow ? "Norm" : "RMSNorm", sub: normScale.toFixed(1) + "×", col: Math.abs(normScale - 1) > 0.3 ? COLORS.terracotta : COLORS.ink },
          { x: w * 0.38, y: h * 0.28, lbl: narrow ? "SiLU(g)" : "SiLU(W_gate)", sub: silu(g / normScale).toFixed(2), col: COLORS.blue },
          { x: w * 0.38, y: h * 0.72, lbl: narrow ? "W_up·x" : "W_up·x", sub: (u / normScale).toFixed(2), col: COLORS.ochre },
          { x: w * 0.64, y: h / 2, lbl: narrow ? "⊙ Gate" : "⊙ Multiply", sub: act.toFixed(2), col: COLORS.forest },
          { x: w * 0.88, y: h / 2, lbl: "W_down", sub: "→ Resid", col: COLORS.ink }
        ];
        drawArrow(ctx, nodes[0].x + half, nodes[0].y, nodes[1].x - half, nodes[1].y, COLORS.subtle, 1.5);
        drawArrow(ctx, nodes[0].x + half, nodes[0].y, nodes[2].x - half, nodes[2].y, COLORS.subtle, 1.5);
        drawArrow(ctx, nodes[1].x + half, nodes[1].y, nodes[3].x - half, nodes[3].y, COLORS.blue, 1.6);
        drawArrow(ctx, nodes[2].x + half, nodes[2].y, nodes[3].x - half, nodes[3].y, COLORS.ochre, 1.6);
        drawArrow(ctx, nodes[3].x + half, nodes[3].y, nodes[4].x - half, nodes[4].y, COLORS.forest, 2.0);

        nodes.forEach((n) => {
          drawRoundedRect(ctx, n.x - half, n.y - 23, bw, 46, 6);
          ctx.fillStyle = COLORS.white;
          ctx.fill();
          ctx.strokeStyle = n.col;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.fillStyle = n.col;
          ctx.font = (narrow ? "600 8.5px" : "600 9.5px") + " 'IBM Plex Mono', monospace";
          ctx.fillText(n.lbl, n.x, n.y - 3);
          ctx.fillStyle = COLORS.ink;
          ctx.fillText(n.sub, n.x, n.y + 12);
        });

        setMetric(refs.act, act.toFixed(2), act > 0.2 ? "good" : null);
        setMetric(refs.rms, normScale.toFixed(2) + "×", Math.abs(normScale - 1) <= 0.2 ? "good" : "warn");
        setMetric(refs.warn, Math.abs(normScale - 1) <= 0.2 ? "Clean scale parity" : "Denominator shift distorts all units", Math.abs(normScale - 1) <= 0.2 ? "good" : "warn");
      }
      render();
      return registerResize(stage, render);
    },

    /* 5.1 Neuron Poles, Raw Activations & Natural Sparsity */
    "neuron-tail": (mount) => {
      let thresh = 97;
      const { stage, resize } = setupCanvas(mount, 235);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Activation Percentile Cutoff", 50, 99.5, 0.5, thresh, (v) => "p" + v.toFixed(1), (v) => { thresh = v; render(); });
      controls.appendChild(s1.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "freq", label: "Firing Rate (per page)" },
        { id: "impact", label: "Causal Influence Captured" },
        { id: "purity", label: "Semantic Specificity" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const padL = 36, padR = 24, baseY = h - 38, maxH = h - 72;
        const bins = 40;
        const bw = (w - padL - padR) / bins;
        const cutBin = Math.floor(((thresh - 50) / 50) * (bins - 1));

        for (let i = 0; i < bins; i++) {
          const xNorm = i / (bins - 1);
          // Heavy-tailed activation density (most near 0, rare extreme tail)
          const density = Math.exp(-xNorm * 5.2);
          const bh = Math.max(4, density * maxH);
          const isTail = i >= cutBin;
          ctx.fillStyle = isTail ? COLORS.forest : "#D8D4C9";
          ctx.fillRect(padL + i * bw, baseY - bh, bw - 2, bh);
        }

        const cutX = padL + cutBin * bw;
        ctx.strokeStyle = COLORS.terracotta;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(cutX, 20); ctx.lineTo(cutX, baseY); ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = "600 10.5px 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.terracotta;
        ctx.textAlign = "right";
        ctx.fillText("Cutoff p" + thresh.toFixed(1), Math.max(padL + 90, cutX - 6), 30);
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "left";
        ctx.fillText("Weak background (low causal effect)", padL, baseY + 20);
        ctx.textAlign = "right";
        ctx.fillStyle = COLORS.forest;
        ctx.fillText("High-activation tail →", w - padR, baseY + 20);

        const tailFrac = (100 - thresh) / 100;
        const perPage = Math.max(0.2, tailFrac * 400).toFixed(1);
        const causalShare = thresh >= 97 ? 84 : thresh >= 90 ? 93 : 98;
        const purity = Math.min(98, Math.round(45 + (thresh - 50) * 1.06));
        setMetric(refs.freq, "~" + perPage + "× / page");
        setMetric(refs.impact, causalShare + "% of effect", "good");
        setMetric(refs.purity, purity + "% crisp", purity > 85 ? "good" : "warn");
      }
      render();
      return registerResize(stage, render);
    },

    /* 5.2 SwiGLU Double-Negative Sign Regime (Q3) */
    "swiglu-q3-trap": (mount) => {
      let split = true;
      const examples = [
        { txt: '"...awarded the Nobel Prize in chemistry..."', q: "Q1", g: 2.4, u: 1.9, act: "+4.2" },
        { txt: '"...Stockholm ceremony honored the laureates..."', q: "Q1", g: 2.1, u: 1.7, act: "+3.2" },
        { txt: '"...syntax error on line 44 of parser.rs..."', q: "Q3", g: -1.3, u: -2.8, act: "+0.78" },
        { txt: '"...HTTP 502 gateway timeout retry..."', q: "Q3", g: -1.2, u: -2.5, act: "+0.68" }
      ];
      const { stage, resize } = setupCanvas(mount, 200);
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips([
        { label: "Unsplit Raw Activations (Mixed)", value: false },
        { label: "Split by sign(gate) × sign(up)", value: true }
      ], true, (v) => { split = v; render(); });
      controls.appendChild(chips.row);
      mount.appendChild(controls);

      const listBox = el("div", { class: "lab-controls" });
      mount.appendChild(listBox);
      const { grid, refs } = makeMetrics([
        { id: "diag", label: "Microscope Diagnosis" },
        { id: "q1", label: "Q1 (+/+) Meaning" },
        { id: "q3", label: "Q3 (-/-) Leak" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const cx = w / 2, cy = h / 2;
        if (split) {
          ctx.fillStyle = COLORS.forestLight;
          ctx.fillRect(cx, 14, w / 2 - 18, cy - 14);
          ctx.fillStyle = COLORS.terracottaLight;
          ctx.fillRect(18, cy, cx - 18, h - cy - 14);
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(18, cy); ctx.lineTo(w - 18, cy); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx, 14); ctx.lineTo(cx, h - 14); ctx.stroke();
          ctx.font = "600 10px 'IBM Plex Mono', monospace";
          ctx.fillStyle = COLORS.forest; ctx.textAlign = "right"; ctx.fillText("Q1 (+/+) Nobel", w - 24, 28);
          ctx.fillStyle = COLORS.terracotta; ctx.textAlign = "left"; ctx.fillText("Q3 (-/-) Code Leak", 24, h - 22);
        } else {
          ctx.strokeStyle = COLORS.hairline;
          ctx.beginPath(); ctx.moveTo(24, cy); ctx.lineTo(w - 24, cy); ctx.stroke();
          ctx.font = "600 10px 'IBM Plex Mono', monospace";
          ctx.fillStyle = COLORS.muted; ctx.textAlign = "center";
          ctx.fillText("1D POSITIVE ACTIVATION AXIS (Q1 & Q3 MIXED TOGETHER)", w / 2, 26);
        }

        examples.forEach((ex) => {
          const isQ3 = ex.q === "Q3";
          const px = split ? cx + (ex.g / 3.2) * (w / 2 - 34) : 44 + (parseFloat(ex.act) / 4.8) * (w - 88);
          const py = split ? cy - (ex.u / 3.2) * (h / 2 - 26) : cy + (isQ3 ? 12 : -12);
          ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2);
          ctx.fillStyle = split ? (isQ3 ? COLORS.terracotta : COLORS.forest) : COLORS.ochre;
          ctx.fill();
          ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 1.5; ctx.stroke();
        });

        listBox.textContent = "";
        examples.forEach((ex) => {
          const isQ3 = ex.q === "Q3";
          const row = el("div", {
            style: "display:flex;justify-content:space-between;align-items:center;gap:0.6rem;flex-wrap:wrap;padding:0.5rem 0.65rem;border-radius:6px;background:" + (split ? (isQ3 ? "#FCF3F0" : "#EFF7F3") : "#FFFFFF") + ";border:1px solid " + (split ? (isQ3 ? "#E8C5BC" : "#BDD8CC") : "#D4D0C5") + ";"
          }, [
            el("span", { style: "font-size:0.83rem;color:#1A1A18;", text: ex.txt }),
            el("span", {
              style: "font-family:var(--font-mono);font-size:0.73rem;font-weight:600;color:" + (split && isQ3 ? "#B8422A" : "#2F6F58") + ";",
              text: split ? (ex.q + " (g=" + ex.g + ", u=" + ex.u + ") → " + ex.act) : ("act = " + ex.act)
            })
          ]);
          listBox.appendChild(row);
        });
        setMetric(refs.diag, split ? "Q1 and Q3 Separated Cleanly" : "Apparent 'Nobel + Code Error' Mixture", split ? "good" : "warn");
        setMetric(refs.q1, "Scientific prizes (pure)", "good");
        setMetric(refs.q3, split ? "SiLU(-1.3) × (-2.8) > 0 leak" : "Hidden inside positive tail", split ? "good" : "warn");
      }
      render();
      return registerResize(stage, render);
    },

    /* 5.3 Context Motifs: Punctuation Summaries & Look-Ahead */
    "context-motifs": (mount) => {
      let mode = "full";
      const toks = [
        { t: "The", a: 0.05 }, { t: "steamer", a: 0.25 }, { t: "pulled", a: 0.12 }, { t: "into", a: 0.15 },
        { t: "harbor", a: 0.32 }, { t: ",", a: 0.96 }, { t: "awaiting", a: 0.20 }, { t: "the", a: 0.88 }, { t: "boat", a: 0.14 }
      ];
      const { stage, resize } = setupCanvas(mount, 190);
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips([
        { label: "Backward-Only Peak View", value: "naive" },
        { label: "Full Context + Next-Token Look-Ahead", value: "full" }
      ], "full", (v) => { mode = v; render(); });
      controls.appendChild(chips.row);
      mount.appendChild(controls);

      const strip = el("div", { class: "lab-token-strip" });
      mount.appendChild(strip);
      const { grid, refs } = makeMetrics([
        { id: "peak", label: "Peak Tokens" },
        { id: "read", label: "Interpretation" },
        { id: "motif", label: "Language Motif" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const padL = 18, padR = 18, baseY = h - 38, maxH = h - 72;
        const step = (w - padL - padR) / toks.length;

        const narrow = w < 440;
        const shortToks = ["The", "stm", "pull", "into", "harb", ",", "wait", "the", "boat"];
        toks.forEach((item, i) => {
          const x = padL + i * step + step * 0.14;
          const bw = step * 0.72;
          const bh = Math.max(4, item.a * maxH);
          const strong = item.a > 0.7;
          ctx.fillStyle = strong ? COLORS.forest : mode === "full" ? COLORS.blueLight : "#E4E0D5";
          drawRoundedRect(ctx, x, baseY - bh, bw, bh, 3);
          ctx.fill();
          ctx.font = (narrow ? "600 8.5px" : "600 9.5px") + " 'IBM Plex Mono', monospace";
          ctx.fillStyle = strong ? COLORS.ink : COLORS.subtle;
          ctx.textAlign = "center";
          ctx.fillText(narrow ? shortToks[i] : item.t, x + bw / 2, baseY + 15);
        });

        if (mode === "full") {
          const xComma = padL + 5.5 * step;
          const xThe = padL + 7.5 * step;
          const xBoat = padL + 8.5 * step;
          ctx.font = (narrow ? "600 8.5px" : "600 9.5px") + " 'IBM Plex Mono', monospace";
          ctx.fillStyle = COLORS.forest;
          ctx.textAlign = narrow ? "right" : "center";
          ctx.fillText(narrow ? "Summary" : "Clause Summary", narrow ? xComma + 12 : xComma, 19);
          drawArrow(ctx, xThe, 32, xBoat, 32, COLORS.terracotta, 2);
          ctx.fillStyle = COLORS.terracotta;
          ctx.textAlign = narrow ? "right" : "center";
          ctx.fillText(narrow ? "Next: 'boat'" : "Predicts 'boat'", narrow ? w - 14 : (xThe + xBoat) / 2 - 14, 19);
        }

        strip.textContent = "";
        toks.forEach((item, idx) => {
          const strong = item.a > 0.7;
          const hiddenCtx = mode === "naive" && !strong;
          const bg = strong ? "rgba(47,111,88,0.28)" : item.a > 0.2 ? "rgba(178,116,22,0.14)" : "transparent";
          const span = el("span", {
            class: "lab-token",
            style: "background:" + bg + ";opacity:" + (hiddenCtx ? "0.28" : "1") + ";" + (idx === 8 && mode === "full" ? "border:1.5px dashed #B8422A;" : ""),
            text: item.t + (strong ? " (" + item.a.toFixed(2) + ")" : "")
          });
          strip.appendChild(span);
        });
        setMetric(refs.peak, '"," (0.96) and "the" (0.88)');
        setMetric(refs.read, mode === "naive" ? "Appears to fire on random punctuation" : "Maritime summary on comma + look-ahead 'boat'", mode === "full" ? "good" : "warn");
        setMetric(refs.motif, mode === "full" ? "Summary + Look-Ahead Motif" : "Missed without forward logits");
      }
      render();
      return registerResize(stage, render);
    },

    /* 5.4 Recursive Generalization Route Tree */
    "recursive-routes": (mount) => {
      let activeBranch = 2;
      const branches = [
        { id: 0, title: "Core Root: 'iy' bigram", route: "L3 token orthography → L9 'iy'", pct: "54%", ex: "Miyazaki, Riyadh, Diyala" },
        { id: 1, title: "Branch 1: 'diy' craft context", route: "L9 'iy' + L14 hardware/crafts", pct: "31%", ex: "diy shelving, diy solar panel" },
        { id: 2, title: "Branch 2: 'do it yourself' (no 'iy')", route: "L14 crafts + L19 idiom bridge", pct: "15%", ex: "do it yourself weekend guide" }
      ];
      const { stage, resize } = setupCanvas(mount, 225);
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips(branches.map((b) => ({ label: b.title, value: b.id })), 2, (v) => { activeBranch = v; render(); });
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "route", label: "Upstream Circuit Route" },
        { id: "share", label: "Top-100 Firing Share" },
        { id: "ex", label: "Trigger Examples" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const narrow = w < 440;
        const w0 = narrow ? 46 : 66, w1 = narrow ? 52 : 68, w2 = narrow ? 96 : 112, w3 = narrow ? 74 : 84;
        const n0 = { x: w * 0.14, y: h * 0.5, lbl: '"iy"' };
        const n1 = { x: w * 0.43, y: h * 0.34, lbl: '"diy"' };
        const n2 = { x: w * 0.79, y: h * 0.34, lbl: '"do it yourself"' };
        const n3 = { x: w * 0.45, y: h * 0.72, lbl: '"Miyazaki"' };

        drawArrow(ctx, n0.x + w0 / 2 + 2, n0.y - 6, n1.x - w1 / 2 - 2, n1.y, activeBranch >= 1 ? COLORS.forest : COLORS.hairline, 2);
        drawArrow(ctx, n1.x + w1 / 2 + 2, n1.y, n2.x - w2 / 2 - 2, n2.y, activeBranch === 2 ? COLORS.terracotta : COLORS.hairline, 2.2);
        drawArrow(ctx, n0.x + w0 / 2 + 2, n0.y + 8, n3.x - w3 / 2 - 2, n3.y, activeBranch === 0 ? COLORS.forest : COLORS.hairline, 1.8);

        [
          { n: n0, w: w0, on: true, col: COLORS.forest },
          { n: n1, w: w1, on: activeBranch >= 1, col: COLORS.forest },
          { n: n2, w: w2, on: activeBranch === 2, col: COLORS.terracotta },
          { n: n3, w: w3, on: activeBranch === 0, col: COLORS.blue }
        ].forEach((item) => {
          drawRoundedRect(ctx, item.n.x - item.w / 2, item.n.y - 17, item.w, 34, 6);
          ctx.fillStyle = item.on ? COLORS.white : COLORS.surface;
          ctx.fill();
          ctx.strokeStyle = item.on ? item.col : COLORS.hairline;
          ctx.lineWidth = item.on ? 2 : 1;
          ctx.stroke();
          ctx.fillStyle = item.on ? COLORS.ink : COLORS.subtle;
          ctx.font = (narrow ? "600 8.5px" : "600 10.5px") + " 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(item.n.lbl, item.n.x, item.n.y + 3.5);
        });

        ctx.fillStyle = COLORS.muted;
        ctx.font = "11px 'Inter', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Local fractal sprouting — not arbitrary non-local packing", w / 2, h - 12);

        const b = branches[activeBranch];
        setMetric(refs.route, b.route, "good");
        setMetric(refs.share, b.pct);
        setMetric(refs.ex, b.ex);
      }
      render();
      return registerResize(stage, render);
    },

    /* 5.5 Logit Lens Layer-by-Layer Scrubber */
    "logit-lens": (mount) => {
      let layer = 24;
      const stages = [
        { maxL: 6, top: [["the", 32], ["a", 21], ["of", 14]], note: "Early layers: local syntax & function words." },
        { maxL: 14, top: [["France", 44], ["Europe", 22], ["the", 12]], note: "Mid-early layers: country entity retrieved from MLP." },
        { maxL: 22, top: [["Paris", 51], ["France", 29], ["Lyon", 8]], note: "Mid-late layers: capital relation resolves to 'Paris'." },
        { maxL: 32, top: [["Paris", 94], ["paris", 3], ["France", 1]], note: "Final layers: sharpens probability & suppresses alternatives." }
      ];
      const { stage, resize } = setupCanvas(mount, 220);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Transformer Layer (W_U · h_l)", 0, 32, 2, layer, (v) => "Layer " + v, (v) => { layer = v; render(); });
      controls.appendChild(s1.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "prompt", label: "Prompt", value: '"Eiffel Tower is in the city of..."' },
        { id: "top1", label: "Top Decoded Token" },
        { id: "phase", label: "Internal Stage" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const st = stages.find((s) => layer <= s.maxL) || stages[stages.length - 1];
        ctx.font = "600 11px 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "left";
        ctx.fillText("DECODED NEXT-TOKEN PROBABILITIES AT LAYER " + layer, 20, 24);

        const maxBar = Math.max(100, w - 160);
        st.top.forEach((item, i) => {
          const y = 48 + i * 42;
          ctx.fillStyle = COLORS.ink;
          ctx.textAlign = "right";
          ctx.fillText('"' + item[0] + '"', 82, y + 18);
          ctx.fillStyle = i === 0 && item[0] === "Paris" ? COLORS.forest : COLORS.blue;
          drawRoundedRect(ctx, 92, y + 4, (item[1] / 100) * maxBar, 22, 4);
          ctx.fill();
          ctx.textAlign = "left";
          ctx.fillStyle = COLORS.muted;
          ctx.fillText(item[1] + "%", 100 + (item[1] / 100) * maxBar, y + 18);
        });

        ctx.fillStyle = COLORS.muted;
        ctx.font = "12px 'Inter', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(st.note, w / 2, h - 14);

        setMetric(refs.top1, '"' + st.top[0][0] + '" (' + st.top[0][1] + '%)', st.top[0][0] === "Paris" ? "good" : null);
        setMetric(refs.phase, layer <= 6 ? "Syntax" : layer <= 14 ? "Entity Retrieval" : layer <= 22 ? "Relation Composition" : "Final Calibration");
      }
      render();
      return registerResize(stage, render);
    },

    /* 6.1 Linear Representation & Steering Vector */
    "linear-steering": (mount) => {
      let alpha = 0.0;
      const { stage, resize } = setupCanvas(mount, 240);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Steering Coefficient α (h + α·v̂)", -3, 3, 0.25, alpha, (v) => (v >= 0 ? "+" : "") + v.toFixed(2), (v) => { alpha = v; render(); });
      controls.appendChild(s1.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "pRefuse", label: "Concept Expression" },
        { id: "coher", label: "Output Coherence" },
        { id: "regime", label: "Steering Regime" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const cx = w / 2, cy = h / 2;
        // Decision hyperplane (vertical dashed line)
        ctx.strokeStyle = COLORS.ink;
        ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(cx, 20); ctx.lineTo(cx, h - 20); ctx.stroke();
        ctx.setLineDash([]);

        // Concept clusters
        const leftPts = [[-90, -35], [-115, 15], [-75, 42], [-105, -10], [-60, -28]];
        const rightPts = [[85, -30], [110, 20], [70, 44], [100, -5], [65, -42]];
        leftPts.forEach((p) => { ctx.fillStyle = COLORS.blueLight; ctx.strokeStyle = COLORS.blue; ctx.beginPath(); ctx.arc(cx + p[0], cy + p[1], 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
        rightPts.forEach((p) => { ctx.fillStyle = COLORS.forestLight; ctx.strokeStyle = COLORS.forest; ctx.beginPath(); ctx.arc(cx + p[0], cy + p[1], 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });

        // Base state & steered state
        const bx = cx - 45, by = cy + 6;
        const sx = bx + alpha * 42;
        drawArrow(ctx, bx, by, sx, by, Math.abs(alpha) > 2.2 ? COLORS.terracotta : COLORS.forest, 2.6);
        ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fillStyle = COLORS.ink; ctx.fill();
        ctx.beginPath(); ctx.arc(sx, by, 8, 0, Math.PI * 2); ctx.fillStyle = Math.abs(alpha) > 2.2 ? COLORS.terracotta : COLORS.forest; ctx.fill();

        ctx.font = "600 10.5px 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.blue; ctx.textAlign = "left"; ctx.fillText("CLASS A (-v̂)", 18, 24);
        ctx.fillStyle = COLORS.forest; ctx.textAlign = "right"; ctx.fillText("CLASS B (+v̂)", w - 18, 24);

        const expr = Math.round((1 / (1 + Math.exp(-(alpha - 0.9) * 1.6))) * 100);
        const coh = Math.max(12, Math.round(100 - Math.max(0, Math.abs(alpha) - 1.6) * 52));
        setMetric(refs.pRefuse, expr + "%");
        setMetric(refs.coher, coh + "%", coh > 75 ? "good" : "warn");
        setMetric(refs.regime, Math.abs(alpha) > 2.2 ? "Off-manifold degradation" : Math.abs(alpha) > 0.5 ? "Clean linear steer" : "Baseline", Math.abs(alpha) > 2.2 ? "warn" : "good");
      }
      render();
      return registerResize(stage, render);
    },

    /* 6.2 Toy Models of Superposition Polytopes */
    "superposition-polytope": (mount) => {
      let nFeat = 5, sparsity = 0.85;
      const { stage, resize } = setupCanvas(mount, 250);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Features N packed into d=2", 2, 6, 1, nFeat, (v) => v + " features", (v) => { nFeat = v; render(); });
      const s2 = makeSlider("Feature Sparsity (1 - p_active)", 0.0, 0.95, 0.05, sparsity, (v) => Math.round(v * 100) + "%", (v) => { sparsity = v; render(); });
      controls.appendChild(s1.row);
      controls.appendChild(s2.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "geom", label: "Learned Geometry" },
        { id: "interf", label: "Pairwise Interference" },
        { id: "regime", label: "Phase" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const cx = w / 2, cy = h / 2, r = Math.min(82, h * 0.35);
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1.4; ctx.stroke();

        const superposed = sparsity >= 0.45 && nFeat > 2;
        const activeN = superposed ? nFeat : 2;
        const pts = [];
        for (let i = 0; i < nFeat; i++) {
          let ang, len;
          if (superposed) {
            ang = -Math.PI / 2 + (i * Math.PI * 2) / nFeat;
            len = r;
          } else {
            ang = i === 0 ? 0 : i === 1 ? -Math.PI / 2 : -Math.PI / 4;
            len = i < 2 ? r : r * 0.14;
          }
          const px = cx + Math.cos(ang) * len;
          const py = cy + Math.sin(ang) * len;
          pts.push({ x: px, y: py, active: i < activeN });
        }

        if (superposed) {
          ctx.beginPath();
          pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.closePath();
          ctx.fillStyle = COLORS.forestLight;
          ctx.fill();
          ctx.strokeStyle = COLORS.forestMid;
          ctx.stroke();
        }
        pts.forEach((p, i) => {
          drawArrow(ctx, cx, cy, p.x, p.y, p.active ? COLORS.forest : COLORS.hairline, p.active ? 2.4 : 1.4);
          if (p.active) {
            ctx.fillStyle = COLORS.ink;
            ctx.font = "600 10px 'IBM Plex Mono', monospace";
            ctx.fillText("f" + (i + 1), p.x + (p.x >= cx ? 6 : -16), p.y + (p.y >= cy ? 12 : -6));
          }
        });

        const shapes = { 2: "Orthogonal Axes", 3: "Triangle", 4: "Square", 5: "Pentagon", 6: "Hexagon" };
        const interf = superposed ? Math.abs(Math.cos((2 * Math.PI) / nFeat)).toFixed(2) : "0.00";
        setMetric(refs.geom, superposed ? shapes[nFeat] : "Orthogonal (drops " + (nFeat - 2) + ")");
        setMetric(refs.interf, interf, superposed && nFeat > 4 ? "warn" : "good");
        setMetric(refs.regime, superposed ? "Superposition Phase" : "Dedicated Axes (No Superposition)", superposed ? "good" : null);
      }
      render();
      return registerResize(stage, render);
    },

    /* 6.3 Sparse Autoencoder Sparsity-Fidelity Pareto Lab */
    "sae-pareto": (mount) => {
      let l0 = 32;
      const { stage, resize } = setupCanvas(mount, 235);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Target Active Latents (L0 / Top-K)", 4, 160, 4, l0, (v) => "L0 = " + v, (v) => { l0 = v; render(); });
      controls.appendChild(s1.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "ce", label: "CE Loss Recovered" },
        { id: "dead", label: "Dead Latents" },
        { id: "risk", label: "Failure Mode" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const padL = 48, padR = 24, top = 26, bot = h - 38;
        ctx.strokeStyle = COLORS.hairline;
        ctx.beginPath(); ctx.moveTo(padL, top); ctx.lineTo(padL, bot); ctx.lineTo(w - padR, bot); ctx.stroke();

        // Pareto frontier curve
        ctx.strokeStyle = COLORS.forest;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let k = 4; k <= 160; k += 4) {
          const rec = 1 - Math.exp(-k / 28) * 0.55;
          const x = padL + ((k - 4) / 156) * (w - padL - padR);
          const y = bot - ((rec - 0.4) / 0.65) * (bot - top);
          if (k === 4) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        const curRec = 1 - Math.exp(-l0 / 28) * 0.55;
        const cx = padL + ((l0 - 4) / 156) * (w - padL - padR);
        const cy = bot - ((curRec - 0.4) / 0.65) * (bot - top);
        ctx.beginPath(); ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.terracotta; ctx.fill();

        ctx.font = "600 10px 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "center";
        ctx.fillText("L0 Active Features (Sparsity ← → Density)", (padL + w - padR) / 2, h - 12);

        const deadPct = Math.max(2, Math.round(48 * Math.exp(-l0 / 26)));
        const risk = l0 < 16 ? "High reconstruction loss & dead latents" : l0 > 96 ? "Dense / noisy latents (splitting)" : "Balanced Pareto regime";
        setMetric(refs.ce, (curRec * 100).toFixed(1) + "%", curRec > 0.88 ? "good" : "warn");
        setMetric(refs.dead, deadPct + "%", deadPct < 15 ? "good" : "warn");
        setMetric(refs.risk, risk);
      }
      render();
      return registerResize(stage, render);
    },

    /* 6.4 Attribution Graph Tracer (Dallas -> Texas -> Austin) */
    "attribution-graph": (mount) => {
      let prune = 0.35;
      const nodes = [
        { id: "in1", x: 0.14, y: 0.32, lbl: "Dallas", w: 1.0, col: COLORS.blue },
        { id: "in2", x: 0.14, y: 0.72, lbl: "Capital of", w: 1.0, col: COLORS.blue },
        { id: "m1", x: 0.48, y: 0.32, lbl: "Texas (L12)", w: 0.92, col: COLORS.forest },
        { id: "m2", x: 0.48, y: 0.72, lbl: "US State Cap (L16)", w: 0.85, col: COLORS.forest },
        { id: "n3", x: 0.48, y: 0.12, lbl: "Cowboys (noise)", w: 0.22, col: COLORS.subtle },
        { id: "out", x: 0.84, y: 0.50, lbl: "→ Austin", w: 1.0, col: COLORS.terracotta }
      ];
      const edges = [
        { a: 0, b: 2, wt: 0.91 }, { a: 0, b: 4, wt: 0.22 }, { a: 1, b: 3, wt: 0.84 },
        { a: 2, b: 5, wt: 0.88 }, { a: 3, b: 5, wt: 0.81 }, { a: 4, b: 5, wt: 0.14 }
      ];
      const { stage, resize } = setupCanvas(mount, 240);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Edge Pruning Threshold", 0.05, 0.85, 0.05, prune, (v) => v.toFixed(2), (v) => { prune = v; render(); });
      controls.appendChild(s1.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "edges", label: "Retained Causal Edges" },
        { id: "hop", label: "Latent Intermediate Hop" },
        { id: "faith", label: "Graph Faithfulness" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        let kept = 0;
        edges.forEach((e) => {
          const on = e.wt >= prune;
          if (on) kept++;
          const na = nodes[e.a], nb = nodes[e.b];
          ctx.beginPath();
          ctx.moveTo(na.x * w, na.y * h);
          ctx.lineTo(nb.x * w, nb.y * h);
          ctx.strokeStyle = on ? COLORS.forest : "rgba(180,175,163,0.22)";
          ctx.lineWidth = on ? 1.5 + e.wt * 2.5 : 1;
          ctx.stroke();
        });

        const narrow = w < 440;
        const bw = narrow ? 82 : 108;
        nodes.forEach((n) => {
          const visible = n.w >= prune || n.w === 1.0;
          const x = Math.max(bw / 2 + 6, Math.min(w - bw / 2 - 6, n.x * w));
          const y = n.y * h;
          drawRoundedRect(ctx, x - bw / 2, y - 14, bw, 28, 6);
          ctx.fillStyle = visible ? COLORS.white : COLORS.surface;
          ctx.fill();
          ctx.strokeStyle = visible ? n.col : COLORS.hairline;
          ctx.lineWidth = visible ? 1.8 : 1;
          ctx.stroke();
          ctx.fillStyle = visible ? COLORS.ink : COLORS.hairline;
          ctx.font = (narrow ? "600 8px" : "600 9.5px") + " 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          const lbl = narrow ? n.lbl.replace("US State Cap (L16)", "State Cap L16").replace("Cowboys (noise)", "Cowboys") : n.lbl;
          ctx.fillText(lbl, x, y + 3);
        });

        const faithful = prune <= 0.65 ? "High (2-hop preserved)" : "Over-pruned (breaks circuit)";
        setMetric(refs.edges, kept + " / " + edges.length, kept === 4 ? "good" : null);
        setMetric(refs.hop, prune <= 0.85 ? "Texas → Austin verified" : "Pruned out", prune <= 0.85 ? "good" : "warn");
        setMetric(refs.faith, faithful, prune <= 0.65 ? "good" : "warn");
      }
      render();
      return registerResize(stage, render);
    },

    /* 6.5 Native Basis vs Decompositions Decision Matrix */
    "microscope-choice": (mount) => {
      let basisAlign = 0.72, hasSae = true;
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Native W_down Alignment |cos|", 0.05, 0.95, 0.05, basisAlign, (v) => v.toFixed(2), (v) => { basisAlign = v; render(); });
      const chips = makeChips([
        { label: "Pretrained SAE Available", value: true },
        { label: "No Pretrained SAE", value: false }
      ], true, (v) => { hasSae = v; render(); });
      controls.appendChild(s1.row);
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { stage, resize } = setupCanvas(mount, 190);
      const { grid, refs } = makeMetrics([
        { id: "rec", label: "Recommended Microscope" },
        { id: "why", label: "Rationale" },
        { id: "cost", label: "Compute Cost" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const boxes = [
          { lbl: "Native SwiGLU Basis", active: basisAlign >= 0.45, sub: "Zero reconstruction error · Direct causal switches" },
          { lbl: "Pretrained SAE / Transcoder", active: basisAlign < 0.45 && hasSae, sub: "Unfolds distributed low-alignment subspace" },
          { lbl: "Native Subspace Probe (Scoped)", active: basisAlign < 0.45 && !hasSae, sub: "Document native-basis scope; justify any SAE run empirically" }
        ];
        boxes.forEach((b, i) => {
          const y = 18 + i * 54;
          drawRoundedRect(ctx, 18, y, w - 36, 44, 7);
          ctx.fillStyle = b.active ? COLORS.forestLight : COLORS.white;
          ctx.fill();
          ctx.strokeStyle = b.active ? COLORS.forest : COLORS.hairline;
          ctx.lineWidth = b.active ? 2 : 1;
          ctx.stroke();
          ctx.textAlign = "left";
          ctx.fillStyle = b.active ? COLORS.forest : COLORS.ink;
          ctx.font = "600 12px 'IBM Plex Mono', monospace";
          ctx.fillText((b.active ? "★ " : "○ ") + b.lbl, 30, y + 19);
          ctx.fillStyle = COLORS.muted;
          ctx.font = "11px 'Inter', sans-serif";
          ctx.fillText(b.sub, 30, y + 35);
        });

        const winner = basisAlign >= 0.45 ? "Native Basis First (MAP)" : hasSae ? "Conditional Pretrained SAE" : "Scoped Native Subspace";
        setMetric(refs.rec, winner, "good");
        setMetric(refs.why, basisAlign >= 0.45 ? "Strong basis alignment" : "High projection entropy");
        setMetric(refs.cost, basisAlign >= 0.45 ? "Low (Single GPU)" : hasSae ? "Medium (Eval gate)" : "Low (Scoped)");
      }
      render();
      return registerResize(stage, render);
    },

    /* 7.1 Correlation vs Causation Confounder Check */
    "confounder-trap": (mount) => {
      let target = "spurious", intervened = false;
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips([
        { label: "Node A (Spurious Correlate, r=0.94)", value: "spurious" },
        { label: "Node B (True Causal Circuit, r=0.89)", value: "causal" }
      ], "spurious", (v) => { target = v; intervened = false; render(); });
      const actBtn = el("button", { type: "button", class: "lab-chip-btn is-active", text: "Run Resample Intervention on Selected Node" });
      actBtn.addEventListener("click", () => { intervened = !intervened; render(); });
      controls.appendChild(chips.row);
      controls.appendChild(el("div", { class: "lab-btn-row" }, actBtn));
      mount.appendChild(controls);
      const { stage, resize } = setupCanvas(mount, 215);
      const { grid, refs } = makeMetrics([
        { id: "probe", label: "Linear Probe Accuracy" },
        { id: "shift", label: "Post-Intervention Shift" },
        { id: "verdict", label: "Causal Verdict" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const pIn = { x: w * 0.16, y: h * 0.5 };
        const pA = { x: w * 0.50, y: h * 0.25 };
        const pB = { x: w * 0.50, y: h * 0.75 };
        const pOut = { x: w * 0.84, y: h * 0.5 };

        drawArrow(ctx, pIn.x + 36, pIn.y - 6, pA.x - 46, pA.y, COLORS.subtle, 1.8);
        drawArrow(ctx, pIn.x + 36, pIn.y + 6, pB.x - 46, pB.y, COLORS.forest, 2.2);
        // Only B connects to output
        drawArrow(ctx, pB.x + 46, pB.y, pOut.x - 42, pOut.y + 6, intervened && target === "causal" ? COLORS.terracotta : COLORS.forest, 2.6);

        // Dashed dead end from A
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = COLORS.hairline;
        ctx.beginPath(); ctx.moveTo(pA.x + 46, pA.y); ctx.lineTo(pOut.x - 42, pOut.y - 6); ctx.stroke();
        ctx.setLineDash([]);

        const narrow = w < 440;
        const bw = narrow ? 80 : 104;
        [
          { p: { x: Math.max(bw / 2 + 6, pIn.x), y: pIn.y }, lbl: "Input X", col: COLORS.ink },
          { p: pA, lbl: narrow ? "Node A (Corr)" : "Node A (Spurious)", col: target === "spurious" ? COLORS.terracotta : COLORS.subtle },
          { p: pB, lbl: narrow ? "Node B (Causal)" : "Node B (Causal)", col: target === "causal" ? COLORS.forest : COLORS.subtle },
          { p: { x: Math.min(w - bw / 2 - 6, pOut.x), y: pOut.y }, lbl: intervened && target === "causal" ? "Output shifted" : "Output Y", col: intervened && target === "causal" ? COLORS.terracotta : COLORS.ink }
        ].forEach((n) => {
          drawRoundedRect(ctx, n.p.x - bw / 2, n.p.y - 17, bw, 34, 6);
          ctx.fillStyle = COLORS.white; ctx.fill();
          ctx.strokeStyle = n.col; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = n.col; ctx.font = (narrow ? "600 8.5px" : "600 9.5px") + " 'IBM Plex Mono', monospace"; ctx.textAlign = "center";
          ctx.fillText(n.lbl, n.p.x, n.p.y + 3.5);
        });

        setMetric(refs.probe, target === "spurious" ? "94% (High probe correlation)" : "89%");
        const shiftTxt = !intervened ? "Click intervention above" : target === "causal" ? "-3.42 logit drop" : "0.01 (No effect)";
        setMetric(refs.shift, shiftTxt, intervened ? (target === "causal" ? "good" : "warn") : null);
        setMetric(refs.verdict, !intervened ? "Untested" : target === "causal" ? "Confirmed Causal Driver" : "Epiphenomenal Correlate", intervened ? (target === "causal" ? "good" : "warn") : null);
      }
      render();
      return registerResize(stage, render);
    },

    /* 7.2 IOI Activation Patching Heatmap */
    "ioi-patching": (mount) => {
      const toks = ["Mary", "and", "John", "...", "John₂", "to [?]"];
      const layers = ["L0", "L3", "L7", "L9", "L11"];
      // Recovery score matrix [layer][tok]
      const mat = [
        [0.05, 0.02, 0.04, 0.01, 0.10, 0.03],
        [0.08, 0.03, 0.12, 0.02, 0.62, 0.05],
        [0.14, 0.02, 0.08, 0.04, 0.86, 0.34],
        [0.22, 0.01, 0.05, 0.03, 0.25, 0.94],
        [0.04, 0.01, 0.02, 0.01, 0.08, 0.42]
      ];
      const roles = {
        "1-4": "Duplicate Token Head: flags 'John₂' as already seen.",
        "2-4": "S-Inhibition Head: suppresses 'John' at the final position.",
        "3-5": "Name Mover Head: copies 'Mary' to output logits (+94% recovery)."
      };
      let selL = 3, selT = 5;
      const { stage, canvas, resize } = setupCanvas(mount, 235);
      canvas.style.cursor = "pointer";
      const controls = el("div", { class: "lab-controls" });
      const chipVals = ["1-4", "2-4", "3-5"];
      const chips = makeChips([
        { label: "L3 @ John₂ (Duplicate Token)", value: "1-4" },
        { label: "L7 @ John₂ (S-Inhibition)", value: "2-4" },
        { label: "L9 @ to [?] (Name Mover)", value: "3-5" }
      ], "3-5", (val) => {
        const parts = val.split("-");
        selL = parseInt(parts[0], 10);
        selT = parseInt(parts[1], 10);
        render();
      });
      function syncChips() {
        const key = selL + "-" + selT;
        chips.btns.forEach((b, i) => {
          const on = chipVals[i] === key;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
      }
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "cell", label: "Patched Site" },
        { id: "rec", label: "Logit Diff Recovery" },
        { id: "role", label: "Circuit Component" }
      ]);
      mount.appendChild(grid);

      canvas.addEventListener("click", (ev) => {
        const rect = canvas.getBoundingClientRect();
        const x = ev.clientX - rect.left;
        const y = ev.clientY - rect.top;
        const padL = 44, top = 26, cw = (rect.width - padL - 16) / toks.length, ch = (rect.height - top - 34) / layers.length;
        const t = Math.floor((x - padL) / cw);
        const l = Math.floor((y - top) / ch);
        if (t >= 0 && t < toks.length && l >= 0 && l < layers.length) {
          selL = l; selT = t; syncChips(); render();
        }
      });

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const padL = 44, top = 26;
        const cw = (w - padL - 16) / toks.length;
        const ch = (h - top - 34) / layers.length;

        layers.forEach((lName, li) => {
          ctx.fillStyle = COLORS.muted;
          ctx.font = "600 10px 'IBM Plex Mono', monospace";
          ctx.textAlign = "right";
          ctx.fillText(lName, padL - 8, top + li * ch + ch / 2 + 4);

          toks.forEach((tName, ti) => {
            const v = mat[li][ti];
            const x = padL + ti * cw;
            const y = top + li * ch;
            ctx.fillStyle = "rgba(47,111,88," + (0.06 + v * 0.85) + ")";
            ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
            if (li === selL && ti === selT) {
              ctx.strokeStyle = COLORS.ink;
              ctx.lineWidth = 2.2;
              ctx.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
            }
            ctx.fillStyle = v > 0.55 ? "#FFFFFF" : COLORS.ink;
            ctx.textAlign = "center";
            ctx.fillText(Math.round(v * 100) + "%", x + cw / 2, y + ch / 2 + 4);
          });
        });

        toks.forEach((tName, ti) => {
          ctx.fillStyle = COLORS.ink;
          ctx.font = "600 10px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(tName, padL + ti * cw + cw / 2, h - 12);
        });

        const score = mat[selL][selT];
        setMetric(refs.cell, layers[selL] + " @ " + toks[selT]);
        setMetric(refs.rec, Math.round(score * 100) + "%", score > 0.5 ? "good" : null);
        setMetric(refs.role, roles[selL + "-" + selT] || "Low-leverage residual site (click bright green cells)");
      }
      render();
      return registerResize(stage, render);
    },

    /* 7.3 Resample Ablation vs Zero Ablation */
    "ablation-manifold": (mount) => {
      let method = "resample";
      const info = {
        zero: { px: 0, py: 0, rms: "0.61×", kl: "1.84 nats (OOD)", col: COLORS.terracotta, note: "Zero vector sits far off the natural data manifold." },
        mean: { px: 0.42, py: 0.48, rms: "0.88×", kl: "0.42 nats", col: COLORS.ochre, note: "Mean vector stays closer, but blurs counterfactual contrast." },
        resample: { px: 0.72, py: 0.28, rms: "1.01×", kl: "0.11 nats (Clean)", col: COLORS.forest, note: "Exact counterfactual swap stays strictly on-manifold" }
      };
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips([
        { label: "Zero Ablation (a ← 0)", value: "zero" },
        { label: "Mean Ablation (a ← μ)", value: "mean" },
        { label: "Counterfactual Resample (a_clean ← a_corrupt)", value: "resample" }
      ], "resample", (v) => { method = v; render(); });
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { stage, resize } = setupCanvas(mount, 225);
      const { grid, refs } = makeMetrics([
        { id: "rms", label: "RMSNorm Ratio" },
        { id: "kl", label: "Specificity KL" },
        { id: "status", label: "Manifold Validity" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const ox = 46, oy = h - 36, sw = w - 80, sh = h - 68;
        // Origin
        ctx.fillStyle = COLORS.subtle;
        ctx.beginPath(); ctx.arc(ox, oy, 5, 0, Math.PI * 2); ctx.fill();
        ctx.font = "600 10px 'IBM Plex Mono', monospace";
        ctx.fillText("0 (Origin)", ox + 8, oy + 4);

        // Curved activation manifold shell
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(ox + sw * 0.62, oy - sh * 0.52, sw * 0.32, sh * 0.36, -0.35, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.forestLight;
        ctx.fill();
        ctx.strokeStyle = COLORS.forestMid;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();

        const cleanX = ox + sw * 0.56, cleanY = oy - sh * 0.72;
        const cur = info[method];
        const dstX = ox + sw * cur.px, dstY = oy - sh * cur.py;

        drawArrow(ctx, cleanX, cleanY, dstX, dstY, cur.col, 2.5);
        ctx.beginPath(); ctx.arc(cleanX, cleanY, 6, 0, Math.PI * 2); ctx.fillStyle = COLORS.ink; ctx.fill();
        ctx.beginPath(); ctx.arc(dstX, dstY, 7.5, 0, Math.PI * 2); ctx.fillStyle = cur.col; ctx.fill();

        ctx.fillStyle = COLORS.ink;
        ctx.fillText("a_clean", cleanX + 10, cleanY + 4);
        ctx.fillStyle = cur.col;
        ctx.fillText(method === "zero" ? "0 (Off-Manifold)" : method === "mean" ? "μ (Mean)" : "a_corrupt (On-Manifold)", dstX + 10, dstY - 6);

        setMetric(refs.rms, cur.rms, method === "resample" ? "good" : method === "zero" ? "warn" : null);
        setMetric(refs.kl, cur.kl, method === "resample" ? "good" : method === "zero" ? "warn" : null);
        setMetric(refs.status, method === "resample" ? "Exact Counterfactual (MAP)" : method === "zero" ? "OOD Artifact Risk" : "Approximate", method === "resample" ? "good" : "warn");
      }
      render();
      return registerResize(stage, render);
    },

    /* 7.4 Necessity, KL-Guarded Sufficiency & Self-Repair */
    "necessity-sufficiency": (mount) => {
      let backup = true, clamp = 1.5;
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips([
        { label: "Solo Switch (No Backup)", value: false },
        { label: "Backup Circuit Present (Hydra Self-Repair)", value: true }
      ], true, (v) => { backup = v; render(); });
      const s1 = makeSlider("Sufficiency Clamp Multiplier", 1.0, 2.5, 0.25, clamp, (v) => v.toFixed(2) + "×", (v) => { clamp = v; render(); });
      controls.appendChild(chips.row);
      controls.appendChild(s1.row);
      mount.appendChild(controls);
      const { stage, resize } = setupCanvas(mount, 215);
      const { grid, refs } = makeMetrics([
        { id: "nec", label: "Solo Necessity" },
        { id: "suf", label: "KL-Guarded Sufficiency" },
        { id: "verdict", label: "MAP Classification" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const soloDrop = backup ? 14 : 86;
        const jointDrop = 89;
        const kl = 0.08 * Math.pow(clamp, 2.7);
        const klOk = kl <= 0.50;

        const bars = [
          { lbl: "Solo Ablation Drop", val: soloDrop, col: soloDrop > 50 ? COLORS.forest : COLORS.ochre },
          { lbl: "Joint Ablation Drop", val: jointDrop, col: COLORS.forest },
          { lbl: "Clamp Shift (" + clamp.toFixed(2) + "×)", val: Math.min(100, Math.round(clamp * 42)), col: klOk ? COLORS.forest : COLORS.terracotta }
        ];
        const padL = 148, maxW = Math.max(80, w - padL - 64);
        bars.forEach((b, i) => {
          const y = 34 + i * 54;
          ctx.font = "600 11px 'IBM Plex Mono', monospace";
          ctx.fillStyle = COLORS.ink;
          ctx.textAlign = "right";
          ctx.fillText(b.lbl, padL - 12, y + 17);
          ctx.fillStyle = "#E7E3D8";
          drawRoundedRect(ctx, padL, y + 4, maxW, 20, 4);
          ctx.fill();
          ctx.fillStyle = b.col;
          drawRoundedRect(ctx, padL, y + 4, (b.val / 100) * maxW, 20, 4);
          ctx.fill();
          ctx.textAlign = "left";
          ctx.fillStyle = COLORS.muted;
          ctx.fillText(b.val + "%", padL + maxW + 8, y + 18);
        });

        setMetric(refs.nec, backup ? "Fails solo (backup rescues)" : "Passes solo (-86%)", backup ? "warn" : "good");
        setMetric(refs.suf, "KL = " + kl.toFixed(2) + (klOk ? " ≤ 0.50 (Pass)" : " > 0.50 (Reject)"), klOk ? "good" : "warn");
        setMetric(refs.verdict, !klOk ? "Clamp too strong (OOD)" : backup ? "Redundant Switch (Phase 3)" : "Single Switch (Gate 1)", klOk ? "good" : "warn");
      }
      render();
      return registerResize(stage, render);
    },

    /* 7.5 Straight-Through IG Calibration Scatter */
    "ig-calibration": (mount) => {
      let steps = 5;
      const { stage, resize } = setupCanvas(mount, 235);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Integrated Gradient Steps (α samples)", 1, 5, 1, steps, (v) => v + "-step IG", (v) => { steps = v; render(); });
      controls.appendChild(s1.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "rho", label: "Calibration Spearman ρ" },
        { id: "speed", label: "Screen Speedup" },
        { id: "gate", label: "Calibration Gate" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const padL = 48, padR = 24, top = 22, bot = h - 36;
        ctx.strokeStyle = COLORS.hairline;
        ctx.beginPath(); ctx.moveTo(padL, top); ctx.lineTo(padL, bot); ctx.lineTo(w - padR, bot); ctx.stroke();

        // Ideal y=x diagonal
        ctx.strokeStyle = "rgba(47,111,88,0.35)";
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(padL, bot); ctx.lineTo(w - padR, top); ctx.stroke();
        ctx.setLineDash([]);

        const noiseScale = [0.36, 0.24, 0.16, 0.10, 0.06][steps - 1];
        for (let i = 0; i < 36; i++) {
          const exact = (i + 0.5) / 36;
          const jitter = Math.sin(i * 19.3) * noiseScale;
          const approx = Math.max(0.02, Math.min(0.98, exact + jitter));
          const x = padL + exact * (w - padL - padR);
          const y = bot - approx * (bot - top);
          ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = steps >= 4 ? COLORS.forest : COLORS.ochre;
          ctx.fill();
        }
        ctx.font = "600 10px 'IBM Plex Mono', monospace";
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "center";
        ctx.fillText("Exact Counterfactual Resample Ablation →", (padL + w - padR) / 2, h - 12);

        const rhos = [0.46, 0.68, 0.81, 0.89, 0.94];
        const rho = rhos[steps - 1];
        setMetric(refs.rho, "ρ = " + rho.toFixed(2), rho >= 0.85 ? "good" : "warn");
        setMetric(refs.speed, Math.round(400 / steps) + "× faster than brute-force");
        setMetric(refs.gate, rho >= 0.85 ? "Calibrated for Screening" : "Noisy — increase α steps", rho >= 0.85 ? "good" : "warn");
      }
      render();
      return registerResize(stage, render);
    },

    /* 8.1 Pre-Registration Gate Checklist */
    "prereg-audit": (mount) => {
      const checks = { bf16: true, ctrl: true, resample: true, budget: true, falsifier: false };
      const items = [
        { k: "bf16", short: "BF16", lbl: "Matched BF16 Precision Parity (No 4-bit drift)" },
        { k: "ctrl", short: "CTRL", lbl: "Matched Controls (±5% token length + 90/100 check)" },
        { k: "resample", short: "SWAP", lbl: "Exact Counterfactual Resample Ablation" },
        { k: "budget", short: "VRAM", lbl: "Documented GPU Tier & Wall-Time Budget" },
        { k: "falsifier", short: "AUDIT", lbl: "Falsifier-to-Claim Audit Table Locked" }
      ];
      const { stage, resize } = setupCanvas(mount, 175);
      const box = el("div", { class: "lab-controls" });
      items.forEach((it) => {
        const cb = el("input", { type: "checkbox" });
        cb.checked = checks[it.k];
        cb.style.accentColor = COLORS.forest;
        cb.style.width = "16px";
        cb.style.height = "16px";
        cb.addEventListener("change", () => { checks[it.k] = cb.checked; render(); });
        const row = el("label", { style: "display:flex;align-items:center;gap:0.6rem;font-size:0.85rem;cursor:pointer;" }, [cb, el("span", { text: it.lbl })]);
        box.appendChild(row);
      });
      mount.appendChild(box);
      const { grid, refs } = makeMetrics([
        { id: "score", label: "MAP Pre-Reg Score" },
        { id: "gate", label: "OSF Lock Gate" },
        { id: "risk", label: "Unclosed Risk" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const done = Object.values(checks).filter(Boolean).length;
        const pad = 18;
        const step = (w - pad * 2) / 5;
        const cy = h * 0.48;

        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(pad + (i + 0.5) * step, cy);
          ctx.lineTo(pad + (i + 1.5) * step, cy);
          ctx.strokeStyle = checks[items[i].k] && checks[items[i + 1].k] ? COLORS.forest : COLORS.hairline;
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
        items.forEach((it, i) => {
          const cx = pad + (i + 0.5) * step;
          const ok = checks[it.k];
          ctx.beginPath();
          ctx.arc(cx, cy, 20, 0, Math.PI * 2);
          ctx.fillStyle = ok ? COLORS.forest : COLORS.terracottaLight;
          ctx.fill();
          ctx.strokeStyle = ok ? COLORS.forest : COLORS.terracotta;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = ok ? "#FFFFFF" : COLORS.terracotta;
          ctx.font = "600 9.5px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(it.short, cx, cy + 3.5);
        });

        ctx.fillStyle = done === 5 ? COLORS.forest : COLORS.terracotta;
        ctx.font = "600 11px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(done === 5 ? "ALL 5 GATES LOCKED — READY FOR OSF" : "GATE HELD — " + (5 - done) + " SAFEGUARD(S) UNCHECKED", w / 2, h - 16);

        const missing = items.find((it) => !checks[it.k]);
        setMetric(refs.score, done + " / 5", done === 5 ? "good" : "warn");
        setMetric(refs.gate, done === 5 ? "READY TO LOCK OSF" : "HOLD — Complete Gate", done === 5 ? "good" : "warn");
        setMetric(refs.risk, missing ? missing.lbl.split("(")[0].trim() : "None — all 5 gates met", done === 5 ? "good" : "warn");
      }
      render();
      return registerResize(stage, render);
    },

    /* 8.2 Five-Outcome Verdict Matrix Classifier */
    "verdict-classifier": (mount) => {
      const state = { soloNec: false, soloSuf: true, jointNec: true, saePass: false };
      const { stage, resize } = setupCanvas(mount, 205);
      const controls = el("div", { class: "lab-controls" });
      const row = el("div", { class: "lab-btn-row" });
      [
        { k: "soloNec", lbl: "Phase 2 Solo Necessity" },
        { k: "soloSuf", lbl: "Phase 2 KL-Guarded Sufficiency" },
        { k: "jointNec", lbl: "Phase 3 Community Joint Pass" },
        { k: "saePass", lbl: "Phase 5 Pretrained SAE Pass" }
      ].forEach((t) => {
        const b = el("button", { type: "button", class: "lab-chip-btn" + (state[t.k] ? " is-active" : ""), "aria-pressed": state[t.k] ? "true" : "false", text: t.lbl });
        b.addEventListener("click", () => {
          state[t.k] = !state[t.k];
          b.classList.toggle("is-active", state[t.k]);
          b.setAttribute("aria-pressed", state[t.k] ? "true" : "false");
          render();
        });
        row.appendChild(b);
      });
      controls.appendChild(row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "verdict", label: "Calibrated Verdict" },
        { id: "claim", label: "Permitted Academic Claim" }
      ]);
      mount.appendChild(grid);

      function render() {
        let activeIdx = 4, v, c;
        if (state.soloNec && state.soloSuf) {
          activeIdx = 0; v = "1 · Single Switch"; c = "1 native unit is both necessary and KL-guarded sufficient.";
        } else if (state.soloSuf && state.jointNec) {
          activeIdx = 1; v = "2 · Redundant Switch (Self-Repair)"; c = "Solo sufficiency holds; backup unit rescues solo ablation.";
        } else if (state.jointNec) {
          activeIdx = 2; v = "3 · Small Circuit (4–15 units)"; c = "Co-attribution community passes joint necessity and keep-only-k.";
        } else if (state.saePass) {
          activeIdx = 3; v = "4 · Superposed Feature"; c = "Native basis fails; 1–3 pretrained SAE latents pass fidelity gate.";
        } else {
          activeIdx = 4; v = "5 · Distributed Subspace"; c = "High projection entropy; explicitly scoped to tested basis.";
        }

        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const narrow = w < 460;
        const rows = narrow ? [
          "1 · Single Switch (Phase 2 + 4)",
          "2 · Redundant Switch (Hydra)",
          "3 · Small Circuit (4–15 units)",
          "4 · Superposed Feature (SAE)",
          "5 · Distributed Subspace"
        ] : [
          "1 · Single Switch (Phase 2 Solo + Phase 4)",
          "2 · Redundant Switch / Hydra (Phase 2 Suf + Phase 3 Joint)",
          "3 · Small Circuit, 4–15 units (Phase 3 Keep-Only-k + Phase 4)",
          "4 · Superposed Feature (Conditional Phase 5 Pretrained SAE)",
          "5 · Distributed Subspace (High Entropy / Scoped)"
        ];
        const pad = 16, rh = (h - 24) / 5;
        rows.forEach((lbl, idx) => {
          const y = 12 + idx * rh;
          const on = idx === activeIdx;
          drawRoundedRect(ctx, pad, y + 2, w - pad * 2, rh - 5, 5);
          ctx.fillStyle = on ? COLORS.forest : COLORS.white;
          ctx.fill();
          ctx.strokeStyle = on ? COLORS.forest : COLORS.hairline;
          ctx.stroke();
          ctx.fillStyle = on ? "#FFFFFF" : COLORS.muted;
          ctx.font = (on ? "600 " : "500 ") + (w < 420 ? "9.5px" : "11px") + " 'IBM Plex Mono', monospace";
          ctx.textAlign = "left";
          ctx.fillText((on ? "▸ " : "  ") + lbl, pad + 10, y + rh / 2 + 3);
        });

        setMetric(refs.verdict, v, "good");
        setMetric(refs.claim, c);
      }
      render();
      return registerResize(stage, render);
    },

    /* 8.3 Blind Two-Agent Verification */
    "blind-two-agent": (mount) => {
      let hyp = "falsifiable";
      const { stage, resize } = setupCanvas(mount, 200);
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips([
        { label: "Vague Rule ('AI safety words')", value: "vague" },
        { label: "Falsifiable Rule ('Shutdown threat triggers score inflation')", value: "falsifiable" }
      ], "falsifiable", (v) => { hyp = v; render(); });
      controls.appendChild(chips.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "pos", label: "Blind Positives (Tester B)" },
        { id: "hneg", label: "Hard-Negatives Rejected" },
        { id: "kill", label: "Resample-Kill Coupling" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const ok = hyp === "falsifiable";
        const ax = w * 0.20, bx = w * 0.56, ox = w * 0.85, cy = h * 0.48;
        const bw = Math.min(98, w * 0.26);

        // Blind wall
        ctx.strokeStyle = COLORS.terracotta;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(w * 0.38, 18); ctx.lineTo(w * 0.38, h - 24); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = COLORS.terracotta;
        ctx.font = "600 9px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText("BLIND WALL", w * 0.38, h - 10);

        drawArrow(ctx, ax + bw / 2, cy, bx - bw / 2, cy, COLORS.ink, 1.8);
        drawArrow(ctx, bx + bw / 2, cy, ox - bw / 2 + 12, cy, ok ? COLORS.forest : COLORS.terracotta, 2.2);

        [
          { x: ax, lbl: "Analyst A", sub: w < 430 ? "Rule" : "Writes Rule", col: COLORS.blue },
          { x: bx, lbl: "Tester B", sub: w < 430 ? "Blind Tests" : "Blind Prompts", col: COLORS.ink },
          { x: ox, lbl: ok ? "PASS" : "FAIL", sub: ok ? "94% / -82%" : "Leaks", col: ok ? COLORS.forest : COLORS.terracotta }
        ].forEach((n) => {
          drawRoundedRect(ctx, n.x - bw / 2, cy - 26, bw, 52, 6);
          ctx.fillStyle = COLORS.white; ctx.fill();
          ctx.strokeStyle = n.col; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = n.col; ctx.font = "600 10px 'IBM Plex Mono', monospace"; ctx.textAlign = "center";
          ctx.fillText(n.lbl, n.x, cy - 3);
          ctx.fillStyle = COLORS.muted; ctx.font = "9.5px 'IBM Plex Mono', monospace";
          ctx.fillText(n.sub, n.x, cy + 14);
        });

        if (hyp === "vague") {
          setMetric(refs.pos, "52% hit rate", "warn");
          setMetric(refs.hneg, "FAIL (fires on benign AI news)", "warn");
          setMetric(refs.kill, "Uncoupled (0.04 shift)", "warn");
        } else {
          setMetric(refs.pos, "94% hit rate (novel prompts)", "good");
          setMetric(refs.hneg, "PASS (0.06 on neutral AI text)", "good");
          setMetric(refs.kill, "PASS (-82% inflation on kill)", "good");
        }
      }
      render();
      return registerResize(stage, render);
    },

    /* 8.4 Multi-Agent Network Synchronization */
    "multi-agent-sync": (mount) => {
      let coupling = 0.65;
      const { stage, resize } = setupCanvas(mount, 235);
      const controls = el("div", { class: "lab-controls" });
      const s1 = makeSlider("Shared-Memory Coupling Strength", 0.0, 1.0, 0.05, coupling, (v) => Math.round(v * 100) + "%", (v) => { coupling = v; render(); });
      controls.appendChild(s1.row);
      mount.appendChild(controls);
      const { grid, refs } = makeMetrics([
        { id: "sync", label: "Internal Neuron Sync" },
        { id: "drift", label: "Macro Collective Drift" },
        { id: "guard", label: "Network Status" }
      ]);
      mount.appendChild(grid);

      function render() {
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const cx = w / 2, cy = h / 2, r = Math.min(78, h * 0.34);
        const agents = [0, 1, 2, 3].map((i) => {
          const ang = -Math.PI / 4 + (i * Math.PI) / 2;
          return { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r, lbl: "Agent " + (i + 1) };
        });

        for (let i = 0; i < 4; i++) {
          for (let j = i + 1; j < 4; j++) {
            ctx.beginPath();
            ctx.moveTo(agents[i].x, agents[i].y);
            ctx.lineTo(agents[j].x, agents[j].y);
            ctx.strokeStyle = coupling > 0.7 ? COLORS.terracotta : COLORS.forest;
            ctx.globalAlpha = 0.15 + coupling * 0.75;
            ctx.lineWidth = 1 + coupling * 3;
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;

        agents.forEach((a) => {
          ctx.beginPath(); ctx.arc(a.x, a.y, 24, 0, Math.PI * 2);
          ctx.fillStyle = coupling > 0.75 ? COLORS.terracottaLight : COLORS.forestLight;
          ctx.fill();
          ctx.strokeStyle = coupling > 0.75 ? COLORS.terracotta : COLORS.forest;
          ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = COLORS.ink;
          ctx.font = "600 9.5px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(a.lbl, a.x, a.y + 3);
        });

        const sync = Math.round(18 + coupling * 78);
        const drift = Math.round(Math.pow(coupling, 2.2) * 85);
        setMetric(refs.sync, sync + "%", sync > 75 ? "warn" : "good");
        setMetric(refs.drift, drift + "%", drift > 45 ? "warn" : "good");
        setMetric(refs.guard, drift > 45 ? "Forecast Alert: Drift Risk" : sync > 55 ? "Early Sync Detected (Before Drift)" : "Independent / Safe", drift > 45 ? "warn" : "good");
      }
      render();
      return registerResize(stage, render);
    },

    /* 8.5 30-Day Research Sprint Planner */
    "research-sprint": (mount) => {
      let gpu = "colab";
      const plans = {
        colab: {
          model: "Qwen3-1.7B / 4B or GPT-2 Small (BF16)",
          bars: [25, 50, 75, 100],
          tags: ["W1 Replicate", "W2 Q3 Probe", "W3 Resample", "W4 Publish"],
          w1: "Week 1: Replicate Induction & Logit Lens on 1 notebook.",
          w2: "Week 2: Run 3-day throwaway audit on a SwiGLU Q3 motif.",
          w3: "Week 3: Pre-register minimal counterfactuals + resample ablation.",
          w4: "Week 4: Run Blind Two-Agent check & publish non-hyperbolic note."
        },
        a100: {
          model: "Qwen3-8B / OLMo-3-7B-Instruct (BF16)",
          bars: [25, 50, 75, 100],
          tags: ["W1 BF16 Setup", "W2 5-Step IG", "W3 Phase 2/3", "W4 Explorer"],
          w1: "Week 1: Set up nnsight/TransformerLens + BF16 parity checks.",
          w2: "Week 2: Exhaustive 5-step IG + W_down alignment sweep.",
          w3: "Week 3: Phase 2/3 necessity, KL-guarded clamp & keep-only-k.",
          w4: "Week 4: Write pre-print + interactive static explorer."
        },
        cluster: {
          model: "Qwen3-32B / MoE Expert Audits (BF16)",
          bars: [25, 50, 75, 100],
          tags: ["W1 Agent Loop", "W2 Checkpoints", "W3 Basis vs CLT", "W4 Paper"],
          w1: "Week 1: Agentic automated hypothesis + blind tester pipeline.",
          w2: "Week 2: Cross-checkpoint recursive generalization tracking.",
          w3: "Week 3: Compare Native Basis vs Cross-Layer Transcoder graphs.",
          w4: "Week 4: Open-source dataset, weights audit & TMLR/NeurIPS draft."
        }
      };
      const { stage, resize } = setupCanvas(mount, 170);
      const controls = el("div", { class: "lab-controls" });
      const chips = makeChips([
        { label: "Free / Pro Colab (T4/L4)", value: "colab" },
        { label: "Single A100 (80GB)", value: "a100" },
        { label: "Multi-GPU Lab", value: "cluster" }
      ], "colab", (v) => { gpu = v; render(); });
      controls.appendChild(chips.row);
      mount.appendChild(controls);

      const planList = el("div", { class: "lab-controls" });
      mount.appendChild(planList);
      const { grid, refs } = makeMetrics([
        { id: "model", label: "Target Model Organism" },
        { id: "rule", label: "Empirical Iteration Principle", value: "Run 1-5 day falsifiable mini-projects first" }
      ]);
      mount.appendChild(grid);

      function render() {
        const p = plans[gpu];
        const { ctx, w, h } = resize();
        ctx.fillStyle = COLORS.paper;
        ctx.fillRect(0, 0, w, h);

        const pad = 18;
        const step = (w - pad * 2) / 4;
        const cy = h * 0.48;
        ctx.strokeStyle = COLORS.forest;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(pad + step * 0.5, cy); ctx.lineTo(pad + step * 3.5, cy); ctx.stroke();

        p.tags.forEach((tag, i) => {
          const cx = pad + (i + 0.5) * step;
          ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2);
          ctx.fillStyle = i === 3 ? COLORS.forest : COLORS.white;
          ctx.fill();
          ctx.strokeStyle = COLORS.forest;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = i === 3 ? "#FFFFFF" : COLORS.forest;
          ctx.font = "600 10px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText("W" + (i + 1), cx, cy + 3.5);
          ctx.fillStyle = COLORS.ink;
          ctx.font = "600 9.5px 'IBM Plex Mono', monospace";
          ctx.fillText(tag.replace(/^W\d\s/, ""), cx, cy + 36);
        });

        planList.textContent = "";
        [p.w1, p.w2, p.w3, p.w4].forEach((line) => {
          planList.appendChild(el("div", {
            style: "padding:0.45rem 0.65rem;background:#FFFFFF;border:1px solid #E4E0D5;border-radius:6px;font-size:0.84rem;color:#1A1A18;",
            text: line
          }));
        });
        setMetric(refs.model, p.model, "good");
      }
      render();
      return registerResize(stage, render);
    }
  };

  function wrapText(ctx, text, x, y, maxW, lineH) {
    const words = text.split(" ");
    let line = "";
    let cy = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, cy);
        line = words[i];
        cy += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, cy);
  }

  let activeCleanup = null;

  window.B4BLabs = {
    mount(labId, container) {
      if (activeCleanup) {
        try { activeCleanup(); } catch (_) {}
        activeCleanup = null;
      }
      container.textContent = "";
      const fn = LABS[labId];
      if (!fn) {
        container.appendChild(el("p", { text: "Visual lab unavailable for ID: " + labId }));
        return;
      }
      activeCleanup = fn(container) || null;
    },
    has(labId) {
      return Boolean(LABS[labId]);
    },
    count() {
      return Object.keys(LABS).length;
    }
  };
})();
