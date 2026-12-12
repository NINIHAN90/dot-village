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
    let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      g.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  /* ---------------- 마을 바닥 ---------------- */
  function tileChar(world, tx, ty) {
    const row = world.map[ty];
    if (!row) return '.';
    return row[tx] || '.';
  }

  function paintTile(g, tx, ty, world) {
    const ch = tileChar(world, tx, ty);
    const x = tx * TILE, y = ty * TILE;
    const n = hash2(tx, ty, 1);
    const at = (dx, dy) => tileChar(world, tx + dx, ty + dy);

    if (ch === '~') {
      const coarse = hash2(tx >> 1, ty >> 1, 2);
      rect(g, x, y, TILE, TILE, coarse > 0.82 ? C.waterDeep : C.water);
      // 잔물결
      for (let i = 0; i < 2; i++) {
        const wy = y + 3 + Math.floor(hash2(tx, ty, 10 + i) * 11);
        const wx = x + 2 + Math.floor(hash2(tx, ty, 20 + i) * 8);
        rect(g, wx, wy, 4 + (i ? 2 : 0), 1, 'rgba(214,246,255,.55)');
      }
      if (n > 0.9) ellipse(g, x + 8, y + 9, 2.6, 1.2, 'rgba(255,255,255,.22)');
      // 물가 거품
      if (at(0, -1) !== '~' && at(0, -1) !== 'b') rect(g, x, y, TILE, 1, 'rgba(226,250,255,.85)');
      if (at(0, 1) !== '~' && at(0, 1) !== 'b') rect(g, x, y + TILE - 1, TILE, 1, 'rgba(96,176,200,.30)');
      if (at(-1, 0) !== '~' && at(-1, 0) !== 'b') rect(g, x, y, 1, TILE, 'rgba(226,250,255,.45)');
      if (at(1, 0) !== '~' && at(1, 0) !== 'b') rect(g, x + TILE - 1, y, 1, TILE, 'rgba(96,176,200,.28)');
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
      rect(g, x, y, TILE, TILE, C.sand);
      for (let i = 0; i < 4; i++) {
        const sx = x + Math.floor(hash2(tx, ty, 30 + i) * 14);
        const sy = y + Math.floor(hash2(tx, ty, 40 + i) * 14);
        rect(g, sx, sy, 1, 1, i % 2 ? C.sandDark : C.sandLight);
      }
      if (at(0, -1) === '.') rect(g, x, y, TILE, 1, C.sandLight);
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
      return;
    }

    if (ch === '=') {
      const coarse = hash2(tx >> 1, ty >> 1, 9);
      const tone = coarse > 0.84 ? '#ded5c1' : (coarse < 0.22 ? '#d0c6b1' : C.stone);
      rect(g, x, y, TILE, TILE, tone);
      // 우물을 둘러싼 둥근 장식
      const ddx = tx + 0.5 - 32, ddy = ty + 0.5 - 19.6;
      const rad = Math.sqrt(ddx * ddx + ddy * ddy);
      if (rad > 4.2 && rad < 4.8) rect(g, x, y, TILE, TILE, 'rgba(132,118,94,.13)');
      // 8px 높이 벽돌, 줄마다 반 칸씩 어긋나게 (줄눈은 은은하게)
      const joint = '#c9bfa8';
      rect(g, x, y + 7, TILE, 1, joint);
      const off = (ty % 2) ? 0 : 8;
      rect(g, x + (off + 15) % 16, y, 1, 7, joint);
      rect(g, x + off, y + 8, 1, 8, joint);
      rect(g, x + 2, y + 1, 6, 1, 'rgba(255,255,255,.24)');
      rect(g, x + 9, y + 10, 5, 1, 'rgba(255,255,255,.16)');
      if (n > 0.86) rect(g, x + 4, y + 11, 2, 1, 'rgba(112,138,96,.34)');
      if (n > 0.94) rect(g, x + 10, y + 3, 3, 1, 'rgba(150,130,104,.35)');
      // 광장 가장자리 테두리돌
      if (at(0, -1) !== '=') rect(g, x, y, TILE, 2, C.stoneDark);
      if (at(0, 1) !== '=') rect(g, x, y + TILE - 2, TILE, 2, '#b3a892');
      if (at(-1, 0) !== '=') rect(g, x, y, 2, TILE, C.stoneDark);
      if (at(1, 0) !== '=') rect(g, x + TILE - 2, y, 2, TILE, '#b3a892');
      return;
    }

    if (ch === '#') {
      const base = n > 0.66 ? C.dirt2 : C.dirt;
      rect(g, x, y, TILE, TILE, base);
      for (let i = 0; i < 5; i++) {
        const sx = x + Math.floor(hash2(tx, ty, 50 + i) * 15);
        const sy = y + Math.floor(hash2(tx, ty, 60 + i) * 15);
        rect(g, sx, sy, i === 0 ? 2 : 1, 1, i % 2 ? C.dirtDark : C.dirtLight);
      }
      // 흙길 가장자리 풀
      if (at(0, -1) === '.') rect(g, x, y, TILE, 1, 'rgba(122,187,108,.55)');
      if (at(-1, 0) === '.') rect(g, x, y, 1, TILE, 'rgba(122,187,108,.4)');
      return;
    }

    // 풀밭 — 2x2 타일 덩어리로 밝기를 살짝 달리해 넓은 잔디도 단조롭지 않게
    const patch = hash2(tx >> 1, ty >> 1, 3);
    const base = patch > 0.74 ? C.grass3 : (patch < 0.28 ? C.grass2 : C.grass);
    rect(g, x, y, TILE, TILE, base);
    for (let i = 0; i < 3; i++) {
      const gx = x + 2 + Math.floor(hash2(tx, ty, 70 + i) * 13);
      const gy = y + 3 + Math.floor(hash2(tx, ty, 80 + i) * 11);
      rect(g, gx, gy, 1, 2, i === 0 ? C.tuft : C.grassDark);
      if (i === 1) rect(g, gx + 1, gy + 1, 1, 1, C.tuftLight);
    }
    if (n > 0.9) {
      const fx = x + 4 + Math.floor(hash2(tx, ty, 90) * 8);
      const fy = y + 4 + Math.floor(hash2(tx, ty, 91) * 8);
      rect(g, fx, fy, 1, 1, n > 0.96 ? '#f7e9a0' : '#f6f2e6');
      rect(g, fx + 1, fy, 1, 1, 'rgba(255,255,255,.5)');
    }
  }

  function buildGround(world) {
    const w = world.width * TILE, h = world.height * TILE;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    for (let ty = 0; ty < world.height; ty++) {
      for (let tx = 0; tx < world.width; tx++) paintTile(g, tx, ty, world);
    }
    // 길/광장 위에 떨어진 잎사귀, 자갈 몇 개
    for (let i = 0; i < 140; i++) {
      const px = Math.floor(hash2(i, 3, 7) * w);
      const py = Math.floor(hash2(i, 9, 11) * h);
      const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
      const ch = tileChar(world, tx, ty);
      if (ch === '.' || ch === '=') {
        const warm = hash2(i, 5, 13) > 0.5;
        rect(g, px, py, 1, 1, warm ? 'rgba(120,175,100,.55)' : 'rgba(255,255,255,.35)');
      }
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
  function tree(size) {
    const s = size === 'big' ? 1.28 : 1;
    return sprite('tree:' + size, 40 * s + 10, 46 * s + 10, function (g) {
      g.scale(s, s);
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

  /* --- 집 --- */
  const WALLS = {
    cream: ['#f6e9cf', '#e8d8b9'],
    butter: ['#f7e3b4', '#e7cf9b'],
    mint: ['#d5e8d3', '#bdd6bb'],
    rose: ['#f3dcd6', '#e2c4bc']
  };
  const ROOFS = {
    terracotta: ['#d4785c', '#b45f47', '#e69476'],
    slate: ['#8b98a6', '#71808f', '#a7b3bf'],
    moss: ['#9cbb85', '#7f9d6b', '#b3d09b']
  };

  function house(o) {
    const kind = o.kind === 'bakery' ? 'bakery' : 'house';
    const key = kind + ':' + (o.wall || 'cream') + ':' + (o.roof || 'terracotta') + ':' + (o.flip ? 1 : 0);
    const wallW = kind === 'bakery' ? 124 : 100;
    const wallH = kind === 'bakery' ? 54 : 46;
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
      // 처마 그늘
      rect(g, -half - 9, rBottom, wallW + 18, 2, 'rgba(60,40,30,.24)');

      // 창문
      const winY = kind === 'bakery' ? -wallH + 10 : -wallH + 12;
      const winW = 16, winH = kind === 'bakery' ? 12 : 14;
      const winXs = kind === 'bakery' ? [-half + 12, half - 30] : [-half + 10, half - 28];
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
      const doorW = 18, doorH = kind === 'bakery' ? 22 : 28;
      const dx = kind === 'bakery' ? 4 : -2;
      rect(g, dx - 2, -doorH - 2, doorW + 4, doorH + 2, '#8a6444');
      rect(g, dx, -doorH, doorW, doorH, '#a97a52');
      rect(g, dx + 2, -doorH + 3, doorW - 4, doorH - 6, '#b98a60');
      rect(g, dx + doorW / 2, -doorH + 5, 1, doorH - 10, 'rgba(90,60,40,.4)');
      rect(g, dx + doorW - 5, -doorH + 15, 2, 2, '#f2d27c');
      // 현관 매트
      rect(g, dx - 2, -3, doorW + 4, 3, '#cbbba0');

      if (kind === 'bakery') {
        // 차양 (빵집) — 창문과 문 사이에
        const ay = -wallH + 22;
        rect(g, -half - 2, ay, wallW + 4, 9, '#f6efe2');
        for (let i = 0; i < 12; i++) {
          if (i % 2 === 0) rect(g, -half - 2 + i * 11, ay, 11, 9, '#e4715a');
        }
        rect(g, -half - 2, ay + 6, wallW + 4, 3, 'rgba(90,50,40,.14)');
        rect(g, -half - 2, ay, wallW + 4, 1, '#fff6ea');
        // 간판
        const sy = -wallH - 22;
        rect(g, -20, sy + 17, 3, 10, '#8a5f3f');
        rect(g, 17, sy + 17, 3, 10, '#8a5f3f');
        rect(g, -34, sy, 68, 18, '#8a5f3f');
        rect(g, -32, sy + 2, 64, 14, '#f8ecd4');
        // 빵 그림
        ellipse(g, -14, sy + 9, 6, 4, '#d79a5b');
        rect(g, -18, sy + 10, 2, 1, '#c2854b');
        rect(g, -12, sy + 7, 2, 1, '#efc48b');
        // 픽셀 글자 '빵'
        const glyph = ['.###.', '#...#', '..#..', '.#.#.', '#####'];
        for (let gy = 0; gy < glyph.length; gy++) {
          for (let gx = 0; gx < glyph[gy].length; gx++) {
            if (glyph[gy][gx] === '#') rect(g, 2 + gx * 2, sy + 4 + gy * 2, 2, 2, '#8a5f3f');
          }
        }
        // 쇼케이스 앞 진열
        rect(g, -half + 4, -14, 28, 3, '#a06a4a');
        ellipse(g, -half + 10, -16, 4, 2.4, '#d79a5b');
        ellipse(g, -half + 20, -16, 4, 2.4, '#c2854b');
        // 굴뚝
        rect(g, half - 26, rTopY - 4, 10, 14, '#b0695a');
        rect(g, half - 28, rTopY - 6, 14, 3, '#8f5245');
      }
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

  /* --- 울타리 --- */
  function fenceH() {
    return sprite('fence_h', 18, 18, function (g) {
      rect(g, 0, -12, 16, 2, '#c09569');
      rect(g, 0, -6, 16, 2, '#c09569');
      [-1, 5, 11].forEach(function (x) {
        rect(g, x, -15, 3, 13, '#a3744d');
        rect(g, x, -15, 1, 13, '#d8af83');
        rect(g, x, -17, 3, 2, '#8a5f3f');
      });
    });
  }

  function fenceV() {
    return sprite('fence_v', 18, 18, function (g) {
      // 세로로 이어지는 울타리 (앞에서 보면 기둥과 가로대)
      rect(g, -4, -16, 2, 16, '#c09569');
      rect(g, 2, -16, 2, 16, '#c09569');
      rect(g, -4, -16, 1, 16, '#d8af83');
      rect(g, 2, -16, 1, 16, '#d8af83');
      [-14, -8, -2].forEach(function (y) {
        rect(g, -6, y, 12, 2, '#a3744d');
        rect(g, -6, y, 12, 1, '#c09569');
      });
      rect(g, -5, -17, 12, 2, '#8a5f3f');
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
    }
  }

  /* ---------------- 오브젝트 스프라이트 선택 ---------------- */
  function objectSprite(o) {
    switch (o.kind) {
      case 'tree': return tree(o.size);
      case 'cherry': return cherryTree(o.size);
      case 'bush': return bush();
      case 'house':
      case 'bakery': return house(o);
      case 'well': return well();
      case 'bench': return bench(o.facing === 'left');
      case 'lamp': return lamp();
      case 'postbox': return postbox();
      case 'fence_h': return fenceH();
      case 'fence_v': return fenceV();
      case 'flower': return flower(o.tint);
      case 'bushflower': return bushFlower();
      case 'reed': return reed();
      case 'rock': return rock();
      case 'pot': return pot();
      case 'signpost': return signpost();
      default: return null;
    }
  }

  function buildObjects(world) {
    return world.objects.map(function (o, i) {
      const s = objectSprite(o);
      return {
        o: o,
        sprite: s,
        x: o.x * TILE,
        y: o.y * TILE,
        sortY: o.y * TILE,
        i: i
      };
    }).filter(function (b) { return b.sprite; });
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
    buildObjects: buildObjects,
    objectSprite: objectSprite,
    itemCanvas: itemCanvas,
    sprite: sprite
  };
})();
