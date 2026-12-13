/**
 * 소소한 동네 마을 — 도트 캐릭터
 *
 * 캐릭터는 20x26 픽셀 격자에 한 점씩 찍어 그립니다.
 * 4방향 × 걷기 3프레임을 미리 만들어 캐시하므로, 새 캐릭터는
 * AVATARS 배열에 색(cut·collar·hair)만 더하면 됩니다.
 *
 *   · 격자 20x26, 머리 중심 (10, 9.2), 턱 y13, 눈 y10~11
 *   · 모자 챙 y6~7, 발바닥 y22 (game.js가 SPR.height 기준으로 발을 맞춤)
 *   · 걷기 프레임 0 정지 / 1 왼발 앞(오른팔 앞) / 2 오른발 앞(왼팔 앞)
 *   · 오른쪽은 side를 그대로, 왼쪽은 side를 좌우로 뒤집어 씁니다
 */
window.AVATARS = [
  {
    name: '아바타 1', hair: 'spike', who: '남자 1',
    cut: 'pants', collar: 'tee',
    pal: { skin: '#f7d4b3', skinDark: '#e5b996', skinLight: '#fde7cf',
           blush: '#efb29c', mouth: '#d1957e',
           hair: '#343a5c', hairDark: '#1e2237', hairLight: '#525b86',
           top: '#7cb4e2', topDark: '#5b91c5', topLight: '#a9d2f1',
           pants: '#37456c', pantsDark: '#27324f', shoe: '#2b2c35' }
  },
  {
    name: '아바타 2', hair: 'calm', who: '남자 2',
    cut: 'pants', collar: 'cara',
    pal: { skin: '#eec5a0', skinDark: '#d9a981', skinLight: '#f9dab9',
           blush: '#e5a78d', mouth: '#c68a70',
           hair: '#6b4a30', hairDark: '#4a3220', hairLight: '#90693f',
           top: '#9dc8b4', topDark: '#78a38e', topLight: '#c8e3d4',
           pants: '#d3bc95', pantsDark: '#af9975', shoe: '#6a4a36' }
  },
  {
    name: '아바타 3', hair: 'buzz', who: '남자 3',
    cut: 'pants', collar: 'knit',
    pal: { skin: '#f9dcc0', skinDark: '#e6c09e', skinLight: '#fff1dd',
           blush: '#f0b69f', mouth: '#cd9078',
           hair: '#706154', hairDark: '#4e4338', hairLight: '#8d7b67',
           top: '#f2e4c6', topDark: '#d1be9d', topLight: '#fdf4de',
           pants: '#6d8ab8', pantsDark: '#526a94', shoe: '#4a3b30' }
  },
  {
    name: '아바타 4', hair: 'pony', who: '여자 1',
    cut: 'pants', collar: 'round',
    pal: { skin: '#f7d4b3', skinDark: '#e5b996', skinLight: '#fde7cf',
           blush: '#f1ab98', mouth: '#ce907b',
           hair: '#4e2d2a', hairDark: '#321c1a', hairLight: '#71443f',
           top: '#b3bdec', topDark: '#8c97d2', topLight: '#d6ddfa',
           pants: '#a68bd0', pantsDark: '#876cb2', shoe: '#6e4a6a' }
  },
  {
    name: '아바타 5', hair: 'bun', who: '여자 2',
    cut: 'skirt', collar: 'cardi', inner: '#fdf2e6',
    pal: { skin: '#fadfc6', skinDark: '#eac4a3', skinLight: '#fff2e2',
           blush: '#f4b3a2', mouth: '#cf9179',
           hair: '#c3925a', hairDark: '#9a6e3d', hairLight: '#d8ab74',
           top: '#f2957f', topDark: '#cf745e', topLight: '#ffb9a4',
           pants: '#f4e2ce', pantsDark: '#dcc7ab', shoe: '#8c5a48' }
  },
  {
    name: '아바타 6', hair: 'long', who: '여자 3',
    cut: 'pants', collar: 'blouse',
    pal: { skin: '#f4cfae', skinDark: '#e0b28e', skinLight: '#fde8d0',
           blush: '#eeab95', mouth: '#ca8c74',
           hair: '#5f3c3c', hairDark: '#402929', hairLight: '#7d5257',
           top: '#f3e3b9', topDark: '#d6c395', topLight: '#fff7db',
           pants: '#8a6a55', pantsDark: '#6e5343', shoe: '#5b4438' }
  }
];

