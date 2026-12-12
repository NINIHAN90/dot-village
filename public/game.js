/**
 * 소소한 동네 마을 — 게임 본체
 *
 * - 마을 지도/오브젝트는 world.js, 물건은 items.js, 그림은 art.js/avatars.js에 있습니다.
 * - 서버(worker.js)와는 /ws WebSocket으로 이야기합니다.
 * - WebSocket이 막힌 정적 미리보기에서도 혼자 걷고 줍는 것이 되도록
 *   연결 실패 시 조용히 오프라인 모드로 내려갑니다.
 */
(function () {
  'use strict';

  const TILE = 16;
  const WORLD = window.WORLD;
  const ITEMS = window.ITEMS;
  const ART = window.ART;
  const SPR = window.AVATAR_SPRITES;
  const WORLD_W = WORLD.width * TILE;
  const WORLD_H = WORLD.height * TILE;
  const TOTAL_ITEMS = ITEMS.length;
  const STORE_KEY = 'dotvillage.save.v1';
  const SPEED = 94;
  const PICK_RADIUS = 28;
  const BUBBLE_MS = 5000;

  /* ------------------------------------------------------------------ 저장 */
  function loadSave() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return {};
      const v = JSON.parse(raw);
      return v && typeof v === 'object' ? v : {};
    } catch (e) { return {}; }
  }

  const save = loadSave();

  function persist() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        nickname: S.nickname,
        avatar: S.avatar,
        collection: Array.from(S.collection)
      }));
    } catch (e) { /* 저장 공간이 없어도 게임은 계속됩니다 */ }
  }

  /* ------------------------------------------------------------------ 화면 요소 */
  const $ = function (sel) { return document.querySelector(sel); };
  const dom = {
    canvas: $('#world'),
    conn: $('#conn'), connText: $('#connText'),
    bag: $('#bag'), bagCount: $('#bagCount'),
    btnBook: $('#btnBook'), btnAvatar: $('#btnAvatar'), btnSound: $('#btnSound'),
    chatPanel: $('#chatPanel'), chatToggle: $('#chatToggle'), chatLog: $('#chatLog'),
    chatBar: $('#chatBar'), chatInput: $('#chatInput'), chatSend: $('#chatSend'),
    dpad: $('#dpad'), actionBtn: $('#actionBtn'),
    toast: $('#toast'),
    entry: $('#entry'), nickInput: $('#nickInput'), avatarList: $('#avatarList'), enterBtn: $('#enterBtn'),
    bookModal: $('#bookModal'), bookClose: $('#bookClose'), bookGrid: $('#bookGrid'),
    bookCount: $('#bookCount'), bookHintText: $('#bookHintText'),
    avatarModal: $('#avatarModal'), avatarClose: $('#avatarClose'), editNickInput: $('#editNickInput'),
    editAvatarList: $('#editAvatarList'), avatarSave: $('#avatarSave'),
    celebrate: $('#celebrate'), celebrateClose: $('#celebrateClose'),
    avatarTitle: $('#avatarTitle')
  };

  const ctx = dom.canvas.getContext('2d');
  const FONT_STACK = getComputedStyle(document.body).fontFamily;
  const FONT_11 = '700 11px ' + FONT_STACK;
  const FONT_115 = '600 11.5px ' + FONT_STACK;
  const FONT_11B = '800 11px ' + FONT_STACK;

  const ground = ART.buildGround(WORLD);
  const objects = ART.buildObjects(WORLD);

  /* ------------------------------------------------------------------ 상태 */
  const S = {
    joined: false,
    nickname: typeof save.nickname === 'string' ? save.nickname : '',
    avatar: Number.isInteger(save.avatar) ? Math.max(0, Math.min(window.AVATARS.length - 1, save.avatar)) : 0,
    collection: new Set(Array.isArray(save.collection) ? save.collection : []),
    selfId: null,
    connected: false,
    offline: false,
    connecting: false,
    tries: 0,
    playerCount: 1,
    sound: true,
    celebrating: false,
    bookOpen: false,
    avatarOpen: false
  };

  const self = {
    id: 'me',
    nickname: S.nickname,
    avatar: S.avatar,
    x: WORLD.spawn.x * TILE,
    y: WORLD.spawn.y * TILE,
    dir: 'down',
    moving: false,
    animT: 0,
    bubble: null
  };

  const players = new Map();      // id -> player (다른 사람들)
  const hiddenItems = new Set();  // 서버 기준 지금 마을에서 사라진 물건
  const nearItems = [];           // 지금 가까이 있는 물건들

  const items = ITEMS.map(function (def, i) {
    return { def: def, x: def.x * TILE, y: def.y * TILE, phase: i * 1.73 };
  });

  let zoom = 3;
  let viewW = 0, viewH = 0, dpr = 1;
  let cam = { x: 0, y: 0 };
  let camTarget = { x: 0, y: 0 };
  let walkPath = null;   // [{x,y}] 픽셀 좌표
  let walkMark = null;   // 터치 이동 표시
  let nearItem = null;
  let lastMoveSent = { x: -1, y: -1, dir: '', t: 0 };

  /* ------------------------------------------------------------------ 충돌 지도 */
  function buildSolidMap() {
    const solid = new Uint8Array(WORLD.width * WORLD.height);
    for (let y = 0; y < WORLD.height; y++) {
      for (let x = 0; x < WORLD.width; x++) {
        if (WORLD.map[y][x] === '~') solid[y * WORLD.width + x] = 1;
      }
    }
    WORLD.objects.forEach(function (o) {
      const fp = footprint(o);
      if (!fp) return;
      const tx0 = Math.floor(fp.x0 / TILE), tx1 = Math.floor((fp.x1 - 0.01) / TILE);
      const ty0 = Math.floor(fp.y0 / TILE), ty1 = Math.floor((fp.y1 - 0.01) / TILE);
      for (let ty = Math.max(0, ty0); ty <= Math.min(WORLD.height - 1, ty1); ty++) {
        for (let tx = Math.max(0, tx0); tx <= Math.min(WORLD.width - 1, tx1); tx++) {
          solid[ty * WORLD.width + tx] = 1;
        }
      }
    });
    return solid;
  }

  function footprint(o) {
    const x = o.x * TILE, y = o.y * TILE;
    switch (o.kind) {
      case 'house': return { x0: x - 48, x1: x + 48, y0: y - 46, y1: y - 2 };
      case 'bakery': return { x0: x - 60, x1: x + 60, y0: y - 56, y1: y - 2 };
      case 'well': return { x0: x - 17, x1: x + 17, y0: y - 18, y1: y };
      case 'bench': return { x0: x - 15, x1: x + 15, y0: y - 8, y1: y };
      case 'lamp': return { x0: x - 4, x1: x + 4, y0: y - 5, y1: y };
      case 'postbox': return { x0: x - 6, x1: x + 6, y0: y - 6, y1: y };
      case 'fence_h': return { x0: x - 8, x1: x + 8, y0: y - 6, y1: y };
      case 'fence_v': return { x0: x - 4, x1: x + 4, y0: y - 12, y1: y };
      case 'tree': {
        const w = o.size === 'big' ? 10 : 7;
        return { x0: x - w, x1: x + w, y0: y - 9, y1: y };
      }
      case 'cherry': return { x0: x - 10, x1: x + 10, y0: y - 10, y1: y };
      case 'bush': return { x0: x - 10, x1: x + 10, y0: y - 7, y1: y };
      case 'rock': return { x0: x - 8, x1: x + 8, y0: y - 7, y1: y };
      case 'pot': return { x0: x - 6, x1: x + 6, y0: y - 7, y1: y };
      case 'signpost': return { x0: x - 5, x1: x + 5, y0: y - 8, y1: y };
      default: return null;
    }
  }

  const SOLID = buildSolidMap();

  function solidAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= WORLD.width || ty >= WORLD.height) return true;
    return SOLID[ty * WORLD.width + tx] === 1;
  }

  function tileFree(px, py) {
    return !solidAt(Math.floor(px / TILE), Math.floor(py / TILE));
  }

  // 플레이어 발밑 상자(9x7)가 지나갈 수 있는지
  function canStand(px, py) {
    const hw = 4.5, hh = 7;
    return tileFree(px - hw, py - hh) && tileFree(px + hw, py - hh) &&
           tileFree(px - hw, py - 0.5) && tileFree(px + hw, py - 0.5);
  }

  function segmentClear(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(d / 5));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!canStand(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------ 길찾기 */
  function findPath(fromX, fromY, toX, toY) {
    const sx = Math.floor(fromX / TILE), sy = Math.floor(fromY / TILE);
    let tx = Math.floor(toX / TILE), ty = Math.floor(toY / TILE);
    if (solidAt(tx, ty)) {
      // 누른 곳이 막힌 칸이면 가까운 빈 칸으로
      let best = null;
      for (let r = 1; r <= 6 && !best; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            const nx = tx + dx, ny = ty + dy;
            if (!solidAt(nx, ny)) {
              const d = (nx - tx) * (nx - tx) + (ny - ty) * (ny - ty);
              if (!best || d < best.d) best = { x: nx, y: ny, d: d };
            }
          }
        }
      }
      if (!best) return null;
      tx = best.x; ty = best.y;
    }
    if (sx === tx && sy === ty) return [{ x: toX, y: toY }];

    const w = WORLD.width, h = WORLD.height;
    const prev = new Int32Array(w * h).fill(-1);
    const start = sy * w + sx, goal = ty * w + tx;
    const queue = [start];
    prev[start] = start;
    const dirs = [1, -1, w, -w];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      if (cur === goal) break;
      const cx = cur % w, cy = (cur / w) | 0;
      for (let i = 0; i < 4; i++) {
        const n = cur + dirs[i];
        if (n < 0 || n >= w * h) continue;
        const nx = n % w, ny = (n / w) | 0;
        if (Math.abs(nx - cx) + Math.abs(ny - cy) !== 1) continue;
        if (prev[n] !== -1 || solidAt(nx, ny)) continue;
        prev[n] = cur;
        queue.push(n);
      }
    }
    if (prev[goal] === -1) return null;

    const cells = [];
    let cur = goal;
    while (cur !== start) {
      cells.push(cur);
      cur = prev[cur];
      if (cells.length > w * h) return null;
    }
    cells.reverse();

    let pts = cells.map(function (c) {
      const cx = c % w, cy = (c / w) | 0;
      return { x: cx * TILE + 8, y: cy * TILE + 13 };
    });
    pts.push({ x: toX, y: toY });

    // 곧게 걸을 수 있는 구간은 합치기
    const out = [];
    let px = fromX, py = fromY;
    let i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      for (; j > i; j--) {
        if (segmentClear(px, py, pts[j].x, pts[j].y)) break;
      }
      const p = pts[j];
      out.push(p);
      px = p.x; py = p.y;
      i = j + 1;
    }
    return out;
  }

  /* ------------------------------------------------------------------ 입력 */
  const keys = { up: false, down: false, left: false, right: false };

  const KEYMAP = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right',
    W: 'up', S: 'down', A: 'left', D: 'right'
  };

  function anyKey() { return keys.up || keys.down || keys.left || keys.right; }

  function isTyping() {
    const a = document.activeElement;
    return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
  }

  window.addEventListener('keydown', function (e) {
    if (anyOverlayOpen()) return;
    const dir = KEYMAP[e.key];
    if (dir) {
      keys[dir] = true;
      walkPath = null;
      e.preventDefault();
      return;
    }
    if (isTyping()) {
      if (e.key === 'Escape') dom.chatInput.blur();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      doCollect(true);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      openChat();
    }
  }, { passive: false });

  window.addEventListener('keyup', function (e) {
    const dir = KEYMAP[e.key];
    if (dir) keys[dir] = false;
  });

  window.addEventListener('blur', function () {
    keys.up = keys.down = keys.left = keys.right = false;
  });

  // 모바일 D-pad
  const dpadState = { up: false, down: false, left: false, right: false };
  Array.prototype.forEach.call(document.querySelectorAll('.dpad-btn'), function (btn) {
    const dir = btn.dataset.dir;
    const press = function (e) {
      e.preventDefault();
      dpadState[dir] = true;
      btn.classList.add('on');
      walkPath = null;
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    };
    const release = function () {
      dpadState[dir] = false;
      btn.classList.remove('on');
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });

  // [줍기!] 버튼 (모바일·태블릿)
  dom.actionBtn.addEventListener('click', function (e) {
    e.preventDefault();
    doCollect(true);
  });

  // 화면 눌러 걷기
  dom.canvas.addEventListener('pointerdown', function (e) {    if (isTyping()) dom.chatInput.blur();
    if (!S.joined || anyOverlayOpen()) return;
    const rect = dom.canvas.getBoundingClientRect();
    const wx = (e.clientX - rect.left) / zoom + cam.x;
    const wy = (e.clientY - rect.top) / zoom + cam.y;
    const path = findPath(self.x, self.y, wx, wy);
    if (path && path.length) {
      walkPath = path;
      walkMark = { x: path[path.length - 1].x, y: path[path.length - 1].y, until: performance.now() + 900 };
    }
  });

  /* ------------------------------------------------------------------ 이동 */
  function moveAxis(dx, dy) {
    if (dx) {
      const nx = self.x + dx;
      if (canStand(nx, self.y)) self.x = nx;
    }
    if (dy) {
      const ny = self.y + dy;
      if (canStand(self.x, ny)) self.y = ny;
    }
    self.x = Math.max(8, Math.min(WORLD_W - 8, self.x));
    self.y = Math.max(12, Math.min(WORLD_H - 4, self.y));
  }

  function updateSelf(dt) {
    let dx = 0, dy = 0;
    if (keys.left || dpadState.left) dx -= 1;
    if (keys.right || dpadState.right) dx += 1;
    if (keys.up || dpadState.up) dy -= 1;
    if (keys.down || dpadState.down) dy += 1;

    let moving = false;

    if (dx || dy) {
      walkPath = null;
      const len = Math.hypot(dx, dy) || 1;
      const step = SPEED * dt;
      moveAxis((dx / len) * step, (dy / len) * step);
      self.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
      moving = true;
    } else if (walkPath && walkPath.length) {
      const target = walkPath[0];
      const ddx = target.x - self.x, ddy = target.y - self.y;
      const dist = Math.hypot(ddx, ddy);
      if (dist < 3) {
        walkPath.shift();
      } else {
        const step = Math.min(SPEED * dt, dist);
        const nx = self.x + (ddx / dist) * step;
        const ny = self.y + (ddy / dist) * step;
        if (canStand(nx, ny)) {
          self.dir = Math.abs(ddx) > Math.abs(ddy) ? (ddx < 0 ? 'left' : 'right') : (ddy < 0 ? 'up' : 'down');
          self.x = nx; self.y = ny;
          moving = true;
        } else {
          walkPath = null;
        }
      }
    }

    if (moving) {
      self.animT += SPEED * dt;
    } else {
      self.animT = 0;
    }
    self.moving = moving;

    // 서버로 내 위치 알리기
    const now = performance.now();
    if (S.joined && now - lastMoveSent.t > 90) {
      const moved = Math.abs(self.x - lastMoveSent.x) > 0.6 || Math.abs(self.y - lastMoveSent.y) > 0.6;
      if (moved || self.dir !== lastMoveSent.dir) {
        lastMoveSent = { x: self.x, y: self.y, dir: self.dir, t: now };
        net.send({ t: 'move', x: Math.round(self.x * 10) / 10, y: Math.round(self.y * 10) / 10, dir: self.dir });
      } else {
        lastMoveSent.t = now;
      }
    }
  }

  function updatePlayers(dt) {
    const k = 1 - Math.exp(-dt * 14);
    players.forEach(function (p) {
      p.x += (p.tx - p.x) * k;
      p.y += (p.ty - p.y) * k;
      const speed = Math.hypot(p.tx - p.x, p.ty - p.y);
      p.moving = speed > 0.35;
      if (p.moving) p.animT += speed * 8;
      else p.animT = 0;
    });
  }

  /* ------------------------------------------------------------------ 물건 */
  function itemAvailable(it) {
    if (S.collection.has(it.def.id)) return false;
    if (hiddenItems.has(it.def.id)) return false;
    return true;
  }

  function findNearItem() {
    let best = null, bestD = PICK_RADIUS;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!itemAvailable(it)) continue;
      const d = Math.hypot(it.x - self.x, it.y - (self.y - 2));
      if (d < bestD) { bestD = d; best = it; }
    }
    return best;
  }

  function josa(word, withBatchim, without) {
    if (!word) return without;
    const code = word.charCodeAt(word.length - 1);
    if (code < 0xac00 || code > 0xd7a3) return without;
    return (code - 0xac00) % 28 === 0 ? without : withBatchim;
  }

  function doCollect(showHint) {
    if (!S.joined) return;
    const it = findNearItem();
    if (!it) {
      if (showHint) toast('가까이에 주울 물건이 없어요');
      return;
    }
    const def = it.def;
    // 먼저 숨기고 서버에 알림 (실패하면 되돌림)
    hiddenItems.add(def.id);
    S.collection.add(def.id);
    persist();
    updateBag();
    burst(it.x, it.y - 10, '#ffe9a8', 14);
    sfx.pickup();
    if (S.connected) net.send({ t: 'collect', itemId: def.id });
    const count = S.collection.size;
    toast(def.name + josa(def.name, '을', '를') + ' 주웠어요 · ' + count + '/' + TOTAL_ITEMS);
    if (!S.connected) appendChat({ system: true, text: self.nickname + '님이 ' + def.name + josa(def.name, '을', '를') + ' 주웠어요' });
    if (count >= TOTAL_ITEMS && !S.celebrating) {
      setTimeout(celebrate, 450);
    }
  }

  function onCollectFail(itemId, reason) {
    hiddenItems.delete(itemId);
    // 내가 주웠다고 착각한 것을 되돌리기
    S.collection.delete(itemId);
    persist();
    updateBag();
    toast(reason === 'taken' ? '다른 사람이 먼저 주웠어요' : '지금은 주울 수 없어요');
  }

  /* ------------------------------------------------------------------ 파티클 */
  const particles = [];
  let lastBakerySmoke = 0;
  let lastPetal = 0;

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 12 + Math.random() * 34;
      particles.push({
        kind: 'spark', x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 18,
        life: 0.55 + Math.random() * 0.5, max: 1,
        color: color, size: Math.random() < 0.4 ? 2 : 1
      });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') p.vy += 120 * dt;
      if (p.kind === 'smoke') { p.vy -= 4 * dt; p.x += Math.sin((p.life) * 3) * 4 * dt; }
      if (p.kind === 'petal') {
        p.phase += dt * 2.4;
        p.x += Math.sin(p.phase) * 16 * dt;
        p.y += p.vy * dt;
      }
    }
    // 벚꽃잎
    lastPetal += dt;
    if (lastPetal > 0.22) {
      lastPetal = 0;
      const cherries = WORLD.objects.filter(function (o) { return o.kind === 'cherry'; });
      const o = cherries[Math.floor(Math.random() * cherries.length)];
      if (o) {
        particles.push({
          kind: 'petal', x: o.x * TILE + (Math.random() - 0.5) * 40,
          y: o.y * TILE - 28 - Math.random() * 16,
          vx: 0, vy: 10 + Math.random() * 10, phase: Math.random() * 6,
          life: 4, max: 4, color: Math.random() < 0.5 ? '#ffd0e2' : '#f2a8c4', size: 2
        });
      }
    }
    // 빵집 굴뚝 연기
    lastBakerySmoke += dt;
    if (lastBakerySmoke > 0.5) {
      lastBakerySmoke = 0;
      const bakery = WORLD.objects.filter(function (o) { return o.kind === 'bakery'; })[0];
      if (bakery) {
        particles.push({
          kind: 'smoke', x: bakery.x * TILE + 36, y: bakery.y * TILE - 96,
          vx: 4 + Math.random() * 4, vy: -7 - Math.random() * 4, life: 2.4, max: 2.4,
          color: 'rgba(255,250,240,.7)', size: 4
        });
      }
    }
  }

  /* ------------------------------------------------------------------ 소리 */
  const sfx = (function () {
    let ac = null;
    function audio() {
      if (!S.sound) return null;
      if (!ac) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ac = new C();
      }
      if (ac.state === 'suspended') ac.resume();
      return ac;
    }
    function tone(freq, dur, type, gain, delay) {
      const a = audio();
      if (!a) return;
      const t0 = a.currentTime + (delay || 0);
      const osc = a.createOscillator();
      const g = a.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.06, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(a.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }
    return {
      pickup: function () { tone(660, 0.09, 'square', 0.05); tone(990, 0.12, 'square', 0.045, 0.07); tone(1320, 0.16, 'triangle', 0.035, 0.15); },
      chat: function () { tone(520, 0.06, 'sine', 0.035); },
      join: function () { tone(440, 0.08, 'sine', 0.03); tone(660, 0.1, 'sine', 0.03, 0.08); },
      fanfare: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.18, 'triangle', 0.045, i * 0.12); }); }
    };
  })();

  /* ------------------------------------------------------------------ 네트워크 */
  const net = (function () {
    let ws = null;
    let reconnectTimer = null;
    let downTimer = null;

    function url() {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      return proto + '//' + location.host + '/ws';
    }

    function isPreview() {
      return location.protocol === 'file:' || !location.host;
    }

    function setConn(state, text) {
      dom.conn.className = 'chip live ' + state;
      dom.connText.textContent = text;
      dom.conn.title = text;
    }

    function connLabel(n) {
      const narrow = window.matchMedia('(max-width: 820px)').matches;
      return narrow ? n + '명' : n + '명 접속';
    }

    // 서버가 있는지 먼저 물어보고, 없으면 조용히 혼자 모드로 갑니다
    // (정적 호스팅만 있는 곳에서 WebSocket 오류가 콘솔에 쌓이지 않게)
    function hasServer() {
      if (typeof fetch !== 'function') return Promise.resolve(false);
      return fetch('/health', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { return !!(j && j.ok); })
        .catch(function () { return false; });
    }

    function connect() {
      if (ws || S.connected || S.connecting) return;
      if (isPreview()) { goOffline('미리보기'); return; }
      S.connecting = true;
      setConn('wait', '연결 중…');
      hasServer().then(function (ok) {
        if (!ok) { S.connecting = false; goOffline(); return; }
        openSocket();
      });
    }

    function openSocket() {
      let socket;
      try {
        socket = new WebSocket(url());
      } catch (e) { S.connecting = false; goOffline(); return; }
      ws = socket;

      downTimer = setTimeout(function () {
        if (socket.readyState === 0) {
          try { socket.close(); } catch (e) {}
        }
      }, 7000);

      socket.onopen = function () {
        clearTimeout(downTimer);
        S.connecting = false;
        S.tries = 0;
        S.offline = false;
        S.connected = true;
        setConn('ok', '연결됨');
        send({ t: 'join', nickname: S.nickname, avatar: S.avatar });
      };

      socket.onmessage = function (ev) {
        let msg;
        try { msg = JSON.parse(ev.data); } catch (e) { return; }
        handle(msg);
      };

      socket.onerror = function () { /* onclose가 이어서 처리합니다 */ };

      socket.onclose = function () {
        clearTimeout(downTimer);
        const wasConnected = S.connected;
        S.connected = false;
        S.connecting = false;
        ws = null;
        players.clear();
        if (wasConnected) setConn('wait', '다시 연결 중…');
        scheduleReconnect();
      };
    }

    function scheduleReconnect() {
      if (reconnectTimer) return;
      if (S.tries >= 4) { goOffline(); return; }
      const delay = Math.min(8000, 700 * Math.pow(1.9, S.tries));
      S.tries++;
      setConn(S.tries > 1 ? 'off' : 'wait', S.tries > 1 ? '혼자 둘러보는 중' : '다시 연결 중…');
      reconnectTimer = setTimeout(function () {
        reconnectTimer = null;
        connect();
      }, delay);
    }

    function goOffline(reason) {
      S.offline = true;
      S.connected = false;
      S.connecting = false;
      S.playerCount = 1;
      players.clear();
      setConn('off', reason === '미리보기' ? '미리보기 모드' : '혼자 둘러보는 중');
      updateBag();
    }

    function send(obj) {
      if (S.connected && ws && ws.readyState === 1) {
        try { ws.send(JSON.stringify(obj)); return true; } catch (e) { return false; }
      }
      return false;
    }

    function handle(msg) {
      if (!msg || !msg.t) return;
      switch (msg.t) {
        case 'state': {
          S.selfId = msg.you && msg.you.id ? msg.you.id : S.selfId;
          if (msg.you) {
            if (typeof msg.you.nickname === 'string' && msg.you.nickname) self.nickname = msg.you.nickname;
            if (typeof msg.you.avatar === 'number') self.avatar = msg.you.avatar;
            // 광장에서 사람마다 살짝 다른 자리에 서도록 서버가 정해 준 자리를 따릅니다
            const sx = Number(msg.you.x), sy = Number(msg.you.y);
            if (isFinite(sx) && isFinite(sy) && canStand(sx, sy)) {
              self.x = sx;
              self.y = sy;
            }
          }
          players.clear();
          (msg.players || []).forEach(addPlayer);
          (msg.items || []).forEach(function (id) { hiddenItems.add(id); });
          S.playerCount = players.size + 1;
          setConn('ok', connLabel(S.playerCount));
          break;
        }
        case 'player_join': {
          const p = addPlayer(msg.player);
          if (p) {
            appendChat({ system: true, text: p.nickname + '님이 마을에 들어왔어요' });
            sfx.join();
            S.playerCount = players.size + 1;
            updateConnCount();
          }
          break;
        }
        case 'player_leave': {
          const p = players.get(msg.id);
          if (p) {
            players.delete(msg.id);
            appendChat({ system: true, text: (msg.nickname || p.nickname) + '님이 마을을 나갔어요' });
            S.playerCount = players.size + 1;
            updateConnCount();
          }
          break;
        }
        case 'player_move': {
          const p = players.get(msg.id);
          if (p) {
            p.tx = msg.x; p.ty = msg.y;
            if (Math.hypot(p.tx - p.x, p.ty - p.y) > 90) { p.x = msg.x; p.y = msg.y; }
            if (typeof msg.dir === 'string') p.dir = msg.dir;
          }
          break;
        }
        case 'player_update': {
          if (msg.player && msg.player.id) {
            const p = players.get(msg.player.id);
            if (p) {
              p.nickname = msg.player.nickname || p.nickname;
              p.avatar = typeof msg.player.avatar === 'number' ? msg.player.avatar : p.avatar;
            }
          }
          break;
        }
        case 'player_count': {
          const p = players.get(msg.id);
          if (p) p.count = msg.count;
          break;
        }
        case 'chat': {
          const p = msg.id === S.selfId ? self : players.get(msg.id);
          const text = String(msg.text || '').slice(0, 120);
          if (!text) break;
          if (p) p.bubble = { text: text, until: performance.now() + BUBBLE_MS };
          appendChat({ who: msg.nickname, text: text, me: msg.id === S.selfId });
          if (msg.id !== S.selfId) sfx.chat();
          break;
        }
        case 'system': {
          appendChat({ system: true, text: msg.text });
          break;
        }
        case 'item_collected': {
          hiddenItems.add(msg.itemId);
          if (msg.by !== S.selfId) {
            const def = ITEMS.filter(function (d) { return d.id === msg.itemId; })[0];
            if (def) toast(msg.nickname + '님이 ' + def.name + josa(def.name, '을', '를') + ' 주웠어요');
          }
          break;
        }
        case 'item_respawn': {
          (msg.itemIds || []).forEach(function (id) { hiddenItems.delete(id); });
          break;
        }
        case 'collect_ok': {
          // 이미 낙관적으로 반영했으므로 도감 수만 맞춥니다
          if (msg.itemId && !S.collection.has(msg.itemId)) {
            S.collection.add(msg.itemId);
            persist();
            updateBag();
          }
          break;
        }
        case 'collect_fail': {
          onCollectFail(msg.itemId, msg.reason);
          break;
        }
        case 'error': {
          appendChat({ system: true, text: msg.message || '잠시 문제가 생겼어요' });
          break;
        }
        default: break;
      }
    }

    function addPlayer(p) {
      if (!p || !p.id || p.id === S.selfId) return null;
      const existing = players.get(p.id);
      if (existing) return existing;
      const np = {
        id: p.id,
        nickname: p.nickname || '이웃',
        avatar: typeof p.avatar === 'number' ? p.avatar : 0,
        x: p.x || WORLD.spawn.x * TILE,
        y: p.y || WORLD.spawn.y * TILE,
        tx: p.x || WORLD.spawn.x * TILE,
        ty: p.y || WORLD.spawn.y * TILE,
        dir: p.dir || 'down',
        count: p.count || 0,
        animT: 0,
        moving: false,
        bubble: null
      };
      players.set(p.id, np);
      return np;
    }

    function updateConnCount() {
      if (S.connected) {
        dom.connText.textContent = connLabel(S.playerCount);
        dom.conn.title = S.playerCount + '명 접속';
      }
    }

    return { connect: connect, send: send, goOffline: goOffline, isPreview: isPreview, connLabel: connLabel };
  })();

  function updateConnCount() {
    if (S.connected) {
      dom.connText.textContent = window.innerWidth <= 820 ? S.playerCount + '명' : S.playerCount + '명 접속';
      dom.conn.title = S.playerCount + '명 접속';
    }
  }

  /* ------------------------------------------------------------------ 채팅 */
  let chatCollapsed = true;

  function appendChat(o) {
    const li = document.createElement('li');
    if (o.system) {
      li.className = 'sys';
      li.textContent = o.text;
    } else {
      const who = document.createElement('span');
      who.className = 'who' + (o.me ? ' me' : '');
      who.textContent = o.who || '이웃';
      li.appendChild(who);
      li.appendChild(document.createTextNode(o.text));
    }
    dom.chatLog.appendChild(li);
    while (dom.chatLog.children.length > 60) dom.chatLog.removeChild(dom.chatLog.firstChild);
    dom.chatLog.scrollTop = dom.chatLog.scrollHeight;
  }

  function openChat() {
    dom.chatInput.focus();
    setChatOpen(true);
  }

  function setChatOpen(open) {
    chatCollapsed = !open;
    dom.chatPanel.classList.toggle('collapsed', !open);
    dom.chatPanel.classList.toggle('expanded', open);
    dom.chatToggle.setAttribute('aria-expanded', String(open));
    dom.chatToggle.querySelector('.caret').textContent = open ? '▼' : '▲';
  }

  dom.chatToggle.addEventListener('click', function () { setChatOpen(chatCollapsed); });

  function sendChat(e) {
    if (e) e.preventDefault();
    const text = dom.chatInput.value.trim().slice(0, 120);
    if (!text) return;
    dom.chatInput.value = '';
    self.bubble = { text: text, until: performance.now() + BUBBLE_MS };
    if (!net.send({ t: 'chat', text: text })) {
      appendChat({ who: self.nickname, text: text, me: true });
    }
    setChatOpen(true);
    // 보내고 나면 바로 다시 걸어다닐 수 있게 입력에서 손을 뗍니다
    dom.chatInput.blur();
  }

  dom.chatBar.addEventListener('submit', sendChat);
  dom.chatSend.addEventListener('click', sendChat);

  dom.chatInput.addEventListener('focus', function () { setChatOpen(true); });

  /* ------------------------------------------------------------------ 토스트 */
  let toastTimer = null;
  function toast(text) {
    dom.toast.textContent = text;
    dom.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { dom.toast.classList.remove('show'); }, 2200);
  }

  /* ------------------------------------------------------------------ 도감 */
  function updateBag() {
    const n = S.collection.size;
    dom.bagCount.textContent = String(n);
    dom.bag.title = '모은 물건 ' + n + '/' + TOTAL_ITEMS;
    if (n >= TOTAL_ITEMS) dom.bag.classList.add('full');
  }

  function renderBook() {
    dom.bookGrid.innerHTML = '';
    ITEMS.forEach(function (def) {
      const got = S.collection.has(def.id);
      const card = document.createElement('div');
      card.className = 'book-card ' + (got ? 'got' : 'locked');

      const wrap = document.createElement('div');
      wrap.className = 'icon-wrap';
      const cv = document.createElement('canvas');
      cv.width = 16; cv.height = 16;
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(ART.itemCanvas(def.icon || def.id), 0, 0);
      wrap.appendChild(cv);

      const txt = document.createElement('div');
      txt.className = 'txt';
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = got ? def.name : '???';
      const where = document.createElement('div');
      where.className = 'where';
      where.textContent = got ? def.where : def.hint;
      const desc = document.createElement('div');
      desc.className = 'desc';
      desc.textContent = got ? def.desc : '아직 찾지 못했어요.';
      txt.appendChild(name); txt.appendChild(where); txt.appendChild(desc);

      card.appendChild(wrap);
      card.appendChild(txt);
      dom.bookGrid.appendChild(card);
    });
    dom.bookCount.textContent = String(S.collection.size);
    dom.bookHintText.textContent = S.collection.size >= TOTAL_ITEMS
      ? '도감을 모두 채웠어요!'
      : '가까이 가면 [줍기!]가 밝아져요';
  }

  function openBook() {
    S.bookOpen = true;
    renderBook();
    dom.bookModal.hidden = false;
  }
  function closeBook() { S.bookOpen = false; dom.bookModal.hidden = true; }

  dom.btnBook.addEventListener('click', openBook);
  dom.bookClose.addEventListener('click', closeBook);
  dom.bookModal.addEventListener('click', function (e) { if (e.target === dom.bookModal) closeBook(); });

  /* ------------------------------------------------------------------ 축하 */
  let confetti = [];

  function celebrate() {
    S.celebrating = true;
    dom.celebrate.hidden = false;
    sfx.fanfare();
    confetti = [];
    for (let i = 0; i < 90; i++) {
      confetti.push({
        x: Math.random() * viewW,
        y: -20 - Math.random() * viewH * 0.5,
        vx: (Math.random() - 0.5) * 40,
        vy: 60 + Math.random() * 90,
        spin: Math.random() * 6,
        size: 3 + Math.floor(Math.random() * 4),
        color: ['#e4715a', '#f2c94c', '#6cbb6e', '#6fb3d8', '#f08fa6', '#fff6e6'][i % 6]
      });
    }
  }

  dom.celebrateClose.addEventListener('click', function () {
    dom.celebrate.hidden = true;
    S.celebrating = false;
  });

  /* ------------------------------------------------------------------ 캐릭터 선택 */
  function buildAvatarList(container, selected, onPick) {
    container.innerHTML = '';
    window.AVATARS.forEach(function (av, i) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'avatar-opt';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(i === selected));
      b.dataset.index = String(i);
      const cv = document.createElement('canvas');
      cv.width = SPR.width; cv.height = SPR.height;
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(SPR.preview(i), 0, 0);
      const label = document.createElement('small');
      label.textContent = av.name;
      b.appendChild(cv);
      b.appendChild(label);
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(container.children, function (c) { c.setAttribute('aria-checked', 'false'); });
        b.setAttribute('aria-checked', 'true');
        onPick(i);
      });
      container.appendChild(b);
    });
  }

  let entryAvatar = S.avatar;
  buildAvatarList(dom.avatarList, entryAvatar, function (i) { entryAvatar = i; });
  dom.nickInput.value = S.nickname;
  if (!S.nickname) setTimeout(function () { try { dom.nickInput.focus({ preventScroll: true }); } catch (e) {} }, 350);

  let editAvatar = S.avatar;
  buildAvatarList(dom.editAvatarList, editAvatar, function (i) { editAvatar = i; });

  function startGame() {
    const nick = (dom.nickInput.value || '').trim().replace(/\s+/g, ' ').slice(0, 10);
    if (!nick) {
      toast('닉네임을 적어 주세요');
      dom.nickInput.focus();
      return;
    }
    S.nickname = nick;
    S.avatar = entryAvatar;
    self.nickname = nick;
    self.avatar = entryAvatar;
    self.x = WORLD.spawn.x * TILE;
    self.y = WORLD.spawn.y * TILE;
    self.dir = 'down';
    persist();
    dom.entry.style.display = 'none';
    document.getElementById('app').classList.remove('intro-mode');
    S.joined = true;
    updateBag();
    appendChat({ system: true, text: '소소한 동네 마을에 왔어요. 천천히 둘러보세요.' });
    setChatOpen(false);
    net.connect();
    // 첫 소리 재생을 위해 오디오 준비
    sfx.chat();
    setTimeout(function () {
      const touch = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 820;
      toast(touch ? '화면을 눌러 걷고, [줍기!]로 물건을 주워요' : '방향키로 걷고, Space로 줍고, Enter로 대화해요');
    }, 700);
  }

  dom.enterBtn.addEventListener('click', startGame);
  dom.nickInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); startGame(); }
  });

  /* ------------------------------------------------------------------ 캐릭터 변경 */
  dom.btnAvatar.addEventListener('click', function () {
    if (!S.joined) return;
    editAvatar = S.avatar;
    dom.editNickInput.value = S.nickname;
    buildAvatarList(dom.editAvatarList, editAvatar, function (i) { editAvatar = i; });
    dom.avatarModal.hidden = false;
    S.avatarOpen = true;
  });

  function closeAvatarModal() {
    dom.avatarModal.hidden = true;
    S.avatarOpen = false;
  }
  dom.avatarClose.addEventListener('click', closeAvatarModal);
  dom.avatarModal.addEventListener('click', function (e) { if (e.target === dom.avatarModal) closeAvatarModal(); });

  dom.avatarSave.addEventListener('click', function () {
    const nick = (dom.editNickInput.value || '').trim().replace(/\s+/g, ' ').slice(0, 10);
    if (!nick) { toast('닉네임을 적어 주세요'); return; }
    S.nickname = nick;
    S.avatar = editAvatar;
    self.nickname = nick;
    self.avatar = editAvatar;
    persist();
    net.send({ t: 'update', nickname: nick, avatar: editAvatar });
    closeAvatarModal();
    toast('캐릭터를 바꿨어요');
  });

  /* ------------------------------------------------------------------ 소리 버튼 */
  dom.btnSound.addEventListener('click', function () {
    S.sound = !S.sound;
    dom.btnSound.textContent = S.sound ? '🔊' : '🔇';
    dom.btnSound.setAttribute('aria-pressed', String(S.sound));
  });

  /* ------------------------------------------------------------------ 화면 크기 */
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dom.canvas.width = Math.round(viewW * dpr);
    dom.canvas.height = Math.round(viewH * dpr);
    dom.canvas.style.width = viewW + 'px';
    dom.canvas.style.height = viewH + 'px';
    const z = Math.min(viewW / 430, viewH / 290);
    zoom = Math.max(2, Math.min(3.2, Math.round(z * 4) / 4));
    cam.x = clampCam(self.x - viewW / zoom / 2, WORLD_W, viewW / zoom);
    cam.y = clampCam(self.y - viewH / zoom / 2, WORLD_H, viewH / zoom);
  }

  function clampCam(v, worldSize, viewSize) {
    if (worldSize <= viewSize) return (worldSize - viewSize) / 2;
    return Math.max(0, Math.min(worldSize - viewSize, v));
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 150); });

  /* ------------------------------------------------------------------ 그리기 */
  function playerFrame(p) {
    if (!p.moving) return 0;
    return Math.floor(p.animT / 6) % 2 === 0 ? 1 : 2;
  }

  function drawWaterSparkles(t) {
    // 물 타일 위에 반짝임
    for (let i = 0; i < 60; i++) {
      const seed = ART.hash2(i, 3, 21);
      const tx = Math.floor(seed * WORLD.width);
      const ty = Math.floor(ART.hash2(i, 7, 5) * WORLD.height);
      if (WORLD.map[ty] && WORLD.map[ty][tx] === '~') {
        const phase = (t * 0.6 + i * 0.37) % 1;
        if (phase < 0.35) {
          const a = Math.sin(phase / 0.35 * Math.PI) * 0.8;
          ctx.fillStyle = 'rgba(230,250,255,' + a.toFixed(2) + ')';
          ctx.fillRect(tx * TILE + 4 + (i % 6), ty * TILE + 4 + (i % 5), 2, 1);
        }
      }
    }
    // 가로등 불빛
    WORLD.objects.forEach(function (o) {
      if (o.kind !== 'lamp') return;
      const x = o.x * TILE, y = o.y * TILE - 39;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, 26);
      grad.addColorStop(0, 'rgba(255,226,150,.30)');
      grad.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 26, y - 26, 52, 52);
    });
    // 우물 물 반짝임
    const well = WORLD.objects.filter(function (o) { return o.kind === 'well'; })[0];
    if (well) {
      const a = 0.18 + Math.sin(t * 1.6) * 0.1;
      ctx.fillStyle = 'rgba(190,240,255,' + a.toFixed(2) + ')';
      ctx.fillRect(well.x * TILE - 8, well.y * TILE - 15, 16, 1);
    }
  }

  function drawParticles() {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.kind === 'smoke') {
        const life = p.life / p.max;
        ctx.fillStyle = 'rgba(250,245,235,' + (0.32 * life).toFixed(2) + ')';
        const s = p.size + (1 - life) * 5;
        ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), Math.round(s), Math.round(s));
      } else {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.min(1, p.life / 0.4);
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawItem(it, t) {
    if (!itemAvailable(it)) return;
    const bob = Math.sin(t * 2 + it.phase) * 1.6;
    const x = it.x, y = it.y;
    // 그림자
    ctx.fillStyle = 'rgba(50,70,45,.22)';
    ctx.fillRect(Math.round(x - 5), Math.round(y - 1), 10, 2);
    // 반짝임 고리
    const pulse = 0.5 + Math.sin(t * 2.2 + it.phase) * 0.5;
    const g = ctx.createRadialGradient(x, y - 8, 0, x, y - 8, 14);
    g.addColorStop(0, 'rgba(255,240,170,' + (0.32 * pulse).toFixed(2) + ')');
    g.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 14, y - 22, 28, 28);
    ctx.drawImage(ART.itemCanvas(it.def.icon || it.def.id), Math.round(x - 8), Math.round(y - 18 + bob));
    // 반짝 별
    const sp = (t * 0.9 + it.phase) % 1;
    if (sp < 0.5) {
      ctx.fillStyle = 'rgba(255,255,225,' + (1 - sp * 2).toFixed(2) + ')';
      ctx.fillRect(Math.round(x + 7), Math.round(y - 19 + bob), 1, 3);
      ctx.fillRect(Math.round(x + 6), Math.round(y - 18 + bob), 3, 1);
    }
  }

  function drawPlayer(p, t) {
    const sp = SPR.canvas(p.avatar | 0, p.dir, playerFrame(p));
    // 그림자
    ctx.fillStyle = 'rgba(40,64,36,.24)';
    const sw = 12;
    ctx.fillRect(Math.round(p.x - sw / 2), Math.round(p.y - 2), sw, 3);
    ctx.drawImage(sp, Math.round(p.x - SPR.width / 2), Math.round(p.y - SPR.height + 4));
  }

  function render(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#7fbf70';
    ctx.fillRect(0, 0, viewW, viewH);

    const viewWorldW = viewW / zoom, viewWorldH = viewH / zoom;
    const targetCamX = clampCam(self.x - viewWorldW / 2, WORLD_W, viewWorldW);
    const targetCamY = clampCam(self.y - viewWorldH / 2, WORLD_H, viewWorldH);
    camTarget.x = targetCamX;
    camTarget.y = targetCamY;
    const ease = S.joined ? 0.16 : 0.06;
    cam.x += (camTarget.x - cam.x) * ease;
    cam.y += (camTarget.y - cam.y) * ease;

    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(-cam.x, -cam.y);

    ctx.drawImage(ground, 0, 0, WORLD_W, WORLD_H, 0, 0, WORLD_W, WORLD_H);
    drawWaterSparkles(t);

    // 깊이 정렬: 오브젝트 + 물건 + 캐릭터
    const drawables = [];
    for (let i = 0; i < objects.length; i++) {
      const b = objects[i];
      drawables.push({ sortY: b.sortY, type: 'obj', b: b });
    }
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!itemAvailable(it)) continue;
      drawables.push({ sortY: it.y, type: 'item', it: it });
    }
    drawables.push({ sortY: self.y, type: 'player', p: self });
    players.forEach(function (p) {
      drawables.push({ sortY: p.y, type: 'player', p: p });
    });
    drawables.sort(function (a, b) { return a.sortY - b.sortY; });

    drawParticles();

    for (let i = 0; i < drawables.length; i++) {
      const d = drawables[i];
      if (d.type === 'obj') {
        const b = d.b;
        ctx.drawImage(b.sprite.canvas, Math.round(b.x - b.sprite.ax), Math.round(b.y - b.sprite.ay));
      } else if (d.type === 'item') {
        drawItem(d.it, t);
      } else {
        drawPlayer(d.p, t);
      }
    }

    // 걸어갈 목표 표시
    if (walkMark && walkMark.until > performance.now()) {
      const k = (performance.now() - (walkMark.until - 900)) / 900;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.9 * (1 - k)).toFixed(2) + ')';
      ctx.lineWidth = 1;
      const r = 4 + k * 6;
      ctx.beginPath();
      ctx.arc(walkMark.x, walkMark.y - 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // 화면 공간: 이름표와 말풍선
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawNameTag(self, true);
    players.forEach(function (p) { drawNameTag(p, false); });
    bubbleRects = [];
    drawBubble(self);
    players.forEach(drawBubble);
    drawCollectHint();

    if (nearItem) {
      dom.actionBtn.classList.add('near');
    } else {
      dom.actionBtn.classList.remove('near');
    }

    drawConfetti();
  }

  function project(x, y) {
    return { x: (x - cam.x) * zoom, y: (y - cam.y) * zoom };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawNameTag(p, isSelf) {
    if (!S.joined) return;
    const head = project(p.x, p.y - SPR.height + 4);
    if (head.y < -40 || head.y > viewH + 40 || head.x < -60 || head.x > viewW + 60) return;
    const label = (isSelf ? p.nickname + ' (나)' : p.nickname) || '이웃';
    ctx.font = FONT_11;
    const tw = ctx.measureText(label).width;
    const w = tw + 12, h = 17;
    const x = head.x - w / 2, y = head.y - 8;
    ctx.fillStyle = isSelf ? 'rgba(95,158,90,.92)' : 'rgba(48,39,31,.68)';
    roundRect(x, y, w, h, 8);
    ctx.fill();
    if (isSelf) {
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = '#fff8ec';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, head.x, y + h / 2 + 0.5);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function wrapText(text, maxW, font) {
    ctx.font = font;
    const lines = [];
    let cur = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '\n') { lines.push(cur); cur = ''; continue; }
      const test = cur + ch;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = ch;
      } else {
        cur = test;
      }
      if (lines.length >= 3) break;
    }
    if (cur && lines.length < 3) lines.push(cur);
    return lines;
  }

  let bubbleRects = [];

  function drawBubble(p) {
    if (!p.bubble) return;
    if (performance.now() > p.bubble.until) { p.bubble = null; return; }
    const head = project(p.x, p.y - SPR.height + 4);
    const font = FONT_115;
    const lines = wrapText(p.bubble.text, 132, font);
    if (!lines.length) return;
    ctx.font = font;
    let maxW = 0;
    lines.forEach(function (l) { maxW = Math.max(maxW, ctx.measureText(l).width); });
    const padX = 8, padY = 6, lineH = 15;
    const w = Math.min(maxW + padX * 2, 148);
    const h = lines.length * lineH + padY * 2;
    const x = head.x - w / 2;
    let y = head.y - 30 - h;
    // 두 사람이 가까이 서 있으면 말풍선이 겹치지 않게 위로 쌓습니다
    for (let guard = 0; guard < 4; guard++) {
      const hit = bubbleRects.some(function (r) {
        return !(x + w < r.x || x > r.x + r.w || y + h < r.y || y > r.y + r.h);
      });
      if (!hit) break;
      y -= h + 5;
    }
    bubbleRects.push({ x: x, y: y, w: w, h: h });
    ctx.fillStyle = 'rgba(255,252,244,.97)';
    ctx.strokeStyle = 'rgba(74,58,45,.18)';
    ctx.lineWidth = 1;
    roundRect(x, y, w, h, 9);
    ctx.fill();
    ctx.stroke();
    // 꼬리 (말풍선을 위로 올렸으면 머리까지 이어 줍니다)
    const tailTop = y + h - 1;
    const tailBottom = head.y - 26;
    ctx.fillStyle = 'rgba(255,252,244,.97)';
    if (tailBottom > tailTop) {
      ctx.fillRect(head.x - 1, tailTop, 2, tailBottom - tailTop);
    }
    ctx.beginPath();
    ctx.moveTo(head.x - 5, tailBottom);
    ctx.lineTo(head.x, tailBottom + 6);
    ctx.lineTo(head.x + 5, tailBottom);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2f28';
    ctx.textAlign = 'center';
    lines.forEach(function (l, i) {
      ctx.fillText(l, x + w / 2, y + padY + lineH * i + 11);
    });
    ctx.textAlign = 'left';
  }

  function drawCollectHint() {
    if (!nearItem) return;
    const head = project(nearItem.x, nearItem.y - 18);
    const label = 'Space · 줍기';
    ctx.font = FONT_11B;
    const tw = ctx.measureText(label).width;
    const w = tw + 16, h = 20;
    const x = head.x - w / 2, y = head.y - 26;
    ctx.fillStyle = 'rgba(242,201,76,.96)';
    ctx.strokeStyle = 'rgba(120,85,25,.28)';
    ctx.lineWidth = 1;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4a3413';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, head.x, y + h / 2 + 0.5);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function drawConfetti() {
    if (!S.celebrating) return;
    confetti.forEach(function (c) {
      c.x += c.vx * 0.016;
      c.y += c.vy * 0.016;
      c.spin += 0.1;
      if (c.y > viewH + 20) { c.y = -20; c.x = Math.random() * viewW; }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.spin);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size * 0.6);
      ctx.restore();
    });
  }

  /* ------------------------------------------------------------------ 루프 */
  let lastT = 0;

  function frame(now) {
    if (!lastT) lastT = now;
    let dt = (now - lastT) / 1000;
    lastT = now;
    dt = Math.min(dt, 0.05);
    const t = now / 1000;

    if (S.joined) {
      updateSelf(dt);
      nearItem = findNearItem();
    }
    updatePlayers(dt);
    updateParticles(dt);
    render(t);
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ 시작 */
  function anyOverlayOpen() {
    return !dom.entry ? false : (dom.entry.style.display !== 'none' || !dom.bookModal.hidden || !dom.avatarModal.hidden || !dom.celebrate.hidden || isTyping());
  }

  function boot() {
    resize();
    document.getElementById('app').classList.add('intro-mode');
    // 시작 카메라: 광장 한가운데
    self.x = WORLD.spawn.x * TILE;
    self.y = WORLD.spawn.y * TILE;
    cam.x = clampCam(self.x - viewW / zoom / 2, WORLD_W, viewW / zoom);
    cam.y = clampCam(self.y - viewH / zoom / 2, WORLD_H, viewH / zoom);
    updateBag();
    requestAnimationFrame(frame);
  }

  boot();

  /* ------------------------------------------------------------------ 디버그(검수용) */
  window.__dotVillage = {
    status: function () {
      return {
        joined: S.joined,
        connected: S.connected,
        offline: S.offline,
        playerCount: S.playerCount,
        selfId: S.selfId,
        collection: Array.from(S.collection),
        self: { x: Math.round(self.x), y: Math.round(self.y), dir: self.dir, nickname: self.nickname, avatar: self.avatar, bubble: self.bubble ? self.bubble.text : null },
        others: Array.from(players.values()).map(function (p) {
          return { id: p.id, nickname: p.nickname, avatar: p.avatar, x: Math.round(p.x), y: Math.round(p.y), dir: p.dir, bubble: p.bubble ? p.bubble.text : null };
        }),
        nearItem: nearItem ? nearItem.def.id : null,
        bagText: dom.bagCount.textContent,
        chatLines: Array.from(dom.chatLog.children).map(function (li) { return li.textContent; }),
        itemsVisible: items.filter(itemAvailable).map(function (i) { return i.def.id; })
      };
    },
    teleport: function (tx, ty) {
      // 테스트에서도 물 위나 건물 안으로 순간이동하지 않도록 가까운 빈 칸을 찾습니다
      let x = tx, y = ty;
      if (!canStand(x * TILE, y * TILE)) {
        outer:
        for (let r = 1; r <= 5; r++) {
          for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
              if (canStand((x + dx) * TILE, (y + dy) * TILE)) { x = x + dx; y = y + dy; break outer; }
            }
          }
        }
      }
      self.x = x * TILE;
      self.y = y * TILE;
      walkPath = null;
      net.send({ t: 'move', x: Math.round(self.x * 10) / 10, y: Math.round(self.y * 10) / 10, dir: self.dir });
    },
    face: function (dir) { self.dir = dir; net.send({ t: 'move', x: self.x, y: self.y, dir: dir }); },
    collect: function () { doCollect(true); },
    chat: function (text) { dom.chatInput.value = text; sendChat(); },
    openBook: openBook,
    reachability: function () {
      const sx = Math.floor(WORLD.spawn.x), sy = Math.floor(WORLD.spawn.y);
      const seen = new Uint8Array(WORLD.width * WORLD.height);
      const q = [sy * WORLD.width + sx];
      seen[q[0]] = 1;
      while (q.length) {
        const cur = q.shift();
        const cx = cur % WORLD.width, cy = (cur / WORLD.width) | 0;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          const nx = cx + d[0], ny = cy + d[1];
          if (nx < 0 || ny < 0 || nx >= WORLD.width || ny >= WORLD.height) return;
          const n = ny * WORLD.width + nx;
          if (seen[n] || SOLID[n]) return;
          seen[n] = 1;
          q.push(n);
        });
      }
      return ITEMS.map(function (def) {
        const tx = Math.floor(def.x), ty = Math.floor(def.y);
        let ok = false;
        for (let dy = -1; dy <= 1 && !ok; dy++) {
          for (let dx = -1; dx <= 1 && !ok; dx++) {
            const nx = tx + dx, ny = ty + dy;
            if (nx >= 0 && ny >= 0 && nx < WORLD.width && ny < WORLD.height && seen[ny * WORLD.width + nx]) ok = true;
          }
        }
        return { id: def.id, reachable: ok };
      });
    }
  };
})();
