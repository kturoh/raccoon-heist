// Raccoon Heist ("Si Rakun Maling") — a 3D night-stealth game. All procedural, no external assets.
// Three.js r160 vendored locally in ./vendor/three.module.min.js
import * as THREE from './vendor/three.module.min.js';

// ---------------------------------------------------------------- config
// One-sentence loop: sneak through dark suburban yards at night, grab shiny
// loot, and slip out the far gate without the dogs or spotlights catching you.
const YARDS = [
  { name: 'MAPLE LANE', sub: "THE SUBURB SLEEPS. THE DOGS DON'T.",
    story: 'A quiet yard on Maple Lane. One sleepy dog patrols the lawn and a porch light sweeps the garden. Three shiny things are waiting: a spoon, a bottle cap and a coin. Grab them all, then slip out the far gate.',
    bx: 9, zLen: 24, parTime: 90,
    loot: [
      { kind: 'spoon', x: 3, z: 4 }, { kind: 'cap', x: -4, z: -3 }, { kind: 'coin', x: 0, z: -9 },
    ],
    dogs: [
      { kind: 'dog', wps: [[-5, 0], [5, 0], [-5, -6], [5, -6]] },
    ],
    spots: [ { x: 0, z: -6, base: 0.6, range: 1.1, speed: 0.5 } ],
    bushes: [ [5, 2], [-6, -6], [2, -8] ],
    unlock: null },
  { name: 'OAK STREET', sub: 'TWO DOGS. TWO LIGHTS. ONE NEW TRICK.',
    story: 'A bigger yard, a busier lawn. Two dogs now, and two sweeping spotlights. Good news: you learned to DASH — a quick burst of speed. Bad news: dashing is loud, and dogs hear loud.',
    bx: 10, zLen: 28, parTime: 120,
    loot: [
      { kind: 'ring', x: -6, z: 2 }, { kind: 'spoon', x: 5, z: -4 },
      { kind: 'coin', x: -2, z: -10 }, { kind: 'watch', x: 6, z: -14 },
    ],
    dogs: [
      { kind: 'dog', wps: [[-6, 2], [6, 2], [-6, -8], [6, -8]] },
      { kind: 'dog', wps: [[5, -4], [-5, -4], [5, -14], [-5, -14]] },
    ],
    spots: [
      { x: -4, z: -4, base: 0.4, range: 1.0, speed: 0.6 },
      { x: 4, z: -12, base: -0.5, range: 1.0, speed: 0.7 },
    ],
    bushes: [ [6, 0], [-7, -6], [0, -8], [-3, -14] ],
    unlock: 'dash' },
  { name: 'WILLOW COURT', sub: 'REX IS ON DUTY. THE TROPHY IS WAITING.',
    story: 'The big one. Willow Court: three spotlights, two dogs, and Rex — the fastest dog in the suburb. But you have a new trick: throw a shiny cap (Q) and every dog in earshot runs to look at it. The Golden Trophy sits by the doghouse at the far end. Take it.',
    bx: 11, zLen: 32, parTime: 150,
    loot: [
      { kind: 'cap', x: 4, z: 3 }, { kind: 'spoon', x: -5, z: -5 },
      { kind: 'coin', x: 0, z: -10 }, { kind: 'ring', x: 6, z: -15 },
      { kind: 'trophy', x: 0, z: -19 },
    ],
    dogs: [
      { kind: 'dog', wps: [[-7, 0], [7, 0], [-7, -10], [7, -10]] },
      { kind: 'dog', wps: [[6, -6], [-6, -6], [6, -16], [-6, -16]] },
      { kind: 'rex', wps: [[0, -4], [-8, -14], [8, -14], [0, -4]] },
    ],
    spots: [
      { x: -5, z: -3, base: 0.3, range: 1.1, speed: 0.55 },
      { x: 5, z: -10, base: -0.4, range: 1.1, speed: 0.65 },
      { x: 0, z: -17, base: 0.8, range: 1.2, speed: 0.5 },
    ],
    bushes: [ [7, 2], [-8, -4], [3, -9], [-4, -13], [8, -18] ],
    unlock: 'distract' },
];
const LOOT_DEFS = {
  cap:    { label: 'BOTTLE CAP',  value: 50,  color: 0xc0c8d8, scale: 0.32 },
  spoon:  { label: 'SHINY SPOON', value: 100, color: 0xe8ecf4, scale: 0.4 },
  coin:   { label: 'GOLD COIN',   value: 150, color: 0xffd23d, scale: 0.36 },
  ring:   { label: 'SILVER RING', value: 200, color: 0xdfe8ff, scale: 0.34 },
  watch:  { label: 'POCKET WATCH', value: 250, color: 0xffc46b, scale: 0.38 },
  trophy: { label: 'GOLDEN TROPHY', value: 500, color: 0xffd23d, scale: 0.55 },
};
const DOG_DEFS = {
  dog: { speed: 2.2, chase: 4.6, see: 7.0, seeCrouch: 4.5, angle: 0.62, color: 0x8a5a3b, scale: 1.0, bark: 'Woof!' },
  rex: { speed: 2.6, chase: 5.3, see: 8.0, seeCrouch: 5.2, angle: 0.62, color: 0x22222a, scale: 1.12, bark: 'REX IS COMING!' },
};
const BEST_KEY = 'rh-best-score';
const ACH_KEY = 'rh-achievements';
const SCREENS = ['title-screen', 'intro-card', 'yardclear-screen', 'pause-screen', 'gameover-screen', 'victory-screen'];

// ---------------------------------------------------------------- DOM
const $ = id => document.getElementById(id);
const canvas = $('game-canvas');
const hud = $('hud'), alertBar = $('alert-bar'), alertNum = $('alert-num'),
  livesNum = $('lives-num'), scoreVal = $('score-val'), levelLabel = $('level-label'),
  lootLabel = $('loot-label'), lootNum = $('loot-num'), abilityName = $('ability-name'),
  abilitySub = $('ability-sub'), toastEl = $('toast'), caughtFlash = $('caught-flash'),
  fpsEl = $('fps');

