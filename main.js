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
  // Airy Kitsune Fox Tail Physics (light, silky, slender fur brush!)
  // =========================================================================
  const TAIL_NODES = 34;
  const SEG_LEN = 8.4; // ~277px sleek, feather-light fox tail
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

  // Deterministic fur-lock anatomy table (zero frame flicker; tufts wave smoothly in wind!)
  const furLocks = [];
  function seeded(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }
  for (let i = 1; i < TAIL_NODES - 1; i++) {
    const t = i / (TAIL_NODES - 1);
    // Dense layered fur tufts: under-layer (shadow), mid-layer (body), upper-layer (lit rim)
    const count = t > 0.2 ? 4 : 3;
    for (let k = 0; k < count; k++) {
      const r1 = seeded(i * 19 + k * 7 + 1);
      const r2 = seeded(i * 31 + k * 13 + 2);
      const r3 = seeded(i * 43 + k * 17 + 3);
      const side = k % 2 === 0 ? 1 : -1;
      // Offset across the tail cross-section (-1 = shadow underside, +1 = moonlit top)
      const band = (k < 2 ? 0.55 : 0.16) * side * (0.7 + r1 * 0.45);
      furLocks.push({
        idx: i,
        t,
        side,
        band,
        flare: 0.14 + r2 * 0.2, // silky sleek tuft flare even during tight curls!
        lenMul: 0.78 + r3 * 0.58,
        widthMul: 0.75 + r1 * 0.5,
        curl: (r2 - 0.35) * 0.32,
        phase: i * 0.42 + k * 1.15,
        shade: r3, // deterministic tone variation for real strand depth
        isGuard: k >= 2, // fine glistening guard hairs on top layer
      });
    }
  }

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
      // Feather-light buoyant sway — stronger & airier toward the fluffy white tip
      const breeze =
        Math.sin(simTime * 2.15 + i * 0.26) * breezeAmp * (0.28 + t * 0.92) +
        Math.sin(simTime * 4.2 + i * 0.48) * breezeAmp * 0.32 * t;
      const liftRipple = Math.cos(simTime * 1.65 + i * 0.33) * breezeAmp * 0.14 * t;

      n.x += vx + breeze * dt;
      n.y += vy + (gravity + liftRipple) * dt;
    }

    // Symmetric relaxation keeps movement silky and prevents pendulum whip overshoot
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
   * Slender, airy kitsune tail silhouette: narrow at base, gently plush around 56%,
   * tapering smoothly into a fine fluffy snow-white brush tip.
   */
  function tailHalfWidth(t) {
    // Sleek root -> plush sculpted mid-tail (~11px core, ~16px with flared fur locks) -> crisp brush tip
    const base = 2.0;
    const swell = Math.pow(Math.sin(Math.pow(t, 0.82) * Math.PI), 0.72);
    const tipTaper = 1 - Math.pow(t, 3.0) * 0.78;
    return base * (1 - t) + 11.2 * swell * tipTaper;
  }

  /**
   * 3-tone painterly fur palette:
   *  tone = "shadow" (underside depth), "mid" (main plush fur), "lit" (rim light & guard hairs)
   * Interlocking jagged white-tip boundary at t ~ 0.62..0.74 (seeded per lock, NOT a flat fade!).
   */
  function lockFurColor(t, style, tone, seedVal, alpha) {
    const isDark = theme === "dark";
    const isWhiteTip = t > 0.6 + (seedVal - 0.5) * 0.14;

    if (isWhiteTip) {
      if (tone === "shadow") {
        return isDark
          ? `rgba(214, 198, 212, ${alpha.toFixed(3)})`
          : `rgba(218, 198, 208, ${alpha.toFixed(3)})`;
      }
      if (tone === "lit") {
        return `rgba(255, 255, 255, ${Math.min(1, alpha * 1.05).toFixed(3)})`;
      }
      return isDark
        ? `rgba(252, 242, 247, ${alpha.toFixed(3)})`
        : `rgba(255, 248, 250, ${alpha.toFixed(3)})`;
    }

    if (style === "rainbow") {
      // Dreamy aurora kitsune: coral-rose -> orchid -> lavender -> sky cyan -> interlocking white tip
      const stops = [346, 314, 266, 214];
      const seg = Math.min(stops.length - 1.001, (t / 0.68) * (stops.length - 1));
      const lo = Math.floor(Math.max(0, seg));
      const hi = Math.min(stops.length - 1, lo + 1);
      const f = seg - lo;
      let dh = stops[hi] - stops[lo];
      if (dh > 180) dh -= 360;
      if (dh < -180) dh += 360;
      const hVal = (stops[lo] + dh * f + 360) % 360;
      const sat = tone === "shadow" ? 58 : tone === "lit" ? 80 : 76;
      const lum = isDark
        ? (tone === "shadow" ? 38 : tone === "lit" ? 88 : 66)
        : (tone === "shadow" ? 46 : tone === "lit" ? 84 : 64);
      return `hsla(${hVal.toFixed(0)}, ${sat}%, ${(lum + (seedVal - 0.5) * 6).toFixed(0)}%, ${alpha.toFixed(3)})`;
    }

    // Classic Sakura Kitsune: warm deep berry shadow, plush coral-sakura body, pearlescent blush rim
    const warm = Math.round((seedVal - 0.5) * 16);
    if (tone === "shadow") {
      return isDark
        ? `rgba(${152 + warm}, ${52 + Math.round(t * 28)}, ${78 + Math.round(t * 32)}, ${alpha.toFixed(3)})`
        : `rgba(${176 + warm}, ${76 + Math.round(t * 26)}, ${102 + Math.round(t * 28)}, ${alpha.toFixed(3)})`;
    }
    if (tone === "lit") {
      return isDark
        ? `rgba(255, ${204 + Math.round(t * 36)}, ${218 + Math.round(t * 28)}, ${alpha.toFixed(3)})`
        : `rgba(255, ${224 + Math.round(t * 24)}, ${234 + Math.round(t * 16)}, ${alpha.toFixed(3)})`;
    }
    return isDark
      ? `rgba(${238 + warm}, ${106 + Math.round(t * 78)}, ${138 + Math.round(t * 62)}, ${alpha.toFixed(3)})`
      : `rgba(${232 + warm}, ${108 + Math.round(t * 74)}, ${138 + Math.round(t * 58)}, ${alpha.toFixed(3)})`;
  }

  /**
   * Draw one individual pointed curved fur tuft (real sculpted lock, zero blur!).
   */
  function drawFurLockPolygon(bx, by, tx, ty, nx, ny, length, halfW, flareSign, flareAmt, curlAmt, color) {
    // Direction bends smoothly backward along tail tangent and flares softly outward
    const ang = flareSign * flareAmt;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const dx = tx * ca - ty * sa;
    const dy = tx * sa + ty * ca;
    const px = -dy;
    const py = dx;

    const tipX = bx + dx * length + px * curlAmt * length * flareSign;
    const tipY = by + dy * length + py * curlAmt * length * flareSign;

    const c1x = bx + dx * length * 0.42 + px * halfW;
    const c1y = by + dy * length * 0.42 + py * halfW;
    const c2x = bx + dx * length * 0.42 - px * halfW;
    const c2y = by + dy * length * 0.42 - py * halfW;

    ctx.beginPath();
    ctx.moveTo(bx + px * halfW * 0.85, by + py * halfW * 0.85);
    ctx.quadraticCurveTo(c1x, c1y, tipX, tipY);
    ctx.quadraticCurveTo(c2x, c2y, bx - px * halfW * 0.85, by - py * halfW * 0.85);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawFoxTail(chain, alpha, style) {
    const len = chain.length;
    if (len < 3) return;

    const spine = [];
    for (let i = 0; i < len; i++) {
      const prev = chain[Math.max(0, i - 1)];
      const next = chain[Math.min(len - 1, i + 1)];
      let tx = next.x - prev.x;
      let ty = next.y - prev.y;
      const d = Math.hypot(tx, ty) || 1;
      tx /= d;
      ty /= d;
      const nx = -ty;
      const ny = tx;
      const t = i / (len - 1);
      const hw = Math.max(1.0, tailHalfWidth(t));
      spine.push({ x: chain[i].x, y: chain[i].y, tx, ty, nx, ny, t, hw });
    }

    // Light comes gently from upper-left/moon; compute dot against world "up" (-0.25, -1)
    const lx = -0.25;
    const ly = -0.97;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Layer 1: Soft dark plush undercoat along inner core (gives 3D thickness beneath fur locks)
    for (let i = 1; i < len - 1; i++) {
      const s = spine[i];
      const uLen = 10 + s.hw * 1.4;
      drawFurLockPolygon(
        s.x - s.tx * 3,
        s.y - s.ty * 3,
        s.tx,
        s.ty,
        s.nx,
        s.ny,
        uLen,
        s.hw * 0.86,
        1,
        0,
        0,
        lockFurColor(s.t, style, "shadow", 0.5, 0.92)
      );
    }

    // Layer 2: Shadow-side flared outer fur locks (drawn first so lit tufts overlap naturally!)
    for (const lk of furLocks) {
      const s = spine[lk.idx];
      if (!s) continue;
      // Check whether this normal side faces away from the top moonlight
      const sideDot = (s.nx * lk.side) * lx + (s.ny * lk.side) * ly;
      if (sideDot >= 0) continue;

      const ruffle = Math.sin(simTime * 3.1 - lk.phase) * 0.055;
      const bx = s.x + s.nx * lk.band * s.hw * 0.58;
      const by = s.y + s.ny * lk.band * s.hw * 0.58;
      const lockLen = (9.5 + s.hw * 1.38) * lk.lenMul * (1 - s.t * 0.14);
      const lockW = (2.3 + s.hw * 0.3) * lk.widthMul;
      drawFurLockPolygon(
        bx,
        by,
        s.tx,
        s.ty,
        s.nx,
        s.ny,
        lockLen,
        lockW,
        lk.side,
        lk.flare + ruffle,
        lk.curl,
        lockFurColor(lk.t, style, "shadow", lk.shade, 0.95)
      );
    }

    // Layer 3: Plush midtone overlapping fur locks across the whole tail body
    for (const lk of furLocks) {
      const s = spine[lk.idx];
      if (!s) continue;
      const ruffle = Math.sin(simTime * 3.1 - lk.phase) * 0.055;
      const bx = s.x + s.nx * lk.band * s.hw * 0.44;
      const by = s.y + s.ny * lk.band * s.hw * 0.44;
      const lockLen = (10 + s.hw * 1.48) * lk.lenMul * (1 - s.t * 0.12);
      const lockW = (2.4 + s.hw * 0.3) * lk.widthMul;
      drawFurLockPolygon(
        bx,
        by,
        s.tx,
        s.ty,
        s.nx,
        s.ny,
        lockLen,
        lockW,
        lk.side,
        lk.flare * 0.85 + ruffle,
        lk.curl * 0.85,
        lockFurColor(lk.t, style, "mid", lk.shade, 0.96)
      );
    }

    // Layer 4: Sunlit / moonlit top-side fur locks catching bright cream & blush highlight!
    for (const lk of furLocks) {
      const s = spine[lk.idx];
      if (!s) continue;
      const sideDot = (s.nx * lk.side) * lx + (s.ny * lk.side) * ly;
      if (sideDot < -0.1) continue;

      const ruffle = Math.sin(simTime * 3.1 - lk.phase) * 0.06;
      const bx = s.x + s.nx * lk.band * s.hw * 0.36;
      const by = s.y + s.ny * lk.band * s.hw * 0.36;
      const lockLen = (9 + s.hw * 1.32) * lk.lenMul * (1 - s.t * 0.1);
      const lockW = (1.9 + s.hw * 0.24) * lk.widthMul;
      drawFurLockPolygon(
        bx,
        by,
        s.tx,
        s.ty,
        s.nx,
        s.ny,
        lockLen,
        lockW,
        lk.side,
        lk.flare * 0.72 + ruffle,
        lk.curl * 0.75,
        lockFurColor(lk.t, style, "lit", lk.shade, 0.92)
      );
    }

    // Layer 5: Sculpted fluffy snow-white brush tip locks fanning naturally off the end
    const last = spine[len - 1];
    const tipFans = [
      { ang: -0.22, l: 17, w: 3.6, tone: "shadow" },
      { ang: 0.22, l: 17, w: 3.6, tone: "shadow" },
      { ang: -0.11, l: 21, w: 4.0, tone: "mid" },
      { ang: 0.11, l: 21, w: 4.0, tone: "mid" },
      { ang: 0, l: 25, w: 4.2, tone: "lit" },
    ];
    for (const tf of tipFans) {
      drawFurLockPolygon(
        last.x - last.tx * 5,
        last.y - last.ty * 5,
        last.tx,
        last.ty,
        last.nx,
        last.ny,
        tf.l,
        tf.w,
        1,
        tf.ang + Math.sin(simTime * 2.8 + tf.ang * 4) * 0.04,
        0,
        lockFurColor(0.95, style, tf.tone, 0.5, 0.98)
      );
    }

    // Layer 6: Crisp individual silky guard hairs gleaming along the outer fluff (0.8px)
    ctx.lineCap = "round";
    for (let i = 0; i < furLocks.length; i += 2) {
      const lk = furLocks[i];
      const s = spine[lk.idx];
      if (!s) continue;
      const sideDot = (s.nx * lk.side) * lx + (s.ny * lk.side) * ly;
      const tone = sideDot >= 0 ? "lit" : "shadow";
      const ruffle = Math.sin(simTime * 3.1 - lk.phase) * 0.055;
      const ang = lk.side * (lk.flare * 0.92 + ruffle);
      const dx = s.tx * Math.cos(ang) - s.ty * Math.sin(ang);
      const dy = s.tx * Math.sin(ang) + s.ty * Math.cos(ang);
      const bx = s.x + s.nx * lk.band * s.hw * 0.42;
      const by = s.y + s.ny * lk.band * s.hw * 0.42;
      const hLen = (13 + s.hw * 1.65) * lk.lenMul;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(
        bx + dx * hLen * 0.5 + s.nx * lk.side * 2.2,
        by + dy * hLen * 0.5 + s.ny * lk.side * 2.2,
        bx + dx * hLen,
        by + dy * hLen
      );
      ctx.strokeStyle = lockFurColor(lk.t, style, tone, lk.shade, tone === "lit" ? 0.72 : 0.45);
      ctx.lineWidth = tone === "lit" ? 0.85 : 0.75;
      ctx.stroke();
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
    const kind = burst || Math.random() < 0.45 ? "petal" : "spark";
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
        ? `hsl(${hue.toFixed(0)}, 95%, ${theme === "dark" ? 78 : 58}%)`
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

    if (dist > 10 && Math.random() < 0.6) {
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

    // Soft playful flick makes the fluffy fox tail swish gently on click!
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
        ? `hsl(${hueClock.toFixed(0)}, 95%, ${theme === "dark" ? 76 : 58}%)`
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

    // 2. Fluffy airy fox tail (drapes softly downward on hover & sways lightly)
    if (!reducedMotion && trailMode !== "off" && tailReady) {
      const targetAlpha = tailActive ? 1 : 0;
      tailAlpha += (targetAlpha - tailAlpha) * (tailActive ? 0.26 : 0.032);

      if (tailAlpha > 0.01) {
        const idleMs = now - lastMoveTime;
        const hovering = idleMs > 220;
        // Lighter & floatier than a heavy cape: low gravity while sweeping, soft buoyant drape on hover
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

        ctx.save();
        drawFoxTail(nodes, tailAlpha * (theme === "dark" ? 0.96 : 0.9), trailMode);
        ctx.restore();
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

    // Soft glowing pearl dot right where the tail attaches to the cursor
    if (pointerX > 0 && tailActive && !reducedMotion && trailMode !== "off") {
      const g = ctx.createRadialGradient(pointerX, pointerY, 0, pointerX, pointerY, 13);
      if (trailMode === "rainbow") {
        g.addColorStop(0, `hsla(${hueClock.toFixed(0)}, 100%, 88%, 0.58)`);
      } else {
        g.addColorStop(0, theme === "dark" ? "rgba(255, 224, 234, 0.52)" : "rgba(232, 74, 95, 0.34)");
      }
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
