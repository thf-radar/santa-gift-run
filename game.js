/**
 * Santa's Gift Run — Winter One-Tap Arcade Game
 * 100% original procedural Canvas 2D visuals + Web Audio SFX.
 * Features: Santa & reindeer sleigh stacked with gifts, 6 festive/funny obstacles
 * (Christmas trees, chimneys, snowy peaks, utility poles, smoking factories, bandits),
 * dynamic snowfall & snow squalls, gift drops into cheering kids' hands,
 * and hilarious bandit gift-stealing crash animation!
 */
(function () {
  'use strict';

  const STORAGE_BEST_KEY = 'santa_gift_run_best_v1';
  const STORAGE_MUTE_KEY = 'santa_gift_run_mute_v1';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const hudEl = document.getElementById('hud');
  const hudStageEl = document.getElementById('hudStage');
  const hudScoreEl = document.getElementById('hudScore');
  const hudGiftsEl = document.getElementById('hudGifts');
  const hudBestEl = document.getElementById('hudBest');
  const btnPause = document.getElementById('btnPause');
  const btnMute = document.getElementById('btnMute');
  const btnMutePause = document.getElementById('btnMutePause');

  const startOverlay = document.getElementById('startOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const btnResume = document.getElementById('btnResume');
  const startBestEl = document.getElementById('startBest');
  const btnPlay = document.getElementById('btnPlay');

  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const crashLineEl = document.getElementById('crashLine');
  const finalScoreEl = document.getElementById('finalScore');
  const finalGiftsEl = document.getElementById('finalGifts');
  const finalBestEl = document.getElementById('finalBest');
  const finalTierEl = document.getElementById('finalTier');
  const newBestTag = document.getElementById('newBestTag');
  const btnRetry = document.getElementById('btnRetry');
  const btnShare = document.getElementById('btnShare');
  const shareToast = document.getElementById('shareToast');

  function safeGet(k, fb = '') { try { return localStorage.getItem(k) ?? fb; } catch { return fb; } }
  function safeSet(k, v) { try { localStorage.setItem(k, String(v)); } catch { /* ignore */ } }

  let bestScore = Math.max(0, Number(safeGet(STORAGE_BEST_KEY, '0')) || 0);
  let muted = safeGet(STORAGE_MUTE_KEY, '0') === '1';

  // ---- Original Procedural Web Audio SFX ----
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  }
  function tone(f1, f2, dur, type = 'sine', vol = 0.07) {
    if (muted || !audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(now); osc.stop(now + dur + 0.02);
    } catch { /* ignore */ }
  }
  function sfxJingleHop() {
    tone(1320, 1760, 0.09, 'sine', 0.045);
    setTimeout(() => tone(1568, 2093, 0.11, 'triangle', 0.035), 40);
  }
  function sfxPass() {
    tone(660, 880, 0.12, 'triangle', 0.055);
  }
  function sfxGiftDelivered() {
    tone(784, 1047, 0.12, 'sine', 0.07);
    setTimeout(() => tone(1047, 1319, 0.16, 'triangle', 0.065), 85);
  }
  function sfxCrash() {
    tone(240, 52, 0.35, 'sawtooth', 0.11);
    setTimeout(() => tone(420, 190, 0.18, 'square', 0.06), 140);
    setTimeout(() => tone(520, 260, 0.15, 'triangle', 0.05), 340);
    if (!muted && navigator.vibrate) navigator.vibrate([50, 30, 80]);
  }
  function sfxYoink() {
    tone(480, 920, 0.1, 'triangle', 0.05);
  }

  // ---- Procedural Public-Domain Jingle Bells Music-Box BGM (1857, zero copyrights) ----
  const JINGLE_NOTES = [
    // E E E | E E E | E G C D | E -
    [659.25, 0.22], [659.25, 0.22], [659.25, 0.44],
    [659.25, 0.22], [659.25, 0.22], [659.25, 0.44],
    [659.25, 0.22], [783.99, 0.22], [523.25, 0.30], [587.33, 0.14],
    [659.25, 0.72], [0, 0.16],
    // F F F F | F E E E | E D D E | D G
    [698.46, 0.22], [698.46, 0.22], [698.46, 0.30], [698.46, 0.14],
    [698.46, 0.22], [659.25, 0.22], [659.25, 0.22], [659.25, 0.22],
    [659.25, 0.22], [587.33, 0.22], [587.33, 0.22], [659.25, 0.22],
    [587.33, 0.44], [783.99, 0.44], [0, 0.12]
  ];
  let bgmTimer = null;
  let bgmStep = 0;
  function stopBgm() {
    if (bgmTimer) { clearTimeout(bgmTimer); bgmTimer = null; }
  }
  function scheduleBgmStep() {
    if (muted || paused || document.hidden || mode !== 'playing' || !audioCtx) {
      bgmTimer = null;
      return;
    }
    const [freq, dur] = JINGLE_NOTES[bgmStep % JINGLE_NOTES.length];
    bgmStep++;
    if (freq > 0) {
      try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.022, now);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + dur * 0.92);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now); osc.stop(now + dur);
      } catch { /* ignore */ }
    }
    bgmTimer = setTimeout(scheduleBgmStep, dur * 1000);
  }
  function startBgm() {
    if (bgmTimer || muted || paused || mode !== 'playing' || !audioCtx) return;
    scheduleBgmStep();
  }

  function updateMuteUI() {
    btnMute.textContent = muted ? '🔇' : '🔊';
    if (btnMutePause) btnMutePause.textContent = muted ? '🔇 SOUND: OFF' : '🔊 SOUND: ON';
    if (muted) stopBgm();
    else if (typeof mode !== 'undefined' && mode === 'playing' && !paused) startBgm();
  }

  // ---- Responsive Canvas + Cached Sky Gradient (P0-3, P2-14) ----
  let W = 0, H = 0, dpr = 1;
  let cachedSky = null;
  function rebuildSky() {
    const gy = groundY();
    const g = ctx.createLinearGradient(0, 0, 0, gy);
    g.addColorStop(0, '#071326');
    g.addColorStop(0.55, '#102A4F');
    g.addColorStop(1, '#1E3A5F');
    cachedSky = g;
  }
  function recomputeObstaclesForResize() {
    const gy = groundY();
    for (const o of obstacles) {
      if (typeof o.gapYRatio === 'number' && typeof o.gapHRatio === 'number') {
        const gapH = Math.max(146, Math.min(240, gy * o.gapHRatio));
        const minTopH = Math.max(76, gy * 0.16);
        const minBotH = Math.max(66, gy * 0.14);
        const maxGapY = Math.max(minTopH, gy - minBotH - gapH);
        const gapY = Math.max(minTopH, Math.min(maxGapY, gy * o.gapYRatio));
        o.topH = gapY;
        o.h = Math.max(minBotH, gy - (gapY + gapH));
      }
    }
    if (santa.y > gy - 18) santa.y = gy - 18;
    if (santa.y < 68) santa.y = 68;
  }
  function setPaused(val) {
    if (mode !== 'playing') return;
    paused = !!val;
    if (pauseOverlay) pauseOverlay.classList.toggle('hidden', !paused);
    if (paused) {
      stopBgm();
      if (audioCtx && audioCtx.state === 'running') audioCtx.suspend().catch(() => {});
    } else if (!muted && audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      startBgm();
    }
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rebuildSky();
    if (typeof obstacles !== 'undefined') recomputeObstaclesForResize();
  }
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) setPaused(true);
  });
  window.addEventListener('blur', () => setPaused(true));

  // ---- Winter Palette & Constants ----
  const OBSTACLE_TYPES = ['pine', 'chimney', 'mountain', 'pole', 'factory', 'bandit'];
  const TOP_OBSTACLE_TYPES = ['ufo', 'plane', 'skybandit', 'stormcloud'];
  const GIFT_COLORS = [
    ['#EF4444', '#FDE047'],
    ['#22C55E', '#F8FAFC'],
    ['#3B82F6', '#F0B90B'],
    ['#EC4899', '#FEF08A'],
    ['#A855F7', '#FDE68A']
  ];
  const CRASH_LINES = [
    'Oh no! Bandits ran off with your gifts!',
    'YOINK! Those sneaky bandits got everything!',
    'Crash landing! Call the reindeer backup!',
    'The chimney bandits strike again! Haha!'
  ];

  function sfxStageUp() {
    tone(523.25, 659.25, 0.14, 'triangle', 0.08);
    setTimeout(() => tone(659.25, 783.99, 0.14, 'triangle', 0.08), 90);
    setTimeout(() => tone(783.99, 1046.5, 0.24, 'sine', 0.09), 180);
  }
  function currentStage() {
    if (gatesPassed >= 20) return 3;
    if (gatesPassed >= 10) return 2;
    return 1;
  }
  function groundY() { return H - Math.max(46, Math.min(72, H * 0.095)); }
  function sleighX() { return Math.min(180, Math.max(102, W * 0.24)); }
  function gameSpeed() {
    if (stage === 3) {
      // Intense reflex climax over the last ~10 gates of Stage 3 (gates 20..30+)!
      const climax = Math.min(10, Math.max(0, gatesPassed - 20));
      return Math.min(420, 292 + climax * 12.8);
    }
    const stBonus = stage === 2 ? 28 : 0;
    return Math.min(315, 178 + gatesPassed * 3.1 + stBonus);
  }
  function obstacleGap() {
    if (stage === 3) {
      const climax = Math.min(10, Math.max(0, gatesPassed - 20));
      return Math.max(176, Math.min(265, W * 0.34 - climax * 8));
    }
    return Math.max(215, Math.min(330, W * 0.42 - (stage - 1) * 16));
  }

  // ---- Ambient World Arrays ----
  const stars = Array.from({ length: 48 }, () => ({
    x: Math.random(), y: Math.random() * 0.58,
    r: 0.9 + Math.random() * 1.9, phase: Math.random() * Math.PI * 2
  }));
  const snowflakes = Array.from({ length: 120 }, () => ({
    x: Math.random() * 1600, y: Math.random() * 900,
    r: 1.4 + Math.random() * 2.8, vy: 28 + Math.random() * 52, vx: -14 - Math.random() * 18,
    phase: Math.random() * Math.PI * 2
  }));

  // ---- Game State ----
  let mode = 'menu'; // 'menu' | 'playing' | 'crashing' | 'gameover'
  let paused = false;
  let stage = 1;
  let score = 0;
  let gatesPassed = 0;
  let giftsDelivered = 0;
  let elapsed = 0;
  let scrollX = 0;
  let shakeTime = 0;
  let snowGust = 0; // 0 = gentle, 1 = heavy snow squall
  let crashTimer = 0;
  let nextObstacleTypeIdx = 0;
  let spawnCounter = 0;

  const santa = { y: 0, vy: 0, tilt: 0, legPhase: 0, crashX: 0, crashY: 0, crashRot: 0 };
  const obstacles = [];      // { x, w, h, type, topType, topW, topH, gapYRatio, gapHRatio, passed, smokeTimer }
  const kids = [];           // { x, giftSent, happyTimer, jumpY, shirtColor }
  const flyingGifts = [];    // { x, y, vx, vy, targetKid, colorIdx, rot, done }
  const smokePuffs = [];     // { x, y, r, alpha, vx, vy, dark }
  const floatTexts = [];     // { x, y, text, color, alpha }
  const sparkles = [];       // { x, y, vx, vy, life, maxLife, color, r }

  // Hilarious crash-scene actors
  const spilledGifts = [];   // { x, y, vx, vy, colorIdx, rot, vrot, grabbedBy }
  const crashBandits = [];   // { x, y, vx, targetGift, carrying, shout, phase, dir }

  resize();

  function addFloat(x, y, text, color = '#FDE047') {
    floatTexts.push({ x, y, text, color, alpha: 1 });
  }
  function burstSparkles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 170;
      sparkles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 3.5, life: 0.45 + Math.random() * 0.3, maxLife: 0.75, color
      });
    }
  }

  function spawnObstacle(x) {
    const type = OBSTACLE_TYPES[nextObstacleTypeIdx % OBSTACLE_TYPES.length];
    const topType = TOP_OBSTACLE_TYPES[nextObstacleTypeIdx % TOP_OBSTACLE_TYPES.length];
    nextObstacleTypeIdx++;
    spawnCounter++;

    const gy = groundY();
    // Generous gap in Stage 1-2; tight reflex gauntlet in the last 10 gates of Stage 3!
    const climax = stage === 3 ? Math.min(10, Math.max(0, gatesPassed - 20)) : 0;
    const gapFactor = stage === 3
      ? Math.max(0.225, 0.29 - climax * 0.0065)
      : Math.max(0.255, 0.37 - gatesPassed * 0.0022 - (stage - 1) * 0.015);
    const gapH = Math.max(152, Math.min(240, gy * gapFactor));
    const minBottomH = Math.max(76, gy * 0.16);
    const minTopH = Math.max(82, gy * 0.16); // clear of HUD pills!
    const maxGapY = Math.max(minTopH, gy - minBottomH - gapH);
    const gapY = minTopH + Math.random() * (maxGapY - minTopH);

    const h = gy - (gapY + gapH); // Bottom obstacle height
    const topH = gapY;            // Top obstacle bottom edge = topH
    const gapYRatio = gapY / Math.max(1, gy);
    const gapHRatio = gapH / Math.max(1, gy);
    const w = type === 'mountain' ? 92
            : type === 'pine' ? 68
            : type === 'factory' ? 58
            : type === 'chimney' ? 52
            : type === 'pole' ? 30
            : 46;
    const topW = topType === 'plane' ? 90
               : topType === 'ufo' ? 84
               : topType === 'stormcloud' ? 96
               : 58;

    obstacles.push({
      x, w, h, type, topType, topW, topH, gapYRatio, gapHRatio, passed: false, smokeTimer: Math.random() * 0.4
    });

    // Periodically spawn a cheering kid by a snowy cottage between obstacles!
    if (spawnCounter % 2 === 0) {
      const kidColors = ['#EF4444', '#38BDF8', '#A855F7', '#F59E0B', '#22C55E'];
      kids.push({
        x: x + obstacleGap() * 0.52,
        giftSent: false,
        happyTimer: 0,
        jumpY: 0,
        shirtColor: kidColors[spawnCounter % kidColors.length]
      });
    }
  }

  function resetGame() {
    paused = false;
    if (pauseOverlay) pauseOverlay.classList.add('hidden');
    stage = 1;
    score = 0;
    gatesPassed = 0;
    giftsDelivered = 0;
    if (hudStageEl) hudStageEl.textContent = '1';
    elapsed = 0;
    shakeTime = 0;
    crashTimer = 0;
    snowGust = 0;
    spawnCounter = 0;
    obstacles.length = 0;
    kids.length = 0;
    flyingGifts.length = 0;
    smokePuffs.length = 0;
    floatTexts.length = 0;
    sparkles.length = 0;
    spilledGifts.length = 0;
    crashBandits.length = 0;

    santa.y = groundY() * 0.36;
    santa.vy = 0;
    santa.tilt = 0;
    santa.crashRot = 0;

    let sx = Math.max(W * 0.85, 420);
    for (let i = 0; i < 4; i++) {
      spawnObstacle(sx + i * obstacleGap());
    }

    hudScoreEl.textContent = '0';
    hudGiftsEl.textContent = '0';
    hudBestEl.textContent = String(bestScore);
  }

  function hop() {
    if (mode !== 'playing' || paused) return;
    ensureAudio();
    const jump = Math.max(290, Math.min(370, H * 0.46));
    santa.vy = -jump;
    sfxJingleHop();
    burstSparkles(sleighX() - 28, santa.y + 8, '#FDE047', 4);
  }

  function startGame() {
    ensureAudio();
    resetGame();
    mode = 'playing';
    bgmStep = 0;
    startOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    hudEl.classList.remove('hidden');
    startBgm();
    hop();
  }

  function rankFor(s) {
    if (s >= 60) return 'Santa Legend 👑';
    if (s >= 35) return 'North Star ⚡';
    if (s >= 20) return 'Head Elf 🔥';
    if (s >= 10) return 'Sleigh Pilot ✨';
    if (s >= 4) return 'Reindeer Pal';
    return 'Elf';
  }

  function triggerCrash() {
    mode = 'crashing';
    stopBgm();
    crashTimer = 0;
    shakeTime = 0.4;
    sfxCrash();
    const sx = sleighX(), sy = santa.y;
    santa.crashX = sx;
    santa.crashY = sy;
    santa.crashRot = -0.35;

    burstSparkles(sx, sy, '#FCA5A5', 18);
    burstSparkles(sx, sy, '#FFFFFF', 14);

    // Drop any mid-air flyingGifts into spilledGifts so nothing freezes mid-air (P1-5)
    for (const fg of flyingGifts) {
      spilledGifts.push({
        x: fg.x, y: fg.y, vx: (Math.random() - 0.5) * 90, vy: -80,
        colorIdx: fg.colorIdx, rot: fg.rot, vrot: 4, grabbedBy: null
      });
    }
    flyingGifts.length = 0;

    // Spill 10 colorful gift boxes tumbling onto the snow!
    for (let i = 0; i < 10; i++) {
      spilledGifts.push({
        x: sx - 18 + (Math.random() - 0.5) * 28,
        y: sy - 6,
        vx: (Math.random() - 0.45) * 220,
        vy: -140 - Math.random() * 190,
        colorIdx: i % GIFT_COLORS.length,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        grabbedBy: null
      });
    }

    // Spawn 3 sneaky cartoon bandits rushing in to steal the spilled gifts!
    const shouts = ['YOINK!', 'HAHA!', 'MINE!'];
    const gy = groundY();
    for (let i = 0; i < 3; i++) {
      const fromRight = i !== 0;
      crashBandits.push({
        x: fromRight ? Math.min(W + 40 + i * 70, sx + 220 + i * 65) : Math.max(-40, sx - 190),
        y: gy - 2,
        vx: fromRight ? -240 : 220,
        targetGift: i,
        carrying: false,
        shout: shouts[i],
        phase: Math.random() * Math.PI * 2,
        dir: fromRight ? -1 : 1
      });
    }

    const isNew = score > bestScore;
    if (isNew) {
      bestScore = score;
      safeSet(STORAGE_BEST_KEY, bestScore);
    }

    crashLineEl.textContent = CRASH_LINES[Math.floor(Math.random() * CRASH_LINES.length)];
    finalScoreEl.textContent = String(score);
    finalGiftsEl.textContent = String(giftsDelivered);
    finalBestEl.textContent = String(bestScore);
    finalTierEl.textContent = rankFor(score);
    startBestEl.textContent = String(bestScore);
    hudBestEl.textContent = String(bestScore);
    newBestTag.classList.toggle('hidden', !isNew);
    shareToast.classList.add('hidden');
  }

  // ---- Controls (P1-7, P1-13, P2-4) ----
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    if (e.target.closest('button')) return;
    if (mode === 'playing' && !paused) { e.preventDefault(); hop(); }
  }, { passive: false });

  // Tap anywhere on start overlay (outside buttons) starts immediately!
  startOverlay.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.target.closest('button')) return;
    if (mode === 'menu') startGame();
  });
  if (btnResume) btnResume.addEventListener('click', () => { setPaused(false); hop(); });
  if (pauseOverlay) pauseOverlay.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.target.closest('button')) return;
    if (paused) { setPaused(false); hop(); }
  });

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (paused) { setPaused(false); hop(); }
      else if (mode === 'playing') hop();
      else if (mode === 'menu' || (mode === 'gameover' && !gameOverOverlay.classList.contains('hidden'))) startGame();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (mode === 'playing') {
        if (paused) { setPaused(false); hop(); }
        else setPaused(true);
      }
    }
  });

  btnPlay.addEventListener('click', startGame);
  btnRetry.addEventListener('click', startGame);
  if (btnPause) btnPause.addEventListener('click', (e) => { e.stopPropagation(); setPaused(true); });
  btnMute.addEventListener('click', () => {
    muted = !muted;
    safeSet(STORAGE_MUTE_KEY, muted ? '1' : '0');
    updateMuteUI();
  });
  if (btnMutePause) btnMutePause.addEventListener('click', (e) => {
    e.stopPropagation();
    muted = !muted;
    safeSet(STORAGE_MUTE_KEY, muted ? '1' : '0');
    updateMuteUI();
  });
  btnShare.addEventListener('click', async () => {
    const text = `🎅 Santa's Gift Run — I scored ${score} pts & delivered ${giftsDelivered} gifts before the bandits stole the rest! (${rankFor(score)})`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Santa's Gift Run", text, url: location.href });
        return;
      }
      await navigator.clipboard.writeText(text);
      shareToast.textContent = 'Copied score!';
      shareToast.classList.remove('hidden');
      setTimeout(() => shareToast.classList.add('hidden'), 2400);
    } catch (err) {
      if (err && err.name === 'AbortError') return; // user cancelled share dialog
    }
  });

  // ---- Update Loop ----
  function update(dt) {
    elapsed += dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    // Occasional snow squalls (gentle -> heavy gust -> gentle)
    snowGust = Math.max(0, Math.sin(elapsed * 0.22) * 0.85 + 0.15);
    const gustMult = 1 + snowGust * 2.2;

    for (const s of snowflakes) {
      s.x += (s.vx * gustMult + Math.sin(elapsed + s.phase) * 14) * dt;
      s.y += s.vy * (0.85 + snowGust * 0.9) * dt;
      if (s.y > H + 10) { s.y = -10; s.x = Math.random() * (W + 180); }
      if (s.x < -20) { s.x = W + 20; s.y = Math.random() * H; }
    }

    for (let i = smokePuffs.length - 1; i >= 0; i--) {
      const p = smokePuffs[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += 16 * dt; p.alpha -= dt * 0.55;
      if (p.alpha <= 0) smokePuffs.splice(i, 1);
    }
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 120 * dt; sp.life -= dt;
      if (sp.life <= 0) sparkles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.y -= 48 * dt; ft.alpha -= dt * 1.1;
      if (ft.alpha <= 0) floatTexts.splice(i, 1);
    }

    if (mode === 'menu') {
      scrollX += 65 * dt;
      santa.y = groundY() * 0.36 + Math.sin(elapsed * 2.2) * 20;
      santa.tilt = Math.cos(elapsed * 2.2) * 0.08;
      santa.legPhase += dt * 11;
      return;
    }

    if (mode === 'crashing' || mode === 'gameover') {
      crashTimer += dt;
      const gy = groundY();
      // Sleigh tumbles down onto snowbank
      if (santa.crashY < gy - 16) {
        santa.crashY = Math.min(gy - 16, santa.crashY + 340 * dt);
        santa.crashRot += 2.6 * dt;
      }

      // Bounce spilled gifts
      for (const g of spilledGifts) {
        if (g.grabbedBy) continue;
        g.vy += 580 * dt;
        g.x += g.vx * dt; g.y += g.vy * dt; g.rot += g.vrot * dt;
        if (g.y > gy - 8) {
          g.y = gy - 8; g.vy *= -0.45; g.vx *= 0.72; g.vrot *= 0.7;
        }
      }

      // Bandits rush in, snatch gifts, laugh & sprint away (keeps running behind Game Over!)
      for (const b of crashBandits) {
        b.phase += dt * 16;
        const g = spilledGifts[b.targetGift];
        if (!b.carrying && g) {
          const dx = g.x - b.x;
          if (Math.abs(dx) < 18 && crashTimer > 0.25) {
            b.carrying = true;
            g.grabbedBy = b;
            b.vx = b.dir * -1 * 265;
            sfxYoink();
            addFloat(b.x, b.y - 54, b.shout, '#FCA5A5');
          } else {
            b.x += Math.sign(dx) * 265 * dt;
          }
        } else {
          b.x += b.vx * dt;
          if (g && b.carrying) {
            g.x = b.x;
            g.y = b.y - 44 + Math.sin(b.phase) * 3;
            g.rot = Math.sin(b.phase * 0.5) * 0.25;
          }
        }
      }

      if (mode === 'crashing' && crashTimer >= 2.05) {
        mode = 'gameover';
        hudEl.classList.add('hidden');
        gameOverOverlay.classList.remove('hidden');
      }
      return;
    }

    if (mode !== 'playing' || paused) return;

    const spd = gameSpeed();
    scrollX += spd * dt;
    santa.legPhase += dt * 13;

    // Gentle responsive gravity
    const gravity = Math.max(660, Math.min(890, H * 1.05));
    santa.vy = Math.min(470, santa.vy + gravity * dt);
    santa.y += santa.vy * dt;
    santa.tilt = Math.max(-0.34, Math.min(0.42, santa.vy / 650));

    const gy = groundY();
    if (santa.y < 68) { santa.y = 68; santa.vy = Math.max(0, santa.vy); } // P1-6: clear of HUD
    if (santa.y > gy - 18) { santa.y = gy - 18; triggerCrash(); return; }

    // Update obstacles & collision
    const sx = sleighX();
    // Generous hitbox centered on sleigh+Santa + compact fair reindeer head hitbox (P1-9)
    const boxes = [
      { x1: sx - 28, x2: sx + 22, y1: santa.y - 13, y2: santa.y + 11 },
      { x1: sx + 38, x2: sx + 62, y1: santa.y - 9, y2: santa.y + 7 }
    ];
    function anyBoxHits(ax1, ax2, ay1, ay2) {
      for (const b of boxes) {
        if (b.x2 > ax1 && b.x1 < ax2 && b.y2 > ay1 && b.y1 < ay2) return true;
      }
      return false;
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= spd * dt;

      // Puff smoke from chimneys & factories
      if (o.type === 'chimney' || o.type === 'factory') {
        o.smokeTimer -= dt;
        if (o.smokeTimer <= 0) {
          o.smokeTimer = o.type === 'factory' ? 0.12 : 0.24;
          smokePuffs.push({
            x: o.x + o.w * 0.5,
            y: gy - o.h,
            r: o.type === 'factory' ? 11 : 7,
            alpha: o.type === 'factory' ? 0.65 : 0.5,
            vx: -spd * 0.38 - 18,
            vy: -42 - Math.random() * 25,
            dark: o.type === 'factory'
          });
        }
      }

      const tcx = o.x + o.w * 0.5;
      // P0-2 / R2-2: 5-tier sloped hitboxes for mountain & pine (tight to visual triangle!)
      let hitBot = false;
      if (o.type === 'mountain' || o.type === 'pine') {
        const topY = gy - o.h;
        const tiers = 5;
        for (let t = 0; t < tiers; t++) {
          const y0 = topY + (o.h * (t / tiers)) + (t === 0 ? 12 : 0);
          const y1 = topY + (o.h * ((t + 1) / tiers));
          const frac = (t === 0) ? 0.14 : (t / tiers);
          const halfW = (o.w * 0.44) * frac;
          if (anyBoxHits(tcx - halfW, tcx + halfW, y0, y1)) { hitBot = true; break; }
        }
      } else if (o.type === 'pole') {
        // P1-10: Pole shaft + crossbar hitbox matching drawn geometry
        const topY = gy - o.h;
        hitBot = anyBoxHits(tcx - 6, tcx + 6, topY, gy) ||
                 anyBoxHits(o.x - 10, o.x + o.w + 10, topY + 14, topY + 22);
      } else {
        const ox1 = o.x + 8, ox2 = o.x + o.w - 8;
        const oy1 = gy - o.h + 6, oy2 = gy;
        hitBot = anyBoxHits(ox1, ox2, oy1, oy2);
      }

      // P0-1 / R2-1: Plane split into narrower cable column (±22px) + wider plane body (±33px)
      let hitTop = false;
      if (o.topType === 'plane') {
        const bodyTop = Math.max(0, o.topH - 36);
        hitTop = anyBoxHits(tcx - 22, tcx + 22, 0, bodyTop) ||
                 anyBoxHits(tcx - 33, tcx + 33, bodyTop, Math.max(0, o.topH - 10));
      } else {
        const thw = (o.topW * 0.5) - (o.topType === 'stormcloud' ? 16 : 12);
        hitTop = anyBoxHits(tcx - thw, tcx + thw, 0, Math.max(0, o.topH - 10));
      }

      if (hitBot || hitTop) {
        triggerCrash();
        return;
      }

      // P1-11: Score only after clearing the widest part of BOTH bottom & top obstacles
      const clearEdge = Math.max(o.x + o.w, tcx + o.topW * 0.5);
      if (!o.passed && clearEdge < sx - 24) {
        o.passed = true;
        gatesPassed++;
        score += 1;
        hudScoreEl.textContent = String(score);
        sfxPass();
        addFloat(sx, santa.y - 34, '+1', '#FDE047');

        const nextSt = currentStage();
        if (nextSt > stage) {
          stage = nextSt;
          if (hudStageEl) hudStageEl.textContent = String(stage);
          sfxStageUp();
          burstSparkles(sx, santa.y, stage === 2 ? '#38BDF8' : '#FDE047', 22);
          addFloat(
            W * 0.5,
            Math.max(110, H * 0.22),
            stage === 2 ? 'STAGE 2: HOVER CAR!' : 'STAGE 3: VINTAGE PLANE!',
            stage === 2 ? '#7DD3FC' : '#FDE047'
          );
        } else if (stage === 3 && gatesPassed === 25) {
          addFloat(W * 0.5, Math.max(110, H * 0.22), '🔥 TURBO FINAL 5!', '#FCA5A5');
          shakeTime = 0.22;
        } else if (stage === 3 && gatesPassed === 30) {
          sfxStageUp();
          burstSparkles(sx, santa.y, '#FDE047', 30);
          addFloat(W * 0.5, Math.max(110, H * 0.22), '👑 MASTER PILOT! ENDLESS!', '#4ADE80');
        }
      }

      if (clearEdge < -120) obstacles.splice(i, 1);
    }

    const rightmost = obstacles.length ? obstacles[obstacles.length - 1].x : 0;
    if (rightmost < W + 120) spawnObstacle(Math.max(W + 100, rightmost + obstacleGap() + Math.random() * 90));

    // Update cheering kids & automatic arcing gift drops!
    for (let i = kids.length - 1; i >= 0; i--) {
      const k = kids[i];
      k.x -= spd * dt;
      if (!k.giftSent && Math.abs(k.x - (sx + 25)) < 42) {
        k.giftSent = true;
        flyingGifts.push({
          x: sx - 16, y: santa.y + 4,
          targetKid: k, colorIdx: giftsDelivered % GIFT_COLORS.length,
          rot: 0, progress: 0, startX: sx - 16, startY: santa.y + 4
        });
      }
      if (k.happyTimer > 0) {
        k.happyTimer = Math.max(0, k.happyTimer - dt);
        k.jumpY = Math.abs(Math.sin(k.happyTimer * 16)) * 12;
      }
      if (k.x < -120) kids.splice(i, 1);
    }

    for (let i = flyingGifts.length - 1; i >= 0; i--) {
      const g = flyingGifts[i];
      g.progress += dt * 1.9;
      g.rot += dt * 7;
      const tx = g.targetKid.x;
      const ty = gy - 22;
      const t = Math.min(1, g.progress);
      g.x = g.startX + (tx - g.startX) * t;
      g.y = g.startY + (ty - g.startY) * t - Math.sin(t * Math.PI) * 58;
      if (t >= 1) {
        giftsDelivered++;
        score += 2;
        hudScoreEl.textContent = String(score);
        hudGiftsEl.textContent = String(giftsDelivered);
        g.targetKid.happyTimer = 1.2;
        sfxGiftDelivered();
        burstSparkles(tx, ty, '#FDE047', 12);
        addFloat(tx, ty - 34, '🎁 +2 GIFT!', '#4ADE80');
        flyingGifts.splice(i, 1);
      }
    }
  }

  // ---- Drawing Helpers ----
  function drawGiftBox(x, y, size, colorIdx, rot = 0) {
    const [boxCol, ribCol] = GIFT_COLORS[colorIdx % GIFT_COLORS.length];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = boxCol;
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.fillStyle = ribCol;
    ctx.fillRect(-size * 0.14, -size / 2, size * 0.28, size);
    ctx.fillRect(-size / 2, -size * 0.14, size, size * 0.28);
    // Tiny bow on top
    ctx.beginPath();
    ctx.arc(-size * 0.18, -size / 2 - 2, size * 0.14, 0, Math.PI * 2);
    ctx.arc(size * 0.18, -size / 2 - 2, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHoverCar(cx, cy, tilt, legPhase) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt * 0.85);

    // 4 downward cold-gas / neon thruster jets under the 4 wheels!
    const jetPositions = [-30, -18, 22, 34];
    for (let i = 0; i < jetPositions.length; i++) {
      const jx = jetPositions[i];
      const jetLen = 20 + Math.sin(legPhase * 2.4 + i * 1.3) * 6;
      const g = ctx.createLinearGradient(jx, 14, jx, 14 + jetLen);
      g.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
      g.addColorStop(0.45, 'rgba(56, 189, 248, 0.78)');
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(jx - 5, 13);
      ctx.lineTo(jx + 5, 13);
      ctx.lineTo(jx + 2.5, 13 + jetLen);
      ctx.lineTo(jx - 2.5, 13 + jetLen);
      ctx.closePath();
      ctx.fill();
    }

    // Stacked gifts strapped on rear deck
    drawGiftBox(-28, -10, 12, 0, -0.1);
    drawGiftBox(-18, -12, 11, 1, 0.08);
    drawGiftBox(-23, -21, 10, 2, -0.06);

    // Sleek futuristic angular wedge car body (silver / icy steel)
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.moveTo(-42, 8);
    ctx.lineTo(44, 8);
    ctx.lineTo(48, 0);
    ctx.lineTo(22, -6);
    ctx.lineTo(4, -18);
    ctx.lineTo(-14, -14);
    ctx.lineTo(-40, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Tinted canopy glass + Santa inside!
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(-8, -12);
    ctx.lineTo(4, -16);
    ctx.lineTo(18, -6);
    ctx.lineTo(-8, -6);
    ctx.closePath();
    ctx.fill();
    // Santa hat peeking through cockpit
    ctx.fillStyle = '#EF4444';
    ctx.beginPath(); ctx.arc(2, -14, 5.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(-3, -17, 2.2, 0, Math.PI * 2); ctx.fill();

    // Glowing front light bar + red rear tail light
    ctx.fillStyle = '#7DD3FC';
    ctx.fillRect(42, -2, 6, 4);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-43, -2, 5, 4);

    // 4 low-profile hover wheels (rear pair slightly offset for 3D depth)
    for (const wx of [-24, 28]) {
      ctx.fillStyle = '#1E293B';
      ctx.beginPath(); ctx.arc(wx, 10, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(wx, 10, 4, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawVintagePlane(cx, cy, tilt, legPhase) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt * 0.9);

    // White smoke puff trail behind tail
    ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
    ctx.beginPath();
    ctx.arc(-50, 0, 5 + Math.sin(legPhase) * 2, 0, Math.PI * 2);
    ctx.arc(-62, Math.sin(legPhase * 0.6) * 4, 4, 0, Math.PI * 2);
    ctx.fill();

    // Gifts tucked behind cockpit
    drawGiftBox(-16, -12, 11, 0, -0.08);
    drawGiftBox(-26, -9, 10, 1, -0.15);

    // Tail fin (red & gold)
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(-36, 0);
    ctx.lineTo(-42, -20);
    ctx.lineTo(-28, -18);
    ctx.lineTo(-24, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#F0B90B';
    ctx.fillRect(-38, -14, 12, 3);

    // Classic vintage fuselage with round cowling nose
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(-38, -2);
    ctx.quadraticCurveTo(0, -14, 34, -12);
    ctx.arc(34, 0, 12, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-38, 6);
    ctx.closePath();
    ctx.fill();

    // Gold racing stripe
    ctx.fillStyle = '#F0B90B';
    ctx.fillRect(-34, 0, 68, 4);

    // Round brass engine cowling ring
    ctx.fillStyle = '#D97706';
    ctx.beginPath(); ctx.ellipse(38, 0, 6, 12, 0, 0, Math.PI * 2); ctx.fill();

    // Biplane wing struts + upper/lower wings
    ctx.strokeStyle = '#78350F'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(4, -12); ctx.lineTo(6, -24); ctx.moveTo(14, -12); ctx.lineTo(16, -24); ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(-6, -26, 30, 5);
    ctx.fillRect(-4, 6, 26, 4);

    // Santa pilot with fluttering green scarf
    ctx.strokeStyle = '#22C55E'; ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.quadraticCurveTo(-18, -14 + Math.sin(legPhase * 1.4) * 5, -28, -9 + Math.cos(legPhase) * 4);
    ctx.stroke();
    ctx.fillStyle = '#FED7AA';
    ctx.beginPath(); ctx.arc(2, -16, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.ellipse(5, -13, 4.5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath(); ctx.moveTo(-4, -19); ctx.lineTo(8, -19); ctx.lineTo(-2, -28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(-3, -28, 2.5, 0, Math.PI * 2); ctx.fill();

    // Round nose spinning wooden propeller!
    const propH = 22 + Math.sin(legPhase * 3.8) * 14;
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(46, -propH);
    ctx.lineTo(46, propH);
    ctx.stroke();
    ctx.fillStyle = '#F0B90B';
    ctx.beginPath(); ctx.arc(46, 0, 4, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }

  function drawVehicle(cx, cy, tilt, legPhase) {
    if (stage === 2) drawHoverCar(cx, cy, tilt, legPhase);
    else if (stage === 3) drawVintagePlane(cx, cy, tilt, legPhase);
    else drawSantaSleigh(cx, cy, tilt, legPhase);
  }

  function drawSantaSleigh(cx, cy, tilt, legPhase) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    // Reins rope from sleigh to reindeer
    ctx.strokeStyle = '#F0B90B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(10, -2);
    ctx.quadraticCurveTo(32, 6, 48, -4);
    ctx.stroke();

    // --- Reindeer in front ---
    ctx.save();
    ctx.translate(52, -2);
    const legSwing = Math.sin(legPhase) * 7;
    // Legs
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, 6); ctx.lineTo(-12 - legSwing, 17);
    ctx.moveTo(-2, 6); ctx.lineTo(-2 + legSwing, 17);
    ctx.moveTo(8, 5); ctx.lineTo(14 + legSwing, 16);
    ctx.moveTo(12, 5); ctx.lineTo(10 - legSwing, 16);
    ctx.stroke();
    // Body
    ctx.fillStyle = '#92400E';
    ctx.beginPath(); ctx.ellipse(2, 1, 14, 8, -0.08, 0, Math.PI * 2); ctx.fill();
    // Tail
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath(); ctx.arc(-12, -2, 3, 0, Math.PI * 2); ctx.fill();
    // Neck & head
    ctx.fillStyle = '#92400E';
    ctx.beginPath(); ctx.moveTo(10, -3); ctx.lineTo(19, -12); ctx.lineTo(25, -8); ctx.lineTo(14, 3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(21, -11, 7, 5, 0.12, 0, Math.PI * 2); ctx.fill();
    // Antlers
    ctx.strokeStyle = '#D6D3D1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, -15); ctx.lineTo(14, -24); ctx.moveTo(16, -20); ctx.lineTo(19, -23);
    ctx.moveTo(21, -15); ctx.lineTo(24, -24); ctx.moveTo(22.5, -20); ctx.lineTo(26, -21);
    ctx.stroke();
    // Glowing red nose!
    ctx.fillStyle = '#EF4444';
    ctx.shadowColor = '#EF4444'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(28, -10, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();

    // --- Stacked Gift Boxes in back of sleigh ---
    drawGiftBox(-26, -12, 13, 0, -0.14);
    drawGiftBox(-17, -14, 12, 1, 0.1);
    drawGiftBox(-22, -24, 11, 2, -0.08);
    drawGiftBox(-34, -8, 11, 3, -0.2);

    // --- Gold Sleigh Runners ---
    ctx.strokeStyle = '#F0B90B';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-36, 15); ctx.lineTo(18, 15);
    ctx.quadraticCurveTo(28, 15, 29, 6);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, 15); ctx.lineTo(-22, 8);
    ctx.moveTo(6, 15); ctx.lineTo(6, 8);
    ctx.stroke();

    // --- Red Sleigh Body ---
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(-34, 8);
    ctx.lineTo(16, 8);
    ctx.quadraticCurveTo(24, 8, 22, -4);
    ctx.lineTo(10, -3);
    ctx.lineTo(-10, -2);
    ctx.lineTo(-32, -8);
    ctx.quadraticCurveTo(-38, -2, -34, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F0B90B';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // --- Santa ---
    // Fluttering scarf
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-3, -10);
    ctx.quadraticCurveTo(-14, -10 + Math.sin(legPhase) * 4, -22, -6 + Math.cos(legPhase) * 3);
    ctx.stroke();
    // Suit torso
    ctx.fillStyle = '#B91C1C';
    ctx.beginPath(); ctx.ellipse(-1, -8, 9, 10, 0.1, 0, Math.PI * 2); ctx.fill();
    // Head
    ctx.fillStyle = '#FED7AA';
    ctx.beginPath(); ctx.arc(1, -20, 6.5, 0, Math.PI * 2); ctx.fill();
    // Fluffy white beard
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.ellipse(4, -16, 5.5, 4.5, 0.1, 0, Math.PI * 2); ctx.fill();
    // Santa hat
    ctx.fillStyle = '#EF4444';
    ctx.beginPath(); ctx.moveTo(-6, -23); ctx.lineTo(8, -23); ctx.lineTo(-4, -33); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-6, -24, 14, 3);
    ctx.beginPath(); ctx.arc(-5, -33, 2.8, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }

  function drawObstacle(o, gy) {
    const cx = o.x + o.w * 0.5;
    const topY = gy - o.h;

    if (o.type === 'pine') {
      // Trunk
      ctx.fillStyle = '#5C3A21';
      ctx.fillRect(cx - 6, gy - 18, 12, 18);
      // 3 snowy evergreen tiers
      const tiers = 3;
      for (let t = 0; t < tiers; t++) {
        const yB = gy - 14 - t * (o.h - 22) * 0.28;
        const yT = topY + (tiers - 1 - t) * (o.h - 24) * 0.22;
        const halfW = (o.w * 0.52) * (1 - t * 0.2);
        ctx.fillStyle = t % 2 === 0 ? '#15803D' : '#16A34A';
        ctx.beginPath(); ctx.moveTo(cx - halfW, yB); ctx.lineTo(cx + halfW, yB); ctx.lineTo(cx, yT); ctx.closePath(); ctx.fill();
        // Snow dusting tip
        ctx.fillStyle = 'rgba(248,250,252,0.85)';
        ctx.beginPath(); ctx.moveTo(cx - halfW * 0.42, yT + (yB - yT) * 0.34); ctx.lineTo(cx + halfW * 0.42, yT + (yB - yT) * 0.34); ctx.lineTo(cx, yT); ctx.closePath(); ctx.fill();
      }
      // Twinkling lights
      const bulbColors = ['#EF4444', '#FDE047', '#38BDF8'];
      for (let b = 0; b < 5; b++) {
        const by = topY + 26 + b * ((o.h - 46) / 5);
        const bx = cx + (b % 2 === 0 ? -1 : 1) * (8 + b * 2.6);
        const blink = (Math.sin(elapsed * 5 + b * 1.7) + 1) * 0.5;
        ctx.fillStyle = bulbColors[b % 3];
        ctx.globalAlpha = 0.45 + blink * 0.55;
        ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Gold star on top
      ctx.fillStyle = '#FDE047';
      ctx.beginPath(); ctx.arc(cx, topY, 6, 0, Math.PI * 2); ctx.fill();
    } else if (o.type === 'chimney') {
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(o.x + 6, topY + 10, o.w - 12, o.h - 10);
      // Brick stripes
      ctx.strokeStyle = 'rgba(254,226,226,0.22)';
      ctx.lineWidth = 1.5;
      for (let y = topY + 24; y < gy; y += 16) {
        ctx.beginPath(); ctx.moveTo(o.x + 6, y); ctx.lineTo(o.x + o.w - 6, y); ctx.stroke();
      }
      // Rim + snow cap
      ctx.fillStyle = '#7F1D1D';
      ctx.fillRect(o.x, topY + 2, o.w, 12);
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(cx, topY + 2, o.w * 0.52, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.type === 'mountain') {
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.moveTo(o.x, gy); ctx.lineTo(o.x + o.w, gy); ctx.lineTo(cx, topY); ctx.closePath(); ctx.fill();
      // Lit right ridge
      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.moveTo(cx, topY); ctx.lineTo(o.x + o.w, gy); ctx.lineTo(cx + 8, gy); ctx.closePath(); ctx.fill();
      // Crisp snow peak
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(cx, topY);
      ctx.lineTo(cx - o.w * 0.24, topY + o.h * 0.34);
      ctx.lineTo(cx - o.w * 0.06, topY + o.h * 0.28);
      ctx.lineTo(cx + o.w * 0.08, topY + o.h * 0.38);
      ctx.lineTo(cx + o.w * 0.25, topY + o.h * 0.33);
      ctx.closePath(); ctx.fill();
    } else if (o.type === 'pole') {
      ctx.fillStyle = '#78350F';
      ctx.fillRect(cx - 5, topY, 10, o.h);
      // Crossbars
      ctx.fillRect(o.x - 10, topY + 14, o.w + 20, 6);
      ctx.fillRect(o.x - 4, topY + 32, o.w + 8, 5);
      // Insulator dots + wires
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(o.x - 6, topY + 12, 3, 0, Math.PI * 2);
      ctx.arc(o.x + o.w + 6, topY + 12, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(203,213,225,0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(o.x - 6, topY + 12);
      ctx.quadraticCurveTo(o.x - 50, topY + 38, o.x - 95, topY + 20);
      ctx.stroke();
    } else if (o.type === 'factory') {
      // Tall industrial smokestack with red/white warning stripes
      const steps = 6;
      const sh = o.h / steps;
      for (let s = 0; s < steps; s++) {
        const y0 = topY + s * sh;
        const t = s / steps;
        const tw = o.w * (0.58 + t * 0.36);
        ctx.fillStyle = s % 2 === 0 ? '#DC2626' : '#E2E8F0';
        ctx.fillRect(cx - tw / 2, y0, tw, sh + 1);
      }
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(cx - o.w * 0.32, topY - 4, o.w * 0.64, 7);
    } else if (o.type === 'bandit') {
      // Sneaky cartoon bandit perched on a wooden crate!
      const crateH = Math.max(30, o.h - 46);
      ctx.fillStyle = '#7C2D12';
      ctx.fillRect(o.x + 4, gy - crateH, o.w - 8, crateH);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.strokeRect(o.x + 4, gy - crateH, o.w - 8, crateH);
      drawBanditChar(cx, gy - crateH, elapsed * 6, false);
    }

    // ---- Draw paired TOP obstacle hanging/flying from sky ----
    drawTopObstacle(o, cx);
  }

  function drawTopObstacle(o, cx) {
    const botY = o.topH;
    const tw = o.topW;

    if (o.topType === 'ufo') {
      // P0-1: Bright, unmistakable glowing tractor beam pillar from ceiling down to UFO!
      const beam = ctx.createLinearGradient(cx, 0, cx, botY);
      beam.addColorStop(0, 'rgba(34, 197, 94, 0.58)');
      beam.addColorStop(1, 'rgba(34, 197, 94, 0.28)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(cx - tw * 0.34, 0); ctx.lineTo(cx + tw * 0.34, 0);
      ctx.lineTo(cx + tw * 0.44, botY - 8); ctx.lineTo(cx - tw * 0.44, botY - 8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();

      const uy = botY - 22;
      // Glass dome
      ctx.fillStyle = '#7DD3FC';
      ctx.beginPath(); ctx.arc(cx, uy - 4, 17, Math.PI, 0); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(cx - 6, uy - 11, 4, 0, Math.PI * 2); ctx.fill();
      // Metallic saucer body
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath(); ctx.ellipse(cx, uy + 2, tw * 0.48, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.ellipse(cx, uy + 6, tw * 0.4, 6, 0, 0, Math.PI * 2); ctx.fill();
      // Blinking rim lights
      for (let i = -2; i <= 2; i++) {
        const blink = (Math.sin(elapsed * 8 + i * 1.4) + 1) * 0.5;
        ctx.fillStyle = i % 2 === 0 ? '#4ADE80' : '#FDE047';
        ctx.globalAlpha = 0.45 + blink * 0.55;
        ctx.beginPath(); ctx.arc(cx + i * 12, uy + 2, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (o.topType === 'plane') {
      // P0-1: Clearly visible solid steel drop-column + dual hazard cables down to plane
      ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
      ctx.fillRect(cx - tw * 0.28, 0, tw * 0.56, Math.max(0, botY - 26));
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - tw * 0.22, 0); ctx.lineTo(cx - tw * 0.22, botY - 26);
      ctx.moveTo(cx + tw * 0.22, 0); ctx.lineTo(cx + tw * 0.22, botY - 26);
      ctx.stroke();
      // Hazard pennant stripes along cables
      ctx.fillStyle = '#EF4444';
      for (let py0 = 10; py0 < botY - 34; py0 += 28) {
        ctx.fillRect(cx - tw * 0.24, py0, tw * 0.48, 6);
      }

      const py = botY - 24;
      // Wing / tail fuselage (facing left toward Santa)
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath(); ctx.ellipse(cx, py, tw * 0.42, 12, 0, 0, Math.PI * 2); ctx.fill();
      // Red racing stripe
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(cx - tw * 0.3, py - 2, tw * 0.6, 5);
      // Tail fin
      ctx.fillStyle = '#B91C1C';
      ctx.beginPath(); ctx.moveTo(cx + tw * 0.26, py - 4); ctx.lineTo(cx + tw * 0.44, py - 22); ctx.lineTo(cx + tw * 0.42, py - 2); ctx.closePath(); ctx.fill();
      // Cockpit window
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath(); ctx.ellipse(cx - 12, py - 6, 11, 6, -0.1, Math.PI, 0); ctx.fill();
      // Spinning nose propeller
      const propH = 14 + Math.sin(elapsed * 42) * 10;
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - tw * 0.44, py - propH); ctx.lineTo(cx - tw * 0.44, py + propH); ctx.stroke();
      // Warning blinker
      ctx.fillStyle = (Math.floor(elapsed * 6) % 2 === 0) ? '#EF4444' : '#FDE047';
      ctx.beginPath(); ctx.arc(cx + tw * 0.4, py - 20, 3.2, 0, Math.PI * 2); ctx.fill();
    } else if (o.topType === 'skybandit') {
      // P0-1: Solid visible ladder/rope pillar down to bandit
      const ropeEnd = Math.max(46, botY - 58);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.fillRect(cx - 16, 0, 32, ropeEnd);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 12, 0); ctx.lineTo(cx - 12, ropeEnd);
      ctx.moveTo(cx + 12, 0); ctx.lineTo(cx + 12, ropeEnd);
      ctx.stroke();
      ctx.lineWidth = 2.5;
      for (let ry = 12; ry < ropeEnd; ry += 18) {
        ctx.beginPath(); ctx.moveTo(cx - 12, ry); ctx.lineTo(cx + 12, ry); ctx.stroke();
      }

      // Bandit suspended on rope
      drawBanditChar(cx, ropeEnd + 42, elapsed * 5, false);

      // Long metal gift-snatching hook pole sticking DOWN below bandit!
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(cx + 10, ropeEnd + 18); ctx.lineTo(cx + 6, botY - 4); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 1, botY - 4, 6, 0, Math.PI, false); ctx.stroke();
    } else if (o.topType === 'stormcloud') {
      // Tall snowy pillar of icicle cloud hanging from sky
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - tw * 0.34, 0, tw * 0.68, Math.max(10, botY - 26));
      // Fluffy dark cloud puffs at bottom
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(cx - 24, botY - 24, 22, 0, Math.PI * 2);
      ctx.arc(cx, botY - 28, 26, 0, Math.PI * 2);
      ctx.arc(cx + 24, botY - 24, 22, 0, Math.PI * 2);
      ctx.fill();
      // Sharp glowing cyan icicles pointing downward
      ctx.fillStyle = '#BAE6FD';
      for (let i = -2; i <= 2; i++) {
        const ix = cx + i * 14;
        ctx.beginPath();
        ctx.moveTo(ix - 5, botY - 16);
        ctx.lineTo(ix + 5, botY - 16);
        ctx.lineTo(ix, botY + (i % 2 === 0 ? 0 : -6));
        ctx.closePath(); ctx.fill();
      }
      // Subtle yellow lightning blink inside cloud
      if (Math.sin(elapsed * 7 + o.x * 0.05) > 0.88) {
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx - 2, botY - 34); ctx.lineTo(cx + 5, botY - 20); ctx.lineTo(cx - 3, botY - 18); ctx.lineTo(cx + 3, botY - 5);
        ctx.stroke();
      }
    }
  }

  function drawBanditChar(x, feetY, phase, carrying) {
    const bounce = Math.abs(Math.sin(phase)) * 4;
    ctx.save();
    ctx.translate(x, feetY - bounce);
    // Legs
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-5, -12); ctx.lineTo(-7 + Math.sin(phase) * 5, 0);
    ctx.moveTo(5, -12); ctx.lineTo(7 - Math.sin(phase) * 5, 0);
    ctx.stroke();
    // Black/white striped torso
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-10, -30, 20, 19);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-10, -25, 20, 4);
    ctx.fillRect(-10, -17, 20, 4);
    // Arms (raised if carrying stolen gift!)
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3.5;
    if (carrying) {
      ctx.beginPath(); ctx.moveTo(-9, -26); ctx.lineTo(-10, -40); ctx.moveTo(9, -26); ctx.lineTo(10, -40); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-9, -25); ctx.lineTo(-16, -18); ctx.moveTo(9, -25); ctx.lineTo(16, -18); ctx.stroke();
    }
    // Head + eye mask + beanie
    ctx.fillStyle = '#FDBA74';
    ctx.beginPath(); ctx.arc(0, -37, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-8, -40, 16, 5);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(-3, -37.5, 1.5, 0, Math.PI * 2); ctx.arc(3, -37.5, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath(); ctx.arc(0, -42, 7.5, Math.PI, 0); ctx.fill();
    ctx.restore();
  }

  function drawKidAndCottage(k, gy) {
    // Cozy tiny cottage behind kid
    ctx.fillStyle = '#334155';
    ctx.fillRect(k.x + 14, gy - 32, 34, 32);
    ctx.fillStyle = '#7F1D1D';
    ctx.beginPath(); ctx.moveTo(k.x + 10, gy - 32); ctx.lineTo(k.x + 52, gy - 32); ctx.lineTo(k.x + 31, gy - 50); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(k.x + 24, gy - 22, 12, 12);

    // Cute waving kid!
    const ky = gy - k.jumpY;
    ctx.fillStyle = k.shirtColor;
    ctx.fillRect(k.x - 6, ky - 20, 12, 14);
    ctx.fillStyle = '#FED7AA';
    ctx.beginPath(); ctx.arc(k.x, ky - 26, 6, 0, Math.PI * 2); ctx.fill();
    // Tiny wave arms
    ctx.strokeStyle = k.shirtColor;
    ctx.lineWidth = 2.8;
    const wave = Math.sin(elapsed * 9 + k.x * 0.02) * 5;
    ctx.beginPath();
    ctx.moveTo(-6 + k.x, ky - 18); ctx.lineTo(-12 + k.x, ky - 26 + wave);
    ctx.moveTo(6 + k.x, ky - 18); ctx.lineTo(12 + k.x, ky - 26 - wave);
    ctx.stroke();
    // Legs
    ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(k.x - 3, ky - 6); ctx.lineTo(k.x - 3, ky); ctx.moveTo(k.x + 3, ky - 6); ctx.lineTo(k.x + 3, ky); ctx.stroke();
  }

  // ---- Main Render ----
  function render() {
    ctx.save();
    if (shakeTime > 0) ctx.translate((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);

    const gy = groundY();

    // Cached Arctic twilight sky gradient (P2-14)
    if (!cachedSky) rebuildSky();
    ctx.fillStyle = cachedSky;
    ctx.fillRect(0, 0, W, H);

    // Twinkling stars
    for (const st of stars) {
      const tw = (Math.sin(elapsed * 2.5 + st.phase) + 1) * 0.5;
      ctx.globalAlpha = 0.35 + tw * 0.6;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(st.x * W, st.y * H, st.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Glowing moon
    const mx = W * 0.82, my = H * 0.16;
    const moonGlow = ctx.createRadialGradient(mx, my, 12, mx, my, 92);
    moonGlow.addColorStop(0, 'rgba(254, 249, 195, 0.55)');
    moonGlow.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath(); ctx.arc(mx, my, 92, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.fill();

    // Distant parallax snowy mountains
    ctx.fillStyle = '#142947';
    ctx.beginPath(); ctx.moveTo(0, gy);
    const step = 150;
    const off = (scrollX * 0.22) % step;
    for (let x = -step; x <= W + step; x += step) {
      const px = x - off;
      const peak = 55 + ((Math.floor((x + scrollX * 0.22) / step) * 37) & 63);
      ctx.lineTo(px + step * 0.5, gy - peak);
      ctx.lineTo(px + step, gy);
    }
    ctx.lineTo(W, gy); ctx.closePath(); ctx.fill();

    // Smoke puffs behind obstacles
    for (const p of smokePuffs) {
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.dark ? '#64748B' : '#E2E8F0';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Cheering kids + cottages
    for (const k of kids) drawKidAndCottage(k, gy);

    // Obstacles
    for (const o of obstacles) drawObstacle(o, gy);

    // Crisp snowy ground strip
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(0, gy, W, H - gy);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, gy, W, 10);

    // Flying gifts arcing down to kids
    for (const g of flyingGifts) {
      drawGiftBox(g.x, g.y, 16, g.colorIdx, g.rot);
    }

    // Santa vehicle (Reindeer Sleigh -> Hover Car w/ 4 jets -> Vintage Biplane!)
    if (mode === 'crashing' || mode === 'gameover') {
      drawVehicle(santa.crashX, santa.crashY, santa.crashRot, 0);
      for (const g of spilledGifts) drawGiftBox(g.x, g.y, 14, g.colorIdx, g.rot);
      for (const b of crashBandits) drawBanditChar(b.x, b.y, b.phase, b.carrying);
    } else {
      drawVehicle(sleighX(), santa.y, santa.tilt, santa.legPhase);
    }

    // Sparkles
    for (const sp of sparkles) {
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score / gift / bandit shout text
    ctx.textAlign = 'center';
    for (const ft of floatTexts) {
      ctx.globalAlpha = Math.max(0, ft.alpha);
      ctx.fillStyle = ft.color;
      ctx.font = '900 18px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Falling snow batched in a single path for smooth performance (P2-14)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    for (const s of snowflakes) {
      const sr = s.r * (0.8 + snowGust * 0.3);
      ctx.moveTo(s.x + sr, s.y);
      ctx.arc(s.x, s.y, sr, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.restore();
  }

  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.035, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  updateMuteUI();
  startBestEl.textContent = String(bestScore);
  hudBestEl.textContent = String(bestScore);
  resetGame();
  requestAnimationFrame(loop);
})();
