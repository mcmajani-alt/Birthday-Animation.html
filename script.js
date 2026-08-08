/* ============================================================
   BOW MECHANICS + ARROW FLIGHT + PARTICLE BURST + TREE FINALE
   Standalone script for the birthday arrow animation
   ============================================================ */
(() => {
  const scene      = document.getElementById('scene');
  const bowArea    = document.getElementById('bow-area');
  const arrow      = document.getElementById('arrow');
  const stringEl   = document.getElementById('string');
  const targetEl   = document.getElementById('target');
  const targetWrap = document.getElementById('target-wrap');
  const canvas     = document.getElementById('particles');
  const ctx        = canvas.getContext('2d');
  const guideSvg   = document.querySelector('#guide svg');
  const cue        = document.getElementById('cue');
  const finale     = document.getElementById('finale');
  const treeWrap   = document.getElementById('tree-wrap');
  const replayBtn  = document.getElementById('replay');
  const starsBox   = document.getElementById('stars');
  const drifters   = document.getElementById('drifters');

  /* ---------- State (declared first to avoid TDZ in handlers) ---------- */
  let state = 'aiming'; // aiming | flying | bursting | finale
  let dragStart = null;
  let dragDelta = { x: 0, y: 0 };
  let arrowPos = { x: 0, y: 0 };
  let arrowAngle = -4;
  let power = 0; // 0..1
  let W, H;

  /* ---------- Resize handling ---------- */
  function resize() {
    W = canvas.width  = window.innerWidth  * devicePixelRatio;
    H = canvas.height = window.innerHeight * devicePixelRatio;
    canvas.style.width  = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    positionArrow();
  }
  window.addEventListener('resize', resize);
  resize();

  /* ---------- Stars ---------- */
  (function makeStars() {
    for (let i = 0; i < 46; i++) {
      const s = document.createElement('div');
      s.className = 'star';
      s.style.left = Math.random() * 100 + '%';
      s.style.top  = Math.random() * 55 + '%';
      s.style.animationDelay = (Math.random() * 3).toFixed(2) + 's';
      const sz = 2 + Math.random() * 3;
      s.style.width = s.style.height = sz + 'px';
      starsBox.appendChild(s);
    }
  })();

  /* ---------- Ambient drifting hearts ---------- */
  (function makeDrifters() {
    const emojis = ['♥', '♡', '❤'];
    for (let i = 0; i < 9; i++) {
      const d = document.createElement('div');
      d.className = 'drifter';
      d.textContent = emojis[i % 3];
      d.style.left = (4 + Math.random() * 92) + '%';
      d.style.bottom = '-40px';
      d.style.fontSize = (12 + Math.random() * 16) + 'px';
      d.style.animationDuration = (14 + Math.random() * 18) + 's';
      d.style.animationDelay = (Math.random() * 20) + 's';
      drifters.appendChild(d);
    }
  })();

  /* ---------- Geometry helpers ---------- */
  function bowCenter() {
    const r = bowArea.getBoundingClientRect();
    return { x: r.left + r.width * 0.46, y: r.top + r.height * 0.5 };
  }
  function targetCenter() {
    const r = targetEl.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.42 };
  }

  function positionArrow() {
    if (state !== 'aiming') return;
    const c = bowCenter();
    arrow.style.left = (c.x + 16) + 'px';
    arrow.style.top  = (c.y) + 'px';
    arrow.style.transform = `translateY(-50%) rotate(${arrowAngle}deg)`;
    stringEl.style.transform = '';
    stringEl.style.left = '92px';
    stringEl.style.top  = '10px';
    stringEl.style.height = '300px';
  }

  /* ---------- Drag: pull the bow ---------- */
  function pointerPos(e) {
    const ev = e.touches ? e.touches[0] : e;
    return { x: ev.clientX, y: ev.clientY };
  }

  function onDown(e) {
    if (state !== 'aiming') return;
    e.preventDefault();
    dragStart = pointerPos(e);
    dragDelta = { x: 0, y: 0 };
    bowArea.style.cursor = 'grabbing';
  }

  function onMove(e) {
    if (!dragStart || state !== 'aiming') return;
    e.preventDefault();
    const p = pointerPos(e);
    // Pull = distance dragged toward left/back
    dragDelta.x = dragStart.x - p.x;
    dragDelta.y = dragStart.y - p.y;
    power = Math.min(1, Math.hypot(dragDelta.x, dragDelta.y) / 220);

    // Angle bowstring / arrow toward aim direction (drag start -> current pointer)
    const c = bowCenter();
    const aimX = dragStart.x - p.x;
    const aimY = p.y - dragStart.y; // inverted: dragging down aims up
    arrowAngle = Math.atan2(-aimY, aimX) * (180 / Math.PI);
    arrowAngle = Math.max(-75, Math.min(10, arrowAngle));

    const r = bowArea.getBoundingClientRect();
    arrow.style.left = (c.x + 16 + dragDelta.x * 0.55) + 'px';
    arrow.style.top  = (c.y + dragDelta.y * 0.55) + 'px';
    arrow.style.transform = `translateY(-50%) rotate(${arrowAngle}deg)`;

    // Bowstring stretches: rotate & skew from grip toward pull point
    const stretch = Math.min(42, Math.hypot(dragDelta.x, dragDelta.y) * 0.22);
    const strAngle = Math.atan2(dragDelta.y, -dragDelta.x || 1) * (180 / Math.PI);
    stringEl.style.transformOrigin = 'top center';
    stringEl.style.transform = `rotate(${strAngle + 90}deg) translateX(${-stretch}px)`;

    drawGuide(c, arrowAngle);
  }

  function onUp(e) {
    if (!dragStart || state !== 'aiming') return;
    const released = Math.hypot(dragDelta.x, dragDelta.y) > 26;
    dragStart = null;
    bowArea.style.cursor = 'default';
    if (released && power > 0.12) fire();
    else resetAim();
  }

  window.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  window.addEventListener('touchstart', onDown, { passive: false });
  window.addEventListener('touchmove', onMove, { passive: false });
  window.addEventListener('touchend', onUp);

  /* ---------- Aim guide (dotted line) ---------- */
  function drawGuide(from, angleDeg) {
    if (power < 0.08) { guideSvg.innerHTML = ''; return; }
    const rad = (angleDeg * Math.PI) / 180;
    const len = 90 + power * 380;
    const ex = from.x + Math.cos(rad) * len;
    const ey = from.y - Math.sin(rad) * len;
    guideSvg.innerHTML =
      `<line x1="${from.x}" y1="${from.y}" x2="${ex}" y2="${ey}"
        stroke="rgba(255,255,255,0.85)" stroke-width="2.5"
        stroke-dasharray="3 9" stroke-linecap="round"/>
       <circle cx="${ex}" cy="${ey}" r="5" fill="rgba(255,255,255,0.9)"/>`;
  }

  function resetAim() {
    power = 0;
    arrowAngle = -4;
    guideSvg.innerHTML = '';
    positionArrow();
  }

  /* ---------- Fire! ---------- */
  function fire() {
    state = 'flying';
    guideSvg.innerHTML = '';
    cue.style.opacity = '0';
    stringEl.style.transform = '';
    stringEl.style.left = '92px';
    stringEl.style.top  = '10px';
    stringEl.style.height = '300px';

    const from = bowCenter();
    const to = targetCenter();
    const speed = 16 + power * 30; // px per frame at ~60fps

    arrowPos = { x: from.x, y: from.y };
    let t = 0;
    const flightFrames = Math.hypot(to.x - from.x, to.y - from.y) / speed;

    (function fly() {
      t += 1;
      const progress = Math.min(t / flightFrames, 1);
      // Parabolic arc toward target
      const bx = from.x + (to.x - from.x) * progress;
      const arcPeak = 120 + power * 140;
      const by = from.y + (to.y - from.y) * progress - arcPeak * Math.sin(progress * Math.PI);
      arrowPos = { x: bx, y: by };

      // Slight angle drift along arc
      const lookAhead = Math.min(progress + 0.06, 1);
      const ax = from.x + (to.x - from.x) * lookAhead;
      const ay = from.y + (to.y - from.y) * lookAhead - arcPeak * Math.sin(lookAhead * Math.PI);
      const ang = Math.atan2(-(ay - by), ax - bx) * (180 / Math.PI);
      arrow.style.left = bx + 'px';
      arrow.style.top  = by + 'px';
      arrow.style.transform = `translateY(-50%) translateX(-50%) rotate(${ang}deg)`;

      if (progress < 1 && !hitCheck()) {
        requestAnimationFrame(fly);
      } else {
        impact();
      }
    })();
  }

  function hitCheck() {
    const r = targetEl.getBoundingClientRect();
    const pad = r.width * 0.32;
    return (arrowPos.x > r.left - pad && arrowPos.x < r.right + pad &&
            arrowPos.y > r.top - pad && arrowPos.y < r.bottom + pad);
  }

  /* ---------- Impact: flash, burst, finale ---------- */
  function impact() {
    state = 'bursting';
    arrow.style.transition = 'opacity 0.25s ease';
    arrow.style.opacity = '0';
    targetEl.style.animation = 'none';

    // Quick flash at heart
    flash(targetCenter());

    // Night scene slides in
    scene.classList.add('night');

    // Heart particle burst
    burst(targetCenter(), 36);

    // Slight screen shake
    shakeScreen();

    setTimeout(() => {
      state = 'finale';
      finale.classList.add('show');
      treeWrap.classList.add('show');
      growHeartTree();
      confettiRain();
      replayBtn.classList.add('show');
    }, 1500);
  }

  function flash(pt) {
    const div = document.createElement('div');
    div.className = 'impact-flash';
    div.style.cssText = `
      position: fixed; left: ${pt.x}px; top: ${pt.y}px;
      width: 10px; height: 10px; margin: -60px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,220,160,0.6) 35%, transparent 70%);
      transform: scale(0); animation: flashGrow 0.8s ease-out forwards;
      pointer-events: none; z-index: 62;`;
    document.body.appendChild(div);
    div.addEventListener('animationend', () => div.remove());
  }

  function shakeScreen() {
    let f = 0;
    const id = setInterval(() => {
      f++;
      const x = (Math.random() - 0.5) * (10 - f);
      const y = (Math.random() - 0.5) * (10 - f);
      scene.style.transform = `translate(${x}px, ${y}px)`;
      if (f > 12) { clearInterval(id); scene.style.transform = ''; }
    }, 24);
  }

  /* ---------- Canvas heart particles ---------- */
  const particles = [];
  const heartColors = ['#D64161', '#E8657f', '#F28BA5', '#FFB3C1', '#ffffff', '#F5B56A'];

  function heartPath(c, x, y, s) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.beginPath();
    c.moveTo(0, 5);
    c.bezierCurveTo(0, 2, -5, -1, -10, -1);
    c.bezierCurveTo(-16, -1, -16, 7, -16, 7);
    c.bezierCurveTo(-16, 12, -9, 17, 0, 24);
    c.bezierCurveTo(9, 17, 16, 12, 16, 7);
    c.bezierCurveTo(16, 7, 16, -1, 10, -1);
    c.bezierCurveTo(5, -1, 0, 2, 0, 5);
    c.closePath();
    c.restore();
  }

  function burst(pt, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 11;
      particles.push({
        x: pt.x, y: pt.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 3,
        size: 8 + Math.random() * 18,
        rot: (Math.random() - 0.5) * 0.8,
        rotV: (Math.random() - 0.5) * 0.08,
        life: 1,
        decay: 0.006 + Math.random() * 0.008,
        color: heartColors[Math.floor(Math.random() * heartColors.length)]
      });
    }
    if (!animating) animParticles();
  }

  let animating = false;
  function animParticles() {
    animating = true;
    ctx.clearRect(0, 0, W / devicePixelRatio, H / devicePixelRatio);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += 0.22;            // gravity
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.995;           // air drag
      p.rot += p.rotV;
      p.life -= p.decay;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 1.6);
      ctx.fillStyle = p.color;
      ctx.shadowColor = 'rgba(255, 150, 170, 0.75)';
      ctx.shadowBlur = 14;
      heartPath(ctx, p.x, p.y, p.size / 24);
      ctx.fill();
      ctx.restore();
    }
    if (particles.length > 0) requestAnimationFrame(animParticles);
    else { animating = false; ctx.clearRect(0, 0, W / devicePixelRatio, H / devicePixelRatio); }
  }

  /* ---------- Heart-shaped tree (leaves appended via JS) ---------- */
  function growHeartTree() {
    // Position 15-20 tiny CSS heart leaves around the heart canopy.
    // The canopy itself is pure CSS (::before/::after circles, rotated 45deg).
    const count = 15 + Math.floor(Math.random() * 6); // 15..20
    const canopy = treeWrap.querySelector('.canopy');
    const cw = canopy.clientWidth;
    const ch = canopy.clientHeight;
    const shades = ['#ff69b4', '#ff1493', '#ffb6c1'];

    for (let i = 0; i < count; i++) {
      const t = Math.random() * Math.PI * 2;
      // Heart parametric curve, scaled to canopy bounds
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      const px = cw / 2 + hx * (cw / 34) * (0.85 + Math.random() * 0.2);
      const py = ch / 2 + hy * (ch / 30) * (0.85 + Math.random() * 0.2);

      const leaf = document.createElement('div');
      leaf.className = 'leaf';
      const size = 14 + Math.random() * 16;
      leaf.style.setProperty('--size', size + 'px');
      leaf.style.setProperty('--shade', shades[Math.floor(Math.random() * shades.length)]);
      leaf.style.setProperty('--rot', ((Math.random() - 0.5) * 24) + 'deg');
      // staggered bloom via --delay CSS variable, one by one
      leaf.style.setProperty('--delay', (i * 0.12 + Math.random() * 0.08).toFixed(2) + 's');
      leaf.style.left = (px - size / 2) + 'px';
      leaf.style.top  = (py - size / 2) + 'px';
      // subtle ongoing sway after bloom
      const swayDur = 3 + Math.random() * 2.5;
      const swayDelay = 2.4 + Math.random() * 1.5;
      leaf.style.setProperty('--rot2', ((Math.random() - 0.5) * 14) + 'deg');
      leaf.style.animation = `bloom 1.1s cubic-bezier(0.34, 1.56, 0.64, 1) calc(var(--delay) + 1.6s) both, leafSway ${swayDur.toFixed(1)}s ease-in-out ${swayDelay.toFixed(1)}s infinite`;
      canopy.appendChild(leaf);
    }
  }

  /* ---------- Confetti hearts ---------- */
  function confettiRain() {
    const emojis = ['\u2764', '\ud83d\udc96', '\u2665', '\ud83c\udf89', '\u2728'];
    for (let i = 0; i < 34; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      c.style.left = Math.random() * 100 + '%';
      c.style.top = '-40px';
      c.style.fontSize = (14 + Math.random() * 18) + 'px';
      c.style.animationDuration = (3.5 + Math.random() * 4) + 's';
      c.style.animationDelay = (Math.random() * 2.6) + 's';
      c.style.color = ['#D64161', '#FFB3C1', '#F5B56A', '#fff'][Math.floor(Math.random() * 4)];
      document.body.appendChild(c);
      c.addEventListener('animationend', () => c.remove());
    }
  }

  /* ---------- Replay ---------- */
  replayBtn.addEventListener('click', () => {
    location.reload();
  });

  /* initial placement */
  positionArrow();
})();
