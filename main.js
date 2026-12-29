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
  const TRAIL_LABELS = { sakura: "樱色披风", rainbow: "彩虹披风", off: "关闭披风" };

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
      capeAlpha = 0;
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
  // Verlet Silk Cape Physics (long flowing mantle that drapes under gravity!)
  // =========================================================================
  const CAPE_NODES = 38;
  const SEG_LEN = 9.5; // ~352px total flowing silk mantle length
  const CONSTRAINT_ITERS = 10;
  const nodes = [];
  let capeReady = false;
  let capeActive = false;
  let capeAlpha = 0;
  let pointerX = -999;
  let pointerY = -999;
  let lastPointerX = -999;
  let lastPointerY = -999;
  let lastMoveTime = 0;
  let hueClock = 335;
  let simTime = 0;

  // Companion trailing streamer (secondary delicate silk fold for layered cape depth)
  const SUB_NODES = 26;
  const SUB_SEG_LEN = 8.8;
  const subNodes = [];

  function initCape(x, y) {
    nodes.length = 0;
    subNodes.length = 0;
    for (let i = 0; i < CAPE_NODES; i++) {
      nodes.push({ x, y: y + i * 2.5, ox: x, oy: y + i * 2.5 });
    }
    for (let i = 0; i < SUB_NODES; i++) {
      subNodes.push({ x, y: y + i * 2.2, ox: x, oy: y + i * 2.2 });
    }
    capeReady = true;
  }

  function stepChain(chain, segLen, anchorX, anchorY, gravity, drag, breezeAmp, breezePhase, dt) {
    // Pin head node smoothly to cursor
    chain[0].x = anchorX;
    chain[0].y = anchorY;
    chain[0].ox = anchorX;
    chain[0].oy = anchorY;

    const len = chain.length;
    for (let i = 1; i < len; i++) {
      const n = chain[i];
      const vx = Math.max(-22, Math.min(22, (n.x - n.ox) * drag));
      const vy = Math.max(-22, Math.min(22, (n.y - n.oy) * drag));
      n.ox = n.x;
      n.oy = n.y;

      const t = i / (len - 1);
      // Gentle silk flutter & twilight breeze grows stronger toward the free hem
      const breeze =
        Math.sin(simTime * 2.0 + i * 0.24 + breezePhase) * breezeAmp * (0.25 + t * 0.85) +
        Math.sin(simTime * 3.8 + i * 0.45 + breezePhase) * breezeAmp * 0.3 * t;
      const verticalFlutter = Math.cos(simTime * 1.6 + i * 0.32 + breezePhase) * breezeAmp * 0.08 * t;

      n.x += vx + breeze * dt;
      n.y += vy + (gravity + verticalFlutter) * dt;
    }

    // Symmetric distance relaxation prevents whip energy injection while keeping cloth smooth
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
   * Build left/right normals along a chain and draw a tapered billowing silk mantle.
   */
  function drawSilkCape(chain, maxHalfWidth, layerAlpha, style) {
    const len = chain.length;
    if (len < 3) return;

    const left = [];
    const right = [];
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
      // Silk cape profile: slim at collar (0), billowing wide near middle (0.42), tapered swallowtail tip (1)
      const profile = Math.pow(Math.sin(Math.min(1, t) * Math.PI * 0.92), 0.72) * (1 - Math.pow(t, 2.8) * 0.78);
      const wave = 1 + Math.sin(simTime * 3.0 - i * 0.4) * 0.08 * t;
      const hw = Math.max(1.2, maxHalfWidth * profile * wave);

      left.push({ x: chain[i].x + nx * hw, y: chain[i].y + ny * hw });
      right.push({ x: chain[i].x - nx * hw, y: chain[i].y - ny * hw });
    }

    const head = chain[0];
    const tail = chain[len - 1];
    const grad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
    if (style === "rainbow") {
      const a = layerAlpha;
      const light = theme === "dark" ? 72 : 55;
      for (let s = 0; s <= 5; s++) {
        const stop = s / 5;
        const hVal = (hueClock - stop * 155 + 360) % 360;
        const fade = stop === 1 ? a * 0.08 : stop > 0.75 ? a * 0.48 : a;
        grad.addColorStop(stop, `hsla(${hVal.toFixed(0)}, 94%, ${light}%, ${fade.toFixed(3)})`);
      }
    } else if (theme === "dark") {
      grad.addColorStop(0, `rgba(255, 240, 245, ${(layerAlpha * 0.92).toFixed(3)})`);
      grad.addColorStop(0.22, `rgba(255, 180, 202, ${(layerAlpha * 0.85).toFixed(3)})`);
      grad.addColorStop(0.58, `rgba(242, 102, 132, ${(layerAlpha * 0.62).toFixed(3)})`);
      grad.addColorStop(0.86, `rgba(182, 58, 92, ${(layerAlpha * 0.3).toFixed(3)})`);
      grad.addColorStop(1, `rgba(120, 32, 62, 0.04)`);
    } else {
      grad.addColorStop(0, `rgba(255, 150, 178, ${(layerAlpha * 0.82).toFixed(3)})`);
      grad.addColorStop(0.32, `rgba(238, 86, 118, ${(layerAlpha * 0.68).toFixed(3)})`);
      grad.addColorStop(0.72, `rgba(207, 42, 74, ${(layerAlpha * 0.38).toFixed(3)})`);
      grad.addColorStop(1, `rgba(180, 34, 64, 0.03)`);
    }

    // Build smooth quadratic closed ribbon path
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < left.length - 1; i++) {
      const mx = (left[i].x + left[i + 1].x) * 0.5;
      const my = (left[i].y + left[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(left[i].x, left[i].y, mx, my);
    }
    ctx.lineTo(tail.x, tail.y);
    for (let i = right.length - 2; i > 0; i--) {
      const mx = (right[i].x + right[i - 1].x) * 0.5;
      const my = (right[i].y + right[i - 1].y) * 0.5;
      ctx.quadraticCurveTo(right[i].x, right[i].y, mx, my);
    }
    ctx.closePath();

    ctx.fillStyle = grad;
    ctx.fill();

    // Soft luminous rim thread catching moonlight along the silk fold
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < left.length - 1; i++) {
      const mx = (left[i].x + left[i + 1].x) * 0.5;
      const my = (left[i].y + left[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(left[i].x, left[i].y, mx, my);
    }
    const edgeGrad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
    if (style === "rainbow") {
      edgeGrad.addColorStop(0, `hsla(${hueClock.toFixed(0)}, 100%, 88%, ${(layerAlpha * 0.85).toFixed(3)})`);
      edgeGrad.addColorStop(0.7, `hsla(${((hueClock - 120 + 360) % 360).toFixed(0)}, 100%, 78%, ${(layerAlpha * 0.4).toFixed(3)})`);
      edgeGrad.addColorStop(1, "rgba(255,255,255,0)");
    } else {
      edgeGrad.addColorStop(0, theme === "dark" ? `rgba(255, 245, 248, ${(layerAlpha * 0.85).toFixed(3)})` : `rgba(255, 255, 255, ${(layerAlpha * 0.72).toFixed(3)})`);
      edgeGrad.addColorStop(0.65, theme === "dark" ? `rgba(255, 179, 198, ${(layerAlpha * 0.45).toFixed(3)})` : `rgba(255, 130, 158, ${(layerAlpha * 0.42).toFixed(3)})`);
      edgeGrad.addColorStop(1, "rgba(255,255,255,0)");
    }
    ctx.strokeStyle = edgeGrad;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  // Particles shed from the billowing cape hem & clicks
  const particles = [];
  const ripples = [];
  let targetPx = 0;
  let targetPy = 0;
  let curPx = 0;
  let curPy = 0;

  function spawnParticle(x, y, vx, vy, burst = false) {
    const isRainbow = trailMode === "rainbow";
    const kind = burst || Math.random() < 0.52 ? "petal" : "spark";
    const hue = isRainbow
      ? (hueClock - Math.random() * 110 + 360) % 360
      : 342 + (Math.random() - 0.5) * 26;
    const speed = burst ? 1.5 + Math.random() * 3.1 : 0.35 + Math.random() * 0.9;
    const angle = burst ? Math.random() * Math.PI * 2 : Math.atan2(vy, vx) + Math.PI + (Math.random() - 0.5) * 1.4;

    particles.push({
      kind,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed + (burst ? -0.4 : 0.25),
      size: kind === "petal" ? 4 + Math.random() * 5.2 : 2 + Math.random() * 3.2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.12,
      life: 1,
      decay: burst ? 0.011 + Math.random() * 0.01 : 0.008 + Math.random() * 0.009, // lingers longer!
      color: isRainbow
        ? `hsl(${hue.toFixed(0)}, 95%, ${theme === "dark" ? 74 : 56}%)`
        : Math.random() > 0.3
          ? (theme === "dark" ? "#ffb3c1" : "#ff6b8b")
          : (theme === "dark" ? "#fff0f3" : "#e84a5f"),
    });
  }

  function handleMove(x, y) {
    pointerX = x;
    pointerY = y;
    capeActive = true;
    lastMoveTime = performance.now();
    targetPx = (x / Math.max(1, w) - 0.5) * 2;
    targetPy = (y / Math.max(1, h) - 0.5) * 2;

    if (reducedMotion || trailMode === "off") return;
    if (!capeReady) initCape(x, y);

    const dx = lastPointerX < 0 ? 0 : x - lastPointerX;
    const dy = lastPointerY < 0 ? 0 : y - lastPointerY;
    const dist = Math.hypot(dx, dy);
    hueClock = (hueClock + Math.max(1.2, dist * 0.22)) % 360;

    if (dist > 8 && Math.random() < 0.72) {
      const tailNode = nodes[Math.floor(nodes.length * (0.45 + Math.random() * 0.48))];
      spawnParticle(
        tailNode ? tailNode.x : x,
        tailNode ? tailNode.y : y,
        dx,
        dy,
        false
      );
    }

    lastPointerX = x;
    lastPointerY = y;
  }

  window.addEventListener("pointermove", (e) => handleMove(e.clientX, e.clientY), { passive: true });
  window.addEventListener("pointerdown", (e) => {
    if (reducedMotion || trailMode === "off") return;
    if (!capeReady) initCape(e.clientX, e.clientY);
    capeActive = true;
    pointerX = e.clientX;
    pointerY = e.clientY;
    lastMoveTime = performance.now();

    // Gentle wind gust whips the hanging cape outward on click!
    const gustDir = Math.random() > 0.5 ? 1 : -1;
    for (let i = 3; i < nodes.length; i++) {
      const f = i / nodes.length;
      nodes[i].ox -= gustDir * 6.5 * f;
      nodes[i].oy += 3.5 * f;
    }

    ripples.push({
      x: e.clientX,
      y: e.clientY,
      r: 4,
      life: 1,
      color: trailMode === "rainbow"
        ? `hsl(${hueClock.toFixed(0)}, 95%, ${theme === "dark" ? 72 : 55}%)`
        : theme === "dark" ? "#ffb3c1" : "#e84a5f",
    });
    for (let i = 0; i < 14; i++) {
      spawnParticle(e.clientX, e.clientY, 0, 0, true);
    }
  }, { passive: true });

  window.addEventListener("pointerleave", () => {
    capeActive = false;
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

    // Smooth parallax on backdrop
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

    // 2. Flowing silk cape (stays draped under cursor indefinitely while hovering!)
    if (!reducedMotion && trailMode !== "off" && capeReady) {
      const targetAlpha = capeActive ? 1 : 0;
      capeAlpha += (targetAlpha - capeAlpha) * (capeActive ? 0.14 : 0.025);

      if (capeAlpha > 0.01) {
        const idleMs = now - lastMoveTime;
        const hovering = idleMs > 220;
        // Soft float while sweeping; damped natural gravity drape & gentle sway once hovering
        const grav = hovering ? 0.58 : 0.26;
        const drag = hovering ? 0.82 : 0.88;
        const breeze = hovering ? 0.16 : 0.13;

        stepChain(nodes, SEG_LEN, pointerX, pointerY, grav, drag, breeze, 0, dt);
        stepChain(subNodes, SUB_SEG_LEN, pointerX, pointerY, grav * 1.15, drag * 0.99, breeze * 1.25, 1.8, dt);

        // Occasional gentle sparkle/petal drifting straight off the hanging silk hem
        if (capeActive && Math.random() < (hovering ? 0.09 : 0.14)) {
          const idx = Math.floor(nodes.length * (0.65 + Math.random() * 0.34));
          const tip = nodes[idx];
          if (tip) spawnParticle(tip.x, tip.y, 0, 1, false);
        }

        // Slow iridescent shimmer even when hovering motionless
        if (trailMode === "rainbow") {
          hueClock = (hueClock + 0.35 * dt) % 360;
        }

        ctx.save();
        // Outer soft halo glow behind the cape
        drawSilkCape(nodes, 25, capeAlpha * (theme === "dark" ? 0.22 : 0.14), trailMode);
        // Secondary thinner trailing inner ribbon (creates layered anime mantle depth!)
        drawSilkCape(subNodes, 11.5, capeAlpha * (theme === "dark" ? 0.56 : 0.46), trailMode);
        // Primary billowing silk cape
        drawSilkCape(nodes, 19.5, capeAlpha * (theme === "dark" ? 0.82 : 0.68), trailMode);
        ctx.restore();
      }
    }

    // 3. Click ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += 2.6 * dt;
      rp.life -= 0.024 * dt;
      if (rp.life <= 0) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = rp.life * 0.7;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2 * rp.life;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Lingering sakura petals & star sparkles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === "petal" ? 0.02 : 0.006) * dt;
      p.vx *= Math.pow(0.985, dt);
      p.rot += p.vrot * dt;
      p.life -= p.decay * dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      if (p.kind === "petal") {
        drawPetal(p.x, p.y, p.size * (0.65 + p.life * 0.45), p.rot, p.color, p.life * 0.9);
      } else {
        drawSparkle(p.x, p.y, p.size * p.life, p.rot, p.color, p.life);
      }
    }

    // Subtle soft glowing brooch dot right where the cape attaches to the cursor
    if (pointerX > 0 && capeActive && !reducedMotion && trailMode !== "off") {
      const g = ctx.createRadialGradient(pointerX, pointerY, 0, pointerX, pointerY, 16);
      if (trailMode === "rainbow") {
        g.addColorStop(0, `hsla(${hueClock.toFixed(0)}, 100%, 88%, 0.65)`);
      } else {
        g.addColorStop(0, theme === "dark" ? "rgba(255, 224, 232, 0.58)" : "rgba(232, 74, 95, 0.36)");
      }
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
