// Deep-space interactive renderer: camera parallax over high-res space image,
// twinkling starfield, thruster particle bursts, and Web Audio chimes.

export const SECTOR_COORDS = {
  pragmatists: { x: 17, y: 23 },
  optimizers: { x: 83, y: 23 },
  comfort: { x: 17, y: 54 },
  contrarians: { x: 83, y: 54 }
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createWorldRenderer(canvas, bgLayer) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let camX = 50;
  let camY = 44;
  let targetCamX = 50;
  let targetCamY = 44;
  let warpSpeed = 0;

  const stars = [];
  const bursts = [];

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initStars() {
    stars.length = 0;
    for (let i = 0; i < 85; i++) {
      stars.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 0.6 + Math.random() * 1.9,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.015 + Math.random() * 0.03,
        drift: 0.1 + Math.random() * 0.35,
        color: Math.random() > 0.78 ? '#7dd3fc' : '#f8fafc'
      });
    }
  }

  function spawnBurstAtPercent(xPct, yPct, color = '#38bdf8', count = 24) {
    const cx = (xPct / 100) * width;
    const cy = (yPct / 100) * height;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 1.2 + Math.random() * 4.2;
      bursts.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 1,
        decay: 0.02 + Math.random() * 0.018,
        r: 1.8 + Math.random() * 2.8,
        color
      });
    }
  }

  function focusCamera(xPct, yPct, boost = 6) {
    targetCamX = xPct;
    targetCamY = yPct;
    warpSpeed = Math.max(warpSpeed, boost);
  }

  function frame() {
    camX = lerp(camX, targetCamX, 0.05);
    camY = lerp(camY, targetCamY, 0.05);
    warpSpeed = lerp(warpSpeed, 0, 0.055);

    // Subtle parallax shift on high-res space image
    if (bgLayer) {
      const offsetX = (50 - camX) * 0.11;
      const offsetY = (44 - camY) * 0.11;
      bgLayer.style.transform = `translate3d(${offsetX.toFixed(2)}%, ${offsetY.toFixed(2)}%, 0) scale(1.04)`;
    }

    ctx.clearRect(0, 0, width, height);

    for (const s of stars) {
      s.phase += s.twinkleSpeed;
      s.x -= (targetCamX - 50) * 0.012 * s.drift + warpSpeed * 0.15 * s.drift;
      s.y -= (targetCamY - 44) * 0.012 * s.drift;

      if (s.x < -10) s.x = width + 10;
      if (s.x > width + 10) s.x = -10;
      if (s.y < -10) s.y = height + 10;
      if (s.y > height + 10) s.y = -10;

      const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(s.phase));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.x += b.vx;
      b.y += b.vy;
      b.life -= b.decay;
      if (b.life <= 0) {
        bursts.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = b.life;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * b.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    requestAnimationFrame(frame);
  }

  resize();
  initStars();
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);

  return {
    focusCamera,
    pulseCharge: (xPct, yPct) => {
      warpSpeed = 5;
      spawnBurstAtPercent(xPct, yPct, '#818cf8', 16);
    },
    pulseHit: (xPct, yPct, isBonus = false) => {
      warpSpeed = isBonus ? 14 : 10;
      spawnBurstAtPercent(xPct, yPct, isBonus ? '#fbbf24' : '#22c55e', isBonus ? 34 : 26);
    },
    pulseMiss: (xPct, yPct) => {
      warpSpeed = 4;
      spawnBurstAtPercent(xPct, yPct, '#f43f5e', 14);
    }
  };
}

export function createSoundFX() {
  const SOUND_KEY = 'herdion_sound_on';
  let enabled = localStorage.getItem(SOUND_KEY) !== 'false';
  let audioCtx = null;

  function ensureCtx() {
    if (!enabled) return null;
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function tone(freq, duration = 0.14, delay = 0, type = 'sine', vol = 0.08) {
    const ctx = ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isEnabled: () => enabled,
    toggle: () => {
      enabled = !enabled;
      localStorage.setItem(SOUND_KEY, String(enabled));
      if (enabled) tone(523.25, 0.1, 0, 'triangle', 0.06);
      return enabled;
    },
    playCharge: () => tone(440, 0.09, 0, 'triangle', 0.05),
    playHit: (isBonus = false) => {
      tone(523.25, 0.14, 0, 'triangle', 0.08);
      tone(659.25, 0.16, 0.06, 'triangle', 0.08);
      if (isBonus) tone(783.99, 0.22, 0.12, 'sine', 0.09);
    },
    playMiss: () => {
      tone(240, 0.14, 0, 'sine', 0.06);
      tone(196, 0.18, 0.07, 'sine', 0.05);
    },
    playFinish: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        tone(f, 0.22, idx * 0.07, 'triangle', 0.07);
      });
    }
  };
}
