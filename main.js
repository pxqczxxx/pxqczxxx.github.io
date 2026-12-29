(() => {
  const root = document.documentElement;
  const themeBtn = document.getElementById("theme-toggle");
  const trailBtn = document.getElementById("trail-toggle");
  const snakeImg = document.getElementById("snake-img");
  const starsEl = document.getElementById("stars");
  const moonEl = document.getElementById("parallax-moon");
  const sceneryEl = document.getElementById("parallax-scenery");
  const canvas = document.getElementById("fx-canvas");
  const ctx = canvas.getContext("2d");

  const SNAKE_DARK = "https://raw.githubusercontent.com/pxqczxxx/pxqczxxx/output/github-snake-dark.svg";
  const SNAKE_LIGHT = "https://raw.githubusercontent.com/pxqczxxx/pxqczxxx/output/github-snake.svg";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TRAIL_MODES = ["sakura", "rainbow", "off"];
  const TRAIL_LABELS = { sakura: "樱色狐尾", rainbow: "幻彩狐尾", off: "关闭狐尾" };

  let theme = localStorage.getItem("px-theme") || "dark";
  let trailMode = localStorage.getItem("px-trail") || "sakura";
  if (!TRAIL_MODES.includes(trailMode)) trailMode = "sakura";

  function applyTheme(next) {
    theme = next === "light" ? "light" : "dark";
    root.setAttribute("data-theme", theme);
    themeBtn.textContent = theme === "dark" ? "浅色" : "夜色";
    snakeImg.src = theme === "dark" ? SNAKE_DARK : SNAKE_LIGHT;
    localStorage.setItem("px-theme", theme);
  }

  function applyTrailLabel() {
    trailBtn.textContent = TRAIL_LABELS[trailMode];
    localStorage.setItem("px-trail", trailMode);
  }

  themeBtn.addEventListener("click", () => {
    applyTheme(theme === "dark" ? "light" : "dark");
  });

  trailBtn.addEventListener("click", () => {
    const idx = TRAIL_MODES.indexOf(trailMode);
    trailMode = TRAIL_MODES[(idx + 1) % TRAIL_MODES.length];
    if (trailMode === "off") {
      particles.length = 0;
      tailAlpha = 0;
    }
    applyTrailLabel();
  });

  applyTheme(theme);
  applyTrailLabel();

  // Populate subtle twinkling twilight stars
  const starCount = 46;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < starCount; i++) {
    const s = document.createElement("span");
    s.className = "star";
    const size = 1 + Math.random() * 2.1;
    s.style.width = `${size.toFixed(1)}px`;
    s.style.height = `${size.toFixed(1)}px`;
    s.style.left = `${(Math.random() * 100).toFixed(2)}%`;
    s.style.top = `${(Math.random() * 62).toFixed(2)}%`;
    s.style.setProperty("--d", `${(3 + Math.random() * 4.5).toFixed(2)}s`);
    s.style.setProperty("--delay", `${(Math.random() * 4).toFixed(2)}s`);
    frag.appendChild(s);
  }
  starsEl.appendChild(frag);

  // Canvas sizing with crisp DPR scaling
  let w = 0;
  let h = 0;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  // Ambient falling cherry blossom petals across the whole viewport
  const ambientPetals = Array.from({ length: reducedMotion ? 0 : 18 }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    vx: -0.35 - Math.random() * 0.55,
    vy: 0.45 + Math.random() * 0.65,
    size: 4.5 + Math.random() * 5.5,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.03,
    sway: Math.random() * Math.PI * 2,
    alpha: 0.35 + Math.random() * 0.42,
    hue: Math.random() > 0.35 ? "#ffb3c1" : "#ff758f",
  }));

  // =========================================================================
  // 20,000-Strand Procedural Silky Fox Tail Sprite Baker (baked once per mode!)
  // Supersampled onto an offscreen canvas, then smoothly deformed along the
  // Verlet physics spine at 60 FPS with zero polygon cutouts or color seams.
  // =========================================================================
  const SPR_W = 1200;
  const SPR_H = 300;
  const SPR_CY = SPR_H * 0.5;
  const FUR_CACHE = new Map();

  function rngFactory(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function sampleStops(stops, t) {
    const clamped = Math.max(0, Math.min(1, t));
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      if (clamped >= a[0] && clamped <= b[0]) {
        const u = (clamped - a[0]) / Math.max(1e-6, b[0] - a[0]);
        // Cosine easing removes all perceived gradient bands/seams
        const e = 0.5 - 0.5 * Math.cos(u * Math.PI);
        return [
          lerp(a[1], b[1], e),
          lerp(a[2], b[2], e),
          lerp(a[3], b[3], e),
        ];
      }
    }
    const last = stops[stops.length - 1];
    return [last[1], last[2], last[3]];
  }

  function tailRadiusPx(u) {
    // Graceful silky plume: slim collar -> airy teardrop swell -> wispy tapered tip
    const base = 7;
    const body = 68 * Math.pow(Math.sin(Math.pow(Math.min(1, u), 0.78) * Math.PI), 0.85);
    const tipFade = 1 - smoothstep(0.76, 1.0, u) * 0.78;
    return base * (1 - u * 0.9) + body * tipFade;
  }

  function bakeFoxTailSprite(style, themeName) {
    const key = `${style}:${themeName}`;
    if (FUR_CACHE.has(key)) return FUR_CACHE.get(key);

    const off = document.createElement("canvas");
    off.width = SPR_W;
    off.height = SPR_H;
    const c = off.getContext("2d");
    const rand = rngFactory(style === "rainbow" ? 90210 : 42077);
    const isDark = themeName === "dark";

    // Ultra-smooth continuous RGB stops along tail length (ZERO abrupt seams!)
    const sakuraMid = isDark
      ? [
          [0.0, 146, 46, 76],
          [0.2, 212, 86, 118],
          [0.42, 245, 144, 170],
          [0.64, 255, 206, 218],
          [0.82, 255, 238, 244],
          [1.0, 255, 252, 254],
        ]
      : [
          [0.0, 168, 62, 92],
          [0.22, 224, 96, 126],
          [0.45, 248, 152, 176],
          [0.68, 255, 208, 220],
          [0.84, 255, 238, 244],
          [1.0, 255, 252, 254],
        ];

    const rainbowMid = isDark
      ? [
          [0.0, 158, 62, 108],
          [0.2, 226, 106, 158],
          [0.4, 200, 134, 232],
          [0.58, 148, 176, 248],
          [0.74, 188, 224, 252],
          [0.88, 240, 244, 255],
          [1.0, 255, 254, 255],
        ]
      : [
          [0.0, 172, 68, 112],
          [0.22, 224, 98, 152],
          [0.44, 178, 114, 218],
          [0.62, 124, 156, 234],
          [0.78, 192, 222, 248],
          [0.9, 242, 244, 254],
          [1.0, 255, 254, 255],
        ];

    const stops = style === "rainbow" ? rainbowMid : sakuraMid;

    // 1. Subtle velvety ambient under-volume so zero empty background leaks through center spine
    const volLen = 140;
    for (let i = 0; i < volLen; i++) {
      const u = i / (volLen - 1);
      const x = 18 + u * (SPR_W - 110);
      const r = tailRadiusPx(u) * 0.72;
      const [cr, cg, cb] = sampleStops(stops, u);
      const g = c.createRadialGradient(x, SPR_CY, r * 0.05, x, SPR_CY, r);
      g.addColorStop(0, `rgba(${Math.round(cr * 0.72)}, ${Math.round(cg * 0.62)}, ${Math.round(cb * 0.72)}, 0.16)`);
      g.addColorStop(1, `rgba(${Math.round(cr * 0.72)}, ${Math.round(cg * 0.62)}, ${Math.round(cb * 0.72)}, 0)`);
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, SPR_CY, r, 0, Math.PI * 2);
      c.fill();
    }

    // 2. Render 20,000 real individual silky Bezier hairs across 4 back-to-front depth passes!
    // Pass: [count, minWidth, maxWidth, minLen, maxLen, alphaScale, lightBias, spreadMul]
    const passes = [
      { count: 5000, w0: 1.15, w1: 2.05, l0: 38, l1: 72, a0: 0.11, a1: 0.22, tone: -0.26, spread: 0.92 }, // deep soft undercoat
      { count: 8000, w0: 0.62, w1: 1.18, l0: 46, l1: 92, a0: 0.18, a1: 0.34, tone: 0.0,   spread: 0.98 }, // silky mid-coat fur
      { count: 5000, w0: 0.40, w1: 0.80, l0: 54, l1: 108, a0: 0.22, a1: 0.46, tone: 0.24,  spread: 0.94 }, // moonlit silky upper sheen
      { count: 2000, w0: 0.28, w1: 0.56, l0: 66, l1: 132, a0: 0.26, a1: 0.54, tone: 0.36,  spread: 1.24 }, // backlit gossamer flyaways
    ];

    c.lineCap = "round";

    for (const p of passes) {
      for (let i = 0; i < p.count; i++) {
        // Skew distribution slightly toward fuller plush mid-to-tip body
        const rawU = rand();
        const u = Math.pow(rawU, 0.92) * 0.94;
        const rad = tailRadiusPx(u);
        const startX = 16 + u * (SPR_W - 125);

        // Signed radial position across cross-section (-1 = upper lit rim, +1 = lower shaded underside)
        const vNorm = (rand() + rand() - 1) * p.spread;
        const startY = SPR_CY + vNorm * rad * 0.58;

        // Hairs sweep gracefully backward (to +x), curving outward slightly then hugging the flow back in
        const hairLen = lerp(p.l0, p.l1, rand()) * (0.58 + 0.55 * Math.sin(Math.min(1, u) * Math.PI * 0.92));
        const endU = Math.min(1, u + hairLen / (SPR_W - 110));
        const endRad = tailRadiusPx(endU);

        // Flyaways fan slightly further outside the envelope for soft backlit fur silhouette
        const outBoost = p.spread > 1.1 ? (1.06 + rand() * 0.34) : (0.72 + rand() * 0.46);
        const endY = SPR_CY + Math.sign(vNorm || (rand() > 0.5 ? 1 : -1)) * Math.min(SPR_H * 0.47, Math.abs(vNorm) * endRad * outBoost + (rand() - 0.5) * 6);
        const endX = startX + hairLen;

        // Silky S-curve control points
        const c1x = startX + hairLen * 0.38;
        const c1y = lerp(startY, endY, 0.62) + (rand() - 0.5) * 7;
        const c2x = startX + hairLen * 0.72;
        const c2y = endY + (rand() - 0.5) * 5;

        // Continuous color + natural anisotropic lighting (upper rim lit, underside shadowed)
        // Slight per-hair offset breaks up any artificial flatness
        const colorU = Math.min(1, Math.max(0, u + (endU - u) * 0.45 + (rand() - 0.5) * 0.05));
        const [br, bg, bb] = sampleStops(stops, colorU);

        // Upper-side moonlight rim & soft curved glossy hair sheen across u=0.22..0.68
        const topLight = -vNorm * 0.16;
        const silkSheen = Math.exp(-Math.pow((u - 0.48) / 0.2, 2)) * Math.exp(-Math.pow((vNorm + 0.25) / 0.55, 2)) * 0.28;
        const microJitter = (rand() - 0.5) * 0.12;
        const lumMod = Math.max(-0.34, Math.min(0.45, p.tone + topLight + silkSheen + microJitter));

        const r = lumMod >= 0 ? lerp(br, 255, lumMod) : br * (1 + lumMod * 0.85);
        const g = lumMod >= 0 ? lerp(bg, 250, lumMod) : bg * (1 + lumMod * 0.92);
        const b = lumMod >= 0 ? lerp(bb, 253, lumMod) : bb * (1 + lumMod * 0.78);

        const tipAlphaBoost = smoothstep(0.65, 0.95, colorU) * 0.16;
        const baseA = lerp(p.a0, p.a1, rand()) + tipAlphaBoost;
        const rootFade = smoothstep(0.0, 0.035, u) * 0.5 + 0.5;
        const aEnd = Math.max(0.02, Math.min(0.85, baseA * rootFade));

        // Per-strand linear fade makes every hair taper invisibly into gossamer mist
        const hg = c.createLinearGradient(startX, startY, endX, endY);
        const rgb = `${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}`;
        hg.addColorStop(0, `rgba(${rgb}, ${(aEnd * 0.18).toFixed(3)})`);
        hg.addColorStop(0.28, `rgba(${rgb}, ${aEnd.toFixed(3)})`);
        hg.addColorStop(0.72, `rgba(${rgb}, ${(aEnd * 0.88).toFixed(3)})`);
        hg.addColorStop(1, `rgba(${rgb}, 0)`);

        c.strokeStyle = hg;
        c.lineWidth = lerp(p.w0, p.w1, rand());
        c.beginPath();
        c.moveTo(startX, startY);
        c.bezierCurveTo(c1x, c1y, c2x, c2y, endX, endY);
        c.stroke();
      }
    }

    // 3. Soft silky tip feathering (no hard right canvas cut)
    c.globalCompositeOperation = "destination-in";
    const mask = c.createLinearGradient(0, 0, SPR_W, 0);
    mask.addColorStop(0, "rgba(0,0,0,0.0)");
    mask.addColorStop(0.03, "rgba(0,0,0,0.85)");
    mask.addColorStop(0.08, "rgba(0,0,0,1.0)");
    mask.addColorStop(0.92, "rgba(0,0,0,1.0)");
    mask.addColorStop(1.0, "rgba(0,0,0,0.0)");
    c.fillStyle = mask;
    c.fillRect(0, 0, SPR_W, SPR_H);
    c.globalCompositeOperation = "source-over";

    FUR_CACHE.set(key, off);
    return off;
  }

  // =========================================================================
  // Light, Airy Verlet Physics Spine (drapes softly on hover, zero bounce!)
  // =========================================================================
  const TAIL_NODES = 34;
  const SEG_LEN = 8.4; // ~277px graceful flowing length
  const CONSTRAINT_ITERS = 10;
  const nodes = [];
  let tailReady = false;
  let tailActive = false;
  let tailAlpha = 0;
  let pointerX = -999;
  let pointerY = -999;
  let lastPointerX = -999;
  let lastPointerY = -999;
  let lastMoveTime = 0;
  let hueClock = 340;
  let simTime = 0;

  function initTail(x, y) {
    nodes.length = 0;
    for (let i = 0; i < TAIL_NODES; i++) {
      nodes.push({ x, y: y + i * 2.4, ox: x, oy: y + i * 2.4 });
    }
    tailReady = true;
  }

  function stepTail(chain, segLen, anchorX, anchorY, gravity, drag, breezeAmp, dt) {
    chain[0].x = anchorX;
    chain[0].y = anchorY;
    chain[0].ox = anchorX;
    chain[0].oy = anchorY;

    const len = chain.length;
    for (let i = 1; i < len; i++) {
      const n = chain[i];
      const vx = Math.max(-18, Math.min(18, (n.x - n.ox) * drag));
      const vy = Math.max(-18, Math.min(18, (n.y - n.oy) * drag));
      n.ox = n.x;
      n.oy = n.y;

      const t = i / (len - 1);
      const breeze =
        Math.sin(simTime * 2.0 + i * 0.25) * breezeAmp * (0.28 + t * 0.92) +
        Math.sin(simTime * 3.9 + i * 0.46) * breezeAmp * 0.3 * t;
      const liftRipple = Math.cos(simTime * 1.6 + i * 0.32) * breezeAmp * 0.14 * t;

      n.x += vx + breeze * dt;
      n.y += vy + (gravity + liftRipple) * dt;
    }

    for (let iter = 0; iter < CONSTRAINT_ITERS; iter++) {
      chain[0].x = anchorX;
      chain[0].y = anchorY;
      for (let i = 1; i < len; i++) {
        const a = chain[i - 1];
        const b = chain[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - segLen) / dist;
        if (i === 1) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.5;
          a.y += dy * diff * 0.5;
          b.x -= dx * diff * 0.5;
          b.y -= dy * diff * 0.5;
        }
      }
    }
  }

  /**
   * Deform the supersampled 20,000-hair sprite seamlessly across the curved Verlet spine
   * using 64 overlapping affine slices (zero seam gaps, 60 FPS!).
   */
  function drawDeformedFurTail(chain, alpha, style) {
    const sprite = bakeFoxTailSprite(style, theme);
    const SLICES = 64;
    const dstHalfH = 42; // slender airy height where all 20,000 gossamer hairs sing clearly!
    const len = chain.length;

    // Resample spline smoothly at SLICES+1 uniform positions
    const pts = [];
    for (let s = 0; s <= SLICES; s++) {
      const f = (s / SLICES) * (len - 1);
      const i0 = Math.floor(f);
      const i1 = Math.min(len - 1, i0 + 1);
      const frac = f - i0;
      pts.push({
        x: lerp(chain[i0].x, chain[i1].x, frac),
        y: lerp(chain[i0].y, chain[i1].y, frac),
      });
    }

    const srcSliceW = SPR_W / SLICES;
    const padSrc = 2.6; // subtle overlap hides curve wedge gaps completely

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    for (let s = 0; s < SLICES; s++) {
      const a = pts[s];
      const b = pts[s + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const segD = Math.hypot(dx, dy) || 0.01;
      const ang = Math.atan2(dy, dx);

      const sx = Math.max(0, s * srcSliceW - padSrc * 0.5);
      const sw = Math.min(SPR_W - sx, srcSliceW + padSrc);
      const dstPad = (padSrc * 0.5 / srcSliceW) * segD;

      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(ang);
      ctx.drawImage(sprite, sx, 0, sw, SPR_H, -dstPad, -dstHalfH, segD + dstPad * 2, dstHalfH * 2);
      ctx.restore();
    }

    ctx.restore();
  }

  // Soft sakura petals & tiny fox-fire motes drifting off the fluffy tail tip
  const particles = [];
  const ripples = [];
  let targetPx = 0;
  let targetPy = 0;
  let curPx = 0;
  let curPy = 0;

  function spawnParticle(x, y, vx, vy, burst = false) {
    const isRainbow = trailMode === "rainbow";
    const kind = burst || Math.random() < 0.48 ? "petal" : "spark";
    const hue = isRainbow
      ? (hueClock - Math.random() * 110 + 360) % 360
      : 344 + (Math.random() - 0.5) * 24;
    const speed = burst ? 1.4 + Math.random() * 2.8 : 0.28 + Math.random() * 0.72;
    const angle = burst ? Math.random() * Math.PI * 2 : Math.atan2(vy, vx) + Math.PI + (Math.random() - 0.5) * 1.4;

    particles.push({
      kind,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed + (burst ? -0.4 : 0.12),
      size: kind === "petal" ? 3.8 + Math.random() * 4.6 : 1.8 + Math.random() * 2.8,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.1,
      life: 1,
      decay: burst ? 0.011 + Math.random() * 0.01 : 0.0085 + Math.random() * 0.0085,
      color: isRainbow
        ? `hsl(${hue.toFixed(0)}, 92%, ${theme === "dark" ? 82 : 64}%)`
        : Math.random() > 0.35
          ? (theme === "dark" ? "#fff0f4" : "#ff6b8b")
          : (theme === "dark" ? "#ffb3c6" : "#e84a5f"),
    });
  }

  function handleMove(x, y) {
    pointerX = x;
    pointerY = y;
    tailActive = true;
    lastMoveTime = performance.now();
    targetPx = (x / Math.max(1, w) - 0.5) * 2;
    targetPy = (y / Math.max(1, h) - 0.5) * 2;

    if (reducedMotion || trailMode === "off") return;
    if (!tailReady) initTail(x, y);

    const dx = lastPointerX < 0 ? 0 : x - lastPointerX;
    const dy = lastPointerY < 0 ? 0 : y - lastPointerY;
    const dist = Math.hypot(dx, dy);
    hueClock = (hueClock + Math.max(1.2, dist * 0.22)) % 360;

    if (dist > 10 && Math.random() < 0.58) {
      const tip = nodes[nodes.length - 1];
      spawnParticle(tip ? tip.x : x, tip ? tip.y : y, dx, dy, false);
    }

    lastPointerX = x;
    lastPointerY = y;
  }

  window.addEventListener("pointermove", (e) => handleMove(e.clientX, e.clientY), { passive: true });
  window.addEventListener("pointerdown", (e) => {
    if (reducedMotion || trailMode === "off") return;
    if (!tailReady) initTail(e.clientX, e.clientY);
    tailActive = true;
    pointerX = e.clientX;
    pointerY = e.clientY;
    lastMoveTime = performance.now();

    const gustDir = Math.random() > 0.5 ? 1 : -1;
    for (let i = 4; i < nodes.length; i++) {
      const f = i / nodes.length;
      nodes[i].ox -= gustDir * 5.2 * f;
      nodes[i].oy += 2.2 * f;
    }

    ripples.push({
      x: e.clientX,
      y: e.clientY,
      r: 4,
      life: 1,
      color: trailMode === "rainbow"
        ? `hsl(${hueClock.toFixed(0)}, 92%, ${theme === "dark" ? 80 : 60}%)`
        : theme === "dark" ? "#ffc2d1" : "#e84a5f",
    });
    for (let i = 0; i < 12; i++) {
      spawnParticle(e.clientX, e.clientY, 0, 0, true);
    }
  }, { passive: true });

  window.addEventListener("pointerleave", () => {
    tailActive = false;
    lastPointerX = -999;
    lastPointerY = -999;
  });

  function drawPetal(x, y, size, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.bezierCurveTo(size * 0.9, -size * 0.6, size * 0.9, size * 0.55, 0, size * 0.95);
    ctx.bezierCurveTo(-size * 0.9, size * 0.55, -size * 0.9, -size * 0.6, 0, -size);
    ctx.fill();
    ctx.restore();
  }

  function drawSparkle(x, y, size, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? size * 1.45 : size * 0.42;
      const a = (i * Math.PI) / 4;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Pre-warm the active 20,000-hair sprite right after first paint
  if (!reducedMotion && trailMode !== "off") {
    requestAnimationFrame(() => bakeFoxTailSprite(trailMode, theme));
  }

  let lastFrame = performance.now();
  function tick(now) {
    const dt = Math.min(2.0, Math.max(0.4, (now - lastFrame) / 16.67));
    lastFrame = now;
    simTime += 0.01667 * dt;

    ctx.clearRect(0, 0, w, h);

    if (!reducedMotion) {
      curPx += (targetPx - curPx) * 0.05;
      curPy += (targetPy - curPy) * 0.05;
      moonEl.style.transform = `translate(${(-curPx * 18).toFixed(1)}px, ${(-curPy * 12).toFixed(1)}px)`;
      sceneryEl.style.transform = `translate(${(-curPx * 9).toFixed(1)}px, ${(-curPy * 4).toFixed(1)}px)`;
    }

    // 1. Ambient drifting sakura petals
    for (const p of ambientPetals) {
      p.sway += 0.018 * dt;
      p.x += (p.vx + Math.sin(p.sway) * 0.42) * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.y > h + 20 || p.x < -30) {
        p.x = Math.random() * (w + 160);
        p.y = -20;
      }
      drawPetal(
        p.x,
        p.y,
        p.size,
        p.rot,
        theme === "dark" ? p.hue : "#e85d75",
        p.alpha * (theme === "dark" ? 0.72 : 0.48)
      );
    }

    // 2. 20,000-strand silky fox tail deformed smoothly along Verlet physics spine
    if (!reducedMotion && trailMode !== "off" && tailReady) {
      const targetAlpha = tailActive ? 1 : 0;
      tailAlpha += (targetAlpha - tailAlpha) * (tailActive ? 0.24 : 0.032);

      if (tailAlpha > 0.01) {
        const idleMs = now - lastMoveTime;
        const hovering = idleMs > 220;
        const grav = hovering ? 0.36 : 0.14;
        const drag = hovering ? 0.85 : 0.9;
        const breeze = hovering ? 0.18 : 0.12;

        stepTail(nodes, SEG_LEN, pointerX, pointerY, grav, drag, breeze, dt);

        if (tailActive && Math.random() < (hovering ? 0.065 : 0.1)) {
          const tip = nodes[nodes.length - 1];
          if (tip) spawnParticle(tip.x, tip.y, 0, 1, false);
        }

        if (trailMode === "rainbow") {
          hueClock = (hueClock + 0.38 * dt) % 360;
        }

        drawDeformedFurTail(nodes, tailAlpha, trailMode);
      }
    }

    // 3. Click ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += 2.5 * dt;
      rp.life -= 0.024 * dt;
      if (rp.life <= 0) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = rp.life * 0.65;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 1.8 * rp.life;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Lingering petals & tiny fox-fire sparkles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === "petal" ? 0.018 : -0.004) * dt;
      p.vx *= Math.pow(0.985, dt);
      p.rot += p.vrot * dt;
      p.life -= p.decay * dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      if (p.kind === "petal") {
        drawPetal(p.x, p.y, p.size * (0.65 + p.life * 0.45), p.rot, p.color, p.life * 0.88);
      } else {
        drawSparkle(p.x, p.y, p.size * p.life, p.rot, p.color, p.life);
      }
    }

    // Soft glowing pearl attach glow right at the cursor
    if (pointerX > 0 && tailActive && !reducedMotion && trailMode !== "off") {
      const g = ctx.createRadialGradient(pointerX, pointerY, 0, pointerX, pointerY, 12);
      if (trailMode === "rainbow") {
        g.addColorStop(0, `hsla(${hueClock.toFixed(0)}, 100%, 88%, 0.54)`);
      } else {
        g.addColorStop(0, theme === "dark" ? "rgba(255, 224, 234, 0.48)" : "rgba(232, 74, 95, 0.3)");
      }
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
