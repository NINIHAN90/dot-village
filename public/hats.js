/**
 * 소소한 동네 마을 — 모자·액세서리 도트
 *
 * avatars.js와 같은 20x26 격자 위에, 캐릭터의 머리(중심 10, 9.2)에 맞춰 모자를 그립니다.
 * 모자 그림은 캐릭터 그림과 같은 자리(왼쪽 위 0,0)에 겹쳐 그리면 머리 위에 딱 앉습니다.
 *   HATS        : 모자 목록 (id·이름·가격·설명) — 잡화점 STOCK과 내 캐릭터 창이 같이 씁니다
 *   HAT_SPRITES : 모자 도트 캔버스 (down·up·side, left는 side를 좌우로 뒤집어 씁니다)
 *
 * 모자를 더할 때는 이 파일의 HATS에 한 줄 넣고, paint()에 그림 한 갈래를 더한 뒤
 * shop-data.js의 STOCK과 src/worker.js의 HAT_IDS에도 같은 id를 넣으면 됩니다.
 */
window.HATS = [
  { id: 'cap_red', name: '빨간 캡모자', price: 90,
    desc: '동글동글 챙이 달린 빨간 야구모자. 마을 산책 필수품.' },
  { id: 'cap_blue', name: '파란 야구모자', price: 90,
    desc: '연못 물빛을 닮은 파란 야구모자. 어디에나 잘 어울려요.' },
  { id: 'flower_crown', name: '꽃 화관', price: 140,
    desc: '들꽃을 한 올 한 올 엮은 화관. 머리 위에 봄이 피어요.' },
  { id: 'sunglasses', name: '선글라스', price: 160,
    desc: '햇살이 좋은 날 눈을 지켜 주는 까만 선글라스.' },
  { id: 'straw_hat', name: '밀짚모자', price: 120,
    desc: '넓은 챙의 밀짚모자. 텃밭 일할 때도 그늘을 만들어 줘요.' },
  { id: 'beanie', name: '노란 비니', price: 100,
    desc: '보들보들 노란 털모자. 방울이 살랑살랑 흔들려요.' },
  { id: 'beret', name: '베레모', price: 130,
    desc: '살짝 비스듬히 눌러 쓴 남색 베레모. 왠지 그림이 그리고 싶어져요.' },
  { id: 'bunny_ears', name: '토끼귀 머리띠', price: 220,
    desc: '쫑긋 세운 토끼 귀. 오늘은 토끼가 되어 마을을 걸어요.' },
  { id: 'star_pin', name: '별 머리핀', price: 110,
    desc: '귀 옆에 반짝 붙인 노란 별. 작지만 눈에 띄어요.' },
  { id: 'crown', name: '미니 왕관', price: 380,
    desc: '이 마을에서 제일 반짝이는 작은 왕관. 오늘의 주인공은 나!' },
  // 🎅 산타모자 — 12월 크리스마스 기분. 잡화점 산타 코트(350코인)와 함께 쓰기 좋아요.
  { id: 'santa_hat', name: '산타모자', price: 130,
    desc: '새하얀 털 테두리에 빨간 고깔, 끝에는 동그란 흰 방울이 달린 산타모자. 12월 내내 쓰고 싶어져요.' },
  // 빵집 제빵사 퀘스트(1회성) 보상 — 잡화점에서는 팔지 않는 한정 아이템
  { id: 'chef_hat', name: '요리사 모자', price: 0, chefOnly: true,
    desc: '빵집 제빵사가 선물한 하얀 요리사 모자. 퀘스트로만 받을 수 있어요.' },
  // 🕵️ 마피아 퀘스트(5판 완주) 보상 — 이것도 잡화점에서는 팔지 않아요
  // 🐱 고양이 퀘스트(츄르 10번) 보상 — 잡화점에서는 팔지 않아요
  { id: 'cat_hat', name: '고양이 모자', price: 0, questOnly: true,
    desc: '우물가 고양이와 하트 10개를 채우면 받는 치즈태비 고양이 니트 모자. 포근한 크림빛 모자에 연분홍 귀와 시보리가 있어요.' },
  // 🏃 바통터치 술래잡기 10판 완료 보상 — 잡화점에서는 팔지 않아요
  { id: 'backcap', name: '뒤로 쓴 노란 캡모자', price: 0, emoji: '🧢', questOnly: true,
    desc: '바통터치 술래잡기를 10판 마치면 받는 한정 노란 캡모자. 챙을 뒤로 돌려 쓴 스포티한 모습이에요.' },
  // 🎄 2026-12-18 겨울 액세서리 5종 (잡화점 판매)
  { id: 'rudolph_antler', name: '루돌프 뿔 머리띠', price: 220,
    desc: '머리 위로 쫑긋 솟은 갈색 순록 뿔과 이마 가운데 작은 빨간 방울이 달린 머리띠. 루돌프 망토복과 함께 쓰면 딱이에요.' },
  { id: 'frog_hat', name: '개구리 눈 비니', price: 170,
    desc: '초록 골지 비니 위로 동그란 하얀 개구리 눈 두 개가 뽕긋 올라온 포근한 겨울 모자.' },
  { id: 'detective_cap', name: '탐정 체크 헌팅캡', price: 240,
    desc: '브라운 체크무늬에 꼭대기 리본과 앞뒤 챙을 단 셜록 탐정 모자. 탐정 체크 코트와 잘 어울려요.' },
  { id: 'earmuffs', name: '포근 털 귀마개', price: 160,
    desc: '크림빛 보들보들 머리 밴드에 양쪽 귀를 동그랗게 감싸는 털 귀마개. 겨울 바람에도 귀가 따뜻해요.' },
  { id: 'pirate_hat', name: '해적 선장 삼각모', price: 260,
    desc: '금색 테두리를 두른 짙은 남색 삼각모. 해적 선장 코트와 함께 쓰면 바다의 주인공이 돼요.' },
  // 🦑 2026-12-21 동물 머리띠·모자 4종 (잡화점 판매)
  { id: 'squid_hat', name: '오징어 모자', price: 200,
    desc: '연분홍 오징어 지느러미가 쫑긋 선 모자. 동그란 눈과 빨판 무늬가 귀여워요.' },
  { id: 'crab_headband', name: '꽃게 집게 머리띠', price: 200,
    desc: '머리 위로 톡 튀어나온 두 눈과 양옆 작은 집게발이 달린 주황빛 머리띠.' },
  { id: 'panda_hood', name: '판다 귀 모자', price: 190,
    desc: '폭신한 하얀 후드 위로 동글동글한 까만 판다 귀가 쏙 올라온 모자.' },
  { id: 'elephant_hat', name: '코끼리 귀·코 모자', price: 210,
    desc: '양옆으로 넓게 펼친 큰 코끼리 귀와 앞쪽으로 귀엽게 뻗은 작은 코가 달린 회색 모자.' },
  // 🐑 2027 정미년 새해 — 양 코스튬을 후드(모자 슬롯)와 몸통(의상 슬롯)으로 분리 (2027-01-01f)
  //    · 붉은양 후드: 1월 1일·2일 접속 선물로만 받는 한정판(giftOnly) — 잡화점에서는 팔지 않아요
  //    · 흰양 후드: 2027-01-01 00:00 KST(서버 시각)부터 잡화점 🎩 모자·액세서리 탭에서 150코인 상시 판매
  { id: 'red_sheep_hood', name: '붉은양 후드', price: 0, giftOnly: true, art: 'sheep',
    desc: '붉은 양의 해를 맞아 새해 선물로 받은 포근한 붉은양 양털 후드. 시나몬롤 금색 뿔과 처진 양귀, 이마 위 작은 양 얼굴이 달려 있어요. 평상복 위에 쓰거나 붉은양 코스튬과 함께 입으면 돼요.' },
  { id: 'cream_sheep_hood', name: '흰양 후드', price: 150, art: 'sheep_cream',
    releaseAt: Date.parse('2026-12-31T15:00:00.000Z'),
    desc: '포근한 크림빛 양털 후드. 시나몬롤 금색 뿔과 처진 양귀, 이마 위 작은 양 얼굴이 달려 있어요. 평상복 위에 쓰거나 흰양 코스튬과 함께 입으면 돼요.' },
  // 🐷 2027-01-01k 아기돼지 후드 — 동네 잡화점 모자·액세서리 탭에서 150코인 상시 판매
  { id: 'pig_hood', name: '아기돼지 후드', price: 150, art: 'pig_c',
    desc: '동그란 귀와 돼지 코 포인트가 귀여운 분홍 아기돼지 후드. 얼굴 창으로 내 얼굴이 그대로 보여요.' }
];

