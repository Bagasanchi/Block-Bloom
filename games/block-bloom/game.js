/* Block Bloom: place garden blocks on an 8x8 bed, fill rows or columns and they bloom into flowers. */
(function () {
  'use strict';
  const C = Core; let ctx;
  const F = 'Fredoka';
  const DICT = { en: {
    title: 'Block Bloom', play: 'Play', cont: 'Continue', newGame: 'New game', best: 'Best', score: 'Score', season: 'Season',
    tut1: 'Drag a block onto the garden bed', tut2: 'Fill a whole row or column to make it bloom', tut1m: 'Drag a block onto the garden bed',
    noRoom: 'No room left!', fresh: 'Watch ad: 3 small blocks', finish: 'Finish', again: 'Play again', home: 'Home', newBest: 'New best!', paused: 'Paused', resume: 'Resume', restart: 'Restart',
    blooms: 'Flowers grown', reached: 'Reached {s}', combo: 'Combo x{n}', great: 'Great!', superb: 'Superb!', amazing: 'Amazing!',
    s0: 'Spring', s1: 'Summer', s2: 'Autumn', s3: 'Winter', s4: 'Moonlight', s5: 'Starfall',
  } };
  const COLORS = ['#ff6b5e', '#ffc23d', '#6cc24a', '#45b4e8', '#a46fe0', '#ff7eb6', '#2ec4b6'];
  const PETALS = [['#ff9db8', '#fff1a8'], ['#ffd25e', '#ff8a3d'], ['#ffffff', '#ffd23d'], ['#b9a2ff', '#fff1a8'], ['#ff6b8b', '#ffe066'], ['#7fd3ff', '#ffffff']];
  const SEASONS = [
    { bg: ['#d8f2c2', '#86cb7d'], frame: '#8a5a3b', soil: '#70492f', cell: '#7d5536', accent: '#4f9a3c' },
    { bg: ['#fff0b3', '#f7b267'], frame: '#93603c', soil: '#76492c', cell: '#845335', accent: '#e07a2b' },
    { bg: ['#ffd3a8', '#d26c45'], frame: '#6e4228', soil: '#5d3822', cell: '#6b412a', accent: '#b8462b' },
    { bg: ['#e6f3fb', '#94bfdc'], frame: '#7a6a62', soil: '#5f5560', cell: '#6c616d', accent: '#4f87b5' },
    { bg: ['#4a4f96', '#1d2050'], frame: '#4d3a5f', soil: '#2f2747', cell: '#3a3156', accent: '#9c8cff' },
    { bg: ['#2b1d4f', '#0d0b24'], frame: '#3d2c58', soil: '#211a38', cell: '#2a2245', accent: '#ffcf5a' },
  ];
  const SEASON_AT = [0, 1200, 3000, 5500, 8500, 12500];
  // shapes as cell lists; weight tiers: 0 easy, 1 medium, 2 hard
  const SH = [
    [[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]], [[1, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[1, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [0, 1], [0, 2], [1, 1]], [[1, 0], [1, 1], [1, 2], [0, 1]],
    [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [2, 0], [0, 1]], [[0, 0], [1, 0], [1, 1], [1, 2]], [[2, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[1, 0], [2, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], [[2, 0], [2, 1], [0, 2], [1, 2], [2, 2]],
    [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]],
  ];
  const TIER = SH.map((s) => (s.length <= 3 ? 0 : s.length <= 4 ? 1 : 2));
  const N = 8;
  let S = {}; // runtime state
  let L = {}; // layout
  const btn = {};

  function seasonFor(score) { let s = 0; for (let i = 0; i < SEASON_AT.length; i++) if (score >= SEASON_AT[i]) s = i; return s; }
  function shapeSize(sh) { let w = 0, h = 0; for (const [x, y] of sh) { w = Math.max(w, x + 1); h = Math.max(h, y + 1); } return { w, h }; }
  function fits(board, sh, cx, cy) { for (const [x, y] of sh) { const X = cx + x, Y = cy + y; if (X < 0 || Y < 0 || X >= N || Y >= N || board[Y * N + X]) return false; } return true; }
  function anyFit(board, sh) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(board, sh, x, y)) return true; return false; }
  function pickShape(season, small) {
    const w = small ? [1, 0.25, 0] : [[1, 0.9, 0.25], [0.9, 1, 0.4], [0.8, 1, 0.55], [0.7, 1, 0.7], [0.6, 1, 0.85], [0.55, 1, 1]][season];
    let tot = 0; const ws = SH.map((s, i) => { const v = w[TIER[i]] * (small && s.length > 3 ? 0 : 1); tot += v; return v; });
    let r = Math.random() * tot; for (let i = 0; i < SH.length; i++) { r -= ws[i]; if (r <= 0) return i; } return 0;
  }
  function newTray(small) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const t = [0, 1, 2].map(() => ({ s: pickShape(S.season, small), c: Math.floor(Math.random() * COLORS.length), used: false, x: 0, y: 0, k: 0 }));
      if (t.some((p) => anyFit(S.board, SH[p.s]))) return t;
    }
    return [0, 1, 2].map(() => ({ s: 0, c: Math.floor(Math.random() * COLORS.length), used: false, x: 0, y: 0, k: 0 }));
  }

  function freshGame() {
    S.board = new Array(N * N).fill(0); S.score = 0; S.startBest = S.best; S.shown = 0; S.combo = 0; S.season = 0; S.revived = false; S.cleared = 0;
    S.tray = newTray(false); popTray(); S.screen = 'play'; S.over = null; S.flowers = []; S.clearFx = [];
    C.msg('level_started', { level: '1' }); saveGame();
  }
  function popTray() { S.tray.forEach((p, i) => { p.k = 0; C.tween(p, { k: 1 }, 0.35, C.ease.outBack, i * 0.06); }); }
  function saveGame() { C.save.game = S.screen === 'play' ? { b: S.board, t: S.tray.map((p) => [p.s, p.c, p.used ? 1 : 0]), sc: S.score, cb: S.combo, rv: S.revived, cl: S.cleared, sb: S.startBest } : null; C.save.best = S.best; C.save.blooms = S.blooms; C.save.tut = S.tutDone; C.persist(); }
  function resumeGame() { const g = C.save.game; S.board = g.b.slice(); S.tray = g.t.map(([s, c, u]) => ({ s, c, used: !!u, x: 0, y: 0, k: 1 })); S.score = g.sc; S.shown = g.sc; S.startBest = g.sb ?? S.best; S.combo = g.cb || 0; S.revived = !!g.rv; S.cleared = g.cl || 0; S.season = seasonFor(S.score); S.screen = 'play'; S.over = null; S.flowers = []; S.clearFx = []; if (S.tray.every((p) => p.used)) { S.tray = newTray(false); popTray(); } C.msg('level_started', { level: String(S.season + 1) }); Core.after(0.4, checkOver); }

  // ---------- layout ----------
  function layout(W, H) { if (!btn.sound) return;
    const hh = C.clamp(Math.min(W, H) * 0.13, 52, 84); const pad = Math.min(W, H) * 0.03;
    const bsV = Math.min(W * 0.94, (H - hh - pad * 3) / 1.34); const bsH = Math.min(H - hh - pad * 2, (W - pad * 3) / 1.45);
    L.hh = hh; L.pad = pad;
    if (bsV >= bsH * 0.92) { L.mode = 'v'; L.bs = bsV; L.bx = (W - bsV) / 2; L.by = hh + pad + Math.max(0, (H - hh - pad * 3 - bsV * 1.34) * 0.4); L.trayRect = { x: L.bx, y: L.by + bsV + pad, w: bsV, h: bsV * 0.3 }; }
    else { L.mode = 'h'; L.bs = bsH; L.bx = pad + (W - pad * 3 - bsH * 1.45) / 2; L.by = hh + (H - hh - bsH) / 2; L.trayRect = { x: L.bx + bsH + pad, y: L.by, w: bsH * 0.45, h: bsH }; }
    L.cs = L.bs / N;
    const tr = L.trayRect; L.slots = [0, 1, 2].map((i) => L.mode === 'v' ? { x: tr.x + tr.w * (i + 0.5) / 3, y: tr.y + tr.h / 2, r: tr.w / 3 } : { x: tr.x + tr.w / 2, y: tr.y + tr.h * (i + 0.5) / 3, r: tr.h / 3 });
    L.trayCell = Math.min(L.cs * 0.55, (L.mode === 'v' ? tr.w / 3 : tr.h / 3) / 5.4);
    const bh = hh * 0.66; const top = (hh - bh) / 2;
    Object.assign(btn.sound, { x: W - bh - top, y: top, w: bh, h: bh }); Object.assign(btn.pause, { x: top, y: top, w: bh, h: bh });
    const m = Math.min(W, H); const bw = C.clamp(m * 0.5, 180, 300), bhh = C.clamp(m * 0.11, 48, 70);
    Object.assign(btn.play, { x: W / 2 - bw / 2, y: H * 0.62, w: bw, h: bhh }); Object.assign(btn.newg, { x: W / 2 - bw / 2, y: H * 0.62 + bhh * 1.25, w: bw, h: bhh * 0.85 });
    L.nb = 0; layoutPanel(W, H);
  }
  function layoutPanel(W, H, nb = 3) { const m = Math.min(W, H); const pw = C.clamp(m * 0.82, 260, 420), ph = C.clamp(m * 0.8, 280, 440) * (0.62 + 0.127 * nb); L.panel = { x: W / 2 - pw / 2, y: H / 2 - ph / 2, w: pw, h: ph }; const bw = pw * 0.78, bh = C.clamp(ph * 0.14, 44, 62); const x = W / 2 - bw / 2;
    const y0 = L.panel.y + ph - (bh * 1.22 * nb) - ph * 0.06; Object.assign(btn.p1, { x, y: y0, w: bw, h: bh }); Object.assign(btn.p2, { x, y: y0 + bh * 1.22, w: bw, h: bh }); Object.assign(btn.p3, { x, y: y0 + bh * 2.44, w: bw, h: bh }); }

  // ---------- buttons ----------
  function setButtons() {
    const vis = (b, v) => (b.visible = v);
    const play = S.screen === 'play'; const panel = !!S.over || S.pausedMenu;
    vis(btn.pause, play && !panel); vis(btn.play, S.screen === 'menu'); vis(btn.newg, S.screen === 'menu' && !!C.save.game);
    btn.play.label = C.save.game ? C.t('cont') : C.t('play'); btn.play.icon = 'play';
    ['p1', 'p2', 'p3'].forEach((k) => vis(btn[k], false));
    if (S.pausedMenu) { Object.assign(btn.p1, { label: C.t('resume'), icon: 'play', color: '#4caf50', visible: true, onClick: () => { S.pausedMenu = false; C.msg('level_resumed'); } }); Object.assign(btn.p2, { label: C.t('restart'), icon: 'restart', color: '#f0a020', visible: true, onClick: () => { S.pausedMenu = false; C.save.game = null; C.ads.interstitial('restart').then(freshGame); } }); Object.assign(btn.p3, { label: C.t('home'), icon: 'home', color: '#5b8def', visible: true, onClick: () => { S.pausedMenu = false; saveGame(); S.screen = 'menu'; C.ads.interstitial('menu'); } }); }
    else if (S.over === 'noroom') { const can = !S.revived && C.ads.rewardedSupported; if (can) Object.assign(btn.p1, { label: C.t('fresh'), icon: 'video', color: '#8e5bd6', visible: true, onClick: watchForPieces }); Object.assign(can ? btn.p2 : btn.p1, { label: C.t('finish'), icon: 'check', color: '#e0703a', visible: true, onClick: finish }); }
    else if (S.over === 'results') { Object.assign(btn.p1, { label: C.t('again'), icon: 'restart', color: '#4caf50', visible: true, onClick: () => { C.ads.interstitial('again').then(freshGame); } }); Object.assign(btn.p2, { label: C.t('home'), icon: 'home', color: '#5b8def', visible: true, onClick: () => { S.screen = 'menu'; S.over = null; } }); }
    const nb = ['p1', 'p2', 'p3'].filter((k) => btn[k].visible).length; if (nb && nb !== L.nb) { L.nb = nb; layoutPanel(C.W, C.H, nb); }
    btn.sound.icon = C.audio.userMuted ? 'mute' : 'sound';
  }
  async function watchForPieces() { const ok = await C.ads.rewarded('fresh_blocks'); if (ok) { S.revived = true; S.over = null; S.tray = newTray(true); popTray(); C.audio.play('sparkle'); saveGame(); } }
  function finish() { S.over = 'results'; S.newBest = S.score > (S.startBest || 0); S.best = Math.max(S.best, S.score); S.screen = 'play'; C.save.game = null; S.screenEnding = true; saveGame(); C.msg('level_completed', { level: String(S.season + 1) }); C.audio.play(S.newBest ? 'win' : 'chime'); if (S.newBest) for (let i = 0; i < 4; i++) C.after(i * 0.25, () => C.burst(C.W / 2 + (Math.random() - 0.5) * 200, C.H * 0.35, 30, COLORS, { shape: 'rect', speed: 380 })); C.after(0.9, () => C.ads.interstitial('game_over')); }

  // ---------- gameplay ----------
  function trayShapeOrigin(p, i, scale) { const sl = L.slots[i]; const { w, h } = shapeSize(SH[p.s]); return { x: sl.x - (w * scale) / 2, y: sl.y - (h * scale) / 2 }; }
  function pieceAt(x, y) { for (let i = 0; i < 3; i++) { const p = S.tray[i]; if (p.used) continue; const sl = L.slots[i]; if (Math.abs(x - sl.x) < sl.r / 2 + 6 && Math.abs(y - sl.y) < (L.mode === 'v' ? L.trayRect.h / 2 : sl.r / 2) + 6) return i; } return -1; }
  function dropCell() { const d = S.drag; const sh = SH[S.tray[d.i].s]; const { w, h } = shapeSize(sh); const px = d.x - (w * L.cs) / 2, py = d.y - d.lift - (h * L.cs) / 2; return { cx: Math.round((px - L.bx) / L.cs), cy: Math.round((py - L.by) / L.cs) }; }
  function linesFor(board) { const rows = [], cols = []; for (let y = 0; y < N; y++) { let f = true; for (let x = 0; x < N; x++) if (!board[y * N + x]) { f = false; break; } if (f) rows.push(y); } for (let x = 0; x < N; x++) { let f = true; for (let y = 0; y < N; y++) if (!board[y * N + x]) { f = false; break; } if (f) cols.push(x); } return { rows, cols }; }
  function place(i, cx, cy) {
    const p = S.tray[i]; const sh = SH[p.s]; for (const [x, y] of sh) S.board[(cy + y) * N + cx + x] = p.c + 1; p.used = true; S.score += sh.length;
    C.audio.play('wood', 0.9, 0.95 + Math.random() * 0.1);
    const { rows, cols } = linesFor(S.board); const n = rows.length + cols.length;
    if (n) {
      S.combo++; const gain = Math.round(10 * N * n * (n > 1 ? 1 + (n - 1) * 0.5 : 1) * (1 + (S.combo - 1) * 0.5)); S.score += gain; S.blooms += n; S.cleared += n;
      const cells = new Set(); rows.forEach((y) => { for (let x = 0; x < N; x++) cells.add(y * N + x); }); cols.forEach((x) => { for (let y = 0; y < N; y++) cells.add(y * N + x); });
      let k = 0; for (const idx of cells) { const x = idx % N, y = Math.floor(idx / N); const col = S.board[idx] - 1; S.clearFx.push({ x, y, c: col, t: -k * 0.012 }); S.flowers.push({ x: L.bx + (x + 0.5) * L.cs, y: L.by + (y + 0.5) * L.cs, t: -k * 0.012, p: PETALS[(x + y + S.season) % PETALS.length], rot: Math.random() * 6 }); S.board[idx] = 0; k++; }
      const cxp = C.clamp(L.bx + (cx + 1) * L.cs, L.bx + L.cs * 1.5, L.bx + L.bs - L.cs * 1.5), cyp = L.by + (cy + 0.5) * L.cs; C.audio.play(n >= 3 ? 'shimmer' : 'sparkle', 0.9, 1 + Math.min(S.combo, 6) * 0.04); C.audio.play('poplarge', 0.5);
      C.floatText('+' + gain, cxp, cyp, '#fff', L.cs * 0.8);
      const word = n >= 3 ? C.t('amazing') : n === 2 ? C.t('superb') : S.combo >= 2 ? C.t('combo', { n: S.combo }) : null; if (word) C.floatText(word, L.bx + L.bs / 2, L.by + L.bs * 0.42, '#fff6c8', L.cs * 0.9);
      S.shake = 0.12 + n * 0.05; if (S.tutStage === 2) { S.tutDone = true; S.tutStage = 0; }
    } else S.combo = 0;
    const ns = seasonFor(S.score); if (ns > S.season) { S.season = ns; S.seasonBanner = 2.2; C.audio.play('win', 0.7); C.msg('level_completed', { level: String(ns) }); C.msg('level_started', { level: String(ns + 1) }); }
    if (S.tutStage === 1) S.tutStage = 2;
    if (S.tray.every((q) => q.used)) { S.tray = newTray(false); popTray(); C.audio.play('cardslide', 0.6); }
    if (S.score > S.best) S.best = S.score;
    saveGame(); checkOver();
  }
  function checkOver() { if (S.screen !== 'play' || S.over) return; const live = S.tray.filter((p) => !p.used); if (!live.length) return; if (!live.some((p) => anyFit(S.board, SH[p.s]))) { C.after(0.5, () => { if (S.screen === 'play' && !S.over) { S.over = 'noroom'; C.audio.play('fail', 0.8); C.msg('level_failed', { level: String(S.season + 1) }); } }); } }

  // ---------- input ----------
  const G = {
    init() {
      ctx = C.ctx; C.font = F;
      ['sound', 'pause', 'play', 'newg', 'p1', 'p2', 'p3'].forEach((k) => { btn[k] = C.button({ label: '', round: k === 'sound' || k === 'pause' }); C.buttons.push(btn[k]); });
      btn.sound.onClick = () => C.audio.toggle(); btn.sound.color = '#ffffff'; btn.sound.textColor = '#4b3a2a';
      btn.pause.icon = 'pause'; btn.pause.color = '#ffffff'; btn.pause.textColor = '#4b3a2a'; btn.pause.onClick = () => { S.pausedMenu = true; C.msg('level_paused'); };
      btn.play.color = '#4caf50'; btn.play.onClick = () => { if (C.save.game) resumeGame(); else freshGame(); }; btn.newg.color = '#e0903a'; btn.newg.label = C.t('newGame'); btn.newg.icon = 'restart'; btn.newg.onClick = () => { C.save.game = null; freshGame(); };
      S = { screen: 'menu', best: C.save.best || 0, blooms: C.save.blooms || 0, tutDone: !!C.save.tut, board: new Array(N * N).fill(0), tray: [], season: 0, flowers: [], clearFx: [], shake: 0, shown: 0 };
      S.tutStage = S.tutDone ? 0 : 1; window.__G = { S, L, place, SH, checkOver, btn };
    },
    layout,
    onDown(x, y) { if (S.screen !== 'play' || S.over || S.pausedMenu) return; const i = pieceAt(x, y); if (i < 0) return; const touch = C.lastPointer === 'touch'; S.drag = { i, x, y, lift: touch ? L.cs * 1.6 : 0, k: 0 }; C.tween(S.drag, { k: 1 }, 0.15); C.audio.play('tap', 0.7); },
    onMove(x, y) { if (S.drag) { S.drag.x = x; S.drag.y = y; } },
    onUp() { const d = S.drag; if (!d) return; S.drag = null; const { cx, cy } = dropCellFrom(d); const p = S.tray[d.i]; if (fits(S.board, SH[p.s], cx, cy)) place(d.i, cx, cy); else { C.audio.play('thud', 0.5); } },
    update(dt) {
      if (S.shown < (S.score || 0)) S.shown = Math.min(S.score, S.shown + Math.max(1, (S.score - S.shown) * dt * 8)); else S.shown = S.score || 0;
      for (let i = S.flowers.length - 1; i >= 0; i--) { S.flowers[i].t += dt; if (S.flowers[i].t > 1.4) S.flowers.splice(i, 1); }
      for (let i = S.clearFx.length - 1; i >= 0; i--) { S.clearFx[i].t += dt; if (S.clearFx[i].t > 0.45) S.clearFx.splice(i, 1); }
      if (S.shake > 0) S.shake = Math.max(0, S.shake - dt); if (S.seasonBanner > 0) S.seasonBanner -= dt;
    },
    draw,
    onPause() {},
  };
  function dropCellFrom(d) { S.drag = d; const r = dropCell(); S.drag = null; return r; }

  // ---------- drawing ----------
  function block(x, y, s, color, alpha = 1) {
    ctx.globalAlpha = alpha; const r = s * 0.18; const g = ctx.createLinearGradient(x, y, x, y + s); g.addColorStop(0, C.shade(color, 30)); g.addColorStop(1, C.shade(color, -18));
    ctx.fillStyle = C.shade(color, -55); C.rr(x + s * 0.04, y + s * 0.08, s * 0.92, s * 0.9, r); ctx.fill();
    ctx.fillStyle = g; C.rr(x + s * 0.04, y + s * 0.03, s * 0.92, s * 0.88, r); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; C.rr(x + s * 0.14, y + s * 0.1, s * 0.72, s * 0.22, r * 0.6); ctx.fill();
    ctx.fillStyle = C.shade(color, -30); ctx.beginPath(); ctx.ellipse(x + s * 0.5, y + s * 0.56, s * 0.13, s * 0.08, -0.6, 0, 7); ctx.fill(); // seed mark
    ctx.globalAlpha = 1;
  }
  function drawShape(sh, ox, oy, s, color, alpha) { for (const [x, y] of sh) block(ox + x * s, oy + y * s, s, color, alpha); }
  function bg(W, H) { const se = SEASONS[S.season]; const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, se.bg[0]); g.addColorStop(1, se.bg[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // soft rolling hills and drifting petals for depth
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(W * (0.2 + i * 0.35), H * (1.02 - i * 0.04), W * 0.45, H * 0.16, 0, 0, 7); ctx.fill(); }
    const t = C.time; ctx.fillStyle = S.season >= 4 ? 'rgba(255,255,220,0.55)' : 'rgba(255,255,255,0.45)'; for (let i = 0; i < 14; i++) { const x = (i * 97 + t * (12 + (i % 4) * 6)) % (W + 40) - 20, y = (i * 61 + Math.sin(t * 0.7 + i) * 30 + t * 18) % (H + 40) - 20; ctx.beginPath(); if (S.season >= 4) ctx.arc(x, y, 1.5 + (i % 3), 0, 7); else ctx.ellipse(x, y, 4, 2.4, t + i, 0, 7); ctx.fill(); } }
  function drawBoard() {
    const se = SEASONS[S.season]; const { bx, by, bs, cs } = L; const sh = S.shake > 0 ? (Math.random() - 0.5) * S.shake * 30 : 0; ctx.save(); ctx.translate(sh, 0);
    const fr = cs * 0.28; ctx.fillStyle = 'rgba(0,0,0,0.2)'; C.rr(bx - fr, by - fr + 6, bs + fr * 2, bs + fr * 2, fr * 1.4); ctx.fill();
    ctx.fillStyle = se.frame; C.rr(bx - fr, by - fr, bs + fr * 2, bs + fr * 2, fr * 1.4); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(bx - fr + 6, by - fr + i * (bs + fr * 2) / 6); ctx.lineTo(bx + bs + fr - 6, by - fr + i * (bs + fr * 2) / 6 + 3); ctx.stroke(); }
    ctx.fillStyle = se.soil; C.rr(bx, by, bs, bs, cs * 0.2); ctx.fill();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { ctx.fillStyle = (x + y) % 2 ? se.cell : C.shade(se.cell, 6); C.rr(bx + x * cs + cs * 0.05, by + y * cs + cs * 0.05, cs * 0.9, cs * 0.9, cs * 0.16); ctx.fill(); }
    // preview of drop + lines that would bloom
    let prev = null; if (S.drag) { const { cx, cy } = dropCell(); const p = S.tray[S.drag.i]; if (fits(S.board, SH[p.s], cx, cy)) { prev = { cx, cy, p }; const tmp = S.board.slice(); for (const [x, y] of SH[p.s]) tmp[(cy + y) * N + cx + x] = 1; const { rows, cols } = linesFor(tmp); ctx.fillStyle = 'rgba(255,240,170,0.28)'; rows.forEach((r) => { C.rr(bx, by + r * cs, bs, cs, cs * 0.2); ctx.fill(); }); cols.forEach((c) => { C.rr(bx + c * cs, by, cs, bs, cs * 0.2); ctx.fill(); }); prev.lines = { rows, cols }; } }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = S.board[y * N + x]; if (!v) continue; let col = COLORS[v - 1]; if (prev && (prev.lines.rows.includes(y) || prev.lines.cols.includes(x))) col = COLORS[prev.p.c]; block(bx + x * cs, by + y * cs, cs, col); }
    if (prev) drawShape(SH[prev.p.s], bx + prev.cx * cs, by + prev.cy * cs, cs, COLORS[prev.p.c], 0.42);
    for (const f of S.clearFx) { if (f.t < 0) { block(bx + f.x * cs, by + f.y * cs, cs, COLORS[f.c]); continue; } const k = f.t / 0.45; const s = cs * (1 - k * 0.6); ctx.globalAlpha = 1 - k; block(bx + f.x * cs + (cs - s) / 2, by + f.y * cs + (cs - s) / 2, s, '#fff6c8', 1 - k); ctx.globalAlpha = 1; }
    for (const f of S.flowers) drawFlower(f);
    ctx.restore();
  }
  function drawFlower(f) { if (f.t < 0) return; const k = Math.min(1, f.t / 0.35); const fade = f.t > 0.9 ? 1 - (f.t - 0.9) / 0.5 : 1; const s = L.cs * 0.42 * C.ease.outBack(k); const y = f.y - Math.max(0, f.t - 0.5) * L.cs * 0.8; ctx.save(); ctx.globalAlpha = Math.max(0, fade); ctx.translate(f.x, y); ctx.rotate(f.rot + f.t * 0.8);
    ctx.fillStyle = f.p[0]; for (let i = 0; i < 5; i++) { ctx.rotate((Math.PI * 2) / 5); ctx.beginPath(); ctx.ellipse(0, -s * 0.62, s * 0.36, s * 0.55, 0, 0, 7); ctx.fill(); } ctx.fillStyle = f.p[1]; ctx.beginPath(); ctx.arc(0, 0, s * 0.34, 0, 7); ctx.fill(); ctx.restore(); }
  function drawTray() {
    const tr = L.trayRect; ctx.fillStyle = 'rgba(255,255,255,0.22)'; C.rr(tr.x, tr.y, tr.w, tr.h, L.cs * 0.4); ctx.fill();
    S.tray.forEach((p, i) => { if (p.used || (S.drag && S.drag.i === i)) return; const sc = L.trayCell * (0.6 + 0.4 * p.k); const o = trayShapeOrigin(p, i, sc); const ok = anyFit(S.board, SH[p.s]); drawShape(SH[p.s], o.x, o.y, sc, ok ? COLORS[p.c] : '#9b9b9b', ok ? 1 : 0.7); });
    if (S.drag) { const d = S.drag; const p = S.tray[d.i]; const sh = SH[p.s]; const { w, h } = shapeSize(sh); const s = C.lerp(L.trayCell, L.cs, d.k); drawShape(sh, d.x - (w * s) / 2, d.y - d.lift * d.k - (h * s) / 2, s, COLORS[p.c], 0.96); }
  }
  function header(W) {
    const { hh } = L; const se = SEASONS[S.season]; ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, 0, W, hh);
    const light = S.season >= 4; const tc = light ? '#fff' : '#3f2f20';
    Core.text(String(Math.floor(S.shown)), W / 2, hh * 0.42, hh * 0.46, '#fff', 'center', F, true, 'rgba(60,30,10,0.4)', '600');
    Core.text(C.t('best') + ' ' + S.best, W / 2, hh * 0.82, hh * 0.2, tc, 'center', F, false);
    // season progress chip
    const nx = SEASON_AT[S.season + 1]; if (nx) { const pw = Math.min(W * 0.18, 120); const px = btn.pause.x + btn.pause.w + 10; if (px + pw < W / 2 - 60) { const k = (S.score - SEASON_AT[S.season]) / (nx - SEASON_AT[S.season]); ctx.fillStyle = 'rgba(0,0,0,0.18)'; C.rr(px, hh * 0.38, pw, hh * 0.24, hh * 0.12); ctx.fill(); ctx.fillStyle = se.accent; C.rr(px, hh * 0.38, Math.max(hh * 0.24, pw * k), hh * 0.24, hh * 0.12); ctx.fill(); Core.text(C.t('s' + S.season), px + pw / 2, hh * 0.22, hh * 0.18, tc, 'center', F); } }
  }
  function drawTutorial() {
    if (S.screen !== 'play' || S.over || S.pausedMenu || !S.tutStage) return; const msg = S.tutStage === 1 ? C.t('tut1') : C.t('tut2'); const y = L.mode === 'v' ? L.by - L.pad * 0.2 + L.bs * 0.5 : L.by + L.bs * 0.5;
    const w = Math.min(L.bs * 0.92, 420); const fs = C.fitText(msg, w - 24, L.cs * 0.42, F); ctx.fillStyle = 'rgba(40,30,20,0.72)'; C.rr(L.bx + L.bs / 2 - w / 2, y - fs * 1.1, w, fs * 2.2, fs * 0.8); ctx.fill(); Core.text(msg, L.bx + L.bs / 2, y, fs, '#fff', 'center', F);
    if (S.tutStage === 1 && !S.drag) { const i = S.tray.findIndex((p) => !p.used); if (i < 0) return; const sl = L.slots[i]; const k = (C.time % 1.8) / 1.8; const tx = L.bx + L.bs * 0.5, ty = L.by + L.bs * 0.78; const e = C.ease.inOut(Math.min(1, k * 1.3)); const hx = C.lerp(sl.x, tx, e), hy = C.lerp(sl.y, ty, e); drawHand(hx, hy, L.cs * 0.9, k > 0.85 ? 1 - (k - 0.85) / 0.15 : 1); }
  }
  function drawHand(x, y, s, a) { ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#3f2f20'; ctx.lineWidth = s * 0.07; ctx.beginPath(); ctx.arc(0, 0, s * 0.28, 0, 7); ctx.fill(); ctx.stroke(); ctx.globalAlpha = a * 0.4; ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, 7); ctx.stroke(); ctx.restore(); }
  function panel(title, sub) { const p = L.panel; ctx.fillStyle = 'rgba(20,14,8,0.5)'; ctx.fillRect(0, 0, C.W, C.H); ctx.fillStyle = 'rgba(0,0,0,0.25)'; C.rr(p.x, p.y + 8, p.w, p.h, 26); ctx.fill(); ctx.fillStyle = '#fff8ea'; C.rr(p.x, p.y, p.w, p.h, 26); ctx.fill(); ctx.fillStyle = SEASONS[S.season].accent; C.rr(p.x, p.y, p.w, p.h * 0.2, 26); ctx.fill(); ctx.fillRect(p.x, p.y + p.h * 0.1, p.w, p.h * 0.1);
    Core.text(title, p.x + p.w / 2, p.y + p.h * 0.1, C.fitText(title, p.w * 0.85, p.h * 0.085, F), '#fff', 'center', F, true, 'rgba(0,0,0,0.25)', '600'); if (sub) sub(p); }
  function drawMenu(W, H) {
    const m = Math.min(W, H); const t = C.time; const ty = H * 0.24;
    // title made of blocks + flower
    const title = C.t('title'); const fs = C.fitText(title, W * 0.86, m * 0.15, F); ctx.save(); ctx.translate(W / 2, ty); ctx.rotate(Math.sin(t * 1.2) * 0.02);
    Core.text(title, 0, 0, fs, '#ffffff', 'center', F, true, 'rgba(70,40,20,0.55)', '600'); ctx.restore();
    const cs = m * 0.07; const demo = [[0, 0, 0], [1, 0, 1], [2, 0, 2], [0, 1, 3], [2, 1, 4], [3, 1, 5], [1, 1, 6]]; const ox = W / 2 - cs * 2, oy = ty + fs * 0.75; demo.forEach(([x, y, c], i) => block(ox + x * cs, oy + y * cs + Math.sin(t * 2 + i) * 2, cs, COLORS[c]));
    drawFlower({ x: ox + cs * 3.5, y: oy + cs * 0.5, t: 0.4, p: PETALS[0], rot: t * 0.5 });
    Core.text(C.t('best') + ': ' + S.best, W / 2, H * 0.53, m * 0.045, S.season >= 4 ? '#fff' : '#3f2f20', 'center', F); Core.text(C.t('blooms') + ': ' + S.blooms, W / 2, H * 0.53 + m * 0.055, m * 0.035, S.season >= 4 ? '#ddd' : '#5a4632', 'center', F);
  }
  function draw() {
    const W = C.W, H = C.H; setButtons(); bg(W, H);
    if (S.screen === 'menu') drawMenu(W, H);
    else { header(W); drawBoard(); drawTray(); drawTutorial(); }
    C.drawParticles(); C.drawFloats(F);
    if (S.seasonBanner > 0 && S.screen === 'play') { const a = Math.min(1, S.seasonBanner * 2, (2.2 - S.seasonBanner) * 4); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, H * 0.4, W, H * 0.14); Core.text(C.t('reached', { s: C.t('s' + S.season) }), W / 2, H * 0.47, Math.min(W, H) * 0.07, '#fff6c8', 'center', F, true); ctx.globalAlpha = 1; }
    if (S.pausedMenu) panel(C.t('paused'));
    else if (S.over === 'noroom') panel(C.t('noRoom'), (p) => { Core.text(C.t('score') + ': ' + S.score, p.x + p.w / 2, p.y + p.h * 0.33, p.h * 0.075, '#4b3a2a', 'center', F); });
    else if (S.over === 'results') panel(S.newBest ? C.t('newBest') : C.t('score'), (p) => { Core.text(String(S.score), p.x + p.w / 2, p.y + p.h * 0.31, p.h * 0.13, '#4b3a2a', 'center', F, false, '', '600'); Core.text(C.t('best') + ': ' + S.best, p.x + p.w / 2, p.y + p.h * 0.43, p.h * 0.055, '#7a6450', 'center', F); });
    for (const b of C.buttons) Core.drawButton(b, { font: F });
  }

  C.start(G, { dict: DICT, saveKey: 'blockbloom', font: F, fonts: { [F]: 'font.woff2' }, music: 'music.mp3', musicLoop: 73.846, musicVolume: 0.4,
    sounds: Object.fromEntries(['click', 'tap', 'wood', 'thud', 'sparkle', 'shimmer', 'poplarge', 'cardslide', 'win', 'chime', 'fail'].map((s) => [s, 'sfx/' + s + '.mp3'])) });
})();
