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

  // Deterministic seed table for silky layered fur tufts along both sides
  const furSeeds = Array.from({ length: TAIL_NODES }, (_, i) => ({
    lenL: 0.8 + ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * 0.55,
    lenR: 0.8 + ((Math.sin(i * 78.233 + 1.3) * 43758.5453) % 1 + 1) % 1 * 0.55,
    phase: i * 0.55,
    jitter: (((Math.sin(i * 39.17) * 9157.3) % 1 + 1) % 1 - 0.5) * 0.25,
  }));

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
    const base = 1.6;
    // Sleek root -> gently plush mid-tail (max ~10.8px) -> airy pointed brush tip
    const swell = Math.pow(Math.sin(Math.pow(t, 0.85) * Math.PI), 0.72);
    const tipTaper = 1 - Math.pow(t, 3.0) * 0.82;
    return base * (1 - t) + 10.6 * swell * tipTaper;
  }

  function furColorAt(t, style, alpha, brighten = false) {
    const isDark = theme === "dark";
    if (style === "rainbow") {
      // Dreamy pastel aurora kitsune: sakura rose -> orchid -> lavender -> sky cyan -> starlight white
      const stops = [
        [342, 96, isDark ? 72 : 58],
        [308, 90, isDark ? 76 : 62],
        [258, 92, isDark ? 79 : 63],
        [204, 96, isDark ? 80 : 59],
        [330, 45, isDark ? 96 : 94],
      ];
      const pos = Math.min(stops.length - 1.001, Math.max(0, t * (stops.length - 1)));
      const lo = Math.floor(pos);
      const hi = lo + 1;
      const f = pos - lo;
      let dh = stops[hi][0] - stops[lo][0];
      if (dh > 180) dh -= 360;
      if (dh < -180) dh += 360;
      const hVal = (stops[lo][0] + dh * f + 360) % 360;
      const sVal = stops[lo][1] + (stops[hi][1] - stops[lo][1]) * f;
      const lVal = stops[lo][2] + (stops[hi][2] - stops[lo][2]) * f + (brighten ? 7 : 0);
      return `hsla(${hVal.toFixed(0)}, ${sVal.toFixed(0)}%, ${Math.min(99, lVal).toFixed(0)}%, ${alpha.toFixed(3)})`;
    }

    // Classic Sakura Kitsune: coral-rose root -> soft sakura pink -> bright snow-white fluffy tip
    if (t < 0.34) {
      return isDark
        ? `rgba(255, ${brighten ? 156 : 118}, ${brighten ? 182 : 148}, ${alpha.toFixed(3)})`
        : `rgba(232, ${brighten ? 112 : 86}, ${brighten ? 140 : 116}, ${alpha.toFixed(3)})`;
    }
    if (t < 0.68) {
      return isDark
        ? `rgba(255, ${brighten ? 216 : 192}, ${brighten ? 228 : 210}, ${alpha.toFixed(3)})`
        : `rgba(255, ${brighten ? 188 : 162}, ${brighten ? 206 : 184}, ${alpha.toFixed(3)})`;
    }
    return isDark
      ? `rgba(255, 251, 253, ${alpha.toFixed(3)})`
      : `rgba(255, 245, 248, ${alpha.toFixed(3)})`;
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
      // Organic plush scalloped silhouette wobble gives fuzzy soft fox-fur edges
      const fuzz = 1 + Math.sin(i * 1.9 + simTime * 2.4) * 0.085 * Math.sin(t * Math.PI);
      const hw = Math.max(0.8, tailHalfWidth(t) * fuzz);
      spine.push({ x: chain[i].x, y: chain[i].y, tx, ty, nx, ny, t, hw });
    }

    const head = chain[0];
    const tail = chain[len - 1];

    function traceContour(scale) {
      ctx.beginPath();
      ctx.moveTo(spine[0].x + spine[0].nx * spine[0].hw * scale, spine[0].y + spine[0].ny * spine[0].hw * scale);
      for (let i = 1; i < len - 1; i++) {
        const ax = spine[i].x + spine[i].nx * spine[i].hw * scale;
        const ay = spine[i].y + spine[i].ny * spine[i].hw * scale;
        const bx = spine[i + 1].x + spine[i + 1].nx * spine[i + 1].hw * scale;
        const by = spine[i + 1].y + spine[i + 1].ny * spine[i + 1].hw * scale;
        ctx.quadraticCurveTo(ax, ay, (ax + bx) * 0.5, (ay + by) * 0.5);
      }
      const last = spine[len - 1];
      ctx.lineTo(last.x + last.tx * 11 * scale, last.y + last.ty * 11 * scale);
      for (let i = len - 2; i > 0; i--) {
        const ax = spine[i].x - spine[i].nx * spine[i].hw * scale;
        const ay = spine[i].y - spine[i].ny * spine[i].hw * scale;
        const bx = spine[i - 1].x - spine[i - 1].nx * spine[i - 1].hw * scale;
        const by = spine[i - 1].y - spine[i - 1].ny * spine[i - 1].hw * scale;
        ctx.quadraticCurveTo(ax, ay, (ax + bx) * 0.5, (ay + by) * 0.5);
      }
      ctx.closePath();
    }

    // 1. Ethereal moonlight glow halo around the entire airy tail (no harsh border!)
    ctx.save();
    ctx.shadowColor = style === "rainbow"
      ? (theme === "dark" ? "rgba(210, 175, 255, 0.55)" : "rgba(220, 140, 210, 0.3)")
      : (theme === "dark" ? "rgba(255, 195, 215, 0.58)" : "rgba(240, 130, 160, 0.28)");
    ctx.shadowBlur = theme === "dark" ? 18 : 10;

    // 2. Smooth painterly plush fur body (rich gradient melting into luminous snow-white tip!)
    const coreGrad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
    if (style === "rainbow") {
      coreGrad.addColorStop(0, furColorAt(0, style, alpha * 0.85));
      coreGrad.addColorStop(0.28, furColorAt(0.28, style, alpha * 0.88));
      coreGrad.addColorStop(0.56, furColorAt(0.56, style, alpha * 0.92));
      coreGrad.addColorStop(0.78, furColorAt(0.78, style, alpha * 0.96));
      coreGrad.addColorStop(1, `rgba(255, 252, 255, ${(alpha * 0.95).toFixed(3)})`);
    } else if (theme === "dark") {
      coreGrad.addColorStop(0, `rgba(244, 96, 132, ${(alpha * 0.88).toFixed(3)})`);
      coreGrad.addColorStop(0.32, `rgba(255, 162, 190, ${(alpha * 0.9).toFixed(3)})`);
      coreGrad.addColorStop(0.62, `rgba(255, 222, 232, ${(alpha * 0.95).toFixed(3)})`);
      coreGrad.addColorStop(0.78, `rgba(255, 249, 252, ${(alpha * 0.98).toFixed(3)})`);
      coreGrad.addColorStop(1, `rgba(255, 255, 255, ${(alpha * 0.92).toFixed(3)})`);
    } else {
      coreGrad.addColorStop(0, `rgba(222, 74, 108, ${(alpha * 0.82).toFixed(3)})`);
      coreGrad.addColorStop(0.36, `rgba(246, 136, 162, ${(alpha * 0.85).toFixed(3)})`);
      coreGrad.addColorStop(0.68, `rgba(255, 210, 224, ${(alpha * 0.92).toFixed(3)})`);
      coreGrad.addColorStop(0.84, `rgba(255, 246, 249, ${(alpha * 0.96).toFixed(3)})`);
      coreGrad.addColorStop(1, `rgba(255, 252, 254, ${(alpha * 0.9).toFixed(3)})`);
    }
    traceContour(1.0);
    ctx.fillStyle = coreGrad;
    ctx.fill();
    ctx.restore();

    // 3. Soft overlapping cloud-fur puffs (NO interior C-lines or feather spines!)
    ctx.save();
    for (let i = 4; i < len; i += 2) {
      const s = spine[i];
      const puffR = s.hw * 0.96;
      const g = ctx.createRadialGradient(s.x, s.y, puffR * 0.1, s.x, s.y, puffR * 1.15);
      g.addColorStop(0, furColorAt(s.t, style, alpha * (s.t > 0.65 ? 0.55 : 0.34), true));
      g.addColorStop(1, furColorAt(s.t, style, 0, true));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, puffR * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Hair-thin wispy outer edge hairs flicking gently backward along the breeze
    ctx.lineCap = "round";
    for (let i = 5; i < len - 1; i += 2) {
      const s = spine[i];
      const seed = furSeeds[i];
      for (const side of [{ sign: 1, l: seed.lenL }, { sign: -1, l: seed.lenR }]) {
        const sx = s.x + s.nx * side.sign * s.hw * 0.88;
        const sy = s.y + s.ny * side.sign * s.hw * 0.88;
        const hairLen = (5 + s.hw * 0.72) * side.l;
        const sway = Math.sin(simTime * 3.2 - seed.phase) * 0.08;
        const ex = sx + s.tx * hairLen + s.nx * side.sign * hairLen * (0.14 + sway);
        const ey = sy + s.ty * hairLen + s.ny * side.sign * hairLen * (0.14 + sway);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = furColorAt(s.t, style, alpha * (s.t > 0.68 ? 0.76 : 0.52), true);
        ctx.lineWidth = 0.95;
        ctx.stroke();
      }
    }

    // Fine snow-white feathered tail tip brush
    const last = spine[len - 1];
    for (let k = -3; k <= 3; k++) {
      const tipLen = 13 - Math.abs(k) * 2.4;
      const ang = k * 0.09 + Math.sin(simTime * 2.8 + k) * 0.04;
      const dx = last.tx * Math.cos(ang) - last.ty * Math.sin(ang);
      const dy = last.tx * Math.sin(ang) + last.ty * Math.cos(ang);
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(last.x + dx * tipLen, last.y + dy * tipLen);
      ctx.strokeStyle = `rgba(255, 252, 254, ${(alpha * (0.85 - Math.abs(k) * 0.12)).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.85, 1.5 - Math.abs(k) * 0.2);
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