(function () {
  'use strict';

  const W = 20, H = 26;
  const LINE = '#3a2a24';
  const EYE = '#33251f';

  const HEAD_ROWS = {
    5: [7, 12], 6: [6, 13], 7: [5, 14],
    8: [4, 15], 9: [4, 15], 10: [4, 15], 11: [4, 15],
    12: [5, 14], 13: [7, 12]
  };
  const SIDE_ROWS = {
    5: [8, 13], 6: [6, 13], 7: [5, 14],
    8: [4, 15], 9: [4, 15], 10: [4, 15], 11: [4, 15],
    12: [6, 15], 13: [8, 14]
  };

  /* ---------------------------------------------------------- 격자 */
  function Grid() {
    this.c = [];
    for (let y = 0; y < H; y++) {
      const row = [];
      for (let x = 0; x < W; x++) row.push(null);
      this.c.push(row);
    }
  }
  Grid.prototype.set = function (x, y, col) {
    x = Math.round(x); y = Math.round(y);
    if (col && x >= 0 && x < W && y >= 0 && y < H) this.c[y][x] = col;
  };
  Grid.prototype.rect = function (x, y, w, h, col) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, col);
  };
  Grid.prototype.row = function (y, x0, x1, col) {
    for (let x = x0; x <= x1; x++) this.set(x, y, col);
  };
  Grid.prototype.outline = function (col) {
    const add = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (this.c[y][x]) continue;
        if ((x + 1 < W && this.c[y][x + 1]) || (x - 1 >= 0 && this.c[y][x - 1]) ||
            (y + 1 < H && this.c[y + 1][x]) || (y - 1 >= 0 && this.c[y - 1][x])) {
          add.push([x, y]);
        }
      }
    }
    for (let i = 0; i < add.length; i++) this.c[add[i][1]][add[i][0]] = col;
  };

  /* ---------------------------------------------------------- 머리·얼굴 */
  function drawHead(g, p, view) {
    if (view === 'up') return;
    const rows = view === 'side' ? SIDE_ROWS : HEAD_ROWS;
    for (const y in rows) g.row(+y, rows[y][0], rows[y][1], p.skin);
    if (view === 'side') {
      g.set(5, 12, p.skinDark);
      // 코
      g.set(16, 10, p.skin);
      g.set(16, 11, p.skinDark);
      g.set(15, 12, p.skinDark);
    } else {
      g.set(5, 12, p.skinDark);
      g.set(14, 12, p.skinDark);
    }
  }

  function drawFace(g, p, view) {
    if (view === 'down') {
      g.set(7, 10, EYE); g.set(7, 11, EYE);
      g.set(12, 10, EYE); g.set(12, 11, EYE);
      g.set(6, 12, p.blush);
      g.set(13, 12, p.blush);
      g.set(9, 12, p.mouth);
      g.set(10, 12, p.mouth);
    } else if (view === 'side') {
      g.set(12, 10, EYE);
      g.set(12, 11, EYE);
      g.set(11, 12, p.blush);
      g.set(14, 12, p.mouth);
    }
  }

  /* ---------------------------------------------------------- 몸 */
  // 걷기: frame 0 정지 / 1 왼발 앞·오른팔 앞 / 2 오른발 앞·왼팔 앞
  function drawBody(g, p, view, frame) {
    const B = p.top, D = p.topDark, L = p.topLight;
    const P = p.pants, PD = p.pantsDark, SH = p.shoe;
    const SK = p.skin, SKD = p.skinDark;
    const cut = p.cut;
    const f1 = frame === 1, f2 = frame === 2;

    // 목
    if (view === 'side') g.rect(11, 13, 2, 2, SKD);
    else g.rect(9, 13, 2, 2, SKD);

    if (view === 'side') {
      /* ---------------- 옆모습 다리 — 앞발은 오른쪽(x11~), 뒷발은 왼쪽(x8~)
         frame 1: 앞발이 앞으로 디디고 뒷발이 들어 올려짐
         frame 2: 뒷발이 뒤로 디디고 앞발이 들어 올려짐 */
      if (cut === 'skirt') {
        g.rect(6, 19, 9, 2, P);
        g.row(18, 6, 14, PD);
        if (f1) {
          // 뒷발은 뒤로, 앞발은 앞으로 — 한 걸음
          g.row(21, 8, 9, SK);
          g.row(22, 7, 9, SH);
          g.row(21, 11, 12, SK);
          g.row(22, 12, 15, SH);
        } else if (f2) {
          // 발이 가운데로 모이는 패스
          g.row(21, 9, 10, SK);
          g.row(22, 8, 10, SH);
          g.row(21, 11, 12, SK);
          g.row(22, 10, 13, SH);
        } else {
          g.row(21, 9, 10, SK);
          g.row(21, 11, 12, SK);
          g.row(22, 8, 10, SH);
          g.row(22, 11, 14, SH);
        }
      } else {
        // 뒷다리 — frame 1에서 뒤로, frame 2에서 앞으로
        g.rect(8, 20, 2, 2, P);
        g.set(8, 20, PD);
        g.set(8, 21, PD);
        g.row(22, f1 ? 6 : f2 ? 8 : 7, f1 ? 8 : f2 ? 10 : 9, SH);
        // 앞다리 — frame 1에서 앞으로, frame 2에서 뒤로
        g.rect(11, 20, 2, 2, P);
        g.row(22, f1 ? 12 : f2 ? 10 : 11, f1 ? 15 : f2 ? 13 : 14, SH);
      }

      // 몸통 — 옆모습은 폭 6
      g.row(15, 9, 13, B);
      g.rect(8, 16, 6, 2, B);
      g.row(18, 8, 13, B);
      g.row(19, 8, 13, D);
      g.set(8, 16, L);
      g.set(8, 17, L);

      // 앞쪽 팔 — 걷기에서는 앞뒤로 한 칸씩 흔들린다
      if (f1) {
        g.set(13, 16, L); g.set(13, 17, L);
        g.set(14, 16, D); g.set(14, 17, D);
        g.set(13, 18, SK);
      } else if (f2) {
        g.set(10, 16, L); g.set(10, 17, L);
        g.set(11, 16, D); g.set(11, 17, D);
        g.set(10, 18, SK);
        g.set(12, 18, D);
      } else {
        g.set(12, 16, L); g.set(12, 17, L);
        g.set(13, 16, D); g.set(13, 17, D);
        g.set(12, 18, SK);
        g.set(11, 18, D);
      }
      return;
    }

    /* ---------------- 정면·뒷면 다리 */
    if (cut === 'skirt') {
      g.rect(6, 19, 9, 2, P);
      g.set(6, 19, PD);
      g.set(14, 19, PD);
      g.set(6, 20, PD);
      g.set(14, 20, PD);
      // 스커트 밑으로 보이는 발 — 걷기에서는 한쪽씩 바깥으로 내딛는다
      if (f1) {
        g.row(21, 5, 6, SK);
        g.row(22, 5, 6, SH);
      } else {
        g.row(21, 6, 7, SK);
        g.row(22, 6, 7, SH);
      }
      if (f2) {
        g.row(21, 13, 14, SK);
        g.row(22, 13, 14, SH);
      } else {
        g.row(21, 12, 13, SK);
        g.row(22, 12, 13, SH);
      }
      g.row(18, 7, 13, PD);
    } else {
      // 왼다리(x6~8) · 오른다리(x11~13)
      // 걷기: 디딘 발은 한 칸 바깥으로 내딛고, 반대쪽은 그 자리에 선다
      g.rect(6, 20, 3, 1, P);
      g.set(8, 20, PD);
      g.rect(11, 20, 3, 1, P);
      g.set(13, 20, PD);
      if (f1) {
        g.row(21, 5, 7, P);
        g.set(5, 21, PD);
        g.row(22, 5, 7, SH);
      } else {
        g.row(21, 6, 8, P);
        g.set(6, 21, PD);
        g.row(22, 6, 8, SH);
      }
      if (f2) {
        g.row(21, 12, 14, P);
        g.set(14, 21, PD);
        g.row(22, 12, 14, SH);
      } else {
        g.row(21, 11, 13, P);
        g.set(11, 21, PD);
        g.row(22, 11, 13, SH);
      }
    }

    // 몸통
    g.row(15, 7, 12, B);
    g.rect(6, 16, 8, 2, B);
    g.row(18, 6, 13, B);
    g.row(19, 7, 12, D);

    // 소매·손 — 걷기에서는 한 팔은 들고 한 팔은 내린다
    const offL = f2 ? -1 : (f1 ? 1 : 0);   // 왼팔(화면 왼쪽)
    const offR = f1 ? -1 : (f2 ? 1 : 0);   // 오른팔(화면 오른쪽)
    if (offL < 0) {
      g.set(6, 15, L); g.set(6, 16, L); g.set(5, 17, SK);
    } else if (offL > 0) {
      g.set(6, 17, L); g.set(6, 18, L); g.set(6, 19, SK);
    } else {
      g.set(6, 16, L); g.set(6, 17, L); g.set(6, 18, SK);
    }
    if (offR < 0) {
      g.set(13, 15, L); g.set(13, 16, D); g.set(14, 17, SK);
    } else if (offR > 0) {
      g.set(13, 17, L); g.set(13, 18, D); g.set(13, 19, SK);
    } else {
      g.set(13, 16, L); g.set(13, 17, D); g.set(13, 18, SK);
    }

    const collar = p.collar;
    if (view === 'up') {
      // 등판 — 깃 대신 어깨선만
      g.row(15, 7, 12, B);
      g.set(7, 15, L);
      g.set(12, 15, D);
      g.set(9, 15, B);
      g.set(10, 15, B);
      return;
    }
    if (collar === 'tee') {
      g.set(9, 15, D);
      g.set(10, 15, D);
      g.set(9, 16, B);
      g.set(10, 16, B);
    } else if (collar === 'cara') {
      g.set(8, 15, L);
      g.set(9, 15, D);
      g.set(10, 15, D);
      g.set(11, 15, L);
      g.set(9, 16, SKD);
      g.set(10, 16, SKD);
    } else if (collar === 'knit') {
      g.set(8, 15, L);
      g.set(9, 15, D);
      g.set(10, 15, D);
      g.set(11, 15, L);
      g.set(9, 16, L);
      g.set(10, 16, L);
      g.set(8, 16, L);
      g.set(11, 16, L);
      g.set(8, 17, D);
      g.set(11, 17, D);
      g.set(9, 17, D);
    } else if (collar === 'round') {
      g.set(9, 15, SKD);
      g.set(10, 15, SKD);
      g.set(12, 16, D);
    } else if (collar === 'cardi') {
      g.rect(9, 15, 2, 3, p.inner);
      g.set(8, 15, L);
      g.set(11, 15, D);
      g.set(9, 16, p.topDark);
      g.set(10, 16, p.topDark);
      g.set(9, 17, p.topDark);
      g.set(10, 17, p.topDark);
      g.set(12, 16, D);
    } else if (collar === 'blouse') {
      g.set(8, 15, L);
      g.set(11, 15, D);
      g.set(9, 15, D);
      g.set(10, 15, D);
      g.set(9, 16, D);
      g.set(10, 16, D);
      g.set(12, 16, D);
    }
  }

  /* ---------------------------------------------------------- 머리카락 */
  function backHead(g, p) {
    const B = p.hair, D = p.hairDark, L = p.hairLight;
    const st = p.style;

    if (st === 'bun') {
      g.row(2, 9, 10, B);
      g.row(3, 8, 11, B);
      g.set(8, 2, B);
      g.set(11, 2, B);
      g.row(4, 9, 10, D);
      g.set(9, 2, L);
      g.set(11, 3, D);
    }

    if (st === 'spike') {
      g.set(6, 2, B);
      g.row(2, 9, 10, B);
      g.set(13, 2, B);
      g.row(3, 5, 7, B);
      g.row(3, 9, 10, B);
      g.row(3, 12, 14, B);
      g.row(4, 5, 14, B);
      g.row(5, 5, 14, B);
      g.row(6, 4, 15, B);
      for (let y = 7; y < 12; y++) g.row(y, 4, 15, B);
      g.row(12, 5, 14, B);
      g.row(13, 5, 8, B);
      g.row(13, 11, 14, B);
      g.set(8, 3, D);
      g.set(11, 3, D);
      g.set(7, 4, L); g.set(8, 4, L); g.set(9, 5, L);
      g.set(6, 6, L);
      g.set(13, 6, D);
      g.set(12, 5, D);
      g.set(6, 13, D);
      g.set(13, 13, D);
      return;
    }

    if (st === 'calm') {
      g.row(4, 7, 12, B);
      g.row(5, 6, 13, B);
      g.row(6, 5, 14, B);
      g.row(7, 4, 15, B);
      for (let y = 8; y < 12; y++) g.row(y, 4, 15, B);
      g.row(12, 5, 14, B);
      g.row(13, 5, 9, B);
      g.row(13, 11, 14, B);
      g.set(9, 5, D); g.set(9, 6, D); g.set(10, 4, D);
      g.row(5, 7, 8, L);
      g.set(6, 6, L);
      g.set(12, 6, D);
      g.set(6, 13, D);
      g.set(13, 13, D);
      return;
    }

    if (st === 'buzz') {
      g.row(5, 7, 12, B);
      g.row(6, 6, 13, B);
      g.row(7, 5, 14, B);
      for (let y = 8; y < 12; y++) g.row(y, 4, 15, B);
      g.row(12, 5, 14, B);
      g.row(13, 5, 14, B);
      [[6, 6], [7, 6], [10, 7], [11, 7], [13, 8], [14, 8], [5, 8]].forEach(function (q) { g.set(q[0], q[1], D); });
      g.set(3, 11, p.skin);
      g.set(16, 11, p.skin);
      g.row(13, 6, 13, D);
      return;
    }

    if (st === 'long') {
      g.row(5, 7, 12, B);
      g.row(6, 6, 13, B);
      g.row(7, 5, 14, B);
      for (let y = 8; y < 13; y++) g.row(y, 4, 15, B);
      g.row(13, 4, 15, B);
      g.set(7, 5, L); g.set(8, 5, L); g.set(7, 6, L);
      return;
    }

    // pony (공통)
    g.row(4, 8, 11, B);
    g.set(7, 4, B);
    g.set(12, 4, B);
    g.row(5, 7, 12, B);
    g.row(6, 6, 13, B);
    g.row(7, 5, 14, B);
    for (let y = 8; y < 12; y++) g.row(y, 4, 15, B);
    g.row(12, 5, 14, B);
    g.row(13, 5, 8, B);
    g.row(13, 11, 14, B);
    g.set(6, 13, D);
    g.set(13, 13, D);
    g.set(8, 5, L); g.set(9, 4, L); g.set(10, 4, L); g.set(7, 6, L);
  }

  // 몸 뒤로 흘러내리는 머리 — 몸통보다 먼저 그린다
  function hairBack(g, p, view, frame) {
    const B = p.hair, D = p.hairDark;
    const st = p.style;

    if (st === 'pony') {
      // 꼬랑지 끝이 걷는 박자에 맞춰 살랑인다
      const sway = frame === 1 ? 1 : frame === 2 ? -1 : 0;
      if (view === 'down') {
        g.set(15, 8, D);
        g.set(16, 8, D);
        g.set(17, 9, B);
        g.set(18, 10, B);
        g.set(18, 11, B);
        g.set(17, 12, B);
        g.set(17, 13, B);
        g.set(16, 14 + (sway > 0 ? 1 : 0), B);
        g.set(16 + sway, 15, D);
        g.set(18, 11, D);
        g.set(17, 13, D);
      } else {
        g.set(4, 8, D);
        g.set(3, 8, D);
        g.set(2, 9, B);
        g.set(1, 10, B);
        g.set(1, 11, B);
        g.set(2, 12, B);
        g.set(2, 13, B);
        g.set(3, 14, B);
        g.set(3 - (sway > 0 ? 1 : 0), 15, D);
        g.set(1, 11, D);
        g.set(2, 13, D);
      }
    }
  }

  function hairFront(g, p, view, frame) {
    const B = p.hair, D = p.hairDark, L = p.hairLight;
    const st = p.style;

    if (view === 'up') { backHead(g, p); return; }
    if (view === 'side') { sideHair(g, p, frame); return; }

    // 정면 공통 덮개
    g.row(5, 7, 12, B);
    g.row(6, 6, 13, B);
    g.row(7, 5, 14, B);
    g.row(8, 4, 15, B);

    if (st === 'spike') {
      g.set(6, 2, B);
      g.row(2, 9, 10, B);
      g.set(13, 2, B);
      g.row(3, 5, 7, B);
      g.row(3, 9, 10, B);
      g.row(3, 12, 14, B);
      g.row(4, 5, 14, B);
      g.row(5, 5, 14, B);
      g.row(6, 4, 15, B);
      g.row(7, 4, 15, B);
      g.set(8, 3, D);
      g.set(11, 3, D);
      g.row(9, 3, 6, B);
      g.row(9, 13, 16, B);
      g.set(6, 9, D);
      g.set(13, 9, D);
      g.set(3, 10, B);
      g.set(4, 11, B);
      g.set(4, 12, B);
      g.set(16, 10, B);
      g.set(15, 11, B);
      g.set(15, 12, D);
      g.set(6, 5, L); g.set(7, 5, L); g.set(5, 6, L); g.set(9, 6, L);
      g.set(11, 5, D);
      g.set(12, 7, D);
      return;
    }

    if (st === 'calm') {
      g.row(4, 7, 12, B);
      g.row(5, 6, 13, B);
      g.row(6, 5, 14, B);
      g.row(7, 4, 15, B);
      g.row(8, 4, 15, B);
      g.set(4, 9, B); g.set(5, 9, B);
      g.set(14, 9, B); g.set(15, 9, B);
      g.set(4, 10, B); g.set(5, 10, D);
      g.set(15, 10, B); g.set(14, 10, D);
      g.set(4, 11, B); g.set(15, 11, B);
      g.set(5, 11, D); g.set(14, 11, D);
      g.set(9, 4, D); g.set(9, 5, D); g.set(8, 6, D);
      g.set(10, 5, B); g.set(11, 6, B);
      g.set(6, 9, B); g.set(13, 9, B);
      g.row(5, 7, 8, L);
      g.set(6, 6, L); g.set(5, 7, L);
      g.set(12, 7, D); g.set(13, 8, D);
      return;
    }

    if (st === 'buzz') {
      g.row(5, 7, 12, B);
      g.row(6, 6, 13, B);
      g.row(7, 5, 14, B);
      g.row(8, 4, 15, B);
      g.row(8, 4, 6, B);
      g.row(8, 13, 15, B);
      g.row(9, 4, 5, B);
      g.row(9, 14, 15, B);
      g.set(6, 8, D); g.set(13, 8, D);
      g.set(5, 9, D); g.set(14, 9, D);
      [[7, 6], [8, 7], [12, 6], [11, 7], [9, 6], [10, 6]].forEach(function (q) { g.set(q[0], q[1], D); });
      return;
    }

    if (st === 'pony') {
      g.row(9, 4, 6, B);
      g.row(9, 13, 15, B);
      g.set(6, 9, D); g.set(13, 9, D);
      g.set(4, 10, B); g.set(5, 10, D);
      g.set(4, 11, B); g.set(5, 11, D);
      g.set(4, 12, B); g.set(5, 12, B);
      g.set(4, 13, B);
      g.set(15, 10, B); g.set(14, 10, D);
      g.set(15, 11, B); g.set(14, 11, D);
      g.set(15, 12, B); g.set(14, 12, D);
      g.set(15, 8, B); g.set(16, 8, B);
      g.row(5, 8, 11, L);
      g.set(7, 6, L); g.set(6, 6, L); g.set(5, 7, L);
      g.set(11, 7, D); g.set(12, 8, D);
      return;
    }

    if (st === 'bun') {
      g.row(2, 9, 10, B);
      g.row(3, 8, 11, B);
      g.set(8, 2, B);
      g.set(11, 2, B);
      g.row(4, 9, 10, D);
      g.set(9, 2, L);
      g.set(11, 3, D);
      g.row(9, 4, 6, B);
      g.row(9, 13, 15, B);
      g.set(6, 9, D); g.set(13, 9, D);
      g.set(4, 10, B); g.set(5, 10, D);
      g.set(4, 11, B); g.set(5, 11, D);
      g.set(4, 12, B); g.set(5, 12, B);
      g.set(4, 13, B);
      g.set(15, 10, B); g.set(14, 10, D);
      g.set(15, 11, B); g.set(14, 11, D);
      g.set(15, 12, B); g.set(14, 12, D);
      g.set(15, 13, B);
      g.row(6, 8, 10, L);
      g.set(7, 6, L);
      g.set(12, 7, D);
      return;
    }

    if (st === 'long') {
      // 가운데 가른 앞머리 — 이마는 살짝 보이게, 눈 위는 비움
      g.row(9, 4, 6, B);
      g.row(9, 13, 15, B);
      g.set(6, 9, D); g.set(13, 9, D);
      // 관자놀이부터 턱 아래까지 얼굴 옆을 감싸는 두 갈래
      for (let y = 10; y <= 13; y++) {
        g.set(4, y, B); g.set(5, y, B);
        g.set(15, y, B); g.set(14, y, B);
      }
      g.set(5, 11, D); g.set(14, 11, D);
      // 어깨·가슴선까지 부드럽게 내려오는 결
      for (let y = 14; y <= 17; y++) {
        g.set(3, y, B); g.set(4, y, B); g.set(5, y, B);
        g.set(16, y, B); g.set(15, y, B); g.set(14, y, B);
      }
      g.set(5, 16, D); g.set(14, 16, D);
      // 머리끝 — 걷는 박자에 맞춰 살짝 흔들린다
      const sway = frame === 1 ? 1 : frame === 2 ? -1 : 0;
      if (sway === 0) {
        g.set(4, 18, B); g.set(5, 18, B);
        g.set(15, 18, B); g.set(14, 18, B);
        g.set(5, 18, D); g.set(14, 18, D);
      } else if (sway > 0) {
        g.set(3, 18, B); g.set(4, 18, B); g.set(5, 18, B);
        g.set(16, 18, B); g.set(15, 18, B); g.set(14, 18, B);
        g.set(5, 17, D); g.set(14, 17, D);
      } else {
        g.set(4, 18, B); g.set(5, 18, B); g.set(6, 18, B);
        g.set(15, 18, B); g.set(14, 18, B); g.set(13, 18, B);
        g.set(6, 18, D); g.set(13, 18, D);
      }
      // 윤기
      g.row(5, 8, 11, L);
      g.set(7, 6, L); g.set(6, 6, L); g.set(5, 7, L);
      g.set(11, 7, D); g.set(12, 8, D);
    }
  }

  // 옆모습 — 비스듬한 앞머리선, 뒤통수는 단정하게
  function sideHair(g, p, frame) {
    const B = p.hair, D = p.hairDark, L = p.hairLight;
    const st = p.style;

    g.row(5, 8, 13, B);
    g.row(6, 6, 13, B);
    g.row(7, 5, 14, B);
    g.row(8, 5, 15, B);
    g.row(9, 4, 10, B);
    g.row(10, 4, 8, B);
    g.row(11, 4, 7, B);
    g.row(12, 5, 7, B);
    g.row(13, 6, 7, B);
    g.set(13, 8, B);
    g.set(10, 9, D);
    g.set(8, 10, D);
    g.set(7, 11, D);
    g.set(5, 11, D);
    g.set(8, 6, L);
    g.set(7, 7, L);

    if (st === 'spike') {
      g.row(2, 6, 7, B);
      g.row(2, 11, 12, B);
      g.row(3, 6, 7, B);
      g.row(3, 9, 14, B);
      g.row(4, 6, 14, B);
      g.row(5, 5, 14, B);
      g.row(6, 5, 14, B);
      g.row(7, 4, 15, B);
      g.set(8, 3, D);
      g.set(5, 4, B);
      g.set(4, 8, B); g.set(4, 9, B); g.set(4, 10, B);
      g.set(4, 12, B); g.set(4, 13, B); g.set(5, 13, B);
      g.set(7, 4, L);
      g.set(10, 5, L);
      g.set(12, 4, D);
      return;
    }

    if (st === 'calm') {
      g.row(4, 8, 12, B);
      g.row(5, 7, 13, B);
      g.row(6, 6, 13, B);
      g.row(7, 5, 14, B);
      g.row(8, 5, 15, B);
      g.set(6, 13, B); g.set(7, 13, B);
      g.set(9, 5, D); g.set(8, 6, D);
      g.set(14, 8, B);
      g.set(12, 7, D);
      g.set(7, 5, L);
      return;
    }

    if (st === 'buzz') {
      g.row(5, 9, 13, B);
      g.row(6, 7, 13, B);
      g.row(7, 5, 14, B);
      g.row(8, 4, 15, B);
      g.row(9, 4, 11, B);
      g.row(10, 4, 8, B);
      g.row(11, 4, 7, B);
      g.row(12, 5, 7, B);
      g.row(13, 6, 8, B);
      g.set(4, 12, B); g.set(5, 12, B);
      [[8, 6], [11, 6], [6, 8], [9, 7], [12, 7], [5, 10], [7, 11], [10, 9], [13, 8], [6, 12]].forEach(function (q) { g.set(q[0], q[1], D); });
      [[10, 6], [8, 8], [12, 6], [5, 11], [9, 10]].forEach(function (q) { g.set(q[0], q[1], L); });
      return;
    }

    if (st === 'pony') {
      g.set(15, 8, B);
      g.set(16, 8, B);
      g.set(15, 10, B);
      g.set(14, 9, B);
      return;
    }

    if (st === 'bun') {
      g.row(2, 9, 10, B);
      g.row(3, 8, 11, B);
      g.set(8, 2, B);
      g.set(11, 2, B);
      g.set(11, 3, D);
      g.set(9, 2, L);
      g.row(4, 9, 10, D);
      g.row(5, 7, 12, B);
      g.row(6, 5, 13, B);
      g.row(7, 4, 15, B);
      g.row(8, 4, 15, B);
      return;
    }

    if (st === 'long') {
      // 뒤통수 전체를 두상 라인에 붙여 덮는다
      for (let y = 8; y <= 13; y++) g.set(4, y, B);
      g.set(5, 13, B);
      // 목덜미에서 등 뒤를 따라 아래로 곧게 떨어지는 긴 머리
      const sway = frame === 1 ? -1 : frame === 2 ? 1 : 0;
      for (let y = 14; y <= 19; y++) {
        g.set(4, y, B); g.set(5, y, B); g.set(6, y, B); g.set(7, y, D);
      }
      g.set(7 - (sway ? 1 : 0), 19, null);
      g.set(7 + sway, 19, B);
      if (sway) g.set(4 + sway, 19, D);
      g.set(5, 11, B);
    }
  }

  // 뒷면 — 정수리부터 허리선까지 넓고 매끈하게 일자로 떨어지는 커튼
  function longBackOverlay(g, p, frame) {
    const B = p.hair, D = p.hairDark;
    const sway = frame === 1 ? 1 : frame === 2 ? -1 : 0;

    for (let y = 13; y <= 16; y++) g.row(y, 4, 15, B);
    g.row(17, 5, 14, B);
    g.row(18, 5, 14, B);
    // 밑단 끝자락만 걷는 박자에 맞춰 좌우로 살짝 흔들린다
    if (sway === 0) {
      g.row(19, 6, 13, B);
    } else if (sway > 0) {
      g.row(19, 5, 15, B);
    } else {
      g.row(19, 4, 14, B);
    }
    // 가장자리 그늘
    for (let y = 14; y <= 16; y++) {
      g.set(4, y, D);
      g.set(15, y, D);
    }
    g.set(5, 17, D);
    g.set(14, 17, D);
    g.set(5, 18, D);
    g.set(14, 18, D);
    if (sway === 0) {
      g.set(6, 19, D); g.set(13, 19, D);
    } else if (sway > 0) {
      g.set(5, 19, D); g.set(15, 19, D);
    } else {
      g.set(4, 19, D); g.set(14, 19, D);
    }
  }

  /* ---------------------------------------------------------- 조립 */
  function build(av, view, frame) {
    const p = av;
    const g = new Grid();
    hairBack(g, p, view, frame);
    drawBody(g, p, view, frame);
    drawHead(g, p, view);
    hairFront(g, p, view, frame);
    drawFace(g, p, view);
    if (view === 'up') {
      if (p.style === 'long') longBackOverlay(g, p, frame);
      else {
        g.set(9, 13, p.hairDark);
        g.set(10, 13, p.hair);
      }
    }
    g.outline(LINE);
    return g.c;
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

  function flip(src) {
    const m = document.createElement('canvas');
    m.width = W; m.height = H;
    const g = m.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.translate(W, 0); g.scale(-1, 1);
    g.drawImage(src, 0, 0);
    return m;
  }

  const cache = new Map();

  function avatarCanvas(index, dir, frame) {
    const i = Math.max(0, Math.min(window.AVATARS.length - 1, index | 0));
    const f = frame === 1 || frame === 2 ? frame : 0;
    const d = dir === 'left' || dir === 'right' || dir === 'up' ? dir : 'down';
    const key = i + ':' + d + ':' + f;
    if (cache.has(key)) return cache.get(key);
    const view = d === 'left' || d === 'right' ? 'side' : d;
    const av = Object.assign({}, window.AVATARS[i].pal, {
      style: window.AVATARS[i].hair,
      cut: window.AVATARS[i].cut,
      collar: window.AVATARS[i].collar,
      inner: window.AVATARS[i].inner
    });
    let c = toCanvas(build(av, view, f));
    if (d === 'left') c = flip(c);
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