(function () {
  'use strict';

  const W = 20, H = 26;
  // 위로 솟는 모자·머리띠(토끼귀·순록뿔·요리사 모자 등)가 y=0 위쪽 외곽선까지 온전히
  // 그려지도록 캔버스 위에 여유 줄을 둡니다. 그림 좌표는 그대로 두고 set()이 TOP_PAD만큼 내려 그립니다.
  const TOP_PAD = 4;
  const GH = H + TOP_PAD;

  function makeGrid() {
    const cells = [];
    for (let y = 0; y < GH; y++) {
      const row = [];
      for (let x = 0; x < W; x++) row.push(null);
      cells.push(row);
    }
    return cells;
  }

  function outline(cells, color) {
    const add = [];
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < W; x++) {
        if (cells[y][x]) continue;
        const near =
          (x > 0 && cells[y][x - 1]) || (x < W - 1 && cells[y][x + 1]) ||
          (y > 0 && cells[y - 1][x]) || (y < GH - 1 && cells[y + 1][x]);
        if (near) add.push([x, y]);
      }
    }
    add.forEach(function (p) { cells[p[1]][p[0]] = color; });
  }

  function toCanvas(cells) {
    const c = document.createElement('canvas');
    c.width = W; c.height = GH;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < W; x++) {
        const col = cells[y][x];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  const LINE = 'rgba(45,34,28,.92)';

  /* 🎀 하이 포니테일(highpony) + 모자 옆모습 — 2026-12-27 (?v=20261227c)
   * 하이 포니테일은 정수리 뒤에 묶은 꼬리가 뒤통수를 따라 내려가는데(hairBack), 모자를 쓰면 그 꼬리가
   * 모자에 통째로 가려져 옆모습이 숏컷처럼 보입니다. 그래서 뒤통수·정수리를 덮는 모자의 옆모습 그림에만
   * 모자 뒤·아래로 흘러내리는 꼬리를 덧그립니다(같은 하이라이트·그늘·외곽선 규칙).
   *   · 모자가 이미 칸을 차지한 자리는 비워 두어 꼬리가 모자 "뒤에서" 나온 것처럼 보입니다
   *   · 꼬리 색은 입고 있는 머리색(hairColor) 그대로, 없으면 아바타 원래 머리색
   *   · 뒤통수를 덮지 않는 액세서리(sunglasses·star_pin·earmuffs·crab_headband)와
   *     머리 전체를 감싸는 후드형(squid_hat·panda_hood·cat_hat)은 원래 그림 그대로 둡니다(꼬리를 덮음)
   *   · 걷기 프레임 1에서 꼬리 끝이 살랑 흔들립니다(frame 2·0은 제자리) */
  const PONY_TAIL_HATS = {
    cap_red: 1, cap_blue: 1, straw_hat: 1, beanie: 1, beret: 1, crown: 1, flower_crown: 1, bunny_ears: 1,
    santa_hat: 1, chef_hat: 1, backcap: 1, rudolph_antler: 1, frog_hat: 1, detective_cap: 1, pirate_hat: 1,
    elephant_hat: 1, mafia_hat: 1
  };
  // [x, y, 흔들림?, 키] — 캐릭터 격자 좌표(y=0은 머리 위 가장 높은 줄). x1~3 세 칸 꼬리가 뒤통수 왼쪽으로
  // 흘러나와 어깨 높이(y16)에서 뾰족하게 끝납니다. 꼬리 둘레 1px 외곽선은 outline()이 마저 그립니다(아바타와 같은 #3a2a24 계열).
  const PONY_TAIL_ROWS = [
    [3, 6, 0, 'B'], [2, 7, 0, 'B'], [3, 7, 0, 'D'],
    [1, 8, 0, 'B'], [2, 8, 0, 'B'], [3, 8, 0, 'D'],
    [1, 9, 0, 'L'], [2, 9, 0, 'B'], [3, 9, 0, 'D'],
    [1, 10, 0, 'B'], [2, 10, 0, 'B'], [3, 10, 0, 'D'],
    [1, 11, 0, 'B'], [2, 11, 0, 'B'], [3, 11, 0, 'D'],
    [1, 12, 0, 'B'], [2, 12, 0, 'B'], [3, 12, 0, 'D'],
    [1, 13, 0, 'B'], [2, 13, 0, 'B'], [3, 13, 0, 'D'],
    [2, 14, 1, 'B'], [3, 14, 1, 'D'],
    [2, 15, 1, 'B'], [3, 15, 1, 'D'],
    [3, 16, 1, 'D']
  ];
  function ponyTailFor(hairColor, avatarIndex, frame) {
    const pal = (window.AVATAR_SPRITES && window.AVATAR_SPRITES.hairPalette)
      ? window.AVATAR_SPRITES.hairPalette(avatarIndex | 0, hairColor || '') : null;
    if (!pal) return null;
    return { B: pal.base, D: pal.dark, L: pal.light, sway: (frame === 1 ? 1 : 0) };
  }

  // 모자 하나를 view(down·up·side)에 맞춰 20x(26+TOP_PAD) 격자에 그립니다.
  // 그림 좌표(y=0은 캐릭터 머리 위 가장 높은 자리)는 그대로이고, 실제 칸은 y+TOP_PAD에 찍힙니다.
  function paint(id, view, tail) {
    const cells = makeGrid();
    const set = function (x, y, c) {
      x = Math.round(x); y = Math.round(y) + TOP_PAD;
      if (x >= 0 && x < W && y >= 0 && y < GH) cells[y][x] = c;
    };
    const rect = function (x, y, w, h, c) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
    };

    switch (id) {
      /* ---------------- 야구모자 (빨강·파랑) */
      case 'cap_red':
      case 'cap_blue': {
        const red = id === 'cap_red';
        const main = red ? '#d9514a' : '#4f8ac9';
        const dark = red ? '#a83a34' : '#35638f';
        const light = red ? '#f07f74' : '#7fb2e2';
        // 둥근 모자 위통
        rect(7, 2, 6, 1, main);
        rect(6, 3, 8, 1, main);
        rect(5, 4, 10, 2, main);
        rect(5, 4, 2, 2, light);
        rect(5, 5, 10, 1, dark);
        // 챙 — 정면은 앞으로, 옆은 오른쪽으로, 뒤는 살짝만
        if (view === 'down') {
          rect(4, 6, 12, 1, main);
          rect(5, 7, 10, 1, dark);
        } else if (view === 'side') {
          rect(6, 6, 12, 1, main);
          rect(8, 7, 10, 1, dark);
        } else {
          rect(5, 6, 10, 1, dark);
        }
        set(10, 1, dark);   // 꼭지 단추
        break;
      }

      /* ---------------- 밀짚모자 */
      case 'straw_hat': {
        const straw = '#e8c56a';
        const strawLight = '#f6e0a0';
        const strawDark = '#b8964a';
        const ribbon = '#c2543f';
        // 위통
        rect(7, 3, 6, 1, straw);
        rect(6, 4, 8, 1, strawLight);
        rect(6, 5, 8, 1, straw);
        rect(6, 5, 8, 1, straw);
        rect(6, 5, 8, 1, ribbon);
        // 넓은 챙
        if (view === 'side') {
          rect(4, 6, 14, 1, straw);
          rect(5, 7, 12, 1, strawDark);
        } else {
          rect(2, 6, 16, 1, straw);
          rect(3, 7, 14, 1, strawDark);
        }
        set(9, 4, strawLight); set(12, 4, strawLight);
        break;
      }

      /* ---------------- 노란 비니 */
      case 'beanie': {
        const main = '#f2c94c';
        const dark = '#d3a52c';
        const light = '#ffe07a';
        rect(7, 1, 6, 1, main);
        rect(6, 2, 8, 1, main);
        rect(5, 3, 10, 3, main);
        rect(5, 3, 2, 3, light);
        rect(5, 5, 10, 1, dark);
        rect(5, 6, 10, 1, main);   // 접은 시보리
        for (let x = 6; x < 15; x += 2) set(x, 6, dark);
        // 방울
        set(10, 0, '#fff6d8'); set(9, 0, '#fff6d8'); set(11, 0, '#fff6d8');
        break;
      }

      /* ---------------- 베레모 */
      case 'beret': {
        const main = '#3f4a7a';
        const dark = '#2b3358';
        const light = '#5f6d9e';
        rect(6, 2, 6, 1, main);
        rect(5, 3, 11, 1, main);
        rect(4, 4, 12, 1, main);
        rect(4, 5, 12, 1, dark);
        rect(5, 4, 3, 1, light);
        set(12, 1, dark); set(12, 0, dark);   // 꼭지
        if (view === 'side') { rect(14, 5, 3, 1, main); }
        break;
      }

      /* ---------------- 꽃 화관 */
      case 'flower_crown': {
        const leaf = '#5f9450';
        const leafDark = '#46743b';
        const petals = ['#f28cb0', '#fff4e6', '#f7d060', '#f6a0b8'];
        const heart = '#e0a02c';
        const xs = [3, 6, 9, 12, 15];
        // 머리선을 따라 엮은 줄기
        for (let x = 3; x <= 16; x++) set(x, 5, x % 3 === 0 ? leafDark : leaf);
        for (let x = 4; x <= 16; x += 3) set(x, 6, leafDark);
        xs.forEach(function (x, i) {
          const c = petals[i % petals.length];
          set(x, 4, c); set(x + 1, 4, c);
          set(x, 5, c); set(x + 1, 5, c);
          set(x, 6, c); set(x + 1, 6, c);
          set(x, 5, heart); // 가운데
          if (i % 2) { set(x - 1, 5, leaf); set(x + 2, 5, leaf); }
        });
        break;
      }

      /* ---------------- 선글라스 (눈 위치) */
      case 'sunglasses': {
        const frame = '#2c2f3a';
        const lens = '#3c4658';
        const glint = '#9fd6e8';
        if (view === 'up') break;   // 뒤통수에서는 보이지 않아요
        if (view === 'side') {
          // 옆모습은 오른쪽을 보고 있고 눈은 (12, 10~11) — 렌즈를 얼굴 앞쪽 눈 위에 올린다
          rect(9, 10, 3, 1, frame);        // 안경다리 — 귀 쪽(x9~11)에서 렌즈 뒤테까지
          rect(12, 9, 4, 1, frame);        // 위테 x12~15
          rect(12, 10, 4, 2, lens);        // 렌즈 x12~15 (눈 12, 10~11을 덮음)
          set(12, 10, frame); set(12, 11, frame);   // 뒤테
          set(14, 10, glint);                        // 반짝임
          break;
        }
        rect(3, 9, 15, 1, frame);          // 다리
        rect(5, 10, 5, 2, lens);
        rect(11, 10, 5, 2, lens);
        set(10, 10, frame); set(10, 11, frame);
        set(5, 10, frame); set(9, 10, frame);
        set(11, 10, frame); set(15, 10, frame);
        set(5, 11, frame); set(9, 11, frame);
        set(11, 11, frame); set(15, 11, frame);
        rect(5, 12, 5, 1, frame);
        rect(11, 12, 5, 1, frame);
        set(6, 10, glint); set(7, 10, glint);
        set(12, 10, glint);
        break;
      }

      /* ---------------- 토끼귀 머리띠 */
      case 'bunny_ears': {
        const fur = '#f8f2ea';
        const furDark = '#ddd2c6';
        const pink = '#f2b2c2';
        // 왼쪽 귀 — 위 여유 칸을 써서 끝을 살짝 뾰족하게
        set(6, -1, fur);
        rect(6, 0, 2, 4, fur);
        rect(6, 1, 2, 2, pink);
        set(5, 4, furDark);
        // 오른쪽 귀
        set(13, -1, fur);
        rect(12, 0, 2, 4, fur);
        rect(12, 1, 2, 2, pink);
        set(14, 4, furDark);
        // 머리띠
        rect(5, 5, 10, 1, fur);
        rect(5, 6, 10, 1, furDark);
        break;
      }

      /* ---------------- 별 머리핀 */
      case 'star_pin': {
        const gold = '#f7d060';
        const goldDark = '#d9a92c';
        const goldLight = '#fff3c4';
        if (view === 'side') {
          set(13, 5, gold); set(13, 6, goldLight); set(12, 6, gold);
          set(14, 6, gold); set(13, 7, goldDark);
          set(15, 4, goldLight);
        } else if (view === 'up') {
          set(7, 5, gold); set(7, 6, goldLight); set(6, 6, gold);
          set(8, 6, gold); set(7, 7, goldDark);
        } else {
          set(13, 5, gold); set(13, 6, goldLight); set(12, 6, gold);
          set(14, 6, gold); set(13, 7, goldDark);
          set(15, 4, goldLight);
        }
        break;
      }

      /* ---------------- 미니 왕관 */
      case 'crown': {
        const gold = '#f2c44b';
        const goldDark = '#c9962a';
        const goldLight = '#ffe58a';
        // 띠
        rect(5, 5, 10, 2, gold);
        rect(5, 6, 10, 1, goldDark);
        // 세 뿌리
        set(5, 4, gold); set(5, 3, gold);
        set(6, 4, gold); set(6, 3, gold); set(6, 2, goldLight);
        set(9, 4, gold); set(10, 4, gold);
        set(9, 3, gold); set(10, 3, gold);
        set(9, 2, goldLight); set(10, 2, goldLight);
        set(14, 4, gold); set(14, 3, gold);
        set(13, 4, gold); set(13, 3, gold); set(13, 2, goldLight);
        // 보석
        set(10, 5, '#d4514e');
        set(7, 5, '#5a92d0');
        set(13, 5, '#7cbb6a');
        break;
      }

      /* ---------------- 🕵️ 마피아 모자 (마피아 퀘스트 보상) */
      case 'mafia_hat': {
        const felt = '#2b2b34';
        const feltLight = '#414150';
        const feltDark = '#1b1b22';
        const band = '#f4f1e8';
        const bandShade = '#d5d1c2';
        // 크라운 — 위가 살짝 오므라든 중절모
        rect(7, 1, 6, 1, felt);
        rect(6, 2, 8, 1, felt);
        rect(6, 3, 8, 3, felt);
        rect(6, 3, 2, 2, feltLight);
        // 크라운 꼭대기 접힌 홈
        rect(8, 2, 4, 1, feltDark);
        // 흰 모자 띠
        rect(6, 5, 8, 1, band);
        set(8, 5, bandShade); set(12, 5, bandShade);
        // 챙 — 정면·뒷면은 앞뒤로, 옆모습은 앞쪽으로 길게
        if (view === 'side') {
          rect(4, 6, 15, 1, felt);
          rect(6, 7, 12, 1, feltDark);
          rect(5, 6, 3, 1, feltLight);
        } else {
          rect(3, 6, 14, 1, felt);
          rect(4, 7, 12, 1, feltDark);
          rect(4, 6, 3, 1, view === 'up' ? feltDark : feltLight);
        }
        break;
      }

      /* ---------------- 🎅 산타모자 (잡화점 판매) */
      // 흰 털 테두리(머리 폭 4~15) 위에 빨간 고깔이 살짝 옆으로 기울어 올라가고,
      // 끝에는 동그란 흰 방울이 달립니다. 테두리는 머리 위(5~6행)에만 앉아
      // 어떤 머리 모양을 써도 앞머리와 눈(10~11행)을 가리지 않아요.
      //   down : 고깔이 오른쪽으로 기움 / up : 뒤통수에서 보면 반대로 왼쪽으로 기움
      case 'santa_hat': {
        const PAL = {
          r: '#c94a45',   // 빨간 모자 몸통
          d: '#a13330',   // 그늘진 오른쪽
          l: '#e8706a',   // 빛 받는 왼쪽
          f: '#fbf7ee',   // 털·방울
          s: '#ece4d6'    // 털 그늘
        };
        const DOWN = [
          '.............fff....',
          '..........rrrfff....',
          '........lrrrrrd.....',
          '.....lrrrrrrrd......',
          '....lrrrrrrrrrrrd...',
          '....ffffffffffff....',
          '....sffffsffffsf....'
        ];
        const SIDE = [
          '',
          '...fff..............',
          '...fffdrrrrr........',
          '.....lrrrrrd........',
          '....lrrrrrrrd.......',
          '....ffffffffffff....',
          '....sffffsffffsf....'
        ];
        let rows = SIDE;
        if (view === 'down') rows = DOWN;
        else if (view === 'up') {
          // 뒤에서 보면 같은 모자가 좌우로 뒤집혀 보입니다.
          rows = DOWN.map(function (line) { return line.split('').reverse().join(''); });
        }
        for (let y = 0; y < rows.length; y++) {
          const line = rows[y];
          for (let x = 0; x < line.length && x < W; x++) {
            const ch = line[x];
            if (ch === '.') continue;
            if (PAL[ch]) set(x, y, PAL[ch]);
          }
        }
        break;
      }

      /* ---------------- 요리사 모자 (퀘스트 보상) */
      case 'chef_hat': {
        const white = '#fbf8f2';
        const shade = '#e4ded2';
        const deep = '#cfc7b8';
        // 부풀어 오른 윗부분
        rect(7, 0, 6, 1, white);
        rect(5, 1, 10, 1, white);
        rect(4, 2, 12, 1, white);
        rect(5, 3, 10, 1, white);
        rect(11, 2, 5, 1, shade);
        rect(5, 2, 2, 2, white);
        // 띠
        rect(6, 4, 8, 1, white);
        rect(6, 5, 8, 1, shade);
        rect(6, 5, 8, 1, shade);
        set(7, 5, deep); set(9, 5, deep); set(11, 5, deep); set(13, 5, deep);
        set(8, 1, shade); set(13, 1, shade); set(4, 3, shade);
        break;
      }

      /* ---------------- 🏃 뒤로 쓴 노란 캡모자 (술래잡기 10판 보상) */
      // 선명한 노란 야구모자. 챙을 뒤로 돌려 써서 앞에는 조절 구멍·스트랩이,
      // 뒤에는 챙이 길게 뻗고, 옆모습은 크라운 뒤쪽으로 챙이 삐죽 나옵니다.
      case 'backcap': {
        const main = '#f5c542';
        const light = '#ffe680';
        const dark = '#d29a1c';
        const deep = '#a87412';
        const hole = '#3a2f22';
        // 둥근 노란 모자 크라운
        rect(7, 2, 6, 1, main);
        rect(6, 3, 8, 1, main);
        rect(5, 4, 10, 2, main);
        rect(6, 4, 2, 1, light);
        rect(5, 6, 10, 1, dark);
        set(10, 1, dark);                  // 꼭지 단추
        if (view === 'down') {
          // 정면 — 챙이 없고 뒤판의 반원 조절 구멍·스트랩이 보입니다
          rect(8, 4, 4, 1, hole);
          set(7, 4, main); set(12, 4, main);
          rect(7, 5, 6, 1, deep);
          rect(9, 5, 2, 1, light);         // 작은 버클
        } else if (view === 'up') {
          // 뒷면 — 뒤로 돌린 챙이 아래로 길게 뻗어요
          rect(4, 6, 12, 1, main);
          rect(3, 7, 14, 1, main);
          rect(4, 8, 12, 1, dark);
          rect(6, 9, 8, 1, deep);
        } else {
          // 옆모습(오른쪽 보기) — 크라운 뒤쪽(왼쪽)으로 챙이 삐죽
          rect(2, 6, 11, 1, main);
          rect(1, 7, 10, 1, dark);
          rect(3, 8, 7, 1, deep);
          rect(11, 5, 3, 1, deep);         // 앞쪽 스트랩 끝
        }
        break;
      }

      /* ---------------- 🐱 고양이 모자 (츄르 퀘스트 보상) */
      // 우물가 치즈태비를 닮은 포근한 고양이 니트 모자.
      //   · 머리 위에 쏙 얹히는 크림 니트 모자통 + 쫑긋한 삼각 귀 두 개(안쪽은 연분홍)
      //   · 아래는 연분홍으로 감친 보송한 시보리, 목 뒤로도 같은 니트 결이 이어져요
      //   · 정면·뒷면·옆모습 모두 머리 폭(4~15) 안에 얹혀서 어색하게 뜨지 않습니다
      case 'cat_hat': {
        const PAL = {
          f: '#f6e4c4',   // 포근한 크림
          F: '#fffaf1',   // 빛 받는 부분
          m: '#e2c9a2',   // 꺼진 결·그늘
          b: '#d3b58c',   // 니트 결
          s: '#d8ab70',   // 치즈태비 줄무늬
          d: '#b98a4e',
          p: '#f8bcc4',   // 연분홍 시보리
          q: '#e999a7',   // 시보리 니트 결
          r: '#f5a3ae'    // 귀 안쪽
        };
        // 한 줄씩 찍은 도트 지도 — '.'은 비어 있는 칸
        const MAP = {
          down: [
            '......ff....ff......',
            '.....frrf..frrf.....',
            '.....frrf..frrf.....',
            '.....ffffffffff.....',
            '.....Ffffffffmf.....',
            '....ffffffffffff....',
            '....qppqqppqqppq....'
          ],
          up: [
            '......ff....ff......',
            '.....ffff..ffff.....',
            '.....ffff..ffff.....',
            '.....ffffffffff.....',
            '.....Fffffffsfm.....',
            '....ffffffffffff....',
            '....qppqqppqqppq....'
          ],
          side: [
            '........ff..........',
            '.......ffff.........',
            '.......frrf.........',
            '.....ffffffffff.....',
            '.....Ffffffffmf.....',
            '....ffffffffffff....',
            '....qppqqppqqppq....'
          ]
        };
        const rows = MAP[view] || MAP.down;
        for (let y = 0; y < rows.length; y++) {
          const line = rows[y];
          for (let x = 0; x < line.length && x < W; x++) {
            const ch = line[x];
            if (ch === '.') continue;
            if (PAL[ch]) set(x, y, PAL[ch]);
          }
        }
        if (view === 'up') {
          // 뒤통수 가운데 솔기와 치즈태비 줄무늬
          rect(9, 3, 2, 2, PAL.s);
          set(6, 4, PAL.s); set(13, 4, PAL.s);
        } else if (view === 'side') {
          // 이마 쪽으로 비스듬히 흐르는 줄무늬
          set(6, 4, PAL.s);
          set(12, 3, PAL.d);
        }

        break;
      }

      /* ================= 🎄 겨울 액세서리 5종 (2026-12-18) ================= */

      /* ---------------- 🦌 루돌프 뿔 머리띠 — 갈색 순록 뿔 + 가운데 빨간 방울 */
      case 'rudolph_antler': {
        const B = '#8a5a34', L = '#b07c4a', D = '#6b4324', DD = '#52331a';
        const R = '#d9443c', Rl = '#f07a6e', Rd = '#a12a24', G = '#e8c14e';
        // 왼쪽 절반(0~9열)만 그린 뒤 오른쪽은 좌우 대칭으로 채운다
        const mirrorRow = function (half, y, color) {
          for (let i = 0; i < half.length; i++) {
            if (half[i] !== 'x') continue;
            set(i, y, typeof color === 'function' ? color(i) : color);
          }
        };
        if (view === 'down' || view === 'up') {
          const LEFT = [
            '...L...L..',
            '...L...L..',
            '...B...B..',
            '....B..B..',
            '.....BB...',
            '......B...'
          ];
          const TOP_Y = -1;
          LEFT.forEach(function (half, r) {
            const y = r + TOP_Y;
            for (let i = 0; i < 10; i++) {
              if (half[i] === '.') continue;
              const c = half[i] === 'L' ? L : B;
              set(i, y, c);
              set(19 - i, y, c);
            }
          });
          // 머리띠 — 머리 위(5~6행)를 가로지른다
          rect(4, 5, 12, 1, B);
          rect(5, 6, 10, 1, D);
          set(4, 5, D); set(15, 5, D);
          set(7, 5, DD); set(12, 5, DD);
          // 이마 가운데 빨간 방울
          set(9, 3, Rl); set(10, 3, Rl);
          set(9, 4, R); set(10, 4, R);
          set(10, 3, R); set(9, 4, Rd); set(10, 4, Rd);
          set(9, 5, G); set(10, 5, G);
        } else {
          // 옆모습 — 머리띠 위로 두 뿔이 겹쳐 솟고, 이마 쪽에 빨간 방울
          const SIDE = [
            '.....L...L..........',
            '.....L...L..........',
            '.....B...B..........',
            '......B..B..........',
            '.......BB...........',
            '........B...........',
            '....BBBBBBBBBBBB....',
            '.....DDDDDDDDDD.....',
            '....................'
          ];
          for (let r = 0; r < SIDE.length; r++) {
            const y = r - 1;
            const line = SIDE[r];
            for (let x = 0; x < line.length && x < W; x++) {
              const ch = line[x];
              if (ch === 'L') set(x, y, L);
              else if (ch === 'B') set(x, y, B);
              else if (ch === 'D') set(x, y, D);
            }
          }
          set(7, 5, DD); set(12, 5, DD);
          set(12, 3, Rl); set(13, 3, R);
          set(12, 4, R); set(13, 4, Rd);
          set(12, 5, G); set(13, 5, G);
        }
        break;
      }

      /* ---------------- 🐸 개구리 눈 비니 — 초록 골지 비니 위의 왕눈이 두 개 */
      case 'frog_hat': {
        const PAL = {
          g: '#6fae4f', G: '#8fca6a', d: '#4f8a3c', D: '#3d6f2e',
          w: '#fbfdf6', s: '#d9e4cf', k: '#2b2b30'
        };
        const DOWN = [
          '.....www....www.....',
          '....wwwww..wwwww....',
          '....wwkww..wwkww....',
          '....wwwww..wwwww....',
          '.....www.gg.www.....',
          '.....ggGGGGGGGG.....',
          '....gGgdgGgdgGgd....',
          '....gggggggggggg....',
          '...dDddDddDddDdd....'
        ];
        const SIDE = [
          '.......www..www.....',
          '......wwwww.wwwww...',
          '......wwkww.wwkww...',
          '......wwwww.wwwww...',
          '.......www.gg.www...',
          '......ggGGGGGGGGG...',
          '.....gGgdgGgdgGgdg..',
          '.....ggggggggggggg..',
          '....dDddDddDddDddd..'
        ];
        const rows = view === 'side' ? SIDE : DOWN;
        for (let y = 0; y < rows.length; y++) {
          const line = rows[y];
          for (let x = 0; x < line.length && x < W; x++) {
            const ch = line[x];
            if (ch === '.') continue;
            if (PAL[ch]) set(x, y, PAL[ch]);
          }
        }
        break;
      }

      /* ---------------- 🕵️ 탐정 체크 헌팅캡 — 브라운 체크 무늬와 꼭대기 리본, 앞뒤 챙 */
      case 'detective_cap': {
        const CL = '#b89466', CM = '#9a7449', CD = '#7c5b37', DK = '#5e4127', DL = '#4a311c';
        // 체크무늬 칠하기 — 격자 한 칸씩 밝은 갈색과 어두운 갈색을 번갈아
        const plaid = function (x, y) {
          if (((x + y) % 4) === 0) return CL;
          if (((x + y) % 4) === 2) return CD;
          return CM;
        };
        const crown = function (rows) {
          // rows: [y, x0, x1] — 둥근 모자통을 체크무늬로 채운다
          rows.forEach(function (rr) {
            for (let x = rr[1]; x <= rr[2]; x++) set(x, rr[0], plaid(x, rr[0]));
          });
        };
        if (view === 'down') {
          // 꼭대기 리본 묶음
          rect(8, 0, 2, 1, DK); rect(10, 0, 2, 1, CD); set(9, 0, DL); set(11, 0, DL);
          crown([[1, 8, 11], [2, 7, 12], [3, 6, 13], [4, 5, 14], [5, 5, 14]]);
          // 앞챙 — 두 겹
          rect(4, 6, 12, 1, CD); rect(5, 6, 2, 1, DK); rect(13, 6, 2, 1, DK);
          rect(6, 7, 8, 1, DK);
          set(8, 6, CL); set(11, 6, CL);
        } else if (view === 'up') {
          rect(8, 0, 2, 1, DK); rect(10, 0, 2, 1, CD); set(9, 0, DL); set(11, 0, DL);
          crown([[1, 8, 11], [2, 7, 12], [3, 6, 13], [4, 5, 14], [5, 5, 14]]);
          // 뒷챙
          rect(5, 6, 10, 1, CD);
          rect(6, 7, 8, 1, DK);
          set(8, 6, CL); set(11, 6, CL);
        } else {
          // 옆모습 — 앞뒤로 챙이 삐죽 나온 헌팅캡
          rect(9, 0, 2, 1, DK); rect(11, 0, 2, 1, CD); set(10, 0, DL); set(12, 0, DL);
          crown([[1, 9, 12], [2, 7, 13], [3, 6, 14], [4, 5, 14], [5, 5, 14]]);
          // 앞챙(오른쪽)과 뒷챙(왼쪽)
          rect(4, 6, 13, 1, CD);
          rect(3, 7, 5, 1, DK);
          rect(11, 7, 7, 1, DK);
          set(8, 6, CL); set(12, 6, CL);
        }
        break;
      }

      /* ---------------- 🎧 포근 털 귀마개 — 얇은 크림 머리띠 아치와 아담한 솜털 패드 */
      case 'earmuffs': {
        const F = '#f3ecdf', L = '#fffdf7', S = '#dcd1bd', D = '#c4b79f';
        // 동글동글한 솜털 패드 4x4 — 왼쪽 귀 기준(2~5열, 9~12행), mirror면 14~17열로 뒤집는다
        const padCell = [
          [1, 0, F], [2, 0, F],
          [0, 1, F], [1, 1, L], [2, 1, L], [3, 1, S],
          [0, 2, F], [1, 2, L], [2, 2, F], [3, 2, S],
          [1, 3, S], [2, 3, D]
        ];
        const pad = function (x0, y0, mirror) {
          padCell.forEach(function (c) {
            const x = x0 + c[0];
            set(mirror ? (19 - x) : x, y0 + c[1], c[2]);
          });
        };
        if (view === 'down' || view === 'up') {
          // 머리 윗선을 따라 얇게 넘어가는 1px 머리띠 아치
          const arch = [
            [8, 4], [9, 4], [10, 4], [11, 4],
            [6, 5], [7, 5], [12, 5], [13, 5],
            [5, 6], [14, 6],
            [4, 7], [15, 7],
            [3, 8], [16, 8]
          ];
          arch.forEach(function (c) { set(c[0], c[1], F); });
          set(9, 4, L); set(10, 4, L);
          set(7, 5, L); set(12, 5, L);
          set(5, 6, S); set(14, 6, S);
          set(4, 7, S); set(15, 7, S);
          set(3, 8, S); set(16, 8, S);
          // 양쪽 귀 옆에 딱 붙는 솜털 패드
          pad(2, 9, false);
          pad(2, 9, true);
        } else {
          // 옆모습 — 정수리를 감싸는 띠가 뒤쪽 귀 자리 패드로 내려온다
          const arch = [
            [9, 4], [10, 4], [11, 4],
            [7, 5], [8, 5], [12, 5], [13, 5],
            [6, 6], [14, 6],
            [5, 7],
            [5, 8]
          ];
          arch.forEach(function (c) { set(c[0], c[1], F); });
          set(10, 4, L);
          set(8, 5, L); set(12, 5, L);
          set(6, 6, S); set(14, 6, S);
          set(5, 7, S); set(5, 8, S);
          // 옆모습 귀 위치에 동그란 솜털 패드 하나
          pad(4, 9, false);
        }
        break;
      }

      /* ---------------- 🏴‍☠️ 해적 선장 삼각모 — 남색 모자와 금색 테두리 */
      case 'pirate_hat': {
        const M = '#232b4a', D = '#161b33', L = '#3a466e', G = '#e8c14e', GD = '#c9962a';
        if (view === 'down' || view === 'up') {
          // 꼭대기 — 가운데가 솟은 삼각형
          rect(9, 0, 2, 1, L);
          rect(8, 1, 4, 1, M);
          rect(6, 2, 8, 1, M);
          rect(4, 3, 12, 1, M);
          rect(2, 4, 16, 1, M);
          rect(4, 5, 12, 1, D);
          rect(6, 6, 8, 1, D);
          // 금색 테두리 — 양쪽 날개 위쪽 가장자리에서 꼭대기까지
          set(4, 3, G); set(15, 3, G);
          set(3, 4, G); set(4, 4, G); set(15, 4, G); set(16, 4, G);
          set(5, 2, G); set(14, 2, G);
          set(2, 4, GD); set(17, 4, GD);
          // 가운데 작은 해골 단추
          set(9, 3, '#f4ecd8'); set(10, 3, '#f4ecd8');
          set(9, 4, '#f4ecd8'); set(10, 4, '#f4ecd8');
          set(9, 2, GD); set(10, 2, GD);
        } else {
          // 옆모습 — 앞뒤로 뾰족하게 솟은 삼각모
          rect(9, 0, 3, 1, L);
          rect(8, 1, 5, 1, M);
          rect(6, 2, 8, 1, M);
          rect(4, 3, 11, 1, M);
          rect(2, 4, 15, 1, M);
          rect(3, 5, 12, 1, D);
          rect(6, 6, 8, 1, D);
          // 금색 테두리
          set(4, 3, G); set(14, 3, G);
          set(3, 4, G); set(4, 4, G); set(2, 4, GD);
          set(15, 4, G); set(16, 4, G);
          set(5, 2, G); set(13, 2, G);
          set(8, 1, G); set(12, 1, G);
        }
        break;
      }

      /* ================= 🦑 2026-12-21 동물 머리띠·모자 4종 ================= */

      /* ---------------- 🦑 오징어 모자 — 삼각 지느러미와 동그란 눈 */
      case 'squid_hat': {
        const M2 = '#f6c2d4', L2 = '#ffeaf1', D2 = '#dd95ae', K2 = '#2a2530', W2 = '#ffffff', R2 = '#f08aa8';
        // 몸통(망토) — 위로 갈수록 좁아지는 오징어 통
        rect(9, 0, 2, 1, M2);
        rect(8, 1, 4, 1, M2);
        rect(7, 2, 6, 1, M2);
        rect(6, 3, 8, 1, M2);
        rect(5, 4, 10, 1, M2);
        rect(4, 5, 12, 1, M2);
        rect(4, 6, 12, 1, D2);
        // 위로 쏟아지는 삼각 지느러미(귀) 두 개 — TOP_PAD 여유를 써서 끝이 잘리지 않는다
        if (view === 'side') {
          rect(4, -1, 2, 1, M2);
          rect(4, 0, 3, 1, L2);
          rect(4, 1, 4, 1, M2);
          rect(14, -1, 2, 1, M2);
          rect(14, 0, 3, 1, L2);
          rect(13, 1, 3, 1, M2);
          // 옆모습의 큰 눈 하나
          set(11, 3, W2); set(12, 3, K2);
          set(11, 4, K2); set(12, 4, K2);
          set(10, 5, R2);
        } else {
          // 왼쪽 지느러미
          set(4, -2, L2);
          rect(4, -1, 2, 1, M2);
          rect(4, 0, 3, 1, L2);
          rect(4, 1, 4, 1, M2);
          // 오른쪽 지느러미
          set(15, -2, L2);
          rect(14, -1, 2, 1, M2);
          rect(13, 0, 3, 1, L2);
          rect(12, 1, 4, 1, M2);
          if (view === 'up') {
            // 뒤통수: 등 가운데 솟은 능선과 반짝 점
            set(9, 2, D2); set(10, 3, D2); set(10, 4, D2); set(9, 5, D2);
            set(8, 3, L2); set(12, 4, L2);
          } else {
            // 동그란 눈 두 개 — 왼쪽·오른쪽
            set(6, 3, W2); set(7, 3, K2);
            set(6, 4, K2); set(7, 4, K2);
            set(12, 3, W2); set(13, 3, K2);
            set(12, 4, K2); set(13, 4, K2);
            // 볼터치
            set(5, 5, R2); set(14, 5, R2);
          }
        }
        // 밑단 빨판 무늬
        set(6, 6, L2); set(9, 6, L2); set(12, 6, L2);
        break;
      }

      /* ---------------- 🦀 꽃게 집게 머리띠 — 톡 튀어나온 두 눈과 양옆 집게발 */
      case 'crab_headband': {
        const M2 = '#f36a2c', L2 = '#ff9c5f', D2 = '#c9451b', W2 = '#fbfdf7', K2 = '#2a2a30', P2 = '#ffd166';
        // 머리띠
        rect(4, 5, 12, 1, M2);
        rect(5, 6, 10, 1, D2);
        set(4, 5, D2); set(15, 5, D2);
        // 양옆 작은 집게발
        const crabClaw = function (side) {
          const mx = function (x) { return side < 0 ? x : 19 - x; };
          set(mx(4), 6, M2);
          set(mx(3), 5, M2); set(mx(3), 6, M2); set(mx(3), 7, M2);
          set(mx(2), 5, L2); set(mx(2), 7, L2);
          set(mx(2), 4, P2); set(mx(2), 8, D2);
        };
        crabClaw(-1);
        crabClaw(1);
        if (view === 'side') {
          // 앞쪽 눈 하나 크게, 뒤쪽 눈은 살짝 작게
          set(12, -1, W2);
          set(11, 0, W2); set(12, 0, K2); set(13, 0, W2);
          set(11, 1, W2); set(12, 1, W2); set(13, 1, W2);
          rect(12, 2, 1, 3, M2);
          set(6, 3, D2);
          set(7, 0, W2); set(8, 0, K2);
          set(7, 1, W2); set(8, 1, W2);
          rect(8, 2, 1, 3, M2);
        } else {
          // 왼쪽 눈 — 가느다란 눈대 위로 동그란 흰 눈
          set(6, -1, W2);
          set(5, 0, W2); set(6, 0, K2); set(7, 0, W2);
          set(5, 1, W2); set(6, 1, W2); set(7, 1, W2);
          rect(6, 2, 1, 3, M2);
          set(6, 3, D2);
          // 오른쪽 눈
          set(13, -1, W2);
          set(12, 0, W2); set(13, 0, K2); set(14, 0, W2);
          set(12, 1, W2); set(13, 1, W2); set(14, 1, W2);
          rect(13, 2, 1, 3, M2);
          set(13, 3, D2);
        }
        break;
      }

      /* ---------------- 🐼 판다 귀 모자 — 폭신한 하얀 후드와 까만 판다 귀 */
      case 'panda_hood': {
        const W2 = '#fbf9f4', S2 = '#dcd8cf', K2 = '#2a2a31', K2L = '#3f3f49';
        // 하얀 후드 — 머리를 감싸는 둥근 모자
        rect(7, 2, 6, 1, W2);
        rect(6, 3, 8, 1, W2);
        rect(5, 4, 10, 1, W2);
        rect(4, 5, 12, 1, W2);
        rect(4, 6, 12, 1, S2);
        // 보송한 털 테두리
        set(6, 6, W2); set(9, 6, W2); set(12, 6, W2);
        set(5, 5, S2); set(14, 5, S2);
        // 양옆으로 내려오는 후드 자락
        if (view === 'down' || view === 'up') {
          rect(4, 7, 2, 2, W2); rect(14, 7, 2, 2, W2);
          set(4, 8, S2); set(15, 8, S2);
        } else {
          // 옆모습은 뒤통수 쪽 자락만 살짝
          rect(4, 7, 2, 2, W2);
          set(4, 8, S2);
        }
        if (view === 'side') {
          // 옆모습 — 뒤쪽 귀와 앞쪽 귀
          rect(5, 1, 3, 2, K2); set(5, 2, K2); set(6, 2, K2);
          rect(11, 0, 4, 2, K2); set(12, 2, K2); set(13, 2, K2);
          set(6, 1, K2L); set(12, 1, K2L);
        } else {
          // 동글동글한 까만 판다 귀 두 개
          rect(5, 0, 2, 1, K2);
          rect(4, 1, 4, 1, K2);
          set(5, 1, K2L); set(5, 2, K2); set(6, 2, K2);
          rect(13, 0, 2, 1, K2);
          rect(12, 1, 4, 1, K2);
          set(14, 1, K2L); set(13, 2, K2); set(14, 2, K2);
          if (view === 'up') {
            // 뒤통수 후드 가운데 솔기
            set(10, 3, S2); set(10, 4, S2);
          }
        }
        break;
      }

      /* ---------------- 🐘 코끼리 귀·코 모자 — 넓은 귀와 앞으로 뻗은 작은 코 */
      case 'elephant_hat': {
        const M2 = '#9fb2c6', D2 = '#8298ad', L2 = '#c4d3e1', P2 = '#f2b6bb', PD2 = '#dd959c';
        // 회색 모자 몸통
        rect(7, 2, 6, 1, M2);
        rect(6, 3, 8, 1, M2);
        rect(5, 4, 10, 1, M2);
        rect(4, 5, 12, 1, M2);
        rect(4, 6, 12, 1, D2);
        set(8, 2, L2); set(9, 3, L2);
        if (view === 'up') {
          // 뒤통수 — 귀 바깥은 회색, 등은 살짝 짙게
          rect(3, 3, 2, 1, M2); rect(2, 4, 4, 1, M2); rect(1, 5, 5, 2, M2); rect(2, 7, 4, 1, M2); rect(3, 8, 2, 1, M2);
          rect(15, 3, 2, 1, M2); rect(14, 4, 4, 1, M2); rect(14, 5, 5, 2, M2); rect(14, 7, 4, 1, M2); rect(15, 8, 2, 1, M2);
          set(6, 5, D2); set(13, 5, D2); set(10, 4, D2);
        } else if (view === 'side') {
          // 옆모습 — 머리 옆을 덮는 큰 귀 하나(안쪽 연분홍)
          rect(5, 3, 2, 1, M2);
          rect(3, 4, 5, 1, M2);
          rect(2, 5, 7, 2, M2);
          rect(3, 7, 6, 1, M2);
          rect(4, 8, 3, 1, M2);
          rect(4, 4, 3, 1, P2);
          rect(3, 5, 4, 2, P2);
          rect(4, 7, 3, 1, P2);
          set(4, 6, PD2); set(6, 6, PD2);
          // 앞쪽으로 뻗은 작은 코 — 끝이 살짝 말려 올라간다
          set(14, 5, L2); set(15, 5, M2);
          set(15, 6, M2); set(16, 6, L2);
          set(16, 7, M2); set(17, 7, D2);
          set(17, 8, M2); set(17, 9, L2);
          set(16, 9, P2);
        } else {
          // 양옆으로 넓게 펼친 큰 귀 — 안쪽은 연분홍
          rect(3, 3, 2, 1, M2);
          rect(2, 4, 4, 1, M2);
          rect(1, 5, 5, 2, M2);
          rect(2, 7, 4, 1, M2);
          rect(3, 8, 2, 1, M2);
          rect(15, 3, 2, 1, M2);
          rect(14, 4, 4, 1, M2);
          rect(14, 5, 5, 2, M2);
          rect(14, 7, 4, 1, M2);
          rect(15, 8, 2, 1, M2);
          // 귀 안쪽 연분홍
          rect(3, 4, 2, 1, P2);
          rect(2, 5, 3, 2, P2);
          rect(3, 7, 2, 1, P2);
          rect(15, 4, 2, 1, P2);
          rect(15, 5, 3, 2, P2);
          rect(15, 7, 2, 1, P2);
          set(3, 6, PD2); set(16, 6, PD2);
          // 앞쪽으로 귀엽게 뻗은 작은 코
          set(9, 6, L2); set(10, 6, M2);
          set(9, 7, M2); set(10, 7, L2);
          set(10, 8, M2);
          set(11, 9, M2); set(10, 9, P2);
          // 작은 상아 포인트
          set(8, 8, '#fff8e6');
        }
        break;
      }

      default:
        return null;
    }

    // 🎀 하이 포니테일 꼬리 — 모자가 차지하지 않은 칸에만 덧그립니다(모자 뒤에서 나온 꼬리)
    if (tail && view === 'side' && PONY_TAIL_HATS[id]) {
      for (let i = 0; i < PONY_TAIL_ROWS.length; i++) {
        const r = PONY_TAIL_ROWS[i];
        const x = r[0] + (r[2] ? tail.sway : 0), y = r[1] + TOP_PAD;
        if (x < 0 || x >= W || y < 0 || y >= GH) continue;
        if (cells[y][x]) continue;
        cells[y][x] = tail[r[3]];
      }
    }

    outline(cells, LINE);
    return toCanvas(cells);
  }

  const cache = new Map();

  // 🐑 양 후드(red_sheep_hood · cream_sheep_hood) — avatars.js가 만든 20×26 후드 오버레이(0~14행 · 얼굴 창은 투명)를
  //    모자 캔버스(20×(26+TOP_PAD))의 TOP_PAD만큼 내려 옮겨 그립니다. 왼쪽 보기는 좌우 반전.
  function hoodCanvas(kind, dir) {
    const avs = window.AVATAR_SPRITES;
    if (!avs || !avs.sheepHood) return null;
    const view = dir === 'left' || dir === 'right' ? 'side' : dir;
    const src = avs.sheepHood(kind, view);
    if (!src) return null;
    const c = document.createElement('canvas');
    c.width = W; c.height = GH;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (dir === 'left') { g.translate(W, 0); g.scale(-1, 1); }
    g.drawImage(src, 0, TOP_PAD);
    return c;
  }

  // 🐷 아기돼지 후드(pig_hood) — avatars.js가 만든 20×26 후드 오버레이(0~14행 · 얼굴 창은 투명)를
  //    모자 캔버스(20×(26+TOP_PAD))의 TOP_PAD만큼 내려 옮겨 그립니다. 왼쪽 보기는 좌우 반전. kind·방향마다 한 장 고정.
  function pigHoodCanvas(dir) {
    const avs = window.AVATAR_SPRITES;
    if (!avs || !avs.pigHood) return null;
    const view = dir === 'left' || dir === 'right' ? 'side' : dir;
    const src = avs.pigHood('pig_c', view);
    if (!src) return null;
    const c = document.createElement('canvas');
    c.width = W; c.height = GH;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (dir === 'left') { g.translate(W, 0); g.scale(-1, 1); }
    g.drawImage(src, 0, TOP_PAD);
    return c;
  }

  function hatCanvas(id, dir, hairStyle, hairColor, avatarIndex, frame) {
    const view = dir === 'left' || dir === 'right' ? 'side' : dir;
    // 🐷 아기돼지 후드 — 아바타·헤어·걷기 프레임과 무관하게 방향마다 한 장으로 고정입니다
    const pigKind = (window.AVATAR_SPRITES && window.AVATAR_SPRITES.pigHoodArt) ? window.AVATAR_SPRITES.pigHoodArt(id) : '';
    if (pigKind) {
      const pk = 'pighood:' + id + ':' + view + (dir === 'left' ? ':left' : '');
      if (cache.has(pk)) return cache.get(pk);
      const pc = pigHoodCanvas(dir);
      if (!pc) return null;
      cache.set(pk, pc);
      return pc;
    }
    // 🐑 양 후드 — 아바타·헤어·걸기 프레임과 무관하게 kind·방향마다 한 장으로 고정입니다
    const hoodKind = (window.AVATAR_SPRITES && window.AVATAR_SPRITES.sheepHoodArt) ? window.AVATAR_SPRITES.sheepHoodArt(id) : '';
    if (hoodKind) {
      const hkey = 'hood:' + id + ':' + view + (dir === 'left' ? ':left' : '');
      if (cache.has(hkey)) return cache.get(hkey);
      const hc = hoodCanvas(hoodKind, dir);
      if (!hc) return null;
      cache.set(hkey, hc);
      return hc;
    }
    // 🎀 하이 포니테일 + 뒤통수를 덮는 모자 옆모습 — 머리색·아바타·걷기 프레임까지 캐시 키에 넣습니다
    const pony = (view === 'side' && hairStyle === 'highpony' && PONY_TAIL_HATS[id]) ? 1 : 0;
    // 왼쪽은 오른쪽 그림을 뒤집어 씁니다 — 캐시 키에 방향을 넣지 않으면
    // 먼저 만든 쪽(보통 right)을 left가 그대로 받아 모자가 뒤통수로 갑니다.
    const key = id + ':' + view + (dir === 'left' ? ':left' : '') +
      (pony ? ':pony:' + (avatarIndex | 0) + ':' + (hairColor || '') + ':' + (frame === 1 ? 1 : 0) : '');
    if (cache.has(key)) return cache.get(key);
    const c = paint(id, view, pony ? ponyTailFor(hairColor, avatarIndex, frame) : null);
    if (!c) return null;
    if (dir === 'left') {
      const m = document.createElement('canvas');
      m.width = W; m.height = GH;
      const g = m.getContext('2d');
      g.translate(W, 0); g.scale(-1, 1);
      g.drawImage(c, 0, 0);
      cache.set(key, m);
      return m;
    }
    cache.set(key, c);
    return c;
  }

  window.HAT_SPRITES = {
    width: W,
    height: GH,
    topPad: TOP_PAD,
    canvas: hatCanvas,
    // 캐릭터 그림 위에 모자를 얹은 미리보기 캔버스 (outfitId·머리 모양·머리색을 주면 그 모습 그대로)
    // 🐑 양 후드(red_sheep_hood · cream_sheep_hood)는 SPR.canvas 가 0~14행을 얼굴 창만 남긴 뒤 그 위에 후드를 얹습니다.
    //    (frame().hat 은 2027-01-01f 분리 후 모든 의상에서 true)
    worn: function (hatId, avatarIndex, dir, outfitId, hairStyle, hairColor, extraPal) {
      // 🐑 후드를 쓰면 아바타 0~14행이 얼굴 창만 남도록 SPR.canvas 에 hatId를 넘깁니다
      const av = (window.AVATAR_SPRITES ? window.AVATAR_SPRITES.canvas(avatarIndex | 0, dir || 'down', 0, outfitId || '', hairStyle || '', hairColor || '', extraPal, hatId || '') : null);
      const fr = (window.AVATAR_SPRITES && window.AVATAR_SPRITES.frame) ? window.AVATAR_SPRITES.frame(outfitId || '') : null;
      const showHat = !fr || fr.hat !== false;
      const c = document.createElement('canvas');
      c.width = Math.max(W, av ? av.width : W);
      c.height = Math.max(GH, (av ? av.height : H) + TOP_PAD);
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      // 캐릭터는 위 여유(TOP_PAD)만큼 내려 그리고, 모자 캔버스는 (0,0)에 그대로 얹습니다
      if (av) g.drawImage(av, 0, TOP_PAD);
      const hat = (hatId && showHat) ? hatCanvas(hatId, dir || 'down', hairStyle || '', hairColor || '', avatarIndex | 0, 0) : null;
      if (hat) g.drawImage(hat, 0, 0);
      return c;
    }
  };
})();
