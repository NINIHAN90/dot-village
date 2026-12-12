/**
 * 소소한 동네 마을 — 도트 캐릭터
 *
 * 캐릭터는 20x26 픽셀 격자에 한 점씩 찍어 그립니다.
 * 4방향 × 걷기 3프레임을 미리 만들어 캐시하므로, 새 캐릭터는
 * AVATARS 배열에 색과 머리 모양만 더하면 됩니다.
 */
window.AVATARS = [
  // 아바타 1~3 : 남자 (볼캡 · 숏컷 · 스파이키)
  {
    name: '아바타 1', hair: 'cap',
    pal: { hair: '#2f2b28', hairDark: '#1b1816', skin: '#f4cfb0', skinDark: '#ddb08c',
           cloth: '#5b9bd5', clothDark: '#3f78b0', pants: '#36486b', pantsDark: '#26334d',
           shoe: '#2b2b33', accent: '#e65c4f' }
  },
  {
    name: '아바타 2', hair: 'short',
    pal: { hair: '#25262e', hairDark: '#15161c', skin: '#f0c8a4', skinDark: '#d9a980',
           cloth: '#6ea06b', clothDark: '#4f7e4c', pants: '#c2a87e', pantsDark: '#9c835c',
           shoe: '#3b2f2b', accent: '#f4ecd8' }
  },
  {
    name: '아바타 3', hair: 'spiky',
    pal: { hair: '#784b2a', hairDark: '#543219', skin: '#f7d5b4', skinDark: '#e2b891',
           cloth: '#485c82', clothDark: '#324261', pants: '#474b54', pantsDark: '#32353d',
           shoe: '#262426', accent: '#f4c95d' }
  },
  // 아바타 4~6 : 여자 (단발 · 똥머리 · 긴 생머리)
  {
    name: '아바타 4', hair: 'bob',
    pal: { hair: '#6b4326', hairDark: '#4e2f19', skin: '#f7d5b4', skinDark: '#e2b891',
           cloth: '#ef7d6b', clothDark: '#cf6450', pants: '#4a5a78', pantsDark: '#3a4761',
           shoe: '#3b2f2b', accent: '#f4c95d' }
  },
  {
    name: '아바타 5', hair: 'bun',
    pal: { hair: '#c98a3f', hairDark: '#a06a2b', skin: '#f9dcc0', skinDark: '#e5c09d',
           cloth: '#6dc2a9', clothDark: '#4ea189', pants: '#4b5b52', pantsDark: '#39473f',
           shoe: '#4a3a30', accent: '#fff2e0' }
  },
  {
    name: '아바타 6', hair: 'long',
    pal: { hair: '#5a382c', hairDark: '#3f251c', skin: '#f4cfb0', skinDark: '#ddb08c',
           cloth: '#b28bd1', clothDark: '#9370b4', pants: '#4b4560', pantsDark: '#3b364d',
           shoe: '#3a3038', accent: '#ffd76e' }
  }
];