// ---------------------------------------------------------------- audio (procedural WebAudio only)
const AudioSys = {
  ctx: null, muted: false, cricketT: 0,
  init() {
    if (this.ctx) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { /* audio unavailable: game still runs */ }
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  toggleMute() { this.muted = !this.muted; return this.muted; },
  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol, freq) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime, len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 900;
    const g = this.ctx.createGain(); g.gain.value = vol || 0.3;
    src.connect(f); f.connect(g); g.connect(this.ctx.destination); src.start(t);
  },
  cricket() { // tiny night chirp, quiet and random
    if (!this.ctx || this.muted) return;
    this.tone(4200 + Math.random() * 600, 0.05, 'sine', 0.02);
    setTimeout(() => this.tone(4200 + Math.random() * 600, 0.04, 'sine', 0.015), 90);
  },
  grab() { this.tone(880, 0.08, 'square', 0.12); setTimeout(() => this.tone(1320, 0.1, 'square', 0.12), 70); },
  bark() { this.tone(300, 0.12, 'sawtooth', 0.2, 120); setTimeout(() => this.tone(280, 0.12, 'sawtooth', 0.18, 110), 160); },
  alertSting() { this.tone(200, 0.35, 'sawtooth', 0.18, 700); },
  caught() { this.tone(500, 0.5, 'sawtooth', 0.22, 90); this.noise(0.3, 0.25, 500); },
  dash() { this.noise(0.18, 0.22, 1800); },
  throwCap() { this.tone(1200, 0.07, 'square', 0.1, 900); },
  plink() { this.tone(1560, 0.12, 'sine', 0.14, 1560); },
  jingle() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'square', 0.12), i * 110)); },
};

// ---------------------------------------------------------------- three setup
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1b3a);
scene.fog = new THREE.Fog(0x0d1b3a, 24, 62);
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 120);
const hemi = new THREE.HemisphereLight(0x8fa8d8, 0x1a2a1a, 0.55); // cold moonlight from above
scene.add(hemi);
const moon = new THREE.DirectionalLight(0xbcd0ff, 0.7);
moon.position.set(-6, 12, 8);
scene.add(moon);

