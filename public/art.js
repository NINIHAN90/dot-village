/**
 * 소소한 동네 마을 — 도트 그림 도구
 *
 * 모든 그림은 1px 단위 사각형으로 그린 뒤 화면에서 정수배로 확대해서,
 * 이미지 파일 없이도 또렷한 도트 질감이 나게 합니다.
 * 물건·건물·캐릭터를 늘릴 때는 여기에 그리기 함수를 하나씩 더하면 됩니다.
 */
window.ART = (function () {
  'use strict';

  const TILE = 16;

  const C = {
    grass: '#8ac97a', grass2: '#87c476', grass3: '#8ecd7e',
    grassDark: '#79b96a', tuft: '#6aab5e', tuftLight: '#a3dc92',
    dirt: '#dcb98a', dirt2: '#d7b383', dirtDark: '#c6a06f', dirtLight: '#e9cfa6',
    stone: '#d5cbb7', stone2: '#d0c6b1', stoneDark: '#bdb29c', stoneLight: '#e6decb',
    water: '#74c8e4', waterDeep: '#6bbfdc', waterLight: '#b3ecfa',
    sand: '#f3e3bd', sandDark: '#e4d0a4', sandLight: '#fbf0d4',
    soil: '#9a7152', soilDark: '#825d42', soilLight: '#ab8261',
    wood: '#c09569', woodDark: '#a3744d', woodDeep: '#8a5f3f', woodLight: '#d8af83',
    leaf: '#4f9c58', leafLight: '#6cbb6e', leafDark: '#417f49', leafDeep: '#37693e',
    cherry: '#f2a8c4', cherryLight: '#ffd0e2', cherryDark: '#dd8cae',
    stoneGrey: '#b8b3a6', stoneGreyDark: '#98937f', stoneGreyLight: '#d4cfc1',
    ink: '#3a2f28'
  };

  /* ---------------- 색 도구 ---------------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) {
      r = r + (255 - r) * amt; g = g + (255 - g) * amt; b = b + (255 - b) * amt;
    } else {
      r = r * (1 + amt); g = g * (1 + amt); b = b * (1 + amt);
    }
    return 'rgb(' + Math.round(clamp(r, 0, 255)) + ',' + Math.round(clamp(g, 0, 255)) + ',' + Math.round(clamp(b, 0, 255)) + ')';
  }

  function hash2(x, y, s) {
    let h = (x * 374761393 + y * 668265263 + (s || 0) * 2147483647) >>> 0;
    h = (h ^ (h >>> 13)) * 1274126177 >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  /* ---------------- 픽셀 기본 도형 ---------------- */
  function rect(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function ellipse(g, cx, cy, rx, ry, color) {
    g.fillStyle = color;
    const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) {
      const dy = (y + 0.5 - cy) / ry;
      const d = 1 - dy * dy;
      if (d <= 0) continue;
      const w = Math.sqrt(d) * rx;
      const x0 = Math.round(cx - w), x1 = Math.round(cx + w);
      if (x1 > x0) g.fillRect(x0, y, x1 - x0, 1);
    }
  }

  function poly(g, pts, color) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fill();
  }

  function line(g, x0, y0, x1, y1, color) {
    g.fillStyle = color;
    // 도트 선 — 좌표는 정수로 맞춥니다(소수 좌표는 끝점에 닿지 못해 멈추지 않습니다)
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let guard = 0; guard < 512; guard++) {
      g.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  /* ---------------- 바닥 장식 조각 (들풀·들꽃·자갈·디딤돌) ---------------- */
  // 타일 좌표 해시로만 고르기 때문에 새로고침해도 같은 자리에 같은 풀이 납니다.
  const MEADOW_FLOWERS = [
    ['#ffffff', '#f2e39a'],   // 흰 들꽃
    ['#f7e08a', '#fff6cf'],   // 노랑
    ['#f6a8bd', '#ffe3ee'],   // 분홍
    ['#c9bcf0', '#efe8ff']    // 라벤더
  ];

  function meadowFlower(g, x, y, seed) {
    const f = MEADOW_FLOWERS[Math.floor(seed * 397) % MEADOW_FLOWERS.length] || MEADOW_FLOWERS[0];
    rect(g, x, y + 2, 1, 2, '#5f9e5a');     // 줄기
    rect(g, x - 1, y + 3, 1, 1, '#7fbf6f'); // 잎
    rect(g, x - 1, y, 1, 1, f[0]);          // 꽃잎 네 장
    rect(g, x + 1, y, 1, 1, f[0]);
    rect(g, x, y - 1, 1, 1, f[0]);
    rect(g, x, y + 1, 1, 1, f[0]);
    rect(g, x, y, 1, 1, f[1]);              // 꽃술
  }

  function cloverTuft(g, x, y) {
    rect(g, x + 1, y + 2, 1, 2, '#4f8f56');
    rect(g, x, y, 1, 1, '#6cbb6e');
    rect(g, x + 2, y, 1, 1, '#6cbb6e');
    rect(g, x + 1, y - 1, 1, 1, '#7fcf70');
    rect(g, x + 1, y + 1, 1, 1, '#8ede7c');
  }

  function grassBlades(g, x, y, tall) {
    rect(g, x, y, 1, tall ? 3 : 2, C.grassDark);
    rect(g, x + 2, y - 1, 1, tall ? 4 : 3, C.tuft);
    rect(g, x + 1, y, 1, 1, C.tuftLight);
    if (tall) rect(g, x + 4, y + 1, 1, 2, C.grassDark);
  }

  function pebble(g, x, y, s) {
    const w = 2 + (s || 0);
    rect(g, x, y, w, 2, '#cfc6b2');
    rect(g, x, y, w - 1, 1, '#e6decb');
    rect(g, x + 1, y + 1, w - 1, 1, '#b3a892');
  }

  // 흙길·광장에 놓인 판판한 디딤돌
  function flatSlab(g, cx, cy, w, h) {
    rect(g, cx - w / 2 + 1, cy - h / 2, w - 2, h, '#dcd2bc');
    rect(g, cx - w / 2, cy - h / 2 + 1, w, h - 2, '#dcd2bc');
    rect(g, cx - w / 2 + 1, cy - h / 2, w - 3, 1, '#efe8d6');
    rect(g, cx - w / 2 + 1, cy + h / 2 - 1, w - 2, 1, '#b6a98f');
    rect(g, cx - w / 2, cy, w, 1, 'rgba(255,255,255,.10)');
  }

  // 연못 수련잎 — 아주 가끔 작은 수련꽃도 함께
  function lilyPad(g, cx, cy, seed) {
    ellipse(g, cx + 1, cy + 1.5, 4.4, 2.2, 'rgba(40,80,60,.13)');
    ellipse(g, cx, cy, 4.4, 3.2, '#4f9c58');
    ellipse(g, cx - 0.6, cy - 0.8, 3, 1.9, '#6cbb6e');
    rect(g, cx + 2, cy - 2, 2, 1, C.water);
    rect(g, cx + 3, cy - 1, 1, 1, C.water);
    if (seed > 0.55) {
      rect(g, cx - 1, cy - 3, 3, 2, '#f5a9c4');
      rect(g, cx, cy - 4, 1, 1, '#ffe0ee');
      rect(g, cx, cy - 2, 1, 1, '#f7d9a0');
    }
    rect(g, cx - 3, cy + 1, 1, 1, '#8ede7c');
  }

  // 물가에 난 작은 물풀
  function waterPlant(g, x, y) {
    rect(g, x, y - 2, 1, 3, '#4f8f56');
    rect(g, x + 2, y - 3, 1, 4, '#5f9e5a');
    rect(g, x + 4, y - 1, 1, 2, '#6cbb6e');
    rect(g, x + 1, y, 1, 1, '#84c478');
  }

  /* ---------------- 마을 바닥 ---------------- */
  function tileChar(world, tx, ty) {
    const row = world.map[ty];
    if (!row) return '.';
    return row[tx] || '.';
  }

  /* ---------------- 🏞️ 자연 지형 큰 곡선 (2026-12-21j) ---------------- */
  // 2026-12-21h의 타일 모서리 4px 깎기(계단 라운딩)를 걷어 내고, 자연물(연못·남쪽 해변 바다·동굴 물웅덩이)은
  // 영역 전체를 하나의 큰 곡선(타원·긴 사인 곡선)으로 덮어 그립니다. 인공 지형(돌광장·텃밭·흙길)은 타일 그대로 반듯합니다.

  function grassTone(tx, ty) {
    const patch = hash2(tx >> 1, ty >> 1, 3);
    const fine = hash2(tx, ty, 4);
    return shade(C.grass, (patch - 0.5) * 0.055 + (fine - 0.5) * 0.035);
  }

  function waterTone(tx, ty) {
    const sea = ty >= 44;
    const coarse = hash2(tx >> 1, ty >> 1, sea ? 71 : 2);
    const deep = coarse > (sea ? 0.9 : 0.82);
    return deep ? C.waterDeep : C.water;
  }

  function isNaturalChar(ch) { return ch === '.' || ch === ':' || ch === '~'; }

  function sandPixel(x, y) {
    const r = hash2(x, y, 30);
    if (r > 0.972) return C.sandLight;
    if (r < 0.028) return C.sandDark;
    return C.sand;
  }

  /* ---- ❄️ 눈밭 색 · 겨울 해변 색 (화이트 크리스마스) ---- */
  // 2026-12-23: 밤 어둠 속에서도 눈이 맑은 연하늘·백색빛으로 남도록, 반투명 회색 막 대신 불투명한 도트 색으로 깝니다.
  const SNOW_MAIN = '#f6faff';        // 밝은 크림화이트 눈밭 바탕
  const SNOW_HI = '#ffffff';          // 눈 반짝임
  const SNOW_SHADE = '#d9e6f4';       // 연하늘 그늘
  const SNOW_LAV = '#e4e7f7';         // 은은한 라벤더 그늘
  const SNOW_PATH = '#eaf1fa';        // 흙길 위 다져진 눈
  const SNOW_STONE = '#eef3fb';       // 돌광장 위 눈
  const SNOW_SOIL = '#e7eef8';        // 텃밭·밀밭 위 눈
  const SNOW_WHITE = '#f8fbff';       // 소복한 크림화이트 (나무·지붕 눈 모자)
  const COAST_SAND_W = '#efe6d2';     // 겨울 해변 모래 — 살짝 차가운 고운 모래
  const COAST_SAND_W_LIGHT = '#fbf5e7';
  const COAST_SAND_W_DARK = '#dcd2bb';
  const COAST_WW_DARK = '#b3c6d8';    // ❄️ 눈 덮인 해변 물가 — 진한 젖은 모래① (겨울엔 푸른 슬러시 톤)
  const COAST_WW_MID = '#c6d6e4';     // 젖은 모래 띠 안쪽 1px
  const COAST_WW = '#d8e4ef';         // 젖은 모래 띠 바탕
  const SNOW_RIM_BLUE = '#c9daee';    // 흙길 옆 눈의 1px 그늘 립

  function snowTone(tx, ty, base) {
    const b = base || SNOW_MAIN;
    const patch = hash2(tx >> 1, ty >> 1, 301);
    const fine = hash2(tx, ty, 302);
    // 타일 경계가 판처럼 도드라지지 않도록 아주 옅게만 (2026-12-23)
    return shade(b, (patch - 0.5) * 0.020 + (fine - 0.5) * 0.016);
  }

  function winterSand(x, y) {
    const r = hash2(x, y, 330);
    if (r > 0.985) return COAST_SAND_W_LIGHT;
    if (r < 0.02) return COAST_SAND_W_DARK;
    return COAST_SAND_W;
  }

  /* ---- 연못 — 웅덩이 다섯 곳이 이어진 1px 또렷한 자연 연못 ---- */
  // 2026-12-21n: 하나의 큰 달걀 도형 대신 작은 웅덩이(메타볼) 다섯 곳이 비대칭으로 이어지는 자연 연못.
  // 2026-12-21o: 21n의 2×2 도트 블록·디더 흩뿌리기를 걷어 내고, 웅덩이 다섯 곳이 이어진 모양과 바위·갈대·수련잎
  // 포인트는 그대로 두면서 경계를 1px 곡선으로 또렷하게 그립니다. 바깥 모래 둑은 밝은 모래 립(2px)과 드문드문
  // 깔끔한 풀잎·조약돌만 두고, 물가·젖은 모래·거품 띠도 반투명 겹침 없이 불투명한 색 경계로 정리합니다.
  // 연못은 지도 타일 3~20열 · 29~41행 상자(48~336, 464~672px) 안에만 자리를 잡고, 물이 원래 물 타일
  // 밖으로 비집고 나오는 폭은 1타일(16px) 안쪽(최대 14px)이며 잔디 타일로는 넘치지 않습니다.
  // 나무다리(b) 타일은 이 덮어 그리기에서 건너뛰고 마지막에 다시 그려 맨 위에 올립니다.
  const POND_BOX = { x0: 48, y0: 464, x1: 336, y1: 672 };
  const POND_BLOBS = [
    { cx: 118, cy: 552, rx: 50, ry: 54 },   // 왼쪽 웅덩이
    { cx: 256, cy: 542, rx: 58, ry: 48 },   // 오른쪽 위 큰 웅덩이
    { cx: 244, cy: 602, rx: 46, ry: 40 },   // 오른쪽 아래 웅덩이
    { cx: 184, cy: 610, rx: 44, ry: 40 },   // 다리 아래 · 아래 웅덩이
    { cx: 204, cy: 504, rx: 28, ry: 24 }    // 다리 오른쪽 위 작은 웅덩이
  ];
  const POND_T_SAND = 0.55;   // 모래 둑 바깥 곡선 — 이 값보다 크면 모래 둑 안쪽
  const POND_T_WET = 0.80;    // 물에 젖은 모래 띠 — 이 값보다 크면 젖은 모래
  const POND_P = 5;           // 웅덩이 합치기(p-노름) — 클수록 웅덩이마다 굴곡이 또렷
  // 물가 경계 색 — 반투명 번짐 없이 불투명한 색만 씁니다
  const POND_LIP = '#fff7e0';        // 바깥 모래 둑 밝은 립 (맨 바깥 1px)
  const POND_WET_DARK = '#d8c294';   // 물 바로 바깥 진한 젖은 모래 1px
  const POND_WET_MID = '#e4d1a4';    // 젖은 모래 띠 안쪽 1px
  const POND_WET = '#eddcb4';        // 젖은 모래 띠 바탕
  const POND_FOAM = '#ecf9fd';       // 물가 거품 1px
  const POND_FOAM2 = C.waterLight;   // 거품 안쪽 옅은 물빛 1px
  const POND_RIPPLE = '#b4e8f6';     // 잔물결 1px 획
  const POND_DEEP = C.waterDeep;     // 깊은 물빛 1px 얼룩

  // 웅덩이 메타볼 힘 — 1이면 물가 곡선, 1보다 크면 물속, 작으면 모래 쪽 (웅덩이마다 1/q, q = 타원 정규화 거리²)
  function pondField(px, py) {
    let f = 0;
    for (let i = 0; i < POND_BLOBS.length; i++) {
      const b = POND_BLOBS[i];
      const dx = (px - b.cx) / b.rx, dy = (py - b.cy) / b.ry;
      const q = dx * dx + dy * dy;
      if (q > 1e-6) f += Math.pow(Math.min(1 / q, 50), POND_P);
    }
    return Math.pow(f, 1 / POND_P);
  }

  // 1px 갈대 — 물가 모래 둑에 서서 물 위로 솟은 가는 줄기와 갈색 이삭 (불투명한 1px 색만)
  //   y = 갈대 밑동 (모래에 닿는 줄기 끝)
  function pondReed(g, x, y, seed) {
    rect(g, x, y - 9, 1, 9, '#3f7a4a');            // 줄기 1
    rect(g, x, y - 13, 1, 4, '#8a5f3f');           // 이삭 1
    rect(g, x, y - 14, 1, 1, '#a3744d');
    rect(g, x + 3, y - 12, 1, 12, '#4f8f56');      // 줄기 2 — 조금 더 큰 이삭
    rect(g, x + 3, y - 16, 1, 4, '#8a5f3f');
    rect(g, x + 3, y - 17, 1, 1, '#a3744d');
    rect(g, x + 6, y - 5, 1, 5, '#5f9e5a');        // 짧은 잎줄기
    rect(g, x + 5, y - 3, 1, 3, '#6cbb6e');        // 옆으로 꺾인 잎
    rect(g, x - 2, y - 4, 1, 4, '#5f9e5a');
    rect(g, x - 1, y - 2, 1, 2, '#6cbb6e');
    rect(g, x + 1, y - 3, 1, 3, '#84c478');
    if (seed > 0.55) {
      rect(g, x + 8, y - 7, 1, 7, '#4f8f56');
      rect(g, x + 8, y - 10, 1, 3, '#8a5f3f');
    }
  }

  // 1px 바위 — 물가·모래 둑에 얹는 평평한 바닥 데코 (충돌 없음).
  // 0 빈칸 · 1 몸통 · 2 밝은 윗면 · 3 그늘
  const POND_ROCK_MASKS = [
    [ // 작은 바위 9×6
      '..11111..',
      '.1222221.',
      '122222211',
      '122111113',
      '112111113',
      '.1113330.'
    ],
    [ // 중간 바위 13×8
      '...11111.....',
      '..1222221....',
      '.122222221...',
      '12222222211..',
      '122211111113.',
      '1121111111133',
      '.111111133330',
      '..0113333300.'
    ]
  ];
  function pondRock(g, x, y, variant) {
    const rows = POND_ROCK_MASKS[variant] || POND_ROCK_MASKS[0];
    const w = rows[0].length, h = rows.length;
    rect(g, x + 1, y + h, w - 2, 1, '#d3bd90');     // 모래에 드리운 1px 그늘 (불투명)
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        const ch = rows[r][c];
        if (ch === '0') continue;
        rect(g, x + c, y + r, 1, 1, ch === '2' ? C.stoneGreyLight : ch === '3' ? C.stoneGreyDark : C.stoneGrey);
      }
    }
  }

  // 물가에 손수 놓은 바위·갈대 포인트 — 물가 선을 끊어 자연 연못으로 보이게 함 (1px 좌표, 밑동 기준)
  const POND_ROCK_SPOTS = [
    [232, 484, 0],   // 위쪽 만(다리 오른쪽) 작은 바위
    [297, 584, 1],   // 오른쪽 만 중간 바위
    [269, 644, 0],   // 오른쪽 아래 둑 작은 바위
    [118, 616, 1],   // 왼쪽 아래 만 중간 바위
    [62, 568, 0],    // 왼쪽 둑 작은 바위
    [166, 654, 0]    // 아래쪽 만 작은 바위
  ];
  const POND_REED_SPOTS = [
    [195, 557, 0.2],   // 다리 오른쪽 작은 만
    [233, 493, 0.8],   // 위쪽 만
    [209, 648, 0.5],   // 아래쪽 만
    [137, 623, 0.9],   // 왼쪽 아래 만
    [288, 617, 0.3]    // 오른쪽 아래 물가
  ];

  function paintPondOverlay(g, world, snow) {
    const B = POND_BOX, W = B.x1 - B.x0, H = B.y1 - B.y0;
    const kinds = new Uint8Array(W * H);     // 0 풀밖 1 모래 2 젖은 모래 3 물
    const fields = new Float32Array(W * H);
    const idx = function (i, j) { return j * W + i; };
    const kind = function (i, j) { return (i < 0 || j < 0 || i >= W || j >= H) ? 0 : kinds[j * W + i]; };
    const tileAt = function (i, j) { return tileChar(world, (B.x0 + i) >> 4, (B.y0 + j) >> 4); };

    // ① 1px 격자 — 물 · 젖은 모래 · 모래 둑 · 바깥 풀을 한 픽셀씩 채웁니다
    for (let j = 0; j < H; j++) {
      const y = B.y0 + j, ty = y >> 4;
      for (let i = 0; i < W; i++) {
        const x = B.x0 + i, tx = x >> 4;
        const ch = tileChar(world, tx, ty);
        const f = pondField(x + 0.5, y + 0.5);
        const k = f >= 1 ? 3 : f >= POND_T_WET ? 2 : f >= POND_T_SAND ? 1 : 0;
        kinds[idx(i, j)] = k; fields[idx(i, j)] = f;
        if (ch === 'b') continue;               // 나무다리는 마지막에 다시 그림
        if (k === 0) {
          // 모래 둑 바깥 — 원래 모래·물 타일이던 칸만 풀밭(눈밭에서는 눈)으로 되돌림
          if (ch === ':' || ch === '~') rect(g, x, y, 1, 1, snow ? snowTone(tx, ty) : grassTone(tx, ty));
          continue;
        }
        rect(g, x, y, 1, 1, k === 1 ? C.sand : k === 2 ? POND_WET : C.water);
      }
    }

    // ② 물가 안쪽 띠 — 물가 1px 거품 · 그 안쪽 1px 옅은 물빛 · 깊은 물빛 얼룩
    const edge = new Uint8Array(W * H);
    const edge2 = new Uint8Array(W * H);
    for (let j = 1; j < H - 1; j++) {
      for (let i = 1; i < W - 1; i++) {
        if (kinds[idx(i, j)] !== 3) continue;
        if (kind(i - 1, j) !== 3 || kind(i + 1, j) !== 3 || kind(i, j - 1) !== 3 || kind(i, j + 1) !== 3) edge[idx(i, j)] = 1;
      }
    }
    for (let j = 1; j < H - 1; j++) {
      for (let i = 1; i < W - 1; i++) {
        if (kinds[idx(i, j)] !== 3 || edge[idx(i, j)]) continue;
        if (edge[idx(i - 1, j)] || edge[idx(i + 1, j)] || edge[idx(i, j - 1)] || edge[idx(i, j + 1)]) edge2[idx(i, j)] = 1;
      }
    }
    for (let j = 0; j < H; j++) {
      const y = B.y0 + j;
      for (let i = 0; i < W; i++) {
        if (kinds[idx(i, j)] !== 3) continue;
        if (tileAt(i, j) === 'b') continue;
        const x = B.x0 + i;
        if (edge[idx(i, j)]) { rect(g, x, y, 1, 1, POND_FOAM); continue; }
        if (edge2[idx(i, j)]) { rect(g, x, y, 1, 1, POND_FOAM2); continue; }
        // 깊은 물 — 웅덩이 가운데일수록 부드럽게 굽이치는 짙은 물빛 얼룩 (1px 곡선)
        const fx = x + 0.5, fy = y + 0.5;
        const swirl = Math.sin(fx * 0.075 + Math.sin(fy * 0.055) * 1.7) * Math.cos(fy * 0.085 - 0.4);
        if (fields[idx(i, j)] > 1.24 && swirl > 0.10) rect(g, x, y, 1, 1, POND_DEEP);
      }
    }

    // ③ 모래 둑·젖은 모래 경계 — 밝은 모래 립 2px, 물가 진한 젖은 모래 2px (모두 불투명 1px 띠)
    const lip1 = new Uint8Array(W * H);
    for (let j = 1; j < H - 1; j++) {
      for (let i = 1; i < W - 1; i++) {
        if (kinds[idx(i, j)] !== 1) continue;
        if (kind(i - 1, j) === 0 || kind(i + 1, j) === 0 || kind(i, j - 1) === 0 || kind(i, j + 1) === 0) lip1[idx(i, j)] = 1;
      }
    }
    for (let j = 1; j < H - 1; j++) {
      const y = B.y0 + j;
      for (let i = 1; i < W - 1; i++) {
        const k = kinds[idx(i, j)];
        const x = B.x0 + i;
        if (tileAt(i, j) === 'b') continue;
        if (k === 1) {
          if (lip1[idx(i, j)]) { rect(g, x, y, 1, 1, POND_LIP); continue; }
          if (lip1[idx(i - 1, j)] || lip1[idx(i + 1, j)] || lip1[idx(i, j - 1)] || lip1[idx(i, j + 1)]) {
            rect(g, x, y, 1, 1, C.sandLight);
          }
        } else if (k === 2) {
          if (kind(i - 1, j) === 3 || kind(i + 1, j) === 3 || kind(i, j - 1) === 3 || kind(i, j + 1) === 3) {
            rect(g, x, y, 1, 1, POND_WET_DARK);
          } else if (kind(i - 1, j) === 2 && (kind(i - 2, j) === 3) || kind(i + 1, j) === 2 && kind(i + 2, j) === 3 ||
            kind(i, j - 1) === 2 && kind(i, j - 2) === 3 || kind(i, j + 1) === 2 && kind(i, j + 2) === 3) {
            rect(g, x, y, 1, 1, POND_WET_MID);
          }
        } else if (snow && k === 0) {
          // 눈밭 — 모래 둑 바로 바깥 눈에 1px 연하늘 그늘을 둘러 곡선을 또렷하게
          if (kind(i - 1, j) === 1 || kind(i + 1, j) === 1 || kind(i, j - 1) === 1 || kind(i, j + 1) === 1) {
            rect(g, x, y, 1, 1, SNOW_SHADE);
          }
        }
      }
    }

    // ④ 수련잎 · 잔물결 · 물가 풀포기 — 물 안쪽에만, 작고 또렷한 1px 도트로 드문드문
    for (let ty = B.y0 >> 4; ty <= (B.y1 - 1) >> 4; ty++) {
      for (let tx = B.x0 >> 4; tx <= (B.x1 - 1) >> 4; tx++) {
        const ch = tileChar(world, tx, ty);
        if (ch === 'b') continue;
        const x = tx * TILE, y = ty * TILE;
        const n = hash2(tx, ty, 1);
        // 수련잎 — 물이 넉넉한 가운데 자리에만 드문드문 (물 타일에서 비켜 놓음)
        if (n > 0.86) {
          const px = x + 2 + Math.floor(hash2(tx, ty, 37) * 8);
          const py = y + 3 + Math.floor(hash2(tx, ty, 38) * 7);
          if (pondField(px + 2, py + 1.5) > 1.88 && pondField(px - 4, py) > 1.5 && pondField(px + 6, py) > 1.5) {
            lilyPad(g, px, py, hash2(tx, ty, 39));
          }
        }
        // 잔물결 — 4~6px 너비 1px 획 두 줄
        for (let q = 0; q < 2; q++) {
          const wx = x + 2 + Math.floor(hash2(tx, ty, 20 + q) * 8);
          const wy = y + 3 + Math.floor(hash2(tx, ty, 10 + q) * 10);
          const ww = 4 + q * 2;
          if (pondField(wx + ww / 2, wy + 0.5) > 1.16 && pondField(wx, wy + 0.5) > 1.12 && pondField(wx + ww, wy + 0.5) > 1.12) {
            rect(g, wx, wy, ww, 1, POND_RIPPLE);
          }
        }
        // 물가 풀포기 — 물가 안쪽 가장자리에 드문드문 (기존 waterPlant 1px 도트)
        if (hash2(tx, ty, 69) > 0.58) {
          const px = x + 3 + Math.floor(hash2(tx, ty, 70) * 8);
          const py = y + 6 + Math.floor(hash2(tx, ty, 71) * 7);
          const f = pondField(px + 2.5, py - 1);
          if (f > 1.0 && f < 1.24 && pondField(px + 0.5, py + 1) > 1.0 && pondField(px + 5, py + 1) > 1.0) {
            waterPlant(g, px, py);
          }
        }
      }
    }

    // ⑤ 모래 둑 바깥 풀밭 — 드문드문 깔끔한 풀잎(grassBlades), 안쪽 모래에는 모래 알갱이·조약돌
    for (let j = 1; j < H - 1; j++) {
      const y = B.y0 + j;
      for (let i = 1; i < W - 1; i++) {
        if (kinds[idx(i, j)] !== 0) continue;
        // 모래 립 바로 바깥 풀밭(한두 칸 안쪽)까지만 풀잎
        const near = kind(i - 1, j) === 1 ? 2 : kind(i + 1, j) === 1 ? 2 : kind(i, j - 1) === 1 ? 2 : kind(i, j + 1) === 1 ? 2 :
          kind(i - 2, j) === 1 || kind(i + 2, j) === 1 || kind(i, j - 2) === 1 || kind(i, j + 2) === 1 ? 1 : 0;
        if (!near) continue;
        const x = B.x0 + i;
        if (!snow && near === 2 && hash2(x, y, 61) > 0.945) {
          grassBlades(g, x, y - 1, hash2(x, y, 64) > 0.70);
        }
      }
    }
    for (let ty = B.y0 >> 4; ty <= (B.y1 - 1) >> 4; ty++) {
      for (let tx = B.x0 >> 4; tx <= (B.x1 - 1) >> 4; tx++) {
        const ch = tileChar(world, tx, ty);
        if (ch === 'b') continue;
        const x = tx * TILE, y = ty * TILE;
        const n = hash2(tx, ty, 1);
        // 모래 알갱이 — 모래 둑 안쪽에 1px 점으로만
        for (let q = 0; q < 5; q++) {
          const px = x + Math.floor(hash2(tx, ty, 30 + q) * 15), py = y + Math.floor(hash2(tx, ty, 40 + q) * 15);
          const i = px - B.x0, j = py - B.y0;
          if (i < 2 || j < 2 || i >= W - 2 || j >= H - 2) continue;
          if (kinds[idx(i, j)] !== 1 || lip1[idx(i, j)]) continue;
          if (kind(i - 1, j) !== 1 || kind(i + 1, j) !== 1 || kind(i, j - 1) !== 1 || kind(i, j + 1) !== 1) continue;
          if (lip1[idx(i - 1, j)] || lip1[idx(i + 1, j)] || lip1[idx(i, j - 1)] || lip1[idx(i, j + 1)]) continue;
          rect(g, px, py, 1, 1, q % 2 ? C.sandDark : C.sandLight);
        }
        // 모래 둑 조약돌 — 드문드문 작은 자갈 (기존 pebble 1px 도트)
        if (n > 0.78) {
          const px = x + 3 + Math.floor(hash2(tx, ty, 44) * 9), py = y + 4 + Math.floor(hash2(tx, ty, 45) * 8);
          const i = px - B.x0, j = py - B.y0;
          if (i >= 3 && j >= 3 && i < W - 5 && j < H - 5 && kinds[idx(i, j)] === 1) {
            if (kind(i - 1, j - 1) === 1 && kind(i + 3, j) === 1 && kind(i, j + 2) === 1 && kind(i, j - 1) === 1 &&
              !lip1[idx(i, j)] && !lip1[idx(i + 2, j)] && !lip1[idx(i, j + 1)]) {
              pebble(g, px, py, 0);
            }
          }
        }
        // 젖은 모래 조약돌 — 물 바로 바깥 띠에만 아주 드문드문
        if (hash2(tx, ty, 66) > 0.80) {
          const px = x + 2 + Math.floor(hash2(tx, ty, 67) * 9), py = y + 3 + Math.floor(hash2(tx, ty, 68) * 9);
          const i = px - B.x0, j = py - B.y0;
          if (i >= 2 && j >= 2 && i < W - 5 && j < H - 4 && kinds[idx(i, j)] === 2) {
            if (kind(i - 1, j) === 2 && kind(i + 2, j) === 2 && kind(i, j + 1) === 2 && kind(i, j - 1) === 2) {
              pebble(g, px, py, hash2(tx, ty, 65) > 0.75 ? 1 : 0);
            }
          }
        }
      }
    }

    POND_ROCK_SPOTS.forEach(function (r) { pondRock(g, r[0], r[1], r[2]); });
    POND_REED_SPOTS.forEach(function (r) { pondReed(g, r[0], r[1], r[2]); });

    // ⑥ 나무다리(b) 타일을 맨 위에 다시 그립니다
    for (let ty = B.y0 >> 4; ty <= (B.y1 - 1) >> 4; ty++) {
      for (let tx = B.x0 >> 4; tx <= (B.x1 - 1) >> 4; tx++) {
        if (tileChar(world, tx, ty) === 'b') paintTile(g, tx, ty, world);
      }
    }
  }

  /* ---- 남쪽 해변 — 큰 곡선의 잔디·모래·바다 경계 ---- */
  // 잔디-모래 경계(coastTopY): 왼쪽은 큰 완만한 곡선으로 내려오다가 26~31타일에서 720px 선으로 둥글게 흘러들고(꺾이는 모서리 제거),
  // 오른쪽 잔디 혀(캠핑장 쪽)는 39타일부터 완만히 내려가는 곡선으로 파고듭니다.
  // 모래-바다 경계(coastSeaY): 반파장 14타일(448px)·진폭 12px의 긴 사인 곡선 + 부두 동쪽 반도(65타일 부근)·왼쪽 끝 모래톱.
  // 잔디 혀 경계 — [x(타일), y(px), 기울기(py/타일)] 매듭을 부드러운 3차 에르미트 곡선으로 잇습니다 (양 끝·바닥 꼭짓점은 기울기 0으로 둥글게).
  const COAST_TOP_K = [
    [39, 720, 0], [53, 752, 3.6], [60, 782, 5.0], [63.5, 792, 0],
    [67, 782, -5.0], [72, 752, 0]
  ];
  function coastTopY(x) {
    const t = x / TILE;
    if (t < 26) return 704 + 96 * Math.pow((30 - t) / 30, 1.6);
    if (t < 31) {
      // 왼쪽 곡선이 720px 수평선으로 둥글게 흘러들도록(꺾이는 모서리 제거) 완만한 S-곡선으로 이음
      const y0 = 704 + 96 * Math.pow(4 / 30, 1.6);
      const u = (t - 26) / 5, s = u * u * (3 - 2 * u);
      return y0 + (720 - y0) * s;
    }
    if (t < 39) return 720;
    if (t >= 72) return 752;
    for (let i = 0; i < COAST_TOP_K.length - 1; i++) {
      const a = COAST_TOP_K[i], b = COAST_TOP_K[i + 1];
      if (t <= b[0]) {
        const h = b[0] - a[0], u = (t - a[0]) / h;
        const u2 = u * u, u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * h * a[2]
          + (-2 * u3 + 3 * u2) * b[1] + (u3 - u2) * h * b[2];
      }
    }
    return 752;
  }
  function raisedCos(d, half) {
    if (Math.abs(d) >= half) return 0;
    const c = Math.cos(Math.PI * d / (2 * half));
    return c * c;
  }
  function coastSeaY(x) {
    const t = x / TILE;
    const wave = 12 * Math.sin(2 * Math.PI * t / 28 + 6.0868);
    const leftSpit = 40 * raisedCos(x - 0.5 * TILE, 5.5 * TILE);
    const peninsula = 22 * raisedCos(x - 65 * TILE, 8.5 * TILE);
    return 800 + wave + leftSpit + peninsula;
  }

  /* ---- 남쪽 해변 — 큰 곡선의 잔디·모래·바다 경계 (1px 또렷한 도트) ---- */
  // 2026-12-21p: 21n의 2×2 도트 블록·반투명(rgba) 번짐 띠를 걷어 내고, 연못(paintPondOverlay)과 같은
  // 1px 불투명 도트 경계로 그립니다. 큰 곡선(coastTopY·coastSeaY)과 해변 모양은 그대로입니다.
  //  · 잔디–모래 경계: 모래 쪽 밝은 립 2px(#fff7e0 → C.sandLight) + 잔디 쪽 드문드문 깔끔한 grassBlades 1px
  //  · 모래–바다 경계: 모래 쪽 젖은 모래 띠 5px(#d8c294 → #e4d1a4 → #eddcb4) + 물 쪽 거품 1px(#ecf9fd) → 옅은 물빛 1px(C.waterLight)
  //  · 바다: 불투명 물빛 바탕 + 깊은 물빛은 부드럽게 굽이치는 1px 곡선 얼룩, 잔물결은 4~6px 너비 1px 획 두 줄
  //  · 흙길('#')·나무다리('b')는 이 덮어 그리기에서 건너뛰고 타일 그림 그대로 둡니다 (흙길 가장자리는 paintCoastPaths)
  const COAST_X0 = 0;
  const COAST_Y0 = 43 * TILE;         // 남쪽 해변은 43행(688px)부터
  const COAST_LIP = '#fff7e0';        // 잔디–모래 경계 맨 바깥 밝은 모래 립 1px
  const COAST_WET_DARK = '#d8c294';   // 물 바로 바깥 진한 젖은 모래 1px
  const COAST_WET_MID = '#e4d1a4';    // 젖은 모래 띠 안쪽 1px
  const COAST_WET = '#eddcb4';        // 젖은 모래 띠 바탕
  const COAST_FOAM = '#ecf9fd';       // 물가 거품 1px
  const COAST_FOAM2 = C.waterLight;   // 거품 안쪽 옅은 물빛 1px (#b3ecfa)
  const COAST_RIPPLE = '#b4e8f6';     // 잔물결 1px 획
  const COAST_DEEP = C.waterDeep;     // 깊은 물빛 1px 얼룩
  const COAST_WET_W = 5;              // 젖은 모래 띠 두께(px) — 진한 1 + 중간 1 + 옅은 3
  const COAST_GRASS_RIM = '#79b96a';  // 흙길–잔디 경계 풀 립 1px
  const COAST_SAND_RIM = C.sandLight; // 흙길–모래 경계 모래 쪽 밝은 립 1px
  const COAST_DIRT_RIM = C.dirtLight; // 흙길–모래 경계 흙 쪽 밝은 립 1px

  // 곡선 밖으로 드러난 모래 — 기존 모래 타일과 같은 결의 1px 모래 알갱이
  function coastSand(x, y) {
    const r = hash2(x, y, 30);
    if (r > 0.985) return C.sandLight;
    if (r < 0.015) return C.sandDark;
    return C.sand;
  }

  function paintCoastOverlay(g, world, snow) {
    const X0 = COAST_X0, Y0 = COAST_Y0, W = world.width * TILE, H = world.height * TILE - Y0;
    const N = W * H;
    const kinds = new Uint8Array(N);   // 0 흙길·나무다리 / 1 잔디 / 2 모래 / 3 바다
    const flags = new Uint8Array(N);   // 1 거품(모래에 닿은 물) / 2 거품 안쪽 옅은 물빛
    const wet = new Uint8Array(N);     // 젖은 모래 깊이 1..COAST_WET_W
    const lip = new Uint8Array(N);     // 1 잔디에 닿은 모래(맨 바깥 립) / 2 그 안쪽 밝은 모래
    const idx = function (i, j) { return j * W + i; };
    const kAt = function (i, j) { return (i < 0 || j < 0 || i >= W || j >= H) ? 0 : kinds[j * W + i]; };
    const adj = function (arr, i, j, v) {
      return (i > 0 && arr[idx(i - 1, j)] === v) || (i < W - 1 && arr[idx(i + 1, j)] === v) ||
        (j > 0 && arr[idx(i, j - 1)] === v) || (j < H - 1 && arr[idx(i, j + 1)] === v);
    };
    // 열마다 한 번씩만 곡선 높이를 구해 둡니다 (픽셀마다 다시 계산하지 않도록)
    const topAt = new Float32Array(W), seaAt = new Float32Array(W);
    for (let i = 0; i < W; i++) { topAt[i] = coastTopY(X0 + i + 0.5); seaAt[i] = coastSeaY(X0 + i + 0.5); }

    // ① 1px 격자 — 해변 곡선(coastTopY·coastSeaY)으로 잔디·모래·바다를 한 픽셀씩 판정합니다.
    //    곡선과 타일 지형이 어긋나는 잔디·모래 칸은 목표 지형 색으로 곧바로 덮어 그리고,
    //    타일 그림이 곡선과 맞는 잔디·모래 칸은 기존 타일 그림(풀·꽃·조약돌·모래 알갱이)을 그대로 둡니다.
    for (let j = 0; j < H; j++) {
      const y = Y0 + j, ty = y >> 4, yy = y + 0.5;
      for (let i = 0; i < W; i++) {
        const x = X0 + i, tx = x >> 4;
        const ch = tileChar(world, tx, ty);
        const b = ch === '.' ? 1 : ch === ':' ? 2 : ch === '~' ? 3 : 0;
        if (!b) continue;                       // 흙길('#')·나무다리('b')는 그대로
        const k = yy < topAt[i] ? 1 : yy < seaAt[i] ? 2 : 3;
        kinds[idx(i, j)] = k;
        if (k === 1) { if (snow) rect(g, x, y, 1, 1, snowTone(tx, ty)); else if (b !== 1) rect(g, x, y, 1, 1, grassTone(tx, ty)); }
        // ❄️ 눈 덮인 해변: 마른 모래사장도 곡선(coastTopY·coastSeaY) 그대로 흰 눈으로 덮습니다
        else if (k === 2) { if (snow) rect(g, x, y, 1, 1, snowTone(tx, ty)); else if (b !== 2) rect(g, x, y, 1, 1, coastSand(x, y)); }
        // k === 3(바다)은 ②에서 줄 단위로 이어 칠합니다 — 기존 바다 타일 무늬도 새 물빛으로 통일
      }
    }

    // ② 바다 — 불투명한 물빛 바탕과 깊은 물빛 얼룩(부드럽게 굽이치는 1px 곡선)
    //    깊은 물빛 굽이침은 sin(0.075x + A)·B 꼴이라 열별 sin/cos를 미리 구해 두고 각도 덧셈으로 계산합니다
    const sinFx = new Float32Array(W), cosFx = new Float32Array(W);
    for (let i = 0; i < W; i++) { const ang = (X0 + i + 0.5) * 0.075; sinFx[i] = Math.sin(ang); cosFx[i] = Math.cos(ang); }
    for (let j = 0; j < H; j++) {
      const y = Y0 + j, fy = y + 0.5;
      let runStart = -1;
      for (let i = 0; i <= W; i++) {
        if (i < W && kinds[idx(i, j)] === 3) { if (runStart < 0) runStart = i; continue; }
        if (runStart >= 0) { rect(g, X0 + runStart, y, i - runStart, 1, C.water); runStart = -1; }
      }
      const A = Math.sin(fy * 0.055) * 1.7;
      const B = Math.cos(fy * 0.085 - 0.4);
      const sinA = Math.sin(A), cosA = Math.cos(A);
      let dStart = -1;
      for (let i = 0; i <= W; i++) {
        const deep = i < W && kinds[idx(i, j)] === 3 && fy - seaAt[i] > 7 &&
          (sinFx[i] * cosA + cosFx[i] * sinA) * B > 0.10;
        if (deep) { if (dStart < 0) dStart = i; }
        else if (dStart >= 0) { rect(g, X0 + dStart, y, i - dStart, 1, COAST_DEEP); dStart = -1; }
      }
    }

    // ③ 경계 띠 판정 — 거품·옅은 물빛 1px, 젖은 모래 5px, 잔디–모래 립 2px (모두 불투명 1px 색)
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const k = kinds[idx(i, j)];
        if (k === 3) {
          if (kAt(i - 1, j) === 2 || kAt(i + 1, j) === 2 || kAt(i, j - 1) === 2 || kAt(i, j + 1) === 2) flags[idx(i, j)] = 1;
        } else if (k === 2) {
          if (kAt(i - 1, j) === 3 || kAt(i + 1, j) === 3 || kAt(i, j - 1) === 3 || kAt(i, j + 1) === 3) wet[idx(i, j)] = 1;
          if (kAt(i - 1, j) === 1 || kAt(i + 1, j) === 1 || kAt(i, j - 1) === 1 || kAt(i, j + 1) === 1) lip[idx(i, j)] = 1;
        }
      }
    }
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        if (kinds[idx(i, j)] !== 3 || flags[idx(i, j)]) continue;
        if (adj(flags, i, j, 1)) flags[idx(i, j)] = 2;
      }
    }
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        if (kinds[idx(i, j)] !== 2 || lip[idx(i, j)]) continue;
        if (adj(lip, i, j, 1)) lip[idx(i, j)] = 2;
      }
    }
    for (let d = 2; d <= COAST_WET_W; d++) {
      for (let j = 0; j < H; j++) {
        for (let i = 0; i < W; i++) {
          if (kinds[idx(i, j)] !== 2 || wet[idx(i, j)]) continue;
          if (adj(wet, i, j, d - 1)) wet[idx(i, j)] = d;
        }
      }
    }
    for (let j = 0; j < H; j++) {
      const y = Y0 + j;
      for (let i = 0; i < W; i++) {
        const k = kinds[idx(i, j)];
        if (k !== 2 && k !== 3) continue;
        const x = X0 + i;
        if (k === 3) {
          const f = flags[idx(i, j)];
          if (f === 1) rect(g, x, y, 1, 1, COAST_FOAM);
          else if (f === 2) rect(g, x, y, 1, 1, COAST_FOAM2);
          continue;
        }
        const w = wet[idx(i, j)];
        if (w === 1) { rect(g, x, y, 1, 1, snow ? COAST_WW_DARK : COAST_WET_DARK); continue; }
        if (w === 2) { rect(g, x, y, 1, 1, snow ? COAST_WW_MID : COAST_WET_MID); continue; }
        if (w >= 3) { rect(g, x, y, 1, 1, snow ? COAST_WW : COAST_WET); continue; }
        if (snow) {
          // ❄️ 마른 모래 위 소복한 눈 — 1px 곡선 가장자리만 연하늘 그늘/ 모래기 드는 립, 나머지는 눈결 반짝임
          const wetN = (i > 0 && wet[idx(i - 1, j)] === 1) || (i < W - 1 && wet[idx(i + 1, j)] === 1) ||
            (j > 0 && wet[idx(i, j - 1)] === 1) || (j < H - 1 && wet[idx(i, j + 1)] === 1);
          if (wetN) { rect(g, x, y, 1, 1, '#cfdeec'); continue; }
          if (lip[idx(i, j)] === 1) { rect(g, x, y, 1, 1, '#e2ecf6'); continue; }
          const r = hash2(x, y, 351);
          if (r > 0.988) rect(g, x, y, 1, 1, SNOW_HI);
          else if (r < 0.012) rect(g, x, y, 1, 1, SNOW_SHADE);
          else if (hash2(x >> 1, y >> 2, 352) > 0.86) rect(g, x, y, 1, 1, '#eef4fc');
          continue;
        }
        const l = lip[idx(i, j)];
        if (l === 1) rect(g, x, y, 1, 1, COAST_LIP);
        else if (l === 2) rect(g, x, y, 1, 1, C.sandLight);
      }
    }

    // ④ 잔디–모래 경계 바깥 풀밭 — 드문드문 깔끔한 기존 grassBlades 1px 풀잎 (디더 흩뿌리기 없음)
    //    (눈이 덮인 겨울에는 풀잎 대신 아래 ④b에서 눈결 그늘·반짝임을 얹습니다)
    if (!snow) {
      for (let j = 0; j < H; j++) {
        const y = Y0 + j;
        for (let i = 0; i < W; i++) {
          if (kinds[idx(i, j)] !== 1) continue;
          // 바로 아래가 모래인 풀밭 가장자리만
          if (kAt(i, j + 1) !== 2) continue;
          const x = X0 + i;
          if (hash2(x, y, 61) <= 0.94) continue;
          const tall = hash2(x, y, 64) > 0.70;
          // grassBlades(g, x, y - 2, tall)가 칠하는 1px 칸이 모두 잔디 안쪽일 때만
          const cells = [[0, -2], [0, -1], [2, -3], [2, -2], [2, -1], [1, -2]];
          if (tall) cells.push([0, 0], [2, 0], [4, -1], [4, 0]);
          let clear = true;
          for (let c = 0; c < cells.length; c++) {
            if (kAt(i + cells[c][0], j + cells[c][1]) !== 1) { clear = false; break; }
          }
          if (!clear) continue;
          grassBlades(g, x, y - 2, tall);
        }
      }
    } else {
      // ④b 눈밭 — 잔디 혀 위 눈에도 은은한 눈결 그늘과 1px 반짝임 (잔디(snow) 픽셀에만)
      for (let ty = Y0 >> 4; ty < world.height; ty++) {
        for (let tx = 0; tx < world.width; tx++) {
          const x0 = tx * TILE, y0 = ty * TILE;
          for (let q = 0; q < 2; q++) {
            const sx = x0 + 1 + Math.floor(hash2(tx, ty, 40 + q) * 11);
            const sy = y0 + 2 + Math.floor(hash2(tx, ty, 44 + q) * 11);
            const sw = 2 + q;
            let ok = sy >= Y0;
            for (let c = 0; c < sw && ok; c++) {
              const i = sx + c - X0, j = sy - Y0;
              if (j < 0 || j >= H || i < 0 || i >= W || kinds[idx(i, j)] !== 1) ok = false;
            }
            if (ok) rect(g, sx, sy, sw, 1, q === 0 ? SNOW_SHADE : '#eef4fd');
          }
          const px = x0 + 2 + Math.floor(hash2(tx, ty, 51) * 12);
          const py = y0 + 2 + Math.floor(hash2(tx, ty, 52) * 12);
          const pi = px - X0, pj = py - Y0;
          if (pj >= 0 && pi >= 0 && pi < W && pj < H && kinds[idx(pi, pj)] === 1) {
            rect(g, px, py, 1, 1, hash2(tx, ty, 53) > 0.5 ? SNOW_HI : SNOW_LAV);
          }
        }
      }
    }

    // ⑤ 잔물결 — 4~6px 너비 1px 획 두 줄 (거품·옅은 물빛 띠를 넘지 않는 물 안쪽에만)
    for (let ty = Y0 >> 4; ty < world.height; ty++) {
      for (let tx = 0; tx < world.width; tx++) {
        const x = tx * TILE, y = ty * TILE;
        for (let q = 0; q < 2; q++) {
          const wx = x + 2 + Math.floor(hash2(tx, ty, 20 + q) * 8);
          const wy = y + 3 + Math.floor(hash2(tx, ty, 10 + q) * 11);
          const ww = 4 + q * 2;
          let ok = true;
          for (let c = 0; c < ww && ok; c++) {
            const i = wx + c - X0, j = wy - Y0;
            if (j < 0 || j >= H || kinds[idx(i, j)] !== 3 || flags[idx(i, j)]) ok = false;
          }
          if (ok) rect(g, wx, wy, ww, 1, COAST_RIPPLE);
        }
      }
    }

    // ⑥ 남쪽 해변의 흙길(#) — 모서리를 둥글게 굴리고 모래·잔디와 맞닿는 가장자리를 1px 립으로 정리
    paintCoastPaths(g, world, snow);
  }

  /* ---- 남쪽 해변 흙길 — 모서리를 둥글게 굴리고 모래·잔디와 맞닿는 가장자리를 불투명 1px 립으로 ---- */
  // 44행 가로 흙길(30~48열)과 부두로 내려오는 세로 흙길(32~33열, 44~47행)이 모래·잔디와 맞닿는 자리.
  // 2026-12-21p: 흙 부스러기·모래를 4~6px 흩뿌리던 디더와 반투명 풀 언저리를 걷어 내고,
  //  · 모서리는 원호로 둥글게 깎아 바탕(모래·잔디)을 그대로 드러냄
  //  · 흙→모래 가장자리: 흙 쪽 1px 밝은 흙 립(C.dirtLight) + 모래 쪽 1px 밝은 모래 립(C.sandLight)
  //  · 흙→잔디 가장자리: 흙 쪽 1px 풀 립(#79b96a) + 잔디 쪽 드문드문 깔끔한 grassBlades 1px
  function coastNatural(world, tx, ty) {
    const ch = tileChar(world, tx, ty);
    return ch === ':' || ch === '.';
  }

  function paintCoastPaths(g, world, snow) {
    const isPath = (tx, ty) => tileChar(world, tx, ty) === '#';
    const CX0 = 28 * TILE, CX1 = 51 * TILE, CY0 = 44 * TILE, CY1 = 48 * TILE;
    const CW = CX1 - CX0, CH = CY1 - CY0;
    const cut = new Uint8Array(CW * CH);       // 1 = 모서리를 깎아낸 흙길 칸(바탕이 드러난 자리)
    const cidx = (i, j) => j * CW + i;

    // ① 모서리 둥글기 — 모서리마다 5~7px로 조금씩 다르게. 양옆 타일이 모두 모래·잔디일 때만 깎습니다(부두 쪽은 그대로)
    for (let ty = 44; ty <= 47; ty++) {
      for (let tx = 28; tx <= 50; tx++) {
        if (!isPath(tx, ty)) continue;
        const pL = isPath(tx - 1, ty), pR = isPath(tx + 1, ty), pU = isPath(tx, ty - 1), pD = isPath(tx, ty + 1);
        const rTL = (!pL && !pU && coastNatural(world, tx - 1, ty) && coastNatural(world, tx, ty - 1)) ? 5 + 2 * hash2(tx, ty, 201) : 0;
        const rTR = (!pR && !pU && coastNatural(world, tx + 1, ty) && coastNatural(world, tx, ty - 1)) ? 5 + 2 * hash2(tx, ty, 202) : 0;
        const rBL = (!pL && !pD && coastNatural(world, tx - 1, ty) && coastNatural(world, tx, ty + 1)) ? 5 + 2 * hash2(tx, ty, 203) : 0;
        const rBR = (!pR && !pD && coastNatural(world, tx + 1, ty) && coastNatural(world, tx, ty + 1)) ? 5 + 2 * hash2(tx, ty, 204) : 0;
        if (!rTL && !rTR && !rBL && !rBR) continue;
        for (let ly = 0; ly < TILE; ly++) {
          for (let lx = 0; lx < TILE; lx++) {
            const dL = pL ? 99 : lx + 0.5, dR = pR ? 99 : TILE - 0.5 - lx;
            const dT = pU ? 99 : ly + 0.5, dB = pD ? 99 : TILE - 0.5 - ly;
            let isCut = false;
            // 볼록한 모서리 — 모서리 기준 (r,r) 원 바깥을 깎아내고 바탕을 드러냄
            if (rTL && dL < rTL && dT < rTL && Math.hypot(rTL - dL, rTL - dT) > rTL) isCut = true;
            if (rTR && dR < rTR && dT < rTR && Math.hypot(rTR - dR, rTR - dT) > rTR) isCut = true;
            if (rBL && dL < rBL && dB < rBL && Math.hypot(rBL - dL, rBL - dB) > rBL) isCut = true;
            if (rBR && dR < rBR && dB < rBR && Math.hypot(rBR - dR, rBR - dB) > rBR) isCut = true;
            if (!isCut) continue;
            const x = tx * TILE + lx, y = ty * TILE + ly;
            cut[cidx(x - CX0, y - CY0)] = 1;
            rect(g, x, y, 1, 1, y + 0.5 >= coastTopY(x + 0.5) ? (snow ? snowTone(tx, ty) : coastSand(x, y)) : (snow ? snowTone(tx, ty) : grassTone(tx, ty)));
          }
        }
      }
    }

    // 실제 흙길 픽셀인지 (깎인 모서리 칸은 바탕으로 봅니다)
    const isPathPix = function (x, y) {
      const i = x - CX0, j = y - CY0;
      if (i >= 0 && j >= 0 && i < CW && j < CH && cut[cidx(i, j)]) return false;
      return tileChar(world, x >> 4, y >> 4) === '#';
    };

    // ② 흙길 가장자리 — 모래·잔디에 4방으로 닿은 흙길 픽셀은 불투명 1px 립
    for (let ty = 44; ty <= 47; ty++) {
      for (let tx = 28; tx <= 50; tx++) {
        if (!isPath(tx, ty)) continue;
        for (let ly = 0; ly < TILE; ly++) {
          for (let lx = 0; lx < TILE; lx++) {
            const x = tx * TILE + lx, y = ty * TILE + ly;
            const ci = x - CX0, cj = y - CY0;
            if (cut[cidx(ci, cj)]) continue;
            const edge = function (nx, ny) {
              const i = nx - CX0, j = ny - CY0;
              if (i >= 0 && j >= 0 && i < CW && j < CH && cut[cidx(i, j)]) {
                return ny + 0.5 >= coastTopY(nx + 0.5) ? 2 : 1;
              }
              const ch = tileChar(world, nx >> 4, ny >> 4);
              if (ch === '#') return 0;
              if (ch === '.' || ch === ':') return ny + 0.5 >= coastTopY(nx + 0.5) ? 2 : 1;
              return -1;
            };
            const kL = edge(x - 1, y), kR = edge(x + 1, y), kU = edge(x, y - 1), kD = edge(x, y + 1);
            if (kL === 2 || kR === 2 || kU === 2 || kD === 2) rect(g, x, y, 1, 1, COAST_DIRT_RIM);
            else if (kL === 1 || kR === 1 || kU === 1 || kD === 1) rect(g, x, y, 1, 1, snow ? SNOW_RIM_BLUE : COAST_GRASS_RIM);
          }
        }
      }
    }

    // ③ 바탕 쪽 — 흙길에 4방으로 닿은 모래 픽셀은 1px 밝은 모래 립, 잔디 픽셀은 드문드문 깔끔한 풀잎
    for (let ty = 43; ty <= 48; ty++) {
      for (let tx = 27; tx <= 51; tx++) {
        const ch = tileChar(world, tx, ty);
        const naturalTile = ch === '.' || ch === ':';
        for (let ly = 0; ly < TILE; ly++) {
          for (let lx = 0; lx < TILE; lx++) {
            const x = tx * TILE + lx, y = ty * TILE + ly;
            const ci = x - CX0, cj = y - CY0;
            const isCut = (ci >= 0 && cj >= 0 && ci < CW && cj < CH) && cut[cidx(ci, cj)] === 1;
            if (!naturalTile && !isCut) continue;
            if (!isPathPix(x - 1, y) && !isPathPix(x + 1, y) && !isPathPix(x, y - 1) && !isPathPix(x, y + 1)) continue;
            const sand = y + 0.5 >= coastTopY(x + 0.5);
            if (sand) { rect(g, x, y, 1, 1, snow ? '#f2f8fe' : COAST_SAND_RIM); continue; }
            if (snow) continue;   // 겨울에는 풀잎 대신 눈 위에 흙길 그늘 립만 남깁니다
            // 잔디 쪽 풀잎 — 흙길 바로 바깥 풀밭에만, 위쪽 5×4칸이 모두 잔디일 때만
            if (hash2(x, y, 141) <= 0.88) continue;
            const tall = hash2(x, y, 144) > 0.65;
            let clear = true;
            for (let c = 0; c < (tall ? 5 : 3) && clear; c++) {
              for (let r = -3; r <= 0; r++) {
                const gx = x + c, gy = y + r;
                if (tileChar(world, gx >> 4, gy >> 4) !== '.') { clear = false; break; }
                if (gy + 0.5 < coastTopY(gx + 0.5)) { clear = false; break; }
                if (isPathPix(gx, gy)) { clear = false; break; }
              }
            }
            if (clear) grassBlades(g, x, y - 2, tall);
          }
        }
      }
    }
  }

  /* ---- 🪨 동굴 물웅덩이 — 1px 또렷한 곡선 웅덩이 + 바위·이끼·돌무더기 포인트 ---- */
  // 동굴 바닥 타일을 그린 뒤 paintCaveDetails 전에 덮어 그립니다. 폭포 아래 큰 웅덩이(타일 13~27열 · 6~15행)와
  // 통로 위 작은 웅덩이 두 곳(6~9열 28~29행, 26~29열 34~35행)을, 초타원 곡선(cavePoolQ)을 1px 곡선으로 그립니다.
  // 곡선은 원래 웅덩이 타일 영역에서 최대 1타일(10px 안팎)만 벗어납니다.
  // 2026-12-21o: 21n의 2×2 도트 블록·반투명 번짐을 걷어 내고, 물가 띠·물빛 얼룩을 불투명한 1px 색 경계로 정리합니다.
  // 물가 안팎의 이끼 낀 동굴 바위·발광/초록 이끼·발광 물가 이끼·조약돌 무더기는 작고 또렷한 1px 픽셀 데코로 얹습니다
  // (모두 평평한 바닥 데코라 충돌·통행에 영향 없음).
  const CAVE_POOLS = [
    // 🪨 2026-12-29(?v=20261229j) 도사님 큰 연못 — 앞쪽(아래)이 한쪽만 볼록 튀어나오던 비대칭 굴곡을 걷어내고
    //    도사님 바위 중심 X축(320px) 기준 좌우 완전 대칭인 부드러운 곡선으로 다듬었습니다.
    //    (홀수항 sin(3θ)·짝수항 cos(2θ)·cos(4θ)만 써서 k(π−θ)=k(θ) · 물길이는 '~' 타일 안에 꼭 맞게 rx 107)
    // 🪨 2026-12-29(?v=20261229m) 아래쪽 중앙이 살짝 처져 뾰족해 보이던 부분을 위로 당겨 완만한 둥근 호로 —
    //    n 2.5 → 2.2(둥근 타원형에 가깝게) · cy 176 → 174 · ry 80 → 76 · 좌우 폭(rx 107)·좌우 대칭은 그대로입니다.
    //    (아래 끝 256.2 → 250.2px 로 6px 올라가고 좌우 어깨는 7~9px 올라가 한결 둥근 호 · 윗선은 99.4 → 101.2px 로 1.8px 내려앉아 물 타일 안에 그대로 머뭅니다)
    { cx: 320, cy: 174, rx: 107, ry: 76, n: 2.2, harm: [[2, 0.030, Math.PI / 2], [3, -0.022, 0], [4, 0.010, Math.PI / 2]] },
    { cx: 122, cy: 464, rx: 28, ry: 16, n: 2.5, harm: [[2, 0.060, 0.4], [3, 0.040, 2.0]] },
    { cx: 442, cy: 560, rx: 28, ry: 16, n: 2.5, harm: [[2, 0.060, 1.7], [3, 0.040, -0.6]] }
  ];
  const CAVE_WATER = '#244a60';
  const CAVE_FLOOR = '#3f3f4b';
  // 물가 경계 색 — 반투명 번짐 없이 불투명한 색만 씁니다
  const CAVE_FOAM = '#9fd0e4';      // 물가 1px 밝은 물빛 띠
  const CAVE_FOAM2 = '#35637c';     // 거품 안쪽 1px 옅은 물빛
  const CAVE_DEEP = '#1f4256';      // 깊은 물빛 얼룩
  const CAVE_LIGHT = '#335a6e';     // 옅은 물빛 얼룩
  const CAVE_RIM = '#181c28';       // 물 바로 바깥 어두운 젖은 바닥 1px
  const CAVE_RIPPLE = '#5b93ad';    // 잔물결 1px 획
  const CAVE_SPARK = '#7fb8d0';     // 작은 반짝임 1px

  // 동굴 웅덩이 곡선까지의 정규화 거리 — 초타원(|dx|^n+|dy|^n)^(1/n)을 각도 굴곡 k(θ)로 나눈 값 (1보다 작으면 안쪽)
  function cavePoolQ(P, px, py) {
    const dx = (px + 0.5 - P.cx) / P.rx, dy = (py + 0.5 - P.cy) / P.ry;
    const q = Math.pow(Math.pow(Math.abs(dx), P.n) + Math.pow(Math.abs(dy), P.n), 1 / P.n);
    if (q < 1e-4) return 0;
    const th = Math.atan2(dy, dx);
    let k = 1;
    for (let i = 0; i < P.harm.length; i++) k += P.harm[i][1] * Math.sin(P.harm[i][0] * th + P.harm[i][2]);
    return q / k;
  }

  // 1px 동굴 바위 — 물가의 둥근 테두리를 끊는 평평한 바닥 데코 (충돌 없음)
  // 0 빈칸 · 1 바위 몸통 · 2 밝은 윗면 · 3 아래 그늘 · 4 반짝이는 윗모서리
  const CAVE_ROCK_MASKS = [
    [ // 작은 돌 10×6
      '...1111...',
      '..122221..',
      '.12222221.',
      '1222222211',
      '1221111133',
      '.11133330.'
    ],
    [ // 중간 바위 14×8
      '....1111......',
      '...122221.....',
      '..12222221....',
      '.1222222221...',
      '122222221113..',
      '1222111111133.',
      '11111111113330',
      '.011133333300.'
    ],
    [ // 큰 바위 18×10
      '......11111.......',
      '....112222211.....',
      '...12222222211....',
      '..1222222222221...',
      '.122222222222211..',
      '1222222111111113..',
      '12221111111111133.',
      '111111111111113330',
      '011111111111333300',
      '.0011113333333000.'
    ],
    [ // 바위 덩어리 22×12
      '........111111........',
      '.....111122222211.....',
      '....12222222222221....',
      '...1222222222222221...',
      '..122222222222222221..',
      '.12222222222222222211.',
      '122222222111111111113.',
      '1222211111111111111133',
      '1111111111111111111333',
      '0111111111111113333300',
      '.00111111113333333000.',
      '...0000113333330000...'
    ]
  ];
  function caveFloorRock(g, x, y, variant, moss) {
    const rows = CAVE_ROCK_MASKS[variant] || CAVE_ROCK_MASKS[0];
    const w = rows[0].length, h = rows.length;
    const x0 = Math.round(x - w / 2), y0 = Math.round(y - h);
    rect(g, x0 + 2, y0 + h, w - 4, 1, '#22222e');                   // 바닥에 드리운 1px 그늘 (불투명)
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        const ch = rows[r][c];
        if (ch === '0') continue;
        rect(g, x0 + c, y0 + r, 1, 1, ch === '4' ? '#8a89a2' : ch === '2' ? '#6b6a80' : ch === '3' ? '#262633' : '#4b4a5a');
      }
    }
    // 이끼 낀 돌 — 바위 윗면 왼쪽에 초록(또는 발광 청록) 이끼가 1px 점으로 자리 잡음
    if (moss) {
      const pal = moss === 2 ? ['#155058', '#2b9096', '#63dcd2', '#d6fff8'] : ['#1f3d30', '#356a45', '#5c9d5e', '#8fcc80'];
      const mx = x0 + Math.floor(w * 0.28), my = y0 + 1;
      rect(g, mx, my, 2, 1, pal[1]);
      rect(g, mx + 1, my, 1, 1, pal[2]);
      rect(g, mx + 2, my + 1, 2, 1, pal[0]);
      rect(g, mx + 3, my + 1, 1, 1, pal[1]);
      if (moss === 2) rect(g, mx + 2, my, 1, 1, pal[3]);
      else if (w >= 14) rect(g, mx + 4, my, 1, 1, pal[2]);
    }
  }

  // 1px 이끼 덩어리 자리 — 물가·바닥에 자리 잡은 초록 이끼(glow=false) 또는 발광 청록 이끼(glow=true)
  // 0 빈칸 · 1 짙은 밑색 · 2 중간색 · 3 밝은 잎 · 4 반짝임
  const CAVE_MOSS_MASKS = [
    [ // 작은 이끼 14×6
      '....2222......',
      '..22333322....',
      '.1233223322...',
      '12232222232221',
      '.111222221111.',
      '..1111111111..'
    ],
    [ // 큰 이끼 20×8
      '......222222........',
      '....2233333322......',
      '..22333222333222....',
      '.1233222222233321...',
      '123322220222223321..',
      '1222222222222222211.',
      '.11122222222211111..',
      '..111111111111111...'
    ]
  ];
  function caveMossPatch(g, x, y, glow, seed, big, P) {
    const pal = glow ? ['#155058', '#2b9096', '#63dcd2', '#d6fff8'] : ['#1f3d30', '#356a45', '#5c9d5e', '#8fcc80'];
    const rows = CAVE_MOSS_MASKS[big ? 1 : 0];
    const w = rows[0].length, h = rows.length;
    const x0 = Math.round(x - w / 2), y0 = Math.round(y - h / 2);
    const dry = function (px, py) { return !P || cavePoolQ(P, px, py) > 1; };   // 물 밖 바닥에만 (물가 선에서 깔끔하게 잘림)
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        const ch = rows[r][c];
        if (ch === '0') continue;
        if (!dry(x0 + c, y0 + r)) continue;
        rect(g, x0 + c, y0 + r, 1, 1, pal[ch - 1] || pal[0]);
      }
    }
    // 반짝이는 1px 점 — 발광 이끼는 밝은 민트, 평소 이끼도 밝은 잎 하나
    const sp = glow ? pal[3] : pal[2];
    const sx = x0 + (seed % 2 ? 4 : w - 6), sy = y0 + 1;
    if (dry(sx, sy)) rect(g, sx, sy, 1, 1, sp);
    const tx = x0 + (seed % 2 ? w - 5 : 5), ty = y0 + h - 2;
    if (dry(tx, ty)) rect(g, tx, ty, 1, 1, glow ? pal[2] : pal[1]);
  }

  // 물가 발광 이끼 — 물 안쪽 가장자리를 따라 1px 점이 물결처럼 드문드문 번지는 발광 청록 이끼
  function caveEdgeAlgae(g, x, y, len, seed, P) {
    const n = len * 2;
    const wet = function (px, py) { return !P || cavePoolQ(P, px, py) <= 1; };   // 물 안쪽 가장자리에만
    for (let i = 0; i < n; i++) {
      const r = hash2(seed, i, 381);
      if (r < 0.30) continue;
      const px = x + i;
      const py = y - (r > 0.80 ? 2 : r > 0.58 ? 1 : 0);
      if (wet(px, py)) rect(g, px, py, 1, 1, r > 0.86 ? '#d6fff8' : r > 0.62 ? '#3fc4bc' : '#1f7a80');
      if (r > 0.70 && wet(px + 1, py + 1)) rect(g, px + 1, py + 1, 1, 1, '#1f7a80');
      if (r > 0.90 && wet(px + 2, py)) rect(g, px + 2, py, 1, 1, '#63dcd2');
    }
  }

  // 1px 동굴 조약돌 (3~4px 너비) — P를 주면 물 밖 바닥에만 그립니다
  function cavePebble(g, x, y, s, P) {
    const w = 3 + (s || 0);
    const ok = function (px, py) { return !P || cavePoolQ(P, px, py) > 1; };
    if (ok(x + 1, y + 2)) rect(g, x + 1, y + 2, w - 1, 1, '#22222e');     // 1px 그늘 (불투명)
    for (let c = 0; c < w; c++) {
      if (ok(x + c, y)) rect(g, x + c, y, 1, 1, c < w - 1 ? '#6b6a80' : '#4b4a5a');
      if (ok(x + c, y + 1)) rect(g, x + c, y + 1, 1, 1, c >= 1 ? '#35344a' : '#4b4a5a');
    }
  }

  // 작은 돌무더기 — 1px 조약돌 몇 개가 흩어진 자리
  function cavePebblePile(g, x, y, seed, big, P) {
    const spots = big ? [[-12, 0], [-8, -1], [-4, 1], [0, -1], [4, 0], [8, -1], [10, 1], [-2, 2], [6, 2]]
      : [[-6, 0], [-2, -1], [2, 0], [6, -1], [0, 2], [-4, 1]];
    for (let i = 0; i < spots.length; i++) {
      if (i > 0 && hash2(seed, i, 371) < 0.22) continue;
      cavePebble(g, x + spots[i][0], y + spots[i][1], hash2(seed, i, 372) > 0.70 ? 1 : 0, P);
    }
  }

  // 웅덩이마다 물가 안팎에 손수 놓은 바위·이끼·돌무더기 (가운데 좌표) — 둥근 테두리를 자연스럽게 끊어 줌
  //  'rock'  [x, y(밑동), 크기 0~3, 이끼 0/1(초록)/2(발광)]
  //  'moss'  [x, y, 0, 큰 자리 0/1] · 'glow' [x, y, 0, 큰 자리 0/1]
  //  'algae' [x(왼쪽), y(물가 윗선), 길이(1px 점 개수의 절반)]  — 물 안쪽 가장자리 발광 이끼
  //  'pile'  [x, y, 0, 큰 무더기 0/1]
  const CAVE_POOL_DECOR = [
    // 0 — 폭포 아래 큰 웅덩이: 2026-12-29(?v=20261229l) ?v=20261229i 원래의 동글동글한 바위·이끼·조약돌 데코를 그대로 되살리고,
    //     좌우 대칭 연못 곡선(?v=20261229j)에 맞춰 물가에서의 간격(q)은 그대로 둔 채 물가 선을 따라 옮겼습니다.
    //     2026-12-29(?v=20261229m) 아래 곡선을 완만하게 다듬으면서, 바위·이끼·조약돌도 물가와의 간격(q)을
    //     그대로 유지한 채 새 곡선을 따라 다시 옮겼습니다 (아래쪽 돌·이끼·무더기 5~7px 위로 · 윗선은 1~3px 안쪽으로).
    [
      ['rock', 428, 182, 2, 1], ['pile', 427, 202, 0, 1], ['moss', 411, 220, 0, 1], ['rock', 376, 242, 3, 2],
      ['pile', 354, 249, 1, 0], ['moss', 305, 253, 0, 0], ['rock', 277, 246, 2, 1], ['pile', 254, 238, 2, 0],
      ['glow', 244, 232, 0, 0], ['rock', 225, 218, 3, 1], ['pile', 211, 199, 3, 1], ['rock', 209, 170, 1, 2],
      ['moss', 208, 147, 0, 1], ['rock', 223, 134, 2, 1], ['glow', 244, 111, 0, 1], ['rock', 276, 106, 1, 1],
      ['rock', 304, 105, 1, 2], ['rock', 336, 106, 1, 1], ['rock', 370, 108, 1, 2], ['rock', 390, 114, 3, 1],
      ['pile', 416, 126, 4, 1], ['glow', 431, 147, 0, 0], ['rock', 349, 247, 0, 1], ['rock', 245, 228, 0, 0]
    ],
    [ // 1 — 왼쪽 통로 작은 웅덩이
      ['rock', 150, 469, 1, 1], ['moss', 122, 447, 0, 0], ['pile', 98, 474, 1, 0], ['glow', 134, 480, 0, 0]
    ],
    [ // 2 — 오른쪽 통로 작은 웅덩이
      ['rock', 412, 558, 1, 1], ['moss', 442, 543, 0, 0], ['pile', 470, 569, 2, 0], ['glow', 428, 575, 0, 0]
    ]
  ];

  function paintCavePools(g, world) {
    if (world.id !== 'cave') return;
    CAVE_POOLS.forEach(function (P, pi) {
      // 웅덩이에 걸친 '~' 타일을 빠짐없이 덮도록 굴곡까지 넉넉히 잡습니다
      const bx0 = Math.floor((P.cx - P.rx * 1.22) / 16) * 16, bx1 = Math.ceil((P.cx + P.rx * 1.22) / 16) * 16;
      const by0 = Math.floor((P.cy - P.ry * 1.22) / 16) * 16, by1 = Math.ceil((P.cy + P.ry * 1.22) / 16) * 16;
      const W = bx1 - bx0, H = by1 - by0;
      const inside = new Uint8Array(W * H);
      const qs = new Float32Array(W * H);
      const idx = function (i, j) { return j * W + i; };
      const at = function (i, j) { return (i < 0 || j < 0 || i >= W || j >= H) ? 0 : inside[j * W + i]; };

      // ① 1px 격자 — 물(안쪽)과 동굴 돌바닥(곡선 밖으로 튀어나온 '~' 타일 조각)
      for (let j = 0; j < H; j++) {
        const y = by0 + j, ty = y >> 4;
        for (let i = 0; i < W; i++) {
          const x = bx0 + i, tx = x >> 4;
          const q = cavePoolQ(P, x, y);
          qs[idx(i, j)] = q;
          if (q <= 1) {
            inside[idx(i, j)] = 1;
            rect(g, x, y, 1, 1, CAVE_WATER);
          } else if (tileChar(world, tx, ty) === '~') {
            rect(g, x, y, 1, 1, shade(CAVE_FLOOR, (hash2(tx, ty, 101) - 0.5) * 0.10));
          }
        }
      }

      // ② 물가 가장자리 판정 — 물가 첫 칸(edge)과 그 안쪽 한 칸(edge2)
      const edge = new Uint8Array(W * H);
      const edge2 = new Uint8Array(W * H);
      for (let j = 0; j < H; j++) {
        for (let i = 0; i < W; i++) {
          if (inside[idx(i, j)] && (!at(i - 1, j) || !at(i + 1, j) || !at(i, j - 1) || !at(i, j + 1))) edge[idx(i, j)] = 1;
        }
      }
      for (let j = 0; j < H; j++) {
        for (let i = 0; i < W; i++) {
          if (!inside[idx(i, j)] || edge[idx(i, j)]) continue;
          if ((i > 0 && edge[idx(i - 1, j)]) || (i < W - 1 && edge[idx(i + 1, j)]) ||
            (j > 0 && edge[idx(i, j - 1)]) || (j < H - 1 && edge[idx(i, j + 1)])) edge2[idx(i, j)] = 1;
        }
      }

      // ③ 물가 띠 · 물빛 얼룩 — 불투명한 1px 색 경계 (밝은 물가 1px → 옅은 물빛 1px → 짙은/옅은 물빛 얼룩)
      for (let j = 0; j < H; j++) {
        const y = by0 + j;
        for (let i = 0; i < W; i++) {
          const x = bx0 + i;
          if (inside[idx(i, j)]) {
            if (edge[idx(i, j)]) { rect(g, x, y, 1, 1, CAVE_FOAM); continue; }
            if (edge2[idx(i, j)]) { rect(g, x, y, 1, 1, CAVE_FOAM2); continue; }
            const q = qs[idx(i, j)];
            if (q < 0.90) {
              const co = Math.sin(x * 0.042 + Math.sin(y * 0.058) * 1.5) * Math.cos(y * 0.072 - 0.7);
              if (q < 0.86 && co > 0.26) rect(g, x, y, 1, 1, CAVE_DEEP);
              else if (q < 0.86 && co < -0.52) rect(g, x, y, 1, 1, CAVE_LIGHT);
            }
          } else if (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1)) {
            rect(g, x, y, 1, 1, CAVE_RIM);   // 물 바로 바깥 어두운 젖은 바닥 1px
          }
        }
      }

      // ④ 잔물결 · 작은 반짝임 — 웅덩이 안쪽에만, 1px 획으로 드문드문
      for (let ty = by0 >> 4; ty <= (by1 - 1) >> 4; ty++) {
        for (let tx = bx0 >> 4; tx <= (bx1 - 1) >> 4; tx++) {
          const x = tx * TILE, y = ty * TILE;
          const wx = x + 2 + Math.floor(hash2(tx, ty, 95) * 7);
          const wy = y + 4 + Math.floor(hash2(tx, ty, 96) * 8);
          const ww = 4 + (hash2(tx, ty, 99) > 0.5 ? 2 : 0);
          if (cavePoolQ(P, wx, wy) < 0.84 && cavePoolQ(P, wx + ww, wy) < 0.86 && cavePoolQ(P, wx + ww / 2, wy) < 0.82) {
            rect(g, wx, wy, ww, 1, CAVE_RIPPLE);
          }
          const sx = x + 3 + Math.floor(hash2(tx, ty, 97) * 9);
          const sy = y + 3 + Math.floor(hash2(tx, ty, 98) * 10);
          if (hash2(tx, ty, 93) > 0.72 && cavePoolQ(P, sx, sy) < 0.80) rect(g, sx, sy, 1, 1, CAVE_SPARK);
        }
      }

      // ⑤ 물가 안팎의 바위 · 이끼 · 돌무더기 — 둥근 테두리를 끊는 평평한 바닥 데코 (1px)
      (CAVE_POOL_DECOR[pi] || []).forEach(function (d) {
        const kind = d[0];
        if (kind === 'rock') caveFloorRock(g, d[1], d[2], d[3], d[4]);
        else if (kind === 'moss') caveMossPatch(g, d[1], d[2], false, d[3] + pi * 7 + d[1], d[4], P);
        else if (kind === 'glow') caveMossPatch(g, d[1], d[2], true, d[3] + pi * 7 + d[1], d[4], P);
        else if (kind === 'algae') caveEdgeAlgae(g, d[1], d[2], d[3], d[1] + pi * 11, P);
        else if (kind === 'pile') cavePebblePile(g, d[1], d[2], d[3] + pi * 5 + d[1], d[4], P);
      });
    });
  }

  function paintTile(g, tx, ty, world) {
    const ch = tileChar(world, tx, ty);
    const x = tx * TILE, y = ty * TILE;
    const n = hash2(tx, ty, 1);
    const at = (dx, dy) => tileChar(world, tx + dx, ty + dy);

    if (ch === '~') {
      // 바다(남쪽 ty≥44)는 연못보다 넓고 고요해서 깊이 얼룩을 훨씬 드물게, 수련잎은 띄우지 않습니다
      const sea = ty >= 44;
      rect(g, x, y, TILE, TILE, waterTone(tx, ty));
      // 물빛 결 — 타일 안에서 은은하게 다른 물색이 흐릅니다
      if (n > 0.62) rect(g, x + 2, y + 4 + Math.floor(hash2(tx, ty, 31) * 7), 9, 2, 'rgba(168,230,248,.16)');
      if (n < 0.26) rect(g, x + 5, y + 2, 7, 3, 'rgba(110,190,218,.16)');
      // 잔물결
      for (let i = 0; i < 2; i++) {
        const wy = y + 3 + Math.floor(hash2(tx, ty, 10 + i) * 11);
        const wx = x + 2 + Math.floor(hash2(tx, ty, 20 + i) * 8);
        rect(g, wx, wy, 4 + (i ? 2 : 0), 1, 'rgba(214,246,255,.55)');
      }
      if (n > 0.9) ellipse(g, x + 8, y + 9, 2.6, 1.2, 'rgba(255,255,255,.22)');
      // 물가 — 연못은 물이 아닌 칸과 닿는 네 면에 거품 띠 + 젖은 그늘 (바다는 아래 파형 경계가 그립니다)
      if (!sea) {
        if (at(0, -1) !== '~' && at(0, -1) !== 'b') {
          rect(g, x, y, TILE, 1, 'rgba(226,250,255,.85)');
          rect(g, x, y + 1, TILE, 1, 'rgba(226,250,255,.28)');
          if (n > 0.35) pebble(g, x + 2 + Math.floor(hash2(tx, ty, 33) * 9), y + 1, 0);
        }
        if (at(0, 1) !== '~' && at(0, 1) !== 'b') {
          rect(g, x, y + TILE - 2, TILE, 1, 'rgba(96,176,200,.22)');
          rect(g, x, y + TILE - 1, TILE, 1, 'rgba(226,250,255,.42)');
          if (n > 0.62) waterPlant(g, x + 2 + Math.floor(hash2(tx, ty, 35) * 8), y + TILE);
        }
        if (at(-1, 0) !== '~' && at(-1, 0) !== 'b') {
          rect(g, x, y, 1, TILE, 'rgba(226,250,255,.42)');
          rect(g, x + 1, y, 1, TILE, 'rgba(226,250,255,.14)');
          if (n > 0.7) pebble(g, x + 1, y + 4 + Math.floor(hash2(tx, ty, 36) * 7), 1);
        }
        if (at(1, 0) !== '~' && at(1, 0) !== 'b') {
          rect(g, x + TILE - 2, y, 1, TILE, 'rgba(96,176,200,.18)');
          rect(g, x + TILE - 1, y, 1, TILE, 'rgba(226,250,255,.34)');
        }
      }
      // 수련잎 — 사방이 대부분 물인 칸에만, 나무다리에서는 비켜서 (바다에는 없음)
      const wet = (at(0, -1) === '~' ? 1 : 0) + (at(0, 1) === '~' ? 1 : 0) +
        (at(-1, 0) === '~' ? 1 : 0) + (at(1, 0) === '~' ? 1 : 0);
      if (!sea && wet >= 3 && n > 0.84) lilyPad(g, x + 5 + Math.floor(hash2(tx, ty, 37) * 6), y + 6 + Math.floor(hash2(tx, ty, 38) * 5), hash2(tx, ty, 39));
      return;
    }

    if (ch === 'b') {
      rect(g, x, y, TILE, TILE, C.wood);
      for (let i = 0; i < 4; i++) {
        const py = y + i * 4;
        rect(g, x, py, TILE, 1, C.woodDark);
        rect(g, x, py + 1, TILE, 2, i % 2 ? shade(C.wood, .06) : C.wood);
      }
      rect(g, x, y, 1, TILE, C.woodDeep);
      rect(g, x + TILE - 1, y, 1, TILE, C.woodDeep);
      if (ty % 2 === 0) {
        rect(g, x + 2, y + 3, 1, 1, '#7a5138');
        rect(g, x + TILE - 3, y + 11, 1, 1, '#7a5138');
      }
      return;
    }

    if (ch === ':') {
      const wet = at(0, -1) === '~' || at(0, 1) === '~' || at(-1, 0) === '~' || at(1, 0) === '~';
      const southSand = ty >= 43;
      // 남쪽 해변은 큰 곡선 해안선(paintCoastOverlay)이 경계와 젖은 모래를 그리므로, 모래 바탕은 한 가지 색으로 깔아 둡니다
      rect(g, x, y, TILE, TILE, (wet && !southSand) ? '#eddcb4' : C.sand);
      // 모래 알갱이
      for (let i = 0; i < 5; i++) {
        const sx = x + Math.floor(hash2(tx, ty, 30 + i) * 14);
        const sy = y + Math.floor(hash2(tx, ty, 40 + i) * 14);
        rect(g, sx, sy, 1, 1, i % 2 ? C.sandDark : C.sandLight);
      }
      // 물에 젖은 모래 띠 · 잔디가 덮는 윗변 (남쪽 해변은 아래 파형 경계가 그립니다)
      if (!southSand) {
        if (at(0, -1) === '~') rect(g, x, y, TILE, 2, 'rgba(196,170,120,.45)');
        if (at(-1, 0) === '~') rect(g, x, y, 2, TILE, 'rgba(196,170,120,.38)');
        if (at(1, 0) === '~') rect(g, x + TILE - 2, y, 2, TILE, 'rgba(196,170,120,.38)');
        if (at(0, 1) === '~') rect(g, x, y + TILE - 2, TILE, 2, 'rgba(196,170,120,.45)');
        if (at(0, -1) === '.') {
          rect(g, x, y, TILE, 1, 'rgba(140,201,122,.55)');
          for (let i = 0; i < 3; i++) {
            const bx = x + 2 + i * 5 + Math.floor(hash2(tx, ty, 48 + i) * 3);
            rect(g, bx, y, 1, 1 + (i % 2), '#79b96a');
          }
          rect(g, x, y + 1, TILE, 1, C.sandLight);
        }
      }
      // 모래 위 자갈·조개
      if (n > 0.72) pebble(g, x + 3 + Math.floor(hash2(tx, ty, 44) * 9), y + 4 + Math.floor(hash2(tx, ty, 45) * 8), 0);
      if (n < 0.08) {
        const sx = x + 4 + Math.floor(hash2(tx, ty, 46) * 7);
        const sy = y + 5 + Math.floor(hash2(tx, ty, 47) * 6);
        rect(g, sx, sy, 2, 1, '#fdf3e0');
        rect(g, sx, sy + 1, 1, 1, '#e4d0a4');
      }
      return;
    }

    if (ch === 'V') {
      // 밀밭 — 노란 흙 이랑과 잘린 밀 그루
      rect(g, x, y, TILE, TILE, '#c6a75f');
      const row = (ty % 2) ? y + 3 : y + 10;
      rect(g, x, row, TILE, 2, '#ab8b47');
      rect(g, x, row + 2, TILE, 1, '#d8c07c');
      for (let i = 0; i < 6; i++) {
        const sx = x + 1 + Math.floor(hash2(tx, ty, 200 + i) * 13);
        const sy = row - 3;
        rect(g, sx, sy, 1, 3, i % 2 ? '#e0c884' : '#d3b76d');
        rect(g, sx, sy, 1, 1, '#f2dda0');
      }
      if (at(0, -1) !== 'V') rect(g, x, y, TILE, 1, '#d8c07c');
      return;
    }

    if (ch === 'v') {
      rect(g, x, y, TILE, TILE, C.soil);
      // 이랑: 줄마다 살짝 다른 높이로, 흙 알갱이와 새싹
      const off = (ty % 2) ? 3 : 10;
      rect(g, x + 1, y + off, TILE - 2, 1, C.soilDark);
      rect(g, x + 1, y + off + 1, TILE - 2, 1, C.soilLight);
      for (let i = 0; i < 4; i++) {
        const sx = x + 1 + Math.floor(hash2(tx, ty, 100 + i) * 14);
        const sy = y + 1 + Math.floor(hash2(tx, ty, 110 + i) * 14);
        rect(g, sx, sy, 1, 1, i % 2 ? C.soilDark : C.soilLight);
      }
      if (hash2(tx, ty, 5) > 0.55) {
        const sx = x + 3 + Math.floor(hash2(tx, ty, 6) * 8);
        const sy = y + (off > 5 ? 5 : 12);
        rect(g, sx, sy, 1, 2, '#6f9c4c');
        rect(g, sx + 1, sy, 1, 1, '#84b45a');
        rect(g, sx - 1, sy + 1, 1, 1, '#84b45a');
      }
      if (at(0, -1) !== 'v') rect(g, x, y, TILE, 1, C.soilLight);
      // 밭두둑 가장자리 — 풀과 맞닿는 쪽은 잔디가 살짝 덮고, 안쪽엔 자갈
      if (at(0, 1) === '.') rect(g, x, y + TILE - 1, TILE, 1, 'rgba(122,187,108,.35)');
      if (at(-1, 0) === '.') rect(g, x, y, 1, TILE, 'rgba(122,187,108,.28)');
      if (at(1, 0) === '.') rect(g, x + TILE - 1, y, 1, TILE, 'rgba(122,187,108,.28)');
      if (at(0, -1) === '.' && hash2(tx, ty, 7) > 0.5) pebble(g, x + 3, y + 1, 0);
      return;
    }

    if (ch === '=') {
      const coarse = hash2(tx >> 1, ty >> 1, 9);
      const tone = coarse > 0.84 ? '#ded5c1' : (coarse < 0.22 ? '#d0c6b1' : C.stone);
      rect(g, x, y, TILE, TILE, tone);
      // 우물을 둘러싼 둥근 장식 — 두 줄로 살짝 더 또렷하게
      const ddx = tx + 0.5 - 32, ddy = ty + 0.5 - 19.6;
      const rad = Math.sqrt(ddx * ddx + ddy * ddy);
      if (rad > 4.2 && rad < 4.8) rect(g, x, y, TILE, TILE, 'rgba(132,118,94,.20)');
      if (rad > 5.35 && rad < 5.6) rect(g, x, y, TILE, TILE, 'rgba(255,248,228,.20)');
      if (rad > 6.5 && rad < 6.8) rect(g, x, y, TILE, TILE, 'rgba(255,248,228,.14)');
      // 8px 높이 벽돌, 줄마다 반 칸씩 어긋나게 (줄눈은 은은하게)
      // 가끔 2x2 타일을 하나로 덮는 큰 판석을 놓아 반복감을 덜어 냅니다
      const bigSlab = hash2(tx >> 1, ty >> 1, 14) > 0.7;
      if (bigSlab) {
        const inx = (tx % 2 === 0) ? 2 : 0;
        const iny = (ty % 2 === 0) ? 2 : 0;
        rect(g, x + inx, y + iny, TILE - 2, TILE - 2, shade(tone, (hash2(tx >> 1, ty >> 1, 15) - 0.5) * 0.09));
        rect(g, x + inx, y + iny, TILE - 2, 1, 'rgba(255,255,255,.28)');
        rect(g, x + inx, y + iny, 1, TILE - 2, 'rgba(255,255,255,.16)');
        rect(g, x + inx, y + TILE - 3, TILE - 2, 1, 'rgba(110,100,84,.30)');
        rect(g, x + TILE - 3, y + iny, 1, TILE - 2, 'rgba(110,100,84,.22)');
        if (n > 0.8) rect(g, x + 4, y + 6, 5, 1, 'rgba(150,140,120,.18)');
      } else {
        const joint = '#c9bfa8';
        rect(g, x, y + 7, TILE, 1, joint);
        const off = (ty % 2) ? 0 : 8;
        rect(g, x + (off + 15) % 16, y, 1, 7, joint);
        rect(g, x + off, y + 8, 1, 8, joint);
      }
      rect(g, x + 2, y + 1, 6, 1, 'rgba(255,255,255,.24)');
      rect(g, x + 9, y + 10, 5, 1, 'rgba(255,255,255,.16)');
      // 돌판마다 아주 조금씩 다른 마모 — 광장이 반복돼 보이지 않게
      if (n > 0.7) rect(g, x + 1, y + 8, 7, 1, 'rgba(120,110,92,.07)');
      if (n < 0.16) rect(g, x + 8, y + 1, 1, 6, 'rgba(255,255,255,.10)');
      // 이음새에 기 든 이끼·바랜 자갈
      if (n > 0.86) rect(g, x + 4, y + 11, 2, 1, 'rgba(112,138,96,.34)');
      if (n > 0.9) rect(g, x + 1, y + 7, 3, 1, 'rgba(112,138,96,.22)');
      if (n > 0.94) rect(g, x + 10, y + 3, 3, 1, 'rgba(150,130,104,.35)');
      // 바람에 날린 작은 꽃잎
      if (n > 0.965) {
        const px = x + 4 + Math.floor(hash2(tx, ty, 51) * 8);
        const py = y + 4 + Math.floor(hash2(tx, ty, 52) * 8);
        rect(g, px, py, 2, 1, hash2(tx, ty, 53) > 0.5 ? '#f6c8d6' : '#f7e9a0');
      }
      // 광장 가장자리 — 자갈을 깔아 둔 테두리
      const rim = (ax, ay, w, h, dark) => {
        rect(g, ax, ay, w, h, dark ? C.stoneDark : '#b3a892');
        const step = 4;
        for (let i = 0; i < 4; i++) {
          const px2 = w > h ? ax + i * step : ax;
          const py2 = w > h ? ay : ay + i * step;
          const sw = w > h ? 3 : w;
          const sh = w > h ? h : 3;
          rect(g, px2, py2, sw, sh, i % 2 ? 'rgba(255,255,255,.15)' : 'rgba(110,100,84,.16)');
        }
      };
      if (at(0, -1) !== '=') rim(x, y, TILE, 3, true);
      if (at(0, 1) !== '=') rim(x, y + TILE - 3, TILE, 3, false);
      if (at(-1, 0) !== '=') rim(x, y, 3, TILE, true);
      if (at(1, 0) !== '=') rim(x + TILE - 3, y, 3, TILE, false);
      return;
    }

    if (ch === '#') {
      const base = n > 0.62 ? C.dirt2 : C.dirt;
      rect(g, x, y, TILE, TILE, base);
      for (let i = 0; i < 6; i++) {
        const sx = x + Math.floor(hash2(tx, ty, 50 + i) * 15);
        const sy = y + Math.floor(hash2(tx, ty, 60 + i) * 15);
        rect(g, sx, sy, i === 0 ? 2 : 1, 1, i % 2 ? C.dirtDark : C.dirtLight);
      }
      // 다져진 길 결
      if (n > 0.5) rect(g, x + 2, y + 5 + Math.floor(hash2(tx, ty, 63) * 6), TILE - 4, 1, 'rgba(150,112,74,.12)');
      // 잔디와 맞닿는 가장자리 — 부드러운 풀 언저리와 삐죽한 풀잎
      if (at(0, -1) === '.') {
        rect(g, x, y, TILE, 1, 'rgba(122,187,108,.55)');
        rect(g, x, y + 1, TILE, 1, 'rgba(122,187,108,.22)');
        for (let i = 0; i < 3; i++) {
          const bx = x + 2 + i * 5 + Math.floor(hash2(tx, ty, 70 + i) * 3);
          rect(g, bx, y, 1, 1 + (i % 2), '#79b96a');
        }
      }
      if (at(0, 1) === '.') {
        rect(g, x, y + TILE - 1, TILE, 1, 'rgba(122,187,108,.45)');
        for (let i = 0; i < 2; i++) {
          const bx = x + 3 + i * 7 + Math.floor(hash2(tx, ty, 73 + i) * 3);
          rect(g, bx, y + TILE - 2, 1, 2, '#79b96a');
        }
      }
      if (at(-1, 0) === '.') {
        rect(g, x, y, 1, TILE, 'rgba(122,187,108,.42)');
        rect(g, x + 1, y, 1, TILE, 'rgba(122,187,108,.14)');
      }
      if (at(1, 0) === '.') {
        rect(g, x + TILE - 1, y, 1, TILE, 'rgba(122,187,108,.42)');
        rect(g, x + TILE - 2, y, 1, TILE, 'rgba(122,187,108,.14)');
      }
      // 길가에 몰린 자갈
      if (n > 0.55) {
        const side = hash2(tx, ty, 74) > 0.5;
        const bx = side ? x + TILE - 4 : x + 1;
        pebble(g, bx, y + 3 + Math.floor(hash2(tx, ty, 75) * 9), 0);
      }
      // 디딤돌 판 — 길이 훤해지지 않게 드문드문
      if (hash2(tx, ty, 61) > 0.74) {
        flatSlab(g, x + 8, y + 8 + Math.floor(hash2(tx, ty, 62) * 3), 8 + Math.floor(hash2(tx, ty, 64) * 3), 5);
      }
      return;
    }

    // 풀밭 — 2x2 덩어리의 밝기를 이어지게 섞어 큰 잔디밭이 네모로 나뉘어 보이지 않게
    rect(g, x, y, TILE, TILE, grassTone(tx, ty));
    // 아주 옅은 얼룩 — 넓은 잔디가 같은 무늬를 반복해 보이지 않게
    const mott = hash2(tx, ty, 77);
    if (mott > 0.62) rect(g, x + (mott > 0.84 ? 8 : 1), y + (mott > 0.92 ? 9 : 2), 5, 4, 'rgba(255,255,255,.05)');
    if (mott < 0.2) rect(g, x + 6, y + 7, 6, 5, 'rgba(90,150,84,.06)');

    const v = hash2(tx, ty, 17);
    const px = x + 2 + Math.floor(hash2(tx, ty, 18) * 10);
    const py = y + 4 + Math.floor(hash2(tx, ty, 19) * 8);
    if (v < 0.28) {
      grassBlades(g, px, py, v < 0.12);                       // 풀잎 묶음
    } else if (v < 0.44) {
      cloverTuft(g, px, py);                                   // 토끼풀
    } else if (v < 0.58) {
      meadowFlower(g, px, py, hash2(tx, ty, 21));              // 들꽃 2~3종
    } else if (v < 0.66) {
      pebble(g, px, py + 1, 0);                                // 작은 조약돌
    } else if (v < 0.8) {
      rect(g, px, py + 1, 1, 2, C.grassDark);                  // 짧은 풀 두 가닥
      rect(g, px + 2, py, 1, 3, C.tuft);
      rect(g, px, py + 1, 1, 1, C.tuftLight);
    }
    // 아주 드물게 꽃잎이 여러 장 모인 포기
    if (hash2(tx, ty, 22) > 0.975) {
      const fx = x + 5 + Math.floor(hash2(tx, ty, 23) * 5);
      const fy = y + 6 + Math.floor(hash2(tx, ty, 24) * 5);
      rect(g, fx - 1, fy, 1, 1, '#f6a8bd');
      rect(g, fx + 1, fy, 1, 1, '#f6a8bd');
      rect(g, fx, fy - 1, 1, 1, '#f6a8bd');
      rect(g, fx, fy, 1, 1, '#fff2cf');
      rect(g, fx, fy + 1, 1, 2, '#5f9e5a');
    }
  }

  /* ---------------- 실내 바닥과 벽 ---------------- */
  function paintRoomTile(g, tx, ty, scene) {
    const th = scene.theme || {};
    const x = tx * TILE, y = ty * TILE;
    const ch = scene.map[ty][tx];
    const above = ty > 0 ? scene.map[ty - 1][tx] : 'W';
    const n = hash2(tx, ty, 3);
    const wallStyle = th.wallStyle || 'stripe';

    if (ch === 'W') {
      const base = th.wall || '#f2e1c6';
      const base2 = th.wall2 || shade(base, -0.05);
      rect(g, x, y, TILE, TILE, base);

      if (wallStyle === 'stripe') {
        // 벽지 세로 줄무늬 + 작은 꽃점 무늬
        rect(g, x + 4, y, 2, TILE, base2);
        rect(g, x + 11, y, 2, TILE, base2);
        rect(g, x + 3, y, 1, TILE, 'rgba(255,255,255,.10)');
        rect(g, x + 13, y, 1, TILE, 'rgba(255,255,255,.06)');
        if (hash2(tx, ty, 41) > 0.42) {
          const fx = x + ((ty % 2) ? 6 : 9);
          const fy = y + ((ty % 2) ? 10 : 5);
          rect(g, fx, fy, 1, 1, 'rgba(176,120,96,.26)');
          rect(g, fx - 1, fy, 1, 1, 'rgba(176,120,96,.14)');
          rect(g, fx + 1, fy, 1, 1, 'rgba(176,120,96,.14)');
          rect(g, fx, fy - 1, 1, 1, 'rgba(176,120,96,.14)');
          rect(g, fx, fy + 1, 1, 1, 'rgba(176,120,96,.10)');
        }
      } else if (wallStyle === 'bakery') {
        // 빵집 — 은은한 가로 띠와 작은 밀알 점
        rect(g, x, y + 7, TILE, 1, 'rgba(160,122,78,.12)');
        rect(g, x, y + 15, TILE, 1, 'rgba(160,122,78,.09)');
        if ((tx + ty) % 2 === 0) {
          rect(g, x + 7, y + 3, 2, 2, 'rgba(198,152,92,.22)');
          rect(g, x + 8, y + 2, 1, 1, 'rgba(198,152,92,.16)');
        } else {
          rect(g, x + 3, y + 11, 1, 2, 'rgba(198,152,92,.16)');
        }
      } else if (wallStyle === 'shop') {
        // 잡화점 — 나무 널벽과 얇은 초록 핀스트라이프
        rect(g, x, y, 1, TILE, 'rgba(140,124,92,.18)');
        rect(g, x + 8, y, 1, TILE, 'rgba(140,124,92,.12)');
        rect(g, x + 4, y, 1, TILE, 'rgba(120,150,110,.14)');
        rect(g, x + 12, y, 1, TILE, 'rgba(120,150,110,.10)');
      } else if (wallStyle === 'pub') {
        // 홀덤펍 — 앤틱 벽돌과 어두운 줄눈, 드문드문 벽돌 결
        for (let r = 0; r < 2; r++) {
          const by = y + r * 8;
          rect(g, x, by + 7, TILE, 1, 'rgba(32,18,13,.34)');
          const off = ((ty * 2 + r) % 2) ? 9 : 0;
          rect(g, x + off, by, 1, 6, 'rgba(32,18,13,.28)');
          rect(g, x + off, by + 1, 1, 1, 'rgba(255,190,150,.06)');
        }
        if (n > 0.88) rect(g, x + 3, y + 3, 3, 1, 'rgba(255,200,160,.08)');
        if (n < 0.1) rect(g, x + 2, y + 11, 2, 1, 'rgba(20,10,8,.18)');
      } else if (wallStyle === 'mafia') {
        // 마피아방 — 어두운 나무 패널에 금색 실선과 짧은 못
        rect(g, x, y, 1, TILE, 'rgba(18,12,12,.45)');
        rect(g, x + 8, y, 1, TILE, 'rgba(18,12,12,.32)');
        rect(g, x, y + 8, TILE, 1, 'rgba(18,12,12,.32)');
        rect(g, x + 2, y + 2, 1, 1, 'rgba(232,182,76,.30)');
        rect(g, x + TILE - 3, y + TILE - 3, 1, 1, 'rgba(232,182,76,.22)');
        if (ty === 0) rect(g, x, y + TILE - 2, TILE, 1, 'rgba(232,182,76,.14)');
      } else if (wallStyle === 'dots') {
        // 물방울 벽지 — 엇갈린 작은 원 두 줄
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 2; c++) {
            const cx = x + 4 + c * 8 + (r % 2 ? 4 : 0);
            const cy = y + 5 + r * 8;
            ellipse(g, cx, cy, 1.7, 1.7, base2);
            rect(g, cx, cy - 1, 1, 1, 'rgba(255,255,255,.28)');
          }
        }
        rect(g, x, y + TILE - 1, TILE, 1, 'rgba(255,255,255,.10)');
      } else if (wallStyle === 'check') {
        // 격자 체크 벽지 — 8px 칸 두 색
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 2; c++) {
            if ((tx * 2 + c + ty * 2 + r) % 2 === 0) rect(g, x + c * 8, y + r * 8, 8, 8, base2);
          }
        }
        rect(g, x, y + 7, TILE, 1, 'rgba(255,255,255,.20)');
        rect(g, x + 7, y, 1, TILE, 'rgba(255,255,255,.16)');
      } else if (wallStyle === 'floral') {
        // 들꽃 벽지 — 이파리와 작은 다섯 송이
        rect(g, x + 2, y + 12, TILE - 4, 1, 'rgba(140,150,90,.14)');
        if (hash2(tx, ty, 43) > 0.30) {
          const fx = x + 4 + Math.floor(hash2(tx, ty, 44) * 8);
          const fy = y + 4 + Math.floor(hash2(tx, ty, 45) * 9);
          const petal = hash2(tx, ty, 46) > 0.5 ? '#e79ab0' : '#f2d488';
          rect(g, fx, fy - 1, 1, 1, petal);
          rect(g, fx - 1, fy, 1, 1, petal);
          rect(g, fx + 1, fy, 1, 1, petal);
          rect(g, fx, fy + 1, 1, 1, petal);
          rect(g, fx, fy, 1, 1, '#f7f0c8');
          rect(g, fx + 2, fy + 3, 1, 2, 'rgba(120,150,90,.45)');
        }
      } else if (wallStyle === 'showroom') {
        // 🪑 공방 쇼룸 — 따뜻한 린넨 벽지에 잔잔한 직조 결과 아주 옅은 마른 잎
        rect(g, x, y + 4, TILE, 1, 'rgba(255,255,255,.26)');
        rect(g, x, y + 5, TILE, 1, 'rgba(255,255,255,.12)');
        rect(g, x, y + 11, TILE, 1, 'rgba(178,140,96,.10)');
        rect(g, x + ((ty % 2) ? 3 : 9), y, 1, TILE, 'rgba(255,255,255,.10)');
        if (hash2(tx, ty, 55) > 0.52) {
          const lx = x + 3 + Math.floor(hash2(tx, ty, 56) * 9);
          const ly = y + 3 + Math.floor(hash2(tx, ty, 57) * 7);
          rect(g, lx, ly, 2, 1, 'rgba(146,166,116,.20)');
          rect(g, lx + 1, ly - 1, 1, 1, 'rgba(146,166,116,.15)');
          rect(g, lx + 2, ly + 1, 1, 1, 'rgba(146,166,116,.12)');
        }
      } else if (wallStyle === 'plankwall') {
        // 나무 널벽지 — 세로 판자와 나뭇결
        for (let c = 0; c < 2; c++) {
          const px = x + c * 8;
          rect(g, px, y, 1, TILE, 'rgba(90,60,38,.22)');
          rect(g, px + 1, y, 1, TILE, 'rgba(255,240,214,.12)');
          rect(g, px + 4, y + 4, TILE - 6, 1, 'rgba(120,80,50,.10)');
          rect(g, px + 5, y + 11, TILE - 7, 1, 'rgba(120,80,50,.08)');
        }
        if (n > 0.86) ellipse(g, x + 4 + Math.floor(hash2(tx, ty, 47) * 8), y + 6, 1.6, 1.2, 'rgba(110,72,44,.20)');
      } else if (wallStyle === 'brick') {
        // 붉은 벽돌 벽지 — 두 단 쌓기와 회색 줄눈
        for (let r = 0; r < 2; r++) {
          const by = y + r * 8;
          const off = ((ty * 2 + r) % 2) ? 6 : 0;
          rect(g, x, by + 7, TILE, 1, 'rgba(226,214,196,.55)');
          const bx = x + ((off + 15) % 16);
          rect(g, bx, by, 1, 7, 'rgba(226,214,196,.45)');
          rect(g, x, by, TILE, 1, 'rgba(255,236,220,.12)');
          if (hash2(tx, ty, 48 + r) > 0.7) rect(g, bx + 3, by + 3, 4, 1, 'rgba(120,60,44,.14)');
        }
      } else if (wallStyle === 'ship') {
        // 🏴‍☠️ 고잉 울프호 선실 — 짙은 원목 판벽에 가로 보강재와 놋쇠 못머리 (2026-12-20)
        rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 61) - 0.5) * 0.06));
        rect(g, x, y, 1, TILE, 'rgba(16,10,8,.40)');
        rect(g, x + 8, y, 1, TILE, 'rgba(16,10,8,.26)');
        rect(g, x, y + 8, TILE, 1, 'rgba(16,10,8,.28)');
        rect(g, x + 1, y, 1, TILE, 'rgba(255,214,160,.06)');
        if (hash2(tx, ty, 62) > 0.55) rect(g, x + 3 + Math.floor(hash2(tx, ty, 63) * 9), y + 12, 3, 1, 'rgba(120,78,48,.22)');
        if (hash2(tx, ty, 64) > 0.72) rect(g, x + 2, y + 4, 1, 1, 'rgba(216,172,78,.38)');
      } else if (wallStyle === 'jazz') {
        // 🥃 재즈바 — 짙은 밤바다 벽에 얇은 놋쇠 선과 원목 판넬
        rect(g, x, y, 1, TILE, 'rgba(12,16,20,.34)');
        rect(g, x + 8, y, 1, TILE, 'rgba(12,16,20,.20)');
        rect(g, x, y + 12, TILE, 1, 'rgba(216,172,78,.14)');
        if (n > 0.7) rect(g, x + 3 + Math.floor(hash2(tx, ty, 51) * 8), y + 4, 2, 1, 'rgba(140,190,205,.10)');
        if (n < 0.16) rect(g, x + 2, y + 7, 1, 4, 'rgba(10,14,18,.22)');
      } else if (wallStyle === 'cavewall') {
        // 🪨 비밀 동굴 — 층층이 갈라진 어두운 바위 벽. 이끼와 물기, 드문드문 광석 반짝임
        const layer = hash2(tx, (ty / 2) | 0, 71);
        rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 72) - 0.5) * 0.09));
        // 가로로 갈라진 바위 층
        rect(g, x, y + (ty % 2 ? 11 : 6), TILE, 1, 'rgba(10,10,18,.36)');
        rect(g, x, y + (ty % 2 ? 12 : 7), TILE, 1, 'rgba(126,134,160,.12)');
        // 세로 균열
        if (n > 0.52) {
          const cx = x + 3 + Math.floor(hash2(tx, ty, 73) * 10);
          rect(g, cx, y + 1, 1, 5 + Math.floor(hash2(tx, ty, 74) * 8), 'rgba(10,10,18,.32)');
          rect(g, cx + 1, y + 2, 1, 3, 'rgba(126,134,160,.10)');
        }
        // 울퉁불퉁한 바위 결
        if (hash2(tx, ty, 75) > 0.5) {
          const rx = x + 2 + Math.floor(hash2(tx, ty, 76) * 8);
          const ry = y + 3 + Math.floor(hash2(tx, ty, 77) * 9);
          ellipse(g, rx, ry, 2.8, 1.7, 'rgba(14,14,24,.28)');
          rect(g, rx - 1, ry - 1, 2, 1, 'rgba(132,140,166,.14)');
        }
        // 이끼 — 벽 곳곳에 드문드문 나지막한 초록빛
        if (layer > 0.6) {
          const mx = x + Math.floor(hash2(tx, ty, 78) * 12);
          const my = y + Math.floor(hash2(tx, ty, 79) * 12);
          ellipse(g, mx, my, 3.2, 2, 'rgba(74,112,84,.44)');
          rect(g, mx - 1, my - 1, 2, 1, 'rgba(124,166,112,.38)');
        }
        // 물기 — 은은한 푸른 반사
        if (n < 0.16) rect(g, x + 4 + Math.floor(hash2(tx, ty, 80) * 7), y + 2, 1, 4, 'rgba(132,182,212,.22)');
        // 광석 가루 — 아주 작은 청록 반짝임
        if (hash2(tx, ty, 81) > 0.92) rect(g, x + 2 + Math.floor(hash2(tx, ty, 82) * 12), y + 3 + Math.floor(hash2(tx, ty, 83) * 9), 1, 1, 'rgba(140,220,240,.55)');
      } else if (wallStyle === 'wave') {
        // 잔물결 벽지 — 물결 두 줄과 물빛 반짝임
        for (let r = 0; r < 2; r++) {
          const wy = y + 5 + r * 9;
          for (let i = 0; i < 2; i++) {
            const wx = x + i * 8;
            rect(g, wx, wy, 4, 1, base2);
            rect(g, wx + 3, wy - 1, 3, 1, base2);
            rect(g, wx + 6, wy, 2, 1, base2);
          }
        }
        if (n > 0.8) rect(g, x + 3 + Math.floor(hash2(tx, ty, 49) * 9), y + 3, 2, 1, 'rgba(255,255,255,.42)');
      } else if (wallStyle === 'museumstone') {
        // 🏛️ 마을 박물관 로비 — 아이보리 석조 블록 벽 (2단 블록 + 은은한 줄눈 + 금빛 가로 몰딩)
        rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 201) - 0.5) * 0.04));
        for (let r = 0; r < 2; r++) {
          const by = y + r * 8;
          rect(g, x, by + 7, TILE, 1, 'rgba(168,150,116,.28)');
          const off = ((ty * 2 + r) % 2) ? 8 : 0;
          rect(g, x + off, by, 1, 7, 'rgba(168,150,116,.22)');
          rect(g, x, by, TILE, 1, 'rgba(255,255,255,.24)');
        }
        if (n > 0.86) rect(g, x + 3, y + 3, 5, 1, 'rgba(255,255,255,.3)');
        if (ty === (scene.wallRows || 3) - 2) rect(g, x, y + TILE - 2, TILE, 1, 'rgba(216,181,102,.55)');
      } else if (wallStyle === 'glasshouse') {
        // 🌿 식물 온실 — 초록 철제 창틀에 비치는 밝은 유리(하늘빛·잎 그림자)
        rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 211) - 0.5) * 0.05));
        rect(g, x + 2, y + 1, TILE - 4, 6, 'rgba(255,255,255,.34)');
        if (hash2(tx, ty, 212) > 0.55) ellipse(g, x + 6 + hash2(tx, ty, 213) * 4, y + 9 + hash2(tx, ty, 214) * 4, 5, 3.4, 'rgba(112,168,110,.22)');
        rect(g, x, y, 1, TILE, 'rgba(70,110,82,.55)');
        rect(g, x + TILE - 1, y, 1, TILE, 'rgba(70,110,82,.4)');
        rect(g, x, y + 7, TILE, 1, 'rgba(70,110,82,.42)');
        rect(g, x + 1, y, 1, TILE, 'rgba(255,255,255,.28)');
        if (n > 0.82) rect(g, x + 4, y + 2, 1, 4, 'rgba(255,255,255,.5)');
      } else if (wallStyle === 'aquarium') {
        // 🐟 대형 수족관 — 깊은 남청색 벽에 잔잔한 물빛 무늬와 작은 기포 반짝임
        rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 221) - 0.5) * 0.08));
        const wy = y + 4 + Math.round(Math.sin((tx + ty) * 0.9) * 3);
        rect(g, x + 2, wy, 8, 1, 'rgba(120,190,220,.16)');
        rect(g, x + 7, wy + 1, 5, 1, 'rgba(120,190,220,.10)');
        rect(g, x, y + 15, TILE, 1, 'rgba(6,16,28,.4)');
        rect(g, x + 15, y, 1, TILE, 'rgba(6,16,28,.22)');
        if (n > 0.86) rect(g, x + 4 + Math.floor(hash2(tx, ty, 222) * 6), y + 8, 1, 1, 'rgba(180,230,246,.5)');
        if (n < 0.08) ellipse(g, x + 6, y + 5, 1.6, 1.6, 'rgba(150,214,236,.22)');
      } else if (wallStyle === 'bugwood') {
        // 🦋 곤충관 — 따뜻한 원목 판벽 위로 보태니컬 잎 넝쿨이 살짝 감긴 벽
        rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 231) - 0.5) * 0.05));
        rect(g, x, y, 1, TILE, 'rgba(110,74,44,.28)');
        rect(g, x + 8, y, 1, TILE, 'rgba(110,74,44,.18)');
        rect(g, x + 1, y, 1, TILE, 'rgba(255,240,214,.18)');
        rect(g, x, y + 11, TILE, 1, 'rgba(120,84,50,.12)');
        if (hash2(tx, ty, 232) > 0.52) {
          const lx = x + 3 + Math.floor(hash2(tx, ty, 233) * 8);
          const ly = y + 2 + Math.floor(hash2(tx, ty, 234) * 8);
          rect(g, lx, ly, 2, 1, 'rgba(96,140,86,.38)');
          rect(g, lx + 1, ly - 1, 1, 1, 'rgba(126,170,104,.34)');
          rect(g, lx + 2, ly + 1, 1, 1, 'rgba(96,140,86,.26)');
        }
      } else if (wallStyle === 'minecavewall') {
        // ⛏️ 깊은 광산(정통 탄광·폐광) — 투박하게 깎인 동굴 암석 벽. 규칙적인 가로 줄눈 없이 큰 바위 면과 균열·돌가루
        rect(g, x, y, TILE, TILE, shade(base, (hash2(tx >> 1, ty >> 1, 401) - 0.5) * 0.07 + (hash2(tx, ty, 402) - 0.5) * 0.05));
        const f = hash2(tx, ty, 403);
        if (f > 0.40) {
          // 비스듬히 깎인 바위 면 — 밝은 윗면 / 어두운 아랫면 (타일 안에서만)
          const fx = x + 1 + Math.floor(hash2(tx, ty, 404) * 5);
          const fy = y + 1 + Math.floor(hash2(tx, ty, 405) * 6);
          const fw = 5 + Math.floor(hash2(tx, ty, 406) * 5);
          const fh = 4 + Math.floor(hash2(tx, ty, 407) * 4);
          poly(g, [[fx, fy + fh], [fx + 2, fy], [fx + fw, fy + 1], [fx + fw - 1, fy + fh]], shade(base, f > 0.7 ? 0.10 : -0.12));
          rect(g, fx + 2, fy, fw - 2, 1, 'rgba(186,164,132,.22)');
          rect(g, fx, fy + fh, fw - 1, 1, 'rgba(8,6,8,.34)');
        }
        // 가는 균열
        if (hash2(tx, ty, 408) > 0.62) {
          const cx = x + 2 + Math.floor(hash2(tx, ty, 409) * 10);
          let cy = y + 1 + Math.floor(hash2(tx, ty, 410) * 5);
          for (let k = 0; k < 3; k++) {
            rect(g, cx + (k % 2 ? 1 : 0), cy, 1, 3, 'rgba(8,6,8,.4)');
            cy += 3;
          }
        }
        if (hash2(tx, ty, 411) > 0.94) rect(g, x + 2 + Math.floor(hash2(tx, ty, 412) * 12), y + 3 + Math.floor(hash2(tx, ty, 413) * 9), 1, 1, 'rgba(232,206,150,.5)');
        if (hash2(tx, ty, 414) > 0.7) rect(g, x + 1 + Math.floor(hash2(tx, ty, 415) * 13), y + 2 + Math.floor(hash2(tx, ty, 416) * 12), 2, 1, 'rgba(150,128,100,.13)');
      } else if (wallStyle === 'fossilwall') {
        // 🦴 화석 발굴터 상단 암벽 — 퇴적 지층 단면: 흙·황토·붉은 사암·깊은 청회 암반이 가로로 겹겹이 쌓인 벽 (광산의 검은 바위 벽과 확실히 다른 색)
        const wy = ty * TILE + 8;                 // 벽 맨 위(0)부터 잰 높이 (벽 높이 80px = 5타일)
        const wob = Math.round((hash2(tx >> 1, ty, 470) - 0.5) * 4);
        let band, base2;
        if (ty === 0) { band = 0; base2 = '#6c5032'; }
        else if (wy < 30) { band = 1; base2 = '#8a6a44'; }
        else if (wy < 46) { band = 2; base2 = '#b1834a'; }
        else if (wy < 62) { band = 3; base2 = '#a3503a'; }
        else { band = 4; base2 = '#4f6278'; }
        rect(g, x, y, TILE, TILE, shade(base2, (hash2(tx, ty, 471) - 0.5) * 0.08));
        // 가로 퇴적 줄 — 층마다 결이 다르게
        if (band === 1) {
          if ((ty + tx) % 2 === 0) rect(g, x, y + 4 + wob, TILE, 1, 'rgba(60,42,24,.34)');
          if (hash2(tx, ty, 472) > 0.6) rect(g, x + 2 + Math.floor(hash2(tx, ty, 473) * 8), y + 9, 4, 1, 'rgba(224,196,148,.24)');
        } else if (band === 2) {
          rect(g, x, y + wob + 4, TILE, 2, 'rgba(116,82,38,.32)');
          rect(g, x, y + wob + 6, TILE, 1, 'rgba(240,210,150,.28)');
          if (hash2(tx, ty, 474) > 0.72) rect(g, x + 3, y + 12, 2, 1, 'rgba(90,62,30,.5)');
        } else if (band === 3) {
          rect(g, x, y + wob + 3, TILE, 2, 'rgba(96,40,28,.38)');
          rect(g, x, y + wob + 5, TILE, 1, 'rgba(232,150,118,.26)');
          if (hash2(tx, ty, 475) > 0.66) rect(g, x + 2 + Math.floor(hash2(tx, ty, 476) * 9), y + 10, 3, 1, 'rgba(240,176,150,.3)');
        } else if (band === 4) {
          rect(g, x, y + wob + 2, TILE, 2, 'rgba(26,36,50,.42)');
          rect(g, x, y + wob + 4, TILE, 1, 'rgba(150,176,204,.24)');
          if (hash2(tx, ty, 477) > 0.7) rect(g, x + 3, y + 10, 2, 2, 'rgba(160,186,214,.3)');
        }
        // 층 경계 물결 줄눈
        if (ty === 1) { rect(g, x, y, TILE, 1, 'rgba(40,26,14,.5)'); rect(g, x, y + 1, TILE, 1, 'rgba(240,212,160,.22)'); }
        if (ty === 3) { rect(g, x, y - 2, TILE, 2, 'rgba(40,26,14,.46)'); rect(g, x, y, TILE, 1, 'rgba(240,212,160,.2)'); }
        if (ty === 4) { rect(g, x, y - 1, TILE, 1, 'rgba(18,22,32,.5)'); }
        // 박힌 뼈 조각·자갈 반점
        if (hash2(tx, ty, 478) > 0.86) {
          const bx = x + 2 + Math.floor(hash2(tx, ty, 479) * 9);
          const by = y + 3 + Math.floor(hash2(tx, ty, 480) * 8);
          rect(g, bx, by, 4, 1, 'rgba(246,236,212,.72)');
          rect(g, bx + 1, by - 1, 1, 3, 'rgba(246,236,212,.62)');
          rect(g, bx, by + 1, 4, 1, 'rgba(60,44,28,.4)');
        }
        if (hash2(tx, ty, 481) > 0.78) rect(g, x + 3 + Math.floor(hash2(tx, ty, 482) * 9), y + 6 + Math.floor(hash2(tx, ty, 483) * 6), 2, 1, 'rgba(30,22,16,.36)');
      } else if (wallStyle === 'museumstrata') {
        // 🐚 박물관 화석존 — 세 구역의 퇴적 지층 단면을 그대로 잘라 세운 벽 (2026-12-30 ?v=20261230p)
        //    왼쪽(0~7열) 1층 황토 흙층 · 가운데(8~15열) 2층 붉은 사암층 · 오른쪽(16~23열) 3층 깊은 청회 암반층
        //    부드러운 흙빛·사암빛·청회빛의 완만한 지층 줄과 자갈·화석 반점 — 까만 외곽선 없이 층마다 색으로 구분합니다.
        const z = tx < 8 ? 1 : (tx < 16 ? 2 : 3);
        const zc = z === 1 ? { b: '#d7b476', d: '#b28c52', l: '#f0d7a4', s: '#94734a' }
          : z === 2 ? { b: '#c88a70', d: '#a5634c', l: '#e6b59e', s: '#82503e' }
            : { b: '#8198ae', d: '#617589', l: '#adc0d2', s: '#4a5d72' };
        rect(g, x, y, TILE, TILE, shade(zc.b, (hash2(tx, ty, 501) - 0.5) * 0.07));
        // 완만한 지층 결 — 타일 이음새를 넘어 물결치듯 이어지는 가로 줄
        const wob = Math.round((hash2(tx >> 1, ty, 502) - 0.5) * 5);
        const lw = 5 + ((ty * 2) % 7) + wob;
        rect(g, x, y + lw, TILE, 1, zc.d);
        rect(g, x, y + lw + 1, TILE, 1, zc.l);
        if (hash2(tx, ty, 503) > 0.55) rect(g, x + 2 + Math.floor(hash2(tx, ty, 504) * 8), y + lw + 5, 4 + Math.floor(hash2(tx, ty, 505) * 4), 1, 'rgba(255,255,255,.14)');
        // 자갈·모래 알갱이
        if (hash2(tx, ty, 506) > 0.58) {
          const px2 = x + 2 + Math.floor(hash2(tx, ty, 507) * 11);
          const py2 = y + 2 + Math.floor(hash2(tx, ty, 508) * 10);
          rect(g, px2, py2, 2, 1, 'rgba(255,255,255,.22)');
          rect(g, px2, py2 + 1, 2, 1, 'rgba(60,40,24,.24)');
        }
        // 삽입된 작은 화석 조각·조개 탄성 (층별로 드물게)
        if (hash2(tx, ty, 509) > 0.84) {
          const fx2 = x + 4 + Math.floor(hash2(tx, ty, 510) * 7);
          const fy2 = y + 4 + Math.floor(hash2(tx, ty, 511) * 6);
          rect(g, fx2, fy2, 4, 1, zc.l);
          rect(g, fx2 + 1, fy2 - 1, 2, 3, zc.l);
          rect(g, fx2 + 1, fy2, 2, 1, zc.s);
        }
        // 구역 경계 — 8열·16열 왼쪽에 얇은 세로 이음 줄
        if (tx === 8 || tx === 16) {
          rect(g, x, y, 1, TILE, 'rgba(60,44,28,.32)');
          rect(g, x + 1, y, 1, TILE, 'rgba(255,255,255,.22)');
        }
        if (n > 0.9) rect(g, x + 3 + Math.floor(hash2(tx, ty, 512) * 9), y + 2 + Math.floor(hash2(tx, ty, 513) * 11), 1, 1, 'rgba(255,248,224,.6)');
      } else if (wallStyle === 'dinohall') {
        // 🦕 2026-12-30(?v=20261230q) 공룡 화석존 대형 홀 — 따뜻한 석회 블록 벽 + 테라코타 프리즈(띠 장식) + 은은한 화석 부조
        //    까만/초진갈색 외곽선 없이 석회·테라코타·황토 동색만으로 마감합니다 (기존 박물관 화석존·광산존과 한 세트).
        const baseDin = base;
        rect(g, x, y, TILE, TILE, shade(baseDin, (hash2(tx, ty, 601) - 0.5) * 0.05));
        for (let r = 0; r < 2; r++) {
          const by = y + r * 8;
          rect(g, x, by + 7, TILE, 1, 'rgba(176,146,104,.26)');
          const off = ((ty * 2 + r) % 2) ? 8 : 0;
          rect(g, x + off, by, 1, 7, 'rgba(176,146,104,.20)');
          rect(g, x, by, TILE, 1, 'rgba(255,252,240,.28)');
        }
        // 테라코타 프리즈 — 벽 맨 아래 소벽 줄 바로 위 (wallRows-2번째 줄 위쪽 6px)
        if (ty === (scene.wallRows || 4) - 2) {
          rect(g, x, y, TILE, 6, '#cd8a5e');
          rect(g, x, y, TILE, 1, '#e8ab7e');
          rect(g, x, y + 5, TILE, 1, 'rgba(122,72,42,.34)');
          if ((tx + 1) % 2 === 0) { rect(g, x + 3, y + 2, 2, 2, '#f7ecd4'); rect(g, x + 11, y + 2, 2, 2, '#f7ecd4'); }
        }
        // 드문드문 남은 화석 부조(나선 암모나이트 · 뼈 조각 자국) — 은은한 황토빛
        if (ty < (scene.wallRows || 4) - 2 && hash2(tx, ty, 602) > 0.88) {
          const fx = x + 5 + Math.floor(hash2(tx, ty, 603) * 5), fy = y + 5 + Math.floor(hash2(tx, ty, 604) * 4);
          ellipse(g, fx, fy, 3.4, 3, 'rgba(206,176,130,.42)');
          ellipse(g, fx, fy, 1.8, 1.6, 'rgba(240,226,198,.75)');
          rect(g, fx, fy, 1, 1, 'rgba(168,134,92,.55)');
        } else if (ty < (scene.wallRows || 4) - 2 && hash2(tx, ty, 605) > 0.9) {
          const bx = x + 3 + Math.floor(hash2(tx, ty, 606) * 6), by2 = y + 3 + Math.floor(hash2(tx, ty, 607) * 7);
          rect(g, bx, by2, 6, 1, 'rgba(196,168,124,.42)'); rect(g, bx + 1, by2 - 1, 1, 3, 'rgba(196,168,124,.42)'); rect(g, bx + 4, by2 - 1, 1, 3, 'rgba(196,168,124,.42)');
        }
        if (n > 0.86) rect(g, x + 3, y + 3, 5, 1, 'rgba(255,252,240,.34)');
      } else if (wallStyle === 'minewall') {
        // ⛏️ 박물관 광산존 — 거친 어두운 바위 벽, 광석 가루 반짝임, 드문드문 마른 이끼
        rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 301) - 0.5) * 0.10));
        rect(g, x, y + (ty % 2 ? 10 : 5), TILE, 1, 'rgba(8,6,10,.4)');
        rect(g, x, y + (ty % 2 ? 11 : 6), TILE, 1, 'rgba(150,128,96,.10)');
        if (n > 0.5) {
          const cx = x + 3 + Math.floor(hash2(tx, ty, 302) * 10);
          rect(g, cx, y + 1, 1, 5 + Math.floor(hash2(tx, ty, 303) * 8), 'rgba(8,6,10,.34)');
        }
        if (hash2(tx, ty, 304) > 0.55) {
          const rx = x + 2 + Math.floor(hash2(tx, ty, 305) * 8);
          const ry = y + 3 + Math.floor(hash2(tx, ty, 306) * 9);
          ellipse(g, rx, ry, 2.8, 1.7, 'rgba(12,10,14,.3)');
          rect(g, rx - 1, ry - 1, 2, 1, 'rgba(160,140,116,.14)');
        }
        if (hash2(tx, ty, 307) > 0.90) rect(g, x + 2 + Math.floor(hash2(tx, ty, 308) * 12), y + 3 + Math.floor(hash2(tx, ty, 309) * 9), 1, 1, 'rgba(236,206,140,.6)');
        if (hash2(tx, ty, 310) > 0.8) ellipse(g, x + 4 + Math.floor(hash2(tx, ty, 311) * 8), y + 10, 3, 1.6, 'rgba(96,84,58,.36)');
      } else if (wallStyle === 'minestone') {
        // 🏛️ 박물관 광산존 — 어두운 석조 블록 벽 + 금빛 가로 몰딩
        rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 321) - 0.5) * 0.06));
        for (let r = 0; r < 2; r++) {
          const by = y + r * 8;
          rect(g, x, by + 7, TILE, 1, 'rgba(10,8,8,.4)');
          const off = ((ty * 2 + r) % 2) ? 8 : 0;
          rect(g, x + off, by, 1, 7, 'rgba(10,8,8,.3)');
          rect(g, x, by, TILE, 1, 'rgba(150,128,96,.14)');
        }
        if (n > 0.86) rect(g, x + 3, y + 3, 5, 1, 'rgba(190,164,116,.26)');
        if (ty === (scene.wallRows || 3) - 2) rect(g, x, y + TILE - 2, TILE, 1, 'rgba(216,181,102,.55)');
      } else if (wallStyle === 'tentcanvas') {
        // ⛺ 텐트 안 천막 벽 — 크림빛 캔버스에 잔잔한 직조결과 세로 이음 솔기
        rect(g, x, y, TILE, TILE, shade(base, (hash2(tx >> 1, 1, 33) - 0.5) * 0.035));
        // 두 칸마다 캔버스 이음 솔기 — 바느질 땀
        if (tx % 2 === 0) {
          rect(g, x, y, 1, TILE, 'rgba(150,110,66,.20)');
          rect(g, x + 1, y, 1, TILE, 'rgba(255,248,228,.28)');
          for (let i = 2; i < TILE; i += 4) rect(g, x + 2, y + i, 3, 1, 'rgba(130,92,54,.18)');
        }
        // 가로로 잔잔히 흐르는 천 주름
        rect(g, x, y + 6 + (tx % 3), TILE, 1, 'rgba(255,248,228,.16)');
        rect(g, x, y + 13 - (tx % 2), TILE, 1, 'rgba(150,110,66,.10)');
      }

      // 천장 그늘 — 벽 위쪽을 살짝 어둡게
      if (ty === 0) {
        rect(g, x, y, TILE, 3, 'rgba(50,34,22,.22)');
        rect(g, x, y, TILE, 1, 'rgba(20,14,10,.22)');
      }
      // 벽 아래 걸레받이(몰딩) — 두 단으로 도드라지게
      // (🪨 동굴 바위 벽·깊은 광산 암석 벽은 곧은 몰딩 대신 각각의 디테일 페인터가 울퉁불퉁한 돌 밑단을 그립니다)
      if (ty === (scene.wallRows || 3) - 1 && wallStyle !== 'cavewall' && wallStyle !== 'minewall' && wallStyle !== 'minecavewall' && wallStyle !== 'fossilwall') {
        const trim = th.trim || '#a0784f';
        rect(g, x, y + TILE - 9, TILE, 9, trim);
        rect(g, x, y + TILE - 9, TILE, 2, shade(trim, .24));
        rect(g, x, y + TILE - 6, TILE, 1, shade(trim, -.18));
        rect(g, x, y + TILE - 3, TILE, 1, shade(trim, -.28));
        rect(g, x, y + TILE - 2, TILE, 1, 'rgba(255,255,255,.10)');
        rect(g, x, y + TILE - 1, TILE, 1, 'rgba(40,26,16,.42)');
        rect(g, x, y + TILE - 11, TILE, 2, 'rgba(60,40,22,.08)');
      }
      return;
    }

    const floorStyle = th.floorStyle || (ch === 's' ? 'checker' : 'plank');

    if (floorStyle === 'cavefloor' && ch === '~') {
      // 🪨 동굴 물웅덩이 — 짙은 푸른 물, 잔물결, 물가의 밝은 거품 선 (타일이 이어져 하나의 물로 보이게)
      const water = '#244a60';
      rect(g, x, y, TILE, TILE, shade(water, (hash2(tx, ty, 91) - 0.5) * 0.07));
      // 폭포 쪽(위)은 살짝 밝은 물빛, 깊은 곳은 짙게
      rect(g, x, y, TILE, 5, 'rgba(124,188,218,.10)');
      if (hash2(tx, ty, 92) > 0.55) {
        ellipse(g, x + 5 + Math.floor(hash2(tx, ty, 93) * 7), y + 6 + Math.floor(hash2(tx, ty, 94) * 7), 5, 2.2, 'rgba(78,140,174,.24)');
      }
      // 잔물결 — 짧은 가로 획
      rect(g, x + 2 + Math.floor(hash2(tx, ty, 95) * 7), y + 4 + Math.floor(hash2(tx, ty, 96) * 8), 5, 1, 'rgba(176,224,246,.22)');
      rect(g, x + 5 + Math.floor(hash2(tx, ty, 97) * 6), y + 10 + Math.floor(hash2(tx, ty, 98) * 4), 4, 1, 'rgba(176,224,246,.14)');
      // 물가 — 물이 아닌 이웃 타일 쪽에 밝은 거품 선
      if (tileChar(scene, tx, ty - 1) !== '~') { rect(g, x, y, TILE, 2, 'rgba(196,234,252,.55)'); rect(g, x, y + 2, TILE, 1, 'rgba(120,182,216,.35)'); }
      if (tileChar(scene, tx, ty + 1) !== '~') { rect(g, x, y + TILE - 2, TILE, 2, 'rgba(196,234,252,.45)'); rect(g, x, y + TILE - 4, TILE, 1, 'rgba(20,44,62,.35)'); }
      if (tileChar(scene, tx - 1, ty) !== '~') { rect(g, x, y, 2, TILE, 'rgba(196,234,252,.45)'); }
      if (tileChar(scene, tx + 1, ty) !== '~') { rect(g, x + TILE - 2, y, 2, TILE, 'rgba(196,234,252,.45)'); }
      return;
    }

    if (floorStyle === 'plank' || floorStyle === 'darkPlank') {
      // 집·마피아방 — 엇갈린 원목 마루판 (이음새·나뭇결·옹이)
      const dark = floorStyle === 'darkPlank';
      const base = th.floorBase || (dark ? '#6d4b35' : '#c99b6c');
      for (let k = 0; k < 2; k++) {
        const py = y + k * 8;
        const row = ty * 2 + k;
        rect(g, x, py, TILE, 8, shade(base, (hash2(row, 1, 3) - 0.5) * (dark ? 0.16 : 0.10)));
        // 판자 이음새 — 윗면 밝은 선, 아래 짙은 선
        rect(g, x, py, TILE, 1, dark ? 'rgba(22,14,10,.5)' : 'rgba(96,64,42,.28)');
        rect(g, x, py + 1, TILE, 1, dark ? 'rgba(160,116,80,.12)' : 'rgba(255,240,214,.20)');
        rect(g, x, py + 7, TILE, 1, dark ? 'rgba(14,9,7,.34)' : 'rgba(96,64,42,.12)');
        // 나뭇결
        rect(g, x + 1, py + 3 + Math.floor(hash2(row, 2, 5) * 2), TILE - 2, 1,
          dark ? 'rgba(200,150,110,.07)' : 'rgba(120,80,50,.09)');
        // 드문드문 판자 끝 이음 (엇갈린 마루결)
        if (hash2(row, tx, 9) > 0.78) {
          const sx = x + 2 + Math.floor(hash2(row, tx, 11) * 12);
          rect(g, sx, py + 1, 1, 6, dark ? 'rgba(14,9,7,.45)' : 'rgba(76,50,32,.26)');
        }
        // 옹이
        if (hash2(row, tx, 13) > 0.9) {
          const kx = x + 3 + Math.floor(hash2(row, tx, 14) * 9);
          const ky = py + 4;
          ellipse(g, kx, ky, 2, 1.4, dark ? 'rgba(28,18,12,.55)' : 'rgba(120,80,50,.28)');
          ellipse(g, kx, ky, 1.1, 0.8, dark ? 'rgba(56,38,28,.6)' : 'rgba(96,62,40,.32)');
        }
      }
    } else if (floorStyle === 'checker') {
      // 빵집 — 따뜻한 격자 타일
      const base = th.floorBase || '#e3c9a4';
      const alt = shade(base, -0.08);
      for (let k = 0; k < 2; k++) {
        for (let j = 0; j < 2; j++) {
          const darkTile = ((tx * 2 + j) + (ty * 2 + k)) % 2 === 0;
          rect(g, x + j * 8, y + k * 8, 8, 8, darkTile ? alt : base);
        }
      }
      rect(g, x, y + 7, TILE, 1, 'rgba(140,110,80,.20)');
      rect(g, x + 7, y, 1, TILE, 'rgba(140,110,80,.20)');
      // 타일마다 미세한 광과 부스러기
      if (n > 0.72) rect(g, x + 1, y + 1, 5, 1, 'rgba(255,255,255,.16)');
      if (n < 0.07) {
        rect(g, x + 9, y + 9, 2, 1, 'rgba(160,120,80,.22)');
        rect(g, x + 1, y + 10, 1, 1, 'rgba(160,120,80,.18)');
      }
    } else if (floorStyle === 'shopTile') {
      // 잡화점 — 민트가 섞인 작은 사각 타일
      const base = th.floorBase || '#e6d7b4';
      const alt = shade(base, -0.06);
      const mint = shade('#cfe0bf', 0.04);
      rect(g, x, y, TILE, TILE, base);
      rect(g, x, y, 8, 8, alt);
      rect(g, x + 8, y + 8, 8, 8, alt);
      rect(g, x, y + 7, TILE, 1, 'rgba(130,120,88,.18)');
      rect(g, x + 7, y, 1, TILE, 'rgba(130,120,88,.18)');
      if (n > 0.7) rect(g, x + 2, y + 2, 4, 1, 'rgba(255,255,255,.14)');
      if (n < 0.12) rect(g, x + 10, y + 3, 2, 1, 'rgba(150,180,140,.35)');
      if (n > 0.93) rect(g, x + 4, y + 11, 1, 1, mint);
    } else if (floorStyle === 'tile') {
      // 큰 사각 타일 — 네 칸이 맞물린 무늬
      const base = th.floorBase || '#dfe7d5';
      const alt = shade(base, -0.07);
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          rect(g, x + c * 8, y + r * 8, 7, 7, (r + c) % 2 ? base : alt);
        }
      }
      rect(g, x, y + 7, TILE, 1, 'rgba(255,255,255,.30)');
      rect(g, x + 7, y, 1, TILE, 'rgba(255,255,255,.24)');
      if (n > 0.86) rect(g, x + 1, y + 1, 4, 1, 'rgba(255,255,255,.22)');
    } else if (floorStyle === 'marble') {
      // 대리석 — 은은한 결
      const base = th.floorBase || '#e4e2dd';
      rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 61) - 0.5) * 0.05));
      rect(g, x, y + 15, TILE, 1, 'rgba(150,148,140,.22)');
      rect(g, x + 15, y, 1, TILE, 'rgba(150,148,140,.20)');
      line(g, x + 2 + hash2(tx, ty, 62) * 4, y + 2, x + 9 + hash2(tx, ty, 63) * 4, y + 12, 'rgba(160,166,170,.34)');
      if (n > 0.72) line(g, x + 6, y + 4, x + 12, y + 9, 'rgba(184,190,196,.30)');
      if (n > 0.9) rect(g, x + 2, y + 2, 3, 1, 'rgba(255,255,255,.55)');
    } else if (floorStyle === 'carpet') {
      // 보들보들 카펫 — 부드러운 결
      const base = th.floorBase || '#d8bfae';
      rect(g, x, y, TILE, TILE, base);
      rect(g, x, y, TILE, 1, shade(base, .05));
      for (let i = 0; i < 6; i++) {
        const px = x + Math.floor(hash2(tx, ty, 70 + i) * 14);
        const py = y + Math.floor(hash2(tx, ty, 80 + i) * 14);
        rect(g, px, py, 2, 1, shade(base, i % 2 ? -0.05 : 0.05));
      }
    } else if (floorStyle === 'stone') {
      // 자갈 돌바닥 — 불규칙한 돌
      const base = th.floorBase || '#cfc7b4';
      rect(g, x, y, TILE, TILE, shade(base, -0.04));
      for (let i = 0; i < 5; i++) {
        const px = x + 1 + Math.floor(hash2(tx, ty, 90 + i) * 12);
        const py = y + 1 + Math.floor(hash2(tx, ty, 95 + i) * 12);
        ellipse(g, px, py, 1.8, 1.2, i % 2 ? shade(base, 0.10) : shade(base, -0.10));
      }
      rect(g, x, y + 15, TILE, 1, 'rgba(120,112,96,.16)');
    } else if (floorStyle === 'cavefloor') {
      // 🪨 비밀 동굴 바닥 — 축축한 어두운 돌바닥. 자갈·금 간 돌·이끼·물기 얼룩
      const base = th.floorBase || '#3f3f4b';
      rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 101) - 0.5) * 0.10));
      for (let i = 0; i < 4; i++) {
        const px = x + 1 + Math.floor(hash2(tx, ty, 110 + i) * 12);
        const py = y + 1 + Math.floor(hash2(tx, ty, 120 + i) * 12);
        ellipse(g, px, py, 2.0, 1.4, i % 2 ? 'rgba(124,130,154,.20)' : 'rgba(18,18,30,.30)');
      }
      if (hash2(tx, ty, 102) > 0.58) {
        const sx = 2 + Math.floor(hash2(tx, ty, 103) * 8), sy = 2 + Math.floor(hash2(tx, ty, 104) * 6);
        rect(g, x + sx, y + sy, 5, 1, 'rgba(16,16,28,.36)');
        rect(g, x + sx + 2, y + sy + 1, 1, 3, 'rgba(16,16,28,.26)');
        rect(g, x + sx, y + sy - 1, 3, 1, 'rgba(124,130,154,.10)');
      }
      if (hash2(tx, ty, 105) > 0.7) {
        ellipse(g, x + 5 + Math.floor(hash2(tx, ty, 106) * 6), y + 6 + Math.floor(hash2(tx, ty, 107) * 6), 4.4, 2.4, 'rgba(66,116,148,.16)');
      }
      if (hash2(tx, ty, 108) > 0.82) {
        ellipse(g, x + 4 + Math.floor(hash2(tx, ty, 109) * 8), y + 8, 3, 1.8, 'rgba(70,106,80,.34)');
      }
    } else if (floorStyle === 'tentmat') {
      // ⛺ 텐트 안 깔개 — 따뜻한 짚·캔버스 짜임 바닥
      const base = th.floorBase || '#d6b184';
      rect(g, x, y, TILE, TILE, shade(base, (hash2(tx >> 1, ty >> 1, 81) - 0.5) * 0.045));
      for (let i = 0; i < 8; i++) {
        const yy = y + i * 2;
        rect(g, x, yy, TILE, 1, i % 2 ? 'rgba(255,244,220,.07)' : 'rgba(112,78,46,.07)');
      }
      for (let j = 0; j < 4; j++) {
        const xx = x + j * 4 + ((ty % 2) ? 2 : 0);
        if (xx < x + TILE) rect(g, xx, y, 1, TILE, 'rgba(112,78,46,.06)');
      }
    } else if (floorStyle === 'greenhouse') {
      // 🌿 식물 온실 — 밝은 석재·우드 타일 바닥에 온실 햇살 얼룩
      const base = th.floorBase || '#e9e2cf';
      const alt = shade(base, -0.06);
      rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 241) - 0.5) * 0.04));
      rect(g, x, y, 8, 8, alt); rect(g, x + 8, y + 8, 8, 8, alt);
      rect(g, x, y + 7, TILE, 1, 'rgba(140,150,118,.24)');
      rect(g, x + 7, y, 1, TILE, 'rgba(140,150,118,.22)');
      if (n > 0.78) ellipse(g, x + 7 + (hash2(tx, ty, 242) - 0.5) * 6, y + 8, 5.4, 3.2, 'rgba(255,248,204,.34)');
      if (n < 0.10) rect(g, x + 3 + Math.floor(hash2(tx, ty, 243) * 8), y + 4 + Math.floor(hash2(tx, ty, 244) * 8), 2, 1, 'rgba(120,168,110,.36)');
    } else if (floorStyle === 'aquariumfloor') {
      // 🐟 수족관 — 깊은 남회색 돌바닥에 수조에서 흩어지는 물빛 반사
      const base = th.floorBase || '#233a50';
      rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 251) - 0.5) * 0.07));
      rect(g, x, y + 15, TILE, 1, 'rgba(10,20,34,.42)');
      rect(g, x + 15, y, 1, TILE, 'rgba(10,20,34,.3)');
      if (n > 0.52) {
        const rx = x + 2 + Math.floor(hash2(tx, ty, 252) * 6);
        rect(g, rx, y + 3, 6, 1, 'rgba(130,200,226,.16)');
        rect(g, rx + 2, y + 5, 5, 1, 'rgba(130,200,226,.10)');
      }
      if (n > 0.9) rect(g, x + 3, y + 2, 3, 1, 'rgba(196,232,246,.28)');
    } else if (floorStyle === 'minecave') {
      // ⛏️ 깊은 광산 — 거친 흙·자갈 동굴 바닥. 가로줄 없이 고운 흙먼지·잔돌·실금이 흩어진 바닥 (큰 결은 paintMineCaveDetails가 덮어 그려 이음매를 지웁니다)
      const base = th.floorBase || '#3a332c';
      rect(g, x, y, TILE, TILE, shade(base, (hash2(tx >> 1, ty >> 1, 421) - 0.5) * 0.025 + (hash2(tx, ty, 422) - 0.5) * 0.02));
      for (let i = 0; i < 6; i++) {
        const px = x + Math.floor(hash2(tx, ty, 430 + i) * 15);
        const py = y + Math.floor(hash2(tx, ty, 440 + i) * 15);
        rect(g, px, py, 1, 1, i % 2 ? 'rgba(152,132,102,.20)' : 'rgba(10,8,10,.32)');
      }
      if (hash2(tx, ty, 423) > 0.42) {
        const px = x + 1 + Math.floor(hash2(tx, ty, 424) * 11);
        const py = y + 1 + Math.floor(hash2(tx, ty, 425) * 11);
        rect(g, px, py, 2, 1, 'rgba(110,96,78,.6)');
        rect(g, px, py - 1, 1, 1, 'rgba(172,152,122,.34)');
        rect(g, px + 2, py + 1, 1, 1, 'rgba(8,6,8,.36)');
      }
      if (hash2(tx, ty, 426) > 0.87) {
        const sx = x + 2 + Math.floor(hash2(tx, ty, 427) * 5), sy = y + 2 + Math.floor(hash2(tx, ty, 428) * 8);
        rect(g, sx, sy, 4, 1, 'rgba(12,10,12,.34)');
        rect(g, sx + 3, sy + 1, 3, 1, 'rgba(12,10,12,.26)');
      }
    } else if (floorStyle === 'fossilstrata') {
      // 🦴 화석 발굴터 바닥 — 가로 3단 퇴적 지층: 위 황토 흙 → 가운데 붉은 사암 → 아래 깊은 청회 암반 (y 경계 200px · 328px)
      const py = ty * TILE;
      const band = py < 200 ? 1 : (py < 328 ? 2 : 3);
      const base = band === 1 ? '#c49a5e' : (band === 2 ? '#a85943' : '#4f6378');
      rect(g, x, y, TILE, TILE, shade(base, (hash2(tx >> 1, ty >> 1, 451) - 0.5) * 0.05 + (hash2(tx, ty, 452) - 0.5) * 0.03));
      // 퇴적 결 — 가늘게 흐르는 가로 줄
      rect(g, x, y + 4 + Math.floor(hash2(tx, ty, 453) * 4), TILE, 1, band === 3 ? 'rgba(26,36,50,.26)' : 'rgba(90,60,30,.18)');
      if (hash2(tx, ty, 454) > 0.62) rect(g, x + 2 + Math.floor(hash2(tx, ty, 455) * 8), y + 10, 4, 1, band === 3 ? 'rgba(150,176,204,.2)' : 'rgba(240,214,166,.24)');
      // 잔자갈·모래 알갱이
      for (let i = 0; i < 5; i++) {
        const px = x + Math.floor(hash2(tx, ty, 460 + i) * 15);
        const py2 = y + Math.floor(hash2(tx, ty, 465 + i) * 15);
        rect(g, px, py2, 1, 1, i % 2 ? (band === 3 ? 'rgba(30,40,54,.5)' : 'rgba(60,38,20,.34)') : (band === 3 ? 'rgba(160,186,214,.3)' : 'rgba(248,226,180,.32)'));
      }
      if (hash2(tx, ty, 456) > 0.7) {
        const px = x + 1 + Math.floor(hash2(tx, ty, 457) * 10);
        const py3 = y + 1 + Math.floor(hash2(tx, ty, 458) * 11);
        rect(g, px, py3, 2, 1, band === 3 ? 'rgba(118,140,166,.62)' : 'rgba(126,92,58,.58)');
        rect(g, px, py3 - 1, 1, 1, band === 3 ? 'rgba(190,212,236,.4)' : 'rgba(230,204,158,.42)');
      }
      if (hash2(tx, ty, 459) > 0.9) {
        const fx = x + 3 + Math.floor(hash2(tx, ty, 469) * 8), fy2 = y + 3 + Math.floor(hash2(tx, ty, 470) * 8);
        rect(g, fx, fy2, 3, 1, 'rgba(244,232,206,.5)');
        rect(g, fx + 1, fy2 - 1, 1, 3, 'rgba(244,232,206,.42)');
      }
    } else if (floorStyle === 'minefloor') {
      // ⛏️ 박물관 광산존 바닥 — 마른 흙먼지가 앉은 어두운 바위 돌바닥
      const base = th.floorBase || '#3a332c';
      rect(g, x, y, TILE, TILE, shade(base, (hash2(tx, ty, 331) - 0.5) * 0.08));
      for (let i = 0; i < 4; i++) {
        const px = x + 1 + Math.floor(hash2(tx, ty, 340 + i) * 12);
        const py = y + 1 + Math.floor(hash2(tx, ty, 350 + i) * 12);
        ellipse(g, px, py, 2.2, 1.4, i % 2 ? 'rgba(140,124,100,.18)' : 'rgba(10,8,10,.28)');
      }
      rect(g, x, y + 15, TILE, 1, 'rgba(8,6,8,.34)');
      if (hash2(tx, ty, 332) > 0.72) rect(g, x + 3 + Math.floor(hash2(tx, ty, 333) * 8), y + 5 + Math.floor(hash2(tx, ty, 334) * 6), 5, 1, 'rgba(150,132,104,.16)');
      if (hash2(tx, ty, 335) > 0.93) rect(g, x + 4, y + 9, 1, 1, 'rgba(232,200,130,.5)');
    } else if (floorStyle === 'sawdust') {
      // 🪑 공방 바닥 — 나무 마루에 톱밥·나뭇 조각이 흘어져 있는 바닥
      const base = th.floorBase || '#c79a6a';
      for (let k = 0; k < 2; k++) {
        const py = y + k * 8;
        const row = ty * 2 + k;
        rect(g, x, py, TILE, 8, shade(base, (hash2(row, 3, 7) - 0.5) * 0.10));
        rect(g, x, py, TILE, 1, 'rgba(96,64,42,.26)');
        rect(g, x, py + 1, TILE, 1, 'rgba(255,240,214,.18)');
        rect(g, x, py + 7, TILE, 1, 'rgba(96,64,42,.12)');
      }
      for (let i = 0; i < 3; i++) {
        if (hash2(tx, ty, 120 + i) > 0.55) {
          const px = x + 2 + Math.floor(hash2(tx, ty, 130 + i) * 12);
          const py2 = y + 2 + Math.floor(hash2(tx, ty, 140 + i) * 12);
          rect(g, px, py2, 3, 1, 'rgba(230,212,176,.65)');
          rect(g, px + 1, py2 - 1, 1, 1, 'rgba(240,226,196,.55)');
        }
      }
      if (n > 0.93) rect(g, x + 5, y + 9, 5, 1, 'rgba(120,84,52,.35)');
    } else {
      // 사각 타일 (예전 잡화점 바닥과 같은 모양)
      const base = th.floorBase || '#e6d7b4';
      const alt = shade(base, -0.06);
      rect(g, x, y, TILE, TILE, base);
      rect(g, x, y, 8, 8, alt);
      rect(g, x + 8, y + 8, 8, 8, alt);
      rect(g, x, y + 7, TILE, 1, 'rgba(130,120,88,.18)');
      rect(g, x + 7, y, 1, TILE, 'rgba(130,120,88,.18)');
    }
    // 벽 바로 아래 바닥 그늘 (깊은 광산은 paintMineCaveDetails가 울퉁불퉁한 바위 밑단과 함께 그립니다)
    if (above === 'W' && floorStyle !== 'minecave') {
      rect(g, x, y, TILE, 4, 'rgba(50,32,20,.20)');
      rect(g, x, y, TILE, 1, 'rgba(40,26,16,.16)');
    }
  }

  /* ---------------- 🪑 공방 쇼룸 — 셰브론 원목 마루와 우드 웨인스코팅 ---------------- */
  // 넓은 원목 판자를 45°로 물려 깐 셰브론 마루. 톱밥·부스러기 없이 정갈한 쇼룸 바닥.
  function paintChevronFloor(g, world) {
    const W = world.width * TILE;
    const top = (world.wallRows || 3) * TILE;
    const H = world.height * TILE;
    const th = world.theme || {};
    const base = th.floorBase || '#c99a6b';
    const seam = 'rgba(116,76,46,.16)';
    const lit = 'rgba(255,242,218,.10)';
    const band = 11;              // 판자 한 줄의 높이(=마디 폭)
    for (let y = top, n = 0; y < H; y += band, n++) {
      const h = Math.min(band, H - y);
      rect(g, 0, y, W, h, shade(base, (n % 2) ? 0.022 : -0.008));
      // 줄 사이 가로 이음매
      rect(g, 0, y, W, 1, seam);
      rect(g, 0, y + 1, W, 1, lit);
      // 45°로 물린 판자 끝 — 지그재그 이음매
      for (let x = 0; x <= W; x += band * 2) {
        for (let i = 0; i < h; i++) {
          rect(g, x + i, y + h - 1 - i, 1, 1, seam);
          rect(g, x + i + 1, y + h - 1 - i, 1, 1, lit);
          rect(g, x + band + i, y + i, 1, 1, seam);
          rect(g, x + band + i + 1, y + i, 1, 1, lit);
        }
      }
      // 판자마다 아주 옅은 나뭇결
      for (let x = 0; x < W; x += 6) {
        if (hash2(x, y, 73) > 0.72) {
          rect(g, x, y + 2 + Math.floor(hash2(x, y, 74) * (h - 3)), 3, 1, 'rgba(110,72,44,.07)');
        }
      }
    }
    // 벽 바로 아래 바닥 그늘
    rect(g, 0, top, W, 4, 'rgba(50,32,20,.20)');
    rect(g, 0, top, W, 1, 'rgba(40,26,16,.16)');
  }

  // 벽 아래쪽을 따뜻한 원목 널판(웨인스코팅)으로 두르고, 위에는 걸레받이 몰딩을 얹습니다.
  function paintShowroomWainscot(g, world) {
    const W = world.width * TILE;
    const top = (world.wallRows || 3) * TILE;   // 바닥이 시작하는 줄
    const panel = top - 8;                       // 몰딩 위쪽까지가 널판
    const wood = '#b98a5f';
    rect(g, 0, panel, W, top - panel, wood);
    for (let px = 0; px < W; px += 16) {
      rect(g, px, panel, 1, top - panel, 'rgba(92,58,36,.24)');
      rect(g, px + 1, panel, 1, top - panel, 'rgba(255,238,208,.10)');
      rect(g, px + 8, panel + 4, 1, 1, 'rgba(92,58,36,.12)');
      rect(g, px + 5, panel + 3, 6, 1, 'rgba(255,240,214,.06)');
    }
    // 널판 위 가로대(몰딩) — 밝은 윗면과 그늘진 아랫면
    rect(g, 0, panel - 4, W, 4, '#8f6242');
    rect(g, 0, panel - 4, W, 1, '#c99a6b');
    rect(g, 0, panel - 1, W, 1, 'rgba(48,30,18,.38)');
  }

  /* ---------------- ⛺ 캠핑장 텐트 안 — 캔버스 천막 벽과 짜임 깔개 ---------------- */
  // 바닥 전체에 캔버스 이음 솔기·바느질 땀·벽 그늘을 입힙니다.
  function paintTentFloor(g, world) {
    const W = world.width * TILE, H = world.height * TILE;
    const top = (world.wallRows || 3) * TILE;
    // 2칸(32px)마다 캔버스 깔개를 이은 굵은 천 조각 솔기
    for (let x = 32; x < W; x += 32) {
      rect(g, x, top, 1, H - top, 'rgba(112,78,46,.16)');
      rect(g, x + 1, top, 1, H - top, 'rgba(255,246,224,.14)');
      for (let y = top + 3; y < H; y += 6) rect(g, x - 2, y, 3, 1, 'rgba(112,78,46,.18)');
    }
    // 벽 바로 아래 그늘
    const sh = g.createLinearGradient(0, top, 0, top + 12);
    sh.addColorStop(0, 'rgba(70,44,22,.22)');
    sh.addColorStop(1, 'rgba(70,44,22,0)');
    g.fillStyle = sh;
    g.fillRect(0, top, W, 12);
    // 바닥 둘레의 바느질 테두리
    rect(g, 0, H - 6, W, 1, 'rgba(112,78,46,.20)');
    for (let x = 2; x < W; x += 8) rect(g, x, H - 5, 4, 1, 'rgba(255,244,220,.28)');
    // 바닥 가운데 은은한 밝은 결
    for (let i = 0; i < 44; i++) {
      const px = Math.floor(hash2(i, 5, 91) * W);
      const py = top + 6 + Math.floor(hash2(i, 8, 93) * (H - top - 12));
      rect(g, px, py, 3, 1, 'rgba(255,244,220,.10)');
    }
  }

  // 캔버스 천막 벽 위에 젖힌 문단 자락·노끈·만국기와 알전구 가랜드를 그립니다.
  function paintTentWall(g, world) {
    const W = world.width * TILE;
    const top = (world.wallRows || 3) * TILE;
    // 무대 위 천장 그늘
    const shTop = g.createLinearGradient(0, 0, 0, 11);
    shTop.addColorStop(0, 'rgba(90,60,32,.30)');
    shTop.addColorStop(1, 'rgba(90,60,32,0)');
    g.fillStyle = shTop;
    g.fillRect(0, 0, W, 11);
    // 바닥과 만나는 맨 아래 — 말아 올린 캔버스 단(집 걸레받이 대신)
    rect(g, 0, top - 12, W, 12, '#c19463');
    rect(g, 0, top - 12, W, 2, '#dfb98a');
    rect(g, 0, top - 4, W, 1, 'rgba(96,62,34,.24)');
    rect(g, 0, top - 1, W, 1, 'rgba(60,36,16,.36)');
    for (let x = 4; x < W; x += 12) {
      rect(g, x, top - 8, 6, 1, 'rgba(96,62,34,.30)');
      rect(g, x + 2, top - 6, 6, 1, 'rgba(255,240,214,.25)');
    }
    // 양쪽 가장자리 — 젖혀 묶어 둔 천막 문단 자락
    [[0, 1], [W, -1]].forEach(function (sd) {
      const x0 = sd[0], d = sd[1];
      for (let y = 0; y < top - 12; y++) {
        const pinch = Math.exp(-Math.pow((y - 25) / 8, 2));
        const w = Math.round(14 - pinch * 8);
        const sx = d > 0 ? x0 : x0 - w;
        rect(g, sx, y, w, 1, '#d79162');
        rect(g, sx + (d > 0 ? 0 : w - 1), y, 1, 1, '#b9744a');
        rect(g, sx + (d > 0 ? w - 2 : 1), y, 1, 1, '#efb98f');
        if (y % 5 === 0) rect(g, sx + 3, y, Math.max(1, w - 6), 1, 'rgba(120,60,30,.20)');
      }
      // 묶은 노끈
      const bx = d > 0 ? x0 : x0 - 9;
      rect(g, bx, 23, 9, 4, '#f0dfb8');
      rect(g, bx, 23, 9, 1, '#fff6de');
      rect(g, bx + 2, 23, 1, 4, 'rgba(120,84,44,.5)');
      rect(g, bx + 6, 23, 1, 4, 'rgba(120,84,44,.5)');
    });
    // 처진 두 줄 — 만국기 깃발과 따뜻한 알전구가 번갈아 달렸어요
    const swagY = function (x, a, b) {
      const k = (x - (a + b) / 2) / ((b - a) / 2);
      return 8 + 11 * (1 - k * k);
    };
    [[12, 96], [96, 180]].forEach(function (ab, si) {
      const a = ab[0], b = ab[1];
      for (let x = a; x <= b; x++) rect(g, x, Math.round(swagY(x, a, b)), 1, 1, '#7d5c3f');
      const cols = ['#d97a4e', '#f3d38a', '#8fb39a', '#f2a8bd', '#e8d5b0'];
      for (let i = 0, x = a + 7; x <= b - 7; x += 10, i++) {
        const wy = Math.round(swagY(x, a, b));
        const col = cols[(i + si) % cols.length];
        poly(g, [[x - 3, wy + 1], [x + 3, wy + 1], [x, wy + 8]], col);
        rect(g, x - 3, wy + 1, 7, 1, 'rgba(60,36,18,.28)');
        rect(g, x - 1, wy + 3, 2, 1, 'rgba(255,255,255,.30)');
      }
      // 알전구 — 깃발 사이사이 따뜻한 점
      for (let x = a + 2; x < b; x += 10) {
        const wy = Math.round(swagY(x, a, b));
        rect(g, x, wy + 1, 2, 3, '#ffe6a0');
        rect(g, x, wy + 1, 1, 2, '#fffbe6');
        rect(g, x - 1, wy + 4, 4, 1, 'rgba(255,196,110,.35)');
      }
    });
  }

  /* ---------------- 🪨 비밀 동굴 — 위쪽 바위 벽의 동굴 아귀·종유석·돌 밑단 ---------------- */
  // 바닥 타일을 다 그린 뒤 마무리로 입힙니다. 가운데(cx)에 폭포가 쏟아지는 새카만 아귀를 내고,
  // 양옆 벽에는 종유석(뚝뚝 물방울)과 울퉁불퉁한 돌 밑단을 그립니다.
  // 2026-12-19 — 동굴이 40×44로 커지면서 아귀도 그에 맞춰 넓히고(폭 140px) 벽 밑단까지 깊게 뚫었습니다.
  function paintCaveDetails(g, world) {
    const W = world.width * TILE, wallH = (world.wallRows || 6) * TILE;
    const cx = Math.round(W / 2);
    const mouthW = 140, mouthTop = 6, mouthH = wallH - 10;
    const rx = mouthW / 2, ry = mouthH / 2, my = mouthTop + ry;
    // 동굴 아귀 — 폭포가 쏟아지는 어두운 틈 (위 벽 가운데)
    ellipse(g, cx, my, rx, ry, '#131420');
    rect(g, cx - rx, mouthTop, mouthW, ry, '#131420');
    // 안쪽 더 깊은 어둠 — 아래로 갈수록 푸른 물안개가 살짝 섞입니다
    const deep = g.createLinearGradient(0, 0, 0, wallH);
    deep.addColorStop(0, 'rgba(3,5,10,.95)');
    deep.addColorStop(0.66, 'rgba(9,15,26,.62)');
    deep.addColorStop(1, 'rgba(40,78,100,.28)');
    g.fillStyle = deep;
    g.fillRect(cx - rx + 5, 0, mouthW - 10, wallH - 4);
    // 아귀 테두리 바위 — 밝은 모서리의 두툼한 돌 (반원을 따라)
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * (i + 0.5) / 16;
      const bx = Math.round(cx - Math.cos(a) * (rx + 3));
      const by = Math.round(my - Math.sin(a) * (ry + 2));
      ellipse(g, bx, by, 6, 5.2, i % 2 ? '#3a3c50' : '#2f3142');
      rect(g, bx - 2, by - 3, 3, 1, 'rgba(170,184,214,.28)');
      rect(g, bx - 2, by + 3, 4, 1, 'rgba(10,10,18,.40)');
    }
    // 아귀 좌우 기둥 돌 — 벽 밑단까지 이어지는 두툼한 돌기둥
    [-1, 1].forEach(function (sgn) {
      const px = Math.round(cx + sgn * (rx + 4));
      for (let k = 0; k < 5; k++) {
        const py = Math.round(my - 4 + k * 8);
        ellipse(g, px + (k % 2 ? 1 : -1), py, 6.4, 4.6, k % 2 ? '#333547' : '#3c3e52');
        rect(g, px - 3, py - 2, 3, 1, 'rgba(176,190,220,.22)');
        rect(g, px - 3, py + 2, 5, 1, 'rgba(10,10,18,.34)');
      }
    });
    // 종유석 — 위쪽 벽에서 뾰족하게 내려온 돌들 (아귀 양옆)
    for (let i = 0; i < 46; i++) {
      const hx = Math.floor(hash2(i, 1, 301) * (W - 14)) + 7;
      if (hx > cx - 86 && hx < cx + 86) continue;
      const len = 12 + Math.floor(hash2(i, 2, 302) * 24);
      const hw = 2 + Math.floor(hash2(i, 3, 303) * 3);
      poly(g, [[hx - hw, 0], [hx + hw, 0], [hx, len]], i % 3 === 0 ? '#383a4e' : '#2b2d3d');
      rect(g, hx - hw + 1, 0, 1, Math.max(2, len - 4), 'rgba(156,170,204,.24)');
      rect(g, hx, len - 1, 1, 1, 'rgba(190,224,246,.40)');   // 맺힌 물방울
    }
    // 벽 아래쪽 — 물기 번진 어두운 띠
    const wet = g.createLinearGradient(0, wallH - 22, 0, wallH);
    wet.addColorStop(0, 'rgba(8,10,18,0)');
    wet.addColorStop(1, 'rgba(8,10,18,.42)');
    g.fillStyle = wet;
    g.fillRect(0, wallH - 22, W, 22);
    // 벽 아래 자갈 밑단 — 곧은 몰딩 대신 울퉁불퉁한 돌 부스러기
    for (let x = 0; x < W; x += 5) {
      if (x > cx - rx - 6 && x < cx + rx + 6) continue;
      const h = 3 + Math.floor(hash2(x, 7, 311) * 8);
      rect(g, x, wallH - h, 5, h, hash2(x, 8, 312) > 0.5 ? '#2e3040' : '#383a4c');
      rect(g, x, wallH - h, 5, 1, 'rgba(146,156,188,.22)');
    }
    // 안쪽 바위벽(통로가 좁아지는 곳) — 벽이 바닥 위로 솟은 것처럼 가장자리에 그늘을 드리웁니다
    const map = world.map || [];
    const band = world.wallRows || 6;
    for (let ty = band; ty < world.height; ty++) {
      const row = map[ty] || '';
      for (let tx = 0; tx < world.width; tx++) {
        if (row.charAt(tx) !== 'W') continue;
        const px = tx * TILE, py = ty * TILE;
        const up = ty > 0 ? (map[ty - 1] || '').charAt(tx) : 'W';
        const dn = ty < world.height - 1 ? (map[ty + 1] || '').charAt(tx) : 'W';
        const lf = tx > 0 ? row.charAt(tx - 1) : 'W';
        const rt = tx < world.width - 1 ? row.charAt(tx + 1) : 'W';
        // 벽 가장자리 — 바닥 쪽으로 삐죽삐죽한 돌 밑단과 그늘 (넓은 바위 덩어리가 판때기처럼 보이지 않게)
        if (up !== 'W' && up !== '~') {
          for (let i = 0; i < TILE; i += 4) {
            const h = 2 + Math.floor(hash2(tx * 16 + i, ty, 341) * 5);
            rect(g, px + i, py + 4 - h, 4, h, hash2(tx, i, 342) > 0.5 ? '#2f3143' : '#393b4e');
            rect(g, px + i, py + 4 - h, 4, 1, 'rgba(152,164,196,.20)');
          }
          rect(g, px, py + 4, TILE, 4, 'rgba(6,6,14,.42)');
        }
        if (dn !== 'W' && dn !== '~') {
          for (let i = 0; i < TILE; i += 4) {
            const h = 2 + Math.floor(hash2(tx * 16 + i, ty, 343) * 6);
            rect(g, px + i, py + TILE - h, 4, h, hash2(tx, i, 344) > 0.5 ? '#2e3040' : '#383a4c');
            rect(g, px + i, py + TILE - h, 4, 1, 'rgba(150,162,192,.22)');
          }
          rect(g, px, py + TILE - 7, TILE, 7, 'rgba(6,6,14,.50)');
        }
        if (lf !== 'W' && lf !== '~') {
          for (let i = 0; i < TILE; i += 4) {
            const w = 2 + Math.floor(hash2(tx, ty * 16 + i, 345) * 4);
            rect(g, px, py + i, w, 4, hash2(tx, i, 346) > 0.5 ? '#2f3143' : '#393b4e');
            rect(g, px + w - 1, py + i, 1, 4, 'rgba(150,162,192,.18)');
          }
          rect(g, px, py, 5, TILE, 'rgba(6,6,14,.44)');
        }
        if (rt !== 'W' && rt !== '~') {
          for (let i = 0; i < TILE; i += 4) {
            const w = 2 + Math.floor(hash2(tx, ty * 16 + i, 347) * 4);
            rect(g, px + TILE - w, py + i, w, 4, hash2(tx, i, 348) > 0.5 ? '#2f3143' : '#393b4e');
            rect(g, px + TILE - w, py + i, 1, 4, 'rgba(150,162,192,.18)');
          }
          rect(g, px + TILE - 5, py, 5, TILE, 'rgba(6,6,14,.44)');
        }
      }
    }
  }

  /* ---------------- ⛏️ 깊은 광산 — 정통 탄광·폐광 동굴 바닥·암벽 디테일 (2026-12-29 ?v=20261229h) ---------------- */
  // 타일 바탕 위에 한 장으로 덮어 그리는 큰 결:
  //  · 바닥: 큰 흙 얼룩·자갈 깔린 자리·반쯤 박힌 바위·갈라진 실금 — 타일 이음매가 안 보이게 은은하게 이어 그립니다
  //  · 암벽: 묵직한 큰 바위 덩어리, 암벽 틈의 철(주황)·금(노랑)·청록(구리) 광맥 빛줄기, 천장 그늘
  //  · 벽과 바닥 경계: 울퉁불퉁한 바위 밑단 + 바닥에 드리운 그늘
  function paintMineCaveDetails(g, world) {
    const W = world.width * TILE, H = world.height * TILE;
    const wallH = (world.wallRows || 5) * TILE;   // 80px — 위쪽 암벽이 끝나고 바닥이 시작하는 줄
    const map = world.map || [];
    const isFloor = function (px, py) {
      const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
      const row = map[ty];
      return !!(row && row.charAt(tx) === 'w');
    };
    const rand = function (a, b, c) { return hash2(a, b, c); };

    // ── ① 바닥 — 큰 흙 얼룩 (아주 옅은 밝/어둠 점박이를 흩뿌려 타일 반복을 지움)
    for (let i = 0; i < 26; i++) {
      const cx = 44 + rand(i, 1, 601) * (W - 88);
      const cy = wallH + 12 + rand(i, 2, 602) * (H - wallH - 42);
      if (!isFloor(cx, cy)) continue;
      const rx = 14 + rand(i, 3, 603) * 26, ry = 8 + rand(i, 4, 604) * 14;
      const light = rand(i, 5, 605) > 0.5;
      for (let k = 0; k < 42; k++) {
        const a = rand(i * 31 + k, 6, 606) * Math.PI * 2;
        const rr = Math.sqrt(rand(i * 31 + k, 7, 607));
        const px = Math.round(cx + Math.cos(a) * rr * rx);
        const py = Math.round(cy + Math.sin(a) * rr * ry);
        if (!isFloor(px, py)) continue;
        const big = rand(i * 31 + k, 8, 608) > 0.72;
        rect(g, px, py, big ? 2 : 1, 1, light ? 'rgba(126,104,80,.17)' : 'rgba(10,8,10,.22)');
      }
    }
    // ── ② 바닥 — 모래·잔돌이 깔린 자리 (작은 자갈 무더기)
    for (let i = 0; i < 34; i++) {
      const cx = 40 + rand(i, 11, 611) * (W - 80);
      const cy = wallH + 10 + rand(i, 12, 612) * (H - wallH - 30);
      if (!isFloor(cx, cy)) continue;
      const n = 5 + Math.floor(rand(i, 13, 613) * 9);
      for (let k = 0; k < n; k++) {
        const px = Math.round(cx + (rand(i * 17 + k, 14, 614) - 0.5) * 26);
        const py = Math.round(cy + (rand(i * 17 + k, 15, 615) - 0.5) * 12);
        if (!isFloor(px, py)) continue;
        const w = rand(i * 17 + k, 16, 616) > 0.6 ? 2 : 1;
        rect(g, px, py, w, 1, 'rgba(104,90,72,.72)');
        if (w === 2) rect(g, px, py + 1, 2, 1, 'rgba(8,6,8,.36)');
        if (rand(i * 17 + k, 17, 617) > 0.55) rect(g, px, py - 1, 1, 1, 'rgba(176,156,124,.42)');
      }
    }
    // ── ③ 바닥 — 반쯤 박힌 돌덩이
    for (let i = 0; i < 16; i++) {
      const cx = 52 + rand(i, 21, 621) * (W - 104);
      const cy = wallH + 16 + rand(i, 22, 622) * (H - wallH - 40);
      if (!isFloor(cx, cy) || !isFloor(cx - 10, cy) || !isFloor(cx + 10, cy)) continue;
      const rx = 4 + rand(i, 23, 623) * 4, ry = 2.4 + rand(i, 24, 624) * 2;
      ellipse(g, cx, cy + 1, rx + 1, ry + 1, 'rgba(8,6,8,.34)');
      ellipse(g, cx, cy, rx, ry, rand(i, 25, 625) > 0.5 ? '#51473a' : '#4a4137');
      ellipse(g, cx - 1, cy - 1, rx * 0.6, ry * 0.55, '#6b5d4a');
      rect(g, Math.round(cx - rx * 0.5), Math.round(cy - ry), Math.max(2, Math.round(rx * 0.7)), 1, 'rgba(190,168,132,.36)');
    }
    // ── ④ 바닥 — 갈라진 실금 (꺾인 도트 선 + 옆면 하이라이트)
    for (let i = 0; i < 12; i++) {
      let px = Math.round(46 + rand(i, 31, 631) * (W - 92));
      let py = Math.round(wallH + 14 + rand(i, 32, 632) * (H - wallH - 34));
      let dir = rand(i, 33, 633) > 0.5 ? 1 : -1;
      const segs = 3 + Math.floor(rand(i, 34, 634) * 3);
      for (let s = 0; s < segs; s++) {
        const len = 4 + Math.floor(rand(i * 7 + s, 35, 635) * 6);
        if (!isFloor(px, py) || !isFloor(px + len * dir, py)) break;
        rect(g, Math.min(px, px + len * dir), py, len, 1, 'rgba(10,8,10,.46)');
        rect(g, Math.min(px, px + len * dir), py + 1, len - 1, 1, 'rgba(146,126,98,.16)');
        px += len * dir;
        py += rand(i * 7 + s, 36, 636) > 0.5 ? 1 : -1;
        dir = -dir;
      }
    }

    // ── ⑤ 위쪽 암벽 — 큰 바위 덩어리 음영 (봉인 문 자리 244..332px는 비움)
    for (let i = 0; i < 16; i++) {
      const bx = 20 + rand(i, 41, 641) * (W - 40);
      if (bx > 244 && bx < 332) continue;
      const by = 8 + rand(i, 42, 642) * (wallH - 24);
      const rx = 12 + rand(i, 43, 643) * 14, ry = 5 + rand(i, 44, 644) * 6;
      ellipse(g, bx, by, rx, ry, 'rgba(8,6,8,.20)');
      ellipse(g, bx - 2, by - 1.6, rx * 0.66, ry * 0.56, 'rgba(118,102,82,.13)');
      rect(g, Math.round(bx - rx * 0.55), Math.round(by - ry), Math.round(rx * 0.92), 1, 'rgba(190,166,130,.18)');
      rect(g, Math.round(bx - rx * 0.5), Math.round(by + ry), Math.round(rx), 2, 'rgba(6,5,7,.26)');
    }
    // 좌우 옆 암벽의 큰 바위 결
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 0 : 1;
      const bx = side ? W - 16 : 16;
      const by = wallH + 10 + rand(i, 51, 651) * (H - wallH - 30);
      const rx = 8 + rand(i, 52, 652) * 6, ry = 8 + rand(i, 53, 653) * 8;
      ellipse(g, bx, by, rx, ry, 'rgba(8,6,8,.20)');
      ellipse(g, bx - 1, by - 2, rx * 0.66, ry * 0.6, 'rgba(118,102,82,.12)');
    }

    // ── ⑥ 암벽 틈 광맥 빛줄기 — 철(주황)·금(노랑)·청록(구리) (은은한 발광 · 바위 금을 타고 꺾이며 번지는 가닥)
    const veins = [
      { x: 40, y: 24, len: 24, dir: 1, col: '#c9803c', hi: '#ffd492', glow: 'rgba(255,170,90,' },
      { x: 108, y: 50, len: 22, dir: 1, col: '#d8a63c', hi: '#ffe89c', glow: 'rgba(255,214,110,' },
      { x: 186, y: 28, len: 20, dir: 1, col: '#3fa79a', hi: '#93e8da', glow: 'rgba(110,230,214,' },
      { x: 348, y: 26, len: 22, dir: 1, col: '#c9803c', hi: '#ffd492', glow: 'rgba(255,170,90,' },
      { x: 416, y: 52, len: 22, dir: 1, col: '#d8a63c', hi: '#ffe89c', glow: 'rgba(255,214,110,' },
      { x: 480, y: 30, len: 24, dir: 1, col: '#3fa79a', hi: '#93e8da', glow: 'rgba(110,230,214,' },
      { x: 15, y: 112, len: 26, dir: 1, col: '#3fa79a', hi: '#93e8da', glow: 'rgba(110,230,214,' },
      { x: 14, y: 252, len: 24, dir: 1, col: '#c9803c', hi: '#ffd492', glow: 'rgba(255,170,90,' },
      { x: 18, y: 352, len: 22, dir: 1, col: '#d8a63c', hi: '#ffe89c', glow: 'rgba(255,214,110,' },
      { x: W - 16, y: 132, len: 26, dir: 1, col: '#d8a63c', hi: '#ffe89c', glow: 'rgba(255,214,110,' },
      { x: W - 14, y: 282, len: 24, dir: 1, col: '#3fa79a', hi: '#93e8da', glow: 'rgba(110,230,214,' },
      { x: W - 18, y: 382, len: 22, dir: 1, col: '#c9803c', hi: '#ffd492', glow: 'rgba(255,170,90,' }
    ];
    veins.forEach(function (v) {
      const vertical = v.x < 40 || v.x > W - 40;
      const yMax = vertical ? H - 20 : wallH - 4;
      let px = v.x, py = v.y;
      for (let s = 0; s < v.len; s++) {
        const r = rand(v.x + s * 3, v.y, 661);
        if (vertical) py += 1; else px += v.dir;
        if (r > 0.62) { if (vertical) px += (r > 0.81 ? 1 : -1); else py += (r > 0.81 ? 1 : -1); }
        if (px < 3 || px > W - 4 || py < 6 || py > yMax) continue;
        // 광맥을 감싼 바위 금 (어두운 틈)
        rect(g, px - 1, py, 3, 1, 'rgba(8,6,8,.5)');
        rect(g, px, py - 1, 1, 3, 'rgba(8,6,8,.32)');
        // 은은한 발광
        g.fillStyle = v.glow + '0.10)';
        g.fillRect(px - 2, py - 2, 5, 5);
        // 1px 광맥 가닥 + 반짝임
        rect(g, px, py, 1, 1, v.col);
        if (rand(v.x + s * 5, v.y, 662) > 0.55) rect(g, px + 1, py, 1, 1, v.col);
        if (rand(v.x + s * 7, v.y, 663) > 0.5) rect(g, px, py, 1, 1, v.hi);
        if (rand(v.x + s * 11, v.y, 664) > 0.9) rect(g, px, py - 1, 1, 1, '#fff6dc');
      }
      // 광맥 둘레 바위에 박힌 광석 가루
      for (let k = 0; k < 6; k++) {
        const sx = Math.round(v.x + (rand(v.x + k, v.y, 665) - 0.5) * 22 + (vertical ? 0 : v.len * 0.5 * v.dir));
        const sy = Math.round(v.y + (rand(v.x + k, v.y, 666) - 0.5) * 18 + (vertical ? v.len * 0.5 : 0));
        if (sx < 3 || sx > W - 4 || sy < 6 || sy > yMax) continue;
        rect(g, sx, sy, 1, 1, v.hi);
      }
    });

    // ── ⑦ 천장 그늘 — 위쪽 벽을 몇 단으로 나눠 어둡게 (도트 느낌)
    rect(g, 0, 0, W, 8, 'rgba(6,5,8,.42)');
    rect(g, 0, 8, W, 10, 'rgba(6,5,8,.24)');
    rect(g, 0, 18, W, 10, 'rgba(6,5,8,.12)');
    rect(g, 0, 28, W, 10, 'rgba(6,5,8,.06)');

    // ── ⑧ 벽과 바닥 경계 — 울퉁불퉁한 바위 밑단 + 바닥 그늘
    for (let x = 0; x < W; x += 4) {
      const h = 2 + Math.floor(rand(Math.floor(x / 4), 7, 671) * 6);
      const tone = rand(Math.floor(x / 4), 8, 672) > 0.5 ? '#2e2823' : '#38312a';
      rect(g, x, wallH - h, 4, h, tone);
      rect(g, x, wallH - h, 4, 1, 'rgba(158,134,102,.24)');
      rect(g, x, wallH, 4, h + 3, 'rgba(6,5,8,.30)');
    }
    // 왼쪽·오른쪽 옆 암벽 밑단 (바닥 쪽으로 삐죽)
    for (let y = wallH; y < H; y += 4) {
      const w = 2 + Math.floor(rand(1, Math.floor(y / 4), 673) * 5);
      rect(g, 32 - w, y, w, 4, rand(Math.floor(y / 4), 9, 674) > 0.5 ? '#2e2823' : '#38312a');
      rect(g, 32 - w, y, 1, 4, 'rgba(158,134,102,.20)');
      rect(g, 32, y, w + 3, 4, 'rgba(6,5,8,.30)');
      const w2 = 2 + Math.floor(rand(2, Math.floor(y / 4), 675) * 5);
      rect(g, W - 32, y, w2, 4, rand(Math.floor(y / 4), 10, 676) > 0.5 ? '#2e2823' : '#38312a');
      rect(g, W - 32, y, 1, 4, 'rgba(158,134,102,.20)');
      rect(g, W - 32 - w2 - 3, y, w2 + 3, 4, 'rgba(6,5,8,.30)');
    }
    // 아래쪽 암벽 밑단 (바닥 위로 삐죽 올라온 바위 + 그늘)
    for (let x = 0; x < W; x += 4) {
      const h = 2 + Math.floor(rand(Math.floor(x / 4), 11, 677) * 5);
      rect(g, x, H - 16 - h, 4, h, rand(Math.floor(x / 4), 12, 678) > 0.5 ? '#2e2823' : '#38312a');
      rect(g, x, H - 16 - h, 4, 1, 'rgba(158,134,102,.22)');
      rect(g, x, H - 16 - h - 3, 4, 3, 'rgba(6,5,8,.26)');
    }
  }

  /* ---------------- ☀️ 숨겨진 낙원 — 화창한 낮 정원 바닥 (2026-12-22 낮 리뉴얼) ---------------- */
  // 맑은 파란 하늘과 뭉게구름·햇살(0~6행), 밝은 석조 테라스와 싱그러운 초록 풀밭·판석 길,
  // 에메랄드빛 낮 연못, 꽃 피는 울타리 숲을 한 장의 바닥 그림으로 그립니다.
  function paintSunHedge(g, tx, ty, map, W, H) {
    const x = tx * TILE, y = ty * TILE;
    const n = hash2(tx, ty, 971);
    // 싱그러운 초록 울타리 바탕
    rect(g, x, y, TILE, TILE, n > 0.5 ? '#3a9a56' : '#32904f');
    // 햇빛 받은 잎 덩어리
    for (let i = 0; i < 6; i++) {
      const lx = x + 2 + Math.floor(hash2(tx, ty, 972 + i) * 11);
      const ly = y + 2 + Math.floor(hash2(tx, ty, 982 + i) * 11);
      ellipse(g, lx, ly, 3.2 + hash2(tx, ty, 992 + i) * 2, 2.2 + hash2(tx, ty, 1002 + i) * 1.6,
        i % 3 === 0 ? '#57bd68' : (i % 3 === 1 ? '#46aa5c' : '#71cf7a'));
      if (hash2(tx, ty, 1012 + i) > 0.58) rect(g, lx - 1, ly - 2, 2, 1, 'rgba(196,246,170,.55)');
    }
    // 드문드문 핀 파스텔 꽃봉오리
    if (hash2(tx, ty, 1021) > 0.68) {
      const fx = x + 2 + Math.floor(hash2(tx, ty, 1022) * 12), fy = y + 2 + Math.floor(hash2(tx, ty, 1023) * 12);
      const k = hash2(tx, ty, 1025);
      rect(g, fx, fy, 1, 1, k > 0.66 ? '#fff2a8' : (k > 0.33 ? '#ffcde2' : '#ffffff'));
    }
    // 안쪽(풀밭·길)과 맞닿은 면으로 덩굴과 잎·파스텔 꽃이 기어나옵니다
    const at = function (dx, dy) { const r = map[ty + dy]; return r ? r.charAt(tx + dx) : 'W'; };
    const open = function (c) { return c === 'm' || c === 'p'; };
    if (open(at(0, 1))) {
      for (let i = 0; i < TILE; i += 3) {
        const h = 2 + Math.floor(hash2(tx * 16 + i, ty, 1031) * 5);
        rect(g, x + i, y + TILE - h, 3, h, hash2(tx, i, 1032) > 0.5 ? '#42a459' : '#57bd68');
        rect(g, x + i, y + TILE - h, 3, 1, 'rgba(196,240,160,.55)');
      }
      const vx = x + 3 + Math.floor(hash2(tx, ty, 1033) * 9);
      rect(g, vx, y + TILE, 1, 4 + Math.floor(hash2(tx, ty, 1034) * 4), '#2f8f4b');
      rect(g, vx - 1, y + TILE + 2, 1, 1, '#6fcf7a'); rect(g, vx + 1, y + TILE + 4, 1, 1, '#6fcf7a');
      const fk = hash2(tx, ty, 1036);
      if (hash2(tx, ty, 1035) > 0.5) rect(g, vx + (fk > 0.5 ? 1 : -1), y + TILE + 6, 1, 1, fk > 0.66 ? '#ffc2dc' : (fk > 0.33 ? '#fff0a0' : '#ffffff'));
    }
    if (open(at(0, -1))) for (let i = 0; i < TILE; i += 4) rect(g, x + i, y, 4, 2, 'rgba(26,86,52,.30)');
    if (open(at(1, 0))) {
      for (let i = 0; i < TILE; i += 3) {
        const w = 2 + Math.floor(hash2(tx, ty * 16 + i, 1041) * 4);
        rect(g, x + TILE - w, y + i, w, 3, hash2(tx, i, 1042) > 0.5 ? '#42a459' : '#57bd68');
        rect(g, x + TILE - w, y + i, 1, 3, 'rgba(196,240,160,.5)');
      }
      const vy = y + 2 + Math.floor(hash2(tx, ty, 1043) * 10);
      rect(g, x + TILE, vy, 4, 1, '#2f8f4b');
      rect(g, x + TILE + 2, vy - 1, 1, 1, '#6fcf7a'); rect(g, x + TILE + 4, vy + 1, 1, 1, '#6fcf7a');
      if (hash2(tx, ty, 1045) > 0.5) rect(g, x + TILE + 5, vy, 1, 1, hash2(tx, ty, 1046) > 0.5 ? '#fff0a0' : '#ffc2dc');
    }
    if (open(at(-1, 0))) for (let i = 0; i < TILE; i += 4) rect(g, x, y + i, 2, 4, 'rgba(26,86,52,.26)');
  }
  function paintSunGrass(g, tx, ty) {
    const x = tx * TILE, y = ty * TILE;
    const n = hash2(tx, ty, 1051);
    // 햇살 받은 싱그러운 잔디 — 밝은 연두~초록
    const base = shade('#86d268', (hash2(tx >> 1, ty >> 1, 1052) - 0.5) * 0.05 + (n - 0.5) * 0.055);
    rect(g, x, y, TILE, TILE, base);
    if (hash2(tx, ty, 1053) > 0.5) ellipse(g, x + 4 + Math.floor(hash2(tx, ty, 1054) * 8), y + 5 + Math.floor(hash2(tx, ty, 1055) * 7), 4.4, 2.6, 'rgba(190,238,140,.30)');
    if (hash2(tx, ty, 1056) > 0.7) ellipse(g, x + 3 + Math.floor(hash2(tx, ty, 1057) * 9), y + 7 + Math.floor(hash2(tx, ty, 1058) * 6), 3.6, 2, 'rgba(54,128,64,.20)');
    // 풀잎 — 햇빛에 노랗게 밝은 풀결
    for (let i = 0; i < 4; i++) {
      if (hash2(tx, ty, 1060 + i) < 0.34) continue;
      const gx = x + 1 + Math.floor(hash2(tx, ty, 1070 + i) * 13);
      const gy = y + 4 + Math.floor(hash2(tx, ty, 1080 + i) * 10);
      const gh = 2 + Math.floor(hash2(tx, ty, 1090 + i) * 3);
      rect(g, gx, gy, 1, gh, i % 2 ? '#5cae4c' : '#4b9e46');
      rect(g, gx + 1, gy - 1, 1, 1, i % 2 ? '#b6ea8a' : '#9fe07a');
    }
    // 클로버·풀꽃 — 드물게 아주 작은 밝은 점
    if (hash2(tx, ty, 1101) > 0.72) rect(g, x + 2 + Math.floor(hash2(tx, ty, 1102) * 12), y + 2 + Math.floor(hash2(tx, ty, 1103) * 12), 1, 1, hash2(tx, ty, 1104) > 0.5 ? 'rgba(255,255,255,.75)' : 'rgba(255,246,170,.75)');
    // 드물게 피어난 들꽃 — 데이지·분홍
    if (hash2(tx, ty, 1111) > 0.88) {
      const fx = x + 4 + Math.floor(hash2(tx, ty, 1112) * 8), fy = y + 5 + Math.floor(hash2(tx, ty, 1113) * 7);
      const col = hash2(tx, ty, 1114) > 0.5 ? '#ffffff' : '#ffd3e6';
      rect(g, fx, fy + 2, 1, 2, '#4b9e46');
      rect(g, fx - 1, fy, 3, 1, col); rect(g, fx, fy - 1, 1, 3, col);
      rect(g, fx, fy, 1, 1, '#ffd45e');
    }
  }

  function paintSunStone(g, tx, ty, terrace) {
    const x = tx * TILE, y = ty * TILE;
    const n = hash2(tx, ty, 1121);
    if (terrace) {
      // 밝은 대리석·아이보리 테라스 — 판석 두 장이 어긋난 밝은 체크 무늬
      rect(g, x, y, TILE, TILE, shade('#efe9d6', (n - 0.5) * 0.05));
      for (let py = 0; py < 2; py++) for (let px = 0; px < 2; px++) {
        const sx = x + px * 8, sy = y + py * 8;
        rect(g, sx + 1, sy + 1, 7, 6, ((tx + px + ty + py) % 2) ? '#fbf6e8' : '#e9e2ce');
        rect(g, sx + 1, sy + 1, 7, 1, 'rgba(255,255,255,.75)');
        rect(g, sx + 1, sy + 6, 7, 1, 'rgba(176,164,136,.30)');
      }
      rect(g, x, y + 7, TILE, 1, 'rgba(168,156,128,.35)');
      rect(g, x + 7, y, 1, TILE, 'rgba(168,156,128,.28)');
      if (hash2(tx, ty, 1133) > 0.86) rect(g, x + 2 + Math.floor(hash2(tx, ty, 1134) * 12), y + 2 + Math.floor(hash2(tx, ty, 1135) * 11), 1, 1, 'rgba(255,255,255,.85)');
    } else {
      // 햇빛 받은 밝은 판석 길 — 큰 돌을 어긋나게 깐 길
      rect(g, x, y, TILE, TILE, shade('#e6dcc2', (n - 0.5) * 0.06));
      const off = (ty % 2) ? 3 : 0;
      for (let k = 0; k < 2; k++) {
        const sx = x + ((off + k * 8) % 9);
        const sy = y + 1 + k * 7;
        rect(g, sx, sy, 9, 6, k ? '#f2ead4' : '#f8f2df');
        rect(g, sx, sy, 9, 1, 'rgba(255,255,255,.8)');
        rect(g, sx, sy + 5, 9, 1, 'rgba(150,138,110,.38)');
      }
      if (hash2(tx, ty, 1125) > 0.62) rect(g, x + 3 + Math.floor(hash2(tx, ty, 1126) * 9), y + 3 + Math.floor(hash2(tx, ty, 1127) * 8), 2, 1, 'rgba(112,178,96,.55)');
      if (hash2(tx, ty, 1131) > 0.72) rect(g, x + 2 + Math.floor(hash2(tx, ty, 1132) * 11), y + 12, 2, 1, 'rgba(86,150,78,.5)');
      if (hash2(tx, ty, 1133) > 0.9) rect(g, x + 2 + Math.floor(hash2(tx, ty, 1134) * 12), y + 2 + Math.floor(hash2(tx, ty, 1135) * 11), 1, 1, 'rgba(255,246,200,.85)');
    }
  }

  /* ---------------- 🦴 화석 발굴터 — 탁 트인 야외 노천 협곡 발굴터 한 장 (2026-12-30 ?v=20261230l) ---------------- */
  //  · 36×32 (576×512) 전체를 한 장에 그립니다 — 검은 실내 벽·테두리 없이 하늘·구름·먼 능선·잔디 절벽 턱·들꽃·관목·나무가 감싸는 밝은 야외 노천 협곡.
  //  · 3단 노천 테라스: ① 황토 테라스(위 · y 80~200) · ② 붉은 사암 테라스(가운데 · 200~328) · ③ 깊은 청회 암반 협곡 바닥(아래 · 328~480).
  //    경계는 반듯한 직선이 아니라 굽이치는 지층 곡선 + 암석 턱 + 자갈·이끼·뿌리. x=288(18타일, 발판 계단) 부근은 y=200·328 에 평평하게 맞춥니다.
  //  · 좌우(0~32 · 544~576)와 남쪽 끝(480~512)은 잔디·들꽃·흙 둑 — 걷는 바닥은 x 32~544 · y 80~480 (world.map 'w').
  //  · 시간대(낮·해질녘·밤)·날씨(비·눈)는 game.js가 outside와 똑같이 이 위에 얹습니다.
  function paintFossilGround(world) {
    const W = world.width * TILE, H = world.height * TILE;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const map = world.map || [];
    const rand = function (a, b, s) { return hash2(a, b, s); };
    const FL = 32, FR = W - 32, FT = 80, FB = H - 32;   // 걷는 바닥 범위 (32..544 · 80..480)
    const isFloor = function (px, py) {
      const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
      const row = map[ty];
      return !!(row && row.charAt(tx) === 'w');
    };
    // 굽이치는 지층 경계 — x=288 부근(±14px)은 평평하게, 멀어질수록 물결·노이즈가 살아납니다
    const rawE1 = function (t) { return 5.2 * Math.sin(t * 0.050) + 2.8 * Math.sin(t * 0.121 + 0.8) + 1.2 * Math.sin(t * 0.29 + 2.1); };
    const rawE2 = function (t) { return 5.6 * Math.sin(t * 0.044 + 1.7) + 2.8 * Math.sin(t * 0.113 + 0.3) + 1.2 * Math.sin(t * 0.27 + 0.4); };
    const e1Ref = rawE1(0), e2Ref = rawE2(0);
    const edge1 = function (x) {
      const d = Math.abs(x - 288);
      const v = d <= 14 ? 0 : Math.min(1, (d - 14) / 30);
      return 200 + Math.round(v * (rawE1(x - 288) - e1Ref) + v * (rand(Math.floor(x / 9), 11, 901) - 0.5) * 1.8);
    };
    const edge2 = function (x) {
      const d = Math.abs(x - 288);
      const v = d <= 14 ? 0 : Math.min(1, (d - 14) / 30);
      return 328 + Math.round(v * (rawE2(x - 288) - e2Ref) + v * (rand(Math.floor(x / 9), 13, 902) - 0.5) * 1.8);
    };
    const layerAt = function (px, py) { return py < edge1(px) ? 1 : (py < edge2(px) ? 2 : 3); };
    const BAND_BASE = ['#cda063', '#a85f49', '#4d5e74'];
    const BAND_LIGHT = ['#dcb478', '#c07a5e', '#65788f'];
    const BAND_DARK = ['#a97d47', '#7f4232', '#34424f'];

    /* ── ① 하늘·구름·먼 능선 (y 0..~58) ── */
    const sky = ['#78c2ef', '#86cbf3', '#95d3f6', '#a4dbf8', '#b7e4fa', '#cbedfc', '#dcf3fe'];
    for (let y = 0; y < 58; y++) rect(g, 0, y, W, 1, sky[Math.min(sky.length - 1, Math.floor(y / 58 * sky.length))]);
    // 뭉게구름 — 도트 타원을 겹쳐 뭉실하게
    [[76, 15, 1.0], [236, 10, 0.82], [388, 17, 0.95], [524, 12, 0.78]].forEach(function (cl) {
      const cx = cl[0], cy = cl[1], s = cl[2];
      ellipse(g, cx, cy + 4 * s, 30 * s, 5.4 * s, 'rgba(214,238,252,.85)');
      ellipse(g, cx - 10 * s, cy, 16 * s, 6.8 * s, '#ffffff');
      ellipse(g, cx + 3 * s, cy - 3 * s, 18 * s, 8.4 * s, '#ffffff');
      ellipse(g, cx + 16 * s, cy + 1 * s, 12 * s, 5.8 * s, '#f6fbff');
      ellipse(g, cx - 2 * s, cy + 3 * s, 20 * s, 4 * s, 'rgba(236,247,255,.9)');
    });
    // 새 두 마리 (작은 갈매기 점)
    [[150, 22], [166, 18], [470, 24], [484, 20]].forEach(function (b) {
      rect(g, b[0], b[1], 1, 1, 'rgba(70,96,120,.75)');
      rect(g, b[0] + 1, b[1] - 1, 1, 1, 'rgba(70,96,120,.75)');
      rect(g, b[0] + 2, b[1], 1, 1, 'rgba(70,96,120,.75)');
    });
    // 먼 능선 (안개 낀 청록) → 가까운 초록 능선
    for (let x = 0; x < W; x++) {
      const far = Math.round(32 + 5 * Math.sin(x * 0.013 + 1.2) + 3 * Math.sin(x * 0.031 + 0.4));
      rect(g, x, far, 1, 62 - far, '#9cc7c0');
      rect(g, x, far, 1, 1, '#b6d8cf');
      const nearR = Math.round(42 + 5 * Math.sin(x * 0.019 + 2.6) + 2.5 * Math.sin(x * 0.047));
      rect(g, x, nearR, 1, 64 - nearR, '#84b999');
      rect(g, x, nearR, 1, 2, '#96c8a8');
    }
    for (let i = 0; i < 54; i++) {
      const tx = Math.floor(rand(i, 1, 941) * W);
      const ty = Math.round(43 + 5 * Math.sin(tx * 0.019 + 2.6) + 2.5 * Math.sin(tx * 0.047));
      ellipse(g, tx, ty - 1, 2.4, 2.2, i % 3 ? '#6fa986' : '#7db693');
    }
    // 절벽 위 잔디 턱에 선 작은 나무·관목 (하늘을 배경으로 초록 잎)
    const rimTree = function (cx, by, th, r, c1, c2, c3) {
      rect(g, cx - 1, by - th, 3, th, '#7a5638');
      rect(g, cx - 1, by - th, 1, th, '#98714a');
      rect(g, cx + 1, by - th, 1, th, '#5f4128');
      ellipse(g, cx, by - th - r * 0.5, r, r * 0.9, c1);
      ellipse(g, cx - r * 0.5, by - th - r * 0.1, r * 0.62, r * 0.56, c1);
      ellipse(g, cx + r * 0.5, by - th - r * 0.1, r * 0.62, r * 0.56, c2);
      ellipse(g, cx - r * 0.15, by - th - r * 0.85, r * 0.62, r * 0.46, c2);
      ellipse(g, cx + r * 0.1, by - th - r * 0.25, r * 0.8, r * 0.42, c3);
      for (let i = 0; i < 12; i++) {
        const lx = cx + Math.round((rand(i, cx, 951) - 0.5) * r * 1.5) - Math.round(r * 0.4);
        const ly = by - th - Math.round(rand(i, cx, 952) * r * 1.5);
        rect(g, lx, ly - 1, 1, 1, i % 2 ? '#3f7f3e' : '#a3dd86');
      }
    };
    // (2026-12-30 ?v=20261230o) 절벽 턱에 거대 공룡 뼈 실루엣(꼬리 100~140 · 갈비뼈 146~292 · 도르래 288 · 두개골 348~444)을 넣으며
    // 그 앞을 가리던 턱 나무(214·438)와 관목 둘(150·330)은 비껴 심었습니다 — 왼쪽(72)·오른쪽(534) 나무와 오른쪽 관목(486)만 남김
    rimTree(72, 60, 12, 12, '#4f9250', '#63ad5a', '#3f7c43');
    rimTree(534, 60, 10, 10, '#4c904e', '#61ab59', '#3d7a41');
    // 관목 한 덩이 (오른쪽)
    [[486, 59, 8]].forEach(function (b) {
      ellipse(g, b[0], b[1] - 4, b[2], b[2] * 0.8, '#4f9452');
      ellipse(g, b[0] - 3, b[1] - 6, b[2] * 0.6, b[2] * 0.5, '#68b25f');
      ellipse(g, b[0] + 3, b[1] - 4, b[2] * 0.55, b[2] * 0.46, '#43864a');
      rect(g, b[0] - 2, b[1] - 8, 1, 1, '#8fd377'); rect(g, b[0] + 2, b[1] - 6, 1, 1, '#f6a9bf'); rect(g, b[0] + 4, b[1] - 3, 1, 1, '#ffe27a');
    });

    /* ── ② 위쪽 잔디 절벽 턱 + 그 아래 황토 절벽 단면 (y ~52..80) ── */
    for (let x = 0; x < W; x++) {
      const gl = Math.round(52 + 2.6 * Math.sin(x * 0.032 + 0.7) + 1.7 * Math.sin(x * 0.087 + 2.0));
      // 잔디 띠
      rect(g, x, gl, 1, 3, '#7cc76a');
      rect(g, x, gl + 3, 1, 4, '#63b257');
      rect(g, x, gl + 7, 1, 3, '#4e9848');
      // 절벽 단면 — 황토 흙벽 (세로 흙결)
      const hy = gl + 10;
      const hh = 80 - hy;
      for (let y = hy; y < 80; y++) {
        const k = (y - hy) / Math.max(1, hh);
        let col = k < 0.35 ? '#bb8d54' : (k < 0.7 ? '#a97a45' : '#946a3b');
        const v = rand(Math.floor(x / 2), Math.floor(y / 5), 943);
        if (v > 0.74) col = k < 0.5 ? '#c99c62' : '#b0854f';
        else if (v < 0.14) col = k < 0.5 ? '#9a6f3e' : '#835c31';
        rect(g, x, y, 1, 1, col);
      }
      // 잔디 뿌리·덩굴이 흙벽 위로 몇 가닥
      if (rand(x, 3, 944) > 0.90) {
        const rl = 4 + Math.floor(rand(x, 4, 945) * 8);
        rect(g, x, hy, 1, rl, '#5d8a45');
        rect(g, x + 1, hy + 1, 1, Math.max(2, rl - 3), 'rgba(74,116,58,.78)');
      }
      // 풀포기 (잔디 위로 삐죽)
      if (rand(x, 5, 946) > 0.6) {
        const bh = 2 + Math.floor(rand(x, 6, 947) * 3);
        rect(g, x, gl - bh, 1, bh, rand(x, 7, 948) > 0.5 ? '#69bc5c' : '#8fd377');
      }
      // 들꽃 — 흰·노랑·분홍
      const fv = rand(x, 8, 949);
      if (fv > 0.925) {
        const fy = gl + 1 + Math.floor(rand(x, 9, 950) * 5);
        const col = fv > 0.972 ? '#fff6de' : (fv > 0.952 ? '#ffe27a' : '#f6a9bf');
        rect(g, x, fy, 1, 1, col);
        rect(g, x - 1, fy, 1, 1, col); rect(g, x + 1, fy, 1, 1, col);
        rect(g, x, fy - 1, 1, 1, col); rect(g, x, fy + 1, 1, 1, col);
        rect(g, x, fy, 1, 1, '#ffe9a0');
      }
    }
    // 절벽 단면 아래 그늘 한 줄
    for (let x = 0; x < W; x++) { rect(g, x, 79, 1, 1, 'rgba(60,38,18,.5)'); }

    /* ── ②.5 🦖 절벽에 반쯤 묻힌 거대 공룡 뼈 실루엣 + 나무 도르래 리프트 기둥 (2026-12-30 ?v=20261230o) ── */
    //  · 위쪽 잔디 턱 아래 황토 절벽면에 뿌리가 묻히고, 갈비뼈·두개골 윤곽이 턱 위 하늘로 솟은 먼지 낀 뼈 실루엣.
    //  · 발굴 노드보다 차분한 반투명 뼈빛이라 배경으로만 은은하게 읽히고, 경계·그림자도 부드러운 흙갈색(까만 선 없음).
    //  · 가운데 나무 도르래(리프트 기둥·바퀴)는 x=288 — game.js drawLiftRideFor가 이 바퀴(LIFT_PULLEY_Y 40)에서 밧줄을 내려 보냅니다.
    (function () {
      const rimY = function (x) { return Math.round(52 + 2.6 * Math.sin(x * 0.032 + 0.7) + 1.7 * Math.sin(x * 0.087 + 2.0)); };
      const spineY = function (x) { return 67 + Math.round(2.4 * Math.sin((x - 126) / 176 * Math.PI)); };
      const pal = function (y, x) {
        // 절벽 흙면(rim+10 아래)에 묻힌 부분은 흙빛에 녹아드는 톤, 하늘로 솟은 부분은 먼지 낀 밝은 뼈 실루엣
        return (y > rimY(x) + 10)
          ? ['rgba(230,204,160,.42)', 'rgba(184,148,100,.46)', 'rgba(118,86,54,.4)', 'rgba(92,66,40,.28)']
          : ['rgba(255,247,226,.92)', 'rgba(232,214,180,.88)', 'rgba(174,144,102,.82)', 'rgba(128,98,64,.48)'];
      };
      const quad = function (x0, y0, cx, cy, x1, y1, n) {
        const out = [];
        for (let i = 0; i <= n; i++) {
          const t = i / n, u = 1 - t;
          out.push([Math.round(u * u * x0 + 2 * u * t * cx + t * t * x1), Math.round(u * u * y0 + 2 * u * t * cy + t * t * y1)]);
        }
        return out;
      };
      const strokeBone = function (pts, th) {
        pts.forEach(function (p) {
          const x = p[0], y = p[1];
          if (x < 3 || x > W - 4 || y < 2 || y > 78) return;
          const c = pal(y, x);
          rect(g, x - 1, y, 1, 1, c[0]);
          for (let k = 0; k < th; k++) rect(g, x + k, y, 1, 1, c[1]);
          rect(g, x + th, y, 1, 1, c[2]);
          rect(g, x + th + 1, y, 1, 1, c[3]);
        });
      };
      const fillShape = function (pts) {
        let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
        pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
        const inside = function (x, y) {
          let c = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
            if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
          }
          return c;
        };
        for (let y = Math.max(0, y0); y <= Math.min(79, y1); y++) {
          for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
            if (!inside(x + 0.5, y + 0.5)) continue;
            rect(g, x, y, 1, 1, pal(y, x)[1]);
          }
        }
      };
      const rimGrass = function (x) { const gl = rimY(x); return gl + 2; };

      // ── 꼬리 척추 (왼쪽 끝 100~140) — 점점 가늘어지는 마디 ──
      [136, 127, 119, 112, 106, 101].forEach(function (bx, i) {
        const w = 7 - i, sy = spineY(bx + 3) + 1 + Math.floor(i / 2);
        const c = pal(sy - 2, bx);
        rect(g, bx, sy - 2, w, 1, c[0]); rect(g, bx, sy - 1, w, 3, c[1]);
        rect(g, bx + w - 1, sy - 1, 1, 3, c[2]); rect(g, bx + w, sy - 1, 1, 3, c[3]);
      });

      // ── 갈비뼈 8가닥 + 척추 (146~292) — 서쪽(왼쪽)에서 동쪽으로 갈수록 키가 커졌다 작아지는 능선 ──
      const ribX = [150, 168, 186, 204, 222, 240, 258, 276];
      const ribH = [16, 29, 39, 46, 50, 46, 38, 27];
      ribX.forEach(function (rx, i) {
        const sy = spineY(rx), h = ribH[i];
        strokeBone(quad(rx, sy + 5, rx + 4, sy - h * 0.56, rx + 15, sy - h, 34), 2);
        // 갈비뼈 머리(척추 붙는 자리) 둥근 혹
        const c = pal(sy, rx);
        rect(g, rx - 1, sy + 3, 5, 2, c[1]); rect(g, rx - 1, sy + 3, 5, 1, c[0]); rect(g, rx + 4, sy + 3, 1, 2, c[2]);
      });
      // 척추 띠 — 살짝 굽은 5px 띠 + 11px마다 마디 혹
      for (let x = 140; x <= 296; x++) {
        const sy = spineY(x);
        for (let k = -2; k <= 2; k++) {
          const c = pal(sy + k, x);
          rect(g, x, sy + k, 1, 1, k === -2 ? c[0] : (k === 2 ? c[2] : c[1]));
        }
      }
      for (let x = 142; x <= 294; x += 11) {
        const sy = spineY(x), c = pal(sy - 4, x);
        rect(g, x, sy - 4, 7, 1, c[0]); rect(g, x, sy - 3, 7, 2, c[1]); rect(g, x + 6, sy - 4, 1, 3, c[2]);
      }
      // 목 척추 — 척추 끝(296)에서 두개골 뒤통수(348)로 살짝 솟으며 이어지는 마디
      strokeBone(quad(296, spineY(296) - 1, 320, spineY(296) - 6, 348, 56, 22), 2);
      [306, 315, 324, 333, 341].forEach(function (bx) {
        const by = Math.round(spineY(296) - 1 - (bx - 296) / 52 * 11 - 2);
        const c = pal(by, bx);
        rect(g, bx, by, 6, 1, c[0]); rect(g, bx, by + 1, 6, 3, c[1]); rect(g, bx + 5, by + 1, 1, 3, c[2]);
      });

      // ── 거대 두개골 (348~444, 오른쪽 아래를 향해 살짝 엎드린 옆모습 실루엣) ──
      // 윗머리·주둥이 뼈
      fillShape([[352, 67], [347, 58], [349, 48], [357, 39], [370, 32], [386, 29], [404, 31], [419, 37], [432, 44], [444, 52], [444, 57], [430, 57], [410, 57], [392, 59], [374, 62], [358, 67]]);
      // 아래턱 뼈
      fillShape([[358, 65], [392, 62], [432, 62], [430, 67], [408, 68], [384, 69], [362, 70]]);
      // 입 벌린 틈 (어두운 흙빛)
      poly(g, [[390, 57], [442, 57], [430, 63], [394, 62]], 'rgba(74,50,30,.72)');
      // 이빨 — 위턱은 아래로, 아래턱은 위로 뾰족하게
      [402, 408, 414, 420, 426, 432].forEach(function (tx, i) {
        const c = pal(rimY(tx) + 12, tx);
        rect(g, tx, 57, 3, 2, c[0]); rect(g, tx + 1, 59, 2, 2 + (i % 2), c[1]); rect(g, tx + 2, 59, 1, 2 + (i % 2), c[2]);
      });
      [398, 405, 412, 419, 426].forEach(function (tx, i) {
        rect(g, tx + 1, 60 - (i % 2), 2, 2 + (i % 2), 'rgba(240,224,190,.8)');
      });
      // 눈구멍 · 콧구멍
      ellipse(g, 375, 45, 5.6, 4.6, 'rgba(84,58,34,.9)');
      ellipse(g, 375, 45.5, 3.4, 2.8, 'rgba(48,32,18,.92)');
      ellipse(g, 434, 51, 2.6, 1.9, 'rgba(84,58,34,.85)');
      // 윗머리 하이라이트(빛 받는 위쪽 능선)와 턱 그늘
      for (let x = 356; x <= 440; x++) {
        const t = (x - 356) / 84;
        const topY = Math.round(48 - 16 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) + (t > 0.66 ? (t - 0.66) * 58 : 0));
        const c = pal(topY, x);
        rect(g, x, topY, 1, 1, c[0]);
        if (t > 0.66) rect(g, x, topY + 1, 1, 1, c[0]);
      }
      // 두개골 뒤쪽 이마 혹(작은 뿔자리) 2개
      [[360, 38], [372, 30]].forEach(function (q) { const c = pal(q[1] - 4, q[0]); rect(g, q[0], q[1] - 4, 5, 4, c[1]); rect(g, q[0], q[1] - 4, 5, 1, c[0]); });

      // ── 가운데 나무 도르래 리프트 기둥 (x=288 · 턱 위 잔디에 세운 조그만 A자 받침) ──
      (function () {
        const wood = ['#cfa26c', '#a87a48', '#7b5330', '#7a5a3a'];
        const leg = function (x0, y0, x1, y1) {
          const steps = Math.max(1, Math.abs(y1 - y0));
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t);
            rect(g, x, y, 1, 1, wood[0]); rect(g, x + 1, y, 1, 1, wood[1]); rect(g, x + 2, y, 1, 1, wood[2]); rect(g, x + 3, y, 1, 1, wood[3]);
          }
        };
        // 받침 그림자
        ellipse(g, 289, 64, 13, 2.6, 'rgba(24,36,16,.28)');
        leg(279, 64, 287, 34);   // 왼쪽 다리
        leg(296, 64, 290, 34);   // 오른쪽 다리
        rect(g, 279, 45, 18, 2, wood[1]); rect(g, 279, 45, 18, 1, wood[0]); rect(g, 279, 47, 18, 1, wood[3]);
        // 도르래 바퀴 (가운데 구멍이 뚫린 나무 바퀴)
        ellipse(g, 288, 35, 6.4, 6.4, wood[3]);
        ellipse(g, 288, 35, 5.4, 5.4, wood[1]);
        ellipse(g, 288, 34.5, 4.0, 4.0, wood[0]);
        ellipse(g, 288, 35, 1.8, 1.8, wood[2]);
        // 크랭크 손잡이
        rect(g, 294, 33, 4, 2, wood[1]); rect(g, 297, 29, 2, 5, wood[1]); rect(g, 297, 28, 3, 2, wood[0]);
        // 바퀴에서 내려오는 밧줄 끝과 갈고리 (리프트가 없을 때도 보이는 짧은 밧줄)
        for (let y = 41; y <= 52; y++) { rect(g, 287, y, 1, 1, '#e6c690'); rect(g, 288, y, 1, 1, '#b08a58'); }
        rect(g, 286, 53, 4, 2, '#a8825a'); rect(g, 287, 55, 2, 2, '#8c7250');
      })();
    })();

    /* ── ③ 걷는 바닥 3단 테라스 기본 바탕 (층별 은은한 명암 블록) ── */
    for (let x = FL; x < FR; x++) {
      const y1 = edge1(x), y2 = edge2(x);
      const spans = [[FT, y1, 0], [y1, y2, 1], [y2, FB, 2]];
      for (let s = 0; s < 3; s++) {
        let y = spans[s][0];
        const end = spans[s][1], bi = spans[s][2];
        while (y < end) {
          const ty = Math.floor(y / TILE);
          const ey = Math.min(end, (ty + 1) * TILE);
          const tone = (rand(ty * 7 + Math.floor(x / 11), ty, 910) - 0.5) * 0.06 + (rand(Math.floor(x / 23), ty, 911) - 0.5) * 0.035;
          rect(g, x, y, 1, ey - y, shade(BAND_BASE[bi], tone));
          y = ey;
        }
      }
    }

    /* ── ④ 테라스 질감 — 큰 얼룩·가로 퇴적 결·자갈 ── */
    const mottle = [
      { light: 'rgba(250,226,176,.14)', dark: 'rgba(92,60,26,.14)' },
      { light: 'rgba(248,184,152,.12)', dark: 'rgba(80,28,18,.16)' },
      { light: 'rgba(156,186,216,.11)', dark: 'rgba(10,18,30,.18)' }
    ];
    for (let i = 0; i < 72; i++) {
      const cx = FL + 8 + rand(i, 1, 701) * (FR - FL - 16);
      const cy = FT + 8 + rand(i, 2, 702) * (FB - FT - 16);
      const lay = layerAt(cx, cy);
      const rx = 16 + rand(i, 3, 703) * 34, ry = 5 + rand(i, 4, 704) * 8;
      const light = rand(i, 5, 705) > 0.48;
      for (let k = 0; k < 54; k++) {
        const a = rand(i * 41 + k, 6, 706) * Math.PI * 2;
        const rr = Math.sqrt(rand(i * 41 + k, 7, 707));
        const px = Math.round(cx + Math.cos(a) * rr * rx), py = Math.round(cy + Math.sin(a) * rr * ry);
        if (px < FL || px >= FR || py < FT || py >= FB) continue;
        if (layerAt(px, py) !== lay) continue;
        const big = rand(i * 41 + k, 8, 708) > 0.7;
        rect(g, px, py, big ? 2 : 1, 1, light ? mottle[lay - 1].light : mottle[lay - 1].dark);
      }
    }
    // 가로로 흐르는 퇴적 결 (짧은 획)
    for (let i = 0; i < 210; i++) {
      const px = FL + Math.floor(rand(i, 21, 711) * (FR - FL - 22)), py = FT + Math.floor(rand(i, 22, 712) * (FB - FT - 4));
      if (!isFloor(px, py)) continue;
      const lay = layerAt(px, py);
      const len = 6 + Math.floor(rand(i, 23, 713) * 16);
      let ok = true;
      for (let k = 0; k < len; k += 5) { if (!isFloor(px + k, py) || layerAt(px + k, py) !== lay) { ok = false; break; } }
      if (!ok) continue;
      rect(g, px, py, len, 1, lay === 3 ? 'rgba(158,180,206,.24)' : (lay === 2 ? 'rgba(238,184,152,.22)' : 'rgba(250,226,178,.30)'));
      rect(g, px + 1, py + 1, len - 2, 1, 'rgba(30,18,10,.11)');
    }
    // 자갈·박힌 돌 (층 색에 맞춰)
    const stoneCols = [['#a97a45', '#8a6234', '#dcb478'], ['#9c5440', '#7a3a2a', '#dc9a80'], ['#5a6c82', '#3c4c60', '#9db4cc']];
    for (let i = 0; i < 78; i++) {
      const cx = FL + 12 + rand(i, 11, 711) * (FR - FL - 24);
      const cy = FT + 14 + rand(i, 12, 712) * (FB - FT - 26);
      if (!isFloor(cx, cy) || !isFloor(cx - 8, cy) || !isFloor(cx + 8, cy)) continue;
      const lay = layerAt(cx, cy);
      if (layerAt(cx - 8, cy) !== lay || layerAt(cx + 8, cy) !== lay) continue;
      const cols = stoneCols[lay - 1];
      const rx = 2.2 + rand(i, 13, 713) * 3.2, ry = 1.5 + rand(i, 14, 714) * 1.9;
      ellipse(g, cx, cy + 1, rx + 1, ry + 1, 'rgba(24,16,12,.28)');
      ellipse(g, cx, cy, rx, ry, cols[rand(i, 15, 715) > 0.5 ? 0 : 1]);
      ellipse(g, cx - rx * 0.3, cy - ry * 0.4, rx * 0.5, ry * 0.5, cols[2]);
    }

    /* ── ⑤ 2층 붉은 사암 테라스 — 굽이치는 수평 퇴적 균열 + 조개·암모나이트 화석 인상 ── */
    [0.26, 0.5, 0.76].forEach(function (frac, li) {
      for (let x = FL; x < FR; x++) {
        const a = edge1(x), b = edge2(x);
        const y = Math.round(a + (b - a) * frac + Math.sin(x * 0.09 + li * 1.7) * 2.2 + Math.sin(x * 0.21 + li) * 1.1);
        if (y <= a + 7 || y >= b - 8) continue;
        if (rand(Math.floor(x / 13), li, 921 + li) < 0.24) continue;   // 끊긴 균열
        rect(g, x, y, 1, 1, 'rgba(92,40,28,.30)');
        rect(g, x, y + 1, 1, 1, 'rgba(240,186,156,.15)');
      }
    });
    const ammonite = function (cx, cy, r, hi, sh) {
      for (let a = 0; a <= 4 * Math.PI; a += 0.14) {
        const rad = r * a / (4 * Math.PI);
        const px = Math.round(cx + Math.cos(a) * rad), py = Math.round(cy + Math.sin(a) * rad * 0.82);
        rect(g, px, py + 1, 1, 1, sh);
        rect(g, px, py, 1, 1, hi);
      }
    };
    [[96, 236, 7], [300, 292, 6], [478, 238, 7], [196, 268, 5], [404, 304, 5]].forEach(function (am) {
      if (layerAt(am[0], am[1]) !== 2) return;
      ellipse(g, am[0], am[1] + 1, am[2] + 2, am[2] * 0.84 + 1.5, 'rgba(70,30,20,.26)');
      ellipse(g, am[0], am[1], am[2] + 1.6, am[2] * 0.82 + 1.2, 'rgba(226,164,134,.34)');
      ammonite(am[0], am[1], am[2], 'rgba(250,210,180,.82)', 'rgba(96,44,30,.55)');
    });
    // 작은 조개 껍데기 인상
    for (let i = 0; i < 9; i++) {
      const px = Math.round(FL + 18 + rand(i, 71, 925) * (FR - FL - 36)), py = Math.round(208 + rand(i, 72, 926) * 108);
      if (layerAt(px, py) !== 2) continue;
      ellipse(g, px, py + 1, 4.6, 2.8, 'rgba(70,30,20,.22)');
      ellipse(g, px, py, 4, 2.4, 'rgba(236,182,150,.42)');
      for (let k = -2; k <= 2; k++) rect(g, px + k * 2, py - 2 + Math.abs(k), 1, 2, 'rgba(120,58,40,.45)');
    }

    /* ── ⑥ 3층 깊은 청회 암반 협곡 바닥 — 큼직한 슬레이트 판·균열·미세 결정·이끼·고대 화석 데코 ── */
    const qcurve = function (p0, p1, p2, col, th) {
      const n = 26;
      for (let i = 0; i <= n; i++) {
        const t = i / n, u = 1 - t;
        const x = Math.round(u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0]);
        const y = Math.round(u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]);
        rect(g, x, y, th || 1, th || 1, col);
      }
    };
    // 넓은 슬레이트 판 7장 (불규칙 다각형 + 윗면 하이라이트 + 균열)
    const slabs = [[106, 372, 44, 19], [242, 398, 54, 21], [372, 356, 46, 18], [478, 442, 48, 21], [148, 452, 54, 21], [296, 344, 34, 13], [352, 438, 46, 19], [212, 340, 30, 11]];
    slabs.forEach(function (s, i) {
      const cx = s[0], cy = s[1], rx = s[2], ry = s[3];
      const pts = [];
      for (let k = 0; k < 10; k++) {
        const ang = Math.PI * 2 * k / 10;
        const rr = 0.78 + rand(i * 13 + k, 3, 931) * 0.3;
        pts.push([Math.round(cx + Math.cos(ang) * rx * rr), Math.round(cy + Math.sin(ang) * ry * rr * 0.8)]);
      }
      let ok = true;
      for (let k = 0; k < pts.length; k++) {
        const p = pts[k];
        if (p[0] < FL + 6 || p[0] > FR - 6 || p[1] < edge2(p[0]) + 10 || p[1] > FB - 8) { ok = false; break; }
      }
      if (!ok) return;
      const sh = pts.map(function (p) { return [p[0], p[1] + 2]; });
      poly(g, sh, 'rgba(12,18,28,.36)');
      poly(g, pts, i % 2 ? '#586a80' : '#53647b');
      for (let k = 0; k < pts.length; k++) {
        const a = pts[k], b = pts[(k + 1) % pts.length];
        if (b[1] < cy - 1) line(g, a[0], a[1], b[0], b[1], 'rgba(150,172,198,.36)');
        if (a[1] > cy + 1) line(g, a[0], a[1], b[0], b[1], 'rgba(20,28,40,.55)');
      }
      // 판 위 균열 두세 줄
      for (let k = 0; k < 3; k++) {
        const x0 = cx - rx * 0.6 + rand(i * 7 + k, 5, 933) * rx * 1.2;
        const y0 = cy - ry * 0.4 + rand(i * 7 + k, 6, 934) * ry * 0.8;
        const x1 = x0 + (rand(i * 7 + k, 7, 935) - 0.5) * rx * 0.7;
        const y1 = y0 + (rand(i * 7 + k, 8, 936) - 0.5) * ry * 0.5;
        line(g, x0, y0, x1, y1, 'rgba(22,30,42,.55)');
        line(g, x0 + 1, y0 + 1, x1 + 1, y1 + 1, 'rgba(140,162,190,.18)');
      }
      // 판 가장자리 이끼
      if (i % 2 === 0) {
        const mx = cx - rx * 0.7, my = cy + ry * 0.35;
        ellipse(g, mx, my, 6, 2, 'rgba(86,134,94,.85)');
        ellipse(g, mx - 2, my - 1, 3, 1.2, 'rgba(134,182,132,.75)');
      }
    });
    // 반짝이는 미세 결정
    for (let i = 0; i < 110; i++) {
      const px = Math.floor(FL + 4 + rand(i, 81, 951) * (FR - FL - 8));
      const py = Math.floor(FT + 4 + rand(i, 82, 952) * (FB - FT - 8));
      if (py <= edge2(px) + 3 || !isFloor(px, py)) continue;
      const big = rand(i, 83, 953) > 0.86;
      rect(g, px, py, 1, 1, big ? 'rgba(224,240,255,.85)' : 'rgba(176,204,232,.5)');
      if (big) { rect(g, px - 1, py, 1, 1, 'rgba(190,216,244,.4)'); rect(g, px + 1, py, 1, 1, 'rgba(190,216,244,.4)'); rect(g, px, py - 1, 1, 1, 'rgba(190,216,244,.4)'); }
    }
    // 이끼 덩이 (암반 틈·가장자리)
    for (let i = 0; i < 22; i++) {
      const px = Math.floor(FL + 10 + rand(i, 91, 955) * (FR - FL - 20));
      const py = Math.floor(edge2(px) + 6 + rand(i, 92, 956) * 20);
      if (py >= FB - 6 || !isFloor(px, py) || layerAt(px, py) !== 3) continue;
      ellipse(g, px, py, 5 + rand(i, 93, 957) * 5, 2 + rand(i, 94, 958) * 1.5, 'rgba(84,132,98,.88)');
      ellipse(g, px - 2, py - 1, 2.6, 1, 'rgba(140,188,138,.8)');
      rect(g, px + 2, py + 1, 1, 1, 'rgba(30,60,40,.6)');
    }
    // 깊은 청회 바닥에 반쯤 묻힌 거대 갈비뼈 화석 (고대 공룡 실루엣 데코)
    (function () {
      const bx0 = 396, bx1 = 462, by = 404;
      qcurve([bx0 - 6, by + 4], [(bx0 + bx1) / 2, by - 8], [bx1 + 8, by + 2], 'rgba(12,16,24,.4)', 3);
      qcurve([bx0 - 6, by + 2], [(bx0 + bx1) / 2, by - 10], [bx1 + 8, by], '#c9bd9e', 2);
      qcurve([bx0 - 6, by + 1], [(bx0 + bx1) / 2, by - 12], [bx1 + 8, by - 1], '#eee4c6', 1);
      for (let i = 0; i < 8; i++) {
        const t = (i + 0.5) / 8;
        const sx = Math.round(bx0 + (bx1 - bx0) * t);
        const sy = Math.round(by - 2 - Math.sin(t * Math.PI) * 8);
        const len = 13 + Math.round(Math.sin(t * Math.PI) * 7);
        qcurve([sx, sy], [sx + 4, sy - len * 0.72], [sx + 9, sy - len * 0.22 - 2], 'rgba(10,14,22,.42)', 2);
        qcurve([sx, sy - 1], [sx + 4, sy - len * 0.74], [sx + 9, sy - len * 0.24 - 3], '#e2d6b6', 2);
        qcurve([sx + 2, sy + 2], [sx + 5, sy + 6], [sx + 8, sy + 3], '#b6a888', 1);
      }
    })();
    // 바닥의 작은 암모나이트·발자국 화석 인상
    [[214, 356, 6], [470, 464, 5]].forEach(function (am) {
      if (layerAt(am[0], am[1]) !== 3) return;
      ellipse(g, am[0], am[1] + 1, am[2] + 2, am[2] * 0.84 + 1.4, 'rgba(10,14,22,.4)');
      ellipse(g, am[0], am[1], am[2] + 1.4, am[2] * 0.82 + 1, 'rgba(112,134,160,.34)');
      ammonite(am[0], am[1], am[2], 'rgba(196,216,240,.8)', 'rgba(18,26,38,.7)');
    });

    /* ── ⑦ 테라스 지층 턱 — 굽이치는 경계마다 윗층 끝 하이라이트 · 아래층 암석 단면 · 접촉 그늘 · 자갈·이끼 ── */
    const ledgeSpec = [
      { by: edge1, lip: '#d9ae6f', hi: 'rgba(255,236,196,.62)', mid: 'rgba(206,162,104,.55)',
        face: ['#8c4d3a', '#7c4130', '#6c3728', '#5d2e22'], rock: ['#9c5540', '#c07a5e', '#e6ac8c'], moss: '#6fa765', seed: 961 },
      { by: edge2, lip: '#c07a5e', hi: 'rgba(255,208,176,.5)', mid: 'rgba(170,92,70,.55)',
        face: ['#3e4d60', '#34424f', '#2d3947', '#26313f'], rock: ['#4c5c72', '#6a7c92', '#9fb2c8'], moss: '#5f9a66', seed: 971 }
    ];
    ledgeSpec.forEach(function (spec, bi) {
      for (let x = FL; x < FR; x++) {
        const e = spec.by(x);
        rect(g, x, e - 2, 1, 1, spec.mid);
        rect(g, x, e - 1, 1, 1, spec.hi);
        const th = 2 + Math.floor(rand(Math.floor(x / 5), bi, spec.seed) * 3);
        for (let k = 0; k < th; k++) {
          let ci = Math.min(spec.face.length - 1, Math.floor(k * spec.face.length / Math.max(1, th)));
          if (rand(x, k + bi * 5, spec.seed + 1) > 0.84) ci = Math.max(0, ci - 1);
          rect(g, x, e + k, 1, 1, spec.face[ci]);
        }
        rect(g, x, e, 1, 1, spec.lip);
        rect(g, x, e + th, 1, 1, 'rgba(16,12,10,.55)');
        rect(g, x, e + th + 1, 1, 1, 'rgba(14,10,8,.30)');
        rect(g, x, e + th + 2, 1, 1, 'rgba(14,10,8,.18)');
        rect(g, x, e + th + 3, 1, 1, 'rgba(14,10,8,.08)');
        if (rand(x >> 1, bi, spec.seed + 9) > 0.86) rect(g, x, e - 3, 1, 1, spec.mid);
      }
      // 턱을 따라 굴러앉은 자갈·바위 조각 (발판 계단 자리 x=288 주변은 비켜)
      for (let i = 0; i < 26; i++) {
        const px = Math.round(FL + 10 + rand(i, 31 + bi, spec.seed + 3) * (FR - FL - 20));
        if (Math.abs(px - 288) < 28) continue;
        const e = spec.by(px);
        const rw = 3 + rand(i, 33 + bi, spec.seed + 5) * 5, rh = 2 + rand(i, 34 + bi, spec.seed + 6) * 2.4;
        ellipse(g, px, e + 2, rw + 1, rh + 1, 'rgba(14,10,8,.34)');
        ellipse(g, px, e + 1, rw, rh, spec.rock[0]);
        ellipse(g, px - rw * 0.25, e, rw * 0.6, rh * 0.55, spec.rock[1]);
        rect(g, Math.round(px - rw * 0.4), Math.round(e - rh * 0.5), Math.max(1, Math.round(rw * 0.5)), 1, spec.rock[2]);
      }
      // 이끼 덩굴·풀포기
      for (let i = 0; i < 16; i++) {
        const px = Math.round(FL + 14 + rand(i, 41 + bi, spec.seed + 7) * (FR - FL - 28));
        if (Math.abs(px - 288) < 30) continue;
        const e = spec.by(px);
        const lw = 3 + rand(i, 43 + bi, spec.seed + 8) * 5;
        ellipse(g, px, e + 1, lw, 1.6, spec.moss);
        rect(g, px - 1, e, 2, 1, 'rgba(196,234,158,.55)');
        rect(g, px + 2, e + 2, 1, 1, 'rgba(30,60,32,.5)');
      }
    });

    /* ── ⑧ 좌우 잔디·흙 둑 (x 0..32 · 544..576) ── */
    const bankFace = [
      ['#b0824c', '#c99a60', '#8f6638', '#75512b'],
      ['#964f3c', '#b76f56', '#7a3d2c', '#5f2e22'],
      ['#42536a', '#5d7088', '#33414f', '#26313e']
    ];
    const bankLayer = function (y) { return y < edge1(26) ? 0 : (y < edge2(26) ? 1 : 2); };
    for (let y = FT; y < FB; y++) {
      const pal = bankFace[bankLayer(y)];
      // 왼쪽 둑
      const bl = 28 + Math.round(2.0 * Math.sin(y * 0.085 + 0.5) + 1.2 * Math.sin(y * 0.23 + 1.4));
      rect(g, 0, y, bl - 8, 1, '#5ca751');
      for (let i = 0; i < 5; i++) {
        const px = Math.floor(rand(i, y, 981) * (bl - 8));
        rect(g, px, y, 1 + Math.floor(rand(i + 9, y, 982) * 2), 1, rand(i + 3, y, 983) > 0.5 ? '#6fb963' : '#4b9046');
      }
      rect(g, bl - 8, y, 2, 1, pal[1]);
      rect(g, bl - 6, y, 3, 1, pal[0]);
      rect(g, bl - 3, y, 2, 1, pal[2]);
      rect(g, bl - 1, y, 1, 1, pal[3]);
      if (rand(y >> 1, 3, 983) > 0.7) rect(g, bl - 5 + Math.floor(rand(y, 4, 984) * 4), y, 2, 1, pal[1]);
      if (bl < FL) rect(g, bl, y, FL - bl, 1, pal[3]);   // 둑 안쪽 끝 ~ 바닥 시작(x 32) 사이 빈틈 없이 채움
      rect(g, bl, y, 2, 1, 'rgba(14,10,8,.28)');
      rect(g, bl + 2, y, 1, 1, 'rgba(14,10,8,.14)');
      // 오른쪽 둑 (좌우 다른 위상)
      const br = 28 + Math.round(2.0 * Math.sin(y * 0.079 + 2.7) + 1.2 * Math.sin(y * 0.21 + 0.3));
      rect(g, W - br + 8, y, br - 8, 1, '#59a34e');
      for (let i = 0; i < 5; i++) {
        const px = W - br + 8 + Math.floor(rand(i, y, 985) * (br - 8));
        rect(g, px, y, 1 + Math.floor(rand(i + 9, y, 986) * 2), 1, rand(i + 3, y, 987) > 0.5 ? '#6cb360' : '#488c43');
      }
      rect(g, W - br, y, 1, 1, pal[3]);
      rect(g, W - br + 1, y, 2, 1, pal[2]);
      rect(g, W - br + 3, y, 2, 1, pal[0]);
      rect(g, W - br + 5, y, 2, 1, pal[1]);
      if (rand(y >> 1, 5, 988) > 0.7) rect(g, W - br + 1 + Math.floor(rand(y, 6, 989) * 4), y, 2, 1, pal[1]);
      if (W - br > FR) rect(g, FR, y, W - br - FR, 1, pal[3]);   // 오른쪽 둑 안쪽 빈틈 방지
      rect(g, W - br - 2, y, 2, 1, 'rgba(14,10,8,.28)');
      rect(g, W - br - 3, y, 1, 1, 'rgba(14,10,8,.14)');
    }
    // 둑 위 풀포기·들꽃·자갈 (왼쪽·오른쪽 가장자리)
    for (let i = 0; i < 130; i++) {
      const left = i % 2 === 0;
      const px = left ? Math.floor(rand(i, 61, 991) * 20) : W - 1 - Math.floor(rand(i, 61, 991) * 20);
      const py = FT + Math.floor(rand(i, 62, 992) * (FB - FT - 4));
      const k = rand(i, 63, 993);
      if (k > 0.6) {
        const bh = 2 + Math.floor(rand(i, 64, 994) * 3);
        rect(g, px, py - bh, 1, bh, k > 0.8 ? '#8fd377' : '#69bc5c');
        rect(g, px + 1, py - bh + 1, 1, bh - 1, '#4f9a4a');
      } else if (k > 0.46) {
        const col = k > 0.56 ? '#fff6de' : (k > 0.51 ? '#ffe27a' : '#f6a9bf');
        rect(g, px, py, 1, 1, col); rect(g, px - 1, py, 1, 1, col); rect(g, px + 1, py, 1, 1, col);
        rect(g, px, py - 1, 1, 1, col); rect(g, px, py, 1, 1, '#ffefb0');
      } else if (k > 0.38) {
        ellipse(g, px, py, 2.2, 1.5, '#8c8674'); rect(g, px - 1, py - 1, 2, 1, '#b3ab94');
      }
    }
    // 둑에서 지층 경계를 가로지르는 이음매 (좌우 모두)
    [edge1, edge2].forEach(function (fn, bi) {
      for (let x = 0; x < 32; x++) {
        const y = fn(x);
        rect(g, x, y, 1, 1, bi === 0 ? 'rgba(214,170,112,.6)' : 'rgba(190,116,90,.6)');
        rect(g, x, y + 1, 1, 2, 'rgba(20,14,10,.42)');
      }
      for (let x = W - 32; x < W; x++) {
        const y = fn(x);
        rect(g, x, y, 1, 1, bi === 0 ? 'rgba(214,170,112,.6)' : 'rgba(190,116,90,.6)');
        rect(g, x, y + 1, 1, 2, 'rgba(20,14,10,.42)');
      }
    });

    /* ── ⑨ 남쪽 끝 잔디 둑 + 계단 앞 흙 마당 (y 480..512) ── */
    for (let y = FB - 4; y < H; y++) {
      rect(g, 0, y, W, 1, '#5aa44f');
      for (let i = 0; i < 110; i++) {
        const px = Math.floor(rand(i, y, 995) * W);
        const k = rand(i, y, 996);
        rect(g, px, y, 1 + (k > 0.6 ? 1 : 0), 1, k > 0.62 ? '#65b259' : (k < 0.24 ? '#4f9549' : '#5aa44f'));
      }
    }
    // 남쪽 둑이 바닥 위로 굽이쳐 올라온 부분 — 턱 위(() 바닥 대신 잔디가 덮인 자리)

    // 남쪽 둑 윗선 — 굽이치는 잔디 턱 · 바닥과 맞닿는 그늘 · 턱 위 풀포기
    for (let x = 0; x < W; x++) {
      const by = FB + Math.round(2.4 * Math.sin(x * 0.055 + 0.4) + 1.5 * Math.sin(x * 0.16 + 1.2));
      const n = rand(x >> 1, 3, 1005);
      rect(g, x, by - 2, 1, 1, 'rgba(255,240,200,.22)');
      rect(g, x, by - 1, 1, 1, 'rgba(30,44,24,.4)');
      rect(g, x, by, 1, 2, 'rgba(22,34,18,.22)');
      if (n > 0.52) {
        const bh = 2 + Math.floor(rand(x, 4, 1006) * 3);
        rect(g, x, by - 1 - bh, 1, bh, n > 0.78 ? '#93d67b' : '#6cbb60');
        rect(g, x + 1, by - bh, 1, bh, '#4f9a4c');
      } else if (n < 0.05) {
        const col = n < 0.02 ? '#fff6de' : '#ffe27a';
        rect(g, x, by - 4, 1, 1, col); rect(g, x - 1, by - 4, 1, 1, col); rect(g, x + 1, by - 4, 1, 1, col); rect(g, x, by - 5, 1, 1, col);
      }
    }
    // 계단 앞 밟은 흙 마당 (x 262..314)
    for (let y = FB - 1; y < H; y++) {
      for (let x = 262; x < 314; x++) {
        const k = 1 - Math.abs(x - 288) / 26;
        if (k < 0.2 && rand(x, y, 997) < 0.45) continue;
        const n = rand(x >> 1, y >> 1, 998);
        let col = n > 0.55 ? '#c79a5e' : (n < 0.3 ? '#a97c48' : '#b98b52');
        if (rand(x, y, 999) > 0.94) col = '#e0b87e';
        if (rand(x, y, 1000) < 0.05) col = '#8a6238';
        rect(g, x, y, 1, 1, col);
      }
    }
    // 남쪽 둑 풀포기·들꽃·돌멩이
    for (let i = 0; i < 150; i++) {
      const px = Math.floor(rand(i, 71, 1001) * W), py = FB + 4 + Math.floor(rand(i, 72, 1002) * (H - FB - 7));
      if (px > 256 && px < 320) continue;
      const k = rand(i, 73, 1003);
      if (k > 0.62) {
        const bh = 2 + Math.floor(rand(i, 74, 1004) * 3);
        rect(g, px, py - bh, 1, bh, k > 0.82 ? '#8fd377' : '#6fc062');
        rect(g, px + 1, py - bh + 1, 1, bh - 1, '#5aa951');
      } else if (k > 0.5) {
        const col = k > 0.57 ? '#fff6de' : (k > 0.54 ? '#ffe27a' : '#f6a9bf');
        rect(g, px, py, 1, 1, col); rect(g, px - 1, py, 1, 1, col); rect(g, px + 1, py, 1, 1, col);
        rect(g, px, py - 1, 1, 1, col); rect(g, px, py, 1, 1, '#ffefb0');
      } else if (k > 0.42) {
        ellipse(g, px, py, 2.4, 1.6, '#8c8674'); rect(g, px - 1, py - 1, 2, 1, '#b3ab94');
      }
    }

    /* ── ⑩ 위에서 아래로 은은하게 비치는 햇빛·먼지 빛줄기 (2026-12-30 ?v=20261230o) ── */
    //  · 오른쪽 위 하늘(햇빛)에서 왼쪽 아래로 살짝 기울어 3단 협곡과 절벽을 부드럽게 가로지르는 반투명 빛줄기 4줄 + 작은 먼지 반짝이.
    //  · 아주 옅은 따뜻한 크림빛이라 노드·이동·조명·날씨(시간대 색조)와 부딪히지 않습니다.
    (function () {
      const beams = [
        [268, 26, -78, 0.085], [322, 18, -64, 0.065], [378, 24, -70, 0.055], [222, 14, -52, 0.045]
      ];
      beams.forEach(function (bm, i) {
        const xt = bm[0], wt = bm[1], dx = bm[2], a = bm[3];
        const yT = 30, yB = 486;
        const grad = g.createLinearGradient(0, yT, 0, yB);
        grad.addColorStop(0, 'rgba(255,248,222,' + (a * 1.35).toFixed(3) + ')');
        grad.addColorStop(0.45, 'rgba(255,246,214,' + a.toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(255,240,200,0)');
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(xt, yT); g.lineTo(xt + wt, yT); g.lineTo(xt + wt + dx, yB); g.lineTo(xt + dx, yB);
        g.closePath(); g.fill();
        // 빛줄기 안을 떠다니는 먼지 반짝이
        for (let k = 0; k < 34; k++) {
          const t = rand(k, 500 + i, 1051);
          const yy = 60 + t * (FB - 70);
          const cx = xt + dx * ((yy - yT) / (yB - yT)) + wt * (0.15 + 0.7 * rand(k, 501 + i, 1052));
          const aa = (0.18 + 0.4 * rand(k, 503 + i, 1054)) * (1 - t * 0.6);
          rect(g, Math.round(cx), Math.round(yy), k % 5 === 0 ? 2 : 1, 1, 'rgba(255,250,230,' + aa.toFixed(3) + ')');
        }
      });
      // 빛이 내려앉은 은은한 광채 (협곡 바닥 쪽)
      const pool = g.createRadialGradient(252, 430, 6, 252, 430, 120);
      pool.addColorStop(0, 'rgba(255,246,212,.10)');
      pool.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = pool;
      g.fillRect(110, 300, 290, 190);
    })();
    return c;
  }

  function paintSunGarden(world) {
    const W = world.width * TILE, H = world.height * TILE;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const map = world.map || [];
    const SKY_H = 7 * TILE;   // 0~6행 = 맑은 낮 하늘 (112px)

    // ① 쾌청한 파란 낮 하늘 — 위는 진한 하늘빛, 지평선 쪽은 밝은 하늘색
    const sky = g.createLinearGradient(0, 0, 0, SKY_H);
    sky.addColorStop(0, '#3fa9ee');
    sky.addColorStop(0.5, '#6ec7f6');
    sky.addColorStop(0.85, '#a6e0fc');
    sky.addColorStop(1, '#d8f4ff');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, SKY_H);
    // ② 뭉게구름 — 햇빛 받은 밝은 흰 구름
    const clouds = [[70, 38, 1.0], [190, 26, 0.8], [300, 46, 1.15], [470, 30, 0.9], [590, 52, 1.0], [36, 76, 0.7]];
    clouds.forEach(function (cl) {
      const cx = cl[0], cy = cl[1], s = cl[2];
      ellipse(g, cx, cy + 5 * s, 38 * s, 9 * s, 'rgba(196,232,252,.75)');
      ellipse(g, cx - 18 * s, cy + 1 * s, 20 * s, 11 * s, '#ffffff');
      ellipse(g, cx + 2 * s, cy - 5 * s, 24 * s, 14 * s, '#ffffff');
      ellipse(g, cx + 24 * s, cy + 1 * s, 18 * s, 10 * s, '#ffffff');
      ellipse(g, cx - 4 * s, cy + 6 * s, 28 * s, 7 * s, 'rgba(224,244,255,.92)');
      ellipse(g, cx + 2 * s, cy - 10 * s, 14 * s, 5 * s, 'rgba(255,255,255,.95)');
    });
    // ③ 해 — 오른쪽 위 따뜻한 햇살과 부드러운 햇무리
    const SX = W * 0.80, SY = 30, SR = 19;
    for (let k = 4; k >= 1; k--) ellipse(g, SX, SY, SR + k * 12, SR + k * 12, 'rgba(255,246,184,' + (0.05 + 0.04 * (4 - k)).toFixed(3) + ')');
    ellipse(g, SX, SY, SR + 3, SR + 3, 'rgba(255,250,210,.85)');
    ellipse(g, SX, SY, SR, SR, '#fff4b0');
    ellipse(g, SX - 3, SY - 3, SR - 5, SR - 5, '#fffbe0');
    // ④ 하늘 아래 먼 초록 숲 능선
    for (let x = -6; x < W + 6; x += 10) {
      const th = 8 + hash2(x, 3, 1231) * 15;
      ellipse(g, x + 5, SKY_H - 2, 9 + hash2(x, 4, 1232) * 5, th, hash2(x, 5, 1233) > 0.5 ? '#5fb874' : '#6fc480');
    }
    rect(g, 0, SKY_H - 5, W, 5, '#58b06e');

    // ⑤ 정원 바닥 타일
    for (let ty = 7; ty < world.height; ty++) {
      for (let tx = 0; tx < world.width; tx++) {
        const ch = tileChar(world, tx, ty);
        if (ch === 'W') paintSunHedge(g, tx, ty, map, W, H);
        else if (ch === 'p') paintSunStone(g, tx, ty, ty < 10);
        else paintSunGrass(g, tx, ty);   // 'm' 과 '~'(연못 밑은 아래 타원이 덮음)
      }
    }

    // ⑥ 연못 — 맑은 에메랄드·하늘빛 낮 연못. 밝은 물가 돌 테두리·햇살 윤슬·잔물결
    const CX = 20 * TILE, CY = 14.6 * TILE, RX = 8.2 * TILE, RY = 4.2 * TILE;
    const bx0 = Math.floor(CX - RX - 14), bx1 = Math.ceil(CX + RX + 14);
    const by0 = Math.floor(CY - RY - 14), by1 = Math.ceil(CY + RY + 14);
    for (let y = by0; y <= by1; y++) {
      for (let x = bx0; x <= bx1; x++) {
        const dx = (x + 0.5 - CX) / RX, dy = (y + 0.5 - CY) / RY;
        const q = dx * dx + dy * dy;
        if (q <= 1) {
          // 물빛 — 가장자리는 밝은 청록, 가운데는 깊은 에메랄드~하늘빛
          let col = q > 0.90 ? '#8fe6dc' : (q > 0.68 ? '#4fc9dc' : (q > 0.34 ? '#28aed6' : '#1b93c8'));
          // 햇살 반짝이는 윤슬 — 가운데 오른쪽에 부슬부슬
          const rx = Math.abs((x + 0.5 - CX - RX * 0.22) / (RX * 0.34));
          if (rx < 1) {
            const shim = Math.sin(y * 0.5 + x * 0.13) * 0.5 + 0.5;
            const k = (1 - rx) * (0.35 + 0.55 * shim) * (dy < 0.7 ? 1 : 0.6);
            if (k > 0.62) col = '#ffffff'; else if (k > 0.48) col = '#d6f8ff'; else if (k > 0.34) col = '#9eeaf4'; else if (k > 0.22) col = '#6fd8ec';
          }
          rect(g, x, y, 1, 1, col);
        } else if (q <= 1.15) {
          // 물가 돌 — 햇빛에 밝은 둥근 돌 테두리
          const tone = hash2(x >> 1, y >> 1, 1241);
          const edge = (q - 1) / 0.15;
          rect(g, x, y, 1, 1, edge < 0.4 ? '#f2ead2' : (tone > 0.55 ? '#d9cfb2' : '#c4b998'));
        } else if (q <= 1.26) {
          rect(g, x, y, 1, 1, 'rgba(70,132,78,.26)');
        } else if (q <= 1.36) {
          const tx2 = Math.floor(x / TILE), ty2 = Math.floor(y / TILE);
          if (tileChar(world, tx2, ty2) === 'm') {
            if (hash2(x, y, 1245) > 0.58) rect(g, x, y, 1, 1, hash2(x, y, 1246) > 0.5 ? '#5cb24a' : '#a6e27e');
            else if (hash2(x, y, 1247) > 0.9) rect(g, x, y, 1, 1, hash2(x, y, 1248) > 0.5 ? '#ffffff' : '#ffd1e3');
          }
        }
      }
    }
    // 연못 잔물결 — 맑은 물결 위에 가는 흰 획
    for (let i = 0; i < 46; i++) {
      const ang = hash2(i, 31, 1251) * Math.PI * 2;
      const rr = 0.25 + hash2(i, 32, 1252) * 0.62;
      const gx = Math.round(CX + Math.cos(ang) * RX * rr), gy = Math.round(CY + Math.sin(ang) * RY * rr);
      rect(g, gx, gy, 3 + Math.floor(hash2(i, 33, 1253) * 4), 1, 'rgba(230,252,255,' + (0.35 + hash2(i, 34, 1254) * 0.45).toFixed(2) + ')');
    }
    // ⑦ 해가 정원에 내려앉는 따뜻한 빛줄기 (오른쪽 위 해에서 왼쪽 아래로)
    poly(g, [[W * 0.78, 40], [W * 0.84, 44], [W * 0.52, H], [W * 0.30, H]], 'rgba(255,246,190,.07)');
    poly(g, [[W * 0.70, 44], [W * 0.74, 46], [W * 0.20, H], [W * 0.04, H]], 'rgba(255,246,190,.05)');
    poly(g, [[W * 0.86, 42], [W * 0.90, 46], [W * 0.74, H], [W * 0.60, H]], 'rgba(255,246,190,.045)');
    // ⑧ 바닥 위에 흩뿌린 꽃잎·반짝 가루 (움직임은 game.js가 그립니다)
    for (let i = 0; i < 130; i++) {
      const px = Math.floor(hash2(i, 41, 1261) * W), py = SKY_H + 8 + Math.floor(hash2(i, 42, 1262) * (H - SKY_H - 16));
      const k = hash2(i, 43, 1263);
      if (k > 0.72) rect(g, px, py, 1, 1, 'rgba(255,255,255,.65)');
      else if (k > 0.50) rect(g, px, py, 1, 1, 'rgba(255,214,232,.55)');
    }
    return c;
  }

  /* ---------------- 💎 2026-12-31(?v=20261231d) 광산화석존 오른쪽 「베이지 대리석 구역」 바닥 ---------------- */
  //  · 광산화석존(museum_mine) 오른쪽 구역 전체(왼쪽 유리 쇼케이스 2개·기둥 오른쪽 x=232 ~ 동쪽 끝벽 384, 벽 아래 64 ~ 남쪽 끝 288)를
  //    어두운 석재 바닥과 뚜렷이 구분되는 따뜻한 베이지 대리석 타일 + 얇은 황동/호두나무 경계 몰딩으로 칠합니다.
  //  · 타일은 16px 격자(오른쪽·아래 끝벽에 맞춤) · 밝은 베이지 두 톤이 번갈아 깔리고 타일마다 옅은 대리석 결·모서리 베벨
  //  · 왼쪽 경계(x 232)에 호두나무 몰딩(+양쪽 황동 선 · 황동 못), 위(벽 밑단)·아래(바닥 끝)에도 같은 몰딩을 둘러 구역을 표시합니다.
  //  · 까만/초진갈색 외곽선 없음 — 호두나무(#84573a·#6e4a2c)·황동(#e2c067·#c9a230)·따뜻한 베이지만 씁니다.
  function paintMuseumMineBeigeZone(g, world) {
    const W = world.width * TILE, H = world.height * TILE;          // 384 × 288
    const X0 = 232, Y0 = (world.wallRows || 4) * TILE;                // 232 · 64
    // 1) 베이지 대리석 타일 — 16px 격자(오른쪽·아래 끝벽 정렬)
    for (let ty = Math.floor(Y0 / TILE); ty < world.height; ty++) {
      for (let tx = Math.floor(X0 / TILE); tx < world.width; tx++) {
        const x = tx * TILE, y = ty * TILE;
        const lx = Math.max(x, X0), tw = x + TILE - lx;
        if (tw <= 0) continue;
        const base = ((tx + ty) % 2 === 0) ? '#e8d5b2' : '#dec9a1';
        rect(g, lx, y, tw, TILE, shade(base, (hash2(tx, ty, 511) - 0.5) * 0.05));
        // 타일 모서리 베벨 — 윗면·왼면 밝게, 아랫면·오른면 은은한 그늘
        rect(g, lx, y, tw, 1, 'rgba(255,248,228,.48)');
        rect(g, lx, y, 1, TILE, 'rgba(255,248,228,.34)');
        rect(g, lx, y + TILE - 1, tw, 1, 'rgba(150,118,80,.30)');
        rect(g, x + TILE - 1, y, 1, TILE, 'rgba(150,118,80,.22)');
        // 대리석 결 — 가늘게 흐르는 사선 한 줄 + 밝은 윤
        if (hash2(tx, ty, 512) > 0.40) {
          const sx = lx + 2 + Math.floor(hash2(tx, ty, 513) * 5);
          const sy = y + 3 + Math.floor(hash2(tx, ty, 514) * 7);
          const ex = Math.min(x + TILE - 2, sx + 5), ey = Math.min(y + TILE - 3, sy + 3);
          line(g, sx, sy, ex, ey, 'rgba(172,140,100,.34)');
          line(g, sx, sy - 1, Math.max(lx + 1, ex - 1), ey - 1, 'rgba(255,249,230,.32)');
        }
        // 아주 드문 황금 반짝 점
        if (hash2(tx, ty, 515) > 0.93) rect(g, lx + 4 + Math.floor(hash2(tx, ty, 516) * 6), y + 4 + Math.floor(hash2(tx, ty, 517) * 7), 1, 1, 'rgba(226,192,103,.8)');
      }
    }
    // 2) 벽 밑단 그늘 — 벽에 붙은 첫 줄을 살짝 가라앉힙니다
    const sg = g.createLinearGradient(0, Y0, 0, Y0 + 9);
    sg.addColorStop(0, 'rgba(68,46,26,.30)'); sg.addColorStop(1, 'rgba(68,46,26,0)');
    g.fillStyle = sg; g.fillRect(X0, Y0, W - X0, 9);
    // 3) 구역 안쪽 가는 인레이 실선 — 몰딩에서 8px 들어온 자리 (베이지 바닥의 격자 테두리)
    rect(g, X0 + 10, Y0 + 9, W - X0 - 12, 1, 'rgba(166,128,86,.38)');
    rect(g, X0 + 10, H - 12, W - X0 - 12, 1, 'rgba(166,128,86,.38)');
    rect(g, X0 + 10, Y0 + 9, 1, H - Y0 - 20, 'rgba(166,128,86,.38)');
    // 4) 황동·호두나무 경계 몰딩
    const walnut = '#8a5f3f', walnutD = '#6e4a2c', walnutL = '#a3744d', brass = '#c9a230', brassL = '#f2d27c';
    // 왼쪽 경계 몰딩 (x 232..240): 황동 하이라이트 1px + 호두나무 3px + 황동 1px + 그늘 1px + 바닥쪽 옅은 그림자
    rect(g, X0, Y0, 1, H - Y0, brassL);
    rect(g, X0 + 1, Y0, 3, H - Y0, walnut);
    rect(g, X0 + 2, Y0, 1, H - Y0, walnutL);
    rect(g, X0 + 4, Y0, 1, H - Y0, brass);
    rect(g, X0 + 5, Y0, 1, H - Y0, walnutD);
    rect(g, X0 + 6, Y0, 2, H - Y0, 'rgba(110,74,44,.20)');
    // 황동 못 — 24px 간격
    for (let yy = Y0 + 16; yy < H - 14; yy += 24) { rect(g, X0 + 2, yy, 1, 2, brassL); set(g, X0 + 2, yy, '#fff2bc'); }
    // 위 몰딩 (벽 밑단 y 64..69) · 아래 몰딩 (y 283..288)
    rect(g, X0 + 7, Y0, W - X0 - 7, 2, walnut);
    rect(g, X0 + 7, Y0, W - X0 - 7, 1, walnutL);
    rect(g, X0 + 7, Y0 + 2, W - X0 - 7, 1, brass);
    rect(g, X0 + 7, Y0 + 3, W - X0 - 7, 1, walnutD);
    rect(g, X0 + 7, H - 6, W - X0 - 7, 1, 'rgba(110,74,44,.16)');
    rect(g, X0 + 7, H - 5, W - X0 - 7, 1, brass);
    rect(g, X0 + 7, H - 4, W - X0 - 7, 2, walnut);
    rect(g, X0 + 7, H - 2, W - X0 - 7, 2, walnutD);
    // 모서리 황동 블록 (왼쪽 위·왼쪽 아래)
    rect(g, X0, Y0, 7, 5, brass); rect(g, X0, Y0, 7, 1, brassL);
    rect(g, X0, H - 6, 7, 6, brass); rect(g, X0, H - 6, 7, 1, brassL);
  }

  function buildGround(world) {
    const w = world.width * TILE, h = world.height * TILE;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    // ☀️ 숨겨진 낙원 — 맑은 낮 하늘·햇살·연못·정원을 한 장으로 그리는 전용 바닥
    if (world.interior && world.theme && world.theme.floorStyle === 'sungarden') return paintSunGarden(world);
    // 🦴 화석 발굴터 — 탁 트인 야외 노천 협곡 발굴터 한 장 (검은 실내 벽·테두리 없이 하늘·잔디 턱·3단 테라스)
    if (world.interior && world.theme && world.theme.floorStyle === 'fossilstrata') return paintFossilGround(world);
    for (let ty = 0; ty < world.height; ty++) {
      for (let tx = 0; tx < world.width; tx++) {
        if (world.interior) paintRoomTile(g, tx, ty, world);
        else paintTile(g, tx, ty, world);
      }
    }
    if (world.interior) {
      const th = world.theme || {};
      if (th.floorStyle === 'showroom') paintChevronFloor(g, world);
      if (th.wallStyle === 'showroom') paintShowroomWainscot(g, world);
      if (th.floorStyle === 'tentmat') paintTentFloor(g, world);
      if (th.wallStyle === 'tentcanvas') paintTentWall(g, world);
      // 🪨 동굴 물웅덩이 — 바닥 타일 위에 하나의 매끄러운 곡선으로 덮어 그리고, 동굴 아귀·종유석은 그 위에
      if (th.floorStyle === 'cavefloor') paintCavePools(g, world);
      if (th.floorStyle === 'cavefloor') paintCaveDetails(g, world);
      // ⛏️ 깊은 광산 — 거친 흙·자갈 바닥의 큰 결과 암벽 광맥·울퉁불퉁한 바위 밑단을 한 장에 덮어 그립니다
      if (th.floorStyle === 'minecave') paintMineCaveDetails(g, world);
      // 💎 2026-12-31(?v=20261231d) 광산화석존 — 오른쪽 보석 구역 전체(베이지 대리석 타일 + 황동/호두나무 경계 몰딩)
      if (th.floorStyle === 'minefloor' && world.id === 'museum_mine') paintMuseumMineBeigeZone(g, world);
      return c;
    }
    // 🏞️ 자연 지형 큰 곡선 — 연못은 하나의 매끄러운 타원으로, 남쪽 해변은 큰 곡선 해안선으로 덮어 그립니다
    paintPondOverlay(g, world);
    paintCoastOverlay(g, world);
    // 길·풀밭 위에 떨어진 나뭇잎, 꽃잎, 자갈 — 타일 그림 위에 아주 얇게
    for (let i = 0; i < 260; i++) {
      const px = Math.floor(hash2(i, 3, 7) * w);
      const py = Math.floor(hash2(i, 9, 11) * h);
      const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
      const ch = tileChar(world, tx, ty);
      const kind = hash2(i, 5, 13);
      if (ch === '.') {
        if (kind > 0.72) {                       // 떨어진 잎
          rect(g, px, py, 2, 1, hash2(i, 6, 3) > 0.5 ? '#6aab5e' : '#8fcf7e');
          rect(g, px + 1, py - 1, 1, 1, 'rgba(120,175,100,.55)');
        } else if (kind > 0.66) {                // 꽃잎 한 장
          rect(g, px, py, 1, 1, hash2(i, 7, 4) > 0.5 ? 'rgba(246,168,189,.75)' : 'rgba(247,224,138,.7)');
        } else {                                 // 풀결
          rect(g, px, py, 1, 1, 'rgba(120,175,100,.45)');
        }
      } else if (ch === '=' || ch === '#') {
        if (kind > 0.8) rect(g, px, py, 2, 1, 'rgba(120,175,100,.4)');
        else rect(g, px, py, 1, 1, 'rgba(255,255,255,.3)');
      } else if (ch === ':') {
        rect(g, px, py, 1, 1, kind > 0.5 ? 'rgba(255,255,255,.3)' : 'rgba(228,208,164,.6)');
      }
    }
    return c;
  }

  /* ---------------- ❄️ 눈 덮인 풍경 (화이트 크리스마스) ---------------- */
  // 12월 23~25일(한국 시각)에만 game.js가 씁니다. 여기서는 눈 그림만 만듭니다.
  // 땅은 눈밭 톤으로 덮고, 지붕·나무에는 소복이 앉은 눈을 따로 그려 겹쳐 그립니다.

  // 지붕 모양 — 각 건물 함수가 그리는 지붕 사다리꼴과 같은 수치입니다.
  // eaveY는 처마(지붕 아랫변) 높이, topK는 용마루 쪽 반폭 비율입니다.
  // sign은 지붕 앞에 걸린 간판 자리 — 눈이 간판을 덮지 않도록 빼 놓습니다.
  const SNOW_ROOFS = {
    house:      { w: 126, h: 114, half: 50, eave: 9,  roofH: 34, topK: 0.50, eaveY: -45 },
    bakery:     { w: 150, h: 122, half: 62, eave: 9,  roofH: 34, topK: 0.50, eaveY: -53, sign: [-25, -83, 25, -53] },
    shop:       { w: 150, h: 122, half: 62, eave: 9,  roofH: 34, topK: 0.50, eaveY: -53, sign: [-37, -79, 37, -55] },
    mafia_hall: { w: 158, h: 140, half: 64, eave: 11, roofH: 40, topK: 0.46, eaveY: -59, sign: [-42, -87, 42, -57] },
    holdem_pub: { w: 146, h: 130, half: 58, eave: 11, roofH: 34, topK: 0.46, eaveY: -55, sign: [-43, -83, 43, -53] },
    shelter:    { w: 144, h: 124, half: 58, eave: 10, roofH: 36, topK: 0.52, eaveY: -51 },
    salon:      { w: 116, h: 92,  half: 48, eave: 8,  roofH: 24, topK: 0.50, eaveY: -40 },
    // 🪚 목공소(공방 가구점) — wallW 124 · wallH 54 · roofH 34 지붕과 같은 수치 (2026-12-23)
    workshop:   { w: 150, h: 122, half: 62, eave: 9,  roofH: 34, topK: 0.50, eaveY: -53 }
  };

  // 지붕 위에 소복이 앉은 눈 — 지붕 사다리꼴을 그대로 따라 그립니다.
  function snowRoof(o) {
    const kind = o.kind === 'house' ? 'house' : o.kind;
    const base = SNOW_ROOFS[kind];
    if (!base) return null;
    // 🏡 2·3층집은 지붕이 그만큼 위에 있습니다 — 눈도 그 높이에 앉힙니다
    const lv = kind === 'house' ? Math.max(0, Math.min(2, (Math.round(Number(o.level) || 1)) - 1)) : 0;
    const s = lv ? Object.assign({}, base, { h: base.h + lv * 30, eaveY: base.eaveY - lv * 30 }) : base;
    return sprite('snowroof:' + kind + ':' + (o.flip ? 1 : 0) + ':L' + lv, s.w, s.h, function (g) {
      if (o.flip) g.scale(-1, 1);
      const half = s.half, eave = s.eave;
      const rB = s.eaveY, rT = rB - s.roofH;

      // 지붕 윗면 안쪽을 하얗게 — 위는 눈처럼 밝고 아래로 갈수록 살짝 푸른 그늘
      g.save();
      g.beginPath();
      g.moveTo(-half - eave + 2, rB - 2);
      g.lineTo(half + eave - 2, rB - 2);
      g.lineTo(half * s.topK, rT + 1);
      g.lineTo(-half * s.topK, rT + 1);
      g.closePath();
      // 지붕 앞에 걸린 간판 자리는 눈에서 빼 둡니다(가운데를 비운 채로 클립)
      if (s.sign) {
        g.moveTo(s.sign[0], s.sign[1]);
        g.lineTo(s.sign[2], s.sign[1]);
        g.lineTo(s.sign[2], s.sign[3]);
        g.lineTo(s.sign[0], s.sign[3]);
        g.closePath();
      }
      g.clip('evenodd');
      const grd = g.createLinearGradient(0, rT, 0, rB);
      // 2026-12-23: 밤에도 회색으로 죽지 않도록 반투명 대신 불투명한 크림화이트 → 연하늘 그늘
      // 소복한 볼륨 — 윗면은 밝은 크림화이트로 두껍게 덮고, 처마 쪽 아래 1/4만 연하늘 그늘
      grd.addColorStop(0, '#fbfdff');
      grd.addColorStop(0.72, '#f4faff');
      grd.addColorStop(1, '#d9e6f4');
      g.fillStyle = grd;
      g.fillRect(-half - eave, rT - 2, (half + eave) * 2 + 4, s.roofH + 6);
      // 눈결 — 옅은 그늘과 반짝임을 섞어 밋밋하지 않게
      for (let i = 0; i < 110; i++) {
        const px = -half - eave + Math.floor(hash2(i, 1, 131) * (half + eave) * 2);
        const py = rT + Math.floor(hash2(i, 2, 137) * (s.roofH - 2));
        if (hash2(i, 3, 139) > 0.55) rect(g, px, py, 2, 1, '#d3e2f1');
        else rect(g, px, py, 1, 1, '#ffffff');
      }
      g.restore();

      // 용마루에 소복히 솟은 눈 — 둥근 융기
      rect(g, -half * s.topK - 2, rT + 1, half * s.topK * 2 + 4, 3, '#fbfdff');
      rect(g, -half * s.topK + 2, rT, half * s.topK * 2 - 4, 2, '#ffffff');
      rect(g, -half * s.topK + 5, rT - 1, half * s.topK * 2 - 10, 1, '#ffffff');
      // 처마 끝에 도톰하게 매달린 눈 — 들쭉날쭉한 눈 턱 (2~4px 뭉치)
      for (let x = -half - eave + 1; x < half + eave - 4; x += 4) {
        const n = hash2(x, 11, 151);
        const th = 2 + Math.round(n * 2.4);
        rect(g, x, rB - 4, 4, th + 2, '#f8fbff');
        rect(g, x + 1, rB - 4 + th + 2, 3, 1, '#d9e6f4');
      }
      // 양쪽 처마 모서리에 뭉친 눈
      rect(g, -half - eave + 1, rB - 5, 6, 5, '#f8fbff');
      rect(g, -half - eave + 2, rB, 5, 1, '#d9e6f4');
      rect(g, half + eave - 7, rB - 5, 6, 5, '#f8fbff');
      rect(g, half + eave - 7, rB, 5, 1, '#d9e6f4');
    });
  }

  // 나무·우물·벤치 위에 소복히 앉은 눈 — 예전처럼 윗부분을 넓고 도톰하게 덮되,
  // 반투명 회색이 아니라 불투명한 크림화이트(#f8fbff)와 연하늘 그늘(#d9e6f4)로만 그립니다.
  // source-atop 클립이라 스프라이트 바깥으로 유령 돔이 생기지 않고, 잎·줄기 아랫부분은 그대로 보입니다.
  // 윗부분의 과일이 눈 모자에 살짝 덮여도 자연스럽게 포근하게 쌓습니다.
  function snowDust(base, edgeY, seed) {
    const c = document.createElement('canvas');
    c.width = base.canvas.width; c.height = base.canvas.height;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(base.canvas, 0, 0);
    const w = c.width, h = c.height;
    g.globalCompositeOperation = 'source-atop';
    const yBase = base.ay + edgeY;
    // 밑단을 2px 뭉치로 굽이치게 — 도톰한 눈이 소복히 내려앉은 윤곽
    const edgeAt = function (x) {
      const q = x >> 1;
      return Math.round(yBase + (hash2(q, 1, seed) - 0.5) * 6 + Math.sin(q * 0.45 + seed) * 1.6);
    };
    // ① 소복한 눈 본체 — 위에서 밑단까지 불투명 크림화이트
    g.fillStyle = SNOW_WHITE;
    for (let x = 0; x < w; x++) {
      const e = edgeAt(x);
      if (e > 0) g.fillRect(x, 0, 1, e);
    }
    // ② 밑단 그늘 — 아래 2px는 연하늘 그늘로 두께가 도드라지게
    g.fillStyle = SNOW_SHADE;
    for (let x = 0; x < w; x++) {
      const e = edgeAt(x);
      g.fillRect(x, e - 2, 1, 2);
      if (hash2(x, 4, seed + 1) > 0.55) g.fillRect(x, e - 3, 1, 1);
    }
    // ③ 밑단에 맺힌 눈 뭉치 — 아래로 살짝 흘러내린 포근한 눈방울
    for (let x = 0; x < w; x += 2) {
      const e = edgeAt(x);
      const n = hash2(x, 7, seed + 1);
      if (n > 0.42) {
        g.fillStyle = SNOW_WHITE;
        g.fillRect(x, e, n > 0.78 ? 3 : 2, 1 + (n > 0.78 ? 2 : 1));
        g.fillStyle = SNOW_SHADE;
        g.fillRect(x, e + 1 + (n > 0.78 ? 2 : 1), 2, 1);
      }
    }
    // ④ 눈결 — 옅은 연하늘 그늘과 반짝임으로 밋밋하지 않게
    for (let i = 0; i < w * 2; i++) {
      const x = Math.floor(hash2(i, 11, seed + 2) * w);
      const e = edgeAt(x);
      const y = Math.floor(hash2(i, 12, seed + 3) * Math.max(1, e));
      g.fillStyle = hash2(i, 13, seed + 4) > 0.5 ? '#e6eff9' : '#ffffff';
      g.fillRect(x, y, hash2(i, 14, seed + 5) > 0.8 ? 2 : 1, 1);
    }
    return { canvas: c, ax: base.ax, ay: base.ay };
  }

  // 평지붕 건물(재즈바) 위에 소복히 앉은 눈 — 처마 윗면을 도톰하게 덮고, 들쭉날쭉한 눈 턱이 흘러내립니다
  function snowLid(base, topY, halfW, seed) {
    const c = document.createElement('canvas');
    c.width = base.canvas.width; c.height = base.canvas.height;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(base.canvas, 0, 0);
    const y = base.ay + topY;
    const x0 = base.ax - halfW, w = halfW * 2;
    // 윗면 소복한 눈 — 윗변을 2px 뭉치로 굽이치게, 도톰하게 7px
    for (let x = x0; x < x0 + w; x += 2) {
      const q = (x - x0) >> 1;
      const top = y - 4 - Math.round(hash2(q, 3, seed) * 2 + Math.sin(q * 0.5 + seed) * 0.8);
      g.fillStyle = '#fbfdff';
      g.fillRect(x, top, 2, (y + 3) - top);
    }
    g.fillStyle = '#d9e6f4';
    g.fillRect(x0, y + 1, w, 2);
    // 들쭉날쭉한 눈 턱 — 처마 아래로 도톰하게 흘러내린 눈 (1~4px)
    for (let x = x0 + 1; x < x0 + w - 2; x += 3) {
      const n = hash2(x, 7, seed);
      if (n > 0.36) {
        const th = 1 + Math.round(n * 3);
        g.fillStyle = '#f8fbff';
        g.fillRect(x, y + 2, 2, th + 1);
        g.fillStyle = '#d9e6f4';
        g.fillRect(x, y + 2 + th, 2, 1);
      }
    }
    // 반짝임
    for (let i = 0; i < 40; i++) {
      g.fillStyle = '#ffffff';
      g.fillRect(x0 + Math.floor(hash2(i, 3, seed) * w), y - 4 + Math.floor(hash2(i, 4, seed) * 5), 1, 1);
    }
    return { canvas: c, ax: base.ax, ay: base.ay };
  }

  // 어떤 오브젝트에 눈을 얹을지 — 건물은 지붕, 나무는 잎 맨 윗윤곽에만 얇게.
  // 해변 소품(해먹·조개·낚싯대·파라솔 등)은 눈 모자를 얹지 않습니다.
  function snowCapFor(o, base) {
    if (!o || !base) return null;
    if (o.kind === 'tree' || o.kind === 'cherry') {
      const big = o.size === 'big';
      return snowDust(base, big ? -24 : -18, big ? 3 : 5);
    }
    // 우물 지붕과 벤치 등빡이에도 눈이 앉습니다
    if (o.kind === 'well') return snowDust(base, -33, 7);
    if (o.kind === 'bench') return snowDust(base, -17, 9);
    // 🪨 바깥 맵 비밀 동굴 입구 — 입구 아치 위 바위 능선에 소복한 눈 (동굴 내부엔 눈 없음)
    if (o.kind === 'cave') return snowDust(base, -78, 13);
    // 🥃 재즈바는 평지붕 — 처마 윗면에 얇게 앉은 눈만
    if (o.kind === 'jazzbar') return snowLid(base, -65, 60, 11);
    return snowRoof(o);
  }

  // 눈 덮인 땅 — 원래 바닥 위에 불투명한 도트 눈밭을 깝니다.
  //  · 마을 잔디·흙길·돌광장·텃밭은 타일 눈 톤 + 눈결 그늘·반짝임
  //  · 남쪽 해변·연못은 paintCoastOverlay·paintPondOverlay를 snow 모드로 다시 그려
  //    같은 1px 곡선(coastTopY·coastSeaY·pondField)을 그대로 따라가며 네모 타일이 곡선 위에 덮이지 않게 합니다.
  //  · 해변 모래는 살짝 차가운 겨울 모래 톤, 바다는 푸른 물빛 그대로(거품·젖은 모래 띠는 겨울 톤).
  function buildSnowGround(world) {
    const base = buildGround(world);
    const c = document.createElement('canvas');
    c.width = base.width; c.height = base.height;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(base, 0, 0);

    const at = (tx, ty) => tileChar(world, tx, ty);
    // 타일 종류별 불투명 눈 바탕 — 잔디가 가장 하얗고, 밟고 다니는 흙길·광장·밭은 살짝 푸른 기
    const TILE_BASE = { '.': SNOW_MAIN, '#': SNOW_PATH, '=': SNOW_STONE, 'v': SNOW_SOIL, 'V': SNOW_SOIL };

    for (let ty = 0; ty < world.height; ty++) {
      for (let tx = 0; tx < world.width; tx++) {
        const ch = at(tx, ty);
        const toneBase = TILE_BASE[ch];
        if (!toneBase) continue;   // 물(~)·모래(:)·나무다리(b)는 곡선 오버레이가 그대로/겨울 톤으로 그립니다
        const x = tx * TILE, y = ty * TILE;
        rect(g, x, y, TILE, TILE, snowTone(tx, ty, toneBase));
        // 타일마다 은은한 눈결 — 넓은 눈밭이 판처럼 보이지 않게 (모두 불투명 1px 도트)
        const n = hash2(tx, ty, 311);
        if (n > 0.52) {
          rect(g, x + Math.floor(hash2(tx, ty, 312) * 11), y + Math.floor(hash2(tx, ty, 313) * 12), 4, 2, '#fbfdff');
        }
        if (n < 0.52) {
          rect(g, x + 2 + Math.floor(hash2(tx, ty, 314) * 9), y + 2 + Math.floor(hash2(tx, ty, 315) * 11), 3, 1, n < 0.22 ? SNOW_SHADE : SNOW_LAV);
        }
        if (ch === '#' && n > 0.35) rect(g, x + 1, y + Math.floor(hash2(tx, ty, 316) * 13), 2, 1, '#dfe9f5');
        if (ch === '=' && n > 0.42) {
          rect(g, x + Math.floor(hash2(tx, ty, 317) * 10), y + 7, 5, 1, '#dfe8f5');
          rect(g, x + 4, y + 1 + Math.floor(hash2(tx, ty, 318) * 10), 1, 4, '#e6eef8');
        }
        if (hash2(tx, ty, 319) > 0.80) {
          rect(g, x + 1 + Math.floor(hash2(tx, ty, 320) * 13), y + 1 + Math.floor(hash2(tx, ty, 321) * 13), 1, 1, SNOW_HI);
        }
      }
    }

    // 연못·남쪽 해변 — buildGround와 같은 1px 곡선 함수를 snow 모드로 다시 그립니다
    paintPondOverlay(g, world, true);
    paintCoastOverlay(g, world, true);

    // 눈결 반짝임 — 실제로 눈이 덮인 픽셀에만 (곡선 밖 해변 모래·바다·연못·나무다리는 제외)
    const W = c.width, H = c.height;
    const isSnowAt = function (px, py) {
      const tx = px >> 4, ty = py >> 4;
      const ch = at(tx, ty);
      if (ch === 'b') return false;
      if (px >= POND_BOX.x0 && px < POND_BOX.x1 && py >= POND_BOX.y0 && py < POND_BOX.y1) {
        return pondField(px + 0.5, py + 0.5) < POND_T_SAND;
      }
      if (py >= COAST_Y0) {
        if (ch === '#') return true;
        // ❄️ 잔디·마른 모래사장 둘 다 눈 — 젖은 모래 띠와 바다만 제외
        return py + 0.5 < coastSeaY(px + 0.5) - COAST_WET_W - 1;
      }
      return ch !== '~' && ch !== ':';
    };
    for (let i = 0; i < 1100; i++) {
      const px = Math.floor(hash2(i, 5, 331) * W);
      const py = Math.floor(hash2(i, 6, 333) * H);
      if (!isSnowAt(px, py)) continue;
      if (hash2(i, 8, 337) > 0.55) rect(g, px, py, 1, 1, SNOW_HI);
      else rect(g, px, py, 1, 1, hash2(i, 9, 338) > 0.5 ? SNOW_SHADE : SNOW_LAV);
    }
    return c;
  }

  /* ---------------- 오브젝트 스프라이트 ---------------- */
  const cache = new Map();

  function sprite(key, w, h, draw, anchorY) {
    const id = key;
    if (cache.has(id)) return cache.get(id);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.translate(Math.round(c.width / 2), Math.round(c.height - (anchorY == null ? 4 : anchorY)));
    draw(g);
    const out = { canvas: c, ax: Math.round(c.width / 2), ay: Math.round(c.height - (anchorY == null ? 4 : anchorY)) };
    cache.set(id, out);
    return out;
  }

  function shadow(g, rx, ry, alpha) {
    ellipse(g, 0, -1, rx, ry, 'rgba(40,64,36,' + (alpha || 0.22) + ')');
  }

  /* --- 나무 --- */
  // 나무 몸통·잎 — fruitTree와 tree가 함께 씁니다(원점은 나무 발밑)
  function treeShape(g) {
    shadow(g, 12, 3.4, 0.24);
    rect(g, -2, -10, 4, 10, '#8a5f43');
    rect(g, -2, -10, 1, 10, '#734b34');
    rect(g, 1, -7, 1, 4, '#9c7150');
    // 가지
    rect(g, -5, -13, 4, 2, '#7d5539');
    rect(g, 2, -12, 4, 2, '#7d5539');
    // 잎 덩어리
    ellipse(g, 0, -23, 13.4, 11.2, C.leaf);
    ellipse(g, -7.5, -16, 7.6, 6.2, C.leaf);
    ellipse(g, 7.5, -16, 7.6, 6.2, C.leaf);
    ellipse(g, 0, -28, 9.2, 6.2, C.leafLight);
    ellipse(g, -8.5, -19, 4.6, 3.4, C.leafLight);
    ellipse(g, 3.5, -12.6, 9.6, 3.4, C.leafDark);
    ellipse(g, -2, -31.5, 6.4, 2.6, shade(C.leafLight, .12));
    // 잎 결
    for (let i = 0; i < 16; i++) {
      const a = hash2(i, 2, 3) * Math.PI * 2;
      const r = Math.sqrt(hash2(i, 4, 5)) * 10;
      rect(g, Math.round(Math.cos(a) * r), Math.round(-22 + Math.sin(a) * r * 0.8), 1, 1, i % 2 ? C.leafDark : C.leafLight);
    }
    rect(g, -1, -8, 2, 1, '#6b4630');
  }

  function tree(size) {
    const s = size === 'big' ? 1.28 : 1;
    return sprite('tree:' + size, 40 * s + 10, 46 * s + 10, function (g) {
      g.scale(s, s);
      treeShape(g);
    });
  }

  /* --- 🍊 열매 맺은 나무 (귤·사과·배·체리) --- */
  // 열매 색 — 몸통색/밝은면/그늘
  const FRUIT_PAL = {
    tangerine: ['#f08a2a', '#ffbc63', '#c46b18'],
    apple: ['#e05a56', '#ff9a90', '#b8453f'],
    pear: ['#c9d86a', '#e6efa0', '#a7b74e'],
    cherry: ['#cf3b4e', '#f0687a', '#9c2434']
  };
  // 잎 덩어리 안쪽 열매 자리 (나무 발밑 기준 좌표)
  const FRUIT_SPOTS = [
    [-8, -24], [5.5, -25.5], [-1.5, -19], [8, -18.5], [-11, -17.5], [1.5, -30], [10.5, -24]
  ];
  // 🌱 덜 익은 풋열매 — 초록 잎과 확실히 다른 밝은 연두(몸통/하이라이트/그늘)
  const UNRIPE_PAL = ['#b2ec80', '#f4ffd9', '#67b95a'];

  // stage: 'unripe'(딴 직후 0~60초 풋열매) → 'ripe'(수확 가능한 익은 과일)
  // 2026-12-19: 꽃(flower) 단계를 없애고 풋열매 → 익은 과일 2단계로 단순화했습니다.
  function fruitTree(size, fruit, stage) {
    const s = size === 'big' ? 1.28 : 1;
    const st = stage === 'unripe' ? 'unripe' : 'ripe';
    const pal = FRUIT_PAL[fruit] || FRUIT_PAL.apple;
    return sprite('fruit-tree:' + size + ':' + fruit + ':' + st, 40 * s + 10, 46 * s + 10, function (g) {
      g.scale(s, s);
      treeShape(g);
      if (st === 'unripe') {
        // 이제 꽃 없이 바로 작고 밝은 연두 풋열매가 잎 위에 맺힙니다
        FRUIT_SPOTS.forEach(function (p, i) {
          const x = p[0], y = p[1];
          if (fruit === 'cherry') {
            rect(g, x, y - 3, 1, 3, '#6b4630');
            rect(g, x + 1, y - 2, 1, 2, '#6b4630');
            ellipse(g, x - 0.8, y + 0.8, 1.7, 1.6, UNRIPE_PAL[2]);
            ellipse(g, x + 1.4, y + 1.2, 1.6, 1.5, UNRIPE_PAL[2]);
            ellipse(g, x - 0.8, y + 0.7, 1.3, 1.2, UNRIPE_PAL[0]);
            ellipse(g, x + 1.4, y + 1.1, 1.2, 1.1, UNRIPE_PAL[0]);
            set(g, x - 1, y, UNRIPE_PAL[1]);
            set(g, x + 1, y + 1, UNRIPE_PAL[1]);
          } else {
            if (i % 2 === 0) rect(g, x, y - 3, 1, 2, '#6b4630');
            ellipse(g, x, y, 2.2, 2.0, UNRIPE_PAL[2]);
            ellipse(g, x, y - 0.2, 1.8, 1.6, UNRIPE_PAL[0]);
            set(g, x - 1, y - 1, UNRIPE_PAL[1]);
            set(g, x, y - 2, UNRIPE_PAL[1]);
          }
        });
        return;
      }
      // 다 자란 익은 과일 (수확 가능) — 기존 모습 그대로
      FRUIT_SPOTS.forEach(function (p, i) {
        const x = p[0], y = p[1];
        if (fruit === 'cherry') {
          // 체리는 두 알이 줄기 하나에 매달립니다
          rect(g, x, y - 3, 1, 3, '#6b4630');
          rect(g, x + 1, y - 2, 1, 2, '#6b4630');
          ellipse(g, x - 1.2, y + 1.4, 2.1, 2.1, pal[0]);
          ellipse(g, x + 1.8, y + 1.8, 2, 2, pal[2]);
          set(g, x - 2, y, pal[1]);
          set(g, x + 1, y + 1, pal[1]);
        } else {
          if (i % 2 === 0) rect(g, x, y - 4, 1, 2, '#6b4630');
          ellipse(g, x, y, 3, 2.9, pal[0]);
          ellipse(g, x - 0.8, y - 1, 1.7, 1.4, pal[1]);
          set(g, x + 1.4, y + 1.2, pal[2]);
        }
      });
    });
  }

  function cherryTree(size) {
    const s = size === 'big' ? 1.3 : 1.05;
    return sprite('cherry:' + size, 44 * s + 10, 50 * s + 10, function (g) {
      g.scale(s, s);
      shadow(g, 13, 3.6, 0.24);
      rect(g, -2.5, -12, 5, 12, '#7b5240');
      rect(g, -2.5, -12, 1.5, 12, '#65412f');
      rect(g, -6, -15, 4, 2, '#6f4835');
      rect(g, 3, -14, 4, 2, '#6f4835');
      ellipse(g, 0, -26, 15, 12, C.cherry);
      ellipse(g, -9, -18, 8, 6.4, C.cherry);
      ellipse(g, 9, -18, 8, 6.4, C.cherry);
      ellipse(g, -2, -31, 9, 6, C.cherryLight);
      ellipse(g, 6, -20, 5.5, 3.6, C.cherryLight);
      ellipse(g, 2, -14, 10, 3.4, C.cherryDark);
      for (let i = 0; i < 18; i++) {
        const a = hash2(i, 6, 9) * Math.PI * 2;
        const r = Math.sqrt(hash2(i, 7, 2)) * 12;
        rect(g, Math.round(Math.cos(a) * r), Math.round(-26 + Math.sin(a) * r * 0.85), 1, 1,
          i % 3 === 0 ? '#ffffff' : C.cherryDark);
      }
    });
  }

  function bush() {
    return sprite('bush', 28, 20, function (g) {
      shadow(g, 9, 2.6, 0.2);
      ellipse(g, 0, -6, 10, 6.4, C.leaf);
      ellipse(g, -6, -5, 6, 4.6, C.leaf);
      ellipse(g, 6, -5, 6, 4.6, C.leafDark);
      ellipse(g, -2, -9, 6, 3.4, C.leafLight);
      rect(g, -4, -6, 1, 1, '#e86f61');
      rect(g, 3, -4, 1, 1, '#e86f61');
      rect(g, 6, -7, 1, 1, '#f4a0a0');
    });
  }

  /* --- 🎄 크리스마스 소품 --- */
  function star(g, cx, cy, r, color, light) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (Math.PI / 5) * i;
      const rr = i % 2 ? r * 0.44 : r;
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    poly(g, pts, color);
    if (light) {
      poly(g, pts.map(function (p) { return [cx + (p[0] - cx) * 0.45 - 0.8, cy + (p[1] - cy) * 0.45 - 0.8]; }), light);
    }
  }

  // 전구 자리 — 나무 발밑 기준 (게임이 밤에 이 자리에서 반짝입니다)
  const XMAS_LIGHTS = [
    [-20, -20, 0], [-9, -26, 1], [3, -22, 2], [15, -24, 0], [-14, -34, 2],
    [-3, -38, 1], [9, -36, 0], [-18, -44, 1], [-6, -50, 2], [6, -52, 1],
    [14, -46, 2], [0, -62, 0], [-10, -60, 2], [-3, -74, 1], [8, -70, 0],
    [2, -84, 2]
  ];
  const LIGHT_COLORS = ['#fff0b0', '#ffcf6e', '#ff9a6a'];

  // 마을 광장의 큰 크리스마스 트리 (가로 3 × 세로 3칸 자리)
  function xmasTree() {
    return sprite('xmas:tree', 80, 116, function (g) {
      shadow(g, 24, 6.4, 0.26);
      // 케이크 받침처럼 낮은 눈 둔덕
      ellipse(g, 0, -2, 25, 5.6, 'rgba(246,251,255,.85)');
      ellipse(g, 0, -3, 20, 4, '#fdfeff');
      // 나무 기둥
      rect(g, -5, -16, 10, 16, '#6b4630');
      rect(g, -5, -16, 3, 16, '#7f573a');
      rect(g, -2, -12, 1, 8, '#8f6544');

      // 잎 — 아래 세 단 + 위 세 단 (전나무)
      const tiers = [
        { y: -14, w: 30, h: 22, c: '#2f6b46', c2: '#3c8155' },
        { y: -28, w: 26, h: 22, c: '#357a4d', c2: '#438d5c' },
        { y: -42, w: 21, h: 20, c: '#3a8553', c2: '#4a9863' },
        { y: -55, w: 16, h: 18, c: '#3f8f58', c2: '#52a26a' },
        { y: -67, w: 11, h: 16, c: '#44995d', c2: '#58ab70' }
      ];
      tiers.forEach(function (t, i) {
        poly(g, [[-t.w, t.y], [t.w, t.y], [0, t.y - t.h]], t.c);
        poly(g, [[-t.w * 0.6, t.y], [t.w * 0.12, t.y], [0, t.y - t.h * 0.8]], t.c2);
        // 가지 끝 톱니 — 아래로 살짝 삐져나온 잎
        for (let k = -t.w + 3; k < t.w - 2; k += 5) {
          rect(g, k, t.y - 1, 3, 2, t.c);
          rect(g, k + 1, t.y + 1, 2, 1, shade(t.c, -0.12));
        }
        // 잎 결 — 작은 바늘 무늬
        for (let k = -t.w + 4; k < t.w - 3; k += 4) {
          const fy = t.y - 3 - (hash2(i, k, 7) * 6);
          rect(g, k, Math.round(fy), 1, 2, 'rgba(24,64,44,.28)');
        }
        // 눈이 소복이 앉은 가장자리 (양쪽 경사면을 따라)
        for (let k = 0; k < 7; k++) {
          const f = k / 7;
          const y = Math.round(t.y - t.h * f);
          const hw = t.w * (1 - f);
          rect(g, Math.round(-hw), y, 3, 1, 'rgba(250,254,255,.82)');
          rect(g, Math.round(hw) - 2, y, 3, 1, 'rgba(250,254,255,.82)');
        }
        // 밑단에 맺힌 눈 한 줌
        for (let k = -t.w + 4; k < t.w - 3; k += 7) {
          rect(g, k, t.y - 1, 2, 1, 'rgba(248,253,255,.55)');
        }
      });

      // 리본·오너먼트·전구는 나무 실루엣 안쪽에만 그립니다(나무 밖으로 튀지 않게)
      g.save();
      g.beginPath();
      tiers.forEach(function (t) {
        g.moveTo(-t.w, t.y);
        g.lineTo(t.w, t.y);
        g.lineTo(0, t.y - t.h);
        g.closePath();
      });
      g.clip();

      // 빨간 리본 — 나무를 감아 내려가는 띠
      const ribbon = [
        [[-24, -19], [-8, -23], [-5, -21], [-21, -16]],
        [[0, -25], [18, -29], [19, -26], [2, -22]],
        [[-20, -31], [-6, -36], [-3, -33], [-18, -28]],
        [[1, -39], [15, -43], [16, -40], [3, -36]],
        [[-14, -46], [-3, -51], [-1, -48], [-12, -43]],
        [[1, -56], [9, -60], [10, -57], [3, -53]]
      ];
      ribbon.forEach(function (r) { poly(g, r, '#c8402f'); });
      // 리본 매듭 두 개
      [[-15, -28], [12, -40]].forEach(function (b) {
        poly(g, [[b[0] - 5, b[1] - 2], [b[0], b[1] - 6], [b[0] + 1, b[1] - 1], [b[0] - 3, b[1] + 2]], '#e0503a');
        poly(g, [[b[0] + 1, b[1] - 1], [b[0] + 6, b[1] - 4], [b[0] + 5, b[1] + 2], [b[0] + 1, b[1] + 1]], '#e0503a');
        set(g, b[0], b[1] - 1, '#f6b0a0');
      });

      // 오너먼트 — 빨강·금색 공
      const balls = [
        [-16, -18, '#e0453a'], [-5, -16, '#f2c14e'], [8, -17, '#e0453a'], [15, -21, '#f2c14e'],
        [-11, -25, '#f2c14e'], [2, -27, '#e0453a'], [12, -28, '#e0453a'], [-6, -35, '#f2c14e'],
        [5, -39, '#e0453a'], [-9, -47, '#e0453a'], [3, -52, '#f2c14e'], [-4, -61, '#e0453a'],
        [5, -65, '#f2c14e'], [-2, -75, '#e0453a']
      ];
      balls.forEach(function (b) {
        ellipse(g, b[0], b[1], 2.6, 2.6, b[2]);
        rect(g, Math.round(b[0] - 1), Math.round(b[1] - 1), 1, 1, 'rgba(255,255,255,.8)');
        rect(g, Math.round(b[0]), Math.round(b[1] - 4), 1, 2, '#b8933a');
      });

      // 전구 — 밤에는 게임이 이 위에 따뜻한 불빛을 더합니다
      XMAS_LIGHTS.forEach(function (l) {
        const c = LIGHT_COLORS[l[2] || 0];
        ellipse(g, l[0], l[1], 1.6, 1.6, 'rgba(58,42,26,.30)');
        rect(g, Math.round(l[0]), Math.round(l[1]), 1, 1, c);
      });
      g.restore();

      // 꼭대기 황금 별 + 리본
      ellipse(g, 0, -86, 5, 3, '#c8402f');
      poly(g, [[-6, -88], [0, -92], [1, -86], [-5, -86]], '#e0503a');
      poly(g, [[1, -86], [6, -91], [6, -85], [1, -86]], '#e0503a');
      star(g, 0, -100, 9.5, '#e8b64c', '#fff2b0');
      set(g, -1, -102, '#ffffff');
      set(g, 1, -98, '#fff8d8');
    });
  }

  // 눈사람 — 목도리 두른 도트 눈사람
  function snowman(tint) {
    const scarf = tint === 'mint' ? ['#79b894', '#a5d4b4'] : tint === 'blue' ? ['#6f9dc9', '#a3c6e4'] : ['#d94b45', '#ef8078'];
    return sprite('snowman:' + (tint || 'red'), 26, 34, function (g) {
      shadow(g, 8, 2.6, 0.22);
      // 아래 몸통
      ellipse(g, 0, -7, 7.6, 6.8, '#f7fbff');
      ellipse(g, 2.2, -5, 4.8, 4.6, 'rgba(206,224,240,.5)');
      // 머리
      ellipse(g, 0, -17.5, 5.6, 5.2, '#fbfeff');
      ellipse(g, 1.8, -16, 3.2, 3, 'rgba(206,224,240,.4)');
      // 단추 세 개
      rect(g, -0.5, -10, 1, 1, '#4a4a55');
      rect(g, -0.5, -7.5, 1, 1, '#4a4a55');
      rect(g, -0.5, -5, 1, 1, '#4a4a55');
      // 팔 — 나뭇가지
      rect(g, -11, -16, 5, 1, '#8a5f43');
      rect(g, -12.5, -19, 1, 3, '#8a5f43');
      rect(g, 6, -16, 5, 1, '#8a5f43');
      rect(g, 11, -19, 1, 3, '#8a5f43');
      // 목도리 (머리와 몸 사이 목)
      rect(g, -6, -13.5, 12, 2.5, scarf[0]);
      rect(g, -6, -13.5, 12, 1, scarf[1]);
      rect(g, 4, -13.5, 3, 6, scarf[0]);
      rect(g, 4, -8.5, 3, 1, scarf[1]);
      // 얼굴 — 눈 두 개와 당근 코
      rect(g, -2.6, -19, 1, 1, '#3a2f28');
      rect(g, 1.6, -19, 1, 1, '#3a2f28');
      rect(g, -0.6, -17.4, 3, 1, '#e08a3a');
      rect(g, 2.2, -17.4, 1, 1, '#f2a860');
      // 빨간 털모자 — 챙 + 모자통 + 흰 방울
      rect(g, -5.6, -23, 11.2, 2, scarf[0]);
      rect(g, -5.6, -23, 11.2, 1, scarf[1]);
      rect(g, -3.6, -28, 7.2, 5.2, scarf[0]);
      rect(g, -3.6, -28, 3, 5.2, '#ffffff');
      ellipse(g, 0, -29, 2.4, 1.8, '#fbfeff');
    });
  }

  // 선물상자
  function giftBox(tint) {
    const pal = tint === 'gold' ? ['#e8b64c', '#fff0b8', '#c9922f']
      : tint === 'green' ? ['#3f8f58', '#8fd6a4', '#2f6b46']
      : ['#d94b45', '#f6a89c', '#a8342f'];
    return sprite('gift:' + (tint || 'red'), 20, 20, function (g) {
      shadow(g, 6, 2, 0.2);
      rect(g, -7, -9, 14, 9, pal[0]);
      rect(g, -7, -9, 14, 2, pal[1]);
      rect(g, -7, -3, 14, 3, pal[2]);
      rect(g, -2, -9, 4, 9, '#fff3c4');
      rect(g, -2, -9, 1, 9, '#ffe9a0');
      // 리본 매듭
      ellipse(g, -2, -11, 3, 2.2, '#fff3c4');
      ellipse(g, 2, -11, 3, 2.2, '#fff3c4');
      rect(g, -1, -11, 2, 2, '#ffe9a0');
    });
  }

  // 빨간 포인세티아 (크리스마스 꽃)
  function poinsettia() {
    return sprite('poinsettia', 20, 20, function (g2) {
      shadow(g2, 5, 1.8, 0.18);
      // 잎
      [-4, 0, 4].forEach(function (x, i) {
        ellipse(g2, x, -3 - (i === 1 ? 2 : 0), 2.6, 1.6, '#3f8f58');
      });
      // 꽃잎 다섯 장
      [[0, -9], [-5, -7], [5, -7], [-3, -13], [3, -13]].forEach(function (p) {
        ellipse(g2, p[0], p[1], 3.2, 2.6, '#d6303a');
        ellipse(g2, p[0], p[1] - 0.6, 2.2, 1.6, '#f2606a');
      });
      ellipse(g2, 0, -10, 1.6, 1.4, '#f2c94c');
      set(g2, -1, -11, '#fff6cf');
    });
  }

  /* --- 집 --- */  const WALLS = {
    cream: ['#f6e9cf', '#e8d8b9'],
    butter: ['#f7e3b4', '#e7cf9b'],
    mint: ['#d5e8d3', '#bdd6bb'],
    rose: ['#f3dcd6', '#e2c4bc'],
    sky: ['#dbe7f2', '#c4d8ea'],
    lilac: ['#e8dcee', '#d7c7de'],
    // 🏡 8·9번 집(동쪽 주거 구역, 2026-12-18)
    peach: ['#f7dfc8', '#eec7a9'],
    sage: ['#dfe6d0', '#c9d5b7'],
    // 🏡 10·11번 집(2026-12-25) — 아이보리색 집 · 구름색 집
    ivory: ['#fbf1dc', '#ecdfc2'],
    cloud: ['#eef1f5', '#dce2e9']
  };
  const ROOFS = {
    terracotta: ['#d4785c', '#b45f47', '#e69476'],
    slate: ['#8b98a6', '#71808f', '#a7b3bf'],
    moss: ['#9cbb85', '#7f9d6b', '#b3d09b'],
    plum: ['#9b6a86', '#83546e', '#b98aa2'],
    // 🌊 바다빛 지붕(10번 집) · 🍓 베리빛 지붕(11번 집) — 2026-12-25
    ocean: ['#6fa7bb', '#55899d', '#8ec2d3'],
    berry: ['#c97a90', '#aa5e75', '#e09aae']
  };

  function house(o) {
    const kind = o.kind === 'bakery' ? 'bakery' : o.kind === 'shop' ? 'shop' : 'house';
    const big = kind !== 'house';
    // 🏡 집 업그레이드 단계 — 1층 기본, 2층(2층 창문·발코니), 3층(테라스·다락 지붕)
    const level = kind === 'house' ? Math.max(1, Math.min(3, Math.round(Number(o.level) || 1))) : 1;
    const key = kind + ':' + (o.wall || 'cream') + ':' + (o.roof || 'terracotta') + ':' + (o.flip ? 1 : 0) + ':L' + level;
    const wallW = big ? 124 : 100;
    const floorH = big ? 54 : 46;
    const bandH = 30;                      // 층 하나의 높이(위층 칸)
    const wallH = floorH + (level - 1) * bandH;
    const roofH = 34;
    const w = wallW + 26, h = wallH + roofH + 34;
    return sprite(key, w, h, function (g) {
      if (o.flip) g.scale(-1, 1);
      const wall = WALLS[o.wall] || WALLS.cream;
      const roof = ROOFS[o.roof] || ROOFS.terracotta;
      const half = wallW / 2;
      shadow(g, half + 6, 7, 0.22);

      // 기단
      rect(g, -half - 3, -9, wallW + 6, 9, '#b6a992');
      rect(g, -half - 3, -9, wallW + 6, 2, '#c8bca6');
      for (let i = 0; i < 7; i++) rect(g, -half + i * 17, -6, 1, 5, '#a2957f');

      // 벽
      rect(g, -half, -wallH, wallW, wallH - 6, wall[0]);
      rect(g, half - 12, -wallH, 12, wallH - 6, wall[1]);
      // 벽 하단 그늘
      rect(g, -half, -14, wallW, 3, shade(wall[1], -.05));

      // 기둥/보
      rect(g, -half, -wallH, wallW, 3, '#a9825c');
      rect(g, -half, -wallH, 3, wallH - 6, '#a9825c');
      rect(g, half - 3, -wallH, 3, wallH - 6, '#a9825c');
      rect(g, -half, -wallH + 3, wallW, 1, '#8f6a48');

      // 위층 경계선 — 층마다 놓인 나무 띠(층 사이를 또렷하게)
      for (let lv = 1; lv < level; lv++) {
        const by = -floorH - lv * bandH;
        rect(g, -half, by, wallW, 3, '#a9825c');
        rect(g, -half, by + 3, wallW, 1, '#8f6a48');
        rect(g, -half - 2, by - 2, 4, 3, '#96704b');
        rect(g, half - 2, by - 2, 4, 3, '#96704b');
      }

      // 지붕
      const rh = roofH;
      const rBottom = -wallH + 1;
      const rTopY = rBottom - rh;
      poly(g, [[-half - 9, rBottom], [half + 9, rBottom], [half * 0.5, rTopY], [-half * 0.5, rTopY]], roof[1]);
      poly(g, [[-half - 6, rBottom - 2], [half + 6, rBottom - 2], [half * 0.48, rTopY + 2], [-half * 0.48, rTopY + 2]], roof[0]);
      // 기와 줄
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        const y = rBottom - rh * t;
        const hw = (half + 6) * (1 - t * 0.52);
        rect(g, -hw, y, hw * 2, 1, roof[1]);
        for (let k = -hw + 2; k < hw - 2; k += 7) rect(g, k, y + 1, 1, 2, 'rgba(0,0,0,.10)');
      }
      // 용마루
      rect(g, -half * 0.5, rTopY - 1, half, 3, roof[2]);
      rect(g, -6, rTopY - 4, 12, 3, roof[1]);
      // 🏠 집 굴뚝 (2026-12-30 ?v=20261230f) — 주인 있는 집은 여기서 연기가 모락모락 (game.js houseChimneyTop 과 같은 자리: half-21=29 · 꼭대기 rTopY-6)
      //    뒤집힌 집(flip)은 g.scale(-1,1)을 그대로 따라 반대쪽에 섭니다
      if (!big) {
        rect(g, half - 26, rTopY - 4, 10, 14, '#b0695a');
        rect(g, half - 24, rTopY + 0, 3, 2, '#8f5245');
        rect(g, half - 20, rTopY + 4, 3, 2, '#8f5245');
        rect(g, half - 28, rTopY - 6, 14, 3, '#8f5245');
      }
      // 처마 그늘
      rect(g, -half - 9, rBottom, wallW + 18, 2, 'rgba(60,40,30,.24)');

      // ── 위층 창문 · 발코니 · 테라스 ──
      // 2층부터: 층마다 창문 두 개. 맨 위층(3층)은 테라스 난간과 화분, 지붕에는 다락창.
      for (let lv = 1; lv < level; lv++) {
        const top = -floorH - lv * bandH;          // 그 층의 바닥 높이
        const wy = top + 9;
        const winW = 16, winH = 13;
        [-half + 14, half - 30].forEach(function (wx) {
          rect(g, wx - 2, wy - 2, winW + 4, winH + 4, '#a9825c');
          rect(g, wx, wy, winW, winH, '#ffe9b4');
          rect(g, wx, wy + winH - 4, winW, 4, '#f5d38c');
          rect(g, wx + winW / 2 - 1, wy, 2, winH, '#a9825c');
          rect(g, wx, wy + winH / 2 - 1, winW, 2, '#a9825c');
          rect(g, wx + 2, wy + 2, 4, 2, 'rgba(255,255,255,.75)');
        });
        // 발코니 / 테라스 — 맨 위층은 난간 + 화분, 그 아래는 좁은 난간
        const railY = top + bandH - 4;
        const railW = wallW - 20;
        rect(g, -half + 10, railY, railW, 2, '#a9825c');
        rect(g, -half + 10, railY, railW, 1, '#c09569');
        for (let k = -half + 12; k < half - 12; k += 6) rect(g, k, railY + 2, 1, 5, '#96704b');
        rect(g, -half + 10, railY + 7, railW, 1, 'rgba(60,40,30,.22)');
        if (lv === level - 1 && level >= 3) {
          // 3층 테라스 — 난간 위 화분 두 개와 작은 의자
          rect(g, -half + 16, railY - 4, 6, 4, '#b0695a');
          rect(g, -half + 17, railY - 7, 4, 3, '#6cbb6e');
          rect(g, half - 23, railY - 4, 6, 4, '#b0695a');
          rect(g, half - 22, railY - 7, 4, 3, '#6cbb6e');
        } else {
          // 2층 발코니 — 난간 앞 화분 하나와 빨랫줄
          rect(g, half - 22, railY - 3, 6, 3, '#b0695a');
          rect(g, half - 21, railY - 6, 4, 3, '#6cbb6e');
          rect(g, -half + 14, railY - 3, 5, 3, '#cf9e6a');
        }
      }
      // 3층 다락 지붕 — 지붕 한가운데 작은 다락창
      if (level >= 3) {
        const dy = rBottom - rh * 0.52;
        rect(g, -9, dy - 1, 18, 12, '#8f6a48');
        rect(g, -7, dy + 1, 14, 9, '#ffe9b4');
        rect(g, -1, dy + 1, 2, 9, '#a9825c');
        rect(g, -7, dy + 5, 14, 2, '#a9825c');
        rect(g, -11, dy + 11, 22, 2, roof[1]);
      }

      // 창문 (1층)
      const winY = big ? -floorH + 10 : -floorH + 12;
      const winW = 16, winH = big ? 12 : 14;
      const winXs = big ? [-half + 12, half - 30] : [-half + 10, half - 28];
      winXs.forEach(function (wx, idx) {
        rect(g, wx - 2, winY - 2, winW + 4, winH + 4, '#a9825c');
        rect(g, wx, winY, winW, winH, '#ffe9b4');
        rect(g, wx, winY + winH - 4, winW, 4, '#f5d38c');
        rect(g, wx + winW / 2 - 1, winY, 2, winH, '#a9825c');
        rect(g, wx, winY + winH / 2 - 1, winW, 2, '#a9825c');
        // 창틀 반짝임
        rect(g, wx + 2, winY + 2, 4, 2, 'rgba(255,255,255,.75)');
        // 창가 화분
        if (idx === 0) {
          rect(g, wx - 1, winY + winH + 2, winW + 2, 3, '#a06a4a');
          rect(g, wx + 1, winY + winH, 2, 2, '#6cbb6e');
          rect(g, wx + 6, winY + winH - 1, 2, 3, '#6cbb6e');
          rect(g, wx + 11, winY + winH, 2, 2, '#6cbb6e');
          rect(g, wx + 2, winY + winH - 1, 1, 1, '#f08fa6');
          rect(g, wx + 12, winY + winH - 1, 1, 1, '#f7e9a0');
        }
      });

      // 문
      const doorW = 18, doorH = big ? 22 : 28;
      const dx = big ? 4 : -2;
      rect(g, dx - 2, -doorH - 2, doorW + 4, doorH + 2, '#8a6444');
      rect(g, dx, -doorH, doorW, doorH, '#a97a52');
      rect(g, dx + 2, -doorH + 3, doorW - 4, doorH - 6, '#b98a60');
      rect(g, dx + doorW / 2, -doorH + 5, 1, doorH - 10, 'rgba(90,60,40,.4)');
      rect(g, dx + doorW - 5, -doorH + 15, 2, 2, '#f2d27c');
      // 현관 매트
      rect(g, dx - 2, -3, doorW + 4, 3, '#cbbba0');

      if (big) {
        const shop = kind === 'shop';
        const awning = shop ? '#6fae8a' : '#e4715a';
        const awning2 = shop ? '#f3f0e2' : '#f6efe2';
        const board = shop ? '#6b5b46' : '#8a5f3f';
        const panel = shop ? '#f6f2e0' : '#f8ecd4';
        // 차양 — 창문과 문 사이에
        const ay = -floorH + 22;
        rect(g, -half - 2, ay, wallW + 4, 9, awning2);
        for (let i = 0; i < 12; i++) {
          if (i % 2 === 0) rect(g, -half - 2 + i * 11, ay, 11, 9, awning);
        }
        rect(g, -half - 2, ay + 6, wallW + 4, 3, 'rgba(90,50,40,.14)');
        rect(g, -half - 2, ay, wallW + 4, 1, '#fff6ea');
        // 차양 물결 끝
        for (let i = 0; i < 12; i++) {
          if (i % 2 === 1) rect(g, -half - 2 + i * 11, ay + 9, 11, 2, awning2);
        }
        // 간판
        if (shop) {
          const sy = -floorH - 22;
          rect(g, -20, sy + 17, 3, 10, board);
          rect(g, 17, sy + 17, 3, 10, board);
          rect(g, -34, sy, 68, 18, board);
          rect(g, -32, sy + 2, 64, 14, panel);
          // 장바구니 그림 — 사과 몇 알이 담긴 바구니
          poly(g, [[-18, sy + 5], [18, sy + 5], [14, sy + 13], [-14, sy + 13]], '#c99a6b');
          rect(g, -18, sy + 5, 36, 2, '#a3744d');
          for (let i = 0; i < 5; i++) rect(g, -15 + i * 7, sy + 6, 1, 7, 'rgba(120,84,50,.35)');
          ellipse(g, -8, sy + 4, 3.4, 3, '#e05a56');
          ellipse(g, 0, sy + 3, 3.6, 3.2, '#e86f61');
          ellipse(g, 8, sy + 4, 3.4, 3, '#5f9e5a');
          rect(g, -8, sy + 1, 1, 1, '#7f4a3a');
          rect(g, 0, sy, 1, 1, '#7f4a3a');
          // 동전 하나
          ellipse(g, 13, sy + 11, 2.4, 2.4, '#f2c14e');
        } else {
          // 빵집 간판 — 도트 식빵 일러스트 (글자 없음)
          const sy = -floorH - 26;
          rect(g, -13, sy + 23, 3, 8, board);
          rect(g, 10, sy + 23, 3, 8, board);
          rect(g, -21, sy, 42, 24, board);
          rect(g, -19, sy + 2, 38, 20, panel);
          const pal = {
            O: '#1e110c',
            Y: '#eee39b',
            y: '#dfd081',
            C: '#f59e48',
            c: '#df6f2e',
            B: '#bd5025',
            b: '#7c2b14',
          };
          const loaf = [
            '...........OOOOOOOOO......',
            '.........OOCCCCCCCCCBO....',
            '.......OOCCbCCbCCbCCCBO...',
            '.....OOCCCbCCbCCbCCcCCBO..',
            '....OCcCCCbCCbCCbCCcCBBO..',
            '...OCYYYYYYYYCcCcCcCBBBBO.',
            '..OcYYYYYYYYYYYcCcCcBBBBbO',
            '..OYYYYYYYYYYYYcCcCBBBBBO.',
            '..OYYYYYYYYYYYYcBBBBBBBBO.',
            '...OYYYYYYYYYYYcBBBBBBBBO.',
            '...OYYYYYYYYYYYcBBBBBBBO..',
            '...OYYYYYYYYYYYcBBBBBO....',
            '...OYYYYYYYYYYycBBBO......',
            '...OYYYYYYYYYYycBO........',
            '...OYYYYYYYYYYyO..........',
            '....OOOOOOOOOOO...........',
          ];
          const lx = -Math.floor(loaf[0].length / 2);
          const ly = sy + 4;
          for (let ry = 0; ry < loaf.length; ry++) {
            const row = loaf[ry];
            for (let rx = 0; rx < row.length; rx++) {
              const col = pal[row[rx]];
              if (col) rect(g, lx + rx, ly + ry, 1, 1, col);
            }
          }
        }
        // 쇼케이스 앞 진열
        rect(g, -half + 4, -14, 28, 3, '#a06a4a');
        if (shop) {
          ellipse(g, -half + 10, -16, 4, 2.6, '#e05a56');
          ellipse(g, -half + 16, -16, 3.4, 2.4, '#e08a3a');
          ellipse(g, -half + 22, -16, 4, 2.6, '#5f9e5a');
          // 굴뚝 대신 지붕 위 환기구
          rect(g, half - 26, rTopY - 3, 10, 5, '#a9b3b6');
          rect(g, half - 28, rTopY - 5, 14, 2, '#8f989b');
        } else {
          ellipse(g, -half + 10, -16, 4, 2.4, '#d79a5b');
          ellipse(g, -half + 20, -16, 4, 2.4, '#c2854b');
          // 굴뚝
          rect(g, half - 26, rTopY - 4, 10, 14, '#b0695a');
          rect(g, half - 28, rTopY - 6, 14, 3, '#8f5245');
        }
      }
    });
  }

  /* --- 🪑 공방 가구점 --- */
  // 세로 나무널 벽 + 널 지붕, 큰 두 짝 문, 톱·대패 그림이 새겨진 나무 간판, 옆에 쌓아 둔 목재.
  // 다른 건물과 같은 발밑 기준·같은 크기입니다.
  function workshopBuilding(o) {
    const wallW = 124, wallH = 54, roofH = 34;
    const w = wallW + 26, h = wallH + roofH + 34;
    return sprite('workshop', w, h, function (g) {
      const half = wallW / 2;
      const wall = '#d8b98e', wallDark = '#c6a678';
      const beam = '#8a6444', beamLight = '#a9825c', plum = '#8a5a3c';
      shadow(g, half + 6, 7, 0.22);

      // 기단 — 돌
      rect(g, -half - 3, -9, wallW + 6, 9, '#b6a992');
      rect(g, -half - 3, -9, wallW + 6, 2, '#c8bca6');
      for (let i = 0; i < 8; i++) rect(g, -half + i * 17, -6, 1, 5, '#a2957f');

      // 벽 — 세로 나무널
      rect(g, -half, -wallH, wallW, wallH - 6, wall);
      for (let x = -half + 8; x < half; x += 8) rect(g, x, -wallH, 1, wallH - 6, 'rgba(120,88,56,.18)');
      rect(g, half - 12, -wallH, 12, wallH - 6, wallDark);
      // 나뭇결
      for (let i = 0; i < 14; i++) {
        const px = -half + 4 + Math.floor(hash2(i, 1, 311) * (wallW - 8));
        const py = -wallH + 8 + Math.floor(hash2(i, 2, 313) * (wallH - 20));
        rect(g, px, py, 5, 1, 'rgba(120,84,52,.16)');
      }
      // 벽 상단 보와 기둥
      rect(g, -half, -wallH, wallW, 4, beam);
      rect(g, -half, -wallH + 4, wallW, 1, '#6f4f36');
      rect(g, -half, -wallH, 3, wallH - 6, beam);
      rect(g, half - 3, -wallH, 3, wallH - 6, beam);
      // 가로 띠 (벽 중간)
      rect(g, -half, -32, wallW, 2, 'rgba(120,88,56,.28)');

      // 지붕 — 나무 널 지붕
      const rBottom = -wallH + 1;
      const rTopY = rBottom - roofH;
      poly(g, [[-half - 9, rBottom], [half + 9, rBottom], [half * 0.5, rTopY], [-half * 0.5, rTopY]], '#7d5334');
      poly(g, [[-half - 6, rBottom - 2], [half + 6, rBottom - 2], [half * 0.48, rTopY + 2], [-half * 0.48, rTopY + 2]], '#a3744d');
      for (let i = 1; i < 7; i++) {
        const t = i / 7;
        const y = rBottom - roofH * t;
        const hw = (half + 6) * (1 - t * 0.52);
        rect(g, -hw, y, hw * 2, 1, '#7d5334');
        for (let k = -hw + 2; k < hw - 2; k += 9) rect(g, k, y + 1, 1, 3, 'rgba(40,26,16,.18)');
      }
      rect(g, -half * 0.5, rTopY - 1, half, 3, '#c9a476');
      rect(g, -6, rTopY - 4, 12, 3, '#a9825c');
      rect(g, -half - 9, rBottom, wallW + 18, 2, 'rgba(60,40,30,.24)');
      // 굴뚝 + 톱밥 냄새 대신 연기 한 줌
      rect(g, half - 30, rTopY - 2, 10, 14, '#a3744d');
      rect(g, half - 32, rTopY - 4, 14, 3, '#8a5f3f');
      for (let i = 0; i < 8; i++) {
        const sx = half - 27 + Math.round(Math.sin(i) * 4), sy = rTopY - 8 - i * 4;
        ellipse(g, sx, sy, 3 - i * 0.2, 2.4 - i * 0.16, 'rgba(226,220,208,' + (0.34 - i * 0.03) + ')');
      }

      // 창문 두 개 — 나무 덧창
      [-half + 12, half - 30].forEach(function (wx) {
        const wy = -wallH + 14;
        rect(g, wx - 3, wy - 3, 22, 20, beam);
        rect(g, wx, wy, 16, 14, '#ffe9b4');
        rect(g, wx, wy + 10, 16, 4, '#f5d38c');
        rect(g, wx + 7, wy, 2, 14, beam);
        rect(g, wx, wy + 6, 16, 2, beam);
        rect(g, wx + 2, wy + 2, 4, 2, 'rgba(255,255,255,.8)');
        // 덧창 (위로 열린 나무 판)
        poly(g, [[wx - 3, wy - 3], [wx + 19, wy - 3], [wx + 16, wy - 9], [wx, wy - 9]], '#b98a60');
      });

      // 큰 두 짝 문 — 공방 출입문
      const doorW = 26, doorH = 30, dx = 8;
      rect(g, dx - 3, -doorH - 3, doorW + 6, doorH + 3, beam);
      rect(g, dx, -doorH, doorW, doorH, '#a97a52');
      rect(g, dx + 2, -doorH + 2, doorW - 4, doorH - 4, '#b98a60');
      rect(g, dx + doorW / 2 - 1, -doorH, 2, doorH, '#8a6444');
      for (let y = -doorH + 4; y < -3; y += 5) rect(g, dx + 2, y, doorW - 4, 1, 'rgba(120,84,52,.22)');
      rect(g, dx + 4, -doorH + 10, 4, 3, '#c9a469');
      rect(g, dx + doorW - 8, -doorH + 10, 4, 3, '#c9a469');
      rect(g, dx - 3, -3, doorW + 6, 3, '#cbbba0');

      // 간판 — 나무 판에 톱과 대패 그림
      const sy = -wallH - 26;
      rect(g, -18, sy + 24, 3, 8, beam);
      rect(g, 15, sy + 24, 3, 8, beam);
      rect(g, -26, sy, 52, 24, beam);
      rect(g, -24, sy + 2, 48, 20, '#f0dfbc');
      // 톱 — 등이 굵은 톱날
      poly(g, [[-18, sy + 6], [2, sy + 6], [2, sy + 13], [-18, sy + 9]], '#8f989b');
      rect(g, -18, sy + 5, 20, 2, '#6b5b46');
      for (let x = -16; x < 1; x += 3) rect(g, x, sy + 13, 1, 1, '#6b5b46');
      rect(g, 1, sy + 8, 6, 3, '#8a5f3f');
      // 대패
      rect(g, 8, sy + 9, 14, 4, '#a97a52');
      rect(g, 9, sy + 8, 12, 2, '#c9a469');
      rect(g, 12, sy + 6, 3, 3, '#6b5b46');
      rect(g, 10, sy + 12, 9, 1, '#8a6444');
      // 톱밥 점
      rect(g, -14, sy + 17, 2, 1, '#c9a469');
      rect(g, 4, sy + 18, 3, 1, '#c9a469');
      rect(g, 16, sy + 17, 2, 1, '#c9a469');

      // 문 옆에 쌓아 둔 목재와 공구 상자
      rect(g, -half + 2, -14, 18, 4, '#b98a60');
      rect(g, -half + 2, -18, 18, 4, '#c9a469');
      rect(g, -half + 5, -13, 3, 1, 'rgba(110,78,48,.4)');
      rect(g, -half + 18, -12, 9, 12, '#8a6444');
      rect(g, -half + 18, -12, 9, 2, '#a97a52');
      ellipse(g, half - 16, -16, 5, 2.4, '#c9a469');
      ellipse(g, half - 22, -16, 4, 2.2, '#b98a60');
    });
  }

  /* --- 마피아 게임방(마을 회관) --- */
  // 어두운 슬레이트·딥레드 지붕 + 황금 마피아 엠블럼 간판 + 붉은 네온 띠
  function mafiaHall(o) {
    const key = 'mafia_hall';
    const wallW = 128, wallH = 60, roofH = 40;
    const w = wallW + 30, h = wallH + roofH + 40;
    return sprite(key, w, h, function (g) {
      const half = wallW / 2;
      const wall = ['#3b3442', '#453d4d'];
      const wallDark = '#2e2833';
      const gold = '#e8b64c', goldDark = '#b8892c', goldLight = '#ffe9a8';
      const red = '#8f3538', redDark = '#6c2629', redLight = '#b8534f';
      shadow(g, half + 8, 8, 0.28);

      // 기단 — 어두운 돌
      rect(g, -half - 4, -10, wallW + 8, 10, '#4a4450');
      rect(g, -half - 4, -10, wallW + 8, 2, '#5c5563');
      for (let i = 0; i < 8; i++) rect(g, -half + i * 17, -7, 1, 6, '#3e3844');

      // 벽
      rect(g, -half, -wallH, wallW, wallH - 6, wall[0]);
      rect(g, half - 16, -wallH, 16, wallH - 6, wall[1]);
      // 벽돌 결
      for (let y = -wallH + 4; y < -12; y += 7) {
        rect(g, -half, y, wallW, 1, 'rgba(20,14,24,.35)');
        for (let x = -half + ((y / 7) % 2 ? 0 : 9); x < half; x += 18) {
          rect(g, x, y, 1, 7, 'rgba(20,14,24,.28)');
        }
      }
      // 벽 하단 그늘
      rect(g, -half, -16, wallW, 4, wallDark);

      // 모서리 기둥 — 금색 띠
      rect(g, -half, -wallH, 5, wallH - 6, '#2a2430');
      rect(g, half - 5, -wallH, 5, wallH - 6, '#2a2430');
      rect(g, -half + 1, -wallH + 6, 3, 2, goldDark);
      rect(g, half - 4, -wallH + 6, 3, 2, goldDark);

      // 지붕 — 딥레드 슬레이트
      const rBottom = -wallH + 1;
      const rTopY = rBottom - roofH;
      poly(g, [[-half - 11, rBottom], [half + 11, rBottom], [half * 0.46, rTopY], [-half * 0.46, rTopY]], redDark);
      poly(g, [[-half - 7, rBottom - 2], [half + 7, rBottom - 2], [half * 0.44, rTopY + 2], [-half * 0.44, rTopY + 2]], red);
      // 슬레이트 줄
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        const y = rBottom - roofH * t;
        const hw = (half + 7) * (1 - t * 0.52);
        rect(g, -hw, y, hw * 2, 1, redDark);
        for (let k = -hw + 3; k < hw - 3; k += 8) rect(g, k, y + 1, 1, 3, 'rgba(0,0,0,.14)');
      }
      // 용마루 + 장식
      rect(g, -half * 0.46, rTopY - 1, half * 0.92, 3, redLight);
      rect(g, -7, rTopY - 5, 14, 4, goldDark);
      rect(g, -5, rTopY - 4, 10, 2, gold);
      // 처마 그늘 + 금색 처마선
      rect(g, -half - 11, rBottom, wallW + 22, 2, 'rgba(20,12,18,.4)');
      rect(g, -half - 9, rBottom - 1, wallW + 18, 1, goldDark);

      // 창문 — 붉은 빛이 새는 좁은 아치창
      [-half + 16, half - 44].forEach(function (wx, idx) {
        rect(g, wx - 3, -wallH + 12, 18, 22, '#241f2b');
        rect(g, wx, -wallH + 15, 12, 16, '#c8624a');
        rect(g, wx, -wallH + 15, 12, 5, '#e88a63');
        rect(g, wx + 5, -wallH + 12, 2, 20, '#241f2b');
        rect(g, wx - 1, -wallH + 15, 1, 16, goldDark);
        rect(g, wx + 12, -wallH + 15, 1, 16, goldDark);
        rect(g, wx + 2, -wallH + 17, 3, 2, 'rgba(255,240,200,.5)');
        if (idx === 1) {
          // 창가 작은 화분
          rect(g, wx - 2, -wallH + 34, 16, 3, '#5a3a2e');
          rect(g, wx + 1, -wallH + 32, 2, 2, '#4f7a4a');
          rect(g, wx + 7, -wallH + 31, 2, 3, '#4f7a4a');
        }
      });

      // 큰 문 — 쌍여닫이 나무문 + 금 손잡이
      const doorW = 34, doorH = 34, dx = -doorW / 2;
      rect(g, dx - 4, -doorH - 4, doorW + 8, doorH + 4, '#241f2b');
      rect(g, dx - 2, -doorH - 2, doorW + 4, doorH + 2, goldDark);
      rect(g, dx, -doorH, doorW, doorH, '#4a3128');
      rect(g, dx + 2, -doorH + 2, doorW / 2 - 3, doorH - 4, '#5a3a2e');
      rect(g, dx + doorW / 2 + 1, -doorH + 2, doorW / 2 - 3, doorH - 4, '#5a3a2e');
      rect(g, dx + doorW / 2 - 1, -doorH, 2, doorH, '#2e2018');
      // 문 짜임
      rect(g, dx + 4, -doorH + 6, doorW / 2 - 7, 1, 'rgba(30,18,12,.4)');
      rect(g, dx + 4, -doorH + 22, doorW / 2 - 7, 1, 'rgba(30,18,12,.4)');
      rect(g, dx + doorW / 2 + 3, -doorH + 6, doorW / 2 - 7, 1, 'rgba(30,18,12,.4)');
      rect(g, dx + doorW / 2 + 3, -doorH + 22, doorW / 2 - 7, 1, 'rgba(30,18,12,.4)');
      rect(g, dx + doorW / 2 - 6, -doorH + 18, 3, 3, gold);
      rect(g, dx + doorW / 2 + 3, -doorH + 18, 3, 3, gold);
      // 현관 매트 + 금색 안내선
      rect(g, dx - 4, -4, doorW + 8, 4, '#6b6470');
      rect(g, dx - 4, -4, doorW + 8, 1, goldDark);

      // 간판 — HOLD'EM ★ PUB와 같은 크기·분위기의 영어 네온 판 (MAFIA / ★ HALL)
      const sw = 78, sh = 24;
      const sy = -wallH - sh;                // = -84
      const sx = -sw / 2;
      // 걸이 쇠줄
      rect(g, -30, sy + sh, 2, 8, goldDark);
      rect(g, 28, sy + sh, 2, 8, goldDark);
      // 판 — 깔끔한 바탕에 금색 테두리 (홀덤펍과 같은 형식)
      rect(g, sx, sy, sw, sh, '#1a1418');
      rect(g, sx, sy, sw, 2, goldDark);
      rect(g, sx, sy + sh - 2, sw, 2, goldDark);
      rect(g, sx, sy, 2, sh, goldDark);
      rect(g, sx + sw - 2, sy, 2, sh, goldDark);
      // 붉은 네온 따
      rect(g, sx + 3, sy + 3, sw - 6, 1, 'rgba(214,74,74,.85)');
      rect(g, sx + 3, sy + sh - 4, sw - 6, 1, 'rgba(214,74,74,.55)');
      // — MAFIA (금색 네온) —
      pixelText(g, 'MAFIA', -9, sy + 4, 1, '#ffcf6a');
      pixelText(g, 'MAFIA', -9, sy + 4, 1, 'rgba(255,238,190,.45)');
      // — ★ HALL (붉은 네온) —
      starGlyph(g, -9, sy + 17, 1, '#ff8f7a');
      pixelText(g, 'HALL', -1, sy + 15, 1, '#ff7f6e');
      pixelText(g, 'HALL', -1, sy + 15, 1, 'rgba(255,190,170,.4)');
      // 왼쪽 중절모 포인트 (금색)
      rect(g, -33, sy + 16, 11, 2, goldDark);
      rect(g, -31, sy + 13, 7, 3, gold);
      rect(g, -31, sy + 15, 7, 1, '#1f1a26');
      rect(g, -30, sy + 11, 5, 2, goldLight);
      // 오른쪽 돋보기 포인트 — 작은 원을 그리고 속을 비워 링으로
      ellipse(g, 29, sy + 12, 4, 4, gold);
      ellipse(g, 29, sy + 12, 2.2, 2.2, '#1a1418');
      rect(g, 32, sy + 15, 2, 1, goldDark);
      rect(g, 33, sy + 16, 2, 1, goldDark);
      // 네온 관 테두리
      rect(g, sx + 4, sy + 3, 1, sh - 6, 'rgba(255,150,110,.30)');
      rect(g, sx + sw - 5, sy + 3, 1, sh - 6, 'rgba(255,150,110,.30)');

      // 문 위 작은 램프 두 개
      [-26, 26].forEach(function (lx) {
        rect(g, lx - 1, -30, 2, 5, goldDark);
        ellipse(g, lx, -23, 4, 4, '#3a2c22');
        ellipse(g, lx, -23, 2.6, 2.6, '#ffcf6e');
        ellipse(g, lx, -24, 1.4, 1.4, '#fff3c4');
      });
    });
  }

  /* --- 마피아방 소품 --- */
  function mafiaTable() {
    return sprite('mafia_table', 116, 70, function (g) {
      shadow(g, 46, 8, 0.34);
      // 테이블 다리
      rect(g, -40, -8, 7, 8, '#3a271d');
      rect(g, 33, -8, 7, 8, '#3a271d');
      // 테이블 상판 — 진한 나무 테두리
      ellipse(g, 0, -16, 52, 28, '#2e2018');
      ellipse(g, 0, -18, 52, 28, '#4a3128');
      ellipse(g, 0, -19, 48, 25, '#5a3c30');
      // 초록 펠트
      ellipse(g, 0, -20, 43, 21, '#22453a');
      ellipse(g, 0, -21, 41, 19, '#2c5a49');
      // 펠트 테두리 금선
      ellipse(g, 0, -20, 44, 22, 'rgba(232,182,76,.35)');
      ellipse(g, 0, -20, 43, 21, '#2c5a49');
      // 카드 몇 장 · 칩
      rect(g, -20, -26, 7, 9, '#f4ecd8');
      rect(g, -19, -25, 5, 7, '#d9cdb4');
      rect(g, -11, -25, 7, 9, '#f4ecd8');
      rect(g, -10, -24, 5, 7, '#d9cdb4');
      ellipse(g, 8, -22, 3, 2, '#e8b64c');
      ellipse(g, 14, -25, 3, 2, '#c9544a');
      ellipse(g, 14, -19, 3, 2, '#5a86c4');
      ellipse(g, 20, -23, 3, 2, '#e8b64c');
      // 의자 그림자 겹침 방지용 가장자리 어둠
      ellipse(g, 0, -4, 44, 4, 'rgba(20,12,10,.18)');
    });
  }

  function mafiaChair() {
    return sprite('mafia_chair', 22, 30, function (g) {
      // 등받이 — 높은 다크우드 의자 + 붉은 쿠션
      rect(g, -8, -26, 16, 3, '#4a3128');
      rect(g, -8, -26, 2, 20, '#3a271d');
      rect(g, 6, -26, 2, 20, '#3a271d');
      rect(g, -6, -24, 12, 14, '#6b3a35');
      rect(g, -6, -24, 12, 2, '#8f4a42');
      rect(g, -6, -12, 12, 2, '#4a2622');
      rect(g, -9, -8, 18, 3, '#5a3c30');
      rect(g, -8, -6, 16, 4, '#8f4a42');
      rect(g, -6, -5, 12, 2, '#a3564c');
      rect(g, -7, -2, 2, 2, '#3a271d');
      rect(g, 5, -2, 2, 2, '#3a271d');
    });
  }

  function candle() {
    return sprite('candle', 14, 34, function (g) {
      // 촛대
      ellipse(g, 0, -1, 5, 2, '#8a6a3c');
      rect(g, -1, -12, 2, 11, '#c9a469');
      rect(g, -4, -13, 8, 2, '#8a6a3c');
      // 초
      rect(g, -2, -22, 4, 9, '#f4ecd8');
      rect(g, -2, -22, 1, 9, '#d9cdb4');
      // 불꽃 — 또렷한 촛불
      ellipse(g, 0, -26, 3.4, 5.6, 'rgba(255,180,70,.5)');
      ellipse(g, 0, -26, 2.2, 4, '#ffb84a');
      ellipse(g, 0, -26, 1.2, 2.6, '#fff3c0');
      rect(g, 0, -30, 1, 2, '#fffbe8');
      // 빛 번짐
      ellipse(g, 0, -26, 7, 9, 'rgba(255,200,110,.2)');
    });
  }

  function sconce() {
    return sprite('sconce', 18, 34, function (g) {
      // 벽 횃불
      rect(g, -5, -6, 10, 3, '#2a2430');
      rect(g, -1, -14, 2, 9, '#5a4326');
      rect(g, -5, -15, 10, 3, '#8a6a3c');
      ellipse(g, 0, -20, 4, 5, 'rgba(255,170,90,.35)');
      ellipse(g, 0, -20, 2.4, 3.6, '#ffb45a');
      ellipse(g, 0, -21, 1.2, 2.2, '#fff2c0');
      rect(g, -4, -9, 8, 3, '#3a2c22');
    });
  }

  function mafiaEmblem() {
    return sprite('mafia_emblem', 72, 46, function (g) {
      // 벽에 건 어두운 액자 + 금색 마피아 엠블럼
      rect(g, -34, -40, 68, 38, '#241f2b');
      rect(g, -34, -40, 68, 2, '#8a6a3c');
      rect(g, -34, -4, 68, 2, '#8a6a3c');
      rect(g, -34, -40, 2, 38, '#8a6a3c');
      rect(g, 32, -40, 2, 38, '#8a6a3c');
      rect(g, -30, -36, 60, 30, '#320d12');
      rect(g, -30, -36, 60, 1, 'rgba(214,74,74,.5)');
      // 중절모 — 넓은 챙 + 오므라든 크라운
      const gold = '#e8b64c', goldDark = '#b8892c', goldLight = '#ffe9a8';
      rect(g, -16, -23, 32, 2, goldDark);
      rect(g, -15, -24, 30, 1, gold);
      rect(g, -11, -27, 22, 3, gold);
      rect(g, -8, -30, 16, 3, gold);
      rect(g, -8, -30, 7, 1, goldLight);
      // 가면 — 눈 두 칸이 또렷하게
      rect(g, -14, -20, 28, 10, '#6d4a16');
      rect(g, -13, -19, 26, 8, goldDark);
      rect(g, -12, -18, 24, 6, gold);
      rect(g, -9, -17, 6, 3, '#2a0a12');
      rect(g, 3, -17, 6, 3, '#2a0a12');
      rect(g, -9, -17, 6, 1, '#5a0f18');
      rect(g, 3, -17, 6, 1, '#5a0f18');
      rect(g, -3, -13, 6, 1, goldDark);
      // 장식 나사
      [[-30, -36], [28, -36], [-30, -9], [28, -9]].forEach(function (p) {
        rect(g, p[0], p[1], 2, 2, goldDark);
      });
    });
  }

  function mafiaRug() {
    return sprite('mafia_rug', 132, 52, function (g) {
      ellipse(g, 0, -26, 62, 22, '#4a1f22');
      ellipse(g, 0, -26, 58, 19, '#6b2a2c');
      ellipse(g, 0, -26, 50, 15, '#7d3335');
      ellipse(g, 0, -26, 47, 13, '#6b2a2c');
      // 금색 테두리 점선
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        rect(g, Math.cos(a) * 54, -26 + Math.sin(a) * 17, 2, 1, 'rgba(232,182,76,.45)');
      }
      rect(g, -6, -27, 12, 1, 'rgba(232,182,76,.35)');
    });
  }

  /* --- ♠️ 홀덤펍 --- */
  // 간판 글자용 3×5 픽셀 글꼴 — 필요한 글자만 담았습니다
  const PIXEL_FONT = {
    H: ['101', '101', '111', '101', '101'],
    O: ['111', '101', '101', '101', '111'],
    L: ['100', '100', '100', '100', '111'],
    D: ['110', '101', '101', '101', '110'],
    E: ['111', '100', '110', '100', '111'],
    M: ['101', '111', '111', '101', '101'],
    P: ['110', '101', '110', '100', '100'],
    U: ['101', '101', '101', '101', '111'],
    B: ['110', '101', '110', '101', '110'],
    R: ['110', '101', '110', '101', '101'],
    A: ['010', '101', '111', '101', '101'],
    F: ['111', '100', '110', '100', '100'],
    I: ['111', '010', '010', '010', '111'],
    // 🥃 바닷가 재즈바 「LOW TIDE」 간판에 쓰는 글자
    W: ['101', '101', '111', '111', '101'],
    T: ['111', '010', '010', '010', '010'],
    S: ['011', '100', '010', '001', '110'],
    Y: ['101', '101', '010', '010', '010'],
    C: ['011', '100', '100', '100', '011'],
    G: ['011', '100', '101', '101', '011'],
    K: ['101', '101', '110', '101', '101'],
    V: ['101', '101', '101', '101', '010'],
    "'": ['010', '010', '000', '000', '000']
  };

  // 스페이드(에이스) 도트 글리프 — cx, cy는 중심
  function spadeGlyph(g, cx, cy, color, light) {
    poly(g, [[cx - 3, cy + 3], [cx - 7, cy - 2], [cx - 3, cy - 5], [cx, cy - 2]], color);
    poly(g, [[cx + 3, cy + 3], [cx + 7, cy - 2], [cx + 3, cy - 5], [cx, cy - 2]], color);
    poly(g, [[cx, cy + 1], [cx - 5, cy + 6], [cx + 5, cy + 6]], color);
    rect(g, cx - 1, cy + 5, 3, 3, light || shade(color, 0.3));
  }

  function pixelText(g, text, x, y, s, color) {
    let cx = x;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === ' ') { cx += 2 * s; continue; }
      const glyph = PIXEL_FONT[ch];
      if (glyph) {
        for (let gy = 0; gy < 5; gy++) {
          for (let gx = 0; gx < 3; gx++) {
            if (glyph[gy][gx] === '1') rect(g, cx + gx * s, y + gy * s, s, s, color);
          }
        }
      }
      cx += 4 * s;
    }
    return cx - x - 2 * s;
  }

  // 작은 별(★) 도트 글리프 — x, y는 왼쪽 위 좌
  function starGlyph(g, x, y, s, color) {
    const rows = ['00100', '01110', '11111', '01110', '01010'];
    for (let gy = 0; gy < rows.length; gy++) {
      for (let gx = 0; gx < rows[gy].length; gx++) {
        if (rows[gy][gx] === '1') rect(g, x + gx * s, y + gy * s, s, s, color);
      }
    }
  }

  function pixelTextWidth(text, s) {
    let w = 0;
    for (let i = 0; i < text.length; i++) w += (text[i] === ' ' ? 2 : 4) * s;
    return Math.max(0, w - 2 * s);
  }

  // 홀덤펍 외관 — 엔틱 벽돌 벽 + 어두운 원목 기둥 + 초록 슬레이트 지붕
  // 문 위에 HOLD'EM ★ PUB 스페이드 에이스 네온 간판, 창문에서는 따뜻한 불빛
  function holdemPub(o) {
    const key = 'holdem_pub';
    const wallW = 116, wallH = 56, roofH = 34;
    const w = wallW + 30, h = wallH + roofH + 40;
    return sprite(key, w, h, function (g) {
      const half = wallW / 2;
      const brick = '#6d4034', brickDark = '#5b3429', brickLight = '#7d4a3b';
      const mortar = 'rgba(40,24,18,.34)';
      const wood = '#4a2f22', woodLight = '#6a452f', woodDark = '#33200f';
      const brass = '#d8ac4e', brassDark = '#a97f2e', brassLight = '#ffe2a0';
      shadow(g, half + 8, 8, 0.28);

      // 기단 — 어두운 석재
      rect(g, -half - 4, -10, wallW + 8, 10, '#54483c');
      rect(g, -half - 4, -10, wallW + 8, 2, '#6a5d50');
      for (let i = 0; i < 7; i++) rect(g, -half + i * 18, -7, 1, 6, '#463c32');

      // 벽돌 벽
      rect(g, -half, -wallH, wallW, wallH - 6, brick);
      for (let y = -wallH + 4; y < -12; y += 6) {
        rect(g, -half, y, wallW, 1, mortar);
        const off = (((y + wallH) / 6) | 0) % 2 ? 0 : 7;
        for (let x = -half + off; x < half; x += 14) rect(g, x, y, 1, 6, mortar);
        for (let x = -half + off + 2; x < half; x += 14) {
          if (hash2(x, y, 21) > 0.86) rect(g, x, y + 2, 3, 1, 'rgba(255,190,150,.10)');
        }
      }
      // 벽 하단 그늘
      rect(g, -half, -16, wallW, 4, brickDark);

      // 모서리 원목 기둥 + 상단 보
      rect(g, -half, -wallH, 6, wallH - 6, wood);
      rect(g, half - 6, -wallH, 6, wallH - 6, wood);
      rect(g, -half, -wallH, wallW, 4, wood);
      rect(g, -half, -wallH + 4, wallW, 1, woodDark);
      rect(g, -half + 1, -wallH + 5, 4, wallH - 11, woodLight);
      rect(g, half - 5, -wallH + 5, 4, wallH - 11, woodDark);
      // 기둥 위 금장 못
      [ -half + 3, half - 3 ].forEach(function (px) {
        rect(g, px - 1, -wallH + 10, 2, 2, brassDark);
        rect(g, px - 1, -wallH + 32, 2, 2, brassDark);
      });

      // 지붕 — 짙은 초록 슬레이트
      const rBottom = -wallH + 1;
      const rTopY = rBottom - roofH;
      poly(g, [[-half - 11, rBottom], [half + 11, rBottom], [half * 0.46, rTopY], [-half * 0.46, rTopY]], '#26402f');
      poly(g, [[-half - 7, rBottom - 2], [half + 7, rBottom - 2], [half * 0.44, rTopY + 2], [-half * 0.44, rTopY + 2]], '#345640');
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        const y = rBottom - roofH * t;
        const hw = (half + 7) * (1 - t * 0.52);
        rect(g, -hw, y, hw * 2, 1, '#22392a');
        for (let k = -hw + 3; k < hw - 3; k += 8) rect(g, k, y + 1, 1, 3, 'rgba(0,0,0,.16)');
      }
      rect(g, -half * 0.46, rTopY - 1, half * 0.92, 3, '#42684d');
      rect(g, -5, rTopY - 5, 10, 4, woodDark);
      // 처마 그늘
      rect(g, -half - 11, rBottom, wallW + 22, 2, 'rgba(24,14,10,.42)');

      // 창문 두 개 — 따뜻한 불빛, 나무 창틀 십자 살대
      [-half + 14, half - 42].forEach(function (wx, idx) {
        rect(g, wx - 3, -wallH + 12, 26, 24, wood);
        rect(g, wx, -wallH + 15, 20, 18, '#ffd98a');
        rect(g, wx, -wallH + 15, 20, 6, '#ffe9b8');
        rect(g, wx + 9, -wallH + 15, 2, 18, wood);
        rect(g, wx, -wallH + 23, 20, 2, wood);
        rect(g, wx + 2, -wallH + 17, 5, 2, 'rgba(255,255,255,.55)');
        // 창턱 화분
        rect(g, wx - 3, -wallH + 36, 26, 3, woodLight);
        if (idx === 0) {
          rect(g, wx + 1, -wallH + 33, 3, 3, '#5f9e5a');
          rect(g, wx + 8, -wallH + 32, 2, 4, '#6cbb6e');
          rect(g, wx + 16, -wallH + 34, 3, 2, '#4f8f56');
        } else {
          ellipse(g, wx + 5, -wallH + 35, 3, 2, '#c9544a');
          ellipse(g, wx + 14, -wallH + 35, 2.6, 2, '#e8b64c');
        }
      });

      // 문 — 짙은 원목, 가운데 작은 둥근 창, 놋쇠 손잡이
      const doorW = 28, doorH = 32, dx = 6;
      rect(g, dx - 4, -doorH - 4, doorW + 8, doorH + 4, woodDark);
      rect(g, dx - 2, -doorH - 2, doorW + 4, doorH + 2, woodLight);
      rect(g, dx, -doorH, doorW, doorH, '#5b3a26');
      rect(g, dx + 3, -doorH + 3, doorW - 6, 12, '#6b452c');
      rect(g, dx + 3, -doorH + 18, doorW - 6, 11, '#6b452c');
      for (let i = 0; i < 3; i++) rect(g, dx + 3, -doorH + 6 + i * 9, doorW - 6, 1, 'rgba(30,18,12,.4)');
      ellipse(g, dx + doorW / 2, -doorH + 15, 5, 5, '#c9a15a');
      ellipse(g, dx + doorW / 2, -doorH + 15, 3.4, 3.4, '#ffe6ab');
      rect(g, dx + doorW - 7, -doorH + 21, 2, 2, brass);
      // 현관 매트 + 문틈 불빛
      rect(g, dx - 4, -4, doorW + 8, 4, '#6b5d4d');
      rect(g, dx - 4, -4, doorW + 8, 1, 'rgba(232,182,76,.5)');
      rect(g, dx, 0, doorW, 1, 'rgba(255,206,120,.55)');

      // 문 위 작은 캐노피
      poly(g, [[dx - 12, -doorH - 6], [dx + doorW + 12, -doorH - 6], [dx + doorW + 6, -doorH - 16], [dx - 6, -doorH - 16]], '#2f4a37');
      rect(g, dx - 12, -doorH - 6, doorW + 24, 2, woodDark);

      // ── 간판: 스페이드 에이스 + HOLD'EM / ★ PUB 두 줄 네온 ──
      const sy = -wallH - 24;
      // 걸이 쇠줄
      rect(g, -34, sy + 22, 2, 10, brassDark);
      rect(g, 32, sy + 22, 2, 10, brassDark);
      // 판
      rect(g, -40, sy, 80, 24, '#1a1418');
      rect(g, -40, sy, 80, 2, brassDark);
      rect(g, -40, sy + 22, 80, 2, brassDark);
      rect(g, -40, sy, 2, 24, brassDark);
      rect(g, 38, sy, 2, 24, brassDark);
      // 네온 번짐
      rect(g, -37, sy + 3, 74, 18, 'rgba(255,90,150,.10)');
      // 스페이드 에이스
      spadeGlyph(g, -14, sy + 8, '#ff8fc0', '#ffc7e0');
      // HOLD'EM
      pixelText(g, "HOLD'EM", -5, sy + 5, 1, '#ff77b0');
      pixelText(g, "HOLD'EM", -5, sy + 5, 1, 'rgba(255,190,220,.5)');
      // ★ PUB
      const starX = -6, starY = sy + 17;
      rect(g, starX, starY - 3, 1, 7, '#ffd76a');
      rect(g, starX - 3, starY, 7, 1, '#ffd76a');
      rect(g, starX - 2, starY - 2, 1, 1, '#ffe9a8');
      rect(g, starX + 2, starY - 2, 1, 1, '#ffe9a8');
      rect(g, starX - 2, starY + 2, 1, 1, '#ffe9a8');
      rect(g, starX + 2, starY + 2, 1, 1, '#ffe9a8');
      pixelText(g, 'PUB', 0, sy + 14, 1, '#ffd76a');
      // 네온 관 테두리
      rect(g, -36, sy + 3, 1, 18, 'rgba(255,120,170,.35)');
      rect(g, 35, sy + 3, 1, 18, 'rgba(255,120,170,.35)');

      // 문 옆 랜턴 두 개
      [dx - 10, dx + doorW + 10].forEach(function (lx) {
        rect(g, lx - 1, -doorH - 2, 1, 6, woodDark);
        rect(g, lx - 4, -doorH + 3, 8, 2, brassDark);
        rect(g, lx - 3, -doorH + 5, 6, 6, '#3a2c22');
        rect(g, lx - 2, -doorH + 6, 4, 4, '#ffcf6e');
        rect(g, lx - 1, -doorH + 7, 2, 2, '#fff3c4');
        rect(g, lx - 3, -doorH + 11, 6, 1, brassDark);
      });

      // 벽에 걸린 작은 스페이드 표찰 (창문과 문 사이)
      rect(g, -20, -34, 14, 12, '#1a1418');
      rect(g, -20, -34, 14, 1, brassDark);
      poly(g, [[-13, -24], [-9, -28], [-13, -32], [-17, -28]], '#e8b64c');
    });
  }

  // 홀덤 테이블 — 둥근 초록 펠트 + 가죽 레일 + 놋쇠 스터드
  function holdemTable() {
    return sprite('holdem_table', 138, 88, function (g) {
      shadow(g, 54, 9, 0.34);
      // 다리
      rect(g, -34, -10, 7, 10, '#2f2018');
      rect(g, 27, -10, 7, 10, '#2f2018');
      rect(g, -20, -8, 4, 8, '#241812');
      rect(g, 16, -8, 4, 8, '#241812');
      // 가죽 레일 (테두리)
      ellipse(g, 0, -16, 62, 33, '#2a1a14');
      ellipse(g, 0, -18, 62, 33, '#5a3428');
      ellipse(g, 0, -20, 58, 30, '#6d4030');
      // 레일 스터드
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        rect(g, Math.cos(a) * 59, -19 + Math.sin(a) * 30, 1, 1, 'rgba(232,182,76,.55)');
      }
      // 초록 펠트
      ellipse(g, 0, -22, 51, 25, '#174b38');
      ellipse(g, 0, -23, 47, 22, '#1f6b4a');
      ellipse(g, 0, -24, 44, 20, '#287c58');
      // 펠트 결
      for (let i = -40; i <= 40; i += 8) {
        rect(g, i, -30 + Math.abs(i) * 0.12, 3, 1, 'rgba(255,255,255,.04)');
      }
      // 가운데 금색 링 + 스페이드
      ellipse(g, 0, -24, 15, 7, 'rgba(232,182,76,.18)');
      poly(g, [[0, -30], [5, -25], [0, -21], [-5, -25]], 'rgba(232,182,76,.72)');
      rect(g, -1, -22, 2, 3, 'rgba(232,182,76,.72)');
      // 카드 몇 장 · 칩 더미
      rect(g, -30, -30, 8, 11, '#f6efdd');
      rect(g, -29, -29, 6, 9, '#d9cfb8');
      rect(g, -22, -29, 8, 11, '#f6efdd');
      rect(g, -21, -28, 6, 9, '#d9cfb8');
      rect(g, 20, -30, 8, 11, '#f6efdd');
      rect(g, 21, -29, 6, 9, '#d9cfb8');
      // 칩 더미 (빨강·파랑·금색)
      [[-14, -20, '#c9544a'], [-9, -19, '#5a86c4'], [10, -21, '#e8b64c'], [16, -19, '#c9544a']].forEach(function (c) {
        ellipse(g, c[0], c[1], 3.4, 1.8, c[2]);
        ellipse(g, c[0], c[1] - 2, 3.4, 1.8, shade(c[2], .12));
        ellipse(g, c[0], c[1] - 4, 3.4, 1.8, shade(c[2], -.1));
      });
      // 테이블 가장자리 어둠
      ellipse(g, 0, -3, 50, 4, 'rgba(20,12,10,.18)');
    });
  }

  // 홀덤 의자 — 초록 가죽 스툴
  function holdemStool() {
    return sprite('holdem_stool', 26, 30, function (g) {
      shadow(g, 9, 2.6, 0.2);
      rect(g, -6, -12, 2, 11, '#3a271d');
      rect(g, 4, -12, 2, 11, '#3a271d');
      rect(g, -9, -15, 18, 4, '#4a3128');
      ellipse(g, 0, -17, 9, 4, '#245c3f');
      ellipse(g, 0, -19, 8.6, 3.4, '#2f7a55');
      ellipse(g, 0, -20, 6.6, 2.4, '#3d9169');
      rect(g, -8, -15, 16, 1, 'rgba(232,182,76,.35)');
    });
  }

  // 바 카운터 — 짙은 원목 상판 + 놋쇠 발판
  function pubBar() {
    return sprite('pub_bar', 116, 56, function (g) {
      shadow(g, 50, 6, 0.24);
      // 앞판
      rect(g, -48, -30, 96, 30, '#4a2f22');
      rect(g, -48, -30, 96, 3, '#6a452f');
      for (let i = 0; i < 6; i++) rect(g, -44 + i * 16, -26, 1, 24, 'rgba(30,18,12,.35)');
      rect(g, -48, -8, 96, 3, '#33200f');
      // 놋쇠 발판
      rect(g, -44, -5, 88, 2, '#c9a15a');
      rect(g, -44, -5, 88, 1, '#ffe6ab');
      // 상판
      rect(g, -52, -36, 104, 8, '#8a5f3a');
      rect(g, -52, -36, 104, 2, '#b98a5c');
      rect(g, -52, -30, 104, 2, '#5c3d26');
      // 상판 위 물건 — 잔·병·냅킨
      rect(g, -34, -42, 5, 7, '#cfe6ef');
      rect(g, -33, -41, 3, 5, '#ffd98a');
      rect(g, -24, -45, 4, 10, '#3f6b4a');
      rect(g, -23, -47, 2, 3, '#3f6b4a');
      rect(g, 6, -41, 8, 6, '#f3ede0');
      rect(g, 6, -41, 8, 1, '#d8cdb8');
      ellipse(g, 26, -40, 3.4, 2, '#e8b64c');
      ellipse(g, 26, -42, 3.4, 2, '#ffe2a0');
    });
  }

  // 벽 선반 — 병이 늘어선 술장
  function pubShelf() {
    return sprite('pub_shelf', 92, 46, function (g) {
      rect(g, -44, -40, 88, 36, 'rgba(28,16,12,.55)');
      rect(g, -44, -40, 88, 2, '#6a452f');
      rect(g, -44, -22, 88, 2, '#6a452f');
      rect(g, -44, -4, 88, 2, '#6a452f');
      const cols = ['#4f8f56', '#8a5a3a', '#c9a15a', '#7a4a6a', '#3f6b8a'];
      for (let i = 0; i < 7; i++) {
        const bx = -40 + i * 12;
        const c = cols[i % cols.length];
        rect(g, bx, -16, 5, 11, c);
        rect(g, bx + 1, -19, 3, 3, c);
        rect(g, bx + 1, -14, 3, 3, 'rgba(255,255,255,.22)');
      }
      for (let i = 0; i < 5; i++) {
        const bx = -34 + i * 14;
        rect(g, bx, -33, 4, 10, cols[(i + 2) % cols.length]);
        rect(g, bx + 1, -36, 2, 3, cols[(i + 2) % cols.length]);
      }
      // 잔 몇 개
      for (let i = 0; i < 4; i++) {
        rect(g, -6 + i * 10, -39, 4, 5, 'rgba(220,240,248,.7)');
        rect(g, -6 + i * 10, -40, 1, 1, 'rgba(255,255,255,.9)');
      }
    });
  }

  // 펜던트 조명 — 천장에서 내려온 램프와 따뜻한 빛
  function pubLamp() {
    return sprite('pub_lamp', 30, 62, function (g) {
      rect(g, -1, -58, 2, 34, '#3a2c22');
      rect(g, -6, -26, 12, 3, '#5a4326');
      poly(g, [[-9, -22], [9, -22], [5, -12], [-5, -12]], '#2f4a37');
      rect(g, -9, -22, 18, 1, '#c9a15a');
      ellipse(g, 0, -11, 4, 2.6, '#ffe6ab');
      ellipse(g, 0, -11, 7, 5, 'rgba(255,206,120,.28)');
      ellipse(g, 0, -11, 11, 8, 'rgba(255,190,90,.12)');
    });
  }

  // 벽에 거는 작은 네온 표찰 (실내)
  function pubWallSign() {
    return sprite('pub_wall_sign', 96, 40, function (g) {
      rect(g, -46, -32, 92, 28, '#1a1418');
      rect(g, -46, -32, 92, 2, '#a97f2e');
      rect(g, -46, -6, 92, 2, '#a97f2e');
      rect(g, -46, -32, 2, 28, '#a97f2e');
      rect(g, 44, -32, 2, 28, '#a97f2e');
      rect(g, -42, -29, 84, 22, 'rgba(255,90,150,.10)');
      // 스페이드 + HOLD'EM
      spadeGlyph(g, -14, -22, '#ff8fc0', '#ffc7e0');
      pixelText(g, "HOLD'EM", -6, -26, 1, '#ff77b0');
      // ★ PUB
      rect(g, -6, -16, 1, 7, '#ffd76a');
      rect(g, -9, -13, 7, 1, '#ffd76a');
      pixelText(g, 'PUB', 0, -17, 1, '#ffd76a');
    });
  }

  // 나무 술통
  function pubBarrel() {
    return sprite('pub_barrel', 28, 30, function (g) {
      shadow(g, 10, 3, 0.2);
      rect(g, -9, -22, 18, 22, '#7a4f30');
      rect(g, -9, -22, 3, 22, '#8d5d38');
      rect(g, 6, -22, 3, 22, '#5c3a22');
      rect(g, -10, -20, 20, 2, '#4a4450');
      rect(g, -10, -8, 20, 2, '#4a4450');
      ellipse(g, 0, -22, 9, 3, '#8d5d38');
      ellipse(g, 0, -23, 7, 2, '#a3744d');
      rect(g, -9, -24, 18, 1, '#5c3a22');
    });
  }

  /* --- 우물/분수 --- */
  function well() {
    return sprite('well', 56, 54, function (g) {
      shadow(g, 20, 5, 0.22);
      ellipse(g, 0, -12, 20, 8, '#b3a891');
      rect(g, -20, -12, 40, 12, '#c4b9a2');
      ellipse(g, 0, -12, 15, 5.6, '#4f9dbb');
      ellipse(g, -2, -13, 10, 3, '#6fc0da');
      rect(g, -19, -13, 6, 5, '#cfc4ad');
      rect(g, 12, -11, 6, 4, '#b3a891');
      // 기둥과 지붕
      rect(g, -15, -32, 3, 21, '#8a5f3f');
      rect(g, 12, -32, 3, 21, '#8a5f3f');
      poly(g, [[-22, -32], [22, -32], [14, -44], [-14, -44]], '#b45f47');
      poly(g, [[-20, -33], [20, -33], [13, -42], [-13, -42]], '#d4785c');
      rect(g, -14, -45, 28, 3, '#8f5245');
      rect(g, -9, -40, 18, 1, 'rgba(0,0,0,.12)');
      // 도르래와 두레박
      rect(g, -15, -28, 30, 1, '#7a5138');
      rect(g, 1, -28, 1, 10, '#6b4a33');
      rect(g, -3, -19, 8, 7, '#a3744d');
      rect(g, -3, -19, 8, 2, '#c09569');
      rect(g, -1, -22, 2, 3, '#7a5138');
      // 물그림자
      ellipse(g, 0, -12, 8, 2, 'rgba(180,240,255,.35)');
    });
  }

  /* --- 📋 우물 옆 마을 게시판 --- */
  // 나무 기둥·작은 지붕(우물 지붕과 같은 기와 빛)·코르크/나무 판넬·핀으로 꽂힌 종이 메모 몇 장과
  // 파란 고래 전단지 한 장. 1px 또렷한 도트로만 그립니다 (우물·벤치·가로등과 같은 톤).
  function townBoard() {
    return sprite('board', 50, 66, function (g) {
      shadow(g, 17, 4, 0.22);
      // 나무 기둥 두 개와 발디딤 돌
      rect(g, -16, -30, 4, 30, '#8a5f3f');
      rect(g, -16, -30, 1, 30, '#a3744d');
      rect(g, 12, -30, 4, 30, '#8a5f3f');
      rect(g, 12, -30, 1, 30, '#a3744d');
      rect(g, -18, -3, 7, 3, '#b3a891');
      rect(g, -17, -3, 5, 1, '#cfc4ad');
      rect(g, 11, -3, 7, 3, '#b3a891');
      rect(g, 12, -3, 5, 1, '#cfc4ad');
      // 판넬 틀과 나무 판
      rect(g, -20, -47, 40, 24, '#7a5138');
      rect(g, -18, -45, 36, 20, '#d9b27c');
      rect(g, -18, -45, 36, 1, '#e5c492');
      rect(g, -18, -38, 36, 1, '#c9a06a');
      rect(g, -18, -31, 36, 1, '#c9a06a');
      // 작은 지붕 — 우물 지붕과 같은 기와 빛
      poly(g, [[-24, -47], [24, -47], [15, -59], [-15, -59]], '#b45f47');
      poly(g, [[-21, -48], [21, -48], [14, -57], [-14, -57]], '#d4785c');
      rect(g, -17, -60, 34, 2, '#8f5245');
      rect(g, -9, -54, 18, 1, 'rgba(0,0,0,.12)');
      rect(g, -24, -47, 2, 2, '#8f5245');
      rect(g, 22, -47, 2, 2, '#8f5245');
      // 메모 1 — 왼쪽 크림색 종이 (빨간 핀)
      rect(g, -16, -43, 11, 10, '#fff6e6');
      rect(g, -16, -35, 11, 1, '#d9cbb5');
      rect(g, -14, -40, 6, 1, '#b9a98c');
      rect(g, -14, -38, 7, 1, '#c9b99c');
      rect(g, -14, -36, 4, 1, '#c9b99c');
      rect(g, -12, -44, 2, 2, '#d94b45');
      rect(g, -12, -44, 1, 1, '#ef7d70');
      // 메모 2 — 가운데 노란 종이 (파란 핀)
      rect(g, -3, -42, 9, 9, '#f4e6b8');
      rect(g, -3, -34, 9, 1, '#d9c68f');
      rect(g, -1, -39, 5, 1, '#b9a06c');
      rect(g, -1, -37, 6, 1, '#c7b17f');
      rect(g, -1, -35, 4, 1, '#c7b17f');
      rect(g, 0, -43, 2, 2, '#4f9dbb');
      rect(g, 0, -43, 1, 1, '#7fc3dd');
      // 파란 고래 전단지 — 오른쪽 (금색 핀)
      rect(g, 8, -44, 9, 12, '#6fb9dc');
      rect(g, 8, -44, 9, 1, '#8fcbe7');
      rect(g, 8, -33, 9, 1, '#4f9dc4');
      rect(g, 9, -41, 7, 1, '#eaf6fc');
      rect(g, 9, -39, 5, 1, '#cfeaf7');
      rect(g, 10, -36, 5, 3, '#2f6b8e');
      rect(g, 11, -37, 2, 1, '#2f6b8e');
      rect(g, 15, -37, 1, 2, '#2f6b8e');
      rect(g, 11, -35, 1, 1, '#eaf6fc');
      rect(g, 11, -45, 2, 2, '#ffd76b');
      // 아래쪽 작은 메모 — 낱말 한 줄
      rect(g, -8, -32, 10, 6, '#fff1cf');
      rect(g, -8, -27, 10, 1, '#dcc99b');
      rect(g, -6, -30, 6, 1, '#c7b17f');
      rect(g, -6, -28, 4, 1, '#c7b17f');
      rect(g, 8, -31, 9, 5, '#fff6e6');
      rect(g, 8, -27, 9, 1, '#d9cbb5');
      rect(g, 10, -29, 5, 1, '#c9b99c');
      rect(g, -5, -33, 2, 1, '#d94b45');
      rect(g, 11, -32, 2, 1, '#4f9dbb');
    });
  }

  /* --- 벤치 --- */
  function bench(flip) {
    return sprite('bench:' + (flip ? 1 : 0), 36, 24, function (g) {
      if (flip) g.scale(-1, 1);
      shadow(g, 13, 3, 0.2);
      // 등받이
      rect(g, -13, -20, 26, 3, '#c09569');
      rect(g, -13, -15, 26, 3, '#c09569');
      rect(g, -13, -20, 2, 16, '#8a5f3f');
      rect(g, 11, -20, 2, 16, '#8a5f3f');
      // 좌판
      rect(g, -14, -12, 28, 4, '#d8af83');
      rect(g, -14, -12, 28, 1, '#e8c49c');
      rect(g, -14, -6, 28, 3, '#c09569');
      // 다리
      rect(g, -12, -4, 3, 4, '#8a5f3f');
      rect(g, 9, -4, 3, 4, '#8a5f3f');
      rect(g, -3, -6, 2, 3, '#a3744d');
    });
  }

  /* --- 가로등 --- */
  function lamp() {
    return sprite('lamp', 18, 46, function (g) {
      shadow(g, 5, 2, 0.18);
      rect(g, -4, -3, 8, 3, '#5c6a58');
      rect(g, -1.5, -34, 3, 31, '#4f5c4d');
      rect(g, -1.5, -34, 1, 31, '#5f6d5c');
      rect(g, -5, -34, 10, 2, '#4f5c4d');
      // 등
      rect(g, -5, -44, 10, 10, '#3f4a3f');
      rect(g, -4, -43, 8, 8, '#ffe6a8');
      rect(g, -4, -43, 8, 3, '#fff3ce');
      rect(g, -5, -45, 10, 2, '#3f4a3f');
      rect(g, -1, -47, 2, 2, '#3f4a3f');
    });
  }

  /* --- 우체통 --- */
  function postbox() {
    return sprite('postbox', 22, 34, function (g) {
      shadow(g, 7, 2.4, 0.2);
      rect(g, -2, -10, 4, 10, '#8a3b34');
      rect(g, -7, -30, 14, 21, '#d94b45');
      rect(g, -7, -30, 14, 3, '#ef6a60');
      ellipse(g, 0, -30, 7, 3, '#d94b45');
      rect(g, -5, -25, 10, 2, '#7d2a26');
      rect(g, -5, -20, 10, 2, '#f6e6cf');
      // 편지
      rect(g, -3, -26, 5, 3, '#fff6e6');
      rect(g, -3, -26, 5, 1, '#d9cbb5');
    });
  }

  /* --- 집 앞 작은 우편함 (집 색에 맞춰 살짝 다르게) --- */
  const MAILBOX_BODY = {
    cream: ['#f8e7c9', '#e8cea6', '#b78d61'],
    butter: ['#f9e1a9', '#ecca82', '#ab8548'],
    mint: ['#cde7c5', '#abd2a1', '#799c72'],
    rose: ['#f7d4cb', '#e8b4a7', '#b58679'],
    lilac: ['#e4d6ef', '#cebade', '#9883ab']
  };

  function mailbox(tint) {
    const key = MAILBOX_BODY[tint] ? tint : 'cream';
    const t = MAILBOX_BODY[key];
    return sprite('mailbox:' + key, 24, 34, function (g) {
      shadow(g, 6, 2.2, 0.22);
      // 기둥
      rect(g, -1.5, -10, 3, 10, '#8a5f3f');
      rect(g, -1.5, -10, 1, 10, '#a3744d');
      // 몸통 (둥근 윗면)
      rect(g, -7, -22, 14, 13, t[1]);
      ellipse(g, 0, -22, 7, 3, t[1]);
      ellipse(g, -1.5, -23, 5.5, 1.8, t[0]);
      // 밑동
      rect(g, -7, -10, 14, 2, t[2]);
      // 앞면 · 투입구 · 하트
      rect(g, -5, -20, 10, 8, t[0]);
      rect(g, -5, -20, 10, 1, '#fffdf6');
      rect(g, -6, -15, 1, 3, t[2]);
      rect(g, 5, -15, 1, 3, t[2]);
      rect(g, -3.5, -17, 7, 1, '#6b4a33');
      rect(g, -3.5, -16, 1, 1, '#6b4a33');
      rect(g, -1, -14, 2, 2, '#e4715a');
      set(g, 0, -14, '#f7a89a');
      // 지붕 턱
      rect(g, -8, -23, 16, 2, t[2]);
      rect(g, -8, -24, 16, 1, t[0]);
      // 깃대 (새 편지가 있으면 game.js가 이 위에 깃발을 그립니다)
      rect(g, 7, -29, 1, 7, '#8f6a48');
      set(g, 7, -29, '#c9a469');
    }, 4);
  }

  /* --- 울타리 --- */
  function fenceH() {
    return sprite('fence_h', 20, 20, function (g) {
      // 울타리 발밑 그림자 — 바닥에 살짝 깔려 건물·나무 그림자와 톤을 맞춥니다
      ellipse(g, 0, 0, 9, 2.2, 'rgba(40,64,36,.16)');
      // 가로대 두 줄 — 옆 칸과 틈 없이 이어지게 양 끝까지
      rect(g, -8, -12, 16, 2, '#c09569');
      rect(g, -8, -6, 16, 2, '#c09569');
      rect(g, -8, -12, 16, 1, '#d8af83');
      rect(g, -8, -6, 16, 1, '#d8af83');
      // 기둥 — 한 칸에 하나씩, 위를 살짝 덮는 뚜껑까지
      rect(g, -1, -15, 3, 13, '#a3744d');
      rect(g, -1, -15, 1, 13, '#d8af83');
      rect(g, -1, -17, 3, 2, '#8a5f3f');
      rect(g, 0, 0, 2, 1, 'rgba(30,50,26,.18)');
    });
  }

  function fenceV() {
    return sprite('fence_v', 20, 20, function (g) {
      // 세로로 이어지는 울타리 (앞에서 보면 기둥과 가로대) — 위아래 칸과 이어지게
      ellipse(g, 0, 0, 5, 2, 'rgba(40,64,36,.14)');
      rect(g, -4, -16, 2, 16, '#c09569');
      rect(g, 2, -16, 2, 16, '#c09569');
      rect(g, -4, -16, 1, 16, '#d8af83');
      rect(g, 2, -16, 1, 16, '#d8af83');
      [-14, -8, -2].forEach(function (y) {
        rect(g, -4, y, 8, 2, '#a3744d');
        rect(g, -4, y, 8, 1, '#c09569');
      });
      rect(g, -5, -18, 10, 2, '#8a5f3f');
    });
  }

  /* --- 꽃 --- */
  const FLOWERS = {
    red: ['#e86f61', '#f39a8c', '#f7e9a0'],
    yellow: ['#f2c94c', '#f7e08a', '#fff6cf'],
    white: ['#f7f2e6', '#ffffff', '#f2c94c'],
    pink: ['#f08fa6', '#ffb8c8', '#fff2f6']
  };

  function flower(tint) {
    const f = FLOWERS[tint] || FLOWERS.red;
    return sprite('flower:' + tint, 12, 16, function (g) {
      rect(g, -0.5, -7, 1, 7, '#5f9e5a');
      rect(g, -3, -5, 3, 1, '#6cbb6e');
      rect(g, 1, -4, 2, 1, '#6cbb6e');
      ellipse(g, 0, -9, 3.2, 2.6, f[0]);
      rect(g, -3, -11, 2, 2, f[0]);
      rect(g, 1, -11, 2, 2, f[0]);
      rect(g, -1, -10, 2, 2, f[1]);
      rect(g, -0.5, -9.5, 1, 1, f[2]);
    });
  }

  function bushFlower() {
    return sprite('bushflower', 26, 20, function (g) {
      shadow(g, 8, 2.4, 0.18);
      ellipse(g, 0, -6, 9, 6, C.leaf);
      ellipse(g, -5, -5, 5.5, 4.2, C.leafLight);
      ellipse(g, 5, -5, 5.5, 4.2, C.leafDark);
      for (let i = 0; i < 6; i++) {
        rect(g, -8 + i * 3, -9 + (i % 2) * 2, 2, 2, i % 2 ? '#f08fa6' : '#f7e9a0');
      }
    });
  }

  /* --- 갈대, 바위 --- */
  function reed() {
    return sprite('reed', 18, 26, function (g) {
      line(g, -3, -1, -4, -18, '#4f8f56');
      line(g, -2, -1, 0, -21, '#5f9e5a');
      line(g, 2, -1, 5, -16, '#4f8f56');
      line(g, 4, -1, 7, -20, '#6cbb6e');
      rect(g, -1, -24, 2, 5, '#8a5f3f');
      rect(g, 6, -23, 2, 4, '#8a5f3f');
    });
  }

  function rock() {
    return sprite('rock', 22, 16, function (g) {
      shadow(g, 8, 2.2, 0.2);
      poly(g, [[-8, 0], [-9, -5], [-5, -9], [2, -10], [8, -6], [9, -2], [6, 0]], C.stoneGrey);
      poly(g, [[-7, -1], [-8, -5], [-4, -8], [2, -9], [6, -6]], C.stoneGreyLight);
      rect(g, 2, -4, 4, 2, C.stoneGreyDark);
      rect(g, -5, -3, 3, 1, 'rgba(255,255,255,.35)');
    });
  }

  /* --- 화분, 이정표 --- */
  function pot() {
    return sprite('pot', 22, 30, function (g) {
      shadow(g, 5.5, 2, 0.2);
      // 화분
      rect(g, -6, -6, 12, 3, '#d98c66');
      rect(g, -5, -6, 10, 1, '#b96f4e');
      poly(g, [[-5, -3], [5, -3], [4, 0], [-4, 0]], '#c47a58');
      rect(g, -4, -3, 1, 3, '#a8613f');
      // 흙
      rect(g, -4, -7, 8, 1, '#7a5138');
      // 잎
      ellipse(g, 0, -12, 4.4, 4.4, '#5f9e5a');
      ellipse(g, -3, -10, 3, 3, '#6cbb6e');
      ellipse(g, 3, -11, 2.6, 3, '#4f8c56');
      // 꽃
      rect(g, -1, -16, 2, 2, '#f08fa6');
      rect(g, 2, -14, 2, 2, '#f7e9a0');
      rect(g, -3, -14, 1, 1, '#fff2f6');
      set(g, 0, -15, '#ffe0ec');
    });
  }

  function set(g, x, y, c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }

  function signpost() {
    return sprite('signpost', 44, 44, function (g) {
      shadow(g, 7, 2.4, 0.2);
      rect(g, -2, -28, 4, 28, '#a3744d');
      rect(g, -2, -28, 1, 28, '#c09569');
      rect(g, -3, -29, 6, 2, '#8a5f3f');
      // 왼쪽 표지판 : 빵집
      rect(g, -19, -28, 18, 9, '#e8c49c');
      rect(g, -19, -28, 18, 1, '#8a5f3f');
      rect(g, -19, -20, 18, 1, '#a8785a');
      rect(g, -19, -28, 1, 9, '#8a5f3f');
      poly(g, [[-19, -27], [-23, -23.5], [-19, -20]], '#e8c49c');
      rect(g, -23, -24, 1, 1, '#8a5f3f');
      ellipse(g, -12, -24, 3.2, 2.2, '#d79a5b');
      rect(g, -14, -23, 2, 1, '#8a5f3f');
      set(g, -11, -25, '#f2cd94');
      rect(g, -8, -25, 2, 1, '#a8785a');
      rect(g, -8, -22, 2, 1, '#a8785a');
      // 오른쪽 표지판 : 광장 (꽃)
      rect(g, 0, -19, 19, 9, '#f2d9b4');
      rect(g, 0, -19, 19, 1, '#8a5f3f');
      rect(g, 0, -11, 19, 1, '#a8785a');
      rect(g, 18, -19, 1, 9, '#8a5f3f');
      poly(g, [[19, -19], [23, -15.5], [19, -11]], '#f2d9b4');
      ellipse(g, 8, -15, 3.4, 2.4, '#7fbf6f');
      set(g, 7, -16, '#a8dc94');
      set(g, 9, -14, '#5f9e5a');
      rect(g, 13, -16, 1, 1, '#e86f61');
      rect(g, 4, -14, 1, 1, '#f7e9a0');
    });
  }

  /* ---------------- 실내 바깥 배경 (어두운 판자) ---------------- */
  let backdropCanvas = null;
  function backdrop() {
    if (backdropCanvas) return backdropCanvas;
    const c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = '#241c17';
    g.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 8) {
      g.fillStyle = 'rgba(255,255,255,.022)';
      g.fillRect(0, y, 32, 1);
      g.fillStyle = 'rgba(0,0,0,.18)';
      g.fillRect(0, y + 7, 32, 1);
      const sx = Math.floor(hash2(0, y, 9) * 26);
      g.fillStyle = 'rgba(0,0,0,.14)';
      g.fillRect(sx, y + 1, 1, 6);
    }
    backdropCanvas = c;
    return c;
  }

  /* --- 집 표지판 (소유자 이름은 game.js가 위에 그립니다) --- */
  function houseSign() {
    return sprite('sign:house', 38, 36, function (g) {
      shadow(g, 9, 2.4, 0.22);
      rect(g, -2, -15, 4, 15, '#8a5f3f');
      rect(g, -2, -15, 1, 15, '#a3744d');
      rect(g, -16, -33, 32, 19, '#8a5f3f');
      rect(g, -14, -31, 28, 15, '#f6ecd8');
      rect(g, -14, -31, 28, 1, '#fffaf0');
      rect(g, -14, -23, 28, 1, 'rgba(160,130,95,.32)');
      set(g, -13, -30, '#b9a48a'); set(g, 12, -30, '#b9a48a');
      set(g, -13, -18, '#b9a48a'); set(g, 12, -18, '#b9a48a');
    });
  }

  /* --- 밀 (자라는 단계) --- */
  function wheat(stage) {
    const s = stage | 0;
    return sprite('wheat:' + s, 24, 30, function (g) {
      shadow(g, 7, 2, 0.16);
      if (s === 0) {
        // 수확한 자리 — 잘린 그루터기
        [-4, 0, 4].forEach(function (x) {
          rect(g, x, -4, 2, 4, '#b99a5c');
          rect(g, x, -4, 2, 1, '#e2c987');
        });
        return;
      }
      const tall = s === 3 ? 22 : s === 2 ? 15 : 8;
      const leaf = s === 3 ? '#c9a44a' : s === 2 ? '#7fae57' : '#8cc069';
      const leafDark = s === 3 ? '#a9853a' : s === 2 ? '#5f8f42' : '#6ba050';
      const head = s === 3 ? '#efcb6a' : '#a9cf7d';
      const headDark = s === 3 ? '#d3a94a' : '#7fb35a';
      [-7, -3.5, 0, 3.5, 7].forEach(function (x, i) {
        const h = tall - (i === 2 ? 0 : i % 2 ? 2 : 4);
        line(g, x, -1, x + (i === 0 ? -1 : i === 4 ? 1 : 0), -h, leaf);
        line(g, x + 1, -1, x + 1, -h + 1, leafDark);
        for (let k = 0; k < 4; k++) {
          rect(g, x - 1, -h - 3 + k, 3, 1, head);
          rect(g, x - 1, -h - 3 + k, 1, 1, headDark);
        }
        rect(g, x - 1, -h - 4, 1, 1, head);
        if (s >= 2) {
          line(g, x, -h + 6, x - 3, -h + 2, leafDark);
          line(g, x, -h + 9, x + 3, -h + 5, leafDark);
        }
      });
    });
  }

  /* --- 실내 가구 --- */
  function bed() {
    return sprite('bed', 42, 42, function (g) {
      shadow(g, 17, 3, 0.2);
      // 머리판
      rect(g, -17, -36, 34, 6, '#8a5f3f');
      rect(g, -17, -36, 34, 2, '#a3744d');
      // 침대 틀 (옆면)
      rect(g, -18, -30, 36, 28, '#b08356');
      rect(g, -18, -30, 2, 28, '#8a5f3f');
      rect(g, 16, -30, 2, 28, '#8a5f3f');
      // 매트리스
      rect(g, -16, -29, 32, 24, '#fdf6ea');
      rect(g, -16, -29, 32, 1, '#fffdf7');
      // 베개
      rect(g, -12, -28, 24, 6, '#fffdf6');
      rect(g, -12, -23, 24, 1, '#dfd2bc');
      rect(g, -1, -27, 1, 5, '#ece0cc');
      // 이불
      rect(g, -16, -20, 32, 13, '#8fb8d8');
      rect(g, -16, -20, 32, 2, '#b2d2ea');
      rect(g, -16, -19, 32, 1, '#7ba7ca');
      // 접힌 이불 끝
      rect(g, -16, -9, 32, 3, '#d7e8f4');
      rect(g, -16, -7, 32, 1, '#9dbdd6');
      for (let i = 0; i < 4; i++) rect(g, -12 + i * 8, -16, 2, 1, 'rgba(255,255,255,.55)');
      for (let i = 0; i < 3; i++) rect(g, -14 + i * 10, -14, 1, 4, 'rgba(90,130,160,.22)');
      // 발치 판과 다리
      rect(g, -18, -6, 36, 3, '#8a5f3f');
      rect(g, -16, -3, 4, 3, '#7a5138');
      rect(g, 12, -3, 4, 3, '#7a5138');
    });
  }

  function table() {
    return sprite('table', 40, 28, function (g) {
      shadow(g, 14, 2.6, 0.18);
      rect(g, -15, -16, 30, 5, '#c99a6b');
      rect(g, -15, -16, 30, 1, '#8a5f3f');
      ellipse(g, 0, -14, 14, 2.4, '#dbb083');
      rect(g, -12, -11, 3, 11, '#a3744d');
      rect(g, 9, -11, 3, 11, '#a3744d');
      rect(g, -12, -11, 1, 11, '#8a5f3f');
      rect(g, 11, -11, 1, 11, '#8a5f3f');
      // 작은 컵
      rect(g, 2, -20, 4, 4, '#fdf7ec');
      rect(g, 2, -20, 4, 1, '#e8dcc8');
      rect(g, 6, -19, 1, 2, '#e8dcc8');
    });
  }

  function chair() {
    return sprite('chair', 18, 24, function (g) {
      shadow(g, 6, 2, 0.16);
      rect(g, -6, -16, 12, 3, '#c99a6b');
      rect(g, -6, -16, 12, 1, '#e0b585');
      rect(g, -6, -13, 2, 9, '#a3744d');
      rect(g, 4, -13, 2, 9, '#a3744d');
      rect(g, -7, -6, 14, 3, '#dbb083');
      rect(g, -6, -4, 2, 4, '#8a5f3f');
      rect(g, 4, -4, 2, 4, '#8a5f3f');
    });
  }

  function rug() {
    return sprite('rug', 64, 40, function (g) {
      ellipse(g, 0, -18, 28, 15, '#c9857a');
      ellipse(g, 0, -18, 24, 12, '#e0a69a');
      ellipse(g, 0, -18, 16, 8, '#f2cfc2');
      ellipse(g, 0, -18, 7, 4, '#c9857a');
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2;
        rect(g, Math.round(Math.cos(a) * 26), Math.round(-18 + Math.sin(a) * 13), 2, 1, 'rgba(255,255,255,.45)');
      }
    });
  }

  function shelf() {
    return sprite('shelf', 38, 42, function (g) {
      shadow(g, 13, 2.6, 0.2);
      rect(g, -16, -34, 32, 34, '#a3744d');
      rect(g, -14, -32, 28, 30, '#8a5f3f');
      [-31, -23, -15, -7].forEach(function (y, i) {
        rect(g, -14, y + 8, 28, 2, '#c99a6b');
        for (let k = 0; k < 5; k++) {
          const n = hash2(k, i, 61);
          const h = 5 + Math.floor(n * 3);
          rect(g, -12 + k * 5, y + 8 - h, 3, h, ['#e4715a', '#5f9e5a', '#6fb3d8', '#f2c94c', '#b28bd1'][Math.floor(n * 5)]);
        }
      });
      rect(g, -16, -34, 32, 2, '#c99a6b');
      rect(g, -16, -6, 32, 2, '#c99a6b');
    });
  }

  function counter() {
    return sprite('counter', 76, 30, function (g) {
      shadow(g, 30, 3, 0.2);
      rect(g, -34, -20, 68, 20, '#b08356');
      rect(g, -34, -20, 68, 2, '#d8af83');
      rect(g, -34, -6, 68, 6, '#96693f');
      // 유리 진열장
      rect(g, -32, -26, 64, 8, 'rgba(220,240,250,.55)');
      rect(g, -32, -26, 64, 1, '#e8f4fb');
      rect(g, -1, -26, 1, 8, 'rgba(220,240,250,.6)');
      // 빵들
      [-24, -12, 2, 15].forEach(function (x, i) {
        ellipse(g, x, -22, 5, 3.2, i % 2 ? '#d79a5b' : '#e7b273');
        rect(g, x - 3, -24, 5, 1, '#f2cd94');
      });
      // 앞면 나무 결
      for (let i = 0; i < 4; i++) rect(g, -28 + i * 16, -16, 2, 9, 'rgba(90,60,40,.22)');
    });
  }

  // 잡화점 카운터 — 빵 대신 유리병·과일 상자가 놓인 진열대
  function counterShop() {
    return sprite('counter:shop', 76, 30, function (g) {
      shadow(g, 30, 3, 0.2);
      rect(g, -34, -20, 68, 20, '#b08356');
      rect(g, -34, -20, 68, 2, '#d8af83');
      rect(g, -34, -6, 68, 6, '#96693f');
      // 유리 진열장
      rect(g, -32, -26, 64, 8, 'rgba(220,240,250,.55)');
      rect(g, -32, -26, 64, 1, '#e8f4fb');
      rect(g, -1, -26, 1, 8, 'rgba(220,240,250,.6)');
      // 유리병 몇 개
      [-26, -18].forEach(function (x) {
        rect(g, x, -25, 5, 8, '#cfe6ef');
        rect(g, x, -25, 5, 2, '#a8cdd9');
        rect(g, x + 1, -23, 3, 5, '#f2d27c');
        rect(g, x + 1, -26, 3, 1, '#8a5f3f');
      });
      // 과일 상자
      rect(g, -8, -24, 18, 7, '#c99a6b');
      rect(g, -8, -24, 18, 1, '#e0b585');
      ellipse(g, -3, -24, 3.4, 2.6, '#e05a56');
      ellipse(g, 4, -25, 3.6, 2.8, '#e08a3a');
      ellipse(g, 9, -24, 3, 2.4, '#5f9e5a');
      // 동전이 담긴 작은 접시
      rect(g, 14, -22, 14, 2, '#d9d2c2');
      ellipse(g, 18, -23, 2, 1.6, '#f2c14e');
      ellipse(g, 23, -23, 2.2, 1.8, '#e8b64c');
      // 앞면 나무 결
      for (let i = 0; i < 4; i++) rect(g, -28 + i * 16, -16, 2, 9, 'rgba(90,60,40,.22)');
    });
  }

  function oven() {
    return sprite('oven', 48, 46, function (g) {
      shadow(g, 18, 3.4, 0.22);
      rect(g, -18, -34, 36, 34, '#c1705a');
      rect(g, -18, -34, 36, 2, '#d98a70');
      for (let y = -32; y < 0; y += 6) rect(g, -18, y, 36, 1, '#a85c48');
      for (let i = 0; i < 3; i++) rect(g, -12 + i * 12, -33, 1, 33, '#a85c48');
      // 아치 입구
      ellipse(g, 0, -8, 12, 12, '#7a3f33');
      rect(g, -12, -8, 24, 8, '#7a3f33');
      ellipse(g, 0, -6, 10, 8, '#4a2620');
      ellipse(g, 0, -4, 7, 5, '#e4713a');
      ellipse(g, 0, -3, 4, 3, '#f7b34c');
      rect(g, -3, -3, 6, 4, '#ffe08a');
      // 굴뚝
      rect(g, -6, -40, 12, 6, '#b0695a');
      rect(g, -8, -42, 16, 3, '#8f5245');
      // 장갑/빵 꺼내는 삽
      rect(g, 14, -26, 2, 22, '#8a5f3f');
      rect(g, 12, -28, 6, 3, '#a9b3bd');
    });
  }

  /* --- 🧑‍🍳 마을 사람들 — 플레이어 아바타와 같은 20×26 도트 비율 --- */
  // 머리·몸·팔·다리는 아바타 그림을 그대로 쓰고, 모자·앞치마·조끼만 덧그립니다.
  function npcSprite(key, avatarIndex, extra) {
    return sprite(key, 20, 26, function (g) {
      ellipse(g, 0, 0.6, 6.4, 2.2, 'rgba(40,64,36,.2)');
      const av = window.AVATAR_SPRITES && window.AVATAR_SPRITES.canvas(avatarIndex, 'down', 0, '');
      if (av) g.drawImage(av, -10, -22);
      extra(g);
    }, 4);
  }

  function chefHat(g) {
    rect(g, -5, -17, 10, 2, '#ffffff');
    rect(g, -5, -15, 10, 1, '#e8e0d0');
    ellipse(g, -2.5, -19, 3.2, 2.6, '#ffffff');
    ellipse(g, 2.5, -19, 3.2, 2.6, '#ffffff');
    ellipse(g, 0, -21, 3.4, 2.2, '#ffffff');
    rect(g, -5, -17, 10, 1, '#f4f0e8');
  }

  function strawHat(g, band) {
    rect(g, -9, -16, 18, 2, '#e8cf94');
    rect(g, -9, -15, 18, 1, '#cdae6a');
    rect(g, -4, -20, 8, 4, '#f0dca8');
    rect(g, -4, -20, 8, 1, '#f7e9c2');
    rect(g, -4, -17, 8, 1, band || '#b0695a');
  }

  function apron(g, col, dark, pocket) {
    rect(g, -4, -9, 8, 9, col);
    rect(g, -4, -9, 8, 1, dark);
    rect(g, -4, -9, 1, 9, dark);
    rect(g, 3, -9, 1, 9, dark);
    rect(g, -4, 0, 8, 1, dark);
    if (pocket) rect(g, -3, -6, 6, 3, dark);
    rect(g, -3, -10, 1, 1, dark);
    rect(g, 2, -10, 1, 1, dark);
  }

  function vest(g, col, dark) {
    rect(g, -4, -9, 3, 9, col);
    rect(g, 1, -9, 3, 9, col);
    rect(g, -4, -9, 1, 9, dark);
    rect(g, 3, -9, 1, 9, dark);
    rect(g, -1, -9, 2, 9, '#fdf4dd');
    rect(g, -1, -9, 2, 1, dark);
  }

  function clipboard(g, x, y) {
    rect(g, x, y, 5, 6, '#fdf4dd');
    rect(g, x, y, 5, 1, '#e8dcc0');
    rect(g, x + 1, y + 2, 3, 1, '#c3b393');
    rect(g, x + 1, y + 4, 3, 1, '#c3b393');
    rect(g, x + 2, y - 1, 1, 1, '#8a6a48');
  }

  function baker() {
    return npcSprite('baker', 2, function (g) {
      apron(g, '#fdf8ef', '#e0d4bf', true);
      chefHat(g);
      rect(g, -6, -6, 2, 2, '#f4cfb0');
      rect(g, 4, -6, 2, 2, '#f4cfb0');
    });
  }

  function merchant() {
    return npcSprite('merchant', 3, function (g) {
      apron(g, '#5f9e6a', '#4f8559', true);
      strawHat(g, '#c9a469');
      ellipse(g, 2, -5, 1.6, 1.6, '#f2c14e');
    });
  }

  /* 🧢 마을 안내원 제복 (2026-12-30 ?v=20261230h) — 초록/네이비 제복 모자(챙·금빛 뱃지) · 단정한 제복 · 가슴 명찰 · 안내판 */
  function guideCap(g) {
    const green = '#3f8a5a', greenL = '#5fae7a', greenD = '#2c6645';
    const navy = '#2f4763', navyL = '#48698e', navyD = '#1f3148';
    const gold = '#e8b84a', goldL = '#ffe9a8', goldD = '#b8862a';
    // 둥근 모자 윗통 (초록)
    rect(g, -2, -22, 4, 1, greenL);
    rect(g, -4, -21, 8, 1, greenL);
    rect(g, -5, -20, 10, 2, green);
    rect(g, -5, -20, 1, 2, greenL);
    rect(g, -5, -18, 10, 1, greenD);
    // 네이비 띠
    rect(g, -5, -17, 10, 1, navy);
    rect(g, -5, -17, 2, 1, navyL);
    // 정면 금빛 뱃지
    rect(g, -1, -19, 2, 2, gold);
    rect(g, 0, -19, 1, 1, goldL);
    rect(g, -1, -18, 2, 1, goldD);
    // 앞으로 살짝 나온 네이비 챙
    rect(g, -6, -16, 12, 1, navyL);
    rect(g, -5, -15, 10, 1, navyD);
    rect(g, -4, -16, 3, 1, '#6f90b5');
  }

  function guideUniform(g) {
    const green = '#3f8a5a', greenL = '#5fae7a', greenD = '#2c6645';
    const navy = '#2f4763', navyL = '#48698e', navyD = '#1f3148';
    const gold = '#e8b84a';
    // 제복 상의
    rect(g, -4, -9, 8, 9, green);
    rect(g, -4, -9, 1, 9, greenD);
    rect(g, 3, -9, 1, 9, greenD);
    rect(g, -4, -9, 2, 1, greenL);
    // 단정한 흰 셔츠 깃 + 네이비 라펠
    rect(g, -1, -9, 2, 9, '#fdf6e6');
    rect(g, -2, -9, 1, 2, navy);
    rect(g, 1, -9, 1, 2, navy);
    rect(g, -1, -7, 2, 1, navyD);
    // 금빛 단추 두 개
    rect(g, -1, -5, 1, 1, gold); rect(g, 0, -5, 1, 1, gold);
    rect(g, -1, -3, 1, 1, gold); rect(g, 0, -3, 1, 1, gold);
    // 어깨 견장
    rect(g, -4, -9, 2, 1, navyL);
    rect(g, 2, -9, 2, 1, navyL);
    // 밑단 네이비 띠
    rect(g, -4, -1, 8, 1, navy);
    // 가슴 명찰 (흰 바탕 + 네이비 머리 + 초록 점)
    rect(g, 1, -8, 3, 2, '#fffdf5');
    rect(g, 1, -8, 3, 1, navyL);
    rect(g, 2, -7, 1, 1, green);
  }

  function guideBoard(g) {
    // 손에 든 마을 안내판 (네이비 테두리 · 크림 종이 · 금빛 집게 · 초록 지도 핀)
    rect(g, 5, -10, 6, 9, '#2f4763');
    rect(g, 5, -10, 6, 1, '#48698e');
    rect(g, 6, -9, 4, 7, '#fdf6e6');
    rect(g, 7, -11, 2, 2, '#e8b84a');
    rect(g, 7, -11, 1, 1, '#ffe9a8');
    rect(g, 6, -8, 4, 1, '#6f90b5');
    rect(g, 6, -6, 2, 1, '#3f8a5a');
    rect(g, 8, -6, 2, 1, '#c3b393');
    rect(g, 6, -4, 3, 1, '#c3b393');
    rect(g, 6, -2, 2, 1, '#c3b393');
  }

  function questNpc() {
    return npcSprite('quest-npc', 4, function (g) {
      guideUniform(g);
      guideCap(g);
      guideBoard(g);
      rect(g, 5, -2, 2, 2, '#f4cfb0');   // 안내판을 잡은 손
    });
  }

  function shelterStaff() {
    return npcSprite('shelter-staff', 5, function (g) {
      vest(g, '#9dc8b4', '#78a38e');
      clipboard(g, 5, -7);
      rect(g, -2, -7, 3, 3, '#fdf4dd');
      rect(g, -1, -6, 1, 1, '#6f9a88');
    });
  }

  /* --- 실내 벽 소품 (비충돌 · 상단 벽면 전용) --- */
  // 모두 발밑 기준이 아니라 벽에 붙은 위치 기준이라 anchorY 0으로 그립니다.
  function wallClock() {
    return sprite('wall_clock', 20, 24, function (g) {
      rect(g, -8, -20, 16, 17, '#8a5f3f');      // 나무 테
      rect(g, -8, -20, 16, 2, '#a8785a');
      rect(g, -8, -3, 16, 1, 'rgba(60,40,24,.30)');
      rect(g, -7, -19, 14, 14, '#fbf3e2');      // 문자판
      rect(g, -7, -19, 14, 1, '#fffdf6');
      rect(g, -7, -6, 14, 1, 'rgba(170,140,110,.26)');
      rect(g, 0, -18, 1, 1, '#8a7a68');         // 12·3·6·9 눈금
      rect(g, 5, -13, 1, 1, '#8a7a68');
      rect(g, 0, -8, 1, 1, '#8a7a68');
      rect(g, -6, -13, 1, 1, '#8a7a68');
      rect(g, 0, -14, 1, 4, '#5b4a3c');         // 시침·분침
      rect(g, 0, -14, 4, 1, '#5b4a3c');
      rect(g, 0, -14, 1, 1, '#c9615a');         // 중심
      rect(g, -1, -2, 2, 2, '#c09569');         // 작은 진자
    }, 0);
  }

  function wallFrame() {
    return sprite('wall_frame', 24, 22, function (g) {
      rect(g, -10, -18, 20, 16, '#a3744d');     // 액자 테
      rect(g, -10, -18, 20, 1, '#c09569');
      rect(g, -10, -3, 20, 1, 'rgba(70,45,28,.30)');
      rect(g, -8, -16, 16, 12, '#cfe6ee');      // 그림: 하늘
      rect(g, -8, -12, 16, 2, '#bfe2aa');
      rect(g, -8, -10, 16, 6, '#a8d79a');       // 언덕
      rect(g, 3, -15, 2, 2, '#f7e08a');         // 해
      rect(g, -6, -15, 3, 1, 'rgba(255,255,255,.8)');
      rect(g, -4, -13, 3, 2, '#6cbb6e');        // 나무
      rect(g, -3, -11, 1, 3, '#8a5f43');
      rect(g, 2, -9, 2, 2, '#7fbf6f');
      rect(g, -7, -15, 1, 6, 'rgba(255,255,255,.18)');  // 유리 반사
    }, 0);
  }

  function wallShelf() {
    return sprite('wall_shelf', 32, 20, function (g) {
      rect(g, -14, -5, 28, 4, '#c09569');       // 선반
      rect(g, -14, -5, 28, 1, '#d8af83');
      rect(g, -14, -1, 28, 1, 'rgba(90,60,38,.32)');
      rect(g, -11, -1, 2, 2, '#a3744d');        // 받침
      rect(g, 9, -1, 2, 2, '#a3744d');
      rect(g, -11, -11, 6, 6, '#d98c66');       // 화분
      rect(g, -11, -11, 6, 1, '#b96f4e');
      ellipse(g, -8, -14, 3, 3, '#6cbb6e');
      rect(g, -9, -16, 1, 2, '#f08fa6');
      rect(g, -2, -12, 2, 7, '#c9615a');        // 책 세 권
      rect(g, 0, -13, 2, 8, '#4f7fae');
      rect(g, 2, -11, 2, 6, '#5f9e5a');
      rect(g, 6, -9, 4, 4, '#a8d8e8');          // 작은 병
      rect(g, 6, -10, 4, 1, '#cfeeff');
      rect(g, 7, -11, 2, 1, '#e8c49c');
    }, 0);
  }

  function wallMenu() {
    return sprite('wall_menu', 32, 24, function (g) {
      rect(g, -14, -21, 28, 20, '#8a5f3f');     // 칠판 액자
      rect(g, -14, -21, 28, 2, '#a8785a');
      rect(g, -14, -2, 28, 1, 'rgba(60,40,24,.32)');
      rect(g, -12, -19, 24, 16, '#3f4a42');
      rect(g, -12, -19, 24, 1, 'rgba(255,255,255,.10)');
      rect(g, -10, -17, 9, 1, 'rgba(255,248,230,.72)');   // 분필 글씨
      rect(g, -10, -15, 5, 1, 'rgba(255,248,230,.40)');
      ellipse(g, -6, -10, 4, 2, '#e0b070');               // 바게트
      rect(g, -9, -10, 2, 1, '#f2d09a');
      rect(g, 3, -17, 7, 1, 'rgba(255,248,230,.58)');
      rect(g, 3, -15, 4, 1, 'rgba(255,248,230,.32)');
      ellipse(g, 5, -10, 3, 2.4, '#d79a5b');              // 빵
      rect(g, 4, -11, 1, 1, '#f6d7a8');
      rect(g, -10, -6, 20, 1, 'rgba(255,248,230,.16)');
    }, 0);
  }

  function wallGoods() {
    return sprite('wall_goods', 32, 22, function (g) {
      rect(g, -14, -6, 28, 4, '#b98a5c');       // 진열 선반
      rect(g, -14, -6, 28, 1, '#d9ab7a');
      rect(g, -14, -2, 28, 1, 'rgba(80,60,38,.32)');
      rect(g, -11, -2, 2, 2, '#a3744d');
      rect(g, 9, -2, 2, 2, '#a3744d');
      // 병과 통조림
      rect(g, -12, -12, 4, 6, '#cfe6d8');
      rect(g, -12, -13, 4, 1, '#8ab89c');
      rect(g, -11, -14, 2, 1, '#a3744d');
      rect(g, -6, -11, 4, 5, '#f2c05a');
      rect(g, -6, -12, 4, 1, '#d1a03e');
      rect(g, -1, -13, 4, 7, '#e08a8a');
      rect(g, -1, -14, 4, 1, '#b96b6b');
      rect(g, 5, -10, 5, 4, '#a8d8e8');
      rect(g, 5, -11, 5, 1, '#cfeeff');
      rect(g, 6, -12, 2, 1, '#e8c49c');
    }, 0);
  }

  function wallPortrait() {
    return sprite('wall_portrait', 24, 28, function (g) {
      rect(g, -10, -23, 20, 23, '#b8892c');     // 금색 액자
      rect(g, -10, -23, 20, 1, '#ffe9a8');
      rect(g, -10, -1, 20, 1, 'rgba(40,20,10,.45)');
      rect(g, -8, -21, 16, 19, '#3a2a30');      // 어두운 배경
      rect(g, -8, -21, 16, 2, 'rgba(150,64,64,.32)');
      rect(g, -5, -19, 10, 2, '#14100f');       // 모자 쓴 실루엣
      ellipse(g, 0, -15, 4, 4.4, '#14100f');
      poly(g, [[-6, -6], [6, -6], [4, -11], [-4, -11]], '#14100f');
      rect(g, 6, -22, 1, 1, '#ffe9a8');         // 나사 장식
      rect(g, -9, -22, 1, 1, '#ffe9a8');
      rect(g, 8, -3, 1, 1, '#ffe9a8');
      rect(g, -9, -3, 1, 1, '#ffe9a8');
    }, 0);
  }

  /* --- 길가 꽃상자 (비충돌 장식) --- */
  function flowerBox() {
    return sprite('flowerbox', 32, 28, function (g) {
      shadow(g, 12, 3, 0.20);
      rect(g, -13, -10, 26, 10, '#b98a5c');     // 나무 상자
      rect(g, -13, -10, 26, 2, '#d9ab7a');
      rect(g, -13, -2, 26, 2, '#8a5f3f');
      rect(g, -13, -10, 2, 10, '#a3744d');
      rect(g, 11, -10, 2, 10, '#a3744d');
      rect(g, -11, -11, 22, 2, '#7a5138');      // 흙
      for (let i = 0; i < 5; i++) {             // 꽃 다섯 송이
        const fx = -9 + i * 4.5;
        rect(g, fx, -16 - (i % 2), 1, 6, '#5f9e5a');
        ellipse(g, fx, -18 - (i % 2), 2, 2, i % 2 ? '#f08fa6' : '#f7e9a0');
        rect(g, fx - 1, -19 - (i % 2), 1, 1, '#fff2f6');
      }
      rect(g, -11, -14, 4, 2, '#6cbb6e');
      rect(g, 6, -14, 4, 2, '#7fbf6f');
    });
  }

  function wallWindow() {
    // 유리 부분은 비워 두고, 시간대별 창밖 풍경은 game.js(drawInteriorWindows)가 그립니다.
    return sprite('window', 28, 26, function (g) {
      // 창틀 네 변
      rect(g, -12, -22, 24, 2, '#a0784f');
      rect(g, -12, -4, 24, 2, '#a0784f');
      rect(g, -12, -22, 2, 20, '#a0784f');
      rect(g, 10, -22, 2, 20, '#a0784f');
      rect(g, -12, -22, 24, 1, '#c39a6a');
      rect(g, -12, -3, 24, 1, '#8a6444');
      rect(g, -10, -20, 20, 1, 'rgba(255,255,255,.20)');
      // 창틀 살대
      rect(g, -1, -20, 2, 16, '#a0784f');
      rect(g, -10, -12, 20, 2, '#a0784f');
      // 커튼
      rect(g, -13, -23, 4, 22, '#e8b9a0');
      rect(g, 9, -23, 4, 22, '#e8b9a0');
      rect(g, -13, -23, 28, 2, '#8a5f3f');
      rect(g, -13, -2, 4, 2, 'rgba(200,150,120,.6)');
      rect(g, 9, -2, 4, 2, 'rgba(200,150,120,.6)');
    });
  }

  // 창문 유리 영역을 월드 좌표로 돌려줍니다 (시간대별 하늘·햇살은 game.js가 그립니다)
  const WINDOW_GLASS = { dx: -10, dy: -20, w: 20, h: 16 };
  function windowGeom(o) {
    return {
      x: o.x * TILE + WINDOW_GLASS.dx,
      y: o.y * TILE + WINDOW_GLASS.dy,
      w: WINDOW_GLASS.w,
      h: WINDOW_GLASS.h
    };
  }

  function exitMat() {
    return sprite('exitmat', 34, 16, function (g) {
      rect(g, -15, -9, 30, 9, '#b98a5c');
      rect(g, -15, -9, 30, 2, '#d9ab7a');
      rect(g, -13, -7, 26, 5, '#c99a6b');
      for (let i = 0; i < 6; i++) rect(g, -12 + i * 4, -6, 2, 3, i % 2 ? '#b98a5c' : '#d9ab7a');
      // 나가기 화살표
      rect(g, -1, -6, 2, 3, '#fff6e6');
      rect(g, -3, -5, 6, 1, '#fff6e6');
    });
  }

  function floorLamp() {
    return sprite('lamp_floor', 18, 42, function (g) {
      shadow(g, 5, 2, 0.16);
      rect(g, -5, -3, 10, 3, '#8a5f3f');
      rect(g, -1, -30, 2, 28, '#a3744d');
      poly(g, [[-8, -30], [8, -30], [5, -40], [-5, -40]], '#f2d9a8');
      rect(g, -8, -30, 16, 2, '#e0c187');
      rect(g, -5, -40, 10, 2, '#e0c187');
      rect(g, -5, -38, 10, 7, '#ffeec2');
    });
  }

  /* --- 잡화점 상인 --- */
  /* --- 잡화점 진열 상자 --- */
  function crate() {
    return sprite('crate', 30, 28, function (g) {
      shadow(g, 11, 2.6, 0.2);
      rect(g, -13, -18, 26, 18, '#c99a6b');
      rect(g, -13, -18, 26, 2, '#e0b585');
      rect(g, -13, -18, 2, 18, '#a3744d');
      rect(g, 11, -18, 2, 18, '#a3744d');
      for (let i = 0; i < 3; i++) rect(g, -12, -16 + i * 5, 24, 1, 'rgba(120,84,50,.30)');
      rect(g, -13, -8, 26, 1, '#8a5f3f');
      // 담긴 물건
      ellipse(g, -6, -20, 4, 3, '#e05a56');
      ellipse(g, 1, -21, 4.4, 3.2, '#e08a3a');
      ellipse(g, 7, -20, 3.6, 2.8, '#5f9e5a');
      rect(g, -6, -23, 1, 1, '#7f4a3a');
      rect(g, 1, -24, 1, 1, '#a8613f');
    });
  }

  /* --- 마을 채집물 (자라난 모습 / 캔 자리) --- */
  // ✨ 발광 버섯 — 비밀 동굴 바닥에서 푸른·청록빛으로 은은히 빛나는 버섯 (2026-12-19)
  // stage 0(자라기 전)은 작고 어두운 청록빛, stage 1(다 자란)은 하늘빛 갓과 반짝이는 빛가루.
  function drawGlowMushroom(g, ripe) {
    if (!ripe) {
      ellipse(g, 0, -2, 6, 2.2, '#18232c');
      rect(g, -1, -6, 2, 4, '#7fb9c2');
      ellipse(g, 0, -7, 4.2, 2.6, '#247c8c');
      ellipse(g, -1, -7.4, 2.4, 1.4, '#3fa9ba');
      rect(g, -4, -3, 1, 1, 'rgba(120,230,245,.35)');
      return;
    }
    // 바닥에 번지는 푸른빛 웅덩이
    ellipse(g, 0, -1, 12.5, 4.4, 'rgba(70,200,225,.16)');
    ellipse(g, 0, -1, 7.4, 2.6, 'rgba(120,238,250,.22)');
    // 줄기 — 달빛처럼 옅은 청록
    rect(g, -2, -10, 4, 9, '#d8fbf7');
    rect(g, -2, -10, 1, 9, '#a6e9ec');
    rect(g, 1, -8, 1, 5, '#8ad7de');
    // 큰 갓 — 청록·하늘빛으로 빛나는 갓
    ellipse(g, 0, -12, 8.6, 5.4, '#2aa9bd');
    ellipse(g, 0, -13, 6.8, 3.6, '#59dcec');
    ellipse(g, -2, -14, 4.6, 2.2, '#8cf0fb');
    ellipse(g, 1.4, -11.6, 3.6, 1.6, '#39bfd2');
    // 갓의 빛나는 점
    rect(g, -5, -13, 1, 1, '#e8ffff');
    rect(g, -1, -15, 2, 1, '#e8ffff');
    rect(g, 3, -14, 1, 1, '#e8ffff');
    rect(g, 5, -11, 1, 1, '#c4fbff');
    rect(g, -6, -10, 1, 1, '#b9f8ff');
    // 작은 버섯 하나 — 옆에서 나란히
    rect(g, 6, -5, 2, 4, '#c2f0ef');
    ellipse(g, 6.6, -6, 3, 2.2, '#3fc5d6');
    ellipse(g, 6.2, -6.6, 1.8, 1.2, '#7be6f2');
    rect(g, 6, -7, 1, 1, '#e8ffff');
    // 떠오르는 작은 빛가루
    rect(g, -8, -17, 1, 1, 'rgba(190,252,255,.9)');
    rect(g, 2, -20, 1, 1, 'rgba(160,245,255,.7)');
    rect(g, 8, -13, 1, 1, 'rgba(150,240,250,.8)');
  }

  // 🪵 남쪽 해변 유목 — 모래 위에 굴러온 나무 토막 (2026-12-20). stage 0(떠내려오는 중): 작은 조각만
  function drawDriftwoodGather(g, ripe) {
    if (!ripe) {
      ellipse(g, 0, -2, 8, 2.6, '#cdb88f');
      rect(g, -4, -4, 6, 2, '#b7976c');
      rect(g, -4, -4, 6, 1, '#d8bc94');
      return;
    }
    ellipse(g, 0, -2, 11, 3, 'rgba(90,70,40,.16)');
    // 굵은 몸통
    ellipse(g, -1, -6, 10, 4.2, '#b08d62');
    ellipse(g, -1, -7, 9, 3.2, '#d2b58a');
    ellipse(g, -1, -8, 7.6, 1.6, '#e6cfa8');
    // 껍질 결
    rect(g, -8, -7, 4, 1, 'rgba(130,96,62,.42)');
    rect(g, -1, -5, 5, 1, 'rgba(130,96,62,.36)');
    rect(g, 3, -8, 3, 1, 'rgba(130,96,62,.30)');
    // 잘린 가지·옹이
    rect(g, 4, -11, 5, 2, '#c0a074');
    rect(g, 7, -12, 3, 2, '#d8bc94');
    rect(g, -11, -6, 3, 3, '#9d7c54');
    ellipse(g, -11, -6, 1.6, 1.6, '#cdb088');
    // 살아 있는 이파리 한 장
    ellipse(g, 9, -11, 2.4, 1.6, '#7fa85c');
    rect(g, 4, -9, 1, 2, 'rgba(255,255,255,.34)');
  }

  // ☀️ 숨겨진 낙원 한정 식물 — 🌼 햇살꽃 (햇살을 머금은 노란 꽃) · 💧 이슬 열매 (맑은 하늘빛 열매)
  function drawSunBloomGather(g, ripe) {
    if (!ripe) {
      // 작은 새싹과 닫힌 꽃봉오리
      ellipse(g, 0, -2, 6.5, 2.2, '#7fae5c');
      rect(g, 0, -8, 1, 6, '#4b9e46');
      rect(g, -3, -6, 3, 1, '#6fcf7a');
      rect(g, 1, -5, 3, 1, '#6fcf7a');
      ellipse(g, 0, -10, 2.6, 2.8, '#e8c95a');
      rect(g, -1, -11, 2, 1, '#fff0a8');
      return;
    }
    ellipse(g, 0, -2, 6.5, 2.2, '#7fae5c');
    // 줄기와 잎
    rect(g, 0, -12, 1, 10, '#4b9e46');
    rect(g, -4, -6, 4, 2, '#6fcf7a');
    rect(g, -5, -5, 2, 1, '#8ede8a');
    rect(g, 1, -8, 4, 2, '#7ad484');
    rect(g, 4, -7, 2, 1, '#a6e68e');
    // 동그랗게 핀 햇살꽃 — 노란 꽃잎과 따뜨거운 꽃술
    ellipse(g, 0, -15, 7.6, 5.4, '#ffe37a');
    ellipse(g, 0, -15.5, 6.4, 4.2, '#fff2ad');
    ellipse(g, -4, -16, 3.4, 3.4, '#ffd95e');
    ellipse(g, 4, -16, 3.4, 3.4, '#ffd95e');
    ellipse(g, 0, -13.5, 3.4, 2.8, '#ffd95e');
    ellipse(g, 0, -15.5, 2.2, 2.0, '#f2a63c');
    rect(g, -1, -16.5, 2, 1, '#ffe37a');
    // 꽃잎 반짝임 · 꽃가루
    rect(g, -6, -18, 1, 1, '#ffffff');
    rect(g, 5, -19, 1, 1, '#fff6c4');
    rect(g, 0, -22, 1, 2, '#ffffff');
    rect(g, -1, -21, 3, 1, '#fff6c4');
    rect(g, 7, -13, 1, 1, '#ffe37a');
    rect(g, -8, -14, 1, 1, '#ffe37a');
  }

  function drawDewBerryGather(g, ripe) {
    if (!ripe) {
      ellipse(g, 0, -2, 6.5, 2.2, '#5f8f7a');
      rect(g, 0, -7, 1, 5, '#4b9e46');
      rect(g, -3, -5, 3, 1, '#6fcf7a');
      rect(g, 1, -4, 3, 1, '#6fcf7a');
      ellipse(g, 0, -8.5, 2.2, 2.0, '#8fc7a8');
      rect(g, -1, -9, 1, 1, '#c4ecd4');
      return;
    }
    ellipse(g, 0, -2, 6.5, 2.2, '#5f8f7a');
    // 잎사귀와 줄기
    rect(g, 0, -13, 1, 11, '#3f8f5a');
    ellipse(g, -4.4, -7, 4.2, 2.2, '#4bb064');
    ellipse(g, 4.4, -7, 4.2, 2.2, '#62c474');
    ellipse(g, -4.6, -7.4, 2.4, 1.0, '#8ede8a');
    // 맑은 하늘빛 열매 세 알 — 이슬방울처럼 반짝
    ellipse(g, -2.6, -14.5, 3.4, 3.6, '#6fc6ea');
    ellipse(g, -2.6, -14.8, 2.6, 2.8, '#a9e2f8');
    ellipse(g, 2.8, -15.5, 3.6, 3.8, '#58b6e0');
    ellipse(g, 2.8, -15.8, 2.8, 3.0, '#9edcf5');
    ellipse(g, 0.4, -9.8, 3.0, 3.0, '#7bcfee');
    ellipse(g, 0.4, -10.1, 2.2, 2.2, '#b7e9fb');
    // 이슬 반짝임
    rect(g, -3, -16, 1, 2, '#ffffff');
    rect(g, 2, -17, 1, 2, '#ffffff');
    rect(g, -1, -11, 1, 1, '#ffffff');
    rect(g, 5, -13, 1, 1, '#d6f4ff');
    rect(g, -6, -12, 1, 1, '#d6f4ff');
    rect(g, 1, -21, 1, 1, '#ffffff');
    rect(g, 2, -20, 1, 1, '#c9f0ff');
  }

  // 🍎 2026-12-29(?v=20261229e): 희주의 집 왼쪽 빨간 사과나무(g1) — 옆 나무·귤나무와 견줘 혼자 쪼끄맸어서
  //    큰 과일나무(big · 1.28배)와 같은 몸통·잎 덩어리로 키우고, 채집용 사과 4개만 맺습니다
  //    (다 익으면 빨간 사과, 다시 자라는 동안은 연두 풋열매 — 큰 과일나무와 같은 2단계)
  const BIG_GATHER_SPOTS = [[-8, -24], [1.5, -30], [8, -18.5], [-1.5, -19]];
  function bigGatherTree(item, ripe) {
    const s = 1.28;
    const pal = FRUIT_PAL[item] || FRUIT_PAL.apple;
    return sprite('gather:' + item + ':' + ripe + ':big', 40 * s + 10, 46 * s + 10, function (g) {
      g.scale(s, s);
      treeShape(g);
      BIG_GATHER_SPOTS.forEach(function (p, i) {
        const x = p[0], y = p[1];
        if (!ripe) {
          ellipse(g, x, y, 2.2, 2.0, UNRIPE_PAL[2]);
          ellipse(g, x, y - 0.2, 1.8, 1.6, UNRIPE_PAL[0]);
          set(g, x - 1, y - 1, UNRIPE_PAL[1]);
          set(g, x, y - 2, UNRIPE_PAL[1]);
        } else {
          if (i % 2 === 0) rect(g, x, y - 4, 1, 2, '#6b4630');
          ellipse(g, x, y, 3, 2.9, pal[0]);
          ellipse(g, x - 0.8, y - 1, 1.7, 1.4, pal[1]);
          set(g, x + 1.4, y + 1.2, pal[2]);
        }
      });
    });
  }

  function gatherPlant(item, stage, size) {
    const ripe = stage ? 1 : 0;
    if (size === 'big' && (item === 'apple' || item === 'peach')) return bigGatherTree(item, ripe);
    return sprite('gather:' + item + ':' + ripe, 26, 30, function (g) {
      shadow(g, 7, 2, 0.16);
      if (item === 'sun_bloom') { drawSunBloomGather(g, ripe); return; }
      if (item === 'dew_berry') { drawDewBerryGather(g, ripe); return; }
      if (BEACH_GATHER.indexOf(item) !== -1) { drawBeachGather(g, item, ripe); return; }
      if (item === 'glow_mushroom') { drawGlowMushroom(g, ripe); return; }
      if (item === 'driftwood') { drawDriftwoodGather(g, ripe); return; }
      if (!ripe) {
        ellipse(g, 0, -2, 6, 2.2, '#9a7152');
        ellipse(g, 0, -2, 4.4, 1.4, '#ab8261');
        rect(g, -3, -6, 1, 4, '#6aab5e');
        rect(g, 2, -7, 1, 5, '#7fbf6f');
        return;
      }
      if (item === 'apple' || item === 'peach') {
        const fruit = item === 'apple' ? '#e05a56' : '#f2a8c4';
        const shine = item === 'apple' ? '#ff9a90' : '#ffd6e6';
        rect(g, -2, -9, 4, 9, '#8a5f3f');
        rect(g, -2, -9, 1, 9, '#6f4a32');
        ellipse(g, 0, -13, 9.4, 6.4, C.leaf);
        ellipse(g, -4, -15, 5.4, 4, C.leafLight);
        ellipse(g, 4, -12, 4.6, 3.6, C.leafDark);
        ellipse(g, -4, -8, 2.6, 2.6, fruit);
        ellipse(g, 3, -10, 2.4, 2.4, fruit);
        ellipse(g, 1, -6, 2.2, 2.2, fruit);
        rect(g, -5, -9, 1, 1, shine);
        rect(g, 2, -11, 1, 1, shine);
        rect(g, -4, -11, 1, 1, '#6f4a32');
      } else if (item === 'carrot') {
        ellipse(g, 0, -2, 7, 2.4, '#8a5f3f');
        [-4, -1, 5].forEach(function (x, i) {
          line(g, x, -2, x - 3 + i * 2, -11, i === 1 ? '#6cbb6e' : '#5f9e5a');
          line(g, x + 1, -2, x + 1, -9, '#4f8c56');
        });
        poly(g, [[-3, -3], [3, -3], [1, 3], [0, 4], [-1, 3]], '#e08a3a');
        rect(g, -2, -2, 1, 3, '#f2a860');
      } else if (item === 'cabbage') {
        ellipse(g, 0, -2, 7, 2.4, '#8a5f3f');
        ellipse(g, 0, -7, 8, 6.4, '#b9d47c');
        ellipse(g, -2, -9, 5.6, 4.4, '#d2e59c');
        ellipse(g, 3, -6, 4.4, 3.4, '#a3c469');
        ellipse(g, 0, -7, 3, 2.4, '#e6f2bc');
        rect(g, -5, -8, 1, 4, 'rgba(120,160,80,.45)');
        rect(g, 4, -6, 1, 3, 'rgba(120,160,80,.45)');
      } else if (item === 'herb') {
        ellipse(g, 0, -2, 6, 2.2, '#8a5f3f');
        ellipse(g, -2, -7, 5.4, 5, '#5f9e5a');
        ellipse(g, 3, -9, 4.4, 6, '#6cbb6e');
        ellipse(g, -5, -10, 3.4, 4, '#4f8c56');
        rect(g, -1, -15, 1, 4, '#4f8c56');
        rect(g, 2, -16, 1, 5, '#3f7a44');
        set(g, -3, -12, '#c8e6a8'); set(g, 4, -13, '#c8e6a8'); set(g, -5, -9, '#f0d8a0');
      } else if (item === 'stalagmite') {
        // 🪨 석순 — 동굴 바닥에서 뾰족하게 자란 돌기둥 (단계 0: 막 깨진 자리·작은 돌기)
        if (!ripe) {
          ellipse(g, 0, -2, 7, 2.4, '#2a2935');
          poly(g, [[-5, -2], [5, -2], [2, -7], [-1, -7]], '#4c4a5e');
          rect(g, -2, -5, 1, 3, 'rgba(170,190,215,.40)');
          rect(g, -7, -2, 3, 2, '#454358');
          return;
        }
        ellipse(g, 0, -2, 9, 2.8, '#24232e');
        // 양옆 작은 봉우리
        poly(g, [[-11, -2], [-8, -10], [-4, -2]], '#4a4860');
        poly(g, [[5, -2], [8, -8], [11, -2]], '#4a4860');
        // 가운데 가장 큰 봉우리 — 위로 뾰족하게
        poly(g, [[-8, -2], [-4, -13], [0, -25], [4, -13], [8, -2]], '#5e5c74');
        poly(g, [[-8, -2], [-4, -13], [0, -25], [-1, -13], [-4, -2]], '#7c7a98');
        // 반듯한 결 · 물기 광택 · 물방울 결정
        rect(g, -1, -22, 1, 11, 'rgba(200,220,244,.55)');
        rect(g, 1, -13, 1, 8, 'rgba(26,26,40,.45)');
        rect(g, -7, -8, 1, 4, 'rgba(170,190,220,.40)');
        rect(g, 7, -8, 1, 3, 'rgba(170,190,220,.35)');
        rect(g, -5, -8, 1, 1, 'rgba(150,225,245,.85)');
        rect(g, 2, -17, 1, 1, 'rgba(150,225,245,.75)');
      } else {
        // 야생 버섯
        ellipse(g, 0, -2, 7, 2.2, '#7a5138');
        rect(g, -1, -9, 3, 8, '#f2e6d2');
        ellipse(g, 0, -11, 6.4, 4.4, '#e4715a');
        ellipse(g, 0, -12, 4.4, 2.6, '#f09080');
        rect(g, -4, -12, 1, 1, '#fff6ea');
        rect(g, 2, -13, 1, 1, '#fff6ea');
        rect(g, 4, -10, 1, 1, '#fff6ea');
        // 작은 버섯
        rect(g, 5, -5, 2, 4, '#f2e6d2');
        ellipse(g, 6, -6, 3, 2.2, '#d1904a');
      }
    });
  }

  /* --- 연못 낚시터 (나무 말뚝 + 양동이) --- */
  function fishingSpot() {
    return sprite('fishspot', 34, 28, function (g) {
      shadow(g, 11, 2.6, 0.18);
      // 나무 말뚝
      rect(g, -12, -12, 4, 12, '#a3744d');
      rect(g, -12, -12, 1, 12, '#8a5f3f');
      rect(g, -14, -14, 8, 2, '#c99a6b');
      // 낚시대 (기대어 둔 채)
      line(g, -10, -12, 6, -24, '#c9a469');
      line(g, -9, -13, 5, -23, '#a8825a');
      line(g, 6, -24, 12, -20, 'rgba(250,250,240,.85)');
      rect(g, 12, -21, 1, 3, 'rgba(250,250,240,.85)');
      // 양동이
      poly(g, [[1, -9], [11, -9], [9, -1], [3, -1]], '#a9b3bd');
      rect(g, 1, -10, 10, 2, '#c2ccd6');
      rect(g, 4, -6, 4, 1, 'rgba(255,255,255,.55)');
      // 물고기 꼬리
      poly(g, [[5, -9], [8, -12], [8, -6]], '#8fb8d8');
    });
  }

  /* --- 내 집에 놓는 가구 (rot 0~3) --- */
  // rot 은 가구가 바라보는 쪽입니다. 0 = 뒤쪽(위)에 머리판·등받이, 1 = 오른쪽, 2 = 앞쪽(아래), 3 = 왼쪽.
  // 2×1칸 가구를 rot 1·3으로 돌리면 1×2칸으로 서고, 2×2 침대는 어느 방향이든 2×2칸 그대로입니다.
  // 캔버스를 돌리면 픽셀이 뭉개지고 2.5D 시점이 어긋나서, 방향마다 도트를 직접 찍습니다.

  // 도톰한 흰 베개 — 둥근 모서리와 아래 그늘로 폭신하게
  function bedPillow(g, x, y, w, h) {
    rect(g, x, y + 1, w, h - 1, '#fffef9');
    rect(g, x + 1, y, w - 2, h, '#fffef9');
    rect(g, x, y + h - 1, w, 1, '#ddcdb2');       // 아래 그늘
    rect(g, x + w - 1, y + 2, 1, h - 3, '#efe2cf');
    rect(g, x + 1, y, w - 2, 1, '#ffffff');       // 위 하이라이트
    rect(g, x + 1, y + h - 2, w - 2, 1, '#f5ecdc');
  }

  // 하늘색 이불 — 위쪽에 접힌 흰 깃, 한 귀퉁이를 접어 올린 자국, 양옆으로 살짝 흘러내림
  function bedBlanket(g, x, y, w, h) {
    rect(g, x - 1, y + 2, 1, h - 3, '#7ba6c9');           // 왼쪽으로 흘러내린 이불
    rect(g, x + w, y + 2, 1, h - 3, '#6f9bc0');           // 오른쪽으로 흘러내린 이불
    rect(g, x, y, w, h, '#93bcd8');
    rect(g, x, y, w, 1, '#b0d1e8');                       // 이불 윗선
    rect(g, x, y + 1, 1, h - 1, '#a2c8e2');               // 왼쪽 밝은 결
    rect(g, x + w - 1, y, 1, h, '#7ba6c9');               // 오른쪽 그늘
    rect(g, x, y + h - 2, w, 2, '#d7e8f4');               // 발치 접힘
    rect(g, x, y + h - 3, w, 1, '#b9d6ea');
    // 잔잔한 이불 결 (격자 아님)
    for (let i = 5; i < h - 4; i += 6) rect(g, x + 2, y + i, w - 4, 1, 'rgba(255,255,255,.16)');
    rect(g, x + 3, y + 3, 2, 1, 'rgba(255,255,255,.45)');
    rect(g, x + w - 6, y + h - 5, 3, 1, 'rgba(255,255,255,.30)');
    rect(g, x + 2, y + h - 6, 1, 2, 'rgba(120,160,190,.30)');
    // 이불 한 귀퉁이를 접어 올린 자리 — 침대임이 한눈에 보입니다
    poly(g, [[x + 3, y + 2], [x + 9, y + 2], [x + 3, y + 7]], '#e4f1fa');
    poly(g, [[x + 3, y + 2], [x + 9, y + 2], [x + 9, y + 3]], '#c3dcee');
    rect(g, x + 3, y + 8, 6, 1, 'rgba(110,150,180,.28)');
  }

  // 도톰한 흰 베개 (세로로 선 침대용) — 머리판 쪽(오른쪽)에 그늘, 바깥쪽(왼쪽)에 하이라이트
  function bedPillowV(g, x, y, w, h) {
    rect(g, x, y + 1, w, h - 2, '#fffef9');
    rect(g, x + 1, y, w - 1, h, '#fffef9');
    rect(g, x + w - 1, y + 1, 1, h - 2, '#ddcdb2');    // 머리판 쪽 그늘
    rect(g, x, y + 1, 1, h - 2, '#ffffff');            // 바깥쪽 하이라이트
    rect(g, x + 1, y, w - 2, 1, '#ffffff');
    rect(g, x + 1, y + h - 1, w - 2, 1, '#f5ecdc');
  }

  // 하늘색 이불 (세로로 선 침대용) — 왼쪽(발치) 접힘, 위·아래로 살짝 흘러내림
  function bedBlanketV(g, x, y, w, h) {
    rect(g, x + 3, y - 1, w - 4, 1, '#7ba6c9');        // 위로 흘러내린 이불
    rect(g, x + 3, y + h, w - 4, 1, '#6f9bc0');        // 아래로 흘러내린 이불
    rect(g, x, y, w, h, '#93bcd8');
    rect(g, x, y, w, 1, '#b0d1e8');                    // 이불 윗선
    rect(g, x, y + 1, 1, h - 1, '#a2c8e2');            // 왼쪽 밝은 결
    rect(g, x + w - 1, y, 1, h, '#7ba6c9');            // 오른쪽 그늘
    rect(g, x, y, 2, h, '#d7e8f4');                    // 발치 접힘
    rect(g, x + 2, y, 1, h, '#b9d6ea');
    // 잔잔한 이불 결 (격자 아님)
    for (let i = 5; i < w - 4; i += 6) rect(g, x + i, y + 2, 1, h - 4, 'rgba(255,255,255,.16)');
    rect(g, x + 4, y + 3, 1, 2, 'rgba(255,255,255,.45)');
    rect(g, x + w - 5, y + h - 6, 1, 3, 'rgba(255,255,255,.30)');
    // 이불 한 귀퉁이를 접어 올린 자리 (위·발치 쪽 모서리)
    poly(g, [[x + 3, y + 2], [x + 3, y + 9], [x + 9, y + 2]], '#e4f1fa');
    poly(g, [[x + 3, y + 2], [x + 9, y + 2], [x + 8, y + 2]], '#c3dcee');
    rect(g, x + 10, y + 2, 1, 6, 'rgba(110,150,180,.28)');
  }

  // 2×2 더블 침대 — 어느 방향으로 돌려도 32×32칸을 넉넉히 채우는 두 사람용 침대.
  function furnBed(rot) {
    // 머리판이 오른쪽(rot 1) / 왼쪽(rot 3) — 베개 두 개가 세로로 나란히
    if (rot === 1 || rot === 3) {
      return sprite('furn:bed:' + rot, 38, 40, function (g) {
        shadow(g, 15, 3.2, 0.22);
        if (rot === 3) g.scale(-1, 1);   // rot 3은 rot 1을 좌우로 뒤집은 모습 (머리판 왼쪽, 발은 아래)
        // 발치 다리 (왼쪽, 침대 틀 아래)
        rect(g, -15, -4, 3, 3, '#7a5138');
        // 침대 틀
        rect(g, -16, -32, 32, 31, '#c99a6b');
        rect(g, -16, -32, 32, 2, '#d8af83');
        rect(g, -16, -32, 2, 31, '#a3744d');
        rect(g, 14, -32, 2, 31, '#8a5f3f');
        // 매트리스 (크림색 시트)
        rect(g, -13, -30, 25, 27, '#f8eedb');
        // 이불 (발치인 왼쪽 절반) + 접힌 흰 깃
        bedBlanketV(g, -14, -30, 14, 28);
        rect(g, 0, -30, 2, 28, '#eef7fd');
        rect(g, 2, -30, 1, 28, '#cfe4f2');
        // 발치 판 (왼쪽) — 침대 폭보다 조금 길게
        rect(g, -16, -33, 2, 33, '#a3744d');
        rect(g, -16, -33, 2, 1, '#d8af83');
        rect(g, -16, -1, 2, 1, '#6f4a32');
        // 베개 두 개 (머리판 앞에 세로로 나란히)
        bedPillowV(g, 4, -29, 8, 11);
        bedPillowV(g, 4, -16, 8, 11);
        // 도톰한 나무 머리판 + 기둥 (오른쪽) — 침대 폭보다 조금 길게
        rect(g, 12, -34, 5, 36, '#8a5f3f');
        rect(g, 12, -34, 1, 36, '#b08356');
        rect(g, 16, -34, 1, 36, '#6f4a32');
        rect(g, 12, -34, 5, 2, '#b08356');
        rect(g, 12, 0, 5, 2, '#6f4a32');
      });
    }
    // 머리판이 앞쪽 아래(rot 2) — 이불은 먼 쪽, 베개 두 개는 머리판 바로 위
    if (rot === 2) {
      return sprite('furn:bed:2', 38, 40, function (g) {
        shadow(g, 15, 3.2, 0.22);
        // 침대 틀
        rect(g, -16, -32, 32, 30, '#c99a6b');
        rect(g, -16, -32, 32, 2, '#d8af83');
        rect(g, -16, -32, 2, 30, '#a3744d');
        rect(g, 14, -32, 2, 30, '#8a5f3f');
        // 매트리스
        rect(g, -13, -30, 26, 25, '#f8eedb');
        // 이불 (먼 쪽 위) + 발치 접힘
        bedBlanket(g, -13, -31, 26, 13);
        // 접힌 흰 깃 (이불과 베개 사이)
        rect(g, -13, -18, 26, 2, '#eef7fd');
        rect(g, -13, -16, 26, 1, '#cfe4f2');
        // 베개 두 개 (머리판 바로 위)
        bedPillow(g, -11, -15, 10, 7);
        bedPillow(g, 1, -15, 10, 7);
        // 도톰한 머리판 + 기둥 (앞쪽 아래)
        rect(g, -17, -8, 34, 7, '#8a5f3f');
        rect(g, -17, -8, 34, 2, '#b08356');
        rect(g, -17, -2, 34, 1, '#6f4a32');
        rect(g, -17, -8, 2, 7, '#6f4a32');
        rect(g, 15, -8, 2, 7, '#6f4a32');
      });
    }
    // 기본 — 머리판이 뒤쪽 위(rot 0)
    return sprite('furn:bed:0', 38, 40, function (g) {
      shadow(g, 15, 3.2, 0.22);
      // 발치 다리 (앞쪽 아래)
      rect(g, -14, -3, 4, 3, '#7a5138');
      rect(g, 10, -3, 4, 3, '#7a5138');
      // 침대 틀
      rect(g, -16, -32, 32, 31, '#c99a6b');
      rect(g, -16, -32, 32, 2, '#d8af83');
      rect(g, -16, -32, 2, 31, '#a3744d');
      rect(g, 14, -32, 2, 31, '#8a5f3f');
      // 매트리스
      rect(g, -13, -30, 26, 26, '#f8eedb');
      // 도톰한 나무 머리판 + 기둥 (뒤쪽 위)
      rect(g, -17, -36, 34, 7, '#8a5f3f');
      rect(g, -17, -36, 34, 2, '#b08356');
      rect(g, -17, -31, 34, 1, '#6f4a32');
      rect(g, -17, -36, 2, 9, '#6f4a32');
      rect(g, 15, -36, 2, 9, '#6f4a32');
      // 베개 두 개 (머리판 바로 아래)
      bedPillow(g, -11, -29, 10, 8);
      bedPillow(g, 1, -29, 10, 8);
      // 접힌 흰 깃 + 이불
      rect(g, -13, -20, 26, 2, '#eef7fd');
      rect(g, -13, -18, 26, 1, '#cfe4f2');
      bedBlanket(g, -13, -18, 26, 16);
      // 발치 판
      rect(g, -16, -4, 32, 2, '#a3744d');
      rect(g, -16, -4, 32, 1, '#d8af83');
    });
  }

  function furnSofa(rot) {
    // 세로 소파 (등받이가 오른쪽 / 왼쪽, 1×2칸)
    if (rot === 1 || rot === 3) {
      return sprite('furn:sofa:' + rot, 28, 38, function (g) {
        shadow(g, 6.4, 2.6, 0.22);
        if (rot === 3) g.scale(-1, 1);   // rot 3은 rot 1을 좌우로 뒤집은 모습 (등받이 왼쪽, 발은 아래)
        // 등판 (오른쪽)
        rect(g, 5, -33, 4, 29, '#c9857a');
        rect(g, 5, -33, 1, 29, '#e0a294');
        rect(g, 8, -33, 1, 29, '#a86a5f');
        // 팔걸이 (위·아래 끝, 앞쪽으로 둥글게)
        rect(g, -7, -33, 12, 6, '#b97468');
        rect(g, -7, -33, 12, 2, '#d18f84');
        ellipse(g, -7, -30, 2, 3, '#b97468');
        rect(g, -7, -7, 12, 6, '#b97468');
        rect(g, -7, -7, 12, 2, '#d18f84');
        ellipse(g, -7, -4, 2, 3, '#b97468');
        // 좌방석 (두 칸)
        rect(g, -6, -28, 10, 22, '#e0a69a');
        rect(g, -6, -28, 2, 22, '#f2cfc2');
        rect(g, -6, -17, 10, 1, 'rgba(180,110,100,.30)');
        rect(g, -5, -26, 8, 8, '#f2cfc2');
        rect(g, -5, -16, 8, 7, '#e8b3a6');
        // 다리
        rect(g, -6, -2, 3, 2, '#8a5f3f');
        rect(g, 2, -2, 3, 2, '#8a5f3f');
      });
    }
    // 등받이가 앞쪽(아래)으로 온 소파 — 기본 소파를 180도 돌린 모습
    if (rot === 2) {
      return sprite('furn:sofa:2', 36, 30, function (g) {
        shadow(g, 14, 3, 0.22);
        // 등판 (앞쪽)
        rect(g, -15, -9, 30, 8, '#c9857a');
        rect(g, -15, -9, 30, 2, '#e0a294');
        rect(g, -15, -2, 30, 1, '#a86a5f');
        // 팔걸이
        rect(g, -16, -21, 5, 13, '#b97468');
        rect(g, -16, -21, 5, 2, '#d18f84');
        rect(g, 11, -21, 5, 13, '#b97468');
        rect(g, 11, -21, 5, 2, '#d18f84');
        // 좌방석
        rect(g, -11, -20, 22, 11, '#e0a69a');
        rect(g, -11, -20, 22, 2, '#f2cfc2');
        rect(g, -1, -19, 1, 9, 'rgba(180,110,100,.30)');
        // 다리
        rect(g, -14, -1, 3, 2, '#8a5f3f');
        rect(g, 11, -1, 3, 2, '#8a5f3f');
        // 쿠션 (등판에 기대어)
        rect(g, -8, -18, 7, 7, '#f2cfc2');
        rect(g, -8, -18, 7, 1, '#fff0ec');
        set(g, -7, -15, '#c9857a'); set(g, -5, -14, '#c9857a');
      });
    }
    return sprite('furn:sofa:0', 36, 28, function (g) {
      shadow(g, 14, 3, 0.22);
      // 등판
      rect(g, -15, -22, 30, 9, '#c9857a');
      rect(g, -15, -22, 30, 2, '#e0a294');
      // 팔걸이
      rect(g, -16, -16, 5, 13, '#b97468');
      rect(g, 11, -16, 5, 13, '#b97468');
      // 좌방석
      rect(g, -11, -14, 22, 10, '#e0a69a');
      rect(g, -11, -14, 22, 2, '#f2cfc2');
      rect(g, -1, -13, 1, 8, 'rgba(180,110,100,.30)');
      // 다리
      rect(g, -14, -4, 3, 3, '#8a5f3f');
      rect(g, 11, -4, 3, 3, '#8a5f3f');
      // 쿠션
      rect(g, -8, -21, 6, 6, '#f2cfc2');
      rect(g, -8, -21, 6, 1, '#fff0ec');
      set(g, -6, -19, '#c9857a'); set(g, -4, -18, '#c9857a');
    });
  }

  function furnTable(rot) {
    // 세로 테이블 (1×2칸) — 다리로 떠 있는 상판이 보이도록
    if (rot === 1 || rot === 3) {
      return sprite('furn:table:' + rot, 24, 42, function (g) {
        shadow(g, 6.4, 2.8, 0.2);
        if (rot === 3) g.scale(-1, 1);   // rot 3은 rot 1을 좌우로 뒤집은 모습 (다리는 늘 아래)
        // 다리
        rect(g, -7, -10, 3, 10, '#a3744d');
        rect(g, 4, -10, 3, 10, '#a3744d');
        rect(g, -7, -10, 1, 10, '#8a5f3f');
        rect(g, 6, -10, 1, 10, '#8a5f3f');
        // 상판 (윗면 + 앞쪽 단면)
        rect(g, -8, -34, 16, 26, '#e6c196');
        rect(g, -8, -34, 16, 2, '#f2d5af');
        rect(g, -8, -10, 16, 3, '#a3744d');
        rect(g, -8, -34, 1, 27, '#c99a6b');
        rect(g, 7, -34, 1, 27, '#c99a6b');
        rect(g, -6, -31, 12, 20, '#f0d3ab');
        // 나무 결
        for (let i = 0; i < 3; i++) rect(g, -4 + i * 4, -29, 1, 16, 'rgba(150,110,70,.22)');
        // 찻잔 (가까운 쪽)
        ellipse(g, 0, -15, 3.4, 1.5, '#fdf7ec');
        rect(g, -2, -20, 4, 4, '#fffdf6');
        rect(g, -2, -20, 4, 1, '#e8dcc8');
        rect(g, 2, -19, 1, 2, '#e8dcc8');
        rect(g, -1, -21, 2, 1, 'rgba(255,255,255,.85)');
        // 작은 화분 (먼 쪽)
        rect(g, -6, -30, 4, 3, '#c47a58');
        ellipse(g, -4, -32, 2.6, 2, '#5f9e5a');
      });
    }
    // 180도 돌린 테이블 — 찻잔과 화분 자리가 바뀝니다
    if (rot === 2) {
      return sprite('furn:table:2', 34, 26, function (g) {
        shadow(g, 13, 2.6, 0.18);
        rect(g, -15, -18, 30, 5, '#c99a6b');
        rect(g, -15, -4, 30, 1, '#8a5f3f');
        ellipse(g, 0, -16, 14, 2.6, '#dbb083');
        rect(g, -12, -13, 3, 11, '#a3744d');
        rect(g, 9, -13, 3, 11, '#a3744d');
        rect(g, -12, -13, 1, 11, '#8a5f3f');
        rect(g, 11, -13, 1, 11, '#8a5f3f');
        // 찻잔 (왼쪽)
        rect(g, -7, -22, 4, 4, '#fdf7ec');
        rect(g, -7, -22, 4, 1, '#e8dcc8');
        rect(g, -3, -21, 1, 2, '#e8dcc8');
        rect(g, -6, -23, 2, 1, 'rgba(255,255,255,.7)');
        // 작은 화분 (오른쪽)
        rect(g, 7, -21, 4, 3, '#c47a58');
        ellipse(g, 9, -23, 2.6, 2, '#5f9e5a');
      });
    }
    return sprite('furn:table:0', 34, 26, function (g) {
      shadow(g, 13, 2.6, 0.18);
      rect(g, -15, -18, 30, 5, '#c99a6b');
      rect(g, -15, -18, 30, 1, '#8a5f3f');
      ellipse(g, 0, -16, 14, 2.6, '#dbb083');
      rect(g, -12, -13, 3, 11, '#a3744d');
      rect(g, 9, -13, 3, 11, '#a3744d');
      rect(g, -12, -13, 1, 11, '#8a5f3f');
      rect(g, 11, -13, 1, 11, '#8a5f3f');
      // 찻잔
      rect(g, 3, -22, 4, 4, '#fdf7ec');
      rect(g, 3, -22, 4, 1, '#e8dcc8');
      rect(g, 7, -21, 1, 2, '#e8dcc8');
      rect(g, 4, -23, 2, 1, 'rgba(255,255,255,.7)');
      // 작은 화분
      rect(g, -11, -21, 4, 3, '#c47a58');
      ellipse(g, -9, -23, 2.6, 2, '#5f9e5a');
    });
  }

  // 화분 — 돌린 방향으로 잎과 꽃이 살짝 돌아갑니다 (1×1칸)
  const PLANT_LEAVES = [
    // rot 0 : 잎이 위로 퍼짐
    [[0, -20, 5.4, 4.6, '#5f9e5a'], [-4, -17, 3.6, 3.4, '#6cbb6e'], [4, -18, 3.4, 3.6, '#4f8c56'], [0, -25, 3.4, 3, '#7fbf6f'], [-3, -13, 1, 1], [3, -12, 1, 1]],
    // rot 1 : 오른쪽으로 기움
    [[3, -19, 5.4, 4.6, '#5f9e5a'], [1, -16, 3.4, 3.2, '#6cbb6e'], [6, -16, 3.4, 3.4, '#4f8c56'], [4, -24, 3.2, 2.8, '#7fbf6f'], [4, -12, 1, 1], [5, -10, 1, 1]],
    // rot 2 : 낮게 넓게 퍼짐
    [[0, -18, 6, 4.4, '#5f9e5a'], [-6, -15, 3.8, 3.2, '#6cbb6e'], [6, -15, 3.6, 3.2, '#4f8c56'], [0, -23, 3.6, 3, '#7fbf6f'], [-5, -11, 1, 1], [5, -11, 1, 1]],
    // rot 3 : 왼쪽으로 기움
    [[-3, -19, 5.4, 4.6, '#5f9e5a'], [-1, -16, 3.4, 3.2, '#6cbb6e'], [-6, -16, 3.4, 3.4, '#4f8c56'], [-4, -24, 3.2, 2.8, '#7fbf6f'], [-4, -12, 1, 1], [-5, -10, 1, 1]]
  ];

  function furnPlant(rot) {
    return sprite('furn:plant:' + rot, 24, 34, function (g) {
      const leaves = PLANT_LEAVES[rot] || PLANT_LEAVES[0];
      shadow(g, 6, 2, 0.2);
      // 줄기
      rect(g, -1, -18, 2, 9, '#4f8c56');
      // 곁줄기 끝의 작은 잎 (허공에 뜬 줄기가 되지 않게)
      rect(g, -4, -14, 1, 3, '#5f9e5a');
      ellipse(g, -5, -15, 1.8, 1.3, '#6cbb6e');
      rect(g, 3, -15, 1, 3, '#4f8c56');
      ellipse(g, 4, -16, 1.8, 1.3, '#5f9e5a');
      // 잎
      for (let i = 0; i < 4; i++) {
        const l = leaves[i];
        ellipse(g, l[0], l[1], l[2], l[3], l[4]);
      }
      // 잎 하이라이트
      set(g, leaves[0][0] - 2, leaves[0][1] - 1, '#c8e6a8');
      set(g, leaves[1][0] + 1, leaves[1][1] + 1, '#c8e6a8');
      // 작은 꽃 — 잎 끝에 붙여서
      const f1 = leaves[4], f2 = leaves[5];
      set(g, f1[0], f1[1], '#7fbf6f');
      set(g, f2[0], f2[1], '#7fbf6f');
      set(g, f1[0], f1[1] - 1, '#f2c94c');
      set(g, f2[0] + 1, f2[1], '#f2a8c4');
      // 화분
      poly(g, [[-6, -8], [6, -8], [4, 0], [-4, 0]], '#c47a58');
      rect(g, -7, -9, 14, 3, '#d98c66');
      rect(g, -6, -9, 12, 1, '#b96f4e');
      rect(g, -4, -10, 8, 1, '#7a5138');
    });
  }

  // 러그 (2×2칸) — 무늬와 술 방향이 90도씩 돌아갑니다
  function furnRug(rot) {
    return sprite('furn:rug:' + rot, 42, 42, function (g) {
      const cy = -17;   // 2×2 칸(32px) 안에 맞춰 아래로 2px 내림
      ellipse(g, 0, cy, 17, 15, '#c9857a');
      ellipse(g, 0, cy, 14, 12, '#e0a69a');
      ellipse(g, 0, cy, 9, 7.6, '#f2cfc2');
      // 무늬: 돌린 방향으로 뻗는 잎가지
      const dx = [0, 1, 0, -1][rot], dy = [1, 0, -1, 0][rot];
      const px = -dy, py = dx;
      line(g, Math.round(-dx * 7), Math.round(cy - dy * 6), Math.round(dx * 7), Math.round(cy + dy * 6), '#c9857a');
      for (let i = -1; i <= 1; i++) {
        const cx = dx * i * 3.6, cyy = cy + dy * i * 3.2;
        ellipse(g, cx + px * 2.8, cyy + py * 2.4, 2.8, 1.9, i === 0 ? '#e8b3a6' : '#d99a8c');
        ellipse(g, cx - px * 2.8, cyy - py * 2.4, 2.8, 1.9, i === 0 ? '#d99a8c' : '#e8b3a6');
      }
      // 테두리 점
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2;
        rect(g, Math.round(Math.cos(a) * 15), Math.round(cy + Math.sin(a) * 13), 2, 1, 'rgba(255,255,255,.45)');
      }
      // 술: 돌린 방향 가장자리에 빽빽하게 붙여서
      for (let i = 0; i < 8; i++) {
        const t = -14 + i * 4;
        if (rot === 0) rect(g, t, -3, 1, 3, '#b97468');
        else if (rot === 2) rect(g, t, -32, 1, 3, '#b97468');
        else if (rot === 1) rect(g, 16, cy + t, 3, 1, '#b97468');
        else rect(g, -19, cy + t, 3, 1, '#b97468');
      }
    });
  }

  /* --- 신규 가구 11종 (모두 4방향) --- */
  // 가구마다 rot 0(앞면이 아래·나를 봄) · rot 1(오른쪽) · rot 2(뒷면이 아래) · rot 3(왼쪽) 네 장을 직접 찍습니다.
  // 2×1 가구를 rot 1·3으로 돌리면 1×2칸으로 서므로, 세로로 긴 모습을 따로 그립니다.
  const WOOD = {
    hi: '#e8c9a0', light: '#d8af83', mid: '#c99a6b', dark: '#a3744d', deep: '#8a5f3f', line: '#6f4a32'
  };
  const WHITE = {
    hi: '#fffef9', body: '#f4f0e7', shade: '#e3ddd0', dark: '#c6beac', line: '#a89f8c'
  };
  const STEEL = {
    hi: '#eef4f7', body: '#cdd7dd', shade: '#aab8c0', dark: '#8b979e', line: '#6f7c83'
  };
  const INK = '#3f3a33';

  // 책장·선반에 꽂힌 책 — 씨앗값으로 색과 높이를 조금씩 다르게
  const BOOK_COLORS = ['#c9615a', '#4f7fae', '#5f9e5a', '#d8a14a', '#8a6aae', '#3f8f8a', '#c97a5a'];
  function bookRow(g, x, y, w, h, seed) {
    let cx = x;
    let i = 0;
    while (cx < x + w - 1) {
      const bw = 1 + Math.floor(hash2(seed + i, 7, 31) * 2);
      const bh = Math.max(3, Math.round(h - 1 - hash2(seed + i, 3, 17) * 2));
      const c = BOOK_COLORS[Math.floor(hash2(seed + i, 11, 23) * BOOK_COLORS.length)];
      rect(g, cx, y + h - bh, bw, bh, c);
      rect(g, cx, y + h - bh, bw, 1, shade(c, 0.25));
      rect(g, cx + bw - 1, y + h - bh, 1, bh, shade(c, -0.18));
      if (hash2(seed + i, 5, 41) > 0.6) rect(g, cx, y + h - bh + 2, bw, 1, 'rgba(255,255,255,.55)');
      cx += bw; i++;
    }
  }

  // ---------------- 냉장고 (1×1) ----------------
  function furnFridge(rot) {
    if (rot === 2) {
      return sprite('furn:fridge:2', 26, 40, function (g) {
        shadow(g, 7, 2, 0.2);
        // 뒷면 — 은은한 패널과 아래쪽 환기구, 전원 코드
        rect(g, -8, -33, 16, 32, WHITE.shade);
        rect(g, -8, -33, 16, 2, WHITE.body);
        rect(g, -8, -33, 1, 32, WHITE.body);
        rect(g, 7, -33, 1, 32, WHITE.dark);
        for (let i = 0; i < 5; i++) rect(g, -5, -9 + i * 2, 10, 1, 'rgba(150,142,126,.35)');
        rect(g, -3, -20, 6, 2, WHITE.dark);
        line(g, 6, -2, 10, 0, '#6f6a60');
        line(g, 10, 0, 12, -1, '#6f6a60');
        rect(g, -7, -1, 3, 2, WHITE.dark);
        rect(g, 4, -1, 3, 2, WHITE.dark);
      });
    }
    if (rot === 1 || rot === 3) {
      return sprite('furn:fridge:' + rot, 26, 40, function (g) {
        shadow(g, 7.4, 2, 0.2);
        if (rot === 3) g.scale(-1, 1);
        // 옆면 — 문이 오른쪽(앞)에 오고 손잡이가 옆으로 튀어나옵니다
        rect(g, -8, -33, 15, 32, WHITE.body);
        rect(g, -8, -33, 15, 2, WHITE.hi);
        rect(g, -8, -33, 1, 32, WHITE.hi);
        rect(g, 6, -33, 1, 32, WHITE.dark);
        rect(g, -8, -19, 15, 1, WHITE.shade);
        rect(g, -6, -31, 1, 28, 'rgba(255,255,255,.55)');
        // 손잡이(앞면 쪽)
        rect(g, 5, -28, 3, 7, STEEL.body);
        rect(g, 5, -28, 1, 7, STEEL.hi);
        rect(g, 7, -28, 1, 7, STEEL.dark);
        rect(g, 5, -16, 3, 7, STEEL.body);
        rect(g, 5, -16, 1, 7, STEEL.hi);
        rect(g, 7, -16, 1, 7, STEEL.dark);
        // 아래 받침
        rect(g, -7, -1, 3, 2, WHITE.dark);
        rect(g, 3, -1, 3, 2, WHITE.dark);
      });
    }
    return sprite('furn:fridge:0', 26, 40, function (g) {
      shadow(g, 7.4, 2, 0.2);
      // 몸통
      rect(g, -8, -33, 16, 32, WHITE.body);
      rect(g, -8, -33, 1, 32, WHITE.hi);
      rect(g, 7, -33, 1, 32, WHITE.dark);
      rect(g, -8, -34, 16, 2, WHITE.hi);            // 윗면
      rect(g, -8, -32, 16, 1, WHITE.shade);
      // 위아래 문 이음선
      rect(g, -8, -20, 16, 1, WHITE.shade);
      rect(g, -8, -19, 16, 1, 'rgba(255,255,255,.7)');
      // 문 테두리
      rect(g, -7, -32, 14, 11, WHITE.body);
      rect(g, -7, -18, 14, 16, WHITE.body);
      // 손잡이 (오른쪽)
      rect(g, 3, -29, 2, 6, STEEL.body);
      rect(g, 3, -29, 1, 6, STEEL.hi);
      rect(g, 4, -29, 1, 6, STEEL.dark);
      rect(g, 3, -15, 2, 6, STEEL.body);
      rect(g, 3, -15, 1, 6, STEEL.hi);
      rect(g, 4, -15, 1, 6, STEEL.dark);
      // 자석 메모와 고양이 자석
      rect(g, -5, -27, 3, 3, '#f2e0a0');
      rect(g, -5, -27, 3, 1, '#fff6d0');
      rect(g, -4, -26, 1, 1, '#d0b060');
      rect(g, -2, -22, 2, 2, '#e08a8a');
      rect(g, 0, -24, 2, 2, '#8ab0d8');
      rect(g, -5, -10, 2, 2, '#f2c94c');
      rect(g, -7, -1, 3, 2, WHITE.dark);
      rect(g, 4, -1, 3, 2, WHITE.dark);
    });
  }

  // ---------------- 주방 싱크대 (2×1) ----------------
  function furnSink(rot) {
    if (rot === 2) {
      return sprite('furn:sink:2', 44, 38, function (g) {
        shadow(g, 16, 2.6, 0.2);
        rect(g, -17, -15, 34, 14, WOOD.mid);
        rect(g, -17, -15, 34, 1, WOOD.dark);
        rect(g, -16, -21, 32, 6, '#e9e2d4');           // 상판
        rect(g, -16, -21, 32, 1, '#f6f1e6');
        rect(g, -16, -16, 32, 1, '#cfc6b5');
        // 뒷면 문 두 짝
        rect(g, -15, -14, 15, 12, WOOD.light);
        rect(g, 1, -14, 15, 12, WOOD.light);
        rect(g, -15, -14, 15, 1, WOOD.hi);
        rect(g, 1, -14, 15, 1, WOOD.hi);
        rect(g, -9, -11, 3, 1, WOOD.deep);
        rect(g, 7, -11, 3, 1, WOOD.deep);
        rect(g, -17, -2, 4, 2, WOOD.deep);
        rect(g, 13, -2, 4, 2, WOOD.deep);
        // 수납장 위 소품(뒤에서 보이는 병)
        rect(g, -12, -26, 3, 5, '#a8c8c0');
        rect(g, -12, -27, 3, 1, '#7fa8a0');
      });
    }
    if (rot === 1 || rot === 3) {
      return sprite('furn:sink:' + rot, 28, 44, function (g) {
        shadow(g, 8, 2.4, 0.2);
        if (rot === 3) g.scale(-1, 1);
        // 세로로 선 싱크대 — 개수대가 앞(아래)으로 옵니다
        rect(g, -8, -33, 16, 31, WOOD.mid);
        rect(g, -8, -33, 1, 31, WOOD.light);
        rect(g, 7, -33, 1, 31, WOOD.deep);
        rect(g, -8, -33, 16, 2, WOOD.hi);
        rect(g, -9, -29, 18, 7, '#e9e2d4');         // 상판 (위쪽)
        rect(g, -9, -29, 18, 1, '#f6f1e6');
        rect(g, -9, -22, 18, 1, '#cfc6b5');
        // 개수대 (가까운 쪽)
        ellipse(g, 0, -14, 6, 3.4, '#dfe6e8');
        ellipse(g, 0, -14, 5, 2.6, '#bcc9cf');
        ellipse(g, 0, -14.5, 4, 1.8, '#eef4f6');
        rect(g, 4, -17, 2, 4, STEEL.body);
        // 수도꼭지 (뒤쪽)
        rect(g, 4, -33, 2, 6, STEEL.body);
        rect(g, 4, -33, 1, 6, STEEL.hi);
        rect(g, 1, -34, 5, 2, STEEL.body);
        rect(g, 1, -34, 5, 1, STEEL.hi);
        // 문 손잡이
        rect(g, -6, -8, 3, 1, WOOD.deep);
        rect(g, -7, -2, 3, 2, WOOD.deep);
        rect(g, 3, -2, 3, 2, WOOD.deep);
      });
    }
    return sprite('furn:sink:0', 44, 38, function (g) {
      shadow(g, 16, 2.6, 0.2);
      // 수납장
      rect(g, -17, -15, 34, 14, WOOD.mid);
      rect(g, -17, -15, 34, 1, WOOD.light);
      rect(g, -17, -2, 34, 2, WOOD.deep);
      // 상판
      rect(g, -16, -22, 32, 7, '#e9e2d4');
      rect(g, -16, -22, 32, 1, '#f6f1e6');
      rect(g, -16, -16, 32, 1, '#cfc6b5');
      // 개수대 두 칸
      ellipse(g, -6, -19, 6.4, 2.6, '#cdd8dd');
      ellipse(g, -6, -19.4, 5.4, 2, '#b3c1c8');
      ellipse(g, 7, -19, 6.4, 2.6, '#cdd8dd');
      ellipse(g, 7, -19.4, 5.4, 2, '#b3c1c8');
      rect(g, -2, -20, 4, 2, '#dfe6e8');
      // 수도꼭지
      rect(g, 0, -28, 2, 6, STEEL.body);
      rect(g, 0, -28, 1, 6, STEEL.hi);
      rect(g, -3, -29, 6, 2, STEEL.body);
      rect(g, -3, -29, 6, 1, STEEL.hi);
      rect(g, -3, -27, 1, 1, STEEL.dark);
      // 수납장 문 두 짝 + 손잡이
      rect(g, -15, -14, 15, 11, WOOD.light);
      rect(g, 0, -14, 15, 11, WOOD.light);
      rect(g, -15, -14, 15, 1, WOOD.hi);
      rect(g, 0, -14, 15, 1, WOOD.hi);
      rect(g, -15, -14, 1, 11, WOOD.mid);
      rect(g, 14, -14, 1, 11, WOOD.deep);
      rect(g, -3, -10, 3, 1, WOOD.deep);
      rect(g, 1, -10, 3, 1, WOOD.deep);
      // 설거지 거리 — 그릇 한 개, 수세미
      ellipse(g, -9, -21, 3, 1.4, '#fdfaf2');
      ellipse(g, -9, -21.4, 2.2, 0.8, '#e8e0cf');
      rect(g, 11, -23, 4, 2, '#f2c94c');
      rect(g, 11, -23, 4, 1, '#f7dc8c');
      rect(g, -17, -2, 4, 2, WOOD.deep);
      rect(g, 13, -2, 4, 2, WOOD.deep);
    });
  }

  // ---------------- 커피머신 홈카페 (1×1) ----------------
  function furnCoffee(rot) {
    if (rot === 2) {
      return sprite('furn:coffee:2', 28, 38, function (g) {
        shadow(g, 8, 2, 0.2);
        // 작은 수납장 + 뒤에서 본 머신(물탱크)
        rect(g, -9, -13, 18, 12, WOOD.mid);
        rect(g, -9, -13, 18, 1, WOOD.light);
        rect(g, -9, -2, 18, 2, WOOD.deep);
        rect(g, -9, -15, 18, 2, WOOD.hi);
        rect(g, -2, -11, 4, 1, WOOD.deep);
        rect(g, -8, -30, 16, 15, '#dedad0');
        rect(g, -8, -30, 16, 1, '#efece4');
        rect(g, -6, -28, 12, 10, '#cfe4ea');       // 물탱크
        rect(g, -6, -28, 12, 1, '#e8f4f7');
        rect(g, -6, -24, 12, 1, 'rgba(255,255,255,.6)');
        line(g, 6, -14, 9, -2, '#6f6a60');
        rect(g, -8, -1, 3, 2, WOOD.deep);
        rect(g, 5, -1, 3, 2, WOOD.deep);
      });
    }
    if (rot === 1 || rot === 3) {
      return sprite('furn:coffee:' + rot, 28, 38, function (g) {
        shadow(g, 7.4, 2, 0.2);
        if (rot === 3) g.scale(-1, 1);
        rect(g, -8, -13, 16, 12, WOOD.mid);
        rect(g, -8, -13, 16, 1, WOOD.light);
        rect(g, -8, -2, 16, 2, WOOD.deep);
        rect(g, -9, -15, 18, 2, WOOD.hi);
        // 옆에서 본 머신
        rect(g, -7, -30, 14, 15, '#8a5148');
        rect(g, -7, -30, 14, 1, '#a86a5f');
        rect(g, 4, -30, 3, 15, '#6f4038');
        rect(g, -5, -27, 7, 7, '#c9c2b6');
        rect(g, -5, -27, 7, 1, '#e2dbcf');
        rect(g, 3, -24, 3, 2, STEEL.body);         // 포터필터 손잡이
        rect(g, 6, -22, 2, 2, STEEL.dark);
        rect(g, -4, -18, 5, 2, '#f4efe6');         // 컵
        rect(g, -3, -19, 3, 1, '#d9d2c4');
        rect(g, -8, -1, 3, 2, WOOD.deep);
        rect(g, 4, -1, 3, 2, WOOD.deep);
      });
    }
    return sprite('furn:coffee:0', 28, 38, function (g) {
      shadow(g, 8, 2, 0.2);
      // 수납장
      rect(g, -9, -13, 18, 12, WOOD.mid);
      rect(g, -9, -13, 18, 1, WOOD.light);
      rect(g, -9, -2, 18, 2, WOOD.deep);
      rect(g, -9, -15, 18, 2, WOOD.hi);
      rect(g, -8, -12, 7, 10, WOOD.light);
      rect(g, 1, -12, 7, 10, WOOD.light);
      rect(g, -3, -8, 2, 1, WOOD.deep);
      rect(g, 2, -8, 2, 1, WOOD.deep);
      // 머신 본체 (버건디)
      rect(g, -8, -31, 16, 16, '#8a5148');
      rect(g, -8, -31, 16, 2, '#a86a5f');
      rect(g, -8, -31, 1, 16, '#a86a5f');
      rect(g, 6, -31, 2, 16, '#6f4038');
      rect(g, -8, -16, 16, 1, '#5e342d');
      // 상단 컵 받침 격자
      for (let i = 0; i < 5; i++) rect(g, -6 + i * 3, -35, 2, 1, '#c9c2b6');
      // 조작부 + 압력 게이지
      rect(g, -6, -28, 5, 4, '#c9c2b6');
      ellipse(g, -3.5, -26, 1.6, 1.6, '#f4efe6');
      rect(g, -3, -26, 1, 1, '#c9615a');
      rect(g, 0, -28, 4, 2, '#3f3a33');
      // 그룹 헤드 + 컵
      rect(g, -4, -21, 8, 2, '#6f4038');
      rect(g, -5, -19, 3, 2, STEEL.body);
      rect(g, 2, -19, 3, 2, STEEL.body);
      rect(g, -3, -17, 6, 1, '#d0cabf');
      rect(g, -3, -13, 6, 3, '#f4efe6');
      rect(g, -3, -13, 6, 1, '#ffffff');
      rect(g, 1, -12, 2, 1, '#b07a4a');          // 컵 속 커피
      rect(g, -9, -1, 3, 2, WOOD.deep);
      rect(g, 6, -1, 3, 2, WOOD.deep);
    });
  }

  // ---------------- 화장대 (1×1) ----------------
  function furnVanity(rot) {
    if (rot === 2) {
      return sprite('furn:vanity:2', 30, 40, function (g) {
        shadow(g, 8.6, 2, 0.2);
        // 거울 뒤판 + 서랍장 뒷면
        rect(g, -10, -14, 20, 13, WOOD.mid);
        rect(g, -10, -14, 20, 1, WOOD.light);
        rect(g, -10, -2, 20, 2, WOOD.deep);
        rect(g, -9, -15, 18, 2, WOOD.hi);
        ellipse(g, 0, -28, 8, 9, WOOD.deep);
        ellipse(g, 0, -28, 6.4, 7.4, WOOD.dark);
        rect(g, -8, -28, 1, 8, WOOD.deep);
        rect(g, 7, -28, 1, 8, WOOD.deep);
        rect(g, -9, -1, 3, 2, WOOD.deep);
        rect(g, 6, -1, 3, 2, WOOD.deep);
      });
    }
    if (rot === 1 || rot === 3) {
      return sprite('furn:vanity:' + rot, 30, 40, function (g) {
        shadow(g, 8.4, 2, 0.2);
        if (rot === 3) g.scale(-1, 1);
        // 옆에서 본 화장대 — 거울이 얇게 서고 의자가 앞쪽에
        rect(g, -8, -14, 16, 13, WOOD.mid);
        rect(g, -8, -14, 16, 1, WOOD.light);
        rect(g, -8, -2, 16, 2, WOOD.deep);
        rect(g, -9, -15, 18, 2, WOOD.hi);
        rect(g, 2, -31, 3, 16, WOOD.dark);        // 거울 기둥
        rect(g, 1, -32, 5, 2, WOOD.deep);
        rect(g, -4, -26, 5, 1, WOOD.deep);
        // 작은 의자 — 화장대 앞 오른쪽에 놓인 발판 의자
        rect(g, 3, -10, 1.5, 9, WOOD.dark);
        rect(g, 9, -10, 1.5, 9, WOOD.dark);
        ellipse(g, 6.6, -10, 4.4, 2, '#d8af83');
        ellipse(g, 6.6, -11, 4, 1.6, '#f2cfc2');
        rect(g, 3, -12, 8, 1, '#b97468');
        rect(g, -8, -1, 3, 2, WOOD.deep);
        rect(g, 4, -1, 3, 2, WOOD.deep);
        rect(g, 8, -1, 2, 2, WOOD.deep);
      });
    }
    return sprite('furn:vanity:0', 30, 40, function (g) {
      shadow(g, 8.6, 2, 0.2);
      // 서랍장
      rect(g, -10, -14, 20, 13, WOOD.mid);
      rect(g, -10, -14, 20, 1, WOOD.light);
      rect(g, -10, -2, 20, 2, WOOD.deep);
      rect(g, -9, -15, 18, 2, WOOD.hi);
      rect(g, -8, -13, 16, 4, WOOD.light);
      rect(g, -8, -8, 16, 5, WOOD.light);
      rect(g, -3, -12, 6, 1, WOOD.deep);
      rect(g, -3, -6, 6, 1, WOOD.deep);
      // 둥근 거울
      ellipse(g, 0, -28, 9, 10, WOOD.dark);
      ellipse(g, 0, -28, 7.6, 8.6, WOOD.mid);
      ellipse(g, 0, -28, 6.2, 7.2, '#cfe4ea');
      ellipse(g, -1.5, -30, 3, 3.4, '#eaf6f9');
      rect(g, -5, -33, 1, 3, 'rgba(255,255,255,.8)');
      rect(g, 4, -24, 1, 2, 'rgba(255,255,255,.5)');
      // 화장품
      rect(g, -8, -18, 2, 3, '#e08a8a');
      rect(g, -8, -19, 2, 1, '#f0b0b0');
      rect(g, 6, -18, 3, 3, '#a8c8e0');
      rect(g, 7, -20, 1, 2, '#c8dcee');
      rect(g, -10, -1, 3, 2, WOOD.deep);
      rect(g, 7, -1, 3, 2, WOOD.deep);
    });
  }

  // ---------------- 원목 옷장 (2×1) ----------------
  function furnWardrobe(rot) {
    if (rot === 2) {
      return sprite('furn:wardrobe:2', 44, 42, function (g) {
        shadow(g, 16, 2.6, 0.2);
        rect(g, -17, -37, 34, 36, WOOD.dark);
        rect(g, -17, -37, 34, 2, WOOD.mid);
        rect(g, -17, -1, 34, 2, WOOD.deep);
        // 뒤판 나무 결
        for (let i = 0; i < 6; i++) rect(g, -15 + i * 5, -34, 1, 30, 'rgba(111,74,50,.25)');
        for (let i = 0; i < 3; i++) rect(g, -16, -30 + i * 9, 32, 1, 'rgba(111,74,50,.18)');
        rect(g, -17, -36, 34, 1, 'rgba(255,255,255,.25)');
        rect(g, -16, -1, 5, 2, WOOD.deep);
        rect(g, 11, -1, 5, 2, WOOD.deep);
      });
    }
    if (rot === 1 || rot === 3) {
      return sprite('furn:wardrobe:' + rot, 30, 44, function (g) {
        shadow(g, 9, 2.4, 0.2);
        if (rot === 3) g.scale(-1, 1);
        // 세로로 선 옷장(1×2칸) — 문 하나가 앞(오른쪽)에
        rect(g, -9, -37, 18, 36, WOOD.mid);
        rect(g, -9, -37, 1, 36, WOOD.light);
        rect(g, 8, -37, 1, 36, WOOD.deep);
        rect(g, -9, -39, 18, 2, WOOD.hi);
        rect(g, -9, -36, 18, 1, WOOD.dark);
        rect(g, -8, -35, 16, 32, WOOD.light);
        rect(g, -8, -35, 16, 1, WOOD.hi);
        rect(g, -1, -35, 1, 32, WOOD.mid);
        rect(g, 5, -33, 2, 6, WOOD.deep);           // 손잡이
        rect(g, 5, -24, 2, 6, WOOD.deep);
        rect(g, -7, -1, 5, 2, WOOD.deep);
        rect(g, 2, -1, 5, 2, WOOD.deep);
      });
    }
    return sprite('furn:wardrobe:0', 44, 42, function (g) {
      shadow(g, 16, 2.6, 0.2);
      // 몸통
      rect(g, -17, -37, 34, 36, WOOD.mid);
      rect(g, -17, -37, 1, 36, WOOD.light);
      rect(g, 16, -37, 1, 36, WOOD.deep);
      rect(g, -18, -40, 36, 3, WOOD.light);        // 갓 씌운 윗판
      rect(g, -18, -40, 36, 1, WOOD.hi);
      rect(g, -18, -37, 36, 1, WOOD.dark);
      // 두 짝 문
      rect(g, -16, -35, 16, 32, WOOD.light);
      rect(g, 0, -35, 16, 32, WOOD.light);
      rect(g, -16, -35, 16, 1, WOOD.hi);
      rect(g, 0, -35, 16, 1, WOOD.hi);
      rect(g, -1, -35, 1, 32, WOOD.dark);
      // 문 안쪽 액자무늬
      rect(g, -14, -32, 12, 12, '#caa377');
      rect(g, 2, -32, 12, 12, '#caa377');
      rect(g, -14, -19, 12, 13, '#caa377');
      rect(g, 2, -19, 12, 13, '#caa377');
      rect(g, -14, -32, 12, 1, WOOD.hi);
      rect(g, 2, -32, 12, 1, WOOD.hi);
      // 손잡이
      rect(g, -3, -22, 2, 6, '#c9a34e');
      rect(g, 1, -22, 2, 6, '#c9a34e');
      rect(g, -3, -22, 1, 6, '#e8cf80');
      rect(g, 1, -22, 1, 6, '#e8cf80');
      rect(g, -17, -1, 5, 2, WOOD.deep);
      rect(g, 12, -1, 5, 2, WOOD.deep);
    });
  }

  // ---------------- 스탠드 옷걸이 (1×1) ----------------
  function furnHanger(rot) {
    if (rot === 2) {
      return sprite('furn:hanger:2', 26, 42, function (g) {
        shadow(g, 7, 2, 0.2);
        // 뒤에서 본 옷걸이 — 봉은 그대로, 옷 색만 다르게
        rect(g, -1, -34, 2, 32, WOOD.dark);
        rect(g, -1, -34, 1, 32, WOOD.light);
        rect(g, -8, -35, 16, 2, WOOD.deep);
        rect(g, -8, -35, 16, 1, WOOD.light);
        ellipse(g, 0, -2, 6, 2, WOOD.deep);
        rect(g, -6, -4, 12, 2, WOOD.mid);
        // 옷 세 벌 (뒷모습)
        rect(g, -7, -33, 5, 12, '#6f8fa8');
        rect(g, -7, -33, 5, 1, '#8aabc2');
        rect(g, -7, -21, 5, 2, '#5f7f96');
        rect(g, -1, -33, 5, 15, '#b98a6a');
        rect(g, -1, -33, 5, 1, '#cda184');
        rect(g, 5, -33, 3, 10, '#8a7ab0');
        rect(g, 5, -33, 3, 1, '#a89ac8');
        rect(g, -6, -20, 2, 3, '#c9a34e');
        rect(g, 4, -24, 2, 3, '#c9a34e');
      });
    }
    if (rot === 1 || rot === 3) {
      return sprite('furn:hanger:' + rot, 24, 42, function (g) {
        shadow(g, 6, 2, 0.2);
        if (rot === 3) g.scale(-1, 1);
        // 봉이 앞뒤로 서고 옷은 옆에서 얇게
        rect(g, -1, -34, 2, 32, WOOD.dark);
        rect(g, -1, -34, 1, 32, WOOD.light);
        rect(g, -3, -36, 6, 2, WOOD.deep);
        rect(g, -3, -36, 6, 1, WOOD.light);
        ellipse(g, 0, -2, 6, 2, WOOD.deep);
        rect(g, -6, -4, 12, 2, WOOD.mid);
        rect(g, -1, -33, 4, 12, '#6f8fa8');
        rect(g, 2, -33, 1, 12, '#5f7f96');
        rect(g, -1, -29, 5, 8, '#b98a6a');
        rect(g, 3, -27, 1, 6, '#8a7ab0');
        rect(g, -5, -22, 2, 3, '#c9a34e');
      });
    }
    return sprite('furn:hanger:0', 26, 42, function (g) {
      shadow(g, 7, 2, 0.2);
      // 바닥 받침 + 기둥
      ellipse(g, 0, -2, 6, 2, WOOD.deep);
      rect(g, -6, -4, 12, 2, WOOD.mid);
      rect(g, -6, -4, 12, 1, WOOD.light);
      rect(g, -1, -34, 2, 31, WOOD.mid);
      rect(g, -1, -34, 1, 31, WOOD.light);
      rect(g, 1, -34, 1, 31, WOOD.dark);
      // 가로 봉 + 걸이
      rect(g, -9, -34, 18, 2, WOOD.dark);
      rect(g, -9, -34, 18, 1, WOOD.light);
      rect(g, -8, -32, 1, 2, STEEL.body);
      rect(g, -1, -32, 1, 2, STEEL.body);
      rect(g, 6, -32, 1, 2, STEEL.body);
      // 옷 세 벌
      rect(g, -8, -31, 5, 13, '#6f8fa8');            // 셔츠
      rect(g, -8, -31, 5, 1, '#8aabc2');
      rect(g, -8, -19, 5, 2, '#5f7f96');
      rect(g, -8, -31, 1, 12, '#8aabc2');
      rect(g, -1, -31, 6, 16, '#b98a6a');            // 코트
      rect(g, -1, -31, 6, 1, '#cda184');
      rect(g, -1, -31, 1, 16, '#cda184');
      rect(g, 4, -31, 1, 16, '#9a6f52');
      rect(g, 6, -30, 3, 10, '#8a7ab0');             // 드레스
      rect(g, 6, -30, 3, 1, '#a89ac8');
      // 옷걸이 갈고리
      rect(g, -6, -33, 2, 1, '#c9a34e');
      rect(g, 2, -33, 2, 1, '#c9a34e');
      rect(g, 7, -32, 2, 1, '#c9a34e');
    });
  }

  // ---------------- TV장 (2×1) ----------------
  function furnTv(rot) {
    if (rot === 2) {
      return sprite('furn:tv:2', 44, 44, function (g) {
        shadow(g, 16, 2.6, 0.2);
        // 서랍장 뒷면
        rect(g, -17, -13, 34, 12, WOOD.mid);
        rect(g, -17, -13, 34, 1, WOOD.light);
        rect(g, -17, -2, 34, 2, WOOD.deep);
        rect(g, -16, -15, 32, 2, WOOD.hi);
        rect(g, -15, -12, 30, 9, WOOD.light);
        rect(g, -4, -9, 8, 1, WOOD.deep);
        line(g, 12, -3, 16, 0, '#6f6a60');
        // TV 뒷면 — 두꺼운 패널과 환기구
        rect(g, -14, -34, 28, 20, '#8f979c');
        rect(g, -14, -34, 28, 1, '#b0b8bd');
        rect(g, -14, -34, 1, 20, '#a7afb4');
        rect(g, 13, -34, 1, 20, '#6f767b');
        for (let i = 0; i < 6; i++) rect(g, -11, -30 + i * 2, 22, 1, 'rgba(60,66,70,.45)');
        rect(g, -2, -15, 4, 2, '#5f666a');
        line(g, 0, -14, 0, -6, '#3f3a33');
        rect(g, -17, -1, 4, 2, WOOD.deep);
        rect(g, 13, -1, 4, 2, WOOD.deep);
      });
    }
    if (rot === 1 || rot === 3) {
      return sprite('furn:tv:' + rot, 28, 46, function (g) {
        shadow(g, 8, 2.4, 0.2);
        if (rot === 3) g.scale(-1, 1);
        // 세로로 선 TV장(1×2칸) + 옆에서 본 얇은 TV
        rect(g, -8, -29, 16, 28, WOOD.mid);
        rect(g, -8, -29, 1, 28, WOOD.light);
        rect(g, 7, -29, 1, 28, WOOD.deep);
        rect(g, -9, -31, 18, 2, WOOD.hi);
        rect(g, -8, -14, 16, 1, WOOD.dark);
        rect(g, -7, -27, 14, 12, WOOD.light);
        rect(g, -7, -13, 14, 11, WOOD.light);
        rect(g, -2, -21, 4, 1, WOOD.deep);
        rect(g, -2, -8, 4, 1, WOOD.deep);
        // TV (옆면) — 얇은 판이 서 있음
        rect(g, -6, -45, 3, 14, '#3f4448');
        rect(g, -6, -45, 1, 14, '#5f666a');
        rect(g, -3, -44, 1, 12, '#2b2f32');
        rect(g, -8, -31, 10, 1, '#3f3a33');
        rect(g, -4, -32, 2, 2, '#3f3a33');
        // 옆에 둔 화분
        rect(g, 3, -35, 3, 4, '#c47a58');
        ellipse(g, 4.5, -37, 2.4, 1.8, '#5f9e5a');
        rect(g, -8, -1, 4, 2, WOOD.deep);
        rect(g, 4, -1, 4, 2, WOOD.deep);
      });
    }
    return sprite('furn:tv:0', 46, 44, function (g) {
      shadow(g, 17, 2.6, 0.2);
      // 낮은 서랍장
      rect(g, -17, -13, 34, 12, WOOD.mid);
      rect(g, -17, -13, 34, 1, WOOD.light);
      rect(g, -17, -2, 34, 2, WOOD.deep);
      rect(g, -16, -15, 32, 2, WOOD.hi);
      rect(g, -15, -12, 15, 9, WOOD.light);
      rect(g, 0, -12, 15, 9, WOOD.light);
      rect(g, -15, -12, 15, 1, WOOD.hi);
      rect(g, 0, -12, 15, 1, WOOD.hi);
      rect(g, -9, -8, 3, 1, WOOD.deep);
      rect(g, 6, -8, 3, 1, WOOD.deep);
      // TV 받침 + 본체
      rect(g, -4, -17, 9, 2, '#3f3a33');
      rect(g, -13, -36, 27, 20, '#3f4448');
      rect(g, -13, -36, 27, 1, '#5f666a');
      rect(g, -13, -36, 1, 20, '#5f666a');
      rect(g, 13, -36, 1, 20, '#2b2f32');
      // 화면
      rect(g, -11, -34, 23, 16, '#2f3438');
      rect(g, -11, -34, 23, 1, '#454c50');
      // 화면 속 마을 풍경 (노을)
      rect(g, -11, -29, 23, 11, '#e0a86a');
      rect(g, -11, -32, 23, 3, '#f2c98a');
      ellipse(g, 6, -30, 2.4, 2.4, '#fff2c0');
      rect(g, -11, -22, 23, 4, '#8ac97a');
      rect(g, -9, -20, 2, 2, '#4f9c58');
      rect(g, 2, -21, 2, 3, '#4f9c58');
      rect(g, -6, -25, 9, 1, 'rgba(255,255,255,.35)');
      rect(g, -11, -34, 23, 1, 'rgba(255,255,255,.12)');
      // 전원 표시 + TV 다리
      rect(g, 11, -17, 1, 1, '#e06a5a');
      rect(g, -8, -16, 2, 1, '#2b2f32');
      rect(g, 7, -16, 2, 1, '#2b2f32');
      // 서랍장 위 소품
      rect(g, 14, -18, 3, 3, '#c47a58');
      ellipse(g, 15.5, -20, 2.2, 1.6, '#6cbb6e');
      rect(g, -17, -1, 4, 2, WOOD.deep);
      rect(g, 13, -1, 4, 2, WOOD.deep);
    });
  }

  // ---------------- 원목 의자 (1×1) ----------------
  // 집 마루(#c99b6c)와 색이 붙지 않도록 몸통은 WOOD.dark/deep으로 잡고
  // 윗면 모서리에만 밝은 원목 빛을 올립니다.
  function furnChair(rot) {
    const SEAT_TOP = -11, SEAT_BOT = -6, BACK_TOP = -20;
    if (rot === 2) {
      return sprite('furn:chair:2', 24, 34, function (g) {
        shadow(g, 7.4, 2, 0.24);
        // 뒤에서 본 의자 — 등받이 뒷면이 크게, 좌판 끝과 다리가 아래로 살짝
        rect(g, -7, BACK_TOP, 14, 14, WOOD.dark);
        rect(g, -7, BACK_TOP, 14, 3, WOOD.mid);          // 윗살
        rect(g, -7, BACK_TOP, 14, 1, WOOD.light);
        rect(g, -7, BACK_TOP, 1, 14, WOOD.deep);
        rect(g, 6, BACK_TOP, 1, 14, WOOD.line);
        rect(g, -6, BACK_TOP + 3, 12, 11, '#8f6440');    // 뒷판 안쪽 면
        for (let i = 0; i < 4; i++) rect(g, -5 + i * 3, BACK_TOP + 3, 1, 11, 'rgba(60,40,26,.22)');
        rect(g, -6, BACK_TOP + 7, 12, 1, 'rgba(255,240,215,.16)');
        // 등받이 아래 좌판 뒤 끝
        rect(g, -8, -9, 16, 3, WOOD.dark);
        rect(g, -8, -9, 16, 1, WOOD.mid);
        rect(g, -8, -6, 16, 1, WOOD.deep);
        // 다리 네 개
        rect(g, -7, -6, 2, 6, WOOD.deep);
        rect(g, 5, -6, 2, 6, WOOD.deep);
        rect(g, -6, -6, 2, 7, WOOD.line);
        rect(g, 4, -6, 2, 7, WOOD.line);
      });
    }
    if (rot === 1 || rot === 3) {
      return sprite('furn:chair:' + rot, 24, 34, function (g) {
        shadow(g, 7.2, 2, 0.24);
        if (rot === 3) g.scale(-1, 1);
        // 옆에서 본 의자 — 왼쪽에 세로 등받이 기둥, 오른쪽으로 뻗은 좌판(앉는 쪽 = 오른쪽)
        rect(g, -8, BACK_TOP, 4, 14, WOOD.dark);
        rect(g, -8, BACK_TOP, 1, 14, WOOD.mid);          // 기둥 왼쪽 빛
        rect(g, -5, BACK_TOP, 1, 14, WOOD.line);
        rect(g, -9, BACK_TOP - 1, 5, 2, WOOD.mid);       // 기둥 꼭대기 cap
        rect(g, -9, BACK_TOP - 1, 5, 1, WOOD.light);
        rect(g, -9, BACK_TOP + 1, 5, 1, WOOD.deep);
        // 등받이 가로살 두 줄 — 기둥에서 오른쪽(방 안쪽)으로
        rect(g, -4, BACK_TOP + 3, 6, 2, WOOD.dark);
        rect(g, -4, BACK_TOP + 3, 6, 1, WOOD.mid);
        rect(g, -4, BACK_TOP + 8, 5, 2, WOOD.dark);
        rect(g, -4, BACK_TOP + 8, 5, 1, WOOD.mid);
        // 좌판 — 오른쪽으로 길게 뻗은 두툼한 상판
        rect(g, -7, SEAT_TOP, 15, 2, WOOD.mid);
        rect(g, -7, SEAT_TOP, 15, 1, WOOD.light);
        rect(g, -7, SEAT_TOP + 2, 15, 3, WOOD.dark);
        rect(g, -7, SEAT_BOT, 15, 1, WOOD.deep);
        rect(g, 7, SEAT_TOP, 1, 3, WOOD.line);
        rect(g, -5, SEAT_TOP + 3, 11, 1, 'rgba(255,240,215,.14)');
        // 다리 — 뒤(왼)는 어둡게, 앞(오른)은 한 톤 밝게
        rect(g, -7, SEAT_BOT + 1, 3, 5, WOOD.deep);
        rect(g, 5, SEAT_BOT + 1, 3, 5, WOOD.dark);
        rect(g, 5, SEAT_BOT + 1, 1, 5, WOOD.mid);
        // 앞뒤 다리를 잇는 가로대
        rect(g, -6, -3, 11, 1, WOOD.dark);
        rect(g, -6, -2, 11, 1, 'rgba(60,40,26,.28)');
      });
    }
    return sprite('furn:chair:0', 24, 34, function (g) {
      shadow(g, 7.6, 2, 0.24);
      // 정면 — 등받이 판 + 가로살, 두툼한 좌판, 앞다리 둘
      rect(g, -6, SEAT_BOT + 1, 2, 6, WOOD.line);        // 뒤쪽 다리(그림자처럼 뒤에)
      rect(g, 5, SEAT_BOT + 1, 2, 6, WOOD.line);
      // 등받이 판
      rect(g, -6, BACK_TOP, 12, 11, WOOD.dark);
      rect(g, -6, BACK_TOP, 12, 2, WOOD.mid);            // 윗살
      rect(g, -6, BACK_TOP, 12, 1, WOOD.light);
      rect(g, -6, BACK_TOP, 1, 11, WOOD.deep);
      rect(g, 5, BACK_TOP, 1, 11, WOOD.line);
      rect(g, -5, BACK_TOP + 3, 10, 8, '#8f6440');       // 안쪽 판
      rect(g, -5, BACK_TOP + 6, 10, 1, WOOD.dark);       // 가로살
      rect(g, -5, BACK_TOP + 6, 10, 1, 'rgba(255,240,215,.18)');
      // 좌판 — 따뜻한 원목 상판
      rect(g, -8, SEAT_TOP, 16, 2, WOOD.mid);
      rect(g, -8, SEAT_TOP, 16, 1, WOOD.light);
      rect(g, -8, SEAT_TOP + 2, 16, 3, WOOD.dark);
      rect(g, -8, SEAT_BOT, 16, 1, WOOD.deep);
      rect(g, -8, SEAT_TOP + 3, 16, 1, 'rgba(255,240,215,.14)');
      // 앞다리 두 개
      rect(g, -8, SEAT_BOT + 1, 3, 5, WOOD.deep);
      rect(g, -8, SEAT_BOT + 1, 1, 5, WOOD.dark);
      rect(g, 5, SEAT_BOT + 1, 3, 5, WOOD.dark);
      rect(g, 7, SEAT_BOT + 1, 1, 5, WOOD.line);
      // 다리 사이 가로대
      rect(g, -5, -3, 10, 1, WOOD.dark);
      rect(g, -5, -2, 10, 1, 'rgba(60,40,26,.28)');
    });
  }

  // ---------------- 원목 책상 (2×1) ----------------
  function furnDesk(rot) {
    if (rot === 2) {
      return sprite('furn:desk:2', 44, 40, function (g) {
        shadow(g, 16, 2.4, 0.2);
        // 뒷면 — 서랍 없이 다리와 가림판
        rect(g, -17, -20, 34, 5, WOOD.mid);
        rect(g, -17, -20, 34, 1, WOOD.light);
        rect(g, -17, -15, 34, 1, WOOD.dark);
        rect(g, -16, -14, 32, 9, WOOD.light);
        rect(g, -16, -14, 32, 1, '#caa377');
        rect(g, -16, -6, 32, 1, WOOD.dark);
        rect(g, -15, -14, 3, 12, WOOD.deep);
        rect(g, 12, -14, 3, 12, WOOD.deep);
        rect(g, -17, -18, 2, 18, WOOD.deep);
        rect(g, 15, -18, 2, 18, WOOD.deep);
        rect(g, -17, -2, 4, 2, WOOD.deep);
        rect(g, 13, -2, 4, 2, WOOD.deep);
      });
    }
    if (rot === 1 || rot === 3) {
      return sprite('furn:desk:' + rot, 30, 46, function (g) {
        shadow(g, 8.6, 2.4, 0.2);
        if (rot === 3) g.scale(-1, 1);
        // 세로로 선 책상(1×2칸)
        rect(g, -9, -29, 18, 5, WOOD.mid);
        rect(g, -9, -30, 18, 1, WOOD.hi);
        rect(g, -9, -24, 18, 1, WOOD.dark);
        rect(g, -8, -23, 16, 9, WOOD.light);       // 서랍
        rect(g, -8, -23, 16, 1, '#caa377');
        rect(g, -3, -19, 6, 1, WOOD.deep);
        rect(g, -8, -13, 16, 10, WOOD.light);
        rect(g, -8, -13, 16, 1, '#caa377');
        rect(g, -3, -9, 6, 1, WOOD.deep);
        rect(g, -8, -3, 2, 3, WOOD.deep);
        rect(g, 6, -3, 2, 3, WOOD.deep);
        rect(g, -9, -2, 4, 2, WOOD.deep);
        rect(g, 5, -2, 4, 2, WOOD.deep);
        // 책 한 권과 펜
        rect(g, -7, -33, 6, 2, '#4f7fae');
        rect(g, -7, -33, 6, 1, '#6f9fce');
        rect(g, 2, -31, 1, 4, '#c9615a');
      });
    }
    return sprite('furn:desk:0', 44, 40, function (g) {
      shadow(g, 16, 2.4, 0.2);
      // 상판
      rect(g, -18, -23, 36, 5, WOOD.light);
      rect(g, -18, -23, 36, 1, WOOD.hi);
      rect(g, -18, -18, 36, 1, WOOD.deep);
      rect(g, -17, -26, 34, 3, '#e0bd90');
      rect(g, -17, -26, 34, 1, '#f0d6ae');
      // 왼쪽 다리
      rect(g, -17, -18, 2, 18, WOOD.mid);
      rect(g, -17, -18, 1, 18, WOOD.light);
      // 오른쪽 서랍 두 칸
      rect(g, 4, -18, 13, 17, WOOD.mid);
      rect(g, 4, -18, 13, 1, WOOD.light);
      rect(g, 3, -18, 15, 1, WOOD.dark);
      rect(g, 5, -17, 11, 7, WOOD.light);
      rect(g, 5, -9, 11, 7, WOOD.light);
      rect(g, 5, -17, 11, 1, WOOD.hi);
      rect(g, 5, -9, 11, 1, WOOD.hi);
      rect(g, 8, -14, 4, 1, WOOD.deep);
      rect(g, 8, -6, 4, 1, WOOD.deep);
      // 다리 받침
      rect(g, -17, -1, 4, 2, WOOD.deep);
      rect(g, 14, -1, 4, 2, WOOD.deep);
      // 책상 위 — 펼친 노트, 책, 컵, 작은 램프
      rect(g, -14, -28, 9, 3, '#fdf8ec');
      rect(g, -14, -28, 9, 1, '#e8dcc8');
      rect(g, -11, -26, 1, 1, '#c8b9a2');
      rect(g, -4, -28, 4, 3, '#4f7fae');
      rect(g, -4, -28, 4, 1, '#6f9fce');
      rect(g, 1, -29, 3, 4, '#f4efe6');
      rect(g, 1, -30, 3, 1, '#e0d8c8');
      rect(g, 9, -31, 2, 5, WOOD.dark);
      poly(g, [[6, -31], [14, -31], [12, -34], [8, -34]], '#f2c94c');
      rect(g, 8, -34, 4, 1, '#fff1a8');
      rect(g, 7, -30, 8, 1, 'rgba(255,220,120,.55)');
      // 펜
      rect(g, -9, -28, 1, 5, '#c9615a');
    });
  }

  // ---------------- 동그란 식탁 (2×2) ----------------
  // 둥근 상판은 어느 방향에서 봐도 동그랗지만, 테이블보·꽃병·그릇·그림자가 방향을 따라 돌아갑니다.
  function furnRoundTable(rot) {
    const r = (Math.round(rot) % 4 + 4) % 4;
    return sprite('furn:round_table:' + r, 46, 46, function (g) {
      shadow(g, 15, 3.4, 0.2);
      // 방향: 0 = 나를 봄(앞이 아래), 1 = 오른쪽, 2 = 뒷면(앞이 위), 3 = 왼쪽
      const dx = [0, 1, 0, -1][r], dy = [1, 0, -1, 0][r];
      const px = -dy, py = dx;      // 옆 방향
      // 상판 — 앞쪽으로 살짝 기울인 2.5D 타원
      ellipse(g, 0, -22, 17, 11, '#b9865a');
      ellipse(g, 0, -24, 17, 10.4, '#d8af83');
      ellipse(g, 0, -25, 15.4, 9.2, '#e8c9a0');
      ellipse(g, 0, -26, 13, 7.2, '#f0d6ae');
      // 나무 결 (긴 쪽이 방향을 따라)
      for (let i = -1; i <= 1; i++) {
        const gx = px * i * 5, gy = -26 + py * i * 3.2;
        rect(g, Math.round(gx) - (dy ? 5 : 0), Math.round(gy) - (px ? 5 : 0),
          dy ? 11 : 1, px ? 11 : 1, 'rgba(180,140,95,.18)');
      }
      // 테이블보 — 바라보는 쪽(앞)으로 늘어뜨린 러너와 가장자리 술
      for (let i = 0; i < 3; i++) {
        const t = (i - 1) * 3.2;
        const bx = Math.round(dx * 6 + px * t), by = Math.round(-24 + dy * 4 + py * t * 0.8);
        rect(g, bx - 1, by, 3, 2, '#f2cfc2');
      }
      // 앞쪽 가장자리로 늘어진 천
      const hemX = Math.round(dx * 11), hemY = Math.round(-24 + dy * 7);
      rect(g, hemX - (dy ? 5 : 1), hemY, dy ? 11 : 2, dy ? 2 : 5, '#e8b3a6');
      rect(g, hemX - (dy ? 4 : 1), hemY + (dy ? 2 : 4), dy ? 9 : 1, 1, '#c9857a');
      // 중앙 받침과 바닥
      rect(g, -3, -17, 6, 13, '#c99a6b');
      rect(g, -3, -17, 2, 13, '#d8af83');
      rect(g, 2, -17, 1, 13, '#a3744d');
      ellipse(g, 0, -5, 10, 3, '#c99a6b');
      ellipse(g, 0, -6, 9, 2.4, '#d8af83');
      ellipse(g, 0, -3, 8, 2, 'rgba(90,60,40,.18)');
      // 꽃병 — 바라보는 쪽 반대(먼 쪽)에 놓습니다
      const vx = -dx * 4, vy = -28 - dy * 2;
      rect(g, vx - 2, vy + 6, 4, 6, '#8ab0c8');
      rect(g, vx - 2, vy + 6, 1, 6, '#b8d8e8');
      rect(g, vx - 3, vy + 5, 6, 2, '#a8c8dc');
      rect(g, vx - 1, vy + 2, 1, 4, '#4f8c56');
      ellipse(g, vx - 3, vy + 1, 2.4, 2, '#f2a8c4');
      ellipse(g, vx + 2, vy + 2, 2.2, 1.8, '#f2c94c');
      ellipse(g, vx, vy - 1, 2, 1.8, '#e08a8a');
      set(g, vx - 3, vy - 1, '#ffd0e2');
      set(g, vx + 2, vy + 1, '#fff1a8');
      // 앞쪽 접시 두 개와 포크·숟가락
      [-1, 1].forEach(function (side) {
        const cx = Math.round(dx * 9 + px * side * 7.5);
        const cy = Math.round(-25 + dy * 5 + py * side * 4.4);
        ellipse(g, cx, cy, 2.8, 1.4, '#efe8d8');
        ellipse(g, cx, cy - 0.4, 2.2, 0.9, '#fffdf6');
        rect(g, cx - 1, cy + 1, 2, 1, '#d9d2c2');
        const fx = cx + Math.round(px * side * 4);
        const fy = cy + (dy ? 1 : 0);
        rect(g, fx, fy, dy ? 4 : 1, dy ? 1 : 4, '#b9b2a4');
      });
      // 작은 꽃 한 잎이 상판에 떨어져 있습니다
      set(g, Math.round(-px * 10), Math.round(-26 + py * 6), '#f2a8c4');
    });
  }

  // ---------------- 원목 책장 (2×1) ----------------
  function furnBookshelf(rot) {
    if (rot === 2) {
      return sprite('furn:bookshelf:2', 44, 46, function (g) {
        shadow(g, 16, 2.6, 0.2);
        rect(g, -17, -41, 34, 40, WOOD.dark);
        rect(g, -17, -41, 34, 2, WOOD.mid);
        for (let i = 0; i < 7; i++) rect(g, -15 + i * 5, -38, 1, 34, 'rgba(111,74,50,.28)');
        rect(g, -17, -40, 34, 1, 'rgba(255,255,255,.22)');
        rect(g, -16, -1, 5, 2, WOOD.deep);
        rect(g, 11, -1, 5, 2, WOOD.deep);
      });
    }
    if (rot === 1 || rot === 3) {
      return sprite('furn:bookshelf:' + rot, 30, 48, function (g) {
        shadow(g, 9.5, 2.6, 0.24);
        if (rot === 3) g.scale(-1, 1);
        // 세로로 선 책장(1×2칸)의 옆모습 — 옆면은 선반 구멍 없이 나무결만 살아 있는
        // 막힌 원목 판이고, 앞을 향한 오른쪽 모서리에만 얇은 틀 두께를 둡니다.
        // 집 마루(#c99b6c)와 색이 붙지 않게 몸통은 WOOD.dark 계열로 잡습니다.
        // ── 윗판 — 앞뒤로 살짝 내민 두툼한 상판
        rect(g, -10, -44, 20, 1, WOOD.hi);
        rect(g, -10, -43, 20, 1, WOOD.mid);
        rect(g, -10, -42, 20, 1, WOOD.dark);
        rect(g, 9, -44, 1, 3, WOOD.deep);              // 앞쪽 모서리 단면
        // ── 막힌 옆판 — 세로 나무결
        rect(g, -9, -41, 15, 36, WOOD.dark);
        rect(g, -9, -41, 1, 36, WOOD.mid);             // 뒤쪽 모서리 볕
        rect(g, -9, -41, 15, 1, WOOD.mid);
        for (let i = 0; i < 5; i++) {
          const gx = -7 + i * 3;
          rect(g, gx, -40, 1, 34, 'rgba(58,38,24,.20)');      // 나무결 골
        }
        rect(g, -6, -38, 1, 5, 'rgba(255,240,215,.20)');
        rect(g, 0, -28, 1, 7, 'rgba(255,240,215,.16)');
        rect(g, -4, -23, 1, 6, 'rgba(58,38,24,.16)');
        // ── 가운데 이음선 (위아래 두 칸으로 나뉜 옆판)
        rect(g, -9, -21, 15, 1, 'rgba(58,38,24,.26)');
        rect(g, -9, -22, 15, 1, 'rgba(255,240,215,.12)');
        // ── 앞쪽 틀 — 책장 앞면이 보이는 얇은 테두리
        rect(g, 6, -41, 3, 36, WOOD.mid);
        rect(g, 6, -41, 1, 36, WOOD.dark);             // 옆판과 만나는 그늘
        rect(g, 8, -41, 1, 36, WOOD.line);             // 앞 모서리 선
        rect(g, 6, -41, 3, 1, WOOD.light);
        rect(g, 7, -39, 1, 32, 'rgba(122,84,52,.35)'); // 틀 안쪽 결
        // ── 아래 받침
        rect(g, -9, -5, 18, 4, WOOD.dark);
        rect(g, -9, -5, 18, 1, WOOD.mid);
        rect(g, -9, -1, 18, 1, WOOD.deep);
        rect(g, 8, -5, 1, 4, WOOD.line);
      });
    }
    return sprite('furn:bookshelf:0', 44, 46, function (g) {
      shadow(g, 16, 2.6, 0.2);
      // 몸통
      rect(g, -17, -41, 34, 40, WOOD.mid);
      rect(g, -17, -41, 1, 40, WOOD.light);
      rect(g, 16, -41, 1, 40, WOOD.deep);
      rect(g, -18, -44, 36, 3, WOOD.light);          // 윗판
      rect(g, -18, -44, 36, 1, WOOD.hi);
      rect(g, -18, -41, 36, 1, WOOD.dark);
      // 안쪽 4칸 선반
      rect(g, -16, -40, 32, 38, WOOD.deep);
      for (let s = 0; s < 4; s++) {
        const sy = -38 + s * 9;
        rect(g, -16, sy, 32, 8, '#7a5138');
        rect(g, -16, sy, 32, 1, 'rgba(255,255,255,.10)');
        bookRow(g, -15, sy, 30, 8, s * 17 + 5);
        rect(g, -17, sy + 7, 34, 2, WOOD.mid);        // 선반 앞판
        rect(g, -17, sy + 7, 34, 1, WOOD.hi);
      }
      // 옆 기둥
      rect(g, -17, -41, 3, 40, WOOD.mid);
      rect(g, 14, -41, 3, 40, WOOD.mid);
      rect(g, -17, -41, 1, 40, WOOD.hi);
      rect(g, 16, -41, 1, 40, WOOD.deep);
      // 아래쪽 작은 서랍 두 칸
      rect(g, -15, -6, 14, 5, WOOD.light);
      rect(g, 1, -6, 14, 5, WOOD.light);
      rect(g, -9, -4, 3, 1, WOOD.deep);
      rect(g, 6, -4, 3, 1, WOOD.deep);
      rect(g, -16, -1, 4, 2, WOOD.deep);
      rect(g, 12, -1, 4, 2, WOOD.deep);
    });
  }

  /* --- 우물가 고양이 (찹쌀떡 치즈태비 — 숨쉬기·꼬리 흔들기·눈 깜빡임 4프레임) --- */
  // 머리와 몸이 따로 떨어지지 않고 하나로 둥글게 이어진 모찌 체형입니다.
  // 몸·귀·꼬리 전체를 1px 검은 외곽선(#1a1311)으로 감싸고, 프레임마다 몸이 1px 오르내리며
  // 꼬리 끝이 살랑이고 3프레임째에 눈을 깜빡입니다.
  function catSprite(frame) {
    const f = ((Math.round(frame) % 4) + 4) % 4;
    return sprite('cat:' + f, 28, 22, function (g) {
      const INK = '#1a1311';
      const FUR = '#f4a63a';       // 치즈 몸통
      const FUR_L = '#ffc86a';     // 볕 든 윗면
      const FUR_D = '#cf7520';     // 줄무늬
      const FUR_DD = '#a85a12';    // 짙은 점
      const CREAM = '#ffe9c2';     // 앞가슴 턱받이
      const CREAM_L = '#fff8e8';   // 턱받이 한가운데
      const WHITE = '#fffdf6';     // 앞발
      const PINK = '#f4a3ab';      // 귀 안쪽

      const top = [2, 3, 2, 1][f];             // 머리 윗줄 — 숨쉬기로 1px 오르내립니다
      const bot = 14;                          // 바닥에 닿는 줄
      const eyeY = top + 3;
      const cells = new Map();
      const key = (x, y) => x + ':' + y;
      const put = (x, y, c) => { cells.set(key(x, y), c); };
      const cut = (x, y) => { cells.delete(key(x, y)); };
      const mirror = (x) => 23 - x;   // 몸 중심(x=11.5) 기준 좌우 반전

      // ── 몸통 — 둥근 찹쌀떡 실루엣 (머리와 몸이 하나로 이어짐)
      for (let y = top; y <= bot; y++) {
        let a = 5, b = 18;
        if (y === bot) { a = 6; b = 17; }
        for (let x = a; x <= b; x++) put(x, y, y <= top + 1 ? FUR_L : FUR);
      }

      // ── 귀 — 위 모서리에 붙은 뾰족한 삼각형, 안쪽은 연분홍
      put(5, top - 3, FUR); put(6, top - 3, FUR);
      put(5, top - 2, FUR); put(6, top - 2, PINK); put(7, top - 2, FUR);
      put(5, top - 1, FUR); put(6, top - 1, PINK); put(7, top - 1, FUR); put(8, top - 1, FUR);
      put(mirror(5), top - 3, FUR); put(mirror(6), top - 3, FUR);
      put(mirror(5), top - 2, FUR); put(mirror(6), top - 2, PINK); put(mirror(7), top - 2, FUR);
      put(mirror(5), top - 1, FUR); put(mirror(6), top - 1, PINK); put(mirror(7), top - 1, FUR); put(mirror(8), top - 1, FUR);

      // ── 이마 줄무늬 (치즈태비 M자)
      put(9, top + 1, FUR_D);
      put(9, top + 2, FUR_D);
      put(11, top + 1, FUR_D);
      put(mirror(9), top + 1, FUR_D);
      put(mirror(9), top + 2, FUR_D);

      // ── 눈 — 가로 일자로 맹한 눈, 3프레임째는 살짝 감습니다
      [8, mirror(9)].forEach((ex) => {
        if (f === 2) put(ex + 1, eyeY, INK);
        else { put(ex, eyeY, INK); put(ex + 1, eyeY, INK); }
      });

      // ── 코 — 작은 점 하나
      put(11, eyeY + 1, INK);

      // ── 옆구리 줄무늬·점
      put(5, eyeY, FUR_D); put(5, eyeY + 1, FUR_D);
      put(18, eyeY, FUR_D); put(18, eyeY + 1, FUR_D);
      put(6, top + 6, FUR_DD);
      put(mirror(6), top + 6, FUR_DD);
      put(6, top + 9, FUR_D);
      put(mirror(6), top + 9, FUR_D);
      put(6, top + 11, FUR_DD);
      put(mirror(6), top + 11, FUR_DD);

      // ── 앞가슴 크림색 턱받이 — 턱 아래에서 배까지 넓어집니다
      const bibW = [4, 6, 6, 8, 8, 8, 8];
      for (let y = top + 6; y <= bot - 1; y++) {
        const k = Math.min(y - (top + 6), bibW.length - 1);
        const w = bibW[k];
        for (let x = 12 - w / 2; x < 12 + w / 2; x++) put(x, y, CREAM);
      }
      put(11, top + 7, CREAM_L);
      put(12, top + 7, CREAM_L);

      // ── 앞발 두 개 — 가운데 1px 결을 두고 나란히
      for (let x = 8; x <= 11; x++) { put(x, bot - 1, CREAM); put(x, bot, WHITE); }
      for (let x = 13; x <= 16; x++) { put(x, bot - 1, CREAM); put(x, bot, WHITE); }
      put(12, bot - 1, INK);
      put(12, bot, INK);

      // ── 입 — 코 아래 짧은 선
      put(10, eyeY + 2, '#d29a63');
      put(12, eyeY + 2, '#d29a63');

      // ── 꼬리 — 오른쪽으로 말려 올라가는 통통한 꼬리 (프레임마다 살랑)
      const tailUp = [[18, 13], [19, 13], [19, 12], [20, 12], [20, 11], [21, 11], [21, 10], [22, 10], [21, 9], [22, 9]];
      const tails = [
        tailUp,
        tailUp.filter((p) => p[1] !== 9),
        tailUp,
        [[18, 13], [19, 13], [19, 12], [20, 12], [20, 11], [21, 11], [21, 10], [22, 10], [21, 9], [20, 9]]
      ];
      tails[f].forEach((p) => put(p[0], p[1], FUR));
      put(22, 10, FUR_D);
      put(20, 12, FUR_D);
      put(21, 11, FUR_DD);

      // ── 외곽선 — 실루엣 바깥 한 칸을 전부 검게 (몸·귀·꼬리 한 겹)
      const outEdge = [];
      cells.forEach((c, k) => {
        const p = k.split(':');
        const x = +p[0], y = +p[1];
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d) => {
          if (!cells.has(key(x + d[0], y + d[1]))) outEdge.push([x + d[0], y + d[1]]);
        });
      });
      g.fillStyle = INK;
      outEdge.forEach((p) => g.fillRect(p[0] - 12, p[1] - 15, 1, 1));
      cells.forEach((c, k) => {
        const p = k.split(':');
        g.fillStyle = c;
        g.fillRect(+p[0] - 12, +p[1] - 15, 1, 1);
      });
      // 수염 — 볼 바깥으로 톡 튀어나온 검은 두 가닥
      g.fillStyle = INK;
      [[2, eyeY], [3, eyeY], [2, eyeY + 2], [3, eyeY + 2],
        [20, eyeY], [21, eyeY], [20, eyeY + 2], [21, eyeY + 2]].forEach((p) => {
        g.fillRect(p[0] - 12, p[1] - 15, 1, 1);
      });
    });
  }

  /* --- 텃밭 밭칸 (빈 밭 · 새싹 · 다 자란 작물) --- */
  function farmCrop(g, item, y0) {
    if (item === 'carrot') {
      [-4, 0, 4].forEach(function (x, i) {
        line(g, x, y0, x - 4 + i * 4, y0 - 11, i === 1 ? '#6cbb6e' : '#5f9e5a');
        line(g, x, y0, x, y0 - 9, '#4f8c56');
      });
      poly(g, [[-3, y0 - 1], [3, y0 - 1], [1, y0 + 4], [0, y0 + 5], [-1, y0 + 4]], '#e08a3a');
      rect(g, -2, y0, 1, 3, '#f2a860');
    } else if (item === 'cabbage') {
      ellipse(g, 0, y0 - 4, 8, 6.6, '#b9d47c');
      ellipse(g, -2, y0 - 6, 5.6, 4.6, '#d2e59c');
      ellipse(g, 3, y0 - 3, 4.4, 3.6, '#a3c469');
      ellipse(g, 0, y0 - 4, 3, 2.4, '#e6f2bc');
      rect(g, -5, y0 - 5, 1, 4, 'rgba(120,160,80,.45)');
      rect(g, 4, y0 - 3, 1, 3, 'rgba(120,160,80,.45)');
    } else if (item === 'apple' || item === 'peach') {
      const fruit = item === 'apple' ? '#e05a56' : '#f2a8c4';
      const shine = item === 'apple' ? '#ff9a90' : '#ffd6e6';
      rect(g, -2, y0 - 10, 4, 10, '#8a5f3f');
      rect(g, -2, y0 - 10, 1, 10, '#6f4a32');
      ellipse(g, 0, y0 - 14, 9, 6, '#4f9c58');
      ellipse(g, -4, y0 - 16, 5.2, 3.8, '#6cbb6e');
      ellipse(g, 4, y0 - 13, 4.4, 3.4, '#417f49');
      ellipse(g, -4, y0 - 9, 2.6, 2.6, fruit);
      ellipse(g, 3, y0 - 11, 2.4, 2.4, fruit);
      ellipse(g, 1, y0 - 7, 2.2, 2.2, fruit);
      rect(g, -5, y0 - 10, 1, 1, shine);
      rect(g, 2, y0 - 12, 1, 1, shine);
    } else if (item === 'herb') {
      ellipse(g, -2, y0 - 6, 5.4, 5.4, '#5f9e5a');
      ellipse(g, 3, y0 - 8, 4.4, 6, '#6cbb6e');
      ellipse(g, -5, y0 - 9, 3.4, 4, '#4f8c56');
      rect(g, -1, y0 - 14, 1, 4, '#4f8c56');
      rect(g, 2, y0 - 15, 1, 5, '#3f7a44');
      set(g, -3, y0 - 11, '#c8e6a8');
      set(g, 4, y0 - 12, '#c8e6a8');
      set(g, -5, y0 - 8, '#f0d8a0');
    } else {
      rect(g, -1, y0 - 7, 3, 7, '#f2e6d2');
      ellipse(g, 0, y0 - 9, 6, 4.4, '#e4715a');
      ellipse(g, 0, y0 - 10, 4.2, 2.6, '#f09080');
      rect(g, -3, y0 - 10, 1, 1, '#fff6ea');
      rect(g, 2, y0 - 11, 1, 1, '#fff6ea');
      rect(g, 4, y0 - 8, 1, 1, '#fff6ea');
      rect(g, 5, y0 - 3, 2, 3, '#f2e6d2');
      ellipse(g, 6, y0 - 4, 2.6, 1.8, '#d1904a');
    }
  }

  // stage: 0 빈 밭 · 1 새싹 · 2 다 자람
  function farmPlot(item, stage) {
    return sprite('farm:' + (item || '-') + ':' + (stage || 0), 30, 34, function (g) {
      shadow(g, 9, 2.4, 0.18);
      // 밭 두둑 — 바닥보다 어두운 고른 흙과 밝은 나무 테두리로 한눈에 보이게
      rect(g, -10, -10, 20, 2, '#c9a06a');
      rect(g, -10, -10, 20, 1, '#e6c795');
      rect(g, -11, -9, 3, 10, '#b98a5a');
      rect(g, -11, -9, 3, 1, '#d8af83');
      rect(g, 8, -9, 3, 10, '#a3744d');
      rect(g, 8, -9, 3, 1, '#c9a06a');
      rect(g, -10, -1, 20, 2, '#8a5f3f');
      rect(g, -10, -1, 20, 1, '#a8794f');
      // 고른 흙과 이랑
      rect(g, -8, -8, 16, 7, '#7a5238');
      rect(g, -8, -8, 16, 1, '#8f6244');
      rect(g, -8, -8, 1, 7, '#8f6244');
      rect(g, 7, -8, 1, 7, '#6b4932');
      rect(g, -6, -5, 12, 1, '#6b4932');
      rect(g, -6, -3, 12, 1, '#946446');
      for (let i = 0; i < 4; i++) set(g, -5 + i * 3, -6 + (i % 2), '#a1785a');
      if (stage === 1) {
        rect(g, -1, -10, 1, 5, '#6aab5e');
        rect(g, 1, -9, 1, 4, '#7fbf6f');
        rect(g, -3, -8, 2, 1, '#84b45a');
        rect(g, 2, -11, 2, 1, '#84b45a');
        rect(g, -1, -11, 1, 1, '#a8d890');
      } else if (stage === 2) {
        farmCrop(g, item || 'carrot', -6);
      }
    });
  }

  /* --- 🐄 목장의 소 · 🐓 닭 (살랑이는 대기 모션 4프레임) --- */
  // 픽셀 셀을 하나씩 찍고 마지막에 실루엣 바깥을 1px 외곽선으로 감싸는 방식(고양이와 같습니다).
  // 프레임마다 꼬리가 살랑이고 머리가 살짝 오르내리며, 4프레임째에 눈을 깜빡입니다.
  function cowSprite(frame) {
    const f = ((Math.round(frame) % 4) + 4) % 4;
    return sprite('cow:' + f, 40, 34, function (g) {
      const INK = '#2b2521';
      const BODY = '#fdfaf2';
      const BODY_D = '#e8e1d3';
      const SPOT = '#3f3b36';
      const PINK = '#f0b3b6';
      const PINK_D = '#c98087';
      const HORN = '#e6d3aa';
      const HOOF = '#574f46';

      const cells = new Map();
      const key = (x, y) => x + ':' + y;
      const put = (x, y, c) => { cells.set(key(x, y), c); };
      const blob = (cx, cy, rx, ry, c) => {
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
          for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
            const dx = (x - cx) / rx, dy = (y - cy) / ry;
            if (dx * dx + dy * dy <= 1.02) put(x, y, c);
          }
        }
      };

      // 머리 높이 — 3프레임째에 1px 숙이고, 1·3프레임에는 몸이 살포시 오릅니다(숨쉬는 느낌)
      const hy = [0, 0, 1, 0][f];
      const by = [0, -1, 0, -1][f];
      const tailSwing = [0, 1, 0, 2][f];

      // ── 몸통(흰색)과 검은 점
      blob(16, 15.5 + by, 11, 6.4, BODY);
      blob(11, 13.5 + by, 2.6, 2.2, SPOT);
      blob(18.5, 12.5 + by, 2.2, 1.9, SPOT);
      blob(20.5, 17.5 + by, 1.8, 1.4, SPOT);
      blob(13.5, 18.5 + by, 1.6, 1.2, SPOT);
      // 배 쪽 그늘
      for (let x = 8; x <= 22; x++) { if (cells.has(key(x, 20 + by))) put(x, 20 + by, BODY_D); }

      // ── 다리 네 짜 (먼 쪽 두 짜는 살짝 짙게)
      [[22, 20, 3], [9, 20, 3]].forEach(function (p) {
        for (let y = p[1]; y <= 29; y++) for (let x = p[0]; x < p[0] + p[2]; x++) put(x, y, BODY_D);
        for (let x = p[0]; x < p[0] + p[2]; x++) put(x, 29, '#7a7167');
      });
      [[7, 20, 3], [20, 20, 3]].forEach(function (p) {
        for (let y = p[1]; y <= 30; y++) for (let x = p[0]; x < p[0] + p[2]; x++) put(x, y, BODY);
        for (let x = p[0]; x < p[0] + p[2]; x++) put(x, 30, HOOF);
        put(p[0], 30, '#6c6359');
      });

      // ── 젖통
      blob(16, 21.6, 2.8, 1.5, PINK);
      put(15, 23, PINK_D); put(17, 23, PINK_D);

      // ── 머리 · 목덜미
      blob(28, 12.5 + hy + by, 5.6, 5.3, BODY);
      for (let y = 12 + hy + by; y <= 17 + hy + by; y++) for (let x = 23; x <= 26; x++) put(x, y, BODY);
      // 귀 · 뿔 (2프레임째에는 귀를 살짝 치켜듭니다)
      blob(24.5, 8.5 + hy + by - (f === 1 ? 1 : 0), 1.9, 1.3, BODY_D);
      put(27, 6 + hy + by, HORN); put(28, 6 + hy + by, HORN);
      put(29, 5 + hy + by, HORN); put(30, 5 + hy + by, HORN);
      put(29, 4 + hy + by, HORN);
      // 주둥이
      blob(34, 13.5 + hy + by, 3.2, 2.6, PINK);
      put(35, 13 + hy + by, PINK_D); put(35, 15 + hy + by, PINK_D);
      put(34, 16 + hy + by, PINK_D);
      // 눈 — 4프레임째는 감습니다
      if (f === 3) { put(30, 11 + hy + by, INK); put(31, 11 + hy + by, INK); }
      else { put(30, 11 + hy + by, INK); put(31, 12 + hy + by, '#8a7f72'); }
      // 머리 위 털 한 줌
      put(26, 9 + hy + by, BODY_D); put(27, 10 + hy + by, BODY_D);

      // ── 꼬리 (프레임마다 크게 살랑)
      const tail = [
        [[5, 12], [4, 14], [3, 17], [3, 19], [3, 21]],
        [[5, 12], [3, 13], [1, 15], [1, 17], [1, 20]],
        [[5, 12], [4, 14], [3, 17], [3, 19], [3, 21]],
        [[5, 12], [6, 14], [7, 16], [7, 18], [8, 20]]
      ][tailSwing];
      tail.forEach(function (p) { put(p[0], p[1], BODY); });
      const tuft = tail[tail.length - 1];
      put(tuft[0], tuft[1] + 1, SPOT);
      put(tuft[0] + (tuft[0] >= 5 ? 1 : -1), tuft[1] + 2, SPOT);
      put(tuft[0], tuft[1] + 2, SPOT);

      // ── 외곽선
      const outEdge = [];
      cells.forEach(function (c, k) {
        const p = k.split(':');
        const x = +p[0], y = +p[1];
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          if (!cells.has(key(x + d[0], y + d[1]))) outEdge.push([x + d[0], y + d[1]]);
        });
      });
      // 발밑 그림자
      ellipse(g, 0, -1, 13, 3.2, 'rgba(40,64,36,.22)');
      g.fillStyle = INK;
      outEdge.forEach(function (p) { g.fillRect(p[0] - 20, p[1] - 30, 1, 1); });
      cells.forEach(function (c, k) {
        const p = k.split(':');
        g.fillStyle = c;
        g.fillRect(+p[0] - 20, +p[1] - 30, 1, 1);
      });
    });
  }

  function chickenSprite(frame) {
    const f = ((Math.round(frame) % 4) + 4) % 4;
    return sprite('chicken:' + f, 24, 22, function (g) {
      const INK = '#2b2521';
      const FEA = '#fdfaf0';
      const FEA_D = '#e9e0cc';
      const RED = '#d9574e';
      const RED_D = '#b13f3a';
      const BEAK = '#e8a33c';
      const LEG = '#d9932f';

      const cells = new Map();
      const key = (x, y) => x + ':' + y;
      const put = (x, y, c) => { cells.set(key(x, y), c); };
      const blob = (cx, cy, rx, ry, c) => {
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
          for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
            const dx = (x - cx) / rx, dy = (y - cy) / ry;
            if (dx * dx + dy * dy <= 1.02) put(x, y, c);
          }
        }
      };

      // 2·3프레임은 모이를 쫍니다 — 머리를 아래로 숙입니다
      const peck = [0, 2, 3, 0][f];
      const hx = [0, 1, 1, 0][f];

      // ── 몸통과 꼬리 깃
      blob(9, 10.5, 5.2, 4.2, FEA);
      [[3, 6], [2, 7], [1, 8], [3, 8], [2, 9], [4, 9], [3, 10]].forEach(function (p) { put(p[0], p[1], FEA); });
      put(2, 8, FEA_D); put(3, 9, FEA_D);
      // 날개
      blob(8.6, 11, 3, 2.4, FEA_D);
      put(7, 10, FEA); put(8, 10, FEA); put(9, 11, FEA);

      // ── 목 · 머리
      for (let y = 6 + peck; y <= 9; y++) for (let x = 11 + hx; x <= 13 + hx; x++) put(x, y, FEA);
      blob(14 + hx, 5 + peck, 2.7, 2.5, FEA);
      // 벼슬
      put(13 + hx, 2 + peck, RED); put(14 + hx, 2 + peck, RED); put(15 + hx, 2 + peck, RED);
      put(14 + hx, 1 + peck, RED_D);
      // 부리
      put(17 + hx, 5 + peck, BEAK); put(18 + hx, 5 + peck, BEAK); put(17 + hx, 6 + peck, '#c9862c');
      // 눈
      put(15 + hx, 4 + peck, INK);
      // 턱 아래 볼기
      put(15 + hx, 7 + peck, RED); put(15 + hx, 8 + peck, RED_D);

      // ── 다리 (3프레임째는 한 발을 살짝 듭니다)
      if (f === 2) {
        for (let y = 13; y <= 15; y++) put(7, y, LEG);
        put(6, 15, LEG); put(7, 15, LEG); put(8, 15, LEG);
        for (let y = 14; y <= 16; y++) put(10, y, LEG);
        put(9, 16, LEG); put(10, 16, LEG); put(11, 16, LEG);
      } else {
        for (let y = 13; y <= 16; y++) { put(7, y, LEG); put(10, y, LEG); }
        put(6, 16, LEG); put(7, 16, LEG); put(8, 16, LEG);
        put(9, 16, LEG); put(10, 16, LEG); put(11, 16, LEG);
      }

      // ── 외곽선
      const outEdge = [];
      cells.forEach(function (c, k) {
        const p = k.split(':');
        const x = +p[0], y = +p[1];
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          if (!cells.has(key(x + d[0], y + d[1]))) outEdge.push([x + d[0], y + d[1]]);
        });
      });
      ellipse(g, 0, -1, 7, 2.2, 'rgba(40,64,36,.2)');
      g.fillStyle = INK;
      outEdge.forEach(function (p) { g.fillRect(p[0] - 12, p[1] - 18, 1, 1); });
      cells.forEach(function (c, k) {
        const p = k.split(':');
        g.fillStyle = c;
        g.fillRect(+p[0] - 12, +p[1] - 18, 1, 1);
      });
    });
  }

  /* --- 🐄 목장 소품: 건초더미 · 물통 · 목장 팻말 --- */
  function hayBale() {
    return sprite('hay', 28, 24, function (g) {
      shadow(g, 10, 2.4, 0.2);
      rect(g, -10, -14, 20, 14, '#d9b668');
      rect(g, -10, -14, 20, 2, '#f0d98f');
      rect(g, -10, -14, 1, 14, '#c9a94f');
      rect(g, 9, -14, 1, 14, '#b08f3c');
      rect(g, -10, -5, 20, 1, '#c9a94f');
      // 단단히 묶은 끈
      rect(g, -5, -14, 1, 14, '#9c7c34');
      rect(g, 4, -14, 1, 14, '#9c7c34');
      // 여기저기 튿어진 짚
      [[-8, -11], [-3, -9], [1, -12], [6, -8], [-7, -6], [3, -4], [7, -3]].forEach(function (p, i) {
        rect(g, p[0], p[1], 2, 1, i % 2 ? '#f2e0a4' : '#c9a94f');
      });
      rect(g, -2, -16, 4, 2, '#e6cd86');
      rect(g, 6, -15, 3, 1, '#e6cd86');
    });
  }

  function waterTrough() {
    return sprite('trough', 34, 22, function (g) {
      shadow(g, 12, 2.2, 0.2);
      // 나무 통
      rect(g, -13, -10, 26, 9, '#c2955f');
      rect(g, -13, -10, 26, 1, '#dcb07a');
      rect(g, -13, -10, 1, 9, '#a3744d');
      rect(g, 12, -10, 1, 9, '#8a5f3f');
      rect(g, -13, -2, 26, 1, '#8a5f3f');
      // 물
      ellipse(g, 0, -6.5, 11, 2.6, '#6fb3d8');
      ellipse(g, 0, -7, 10, 2, '#9fd6ee');
      rect(g, -5, -8, 4, 1, 'rgba(255,255,255,.65)');
      rect(g, 3, -6, 3, 1, 'rgba(255,255,255,.5)');
      // 쇠 테
      rect(g, -11, -9, 1, 7, '#9aa3a8');
      rect(g, 10, -9, 1, 7, '#9aa3a8');
      // 기둥
      rect(g, -12, -1, 3, 2, '#a3744d');
      rect(g, 9, -1, 3, 2, '#a3744d');
    });
  }

  // 목장 팻말 — 팻말 위에 '🐄 목장' 글씨는 game.js가 그립니다
  function ranchSign() {
    return sprite('ranchname', 40, 38, function (g) {
      shadow(g, 8, 2, 0.2);
      rect(g, -2, -22, 4, 22, '#a3744d');
      rect(g, -2, -22, 1, 22, '#c2955f');
      rect(g, -16, -34, 32, 18, '#c2955f');
      rect(g, -16, -34, 32, 1, '#dcb07a');
      rect(g, -16, -17, 32, 1, '#8a5f3f');
      rect(g, -16, -34, 1, 18, '#a3744d');
      rect(g, 15, -34, 1, 18, '#8a5f3f');
      rect(g, -12, -30, 24, 10, '#f0e2c4');
      rect(g, -12, -30, 24, 1, '#fbf3df');
      rect(g, -12, -21, 24, 1, '#d8c8a4');
      // 못 자국
      rect(g, -14, -32, 1, 1, '#7a5a3c');
      rect(g, 13, -32, 1, 1, '#7a5a3c');
      rect(g, -14, -18, 1, 1, '#7a5a3c');
      rect(g, 13, -18, 1, 1, '#7a5a3c');
    });
  }

  /* --- 🍳 가스레인지 (1×1, 네 방향) --- */
  // 색: 법랑 몸통 · 검은 유리 상판 · 스테인리스 냄비
  function stoveTop(g, y, w, potSide) {
    // 조리대(검은 유리) — 몸통보다 살짝 넓게 얹어 가스레인지처럼 보이게
    rect(g, -w / 2, y, w, 5, '#33363a');
    rect(g, -w / 2, y, w, 1, '#5d6266');
    rect(g, -w / 2, y + 4, w, 1, '#24262a');
    // 화구 두 개 — 검은 링 + 은색 테두리 + 불꽃 점
    const bx = [-w * 0.24, w * 0.24];
    bx.forEach(function (x, i) {
      ellipse(g, x, y + 2.6, 3.6, 1.6, '#1c1e21');
      ellipse(g, x, y + 2.6, 2.6, 1.1, '#4a4f54');
      ellipse(g, x, y + 2.4, 1.5, 0.7, '#7f868c');
      set(g, Math.round(x - 2), Math.round(y + 2), '#e8a33c');
      set(g, Math.round(x + 2), Math.round(y + 3), '#e08a3a');
    });
    // 냄비 — 스테인리스 냄비에 손잡이
    if (potSide !== 'none') {
      const px = potSide === 'right' ? w * 0.24 : -w * 0.24;
      ellipse(g, px, y + 2.4, 4, 1.6, '#c4ccd1');
      ellipse(g, px, y + 2.2, 3.2, 1.1, '#e6edf0');
      rect(g, Math.round(px - 3.5), y - 2, 7, 4, '#cfd6da');
      rect(g, Math.round(px - 3.5), y - 2, 7, 1, '#eef3f5');
      rect(g, Math.round(px + 3.5), y - 1, 3, 1, '#9aa3a8');
      rect(g, Math.round(px - 6.5), y - 1, 3, 1, '#9aa3a8');
      // 김
      set(g, Math.round(px - 1), Math.round(y - 5), 'rgba(255,255,255,.65)');
      set(g, Math.round(px + 1), Math.round(y - 7), 'rgba(255,255,255,.5)');
    }
  }

  function furnStove(rot) {
    const ENAMEL = ['#f2f3f1', '#ffffff', '#cfd3d1'];
    const GLASS = '#3c3f42';
    const KNOB = '#9aa1a5';
    if (rot === 2) {
      return sprite('furn:stove:2', 30, 46, function (g) {
        shadow(g, 9, 2, 0.2);
        // 뒷면 — 밋밋한 판에 환기구와 가스관
        rect(g, -10, -31, 20, 30, ENAMEL[0]);
        rect(g, -10, -31, 20, 1, ENAMEL[1]);
        rect(g, -10, -31, 1, 30, '#dfe2e0');
        rect(g, 9, -31, 1, 30, ENAMEL[2]);
        stoveTop(g, -36, 22, 'left');
        for (let i = 0; i < 4; i++) rect(g, -6, -26 + i * 2, 12, 1, 'rgba(160,166,168,.45)');
        line(g, 9, -10, 13, -4, '#8b9297');
        line(g, 13, -4, 11, 0, '#8b9297');
        rect(g, -9, -1, 3, 2, '#6f7477');
        rect(g, 6, -1, 3, 2, '#6f7477');
      });
    }
    if (rot === 1 || rot === 3) {
      return sprite('furn:stove:' + rot, 30, 46, function (g) {
        shadow(g, 8.5, 2, 0.2);
        if (rot === 3) g.scale(-1, 1);
        // 옆에서 본 모습 — 상판 화구가 위로, 오븐 문 손잡이가 앞(오른쪽)으로
        rect(g, -9, -31, 17, 30, ENAMEL[0]);
        rect(g, -9, -31, 1, 30, ENAMEL[1]);
        rect(g, 7, -31, 1, 30, ENAMEL[2]);
        stoveTop(g, -36, 21, 'left');
        // 노브
        rect(g, -7, -28, 2, 2, KNOB);
        rect(g, -1, -28, 2, 2, KNOB);
        // 앞쪽 오븐 문과 손잡이
        rect(g, 3, -25, 5, 16, GLASS);
        rect(g, 3, -25, 1, 16, '#5a5e61');
        rect(g, 4, -23, 3, 12, '#4e545a');
        rect(g, 4, -21, 3, 1, 'rgba(255,206,120,.35)');
        rect(g, 7, -22, 2, 9, '#b9c0c3');
        rect(g, 7, -22, 1, 9, '#d8dee0');
        rect(g, -9, -6, 17, 4, '#e3e7e5');
        rect(g, -8, -1, 3, 2, '#6f7477');
        rect(g, 4, -1, 3, 2, '#6f7477');
      });
    }
    return sprite('furn:stove:0', 30, 46, function (g) {
      shadow(g, 9, 2, 0.2);
      // 몸통
      rect(g, -10, -31, 20, 30, ENAMEL[0]);
      rect(g, -10, -31, 1, 30, ENAMEL[1]);
      rect(g, 9, -31, 1, 30, ENAMEL[2]);
      stoveTop(g, -36, 22, 'right');
      // 노브 세 짜
      rect(g, -7, -28, 2, 2, KNOB);
      rect(g, -1, -28, 2, 2, KNOB);
      rect(g, 5, -28, 2, 2, KNOB);
      // 오븐 문 (불빛이 비치는 유리)
      rect(g, -8, -25, 16, 16, GLASS);
      rect(g, -7, -24, 14, 14, '#4e545a');
      rect(g, -7, -22, 14, 1, 'rgba(255,206,120,.35)');
      rect(g, -7, -15, 14, 1, 'rgba(255,206,120,.18)');
      rect(g, -5, -23, 4, 2, 'rgba(255,255,255,.18)');
      // 손잡이와 아래 서랍
      rect(g, -7, -10, 14, 2, '#c9ced2');
      rect(g, -7, -10, 14, 1, '#e6ebee');
      rect(g, -9, -7, 18, 5, '#e3e7e5');
      rect(g, -9, -7, 18, 1, '#f6f8f7');
      rect(g, -2, -5, 4, 1, '#a9aeae');
      rect(g, -8, -1, 3, 2, '#6f7477');
      rect(g, 5, -1, 3, 2, '#6f7477');
    });
  }

  /* --- 📦 나무 보관함 (1×1, 네 방향) --- */
  // 바닥 나무색과 확실히 구분되도록 진한 원목 + 1px 외곽선, 철제 테와 놋쇠 잠금장치가 달린 도트 상자.
  // 앞면(rot 0)에는 열쇠구멍이 보이고, 뒤(rot 2)는 매끈한 뒷판입니다.
  function furnBox(rot) {
    const LINE = '#5c3d26';
    const BODY = '#bb8550', BODYT = '#d5a26c', BODYD = '#96703f';
    const LID = '#a97642', LIDHI = '#c99a6b', LIDD = '#7d5632';
    const BAND = '#7d8a92', BANDHI = '#aebac1', BANDD = '#5f6a71';
    const BRASS = '#dcb264', BRASSD = '#8a6320';
    const LEG = '#6f4a32';
    const grain = function (g, x0, x1, y0, y1) {
      for (let x = x0 + 2; x <= x1 - 3; x += 4) rect(g, x, y0, 1, y1 - y0, 'rgba(90,58,34,.30)');
    };
    if (rot === 1 || rot === 3) {
      return sprite('furn:box:' + rot, 26, 30, function (g) {
        shadow(g, 8.2, 2.2, 0.24);
        if (rot === 3) g.scale(-1, 1);
        // 외곽선 → 몸통 → 뚜껑 순서로 채웁니다
        rect(g, -10, -22, 20, 20, LINE);
        rect(g, -9, -17, 18, 14, BODY);
        rect(g, -9, -17, 1, 14, BODYT);
        rect(g, 8, -17, 1, 14, BODYD);
        grain(g, -9, 9, -16, -4);
        rect(g, -9, -21, 18, 4, LID);
        rect(g, -9, -21, 18, 1, LIDHI);
        rect(g, -9, -18, 18, 1, LIDD);
        rect(g, -9, -11, 18, 2, BAND);
        rect(g, -9, -11, 18, 1, BANDHI);
        rect(g, -9, -10, 18, 1, BANDD);
        rect(g, 3, -21, 2, 8, BAND);
        rect(g, 4, -13, 2, 5, BAND);
        rect(g, 3, -6, 2, 3, BAND);
        rect(g, 4, -13, 5, 6, LINE);
        rect(g, 5, -12, 3, 4, BRASS);
        rect(g, 6, -11, 1, 2, BRASSD);
        rect(g, -8, -3, 3, 3, LEG);
        rect(g, 5, -3, 3, 3, LEG);
      });
    }
    if (rot === 2) {
      return sprite('furn:box:2', 26, 30, function (g) {
        shadow(g, 8.6, 2.2, 0.24);
        rect(g, -11, -22, 22, 20, LINE);
        rect(g, -10, -17, 20, 14, BODY);
        rect(g, -10, -17, 1, 14, BODYD);
        rect(g, 9, -17, 1, 14, BODYD);
        grain(g, -10, 10, -16, -4);
        rect(g, -10, -21, 20, 4, LID);
        rect(g, -10, -21, 20, 1, LIDHI);
        rect(g, -10, -18, 20, 1, LIDD);
        rect(g, -10, -11, 20, 2, BAND);
        rect(g, -10, -11, 20, 1, BANDHI);
        rect(g, -10, -10, 20, 1, BANDD);
        rect(g, -1, -21, 2, 18, BAND);
        rect(g, -9, -3, 3, 3, LEG);
        rect(g, 6, -3, 3, 3, LEG);
      });
    }
    return sprite('furn:box:0', 28, 32, function (g) {
      shadow(g, 9, 2.4, 0.24);
      rect(g, -11, -22, 22, 20, LINE);
      rect(g, -10, -17, 20, 14, BODY);
      rect(g, -10, -17, 1, 14, BODYT);
      rect(g, 9, -17, 1, 14, BODYD);
      grain(g, -10, 10, -16, -4);
      // 뚜껑 — 몸통보다 살짝 넓게 얹어 덮개처럼
      rect(g, -11, -21, 22, 4, LID);
      rect(g, -11, -21, 22, 1, LIDHI);
      rect(g, -11, -18, 22, 1, LIDD);
      rect(g, -11, -21, 1, 4, LINE);
      rect(g, 10, -21, 1, 4, LINE);
      // 철제 테 — 가로 한 줄, 세로 두 줄
      rect(g, -10, -11, 20, 2, BAND);
      rect(g, -10, -11, 20, 1, BANDHI);
      rect(g, -10, -10, 20, 1, BANDD);
      rect(g, -7, -17, 2, 14, BAND);
      rect(g, -7, -17, 1, 14, BANDHI);
      rect(g, 5, -17, 2, 14, BAND);
      rect(g, 6, -17, 1, 14, BANDD);
      // 놋쇠 잠금장치와 열쇠구멍
      rect(g, -3, -14, 7, 7, LINE);
      rect(g, -2, -13, 5, 5, BRASS);
      rect(g, -2, -13, 5, 1, '#f0d69a');
      rect(g, -2, -9, 5, 1, BRASSD);
      rect(g, 0, -12, 1, 3, BRASSD);
      rect(g, -2, -8, 2, 1, BRASSD);
      rect(g, 1, -8, 2, 1, BRASSD);
      // 다리
      rect(g, -9, -3, 3, 3, LEG);
      rect(g, 6, -3, 3, 3, LEG);
    });
  }

  // ---------------- 집 기본 바닥 가구 (1×1 스탠드 조명 · 도자기 화분 / 2×1 작은 책장) ----------------
  // world.js HOUSE_ROOMS·upper(2)·upper(3)에 기본으로 그려지던 그림 그대로를 가구 스프라이트로 씁니다.
  // 집 주인이 기본 가구를 옮기거나 돌려도 모습이 그대로 이어집니다.
  function furnLampFloor(rot) {
    return sprite('furn:lamp_floor:' + rot, 18, 42, function (g) {
      if (rot === 3) g.scale(-1, 1);
      shadow(g, 5, 2, 0.16);
      rect(g, -5, -3, 10, 3, '#8a5f3f');
      rect(g, -1, -30, 2, 28, '#a3744d');
      poly(g, [[-8, -30], [8, -30], [5, -40], [-5, -40]], '#f2d9a8');
      rect(g, -8, -30, 16, 2, '#e0c187');
      rect(g, -5, -40, 10, 2, '#e0c187');
      rect(g, -5, -38, 10, 7, '#ffeec2');
    });
  }

  function furnPot(rot) {
    return sprite('furn:pot:' + rot, 22, 30, function (g) {
      if (rot === 3) g.scale(-1, 1);
      shadow(g, 5.5, 2, 0.2);
      // 화분
      rect(g, -6, -6, 12, 3, '#d98c66');
      rect(g, -5, -6, 10, 1, '#b96f4e');
      poly(g, [[-5, -3], [5, -3], [4, 0], [-4, 0]], '#c47a58');
      rect(g, -4, -3, 1, 3, '#a8613f');
      // 흙
      rect(g, -4, -7, 8, 1, '#7a5138');
      // 잎
      ellipse(g, 0, -12, 4.4, 4.4, '#5f9e5a');
      ellipse(g, -3, -10, 3, 3, '#6cbb6e');
      ellipse(g, 3, -11, 2.6, 3, '#4f8c56');
      // 꽃
      rect(g, -1, -16, 2, 2, '#f08fa6');
      rect(g, 2, -14, 2, 2, '#f7e9a0');
      rect(g, -3, -14, 1, 1, '#fff2f6');
      set(g, 0, -15, '#ffe0ec');
    });
  }

  function furnShelf(rot) {
    // 옆모습 (1×2칸) — 원목 옆판과 앞으로 살짝 내민 책서리
    if (rot === 1 || rot === 3) {
      return sprite('furn:shelf:' + rot, 26, 46, function (g) {
        shadow(g, 9, 2.6, 0.22);
        if (rot === 3) g.scale(-1, 1);
        rect(g, -9, -40, 18, 40, '#a3744d');
        rect(g, -9, -40, 1, 40, '#c99a6b');
        rect(g, 8, -40, 1, 40, '#8a5f3f');
        for (let i = 0; i < 4; i++) {
          const sy = -33 + i * 9;
          rect(g, -8, sy + 7, 16, 1, 'rgba(111,74,50,.35)');
          rect(g, 2, sy + 1, 4, 6, ['#e4715a', '#5f9e5a', '#6fb3d8', '#f2c94c'][i]);
        }
        rect(g, -10, -42, 20, 2, '#c99a6b');
        rect(g, -10, -2, 20, 2, '#8a5f3f');
      });
    }
    // 뒷모습 — 책 없이 나무결만 있는 뒤판
    if (rot === 2) {
      return sprite('furn:shelf:2', 38, 42, function (g) {
        shadow(g, 13, 2.6, 0.2);
        rect(g, -16, -34, 32, 34, '#8a5f3f');
        rect(g, -15, -33, 30, 32, '#a3744d');
        for (let i = 0; i < 5; i++) rect(g, -12 + i * 6, -32, 1, 30, 'rgba(111,74,50,.25)');
        rect(g, -16, -34, 32, 2, '#c99a6b');
        rect(g, -16, -4, 32, 2, '#8a5f3f');
      });
    }
    // 앞모습 — world.js 기본 책장 그림 그대로
    return sprite('furn:shelf:0', 38, 42, function (g) {
      shadow(g, 13, 2.6, 0.2);
      rect(g, -16, -34, 32, 34, '#a3744d');
      rect(g, -14, -32, 28, 30, '#8a5f3f');
      [-31, -23, -15, -7].forEach(function (y, i) {
        rect(g, -14, y + 8, 28, 2, '#c99a6b');
        for (let k = 0; k < 5; k++) {
          const n = hash2(k, i, 61);
          const h = 5 + Math.floor(n * 3);
          rect(g, -12 + k * 5, y + 8 - h, 3, h, ['#e4715a', '#5f9e5a', '#6fb3d8', '#f2c94c', '#b28bd1'][Math.floor(n * 5)]);
        }
      });
      rect(g, -16, -34, 32, 2, '#c99a6b');
      rect(g, -16, -6, 32, 2, '#c99a6b');
    });
  }

  /* --- 🛋️ 포근한 소파·반려동물 집·오디오·벽난로·피아노·욕실 가구 13종 (2026-12-20) --- */
  // 가구마다 rot 0(앞면이 아래·나를 봄) · rot 1(오른쪽) · rot 2(뒷면이 아래) · rot 3(왼쪽) 네 장을 직접 그립니다.
  // 2×1 가구를 rot 1·3으로 돌리면 1×2칸으로 서므로, 세로로 긴 모습을 따로 그립니다.

  // 1) 포근한 구름 소파 (3×1) — 폭신한 크림빛 쿠션 세 칸과 둥근 팔걸이
  function furnPlushSofa(rot) {
    const CREAM = { hi: '#fffaf0', top: '#f8f1e4', body: '#f0e6d4', mid: '#e6d8c1', shade: '#d5c3a8', deep: '#bda78a' };
    if (rot === 1 || rot === 3) {
      return sprite('furn:plush_sofa:' + rot, 34, 48, function (g) {
        shadow(g, 8, 2.8, 0.22);
        if (rot === 3) g.scale(-1, 1);
        // 등판 (오른쪽)
        rect(g, 6, -42, 6, 37, CREAM.mid);
        rect(g, 6, -42, 2, 37, CREAM.top);
        rect(g, 10, -42, 2, 37, CREAM.shade);
        ellipse(g, 9, -42, 3, 2, CREAM.mid);
        // 팔걸이 (위·아래 끝)
        rect(g, -9, -42, 14, 8, CREAM.body);
        rect(g, -9, -42, 14, 2, CREAM.hi);
        ellipse(g, -9, -38, 2.4, 4, CREAM.body);
        rect(g, -9, -14, 14, 8, CREAM.body);
        rect(g, -9, -14, 14, 2, CREAM.hi);
        ellipse(g, -9, -10, 2.4, 4, CREAM.body);
        // 좌방석 두 칸
        rect(g, -7, -34, 12, 20, CREAM.top);
        rect(g, -7, -34, 2, 20, CREAM.hi);
        rect(g, -7, -24, 12, 1, 'rgba(160,135,105,.30)');
        rect(g, 4, -34, 1, 20, CREAM.shade);
        rect(g, -7, -14, 12, 1, CREAM.shade);
        // 쿠션 두 개
        rect(g, -6, -33, 6, 6, '#a8c6a0');
        rect(g, -6, -33, 6, 1, '#c2dcb6');
        rect(g, -5, -30, 4, 1, 'rgba(255,255,255,.35)');
        rect(g, -2, -20, 6, 5, '#9db7d8');
        rect(g, -2, -20, 6, 1, '#bdd2ea');
        // 다리
        rect(g, -6, -2, 3, 2, '#8a5f3f');
        rect(g, 1, -2, 3, 2, '#8a5f3f');
      });
    }
    if (rot === 2) {
      return sprite('furn:plush_sofa:2', 64, 40, function (g) {
        shadow(g, 27, 3.2, 0.22);
        // 팔걸이
        rect(g, -31, -27, 7, 25, CREAM.mid);
        rect(g, -31, -27, 7, 2, CREAM.top);
        ellipse(g, -27.5, -27, 3.6, 2.6, CREAM.mid);
        rect(g, 24, -27, 7, 25, CREAM.mid);
        rect(g, 24, -27, 7, 2, CREAM.top);
        ellipse(g, 27.5, -27, 3.6, 2.6, CREAM.mid);
        // 좌방석 윗면이 등판 위로 살짝 보입니다
        rect(g, -24, -25, 48, 10, CREAM.top);
        rect(g, -24, -25, 48, 2, CREAM.hi);
        rect(g, -8, -24, 1, 8, 'rgba(160,135,105,.28)');
        rect(g, 8, -24, 1, 8, 'rgba(160,135,105,.28)');
        // 등판 (앞쪽) — 푹신한 세 덩어리와 단추
        rect(g, -26, -17, 52, 14, CREAM.body);
        rect(g, -26, -17, 52, 2, CREAM.top);
        rect(g, -26, -5, 52, 2, CREAM.shade);
        ellipse(g, -18, -17, 8, 3, CREAM.top);
        ellipse(g, 0, -17, 8, 3, CREAM.top);
        ellipse(g, 18, -17, 8, 3, CREAM.top);
        [-9, 9].forEach(function (x) { rect(g, x, -16, 1, 11, 'rgba(160,135,105,.32)'); });
        [-12, 0, 12].forEach(function (x) { set(g, x, -10, CREAM.shade); set(g, x - 1, -10, CREAM.shade); });
        // 등판 뒤로 살짝 보이는 쿠션
        rect(g, -20, -27, 8, 7, '#a8c6a0');
        rect(g, -20, -27, 8, 1, '#c2dcb6');
        rect(g, 11, -27, 8, 7, '#9db7d8');
        rect(g, 11, -27, 8, 1, '#bdd2ea');
        // 다리
        rect(g, -26, -2, 3, 2, '#8a5f3f');
        rect(g, 23, -2, 3, 2, '#8a5f3f');
      });
    }
    return sprite('furn:plush_sofa:0', 64, 40, function (g) {
      shadow(g, 27, 3.2, 0.22);
      // 등판 — 구름처럼 부푼 세 덩어리
      rect(g, -26, -31, 52, 17, CREAM.body);
      rect(g, -26, -31, 52, 2, CREAM.hi);
      ellipse(g, -18, -32, 8, 3, CREAM.top);
      ellipse(g, 0, -32, 8, 3, CREAM.top);
      ellipse(g, 18, -32, 8, 3, CREAM.top);
      rect(g, -9, -30, 1, 14, 'rgba(160,135,105,.28)');
      rect(g, 9, -30, 1, 14, 'rgba(160,135,105,.28)');
      rect(g, -26, -16, 52, 2, CREAM.shade);
      // 팔걸이
      rect(g, -30, -25, 7, 23, CREAM.mid);
      rect(g, -30, -25, 2, 23, CREAM.top);
      rect(g, -25, -25, 2, 23, CREAM.shade);
      ellipse(g, -26.5, -25, 3.6, 2.6, CREAM.mid);
      rect(g, 23, -25, 7, 23, CREAM.mid);
      rect(g, 23, -25, 2, 23, CREAM.top);
      rect(g, 28, -25, 2, 23, CREAM.shade);
      ellipse(g, 26.5, -25, 3.6, 2.6, CREAM.mid);
      // 좌방석 세 칸
      rect(g, -23, -15, 46, 11, CREAM.top);
      rect(g, -23, -15, 46, 2, CREAM.hi);
      rect(g, -8, -14, 1, 8, 'rgba(160,135,105,.30)');
      rect(g, 8, -14, 1, 8, 'rgba(160,135,105,.30)');
      rect(g, -23, -6, 46, 2, CREAM.shade);
      // 쿠션 두 개
      rect(g, -19, -24, 8, 8, '#a8c6a0');
      rect(g, -19, -24, 8, 1, '#c2dcb6');
      rect(g, -18, -20, 5, 1, 'rgba(255,255,255,.30)');
      set(g, -15, -22, '#7fa87a'); set(g, -14, -21, '#7fa87a');
      rect(g, 12, -24, 8, 8, '#9db7d8');
      rect(g, 12, -24, 8, 1, '#bdd2ea');
      rect(g, 13, -20, 5, 1, 'rgba(255,255,255,.30)');
      set(g, 15, -22, '#7794b8'); set(g, 16, -21, '#7794b8');
      // 다리
      rect(g, -26, -2, 3, 2, '#8a5f3f');
      rect(g, -26, -2, 1, 2, '#a3744d');
      rect(g, 23, -2, 3, 2, '#8a5f3f');
      rect(g, 25, -2, 1, 2, '#a3744d');
    });
  }

  // 2) 원목 캣타워 (1×2) — 기둥·해먹·숨숨집 (빈 가구)
  function furnCatTower(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    const back = r === 2;
    return sprite('furn:cat_tower:' + r, 44, 70, function (g) {
      shadow(g, 13, 3, 0.22);
      if (r === 3) g.scale(-1, 1);
      // 받침 판
      rect(g, -13, -6, 26, 4, '#c99a6b');
      rect(g, -13, -6, 26, 1, '#e6bd8e');
      rect(g, -12, -3, 24, 2, '#a3744d');
      rect(g, -10, -1, 4, 1, '#8a5f3f');
      rect(g, 6, -1, 4, 1, '#8a5f3f');
      // 왼쪽 긴 기둥 (사이잘)
      rect(g, -9, -48, 4, 42, '#d9c19a');
      rect(g, -9, -48, 1, 42, '#ead8b6');
      rect(g, -6, -48, 1, 42, '#b59f79');
      for (let y = -45; y < -8; y += 4) rect(g, -8, y, 3, 1, 'rgba(150,120,84,.35)');
      // 오른쪽 짧은 기둥
      rect(g, 4, -25, 3, 19, '#d9c19a');
      rect(g, 4, -25, 1, 19, '#ead8b6');
      rect(g, 6, -25, 1, 19, '#b59f79');
      for (let y = -22; y < -8; y += 4) rect(g, 5, y, 2, 1, 'rgba(150,120,84,.35)');
      // 가운데 선반 (2층)
      rect(g, -13, -25, 26, 4, '#c99a6b');
      rect(g, -13, -25, 26, 1, '#e6bd8e');
      rect(g, -13, -22, 26, 1, '#a3744d');
      // 숨숨집 (가운데 선반 오른쪽)
      rect(g, -2, -40, 12, 15, '#e8cfa8');
      rect(g, -2, -40, 12, 1, '#fbf0d8');
      rect(g, 9, -40, 1, 15, '#c9ab82');
      // 숨숨집 지붕
      poly(g, [[-4, -40], [4, -47], [12, -40]], '#d98c66');
      rect(g, -4, -40, 16, 2, '#b96f4e');
      line(g, 4, -46, 4, -41, '#efab8b');
      // 입구 — 뒷면은 나무 판
      if (back) {
        rect(g, -1, -36, 10, 1, 'rgba(120,80,50,.25)');
        rect(g, 2, -33, 1, 5, 'rgba(120,80,50,.20)');
        rect(g, 6, -33, 1, 5, 'rgba(120,80,50,.20)');
      } else {
        ellipse(g, 4, -32, 3.6, 4.2, '#5a4030');
        rect(g, 1, -32, 7, 5, '#5a4030');
        rect(g, 2, -28, 5, 2, '#f2c1c9');
      }
      // 해먹 (왼쪽 기둥 ~ 오른쪽 기둥 사이)
      rect(g, -5, -17, 8, 2, '#9fb9d6');
      ellipse(g, -1, -14, 4.4, 3, '#a9c5de');
      rect(g, -4, -16, 6, 1, '#c2d6ea');
      line(g, -5, -20, -5, -17, '#c9b48c');
      line(g, 3, -20, 3, -17, '#c9b48c');
      // 맨 위 선반
      rect(g, -14, -53, 19, 4, '#c99a6b');
      rect(g, -14, -53, 19, 1, '#e6bd8e');
      rect(g, -14, -50, 19, 1, '#a3744d');
      // 빈 선반 위 방석
      rect(g, -10, -56, 11, 3, '#a9c5de');
      rect(g, -10, -56, 11, 1, '#c2d6ea');
      rect(g, -10, -54, 11, 1, '#8fa9c6');
    });
  }

  // 3) 아늑한 강아지집 (1×1) — 빨간 지붕 나무집 + 아치 입구 (빈 집)
  function furnDogHouse(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      return sprite('furn:dog_house:' + r, 26, 36, function (g) {
        shadow(g, 8.5, 2.4, 0.22);
        if (r === 3) g.scale(-1, 1);
        // 옆모습 — 한쪽으로 기운 지붕
        rect(g, -7, -17, 14, 15, '#e2b98a');
        rect(g, -7, -17, 14, 1, '#f2d0a4');
        rect(g, 6, -17, 1, 15, '#c99a6b');
        for (let i = 0; i < 3; i++) rect(g, -4 + i * 4, -15, 1, 12, 'rgba(120,80,50,.18)');
        poly(g, [[-10, -17], [1, -29], [10, -17]], '#c96a5a');
        rect(g, -10, -18, 20, 2, '#a94f43');
        line(g, 1, -28, 1, -18, '#e08f7c');
        for (let i = 0; i < 3; i++) rect(g, -1 - i * 2, -24 + i * 3, 5, 1, 'rgba(120,45,38,.30)');
        // 동그란 옆 창
        ellipse(g, 0, -10, 2.6, 2.6, '#f6efe0');
        ellipse(g, 0, -10, 1.6, 1.6, '#7fa8b8');
        rect(g, -8, -1, 3, 1, '#8a5f3f');
        rect(g, 5, -1, 3, 1, '#8a5f3f');
      });
    }
    if (r === 2) {
      return sprite('furn:dog_house:2', 30, 38, function (g) {
        shadow(g, 11, 2.6, 0.22);
        // 뒷면 — 지붕과 나무 벽만
        rect(g, -9, -17, 18, 15, '#d9b182');
        rect(g, -9, -17, 18, 1, '#e8c69a');
        for (let i = 0; i < 4; i++) rect(g, -6 + i * 4, -15, 1, 12, 'rgba(120,80,50,.18)');
        rect(g, -12, -18, 24, 2, '#a94f43');
        poly(g, [[-12, -18], [0, -30], [12, -18]], '#c96a5a');
        poly(g, [[-9, -18], [0, -27], [9, -18]], '#b85a4d');
        line(g, 0, -30, 0, -18, '#e08f7c');
        for (let i = 0; i < 3; i++) rect(g, -5, -23 + i * 2, 10, 1, 'rgba(120,45,38,.28)');
        rect(g, -9, -4, 18, 2, '#a3744d');
        rect(g, -8, -2, 3, 2, '#8a5f3f');
        rect(g, 5, -2, 3, 2, '#8a5f3f');
      });
    }
    return sprite('furn:dog_house:0', 30, 38, function (g) {
      shadow(g, 11, 2.6, 0.22);
      // 벽
      rect(g, -9, -17, 18, 15, '#e2b98a');
      rect(g, -9, -17, 18, 1, '#f2d0a4');
      rect(g, 8, -17, 1, 15, '#c99a6b');
      for (let i = 0; i < 4; i++) rect(g, -6 + i * 4, -15, 1, 12, 'rgba(120,80,50,.18)');
      rect(g, -9, -4, 18, 2, '#c99a6b');
      // 지붕
      poly(g, [[-12, -17], [0, -30], [12, -17]], '#c96a5a');
      rect(g, -12, -18, 24, 2, '#a94f43');
      line(g, 0, -30, 0, -18, '#e08f7c');
      for (let i = 0; i < 3; i++) rect(g, -5 - i, -25 + i * 2, 11 + i * 2, 1, 'rgba(120,45,38,.28)');
      // 뼈다귀 간판
      rect(g, -3, -25, 6, 2, '#fffaf0');
      set(g, -4, -25, '#fffaf0'); set(g, -4, -24, '#fffaf0');
      set(g, 3, -25, '#fffaf0'); set(g, 3, -24, '#fffaf0');
      // 입구
      ellipse(g, 0, -10, 4.5, 4.4, '#4a3426');
      rect(g, -4, -10, 9, 6, '#4a3426');
      // 입구 안 쿠션
      rect(g, -3, -5, 6, 2, '#d98c66');
      // 밥그릇
      rect(g, -8, -3, 4, 2, '#7fa8b8');
      rect(g, -8, -3, 4, 1, '#a9c9d4');
      // 발
      rect(g, -8, -1, 3, 1, '#8a5f3f');
      rect(g, 5, -1, 3, 1, '#8a5f3f');
    });
  }

  // 4) 햄스터 하우스 (1×1) — 투명 케이지 안 챗바퀴·물병·톱밥 (빈 케이지)
  function furnHamsterCage(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      return sprite('furn:hamster_cage:' + r, 24, 36, function (g) {
        shadow(g, 7, 2.2, 0.2);
        if (r === 3) g.scale(-1, 1);
        rect(g, -7, -7, 14, 5, '#bcd9e8');
        rect(g, -7, -7, 14, 1, '#e6f2f6');
        rect(g, -6, -10, 12, 3, '#f5e3b0');
        rect(g, -7, -27, 14, 17, 'rgba(207,235,246,.45)');
        rect(g, -7, -27, 1, 17, '#a6c9d8');
        rect(g, 6, -27, 1, 17, '#a6c9d8');
        rect(g, -7, -27, 14, 1, '#e6f2f6');
        rect(g, -5, -25, 1, 12, 'rgba(255,255,255,.7)');
        rect(g, -2, -30, 4, 2, '#c9dde6');
        // 바퀴 옆모습
        poly(g, [[-3, -7], [0, -11], [1, -11], [-1, -7]], '#d98c66');
        poly(g, [[3, -7], [1, -11], [0, -11], [2, -7]], '#d98c66');
        ellipse(g, 0, -17, 4.5, 5.8, '#f2b05a');
        ellipse(g, 0, -17, 3.2, 4.4, '#fbe9c6');
        line(g, 0, -21, 0, -13, '#e09a48');
        line(g, -3, -17, 3, -17, '#e09a48');
        // 물병
        rect(g, 3, -25, 3, 6, 'rgba(207,235,246,.9)');
        rect(g, 3, -22, 3, 3, '#8cc7e2');
      });
    }
    const back = r === 2;
    return sprite('furn:hamster_cage:' + r, 28, 36, function (g) {
      shadow(g, 9, 2.2, 0.2);
      // 바닥 트레이
      rect(g, -10, -7, 20, 5, '#bcd9e8');
      rect(g, -10, -7, 20, 1, '#e6f2f6');
      rect(g, -9, -2, 18, 1, '#9fc4d4');
      // 톱밥 깔개
      rect(g, -9, -10, 18, 3, '#f5e3b0');
      rect(g, -9, -10, 18, 1, '#fbf0cc');
      for (let i = 0; i < 4; i++) rect(g, -7 + i * 4, -9, 2, 1, '#e3cc92');
      // 투명 케이지 벽
      rect(g, -10, -27, 20, 17, 'rgba(207,235,246,.45)');
      rect(g, -10, -27, 1, 17, '#a6c9d8');
      rect(g, 9, -27, 1, 17, '#a6c9d8');
      rect(g, -10, -27, 20, 1, '#e6f2f6');
      rect(g, -8, -25, 1, 12, 'rgba(255,255,255,.75)');
      rect(g, -6, -25, 1, 8, 'rgba(255,255,255,.55)');
      // 뚜껑 손잡이
      rect(g, -3, -29, 6, 2, '#c9dde6');
      rect(g, -2, -28, 4, 1, 'rgba(255,255,255,.8)');
      // 챗바퀴
      const wx = back ? 4 : -2;
      const wy = -17;
      poly(g, [[wx - 4, -7], [wx - 1, -11], [wx, -11], [wx - 2, -7]], '#d98c66');
      poly(g, [[wx + 4, -7], [wx + 1, -11], [wx, -11], [wx + 2, -7]], '#d98c66');
      ellipse(g, wx, wy, 5.8, 5.8, '#f2b05a');
      ellipse(g, wx, wy, 4.4, 4.4, '#fbe9c6');
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        line(g, wx + Math.round(Math.cos(a) * 1.5), wy + Math.round(Math.sin(a) * 1.5),
          wx + Math.round(Math.cos(a) * 4), wy + Math.round(Math.sin(a) * 4), '#e09a48');
      }
      ellipse(g, wx, wy, 1.4, 1.4, '#d98c66');
      // 물병 (오른쪽 벽)
      rect(g, 7, -25, 3, 7, 'rgba(207,235,246,.9)');
      rect(g, 7, -22, 3, 4, '#8cc7e2');
      rect(g, 6, -26, 5, 2, '#f2a8bd');
      rect(g, 8, -18, 1, 3, '#c9d6de');
    });
  }

  // 5) 토끼 하우스 (2×1) — 세이지 지붕, 철망, 건초 (빈 집)
  function furnRabbitHutch(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      return sprite('furn:rabbit_hutch:' + r, 30, 48, function (g) {
        shadow(g, 9.5, 2.6, 0.2);
        if (r === 3) g.scale(-1, 1);
        rect(g, -9, -40, 18, 4, '#8fb98a');
        rect(g, -9, -40, 18, 1, '#b2d6ab');
        rect(g, -8, -36, 16, 30, '#e8cfa8');
        rect(g, -8, -36, 1, 30, '#fbf0d8');
        rect(g, 7, -36, 1, 30, '#c9ab82');
        for (let y = -33; y < -10; y += 5) rect(g, -7, y, 14, 1, 'rgba(111,74,50,.42)');
        for (let x = -6; x < 7; x += 4) rect(g, x, -34, 1, 22, 'rgba(111,74,50,.42)');
        rect(g, -7, -9, 14, 3, '#f2d98a');
        rect(g, -7, -9, 14, 1, '#fbe9b4');
        for (let i = 0; i < 4; i++) rect(g, -5 + i * 3, -11, 1, 2, '#e3c96e');
        // 바닥·다리
        rect(g, -10, -6, 20, 4, '#c99a6b');
        rect(g, -10, -6, 20, 1, '#e6bd8e');
        rect(g, -10, -3, 20, 1, '#a3744d');
        rect(g, -9, -2, 3, 2, '#8a5f3f');
        rect(g, 6, -2, 3, 2, '#8a5f3f');
      });
    }
    if (r === 2) {
      return sprite('furn:rabbit_hutch:2', 48, 40, function (g) {
        shadow(g, 19, 2.8, 0.22);
        // 뒷면 — 널판 벽과 세이지 지붕
        rect(g, -20, -32, 40, 4, '#8fb98a');
        rect(g, -20, -32, 40, 1, '#b2d6ab');
        rect(g, -20, -29, 40, 1, '#6f9a6c');
        for (let x = -16; x < 18; x += 6) rect(g, x, -31, 1, 2, 'rgba(80,120,78,.35)');
        rect(g, -19, -28, 38, 19, '#c99a6b');
        rect(g, -19, -28, 38, 1, '#d9b182');
        for (let x = -14; x < 17; x += 6) rect(g, x, -26, 1, 16, 'rgba(111,74,50,.22)');
        rect(g, -19, -10, 38, 2, '#a3744d');
        rect(g, -20, -9, 40, 4, '#c99a6b');
        rect(g, -20, -9, 40, 1, '#e6bd8e');
        rect(g, -20, -6, 40, 1, '#a3744d');
        rect(g, -19, -5, 4, 5, '#8a5f3f');
        rect(g, 15, -5, 4, 5, '#8a5f3f');
      });
    }
    return sprite('furn:rabbit_hutch:0', 48, 40, function (g) {
      shadow(g, 19, 2.8, 0.22);
      // 세이지 지붕
      rect(g, -21, -32, 42, 4, '#8fb98a');
      rect(g, -21, -32, 42, 1, '#b2d6ab');
      rect(g, -21, -29, 42, 1, '#6f9a6c');
      for (let x = -17; x < 19; x += 6) rect(g, x, -31, 1, 2, 'rgba(80,120,78,.35)');
      // 안쪽 벽
      rect(g, -19, -28, 38, 19, '#e8cfa8');
      rect(g, -19, -28, 38, 1, '#fbf0d8');
      // 왼쪽 잠자는 칸 — 아치 입구와 건초
      rect(g, -18, -25, 14, 16, '#5f4332');
      ellipse(g, -11, -25, 7, 3.6, '#5f4332');
      rect(g, -17, -12, 12, 3, '#f2d98a');
      rect(g, -17, -12, 12, 1, '#fbe9b4');
      // 가운데 기둥
      rect(g, -4, -28, 2, 19, '#c99a6b');
      rect(g, -4, -28, 1, 19, '#e6bd8e');
      // 오른쪽 철망 칸 — 건초
      rect(g, -1, -28, 19, 19, '#d9b98c');
      rect(g, -1, -27, 19, 1, 'rgba(120,80,50,.25)');
      rect(g, 0, -12, 17, 3, '#f2d98a');
      rect(g, 0, -12, 17, 1, '#fbe9b4');
      for (let i = 0; i < 5; i++) rect(g, 1 + i * 3, -14, 1, 3, '#e3c96e');
      // 철망 기둥
      for (let x = 1; x < 19; x += 4) rect(g, x, -28, 1, 18, 'rgba(111,74,50,.40)');
      // 바닥 선반과 다리
      rect(g, -20, -10, 40, 4, '#c99a6b');
      rect(g, -20, -10, 40, 1, '#e6bd8e');
      rect(g, -20, -7, 40, 1, '#a3744d');
      rect(g, -19, -6, 4, 6, '#8a5f3f');
      rect(g, -19, -6, 1, 6, '#a3744d');
      rect(g, 15, -6, 4, 6, '#8a5f3f');
      rect(g, 18, -6, 1, 6, '#6f4a32');
    });
  }

  // 6) 빈티지 오디오 (2×1) — 우드 턴테이블과 스피커 두 개
  function furnRetroAudio(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      return sprite('furn:retro_audio:' + r, 30, 54, function (g) {
        shadow(g, 9, 2.6, 0.2);
        if (r === 3) g.scale(-1, 1);
        // 세로로 선 오디오 (1×2) — 위아래 스피커, 가운데 턴테이블
        rect(g, -9, -46, 18, 3, '#d8af83');
        rect(g, -9, -46, 18, 1, '#e8c99a');
        rect(g, -8, -43, 16, 37, '#b08356');
        rect(g, -8, -43, 1, 37, '#c99a6b');
        rect(g, 7, -43, 1, 37, '#8a5f3f');
        // 위쪽 스피커
        rect(g, -6, -40, 12, 10, '#8a5f3f');
        rect(g, -6, -40, 12, 1, '#a3744d');
        ellipse(g, 0, -35, 3.6, 3.6, '#4a4038');
        ellipse(g, 0, -35, 2.4, 2.4, '#3a332d');
        ellipse(g, 0, -35, 1.2, 1.2, '#c9b48c');
        // 가운데 턴테이블
        rect(g, -6, -27, 12, 12, '#7a5138');
        rect(g, -5, -26, 10, 10, '#e8dcc8');
        ellipse(g, -0.5, -21, 4, 3.8, '#3a3632');
        ellipse(g, -0.5, -21, 2.6, 2.4, '#55504a');
        ellipse(g, -0.5, -21, 1.4, 1.2, '#e8a25c');
        set(g, 0, -21, '#fbf7ee');
        line(g, 3, -25, 1, -22, '#c9c2b4');
        set(g, 3, -25, '#8a5f3f');
        // 아래쪽 스피커
        rect(g, -6, -13, 12, 8, '#8a5f3f');
        rect(g, -6, -13, 12, 1, '#a3744d');
        ellipse(g, 0, -9, 3, 3, '#4a4038');
        ellipse(g, 0, -9, 1.8, 1.8, '#c9b48c');
        // 다리
        rect(g, -7, -6, 3, 5, '#8a5f3f');
        rect(g, 4, -6, 3, 5, '#8a5f3f');
        rect(g, -7, -2, 3, 1, '#c9922f');
        rect(g, 4, -2, 3, 1, '#c9922f');
      });
    }
    if (r === 2) {
      return sprite('furn:retro_audio:2', 48, 38, function (g) {
        shadow(g, 18, 2.8, 0.22);
        // 뒷면 — 원목 판과 환기구, 스피커 뒤
        rect(g, -19, -20, 38, 3, '#c99a6b');
        rect(g, -19, -20, 38, 1, '#e0b585');
        rect(g, -18, -17, 36, 13, '#a9793f');
        for (let x = -13; x < 14; x += 7) rect(g, x, -15, 1, 9, 'rgba(111,74,50,.25)');
        rect(g, -13, -25, 10, 10, '#8a5f3f');
        rect(g, -13, -25, 10, 1, '#a3744d');
        rect(g, 3, -25, 10, 10, '#8a5f3f');
        rect(g, 3, -25, 10, 1, '#a3744d');
        rect(g, -8, -29, 16, 9, '#7a5138');
        rect(g, -8, -29, 16, 1, '#a3744d');
        for (let i = 0; i < 4; i++) rect(g, -6, -27 + i * 2, 12, 1, 'rgba(60,40,24,.35)');
        line(g, 10, -14, 13, -8, '#55504a');
        line(g, 13, -8, 11, -4, '#55504a');
        rect(g, -17, -6, 3, 6, '#8a5f3f');
        rect(g, 14, -6, 3, 6, '#8a5f3f');
      });
    }
    return sprite('furn:retro_audio:0', 48, 38, function (g) {
      shadow(g, 18, 2.8, 0.22);
      // 콘솔 캐비닛
      rect(g, -18, -18, 36, 13, '#b08356');
      rect(g, -19, -20, 38, 3, '#d8af83');
      rect(g, -19, -20, 38, 1, '#e8c99a');
      for (let x = -12; x < 14; x += 8) rect(g, x, -15, 1, 8, 'rgba(111,74,50,.22)');
      rect(g, -18, -6, 36, 1, '#8a5f3f');
      // 다리
      poly(g, [[-17, -5], [-13, -5], [-15, 0], [-18, 0]], '#8a5f3f');
      poly(g, [[13, -5], [17, -5], [18, 0], [15, 0]], '#8a5f3f');
      rect(g, -17, -2, 3, 1, '#c9922f');
      rect(g, 15, -2, 3, 1, '#c9922f');
      // 왼쪽 스피커
      rect(g, -17, -30, 10, 10, '#8a5f3f');
      rect(g, -17, -30, 10, 1, '#a3744d');
      rect(g, -17, -30, 1, 10, '#a3744d');
      ellipse(g, -12, -25, 3.4, 3.4, '#4a4038');
      ellipse(g, -12, -25, 2.2, 2.2, '#3a332d');
      ellipse(g, -12, -25, 1, 1, '#e8dcc8');
      set(g, -13, -28, '#c9b48c'); set(g, -11, -28, '#c9b48c');
      // 오른쪽 스피커
      rect(g, 7, -30, 10, 10, '#8a5f3f');
      rect(g, 7, -30, 10, 1, '#a3744d');
      rect(g, 16, -30, 1, 10, '#6f4a32');
      ellipse(g, 12, -25, 3.4, 3.4, '#4a4038');
      ellipse(g, 12, -25, 2.2, 2.2, '#3a332d');
      ellipse(g, 12, -25, 1, 1, '#e8dcc8');
      set(g, 11, -28, '#c9b48c'); set(g, 13, -28, '#c9b48c');
      // 가운데 턴테이블
      rect(g, -6, -28, 12, 11, '#7a5138');
      rect(g, -6, -28, 12, 1, '#a3744d');
      rect(g, -5, -26, 10, 8, '#e8dcc8');
      ellipse(g, -1, -22, 3.8, 3.2, '#3a3632');
      ellipse(g, -1, -22, 2.4, 2, '#55504a');
      ellipse(g, -1, -22, 1.2, 1, '#e8a25c');
      set(g, -1, -22, '#fbf7ee');
      // 바늘 (톤암)
      line(g, 3, -26, 1, -23, '#c9c2b4');
      set(g, 3, -26, '#8a5f3f');
      set(g, 4, -26, '#e8dcc8');
      // 작은 전원 불빛
      set(g, 4, -18, '#e4715a');
      rect(g, -18, -2, 3, 1, '#8a5f3f');
    });
  }

  // 7) 벽난로 (2×1) — 붉은 벽돌 아치와 활활 타오르는 장작불
  function furnFireplace(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      return sprite('furn:fireplace:' + r, 34, 50, function (g) {
        shadow(g, 10, 2.8, 0.24);
        if (r === 3) g.scale(-1, 1);
        // 세로로 선 벽난로 (1×2) — 벽돌 기둥과 장작불 옆면
        rect(g, -8, -4, 16, 4, '#cfc7b4');
        rect(g, -8, -4, 16, 1, '#e6decb');
        rect(g, -7, -36, 14, 32, '#b9755a');
        rect(g, -7, -36, 1, 32, '#c98a6e');
        for (let y = -32; y < -4; y += 5) rect(g, -7, y, 14, 1, 'rgba(240,205,185,.45)');
        for (let i = 0; i < 6; i++) rect(g, i % 2 ? -3 : 1, -35 + i * 5, 1, 4, 'rgba(240,205,185,.35)');
        // 선반
        rect(g, -11, -39, 22, 3, '#8a5f3f');
        rect(g, -11, -39, 22, 1, '#c99a6b');
        rect(g, -11, -36, 22, 1, '#6f4a32');
        // 옆으로 보이는 아치 불구멍
        ellipse(g, 1, -16, 4.4, 6, '#2a1c17');
        rect(g, -3, -16, 8, 9, '#2a1c17');
        // 불꽃
        poly(g, [[1, -22], [4, -16], [3, -11], [0, -11], [-2, -15]], '#d9532f');
        poly(g, [[1, -19], [3, -15], [2, -11], [0, -12]], '#f28a3a');
        rect(g, 1, -16, 2, 4, '#f7d96a');
        rect(g, 1, -4, 4, 2, '#6b4630');
        rect(g, 1, -4, 4, 1, '#8a5f3f');
        // 촛불
        rect(g, -8, -44, 2, 5, '#f4f0e7');
        set(g, -8, -46, '#f7d96a'); set(g, -7, -45, '#f28a3a');
      });
    }
    if (r === 2) {
      return sprite('furn:fireplace:2', 52, 48, function (g) {
        shadow(g, 19, 3, 0.22);
        // 뒷면 — 굴뚝 벽돌
        rect(g, -21, -4, 42, 4, '#cfc7b4');
        rect(g, -21, -4, 42, 1, '#e6decb');
        rect(g, -18, -34, 36, 30, '#a8654f');
        rect(g, -18, -34, 36, 1, '#bd7c64');
        for (let y = -30; y < -4; y += 5) rect(g, -18, y, 36, 1, 'rgba(240,205,185,.40)');
        for (let i = 0; i < 6; i++) {
          for (let x = -13; x < 16; x += 10) rect(g, x + (i % 2 ? 5 : 0), -33 + i * 5, 1, 4, 'rgba(240,205,185,.32)');
        }
        rect(g, -21, -36, 42, 4, '#8a5f3f');
        rect(g, -21, -36, 42, 1, '#c99a6b');
        rect(g, -21, -33, 42, 1, '#6f4a32');
      });
    }
    return sprite('furn:fireplace:0', 52, 50, function (g) {
      shadow(g, 19, 3, 0.24);
      // 화덕 받침 돌
      rect(g, -21, -4, 42, 4, '#cfc7b4');
      rect(g, -21, -4, 42, 1, '#e6decb');
      rect(g, -21, -1, 42, 1, '#b8b09c');
      for (let x = -16; x < 18; x += 8) rect(g, x, -3, 1, 2, 'rgba(120,110,95,.30)');
      // 벽돌 몸체
      rect(g, -18, -34, 36, 30, '#b9755a');
      rect(g, -18, -34, 36, 1, '#cf8c70');
      rect(g, 16, -34, 2, 30, '#9f6049');
      for (let y = -30; y < -4; y += 5) rect(g, -18, y, 36, 1, 'rgba(240,205,185,.42)');
      for (let i = 0; i < 6; i++) {
        for (let x = -14; x < 16; x += 9) rect(g, x + (i % 2 ? 4 : 0), -33 + i * 5, 1, 4, 'rgba(240,205,185,.34)');
      }
      // 아치 불구멍
      rect(g, -11, -24, 22, 20, '#2a1c17');
      ellipse(g, 0, -24, 11, 5, '#2a1c17');
      rect(g, -12, -20, 2, 16, '#d99a7c');
      rect(g, 10, -20, 2, 16, '#d99a7c');
      // 안쪽 붉은 빛
      ellipse(g, 0, -10, 8, 6, '#4a2418');
      // 장작
      rect(g, -8, -7, 16, 3, '#6b4630');
      rect(g, -8, -7, 16, 1, '#8a5f3f');
      rect(g, -6, -9, 12, 2, '#7a5138');
      rect(g, -6, -9, 12, 1, '#9a6f4a');
      set(g, -8, -5, '#3f2a1e'); set(g, 7, -5, '#3f2a1e');
      // 불꽃
      poly(g, [[0, -25], [7, -14], [6, -6], [-6, -6], [-7, -14]], '#d9532f');
      poly(g, [[0, -21], [5, -13], [4, -6], [-4, -6], [-5, -13]], '#f28a3a');
      poly(g, [[0, -18], [3, -11], [2, -6], [-2, -6], [-3, -11]], '#f7d96a');
      rect(g, -1, -11, 2, 5, '#fff3b8');
      set(g, -3, -20, '#f7d96a'); set(g, 4, -22, '#f28a3a'); set(g, 2, -26, '#f7d96a');
      // 나무 선반
      rect(g, -21, -36, 42, 4, '#8a5f3f');
      rect(g, -21, -36, 42, 1, '#c99a6b');
      rect(g, -21, -33, 42, 1, '#6f4a32');
      // 선반 위 장식 — 왼쪽 촛대, 가운데 작은 시계, 오른쪽 화분
      rect(g, -17, -41, 2, 5, '#f4f0e7');
      set(g, -17, -43, '#f7d96a'); set(g, -16, -42, '#f28a3a');
      rect(g, -18, -37, 4, 1, '#c9922f');
      ellipse(g, 0, -40, 3.4, 3.4, '#c99a6b');
      ellipse(g, 0, -40, 2.4, 2.4, '#f4efe0');
      line(g, 0, -40, 0, -42, '#5a3a28');
      line(g, 0, -40, 2, -40, '#5a3a28');
      rect(g, 14, -41, 5, 5, '#c47a58');
      rect(g, 14, -41, 5, 1, '#e0a080');
      ellipse(g, 16, -44, 3.2, 2.6, '#5f9e5a');
      ellipse(g, 15, -45, 1.8, 1.6, '#6cbb6e');
      set(g, 18, -45, '#7fbf6f');
    });
  }

  // 8) 업라이트 피아노 (2×1) — 원목 피아노와 포근한 의자
  function furnUprightPiano(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      return sprite('furn:upright_piano:' + r, 32, 60, function (g) {
        shadow(g, 10, 2.8, 0.22);
        if (r === 3) g.scale(-1, 1);
        // 세로로 선 피아노 (1×2)
        rect(g, -9, -53, 19, 3, '#a3744d');
        rect(g, -9, -53, 19, 1, '#c99a6b');
        rect(g, -8, -50, 17, 35, '#7a5138');
        rect(g, -8, -50, 1, 35, '#8a5f3f');
        rect(g, 8, -50, 1, 35, '#5a3a28');
        rect(g, -6, -48, 13, 22, '#6b4630');
        rect(g, -5, -46, 11, 18, '#5f3f2c');
        // 악보
        rect(g, -4, -44, 8, 9, '#fbf7ee');
        for (let i = 0; i < 3; i++) rect(g, -3, -42 + i * 3, 6, 1, 'rgba(160,150,130,.55)');
        set(g, -1, -40, '#3a2f28'); set(g, 2, -37, '#3a2f28');
        // 건반 (오른쪽으로 내민)
        rect(g, 9, -25, 5, 11, '#5a3a28');
        rect(g, 9, -24, 4, 9, '#fbf7ee');
        for (let i = 0; i < 3; i++) rect(g, 10, -22 + i * 3, 3, 1, 'rgba(160,150,130,.55)');
        rect(g, 12, -24, 1, 9, '#e8e2d4');
        // 다리
        rect(g, -8, -15, 3, 12, '#6b4630');
        rect(g, 6, -15, 3, 12, '#6b4630');
        rect(g, -8, -4, 3, 3, '#5a3a28');
        rect(g, 6, -4, 3, 3, '#5a3a28');
        // 의자 (아래 가운데)
        rect(g, -9, -11, 16, 4, '#c9857a');
        rect(g, -9, -11, 16, 1, '#e0a294');
        rect(g, -9, -7, 16, 2, '#6b4630');
        rect(g, -8, -5, 2, 5, '#5a3a28');
        rect(g, 4, -5, 2, 5, '#5a3a28');
      });
    }
    if (r === 2) {
      return sprite('furn:upright_piano:2', 50, 54, function (g) {
        shadow(g, 19, 3, 0.22);
        // 뒷면 — 원목 뒤판과 지지대
        rect(g, -19, -46, 38, 3, '#a3744d');
        rect(g, -19, -46, 38, 1, '#c99a6b');
        rect(g, -18, -43, 36, 34, '#6b4630');
        rect(g, -18, -43, 1, 34, '#7a5138');
        rect(g, 17, -43, 1, 34, '#4f3322');
        rect(g, -15, -40, 30, 28, '#5f3f2c');
        for (let x = -10; x < 12; x += 6) rect(g, x, -38, 1, 24, 'rgba(40,26,16,.30)');
        rect(g, -15, -13, 30, 1, 'rgba(40,26,16,.35)');
        // 다리
        rect(g, -18, -9, 4, 9, '#5a3a28');
        rect(g, 14, -9, 4, 9, '#5a3a28');
        rect(g, -18, -2, 4, 2, '#4f3322');
        rect(g, 14, -2, 4, 2, '#4f3322');
      });
    }
    return sprite('furn:upright_piano:0', 50, 56, function (g) {
      shadow(g, 19, 3, 0.24);
      // 상판
      rect(g, -19, -46, 38, 3, '#a3744d');
      rect(g, -19, -46, 38, 1, '#c99a6b');
      // 몸통
      rect(g, -18, -43, 36, 30, '#7a5138');
      rect(g, -18, -43, 1, 30, '#8a5f3f');
      rect(g, 17, -43, 1, 30, '#5a3a28');
      rect(g, -15, -40, 30, 20, '#6b4630');
      rect(g, -15, -40, 30, 1, '#5f3f2c');
      rect(g, -15, -21, 30, 1, '#8a5f3f');
      // 악보대와 악보
      rect(g, -11, -37, 22, 11, '#5a3a28');
      rect(g, -10, -36, 20, 9, '#fbf7ee');
      for (let i = 0; i < 3; i++) rect(g, -8, -34 + i * 3, 16, 1, 'rgba(160,150,130,.55)');
      set(g, -5, -32, '#3a2f28'); set(g, -4, -31, '#3a2f28'); set(g, -5, -30, '#3a2f28');
      set(g, 2, -29, '#3a2f28'); set(g, 3, -28, '#3a2f28'); set(g, 2, -27, '#3a2f28');
      set(g, 6, -32, '#3a2f28'); set(g, 7, -31, '#3a2f28');
      // 건반 뚜껑과 건반
      rect(g, -17, -20, 34, 3, '#5a3a28');
      rect(g, -17, -20, 34, 1, '#8a5f3f');
      rect(g, -16, -17, 32, 5, '#fbf7ee');
      for (let i = 0; i < 10; i++) {
        const kx = -16 + i * 3;
        rect(g, kx, -17, 1, 5, '#d9d2c2');
        if ([0, 1, 3, 4, 5, 7, 8].indexOf(i) !== -1) rect(g, kx + 2, -18, 1, 3, '#3a2f28');
      }
      rect(g, -17, -12, 34, 2, '#6b4630');
      // 앞다리
      rect(g, -18, -10, 3, 10, '#6b4630');
      rect(g, -18, -10, 1, 10, '#8a5f3f');
      rect(g, 15, -10, 3, 10, '#6b4630');
      rect(g, 17, -10, 1, 10, '#4f3322');
      // 의자 (가운데 앞)
      rect(g, -9, -11, 18, 4, '#c9857a');
      rect(g, -9, -11, 18, 1, '#e0a294');
      rect(g, -9, -7, 18, 2, '#6b4630');
      rect(g, -8, -5, 2, 5, '#5a3a28');
      rect(g, 6, -5, 2, 5, '#5a3a28');
      // 상판 위 소품 — 작은 액자와 화분
      rect(g, -15, -51, 6, 5, '#c99a6b');
      rect(g, -14, -50, 4, 3, '#f4efe0');
      set(g, -12, -49, '#5f9e5a');
      rect(g, 10, -49, 4, 3, '#c47a58');
      ellipse(g, 12, -51, 2.2, 1.8, '#5f9e5a');
    });
  }

  // 9) 커다란 곰인형 (1×1) — 리본을 목에 두른 포근한 갈색 곰
  function furnGiantTeddy(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      return sprite('furn:giant_teddy:' + r, 26, 36, function (g) {
        shadow(g, 8, 2.4, 0.22);
        if (r === 3) g.scale(-1, 1);
        // 옆모습 곰인형 — 오른쪽 보기
        ellipse(g, -1, -12, 6.6, 8.6, '#c98f5a');
        ellipse(g, 1, -12, 3.6, 5.6, '#e8c9a0');
        ellipse(g, 0, -4, 4.2, 3.8, '#b98052');
        ellipse(g, 2, -4, 2.2, 2, '#e8c9a0');
        ellipse(g, 3, -14, 3.2, 4.4, '#b98052');
        ellipse(g, 1, -23, 6.2, 5.6, '#c98f5a');
        ellipse(g, -4, -27, 2.4, 2.4, '#b98052');
        ellipse(g, 6, -22, 2.8, 2.2, '#f0d9b5');
        set(g, 8, -23, '#5a3a2a');
        set(g, 4, -24, '#3a2f28');
        set(g, 5, -25, 'rgba(255,255,255,.6)');
        rect(g, 0, -18, 6, 2, '#d98c8c');
        poly(g, [[0, -18], [-3, -20], [-3, -16]], '#d98c8c');
        set(g, 2, -17, '#b96f6f');
      });
    }
    if (r === 2) {
      return sprite('furn:giant_teddy:2', 28, 36, function (g) {
        shadow(g, 9, 2.4, 0.22);
        // 뒷모습
        ellipse(g, -5, -5, 4, 4, '#b98052');
        ellipse(g, 5, -5, 4, 4, '#b98052');
        ellipse(g, 0, -12, 7.5, 9, '#c98f5a');
        ellipse(g, -8, -14, 3.2, 4.6, '#b98052');
        ellipse(g, 8, -14, 3.2, 4.6, '#b98052');
        ellipse(g, 0, -23, 7, 6, '#c98f5a');
        ellipse(g, -6, -28, 2.6, 2.6, '#b98052');
        ellipse(g, 6, -28, 2.6, 2.6, '#b98052');
        ellipse(g, -6, -28, 1.2, 1.2, '#e0a294');
        ellipse(g, 6, -28, 1.2, 1.2, '#e0a294');
        // 목 뒤 리본 매듭
        rect(g, -4, -18, 8, 2, '#d98c8c');
        rect(g, -1, -19, 2, 4, '#b96f6f');
        // 꼬리
        ellipse(g, 0, -6, 2.2, 2.2, '#e8c9a0');
      });
    }
    return sprite('furn:giant_teddy:0', 28, 36, function (g) {
      shadow(g, 9, 2.4, 0.22);
      // 다리
      ellipse(g, -5, -5, 4.2, 3.8, '#b98052');
      ellipse(g, 5, -5, 4.2, 3.8, '#b98052');
      ellipse(g, -5, -4.4, 2.2, 1.8, '#e8c9a0');
      ellipse(g, 5, -4.4, 2.2, 1.8, '#e8c9a0');
      // 몸통과 배
      ellipse(g, 0, -12, 7.5, 9, '#c98f5a');
      ellipse(g, 0, -11, 4.8, 6, '#e8c9a0');
      for (let i = 0; i < 3; i++) rect(g, -2, -13 + i * 2, 4, 1, 'rgba(180,140,90,.35)');
      // 팔
      ellipse(g, -8, -14, 3.2, 4.6, '#b98052');
      ellipse(g, 8, -14, 3.2, 4.6, '#b98052');
      ellipse(g, -8, -12, 1.6, 2, '#e8c9a0');
      ellipse(g, 8, -12, 1.6, 2, '#e8c9a0');
      // 머리와 귀
      ellipse(g, 0, -23, 7, 6, '#c98f5a');
      ellipse(g, -6, -28, 2.6, 2.6, '#b98052');
      ellipse(g, 6, -28, 2.6, 2.6, '#b98052');
      ellipse(g, -6, -28, 1.2, 1.2, '#e8b8a0');
      ellipse(g, 6, -28, 1.2, 1.2, '#e8b8a0');
      // 얼굴
      ellipse(g, 0, -21, 3.4, 2.6, '#f0d9b5');
      rect(g, -1, -22, 2, 1, '#5a3a2a');
      set(g, 0, -21, '#5a3a2a');
      set(g, -1, -20, '#5a3a2a'); set(g, 1, -20, '#5a3a2a');
      set(g, -3, -24, '#3a2f28'); set(g, 3, -24, '#3a2f28');
      set(g, -4, -25, 'rgba(255,255,255,.6)'); set(g, 2, -25, 'rgba(255,255,255,.6)');
      // 목 리본
      rect(g, -4, -18, 8, 2, '#d98c8c');
      poly(g, [[-4, -18], [-7, -20], [-7, -16]], '#d98c8c');
      poly(g, [[4, -18], [7, -20], [7, -16]], '#d98c8c');
      rect(g, -1, -19, 2, 3, '#b96f6f');
    });
  }

  // 10) 하얀 세라믹 욕조 (2×1) — 거품과 따뜻한 물, 금빛 수전
  function furnCeramicBathtub(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      return sprite('furn:ceramic_bathtub:' + r, 32, 56, function (g) {
        shadow(g, 10, 2.6, 0.22);
        if (r === 3) g.scale(-1, 1);
        // 세로로 놓인 욕조 (1×2)
        rect(g, -7, -6, 4, 5, '#c9922f');
        rect(g, -7, -6, 1, 5, '#e8c06a');
        rect(g, 3, -6, 4, 5, '#c9922f');
        rect(g, 6, -6, 1, 5, '#8f6a20');
        ellipse(g, 0, -25, 9, 18, '#e9f1f5');
        ellipse(g, 0, -26, 8, 16, '#fbfdfe');
        ellipse(g, 0, -26, 6.6, 13.5, '#bfe3ef');
        ellipse(g, 0, -28, 5.2, 10, '#d4eef6');
        [[-3, -35, 2.2], [2, -32, 1.8], [-2, -28, 2], [3, -23, 1.8], [-3, -19, 2.2], [1, -15, 1.8], [3, -38, 1.4], [-4, -14, 1.4]].forEach(function (b) {
          ellipse(g, b[0], b[1], b[2], b[2] * 0.85, '#ffffff');
          set(g, b[0] - 1, b[1] - 1, '#e6f2f6');
        });
        // 수전 (위쪽 림에 바짝 붙여 오른쪽에서 욕조 안쪽(왼쪽)으로 물을 틀어요)
        rect(g, 4, -38, 4, 2, '#c9922f');
        rect(g, 4, -38, 4, 1, '#e8c06a');
        rect(g, 5, -46, 2, 9, '#c9922f');
        rect(g, 5, -46, 1, 9, '#e8c06a');
        rect(g, 0, -47, 6, 2, '#c9922f');
        rect(g, 0, -47, 6, 1, '#e8c06a');
        rect(g, 0, -47, 2, 4, '#c9922f');
        rect(g, 0, -47, 1, 4, '#e8c06a');
        rect(g, 7, -48, 3, 2, '#c9922f');
        rect(g, 7, -48, 3, 1, '#e8c06a');
        set(g, 10, -48, '#e8c06a');
        // 수전에서 떨어지는 물줄기
        set(g, 0, -42, '#d4eef6'); set(g, 0, -41, '#bfe3ef'); set(g, 0, -40, '#d4eef6');
        // 김
        set(g, -5, -44, 'rgba(255,255,255,.6)'); set(g, -4, -47, 'rgba(255,255,255,.5)');
      });
    }
    if (r === 2) {
      return sprite('furn:ceramic_bathtub:2', 52, 40, function (g) {
        shadow(g, 20, 3, 0.22);
        // 발
        rect(g, -17, -5, 4, 4, '#c9922f');
        rect(g, 13, -5, 4, 4, '#c9922f');
        // 몸통 (뒤)
        rect(g, -19, -24, 38, 18, '#f4f8fa');
        ellipse(g, 0, -8, 19, 4, '#e3edf2');
        ellipse(g, 0, -24, 20, 4.5, '#ffffff');
        ellipse(g, 0, -24, 15, 3, '#cfeaf2');
        [[-9, -25, 2.4], [-2, -26, 2.2], [5, -25, 2.6], [11, -25, 1.8]].forEach(function (b) {
          ellipse(g, b[0], b[1], b[2], b[2] * 0.8, '#ffffff');
        });
        rect(g, -18, -22, 1, 14, '#dbe7ee');
        rect(g, 17, -22, 1, 14, '#dbe7ee');
        rect(g, -14, -16, 28, 1, 'rgba(190,210,220,.5)');
        rect(g, -1, -6, 2, 2, '#c9d6de');
        // 180도 회전(뒷면) — 왼쪽 림에 붙은 금빛 수전이 욕조 안쪽(오른쪽)으로 물을 틀어요
        rect(g, -19, -26, 4, 2, '#c9922f');
        rect(g, -19, -26, 4, 1, '#e8c06a');
        rect(g, -19, -33, 2, 8, '#c9922f');
        rect(g, -19, -33, 1, 8, '#e8c06a');
        rect(g, -18, -34, 8, 2, '#c9922f');
        rect(g, -18, -34, 8, 1, '#e8c06a');
        rect(g, -11, -34, 2, 4, '#c9922f');
        rect(g, -11, -34, 1, 4, '#e8c06a');
        rect(g, -21, -35, 3, 2, '#c9922f');
        rect(g, -21, -35, 3, 1, '#e8c06a');
        set(g, -22, -35, '#e8c06a');
        set(g, -11, -29, '#d4eef6'); set(g, -11, -28, '#bfe3ef'); set(g, -11, -27, '#d4eef6');
      });
    }
    return sprite('furn:ceramic_bathtub:0', 52, 40, function (g) {
      shadow(g, 20, 3, 0.22);
      // 금빛 발
      rect(g, -17, -5, 4, 5, '#c9922f');
      rect(g, -17, -5, 1, 5, '#e8c06a');
      rect(g, 13, -5, 4, 5, '#c9922f');
      rect(g, 16, -5, 1, 5, '#8f6a20');
      // 욕조 몸통
      rect(g, -19, -24, 38, 18, '#f4f8fa');
      ellipse(g, 0, -8, 19, 4, '#e3edf2');
      ellipse(g, 0, -24, 20, 4.5, '#ffffff');
      rect(g, -18, -22, 1, 14, '#dbe7ee');
      rect(g, 17, -22, 1, 14, '#dbe7ee');
      rect(g, -14, -19, 22, 1, 'rgba(255,255,255,.95)');
      // 물
      ellipse(g, 0, -24, 15.5, 3.1, '#bfe3ef');
      ellipse(g, 0, -24.5, 12, 2, '#d4eef6');
      // 거품 (물 위와 가장자리에 몽글몽글)
      [[-10, -25, 2.6], [-4, -26, 2.4], [3, -25.5, 2.8], [9, -25, 2.2], [13, -24, 1.6],
       [-5, -22.5, 2.6], [0, -22, 3.0], [6, -22.5, 2.4], [-12, -23, 1.6], [11, -22, 1.6]].forEach(function (b) {
        ellipse(g, b[0], b[1], b[2], b[2] * 0.8, '#ffffff');
        set(g, Math.round(b[0] - 1), Math.round(b[1] - 1), '#dfeff6');
      });
      // 금빛 수전 (오른쪽 림에 붙어 욕조 안쪽(왼쪽)으로 물을 틀어요)
      rect(g, 15, -26, 5, 2, '#c9922f');
      rect(g, 15, -26, 5, 1, '#e8c06a');
      rect(g, 17, -32, 2, 9, '#c9922f');
      rect(g, 17, -32, 1, 9, '#e8c06a');
      rect(g, 9, -33, 9, 2, '#c9922f');
      rect(g, 9, -33, 9, 1, '#e8c06a');
      rect(g, 9, -33, 2, 4, '#c9922f');
      rect(g, 9, -33, 1, 4, '#e8c06a');
      rect(g, 20, -34, 3, 2, '#c9922f');
      rect(g, 20, -34, 3, 1, '#e8c06a');
      set(g, 23, -34, '#e8c06a');
      // 수전에서 떨어지는 물줄기
      set(g, 9, -28, '#d4eef6'); set(g, 9, -27, '#bfe3ef'); set(g, 9, -26, '#d4eef6');
      // 김
      set(g, -5, -31, 'rgba(255,255,255,.7)'); set(g, -4, -33, 'rgba(255,255,255,.55)');
      set(g, 3, -31, 'rgba(255,255,255,.6)'); set(g, 4, -34, 'rgba(255,255,255,.45)');
      // 옆에 둔 작은 욕실 병
      rect(g, -22, -12, 4, 7, '#bcd9e8');
      rect(g, -22, -12, 4, 1, '#e6f2f6');
      rect(g, -21, -15, 2, 3, '#c9dde6');
      rect(g, -20, -16, 1, 2, '#8fb6c4');
    });
  }

  // 11) 세면대 (1×1) — 동그란 거울과 하얀 세면 볼
  function furnBathroomSink(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      return sprite('furn:bathroom_sink:' + r, 22, 42, function (g) {
        shadow(g, 7, 2.2, 0.2);
        if (r === 3) g.scale(-1, 1);
        // 거울 옆면
        rect(g, -5, -38, 10, 14, '#c99a6b');
        rect(g, -4, -37, 8, 12, '#cfe6ef');
        rect(g, -3, -35, 1, 8, 'rgba(255,255,255,.75)');
        // 수전
        rect(g, 1, -24, 3, 3, '#e8c06a');
        rect(g, 0, -24, 4, 1, '#c9922f');
        // 세면 볼
        ellipse(g, -1, -20, 6.2, 2.8, '#ffffff');
        ellipse(g, -1, -21, 4.4, 1.8, '#dbe7ee');
        // 수납장
        rect(g, -6, -17, 12, 13, '#f4f0e7');
        rect(g, -7, -17, 14, 2, '#d8af83');
        rect(g, -6, -17, 1, 13, '#e3ddd0');
        rect(g, 5, -17, 1, 13, '#d2ccc0');
        rect(g, -5, -14, 10, 1, 'rgba(160,150,130,.35)');
        set(g, 0, -10, '#c9922f');
        rect(g, -6, -4, 12, 2, '#a3744d');
        rect(g, -5, -2, 2, 2, '#8a5f3f');
        rect(g, 3, -2, 2, 2, '#8a5f3f');
      });
    }
    if (r === 2) {
      return sprite('furn:bathroom_sink:2', 28, 44, function (g) {
        shadow(g, 9, 2.2, 0.2);
        // 거울 뒷판
        rect(g, -8, -39, 16, 16, '#b08356');
        rect(g, -8, -39, 16, 1, '#c99a6b');
        rect(g, -7, -37, 14, 12, '#a9793f');
        // 수납장 뒤판과 배관
        rect(g, -8, -17, 16, 13, '#e9e4da');
        rect(g, -8, -17, 16, 2, '#d8af83');
        rect(g, -8, -17, 1, 13, '#d2ccc0');
        rect(g, -8, -4, 16, 2, '#a3744d');
        rect(g, -8, -2, 3, 2, '#8a5f3f');
        rect(g, 5, -2, 3, 2, '#8a5f3f');
        line(g, 0, -15, 0, -8, '#aab8c0');
        line(g, 0, -8, 3, -6, '#aab8c0');
      });
    }
    return sprite('furn:bathroom_sink:0', 28, 44, function (g) {
      shadow(g, 9, 2.2, 0.2);
      // 벽 거울 (원목 테두리 + 하늘빛 거울)
      rect(g, -8, -39, 16, 16, '#c99a6b');
      rect(g, -8, -39, 16, 1, '#e0b585');
      rect(g, -7, -37, 14, 12, '#cfe6ef');
      rect(g, -7, -37, 14, 1, '#e3f2f8');
      line(g, -4, -34, 2, -27, 'rgba(255,255,255,.75)');
      line(g, -2, -35, 3, -30, 'rgba(255,255,255,.55)');
      set(g, -5, -36, 'rgba(255,255,255,.8)');
      // 수전
      rect(g, -1, -25, 3, 4, '#c9922f');
      rect(g, -1, -25, 1, 4, '#e8c06a');
      rect(g, -4, -25, 4, 2, '#c9922f');
      rect(g, -4, -25, 4, 1, '#e8c06a');
      // 세면 볼
      ellipse(g, 0, -20, 9, 3.2, '#ffffff');
      ellipse(g, 0, -21, 6.8, 2.2, '#dbe7ee');
      ellipse(g, 0, -21, 4.4, 1.4, '#c5d6de');
      set(g, 0, -21, '#8fa2ab');
      rect(g, -8, -20, 16, 2, '#eef4f7');
      ellipse(g, 0, -18, 7.4, 1.6, '#e3edf2');
      // 수납장
      rect(g, -8, -17, 16, 13, '#f4f0e7');
      rect(g, -9, -17, 18, 2, '#d8af83');
      rect(g, -9, -17, 18, 1, '#e8c9a0');
      rect(g, -8, -17, 1, 13, '#e3ddd0');
      rect(g, 7, -17, 1, 13, '#d2ccc0');
      rect(g, -7, -11, 14, 1, 'rgba(160,150,130,.30)');
      rect(g, -1, -14, 2, 2, '#c9922f');
      rect(g, -8, -4, 16, 2, '#a3744d');
      rect(g, -7, -2, 3, 2, '#8a5f3f');
      rect(g, 4, -2, 3, 2, '#8a5f3f');
      // 세면대 위 소품 — 컵에 꽂힌 칫솔과 핑크 비누병
      rect(g, -12, -25, 3, 5, '#bcd9e8');
      rect(g, -12, -25, 3, 1, '#e6f2f6');
      rect(g, -11, -29, 1, 4, '#fbf7ee');
      rect(g, -10, -28, 1, 3, '#7fa8b8');
      rect(g, 9, -25, 3, 6, '#f2a8bd');
      rect(g, 9, -25, 3, 1, '#fbd4de');
      rect(g, 10, -27, 1, 2, '#c9922f');
    });
  }

  // 12) 양변기 (1×1) — 새하얀 도기 양변기
  function furnToilet(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      return sprite('furn:toilet:' + r, 28, 36, function (g) {
        shadow(g, 8, 2.2, 0.2);
        if (r === 3) g.scale(-1, 1);
        // 옆모습 양변기 — 왼쪽 물탱크, 오른쪽 변기 볼
        rect(g, -8, -30, 9, 18, '#fbfcfd');
        rect(g, -8, -30, 9, 2, '#e9f0f4');
        rect(g, -8, -30, 1, 18, '#e3edf2');
        rect(g, -6, -27, 4, 1, '#dbe7ee');
        rect(g, -5, -31, 3, 1, '#c9d6de');
        rect(g, -6, -13, 5, 3, '#e3edf2');
        // 변기 볼
        ellipse(g, 4, -12, 7, 4.2, '#ffffff');
        ellipse(g, 4, -15, 6.2, 2.6, '#fbfcfd');
        ellipse(g, 4, -15, 4.8, 1.8, '#e3edf2');
        ellipse(g, 4, -11, 5, 2, '#dbe7ee');
        // 받침대
        poly(g, [[0, -10], [7, -10], [6, -2], [1, -2]], '#f4f8fa');
        rect(g, 0, -3, 7, 2, '#e3edf2');
        rect(g, 0, -1, 7, 1, '#c9d6de');
      });
    }
    if (r === 2) {
      return sprite('furn:toilet:2', 26, 38, function (g) {
        shadow(g, 7.5, 2, 0.2);
        // 뒷면 — 물탱크 뒤와 배관
        rect(g, -7, -30, 14, 12, '#e9f0f4');
        rect(g, -8, -31, 16, 2, '#d2dde3');
        rect(g, -7, -30, 1, 12, '#dbe7ee');
        rect(g, 6, -30, 1, 12, '#c9d6de');
        line(g, 0, -22, 0, -14, '#aab8c0');
        line(g, -3, -20, 3, -20, '#b9c6cc');
        rect(g, -4, -10, 8, 7, '#e3edf2');
        rect(g, -5, -3, 10, 2, '#d2dde3');
        rect(g, -5, -1, 10, 1, '#b9c6cc');
      });
    }
    return sprite('furn:toilet:0', 26, 38, function (g) {
      shadow(g, 7.5, 2, 0.2);
      // 물탱크
      rect(g, -7, -30, 14, 11, '#fbfcfd');
      rect(g, -8, -31, 16, 2, '#f4f8fa');
      rect(g, -8, -31, 16, 1, '#ffffff');
      rect(g, -7, -30, 1, 11, '#e3edf2');
      rect(g, 6, -30, 1, 11, '#d2dde3');
      rect(g, -1, -32, 3, 1, '#c9d6de');
      rect(g, -6, -22, 12, 1, '#dbe7ee');
      // 변기 볼과 닫힌 뚜껑
      ellipse(g, 0, -15, 8, 4, '#ffffff');
      ellipse(g, 0, -16, 6.6, 3, '#eef4f7');
      ellipse(g, 0, -16.5, 5.2, 2, '#dbe7ee');
      rect(g, -5, -17, 2, 2, '#c9d6de');
      rect(g, 3, -17, 2, 2, '#c9d6de');
      // 받침대
      poly(g, [[-4, -11], [4, -11], [5, -3], [-5, -3]], '#f4f8fa');
      rect(g, -5, -3, 10, 2, '#e3edf2');
      rect(g, -5, -1, 10, 1, '#c9d6de');
      rect(g, -4, -9, 1, 6, '#e3edf2');
      rect(g, 3, -9, 1, 6, '#d2dde3');
      // 옆에 걸린 두루마리 휴지
      rect(g, 9, -20, 3, 5, '#ffffff');
      rect(g, 9, -20, 3, 1, '#e3edf2');
      rect(g, 9, -18, 3, 1, '#d2dde3');
      rect(g, 10, -22, 1, 2, '#c9d6de');
    });
  }

  // 13) 인테리어 가벽 — 바닥 칸(0칸)을 차지하지 않고 타일 경계선 위에 얇게 서는 칸막이 (2026-12-22)
  //  · 가로(rot 0·2): 2칸(32px) 길이·높이 26px — 캐릭터 키쯤 되는 중간 높이 패널 (2026-12-22 사용자 선택).
  //    경계선 바로 뒤의 가구·캐릭터가 어느 정도는 가리면서도 상판·양 끝 기둥·작은 식물 액자가 자연스럽게 보입니다.
  //  · 세로(rot 1·3): 같은 높이의 2.5D 입체 가벽 — 위에서 내려다보는 투영에 맞춰
  //    원목 상판(8×32px)을 높이만큼 위로 끌어올리고, 남쪽 끝 단면 벽면(8px 폭 × 23px 높이)과
  //    바닥으로 떨어지는 옆면 그림자를 붙였습니다. 가로 가벽과 ㄱ자·T자로 만나면 상판 높이가 이어집니다.
  //  · 폭 32px(2칸)과 바닥 기준선 y=0, 충돌 선분은 그대로입니다.
  function furnPartitionWall(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    const WALL_H = 23;             // 지면(바닥 기준선)에서 상판 아랫면까지의 높이 — 가로 가벽(-27..-23 상판)과 같은 높이
    if (r === 1 || r === 3) {
      return sprite('furn:partition_wall:' + r, 24, 64, function (g) {
        if (r === 3) g.scale(-1, 1);
        const topY = -32 - WALL_H;      // 솟아오른 상판의 북쪽 끝(-55)
        const capY = -WALL_H;           // 상판의 남쪽 끝 = 남쪽 단면 윗선(-23)
        // ── ① 바닥 그림자 — 동쪽(오른쪽)으로 길게 떨어지는 옆면 그림자 + 남쪽 끝 발밑 그림자
        rect(g, 4, -30, 4, 31, 'rgba(40,64,36,.11)');
        rect(g, 5, -28, 3, 26, 'rgba(40,64,36,.10)');
        ellipse(g, 0.5, 0, 7.5, 2.4, 'rgba(40,64,36,.16)');
        // ── ② 위로 끌어올린 원목 상판 (가로 가벽 상판과 같은 색·결) — 8px 폭, 북쪽 끝(-55)~남쪽 끝(-23)
        rect(g, -4, topY, 8, 32, '#b08356');
        rect(g, -4, topY, 1, 32, '#e2bd8c');            // 서쪽 밝은 모서리
        rect(g, -3, topY, 1, 32, '#c99a6b');
        rect(g, 1, topY, 2, 32, '#a3744d');             // 가운데 그늘 결
        rect(g, 3, topY, 1, 32, '#8f6544');             // 동쪽 어두운 모서리
        rect(g, -4, topY, 8, 2, '#e6c294');             // 북쪽 끝 밝은 마구리선
        rect(g, -4, topY + 2, 8, 1, '#c99a6b');
        // 상판 나뭇결 — 길게 흐르는 결 몇 줄
        rect(g, -2, topY + 6, 1, 7, 'rgba(122,82,50,.26)');
        rect(g, 2, topY + 4, 1, 5, 'rgba(122,82,50,.22)');
        rect(g, -1, topY + 16, 1, 8, 'rgba(122,82,50,.22)');
        rect(g, 2, topY + 13, 1, 4, 'rgba(122,82,50,.26)');
        rect(g, -2, topY + 26, 1, 4, 'rgba(122,82,50,.22)');
        // ── ③ 남쪽 끝 원목 마구리 상판 테두리 (가로 가벽 상판 -27..-23과 같은 4줄)
        rect(g, -5, capY - 4, 10, 1, '#e6c294');
        rect(g, -5, capY - 3, 10, 1, '#b8895b');
        rect(g, -5, capY - 2, 10, 1, '#c99a6b');
        rect(g, -5, capY - 1, 10, 1, '#8a5f3f');
        // 북쪽·남쪽 기둥 머리 블록 — 가로 가벽 양 끝 기둥 머리와 같은 모양
        rect(g, -5, topY - 3, 10, 3, '#b8895b');
        rect(g, -5, topY - 3, 10, 1, '#e6c294');
        rect(g, -5, topY - 1, 10, 1, '#8a5f3f');
        rect(g, -5, capY - 7, 10, 3, '#b8895b');
        rect(g, -5, capY - 7, 10, 1, '#e6c294');
        rect(g, -5, capY - 5, 10, 1, '#8a5f3f');
        // ── ④ 남쪽 끝 단면 벽면 (높이 23px) — 가로 가벽 앞면과 같은 크림 널판·허리 띠·식물 액자·밑동
        // 바깥 나무 테두리
        rect(g, -5, capY, 10, WALL_H, '#b08356');
        rect(g, -5, capY, 1, WALL_H, '#d8af83');
        rect(g, 4, capY, 1, WALL_H, '#8a5f3f');
        // 크림 널판 (안쪽 8px)
        rect(g, -4, capY + 1, 8, WALL_H - 4, '#f6efe0');
        rect(g, -4, capY + 1, 1, WALL_H - 4, '#fff8ea');
        rect(g, 3, capY + 1, 1, WALL_H - 4, '#d9ccb4');
        rect(g, -4, capY + 1, 8, 1, '#e6dac4');
        // 세로 널판 이음선
        rect(g, -1, capY + 2, 1, WALL_H - 6, 'rgba(180,160,130,.30)');
        rect(g, 1, capY + 2, 1, WALL_H - 6, 'rgba(255,252,242,.35)');
        // 허리 걸림띠
        rect(g, -4, capY + 9, 8, 1, 'rgba(176,131,86,.55)');
        rect(g, -4, capY + 10, 8, 1, 'rgba(255,250,236,.45)');
        // 작은 식물 액자 (가로 가벽 앞면의 액자를 단면 폭에 맞게 축소)
        rect(g, -3, capY + 3, 5, 5, '#a3744d');
        rect(g, -2, capY + 4, 3, 3, '#eef3e6');
        set(g, -1, capY + 5, '#5f9e5a'); set(g, -2, capY + 6, '#6cbb6e'); set(g, 0, capY + 6, '#8fd48a');
        // 작은 선반 한 칸
        rect(g, -3, capY + 13, 5, 1, '#b08356');
        rect(g, -3, capY + 14, 5, 1, 'rgba(122,82,50,.35)');
        // 밑동(가로 받침목) — 가로 가벽 밑동과 같은 3줄
        rect(g, -5, -3, 10, 3, '#a3744d');
        rect(g, -5, -3, 10, 1, '#c99a6b');
        rect(g, -5, -1, 10, 1, '#8a5f3f');
        // 널판 위 덩굴 잎 한 줄기 (아주 작게)
        rect(g, 2, capY + 1, 1, 4, '#6fa06a');
        set(g, 1, capY + 3, '#7fbf6f'); set(g, 3, capY + 4, '#6cbb6e'); set(g, 2, capY + 6, '#8fd48a');
      });
    }
    // 가로 가벽 공통 몸통 — 폭 32px(-16..16) 그대로, 높이만 -26..0(26px)으로 올린 2칸 칸막이
    // back=true면 장식 없는 뒷면(rot 2), false면 앞면(rot 0) — 상판·기둥·널판·밑동·식물 액자.
    function horizontalWall(rot, back) {
      return sprite('furn:partition_wall:' + rot, 40, 36, function (g) {
        // 경계선 위의 얇은 그림자
        ellipse(g, 0, 0, 15, 1.5, 'rgba(40,64,36,.17)');
        // 밑동(가로 받침목) — 양옆 2칸 안쪽 32px 안에 꼭 맞춥니다
        rect(g, -14, -3, 28, 3, '#a3744d');
        rect(g, -14, -3, 28, 1, '#c99a6b');
        rect(g, -14, -1, 28, 1, '#8a5f3f');
        // 널판 벽면 — 크림색 세로 널판 (높이 20px: y -23..-3)
        rect(g, -13, -23, 26, 20, back ? '#f0e8d7' : '#f6efe0');
        for (let x = -9; x < 13; x += 4) {
          rect(g, x, -22, 1, 18, 'rgba(180,160,130,.28)');
          rect(g, x + 1, -22, 1, 18, 'rgba(255,252,242,.30)');
        }
        rect(g, -13, -23, 1, 20, '#e6dac4');
        rect(g, 12, -23, 1, 20, '#d9ccb4');
        // 가운데 허리 걸림띠 — 높아진 패널이 허전하지 않게 한 줄
        rect(g, -13, -14, 26, 1, 'rgba(176,131,86,.55)');
        rect(g, -13, -13, 26, 1, 'rgba(255,250,236,.45)');
        // 양 끝 기둥 (3px 폭, 높이 26px) — 꼭대기 장식과 밑동 받침
        [-16, 13].forEach(function (px, i) {
          rect(g, px, -27, 3, 27, '#b08356');
          rect(g, px, -27, 1, 27, '#d8af83');
          rect(g, px + 2, -27, 1, 27, '#8a5f3f');
          rect(g, px - 1, -29, 5, 3, '#b8895b');
          rect(g, px - 1, -29, 5, 1, '#e6c294');
          rect(g, px - 1, -26, 5, 1, '#8a5f3f');
          rect(g, px - 1, -4, 5, 1, '#8a5f3f');
          rect(g, px, -3, 3, 3, '#8a5f3f');
        });
        // 원목 상판 — 양옆 2칸 정확히 32px(-16..16), 살짝 도톰하게
        rect(g, -16, -27, 32, 4, '#b08356');
        rect(g, -16, -27, 32, 1, '#e2bd8c');
        rect(g, -16, -25, 32, 1, '#c99a6b');
        rect(g, -16, -24, 32, 1, '#8f6544');
        rect(g, -16, -27, 1, 4, '#8a5f3f');
        rect(g, 15, -27, 1, 4, '#8a5f3f');
        // 상판 나뭇결
        rect(g, -11, -26, 7, 1, 'rgba(122,82,50,.28)');
        rect(g, 3, -25, 9, 1, 'rgba(122,82,50,.22)');
        if (!back) {
          // 앞면 가운데 작은 식물 액자 — 8×9 틀에 새싹
          rect(g, -4, -21, 8, 9, '#a3744d');
          rect(g, -3, -20, 6, 7, '#c99a6b');
          rect(g, -2, -19, 4, 5, '#eef3e6');
          rect(g, -1, -17, 2, 3, '#5f9e5a');
          set(g, -2, -18, '#6cbb6e'); set(g, 1, -18, '#7fbf6f'); set(g, 0, -18, '#8fd48a');
          set(g, 0, -20, '#f2d176');
          // 액자 아래 작은 선반 한 칸
          rect(g, -5, -10, 10, 1, '#b08356');
          rect(g, -5, -9, 10, 1, 'rgba(122,82,50,.35)');
        } else {
          // 뒷면 — 장식 없이 세로 널판 결만 은은하게
          rect(g, -4, -21, 1, 16, 'rgba(160,140,110,.26)');
          rect(g, 4, -21, 1, 16, 'rgba(160,140,110,.26)');
          rect(g, -11, -7, 22, 1, 'rgba(160,140,110,.20)');
        }
        // 널판 위 덩굴 잎 한 줄기 (앞·뒤 모두, 아주 작게)
        rect(g, 8, -23, 1, 5, '#6fa06a');
        set(g, 7, -21, '#7fbf6f'); set(g, 9, -19, '#6cbb6e'); set(g, 8, -17, '#8fd48a');
      });
    }
    if (r === 2) return horizontalWall(2, true);
    return horizontalWall(0, false);
  }

  // ☀️ 빛의 횃대(둥지) (1×2) — 공방 미판매, 빛 올빼미 입양 선물 전용 가구 (2026-12-23)
  function furnLightPerch(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:light_perch:' + r, 48, 76, function (g) {
      shadow(g, 13, 3, 0.22);
      if (r === 3) g.scale(-1, 1);
      // 받침 나무판
      rect(g, -11, -5, 22, 3, '#c99a6b');
      rect(g, -11, -5, 22, 1, '#e6bd8e');
      rect(g, -9, -2, 18, 2, '#a3744d');
      // 기둥
      rect(g, -3, -49, 5, 45, '#c99a6b');
      rect(g, -3, -49, 1, 45, '#e6bd8e');
      rect(g, 1, -49, 1, 45, '#a3744d');
      for (let y = -45; y < -6; y += 7) rect(g, -2, y, 3, 1, 'rgba(120,84,50,.28)');
      // 작은 가지와 잎
      rect(g, -9, -32, 6, 2, '#b98a5a');
      rect(g, 2, -38, 7, 2, '#b98a5a');
      ellipse(g, -9, -35, 2.4, 2.2, '#6fc47a');
      ellipse(g, 9, -41, 2.4, 2.2, '#8ede8a');
      rect(g, -9, -30, 3, 1, '#f2c1c9');
      // 햇살 반짝 별가루
      rect(g, 0, -58, 1, 5, '#ffe37a');
      rect(g, -2, -56, 5, 2, '#fff0a8');
      rect(g, 0, -54, 1, 3, '#fff6c8');
      rect(g, -11, -51, 1, 1, '#ffffff');
      rect(g, 10, -53, 1, 1, '#fff3b0');
      rect(g, 6, -59, 1, 1, '#ffffff');
      // 둥지 — 포근한 볏짚 접시 둥지
      ellipse(g, 0, -44, 14.5, 6.6, '#a9794a');
      ellipse(g, 0, -45, 13.2, 5.4, '#d9b06a');
      ellipse(g, 0, -46, 10.4, 3.8, '#8a6038');
      ellipse(g, 0, -46.6, 9.4, 3.1, '#fff6d8');
      ellipse(g, -2.6, -47, 5.6, 1.8, '#fffdf0');
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * (0.08 + i * 0.09);
        const x = Math.round(Math.cos(a) * 13), y = Math.round(-45.4 + Math.sin(a) * 4.8);
        rect(g, x, y, 2, 1, i % 3 ? '#e7c684' : '#b98a4a');
      }
      // 둥지에 내려앉은 하얀 깃털
      rect(g, -4, -50, 5, 1, '#ffffff');
      rect(g, -5, -49, 2, 1, '#e8eff8');
      rect(g, 5, -49, 1, 1, '#ffffff');
    });
  }

  /* ============================================================================
     ✨ 신규 예쁜 가구 15종 (2026-12-28 ?v=20261228h)
     — 감성 거실·휴식 5종 / 포근 침실·서재 5종 / 힐링 카페·정원 5종
     — 모두 기존 가구와 같은 도트 감성(WOOD 계열 + 크림·파스텔)으로,
       가구마다 놓인 방향(rot 0~3)에 맞는 그림을 직접 찍습니다.
     ============================================================================ */

  // 1) 원형 라탄 테이블 (2×2) — 두툼한 라탄 림과 방사형 엮음, 머그컵·새싹 화분·쿠키 접시
  function furnRattanRoundTable(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:rattan_round_table:' + r, 50, 48, function (g) {
      shadow(g, 19, 3.4, 0.2);
      if (r === 3) g.scale(-1, 1);
      const s = r === 2 ? -1 : 1;
      // 뒷다리
      rect(g, -5, -12, 3, 10, '#8a5a2e');
      rect(g, 2, -12, 3, 10, '#7a4e26');
      // 앞다리 — 굵은 라탄 다리에 결을 감아 둔 모습
      poly(g, [[-18, -15], [-11, -15], [-12, -2], [-16, -2]], '#a87442');
      poly(g, [[-18, -15], [-15, -15], [-15, -3], [-16, -2]], '#c9935b');
      poly(g, [[11, -15], [18, -15], [16, -2], [12, -2]], '#a87442');
      poly(g, [[15, -15], [18, -15], [16, -2], [15, -2]], '#8e5e32');
      for (let y = -12; y < -3; y += 3) {
        rect(g, -17, y, 4, 1, 'rgba(90,58,30,.25)');
        rect(g, 12, y, 4, 1, 'rgba(90,58,30,.25)');
      }
      // 다리 가로대
      rect(g, -13, -8, 26, 2, '#b88352');
      rect(g, -13, -8, 26, 1, '#d9a872');
      // 상판 — 두툼한 라탄 림
      ellipse(g, 0, -19, 20, 12, '#8e5a2b');
      ellipse(g, 0, -21, 20, 11.4, '#b88352');
      ellipse(g, 0, -23, 20, 10.8, '#d8a565');
      ellipse(g, 0, -24, 18.6, 9.6, '#e6bc84');
      ellipse(g, 0, -25, 17, 8.4, '#f0cc96');
      ellipse(g, 0, -26, 14, 6.4, '#f4d6a4');
      // 동심 라탄 결
      ellipse(g, 0, -26, 11.4, 5, 'rgba(180,125,66,.42)');
      ellipse(g, 0, -26, 10.2, 4.2, '#efc88f');
      ellipse(g, 0, -26, 6.6, 2.4, 'rgba(180,125,66,.35)');
      ellipse(g, 0, -26, 5.4, 1.8, '#f5d9aa');
      // 방사형 결
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2;
        line(g, Math.round(Math.cos(a) * 4), Math.round(-26 + Math.sin(a) * 1.4),
          Math.round(Math.cos(a) * 14.5), Math.round(-26 + Math.sin(a) * 6.2),
          i % 2 ? 'rgba(172,116,58,.45)' : 'rgba(255,242,208,.55)');
      }
      // 림 둘레를 감은 라탄 엮음
      for (let i = 0; i < 22; i++) {
        const a = i / 22 * Math.PI * 2;
        const px = Math.round(Math.cos(a) * 18.4), py = Math.round(-23 + Math.sin(a) * 9.4);
        rect(g, px, py, 2, 1, i % 2 ? '#a87442' : '#f6dab0');
      }
      // 머그컵 (앞쪽) — 김이 살살
      const mx = s * -8;
      ellipse(g, mx, -25, 4.4, 2, '#e9d9c2');
      rect(g, mx - 3, -32, 6, 7, '#fffaf0');
      rect(g, mx - 3, -32, 6, 1, '#ffffff');
      rect(g, mx - 3, -29, 6, 1, '#f2c1a8');
      rect(g, mx + 3, -31, 2, 4, '#f2ede2');
      rect(g, mx + 4, -30, 1, 2, '#d9cfc0');
      ellipse(g, mx, -31, 2.4, 0.9, '#7a5138');
      rect(g, mx - 1, -37, 1, 3, 'rgba(255,255,255,.55)');
      rect(g, mx + 1, -38, 1, 2, 'rgba(255,255,255,.4)');
      // 작은 도자기 화분 (반대쪽) — 초록 새싹
      const vx = s * 7;
      rect(g, vx - 2, -31, 5, 6, '#f6f0e4');
      rect(g, vx - 2, -31, 5, 1, '#ffffff');
      rect(g, vx - 2, -27, 5, 1, '#9db8c8');
      rect(g, vx - 4, -32, 9, 2, '#cfe6ef');
      rect(g, vx, -35, 1, 3, '#4f8c56');
      ellipse(g, vx - 2, -36, 2.2, 1.6, '#6cbb6e');
      ellipse(g, vx + 2, -37, 2.2, 1.6, '#5f9e5a');
      set(g, vx, -37, '#f7e9a0');
      // 작은 쿠키 접시 (앞 가운데)
      ellipse(g, s * 1, -21, 5, 2.2, '#fffdf6');
      ellipse(g, s * 1, -21.6, 4.2, 1.6, '#efe6d4');
      ellipse(g, s * 1 - 1, -22, 1.8, 1.4, '#d9a565');
      ellipse(g, s * 1 + 2, -22, 1.6, 1.2, '#c9935b');
      set(g, s * 1, -23, '#8a5a2e');
    });
  }

  // 2) 아치형 전신 거울 (1×1) — 아치 원목 프레임과 하늘빛 거울, 작은 리본
  function furnArchMirror(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:arch_mirror:' + r, 30, 68, function (g) {
      shadow(g, 8.6, 2.2, 0.2);
      if (r === 3) g.scale(-1, 1);
      // 나무 받침발
      rect(g, -9, -5, 6, 3, '#8a5f3f');
      rect(g, 3, -5, 6, 3, '#8a5f3f');
      rect(g, -9, -5, 6, 1, '#b08356');
      rect(g, 3, -5, 6, 1, '#b08356');
      rect(g, -3, -7, 6, 5, '#a3744d');
      // 아치 프레임 바깥 테두리
      ellipse(g, 0, -51, 11, 10.4, '#8a5a32');
      rect(g, -11, -51, 22, 43, '#8a5a32');
      ellipse(g, 0, -51, 10, 9.4, '#c08a52');
      rect(g, -10, -51, 20, 42, '#c08a52');
      // 프레임 밝은 면 (왼쪽 위)
      ellipse(g, -1, -52, 9, 8.4, '#d9a86a');
      rect(g, -9, -51, 18, 39, '#d9a86a');
      // 안쪽 금빛 얇은 테
      ellipse(g, 0, -50, 8.4, 7.8, '#e8c184');
      rect(g, -8.4, -50, 16.8, 36, '#e8c184');
      // 거울 유리
      ellipse(g, 0, -49, 7.2, 7, '#a9d3e8');
      rect(g, -7.2, -49, 14.4, 33, '#b7dcee');
      // 유리 아래쪽 푸른 그늘
      rect(g, -7, -23, 14, 6, '#a6cfe4');
      ellipse(g, 0, -17, 7, 2, '#a6cfe4');
      // 비스듬한 은은한 반사광
      poly(g, [[-5, -45], [-1, -45], [-6, -33], [-6, -39]], 'rgba(255,255,255,.55)');
      rect(g, -3, -30, 1, 5, 'rgba(255,255,255,.4)');
      poly(g, [[1, -42], [3, -42], [-1, -32], [-1, -36]], 'rgba(255,255,255,.32)');
      // 반짝 별
      set(g, 4, -45, '#ffffff'); set(g, 3, -44, '#ffffff'); set(g, 5, -44, '#ffffff'); set(g, 4, -43, '#eaf8ff');
      // 아래 프레임 장식 곡선
      rect(g, -9, -10, 18, 3, '#8a5a32');
      rect(g, -9, -10, 18, 1, '#e0b07a');
      rect(g, -6, -9, 12, 1, '#b9854a');
      // 아치 위 장식 — 작은 분홍 리본
      ellipse(g, 0, -59, 3.4, 2.2, '#f2c1c9');
      rect(g, -4, -61, 3, 3, '#f7d5db');
      rect(g, 1, -61, 3, 3, '#f7d5db');
      set(g, -3, -60, '#fff0f3'); set(g, 2, -60, '#fff0f3');
    });
  }

  // 3) 흔들 안락의자 (2×1, 앉기) — 캐러멜 원목 프레임과 테라코타 방석, 굽은 흔들 받침
  function furnRockingArmchair(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      // 옆모습 (1×2) — 등받이가 오른쪽, 앉는 쪽은 왼쪽
      return sprite('furn:rocking_armchair:' + r, 34, 50, function (g) {
        shadow(g, 10, 2.8, 0.22);
        if (r === 3) g.scale(-1, 1);
        // 굽은 흔들 받침 (가운데가 낮게 닿고 양끝이 들림)
        poly(g, [[-12, -6], [-9, -4], [-4, -3], [4, -3], [9, -4], [12, -6], [12, -4], [9, -2], [4, -1], [-4, -1], [-9, -2], [-12, -4]], '#8a5f3f');
        rect(g, -8, -4, 16, 1, '#a3744d');
        // 다리 기둥
        rect(g, -6, -9, 3, 5, '#8a5f3f');
        rect(g, 4, -9, 3, 5, '#8a5f3f');
        // 등판 (오른쪽) — 원목 틀에 파스텔 패브릭
        rect(g, 6, -41, 6, 32, '#b9773f');
        rect(g, 6, -41, 2, 32, '#d9985c');
        rect(g, 10, -41, 2, 32, '#96602f');
        ellipse(g, 9, -41, 3, 2.2, '#c9884e');
        rect(g, 5, -38, 3, 26, '#e07a62');
        rect(g, 5, -38, 1, 26, '#f0997f');
        // 위·아래 팔걸이 (둥근 원목)
        rect(g, -9, -41, 15, 7, '#a4693d');
        rect(g, -9, -41, 15, 2, '#c9884e');
        ellipse(g, -9, -37, 2.4, 3.6, '#a4693d');
        rect(g, -9, -14, 15, 7, '#a4693d');
        rect(g, -9, -14, 15, 2, '#c9884e');
        ellipse(g, -9, -10, 2.4, 3.6, '#a4693d');
        // 테라코타 좌방석
        rect(g, -7, -33, 12, 19, '#e07a62');
        rect(g, -7, -33, 2, 19, '#f0997f');
        rect(g, -7, -33, 12, 1, '#f6d9c9');
        rect(g, -7, -24, 12, 1, 'rgba(150,70,55,.35)');
        rect(g, -7, -15, 12, 1, '#c45f4b');
        ellipse(g, -7, -33, 2, 2, '#f0997f');
        // 작은 무늬 쿠션
        rect(g, -4, -31, 6, 6, '#f2cfc2');
        rect(g, -4, -31, 6, 1, '#fff0ec');
        set(g, -3, -28, '#c9857a'); set(g, -1, -27, '#c9857a');
        // 원목 팔걸이 위 포근한 담요 한 겹
        rect(g, -8, -42, 8, 2, '#f2e6cf');
        rect(g, -8, -42, 8, 1, '#fff8ea');
        rect(g, 0, -42, 1, 5, '#e0cfa8');
      });
    }
    if (r === 2) {
      // 뒷모습 (2×1) — 등판 뒤의 원목 틀과 버튼 장식
      return sprite('furn:rocking_armchair:2', 48, 46, function (g) {
        shadow(g, 18, 3, 0.22);
        // 흔들 받침 두 개 (양끝이 들린 곡선)
        poly(g, [[-21, -6], [-18, -4], [-12, -3], [-10, -1], [-13, -1], [-18, -2], [-21, -4]], '#8a5f3f');
        poly(g, [[21, -6], [18, -4], [12, -3], [10, -1], [13, -1], [18, -2], [21, -4]], '#8a5f3f');
        // 다리
        rect(g, -17, -10, 4, 7, '#8a5f3f');
        rect(g, 13, -10, 4, 7, '#8a5f3f');
        // 팔걸이 뒤쪽
        rect(g, -20, -27, 6, 17, '#96602f');
        rect(g, 14, -27, 6, 17, '#96602f');
        rect(g, -20, -27, 6, 2, '#b9773f');
        rect(g, 14, -27, 6, 2, '#b9773f');
        // 등판 뒤 — 따뜻한 원목 판에 패브릭 버튼
        ellipse(g, 0, -37, 15, 5, '#a4693d');
        rect(g, -15, -37, 30, 20, '#b9773f');
        rect(g, -15, -37, 30, 2, '#d9985c');
        rect(g, -15, -19, 30, 2, '#8a5a30');
        rect(g, -12, -34, 24, 14, '#c08550');
        for (let yy = -30; yy <= -24; yy += 5) {
          for (let xx = -8; xx <= 8; xx += 8) {
            rect(g, xx - 1, yy, 2, 2, '#8a5a30');
            set(g, xx - 1, yy, '#e0a870');
          }
        }
        for (let x = -12; x < 13; x += 6) rect(g, x, -35, 1, 12, 'rgba(90,58,30,.18)');
      });
    }
    // 정면 (2×1) — 푹신한 등받이와 팔걸이, 앞이 보이는 원목 흔들 받침
    return sprite('furn:rocking_armchair:0', 48, 46, function (g) {
      shadow(g, 18, 3, 0.22);
      // 흔들 받침 (앞에서 본 굽은 레일 두 짝)
      poly(g, [[-21, -5], [-17, -3], [-12, -2], [-11, -1], [-16, -1], [-21, -3]], '#8a5f3f');
      poly(g, [[21, -5], [17, -3], [12, -2], [11, -1], [16, -1], [21, -3]], '#8a5f3f');
      rect(g, -15, -3, 5, 1, '#a3744d');
      rect(g, 10, -3, 5, 1, '#a3744d');
      // 다리 기둥
      rect(g, -17, -11, 4, 8, '#8a5f3f');
      rect(g, 13, -11, 4, 8, '#8a5f3f');
      rect(g, -17, -11, 1, 8, '#a3744d');
      rect(g, 16, -11, 1, 8, '#6f4a32');
      // 등받이 — 둥근 윗선과 캐러멜 원목 틀
      ellipse(g, 0, -37, 15, 5, '#a4693d');
      rect(g, -15, -37, 30, 18, '#b9773f');
      ellipse(g, 0, -37, 14, 4.2, '#c9884e');
      // 등받이 안쪽 패브릭 쿠션
      ellipse(g, 0, -35, 12.4, 3.8, '#d9945a');
      rect(g, -12, -35, 25, 15, '#d9945a');
      ellipse(g, 0, -22, 12.4, 3, '#c9834d');
      rect(g, -12, -34, 25, 1, '#eab27c');
      for (let xx = -8; xx <= 8; xx += 8) {
        for (let yy = -31; yy <= -25; yy += 6) {
          rect(g, xx - 1, yy, 2, 2, '#b9773f');
          set(g, xx - 1, yy, '#f2c294');
        }
      }
      // 팔걸이 — 양옆 둥근 원목 팔 받침
      rect(g, -21, -28, 7, 17, '#a4693d');
      rect(g, -21, -28, 7, 2, '#c9884e');
      ellipse(g, -21, -24, 2.6, 4, '#a4693d');
      rect(g, -20, -26, 1, 14, '#c9884e');
      rect(g, 14, -28, 7, 17, '#a4693d');
      rect(g, 14, -28, 7, 2, '#c9884e');
      ellipse(g, 21, -24, 2.6, 4, '#a4693d');
      rect(g, 19, -26, 1, 14, '#8a5a30');
      // 테라코타 좌방석
      rect(g, -14, -20, 28, 9, '#e07a62');
      rect(g, -14, -20, 28, 2, '#f0997f');
      rect(g, -13, -19, 26, 1, '#f6d9c9');
      rect(g, -14, -12, 28, 1, '#c45f4b');
      rect(g, 0, -18, 1, 5, 'rgba(150,70,55,.32)');
      // 무늬 쿠션 (오른쪽 기대)
      rect(g, 8, -28, 7, 7, '#f2cfc2');
      rect(g, 8, -28, 7, 1, '#fff0ec');
      set(g, 10, -25, '#c9857a'); set(g, 12, -24, '#c9857a');
      // 왼쪽 팔걸이에 걸친 크림 니트 담요
      rect(g, -19, -30, 6, 3, '#f2e6cf');
      rect(g, -19, -30, 6, 1, '#fff8ea');
      rect(g, -16, -29, 4, 9, '#ecdfc4');
      rect(g, -16, -29, 1, 9, '#fbf2e0');
      for (let y = -27; y < -21; y += 2) rect(g, -15, y, 2, 1, '#d9c8a8');
      rect(g, -16, -20, 1, 1, '#e0cfa8'); rect(g, -14, -20, 1, 1, '#e0cfa8'); rect(g, -12, -20, 1, 1, '#e0cfa8');
    });
  }

  // 4) 빈티지 LP 턴테이블 (2×1) — 월넛 캐비닛 위 검은 레코드와 황동 손잡이, 옆에 기댄 레코드 재킷
  function furnVintageTurntable(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      // 세로 (1×2)
      return sprite('furn:vintage_turntable:' + r, 34, 56, function (g) {
        shadow(g, 10, 2.8, 0.22);
        if (r === 3) g.scale(-1, 1);
        // 다리
        rect(g, -9, -5, 3, 5, '#7a4e2c');
        rect(g, 6, -5, 3, 5, '#7a4e2c');
        rect(g, -9, -2, 3, 1, '#d4af37');
        rect(g, 6, -2, 3, 1, '#d4af37');
        // 세로 캐비닛
        rect(g, -11, -44, 22, 40, '#9a6238');
        rect(g, -11, -44, 2, 40, '#b97d4d');
        rect(g, 9, -44, 2, 40, '#7a4e2c');
        rect(g, -12, -46, 24, 3, '#c99a6b');
        rect(g, -12, -46, 24, 1, '#e6bd8e');
        // 위쪽 턴테이블 — 위에서 내려다본 검은 레코드
        rect(g, -9, -42, 18, 9, '#5e3a21');
        rect(g, -9, -42, 18, 1, '#8a5a30');
        ellipse(g, 0, -37, 7.6, 4.6, '#26282e');
        ellipse(g, 0, -37, 6.4, 3.8, '#3a3d45');
        ellipse(g, 0, -37, 4.8, 2.8, '#26282e');
        ellipse(g, 0, -37, 2.2, 1.4, '#e06753');
        set(g, 0, -37, '#fff6e6');
        line(g, 8, -42, 5, -38, '#dcdcdc');
        rect(g, 7, -43, 2, 2, '#c9c9c9');
        // 아래쪽 — 스피커 천과 황동 손잡이
        rect(g, -7, -30, 14, 18, '#8a5a30');
        rect(g, -6, -29, 12, 16, '#c9a469');
        for (let yy = -28; yy < -14; yy += 3) rect(g, -6, yy, 12, 1, 'rgba(110,78,44,.5)');
        for (let xx = -4; xx < 6; xx += 3) rect(g, xx, -28, 1, 14, 'rgba(255,240,210,.32)');
        ellipse(g, 0, -9, 2.2, 2.2, '#e8c184');
        ellipse(g, 0, -9, 1.2, 1.2, '#8a6a20');
        rect(g, -9, -11, 4, 2, '#e8c184');
        set(g, -8, -10, '#fff3c4');
      });
    }
    if (r === 2) {
      // 뒷모습 (2×1)
      return sprite('furn:vintage_turntable:2', 48, 42, function (g) {
        shadow(g, 18, 2.8, 0.22);
        rect(g, -17, -5, 4, 5, '#7a4e2c');
        rect(g, 13, -5, 4, 5, '#7a4e2c');
        rect(g, -19, -22, 38, 17, '#96693f');
        rect(g, -19, -22, 38, 2, '#b97d4d');
        for (let x = -15; x < 16; x += 5) rect(g, x, -19, 1, 12, 'rgba(80,52,30,.26)');
        rect(g, -16, -15, 10, 6, '#7a4e2c');
        for (let y = -14; y < -10; y += 2) rect(g, -15, y, 8, 1, 'rgba(255,235,200,.16)');
        line(g, 8, -8, 12, -3, '#4a4038'); line(g, 12, -3, 10, -1, '#4a4038');
        // 레코드 뒤판
        poly(g, [[-13, -26], [13, -26], [15, -22], [-15, -22]], '#5e3a21');
        poly(g, [[-13, -30], [13, -30], [13, -26], [-13, -26]], '#3a2a20');
        rect(g, -16, -24, 32, 2, '#c99a6b');
      });
    }
    // 정면 (2×1)
    return sprite('furn:vintage_turntable:0', 48, 44, function (g) {
      shadow(g, 18, 2.8, 0.22);
      // 다리 — 황동 발굽
      rect(g, -16, -6, 4, 6, '#7a4e2c');
      rect(g, 12, -6, 4, 6, '#7a4e2c');
      rect(g, -16, -2, 4, 1, '#d4af37');
      rect(g, 12, -2, 4, 1, '#d4af37');
      rect(g, -16, -6, 1, 5, '#a06a3a');
      rect(g, 15, -6, 1, 5, '#5e3a21');
      // 월넛 캐비닛
      rect(g, -19, -19, 38, 13, '#9a6238');
      rect(g, -19, -19, 38, 2, '#b97d4d');
      rect(g, -20, -21, 40, 3, '#c99a6b');
      rect(g, -20, -21, 40, 1, '#e6bd8e');
      // 앞면 — 왼쪽 스피커 천
      rect(g, -16, -17, 14, 9, '#8a5a30');
      rect(g, -15, -16, 12, 7, '#c9a469');
      for (let yy = -15; yy < -9; yy += 2) rect(g, -15, yy, 12, 1, 'rgba(110,78,44,.45)');
      // 오른쪽 황동 손잡이 두 개와 작은 명판
      ellipse(g, 4, -12, 2.2, 2.2, '#e8c184');
      ellipse(g, 4, -12, 1.2, 1.2, '#8a6a20');
      ellipse(g, 11, -12, 2.2, 2.2, '#e8c184');
      ellipse(g, 11, -12, 1.2, 1.2, '#8a6a20');
      set(g, 3, -13, '#fff3c4'); set(g, 10, -13, '#fff3c4');
      rect(g, 2, -16, 12, 2, '#c99a6b');
      // 위 턴테이블 — 나무 판
      rect(g, -15, -25, 30, 4, '#8a5a30');
      rect(g, -15, -25, 30, 1, '#c99a6b');
      // 검은 LP 레코드
      ellipse(g, -4, -27, 11.5, 5.6, '#1f2126');
      ellipse(g, -4, -27, 10.4, 4.8, '#2b2e35');
      ellipse(g, -4, -27, 9.2, 4.2, '#1f2126');
      ellipse(g, -4, -27, 8, 3.6, '#343841');
      ellipse(g, -4, -27, 6.6, 2.9, '#26282e');
      ellipse(g, -4, -27, 3.4, 1.6, '#e06753');
      set(g, -4, -27, '#fff6e6');
      set(g, -9, -29, 'rgba(255,255,255,.55)');
      set(g, -8, -30, 'rgba(255,255,255,.4)');
      // 톤암 (은색 바늘)
      line(g, 8, -32, 3, -28, '#dcdcdc');
      rect(g, 7, -33, 3, 2, '#c9c9c9');
      rect(g, 6, -33, 1, 1, '#9a9a9a');
      set(g, 2, -27, '#fff6e6');
      // 오른쪽 끝 작은 황동 스위치
      rect(g, 11, -27, 3, 3, '#e8c184');
      set(g, 12, -26, '#8a6a20');
      // 옆으로 기댄 빈티지 레코드 재킷 (오른쪽 뒤)
      poly(g, [[13, -30], [19, -30], [18, -22], [14, -22]], '#c9615a');
      poly(g, [[14, -29], [18, -29], [17.5, -23], [14.5, -23]], '#f2d9a8');
      ellipse(g, 16, -26, 1.6, 1.6, '#4f7fae');
      set(g, 16, -26, '#fbf3e2');
    });
  }

  // 5) 분수대 미니 어항 (2×1) — 원목 받침 위 유리 수조, 모래·수초·분수대 거품 (물고기는 game.js가 헤엄치게 그림)
  function furnMiniAquarium(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      // 세로 (1×2)
      return sprite('furn:mini_aquarium:' + r, 34, 58, function (g) {
        shadow(g, 10, 2.8, 0.22);
        if (r === 3) g.scale(-1, 1);
        // 받침 캐비닛
        rect(g, -10, -4, 3, 4, '#6f4a32');
        rect(g, 7, -4, 3, 4, '#6f4a32');
        rect(g, -11, -21, 22, 18, '#9c6a43');
        rect(g, -11, -21, 22, 2, '#c08a5a');
        rect(g, -11, -21, 1, 18, '#b88459');
        rect(g, -8, -17, 16, 6, '#b88459');
        rect(g, -8, -17, 16, 1, '#d9a878');
        ellipse(g, 0, -14, 1.6, 1.6, '#e8c184');
        rect(g, -8, -9, 16, 5, '#8a5c38');
        for (let x = -6; x < 8; x += 3) rect(g, x, -8, 2, 3, '#a8744d');
        // 수조 — 유리 벽과 물
        rect(g, -12, -50, 24, 28, '#d9b98c');
        rect(g, -12, -50, 24, 2, '#f0d3ab');
        rect(g, -11, -48, 22, 26, '#7ed1ed');
        rect(g, -11, -48, 22, 3, 'rgba(210,244,255,.7)');
        rect(g, -11, -26, 22, 4, '#5fb6d6');
        // 유리 반사
        rect(g, -9, -46, 1, 20, 'rgba(255,255,255,.5)');
        rect(g, -8, -44, 1, 5, 'rgba(255,255,255,.35)');
        rect(g, 8, -44, 1, 14, 'rgba(255,255,255,.22)');
        // 모래와 조약돌
        rect(g, -11, -28, 22, 6, '#e8cfa0');
        rect(g, -11, -28, 22, 1, '#f7e3bd');
        set(g, -6, -26, '#c9a877'); set(g, 2, -25, '#c9a877'); set(g, 6, -27, '#b89566');
        ellipse(g, -7, -26, 1.6, 1.2, '#f6e6c8');
        // 수초
        line(g, -8, -28, -8, -38, '#3f8a52');
        ellipse(g, -10, -36, 2.4, 1.8, '#5ba362');
        ellipse(g, -6, -33, 2.2, 1.6, '#7cc479');
        ellipse(g, -8, -39, 2, 1.6, '#6fbb72');
        line(g, 8, -28, 8, -35, '#3f8a52');
        ellipse(g, 6, -33, 2, 1.6, '#5ba362');
        ellipse(g, 10, -31, 2, 1.5, '#4a8c50');
        // 가운데 분수대 바위와 물줄기
        ellipse(g, 0, -29, 4, 2.2, '#cfc7b4');
        ellipse(g, 0, -31, 3, 1.8, '#e6decb');
        rect(g, -1, -33, 2, 2, '#f2eedd');
        rect(g, 0, -42, 1, 9, 'rgba(232,250,255,.75)');
        rect(g, -2, -44, 1, 3, 'rgba(232,250,255,.65)');
        rect(g, 2, -43, 1, 3, 'rgba(232,250,255,.65)');
        set(g, -3, -41, 'rgba(232,250,255,.8)'); set(g, 3, -40, 'rgba(232,250,255,.8)');
        // 수조 앞 유리 테두리
        rect(g, -11, -23, 22, 2, '#b88459');
        rect(g, -11, -23, 22, 1, '#d9a878');
      });
    }
    if (r === 2) {
      // 뒷모습 (2×1)
      return sprite('furn:mini_aquarium:2', 46, 42, function (g) {
        shadow(g, 17, 3, 0.22);
        rect(g, -15, -3, 4, 3, '#6f4a32');
        rect(g, 11, -3, 4, 3, '#6f4a32');
        rect(g, -17, -14, 34, 11, '#8a5c38');
        for (let x = -13; x < 15; x += 4) rect(g, x, -12, 1, 8, 'rgba(70,44,26,.3)');
        rect(g, -17, -15, 34, 2, '#b88459');
        rect(g, 14, -11, 1, 7, 'rgba(255,235,210,.2)');
        line(g, 12, -8, 16, -2, '#4a4038'); line(g, 16, -2, 18, -1, '#4a4038');
        rect(g, -16, -35, 32, 22, '#d9b98c');
        rect(g, -16, -35, 32, 2, '#e6c79e');
        rect(g, -14, -33, 28, 19, '#5aa8c4');
        rect(g, -14, -33, 28, 4, '#6fbfd8');
        rect(g, -14, -19, 28, 4, '#e0c69a');
        rect(g, -11, -32, 1, 10, 'rgba(255,255,255,.18)');
        // 뒤에서 비치는 수초 그림자
        ellipse(g, -8, -24, 2.4, 3.4, 'rgba(40,100,70,.38)');
        ellipse(g, 9, -23, 2.2, 3.2, 'rgba(40,100,70,.38)');
        rect(g, 0, -26, 1, 6, 'rgba(40,100,70,.32)');
      });
    }
    // 정면 (2×1)
    return sprite('furn:mini_aquarium:0', 46, 44, function (g) {
      shadow(g, 17, 3, 0.22);
      // 원목 받침 캐비닛
      rect(g, -16, -4, 4, 4, '#6f4a32');
      rect(g, 12, -4, 4, 4, '#6f4a32');
      rect(g, -17, -15, 34, 12, '#9c6a43');
      rect(g, -18, -16, 36, 3, '#c08a5a');
      rect(g, -18, -16, 36, 1, '#dcae7c');
      rect(g, -17, -15, 1, 12, '#b88459');
      // 왼쪽 서랍
      rect(g, -15, -12, 18, 7, '#b88459');
      rect(g, -15, -12, 18, 1, '#d9a878');
      rect(g, -15, -6, 18, 1, '#8a5c38');
      ellipse(g, -6, -9, 1.8, 1.8, '#e8c184');
      set(g, -7, -10, '#fff3c4');
      // 오른쪽 칸 — 작은 어항 도구 상자
      rect(g, 5, -12, 10, 7, '#8a5c38');
      rect(g, 5, -12, 10, 1, '#d9a878');
      rect(g, 7, -10, 4, 4, '#c9615a');
      rect(g, 7, -10, 4, 1, '#e88a80');
      // 유리 수조 — 테두리와 물
      rect(g, -17, -39, 34, 24, '#d9b98c');
      rect(g, -17, -39, 34, 2, '#f0d3ab');
      rect(g, -16, -37, 32, 23, '#7ed1ed');
      rect(g, -16, -37, 32, 3, 'rgba(215,245,255,.72)');
      rect(g, -16, -18, 32, 4, '#5fb6d6');
      // 유리 반사
      rect(g, -14, -35, 1, 17, 'rgba(255,255,255,.5)');
      rect(g, -13, -33, 1, 4, 'rgba(255,255,255,.35)');
      rect(g, 13, -33, 1, 12, 'rgba(255,255,255,.22)');
      poly(g, [[-9, -36], [-5, -36], [-12, -27], [-12, -31]], 'rgba(255,255,255,.16)');
      // 모래와 조약돌
      rect(g, -16, -20, 32, 6, '#e8cfa0');
      rect(g, -16, -20, 32, 1, '#f7e3bd');
      rect(g, -16, -15, 32, 1, '#d1b183');
      set(g, -11, -18, '#c9a877'); set(g, -2, -17, '#c9a877'); set(g, 8, -19, '#b89566'); set(g, 12, -17, '#c9a877');
      ellipse(g, -9, -18, 1.8, 1.2, '#f6e6c8');
      ellipse(g, 6, -17, 1.4, 1, '#f0c9b0');
      // 왼쪽 수초
      line(g, -12, -20, -12, -31, '#3f8a52');
      ellipse(g, -14, -29, 2.6, 2, '#5ba362');
      ellipse(g, -10, -26, 2.4, 1.8, '#7cc479');
      ellipse(g, -12, -33, 2.2, 1.8, '#6fbb72');
      ellipse(g, -15, -24, 2, 1.4, '#4a8c50');
      // 오른쪽 수초와 분홍 산호
      line(g, 12, -20, 12, -29, '#3f8a52');
      ellipse(g, 10, -27, 2.2, 1.8, '#5ba362');
      ellipse(g, 14, -25, 2.2, 1.6, '#4a8c50');
      ellipse(g, 12, -31, 2, 1.6, '#7cc479');
      line(g, 7, -20, 7, -24, '#e08a9a'); ellipse(g, 7, -25, 1.6, 1.4, '#f2a8c4');
      line(g, 9, -20, 9, -23, '#e08a9a'); ellipse(g, 9, -24, 1.4, 1.2, '#f7c1d4');
      // 가운데 분수대 — 둥근 바위와 위로 솟는 물줄기·물보라
      ellipse(g, 0, -21, 5, 2.4, '#a9a394');
      ellipse(g, 0, -23, 4, 2, '#cfc7b4');
      ellipse(g, 0, -24.4, 2.6, 1.6, '#e6decb');
      rect(g, -1, -27, 2, 2, '#f2eedd');
      rect(g, 0, -36, 1, 9, 'rgba(232,250,255,.8)');
      rect(g, -1, -34, 3, 1, 'rgba(232,250,255,.7)');
      rect(g, -3, -38, 1, 3, 'rgba(232,250,255,.65)');
      rect(g, 3, -37, 1, 3, 'rgba(232,250,255,.65)');
      rect(g, -5, -33, 1, 2, 'rgba(232,250,255,.6)');
      rect(g, 5, -32, 1, 2, 'rgba(232,250,255,.6)');
      set(g, -4, -35, 'rgba(240,252,255,.9)'); set(g, 4, -34, 'rgba(240,252,255,.9)');
      set(g, 0, -39, 'rgba(255,255,255,.9)');
      // 수조 앞 아래 테두리
      rect(g, -17, -16, 34, 2, '#b88459');
      rect(g, -17, -16, 34, 1, '#d9a878');
    });
  }

  // 6) 캐노피 레이스 침대 (3×3, 눕기) — 네 기둥과 레이스 휘장, 분홍 퀼트 이불의 넉넉한 침대
  function furnCanopyBed(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:canopy_bed:' + r, 60, 80, function (g) {
      shadow(g, 23, 3.8, 0.22);
      // ── 뒤쪽 기둥 (침대 뒤 먼 쪽)
      rect(g, -23, -68, 4, 30, '#96693f');
      rect(g, -23, -68, 1, 30, '#b98a5f');
      rect(g, 19, -68, 4, 30, '#8a5f3f');
      rect(g, 22, -68, 1, 30, '#7a5535');
      // ── 캐노피 지붕 널 (뒤쪽)
      rect(g, -26, -72, 52, 4, '#b08356');
      rect(g, -26, -72, 52, 1, '#e0b585');
      rect(g, -26, -69, 52, 1, '#8a5f3f');
      // ── 양옆 레이스 휘장 (기둥 안쪽에 늘어뜨린 반투명 커튼)
      // 왼쪽 휘장
      rect(g, -24, -63, 7, 36, '#f6eaec');
      rect(g, -24, -63, 1, 36, '#fffafb');
      for (let y = -61; y < -28; y += 4) rect(g, -22, y, 1, 2, 'rgba(216,191,197,.55)');
      rect(g, -24, -42, 7, 3, '#f2b6c2');
      rect(g, -24, -42, 7, 1, '#f9d5dc');
      ellipse(g, -21, -41, 2.2, 1.8, '#f2b6c2');
      poly(g, [[-24, -39], [-17, -39], [-18, -27], [-23, -28]], '#f6eaec');
      for (let y = -37; y < -29; y += 3) rect(g, -21, y, 1, 2, 'rgba(216,191,197,.55)');
      // 오른쪽 휘장
      rect(g, 17, -63, 7, 36, '#f6eaec');
      rect(g, 23, -63, 1, 36, '#f0dfe2');
      for (let y = -61; y < -28; y += 4) rect(g, 20, y, 1, 2, 'rgba(216,191,197,.55)');
      rect(g, 17, -42, 7, 3, '#f2b6c2');
      rect(g, 17, -42, 7, 1, '#f9d5dc');
      ellipse(g, 21, -41, 2.2, 1.8, '#f2b6c2');
      poly(g, [[17, -39], [24, -39], [23, -28], [18, -27]], '#f6eaec');
      for (let y = -37; y < -29; y += 3) rect(g, 21, y, 1, 2, 'rgba(216,191,197,.55)');

      // ── 침대 본체 (방향별로 머리·베개·이불이 돌아갑니다)
      if (r === 1 || r === 3) {
        // 머리판이 오른쪽(rot 1) / 왼쪽(rot 3) — 세로로 긴 3×3 침대
        if (r === 3) { g.save(); g.scale(-1, 1); }
        // 침대 틀
        rect(g, -21, -45, 42, 41, '#c99a6b');
        rect(g, -21, -45, 42, 2, '#d8af83');
        rect(g, -21, -45, 2, 41, '#a3744d');
        rect(g, 19, -45, 2, 41, '#8a5f3f');
        // 매트리스
        rect(g, -18, -43, 33, 34, '#fdf6ea');
        rect(g, -18, -43, 33, 1, '#fffdf7');
        // 이불 (발치인 왼쪽 절반)
        rect(g, -20, -42, 19, 32, '#f7c8d0');
        rect(g, -20, -42, 2, 32, '#e39fab');
        rect(g, -20, -42, 19, 3, '#fde4e8');
        for (let x = -16; x < -2; x += 5) for (let y = -36; y < -12; y += 5) rect(g, x, y, 1, 1, 'rgba(255,255,255,.55)');
        for (let y = -40; y < -10; y += 6) rect(g, -20, y, 19, 1, 'rgba(200,120,135,.22)');
        // 레이스 단 (이불과 베개 사이)
        rect(g, -1, -43, 3, 34, '#fff4f6');
        rect(g, 1, -43, 1, 34, '#f4dbe0');
        for (let y = -41; y < -10; y += 4) rect(g, 0, y, 1, 2, '#f2c1c9');
        // 베개 두 개 (머리판 앞, 세로로 나란히)
        rect(g, 4, -40, 10, 13, '#fff3ee');
        rect(g, 4, -40, 10, 1, '#ffffff');
        rect(g, 4, -28, 10, 1, '#e3cfc2');
        rect(g, 6, -36, 6, 5, 'rgba(242,193,201,.35)');
        rect(g, 4, -24, 10, 12, '#fbeae6');
        rect(g, 4, -24, 10, 1, '#fffaf8');
        rect(g, 4, -13, 10, 1, '#e3cfc2');
        // 머리판 + 기둥 (오른쪽)
        rect(g, 15, -46, 6, 44, '#8a5f3f');
        rect(g, 15, -46, 1, 44, '#b08356');
        rect(g, 20, -46, 1, 44, '#6f4a32');
        rect(g, 15, -46, 6, 2, '#b08356');
        rect(g, 15, -4, 6, 2, '#6f4a32');
        // 발치 판 (왼쪽)
        rect(g, -23, -44, 2, 41, '#a3744d');
        rect(g, -23, -44, 2, 1, '#d8af83');
        if (r === 3) g.restore();
      } else if (r === 2) {
        // 머리판이 앞쪽 아래(rot 2) — 이불은 먼 쪽 위, 베개는 앞쪽
        // 침대 틀
        rect(g, -21, -45, 42, 40, '#c99a6b');
        rect(g, -21, -45, 42, 2, '#d8af83');
        rect(g, -21, -45, 2, 40, '#a3744d');
        rect(g, 19, -45, 2, 40, '#8a5f3f');
        // 매트리스
        rect(g, -18, -43, 36, 34, '#fdf6ea');
        rect(g, -18, -43, 36, 1, '#fffdf7');
        // 이불 (먼 쪽 위)
        rect(g, -18, -44, 36, 18, '#f7c8d0');
        rect(g, -18, -44, 1, 18, '#e39fab');
        rect(g, 17, -44, 1, 18, '#e39fab');
        rect(g, -18, -44, 36, 3, '#fde4e8');
        for (let x = -14; x < 16; x += 5) for (let y = -38; y < -28; y += 5) rect(g, x, y, 1, 1, 'rgba(255,255,255,.55)');
        // 레이스 단
        rect(g, -18, -27, 36, 3, '#fff4f6');
        rect(g, -18, -25, 36, 1, '#f4dbe0');
        for (let x = -16; x < 17; x += 4) rect(g, x, -26, 2, 1, '#f2c1c9');
        // 베개 두 개 (앞쪽 머리판 바로 위)
        rect(g, -16, -23, 15, 9, '#fff3ee');
        rect(g, -16, -23, 15, 1, '#ffffff');
        rect(g, -16, -15, 15, 1, '#e3cfc2');
        rect(g, -13, -21, 9, 4, 'rgba(242,193,201,.35)');
        rect(g, 1, -23, 15, 9, '#fbeae6');
        rect(g, 1, -23, 15, 1, '#fffaf8');
        rect(g, 1, -15, 15, 1, '#e3cfc2');
        // 머리판 (앞쪽 아래)
        rect(g, -22, -13, 44, 7, '#8a5f3f');
        rect(g, -22, -13, 44, 2, '#b08356');
        rect(g, -22, -7, 44, 1, '#6f4a32');
        rect(g, -22, -13, 2, 7, '#6f4a32');
        rect(g, 20, -13, 2, 7, '#6f4a32');
        // 레이스가 머리판 위로 살짝
        for (let x = -20; x < 21; x += 4) rect(g, x, -6, 2, 1, '#fff4f6');
      } else {
        // 기본 (rot 0) — 머리판이 뒤쪽 위
        // 침대 틀
        rect(g, -21, -45, 42, 41, '#c99a6b');
        rect(g, -21, -45, 42, 2, '#d8af83');
        rect(g, -21, -45, 2, 41, '#a3744d');
        rect(g, 19, -45, 2, 41, '#8a5f3f');
        // 매트리스
        rect(g, -18, -43, 36, 34, '#fdf6ea');
        rect(g, -18, -43, 36, 1, '#fffdf7');
        // 머리판 + 기둥 (뒤쪽 위)
        rect(g, -22, -49, 44, 8, '#8a5f3f');
        rect(g, -22, -49, 44, 2, '#b08356');
        rect(g, -22, -43, 44, 1, '#6f4a32');
        rect(g, -22, -49, 2, 10, '#6f4a32');
        rect(g, 20, -49, 2, 10, '#6f4a32');
        // 베개 두 개
        rect(g, -16, -41, 15, 9, '#fff3ee');
        rect(g, -16, -41, 15, 1, '#ffffff');
        rect(g, -16, -33, 15, 1, '#e3cfc2');
        rect(g, -13, -39, 9, 4, 'rgba(242,193,201,.35)');
        rect(g, 1, -41, 15, 9, '#fbeae6');
        rect(g, 1, -41, 15, 1, '#fffaf8');
        rect(g, 1, -33, 15, 1, '#e3cfc2');
        // 레이스 단 + 분홍 퀼트 이불
        rect(g, -18, -31, 36, 3, '#fff4f6');
        rect(g, -18, -29, 36, 1, '#f4dbe0');
        for (let x = -16; x < 17; x += 4) rect(g, x, -30, 2, 1, '#f2c1c9');
        rect(g, -18, -28, 36, 20, '#f7c8d0');
        rect(g, -19, -26, 1, 16, '#e39fab');
        rect(g, 18, -26, 1, 16, '#e39fab');
        rect(g, -18, -28, 36, 2, '#fde4e8');
        for (let x = -14; x < 16; x += 5) for (let y = -23; y < -10; y += 5) rect(g, x, y, 1, 1, 'rgba(255,255,255,.55)');
        // 발치 레이스 물결 단
        rect(g, -18, -10, 36, 3, '#e39fab');
        for (let x = -18; x < 18; x += 4) ellipse(g, x + 2, -8, 2, 1.4, '#ffe9ee');
        // 발치 판
        rect(g, -22, -4, 44, 2, '#a3744d');
        rect(g, -22, -4, 44, 1, '#d8af83');
      }

      // ── 앞쪽 기둥 (방 안의 가장 앞 — 침대 모서리를 세워 감싸는 네 기둥)
      rect(g, -26, -68, 4, 66, '#c99a6b');
      rect(g, -26, -68, 1, 66, '#e6bd8e');
      rect(g, -23, -68, 1, 66, '#a3744d');
      ellipse(g, -24, -68, 2.6, 1.8, '#d8af83');
      rect(g, 22, -68, 4, 66, '#c99a6b');
      rect(g, 22, -68, 1, 66, '#e6bd8e');
      rect(g, 25, -68, 1, 66, '#96693f');
      ellipse(g, 24, -68, 2.6, 1.8, '#d8af83');
      // 기둥 밑동
      rect(g, -27, -4, 6, 3, '#a3744d');
      rect(g, -27, -4, 6, 1, '#d8af83');
      rect(g, 21, -4, 6, 3, '#a3744d');
      rect(g, 21, -4, 6, 1, '#d8af83');

      // ── 앞쪽 레이스 발란스 (지붕 아래 물결 커튼)
      rect(g, -24, -66, 48, 4, '#fff7ee');
      rect(g, -24, -66, 48, 1, '#ffffff');
      rect(g, -24, -63, 48, 1, '#f2b6c2');
      for (let x = -24; x < 24; x += 4) {
        ellipse(g, x + 2, -61, 2.2, 1.8, '#fff7ee');
        set(g, x + 2, -63, '#f9d5dc');
        set(g, x + 2, -60, '#e8d3d8');
      }
      // 지붕 위 리본 장식
      ellipse(g, 0, -73, 3.6, 2.2, '#f2b6c2');
      rect(g, -5, -75, 4, 3, '#f9d5dc');
      rect(g, 1, -75, 4, 3, '#f9d5dc');
      set(g, 0, -74, '#fff0f3');
    });
  }

  // 7) 구름 둥근 러그 (2×2, flat) — 폭신한 흰 구름 모양, 밟고 다녀도 부드러운 테두리
  function furnCloudRug(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:cloud_rug:' + r, 50, 46, function (g) {
      if (r === 3) g.scale(-1, 1);
      // 구름 가장자리 (하늘빛 그늘 테)
      ellipse(g, -12, -20, 10, 8.6, '#c3daf3');
      ellipse(g, -2, -26, 11.6, 9.4, '#c3daf3');
      ellipse(g, 10, -22, 10, 8.6, '#c3daf3');
      ellipse(g, 15, -15, 6.6, 5.6, '#c3daf3');
      ellipse(g, -16, -14, 6, 5, '#c3daf3');
      ellipse(g, 0, -15, 17, 7.6, '#c3daf3');
      // 구름 몸통 (연한 하늘빛 → 흰색)
      ellipse(g, -12, -21, 9, 7.6, '#e6f2ff');
      ellipse(g, -2, -27, 10.4, 8.2, '#eef7ff');
      ellipse(g, 10, -23, 8.8, 7.4, '#e6f2ff');
      ellipse(g, 15, -16, 5.6, 4.6, '#e6f2ff');
      ellipse(g, -16, -15, 5, 4, '#e6f2ff');
      ellipse(g, 0, -16, 15.6, 6.4, '#e6f2ff');
      // 폭신한 흰 윗면
      ellipse(g, -12, -23, 7.2, 5.6, '#ffffff');
      ellipse(g, -2, -29, 8.4, 6.2, '#ffffff');
      ellipse(g, 9, -25, 7, 5.4, '#fbfdff');
      ellipse(g, -1, -18, 11.4, 4.2, '#ffffff');
      ellipse(g, 12, -18, 3.6, 2.8, '#fbfdff');
      // 아래쪽 푸른 그늘
      ellipse(g, 0, -12, 13, 3.4, '#d3e4f8');
      ellipse(g, -10, -14, 5, 2.6, '#dcebfb');
      ellipse(g, 11, -14, 5.4, 2.6, '#dcebfb');
      // 솜털 테두리 — 바깥 구름 결을 따라 흰 점선 스티치
      for (let i = 0; i < 30; i++) {
        const a = i / 30 * Math.PI * 2;
        const px = Math.round(Math.cos(a) * 20), py = Math.round(-18 + Math.sin(a) * 11);
        if (px < -21 || px > 21) continue;
        rect(g, px, py, 1, 1, i % 2 ? 'rgba(255,255,255,.85)' : 'rgba(163,197,232,.55)');
      }
      // 작은 반짝 별과 달콤한 점
      rect(g, -7, -20, 1, 3, '#fff2b0'); rect(g, -8, -19, 3, 1, '#fff2b0');
      set(g, 6, -24, '#ffffff'); set(g, 7, -23, '#ffffff');
      set(g, 4, -15, '#f7c6d4'); set(g, 5, -15, '#f7c6d4');
      set(g, -12, -16, '#cfe0f8'); set(g, -11, -16, '#cfe0f8');
    });
  }

  // 8) 원목 다용도 수납장 (2×1) — 서랍 두 칸·바구니 칸·문짝, 위에 화분과 책
  function furnWoodCabinet(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      // 세로 (1×2)
      return sprite('furn:wood_cabinet:' + r, 34, 56, function (g) {
        shadow(g, 10, 2.8, 0.22);
        if (r === 3) g.scale(-1, 1);
        // 다리
        rect(g, -9, -4, 3, 4, '#7a5138');
        rect(g, 6, -4, 3, 4, '#7a5138');
        // 옆판
        rect(g, -12, -44, 24, 41, '#a9793f');
        rect(g, -12, -44, 1, 41, '#c99a6b');
        rect(g, 10, -44, 2, 41, '#8a5f3f');
        for (let x = -8; x < 9; x += 4) rect(g, x, -42, 1, 37, 'rgba(80,52,30,.2)');
        // 윗판
        rect(g, -13, -47, 26, 3, '#dcae7c');
        rect(g, -13, -47, 26, 1, '#f0cba0');
        rect(g, -13, -45, 26, 1, '#a3744d');
        // 윗판 위 소품 — 작은 화분
        rect(g, -6, -52, 6, 5, '#c47a58');
        rect(g, -6, -52, 6, 1, '#d98c66');
        ellipse(g, -3, -54, 3, 2.2, '#6cbb6e');
        ellipse(g, 0, -55, 2.4, 1.8, '#5f9e5a');
        // 앞쪽 모서리에 보이는 서랍 손잡이
        rect(g, -12, -36, 2, 5, '#b98352');
        rect(g, -13, -34, 1, 2, '#6f4a32');
        // 아래쪽 문짝 옆면
        rect(g, -12, -27, 1, 18, '#b98352');
      });
    }
    if (r === 2) {
      // 뒷모습 (2×1)
      return sprite('furn:wood_cabinet:2', 48, 54, function (g) {
        shadow(g, 17, 2.8, 0.22);
        rect(g, -16, -4, 4, 4, '#7a5138');
        rect(g, 12, -4, 4, 4, '#7a5138');
        rect(g, -19, -44, 38, 40, '#a3744d');
        rect(g, -19, -44, 38, 2, '#c99a6b');
        rect(g, -19, -44, 1, 40, '#b98a5f');
        rect(g, 18, -44, 1, 40, '#7a5138');
        for (let x = -15; x < 16; x += 5) rect(g, x, -41, 1, 34, 'rgba(80,52,30,.22)');
        rect(g, -19, -26, 38, 2, '#96693f');
        rect(g, -19, -26, 38, 1, 'rgba(255,240,215,.14)');
        // 대각선 보강판
        line(g, -17, -24, 16, -7, '#8a5f3f');
        line(g, 17, -24, -16, -7, '#8a5f3f');
        rect(g, -21, -47, 42, 3, '#c99a6b');
        rect(g, -21, -47, 42, 1, '#e0b585');
        // 위에 놓인 화분 뒤모습
        rect(g, -6, -52, 6, 5, '#b96f4e');
        ellipse(g, -3, -54, 3, 2.2, '#4f8c56');
        ellipse(g, 0, -55, 2.4, 1.8, '#5f9e5a');
      });
    }
    // 정면 (2×1)
    return sprite('furn:wood_cabinet:0', 48, 54, function (g) {
      shadow(g, 17, 2.8, 0.22);
      // 다리
      rect(g, -17, -5, 4, 5, '#7a5138');
      rect(g, 13, -5, 4, 5, '#7a5138');
      rect(g, -17, -5, 1, 5, '#96693f');
      rect(g, 16, -5, 1, 5, '#5e3f28');
      // 몸통
      rect(g, -19, -40, 38, 36, '#b98352');
      rect(g, -19, -40, 1, 36, '#d8a675');
      rect(g, 18, -40, 1, 36, '#8a5f3f');
      rect(g, -19, -6, 38, 2, '#96693f');
      // 윗판
      rect(g, -21, -44, 42, 4, '#dcae7c');
      rect(g, -21, -44, 42, 1, '#f0cba0');
      rect(g, -21, -41, 42, 1, '#a3744d');
      // 위쪽 서랍 두 칸
      rect(g, -17, -37, 16, 9, '#c99a6b');
      rect(g, -17, -37, 16, 1, '#e6ba8a');
      rect(g, -17, -29, 16, 1, '#96693f');
      rect(g, -15, -35, 12, 6, '#d8a675');
      rect(g, -15, -35, 12, 1, '#ecc492');
      ellipse(g, -9, -32, 1.6, 1.6, '#6f4a32');
      set(g, -10, -33, '#c99a6b');
      rect(g, 1, -37, 16, 9, '#c99a6b');
      rect(g, 1, -37, 16, 1, '#e6ba8a');
      rect(g, 1, -29, 16, 1, '#96693f');
      rect(g, 3, -35, 12, 6, '#d8a675');
      rect(g, 3, -35, 12, 1, '#ecc492');
      ellipse(g, 9, -32, 1.6, 1.6, '#6f4a32');
      set(g, 8, -33, '#c99a6b');
      // 아래 — 왼쪽 문짝 / 오른쪽 바구니 칸
      rect(g, -17, -26, 17, 19, '#c99a6b');
      rect(g, -17, -26, 17, 1, '#e6ba8a');
      rect(g, -17, -8, 17, 1, '#96693f');
      rect(g, -14, -23, 11, 14, '#d8a675');
      for (let x = -12; x < -2; x += 4) rect(g, x, -22, 1, 12, 'rgba(150,100,60,.25)');
      rect(g, -3, -17, 2, 3, '#6f4a32');
      set(g, -3, -17, '#b98352');
      // 오른쪽 열린 칸 — 라탄 바구니 두 개
      rect(g, 2, -26, 15, 19, '#7a5138');
      rect(g, 2, -26, 15, 1, '#96693f');
      rect(g, 3, -17, 13, 9, '#c9935b');
      rect(g, 3, -17, 13, 1, '#e0b583');
      for (let x = 5; x < 15; x += 3) rect(g, x, -16, 1, 7, 'rgba(120,80,45,.3)');
      rect(g, 3, -15, 13, 1, 'rgba(120,80,45,.3)');
      rect(g, 3, -13, 13, 1, 'rgba(120,80,45,.3)');
      rect(g, 4, -25, 11, 6, '#f2e6cf');
      rect(g, 4, -25, 11, 1, '#fff8ea');
      for (let x = 5; x < 15; x += 2) rect(g, x, -24, 1, 4, 'rgba(200,180,150,.45)');
      // 위에 놓인 소품 — 레이스 러너, 새싹 화분, 책 두 권
      rect(g, -16, -44, 32, 1, '#fff3e0');
      // 새싹 화분 (왼쪽)
      rect(g, -15, -50, 7, 6, '#f6f0e4');
      rect(g, -15, -50, 7, 1, '#ffffff');
      rect(g, -15, -47, 7, 1, '#9db8c8');
      rect(g, -13, -55, 1, 5, '#4f8c56');
      ellipse(g, -15, -54, 2.6, 1.8, '#6cbb6e');
      ellipse(g, -11, -55, 2.6, 1.8, '#5f9e5a');
      ellipse(g, -13, -57, 2.2, 1.6, '#7fbf6f');
      set(g, -13, -56, '#f7e9a0');
      // 책 두 권 (오른쪽)
      rect(g, 7, -47, 9, 3, '#c9615a');
      rect(g, 7, -46, 9, 1, '#f2d9a8');
      rect(g, 8, -50, 8, 3, '#4f7fae');
      rect(g, 8, -49, 8, 1, '#f2d9a8');
      // 작은 촛불
      rect(g, 14, -49, 3, 5, '#fff6e6');
      rect(g, 15, -51, 1, 2, '#f7c873');
      set(g, 15, -52, '#fff2b0');
    });
  }

  // 9) 달빛 무드등 (1×1, glow) — 원목 삼각 받침 위의 달빛 구슬, 작은 별 장식
  function furnMoonLamp(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:moon_lamp:' + r, 28, 48, function (g) {
      shadow(g, 6.8, 2, 0.18);
      if (r === 3) g.scale(-1, 1);
      // 삼각 원목 받침
      poly(g, [[-7, -15], [-5, -15], [-7, -1], [-9, -1]], '#8a5f3f');
      poly(g, [[-7, -15], [-6, -15], [-8, -1], [-9, -1]], '#b08356');
      poly(g, [[5, -15], [7, -15], [9, -1], [7, -1]], '#8a5f3f');
      poly(g, [[6, -15], [7, -15], [9, -1], [8, -1]], '#6f4a32');
      rect(g, -1, -14, 2, 13, '#a3744d');
      rect(g, -1, -14, 1, 13, '#c99a6b');
      // 놋쇠 발굽
      rect(g, -9, -2, 3, 2, '#d4af37');
      rect(g, 6, -2, 3, 2, '#d4af37');
      // 구슬 받침 고리
      rect(g, -6, -17, 12, 3, '#9c6a43');
      rect(g, -6, -17, 12, 1, '#c08a52');
      rect(g, -5, -16, 10, 1, '#d4af37');
      // 달빛 구슬 — 은은한 후광과 크레이터
      ellipse(g, 0, -27, 12, 11.6, 'rgba(255,236,150,.26)');
      ellipse(g, 0, -27, 10, 9.6, '#ffe37a');
      ellipse(g, 0, -28, 9, 8.4, '#fff0a0');
      // 오른쪽 아래 달 그림자 (초승달처럼 보이는 면)
      ellipse(g, 3, -25, 6.4, 6, '#f5d476');
      ellipse(g, 0, -29, 6.6, 5.6, '#fff6c8');
      ellipse(g, -2, -30, 4.4, 3.6, '#fffbe6');
      // 크레이터
      set(g, 4, -26, '#e9c565'); set(g, 5, -25, '#e9c565'); set(g, 3, -24, '#e9c565');
      set(g, 2, -22, '#e9c565'); set(g, -4, -26, '#f7e08a'); set(g, -5, -25, '#f7e08a');
      // 위로 매단 작은 별
      rect(g, 0, -38, 1, 2, '#d4af37');
      rect(g, -2, -41, 5, 1, '#fff0a0');
      rect(g, 0, -43, 1, 5, '#fff0a0');
      rect(g, -1, -42, 3, 3, '#fff6c8');
      set(g, 0, -41, '#ffffff');
      // 주변 반짝 별가루
      set(g, -10, -35, '#fff2ae'); set(g, 9, -38, '#fff6c2'); set(g, 11, -33, '#ffe37a');
      rect(g, 8, -36, 1, 3, '#fff2ae'); rect(g, 7, -35, 3, 1, '#fff2ae');
    });
  }

  // 10) 아늑한 원목 해먹 (3×2, 눕기) — 가로 44~48px의 넉넉한 해먹 천, A자 원목 거치대·베개·니트 담요
  //     · rot 0·2: 가로로 길게 누운 모습 (가로 3칸 × 세로 2칸)
  //     · rot 1·3: 세로로 긴 모습 (가로 2칸 × 세로 3칸) — 두 방향 모두 캐릭터가 길게 누울 수 있어요
  function furnWoodHammock(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      return sprite('furn:wood_hammock:' + r, 46, 64, function (g) {
        shadow(g, 15, 3.4, 0.22);
        if (r === 3) {
          // 위아래를 뒤집은 세로 해먹 (머리 쪽이 아래) — 천 가운데(y=-24) 기준
          g.translate(0, -24); g.scale(1, -1); g.translate(0, 24);
        }
        // 위쪽(먼 쪽) 거치대 — 가로 나무 막대와 A자 다리
        rect(g, -15, -49, 30, 3, '#a3744d');
        rect(g, -15, -49, 30, 1, '#d8af83');
        rect(g, -15, -49, 2, 3, '#8a5f3f');
        rect(g, 13, -49, 2, 3, '#8a5f3f');
        poly(g, [[-13, -46], [-9, -46], [-10, -38], [-13, -38]], '#8a5f3f');
        poly(g, [[9, -46], [13, -46], [13, -38], [10, -38]], '#8a5f3f');
        // 밧줄 고리
        line(g, -12, -46, -9, -39, '#e6d6bf');
        line(g, 12, -46, 9, -39, '#e6d6bf');
        // 해먹 천 — 가운데가 푹 가라앉은 넉넉한 바나나 모양
        poly(g, [[-12, -40], [-5, -37], [5, -37], [12, -40], [15, -28], [12, -14], [6, -9], [0, -8], [-6, -9], [-12, -14], [-15, -28]], '#8a5a44');
        poly(g, [[-12, -39], [-5, -36], [5, -36], [11, -39], [13.6, -28], [10.6, -15], [5, -10.4], [0, -9.6], [-5, -10.4], [-10.6, -15], [-13.6, -28]], '#ecdfc8');
        // 양 끝 민트빛 띠
        poly(g, [[-12, -39], [-7, -37], [-9, -26], [-13.6, -28]], '#6fa892');
        poly(g, [[12, -39], [7, -37], [9, -26], [13.6, -28]], '#6fa892');
        // 천 결 (가로로 잔물결)
        for (let y = -34; y < -12; y += 4) rect(g, -10, y, 20, 1, 'rgba(120,90,60,.16)');
        for (let x = -8; x < 9; x += 4) rect(g, x, -33, 1, 20, 'rgba(255,255,255,.18)');
        // 누운 자리 오목한 그늘
        ellipse(g, 0, -25, 8, 5, 'rgba(170,140,105,.22)');
        ellipse(g, 0, -17, 10, 3, 'rgba(150,120,88,.28)');
        // 머리 쪽 베개 (위)
        rect(g, -7, -35, 14, 6, '#f2b6a6');
        rect(g, -7, -35, 14, 2, '#ffd9cc');
        rect(g, -7, -30, 14, 1, '#d99484');
        rect(g, -3, -33, 6, 1, 'rgba(255,255,255,.45)');
        // 발치 쪽 접어 둔 니트 담요 (아래)
        rect(g, -8, -14, 16, 4, '#f4e2c2');
        rect(g, -8, -14, 16, 1, '#fff8ea');
        for (let x = -6; x < 7; x += 3) rect(g, x, -13, 1, 2, '#d9bf94');
        rect(g, 5, -11, 3, 5, '#e6d0aa');
        rect(g, 5, -7, 1, 2, '#e0cfa8'); rect(g, 7, -7, 1, 2, '#e0cfa8');
        // 천 끝 술
        for (let x = -6; x <= 6; x += 3) rect(g, x, -9, 1, 2, '#f4e2c2');
        // 아래쪽(가까운 쪽) 거치대 — 가로 막대와 다리
        rect(g, -15, -6, 30, 3, '#a3744d');
        rect(g, -15, -6, 30, 1, '#d8af83');
        rect(g, -15, -6, 2, 3, '#8a5f3f');
        rect(g, 13, -6, 2, 3, '#8a5f3f');
        poly(g, [[-13, -3], [-9, -3], [-8, 0], [-12, 0]], '#8a5f3f');
        poly(g, [[9, -3], [13, -3], [12, 0], [8, 0]], '#8a5f3f');
        ellipse(g, -13, -5, 2, 1.6, '#8a5f3f');
        ellipse(g, 13, -5, 2, 1.6, '#8a5f3f');
        // 밧줄 고리 (아래)
        line(g, -12, -6, -9, -11, '#e6d6bf');
        line(g, 12, -6, 9, -11, '#e6d6bf');
      });
    }
    // 가로 해먹 (rot 0, rot 2는 좌우 반전)
    return sprite('furn:wood_hammock:' + r, 58, 46, function (g) {
      shadow(g, 22, 3.4, 0.22);
      if (r === 2) g.scale(-1, 1);
      // 왼쪽 A자 거치대
      poly(g, [[-27, -1], [-23, -1], [-19, -38], [-22, -38]], '#a3744d');
      poly(g, [[-27, -1], [-25, -1], [-21, -38], [-22, -38]], '#c99a6b');
      poly(g, [[-18, -1], [-14, -1], [-20, -38], [-23, -38]], '#8a5f3f');
      rect(g, -28, -2, 15, 2, '#8a5f3f');
      rect(g, -28, -2, 15, 1, '#b08356');
      ellipse(g, -21, -38, 2.6, 2.2, '#a3744d');
      ellipse(g, -21, -38, 1.4, 1.2, '#d8af83');
      // 오른쪽 A자 거치대
      poly(g, [[23, -1], [27, -1], [22, -38], [19, -38]], '#a3744d');
      poly(g, [[25, -1], [27, -1], [22, -38], [21, -38]], '#c99a6b');
      poly(g, [[14, -1], [18, -1], [23, -38], [20, -38]], '#8a5f3f');
      rect(g, 13, -2, 15, 2, '#8a5f3f');
      rect(g, 13, -2, 15, 1, '#b08356');
      ellipse(g, 21, -38, 2.6, 2.2, '#a3744d');
      ellipse(g, 21, -38, 1.4, 1.2, '#d8af83');
      // 왼쪽 거치대에 감긴 덩굴 잎
      ellipse(g, -24, -20, 2.4, 1.8, '#6cbb6e');
      ellipse(g, -19, -26, 2.2, 1.6, '#5f9e5a');
      ellipse(g, -25, -31, 2, 1.5, '#7fbf6f');
      // 밧줄
      line(g, -21, -36, -22, -31, '#e6d6bf');
      line(g, 21, -36, 22, -31, '#e6d6bf');
      // 해먹 천 — 가로 44px의 넉넉한 바나나 모양 (양끝 y-32, 가운데 y-25)
      poly(g, [[-23, -33], [-12, -28], [0, -26], [12, -28], [23, -33], [21, -20], [13, -12], [0, -9], [-13, -12], [-21, -20]], '#8a5a44');
      poly(g, [[-22, -32], [-12, -27], [0, -25], [12, -27], [22, -32], [19.6, -21], [12, -13.4], [0, -10.6], [-12, -13.4], [-19.6, -21]], '#ecdfc8');
      // 양 끝 민트빛 띠와 무늬
      poly(g, [[-22, -32], [-16, -29], [-15, -16], [-19.6, -21]], '#6fa892');
      poly(g, [[22, -32], [16, -29], [15, -16], [19.6, -21]], '#6fa892');
      poly(g, [[-21, -31], [-18, -29.4], [-17.4, -19], [-19.6, -21]], '#8fc0aa');
      poly(g, [[21, -31], [18, -29.4], [17.4, -19], [19.6, -21]], '#8fc0aa');
      // 천 결
      for (let x = -14; x < 15; x += 4) rect(g, x, -22, 1, 10, 'rgba(120,90,60,.15)');
      for (let x = -12; x < 13; x += 6) rect(g, x, -17, 3, 1, 'rgba(255,255,255,.22)');
      // 가운데 누운 자리 그늘
      ellipse(g, 0, -17, 12, 4, 'rgba(160,130,95,.24)');
      ellipse(g, 0, -24, 8, 3.4, 'rgba(180,150,115,.18)');
      // 베개 (오른쪽 끝 — 눕는 캐릭터의 머리 쪽)
      ellipse(g, 16, -27, 4.6, 3.2, '#f2b6a6');
      rect(g, 12, -29, 7, 4, '#ffd9cc');
      rect(g, 12, -29, 7, 1, '#fff0e8');
      rect(g, 12, -26, 7, 1, '#d99484');
      // 접어 둔 니트 담요 (왼쪽 위에 살짝 — 발치 쪽)
      rect(g, -20, -30, 8, 4, '#f4e2c2');
      rect(g, -20, -30, 8, 1, '#fff8ea');
      for (let x = -19; x < -13; x += 2) rect(g, x, -29, 1, 2, '#d9bf94');
      rect(g, -20, -27, 3, 8, '#e6d0aa');
      rect(g, -18, -27, 1, 8, '#f4e2c2');
      rect(g, -20, -20, 1, 2, '#e0cfa8'); rect(g, -18, -20, 1, 2, '#e0cfa8');
      // 천 끝 술
      for (let x = -18; x <= 18; x += 4) rect(g, x, -11, 1, 2, '#f4e2c2');
    });
  }

  // 11) 티타임 2단 트레이 (1×1) — 황금 기둥의 2단 쟁반에 마카롱·컵케이크·미니 케이크
  function furnTeatimeTray(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:teatime_tray:' + r, 28, 44, function (g) {
      shadow(g, 6.8, 2, 0.18);
      if (r === 3) g.scale(-1, 1);
      // 둥근 황금 받침
      ellipse(g, 0, -3, 8.4, 2.6, '#a98535');
      ellipse(g, 0, -4, 7.4, 2.2, '#d4af37');
      ellipse(g, 0, -5, 5.4, 1.5, '#f2d97a');
      // 기둥
      rect(g, -1, -30, 2, 26, '#c9a13f');
      rect(g, -1, -30, 1, 26, '#e8c968');
      rect(g, 1, -30, 1, 26, 'rgba(120,90,26,.5)');
      // 꼭대기 고리 손잡이
      ellipse(g, 0, -33, 2.6, 2.4, '#c9a13f');
      
      rect(g, -1, -33, 2, 2, '#8a6a20');
      // 아래 쟁반
      ellipse(g, 0, -13, 11.6, 4, '#a98535');
      ellipse(g, 0, -14, 11, 3.4, '#fff9f2');
      ellipse(g, 0, -14.4, 9.6, 2.6, '#f2e6d6');
      ellipse(g, 0, -14.4, 6.4, 1.6, '#fffdf8');
      // 아래 쟁반 간식 — 마카롱(왼쪽)·컵케이크(오른쪽)
      rect(g, -9, -18, 5, 2, '#f28c9c');
      rect(g, -9, -19, 5, 1, '#fff0f3');
      rect(g, -9, -16, 5, 1, '#d96f82');
      rect(g, 3, -18, 5, 3, '#b8e0b2');
      rect(g, 3, -18, 5, 1, '#e2f5de');
      ellipse(g, 5, -20, 2.6, 1.8, '#8ecfa0');
      set(g, 5, -21, '#e06753');
      // 위 쟁반
      ellipse(g, 0, -24, 9.6, 3.4, '#a98535');
      ellipse(g, 0, -25, 9, 2.8, '#fff9f2');
      ellipse(g, 0, -25.4, 7.6, 2, '#f2e6d6');
      // 위 쟁반 간식 — 노란 케이크·분홍 마카롱·베리
      rect(g, -5, -29, 4, 4, '#f7c873');
      rect(g, -5, -29, 4, 1, '#fff0c8');
      rect(g, -5, -27, 4, 1, '#fff6e0');
      set(g, -3, -30, '#e06753');
      rect(g, 1, -29, 4, 2, '#f28c9c');
      rect(g, 1, -30, 4, 1, '#fff0f3');
      rect(g, 1, -27, 4, 1, '#d96f82');
      set(g, 6, -27, '#7a4b8a'); set(g, 6, -28, '#a06bb8');
      // 작은 금빛 숟가락
      line(g, 8, -20, 10, -18, '#e8c184');
    });
  }

  // 12) 행잉 덩굴 화분 (1×1) — 원목 거치대에 밧줄로 매단 테라코타 화분, 아래로 흘러내리는 덩굴
  function furnHangingVinePot(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:hanging_vine_pot:' + r, 28, 56, function (g) {
      shadow(g, 6.4, 2, 0.18);
      if (r === 3) g.scale(-1, 1);
      // 원목 거치대 — 받침판과 갈고리 기둥
      ellipse(g, 6, -2, 7.4, 2.2, '#7a5138');
      ellipse(g, 6, -3, 6.8, 1.8, '#a3744d');
      rect(g, 6, -46, 2, 43, '#a3744d');
      rect(g, 6, -46, 1, 43, '#c99a6b');
      rect(g, 8, -46, 1, 43, '#7a5138');
      // 갈고리 팔 (왼쪽으로 굽어 내려오는 곡선)
      rect(g, 6, -48, 2, 3, '#a3744d');
      rect(g, 4, -49, 4, 2, '#a3744d');
      rect(g, 2, -49, 3, 1, '#c99a6b');
      rect(g, 0, -48, 2, 2, '#a3744d');
      rect(g, -1, -46, 1, 3, '#a3744d');
      // 행잉 꼬리 장식
      ellipse(g, 6, -50, 1.8, 1.2, '#c99a6b');
      // 마크라메 밧줄 세 가닥
      line(g, 0, -45, -5, -32, '#e6d6bf');
      line(g, 0, -45, 2, -32, '#e6d6bf');
      line(g, 0, -45, 7, -32, '#d9c8ae');
      set(g, -3, -39, '#f7ecd8'); set(g, 1, -38, '#f7ecd8'); set(g, 4, -39, '#f7ecd8');
      // 테라코타 화분
      poly(g, [[-5, -31], [8, -31], [6, -23], [-3, -23]], '#c97b5b');
      rect(g, -5, -31, 1, 8, '#d98c66');
      rect(g, 6, -31, 1, 8, '#a8613f');
      rect(g, -6, -33, 15, 3, '#d98c66');
      rect(g, -6, -33, 15, 1, '#e8a27c');
      rect(g, -6, -31, 15, 1, 'rgba(120,70,45,.35)');
      // 흙과 잎이 무성한 윗부분
      ellipse(g, -5, -34, 3.4, 2.6, '#5ba362');
      ellipse(g, 2, -36, 4.2, 3, '#7cc479');
      ellipse(g, 7, -34, 3.2, 2.4, '#4a8c50');
      ellipse(g, -8, -32, 2.4, 3, '#67b86e');
      ellipse(g, 10, -32, 2, 2.6, '#5ba362');
      set(g, -1, -37, '#a8e29a'); set(g, 4, -36, '#a8e29a'); set(g, -6, -35, '#8fd687');
      // 흘러내리는 덩굴 세 줄기
      rect(g, -5, -31, 1, 4, '#4a8c50'); rect(g, -6, -27, 1, 4, '#4a8c50'); rect(g, -5, -23, 1, 4, '#5ba362');
      ellipse(g, -7, -21, 2.2, 1.5, '#7cc479'); rect(g, -6, -19, 1, 4, '#4a8c50');
      ellipse(g, -8, -14, 2, 1.4, '#5ba362'); rect(g, -7, -13, 1, 3, '#67b86e');
      rect(g, 7, -31, 1, 5, '#4a8c50'); rect(g, 8, -26, 1, 4, '#5ba362');
      ellipse(g, 7, -24, 2.2, 1.5, '#7cc479'); rect(g, 7, -22, 1, 5, '#4a8c50');
      ellipse(g, 9, -18, 2, 1.4, '#67b86e'); rect(g, 8, -17, 1, 4, '#4a8c50');
      ellipse(g, 7, -12, 2, 1.4, '#5ba362');
      rect(g, 1, -23, 1, 5, '#67b86e'); ellipse(g, 0, -19, 2, 1.5, '#8fd687');
      rect(g, 1, -17, 1, 3, '#67b86e');
      // 작은 분홍 꽃 두 송이
      rect(g, -8, -22, 2, 2, '#f2a8c4'); set(g, -8, -21, '#fff0a8');
      rect(g, 9, -26, 2, 2, '#f7c1d4'); set(g, 9, -25, '#fff0a8');
    });
  }

  // 13) 파스텔 원목 벤치 (3×1, 앉기) — 민트빛 등받이와 쿠션, 넉넉한 3칸 폭
  function furnPastelBench(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      // 세로 (1×3) — 등받이가 오른쪽, 앉는 쪽은 왼쪽
      return sprite('furn:pastel_bench:' + r, 32, 64, function (g) {
        shadow(g, 9, 3.2, 0.22);
        if (r === 3) g.scale(-1, 1);
        // 다리 (가까운 쪽·먼 쪽)
        rect(g, -8, -8, 4, 8, '#a3744d');
        rect(g, -8, -8, 1, 8, '#c99a6b');
        rect(g, 4, -7, 3, 7, '#8a5f3f');
        rect(g, -8, -48, 3, 6, '#8a5f3f');
        // 발받침 가로대
        rect(g, -8, -3, 12, 1, '#8a5f3f');
        // 좌방석 — 민트빛 쿠션 세 칸
        rect(g, -9, -45, 16, 35, '#a9dcc0');
        rect(g, -9, -45, 1, 35, '#c9eed9');
        rect(g, -9, -45, 16, 2, '#c9eed9');
        rect(g, 5, -45, 2, 35, '#8ec2a3');
        for (let y = -33; y < -12; y += 12) {
          rect(g, -8, y, 14, 1, 'rgba(95,150,120,.38)');
          rect(g, -8, y + 1, 14, 1, 'rgba(255,255,255,.22)');
        }
        // 좌석 앞면 (아래쪽) 원목 판
        rect(g, -10, -13, 19, 5, '#b08356');
        rect(g, -10, -13, 19, 1, '#d8af83');
        rect(g, -10, -9, 19, 1, '#8a5f3f');
        // 등받이 (오른쪽) — 민트 패널과 원목 기둥
        rect(g, 5, -50, 6, 40, '#9ccfb3');
        rect(g, 5, -50, 1, 40, '#c7e8d4');
        rect(g, 10, -50, 3, 40, '#a3744d');
        rect(g, 10, -50, 1, 40, '#c99a6b');
        rect(g, 12, -50, 1, 40, '#7a5138');
        for (let y = -46; y < -12; y += 8) rect(g, 5, y, 6, 1, 'rgba(95,150,120,.35)');
        rect(g, 9, -49, 4, 2, '#d8af83');
        rect(g, 9, -12, 4, 2, '#8a5f3f');
        // 팔걸이 두 개 (먼 쪽·가까운 쪽)
        rect(g, -10, -51, 21, 4, '#b08356');
        rect(g, -10, -51, 21, 1, '#d8af83');
        ellipse(g, -10, -49, 2.2, 2.2, '#b08356');
        rect(g, -10, -15, 21, 4, '#b08356');
        rect(g, -10, -15, 21, 1, '#d8af83');
        ellipse(g, -10, -13, 2.2, 2.2, '#b08356');
        rect(g, 7, -47, 2, 32, '#8a5f3f');
        // 분홍 쿠션 (먼 쪽 기대)
        rect(g, -6, -45, 9, 7, '#f6c1cc');
        rect(g, -6, -45, 9, 1, '#ffe2e8');
        set(g, -3, -42, '#fff0f3'); set(g, 0, -41, '#fff0f3');
      });
    }
    if (r === 2) {
      // 뒷모습 (3×1)
      return sprite('furn:pastel_bench:2', 56, 44, function (g) {
        shadow(g, 23, 3.2, 0.2);
        rect(g, -22, -9, 4, 9, '#8a5f3f');
        rect(g, 18, -9, 4, 9, '#8a5f3f');
        rect(g, -26, -28, 4, 17, '#a3744d');
        rect(g, 22, -28, 4, 17, '#a3744d');
        // 등받이 뒤 — 원목 가로살과 민트 판
        rect(g, -24, -35, 48, 3, '#a3744d');
        rect(g, -24, -35, 48, 1, '#c99a6b');
        rect(g, -23, -32, 46, 13, '#9ccfb3');
        rect(g, -23, -32, 46, 1, '#c7e8d4');
        rect(g, -23, -20, 46, 2, '#96593f');
        for (let x = -20; x < 22; x += 8) rect(g, x, -30, 1, 10, 'rgba(95,150,120,.35)');
        // 좌석 뒤쪽과 아래 틀
        rect(g, -25, -18, 50, 4, '#c99a6b');
        rect(g, -25, -18, 50, 1, '#e0b585');
        rect(g, -25, -13, 50, 3, '#b08356');
        rect(g, -25, -10, 50, 1, '#8a5f3f');
      });
    }
    // 정면 (3×1)
    return sprite('furn:pastel_bench:0', 56, 44, function (g) {
      shadow(g, 23, 3.2, 0.2);
      // 다리
      rect(g, -22, -10, 4, 10, '#a3744d');
      rect(g, -22, -10, 1, 10, '#c99a6b');
      rect(g, 18, -10, 4, 10, '#a3744d');
      rect(g, 21, -10, 1, 10, '#8a5f3f');
      // 등받이 윗대 (원목)
      rect(g, -24, -36, 48, 3, '#b08356');
      rect(g, -24, -36, 48, 1, '#d8af83');
      // 등받이 민트 패널
      rect(g, -23, -33, 46, 14, '#a8d5ba');
      rect(g, -23, -33, 46, 2, '#c7e8d4');
      rect(g, -23, -20, 46, 1, '#8ec2a3');
      for (let x = -19; x < 22; x += 8) rect(g, x, -30, 1, 10, 'rgba(110,170,135,.42)');
      for (let x = -15; x < 20; x += 8) rect(g, x, -30, 1, 10, 'rgba(255,255,255,.28)');
      // 등받이 아래 가로대
      rect(g, -25, -20, 50, 2, '#a3744d');
      rect(g, -25, -20, 50, 1, '#d8af83');
      // 좌방석 — 민트빛 쿠션 (넉넉한 3칸)
      rect(g, -25, -18, 50, 5, '#a9dcc0');
      rect(g, -25, -18, 50, 1, '#d2f3e2');
      rect(g, -25, -14, 50, 1, '#8ec2a3');
      for (let x = -17; x < 20; x += 16) rect(g, x, -17, 1, 3, 'rgba(95,150,120,.32)');
      // 앞쪽 원목 판과 아래 틀
      rect(g, -26, -13, 52, 4, '#b08356');
      rect(g, -26, -13, 52, 1, '#d8af83');
      rect(g, -26, -10, 52, 1, '#8a5f3f');
      for (let x = -22; x < 24; x += 10) rect(g, x, -12, 5, 1, 'rgba(120,84,50,.25)');
      // 양옆 팔걸이 — 둥근 끝의 원목 팔
      rect(g, -26, -29, 5, 19, '#a3744d');
      rect(g, -26, -29, 5, 2, '#c99a6b');
      ellipse(g, -26, -25, 2.2, 3.2, '#a3744d');
      rect(g, 21, -29, 5, 19, '#a3744d');
      rect(g, 21, -29, 5, 2, '#c99a6b');
      ellipse(g, 26, -25, 2.2, 3.2, '#a3744d');
      // 분홍 쿠션 (오른쪽 기대)
      rect(g, 10, -30, 10, 9, '#f6c1cc');
      rect(g, 10, -30, 10, 1, '#ffe2e8');
      rect(g, 10, -22, 10, 1, '#e6a6b4');
      rect(g, 13, -27, 4, 1, '#fff0f3');
      set(g, 14, -25, '#fff0f3'); set(g, 16, -24, '#fff0f3');
      // 왼쪽 좌석에 놓인 작은 니트 담요
      rect(g, -20, -19, 9, 3, '#f4e2c2');
      rect(g, -20, -19, 9, 1, '#fff8ea');
      for (let x = -18; x < -11; x += 2) rect(g, x, -17, 1, 1, '#d9bf94');
    });
  }

  // 14) 빈티지 라탄 바구니 세트 (2×1) — 크기 다른 라탄 바구니 두 개와 포근한 니트 담요
  function furnRattanBasketSet(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 1 || r === 3) {
      // 세로 (1×2)
      return sprite('furn:rattan_basket_set:' + r, 34, 54, function (g) {
        shadow(g, 11, 3, 0.22);
        if (r === 3) g.scale(-1, 1);
        // 작은 바구니 (뒤쪽 위)
        poly(g, [[-8, -44], [8, -44], [7, -28], [-7, -28]], '#b88352');
        for (let y = -42; y < -29; y += 3) rect(g, -7, y, 14, 1, 'rgba(120,80,45,.3)');
        for (let x = -6; x < 7; x += 3) rect(g, x, -43, 1, 14, 'rgba(255,238,200,.25)');
        ellipse(g, 0, -44, 8.4, 2.4, '#d9a565');
        ellipse(g, 0, -44.6, 7, 1.6, '#8a5a2b');
        ellipse(g, 0, -45.4, 7.8, 1.4, '#e6bc84');
        // 작은 바구니 안 — 분홍 털실 두 덩이
        ellipse(g, -2, -45, 3, 1.8, '#f2a8c4');
        ellipse(g, 3, -46, 2.6, 1.6, '#f7c6d8');
        line(g, 1, -45, 5, -40, '#e8a0ba');
        // 큰 바구니 (앞쪽 아래)
        poly(g, [[-12, -29], [12, -29], [10, -2], [-10, -2]], '#c9935b');
        for (let y = -27; y < -3; y += 4) rect(g, -11, y, 22, 1, 'rgba(120,80,45,.32)');
        for (let y = -25; y < -4; y += 4) rect(g, -10, y, 20, 1, 'rgba(255,238,200,.2)');
        for (let x = -9; x < 10; x += 4) rect(g, x, -27, 1, 24, 'rgba(120,80,45,.22)');
        ellipse(g, 0, -29, 12.4, 3.2, '#d9a565');
        ellipse(g, 0, -29.4, 11, 2.4, '#8a5a2b');
        ellipse(g, 0, -30.6, 11.8, 2, '#e6bc84');
        // 양옆 손잡이 고리
        ellipse(g, -12.4, -24, 2, 2.6, '#a87442'); ellipse(g, -12.4, -24, 1, 1.4, '#f6ecd9');
        ellipse(g, 12.4, -24, 2, 2.6, '#a87442'); ellipse(g, 12.4, -24, 1, 1.4, '#f6ecd9');
        // 바구니 위 니트 담요 — 위에 폭신 접어 두고 앞으로 흘러내림
        rect(g, -8, -33, 15, 4, '#f6ecd9');
        rect(g, -8, -33, 15, 1, '#fff8ea');
        rect(g, -5, -30, 9, 12, '#f2e6cf');
        rect(g, -5, -30, 1, 12, '#fbf2e0');
        rect(g, 3, -30, 1, 12, '#d9c8a8');
        for (let y = -29; y < -19; y += 2) rect(g, -3, y, 5, 1, '#d9c8a8');
        for (let x = -4; x <= 3; x += 2) rect(g, x, -18, 1, 2, '#e0cfa8');
      });
    }
    if (r === 2) {
      // 뒷모습 (2×1)
      return sprite('furn:rattan_basket_set:2', 48, 42, function (g) {
        shadow(g, 18, 3, 0.2);
        // 작은 바구니 (뒤 오른쪽)
        poly(g, [[4, -18], [20, -18], [19, -2], [5, -2]], '#b88352');
        for (let y = -16; y < -3; y += 4) rect(g, 5, y, 14, 1, 'rgba(120,80,45,.3)');
        for (let x = 6; x < 19; x += 4) rect(g, x, -16, 1, 13, 'rgba(255,238,200,.22)');
        ellipse(g, 12, -18, 8.4, 2.4, '#d9a565');
        ellipse(g, 12, -19.4, 7.8, 1.4, '#e6bc84');
        // 큰 바구니 (앞 왼쪽)
        poly(g, [[-20, -27], [2, -27], [0, -2], [-18, -2]], '#b88352');
        for (let y = -25; y < -3; y += 4) rect(g, -19, y, 20, 1, 'rgba(120,80,45,.32)');
        for (let x = -17; x < 1; x += 4) rect(g, x, -25, 1, 22, 'rgba(255,238,200,.22)');
        ellipse(g, -9, -27, 11, 2.8, '#d9a565');
        ellipse(g, -9, -28.4, 10.4, 1.8, '#e6bc84');
        // 담요 끝이 뒤로 살짝 보임
        rect(g, -4, -29, 8, 3, '#f2e6cf');
        rect(g, -4, -29, 8, 1, '#fff8ea');
      });
    }
    // 정면 (2×1)
    return sprite('furn:rattan_basket_set:0', 48, 42, function (g) {
      shadow(g, 18, 3, 0.2);
      // ── 작은 바구니 (오른쪽)
      poly(g, [[4, -17], [20, -17], [19, -2], [5, -2]], '#b88352');
      for (let y = -15; y < -3; y += 4) rect(g, 5, y, 14, 1, 'rgba(120,80,45,.3)');
      for (let y = -13; y < -4; y += 4) rect(g, 6, y, 12, 1, 'rgba(255,238,200,.22)');
      for (let x = 7; x < 19; x += 3) rect(g, x, -15, 1, 12, 'rgba(120,80,45,.2)');
      ellipse(g, 12, -17, 8.4, 2.4, '#d9a565');
      ellipse(g, 12, -17.4, 7.2, 1.6, '#8a5a2b');
      ellipse(g, 12, -18.4, 8, 1.4, '#e6bc84');
      // 손잡이 고리
      ellipse(g, 20, -13, 1.8, 2.4, '#a87442'); rect(g, 20, -13, 1, 2, '#7a5138');
      // 작은 바구니 안 — 접은 수건과 분홍 털실
      rect(g, 6, -21, 7, 4, '#e6d4e4');
      rect(g, 6, -21, 7, 1, '#f6edf6');
      rect(g, 6, -19, 7, 1, '#c9b2cf');
      ellipse(g, 15, -21, 2.8, 2.4, '#f2a8c4');
      ellipse(g, 15, -22, 2.4, 1.6, '#f9cfdd');
      line(g, 16, -20, 19, -15, '#e8a0ba');
      // ── 큰 바구니 (왼쪽) — 라탄 엮음이 선명한 둥근 바구니
      poly(g, [[-20, -28], [1, -28], [-1, -2], [-18, -2]], '#c9935b');
      // 엮음 결 — 가로 줄과 세로 기둥이 번갈아
      for (let y = -26; y < -3; y += 4) {
        rect(g, -19, y, 20, 1, 'rgba(120,80,45,.34)');
        rect(g, -18, y + 2, 18, 1, 'rgba(255,238,200,.26)');
      }
      for (let x = -17; x < 0; x += 4) rect(g, x, -26, 1, 23, 'rgba(120,80,45,.24)');
      for (let x = -15; x < 0; x += 8) {
        for (let y = -24; y < -4; y += 8) rect(g, x, y, 2, 2, 'rgba(255,240,205,.55)');
      }
      // 바구니 입구와 굵은 테두리
      ellipse(g, -9, -28, 11, 2.8, '#d9a565');
      ellipse(g, -9, -28.4, 9.6, 2, '#8a5a2b');
      ellipse(g, -9, -29.6, 10.4, 1.6, '#e6bc84');
      // 양옆 손잡이 고리
      ellipse(g, -20.4, -22, 2, 2.6, '#a87442');
      ellipse(g, -20.4, -22, 1, 1.4, '#7a5138');
      ellipse(g, 1.4, -22, 2, 2.6, '#a87442');
      ellipse(g, 1.4, -22, 1, 1.4, '#7a5138');
      // ── 큰 바구니에 얹은 포근한 크림 니트 담요
      // 위쪽에 폭신하게 접힌 부분
      rect(g, -12, -33, 15, 4, '#f6ecd9');
      rect(g, -12, -33, 15, 1, '#fff8ea');
      rect(g, -12, -30, 15, 1, '#d9c8a8');
      // 앞으로 흘러내린 부분 — 굵은 니트 세로 골
      rect(g, -9, -29, 8, 15, '#f2e6cf');
      rect(g, -9, -29, 1, 15, '#fbf2e0');
      rect(g, -2, -29, 1, 15, '#d9c8a8');
      for (let y = -28; y < -16; y += 2) rect(g, -7, y, 4, 1, '#d9c8a8');
      rect(g, -6, -21, 5, 3, '#e6d5b6');
      rect(g, -6, -21, 5, 1, '#fbf2e0');
      // 담요 술
      for (let x = -9; x <= -2; x += 2) rect(g, x, -14, 1, 2, '#e0cfa8');
      // 담요와 바구니 사이 그늘
      rect(g, -1, -29, 1, 15, 'rgba(90,58,30,.2)');
    });
  }

  // 15) 미니 온실 테라리움 (1×1) — 초록 철제 틀의 유리 온실, 이끼·다육·작은 꽃·버섯
  function furnMiniTerrarium(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:mini_terrarium:' + r, 28, 50, function (g) {
      shadow(g, 7.6, 2.2, 0.18);
      if (r === 3) g.scale(-1, 1);
      // 나무 받침
      rect(g, -10, -7, 20, 4, '#7c563a');
      rect(g, -10, -7, 20, 1, '#9a6f4c');
      rect(g, -10, -4, 20, 1, '#5e3f28');
      rect(g, -10, -7, 1, 4, '#96693f');
      rect(g, -9, -3, 3, 3, '#5e3f28');
      rect(g, 6, -3, 3, 3, '#5e3f28');
      // 유리 온실 바깥 철제 틀 (집 모양)
      poly(g, [[0, -45], [-11, -33], [-11, -7], [11, -7], [11, -33]], '#4f6258');
      // 유리면 — 왼쪽 밝은 하늘빛, 오른쪽 살짝 짙은 하늘빛
      poly(g, [[0, -43], [-9.4, -32.4], [-9.4, -8.4], [0, -8.4]], '#d8f3fa');
      poly(g, [[0, -43], [9.4, -32.4], [9.4, -8.4], [0, -8.4]], '#c2e6f0');
      // 지붕 유리 광택
      poly(g, [[-1, -42], [-7, -34], [-9, -32.4], [0, -43]], 'rgba(255,255,255,.55)');
      rect(g, -7, -33, 1, 5, 'rgba(255,255,255,.45)');
      rect(g, -8, -28, 1, 3, 'rgba(255,255,255,.28)');
      // 철제 기둥 — 가운데 용마루와 처마, 밑 테두리
      line(g, 0, -44, 0, -8, '#5d7368');
      line(g, -11, -33, 11, -33, '#5d7368');
      rect(g, -10, -10, 20, 2, '#5d7368');
      rect(g, 10, -33, 1, 25, '#465a50');
      // 유리 위 빗방울·반짝
      set(g, 5, -29, '#ffffff'); set(g, 6, -28, '#ffffff'); set(g, 7, -27, '#eaf9ff');
      set(g, -5, -22, 'rgba(255,255,255,.7)'); set(g, 4, -19, 'rgba(255,255,255,.55)');
      // 흙과 자갈
      rect(g, -9, -14, 18, 6, '#7c563a');
      rect(g, -9, -14, 18, 1, '#96693f');
      rect(g, -9, -9, 18, 1, '#5e3f28');
      set(g, -6, -12, '#b08a60'); set(g, -1, -11, '#b08a60'); set(g, 5, -12, '#9a6f4c');
      ellipse(g, -4, -11, 1.6, 1, '#f0e4cc'); ellipse(g, 6, -10, 1.4, 0.9, '#e6d6ba');
      // 식물 — 다육과 작은 양치, 이끼
      ellipse(g, -4, -18, 3.4, 3.6, '#5ba362');
      ellipse(g, -7, -15, 2.6, 2.4, '#7cc479');
      ellipse(g, -1, -16, 2.8, 2.6, '#4f9c58');
      ellipse(g, 4, -17, 3.2, 3.4, '#6fbb72');
      ellipse(g, 7, -14, 2.2, 2, '#4a8c50');
      ellipse(g, 0, -13, 5, 1.8, '#5f9e5a');
      set(g, -5, -20, '#a8e29a'); set(g, 5, -19, '#a8e29a');
      // 작은 꽃과 버섯
      rect(g, -5, -22, 2, 2, '#ff8f9e'); set(g, -5, -21, '#fff0a8');
      rect(g, 4, -21, 2, 2, '#fff099'); set(g, 4, -20, '#e08a3a');
      rect(g, 1, -15, 1, 2, '#fff6e6');
      rect(g, 0, -16, 3, 1, '#e06753');
      set(g, 1, -17, '#f28c7a');
      // 위 고리 손잡이
      ellipse(g, 0, -45, 2.2, 1.6, '#6b8075');
      
      // 유리 앞면 아래 반짝
      set(g, -7, -12, 'rgba(255,255,255,.5)');
    });
  }

  /* 🔨 2026-12-31(?v=20261231b) 보석 세공 작업대 — 보석 장식 가구 8종 (모두 1×1 · rot 3은 좌우 반전)
     · 외곽선은 까만·초진갈색 금지 — 호두나무(#6e4a2c·#8a5f3f)·황동(#c9a230)·보석 그림자 톤만 씁니다.
     · ① 집 꾸미기 5종(자수정 무드등·투명 수정 꽃방·황금 테두리 거울·별빛 보석함·대형 원석 클러스터) + ③ 전설 한정 3종(달빛 오르골·무지개 프리즘 모빌·전설의 다이아 트로피) */
  function furnGemAmethystLamp(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:gem_amethyst_lamp:' + r, 32, 54, function (g) {
      shadow(g, 7.6, 2.2, 0.2);
      if (r === 3) g.scale(-1, 1);
      // 호두나무 받침 + 황동 기둥
      ellipse(g, 0, -4, 8.6, 2.8, '#6e4a2c');
      ellipse(g, 0, -5, 8, 2.4, '#8a5f3f');
      ellipse(g, 0, -7, 5.4, 1.6, '#b07d4f');
      rect(g, -2, -10, 4, 4, '#c9a230');
      rect(g, -2, -10, 1, 4, '#f2d27c');
      rect(g, -4, -11, 8, 2, '#8a6a2a');
      // 자수정 구슬 — 은은한 보랏빛 후광
      ellipse(g, 0, -27, 13, 11.6, 'rgba(176,120,232,.18)');
      ellipse(g, 0, -27, 10.4, 9.6, '#7d4ab8');
      ellipse(g, 0, -27, 9, 8.2, '#a06bd8');
      ellipse(g, -1.5, -29.4, 6.2, 5.2, '#c79bee');
      ellipse(g, -3, -31, 3.2, 2.2, '#ead4ff');
      ellipse(g, 4, -23, 3.4, 2.4, '#6f45a6');
      // 꼭대기 황동 고리
      rect(g, -2, -39, 4, 2, '#c9a230'); rect(g, -1, -41, 2, 2, '#e2c067');
      // 반짝 별가루
      rect(g, 9, -38, 1, 3, '#fff2c8'); rect(g, 8, -37, 3, 1, '#fff2c8');
      set(g, -11, -33, '#f2e6ff'); set(g, 11, -23, '#e8d4ff'); set(g, -9, -17, '#ffffff');
    }, 4);
  }

  function furnGemCrystalVase(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:gem_crystal_vase:' + r, 32, 54, function (g) {
      shadow(g, 7.2, 2.1, 0.18);
      if (r === 3) g.scale(-1, 1);
      // 석영 유리 꽃방 — 넓은 배와 가는 목
      ellipse(g, 0, -11, 8.6, 8.2, '#9fc9dc');
      ellipse(g, 0, -11.4, 7.6, 7.2, '#d4f0fa');
      ellipse(g, -2, -13, 4.6, 4.2, '#eefbff');
      rect(g, -3, -22, 6, 7, '#bfe3f2');
      rect(g, -4, -24, 8, 2, '#d9f3fc');
      rect(g, -4, -24, 8, 1, '#f4fdff');
      rect(g, -7, -12, 2, 6, 'rgba(255,255,255,.8)');
      set(g, 4, -9, 'rgba(255,255,255,.6)'); set(g, 3, -14, 'rgba(255,255,255,.45)');
      // 물·줄기·잎
      ellipse(g, 0, -6.5, 6, 2.2, 'rgba(120,190,225,.55)');
      rect(g, -1, -32, 2, 10, '#5a9a5f'); rect(g, 0, -32, 1, 10, '#7fc07c');
      ellipse(g, -4.4, -25, 2.8, 1.4, '#6db26f'); ellipse(g, 4.4, -24, 2.6, 1.3, '#5a9a5f');
      // 수정 꽃 3송이
      [[-6, -34, '#f6b8d0', '#ffd9e6'], [0, -38, '#a8d4f2', '#d6ecfc'], [6, -33, '#f9e2a8', '#fff2c8']].forEach(function (q) {
        rect(g, q[0] - 2, q[1], 4, 1, q[3]); rect(g, q[0] - 1, q[1] - 2, 2, 2, q[2]); rect(g, q[0] - 2, q[1] + 1, 4, 2, q[2]);
        set(g, q[0], q[1], '#fffaf0');
      });
      set(g, -10, -30, '#eefbff'); set(g, 10, -24, '#fff2c8');
    }, 4);
  }

  function furnGemGoldMirror(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:gem_gold_mirror:' + r, 30, 68, function (g) {
      shadow(g, 8.2, 2.2, 0.2);
      if (r === 3) g.scale(-1, 1);
      // 호두나무 받침
      rect(g, -9, -6, 18, 4, '#6e4a2c'); rect(g, -9, -6, 18, 1, '#9a6a42');
      rect(g, -9, -3, 3, 3, '#7a5231'); rect(g, 6, -3, 3, 3, '#7a5231');
      // 아치 황금 테두리
      ellipse(g, 0, -36, 11.4, 25, '#a8802a');
      rect(g, -11.4, -36, 22.8, 30, '#a8802a');
      ellipse(g, 0, -36, 10.2, 23.6, '#e2c067');
      rect(g, -10.2, -36, 20.4, 28.4, '#e2c067');
      ellipse(g, -2, -38, 8.2, 21, '#f4d987');
      rect(g, -8, -35, 16, 25, '#f4d987');
      // 거울면 (하늘빛)
      ellipse(g, 0, -36, 7.8, 20.4, '#bfe0f2');
      rect(g, -7.8, -36, 15.6, 24, '#bfe0f2');
      ellipse(g, -1, -38, 6, 17, '#d9eef9');
      // 사선 반사 하이라이트
      for (let i = 0; i < 6; i++) { rect(g, -5 + i, -50 + i, 2, 2, 'rgba(255,255,255,.72)'); rect(g, -5 + i, -44 + i, 1, 3, 'rgba(255,255,255,.45)'); }
      // 아래 장식·루비
      rect(g, -12, -8, 24, 2, '#c9a230'); rect(g, -12, -8, 24, 1, '#f4d987');
      set(g, 0, -13, '#ffd0d6'); rect(g, -1, -12, 3, 2, '#e24a5a'); set(g, 0, -10, '#a02a3a');
      // 꼭대기 황동 장식
      ellipse(g, 0, -62, 2.4, 2.2, '#e2c067'); set(g, 0, -63, '#fff2c8'); ellipse(g, 0, -62, 1.2, 1.1, '#c9a230');
    }, 4);
  }

  function furnGemStarJewelbox(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:gem_star_jewelbox:' + r, 32, 44, function (g) {
      shadow(g, 8.2, 2.2, 0.2);
      if (r === 3) g.scale(-1, 1);
      // 열린 뚜껑
      poly(g, [[-10, -18], [10, -18], [8, -27], [-8, -27]], '#3f7f8f');
      poly(g, [[-8.4, -18.6], [8.4, -18.6], [6.8, -25.8], [-6.8, -25.8]], '#5fa3b0');
      rect(g, -1, -25, 2, 5, '#fff0a0'); rect(g, -3, -23, 6, 1, '#fff0a0'); set(g, 0, -23, '#ffffff');
      // 함 몸통
      rect(g, -10, -18, 20, 14, '#2f6a78');
      rect(g, -10, -18, 20, 1, '#e2c067');
      rect(g, -9, -16, 18, 10, '#3f8f9f');
      rect(g, -9, -16, 18, 1, '#6fbac6');
      rect(g, -10, -5, 20, 2, '#c9a230');
      // 앞면 보석 3개
      rect(g, -6, -12, 3, 3, '#e24a5a'); set(g, -6, -12, '#ffd0d6');
      rect(g, -1, -12, 3, 3, '#57c07a'); set(g, -1, -12, '#d6f7e0');
      rect(g, 4, -12, 3, 3, '#4f86d8'); set(g, 4, -12, '#c8e0ff');
      // 받침
      rect(g, -11, -4, 22, 2, '#6e4a2c'); rect(g, -11, -4, 22, 1, '#9a6a42');
      // 반짝 별빛
      rect(g, 9, -30, 1, 3, '#fff2c8'); rect(g, 8, -29, 3, 1, '#fff2c8'); set(g, -12, -26, '#fff2c8'); set(g, 11, -21, '#fff6dc');
    }, 4);
  }

  function furnGemRockCluster(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:gem_rock_cluster:' + r, 34, 48, function (g) {
      shadow(g, 10, 2.6, 0.22);
      if (r === 3) g.scale(-1, 1);
      // 화강암 바위 받침
      ellipse(g, 0, -8, 13, 8, '#8f8a7c');
      ellipse(g, -1, -10, 11.4, 6.6, '#b8b3a6');
      ellipse(g, -3, -12, 7, 3.6, '#d4cfc1');
      set(g, -6, -9, '#98937f'); set(g, 5, -8, '#98937f'); set(g, 2, -6, '#a8a294'); set(g, -8, -6, '#98937f');
      // 자수정 결정
      poly(g, [[-9, -10], [-6, -32], [-3, -10]], '#7d4ab8'); poly(g, [[-8, -10], [-6, -32], [-6, -10]], '#a06bd8'); set(g, -6, -29, '#ead4ff');
      poly(g, [[-4, -10], [0, -41], [4, -10]], '#6f45a6'); poly(g, [[-3, -10], [0, -41], [1, -10]], '#a06bd8'); set(g, 0, -37, '#ead4ff'); set(g, -1, -26, '#c79bee');
      poly(g, [[3, -10], [8, -31], [11, -10]], '#7d4ab8'); poly(g, [[4, -10], [8, -31], [8, -10]], '#b584e8'); set(g, 8, -28, '#ead4ff');
      // 흰 수정 조각
      poly(g, [[-1, -8], [2, -20], [4, -8]], '#cfeefa'); set(g, 2, -18, '#ffffff');
      // 반짝
      rect(g, -12, -31, 1, 3, '#f2e6ff'); rect(g, -13, -30, 3, 1, '#f2e6ff'); set(g, 1, -34, '#fff2c8'); set(g, -4, -21, '#ffffff');
    }, 4);
  }

  function furnGemMoonOrb(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:gem_moon_orb:' + r, 34, 58, function (g) {
      shadow(g, 8.6, 2.3, 0.2);
      if (r === 3) g.scale(-1, 1);
      // 호두나무 오르골 상자
      rect(g, -10, -14, 20, 12, '#6e4a2c');
      rect(g, -10, -14, 20, 2, '#a3744d');
      rect(g, -9, -12, 18, 8, '#8a5f3f');
      rect(g, -9, -12, 18, 1, '#b58458');
      rect(g, -10, -4, 20, 2, '#7a5231');
      // 황동 장식
      rect(g, 8, -10, 3, 3, '#e2c067'); set(g, 9, -9, '#8a6a2a');
      rect(g, -6, -9, 12, 1, '#e2c067'); set(g, -4, -9, '#e24a5a'); set(g, 0, -9, '#4f86d8'); set(g, 4, -9, '#57c07a');
      // 유리 돔 (달빛 밤하늘)
      ellipse(g, 0, -30, 11.4, 10.6, '#a8c6dc');
      ellipse(g, 0, -30, 10, 9.2, '#3f5578');
      ellipse(g, 0, -31, 8.6, 7.6, '#4f6a92');
      // 초승달
      ellipse(g, -1, -31, 5.2, 5.2, '#ffe27a');
      ellipse(g, 1.4, -32.4, 4.2, 4.2, '#4f6a92');
      // 별
      set(g, -5, -37, '#fff6dc'); set(g, 5, -35, '#fff6dc'); set(g, 6, -27, '#fff2c8'); set(g, -4, -24, '#fff2c8');
      rect(g, 4, -39, 1, 3, '#fff6dc'); rect(g, 3, -38, 3, 1, '#fff6dc');
      // 유리 하이라이트
      rect(g, -8, -36, 1, 5, 'rgba(255,255,255,.55)'); set(g, -7, -38, 'rgba(255,255,255,.6)');
      // 꼭대기 황동 고리
      rect(g, -2, -42, 4, 2, '#c9a230'); rect(g, -1, -44, 2, 2, '#e2c067');
      // 태엽 감기 열쇠
      rect(g, -14, -10, 4, 2, '#c9a230'); ellipse(g, -15, -9, 2.4, 2.6, '#e2c067'); ellipse(g, -15, -9, 1.1, 1.2, '#8a6a2a');
    }, 4);
  }

  function furnGemRainbowMobile(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:gem_rainbow_mobile:' + r, 32, 68, function (g) {
      shadow(g, 7.4, 2.2, 0.2);
      if (r === 3) g.scale(-1, 1);
      // 원목 받침 + 황동 기둥
      ellipse(g, 0, -4, 8, 2.6, '#6e4a2c'); ellipse(g, 0, -5, 7.4, 2.2, '#8a5f3f'); ellipse(g, 0, -7, 4.6, 1.4, '#b07d4f');
      rect(g, -1, -48, 2, 42, '#c9a230'); rect(g, -1, -48, 1, 42, '#f2d27c');
      // 고리·가로 막대
      ellipse(g, 0, -50, 2.4, 2, '#e2c067');
      rect(g, -11, -44, 22, 2, '#c9a230'); rect(g, -11, -44, 22, 1, '#f2d27c');
      // 실
      [-9, -4, 3, 9].forEach(function (x, i) { rect(g, x, -42, 1, 4 + i, '#e6d6bf'); });
      // 프리즘 결정 4색
      [[-9, -34, '#e87a8a', '#ffd0d6'], [-4, -32, '#f2c46a', '#fff0c8'], [3, -30, '#7fd38f', '#d6f7e0'], [9, -28, '#7fa8e8', '#d0e2ff']].forEach(function (q) {
        poly(g, [[q[0], q[1] - 5], [q[0] + 3, q[1]], [q[0], q[1] + 5], [q[0] - 3, q[1]]], q[2]);
        rect(g, q[0] - 1, q[1] - 2, 1, 3, q[3]);
        set(g, q[0], q[1] - 1, '#ffffff');
      });
      // 무지개빛 반짝
      set(g, -12, -22, '#ffd0d6'); set(g, 12, -20, '#d0e2ff'); set(g, 6, -14, '#fff0c8'); set(g, -6, -15, '#d6f7e0');
    }, 4);
  }

  function furnGemLegendTrophy(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    return sprite('furn:gem_legend_trophy:' + r, 30, 64, function (g) {
      shadow(g, 8, 2.2, 0.2);
      if (r === 3) g.scale(-1, 1);
      // 호두나무 명패 받침
      rect(g, -9, -12, 18, 10, '#7d5434'); rect(g, -9, -12, 18, 2, '#9a6a42'); rect(g, -7, -10, 14, 6, '#8a5f3f');
      rect(g, -7, -10, 14, 1, '#c9935a');
      rect(g, -4, -8, 8, 1, '#e2c067'); rect(g, -2, -6, 4, 1, '#e2c067');
      // 기둥·발
      ellipse(g, 0, -13, 6.4, 2.4, '#c9a230'); ellipse(g, 0, -14, 5.6, 2, '#e2c067');
      rect(g, -2, -22, 4, 8, '#c9a230'); rect(g, -2, -22, 1, 8, '#f4d987'); rect(g, 1, -22, 1, 8, '#a8802a');
      // 컵 몸통
      poly(g, [[-9, -40], [9, -40], [6, -24], [-6, -24]], '#c9a230');
      poly(g, [[-8, -40], [-4, -40], [-3, -24], [-6, -24]], '#f4d987');
      poly(g, [[3, -40], [8, -40], [5.4, -24], [3, -24]], '#a8802a');
      ellipse(g, 0, -40, 9, 2.6, '#e2c067'); rect(g, -8, -41, 16, 1, '#fff2c8');
      // 손잡이
      ellipse(g, -11, -34, 3.2, 5, '#c9a230'); ellipse(g, 11, -34, 3.2, 5, '#c9a230');
      ellipse(g, -11, -34, 1.6, 3, '#8a6a2a'); ellipse(g, 11, -34, 1.6, 3, '#8a6a2a');
      // 보석 장식
      rect(g, -1, -34, 3, 4, '#e24a5a'); set(g, -1, -34, '#ffd0d6');
      rect(g, -5, -30, 2, 2, '#57c07a'); rect(g, 4, -30, 2, 2, '#57c07a');
      // 다이아몬드
      poly(g, [[0, -58], [5, -50], [0, -44], [-5, -50]], '#9fd8f0');
      poly(g, [[0, -58], [2, -50], [0, -44], [-2, -50]], '#eaf6ff');
      set(g, -1, -54, '#ffffff'); rect(g, -5, -50, 10, 1, '#c8ecfa');
      // 반짝
      rect(g, -12, -54, 1, 3, '#fff6dc'); rect(g, -13, -53, 3, 1, '#fff6dc'); set(g, 12, -45, '#fff6dc');
    }, 4);
  }

  const FURN_DRAW = {
    bed: furnBed, sofa: furnSofa, table: furnTable, plant: furnPlant, rug: furnRug,
    lamp_floor: furnLampFloor, pot: furnPot, shelf: furnShelf,
    fridge: furnFridge, sink: furnSink, coffee: furnCoffee, vanity: furnVanity,
    wardrobe: furnWardrobe, hanger: furnHanger, tv: furnTv, chair: furnChair,
    desk: furnDesk, round_table: furnRoundTable, bookshelf: furnBookshelf,
    stove: furnStove, box: furnBox,
    // 🪑 공방 쇼룸 가구 — 쇼룸에 놓인 그림 그대로 집에서도 놓을 수 있어요 (2026-12-18)
    show_bed: showBedFurn, show_night: showNightFurn, show_table: showTableFurn,
    show_chair: showChairFurn, show_shelf: showShelfFurn,
    show_rug_apricot: function (rot) { return showRugFurn(0, rot); },
    show_rug_sage: function (rot) { return showRugFurn(1, rot); },
    show_rug_runner: function (rot) { return showRugFurn(2, rot); },
    // 🛋️ 포근한 소파·반려동물 집·오디오·벽난로·피아노·욕실 세트 13종 (2026-12-20)
    plush_sofa: furnPlushSofa, cat_tower: furnCatTower, dog_house: furnDogHouse,
    hamster_cage: furnHamsterCage, rabbit_hutch: furnRabbitHutch, retro_audio: furnRetroAudio,
    fireplace: furnFireplace, upright_piano: furnUprightPiano, giant_teddy: furnGiantTeddy,
    ceramic_bathtub: furnCeramicBathtub, bathroom_sink: furnBathroomSink, toilet: furnToilet,
    partition_wall: furnPartitionWall,
    // ☀️ 빛의 횃대(둥지) — 빛 올빼미 전용 반려동물 집 (공방 미판매)
    light_perch: furnLightPerch,
    // ✨ 신규 예쁜 가구 15종 (2026-12-28 ?v=20261228h)
    rattan_round_table: furnRattanRoundTable, arch_mirror: furnArchMirror,
    rocking_armchair: furnRockingArmchair, vintage_turntable: furnVintageTurntable,
    mini_aquarium: furnMiniAquarium, canopy_bed: furnCanopyBed, cloud_rug: furnCloudRug,
    wood_cabinet: furnWoodCabinet, moon_lamp: furnMoonLamp, wood_hammock: furnWoodHammock,
    teatime_tray: furnTeatimeTray, hanging_vine_pot: furnHangingVinePot,
    pastel_bench: furnPastelBench, rattan_basket_set: furnRattanBasketSet,
    mini_terrarium: furnMiniTerrarium,
    // 🔨 2026-12-31(?v=20261231b) 보석 세공 작업대 — 보석 장식 가구 8종
    gem_amethyst_lamp: furnGemAmethystLamp, gem_crystal_vase: furnGemCrystalVase,
    gem_gold_mirror: furnGemGoldMirror, gem_star_jewelbox: furnGemStarJewelbox,
    gem_rock_cluster: furnGemRockCluster, gem_moon_orb: furnGemMoonOrb,
    gem_rainbow_mobile: furnGemRainbowMobile, gem_legend_trophy: furnGemLegendTrophy
  };

  // rot 0~3 (없거나 이상한 값은 0). 방향마다 다른 도트를 돌려줍니다.
  function furnitureSprite(id, rot) {
    const fn = FURN_DRAW[id];
    if (!fn) return null;
    const n = Math.round(Number(rot));
    const r = isFinite(n) ? ((n % 4) + 4) % 4 : 0;
    return fn(r);
  }

  /* --- 물건 아이콘 (16x16) --- */
  const itemCache = new Map();

  function itemCanvas(id) {
    if (itemCache.has(id)) return itemCache.get(id);
    const c = document.createElement('canvas');
    c.width = 16; c.height = 16;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.translate(8, 9);
    drawItem(g, id);
    itemCache.set(id, c);
    return c;
  }

  /* ---- 픽셀 격자 스프라이트 도우미 (2026-12-28 ?v=20261228d) ----
     시안의 글자 격자(한 글자 = 1px)를 그대로 찍고, 채운 칸과 상하좌우로 맞닿은 빈 칸에 1px 외곽선(ink)을 둘러요.
     가로는 가운데(-Math.floor((w+2)/2)), 세로는 가운데(-Math.floor((h+2)/2)) 기준으로 놓습니다. */
  function pixelGrid(g, rows, pal, ink) {
    const h = rows.length;
    let w = 0;
    for (let i = 0; i < h; i++) if (rows[i].length > w) w = rows[i].length;
    const left = -Math.floor((w + 2) / 2);
    const top = -Math.floor((h + 2) / 2);
    const occ = {};
    const filled = [];
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row.charAt(x);
        const col = pal[ch];
        if (ch === '.' || !col) continue;
        const px = left + 1 + x, py = top + 1 + y;
        occ[px + ',' + py] = 1;
        filled.push([px, py, col]);
      }
    }
    filled.forEach(function (p) {
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        const k = (p[0] + d[0]) + ',' + (p[1] + d[1]);
        if (!occ[k]) occ[k] = 2;
      });
    });
    Object.keys(occ).forEach(function (k) {
      if (occ[k] !== 2) return;
      const xy = k.split(',');
      rect(g, Number(xy[0]), Number(xy[1]), 1, 1, ink);
    });
    filled.forEach(function (p) { rect(g, p[0], p[1], 1, 1, p[2]); });
  }

  /* 🦴 공룡 화석 200조각 아이콘 (2026-12-30 ?v=20261230k)
     16×16 픽셀 격자 — 부위 모양(icon)은 12가지 픽셀 격자로 그리고, 공룡마다 뼈 밑빛·장식 색을 바꿉니다.
     · 뼈 색 : B/H/S(뼈·하이라이트·그늘) — 공룡 color/dark/light를 살짝 섞어 종마다 다르게 보입니다
     · C/D/L : 공룡 고유 색(장식·관절·시그니처) — 둘리사우르스 분홍, 티라노 붉은 주황 등
     · sig(시그니처)는 공룡 색 뿔·장식 1종, skull(두개골)은 큰 해골 실루엣. */
  const FOSSIL_ICON_PIX = {
    rib: [
      '...BBBBB..',
      '..BHBBBB..',
      '..BB.BBB..',
      '.BB...BB..',
      '.B....BB..',
      'BB.....B..',
      'BB.....B..',
      'BC.....C..',
      '..........'
    ],
    chest: [
      '..BBBBBB..',
      '.BHBBBBBB.',
      '.BBBBBBBB.',
      '..B.BB.B..',
      '..B.BB.B..',
      '..B.BB.B..',
      '..C.CC.C..',
      '..........',
      '..........'
    ],
    spine: [
      '...BBBB...',
      '..BHHBB...',
      '...BBBB...',
      '...SSSS...',
      '...BBBB...',
      '..BHBBBB..',
      '...BBBB...',
      '...SSSS...',
      '...CCCC...'
    ],
    tail: [
      'BB........',
      'BBBB......',
      '.BHBBBB...',
      '..BBBHBB..',
      '...BBBBBB.',
      '....BBBBBB',
      '.....CCCC.',
      '..........',
      '..........'
    ],
    tooth: [
      '...BBBB...',
      '...BHBB...',
      '...BHBB...',
      '..BBHBB...',
      '..BBHBBB..',
      '..BBBBB...',
      '...BBB....',
      '....C.....',
      '..........'
    ],
    leg: [
      '..BBBB....',
      '..BHHB....',
      '...BB.....',
      '...BB.....',
      '...BB.....',
      '...BB.....',
      '...BB.....',
      '..BBBB....',
      '..CCCC....'
    ],
    foot: [
      '..BB..BB..',
      '..BB..BB..',
      '..B....B..',
      '..B....B..',
      '.BBB..BBB.',
      '.BHBBBBBB.',
      '..BBBBBB..',
      '..CCCCCC..',
      '..........'
    ],
    neck: [
      '......BB..',
      '.....BHBB.',
      '....BBBB..',
      '...BBBB...',
      '..BBBB....',
      '.BBBB.....',
      '.BBBB.....',
      'CCCC......',
      '..........'
    ],
    hip: [
      'BB......BB',
      'BBBB.BBBB.',
      '.BBBBBBB..',
      '..BHHBB...',
      '..BBBBB...',
      '.BB...BB..',
      '.BB...BB..',
      '.CC...CC..',
      '..........'
    ],
    blade: [
      '....BBBB..',
      '..BBBHBB..',
      '.BBBHBB...',
      'BBBBBB....',
      '.BBBB.....',
      '..BBB.....',
      '...BB.....',
      '...CC.....',
      '..........'
    ],
    jaw: [
      '.BBBBBBBB.',
      'BBHBBBBBBB',
      'BBBBBBBBBB',
      '.BKBKBKBK.',
      '.BBBBBBBB.',
      '..CCCCCC..',
      '..........',
      '..........',
      '..........'
    ],
    skull: [
      '..BBBBBB..',
      '.BHHBBBBB.',
      'BBHKKBBKKB',
      'BBBKKBBKKB',
      'BBBBBBBBBB',
      '.BBBBBBBB.',
      '..BKBKBKB.',
      '..BBBBBB..',
      '...CCCC...'
    ],
    sig: [
      '.....CC...',
      '....CCLC..',
      '...CCLLC..',
      '..CCLLCC..',
      '.CCHLLCC..',
      'CCHCCCC...',
      'CCHC......',
      '.CC.......',
      '...H...H..'
    ]
  };
  function drawFossilIcon(g, id) {
    const m = /^fossil_([a-z]+)_([a-z_]+)$/.exec(String(id || ''));
    if (!m) return;
    const dinos = window.FOSSILS || [];
    const parts = window.FOSSIL_PARTS || [];
    let dino = null, part = null;
    for (let i = 0; i < dinos.length; i++) if (dinos[i].id === m[1]) { dino = dinos[i]; break; }
    for (let i = 0; i < parts.length; i++) if (parts[i].id === m[2]) { part = parts[i]; break; }
    if (!dino || !part) return;
    const col = dino.color || '#c9974a', dk = dino.dark || '#8a6428', lt = dino.light || '#f0d6a0';
    let rows = FOSSIL_ICON_PIX[part.icon] || FOSSIL_ICON_PIX.rib;
    if (part.id === 'rib_r') rows = rows.map(function (r) { return r.split('').reverse().join(''); });
    const pal = {
      B: '#f2e6ca', H: '#fffaf0', S: '#c8b48c',
      C: col, D: dk, L: lt
    };
    pixelGrid(g, rows, pal, '#33281f');
    // 공룡 구분 색띠 — 아이콘 아래쪽 1px (극악 핵심은 금빛 반짝)
    rect(g, -4, 6, 8, 1, col);
    if (part.rarity === 'epic') rect(g, 4, -7, 1, 1, '#fff6c8');
  }

  /* 🐚 일반 지층화석 20종 아이콘 (2026-12-30 ?v=20261230p)
     · 16×16 칸 안에 들어가는 픽셀 격자 — 종마다 모양(icon) 하나씩.
     · ⚠️ 외곽선(ink)은 절대 진한 까만/초진갈색이 아니라 층별 재질의 부드러운 동색:
         1층 황토 #a58a63 · 2층 붉은 사암 #a67b63 · 3층 청회 #76879a.
     · 뼈·화석 본체도 층에 맞춰 살짝 다른 톤(황토=따뜻한 미색 · 사암=살구빛 · 청회=은회청).
     · A/D/L 은 화석마다의 포인트 색(잎맥·호박·운석 핵·신비한 알 빛 등). */
  const STRATA_BASE_PAL = {
    1: { B: '#f3e4c4', H: '#fff9ea', S: '#d2b98c', M: '#e7d4ae' },
    2: { B: '#f0dcc6', H: '#fff4e9', S: '#cca98c', M: '#e2c6ad' },
    3: { B: '#dfe6ed', H: '#f8fbff', S: '#acbac9', M: '#cad5e0' }
  };
  const STRATA_ICON_INK = { 1: '#a58a63', 2: '#a67b63', 3: '#76879a' };
  const STRATA_ICON_PIX = {
    /* ── 1층 · 황토 흙층 (7종) ── */
    fern: { rows: [
      '.....HH.....',
      '....HBBH....',
      '...HBAABH...',
      '..HBAHHABH..',
      '..HBAABBAH..',
      '.HBAHBBAABH.',
      '..HBAHBAABH.',
      '..HBAABBAH..',
      '...HBAABH...',
      '....HBBH....',
      '.....BB.....',
      '.....SS.....'
    ] },
    shell: { rows: [
      '....HHHH....',
      '..HHBAABHH..',
      '.HBAHBAHBAH.',
      '.HBAHBAHBAH.',
      'HBAHBAHBAHBA',
      'HBAHBAHBAHBA',
      '.HBAHBAHBAH.',
      '..HHHHHHHH..',
      '...SSSSSS...'
    ] },
    snail: { rows: [
      '....HHHH....',
      '..HHBAABHH..',
      '.HBBAAAABBH.',
      '.HBHAABAAAH.',
      'HBBAABAAABBH',
      'HBAABAAABAAB',
      'HBBAABAAABBH',
      '.HBAAAAAAAH.',
      '..HHBBBBHH..',
      '....HHHH....'
    ], pal: { A: '#b9945f', D: '#8a6c42', L: '#e2c28c' } },
    leaf: { rows: [
      '......BBB...',
      '....HBBBBB..',
      '...HBBABBBB.',
      '..HBBABABBB.',
      '.HBBABABBB..',
      '.HBABABBB...',
      '..HABABB....',
      '...HABB.....',
      '....AB......',
      '....A.......',
      '...A........'
    ], pal: { A: '#b08a55', D: '#8a6c42' } },
    insectTrack: { rows: [
      'FFFFFFFFFFF.',
      'FEEEEEEEEEEF',
      'FEADEEEEADEF',
      'FEEADEEEAEEF',
      'FEEEADEEEEEF',
      'FEEEEEEEEEEF',
      'FEADEAEEEADF',
      'FEEADEEEEAEF',
      'FEEEEEEEEEEF',
      'GGGGGGGGGGG.'
    ], pal: { E: '#e6d2ab', F: '#f7ebce', G: '#c6aa7e', A: '#a07a4c', D: '#7f6038' } },
    minifish: { rows: [
      '.....BBBBB....',
      '...BBBBHBBBBB.',
      '..B..HB..BB..B',
      '.BB.HBBHBB..BB',
      '..B..HB..BB..B',
      '...BBBBHBBBBB.',
      '.....BBBBB....'
    ], pal: { D: '#8a6c42' } },
    mammoth: { rows: [
      '..HH..HH..HH..',
      '.HBBAHBBAHBBA.',
      '.HBBAHBBAHBBA.',
      '.HBBAHBBAHBBA.',
      '.HBBAHBBAHBBA.',
      '.HBBAHBBAHBBA.',
      '..BBABBAABBAA.',
      '...BBBBBBBB...',
      '....DD..DD....',
      '....DD..DD....'
    ], pal: { A: '#cfa96f', D: '#9a7a4e' } },

    /* ── 2층 · 붉은 사암층 (7종) ── */
    ammonite: { rows: [
      '....HHHH....',
      '..HHBAAAHH..',
      '.HBAAABAAAH.',
      '.HBABBAABAH.',
      'HBAABAABAAAH',
      'HBAABAAAABAH',
      'HBABAAABAAAH',
      '.HBAAABBBAH.',
      '..HHAAAAHH..',
      '....HHHH....'
    ], pal: { A: '#d9a37a', D: '#b07a55', L: '#f6d2b4' } },
    amber: { rows: [
      '.....HH.....',
      '....HLLH....',
      '...HLBBLH...',
      '..HLBBDBLH..',
      '..HLBDBDLH..',
      '..HLBDBDLH..',
      '..HLBBDBLH..',
      '..HLLBDLLH..',
      '...HLLLLH...',
      '....HLLH....',
      '.....HH.....',
      '.....SS.....',
      '............'
    ], pal: { A: '#e8a84a', D: '#a56f2e', L: '#f7d489' } },
    conch: { rows: [
      '........HH..',
      '......HHBHH.',
      '.....HBBAH..',
      '....HBABAH..',
      '...HBAABAH..',
      '..HBAHABAH..',
      '.HBAHBAABH..',
      '.HBHBAABH...',
      '.HBAABAH....',
      '..HHHH......'
    ], pal: { A: '#d9a37a', D: '#b07a55', L: '#f6d2b4' } },
    starfish: { rows: [
      '.....HH.....',
      '....HBBH....',
      '....HBBA....',
      'BB..HBBH..BB',
      'HBBHHBBHHBBH',
      '.HBBABBAABH.',
      '..HBBBBBBH..',
      '..HBHHHHBH..',
      '.HBBH..HBBH.',
      '.HH......HH.',
      '............'
    ], pal: { A: '#c98f6a' } },
    dragonfly: { rows: [
      '..HH.........',
      '.HBHH........',
      'HBAHBBHHHHHH.',
      'HBBHBBABABABH',
      '.HBBHBBHHHHH.',
      '..HBH........',
      '...HH........'
    ], pal: { A: '#c9a07c' } },
    dinotrack: { rows: [
      'FFFFFFFFFFF.',
      'FEEEEEEEEEEF',
      'FEAAEEEEAAEF',
      'FEEAAEEEAEEF',
      'FEEEAAEEEEEF',
      'FEEEEAAEEEEF',
      'FEEEAAAAEEEF',
      'FEEEEAAEEEEF',
      'FEEEEEEEEEEF',
      'GGGGGGGGGGG.'
    ], pal: { E: '#d79a7c', F: '#efc0a6', G: '#b27258', A: '#8a5a44' } },
    coral: { rows: [
      '...HH..HH...',
      '..HBHHHBH...',
      '..HBHBBHH...',
      '...HBBBH....',
      '.HH.HBBH.HH.',
      'HBBHHBBHHBBH',
      '.HBBBBBBBBH.',
      '..HBBHHBBH..',
      '...HBAAH....',
      '...HBBBH....',
      '....HHH.....',
      '............'
    ], pal: { A: '#d9a37a' } },

    /* ── 3층 · 깊은 청회 암반층 (6종) ── */
    trilobite: { rows: [
      '....HHHH....',
      '..HHBHHBHH..',
      '.HBHHBHHBHH.',
      'HBHSBHHBSBHH',
      'HBHSBHHBSBHH',
      'HBHSBHHBSBHH',
      'HBHSBHHBSBHH',
      '.HBHHBHHBHH.',
      '..HHBHHBHH..',
      '....HHHH....'
    ], pal: { S: '#7e8e9e' } },
    crinoid: { rows: [
      '..B..HH..B..',
      '.HBBHBBHBBH.',
      '..HBBHHBBH..',
      '...HBHHBH...',
      '....HBBH....',
      '.....BB.....',
      '.....SS.....',
      '.....BB.....',
      '.....SS.....',
      '.....BB.....',
      '....HBBH....',
      '....SSSS....'
    ] },
    sharktooth: { rows: [
      '.....HH.....',
      '....HBBH....',
      '....HBBH....',
      '...HBBBH....',
      '...HBBBBH...',
      '..HBBBBBH...',
      '..HBBBBBBH..',
      '.HBBBBBBBH..',
      '.HBBBBBBBBH.',
      '..HBBBBBBH..',
      '..SSSSSSSS..',
      '..S.SS.SS.S.',
      '............'
    ] },
    giantAmmonite: { rows: [
      '.....HHHH.....',
      '...HHBBBBHH...',
      '..HBBHBBHBBH..',
      '.HBBHBBBBHBBH.',
      '.HBHBBHHBBHBH.',
      'HBBHBBHBBHBBBH',
      'HBBHBBBBBBHBBH',
      '.HBBHBBBBHBBH.',
      '.HBHBBHHBBHBH.',
      '..HBBBHHHBBH..',
      '...HHBBBBHH...',
      '.....HHHH.....',
      '..............'
    ], pal: { A: '#8ea1b5' } },
    meteorite: { rows: [
      '....DDDD....',
      '...DCCCLLD..',
      '..DCLLCCCCD.',
      '.DCLCCDCCCD.',
      '.DCCCCDCLCD.',
      '.DCCDCCCCCD.',
      '..DCDCCLCD..',
      '..DDCCCCCD..',
      '...DDCCCD...',
      '....DDDD....'
    ], pal: { C: '#8a99aa', D: '#667586', L: '#eaf1f8' } },
    mysteryEgg: { rows: [
      '.....HH.....',
      '....HBBH....',
      '...HBBBBH...',
      '..HBBLLBBH..',
      '..HBLLLBBH..',
      '.HBBLLBBBBH.',
      '.HBBAABBBBH.',
      '.HBBBAABBBH.',
      '..HBBBBBBH..',
      '..HBBBBBBH..',
      '...HBBBBH...',
      '....SSSS....',
      '............'
    ], pal: { A: '#b9aed6', L: '#e9e2fb' } }
  };
  function drawStrataIcon(g, id) {
    const list = window.STRATA_FOSSILS || [];
    let def = null;
    for (let i = 0; i < list.length; i++) if (list[i].id === id) { def = list[i]; break; }
    if (!def) return;
    const pix = STRATA_ICON_PIX[def.icon];
    if (!pix) return;
    const lv = (def.layer === 2 || def.layer === 3) ? def.layer : 1;
    const pal = Object.assign({}, STRATA_BASE_PAL[lv], pix.pal || {});
    pixelGrid(g, pix.rows, pal, STRATA_ICON_INK[lv]);
    // 전설 2종 — 작은 금빛 반짝 1px
    if (def.rarity === 'legend') rect(g, 5, -6, 1, 1, '#fff6c8');
  }

  /* 🐟 새 물고기 20종 픽셀 격자 (2026-12-28 ?v=20261228d) — 사용자 승인 시안
     downloads/fish_20_new_preview.png · fish_oct_saury_zoom.png 그대로 (#2b2320 외곽선은 pixelGrid가 그림).
     · 문어(octopus): 다리가 길게 쭉쭉 뻗어 내려오는 실루엣 (16×9)
     · 꽁치(saury): 가로로 날렵하고 길쭉한 실루엣 — 16px 아이콘 칸에 맞춰 시안 22칸을 가운데 반복부만 줄여 16칸으로 압축 */
  const FISH_PIX = {
    killifish: [[
      '................',
      '.......BB.......',
      '..CCCCBBBBBBCC..',
      '.CECCBBBBBBBBBC.',
      '.CCCCDDDDDDDD...',
      '.......CC.......',
      '................'
    ], { B: '#f2d8b3', C: '#d9c5a0', D: '#fff7e6', E: '#2b2320' }],
    stone_moroko: [[
      '................',
      '.....BBBBBB.....',
      '..TTBBBBBBBBBT..',
      '.TEBBBBDDDBBBT..',
      '..BBBBBBBBBBBB..',
      '......B..B......',
      '................'
    ], { B: '#7a6a58', D: '#3f352c', T: '#a39480', E: '#2b2320' }],
    fat_minnow: [[
      '................',
      '.....GGGGGG.....',
      '..TTGGGGGGGGGT..',
      '.TEGGSSSSSSGGT..',
      '.GGSSDDDDDDSS...',
      '......G..G......',
      '................'
    ], { G: '#7c8f73', S: '#d4dbcf', D: '#54634d', T: '#a8b59f', E: '#2b2320' }],
    snakehead: [[
      '................',
      '....BBBBBBBBBB..',
      '.TTBBBBDBBDBBBBT',
      '.TEBBDBBBDBBBDBT',
      '.BBCCBBCCBBCCBB.',
      '....C..CC..C....',
      '................'
    ], { B: '#4f5b43', D: '#2d3626', C: '#8f9b76', T: '#677559', E: '#e8d572' }],
    goldfish: [[
      '................',
      '.....FFFF.......',
      '...OORRRROO..FF.',
      '..OERRRRRROOFFFF',
      '..OORWWWRROOFFFF',
      '...OORRRROO..FF.',
      '.....FFFF.......'
    ], { R: '#e84a2f', O: '#ff8a3d', W: '#fff2e2', F: '#ffbe76', E: '#2b2320' }],
    eel: [[
      '................',
      '..BBB...........',
      '.BEBBBBBBBBB....',
      '..BDDDDBBBBBBBBB',
      '.......BDDDDDBBB',
      '..........TTTTT.',
      '................'
    ], { B: '#556066', D: '#374045', T: '#8c969c', E: '#f2f5f7' }],
    mandarin: [[
      '................',
      '....GGGGG.GG....',
      '..TGGGGDDGGGGGT.',
      '.TEGGDDGGDDGGGT.',
      '.GGYGGYGGYGGY...',
      '....Y..YY..Y....',
      '................'
    ], { G: '#a38f4f', D: '#4a4122', Y: '#e3d18d', T: '#786a3a', E: '#2b2320' }],
    softshell: [[
      '................',
      '.....GGGGGG.....',
      '...GGDDDDDDGG...',
      '..GGDGGGGGGDGG..',
      '.EGGGGDDDDGGGG..',
      '..GG..GGGG..GG..',
      '................'
    ], { G: '#6f8760', D: '#435739', E: '#2b2320' }],
    salmon: [[
      '................',
      '.....SSSSSS.....',
      '..TTSSPPPSSSSTT.',
      '.TESSPPPPPPSSST.',
      '.SSWWPPPPPPWW...',
      '......S..S......',
      '................'
    ], { S: '#5f7f8c', P: '#e87d6b', W: '#e6eff2', T: '#7da1ad', E: '#2b2320' }],
    arowana: [[
      '................',
      '...RRRRRRRRRR...',
      '.TTRRGYYGYYGRRTT',
      '.TERRGGYYYYGGRTT',
      '.RRGGGGGGGGGG...',
      '..Y.Y.YYYY.Y....',
      '................'
    ], { R: '#d93f32', G: '#f5c542', Y: '#ffea8a', T: '#a62920', E: '#2b2320' }],
    saury: [[
      '................',
      '................',
      '.SSSSBBBBBBBB..T',
      'BBEBBBBBBBBBBTTT',
      '.WWWWWWWWWWWW..T',
      '................',
      '................'
    ], { B: '#4d7fa3', S: '#2b4c66', W: '#e1f0f7', T: '#82b1cf', E: '#2b2320' }],
    goby: [[
      '................',
      '....TT..TT......',
      '..BBBBBBBBBB....',
      '.BEBBDBBBDDBBBT.',
      '..WWBBBBBBBBBT..',
      '...BB...BB......',
      '................'
    ], { B: '#947f63', D: '#594b38', W: '#e6d9c3', T: '#b5a288', E: '#2b2320' }],
    gizzard_shad: [[
      '................',
      '.....BBBBBB.....',
      '..TBBSSSSSSBBT..',
      '.TEBSSWWWWSSBT..',
      '..BWWWWWWWWB....',
      '......B..B......',
      '................'
    ], { B: '#678da6', S: '#3f5e73', W: '#e8f4fa', T: '#94b9d1', E: '#2b2320' }],
    octopus: [[
      '.....RRRRRR.....',
      '....RRRRRRRR....',
      '...RRWERRWERR...',
      '...RRRRRRRRRR...',
      '....RR.RR.RR....',
      '...RR..RR..RR...',
      '..RR..RR.R..RR..',
      '.RR..RR...R..RR.',
      'R...R......R...R'
    ], { R: '#e06055', W: '#ffe6e2', E: '#2b2320' }],
    clownfish: [[
      '................',
      '.....OOOOOO.....',
      '..TOOWWOOWWOOT..',
      '.TEOOWWOOWWOOT..',
      '..OOOWWOOWWOO...',
      '.....OO..OO.....',
      '................'
    ], { O: '#f27424', W: '#ffffff', T: '#d95814', E: '#2b2320' }],
    blue_crab: [[
      '................',
      '.OO..BBBBBB..OO.',
      'O..OBBWWWWBB..O.',
      '.OOBBWBBBBWBBOO.',
      '..OBBWWWWWWBBO..',
      '.O..B..BB..B..O.',
      '................'
    ], { B: '#4f7f9e', W: '#9cc4db', O: '#e06d44' }],
    puffer: [[
      '....Y..YY..Y....',
      '..YBBBBBBBBBBY..',
      '.YBBWBBBBBBBBBY.',
      '.YBEBBBBBBBBBTT.',
      '.YBBWWWWWWWWBBY.',
      '..YWWWWWWWWWWY..',
      '....Y..YY..Y....'
    ], { B: '#e8c56b', Y: '#c9a042', W: '#fff9e6', T: '#a68332', E: '#2b2320' }],
    stingray: [[
      '.....WWBBBB.....',
      '...BBBBBBBBBB...',
      '.BBBBWBBBBBBBBB.',
      'BBBBBEBBBBBBTTTT',
      '.BBBBWBBBBBBBBB.',
      '...BBBBBBBBBB...',
      '.....WWBBBB.....'
    ], { B: '#4a6c8c', W: '#8cb4d6', T: '#324a61', E: '#2b2320' }],
    sea_turtle: [[
      '..GG..DDDDDD....',
      '...GGDDDDDDDGG..',
      '.EGGGDDGDDDGDD..',
      '..GGGGDDDDDDGG..',
      '....GGDDDDDD....',
      '...GGG......GG..',
      '..GG............'
    ], { G: '#58b88a', D: '#2d6e52', E: '#2b2320' }],
    coelacanth: [[
      '...TT.TTTTTT.T..',
      '..BBBBBBBBBBBBT.',
      '.BEBBWBBWBBWBBTT',
      '.BBBBBBBBBBBBBTT',
      '..BBWBBWBBWBBBT.',
      '...TT..TT..TTT..',
      '................'
    ], { B: '#314c70', W: '#9cd6ff', T: '#1f324a', E: '#99f0ff' }]
  };
  function fishIcon(g, spec) {
    poly(g, [[-6, 0], [-9, -4.4], [-9, 4.4]], spec.fin);
    ellipse(g, 0, 0, 5.4, 3.6, spec.body);
    ellipse(g, 0, 1, 4.6, 2.2, spec.belly);
    poly(g, [[-2, -3.2], [2, -3.2], [3.2, -5.4]], spec.fin);
    rect(g, -3, -1, 1, 1, '#241f1b');
    rect(g, -3, -2, 1, 1, 'rgba(255,255,255,.65)');
    if (spec.whisker) {
      line(g, 5, 0, 8, -1, spec.whisker);
      line(g, 5, 1, 8, 2, spec.whisker);
    }
    if (spec.pattern) spec.pattern(g);
  }

  /* ---------------- 🐟 캠핑장 모닥불 생선구이 — 굽는 모습 도트 (2026-12-19) ---------------- */
  // 모닥불 위에서 날고기가 노릇하게 익어 가는 세 단계 색 — 게임 화면에 직접 그립니다.
  const GRILL_FISH_PAL = {
    mackerel: {
      raw: { body: '#7fa8b8', belly: '#eef6f8', fin: '#5f8798', mark: '#2f5064' },
      mid: { body: '#b29268', belly: '#f2dfbf', fin: '#8a6f4a', mark: '#5a3d24' },
      hot: { body: '#c98a4a', belly: '#f0c47c', fin: '#9a5f28', mark: '#5c3218' }
    },
    squid: {
      raw: { body: '#f2d8dc', belly: '#fdf2f4', fin: '#e0a8b4', mark: '#c97a92' },
      mid: { body: '#e2b996', belly: '#f8e2c8', fin: '#c99670', mark: '#9a5f3a' },
      hot: { body: '#cc8a4e', belly: '#f0c078', fin: '#a8652c', mark: '#6b3a1c' }
    },
    trout: {
      raw: { body: '#a9c2cc', belly: '#f4f0e4', fin: '#7f9aa6', mark: '#d97a90' },
      mid: { body: '#c9aa84', belly: '#f7e8cc', fin: '#9a7c5a', mark: '#b0604a' },
      hot: { body: '#d09a58', belly: '#f6d69a', fin: '#a86a30', mark: '#8a4a2c' }
    },
    bream: {
      raw: { body: '#e89aa2', belly: '#fde7e6', fin: '#c97a86', mark: '#b85a70' },
      mid: { body: '#d99a78', belly: '#f9dcbe', fin: '#b87a5a', mark: '#8a4f3a' },
      hot: { body: '#c9854c', belly: '#eab26a', fin: '#9a5a2a', mark: '#6b3a1c' }
    },
    sweetfish: {
      raw: { body: '#cfe0dc', belly: '#fbfdf6', fin: '#9fb8b2', mark: '#7a9a90' },
      mid: { body: '#b8a878', belly: '#efe2b8', fin: '#8a7a50', mark: '#5a4228' },
      hot: { body: '#c79a4f', belly: '#f0cf8a', fin: '#8a5a28', mark: '#4a2a14' }
    },
    // 🐟 모닥불 생선구이 7종 추가 (2026-12-28 ?v=20261228h)
    saury: {
      raw: { body: '#9fb8c2', belly: '#f4fafc', fin: '#7c96a4', mark: '#3a5a70' },
      mid: { body: '#b8a47c', belly: '#f2e4c4', fin: '#927e58', mark: '#5e4a2c' },
      hot: { body: '#c99555', belly: '#f2d294', fin: '#9a6a32', mark: '#5a3618' }
    },
    gizzard_shad: {
      raw: { body: '#b8c8cc', belly: '#f8fbfa', fin: '#8aa2a8', mark: '#5a7a80' },
      mid: { body: '#c2aa84', belly: '#f5e7ca', fin: '#9a8260', mark: '#6b5232' },
      hot: { body: '#cc9a5a', belly: '#f2d69a', fin: '#9e7038', mark: '#5e3a1a' }
    },
    octopus: {
      raw: { body: '#d58a90', belly: '#fae0e0', fin: '#b06a72', mark: '#8a4a54' },
      mid: { body: '#c88a74', belly: '#f2d6c0', fin: '#a06a56', mark: '#7a4636' },
      hot: { body: '#b8683c', belly: '#eab07a', fin: '#8a4a24', mark: '#5e2e14' }
    },
    blue_crab: {
      raw: { body: '#6a9ec2', belly: '#e8f2f8', fin: '#4a7fa2', mark: '#2f5a7a' },
      mid: { body: '#b8886a', belly: '#f0d6c0', fin: '#946a50', mark: '#6e4630' },
      hot: { body: '#d06a3e', belly: '#f4b688', fin: '#a84a26', mark: '#6e2e14' }
    },
    eel: {
      raw: { body: '#6f7a58', belly: '#d8dab8', fin: '#555e40', mark: '#3a4028' },
      mid: { body: '#8a7a50', belly: '#e2d4a8', fin: '#6a5a38', mark: '#4a3a20' },
      hot: { body: '#9a6434', belly: '#e2b070', fin: '#744622', mark: '#4a2a10' }
    },
    mandarin: {
      raw: { body: '#8a9a6a', belly: '#e8e8c8', fin: '#66784a', mark: '#3a4a2a' },
      mid: { body: '#b09460', belly: '#f0dcae', fin: '#8a7244', mark: '#5a4426' },
      hot: { body: '#c58c4a', belly: '#f0c682', fin: '#98622a', mark: '#5c3414' }
    },
    salmon: {
      raw: { body: '#e8a090', belly: '#fdf0ea', fin: '#c98070', mark: '#b0564a' },
      mid: { body: '#d99a72', belly: '#f8dcc0', fin: '#b87a56', mark: '#8a4e38' },
      hot: { body: '#cf8654', belly: '#f2be8a', fin: '#a45e32', mark: '#6e3618' }
    }
  };

  // 모닥불 위 꼬치에 꿴 생선 하나 — pct(0~1)가 오를수록 날색 → 노릇한 구운색으로 바뀝니다.
  // cx, cy는 물고기 한가운데의 화면 좌표(정수). 1px 도트 블록으로 그립니다.
  function drawGrillFish(g, id, cx, cy, pct) {
    const P = GRILL_FISH_PAL[id] || GRILL_FISH_PAL.mackerel;
    const p = Math.max(0, Math.min(1, Number(pct) || 0));
    const pal = p >= 0.8 ? P.hot : (p >= 0.4 ? P.mid : P.raw);
    g.save();
    g.translate(Math.round(cx), Math.round(cy));
    if (id === 'squid') {
      // 통오징어 — 몸통과 네 갈래 다리
      ellipse(g, -1, 0, 4.2, 4.4, pal.body);
      ellipse(g, -1.6, -1, 3, 3, pal.belly);
      rect(g, -4, -3, 1, 1, pal.mark);
      rect(g, -2, 2, 2, 1, pal.mark);
      for (let i = 0; i < 4; i++) {
        const yy = -4 + i * 2;
        rect(g, 3, yy, 5, 1, pal.body);
        rect(g, 8, yy + (i % 2 ? 1 : -1), 2, 1, pal.fin);
      }
      rect(g, 3, -3, 2, 1, pal.mark);
    } else if (id === 'bream' || id === 'trout') {
      const round = id === 'bream';
      const rw = round ? 5.4 : 5.8, rh = round ? 4.4 : 3.2;
      poly(g, [[-6, 0], [-10, -4], [-10, 4]], pal.fin);
      ellipse(g, 0, 0, rw, rh, pal.body);
      ellipse(g, 0, round ? -1 : -0.6, rw - 0.8, rh - 0.9, pal.belly);
      if (round) {
        poly(g, [[-2, -4], [0, -6], [2, -4]], pal.fin);
        rect(g, -3, 3, 5, 1, pal.fin);
      } else {
        poly(g, [[-1, -3], [2, -5], [3, -2]], pal.fin);
      }
      rect(g, -4, -1, 1, 1, '#241f1b');
      if (round) { rect(g, -3, 0, 7, 1, pal.mark); rect(g, 2, 2, 1, 1, pal.mark); }
      else { rect(g, -4, 1, 9, 1, pal.mark); }
      if (p >= 0.5) { rect(g, 1, -2, 1, 1, pal.mark); rect(g, -2, 1, 1, 1, pal.mark); }
    } else {
      const slim = id === 'sweetfish';
      const rw = slim ? 6.2 : 5.6, rh = slim ? 2.6 : 3.4;
      poly(g, [[-6, 0], [-10, slim ? -3 : -4], [-10, slim ? 3 : 4]], pal.fin);
      ellipse(g, 0, 0, rw, rh, pal.body);
      ellipse(g, 0, 0.8, rw - 0.8, rh - 1.2, pal.belly);
      poly(g, [[-2, -rh], [0, -rh - 2], [2, -rh]], pal.fin);
      rect(g, -4, -1, 1, 1, '#241f1b');
      const n = slim ? 5 : 4;
      for (let i = 0; i < n; i++) {
        const xx = -4 + i * 2;
        line(g, xx, -Math.round(rh) + 1, xx + 1, Math.round(rh) - 1, pal.mark);
      }
      if (slim && p >= 0.6) { rect(g, -1, -2, 2, 1, '#3a2212'); rect(g, 3, 1, 2, 1, '#3a2212'); }
    }
    g.restore();
  }

  /* ⛏️ 광물 20종 픽셀 격자 (2026-12-29 ?v=20261229b) — 사용자 승인 시안(downloads/mineral_20_preview.png)의 색감·형태를 14칸 격자로 옮김
     일반 6 · 고급 6 · 희귀 5 · 전설 3. 외곽선은 pixelGrid가 #221c24(34,28,36 계열)로 둘러요.
     itemCanvas(16×16)는 translate(8,9) 기준 — 14×10~12 격자가 사방 여백을 두고 정중앙에 들어갑니다. */
  const ORE_PIX = {
    ore_pebble: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLLLBBBBBBB.',
      '.BLLBBBBBBBBB.',
      'BBBBBBBBBBBBBB',
      'BBBBBBBBBBBBBD',
      'BBBBBBBBBBBBBD',
      '.BBBBBBBBBBBD.',
      '..DDBBBBBBDD..',
      '....DDDDDD....'
    ], { B: '#8f929c', L: '#b9bdc6', D: '#5c5f69' }],
    ore_coal: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLBBHBBBBBB.',
      '.BLLBBBBBBBBB.',
      'BBBBBBBBBBBBBB',
      'BBBBBBBBBBBBBD',
      'BBBBBBBBBBBBBD',
      '.BBBBBBBBBBBD.',
      '..DDBBBBBBDD..',
      '....DDDDDD....'
    ], { B: '#2e2e36', L: '#4d4d59', D: '#17171d', H: '#73737f' }],
    ore_granite: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLSBHBBBSBB.',
      '.BLSBBBBHBBBB.',
      'BBHBSBBSBBHHBB',
      'BBBBBHBBBBBSBD',
      'BBSBBBBSBHBHBD',
      '.BHBBSBBBSBBD.',
      '..DDBBBBBBDD..',
      '....DDDDDD....'
    ], { B: '#9a8d83', L: '#c0b4a8', D: '#645950', S: '#544a42', H: '#e4dbd0' }],
    ore_copper: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLBBOOBBBBB.',
      '.BLLBOOOOBPPB.',
      'BBBBOOOBBBPPPB',
      'BBBBOOBBBBPPPB',
      'BBBBBBBBBBBBBD',
      '.BBBBBOOBBBBD.',
      '..DDBBOOBDD...',
      '....DDDDDD....'
    ], { B: '#7b7c84', L: '#a2a4ac', D: '#505158', O: '#e8873d', P: '#b85a22' }],
    ore_iron: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLBBSSBBBBB.',
      '.BLLBSSTTBBBB.',
      'BBBBBSSTBBBTSB',
      'BBBBBBBTSBTSSB',
      'BBBTSSBBBBBBBD',
      '.BBSTTBBSSBBBD',
      '..DDBBBBBBDD..',
      '....DDDDDD....'
    ], { B: '#7b828d', L: '#a7aeb8', D: '#4f545d', S: '#d7e0e8', T: '#9aa7b8' }],
    ore_limestone: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLBBBBBBBBB.',
      '.BSSSSSSSSSSB.',
      'BBBBBBBBBBBBBB',
      'BSSSSSSSSSSSSD',
      'BBBBBBBBBBBBBD',
      '.BBBBBBBBBBBD.',
      '..DDBBBBBBDD..',
      '....DDDDDD....'
    ], { B: '#d9cfb8', L: '#f1e9d5', D: '#a69a80', S: '#c2b69c' }],
    ore_quartz: [[
      '......LL......',
      '.....LBBL.....',
      '.....LBBL.....',
      '.....LBBL.....',
      '.LL..LBBL..LL.',
      'LBBLLBBBBLBBBL',
      'LBSLLBBBBLBSBL',
      'LBBDLBBBBDLBBD',
      'LBBBLBBBBDLBBL',
      '.DBDDBBBBDDBD.'
    ], { B: '#9fc3e6', L: '#e6f4ff', D: '#4f7fb0', S: '#c7ddf2' }],
    ore_silver: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLBBWWBBBBB.',
      '.BLLBWWWWBBBB.',
      'BBBBBWWSBBWWBB',
      'BBBBBBSSBBWWBD',
      'BBBSBBBBBBBBBD',
      '.BBSBBWWBBBBD.',
      '..DDBBWWBBDD..',
      '....DDDDDD....'
    ], { B: '#8a919c', L: '#bcc3ce', D: '#585e68', W: '#f4f7fb', S: '#cfd6e0' }],
    ore_pyrite: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLBBHHBBBBB.',
      '.BLLBHGGBBBBB.',
      'BBBBGGGGBBGSBB',
      'BBBGGBBGGGGSBD',
      'BBBBBBBHGGBGBD',
      '.BBGGBBGGGBBD.',
      '..DDBBBBBBDD..',
      '....DDDDDD....'
    ], { B: '#b98a2e', L: '#e8c05a', D: '#7a561c', H: '#fff0a0', G: '#f2c94c', S: '#96661e' }],
    ore_obsidian: [[
      '......LL......',
      '.....LBBL.....',
      '....LBHBBL....',
      '....LBHBBD....',
      '...LBBHBBD....',
      '...LBBBBBD....',
      '..LBBBBBBDD...',
      '..LBHBBBDDD...',
      '.LBBHBBDDDD...',
      '.LBBBBBDDDDD..',
      '..DBBDDDDDD...',
      '...DDDDDD.....'
    ], { B: '#3a2d4a', L: '#6e5a8c', D: '#1c1528', H: '#a996c4' }],
    ore_amber: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLHHBBBBBBD.',
      '.BLHHBBBBBBDD.',
      'BLHBBBBBBBBBBD',
      'BLBBBBBBBBBBBD',
      'BBBBBBBBBBBBBD',
      '.BBBBBBBBBBBD.',
      '..DDBBBBBBDD..',
      '....DDDDDD....'
    ], { B: '#e8872c', L: '#ffc45c', D: '#a85a16', H: '#fff2c4' }],
    ore_jade: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLHHBBBBBBD.',
      '.BLHHBBBBBBDD.',
      'BLHBBBBBBBBBBD',
      'BLBBBBBBBBBBBD',
      'BBBBBBBBBBBBBD',
      '.BBBBBBBBBBBD.',
      '..DDBBBBBBDD..',
      '....DDDDDD....'
    ], { B: '#4fae72', L: '#8fe0a4', D: '#2a7350', H: '#d8f7de' }],
    ore_gold: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLBBGGBBBBB.',
      '.BLLBGGGGBBBB.',
      'BBBBGGGGBBBYBB',
      'BBBGGBBGGGBGYD',
      'BBBGGBBBGGGBGD',
      '.BBGBBGGGBBBD.',
      '..DDBBYGBBDD..',
      '....DDDDDD....'
    ], { B: '#6f6a63', L: '#96908a', D: '#47433e', G: '#f2c94c', Y: '#fff0a0' }],
    ore_amethyst: [[
      '......LL......',
      '.....LBBL.....',
      '.....LBBL.....',
      '.....LBBL.....',
      '.LL..LBBL..LL.',
      'LBBLLBBBBLBBBL',
      'LBSLLBBBBLBSBL',
      'LBBDLBBBBDLBBD',
      'LBBBLBBBBDLBBL',
      '.DBDDBBBBDDBD.'
    ], { B: '#8a5fd0', L: '#d2b6f6', D: '#4f2c86', S: '#b48cec' }],
    ore_topaz: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLHHBBBBBBD.',
      '.BLHHBBBBBBDD.',
      'BLHBBBBBBBBBBD',
      'BLBBBBBBBBBBBD',
      'BBBBBBBBBBBBBD',
      '.BBBBBBBBBBBD.',
      '..DDBBBBBBDD..',
      '....DDDDDD....'
    ], { B: '#e8a92e', L: '#ffe07a', D: '#a86a14', H: '#fff6c8' }],
    ore_lapis: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLBBGGBBBBB.',
      '.BLLBGBBGBBBB.',
      'BBBBBBBBBBGBBB',
      'BBBGBBBGBBBGBD',
      'BBBBBGGBBBGBBD',
      '.BBGBBBBBGBBD.',
      '..DDBBGBBBDD..',
      '....DDDDDD....'
    ], { B: '#2f4fa8', L: '#5f86e0', D: '#1a2c6e', G: '#f2c94c' }],
    ore_opal: [[
      '....BBBBBB....',
      '..BBLLLLBBBB..',
      '.BLLWWPPBBBBB.',
      '.BLWWPPPPBBBB.',
      'BBLWPPBBPPBBBB',
      'BBPPPBBBBPPBBD',
      'BBBPBBWWBBPBBD',
      '.BBBBWWWWBBBD.',
      '..DDBBWWBBDD..',
      '....DDDDDD....'
    ], { B: '#a8d4ea', L: '#e8f7ff', D: '#6a9cc4', P: '#f7b6d2', W: '#ffffff' }],
    ore_ruby: [[
      '....LLLLLL....',
      '...LBBBBBBL...',
      '..LBBBBBBBBL..',
      '.LBBHHBBBBBBL.',
      '.LBHHBBBBBBBL.',
      '..LBBBBBBBBD..',
      '...LBBBBBBD...',
      '....LBBBDD....',
      '.....LBDD.....',
      '......DD......'
    ], { B: '#d63b4a', L: '#f27a86', D: '#8c1e2c', H: '#ffd6d8' }],
    ore_emerald: [[
      '....LLLLLL....',
      '...LBBBBBBL...',
      '..LBBBBBBBBL..',
      '.LBBHHBBBBBBL.',
      '.LBHHBBBBBBBL.',
      '..LBBBBBBBBD..',
      '...LBBBBBBD...',
      '....LBBBDD....',
      '.....LBDD.....',
      '......DD......'
    ], { B: '#2f9c5a', L: '#6fe08f', D: '#176038', H: '#c8f7d4' }],
    ore_diamond: [[
      '....LLLLLL....',
      '...LWWBBBBL...',
      '..LBWWBBBBBBL.',
      '.LBBWWBBBBBBL.',
      '.LBBBBBBBBBBL.',
      '..LBBBBBBBBD..',
      '...LBBBBBBD...',
      '....LBBBDD....',
      '.....LBDD.....',
      '......DD......'
    ], { B: '#6ec4e8', L: '#c8f0ff', D: '#2f7fb0', W: '#ffffff' }]
  };

  /* 🔨 2026-12-31(?v=20261231b) 보석 세공 장식 12종 아이콘 (16×16 가방·모달·도감용)
     · 12종 픽셀 격자 — 외곽선은 재질별 부드러운 동색(호두나무·황동·보석 그림자 톤)만 쓰고 까만/초진갈색은 쓰지 않습니다.
     · [행 배열, 글자→색 팔레트, 외곽선 잉크색] */
  const GEM_ICON_PIX = {
    gem_amethyst_lamp: [[
      '.....LL.....',
      '...LLLLLL...',
      '..LPWWPPPD..',
      '..LPWPPPPD..',
      '.LPPWPPPPPD.',
      '.LPPPPPPPPD.',
      '.LPPPPPPPPD.',
      '..DPPPPPPD..',
      '...DDPPDD...',
      '....GGGG....',
      '...BHHHHB...',
      '...BBBBBB...'
    ], { L: '#e8d4ff', P: '#a06bd8', W: '#ffffff', D: '#6f45a6', G: '#e2c067', B: '#8a5f3f', H: '#c08a52' }, '#7a4a2c'],
    gem_crystal_vase: [[
      '.PP....PP...',
      'PYYP..PYYP..',
      '.PP.SS.PP...',
      '....SS......',
      '...SWSS.....',
      '..SWSSSD....',
      '..SWSSSD....',
      '...SSSD.....',
      '...SSSD.....',
      '..SSSSSD....',
      '..SSSSSD....',
      '...DDDD.....',
    ], { P: '#f2a8c4', Y: '#ffe27a', S: '#cfeefa', W: '#ffffff', D: '#8fc4de' }, '#7f9ab0'],
    gem_gold_mirror: [[
      '...GGGGGG...',
      '..GLLLLLLG..',
      '.GLLWWWWLLG.',
      '.GLWWWWWWLG.',
      '.GLWWWWWWLG.',
      '.GLLWWWWLLG.',
      '..GLLLLLLG..',
      '...GGGGGG...',
      '....G..G....',
      '....G..G....',
      '...GG..GG...',
      '..GGGGGGGG..'
    ], { G: '#e8c468', L: '#bfe0f2', W: '#f2fbff' }, '#8a6a2a'],
    gem_star_jewelbox: [[
      '....S..S....',
      '....SSSS....',
      '....S..S....',
      '...DDDDDD...',
      '..DMMMMMMD..',
      '..DDDDDDDD..',
      '..TTTTTTTT..',
      '..TGTWTGTD..',
      '..TTTTTTTD..',
      '...DDDDDD...',
      '..HHHHHHHH..',
      '...HHHHHH...'
    ], { S: '#fff0a0', D: '#2f5f6f', M: '#5f9fae', T: '#3f8f9f', G: '#f2d27c', W: '#ffffff', H: '#8a5f3f' }, '#7a5a40'],
    gem_rock_cluster: [[
      '.....PP.....',
      '....PPPP....',
      '...PPWPP....',
      '..PPPPPPP...',
      '.LPPPPPPPP..',
      '.LPPPPPPPPP.',
      '..DPPPPPPD..',
      '...DPPPPD...',
      '..RRRRRRRR..',
      '.RRHRRRRRSR.',
      '..RRRRRRRS..',
      '...SSSSSS...'
    ], { P: '#a06bd8', W: '#ead4ff', L: '#c79bee', D: '#6f45a6', R: '#b8b3a6', H: '#d4cfc1', S: '#8a8578' }, '#6f4a3a'],
    gem_ruby_ring: [[
      '....RRRR....',
      '...RWRRRD...',
      '...RRRRRD...',
      '....RRRD....',
      '...GGGGGg...',
      '..GG....Gg..',
      '.GG......Gg.',
      '.GG......gg.',
      '..Gg....gg..',
      '...GGGGgg...'
    ], { R: '#e24a5a', W: '#ffd6dc', D: '#9c2b3d', G: '#f2d27c', g: '#c9a230' }, '#8a5a2a'],
    gem_emerald_necklace: [[
      '..GG....GG..',
      '.G..G..G..G.',
      '.G...EE...G.',
      '..G.EWLE.G..',
      '...GELEDG...',
      '....EEDE....',
      '.....DD.....',
      '............'
    ], { E: '#3aa865', L: '#7fe39a', W: '#d6f7e0', D: '#1f7a4c', G: '#f2d27c' }, '#7a5a2a'],
    gem_sapphire_brooch: [[
      '...SSSSSS...',
      '..SBBBBBBS..',
      '.SBWBBBBBBS.',
      '.SBWBBBBBBS.',
      '.SBBBBBBBBS.',
      '..SBBBBBBS..',
      '...SSSSSS...',
      '....p..p....',
      '..pppppppp..',
      '....p..p....'
    ], { S: '#d8e2ec', B: '#4f86d8', W: '#cfe4ff', p: '#aab8c8' }, '#4a5f8a'],
    gem_mini_crown: [[
      '.W..W..W..W.',
      '.G..G..G..G.',
      '.GGGGGGGGGG.',
      '.GRGGBGGYGG.',
      '.GGGGGGGGGG.',
      '.gggggggggg.',
      '..gggggggg..',
      '...gggggg...'
    ], { W: '#fff6dc', G: '#f2d27c', g: '#c9a230', R: '#e24a5a', B: '#4f86d8', Y: '#57c07a' }, '#8a6a2a'],
    gem_moon_orb: [[
      '....DDDD....',
      '..DDMMMMDD..',
      '.DMMMYYYMMD.',
      '.DMMYYWYMMD.',
      '.DMMYYYMMMD.',
      '..DMMMMMMD..',
      '...DDDDDD...',
      '..GGGGGGGG..',
      '..BGGGGGGB..',
      '...BBBBBB...'
    ], { D: '#9fc0d8', M: '#4f6a92', Y: '#ffe27a', W: '#ffffff', G: '#e2c067', B: '#8a5f3f' }, '#6a5a4a'],
    gem_rainbow_mobile: [[
      '.RRRRRRRRRR.',
      '.RYYYYYYYYR.',
      '.RYGGGGGGYR.',
      '.RYBBBBBBYR.',
      '.....g......',
      '....WWWW....',
      '...WWccWW...',
      '..WWccccWW..',
      '...WWccWW...',
      '....WWWW....',
      '.....g......'
    ], { R: '#e87a8a', Y: '#f2c46a', G: '#7fd38f', B: '#7fa8e8', W: '#d8f0fa', c: '#9fd8f0', g: '#c9a230' }, '#7a5a3c'],
    gem_legend_trophy: [[
      '....WWWW....',
      '...WccWWW...',
      '...WccWWW...',
      '....WWWW....',
      '.....GG.....',
      '..GGGGGGGG..',
      '....GGGG....',
      '.....GG.....',
      '....GGGG....',
      '...BBBBBB...',
      '..BBHHHHBB..',
      '..BBBBBBBB..'
    ], { W: '#eaf6ff', c: '#9fd8f0', G: '#f2d27c', B: '#7a5231', H: '#c9935a' }, '#8a6a2a']
  };
  function drawGemIcon(g, id) {
    const def = GEM_ICON_PIX[id];
    if (!def) return;
    pixelGrid(g, def[0], def[1], def[2]);
  }

  /* 🎆 폭죽 5종 아이콘 (16×16 · 2027-01-02 ?v=20270102a)
     잡화점 '🍬 잡화' 탭과 가방에서 한눈에 구분되도록 모양·색을 달리한 도트 아이콘.
       fw_star   별똥별 폭죽      — 노란 별 + 하늘·민트 반짝이
       fw_twin   쌍둥이 국화 폭죽  — 주황·보라 두 송이 국화
       fw_heart  핑크 하트 폭죽    — 핑크 하트 + 흰 반짝이
       fw_willow 금빛 버들 폭포 폭죽 — 금빛 버들 가지 + 무지개 끝방울
       fw_finale 그랜드 피날레 폭죽 — 금빛 중앙 폭발 + 4색 미니 폭발 */
  function drawFireworkIcon(g, id) {
    if (id === 'fw_star') {
      // 노란 다섯 갈래 별 — 살짝 입체감 나게 밑색(주황 노랑) 위에 밝은면
      poly(g, [[0, -6.2], [1.4, -2.9], [5.1, -2.7], [2.2, -1.2], [3.2, 2.4], [0, 0.8], [-3.2, 2.4], [-2.2, -1.2], [-5.1, -2.7], [-1.4, -2.9]], '#f2b93a');
      poly(g, [[0, -5.2], [1.0, -2.4], [4.0, -2.2], [1.7, -1.0], [2.5, 1.4], [0, 0.2], [-2.5, 1.4], [-1.7, -1.0], [-4.0, -2.2], [-1.0, -2.4]], '#ffe066');
      poly(g, [[0, -4.0], [0.6, -1.6], [2.4, -1.5], [0.9, -0.6], [1.3, 0.6], [0, -0.2], [-1.3, 0.6], [-0.9, -0.6], [-2.4, -1.5], [-0.6, -1.6]], '#fff7c2');
      // 별똥별 꼬리
      rect(g, -4, 3, 2, 2, '#ffe08a');
      rect(g, -6, 4, 2, 2, '#fff0a8');
      rect(g, -4, 5, 1, 1, '#ffd24a');
      // 하늘·민트 반짝이
      rect(g, 4, -7, 2, 2, '#7fd6ff');
      rect(g, 6, -4, 1, 1, '#8ff0cf');
      rect(g, -6, -6, 1, 1, '#8ff0cf');
      rect(g, 2, -7, 1, 1, '#fffdf0');
    } else if (id === 'fw_twin') {
      // 2연발 — 왼쪽 주황 국화 · 오른쪽 보라 국화
      line(g, 0, 6, -2, 2, '#f2c94c');
      line(g, 0, 6, 3, 1, '#c9a0f5');
      rect(g, -1, 5, 2, 2, '#ffe08a');
      // 주황 국화 (둥근 겹꽃)
      ellipse(g, -3.4, -1.4, 3.5, 3.5, '#c86a1a');
      ellipse(g, -3.4, -1.4, 2.9, 2.9, '#ff9a3c');
      ellipse(g, -3.4, -1.4, 1.8, 1.8, '#ffd166');
      ellipse(g, -3.4, -1.4, 0.9, 0.9, '#fff6c2');
      rect(g, -5, -4, 1, 1, '#ffe6a8');
      rect(g, -7, -1, 1, 1, '#ffd166');
      rect(g, -1, -5, 1, 1, '#ffb85c');
      // 보라 국화
      ellipse(g, 3.2, -2.2, 3.5, 3.5, '#6b4a9e');
      ellipse(g, 3.2, -2.2, 2.9, 2.9, '#b57bea');
      ellipse(g, 3.2, -2.2, 1.8, 1.8, '#d9b3ff');
      ellipse(g, 3.2, -2.2, 0.9, 0.9, '#ffe6ff');
      rect(g, 1, -5, 1, 1, '#f0dcff');
      rect(g, 6, -3, 1, 1, '#d9b3ff');
      rect(g, 2, -7, 1, 1, '#b57bea');
    } else if (id === 'fw_heart') {
      // 핑크 하트 — 동글동글한 하트에 흰 하이라이트·반짝이
      pixelGrid(g, [
        '..PP...PP..',
        '.PWWP.PPPP.',
        '.PWPPPPPPP.',
        'PPPPPPPPPPP',
        'PPPPPPPPPPP',
        '.PPPPPPPPP.',
        '..PPPPPPP..',
        '...PPPPP...',
        '....PPP....',
        '.....P.....'
      ], { P: '#ff7ab8', W: '#fff4fa', p: '#ffb3d9' }, '#c94f8e');
      poly(g, [[3.4, -5.6], [2.6, -5.2], [3.0, -4.2], [4.2, -5.2]], '#ffd1ea');
      rect(g, 4, 3, 1, 1, '#fff4fa');
      rect(g, -6, 2, 1, 1, '#ffd1ea');
      rect(g, 5, -7, 1, 1, '#fff4fa');
      rect(g, -1, -7, 1, 1, '#ffd1ea');
    } else if (id === 'fw_willow') {
      // 금빛 버들폭포 — 위에서 퍼진 금빛이 길게 흘러내리고 끝에 무지개 방울
      pixelGrid(g, [
        '......G.G....',
        '..G..GGGGG.G.',
        '.GGGWGGGGWGG.',
        '.GGGGWGGGGGG.',
        '..GGG.G.GGG..',
        '...G..G..G...',
        '...g..g..g...',
        '...g..g..g...',
        '....g.g.g....',
        '....g.g.g....',
        '.....g.g.....',
        '....m.r.c....'
      ], { G: '#ffd24a', W: '#fff3b0', g: '#f2a93b', m: '#8ff0cf', r: '#ff8fb3', c: '#7fd6ff' }, '#a86b1f');
      rect(g, 5, -7, 1, 1, '#fff3b0');
      rect(g, -6, -5, 1, 1, '#fff3b0');
      rect(g, 3, 5, 1, 1, '#fff3b0');
    } else if (id === 'fw_finale') {
      // 그랜드 피날레 — 중앙 금빛 폭발 + 사방 4색 미니 폭발 + 반짝이
      // 왼쪽 위 빨강
      rect(g, -5, -5, 2, 2, '#ffd0c8'); rect(g, -5, -7, 2, 1, '#ff6b6b'); rect(g, -5, -2, 2, 1, '#ff6b6b'); rect(g, -7, -5, 1, 2, '#ff6b6b'); rect(g, -2, -5, 1, 2, '#ff6b6b');
      // 오른쪽 위 보라
      rect(g, 4, -5, 2, 2, '#f0dcff'); rect(g, 4, -7, 2, 1, '#b57bea'); rect(g, 4, -2, 2, 1, '#b57bea'); rect(g, 2, -5, 1, 2, '#b57bea'); rect(g, 7, -5, 1, 2, '#b57bea');
      // 왼쪽 아래 하늘
      rect(g, -5, 3, 2, 2, '#d6f2ff'); rect(g, -5, 1, 2, 1, '#7fd6ff'); rect(g, -5, 6, 2, 1, '#7fd6ff'); rect(g, -7, 3, 1, 2, '#7fd6ff'); rect(g, -2, 3, 1, 2, '#7fd6ff');
      // 오른쪽 아래 민트
      rect(g, 4, 3, 2, 2, '#defff2'); rect(g, 4, 1, 2, 1, '#8ff0cf'); rect(g, 4, 6, 2, 1, '#8ff0cf'); rect(g, 2, 3, 1, 2, '#8ff0cf'); rect(g, 7, 3, 1, 2, '#8ff0cf');
      // 중앙 금빛 폭발
      rect(g, 0, -6, 1, 2, '#ffd24a'); rect(g, 0, 5, 1, 1, '#ffd24a'); rect(g, -6, 0, 2, 1, '#ffd24a'); rect(g, 4, 0, 2, 1, '#ffd24a');
      ellipse(g, 0, 0, 3.4, 3.4, '#e08a2a');
      ellipse(g, 0, 0, 2.6, 2.6, '#ffd24a');
      ellipse(g, 0, -0.3, 1.3, 1.3, '#fff8cf');
      rect(g, -1, 1, 1, 1, '#f2a93b');
      rect(g, 6, -7, 1, 1, '#fff4c2');
      rect(g, -7, 1, 1, 1, '#fff4c2');
    }
  }

  function drawItem(g, id) {
    if (id === 'clover') {
      rect(g, -1, -1, 2, 6, '#4f8f56');
      ellipse(g, -2.5, -4, 3.4, 2.8, '#5fb45f');
      ellipse(g, 2.5, -4, 3.4, 2.8, '#5fb45f');
      ellipse(g, 0, -7, 3.4, 2.8, '#6cc46c');
      ellipse(g, 0, -1.5, 3.2, 2.6, '#57ad57');
      rect(g, -1, -4, 2, 2, '#3f8043');
      rect(g, -3, -5, 1, 1, '#a8e0a0');
    } else if (id === 'postcard') {
      rect(g, -6, -5, 12, 9, '#fff6e6');
      rect(g, -6, -5, 12, 1, '#e8d8bd');
      rect(g, -6, 3, 12, 1, '#e8d8bd');
      rect(g, 2, -4, 3, 3, '#e4715a');
      rect(g, 2, -4, 3, 1, '#fff6e6');
      rect(g, -4, -1, 5, 1, '#c8b9a2');
      rect(g, -4, 1, 4, 1, '#c8b9a2');
      rect(g, -4, -4, 3, 1, '#c8b9a2');
      rect(g, 3, -2, 1, 1, '#e4715a');
    } else if (id === 'bread') {
      ellipse(g, 0, -1, 6, 4.6, '#d79a5b');
      ellipse(g, 0, -2, 5, 3.4, '#e7b273');
      rect(g, -3, -4, 5, 1, '#f2cd94');
      rect(g, -2, -1, 1, 1, '#8a5f3f');
      rect(g, 1, -2, 1, 1, '#8a5f3f');
      rect(g, 3, -1, 1, 1, '#8a5f3f');
      rect(g, -6, 2, 12, 1, '#b97c46');
      // 김
      rect(g, -2, -8, 1, 2, 'rgba(255,255,255,.75)');
      rect(g, 2, -9, 1, 3, 'rgba(255,255,255,.6)');
    } else if (id === 'baguette') {
      // 🥖 바게트 — 길게 뻗은 갈색 덩이, 위쪽에 사선 칼집 세 줄
      ellipse(g, 0, 2.6, 6.4, 1.5, 'rgba(86,58,30,.18)');
      poly(g, [[-7, -0.6], [-5.2, -3.2], [5.2, -3.2], [7, -0.6], [7, 0.8], [5.2, 2.4], [-5.2, 2.4], [-7, 0.8]], '#b9783f');
      ellipse(g, 0, -0.6, 6.2, 2.6, '#dda05b');
      ellipse(g, -0.8, -1.8, 4.6, 1.2, '#f0c88f');
      // 사선 칼집
      rect(g, -4.4, -2.2, 2, 1, '#f7dcb0');
      rect(g, -1.4, -2.2, 2, 1, '#f7dcb0');
      rect(g, 1.6, -2.2, 2, 1, '#f7dcb0');
      rect(g, -4.4, -1.4, 1, 1, '#c08a4c');
      rect(g, -1.4, -1.4, 1, 1, '#c08a4c');
      rect(g, 1.6, -1.4, 1, 1, '#c08a4c');
      // 고소한 결
      rect(g, -3, 0.6, 2, 1, '#e8b46d');
      rect(g, 1, 0.6, 3, 1, '#e8b46d');
    } else if (id === 'salt_bread') {
      // 🥐 소금빵 — 동글동글한 버터 빵, 가운데 갈라진 홈과 소금 알갱이
      ellipse(g, 0, 2.8, 5.8, 1.5, 'rgba(86,58,30,.18)');
      rect(g, -5.4, -3.2, 10.8, 5.6, '#c98a4a');
      ellipse(g, 0, -3.2, 5.4, 2.4, '#e8b46d');
      ellipse(g, 0, 2.4, 5.4, 1.6, '#b9783f');
      rect(g, -5.4, -1.4, 10.8, 3.2, '#e8b46d');
      ellipse(g, -1, -3.6, 4, 1.1, '#f7d6a4');
      // 갈라진 홈
      rect(g, -0.6, -4.8, 1.2, 3.4, '#a76a34');
      rect(g, -1.4, -4.8, 1, 1, '#c98a4a');
      rect(g, 0.6, -4.8, 1, 1, '#c98a4a');
      // 소금 알갱이
      rect(g, -3.6, -4.6, 1, 1, '#fffdf4');
      rect(g, 1.8, -4.4, 1, 1, '#fffdf4');
      rect(g, 3.6, -2.6, 1, 1, '#fffdf4');
      rect(g, -4.4, -2, 1, 1, '#fffdf4');
      rect(g, 2.4, -0.6, 1, 1, '#fffdf4');
      rect(g, -2.4, 0.4, 1, 1, '#fffdf4');
    } else if (id === 'bag_plus') {
      // 🎒 가방 확장 주머니 — 손잡이 달린 귀여운 가죽 파우치, 앞장에 반짝 버클과 + 표시
      ellipse(g, 0, 5, 6, 1.4, 'rgba(86,58,30,.18)');
      // 손잡이(가방 뒤쪽)
      rect(g, -3, -8, 1, 4, '#7a4f2c');
      rect(g, 2, -8, 1, 4, '#7a4f2c');
      rect(g, -2, -9, 4, 1, '#7a4f2c');
      rect(g, -2, -9, 2, 1, '#a3744d');
      // 가죽 몸통
      ellipse(g, 0, 1, 6.2, 4.6, '#8a5a30');
      ellipse(g, 0, 1, 5.4, 3.8, '#c08a4c');
      ellipse(g, -1.6, 0.4, 3.2, 2.2, '#d79a5b');
      // 덮개(윗부분)
      rect(g, -5, -5, 10, 1, '#d79a5b');
      rect(g, -6, -4, 12, 3, '#b9783f');
      rect(g, -6, -1, 12, 1, '#8a5a30');
      rect(g, -5, -4, 10, 1, '#c98f52');
      // 잠금 버클
      rect(g, -1, -3, 2, 3, '#f2c94c');
      rect(g, -1, -3, 2, 1, '#ffe08a');
      rect(g, 0, -2, 1, 1, '#a8762a');
      // + 표시
      rect(g, 0, 1, 1, 3, '#fff3d0');
      rect(g, -1, 2, 3, 1, '#fff3d0');
      // 박음질·반짝이
      rect(g, -4, 2, 1, 1, '#e8c08a');
      rect(g, 3, 3, 1, 1, '#e8c08a');
      rect(g, 4, -3, 1, 1, '#f0d68a');
    } else if (id === 'churu') {
      rect(g, -3, -6, 6, 11, '#fffaf0');
      rect(g, -3, -6, 6, 2, '#f2c94c');
      rect(g, -3, 1, 6, 2, '#e4715a');
      rect(g, -1.5, -7, 3, 2, '#d9cbb5');
      rect(g, -2, -8, 4, 1, '#e8dcc8');
      rect(g, -1, -4, 1, 6, 'rgba(255,255,255,.9)');
    } else if (id === 'coin') {
      ellipse(g, 0, -1, 5.4, 5.4, '#c9922f');
      ellipse(g, 0, -1, 4.6, 4.6, '#f2c14e');
      ellipse(g, -0.5, -2, 3, 2.6, '#f8dc8a');
      rect(g, -1, -3, 2, 4, '#c9922f');
      rect(g, 1, 0, 1, 1, '#c9922f');
      rect(g, -3, -4, 1, 1, '#fff6d8');
    } else if (id === 'dandelion') {
      rect(g, -0.5, -1, 1, 6, '#4f8f56');
      rect(g, -3, 1, 3, 1, '#5f9e5a');
      rect(g, -1, -5, 2, 1, '#f2c94c');
      rect(g, -3, -4, 2, 2, '#f7dc5c');
      rect(g, 1, -4, 2, 2, '#f7dc5c');
      rect(g, -2, -6, 1, 1, '#fff1a8');
      rect(g, 1, -6, 1, 1, '#fff1a8');
      rect(g, -1, -7, 2, 1, '#fff6cf');
    } else if (id === 'boat') {
      poly(g, [[-7, 0], [7, 0], [4, 4], [-4, 4]], '#fffaf0');
      poly(g, [[-5, -1], [0, -8], [1, -1]], '#f2ead8');
      poly(g, [[1, -2], [6, -6], [5, -1]], '#e8dcc8');
      rect(g, -7, 1, 14, 1, '#d9cbb5');
      rect(g, -1, -7, 1, 6, '#c8b9a2');
    } else if (id === 'key') {
      ellipse(g, 2, -4, 3.4, 3.4, '#b08a3e');
      ellipse(g, 2, -4, 2, 2, '#3a2f28');
      rect(g, 0, -2, 2, 2, '#c9a34e');
      line(g, 0, 0, -5, 5, '#c9a34e');
      rect(g, -6, 4, 2, 2, '#c9a34e');
      rect(g, -4, 2, 2, 2, '#c9a34e');
      rect(g, 3, -6, 1, 1, '#f0d68a');
    } else if (id === 'camera') {
      rect(g, -6, -4, 12, 8, '#4f4f5a');
      rect(g, -6, -6, 4, 2, '#3f3f48');
      rect(g, -2, -4, 4, 2, '#2f2f38');
      ellipse(g, 1, 0, 3.2, 3.2, '#2f2f38');
      ellipse(g, 1, 0, 2, 2, '#6fa8c0');
      rect(g, 0, -1, 1, 1, '#cfe8f2');
      rect(g, -5, -3, 2, 1, '#f2c94c');
      rect(g, -5, 2, 2, 1, '#e8dcc8');
      rect(g, -1, -7, 3, 1, '#8a5f3f');
    } else if (id === 'strawberry') {
      poly(g, [[-5, -3], [5, -3], [3, 2], [0, 5], [-3, 2]], '#e05a56');
      ellipse(g, 0, -3, 5.4, 3.6, '#e86f61');
      poly(g, [[-5, -5], [-2, -7], [0, -5], [2, -7], [5, -5], [3, -4], [-3, -4]], '#5f9e5a');
      rect(g, 0, -8, 1, 2, '#4f8f56');
      rect(g, -2, -1, 1, 1, '#f7e9a0');
      rect(g, 1, 0, 1, 1, '#f7e9a0');
      rect(g, -1, 2, 1, 1, '#f7e9a0');
      rect(g, 2, -2, 1, 1, '#fff2b0');
      rect(g, -4, -2, 1, 1, '#f7e9a0');
    } else if (id === 'tangerine') {
      // 귤 — 동그랗고 울퉁불퉁한 껍질, 꼭지에 잎 한 장
      ellipse(g, 0, -1, 5.4, 4.8, '#f08a2a');
      ellipse(g, -1.6, -2.6, 2.8, 2, '#ffbc63');
      rect(g, -3, 1, 1, 1, '#d97a20');
      rect(g, 2, -1, 1, 1, '#c46b18');
      rect(g, 3, 2, 1, 1, '#d97a20');
      rect(g, 0, -6, 1, 2, '#7a5138');
      ellipse(g, 2.4, -6.4, 2.6, 1.4, '#5f9e5a');
      rect(g, -3, -2, 1, 1, 'rgba(255,255,255,.55)');
    } else if (id === 'pear') {
      // 배 — 아래가 둥글고 위가 좁은 모양
      ellipse(g, 0, 1.5, 4.6, 4.2, '#c9d86a');
      ellipse(g, 0, -3, 3.2, 3.4, '#b9d47c');
      ellipse(g, -1.6, -3.4, 1.8, 2, '#e6efa0');
      rect(g, -0.5, -7, 1, 3, '#7a5138');
      ellipse(g, 1.8, -7.4, 2.2, 1.2, '#5f9e5a');
      rect(g, 1, 3, 1, 1, '#a7b74e');
      rect(g, -3, 0, 1, 1, 'rgba(255,255,255,.5)');
    } else if (id === 'cherry') {
      // 체리 — 빨간 두 알과 줄기
      line(g, 0, -7, -2, -1, '#5f8f4a');
      line(g, 0, -7, 2, -1, '#5f8f4a');
      ellipse(g, 0, -7, 2.4, 1.2, '#6cbb6e');
      ellipse(g, -3, 1.5, 3.2, 3, '#cf3b4e');
      ellipse(g, 3, 1.5, 3, 2.8, '#b62f42');
      rect(g, -4, 0, 1, 1, '#f0687a');
      rect(g, 2, 0, 1, 1, '#f0687a');
    } else if (id === 'apple') {
      ellipse(g, 0, -1, 5.2, 4.6, '#e05a56');
      ellipse(g, -1.6, -2.4, 2.6, 2, '#ff9a90');
      rect(g, -0.5, -7, 1, 2, '#7a5138');
      ellipse(g, 2, -7, 2.4, 1.6, '#5f9e5a');
      rect(g, -3, -1, 1, 1, 'rgba(255,255,255,.55)');
    } else if (id === 'peach') {
      ellipse(g, 0, -1, 5.4, 4.6, '#f2a8c4');
      ellipse(g, -2, -3, 2.4, 1.8, '#ffd0e2');
      rect(g, 0, -6, 1, 5, '#dd8cae');
      rect(g, -0.5, -8, 1, 2, '#7a5138');
      ellipse(g, 2.4, -7, 2.6, 1.4, '#6cbb6e');
      rect(g, 2, 1, 1, 1, 'rgba(255,255,255,.6)');
    } else if (id === 'carrot') {
      poly(g, [[-3, -3], [3, -3], [1, 4], [0, 6], [-1, 4]], '#e08a3a');
      rect(g, -2, -2, 1, 5, '#f2a860');
      rect(g, 1, 0, 1, 3, '#c47a2c');
      line(g, -1, -3, -3, -8, '#5f9e5a');
      line(g, 0, -3, 0, -9, '#6cbb6e');
      line(g, 1, -3, 3, -8, '#5f9e5a');
      rect(g, 0, -8, 1, 1, '#4f8c56');
    } else if (id === 'cabbage') {
      ellipse(g, 0, -1, 5.6, 5, '#b9d47c');
      ellipse(g, -2, -3, 3.6, 3, '#d2e59c');
      ellipse(g, 2, 0, 3, 2.6, '#a3c469');
      ellipse(g, 0, -1, 2.2, 1.8, '#e6f2bc');
      rect(g, -4, -2, 1, 3, 'rgba(120,160,80,.55)');
      rect(g, 3, 0, 1, 2, 'rgba(120,160,80,.55)');
    } else if (id === 'herb') {
      line(g, -3, 4, 0, -5, '#5f9e5a');
      line(g, 0, 4, 1, -6, '#4f8c56');
      line(g, 3, 4, 2, -5, '#6cbb6e');
      [-3, -1, 1, 3].forEach(function (x, i) {
        ellipse(g, x - 1, -1 - i * 2, 1.8, 1.2, i % 2 ? '#7fbf6f' : '#5f9e5a');
        ellipse(g, x + 1.6, 0 - i * 2, 1.6, 1.1, '#c8e6a8');
      });
      rect(g, -2, 2, 5, 1, '#c9a469');
      rect(g, 0, 3, 1, 2, '#a8825a');
    } else if (id === 'mushroom') {
      rect(g, -1, -2, 3, 6, '#f2e6d2');
      rect(g, -1, -2, 1, 6, '#d9c9b0');
      ellipse(g, 0.5, -4, 6, 4.2, '#e4715a');
      ellipse(g, 0.5, -5, 4.2, 2.4, '#f09080');
      rect(g, -3, -5, 1, 1, '#fff6ea');
      rect(g, 2, -6, 1, 1, '#fff6ea');
      rect(g, 4, -3, 1, 1, '#fff6ea');
      rect(g, -6, 1, 2, 3, '#f2e6d2');
      ellipse(g, -5, 0, 2.6, 1.8, '#d1904a');
    } else if (id === 'glow_mushroom') {
      // ✨ 발광 버섯 — 청록·하늘빛으로 빛나는 갓과 떠도는 빛가루
      ellipse(g, 0, 3, 7.4, 2.4, 'rgba(110,230,245,.30)');
      rect(g, -1, -5, 3, 7, '#c9f6f2');
      rect(g, -1, -5, 1, 7, '#9be4e6');
      ellipse(g, 0, -7, 6.4, 4.2, '#2fb8c9');
      ellipse(g, 0, -8, 4.6, 2.6, '#6ee7f2');
      ellipse(g, -2, -8.5, 2.4, 1.4, '#a8f6ff');
      rect(g, -4, -8, 1, 1, '#e6ffff');
      rect(g, 2, -9, 1, 1, '#e6ffff');
      rect(g, 4, -6, 1, 1, '#c8fbff');
      rect(g, 5, -3, 1, 1, '#9ff0ff');
      rect(g, -6, -4, 1, 1, '#9ff0ff');
      rect(g, 4, 0, 2, 4, '#c9f6f2');
      ellipse(g, 5, -1, 3, 2, '#3fc7d4');
      rect(g, 6, -2, 1, 1, '#d8ffff');
    } else if (id === 'sun_bloom') {
      // ☀️ 햇살꽃 — 낙원의 햇살을 머금은 노란 꽃 (가방·박물관 아이콘, 16×16 안에 꽉 차게)
      rect(g, 0, -3, 1, 8, '#4b9e46');
      rect(g, -3, 0, 3, 1, '#6fcf7a'); rect(g, 1, -2, 3, 1, '#7ad484');
      ellipse(g, 0, -5.4, 5.2, 3.8, '#ffe37a');
      ellipse(g, 0, -5.6, 4.2, 2.9, '#fff2ad');
      ellipse(g, -2.6, -6.2, 2.2, 2.2, '#ffd95e'); ellipse(g, 2.6, -6.2, 2.2, 2.2, '#ffd95e');
      ellipse(g, 0, -5.4, 1.7, 1.5, '#f2a63c');
      rect(g, -4, -8, 1, 1, '#ffffff'); rect(g, 3, -9, 1, 1, '#fff6c4'); rect(g, 0, -9, 1, 1, '#fff6c4');
    } else if (id === 'dew_berry') {
      // 💧 이슬 열매 — 맑은 하늘빛 이슬방울처럼 반짝이는 열매 세 알
      rect(g, 0, -4, 1, 8, '#3f8f5a');
      ellipse(g, -3, -1, 3.2, 1.6, '#4bb064'); ellipse(g, 3, -1, 3.2, 1.6, '#62c474');
      ellipse(g, -2.4, 1.6, 2.8, 2.8, '#6fc6ea'); ellipse(g, -2.8, 1.0, 1.4, 1.2, '#c4ecfb');
      ellipse(g, 2.4, 1.4, 2.8, 2.8, '#58b6e0'); ellipse(g, 2.0, 0.8, 1.4, 1.2, '#a9e2f8');
      ellipse(g, 0, 3.4, 2.6, 2.6, '#7bcfee'); ellipse(g, -0.4, 2.8, 1.2, 1.0, '#d6f4ff');
      rect(g, 1, -7, 1, 1, '#ffffff');
    } else if (id === 'driftwood') {
      // 🪵 유목 — 모래 묻은 나무 토막 한 조각
      ellipse(g, -1, 2, 6.4, 2.2, 'rgba(120,96,60,.28)');
      ellipse(g, -1, -1, 6.8, 3.6, '#b08d62');
      ellipse(g, -1, -2, 6, 2.4, '#d2b58a');
      rect(g, -3, -4, 4, 1, '#e6cfa8');
      rect(g, 3, -5, 4, 2, '#c0a074');
      rect(g, 5, -6, 2, 2, '#d8bc94');
      ellipse(g, -6, -1, 1.6, 1.6, '#a07f56');
      ellipse(g, 5, -4, 2, 1.2, '#7fa85c');
    } else if (id === 'rum') {
      // 🥃 특제 과일 럼주 — 호박빛 술이 든 둥근 유리병과 코르크 마개
      rect(g, -2, -6, 4, 2, '#c9a469');
      rect(g, -1, -7, 2, 1, '#a8825a');
      rect(g, -3, -4, 6, 2, '#d9e6e2');
      rect(g, -5, -2, 10, 8, '#b9d6d0');
      rect(g, -6, 0, 12, 6, '#a9cbc5');
      rect(g, -5, 2, 10, 4, '#d98e2a');
      rect(g, -5, 2, 10, 1, '#f0b450');
      rect(g, -3, 0, 6, 3, 'rgba(230,170,70,.55)');
      rect(g, 0, -3, 1, 9, 'rgba(255,255,255,.5)');
      rect(g, -4, 3, 3, 2, '#fff2d8');
      rect(g, -3, 4, 1, 1, '#c9464c');
    } else if (id === 'hoe') {
      // 호미 — 나무 자루와 반달 모양 쇳날
      line(g, -1, 5, 5, -6, '#c9a469');
      line(g, 0, 5, 6, -5, '#a8825a');
      rect(g, -2, 3, 3, 3, '#8a5f3f');
      rect(g, -2, 3, 3, 1, '#a3744d');
      poly(g, [[4, -8], [9, -7], [9, -3], [6, -4]], '#a9b3bd');
      poly(g, [[4, -8], [9, -7], [9, -6], [5, -7]], '#cdd7dd');
      rect(g, 8, -6, 1, 3, '#8b979e');
      rect(g, 5, -6, 3, 1, '#8b979e');
    } else if (id === 'rod') {
      line(g, -5, 6, 5, -6, '#c9a469');
      line(g, -4, 5, 5, -5, '#a8825a');
      rect(g, -6, 4, 3, 3, '#8a5f3f');
      rect(g, -6, 4, 3, 1, '#a3744d');
      line(g, 5, -6, 6, 0, 'rgba(255,255,255,.9)');
      rect(g, 5, 0, 2, 2, '#e05a56');
      rect(g, 5, 0, 1, 1, '#fff6ea');
    } else if (id === 'crucian') {
      fishIcon(g, { body: '#b89a63', belly: '#ecdcaa', fin: '#8f7a4a', pattern: function (g) {
        [-1, 2].forEach(function (x) { rect(g, x, -2, 1, 1, 'rgba(120,95,50,.45)'); rect(g, x + 1, 1, 1, 1, 'rgba(120,95,50,.35)'); });
      } });
    } else if (id === 'minnow') {
      fishIcon(g, { body: '#b9c9cf', belly: '#f2f8fa', fin: '#8fa3ab', pattern: function (g) {
        rect(g, -5, -1, 9, 1, 'rgba(60,80,95,.45)');
        rect(g, -4, -3, 1, 1, 'rgba(60,80,95,.35)');
      } });
    } else if (id === 'carp') {
      fishIcon(g, { body: '#a88b52', belly: '#e2cf9a', fin: '#7f6a3a', whisker: '#7f6a3a', pattern: function (g) {
        for (let i = 0; i < 4; i++) rect(g, -3 + i * 2, -1 + (i % 2), 1, 1, 'rgba(90,70,30,.45)');
        rect(g, -1, -4, 4, 1, 'rgba(255,235,180,.45)');
      } });
    } else if (id === 'loach') {
      fishIcon(g, { body: '#6f6a48', belly: '#a9a276', fin: '#565234', whisker: '#4a4630', pattern: function (g) {
        for (let i = 0; i < 5; i++) rect(g, -5 + i * 2, -2, 1, 1, 'rgba(40,40,25,.45)');
        for (let i = 0; i < 4; i++) rect(g, -4 + i * 2, 1, 1, 1, 'rgba(40,40,25,.35)');
      } });
    } else if (id === 'trout') {
      fishIcon(g, { body: '#a9c2cc', belly: '#f4f0e4', fin: '#7f9aa6', pattern: function (g) {
        [[-3, -2], [0, -3], [2, -1], [-1, 0], [1, 2], [-4, 1]].forEach(function (p) { rect(g, p[0], p[1], 1, 1, 'rgba(45,60,70,.6)'); });
        rect(g, -4, 0, 8, 1, 'rgba(230,130,150,.55)');
      } });
    } else if (id === 'catfish') {
      fishIcon(g, { body: '#5f6b5c', belly: '#c2c6ad', fin: '#47523f', whisker: '#3f4736', pattern: function (g) {
        for (let i = 0; i < 5; i++) rect(g, -4 + i * 2, -3, 1, 1, 'rgba(30,40,30,.4)');
        rect(g, -6, -3, 3, 1, 'rgba(30,40,30,.45)');
      } });
    } else if (id === 'sweetfish') {
      fishIcon(g, { body: '#cfe0dc', belly: '#fbfdf6', fin: '#9fb8b2', pattern: function (g) {
        rect(g, -5, -2, 10, 1, 'rgba(80,120,110,.45)');
        rect(g, -2, 2, 2, 1, 'rgba(230,220,140,.65)');
      } });
    } else if (id === 'brocade') {
      fishIcon(g, { body: '#fdf8ef', belly: '#ffffff', fin: '#e8d8c0', pattern: function (g) {
        ellipse(g, -1, -1, 2.6, 1.8, '#e05a56');
        ellipse(g, 2, 1, 1.8, 1.2, '#e05a56');
        ellipse(g, 3, -2, 1.4, 1, '#3a2f28');
        rect(g, -5, -2, 1, 1, 'rgba(200,170,120,.5)');
      } });
    } else if (id === 'rainbow') {
      fishIcon(g, { body: '#d7e4ea', belly: '#ffffff', fin: '#9fb4bd', pattern: function (g) {
        ['#f08fa6', '#f2c94c', '#6cbb6e', '#6fb3d8'].forEach(function (c, i) {
          rect(g, -5, -2 + i, 9, 1, c);
        });
        [[-2, -4], [2, -4], [0, 3]].forEach(function (p) { rect(g, p[0], p[1], 1, 1, 'rgba(50,70,80,.5)'); });
      } });
    } else if (id === 'golden') {
      fishIcon(g, { body: '#f2c14e', belly: '#fdf0bc', fin: '#d3a94a', whisker: '#c9922f', pattern: function (g) {
        for (let i = 0; i < 5; i++) rect(g, -4 + i * 2, -2 + (i % 2), 1, 1, 'rgba(180,120,20,.45)');
        rect(g, -1, -5, 1, 1, '#fff8dc');
        rect(g, 5, -4, 1, 1, '#fff8dc');
        rect(g, 6, 2, 1, 1, '#fff8dc');
      } });
    } else if (id === 'sardine') {
      fishIcon(g, { body: '#9fb6c6', belly: '#f1f7fa', fin: '#7f97a8', pattern: function (g) {
        rect(g, -5, -3, 10, 1, 'rgba(40,70,95,.55)');
        rect(g, -3, 1, 7, 1, 'rgba(120,150,170,.45)');
      } });
    } else if (id === 'mackerel') {
      fishIcon(g, { body: '#7fa8b8', belly: '#f4faf9', fin: '#5f8798', pattern: function (g) {
        for (let i = 0; i < 4; i++) line(g, -4 + i * 2, -4, -2 + i * 2, 3, 'rgba(30,60,80,.55)');
        rect(g, -5, -3, 10, 1, 'rgba(40,80,105,.4)');
      } });
    } else if (id === 'squid') {
      // 오징어 — 긴 몸통과 다리, 동그란 눈
      poly(g, [[-7, -4], [2, -5], [5, 0], [2, 5], [-7, 4]], '#f2d8dc');
      rect(g, 4, -3, 4, 1, '#e8bcc4');
      rect(g, 4, 0, 4, 1, '#e8bcc4');
      rect(g, 4, 3, 4, 1, '#e8bcc4');
      rect(g, -6, -3, 3, 1, '#d8a2ad');
      rect(g, -6, 0, 3, 1, '#d8a2ad');
      rect(g, -6, 3, 3, 1, '#d8a2ad');
      rect(g, 1, -3, 1, 1, '#3a2f28');
      rect(g, 1, -4, 1, 1, 'rgba(255,255,255,.7)');
    } else if (id === 'anchovy') {
      fishIcon(g, { body: '#cfe2ec', belly: '#ffffff', fin: '#a8c2d0', pattern: function (g) {
        rect(g, -4, -1, 8, 1, 'rgba(90,140,170,.5)');
      } });
    } else if (id === 'bream') {
      fishIcon(g, { body: '#e89aa2', belly: '#fde7e6', fin: '#c97a86', pattern: function (g) {
        [[-3, -3], [0, -2], [3, -3], [-1, 1], [2, 2]].forEach(function (p) { rect(g, p[0], p[1], 1, 1, 'rgba(120,40,60,.35)'); });
        rect(g, -5, -1, 9, 1, 'rgba(190,90,110,.28)');
      } });
    } else if (id === 'rockfish') {
      fishIcon(g, { body: '#6b6b4e', belly: '#d8d2b0', fin: '#52523a', pattern: function (g) {
        [[-4, -3], [-1, -1], [2, -4], [0, 2], [3, 1], [-3, 1]].forEach(function (p) { ellipse(g, p[0], p[1], 1.6, 1.1, 'rgba(40,42,26,.45)'); });
      } });
    } else if (id === 'seahorse') {
      // 해마 — 꼬리 말린 모양
      ellipse(g, 0, -4, 3.4, 4, '#e8c07a');
      rect(g, -1, 0, 3, 2, '#e8c07a');
      rect(g, 0, 2, 3, 1, '#e8c07a');
      rect(g, 1, 3, 2, 1, '#e8c07a');
      rect(g, 2, 3, 1, 2, '#d8ac62');
      poly(g, [[3, -2], [7, -3], [4, 0]], '#d8ac62');
      rect(g, -4, -6, 3, 3, '#f0d49a');
      rect(g, -5, -5, 2, 2, '#e8c07a');
      rect(g, -3, -7, 1, 1, '#8a6a3e');
      rect(g, -2, -7, 1, 1, '#8a6a3e');
      rect(g, 0, -3, 1, 1, 'rgba(255,255,255,.6)');
    } else if (id === 'tuna') {
      fishIcon(g, { body: '#5f7f9a', belly: '#f2f7fb', fin: '#3f5f7a', pattern: function (g) {
        rect(g, -5, -3, 10, 1, 'rgba(25,45,65,.55)');
        rect(g, 4, 1, 3, 1, '#f2c94c');
        rect(g, 4, -1, 3, 1, '#f2c94c');
      } });
    } else if (id === 'sunfish') {
      // 개복치 — 둥글넓적한 몸과 말똥한 눈
      ellipse(g, 0, 0, 6.4, 6.4, '#9fb4b8');
      ellipse(g, 0, 1, 5.4, 5, '#e8dcc0');
      poly(g, [[-6, 0], [-10, -3], [-10, 3]], '#8fa4a8');
      poly(g, [[-1, -6], [2, -9], [4, -5]], '#8fa4a8');
      ellipse(g, 2, -1, 2.2, 2.2, '#fdfaf0');
      rect(g, 2, -1, 1, 1, '#3a2f28');
      for (let i = 0; i < 4; i++) rect(g, -4 + i * 2, 3, 1, 1, 'rgba(140,150,140,.5)');
    } else if (id === 'swordfish') {
      // 황새치 — 긴 부리와 높은 등지느러미
      fishIcon(g, { body: '#5f7f8f', belly: '#e8eff2', fin: '#3f5f6f', pattern: function (g) {
        rect(g, -3, -5, 1, 2, '#3f5f6f');
        poly(g, [[-1, -1], [2, -6], [4, 0]], '#3f5f6f');
        rect(g, -4, 2, 8, 1, 'rgba(180,200,210,.5)');
      } });
      rect(g, 5, -1, 8, 1, '#2f4f5f');
      rect(g, 5, -1, 1, 1, '#c8d8e0');
    } else if (id === 'killifish' || id === 'stone_moroko' || id === 'fat_minnow' || id === 'snakehead' ||
               id === 'goldfish' || id === 'eel' || id === 'mandarin' || id === 'softshell' ||
               id === 'salmon' || id === 'arowana' || id === 'saury' || id === 'goby' ||
               id === 'gizzard_shad' || id === 'octopus' || id === 'clownfish' || id === 'blue_crab' ||
               id === 'puffer' || id === 'stingray' || id === 'sea_turtle' || id === 'coelacanth') {
      // 🐟 새 물고기 20종 (2026-12-28 ?v=20261228d) — 승인 시안의 픽셀 격자 그대로
      pixelGrid(g, FISH_PIX[id][0], FISH_PIX[id][1], '#2b2320');
    } else if (id === 'shell') {
      poly(g, [[0, 1], [-6, -3], [-4, -7], [0, -8], [4, -7], [6, -3]], '#f7dccb');
      for (let i = -2; i <= 2; i++) line(g, 0, 0, i * 3, -7, 'rgba(200,145,120,.7)');
      ellipse(g, 0, 0, 3, 1.4, '#e8b8a0');
      rect(g, -4, -6, 1, 1, 'rgba(255,255,255,.7)');
    } else if (id === 'starfish') {
      poly(g, [[0, -8], [2, -3], [7, -3], [3, 1], [5, 6], [0, 3], [-5, 6], [-3, 1], [-7, -3], [-2, -3]], '#f0895f');
      [[0, -4], [2, -1], [-2, -1], [1, 2]].forEach(function (p) { rect(g, p[0], p[1], 1, 1, '#fbe0c4'); });
    } else if (id === 'coral') {
      rect(g, -1, 0, 2, 7, '#e58aa2');
      line(g, 0, 1, -5, -4, '#e58aa2');
      line(g, 0, 1, 1, -7, '#f0a3b8');
      line(g, 0, 0, 5, -4, '#e58aa2');
      [[-5, -5], [1, -8], [5, -5]].forEach(function (p) { rect(g, p[0], p[1], 2, 2, '#f7bfcd'); });
    } else if (id === 'conch') {
      ellipse(g, 0, -1, 6, 4.6, '#f2c8a8');
      ellipse(g, -1, -2, 4, 3, '#fbe2cc');
      ellipse(g, -2, -3, 2, 1.6, '#f7d0b2');
      poly(g, [[4, 2], [9, 3], [5, 5]], '#e8b490');
      rect(g, -4, -4, 1, 1, 'rgba(255,255,255,.75)');
    } else if (id === 'urchin') {
      ellipse(g, 0, 0, 4.4, 3.6, '#5a4a6a');
      ellipse(g, -0.5, -0.5, 2.8, 2.2, '#6d5a80');
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        line(g, Math.round(Math.cos(a) * 3.6), Math.round(Math.sin(a) * 3), Math.round(Math.cos(a) * 7), Math.round(Math.sin(a) * 6), '#453755');
      }
    } else if (id === 'pearl') {
      poly(g, [[-7, 1], [-5, -4], [0, -6], [5, -4], [7, 1], [0, 3]], '#e7d3e0');
      poly(g, [[-6, 0], [-3, -3], [0, -4], [3, -3], [6, 0], [0, 2]], '#f6e8f0');
      ellipse(g, 0, -1, 2.8, 2.4, '#fdfbff');
      rect(g, -1, -2, 1, 1, '#ffffff');
    } else if (id === 'beef') {
      // 소고기 — 두툼한 붉은 살코기와 흰 마블링
      ellipse(g, 0, -1, 6, 4.2, '#b8433d');
      ellipse(g, -0.5, -1.6, 5, 3.4, '#d9645a');
      rect(g, -4, -3, 3, 1, '#f7e2d6');
      rect(g, -2, 0, 4, 1, '#f7e2d6');
      rect(g, 2, 2, 3, 1, '#f0cfc2');
      rect(g, -5, 1, 2, 1, 'rgba(120,40,35,.45)');
      rect(g, 3, -4, 1, 1, 'rgba(255,255,255,.45)');
    } else if (id === 'milk') {
      // 우유 — 흰 병에 파란 뚜껑과 라벨
      rect(g, -3, -5, 6, 10, '#fbfdff');
      rect(g, -3, -5, 1, 10, '#e4eef6');
      rect(g, -2, 4, 4, 1, '#e4eef6');
      rect(g, -2, -7, 4, 2, '#8fbfe0');
      rect(g, -2, -8, 4, 1, '#a8cee8');
      rect(g, -3, -1, 6, 3, '#9cc4e0');
      rect(g, -2, 0, 3, 1, '#fbfdff');
      rect(g, 1, -4, 1, 1, 'rgba(255,255,255,.8)');
    } else if (id === 'chicken_meat') {
      // 닭고기 — 닭다리 한 조각
      ellipse(g, -1, -1, 4.6, 4.2, '#efad86');
      ellipse(g, -1.4, -1.6, 3.4, 3, '#ffd2b0');
      line(g, 3, 2, 6, 5, '#f4ecda');
      rect(g, 5, 5, 3, 3, '#fdf8ec');
      rect(g, 6, 6, 1, 1, '#d9cdb6');
      rect(g, -3, -2, 1, 1, 'rgba(200,110,70,.5)');
    } else if (id === 'egg') {
      // 계란 — 매끈한 흰 알
      ellipse(g, 0, -1, 4.4, 5.6, '#fdf6e6');
      ellipse(g, -1.4, -3, 2, 2.8, '#fffdf7');
      rect(g, 3, 1, 1, 3, 'rgba(210,195,170,.55)');
      rect(g, -4, 2, 1, 2, 'rgba(210,195,170,.4)');
    } else if (id === 'steak_beef') {
      // 소고기 스테이크 — 그을린 겉면과 굽기 자국
      ellipse(g, 0, 0, 6.2, 4, '#8a4b30');
      ellipse(g, 0, -0.6, 5.4, 3.2, '#a85c38');
      rect(g, -4, -2, 2, 1, '#5f3220');
      rect(g, -1, -1, 2, 1, '#5f3220');
      rect(g, 2, 0, 2, 1, '#5f3220');
      rect(g, -3, -3, 3, 1, '#d99a6a');
      rect(g, 3, -2, 1, 1, 'rgba(255,220,180,.45)');
    } else if (id === 'steak_chicken') {
      // 닭고기 스테이크 — 노릇하게 구운 살코기
      ellipse(g, 0, 0, 6, 3.8, '#cf9448');
      ellipse(g, 0, -0.6, 5.2, 3, '#eab96a');
      rect(g, -3, -2, 2, 1, '#b47a34');
      rect(g, 0, -1, 2, 1, '#b47a34');
      rect(g, 2, 1, 2, 1, '#b47a34');
      rect(g, -4, 2, 2, 1, '#f6dfb0');
    } else if (id === 'warm_milk') {
      // 따뜻한 우유 — 김 오르는 머그
      rect(g, -4, -4, 8, 9, '#fdfaf3');
      rect(g, -4, -4, 8, 1, '#e6dfd2');
      rect(g, 4, -2, 2, 5, '#fdfaf3');
      rect(g, 5, -1, 1, 3, '#e6dfd2');
      rect(g, -4, 1, 8, 2, '#9cc4e0');
      rect(g, -4, 5, 8, 1, '#e6dfd2');
      rect(g, -2, -8, 1, 2, 'rgba(255,255,255,.85)');
      rect(g, 1, -9, 1, 3, 'rgba(255,255,255,.7)');
    } else if (id === 'fried_egg') {
      // 계란프라이 — 노른자가 통통한 프라이
      ellipse(g, 0, 0, 6.4, 4.4, '#fdfaf0');
      ellipse(g, 0.5, 1, 5.2, 3, '#f2ecdc');
      ellipse(g, -1, -1, 2.6, 2.2, '#f2b93a');
      ellipse(g, -1.6, -1.6, 1.2, 1, '#ffe08a');
      rect(g, 4, -2, 2, 1, '#eadfcc');
      rect(g, -5, 1, 2, 1, '#eadfcc');
    } else if (id === 'marshmallow_raw') {
      // 생 마시멜로 — 폭신한 흰 원통
      ellipse(g, 0, 4, 5, 1.8, '#ded2bf');
      rect(g, -5, -5, 10, 9, '#fbf6ee');
      ellipse(g, 0, -5, 5, 2.2, '#fffdf8');
      ellipse(g, 0, 4, 5, 2, '#ded2bf');
      rect(g, -5, -1, 10, 1, '#f0d7d0');
      rect(g, -3, -3, 2, 1, '#ffffff');
    } else if (id === 'marshmallow') {
      // 구운 마시멜로 — 노릇한 자국이 든 마시멜로
      rect(g, -5, -5, 10, 9, '#f6e2bd');
      ellipse(g, 0, -5, 5, 2.2, '#fdf1d8');
      ellipse(g, 0, 4, 5, 2, '#d9b483');
      ellipse(g, -1, -2, 3.2, 2.4, '#c98d4e');
      ellipse(g, 2, 1, 2.4, 1.8, '#b9763a');
      rect(g, -3, -4, 2, 1, '#fff3d6');
      rect(g, 0, -2, 1, 1, '#8a5628');
    } else if (id === 'sweetpotato_raw') {
      // 생 고구마 — 자줏빛 껍질의 타원
      ellipse(g, 0, 0, 6.4, 4.2, '#9c5a6a');
      ellipse(g, -0.6, -0.6, 5.2, 3.2, '#b56a7c');
      rect(g, -3, -2, 3, 1, '#d295a4');
      rect(g, 3, 2, 1, 1, '#7c4252');
      rect(g, -6, 0, 1, 2, '#7c4252');
      rect(g, 5, -2, 1, 1, '#7c4252');
    } else if (id === 'sweetpotato') {
      // 군고구마 — 갈라진 껍질 사이 노란 속과 김이 오르는 모습
      ellipse(g, 0, 0, 6.4, 4.2, '#6e4a4a');
      ellipse(g, -0.6, -0.4, 5.2, 3.2, '#8a5a55');
      rect(g, -3, -2, 5, 1, '#f2c14e');
      rect(g, -2, -1, 4, 2, '#ffd873');
      rect(g, 0, -2, 2, 4, '#f7c65a');
      rect(g, -5, 1, 2, 1, '#4f3333');
      rect(g, 3, -1, 2, 1, '#4f3333');
      rect(g, -1, -8, 1, 2, 'rgba(255,255,255,.8)');
      rect(g, 2, -9, 1, 3, 'rgba(255,255,255,.65)');
    } else if (id === 'grilled_mackerel') {
      // 🐟 구운 고등어 — 노릇하게 구운 길쭉한 몸에 숯불 줄무늬
      poly(g, [[-5, 0], [-8, -4], [-8, 4]], '#9a5f28');
      ellipse(g, 0.5, 0, 5.6, 3.4, '#c98a4a');
      ellipse(g, 0.5, -0.8, 5, 2.4, '#e0a75f');
      ellipse(g, 0.5, 1.2, 4.2, 1.6, '#f0c47c');
      [[-3, -3], [-1, -3], [1, -2], [3, -1]].forEach(function (p) { line(g, p[0], p[1], p[0] + 2, p[1] + 5, 'rgba(92,50,24,.7)'); });
      rect(g, -3, -1, 1, 1, '#241f1b');
      rect(g, 3, -2, 2, 1, '#f8dc9a');
      rect(g, -5, 2, 1, 1, '#8a5528');
    } else if (id === 'grilled_squid') {
      // 🦑 통오징어 구이 — 노릇한 몸통과 그을린 다리
      poly(g, [[-7, -4], [1, -5], [4, 0], [1, 5], [-7, 4]], '#b06c3c');
      poly(g, [[-6, -3], [0.5, -3.6], [3, 0], [0.5, 3.6], [-6, 3]], '#d69a58');
      rect(g, -5, -2, 3, 1, '#f0c47c');
      rect(g, 1, -3, 4, 1, '#8a4f24');
      rect(g, 1, 0, 5, 1, '#8a4f24');
      rect(g, 1, 3, 4, 1, '#8a4f24');
      rect(g, -6, -3, 3, 1, '#6b3a1c');
      rect(g, -6, 0, 4, 1, '#6b3a1c');
      rect(g, -6, 3, 3, 1, '#6b3a1c');
      rect(g, 0, -2, 1, 1, '#241f1b');
      rect(g, -1, 1, 2, 1, '#f8dc9a');
    } else if (id === 'grilled_trout') {
      // 🐟 송어 소금구이 — 노릇하게 구운 몸에 소금 알갱이와 옆줄
      poly(g, [[-5, 0], [-8, -4], [-8, 4]], '#9a5f28');
      ellipse(g, 0.5, 0, 5.4, 3.2, '#d29a58');
      ellipse(g, 0.5, -0.8, 4.8, 2.2, '#eab96c');
      ellipse(g, 0.5, 1.1, 4, 1.5, '#f7dca2');
      rect(g, -4, 0, 9, 1, '#b96a48');
      [[-3, -3], [0, -4], [3, -2], [-1, 1], [2, 2], [4, 0], [-5, 1], [1, -1]].forEach(function (p) { rect(g, p[0], p[1], 1, 1, '#fffdf4'); });
      rect(g, -3, -1, 1, 1, '#241f1b');
      rect(g, -1, -3, 3, 1, '#f8dc9a');
    } else if (id === 'grilled_bream') {
      // 🐠 도미 통구이 — 둥글납작한 노릇한 몸과 위아래 지느러미
      poly(g, [[-5, 0], [-8, -4], [-8, 4]], '#9a5f28');
      poly(g, [[-3, -4], [0, -7], [3, -4]], '#a86a30');
      poly(g, [[-3, 4], [0, 6], [3, 4]], '#a86a30');
      ellipse(g, 0.5, 0, 5.4, 4.4, '#c9854c');
      ellipse(g, 0.5, -0.8, 4.6, 3.4, '#e5ae66');
      ellipse(g, 0.5, 1.2, 3.8, 2, '#f3cf90');
      rect(g, -3, -2, 1, 1, '#241f1b');
      rect(g, 2, 1, 1, 1, '#8a5528');
      rect(g, -1, 2, 1, 1, '#8a5528');
      rect(g, 3, -2, 1, 1, '#8a5528');
      rect(g, -2, -3, 2, 1, '#fff2cc');
      rect(g, -1, 3, 3, 1, '#b06a34');
    } else if (id === 'grilled_sweetfish') {
      // 🐟 은어 숯불구이 — 가늘고 긴 몸에 검은 숯불 자국과 꼬챙이 끝
      line(g, -8, 0, 8, 0, '#c9a469');
      poly(g, [[-5, 0], [-8, -3], [-8, 3]], '#7a4a24');
      ellipse(g, 0.5, 0, 6.2, 2.6, '#c79a4f');
      ellipse(g, 0.5, -0.6, 5.6, 1.8, '#e2b96e');
      ellipse(g, 0.5, 0.9, 4.8, 1.2, '#f2d69a');
      [[-4, -2], [-1, -2], [2, -1], [-2, 1], [2, 1], [4, 0]].forEach(function (p) { rect(g, p[0], p[1], 2, 1, '#4a2a14'); });
      rect(g, -3, -1, 1, 1, '#241f1b');
      rect(g, 6, -1, 2, 1, '#b98a52');
    } else if (id === 'grilled_saury') {
      // 🐟 꽁치 소금구이 — 가늘고 긴 노릇한 몸에 소금 알갱이와 꼬챙이
      line(g, -9, 0, 9, 0, '#c9a469');
      poly(g, [[-5, 0], [-8, -3], [-8, 3]], '#8a5c2c');
      ellipse(g, 0.5, 0, 6.6, 2.4, '#c99555');
      ellipse(g, 0.5, -0.6, 5.8, 1.6, '#e4bd7c');
      ellipse(g, 0.5, 0.9, 4.8, 1.1, '#f4ddb0');
      [[-4, -2], [0, -3], [3, -1], [-2, 1], [2, 2], [5, 0]].forEach(function (p) { rect(g, p[0], p[1], 1, 1, '#fffdf4'); });
      rect(g, -3, -1, 1, 1, '#241f1b');
      rect(g, 7, -1, 2, 1, '#b98a52');
    } else if (id === 'grilled_gizzard_shad') {
      // 🐟 전어 숯불구이 — 납작하고 도톰한 노릇한 몸에 숯불 줄무늬
      poly(g, [[-5, 0], [-8, -4], [-8, 4]], '#8a5a2c');
      ellipse(g, 0.5, 0, 5.8, 3.8, '#c99a5e');
      ellipse(g, 0.5, -0.8, 5, 2.7, '#e4bd80');
      ellipse(g, 0.5, 1.3, 4.2, 1.8, '#f4dba8');
      [[-3, -3], [-1, -3], [2, -2], [0, 0], [3, 0], [-2, 2]].forEach(function (p) { rect(g, p[0], p[1], 2, 1, '#5a3618'); });
      rect(g, -3, -1, 1, 1, '#241f1b');
      rect(g, -2, -4, 4, 1, '#f8e4b8');
      rect(g, 4, 1, 1, 1, '#8a5a2c');
    } else if (id === 'grilled_octopus') {
      // 🐙 통문어 숯불구이 — 동그란 노릇한 머리와 말린 다리 네 갈래
      line(g, -9, 2, 9, -2, '#c9a469');
      ellipse(g, -1, -1, 5, 4.2, '#b8683c');
      ellipse(g, -1.4, -1.8, 3.8, 3, '#e0a46c');
      ellipse(g, -2, -2.4, 2, 1.4, '#f0c088');
      rect(g, -4, -2, 1, 1, '#241f1b');
      poly(g, [[2, 1], [6, 3], [8, 1], [6, 0], [7, 4], [4, 4]], '#a4522c');
      rect(g, 3, 2, 2, 1, '#7a3618');
      rect(g, 5, 3, 2, 1, '#7a3618');
      rect(g, -3, 1, 2, 1, '#7a3618');
      rect(g, 0, 2, 2, 1, '#7a3618');
      rect(g, 6, 3, 1, 1, '#f4c888');
    } else if (id === 'grilled_blue_crab') {
      // 🦀 꽃게 숯불구이 — 붉게 익은 둥근 등딱지와 양쪽 집게발
      ellipse(g, 0, 0, 4.8, 3.6, '#d06a3e');
      ellipse(g, 0, -0.6, 3.8, 2.6, '#ea9862');
      rect(g, -3, -2, 2, 1, '#f8c494');
      rect(g, -1, -1, 1, 1, '#241f1b');
      rect(g, 1, -1, 1, 1, '#241f1b');
      poly(g, [[-4, -2], [-8, -5], [-6, -2], [-8, 1]], '#b84a24');
      poly(g, [[4, -2], [8, -5], [6, -2], [8, 1]], '#b84a24');
      rect(g, -7, -5, 2, 1, '#ea9862');
      rect(g, 5, -5, 2, 1, '#ea9862');
      rect(g, -3, 3, 1, 2, '#a8421e');
      rect(g, 2, 3, 1, 2, '#a8421e');
      rect(g, -1, 3, 2, 1, '#a8421e');
    } else if (id === 'grilled_eel') {
      // 🐍 민물장어 숯불구이 — 길게 구불거리는 노릇한 몸에 반짝이는 양념 윤기
      line(g, -9, 0, 9, 0, '#c9a469');
      ellipse(g, -3, 1, 3.4, 2.6, '#9a6434');
      ellipse(g, 1, -1, 3.6, 2.6, '#b47a42');
      ellipse(g, 4, 1, 3, 2.2, '#9a6434');
      ellipse(g, -3, 0.4, 2.4, 1.6, '#d6a26a');
      ellipse(g, 1, -1.6, 2.6, 1.6, '#eac088');
      ellipse(g, 4, 0.4, 2, 1.3, '#d6a26a');
      rect(g, -5, 1, 2, 1, '#5a3618');
      rect(g, 0, 0, 2, 1, '#5a3618');
      rect(g, 4, 2, 2, 1, '#5a3618');
      rect(g, -4, 0, 1, 1, '#241f1b');
      rect(g, 5, -2, 1, 1, '#fff0c8');
    } else if (id === 'grilled_mandarin') {
      // 🐟 쏘가리 구이 — 도톰한 노릇한 몸에 세로무늬와 큰 입
      poly(g, [[-5, 0], [-8, -4], [-8, 4]], '#8a5a2c');
      ellipse(g, 0.5, 0, 5.6, 3.8, '#c58c4a');
      ellipse(g, 0.5, -0.8, 4.8, 2.8, '#e4b474');
      ellipse(g, 0.5, 1.3, 4, 1.8, '#f4d6a0');
      [[-2, -3], [-2, -1], [-2, 1], [2, -3], [2, -1], [2, 1]].forEach(function (p) { rect(g, p[0], p[1], 1, 2, '#7a4a24'); });
      rect(g, -3, -1, 1, 1, '#241f1b');
      rect(g, -5, 1, 2, 1, '#5a3618');
      poly(g, [[-1, -4], [1, -6], [3, -4]], '#a86a30');
      rect(g, 3, 2, 2, 1, '#8a5a2c');
    } else if (id === 'grilled_salmon') {
      // 🍣 연어 숯불 스테이크 — 분홍빛 살에 흰 지방줄과 검은 그릴 자국
      poly(g, [[-7, -1], [-4, -5], [4, -5], [7, -1], [5, 4], [-5, 4]], '#d97a62');
      poly(g, [[-5, 0], [-3, -3], [3, -3], [5, 0], [4, 3], [-4, 3]], '#f09a80');
      [[-4, -2], [0, -3], [4, -2], [-3, 2], [1, 1], [4, 2]].forEach(function (p) { line(g, p[0], p[1], p[0] + 2, p[1] - 2, '#fde4d8'); });
      [[-4, -3], [-1, -3], [2, -3]].forEach(function (p) { rect(g, p[0], p[1], 2, 1, '#4a2a14'); });
      [[-4, 1], [-1, 1], [2, 1]].forEach(function (p) { rect(g, p[0], p[1], 2, 1, '#5a3218'); });
      rect(g, -7, -3, 2, 1, '#b85840');
      rect(g, 5, 2, 1, 1, '#b85840');
    } else if (id === 'herb_tea') {
      // 🍵 향긋한 허브티 — 노란빛 찻잔과 받침, 잎사귀, 김이 오르는 모습
      ellipse(g, 0, 5, 6.4, 1.8, '#e8dcc4');
      poly(g, [[-4, -2], [4, -2], [3, 4], [-3, 4]], '#fdf5e2');
      rect(g, -4, -2, 8, 1, '#e2cf9f');
      rect(g, -3, -1, 6, 1, '#e8b84a');
      rect(g, -3, -1, 2, 1, '#f2cf6a');
      rect(g, 4, 0, 2, 2, '#fdf5e2');
      rect(g, 5, 0, 1, 2, '#e2cf9f');
      // 찻잎
      ellipse(g, -5, 3, 2.2, 1.2, '#6fa85a');
      ellipse(g, -5.6, 2.6, 1.2, 0.7, '#8ec47a');
      // 김
      rect(g, -1, -6, 1, 2, 'rgba(255,255,255,.85)');
      rect(g, 1, -8, 1, 3, 'rgba(255,255,255,.7)');
      rect(g, 0, -4, 1, 1, 'rgba(255,255,255,.6)');
    } else if (id === 'veggie_salad') {
      // 🥗 당근 양배추 샐러드 — 하얀 그릇에 주황 당근·연두 양배추·허브
      ellipse(g, 0, 4, 6.4, 2, '#e6dfd0');
      poly(g, [[-6, -1], [6, -1], [5, 4], [-5, 4]], '#fbf8ef');
      ellipse(g, 0, -1, 5.6, 2.2, '#d9e8c2');
      // 당근 조각
      rect(g, -4, -2, 3, 1, '#f28a3c');
      rect(g, -1, -3, 2, 2, '#f7a052');
      rect(g, 2, -2, 2, 2, '#f28a3c');
      // 양배추
      rect(g, -2, 0, 3, 2, '#bfe08a');
      rect(g, 1, 1, 3, 1, '#a6d070');
      rect(g, -5, 0, 2, 1, '#cfe9a4');
      // 허브 잎
      rect(g, 0, -4, 1, 2, '#4f9a4a');
      rect(g, 3, -3, 1, 1, '#4f9a4a');
      rect(g, -3, -3, 1, 1, '#6ab05a');
      ellipse(g, 0, 4, 6.4, 1.2, 'rgba(160,150,130,.35)');
    } else if (id === 'mushroom_stirfry') {
      // 🍄 버섯 허브 볶음 — 검은 팬에 노릇한 버섯과 초록 허브
      ellipse(g, 0, 1, 6.6, 4.2, '#4c4640');
      ellipse(g, 0, 0.4, 5.6, 3.4, '#6b6258');
      poly(g, [[5, 0], [9, -2], [9, 1]], '#3d3833');
      // 버섯 조각들
      ellipse(g, -2.6, -0.6, 2.4, 1.6, '#d9a05e');
      ellipse(g, -2.6, -1, 1.8, 1, '#b97a3c');
      ellipse(g, 1.8, -1.2, 2.2, 1.4, '#e2ad6e');
      ellipse(g, 1.8, -1.6, 1.6, 0.9, '#bf8040');
      ellipse(g, 0.2, 1.4, 2.4, 1.4, '#d39452');
      ellipse(g, 0.2, 1, 1.7, 0.9, '#a86a34');
      // 허브
      rect(g, -4, 1, 2, 1, '#5aa84c');
      rect(g, 3, 0, 2, 1, '#5aa84c');
      rect(g, 0, -2, 1, 1, '#74bc5e');
      // 김이 오르는 결
      rect(g, -1, -6, 1, 2, 'rgba(255,255,255,.7)');
      rect(g, 2, -7, 1, 2, 'rgba(255,255,255,.55)');
    } else if (id === 'sunshine_ade') {
      // 🍹 햇살 과일 에이드 — 노란빛 탄산과 빨대, 귤 조각
      poly(g, [[-4, -3], [4, -3], [3, 6], [-3, 6]], '#fde9a8');
      poly(g, [[-3.4, -1], [3.4, -1], [2.6, 5.4], [-2.6, 5.4]], '#ffbe3c');
      rect(g, -2, 0, 1, 1, 'rgba(255,255,255,.85)');
      rect(g, 1, 2, 1, 1, 'rgba(255,255,255,.7)');
      rect(g, -1, 3, 1, 1, 'rgba(255,255,255,.65)');
      rect(g, -4, -4, 8, 1, '#fff3c8');
      // 빨대
      line(g, 2, -3, 4, -8, '#e4574c');
      // 귤 조각
      ellipse(g, 4, -2, 2.2, 2.2, '#f7a23c');
      ellipse(g, 4, -2, 1.4, 1.4, '#ffd86a');
      rect(g, 3, -2, 1, 1, '#f7a23c');
      // 반짝
      rect(g, -5, -6, 1, 1, '#fff6c0');
      rect(g, 5, 1, 1, 1, '#fff6c0');
    } else if (id === 'cherry_pear_pie') {
      // 🥧 체리 배 파이 — 노릇한 격자 반죽과 빨간 체리·연한 배 조각
      ellipse(g, 0, 5, 6.6, 1.8, '#d9c5a0');
      poly(g, [[-6, 2], [6, 2], [4, 5], [-4, 5]], '#e0a34e');
      ellipse(g, 0, 1, 6.2, 3.6, '#e8b25c');
      ellipse(g, 0, 0.4, 5.4, 2.8, '#d98a3c');
      ellipse(g, 0, -0.4, 4.8, 2.2, '#f2c56e');
      // 격자 반죽
      line(g, -4, -1, -1, 2, '#fbe2a8');
      line(g, 0, -2, 3, 1, '#fbe2a8');
      line(g, -1, 2, 3, -2, '#fbe2a8');
      // 체리와 배
      ellipse(g, -2.2, 0.4, 1.3, 1.3, '#ce3b45');
      ellipse(g, 2.4, 0.8, 1.2, 1.1, '#ce3b45');
      ellipse(g, 0.8, -0.6, 1.4, 1.1, '#f2e6a8');
      rect(g, -3, 0, 1, 1, 'rgba(255,220,220,.8)');
      // 김
      rect(g, 0, -6, 1, 2, 'rgba(255,255,255,.75)');
      rect(g, 2, -5, 1, 1, 'rgba(255,255,255,.55)');
    } else if (id === 'glow_mushroom_hotpot') {
      // ✨ 빛나는 버섯 전골 — 검은 냄비에 푸른빛 발광 버섯과 야채, 감도는 빛
      ellipse(g, 0, 5, 6.6, 1.8, '#3b3a4a');
      poly(g, [[-6, -1], [6, -1], [5, 4.4], [-5, 4.4]], '#4a4a5e');
      ellipse(g, 0, -1, 6.2, 2.2, '#5f6078');
      ellipse(g, 0, -0.8, 5.4, 1.8, '#8a7a5e');
      // 발광 버섯 (푸른 은은한 빛)
      ellipse(g, -2.4, -0.6, 1.8, 1.5, '#7fe6f2');
      rect(g, -2.8, -0.4, 1, 2, '#d8f8ff');
      ellipse(g, 1.8, -1, 2.0, 1.6, '#66d6ea');
      rect(g, 1.4, -0.8, 1, 2, '#c8f4ff');
      rect(g, 0, -2.4, 1, 1, 'rgba(190,246,255,.95)');
      rect(g, -4, -2, 1, 1, 'rgba(160,236,250,.85)');
      rect(g, 3, -2.6, 1, 1, 'rgba(160,236,250,.85)');
      // 양배추·허브
      rect(g, 3.4, 1.2, 2, 1.4, '#a6d070');
      rect(g, -4.4, 1.4, 2, 1, '#6ab05a');
      // 냄비 손잡이
      rect(g, -8, 0, 2, 1, '#3a3a4c');
      rect(g, 6, 0, 2, 1, '#3a3a4c');
      // 김이 오르는 빛
      rect(g, 0, -7, 1, 3, 'rgba(190,246,255,.7)');
      rect(g, 2, -6, 1, 2, 'rgba(255,255,255,.5)');
    } else if (id === 'stalagmite') {
      // 🪨 석순 — 뾰족한 돌기둥
      poly(g, [[-6, 6], [-2, -3], [0, -8], [2, -3], [6, 6]], '#6a6880');
      poly(g, [[-6, 6], [-2, -3], [0, -8], [-1, -2], [-3, 6]], '#8a88a6');
      rect(g, -1, -6, 1, 8, 'rgba(210,226,246,.55)');
      rect(g, 1, 0, 1, 5, 'rgba(40,40,58,.5)');
      rect(g, -4, 4, 2, 1, 'rgba(150,225,245,.8)');
      rect(g, -6, 6, 12, 1, '#3a384c');
    } else if (id === 'whale_amber') {
      // 🐋 용연향 — 고래가 남긴 은빛·호박빛 향 덩어리 (특별 이벤트 아이템)
      ellipse(g, 0, 2, 6, 1.6, 'rgba(30,54,78,.22)');
      ellipse(g, 0, 0.4, 6.2, 4.8, '#2a4258');
      ellipse(g, 0, 0, 5.4, 4.0, '#8fb4cc');
      ellipse(g, -1.2, -0.8, 3.6, 2.6, '#d3e8f2');
      ellipse(g, 1.4, 1.0, 2.6, 1.9, '#f0c46a');
      ellipse(g, 1.0, 0.8, 1.5, 1.0, '#fff0b8');
      rect(g, -1.6, -0.4, 1, 1, '#fffaf0');
      rect(g, 3, -3, 1, 1, '#fff8dc');
      rect(g, -4, -3, 1, 1, '#f0c46a');
      rect(g, 4, 2, 1, 1, 'rgba(255,255,255,.85)');
      rect(g, -3, 2, 1, 1, 'rgba(240,196,106,.9)');
      rect(g, 0, -5, 1, 2, 'rgba(255,240,184,.75)');
    } else if (id === 'bug_net') {
      // 🦋 잠자리채 — 나무 자루와 약대그물 (둥근 테두리 + 망)
      line(g, -6, 7, 3, -3, '#c9a469'); line(g, -5, 6, 4, -4, '#a8825a');
      rect(g, -7, 5, 3, 3, '#8a5f3f'); rect(g, -7, 5, 3, 1, '#a3744d');
      ellipse(g, 4.4, -5.4, 4.8, 4.6, '#7a5c40');
      ellipse(g, 4.4, -5.4, 3.8, 3.6, 'rgba(240,250,255,.85)');
      poly(g, [[1.6, -2.4], [7, -2.2], [6.4, 1.4], [2.4, 1.2]], 'rgba(220,238,248,.9)');
      rect(g, 2, -2, 1, 3, '#b9cbd8'); rect(g, 4, -2, 1, 3, '#b9cbd8'); rect(g, 6, -2, 1, 3, '#b9cbd8');
      rect(g, 2, -1, 5, 1, '#b9cbd8');
      rect(g, 0.4, -9.4, 1, 1, '#fff6d8'); rect(g, 8.4, -4, 1, 1, '#fff6d8');
    } else if (id === 'pickaxe') {
      // ⛏️ 곡괭이 — 나무 자루와 쇠 곡괭이 머리 (2026-12-29)
      line(g, -5, 7, 4, -3, '#c9a469'); line(g, -4, 6, 5, -4, '#a8825a');
      rect(g, -7, 5, 3, 3, '#8a5f3f'); rect(g, -7, 5, 3, 1, '#a3744d');
      // 쇠 머리 — 양쪽으로 뾰족하게 휘는 곡괭이
      poly(g, [[-1, -6], [3, -8], [7, -6], [5, -4], [1, -4]], '#8e96a2');
      poly(g, [[-1, -6], [3, -8], [7, -6], [5, -5.2], [1, -5.2]], '#c8d0da');
      poly(g, [[3, -8], [4, -11], [6, -9]], '#b6bec9');
      rect(g, 2, -7, 2, 2, '#5f6670');
      rect(g, -1, -8, 1, 1, '#e8eef6');
    } else if (id === 'brush') {
      // 🪶 발굴 브러시 — 따뜻한 나무 손잡이 + 금속 밴드 + 크림색 솔모 (2026-12-30 ?v=20261230o: 까만 외곽선 제거 — hoe·rod·pickaxe처럼 재질별 부드러운 그림자 톤으로 마감)
      pixelGrid(g, [
        '.........ddd..',
        '........dCWcd.',
        '.......dCCWCCd',
        '......dCCWCCCd',
        '.....dCCCCCCdd',
        '....dCCCCdcd..',
        '....mMMMd.....',
        '...mMMm.......',
        '..bBBb........',
        '.bBBb.........',
        'bBBb..........',
        'hHhb..........',
        'hH............'
      ], { W: '#fffaf0', C: '#f7ecd2', c: '#e3d2ae', d: '#d8c49c', B: '#c9a469', b: '#a8825a', H: '#8a5f3f', h: '#a3744d', m: '#8fa0b0', M: '#c8d2dc' }, 'rgba(0,0,0,0)');
    } else if (id === 'tteokguk') {
      // 🍜 떡국 — 2027 새해 1월 1일·2일 접속 선물 (?v=20261230b): 사골 국물·하얀 떡·김가루·지단 고명이 올라간 도트 그릇
      pixelGrid(g, [
        '......s..s....',
        '.....s....s...',
        '..OOOOOOOOOO..',
        '.OBBWBBGYWBWO.',
        '.OWBBgWBBBGWO.',
        '.pPPPPPPPPPPp.',
        '..pPRRRRRRRp..',
        '..pPPPPPPPPp..',
        '...pPPPPPPp...',
        '....pPPPPp....',
        '.....pppp.....'
      ], { B: '#f6d98f', W: '#fffdf4', Y: '#f7c948', G: '#3f6b3a', g: '#6fae5b', P: '#fbf6ea', p: '#d6c7ab', R: '#d9534f', O: '#c58b3e', s: '#f2f6ef' }, '#2b2320');
    } else if (id.indexOf('fw_') === 0) {
      // 🎆 2027-01-02(?v=20270102a) 폭죽 5종 아이콘 — 별똥별·쌍둥이 국화·핑크 하트·금빛 버들폭포·그랜드 피날레
      drawFireworkIcon(g, id);
    } else if (id.indexOf('gem_') === 0) {
      // 🔨 2026-12-31(?v=20261231b) 보석 세공 장식 12종 아이콘 — 재질별 부드러운 동색 외곽선
      drawGemIcon(g, id);
    } else if (id.indexOf('sf_') === 0) {
      // 🐚 일반 지층화석 20종 아이콘 — 층별 부드러운 동색 외곽선 (2026-12-30 ?v=20261230p)
      drawStrataIcon(g, id);
    } else if (id.indexOf('fossil_') === 0) {
      // 🦴 공룡 화석 200조각 아이콘 — 부위 모양 + 공룡 고유 색 (2026-12-30 ?v=20261230k)
      drawFossilIcon(g, id);
    } else if (ORE_PIX[id]) {
      // ⛏️ 광물 20종 가방·도감·전시대 아이콘 — 승인 시안의 픽셀 격자 그대로
      pixelGrid(g, ORE_PIX[id][0], ORE_PIX[id][1], '#221c24');
    } else if (id.indexOf('bug_') === 0) {
      // 🦋 곤충 15종 가방·도감 아이콘 — 도트 스프라이트를 살짝 줄여 그립니다
      g.save();
      g.scale(0.84, 0.84);
      drawBugSprite(g, id, 1);
      g.restore();
    }
  }

  /* ---------------- 🐾 반려동물 (고양이·강아지·토끼·햄스터) ---------------- */
  // 동물마다 털색 세트(fur·furL·furD·belly·ear·eye)를 두고, 같은 몸 구조에
  // 귀·꼬리·얼굴만 바꿔 그립니다. 발밑 원점 기준 30×28 도트.
  const PET_PAL = {
    cat: {
      cheese: { fur: '#f2a63c', furL: '#ffc86c', furD: '#cf7520', belly: '#ffe9c2', ear: '#f4a3ab', eye: '#3a2f28' },
      black: { fur: '#4a4550', furL: '#625c6a', furD: '#332f38', belly: '#6f6878', ear: '#a4787e', eye: '#f2d24a' },
      calico: { fur: '#f5e8cf', furL: '#fffaf0', furD: '#e08a3a', belly: '#fffdf7', ear: '#f4a3ab', eye: '#3a2f28', patch: '#4a4550' },
      grey: { fur: '#b6b3ab', furL: '#d0cdc5', furD: '#918e86', belly: '#efeee8', ear: '#e2a6ac', eye: '#3a2f28' }
    },
    dog: {
      hwanggu: { fur: '#d8a24a', furL: '#f0c47a', furD: '#ab7730', belly: '#f7e6c6', ear: '#a86f2c', eye: '#2f2824' },
      baekgu: { fur: '#f3ede0', furL: '#fffdf8', furD: '#d4c9b4', belly: '#fffdf8', ear: '#d9cdb8', eye: '#2f2824' },
      choco: { fur: '#8a5a3c', furL: '#a87854', furD: '#654026', belly: '#d8b894', ear: '#5a3a24', eye: '#2f2824' },
      spot: { fur: '#ece6da', furL: '#fdfaf2', furD: '#8a5a3c', belly: '#fffdf8', ear: '#8a5a3c', eye: '#2f2824', patch: '#8a5a3c' }
    },
    rabbit: {
      white: { fur: '#fbf8f2', furL: '#ffffff', furD: '#ded7c9', belly: '#ffffff', ear: '#f6bcc5', eye: '#3a2f28' },
      brown: { fur: '#b98a62', furL: '#d4a880', furD: '#946841', belly: '#f0e0cc', ear: '#e0a6ae', eye: '#2f2824' },
      grey: { fur: '#c3c1ba', furL: '#dcdad3', furD: '#9e9c94', belly: '#f2f1ec', ear: '#e2a6ac', eye: '#3a2f28' },
      cream: { fur: '#f2e3c6', furL: '#fff6e2', furD: '#d6c19e', belly: '#fffaf0', ear: '#efb2bc', eye: '#3a2f28' }
    },
    hamster: {
      golden: { fur: '#e8b558', furL: '#ffd486', furD: '#bf8a34', belly: '#fff0cc', ear: '#e2a6ac', eye: '#2f2824' },
      white: { fur: '#f7f3ea', furL: '#ffffff', furD: '#d8d0c0', belly: '#ffffff', ear: '#f0bcc4', eye: '#2f2824' },
      pudding: { fur: '#f0d9a0', furL: '#fff0c8', furD: '#c9ae76', belly: '#fffaf0', ear: '#eeb2ba', eye: '#2f2824' },
      panda: { fur: '#f4f0e8', furL: '#ffffff', furD: '#3f3a38', belly: '#ffffff', ear: '#3f3a38', eye: '#2f2824', patch: '#3f3a38' }
    },
    // ☀️ 빛 올빼미 — 설백 수리부엉이 (하얀 솜텰·은빛 날개·진회청 끝깃·반짝 눈) (2026-12-23)
    owl: {
      light: { fur: '#f1f6fc', furL: '#ffffff', furD: '#c3d3e6', belly: '#ffffff', ear: '#dce8f5', eye: '#1b2a3c', patch: '#6c80a0' }
    }
  };

  function petPal(sp, c) {
    const set = PET_PAL[sp] || PET_PAL.cat;
    return set[c] || set[Object.keys(set)[0]];
  }

  // 몸은 네 동물이 같은 실루엣을 쓰고, 귀·꼬리·얼굴만 달라집니다.
  // 칸(Map)에 색을 찍은 뒤 바깥 한 칸만 검게 둘러 한 겹 외곽선을 만듭니다.
  const PET_INK = '#2b2320';

  // 사람 아바타(20×26)보다 작게 — 고양이·강아지는 무릎~허리, 토끼는 그보다 작게, 햄스터는 아주 작게
  const PET_SCALE = { cat: 0.58, dog: 0.62, rabbit: 0.46, hamster: 0.34, owl: 0.52 };

  // 픽셀을 뭉개지 않고 이웃 픽셀을 골라 줄이는 축소 — 도트 그림을 작게 그릴 때 씁니다.
  // 정수 비율(num/den < 1) 픽셀 축소 — 부드럽게 늘리는 대신 원본 점을 그대로 골라
  // 또렷한 도트를 유지합니다. (도인·바위처럼 그린 그림을 작게 다시 쓸 때)
  function shrinkPixelSprite(sp, num, den) {
    const sw = sp.canvas.width, sh = sp.canvas.height;
    const w = Math.max(1, Math.round(sw * num / den)), h = Math.max(1, Math.round(sh * num / den));
    const src = sp.canvas.getContext('2d').getImageData(0, 0, sw, sh).data;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const out = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const sy = Math.min(sh - 1, Math.floor(y * den / num));
      for (let x = 0; x < w; x++) {
        const sx = Math.min(sw - 1, Math.floor(x * den / num));
        const si = (sy * sw + sx) * 4, di = (y * w + x) * 4;
        out.data[di] = src[si]; out.data[di + 1] = src[si + 1];
        out.data[di + 2] = src[si + 2]; out.data[di + 3] = src[si + 3];
      }
    }
    g.putImageData(out, 0, 0);
    return { canvas: c, ax: Math.round(sp.ax * num / den), ay: Math.round(sp.ay * num / den) };
  }

  function shrinkSprite(sp, k) {
    const w = Math.max(1, Math.round(sp.canvas.width * k));
    const h = Math.max(1, Math.round(sp.canvas.height * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(sp.canvas, 0, 0, sp.canvas.width, sp.canvas.height, 0, 0, w, h);
    return { canvas: c, ax: Math.round(sp.ax * k), ay: Math.round(sp.ay * k) };
  }

  function petCollar(sp) {
    return { cat: '#d4544a', dog: '#4f7fb8', rabbit: '#6f9a88', hamster: '#e0a53a', owl: '#6fb7d6' }[sp] || '#d4544a';
  }

  function drawPetGrid(g, cells) {
    const edge = new Map();
    cells.forEach(function (col, k) {
      const q = k.split(':');
      const x = +q[0], y = +q[1];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        const nk = (x + d[0]) + ':' + (y + d[1]);
        if (!cells.has(nk)) edge.set(nk, true);
      });
    });
    g.fillStyle = PET_INK;
    edge.forEach(function (_v, k) {
      const q = k.split(':');
      g.fillRect(+q[0], +q[1], 1, 1);
    });
    cells.forEach(function (col, k) {
      const q = k.split(':');
      g.fillStyle = col;
      g.fillRect(+q[0], +q[1], 1, 1);
    });
  }

  // ☀️ 빛 올빼미(반려동물) — 설백 수리부엉이 🦉 (2026-12-23 리뉴얼: 카리스마 · 날개 퍼덕퍼덕 비행)
  //  · 길게 뻗은 귓깃 · V 눈썹선 아래 에메랄드 테 황금빛 눈 · 진회청 날개 끝깃 · 가슴 V 줄무늬 · 금빛 부리
  //  · 🪽 2프레임 퍼덕임: f 짝수(0) = 날개를 위로 살짝 펼친 프레임 / f 홀수(1) = 날개를 아래로 내린 프레임
  //    (지상에서 호버링하며 따라다니는 모습은 game.js drawPetFor가 그리고, 집 횃대에서 쉬는 모습은 owlRestCells 그대로)
  function owlPetCells(P, f, view) {
    const cells = new Map();
    const put = function (x, y, col) { cells.set(Math.round(x) + ':' + Math.round(y), col); };
    const box = function (x, y, w, h, col) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, col);
    };
    const ell = function (cx, cy, rx, ry, col) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        const dy = (y + 0.5 - cy) / ry;
        const dd = 1 - dy * dy;
        if (dd <= 0) continue;
        const w = Math.round(Math.sqrt(dd) * rx);
        for (let x = Math.round(cx) - w; x <= Math.round(cx) + w; x++) put(x, y, col);
      }
    };
    const poly = function (pts, col) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
        for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
          let inside = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
            if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
          }
          if (inside) put(x, y, col);
        }
      }
    };
    const fur = P.fur, furL = P.furL, furD = P.furD, belly = P.belly;
    const SLATE = '#6c80a0', SLATE2 = '#8ea3c0', INK = '#2e3a52', PALE = '#e6effa';
    const GOLD = '#f6b73c', GOLD_L = '#ffe391', GOLD_D = '#c98830';
    const EM = '#4fe0b0', RIB = '#5b8fc2';
    // 🪽 날개 퍼덕임 2프레임 — 몸통은 가만히 두고 날개만 오르내립니다 (위아래 호버링은 화면이 그립니다)
    const wingUp = (Math.round(Number(f) || 0) % 2) === 0;
    const t = 0;
    const lift = 0;
    // 눈 — 에메랄드빛 테를 두른 황금빛 눈(4x3) + 반짝 글린트
    const eyeAt = function (x0, y0) {
      box(x0, y0, 4, 3, EM);
      box(x0 + 1, y0, 2, 3, GOLD);
      put(x0 + 1, y0 + 1, INK); put(x0 + 1, y0 + 2, INK);
      put(x0 + 2, y0 + 1, '#ffe391'); put(x0 + 2, y0 + 2, GOLD_D);
      put(x0, y0, '#ffffff');
      put(x0 + 3, y0 + 2, '#bff7e4');
    };
    // 길게 뻗은 귓깃 (도톰하게 두 줄, 오른쪽; 왼쪽은 sx=-1) — 끝은 진회청
    const tuft = function (sx, y0) {
      put(4 * sx, y0, furL); put(5 * sx, y0, furL);
      put(5 * sx, y0 - 1, furL); put(6 * sx, y0 - 1, furL);
      put(6 * sx, y0 - 2, furL); put(7 * sx, y0 - 2, SLATE2);
      put(7 * sx, y0 - 3, SLATE2); put(8 * sx, y0 - 3, SLATE);
      put(8 * sx, y0 - 4, SLATE); put(9 * sx, y0 - 4, SLATE);
    };
    if (view === 'side') {
      // 똬리 꽁지 — 진회청 깃
      poly([[-7, -6], [-12, -4.6], [-12, 0], [-7, -1]], SLATE);
      put(-10, -3, furL); put(-9, -2, furL); put(-11, -2, SLATE2);
      // 발톱
      box(-3, -2 - lift, 3, 2 + lift, GOLD); put(-3, -1, GOLD_D); put(-1, -1, GOLD_D);
      box(2, -2 - (1 - lift), 3, 2 + (1 - lift), GOLD); put(2, -1, GOLD_D); put(4, -1, GOLD_D);
      // 몸통 — 곧게 선 자세
      ell(-1, -9 + t * 0.4, 4.6, 6.2, fur);
      ell(1.2, -8 + t * 0.4, 2.4, 3.6, belly);
      put(2, -10 + t, furD); put(3, -8 + t, furD); put(2, -6 + t, furD);
      // 날개 — 퍼덕임 (위로 펼친 프레임 / 아래로 내린 프레임). 견깃 밝고 끝은 진회청
      if (wingUp) {
        ell(-2.8, -13.4, 2.7, 4.8, furD);
        ell(-3.4, -15.2, 1.4, 1.9, furL);
        poly([[-5.2, -19.4], [-6.2, -12.0], [-2.8, -11.4], [-1.2, -15.8]], SLATE);
        put(-4, -17, '#40546f'); put(-3, -18, '#40546f');
      } else {
        ell(-2.8, -7.6, 2.7, 4.6, furD);
        ell(-3.4, -10.2, 1.4, 1.7, furL);
        poly([[-4.8, -8.8], [-5.4, -3.4], [-2.6, -2.8], [-1.4, -6.6]], SLATE);
        put(-4, -5, '#40546f'); put(-3, -3.6, '#40546f');
      }
      // 머리 — 각진 얼굴
      ell(3.8, -17.2 + t, 5.0, 4.6, fur);
      ell(6.0, -16.8 + t, 2.2, 2.2, PALE);
      // 귓깃 두 갈래 (뒤로 날렵하게)
      tuft(1, -20 + t);
      put(2, -21 + t, furD); put(1, -22 + t, furD); put(0, -23 + t, SLATE); put(0, -24 + t, SLATE);
      // V 눈썹선
      put(8, -20 + t, INK); put(7, -20 + t, INK); put(6, -20 + t, INK); put(5, -19 + t, INK);
      eyeAt(4, -19 + t);
      // 금빛 갈고리 부리
      put(9, -17 + t, GOLD); put(10, -16 + t, GOLD_L); put(9, -16 + t, GOLD_D); put(10, -15 + t, GOLD_D);
      // 이마 수호석
      put(3, -20 + t, EM);
      // 목걸이 리본
      box(0, -13 + t, 7, 1, RIB); put(6, -12 + t, GOLD);
      return cells;
    }
    if (view === 'up') {
      // 똬리 꽁지
      poly([[-3, -4], [3, -4], [5, 1], [0, 2], [-5, 1]], SLATE);
      put(-2, -2, furL); put(0, -1, furL); put(2, -2, furL);
      // 발
      box(-4, -1, 2, 1, GOLD_D); box(2, -1, 2, 1, GOLD_D);
      // 등 — 은빛 등판
      ell(0, -8.8 + t * 0.4, 5.6, 6.4, fur);
      ell(0, -10.6 + t * 0.4, 3.6, 4.4, furD);
      put(-4, -9, SLATE2); put(4, -9, SLATE2); put(-3, -12, SLATE2); put(3, -12, SLATE2);
      put(-2, -11, '#b7c9de'); put(2, -11, '#b7c9de'); put(0, -13, '#b7c9de');
      // 등 양옆 날개 — 퍼덕임 (위로 활짝 / 아래로 내림) + 진회청 날개 끝
      if (wingUp) {
        ell(-5.8, -11.4, 2.2, 4.8, furD); ell(5.8, -11.4, 2.2, 4.8, furD);
        put(-5, -14, furL); put(5, -14, furL);
        ell(-6.4, -15.4, 1.5, 2.0, SLATE); ell(6.4, -15.4, 1.5, 2.0, SLATE);
        put(-7, -17, '#40546f'); put(7, -17, '#40546f');
      } else {
        ell(-5.8, -7.4, 2.2, 4.6, furD); ell(5.8, -7.4, 2.2, 4.6, furD);
        put(-6, -10, furL); put(6, -10, furL);
        ell(-6.4, -4.2, 1.5, 1.9, SLATE); ell(6.4, -4.2, 1.5, 1.9, SLATE);
        put(-7, -3, '#40546f'); put(7, -3, '#40546f');
      }
      // 뒷머리 + 긴 귓깃
      ell(0, -17.2 + t, 5.8, 4.8, fur);
      ell(0, -19.8 + t, 3.0, 1.2, furL);
      tuft(-1, -21 + t); tuft(1, -21 + t);
      put(-2, -20 + t, furD); put(2, -20 + t, furD); put(0, -19 + t, furD);
      // 목걸이
      box(-4, -13 + t, 9, 1, RIB); put(0, -12 + t, GOLD);
      return cells;
    }
    // 'down' — 앞모습
    // 똬리 꽁지 (뒤)
    poly([[-3, -2], [3, -2], [4, 1], [0, 2], [-4, 1]], SLATE);
    put(-1, 0, furL); put(1, 0, furL);
    // 발톱
    box(-4, -2, 2, 2, GOLD); put(-4, -1, GOLD_D); put(-3, -1, GOLD_D);
    box(2, -2, 2, 2, GOLD); put(2, -1, GOLD_D); put(3, -1, GOLD_D);
    // 몸통 — 곧게 세운 가슴
    ell(0, -8.5 + t * 0.4, 5.2, 6.4, fur);
    ell(0, -7.6 + t * 0.4, 3.2, 4.2, belly);
    // 가슴 V 줄무늬
    put(-1, -10 + t, furD); put(0, -9 + t, furD); put(1, -10 + t, furD);
    put(-1, -7 + t, furD); put(0, -6 + t, furD); put(1, -7 + t, furD);
    put(0, -4 + t, furD);
    // 양옆 날개 — 퍼덕임 2프레임 (위로 활짝 펼친 프레임 / 아래로 내린 프레임), 견깃은 밝게 끝은 진회청 쐐기
    if (wingUp) {
      ell(-6.8, -11.8, 2.2, 5.0, furD); ell(6.8, -11.8, 2.2, 5.0, furD);
      put(-6, -14, furL); put(-7, -13, furL); put(6, -14, furL); put(7, -13, furL);
      ell(-7.2, -15.6, 1.6, 2.0, SLATE); ell(7.2, -15.6, 1.6, 2.0, SLATE);
      put(-8, -17, '#40546f'); put(8, -17, '#40546f');
    } else {
      ell(-6.8, -7.6, 2.2, 4.8, furD); ell(6.8, -7.6, 2.2, 4.8, furD);
      put(-6, -10, furL); put(6, -10, furL);
      ell(-7.2, -4.4, 1.6, 1.9, SLATE); ell(7.2, -4.4, 1.6, 1.9, SLATE);
      put(-8, -3, '#40546f'); put(8, -3, '#40546f');
    }
    // 머리 — 각진 수리부엉이 얼굴 + 안면 원판
    ell(0, -17.2 + t, 5.4, 4.6, fur);
    ell(-3.0, -17.0 + t, 2.2, 2.2, PALE); ell(3.0, -17.0 + t, 2.2, 2.2, PALE);
    // 긴 귓깃 (양옆 위로 뻗음)
    tuft(-1, -21 + t); tuft(1, -21 + t);
    // V자 눈썹선
    put(-5, -20 + t, INK); put(-4, -20 + t, INK); put(-3, -19 + t, INK);
    put(5, -20 + t, INK); put(4, -20 + t, INK); put(3, -19 + t, INK);
    // 에메랄드×황금빛 눈 (4x3)
    eyeAt(-5, -19 + t);
    eyeAt(2, -19 + t);
    // 날렵한 금빛 갈고리 부리
    put(0, -17 + t, GOLD); put(0, -16 + t, GOLD_L);
    put(-1, -15 + t, GOLD_D); put(0, -15 + t, GOLD_D); put(1, -15 + t, GOLD_D);
    put(0, -14 + t, GOLD_D);
    // 이마 에메랄드 수호석
    put(0, -21 + t, EM); put(0, -20 + t, '#bff7e4');
    // 목걸이 리본 + 금 방울
    box(-4, -13 + t, 9, 1, RIB); put(0, -12 + t, GOLD);
    return cells;
  }

  function petCells(sp, P, f, view) {
    if (sp === 'owl') return owlPetCells(P, f, view);
    const cells = new Map();
    const put = function (x, y, col) { cells.set(Math.round(x) + ':' + Math.round(y), col); };
    // 가운데 정렬된 둥근 칸 — half 폭을 정수로 잡아 좌우가 똑같이 보이게 합니다
    const ell = function (cx, cy, rx, ry, col) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        const dy = (y + 0.5 - cy) / ry;
        const dd = 1 - dy * dy;
        if (dd <= 0) continue;
        const w = Math.round(Math.sqrt(dd) * rx);
        for (let x = Math.round(cx) - w; x <= Math.round(cx) + w; x++) put(x, y, col);
      }
    };
    const box = function (x, y, w, h, col) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, col);
    };
    const fur = P.fur, furL = P.furL, furD = P.furD, belly = P.belly, ear = P.ear;
    const collar = petCollar(sp);
    const t = [0, 1, 0, 1][f];
    const lift = f % 2;

    if (view === 'side') {
      // 다리 — 앞뒤가 번갈아 1px 들립니다
      box(-6, -3 - lift, 2, 3 + lift, fur);
      box(3, -3 - (1 - lift), 2, 3 + (1 - lift), fur);
      // 꼬리
      if (sp === 'cat') {
        [[-9, -6], [-10, -7], [-10, -8], [-10, -9], [-9, -9]].forEach(function (q) { put(q[0], q[1], furD); });
      } else if (sp === 'dog') {
        ell(-9, -7 - lift, 2.4, 1.6, ear);
      } else if (sp === 'rabbit') {
        ell(-8.4, -6.2, 2.4, 2.4, belly);
      } else {
        ell(-7.4, -4.8, 1.4, 1.2, furD);
      }
      // 몸통·배
      ell(-1, -7.6 + t * 0.5, 6.6, 4.6, fur);
      ell(0.6, -6.2 + t * 0.5, 3.6, 2.4, belly);
      // 머리 — 몸 앞쪽에 또렷한 둥근 머리
      ell(5, -13.6 + t, 4.2, 3.8, fur);
      ell(4.4, -16.2 + t, 2.0, 1.0, furL);
      if (P.patch) ell(-3.0, -8.6, 1.8, 1.4, P.patch);
      // 귀
      if (sp === 'cat') {
        for (let i = 0; i < 4; i++) {
          const half = Math.max(0, 1 - Math.floor(i * 0.5));
          for (let x = 5 - half; x <= 5 + half; x++) put(x, -17 - i, fur);
        }
        put(5, -18, ear);
      } else if (sp === 'dog') {
        ell(3.2, -14.0, 1.7, 2.8, ear);
      } else if (sp === 'rabbit') {
        ell(3.2, -20.2, 1.2, 4.0, fur);
        ell(7.0, -19.6, 1.2, 4.0, fur);
        ell(3.2, -20.2, 0.4, 2.9, ear);
        ell(7.0, -19.6, 0.4, 2.9, ear);
      } else {
        ell(5.0, -16.4, 1.7, 1.7, ear);
        put(5, -16.4, fur);
      }
      // 목걸이와 방울
      box(2, -10 + t, 5, 1, collar);
      put(6, -9 + t, '#f2c14e');
      // 얼굴 — 눈·코·입
      box(7, -14.4 + t, 2, 2, P.eye);
      put(7, -14.4 + t, '#fffdf6');
      put(8, -14.4 + t, '#1c1714');
      if (sp === 'dog') {
        ell(9.0, -12.2 + t, 2.2, 1.7, furL);
        put(10, -12.4 + t, '#4a3a33');
        put(9, -10.6 + t, '#e0777f');
      } else if (sp === 'rabbit') {
        ell(9.2, -11.8 + t, 1.7, 1.4, belly);
        put(10, -12.0 + t, '#e08a92');
        put(9, -10.6 + t, '#fffdf6');
      } else if (sp === 'hamster') {
        ell(8.4, -11.8 + t, 1.6, 1.4, belly);
        put(9.2, -12.0 + t, '#6b4a45');
      } else {
        put(10, -12.0 + t, '#e08a92');
        put(9, -10.6 + t, 'rgba(60,45,38,.5)');
      }
      return cells;
    }

    // 앞·뒤에서 본 모습
    if (view === 'up') {
      ell(0, -3.6, 2.2, 1.6, sp === 'rabbit' ? belly : furD);
    } else if (sp === 'cat') {
      [[6, -6], [7, -6], [8, -7], [8, -8], [7, -9]].forEach(function (q) { put(q[0], q[1] - t, furD); });
    } else if (sp === 'dog') {
      ell(7, -6.4 - lift, 2.2, 1.6, ear);
    } else if (sp === 'rabbit') {
      ell(6.4, -5.8, 2.4, 2.4, belly);
    } else {
      ell(5.4, -4.6, 1.4, 1.2, furD);
    }
    // 발
    box(-4, -2, 3, 2, fur);
    box(1, -2, 3, 2, fur);
    // 몸통·배
    ell(0, -7 + t * 0.5, 6.0, 5.4, fur);
    ell(0, -6 + t * 0.5, 3.4, 3.4, belly);
    // 머리
    ell(0, -14.5 + t, 5.4, 4.8, fur);
    ell(0, -17 + t, 2.6, 1.2, furL);
    // 귀
    if (sp === 'cat') {
      [-1, 1].forEach(function (sx) {
        const cx = 4.2 * sx;
        for (let i = 0; i < 4; i++) {
          const half = Math.max(0, 1 - Math.floor(i * 0.5));
          for (let x = Math.round(cx) - half; x <= Math.round(cx) + half; x++) put(x, -20 - i, fur);
        }
        put(cx, -21, ear); put(cx, -19, ear);
      });
    } else if (sp === 'dog') {
      [-1, 1].forEach(function (sx) { ell(5.4 * sx, -13.0 + t, 1.6, 3.2, ear); });
    } else if (sp === 'rabbit') {
      [-1, 1].forEach(function (sx) {
        ell(2.8 * sx, -22, 1.2, 4.3, fur);
        ell(2.8 * sx, -22, 0.4, 3.2, ear);
      });
    } else {
      [-1, 1].forEach(function (sx) { ell(3.4 * sx, -17.4 + t, 1.8, 1.8, P.patch || ear); });
      [-1, 1].forEach(function (sx) { ell(3.4 * sx, -17.4 + t, 0.9, 0.9, fur); });
    }
    // 무늬
    if (P.patch) {
      if (sp === 'hamster') ell(0, -17.6 + t, 2.2, 1.2, P.patch);
      else if (sp === 'dog') ell(3.0, -17.4 + t, 1.8, 1.6, P.patch);
      else ell(-3.0, -17.8 + t, 2.0, 1.8, P.patch);
    }
    // 목걸이와 방울
    box(-4, -10 + t, 9, 1, collar);
    put(0, -9 + t, '#f2c14e');
    if (view === 'down') {
      const eyeY = -15.4 + t;
      [-1, 1].forEach(function (sx) {
        box(sx * 2 - (sx < 0 ? 2 : 0) + 0.5, eyeY, 2, 2, P.eye);
        put(sx * 2 - (sx < 0 ? 2 : 0) + 0.5, eyeY, '#fffdf6');
        put(sx * 2 - (sx < 0 ? 2 : 0) + 1.5, eyeY + 1, '#1c1714');
      });
      if (sp === 'dog') {
        ell(0, -13.2 + t, 2.8, 1.8, furL);
        box(-1, -13.4 + t, 2, 1, '#4a3a33');
        box(-1, -12 + t, 2, 1, '#e0777f');
      } else if (sp === 'rabbit') {
        ell(0, -13.4 + t, 2.2, 1.6, belly);
        put(0, -13.8 + t, '#e08a92');
        box(-1, -12.2 + t, 1, 1, '#fffdf6');
        box(0, -12.2 + t, 1, 1, '#fffdf6');
      } else if (sp === 'hamster') {
        ell(-3.8, -13.2 + t, 1.9, 1.5, belly);
        ell(3.8, -13.2 + t, 1.9, 1.5, belly);
        put(0, -13.4 + t, '#6b4a45');
      } else {
        put(0, -13.4 + t, '#e08a92');
      }
    }
    return cells;
  }

  const petShrinkCache = new Map();

  function petSprite(sp, c, frame, dir) {
    const species = PET_PAL[sp] ? sp : 'cat';
    const colors = Object.keys(PET_PAL[species]);
    const color = colors.indexOf(c) !== -1 ? c : colors[0];
    const d = dir === 'left' || dir === 'right' || dir === 'up' ? dir : 'down';
    const f = ((Math.round(Number(frame) || 0) % 4) + 4) % 4;
    const key = 'pet:' + species + ':' + color + ':' + f + ':' + d;
    const pal = petPal(species, color);
    const base = sprite(key, 32, 34, function (g) {
      if (d === 'left') g.scale(-1, 1);
      const view = d === 'up' ? 'up' : d === 'down' ? 'down' : 'side';
      const cells = petCells(species, pal, f, view);
      drawPetGrid(g, cells);
      // 고양이 수염 — 실루엣 밖으로 살짝
      if (species === 'cat') {
        g.fillStyle = PET_INK;
        const whisk = view === 'side'
          ? [[10, -13], [11, -13], [10, -11], [11, -11]]
          : [[-6, -14], [-7, -14], [-6, -12], [-7, -12], [6, -14], [7, -14], [6, -12], [7, -12]];
        whisk.forEach(function (q) { g.fillRect(q[0], q[1], 1, 1); });
      }
    });
    const k = PET_SCALE[species] || 1;
    if (k >= 1) return base;
    const sk = 'pet-s:' + key + ':' + k;
    if (!petShrinkCache.has(sk)) petShrinkCache.set(sk, shrinkSprite(base, k));
    return petShrinkCache.get(sk);
  }

  // 🐾 집에서 쉬는 반려동물 — 몸을 납작하게 말고 엎드려 잠든 모습(눈을 감은 얼굴).
  //    자기 집 가구 옆에서 쉴 때 이 그림을 씁니다. flip=true면 왼쪽을 향해 눕습니다.
  // ☀️ 빛 올빼미가 집(빛의 횃대)에서 쉴 때 — 웅크려 앉아 눈을 감은 설백 수리부엉이
  function owlRestCells(P) {
    const cells = new Map();
    const put = function (x, y, col) { cells.set(Math.round(x) + ':' + Math.round(y), col); };
    const box = function (x, y, w, h, col) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, col);
    };
    const ell = function (cx, cy, rx, ry, col) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        const dy = (y + 0.5 - cy) / ry;
        const dd = 1 - dy * dy;
        if (dd <= 0) continue;
        const w = Math.round(Math.sqrt(dd) * rx);
        for (let x = Math.round(cx) - w; x <= Math.round(cx) + w; x++) put(x, y, col);
      }
    };
    const fur = P.fur, furL = P.furL, furD = P.furD, belly = P.belly;
    const SLATE = '#6c80a0', SLATE2 = '#8ea3c0', INK = '#2e3a52', PALE = '#e6effa', GOLD = '#f6b73c', GOLD_L = '#ffe391', GOLD_D = '#c98830', EM = '#4fe0b0', RIB = '#5b8fc2';
    // 꽁지 (오른쪽으로 살짝)
    ell(6.4, -4.2, 2.2, 2.4, SLATE); put(5, -4, furL); put(6, -3, furL);
    // 발톱
    box(-4, -2, 2, 2, GOLD); put(-4, -1, GOLD_D); put(-3, -1, GOLD_D);
    box(2, -2, 2, 2, GOLD); put(2, -1, GOLD_D); put(3, -1, GOLD_D);
    // 몸통 — 웅크려 앉은 늠름한 자세
    ell(0, -8.2, 5.6, 6.2, fur);
    ell(0, -7.2, 3.4, 4.2, belly);
    put(-1, -9, furD); put(0, -8, furD); put(1, -9, furD);
    put(-1, -6, furD); put(0, -5, furD); put(1, -6, furD);
    // 접은 날개 + 진회청 끝깃
    ell(-5.6, -9.2, 2.0, 4.4, furD); ell(5.6, -9.2, 2.0, 4.4, furD);
    put(-5, -12, furL); put(5, -12, furL);
    ell(-5.6, -5.6, 1.6, 1.8, SLATE); ell(5.6, -5.6, 1.6, 1.8, SLATE);
    // 살짝 숙인 각진 수리부엉이 얼굴
    ell(0, -15.6, 6.0, 4.9, fur);
    ell(-3.2, -15.2, 2.2, 2.2, PALE); ell(3.2, -15.2, 2.2, 2.2, PALE);
    // 도톰하게 뻗은 귓깃
    [-1, 1].forEach(function (sx) {
      put(4 * sx, -19, furL); put(5 * sx, -19, furL); put(5 * sx, -20, furL); put(6 * sx, -20, furL);
      put(6 * sx, -21, SLATE2); put(7 * sx, -21, SLATE2); put(7 * sx, -22, SLATE); put(8 * sx, -22, SLATE);
    });
    // V 눈썹선
    [-1, 1].forEach(function (sx) { put(5 * sx, -18, INK); put(4 * sx, -18, INK); put(3 * sx, -17, INK); });
    // 감은 눈 — 잠든 아치
    [-3, 3].forEach(function (cx) { put(cx - 1, -15, INK); put(cx, -15, INK); put(cx + 1, -15, INK); });
    // 금빛 갈고리 부리
    put(0, -14, GOLD); put(-1, -13, GOLD_D); put(0, -13, GOLD_L); put(1, -13, GOLD_D); put(0, -12, GOLD_D);
    // 이마 수호석
    put(0, -18, EM); put(0, -19, '#bff7e4');
    // 목걸이 리본 + 금 방울
    box(-4, -11, 9, 1, RIB); put(0, -10, GOLD);
    return cells;
  }

  // ☀️ 빛 올빼미가 집 안 바닥을 아장아장 걸을 때 — 날개를 접고 눈을 뜬 설백 수리부엉이 (2프레임 아장걸음)
  //    f 짝수(0) = 두 발 모아 딛기 / f 홀수(1) = 한 발씩 살짝 들기 · view: 'down' | 'side' | 'up'
  function owlWalkCells(P, f, view) {
    const cells = new Map();
    const put = function (x, y, col) { cells.set(Math.round(x) + ':' + Math.round(y), col); };
    const box = function (x, y, w, h, col) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, col);
    };
    const ell = function (cx, cy, rx, ry, col) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        const dy = (y + 0.5 - cy) / ry;
        const dd = 1 - dy * dy;
        if (dd <= 0) continue;
        const w = Math.round(Math.sqrt(dd) * rx);
        for (let x = Math.round(cx) - w; x <= Math.round(cx) + w; x++) put(x, y, col);
      }
    };
    const poly = function (pts, col) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
        for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
          let inside = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
            if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
          }
          if (inside) put(x, y, col);
        }
      }
    };
    const fur = P.fur, furL = P.furL, furD = P.furD, belly = P.belly;
    const SLATE = '#6c80a0', SLATE2 = '#8ea3c0', INK = '#2e3a52', PALE = '#e6effa';
    const GOLD = '#f6b73c', GOLD_L = '#ffe391', GOLD_D = '#c98830', EM = '#4fe0b0', RIB = '#5b8fc2';
    const alt = (Math.round(Number(f) || 0) % 2) === 1;   // true = 한 발 살짝 듦
    const eyeAt = function (x0, y0) {
      box(x0, y0, 4, 3, EM);
      box(x0 + 1, y0, 2, 3, GOLD);
      put(x0 + 1, y0 + 1, INK); put(x0 + 1, y0 + 2, INK);
      put(x0 + 2, y0 + 1, '#ffe391'); put(x0 + 2, y0 + 2, GOLD_D);
      put(x0, y0, '#ffffff');
      put(x0 + 3, y0 + 2, '#bff7e4');
    };
    const foot = function (x, y, lifted) {
      // 3x2 발톱 — lifted=true면 1px 살짝 들어 올림 (아장아장)
      const yy = lifted ? y - 1 : y;
      box(x, yy, 3, 2, GOLD);
      put(x, yy + 1, GOLD_D); put(x + 2, yy + 1, GOLD_D);
    };
    if (view === 'side') {
      // 똬리 꽁지 — 진회청 깃
      poly([[-7, -6], [-12, -4.6], [-12, 0], [-7, -1]], SLATE);
      put(-10, -3, furL); put(-9, -2, furL); put(-11, -2, SLATE2);
      // 발톱 — 뒷발·앞발 번갈아 살짝
      foot(-3, -1, !alt);
      foot(2, -1, alt);
      // 몸통 — 곧게 선 자세
      ell(-1, -9, 4.6, 6.2, fur);
      ell(1.2, -8, 2.4, 3.6, belly);
      put(2, -10, furD); put(3, -8, furD); put(2, -6, furD);
      // 접은 날개 + 진회청 끝깃
      ell(-2.8, -9.4, 2.8, 4.8, furD);
      ell(-3.4, -11.6, 1.3, 1.6, furL);
      poly([[-4.6, -9.2], [-5.2, -4.2], [-2.2, -3.8], [-1.0, -7.2]], SLATE);
      put(-4, -5.4, '#40546f'); put(-3, -4.4, '#40546f');
      // 머리 — 각진 얼굴
      ell(3.8, -17.0, 5.0, 4.6, fur);
      ell(6.0, -16.6, 2.2, 2.2, PALE);
      // 귓깃 두 갈래 (뒤로 날렵하게)
      put(4, -20, furL); put(5, -20, furL); put(5, -21, furL); put(6, -21, furL);
      put(6, -22, furL); put(7, -22, SLATE2); put(7, -23, SLATE2); put(8, -23, SLATE); put(8, -24, SLATE); put(9, -24, SLATE);
      put(2, -21, furD); put(1, -22, furD); put(0, -23, SLATE); put(0, -24, SLATE);
      // V 눈썹선
      put(8, -20, INK); put(7, -20, INK); put(6, -20, INK); put(5, -19, INK);
      eyeAt(4, -19);
      // 금빛 갈고리 부리
      put(9, -17, GOLD); put(10, -16, GOLD_L); put(9, -16, GOLD_D); put(10, -15, GOLD_D);
      // 이마 수호석
      put(3, -20, EM);
      // 목걸이 리본
      box(0, -13, 7, 1, RIB); put(6, -12, GOLD);
      return cells;
    }
    if (view === 'up') {
      // 똬리 꽁지
      poly([[-3, -4], [3, -4], [5, 1], [0, 2], [-5, 1]], SLATE);
      put(-2, -2, furL); put(0, -1, furL); put(2, -2, furL);
      // 발 — 번갈아 살짝
      box(-4, alt ? -2 : -1, 2, 1, GOLD_D);
      box(2, alt ? -1 : -2, 2, 1, GOLD_D);
      // 등 — 은빛 등판
      ell(0, -8.8, 5.6, 6.4, fur);
      ell(0, -10.6, 3.6, 4.4, furD);
      put(-4, -9, SLATE2); put(4, -9, SLATE2); put(-3, -12, SLATE2); put(3, -12, SLATE2);
      put(-2, -11, '#b7c9de'); put(2, -11, '#b7c9de'); put(0, -13, '#b7c9de');
      // 접은 날개 (양옆) + 진회청 끝
      ell(-5.6, -9.2, 2.0, 4.4, furD); ell(5.6, -9.2, 2.0, 4.4, furD);
      put(-5, -12, furL); put(5, -12, furL);
      ell(-5.6, -5.6, 1.6, 1.8, SLATE); ell(5.6, -5.6, 1.6, 1.8, SLATE);
      put(-6, -4, '#40546f'); put(6, -4, '#40546f');
      // 뒷머리 + 긴 귓깃
      ell(0, -17.2, 5.8, 4.8, fur);
      ell(0, -19.8, 3.0, 1.2, furL);
      [-1, 1].forEach(function (sx) {
        put(4 * sx, -21, furL); put(5 * sx, -21, furL); put(5 * sx, -22, furL); put(6 * sx, -22, furL);
        put(6 * sx, -23, SLATE2); put(7 * sx, -23, SLATE2); put(7 * sx, -24, SLATE); put(8 * sx, -24, SLATE);
      });
      put(-2, -20, furD); put(2, -20, furD); put(0, -19, furD);
      // 목걸이
      box(-4, -13, 9, 1, RIB); put(0, -12, GOLD);
      return cells;
    }
    // 'down' — 앞모습 (횃대에서 쉬는 자세와 같은 몸통에 눈을 뜨고 발을 번갈아 딛습니다 — 깜빡임에도 그대로 씁니다)
    // 꽁지 (오른쪽으로 살짝)
    ell(6.4, -4.2, 2.2, 2.4, SLATE); put(5, -4, furL); put(6, -3, furL);
    // 발톱 — 두 발 딛기(0) / 오른발 살짝 들기(1)
    if (alt) {
      box(-4, -2, 2, 2, GOLD); put(-4, -1, GOLD_D); put(-3, -1, GOLD_D);
      box(2, -3, 2, 2, GOLD); put(2, -2, GOLD_D); put(3, -2, GOLD_D);
    } else {
      box(-4, -2, 2, 2, GOLD); put(-4, -1, GOLD_D); put(-3, -1, GOLD_D);
      box(2, -2, 2, 2, GOLD); put(2, -1, GOLD_D); put(3, -1, GOLD_D);
    }
    // 몸통 — 웅크려 앉은 자세
    ell(0, -8.2, 5.6, 6.2, fur);
    ell(0, -7.2, 3.4, 4.2, belly);
    put(-1, -9, furD); put(0, -8, furD); put(1, -9, furD);
    put(-1, -6, furD); put(0, -5, furD); put(1, -6, furD);
    // 접은 날개 + 진회청 끝깃
    ell(-5.6, -9.2, 2.0, 4.4, furD); ell(5.6, -9.2, 2.0, 4.4, furD);
    put(-5, -12, furL); put(5, -12, furL);
    ell(-5.6, -5.6, 1.6, 1.8, SLATE); ell(5.6, -5.6, 1.6, 1.8, SLATE);
    // 머리 — 각진 수리부엉이 얼굴 + 안면 원판
    ell(0, -15.6, 6.0, 4.9, fur);
    ell(-3.2, -15.2, 2.2, 2.2, PALE); ell(3.2, -15.2, 2.2, 2.2, PALE);
    // 도톰하게 뻗은 귓깃
    [-1, 1].forEach(function (sx) {
      put(4 * sx, -19, furL); put(5 * sx, -19, furL); put(5 * sx, -20, furL); put(6 * sx, -20, furL);
      put(6 * sx, -21, SLATE2); put(7 * sx, -21, SLATE2); put(7 * sx, -22, SLATE); put(8 * sx, -22, SLATE);
    });
    // V 눈썹선
    [-1, 1].forEach(function (sx) { put(5 * sx, -18, INK); put(4 * sx, -18, INK); put(3 * sx, -17, INK); });
    // 뜬 눈 — 에메랄드 테 황금빛 눈
    eyeAt(-5, -17); eyeAt(2, -17);
    // 금빛 갈고리 부리
    put(0, -14, GOLD); put(-1, -13, GOLD_D); put(0, -13, GOLD_L); put(1, -13, GOLD_D); put(0, -12, GOLD_D);
    // 이마 수호석
    put(0, -18, EM); put(0, -19, '#bff7e4');
    // 목걸이 리본 + 금 방울
    box(-4, -11, 9, 1, RIB); put(0, -10, GOLD);
    return cells;
  }

  const petRestCache = new Map();
  function petRestSprite(sp, c, flip) {
    const species = PET_PAL[sp] ? sp : 'cat';
    const colors = Object.keys(PET_PAL[species]);
    const color = colors.indexOf(c) !== -1 ? c : colors[0];
    const key = 'pet-rest:' + species + ':' + color + ':' + (flip ? 1 : 0);
    if (petRestCache.has(key)) return petRestCache.get(key);
    const pal = petPal(species, color);
    if (species === 'owl') {
      const base = sprite('petrest:' + key, 34, 30, function (g) {
        if (flip) g.scale(-1, 1);
        drawPetGrid(g, owlRestCells(pal));
      });
      const ko = PET_SCALE.owl || 1;
      const out = ko >= 1 ? base : shrinkSprite(base, ko);
      petRestCache.set(key, out);
      return out;
    }
    const base = sprite('petrest:' + key, 34, 30, function (g) {
      if (flip) g.scale(-1, 1);
      const P = pal;
      const fur = P.fur, furL = P.furL, furD = P.furD, belly = P.belly, ear = P.ear;
      const collar = petCollar(species);
      const cells = new Map();
      const put = function (x, y, col) { cells.set(Math.round(x) + ':' + Math.round(y), col); };
      const ell = function (cx, cy, rx, ry, col) {
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
          const dy = (y + 0.5 - cy) / ry;
          const dd = 1 - dy * dy;
          if (dd <= 0) continue;
          const w = Math.round(Math.sqrt(dd) * rx);
          for (let x = Math.round(cx) - w; x <= Math.round(cx) + w; x++) put(x, y, col);
        }
      };
      const box = function (x, y, w, h, col) {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, col);
      };
      // 꼬리·꽁지 — 오른쪽에 둥글게 감고 엎드립니다
      if (species === 'cat') {
        [[6, -5], [7, -5], [8, -5], [9, -6], [10, -7], [10, -8], [9, -8]].forEach(function (q) { put(q[0], q[1], furD); });
      } else if (species === 'dog') {
        ell(7.4, -6.4, 2.2, 1.7, ear);
      } else if (species === 'rabbit') {
        ell(7.4, -5.8, 2.2, 2.2, belly);
      } else {
        ell(6.4, -5.2, 1.5, 1.3, furD);
      }
      // 몸통 — 바닥에 납작하게 엎드린 둥근 몸
      ell(0, -5.2, 8.0, 4.2, fur);
      ell(0.8, -4.4, 4.8, 2.4, belly);
      if (P.patch) ell(2.8, -5.8, 2.0, 1.5, P.patch);
      // 앞발을 포갠 자리
      box(-7, -2, 4, 2, fur);
      box(-2, -2, 4, 2, fur);
      // 머리 — 앞발 위에 살포시 내려놓은 둥근 머리
      ell(-4.8, -6.6, 4.4, 3.9, fur);
      ell(-4.8, -8.6, 2.0, 1.0, furL);
      if (P.patch) ell(-6.6, -7.6, 1.6, 1.3, P.patch);
      // 귀
      if (species === 'cat') {
        [[-7.4, -9.6], [-2.8, -9.6]].forEach(function (q) {
          const cx = q[0], cy = q[1];
          for (let i = 0; i < 3; i++) {
            const half = Math.max(0, 1 - Math.floor(i * 0.6));
            for (let x = Math.round(cx) - half; x <= Math.round(cx) + half; x++) put(x, cy - i, fur);
          }
          put(cx, cy - 3, ear);
        });
      } else if (species === 'dog') {
        ell(-1.6, -6.2, 1.8, 2.8, ear);
        ell(-8.0, -8.0, 1.6, 2.2, ear);
      } else if (species === 'rabbit') {
        ell(-7.2, -10.6, 1.2, 3.8, fur);
        ell(-7.2, -10.6, 0.4, 3.0, ear);
        ell(-3.2, -10.4, 1.2, 3.8, fur);
        ell(-3.2, -10.4, 0.4, 3.0, ear);
      } else if (species === 'owl') {
        // 설백 수리부엉이 — 길게 뻗은 귓깃과 진회청 날개 끝
        put(-8, -11, fur); put(-8, -12, fur); put(-9, -13, furD); put(-9, -14, P.patch || '#6c80a0');
        put(-2, -11, fur); put(-2, -12, fur); put(-1, -13, furD); put(-1, -14, P.patch || '#6c80a0');
        ell(2.4, -4.6, 1.4, 2.0, P.patch || '#6c80a0');
        put(-3.4, -4.2, furD); put(0.4, -4.2, furD);
      } else {
        ell(-8.0, -8.6, 1.6, 1.6, P.patch || ear);
        ell(-1.8, -8.6, 1.6, 1.6, P.patch || ear);
      }
      // 목걸이와 방울
      box(-5, -4.4, 5, 1, collar);
      put(-2, -3.4, '#f2c14e');
      // 감은 눈 — 가느다란 선. 편히 자고 있는 얼굴
      box(-6, -6.2, 2, 1, '#3a2f2a');
      box(-3, -6.2, 2, 1, '#3a2f2a');
      // 코·입
      if (species === 'dog') {
        ell(-4.8, -4.9, 1.8, 1.2, furL);
        put(-5, -5, '#4a3a33');
      } else if (species === 'rabbit') {
        ell(-4.8, -5.0, 1.6, 1.2, belly);
        put(-5, -5, '#e08a92');
      } else if (species === 'hamster') {
        ell(-6.2, -5.0, 1.6, 1.2, belly);
        ell(-3.4, -5.0, 1.6, 1.2, belly);
        put(-4.8, -5, '#6b4a45');
      } else if (species === 'owl') {
        ell(-4.6, -4.9, 1.6, 1.1, belly);
        put(-5, -5, '#f2a63c'); put(-4, -5, '#f2a63c'); put(-5, -4, '#e08a2e');
      } else {
        put(-4.8, -5.0, '#e08a92');
      }
      drawPetGrid(g, cells);
      // 고양이 수염
      if (species === 'cat') {
        g.fillStyle = PET_INK;
        [[-9, -6], [-10, -6], [-9, -4], [-10, -4]].forEach(function (q) { g.fillRect(q[0], q[1], 1, 1); });
      }
    });
    const k = PET_SCALE[species] || 1;
    const out = k >= 1 ? base : shrinkSprite(base, k);
    petRestCache.set(key, out);
    return out;
  }

  // ☀️ 빛 올빼미 바닥 아장걸음 스프라이트 (34×30 → PET_SCALE.owl 로 축소)
  const owlWalkCache = new Map();
  function owlWalkSprite(c, frame, dir) {
    const colors = Object.keys(PET_PAL.owl);
    const color = colors.indexOf(c) !== -1 ? c : colors[0];
    const d = dir === 'left' || dir === 'right' || dir === 'up' ? dir : 'down';
    const f = ((Math.round(Number(frame) || 0) % 2) + 2) % 2;
    const key = 'owl-walk:' + color + ':' + f + ':' + d;
    if (owlWalkCache.has(key)) return owlWalkCache.get(key);
    const pal = petPal('owl', color);
    const base = sprite('owlwalk:' + key, 34, 30, function (g) {
      if (d === 'left') g.scale(-1, 1);
      drawPetGrid(g, owlWalkCells(pal, f, d === 'up' ? 'up' : d === 'down' ? 'down' : 'side'));
    });
    const k = PET_SCALE.owl || 1;
    const out = k >= 1 ? base : shrinkSprite(base, k);
    owlWalkCache.set(key, out);
    return out;
  }

  /* ---------------- 🐾 분양소 건물·소품 ---------------- */
  // 발자국 도장 — 간판·표찰에 함께 씁니다
  function paw(g, cx, cy, s, color) {
    ellipse(g, cx, cy + 1.7 * s, 2.8 * s, 2.3 * s, color);
    [[-2.6, -1.9], [-0.9, -3.1], [0.9, -3.1], [2.6, -1.9]].forEach(function (p) {
      ellipse(g, cx + p[0] * s, cy + p[1] * s, 1.15 * s, 1.35 * s, color);
    });
  }

  function shelterBuilding(o) {
    const wallW = 116, wallH = 52, roofH = 36;
    const w = wallW + 28, h = wallH + roofH + 36;
    return sprite('shelter', w, h, function (g) {
      const half = wallW / 2;
      const wall = ['#f6ead3', '#ecdcbf'];
      const roof = ['#87bfae', '#649c8a', '#4a7d6d'];
      const trim = '#8a6a48';
      shadow(g, half + 8, 7, 0.22);

      // 기단
      rect(g, -half - 3, -9, wallW + 6, 9, '#b6a992');
      rect(g, -half - 3, -9, wallW + 6, 2, '#c8bca6');
      for (let i = 0; i < 7; i++) rect(g, -half + i * 17, -6, 1, 5, '#a2957f');

      // 벽
      rect(g, -half, -wallH, wallW, wallH - 6, wall[0]);
      rect(g, half - 14, -wallH, 14, wallH - 6, wall[1]);
      rect(g, -half, -14, wallW, 3, '#e0cfae');
      // 벽 기둥
      rect(g, -half, -wallH, wallW, 3, trim);
      rect(g, -half, -wallH, 3, wallH - 6, trim);
      rect(g, half - 3, -wallH, 3, wallH - 6, trim);
      rect(g, -half, -wallH + 3, wallW, 1, '#6f543a');

      // 지붕
      const rh = roofH;
      const rBottom = -wallH + 1;
      const rTopY = rBottom - rh;
      poly(g, [[-half - 10, rBottom], [half + 10, rBottom], [half * 0.52, rTopY], [-half * 0.52, rTopY]], roof[1]);
      poly(g, [[-half - 6, rBottom - 2], [half + 6, rBottom - 2], [half * 0.48, rTopY + 2], [-half * 0.48, rTopY + 2]], roof[0]);
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        const y = rBottom - rh * t;
        const hw = (half + 6) * (1 - t * 0.52);
        rect(g, -hw, y, hw * 2, 1, roof[1]);
        for (let k = -hw + 3; k < hw - 2; k += 8) rect(g, k, y + 1, 1, 2, 'rgba(0,0,0,.08)');
      }
      rect(g, -half * 0.52, rTopY - 1, half * 1.04, 3, roof[2]);
      rect(g, -7, rTopY - 5, 14, 5, roof[1]);
      rect(g, -half - 10, rBottom, wallW + 20, 2, 'rgba(60,40,30,.22)');

      // 창문 두 개 — 동물 발자국 무늬 커튼
      [-half + 12, half - 30].forEach(function (wx) {
        rect(g, wx - 2, -wallH + 8, 20, 16, trim);
        rect(g, wx, -wallH + 10, 16, 12, '#ffe9b4');
        rect(g, wx, -wallH + 18, 16, 4, '#f5d38c');
        rect(g, wx + 7, -wallH + 10, 2, 12, trim);
        rect(g, wx, -wallH + 15, 16, 2, trim);
        rect(g, wx + 2, -wallH + 12, 4, 2, 'rgba(255,255,255,.75)');
      });

      // 문 — 살짝 열린 나무 문 + 발자국 매트
      const doorW = 20, doorH = 24, dx = -doorW / 2;
      rect(g, dx - 2, -doorH - 2, doorW + 4, doorH + 2, '#7f5c3f');
      rect(g, dx, -doorH, doorW, doorH, '#a9794f');
      rect(g, dx + 2, -doorH + 3, doorW - 4, doorH - 6, '#b98a60');
      rect(g, dx + doorW / 2, -doorH + 5, 1, doorH - 10, 'rgba(90,60,40,.4)');
      rect(g, dx + doorW - 6, -doorH + 14, 2, 3, '#f2d27c');
      rect(g, dx - 3, -3.5, doorW + 6, 3.5, '#cbbba0');
      paw(g, dx + doorW / 2, -6.4, 0.55, 'rgba(120,96,66,.55)');

      // 문 위 발자국 간판 — 고양이·강아지 얼굴과 발자국
      const sy = -wallH - 24;
      rect(g, -19, sy + 22, 3, 6, trim);
      rect(g, 16, sy + 22, 3, 6, trim);
      rect(g, -27, sy, 54, 24, trim);
      rect(g, -25, sy + 2, 50, 20, '#fdf4dd');
      rect(g, -25, sy + 20, 50, 2, '#e8dcc0');
      // 고양이 머리 (왼쪽)
      ellipse(g, -16, sy + 11, 5.0, 4.4, '#2b2320');
      ellipse(g, -16, sy + 11, 4.3, 3.7, '#f2a63c');
      poly(g, [[-20, sy + 8], [-18, sy + 4], [-15, sy + 7]], '#f2a63c');
      poly(g, [[-17, sy + 7], [-14, sy + 4], [-12, sy + 8]], '#f2a63c');
      rect(g, -18, sy + 10, 1, 1, '#3a2f28');
      rect(g, -15, sy + 10, 1, 1, '#3a2f28');
      // 강아지 머리 (오른쪽)
      ellipse(g, 16, sy + 11, 5.0, 4.4, '#2b2320');
      ellipse(g, 16, sy + 11, 4.3, 3.7, '#d8a24a');
      ellipse(g, 11, sy + 12, 1.8, 2.6, '#a86f2c');
      ellipse(g, 21, sy + 12, 1.8, 2.6, '#a86f2c');
      ellipse(g, 16, sy + 13, 2.2, 1.7, '#f7e6c6');
      rect(g, 15, sy + 13, 1, 1, '#4a3a33');
      rect(g, 14, sy + 10, 1, 1, '#2f2824');
      rect(g, 18, sy + 10, 1, 1, '#2f2824');
      // 가운데 발자국
      paw(g, 0, sy + 13, 1.55, '#4f7d68');
      rect(g, -6, sy + 5, 3, 1, '#d8c8a6');
      rect(g, 4, sy + 19, 3, 1, '#d8c8a6');

      // 처마에 매단 작은 하트·뼈다귀 장식
      rect(g, -half + 6, rBottom + 2, 1, 6, '#c9b28c');
      ellipse(g, -half + 6, rBottom + 10, 2.4, 2.0, '#e08a92');
      ellipse(g, -half + 4.6, rBottom + 8.6, 1.2, 1.1, '#e08a92');
      ellipse(g, -half + 7.4, rBottom + 8.6, 1.2, 1.1, '#e08a92');

      // 문 옆 먹이그릇과 자루
      ellipse(g, half - 6, -2.4, 6.2, 3.0, '#5b5b63');
      ellipse(g, half - 6, -3.0, 5.0, 2.2, '#8a8a94');
      ellipse(g, half - 6, -3.2, 3.4, 1.3, '#c9a46a');
      rect(g, -half - 8, -13, 12, 13, '#c9a273');
      rect(g, -half - 8, -13, 12, 2, '#a9825a');
      rect(g, -half - 5, -9, 6, 5, '#efe3c8');
      paw(g, -half - 2, -6.5, 0.5, '#a9825a');
    });
  }

  function feedSack() {
    return sprite('feed-sack', 24, 28, function (g) {
      shadow(g, 8, 3, 0.2);
      rect(g, -8, -18, 16, 18, '#c9a273');
      rect(g, -8, -18, 16, 2, '#a9825a');
      rect(g, -8, -18, 1.6, 18, '#ddb98c');
      rect(g, -6, -20, 12, 3, '#b98f60');
      rect(g, -6, -21, 12, 2, '#a9825a');
      rect(g, -5, -12, 10, 9, '#efe3c8');
      paw(g, 0, -8, 0.75, '#a9825a');
      rect(g, -4, -4, 8, 1, '#cbbba0');
      // 흘린 알갱이
      rect(g, 8, -1, 1, 1, '#c9a46a');
      rect(g, -9, -1, 1, 1, '#c9a46a');
    });
  }

  function wallPaw() {
    return sprite('wall-paw', 36, 24, function (g) {
      rect(g, -17, -21, 34, 18, '#8a6a48');
      rect(g, -15, -19, 30, 14, '#fdf4dd');
      paw(g, 0, -12, 1.0, '#6f9a88');
      rect(g, -13, -19, 26, 1, '#eadfc0');
      // 작은 하트 두 개
      [[-11, -8], [11, -8]].forEach(function (p) {
        ellipse(g, p[0], p[1], 2.0, 1.7, '#e08a92');
        ellipse(g, p[0] - 1.2, p[1] - 1.2, 1.0, 0.9, '#e08a92');
        ellipse(g, p[0] + 1.2, p[1] - 1.2, 1.0, 0.9, '#e08a92');
      });
    });
  }

  // 분양소 안 동물 우리 — 따뜻한 원목 틀 · 짚 · 물그릇 · 앞쪽 유리가림막(사선 하이라이트)
  function shelterCounter() {
    return sprite('shelter-counter', 76, 32, function (g) {
      shadow(g, 34, 5, 0.2);
      // 카운터 몸체
      rect(g, -34, -20, 68, 18, '#a9825a');
      rect(g, -34, -20, 68, 3, '#c9a273');
      rect(g, -34, -6, 68, 4, '#8a6444');
      for (let i = 0; i < 6; i++) rect(g, -30 + i * 12, -14, 1, 7, 'rgba(110,78,50,.28)');
      // 상판
      rect(g, -36, -23, 72, 4, '#d8b184');
      rect(g, -36, -23, 72, 1, '#efd7b2');
      // 유리 진열장 — 분양 안내 카드
      rect(g, -26, -33, 26, 11, '#e8f1ea');
      rect(g, -26, -33, 26, 1, '#c3d6c8');
      paw(g, -18, -28, 0.6, '#6f9a88');
      rect(g, -13, -30, 9, 1, '#9fb8ab');
      rect(g, -13, -27, 7, 1, '#b6c9bd');
      // 서류·도장
      rect(g, 2, -30, 12, 7, '#fdf4dd');
      rect(g, 2, -30, 12, 1, '#e8dcc0');
      rect(g, 4, -27, 8, 1, '#c3b393');
      rect(g, 16, -30, 5, 7, '#d4544a');
      rect(g, 17, -33, 3, 3, '#b8453f');
      // 등록금 동전
      ellipse(g, 25, -25, 3.2, 3.2, '#f2c14e');
      ellipse(g, 25, -25, 2.2, 2.2, '#ffdd8a');
      // 발자국 이름표
      rect(g, -30, -18, 12, 8, '#fdf4dd');
      paw(g, -24, -14, 0.5, '#8a6a48');
    });
  }

  function cage(sp, c) {
    return sprite('cage:' + sp + ':' + c, 52, 56, function (g) {
      shadow(g, 21, 4, 0.2);
      // 안쪽 — 따뜻한 크림색 벽지와 위쪽 그늘(유리가 비쳐도 아늑하게 보이도록)
      rect(g, -21, -40, 42, 36, '#efe0c2');
      rect(g, -21, -40, 42, 4, '#e2d2b0');
      rect(g, -21, -36, 42, 1, '#eadcbc');
      rect(g, -21, -40, 1.4, 36, '#f5ead2');
      rect(g, -21, -16, 42, 12, 'rgba(214,166,110,.10)');   // 아랫쪽 따뜻한 그늘
      // 짚자리
      rect(g, -19, -9, 38, 5, '#e7c86a');
      rect(g, -16, -10, 5, 2, '#f2d888');
      rect(g, 7, -10, 6, 2, '#d6b24e');
      // 물그릇
      ellipse(g, 14, -6.4, 4.4, 2.2, '#8a8a94');
      ellipse(g, 14, -6.9, 3.4, 1.5, '#a9d4e0');
      // 동물 — 유리 너머 방 안에 앉아 있습니다
      const pet = petSprite(sp, c, 0, 'down');
      g.drawImage(pet.canvas, Math.round(-pet.ax), Math.round(-6 - pet.ay));
      // 유리 가림막 — 반투명 판과 사선 하이라이트(철창 대신). 가운데를 가로지르는 창살은 없습니다
      rect(g, -20, -41, 40, 37, 'rgba(190,224,236,.15)');
      rect(g, -20, -15, 40, 11, 'rgba(176,218,232,.14)');
      line(g, -17, -10, -8, -39, 'rgba(255,255,255,.55)');
      line(g, -15, -11, -6, -39, 'rgba(255,255,255,.26)');
      line(g, 4, -39, 8, -31, 'rgba(255,255,255,.38)');
      // 유리 위쪽·아래쪽의 은은한 하늘빛 테
      rect(g, -20, -41, 40, 1, 'rgba(176,218,232,.60)');
      rect(g, -20, -6, 40, 1, 'rgba(176,218,232,.38)');
      // 원목 틀 — 따뜻한 색 기둥과 밝은 나뭇결 하이라이트
      rect(g, -23, -44, 4, 44, '#a9713f');
      rect(g, -23, -44, 1.4, 44, '#c68a52');
      rect(g, 19, -44, 4, 44, '#a9713f');
      rect(g, 19, -44, 1.4, 44, '#c68a52');
      rect(g, -23, -44, 46, 4, '#a9713f');
      rect(g, -23, -44, 46, 1.4, '#c68a52');
      rect(g, -23, -4, 46, 4, '#a9713f');
      rect(g, -23, -4, 46, 1.2, '#c68a52');
      // 이름표
      rect(g, -12, -3, 24, 5, '#fdf4dd');
      rect(g, -12, -3, 24, 1, '#e8dcc0');
      paw(g, -7, -0.6, 0.4, '#8a6a48');
      rect(g, -3, -1, 10, 1, '#cbbba0');
    });
  }

  /* ---------------- 오브젝트 스프라이트 선택 ---------------- */
  /* --- 🏖️ 해변 소품 (그늘 파라솔 · 돗자리 · 모래성 · 유목 · 해변 표지판) --- */
  function parasol(tint) {
    const pal = tint === 'mint' ? ['#8fd0b4', '#68b193', '#f7f2e2'] : ['#f0897a', '#d56a58', '#fdf1dc'];
    return sprite('parasol:' + (tint || 'coral'), 54, 48, function (g) {
      shadow(g, 12, 3, 0.2);
      // 삘뚜기
      rect(g, -1, -24, 3, 24, '#c9a06a');
      rect(g, -1, -24, 1, 24, '#a97f4e');
      rect(g, -4, -2, 9, 2, '#b08a5a');
      // 우산 천 — 부채살 모양
      poly(g, [[-25, -24], [0, -42], [25, -24], [0, -18]], pal[0]);
      poly(g, [[-25, -24], [0, -18], [25, -24], [0, -14]], pal[1]);
      for (let i = -3; i <= 3; i++) line(g, 0, -42, i * 8, -20, 'rgba(255,255,255,.32)');
      rect(g, -1, -45, 2, 3, pal[1]);
      for (let i = -3; i < 3; i++) rect(g, i * 8, -18 + (i % 2 ? 1 : 0), 8, 2, pal[2]);
    });
  }

  // 모래 위에 널힌 돗자리 — 밟고 다닐 수 있는 flat 장식
  function beachTowel(tint) {
    const pal = tint === 'mint' ? ['#8fd0b4', '#f6f1e2'] : ['#f0897a', '#fbf2df'];
    return sprite('beachtowel:' + (tint || 'coral'), 38, 28, function (g) {
      rect(g, -18, -9, 36, 18, pal[0]);
      for (let i = 0; i < 4; i++) rect(g, -18 + i * 9, -9, 4, 18, pal[1]);
      rect(g, -18, -9, 36, 1, 'rgba(255,255,255,.55)');
      rect(g, -18, 8, 36, 1, 'rgba(90,60,40,.14)');
      for (let i = 0; i < 5; i++) rect(g, -17 + i * 8, 9, 1, 2, pal[0]);
    }, 13);
  }

  function sandcastle() {
    return sprite('sandcastle', 36, 42, function (g) {
      shadow(g, 13, 3, 0.18);
      rect(g, -13, -14, 26, 14, '#e2c78f');
      rect(g, -13, -14, 26, 2, '#f2e0b4');
      for (let i = 0; i < 4; i++) rect(g, -13 + i * 7, -18, 4, 5, '#e8d19d');
      rect(g, -5, -24, 10, 24, '#ecd8a8');
      rect(g, -5, -24, 10, 2, '#f8eccb');
      poly(g, [[-7, -24], [0, -32], [7, -24]], '#dcc08a');
      rect(g, -1, -18, 2, 3, '#a9834f');
      rect(g, -10, -9, 3, 4, '#a9834f');
      rect(g, 7, -9, 3, 4, '#a9834f');
      rect(g, 0, -37, 1, 7, '#a97f4e');
      poly(g, [[1, -37], [9, -35], [1, -33]], '#e05a56');
    });
  }

  function driftwood() {
    return sprite('driftwood', 42, 24, function (g) {
      shadow(g, 16, 3, 0.16);
      ellipse(g, -4, -6, 15, 5.4, '#cbaa7e');
      ellipse(g, -4, -7, 14, 4.2, '#dec29c');
      ellipse(g, 10, -6, 5, 4, '#c9a87c');
      for (let i = 0; i < 5; i++) rect(g, -12 + i * 6, -8, 4, 1, 'rgba(150,120,86,.45)');
      rect(g, -12, -9, 2, 2, '#a8875e');
      ellipse(g, -19, -6, 3.2, 4.2, '#b8996e');
      ellipse(g, -19, -6, 1.6, 2.4, '#d8c0a0');
    });
  }

  // 해변 표지판 — 파도 그림이 그려진 나무 팻말
  function beachSign() {
    return sprite('beachsign', 36, 42, function (g) {
      shadow(g, 8, 2, 0.18);
      rect(g, -1, -18, 3, 18, '#a97f4e');
      rect(g, -1, -18, 1, 18, '#8d6440');
      rect(g, -14, -35, 28, 17, '#c9a06a');
      rect(g, -14, -35, 28, 2, '#e0bd8c');
      rect(g, -12, -33, 24, 13, '#f7eed8');
      rect(g, -9, -27, 7, 1, '#6fb3d8');
      rect(g, -3, -28, 7, 1, '#6fb3d8');
      rect(g, -10, -23, 20, 2, '#93cfe6');
      poly(g, [[7, -31], [10, -28], [7, -25]], '#e08a3a');
    });
  }

  /* --- 🏖️ 해변 채집물 (조개 · 불가사리 · 산호 · 소라 · 성게 · 진주) --- */
  const BEACH_GATHER = ['shell', 'starfish', 'coral', 'conch', 'urchin', 'pearl'];

  function drawBeachGather(g, item, ripe) {
    if (!ripe) {
      // 자라는 중 — 모래가 살짝 부풀고 작은 빛만 남깁니다
      ellipse(g, 0, -2, 7, 2.4, '#ecd9ad');
      ellipse(g, 0, -2, 4.6, 1.5, '#f4e6c4');
      rect(g, -2, -4, 1, 1, 'rgba(255,255,255,.7)');
      rect(g, 2, -3, 1, 1, 'rgba(255,255,255,.5)');
      return;
    }
    if (item === 'shell') {
      // 조갬 — 부채꼴 껍데기 두 짝
      poly(g, [[0, -3], [-8, -9], [-6, -14], [0, -16], [6, -14], [8, -9]], '#f7dccb');
      poly(g, [[0, -3], [-6, -10], [-4, -14], [0, -15]], '#fdeee2');
      for (let i = -2; i <= 2; i++) line(g, 0, -4, i * 3, -14, 'rgba(206,150,128,.65)');
      ellipse(g, 0, -3, 3.4, 1.6, '#e8b8a0');
      ellipse(g, 7, -4, 3.6, 2.2, '#f7dccb');
      rect(g, 6, -5, 2, 1, 'rgba(255,255,255,.6)');
    } else if (item === 'starfish') {
      // 불가사리 — 다섯 팔
      const arm = [[0, -16], [3, -7], [12, -6], [5, 0], [7, 7], [0, 3], [-7, 7], [-5, 0], [-12, -6], [-3, -7]];
      poly(g, arm, '#f0895f');
      poly(g, [[0, -13], [2, -6], [8, -5], [3, 0], [0, 1], [-3, 0], [-8, -5], [-2, -6]], '#f7a67c');
      [[0, -8], [4, -3], [-4, -3], [2, 3], [-2, 3]].forEach(function (p) { rect(g, p[0], p[1], 1, 1, '#fbe0c4'); });
    } else if (item === 'coral') {
      // 산호 — 분홍 가지
      rect(g, -1, -2, 2, 6, '#e58aa2');
      line(g, 0, -4, -6, -14, '#e58aa2');
      line(g, 0, -4, 2, -16, '#f0a3b8');
      line(g, 0, -6, 6, -13, '#e58aa2');
      line(g, -5, -13, -8, -18, '#f0a3b8');
      line(g, 2, -15, -1, -20, '#f7bfcd');
      line(g, 5, -12, 8, -17, '#f0a3b8');
      [[-6, -14], [2, -16], [6, -13], [-8, -18], [-1, -20], [8, -17]].forEach(function (p) { rect(g, p[0], p[1], 2, 2, '#f7bfcd'); });
    } else if (item === 'conch') {
      // 소라 — 나선 껍데기
      ellipse(g, 0, -7, 9, 7, '#f2c8a8');
      ellipse(g, -1, -8, 6.4, 5, '#fbe2cc');
      ellipse(g, -2, -9, 3.4, 2.6, '#f7d0b2');
      rect(g, -2, -10, 1, 1, '#c89a78');
      poly(g, [[6, -3], [12, -2], [8, 1]], '#e8b490');
      rect(g, 4, -1, 3, 1, 'rgba(200,150,120,.6)');
      rect(g, -6, -11, 2, 1, 'rgba(255,255,255,.7)');
    } else if (item === 'urchin') {
      // 성게 — 가시 공
      ellipse(g, 0, -6, 6, 5, '#5a4a6a');
      ellipse(g, -1, -7, 4, 3, '#6d5a80');
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const x = Math.round(Math.cos(a) * 5);
        const y = Math.round(-6 + Math.sin(a) * 4);
        line(g, x, y, Math.round(Math.cos(a) * 10), Math.round(-6 + Math.sin(a) * 8), '#453755');
      }
      rect(g, -2, -8, 1, 1, '#c9b8dc');
    } else {
      // 진주 — 벌어진 조개 속 흰 진주
      poly(g, [[-10, -3], [-7, -11], [0, -13], [7, -11], [10, -3], [0, 0]], '#e7d3e0');
      poly(g, [[-9, -4], [-5, -9], [0, -10], [5, -9], [9, -4], [0, -1]], '#f6e8f0');
      ellipse(g, 0, -7, 4, 3.4, '#fdfbff');
      rect(g, -2, -9, 2, 1, '#ffffff');
      for (let i = -2; i <= 2; i++) line(g, 0, -3, i * 3, -10, 'rgba(190,160,190,.45)');
    }
  }

  /* --- 💇 동네 미용실 — 건물과 실내 소품 --- */
  // 아담한 한 층 가게: 파스텔 벽 + 나무 기둥 + 장미빛 지붕,
  // 문 옆 회전 삼색 등(사용자 요청)과 가위 간판으로 미용실임을 한눈에.
  function salonBuilding(o) {
    const wallW = 96, wallH = 34, roofH = 24;
    return sprite('salon', wallW + 20, wallH + roofH + 34, function (g) {
      const half = wallW / 2;
      const mint = '#bfe3d2';
      const wood = '#a9794f';
      const woodD = '#875c3a';
      const rB = -40, rT = rB - roofH;
      shadow(g, half + 7, 6, 0.22);

      // 기단
      rect(g, -half - 4, -7, wallW + 8, 7, '#cdb9a2');
      rect(g, -half - 4, -7, wallW + 8, 2, '#dfcfb9');
      for (let i = 0; i < 6; i++) rect(g, -half - 1 + i * 16, -4, 1, 4, '#b9a48c');

      // 벽 — 크림빛 파스텔에 오른쪽은 살짝 그늘
      rect(g, -half, -41, wallW, 34, '#fbeade');
      rect(g, half - 16, -41, 16, 34, '#f3ddcc');
      // 벽 아래 나무 널
      rect(g, -half, -13, wallW, 6, wood);
      rect(g, -half, -13, wallW, 1, '#c0956a');
      rect(g, -half, -8, wallW, 1, woodD);
      // 기둥
      rect(g, -half, -41, 3, 34, wood);
      rect(g, half - 3, -41, 3, 34, wood);

      // 창문 두 개 — 가발 마네킹을 세워 둔 쇼윈도
      [[-half + 6, 22], [half - 28, 22]].forEach(function (wdef) {
        const wx = wdef[0], ww = wdef[1], wy = -29, wh = 19;
        rect(g, wx - 2, wy - 2, ww + 4, wh + 4, wood);
        rect(g, wx, wy, ww, wh, '#ffeec4');
        rect(g, wx, wy + wh - 5, ww, 5, '#f7dda4');
        // 유리 안 — 벽에 기댄 거울과 미용 의자
        rect(g, wx + 4, wy + 2, 8, 1, '#c0956a');
        rect(g, wx + 3, wy + 3, 1, 9, '#c0956a');
        rect(g, wx + 12, wy + 3, 1, 9, '#c0956a');
        rect(g, wx + 4, wy + 3, 8, 9, '#e8f4f2');
        rect(g, wx + 5, wy + 5, 2, 5, 'rgba(255,255,255,.75)');
        rect(g, wx + 6, wy + 4, 3, 1, 'rgba(255,255,255,.6)');
        rect(g, wx + 4, wy + 12, 8, 1, '#c0956a');
        // 의자
        rect(g, wx + 15, wy + 7, 5, 1, '#7fb8b2');
        rect(g, wx + 15, wy + 8, 5, 5, '#8fc6c0');
        rect(g, wx + 15, wy + 8, 5, 1, '#a9dcd5');
        rect(g, wx + 16, wy + 13, 1, 3, '#c9c2b2');
        rect(g, wx + 18, wy + 13, 1, 3, '#c9c2b2');
        rect(g, wx + 15, wy + 16, 5, 1, '#b0a996');
        // 창틀 살과 반짝임
        rect(g, wx + ww / 2 - 1, wy, 2, wh, wood);
        rect(g, wx, wy + 6, ww, 1, 'rgba(169,121,79,.4)');
        rect(g, wx + 1, wy + 1, 4, 2, 'rgba(255,255,255,.8)');
        rect(g, wx + 1, wy + 4, 1, 3, 'rgba(255,255,255,.5)');
      });

      // 유리문 — 나무 틀에 두 짝 유리, 금색 손잡이
      const doorW = 22, doorH = 23, dx = -doorW / 2;
      rect(g, dx - 2, -doorH - 7, doorW + 4, doorH + 7, woodD);
      rect(g, dx, -doorH - 5, doorW, doorH + 5, wood);
      rect(g, dx + 2, -doorH - 3, doorW - 4, doorH - 1, '#d7eef1');
      rect(g, dx + 2, -doorH - 3, doorW - 4, 5, '#eaf6f7');
      rect(g, dx + 4, -doorH - 1, 4, 8, 'rgba(255,255,255,.85)');
      rect(g, dx + doorW / 2, -doorH - 3, 1, doorH - 1, 'rgba(120,90,70,.5)');
      rect(g, dx + 2, -doorH + 7, doorW - 4, 1, 'rgba(120,90,70,.35)');
      rect(g, dx + doorW - 6, -14, 2, 4, '#f2d27c');
      rect(g, dx - 3, -6, doorW + 6, 3, '#cbbba0');

      // 도어 옆 회전 삼색 등 — 미용실의 상징
      const bx = 14, bTop = -30, bH = 21;
      rect(g, bx + 2, bTop - 2, 2, 2, '#8f989b');
      rect(g, bx - 1, bTop - 1, 8, 2, '#8f989b');
      rect(g, bx, bTop, 6, bH, '#fbf7f0');
      for (let y = 0; y < bH; y++) {
        for (let x = 0; x < 6; x++) {
          const k = (x + y) % 9;
          if (k < 3) rect(g, bx + x, bTop + y, 1, 1, '#d8484f');
          else if (k < 6) rect(g, bx + x, bTop + y, 1, 1, '#fbf7f0');
          else rect(g, bx + x, bTop + y, 1, 1, '#3f6fb0');
        }
      }
      rect(g, bx, bTop, 1, bH, '#c9c2b2');
      rect(g, bx + 5, bTop, 1, bH, '#c9c2b4');
      rect(g, bx - 1, bTop + bH, 8, 2, '#8f989b');
      rect(g, bx + 2, bTop + bH + 2, 2, 4, '#8f989b');
      rect(g, bx - 1, bTop + bH + 6, 8, 2, '#b0a996');

      // 차양 — 민트·흰 줄, 물결 끝
      const ay = -36, aH = 6;
      rect(g, -half - 2, ay, wallW + 4, aH, '#fdf7ee');
      for (let i = 0; i < 11; i++) rect(g, -half - 2 + i * 9, ay, 9, aH, i % 2 ? '#fdf7ee' : mint);
      for (let i = 0; i < 11; i++) rect(g, -half - 2 + i * 9, ay + aH, 9, 2, i % 2 ? mint : '#fdf7ee');
      rect(g, -half - 2, ay + aH - 1, wallW + 4, 1, 'rgba(70,60,50,.14)');

      // 지붕 — 기와 줄과 용마루
      poly(g, [[-half - 7, rB], [half + 7, rB], [half * 0.46, rT], [-half * 0.46, rT]], '#cf7f8a');
      poly(g, [[-half - 4, rB - 3], [half + 4, rB - 3], [half * 0.44, rT + 2], [-half * 0.44, rT + 2]], '#f0aab2');
      for (let i = 1; i < 5; i++) {
        const t = i / 5;
        const y = (rB - 3) + ((rT + 2) - (rB - 3)) * t;
        const hw = (half + 4) * (1 - t * 0.55);
        rect(g, -hw, y, hw * 2, 1, '#e296a0');
      }
      rect(g, -half * 0.46, rT - 1, half * 0.92, 3, '#bb6a76');
      rect(g, -half - 7, rB, wallW + 14, 2, 'rgba(60,40,30,.25)');

      // 간판 — 가위·빗 아이콘
      const sy = rT - 16;
      rect(g, -30, sy + 14, 3, 8, wood);
      rect(g, 27, sy + 14, 3, 8, wood);
      rect(g, -34, sy, 68, 16, wood);
      rect(g, -32, sy + 2, 64, 12, '#fdf4ec');
      rect(g, -32, sy + 13, 64, 1, '#f0dccd');
      scissorsGlyph(g, -20, sy + 8, 1.0, '#c9615a');
      // 빗
      rect(g, 3, sy + 4, 16, 3, '#8fc6c0');
      for (let i = 0; i < 6; i++) rect(g, 4 + i * 2.5, sy + 7, 1, 4, '#8fc6c0');
      rect(g, -7, sy + 4, 1, 1, '#f2c14e');
      rect(g, 23, sy + 9, 1, 1, '#f2c14e');

      // 문 옆 화분
      rect(g, -half + 1, -10, 8, 4, '#b98a60');
      ellipse(g, -half + 5, -13, 4.6, 3.4, '#6cbb6e');
      ellipse(g, -half + 2, -15, 3.2, 2.6, '#8ad07a');
      ellipse(g, -half + 8, -15, 3.0, 2.4, '#7cc46f');
      rect(g, -half + 4, -17, 1, 1, '#f08fa6');
      rect(g, -half + 7, -14, 1, 1, '#f7e9a0');
    });
  }

  // 가위 글리프 — 위아래 두 날과 고리 두 개
  function scissorsGlyph(g, cx, cy, k, col) {
    const s = k || 1;
    const R = function (x, y, w, h) { rect(g, cx + x * s, cy + y * s, Math.max(1, w * s), Math.max(1, h * s), col); };
    // 날 두 개(엇갈린 X자)
    for (let i = 0; i < 6; i++) {
      R(-6 + i * 0.9, -5 + i * 1.6, 1.2, 1.6);
      R(5 - i * 0.9, -5 + i * 1.6, 1.2, 1.6);
    }
    // 손잡이 고리
    ellipse(g, cx - 4 * s, cy + 5 * s, 2.6 * s, 2.4 * s, col);
    ellipse(g, cx + 4 * s, cy + 5 * s, 2.6 * s, 2.4 * s, col);
    ellipse(g, cx - 4 * s, cy + 5 * s, 1.2 * s, 1.1 * s, '#fdf4ec');
    ellipse(g, cx + 4 * s, cy + 5 * s, 1.2 * s, 1.1 * s, '#fdf4ec');
    // 이음못
    rect(g, cx - 0.6, cy + 0.4, Math.max(1, 1.2 * s), Math.max(1, 1.2 * s), '#6b4a2e');
  }

  // 실내 전신 거울 — 나무 틀에 살짝 기운 유리
  function salonMirror() {
    return sprite('salon_mirror', 22, 42, function (g) {
      rect(g, -8, -38, 16, 34, '#a9794f');
      rect(g, -7, -37, 14, 32, '#e8f4f2');
      rect(g, -7, -37, 14, 1, '#ffffff');
      rect(g, -6, -36, 11, 30, '#cfe6ea');
      poly(g, [[-6, -36], [-2, -36], [-6, -6], [-6, -14]], 'rgba(255,255,255,.55)');
      rect(g, -5, -33, 2, 10, 'rgba(255,255,255,.75)');
      rect(g, -3, -30, 1, 5, 'rgba(255,255,255,.6)');
      // 틀 장식
      rect(g, -8, -38, 16, 2, '#c0956a');
      rect(g, -8, -6, 16, 2, '#c0956a');
      rect(g, -8, -20, 1, 14, '#c0956a');
      rect(g, 7, -20, 1, 14, '#c0956a');
      // 받침 — 살짝 벌어진 두 다리
      rect(g, -6, -4, 2, 4, '#8a5f3f');
      rect(g, 4, -4, 2, 4, '#8a5f3f');
      rect(g, -8, -1, 16, 1, '#8a5f3f');
      ellipse(g, 0, -0.2, 9, 1.6, 'rgba(40,64,36,.16)');
    }, 2);
  }

  // 미용 의자 — 등받이·팔걸이·발판이 달린 회전 의자
  function salonChair() {
    return sprite('salon_chair', 22, 26, function (g) {
      // 등받이
      rect(g, -6, -20, 12, 12, '#8fc6c0');
      rect(g, -6, -20, 12, 2, '#a9dcd5');
      rect(g, -5, -18, 10, 8, '#7fb8b2');
      // 좌석
      rect(g, -7, -9, 14, 4, '#8fc6c0');
      rect(g, -7, -9, 14, 1, '#a9dcd5');
      // 팔걸이
      rect(g, -9, -12, 3, 2, '#d8d2c4');
      rect(g, 6, -12, 3, 2, '#d8d2c4');
      // 기둥·발판
      rect(g, -1, -5, 3, 5, '#c9c2b2');
      rect(g, -5, -1, 11, 2, '#b0a996');
      rect(g, -7, 0, 15, 1, '#8f989b');
      ellipse(g, 0, -0.4, 9, 1.8, 'rgba(40,64,36,.18)');
    }, 3);
  }

  // 샴푸대 — 등을 기대고 누울 수 있는 세면대
  function salonBasin() {
    return sprite('salon_basin', 26, 24, function (g) {
      // 세면대 그릇
      ellipse(g, 0, -12, 9.5, 4.4, '#f6fbfb');
      ellipse(g, 0, -12.6, 8.0, 3.6, '#bfe0e4');
      ellipse(g, 0, -12.4, 4.4, 2.2, '#7fb6bf');
      // 수전
      rect(g, -1, -18, 2, 6, '#c9c2b2');
      rect(g, -1, -19, 5, 2, '#c9c2b2');
      rect(g, 3, -18, 1, 2, '#9aa4a6');
      // 몸 받침대
      rect(g, -7, -10, 14, 3, '#8fc6c0');
      rect(g, -7, -10, 14, 1, '#a9dcd5');
      // 다리
      rect(g, -4, -7, 2, 7, '#b0a996');
      rect(g, 2, -7, 2, 7, '#b0a996');
      rect(g, -7, -1, 14, 2, '#c9c2b2');
      ellipse(g, 0, -0.4, 10, 1.8, 'rgba(40,64,36,.16)');
    }, 3);
  }

  // 미용 제품 선반 — 색색의 병과 스프레이가 꽂힌 작은 진열장
  function salonProducts() {
    return sprite('salon_products', 26, 34, function (g) {
      rect(g, -11, -14, 22, 14, '#b98a60');
      rect(g, -11, -14, 22, 2, '#d2a878');
      rect(g, -9, -12, 18, 10, '#a1734f');
      rect(g, -11, -26, 22, 2, '#c0956a');
      rect(g, -11, -22, 22, 2, '#c0956a');
      // 병들 — 1단
      [[-9, '#e08a92'], [-5, '#8fc6c0'], [-1, '#f2c14e'], [3, '#a9a0dc'], [7, '#f0aab2']].forEach(function (b, i) {
        const h = 4 + (i % 3);
        rect(g, b[0], -14 - h, 3, h, b[1]);
        rect(g, b[0], -14 - h, 3, 1, 'rgba(255,255,255,.55)');
        rect(g, b[0] + 1, -15 - h, 1, 1, '#4a4038');
      });
      // 병들 — 2단(위)
      [[-8, '#8fc27a'], [-4, '#e08a92'], [1, '#7fb6bf'], [5, '#f2c14e']].forEach(function (b, i) {
        const h = 3 + (i % 2);
        rect(g, b[0], -22 - h, 2, h, b[1]);
        rect(g, b[0], -22 - h, 2, 1, 'rgba(255,255,255,.5)');
      });
      // 스프레이 한 통
      rect(g, -6, -32, 3, 6, '#cfe6ea');
      rect(g, -6, -33, 3, 1, '#f0aab2');
      ellipse(g, 0, -0.4, 10, 1.9, 'rgba(40,64,36,.16)');
    }, 2);
  }

  // ☀️ 2027-01-01(?v=20270101c) 미용실 태닝 기계 — 세워진 UV 태닝 부스(salon_tanning · 30×52 · ax 15 · ay 48)
  //     · 크림빛 프레임 + 금빛 캐노피(햇빛 램프 바) + 오렌지·골드 UV 발광 글래스 + 앞 조작 패널
  //     · 외곽선은 까만·초진갈색 금지 — 카라멜·골드·오렌지·크림 톤만 씁니다
  //     · 가까이 가면 game.js도 [☀️ 태닝하기] → #tanningModal (피부톤 0~100 슬라이더)
  function salonTanning() {
    return sprite('salon_tanning', 30, 52, function (g) {
      // 바닥 그림자
      ellipse(g, 0, -1, 13.5, 2.6, 'rgba(110,74,40,.24)');
      // ── 받침 플랫폼(크림 타일 + 황금 띠) ──
      rect(g, -13, -6, 26, 5, '#e9c896');
      rect(g, -13, -6, 26, 1, '#fff0d2');
      rect(g, -13, -2, 26, 1, '#c99a62');
      set(g, -12, -5, '#fff6e4'); set(g, 11, -5, '#fff6e4');
      // ── 캐노피(둥근 금빛 지붕 — 계단식 아치) ──
      rect(g, -9, -45, 18, 1, '#ffcf86');
      rect(g, -12, -44, 24, 1, '#f6bd78');
      rect(g, -13, -43, 26, 6, '#f2b266');
      rect(g, -11, -42, 22, 1, '#ffd58c');
      rect(g, -13, -38, 26, 1, '#c98d4c');
      // 햇살 램프 바(캐노피 아래 UV 램프)
      rect(g, -10, -37, 20, 2, '#ffd76f');
      rect(g, -10, -37, 20, 1, '#fff4c6');
      set(g, -8, -36, '#fff085'); set(g, -2, -36, '#fff085'); set(g, 4, -36, '#fff085'); set(g, 8, -36, '#fff085');
      // ── 부스 틀(왼·오른 기둥) ──
      rect(g, -13, -37, 3, 31, '#d7ab78');
      rect(g, -13, -37, 1, 31, '#f2d0a4');
      rect(g, -11, -37, 1, 31, '#b98452');
      rect(g, 10, -37, 3, 31, '#d7ab78');
      rect(g, 10, -37, 1, 31, '#f2d0a4');
      rect(g, 12, -37, 1, 31, '#b98452');
      // ── 글래스 몸통 — 위에서 아래로 오렌지빛 UV 글로우 ──
      rect(g, -10, -35, 20, 29, '#ffe7ad');
      rect(g, -10, -35, 20, 1, '#fff6d0');
      rect(g, -9, -33, 18, 4, '#ffe08f');
      rect(g, -9, -29, 18, 7, '#ffd070');
      rect(g, -9, -22, 18, 9, '#ffbe5c');
      rect(g, -9, -13, 18, 7, '#f7a94e');
      // UV 광선 줄 — 위 램프에서 내려오는 은은한 발광 점선
      for (let x = -7; x <= 5; x += 3) {
        for (let y = -32; y <= -9; y += 3) {
          set(g, x, y, y < -20 ? '#fff4c6' : '#ffe2a0');
        }
      }
      // 유리 반사 하이라이트
      rect(g, -9, -34, 1, 10, 'rgba(255,255,255,.55)');
      set(g, -8, -33, 'rgba(255,255,255,.7)'); set(g, -8, -25, '#fff6d0'); set(g, 6, -18, '#ffe9b8');
      set(g, -6, -15, '#fff0c0');
      // 램프 밑 연한 빛 번짐
      rect(g, -8, -34, 16, 1, 'rgba(255,255,255,.28)');
      // ── 앞 조작 패널(오른쪽 아래) ──
      rect(g, 1, -12, 9, 10, '#f6e4bf');
      rect(g, 1, -12, 9, 1, '#fff6df');
      rect(g, 1, -3, 9, 1, '#d4b47e');
      rect(g, 2, -11, 7, 4, '#5fbfb2'); rect(g, 2, -11, 7, 1, '#8fe0d4');
      set(g, 3, -10, '#ffffff'); set(g, 5, -9, '#d6fff7'); set(g, 7, -10, '#fff085');
      ellipse(g, 4, -5, 1.4, 1.4, '#e78a4e'); set(g, 3, -5, '#ffc08a');
      rect(g, 7, -6, 2, 2, '#f2c14e'); set(g, 7, -6, '#fff0b0');
      // 문 손잡이(왼쪽 기둥 안쪽)
      rect(g, -9, -20, 1, 4, '#c98d4c'); set(g, -9, -21, '#ffe2a0');
      // ── 반짝 별가루(햇살 램프 위·모서리) ──
      rect(g, -11, -47, 1, 3, '#fff6d0'); rect(g, -12, -46, 3, 1, '#fff6d0');
      rect(g, 10, -47, 1, 3, '#fff0b0'); rect(g, 9, -46, 3, 1, '#fff0b0');
      set(g, 0, -46, '#fff6d0'); set(g, 8, -39, '#fff6d0'); set(g, -6, -40, '#fff4c6');
      set(g, 14, -28, '#ffe2a0'); set(g, -14, -32, '#ffe2a0');
    }, 4);
  }

  // 가위·빗을 든 미용사 — 다른 NPC와 같은 20×26 비율
  function stylist() {
    return npcSprite('stylist', 4, function (g) {
      apron(g, '#8fc6c0', '#6ea9a4', true);
      // 앞치마 목걸이 끈
      rect(g, -3, -10, 1, 2, '#6ea9a4');
      rect(g, 2, -10, 1, 2, '#6ea9a4');
      // 머리 위 작은 머리끈·빗
      rect(g, 5, -9, 1, 6, '#f2a6b4');
      rect(g, 6, -9, 1, 3, '#f2a6b4');
      // 손에 든 가위
      rect(g, -7, -5, 2, 2, '#c9c2b2');
      rect(g, 5, -5, 2, 2, '#c9c2b2');
      ellipse(g, 0, -0.3, 6.4, 2.2, 'rgba(40,64,36,.2)');
    });
  }

  /* ------------------------------------------------------------------ 🥃 바닷가 재즈바 「로우 타이드」 */
  // 평지붕(네모) 건물 — 지붕이 뾰족하지 않은 네모난 상자 형태라 해변 통행을 가리지 않습니다.
  // 어두운 벽돌 벽 + 아래쪽 세로 원목 널, 따뜻한 호박색 창문, 지붕 위로 내민 「LOW TIDE」 간판.

  // 칵테일 잔 도트 글리프 — cx, cy는 잔의 윗변 가운데
  function cocktailGlyph(g, cx, cy, glass, drink) {
    // 잔(역삼각형) — 위가 넓고 아래가 좁은 마티니 잔
    for (let i = 0; i < 4; i++) rect(g, cx - 4 + i, cy + i, 9 - i * 2, 1, glass);
    rect(g, cx - 4, cy, 9, 1, glass);
    rect(g, cx - 1, cy + 4, 2, 1, glass);      // 잔줄기
    rect(g, cx, cy + 5, 1, 2, glass);
    rect(g, cx - 3, cy + 7, 7, 1, glass);      // 받침
    // 잔 안의 술빛
    rect(g, cx - 3, cy + 1, 7, 1, drink);
    rect(g, cx - 2, cy + 2, 5, 1, drink);
    // 올리브
    ellipse(g, cx + 1, cy + 2, 1.2, 1.2, '#a8c46a');
  }

  // 음표 글리프 — x, y는 왼쪽 위
  function noteGlyph(g, x, y, color) {
    ellipse(g, x + 1, y + 6, 1.8, 1.4, color);
    rect(g, x + 2, y, 1, 7, color);
    rect(g, x + 3, y, 2, 1, color);
    rect(g, x + 4, y + 1, 1, 2, color);
  }

  function jazzBarBuilding(o) {
    const key = 'jazzbar';
    const wallW = 108, wallH = 54, roof = 11;
    const w = wallW + 36, h = wallH + roof + 46;
    return sprite(key, w, h, function (g) {
      const half = wallW / 2;
      const brick = '#453734', brickDark = '#362b29', brickLight = '#5a463e';
      const mortar = 'rgba(22,16,14,.44)';
      const wood = '#3a2a22', woodLight = '#513a2c', woodDark = '#241a15';
      const brass = '#d8ac4e', brassDark = '#a97f2e', brassLight = '#ffe6a8';
      shadow(g, half + 10, 9, 0.3);

      // 기단 — 모래에 살짝 잠긴 낮은 석재
      rect(g, -half - 5, -9, wallW + 10, 9, '#4b4038');
      rect(g, -half - 5, -9, wallW + 10, 2, '#61544b');
      for (let i = 0; i < 8; i++) rect(g, -half + i * 14, -6, 1, 5, '#3d342d');

      // 아래쪽 — 세로 원목 널 벽 (허리 높이)
      rect(g, -half, -20, wallW, 12, wood);
      for (let x = -half; x < half; x += 9) {
        rect(g, x, -20, 1, 12, woodDark);
        rect(g, x + 1, -20, 1, 12, 'rgba(255,220,180,.07)');
      }
      rect(g, -half, -20, wallW, 2, brassDark);
      rect(g, -half, -19, wallW, 1, brass);
      // 널 벽 아래 그늘
      rect(g, -half, -10, wallW, 2, 'rgba(16,10,8,.34)');

      // 위쪽 — 어두운 벽돌 벽
      rect(g, -half, -wallH, wallW, wallH - 20, brick);
      for (let y = -wallH + 4; y < -22; y += 6) {
        rect(g, -half, y, wallW, 1, mortar);
        const off = (((y + wallH) / 6) | 0) % 2 ? 0 : 7;
        for (let x = -half + off; x < half; x += 14) rect(g, x, y, 1, 6, mortar);
      }
      // 벽돌 결 — 드문드문 밝은 벽돌과 그늘
      for (let i = 0; i < 30; i++) {
        const bx = -half + 1 + Math.floor(hash2(i, 1, 77) * (wallW - 4));
        const by = -wallH + 2 + Math.floor(hash2(i, 2, 78) * (wallH - 24));
        rect(g, bx, by, 3, 1, hash2(i, 3, 79) > 0.62 ? 'rgba(255,190,150,.10)' : 'rgba(16,10,8,.20)');
      }
      // 벽 모서리 기둥
      rect(g, -half, -wallH, 4, wallH, woodDark);
      rect(g, half - 4, -wallH, 4, wallH, woodDark);
      rect(g, -half + 1, -wallH, 1, wallH - 10, woodLight);
      rect(g, half - 3, -wallH, 1, wallH - 10, 'rgba(0,0,0,.28)');

      // 창문 두 개 — 호박색 불빛, 나무 창틀 십자 살대, 창턱 화분 (어닝과 겹치지 않게 바깥쪽으로)
      [ -50, 24 ].forEach(function (wx, idx) {
        rect(g, wx - 3, -48, 28, 24, woodDark);
        rect(g, wx - 2, -47, 26, 22, woodLight);
        rect(g, wx, -45, 22, 18, '#ffce7a');
        rect(g, wx, -45, 22, 5, '#ffe6b0');
        rect(g, wx + 10, -45, 2, 18, woodLight);
        rect(g, wx, -37, 22, 2, woodLight);
        // 유리에 비친 불빛
        rect(g, wx + 2, -43, 5, 2, 'rgba(255,255,255,.55)');
        rect(g, wx + 14, -34, 4, 1, 'rgba(255,255,255,.35)');
        // 창턱과 작은 화분
        rect(g, wx - 4, -25, 30, 2, woodLight);
        if (idx === 0) {
          rect(g, wx + 2, -28, 3, 3, '#5f9e5a');
          rect(g, wx + 9, -29, 2, 4, '#6cbb6e');
          rect(g, wx + 16, -27, 3, 2, '#4f8f56');
        } else {
          ellipse(g, wx + 5, -27, 3, 2, '#c9544a');
          ellipse(g, wx + 14, -27, 2.6, 2, '#e8b64c');
        }
      });

      // 문 — 짙은 원목, 가운데 둥근 창, 놋쇠 손잡이
      const doorW = 26, doorH = 32;
      rect(g, -doorW / 2 - 4, -doorH - 4, doorW + 8, doorH + 4, woodDark);
      rect(g, -doorW / 2 - 2, -doorH - 2, doorW + 4, doorH + 2, '#6d4a33');
      rect(g, -doorW / 2 - 2, -doorH - 2, doorW + 4, 1, '#8a6242');
      rect(g, -doorW / 2, -doorH, doorW, doorH, '#5d4130');
      rect(g, -doorW / 2 + 3, -doorH + 3, doorW - 6, 11, '#6d4c37');
      rect(g, -doorW / 2 + 3, -doorH + 17, doorW - 6, 11, '#6d4c37');
      for (let i = 0; i < 3; i++) rect(g, -doorW / 2 + 3, -doorH + 6 + i * 9, doorW - 6, 1, 'rgba(24,14,10,.45)');
      // 문 위 둥근 창 — 따뜻한 빛
      ellipse(g, 0, -doorH + 9, 5, 4, '#ffd98a');
      ellipse(g, 0, -doorH + 9, 3.4, 2.6, '#fff0c8');
      rect(g, -5, -doorH + 9, 10, 1, woodLight);
      // 손잡이
      rect(g, doorW / 2 - 8, -doorH + 18, 2, 3, brass);
      rect(g, doorW / 2 - 9, -doorH + 21, 4, 1, brassDark);
      // 문틈 불빛과 현관 발판 — 문 아래로 새어 나오는 따뜻한 빛
      rect(g, -doorW / 2, -1, doorW, 1, 'rgba(255,206,120,.80)');
      rect(g, -doorW / 2 + 2, 0, doorW - 4, 2, 'rgba(255,198,110,.30)');
      // 문 앞 잔디·모래 위로 번지는 불빛
      ellipse(g, 0, 2.5, 26, 5, 'rgba(255,196,110,.10)');
      ellipse(g, 0, 1.5, 17, 3.5, 'rgba(255,206,128,.14)');
      rect(g, -doorW / 2 - 5, -4, doorW + 10, 4, '#6b5d4d');
      rect(g, -doorW / 2 - 5, -4, doorW + 10, 1, 'rgba(232,182,76,.45)');

      // 문 위 어닝(차양) — 바닷빛 줄무늬 캔버스 (창문을 가리지 않게 문 폭보다 조금 넓게만)
      poly(g, [[-25, -33], [25, -33], [22, -41], [-22, -41]], '#2f5a5e');
      for (let x = -21; x < 21; x += 10) {
        poly(g, [[x, -33], [x + 4, -33], [x + 4, -41], [x, -41]], '#d6c9a8');
      }
      rect(g, -25, -34, 50, 2, 'rgba(16,26,26,.42)');
      rect(g, -25, -33, 50, 1, 'rgba(255,255,255,.18)');
      rect(g, -21, -32, 42, 1, 'rgba(255,206,120,.28)');
      // 어닝 끝 물방울 술
      for (let x = -24; x < 25; x += 6) rect(g, x, -33, 2, 3, 'rgba(214,201,168,.85)');

      // 어닝 아래 벽등 두 개 — 따뜻한 등불
      [ -19, 19 ].forEach(function (lx) {
        rect(g, lx - 1, -26, 2, 5, brassDark);
        rect(g, lx - 4, -21, 8, 2, brassDark);
        rect(g, lx - 3, -19, 6, 6, '#2b211a');
        rect(g, lx - 2, -18, 4, 4, '#ffcf6e');
        rect(g, lx - 1, -17, 2, 2, '#fff3c4');
        rect(g, lx - 3, -13, 6, 1, brassDark);
      });

      // ── 지붕 처마(평지붕) — 네모난 상자 윗면, 놋쇠 마감 ──
      rect(g, -half - 6, -wallH - roof, wallW + 12, roof, '#2f3b3f');
      rect(g, -half - 6, -wallH - roof, wallW + 12, 3, '#3d4b50');
      rect(g, -half - 6, -wallH - 2, wallW + 12, 2, 'rgba(10,14,16,.42)');
      rect(g, -half - 6, -wallH - roof + 3, wallW + 12, 1, 'rgba(216,172,78,.35)');
      // 처마 아래 전구 줄
      for (let x = -half + 3; x < half - 2; x += 9) {
        rect(g, x, -wallH + 1, 1, 2, brassDark);
        rect(g, x - 1, -wallH + 3, 3, 2, (Math.round((x + half) / 9) % 2) ? '#ffd98a' : '#ffeec2');
      }

      // ── 「LOW TIDE」 간판 — 지붕 위로 네모나게 내민 판 ──
      rect(g, -50, -84, 100, 19, '#171e22');
      rect(g, -50, -84, 100, 1, brassDark);
      rect(g, -50, -66, 100, 1, brassDark);
      rect(g, -50, -84, 1, 19, brassDark);
      rect(g, 49, -84, 1, 19, brassDark);
      rect(g, -48, -82, 96, 15, 'rgba(120,196,210,.08)');
      // 간판을 떠받치는 기둥 두 개
      rect(g, -30, -66, 2, 4, brassDark);
      rect(g, 28, -66, 2, 4, brassDark);
      // 칵테일 잔 + LOW TIDE
      cocktailGlyph(g, -36, -81, '#9ed8e2', '#e8b64c');
      pixelText(g, 'LOW TIDE', -22, -79, 1, '#9ed8e2');
      pixelText(g, 'LOW TIDE', -22, -79, 1, 'rgba(226,250,255,.45)');
      noteGlyph(g, 32, -81, 'rgba(158,216,226,.75)');
      // 간판 은은한 빛 번짐
      rect(g, -46, -81, 92, 1, 'rgba(190,238,248,.28)');
    }, 6);
  }

  // 앞쪽 안내 푯말 — 모래에 꽂은 나무 팻말 (기둥만 막힘)
  function jazzSign() {
    return sprite('jazzsign', 34, 44, function (g) {
      ellipse(g, 0, 0, 8, 2, 'rgba(90,70,44,.20)');
      rect(g, -1, -18, 2, 18, '#5b3f2b');
      rect(g, -1, -18, 1, 18, '#6f4f37');
      // 판
      rect(g, -16, -40, 32, 24, '#3a2a22');
      rect(g, -16, -40, 32, 2, '#54392b');
      rect(g, -16, -18, 32, 2, '#241a15');
      rect(g, -15, -39, 30, 20, '#20180f');
      // 칵테일 잔 + LOW TIDE
      cocktailGlyph(g, -10, -37, '#f2d7a0', '#e8b64c');
      pixelText(g, 'LOW', -4, -38, 1, '#ffe6a8');
      pixelText(g, 'TIDE', -4, -31, 1, '#ffe6a8');
      noteGlyph(g, 9, -30, 'rgba(158,216,226,.9)');
      // 판못
      rect(g, -13, -38, 1, 1, '#d8ac4e');
      rect(g, 12, -38, 1, 1, '#d8ac4e');
    }, 3);
  }

  // 바 백(Bar Back) 진열장 — 짙은 원목 장에 어두운 와인병·호박색 위스키병·오크통·매달린 잔
  // (책장처럼 보이지 않도록 병은 둥근 어깨·가는 목·뚜껑·라벨로 그립니다)
  function bottleGlyph(g, x, baseY, w, h, body, cap, label) {
    // 몸통 — 아래는 반듯하고 어깨는 둥글게
    rect(g, x, baseY - h, w, h, body);
    ellipse(g, x + w / 2, baseY - h + 0.5, w / 2, 2.2, body);
    // 목과 뚜껑
    rect(g, x + w / 2 - 1, baseY - h - 3, 2, 4, body);
    rect(g, x + w / 2 - 1.5, baseY - h - 4, 3, 2, cap);
    // 라벨과 유리 하이라이트
    if (label) {
      rect(g, x + 1, baseY - Math.round(h * 0.52), w - 2, 3, label);
      rect(g, x + 1, baseY - Math.round(h * 0.52), w - 2, 1, 'rgba(255,255,255,.35)');
    }
    rect(g, x + 1, baseY - h + 2, 1, Math.max(2, h - 4), 'rgba(255,255,255,.22)');
    rect(g, x + w - 2, baseY - h + 2, 1, Math.max(2, h - 4), 'rgba(0,0,0,.20)');
  }

  // 매달린 와인잔 — 컵 + 가는 줄기 + 받침
  function wineGlassGlyph(g, cx, topY, glass, wine) {
    ellipse(g, cx, topY + 4, 2.6, 3.2, glass);
    rect(g, cx - 2, topY + 1, 5, 1, glass);
    if (wine) rect(g, cx - 1.5, topY + 5, 3, 1, wine);
    rect(g, cx, topY + 7, 1, 3, glass);
    rect(g, cx - 2, topY + 10, 5, 1, glass);
    rect(g, cx, topY + 9, 1, 1, 'rgba(255,255,255,.55)');
  }

  function jazzShelf() {
    return sprite('jazz_shelf', 52, 62, function (g) {
      // 장 본체 — 짙은 호두나무
      rect(g, -24, -50, 48, 50, '#2a1d16');
      rect(g, -24, -50, 48, 2, '#3f2c21');
      rect(g, -24, -50, 2, 50, '#1b120d');
      rect(g, 22, -50, 2, 50, '#1b120d');
      // 안쪽 등불 — 은은한 호박색 빛
      const glow = 'rgba(255,186,105,.10)';
      rect(g, -22, -47, 44, 42, glow);
      rect(g, -20, -46, 40, 3, 'rgba(255,206,140,.16)');

      // 잔 걸이(놋쇠 봉)와 매달린 와인잔 세 개
      rect(g, -20, -45, 40, 1, '#a97f2e');
      rect(g, -20, -45, 40, 1, 'rgba(232,196,112,.7)');
      [-13, -3, 7, 15].forEach(function (gx, i) {
        wineGlassGlyph(g, gx, -43, 'rgba(214,240,245,.62)', i % 2 ? 'rgba(140,40,60,.55)' : null);
      });

      // 1단 선반 — 와인·위스키병
      rect(g, -22, -31, 44, 2, '#6b4a32');
      rect(g, -22, -31, 44, 1, '#8a6344');
      bottleGlyph(g, -19, -31, 6, 11, '#2f4a34', '#8a2b3a', '#efe6cf');   // 진한 초록 와인
      bottleGlyph(g, -11, -31, 5, 10, '#5c1f2b', '#c9a15a', '#f2ead4');   // 레드 와인
      bottleGlyph(g, -4, -31, 6, 12, '#b4702a', '#3a2a1a', '#f7e9c8');    // 호박색 위스키
      bottleGlyph(g, 3, -31, 5, 10, '#3f5f52', '#d8ac4e', '#e8f0e2');     // 그린 리큐어
      bottleGlyph(g, 10, -31, 6, 11, '#7b3f1c', '#241a15', '#f2d7a0');    // 브랜디

      // 2단 선반 — 잔과 작은 병들
      rect(g, -22, -17, 44, 2, '#6b4a32');
      rect(g, -22, -17, 44, 1, '#8a6344');
      bottleGlyph(g, -19, -17, 5, 8, '#cfe6ea', '#a9bcc6', 'rgba(255,255,255,.35)');  // 맑은 보드카
      bottleGlyph(g, -12, -17, 6, 9, '#8a5a2a', '#d8ac4e', '#f7ecd6');
      bottleGlyph(g, -4, -17, 5, 8, '#4a2f4a', '#c9a15a', '#e8dcef');
      // 잔 두 개 — 칵테일 잔
      cocktailGlyph(g, 7, -23, 'rgba(214,240,245,.75)', '#e8b64c');
      cocktailGlyph(g, 15, -23, 'rgba(214,240,245,.75)', '#c9544a');

      // 아래 장 — 오크통과 서랍
      rect(g, -22, -13, 44, 13, '#3a2a22');
      rect(g, -22, -13, 44, 1, '#54392b');
      // 오크통
      ellipse(g, -12, -6, 7, 6, '#7a5330');
      rect(g, -19, -9, 14, 3, '#8a5f38');
      rect(g, -19, -4, 14, 1, '#a97f2e');
      rect(g, -19, -10, 14, 1, '#a97f2e');
      rect(g, -13, -10, 1, 8, 'rgba(60,38,20,.35)');
      // 서랍 두 개
      rect(g, 0, -10, 10, 7, '#4a3529');
      rect(g, 12, -10, 8, 7, '#4a3529');
      rect(g, 0, -10, 10, 1, '#5f4636');
      rect(g, 12, -10, 8, 1, '#5f4636');
      rect(g, 4, -7, 2, 1, '#d8ac4e');
      rect(g, 15, -7, 2, 1, '#d8ac4e');
      ellipse(g, 0, -0.2, 24, 2, 'rgba(10,8,6,.32)');
    }, 3);
  }

  // 바 카운터 — 짙은 원목 상판 + 놋쇠 발치기 + 잔·병 소품
  function jazzBarCounter() {
    return sprite('jazz_bar', 148, 56, function (g) {
      ellipse(g, 0, -0.5, 74, 4, 'rgba(10,8,6,.32)');
      // 앞면 — 세로 널
      rect(g, -70, -30, 140, 30, '#3a2a22');
      for (let x = -70; x < 70; x += 10) {
        rect(g, x, -30, 1, 30, '#241a15');
        rect(g, x + 1, -30, 1, 30, 'rgba(255,220,180,.05)');
      }
      // 발치기 놋쇠 관
      rect(g, -68, -9, 136, 2, '#a97f2e');
      rect(g, -68, -9, 136, 1, '#e8c470');
      for (let x = -64; x < 68; x += 22) rect(g, x, -12, 2, 3, '#8a682a');
      // 상판 — 짙은 나무, 두꺼운 앞 코
      rect(g, -74, -38, 148, 9, '#6b4a32');
      rect(g, -74, -38, 148, 2, '#8a6344');
      rect(g, -74, -30, 148, 2, '#4a3529');
      rect(g, -74, -38, 148, 1, 'rgba(255,230,190,.28)');
      // 상판 위 소품 — 가운데(마스터 얼굴 앞)를 비우고 양옆 끝으로 몰아 둡니다
      // 왼쪽 끝: 잔 두 개와 작은 접시
      rect(g, -68, -46, 4, 8, 'rgba(200,240,245,.75)');
      rect(g, -68, -46, 4, 1, '#f4feff');
      rect(g, -62, -44, 5, 6, 'rgba(200,240,245,.65)');
      rect(g, -62, -44, 5, 1, '#f4feff');
      ellipse(g, -54, -40, 6, 2, '#d9cfb8');
      ellipse(g, -54, -41, 4, 1.4, '#c9bda2');
      // 오른쪽 끝: 병·촛불·영수증
      rect(g, 58, -50, 5, 12, '#3f5f52');
      rect(g, 58, -52, 5, 2, '#d8ac4e');
      rect(g, 59, -48, 3, 5, 'rgba(255,255,255,.20)');
      rect(g, 48, -47, 6, 9, 'rgba(255,214,150,.22)');
      rect(g, 50, -45, 2, 4, '#fff0c0');
      ellipse(g, 51, -47, 1.6, 2.4, '#ffd070');
      rect(g, 48, -38, 6, 1, 'rgba(216,172,78,.6)');
      rect(g, 66, -40, 6, 3, '#efe7d2');
    }, 4);
  }

  // 바 스툴 — 가죽 방석 + 놋쇠 다리 (장식)
  function jazzStool() {
    return sprite('jazz_stool', 22, 32, function (g) {
      ellipse(g, 0, 0, 9, 2, 'rgba(10,8,6,.26)');
      rect(g, -7, -18, 2, 18, '#6b4a32');
      rect(g, 5, -18, 2, 18, '#6b4a32');
      rect(g, -8, -22, 16, 1, '#a97f2e');
      // 방석
      ellipse(g, 0, -24, 9, 4, '#4a2f2a');
      ellipse(g, 0, -25, 8, 3.4, '#7d3f3a');
      ellipse(g, 0, -26, 7, 2.6, '#944a42');
      rect(g, -6, -27, 4, 1, 'rgba(255,200,160,.28)');
    }, 3);
  }

  // 그랜드 피아노 — 검은 광택 몸통, 열린 뚜껑, 건반, 악보대
  function jazzPiano() {
    return sprite('jazz_piano', 108, 76, function (g) {
      ellipse(g, 0, -0.5, 52, 5, 'rgba(6,6,8,.34)');
      // 다리 세 개
      rect(g, -40, -16, 3, 16, '#1d1b1f');
      rect(g, 37, -16, 3, 16, '#1d1b1f');
      rect(g, -2, -14, 3, 14, '#1d1b1f');
      rect(g, -41, -3, 5, 3, '#a97f2e');
      rect(g, 36, -3, 5, 3, '#a97f2e');
      // 몸통 — 옆에서 비스듬히 본 그랜드 (왼쪽이 뚜껑 열린 쪽)
      poly(g, [[-46, -18], [30, -18], [44, -26], [44, -44], [-30, -44], [-46, -30]], '#141216');
      poly(g, [[-44, -20], [28, -20], [40, -28], [40, -42], [-29, -42], [-44, -29]], '#232026');
      // 광택
      poly(g, [[-38, -27], [-24, -40], [8, -40], [-14, -28]], 'rgba(255,255,255,.09)');
      // 열린 뚜껑
      poly(g, [[-44, -44], [6, -44], [-8, -62], [-52, -58]], '#1b191d');
      poly(g, [[-42, -45], [3, -45], [-9, -59], [-48, -56]], '#2a272d');
      rect(g, -44, -45, 48, 2, '#0e0d10');
      // 뚜껑 받침대
      rect(g, 6, -52, 2, 9, '#8a682a');
      // 건반 — 앞쪽 아래, 흰 건반과 검은 건반
      rect(g, -38, -22, 56, 8, '#0f0e11');
      rect(g, -37, -21, 54, 5, '#f2ecdd');
      for (let i = 0; i < 18; i++) rect(g, -36 + i * 3, -21, 1, 5, 'rgba(60,52,44,.55)');
      for (let i = 0; i < 12; i++) {
        if (i % 7 === 2 || i % 7 === 6) continue;
        rect(g, -35 + i * 3, -21, 2, 3, '#15141a');
      }
      // 악보대
      rect(g, -18, -34, 26, 2, '#2c2830');
      rect(g, -16, -40, 22, 7, '#e9e0cb');
      rect(g, -14, -38, 14, 1, 'rgba(120,104,84,.6)');
      rect(g, -14, -36, 10, 1, 'rgba(120,104,84,.5)');
      // 금장 명판
      rect(g, -6, -27, 12, 2, '#a97f2e');
    }, 4);
  }

  // 작은 테이블 — 둥근 상판 + 촛불
  function jazzTable() {
    return sprite('jazz_table', 48, 40, function (g) {
      ellipse(g, 0, 0, 16, 3, 'rgba(10,8,6,.26)');
      rect(g, -2, -18, 4, 18, '#3a2a22');
      ellipse(g, 0, -18, 12, 3, '#2a1f1a');
      // 상판
      ellipse(g, 0, -24, 20, 7, '#4a3529');
      ellipse(g, 0, -25, 18, 6, '#6b4a32');
      ellipse(g, 0, -26, 16, 5, '#7d5a3e');
      // 촛불 (유리잔)
      rect(g, -2, -34, 5, 8, 'rgba(255,214,150,.20)');
      rect(g, 0, -32, 1, 4, '#fff0c0');
      ellipse(g, 0.5, -34, 1.4, 2, '#ffd070');
      rect(g, -2, -26, 5, 1, 'rgba(216,172,78,.55)');
      // 잔 하나
      rect(g, 9, -30, 3, 4, 'rgba(200,240,245,.7)');
      rect(g, 9, -30, 3, 1, '#f4feff');
      rect(g, 10, -26, 1, 2, 'rgba(200,240,245,.7)');
    }, 4);
  }

  // 벤토우 의자 — 짙은 원목, 둥근 등받이
  function jazzChair(o) {
    const face = (o && o.face) || 'up';
    return sprite('jazz_chair:' + face, 26, 34, function (g) {
      ellipse(g, 0, 0, 8, 2, 'rgba(10,8,6,.22)');
      rect(g, -7, -8, 2, 8, '#3a2a22');
      rect(g, 5, -8, 2, 8, '#3a2a22');
      rect(g, -8, -10, 16, 3, '#6b4a32');
      rect(g, -8, -10, 16, 1, '#8a6344');
      // 등받이 — 위쪽(뒤쪽)으로
      rect(g, -7, -26, 2, 16, '#4a3529');
      rect(g, 5, -26, 2, 16, '#4a3529');
      rect(g, -8, -30, 16, 5, '#6b4a32');
      rect(g, -8, -30, 16, 1, '#8a6344');
      rect(g, -6, -28, 12, 1, 'rgba(20,14,10,.28)');
    }, 3);
  }

  // 벽에 거는 「LOW TIDE」 네온 명판 — 작은 음표와 함께
  function jazzWallSign() {
    return sprite('jazz_wall_sign', 72, 26, function (g) {
      rect(g, -34, -20, 68, 18, '#141a1e');
      rect(g, -34, -20, 68, 1, '#3a4c54');
      rect(g, -34, -3, 68, 1, '#3a4c54');
      rect(g, -34, -20, 1, 18, '#3a4c54');
      rect(g, 33, -20, 1, 18, '#3a4c54');
      rect(g, -32, -18, 64, 14, 'rgba(120,196,210,.10)');
      cocktailGlyph(g, -24, -17, '#9ed8e2', '#e8b64c');
      pixelText(g, 'LOW TIDE', -12, -16, 1, '#9ed8e2');
      pixelText(g, 'LOW TIDE', -12, -16, 1, 'rgba(226,250,255,.35)');
      noteGlyph(g, 22, -17, 'rgba(158,216,226,.8)');
    }, 0);
  }

  // 과묵한 바텐더 「마스터」 — 확정 참고 그림대로: 짙은 흑갈색 웨이브 가르마 · 굵은 콧수염 ·
  // 흰 셔츠 + 버건디 넥타이 + 어두운 조끼 (다른 NPC와 같은 20×26 비율, 도트로 직접 그립니다)
  function jazzMaster() {
    // 머리 위 여백 3px을 더 둡니다 — 머리카락 윗선이 그림 가장자리에 딱 붙어 '잘린 것처럼'
    // 보이던 문제 (2026-12-18 사용자 지적). 발밑 기준(ay)은 그대로라 발 위치는 변하지 않습니다.
    return sprite('jazz-master', 20, 29, function (g) {
      const skin = '#f6dcc2', skinShade = '#e3c0a2', skinLight = '#fff0dd';
      const hair = '#4a3f42', hairDark = '#2d2629', hairLight = '#6e5f61';
      const vest = '#241f22', vestEdge = '#141114';
      const shirt = '#f7f1e4';
      const wine = '#6f2333';
      // 발밑 그림자
      ellipse(g, 0, 0.7, 6.2, 2.0, 'rgba(8,12,16,.32)');
      // 구두 · 바지
      rect(g, -4, -6, 3, 6, '#232733');
      rect(g, 1, -6, 3, 6, '#232733');
      rect(g, -4, -6, 1, 6, '#171a22');
      rect(g, 3, -6, 1, 6, '#171a22');
      rect(g, -5, -1, 4, 1, '#101218');
      rect(g, 1, -1, 4, 1, '#101218');
      // 흰 셔츠 몸통
      rect(g, -5, -15, 10, 9, shirt);
      rect(g, -5, -15, 10, 1, '#fffdf7');
      rect(g, -5, -7, 10, 1, '#e3dbca');
      // 어두운 조끼 — 양옆 패널과 놋쇠 단추, 작은 칵테일 배지
      rect(g, -5, -15, 3, 9, vest);
      rect(g, 2, -15, 3, 9, vest);
      rect(g, -5, -15, 1, 9, vestEdge);
      rect(g, 4, -15, 1, 9, vestEdge);
      rect(g, -3, -13, 1, 1, '#d8ac4e');
      rect(g, 2, -13, 1, 1, '#d8ac4e');
      rect(g, -3, -9, 1, 1, '#b8913c');
      rect(g, 2, -9, 1, 1, '#b8913c');
      rect(g, 2, -14, 1, 1, '#e8c470');   // 배지
      // 셔츠 깃과 버건디 넥타이
      rect(g, -3, -15, 2, 1, '#fffdf7');
      rect(g, 1, -15, 2, 1, '#fffdf7');
      rect(g, -1, -14, 2, 5, wine);
      rect(g, 0, -14, 1, 5, '#8a3346');
      rect(g, -1, -9, 2, 1, '#54202a');
      // 목
      rect(g, -2, -16, 4, 1, skinShade);
      // 얼굴 — 밝은 피부, 살짝 넓은 미중년 인상
      rect(g, -4, -22, 8, 6, skin);
      rect(g, -3, -16, 6, 1, skinShade);
      rect(g, -5, -21, 1, 3, skinShade);
      rect(g, 4, -21, 1, 3, skinShade);
      rect(g, -4, -22, 3, 1, skinLight);
      // 눈썹 · 눈매 — 차분하게 내리깐 눈
      rect(g, -3, -20, 3, 1, hairDark);
      rect(g, 1, -20, 3, 1, hairDark);
      rect(g, -3, -19, 2, 1, '#2b2333');
      rect(g, 1, -19, 2, 1, '#2b2333');
      rect(g, -3, -19, 1, 1, '#54465c');
      rect(g, 2, -19, 1, 1, '#54465c');
      rect(g, -2, -18, 1, 1, 'rgba(227,192,162,.6)');
      rect(g, 1, -18, 1, 1, 'rgba(227,192,162,.6)');
      // 코와 굵은 콧수염 — 끝을 살짝 올려 세련되게
      rect(g, 0, -18, 1, 1, skinShade);
      rect(g, -2, -17, 5, 1, hairDark);
      rect(g, -3, -18, 1, 1, hairDark);
      rect(g, 2, -18, 1, 1, hairDark);
      rect(g, -2, -16, 4, 1, 'rgba(45,38,41,.55)');
      // 웨이브 흑갈색 가르마 — 풍성하게, 눈은 가리지 않게
      // 머리 꼭대기를 살짝 둥글게 — 위쪽 한 줄이 평평하게 잘린 듯 보이지 않게 (2026-12-18)
      rect(g, -3, -24, 6, 1, hair);
      rect(g, -4, -23, 8, 1, hair);
      rect(g, -3, -24, 3, 1, hairLight);
      rect(g, -5, -22, 10, 2, hair);
      rect(g, -5, -22, 10, 1, hairLight);
      rect(g, -6, -21, 1, 4, hair);
      rect(g, 5, -21, 1, 4, hair);
      rect(g, -6, -22, 3, 1, hair);
      rect(g, 3, -22, 3, 1, hair);
      rect(g, 2, -21, 1, 2, hairDark);    // 가르마 선
      rect(g, -5, -21, 3, 1, hair);       // 왼쪽으로 내린 웨이브
      rect(g, -5, -20, 1, 1, hair);
      rect(g, 4, -21, 1, 2, hair);        // 오른쪽 옆머리
      rect(g, -3, -22, 2, 1, hairLight);  // 결 · 광택
      rect(g, 3, -22, 1, 1, hairLight);
      rect(g, -6, -19, 1, 1, hairDark);
      rect(g, 5, -18, 1, 1, hairDark);
    }, 4);
  }
  /* ---------------- 🏬 상가별 실내 소품 (2026-12-17) ---------------- */
  // 상가 안이 책장만 있던 것을 콘셉트별로 채웁니다 — 빵집은 빵 진열대·바구니,
  // 잡화점은 유리병 진열대·걸이 진열·과일 상자, 분양소는 사진·장난감·물그릇,
  // 미용실은 잡지꽂이·염색 견본판, 홀덤펍은 딜러·다트판·규칙판, 마피아 회관은 게시판·옷걸이·찬장.

  /* 빵집 빵 진열대 (2026-12-18) — 벽을 따라 나란히 서는 3단 나무 선반.
     세 채가 조금씩 다른 빵을 담아 진열장이 똑같이 반복돼 보이지 않게 했습니다.
       v 0 : 바게트·둥근 빵·크루아상·소금빵 (기본)
       v 1 : 금속 쟁반에 가지런히 담은 롤빵
       v 2 : 바구니와 페이스트리(크루아상·단팥빵) */
  const BREAD = {
    crust: '#c98b52', mid: '#d79a5b', light: '#e7b273', pale: '#f2cd94',
    gloss: '#fbe3b8', line: 'rgba(140,95,50,.42)'
  };

  // 둥근 빵 — 위쪽이 밝고 가운데에 칼집 두 줄
  function breadLoaf(g, x, y, rx, ry, tone) {
    ellipse(g, x, y, rx, ry, tone || BREAD.mid);
    ellipse(g, x - rx * 0.28, y - ry * 0.34, rx * 0.52, ry * 0.42, BREAD.light);
    rect(g, x - 1, y - ry * 0.9, 1, Math.max(1, ry * 0.8), BREAD.line);
    rect(g, x + 2, y - ry * 0.9, 1, Math.max(1, ry * 0.6), BREAD.line);
  }

  // 눕힌 바게트 — 길쭉한 빵에 사선 칼집
  function breadBaguette(g, x, y, len, tone) {
    const h = len / 2;
    ellipse(g, x, y, h, 2.7, tone || BREAD.mid);
    ellipse(g, x, y - 1.1, Math.max(1, h - 1.5), 1.2, BREAD.light);
    const step = (len - 6) / 2;
    for (let i = 0; i < 3; i++) rect(g, x - h + 2 + i * step, y - 2.4, 2.4, 1, BREAD.gloss);
  }

  // 크루아상 — 가운데가 볼록한 초승달
  function breadCroissant(g, x, y, tone) {
    ellipse(g, x - 3, y + 0.7, 2.6, 1.9, tone || BREAD.mid);
    ellipse(g, x + 3, y + 0.7, 2.6, 1.9, tone || BREAD.mid);
    ellipse(g, x, y - 0.9, 3, 2.4, BREAD.light);
    rect(g, x - 1, y - 2.8, 2, 1, BREAD.gloss);
  }

  // 소금빵 — 반들반들한 겉면에 소금 알갱이
  function breadSalt(g, x, y) {
    ellipse(g, x, y, 3.5, 2.6, '#e2a765');
    ellipse(g, x, y - 1, 2.5, 1.4, BREAD.pale);
    rect(g, x - 2, y - 2.8, 1, 1, '#fff8e6');
    rect(g, x + 1, y - 1.8, 1, 1, '#fff8e6');
  }

  // 단팥빵 — 가운데 검은깨
  function breadAnpan(g, x, y) {
    ellipse(g, x, y, 3.6, 2.7, BREAD.mid);
    ellipse(g, x - 1, y - 1.2, 2.2, 1.3, BREAD.light);
    rect(g, x, y - 2, 1, 1, '#4a3226');
    rect(g, x + 2, y - 1, 1, 1, '#4a3226');
  }

  // 가는 쟁반 — 빵을 가지런히 담는 판 (나무 선반에 어울리는 따뜻한 회색)
  function breadTray(g, x, y, w) {
    rect(g, x - w / 2, y - 1, w, 2.4, '#cfc7b6');
    rect(g, x - w / 2, y - 1, w, 1, '#eae4d8');
    rect(g, x - w / 2, y + 1.4, w, 0.8, '#a69c88');
  }

  // 가격표 — 선반 앞 턱에 붙은 작은 흰 팻말
  function breadTag(g, x, y) {
    rect(g, x, y, 5, 2.6, '#f7f1e2');
    rect(g, x, y, 5, 0.6, '#ffffff');
    rect(g, x + 1, y + 1, 3, 0.8, 'rgba(120,95,70,.55)');
  }

  // 나무 진열장 뼈대 — 맨 윗판 · 기둥 · 선반 두 단 · 아래 받침
  function breadFrame(g) {
    rect(g, -16, -42, 32, 38, '#8a5f3f');   // 뒤판
    rect(g, -16, -42, 32, 1, '#7b5337');
    // 맨 윗판 — 두툼한 나무 판 위에 빵을 올려 둡니다 (빵이 허공에 뜨지 않게)
    rect(g, -19, -45, 38, 3, '#c99a6b');
    rect(g, -19, -45, 38, 1, '#e9c496');
    rect(g, -19, -42.6, 38, 0.6, '#9c6f47');
    // 옆 기둥
    rect(g, -18, -42, 3, 42, '#b98a5c');
    rect(g, -18, -42, 1, 42, '#e0b585');
    rect(g, 15, -42, 3, 42, '#b98a5c');
    rect(g, 17, -42, 1, 42, '#e0b585');
    // 선반 두 단
    [-28, -16].forEach(function (y) {
      rect(g, -16, y, 32, 3, '#c99a6b');
      rect(g, -16, y, 32, 1, '#e6bd8c');
      rect(g, -16, y + 2.4, 32, 0.8, '#9c6f47');
    });
    // 아래 받침
    rect(g, -18, -4, 36, 4, '#a3744d');
    rect(g, -18, -4, 36, 1, '#c99a6b');
  }

  function breadRack(o) {
    const v = (o && o.v) ? (o.v | 0) : 0;
    const key = v === 1 ? 'bread_rack#1' : (v === 2 ? 'bread_rack#2' : 'bread_rack');
    return sprite(key, 42, 56, function (g) {
      shadow(g, 15, 3, 0.2);
      breadFrame(g);
      if (v === 1) {
        // ── 쟁반에 담은 롤빵 ──
        [-10, -3.4, 3.4, 10].forEach(function (x) { breadLoaf(g, x, -47.2, 3.2, 2.2, BREAD.light); });
        breadTray(g, 0, -28, 30);
        [-11, -4, 3, 10].forEach(function (x) { breadLoaf(g, x, -32.4, 3, 2, BREAD.pale); });
        [-8, -1, 6, 12].forEach(function (x) { breadLoaf(g, x, -30.2, 3.4, 2.6, BREAD.mid); });
        breadTray(g, 0, -16, 30);
        [-11, -4, 3, 10].forEach(function (x) { breadSalt(g, x, -18.5); });
        breadTag(g, 4, -13.4);
        // 아래 칸 — 문 두 짝이 달린 수납장
        rect(g, -14, -13, 28, 9, '#b08356');
        rect(g, -14, -13, 28, 1, '#d9ab7a');
        rect(g, -12.5, -11.6, 11.6, 7, '#a3744d');
        rect(g, -12.5, -11.6, 11.6, 1, '#c99a6b');
        rect(g, 0.9, -11.6, 11.6, 7, '#a3744d');
        rect(g, 0.9, -11.6, 11.6, 1, '#c99a6b');
        rect(g, -2, -8.6, 1.6, 1.6, '#f2d27c');
        rect(g, 0.8, -8.6, 1.6, 1.6, '#f2d27c');
      } else if (v === 2) {
        // ── 바구니와 페이스트리 ──
        // 맨 윗판에 바구니 두 개 — 바구니마다 갓 구운 둥근 빵
        [-9.5, 7].forEach(function (cx) {
          rect(g, cx - 7, -45, 14, 5.5, '#d8b072');
          rect(g, cx - 7, -45, 14, 1, '#eacb96');
          for (let i = 0; i < 3; i++) rect(g, cx - 7 + i * 4.6, -44.2, 1, 4.6, 'rgba(150,110,60,.30)');
          breadLoaf(g, cx - 3.4, -46.6, 3.2, 2.2, BREAD.light);
          breadLoaf(g, cx + 3.2, -46.2, 3, 2, BREAD.mid);
        });
        [-11, -5.5, 0, 5.5, 11].forEach(function (x, i) { breadCroissant(g, x, -29.5, i % 2 ? BREAD.light : BREAD.mid); });
        breadTag(g, -5, -13.4);
        [-11, -3.6, 3.8, 11].forEach(function (x) { breadAnpan(g, x, -18.5); });
        // 아래 칸 — 갓 구운 빵을 식히는 나무 쟁반
        breadTray(g, 0, -13, 30);
        [-9, -1, 7].forEach(function (x) { breadLoaf(g, x, -15.4, 3.6, 2.4, BREAD.mid); });
      } else {
        // ── 바게트와 둥근 빵 ──
        breadBaguette(g, -8, -47.8, 15, BREAD.mid);
        breadBaguette(g, 8, -47.4, 12, BREAD.light);
        [-10.5, 0.5, 9.5].forEach(function (x, i) {
          breadLoaf(g, x, -31.4, 4.8, 3.4, i === 1 ? BREAD.light : BREAD.mid);
        });
        breadCroissant(g, -11, -18.6, BREAD.mid);
        breadCroissant(g, -3, -18.6, BREAD.light);
        breadSalt(g, 5.5, -18.6);
        breadSalt(g, 12.5, -18.4);
        breadTag(g, -13, -13.4);
        // 아래 칸 — 바구니에 담아 둔 갓 구운 빵
        rect(g, -14, -13, 28, 9, '#d8b072');
        rect(g, -14, -13, 28, 1, '#eacb96');
        for (let i = 0; i < 4; i++) rect(g, -14 + i * 7.2, -12, 1, 8, 'rgba(150,110,60,.30)');
        breadLoaf(g, -8, -15.2, 3.8, 2.6, BREAD.light);
        breadLoaf(g, 0, -15.6, 4, 2.8, BREAD.mid);
        breadLoaf(g, 8, -15.2, 3.6, 2.4, BREAD.pale);
      }
    });
  }

  // 빵집 — 오븐 옆에 둔 자루. 갓 구운 바게트를 꽂아 두어 빵집다운 소품이 됩니다.
  function flourSack() {
    return sprite('flour_sack', 26, 40, function (g) {
      shadow(g, 9, 2.6, 0.22);
      // 자루 — 아래는 넓고 목은 좁은 삼베 자루
      rect(g, -9, -6, 18, 6, '#b99a6b');        // 밑동
      rect(g, -8, -13, 16, 8, '#b99a6b');       // 몸통
      rect(g, -6.5, -18, 13, 6, '#b99a6b');     // 목
      rect(g, -9, -6, 18, 1, '#cbb083');
      rect(g, -8, -13, 16, 1, 'rgba(120,90,50,.20)');
      rect(g, -6.5, -18, 1.4, 12, '#d3b789');   // 왼쪽 빛
      rect(g, 5.2, -18, 1.4, 12, '#8f7346');    // 오른쪽 그늘
      rect(g, -9, -1.6, 18, 1.6, '#87683e');
      // 자루 주름
      rect(g, -4, -11, 1, 5, 'rgba(120,90,50,.22)');
      rect(g, 2, -12, 1, 6, 'rgba(120,90,50,.22)');
      // 조여 맨 목끈
      rect(g, -7, -18.6, 14, 2.2, '#a9825a');
      rect(g, -7, -18.6, 14, 1, '#c9ab7c');
      // 꽂아 둔 바게트 세 개 (목 위로 비죽)
      [[-4.2, -27.5, '#d79a5b'], [0.6, -29, '#c98b52'], [5.2, -26.5, '#e7b273']].forEach(function (b) {
        ellipse(g, b[0], b[1], 2.6, 7.4, b[2]);
        ellipse(g, b[0] - 0.8, b[1] - 1.4, 1.1, 4.8, BREAD.light);
        [0, 1, 2].forEach(function (i) {
          rect(g, b[0] - 1.9, b[1] - 4.4 + i * 3, 1.8, 1, BREAD.gloss);
        });
      });
      // 흘린 밀가루
      rect(g, 7, -2, 4, 1, '#f6efdf');
      rect(g, -11, -1.4, 3.5, 1, '#f6efdf');
    });
  }

  // 빵집 — 바닥에 놓인 빵 바구니
  function breadBasket() {
    return sprite('bread_basket', 28, 24, function (g) {
      shadow(g, 9, 2.4, 0.18);
      rect(g, -11, -10, 22, 10, '#d8b072');
      rect(g, -11, -10, 22, 1, '#eacb96');
      for (let i = 0; i < 4; i++) rect(g, -11 + i * 6, -9, 1, 9, 'rgba(150,110,60,.35)');
      ellipse(g, -5, -13, 5, 3.4, '#e7b273');
      ellipse(g, 3, -14, 5.4, 3.6, '#d79a5b');
      ellipse(g, 8, -12, 3.4, 2.6, '#f2cd94');
      rect(g, -7, -15, 3, 1, '#fbe3b8');
      rect(g, 1, -16, 3, 1, '#c98b52');
      rect(g, -11, -7, 22, 2, '#f4ead6');
    });
  }

  // 잡화점 — 유리병·단지가 층층이 놓인 진열대
  function jarShelf() {
    return sprite('jar_shelf', 40, 50, function (g) {
      shadow(g, 15, 3, 0.2);
      rect(g, -17, -42, 34, 42, '#a3744d');
      rect(g, -15, -40, 30, 38, '#8a5f3f');
      [-40, -29, -18].forEach(function (y) { rect(g, -17, y, 34, 3, '#c99a6b'); rect(g, -17, y, 34, 1, '#e0b585'); });
      // 병·단지
      const jars = [
        [-11, -46, 6, '#f2d27c'], [-3, -46, 6, '#cfe6ef'], [5, -46, 6, '#e4715a'],
        [-12, -35, 7, '#8fd6a0'], [-3, -35, 7, '#f0c2d0'], [6, -35, 7, '#b28bd1'],
        [-11, -24, 6, '#f2d27c'], [-2, -24, 6, '#9fd0e0'], [7, -24, 6, '#e4a26a']
      ];
      jars.forEach(function (j) {
        rect(g, j[0], j[1], 5, j[2], j[3]);
        rect(g, j[0], j[1], 5, 1, 'rgba(255,255,255,.55)');
        rect(g, j[0] + 1, j[1] - 2, 3, 2, '#8a5f3f');
        rect(g, j[0] + 1, j[1] + 2, 1, j[2] - 4, 'rgba(255,255,255,.45)');
      });
      // 아래 칸 — 작은 상자와 병
      rect(g, -14, -14, 12, 10, '#c99a6b');
      rect(g, -14, -14, 12, 1, '#e0b585');
      rect(g, 2, -14, 9, 12, '#cfe6ef');
      rect(g, 3, -12, 7, 6, '#f0aab2');
    });
  }

  // 잡화점 — 벽 쪽에 기대어 생활용품을 걸어 둔 진열대
  function goodsRack() {
    return sprite('goods_rack', 40, 52, function (g) {
      shadow(g, 14, 3, 0.2);
      rect(g, -17, -44, 3, 44, '#a3744d');
      rect(g, 14, -44, 3, 44, '#a3744d');
      rect(g, -17, -44, 34, 3, '#c99a6b');
      rect(g, -17, -24, 34, 2, '#c99a6b');
      // 위 — 프라이팬과 국자
      ellipse(g, -8, -34, 6.4, 5, '#b8b3a6');
      ellipse(g, -8, -34, 4.6, 3.4, '#98937f');
      rect(g, -8, -43, 2, 8, '#8a8580');
      rect(g, 4, -40, 2, 12, '#a8a29a');
      ellipse(g, 5, -29, 2.8, 2.2, '#c9c2b2');
      // 중간 — 밧줄 두루마리와 작은 바구니
      ellipse(g, -8, -21, 6, 4, '#d8b072');
      ellipse(g, -8, -21, 3, 2, '#b98a5c');
      rect(g, 2, -26, 10, 12, '#c99a6b');
      rect(g, 2, -26, 10, 1, '#e0b585');
      for (let i = 0; i < 3; i++) rect(g, 3 + i * 3, -25, 1, 10, 'rgba(120,84,50,.32)');
      // 아래 — 빗자루와 양동이
      rect(g, -13, -18, 2, 18, '#b98a5c');
      rect(g, -15, -6, 6, 6, '#d9c48e');
      rect(g, 8, -14, 8, 14, '#a8b6bd');
      rect(g, 8, -14, 8, 1, '#c8d4d9');
      rect(g, 11, -16, 2, 2, '#8a969c');
    });
  }

  // 잡화점 — 과일·채소를 담은 나무 상자
  function produceBin() {
    return sprite('produce_bin', 36, 28, function (g) {
      shadow(g, 12, 2.6, 0.2);
      rect(g, -15, -16, 30, 16, '#c99a6b');
      rect(g, -15, -16, 30, 2, '#e0b585');
      rect(g, -15, -9, 30, 1, '#8a5f3f');
      rect(g, -15, -16, 2, 16, '#a3744d');
      rect(g, 13, -16, 2, 16, '#a3744d');
      // 사과·당근·양배추
      ellipse(g, -9, -19, 4.2, 3.2, '#e05a56');
      ellipse(g, -2, -20, 4.4, 3.4, '#e08a3a');
      ellipse(g, 5, -19, 4.2, 3.2, '#8fc27a');
      ellipse(g, 11, -18, 3.6, 2.8, '#e05a56');
      rect(g, -10, -22, 1, 1, '#ff9a90');
      rect(g, 4, -22, 1, 1, '#b8e0a0');
      rect(g, -2, -24, 2, 2, '#6aab5e');
    });
  }

  // 분양소 — 벽에 걸린 분양된 아이들 사진
  function wallPhoto() {
    return sprite('wall_photo', 28, 26, function (g) {
      rect(g, -13, -24, 26, 21, '#8a5f3f');
      rect(g, -13, -24, 26, 2, '#a8785a');
      rect(g, -11, -22, 22, 16, '#f4ead6');
      // 발도장
      ellipse(g, 0, -11, 3.4, 2.8, '#d9a3a3');
      ellipse(g, -5, -15, 1.8, 1.6, '#d9a3a3');
      ellipse(g, -1.6, -17, 1.8, 1.6, '#d9a3a3');
      ellipse(g, 2.4, -17, 1.8, 1.6, '#d9a3a3');
      ellipse(g, 6, -15, 1.8, 1.6, '#d9a3a3');
      rect(g, -9, -8, 18, 1, 'rgba(170,140,110,.35)');
    });
  }

  // 분양소 — 바닥에 굴러다니는 장난감 공과 뼈다귀
  function petToy() {
    return sprite('pet_toy', 24, 14, function (g) {
      ellipse(g, 0, -6, 5.4, 5, '#e08a92');
      ellipse(g, -1.6, -8, 2, 1.8, 'rgba(255,255,255,.5)');
      rect(g, -8, -2, 16, 1, 'rgba(40,64,36,.14)');
    });
  }

  // 분양소 — 물그릇
  function waterBowl() {
    return sprite('water_bowl', 20, 12, function (g) {
      ellipse(g, 0, -4, 8, 4, '#b8b3a6');
      ellipse(g, 0, -4.6, 6.4, 3, '#74c8e4');
      ellipse(g, -1.6, -5.4, 2, 1, 'rgba(255,255,255,.6)');
      rect(g, -7, -2, 14, 1, 'rgba(40,64,36,.14)');
    });
  }

  // 미용실 — 잡지를 꽂아 둔 꽂이
  function magazineRack() {
    return sprite('magazine_rack', 30, 34, function (g) {
      shadow(g, 10, 2.6, 0.2);
      rect(g, -12, -24, 24, 24, '#b98a60');
      rect(g, -12, -24, 24, 2, '#d2a878');
      // 꽂힌 잡지 — 표지 색
      [[-10, '#f0aab2'], [-4, '#8fc6c0'], [2, '#f2c14e'], [7, '#a9a0dc']].forEach(function (m, i) {
        rect(g, m[0], -22 + i, 5, 18 - i, m[1]);
        rect(g, m[0], -22 + i, 5, 1, 'rgba(255,255,255,.6)');
      });
      rect(g, -13, -2, 26, 2, '#8a5f3f');
      rect(g, -11, -8, 22, 1, 'rgba(90,60,40,.25)');
    });
  }

  // 미용실 — 벽에 건 염색 견본판
  function hairBoard() {
    return sprite('hair_board', 32, 26, function (g) {
      rect(g, -15, -24, 30, 22, '#8a5f3f');
      rect(g, -15, -24, 30, 2, '#a8785a');
      rect(g, -13, -22, 26, 18, '#fbf3e2');
      // 머리카락 색 견본 10칸
      const cols = ['#2b2b33', '#5a3a28', '#8a5a34', '#c98b52', '#f0d79a', '#e08a92', '#b28bd1', '#7fb6bf', '#8fc27a', '#d9a3a3'];
      cols.forEach(function (c, i) {
        rect(g, -11 + (i % 5) * 5, -20 + Math.floor(i / 5) * 8, 4, 6, c);
      });
      rect(g, -13, -22, 26, 1, 'rgba(170,140,110,.3)');
    });
  }

  // 홀덤펍 — 바 뒤에 선 딜러(마스터). 다른 NPC와 같은 20×26 비율, AI 없이 고정 대사만
  function pubDealer() {
    return npcSprite('pub_dealer', 0, function (g) {
      // 검은 조끼 + 나비넥타이 + 흰 셔츠
      vest(g, '#2f3238', '#1e2126');
      rect(g, -2, -11, 4, 1, '#b8453f');
      rect(g, -1, -10, 2, 1, '#8f332e');
      // 셔츠 소매 단추
      rect(g, -6, -6, 1, 1, '#fdf4dd');
      rect(g, 5, -6, 1, 1, '#fdf4dd');
      // 손에 든 카드 한 장
      rect(g, -8, -5, 4, 5, '#fdf4dd');
      rect(g, -7, -4, 1, 2, '#b8453f');
      // 이름표
      rect(g, 3, -8, 3, 2, '#f2c14e');
    });
  }

  // 홀덤펍 — 벽에 걸린 다트판
  function dartboard() {
    return sprite('dartboard', 26, 26, function (g) {
      ellipse(g, 0, -13, 11, 11, '#3a2f28');
      ellipse(g, 0, -13, 9, 9, '#e8d9b8');
      ellipse(g, 0, -13, 6, 6, '#b8453f');
      ellipse(g, 0, -13, 3, 3, '#4f8c56');
      ellipse(g, 0, -13, 1.2, 1.2, '#2b2b33');
      // 다트 두 개
      rect(g, 4, -9, 4, 1, '#c9c2b2');
      rect(g, 8, -10, 2, 2, '#e08a3a');
      rect(g, -7, -18, 4, 1, '#c9c2b2');
      rect(g, -9, -19, 2, 2, '#7fb6bf');
    });
  }

  // 홀덤펍 — 벽에 붙은 오늘의 게임 안내판
  function pubNotice() {
    return sprite('pub_notice', 30, 24, function (g) {
      rect(g, -14, -22, 28, 20, '#2f2a24');
      rect(g, -14, -22, 28, 2, '#8a5a34');
      rect(g, -12, -20, 24, 16, '#3d362e');
      // 분필 글씨 대신 줄과 카드 무늬
      rect(g, -10, -17, 12, 1, 'rgba(244,234,214,.55)');
      rect(g, -10, -14, 16, 1, 'rgba(244,234,214,.35)');
      rect(g, -10, -11, 9, 1, 'rgba(244,234,214,.35)');
      rect(g, 5, -14, 5, 8, '#fdf4dd');
      rect(g, 7, -12, 1, 3, '#b8453f');
    });
  }

  // 마피아 회관 — 벽에 걸린 게시판(수배 전단)
  function mafiaNotice() {
    return sprite('mafia_notice', 34, 26, function (g) {
      rect(g, -16, -24, 32, 22, '#4a3626');
      rect(g, -16, -24, 32, 2, '#8a6a3c');
      rect(g, -14, -22, 28, 18, '#6d5638');
      // 전단 세 장
      [[-12, -20], [-2, -21], [7, -19]].forEach(function (p, i) {
        rect(g, p[0], p[1], 7, 9, '#e8dcc0');
        rect(g, p[0] + 1, p[1] + 1, 5, 3, i === 1 ? '#8a6a3c' : '#b8b3a6');
        rect(g, p[0] + 1, p[1] + 5, 5, 1, 'rgba(90,60,40,.4)');
        rect(g, p[0] + 3, p[1] - 1, 1, 1, '#b8453f');
      });
    });
  }

  // 마피아 회관 — 구석에 세워 둔 옷걸이
  function coatRack() {
    return sprite('coat_rack', 26, 56, function (g) {
      shadow(g, 8, 2.6, 0.2);
      rect(g, -1, -50, 3, 50, '#6f4a32');
      rect(g, -7, -2, 15, 2, '#5a3a28');
      // 가지
      rect(g, -7, -44, 7, 2, '#8a5f3f');
      rect(g, 2, -44, 6, 2, '#8a5f3f');
      rect(g, -1, -38, 9, 2, '#8a5f3f');
      // 걸린 코트와 모자
      rect(g, -8, -42, 8, 24, '#3a3f4a');
      rect(g, -8, -42, 8, 2, '#2b2f38');
      rect(g, 3, -40, 7, 20, '#4a3f3a');
      ellipse(g, 0, -52, 5, 2.4, '#2b2f38');
      rect(g, -5, -52, 10, 1, '#1e2126');
    });
  }

  // 마피아 회관 — 병과 잔을 놓아 둔 낮은 찬장
  function mafiaSideboard() {
    return sprite('mafia_sideboard', 46, 34, function (g) {
      shadow(g, 16, 3, 0.2);
      rect(g, -21, -20, 42, 20, '#5a3a28');
      rect(g, -21, -20, 42, 2, '#7a5236');
      rect(g, -19, -17, 18, 14, '#4a301f');
      rect(g, 1, -17, 18, 14, '#4a301f');
      rect(g, -3, -12, 4, 1, '#c9a469');
      rect(g, 0, -12, 1, 1, '#c9a469');
      // 위에 놓인 병과 잔
      rect(g, -16, -32, 4, 12, '#4f6a4a');
      rect(g, -17, -34, 6, 2, '#8a8580');
      rect(g, -8, -28, 3, 8, '#6a4a5a');
      rect(g, -9, -29, 5, 1, '#8a8580');
      rect(g, 2, -30, 4, 10, '#8a5a34');
      rect(g, 1, -31, 6, 1, '#c9a469');
      ellipse(g, 10, -22, 3.2, 2.2, '#cfe6ef');
      rect(g, 9, -25, 1, 4, '#cfe6ef');
      rect(g, 13, -22, 3, 2, '#cfe6ef');
    });
  }

  /* --- 🪑 공방 가구점 실내 소품 --- */
  // 팔기·업그레이드를 맡는 카운터 — 두툼한 원목 상판에 견본 쟁반·주문 장부·종·작은 램프를 가지런히.
  function workshopCounter() {
    return sprite('workshop_counter', 76, 36, function (g) {
      shadow(g, 34, 3, 0.2);
      // 상판
      rect(g, -36, -20, 72, 5, '#c99a6b');
      rect(g, -36, -20, 72, 1, '#e6bd8e');
      rect(g, -36, -15, 72, 1, 'rgba(70,45,28,.38)');
      // 앞면 — 테두리 안쪽으로 한 단 들어간 판자
      rect(g, -36, -14, 72, 13, '#b08356');
      rect(g, -36, -14, 2, 13, '#8a5f3f');
      rect(g, 34, -14, 2, 13, '#8a5f3f');
      rect(g, -34, -13, 33, 10, '#c09569');
      rect(g, -34, -13, 33, 1, '#dcb489');
      rect(g, 1, -13, 33, 10, '#c09569');
      rect(g, 1, -13, 33, 1, '#dcb489');
      rect(g, -1, -14, 2, 13, '#8a5f3f');
      // 상판 위 — 나무 견본 쟁반
      rect(g, -32, -24, 20, 5, '#8a6444');
      rect(g, -31, -23, 18, 3, '#e8dcc2');
      rect(g, -30, -23, 4, 3, '#c99a6b');
      rect(g, -25, -23, 4, 3, '#8a6448');
      rect(g, -20, -23, 4, 3, '#e0c79a');
      // 주문 장부
      rect(g, -8, -25, 12, 6, '#f7efdd');
      rect(g, -8, -25, 12, 1, '#fffaf0');
      rect(g, -8, -20, 12, 1, '#c9b79a');
      rect(g, -6, -23, 8, 1, 'rgba(150,120,90,.40)');
      rect(g, -6, -21, 5, 1, 'rgba(150,120,90,.30)');
      // 작은 램프 — 따뜻한 불빛
      rect(g, 12, -22, 4, 3, '#8a6a3c');
      poly(g, [[8, -26], [20, -26], [17, -33], [11, -33]], '#f2d9a8');
      rect(g, 8, -26, 12, 2, '#e0c187');
      rect(g, 11, -33, 6, 1, '#c9a469');
      rect(g, 9, -31, 10, 5, 'rgba(255,238,194,.55)');
      // 종
      ellipse(g, 26, -21, 3.4, 2.6, '#e0c187');
      rect(g, 24, -24, 4, 3, '#e0c187');
      rect(g, 25, -25, 2, 1, '#f2d9a8');
    });
  }

  // 공방 털보 아저씨 — 수염 난 목수. 플레이어와 같은 20×26 도트·같은 발밑 기준.
  function craftsman() {
    return npcSprite('craftsman', 1, function (g) {
      apron(g, '#a9793f', '#8a5f2f', true);
      // 목수 모자 (베레모 같은 납작 모자)
      rect(g, -5, -18, 10, 3, '#6b5b46');
      rect(g, -5, -18, 10, 1, '#8a7458');
      rect(g, -3, -21, 6, 3, '#6b5b46');
      rect(g, -3, -21, 2, 1, '#8a7458');
      // 수염 — 턱 밑까지 빽빽하게
      rect(g, -4, -14, 8, 4, '#e6ded2');
      rect(g, -3, -11, 6, 2, '#d8cfc2');
      rect(g, -2, -9, 4, 1, '#c9bfb0');
      rect(g, -1, -15, 2, 1, '#f2ece4');
      // 눈썹·눈
      rect(g, -3, -17, 2, 1, '#efeeea');
      rect(g, 1, -17, 2, 1, '#efeeea');
      rect(g, -3, -16, 1, 1, '#3a2f28');
      rect(g, 2, -16, 1, 1, '#3a2f28');
      // 허리끈과 망치
      rect(g, -4, -8, 8, 1, '#6b5b46');
      rect(g, 5, -9, 2, 2, '#8f989b');
      rect(g, 5, -12, 2, 4, '#8a6444');
      // 팔짱 대신 앞에 모아 쥐는 손
      rect(g, -6, -8, 2, 3, '#f0c8a2');
      rect(g, 4, -8, 2, 3, '#f0c8a2');
    });
  }

  // 목공 작업대 — 넓은 원목 상판에 바이스와 가지런한 나무 판, 아래에는 서랍 상자를 올린 선반
  function workbench() {
    return sprite('workbench', 50, 44, function (g) {
      shadow(g, 22, 3, 0.22);
      // 다리
      rect(g, -21, -16, 4, 16, '#8a5f3f');
      rect(g, 17, -16, 4, 16, '#8a5f3f');
      rect(g, -21, -16, 1, 16, '#7a5138');
      rect(g, 20, -16, 1, 16, '#7a5138');
      // 아래 선반과 서랍 상자
      rect(g, -19, -9, 38, 3, '#a3744d');
      rect(g, -19, -9, 38, 1, '#c99a6b');
      rect(g, -15, -18, 12, 9, '#b08356');
      rect(g, -15, -18, 12, 1, '#d8af83');
      rect(g, -10, -14, 2, 2, '#8a6444');
      // 상판 윗면 — 넓게 보이는 원목
      rect(g, -23, -34, 46, 13, '#c99a6b');
      rect(g, -23, -34, 46, 1, '#e6bd8e');
      rect(g, -22, -33, 44, 11, '#d8af83');
      for (let x = -18; x < 20; x += 7) rect(g, x, -31, 1, 9, 'rgba(150,110,70,.12)');
      // 앞면(두께)
      rect(g, -23, -21, 46, 5, '#a3744d');
      rect(g, -23, -21, 46, 1, '#8a5f3f');
      rect(g, -23, -17, 46, 1, 'rgba(58,36,20,.38)');
      // 상판 위 — 가지런히 놓인 나무 판 두 장
      rect(g, -19, -29, 22, 6, '#e8c79c');
      rect(g, -19, -29, 22, 1, '#f2d9b0');
      rect(g, -18, -31, 21, 2, '#f2d9b0');
      // 바이스 — 오른쪽 모서리에 단단히
      rect(g, 11, -32, 6, 7, '#7d8790');
      rect(g, 9, -30, 11, 3, '#8f989b');
      rect(g, 13, -34, 2, 2, '#6b747c');
      // 대패 한 자루
      rect(g, 2, -25, 9, 3, '#c9a469');
      rect(g, 3, -27, 7, 2, '#a9793f');
    });
  }

  // 나무 더미 — 켜 둔 판자를 반듯하게 쌓고 통나무 두 개를 옆에
  function woodPile() {
    return sprite('wood_pile', 36, 28, function (g) {
      shadow(g, 16, 3, 0.2);
      rect(g, -16, -6, 32, 6, '#b98a60');
      rect(g, -16, -6, 32, 1, '#c9a469');
      rect(g, -15, -10, 30, 4, '#c9a469');
      rect(g, -15, -10, 30, 1, '#d8af83');
      rect(g, -16, -15, 32, 5, '#d8af83');
      rect(g, -16, -15, 32, 1, '#e8c79c');
      rect(g, -16, -11, 32, 1, 'rgba(70,45,28,.28)');
      // 통나무 두 개
      ellipse(g, -11, -19, 5, 3.4, '#c09569');
      ellipse(g, -11, -19, 2.4, 1.6, '#a9793f');
      ellipse(g, 0, -20, 4.4, 3, '#c09569');
      ellipse(g, 0, -20, 2, 1.4, '#a9793f');
      rect(g, -6, -22, 12, 3, '#b98a60');
      // 비스듬히 기댄 판자 한 장
      rect(g, 10, -22, 5, 17, '#c99a6b');
      rect(g, 10, -22, 5, 1, '#dcb489');
    });
  }

  /* --- 🪑 공방 쇼룸 가구 — 실제 인테리어 세트처럼 --- */
  // 쇼룸 침대 — 세로 살대 머리판에 크림 매트리스, 베개 두 개, 세이지색 퀼트 이불과 발치 담요
  function showBed() {
    return sprite('show_bed', 46, 52, function (g) {
      shadow(g, 19, 3, 0.2);
      // 머리판 — 세로 살대를 세운 원목 판
      rect(g, -21, -45, 42, 4, '#8a6444');
      rect(g, -21, -45, 42, 1, '#b98a5f');
      rect(g, -20, -41, 40, 9, '#a9793f');
      rect(g, -20, -41, 40, 1, '#c99a6b');
      for (let x = -18; x <= 17; x += 5) rect(g, x, -40, 1, 7, 'rgba(96,60,36,.22)');
      // 침대 틀
      rect(g, -21, -32, 42, 30, '#b08356');
      rect(g, -21, -32, 3, 30, '#8a5f3f');
      rect(g, 18, -32, 3, 30, '#8a5f3f');
      rect(g, -21, -8, 42, 3, '#8a5f3f');
      rect(g, -21, -9, 42, 1, '#c99a6b');
      // 매트리스
      rect(g, -18, -31, 36, 24, '#fdf6ea');
      rect(g, -18, -31, 36, 1, '#fffdf7');
      rect(g, -18, -24, 36, 1, 'rgba(190,170,140,.28)');
      // 베개 두 개 — 살짝 도톰하게, 아래 그늘
      rect(g, -16, -29, 15, 7, '#fbf3e2');
      rect(g, -16, -29, 15, 2, '#fffdf6');
      rect(g, -16, -22, 15, 1, 'rgba(190,170,140,.45)');
      rect(g, 1, -29, 15, 7, '#f6ecd9');
      rect(g, 1, -29, 15, 2, '#fdf8ef');
      rect(g, 1, -22, 15, 1, 'rgba(190,170,140,.45)');
      for (let x = 3; x < 15; x += 4) rect(g, x, -27, 1, 4, 'rgba(196,176,146,.18)');
      // 이불 — 세이지색 퀼트, 위는 접어 올린 단
      rect(g, -18, -21, 36, 12, '#a9c3ae');
      rect(g, -18, -21, 36, 3, '#cfe0d2');
      rect(g, -18, -18, 36, 1, 'rgba(90,120,98,.35)');
      for (let x = -14; x < 17; x += 6) rect(g, x, -17, 1, 8, 'rgba(255,255,255,.16)');
      for (let y = -16; y < -9; y += 4) rect(g, -17, y, 34, 1, 'rgba(255,255,255,.14)');
      // 발치 담요 — 테라코타 체크
      rect(g, -18, -12, 36, 4, '#d1906f');
      rect(g, -18, -12, 36, 1, '#e8ab8a');
      rect(g, -18, -9, 36, 1, 'rgba(150,86,66,.35)');
      for (let x = -15; x < 17; x += 5) rect(g, x, -11, 1, 2, 'rgba(250,226,204,.35)');
      // 다리
      rect(g, -19, -2, 4, 2, '#7a5138');
      rect(g, 15, -2, 4, 2, '#7a5138');
    });
  }

  // 쇼룸 협탁 — 작은 원목 서랍장에 꽃병과 책
  function showNight() {
    return sprite('show_night', 22, 36, function (g) {
      shadow(g, 8, 2, 0.2);
      rect(g, -8, -14, 16, 12, '#b08356');
      rect(g, -8, -14, 16, 2, '#d8af83');
      rect(g, -8, -14, 1, 12, '#8a5f3f');
      rect(g, 7, -14, 1, 12, '#8a5f3f');
      rect(g, -6, -11, 12, 5, '#c99a6b');
      rect(g, -6, -11, 12, 1, '#e0b585');
      rect(g, -1, -9, 2, 2, '#8a6444');
      rect(g, -8, -2, 2, 2, '#7a5138');
      rect(g, 6, -2, 2, 2, '#7a5138');
      // 위에 놓인 꽃병
      rect(g, -6, -23, 5, 9, '#cfe6ef');
      rect(g, -6, -23, 5, 2, '#a8cdd9');
      rect(g, -4, -27, 1, 4, '#5f9e5a');
      rect(g, -2, -28, 1, 5, '#6cbb6e');
      rect(g, -6, -29, 3, 3, '#f08fa6');
      rect(g, -3, -30, 3, 3, '#f7e9a0');
      // 책 두 권
      rect(g, 1, -17, 6, 3, '#c9615a');
      rect(g, 1, -16, 6, 1, '#f2d9a8');
      rect(g, 2, -20, 5, 3, '#4f7fae');
    });
  }

  // 쇼룸 식탁 — 넓은 원목 상판에 크림 러너, 접시 두 개, 가운데 꽃병
  function showTable() {
    return sprite('show_table', 48, 46, function (g) {
      shadow(g, 19, 3, 0.18);
      // 상판 윗면
      rect(g, -22, -26, 44, 11, '#c99a6b');
      rect(g, -22, -26, 44, 1, '#e6bd8e');
      rect(g, -21, -25, 42, 9, '#d8af83');
      for (let x = -18; x < 20; x += 7) rect(g, x, -24, 1, 7, 'rgba(150,110,70,.12)');
      // 러너 — 상판을 가로지르는 크림색 천
      rect(g, -21, -23, 42, 5, '#f0e2c9');
      rect(g, -21, -23, 42, 1, '#fbf2e0');
      rect(g, -21, -19, 42, 1, 'rgba(160,130,95,.35)');
      // 접시 두 개
      ellipse(g, -13, -21, 4.4, 2.2, '#fdf7ec');
      ellipse(g, -13, -21, 3, 1.4, '#ece0cc');
      ellipse(g, 13, -21, 4.4, 2.2, '#fdf7ec');
      ellipse(g, 13, -21, 3, 1.4, '#ece0cc');
      // 앞면(두께)
      rect(g, -22, -15, 44, 5, '#b08356');
      rect(g, -22, -15, 44, 1, '#8a5f3f');
      rect(g, -22, -11, 44, 1, 'rgba(60,40,24,.35)');
      for (let x = -18; x < 20; x += 9) rect(g, x, -14, 5, 1, 'rgba(150,110,70,.14)');
      // 다리
      rect(g, -18, -10, 4, 10, '#a3744d');
      rect(g, 14, -10, 4, 10, '#a3744d');
      rect(g, -18, -10, 1, 10, '#8a5f3f');
      rect(g, 17, -10, 1, 10, '#8a5f3f');
      // 가운데 꽃병 — 러너 위에
      rect(g, -2, -32, 5, 9, '#cfe6ef');
      rect(g, -2, -32, 5, 2, '#a8cdd9');
      rect(g, -1, -36, 1, 4, '#5f9e5a');
      rect(g, 1, -37, 1, 5, '#6cbb6e');
      rect(g, -3, -38, 2, 3, '#f08fa6');
      rect(g, 0, -39, 3, 3, '#f7e9a0');
      rect(g, 1, -38, 1, 1, '#fff3b8');
    });
  }

  // 쇼룸 의자 — 속을 뚫은 등받이 살에 크림 방석
  function showChair() {
    return sprite('show_chair', 20, 30, function (g) {
      shadow(g, 7, 2, 0.18);
      // 등받이 윗대와 기둥
      rect(g, -7, -25, 14, 3, '#b08356');
      rect(g, -7, -25, 14, 1, '#d8af83');
      rect(g, -6, -22, 2, 11, '#a9793f');
      rect(g, 4, -22, 2, 11, '#a9793f');
      rect(g, -4, -19, 8, 2, '#c99a6b');
      // 방석
      rect(g, -8, -13, 16, 5, '#f0dcc0');
      rect(g, -8, -13, 16, 2, '#fdf1de');
      rect(g, -8, -9, 16, 1, 'rgba(170,140,100,.40)');
      // 다리
      rect(g, -7, -8, 2, 7, '#a3744d');
      rect(g, 5, -8, 2, 7, '#a3744d');
      rect(g, -7, -1, 3, 1, '#8a5f3f');
      rect(g, 4, -1, 3, 1, '#8a5f3f');
    });
  }

  // 쇼룸 책장 — 원목 세 칸에 수납 상자·책·화분을 정돈해서
  function showShelf() {
    return sprite('show_shelf', 36, 46, function (g) {
      shadow(g, 14, 3, 0.2);
      rect(g, -16, -40, 32, 38, '#a9793f');
      rect(g, -16, -40, 32, 2, '#c99a6b');
      rect(g, -16, -3, 32, 2, '#c99a6b');
      rect(g, -14, -38, 28, 35, '#8a5f3f');
      // 선반 세 칸
      [-28, -18, -8].forEach(function (y) {
        rect(g, -14, y, 28, 2, '#c99a6b');
        rect(g, -14, y + 2, 28, 1, 'rgba(50,32,18,.32)');
      });
      // 첫칸 — 크림 수납 상자 두 개
      rect(g, -12, -37, 8, 9, '#f2e6cf');
      rect(g, -12, -37, 8, 1, '#fbf3e4');
      rect(g, -9, -32, 2, 1, '#c9b79a');
      rect(g, -2, -37, 8, 9, '#e8d5b6');
      rect(g, -2, -37, 8, 1, '#f6ecd9');
      rect(g, 1, -32, 2, 1, '#b9a48a');
      // 둘째 칸 — 책 세 권과 그릇
      rect(g, -12, -26, 3, 8, '#c9615a');
      rect(g, -9, -27, 3, 9, '#4f7fae');
      rect(g, -6, -25, 3, 7, '#5f9e5a');
      rect(g, 0, -26, 8, 4, '#d8c7a8');
      rect(g, 0, -26, 8, 1, '#ecdcc0');
      ellipse(g, 4, -27, 4.4, 1.6, '#e8c49c');
      // 셋째 칸 — 화분과 나무 바구니
      rect(g, -11, -17, 6, 6, '#d98c66');
      rect(g, -11, -17, 6, 1, '#efab8b');
      ellipse(g, -8, -20, 4, 3.4, '#5f9e5a');
      rect(g, -9, -22, 1, 2, '#7fbf6f');
      rect(g, 1, -16, 8, 5, '#b98a5f');
      rect(g, 1, -16, 8, 1, '#d8af83');
      for (let x = 3; x < 9; x += 3) rect(g, x, -14, 1, 3, 'rgba(90,58,36,.30)');
    });
  }

  // 쇼룸 러그 — 가장자리에 술을 단 사각 러그 (v 0 따뜻한 살구빛 · 1 차분한 세이지)
  function showRug(v) {
    if (v === 2) {
      // 입구에서 카운터로 이어지는 긴 복도 러그
      return sprite('show_rug:2', 34, 72, function (g) {
        rect(g, -11, -60, 22, 56, '#a4655c');
        rect(g, -9, -58, 18, 52, '#cb8a72');
        rect(g, -6, -55, 12, 46, '#f0d3bd');
        [-46, -32, -18].forEach(function (cy) {
          poly(g, [[0, cy - 5], [5, cy], [0, cy + 5], [-5, cy]], '#cb8a72');
        });
        for (let x = -9; x < 9; x += 6) {
          rect(g, x, -63, 2, 3, '#a4655c');
          rect(g, x, -4, 2, 3, '#a4655c');
        }
      }, 8);
    }
    const pal = v === 1
      ? ['#8fa98c', '#c2d3bb', '#e6eee3', '#6f8a6e']
      : ['#cb8a72', '#e9bda4', '#f6e3d2', '#a4655c'];
    return sprite('show_rug:' + (v | 0), 72, 48, function (g) {
      rect(g, -30, -34, 60, 28, pal[3]);
      rect(g, -27, -32, 54, 24, pal[0]);
      rect(g, -24, -29, 48, 18, pal[2]);
      rect(g, -20, -26, 40, 12, pal[1]);
      // 가운데 다이아몬드 무늬
      poly(g, [[0, -31], [9, -23], [0, -15], [-9, -23]], pal[0]);
      poly(g, [[0, -28], [5, -23], [0, -18], [-5, -23]], pal[2]);
      // 테두리 점무늬
      for (let x = -21; x < 21; x += 8) {
        rect(g, x, -28, 2, 1, 'rgba(255,255,255,.30)');
        rect(g, x, -13, 2, 1, 'rgba(255,255,255,.24)');
      }
      // 술 — 짧은 털
      for (let x = -27; x < 27; x += 6) {
        rect(g, x, -37, 2, 2, pal[3]);
        rect(g, x, -7, 2, 2, pal[3]);
      }
    }, 8);
  }

  /* --- 🪑 쇼룸 가구의 집 배치용 그림 (네 방향 rot 0~3) --- */
  // 기본(rot 0) 그림을 발자국(칸) 가운데를 축으로 90°씩 돌려 rot 1~3을 만듭니다.
  // 침대·러그처럼 위에서 내려다보는 가구는 이렇게 돌려도 모양이 그대로 맞아요.
  const rotatedFurnCache = new Map();
  function rotatedFurnSprite(key, baseSp, rot, spanW, spanH) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 0) return baseSp;
    const ck = key + ':' + r;
    if (rotatedFurnCache.has(ck)) return rotatedFurnCache.get(ck);
    const W = spanW * TILE, H = spanH * TILE;
    const M = 28;   // 가구 그림이 발자국 밖으로 조금 나와도 잘리지 않는 여백
    const odd = r % 2 === 1;
    const nw = (odd ? H : W) + M * 2;
    const nh = (odd ? W : H) + M * 2;
    const c = document.createElement('canvas');
    c.width = nw; c.height = nh;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.translate(nw / 2, nh / 2);
    g.rotate(r * Math.PI / 2);
    // 발자국 가운데를 원점으로 본 기본 그림의 자리: 왼쪽 -ax, 위 H/2 - ay
    g.drawImage(baseSp.canvas, -baseSp.ax, Math.round(H / 2 - baseSp.ay));
    const out = { canvas: c, ax: nw / 2, ay: nh / 2 + (odd ? spanW : spanH) * TILE / 2 };
    rotatedFurnCache.set(ck, out);
    return out;
  }

  // 쇼룸 원목 침대(3×3칸) — 어느 방향으로 돌려도 머리판·베개가 함께 돌아갑니다
  function showBedFurn(rot) {
    return rotatedFurnSprite('furn:show_bed', showBed(), rot, 3, 3);
  }

  // 협탁 위에 놓인 꽃병과 책 두 권 — 앞·뒤·옆모습이 함께 나눠 씁니다
  function showNightTop(g) {
    rect(g, -6, -23, 5, 9, '#cfe6ef');
    rect(g, -6, -23, 5, 2, '#a8cdd9');
    rect(g, -4, -27, 1, 4, '#5f9e5a');
    rect(g, -2, -28, 1, 5, '#6cbb6e');
    rect(g, -6, -29, 3, 3, '#f08fa6');
    rect(g, -3, -30, 3, 3, '#f7e9a0');
    rect(g, 1, -17, 6, 3, '#c9615a');
    rect(g, 1, -16, 6, 1, '#f2d9a8');
    rect(g, 2, -20, 5, 3, '#4f7fae');
  }

  // 쇼룸 협탁(1×1칸) — rot 0은 쇼룸 그림 그대로, 1·3은 얇은 옆모습, 2는 서랍 없는 뒷면
  function showNightFurn(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 0) return showNight();
    if (r === 2) {
      return sprite('furn:show_night:2', 22, 36, function (g) {
        shadow(g, 8, 2, 0.2);
        // 뒷면 — 서랍 없이 나무결만 남은 원목 판
        rect(g, -8, -14, 16, 12, '#a9793f');
        rect(g, -8, -14, 16, 2, '#c99a6b');
        rect(g, -8, -14, 1, 12, '#8a5f3f');
        rect(g, 7, -14, 1, 12, '#7a5138');
        for (let x = -5; x < 6; x += 4) rect(g, x, -11, 1, 8, 'rgba(80,52,30,.18)');
        rect(g, -8, -2, 2, 2, '#7a5138');
        rect(g, 6, -2, 2, 2, '#7a5138');
        showNightTop(g);
      });
    }
    return sprite('furn:show_night:' + r, 22, 36, function (g) {
      shadow(g, 6.5, 2, 0.2);
      if (r === 3) g.scale(-1, 1);
      // 옆모습 — 얇은 원목 옆판과 서랍 손잡이 끝
      rect(g, -5, -14, 10, 12, '#b08356');
      rect(g, -5, -14, 10, 2, '#d8af83');
      rect(g, -5, -14, 1, 12, '#8a5f3f');
      rect(g, 4, -14, 1, 12, '#8a5f3f');
      rect(g, -5, -9, 10, 1, 'rgba(120,80,50,.22)');
      rect(g, 3, -10, 2, 2, '#8a6444');
      for (let x = -2; x < 2; x += 3) rect(g, x, -7, 1, 4, 'rgba(120,80,50,.16)');
      rect(g, -5, -2, 2, 2, '#7a5138');
      rect(g, 3, -2, 2, 2, '#7a5138');
      showNightTop(g);
    });
  }

  // 쇼룸 식탁(3×1칸) — rot 0·2는 가로로 긴 식탁, 1·3은 세로로 선 1×3 식탁
  function showTableFurn(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 0 || r === 2) return showTable();
    return sprite('furn:show_table:' + r, 28, 62, function (g) {
      shadow(g, 10, 2.6, 0.2);
      if (r === 3) g.scale(-1, 1);
      // 다리
      rect(g, -10, -10, 4, 10, '#a3744d');
      rect(g, -10, -10, 1, 10, '#8a5f3f');
      rect(g, 6, -10, 4, 10, '#a3744d');
      rect(g, 9, -10, 1, 10, '#8a5f3f');
      // 상판 윗면(세로로 길게)과 앞면 두께
      rect(g, -11, -46, 22, 40, '#d8af83');
      rect(g, -11, -46, 22, 2, '#e6bd8e');
      rect(g, -11, -46, 1, 40, '#c99a6b');
      rect(g, 10, -46, 1, 40, '#c99a6b');
      for (let i = 0; i < 3; i++) rect(g, -7 + i * 7, -43, 1, 34, 'rgba(150,110,70,.14)');
      rect(g, -11, -10, 22, 4, '#b08356');
      rect(g, -11, -10, 22, 1, '#8a5f3f');
      rect(g, -11, -7, 22, 1, 'rgba(60,40,24,.35)');
      // 러너 — 세로로 길게 깐 크림색 천
      rect(g, -4, -44, 8, 32, '#f0e2c9');
      rect(g, -4, -44, 8, 1, '#fbf2e0');
      rect(g, 4, -44, 1, 32, 'rgba(160,130,95,.35)');
      // 접시 두 개 (러너 양옆)
      ellipse(g, -7.6, -26, 2.4, 3.2, '#fdf7ec');
      ellipse(g, -7.6, -26, 1.5, 2.2, '#ece0cc');
      ellipse(g, 7.6, -26, 2.4, 3.2, '#fdf7ec');
      ellipse(g, 7.6, -26, 1.5, 2.2, '#ece0cc');
      // 먼 쪽 끝 가운데 꽃병
      rect(g, -2, -52, 5, 8, '#cfe6ef');
      rect(g, -2, -52, 5, 2, '#a8cdd9');
      rect(g, -1, -55, 1, 3, '#5f9e5a');
      rect(g, 1, -56, 1, 4, '#6cbb6e');
      rect(g, -3, -57, 2, 3, '#f08fa6');
      rect(g, 0, -57, 3, 3, '#f7e9a0');
    });
  }

  // 쇼룸 의자(1×1칸) — rot 0·2는 앞모습 그대로, 1·3은 등받이 기둥이 왼쪽에 선 옆모습
  function showChairFurn(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 0 || r === 2) return showChair();
    return sprite('furn:show_chair:' + r, 24, 34, function (g) {
      shadow(g, 7.2, 2, 0.2);
      if (r === 3) g.scale(-1, 1);
      // 옆에서 본 의자 — 왼쪽에 등받이 기둥, 오른쪽으로 뻗은 크림 방석
      rect(g, -9, -25, 4, 17, '#b08356');
      rect(g, -9, -25, 1, 17, '#d8af83');
      rect(g, -6, -25, 1, 17, '#8a5f3f');
      rect(g, -9, -25, 4, 1, '#d8af83');
      // 가로살 두 줄 — 기둥에서 오른쪽으로
      rect(g, -5, -21, 5, 2, '#c99a6b');
      rect(g, -5, -21, 5, 1, '#e0b585');
      rect(g, -5, -16, 4, 2, '#c99a6b');
      rect(g, -5, -16, 4, 1, '#e0b585');
      // 방석
      rect(g, -6, -13, 14, 5, '#f0dcc0');
      rect(g, -6, -13, 14, 2, '#fdf1de');
      rect(g, -6, -9, 14, 1, 'rgba(170,140,100,.40)');
      // 다리
      rect(g, -6, -8, 2, 7, '#a3744d');
      rect(g, 6, -8, 2, 7, '#a3744d');
      rect(g, -6, -1, 3, 1, '#8a5f3f');
      rect(g, 5, -1, 3, 1, '#8a5f3f');
    });
  }

  // 쇼룸 책장(2×1칸) — rot 0은 앞모습, 1·3은 막힌 옆판, 2는 나무결만 남은 뒷면
  function showShelfFurn(rot) {
    const r = ((Math.round(Number(rot)) % 4) + 4) % 4;
    if (r === 0) return showShelf();
    if (r === 2) {
      return sprite('furn:show_shelf:2', 36, 46, function (g) {
        shadow(g, 14, 3, 0.2);
        // 뒷면 — 선반 구멍 없이 나무결만 흐르는 원목 판
        rect(g, -16, -40, 32, 38, '#a9793f');
        rect(g, -16, -40, 32, 2, '#c99a6b');
        rect(g, -16, -40, 1, 38, '#8a5f3f');
        rect(g, 15, -40, 1, 38, '#6f4a32');
        for (let i = 0; i < 6; i++) rect(g, -13 + i * 5, -37, 1, 32, 'rgba(80,52,30,.18)');
        rect(g, -16, -3, 32, 2, '#8a5f3f');
        rect(g, -14, -2, 4, 1, '#7a5138');
        rect(g, 10, -2, 4, 1, '#7a5138');
      });
    }
    return sprite('furn:show_shelf:' + r, 30, 48, function (g) {
      shadow(g, 9.5, 2.6, 0.24);
      if (r === 3) g.scale(-1, 1);
      // 옆판 — 선반 구멍 없이 세로 나무결만 남은 막힌 원목 판, 앞 모서리에만 얇은 틀
      rect(g, -10, -43, 20, 1, '#e0b585');
      rect(g, -10, -42, 20, 1, '#c99a6b');
      rect(g, -10, -41, 20, 1, '#a9793f');
      rect(g, -9, -40, 15, 35, '#a9793f');
      rect(g, -9, -40, 1, 35, '#c99a6b');
      for (let i = 0; i < 4; i++) rect(g, -6 + i * 3, -38, 1, 32, 'rgba(80,52,30,.18)');
      rect(g, -9, -23, 15, 1, 'rgba(60,40,22,.26)');
      rect(g, -9, -22, 15, 1, 'rgba(255,235,205,.12)');
      rect(g, 5, -40, 3, 35, '#c99a6b');
      rect(g, 5, -40, 1, 35, '#8a5f3f');
      rect(g, 8, -40, 1, 35, '#6f4a32');
      rect(g, 5, -40, 4, 1, '#d8af83');
      rect(g, -9, -5, 18, 4, '#a9793f');
      rect(g, -9, -5, 18, 1, '#c99a6b');
      rect(g, -9, -1, 18, 1, '#8a5f3f');
    });
  }

  // 쇼룸 러그를 집에 깔 때 쓰는 그림 — v 0 살구빛(4×2) · 1 세이지(4×2) · 2 복도용 긴 러그(1×4)
  function showRugFurn(v, rot) {
    if (v === 2) return rotatedFurnSprite('furn:show_rug_runner', showRug(2), rot, 1, 4);
    return rotatedFurnSprite('furn:show_rug:' + v, showRug(v), rot, 4, 2);
  }

  // 벽지·바닥재 샘플대 — A자 나무 틀에 무늬 조각을 두 줄로 가지런히
  function sampleStand() {
    return sprite('sample_stand', 52, 44, function (g) {
      shadow(g, 20, 3, 0.18);
      // A자 나무 틀
      rect(g, -20, -34, 40, 3, '#c99a6b');
      rect(g, -20, -34, 40, 1, '#e0b585');
      rect(g, -20, -34, 4, 30, '#a9793f');
      rect(g, 16, -34, 4, 30, '#a9793f');
      rect(g, -20, -34, 4, 1, '#c99a6b');
      rect(g, 16, -34, 4, 1, '#c99a6b');
      // 안쪽 판
      rect(g, -16, -31, 32, 26, '#f6ecd9');
      rect(g, -16, -31, 32, 1, '#fffaf0');
      // 벽지·바닥재 샘플 두 줄
      const sw = ['#f2e1c6', '#dcecf3', '#f5f1de', '#c99a6b', '#dfe7d5', '#e2c9b4'];
      for (let i = 0; i < 6; i++) {
        const c = i % 3, r = (i / 3) | 0;
        const x = -14 + c * 10, y = -29 + r * 11;
        rect(g, x, y, 9, 9, sw[i]);
        rect(g, x, y, 9, 1, 'rgba(255,255,255,.55)');
        rect(g, x, y + 8, 9, 1, 'rgba(120,90,60,.22)');
        if (i === 3) for (let k = 0; k < 3; k++) rect(g, x, y + 2 + k * 2, 9, 1, 'rgba(120,80,50,.25)');
      }
      // 발
      rect(g, -18, -4, 4, 3, '#7a5138');
      rect(g, 14, -4, 4, 3, '#7a5138');
    });
  }

  // 벽 조명 — 벽에서 뻗은 놋쇠 팔에 크림색 갓, 갓 아래로 따뜻한 불빛이 벽과 마루에 번집니다
  function showLamp() {
    return sprite('show_lamp', 34, 48, function (g) {
      // 벽 아래로 퍼지는 따뜻한 빛 (아래쪽은 마루까지)
      poly(g, [[-8, -4], [8, -4], [17, 18], [-17, 18]], 'rgba(255,222,164,.10)');
      poly(g, [[-5, -4], [5, -4], [11, 18], [-11, 18]], 'rgba(255,230,178,.09)');
      ellipse(g, 0, -4, 10, 6, 'rgba(255,214,150,.16)');
      // 갓 — 아래로 벌어진 크림색 콘
      poly(g, [[-7, -7], [7, -7], [4, -17], [-4, -17]], '#f2d9a8');
      rect(g, -7, -7, 14, 2, '#e0c187');
      rect(g, -7, -7, 14, 1, '#f6e2b8');
      rect(g, -4, -17, 8, 2, '#c9a469');
      // 위에서 내려온 놋쇠 팔과 벽 판
      rect(g, -1, -22, 2, 6, '#b8892c');
      rect(g, -1, -22, 1, 6, '#d8b45a');
      rect(g, -4, -24, 8, 3, '#8a6a3c');
      rect(g, -4, -24, 8, 1, '#c9a469');
      // 갓 아래로 새어 나오는 불빛
      rect(g, -6, -6, 12, 3, 'rgba(255,244,206,.50)');
      rect(g, -3, -5, 6, 2, 'rgba(255,250,222,.60)');
    }, 18);
  }

  // 벽에 건 공구판 — 톱·대패·자·망치를 가지런히 걸고 아래에는 원목 선반
  function wallTools() {
    return sprite('wall_tools', 44, 36, function (g) {
      // 나무 공구판
      rect(g, -20, -32, 40, 25, '#8a6444');
      rect(g, -18, -30, 36, 21, '#e8dcc2');
      rect(g, -18, -30, 36, 1, '#f6efe0');
      rect(g, -18, -10, 36, 1, 'rgba(120,84,52,.24)');
      // 톱
      poly(g, [[-14, -27], [1, -27], [1, -20], [-14, -23]], '#8f989b');
      rect(g, -14, -28, 16, 2, '#6b5b46');
      for (let x = -12; x < 0; x += 3) rect(g, x, -21, 1, 1, '#6b5b46');
      // 대패
      rect(g, 6, -24, 10, 4, '#c9a469');
      rect(g, 7, -26, 8, 2, '#a9793f');
      rect(g, 9, -22, 2, 1, '#8f989b');
      // 자
      rect(g, -14, -17, 22, 2, '#c9a469');
      for (let x = -13; x < 8; x += 3) rect(g, x, -19, 1, 2, '#8a6444');
      // 망치
      rect(g, 10, -16, 2, 6, '#8a6444');
      rect(g, 7, -19, 8, 3, '#8f989b');
      rect(g, 7, -19, 8, 1, '#b3bcbe');
      // 아래 선반 — 원목 샘플 조각을 반듯하게
      rect(g, -22, -8, 44, 3, '#c99a6b');
      rect(g, -22, -8, 44, 1, '#e0b585');
      rect(g, -22, -5, 44, 1, 'rgba(60,40,24,.32)');
      rect(g, -19, -14, 8, 6, '#d8af83');
      rect(g, -19, -14, 8, 1, '#e8c79c');
      rect(g, -9, -13, 7, 5, '#b98a5f');
      rect(g, -9, -13, 7, 1, '#d8af83');
      rect(g, 0, -14, 9, 6, '#c99a6b');
      rect(g, 0, -14, 9, 1, '#e0b585');
      rect(g, 11, -12, 7, 4, '#a9793f');
      rect(g, 11, -12, 7, 1, '#c99a6b');
    }, 0);
  }

  // 위층으로 올라가는 계단 — 밟으면 바로 올라갑니다(발밑을 막지 않아요)
  function stairsUp() {
    return sprite('stairs_up', 40, 44, function (g) {
      ellipse(g, 0, -2, 16, 3, 'rgba(40,30,20,.16)');
      // 계단 네 칸 — 오른쪽으로 한 칸씩 올라가는 디딤판
      for (let i = 0; i < 4; i++) {
        const y = -3 - i * 7;
        const x0 = 12 - i * 7 - 6;
        const w = 20 + i * 2;
        // 올라간 벽면(층)
        rect(g, x0, y - 6, w, 6, i % 2 ? '#a97b4e' : '#b9895a');
        // 디딤판 — 위에서 보는 밝은 면
        rect(g, x0, y - 7, w, 2, '#e0c79a');
        rect(g, x0 + 1, y - 6, w - 3, 1, '#c9a469');
        // 그림자 줄
        rect(g, x0, y, w, 1, 'rgba(80,54,34,.35)');
      }
      // 난간 — 오른쪽으로 비스듬하게 올라가는 손잡이
      poly(g, [[-16, -4], [-14, -5], [14, -27], [12, -28]], '#8a6444');
      // 난간 기둥
      rect(g, -16, -10, 2, 8, '#a9793f');
      rect(g, -6, -17, 2, 8, '#a9793f');
      rect(g, 4, -24, 2, 8, '#a9793f');
      // 위층으로 이어지는 어두운 틈 (올라간 뒤 모습을 암시)
      rect(g, 6, -34, 8, 10, 'rgba(46,32,20,.30)');
      rect(g, 6, -34, 8, 2, 'rgba(226,206,168,.35)');
    });
  }

  // 아래층으로 내려가는 계단 — 어두운 구멍과 내려가는 디딤판, 난간
  function stairsDown() {
    return sprite('stairs_down', 40, 44, function (g) {
      ellipse(g, 0, -2, 16, 3, 'rgba(40,30,20,.16)');
      // 계단 구멍 — 아래로 갈수록 어두습니다
      rect(g, -15, -22, 30, 20, '#5a3f2c');
      for (let i = 0; i < 4; i++) {
        const y = -4 - i * 4.5;
        const inset = 2 + i * 2;
        rect(g, -15 + inset, y - 4, 30 - inset * 2, 4, i % 2 ? '#8a6444' : '#7a5636');
        rect(g, -15 + inset, y - 4, 30 - inset * 2, 1, 'rgba(226,206,168,.40)');
      }
      rect(g, -15, -22, 30, 2, 'rgba(30,20,12,.4)');
      // 난간
      rect(g, -17, -26, 2, 22, '#8a6444');
      rect(g, 15, -26, 2, 22, '#8a6444');
      rect(g, -17, -26, 34, 2, '#a9793f');
      rect(g, -17, -26, 34, 1, '#c09569');
    });
  }

  /* --- ⛺ 동쪽 캠핑장 · 공원 소품 (2026-12-18) --- */
  // 가랜드(알전구줄) — 기둥 사이로 처진 전선과 전구 위치. game.js의 밤 불빛도 같은 식을 씁니다.
  const GARLAND_HALF = 48, GARLAND_TOP = 34, GARLAND_SAG = 11;
  function garlandWireY(dx) {
    const k = dx / GARLAND_HALF;
    return -GARLAND_TOP + GARLAND_SAG * (1 - k * k);
  }
  function garlandBulbs() {
    const out = [];
    for (let dx = -40; dx <= 40; dx += 10) out.push([dx, Math.round(garlandWireY(dx)) + 4]);
    return out;
  }

  function garland() {
    return sprite('garland', 112, 56, function (g) {
      // 양쪽 나무 기둥
      [-GARLAND_HALF, GARLAND_HALF].forEach(function (px) {
        ellipse(g, px, -2, 5, 1.8, 'rgba(40,64,36,.22)');
        rect(g, px - 4, -2, 8, 2, '#8a6444');
        rect(g, px - 2, -GARLAND_TOP, 4, GARLAND_TOP - 2, '#a9793f');
        rect(g, px - 2, -GARLAND_TOP, 1, GARLAND_TOP - 2, '#c99a6b');
        rect(g, px - 3, -GARLAND_TOP - 2, 6, 2, '#e0b585');
      });
      // 처진 전선 — 1px 도트 계단
      for (let dx = -GARLAND_HALF; dx <= GARLAND_HALF; dx++) {
        rect(g, dx, Math.round(garlandWireY(dx)), 1, 1, '#6f5a44');
      }
      // 따뜻한 알전구들
      const cols = ['#ffe9a8', '#ffd27a', '#ffc06a', '#fff3c4'];
      garlandBulbs().forEach(function (b, i) {
        rect(g, b[0], b[1] - 4, 1, 2, '#6f5a44');
        rect(g, b[0] - 1, b[1] - 2, 3, 4, cols[i % cols.length]);
        rect(g, b[0], b[1] - 1, 1, 2, '#fffdf0');
        rect(g, b[0] - 1, b[1] + 2, 3, 1, 'rgba(255,190,110,.55)');
      });
    });
  }

  // 캠핑장 텐트 — A자 천막, 문이 열려 안쪽 침낭·랜턴 불빛이 보입니다
  function tent() {
    return sprite('tent', 80, 66, function (g) {
      shadow(g, 29, 5, 0.22);
      // 안쪽 어두운 텐트 공간
      poly(g, [[-15, -2], [-11, -36], [11, -36], [15, -2]], '#403025');
      // 앞쪽 크림색 플랩 양옆
      poly(g, [[-16, -2], [-9, -38], [-5, -38], [-10, -2]], '#f7e6c4');
      poly(g, [[16, -2], [9, -38], [5, -38], [10, -2]], '#f7e6c4');
      // 본체 천막 — 주황빛 A자
      poly(g, [[-35, -2], [-10, -44], [-4, -44], [-23, -2]], '#cf6a3c');
      poly(g, [[35, -2], [10, -44], [4, -44], [23, -2]], '#f0955e');
      // 지붕 능선 줄무늬
      for (let i = 0; i < 4; i++) {
        const y = -12 - i * 8;
        const hw = 21 - i * 5;
        rect(g, -hw - 8, y, hw * 2 + 16, 1, 'rgba(120,52,26,.22)');
      }
      // 문 안쪽 바닥과 침낭
      rect(g, -8, -7, 16, 5, '#7a5a44');
      rect(g, -6, -6, 12, 3, '#e0ad7a');
      rect(g, -6, -6, 12, 1, '#f2c79a');
      // 텐트 안 작은 랜턴 불빛
      ellipse(g, 0, -24, 3, 3.6, '#ffd76a');
      ellipse(g, 0, -24, 1.6, 2, '#fff5c8');
      rect(g, -1, -29, 2, 2, '#8a6444');
      // 능선 막대 · 깃발 · 밧줄 말뚝
      rect(g, -12, -46, 24, 2, '#8a5f3f');
      rect(g, -1, -54, 2, 8, '#8a5f3f');
      poly(g, [[1, -54], [12, -51], [1, -48]], '#f2c14e');
      line(g, -34, -2, -41, 0, '#e6d8b8');
      line(g, 34, -2, 41, 0, '#e6d8b8');
      rect(g, -41, -1, 2, 2, '#8a6444');
      rect(g, 40, -1, 2, 2, '#8a6444');
      // 맨 아래 그늘 · 입구 매트
      rect(g, -35, -2, 70, 2, 'rgba(80,44,24,.30)');
      rect(g, -8, 0, 16, 2, '#f2d9a8');
    });
  }

  // 해먹 — 양쪽 기둥 사이 처진 민트·크림 줄무늬 천
  function hammock() {
    return sprite('hammock', 76, 46, function (g) {
      shadow(g, 24, 4, 0.15);
      // 기둥 두 개 (충돌 상자와 같은 ±26px)
      [-26, 26].forEach(function (px) {
        rect(g, px - 2, -27, 4, 27, '#8a6444');
        rect(g, px - 2, -27, 1, 27, '#a9793f');
        rect(g, px - 4, -29, 8, 2, '#a9793f');
        ellipse(g, px, -2, 5, 1.8, 'rgba(40,64,36,.22)');
      });
      // 밧줄
      line(g, -24, -24, -17, -21, '#e6d8b8');
      line(g, 24, -24, 17, -21, '#e6d8b8');
      // 처진 해먹 천 — 가운데로 갈수록 처지고 두께가 있어집니다
      for (let x = -18; x <= 18; x++) {
        const k = x / 18;
        const sag = Math.round(5 * (1 - k * k));
        const top = -21 + sag;
        const h = 9 + Math.round(2 * (1 - k * k));
        const col = (Math.floor((x + 18) / 4) % 2) ? '#f4ead2' : '#6fb1a4';
        rect(g, x, top, 1, h, col);
        rect(g, x, top, 1, 1, '#fff8e8');
        rect(g, x, top + h - 1, 1, 1, 'rgba(40,60,60,.25)');
      }
      // 작은 베개
      rect(g, -16, -21, 6, 4, '#f7e6c4');
      rect(g, -16, -21, 6, 1, '#fff6e0');
    });
  }

  // 피크닉 돗자리 — 빨강·크림 체크 천, 접시 두 개, 바구니 (밟고 다니는 flat 장식)
  function picnicBlanket() {
    return sprite('picnicblanket', 58, 46, function (g) {
      rect(g, -27, -19, 54, 38, '#f7ead6');
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 4; j++) {
          const col = ((i + j) % 2 === 0) ? '#e87f6c' : '#f6d0b4';
          rect(g, -27 + i * 9, -19 + j * 9, 9, 9, col);
        }
      }
      // 체크 결 — 교차하는 반투명 띠
      for (let i = 0; i < 6; i++) rect(g, -27 + i * 9, -19, 9, 38, 'rgba(255,245,230,.14)');
      // 술 테두리
      for (let i = 0; i < 9; i++) {
        rect(g, -27 + i * 6, 19, 3, 2, '#e87f6c');
        rect(g, -27 + i * 6, -21, 3, 2, '#e87f6c');
      }
      rect(g, -27, -19, 54, 1, 'rgba(255,255,255,.5)');
      rect(g, -27, 18, 54, 1, 'rgba(90,50,30,.15)');
      // 접시 두 개
      ellipse(g, -12, 5, 6, 4, '#fffaf0');
      ellipse(g, -12, 5, 4, 2.3, '#f3e6cf');
      ellipse(g, 3, 8, 6, 4, '#fffaf0');
      ellipse(g, 3, 8, 4, 2.3, '#f3e6cf');
      // 빵·과일 한 조각
      ellipse(g, -12, 4, 2.4, 1.8, '#e0a860');
      ellipse(g, 3, 7, 2.2, 1.8, '#e05a56');
      // 바구니
      rect(g, 5, -17, 17, 11, '#c99a6b');
      rect(g, 5, -17, 17, 2, '#e0b585');
      for (let k = 0; k < 4; k++) rect(g, 6 + k * 4, -15, 1, 8, 'rgba(120,80,44,.35)');
      rect(g, 5, -9, 17, 3, '#a9793f');
      rect(g, 9, -21, 9, 2, '#8a5f3f');
      rect(g, 8, -20, 2, 3, '#8a5f3f');
      rect(g, 17, -20, 2, 3, '#8a5f3f');
      ellipse(g, 19, -19, 2.4, 2.2, '#e05a56');
    }, 23);
  }

  // 통나무 의자 — 나이테가 보이는 원통 장작
  function logSeat() {
    return sprite('logseat', 32, 22, function (g) {
      shadow(g, 12, 3, 0.2);
      rect(g, -11, -8, 22, 8, '#8a5f3f');
      rect(g, -11, -8, 22, 2, '#a3744d');
      rect(g, -11, -3, 22, 3, '#6f4a32');
      for (let i = 0; i < 5; i++) rect(g, -9 + i * 4, -6, 1, 4, 'rgba(60,38,22,.35)');
      ellipse(g, 0, -8, 11, 4.6, '#c99a6b');
      ellipse(g, 0, -8, 9, 3.6, '#e0b585');
      ellipse(g, -0.5, -8, 5.6, 2.3, 'rgba(150,100,58,.45)');
      ellipse(g, 0, -8, 2.4, 1.1, 'rgba(120,76,42,.5)');
      rect(g, -9, -9, 3, 1, '#f2d2a6');
    });
  }

  // 캠핑 자판기 — 빨간 몸체, 노란 불빛 진열창, 배출구
  function vendingMachine() {
    return sprite('vending', 36, 56, function (g) {
      shadow(g, 12, 3, 0.24);
      rect(g, -10, -40, 20, 40, '#d9534a');
      rect(g, -10, -40, 20, 3, '#ef7268');
      rect(g, -10, -3, 20, 3, '#a83a34');
      rect(g, 7, -37, 3, 34, 'rgba(90,26,22,.25)');
      // 유리 진열창 — 따뜻한 노란 불빛
      rect(g, -8, -36, 13, 22, '#2e2622');
      rect(g, -7, -35, 11, 20, '#ffe9b0');
      rect(g, -7, -35, 11, 3, '#fff5d2');
      rect(g, -7, -27, 11, 1, '#c9a06a');
      rect(g, -7, -18, 11, 1, '#c9a06a');
      // 1칸 · 2칸 간식들 (흰 마시멜로 · 자줏빛 고구마)
      rect(g, -5, -33, 4, 5, '#fbf6ee');
      rect(g, -5, -33, 4, 1, '#ffffff');
      ellipse(g, 1, -30, 2.6, 3.2, '#a35f6f');
      rect(g, 0, -32, 2, 1, '#d295a4');
      rect(g, -5, -24, 4, 5, '#fbf6ee');
      rect(g, -5, -24, 4, 1, '#ffffff');
      ellipse(g, 1, -21, 2.6, 3.2, '#a35f6f');
      rect(g, 0, -23, 2, 1, '#d295a4');
      // 동전 넣는 곳 · 버튼
      rect(g, -8, -13, 5, 2, '#3a2f2c');
      rect(g, -7, -12, 1, 1, '#ffe08a');
      rect(g, 6, -34, 2, 5, '#8a2e29');
      // 배출구
      rect(g, -7, -9, 13, 5, '#3a2f2c');
      rect(g, -6, -8, 11, 3, '#5c4c44');
      rect(g, -5, -7, 9, 1, '#2a211d');
      // 윗면 작은 간판등
      rect(g, -8, -43, 16, 4, '#f7ecd0');
      rect(g, -6, -42, 3, 2, '#e87f6c');
      rect(g, -1, -42, 3, 2, '#f2c14e');
      rect(g, 4, -42, 3, 2, '#6fb1a4');
      // 받침
      rect(g, -9, -1, 3, 1, '#6b4a3a');
      rect(g, 6, -1, 3, 1, '#6b4a3a');
    });
  }

  // 모닥불 받침 — 돌 테두리·장작·숯 불씨 (움직이는 도트 불꽃은 game.js가 그 위에 그립니다)
  function campfireBase() {
    return sprite('campfire', 42, 32, function (g) {
      ellipse(g, 0, -4, 16, 6, 'rgba(40,28,18,.35)');
      ellipse(g, 0, -5, 12, 4.6, '#5a4536');
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2;
        const sx = Math.round(Math.cos(a) * 13), sy = Math.round(-5 + Math.sin(a) * 5.2);
        ellipse(g, sx, sy - 1, 4.2, 3.2, i % 2 ? '#b8b3a6' : '#a09a8c');
        ellipse(g, sx - 0.8, sy - 2.2, 2.6, 1.6, i % 2 ? '#d4cfc1' : '#c2bcae');
      }
      rect(g, -10, -8, 20, 4, '#8a5f3f');
      rect(g, -10, -8, 20, 1, '#a9793f');
      rect(g, -8, -11, 17, 3, '#6f4a32');
      rect(g, -8, -11, 17, 1, '#8a5f3f');
      ellipse(g, -3, -7, 3.4, 1.6, '#ff8a3a');
      ellipse(g, 2, -8, 3, 1.5, '#ffb347');
      rect(g, -1, -8, 2, 1, '#ffe08a');
      rect(g, -12, -11, 2, 1, 'rgba(255,180,90,.5)');
      rect(g, 10, -9, 2, 1, 'rgba(255,180,90,.5)');
    });
  }

  // 캠핑장 팻말 — 텐트와 모닥불 그림이 그려진 나무 팻말
  function campSign() {
    return sprite('campsign', 36, 42, function (g) {
      shadow(g, 8, 2, 0.18);
      rect(g, -1, -18, 3, 18, '#a97f4e');
      rect(g, -1, -18, 1, 18, '#8d6440');
      rect(g, -15, -36, 30, 19, '#c9a06a');
      rect(g, -15, -36, 30, 2, '#e0bd8c');
      rect(g, -13, -34, 26, 15, '#f7eed8');
      poly(g, [[-10, -21], [-5, -30], [0, -21]], '#e8814f');
      poly(g, [[-7.5, -21], [-5, -27], [-2.5, -21]], '#4a3628');
      rect(g, 3, -22, 7, 1, '#a9793f');
      poly(g, [[6.5, -30], [9.5, -23], [3.5, -23]], '#ff9a2e');
      poly(g, [[6.5, -27], [8, -23], [5, -23]], '#ffe08a');
      rect(g, -2, -38, 4, 2, '#8a6440');
    });
  }

  // 텐트 안 침낭 — 누워 쉬는 자리 (줄무늬 롤매트·복숭아빛 베개·패치워크 이불)
  // 2026-12-19: 텐트 안 12×9 타일 비율에 맞게 52×66 → 42×50(약 0.8배)으로 아담하게
  function sleepingBag() {
    return sprite('sleeping_bag', 42, 50, function (g) {
      ellipse(g, 0, -2, 17, 4.5, 'rgba(50,36,24,.18)');
      // 아래 깔거리(롤매트) — 양옆으로 살짝 보이는 줄무늬 매트
      rect(g, -17, -40, 34, 38, '#6f9d8a');
      rect(g, -17, -40, 34, 2, '#93c0ab');
      for (let i = 0; i < 3; i++) rect(g, -17, -35 + i * 9, 34, 2, '#5f8b79');
      // 침낭 본체 — 포근한 오렌지·크림 패치워크
      rect(g, -13, -40, 26, 38, '#d97a5a');
      rect(g, -13, -40, 26, 3, '#f09b80');
      // 베개(머리 부분) — 폭신폭신
      rect(g, -10, -40, 20, 10, '#f6ead2');
      rect(g, -10, -40, 20, 2, '#fff8e8');
      ellipse(g, 0, -35, 9, 4.6, '#fff6e4');
      ellipse(g, 0, -35, 7, 3.2, '#f1e0c1');
      ellipse(g, -3, -37, 2.4, 1.2, 'rgba(255,255,255,.8)');
      // 이불 — 몸통을 덮는 체크 무늬
      rect(g, -13, -29, 26, 25, '#e88a66');
      rect(g, -13, -29, 26, 3, '#f7b094');
      for (let i = 0; i < 3; i++) rect(g, -11 + i * 8, -26, 4, 21, 'rgba(255,244,226,.45)');
      for (let j = 0; j < 3; j++) rect(g, -13, -23 + j * 6, 26, 2, 'rgba(255,244,226,.28)');
      // 접힌 이불 윗단
      rect(g, -13, -30, 26, 2, '#fbe9cd');
      rect(g, -13, -30, 26, 1, 'rgba(120,60,36,.22)');
      // 지퍼
      rect(g, 10, -27, 2, 23, '#d8c7a8');
      rect(g, 11, -27, 1, 23, '#fff6e4');
      // 발치 끈
      rect(g, -12, -6, 24, 2, '#c25e44');
      rect(g, -12, -4, 24, 1, 'rgba(90,40,24,.30)');
      // 작은 별 패치
      rect(g, -6, -18, 2, 2, '#f7e6a8');
      rect(g, -8, -16, 6, 2, '#f7e6a8');
      rect(g, -7, -14, 4, 2, '#f7e6a8');
    });
  }

  // 텐트 안 캠핑 랜턴 — 2026-12-19: 24×36 → 20×32로 살짝 아담하게 (텐트 전용)
  function campLantern() {
    return sprite('lantern', 20, 32, function (g) {
      ellipse(g, 0, -1, 6.5, 2, 'rgba(40,30,20,.22)');
      // 바닥 받침·몸통
      rect(g, -6, -5, 12, 4, '#5c6a58');
      rect(g, -6, -5, 12, 1, '#7f8f7a');
      rect(g, -4, -7, 8, 2, '#4f5c4d');
      // 유리등 — 따뜻한 노란 불빛
      rect(g, -5, -16, 10, 10, '#ffe6a8');
      rect(g, -5, -16, 10, 2, '#fff5d2');
      rect(g, -2, -13, 3, 5, '#fffbe6');
      ellipse(g, 0, -11, 2, 3, '#fff3c4');
      // 쇠창살
      rect(g, -5, -16, 1, 10, '#8a7a5c');
      rect(g, 4, -16, 1, 10, '#8a7a5c');
      // 윗캡·손잡이
      rect(g, -7, -19, 14, 3, '#4f5c4d');
      rect(g, -5, -20, 10, 1, '#76866f');
      rect(g, -1, -24, 2, 4, '#4f5c4d');
      rect(g, -5, -26, 1, 3, '#4f5c4d');
      rect(g, 4, -26, 1, 3, '#4f5c4d');
      rect(g, -5, -27, 10, 1, '#4f5c4d');
      // 은은한 발광 테두리
      rect(g, -6, -15, 1, 8, 'rgba(255,236,170,.5)');
      rect(g, 5, -15, 1, 8, 'rgba(255,236,170,.5)');
    });
  }

  /* --- 🏕️ 텐트 안 아기자기 소품 — 패턴 러그·우드 캠핑 테이블·방석·캠핑 상자·배낭 --- */
  // 큰 타원 패턴 러그 — 테라코타·크림·세이지·머스터드 줄무늬와 술 (발밑 장식, flat)
  // 2026-12-19: 112×72 → 80×52로 줄여 텐트 바닥에 여유를 두었습니다
  function tentRug() {
    return sprite('tent_rug', 80, 52, function (g) {
      ellipse(g, 0, 0, 36, 21, '#b9614a');
      ellipse(g, 0, 0, 34, 19, '#d68163');
      ellipse(g, 0, 0, 30, 16.5, '#f1dfc0');
      ellipse(g, 0, 0, 26.5, 14.5, '#8fb39a');
      ellipse(g, 0, 0, 21.5, 11.5, '#f3d38a');
      ellipse(g, 0, 0, 17, 9, '#d68163');
      ellipse(g, 0, 0, 11, 6, '#f6ead2');
      ellipse(g, 0, 0, 5.5, 3, '#c96a4c');
      // 엮은 결 — 타원 둘레를 따라 짧은 땀
      for (let i = 0; i < 40; i++) {
        const a = i / 40 * Math.PI * 2;
        const c = Math.cos(a), s = Math.sin(a);
        rect(g, Math.round(c * 34.5) - 1, Math.round(s * 19.5), 2, 1, 'rgba(255,246,226,.42)');
        rect(g, Math.round(c * 32), Math.round(s * 17.5), 2, 1, 'rgba(120,52,32,.28)');
        rect(g, Math.round(c * 24) - 1, Math.round(s * 12.5), 2, 1, 'rgba(60,88,70,.35)');
      }
      // 양끝 술
      for (let i = -3; i <= 3; i++) {
        rect(g, -39, i * 4 - 1, 3, 1, '#f3e3c4');
        rect(g, 36, i * 4 - 1, 3, 1, '#f3e3c4');
      }
      // 패턴 반짝이 점
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2 + 0.3;
        rect(g, Math.round(Math.cos(a) * 24), Math.round(Math.sin(a) * 12), 2, 2, 'rgba(255,250,236,.55)');
      }
    }, 26);
  }

  // 작은 우드 캠핑 테이블 — 접이식 나무 상판에 따뜻한 머그컵 두 개와 간식 접시
  // 2026-12-19: 56×46 → 46×36으로 아담하게
  function tentTable() {
    return sprite('tent_table', 46, 36, function (g) {
      shadow(g, 18, 3.2, 0.18);
      // 접이식 나무 다리
      rect(g, -15, -10, 3, 10, '#9a6a44'); rect(g, 13, -10, 3, 10, '#9a6a44');
      rect(g, -13, -9, 2, 8, '#7d5435'); rect(g, 12, -9, 2, 8, '#7d5435');
      rect(g, -13, -6, 27, 2, '#8a5f3f');
      // 상판 — 나무 널 세 장
      poly(g, [[-20, -13], [-18, -20], [18, -20], [20, -13]], '#e0b585');
      rect(g, -20, -13, 40, 3, '#c99a6b');
      rect(g, -20, -10, 40, 1, 'rgba(90,58,32,.35)');
      rect(g, -18, -20, 36, 1, '#f2d2a6');
      rect(g, -8, -19, 1, 6, 'rgba(120,80,44,.30)');
      rect(g, 7, -19, 1, 6, 'rgba(120,80,44,.30)');
      // 머그컵 두 개 — 따뜻한 코코아와 김이 모락모락
      [[-12, -21], [11, -20]].forEach(function (p, i) {
        rect(g, p[0] - 3, p[1] - 6, 7, 7, i ? '#8fb39a' : '#f3e3c4');
        rect(g, p[0] - 3, p[1] - 6, 7, 2, i ? '#b6d2bc' : '#fff6e4');
        rect(g, p[0] - 3, p[1] - 1, 7, 1, 'rgba(90,58,32,.28)');
        ellipse(g, p[0], p[1] - 5, 2.4, 1.4, '#8a5a3c');
        rect(g, p[0] + 4, p[1] - 5, 2, 1, i ? '#8fb39a' : '#f3e3c4');
        rect(g, p[0] + 5, p[1] - 4, 1, 2, i ? '#8fb39a' : '#f3e3c4');
        rect(g, p[0] + 4, p[1] - 2, 2, 1, i ? '#8fb39a' : '#f3e3c4');
        rect(g, p[0] - 1, p[1] - 9, 1, 2, 'rgba(255,250,240,.75)');
        rect(g, p[0] + 1, p[1] - 10, 1, 2, 'rgba(255,250,240,.6)');
      });
      // 간식 접시 — 쿠키와 마시멜로
      ellipse(g, 0, -21, 7, 3.2, '#fffaf0');
      ellipse(g, 0, -21, 5.5, 2.2, '#efe2c8');
      ellipse(g, -2, -22, 2, 1.4, '#d79a5b');
      ellipse(g, 2, -22, 2, 1.3, '#f6e7cf');
      ellipse(g, 3, -21, 1.4, 1.1, '#e7a06a');
      rect(g, -3, -23, 1, 1, '#8a5a3c');
    });
  }

  // 바닥 방석 — 봉긋한 테라코타 방석 (발밑 장식, flat)
  // 2026-12-19: 30×26 → 26×22로 살짝 작게
  function tentCushion() {
    return sprite('tent_cushion', 26, 22, function (g) {
      ellipse(g, 0, 0, 10.5, 7, 'rgba(70,44,22,.18)');
      ellipse(g, 0, -1, 10, 6.5, '#d98a5f');
      ellipse(g, 0, -2, 9, 5.5, '#eaa97e');
      ellipse(g, 0, -2, 5, 3, '#f2c9a4');
      rect(g, -1, -3, 2, 2, '#c27a52');
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        rect(g, Math.round(Math.cos(a) * 8), Math.round(-2 + Math.sin(a) * 5), 1, 1, 'rgba(255,244,224,.45)');
      }
    }, 11);
  }

  // 캠핑 상자 — 나무 상자 위에 격자 담요와 작은 냄비
  // 2026-12-19: 40×36 → 34×30으로 아담하게
  function campBox() {
    return sprite('camp_box', 34, 30, function (g) {
      shadow(g, 14, 2.8, 0.2);
      rect(g, -14, -16, 28, 16, '#c99a6b');
      rect(g, -14, -16, 28, 2, '#e0b585');
      rect(g, -14, -16, 2, 16, '#a9793f');
      rect(g, 12, -16, 2, 16, '#a9793f');
      rect(g, -14, -5, 28, 2, '#8a5f3f');
      rect(g, -14, -1, 28, 1, 'rgba(70,44,22,.35)');
      for (let i = 0; i < 3; i++) rect(g, -10, -13 + i * 3, 20, 1, 'rgba(120,84,50,.25)');
      // 밧줄 손잡이
      rect(g, -15, -12, 2, 5, '#e8d5a8'); rect(g, 13, -12, 2, 5, '#e8d5a8');
      // 상자 위 접어 둔 격자 담요
      rect(g, -12, -22, 18, 6, '#d97a5c');
      for (let i = 0; i < 3; i++) rect(g, -10 + i * 5, -22, 2, 6, '#f3e3c4');
      rect(g, -12, -19, 18, 1, 'rgba(243,227,196,.7)');
      rect(g, -12, -22, 18, 2, '#f09b80');
      // 옆에 끼워 둔 작은 냄비
      rect(g, 7, -24, 6, 4, '#9aa7a0');
      rect(g, 7, -24, 6, 1, '#c4d0ca');
      rect(g, 13, -22, 2, 1, '#9aa7a0');
      rect(g, 8, -26, 4, 2, '#7f8b85');
    });
  }

  // 등산 배낭 — 청록 배낭에 베개·침낭을 동그랗게 묶어 올렸어요
  // 2026-12-19: 30×34 → 24×27로 아담하게
  function campBackpack() {
    return sprite('camp_backpack', 24, 27, function (g) {
      shadow(g, 8, 2.2, 0.18);
      // 배낭 몸통
      rect(g, -7, -19, 15, 17, '#5f8f7a');
      rect(g, -7, -19, 15, 3, '#7fb19a');
      rect(g, -7, -3, 15, 2, '#3f6a58');
      rect(g, 5, -18, 2, 16, 'rgba(30,60,48,.25)');
      // 앞 주머니
      rect(g, -5, -10, 10, 7, '#6fa38c');
      rect(g, -5, -10, 10, 2, '#8fc2ab');
      rect(g, -5, -4, 10, 1, '#3f6a58');
      rect(g, -1, -9, 3, 1, '#e8d5a8');
      // 윗덮개 끈
      rect(g, -2, -17, 4, 2, '#d9b98a');
      // 옆 물통 주머니
      rect(g, 7, -9, 3, 6, '#c99a6b');
      rect(g, 7, -9, 3, 1, '#e0b585');
      // 위에 동그랗게 묶은 매트(침낭)
      ellipse(g, 0, -20, 9, 3, '#e8b06a');
      ellipse(g, 0, -20, 7.8, 2.2, '#f3cf96');
      rect(g, -8, -21, 15, 1, 'rgba(120,72,32,.28)');
      // 노란 끈 매듭
      rect(g, -1, -23, 2, 3, '#d9b98a');
      rect(g, -9, -19, 2, 3, '#d9b98a');
      rect(g, 7, -19, 2, 3, '#d9b98a');
    });
  }

  /* ------------------------------------------------------------------ 🪨 비밀 동굴 (2026-12-19) */
  // (1) 야외 입구 — 바위 절벽에 뻥 뚫린 어두운 아치형 동굴. 여닫는 문이 없습니다.
  //     입구 아치 폭 44px(±22), 높이 44px — game.js footprint의 좌우 바위·상단 돌과 같은 자리입니다.
  function caveEntrance() {
    return sprite('cave', 176, 128, function (g) {
      shadow(g, 82, 9, 0.30);
      // 뒤쪽 큰 바위 능선 — 오른쪽이 살짝 더 높은 울퉁불퉁한 산
      poly(g, [[-83, -2], [-79, -42], [-66, -84], [-44, -108], [-14, -118], [16, -114], [44, -104], [66, -80], [79, -44], [83, -2]], '#585769');
      // 왼쪽 위에서 비치는 밝은 윗면
      poly(g, [[-79, -42], [-66, -84], [-44, -108], [-14, -118], [16, -114], [40, -104], [30, -92], [8, -98], [-20, -100], [-44, -86], [-60, -56], [-68, -24]], '#7e7d95');
      // 오른쪽 그늘진 면
      poly(g, [[40, -104], [66, -80], [79, -44], [83, -2], [54, -2], [58, -48], [50, -80]], '#484756');
      // 바위 갈라진 결 — 층층이 이어진 금과 밝은 모서리
      for (let i = 0; i < 18; i++) {
        const sx = -72 + Math.floor(hash2(i, 1, 401) * 144);
        const sy = -100 + Math.floor(hash2(i, 2, 402) * 84);
        const len = 8 + Math.floor(hash2(i, 3, 403) * 16);
        rect(g, sx, sy, len, 1, i % 2 ? 'rgba(22,22,32,.36)' : 'rgba(196,198,224,.16)');
        if (i % 3 === 0) rect(g, sx + 4, sy + 1, 1, 5 + Math.floor(hash2(i, 4, 404) * 7), 'rgba(22,22,32,.30)');
      }
      // 이끼 — 절벽 곳곳에 초록빛
      for (let i = 0; i < 10; i++) {
        const mx = -70 + Math.floor(hash2(i, 5, 405) * 140);
        const my = -88 + Math.floor(hash2(i, 6, 406) * 66);
        ellipse(g, mx, my, 5, 3, 'rgba(84,124,86,.46)');
        rect(g, mx - 2, my - 2, 3, 1, 'rgba(142,184,124,.38)');
      }
      // 왼쪽 어깨에서 늘어진 덩굴
      for (let i = 0; i < 16; i++) {
        rect(g, -46 + Math.round(Math.sin(i * 0.7) * 2), -98 + i * 3, 2, 3, i % 2 ? '#4f7f54' : '#5f9463');
        if (i % 4 === 1) rect(g, -44 + Math.round(Math.sin(i * 0.7) * 2), -96 + i * 3, 3, 1, '#6faa72');
      }
      // 절벽 위 작은 결정 반짝임
      [[-54, -72], [40, -80], [60, -58], [-34, -100]].forEach(function (p) {
        rect(g, p[0], p[1], 2, 2, 'rgba(140,215,240,.55)');
        rect(g, p[0], p[1], 1, 1, 'rgba(240,252,255,.85)');
      });

      // ── 동굴 입구 — 아치형 어둠 (바깥 돌 테두리 → 안쪽 새카만 어둠)
      ellipse(g, 0, -30, 30, 30, '#37364a');
      rect(g, -30, -30, 60, 30, '#37364a');
      ellipse(g, 0, -30, 26, 26, '#4a495e');
      rect(g, -26, -30, 52, 30, '#4a495e');
      ellipse(g, 0, -30, 23, 23, '#232432');
      rect(g, -23, -30, 46, 30, '#232432');
      // 입구 안쪽 — 위는 새카맣고 아래로 갈수록 푸른 동굴 빛이 살짝
      const inner = g.createLinearGradient(0, -52, 0, 0);
      inner.addColorStop(0, '#04050a');
      inner.addColorStop(0.66, '#0b0e17');
      inner.addColorStop(1, '#16222f');
      g.fillStyle = inner;
      g.beginPath();
      g.moveTo(-21, 0);
      g.lineTo(-21, -30);
      g.arc(0, -30, 21, Math.PI, 0);
      g.lineTo(21, 0);
      g.closePath();
      g.fill();
      // 안쪽 바닥에 번지는 은은한 물빛
      rect(g, -13, -7, 26, 2, 'rgba(96,158,188,.24)');
      rect(g, -7, -11, 14, 1, 'rgba(120,186,216,.16)');
      // 아치 테두리 두툼한 돌멩이들
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (i + 0.5) / 9 * Math.PI;
        const bx = Math.round(Math.cos(a) * 28);
        const by = Math.round(-30 + Math.sin(a) * 28);
        ellipse(g, bx, by, 5.2, 4.6, i % 2 ? '#555468' : '#494859');
        rect(g, bx - 2, by - 2, 3, 1, 'rgba(184,188,214,.32)');
        rect(g, bx - 3, by + 2, 5, 1, 'rgba(16,16,26,.42)');
      }
      // 아치 좌우 기둥 돌
      [-26, 26].forEach(function (bx, i) {
        ellipse(g, bx, -26, 5.2, 5.4, i ? '#4f4e62' : '#5a596e');
        ellipse(g, bx, -14, 5.6, 6, i ? '#555468' : '#60607a');
        rect(g, bx - 2, -18, 2, 2, 'rgba(184,188,214,.28)');
        rect(g, bx - 3, -10, 5, 1, 'rgba(16,16,26,.36)');
      });
      // 아치 꼭대기 이끼와 처마 돌
      ellipse(g, 0, -60, 15, 4.4, '#4f4f61');
      ellipse(g, 0, -61, 11, 3, 'rgba(84,124,86,.62)');
      rect(g, -6, -63, 5, 1, 'rgba(142,184,124,.4)');
      // 입구 앞 자갈돌
      [[-36, -3], [37, -2], [50, -4], [-53, -4]].forEach(function (p, i) {
        ellipse(g, p[0], p[1], 7, 3.6, i % 2 ? '#4e4d60' : '#5b5a6e');
        rect(g, p[0] - 4, p[1] - 2, 5, 1, 'rgba(174,180,210,.32)');
      });
    }, 4);
  }

  // (2) 동굴 안 벽 횃불 — 은은한 주황빛 광원 (빛무리는 game.js가 일렁이게 그립니다)
  function caveTorch() {
    return sprite('cave_torch', 18, 36, function (g) {
      // 벽에 박은 쇠 거치대와 자루
      rect(g, -4, -16, 8, 4, '#4a495a');
      rect(g, -4, -16, 8, 1, '#6f6e84');
      rect(g, -5, -10, 10, 2, '#3c3b4a');
      rect(g, -2, -13, 4, 13, '#5a4432');
      rect(g, -2, -13, 1, 13, '#7a5e44');
      // 불꽃 — 도트로 이글거리는 주황
      ellipse(g, 0, -21, 5.2, 7.2, '#f0862f');
      ellipse(g, 0, -22, 3.6, 5.2, '#ffc857');
      ellipse(g, 0, -23, 1.9, 2.8, '#fff3c4');
      rect(g, -1, -31, 2, 4, '#ffb347');
      rect(g, 1, -29, 1, 3, '#ff8f3a');
      rect(g, -4, -30, 1, 1, 'rgba(255,200,110,.85)');
      rect(g, 3, -32, 1, 1, 'rgba(255,220,150,.7)');
    }, 4);
  }

  // (3) 동굴 수정 덩이 — 푸른 수정과 보랏빛 수정이 뾰족하게 솟은 돌무더기
  function caveCrystal() {
    return sprite('cave_crystal', 28, 34, function (g) {
      shadow(g, 9, 2.6, 0.32);
      ellipse(g, 0, -3, 10, 3.4, '#34333f');
      // 큰 수정 — 푸른빛
      poly(g, [[-8, -4], [-6, -18], [-2, -27], [1, -16], [2, -4]], '#4aa8c8');
      poly(g, [[-8, -4], [-6, -18], [-2, -27], [-2, -16], [-4, -4]], '#8fe0f2');
      rect(g, -4, -22, 1, 12, 'rgba(235,252,255,.85)');
      // 두 번째 수정 — 보랏빛
      poly(g, [[1, -4], [4, -14], [7, -20], [9, -11], [9, -4]], '#6f6ad0');
      poly(g, [[1, -4], [4, -14], [7, -20], [6, -11], [5, -4]], '#b3aef5');
      rect(g, 6, -17, 1, 8, 'rgba(240,238,255,.8)');
      // 작은 수정 조각들
      poly(g, [[-11, -3], [-9, -10], [-6, -3]], '#5cc0d8');
      rect(g, -9, -8, 1, 4, 'rgba(230,250,255,.7)');
      poly(g, [[8, -3], [10, -9], [12, -3]], '#8a84e0');
      // 반짝임
      rect(g, -3, -30, 1, 3, 'rgba(255,255,255,.9)');
      rect(g, -4, -29, 3, 1, 'rgba(255,255,255,.9)');
      rect(g, 8, -22, 1, 2, 'rgba(255,255,255,.8)');
    }, 4);
  }

  // (4) 물웅덩이 한가운데 바위 — 폭포 물줄기를 맞고 그 위에 도인이 가부좌를 틉니다
  //     2026-12-19 도인과 함께 약 2/3 크기(51×23)로 줄였습니다 — 플레이어 키에 어울리는 아담한 비율.
  function caveRock() {
    return shrinkPixelSprite(caveRockFull(), 2, 3);
  }
  function caveRockFull() {
    return sprite('cave_rock_full', 76, 34, function (g) {
      // 물속에 잠긴 밑동
      ellipse(g, 0, -2, 34, 6.5, '#23232e');
      // 두툼한 바위 — 좌우로 물결에 깎인 모양
      poly(g, [[-34, -2], [-28, -14], [-14, -22], [4, -24], [20, -19], [31, -11], [35, -2]], '#4b4a5a');
      poly(g, [[-30, -8], [-22, -18], [-10, -22], [3, -22], [10, -16], [-2, -10], [-16, -8]], '#6b6a80');
      // 윗면 — 폭포 빛을 받아 밝고 촉촉하게
      ellipse(g, -6, -20, 13, 3.4, '#8a89a2');
      ellipse(g, 2, -22, 6, 2, 'rgba(210,225,240,.5)');
      // 젖은 강조와 이끼
      rect(g, -22, -12, 10, 1, 'rgba(170,200,220,.45)');
      rect(g, 12, -14, 8, 1, 'rgba(170,200,220,.35)');
      ellipse(g, 20, -8, 5, 2.4, 'rgba(86,126,88,.5)');
      // 바위 면의 갈라진 결
      rect(g, -16, -13, 8, 1, 'rgba(22,22,34,.34)');
      rect(g, -10, -9, 1, 4, 'rgba(22,22,34,.28)');
      rect(g, 4, -9, 9, 1, 'rgba(22,22,34,.30)');
      rect(g, 11, -7, 1, 4, 'rgba(22,22,34,.24)');
      rect(g, -24, -10, 5, 1, 'rgba(196,212,236,.24)');
      // 물결에 잠긴 밑동 — 물빛 띠
      rect(g, -32, -3, 64, 2, 'rgba(120,180,210,.35)');
      rect(g, -14, -18, 20, 1, 'rgba(30,30,44,.35)');
    }, 4);
  }

  // (5) 🧙 폭포 아래 도인 — 상투 튼 백발, 긴 흰 수염, 연한 베이지빛 도포, 아빠다리(가부좌),
  //     무릎 위에 손을 얹고 눈을 감고 명상하며 폭포수를 맞고 있습니다. (원점: 바위 위 발밑)
  //     2026-12-19 도인 스프라이트가 플레이어보다 너무 커 보여 2/3(32×40)로 줄였습니다.
  function caveHermit() {
    return shrinkPixelSprite(caveHermitFull(), 2, 3);
  }
  function caveHermitFull() {
    return sprite('cave_hermit_full', 48, 60, function (g) {
      const skin = '#edcaa6', skinSh = '#d2a67d', skinLt = '#fbe4c9';
      const robe = '#eee6d2', robeSh = '#d2c7ae', robeDp = '#b0a58b', robeLt = '#fbf7ea';
      const hair = '#f8f5ef', hairSh = '#cfcbc1', hairDp = '#a5a198';
      const sash = '#a98a5e', sashLt = '#c9ab7e', sashDk = '#7f643c';

      // 접어 앉은 다리 아래 그림자
      ellipse(g, 0, 0.5, 18, 3.4, 'rgba(8,12,20,.28)');

      // ── 아빠다리(가부좌): 무릎이 양옆으로 활짝 벌어지고 정강이가 앞에서 교차
      ellipse(g, -10, -7, 9, 6.4, robe);
      ellipse(g, 10, -7, 9, 6.4, robe);
      ellipse(g, -13.5, -4.5, 4.2, 4, robeSh);
      ellipse(g, 13.5, -4.5, 4.2, 4, robeSh);
      ellipse(g, -10, -9, 5.4, 2.6, robeLt);
      ellipse(g, 10, -9, 5.4, 2.6, robeLt);
      // 앞에서 교차한 정강이(도포 자락) — 위 자락은 밝고 아래 자락은 그늘
      poly(g, [[-15, -6], [-4, -11], [7, -10], [16, -6], [8, -2], [-4, 0], [-13, -2]], robe);
      poly(g, [[-14, -6], [-4, -11], [7, -10], [2, -5], [-8, -3]], robeLt);
      poly(g, [[-12, -1], [8, -2], [16, -6], [17, -3], [6, 2], [-6, 2], [-16, -2]], robeSh);
      rect(g, -10, 1, 21, 2, robeDp);
      rect(g, -3, -8, 9, 1, robeDp);
      rect(g, 5, -5, 7, 1, robeSh);

      // ── 상체 도포 — 어깨는 넓고 허리로 살짝 좁아지는 실루엣
      poly(g, [[-9, -30], [9, -30], [10, -21], [8, -11], [-8, -11], [-10, -21]], robe);
      rect(g, -8, -30, 16, 3, robeLt);
      rect(g, -10, -21, 3, 10, robeSh);
      rect(g, 7, -21, 3, 10, robeSh);
      // 도포 앞 깃 — 왼쪽 옷자락이 오른쪽 위로 여며진 V자
      for (let i = 0; i < 11; i++) rect(g, -5 + Math.round(i * 0.46), -30 + i, 2, 1, robeLt);
      for (let i = 0; i < 11; i++) rect(g, 4 - Math.round(i * 0.42), -30 + i, 2, 1, robeSh);
      rect(g, -1, -19, 2, 5, robeDp);
      // 허리띠와 매듭, 늘어뜨린 띠끝
      rect(g, -9, -16, 18, 3, sash);
      rect(g, -9, -16, 18, 1, sashLt);
      rect(g, -9, -14, 18, 1, sashDk);
      rect(g, -2, -16, 5, 4, sashDk);
      rect(g, -1, -15, 3, 2, sashLt);
      rect(g, -1, -12, 2, 6, sash);
      rect(g, 1, -12, 2, 4, sashDk);
      rect(g, -1, -7, 2, 1, sashDk);

      // ── 넓은 소매와 팔 — 어깨에서 무릎으로 내려오며 손이 무릎 위에
      poly(g, [[-9, -29], [-15, -22], [-18, -12], [-13, -9], [-9, -16], [-8, -24]], robe);
      poly(g, [[9, -29], [15, -22], [18, -12], [13, -9], [9, -16], [8, -24]], robe);
      rect(g, -14, -22, 2, 9, robeLt);
      rect(g, -17, -15, 4, 1, robeDp);
      rect(g, 12, -22, 2, 9, robeLt);
      rect(g, 13, -15, 4, 1, robeDp);
      rect(g, -11, -25, 2, 8, robeSh);
      rect(g, 9, -25, 2, 8, robeSh);

      // ── 무릎 위에 얹은 두 손 (손바닥을 위로 편 경전 자세)
      ellipse(g, -15, -11, 3.8, 2.4, skin);
      ellipse(g, 15, -11, 3.8, 2.4, skin);
      rect(g, -17, -12, 3, 1, skinLt);
      rect(g, 15, -12, 3, 1, skinLt);
      rect(g, -15, -10, 4, 1, skinSh);
      rect(g, 11, -10, 4, 1, skinSh);
      rect(g, -18.5, -12, 1, 2, skin);
      rect(g, 17.5, -12, 1, 2, skin);

      // ── 목
      rect(g, -3, -33, 6, 4, skinSh);

      // ── 얼굴 — 눈을 감고 고요히 미소 짓는 노도인
      ellipse(g, 0, -39, 7.6, 8.2, skin);
      ellipse(g, -2.6, -41, 4.2, 3.8, skinLt);
      rect(g, -8.6, -39, 2, 4, skin);
      rect(g, 6.6, -39, 2, 4, skin);
      rect(g, -7.6, -38, 1, 2, skinSh);
      rect(g, 6.6, -38, 1, 2, skinSh);
      // 흰 눈썹 — 길게 뻗어 내려온 노인의 눈썹
      rect(g, -6, -44, 5, 1, hair);
      rect(g, 1, -44, 5, 1, hair);
      rect(g, -7, -43, 1, 1, hairSh);
      rect(g, 6, -43, 1, 1, hairSh);
      // 감은 눈 — 완만하게 내려앉은 호
      rect(g, -5, -41, 3, 1, '#6b5544');
      rect(g, -4, -40, 2, 1, '#8f7358');
      rect(g, 2, -41, 3, 1, '#6b5544');
      rect(g, 2, -40, 2, 1, '#8f7358');
      // 코
      rect(g, -1, -39, 2, 2, skinSh);
      rect(g, 0, -38, 1, 1, '#c48f66');
      // 볼의 은은한 홍조
      rect(g, -6, -36, 2, 1, 'rgba(214,138,120,.42)');
      rect(g, 4, -36, 2, 1, 'rgba(214,138,120,.42)');

      // ── 콧수염과 긴 흰 수염 — 턱에서 가슴까지 흘러내립니다
      rect(g, -5, -36, 4, 2, hair);
      rect(g, 1, -36, 4, 2, hair);
      rect(g, -6, -35, 1, 1, hair);
      rect(g, 5, -35, 1, 1, hair);
      poly(g, [[-6, -34], [6, -34], [7, -26], [3, -16], [0, -11], [-3, -16], [-7, -26]], hair);
      poly(g, [[-6, -34], [-1, -34], [-2, -25], [0, -13], [-3, -16], [-7, -26]], '#ffffff');
      poly(g, [[2, -34], [6, -34], [7, -26], [3, -16], [1, -22]], hairSh);
      rect(g, -2, -28, 1, 10, hairSh);
      rect(g, 1, -30, 1, 8, hairDp);
      rect(g, -1, -13, 1, 3, hairSh);

      // ── 백발 — 이마 위로 넘긴 머리와 위로 틀어 올린 상투
      ellipse(g, 0, -47, 7.4, 2.2, hair);
      rect(g, -7, -47, 14, 2, hair);
      rect(g, -8, -46, 2, 5, hair);
      rect(g, 6, -46, 2, 5, hair);
      rect(g, -8, -43, 1, 2, hairSh);
      rect(g, 7, -43, 1, 2, hairSh);
      rect(g, -6, -47, 6, 1, '#ffffff');
      rect(g, 2, -47, 5, 1, hairSh);
      rect(g, -4, -45, 1, 2, hairSh);
      // 상투 — 머리 위에 동그랗게 틀어 올린 쪽
      ellipse(g, 0, -52, 4.6, 3.8, hair);
      ellipse(g, -1, -53, 2.6, 1.8, '#ffffff');
      rect(g, -4, -50, 8, 2, hairSh);
      rect(g, -3, -49, 6, 1, hair);
      // 비녀 — 상투를 가로지른 나무빛 핀
      rect(g, -8, -52, 16, 1, sashLt);
      rect(g, -9, -53, 2, 3, sash);
      rect(g, 7, -53, 2, 3, sashDk);
    }, 4);
  }

  /* ---------------- 🏴‍☠️ 고잉 울프호 · 해적 선장 (2026-12-20) ---------------- */
  // 남쪽 해변 부두 옆 바다에 정박한 해적선. 양 머리 선수상(조각상)·갈색 원목 선체·밀짚모자 해골 돛·
  // 뒤쪽 귤나무 등 아기자기한 도트 감성을 압축해서 그립니다(176×118, 물높이 기준으로 앵커).
  function goingMerryShip() {
    return sprite('going_merry', 176, 118, function (g) {
      // 🌊 바닥 물결·거품
      ellipse(g, -4, 1, 74, 9, 'rgba(120,200,235,.55)');
      ellipse(g, -8, 0, 66, 7, 'rgba(165,225,248,.68)');
      for (let i = 0; i < 14; i++) {
        const hx = -66 + Math.floor(hash2(i, 3, 91) * 130);
        const hy = -2 + Math.floor(hash2(i, 5, 92) * 6);
        rect(g, hx, hy, 4 + (i % 3) * 2, 1, 'rgba(245,252,255,.82)');
      }
      // 🪵 선체 — 넉넉한 목선
      poly(g, [[-70, -36], [-60, -8], [-30, 2], [34, 2], [62, -8], [70, -36], [52, -31], [-56, -31]], '#93603a');
      poly(g, [[-66, -34], [-58, -12], [-30, -3], [34, -3], [58, -12], [66, -34], [52, -30], [-54, -30]], '#a9733f');
      poly(g, [[-60, -9], [-30, 1], [34, 1], [62, -9], [54, -8], [32, -3], [-30, -3]], '#6f4627');
      // 판자 가로 결
      rect(g, -58, -14, 114, 1, 'rgba(80,48,24,.40)');
      rect(g, -62, -20, 122, 1, 'rgba(80,48,24,.36)');
      rect(g, -64, -26, 126, 1, 'rgba(80,48,24,.32)');
      for (let i = 0; i < 10; i++) rect(g, -50 + i * 11, -18 + (i % 2) * 5, 1, 5, 'rgba(80,48,24,.24)');
      // 앞갑판 난간
      rect(g, -60, -38, 58, 3, '#c08a4e'); rect(g, -60, -38, 58, 1, '#e0ad6a');
      for (let i = 0; i < 6; i++) rect(g, -58 + i * 10, -47, 2, 9, '#b37f48');
      rect(g, -62, -49, 64, 3, '#c9965a'); rect(g, -62, -49, 64, 1, '#e3b274');
      // 조타 수레바퀴(작은 실루엣)
      ellipse(g, -36, -41, 4, 4, '#7a4e2c');
      rect(g, -37, -41, 3, 3, '#b37f48');
      rect(g, -36, -47, 1, 7, '#8a5a34'); rect(g, -43, -42, 13, 1, '#8a5a34');
      // 술통 하나
      rect(g, 4, -42, 7, 8, '#a9733f'); rect(g, 4, -42, 7, 1, '#c9965a'); rect(g, 4, -39, 7, 1, '#7a4e2c');
      // 🏠 뒷갑판 선실 (오른쪽 높은 갑판)
      rect(g, 22, -54, 44, 24, '#9a663d');
      rect(g, 22, -54, 44, 3, '#c08a4e');
      rect(g, 22, -54, 2, 24, '#7c4f2c'); rect(g, 64, -54, 2, 24, '#7c4f2c');
      rect(g, 30, -47, 6, 6, '#3b2b20'); rect(g, 31, -46, 4, 4, '#ffe2a0');
      rect(g, 44, -47, 6, 6, '#3b2b20'); rect(g, 45, -46, 4, 4, '#ffd27a');
      rect(g, 52, -66, 12, 12, '#9a663d'); rect(g, 54, -63, 5, 5, '#3b2b20'); rect(g, 55, -62, 3, 3, '#ffe2a0');
      // 뒷갑판 난간
      rect(g, 20, -58, 48, 3, '#c9965a'); rect(g, 20, -58, 48, 1, '#e3b274');
      for (let i = 0; i < 7; i++) rect(g, 23 + i * 7, -65, 2, 7, '#b37f48');
      rect(g, 20, -67, 48, 2, '#c9965a');
      // 🍊 뒷갑판 귤나무 두 그루
      ellipse(g, 32, -74, 9, 8, '#3f8a4a'); ellipse(g, 30, -77, 6, 5, '#5fae5c'); ellipse(g, 35, -72, 5, 4, '#2f7440');
      rect(g, 31, -71, 2, 5, '#7d5539');
      rect(g, 28, -77, 2, 2, '#f08a2a'); rect(g, 33, -75, 2, 2, '#ffbc63'); rect(g, 35, -79, 2, 2, '#f08a2a');
      ellipse(g, 55, -72, 8, 7, '#3f8a4a'); ellipse(g, 53, -75, 5, 4, '#5fae5c'); ellipse(g, 58, -70, 4, 3, '#2f7440');
      rect(g, 54, -69, 2, 4, '#7d5539');
      rect(g, 51, -75, 2, 2, '#f08a2a'); rect(g, 56, -73, 2, 2, '#ffbc63'); rect(g, 58, -76, 2, 2, '#f08a2a');
      // ⛵ 뒷돛대와 작은 돛
      rect(g, 44, -98, 2, 40, '#8a5a34'); rect(g, 44, -98, 1, 40, '#b37f48');
      poly(g, [[46, -95], [70, -88], [46, -70]], '#f5eedc');
      poly(g, [[46, -95], [58, -91], [46, -81]], '#e6dcc4');
      // ⛵ 가운데 돛대 · 망대 · 가로 활대
      rect(g, -5, -102, 3, 66, '#8a5a34'); rect(g, -5, -102, 1, 66, '#b37f48');
      rect(g, -14, -96, 18, 6, '#8a5a34'); rect(g, -14, -96, 18, 2, '#b37f48'); rect(g, -11, -95, 12, 1, '#5e3a20');
      rect(g, -48, -84, 82, 3, '#a9733f'); rect(g, -48, -84, 82, 1, '#c9965a');
      // ☠️🐺 늑대 해적 돛 마크 — 크림빛 돛 위에 교차한 뼈와 은빛 늑대 머리, 붉은 두건
      poly(g, [[-45, -82], [12, -82], [8, -44], [-8, -32], [-30, -36], [-45, -46]], '#f3ead4');
      poly(g, [[-45, -82], [-33, -82], [-33, -39], [-45, -46]], '#e4d8bd');
      poly(g, [[4, -82], [12, -82], [8, -44], [2, -38]], '#e4d8bd');
      rect(g, -44, -66, 52, 1, 'rgba(170,150,110,.35)');
      // 교차한 뼈
      for (let i = 0; i < 11; i++) {
        rect(g, -31 + i * 2, -69 + i, 2, 2, '#fbf6ea');
        rect(g, -31 + i * 2, -58 - i, 2, 2, '#fbf6ea');
      }
      rect(g, -32, -70, 2, 3, '#fbf6ea'); rect(g, -10, -58, 2, 3, '#fbf6ea');
      rect(g, -32, -59, 2, 3, '#fbf6ea'); rect(g, -10, -69, 2, 3, '#fbf6ea');
      // 늑대 머리 (은빛/밝은 회색) — 뾰족한 귀 두 개
      poly(g, [[-27, -68], [-25, -77], [-19, -70]], '#e8ecf2');
      poly(g, [[-18, -70], [-13, -77], [-11, -68]], '#dfe5ee');
      rect(g, -24, -73, 1, 3, '#8fa0b5'); rect(g, -15, -73, 1, 3, '#8fa0b5');
      ellipse(g, -19, -63, 8, 7, '#e8ecf2');
      ellipse(g, -19, -60, 6, 4.6, '#f4f7fb');
      ellipse(g, -17, -67, 4, 2.4, '#d2dae6');
      // 매서운 늑대 눈 (호박빛) · 코 · 송곳니
      rect(g, -25, -64, 4, 1, '#2a2f3a'); rect(g, -17, -64, 4, 1, '#2a2f3a');
      rect(g, -24, -64, 1, 2, '#f0b64a'); rect(g, -16, -64, 1, 2, '#f0b64a');
      rect(g, -21, -60, 4, 2, '#2a2f3a');
      rect(g, -20, -56, 1, 2, '#ffffff'); rect(g, -18, -56, 1, 2, '#ffffff');
      rect(g, -21, -57, 4, 1, '#8fa0b5');
      // 붉은 두건 한 줄
      rect(g, -25, -55, 13, 2, '#c94b3e'); rect(g, -25, -55, 13, 1, '#e0655a');
      rect(g, -11, -54, 3, 3, '#a8323a');
      // 깃발(돛대 꼭대기) — 검은 바탕에 은빛 늑대 머리 점
      rect(g, -3, -108, 12, 6, '#23222b'); rect(g, -3, -108, 12, 1, '#3a3946');
      rect(g, 1, -106, 3, 2, '#e8ecf2'); rect(g, 0, -107, 1, 1, '#e8ecf2'); rect(g, 4, -107, 1, 1, '#e8ecf2');
      // 🐺 은빛 늑대 머리 선수상 (왼쪽 앞)
      rect(g, -68, -30, 12, 3, '#8f5d36');
      // 목·어깨 털
      ellipse(g, -64, -40, 9, 8, '#c3ccd8');
      // 귀 두 개 — 뾰족하게 서 있음
      poly(g, [[-72, -50], [-70, -60], [-63, -51]], '#dfe5ee');
      poly(g, [[-63, -51], [-59, -59], [-55, -49]], '#cfd8e4');
      rect(g, -69, -56, 1, 4, '#8fa0b5'); rect(g, -59, -56, 1, 4, '#8fa0b5');
      // 머리와 주둥이 (왼쪽 바다를 향해)
      ellipse(g, -66, -42, 10, 9, '#dfe5ee');
      poly(g, [[-75, -45], [-86, -40], [-86, -34], [-76, -33], [-70, -36]], '#eef2f8');
      poly(g, [[-84, -38], [-86, -34], [-76, -33], [-78, -36]], '#cfd8e4');
      rect(g, -79, -43, 5, 2, '#c3ccd8');
      // 매서운 눈 · 코 · 송곳니 · 볼 털
      rect(g, -79, -45, 4, 1, '#2a2f3a'); rect(g, -71, -45, 3, 1, '#2a2f3a');
      rect(g, -78, -45, 1, 2, '#f0b64a'); rect(g, -70, -45, 1, 2, '#f0b64a');
      rect(g, -88, -39, 3, 2, '#232732');
      rect(g, -83, -33, 1, 2, '#ffffff'); rect(g, -80, -33, 1, 2, '#ffffff');
      rect(g, -74, -38, 2, 2, '#dfe5ee'); rect(g, -72, -36, 2, 2, '#cfd8e4');
      // 붉은 목끈
      rect(g, -68, -34, 12, 2, '#c94b3e'); rect(g, -68, -34, 12, 1, '#e0655a');
      // 배 앞쪽 연결 나무
      rect(g, -66, -30, 14, 3, '#c08a4e'); rect(g, -66, -30, 14, 1, '#e0ad6a');
    }, 10);
  }

  // 🏴‍☠️ 젊은 해적 선장 (20×36, 다른 NPC와 같은 20×26 비율의 몸에 해적모·깃털이 조금 더 높습니다)
  // 착장: 외눈 안대 없음 · 헝클어진 검은 머리 · 붉은 깃털과 해골 마크가 달린 금테 검은 해적모 ·
  //       오른쪽(화면 왼쪽) 금빛 링 귀걸이 · 금색 장식 남색 롱코트 · 흰 셔츠 · 붉은 허리띠
  function pirateCaptain() {
    return sprite('pirate-captain', 20, 36, function (g) {
      const skin = '#f2d7bd', skinShade = '#dcb898', skinLight = '#fbe9d6';
      const hair = '#1b1a22', hairLt = '#3a3746';
      const coat = '#1f2947', coatDark = '#161d35', gold = '#d8ac4e', goldLt = '#f0cc72';
      const shirt = '#f4f0e6', sash = '#a9323a';
      // 발밑 그림자
      ellipse(g, 0, 0.7, 6.2, 2.0, 'rgba(8,10,16,.34)');
      // 부츠 · 짙은 남색 바지
      rect(g, -4, -6, 3, 6, '#2a211c'); rect(g, 1, -6, 3, 6, '#2a211c');
      rect(g, -4, -6, 1, 6, '#191310'); rect(g, 3, -6, 1, 6, '#191310');
      rect(g, -5, -1, 4, 1, '#140f0d'); rect(g, 1, -1, 4, 1, '#140f0d');
      rect(g, -4, -10, 3, 4, coatDark); rect(g, 1, -10, 3, 4, coatDark);
      // 롱코트 자락 — 금빛 테두리
      rect(g, -6, -13, 2, 8, coat); rect(g, 4, -13, 2, 8, coat);
      rect(g, -6, -13, 1, 8, gold); rect(g, 5, -13, 1, 8, gold);
      // 코트 몸통
      rect(g, -5, -19, 10, 7, coat);
      rect(g, -5, -19, 1, 7, gold); rect(g, 4, -19, 1, 7, gold);
      rect(g, -5, -18, 2, 2, goldLt); rect(g, 3, -18, 2, 2, goldLt);
      // 흰 셔츠 (깊게 파인 V)
      rect(g, -3, -19, 6, 6, shirt);
      rect(g, -1, -19, 2, 5, '#e6e0d2');
      rect(g, -3, -15, 6, 1, '#e0d9c8');
      // 붉은 허리띠와 늘어진 매듭
      rect(g, -5, -11, 10, 2, sash); rect(g, -5, -11, 10, 1, '#c9464c');
      rect(g, 2, -10, 2, 4, '#8f2730'); rect(g, 2, -8, 1, 3, sash);
      // 벨트와 금 버클
      rect(g, -5, -13, 10, 1, '#3a2a22'); rect(g, -1, -13, 2, 2, gold);
      // 팔(코트 소매)과 소맷부리 금장
      rect(g, -7, -18, 2, 6, coat); rect(g, 5, -18, 2, 6, coat);
      rect(g, -7, -13, 2, 1, goldLt); rect(g, 5, -13, 2, 1, goldLt);
      // 목
      rect(g, -2, -20, 4, 1, skinShade);
      // 얼굴 — 또렷한 청년 선장
      rect(g, -4, -25, 8, 5, skin);
      rect(g, -4, -21, 8, 1, skinShade);
      rect(g, -5, -24, 1, 3, skinShade); rect(g, 4, -24, 1, 3, skinShade);
      rect(g, -4, -25, 3, 1, skinLight);
      // 시니컬하게 반쯤 내리뜬 눈 · 살짝 치켜올린 눈썹
      rect(g, -4, -24, 3, 1, hair); rect(g, 1, -24, 3, 1, hair);
      rect(g, -3, -23, 2, 1, '#2c2a33'); rect(g, 1, -23, 2, 1, '#2c2a33');
      rect(g, -3, -23, 1, 1, '#7a6a86'); rect(g, 2, -23, 1, 1, '#7a6a86');
      rect(g, -3, -22, 2, 1, 'rgba(220,184,152,.55)'); rect(g, 1, -22, 2, 1, 'rgba(220,184,152,.55)');
      // 코 · 살짝 비뚠 입꼬리
      rect(g, 0, -22, 1, 1, skinShade);
      rect(g, -1, -20, 3, 1, '#9c6b62');
      rect(g, 2, -21, 1, 1, '#9c6b62');
      // 금빛 링 귀걸이 — 오른쪽 귀(화면 왼쪽)
      rect(g, -6, -22, 1, 1, goldLt); rect(g, -6, -21, 1, 1, gold); rect(g, -5, -21, 1, 1, goldLt);
      // 헝클어진 검은 머리 — 삐죽삐죽
      rect(g, -5, -27, 10, 2, hair);
      rect(g, -6, -26, 2, 5, hair); rect(g, 4, -26, 2, 5, hair);
      rect(g, -6, -22, 2, 2, hair); rect(g, 4, -22, 2, 2, hair);
      rect(g, -4, -25, 2, 1, hair); rect(g, 0, -25, 2, 2, hair); rect(g, 3, -25, 1, 1, hair);
      rect(g, -1, -26, 1, 1, hairLt); rect(g, 2, -27, 2, 1, hairLt);
      // 금테 검은 해적모(삼각모) — 챙 · 금테 · 해골 마크 · 붉은 깃털
      rect(g, -9, -28, 18, 2, '#16151b');
      rect(g, -9, -27, 18, 1, gold);
      poly(g, [[-7, -28], [0, -31], [7, -28]], '#1b1a22');
      rect(g, -4, -30, 8, 2, '#24222d');
      rect(g, -1, -30, 2, 2, '#f2efe4'); rect(g, -1, -29, 1, 1, '#1b1a22'); rect(g, 1, -29, 1, 1, '#1b1a22');
      poly(g, [[-5, -28], [-10, -30], [-8, -32], [-4, -29]], '#b8323a');
      rect(g, -8, -31, 2, 1, '#d9535a');
    }, 4);
  }

  // 🎡 조타 수레바퀴
  function merryWheel() {
    return sprite('merry_wheel', 32, 42, function (g) {
      shadow(g, 8, 2.4, 0.18);
      rect(g, -5, -2, 10, 3, '#6e4526');
      rect(g, -2, -14, 4, 13, '#8a5a34'); rect(g, -2, -14, 1, 13, '#b37f48');
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const x = Math.round(Math.cos(a) * 12), y = Math.round(-24 + Math.sin(a) * 12);
        rect(g, x, y, 3, 3, '#a9733f');
      }
      ellipse(g, 0, -24, 13, 13, '#8a5a34');
      ellipse(g, 0, -24, 10, 10, '#c08a4e');
      ellipse(g, 0, -24, 7, 7, '#6d4a2c');
      rect(g, 0, -36, 1, 24, '#c9965a'); rect(g, -12, -24, 24, 1, '#c9965a');
      ellipse(g, 0, -24, 2.6, 2.6, '#d8ac4e');
    }, 4);
  }

  // 🗺️ 해도를 펼친 나무 테이블
  function merryTable() {
    return sprite('merry_table', 66, 44, function (g) {
      shadow(g, 26, 3.4, 0.2);
      rect(g, -26, -26, 4, 25, '#7c4f2c'); rect(g, 22, -26, 4, 25, '#7c4f2c');
      rect(g, -26, -26, 1, 25, '#a9733f'); rect(g, 22, -26, 1, 25, '#a9733f');
      rect(g, -30, -30, 60, 10, '#b0763f');
      rect(g, -30, -30, 60, 2, '#d09a5c');
      rect(g, -30, -22, 60, 2, '#7c4f2c');
      // 해도 (크림색 양피지)
      poly(g, [[-19, -29], [4, -31], [10, -22], [-14, -20]], '#efdfb4');
      rect(g, -12, -27, 8, 1, '#c0a878'); rect(g, 0, -25, 6, 1, '#c0a878');
      rect(g, -8, -23, 10, 1, '#c0a878'); rect(g, 2, -22, 1, 1, '#c9464c');
      // 스탠드 촛불
      rect(g, 17, -35, 3, 6, '#f0e6cc'); rect(g, 17, -33, 3, 2, '#d9c9a0');
      rect(g, 18, -38, 1, 3, '#ffd76b'); rect(g, 18, -39, 1, 1, '#ff9a3a');
      rect(g, 15, -30, 7, 2, '#8a5a34');
      // 나무 컵
      rect(g, -25, -36, 6, 7, '#a9733f'); rect(g, -25, -36, 6, 1, '#d09a5c'); rect(g, -24, -33, 4, 1, '#6d4a2c');
    }, 4);
  }

  // 🪑 선실 나무 의자
  function merryChair() {
    return sprite('merry_chair', 22, 30, function (g) {
      shadow(g, 8, 2.2, 0.18);
      rect(g, -7, -15, 14, 4, '#c08a4e'); rect(g, -7, -15, 14, 1, '#e0ad6a'); rect(g, -7, -12, 14, 1, '#8a5a34');
      rect(g, -7, -27, 14, 9, '#9a6636'); rect(g, -7, -27, 14, 1, '#c9965a');
      rect(g, -4, -24, 1, 6, '#7c4f2c'); rect(g, 0, -24, 1, 6, '#7c4f2c'); rect(g, 3, -24, 1, 6, '#7c4f2c');
      rect(g, -6, -11, 2, 11, '#8a5a34'); rect(g, 4, -11, 2, 11, '#8a5a34');
      rect(g, -6, -11, 1, 11, '#b37f48'); rect(g, 4, -11, 1, 11, '#b37f48');
    }, 4);
  }

  // 🕳️ 뚫린 배 구멍 → 수리된 판자 (repaired)
  function merryHole(repaired) {
    return sprite('merry_hole:' + (repaired ? 1 : 0), 68, 42, function (g) {
      if (repaired) {
        // 새 판자 네 장을 못질해 덮은 모습
        rect(g, -30, -26, 60, 22, '#c08a4e');
        rect(g, -30, -26, 60, 2, '#e0ad6a');
        rect(g, -30, -6, 60, 2, '#8a5a34');
        for (let i = 0; i < 4; i++) {
          const bx = -30 + i * 15;
          rect(g, bx, -26, 15, 20, i % 2 ? '#b88247' : '#c69256');
          rect(g, bx, -26, 1, 20, '#7c4f2c');
          rect(g, bx + 1, -25, 1, 19, 'rgba(255,222,170,.32)');
          rect(g, bx + 3, -23, 1, 1, '#5a3f28'); rect(g, bx + 11, -23, 1, 1, '#5a3f28');
          rect(g, bx + 3, -9, 1, 1, '#5a3f28'); rect(g, bx + 11, -9, 1, 1, '#5a3f28');
        }
        // 두드러진 못머리와 묶은 밧줄
        rect(g, -24, -16, 2, 2, '#d8ac4e'); rect(g, 21, -16, 2, 2, '#d8ac4e');
        rect(g, -18, -20, 30, 2, 'rgba(222,196,150,.85)');
        rect(g, -18, -20, 30, 1, 'rgba(255,236,196,.85)');
        return;
      }
      // 뚫린 구멍 — 부서진 판자 사이로 어두운 아래층과 물결이 보입니다
      rect(g, -32, -26, 64, 22, '#7c4f2c');
      for (let i = 0; i < 5; i++) {
        const bx = -32 + i * 13;
        if (i === 1 || i === 3) continue;
        rect(g, bx, -26, 13, 22, '#a9733f');
        rect(g, bx, -26, 1, 22, '#6d4a2c');
        rect(g, bx + 1, -25, 1, 20, 'rgba(255,222,170,.22)');
      }
      ellipse(g, 0, -15, 24, 9, '#150f0c');
      ellipse(g, -2, -14, 18, 6.4, '#0b0807');
      ellipse(g, -4, -12, 10, 3, 'rgba(70,140,180,.55)');
      rect(g, -10, -12, 8, 1, 'rgba(180,230,250,.65)');
      // 삐죽 내민 나무 조각
      poly(g, [[-28, -20], [-18, -18], [-22, -23]], '#c08a4e');
      poly(g, [[26, -12], [18, -14], [22, -9]], '#c08a4e');
      poly(g, [[-6, -24], [2, -22], [-2, -20]], '#b37f48');
      rect(g, -30, -4, 60, 2, '#5a3a22');
    }, 4);
  }

  // ✨ 발광버섯 램프 — 퀘스트 2를 마치면 선실 구석에서 청록빛을 냅니다
  function merryLamp() {
    return sprite('merry_lamp', 24, 32, function (g) {
      shadow(g, 8, 2.2, 0.18);
      rect(g, -7, -3, 14, 3, '#7c4f2c');
      rect(g, -8, -22, 16, 19, '#2c4a55');
      rect(g, -7, -21, 14, 17, '#3d6b74');
      rect(g, -6, -20, 12, 15, 'rgba(120,220,230,.30)');
      // 병 속 발광버섯 두 송이
      rect(g, -3, -10, 2, 5, '#c9f6f2'); rect(g, 1, -8, 2, 4, '#c9f6f2');
      ellipse(g, -2, -12, 4.4, 3, '#2fb8c9'); ellipse(g, -2, -13, 3, 1.6, '#6ee7f2');
      ellipse(g, 2, -10, 3.4, 2.4, '#3fc7d4'); ellipse(g, 2, -11, 2.2, 1.2, '#8cf0fb');
      rect(g, -3, -13, 1, 1, '#e8ffff'); rect(g, 3, -11, 1, 1, '#e8ffff');
      rect(g, -4, -20, 2, 14, 'rgba(255,255,255,.28)');
      // 코르크 마개
      rect(g, -4, -25, 8, 3, '#b98a5c'); rect(g, -4, -25, 8, 1, '#d9ab7a');
    }, 4);
  }

  /* ---------------- ☀️ 숨겨진 낙원 — 화사한 낮 정원 소품 · 바람의 요정 실피 (2026-12-22 낮 리뉴얼) ---------------- */
  // 밝은 대리석 난간 한 칸(4칸 폭) — 파란 하늘을 등지고 서서 햇빛을 받는 석조 난간. 초록 덩굴과 파스텔 꽃.
  function sunBalustrade() {
    return sprite('sun_balustrade', 68, 44, function (g) {
      ellipse(g, 0, -0.5, 30, 2.4, 'rgba(60,104,60,.26)');
      // 아랫돌 받침 (밑동)
      rect(g, -31, -5, 62, 5, '#d6ceb9');
      rect(g, -31, -5, 62, 1, '#f4efdf');
      rect(g, -31, -1, 62, 1, '#a89f8a');
      // 난간 발러스터 5개 — 가운데가 살찐 항아리 모양
      [-25, -12, 0, 12, 25].forEach(function (px) {
        rect(g, px - 1, -7, 2, 2, '#cfc7b2');
        rect(g, px - 2, -11, 4, 4, '#f1ecdc');
        rect(g, px - 1, -19, 2, 8, '#e8e2d0');
        rect(g, px - 2, -22, 4, 3, '#fbf7ea');
        rect(g, px - 2, -11, 1, 4, '#fffdf5');
        rect(g, px + 1, -19, 1, 8, '#c4bca7');
        rect(g, px + 1, -11, 1, 4, '#c0b8a3');
      });
      // 윗 난간 (코핑) — 햇빛에 밝은 대리석
      rect(g, -32, -29, 64, 6, '#f0ead9');
      rect(g, -32, -29, 64, 2, '#ffffff');
      rect(g, -32, -27, 64, 1, '#fbf7ec');
      rect(g, -32, -24, 64, 1, '#bdb49f');
      rect(g, -32, -29, 1, 6, '#d8d0bb');
      rect(g, 31, -29, 1, 6, '#c8bfaa');
      // 양 끝 기둥 (주두·기둥·주초석)
      [-30, 30].forEach(function (px) {
        rect(g, px - 4, -35, 8, 3, '#f6f1e2');
        rect(g, px - 4, -35, 8, 1, '#ffffff');
        rect(g, px - 3, -32, 6, 23, '#ebe5d4');
        rect(g, px - 3, -32, 1, 23, '#ffffff');
        rect(g, px + 2, -32, 1, 23, '#c6bea8');
        rect(g, px - 4, -9, 8, 4, '#ddd6c3');
        rect(g, px - 4, -9, 8, 1, '#fbf7ec');
      });
      // 기둥 사이 잔 새김
      [-18, -6, 6, 18].forEach(function (px) { rect(g, px - 1, -22, 2, 1, 'rgba(150,140,115,.5)'); });
      // 초록 덩굴 — 난간을 타고 흐르는 싱그러운 잎과 파스텔 꽃
      const vines = [[-20, 15, 0], [-4, 20, 1], [11, 12, 2], [22, 17, 3]];
      const fcol = ['#ffc2dc', '#fff0a0', '#ffffff', '#cdbcff', '#9bd9ff'];
      vines.forEach(function (v) {
        const vx = v[0], len = v[1];
        for (let k = 0; k < len; k++) {
          const off = Math.round(Math.sin(k * 0.9 + v[2]) * 1.4);
          set(g, vx + off, -28 + k, k % 3 === 0 ? '#46a85c' : '#358e4d');
          if (k % 4 === 1) { set(g, vx + off - 1, -28 + k, '#6fcf7a'); set(g, vx + off + 1, -28 + k + 1, '#8ee08c'); }
        }
        set(g, vx + 1, -28 + len, fcol[v[2] % fcol.length]);
        set(g, vx - 1, -28 + Math.floor(len * 0.6), fcol[(v[2] + 2) % fcol.length]);
        set(g, vx, -29 + len, '#ffe07a');
      });
      rect(g, -11, -30, 1, 1, 'rgba(255,255,255,.9)');
      rect(g, 8, -30, 1, 1, 'rgba(255,214,232,.9)');
    }, 4);
  }

  // 파스텔 꽃이 탐스럽게 핀 싱그러운 꽃덤불 — 정원 곳곳의 포인트
  function sunBush() {
    return sprite('sun_bush', 32, 36, function (g) {
      ellipse(g, 0, -0.5, 12, 2.8, 'rgba(60,104,60,.26)');
      // 잎 덩어리 — 밝은 초록
      ellipse(g, 0, -12, 11, 10, '#3f9e58');
      ellipse(g, -6, -8, 6.4, 5.4, '#4bb064');
      ellipse(g, 6, -8, 6.4, 5.4, '#46a85e');
      ellipse(g, -5, -13, 5.6, 4.2, '#6fcf7a');
      ellipse(g, 5, -14, 6, 4.6, '#62c474');
      ellipse(g, 1, -16, 5.6, 3.4, '#86dc86');
      ellipse(g, -8, -11, 3.4, 2.4, '#9fe68e');
      // 꽃송이 — 수국처럼 뭉친 파스텔 꽃 (분홍·하늘·라일락·흰색·노랑)
      const clusters = [[-5, -12, '#ffc2dc', '#ffe1ee'], [4, -15, '#b6dcff', '#e0f2ff'], [7, -8, '#d5bcff', '#efe4ff'], [-2, -5, '#ffffff', '#f4f8ff'], [-8, -7, '#fff0a0', '#fff8cc']];
      clusters.forEach(function (c) {
        ellipse(g, c[0], c[1], 3.2, 2.8, c[2]);
        ellipse(g, c[0] - 0.8, c[1] - 0.8, 1.8, 1.4, c[3]);
        set(g, c[0], c[1], '#fff6c4');
        set(g, c[0] - 2, c[1] + 1, c[2]);
        set(g, c[0] + 2, c[1] + 1, c[2]);
      });
      // 잎 결·꽃가루
      set(g, -3, -9, '#a6e27e'); set(g, 3, -10, '#a6e27e'); set(g, 0, -18, '#b6ea8a');
      rect(g, -9, -19, 1, 1, 'rgba(255,255,255,.8)');
      rect(g, 10, -13, 1, 1, 'rgba(255,240,170,.85)');
    }, 4);
  }

  // 작은 낮 들꽃 — 데이지·분홍·수국·라벤더·노랑 (tint)
  function sunFlower(tint) {
    const t = tint || 'white';
    const pal = {
      white: ['#ffffff', '#eef4e4', '#ffd45e', '#f6f0c4'],
      pink: ['#ffd1e3', '#ffeaf3', '#ffe07a', '#ffb0cf'],
      sky: ['#a9dcff', '#dcf2ff', '#fff0a8', '#7fc4f2'],
      lilac: ['#d3bcff', '#ede4ff', '#fff0a8', '#b79cf0'],
      sun: ['#ffe875', '#fff4b8', '#f2a63c', '#f7d24e']
    }[t] || ['#ffffff', '#eef4e4', '#ffd45e', '#f6f0c4'];
    return sprite('sun_flower:' + t, 14, 16, function (g) {
      // 가는 줄기와 이파리
      rect(g, 0, -5, 1, 5, '#4b9e46');
      rect(g, -2, -3, 2, 1, '#6fcf7a');
      rect(g, 1, -2, 2, 1, '#6fcf7a');
      // 동그랗게 핀 꽃송이 (5×5 둥근 꽃잎 — 십자 모양으로 보이지 않게)
      rect(g, -1, -11, 3, 1, pal[1]);
      rect(g, -2, -10, 5, 1, pal[0]);
      rect(g, -2, -9, 5, 1, pal[0]);
      rect(g, -2, -8, 5, 1, pal[0]);
      rect(g, -1, -7, 3, 1, pal[1]);
      rect(g, 0, -9, 1, 1, pal[2]);
      rect(g, -2, -10, 1, 1, pal[3]);
      rect(g, 2, -8, 1, 1, pal[3]);
      // 꽃가루 같은 밝은 점
      rect(g, 0, -13, 1, 1, 'rgba(255,255,255,.9)');
      rect(g, 4, -11, 1, 1, 'rgba(255,246,200,.75)');
      rect(g, -4, -12, 1, 1, 'rgba(255,214,232,.7)');
    }, 4);
  }

  // 연못에 둥둥 뜬 수련잎 · 맑은 연꽃 (물 위에 납작 놓이는 평면 소품)
  function sunLily() {
    return sprite('sun_lily', 22, 18, function (g) {
      // 수련잎 — 싱그러운 초록 타원에 살짝 찢긴 틈
      ellipse(g, -3, -3, 7.6, 3.6, '#3d9e58');
      ellipse(g, -3, -4, 7, 3.1, '#4fb865');
      ellipse(g, -4, -5, 4.4, 1.6, '#8ede8a');
      poly(g, [[-3, -3], [1, -5], [0, -1]], '#3f9ec4');
      // 연꽃 — 연분홍·하얀 꽃잎이 햇살을 머금음
      rect(g, 5, -8, 3, 1, '#ffd7ea');
      rect(g, 4, -7, 1, 3, '#ffe9f3');
      rect(g, 8, -7, 1, 3, '#ffc3dd');
      rect(g, 6, -10, 1, 6, '#ffffff');
      rect(g, 6, -9, 1, 2, '#ffd45e');
      rect(g, 6, -6, 1, 2, '#ffd0e4');
      // 물 위 반짝임
      rect(g, -8, -6, 1, 1, 'rgba(255,255,255,.9)');
      rect(g, 9, -4, 1, 1, 'rgba(230,252,255,.8)');
    }, 4);
  }

  // 낮 정원의 석등 — 따뜻한 햇살이 담긴 우윳빛 유리창의 아이보리 돌 등롱
  function sunLantern() {
    return sprite('sun_lantern', 24, 40, function (g) {
      ellipse(g, 0, -0.5, 8, 2.2, 'rgba(60,104,60,.26)');
      // 주초·기둥·받침 — 아이보리 석재
      rect(g, -6, -4, 12, 4, '#d6ceb9');
      rect(g, -6, -4, 12, 1, '#fbf7ec');
      rect(g, -2, -14, 4, 10, '#e7e1d0');
      rect(g, -2, -14, 1, 10, '#ffffff');
      rect(g, 1, -14, 1, 10, '#bdb49f');
      rect(g, -6, -17, 12, 3, '#f0ead9');
      rect(g, -6, -17, 12, 1, '#ffffff');
      // 불빛 방 (빛창) — 따뜻한 낮 햇살 색 유리
      rect(g, -5, -27, 10, 10, '#c9c0a8');
      rect(g, -4, -26, 8, 7, '#fff2bf');
      rect(g, -3, -25, 6, 5, '#fff9de');
      rect(g, -1, -24, 2, 3, '#ffffff');
      rect(g, 0, -27, 1, 10, 'rgba(140,130,108,.7)');
      rect(g, -4, -22, 8, 1, 'rgba(140,130,108,.6)');
      // 지붕 — 밝은 석조 지붕과 꼭지
      poly(g, [[-8, -27], [0, -33], [8, -27]], '#d9d1bc');
      poly(g, [[-6, -28], [0, -32], [6, -28]], '#f6f1e2');
      rect(g, -8, -27, 16, 1, '#b8af99');
      rect(g, -1, -35, 2, 2, '#f0ead9');
      // 감긴 덩굴과 파스텔 꽃
      set(g, -3, -14, '#46a85c'); set(g, -3, -12, '#6fcf7a'); set(g, -2, -10, '#46a85c');
      set(g, -4, -11, '#ffc2dc'); set(g, -3, -16, '#fff0a0');
      // 햇빛 반짝
      rect(g, -7, -24, 1, 1, 'rgba(255,255,255,.85)');
      rect(g, 7, -21, 1, 1, 'rgba(255,246,190,.85)');
      rect(g, 3, -32, 1, 1, 'rgba(255,255,255,.8)');
    }, 4);
  }

  // 햇살 받는 꽃나무 — 싱그러운 초록 잎에 흰꽃·분홍꽃·연노랑 꽃이 반짝
  function sunTree() {
    return sprite('sun_tree', 48, 58, function (g) {
      ellipse(g, 0, -1.5, 14, 4.4, 'rgba(48,92,50,.25)');
      // 뿌리와 줄기
      poly(g, [[-10, 0], [-5, -4], [-3, -14], [3, -14], [5, -4], [10, 0], [4, 0], [1, -6], [-1, -6], [-4, 0]], '#7c5638');
      rect(g, -3, -14, 2, 12, '#9a6f47');
      rect(g, 2, -12, 1, 10, '#5f402a');
      rect(g, -7, -5, 4, 1, '#8a6240');
      // 가지
      rect(g, -10, -17, 7, 2, '#7c5638');
      rect(g, 3, -19, 9, 2, '#7c5638');
      rect(g, -1, -21, 2, 7, '#7c5638');
      // 잎 덩어리 — 햇살 받은 싱그러운 초록
      ellipse(g, 0, -29, 17, 13, '#3f9e58');
      ellipse(g, -10, -23, 10, 8, '#4bb064');
      ellipse(g, 10, -23, 10, 8, '#4bb064');
      ellipse(g, 0, -35, 12, 8, '#62c474');
      ellipse(g, -9, -28, 6, 4, '#7ad484');
      ellipse(g, 7, -32, 7, 4, '#86dc86');
      ellipse(g, -3, -39, 7, 3.4, '#a6e68e');
      // 꽃·꽃가루 — 흰꽃·분홍·연노랑
      for (let i = 0; i < 24; i++) {
        const fx = Math.round((hash2(i, 1, 1301) - 0.5) * 30);
        const fy = Math.round(-30 + (hash2(i, 2, 1302) - 0.5) * 20);
        const k = hash2(i, 3, 1303);
        set(g, fx, fy, k > 0.66 ? '#ffffff' : (k > 0.33 ? '#ffd1e3' : '#fff0a0'));
        if (k > 0.8) { set(g, fx + 1, fy, '#fff8dc'); set(g, fx, fy + 1, '#ffe9a8'); }
      }
      // 햇살 반짝·잎 끝
      set(g, -14, -36, '#ffffff'); set(g, 13, -40, '#fff6c4'); set(g, 4, -46, '#d6f8ff');
      rect(g, 8, -14, 1, 6, '#46a85c'); set(g, 9, -10, '#8ee08c');
      rect(g, -9, -12, 1, 5, '#46a85c'); set(g, -10, -9, '#8ee08c');
    }, 5);
  }

  // ☀️ 숨겨진 낙원의 수호신 — 설백 수리부엉이(화이트 이글 아울) 🦉 (2026-12-23 리뉴얼: 카리스마)
  //  · 날렵하게 뻗은 긴 귓깃, V자 눈썹선 아래 에메랄드빛 테를 두른 황금빛 눈,
  //    곧게 선 늠름한 자세와 은백색(#f8fcff)·연은빛(#dce8f5)·진회청(#6c80a0) 날개깃, 금빛 갈고리 부리
  function sunOwl(frame) {
    const blink = (Number(frame) || 0) === 1;
    return sprite('sun_owl:' + (blink ? 1 : 0), 44, 50, function (g) {
      const INK = '#2e3a52', SLATE = '#6c80a0', SLATE2 = '#8ea3c0', SILVER = '#dce8f5', SNOW = '#f8fcff', PALE = '#e6effa';
      const GOLD = '#f6b73c', GOLD_L = '#ffe391', GOLD_D = '#c98830';
      const EM = '#4fe0b0', EM_D = '#1f9f80';
      ellipse(g, 0, -0.5, 11, 2.6, 'rgba(40,66,80,.25)');
      // 똬리 꽁지 — 장식 깃
      poly(g, [[6, -10], [15, -5], [14, 0], [6, -1]], INK);
      poly(g, [[7, -8], [13.4, -4.4], [12.6, -1.4], [7, -2.4]], SLATE);
      rect(g, 9, -7, 2, 4, SNOW);
      line(g, 10, -5, 13, -3, SLATE2);
      // 발톱 — 매서운 금빛 발톱
      [-5.5, 3.5].forEach(function (fx) {
        rect(g, Math.round(fx) - 1, -4, 5, 3, INK);
        rect(g, Math.round(fx), -3, 3, 2, GOLD);
        rect(g, Math.round(fx), -1, 1, 2, GOLD_D);
        rect(g, Math.round(fx) + 2, -1, 1, 2, GOLD_D);
      });
      // 몸통 — 곧게 세운 늠름한 자세
      poly(g, [[-9, -28], [-11.5, -18], [-10.5, -8], [-6, -3], [0, -2], [6, -3], [10.5, -8], [11.5, -18], [9, -28]], INK);
      poly(g, [[-8, -27.6], [-10.2, -18], [-9.2, -8.4], [-5.4, -4.1], [0, -3.1], [5.4, -4.1], [9.2, -8.4], [10.2, -18], [8, -27.6]], SILVER);
      // 밝은 가슴 중심
      ellipse(g, -1, -17, 6.2, 9.6, SNOW);
      ellipse(g, -1, -14, 4.6, 6.4, '#ffffff');
      // 가슴 깃털 V자 줄무늬 (수리부엉이 특유의 가슴 결)
      for (let i = 0; i < 4; i++) {
        const yy = -21 + i * 4;
        line(g, -4.5, yy, -1, yy + 2.2, '#aec4dd');
        line(g, 2.5, yy, -1, yy + 2.2, '#aec4dd');
        rect(g, -1, yy + 2, 2, 1, SILVER);
      }
      for (let i = 0; i < 4; i++) { set(g, -8, -22 + Math.round(i * 3.4), '#c7d8ea'); set(g, 8, -21 + Math.round(i * 3.4), '#c7d8ea'); }
      // 양쪽 접은 날개 — 어깨 견깃 · 은빛 날개 · 진회청 쐐기 끝깃
      [-1, 1].forEach(function (d) {
        g.save();
        if (d === 1) g.scale(-1, 1);
        poly(g, [[-9.6, -26], [-14.6, -21], [-15.4, -12], [-13, -5.4], [-8.4, -4.2], [-7.4, -12], [-8.4, -20]], INK);
        poly(g, [[-9.6, -24.8], [-13.4, -20.6], [-14, -12.2], [-12.4, -6.8], [-9.4, -5.6], [-8.8, -12], [-9.4, -19]], SNOW);
        ellipse(g, -10.4, -21.4, 2.6, 3.6, '#ffffff');
        poly(g, [[-13.4, -17], [-13.8, -9], [-11, -6], [-9.2, -13]], SLATE2);
        line(g, -12.4, -15, -9.6, -12.2, '#5f7594');
        line(g, -13, -11.4, -9.6, -8.8, '#5f7594');
        // 날개 끝 3장 쐐기 깃 (진회청)
        poly(g, [[-13.8, -10], [-14, -5.4], [-12.2, -3.4], [-10.4, -5.8]], SLATE);
        poly(g, [[-11.8, -8], [-11.8, -3.6], [-10, -2.4], [-8.8, -5]], SLATE);
        line(g, -13.2, -6.4, -11.6, -4.2, '#40546f');
        line(g, -11.2, -5.4, -9.6, -3.4, '#40546f');
        g.restore();
      });
      // 긴 귓깃(뿔깃) — 양옆 위로 날렵하게 뻗은 뿔
      [-1, 1].forEach(function (d) {
        poly(g, [[d * 5.4, -33.6], [d * 9.2, -40], [d * 12.2, -42.4], [d * 11.2, -35.2], [d * 9.4, -31.8]], INK);
        poly(g, [[d * 6.6, -34.2], [d * 9.4, -39], [d * 11.2, -40.6], [d * 10.4, -35.4], [d * 9.2, -32.8]], SNOW);
        poly(g, [[d * 9.8, -37.6], [d * 11, -40.2], [d * 11.2, -36.4], [d * 10.2, -34.8]], SLATE);
        line(g, d * 8.4, -37.4, d * 9.4, -34.2, SILVER);
      });
      // 머리 — 각진 수리부엉이 얼굴
      poly(g, [[-8.6, -36], [-11.6, -31], [-11.8, -26], [-9.2, -22.8], [-5.2, -21.2], [0, -21], [5.2, -21.2], [9.2, -22.8], [11.8, -26], [11.6, -31], [8.6, -36], [4.4, -38.4], [-4.4, -38.4]], INK);
      poly(g, [[-8.2, -35.2], [-10.8, -30.8], [-11, -26.2], [-8.6, -23.4], [-5, -22], [0, -21.8], [5, -22], [8.6, -23.4], [11, -26.2], [10.8, -30.8], [8.2, -35.2], [4.2, -37.2], [-4.2, -37.2]], SNOW);
      ellipse(g, -5, -28.2, 4.4, 4.8, PALE);
      ellipse(g, 5, -28.2, 4.4, 4.8, PALE);
      // 이마 깃 (V자 밝은 은빛) + 이마의 에메랄드 수호석
      poly(g, [[-3.6, -36.4], [0, -38.6], [3.6, -36.4], [0, -33.2]], '#ffffff');
      poly(g, [[0, -36], [1.3, -34.2], [0, -32.4], [-1.3, -34.2]], EM_D);
      rect(g, 0, -35, 1, 2, '#d6fff1');
      // 강렬한 황금×에메랄드빛 눈매
      [-5.2, 5.2].forEach(function (ex) {
        ellipse(g, ex, -28.2, 3.7, 3.9, INK);
        if (blink) {
          rect(g, Math.round(ex) - 2, -28, 5, 1, EM);
          rect(g, Math.round(ex) - 1, -27, 3, 1, '#123a33');
        } else {
          ellipse(g, ex, -28.2, 3.0, 3.2, EM);
          ellipse(g, ex, -28.0, 2.2, 2.4, GOLD);
          ellipse(g, ex, -27.6, 1.4, 1.6, GOLD_L);
          rect(g, Math.round(ex), -29.6, 1, 3, '#14202e');
          rect(g, Math.round(ex) - 1, -30, 1, 1, '#ffffff');
          rect(g, Math.round(ex) + 1, -27, 1, 1, '#d8fff5');
        }
      });
      // 날카로운 V자 눈썹선
      line(g, -9.4, -32.8, -2.4, -29.4, INK);
      line(g, 9.4, -32.8, 2.4, -29.4, INK);
      line(g, -8.4, -34.2, -2.8, -31.2, SLATE2);
      line(g, 8.4, -34.2, 2.8, -31.2, SLATE2);
      // 날렵한 금빛 갈고리 부리
      poly(g, [[-2.2, -28.4], [2.2, -28.4], [1.4, -25.2], [0, -23.2], [-1.4, -25.2]], INK);
      poly(g, [[-1.4, -27.8], [1.4, -27.8], [0.9, -25.4], [0, -24.2], [-0.9, -25.4]], GOLD);
      rect(g, -1, -27.4, 2, 1, GOLD_L);
      rect(g, 0, -25.2, 1, 1, GOLD_D);
      line(g, -2.4, -22.8, 0, -21.6, '#aec4dd');
      line(g, 2.4, -22.8, 0, -21.6, '#aec4dd');
      // 주위 반짝이 (프레임별로 반짝)
      rect(g, blink ? -14 : -13, -34, 1, 2, '#ffffff');
      rect(g, -14, blink ? -36 : -33, 1, 1, '#fff3b0');
      rect(g, blink ? 14 : 15, -31, 1, 1, '#ffffff');
      rect(g, 12, -40, 1, 1, '#fff6c4');
      rect(g, blink ? -17 : -16, -20, 1, 1, '#ffffff');
      rect(g, 16, -22, 1, 1, '#fff3b0');
      rect(g, blink ? 6 : 5, -45, 1, 1, '#ffffff');
    }, 4);
  }

  // ☀️ 숨겨진 낙원의 우아한 나무 솟대(횃대 기둥) — 빛 올빼미가 꼭대기에 앉는 자리 (2026-12-23)
  //  · 높이 56px 횃대 꼭대기(발이 닿는 곳)가 기준 — game.js의 SUN_PERCH_H와 맞물립니다
  function sunSotdae() {
    return sprite('sun_sotdae', 34, 78, function (g) {
      ellipse(g, 0, -1, 11, 2.8, 'rgba(40,72,54,.26)');
      // 돌 받침 — 이끼 낀 밝은 돌
      rect(g, -8, -6, 16, 6, '#b9b39c');
      rect(g, -8, -6, 16, 2, '#d9d3bc');
      rect(g, -10, -2, 20, 2, '#9d9782');
      rect(g, -6, -7, 5, 2, '#6fc47a'); rect(g, 2, -7, 4, 2, '#58b17a');
      // 기둥 — 곱은 나무결이 살아있는 우아한 목간
      rect(g, -3, -55, 6, 49, '#a9743f');
      rect(g, -3, -55, 2, 49, '#cc975c');
      rect(g, 1, -55, 1, 49, '#8a5a30');
      rect(g, 2, -55, 1, 49, '#7a4e29');
      for (let i = 0; i < 6; i++) rect(g, -1 + (i % 2), -50 + i * 8, 2, 1, 'rgba(70,42,20,.28)');
      // 기둥에 감긴 노끈 끈목
      [-47, -21, -13].forEach(function (yy, i) {
        rect(g, -4, yy, 8, 2, i === 0 ? '#f0cf7a' : '#d9b77a');
        rect(g, -4, yy, 8, 1, '#f6e2a6');
        rect(g, 2, yy, 2, 2, '#9a7a45');
      });
      // 기둥을 타고 오른 덩굴 · 이끼 잎
      for (let i = 0; i < 7; i++) {
        const yy = -17 - i * 5.4;
        const sx = i % 2 ? 3.4 : -3.4;
        set(g, Math.round(sx), Math.round(yy), i % 3 ? '#4fa85e' : '#7ad484');
        if (i % 3 === 1) { set(g, Math.round(sx * 1.6), Math.round(yy - 1), '#8ede8a'); set(g, Math.round(sx * 1.7), Math.round(yy), '#3f8f52'); }
        if (i === 5) { set(g, Math.round(sx * 1.9), Math.round(yy - 2), '#ffd3e3'); set(g, Math.round(sx * 1.9), Math.round(yy - 3), '#fff0a0'); }
      }
      // 꼭대기 가로목(새우리) — 양 끝이 살짝 치솟은 우아한 곡선
      poly(g, [[-13, -57], [-13, -60], [-10, -58], [10, -58], [13, -60], [13, -57], [9, -55], [-9, -55]], '#7a4e29');
      rect(g, -12, -59, 24, 3, '#c99458');
      rect(g, -12, -59, 24, 1, '#e7bd8a');
      poly(g, [[-13, -59], [-14, -62], [-11, -60]], '#d9b06a');
      poly(g, [[13, -59], [14, -62], [11, -60]], '#d9b06a');
      rect(g, -9, -57, 18, 1, '#8a5a30');
      // 매달린 금빛 장식 끈과 작은 방울
      rect(g, -12, -56, 2, 8, '#f0c95a'); rect(g, -12, -48, 2, 2, '#ffe391');
      rect(g, 10, -56, 2, 6, '#f0c95a');
      ellipse(g, 11, -47.5, 2.2, 2.4, '#f2c14e');
      rect(g, 10, -48, 1, 1, '#fff3b8');
      rect(g, 11, -45, 1, 1, '#b9862e');
      // 횃대 꼭대기 앉을 자리 — 등근 나무 판 + 병짚 한 줌
      ellipse(g, 0, -56.5, 7.4, 2.4, '#6f4626');
      ellipse(g, 0, -57, 6.6, 2.0, '#e7c684');
      ellipse(g, 0, -57.4, 4.6, 1.2, '#fff3d0');
      rect(g, -8, -58, 16, 1, '#c99458');
      // 성수한 반짝임 (상시 은은한 점)
      rect(g, 0, -62, 1, 1, '#fff6d0'); rect(g, -6, -64, 1, 1, '#ffffff'); rect(g, 7, -66, 1, 1, '#e8f4ff');
    }, 4);
  }

  // 햇빛 머금은 이끼 바위
  function sunRock() {
    return sprite('sun_rock', 28, 22, function (g) {
      ellipse(g, 0, -0.5, 10, 2.6, 'rgba(60,104,60,.26)');
      poly(g, [[-10, 0], [-9, -6], [-5, -10], [1, -12], [7, -9], [10, -4], [9, 0]], '#9d9a86');
      poly(g, [[-8, -6], [-4, -10], [1, -11], [6, -8], [2, -5], [-4, -4]], '#d2cfbc');
      ellipse(g, -4, -7, 4.4, 2, 'rgba(255,252,232,.65)');
      // 이끼와 꽃점
      ellipse(g, 4, -8, 4.4, 1.8, '#5cb24a');
      rect(g, -6, -4, 2, 1, '#4b9e46');
      set(g, 5, -9, '#a6e27e'); set(g, -2, -5, '#8ede8a');
      set(g, 2, -3, 'rgba(255,246,190,.8)');
    }, 4);
  }

  // 정원 출구 문 — 꽃덩굴이 감긴 밝은 석조 아치 (기둥 두 개, 가운데는 열려 있음)
  function sunGate() {
    return sprite('sun_gate', 76, 64, function (g) {
      // 양 기둥
      [-26, 26].forEach(function (px, idx) {
        ellipse(g, px, -0.5, 11, 3, 'rgba(60,104,60,.26)');
        rect(g, px - 8, -4, 16, 4, '#cfc7b2');
        rect(g, px - 7, -8, 14, 4, '#e0d9c6');
        rect(g, px - 5, -30, 10, 22, '#f0ead9');
        rect(g, px - 5, -30, 2, 22, '#ffffff');
        rect(g, px + 3, -30, 2, 22, '#bdb49f');
        // 돌 블록 이음매
        rect(g, px - 5, -24, 10, 1, 'rgba(156,146,120,.5)');
        rect(g, px - 5, -17, 10, 1, 'rgba(156,146,120,.5)');
        rect(g, px - 1, -30, 1, 6, 'rgba(156,146,120,.42)');
        rect(g, px + 2, -23, 1, 6, 'rgba(156,146,120,.42)');
        // 기둥에 감긴 초록 덩굴과 파스텔 꽃
        const fcols = ['#ffc2dc', '#fff0a0', '#ffffff', '#b6dcff', '#d5bcff'];
        for (let k = 0; k < 16; k++) {
          const dx = Math.round(Math.sin(k * 0.8 + idx * 2) * 4);
          set(g, px + dx, -29 + k, k % 3 ? '#3f9e58' : '#5cc274');
          if (k % 5 === 2) { set(g, px + dx - 1, -29 + k, '#8ee08c'); set(g, px + dx + 1, -28 + k, '#8ee08c'); }
          if (k === 6 || k === 13) set(g, px + dx, -30 + k, fcols[(idx + k) % fcols.length]);
        }
      });
      // 아치 (반원 띠) — 밝은 석조 조각
      for (let i = 0; i <= 28; i++) {
        const a = Math.PI * i / 28;
        const ax = Math.round(-Math.cos(a) * 26), ay = Math.round(-30 - Math.sin(a) * 24);
        rect(g, ax - 4, ay - 4, 8, 8, i % 4 === 0 ? '#f6f1e2' : '#e6e0cf');
        rect(g, ax - 4, ay - 4, 8, 2, '#ffffff');
        rect(g, ax - 4, ay + 2, 8, 2, '#b8af99');
      }
      // 아치 위 초록 덩굴과 파스텔 꽃
      const fcols2 = ['#ffc2dc', '#fff0a0', '#ffffff', '#b6dcff', '#d5bcff'];
      for (let i = 0; i <= 20; i++) {
        const a = Math.PI * i / 20;
        const ax = Math.round(-Math.cos(a) * 26), ay = Math.round(-34 - Math.sin(a) * 24);
        set(g, ax, ay, i % 3 ? '#3f9e58' : '#5cc274');
        if (i % 4 === 1) set(g, ax - 1, ay - 1, '#8ee08c');
        if (i % 5 === 2) { set(g, ax, ay - 1, fcols2[i % fcols2.length]); set(g, ax + 1, ay - 2, '#ffe07a'); }
      }
      // 꼭대기 꽃 장식 — 작은 꽃 한 송이
      ellipse(g, 0, -58, 3.2, 3.2, '#fff0a0');
      ellipse(g, 0, -58, 1.6, 1.6, '#ffc94e');
      set(g, -4, -60, '#ffffff'); set(g, 4, -59, '#ffd1e3'); set(g, -2, -61, '#d6f8ff');
    }, 4);
  }

  // 🧚 바람의 요정 「실피(Silphi)」 — 마스터·시온·마을 주민과 같은 아담한 2등신 비율
  //    머리 8px 폭·몸 10px 안팎, 얼굴·눈 위치·외곽선 두께를 똑같이 맞췄습니다.
  //    햇살 같은 허니블론드 포니테일·꽃과 잎 머리장식·뾰족한 요정 귀,
  //    반투명한 연두~하늘빛 요정 날개는 위쪽 한 쌍(좌·우 1개씩)만(frame 0: 활짝 / 1: 살짝 내려앉아 팔랑), 아이보리 원피스와 연두빛 튜닉.
  function silphiSprite(frame) {
    const f = frame ? 1 : 0;
    const dy = f ? 3 : 0;      // frame 1: 날개 끝이 살짝 내려앉음
    const dx = f ? 1 : 0;      // frame 1: 날개 폭이 조금 좁아짐
    return sprite('silphi:' + f, 34, 34, function (g) {
      const skin = '#fbe7da', skinShade = '#eccdbd', skinLight = '#fff3e8';
      // ── ① 요정 날개 — 위쪽 한 쌍(좌 1개 + 우 1개)만 펼친 반투명 연두~하늘빛 날개, 살짝씩 팔랑거립니다
      poly(g, [[-3, -19], [-9 - dx, -27 + dy], [-14 - dx, -26 + dy], [-16 - dx, -21 + dy], [-13 - dx, -16 + dy], [-5, -15]], 'rgba(150,232,178,.62)');
      poly(g, [[-4, -19], [-9 - dx, -24 + dy], [-12 - dx, -22 + dy], [-12 - dx, -18 + dy], [-8, -16], [-5, -17]], 'rgba(130,208,255,.58)');
      poly(g, [[3, -19], [9 + dx, -27 + dy], [14 + dx, -26 + dy], [16 + dx, -21 + dy], [13 + dx, -16 + dy], [5, -15]], 'rgba(150,232,178,.62)');
      poly(g, [[4, -19], [9 + dx, -24 + dy], [12 + dx, -22 + dy], [12 + dx, -18 + dy], [8, -16], [5, -17]], 'rgba(130,208,255,.58)');
      // 날개 테두리·날개맥·반짝임
      line(g, -13 - dx, -25 + dy, -6, -18, 'rgba(248,255,236,.78)');
      line(g, -11 - dx, -22 + dy, -5, -18, 'rgba(248,255,236,.5)');
      line(g, 13 + dx, -25 + dy, 6, -18, 'rgba(248,255,236,.78)');
      line(g, 11 + dx, -22 + dy, 5, -18, 'rgba(248,255,236,.5)');
      set(g, -14 - dx, -24 + dy, '#ffffff'); set(g, -12 - dx, -21 + dy, '#e6fff0');
      set(g, 14 + dx, -24 + dy, '#ffffff'); set(g, 12 + dx, -21 + dy, '#e6fff0');

      // ── ② 발밑 그림자와 작은 초록 슬리퍼 발끝
      ellipse(g, 0, 0.6, 6.2, 1.9, 'rgba(40,84,48,.28)');
      rect(g, -3, -2, 2, 2, '#7fca7a'); rect(g, 1, -2, 2, 2, '#7fca7a');
      set(g, -3, -2, '#a6e39a'); set(g, 1, -2, '#a6e39a');

      // ── ③ 아이보리 원피스 자락과 연두빛 단 (바닥 -2..-6)
      rect(g, -4, -6, 8, 4, '#fbf8ec');
      rect(g, -5, -4, 10, 2, '#f5f0df');           // 살랑이는 자락
      rect(g, -5, -2, 10, 1, '#8fd28c');           // 연두빛 고름 단
      rect(g, -4, -6, 1, 4, '#ffffff');
      rect(g, 3, -6, 1, 4, '#e0d9c4');
      rect(g, 0, -6, 1, 3, 'rgba(190,182,160,.5)');  // 주름 그늘

      // ── ④ 연두빛 튜닉 상의와 허리끈 (나뭇잎 빛깔)
      rect(g, -3, -15, 6, 9, '#a8d99a');
      rect(g, -3, -15, 1, 9, '#c9efc0');
      rect(g, 2, -15, 1, 9, '#83b77c');
      rect(g, -3, -15, 6, 1, '#fff8e8');           // 아이보리 깃
      set(g, 0, -14, '#6fc06a'); set(g, 0, -13, '#fff8e8');   // 잎 단추
      rect(g, -4, -8, 8, 1, '#5fa868');            // 허리끈
      rect(g, -4, -7, 8, 1, '#7cc47f');
      rect(g, 2, -6, 1, 3, '#8fd28c');             // 늘어진 리본 끈
      set(g, 2, -3, '#b6e6ae');

      // ── ⑤ 아이보리 소매와 양옆으로 살짝 뻗은 두 손
      rect(g, -5, -15, 2, 4, '#fbf8ec');
      rect(g, 3, -15, 2, 4, '#fbf8ec');
      rect(g, -5, -12, 2, 1, '#a8d99a'); rect(g, 3, -12, 2, 1, '#a8d99a');
      rect(g, 4, -15, 1, 3, '#e0d9c4');
      rect(g, -5, -11, 2, 2, '#fbe7da');           // 왼손
      rect(g, 3, -11, 2, 2, '#fbe7da');            // 오른손
      set(g, -5, -11, skinLight); set(g, 3, -11, skinLight);

      // ── ⑥ 얼굴 — 마스터·시온과 같은 8px 폭 아담한 얼굴
      rect(g, -3, -23, 6, 1, skin);
      rect(g, -4, -22, 8, 5, skin);
      rect(g, -3, -17, 6, 1, skin);
      rect(g, 3, -21, 1, 3, skinShade);
      rect(g, -4, -21, 1, 2, skinShade);
      set(g, -4, -23, skinLight); set(g, -3, -23, skinLight);
      set(g, -3, -19, 'rgba(248,170,175,.6)'); set(g, 2, -19, 'rgba(248,170,175,.6)');   // 발그레
      // 맑고 호기심 어린 초록빛 눈 — 2×2 에메랄드 눈동자에 반짝임
      rect(g, -3, -21, 2, 2, '#1f8f7c'); set(g, -3, -21, '#d2fff4'); set(g, -2, -20, '#3fb9a0');
      rect(g, 1, -21, 2, 2, '#1f8f7c'); set(g, 2, -21, '#d2fff4'); set(g, 1, -20, '#3fb9a0');
      rect(g, -3, -22, 2, 1, '#c99f58'); rect(g, 1, -22, 2, 1, '#c99f58');   // 연금발 눈썹
      set(g, 0, -19, '#e0b9a6');                                             // 잔잔한 코
      rect(g, -1, -18, 2, 1, '#cf8c8c');                                      // 밝은 미소

      // ── ⑦ 허니블론드 머리 — 앞머리·옆머리·오른쪽으로 흐르는 물결 포니테일
      const hair = '#f7d97a', hairLt = '#ffeead', hairSh = '#d9b257', hairDk = '#c39a45';
      rect(g, -3, -26, 6, 1, hair);
      rect(g, -4, -25, 8, 1, hair);
      rect(g, -2, -26, 3, 1, hairLt);
      rect(g, -4, -24, 8, 1, hair);                 // 앞머리
      rect(g, -3, -24, 2, 1, hairLt);
      set(g, -3, -23, hair); set(g, -3, -22, hair);
      set(g, 0, -23, hair); set(g, 1, -23, hairLt);
      set(g, 2, -23, hairSh); set(g, 2, -22, hairSh);
      rect(g, -5, -24, 1, 5, hair); rect(g, -5, -24, 1, 2, hairLt);   // 왼쪽 옆머리
      // 물결지는 포니테일 — 오른쪽 위에서 시작해 어깨 뒤로 도는 곡선
      rect(g, 4, -26, 2, 2, hairSh);
      ellipse(g, 5.4, -23, 1.7, 2.4, hair);
      ellipse(g, 6.4, -19, 1.8, 3.0, hairLt);
      ellipse(g, 7.2, -14.5, 1.9, 3.2, hair);
      ellipse(g, 6.8, -10, 1.7, 2.8, hairSh);
      set(g, 5, -25, hairLt); set(g, 6, -21, '#fff6c8'); set(g, 7, -16, hairLt); set(g, 6, -11, hairLt);
      set(g, 8, -13, hairSh); set(g, 8, -9, hairDk);
      // 포니테일 묶은 민트빛 리본
      rect(g, 4, -25, 3, 1, '#66c9a8'); set(g, 3, -26, '#8fe0c0'); set(g, 7, -24, '#4fb593');
      // 꽃·잎사귀 머리장식 — 왼쪽 관자놀이 (분홍 들꽃 + 하얀 꽃 + 나뭇잎)
      set(g, -5, -26, '#ffd1e3'); set(g, -6, -25, '#ffb6d2'); set(g, -4, -27, '#fff0a0');
      set(g, -5, -25, '#ffffff'); set(g, -6, -27, '#6fc06a'); set(g, -7, -24, '#9fe08c');
      set(g, -3, -27, '#6fc06a'); set(g, -4, -26, '#ffffff');

      // ── ⑧ 뾰족한 요정 귀와 작은 연두 귀걸이
      poly(g, [[-4, -22], [-8, -24], [-5, -20]], '#f5dccb'); set(g, -6, -22, '#e6c3ae');
      poly(g, [[4, -22], [8, -24], [5, -20]], '#f5dccb'); set(g, 6, -22, '#e6c3ae');
      rect(g, 6, -19, 1, 2, '#7fd6b0'); set(g, 6, -17, '#bff0dd');   // 연두 귀걸이
      set(g, -6, -19, 'rgba(214,255,240,.95)');

      // ── ⑨ 주변 햇살 가루
      set(g, -1, -28, 'rgba(255,252,220,.9)'); set(g, 2, -27, 'rgba(214,255,236,.8)');
      set(g, -11, -28, 'rgba(255,246,190,.8)'); set(g, 11, -28, 'rgba(214,246,255,.8)');
    }, 4);
  }


  /* ------------------------------------------------------------------ 🦋 곤충 15종 도트 스프라이트 (2026-12-27) */
  // 시안(downloads/bugs-15-ingame-preview.png)의 도트 느낌 — #2b2320 1px 외곽선, 20×26 캐릭터와 자연스러운 크기.
  // sprite()는 중심(anchorY = h/2)을 원점으로 그립니다. 날아다니는 곤충은 frame 0/1(날갯짓) 두 장.
  const BUG_INK = '#2b2320';
  const BUG_SPR_SIZE = {
    bug_cabbage_butterfly: [20, 16], bug_ladybug: [14, 12], bug_dragonfly: [24, 14], bug_grasshopper: [18, 12],
    bug_water_strider: [16, 10], bug_snail: [18, 14], bug_honeybee: [16, 13], bug_cicada: [14, 14],
    bug_cricket: [16, 11], bug_stag_beetle: [16, 14], bug_rhino_beetle: [16, 14], bug_firefly: [12, 10],
    bug_flower_mantis: [16, 14], bug_golden_beetle: [18, 14], bug_rainbow_morpho: [24, 18],
    // 🪨 비밀 동굴 전용 2종 (2026-12-28 ?v=20261228d) — 승인 시안(downloads/cave_bugs_3_preview.png)의 픽셀 격자 그대로
    bug_cave_pillbug: [18, 9], bug_cave_moth: [16, 9]
  };
  function drawBugSprite(g, id, f) {
    const ink = BUG_INK;
    if (id === 'bug_cabbage_butterfly') {
      // 배추흰나비 — 위로 든 날개(f=0) / 활짝 편 날개(f=1)
      [-1, 1].forEach(function (s) {
        if (!f) {
          poly(g, [[s * 1, -1], [s * 8, -7], [s * 9, -3], [s * 3, 1]], ink);
          poly(g, [[s * 2, -1], [s * 7, -5.4], [s * 7.4, -3.2], [s * 3, 0]], '#fffdf4');
          rect(g, s * 5 - 1, -5, 2, 2, '#3a3330');
        } else {
          poly(g, [[s * 1, -1], [s * 10, -3], [s * 9, 3], [s * 3, 3]], ink);
          poly(g, [[s * 2, -0.5], [s * 8.4, -2], [s * 7.8, 2.2], [s * 3, 2.2]], '#fffdf4');
          rect(g, s * 6 - 1, -1, 2, 2, '#3a3330');
          rect(g, s * 4 - 1, 1, 1, 1, '#cfc7b8');
        }
      });
      rect(g, -1, -3, 2, 7, ink); rect(g, -1, -1, 2, 4, '#4a3f36');
      rect(g, -1, -5, 2, 2, ink);
      line(g, -1, -4, -3, -7, ink); line(g, 1, -4, 3, -7, ink);
    } else if (id === 'bug_ladybug') {
      [-1, 1].forEach(function (s) { line(g, s * 3, -3, s * 5, -5, ink); });
      ellipse(g, 0, 0.5, 5.4, 4.4, ink);
      ellipse(g, 0, 0.5, 4.6, 3.6, '#d9433a');
      ellipse(g, -1.2, -0.8, 2.2, 1.4, '#f06a5c');
      rect(g, -0.5, -3, 1, 7, ink);
      [[-2.6, 0.2], [2.6, 0.2], [-2.2, 2.2], [2.2, 2.2], [0, 2.8]].forEach(function (p) { rect(g, p[0] - 1, p[1] - 1, 2, 2, ink); });
      ellipse(g, 0, -3.4, 2.8, 1.8, ink); rect(g, -2, -3.4, 4, 1, '#3a3330');
    } else if (id === 'bug_dragonfly') {
      // 고추잠자리 — 빨간 몸통·꼬리, 반짝이는 날개
      if (!f) { ellipse(g, -2, -4.4, 5, 1.6, 'rgba(228,244,252,.9)'); ellipse(g, 3, -4.1, 4.4, 1.4, 'rgba(228,244,252,.82)'); }
      else { ellipse(g, -3, -2.6, 5.4, 1.5, 'rgba(228,244,252,.9)'); ellipse(g, 3.5, -2.2, 4.6, 1.3, 'rgba(228,244,252,.82)'); }
      rect(g, 2, -1, 9, 2, ink); rect(g, 2, -0.5, 8, 1, '#d2553c');
      ellipse(g, 0, -0.5, 2.8, 2.2, ink); ellipse(g, 0, -0.5, 2.2, 1.6, '#a83e2c');
      ellipse(g, -4, -1, 2.2, 1.9, ink); ellipse(g, -4, -1, 1.6, 1.3, '#6b2f22');
      rect(g, -5, -1.6, 1, 1, '#fff6e0');
      rect(g, 9.5, -0.5, 1.5, 1, '#8a3226');
    } else if (id === 'bug_grasshopper') {
      // 방아깨비 — 초록 몸, 긴 더듬이, 굽은 뒷다리
      line(g, -7, -2, -8.6, -4.6, ink); line(g, -6.4, -1, -8.2, -3.2, ink);
      rect(g, 2, -2.6, 4, 2, ink); poly(g, [[4, -2.6], [8, -5], [8, -1], [4, 0]], '#4f8a3a');
      ellipse(g, 0, 0, 6, 2.8, ink); ellipse(g, 0, 0, 5.3, 2.1, '#72b54e');
      ellipse(g, -1, -0.8, 3.6, 1, '#9ad46c');
      ellipse(g, -4.6, -0.6, 2.4, 2, ink); ellipse(g, -4.6, -0.6, 1.8, 1.4, '#63a545');
      rect(g, -5.6, -1.4, 1, 1, '#fff6e0');
      poly(g, [[2, 1], [6, 3], [5, -3], [3.5, -2.4], [4, 1], [1, 2]], ink);
      line(g, 1, 2, 5, 2.4, '#3f7330');
    } else if (id === 'bug_water_strider') {
      // 소금쟁이 — 물 위를 걷는 긴 다리
      line(g, -2, 0, -7, -2, ink); line(g, 2, 0, 7, -2, ink);
      line(g, -1, 1, -5, 3.4, ink); line(g, 1, 1, 5, 3.4, ink);
      line(g, -2, 1, -4, 3.6, ink); line(g, 2, 1, 4, 3.6, ink);
      rect(g, -3, -1, 6, 2.4, ink); rect(g, -2, -0.6, 4, 1.4, '#7a563c');
      rect(g, -4.6, -1, 2, 2.4, ink); rect(g, -4.2, -0.5, 1.2, 1.4, '#5b3e2b');
      rect(g, 3, -0.4, 2, 1, '#5b3e2b');
      rect(g, -6, 3.4, 12, 1, 'rgba(255,255,255,.4)');
    } else if (id === 'bug_snail') {
      // 달팽이 — 동그란 껍데기 나선과 촉수
      ellipse(g, 1.5, -1, 4.8, 4.4, ink); ellipse(g, 1.5, -1, 4, 3.6, '#c9955a');
      ellipse(g, 0.6, -2, 2.4, 2, '#e6b678');
      line(g, 1.5, -1, 3.6, -3, '#7a5230'); line(g, 3.6, -3, 0, -3.6, '#7a5230'); line(g, 0, -3.6, 1.5, -1.6, '#7a5230');
      rect(g, -7, 1.6, 12, 3, ink); rect(g, -6.4, 2, 10.8, 2, '#ecd9b0');
      rect(g, -7, -2.4, 3.4, 4.6, ink); rect(g, -6.4, -1.8, 2.4, 3.8, '#ecd9b0');
      line(g, -6, -2, -8, -5, ink); line(g, -4.5, -2, -4, -5.4, ink);
      rect(g, -8.4, -5.8, 1.4, 1.4, ink); rect(g, -4.4, -5.8, 1.4, 1.4, ink);
    } else if (id === 'bug_honeybee') {
      // 꿀벌 — 노랑·검정 줄무늬와 날개
      ellipse(g, -1, -4.2, 3.4, 1.9, ink); ellipse(g, 2.4, -4, 2.8, 1.6, ink);
      ellipse(g, -1, -4.2, 2.7, 1.2, f ? 'rgba(240,250,255,.92)' : 'rgba(228,244,252,.9)');
      ellipse(g, 2.4, -4, 2.1, 1, f ? 'rgba(228,244,252,.9)' : 'rgba(240,250,255,.92)');
      ellipse(g, 0, 0.4, 5, 3.4, ink); ellipse(g, 0, 0.4, 4.2, 2.6, '#f2c94c');
      rect(g, -1.6, -2, 1.6, 5, ink); rect(g, 1.4, -2, 1.6, 5, ink);
      ellipse(g, -5.2, 0, 2.2, 2.2, ink); ellipse(g, -5, -0.2, 1.5, 1.5, '#3a3330');
      rect(g, -6, -0.6, 1, 1, '#fff6e0');
      poly(g, [[4.4, 0.4], [7, 0.8], [4.4, 1.8]], ink);
      line(g, -5.4, -1.8, -7.2, -3.4, ink);
    } else if (id === 'bug_cicada') {
      // 매미 — 나무줄기에 붙어 투명한 날개를 접고 있어요
      ellipse(g, 0, 0, 4.4, 5.6, ink);
      ellipse(g, -2.4, -0.4, 2.2, 4.2, 'rgba(206,228,212,.72)'); ellipse(g, 2.4, -0.4, 2.2, 4.2, 'rgba(206,228,212,.72)');
      ellipse(g, 0, 1, 3.2, 4.4, '#5f7263'); ellipse(g, -0.8, 0, 2, 3.4, '#7d9280');
      ellipse(g, 0, -4.2, 3, 2.2, ink); ellipse(g, 0, -4.2, 2.2, 1.5, '#4f6154');
      rect(g, -2.6, -4.8, 1.4, 1.4, '#e05a56'); rect(g, 1.2, -4.8, 1.4, 1.4, ink);
      rect(g, -0.5, -3, 1, 6, ink);
      poly(g, [[-3, 5], [0, 4.4], [3, 5], [0, 6.4]], ink);
    } else if (id === 'bug_cricket') {
      // 귀뚜라미 — 갈색 몸, 긴 더듬이와 굵은 뒷다리
      line(g, -6, -1, -7.8, -4, ink); line(g, -5.6, -0.6, -6.8, -4.6, ink);
      ellipse(g, 0, 0.4, 5, 2.6, ink); ellipse(g, 0, 0.4, 4.2, 1.9, '#7a5236');
      ellipse(g, -0.6, -0.3, 2.6, 0.9, '#9a6f4c');
      ellipse(g, -4.4, 0, 2.2, 2, ink); ellipse(g, -4.4, 0, 1.6, 1.4, '#6b4630');
      rect(g, -5.2, -0.8, 1, 1, '#fff6e0');
      poly(g, [[2, -1], [6, -4], [7, -1], [5, 1], [3, 0.5]], ink);
      line(g, 3, 0, 6.2, -1.4, '#5a3b28');
      line(g, 4, 0.6, 7.2, 2.4, ink);
      line(g, -5, 2, -7.4, 4, ink);
    } else if (id === 'bug_stag_beetle') {
      // 사슴벌레 — 큰 턱
      poly(g, [[-3, -3], [-4.4, -6.4], [-2, -5.4], [0, -4.6]], ink);
      poly(g, [[3, -3], [4.4, -6.4], [2, -5.4], [0, -4.6]], ink);
      rect(g, -2.6, -4, 2, 2, '#6b4a32'); rect(g, 1, -4, 2, 2, '#6b4a32');
      ellipse(g, 0, 1, 4.6, 5.4, ink); ellipse(g, 0, 1, 3.8, 4.6, '#4f3727');
      rect(g, -0.5, -3, 1, 8, ink);
      ellipse(g, -1.6, -1, 1.8, 2.6, '#75543a'); ellipse(g, 2, 1.8, 1.4, 2.2, '#3a281c');
      ellipse(g, 0, -3.4, 3, 2.2, ink); ellipse(g, 0, -3.4, 2.2, 1.5, '#3a281c');
      rect(g, -2.6, -4, 1, 1, '#fff6e0'); rect(g, 1.6, -4, 1, 1, '#fff6e0');
      [-1, 1].forEach(function (s) {
        line(g, s * 4, 0, s * 7, -1, ink); line(g, s * 4, 2, s * 7, 3, ink); line(g, s * 3.4, 4, s * 6, 5.6, ink);
      });
    } else if (id === 'bug_rhino_beetle') {
      // 장수풍뎅이 — 머리 위로 뻗은 뿔
      poly(g, [[-1.4, -3], [1.4, -3], [2.2, -7], [1, -8.4], [-0.4, -5.4]], ink);
      poly(g, [[-0.4, -3.6], [0.8, -3.6], [1.2, -6.4], [0.2, -7], [-0.2, -5]], '#8a6a48');
      ellipse(g, 0, 1.6, 4.8, 5.2, ink); ellipse(g, 0, 1.6, 4, 4.4, '#3d2c22');
      ellipse(g, -1.6, -0.6, 1.8, 2.6, '#6b4c36'); rect(g, -0.5, -2, 1, 7, ink);
      ellipse(g, 0, -2.4, 3.2, 2.4, ink); ellipse(g, 0, -2.4, 2.4, 1.7, '#3a281c');
      rect(g, -2.6, -3, 1, 1, '#fff6e0'); rect(g, 1.6, -3, 1, 1, '#fff6e0');
      [-1, 1].forEach(function (s) {
        line(g, s * 4.2, 1, s * 7.4, 0, ink); line(g, s * 4.2, 3, s * 7.4, 4, ink); line(g, s * 3.4, 5.2, s * 6, 6.6, ink);
      });
    } else if (id === 'bug_firefly') {
      // 반딧불이 — 노란 꼬리 발광
      ellipse(g, -2.6, -1.6, 2.2, 1.4, ink); ellipse(g, -2.6, -1.6, 1.6, 0.9, f ? '#e6f4ff' : '#cfe6f2');
      ellipse(g, 2.8, 0.6, 3, 2.6, ink); ellipse(g, 2.8, 0.6, 2.3, 1.9, '#ffe25e');
      ellipse(g, 2.6, 0.4, 1.3, 1, '#fffbd0');
      ellipse(g, -1.4, 1, 2.6, 2, ink); ellipse(g, -1.4, 1, 1.9, 1.4, '#3d3a2e');
      line(g, -3, -0.4, -5, -2.4, ink); rect(g, -2.6, 0.2, 1, 1, '#fff6e0');
    } else if (id === 'bug_flower_mantis') {
      // 꽃사마귀 — 꽃처럼 분홍빛 몸, 갈고리 앞다리
      line(g, -2, -5, -4.6, -7, ink); line(g, 2, -5, 4.6, -7, ink);
      ellipse(g, 0, -3.6, 3.4, 2.6, ink); ellipse(g, 0, -3.6, 2.6, 1.9, '#f2a6c0');
      rect(g, -2.6, -4.4, 1.6, 1.6, ink); rect(g, 1, -4.4, 1.6, 1.6, ink);
      ellipse(g, 0, 1, 2.8, 5, ink); ellipse(g, 0, 1, 2.1, 4.3, '#fbd0de');
      rect(g, -0.5, -2, 1, 6, '#e58aa6');
      poly(g, [[-2, -1], [-6, -2.4], [-5, 0.6], [-2, 0.8]], ink); poly(g, [[2, -1], [6, -2.4], [5, 0.6], [2, 0.8]], ink);
      line(g, -4.4, -1.6, -5.4, 0.2, '#f2789c'); line(g, 4.4, -1.6, 5.4, 0.2, '#f2789c');
      poly(g, [[-2, 3], [-5, 5], [-2.4, 5.2]], '#f7c85a'); poly(g, [[2, 3], [5, 5], [2.4, 5.2]], '#f7c85a');
      line(g, -1.6, 4.4, -3.6, 6.4, ink); line(g, 1.6, 4.4, 3.6, 6.4, ink);
    } else if (id === 'bug_golden_beetle') {
      // 황금 풍뎅이 — 온몸이 금빛으로 반짝
      ellipse(g, 0, 1.4, 5.6, 5.6, ink);
      ellipse(g, 0, 1.4, 4.8, 4.8, '#e8ae24');
      ellipse(g, -1.4, -0.2, 2.8, 2.8, '#ffe27a');
      ellipse(g, -2, -0.8, 1.2, 1.2, '#fffbe0');
      rect(g, -0.5, -3, 1, 9, '#a8761e');
      ellipse(g, 0, -2.6, 3.2, 2.4, ink); ellipse(g, 0, -2.6, 2.4, 1.7, '#c9922f');
      rect(g, -2.6, -3.2, 1.4, 1.4, '#3a2f1c'); rect(g, 1.2, -3.2, 1.4, 1.4, '#3a2f1c');
      [-1, 1].forEach(function (s) {
        line(g, s * 4.8, 0, s * 8, -1.2, ink); line(g, s * 4.8, 2.4, s * 8, 3.4, ink); line(g, s * 3.6, 5, s * 6.4, 6.4, ink);
      });
      rect(g, -6, -1, 1, 1, '#fff6c8'); rect(g, 6, 2, 1, 1, '#fff6c8');
    } else if (id === 'bug_rainbow_morpho') {
      // 무지개 모르포 나비 — 날개마다 무지개빛 띠
      const bands = ['#4f6fe0', '#4fb6e8', '#5fd6c8', '#8fdc6a', '#f2d24a', '#f28a5a', '#d968c2'];
      [-1, 1].forEach(function (s) {
        if (!f) {
          poly(g, [[s * 1, -2], [s * 9, -8], [s * 11, -3], [s * 5, 1], [s * 1, 2]], ink);
          bands.forEach(function (c, i) {
            poly(g, [[s * (2 + i * 0.2), -2 - i * 0.1], [s * (8.2 - i * 0.5), -7 + i * 0.6], [s * (9.4 - i * 0.3), -5.4 + i * 0.5], [s * (6.4 - i * 0.5), -3 + i * 0.4]], c);
          });
          rect(g, s * 6 - 1, -5, 2, 2, '#fffdf4'); rect(g, s * 4 - 1, 0, 2, 1, ink);
        } else {
          poly(g, [[s * 1, -1], [s * 11, -4], [s * 11, 2], [s * 4, 4], [s * 1, 3]], ink);
          bands.forEach(function (c, i) {
            poly(g, [[s * (2 + i * 0.2), -0.4], [s * (10 - i * 0.4), -3.4 + i * 0.3], [s * (10 - i * 0.4), -1.6 + i * 0.4], [s * (5 - i * 0.4), 0.2 + i * 0.5]], c);
          });
          rect(g, s * 7 - 1, 0, 2, 2, '#fffdf4');
        }
      });
      rect(g, -1, -4, 2, 8, ink); rect(g, -1, -1.5, 2, 4, '#3a3a4a');
      rect(g, -1, -6, 2, 2, ink);
      line(g, -1, -5, -3, -8, ink); line(g, 1, -5, 3, -8, ink);
    } else if (id === 'bug_cave_pillbug') {
      // 🪨 동굴 쥐며느리 — 회청색 등갑에 밝은 점·다리 (시안 왼쪽 도트 그대로 · 16×7 격자 + 외곽선 18×9)
      pixelGrid(g, [
        '................',
        '.....DDDDDD.....',
        '...DDGGGGGGDD...',
        '..DGLGGLGGLGDD..',
        '.EDGGGGGGGGGGDD.',
        '..LL.LL..LL.LL..',
        '................'
      ], { G: '#7a8794', D: '#4a535e', L: '#b0bcc9', E: '#d9e6f2' }, '#1a161e');
    } else if (id === 'bug_cave_moth') {
      // 🪨 은빛 동굴 나방 — 은빛 날개 두 쌍과 길쭉한 몸 (시안 가운데 도트 그대로 · 14×7 격자 + 외곽선 16×9)
      pixelGrid(g, [
        '..WW..BB..WW..',
        '.WSSWWBBWWSSW.',
        'WSMMSWBBWSMMSW',
        'WSSSSBBBBSSSSW',
        '.WSSW.BB.WSSW.',
        '..WW..BB..WW..',
        '......BB......'
      ], { W: '#e6f0ff', S: '#9db5d6', M: '#5a739c', B: '#3b4659' }, '#1a161e');
    }
  }
  function bugSprite(id, frame) {
    const sz = BUG_SPR_SIZE[id];
    if (!sz) return null;
    const f = frame ? 1 : 0;
    return sprite('bug:' + id + ':' + f, sz[0], sz[1], function (g) { drawBugSprite(g, id, f); }, Math.round(sz[1] / 2));
  }

  /* ------------------------------------------------------------------ 🏛️ 마을 박물관 (외관 + 내부 4구역 소품) — 2026-12-27 */
  // 외관(168×128): 따뜻한 아이보리 석조 기둥 6개 · 청록/세이지 삼각 박공 지붕 · 금색 MUSEUM 현판 · 앞 계단 · 화단.
  //   가로등은 문 앞 오솔길 양옆의 lamp 오브젝트 2개(74.5,29.5 · 82.5,29.5)가 밤마다 불을 밝힙니다.
  function museumBuilding(o) {
    // 🏛️ 마을 박물관 외관 — 2026-12-27 사용자 요청으로 9번 집(벽 100·처마 118)보다 확연히 넓고 웅장한 신전형으로 확대
    //    (기단·처마 140 · 벽 116 · 석조 기둥 4개→6개 · 높이 약 1.35배 — 168×128 캔버스, 발밑 기준)
    return sprite('museum', 168, 128, function (g) {
      ellipse(g, 0, -1, 76, 5, 'rgba(40,64,36,.24)');
      // ── 기단
      rect(g, -70, -10, 140, 10, '#d6c9b2');
      rect(g, -70, -10, 140, 2, '#ece2ce');
      for (let i = 0; i < 12; i++) rect(g, -66 + i * 11, -6, 1, 6, '#c1b39b');
      // ── 벽 (아이보리 석조)
      rect(g, -58, -62, 116, 52, '#f5eedb');
      rect(g, 40, -62, 18, 52, '#ece2c9');
      rect(g, -58, -62, 116, 2, '#fbf6e9');
      for (let r = 0; r < 5; r++) {
        const y = -57 + r * 9;
        for (let x = -54; x < 56; x += 15) {
          rect(g, x + ((r % 2) ? 7 : 0), y, 6, 1, 'rgba(190,172,140,.35)');
          if (r < 4) rect(g, x + ((r % 2) ? 7 : 0) + 6, y, 1, 8, 'rgba(190,172,140,.2)');
        }
      }
      // ── 아치 창문 네 개 (기둥 사이 두 칸씩)
      [-46, -30, 30, 46].forEach(function (cx) {
        rect(g, cx - 3, -53, 6, 17, '#b08a5e');
        rect(g, cx - 2, -52, 4, 15, '#ffe8ad');
        rect(g, cx - 2, -52, 4, 3, '#fff3ce');
        rect(g, cx - 2, -52, 1, 8, 'rgba(255,255,255,.65)');
        rect(g, cx - 1, -39, 2, 2, '#d9c9a8');
      });
      // ── 석조 기둥 6개 (플루팅·머리·밑동)
      [-54, -38, -22, 22, 38, 54].forEach(function (cx) {
        rect(g, cx - 3, -60, 6, 50, '#fbf5e6');
        rect(g, cx + 0.5, -60, 2.5, 50, '#e7dcc4');
        rect(g, cx - 1.5, -58, 1, 44, 'rgba(190,170,135,.45)');
        rect(g, cx - 4, -63, 8, 3, '#fff9ec'); rect(g, cx - 4, -61, 8, 1, '#d9c9a8');
        rect(g, cx - 4, -14, 8, 3, '#e9dfc8'); rect(g, cx - 4, -12, 8, 1, '#cfc1a6');
      });
      // ── 정문 (청록 두 짝 문 · 금 손잡이)
      rect(g, -16, -58, 32, 48, '#cdbb99');
      rect(g, -14, -56, 28, 46, '#1f4a4e');
      rect(g, -13, -55, 12, 43, '#2f6f73'); rect(g, 1, -55, 12, 43, '#2f6f73');
      rect(g, -11, -52, 8, 13, '#3f8a8c'); rect(g, 3, -52, 8, 13, '#3f8a8c');
      rect(g, -11, -37, 8, 12, '#3f8a8c'); rect(g, 3, -37, 8, 12, '#3f8a8c');
      rect(g, -11, -52, 8, 2, '#5aa6a6'); rect(g, 3, -52, 8, 2, '#5aa6a6');
      rect(g, -2, -36, 1.5, 4, '#f2cf6e'); rect(g, 0.5, -36, 1.5, 4, '#f2cf6e');
      rect(g, -14, -56, 28, 2, '#123336');
      // ── 엔타블러처(가로 들보) + 금 띠 + 금색 MUSEUM 현판
      rect(g, -64, -71, 128, 8, '#f8f1df');
      rect(g, -64, -71, 128, 1, '#fffaf0');
      rect(g, -64, -64, 128, 1, '#d8b566');
      for (let x = -61; x < 56; x += 8) rect(g, x, -68, 4, 1, '#e6dcc6');
      rect(g, -38, -70, 76, 14, '#123c40');
      rect(g, -38, -70, 76, 1, '#e2c067'); rect(g, -38, -57, 76, 1, '#e2c067');
      rect(g, -38, -70, 1, 14, '#e2c067'); rect(g, 37, -70, 1, 14, '#e2c067');
      pixelText(g, 'MUSEUM', -22, -68, 2, '#f2d27c');
      rect(g, -35, -67, 2, 2, '#f2d27c'); rect(g, 33, -67, 2, 2, '#f2d27c');
      // ── 삼각 박공 지붕 (청록·세이지)
      poly(g, [[-70, -71], [70, -71], [0, -104]], '#3f7f7a');
      poly(g, [[0, -104], [70, -71], [0, -71]], '#356f6b');
      poly(g, [[-65, -72], [65, -72], [0, -101]], '#5a9a90');
      poly(g, [[0, -100], [60, -72], [0, -72]], '#4f8b82');
      poly(g, [[-50, -73], [50, -73], [0, -93]], '#f8f1df');
      ellipse(g, 0, -80, 5.5, 5.5, '#d8b566'); ellipse(g, 0, -80, 3.5, 3.5, '#f2d27c');
      rect(g, -1, -82, 2, 2, '#fff6cf');
      rect(g, -72, -71, 144, 2, 'rgba(30,50,48,.35)');
      line(g, -70, -71, 0, -104, '#2f5f5c'); line(g, 70, -71, 0, -104, '#2a5653');
      rect(g, -2, -112, 4, 8, '#e2c067'); rect(g, -3, -108, 6, 2, '#e2c067'); rect(g, -1, -114, 2, 2, '#fff0b8');
      // ── 앞 계단 (3단)
      rect(g, -22, -8, 44, 3, '#efe6d3'); rect(g, -22, -5, 44, 1, '#c9bda6');
      rect(g, -27, -5, 54, 3, '#e3d8c3'); rect(g, -27, -2, 54, 1, '#c2b59e');
      rect(g, -32, -2, 64, 5, '#d8ccb6'); rect(g, -32, 3, 64, 1, '#b9ab93');
      // ── 양옆 화단 (석조 플랜터 + 초록 수풀 + 꽃)
      [-1, 1].forEach(function (s) {
        const px = s * 72;
        rect(g, px - 8, -14, 16, 6, '#cdbfa8'); rect(g, px - 8, -14, 16, 2, '#e6dcc8');
        rect(g, px - 6, -15, 12, 2, '#7a5c40');
        ellipse(g, px - 3, -18, 5, 3.8, '#5fa85c'); ellipse(g, px + 3, -18, 4.6, 3.6, '#77bd68');
        ellipse(g, px, -21, 4, 2.8, '#8ad07a');
        rect(g, px - 5, -21, 2, 2, '#f08fa6'); rect(g, px + 2, -19, 2, 2, '#f7e9a0');
        rect(g, px + 4, -23, 2, 2, '#fff6e4');
      });
    });
  }

  function museumBanner() {
    return sprite('museum_banner', 76, 26, function (g) {
      rect(g, -34, -20, 68, 16, '#123c40');
      rect(g, -34, -20, 68, 1, '#e2c067'); rect(g, -34, -5, 68, 1, '#e2c067');
      rect(g, -34, -20, 1, 16, '#e2c067'); rect(g, 33, -20, 1, 16, '#e2c067');
      pixelText(g, 'MUSEUM', -22, -16, 2, '#f2d27c');
      rect(g, -30, -8, 3, 2, '#f2d27c'); rect(g, 27, -8, 3, 2, '#f2d27c');
    }, 0);
  }

  function museumCarpet() {
    return sprite('museum_carpet', 34, 108, function (g) {
      rect(g, -15, -52, 30, 104, '#8f2f36');
      rect(g, -13, -50, 26, 100, '#b43b42');
      rect(g, -13, -50, 26, 2, '#d85a5a');
      rect(g, -11, -47, 22, 1, '#e2c067'); rect(g, -11, 46, 22, 1, '#e2c067');
      rect(g, -11, -47, 1, 93, '#e2c067'); rect(g, 10, -47, 1, 93, '#e2c067');
      for (let i = 0; i < 8; i++) {
        const y = -40 + i * 11;
        poly(g, [[0, y - 2.4], [3, y], [0, y + 2.4], [-3, y]], '#c9636a');
        rect(g, -0.5, y - 0.5, 1, 1, '#e9b7a8');
      }
      for (let x = -12; x <= 12; x += 3) { rect(g, x - 0.5, -54, 1, 3, '#e2c067'); rect(g, x - 0.5, 51, 1, 3, '#e2c067'); }
    }, 54);
  }

  function museumZone(v) {
    const pal = {
      plant: { fill: '#dcefd2', edge: '#8fbd7e', inner: '#eef8e8' },
      fish: { fill: '#d3ebf7', edge: '#7db4d4', inner: '#e9f6fc' },
      bug: { fill: '#eef3cf', edge: '#a8c46a', inner: '#f8fbe8' },
      mine: { fill: '#dcd9d2', edge: '#8f8b84', inner: '#eae8e2' }
    }[v] || { fill: '#e8e2d4', edge: '#a89c86', inner: '#f4f0e6' };
    return sprite('museum_zone:' + v, 110, 70, function (g) {
      rect(g, -53, -33, 106, 66, pal.edge);
      rect(g, -55, -30, 110, 60, pal.edge);
      rect(g, -55, -35, 110, 70, pal.edge);
      rect(g, -52, -32, 104, 64, pal.fill);
      rect(g, -53, -29, 106, 58, pal.fill);
      rect(g, -49, -29, 98, 1, pal.inner); rect(g, -49, 28, 98, 1, pal.inner);
      rect(g, -49, -29, 1, 58, pal.inner); rect(g, 48, -29, 1, 58, pal.inner);
      for (let i = 0; i < 4; i++) rect(g, -36 + i * 24, -28, 1, 56, 'rgba(255,255,255,.4)');
      rect(g, -48, -10, 96, 1, 'rgba(255,255,255,.32)');
      rect(g, -48, 8, 96, 1, 'rgba(255,255,255,.32)');
      [[-45, -25], [45, -25], [-45, 25], [45, 25]].forEach(function (p) { rect(g, p[0] - 1, p[1] - 1, 2, 2, pal.edge); });
    }, 35);
  }

  function museumStand() {
    return sprite('museum_stand', 24, 34, function (g) {
      ellipse(g, 0, -0.5, 10, 2.2, 'rgba(40,64,36,.18)');
      rect(g, -9, -5, 18, 5, '#cbbca2'); rect(g, -9, -5, 18, 1, '#e6dcc8');
      rect(g, -6, -20, 12, 15, '#f3ecd9'); rect(g, 2, -20, 4, 15, '#e3d9c2');
      rect(g, -6, -20, 1, 15, '#d8ccb4'); rect(g, 5, -20, 1, 15, '#d8ccb4');
      rect(g, -9, -25, 18, 5, '#fbf6e8'); rect(g, -9, -25, 18, 1, '#fffaf0');
      rect(g, -9, -21, 18, 1, '#d8b566');
      ellipse(g, 0, -26, 8, 2.2, 'rgba(210,236,244,.55)');
    }, 4);
  }

  function museumTank() {
    return sprite('museum_tank', 100, 58, function (g) {
      ellipse(g, 0, -1, 46, 4, 'rgba(40,64,36,.2)');
      // 나무 받침 캐비닛
      rect(g, -44, -11, 88, 10, '#8a6444'); rect(g, -44, -11, 88, 2, '#a97c55');
      rect(g, -44, -2, 88, 2, '#6b4a30');
      rect(g, -40, -8, 26, 4, '#7a5638'); rect(g, 14, -8, 26, 4, '#7a5638');
      rect(g, -1, -8, 2, 4, '#e2c067');
      // 수조 테두리 (짙은 청록)
      rect(g, -46, -51, 92, 42, '#1f4f55'); rect(g, -46, -51, 92, 2, '#2f6a70');
      // 유리 안 — 물빛 그라데이션
      const wg = g.createLinearGradient(0, -48, 0, -11);
      wg.addColorStop(0, '#b9e6f5'); wg.addColorStop(0.55, '#7fc6e2'); wg.addColorStop(1, '#4f9fc4');
      g.fillStyle = wg; g.fillRect(-43, -48, 86, 37);
      rect(g, -43, -48, 86, 2, '#d9f2fb');
      for (let i = 0; i < 9; i++) rect(g, -40 + i * 10 + (i % 2) * 3, -47, 4, 1, 'rgba(255,255,255,.55)');
      // 모래 바닥·자갈
      rect(g, -43, -15, 86, 4, '#e6d3a4'); rect(g, -43, -15, 86, 1, '#f2e4bf');
      for (let i = 0; i < 12; i++) rect(g, -40 + i * 7, -14 + (i % 2), 2, 1, i % 3 ? '#c9b384' : '#f2e8cc');
      // 수초 두 그루
      [[-36, 13], [-30, 9], [34, 12], [28, 10]].forEach(function (q, i) {
        for (let k = 0; k < q[1]; k++) rect(g, q[0] + Math.round(Math.sin(k * 0.8 + i) * 1.6), -15 - k, 2, 1, k % 3 ? '#4f9a6a' : '#6fbb7e');
      });
      // 유리 반사광
      rect(g, -42, -45, 2, 30, 'rgba(255,255,255,.35)'); rect(g, -38, -41, 1, 16, 'rgba(255,255,255,.22)');
      rect(g, 39, -45, 2, 32, 'rgba(255,255,255,.18)');
      // 상단 뚜껑·금장식
      rect(g, -48, -55, 96, 4, '#2f6a70'); rect(g, -48, -55, 96, 1, '#4a8f94');
      rect(g, -6, -57, 12, 3, '#e2c067');
    }, 4);
  }

  function museumBugcase() {
    return sprite('museum_bugcase', 224, 112, function (g) {
      ellipse(g, 0, -1, 110, 4.5, 'rgba(40,36,28,.26)');
      // 나무 받침 캐비닛
      rect(g, -108, -22, 216, 20, '#8a6444'); rect(g, -108, -22, 216, 2, '#b38863'); rect(g, -108, -4, 216, 2, '#5f432c');
      [-72, 0, 72].forEach(function (cx) { rect(g, cx - 28, -18, 56, 12, '#7a5638'); rect(g, cx - 28, -18, 56, 1, '#9c7250'); rect(g, cx - 3, -12, 6, 2, '#e2c067'); });
      // 유리 전시관 틀 (짙은 나무)
      rect(g, -112, -104, 224, 82, '#4f3d2c'); rect(g, -112, -104, 224, 2, '#7a5f42'); rect(g, -112, -24, 224, 2, '#33271c');
      // 유리 안 (연한 크림빛 유리) — 2026-12-28(?v=20261228d) 곤충 17종: 6칸 × 3줄(18칸)로 늘리고 17마리를 전시, 남는 18번째 칸은 빈 표본 카드 장식
      //   칸 너비 cellW = (214 - 1×5) / 6 ≈ 34.83px · 칸 높이 cellH = (74 - 1×2) / 3 = 24px (game.js MUSEUM_BUG_GRID와 같은 자리)
      const IN_X = -107, IN_Y = -96, IN_W = 214, IN_H = 74, GAP = 1, COLS = 6, ROWS = 3;
      const cellW = (IN_W - GAP * (COLS - 1)) / COLS, cellH = (IN_H - GAP * (ROWS - 1)) / ROWS;
      rect(g, IN_X, IN_Y, IN_W, IN_H, '#eef5ea');
      rect(g, IN_X, IN_Y, IN_W, 3, '#dbead6');
      // 6칸 × 3줄 칸막이 — 모든 칸이 똑같은 34.83×24px
      for (let c = 1; c < COLS; c++) {
        const lx = IN_X + c * (cellW + GAP) - GAP;
        rect(g, lx, IN_Y, GAP, IN_H, '#a9b8a4');
        rect(g, lx + GAP, IN_Y + 1, 1, IN_H - 2, 'rgba(255,255,255,.6)');
      }
      for (let r = 1; r < ROWS; r++) {
        const ly = IN_Y + r * (cellH + GAP) - GAP;
        rect(g, IN_X, ly, IN_W, GAP, '#a9b8a4');
        rect(g, IN_X, ly + GAP, IN_W, 1, 'rgba(255,255,255,.75)');
      }
      // 18번째 칸(6열 3행) — 곤충이 없는 빈 자리: 작은 표본 카드에 누른 잎(압화) 장식을 깔끔히
      {
        const ex = Math.round(IN_X + (COLS - 1) * (cellW + GAP) + cellW / 2);
        const ey = Math.round(IN_Y + (ROWS - 1) * (cellH + GAP) + cellH / 2);
        rect(g, ex - 13, ey - 9, 26, 18, '#f7f2e3');
        rect(g, ex - 13, ey - 9, 26, 1, '#fffaf0');
        rect(g, ex - 13, ey + 8, 26, 1, '#d9cfb6');
        rect(g, ex - 13, ey - 9, 1, 18, '#d9cfb6'); rect(g, ex + 12, ey - 9, 1, 18, '#d9cfb6');
        line(g, ex - 6, ey + 5, ex + 5, ey - 5, '#9db48c');
        rect(g, ex - 5, ey, 5, 2, '#b9cfa9'); rect(g, ex - 1, ey - 5, 5, 2, '#b9cfa9');
        rect(g, ex - 2, ey - 2, 2, 3, '#a6c193');
        rect(g, ex - 10, ey - 7, 2, 2, '#e2c067'); rect(g, ex + 8, ey - 7, 2, 2, '#e2c067');
      }
      // 유리 반사광
      rect(g, -105, -93, 2, 68, 'rgba(255,255,255,.45)');
      rect(g, 101, -93, 2, 68, 'rgba(255,255,255,.22)');
      rect(g, -99, -92, 1, 22, 'rgba(255,255,255,.3)');
      // 위쪽 작은 장식판
      rect(g, -20, -102, 40, 4, '#123c40'); rect(g, -20, -102, 40, 1, '#e2c067'); rect(g, -20, -99, 40, 1, '#e2c067');
    }, 4);
  }

  function museumMine() {
    return sprite('museum_mine', 100, 72, function (g) {
      ellipse(g, 0, -1, 44, 4, 'rgba(40,34,30,.24)');
      // 바위 동굴 입구 (어두운 아치)
      rect(g, -44, -40, 88, 38, '#5b5660');
      rect(g, -40, -48, 80, 9, '#66606b');
      rect(g, -30, -54, 60, 7, '#6f6975');
      rect(g, -19, -58, 38, 5, '#77717d');
      rect(g, -46, -14, 92, 4, '#4a4650');
      // 안쪽 어둠
      rect(g, -36, -44, 72, 36, '#16151c');
      rect(g, -31, -50, 62, 8, '#1b1a22');
      rect(g, -21, -55, 42, 6, '#1b1a22');
      rect(g, -12, -58, 24, 4, '#1b1a22');
      [[-38, -45, 6], [32, -45, 7], [-38, -30, 5], [35, -27, 5], [-40, -16, 5], [35, -16, 4], [-24, -52, 5], [19, -52, 5]].forEach(function (q) {
        rect(g, q[0], q[1], q[2], 2, 'rgba(255,255,255,.08)');
      });
      // 나무 판자 바리케이드 (가로 3장 + 대각선 기둥)
      [[-44, -38, 88], [-46, -29, 92], [-44, -20, 88]].forEach(function (q) {
        rect(g, q[0], q[1], q[2], 8, '#8a5f3a'); rect(g, q[0], q[1], q[2], 2, '#b07d4f');
        rect(g, q[0], q[1] + 6, q[2], 1, '#5f3f26');
        for (let x = q[0] + 8; x < q[0] + q[2] - 4; x += 22) rect(g, x, q[1] + 3, 2, 2, '#3f2a1a');
      });
      poly(g, [[-30, -40], [-24, -40], [28, -12], [22, -12]], '#6b4828');
      poly(g, [[30, -40], [24, -40], [-28, -12], [-22, -12]], '#5f3f26');
      // 노란 표지판 — '공사 중 · 추후 개장!' 글씨는 game.js drawMuseumMineSign이 그립니다 (y -57..-41)
      rect(g, -36, -58, 72, 18, '#3f3527');
      rect(g, -34, -56, 68, 14, '#f2cf4a'); rect(g, -34, -56, 68, 2, '#fff0a0'); rect(g, -34, -44, 68, 2, '#c9a230');
      rect(g, -36, -58, 3, 18, '#3f3527'); rect(g, 33, -58, 3, 18, '#3f3527');
      // 작은 공사 표지(점선·줄무늬 깃발)
      rect(g, -30, -40, 10, 2, '#f2cf4a'); rect(g, -28, -38, 2, 5, '#3f2a1a');
    }, 4);
  }

  function museumDesk() {
    return sprite('museum_desk', 88, 40, function (g) {
      ellipse(g, 0, -1, 40, 3.2, 'rgba(40,64,36,.2)');
      rect(g, -40, -24, 80, 7, '#d9b98c'); rect(g, -40, -24, 80, 2, '#eed3ab'); rect(g, -40, -18, 80, 1, '#a9794f');
      rect(g, -37, -17, 74, 14, '#b98a5c'); rect(g, -37, -17, 74, 2, '#caa070');
      rect(g, -37, -4, 74, 2, '#8a6444');
      [-24, 0, 24].forEach(function (cx) { rect(g, cx - 10, -14, 20, 9, '#a97c50'); rect(g, cx - 10, -14, 20, 1, '#c9a070'); });
      // 상판 위 — 안내 책자·종·깃펜
      rect(g, -26, -28, 14, 4, '#fdf4dd'); rect(g, -26, -28, 14, 1, '#e2d3b3'); rect(g, -25, -26, 12, 1, '#bda98a');
      ellipse(g, 12, -26, 3.4, 2, '#e2c067'); rect(g, 11, -29, 2, 2, '#c9a230');
      rect(g, 24, -32, 2, 9, '#f4efe4'); rect(g, 23, -33, 4, 2, '#c9615a');
      rect(g, -40, -24, 80, 1, 'rgba(255,255,255,.35)');
    }, 4);
  }

  function museumPlantIcon(id) {
    // 🏛️ 박물관 식물 전시대 아이콘 — 가방 아이콘(16×16 itemCanvas)은 가장자리 여백이 좁아 발광 버섯처럼 큰 그림이 잘립니다.
    //    전시대에는 사방 여백이 넉넉한 26×26 캔버스(원점 정중앙)에 같은 그림을 잘림 없이 그립니다.
    return sprite('museum_plant:' + id, 26, 26, function (g) { drawItem(g, id); }, 13);
  }

  function museumCurator() {
    // 🏛️ 마을 박물관 큐레이터 — AI NPC가 아닌 일반 NPC (안경 · 트위드 조끼 · 단정한 머리, 20×26 발밑 기준)
    return npcSprite('museum-curator', 2, function (g) {
      // 트위드 조끼 (갈색 체크 무늬 + 단추 + 흰 셔츠 깃)
      rect(g, -4, -9, 3, 9, '#8a6f4a'); rect(g, 1, -9, 3, 9, '#8a6f4a');
      rect(g, -4, -9, 1, 9, '#6e5839'); rect(g, 3, -9, 1, 9, '#6e5839');
      rect(g, -1, -9, 2, 9, '#fdf7e6');
      rect(g, -3, -7, 1, 1, '#a58a62'); rect(g, 2, -6, 1, 1, '#a58a62'); rect(g, -3, -4, 1, 1, '#a58a62'); rect(g, 2, -3, 1, 1, '#a58a62');
      rect(g, -1, -9, 2, 1, '#6e5839');
      rect(g, 0, -7, 1, 1, '#e2c067'); rect(g, 0, -5, 1, 1, '#e2c067');
      // 나비 넥타이 (금색)
      rect(g, -1.6, -10.4, 3.2, 1.6, '#d8b566'); rect(g, -0.5, -10, 1, 1, '#8a6a2a');
      // 단정한 머리 — 가르마 결
      rect(g, -5, -21, 10, 2, '#3a2c22'); rect(g, -4, -23, 8, 2, '#3a2c22'); rect(g, -1, -22, 1, 5, '#5a4636');
      // 안경 (가는 금테 둥근 안경)
      rect(g, -4.4, -17.4, 3.4, 2.4, 'rgba(255,255,255,.35)'); rect(g, 1, -17.4, 3.4, 2.4, 'rgba(255,255,255,.35)');
      rect(g, -4.4, -17.4, 3.4, 1, '#4a3f36'); rect(g, -4.4, -15.6, 3.4, 1, '#4a3f36');
      rect(g, 1, -17.4, 3.4, 1, '#4a3f36'); rect(g, 1, -15.6, 3.4, 1, '#4a3f36');
      rect(g, -4.4, -17.4, 1, 2.4, '#4a3f36'); rect(g, 3.4, -17.4, 1, 2.4, '#4a3f36');
      rect(g, -1, -16.6, 2, 1, '#4a3f36');
      // 손에 든 돋보기
      ellipse(g, -6.4, -6, 1.8, 1.8, '#8a6a48'); ellipse(g, -6.4, -6, 1, 1, '#cfe8f2');
      rect(g, -5.4, -4.6, 1, 2.6, '#5a4636');
      // 발밑 그림자
      ellipse(g, 0, 0.4, 6.4, 2.2, 'rgba(40,64,36,.2)');
    });
  }

  // 🏛️ 마을 박물관 멀티룸 소품 (2026-12-27) — 로비 기둥·조각상·아치문·현판·대형 수족관·통나무 디오라마·화분·관람 벤치
  function museumColumn() {
    return sprite('museum_column', 20, 70, function (g) {
      ellipse(g, 0, -0.5, 9.5, 2.6, 'rgba(40,44,36,.24)');
      rect(g, -8, -7, 16, 6, '#d8ccb4'); rect(g, -8, -7, 16, 2, '#ece2cc'); rect(g, -8, -2, 16, 1, '#b9ac93');
      rect(g, -6, -11, 12, 4, '#e6dcc6'); rect(g, -6, -11, 12, 1, '#f6efdd');
      rect(g, -5, -55, 10, 44, '#f8f2e2');
      rect(g, 2.5, -55, 2.5, 44, '#e3d8c0');
      rect(g, -3, -54, 1, 42, 'rgba(186,170,138,.55)');
      rect(g, 0, -54, 1, 42, 'rgba(186,170,138,.35)');
      rect(g, -5, -55, 1, 44, '#fffaf0');
      rect(g, -7, -59, 14, 4, '#eee4cd'); rect(g, -7, -59, 14, 1, '#fffaf0'); rect(g, -7, -56, 14, 1, '#c9bca2');
      rect(g, -9, -64, 18, 5, '#f8f2e2'); rect(g, -9, -64, 18, 1, '#fffdf5'); rect(g, -9, -60, 18, 1, '#d2c5aa');
      rect(g, -9, -56, 2, 2, '#e2c067'); rect(g, 7, -56, 2, 2, '#e2c067');
    }, 4);
  }

  function museumStatue() {
    return sprite('museum_statue', 28, 52, function (g) {
      ellipse(g, 0, -0.5, 11, 2.8, 'rgba(40,44,36,.24)');
      rect(g, -10, -6, 20, 6, '#d6cab2'); rect(g, -10, -6, 20, 1, '#ece2cc');
      rect(g, -8, -22, 16, 16, '#ece3ce'); rect(g, -8, -22, 16, 1, '#fbf6e9'); rect(g, 4, -22, 4, 16, '#d8ccb4');
      rect(g, -10, -26, 20, 4, '#f6efdd'); rect(g, -10, -26, 20, 1, '#fffdf5'); rect(g, -10, -23, 20, 1, '#c9bca2');
      rect(g, -4, -15, 8, 6, '#d8b566'); rect(g, -3, -14, 6, 1, '#b8954a'); rect(g, -3, -12, 4, 1, '#f2d27c');
      // 대리석 흉상 (어깨·목·머리)
      ellipse(g, 0, -30, 8, 5, '#f4eee0'); ellipse(g, 0, -31, 6, 3.6, '#fbf7ec');
      rect(g, -2, -38, 4, 5, '#e6ddc8');
      ellipse(g, 0, -42, 4.6, 5, '#faf5e9');
      ellipse(g, -1.2, -44, 3.4, 2.8, '#fffdf6');
      rect(g, 1, -43, 1, 1, '#8a7a60'); rect(g, 2.4, -38, 3, 2, '#e6ddc8');
      rect(g, -6, -35, 3, 1, '#d8b566'); rect(g, 3, -35, 3, 1, '#d8b566');
    }, 4);
  }

  function museumArch(v) {
    const pal = {
      plant: { frame: '#4c8a5f', frameHi: '#6fae7f', frameLo: '#356a46', inner: '#21402e', glow: '#9fe0a8' },
      fish:  { frame: '#2f6f9c', frameHi: '#4f97c4', frameLo: '#1f5178', inner: '#123150', glow: '#9fe0f6' },
      bug:   { frame: '#9a8a3c', frameHi: '#c2b25a', frameLo: '#6f6328', inner: '#3c3716', glow: '#f4e59a' },
      mine:  { frame: '#6b6259', frameHi: '#8d8379', frameLo: '#4a433c', inner: '#16151c', glow: '#f2cf4a' },
      fossil:{ frame: '#b08654', frameHi: '#d8b47e', frameLo: '#8a6640', inner: '#4a3a26', glow: '#ffe2a8' },
      dino:  { frame: '#c58a54', frameHi: '#e6b27c', frameLo: '#96633a', inner: '#4a2f1e', glow: '#ffe0a8' },
      dino1: { frame: '#b98856', frameHi: '#dab07e', frameLo: '#8a613c', inner: '#3f2c1e', glow: '#ffe2b0' },
      dino2: { frame: '#b98856', frameHi: '#dab07e', frameLo: '#8a613c', inner: '#3f2c1e', glow: '#ffe2b0' },
      lobby: { frame: '#b79f78', frameHi: '#d8c49c', frameLo: '#8a7454', inner: '#3a2f24', glow: '#f2d27c' }
    }[v] || { frame: '#b79f78', frameHi: '#d8c49c', frameLo: '#8a7454', inner: '#3a2f24', glow: '#f2d27c' };
    return sprite('museum_arch:' + v, 64, 72, function (g) {
      ellipse(g, 0, -0.5, 31, 4, 'rgba(40,36,28,.26)');
      // 바깥 아치 테두리
      ellipse(g, 0, -42, 31, 24, pal.frameLo);
      rect(g, -31, -42, 62, 42, pal.frameLo);
      ellipse(g, 0, -43, 28, 21, pal.frame);
      rect(g, -28, -43, 56, 41, pal.frame);
      // 하이라이트 테두리
      rect(g, -28, -43, 4, 41, pal.frameHi);
      rect(g, 24, -43, 4, 41, pal.frameLo);
      // 안쪽 어두운 개구부
      ellipse(g, 0, -42, 22, 16, pal.inner);
      rect(g, -22, -42, 44, 40, pal.inner);
      // 안쪽 은은한 빛(멀리 전시관 불빛)
      const gr = g.createLinearGradient(0, -58, 0, -6);
      gr.addColorStop(0, pal.glow); gr.addColorStop(0.55, 'rgba(255,255,255,0)');
      g.globalAlpha = 0.22; g.fillStyle = gr; g.fillRect(-22, -56, 44, 48); g.globalAlpha = 1;
      rect(g, -22, -42, 2, 40, 'rgba(0,0,0,.22)');
      rect(g, 20, -42, 2, 40, 'rgba(0,0,0,.22)');
      // 기둥 밑동·머리 장식
      rect(g, -32, -6, 9, 6, pal.frameHi); rect(g, 23, -6, 9, 6, pal.frameLo);
      rect(g, -32, -42, 9, 3, pal.frameHi); rect(g, 23, -42, 9, 3, pal.frameLo);
      // 아치 꼭대기 쐐기돌
      rect(g, -4, -67, 8, 7, '#f2d27c'); rect(g, -4, -67, 8, 1, '#fff3c0'); rect(g, -1, -65, 2, 2, '#c9a230');
      // 전시관 표식 (작은 원형 배지)
      ellipse(g, 0, -55, 5, 5, pal.frameLo); ellipse(g, 0, -55, 3.8, 3.8, pal.glow);
      if (v === 'plant') {
        rect(g, -1, -57, 2, 5, '#3f7a4e'); rect(g, -3, -56, 2, 2, '#5fa86c'); rect(g, 1, -56, 2, 2, '#5fa86c'); rect(g, -3, -53, 2, 2, '#5fa86c'); rect(g, 1, -53, 2, 2, '#5fa86c');
      } else if (v === 'fish') {
        ellipse(g, 0, -55, 2.6, 1.6, '#2f7fa8'); poly(g, [[2, -55], [4.2, -57], [4.2, -53]], '#2f7fa8');
      } else if (v === 'bug') {
        ellipse(g, -1.5, -55, 1.8, 2.2, '#a9892e'); ellipse(g, 1.5, -55, 1.8, 2.2, '#a9892e'); rect(g, -0.5, -57, 1, 4, '#5c4a1a');
      } else if (v === 'mine') {
        // ⛏️ 2026-12-29(?v=20261229b) 광산존 오픈 — 막혀 있던 판자를 걷어 내고 곡괭이 배지와 따뜻한 갱도 불빛
        rect(g, -2, -56, 4, 2, '#6b5a20'); rect(g, -2, -53, 4, 2, '#6b5a20');
        // 안쪽갱도 불빛 (어두운 아치 안쪽에 은은한 랜턴 빛)
        rect(g, -3, -48, 6, 3, '#ffd27a'); rect(g, -1, -49, 2, 2, '#fff0c0');
        // 작은 나무 지지대 장식
        rect(g, -20, -36, 3, 34, '#7a5630'); rect(g, 17, -36, 3, 34, '#6b4a28');
        rect(g, -22, -39, 44, 4, '#8a6238'); rect(g, -22, -39, 44, 1, '#b08654');
      } else if (v === 'fossil') {
        // 🐚 2026-12-30(?v=20261230p) 화석존 오픈 — 나선 암모나이트 배지 + 따뜻한 황토빛 전시관 불빛
        rect(g, -1, -58, 2, 5, '#7a5a34');
        rect(g, -3, -57, 6, 2, '#7a5a34'); rect(g, -3, -55, 2, 2, '#7a5a34'); rect(g, 1, -55, 2, 2, '#7a5a34');
        rect(g, -3, -53, 2, 2, '#7a5a34'); rect(g, 1, -53, 2, 2, '#7a5a34'); rect(g, -1, -52, 2, 1, '#7a5a34');
        rect(g, -1, -56, 1, 2, '#c9a06a');
        // 안쪽 전시관 불빛 + 발굴 현장 나무 지지대 장식
        rect(g, -5, -44, 10, 4, 'rgba(255,226,168,.4)'); rect(g, -2, -46, 4, 2, 'rgba(255,244,214,.6)');
        rect(g, -20, -28, 3, 26, '#a87c4c'); rect(g, 17, -28, 3, 26, '#96703f');
        rect(g, -21, -31, 42, 4, '#b98c58'); rect(g, -21, -31, 42, 1, '#d8b47e');
      } else if (v === 'dino' || v === 'dino1' || v === 'dino2') {
        // 🦕 2026-12-30(?v=20261230q) 공룡 화석존 아치 — 배지에 작은 이보리 뼈 골격(목 긴 공룡 실루엣) · 안쪽에 거대 골격 전시관 불빛
        //   v = 'dino'(로비 → 제1홀) · 'dino1'(제1홀 방향 ⬅️) · 'dino2'(제2홀 방향 ➡️)
        // 배지 바탕(밝은 이보리) 위에 황토빛 뼈 실루엣: 머리·목·등뼈·꼬리
        ellipse(g, 0, -55, 4.4, 4.4, '#f7ead0');
        rect(g, -2, -58, 2, 2, '#8a5a34');                 // 머리
        rect(g, -1, -56, 1, 2, '#8a5a34');
        rect(g, 0, -55, 1, 1, '#8a5a34');
        rect(g, -1, -54, 2, 1, '#8a5a34');                 // 목·등뼈
        rect(g, 1, -54, 1, 1, '#8a5a34');
        rect(g, 2, -54, 1, 2, '#8a5a34');                  // 꼬리
        rect(g, -2, -52, 1, 2, '#8a5a34'); rect(g, 1, -52, 1, 2, '#8a5a34');   // 두 다리
        // 안쪽 전시관 불빛 — 거대 골격이 서 있는 따뜻한 빛
        rect(g, -8, -46, 16, 5, 'rgba(255,226,168,.36)'); rect(g, -3, -49, 6, 2, 'rgba(255,244,214,.55)');
        // 문 양쪽에 작은 뼈 기둥 장식
        rect(g, -20, -30, 3, 28, '#a87c4c'); rect(g, 17, -30, 3, 28, '#96703f');
        rect(g, -21, -33, 42, 4, '#b98c58'); rect(g, -21, -33, 42, 1, '#d8b47e');
        if (v === 'dino1') {
          // ⬅️ 제1홀 방향 — 왼쪽 화살표
          rect(g, 0, -26, 10, 2, '#e2c067'); rect(g, -3, -29, 2, 8, '#e2c067'); rect(g, -6, -27.5, 2, 5, '#e2c067');
        } else if (v === 'dino2') {
          // ➡️ 제2홀 방향 — 오른쪽 화살표
          rect(g, -10, -26, 10, 2, '#e2c067'); rect(g, 1, -29, 2, 8, '#e2c067'); rect(g, 4, -27.5, 2, 5, '#e2c067');
        }
      } else {
        rect(g, -2, -54, 4, 2, '#e2c067');
      }
    }, 4);
  }

  function museumRoomTitle() {
    return sprite('museum_roomtitle', 122, 26, function (g) {
      rect(g, -57, -22, 114, 19, '#123c40');
      rect(g, -57, -22, 114, 1, '#e2c067'); rect(g, -57, -4, 114, 1, '#e2c067');
      rect(g, -57, -22, 1, 19, '#e2c067'); rect(g, 56, -22, 1, 19, '#e2c067');
      rect(g, -55, -20, 110, 1, 'rgba(255,255,255,.12)');
      rect(g, -54, -18, 2, 11, 'rgba(0,0,0,.2)'); rect(g, 52, -18, 2, 11, 'rgba(0,0,0,.2)');
      rect(g, -3, -3, 6, 3, '#e2c067');
    }, 4);
  }

  function museumPlaque() {
    return sprite('museum_plaque', 96, 40, function (g) {
      ellipse(g, 0, -0.5, 30, 3.2, 'rgba(40,36,28,.22)');
      rect(g, -26, -14, 4, 14, '#8a6444'); rect(g, 22, -14, 4, 14, '#8a6444');
      rect(g, -34, -36, 68, 24, '#6b4a30'); rect(g, -34, -36, 68, 2, '#96693f');
      rect(g, -31, -33, 62, 18, '#fbf3df'); rect(g, -31, -33, 62, 1, '#fffaf0');
      rect(g, -31, -17, 62, 2, '#d8b566');
      rect(g, -34, -36, 2, 24, '#e2c067'); rect(g, 32, -36, 2, 24, '#e2c067');
    }, 4);
  }

  function museumBigTank() {
    // 🐟 2026-12-28(?v=20261228e): 유리 물 영역을 78 → 124px로 세로 확대(스프라이트 288×172)
    //    — 물고기 4줄(칸 높이 30px)이 모래 바닥 위·수면 아래 모두 여유를 두고 헤엄칩니다. 받침 캐비닛·모래·바닥 소품 좌표는 그대로(아래 기준).
    return sprite('museum_bigtank', 288, 172, function (g) {
      ellipse(g, 0, -1, 134, 5, 'rgba(6,16,28,.4)');
      // 나무·석조 받침 캐비닛
      rect(g, -138, -22, 276, 20, '#5b4635'); rect(g, -138, -22, 276, 2, '#7d6248'); rect(g, -138, -4, 276, 3, '#3f3024');
      [-70, 0, 70].forEach(function (cx) { rect(g, cx - 26, -18, 52, 12, '#6b5340'); rect(g, cx - 26, -18, 52, 1, '#8a6d52'); rect(g, cx - 3, -12, 6, 2, '#e2c067'); });
      [-130, 130].forEach(function (lx) { rect(g, lx - 6, -3, 12, 3, '#3a2c20'); });
      // 수조 틀 (위 -164 · 아래 -22 · 높이 142 = 윗띠 14 + 유리 124 + 아랫띠 4)
      rect(g, -142, -164, 284, 142, '#123c42');
      rect(g, -142, -164, 284, 2, '#2f6a70'); rect(g, -142, -24, 284, 2, '#0d2c30');
      // 2026-12-28(?v=20261228c): 수조 윗면의 빈 금테 틀(구 '🐟 대형 수족관' 제목 띠 자리)을 제거해 깔끔한 상단 틀만 남겼습니다
      //    (제목·종 수는 천장 벽면 금테 현판 museum_plaque 하나에만 표시)
      // 유리 안 바다 그라데이션 (x -136..136 · y -150..-26 · 높이 124px)
      const wg = g.createLinearGradient(0, -150, 0, -26);
      wg.addColorStop(0, '#8fd6ee'); wg.addColorStop(0.45, '#3b9cc4'); wg.addColorStop(1, '#1a5f88');
      g.fillStyle = wg; g.fillRect(-136, -150, 272, 124);
      rect(g, -136, -150, 272, 2, '#c9effb');
      for (let i = 0; i < 12; i++) rect(g, -132 + i * 22 + (i % 3) * 3, -147, 6 - (i % 3), 1, 'rgba(255,255,255,.45)');
      // 모래 바닥 (유리 아래 끝 5px — 4번째 줄 물고기·문어 다리는 모래 윗선 위로 9.5px 여유 · 2026-12-28 ?v=20261228i)
      rect(g, -136, -31, 272, 5, '#d9c794'); rect(g, -136, -31, 272, 1, '#efe0b4');
      for (let i = 0; i < 20; i++) rect(g, -133 + i * 13, -29 + (i % 2), 2, 1, i % 3 ? '#bfa878' : '#f2e6c4');
      // 바위·산호·수초 (양쪽 가장자리·바닥 — 세로로 커진 수조에 맞춰 수초를 13~20px로 키움)
      [[-122, 20, 6], [-112, 15, 5], [118, 19, 6], [108, 13, 5]].forEach(function (k, i) {
        for (let s = 0; s < k[1]; s++) rect(g, k[0] + Math.round(Math.sin(s * 0.8 + i * 1.3) * 2.2), -31 - s, 3, 1, s % 3 ? '#3f8f6a' : '#5fb07e');
      });
      ellipse(g, -92, -29, 10, 5, '#8a8580'); ellipse(g, -86, -32, 7, 4, '#a6a09a'); ellipse(g, 92, -29, 10, 5, '#8a8580'); ellipse(g, 85, -32, 7, 4, '#a6a09a');
      [[-70, '#f08fa6'], [-58, '#f6b26b'], [64, '#f08fa6'], [78, '#f6b26b']].forEach(function (c) {
        rect(g, c[0], -34, 2, 6, c[1]); rect(g, c[0] - 3, -36, 3, 2, c[1]); rect(g, c[0] + 2, -36, 3, 2, c[1]); rect(g, c[0] - 3, -31, 3, 2, c[1]); rect(g, c[0] + 2, -31, 3, 2, c[1]);
      });
      // 유리 반사광
      rect(g, -134, -148, 2, 116, 'rgba(255,255,255,.26)'); rect(g, -129, -144, 1, 46, 'rgba(255,255,255,.16)');
      rect(g, 132, -148, 2, 116, 'rgba(255,255,255,.14)');
      // 물고기 칸마다 은은한 물빛 원 (10칸 × 4줄 · 칸 27.2×29.5px — 2026-12-28 ?v=20261228i MUSEUM_FISH_GRID와 같은 자리)
      //    물 영역(수면 78 ~ 모래 윗선 196)을 4줄이 꽉 채우도록 물빛 원도 칸 정중앙에 맞췄습니다 (sprite 원점 기준 t = -149.25)
      for (let c = 0; c < 10; c++) for (let r = 0; r < 4; r++) {
        const cx = -136 + (c + 0.5) * 27.2, cy = -149.25 + (r + 0.5) * 29.5;
        ellipse(g, cx, cy, 11, 9.5, 'rgba(255,255,255,.035)');
      }
      rect(g, -136, -150, 272, 1, 'rgba(6,28,44,.4)'); rect(g, -136, -27, 272, 1, 'rgba(6,28,44,.5)');
      rect(g, -136, -150, 1, 124, 'rgba(6,28,44,.4)'); rect(g, 135, -150, 1, 124, 'rgba(6,28,44,.4)');
    }, 4);
  }

  function museumLog() {
    return sprite('museum_log', 84, 44, function (g) {
      ellipse(g, 0, -1, 36, 4, 'rgba(40,36,28,.22)');
      ellipse(g, 0, -8, 36, 8, '#8a6a48'); ellipse(g, 0, -11, 34, 7, '#6aa862'); ellipse(g, -8, -13, 20, 4, '#84c274');
      rect(g, -28, -22, 52, 12, '#8a5f3a'); rect(g, -28, -22, 52, 2, '#b07d4f'); rect(g, -28, -12, 52, 2, '#5f3f26');
      ellipse(g, 24, -16, 5, 6, '#6b4828'); ellipse(g, 24, -16, 3, 4, '#c9a070'); ellipse(g, 24, -16, 1.4, 2, '#8a5f3a');
      ellipse(g, -28, -16, 4, 6, '#6b4828');
      ellipse(g, -12, -23, 9, 2.4, '#7fbb6e'); ellipse(g, 4, -22, 6, 2, '#93cf80');
      rect(g, -2, -28, 2, 5, '#f4efe4'); ellipse(g, -1, -29, 3, 1.6, '#e07a5f');
      rect(g, 12, -26, 2, 4, '#f4efe4'); ellipse(g, 13, -27, 2.6, 1.4, '#f2b84b');
      rect(g, -20, -27, 1, 4, '#4f8a5c'); rect(g, -18, -28, 1, 5, '#6cbb6e'); rect(g, 26, -22, 1, 4, '#4f8a5c');
      rect(g, -33, -24, 2, 4, '#5fa85c'); rect(g, 32, -22, 2, 4, '#5fa85c');
      rect(g, 8, -36, 2, 1, '#f2d27c'); rect(g, 10, -37, 2, 2, '#f6b26b'); rect(g, 7, -37, 1, 2, '#f6b26b');
    }, 4);
  }

  function museumPlantPot() {
    return sprite('museum_plantpot', 30, 54, function (g) {
      ellipse(g, 0, -0.5, 12, 3, 'rgba(40,36,28,.22)');
      poly(g, [[-11, -16], [11, -16], [8, -1], [-8, -1]], '#c98a5c'); rect(g, -12, -19, 24, 4, '#e0a878'); rect(g, -12, -19, 24, 1, '#f2c79c');
      rect(g, 4, -16, 6, 15, '#ad734a'); rect(g, -8, -5, 16, 1, '#9c6540');
      [[0, -30, 11, 9, '#4f9c58'], [-9, -27, 8, 6, '#63b16a'], [9, -27, 8, 6, '#63b16a'], [0, -40, 8, 8, '#77c477']].forEach(function (l) {
        ellipse(g, l[0], l[1], l[2], l[3], l[4]);
      });
      rect(g, -1, -38, 2, 22, '#3f7a48');
      rect(g, -6, -35, 1, 8, '#3f7a48'); rect(g, 5, -35, 1, 8, '#3f7a48');
      rect(g, -4, -30, 2, 1, '#a6e0a0'); rect(g, 2, -38, 2, 1, '#a6e0a0');
    }, 4);
  }

  function museumWateringCan() {
    return sprite('museum_wateringcan', 24, 20, function (g) {
      ellipse(g, 0, -0.5, 8, 2, 'rgba(40,36,28,.2)');
      rect(g, -6, -11, 11, 9, '#7fa8b2'); rect(g, -6, -11, 11, 2, '#a9cdd4'); rect(g, -6, -3, 11, 1, '#5f858f');
      rect(g, -3, -14, 5, 3, '#7fa8b2'); rect(g, -3, -14, 5, 1, '#a9cdd4');
      rect(g, 5, -9, 6, 2, '#7fa8b2'); ellipse(g, 11, -10, 2, 3, '#5f858f');
      rect(g, -8, -9, 2, 5, '#5f858f');
      rect(g, 9, -12, 1, 1, '#d9f2fa'); rect(g, 12, -13, 1, 1, '#d9f2fa');
    }, 4);
  }

  function museumBench() {
    return sprite('museum_bench', 50, 26, function (g) {
      ellipse(g, 0, -0.5, 22, 3, 'rgba(40,36,28,.22)');
      rect(g, -22, -14, 44, 4, '#8a6444'); rect(g, -22, -14, 44, 1, '#b38863');
      rect(g, -22, -9, 44, 3, '#7a5638');
      rect(g, -22, -5, 44, 4, '#b43b42'); rect(g, -22, -5, 44, 1, '#d85a5a');
      rect(g, -20, -1, 4, 1, '#5f432c'); rect(g, 16, -1, 4, 1, '#5f432c');
      rect(g, -23, -10, 3, 9, '#6b4a30'); rect(g, 20, -10, 3, 9, '#6b4a30');
    }, 4);
  }

  /* ------------------------------------------------------------ 🏛️ 박물관 4관 컨셉 리뉴얼 소품 (2026-12-28 ?v=20261228a) */
  //  · 로비: 금테 기증 현황판(MUSEUM 헤더+진행 막대)·금장 스탠션·대리석/황동 플로어 램프
  //  · 식물 온실: 행잉 덩굴 화분·과일/작물 원목 화단·버섯/희귀 이끼 돌 화단·산호/조개 모래 수반·석조 분수·가드닝 선반
  //  · 수족관: 해수 유리 램프·나비 표본 액자·원목 탐구 책상·원목 스탠드 조명 (해파리 조명·고래/상어 모빌은 game.js가 동적 그림)
  function museumStatusBoard() {
    // 🏛️ 로비 중앙 벽면 기증 현황판 (100×54 · 아래 끝 +4) — MUSEUM 헤더·구분선·진행 막대 홈까지, 한글 글씨는 game.js가 그림
    return sprite('museum_statusboard', 100, 54, function (g) {
      // 바깥 나무 액자 테두리
      rect(g, -50, -50, 100, 48, '#5b3f2a');
      rect(g, -50, -50, 100, 2, '#8a6444');
      rect(g, -50, -4, 100, 2, '#3c281a');
      rect(g, -50, -50, 2, 48, '#7a5638');
      rect(g, 48, -50, 2, 48, '#3c281a');
      // 금 테두리
      rect(g, -48, -47, 96, 1, '#e2c067');
      rect(g, -48, -5, 96, 1, '#e2c067');
      rect(g, -48, -47, 1, 42, '#e2c067');
      rect(g, 47, -47, 1, 42, '#e2c067');
      // 짙은 청록 판
      rect(g, -47, -46, 94, 40, '#123c40');
      rect(g, -47, -46, 94, 1, '#2b6a6c');
      rect(g, -47, -7, 94, 1, 'rgba(10,36,39,.8)');
      // 꼭짓점 금장 못
      rect(g, -49, -49, 2, 2, '#f2d27c'); rect(g, 47, -49, 2, 2, '#f2d27c');
      rect(g, -49, -3, 2, 2, '#f2d27c'); rect(g, 47, -3, 2, 2, '#f2d27c');
      // MUSEUM 픽셀 글씨 + 양옆 점 장식
      pixelText(g, 'MUSEUM', -22, -44, 2, '#f2d27c');
      rect(g, -32, -40, 2, 2, '#e2c067'); rect(g, 30, -40, 2, 2, '#e2c067');
      // 구분선
      rect(g, -40, -34, 80, 1, 'rgba(226,192,103,.55)');
      // 진행 막대 홈 (금빛 채움은 game.js가 그림)
      rect(g, -40, -10, 80, 3, '#0a2427');
      rect(g, -40, -10, 80, 1, 'rgba(226,192,103,.35)');
    }, 4);
  }

  function museumDonorBoard() {
    // 🏆 2026-12-31(?v=20261231s) 로비 남동쪽 코너 「명예의 전당」 현판 — 금테·버건디 벨벳 액자 + 작은 황금 트로피·월계관 + 원목 받침 (64×74 · 아래 끝 +4)
    //    · 스프라이트 안에 금빛 점선 테두리·트로피·월계관·'HALL OF FAME' 픽셀 글씨까지, 한글 「명예의 전당」 제목은 game.js drawMuseumBack이 그림 (로컬 y -28)
    return sprite('museum_donor_board', 64, 74, function (g) {
      const wood = '#3b2416', woodHi = '#5e3b22', woodLo = '#27170e';
      const gold = '#e2c067', goldHi = '#f8e6a6', goldLo = '#b08a36', goldDk = '#7a571f';
      const velvet = '#5a1d29', velvetHi = '#7a2b38', velvetLo = '#3d121b', velvetDk = '#280a11';
      const leaf = '#a9c46c', leafHi = '#cfe08e', leafLo = '#6f8f47';
      // 바닥 그림자
      ellipse(g, 0, -1, 25, 4.2, 'rgba(40,36,28,.28)');
      // 원목 받침대 (아래 2단) + 황동 발·명패
      rect(g, -23, -12, 46, 8, wood); rect(g, -23, -12, 46, 2, woodHi); rect(g, -23, -6, 46, 2, woodLo);
      rect(g, -26, -9, 4, 7, goldLo); rect(g, -26, -9, 4, 1, gold); rect(g, -26, -3, 4, 1, goldDk);
      rect(g, 22, -9, 4, 7, goldLo); rect(g, 22, -9, 4, 1, gold); rect(g, 22, -3, 4, 1, goldDk);
      rect(g, -15, -10, 30, 4, '#e9d79a'); rect(g, -15, -10, 30, 1, '#fff3c4'); rect(g, -15, -7, 30, 1, '#c9a95a');
      rect(g, -4, -9, 8, 2, '#8a6a2a');
      // 액자 테두리 (딥우드 2px + 금장 1px)
      rect(g, -30, -68, 60, 57, wood);
      rect(g, -30, -68, 60, 2, woodHi); rect(g, -30, -13, 60, 2, woodLo);
      rect(g, -30, -68, 2, 57, woodHi); rect(g, 28, -68, 2, 57, woodLo);
      rect(g, -29, -66, 58, 1, gold); rect(g, -29, -13, 58, 1, goldLo);
      rect(g, -29, -66, 1, 54, gold); rect(g, 28, -66, 1, 54, gold);
      // 꼭짓점 금장 못
      rect(g, -30, -68, 3, 3, goldHi); rect(g, 27, -68, 3, 3, goldHi); rect(g, -30, -16, 3, 3, gold); rect(g, 27, -16, 3, 3, gold);
      // 액자 꼭대기 작은 왕관 장식 (위쪽 2px)
      rect(g, -6, -70, 12, 2, gold); rect(g, -6, -70, 3, 2, goldHi); rect(g, 3, -70, 3, 2, goldHi); rect(g, -1, -70, 2, 2, '#fff6cf');
      // 버건디 벨벳 판 (안쪽 테두리 짙은 선 + 위쪽 하이라이트 + 옆면 음영)
      rect(g, -26, -64, 52, 49, velvetDk);
      rect(g, -25, -63, 50, 47, velvet);
      rect(g, -25, -63, 50, 2, velvetHi); rect(g, -25, -18, 50, 2, velvetLo);
      rect(g, -25, -63, 2, 47, velvetHi); rect(g, 23, -63, 2, 47, velvetLo);
      rect(g, -18, -56, 1, 34, 'rgba(255,220,180,.07)');
      rect(g, 18, -56, 1, 34, 'rgba(0,0,0,.12)');
      // 안쪽 금빛 점선 (위·아래)
      for (let x = -21; x <= 19; x += 4) { rect(g, x, -60, 2, 1, 'rgba(226,192,103,.55)'); rect(g, x, -20, 2, 1, 'rgba(226,192,103,.45)'); }
      // 작은 황금 트로피 (가운데 · y -58 ~ -47)
      rect(g, -5, -58, 10, 1, goldHi);            // 컵 아가리
      rect(g, -4, -57, 8, 4, gold);               // 컵 몸통
      rect(g, -3, -56, 2, 2, goldHi);             // 하이라이트
      rect(g, 2, -56, 2, 1, goldLo); rect(g, 2, -55, 1, 2, goldLo);
      rect(g, -7, -57, 1, 1, gold); rect(g, -7, -56, 1, 2, goldLo); rect(g, -6, -54, 1, 1, goldLo);   // 왼 손잡이
      rect(g, 6, -57, 1, 1, gold); rect(g, 6, -56, 1, 2, goldLo); rect(g, 5, -54, 1, 1, goldLo);      // 오른 손잡이
      rect(g, -3, -53, 6, 1, goldLo);             // 컵 바닥 곡선
      rect(g, -1, -52, 2, 2, goldLo);             // 기둥
      rect(g, -3, -50, 6, 1, gold); rect(g, -4, -49, 8, 1, goldLo);   // 받침
      rect(g, -4, -49, 3, 1, gold); rect(g, -3, -50, 2, 1, goldHi);
      // 양옆 작은 월계관 잎 (금빛 잎사귀)
      rect(g, -13, -55, 4, 1, leaf); rect(g, -11, -57, 3, 1, leafHi); rect(g, -9, -53, 4, 1, leaf); rect(g, -10, -51, 2, 1, leafLo);
      rect(g, 9, -55, 4, 1, leaf); rect(g, 8, -57, 3, 1, leafHi); rect(g, 5, -53, 4, 1, leaf); rect(g, 8, -51, 2, 1, leafLo);
      rect(g, -8, -58, 1, 1, gold); rect(g, 7, -58, 1, 1, gold);
      // 'HALL OF FAME' 픽셀 글씨 (y -46 ~ -42 · 가운데)
      pixelText(g, 'HALL OF FAME', -23, -46, 1, '#f2d27c');
      // 구분선 + 가운데 작은 금빛 다이아몬드
      rect(g, -20, -38, 17, 1, 'rgba(226,192,103,.6)'); rect(g, 3, -38, 17, 1, 'rgba(226,192,103,.6)');
      rect(g, -1, -40, 2, 2, goldHi); rect(g, -2, -39, 4, 1, gold); rect(g, -1, -38, 2, 2, goldLo);
      // 아래쪽 작은 월계 잎 장식 (한글 제목 아래 · y -21 ~ -19)
      rect(g, -10, -22, 3, 1, leaf); rect(g, -7, -21, 2, 1, leafLo); rect(g, 7, -22, 3, 1, leaf); rect(g, 5, -21, 2, 1, leafLo);
      rect(g, -1, -23, 2, 2, goldHi); rect(g, -2, -22, 4, 1, gold);
    }, 4);
  }

  function museumWallPlaque() {
    // 전시관 상단 벽면에 붙는 작은 금테 현판 (92×32) — 「식물 온실 9/20종」 글씨는 game.js가 그림
    //    2026-12-28(?v=20261228b): 안쪽 패널 16 → 20px로 높여 숫자가 아래 금테 선에 닿지 않게 위아래 여백을 맞췄습니다
    return sprite('museum_wallplaque', 92, 32, function (g) {
      rect(g, -44, -28, 88, 24, '#5b3f2a');
      rect(g, -44, -28, 88, 1, '#8a6444');
      rect(g, -44, -5, 88, 1, '#3c281a');
      rect(g, -42, -26, 84, 20, '#123c40');
      rect(g, -43, -27, 86, 1, '#e2c067');
      rect(g, -43, -6, 86, 1, '#e2c067');
      rect(g, -43, -27, 1, 22, '#e2c067');
      rect(g, 42, -27, 1, 22, '#e2c067');
      rect(g, -45, -27, 2, 2, '#f2d27c'); rect(g, 43, -27, 2, 2, '#f2d27c');
      rect(g, -45, -5, 2, 2, '#f2d27c'); rect(g, 43, -5, 2, 2, '#f2d27c');
      // 아래쪽 나무 받침 + 금장 고리
      rect(g, -14, -4, 28, 3, '#5b3f2a'); rect(g, -14, -4, 28, 1, '#8a6444');
      rect(g, -2, -1, 4, 3, '#e2c067');
    }, 4);
  }

  function museumStanchion() {
    // 💂 금장 벨벳 스탠션 기둥 (12×30) — 황동 원판 밑동·기둥·꼭대기 금구슬 (벨벳 줄은 game.js가 그림)
    return sprite('museum_stanchion', 12, 30, function (g) {
      ellipse(g, 0, -0.5, 5.2, 2.0, 'rgba(40,36,28,.26)');
      ellipse(g, 0, -2, 4.6, 1.8, '#a97a2a');
      ellipse(g, 0, -3, 4.2, 1.5, '#e2c067');
      rect(g, -1.5, -4, 3, 2, '#c9a230');
      rect(g, -1, -22, 2, 18, '#c9a230');
      rect(g, -1, -22, 1, 18, '#f2d27c');
      rect(g, 0.5, -22, 0.5, 18, '#8a6a2a');
      ellipse(g, 0, -24, 2.6, 2.6, '#c9a230');
      ellipse(g, -0.6, -25, 1.8, 1.6, '#f2d27c');
      rect(g, -2.4, -22, 4.8, 1, '#a97a2a');
    }, 4);
  }

  function museumFloorLamp() {
    // 🕯️ 로비 대리석·황동 플로어 램프 (28×58) — 따뜻한 빛 번짐은 game.js drawMuseumLampGlows
    return sprite('museum_floorlamp', 28, 58, function (g) {
      ellipse(g, 0, -0.5, 10, 3.2, 'rgba(40,36,28,.26)');
      // 대리석 받침 (아이보리 + 회색 결)
      rect(g, -8, -10, 16, 10, '#e6e0d2');
      rect(g, -8, -10, 16, 2, '#f5f1e6');
      rect(g, -8, -2, 16, 2, '#c9c2b2');
      rect(g, 3, -10, 5, 10, '#d3ccbc');
      line(g, -6, -7, -2, -4, 'rgba(150,150,150,.55)');
      line(g, 1, -6, 4, -3, 'rgba(150,150,150,.4)');
      // 황동 기둥
      rect(g, -1.5, -34, 3, 24, '#b88a2e');
      rect(g, -1.5, -34, 1.2, 24, '#f2d27c');
      rect(g, -3, -14, 6, 4, '#c9a230');
      rect(g, -3, -14, 6, 1, '#f2d27c');
      // 크림빛 갓 (원뿔대) + 금 띠
      poly(g, [[-11, -34], [11, -34], [8, -50], [-8, -50]], '#f5e6b8');
      poly(g, [[-11, -34], [0, -34], [0, -50], [-8, -50]], '#fbf0cd');
      rect(g, -12, -35, 24, 2, '#d8b566');
      rect(g, -9, -51, 18, 2, '#c9a230');
      rect(g, -9, -51, 18, 1, '#f2d27c');
      // 갓 안쪽 전구 빛
      rect(g, -4, -41, 8, 5, 'rgba(255,236,170,.78)');
      rect(g, -2, -39, 4, 4, 'rgba(255,250,220,.92)');
      rect(g, 0, -54, 2, 3, '#c9a230');
    }, 4);
  }

  function museumWoodLamp() {
    // 🪵 곤충관 원목 스탠드 조명 (22×34) — 원목 받침·기둥·크림 천 갓
    return sprite('museum_woodlamp', 22, 34, function (g) {
      ellipse(g, 0, -0.5, 8, 2.6, 'rgba(40,30,20,.26)');
      rect(g, -7, -6, 14, 6, '#8a5f3a');
      rect(g, -7, -6, 14, 2, '#b07d4f');
      rect(g, -7, -1, 14, 1, '#5f3f26');
      rect(g, -1.5, -19, 3, 13, '#a9794f');
      rect(g, -1.5, -19, 1.2, 13, '#caa070');
      poly(g, [[-8, -19], [8, -19], [6, -31], [-6, -31]], '#f2e2b2');
      poly(g, [[-8, -19], [0, -19], [0, -31], [-6, -31]], '#fbf0cd');
      rect(g, -9, -20, 18, 2, '#8a5f3a');
      rect(g, -7, -32, 14, 1, '#8a5f3a');
      rect(g, -3, -25, 6, 4, 'rgba(255,232,160,.8)');
      rect(g, -1, -24, 2, 3, 'rgba(255,248,214,.95)');
    }, 4);
  }

  function museumHangingPot() {
    // 🌿 유리벽 천장에 매달린 행잉 덩굴 화분 (26×48) — 테라코타 화분 + 늘어진 덩굴
    return sprite('museum_hangpot', 26, 48, function (g) {
      rect(g, -0.5, -44, 1, 14, '#8a6a48');
      rect(g, -4, -30, 8, 1, '#8a6a48');
      rect(g, -4, -30, 1, 3, '#8a6a48'); rect(g, 3, -30, 1, 3, '#8a6a48');
      // 테라코타 화분
      poly(g, [[-8, -27], [8, -27], [6, -15], [-6, -15]], '#c98a5c');
      rect(g, 3, -27, 5, 12, '#ad734a');
      rect(g, -9, -30, 18, 4, '#e0a878');
      rect(g, -9, -30, 18, 1, '#f2c79c');
      rect(g, -6, -16, 12, 1, '#9c6540');
      // 화분 속 잎
      ellipse(g, -3, -32, 4, 2.6, '#5fa85c'); ellipse(g, 3, -32, 4, 2.6, '#77bd68'); ellipse(g, 0, -34, 3, 2, '#8ad07a');
      // 늘어진 덩굴 3줄
      for (let i = 0; i < 3; i++) {
        const vx = -6 + i * 6, len = 14 + (i % 2) * 5;
        for (let k = 0; k < len; k++) {
          const sx = vx + Math.round(Math.sin(k * 0.55 + i * 1.7) * 1.8);
          rect(g, sx, -16 + k, 1, 1, k % 3 ? '#4f9c58' : '#77c477');
          if (k % 4 === 1) rect(g, sx + 1, -16 + k, 2, 1, '#6cbb6e');
          if (k % 5 === 3) rect(g, sx - 2, -16 + k, 2, 1, '#5aa862');
        }
      }
      // 작은 꽃 한 점
      rect(g, -7, -8, 2, 2, '#f7e9a0'); rect(g, 5, -5, 2, 2, '#f7a8b8');
    }, 4);
  }

  function museumBedCrop() {
    // 🍎 과일·작물 원목 화단 (112×60) — 둥근 원목 테두리 + 흙
    //    2026-12-28(?v=20261228b): 다른 화단과 같은 112×60 크기로 맞췄습니다 (정수 좌표 도트)
    return sprite('museum_bed:crop', 112, 64, function (g) {
      ellipse(g, 0, 1, 54, 4.4, 'rgba(40,64,36,.22)');
      // 원목 테두리 (계단식 둥근 모서리)
      rect(g, -52, -60, 104, 60, '#8a5f3a');
      rect(g, -56, -55, 112, 51, '#8a5f3a');
      rect(g, -54, -58, 108, 56, '#8a5f3a');
      rect(g, 52, -55, 4, 51, '#6b4a30');
      rect(g, -52, -3, 104, 3, '#6b4a30');
      rect(g, -52, -60, 104, 2, '#b9885c');
      rect(g, -56, -55, 112, 2, '#b9885c');
      rect(g, -56, -55, 2, 51, '#a97c55');
      // 안쪽 짙은 테두리
      rect(g, -49, -57, 98, 53, '#5f3f26');
      rect(g, -52, -53, 104, 45, '#5f3f26');
      // 흙
      rect(g, -47, -56, 94, 50, '#6b4f37');
      rect(g, -50, -53, 100, 45, '#6b4f37');
      rect(g, -45, -56, 90, 2, '#856648');
      rect(g, -45, -10, 90, 3, '#5a4029');
      for (let i = 0; i < 34; i++) {
        const px = -42 + Math.floor(hash2(i, 1, 9) * 84), py = -51 + Math.floor(hash2(i, 2, 9) * 40);
        rect(g, px, py, 1 + (i % 3 === 0 ? 1 : 0), 1, i % 2 ? '#7c5c40' : '#5a402b');
      }
      // 흙 속 작은 새싹·조약돌
      [[-32, -51], [20, -37], [41, -13], [-9, -12]].forEach(function (p) {
        rect(g, p[0], p[1], 2, 2, '#7fb86c'); rect(g, p[0] + 1, p[1] - 2, 1, 2, '#5fa85c');
      });
      [[-40, -19], [34, -51], [-2, -53]].forEach(function (p) { ellipse(g, p[0], p[1], 2.4, 1.4, '#8a7a66'); });
      // 모서리 금장 못
      rect(g, -54, -58, 2, 2, '#e2c067'); rect(g, 52, -58, 2, 2, '#e2c067');
      rect(g, -54, -4, 2, 2, '#e2c067'); rect(g, 52, -4, 2, 2, '#e2c067');
    }, 4);
  }

  function museumBedMoss() {
    // 🍄 버섯·희귀 식물 이끼/돌 화단 (112×60) — 젖은 짙은 돌 테두리 + 초록 이끼
    //    2026-12-28(?v=20261228b): 128×72 → 112×60으로 줄여(정수 좌표 도트) 화단 사이 통로와 오른쪽 가장자리를 뚫었습니다
    return sprite('museum_bed:moss', 112, 64, function (g) {
      ellipse(g, 0, 1, 54, 4.4, 'rgba(30,44,30,.26)');
      rect(g, -52, -60, 104, 60, '#5d6259');
      rect(g, -56, -55, 112, 51, '#5d6259');
      rect(g, -54, -58, 108, 56, '#5d6259');
      rect(g, 52, -55, 4, 51, '#43473f');
      rect(g, -52, -3, 104, 3, '#43473f');
      rect(g, -52, -60, 104, 2, '#7f857a');
      rect(g, -56, -55, 112, 2, '#7f857a');
      rect(g, -56, -55, 2, 51, '#6f756b');
      // 안쪽 어두운 홈
      rect(g, -49, -57, 98, 53, '#33362f');
      rect(g, -52, -53, 104, 45, '#33362f');
      // 이끼
      rect(g, -47, -56, 94, 50, '#4d6b47');
      rect(g, -50, -53, 100, 45, '#4d6b47');
      rect(g, -45, -56, 90, 2, '#64825a');
      rect(g, -45, -10, 90, 3, '#3c5638');
      for (let i = 0; i < 16; i++) {
        const px = -42 + hash2(i, 3, 11) * 84, py = -51 + hash2(i, 4, 11) * 38;
        ellipse(g, px, py, 5 + (i % 3) * 2, 2.2 + (i % 2), i % 3 === 0 ? '#587750' : (i % 3 === 1 ? '#44603f' : '#5f8054'));
      }
      // 작은 양치·버섯·발광 점 (전시 아이콘 뒤 배경 패턴)
      [[-33, -51], [30, -50], [43, -25], [-16, -24], [8, -51]].forEach(function (p) {
        rect(g, p[0], p[1], 1, 4, '#3c5638'); rect(g, p[0] - 1, p[1], 3, 1, '#7fb86c'); rect(g, p[0] - 2, p[1] + 1, 5, 1, '#5f8f5a');
      });
      [[-23, -30], [16, -35], [36, -53], [-42, -44]].forEach(function (p, i) {
        rect(g, p[0], p[1], 1, 2, '#e6dcc2'); ellipse(g, p[0], p[1] - 1, 2, 1.2, i % 2 ? '#d97a5a' : '#e2a070');
      });
      for (let i = 0; i < 7; i++) {
        rect(g, Math.round(-40 + hash2(i, 5, 13) * 80), Math.round(-52 + hash2(i, 6, 13) * 42), 1, 1, 'rgba(196,240,160,.75)');
      }
      // 돌멩이
      [[-44, -54], [44, -30], [2, -28]].forEach(function (p) { ellipse(g, p[0], p[1], 3, 2, '#7a7f76'); ellipse(g, p[0] - 1, p[1] - 1, 1.6, 1, '#989e93'); });
      // 모서리 금장 못
      rect(g, -54, -58, 2, 2, '#e2c067'); rect(g, 52, -58, 2, 2, '#e2c067');
      rect(g, -54, -4, 2, 2, '#e2c067'); rect(g, 52, -4, 2, 2, '#e2c067');
    }, 4);
  }

  function museumBedSand() {
    // 🪸 산호·조개 모래 수반 (112×60) — 모래빛 돌 테두리 + 얕은 물
    //    2026-12-28(?v=20261228b): 128×72 → 112×60으로 줄여(정수 좌표 도트) 화단 사이 통로와 오른쪽 가장자리를 뚫었습니다
    return sprite('museum_bed:sand', 112, 64, function (g) {
      ellipse(g, 0, 1, 54, 4.4, 'rgba(30,40,30,.24)');
      rect(g, -52, -60, 104, 60, '#c9b892');
      rect(g, -56, -55, 112, 51, '#c9b892');
      rect(g, -54, -58, 108, 56, '#c9b892');
      rect(g, 52, -55, 4, 51, '#a99a76');
      rect(g, -52, -3, 104, 3, '#a99a76');
      rect(g, -52, -60, 104, 2, '#e6d8b4');
      rect(g, -56, -55, 112, 2, '#e6d8b4');
      rect(g, -56, -55, 2, 51, '#d8caa6');
      // 안쪽 홈
      rect(g, -49, -57, 98, 53, '#9c8c6a');
      rect(g, -52, -53, 104, 45, '#9c8c6a');
      // 얕은 물 (연한 하늘빛)
      rect(g, -47, -56, 94, 50, '#9ed9ea');
      rect(g, -50, -53, 100, 42, '#9ed9ea');
      rect(g, -45, -56, 90, 2, '#c4ecf6');
      rect(g, -45, -22, 90, 5, '#7cc3dc');
      // 물속 모래 바닥이 비치는 자리
      rect(g, -45, -19, 90, 9, '#e6d5a4');
      rect(g, -45, -19, 90, 2, '#f2e6c0');
      for (let i = 0; i < 12; i++) rect(g, -42 + i * 7 + (i % 2) * 2, -15 + (i % 2), 2, 1, i % 3 ? '#c9b384' : '#f2e8cc');
      // 잔물결
      for (let i = 0; i < 6; i++) rect(g, -40 + i * 14 + (i % 2) * 3, -45 + (i % 3) * 5, 5, 1, 'rgba(255,255,255,.45)');
      // 물가 가장자리 반짝 선
      rect(g, -45, -12, 90, 1, 'rgba(255,255,255,.55)');
      // 작은 조약돌
      [[-42, -11], [41, -10], [-40, -53]].forEach(function (p) { ellipse(g, p[0], p[1], 2.6, 1.6, '#8f8a7c'); ellipse(g, p[0] - 1, p[1] - 1, 1.4, 1, '#b0aa9a'); });
      // 모서리 금장 못
      rect(g, -54, -58, 2, 2, '#e2c067'); rect(g, 52, -58, 2, 2, '#e2c067');
      rect(g, -54, -4, 2, 2, '#e2c067'); rect(g, 52, -4, 2, 2, '#e2c067');
    }, 4);
  }

  function museumBedSign() {
    // 🪧 온실 화단 구역 푯말 (54×32) — 말뚝에 세운 작은 원목 판, #2b2320 1px 외곽선
    //    2026-12-28(?v=20261228b): 화단 위에 떠 있던 검은/반투명 라벨 대신 세우는 푯말
    //    구역 이름 글씨는 game.js drawMuseumBedSignLabel이 판 안쪽(로컬 y -16.5) 중앙에 그립니다
    return sprite('museum_bedsign', 54, 32, function (g) {
      ellipse(g, 0, 0.5, 9, 2.2, 'rgba(30,40,26,.24)');
      // 말뚝
      rect(g, -3, -10, 6, 11, '#2b2320');
      rect(g, -2, -9, 4, 9, '#b9885c');
      rect(g, -2, -9, 1, 9, '#d8a878');
      rect(g, 1, -9, 1, 9, '#8f623c');
      // 나무판 (외곽선 → 원목 테두리 → 크림 글씨판)
      rect(g, -24, -24, 48, 16, '#2b2320');
      rect(g, -23, -23, 46, 14, '#e2b97c');
      rect(g, -23, -23, 46, 1, '#f2cf99');
      rect(g, -23, -10, 46, 1, '#c08e58');
      rect(g, -21, -22, 42, 12, '#fbf0d2');
      rect(g, -21, -22, 42, 1, '#fffaf0');
      rect(g, -21, -11, 42, 1, '#ecd9b0');
      // 모서리 못
      rect(g, -22, -21, 1, 1, '#a9794f'); rect(g, 21, -21, 1, 1, '#a9794f');
      // 판 위 아기자기 포인트 — 작은 새싹 두 잎
      rect(g, -20, -26, 1, 2, '#4f9c58');
      rect(g, -22, -27, 2, 2, '#6cbb6e'); rect(g, -18, -27, 2, 2, '#8ad07a');
    }, 4);
  }

  function museumFountain() {
    // ⛲ 중앙 석조 분수 (60×46) — 둥근 돌 수반 물·가운데 돌 기둥·위 물그릇 (파문·물방울은 game.js가 그림)
    return sprite('museum_fountain', 60, 46, function (g) {
      ellipse(g, 0, 1, 28, 5, 'rgba(30,40,30,.26)');
      ellipse(g, 0, -4, 24, 7, '#b6ad99');
      rect(g, -20, -8, 40, 5, '#b6ad99');
      ellipse(g, 0, -12, 28, 12, '#a49b86');
      ellipse(g, 0, -18, 29, 12, '#dcd4c2');
      ellipse(g, 0, -18, 26, 10, '#c2b89f');
      ellipse(g, 0, -17, 24, 8.6, '#8fd0e4');
      ellipse(g, 0, -18, 21, 6.6, '#a9e0f0');
      ellipse(g, -6, -20, 8, 2.4, 'rgba(255,255,255,.45)');
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const rx = Math.round(Math.cos(a) * 26), ry = Math.round(-18 + Math.sin(a) * 10);
        rect(g, rx - 1, ry - 1, 2, 1, i % 2 ? '#f0e9d8' : '#a99f8a');
      }
      // 가운데 돌 기둥 + 작은 위 물그릇
      rect(g, -4, -30, 8, 13, '#c9c0ad'); rect(g, -4, -30, 2, 13, '#e6dfcf'); rect(g, 2, -30, 2, 13, '#a69c88');
      rect(g, -6, -31, 12, 3, '#b6ad99');
      ellipse(g, 0, -32, 9, 4.4, '#dcd4c2');
      ellipse(g, 0, -33, 7, 3.0, '#a9e0f0');
      ellipse(g, -1.5, -33.5, 3, 1.2, 'rgba(255,255,255,.6)');
      rect(g, -1, -37, 2, 4, '#c9c0ad');
      rect(g, -2, -38, 4, 2, '#e6dfcf');
    }, 4);
  }

  function museumGardenShelf() {
    // 🪴 식물 온실 구석 작은 원목 가드닝 선반 (84×38) — 테라코타 화분·물뿌리개·모종삽
    return sprite('museum_gardenshelf', 84, 38, function (g) {
      ellipse(g, 0, 0.5, 38, 4, 'rgba(40,36,28,.24)');
      rect(g, -38, -10, 76, 4, '#d9b98c'); rect(g, -38, -10, 76, 1, '#eed3ab'); rect(g, -38, -7, 76, 1, '#a9794f');
      rect(g, -36, -6, 4, 6, '#8a6444'); rect(g, 32, -6, 4, 6, '#8a6444');
      rect(g, -34, -3, 68, 2, '#a9794f');
      // 테라코타 화분 3개
      [[-24, 7], [-10, 9], [4, 7]].forEach(function (p, i) {
        const px = p[0], ph = p[1];
        poly(g, [[px - 5, -10 - ph], [px + 5, -10 - ph], [px + 4, -10], [px - 4, -10]], '#c98a5c');
        rect(g, px - 6, -12 - ph, 12, 2, '#e0a878');
        if (i !== 1) { ellipse(g, px, -14 - ph, 4, 3, '#5fa85c'); ellipse(g, px + 2, -16 - ph, 3, 2, '#77bd68'); rect(g, px, -19 - ph, 2, 5, '#4f9c58'); }
        else { ellipse(g, px, -20, 3.6, 2.6, '#77c477'); rect(g, px - 1, -25, 2, 6, '#4f9c58'); }
      });
      // 물뿌리개
      rect(g, 16, -22, 12, 9, '#7fa8b2'); rect(g, 16, -22, 12, 2, '#a9cdd4'); rect(g, 16, -14, 12, 1, '#5f858f');
      rect(g, 19, -26, 5, 4, '#7fa8b2'); rect(g, 19, -26, 5, 1, '#a9cdd4');
      rect(g, 28, -20, 6, 2, '#7fa8b2'); ellipse(g, 35, -21, 2, 3, '#5f858f');
      rect(g, 14, -20, 2, 6, '#5f858f');
      // 모종삽
      rect(g, 28, -13, 8, 2, '#c9a070'); rect(g, 34, -15, 5, 5, '#b8b8c0');
      rect(g, -30, -14, 2, 4, '#8a6444'); rect(g, -33, -19, 8, 5, '#6f9a5a');
    }, 4);
  }

  function museumCoralLamp() {
    // 🪸 산호·해수 유리 램프 (30×44) — 산호 바위 받침 위 둥근 해수 유리 돔 (빛무리는 game.js)
    return sprite('museum_corallamp', 30, 44, function (g) {
      ellipse(g, 0, 1, 13, 3.2, 'rgba(8,20,30,.4)');
      ellipse(g, 0, -3, 11, 5, '#3f5568'); ellipse(g, -2, -5, 8, 3.6, '#56708a');
      [[-8, -10, -9, -20, '#f08fa6'], [-5, -8, -6, -17, '#f6b26b'], [7, -9, 8, -19, '#f08fa6'], [4, -7, 5, -15, '#f6b26b']].forEach(function (c, i) {
        line(g, c[0], c[1], c[2], c[3], c[4]);
        rect(g, c[2] - 1, c[3] - 1, 3, 2, c[4]);
        rect(g, c[2] + (i % 2 ? -3 : 1), c[3] + 3, 3, 2, c[4]);
      });
      // 해수 유리 돔 램프
      ellipse(g, 0, -22, 10, 10, '#1f4f66');
      ellipse(g, 0, -22, 8.4, 8.4, 'rgba(140,230,246,.85)');
      ellipse(g, 0, -22, 5.2, 5.2, 'rgba(214,248,255,.9)');
      ellipse(g, -3, -26, 2.6, 2, 'rgba(255,255,255,.75)');
      rect(g, -7, -13, 14, 3, '#c9a230'); rect(g, -7, -13, 14, 1, '#f2d27c');
      rect(g, -2, -34, 4, 3, '#c9a230'); rect(g, -1, -36, 2, 2, '#f2d27c');
    }, 4);
  }

  function museumButterflyFrame() {
    // 🦋 곤충관 벽면 원목 나비 표본 액자 (48×38) — 크림 마운트 판 위 나비 표본 2마리
    return sprite('museum_butterflyframe', 48, 38, function (g) {
      rect(g, -22, -34, 44, 34, '#5f432c');
      rect(g, -22, -34, 44, 2, '#8a6444');
      rect(g, -22, -2, 44, 2, '#3c281a');
      rect(g, -22, -34, 2, 34, '#7a5638');
      rect(g, 20, -34, 2, 34, '#3c281a');
      rect(g, -18, -30, 36, 25, '#f7efd9');
      rect(g, -18, -30, 36, 1, '#fffaf0');
      rect(g, -18, -6, 36, 1, '#d8c8a4');
      rect(g, -8, -8, 16, 3, '#e2d3b3');
      function pinButterfly(cx, cy, wing, spot) {
        rect(g, cx - 0.5, cy - 3, 1, 7, '#3a2c22');
        ellipse(g, cx - 4, cy - 2, 3.6, 2.8, wing);
        ellipse(g, cx + 4, cy - 2, 3.6, 2.8, wing);
        ellipse(g, cx - 3, cy + 2, 2.6, 2.2, wing);
        ellipse(g, cx + 3, cy + 2, 2.6, 2.2, wing);
        rect(g, cx - 5, cy - 2, 1, 1, spot); rect(g, cx + 4, cy - 2, 1, 1, spot);
        rect(g, cx - 4, cy + 2, 1, 1, spot); rect(g, cx + 3, cy + 2, 1, 1, spot);
        rect(g, cx - 2, cy - 5, 1, 2, '#3a2c22'); rect(g, cx + 1, cy - 5, 1, 2, '#3a2c22');
      }
      pinButterfly(-8, -19, '#ee9a3a', '#5a3416');
      pinButterfly(8, -19, '#6fb8e8', '#2f5f8a');
      rect(g, -17, -29, 2, 10, 'rgba(255,255,255,.35)');
    }, 4);
  }

  function museumStudyDesk() {
    // 🔍 곤충관 원목 탐구 책상 (68×32) — 관찰 노트·돋보기·표본병
    return sprite('museum_studydesk', 68, 32, function (g) {
      ellipse(g, 0, 0.5, 31, 3.6, 'rgba(40,30,20,.26)');
      rect(g, -32, -18, 64, 4, '#b98a5c'); rect(g, -32, -18, 64, 1, '#d9b98c'); rect(g, -32, -15, 64, 1, '#8a6444');
      rect(g, -29, -14, 58, 12, '#a9794f'); rect(g, -29, -14, 58, 2, '#bd9166');
      rect(g, -29, -3, 58, 3, '#7a5638');
      [-22, 0, 22].forEach(function (cx) { rect(g, cx - 9, -12, 18, 7, '#96693f'); rect(g, cx - 9, -12, 18, 1, '#b98a5c'); rect(g, cx - 2, -9, 4, 1, '#e2c067'); });
      // 관찰 노트 (펼친 공책)
      rect(g, -26, -24, 20, 8, '#fdf6e6'); rect(g, -26, -24, 10, 8, '#fffbf2');
      rect(g, -16, -24, 1, 8, '#b9a98a');
      for (let i = 0; i < 3; i++) { rect(g, -24, -22 + i * 2, 7, 1, '#c9b592'); rect(g, -14, -22 + i * 2, 6, 1, '#c9b592'); }
      // 돋보기
      ellipse(g, 8, -24, 6.2, 5.2, '#c9a230');
      ellipse(g, 8, -24, 4.4, 3.8, '#cfe9f4');
      ellipse(g, 6.5, -25.5, 1.8, 1.2, 'rgba(255,255,255,.85)');
      line(g, 12, -20, 17, -14, '#8a5f3a'); line(g, 13, -20, 18, -14, '#5f3f26');
      // 표본병·핀셋
      rect(g, 20, -27, 3, 9, '#bcd7dc'); rect(g, 20, -27, 3, 2, '#8fb2b8'); rect(g, 21, -30, 1, 3, '#c9a230');
      rect(g, 24, -22, 6, 2, '#8a6444');
    }, 4);
  }

  function museumMobileShape(v) {
    // 🐋 고래·상어 모빌 실루엣 — 위쪽(0)에 와이어를 매다는 기준점을 둡니다 (anchorY = 높이)
    if (v === 'shark') {
      return sprite('museum_mobile:shark', 34, 15, function (g) {
        poly(g, [[-17, 8], [-10, 5], [-3, 4], [5, 5], [8, 7], [8, 9], [4, 11], [-4, 11], [-10, 10]], '#8da6bf');
        ellipse(g, -3, 8, 10, 3.6, '#8da6bf');
        poly(g, [[-2, 4], [1, 1], [4, 4]], '#7a93ad');
        poly(g, [[1, 1], [3, 4], [4, 4]], '#9db6cf');
        poly(g, [[-5, 10], [-9, 14], [-2, 11]], '#7a93ad');
        poly(g, [[4, 10], [6, 13], [1, 11]], '#7a93ad');
        poly(g, [[8, 8], [14, 2], [12, 7]], '#7a93ad');
        poly(g, [[8, 8], [15, 13], [12, 9]], '#7a93ad');
        rect(g, -12, 10, 17, 1, 'rgba(230,244,252,.6)');
        rect(g, -13, 7, 1, 1, '#22303f');
        rect(g, -9, 7, 1, 3, 'rgba(60,84,110,.55)');
        rect(g, -8, 7, 1, 3, 'rgba(60,84,110,.4)');
      }, 15);
    }
    return sprite('museum_mobile:whale', 40, 17, function (g) {
      // 혹등고래 — 둥근 머리(왼쪽)·긴 가슴지느러미·꼬리 (오른쪽)
      ellipse(g, -3, 9, 14, 5.2, '#4f8fb8');
      ellipse(g, -1, 8.2, 11, 3.2, '#63a4cc');
      ellipse(g, -13, 9.4, 4.6, 4.4, '#4f8fb8');
      poly(g, [[9, 8], [16, 5], [14, 8], [17, 12], [10, 10]], '#4f8fb8');
      poly(g, [[15, 4], [18, 2], [16, 7]], '#63a4cc');
      poly(g, [[16, 12], [19, 14], [15, 10]], '#3f7da4');
      poly(g, [[3, 4], [5, 1.5], [7, 5]], '#3f7da4');
      poly(g, [[-6, 12], [-11, 16.5], [-1, 13]], '#3f7da4');
      poly(g, [[-8, 13], [-10, 16], [-4, 13]], '#6fb0d6');
      rect(g, -14, 12, 20, 1.6, 'rgba(210,236,248,.65)');
      for (let i = 0; i < 4; i++) rect(g, -12 + i * 5, 12, 1, 2, 'rgba(90,140,170,.55)');
      rect(g, -14, 8, 1.4, 1.4, '#1f3548');
      rect(g, -16, 2, 1.4, 1.4, 'rgba(200,238,252,.8)');
      rect(g, -18, 4, 1.2, 1.2, 'rgba(200,238,252,.55)');
    }, 17);
  }

  /* ------------------------------------------------------------------ ⛏️ 광물·깊은 광산·광차·박물관 광산존 (2026-12-29 ?v=20261229b) */
  // (1) 비밀 동굴 왼쪽 벽의 갱도 아치 입구 — 나무 지지대와 어두운 갱도, 안쪽 작은 랜턴 불빛
  function caveMineArch() {
    return sprite('cave_mine_arch', 48, 54, function (g) {
      ellipse(g, 0, -1, 20, 4, 'rgba(8,8,16,.4)');
      // 바위 아치 테두리
      ellipse(g, 0, -28, 22, 22, '#55535f');
      rect(g, -22, -28, 44, 25, '#55535f');
      ellipse(g, 0, -28, 18, 18, '#6c6a7c');
      rect(g, -18, -28, 36, 25, '#6c6a7c');
      // 윗면 돌 하이라이트 (도트 계단)
      rect(g, -10, -48, 20, 2, '#8a889c');
      rect(g, -16, -44, 12, 2, '#7a788c');
      rect(g, 4, -44, 12, 2, '#7a788c');
      // 갱도 안쪽 어둠
      ellipse(g, 0, -26, 13, 13, '#131218');
      rect(g, -13, -26, 26, 23, '#131218');
      // 멀리까지 이어지는 갱도 바닥과 작은 랜턴 불빛
      rect(g, -5, -18, 10, 15, '#1c1a22');
      rect(g, -2, -16, 4, 12, '#2a2420');
      rect(g, 0, -22, 1, 3, '#4a4038');
      rect(g, -1, -20, 3, 4, '#ffcf78');
      rect(g, -1, -20, 3, 1, '#fff0c0');
      // 나무 지지대 — 기둥 두 개 + 윗 들보 + 버팀목
      rect(g, -21, -40, 6, 40, '#7a5630'); rect(g, -21, -40, 2, 40, '#a07848'); rect(g, -16, -40, 1, 40, '#4f351d');
      rect(g, 15, -40, 6, 40, '#6b4a28'); rect(g, 15, -40, 2, 40, '#8f6a3e'); rect(g, 20, -40, 1, 40, '#4a321c');
      rect(g, -23, -44, 46, 6, '#8a6238'); rect(g, -23, -44, 46, 2, '#b08654'); rect(g, -23, -39, 46, 1, '#5f4124');
      poly(g, [[-15, -38], [-11, -38], [-4, -31], [-8, -31]], '#5f4124');
      poly(g, [[15, -38], [11, -38], [4, -31], [8, -31]], '#5f4124');
      // 못 머리
      rect(g, -19, -43, 2, 2, '#3a2c1c'); rect(g, 17, -43, 2, 2, '#3a2c1c');
      rect(g, -19, -18, 2, 2, '#3a2c1c'); rect(g, 17, -18, 2, 2, '#3a2c1c');
      // 입구 옆 자갈
      ellipse(g, -17, -3, 4, 2.2, '#45434f'); ellipse(g, 18, -2, 4, 2, '#45434f');
      // 갱도 안에서 밖으로 이어지는 레일 끝
      rect(g, -6, -7, 12, 1, '#8a909a'); rect(g, -6, -4, 12, 1, '#6f757f');
      rect(g, -4, -9, 2, 7, '#5a3e24'); rect(g, 2, -9, 2, 7, '#5a3e24');
    }, 4);
  }

  // (2) 가로 레일 — 나무 침목 다섯 개 위로 쇠 레일 두 줄 (동굴 입구·깊은 광산 출구)
  function caveRail() {
    return sprite('cave_rail', 72, 16, function (g) {
      for (let i = 0; i < 5; i++) {
        const x = -30 + i * 15;
        rect(g, x, -5, 5, 10, '#6b4a2a'); rect(g, x, -5, 5, 2, '#8f6a3e'); rect(g, x + 4, -3, 1, 8, '#4a321c');
      }
      rect(g, -36, -4, 72, 2, '#a8aeb8'); rect(g, -36, -4, 72, 1, '#d6dce4');
      rect(g, -36, 2, 72, 2, '#7f8792'); rect(g, -36, 2, 72, 1, '#9aa2ac');
      rect(g, -36, 4, 72, 1, 'rgba(8,8,12,.45)');
    }, 7);
  }

  // (3) 광차 — 나무 통 몸통에 쇠 테두리, 바퀴 두 개, 안에 반쯤 보이는 중립색 광석 조각
  function caveCart() {
    return sprite('cave_cart', 28, 26, function (g) {
      ellipse(g, 0, -1, 11, 2.8, 'rgba(8,8,12,.4)');
      [[-8, -4], [8, -4]].forEach(function (p) {
        ellipse(g, p[0], p[1], 4, 4, '#2f3138');
        ellipse(g, p[0], p[1], 2.4, 2.4, '#565a64');
        rect(g, p[0] - 1, p[1] - 1, 2, 2, '#9aa0aa');
      });
      poly(g, [[-13, -20], [13, -20], [10, -7], [-10, -7]], '#8a6238');
      poly(g, [[-11, -17], [11, -17], [9, -9], [-9, -9]], '#6b4a28');
      rect(g, -13, -21, 26, 3, '#b08654'); rect(g, -13, -21, 26, 1, '#d0a670');
      rect(g, -12, -14, 24, 2, '#565a64'); rect(g, -12, -14, 24, 1, '#8a909c');
      rect(g, -10, -9, 20, 2, '#44474f');
      [-9, -3, 3, 9].forEach(function (x) { rect(g, x, -14, 1, 1, '#c8ced8'); });
      poly(g, [[-5, -18], [-2, -22], [1, -18]], '#8fa0b4');
      poly(g, [[0, -18], [3, -21], [5, -18]], '#b8c4d2');
      rect(g, 2, -20, 1, 1, '#eef4fa');
      rect(g, -4, -20, 1, 1, '#e6eef6');
    }, 4);
  }

  // (4) 깊은 광산 나무 지지대(갱도 버팀목) — 좌우 기둥과 가로 들보, 대각 버팀목. lit=true면 들보 한가운데에 황동 랜턴을 매답니다
  function mineBeam(lit) {
    return sprite('mine_beam' + (lit ? ':lit' : ''), 60, 50, function (g) {
      ellipse(g, -23, -1, 6, 2.4, 'rgba(8,8,12,.34)');
      ellipse(g, 23, -1, 6, 2.4, 'rgba(8,8,12,.34)');
      rect(g, -26, -42, 6, 42, '#6b4a2a'); rect(g, -26, -42, 2, 42, '#93703e'); rect(g, -21, -42, 1, 42, '#452f1a');
      rect(g, 20, -42, 6, 42, '#5f4124'); rect(g, 20, -42, 2, 42, '#86643a'); rect(g, 25, -42, 1, 42, '#3d2a17');
      rect(g, -30, -48, 60, 7, '#7a5630'); rect(g, -30, -48, 60, 2, '#a47c4a'); rect(g, -30, -42, 60, 1, '#4a321c');
      poly(g, [[-21, -40], [-16, -40], [-6, -47], [-11, -47]], '#5f4124');
      poly(g, [[21, -40], [16, -40], [6, -47], [11, -47]], '#543a20');
      rect(g, -24, -46, 2, 2, '#2e2014'); rect(g, 22, -46, 2, 2, '#2e2014');
      rect(g, -24, -16, 2, 2, '#2e2014'); rect(g, 22, -16, 2, 2, '#2e2014');
      rect(g, -24, -30, 2, 3, 'rgba(92,120,78,.55)'); rect(g, 21, -24, 2, 2, 'rgba(92,120,78,.45)');
      if (lit) {
        // 들보 한가운데 사슬로 건 황동 랜턴 (공중에 뜬 랜턴 대신 갱목에 걸었습니다)
        rect(g, -1, -41, 2, 4, '#6a6a76'); rect(g, -2, -39, 4, 1, '#8a8a98');
        rect(g, -6, -38, 12, 2, '#4a4a54'); rect(g, -4, -40, 8, 2, '#5c5c68');
        rect(g, -5, -36, 10, 10, '#ffd27a'); rect(g, -5, -30, 10, 4, '#f2aa4c');
        rect(g, -5, -36, 10, 2, '#fff0b8'); rect(g, -1, -35, 2, 7, '#fff6dc');
        rect(g, -6, -36, 1, 10, '#7a5a2c'); rect(g, 5, -36, 1, 10, '#7a5a2c');
        rect(g, -6, -26, 12, 2, '#4a4a54'); rect(g, -2, -24, 4, 1, '#3a3a44');
        rect(g, 2, -44, 1, 1, 'rgba(255,220,150,.7)');
      }
    }, 4);
  }

  // (5) 매달린 따뜻한 랜턴 — 사슬에 매달린 유리 랜턴 (박물관 광산존과 옛 호환용 · 빛무리는 game.js가 일렁이게)
  function mineLantern() {
    return sprite('mine_lantern', 16, 30, function (g) {
      rect(g, 0, -27, 1, 8, '#6a6a76');
      rect(g, -1, -22, 3, 1, '#8a8a98');
      rect(g, -5, -19, 10, 2, '#4a4a54'); rect(g, -3, -21, 6, 2, '#5c5c68');
      rect(g, -4, -17, 8, 10, '#ffd27a'); rect(g, -4, -11, 8, 4, '#f2aa4c');
      rect(g, -4, -17, 8, 2, '#fff0b8'); rect(g, 0, -16, 2, 7, '#fff6dc');
      rect(g, -5, -17, 1, 10, '#7a5a2c'); rect(g, 4, -17, 1, 10, '#7a5a2c');
      rect(g, -5, -7, 10, 2, '#4a4a54'); rect(g, -2, -5, 4, 1, '#3a3a44');
      rect(g, 2, -25, 1, 1, 'rgba(255,220,150,.7)');
    }, 4);
  }

  /* ------------------------------------------------------------------ ⛏️ 깊은 광산 정통 탄광·폐광 리뉴얼 (2026-12-29 ?v=20261229h) */
  // (5a) 나무 기둥에 걸어 내린 황동 랜턴 — 공중에 떠 있던 랜턴 대신 갱목 기둥(발밑 고정)에 매답니다 (빛무리는 game.js)
  function mineLanternPost() {
    return sprite('mine_lantern_post', 26, 48, function (g) {
      ellipse(g, -4, -1, 7, 2.2, 'rgba(8,8,12,.36)');
      // 기둥 — 나무 결·밑동
      rect(g, -7, -34, 4, 34, '#6b4a2a'); rect(g, -7, -34, 1, 34, '#93703e'); rect(g, -4, -34, 1, 34, '#452f1a');
      rect(g, -8, -36, 6, 2, '#4a321c'); rect(g, -8, -3, 6, 3, '#3d2a17');
      rect(g, -7, -18, 2, 3, 'rgba(92,120,78,.5)'); rect(g, -5, -26, 1, 2, 'rgba(40,26,14,.5)');
      // 팔걸이 나무 + 버팀목
      rect(g, -3, -33, 10, 2, '#5f4124'); rect(g, -3, -33, 10, 1, '#8a6238');
      poly(g, [[-3, -24], [1, -31], [3, -31], [-1, -24]], '#4f351d');
      // 사슬 + 황동 랜턴
      rect(g, 3, -31, 1, 4, '#6a6a76'); rect(g, 2, -29, 3, 1, '#8a8a98');
      rect(g, 0, -27, 8, 2, '#4a4a54'); rect(g, 1, -28, 6, 1, '#5c5c68');
      rect(g, 1, -25, 6, 8, '#ffd27a'); rect(g, 1, -19, 6, 2, '#f2aa4c');
      rect(g, 1, -25, 6, 2, '#fff0b8'); rect(g, 3, -24, 2, 6, '#fff6dc');
      rect(g, 0, -25, 1, 8, '#7a5a2c'); rect(g, 7, -25, 1, 8, '#7a5a2c');
      rect(g, 0, -17, 8, 2, '#4a4a54'); rect(g, 2, -15, 4, 1, '#3a3a44');
      rect(g, 5, -29, 1, 1, 'rgba(255,220,150,.7)');
    }, 4);
  }

  // (5b) 광석 실은 장식 광차 — 나무 통 위로 광석 더미가 수북히 넘칩니다 (출구 광차는 기존 caveCart 그대로)
  function mineOreCart() {
    return sprite('mine_cart:ore', 30, 34, function (g) {
      ellipse(g, 0, -1, 12, 3, 'rgba(8,8,12,.42)');
      [[-8, -4], [8, -4]].forEach(function (p) {
        ellipse(g, p[0], p[1], 4, 4, '#2f3138');
        ellipse(g, p[0], p[1], 2.4, 2.4, '#565a64');
        rect(g, p[0] - 1, p[1] - 1, 2, 2, '#9aa0aa');
      });
      // 광석 더미 (몸통 위로 수북)
      poly(g, [[-11, -20], [-7, -27], [-2, -24], [2, -29], [7, -24], [11, -20]], '#3f3d4a');
      poly(g, [[-9, -21], [-6, -26], [-2, -23], [2, -27], [6, -22]], '#55536a');
      poly(g, [[-4, -25], [-1, -29], [2, -25]], '#6f6d86');
      [[-8, -24], [-3, -22], [1, -25], [5, -23], [8, -21], [-6, -21]].forEach(function (p, i) {
        rect(g, p[0], p[1], 2, 2, i % 2 ? '#b8c4d2' : '#8fa0b4');
        rect(g, p[0], p[1], 1, 1, i % 2 ? '#f0f6fc' : '#d6e2ee');
      });
      rect(g, 3, -27, 1, 1, '#ffe07a'); rect(g, -5, -26, 1, 1, '#ffe07a');
      // 몸통
      poly(g, [[-13, -20], [13, -20], [10, -7], [-10, -7]], '#8a6238');
      poly(g, [[-11, -17], [11, -17], [9, -9], [-9, -9]], '#6b4a28');
      rect(g, -13, -21, 26, 3, '#b08654'); rect(g, -13, -21, 26, 1, '#d0a670');
      rect(g, -12, -14, 24, 2, '#565a64'); rect(g, -12, -14, 24, 1, '#8a909c');
      rect(g, -10, -9, 20, 2, '#44474f');
      [-9, -3, 3, 9].forEach(function (x) { rect(g, x, -14, 1, 1, '#c8ced8'); });
      poly(g, [[8, -20], [12, -23], [13, -19]], '#4c4a58'); rect(g, 11, -22, 1, 1, '#ffe07a');
    }, 4);
  }

  // (5c) 레일 끝 막이(버퍼) — 나무 받침 기둥과 가로대, 굴러떨어진 돌무더기
  function mineBuffer() {
    return sprite('mine_buffer', 28, 22, function (g) {
      ellipse(g, 0, -1, 12, 2.6, 'rgba(8,8,12,.36)');
      ellipse(g, -8, -3, 4, 2.4, '#38332e'); ellipse(g, 7, -2, 4, 2.2, '#332e2a'); ellipse(g, 0, -4, 4.4, 2.4, '#453e36');
      rect(g, -10, -14, 4, 14, '#6b4a2a'); rect(g, -10, -14, 1, 14, '#93703e');
      rect(g, 6, -14, 4, 14, '#5f4124'); rect(g, 6, -14, 1, 14, '#86643a');
      rect(g, -12, -12, 24, 4, '#8a6238'); rect(g, -12, -12, 24, 1, '#b08654'); rect(g, -12, -9, 24, 1, '#5f4124');
      poly(g, [[-6, -7], [-1, -7], [-6, -2]], '#5f4124'); poly(g, [[6, -7], [1, -7], [6, -2]], '#543a20');
      rect(g, -9, -11, 2, 2, '#c8ced8'); rect(g, 7, -11, 2, 2, '#c8ced8');
      rect(g, -2, -16, 4, 2, '#4a4d55'); rect(g, -2, -16, 4, 1, '#8a909c');
    }, 4);
  }

  // (5d) 광석 담긴 나무 상자 — 판자 상자 위로 광석 조각이 삐죽
  function mineCrate() {
    return sprite('mine_crate', 26, 28, function (g) {
      ellipse(g, 0, -1, 11, 2.6, 'rgba(8,8,12,.36)');
      // 상자 위로 삐죽 나온 광석
      poly(g, [[-8, -17], [-5, -21], [-1, -18], [3, -22], [7, -18], [10, -17]], '#3f3d4a');
      [[-5, -19], [1, -19], [5, -19], [-1, -17]].forEach(function (p, i) {
        rect(g, p[0], p[1], 2, 1, i % 2 ? '#b8c4d2' : '#8fa0b4');
        rect(g, p[0], p[1], 1, 1, '#f0f6fc');
      });
      rect(g, 4, -20, 1, 1, '#ffe07a');
      // 판자 상자
      rect(g, -11, -17, 22, 17, '#8a6238');
      rect(g, -11, -17, 22, 2, '#b08654');
      rect(g, -11, -14, 22, 1, 'rgba(60,40,22,.42)');
      rect(g, -11, -9, 22, 1, 'rgba(60,40,22,.42)');
      rect(g, -11, -4, 22, 1, 'rgba(60,40,22,.38)');
      rect(g, -11, -17, 2, 17, '#6b4a2a'); rect(g, 9, -17, 2, 17, '#5f4124');
      rect(g, -11, -2, 22, 2, '#4a321c');
      // 가로 버팀 판자 + 못
      rect(g, -9, -11, 18, 2, '#a07848'); rect(g, -9, -11, 18, 1, '#c9a06a');
      rect(g, -8, -15, 1, 1, '#3a2c1c'); rect(g, 7, -15, 1, 1, '#3a2c1c'); rect(g, -8, -6, 1, 1, '#3a2c1c'); rect(g, 7, -6, 1, 1, '#3a2c1c');
      // 옆에 흘린 광석 한 조각
      poly(g, [[9, -3], [12, -6], [13, -1]], '#55536a'); rect(g, 11, -4, 1, 1, '#ffe07a');
    }, 4);
  }

  // (5e) 오크통 — 나무 통에 철테 두 줄
  function mineBarrel() {
    return sprite('mine_barrel', 20, 28, function (g) {
      ellipse(g, 0, -1, 9, 2.4, 'rgba(8,8,12,.36)');
      rect(g, -7, -20, 14, 20, '#7a5630');
      rect(g, -5, -20, 1, 20, 'rgba(56,36,18,.42)'); rect(g, -1, -20, 1, 20, 'rgba(56,36,18,.42)');
      rect(g, 3, -20, 1, 20, 'rgba(56,36,18,.42)'); rect(g, -7, -20, 2, 20, '#93703e'); rect(g, 5, -20, 2, 20, '#5f4124');
      // 철테
      [-18, -11, -4].forEach(function (by) {
        rect(g, -8, by, 16, 2, '#4a4d55'); rect(g, -8, by, 16, 1, '#8a909c'); rect(g, -8, by + 2, 16, 1, 'rgba(8,8,12,.4)');
      });
      rect(g, -1, -17, 1, 1, '#c4cad6'); rect(g, -1, -10, 1, 1, '#c4cad6'); rect(g, -1, -3, 1, 1, '#c4cad6');
      // 뚜껑
      ellipse(g, 0, -20, 7.4, 2.6, '#93703e'); ellipse(g, 0, -20, 5.6, 1.6, '#6b4a2a');
      rect(g, -4, -21, 3, 1, 'rgba(200,164,116,.5)');
    }, 4);
  }

  // (5f) 마대 자루 — 울퉁불퉁 베자루에 끈으로 묶은 입구와 기운 천 조각
  function mineSack() {
    return sprite('mine_sack', 22, 24, function (g) {
      ellipse(g, 0, -1, 8, 2.2, 'rgba(8,8,12,.34)');
      poly(g, [[-8, -2], [-8, -9], [-5, -13], [-2, -15], [2, -15], [5, -13], [8, -9], [8, -2], [5, -1], [-5, -1]], '#a98a5e');
      poly(g, [[-7, -3], [-7, -9], [-4, -12], [-2, -13], [-4, -10], [-5, -4]], '#c4a476');
      poly(g, [[7, -3], [7, -9], [5, -12], [6, -9], [5, -3]], '#8a6e48');
      rect(g, -3, -17, 6, 3, '#8a6e48'); rect(g, -4, -15, 8, 1, '#6b5236');
      rect(g, 0, -8, 4, 3, '#8a6e48'); rect(g, 1, -7, 2, 1, '#c4a476');
      rect(g, -5, -3, 10, 1, 'rgba(60,44,26,.35)');
    }, 4);
  }

  // (5g) 기대 둔 곡괭이·삽 — 벽가에 나란히 세워 둔 광부 도구
  function mineTools() {
    return sprite('mine_tools', 26, 32, function (g) {
      ellipse(g, 0, -1, 10, 2.4, 'rgba(8,8,12,.34)');
      // 곡괭이
      line(g, -9, -1, -2, -21, '#8a6238'); line(g, -8, -1, -1, -21, '#6b4a2a');
      poly(g, [[-6, -23], [1, -26], [6, -25], [1, -22], [-3, -21]], '#a8aeb8');
      poly(g, [[-6, -23], [1, -26], [3, -25], [-3, -22]], '#d6dce4');
      poly(g, [[3, -25], [6, -24], [3, -22], [1, -22]], '#6f757f');
      // 삽
      line(g, 3, -1, 7, -17, '#8a6238'); line(g, 4, -1, 8, -17, '#a07a4a');
      rect(g, 4, -20, 5, 2, '#b08654'); rect(g, 4, -20, 5, 1, '#d0a670');
      poly(g, [[2, -3], [9, -4], [9, -1], [3, -1]], '#9aa2ac');
      rect(g, 3, -2, 5, 1, '#d6dce4');
      rect(g, 4, -18, 2, 2, '#5f4124');
    }, 4);
  }

  // (5h) 북쪽 암벽의 봉인된 「깊은 갱도 문」 — 두꺼운 나무 문틀 + 철제 격자 + 못 박은 판자 + 노랑·검정 경고 띠
  //      (안내 글씨는 game.js drawMineDeepSignLabel · 가까이 가서 누르면 안내 토스트)
  function mineDeepDoor() {
    return sprite('mine_deepdoor', 78, 70, function (g) {
      ellipse(g, 0, -1, 34, 4, 'rgba(6,5,8,.44)');
      // 갱도 안쪽 어둠 — 문 틈으로 이어지는 깊은 어둠
      ellipse(g, 0, -46, 23, 12, '#0d0b10');
      rect(g, -23, -46, 46, 46, '#0d0b10');
      rect(g, -8, -12, 16, 12, '#1a1720');
      rect(g, -5, -22, 10, 10, '#131118');
      // 철제 격자 — 세로 기둥 5개 · 가로 기둥 3개
      for (let i = 0; i < 5; i++) {
        const bx = -20 + i * 9;
        rect(g, bx, -48, 3, 46, '#565b66');
        rect(g, bx, -48, 1, 46, '#8a909c');
        rect(g, bx + 2, -48, 1, 46, '#383b44');
      }
      [-40, -26, -12].forEach(function (by) {
        rect(g, -23, by, 46, 3, '#565b66');
        rect(g, -23, by, 46, 1, '#8a909c');
        rect(g, -23, by + 2, 46, 1, '#383b44');
      });
      [-20, -11, -2, 7, 16].forEach(function (bx) {
        [-40, -26, -12].forEach(function (by) { rect(g, bx + 1, by + 1, 1, 1, '#c4cad6'); });
      });
      // 판자로 봉인 — 비스듬히 못 박은 판자 두 장 + 가운데 가로 판자
      poly(g, [[-24, -44], [-18, -48], [24, -16], [18, -12]], '#7a5630');
      poly(g, [[-24, -44], [-18, -48], [24, -16], [22, -15], [-20, -43]], '#a07848');
      poly(g, [[18, -12], [24, -16], [24, -13], [20, -10]], '#4f351d');
      poly(g, [[18, -44], [24, -48], [-18, -12], [-24, -16]], '#6b4a28');
      poly(g, [[18, -44], [24, -48], [24, -45], [20, -42]], '#93703e');
      rect(g, -26, -32, 52, 8, '#8a6238');
      rect(g, -26, -32, 52, 2, '#b08654');
      rect(g, -26, -26, 52, 2, '#5f4124');
      [-18, -6, 8, 20].forEach(function (bx) { rect(g, bx, -29, 1, 1, '#3a2c1c'); rect(g, bx, -28, 1, 2, 'rgba(58,44,28,.7)'); });
      rect(g, -4, -13, 1, 4, 'rgba(10,8,10,.55)'); rect(g, 14, -42, 4, 1, 'rgba(10,8,10,.55)');
      // 두꺼운 나무 문틀 — 좌우 기둥 + 윗들보 + 버팀목
      rect(g, -34, -54, 8, 54, '#6b4a2a'); rect(g, -34, -54, 2, 54, '#93703e'); rect(g, -28, -54, 2, 54, '#452f1a');
      rect(g, 26, -54, 8, 54, '#5f4124'); rect(g, 26, -54, 2, 54, '#86643a'); rect(g, 32, -54, 2, 54, '#3d2a17');
      rect(g, -38, -62, 76, 10, '#7a5630'); rect(g, -38, -62, 76, 2, '#a47c4a'); rect(g, -38, -54, 76, 2, '#4a321c');
      poly(g, [[-26, -52], [-18, -52], [-26, -44]], '#5f4124');
      poly(g, [[26, -52], [18, -52], [26, -44]], '#543a20');
      // 문틀 철제 끼움쇠와 못
      [-32, 27].forEach(function (bx) { rect(g, bx, -34, 6, 3, '#4a4d55'); rect(g, bx, -34, 6, 1, '#8a909c'); rect(g, bx + 2, -33, 2, 1, '#c4cad6'); });
      rect(g, -36, -60, 2, 2, '#2e2014'); rect(g, 34, -60, 2, 2, '#2e2014');
      rect(g, -36, -20, 2, 2, '#2e2014'); rect(g, 34, -20, 2, 2, '#2e2014');
      // 들보 위 경고 띠 (노랑·검정)
      for (let i = 0; i < 17; i++) rect(g, -34 + i * 4, -61, 2, 4, i % 2 ? '#e2c067' : '#2a2620');
      // 쇠사슬 한 줄 — 문 오른쪽 기둥에서 판자로
      rect(g, 22, -30, 4, 3, '#6a6a76'); rect(g, 25, -27, 4, 3, '#8a8a98');
      // 바닥에 굴러떨어진 돌 조각
      ellipse(g, -28, -2, 5, 2.4, '#3a342e'); ellipse(g, 26, -2, 4, 2, '#3a342e');
    }, 6);
  }

  // (5i) 깊은 갱도 문 옆 나무 안내 팻말 — 판 위 글씨('위험 / 막힘')는 game.js가 그립니다
  function mineDeepSign() {
    return sprite('mine_deepsign', 26, 34, function (g) {
      ellipse(g, 0, -1, 7, 2, 'rgba(8,8,12,.34)');
      rect(g, -2, -12, 4, 12, '#6b4a2a'); rect(g, -2, -12, 1, 12, '#93703e'); rect(g, -3, -2, 6, 2, '#4a321c');
      rect(g, -11, -28, 22, 16, '#8a6238'); rect(g, -11, -28, 22, 2, '#b08654'); rect(g, -11, -14, 22, 2, '#5f4124');
      rect(g, -9, -26, 18, 12, '#c9a06a'); rect(g, -9, -26, 18, 1, 'rgba(255,240,214,.4)');
      rect(g, -10, -27, 2, 2, '#3a2c1c'); rect(g, 8, -27, 2, 2, '#3a2c1c');
    }, 4);
  }

  /* ------------------------------------------------------------------ 🦴 공룡 화석 발굴터 (2026-12-30 ?v=20261230l) */
  // (A) 화석 발굴터 입구 — 3안 · 반시계 90° 회전한 동쪽 개방형 구덩이 (2026-12-30 ?v=20261230o)
  //     기존 3안(사각 돌 테두리 구덩이 + 돌계단 3단 + 낮은 나무 기둥 4개 + 처진 밧줄 울타리)을 반시계 방향으로 90° 돌려
  //     마을 시점(정면 탑다운 3/4)에 맞춰 새로 그렸습니다. 단순 이미지 회전이 아니라 입체감·그림자·빛 방향(왼쪽 위 빛)을 다시 잡았어요.
  //     · 돌계단 입구(열린 쪽)는 동쪽(오른쪽 = 26행 가로 흙길)을 향하고, 어두운 깊은 구덩이 안쪽은 서쪽(맵 가장자리)을 향합니다.
  //     · 북·서·남 3면에 낮은 나무 기둥 4개 + 처진 밧줄 울타리, 동쪽(입구)은 활짝 열림 — 계단 3단은 서쪽(깊음)에서 동쪽(밝음)으로 갈수록 넓고 밝아집니다.
  //     · 팻말은 구덩이 오른쪽(흙길 위)에서 구덩이 아래쪽(남쪽 잔디, 27행 쪽)으로 옮겼습니다 — 26행 가로 흙길을 한 픽셀도 막지 않습니다.
  //     · 64×104 스프라이트 (ax 32 · ay 48 ← anchorY 56). o=(2.0,27.0)일 때 캔버스 (px,py) → 월드 (px, 384+py):
  //         돌 테두리 px 10..39 · py 18..62 (월드 x 10..39 · y 402..446) · 돌계단 동쪽 끝 px 37 (월드 x 37 = 입구)
  //         나무 기둥 NW(6..9, 4..20) · NE(40..43, 4..20) · SW(4..7, 44..60) · SE(40..43, 44..60) — 동쪽 입구 앞 x≥46은 완전히 비워 둠
  //         팻말 판 12..35 × 68..84 · 크림 판넬 15..32 × 71..81 → 판 중심 로컬 (-8.5, +28) · 판 안쪽 폭 18 (game.js drawFossilEntranceLabel와 같은 좌표)
  //     · 외곽선은 까만색 금지 — 재질별 부드러운 동색(돌 #68645d · 나무 #7a5a3a · 밧줄 #8c7250)으로 마감합니다.
  function fossilEntrance() {
    return sprite('fossil_entrance', 64, 104, function (g) {
      const CW = 64, CH = 104, OX = 32, OY = 48;
      const inb = function (x, y) { return x >= 0 && x < CW && y >= 0 && y < CH; };
      const put = function (x, y, col) { if (!inb(x, y)) return; g.fillStyle = col; g.fillRect(x - OX, y - OY, 1, 1); };
      const mk = function () { return new Uint8Array(CW * CH); };
      const rectM = function (x0, y0, x1, y1) {
        const m = mk();
        x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0));
        x1 = Math.min(CW - 1, Math.round(x1)); y1 = Math.min(CH - 1, Math.round(y1));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m[y * CW + x] = 1;
        return m;
      };
      const rrectM = function (x0, y0, x1, y1, r) {
        const m = mk();
        for (let y = Math.max(0, y0); y <= Math.min(CH - 1, y1); y++) {
          for (let x = Math.max(0, x0); x <= Math.min(CW - 1, x1); x++) {
            const cx = Math.max(x0 + r, Math.min(x1 + 1 - r, x + 0.5));
            const cy = Math.max(y0 + r, Math.min(y1 + 1 - r, y + 0.5));
            const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
            if (dx * dx + dy * dy <= r * r) m[y * CW + x] = 1;
          }
        }
        return m;
      };
      const andM = function (a, b) { const m = mk(); for (let i = 0; i < m.length; i++) m[i] = (a[i] && b[i]) ? 1 : 0; return m; };
      const fillM = function (m, col, clip) {
        g.fillStyle = col;
        for (let i = 0; i < m.length; i++) {
          if (!m[i] || (clip && !clip[i])) continue;
          g.fillRect((i % CW) - OX, Math.floor(i / CW) - OY, 1, 1);
        }
      };
      // 4방향 1px 외곽선(stamp) + 칠하기 — 외곽선 색은 재질별 부드러운 동색(까만선 없음)
      const stampM = function (m, fill, oc) {
        if (oc) {
          g.fillStyle = oc;
          for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
            const i = y * CW + x;
            if (m[i]) continue;
            if ((x > 0 && m[i - 1]) || (x < CW - 1 && m[i + 1]) || (y > 0 && m[i - CW]) || (y < CH - 1 && m[i + CW])) {
              g.fillRect(x - OX, y - OY, 1, 1);
            }
          }
        }
        fillM(m, fill);
      };
      const rectF = function (x0, y0, x1, y1, col, clip) { fillM(rectM(x0, y0, x1, y1), col, clip); };
      const shadowE = function (cx, cy, rx, ry) { ellipse(g, cx - OX, cy - OY, rx, ry, 'rgba(20,34,14,.22)'); };

      // ── 바닥 그림자 (빛은 왼쪽 위 → 오른쪽 아래로 살짝) ──
      shadowE(26, 62.5, 17, 3.2);

      // ── 돌 테두리 구덩이 (반시계 90° 회전: 가로 30 × 세로 45) ──
      const rim = rrectM(10, 18, 39, 62, 3);
      stampM(rim, '#b6b09e', '#68645d');
      rectF(10, 18, 39, 19, '#dbd5c2', rim);        // 윗면 빛
      rectF(10, 18, 11, 62, '#c9c3b0', rim);        // 왼쪽 밝은 면
      rectF(38, 18, 39, 62, '#989280', rim);        // 오른쪽 그늘
      rectF(10, 61, 39, 62, '#8d8778', rim);        // 아래 그늘
      [[10, 26], [10, 37], [10, 49], [39, 23], [39, 35], [39, 51], [17, 18], [30, 18], [15, 62], [32, 62]].forEach(function (q) { put(q[0], q[1], '#807a6a'); });

      // ── 구멍 + 돌계단 3단 (서쪽 깊은 곳은 어둡고 좁게 → 동쪽 입구 쪽으로 밝고 넓게) ──
      const hole = rrectM(14, 23, 37, 57, 2);
      stampM(hole, '#3a2c1e', '#5b564c');
      rectF(14, 23, 18, 57, '#2f2317', hole);       // 서쪽 깊은 구덩이 안쪽 그늘
      rectF(14, 23, 37, 24, '#2b2015', hole);       // 북쪽 안벽
      rectF(14, 56, 37, 57, '#2b2015', hole);       // 남쪽 안벽
      [[19, 23, 28, 52, '#8f8876'], [24, 29, 25, 55, '#aba490'], [30, 37, 24, 56, '#c6bfa9']].forEach(function (s) {
        const sm = andM(rectM(s[0], s[2], s[1], s[3]), hole);
        stampM(sm, s[4], '#68645d');
        rectF(s[0] + 1, s[2], s[1] - 1, s[2], '#e2dcc9', sm);        // 디딤판 윗면 빛
        rectF(s[0] + 1, s[2] + 1, s[1] - 1, s[2] + 1, '#d6d0bc', sm); // 한 줄 더 부드러운 빛
        rectF(s[1], s[2], s[1], s[3], '#7c7666', sm);                 // 동쪽 계단 앞턱 그늘
        const mid = Math.floor((s[2] + s[3]) / 2) + (s[4] === '#c6bfa9' ? 2 : 0);
        rectF(s[0] + 1, mid, s[1] - 1, mid, '#666153', sm);           // 돌 이음매 1px
      });

      // ── 낮은 나무 기둥 4개 + 처진 밧줄 울타리 (북·서·남 3면 · 동쪽 입구는 활짝 열림) ──
      const fencePost = function (x, top, base) {
        shadowE(x + 1.5, base + 1.0, 4.4, 1.4);
        const m = rectM(x, top, x + 3, base);
        stampM(m, '#b0824e', '#7a5a3a');
        rectF(x, top, x, base, '#d3a770', m);
        rectF(x + 2, top, x + 3, base, '#805a32', m);
        rectF(x, top, x + 3, top, '#d3a770', m);
        const cap = rectM(x - 1, top - 2, x + 4, top);
        stampM(cap, '#d8b17c', '#7a5a3a');
        rectF(x - 1, top - 2, x + 4, top - 2, '#f0d5a4', cap);
        rectF(x, top + 2, x + 3, top + 2, '#e6d2a2', m);     // 밧줄 묶임 띠
        rectF(x, top + 3, x + 3, top + 3, '#94734a', m);
        return [x + 1.5, top + 2.5];
      };
      const rope = function (p0, p1, sag) {
        let x0 = p0[0], y0 = p0[1], x1 = p1[0], y1 = p1[1];
        const dx = x1 - x0, dy = y1 - y0;
        let n, i, t, u, x, y, tx, ty;
        if (Math.abs(dx) >= Math.abs(dy)) {
          if (x0 > x1) { tx = x0; x0 = x1; x1 = tx; ty = y0; y0 = y1; y1 = ty; }
          n = Math.max(1, Math.round(Math.abs(x1 - x0)));
          for (i = 0; i <= n; i++) {
            t = i / n; u = 1 - t;
            x = Math.floor(x0 + (x1 - x0) * t + 0.5);
            y = Math.floor(u * u * y0 + 2 * u * t * ((y0 + y1) / 2 + sag) + t * t * y1 + 0.5);
            put(x, y, '#edd9aa'); put(x, y + 1, '#bd9665'); put(x, y + 2, '#8c7250');
          }
        } else {
          if (y0 > y1) { tx = x0; x0 = x1; x1 = tx; ty = y0; y0 = y1; y1 = ty; }
          n = Math.max(1, Math.round(Math.abs(y1 - y0)));
          for (i = 0; i <= n; i++) {
            t = i / n; u = 1 - t;
            y = Math.floor(y0 + (y1 - y0) * t + 0.5);
            x = Math.floor(u * u * x0 + 2 * u * t * ((x0 + x1) / 2 + sag) + t * t * x1 + 0.5);
            put(x, y, '#edd9aa'); put(x + 1, y, '#bd9665'); put(x + 2, y, '#8c7250');
          }
        }
      };
      // 북쪽 기둥 2개(뒤) → 북쪽 밧줄 → 남쪽 기둥 2개(앞) → 서쪽·남쪽 밧줄 → 팻말
      const knw = fencePost(6, 6, 20), kne = fencePost(40, 6, 20);
      rope(knw, kne, 3.5);          // 북쪽 밧줄
      const ksw = fencePost(4, 46, 60), kse = fencePost(40, 46, 60);
      rope(knw, ksw, 2.0);          // 서쪽 밧줄 (맵 왼쪽 가장자리 쪽)
      rope(ksw, kse, 3.5);          // 남쪽 밧줄

      // ── 작은 나무 팻말 하나 (구덩이 아래쪽 = 남쪽 잔디, 27행 쪽) — 크림 판넬 위 '화석 발굴터' 글씨는 game.js ──
      shadowE(23.5, 98.5, 6.4, 1.8);
      const post = rectM(22, 84, 25, 98);
      stampM(post, '#a37244', '#7a5a3a');
      rectF(22, 84, 22, 98, '#cb9763', post);
      rectF(24, 84, 25, 98, '#7b5330', post);
      const board = rrectM(12, 68, 35, 84, 2);
      stampM(board, '#8a5b33', '#7a5a3a');
      rectF(12, 68, 35, 68, '#b3814f', board);
      rectF(12, 84, 35, 84, '#6d4a29', board);
      rectF(34, 69, 35, 83, '#74502c', board);
      [[13, 69], [34, 69], [13, 82], [34, 82]].forEach(function (q) { put(q[0], q[1], '#5e4326'); });
      const panel = rectM(15, 71, 32, 81);
      rectF(15, 71, 32, 81, '#f7eeda');
      rectF(15, 81, 32, 81, '#ddcaa6', panel);
      rectF(15, 71, 32, 71, '#fffaf0', panel);
    }, 56);
  }
  // 16진 색을 shade()가 받는 '#rrggbb' 형태로 — 'rgb(...)' 문자열도 받아 16진으로 되돌립니다
  function hexTo6(col) {
    if (!col) return '#888888';
    if (col.charAt(0) === '#') return col.length === 7 ? col : '#888888';
    const m = col.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (!m) return '#888888';
    const h = function (v) { const s = Math.max(0, Math.min(255, +v)).toString(16); return s.length < 2 ? '0' + s : s; };
    return '#' + h(m[1]) + h(m[2]) + h(m[3]);
  }

  // (B) 화석 노드 — 울퉁불퉁한 흙·암반 더미 속에 하얀 뼈(갈비뼈 곡선 / 이빨·턱 / 두개골·뿔)가 살짝 삐져나온 모습 (어떤 공룡·부위인지는 깨질 때까지 모름)
  //     변형 v 0·1·2 마다 덩이 윤곽·봉우리 위치·드러난 뼈 모양이 다릅니다. empty=true면 발굴해 낸 뒤의 움푹한 구덩이 + 작은 말뚝.
  function fossilNode(layer, v, empty) {
    const lv = layer === 2 ? 2 : (layer === 3 ? 3 : 1);
    const k = Math.abs(Number(v) | 0) % 3;
    const dark = !!empty;
    const pal = lv === 1
      ? { base: '#bd8c50', lit: '#d9ae6f', hi: '#f0d29a', deep: '#8a6234', hole: '#54391f', hole2: '#3a2715' }
      : (lv === 2
        ? { base: '#a25a45', lit: '#c07a5e', hi: '#e6a98c', deep: '#74382a', hole: '#44211a', hole2: '#2a1410' }
        : { base: '#4a5a70', lit: '#64768c', hi: '#93a7bf', deep: '#2c3a4c', hole: '#1d2838', hole2: '#111a26' });
    return sprite('fossil_node:' + lv + ':' + k + (dark ? ':e' : ''), 46, 42, function (g) {
      ellipse(g, 0, -1, 17, 4.2, 'rgba(18,12,10,.38)');
      // 발치 흙부스러기
      ellipse(g, -15, -2, 4.4, 1.8, pal.base); ellipse(g, 15, -1.6, 4, 1.7, pal.base);
      ellipse(g, 13, -2.4, 2.4, 1.1, pal.hi);
      if (dark) {
        // 발굴해 낸 구덩이 — 흙 테두리 + 움푹 꺼진 구멍 + 부스러기 + 작은 말뚝(노란 끈)
        ellipse(g, 0, -3, 16, 5.6, pal.deep);
        ellipse(g, 0, -3.4, 13.6, 4.4, pal.base);
        ellipse(g, 0, -3.2, 11.4, 3.4, pal.hole);
        ellipse(g, -1, -3.0, 7.6, 2.0, pal.hole2);
        ellipse(g, -8, -3.6, 3.2, 1.6, pal.lit); ellipse(g, 8, -3.8, 2.8, 1.4, pal.lit);
        rect(g, -6, -6, 3, 1, pal.hi); rect(g, 5, -5, 2, 1, pal.hi);
        [[-12, -1], [11, -1], [2, -0.4], [-3, -0.2]].forEach(function (p, i) {
          rect(g, Math.round(p[0]), Math.round(p[1]) - 1, 2, 1, i % 2 ? pal.lit : pal.deep);
        });
        rect(g, 11, -12, 2, 9, '#7a5432'); rect(g, 11, -12, 1, 9, '#a97a4a');
        rect(g, 13, -11, 3, 2, '#f2e3ba'); rect(g, 13, -11, 3, 1, '#e8b84a');
        return;
      }
      // ── 흙·암반 덩이 (변형마다 봉우리 위치·높이·윤곽이 다름) ──
      const peakX = [-4, 4, -1][k], topY = [-27, -29, -26][k];
      poly(g, [[-18, -2], [-17, -10], [peakX - 9, -18], [peakX - 4, topY + 3], [peakX - 1, topY], [peakX + 4, topY + 2], [peakX + 9, -17], [16, -12], [18, -3]], pal.base);
      poly(g, [[-15, -4], [-14, -11], [peakX - 7, -17], [peakX - 4, topY + 5], [peakX + 1, topY + 4], [peakX + 6, -16], [7, -12], [2, -8], [-6, -9], [-11, -4]], pal.lit);
      rect(g, peakX - 2, topY + 1, Math.max(2, 0), 1, pal.hi);
      rect(g, peakX - 3, topY + 4, 3, 1, pal.hi);
      rect(g, -12, -13, 3, 1, 'rgba(255,240,214,.3)');
      // 가로 결 · 입자 · 균열
      [[-13, -8, 6], [-4, -12, 7], [4, -7, 6], [-9, -4, 5], [7, -15, 4], [11, -9, 4]].forEach(function (q, i) {
        rect(g, q[0] + (k === 1 ? 1 : 0), q[1], q[2], 1, i % 2 ? pal.deep : 'rgba(255,240,214,.22)');
      });
      line(g, peakX + 2, topY + 7, peakX + 6, -10, 'rgba(40,24,12,.42)');
      line(g, -10, -16, -5, -6, 'rgba(40,24,12,.3)');
      // 층별 작은 돌·이끼·결정 포인트
      ellipse(g, -13, -5, 4.2, 2.8, pal.deep); ellipse(g, -14, -6.2, 2.2, 1.3, pal.lit);
      ellipse(g, 12, -4.6, 3.4, 2.2, pal.deep); rect(g, 11, -6, 2, 1, pal.hi);
      if (lv === 1) {
        rect(g, 14, -11, 4, 1, '#6fb463'); rect(g, 15, -13, 1, 2, '#8fd377'); rect(g, 17, -12, 1, 1, '#5aa951');
        rect(g, -16, -13, 3, 1, '#6fb463'); rect(g, -15, -15, 1, 2, '#8fd377');
      } else if (lv === 2) {
        rect(g, -14, -10, 9, 1, 'rgba(232,168,138,.4)'); rect(g, 6, -13, 8, 1, 'rgba(232,168,138,.32)');
      } else {
        rect(g, -10, -10, 1, 1, 'rgba(210,232,252,.85)'); rect(g, 9, -8, 1, 1, 'rgba(210,232,252,.7)');
        rect(g, 3, -14, 1, 1, 'rgba(210,232,252,.8)');
        ellipse(g, -15, -9, 2.4, 1.4, 'rgba(96,150,110,.8)');
      }
      // ── 뼈 조각 — 하얀 뼈대가 흙 밖으로 살짝 (흰색·상아색만 — 공룡 종류는 알 수 없게) ──
      const bone = '#f4ead0', boneHi = '#fffaf0', boneSh = '#c9b992', boneDk = 'rgba(44,28,16,.55)';
      const arc = function (x0, y0, px, py, x1, y1, col, th) {
        for (let i = 0; i <= 22; i++) {
          const t = i / 22, u = 1 - t;
          const x = Math.round(u * u * x0 + 2 * u * t * px + t * t * x1);
          const y = Math.round(u * u * y0 + 2 * u * t * py + t * t * y1);
          rect(g, x, y, th, th, col);
        }
      };
      if (k === 0) {
        // 갈비뼈 곡선 3가닥 — 흙 위로 둥글게 솟은 늑골
        [-12, -7, -2].forEach(function (bx, i) {
          const h = [14, 18, 15][i];
          arc(bx, -9, bx + 1, -9 - h * 1.7, bx + 8 + i, -14 - i * 0.5, boneDk, 3);
          arc(bx - 1, -10, bx, -10 - h * 1.7, bx + 7 + i, -15 - i * 0.5, bone, 2);
          arc(bx - 1, -11, bx, -11 - h * 1.7, bx + 6 + i, -16 - i * 0.5, boneHi, 1);
          rect(g, bx - 2, -11, 3, 2, boneHi); rect(g, bx + 6 + i, -16 - Math.round(i * 0.5), 2, 2, bone);
        });
      } else if (k === 1) {
        // 턱뼈 조각 + 뾰족한 이빨 4개
        arc(-12, -13, -2, -20, 10, -15, boneDk, 3);
        arc(-13, -14, -3, -21, 9, -16, bone, 2);
        arc(-12, -15, -3, -22, 8, -17, boneHi, 1);
        [[-9, -15, 5], [-5, -17, 6], [0, -18, 5], [5, -17, 4]].forEach(function (p, i) {
          rect(g, p[0], p[1] - p[2], 2, p[2], bone);
          rect(g, p[0], p[1] - p[2], 1, p[2], boneHi);
          rect(g, p[0] + 1, p[1] - p[2] + 1, 1, p[2] - 1, boneSh);
        });
        rect(g, -12, -12, 4, 2, boneHi); rect(g, 8, -15, 3, 2, bone);
      } else {
        // 둥근 두개골 돔 + 굽은 뿔 하나 (종류를 알 수 없는 실루엣)
        ellipse(g, -1, -19, 8.4, 7, boneDk);
        ellipse(g, -2, -20, 8.4, 7, bone);
        ellipse(g, -4, -22, 5, 3.6, boneHi);
        ellipse(g, -3, -19.6, 2.2, 2.0, pal.deep);                // 눈구멍
        rect(g, -5, -19, 1, 1, pal.hole2);
        rect(g, -9, -15, 3, 2, boneSh); rect(g, 3, -15, 4, 2, boneSh);
        arc(4, -22, 11, -30, 13, -19, boneDk, 3);
        arc(3, -23, 10, -31, 12, -20, bone, 2);
        arc(3, -24, 10, -32, 11, -22, boneHi, 1);
        rect(g, 10, -21, 3, 2, boneHi);
      }
    }, 4);
  }

  // (C) 발굴터 안 테라스 층 표지판 — 나무 기둥 + 층 색 띠가 들어간 넉넉한 나무 판 (글씨는 game.js drawFossilLayerSignLabel)
  //     · 판 안쪽(크림색) 범위 x -13..+13 · y -33..-16 → 글씨 두 줄 중심 y -27.4 · -21.2
  function fossilLayerSign() {
    return sprite('fossil_layersign', 34, 38, function (g) {
      ellipse(g, 0, -1, 9, 2.4, 'rgba(24,18,10,.36)');
      rect(g, -2, -15, 4, 15, '#6d4a2a'); rect(g, -2, -15, 1, 15, '#9a7244'); rect(g, 1, -15, 1, 15, '#4f3520');
      rect(g, -16, -37, 32, 23, '#7a5432');
      rect(g, -16, -37, 32, 2, '#a97a4a');
      rect(g, -16, -37, 2, 23, '#936c42');
      rect(g, 14, -37, 2, 23, '#55381f');
      rect(g, -16, -16, 32, 2, '#55381f');
      rect(g, -13, -34, 26, 18, '#f6ecd4');
      rect(g, -13, -34, 26, 1, 'rgba(255,255,255,.62)');
      rect(g, -13, -17, 26, 1, 'rgba(150,130,98,.42)');
      rect(g, -15, -36, 2, 2, '#3a2c1c'); rect(g, 13, -36, 2, 2, '#3a2c1c');
      rect(g, -15, -18, 2, 2, '#3a2c1c'); rect(g, 13, -18, 2, 2, '#3a2c1c');
    }, 4);
  }

  // (D) 테라스 경계 나무 발판 계단 — 밟고 지나가는 평면 장식 (3단 판자 + 양옆 말뚝·노란 끈 + 이끼)
  function fossilSteps() {
    return sprite('fossil_steps', 44, 24, function (g) {
      ellipse(g, 0, 0, 21, 6, 'rgba(20,14,10,.3)');
      for (let s = 0; s < 3; s++) {
        const yy = -15 + s * 5;
        const w = 15 + s;
        rect(g, -w, yy, w * 2, 5, s % 2 ? '#a67a48' : '#b98c56');
        rect(g, -w, yy, w * 2, 1, '#dcb47a');
        rect(g, -w, yy + 4, w * 2, 1, '#6b4a28');
        rect(g, -w + 5, yy + 1, 1, 3, 'rgba(70,46,24,.45)');
        rect(g, w - 7, yy + 1, 1, 3, 'rgba(70,46,24,.45)');
      }
      // 양옆 말뚝 + 노란 안전 끈
      rect(g, -18, -14, 2, 13, '#6b4a2a'); rect(g, -18, -14, 1, 13, '#9a7244'); rect(g, -19, -16, 4, 2, '#e2b93c');
      rect(g, 16, -14, 2, 13, '#6b4a2a'); rect(g, 16, -14, 1, 13, '#9a7244'); rect(g, 15, -16, 4, 2, '#e2b93c');
      rect(g, -16, -13, 1, 7, '#f0c95e'); rect(g, 15, -13, 1, 7, '#f0c95e');
      // 발판 가장자리 이끼·풀포기
      ellipse(g, -13, -1, 3.4, 1.4, 'rgba(98,150,92,.85)'); rect(g, -14, -3, 1, 2, '#8fd377');
      ellipse(g, 13, -1, 3, 1.2, 'rgba(98,150,92,.8)');
    }, 2);
  }

  // (E) 발굴 도구 상자 — 나무 상자에 발굴 브러시·삽자루가 기대어 있고 위에 흙 묻은 뼈 조각
  function fossilCrate() {
    return sprite('fossil_crate', 30, 28, function (g) {
      ellipse(g, 0, -1, 12, 2.8, 'rgba(18,12,10,.36)');
      // 기대어 세운 삽자루 + 브러시
      rect(g, 6, -24, 2, 14, '#c9a469'); rect(g, 6, -24, 1, 14, '#e6c88c');
      rect(g, 5, -27, 4, 3, '#6b4a2a');
      rect(g, -9, -25, 2, 15, '#9a7244'); rect(g, -9, -25, 1, 15, '#c99e68');
      rect(g, -11, -28, 5, 4, '#f2e6ca'); rect(g, -11, -27, 5, 1, '#c9b78c');
      // 나무 상자
      rect(g, -13, -19, 25, 19, '#8a6238'); rect(g, -13, -19, 25, 2, '#b08654');
      rect(g, -13, -11, 25, 1, 'rgba(60,40,22,.42)'); rect(g, -13, -4, 25, 1, 'rgba(60,40,22,.38)');
      rect(g, -13, -19, 2, 19, '#6b4a2a'); rect(g, 10, -19, 2, 19, '#5f4124'); rect(g, -13, -2, 25, 2, '#4a321c');
      rect(g, -7, -13, 13, 2, '#a07848');
      // 상자 위 흙·작은 뼈 조각
      ellipse(g, -2, -19, 7, 1.6, '#b98b52');
      rect(g, -5, -21, 8, 2, '#f2e6ca'); rect(g, -5, -22, 2, 3, '#fffaf0'); rect(g, 1, -22, 2, 3, '#e6d8b8');
    }, 4);
  }

  // (F) 테라스 색 바위 — 이끼·잔돌이 섞인 울퉁불퉁한 바위 (층마다 차분한 자연색)
  function fossilRock(layer) {
    const lv = layer === 2 ? 2 : (layer === 3 ? 3 : 1);
    const pal = lv === 1 ? ['#a67a47', '#7f5c32', '#d6ad74', '#c99a60']
      : (lv === 2 ? ['#96523f', '#6f3627', '#cf8e74', '#b76f56'] : ['#4c5d73', '#33445a', '#8ea2ba', '#64768c']);
    return sprite('fossil_rock:' + lv, 28, 24, function (g) {
      ellipse(g, 0, -1, 11, 2.8, 'rgba(18,12,10,.34)');
      poly(g, [[-11, -1], [-10, -8], [-6, -14], [-1, -16], [5, -13], [10, -8], [11, -1]], pal[0]);
      poly(g, [[-8, -3], [-7, -9], [-4, -12], [0, -14], [3, -11], [1, -7], [-4, -6]], pal[3]);
      poly(g, [[-4, -13], [0, -15], [4, -12], [1, -10]], pal[2]);
      rect(g, -8, -4, 4, 1, pal[1]); rect(g, 3, -7, 4, 1, pal[1]); line(g, 1, -13, 4, -5, pal[1]);
      // 이끼·small 이끼
      ellipse(g, -9, -2, 3.4, 1.4, 'rgba(98,150,92,.9)'); rect(g, -10, -4, 1, 2, '#8fd377');
      ellipse(g, 8, -1, 2.4, 1.2, 'rgba(98,150,92,.75)');
    }, 4);
  }

  // (G) 흙 속에 반쯤 묻힌 뼈 조각 장식 (평면) — 갈비뼈 곡선 + 관절 뼈 +
  function fossilBones() {
    return sprite('fossil_bones', 34, 16, function (g) {
      ellipse(g, 0, 0, 15, 3.2, 'rgba(18,12,10,.2)');
      // 긴 뼈대 (살짝 굽은 관절 뼈)
      for (let i = 0; i <= 16; i++) {
        const x = -12 + i; const y = Math.round(-4 - Math.sin(i / 16 * Math.PI) * 2);
        rect(g, x, y, 1, 2, '#e2d6b6'); rect(g, x, y, 1, 1, '#fffaf0');
      }
      ellipse(g, -13, -4, 2.2, 2.2, '#f4ead0'); ellipse(g, 5, -5, 2.2, 2.2, '#f4ead0');
      rect(g, -14, -6, 1, 1, '#fffaf0'); rect(g, 4, -7, 1, 1, '#fffaf0');
      // 두 갈래 갈비뼈 곡선 (흙에 반쯤 묻혀)
      line(g, -4, -3, 0, -8, '#e6d8b8'); line(g, 0, -8, 5, -6, '#f4ead0'); line(g, 0, -8, 4, -4, '#c9b992');
      line(g, -1, -2, 3, -7, '#d9ccab'); line(g, 3, -7, 8, -5, '#e6d8b8');
      // 덮인 흙
      ellipse(g, -6, -1, 5, 1.6, 'rgba(176,132,78,.5)'); ellipse(g, 6, 0, 5, 1.4, 'rgba(176,132,78,.42)');
      rect(g, -9, -2, 3, 1, 'rgba(255,244,214,.5)');
    }, 2);
  }

  // (H) 발굴터 출구 계단 — 남쪽 잔디 둑으로 올라가는 밝은 나무 계단 + 노란 로프 난간 + 깃발 (야외)
  function fossilStairs() {
    return sprite('fossil_stairs', 50, 36, function (g) {
      ellipse(g, 0, -1, 22, 4, 'rgba(16,12,8,.32)');
      // 계단 뒤 어두운 틈 + 흙 옆벽
      poly(g, [[-17, 0], [-13, -26], [13, -26], [17, 0]], '#3a2a1c');
      poly(g, [[-19, 0], [-15, -26], [-11, -26], [-14, 0]], '#8a6238');
      poly(g, [[14, 0], [11, -26], [15, -26], [19, 0]], '#6b4a2a');
      // 5단 나무 계단 (아래로 갈수록 넓고 환한)
      for (let s = 0; s < 6; s++) {
        const yy = -27 + s * 4.4;
        const half = 9 + s * 1.1;
        rect(g, -half, yy, half * 2, 4, s % 2 ? '#a67a48' : '#b98c56');
        rect(g, -half, yy, half * 2, 1, '#dcb47a');
        rect(g, -half, yy + 3, half * 2, 1, '#6b4a28');
        rect(g, Math.round(-half * 0.3), yy + 1, 1, 2, 'rgba(70,46,24,.4)');
        rect(g, Math.round(half * 0.35), yy + 1, 1, 2, 'rgba(70,46,24,.4)');
      }
      // 양옆 나무 난간 기둥 + 노란 로프
      [[-19, -30], [-22, -8], [18, -30], [21, -8]].forEach(function (p) {
        rect(g, p[0] - 1, p[1], 3, 11, '#6b4a2a'); rect(g, p[0] - 1, p[1], 1, 11, '#9a7244');
        rect(g, p[0] - 2, p[1] - 2, 5, 3, '#e2b93c'); rect(g, p[0] - 2, p[1] - 2, 5, 1, '#ffe28a');
      });
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const lx = Math.round(-19 + (-22 + 19) * t + Math.sin(t * Math.PI) * 5);
        const ly = Math.round(-24 + (4) * t - Math.sin(t * Math.PI) * 4);
        rect(g, lx, ly, 1, 1, '#f0c95e'); rect(g, lx, ly + 1, 1, 1, 'rgba(96,66,24,.5)');
        const rx = Math.round(18 + (21 - 18) * t - Math.sin(t * Math.PI) * 5);
        const ry = Math.round(-24 + (4) * t - Math.sin(t * Math.PI) * 4);
        rect(g, rx, ry, 1, 1, '#f0c95e'); rect(g, rx, ry + 1, 1, 1, 'rgba(96,66,24,.5)');
      }
      // 꼭대기 잔디·들꽃
      ellipse(g, -15, -27, 7, 2, '#63b257'); ellipse(g, 15, -27, 7, 2, '#63b257');
      ellipse(g, -17, -29, 3, 1.2, '#8fd377'); rect(g, 12, -31, 2, 2, '#fff6de'); rect(g, 11, -30, 4, 1, '#fff6de');
      rect(g, -20, -31, 2, 2, '#ffe27a'); rect(g, -21, -30, 4, 1, '#ffe27a');
      // 발치 흙부스러기
      ellipse(g, -12, -1, 4, 1.4, '#c79a5e'); ellipse(g, 10, -0.6, 3.4, 1.2, '#b98b52');
    }, 4);
  }

  // (I) 테라스 랜턴 기둥 — 따뜻한 황동 랜턴 + 작은 노란 깃발 (밤이 오면 이 자리에 빛무리가 켜집니다 · 랜턴 유리 중심 로컬 (4, -22))
  function fossilLantern() {
    return sprite('fossil_lantern', 28, 52, function (g) {
      ellipse(g, -4, -1, 7, 2.2, 'rgba(16,12,8,.36)');
      // 기둥
      rect(g, -7, -37, 4, 37, '#6d4a2a'); rect(g, -7, -37, 1, 37, '#9a7244'); rect(g, -4, -37, 1, 37, '#46301c');
      rect(g, -8, -39, 6, 2, '#4f3520'); rect(g, -8, -3, 6, 3, '#3d2a17');
      rect(g, -6, -20, 2, 3, 'rgba(98,150,92,.55)'); rect(g, -6, -28, 1, 2, 'rgba(40,26,14,.5)');
      // 팔걸이 나무 + 버팀목
      rect(g, -4, -36, 12, 2, '#5f4124'); rect(g, -4, -36, 12, 1, '#8a6238');
      poly(g, [[-4, -26], [0, -34], [2, -34], [-2, -26]], '#4f351d');
      // 사슬 + 황동 랜턴
      rect(g, 3, -34, 1, 4, '#6a6a76'); rect(g, 2, -31, 3, 1, '#8a8a98');
      rect(g, 0, -29, 9, 2, '#7a5a2c'); rect(g, 1, -30, 7, 1, '#a47c48');
      rect(g, 1, -27, 7, 10, '#7a5a2c');
      rect(g, 2, -26, 5, 8, '#ffd27a'); rect(g, 2, -26, 5, 2, '#fff0b8'); rect(g, 4, -25, 2, 6, '#fffbe6');
      rect(g, 0, -27, 1, 10, '#5a4322'); rect(g, 8, -27, 1, 10, '#5a4322');
      rect(g, 0, -17, 9, 2, '#7a5a2c'); rect(g, 2, -15, 5, 1, '#4a3a20');
      rect(g, 6, -31, 1, 1, 'rgba(255,220,150,.75)');
      // 기둥 꼭대기 작은 노란 깃발 (왼쪽으로 나부끼는 삼각 깃발)
      for (let k = 0; k < 6; k++) rect(g, -13 + k, -41 + Math.floor(k * 0.5), 1, 6 - Math.floor(k * 0.8), k < 2 ? '#ffe28a' : '#e8b84a');
    }, 4);
  }

  // (J) 발굴 작업대 — 천막 지붕(크림 캔버스 + 테라코타 띠) 아래 나무 작업대 · 발굴 도구 트레이 · 뼈 석고 모형 · 자루
  function fossilTable() {
    return sprite('fossil_table', 60, 50, function (g) {
      ellipse(g, 0, -1, 25, 4.4, 'rgba(16,12,8,.34)');
      // 천막 기둥 두 개
      rect(g, -25, -46, 3, 46, '#6d4a2a'); rect(g, -25, -46, 1, 46, '#9a7244');
      rect(g, 22, -46, 3, 46, '#6b4a2a'); rect(g, 22, -46, 1, 46, '#93703e');
      // 천막 지붕 — 살짝 처진 크림 캔버스 + 테라코타 띠 + 물결 가장자리
      poly(g, [[-28, -48], [28, -48], [30, -41], [-30, -41]], '#efe1c2');
      poly(g, [[-28, -48], [28, -48], [28.5, -46], [-28.5, -46]], '#fbf3e0');
      rect(g, -29, -44, 59, 2, '#b56b50');
      rect(g, -29, -44, 59, 1, '#cf8a6c');
      for (let x = -29; x < 30; x += 6) rect(g, x, -41, 4, 2, (Math.floor((x + 29) / 6) % 2) ? '#e2d2b0' : '#d4c29e');
      rect(g, -30, -41, 60, 1, 'rgba(96,66,38,.5)');
      // 작업대 상판 + 다리
      rect(g, -19, -20, 38, 3, '#b08654'); rect(g, -19, -20, 38, 1, '#d9b37c');
      rect(g, -19, -17, 38, 2, '#7a5432');
      rect(g, -16, -15, 3, 15, '#6d4a2a'); rect(g, 13, -15, 3, 15, '#6d4a2a');
      rect(g, -16, -15, 1, 15, '#9a7244'); rect(g, 13, -15, 1, 15, '#93703e');
      rect(g, -13, -8, 26, 2, '#6d4a2a');
      // 상판 위 — 트레이·발굴 솔·작은 뼈 모형·돋보기·유리병
      rect(g, -17, -22, 12, 2, '#8a6238'); rect(g, -16, -23, 10, 1, '#c9a469');
      rect(g, -14, -25, 5, 2, '#f2e6ca'); rect(g, -14, -25, 5, 1, '#fffaf0');
      rect(g, -7, -23, 5, 2, '#f4ead0'); rect(g, -5, -24, 1, 2, '#fffaf0');
      rect(g, 2, -26, 1, 6, '#6d4a2a'); rect(g, 3, -27, 4, 4, '#bfe0ea'); rect(g, 4, -26, 2, 2, '#e8f6fb');
      rect(g, 10, -25, 2, 5, '#cfe6dd'); rect(g, 10, -26, 2, 1, '#8a6238');
      rect(g, 14, -22, 4, 2, '#c9b78c');
    }, 4);
  }

  // (K) 흙 자루 더미 — 베이지 마대 두 포대 + 흘린 흙 + 작은 삽자루
  function fossilSack() {
    return sprite('fossil_sack', 30, 28, function (g) {
      ellipse(g, 0, -1, 13, 3.2, 'rgba(16,12,8,.34)');
      // 삽자루 (기대어 선)
      line(g, 8, -22, 11, -4, '#9a7244'); line(g, 9, -22, 12, -4, '#c99e68');
      rect(g, 6, -24, 5, 2, '#6b4a2a');
      // 뒤 포대
      ellipse(g, 3, -10, 8, 9.4, '#b89c70');
      ellipse(g, 1, -12, 5.4, 6.2, '#d9c49c');
      rect(g, 1, -20, 5, 3, '#7a5c38'); rect(g, 2, -21, 2, 1, '#5f4628');
      // 앞 포대
      ellipse(g, -5, -5.4, 8.4, 5.6, '#c9b082');
      ellipse(g, -7, -7, 5.2, 3.2, '#e2cc9e');
      rect(g, -7, -11, 4, 3, '#8a6a42'); rect(g, -6, -12, 2, 1, '#6b4f30');
      // 포대 결·꿰맨 자국
      rect(g, -11, -5, 12, 1, 'rgba(120,92,56,.4)'); rect(g, -1, -13, 1, 6, 'rgba(120,92,56,.4)');
      // 흘린 흙
      ellipse(g, -12, -1, 4, 1.4, '#b98b52'); ellipse(g, -10, -2, 2, 1, '#dcb478');
    }, 4);
  }

  // (L) 노천 안전 깃발 — 나무 말뚝에 매단 노란 삼각 깃발 + 로프 매듭 (충돌 없음)
  function fossilFlag() {
    return sprite('fossil_flag', 20, 34, function (g) {
      ellipse(g, 0, -1, 5, 1.8, 'rgba(16,12,8,.34)');
      rect(g, -1, -29, 3, 29, '#6d4a2a'); rect(g, -1, -29, 1, 29, '#9a7244'); rect(g, 1, -29, 1, 29, '#46301c');
      rect(g, -2, -31, 5, 2, '#4f3520');
      // 노란 삼각 깃발 (오른쪽으로 펄럭)
      for (let k = 0; k < 11; k++) rect(g, 2, -29 + Math.round(k * 0.45), Math.max(1, 9 - Math.floor(k * 0.75)), 1, k < 2 ? '#ffe28a' : (k % 3 === 0 ? '#f2c655' : '#e8b84a'));
      rect(g, 2, -27, 3, 1, '#b78d34');
      // 로프 매듭
      rect(g, 1, -22, 3, 1, '#f0c95e'); rect(g, 3, -21, 1, 3, '#d9b551');
    }, 4);
  }

  // (6) 광맥 바위 — 안에 박힌 광석 반점은 중립적인 청회색·금빛이라 캐기 전에는 어떤 광물인지 알 수 없습니다
  //     empty=true면 캐낸 뒤의 거친 자국만 남은 바위 (45~60초 뒤 다시 광석이 박힙니다)
  function oreNode(v, empty) {
    const k = Math.abs(Number(v) | 0) % 3;
    const dark = !!empty;
    return sprite('ore_node:' + k + (dark ? ':e' : ''), 38, 34, function (g) {
      ellipse(g, 0, -1, 14, 3.6, 'rgba(8,8,14,.38)');
      ellipse(g, -12, -2, 3.2, 1.8, '#33313e'); ellipse(g, 12, -1.5, 3, 1.6, '#33313e');
      const top = k === 1 ? -25 : (k === 2 ? -28 : -26);
      const peak = k === 2 ? 4 : (k === 1 ? -2 : 1);
      const body = dark ? '#363440' : '#4c4a58';
      const lit = dark ? '#43414f' : '#66647a';
      const hi = dark ? '#4f4d5e' : '#85839c';
      poly(g, [[-15, -2], [-14, -12], [-9, -21], [peak - 5, top], [peak + 5, top - 1], [11, -20], [15, -11], [14, -2]], body);
      poly(g, [[-11, -4], [-10, -13], [-6, -19], [peak - 4, top + 3], [peak + 2, top + 4], [6, -16], [3, -11], [-4, -8], [-8, -4]], lit);
      poly(g, [[peak - 4, top + 3], [peak + 2, top + 4], [8, -17], [3, -16], [0, -12]], hi);
      line(g, -2, -17, 3, -7, 'rgba(16,16,26,.5)');
      line(g, 4, -15, 9, -9, 'rgba(16,16,26,.42)');
      line(g, -8, -11, -4, -5, 'rgba(16,16,26,.36)');
      if (dark) {
        rect(g, -4, -12, 3, 2, '#2a2833'); rect(g, 2, -10, 4, 2, '#2a2833'); rect(g, 6, -13, 2, 2, '#2a2833');
        rect(g, -7, -6, 2, 1, '#5a5868'); rect(g, 1, -5, 3, 1, '#5a5868');
      } else {
        const spots = k === 2 ? [[-7, -12], [1, -20], [7, -11], [-9, -6], [10, -6]]
          : (k === 1 ? [[-8, -14], [2, -19], [7, -13], [-3, -8], [10, -8]] : [[-7, -13], [1, -20], [6, -12], [-2, -7], [9, -8]]);
        spots.forEach(function (p, i) {
          rect(g, p[0], p[1], 2, 2, i % 2 ? '#b8c4d2' : '#8fa0b4');
          rect(g, p[0], p[1], 1, 1, i % 2 ? '#f0f6fc' : '#d6e2ee');
          if (i === 1) rect(g, p[0] + 1, p[1] + 1, 1, 1, '#e2c067');
        });
      }
    }, 4);
  }

  // (7) 박물관 광산존 — 투명 유리 쇼케이스 (2026-12-29 ?v=20261229g)
  //     · 사용자가 보낸 박물관 유리 쇼케이스 사진처럼 — 진한 다크우드/차콜 받침대 + 얇은 금테·황동 명판,
  //       그 위로 맑은 유리 상자(모서리 얇은 금속 프레임 · 사선 유리 반사 하이라이트) · 위쪽 캐노피 조명
  //     · 한 케이스 = 2열 × 5줄 = 10칸 (세로로 긴 두 줄) · 광산존에 2동(왼쪽 0..9 앞쪽 10종, 오른쪽 10..19 뒤쪽 10종) = 20칸
  //     · 칸마다 위에서 떨어지는 따뜻한 조명 후광 + 받침 위 밝은 아이보리 광원 패드 — 그 위 정중앙에 16×16 광물 원본 도트(game.js)
  //     · 안쪽 좌표: 유리 안 x -27..27 · y -148..-28 (54×120) · 칸 26×24 → grid { l:-26, t:-148, cw:26, ch:24 } (game.js MUSEUM_ORE_GRID와 같은 자리)
  //     · 스프라이트 72×168 · ax 36 · ay 164(밑여유 4)
  function museumOreCase() {
    return sprite('museum_orecase', 72, 168, function (g) {
      // 바닥 그림자
      ellipse(g, 0, -1, 34, 3.4, 'rgba(6,6,10,.42)');

      // ── 하단 받침대 (진한 다크우드/차콜) : y -26..+2 · x -33..33 ──
      rect(g, -33, -26, 66, 26, '#251d18');
      rect(g, -33, -26, 3, 26, '#3f3026');           // 왼쪽 빛 받는 면
      rect(g, -30, -26, 1, 26, '#4d3a2c');
      rect(g, 30, -26, 3, 26, '#140f0c');            // 오른쪽 그늘
      // 윗면 립 (유리 안 조명을 받아 밝게)
      rect(g, -33, -26, 66, 2, '#7a5d3c');
      rect(g, -33, -26, 66, 1, '#a5845a');
      // 얇은 금테
      rect(g, -32, -24, 64, 1, '#c9a230');
      rect(g, -32, -24, 2, 1, '#fff3c4'); rect(g, 30, -24, 2, 1, '#fff3c4');
      // 안쪽 패널 (살짝 들어간 느낌)
      rect(g, -29, -21, 58, 16, '#1e1714');
      rect(g, -29, -21, 58, 1, '#3c2e24');
      rect(g, -29, -6, 58, 1, '#100c0a');
      rect(g, 28, -21, 1, 16, '#120d0a');
      // 황동 명판 (가운데)
      rect(g, -15, -20, 30, 11, '#7a5e20');
      rect(g, -14, -19, 28, 9, '#e2c067');
      rect(g, -14, -19, 28, 1, '#fff2bc');
      rect(g, -14, -15, 28, 5, '#c19a2e');
      rect(g, -14, -11, 28, 1, '#8a6a22');
      rect(g, -13, -18, 1, 1, '#8a6a22'); rect(g, 12, -18, 1, 1, '#8a6a22');
      rect(g, -9, -16, 18, 1, '#9a7a2a'); rect(g, -6, -14, 12, 1, '#9a7a2a');
      // 바닥 접지 플린스
      rect(g, -33, -3, 66, 3, '#1a130f');
      rect(g, -33, -3, 66, 1, '#3a2c22');
      rect(g, -35, 0, 70, 2, '#120d0a');
      rect(g, -35, 0, 70, 1, '#2a201a');

      // ── 위쪽 캐노피 (조명 갓) : y -162..-150 · x -33..33 ──
      rect(g, -33, -162, 66, 12, '#221b17');
      rect(g, -33, -162, 66, 2, '#3f3026');
      rect(g, -33, -162, 66, 1, '#614b3a');
      rect(g, -33, -162, 2, 12, '#463528');
      rect(g, 31, -162, 2, 12, '#120d0a');
      // 캐노피 아래 금테 + 유리로 내려오는 따뜻한 빛 띠
      rect(g, -33, -153, 66, 1, '#c9a230');
      rect(g, -33, -152, 66, 2, '#1a1410');
      rect(g, -27, -150, 54, 1, 'rgba(255,226,170,.85)');
      // 캐노피 앞면 작은 스포트라이트 4개
      [-24, -8, 8, 24].forEach(function (x) {
        rect(g, x - 2, -159, 4, 3, '#8a6a2a');
        rect(g, x - 1, -158, 2, 1, '#fff2c0');
      });
      // 캐노피 양끝 금장 장식
      rect(g, -33, -151, 3, 1, '#e2c067'); rect(g, 30, -151, 3, 1, '#e2c067');

      // ── 유리 상자 : x -29..29 · y -150..-26 ──
      // 유리 뒤 판 (짙은 청회색 — 유리 안쪽이 은은하게 비칩니다)
      const bg = g.createLinearGradient(0, -148, 0, -28);
      bg.addColorStop(0, '#273b4c'); bg.addColorStop(0.5, '#1d2e3c'); bg.addColorStop(1, '#111a23');
      g.fillStyle = bg; g.fillRect(-27, -148, 54, 120);

      // 2열 × 5줄 = 10칸 — 칸마다 은은한 따뜻한 후광 + 밝은 아이보리 광원 패드
      for (let c = 0; c < 2; c++) {
        for (let r = 0; r < 5; r++) {
          const x = -26 + c * 26, y = -148 + r * 24;
          // 칸 뒤판 (살짝씩 다른 톤 + 위쪽 유리 반사)
          rect(g, x + 1, y + 1, 24, 22, ((c + r) % 2) === 0 ? '#203344' : '#1b2c3a');
          rect(g, x + 1, y + 1, 24, 1, 'rgba(184,216,244,.16)');
          rect(g, x + 1, y + 1, 1, 22, 'rgba(184,216,244,.08)');
          // 천장에서 내려오는 따뜻한 조명 후광 (광물 뒤)
          const hg = g.createRadialGradient(x + 13, y + 9, 1, x + 13, y + 9, 12);
          hg.addColorStop(0, 'rgba(255,212,142,.20)'); hg.addColorStop(0.6, 'rgba(255,206,130,.07)'); hg.addColorStop(1, 'rgba(255,206,130,0)');
          g.fillStyle = hg; g.fillRect(x + 1, y + 1, 24, 22);
          // 받침 위 밝은 아이보리 광원 패드 (광물이 놓이는 자리)
          rect(g, x + 2, y + 17, 22, 1, '#fffdf4');       // 윗면 하이라이트
          rect(g, x + 2, y + 18, 22, 2, '#f6edd6');
          rect(g, x + 7, y + 18, 12, 1, '#ffffff');       // 가운데 빛
          rect(g, x + 2, y + 20, 22, 2, '#cbb890');       // 앞면
          rect(g, x + 2, y + 21, 22, 1, '#9a8762');
          rect(g, x + 2, y + 17, 1, 5, '#fff8e6'); rect(g, x + 23, y + 17, 1, 5, '#d8c7a3');
        }
      }
      // 칸 구분 — 가운데 유리 칸막이 1px + 줄마다 선반 하이라이트
      for (let r = 1; r < 5; r++) {
        const y = -148 + r * 24;
        rect(g, -26, y - 1, 52, 1, 'rgba(8,12,18,.62)');
        rect(g, -26, y, 52, 1, 'rgba(190,218,246,.12)');
      }
      rect(g, 0, -148, 1, 120, 'rgba(8,12,18,.55)');
      rect(g, -1, -148, 1, 120, 'rgba(190,218,246,.07)');
      // 유리 벽 안쪽 테두리 그림자
      rect(g, -27, -148, 1, 120, 'rgba(6,10,16,.6)');
      rect(g, 26, -148, 1, 120, 'rgba(6,10,16,.6)');
      rect(g, -27, -148, 54, 2, 'rgba(4,8,14,.42)');
      // 맑은 유리막 (아주 옅은 푸른빛)
      rect(g, -27, -148, 54, 120, 'rgba(190,225,250,.045)');
      // 유리 세로 반사광
      rect(g, -25, -146, 1, 116, 'rgba(255,255,255,.24)');
      rect(g, -23, -146, 1, 116, 'rgba(255,255,255,.08)');
      rect(g, 25, -146, 1, 116, 'rgba(255,255,255,.13)');
      // 유리 사선 반사 하이라이트 (1px 도트 계단 — 고정분, 일렁임은 game.js FX)
      for (let i = 0; i < 16; i++) rect(g, -21 + i, -141 + i, 1, 2, 'rgba(255,255,255,' + (0.08 + 0.15 * Math.sin((i / 15) * Math.PI)).toFixed(3) + ')');
      for (let i = 0; i < 9; i++) rect(g, -18 + i, -136 + i, 1, 2, 'rgba(255,255,255,' + (0.06 + 0.11 * Math.sin((i / 8) * Math.PI)).toFixed(3) + ')');

      // 얇은 금속 프레임 (어두운 차콜 + 왼쪽·위 빛 받는 모서리)
      rect(g, -29, -150, 2, 124, '#1a1512'); rect(g, -29, -150, 1, 124, '#55432f');
      rect(g, 27, -150, 2, 124, '#1a1512'); rect(g, 28, -150, 1, 124, '#0e0b09');
      rect(g, -29, -150, 58, 2, '#2a211c'); rect(g, -29, -150, 58, 1, '#6b533d');
      rect(g, -29, -28, 58, 2, '#1a1512'); rect(g, -29, -28, 58, 1, '#4c3c2f');
      rect(g, -27, -149, 54, 1, '#c9a230');   // 유리 위 얇은 금테
      rect(g, -27, -27, 54, 1, '#c9a230');    // 유리 아래 얇은 금테
      // 모서리 금속 클램프 (사진 2의 블랙 브래킷)
      [[-29, -150], [24, -150], [-29, -29], [24, -29]].forEach(function (p, i) {
        rect(g, p[0], p[1], 5, 3, '#302823');
        rect(g, p[0], p[1], 5, 1, '#6a5847');
        rect(g, p[0] + (i % 2 ? 0 : 1), p[1] + 1, 1, 1, '#d8c8b0');
      });
    }, 4);
  }

  // (7z) 🐚 박물관 화석존 — 지층별 유리 쇼케이스 (2026-12-30 ?v=20261230p)
  //     · 광산존 쇼케이스(2열×5줄)를 본떠 2열×4줄(8칸) · 스프라이트 72×144 · ax 36 · ay 140(밑여유 4)
  //     · 하단 받침대·캐노피·프레임은 진한 차콜 대신 **따뜻한 호두나무 + 황동**으로 마감(까만 외곽선 없음)
  //     · 유리 안쪽 좌표: x -27..27 · y -124..-28 (54×96) · 칸 26×24 → grid { l:-26, t:-124, cw:26, ch:24, rows:4 }
  //     · 층별 배경 톤: 1층 황토(따뜻한 흙빛) · 2층 붉은 사암(테라코타) · 3층 청회(슬레이트)
  function museumFossilCase(layer) {
    const lv = (layer === 2 || layer === 3) ? layer : 1;
    const tone = {
      1: { top: '#93794e', mid: '#7e6640', bot: '#675232', cellA: '#8a7249', cellB: '#7d6741', glow: '255,222,164', pad: '#fff7e2', padSh: '#d9c49a', plate: '#f2d489', plateD: '#b98e3f' },
      2: { top: '#956350', mid: '#805241', bot: '#684033', cellA: '#8a5c49', cellB: '#7d5140', glow: '255,206,170', pad: '#fff3e8', padSh: '#dcc0aa', plate: '#f4cf9a', plateD: '#b8835c' },
      3: { top: '#5a6d82', mid: '#4c5d70', bot: '#3d4c5d', cellA: '#526478', cellB: '#48596b', glow: '196,224,255', pad: '#f2f8ff', padSh: '#bccbd9', plate: '#cfe0f0', plateD: '#7e94aa' }
    }[lv];
    return sprite('museum_fossilcase:' + lv, 72, 144, function (g) {
      ellipse(g, 0, -1, 34, 3.4, 'rgba(40,30,20,.26)');

      // ── 하단 받침대 — 따뜻한 호두나무 + 황동 테 : y -26..0 ──
      rect(g, -33, -26, 66, 26, '#6b5136');
      rect(g, -33, -26, 3, 26, '#8f7350');
      rect(g, -30, -26, 1, 26, '#a48560');
      rect(g, 30, -26, 3, 26, '#54402b');
      rect(g, -33, -26, 66, 2, '#b08a5a');
      rect(g, -33, -26, 66, 1, '#d9b784');
      rect(g, -32, -24, 64, 1, '#e2c067');
      rect(g, -32, -24, 2, 1, '#fff3c4'); rect(g, 30, -24, 2, 1, '#fff3c4');
      rect(g, -29, -21, 58, 16, '#5a4430');
      rect(g, -29, -21, 58, 1, '#7d6244');
      rect(g, -29, -6, 58, 1, '#4a3726');
      rect(g, 28, -21, 1, 16, '#463424');
      // 황동 명판 (층 이름 글씨는 game.js) y -20..-9
      rect(g, -15, -20, 30, 11, tone.plateD);
      rect(g, -14, -19, 28, 9, tone.plate);
      rect(g, -14, -19, 28, 1, '#fff6d8');
      rect(g, -14, -11, 28, 1, tone.plateD);
      rect(g, -13, -18, 1, 1, tone.plateD); rect(g, 12, -18, 1, 1, tone.plateD);
      // 발치 플린스
      rect(g, -33, -3, 66, 3, '#4e3b29');
      rect(g, -33, -3, 66, 1, '#70583e');
      rect(g, -35, 0, 70, 2, '#402f20');
      rect(g, -35, 0, 70, 1, '#5c4832');

      // ── 위쪽 캐노피(조명 갓) : y -144..-131 ──
      rect(g, -33, -144, 66, 13, '#5f4a34');
      rect(g, -33, -144, 66, 2, '#8a6f50');
      rect(g, -33, -144, 66, 1, '#b08a5a');
      rect(g, -33, -144, 2, 13, '#7d6244');
      rect(g, 31, -144, 2, 13, '#483626');
      rect(g, -33, -134, 66, 1, '#e2c067');
      rect(g, -33, -133, 66, 2, '#4a3726');
      rect(g, -27, -131, 54, 1, 'rgba(255,226,170,.85)');
      [-24, -8, 8, 24].forEach(function (x) {
        rect(g, x - 2, -141, 4, 3, '#a68455');
        rect(g, x - 1, -140, 2, 1, '#fff2c0');
      });
      rect(g, -33, -133, 3, 1, '#e2c067'); rect(g, 30, -133, 3, 1, '#e2c067');

      // ── 유리 상자 : x -29..29 · y -126..-26 ──
      const bg = g.createLinearGradient(0, -124, 0, -28);
      bg.addColorStop(0, tone.top); bg.addColorStop(0.5, tone.mid); bg.addColorStop(1, tone.bot);
      g.fillStyle = bg; g.fillRect(-27, -124, 54, 96);
      // 2열 × 4줄 = 8칸
      for (let c = 0; c < 2; c++) {
        for (let r = 0; r < 4; r++) {
          const x = -26 + c * 26, y = -124 + r * 24;
          rect(g, x + 1, y + 1, 24, 22, ((c + r) % 2) === 0 ? tone.cellA : tone.cellB);
          rect(g, x + 1, y + 1, 24, 1, 'rgba(255,244,220,.20)');
          rect(g, x + 1, y + 1, 1, 22, 'rgba(255,244,220,.10)');
          const hg = g.createRadialGradient(x + 13, y + 9, 1, x + 13, y + 9, 12);
          hg.addColorStop(0, 'rgba(' + tone.glow + ',.24)'); hg.addColorStop(0.6, 'rgba(' + tone.glow + ',.08)'); hg.addColorStop(1, 'rgba(' + tone.glow + ',0)');
          g.fillStyle = hg; g.fillRect(x + 1, y + 1, 24, 22);
          rect(g, x + 2, y + 17, 22, 1, tone.pad);
          rect(g, x + 2, y + 18, 22, 2, tone.padSh);
          rect(g, x + 7, y + 18, 12, 1, '#ffffff');
          rect(g, x + 2, y + 20, 22, 2, '#b9a37a');
          rect(g, x + 2, y + 21, 22, 1, '#947f5c');
          rect(g, x + 2, y + 17, 1, 5, tone.pad); rect(g, x + 23, y + 17, 1, 5, '#cbb58d');
        }
      }
      for (let r = 1; r < 4; r++) {
        const y = -124 + r * 24;
        rect(g, -26, y - 1, 52, 1, 'rgba(40,30,20,.42)');
        rect(g, -26, y, 52, 1, 'rgba(255,240,214,.16)');
      }
      rect(g, 0, -124, 1, 96, 'rgba(40,30,20,.4)');
      rect(g, -1, -124, 1, 96, 'rgba(255,240,214,.08)');
      rect(g, -27, -124, 1, 96, 'rgba(50,38,24,.45)');
      rect(g, 26, -124, 1, 96, 'rgba(50,38,24,.45)');
      rect(g, -27, -124, 54, 2, 'rgba(40,30,20,.32)');
      rect(g, -27, -124, 54, 96, 'rgba(255,246,225,.05)');
      rect(g, -25, -122, 1, 92, 'rgba(255,255,255,.24)');
      rect(g, -23, -122, 1, 92, 'rgba(255,255,255,.08)');
      rect(g, 25, -122, 1, 92, 'rgba(255,255,255,.13)');
      for (let i = 0; i < 16; i++) rect(g, -21 + i, -117 + i, 1, 2, 'rgba(255,255,255,' + (0.08 + 0.15 * Math.sin((i / 15) * Math.PI)).toFixed(3) + ')');
      for (let i = 0; i < 9; i++) rect(g, -18 + i, -112 + i, 1, 2, 'rgba(255,255,255,' + (0.06 + 0.11 * Math.sin((i / 8) * Math.PI)).toFixed(3) + ')');
      // 얇은 호두·황동 프레임
      rect(g, -29, -126, 2, 100, '#6b5136'); rect(g, -29, -126, 1, 100, '#b08a5a');
      rect(g, 27, -126, 2, 100, '#5a4430'); rect(g, 28, -126, 1, 100, '#463424');
      rect(g, -29, -126, 58, 2, '#7d5f3e'); rect(g, -29, -126, 58, 1, '#c09a66');
      rect(g, -29, -28, 58, 2, '#6b5136'); rect(g, -29, -28, 58, 1, '#8f7350');
      rect(g, -27, -125, 54, 1, '#e2c067');
      rect(g, -27, -27, 54, 1, '#e2c067');
      [[-29, -126], [24, -126], [-29, -29], [24, -29]].forEach(function (p, i) {
        rect(g, p[0], p[1], 5, 3, '#8a6a44');
        rect(g, p[0], p[1], 5, 1, '#d8b784');
        rect(g, p[0] + (i % 2 ? 0 : 1), p[1] + 1, 1, 1, '#fff0cc');
      });
    }, 4);
  }

  // (7y) 🐚 박물관 화석존 — 층별 구역 명판 (76×24 · 벽에 붙는 나무 액자 + 크림 판 + 층 색 띠)
  //     · 글씨(「1층 · 황토 흙층」 / 「0 / 7종」)는 game.js drawMuseumStrataSignLabels
  function museumStrataSign(layer) {
    const lv = (layer === 2 || layer === 3) ? layer : 1;
    const band = lv === 1 ? '#c9974a' : (lv === 2 ? '#b4553c' : '#4a5d72');
    const bandL = lv === 1 ? '#e7c584' : (lv === 2 ? '#e09070' : '#8ea3b8');
    return sprite('museum_stratasign:' + lv, 76, 24, function (g) {
      rect(g, -38, -22, 76, 20, '#6b4f32');
      rect(g, -38, -22, 76, 1, '#9a7650');
      rect(g, -38, -3, 76, 1, '#4f3822');
      rect(g, -38, -22, 1, 20, '#8a6a46');
      rect(g, 37, -22, 1, 20, '#4f3822');
      rect(g, -36, -20, 72, 16, '#fbf1dc');
      rect(g, -36, -20, 72, 1, '#fffaf0');
      rect(g, -36, -5, 72, 1, '#dcc9a6');
      // 왼쪽 층 색 띠 + 작은 흙 점
      rect(g, -35, -19, 4, 14, band);
      rect(g, -35, -19, 4, 2, bandL);
      [[-36, -20], [34, -20], [-36, -5], [34, -5]].forEach(function (p) { rect(g, p[0], p[1], 2, 2, '#d8b566'); });
    }, 4);
  }

  // (7a) 박물관 광산존 오른쪽 — 화석존 자리 안전 가드(울타리) (2026-12-29 ?v=20261229d)
  //      나무 기둥 두 개 + 가로 목재 두 줄 + 노란·검정 위험 테이프. 세로로 여러 개 이어 붙이면 출입금지 가드가 됩니다
  function museumFossilFence() {
    return sprite('museum_fossil_fence', 44, 36, function (g) {
      ellipse(g, -17, -1, 6, 2.2, 'rgba(8,8,12,.32)'); ellipse(g, 17, -1, 6, 2.2, 'rgba(8,8,12,.32)');
      // 기둥 두 개
      rect(g, -20, -29, 5, 29, '#7a5630'); rect(g, -20, -29, 2, 29, '#a47c4a'); rect(g, -16, -29, 1, 29, '#4f351d');
      rect(g, 15, -29, 5, 29, '#6b4a28'); rect(g, 15, -29, 2, 29, '#907044'); rect(g, 19, -29, 1, 29, '#4a321c');
      // 기둥 꼭대기 못 머리
      rect(g, -19, -27, 2, 2, '#d8c8a4'); rect(g, 16, -27, 2, 2, '#d8c8a4');
      rect(g, -19, -9, 2, 2, '#d8c8a4'); rect(g, 16, -9, 2, 2, '#d8c8a4');
      // 가로 목재 두 줄
      rect(g, -23, -25, 46, 5, '#8a6238'); rect(g, -23, -25, 46, 2, '#b08654'); rect(g, -23, -21, 46, 1, '#5f4124');
      rect(g, -23, -12, 46, 4, '#7a5630'); rect(g, -23, -12, 46, 1, '#a07848');
      // 노란 위험 테이프 + 검정 사선
      rect(g, -23, -19, 46, 6, '#f2c53d');
      rect(g, -23, -19, 46, 1, '#ffe08a'); rect(g, -23, -14, 46, 1, '#c79a26');
      for (let x = -21; x < 23; x += 9) {
        poly(g, [[x, -19], [x + 3, -19], [x + 7, -13], [x + 4, -13]], '#2b2620');
      }
    }, 4);
  }

  // (7b-2) 박물관 광산존 오른쪽 화석존 안 — 발굴 흙 무덤과 삐져나온 뼈 조각 (바닥에 깔리는 flat 소품)
  function museumFossilPit() {
    return sprite('museum_fossil_pit', 108, 66, function (g) {
      ellipse(g, 0, -1, 50, 26, '#2a2420');
      ellipse(g, 0, -3, 45, 21, '#392f26');
      ellipse(g, -18, -8, 19, 9, '#493b2d');
      ellipse(g, 20, -6, 15, 8, '#493b2d');
      // 삐져나온 뼈 조각
      rect(g, -34, -18, 22, 4, '#d8cfae'); rect(g, -38, -20, 5, 8, '#d8cfae'); rect(g, -38, -20, 5, 3, '#efe8cc');
      rect(g, -34, -18, 22, 1, '#efe8cc');
      rect(g, 8, -31, 4, 16, '#cfc5a2'); rect(g, 6, -34, 8, 4, '#d8cfae'); rect(g, 6, -34, 8, 2, '#efe8cc');
      rect(g, 15, -13, 18, 3, '#cfc5a2'); rect(g, 29, -15, 4, 7, '#d8cfae');
      // 작은 돌과 발굴 말뚝
      rect(g, -8, -4, 5, 3, '#5a4c3c'); rect(g, 25, -22, 4, 3, '#5a4c3c'); rect(g, -35, -7, 4, 2, '#5a4c3c');
      rect(g, 32, -32, 2, 20, '#8a6a44'); rect(g, 26, -34, 14, 4, '#f2c53d');
    }, 4);
  }

  // (7b) 박물관 — 「🦴 화석존 / 준비 중」 안내 푯말 (58×54) — 밝은 크림 판 + 호두나무 테두리 + 금장 못 (글씨는 game.js)
  function museumFossilSign() {
    return sprite('museum_fossilsign', 58, 54, function (g) {
      ellipse(g, 0, -1, 15, 3, 'rgba(12,10,8,.28)');
      // 원목 기둥 + 받침
      rect(g, -2.5, -26, 5, 26, '#7a5630'); rect(g, -2, -26, 2, 26, '#a07848'); rect(g, 1, -26, 1, 26, '#4f351d');
      rect(g, -7, -3, 14, 3, '#5f4124'); rect(g, -7, -3, 14, 1, '#8a6444');
      // 호두나무 액자 + 밝은 크림 판
      rect(g, -28, -52, 56, 30, '#5f432c');
      rect(g, -28, -52, 56, 2, '#8a6444');
      rect(g, -28, -24, 56, 2, '#3c281a');
      rect(g, -28, -52, 2, 30, '#7a5638'); rect(g, 26, -52, 2, 30, '#3c281a');
      rect(g, -26, -50, 52, 24, '#f7ead0');
      rect(g, -25, -49, 50, 22, '#fdf6e6');
      rect(g, -26, -50, 52, 1, '#fffdf4');
      rect(g, -26, -27, 52, 1, '#e2c067');
      // 모서리 금장 못
      [[-25, -49], [23, -49], [-25, -30], [23, -30]].forEach(function (p) { rect(g, p[0], p[1], 2, 2, '#d8b566'); });
    }, 4);
  }

  // (7c) 광산존 — 사슬에 매달린 황동 랜턴 (16×30) · 빛무리는 game.js drawMuseumLampGlows
  function museumBrassLamp() {
    return sprite('museum_brasslamp', 16, 30, function (g) {
      rect(g, 0, -27, 1, 8, '#b88a2e');
      rect(g, -1, -22, 3, 1, '#e2c067');
      rect(g, -5, -19, 10, 2, '#8a6a2a'); rect(g, -3, -21, 6, 2, '#c9a230');
      rect(g, -4, -17, 8, 10, '#ffd27a'); rect(g, -4, -11, 8, 4, '#f2aa4c');
      rect(g, -4, -17, 8, 2, '#fff0b8'); rect(g, 0, -16, 2, 7, '#fff6dc');
      rect(g, -5, -17, 1, 10, '#c9a230'); rect(g, 4, -17, 1, 10, '#c9a230');
      rect(g, -5, -7, 10, 2, '#8a6a2a'); rect(g, -2, -5, 4, 1, '#6b5220');
      rect(g, 2, -25, 1, 1, 'rgba(255,236,180,.8)');
    }, 4);
  }

  // (7d) 광산존 — 관람 의자 앞·아래 보르도 벨벳 러너 카펫 (172×34 · 깔개라 flat:true · o.y가 카펫 가운데)
  function museumRunner() {
    return sprite('museum_runner', 172, 34, function (g) {
      rect(g, -84, -15, 168, 30, '#5e1c24');            // 짙은 보르도 바깥 테두리
      rect(g, -82, -13, 164, 26, '#8f2f36');
      rect(g, -82, -13, 164, 2, '#b43b42');
      rect(g, -82, 11, 164, 2, '#6e232b');
      // 금선 두 줄
      rect(g, -80, -11, 160, 1, '#e2c067');
      rect(g, -80, 10, 160, 1, '#e2c067');
      // 가운데 다이아 문양 + 작은 점
      for (let i = 0; i < 9; i++) {
        const x = -68 + i * 17;
        poly(g, [[x, -3], [x + 3.5, 0], [x, 3], [x - 3.5, 0]], '#c9636a');
        rect(g, x - 1, -1, 2, 2, '#f0c9a8');
      }
      for (let x = -76; x <= 76; x += 17) { rect(g, x - 1, -8, 1, 1, '#e2c067'); rect(g, x - 1, 7, 1, 1, '#e2c067'); }
      // 양 끝 술(짧은 금실)
      for (let y = -12; y <= 10; y += 3) { rect(g, -86, y, 2, 2, '#e2c067'); rect(g, 84, y, 2, 2, '#e2c067'); }
    }, 17);
  }

  // (7e) 광산존 — 출구 옆 작은 황동 바닥 랜턴 (16×26) — 로비로 돌아가는 자리를 아늑하게 알려 줍니다
  function museumExitLamp() {
    return sprite('museum_exitlamp', 16, 26, function (g) {
      ellipse(g, 0, -0.5, 6, 2, 'rgba(40,36,28,.28)');
      ellipse(g, 0, -1.5, 5, 1.8, '#8a6a2a'); ellipse(g, 0, -2.2, 4.4, 1.4, '#d8b566');
      rect(g, -1, -9, 2, 7, '#c9a230'); rect(g, -1, -9, 1, 7, '#f2d27c');
      rect(g, -5, -10, 10, 2, '#8a6a2a'); rect(g, -5, -10, 10, 1, '#c9a230');
      rect(g, -4, -18, 8, 8, '#ffd27a'); rect(g, -4, -14, 8, 4, '#f2aa4c');
      rect(g, -4, -18, 8, 1, '#fff0b8'); rect(g, 0, -17, 1, 6, '#fff6dc');
      rect(g, -5, -18, 1, 8, '#c9a230'); rect(g, 4, -18, 1, 8, '#c9a230');
      rect(g, -5, -20, 10, 2, '#8a6a2a'); rect(g, -3, -22, 6, 2, '#c9a230'); rect(g, -1, -24, 2, 2, '#f2d27c');
    }, 4);
  }

  // (7f) 🔨 2026-12-31(?v=20261231b) 광산화석존 — 보석 세공 작업대(museum_gembench · 56×52 · ax 28 · ay 48)
  //     · 호두나무 작업대 + 작은 황동 램프 + 열린 보석 상자 + 벨벳 패드 위의 원석·망치
  //     · 외곽선은 까만·초진갈색 금지 — 호두나무(#5a3d26·#6e4a2c·#8a5f3f)·황동(#c9a230)·보석 그림자 톤만 씁니다.
  //     · 가까이 가면 game.js도 [🔨 보석 세공하기] → #gemCraftModal
  function museumGemBench() {
    return sprite('museum_gembench', 56, 52, function (g) {
      // 바닥 그림자
      ellipse(g, 0, -1.5, 25, 3.4, 'rgba(84,64,48,.34)');
      // ── 작업대 다리·가로대 ──
      rect(g, -22, -11, 5, 10, '#7a5231'); rect(g, -22, -11, 1, 10, '#9a6a42');
      rect(g, 17, -11, 5, 10, '#6e4a2c'); rect(g, 21, -11, 1, 10, '#7a5231');
      rect(g, -18, -5, 36, 2, '#6e4a2c'); rect(g, -18, -5, 36, 1, '#8a5f3f');
      rect(g, -23, -1, 7, 2, '#c9a230'); rect(g, -23, -1, 7, 1, '#f2d27c');
      rect(g, 16, -1, 7, 2, '#b8902a'); rect(g, 16, -1, 7, 1, '#e2c067');
      // ── 서랍·앞판 (호두나무) ──
      rect(g, -23, -18, 46, 8, '#6e4a2c');
      rect(g, -23, -18, 46, 1, '#9a6a42');
      rect(g, -23, -11, 46, 1, '#7a5231');
      rect(g, -12, -17, 24, 5, '#8a5f3f'); rect(g, -12, -17, 24, 1, '#b58458');
      rect(g, -12, -13, 24, 1, '#6e4a2c');
      ellipse(g, 0, -14.5, 2, 1.6, '#f2d27c'); set(g, -1, -15, '#fff6d6');
      rect(g, -21, -16, 3, 3, '#c9a230'); rect(g, 18, -16, 3, 3, '#c9a230');
      // ── 상판 (넓은 호두나무 판 + 황동 모서리) ──
      rect(g, -25, -23, 50, 5, '#84573a');
      rect(g, -25, -23, 50, 2, '#b58458');
      rect(g, -25, -22, 50, 1, '#d0a06c');
      rect(g, -25, -19, 50, 1, '#7d5434');
      rect(g, -25, -23, 3, 5, '#e2c067'); rect(g, 22, -23, 3, 5, '#c9a230');
      set(g, -24, -22, '#fff2c8'); set(g, 23, -22, '#f2d27c');
      // ── 왼쪽: 작은 황동 램프 ──
      rect(g, -20, -25, 8, 2, '#8a6a2a'); rect(g, -20, -25, 8, 1, '#c9a230');
      rect(g, -17, -34, 2, 9, '#c9a230'); rect(g, -17, -34, 1, 9, '#f2d27c');
      poly(g, [[-21, -33], [-11, -33], [-14, -40], [-18, -40]], '#ffd27a');
      rect(g, -20, -33, 10, 1, '#c9a230');
      rect(g, -16, -39, 1, 5, '#fff6dc'); rect(g, -17, -37, 3, 2, '#fff0b8');
      rect(g, -18, -41, 4, 1, '#c9a230');
      // ── 가운데: 벨벳 패드 위의 원석과 망치 ──
      rect(g, -9, -24, 18, 1, '#8a2f3a'); rect(g, -8, -25, 16, 1, '#a8444e');
      set(g, -6, -25, '#c9636a'); set(g, 5, -25, '#c9636a');
      // 세공 중인 다이아 원석
      poly(g, [[-4, -31], [0, -35], [4, -31], [0, -26]], '#9fd8f0');
      poly(g, [[-2, -31], [0, -35], [2, -31], [0, -27]], '#eaf6ff');
      set(g, -1, -33, '#ffffff'); rect(g, -4, -31, 9, 1, '#c8ecfa');
      // 작은 망치
      rect(g, 8, -33, 1, 9, '#c9a469'); rect(g, 8, -33, 1, 4, '#e2bd8a');
      rect(g, 6, -36, 6, 3, '#8e96a2'); rect(g, 6, -36, 6, 1, '#c8d0da'); rect(g, 10, -34, 2, 1, '#6f7a86');
      // ── 오른쪽: 열린 보석 상자 ──
      rect(g, 11, -35, 12, 5, '#84573a'); rect(g, 11, -35, 12, 1, '#e2c067'); rect(g, 11, -31, 12, 1, '#7a5231');
      rect(g, 12, -34, 10, 2, '#a06bd8'); rect(g, 13, -34, 1, 2, '#ead4ff'); rect(g, 18, -34, 1, 2, '#ead4ff');
      rect(g, 10, -30, 14, 5, '#6e4a2c'); rect(g, 10, -30, 14, 1, '#c9a230'); rect(g, 11, -25, 12, 1, '#7a5231');
      rect(g, 11, -29, 12, 3, '#6b4e36'); rect(g, 11, -29, 12, 1, '#8a5f3f');
      set(g, 12, -28, '#e24a5a'); set(g, 13, -28, '#ffd0d6'); set(g, 15, -28, '#57c07a'); set(g, 16, -28, '#d6f7e0'); set(g, 18, -28, '#4f86d8'); set(g, 19, -28, '#c8e0ff'); set(g, 21, -28, '#fff0a0');
      // 반짝 별가루 (램프 주변·보석 위)
      rect(g, 22, -38, 1, 3, '#fff2c8'); rect(g, 21, -37, 3, 1, '#fff2c8');
      set(g, -11, -44, '#fff0b8'); set(g, -12, -30, '#fff6dc'); set(g, 5, -27, '#ffffff'); set(g, 6, -40, '#fff2c8');
    }, 4);
  }

  // (7g) 💎 2026-12-31(?v=20261231c) 광산화석존 오른쪽 — 「💎 보석 세공 공방 & 거대 광석 전시 코너」 세트
  //     · 새 소품 10종 모두 외곽선은 까만·초진갈색 금지 — 호두나무(#6e4a2c·#84573a·#a3744d·#c08a5a)·황동(#c9a230·#e2c067·#f2d27c)
  //       · 보르도 벨벳(#7a2a34·#8f2f36·#a8404a)·자수정(#6a46b0·#8f63d8·#c3a0f5)·수정(#5f9fbf·#8fd0ea·#c8eefc)·청금석(#2f4a9c·#4766c8·#7f9ce8) 톤만 사용
  //     · 큰 러그(flat) · 나무 스툴 · 원석 바구니 · 열린 광석 상자 · 벨벳 보석 진열대 · 스탠딩 황동 램프 · 광물 표본 진열장 · 거대 원석 전시대 · 작은 황동 안내판 · 벽면 보석 세공 도면
  //     · 빛무리·스포트라이트·반짝임은 game.js drawMuseumMineFX가 그립니다
  function museumGemRug() {
    return sprite('museum_gemrug', 136, 80, function (g) {
      // 양 끝 짧은 금실 술 (왼쪽 보르도 벨벳 러너 카펫과 같은 금실)
      for (let y = -32; y <= 30; y += 4) {
        rect(g, -68, y, 4, 2, '#c9a230'); rect(g, -67, y, 2, 1, '#f2d27c');
        rect(g, 64, y, 4, 2, '#c9a230'); rect(g, 65, y, 2, 1, '#f2d27c');
      }
      // 바깥 테두리 — 짙은 보르도
      rect(g, -65, -36, 130, 72, '#7a2a34');
      rect(g, -65, -36, 130, 2, '#8a303a');
      // 바탕 필드
      rect(g, -61, -31, 122, 62, '#8f2f36');
      rect(g, -61, -31, 122, 3, '#9c3840');
      rect(g, -61, 28, 122, 3, '#7f2b33');
      rect(g, -61, -28, 3, 56, '#9c3840');
      rect(g, 58, -28, 3, 56, '#7f2b33');
      // 금선 두 줄
      rect(g, -57, -28, 114, 1, '#e2c067'); rect(g, -57, 27, 114, 1, '#e2c067');
      rect(g, -57, -28, 1, 56, '#e2c067'); rect(g, 56, -28, 1, 56, '#e2c067');
      rect(g, -53, -24, 106, 1, '#c9a230'); rect(g, -53, 23, 106, 1, '#c9a230');
      rect(g, -53, -24, 1, 48, '#c9a230'); rect(g, 52, -24, 1, 48, '#c9a230');
      // 위아래 금박 점
      for (let x = -48; x <= 48; x += 8) { rect(g, x, -26, 1, 1, '#e2c067'); rect(g, x, 25, 1, 1, '#e2c067'); }
      // 가운데 큰 마름모 문양 — 금테 + 안쪽 보석 별
      line(g, 0, -21, 31, 0, '#e2c067'); line(g, 31, 0, 0, 21, '#e2c067');
      line(g, 0, 21, -31, 0, '#e2c067'); line(g, -31, 0, 0, -21, '#e2c067');
      line(g, 0, -18, 27, 0, '#c9a230'); line(g, 27, 0, 0, 18, '#c9a230');
      line(g, 0, 18, -27, 0, '#c9a230'); line(g, -27, 0, 0, -18, '#c9a230');
      poly(g, [[0, -17], [25, 0], [0, 17], [-25, 0]], '#7f2b33');
      poly(g, [[0, -11], [16, 0], [0, 11], [-16, 0]], '#a8404a');
      poly(g, [[0, -8], [2.5, 0], [0, 8], [-2.5, 0]], '#f6dcae');
      poly(g, [[-8, 0], [0, -2.5], [8, 0], [0, 2.5]], '#f6dcae');
      rect(g, -1, -1, 2, 2, '#fff6dc');
      // 좌우 작은 마름모 문양
      [-44, 44].forEach(function (cx) {
        poly(g, [[cx, -5], [cx + 5, 0], [cx, 5], [cx - 5, 0]], '#a8404a');
        rect(g, cx - 1, -1, 2, 2, '#f0c9a8');
      });
      // 양옆 금박 점
      [-52, 52].forEach(function (cx) { rect(g, cx - 1, -1, 2, 2, '#e2c067'); });
    }, 40);
  }

  // (7h) 보석 세공 공방 — 작은 나무 스툴 (보르도 벨벳 쿠션 + 호두나무 다리 · 20×20)
  function museumGemStool() {
    return sprite('museum_gemstool', 20, 20, function (g) {
      ellipse(g, 0, -1, 7.6, 2.2, 'rgba(84,64,48,.36)');
      // 호두나무 다리 + 가로대
      rect(g, -6, -9, 2, 8, '#7a5231'); rect(g, -6, -9, 1, 8, '#a3744d');
      rect(g, 4, -9, 2, 8, '#6e4a2c'); rect(g, 4, -9, 1, 8, '#84573a');
      rect(g, -5, -4, 10, 1, '#8a5f3f');
      // 나무 좌판 테두리
      rect(g, -8, -12, 16, 3, '#84573a'); rect(g, -8, -12, 16, 1, '#b58458'); rect(g, -8, -10, 16, 1, '#6e4a2c');
      // 보르도 벨벳 쿠션 + 황동 못
      ellipse(g, 0, -12, 8.4, 3.2, '#7f2b33');
      ellipse(g, 0, -13, 7.6, 2.6, '#a8404a');
      ellipse(g, -1.5, -13.6, 4.2, 1.3, '#c9636a');
      rect(g, -8, -12, 1, 2, '#e2c067'); rect(g, 7, -12, 1, 2, '#e2c067');
      set(g, -3, -15, '#ffe2c4');
    }, 4);
  }

  // (7i) 보석 세공 공방 — 원석 바구니 (버드나무 바구니에 금·자수정·석영·루비·에메랄드가 수북 · 28×32)
  function museumOreBasket() {
    return sprite('museum_orebasket', 28, 32, function (g) {
      ellipse(g, 0, -1, 11, 2.6, 'rgba(84,64,48,.36)');
      // 바구니 몸통 — 버드나무 결 사다리꼴 (밑이 좁게)
      const rw = [10.5, 10.5, 10, 9.5, 9, 8.5, 8];
      for (let i = 0; i < 7; i++) {
        const y = -15 + i * 2, w = rw[i];
        rect(g, -w, y, w * 2, 2, i % 2 ? '#a87a4e' : '#c08a5a');
        rect(g, -w, y, w * 2, 1, i % 2 ? '#c08a5a' : '#d8a878');
        for (let x = -w + 1 + (i % 2); x < w - 3; x += 5) rect(g, x, y, 3, 1, i % 2 ? '#c9956a' : '#b58458');
        rect(g, -w, y + 1, w * 2, 1, '#8a5f3f');
      }
      rect(g, 4, -14, 7, 13, 'rgba(110,74,44,.26)');   // 오른쪽 그늘
      // 굵은 나무 테두리
      rect(g, -12, -18, 24, 3, '#d8af83'); rect(g, -12, -18, 24, 1, '#f0cfa4'); rect(g, -12, -16, 24, 1, '#a3744d');
      rect(g, -13, -18, 2, 3, '#a3744d'); rect(g, 11, -18, 2, 3, '#a3744d');
      rect(g, -9, -1, 18, 2, '#7a5231'); rect(g, -9, -1, 18, 1, '#a3744d');
      // ── 바구니에 수북한 원석 더미 ──
      ellipse(g, 0, -18, 10, 4, '#8a5f3f');
      ellipse(g, -1, -20, 8.5, 3.2, '#a3744d');
      // 금 덩어리 (왼쪽)
      ellipse(g, -5, -21, 3.4, 2.6, '#c9a230'); ellipse(g, -5, -22, 2.6, 1.6, '#f2d27c'); set(g, -6, -23, '#fff6d8');
      ellipse(g, -8.5, -19, 2.2, 1.8, '#b8902a'); set(g, -9, -20, '#ffe08a');
      // 자수정 수정 (가운데) — 보랏빛 결정 세 송이
      poly(g, [[-2, -19], [0, -27.5], [2, -19]], '#8f63d8'); poly(g, [[-1, -19], [0, -27.5], [0.6, -19]], '#d9b8ff');
      poly(g, [[1.5, -19], [4.5, -25], [5.5, -19]], '#7a52c4'); poly(g, [[2.5, -19], [4.5, -25], [4.2, -19]], '#b890ee');
      poly(g, [[-6, -20], [-4.5, -25], [-3, -20]], '#6a46b0'); poly(g, [[-5, -20], [-4.5, -25], [-4.6, -20]], '#a585e6');
      // 투명 수정 (오른쪽) — 맑은 하늘빛
      poly(g, [[5, -19], [7.5, -26.5], [9.5, -19]], '#5f9fbf'); poly(g, [[6, -19], [7.5, -26.5], [8.2, -19]], '#c8eefc'); set(g, 7, -26, '#ffffff');
      poly(g, [[-2, -19], [0.5, -24], [3, -19]], '#7fb8d8'); poly(g, [[0, -19], [0.5, -24], [1.2, -19]], '#e6f8ff');
      // 루비·에메랄드·청금석 조각
      ellipse(g, 2, -19, 2.2, 1.9, '#e24a5a'); set(g, 1, -20, '#ffd0d6');
      ellipse(g, -10, -18, 2, 1.8, '#57c07a'); set(g, -11, -19, '#c8f2d8');
      ellipse(g, 10.5, -18, 1.8, 1.6, '#4766c8'); set(g, 10, -19, '#c8d8ff');
      // 반짝임
      rect(g, -8, -27, 1, 3, '#fff2c8'); rect(g, -9, -26, 3, 1, '#fff2c8');
      set(g, 11, -24, '#fff6dc'); set(g, 3, -23, '#ffffff'); set(g, -1, -24, '#fff6dc');
    }, 4);
  }

  // (7j) 보석 세공 공방 — 열린 나무 광석 상자 (호두나무 판자 상자에 금·자수정·석영·루비가 가득 · 32×30)
  function museumOreCrate() {
    return sprite('museum_orecrate', 32, 30, function (g) {
      ellipse(g, 0, -1, 13, 2.8, 'rgba(84,64,48,.36)');
      // 열린 상자 안쪽 뒤판
      rect(g, -13, -22, 26, 12, '#8a5f3f');
      rect(g, -13, -22, 26, 2, '#b58458');
      for (let x = -9; x <= 7; x += 6) rect(g, x, -20, 1, 10, '#7a5231');
      // ── 상자 안에 쌓인 광석 더미 ──
      ellipse(g, 0, -15, 11.5, 4.6, '#9a6a42');
      // 금 덩어리
      ellipse(g, -4, -17, 3.6, 2.8, '#c9a230'); ellipse(g, -4, -18, 2.8, 1.8, '#f2d27c'); set(g, -5, -19, '#fff6d8');
      ellipse(g, -8, -14, 2.4, 1.8, '#b8902a'); set(g, -9, -15, '#ffe08a');
      // 자수정 결정
      poly(g, [[0, -15], [1.5, -23], [3.5, -15]], '#8f63d8'); poly(g, [[0.8, -15], [1.5, -23], [2.2, -15]], '#d9b8ff');
      poly(g, [[3, -15], [5.5, -21], [6.5, -15]], '#7a52c4'); poly(g, [[4, -15], [5.5, -21], [5.2, -15]], '#b890ee');
      // 투명 수정
      poly(g, [[6, -15], [8.5, -23], [10.5, -15]], '#5f9fbf'); poly(g, [[7, -15], [8.5, -23], [9, -15]], '#c8eefc'); set(g, 8, -22, '#ffffff');
      poly(g, [[-11, -14], [-9.5, -19], [-8, -14]], '#7fb8d8');
      // 루비·에메랄드·청금석
      ellipse(g, -1, -14.5, 2.2, 1.8, '#e24a5a'); set(g, -2, -15, '#ffd0d6');
      ellipse(g, 11, -13.5, 2, 1.8, '#57c07a'); set(g, 11, -14, '#c8f2d8');
      ellipse(g, 1.5, -13, 2, 1.6, '#4766c8'); set(g, 1, -14, '#c8d8ff');
      // ── 앞판 (호두나무 판자) ──
      rect(g, -14, -13, 28, 13, '#84573a');
      rect(g, -14, -13, 28, 2, '#b58458'); rect(g, -14, -12, 28, 1, '#d0a06c');
      rect(g, -14, -8, 28, 1, '#6e4a2c'); rect(g, -14, -3, 28, 1, '#6e4a2c');
      // 작은 황동 명패
      rect(g, -7, -10, 14, 5, '#b8902a'); rect(g, -6, -9, 12, 3, '#f2d27c'); rect(g, -6, -9, 12, 1, '#fff6d8');
      rect(g, -4, -8, 8, 1, '#b8902a');
      // 세로 기둥 + 황동 못
      rect(g, -16, -14, 3, 14, '#a3744d'); rect(g, -16, -14, 1, 14, '#c99560');
      rect(g, 13, -14, 3, 14, '#8a5f3f'); rect(g, 13, -14, 1, 14, '#a3744d');
      set(g, -15, -12, '#f2d27c'); set(g, 14, -12, '#f2d27c'); set(g, -15, -3, '#f2d27c'); set(g, 14, -3, '#f2d27c');
      // 밑 굽
      rect(g, -14, 0, 28, 2, '#6e4a2c'); rect(g, -14, 0, 28, 1, '#8a5f3f');
    }, 4);
  }

  // (7k) 보석 세공 공방 — 벨벳 보석 진열대 (호두나무 원형 받침 + 유리 돔 속 다이아 반지 + 루비 반지·에메랄드 목걸이 · 36×44)
  function museumJewelStand() {
    return sprite('museum_jewelstand', 36, 44, function (g) {
      ellipse(g, 0, -1, 12.5, 2.8, 'rgba(84,64,48,.36)');
      // 황동 테를 두른 호두나무 원형 받침
      ellipse(g, 0, -3.5, 11, 3.2, '#6e4a2c');
      ellipse(g, 0, -4.5, 10.4, 2.6, '#a3744d');
      ellipse(g, 0, -5.2, 7, 1.6, '#e2c067');
      ellipse(g, 0, -5.6, 5, 1, '#f2d27c');
      // 기둥 (호두나무 + 황동 고리)
      rect(g, -3.5, -19, 7, 13, '#7a5231'); rect(g, -3.5, -19, 2, 13, '#a3744d'); rect(g, 2, -19, 1.5, 13, '#6e4a2c');
      rect(g, -5, -8, 10, 2, '#c9a230'); rect(g, -5, -8, 10, 1, '#f2d27c');
      rect(g, -5, -19, 10, 2, '#c9a230'); rect(g, -5, -19, 10, 1, '#f2d27c');
      // 상판 (둥근 호두나무 테이블)
      ellipse(g, 0, -21, 17, 5, '#6e4a2c');
      ellipse(g, 0, -22.5, 17, 4.6, '#a3744d');
      ellipse(g, 0, -23.5, 15.5, 3.4, '#c08a5a');
      // 상판 위 보르도 벨벳 깔개
      ellipse(g, 0, -23.5, 13, 2.8, '#8f2f36');
      ellipse(g, 0, -24, 11.5, 2, '#b43b42');
      // ── 가운데: 유리 돔 속 다이아 반지 ──
      ellipse(g, 0, -24.5, 9, 2, '#c9a230'); ellipse(g, 0, -25, 8.4, 1.5, '#e2c067');
      g.fillStyle = 'rgba(170,214,240,.30)';
      g.beginPath(); g.moveTo(-8, -25); g.arc(0, -31, 8, Math.PI, 0); g.closePath(); g.fill();
      ellipse(g, 0, -27, 3.6, 1.8, '#e2c067'); rect(g, -4, -27, 8, 1, '#e2c067');
      poly(g, [[-2.6, -28], [0, -34], [2.6, -28], [0, -26]], '#8fd0ea');
      poly(g, [[-1.2, -28], [0, -34], [1.2, -28]], '#eaf8ff');
      rect(g, 0, -31, 1, 4, '#ffffff'); set(g, -2, -30, '#ffffff');
      // 유리 돔 테두리 + 꼭지
      g.strokeStyle = 'rgba(226,244,255,.55)'; g.lineWidth = 1;
      g.beginPath(); g.arc(0, -31, 8, Math.PI, 0); g.stroke();
      rect(g, -1, -40, 2, 2, '#e2c067'); rect(g, -1, -40, 2, 1, '#fff2bc');
      // 유리 사선 반사
      for (let i = 0; i < 5; i++) rect(g, -6 + i, -36 + i, 1, 2, 'rgba(255,255,255,' + (0.5 - i * 0.08).toFixed(2) + ')');
      // ── 왼쪽: 벨벳 쿠션 위 루비 반지 ──
      rect(g, -16, -26, 8, 2, '#8f2f36'); rect(g, -16, -26, 8, 1, '#b43b42');
      ellipse(g, -12, -28, 2.8, 1.5, '#e2c067');
      rect(g, -13.5, -32, 3, 4, '#e24a5a'); set(g, -13, -32, '#ffd0d6'); set(g, -12, -30, '#ff9aa6');
      // ── 오른쪽: 에메랄드 목걸이 (금줄 + 초록 펜던트) ──
      rect(g, 9, -27, 6, 1, '#e2c067'); rect(g, 8, -28, 1, 1, '#f2d27c'); rect(g, 15, -26, 1, 1, '#f2d27c');
      rect(g, 11, -30, 3, 3, '#57c07a'); set(g, 11, -30, '#c8f2d8'); set(g, 12, -28, '#3f9a62');
      // 반짝 별가루
      rect(g, 13, -37, 1, 3, '#fff2c8'); rect(g, 12, -36, 3, 1, '#fff2c8');
      set(g, -15, -35, '#fff6dc'); set(g, 15, -33, '#fff6dc'); set(g, -5, -39, '#ffffff');
    }, 4);
  }

  // (7l) 보석 세공 공방 — 따뜻한 스탠딩 황동 램프 (황동 기둥 + 노란 패브릭 갓 · 20×60 · 불빛 헤일로는 game.js)
  function museumGemLamp() {
    return sprite('museum_gemlamp', 20, 60, function (g) {
      ellipse(g, 0, -1, 7.5, 2.2, 'rgba(84,64,48,.36)');
      // 황동 원형 밑동
      ellipse(g, 0, -3, 7.4, 2.6, '#8a6a2a');
      ellipse(g, 0, -4.2, 6.6, 2, '#c9a230');
      ellipse(g, 0, -5.2, 4.6, 1.2, '#e2c067');
      rect(g, -7, -3, 14, 2, '#6e5220');
      // 기둥 (황동 마디 장식)
      rect(g, -1.5, -40, 3, 36, '#c9a230'); rect(g, -1.5, -40, 1.5, 36, '#f2d27c'); rect(g, 1, -40, 0.5, 36, '#b8902a');
      ellipse(g, 0, -20, 2.4, 1.6, '#e2c067'); rect(g, -2, -20, 4, 1, '#8a6a2a');
      ellipse(g, 0, -30, 2, 1.4, '#e2c067');
      // 패브릭 갓 (따뜻한 노란 빛)
      poly(g, [[-5, -52], [5, -52], [9, -38], [-9, -38]], '#ffd27a');
      poly(g, [[-5, -52], [0, -52], [1, -38], [-9, -38]], '#ffe7a4');
      poly(g, [[2.5, -52], [5, -52], [9, -38], [5, -38]], '#f2aa4c');
      rect(g, -6, -52, 12, 2, '#e2c067'); rect(g, -6, -52, 12, 1, '#fff2bc');
      rect(g, -9, -39, 18, 2, '#c9a230'); rect(g, -9, -39, 18, 1, '#f2d27c');
      // 갓 세로 결
      rect(g, -3, -50, 1, 10, 'rgba(255,246,214,.7)'); rect(g, 3, -50, 1, 10, 'rgba(255,246,214,.45)');
      // 꼭지
      rect(g, -1, -53, 2, 2, '#c9a230'); ellipse(g, 0, -54.5, 1.6, 1.8, '#f2d27c'); set(g, 0, -55, '#fff6dc');
    }, 4);
  }

  // (7m) 보석 세공 공방 — 광물 표본 진열장 (빈 나무 틀을 대신하는 호두나무 큐리오 캐비닛 · 유리 없이 활짝 보이는 3칸 선반 · 52×78)
  function museumGemShelf() {
    return sprite('museum_gemshelf', 52, 78, function (g) {
      ellipse(g, 0, -1, 21, 3.2, 'rgba(84,64,48,.38)');
      // 뒤쪽 다리 2개
      rect(g, -15, -14, 3, 12, '#6e4a2c'); rect(g, 12, -14, 3, 12, '#6e4a2c');
      // 앞쪽 다리 2개 + 황동 발굽
      rect(g, -22, -14, 4, 13, '#7a5231'); rect(g, -22, -14, 1.5, 13, '#a3744d');
      rect(g, 18, -14, 4, 13, '#6e4a2c'); rect(g, 18, -14, 1.5, 13, '#84573a');
      rect(g, -22, -3, 4, 3, '#c9a230'); rect(g, -22, -3, 4, 1, '#f2d27c');
      rect(g, 18, -3, 4, 3, '#c9a230'); rect(g, 18, -3, 4, 1, '#f2d27c');
      // 서랍 앞판
      rect(g, -21, -21, 42, 8, '#6e4a2c'); rect(g, -21, -21, 42, 1, '#9a6a42'); rect(g, -21, -14, 42, 1, '#84573a');
      rect(g, -10, -19, 20, 5, '#84573a'); rect(g, -10, -19, 20, 1, '#b58458'); rect(g, -10, -15, 20, 1, '#6e4a2c');
      ellipse(g, 0, -16.5, 2.2, 1.6, '#f2d27c'); set(g, -1, -17, '#fff6dc');
      // 본체 옆 기둥 (앞 프레임)
      rect(g, -25, -70, 4, 49, '#84573a'); rect(g, -25, -70, 1, 49, '#b58458'); rect(g, -22, -70, 1, 49, '#6e4a2c');
      rect(g, 21, -70, 4, 49, '#6e4a2c'); rect(g, 21, -70, 1, 49, '#84573a'); rect(g, 24, -70, 1, 49, '#a3744d');
      // 뒤판 + 따뜻한 백라이트
      rect(g, -21, -69, 42, 48, '#7a5231');
      rect(g, -21, -69, 42, 1, '#8a5f3f');
      const bg = g.createRadialGradient(0, -44, 3, 0, -44, 34);
      bg.addColorStop(0, 'rgba(255,216,140,.36)'); bg.addColorStop(0.6, 'rgba(255,206,130,.14)'); bg.addColorStop(1, 'rgba(255,206,130,0)');
      g.fillStyle = bg; g.fillRect(-21, -69, 42, 48);
      // 선반 판 2장 + 바닥
      [-52, -32].forEach(function (y) {
        rect(g, -21, y, 42, 3, '#a3744d'); rect(g, -21, y, 42, 1, '#d8af83'); rect(g, -21, y + 2, 42, 1, '#6e4a2c');
      });
      rect(g, -21, -14, 42, 2, '#84573a'); rect(g, -21, -14, 42, 1, '#b58458');
      // ── 윗 칸 (y -69..-55): 자수정 + 투명 수정 ──
      poly(g, [[-17, -55], [-16, -64], [-13, -68], [-11, -62], [-10, -55]], '#8f63d8');
      poly(g, [[-17, -55], [-16, -64], [-13, -68], [-13, -62], [-14, -55]], '#d9b8ff');
      rect(g, -13, -66, 1, 7, 'rgba(240,230,255,.85)');
      poly(g, [[-10, -55], [-8, -61], [-6, -57], [-5, -55]], '#7a52c4');
      poly(g, [[-5, -55], [-4, -63], [-1.5, -67], [1, -61], [2, -55]], '#5f9fbf');
      poly(g, [[-5, -55], [-4, -63], [-1.5, -67], [-1.8, -61], [-2.5, -55]], '#c8eefc');
      rect(g, -2, -65, 1, 7, 'rgba(240,252,255,.9)');
      poly(g, [[2, -55], [4, -60], [6, -55]], '#7fb8d8');
      ellipse(g, 10, -57.5, 2.2, 2.2, '#e24a5a'); set(g, 9, -58, '#ffd0d6');
      ellipse(g, 15, -56.5, 2, 1.8, '#c9a230'); set(g, 14, -57, '#fff6d8');
      // ── 가운데 칸 (y -49..-35): 금 덩어리 + 에메랄드 + 유리 돔 진주 + 청금석 ──
      ellipse(g, -12, -38, 5, 3.2, '#c9a230'); ellipse(g, -12.5, -39.5, 3.4, 1.6, '#f2d27c'); set(g, -14, -40, '#fff6d8');
      poly(g, [[-6, -35], [-4, -42], [-2, -35]], '#57c07a'); poly(g, [[-4.5, -35], [-4, -42], [-4.2, -35]], '#c8f2d8');
      rect(g, -4, -41, 1, 4, 'rgba(230,255,240,.8)');
      g.fillStyle = 'rgba(170,214,240,.32)';
      g.beginPath(); g.moveTo(2, -35); g.arc(6.5, -40, 4.5, Math.PI, 0); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(226,244,255,.55)'; g.lineWidth = 1;
      g.beginPath(); g.arc(6.5, -40, 4.5, Math.PI, 0); g.stroke();
      ellipse(g, 6.5, -39, 2.2, 2, '#f0d8d0'); set(g, 6, -40, '#fff8f0');
      rect(g, 2, -35, 9, 1, '#e2c067');
      ellipse(g, 14, -38, 4, 3, '#2f4a9c'); ellipse(g, 14, -39, 3.2, 1.8, '#4766c8');
      set(g, 13, -39, '#e2c067'); set(g, 15, -38, '#e2c067'); set(g, 14, -40, '#c8d8ff');
      // ── 아랫 칸 (y -29..-15): 청금석·토파즈·반지 상자 ──
      ellipse(g, -12, -21, 6, 4.2, '#2f4a9c'); ellipse(g, -12, -22.5, 4.6, 2.2, '#4766c8'); rect(g, -15, -21, 6, 1, '#7f9ce8');
      set(g, -14, -22, '#e2c067'); set(g, -11, -21, '#e2c067'); set(g, -13, -19, '#c8d8ff'); set(g, -10, -23, '#e2c067');
      poly(g, [[-3, -15], [0, -25], [3, -15]], '#e2a93a'); poly(g, [[-1, -15], [0, -25], [1, -15]], '#ffe08a'); set(g, 0, -24, '#fff6d8');
      rect(g, 6, -21, 10, 6, '#8f2f36'); rect(g, 6, -21, 10, 1, '#c9636a'); rect(g, 6, -19, 10, 1, '#e2c067');
      rect(g, 8, -18, 6, 2, '#b43b42'); set(g, 11, -18, '#f2d27c');
      // 반짝임
      rect(g, 11, -64, 1, 3, '#fff2c8'); rect(g, 10, -63, 3, 1, '#fff2c8');
      set(g, -8, -60, '#fff6dc'); set(g, 2, -45, '#ffffff'); set(g, -16, -41, '#fff6dc');
      // 상단 크라운 몰딩 + 황동 장식
      rect(g, -26, -74, 52, 5, '#84573a'); rect(g, -26, -74, 52, 1, '#b58458'); rect(g, -26, -72, 52, 1, '#e2c067'); rect(g, -26, -70, 52, 1, '#6e4a2c');
      rect(g, -26, -74, 4, 4, '#e2c067'); rect(g, 22, -74, 4, 4, '#e2c067'); set(g, -25, -73, '#fff2bc'); set(g, 23, -73, '#fff2bc');
      rect(g, -6, -74, 12, 3, '#c9a230'); rect(g, -5, -74, 10, 1, '#f2d27c'); set(g, 0, -73, '#fff6dc');
    }, 4);
  }

  // 💎 결정 송이 한 개 — 밑면 중심 (x, y) · 너비 w · 높이 h · 꼭대기 기울기 lean. 왼쪽 면 밝게 · 오른쪽 면 어둡게 · 꼭대기 하이라이트
  function crystalPoint(g, x, y, w, h, lean, dark, mid, light, hi) {
    const tx = x + lean, ty = y - h;
    const sy = y - Math.round(h * 0.76);
    const hw = w / 2;
    // 몸통 (중간 톤)
    poly(g, [[x - hw, y], [x - hw * 0.92, sy], [tx - hw * 0.42, ty + 3], [tx, ty], [tx + hw * 0.42, ty + 3], [x + hw * 0.92, sy], [x + hw, y]], mid);
    // 왼쪽 밝은 면
    poly(g, [[x - hw, y], [x - hw * 0.92, sy], [tx - hw * 0.42, ty + 3], [tx - hw * 0.1, ty + 4], [x - hw * 0.12, sy], [x - hw * 0.16, y]], light);
    // 오른쪽 어두운 면
    poly(g, [[x + hw, y], [x + hw * 0.92, sy], [tx + hw * 0.42, ty + 3], [tx + hw * 0.2, ty + 5], [x + hw * 0.34, sy + 1], [x + hw * 0.44, y]], dark);
    // 꼭대기에서 내려오는 하이라이트 실
    rect(g, Math.round(tx) - 1, Math.round(ty) + 1, 1, Math.round(h * 0.34), hi);
    rect(g, Math.round(x - hw * 0.6), Math.round(sy) + 1, 1, Math.round((y - sy) * 0.5), hi);
  }

  // (7n) 거대 광석 전시 코너 — 호두나무 원형 전시대 위 거대 자수정·투명 수정·청금석 원석 클러스터 (80×94 · 스포트라이트·별가루는 game.js)
  function museumGeode() {
    return sprite('museum_geode', 80, 94, function (g) {
      ellipse(g, 0, -2, 34, 5, 'rgba(84,64,48,.42)');
      // ── 호두나무 원형 전시대 (받침) ──
      ellipse(g, 0, -3.5, 30, 4.4, '#6e4a2c');
      ellipse(g, 0, -5, 29, 3.4, '#84573a');
      rect(g, -25, -20, 50, 13, '#7a5231');
      rect(g, -25, -20, 4, 13, '#9a6a42'); rect(g, 21, -20, 4, 13, '#6e4a2c');
      rect(g, -26, -21, 52, 2, '#c9a230'); rect(g, -26, -21, 52, 1, '#f2d27c');
      rect(g, -26, -9, 52, 2, '#c9a230'); rect(g, -26, -9, 52, 1, '#8a6a2a');
      // 황동 안내 명판 (앞면 가운데)
      rect(g, -12, -18, 24, 8, '#b8902a'); rect(g, -11, -17, 22, 6, '#e2c067'); rect(g, -11, -17, 22, 1, '#fff2bc'); rect(g, -11, -12, 22, 1, '#c19a2e');
      rect(g, -8, -15, 16, 1, '#a07a26'); rect(g, -5, -13.5, 10, 1, '#a07a26');
      set(g, -10, -16, '#8a6a22'); set(g, 9, -16, '#8a6a22');
      // 상단 상판 (위에서 살짝 내려다보는 원형)
      ellipse(g, 0, -23, 31, 5.6, '#84573a');
      ellipse(g, 0, -24.5, 30, 5, '#b58458');
      ellipse(g, 0, -25.5, 27, 3.8, '#c99560');
      // 보르도 벨벳 천
      ellipse(g, 0, -25, 22, 3.2, '#8f2f36');
      ellipse(g, 0, -25.8, 19, 2.2, '#b43b42');
      // ── 거대 자수정 원석 (뒤쪽 받침 암석 + 수정 기둥) ──
      ellipse(g, 0, -33, 17, 8, '#7a5a82');
      ellipse(g, 0, -34, 13, 5, '#5f446e');
      // 투명 수정 (왼쪽)
      crystalPoint(g, -26, -25, 6, 20, -3, '#4f8fb0', '#7fc4de', '#c8eefc', '#ffffff');
      crystalPoint(g, -21, -26, 8, 30, -3, '#4f8fb0', '#8fd0ea', '#c8eefc', '#ffffff');
      crystalPoint(g, -15, -26, 6, 17, 2, '#5f9fbf', '#8fd0ea', '#d6f2fc', '#ffffff');
      // 자수정 (가운데) — 뒤쪽 두 송이 → 가운데 우뚝 선 큰 송이 → 앞쪽 작은 송이
      crystalPoint(g, -10, -27, 10, 40, -4, '#6a46b0', '#8f63d8', '#c3a0f5', '#f0e2ff');
      crystalPoint(g, 10, -27, 10, 42, 4, '#6a46b0', '#8f63d8', '#c3a0f5', '#f0e2ff');
      crystalPoint(g, -6, -26, 8, 25, -4, '#6a46b0', '#8f63d8', '#c3a0f5', '#f0e2ff');
      crystalPoint(g, 6, -26, 8, 27, 4, '#6a46b0', '#8f63d8', '#c3a0f5', '#f0e2ff');
      crystalPoint(g, 0, -27, 12, 56, 0, '#6a46b0', '#9a6ee0', '#d0b0f8', '#f6ecff');
      // 청금석 덩어리 + 수정 (오른쪽 앞)
      ellipse(g, 24, -32, 8, 6.5, '#2f4a9c'); ellipse(g, 23, -34.5, 6.4, 4, '#4766c8');
      ellipse(g, 27, -29, 6, 5, '#27408a'); ellipse(g, 24, -33, 3.6, 1.8, '#7f9ce8');
      rect(g, 22, -30, 6, 1, '#4766c8'); rect(g, 26, -28, 4, 1, '#2f4a9c');
      crystalPoint(g, 29, -30, 5, 12, 2, '#2f4a9c', '#4766c8', '#7f9ce8', '#c8d8ff');
      set(g, 22, -35, '#e2c067'); set(g, 25, -33, '#e2c067'); set(g, 27, -31, '#e2c067'); set(g, 24, -30, '#e2c067'); set(g, 21, -32, '#c8d8ff');
      // 벨벳 앞쪽 작은 금 덩어리·루비
      ellipse(g, -17, -27, 3.2, 2.2, '#c9a230'); ellipse(g, -17.5, -28, 2.2, 1.2, '#f2d27c'); set(g, -18, -29, '#fff6d8');
      ellipse(g, 15, -27, 2.8, 2, '#e24a5a'); set(g, 15, -28, '#ffd0d6');
      // 정적 반짝 별가루
      rect(g, 0, -86, 1, 5, '#fff6e0'); rect(g, -2, -84, 5, 1, '#fff6e0'); rect(g, -1, -85, 3, 3, '#fff6e0');
      rect(g, -14, -72, 1, 3, '#fff2d0'); rect(g, -15, -71, 3, 1, '#fff2d0');
      rect(g, 14, -74, 1, 3, '#fff2d0'); rect(g, 13, -73, 3, 1, '#fff2d0');
      rect(g, 31, -50, 1, 3, '#fff2d0'); rect(g, 30, -49, 3, 1, '#fff2d0');
      rect(g, -27, -58, 1, 3, '#eaf8ff'); rect(g, -28, -57, 3, 1, '#eaf8ff');
      set(g, -6, -62, '#ffffff'); set(g, 8, -58, '#ffffff'); set(g, 3, -72, '#ffffff');
    }, 4);
  }

  // (7o) 거대 광석 전시 코너 — 작은 황동 안내 명판 (짧은 호두나무 기둥 + 기울인 황동 판 · 18×24)
  function museumGemSign() {
    return sprite('museum_gemsign', 18, 24, function (g) {
      ellipse(g, 0, -1, 5.5, 1.9, 'rgba(84,64,48,.36)');
      // 짧은 호두나무 기둥 + 받침
      rect(g, -2, -9, 4, 9, '#7a5231'); rect(g, -2, -9, 1.5, 9, '#a3744d'); rect(g, 1, -9, 1, 9, '#6e4a2c');
      rect(g, -4, -2, 8, 2, '#84573a'); rect(g, -4, -2, 8, 1, '#b58458');
      // 살짝 기울인 황동 안내판
      rect(g, -8, -19, 16, 11, '#b8902a');
      rect(g, -7, -18, 14, 9, '#e2c067');
      rect(g, -7, -18, 14, 1, '#fff2bc'); rect(g, -7, -10, 14, 1, '#c19a2e');
      // 명판 글씨 줄 + 작은 루비 점
      rect(g, -5, -16, 8, 1, '#9a7a2a'); rect(g, -5, -14, 6, 1, '#9a7a2a'); rect(g, -5, -12, 4, 1, '#c19a2e');
      rect(g, 2, -14, 3, 2, '#e24a5a'); set(g, 2, -14, '#ffd0d6');
      set(g, -6, -17, '#8a6a22'); set(g, 6, -17, '#8a6a22');
    }, 4);
  }

  // (7p) 보석 세공 공방 — 벽면 보석 세공 도면 (호두나무 액자 + 청록 도면지에 연마 다이아·자수정 측면 도면 · st:'wall' · 64×40)
  function museumGemChart() {
    return sprite('museum_gemchart', 64, 40, function (g) {
      // 호두나무 액자 + 황동 모서리
      rect(g, -31, -34, 62, 36, '#6e4a2c');
      rect(g, -31, -34, 62, 2, '#a3744d'); rect(g, -31, -34, 2, 36, '#8a5f3f');
      rect(g, 29, -34, 2, 36, '#84573a'); rect(g, -31, 0, 62, 2, '#84573a'); rect(g, -31, 0, 62, 1, '#b58458');
      rect(g, -31, -34, 4, 4, '#e2c067'); rect(g, 27, -34, 4, 4, '#e2c067');
      rect(g, -31, -2, 4, 4, '#c9a230'); rect(g, 27, -2, 4, 4, '#c9a230');
      set(g, -30, -33, '#fff2bc'); set(g, 28, -33, '#fff2bc');
      // 청록 도면 패널
      rect(g, -27, -30, 54, 27, '#2a5a6a');
      rect(g, -27, -30, 54, 1, '#43808f'); rect(g, -27, -4, 54, 1, '#265460');
      // 도면 눈금 (은은한 점 격자)
      for (let x = -24; x <= 24; x += 6) for (let y = -27; y <= -6; y += 6) set(g, x, y, 'rgba(190,232,240,.4)');
      // ── 왼쪽: 연마한 다이아몬드 측면 도면 ──
      const cx = -13, gy = -19;
      poly(g, [[cx - 8, gy], [cx - 5, gy - 6], [cx + 5, gy - 6], [cx + 8, gy]], '#8fd0ea');
      poly(g, [[cx - 8, gy], [cx + 8, gy], [cx, gy + 8]], '#5f9fbf');
      poly(g, [[cx - 3, gy], [cx + 3, gy], [cx, gy + 8]], '#c8eefc');
      poly(g, [[cx - 1, gy], [cx + 1, gy], [cx, gy + 8]], '#f0fbff');
      line(g, cx - 8, gy, cx + 8, gy, '#f6e6b8');
      line(g, cx - 5, gy - 6, cx + 5, gy - 6, '#f6e6b8');
      line(g, cx - 8, gy, cx - 5, gy - 6, '#f6e6b8'); line(g, cx + 8, gy, cx + 5, gy - 6, '#f6e6b8');
      line(g, cx - 8, gy, cx, gy + 8, '#f6e6b8'); line(g, cx + 8, gy, cx, gy + 8, '#f6e6b8');
      line(g, cx - 3, gy, cx - 4, gy - 5, '#f6e6b8'); line(g, cx + 3, gy, cx + 4, gy - 5, '#f6e6b8');
      line(g, cx, gy, cx, gy + 8, '#f6e6b8');
      // 높이 치수선 (점선)
      for (let y = -27; y <= -12; y += 2) set(g, cx + 12, y, '#f6e6b8');
      set(g, cx + 11, -27, '#f6e6b8'); set(g, cx + 13, -27, '#f6e6b8'); set(g, cx + 11, -12, '#f6e6b8'); set(g, cx + 13, -12, '#f6e6b8');
      // ── 오른쪽: 자수정 수정 육각기둥 도면 ──
      poly(g, [[6, -9], [6, -21], [9, -27], [12, -21], [12, -9]], '#8f63d8');
      poly(g, [[6, -9], [6, -21], [9, -27], [9, -21], [8, -9]], '#d9b8ff');
      line(g, 6, -21, 9, -27, '#f6e6b8'); line(g, 9, -27, 12, -21, '#f6e6b8');
      line(g, 9, -27, 9, -9, '#f6e6b8'); line(g, 6, -21, 12, -21, '#f6e6b8');
      poly(g, [[16, -9], [17, -16], [19, -19], [21, -15], [22, -9]], '#c3a0f5');
      line(g, 16, -9, 19, -19, '#f6e6b8');
      // ── 아래 견본 줄: 보석 색 견본 4칸 ──
      [[-22, '#8f63d8'], [-16, '#e24a5a'], [-10, '#57c07a'], [-4, '#4766c8']].forEach(function (s) {
        rect(g, s[0], -9, 4, 4, '#43808f'); rect(g, s[0], -9, 4, 3, s[1]); set(g, s[0], -9, '#ffffff');
      });
      // 작은 반짝임
      set(g, -2, -24, '#fff6dc'); rect(g, 23, -23, 1, 3, '#fff6dc'); rect(g, 22, -22, 3, 1, '#fff6dc');
    }, 4);
  }

  // (7q) 💎 2026-12-31(?v=20261231k) 광산화석존 베이지 구역 위쪽 — 보석 감정사 NPC (20×26 · 아바타 2 위에 덧그림)
  //     · 버건디 벨벳 베레모를 머리 위에 얹어 이마·눈썹·두 눈을 그대로 열어 둠 (얼굴 가림 0)
  //     · 얇은 황동 금테 안경 1px — 두 눈 픽셀(로컬 (-3,-12..-11)·(2,-12..-11))은 건드리지 않고 옆·아래·브리지만 최소 픽셀
  //     · 버건디 벨벳 조끼 · 흰 셔츠 깃 · 황금 나비넥타이 · 황동 단추 · 한 손에 작은 황동 돋보기를 가슴 아래 옆으로 살짝
  //     · 외곽선은 까만·초진갈색 금지 — 부드러운 밤색·버건디·황동·크림 톤만 씁니다.
  function museumGemAppraiser() {
    return npcSprite('gem-appraiser', 2, function (g) {
      // ── 버건디 벨벳 베레모 (로컬 y -22~-18 = 아바타 머리카락 바로 위) — 이마·눈썹·눈을 가리지 않게 위로 올림
      rect(g, -4, -22, 8, 1, '#a8444e');
      rect(g, -6, -21, 11, 1, '#a8444e');
      rect(g, -7, -20, 13, 1, '#8a3340');
      rect(g, -7, -19, 14, 1, '#8a3340');
      rect(g, -5, -18, 10, 1, '#6e2833');                  // 머리와 맞닿는 밴드 (아바타 머리 첫 줄)
      rect(g, -4, -22, 4, 1, '#b85a63');                   // 윗면 하이라이트
      rect(g, -6, -21, 4, 1, '#b85a63');
      set(g, 4, -21, '#8a3340');
      rect(g, 4, -20, 2, 1, '#6e2833');                    // 오른쪽 그늘
      rect(g, 5, -19, 2, 1, '#6e2833');
      set(g, -7, -20, '#6e2833');                          // 왼쪽 끝선
      set(g, -4, -19, '#a8444e');
      set(g, -1, -22, '#6e2833');                          // 베레모 꼭지
      // 베레모 오른쪽 — 작은 루비 황동 핀
      set(g, 2, -20, '#e24a5a'); set(g, 3, -20, '#f2d27c'); set(g, 2, -19, '#c9a230');
      // ── 눈썹 한 줄 (이마를 열어 두고 눈 위를 또렷하게)
      set(g, -4, -13, '#7a5538'); set(g, -3, -13, '#7a5538');
      set(g, 2, -13, '#7a5538'); set(g, 3, -13, '#7a5538');
      // ── 얇은 황동 금테 안경 (1px · 위테 없음) — 두 눈은 그대로 두고 바깥 옆·안쪽 옆·아래·브리지만
      //    왼 렌즈: (-4,-12..-10) 옆 · (-3,-10)(-2,-10) 아래 · (-1,-12)(-1,-11) 안쪽 옆 / 오른 렌즈: x 1~4 대칭
      set(g, -4, -12, '#e2c067'); set(g, -4, -11, '#c9a230'); set(g, -4, -10, '#c9a230');
      set(g, -3, -10, '#e2c067'); set(g, -2, -10, '#c9a230');
      set(g, -1, -12, '#e2c067'); set(g, -1, -11, '#c9a230');
      set(g, 4, -12, '#e2c067'); set(g, 4, -11, '#c9a230'); set(g, 4, -10, '#c9a230');
      set(g, 3, -10, '#e2c067'); set(g, 2, -10, '#c9a230');
      set(g, 1, -12, '#e2c067'); set(g, 1, -11, '#c9a230');
      set(g, 0, -12, '#f2d27c');                           // 콧대 브리지 한 점
      // ── 황금 나비넥타이 (로컬 y -8 = 아바타 행 14, 깃 바로 아래)
      set(g, -3, -8, '#a8444e'); set(g, -2, -8, '#8a3340');
      set(g, -1, -8, '#e2c067'); set(g, 0, -8, '#f2d27c');
      set(g, 1, -8, '#8a3340'); set(g, 2, -8, '#a8444e');
      // ── 흰 셔츠 깃 + 버건디 벨벳 조끼 (아바타 몸통 행 15~19 = 로컬 y -7~-3)
      rect(g, -2, -7, 4, 1, '#fdf6e6');                    // 흰 셔츠 깃 (행 15)
      set(g, -3, -7, '#a8444e'); set(g, 2, -7, '#a8444e');
      rect(g, -4, -6, 2, 3, '#8a3340'); rect(g, 3, -6, 1, 3, '#7a2e3a');   // 조끼 앞판 좌우 (행 16~18)
      set(g, -4, -6, '#a8444e'); set(g, -4, -5, '#a8444e');                // 왼쪽 어깨 하이라이트
      set(g, -2, -6, '#a8444e');                                            // 앞판 빛
      rect(g, 1, -6, 1, 3, '#8a3340'); rect(g, 2, -6, 1, 3, '#7a2e3a');
      rect(g, -1, -6, 2, 3, '#fdf6e6');                    // 흰 셔츠 가슴 (행 16~18 · 2칸 폭)
      set(g, -1, -6, '#e2c067'); set(g, -1, -5, '#e2c067'); // 황동 단추 두 개
      set(g, -3, -5, '#f2d27c');                            // 왼쪽 가슴 작은 황동 핀
      rect(g, -3, -3, 6, 1, '#6e2833');                     // 조끼 밑단 (아바타 행 19)
      // ── 한 손에 작은 황동 돋보기 — 가슴 아래·오른쪽 옆 (얼굴·조끼 가림 0)
      set(g, 3, -4, '#f9dcc0');                             // 오른손 복원
      set(g, 4, -4, '#8a5f3f');                             // 자루
      set(g, 5, -7, '#f2d27c'); set(g, 6, -7, '#e2c067');   // 렌즈 테 (4×4)
      set(g, 4, -6, '#e2c067'); set(g, 7, -6, '#c9a230');
      set(g, 4, -5, '#c9a230'); set(g, 7, -5, '#c9a230');
      set(g, 5, -4, '#c9a230'); set(g, 6, -4, '#c9a230');
      set(g, 5, -6, '#ffffff'); set(g, 6, -6, '#cfe8f2');   // 맑은 렌즈
      set(g, 5, -5, '#cfe8f2'); set(g, 6, -5, '#a9d6e8');
      // 왼손은 조끼 밖으로 (아바타 손 픽셀 복원)
      set(g, -4, -4, '#f9dcc0');
      // 발밑 그림자
      ellipse(g, 0, 0.4, 6.4, 2.2, 'rgba(40,64,36,.2)');
    });
  }

  // (7r) 💎 2026-12-31(?v=20261231j) 보석 감정사 카운터 (58×38 · 황동 테 호두나무 카운터)
  //     · 가운데(로컬 x -10~+10 = 감정사 얼굴·상반신 자리)는 상판 위를 완전히 비움 — 저울·램프는 좌우 바깥 끝으로 낮고 작게
  //     · 왼쪽 끝: 벨벳 패드의 루비·다이아 + 작은 황동 저울 / 오른쪽 끝: 작은 황동 종 + 낮춘 작은 황동 램프
  //     · 외곽선은 까만·초진갈색 금지 — 호두나무(#84573a·#6e4a2c)·황동(#c9a230·#e2c067)·보르도 벨벳 톤만 사용
  function museumAppraiserCounter() {
    return sprite('museum_appraiser_counter', 58, 38, function (g) {
      ellipse(g, 0, -1.2, 27, 3.4, 'rgba(84,64,48,.36)');
      // ── 호두나무 카운터 몸통 ──
      rect(g, -27, -15, 54, 12, '#84573a');
      rect(g, -27, -15, 54, 2, '#a3744d');
      rect(g, -27, -6, 54, 3, '#6e4a2c');
      rect(g, -27, -4, 54, 2, '#c9a230'); rect(g, -27, -4, 54, 1, '#f2d27c');
      // 좌우 기둥
      rect(g, -27, -15, 4, 12, '#7a5231'); rect(g, -27, -15, 1.5, 12, '#a3744d');
      rect(g, 23, -15, 4, 12, '#6e4a2c'); rect(g, 26, -15, 1, 12, '#84573a');
      // 가운데 서랍 + 황동 손잡이
      rect(g, -17, -13, 34, 7, '#9a6a42'); rect(g, -17, -13, 34, 1, '#c99560'); rect(g, -17, -7, 34, 1, '#6e4a2c');
      rect(g, -14, -11.5, 28, 1, 'rgba(255,240,214,.20)');
      ellipse(g, 0, -9.5, 2.2, 1.6, '#f2d27c'); set(g, -1, -10, '#fff6dc');
      // ── 상판 (호두나무 + 황동 테두리) ──
      rect(g, -29, -21, 58, 6, '#b58458');
      rect(g, -29, -21, 58, 1.5, '#d8af83');
      rect(g, -29, -16, 58, 1, '#e2c067');
      rect(g, -29, -21, 3, 6, '#e2c067'); rect(g, 26, -21, 3, 6, '#c9a230');
      set(g, -28, -20, '#fff2c8'); set(g, 27, -20, '#f2d27c');
      // ── 상판 위 소품 — 가운데(로컬 x -10~+10 = world 250~270)는 완전히 비워 감정사 얼굴·상반신이 뻥 뚫리게 ──
      // ① 왼쪽 끝 — 벨벳 패드 위의 루비·다이아 (x -29~-24 · world 231~236)
      rect(g, -29, -24, 6, 3, '#8f2f36'); rect(g, -28, -25, 4, 1, '#b43b42');
      set(g, -29, -24, '#6e2229'); set(g, -24, -24, '#6e2229');
      poly(g, [[-28.4, -25], [-27.4, -28.4], [-26.4, -25], [-27.4, -24.3]], '#e24a5a');
      poly(g, [[-27.9, -25], [-27.4, -28.4], [-27.5, -25]], '#ffb8c0'); set(g, -27.2, -27.4, '#fff0f2');
      poly(g, [[-25.8, -25], [-25.1, -27.6], [-24.4, -25], [-25.1, -24.3]], '#9fd8f0');
      set(g, -25.5, -26.4, '#eefaff'); set(g, -24.8, -26, '#ffffff');
      // ② 왼쪽 — 작은 황동 저울 (cx -17 · world 243 · 기둥 7px · 그릇이 world 237~249 · 얼굴과 8px 이상 떨어짐)
      ellipse(g, -17, -21.4, 3.2, 1.4, '#c9a230'); ellipse(g, -17, -22, 2.2, 0.9, '#f2d27c');
      rect(g, -17.8, -28.4, 1.6, 7, '#c9a230'); rect(g, -17.8, -28.4, 0.8, 7, '#f2d27c');
      rect(g, -21.2, -28.8, 8.4, 1.2, '#e2c067'); rect(g, -21.2, -28.8, 8.4, 0.6, '#fff2bc');
      ellipse(g, -17, -29.9, 1.2, 1.2, '#f2d27c'); set(g, -17.4, -30.1, '#fff6dc');
      line(g, -21, -27.4, -22.2, -25.4, '#c9a230'); line(g, -21, -27.4, -19.8, -25.4, '#c9a230');
      line(g, -13, -27.4, -14.2, -25.4, '#c9a230'); line(g, -13, -27.4, -11.8, -25.4, '#c9a230');
      ellipse(g, -21.2, -24.8, 2, 1.1, '#e2c067'); ellipse(g, -12.8, -24.8, 2, 1.1, '#e2c067');
      ellipse(g, -21.2, -25.2, 1.4, 0.6, '#fff2bc'); ellipse(g, -12.8, -25.2, 1.4, 0.6, '#fff2bc');
      // ③ 오른쪽 — 작은 황동 종 (가운데 +13.5 · world 273.5)
      ellipse(g, 13.5, -22.4, 2.4, 1.2, '#c9a230');
      ellipse(g, 13.5, -25, 2.4, 2.4, '#e2c067'); rect(g, 11.1, -25.2, 4.8, 2.2, '#e2c067');
      rect(g, 11.7, -26.6, 1.1, 1.8, '#fff2bc'); ellipse(g, 13.5, -27.6, 1, 1, '#f2d27c');
      // ④ 오른쪽 끝 — 낮춘 작은 황동 램프 (world 277~287)
      rect(g, 21.4, -28.4, 1.6, 7.2, '#c9a230'); rect(g, 21.4, -28.4, 0.8, 7.2, '#f2d27c');
      ellipse(g, 22.2, -21.2, 3.4, 1.5, '#c9a230'); ellipse(g, 22.2, -21.6, 2.4, 0.9, '#f2d27c');
      poly(g, [[19, -30.4], [25.4, -30.4], [26.8, -26.8], [17.6, -26.8]], '#ffd27a');
      poly(g, [[19, -30.4], [22.2, -30.4], [22.5, -26.8], [17.6, -26.8]], '#ffe7a4');
      rect(g, 18.6, -30.8, 7.2, 1.4, '#e2c067'); rect(g, 17.6, -27.6, 9.6, 1.2, '#e2c067');
      set(g, 22, -29.4, '#fff6dc'); set(g, 21, -28.2, '#fff6dc');
      // 반짝 별가루 — 소품 위쪽에만 (가운데·얼굴 위 금지)
      set(g, -27, -29, '#fff2c8'); set(g, 17, -31, '#fff6dc');
      rect(g, 27, -31.4, 1, 2, '#fff2c8'); rect(g, 26.5, -31, 2, 1, '#fff2c8');
      set(g, -13, -31, '#fff0b8');
    }, 4);
  }

  // (8) 박물관 광산존 옆 — 아직 막혀 있는 화석존 입구 (나무 판자 바리케이드 + 안내판). 판 위 글씨는 game.js가 그림
  function museumFossilGate() {
    return sprite('museum_fossil_gate', 64, 74, function (g) {
      ellipse(g, 0, -1, 28, 4, 'rgba(8,8,12,.32)');
      ellipse(g, 0, -46, 27, 21, '#3f3933');
      rect(g, -27, -46, 54, 44, '#3f3933');
      ellipse(g, 0, -47, 23, 17, '#57504a');
      rect(g, -23, -47, 46, 43, '#57504a');
      rect(g, -23, -47, 3, 43, '#6f675f');
      ellipse(g, 0, -45, 18, 13, '#14131a');
      rect(g, -18, -45, 36, 41, '#14131a');
      [[-22, -38, 44], [-23, -28, 46], [-22, -18, 44]].forEach(function (q) {
        rect(g, q[0], q[1], q[2], 8, '#8a5f3a'); rect(g, q[0], q[1], q[2], 2, '#b07d4f'); rect(g, q[0], q[1] + 6, q[2], 1, '#5f3f26');
        for (let x = q[0] + 8; x < q[0] + q[2] - 4; x += 16) rect(g, x, q[1] + 3, 2, 2, '#3f2a1a');
      });
      poly(g, [[-16, -40], [-11, -40], [16, -12], [11, -12]], '#6b4828');
      poly(g, [[16, -40], [11, -40], [-16, -12], [-11, -12]], '#5f3f26');
      // 윗면 안내판 (글씨는 game.js가 그림)
      rect(g, -29, -68, 58, 17, '#3f3527');
      rect(g, -27, -66, 54, 13, '#e8dcc0'); rect(g, -27, -66, 54, 2, '#f8f0dc'); rect(g, -27, -55, 54, 2, '#c2b598');
      rect(g, -31, -69, 3, 19, '#3f3527'); rect(g, 28, -69, 3, 19, '#3f3527');
      // 작은 뼈다귀 장식 (안내판 왼쪽)
      rect(g, -25, -60, 6, 1, '#8a6a48'); rect(g, -26, -61, 2, 2, '#8a6a48'); rect(g, -21, -61, 2, 2, '#8a6a48');
      rect(g, -26, -59, 2, 2, '#8a6a48'); rect(g, -21, -59, 2, 2, '#8a6a48');
    }, 4);
  }

  /* ------------------------------------------------------------------ 🦕 2026-12-31(?v=20261231g) 공룡 화석존 미세 다듬기 소품 */
  //  · 외곽선 까만/초진갈색 금지 — 호두나무(#5a3d26·#6e4a2c·#8a5f3f·#a3744d·#b58458) · 황동(#c9a230·#e2c067·#f2d27c) · 석회/이보리(#f3e8cf) · 보르도 벨벳(#5e1c24·#8f2f36·#b43b42)만 씁니다.
  // 🧵 중앙 붉은 벨벳 카펫 러너 (36×112 · 깔개라 flat:true · o.y가 카펫 한가운데 · 로비 museum_carpet과 톤·금테 통일)
  function museumDinoCarpet() {
    return sprite('museum_dinocarpet', 36, 112, function (g) {
      // 양 끝 금실 술 (위·아래)
      for (let x = -17; x <= 16; x += 3) {
        rect(g, x, -56, 1, 4, '#e2c067');
        if ((x + 17) % 6 === 0) rect(g, x, -55, 1, 2, '#f2d27c');
        rect(g, x, 52, 1, 4, '#e2c067');
        if ((x + 17) % 6 === 0) rect(g, x, 53, 1, 2, '#f2d27c');
      }
      // 바깥 테두리 — 짙은 보르도
      rect(g, -18, -52, 36, 104, '#5e1c24');
      rect(g, -18, -52, 36, 1, '#7a2a34');
      rect(g, -18, 51, 36, 1, '#4a141b');
      // 바탕 필드
      rect(g, -15, -49, 30, 98, '#8f2f36');
      rect(g, -15, -49, 30, 2, '#b43b42');
      rect(g, -15, 47, 30, 2, '#7a2830');
      rect(g, -15, -47, 2, 94, '#9c3840');
      rect(g, 13, -47, 2, 94, '#7f2b33');
      // 금선 두 줄
      rect(g, -12, -47, 24, 1, '#e2c067');
      rect(g, -12, 46, 24, 1, '#e2c067');
      rect(g, -12, -47, 1, 94, '#e2c067');
      rect(g, 11, -47, 1, 94, '#c9a230');
      rect(g, -9, -44, 18, 1, '#c9a230');
      rect(g, -9, 43, 18, 1, '#c9a230');
      rect(g, -9, -44, 1, 88, '#c9a230');
      rect(g, 8, -44, 1, 88, '#c9a230');
      // 가운데 다이아 문양 9개 + 좌우 금박 점
      for (let i = 0; i < 9; i++) {
        const y = -38 + i * 9.5;
        poly(g, [[0, y - 3.2], [3.4, y], [0, y + 3.2], [-3.4, y]], '#c9636a');
        rect(g, -1, Math.round(y) - 1, 2, 2, '#f0c9a8');
        set(g, -10, Math.round(y), '#e2c067'); set(g, 9, Math.round(y), '#e2c067');
      }
      // 위·아래 끝 큰 마름모 장식
      [-41.5, 41.5].forEach(function (y) {
        poly(g, [[0, y - 4.5], [5, y], [0, y + 4.5], [-5, y]], '#e2c067');
        poly(g, [[0, y - 3], [3.2, y], [0, y + 3], [-3.2, y]], '#8f2f36');
        rect(g, -1, Math.round(y) - 1, 2, 2, '#f6dcae');
      });
    }, 56);
  }

  // 🛋️ 2026-12-31(?v=20261231i) 공룡 화석존 — 카펫 좌우 대칭 «낮고 폭신한 등받이 없는 보르도 벨벳 갤러리 벤치» (52×20 · ax 26 · ay 4 · 정면 가로형)
  //     · 루브르·런던 자연사 박물관 스타일의 낮은 투프티드 오토만 벤치 — 등받이·팔걸이 없이 가로로 길게(50px 폭)
  //     · 보르도 벨벳 쿠션(윗면 3줄 + 앞면 3줄) · 은은한 터프팅 딤플 3개(짙은 와인 홈 + 아주 작은 황동 핀) · 윗면 광택 한 줄
  //     · 얇은 황동 배관 몰딩(금테) + 호두나무 프레임(가운데 작은 황동 마름모 장식) + 날씬한 다리 4개(앞다리 2 · 뒤다리 2) + 황동 발끝 캡
  //     · 외곽선은 까만·초진갈색 금지 — 호두나무(#5a3d26·#6e4a2c·#7a5231·#8a5f3f·#a3744d)·황동(#8a6a2a·#a97a2a·#c9a230·#e2c067·#f2d27c·#fff2bc)·보르도 벨벳(#5e1c24·#6a2229·#7a2830·#82303a·#8f2f36·#9c3840·#a8404a·#b43b42·#c9636a·#d87a80)만 사용
  //     · 바닥(y 0)에서 쿠션 윗면(-13)까지 14px — 캐릭터(20×26) 키보다 훨씬 낮아 벤치 뒤로 지나가도 시야를 가리지 않고, 앞에서 앉으면 종아리가 앞판 위로 내려옵니다
  function museumLuxeBench() {
    return sprite('museum_luxe_bench', 52, 20, function (g) {
      // 바닥 그림자
      ellipse(g, -0.5, 0.5, 23.5, 2.1, 'rgba(84,64,48,.24)');

      // ── 뒤쪽 다리 2개 (가운데 안쪽 · 한 톤 어둡게) ──
      rect(g, -15, -3, 2, 3, '#5a3d26');
      rect(g, 13, -3, 2, 3, '#5a3d26');
      set(g, -15, -3, '#6e4a2c'); set(g, 13, -3, '#6e4a2c');
      rect(g, -15, 0, 2, 1, '#8a6a2a');
      rect(g, 13, 0, 2, 1, '#8a6a2a');

      // ── 앞쪽 다리 2개 (날씬한 호두나무 3px · 양 끝) ──
      rect(g, -22, -3, 3, 2, '#6e4a2c');
      set(g, -22, -3, '#a3744d'); set(g, -22, -2, '#a3744d'); set(g, -20, -3, '#5a3d26'); set(g, -20, -2, '#5a3d26');
      rect(g, 19, -3, 3, 2, '#6e4a2c');
      set(g, 19, -3, '#a3744d'); set(g, 19, -2, '#a3744d'); set(g, 21, -3, '#5a3d26'); set(g, 21, -2, '#5a3d26');
      // 발끝 작은 황동 캡 (2줄 · 다리보다 1px 넓게)
      rect(g, -23, -1, 4, 1, '#c9a230');
      set(g, -23, -1, '#f2d27c'); set(g, -22, -1, '#e2c067'); set(g, -21, -1, '#c9a230'); set(g, -20, -1, '#a97a2a');
      rect(g, -23, 0, 4, 1, '#8a6a2a'); set(g, -23, 0, '#a97a2a');
      rect(g, 19, -1, 4, 1, '#c9a230');
      set(g, 22, -1, '#f2d27c'); set(g, 21, -1, '#e2c067'); set(g, 20, -1, '#c9a230'); set(g, 19, -1, '#a97a2a');
      rect(g, 19, 0, 4, 1, '#8a6a2a'); set(g, 22, 0, '#a97a2a');

      // ── 호두나무 프레임 가로대 (행 -6..-4 · 48px) ──
      rect(g, -24, -6, 48, 1, '#a3744d');           // 윗면 하이라이트
      rect(g, -24, -5, 48, 1, '#7a5231');           // 앞면
      rect(g, -24, -4, 48, 1, '#5a3d26');           // 아래 그늘
      set(g, -24, -6, '#8a5f3f'); set(g, 23, -6, '#8a5f3f');
      // 양 끝 황동 모서리 장식
      rect(g, -24, -5, 2, 1, '#c9a230'); set(g, -24, -5, '#e2c067');
      rect(g, 22, -5, 2, 1, '#c9a230'); set(g, 23, -5, '#e2c067');
      // 가운데 작은 황동 마름모 장식
      set(g, -1, -6, '#e2c067'); set(g, 0, -6, '#e2c067');
      set(g, -2, -5, '#c9a230'); set(g, -1, -5, '#f2d27c'); set(g, 0, -5, '#e2c067'); set(g, 1, -5, '#c9a230');
      set(g, -1, -4, '#c9a230'); set(g, 0, -4, '#8a6a2a');

      // ── 얇은 황동 배관 몰딩 — 쿠션과 프레임 사이 한 줄 금테 (행 -7) ──
      rect(g, -24, -7, 48, 1, '#c9a230');
      rect(g, -14, -7, 28, 1, '#e2c067');
      set(g, -24, -7, '#e2c067'); set(g, 23, -7, '#e2c067');

      // ── 보르도 벨벳 쿠션 (행 -13..-8) — 윗면은 밝게, 앞면은 깊은 와인으로 부푼 입체 ──
      // 뒤쪽 윗모서리(행 -13 · 44px)
      rect(g, -22, -13, 44, 1, '#a8404a');
      set(g, -22, -13, '#8f2f36'); set(g, 21, -13, '#8f2f36');
      rect(g, -14, -13, 28, 1, '#c9636a');           // 윗면 광택 한 줄
      // 윗면(행 -12 · 48px)
      rect(g, -24, -12, 48, 1, '#b43b42');
      set(g, -24, -12, '#9c3840'); set(g, 23, -12, '#9c3840');
      rect(g, -17, -12, 34, 1, '#c9636a');           // 은은한 벨벳 광택 띠
      rect(g, -12, -12, 2, 1, '#d87a80'); rect(g, 10, -12, 2, 1, '#d87a80');   // 작은 광택 점
      // 앞쪽 둥근 입술(행 -11 · 50px) — 왼쪽 밝고 오른쪽 어둡게
      rect(g, -25, -11, 50, 1, '#a8404a');
      rect(g, -25, -11, 10, 1, '#b43b42');
      rect(g, 15, -11, 10, 1, '#9c3840');
      // 앞면 위(행 -10 · 50px)
      rect(g, -25, -10, 50, 1, '#8f2f36');
      rect(g, -25, -10, 12, 1, '#9c3840');
      rect(g, 13, -10, 12, 1, '#82303a');
      // 앞면 아래(행 -9 · 50px)
      rect(g, -25, -9, 50, 1, '#82303a');
      rect(g, -25, -9, 12, 1, '#8f2f36');
      rect(g, 13, -9, 12, 1, '#7a2830');
      // 밑단(행 -8 · 48px) — 살짝 들여 둥근 실루엣
      rect(g, -24, -8, 48, 1, '#7a2830');
      rect(g, -24, -8, 4, 1, '#6a2229'); rect(g, 20, -8, 4, 1, '#6a2229');
      set(g, -24, -11, '#9c3840'); set(g, 24, -11, '#8f2f36');   // 양 끝 둥근 음영
      set(g, -25, -10, '#9c3840'); set(g, 24, -10, '#7a2830');
      set(g, -25, -9, '#8f2f36'); set(g, 24, -9, '#7a2830');

      // ── 터프팅 딤플 3개 — 윗면의 작은 와인 홈 → 입술에 1px 황동 핀 (큰 노란 단추 금지) ──
      [-17, 16].forEach(function (cx) {
        set(g, cx, -12, '#7a2830');                                                    // 윗면의 작은 홈
        set(g, cx - 1, -11, '#8f2f36'); set(g, cx, -11, '#5e1c24'); set(g, cx + 1, -11, '#8f2f36');   // 입술 홈 1px
        set(g, cx - 1, -10, '#7a2830'); set(g, cx, -10, '#e2c067'); set(g, cx + 1, -10, '#7a2830');   // 작은 황동 핀 1px
        set(g, cx, -9, '#8a3340');                                                     // 아래로 잦아드는 결
      });
      // 가운데 딤플 (2px 황동 핀)
      set(g, -1, -12, '#7a2830'); set(g, 0, -12, '#7a2830');
      set(g, -2, -11, '#8f2f36'); set(g, -1, -11, '#5e1c24'); set(g, 0, -11, '#5e1c24'); set(g, 1, -11, '#8f2f36');
      set(g, -2, -10, '#7a2830'); set(g, -1, -10, '#e2c067'); set(g, 0, -10, '#c9a230'); set(g, 1, -10, '#7a2830');
      set(g, -1, -9, '#8a3340'); set(g, 0, -9, '#8a3340');
      // 딤플 사이로 부푼 결 (은은한 세로 음영)
      [-9, 8].forEach(function (px) {
        set(g, px, -11, '#9c3840'); set(g, px, -10, '#82303a'); set(g, px, -9, '#7a2830');
      });
    }, 4);
  }

  // 🖼️ 벽면 공룡 시대 포스터 액자 (52×42 · 호두나무 액자 + 금테 · 4종: strata 지층 단면 / fern 고사리 / volcano 화산 풍경 / footprint 발자국)
  function museumDinoPoster(v) {
    return sprite('museum_dinoposter:' + v, 52, 42, function (g) {
      // 호두나무 액자 + 황동 모서리
      rect(g, -24, -34, 48, 36, '#6e4a2c');
      rect(g, -24, -34, 48, 2, '#a3744d');
      rect(g, -24, -34, 2, 36, '#8a5f3f');
      rect(g, 22, -34, 2, 36, '#84573a');
      rect(g, -24, 0, 48, 2, '#84573a');
      rect(g, -24, 0, 48, 1, '#b58458');
      // 금테
      rect(g, -21, -32, 42, 1, '#e2c067'); rect(g, -21, -3, 42, 1, '#c9a230');
      rect(g, -21, -32, 1, 29, '#e2c067'); rect(g, 20, -32, 1, 29, '#c9a230');
      // 모서리 금장 못
      rect(g, -24, -34, 4, 4, '#e2c067'); rect(g, 20, -34, 4, 4, '#e2c067');
      rect(g, -24, -2, 4, 4, '#c9a230'); rect(g, 20, -2, 4, 4, '#c9a230');
      set(g, -23, -33, '#fff2bc'); set(g, 22, -33, '#fff2bc');
      // 액자 속 종이 (이보리)
      rect(g, -20, -31, 40, 28, '#f3e8cf');
      rect(g, -20, -31, 40, 1, '#fffaf0');
      if (v === 'fern') {
        // 🌿 고사리·양치식물 실루엣 — 은은한 올리브 그린
        rect(g, -19, -30, 38, 24, '#f3ebd4');
        rect(g, -19, -8, 38, 3, '#e4cfa4'); rect(g, -19, -8, 38, 1, '#f0e0bc');
        const frond = function (bx, tipX, tipY, col, dark) {
          line(g, bx, -7, tipX, tipY, col);
          const n = 7;
          for (let i = 1; i <= n; i++) {
            const k = i / n;
            const x = Math.round(bx + (tipX - bx) * k), y = Math.round(-7 + (tipY + 7) * k);
            const len = Math.round((1 - k * 0.72) * 5);
            if (len < 1) continue;
            for (let j = 1; j <= len; j++) {
              set(g, x - j, y - (j >> 1) - 1, i % 2 ? col : dark);
              set(g, x + j, y - (j >> 1) - 1, i % 2 ? dark : col);
            }
          }
          set(g, tipX, tipY, dark);
        };
        frond(-8, -14, -27, '#7f9a5c', '#5f7a44');
        frond(6, 14, -26, '#8aa862', '#6d8a4e');
        [[-3, -12], [2, -14], [-15, -10], [15, -11], [0, -10], [-11, -17], [10, -17]].forEach(function (p) { set(g, p[0], p[1], '#9cbf74'); });
      } else if (v === 'volcano') {
        // 🌋 화산·야자수 미니 풍경 — 따뜻한 노을 톤
        rect(g, -19, -30, 38, 9, '#f2c98a');
        rect(g, -19, -21, 38, 8, '#eeb877');
        rect(g, -19, -13, 38, 4, '#e3a463');
        ellipse(g, 10, -25, 4, 4, '#fff0bc'); ellipse(g, 10, -25, 2.6, 2.6, '#ffe08a');
        // 화산 — 테라코타 산
        poly(g, [[-19, -9], [-7, -25], [-3, -25], [15, -9]], '#a3744d');
        poly(g, [[-7, -25], [-3, -25], [2, -19], [-9, -15]], '#b58458');
        // 분화구 연기
        ellipse(g, -5, -27, 3.6, 2, '#d6b998'); ellipse(g, -1, -28.6, 2.4, 1.4, '#e7d8b6'); ellipse(g, -8, -28.6, 2, 1.2, '#e7d8b6');
        // 용암 줄기
        line(g, -5, -24, -7, -16, '#d9643a'); line(g, -5, -24, -1, -15, '#e8824a'); set(g, -5, -24, '#f6b25a');
        // 땅
        rect(g, -19, -9, 38, 4, '#c99a6b'); rect(g, -19, -9, 38, 1, '#d9b07c');
        // 야자수 — 오른쪽
        rect(g, 12, -17, 2, 8, '#8a6444'); rect(g, 12, -17, 1, 8, '#a3744d');
        line(g, 13, -17, 6, -21, '#6f8a4e'); line(g, 13, -17, 18, -20, '#6f8a4e');
        line(g, 13, -17, 7, -14, '#7f9a5c'); line(g, 13, -17, 18, -14, '#7f9a5c');
        set(g, 6, -21, '#8aa862'); set(g, 18, -20, '#8aa862');
        // 공룡 발자국 3개
        [[-14, -7], [-10, -8], [-6, -6]].forEach(function (p) { rect(g, p[0], p[1], 2, 1, '#8a6444'); set(g, p[0] + 1, p[1] - 1, '#8a6444'); });
      } else if (v === 'footprint') {
        // 🦶 공룡 발자국 — 모래빛 바탕에 세 발가락 발자국 사선 행렬
        rect(g, -19, -30, 38, 24, '#f0e3c6');
        rect(g, -19, -30, 38, 1, '#fbf4e2');
        rect(g, -19, -14, 38, 2, '#e4cfa4');
        const print = function (cx, cy, col) {
          ellipse(g, cx, cy + 1.5, 1.8, 1.4, col);
          rect(g, cx - 3, cy - 1, 1, 1, col); rect(g, cx - 4, cy, 1, 1, col);
          rect(g, cx, cy - 2, 1, 1, col); rect(g, cx, cy - 3, 1, 1, col);
          rect(g, cx + 3, cy - 1, 1, 1, col); rect(g, cx + 4, cy, 1, 1, col);
        };
        print(-13, -22, '#a3744d'); print(-4, -17, '#a3744d'); print(6, -21, '#b58458'); print(13, -12, '#b58458');
        // 작은 고사리 잎
        line(g, -16, -6, -11, -9, '#7f9a5c'); line(g, -14, -7, -14, -10, '#7f9a5c'); set(g, -12, -9, '#8aa862');
        line(g, 4, -7, 8, -10, '#7f9a5c'); set(g, 8, -10, '#8aa862'); line(g, 6, -8, 5, -10, '#7f9a5c');
      } else {
        // 🪨 지층 단면 (기본 strata) — 모래 → 황토 → 테라코타 → 붉은 사암
        const cols = ['#efe0bf', '#e8cf9e', '#e0b47c', '#cd8a5e', '#b9794f'];
        for (let i = 0; i < 5; i++) {
          const y0 = -30 + i * 5;
          rect(g, -19, y0, 38, 5, cols[i]);
          for (let x = -19; x < 19; x++) set(g, x, y0 + ((x >> 2) % 2 ? 1 : 0), i === 0 ? '#f7eed8' : 'rgba(122,82,48,.28)');
        }
        rect(g, -19, -5, 38, 1, '#8a6444');
        // 지층 속 화석 자국 — 암모나이트 나선 · 뼈 조각 · 조개
        ellipse(g, -9, -21, 3.2, 2.8, '#b9794f'); ellipse(g, -9, -21, 2.2, 1.9, '#f3e8cf'); ellipse(g, -9, -21, 1.2, 1, '#b9794f'); set(g, -9, -21, '#f3e8cf');
        for (let i = 0; i < 4; i++) rect(g, 4 + i * 3, -20 - (i % 2), 2, 1, '#8a6444');
        for (let i = 0; i < 4; i++) rect(g, 3 + i * 3, -12 + (i % 2), 2, 1, '#f3e8cf');
        for (let i = 0; i < 5; i++) rect(g, -15 + i * 2, -8 + (i % 2), 1, 1, '#e2c067');
      }
    }, 4);
  }

  // 📋 미니 안내 입간판 (60×40 · 호두나무+황동 보드 · 한글 제목·부제는 game.js drawMuseumContents가 그림)
  function museumDinoSign() {
    return sprite('museum_dinosign', 60, 40, function (g) {
      ellipse(g, 0, -0.5, 15, 3, 'rgba(84,64,48,.26)');
      // 호두나무 받침 + 기둥
      rect(g, -11, -3, 22, 3, '#6e4a2c'); rect(g, -11, -3, 22, 1, '#a3744d');
      rect(g, -2, -14, 4, 12, '#8a5f3f'); rect(g, -2, -14, 1, 12, '#b58458');
      // 나무 액자 보드 + 금테
      rect(g, -28, -36, 56, 24, '#6e4a2c');
      rect(g, -28, -36, 56, 2, '#a3744d');
      rect(g, -28, -36, 2, 24, '#8a5f3f');
      rect(g, 26, -36, 2, 24, '#84573a');
      rect(g, -28, -14, 56, 2, '#84573a'); rect(g, -28, -14, 56, 1, '#b58458');
      rect(g, -25, -33, 50, 1, '#e2c067'); rect(g, -25, -15, 50, 1, '#c9a230');
      rect(g, -25, -33, 1, 19, '#e2c067'); rect(g, 24, -33, 1, 19, '#c9a230');
      // 짙은 청록 판 (현판과 한 세트)
      rect(g, -24, -32, 48, 17, '#123c40');
      rect(g, -24, -32, 48, 1, '#2b6a6c');
      rect(g, -24, -16, 48, 1, 'rgba(10,36,39,.8)');
      // 모서리 금장 못
      rect(g, -27, -35, 3, 3, '#e2c067'); rect(g, 24, -35, 3, 3, '#e2c067');
      rect(g, -27, -15, 3, 3, '#c9a230'); rect(g, 24, -15, 3, 3, '#c9a230');
      set(g, -26, -34, '#fff2bc'); set(g, 25, -34, '#fff2bc');
    }, 4);
  }

  // 🖃 기념 스탬프 책상 (48×40 · 호두나무 작은 책상 + 벨벳 잉크 패드 + 황동 도장 + 펼친 방명록)
  function museumStampDesk() {
    return sprite('museum_stampdesk', 48, 40, function (g) {
      ellipse(g, 0, -1, 22, 3.4, 'rgba(84,64,48,.28)');
      // 호두나무 다리·서랍·상판
      rect(g, -20, -11, 4, 10, '#6e4a2c'); rect(g, -20, -11, 1, 10, '#9a6a42');
      rect(g, 16, -11, 4, 10, '#6e4a2c'); rect(g, 19, -11, 1, 10, '#8a5f3f');
      rect(g, -17, -5, 34, 2, '#6e4a2c'); rect(g, -17, -5, 34, 1, '#8a5f3f');
      rect(g, -21, -20, 42, 10, '#6e4a2c');
      rect(g, -21, -20, 42, 1, '#9a6a42');
      rect(g, -21, -11, 42, 1, '#5a3d26');
      rect(g, -11, -18, 22, 6, '#8a5f3f'); rect(g, -11, -18, 22, 1, '#b58458'); rect(g, -11, -13, 22, 1, '#6e4a2c');
      ellipse(g, 0, -15.4, 2, 1.6, '#f2d27c'); set(g, -1, -16, '#fff6d6');
      rect(g, -19, -18, 3, 3, '#c9a230'); rect(g, 16, -18, 3, 3, '#c9a230');
      rect(g, -23, -25, 46, 5, '#84573a');
      rect(g, -23, -25, 46, 2, '#b58458');
      rect(g, -23, -23, 46, 1, '#d0a06c');
      rect(g, -23, -21, 46, 1, '#7d5434');
      rect(g, -23, -25, 3, 5, '#e2c067'); rect(g, 20, -25, 3, 5, '#c9a230');
      set(g, -22, -24, '#fff2c8');
      // ① 벨벳 잉크 패드 (왼쪽)
      rect(g, -21, -29, 13, 4, '#6e4a2c');
      rect(g, -20, -29, 11, 2, '#8f2f36'); rect(g, -19, -29, 9, 1, '#b43b42');
      rect(g, -21, -26, 13, 1, '#c9a230');
      // ② 기념 도장 (가운데) — 호두나무 손잡이 + 황동 테 + 벨벳 도장면
      rect(g, -5, -34, 4, 6, '#8a5f3f'); rect(g, -5, -34, 1, 6, '#b58458');
      ellipse(g, -3, -34.5, 2.4, 1.4, '#c9a230'); set(g, -4, -35, '#fff2bc');
      rect(g, -7, -29, 8, 2, '#e2c067'); rect(g, -7, -29, 8, 1, '#fff2bc');
      rect(g, -7, -27, 8, 2, '#8f2f36'); rect(g, -6, -27, 6, 1, '#b43b42');
      // ③ 펼친 방명록 (오른쪽) — 이보리 종이 + 금장 모서리 + 작은 공룡 도장 자국
      rect(g, 2, -30, 19, 5, '#f3e8cf');
      rect(g, 2, -30, 19, 1, '#fffaf0'); rect(g, 2, -26, 19, 1, '#c8b38e');
      rect(g, 11, -30, 1, 5, '#c8b38e');
      for (let i = 0; i < 3; i++) rect(g, 4, -28 + i * 1.6, 6, 1, '#d9c9a8');
      for (let i = 0; i < 2; i++) rect(g, 13, -28 + i * 1.6, 7, 1, '#d9c9a8');
      rect(g, 14, -27, 2, 2, '#8f2f36'); set(g, 14, -28, '#b43b42'); set(g, 16, -28, '#b43b42');
      rect(g, 2, -30, 2, 2, '#e2c067'); rect(g, 19, -30, 2, 2, '#c9a230');
    }, 4);
  }

  function objectSprite(o) {
    switch (o.kind) {
      // 🦕 2026-12-31(?v=20261231g) 공룡 화석존 — 중앙 벨벳 러너·시대 포스터 액자·미니 안내 입간판·기념 스탬프 책상
      case 'museum_dinocarpet': return museumDinoCarpet();
      case 'museum_dinoposter': return museumDinoPoster(o.v || 'strata');
      case 'museum_dinosign': return museumDinoSign();
      case 'museum_stampdesk': return museumStampDesk();
      case 'sun_balustrade': return sunBalustrade();
      case 'sun_bush': return sunBush();
      case 'sun_flower': return sunFlower(o.tint);
      case 'sun_lily': return sunLily();
      case 'sun_lantern': return sunLantern();
      case 'sun_tree': return sunTree();
      case 'sun_rock': return sunRock();
      case 'sun_owl': return sunOwl(o.frame);
      case 'sun_sotdae': return sunSotdae();
      case 'sun_gate': return sunGate();
      case 'silphi': return silphiSprite(o.frame ? 1 : 0);
      case 'tree': return o.fruit ? fruitTree(o.size, o.fruit, o.stage) : tree(o.size);
      case 'cherry': return cherryTree(o.size);
      case 'xmas_tree': return xmasTree();
      case 'snowman': return snowman(o.tint);
      case 'gift': return giftBox(o.tint);
      case 'poinsettia': return poinsettia();
      case 'bush': return bush();
      case 'house':
      case 'bakery':
      case 'shop': return house(o);
      case 'mafia_hall': return mafiaHall(o);
      // 🪑 공방 가구점 — 건물과 실내 소품·털보 아저씨
      case 'workshop': return workshopBuilding(o);
      case 'workshop_counter': return workshopCounter();
      case 'craftsman': return craftsman();
      case 'workbench': return workbench();
      case 'wood_pile': return woodPile();
      case 'show_bed': return showBed();
      case 'show_night': return showNight();
      case 'show_table': return showTable();
      case 'show_chair': return showChair();
      case 'show_shelf': return showShelf();
      case 'show_rug': return showRug(o.v || 0);
      case 'sample_stand': return sampleStand();
      case 'show_lamp': return showLamp();
      case 'wall_tools': return wallTools();
      // 🏡 집 계단 — 밟으면 위·아래층으로
      case 'stairs_up': return stairsUp();
      case 'stairs_down': return stairsDown();
      // 🐾 유기동물 분양소 — 건물과 실내 소품
      case 'shelter': return shelterBuilding(o);
      case 'quest_npc': return questNpc();
      case 'cage': return cage(o.sp, o.c);
      case 'shelter_counter': return shelterCounter();
      case 'shelter_staff': return shelterStaff();
      // 💇 동네 미용실 — 건물과 실내 소품·미용사
      case 'salon': return salonBuilding(o);
      case 'salon_mirror': return salonMirror();
      case 'salon_chair': return salonChair();
      case 'salon_basin': return salonBasin();
      case 'salon_products': return salonProducts();
      case 'salon_tanning': return salonTanning();
      case 'stylist': return stylist();
      // 🥃 바닷가 재즈바 「로우 타이드」 — 건물과 실내 소품·마스터
      case 'jazzbar': return jazzBarBuilding(o);
      case 'jazzsign': return jazzSign();
      case 'jazz_shelf': return jazzShelf();
      case 'jazz_bar': return jazzBarCounter();
      case 'jazz_stool': return jazzStool();
      case 'jazz_piano': return jazzPiano();
      case 'jazz_table': return jazzTable();
      case 'jazz_chair': return jazzChair(o);
      case 'jazz_wall_sign': return jazzWallSign();
      case 'jazz_master': return jazzMaster();
      case 'feed_sack': return feedSack();
      // 🏬 상가별 실내 소품
      case 'bread_rack': return breadRack(o);
      case 'bread_basket': return breadBasket();
      case 'flour_sack': return flourSack();
      case 'jar_shelf': return jarShelf();
      case 'goods_rack': return goodsRack();
      case 'produce_bin': return produceBin();
      case 'wall_photo': return wallPhoto();
      case 'pet_toy': return petToy();
      case 'water_bowl': return waterBowl();
      case 'magazine_rack': return magazineRack();
      case 'hair_board': return hairBoard();
      case 'pub_dealer': return pubDealer();
      case 'dartboard': return dartboard();
      case 'pub_notice': return pubNotice();
      case 'mafia_notice': return mafiaNotice();
      case 'coat_rack': return coatRack();
      case 'mafia_sideboard': return mafiaSideboard();
      case 'wall_paw': return wallPaw();
      // ♠️ 홀덤펍 — 건물과 실내 소품
      case 'holdem_pub': return holdemPub(o);
      case 'holdem_table': return holdemTable();
      case 'holdem_stool': return holdemStool();
      case 'pub_bar': return pubBar();
      case 'pub_shelf': return pubShelf();
      case 'pub_lamp': return pubLamp();
      case 'pub_wall_sign': return pubWallSign();
      case 'pub_barrel': return pubBarrel();
      case 'mafia_table': return mafiaTable();
      case 'mafia_chair': return mafiaChair();
      case 'candle': return candle();
      case 'sconce': return sconce();
      case 'mafia_emblem': return mafiaEmblem();
      case 'mafia_rug': return mafiaRug();
      case 'merchant': return merchant();
      case 'crate': return crate();
      case 'fishspot': return fishingSpot();
      case 'gather': return gatherPlant(o.item, o.stage, o.size);
      case 'well': return well();
      case 'board': return townBoard();
      case 'bench': return bench(o.facing === 'left');
      case 'lamp': return lamp();
      case 'postbox': return postbox();
      case 'mailbox': return mailbox(o.tint);
      case 'fence_h': return fenceH();
      case 'fence_v': return fenceV();
      case 'flower': return flower(o.tint);
      case 'bushflower': return bushFlower();
      case 'reed': return reed();
      case 'rock': return rock();
      case 'pot': return pot();
      case 'plant': return pot();
      case 'signpost': return signpost();
      case 'sign': return houseSign();
      case 'cat': return shrinkSprite(catSprite(0), 0.66);
      case 'cow': return shrinkSprite(cowSprite(0), 0.9);
      case 'chicken': return shrinkSprite(chickenSprite(0), 0.5);
      case 'hay': return hayBale();
      case 'trough': return waterTrough();
      case 'ranchname': return ranchSign();
      case 'wheat': return wheat(o.stage);
      case 'bed': return bed();
      case 'table': return table();
      case 'chair': return chair();
      case 'rug': return rug();
      case 'shelf': return shelf();
      case 'counter': return o.shop ? counterShop() : counter();
      case 'oven': return oven();
      case 'baker': return baker();
      case 'window': return wallWindow();
      case 'wall_clock': return wallClock();
      case 'wall_frame': return wallFrame();
      case 'wall_shelf': return wallShelf();
      case 'wall_menu': return wallMenu();
      case 'wall_goods': return wallGoods();
      case 'wall_portrait': return wallPortrait();
      case 'flowerbox': return flowerBox();
      case 'parasol': return parasol(o.tint);
      case 'beachtowel': return beachTowel(o.tint);
      case 'sandcastle': return sandcastle();
      case 'driftwood': return driftwood();
      case 'beachsign': return beachSign();
      // ⛺ 동쪽 캠핑장 · 공원 소품 (2026-12-18)
      case 'tent': return tent();
      case 'hammock': return hammock();
      case 'picnicblanket': return picnicBlanket();
      case 'logseat': return logSeat();
      case 'vending': return vendingMachine();
      case 'campfire': return campfireBase();
      case 'garland': return garland();
      case 'campsign': return campSign();
      case 'sleeping_bag': return sleepingBag();
      case 'lantern': return campLantern();
      case 'tent_rug': return tentRug();
      case 'tent_table': return tentTable();
      case 'tent_cushion': return tentCushion();
      case 'camp_box': return campBox();
      case 'camp_backpack': return campBackpack();
      case 'exitmat': return exitMat();
      case 'lamp_floor': return floorLamp();
      // 🪨 비밀 동굴 — 입구와 동굴 안 소품·도인
      case 'cave': return caveEntrance();
      case 'cave_torch': return caveTorch();
      case 'cave_crystal': return caveCrystal();
      case 'cave_rock': return caveRock();
      case 'cave_hermit': return caveHermit();
      // 🏴‍☠️ 고잉 울프호 · 해적 선장 · 선실 소품 (2026-12-20)
      case 'going_merry': return goingMerryShip();
      case 'pirate_captain': return pirateCaptain();
      case 'merry_wheel': return merryWheel();
      case 'merry_table': return merryTable();
      case 'merry_chair': return merryChair();
      case 'merry_hole': return merryHole(!!o.repaired);
      case 'merry_lamp': return merryLamp();
      // 🏛️ 마을 박물관 (실내 소품) — 2026-12-27
      case 'museum_column': return museumColumn();
      case 'museum_statue': return museumStatue();
      case 'museum_arch': return museumArch(o.v || 'lobby');
      case 'museum_roomtitle': return museumRoomTitle();
      case 'museum_plaque': return o.st === 'board' ? museumStatusBoard() : (o.st === 'wall' ? museumWallPlaque() : museumPlaque());
      case 'museum_donor_board': return museumDonorBoard();
      case 'museum_bigtank': return museumBigTank();
      case 'museum_log': return museumLog();
      case 'museum_plantpot': return museumPlantPot();
      case 'museum_wateringcan': return museumWateringCan();
      case 'museum_bench': return museumBench();
      case 'museum_luxe_bench': return museumLuxeBench();
      case 'museum_banner': return museumBanner();
      case 'museum_carpet': return museumCarpet();
      case 'museum_zone': return museumZone(o.v || 'plant');
      case 'museum_stand': return null;   // 🌿 온실 화단·수반 안 전시 자리 — 알맹이(식물 아이콘·미기증)는 game.js drawMuseumContents가 그림
      case 'museum_tank': return museumTank();
      case 'museum_bugcase': return museumBugcase();
      case 'museum_mine': return museumMine();
      case 'museum_desk': return museumDesk();
      case 'museum_curator': return museumCurator();
      // 🏛️ 4관 컨셉 리뉴얼 (?v=20261228a)
      case 'museum_stanchion': return museumStanchion();
      case 'museum_lamp': return museumFloorLamp();
      case 'museum_woodlamp': return museumWoodLamp();
      case 'museum_hangpot': return museumHangingPot();
      case 'museum_bed': return o.v === 'moss' ? museumBedMoss() : (o.v === 'sand' ? museumBedSand() : museumBedCrop());
      case 'museum_bedsign': return museumBedSign();
      case 'museum_fountain': return museumFountain();
      case 'museum_gardenshelf': return museumGardenShelf();
      case 'museum_corallamp': return museumCoralLamp();
      case 'museum_butterflyframe': return museumButterflyFrame();
      case 'museum_studydesk': return museumStudyDesk();
      // 해파리 펜던트 조명·고래/상어 모빌은 흔들림이 있어 game.js drawMuseumContents가 매 프레임 직접 그립니다
      case 'museum_jelly': return null;
      case 'museum_mobile': return null;
      case 'museum': return museumBuilding(o);
      // ⛏️ 광물·깊은 광산·광차·박물관 광산존 (2026-12-29 ?v=20261229b · ?v=20261229d 출구 아치·전시관 확대·화석존 가드 · ?v=20261229h 정통 탄광 리뉴얼)
      case 'cave_mine_arch': return caveMineArch();
      case 'mine_exit_arch': return caveMineArch();   // 깊은 광산 출구 레일 왼쪽 끝 갱도 아치 — 비밀 동굴과 같은 그림
      case 'cave_rail': case 'mine_rail': return caveRail();
      case 'cave_cart': return caveCart();
      case 'mine_cart': return o.load === 'ore' ? mineOreCart() : caveCart();   // 광석 실은 장식 광차 / 출구 광차
      case 'mine_beam': return mineBeam(!!o.lantern);
      case 'mine_lantern': case 'museum_minelamp': return mineLantern();
      case 'mine_lantern_post': return mineLanternPost();
      case 'mine_buffer': return mineBuffer();
      case 'mine_crate': return mineCrate();
      case 'mine_barrel': return mineBarrel();
      case 'mine_sack': return mineSack();
      case 'mine_tools': return mineTools();
      case 'mine_deepdoor': return mineDeepDoor();
      case 'mine_deepsign': return mineDeepSign();
      case 'ore_node': return oreNode(o.v || 0, !!o.empty);
      // 🦴 공룡 화석 발굴터 (2026-12-30 ?v=20261230k)
      case 'fossil_entrance': return fossilEntrance();
      case 'fossil_node': return fossilNode(o.layer || 1, o.v || 0, !!o.empty);
      case 'fossil_layersign': return fossilLayerSign();
      case 'fossil_steps': return fossilSteps();
      case 'fossil_lantern': return fossilLantern();
      case 'fossil_crate': return fossilCrate();
      case 'fossil_rock': return fossilRock(o.layer || 1);
      case 'fossil_bones': return fossilBones();
      case 'fossil_stairs': return fossilStairs();
      case 'fossil_table': return fossilTable();
      case 'fossil_sack': return fossilSack();
      case 'fossil_flag': return fossilFlag();
      case 'museum_orecase': return museumOreCase();
      case 'museum_fossilcase': return museumFossilCase(o.layer || 1);
      case 'museum_stratasign': return museumStrataSign(o.layer || 1);
      case 'museum_fossil_gate': return museumFossilGate();
      case 'museum_fossilsign': return museumFossilSign();
      case 'museum_fossil_fence': return museumFossilFence();
      case 'museum_fossil_pit': return museumFossilPit();
      case 'museum_brasslamp': return museumBrassLamp();
      case 'museum_runner': return museumRunner();
      case 'museum_exitlamp': return museumExitLamp();
      case 'museum_gembench': return museumGemBench();
      // 💎 2026-12-31(?v=20261231c) 광산화석존 오른쪽 — 보석 세공 공방 & 거대 광석 전시 코너
      case 'museum_gemrug': return museumGemRug();
      case 'museum_gemstool': return museumGemStool();
      case 'museum_orebasket': return museumOreBasket();
      case 'museum_orecrate': return museumOreCrate();
      case 'museum_jewelstand': return museumJewelStand();
      case 'museum_gemlamp': return museumGemLamp();
      case 'museum_gemshelf': return museumGemShelf();
      case 'museum_geode': return museumGeode();
      case 'museum_gemsign': return museumGemSign();
      case 'museum_gemchart': return museumGemChart();
      // 💎 2026-12-31(?v=20261231d) 광산화석존 베이지 구역 위쪽 — 보석 감정사 NPC + 감정 카운터
      case 'gem_appraiser': return museumGemAppraiser();
      case 'museum_appraiser_counter': return museumAppraiserCounter();
      default: return null;
    }
  }

  function buildObjects(world) {
    return world.objects.map(function (o, i) {
      // 밀·채집물·텃밭 밭칸·고양이·목장 동물은 자라는 단계나 움직임마다 그림이 달라서 game.js가 그때그때 그립니다
      // (배 구멍·발광버섯 램프도 퀘스트 진행에 따라 그림/빛이 달라져 game.js가 그립니다)
      if (o.kind === 'wheat' || o.kind === 'gather' || o.kind === 'plot' || o.kind === 'cat' ||
          o.kind === 'cow' || o.kind === 'chicken' || o.kind === 'merry_hole' || o.kind === 'merry_lamp' ||
          o.kind === 'fossil_node' || o.kind === 'museum_dinostand') return null;   // 🦴 화석 노드는 game.js가 상태(타격·균열·진행률)에 따라 직접 그립니다 · 🦕 공룡 전시대·골격도 game.js가 기증 현황에 따라 직접 그림
      const s = objectSprite(o);
      return {
        o: o,
        sprite: s,
        x: o.x * TILE,
        y: o.y * TILE,
        sortY: o.y * TILE,
        i: i
      };
    }).filter(function (b) { return b && b.sprite; });
  }

  return {
    TILE: TILE,
    C: C,
    shade: shade,
    hash2: hash2,
    rect: rect,
    ellipse: ellipse,
    poly: poly,
    line: line,
    buildGround: buildGround,
    buildSnowGround: buildSnowGround,
    // 남쪽 해변 곡선 경계 — 발자국이 실제 모래사장 위에서만 찍히도록 game.js가 그대로 씁니다
    coastTopY: coastTopY,
    coastSeaY: coastSeaY,
    snowCapFor: snowCapFor,
    backdrop: backdrop,
    buildObjects: buildObjects,
    objectSprite: objectSprite,
    bugSprite: bugSprite,
    drawBugSprite: drawBugSprite,
    windowGeom: windowGeom,
    itemCanvas: itemCanvas,
    museumPlantIcon: museumPlantIcon,
    museumMobileShape: museumMobileShape,
    drawGrillFish: drawGrillFish,
    furnitureSprite: furnitureSprite,
    catSprite: catSprite,
    petSprite: petSprite,
    petRestSprite: petRestSprite,
    owlWalkSprite: owlWalkSprite,
    PET_SCALE: PET_SCALE,
    PET_PAL: PET_PAL,
    cowSprite: cowSprite,
    chickenSprite: chickenSprite,
    farmPlot: farmPlot,
    xmasTree: xmasTree,
    xmasLights: XMAS_LIGHTS,
    lightColors: LIGHT_COLORS,
    garlandBulbs: garlandBulbs,
    GARLAND_HALF: GARLAND_HALF,
    sprite: sprite
  };
})();
