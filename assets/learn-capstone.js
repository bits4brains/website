/* ===================================================================== */
/* Bits for Brains — The Microscope Curriculum                           */
/* Final Capstone Assessment: 10-Q Quiz + 3 Hands-On Labs + Write-Up     */
/* Strict-CSP Compliant: Zero inline JS, zero eval, safe DOM APIs only   */
/* ===================================================================== */
(function () {
  "use strict";

  const PALETTE = {
    ink: "#1A1A18",
    muted: "#57554F",
    subtle: "#78756E",
    forest: "#2F6F58",
    forestSoft: "rgba(47, 111, 88, 0.16)",
    terracotta: "#B8422A",
    terracottaSoft: "rgba(184, 66, 42, 0.16)",
    amber: "#A86C1E",
    amberSoft: "rgba(168, 108, 30, 0.16)",
    grid: "#E5E1D6",
    surface: "#F5F3EC",
    white: "#FFFFFF"
  };

  const CAPSTONE_QUESTIONS = [
    {
      id: "q1",
      track: "Track 1",
      cardId: "1.2",
      q: "1. A vision neuron fires strongly on fox snouts, car fronts and flames, while scoring strongly negative on clocks and soccer balls. What is the best scientific explanation?",
      options: [
        "It randomly memorized three unrelated dictionary nouns.",
        "It detects a two-sided geometric rule (pointed V-shapes on N+ versus round O-shapes on N-).",
        "The model ran out of parameters and corrupted the neuron.",
        "Only positive values matter, so the negative scores should be ignored."
      ],
      answer: 1,
      explain: "Checking both the positive and negative poles reveals one shared geometric distinction rather than an unrelated noun list (Cammarata, 2026)."
    },
    {
      id: "q2",
      track: "Track 2",
      cardId: "2.2",
      q: "2. Two concept arrows point at 90 degrees to each other in activation space. What is their dot product and cosine similarity?",
      options: [
        "Both equal +1.0 because they sit in the same layer.",
        "Both equal 0, meaning the two directions do not overlap.",
        "Both equal -1.0 because they disagree.",
        "Dot product is 0, while cosine similarity is +1.0."
      ],
      answer: 1,
      explain: "Perpendicular arrows sit at 90 degrees, giving dot product 0 and cosine similarity 0 (zero linear overlap)."
    },
    {
      id: "q3",
      track: "Track 2 & 5",
      cardId: "5.2",
      q: "3. In a SwiGLU MLP, a prompt produces gate g = -1.2 (so SiLU(g) ≈ -0.28) and up signal u = -4.0. Why does this prompt show up in a neuron's positive activation list?",
      options: [
        "Because SwiGLU ignores negative signs and takes absolute values.",
        "Because two negative numbers multiply to a positive product (+1.12) in quadrant Q3.",
        "Because attention heads added +5 to the gate.",
        "Because RMSNorm turned the gate positive."
      ],
      answer: 1,
      explain: "In quadrant Q3 (g < 0, u < 0), negative SiLU(g) times negative u yields a positive product that mixes with gate-open Q1 activations unless split by sign."
    },
    {
      id: "q4",
      track: "Track 3",
      cardId: "3.4",
      q: "4. In the grokking experiment on clock addition (Nanda et al., 2023), why did test accuracy jump from 0% to 100% long after training accuracy hit 100%?",
      options: [
        "New training data was added midway through the run.",
        "A compact trig circuit grew steadily underneath and took over once weight decay pruned the bulky memorizing weights.",
        "The optimizer accidentally reset all weights to random values.",
        "The model stopped using attention heads."
      ],
      answer: 1,
      explain: "Internal measurements revealed continuous circuit formation underneath, followed by cleanup of the heavier memorizing weights."
    },
    {
      id: "q5",
      track: "Track 4",
      cardId: "4.2",
      q: "5. Why does the residual stream let researchers measure how many raw score points a single attention head added to the predicted word?",
      options: [
        "Because each layer erases all previous layers before running.",
        "Because every head and MLP adds its update linearly into the same shared vector before the exit table W_U.",
        "Because transformers only use one head per sentence.",
        "Because W_U only reads from Layer 0."
      ],
      answer: 1,
      explain: "Because h_L is the sum of h_0 and every layer's update, multiplying any single component's output by W_U measures its direct logit attribution (Elhage et al., 2021)."
    },
    {
      id: "q6",
      track: "Track 4",
      cardId: "4.4",
      q: "6. How does a two-layer induction circuit complete the pattern '[A][B] ... [A] → [B]'?",
      options: [
        "Layer 1 deletes [A], and Layer 2 guesses a random common word.",
        "Layer 1 tags [B] with 'preceded by A', and Layer 2 matches the new [A] to that tag and copies [B] forward.",
        "Both layers only count how many spaces appear in the sentence.",
        "An MLP memorizes every possible pair of words during pretraining."
      ],
      answer: 1,
      explain: "A Previous-Token head in Layer 1 writes A onto B, allowing the Induction head in Layer 2 to match A to B's key and copy B via its OV circuit (Olsson et al., 2022)."
    },
    {
      id: "q7",
      track: "Track 5",
      cardId: "5.3",
      q: "7. You inspect a language neuron and notice its top activations land mostly on commas and periods. What should you check before calling it noise?",
      options: [
        "Delete commas from the prompt and retrain the model.",
        "Read the full clause before the comma and check which next words the neuron boosts via W_U · W_down.",
        "Assume punctuation neurons never carry meaning.",
        "Multiply its activation by 100."
      ],
      answer: 1,
      explain: "Transformers often summarize prior context onto punctuation tokens to guide upcoming words (Cammarata, 2026)."
    },
    {
      id: "q8",
      track: "Track 6",
      cardId: "6.5",
      q: "8. Before training a new Sparse Autoencoder (SAE) from scratch on a 7B model, what should you check first?",
      options: [
        "Whether native SwiGLU neurons, attention heads and linear probes already capture and causally control the behavior with zero reconstruction error.",
        "Whether you can shrink the dictionary to be smaller than d_model.",
        "Whether you can skip causal testing once the SAE finishes training.",
        "Whether zero-ablation breaks the tokenizer."
      ],
      answer: 0,
      explain: "Native units carry zero proxy reconstruction error and zero training cost; check them first before adding an external decomposition."
    },
    {
      id: "q9",
      track: "Track 7",
      cardId: "7.3",
      q: "9. Why is counterfactual resample ablation preferred over zero ablation when testing whether a neuron causes a behavior?",
      options: [
        "Zero ablation takes 100 times longer to compute.",
        "Swapping in the activation from a matched neutral prompt keeps the model on realistic states and avoids off-manifold scale shocks.",
        "Resample ablation guarantees every neuron will show a large effect.",
        "Zero ablation cannot run on SwiGLU models."
      ],
      answer: 1,
      explain: "Zeroing activations creates unnatural scale shifts (especially before RMSNorm), whereas counterfactual resampling stays on-distribution (Zhang & Nanda, 2024)."
    },
    {
      id: "q10",
      track: "Track 8",
      cardId: "8.3",
      q: "10. In Blind Two-Agent Verification, why is Agent B blocked from seeing the example prompts that Agent A inspected?",
      options: [
        "To reduce computer memory usage during inference.",
        "To test whether Agent A's written rule alone predicts strong firing on brand-new prompts without copying old surface keywords.",
        "Because Agent B cannot read English sentences.",
        "To make every neuron score AUROC 1.0."
      ],
      answer: 1,
      explain: "A strict blind barrier ensures the plain-English description actually generalizes to unseen prompts rather than echoing training examples (Cammarata, 2026; Tigges et al., 2026)."
    }
  ];

  const WRITING_TOPICS = [
    "SwiGLU Q3 Signs",
    "Induction Heads",
    "Activation Patching",
    "Hydra Backup Circuits",
    "Residual Stream Whiteboard"
  ];

  const RUBRIC_ITEMS = [
    { id: "plain", label: "Written in clear everyday language a high school classmate can follow" },
    { id: "pair", label: "Includes a matched Clean vs. Neutral prompt pair (same length and grammar)" },
    { id: "causal", label: "Tests cause and effect with a swap or patch, not just correlation" },
    { id: "kl", label: "Checks a KL damage guard or passing controls so grammar stays intact" },
    { id: "null", label: "States clearly what result would falsify my guess and commits to reporting a null result" },
    { id: "sober", label: "Uses honest, measured wording without exaggeration" }
  ];

  let resizeObservers = [];

  function cleanupObservers() {
    resizeObservers.forEach((ro) => {
      try { ro.disconnect(); } catch (_) {}
    });
    resizeObservers = [];
  }

  function ensureCapstoneState(progress) {
    if (!progress.capstone || typeof progress.capstone !== "object") {
      progress.capstone = {};
    }
    const c = progress.capstone;
    if (!c.quiz || typeof c.quiz !== "object") c.quiz = {};
    if (!c.handsOn || typeof c.handsOn !== "object") c.handsOn = {};
    if (typeof c.handsOn.m1Filter !== "string") c.handsOn.m1Filter = "mixed";
    if (typeof c.handsOn.m1Cutoff !== "number") c.handsOn.m1Cutoff = 65;
    if (typeof c.handsOn.m2Method !== "string") c.handsOn.m2Method = "zero";
    if (typeof c.handsOn.m2Alpha !== "number") c.handsOn.m2Alpha = 2.8;
    if (typeof c.handsOn.m3Verdict !== "string") c.handsOn.m3Verdict = "";
    if (typeof c.handsOn.m3Blind !== "string") c.handsOn.m3Blind = "";
    if (typeof c.writingTopic !== "string") c.writingTopic = WRITING_TOPICS[0];
    if (!c.writing || typeof c.writing !== "object") c.writing = {};
    if (typeof c.writing.explain !== "string") c.writing.explain = "";
    if (typeof c.writing.experiment !== "string") c.writing.experiment = "";
    if (typeof c.writing.safeguards !== "string") c.writing.safeguards = "";
    if (!c.rubric || typeof c.rubric !== "object") c.rubric = {};
    if (typeof c.xpAwarded !== "boolean") c.xpAwarded = false;
    return c;
  }

  function countWords(str) {
    const trimmed = (str || "").trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).filter(Boolean).length;
  }

  function computeMission2Metrics(method, alpha) {
    // Clean deterministic educational model for Mission 2
    const shift = Math.round(Math.min(92, Math.max(0, 38 * alpha)));
    let kl = 0.02 + 0.032 * Math.pow(alpha, 2.25);
    if (method === "zero") kl += 0.34;
    if (method === "mean") kl += 0.14;
    return { shift, kl: Number(kl.toFixed(2)) };
  }

  function evaluateCapstone(progress) {
    const c = ensureCapstoneState(progress);
    let quizAnswered = 0;
    let quizCorrect = 0;
    CAPSTONE_QUESTIONS.forEach((q) => {
      if (typeof c.quiz[q.id] === "number") {
        quizAnswered++;
        if (c.quiz[q.id] === q.answer) quizCorrect++;
      }
    });
    const quizPassed = quizCorrect >= 7;

    const m1Pass = c.handsOn.m1Filter === "q1" && c.handsOn.m1Cutoff >= 97;
    const m2Metrics = computeMission2Metrics(c.handsOn.m2Method, c.handsOn.m2Alpha);
    const m2Pass = c.handsOn.m2Method === "resample" && m2Metrics.shift >= 45 && m2Metrics.kl <= 0.15;
    const m3Pass = c.handsOn.m3Verdict === "outcome2" && c.handsOn.m3Blind === "pass";
    const missionsPassed = (m1Pass ? 1 : 0) + (m2Pass ? 1 : 0) + (m3Pass ? 1 : 0);

    const w1 = countWords(c.writing.explain);
    const w2 = countWords(c.writing.experiment);
    const w3 = countWords(c.writing.safeguards);
    const promptsReady = (w1 >= 20 ? 1 : 0) + (w2 >= 20 ? 1 : 0) + (w3 >= 20 ? 1 : 0);
    const rubricChecked = RUBRIC_ITEMS.filter((r) => Boolean(c.rubric[r.id])).length;
    const writingPassed = promptsReady === 3 && rubricChecked >= 4;

    const allPassed = quizPassed && missionsPassed === 3 && writingPassed;
    return {
      quizAnswered,
      quizCorrect,
      quizPassed,
      m1Pass,
      m2Pass,
      m2Metrics,
      m3Pass,
      missionsPassed,
      w1, w2, w3,
      promptsReady,
      rubricChecked,
      writingPassed,
      allPassed
    };
  }

  function setupCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(260, Math.round(rect.width || 560));
    const h = Math.max(180, Math.round(rect.height || 215));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function drawMission1Canvas(canvas, filter, cutoff) {
    const { ctx, w, h } = setupCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    const narrow = w < 420;
    const padL = narrow ? 34 : 46;
    const padR = 16;
    const padT = 30;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    // Header
    ctx.fillStyle = PALETTE.ink;
    ctx.font = (narrow ? "600 11px" : "600 12px") + " 'IBM Plex Mono', monospace";
    ctx.fillText("Mystery Neuron L24 #4192 — Positive Activation Ranking", padL, 18);

    // Axes
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();

    // Cutoff line
    const cutX = padL + ((cutoff - 50) / 50) * plotW;
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = PALETTE.forest;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cutX, padT);
    ctx.lineTo(cutX, padT + plotH);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = PALETTE.forest;
    ctx.font = "600 10px 'IBM Plex Mono', monospace";
    ctx.fillText("Cutoff p" + cutoff.toFixed(1), Math.min(cutX + 4, w - 76), padT + 12);

    // Sample points: Q1 (green, chemistry/formulas) vs Q3 (terracotta, double-negative parser leaks)
    const pts = [
      { p: 58, v: 0.22, q: "q1" }, { p: 66, v: 0.28, q: "q1" }, { p: 74, v: 0.34, q: "q1" },
      { p: 82, v: 0.41, q: "q1" }, { p: 88, v: 0.49, q: "q1" }, { p: 93, v: 0.61, q: "q1" },
      { p: 97.4, v: 0.84, q: "q1" }, { p: 98.2, v: 0.89, q: "q1" }, { p: 98.9, v: 0.93, q: "q1" }, { p: 99.4, v: 0.96, q: "q1" },
      { p: 71, v: 0.31, q: "q3" }, { p: 79, v: 0.39, q: "q3" }, { p: 85, v: 0.46, q: "q3" },
      { p: 91, v: 0.56, q: "q3" }, { p: 95.5, v: 0.67, q: "q3" }, { p: 97.8, v: 0.72, q: "q3" }, { p: 98.6, v: 0.76, q: "q3" }
    ];

    pts.forEach((pt) => {
      if (filter === "q1" && pt.q === "q3") return;
      const x = padL + ((pt.p - 50) / 50) * plotW;
      const y = padT + plotH - pt.v * (plotH - 10);
      const active = pt.p >= cutoff;
      ctx.beginPath();
      ctx.arc(x, y, active ? 5.2 : 3.4, 0, Math.PI * 2);
      if (pt.q === "q1") {
        ctx.fillStyle = active ? PALETTE.forest : "rgba(47, 111, 88, 0.24)";
      } else {
        ctx.fillStyle = active ? PALETTE.terracotta : "rgba(184, 66, 42, 0.24)";
      }
      ctx.fill();
    });

    // Legend & X axis labels
    ctx.fillStyle = PALETTE.subtle;
    ctx.font = "10px 'IBM Plex Mono', monospace";
    ctx.fillText("p50", padL, h - 10);
    ctx.fillText("p75", padL + plotW * 0.5 - 10, h - 10);
    ctx.fillText("p100", padL + plotW - 26, h - 10);

    // Legend pills
    const legY = padT + 28;
    ctx.fillStyle = PALETTE.forest;
    ctx.beginPath(); ctx.arc(padL + 8, legY, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "11px Inter, sans-serif";
    ctx.fillText("Q1 (+g, +u): Chemistry units", padL + 16, legY + 4);

    if (filter !== "q1") {
      ctx.fillStyle = PALETTE.terracotta;
      ctx.beginPath(); ctx.arc(padL + 8, legY + 18, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText("Q3 (-g, -u): Double-negative leak", padL + 16, legY + 22);
    } else {
      ctx.fillStyle = PALETTE.forest;
      ctx.font = "600 11px Inter, sans-serif";
      ctx.fillText("Q3 leaks filtered out", padL + 16, legY + 22);
    }
  }

  function drawMission2Canvas(canvas, method, alpha) {
    const { ctx, w, h } = setupCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    const narrow = w < 420;
    const m = computeMission2Metrics(method, alpha);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = (narrow ? "600 11px" : "600 12px") + " 'IBM Plex Mono', monospace";
    ctx.fillText("Causal Shift vs. KL Grammar-Damage Meter", 14, 20);

    const padX = 14;
    const barW = w - padX * 2;

    // Bar 1: Target Behavioral Shift (goal >= 45%)
    const y1 = 48;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = "600 11px Inter, sans-serif";
    ctx.fillText("Target Causal Shift: " + m.shift + "%  (Goal: ≥ 45%)", padX, y1);
    ctx.fillStyle = PALETTE.surface;
    ctx.fillRect(padX, y1 + 8, barW, 24);
    ctx.fillStyle = m.shift >= 45 ? PALETTE.forest : PALETTE.amber;
    ctx.fillRect(padX, y1 + 8, barW * Math.min(1, m.shift / 100), 24);
    // Goal marker at 45%
    const goalX1 = padX + barW * 0.45;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(goalX1, y1 + 5); ctx.lineTo(goalX1, y1 + 35); ctx.stroke();

    // Bar 2: KL Divergence (goal <= 0.15)
    const y2 = 114;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = "600 11px Inter, sans-serif";
    ctx.fillText("KL Grammar Damage: " + m.kl.toFixed(2) + "  (Safe limit: ≤ 0.15)", padX, y2);
    ctx.fillStyle = PALETTE.surface;
    ctx.fillRect(padX, y2 + 8, barW, 24);
    const klFrac = Math.min(1, m.kl / 0.8);
    ctx.fillStyle = m.kl <= 0.15 ? PALETTE.forest : PALETTE.terracotta;
    ctx.fillRect(padX, y2 + 8, barW * klFrac, 24);
    // Safe limit marker at 0.15 / 0.80
    const safeX = padX + barW * (0.15 / 0.8);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(safeX, y2 + 5); ctx.lineTo(safeX, y2 + 35); ctx.stroke();

    // Bottom status note
    const methodLabel = method === "resample" ? "Counterfactual Resample (On-Manifold)" : method === "mean" ? "Mean Ablation (Approximate)" : "Zero Ablation (Off-Manifold Scale Shock)";
    ctx.fillStyle = method === "resample" ? PALETTE.forest : PALETTE.terracotta;
    ctx.font = "600 11px 'IBM Plex Mono', monospace";
    ctx.fillText("Method: " + methodLabel, padX, h - 14);
  }

  function drawMission3Canvas(canvas, verdict, blind) {
    const { ctx, w, h } = setupCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    const narrow = w < 420;

    ctx.fillStyle = PALETTE.ink;
    ctx.font = (narrow ? "600 11px" : "600 12px") + " 'IBM Plex Mono', monospace";
    ctx.fillText("Lab Audit Telemetry — Held-Out Evaluation (N = 24)", 14, 20);

    const rows = [
      { label: "Top-1 Unit Recovery", val: 7, txt: "7%", color: PALETTE.amber },
      { label: "Top-10 Group Recovery", val: 76, txt: "76%", color: PALETTE.forest },
      { label: "Backup Self-Repair", val: 68, txt: "68% (High)", color: PALETTE.terracotta },
      { label: "Blind Two-Agent AUROC", val: 94, txt: "0.94", color: PALETTE.forest }
    ];

    const labelW = narrow ? 132 : 178;
    const barMax = Math.max(80, w - labelW - 76);

    rows.forEach((r, idx) => {
      const y = 44 + idx * 38;
      ctx.fillStyle = PALETTE.muted;
      ctx.font = (narrow ? "500 10.5px" : "500 12px") + " Inter, sans-serif";
      ctx.fillText(r.label, 14, y + 14);

      ctx.fillStyle = PALETTE.surface;
      ctx.fillRect(labelW, y, barMax, 20);
      ctx.fillStyle = r.color;
      ctx.fillRect(labelW, y, barMax * (r.val / 100), 20);

      ctx.fillStyle = PALETTE.ink;
      ctx.font = "600 11px 'IBM Plex Mono', monospace";
      ctx.fillText(r.txt, labelW + barMax + 8, y + 14);
    });

    const summary = verdict && blind
      ? "Selected: " + verdict.toUpperCase() + " · Blind: " + blind.toUpperCase()
      : "Inspect all 4 bars above, then select the honest verdict below.";
    ctx.fillStyle = PALETTE.subtle;
    ctx.font = "10.5px 'IBM Plex Mono', monospace";
    ctx.fillText(summary, 14, h - 10);
  }

  function buildMarkdownReport(progress, flatCardsCount) {
    const c = ensureCapstoneState(progress);
    const ev = evaluateCapstone(progress);
    const doneCards = Object.keys(progress.completed || {}).filter((k) => progress.completed[k]).length;
    const lines = [
      "# Bits for Brains — The Microscope Curriculum Capstone Report",
      "",
      "- **Date:** " + new Date().toISOString().slice(0, 10),
      "- **Curriculum Cards Completed:** " + doneCards + " / " + (flatCardsCount || 40),
      "- **Part 1 (Final Scenario Quiz):** " + ev.quizCorrect + " / " + CAPSTONE_QUESTIONS.length + (ev.quizPassed ? " (Passed)" : " (In Progress)"),
      "- **Part 2 (Hands-On Practical Lab):** " + ev.missionsPassed + " / 3 Missions Passed",
      "  - Mission 1 (SwiGLU Sign & Tail Filter): " + (ev.m1Pass ? "Passed" : "Not Yet Passed"),
      "  - Mission 2 (Causal Resample & KL Guard): " + (ev.m2Pass ? "Passed" : "Not Yet Passed"),
      "  - Mission 3 (MAP Verdict & Blind Verification): " + (ev.m3Pass ? "Passed" : "Not Yet Passed"),
      "- **Part 3 (Scientific Writing & Rigor Rubric):** " + ev.promptsReady + " / 3 Prompts Ready · " + ev.rubricChecked + " / " + RUBRIC_ITEMS.length + " Rubric Checks",
      "",
      "## Part 3: Written Research Summary",
      "",
      "### 1. Plain-English Peer Explanation (" + c.writingTopic + ")",
      c.writing.explain.trim() || "_No response written yet._",
      "",
      "### 2. Mini-Experiment Design (Hypothesis & Matched Pair)",
      c.writing.experiment.trim() || "_No response written yet._",
      "",
      "### 3. Safeguards & Null-Result Plan",
      c.writing.safeguards.trim() || "_No response written yet._",
      "",
      "### Self-Check Rigor Rubric",
      ...RUBRIC_ITEMS.map((r) => "- [" + (c.rubric[r.id] ? "x" : " ") + "] " + r.label)
    ];
    return lines.join("\n") + "\n";
  }

  function render(mount, progress, handlers) {
    if (!mount) return;
    cleanupObservers();
    const c = ensureCapstoneState(progress);
    mount.textContent = "";

    // Top Summary Dashboard
    const summaryBar = document.createElement("div");
    summaryBar.className = "capstone-summary-bar";

    function makeStatCard(eyebrowText) {
      const card = document.createElement("div");
      card.className = "capstone-stat-card";
      const ey = document.createElement("span");
      ey.className = "capstone-stat-eyebrow";
      ey.textContent = eyebrowText;
      const val = document.createElement("span");
      val.className = "capstone-stat-val";
      const sub = document.createElement("span");
      sub.className = "capstone-stat-sub";
      card.appendChild(ey);
      card.appendChild(val);
      card.appendChild(sub);
      summaryBar.appendChild(card);
      return { card, val, sub };
    }

    const statQuiz = makeStatCard("Part 1 · Scenario Quiz");
    const statLab = makeStatCard("Part 2 · Hands-On Lab");
    const statWrite = makeStatCard("Part 3 · Research Write-Up");
    mount.appendChild(summaryBar);

    const banner = document.createElement("div");
    banner.className = "capstone-banner";
    banner.id = "capstone-complete-banner";
    banner.hidden = true;
    const bannerText = document.createElement("div");
    bannerText.className = "capstone-banner-text";
    banner.appendChild(bannerText);
    mount.appendChild(banner);

    // References to live-updatable badges
    let part1Pill, part2Pill, part3Pill;

    function refreshSummaryAndReward() {
      const ev = evaluateCapstone(progress);

      statQuiz.val.textContent = ev.quizCorrect + " / " + CAPSTONE_QUESTIONS.length;
      statQuiz.sub.textContent = ev.quizPassed ? "Passed (≥ 7/10)" : ev.quizAnswered + " answered · Need 7/10";
      statQuiz.card.classList.toggle("is-complete", ev.quizPassed);

      statLab.val.textContent = ev.missionsPassed + " / 3 Missions";
      statLab.sub.textContent = ev.missionsPassed === 3 ? "All practical labs passed" : "Complete all 3 visual labs";
      statLab.card.classList.toggle("is-complete", ev.missionsPassed === 3);

      statWrite.val.textContent = ev.promptsReady + " / 3 Written";
      statWrite.sub.textContent = ev.writingPassed
        ? "Write-up + rubric complete"
        : "≥ 20 words each · " + ev.rubricChecked + "/4 rubric checks";
      statWrite.card.classList.toggle("is-complete", ev.writingPassed);

      if (part1Pill) {
        part1Pill.textContent = ev.quizCorrect + " / 10 Correct";
        part1Pill.classList.toggle("is-pass", ev.quizPassed);
      }
      if (part2Pill) {
        part2Pill.textContent = ev.missionsPassed + " / 3 Passed";
        part2Pill.classList.toggle("is-pass", ev.missionsPassed === 3);
      }
      if (part3Pill) {
        part3Pill.textContent = ev.writingPassed ? "Complete ✓" : ev.promptsReady + " / 3 Prompts";
        part3Pill.classList.toggle("is-pass", ev.writingPassed);
      }

      if (ev.allPassed) {
        if (!c.xpAwarded) {
          c.xpAwarded = true;
          progress.xp = (progress.xp || 0) + 150;
          handlers.onSave();
          handlers.onToast("Capstone Assessment complete · +150 XP");
        }
        bannerText.textContent = "Capstone Assessment Complete — you passed the 10-question scenario quiz (" + ev.quizCorrect + "/10), all 3 hands-on visual lab missions and the guided scientific write-up (+150 XP earned). Use the export buttons below to save your Markdown report.";
        banner.hidden = false;
      } else {
        banner.hidden = true;
      }
    }

    /* ================================================================= */
    /* PART 1: 10-QUESTION SCENARIO QUIZ                                 */
    /* ================================================================= */
    const part1 = document.createElement("section");
    part1.className = "capstone-part";
    part1.id = "capstone-part-quiz";

    const p1Head = document.createElement("div");
    p1Head.className = "capstone-part-head";
    const p1TitleWrap = document.createElement("div");
    const p1Ey = document.createElement("span");
    p1Ey.className = "eyebrow";
    p1Ey.textContent = "Part 1 of 3 · Knowledge Check";
    const p1Title = document.createElement("h2");
    p1Title.className = "capstone-part-title";
    p1Title.textContent = "Comprehensive Scenario Quiz (10 Questions)";
    const p1Sub = document.createElement("p");
    p1Sub.className = "capstone-part-sub";
    p1Sub.textContent = "Covers all 8 tracks from vectors and SwiGLU signs to causal patching and blind verification. Aim for at least 7/10.";
    p1TitleWrap.appendChild(p1Ey);
    p1TitleWrap.appendChild(p1Title);
    p1TitleWrap.appendChild(p1Sub);

    const p1Acts = document.createElement("div");
    p1Acts.className = "capstone-part-actions";
    part1Pill = document.createElement("span");
    part1Pill.className = "capstone-badge-pill";
    const retryMissedBtn = document.createElement("button");
    retryMissedBtn.type = "button";
    retryMissedBtn.id = "btn-capstone-retry-missed";
    retryMissedBtn.className = "btn-secondary";
    retryMissedBtn.textContent = "Retry Missed";
    retryMissedBtn.addEventListener("click", () => {
      let cleared = 0;
      CAPSTONE_QUESTIONS.forEach((q) => {
        if (typeof c.quiz[q.id] === "number" && c.quiz[q.id] !== q.answer) {
          delete c.quiz[q.id];
          cleared++;
        }
      });
      if (cleared === 0) {
        handlers.onToast("No missed questions to retry");
        return;
      }
      handlers.onSave();
      render(mount, progress, handlers);
      handlers.onToast("Cleared " + cleared + " missed question" + (cleared === 1 ? "" : "s"));
    });
    p1Acts.appendChild(part1Pill);
    p1Acts.appendChild(retryMissedBtn);
    p1Head.appendChild(p1TitleWrap);
    p1Head.appendChild(p1Acts);
    part1.appendChild(p1Head);

    const qList = document.createElement("div");
    qList.className = "capstone-quiz-list";

    CAPSTONE_QUESTIONS.forEach((q) => {
      const card = document.createElement("div");
      card.className = "capstone-q-card";
      card.dataset.qid = q.id;

      const qHead = document.createElement("div");
      qHead.className = "capstone-q-head";
      const tag = document.createElement("span");
      tag.className = "capstone-q-tag";
      tag.textContent = q.track + " · Card " + q.cardId;
      const revBtn = document.createElement("button");
      revBtn.type = "button";
      revBtn.className = "capstone-q-review-btn";
      revBtn.textContent = "Review Card " + q.cardId + " →";
      revBtn.addEventListener("click", () => handlers.onOpenCard(q.cardId));
      qHead.appendChild(tag);
      qHead.appendChild(revBtn);

      const qText = document.createElement("p");
      qText.className = "quiz-question";
      qText.textContent = q.q;

      const optsWrap = document.createElement("div");
      optsWrap.className = "quiz-options";
      const fb = document.createElement("div");
      fb.className = "quiz-feedback";
      fb.hidden = true;

      function renderQuestionOptions() {
        optsWrap.textContent = "";
        const chosen = c.quiz[q.id];
        const letters = ["A", "B", "C", "D"];
        q.options.forEach((opt, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "quiz-opt-btn";
          btn.dataset.qopt = String(idx);
          if (typeof chosen === "number") {
            btn.disabled = true;
            if (idx === q.answer) btn.classList.add("is-correct");
            else if (idx === chosen && chosen !== q.answer) btn.classList.add("is-wrong");
          }
          const lt = document.createElement("span");
          lt.className = "quiz-opt-letter";
          lt.textContent = letters[idx];
          const tx = document.createElement("span");
          tx.textContent = opt;
          btn.appendChild(lt);
          btn.appendChild(tx);
          btn.addEventListener("click", () => {
            c.quiz[q.id] = idx;
            handlers.onSave();
            renderQuestionOptions();
            refreshSummaryAndReward();
          });
          optsWrap.appendChild(btn);
        });

        if (typeof chosen === "number") {
          const ok = chosen === q.answer;
          fb.hidden = false;
          fb.className = "quiz-feedback " + (ok ? "is-correct" : "is-wrong");
          fb.textContent = (ok ? "Correct — " : "Not quite — ") + q.explain;
        } else {
          fb.hidden = true;
        }
      }

      renderQuestionOptions();
      card.appendChild(qHead);
      card.appendChild(qText);
      card.appendChild(optsWrap);
      card.appendChild(fb);
      qList.appendChild(card);
    });

    part1.appendChild(qList);
    mount.appendChild(part1);

    /* ================================================================= */
    /* PART 2: HANDS-ON INTERACTIVE PRACTICAL LAB (3 VISUAL MISSIONS)    */
    /* ================================================================= */
    const part2 = document.createElement("section");
    part2.className = "capstone-part";
    part2.id = "capstone-part-handson";

    const p2Head = document.createElement("div");
    p2Head.className = "capstone-part-head";
    const p2TitleWrap = document.createElement("div");
    const p2Ey = document.createElement("span");
    p2Ey.className = "eyebrow";
    p2Ey.textContent = "Part 2 of 3 · Hands-On Practical Lab";
    const p2Title = document.createElement("h2");
    p2Title.className = "capstone-part-title";
    p2Title.textContent = "Three Live Microscope Missions";
    const p2Sub = document.createElement("p");
    p2Sub.className = "capstone-part-sub";
    p2Sub.textContent = "Adjust real filters, sliders and audit controls until each mission passes its quantitative check.";
    p2TitleWrap.appendChild(p2Ey);
    p2TitleWrap.appendChild(p2Title);
    p2TitleWrap.appendChild(p2Sub);

    part2Pill = document.createElement("span");
    part2Pill.className = "capstone-badge-pill";
    p2Head.appendChild(p2TitleWrap);
    p2Head.appendChild(part2Pill);
    part2.appendChild(p2Head);

    const missionsList = document.createElement("div");
    missionsList.className = "capstone-missions-list";

    // --- MISSION 1: SwiGLU Sign & Spike Filter ---
    const m1Card = document.createElement("div");
    m1Card.className = "capstone-mission-card";
    m1Card.id = "capstone-mission-1";
    const m1Head = document.createElement("div");
    m1Head.className = "capstone-mission-head";
    const m1Titles = document.createElement("div");
    const m1T = document.createElement("h3");
    m1T.className = "capstone-mission-title";
    m1T.textContent = "Mission 1: Clean a Noisy SwiGLU Neuron";
    const m1G = document.createElement("p");
    m1G.className = "capstone-mission-goal";
    m1G.textContent = "Goal: Filter out Q3 double-negative leaks (keep Gate Open Q1 only) and raise the Activation Cutoff to the extreme tail (≥ p97.0).";
    m1Titles.appendChild(m1T);
    m1Titles.appendChild(m1G);
    const m1Badge = document.createElement("span");
    m1Badge.className = "capstone-badge-pill";
    m1Head.appendChild(m1Titles);
    m1Head.appendChild(m1Badge);

    const m1Stage = document.createElement("div");
    m1Stage.className = "capstone-canvas-stage";
    const m1Canvas = document.createElement("canvas");
    m1Canvas.className = "capstone-canvas";
    m1Stage.appendChild(m1Canvas);

    const m1Controls = document.createElement("div");
    m1Controls.className = "lab-controls";
    const m1ChipRow = document.createElement("div");
    m1ChipRow.className = "lab-chip-row";
    const m1ChipBtns = [];
    [
      { label: "All Positive (Mixed Q1 + Q3)", val: "mixed" },
      { label: "Gate Open Only (Q1)", val: "q1" }
    ].forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lab-chip-btn" + (c.handsOn.m1Filter === opt.val ? " is-active" : "");
      b.dataset.m1Filter = opt.val;
      b.textContent = opt.label;
      b.addEventListener("click", () => {
        c.handsOn.m1Filter = opt.val;
        m1ChipBtns.forEach((x) => x.classList.toggle("is-active", x.dataset.m1Filter === opt.val));
        handlers.onSave();
        updateMission1();
      });
      m1ChipBtns.push(b);
      m1ChipRow.appendChild(b);
    });

    const m1Row = document.createElement("div");
    m1Row.className = "lab-control-row";
    const m1Lbl = document.createElement("label");
    m1Lbl.className = "lab-control-label";
    m1Lbl.textContent = "Activation Tail Cutoff";
    const m1Slider = document.createElement("input");
    m1Slider.type = "range";
    m1Slider.className = "lab-slider";
    m1Slider.id = "capstone-m1-cutoff";
    m1Slider.min = "50";
    m1Slider.max = "99.5";
    m1Slider.step = "0.5";
    m1Slider.value = String(c.handsOn.m1Cutoff);
    const m1Val = document.createElement("span");
    m1Val.className = "lab-control-val";
    m1Slider.addEventListener("input", () => {
      c.handsOn.m1Cutoff = Number(m1Slider.value);
      handlers.onSave();
      updateMission1();
    });
    m1Row.appendChild(m1Lbl);
    m1Row.appendChild(m1Slider);
    m1Row.appendChild(m1Val);
    m1Controls.appendChild(m1ChipRow);
    m1Controls.appendChild(m1Row);

    const m1Status = document.createElement("div");
    m1Status.className = "capstone-mission-status";

    function updateMission1() {
      const pass = c.handsOn.m1Filter === "q1" && c.handsOn.m1Cutoff >= 97;
      m1Val.textContent = "p" + c.handsOn.m1Cutoff.toFixed(1);
      m1Badge.textContent = pass ? "Passed ✓" : "In Progress";
      m1Badge.classList.toggle("is-pass", pass);
      m1Card.classList.toggle("is-pass", pass);
      m1Status.classList.toggle("is-pass", pass);
      m1Status.textContent = pass
        ? "Passed — Q3 double-negative leaks are removed and only the high-magnitude p" + c.handsOn.m1Cutoff.toFixed(1) + " chemistry tail remains."
        : "Hint: Switch filter to Gate Open Only (Q1) and drag the cutoff slider up to at least p97.0.";
      drawMission1Canvas(m1Canvas, c.handsOn.m1Filter, c.handsOn.m1Cutoff);
      refreshSummaryAndReward();
    }

    m1Card.appendChild(m1Head);
    m1Card.appendChild(m1Stage);
    m1Card.appendChild(m1Controls);
    m1Card.appendChild(m1Status);
    missionsList.appendChild(m1Card);

    // --- MISSION 2: Causal Intervention & KL Guard ---
    const m2Card = document.createElement("div");
    m2Card.className = "capstone-mission-card";
    m2Card.id = "capstone-mission-2";
    const m2Head = document.createElement("div");
    m2Head.className = "capstone-mission-head";
    const m2Titles = document.createElement("div");
    const m2T = document.createElement("h3");
    m2T.className = "capstone-mission-title";
    m2T.textContent = "Mission 2: Tune a Safe Causal Intervention";
    const m2G = document.createElement("p");
    m2G.className = "capstone-mission-goal";
    m2G.textContent = "Goal: Pick the cleanest on-manifold intervention method and tune Strength (α) so Target Shift ≥ 45% while KL Damage stays ≤ 0.15.";
    m2Titles.appendChild(m2T);
    m2Titles.appendChild(m2G);
    const m2Badge = document.createElement("span");
    m2Badge.className = "capstone-badge-pill";
    m2Head.appendChild(m2Titles);
    m2Head.appendChild(m2Badge);

    const m2Stage = document.createElement("div");
    m2Stage.className = "capstone-canvas-stage";
    const m2Canvas = document.createElement("canvas");
    m2Canvas.className = "capstone-canvas";
    m2Stage.appendChild(m2Canvas);

    const m2Controls = document.createElement("div");
    m2Controls.className = "lab-controls";
    const m2ChipRow = document.createElement("div");
    m2ChipRow.className = "lab-chip-row";
    const m2ChipBtns = [];
    [
      { label: "Zero Ablation", val: "zero" },
      { label: "Mean Ablation", val: "mean" },
      { label: "Counterfactual Resample Swap", val: "resample" }
    ].forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lab-chip-btn" + (c.handsOn.m2Method === opt.val ? " is-active" : "");
      b.dataset.m2Method = opt.val;
      b.textContent = opt.label;
      b.addEventListener("click", () => {
        c.handsOn.m2Method = opt.val;
        m2ChipBtns.forEach((x) => x.classList.toggle("is-active", x.dataset.m2Method === opt.val));
        handlers.onSave();
        updateMission2();
      });
      m2ChipBtns.push(b);
      m2ChipRow.appendChild(b);
    });

    const m2Row = document.createElement("div");
    m2Row.className = "lab-control-row";
    const m2Lbl = document.createElement("label");
    m2Lbl.className = "lab-control-label";
    m2Lbl.textContent = "Intervention Strength (α)";
    const m2Slider = document.createElement("input");
    m2Slider.type = "range";
    m2Slider.className = "lab-slider";
    m2Slider.id = "capstone-m2-alpha";
    m2Slider.min = "0.2";
    m2Slider.max = "3.0";
    m2Slider.step = "0.1";
    m2Slider.value = String(c.handsOn.m2Alpha);
    const m2Val = document.createElement("span");
    m2Val.className = "lab-control-val";
    m2Slider.addEventListener("input", () => {
      c.handsOn.m2Alpha = Number(m2Slider.value);
      handlers.onSave();
      updateMission2();
    });
    m2Row.appendChild(m2Lbl);
    m2Row.appendChild(m2Slider);
    m2Row.appendChild(m2Val);
    m2Controls.appendChild(m2ChipRow);
    m2Controls.appendChild(m2Row);

    const m2Status = document.createElement("div");
    m2Status.className = "capstone-mission-status";

    function updateMission2() {
      const m = computeMission2Metrics(c.handsOn.m2Method, c.handsOn.m2Alpha);
      const pass = c.handsOn.m2Method === "resample" && m.shift >= 45 && m.kl <= 0.15;
      m2Val.textContent = "α = " + c.handsOn.m2Alpha.toFixed(1);
      m2Badge.textContent = pass ? "Passed ✓" : "In Progress";
      m2Badge.classList.toggle("is-pass", pass);
      m2Card.classList.toggle("is-pass", pass);
      m2Status.classList.toggle("is-pass", pass);
      m2Status.textContent = pass
        ? "Passed — Counterfactual Resample at α = " + c.handsOn.m2Alpha.toFixed(1) + " achieved " + m.shift + "% causal shift with safe KL = " + m.kl.toFixed(2) + "."
        : "Hint: Select Counterfactual Resample Swap, then lower α into the safe natural zone (around 1.2 to 1.8) until KL ≤ 0.15 and Shift ≥ 45%.";
      drawMission2Canvas(m2Canvas, c.handsOn.m2Method, c.handsOn.m2Alpha);
      refreshSummaryAndReward();
    }

    m2Card.appendChild(m2Head);
    m2Card.appendChild(m2Stage);
    m2Card.appendChild(m2Controls);
    m2Card.appendChild(m2Status);
    missionsList.appendChild(m2Card);

    // --- MISSION 3: Honest MAP Audit Verdict & Blind Test ---
    const m3Card = document.createElement("div");
    m3Card.className = "capstone-mission-card";
    m3Card.id = "capstone-mission-3";
    const m3Head = document.createElement("div");
    m3Head.className = "capstone-mission-head";
    const m3Titles = document.createElement("div");
    const m3T = document.createElement("h3");
    m3T.className = "capstone-mission-title";
    m3T.textContent = "Mission 3: Classify an Audit Result Honestly";
    const m3G = document.createElement("p");
    m3G.className = "capstone-mission-goal";
    m3G.textContent = "Goal: Read the 4 held-out metrics below, then choose the matching 5-Outcome MAP Verdict and Blind Verification call.";
    m3Titles.appendChild(m3T);
    m3Titles.appendChild(m3G);
    const m3Badge = document.createElement("span");
    m3Badge.className = "capstone-badge-pill";
    m3Head.appendChild(m3Titles);
    m3Head.appendChild(m3Badge);

    const m3Stage = document.createElement("div");
    m3Stage.className = "capstone-canvas-stage";
    const m3Canvas = document.createElement("canvas");
    m3Canvas.className = "capstone-canvas";
    m3Stage.appendChild(m3Canvas);

    const m3Controls = document.createElement("div");
    m3Controls.className = "lab-controls";

    const vLbl = document.createElement("span");
    vLbl.className = "lab-control-label";
    vLbl.textContent = "1. Select Mechanistic Verdict:";
    const vRow = document.createElement("div");
    vRow.className = "lab-chip-row";
    const vBtns = [];
    [
      { label: "Outcome 1: Single Native Switch", val: "outcome1" },
      { label: "Outcome 2: Redundant Backup Ensemble", val: "outcome2" },
      { label: "Outcome 5: Broad Distributed Subspace", val: "outcome5" }
    ].forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lab-chip-btn" + (c.handsOn.m3Verdict === opt.val ? " is-active" : "");
      b.dataset.m3Verdict = opt.val;
      b.textContent = opt.label;
      b.addEventListener("click", () => {
        c.handsOn.m3Verdict = opt.val;
        vBtns.forEach((x) => x.classList.toggle("is-active", x.dataset.m3Verdict === opt.val));
        handlers.onSave();
        updateMission3();
      });
      vBtns.push(b);
      vRow.appendChild(b);
    });

    const bLbl = document.createElement("span");
    bLbl.className = "lab-control-label";
    bLbl.textContent = "2. Blind Two-Agent Verdict (AUROC = 0.94):";
    const bRow = document.createElement("div");
    bRow.className = "lab-chip-row";
    const bBtns = [];
    [
      { label: "Pass — Rule predicts unseen prompts", val: "pass" },
      { label: "Fail — Coin-flip correlation only", val: "fail" }
    ].forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lab-chip-btn" + (c.handsOn.m3Blind === opt.val ? " is-active" : "");
      b.dataset.m3Blind = opt.val;
      b.textContent = opt.label;
      b.addEventListener("click", () => {
        c.handsOn.m3Blind = opt.val;
        bBtns.forEach((x) => x.classList.toggle("is-active", x.dataset.m3Blind === opt.val));
        handlers.onSave();
        updateMission3();
      });
      bBtns.push(b);
      bRow.appendChild(b);
    });

    m3Controls.appendChild(vLbl);
    m3Controls.appendChild(vRow);
    m3Controls.appendChild(bLbl);
    m3Controls.appendChild(bRow);

    const m3Status = document.createElement("div");
    m3Status.className = "capstone-mission-status";

    function updateMission3() {
      const pass = c.handsOn.m3Verdict === "outcome2" && c.handsOn.m3Blind === "pass";
      m3Badge.textContent = pass ? "Passed ✓" : "In Progress";
      m3Badge.classList.toggle("is-pass", pass);
      m3Card.classList.toggle("is-pass", pass);
      m3Status.classList.toggle("is-pass", pass);
      m3Status.textContent = pass
        ? "Passed — Low single-unit recovery (7%) combined with high Top-10 recovery (76%) and high self-repair (68%) indicates Outcome 2 (Redundant Backup Ensemble), and AUROC 0.94 passes Blind Verification."
        : "Hint: Look at the gap between Top-1 (7%) and Top-10 (76%) plus high Backup Self-Repair (68%), and check whether AUROC 0.94 is above 0.90.";
      drawMission3Canvas(m3Canvas, c.handsOn.m3Verdict, c.handsOn.m3Blind);
      refreshSummaryAndReward();
    }

    m3Card.appendChild(m3Head);
    m3Card.appendChild(m3Stage);
    m3Card.appendChild(m3Controls);
    m3Card.appendChild(m3Status);
    missionsList.appendChild(m3Card);

    part2.appendChild(missionsList);
    mount.appendChild(part2);

    /* ================================================================= */
    /* PART 3: GUIDED SCIENTIFIC WRITING WORKSHOP                        */
    /* ================================================================= */
    const part3 = document.createElement("section");
    part3.className = "capstone-part";
    part3.id = "capstone-part-writing";

    const p3Head = document.createElement("div");
    p3Head.className = "capstone-part-head";
    const p3TitleWrap = document.createElement("div");
    const p3Ey = document.createElement("span");
    p3Ey.className = "eyebrow";
    p3Ey.textContent = "Part 3 of 3 · Guided Writing Workshop";
    const p3Title = document.createElement("h2");
    p3Title.className = "capstone-part-title";
    p3Title.textContent = "Write Your Own Mini Research Audit";
    const p3Sub = document.createElement("p");
    p3Sub.className = "capstone-part-sub";
    p3Sub.textContent = "Writing clearly in your own words locks in understanding. Complete all 3 short boxes (at least 20 words each) and check at least 4 items on the rigor rubric. Your draft saves automatically.";
    p3TitleWrap.appendChild(p3Ey);
    p3TitleWrap.appendChild(p3Title);
    p3TitleWrap.appendChild(p3Sub);

    part3Pill = document.createElement("span");
    part3Pill.className = "capstone-badge-pill";
    p3Head.appendChild(p3TitleWrap);
    p3Head.appendChild(part3Pill);
    part3.appendChild(p3Head);

    const writeStack = document.createElement("div");
    writeStack.className = "capstone-write-stack";

    // Prompt 1 with topic selector chips
    const w1Block = document.createElement("div");
    w1Block.className = "capstone-write-block";
    const w1Head = document.createElement("div");
    w1Head.className = "capstone-write-head";
    const w1Lbl = document.createElement("label");
    w1Lbl.className = "capstone-write-label";
    w1Lbl.htmlFor = "capstone-write-explain";
    w1Lbl.textContent = "1. Teach a Classmate (Plain-English Explanation)";
    const w1Count = document.createElement("span");
    w1Count.className = "capstone-word-count";
    w1Head.appendChild(w1Lbl);
    w1Head.appendChild(w1Count);

    const topicRow = document.createElement("div");
    topicRow.className = "lab-chip-row";
    const topicBtns = [];
    WRITING_TOPICS.forEach((topic) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lab-chip-btn" + (c.writingTopic === topic ? " is-active" : "");
      b.textContent = topic;
      b.addEventListener("click", () => {
        c.writingTopic = topic;
        topicBtns.forEach((x) => x.classList.toggle("is-active", x.textContent === topic));
        handlers.onSave();
      });
      topicBtns.push(b);
      topicRow.appendChild(b);
    });

    const w1Hint = document.createElement("p");
    w1Hint.className = "capstone-write-hint";
    w1Hint.textContent = "Pick one topic chip above and explain how it works in 3 to 5 clear sentences using an everyday analogy or small-number example.";
    const w1Area = document.createElement("textarea");
    w1Area.id = "capstone-write-explain";
    w1Area.className = "capstone-textarea";
    w1Area.placeholder = "Example: In SwiGLU models, each neuron multiplies a gate score by a signal score. Just like (-2) × (-3) = +6 in algebra...";
    w1Area.value = c.writing.explain;

    w1Block.appendChild(w1Head);
    w1Block.appendChild(topicRow);
    w1Block.appendChild(w1Hint);
    w1Block.appendChild(w1Area);
    writeStack.appendChild(w1Block);

    // Prompt 2: Mini-Experiment Design
    const w2Block = document.createElement("div");
    w2Block.className = "capstone-write-block";
    const w2Head = document.createElement("div");
    w2Head.className = "capstone-write-head";
    const w2Lbl = document.createElement("label");
    w2Lbl.className = "capstone-write-label";
    w2Lbl.htmlFor = "capstone-write-experiment";
    w2Lbl.textContent = "2. Design Your Own 30-Day Mini-Experiment";
    const w2Count = document.createElement("span");
    w2Count.className = "capstone-word-count";
    w2Head.appendChild(w2Lbl);
    w2Head.appendChild(w2Count);

    const w2Hint = document.createElement("p");
    w2Hint.className = "capstone-write-hint";
    w2Hint.textContent = "State one narrow question on an open model (such as Qwen3-8B or OLMo-3-7B), write one matched Clean vs. Neutral prompt pair and say what output change you will measure.";
    const w2Area = document.createElement("textarea");
    w2Area.id = "capstone-write-experiment";
    w2Area.className = "capstone-textarea";
    w2Area.placeholder = "Question: Which layers decide whether 9.11 or 9.9 is larger? Clean prompt vs. Neutral prompt...";
    w2Area.value = c.writing.experiment;

    w2Block.appendChild(w2Head);
    w2Block.appendChild(w2Hint);
    w2Block.appendChild(w2Area);
    writeStack.appendChild(w2Block);

    // Prompt 3: Safeguards & Null-Result Plan
    const w3Block = document.createElement("div");
    w3Block.className = "capstone-write-block";
    const w3Head = document.createElement("div");
    w3Head.className = "capstone-write-head";
    const w3Lbl = document.createElement("label");
    w3Lbl.className = "capstone-write-label";
    w3Lbl.htmlFor = "capstone-write-safeguards";
    w3Lbl.textContent = "3. Safeguards & Null-Result Commitment";
    const w3Count = document.createElement("span");
    w3Count.className = "capstone-word-count";
    w3Head.appendChild(w3Lbl);
    w3Head.appendChild(w3Count);

    const w3Hint = document.createElement("p");
    w3Hint.className = "capstone-write-hint";
    w3Hint.textContent = "Name one mistake that could fool your test (correlation illusion, off-manifold zeroing or backup self-repair), how you will guard against it (KL check, random controls, BF16 match) and how you will report a null result.";
    const w3Area = document.createElement("textarea");
    w3Area.id = "capstone-write-safeguards";
    w3Area.className = "capstone-textarea";
    w3Area.placeholder = "Risk: Zeroing activations could break RMSNorm scale. Safeguard: Use counterfactual resample swaps, 5 random control directions and a KL guard...";
    w3Area.value = c.writing.safeguards;

    w3Block.appendChild(w3Head);
    w3Block.appendChild(w3Hint);
    w3Block.appendChild(w3Area);
    writeStack.appendChild(w3Block);

    function updateWordCounts() {
      const pairs = [
        [w1Count, countWords(c.writing.explain)],
        [w2Count, countWords(c.writing.experiment)],
        [w3Count, countWords(c.writing.safeguards)]
      ];
      pairs.forEach(([el, n]) => {
        el.textContent = n >= 20 ? n + " words · Ready ✓" : n + " / 20 words";
        el.classList.toggle("is-ready", n >= 20);
      });
    }

    w1Area.addEventListener("input", () => {
      c.writing.explain = w1Area.value;
      handlers.onSave();
      updateWordCounts();
      refreshSummaryAndReward();
    });
    w2Area.addEventListener("input", () => {
      c.writing.experiment = w2Area.value;
      handlers.onSave();
      updateWordCounts();
      refreshSummaryAndReward();
    });
    w3Area.addEventListener("input", () => {
      c.writing.safeguards = w3Area.value;
      handlers.onSave();
      updateWordCounts();
      refreshSummaryAndReward();
    });

    // Self-Check Rigor Rubric
    const rubricBox = document.createElement("div");
    rubricBox.className = "capstone-rubric-box";
    const rTitle = document.createElement("span");
    rTitle.className = "capstone-write-label";
    rTitle.textContent = "Self-Check Scientific Rigor Rubric (check at least 4 as you review your draft)";
    const rGrid = document.createElement("div");
    rGrid.className = "capstone-rubric-grid";

    RUBRIC_ITEMS.forEach((item) => {
      const lbl = document.createElement("label");
      lbl.className = "capstone-rubric-item";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.dataset.rubric = item.id;
      cb.checked = Boolean(c.rubric[item.id]);
      cb.addEventListener("change", () => {
        c.rubric[item.id] = cb.checked;
        handlers.onSave();
        refreshSummaryAndReward();
      });
      const txt = document.createElement("span");
      txt.textContent = item.label;
      lbl.appendChild(cb);
      lbl.appendChild(txt);
      rGrid.appendChild(lbl);
    });

    rubricBox.appendChild(rTitle);
    rubricBox.appendChild(rGrid);

    // Export Bar
    const expBar = document.createElement("div");
    expBar.className = "capstone-export-bar";
    const expBtns = document.createElement("div");
    expBtns.className = "capstone-export-btns";
    const expStatus = document.createElement("span");
    expStatus.className = "capstone-export-status";
    expStatus.id = "capstone-export-status";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.id = "btn-capstone-copy";
    copyBtn.className = "btn-primary";
    copyBtn.textContent = "Copy Capstone Report (Markdown)";
    copyBtn.addEventListener("click", async () => {
      const md = buildMarkdownReport(progress, handlers.totalCards);
      try {
        await navigator.clipboard.writeText(md);
        expStatus.textContent = "Copied Markdown report to clipboard.";
        handlers.onToast("Capstone report copied");
      } catch (_) {
        expStatus.textContent = "Clipboard blocked — use Download .md Lab Notebook instead.";
      }
    });

    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.id = "btn-capstone-download";
    dlBtn.className = "btn-secondary";
    dlBtn.textContent = "Download .md Lab Notebook";
    dlBtn.addEventListener("click", () => {
      const md = buildMarkdownReport(progress, handlers.totalCards);
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "bits-for-brains-capstone-report.md";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      expStatus.textContent = "Downloaded bits-for-brains-capstone-report.md.";
      handlers.onToast("Lab notebook downloaded");
    });

    expBtns.appendChild(copyBtn);
    expBtns.appendChild(dlBtn);
    expBar.appendChild(expBtns);
    expBar.appendChild(expStatus);

    part3.appendChild(writeStack);
    part3.appendChild(rubricBox);
    part3.appendChild(expBar);
    mount.appendChild(part3);

    // Initial paints + ResizeObservers for crisp responsive canvases
    updateWordCounts();
    updateMission1();
    updateMission2();
    updateMission3();

    if (typeof ResizeObserver !== "undefined") {
      [
        [m1Stage, () => drawMission1Canvas(m1Canvas, c.handsOn.m1Filter, c.handsOn.m1Cutoff)],
        [m2Stage, () => drawMission2Canvas(m2Canvas, c.handsOn.m2Method, c.handsOn.m2Alpha)],
        [m3Stage, () => drawMission3Canvas(m3Canvas, c.handsOn.m3Verdict, c.handsOn.m3Blind)]
      ].forEach(([stageEl, drawFn]) => {
        const ro = new ResizeObserver(() => drawFn());
        ro.observe(stageEl);
        resizeObservers.push(ro);
      });
    }
  }

  window.B4BCapstone = {
    render,
    evaluateCapstone,
    buildMarkdownReport
  };
})();