// shared geometries / materials (perf: reuse, no per-frame allocation)
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  capsule: new THREE.CapsuleGeometry(0.32, 0.7, 3, 8),
  sphere: new THREE.SphereGeometry(0.32, 10, 8),
  cyl: new THREE.CylinderGeometry(0.09, 0.09, 1.1, 8),
  cone: new THREE.ConeGeometry(0.5, 1.2, 10, 1, true),
  torus: new THREE.TorusGeometry(0.3, 0.09, 8, 18),
  circle: new THREE.CircleGeometry(1, 20),
  blob: new THREE.CircleGeometry(0.62, 20),
};
const blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
function makeBlob(scale) {
  const m = new THREE.Mesh(GEO.blob, blobMat);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.scale.setScalar(scale || 1);
  return m;
}
const MAT = {};
function mat(color, emissive) {
  const k = color + '|' + (emissive || 0);
  if (!MAT[k]) MAT[k] = new THREE.MeshLambertMaterial({ color, emissive: emissive || 0x000000 });
  return MAT[k];
}
function box(w, h, d, color, x, y, z, emissive) {
  const m = new THREE.Mesh(GEO.box, mat(color, emissive));
  m.scale.set(w, h, d); m.position.set(x, y, z);
  return m;
}
let lawnTex = null;
function speckleTex(baseCss) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = baseCss; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const v = Math.random() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},0.06)`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  g.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 40; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 3, 1);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function hexCss(h) { return '#' + h.toString(16).padStart(6, '0'); }
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rand(a, b) { return a + Math.random() * (b - a); }

// ---------------------------------------------------------------- game state
const Game = {
  state: 'title', // title | intro | playing | paused | yardclear | gameover | victory
  yardIdx: 0, score: 0, lives: 3, caps: 0,
  best: parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0,
  achievements: JSON.parse(localStorage.getItem(ACH_KEY) || '[]'),
  time: 0, readyCalled: false, ogScoreSent: false, muted: false,
  yardTime: 0, maxAlert: 0, caughtThisRun: 0,
};
const keys = {};
let arena = null, arenaProps = [];
let dogs = [], spots = [], loots = [], bushes = [], obstacles = [];
let lootGot = 0, lootTotal = 0, gateOpen = false, alert = 0, alertLockedT = 0;
let dashCd = 0, dashT = 0, dashDirX = 0, dashDirZ = 0;
let thrownCap = null, capT = 0;
let toastTimer = null;
let exitGate = null;

function showToast(text, ms) {
  toastEl.textContent = text; toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), ms || 2200);
}
function unlockAchievement(id, label) {
  if (Game.achievements.includes(id)) return;
  Game.achievements.push(id);
  localStorage.setItem(ACH_KEY, JSON.stringify(Game.achievements));
  showToast('🏆 ' + label, 2800);
}
function saveBest() {
  if (Game.score > Game.best) {
    Game.best = Game.score;
    localStorage.setItem(BEST_KEY, String(Game.best));
  }
}
function submitScore() {
  if (Game.ogScoreSent) return; Game.ogScoreSent = true;
  try {
    const og = window.og;
    if (og && typeof og.submitScore === 'function') og.submitScore(Game.score);
  } catch (e) {}
}
function callOgReady() {
  if (Game.readyCalled) return; Game.readyCalled = true;
  try {
    const og = window.og;
    if (og && typeof og.ready === 'function') og.ready();
  } catch (e) {}
}
function showScreen(id) {
  SCREENS.forEach(s => $(s).classList.toggle('hidden', s !== id));
  hud.classList.toggle('hidden', !(Game.state === 'playing' || Game.state === 'paused'));
}

// ---------------------------------------------------------------- player (the raccoon)
function makeRaccoon() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(GEO.capsule, mat(0x8a8f98));
  body.rotation.z = Math.PI / 2; body.position.y = 0.55; body.scale.set(1, 1, 0.9);
  g.add(body);
  const head = new THREE.Mesh(GEO.sphere, mat(0x8a8f98));
  head.position.set(0, 0.72, 0.62); head.scale.set(1.05, 0.95, 1);
  g.add(head);
  const mask = box(0.52, 0.16, 0.1, 0x2a2a33, 0, 0.74, 0.9);
  g.add(mask);
  const snout = box(0.2, 0.14, 0.2, 0x5a5f68, 0, 0.64, 0.95);
  g.add(snout);
  const earL = new THREE.Mesh(GEO.cone, mat(0x6a6f78));
  earL.position.set(-0.22, 1.0, 0.6); earL.scale.set(0.5, 0.5, 0.5);
  const earR = earL.clone(); earR.position.x = 0.22;
  g.add(earL); g.add(earR);
  // striped tail: three stacked segments, alternating grey/dark
  let tz = -0.75;
  [0x2a2a33, 0x8a8f98, 0x2a2a33].forEach(c => {
    const seg = new THREE.Mesh(GEO.cyl, mat(c));
    seg.rotation.x = Math.PI / 2.4; seg.scale.set(1.6, 1.4, 1.6);
    seg.position.set(0, 0.55, tz); tz -= 0.32;
    g.add(seg);
  });
  const blob = makeBlob(1.0);
  return { group: g, body, head, blob };
}
const player = {
  parts: makeRaccoon(), x: 0, z: 8, y: 0, facing: Math.PI,
  hp: 1, crouched: false, moving: false, walkPhase: 0, iframes: 0,
};
scene.add(player.parts.group);
scene.add(player.parts.blob);

// ---------------------------------------------------------------- yard building
function clearArena() {
  if (arena) scene.remove(arena);
  arena = new THREE.Group();
  arenaProps = [];
  scene.add(arena);
  dogs = []; spots = []; loots = []; bushes = []; obstacles = [];
  lootGot = 0; gateOpen = false; alert = 0; alertLockedT = 0;
  dashCd = 0; dashT = 0; thrownCap = null; capT = 0;
  Game.yardTime = 0; Game.maxAlert = 0;
}
function addObstacle(x, z, r) { obstacles.push({ x, z, r }); }
function buildYard(idx) {
  clearArena();
  const Y = YARDS[idx];
  const BX = Y.bx, zTop = 10, zBot = 10 - Y.zLen; // entrance z=+10, exit z=zBot
  // lawn
  if (!lawnTex) lawnTex = speckleTex('#1e3a24');
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(BX * 2 + 24, Y.zLen + 24),
    new THREE.MeshLambertMaterial({ map: lawnTex, color: 0x9ab88a }));
  ground.material.map.repeat.set(4, 4);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, zTop - Y.zLen / 2);
  arena.add(ground);
  // garden path down the middle (pale stepping stones)
  for (let z = zTop - 1; z > zBot + 1; z -= 2.2) {
    const stone = box(1.6, 0.08, 1.4, 0x8a8a7a, rand(-0.2, 0.2), 0.04, z);
    arena.add(stone);
  }
  // fences: sides + far end (exit gate gap in the middle), near end open
  const fenceMat = mat(0x4a3220);
  function fenceRun(x0, z0, x1, z1) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const m = new THREE.Mesh(GEO.box, fenceMat);
    m.scale.set(len, 1.1, 0.18);
    m.position.set((x0 + x1) / 2, 0.55, (z0 + z1) / 2);
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    arena.add(m);
  }
  fenceRun(-BX, zTop, -BX, zBot); fenceRun(BX, zTop, BX, zBot);
  fenceRun(-BX, zBot, -2.2, zBot); fenceRun(2.2, zBot, BX, zBot);
  // exit gate (opens when all loot is grabbed)
  const gateMat = new THREE.MeshLambertMaterial({ color: 0x3a5a3a, emissive: 0x1a3a1a });
  exitGate = new THREE.Group();
  const gL = box(0.3, 2.2, 0.3, 0x4a3220, -2.2, 1.1, 0); exitGate.add(gL);
  const gR = box(0.3, 2.2, 0.3, 0x4a3220, 2.2, 1.1, 0); exitGate.add(gR);
  const gBar = new THREE.Mesh(GEO.box, gateMat);
  gBar.scale.set(4.4, 1.6, 0.2); gBar.position.y = 1.1; exitGate.add(gBar);
  exitGate.position.set(0, 0, zBot);
  exitGate.userData.mat = gateMat;
  arena.add(exitGate);
  // houses on both sides with lit windows + porch lights
  [-1, 1].forEach(side => {
    const hx = side * (BX + 5);
    const house = box(8, 5, 10, side < 0 ? 0x5a4a6a : 0x6a4a3a, hx, 2.5, -4);
    arena.add(house);
    const roof = new THREE.Mesh(GEO.cone, mat(0x2a1a2a));
    roof.scale.set(9, 3, 11); roof.rotation.y = Math.PI / 4;
    roof.position.set(hx, 6.4, -4);
    arena.add(roof);
    for (let wy = 0; wy < 2; wy++) for (let wz = 0; wz < 2; wz++) {
      const lit = Math.random() < 0.6;
      const win = box(1.2, 1.2, 0.1, 0x111122, hx - side * 4.05, 1.8 + wy * 2, -7 + wz * 6, lit ? 0xffc46b : 0x000000);
      arena.add(win);
    }
    const porch = new THREE.PointLight(0xffc46b, 12, 16);
    porch.position.set(hx - side * 4.4, 3, 0);
    arena.add(porch);
    const lamp = new THREE.Mesh(GEO.sphere, mat(0xffe9a8, 0xffc46b));
    lamp.scale.setScalar(0.5); lamp.position.set(hx - side * 4.4, 3, 0);
    arena.add(lamp);
  });
  // trees (dark silhouettes) + doghouse in yard 3 + trash cans
  const treeSpots = [[-BX + 1.5, zTop - 3], [BX - 1.5, zTop - 7], [-BX + 1.5, zBot + 6], [BX - 1.5, zBot + 3]];
  for (const [tx, tz] of treeSpots) {
    const trunk = new THREE.Mesh(GEO.cyl, mat(0x3a2a1a));
    trunk.scale.set(2.2, 3.2, 2.2); trunk.position.set(tx, 1.6, tz);
    arena.add(trunk);
    const top = new THREE.Mesh(GEO.cone, mat(0x14301c));
    top.scale.set(4.4, 5, 4.4); top.position.set(tx, 4.6, tz);
    arena.add(top);
    addObstacle(tx, tz, 1.0);
  }
  if (idx === 2) {
    const dh = box(2.2, 1.4, 2.0, 0x6a4a2a, -7, 0.7, zBot + 4);
    arena.add(dh);
    const dhRoof = new THREE.Mesh(GEO.cone, mat(0x3a2a1a));
    dhRoof.scale.set(3, 1.2, 3); dhRoof.rotation.y = Math.PI / 4;
    dhRoof.position.set(-7, 1.9, zBot + 4);
    arena.add(dhRoof);
    addObstacle(-7, zBot + 4, 1.6);
  }
  for (const [cx, cz] of [[-BX + 1, zTop - 5], [BX - 1, zBot + 8], [BX - 2, -2]]) {
    const can = new THREE.Mesh(GEO.cyl, mat(0x5a6a72));
    can.scale.set(3.4, 2.6, 3.4); can.position.set(cx, 0.7, cz);
    arena.add(can);
    addObstacle(cx, cz, 0.6);
  }
  // bushes (hide spots — block dog sight)
  for (const [bx2, bz] of Y.bushes) {
    const b = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(GEO.sphere, mat(0x1d4a22));
      s.scale.set(rand(1.6, 2.2), rand(1.0, 1.4), rand(1.6, 2.2));
      s.position.set(rand(-0.5, 0.5), 0.5, rand(-0.5, 0.5));
      b.add(s);
    }
    b.position.set(bx2, 0, bz);
    arena.add(b);
    bushes.push({ x: bx2, z: bz, r: 1.7, group: b });
  }
  // spotlights on poles
  for (const s of Y.spots) {
    const pole = new THREE.Mesh(GEO.cyl, mat(0x3a3a44));
    pole.scale.set(1.2, 6, 1.2); pole.position.set(s.x, 3, s.z);
    arena.add(pole);
    const head = box(0.5, 0.4, 0.6, 0x22222a, s.x, 6.1, s.z);
    arena.add(head);
    const coneMat = new THREE.MeshBasicMaterial({ color: 0xffd23d, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 7.5, 16, 1, true), coneMat);
    cone.position.set(s.x, 3.1, s.z);
    arena.add(cone);
    const poolMat = new THREE.MeshBasicMaterial({ color: 0xffd23d, transparent: true, opacity: 0.20, depthWrite: false });
    const pool = new THREE.Mesh(GEO.circle, poolMat);
    pool.rotation.x = -Math.PI / 2; pool.position.set(s.x, 0.05, s.z);
    pool.scale.set(2.2, 2.2, 2.2);
    arena.add(pool);
    spots.push({ ...s, cone, pool, angle: s.base, cx: s.x, cz: s.z, r: 2.2 });
  }
  // loot (spinning, bobbing, glinting)
  for (const L of Y.loot) {
    const def = LOOT_DEFS[L.kind];
    let mesh;
    if (L.kind === 'ring') {
      mesh = new THREE.Mesh(GEO.torus, mat(def.color, 0x664411));
      mesh.rotation.x = Math.PI / 2.4;
    } else if (L.kind === 'trophy') {
      mesh = new THREE.Group();
      const cup = new THREE.Mesh(GEO.cyl, mat(def.color, 0x664411));
      cup.scale.set(3.4, 2.4, 3.4); cup.position.y = 0.5; mesh.add(cup);
      const stem = new THREE.Mesh(GEO.cyl, mat(def.color, 0x664411));
      stem.scale.set(1.2, 1.6, 1.2); stem.position.y = -0.1; mesh.add(stem);
      const base = box(0.7, 0.16, 0.7, 0x3a2a1a, 0, -0.5, 0); mesh.add(base);
    } else if (L.kind === 'spoon') {
      mesh = new THREE.Group();
      const bowl = new THREE.Mesh(GEO.sphere, mat(def.color, 0x555555));
      bowl.scale.set(1.1, 0.5, 1.6); mesh.add(bowl);
      const handle = box(0.12, 0.06, 0.9, def.color, 0, 0, -0.7); mesh.add(handle);
    } else {
      mesh = new THREE.Mesh(GEO.cyl, mat(def.color, 0x664411));
      mesh.scale.set(def.scale * 3, 0.5, def.scale * 3);
      mesh.rotation.x = 0;
    }
    mesh.position.set(L.x, 0.55, L.z);
    arena.add(mesh);
    loots.push({ kind: L.kind, def, x: L.x, z: L.z, mesh, taken: false, phase: Math.random() * 6 });
  }
  lootTotal = Y.loot.length;
  // reset player to the entrance
  player.x = 0; player.z = zTop - 2; player.y = 0; player.facing = Math.PI;
  player.crouched = false; player.iframes = 0;
  Game.caps = idx >= 2 ? 3 : 0;
  return Y;
}

// ---------------------------------------------------------------- dogs
function makeDogMesh(kind) {
  const def = DOG_DEFS[kind];
  const g = new THREE.Group();
  const body = new THREE.Mesh(GEO.capsule, mat(def.color));
  body.rotation.z = Math.PI / 2; body.position.y = 0.62; body.scale.set(1.25, 1, 0.95);
  g.add(body);
  const head = box(0.5, 0.42, 0.55, def.color, 0, 0.85, 0.72);
  g.add(head);
  const snout = box(0.24, 0.2, 0.34, 0x1a1a1a, 0, 0.78, 1.05);
  g.add(snout);
  const earL = new THREE.Mesh(GEO.cone, mat(def.color));
  earL.position.set(-0.2, 1.12, 0.62); earL.scale.set(0.45, 0.6, 0.45);
  const earR = earL.clone(); earR.position.x = 0.2;
  g.add(earL); g.add(earR);
  const tail = new THREE.Mesh(GEO.cyl, mat(def.color));
  tail.rotation.x = -0.7; tail.scale.set(1.2, 1.6, 1.2);
  tail.position.set(0, 0.85, -0.75);
  g.add(tail);
  if (kind === 'rex') {
    const collar = box(0.5, 0.1, 0.12, 0xd92020, 0, 0.85, 0.5, 0x550000);
    g.add(collar);
  }
  const blob = makeBlob(def.scale * 1.1);
  return { group: g, blob };
}
function spawnDogs(idx) {
  const Y = YARDS[idx];
  for (const d of Y.dogs) {
    const parts = makeDogMesh(d.kind);
    const wp = d.wps[0];
    parts.group.position.set(wp[0], 0, wp[1]);
    scene.add(parts.group); scene.add(parts.blob);
    dogs.push({
      kind: d.kind, def: DOG_DEFS[d.kind], parts,
      x: wp[0], z: wp[1], facing: 0, wps: d.wps, wpIdx: 1, pauseT: 0,
      state: 'patrol', // patrol | suspicious | chase | return
      suspectX: 0, suspectZ: 0, lookT: 0, loseT: 0, lastSeenX: 0, lastSeenZ: 0,
      walkPhase: 0, barkCd: 0,
    });
  }
}
function dogCanSee(dog) {
  // range (shorter vs crouched player), cone angle, bushes block sight
  const dx = player.x - dog.x, dz = player.z - dog.z;
  const dist = Math.hypot(dx, dz);
  const range = player.crouched ? dog.def.seeCrouch : dog.def.see;
  if (dist > range) return false;
  if (dist < 1.5) return true; // too close to miss
  const ang = Math.atan2(dx, dz);
  let da = ang - dog.facing;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  if (Math.abs(da) > dog.def.angle) return false;
  // bushes block sight: player inside a bush, or the sight line crosses one
  for (const b of bushes) {
    const pdx = player.x - b.x, pdz = player.z - b.z;
    if (Math.hypot(pdx, pdz) < b.r) return false;
    if (segHitsCircle(dog.x, dog.z, player.x, player.z, b.x, b.z, b.r * 0.85)) return false;
  }
  return true;
}
function segHitsCircle(x0, z0, x1, z1, cx, cz, r) {
  const dx = x1 - x0, dz = z1 - z0;
  const len2 = dx * dx + dz * dz;
  if (len2 === 0) return Math.hypot(cx - x0, cz - z0) < r;
  let t = ((cx - x0) * dx + (cz - z0) * dz) / len2;
  t = clamp(t, 0, 1);
  const px = x0 + dx * t, pz = z0 + dz * t;
  return Math.hypot(cx - px, cz - pz) < r;
}
function hearNoise(x, z, radius) {
  for (const d of dogs) {
    if (Math.hypot(d.x - x, d.z - z) < radius && d.state !== 'chase') {
      d.state = 'suspicious'; d.suspectX = x; d.suspectZ = z; d.lookT = 0;
    }
  }
}
function dogBark(dog, text) {
  if (dog.barkCd > 0) return;
  dog.barkCd = 3;
  AudioSys.bark();
  showToast('🐶 ' + (text || dog.def.bark), 1600);
}

// ---------------------------------------------------------------- dog AI + spotlights (per frame)
function updateDog(d, dt) {
  d.barkCd = Math.max(0, d.barkCd - dt);
  const seen = dogCanSee(d);
  if (seen) {
    d.lastSeenX = player.x; d.lastSeenZ = player.z; d.loseT = 0;
    if (d.state !== 'chase') {
      d.state = 'chase';
      dogBark(d, d.kind === 'rex' ? 'REX SMELLS A RACCOON!' : 'WOOF! INTRUDER!');
      AudioSys.alertSting();
      alert = Math.min(100, alert + 15);
    }
  } else if (d.state === 'chase') {
    d.loseT += dt;
    if (d.loseT > 2.5) { d.state = 'suspicious'; d.suspectX = d.lastSeenX; d.suspectZ = d.lastSeenZ; d.lookT = 0; }
  }
  let speed = 0, tx = d.x, tz = d.z;
  if (d.state === 'patrol') {
    const wp = d.wps[d.wpIdx];
    tx = wp[0]; tz = wp[1];
    const dist = Math.hypot(tx - d.x, tz - d.z);
    if (dist < 0.4) {
      if (d.pauseT <= 0) d.pauseT = 1.0;
      d.pauseT -= dt;
      if (d.pauseT <= 0) d.wpIdx = (d.wpIdx + 1) % d.wps.length;
    } else speed = d.def.speed;
  } else if (d.state === 'suspicious') {
    tx = d.suspectX; tz = d.suspectZ;
    const dist = Math.hypot(tx - d.x, tz - d.z);
    if (dist < 0.5) {
      d.lookT += dt;
      d.facing += dt * 1.5; // look around
      if (d.lookT > 2.2) { d.state = 'return'; }
    } else speed = d.def.speed * 1.4;
  } else if (d.state === 'chase') {
    tx = player.x; tz = player.z;
    speed = d.def.chase;
    if (Math.hypot(tx - d.x, tz - d.z) < 1.3) { onCaught(); return; }
  } else if (d.state === 'return') {
    // walk back to the nearest patrol waypoint, then resume patrol
    let best = 0, bestD = 1e9;
    d.wps.forEach((w, i) => { const dd = Math.hypot(w[0] - d.x, w[1] - d.z); if (dd < bestD) { bestD = dd; best = i; } });
    d.wpIdx = best;
    d.state = 'patrol';
  }
  if (speed > 0) {
    const dx = tx - d.x, dz = tz - d.z, len = Math.hypot(dx, dz) || 1;
    d.x += (dx / len) * speed * dt;
    d.z += (dz / len) * speed * dt;
    d.facing = Math.atan2(dx, dz);
    d.walkPhase += dt * 10;
  }
  const g = d.parts.group;
  g.position.set(d.x, 0, d.z);
  g.rotation.y = d.facing;
  g.position.y = Math.abs(Math.sin(d.walkPhase)) * 0.06;
  d.parts.blob.position.set(d.x, 0.02, d.z);
}
function updateSpots(dt) {
  for (const s of spots) {
    s.angle = s.base + Math.sin(Game.time * s.speed) * s.range;
    const lx = s.cx + Math.sin(s.angle) * 4.5, lz = s.cz + Math.cos(s.angle) * 4.5;
    // cone leans from the pole head toward the lit patch
    s.cone.position.set((s.cx + lx) / 2, 3.1, (s.cz + lz) / 2);
    s.cone.rotation.z = Math.sin(s.angle) * 0.55;
    s.cone.rotation.x = -Math.cos(s.angle) * 0.55;
    s.pool.position.set(lx, 0.05, lz);
    // detection: player inside the lit patch, not hidden in a bush
    const inLight = Math.hypot(player.x - lx, player.z - lz) < s.r;
    let hidden = false;
    for (const b of bushes) if (Math.hypot(player.x - b.x, player.z - b.z) < b.r) hidden = true;
    if (inLight && !hidden && alertLockedT <= 0) {
      litNow = true;
      alert = Math.min(100, alert + 30 * dt);
      if (alert > 60 && Math.random() < dt * 0.5) showToast('💡 SPOTLIGHT! MOVE!', 1200);
    }
  }
}
function inBush() {
  for (const b of bushes) if (Math.hypot(player.x - b.x, player.z - b.z) < b.r) return true;
  return false;
}

// ---------------------------------------------------------------- loot / dash / distraction
function tryGrab() {
  if (Game.state !== 'playing') return;
  for (const L of loots) {
    if (L.taken) continue;
    if (Math.hypot(L.x - player.x, L.z - player.z) < 1.6) {
      L.taken = true; L.mesh.visible = false;
      lootGot++;
      Game.score += L.def.value;
      AudioSys.grab();
      showToast('✨ ' + L.def.label + ' +' + L.def.value, 1500);
      if (lootGot === 1) unlockAchievement('first-shine', 'First Shine! +grabbed shiny loot');
      if (lootGot === lootTotal) {
        gateOpen = true;
        exitGate.userData.mat.emissive.setHex(0x2a8a2a);
        AudioSys.jingle();
        showToast('🚪 GATE OPEN — SLIP OUT THE FAR END!', 3000);
      }
      updateHUD();
      return;
    }
  }
}
function doDash() {
  if (Game.yardIdx < 1 || dashCd > 0 || dashT > 0 || Game.state !== 'playing') return;
  let mx = 0, mz = 0;
  if (keys['KeyD']) mz -= 1; if (keys['KeyA']) mz += 1;
  if (keys['KeyW']) mx -= 1; if (keys['KeyS']) mx += 1;
  if (mx === 0 && mz === 0) { mx = Math.sin(player.facing); mz = Math.cos(player.facing); }
  const len = Math.hypot(mx, mz);
  dashDirX = mx / len; dashDirZ = mz / len;
  dashT = 0.28; dashCd = 2.5;
  AudioSys.dash();
  hearNoise(player.x, player.z, 6); // dashing is loud
}
function throwCap() {
  if (Game.yardIdx < 2 || Game.caps <= 0 || Game.state !== 'playing') return;
  Game.caps--;
  const tx = player.x + Math.sin(player.facing) * 4.5;
  const tz = player.z + Math.cos(player.facing) * 4.5;
  thrownCap = { x: tx, z: tz, mesh: null };
  const m = new THREE.Mesh(GEO.cyl, mat(0xc0c8d8, 0x333333));
  m.scale.set(1.2, 0.4, 1.2); m.position.set(tx, 0.4, tz);
  scene.add(m);
  thrownCap.mesh = m;
  capT = 6; // cap stays shiny for 6s; dogs investigate the landing spot
  AudioSys.throwCap();
  showToast('🪙 SHINY CAP THROWN — ' + Game.caps + ' LEFT', 1400);
  hearNoise(tx, tz, 9);
  updateHUD();
}

// ---------------------------------------------------------------- alert + caught
function onCaught() {
  if (alertLockedT > 0 || Game.state !== 'playing') return;
  Game.lives--;
  Game.caughtThisRun++;
  AudioSys.caught();
  caughtFlash.style.opacity = 1;
  setTimeout(() => { caughtFlash.style.opacity = 0; }, 350);
  if (Game.lives <= 0) {
    saveBest(); submitScore();
    Game.state = 'gameover';
    $('final-score').textContent = Game.score;
    $('gameover-best').textContent = Game.best > 0 ? 'BEST SCORE: ' + Game.best : '';
    showScreen('gameover-screen');
    return;
  }
  showToast('🐶 CAUGHT! ' + Game.lives + (Game.lives === 1 ? ' LIFE' : ' LIVES') + ' LEFT', 2500);
  // respawn at the entrance, dogs reset to patrol, alert resets, brief grace
  const Y = YARDS[Game.yardIdx];
  player.x = 0; player.z = 8; player.facing = Math.PI;
  player.crouched = false;
  alert = 0; alertLockedT = 2.0;
  for (const d of dogs) {
    const wp = d.wps[0];
    d.x = wp[0]; d.z = wp[1]; d.state = 'patrol'; d.wpIdx = 1; d.pauseT = 0; d.loseT = 0;
  }
  updateHUD();
}

// ---------------------------------------------------------------- yard flow
function startGame() {
  Game.score = 0; Game.lives = 3; Game.caughtThisRun = 0; Game.ogScoreSent = false;
  startYard(0);
}
function startYard(idx) {
  Game.yardIdx = idx;
  const Y = buildYard(idx);
  spawnDogs(idx);
  $('intro-title').textContent = 'YARD ' + (idx + 1) + ' — ' + Y.name;
  $('intro-sub').textContent = Y.sub;
  $('intro-story').textContent = Y.story;
  $('intro-unlock').textContent = Y.unlock === 'dash'
    ? '🔓 NEW TRICK: DASH (Shift) — fast, but noisy!'
    : Y.unlock === 'distract'
      ? '🔓 NEW TRICK: DISTRACTION (Q) — throw a shiny cap, dogs run to it! (3 caps)'
      : '';
  Game.state = 'intro';
  showScreen('intro-card');
  updateHUD();
}
function beginPlay() {
  AudioSys.init(); AudioSys.resume();
  Game.state = 'playing';
  showScreen(null);
}
function yardCleared() {
  const Y = YARDS[Game.yardIdx];
  const timeBonus = Math.max(0, Math.round((Y.parTime - Game.yardTime) * 5));
  const ghostBonus = Game.maxAlert <= 50 ? 200 : 0;
  Game.score += timeBonus + ghostBonus;
  if (Game.maxAlert <= 50) unlockAchievement('ghost-yard', 'Ghost Raccoon! Cleared a yard nearly unseen');
  if (Game.yardIdx === 2 && Game.caughtThisRun === 0) unlockAchievement('never-caught', 'Never Caught! A perfect heist');
  const hasTrophy = loots.some(L => L.kind === 'trophy' && L.taken);
  if (hasTrophy) unlockAchievement('golden-trophy', 'Golden Trophy stolen!');
  saveBest();
  AudioSys.jingle();
  Game.state = 'yardclear';
  $('clear-title').textContent = Game.yardIdx === 2 ? 'ALL YARDS CLEARED!' : 'YARD ' + (Game.yardIdx + 1) + ' CLEARED!';
  $('clear-story').textContent = 'Loot ' + lootGot + '/' + lootTotal +
    '  ·  Time bonus +' + timeBonus +
    (ghostBonus ? '  ·  Ghost bonus +' + ghostBonus + ' (never really seen!)' : '  ·  Spotted too much for a ghost bonus');
  $('clear-score').textContent = Game.score;
  showScreen('yardclear-screen');
}
function nextYard() {
  if (Game.yardIdx >= 2) {
    Game.state = 'victory';
    $('victory-score').textContent = Game.score;
    $('victory-best').textContent = Game.best > 0 ? 'BEST SCORE: ' + Game.best : '';
    showScreen('victory-screen');
    submitScore();
  } else {
    startYard(Game.yardIdx + 1);
  }
}
function togglePause() {
  if (Game.state === 'playing') { Game.state = 'paused'; showScreen('pause-screen'); }
  else if (Game.state === 'paused') { Game.state = 'playing'; showScreen(null); }
}

// ---------------------------------------------------------------- HUD
function updateHUD() {
  alertBar.style.width = Math.round(alert) + '%';
  alertBar.classList.toggle('hot', alert >= 60);
  alertNum.textContent = Math.round(alert);
  livesNum.textContent = '● '.repeat(Math.max(0, Game.lives)).trim() || '—';
  scoreVal.textContent = Game.score;
  levelLabel.textContent = 'YARD ' + (Game.yardIdx + 1) + ' — ' + YARDS[Game.yardIdx].name;
  lootLabel.textContent = 'LOOT ' + lootGot + '/' + lootTotal;
  lootNum.textContent = lootGot;
  const tricks = [];
  if (Game.yardIdx >= 1) tricks.push(dashCd > 0 ? 'DASH ⏳' : 'DASH ✓');
  if (Game.yardIdx >= 2) tricks.push('CAPS ×' + Game.caps);
  abilityName.textContent = tricks.length ? tricks.join('  ·  ') : 'SNEAK';
  abilitySub.textContent = Game.yardIdx >= 2 ? 'C crouch · E grab · Shift dash · Q throw cap'
    : Game.yardIdx >= 1 ? 'C crouch · E grab · Shift dash' : 'C crouch · E grab';
}

// ---------------------------------------------------------------- player update
let litNow = false;
function updatePlayer(dt) {
  const Y = YARDS[Game.yardIdx];
  const zBot = 10 - Y.zLen;
  const g = player.parts.group;
  if (dashT > 0) {
    dashT -= dt;
    player.x += dashDirX * 9 * dt;
    player.z += dashDirZ * 9 * dt;
    player.facing = Math.atan2(dashDirX, dashDirZ);
    player.walkPhase += dt * 18;
  } else {
    let mx = 0, mz = 0;
    if (keys['KeyD']) mz -= 1; if (keys['KeyA']) mz += 1;
    if (keys['KeyW']) mx -= 1; if (keys['KeyS']) mx += 1;
    const moving = (mx !== 0 || mz !== 0);
    player.moving = moving;
    if (moving) {
      const len = Math.hypot(mx, mz); mx /= len; mz /= len;
      const sp = player.crouched ? 2.2 : 4.4;
      player.x += mx * sp * dt;
      player.z += mz * sp * dt;
      player.facing = Math.atan2(mx, mz);
      player.walkPhase += dt * (player.crouched ? 6 : 11);
    }
  }
  // bounds + obstacle push-out
  player.x = clamp(player.x, -Y.bx + 0.6, Y.bx - 0.6);
  player.z = clamp(player.z, zBot + 0.6, 9.4);
  for (const o of obstacles) {
    const dx = player.x - o.x, dz = player.z - o.z;
    const d = Math.hypot(dx, dz), min = o.r + 0.45;
    if (d < min && d > 0.001) {
      player.x = o.x + (dx / d) * min;
      player.z = o.z + (dz / d) * min;
    }
  }
  g.position.set(player.x, 0, player.z);
  g.rotation.y = player.facing;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 0.08 : 0;
  g.position.y = bob + (player.crouched ? -0.12 : 0);
  g.scale.y = player.crouched ? 0.82 : 1;
  player.parts.blob.position.set(player.x, 0.02, player.z);
  player.parts.blob.scale.setScalar(player.crouched ? 0.85 : 1);
  // loot bob + spin
  for (const L of loots) {
    if (L.taken) continue;
    L.mesh.rotation.y += dt * 2;
    L.mesh.position.y = 0.55 + Math.sin(Game.time * 2 + L.phase) * 0.12;
  }
  // thrown cap expires
  if (thrownCap) {
    capT -= dt;
    if (capT <= 0) { scene.remove(thrownCap.mesh); thrownCap = null; }
  }
  // exit gate
  if (gateOpen && player.z < zBot + 1.4 && Math.abs(player.x) < 2.2) yardCleared();
}

// ---------------------------------------------------------------- input
window.addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) { keys[e.code] = true; return; }
  keys[e.code] = true;
  AudioSys.init(); AudioSys.resume();
  if (Game.state === 'playing') {
    if (e.code === 'KeyC') { player.crouched = !player.crouched; showToast(player.crouched ? '🤫 CROUCHED — HARD TO SPOT' : '🏃 STANDING', 900); }
    if (e.code === 'KeyE') tryGrab();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') doDash();
    if (e.code === 'KeyQ') throwCap();
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (Game.state === 'playing' || Game.state === 'paused') togglePause();
  }
  if (e.code === 'KeyM') {
    Game.muted = AudioSys.toggleMute();
    showToast(Game.muted ? '🔇 MUTED' : '🔊 SOUND ON', 1200);
  }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) for (const k in keys) keys[k] = false; });
canvas.addEventListener('mousedown', () => {
  AudioSys.init(); AudioSys.resume();
  if (Game.state === 'playing') tryGrab();
});
$('start-btn').addEventListener('click', () => { startGame(); });
$('intro-btn').addEventListener('click', () => { beginPlay(); });
$('clear-btn').addEventListener('click', () => { nextYard(); });
$('resume-btn').addEventListener('click', () => { togglePause(); });
$('quit-btn').addEventListener('click', () => { Game.state = 'title'; showScreen('title-screen'); refreshTitleBest(); });
$('retry-btn').addEventListener('click', () => { startGame(); });
$('gameover-title-btn').addEventListener('click', () => { Game.state = 'title'; showScreen('title-screen'); refreshTitleBest(); });
$('victory-retry-btn').addEventListener('click', () => { startGame(); });
$('victory-title-btn').addEventListener('click', () => { Game.state = 'title'; showScreen('title-screen'); refreshTitleBest(); });
function refreshTitleBest() {
  $('title-best').textContent = Game.best > 0 ? 'BEST SCORE: ' + Game.best + '  ·  GRAB EVERY SHINY THING IN ALL 3 YARDS!' : 'GRAB EVERY SHINY THING IN ALL 3 YARDS — AND DON\'T WAKE THE DOGS!';
}
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------- main loop
const clock = new THREE.Clock();
let fpsFrames = 0, fpsTime = 0, cricketT = 0;
function animate() {
  requestAnimationFrame(animate);
  const realDt = clock.getDelta();
  const dt = Math.min(realDt, 0.05);
  Game.time += dt;
  if (Game.state === 'playing') {
    Game.yardTime += dt;
    alertLockedT = Math.max(0, alertLockedT - dt);
    dashCd = Math.max(0, dashCd - dt);
    updatePlayer(dt);
    for (const d of [...dogs]) updateDog(d, dt);
    litNow = false;
    updateSpots(dt);
    const anyChase = dogs.some(d => d.state === 'chase');
    if (anyChase && alertLockedT <= 0) alert = Math.min(100, alert + 45 * dt);
    else if (!litNow && !anyChase) alert = Math.max(0, alert - 14 * dt);
    Game.maxAlert = Math.max(Game.maxAlert, alert);
    if (alert >= 100) onCaught();
    // crickets: quiet random chirps while sneaking
    cricketT -= dt;
    if (cricketT <= 0) { cricketT = rand(0.9, 2.2); if (Math.random() < 0.7) AudioSys.cricket(); }
    updateHUD();
    if (!Game.readyCalled) callOgReady();
  }
  // camera: 3/4 top-down, follows the raccoon down the yard
  const tx = player.x * 0.5, tz = player.z - 3;
  camera.position.lerp(_v.set(tx, 15, player.z + 11), Math.min(1, dt * 5));
  camera.lookAt(_v2.set(tx, 0, tz));
  renderer.render(scene, camera);
  fpsFrames++; fpsTime += realDt;
  if (fpsTime >= 0.5) { fpsEl.textContent = Math.round(fpsFrames / fpsTime) + ' FPS'; fpsFrames = 0; fpsTime = 0; }
}

// ---------------------------------------------------------------- debug hook (testing only; does not affect normal play)
window.__rh = {
  version: '1.0.0',
  get state() { return Game.state; },
  get yard() { return Game.yardIdx + 1; },
  get loot() { return lootGot; },
  get lootTotal() { return lootTotal; },
  get alert() { return Math.round(alert); },
  get lives() { return Game.lives; },
  get caps() { return Game.caps; },
  get score() { return Game.score; },
  get gateOpen() { return gateOpen; },
  get crouched() { return player.crouched; },
  get dashReady() { return dashCd <= 0; },
  get dogs() { return dogs.map(d => ({ kind: d.kind, state: d.state, x: +d.x.toFixed(1), z: +d.z.toFixed(1) })); },
  get spots() { return spots.map(s => ({ x: +s.pool.position.x.toFixed(1), z: +s.pool.position.z.toFixed(1) })); },
  get pos() { return { x: +player.x.toFixed(1), z: +player.z.toFixed(1) }; },
  get inBush() { return inBush(); },
  get maxAlert() { return Math.round(Game.maxAlert); },
  start: () => startGame(),
  begin: () => beginPlay(),
  toYard: n => { startYard(Math.max(0, Math.min(2, n - 1))); beginPlay(); },
  setAlert: v => { alert = v; },
  setLives: v => { Game.lives = v; },
  playerTo: (x, z) => { player.x = x; player.z = z; },
  dogNear: () => {
    const d = dogs[0];
    if (!d) return false;
    d.x = player.x + 1; d.z = player.z; d.state = 'chase';
    return true;
  },
  grabAll: () => { for (const L of [...loots]) { if (!L.taken) { player.x = L.x; player.z = L.z; tryGrab(); } } },
  giveCaps: n => { Game.caps = n; },
  exit: () => { player.x = 0; player.z = 10 - YARDS[Game.yardIdx].zLen + 0.8; },
};

// ---------------------------------------------------------------- boot
refreshTitleBest();
buildYard(0);
$('loading').remove();
animate();
