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
  const TRAIL_LABELS = { sakura: "樱瓣拖尾", rainbow: "彩虹拖尾", off: "关闭拖尾" };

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
      ribbon.length = 0;
      particles.length = 0;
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

  // Interactive cursor trail state
  const ribbon = [];
  const particles = [];
  const ripples = [];
  let pointerX = -999;
  let pointerY = -999;
  let lastX = -999;
  let lastY = -999;
  let hueClock = 330;

  // Subtle background parallax targets
  let targetPx = 0;
  let targetPy = 0;
  let curPx = 0;
  let curPy = 0;

  function spawnCursorParticle(x, y, vx, vy, burst = false) {
    const isRainbow = trailMode === "rainbow";
    const kind = burst || Math.random() < 0.48 ? "petal" : "spark";
    const hue = isRainbow
      ? (hueClock + (Math.random() - 0.5) * 55 + 360) % 360
      : 342 + (Math.random() - 0.5) * 26;
    const speed = burst ? 1.4 + Math.random() * 3.0 : 0.4 + Math.random() * 1.1;
    const angle = burst ? Math.random() * Math.PI * 2 : Math.atan2(vy, vx) + Math.PI + (Math.random() - 0.5) * 1.2;

    particles.push({
      kind,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (burst ? 0.5 : -0.35),
      size: kind === "petal" ? 4 + Math.random() * 5.2 : 2 + Math.random() * 3.4,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.14,
      life: 1,
      decay: burst ? 0.014 + Math.random() * 0.012 : 0.018 + Math.random() * 0.016,
      color: isRainbow
        ? `hsl(${hue.toFixed(0)}, 95%, ${theme === "dark" ? 72 : 56}%)`
        : Math.random() > 0.3
          ? (theme === "dark" ? "#ffb3c1" : "#ff6b8b")
          : (theme === "dark" ? "#fff0f3" : "#e84a5f"),
    });
  }

  function handleMove(x, y) {
    pointerX = x;
    pointerY = y;
    targetPx = (x / Math.max(1, w) - 0.5) * 2;
    targetPy = (y / Math.max(1, h) - 0.5) * 2;

    if (reducedMotion || trailMode === "off") return;

    const dx = lastX < 0 ? 0 : x - lastX;
    const dy = lastY < 0 ? 0 : y - lastY;
    const dist = Math.hypot(dx, dy);

    ribbon.push({ x, y, life: 1, hue: hueClock });
    if (ribbon.length > 36) ribbon.shift();
    hueClock = (hueClock + Math.max(2.5, dist * 0.35)) % 360;

    if (dist > 4) {
      const count = dist > 26 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        spawnCursorParticle(
          x + (Math.random() - 0.5) * 8,
          y + (Math.random() - 0.5) * 8,
          dx,
          dy,
          false
        );
      }
    }

    lastX = x;
    lastY = y;
  }

  window.addEventListener("pointermove", (e) => handleMove(e.clientX, e.clientY), { passive: true });
  window.addEventListener("pointerdown", (e) => {
    if (reducedMotion || trailMode === "off") return;
    ripples.push({
      x: e.clientX,
      y: e.clientY,
      r: 4,
      life: 1,
      color: trailMode === "rainbow"
        ? `hsl(${hueClock.toFixed(0)}, 95%, ${theme === "dark" ? 72 : 55}%)`
        : theme === "dark" ? "#ffb3c1" : "#e84a5f",
    });
    for (let i = 0; i < 12; i++) {
      spawnCursorParticle(e.clientX, e.clientY, 0, 0, true);
    }
  }, { passive: true });

  window.addEventListener("pointerleave", () => {
    lastX = -999;
    lastY = -999;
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

  function tick() {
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
      p.sway += 0.018;
      p.x += p.vx + Math.sin(p.sway) * 0.42;
      p.y += p.vy;
      p.rot += p.vrot;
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

    // 2. Flowing cursor ribbon
    if (ribbon.length > 1) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = 1; i < ribbon.length; i++) {
        const a = ribbon[i - 1];
        const b = ribbon[i];
        const ratio = i / ribbon.length;
        const alpha = b.life * ratio * (theme === "dark" ? 0.78 : 0.62);
        const width = Math.max(0.8, b.life * ratio * 7.5);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineWidth = width;
        if (trailMode === "rainbow") {
          ctx.strokeStyle = `hsla(${b.hue.toFixed(0)}, 95%, ${theme === "dark" ? 68 : 54}%, ${alpha.toFixed(3)})`;
        } else {
          ctx.strokeStyle = theme === "dark"
            ? `rgba(255, 166, 189, ${alpha.toFixed(3)})`
            : `rgba(232, 74, 95, ${alpha.toFixed(3)})`;
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let i = ribbon.length - 1; i >= 0; i--) {
      ribbon[i].life -= 0.036;
      if (ribbon[i].life <= 0) ribbon.splice(i, 1);
    }

    // 3. Click ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += 2.6;
      rp.life -= 0.032;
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

    // 4. Cursor-shed sakura petals & star sparkles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.kind === "petal" ? 0.028 : 0.008;
      p.vx *= 0.985;
      p.rot += p.vrot;
      p.life -= p.decay;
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

    // Subtle soft glow right at live pointer
    if (pointerX > 0 && !reducedMotion && trailMode !== "off") {
      const g = ctx.createRadialGradient(pointerX, pointerY, 0, pointerX, pointerY, 18);
      if (trailMode === "rainbow") {
        g.addColorStop(0, `hsla(${hueClock.toFixed(0)}, 100%, 82%, 0.42)`);
      } else {
        g.addColorStop(0, theme === "dark" ? "rgba(255, 182, 198, 0.36)" : "rgba(232, 74, 95, 0.24)");
      }
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