(function () {
  'use strict';

  const W = 20, H = 26;
  const HEAD_CX = 10, HEAD_CY = 9.2, HEAD_RX = 5.0, HEAD_RY = 4.7;

  function insideHead(x, y) {
    const dx = (x + 0.5 - HEAD_CX) / HEAD_RX;
    const dy = (y + 0.5 - HEAD_CY) / HEAD_RY;
    return dx * dx + dy * dy <= 1;
  }

  function makeGrid() {
    const cells = [];
    for (let y = 0; y < H; y++) {
      const row = [];
      for (let x = 0; x < W; x++) row.push(null);
      cells.push(row);
    }
    return cells;
  }

  function outline(cells, color) {
    const add = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (cells[y][x]) continue;
        const near =
          (x > 0 && cells[y][x - 1]) || (x < W - 1 && cells[y][x + 1]) ||
          (y > 0 && cells[y - 1][x]) || (y < H - 1 && cells[y + 1][x]);
        if (near) add.push([x, y]);
      }
    }
    add.forEach(function (p) { cells[p[1]][p[0]] = color; });
  }

  function toCanvas(cells) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const col = cells[y][x];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  function paint(pal, view, frame) {
    const cells = makeGrid();
    const set = function (x, y, c) {
      x = Math.round(x); y = Math.round(y);
      if (x >= 0 && x < W && y >= 0 && y < H) cells[y][x] = c;
    };
    const fillRect = function (x, y, w, h, c) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
    };

    const swing = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    const style = pal.hairStyle;

    // ---- 다리 (걷기 프레임마다 한쪽 다리를 살짝 들어 올림)
    const legY = 18;
    const liftL = swing > 0 ? 1 : 0;
    const liftR = swing < 0 ? 1 : 0;
    fillRect(6, legY, 3, 4 - liftL, pal.pants);
    fillRect(11, legY, 3, 4 - liftR, pal.pants);
    fillRect(6, legY, 1, 4 - liftL, pal.pantsDark);
    fillRect(11, legY, 1, 4 - liftR, pal.pantsDark);
    fillRect(6, 22 - liftL, 3, 1, pal.shoe);
    fillRect(11, 22 - liftR, 3, 1, pal.shoe);
    if (liftL) fillRect(6, 21, 3, 1, pal.shoe);
    if (liftR) fillRect(11, 21, 3, 1, pal.shoe);

    // ---- 긴 머리 (몸 뒤로 흘러내림)
    if (style === 'long') {
      fillRect(5, 8, 2, 9, pal.hairDark);
      fillRect(13, 8, 2, 9, pal.hairDark);
      set(5, 16, pal.hair);
      set(14, 16, pal.hair);
    }

    // ---- 몸통
    fillRect(6, 14, 8, 5, pal.cloth);
    fillRect(6, 14, 2, 5, pal.clothDark);
    fillRect(12, 14, 2, 5, pal.clothDark);
    fillRect(8, 15, 4, 4, pal.cloth);
    fillRect(6, 14, 8, 1, pal.accent);
    fillRect(6, 18, 8, 1, pal.clothDark);
    set(9, 16, pal.clothDark);
    set(10, 16, pal.clothDark);
    // 목
    fillRect(9, 13, 2, 1, pal.skinDark);

    // ---- 팔
    const armL = 14 + (swing > 0 ? -1 : 0);
    const armR = 14 + (swing < 0 ? -1 : 0);
    fillRect(5, armL, 2, 3, pal.clothDark);
    fillRect(14, armR, 2, 3, pal.clothDark);
    fillRect(5, armL + 2, 2, 2, pal.skin);
    fillRect(14, armR + 2, 2, 2, pal.skin);
    set(5, armL + 3, pal.skinDark);
    set(15, armR + 3, pal.skinDark);

    // ---- 머리
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (insideHead(x, y)) set(x, y, pal.skin);
      }
    }
    // 귀
    if (view !== 'up') {
      set(5, 10, pal.skin); set(14, 10, pal.skin);
      set(5, 11, pal.skinDark); set(14, 11, pal.skinDark);
    }

    // ---- 머리카락
    const hairline = style === 'cap' ? 6 : 7;

    if (view === 'up') {
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (insideHead(x, y) && y < 14) set(x, y, pal.hair);
        }
      }
      for (let x = 6; x < 14; x++) set(x, 13, pal.hairDark);
      set(9, 6, pal.hairDark); set(10, 7, pal.hairDark);
      if (style === 'bun') {
        for (let y = 2; y <= 5; y++) for (let x = 8; x <= 11; x++) set(x, y, pal.hair);
      }
      if (style === 'long') {
        fillRect(5, 10, 2, 7, pal.hairDark);
        fillRect(13, 10, 2, 7, pal.hairDark);
      }
      if (style === 'cap') {
        for (let y = 0; y < 8; y++) for (let x = 0; x < W; x++) {
          if (insideHead(x, y)) set(x, y, pal.accent);
        }
        fillRect(4, 6, 12, 2, pal.accent);
        fillRect(4, 7, 12, 1, pal.hairDark);
      }
    } else if (view === 'side') {
      // 얼굴은 앞쪽(오른쪽)만 남기고 뒤통수를 덮음
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (!insideHead(x, y)) continue;
          if (y + 0.5 < HEAD_CY - 0.4) { set(x, y, pal.hair); continue; }
          if (x < 11) set(x, y, pal.hair);
        }
      }
      // 앞머리 한 줄
      for (let x = 10; x < 15; x++) {
        if (insideHead(x, 7)) set(x, 7, pal.hair);
      }
      const sideBottom = style === 'long' ? 16 : style === 'bob' ? 12 : 10;
      for (let y = 8; y < sideBottom; y++) {
        set(5, y, y > 9 ? pal.hairDark : pal.hair);
        set(6, y, pal.hairDark);
      }
      if (style === 'bun') {
        for (let y = 2; y <= 5; y++) for (let x = 7; x <= 10; x++) set(x, y, pal.hair);
      }
      if (style === 'cap') {
        for (let y = 0; y < 7; y++) for (let x = 0; x < W; x++) {
          if (insideHead(x, y)) set(x, y, pal.accent);
        }
        fillRect(9, 6, 7, 2, pal.accent);
        fillRect(9, 7, 7, 1, pal.hairDark);
        set(13, 6, pal.accent);
      }
    } else {
      // 정면 앞머리
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (!insideHead(x, y)) continue;
          if (y + 0.5 < hairline) set(x, y, pal.hair);
        }
      }
      // 옆머리
      const sideBottom = style === 'long' ? 16 : style === 'bob' ? 13 : 10;
      for (let y = 8; y < sideBottom; y++) {
        set(5, y, y > sideBottom - 2 ? pal.hairDark : pal.hair);
        set(6, y, y > 8 ? pal.hairDark : pal.hair);
        set(14, y, y > sideBottom - 2 ? pal.hairDark : pal.hair);
        set(13, y, y > 8 ? pal.hairDark : pal.hair);
      }
      // 잔머리
      set(7, 7, pal.hair); set(9, 8, pal.hair); set(12, 7, pal.hair);
      if (style === 'bun') {
        for (let y = 2; y <= 5; y++) for (let x = 8; x <= 11; x++) set(x, y, pal.hair);
        set(9, 3, pal.hairDark); set(10, 4, pal.hairDark);
      }
      if (style === 'spiky') {
        set(7, 4, pal.hair); set(10, 3, pal.hair); set(13, 4, pal.hair);
      }
      if (style === 'cap') {
        for (let y = 0; y < 8; y++) {
          for (let x = 0; x < W; x++) {
            if (insideHead(x, y) && y + 0.5 < 6.4) set(x, y, pal.accent);
          }
        }
        fillRect(5, 6, 10, 2, pal.accent);
        fillRect(5, 7, 10, 1, pal.hairDark);
        set(10, 3, pal.accent);
      }
      set(8, 5, pal.hairDark); set(9, 5, pal.hairDark);
    }

    // ---- 얼굴
    if (view === 'down') {
      set(7, 10, '#2f2622'); set(13, 10, '#2f2622');
      set(7, 11, '#2f2622'); set(13, 11, '#2f2622');
      set(8, 10, 'rgba(255,255,255,.45)'); set(14, 10, 'rgba(255,255,255,.45)');
      set(6, 12, 'rgba(240,140,130,.45)'); set(14, 12, 'rgba(240,140,130,.45)');
      set(9, 12, pal.skinDark); set(10, 12, pal.skinDark);
    } else if (view === 'side') {
      set(12, 9, '#2f2622'); set(12, 10, '#2f2622');
      set(13, 9, 'rgba(255,255,255,.4)');
      set(14, 11, pal.skinDark);
      set(15, 11, pal.skinDark);
      set(13, 12, 'rgba(240,140,130,.45)');
    }

    outline(cells, 'rgba(45,34,28,.92)');
    return toCanvas(cells);
  }

  const cache = new Map();

  function avatarCanvas(index, dir, frame) {
    const av = AVATARS[index] || AVATARS[0];
    const key = index + ':' + dir + ':' + frame;
    if (cache.has(key)) return cache.get(key);
    const pal = Object.assign({}, av.pal, { hairStyle: av.hair });
    const view = dir === 'left' || dir === 'right' ? 'side' : dir;
    const c = paint(pal, view, frame);
    if (dir === 'left') {
      const m = document.createElement('canvas');
      m.width = W; m.height = H;
      const g = m.getContext('2d');
      g.translate(W, 0); g.scale(-1, 1);
      g.drawImage(c, 0, 0);
      cache.set(key, m);
      return m;
    }
    cache.set(key, c);
    return c;
  }

  window.AVATAR_SPRITES = {
    width: W,
    height: H,
    canvas: avatarCanvas,
    preview: function (index) { return avatarCanvas(index, 'down', 0); }
  };
})();
