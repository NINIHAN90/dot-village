/**
 * 소소한 동네 마을 — 마을 지도와 오브젝트 배치
 *
 * 타일 문자: . 풀밭 / # 흙길 / = 돌광장 / ~ 물 / b 나무다리 / : 모래 / v 텃밭 흙 / V 밀밭
 *            (실내) W 벽 / w 나무 바닥 / s 빵집 바닥
 *            남쪽은 모래사장(:)과 바다(~), 바다로 나가는 나무 데크(b)가 이어집니다.
 * 오브젝트의 x, y는 타일 단위이고, y는 오브젝트의 "발밑" 기준입니다.
 * 마을(SCENES.outside)과 집·빵집·잡화점 실내(SCENES['house-1'] … SCENES.shop),
 * 동쪽 캠핑장 텐트 안(SCENES.tent)을 함께 담습니다.
 * 2026-12-18 동쪽 확장: 마을 64×60 → 84×60 (0~63열 그대로, 64~83열에 빈집 2채와 캠핑장).
 * 물건(ITEMS)은 items.js, 채집물·물고기·가구는 shop-data.js와 함께 고치면 됩니다.
 */
(function () {
  'use strict';

  // 실내 방 바닥/벽을 만드는 도우미 (위 wallRows 줄은 벽, 나머지는 바닥)
  function room(w, h, floor, wallRows) {
    const rows = [];
    const wall = typeof wallRows === 'number' ? wallRows : 3;
    for (let y = 0; y < h; y++) {
      let s = '';
      for (let x = 0; x < w; x++) s += y < wall ? 'W' : (floor || 'w');
      rows.push(s);
    }
    return rows;
  }

  /* ------------------------------------------------------------------ 마을(바깥) */
  const outside = {
    id: 'outside',
    name: '소소한 동네 마을',
    interior: false,
    width: 84,
    height: 60,
    spawn: { x: 32.5, y: 23.6 },
    walkableTiles: '.#=:bvV',
    solidTiles: '~',
    map: [
      '....................................................................................',
      '....................................................................................',
      '....................................................................................',
      '................................##..................................................',
      '................................##..................................................',
      '................................##..................................................',
      '................................##..................................................',
      '................................##...........................................###....',
      '................................##...........................................###....',
      '.......###......................##...........................................###....',
      '.......##.......................##...........###################################....',
      '........#####...................##.....................#.........#..................',
      '............##..................##.....................#.........#..................',
      '............###............#######.....................#.........#..................',
      '............##....#####===================.............#.........#..................',
      '............##.........===================.............#.........#..................',
      '........#...##.........===================....vvvvvvvv.#.........#..................',
      '........##..##.........===================....vvvvvvvv.#.........#..................',
      '........##..##.........===================####vvvvvvvv.#..####...#..####............',
      '..#####################===================####vvvvvvvv#############################.',
      '.......................===================....vvvvvvvv..............................',
      '.............vvvvvvvv..===================....vvvvvvvv..............................',
      '.............vvvvvvvv..===================..........................................',
      '.............vvvvvvvv..===================..........................................',
      '.............vvvvvvvv..===================..........................................',
      '........#..............===================##########................................',
      '..########################......##..................................................',
      '.......................VVVVVVVV.##..................................................',
      '.......................VVVVVVVV.##..................................................',
      '.........:bb:::........VVVVVVVV.##..................################................',
      '......::::bb~:::::.....VVVVVVVV.##...........########..............#................',
      '.....::~~~bb~~~~~::....VVVVVVVV.##...........########..............#................',
      '....::~~~~bb~~~~~~::...VVVVVVVV.##..................#..............#................',
      '...::~~~~~bb~~~~~~~::.........####..................#..............#................',
      '...::~~~~~bb~~~~~~~::...........##..................#..............#................',
      '...:~~~~~~bb~~~~~~~~:...........##..................#..............#................',
      '...::~~~~~bb~~~~~~~::...........##..................#..............#................',
      '...::~~~~~bb~~~~~~~::...........##############################################......',
      '....::~~~~bb~~~~~~::.........#####..................................................',
      '.....::~~~bb~~~~~::..........#####..................................................',
      '......::::bb~:::::..............##..................................................',
      '.........:bb:::.................##..................................................',
      '................................##..................................................',
      '................................##..................................................',
      '..........................::::###################...................................',
      '....................::::::::::::##::::::::::........................................',
      '...............:::::::::::::::::##:::::::::::::::...................................',
      '..........::::::::::::::::::::::##::::::::::::::::::::..................::::::::::::',
      '.....::::::::::::::::::::::::::bbb:::::::::::::::::::::::::..........:::::::::::::::',
      '..:::::::::::::::::::::::::::::bbb::::::::::::::::::::::::::::....::::::::::::::::::',
      '::::::~~~~~~~~~~~~~~~~~~~~~~~~~bbb~~~~~~~~~~~~~~~~~~~~~~~~:::::::::::::~~~~~~~~~~~~~',
      ':::~~~~~~~~~~~~~~~~~~~~~~~~~~~~bbb~~~~~~~~~~~~~~~~~~~~~~~~~~~:::::::~~~~~~~~~~~~~~~~',
      '::~~~~~~~~~~~~~~~~~~~~~~~~~~~~~bbb~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~bbb~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~bbb~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
    objects: [
      { kind: 'bakery', x: 18.2, y: 13.2, scene: 'bakery', doorAt: { x: 18.9, y: 14.1 } },
      // 동네 잡화점 — 광장 동쪽 길에서 골목으로 이어집니다
      { kind: 'shop', x: 45.8, y: 30.0, roof: 'moss', wall: 'butter', scene: 'shop', doorAt: { x: 46.4, y: 30.35 } },
      // 🕵️ 마피아 게임방(마을 회관) — 2026-12-18 오른쪽 맨 위 구석 ‘밤 거리’로 옮겼습니다.
      // 해변 길에서 올라오는 오솔길(55열)이 앞길(10행 흙길)과 만나는 자리에, 홀덤펍과 나란히 섭니다.
      { kind: 'mafia_hall', x: 58.8, y: 9.2,
        scene: 'mafia', doorAt: { x: 59.4, y: 10.45 } },
      // ♠️ 홀덤펍 — 마피아 회관 바로 옆(서쪽) 같은 밤 거리, 문은 앞길(10행)을 향합니다
      { kind: 'holdem_pub', x: 48.6, y: 9.2, scene: 'holdem',
        doorAt: { x: 49.85, y: 10.45 } },
      // 🪑 공방 가구점 — 옛 홀덤펍 자리. 가구·벽지·바닥재를 팔고 집 업그레이드도 맡습니다.
      // 문은 마피아 회관·분양소와 같은 광장 북쪽 길(13~14행)을 향합니다.
      { kind: 'workshop', x: 37.8, y: 12.2, scene: 'workshop',
        doorAt: { x: 38.6, y: 13.45 } },
      // 🐾 유기동물 분양소 — 광장 북쪽, 빵집과 공방 가구점 사이 (문은 광장을 향해 남쪽)
      // 지붕이 다른 건물과 겹치지 않도록 북쪽 줄에 나란히 세웠습니다.
      { kind: 'shelter', x: 27.0, y: 11.2, scene: 'shelter',
        doorAt: { x: 27.7, y: 12.45 } },
      // 크림색 집 — 서쪽 주택가(버터색 집 바로 위, 길 하나 건너)
      { kind: 'house', id: 'house-1', x: 8.4, y: 16.2, roof: 'moss', wall: 'cream',
        scene: 'house-1', doorAt: { x: 9.0, y: 17.45 } },
      // 🏡 6번 집(하늘색 집) — 1번 집 위·살짝 왼쪽, 넉넉히 띄워서
      { kind: 'house', id: 'house-6', x: 7.0, y: 7.6, roof: 'slate', wall: 'sky',
        scene: 'house-6', doorAt: { x: 7.6, y: 8.85 } },
      // 🏡 7번 집(보랏빛 집) — 마피아 회관 동쪽 측면, 붙지 않게 비스듬히 아래
      { kind: 'house', id: 'house-7', x: 60.0, y: 17.6, roof: 'plum', wall: 'lilac',
        scene: 'house-7', doorAt: { x: 60.6, y: 18.85 } },
      { kind: 'house', id: 'house-2', x: 8.4, y: 25.2, roof: 'slate', wall: 'butter',
        scene: 'house-2', doorAt: { x: 9.0, y: 26.2 } },
      { kind: 'house', id: 'house-3', x: 57.0, y: 28.6, roof: 'moss', wall: 'mint', flip: 'True',
        scene: 'house-3', doorAt: { x: 56.4, y: 29.5 } },
      { kind: 'house', id: 'house-4', x: 41.0, y: 36.4, roof: 'terracotta', wall: 'rose',
        scene: 'house-4', doorAt: { x: 41.6, y: 37.5 } },
      { kind: 'house', id: 'house-5', x: 58.0, y: 36.4, roof: 'slate', wall: 'cream',
        scene: 'house-5', doorAt: { x: 58.6, y: 37.5 } },
      // 🏡 8번 집(복숭아색 집) · 9번 집(세이지색 집) — 2026-12-18 동쪽 확장 주거 구역
      // 19행 동쪽 길(64~82열) 위쪽 잔디에 7번 집(근당의 집, y 17.6)과 같은 라인으로 나란히 섭니다.
      // 문은 남쪽 19행 길을 향하고, 18행에 7번 집과 같은 폭(4칸)의 앞 오솔길이 이어집니다.
      // 65열 세로 길(10행 밤 거리 ↔ 19행 동쪽 길)이 8번 집 왼쪽을 지나갑니다.
      { kind: 'house', id: 'house-8', x: 69.8, y: 17.6, roof: 'slate', wall: 'peach',
        scene: 'house-8', doorAt: { x: 70.4, y: 18.85 } },
      // 🏡 9번 집(세이지색 집) — 2026-12-19 거봉맘 집(3번, x 57.0 · y 28.6) 오른쪽 옆으로 이동.
      // 같은 28.6행 라인에 나란히 서고, 문은 남쪽 29행 앞길을 향합니다. 29행 앞길이 52~67열까지 이어지고
      // 67열 세로길이 37행 해변 길과 이어집니다. (원래 자리 79.2, 17.6은 숲과 동굴 진입로 여백으로 정리)
      { kind: 'house', id: 'house-9', x: 65.6, y: 28.6, roof: 'terracotta', wall: 'sage',
        scene: 'house-9', doorAt: { x: 66.2, y: 29.5 } },
      // 💇 동네 미용실 — 부두로 내려가는 세로 길(32~33열) 바로 오른쪽, 4번 집 왼쪽 아래 잔디.
      // 문은 남쪽 해변 길(44행)을 향하고, 지붕이 그 길과 4번 집 문 앞 통행을 가리지 않게 붙였습니다.
      // 2026-12-16 사용자 요청으로 피루기 집(5번) 아래에서 이 자리로 옮겼습니다.
      { kind: 'salon', x: 38.2, y: 44.02, scene: 'salon',
        doorAt: { x: 38.2, y: 44.45 } },

      // 🥃 바닷가 재즈바 「로우 타이드 (Low Tide)」 — 남쪽 해변 가장 왼쪽 잔디에 앉혔습니다.
      // 2026-12-17 사용자 요청: "조금만 더 위로… 모래사장 안에 안 들어와도 될 것 같… 왼쪽 나무 정도로 지붕끝이 닿게 올려주고 위치도 그만큼 왼쪽으로"
      // → 기단이 모래사장 위쪽 잔디(46행)에 서고, 평지붕 끝이 왼쪽 나무(3.5, 43) 높이에 닿습니다.
      // 문은 남쪽 잔디·모래사장 쪽을 향하고, 서쪽 잔디·동쪽 모래사장 어느 쪽으로도 돌아갈 수 있습니다.
      { kind: 'jazzbar', x: 5.2, y: 46.6, scene: 'jazzbar',
        doorAt: { x: 5.2, y: 46.85 } },
      // 앞쪽 안내 푯말 — 문에서 동쪽으로 두 칸, 잔디에 세웠습니다(기둥만 막힘)
      { kind: 'jazzsign', x: 7.6, y: 47.6 },

      // 🏴‍☠️ 고잉 울프호 (2026-12-20) — 남쪽 해변 부두 끝 바로 오른쪽 바다에 정박한 해적선.
      // 배라는 것은 물(~) 위에 떠 있어 걸어 들어갈 수 없으므로 충돌 상자는 없습니다.
      // 부두 끝 발판(doorAt)에서 [🏴‍☠️ 고잉 울프호 타기]로 선실(going_merry)에 오르고, 내리면 부두 끝으로 돌아옵니다.
      { kind: 'going_merry', x: 39.0, y: 57.3, scene: 'going_merry', doorAt: { x: 32.5, y: 54.55 } },

      // 집마다 같은 규격으로 정렬한 표지판 (소유자 이름이 여기에 붙습니다) — 2026-12-19 통일
      // 규칙: 푯말은 집 오른쪽 앞(x + 2.8), 우편함은 집 왼쪽 앞(x - 2.4), 앞쪽 간격은 둘 다 집 발밑에서 y + 0.6
      //   · house-3은 flip(문이 왼쪽)이라 앞 오솔길(52~56열)을 피해 문 오른쪽(x + 0.8)에 우편함
      //   · house-9는 2026-12-19 3번 집 오른쪽으로 옮겨 새 규격(툿말 x+2.8 · 우편함 x-2.4) 그대로
      { kind: 'sign', house: 'house-1', x: 11.2, y: 16.8 },
      { kind: 'sign', house: 'house-6', x: 9.8, y: 8.2 },
      { kind: 'sign', house: 'house-7', x: 62.8, y: 18.2 },
      { kind: 'sign', house: 'house-2', x: 11.2, y: 25.8 },
      { kind: 'sign', house: 'house-3', x: 59.8, y: 29.2 },
      { kind: 'sign', house: 'house-4', x: 43.8, y: 37.0 },
      { kind: 'sign', house: 'house-5', x: 60.8, y: 37.0 },
      { kind: 'sign', house: 'house-8', x: 72.6, y: 18.2 },
      { kind: 'sign', house: 'house-9', x: 68.4, y: 29.2 },

      // 집 앞 작은 우편함 — 푯말 반대쪽(집 왼쪽 앞), 푯말과 같은 높이·같은 앞쪽 간격
      // [들어가기]와 [편지함]이 서로 겹치지 않게 두었습니다. (칸 한가운데에 세워 둡니다)
      { kind: 'mailbox', house: 'house-1', tint: 'cream', x: 6.0, y: 16.8 },
      { kind: 'mailbox', house: 'house-6', tint: 'lilac', x: 4.6, y: 8.2 },
      { kind: 'mailbox', house: 'house-7', tint: 'cream', x: 57.6, y: 18.2 },
      { kind: 'mailbox', house: 'house-2', tint: 'butter', x: 6.0, y: 25.8 },
      { kind: 'mailbox', house: 'house-3', tint: 'mint', x: 57.8, y: 29.2 },
      { kind: 'mailbox', house: 'house-4', tint: 'rose', x: 38.6, y: 37.0 },
      { kind: 'mailbox', house: 'house-5', tint: 'lilac', x: 55.6, y: 37.0 },
      { kind: 'mailbox', house: 'house-8', tint: 'butter', x: 67.4, y: 18.2 },
      { kind: 'mailbox', house: 'house-9', tint: 'mint', x: 63.2, y: 29.2 },

      // 밀밭 — 가로 4 × 세로 3 = 열두 포기 (1분마다 다시 자랍니다)
      // 흙 밭(V)은 x23~30 · y27~32. 밀 이삭이 밭 밖으로 나가지 않도록 포기마다 여백을 두었습니다.
      { kind: 'wheat', id: 'w1', x: 24.15, y: 29.10 },
      { kind: 'wheat', id: 'w2', x: 25.95, y: 29.10 },
      { kind: 'wheat', id: 'w3', x: 27.75, y: 29.10 },
      { kind: 'wheat', id: 'w4', x: 29.55, y: 29.10 },
      { kind: 'wheat', id: 'w5', x: 24.15, y: 30.70 },
      { kind: 'wheat', id: 'w6', x: 25.95, y: 30.70 },
      { kind: 'wheat', id: 'w7', x: 27.75, y: 30.70 },
      { kind: 'wheat', id: 'w8', x: 29.55, y: 30.70 },
      { kind: 'wheat', id: 'w9', x: 24.15, y: 32.30 },
      { kind: 'wheat', id: 'w10', x: 25.95, y: 32.30 },
      { kind: 'wheat', id: 'w11', x: 27.75, y: 32.30 },
      { kind: 'wheat', id: 'w12', x: 29.55, y: 32.30 },

      // 🐄 목장 — 밀밭 바로 아래 잔디를 울타리로 둘러친 소·닭 우리 (가로 8 × 세로 5칸)
      // 북쪽(밀밭 쪽)과 동쪽(마을 길 쪽)에 문을 두어 어느 쪽에서든 들어갈 수 있습니다.
      { kind: 'fence_h', x: 21.5, y: 36.4 },
      { kind: 'fence_h', x: 22.5, y: 36.4 },
      { kind: 'fence_h', x: 23.5, y: 36.4 },
      { kind: 'fence_h', x: 24.5, y: 36.4 },
      { kind: 'fence_h', x: 25.5, y: 36.4 },
      { kind: 'fence_h', x: 28.5, y: 36.4 },
      { kind: 'fence_h', x: 21.5, y: 40.4 },
      { kind: 'fence_h', x: 22.5, y: 40.4 },
      { kind: 'fence_h', x: 23.5, y: 40.4 },
      { kind: 'fence_h', x: 24.5, y: 40.4 },
      { kind: 'fence_h', x: 25.5, y: 40.4 },
      { kind: 'fence_h', x: 26.5, y: 40.4 },
      { kind: 'fence_h', x: 27.5, y: 40.4 },
      { kind: 'fence_h', x: 28.5, y: 40.4 },
      { kind: 'fence_v', x: 21.5, y: 37 },
      { kind: 'fence_v', x: 21.5, y: 38 },
      { kind: 'fence_v', x: 21.5, y: 39 },
      { kind: 'fence_v', x: 21.5, y: 40 },
      { kind: 'fence_v', x: 28.5, y: 37 },
      { kind: 'fence_v', x: 28.5, y: 38 },
      { kind: 'fence_v', x: 28.5, y: 41 },
      // 우리 안 — 건초더미·물통·소·닭 (밀이랑 대화하는 대상이 아니라 다가가서 먹이는 동물)
      { kind: 'hay', x: 22.4, y: 40.2 },
      { kind: 'trough', x: 21.9, y: 38.6 },
      { kind: 'cow', id: 'cow-1', x: 24.2, y: 39.2 },
      { kind: 'chicken', id: 'hen-1', x: 26.6, y: 38.2 },
      { kind: 'chicken', id: 'hen-2', x: 23.0, y: 37.4 },
      // 목장 팻말 — 동쪽 문 옆, 마을 길에서도 한눈에 보이게
      { kind: 'ranchname', x: 30.4, y: 37.6 },

      // 채집물 — 나무 그늘·텃밭·풀밭 (1분마다 다시 자랍니다)
      { kind: 'gather', id: 'g1', item: 'apple', x: 2.9, y: 6.2 },
      { kind: 'gather', id: 'g2', item: 'peach', x: 48.4, y: 5.6 },
      { kind: 'gather', id: 'g3', item: 'carrot', x: 22.4, y: 31.9 },
      { kind: 'gather', id: 'g4', item: 'cabbage', x: 45.4, y: 17.5 },
      { kind: 'gather', id: 'g5', item: 'herb', x: 34.8, y: 31.8 },
      { kind: 'gather', id: 'g6', item: 'mushroom', x: 20.5, y: 40.4 },

      // 🏖️ 남쪽 해변 채집물 — 모래사장과 얕은 물가 (1분마다 다시 자랍니다)
      { kind: 'gather', id: 'b1', item: 'shell', x: 18.5, y: 48.4 },
      { kind: 'gather', id: 'b2', item: 'starfish', x: 23.5, y: 46.9 },
      { kind: 'gather', id: 'b3', item: 'coral', x: 36.5, y: 47.5 },
      { kind: 'gather', id: 'b4', item: 'conch', x: 43.5, y: 48.3 },
      { kind: 'gather', id: 'b5', item: 'urchin', x: 8.5, y: 49.1 },
      { kind: 'gather', id: 'b6', item: 'pearl', x: 49.5, y: 48.6 },

      // 🪵 남쪽 해변 유목 — 퀘스트(유목 20개)용으로 딱 3곳만 흩어 놓았습니다(1분마다 다시 밀려옵니다)
      { kind: 'gather', id: 'd1', item: 'driftwood', x: 14.5, y: 48.2 },
      { kind: 'gather', id: 'd2', item: 'driftwood', x: 28.5, y: 49.3 },
      { kind: 'gather', id: 'd3', item: 'driftwood', x: 47.5, y: 48.2 },

      // 연못 낚시터 (낚시대가 있으면 여기서 물고기를 낚습니다)
      { kind: 'fishspot', id: 'f1', x: 8.4, y: 30.4 },
      { kind: 'fishspot', id: 'f2', x: 15.4, y: 40.5 },
      // 🌊 바다 낚시터 — 모래 물가 네 곳(양 끝 포함)과 나무 데크 부두 왼쪽 옆 물가 한 곳
      //    (2026-12-20 사용자 요청: 부두 끝 고잉 울프호 타는 발판과 겹치지 않게 sf3을 부두 왼쪽 옆 물가로 옮김)
      { kind: 'fishspot', id: 'sf1', x: 26.5, y: 49.6, sea: true },
      { kind: 'fishspot', id: 'sf2', x: 38.5, y: 49.6, sea: true },
      { kind: 'fishspot', id: 'sf3', x: 30.5, y: 52.5, sea: true },
      { kind: 'fishspot', id: 'sf4', x: 4.5, y: 50.2, sea: true },
      { kind: 'fishspot', id: 'sf5', x: 59.5, y: 50.2, sea: true },

      // 🏖️ 해변 소품 — 그늘 파라솔·돗자리·모래성·표지판
      { kind: 'parasol', x: 21.0, y: 46.4, tint: 'coral' },
      { kind: 'parasol', x: 42.0, y: 46.9, tint: 'mint' },
      { kind: 'beachtowel', flat: true, x: 24.4, y: 47.9, tint: 'coral' },
      { kind: 'sandcastle', x: 37.8, y: 47.8 },
      { kind: 'beachsign', x: 28.4, y: 45.4 },
      { kind: 'rock', x: 55.5, y: 48.4 },

      // ⛺ 해변가 캠핑장 (2026-12-19 이동) — 피루기(5번) 집 오른쪽~동쪽 넓은 풀밭 · 63~82열 · 38~46행
      // 37행 길 남쪽, 남쪽 해변 바로 위 넓은 잔디에 텐트·모닥불·자판기·알전구 가랜드를 여유 있게 펼쳤습니다.
      // (2026-12-18 밤 4·5번 집 사이에 있던 캠핑장을 사용자 요청으로 옮기고, 그 자리는 풀밭·나무 몇 그루와 해변 길로 정리)
      // 텐트 — 들어가서 침낭에 누워 쉴 수 있는 장면(scene:'tent'), 문은 남쪽 바다를 향합니다
      { kind: 'tent', x: 78.2, y: 45.2, scene: 'tent', doorAt: { x: 78.2, y: 46.05 } },
      // 해먹 — 기둥 사이 천에 누워 쉬기 ([🛏️ 눕기])
      { kind: 'hammock', x: 66.2, y: 46.0 },
      // 피크닉 돗자리 — 밟고 다닐 수 있는 flat 장식 (과일·바구니 포함), 텐트 문 앞 모래사장에 깔았습니다
      { kind: 'picnicblanket', flat: true, x: 78.4, y: 47.4 },
      // 공원 벤치 — 해변을 바라보는 자리
      { kind: 'bench', x: 70.4, y: 46.8, facing: 'down' },
      // 🔥 모닥불과 통나무 의자 네 개 — 둘러앉아 쉬거나 모닥불 앞에 서서 간식 굽기
      { kind: 'campfire', x: 69.8, y: 42.8 },
      { kind: 'logseat', x: 67.8, y: 42.7, dir: 'right' },
      { kind: 'logseat', x: 71.8, y: 42.7, dir: 'left' },
      { kind: 'logseat', x: 69.8, y: 40.9, dir: 'down' },
      { kind: 'logseat', x: 69.8, y: 44.7, dir: 'up' },
      // 🥤 캠핑 자판기 — 생 마시멜로(12코인)·생 고구마(14코인)를 파는 빨간 자판기
      // 모닥불(69.8,42.8)에서 3.96칸 거리, 오른쪽·아래 통나무 의자와 3칸 이상 띄워 [앉기]를 가리지 않게 두었습니다
      { kind: 'vending', x: 72.6, y: 45.6 },
      // 💡 알전구 가랜드 — 두 줄이 가운데 기둥(71.6)을 함께 쓰며 모닥불 위를 길게 잇습니다
      { kind: 'garland', x: 68.5, y: 39.8 },
      { kind: 'garland', x: 74.7, y: 39.8 },
      // 캠핑장 팻말 — 37행 길 남쪽 입구
      { kind: 'campsign', x: 63.9, y: 38.5 },
      // 캠핑장 꽃 — 길과 오브젝트를 막지 않는 잔디 가장자리
      { kind: 'flower', x: 64.2, y: 39.6, tint: 'pink' },
      { kind: 'flower', x: 67.6, y: 38.4, tint: 'yellow' },
      { kind: 'flower', x: 74.6, y: 43.4, tint: 'white' },
      { kind: 'flower', x: 75.0, y: 42.0, tint: 'pink' },
      { kind: 'flower', x: 69.0, y: 46.9, tint: 'white' },
      { kind: 'flower', x: 63.2, y: 41.4, tint: 'white' },
      { kind: 'flower', x: 78.8, y: 38.3, tint: 'pink' },
      { kind: 'flower', x: 74.4, y: 46.8, tint: 'yellow' },
      // 💡 캠핑장 가로등 — 입구·모닥불 옆·해변 쪽
      { kind: 'lamp', x: 66.6, y: 38.4 },
      { kind: 'lamp', x: 66.9, y: 41.6 },
      { kind: 'lamp', x: 82.0, y: 46.4 },
      // 💡 가로등 — 19행 동쪽 길가(8·9번 집 앞)
      { kind: 'lamp', x: 68.0, y: 20.3 },
      { kind: 'lamp', x: 73.7, y: 20.3 },
      { kind: 'lamp', x: 79.5, y: 20.3 },
      // 🌊 동쪽 모래톱 바다 낚시터
      { kind: 'fishspot', id: 'sf6', x: 76.5, y: 50.2, sea: true },
      // 🏖️ 동쪽 해변 채집물 — 60~83열 모래사장 전체에 듬성듬성 고르게 (조개·불가사리·산호·소라·진주)
      { kind: 'gather', id: 'b7', item: 'shell', x: 62.8, y: 50.6 },
      { kind: 'gather', id: 'b8', item: 'starfish', x: 68.4, y: 49.6 },
      { kind: 'gather', id: 'b9', item: 'coral', x: 73.0, y: 48.4 },
      { kind: 'gather', id: 'b10', item: 'conch', x: 78.0, y: 49.6 },
      { kind: 'gather', id: 'b11', item: 'pearl', x: 82.2, y: 48.4 },
      // 🪨 비밀 동굴 — 마을 오른쪽 위 숲. 밤 거리 앞길(10행)이 동쪽 끝(79열)에서 꺾여 올라가는 자리에
      // 여닫는 문 없는 바위 절벽과 어두운 아치형 입구(scene:'cave')가 뻥 뚫려 있습니다. 문은 남쪽 진입로를 향해요.
      // 2026-12-19 사용자 요청("비밀동굴 조금 더 모서리로") — 바위 절벽의 꼭대기가 마을 맨 윗줄(y=0)에,
      // 오른쪽 끝이 마을 오른쪽 경계(84열)에 딱 닿는 자리 (78.5, 7.38). 아치(±22px)는 77~80열이라 7~9행 오솔길과 곧게 이어집니다.
      { kind: 'cave', x: 78.5, y: 7.38, scene: 'cave', doorAt: { x: 78.5, y: 6.93 } },
      // 동쪽 집가·공원 나무들 (2026-12-19: 비밀 동굴 자리를 비켜 심은 나무들은 숲 가장자리·길가로 옮겼습니다)
      { kind: 'tree', x: 63, y: 4, size: 'big' },
      { kind: 'tree', x: 68.4, y: 3, size: 'small' },
      { kind: 'tree', x: 66.2, y: 13.6, size: 'big' },
      { kind: 'tree', x: 80.8, y: 10, size: 'small' },
      { kind: 'tree', x: 79.2, y: 22.6, size: 'small' },
      { kind: 'tree', x: 70.6, y: 9.9, size: 'small' },
      { kind: 'tree', x: 67.2, y: 7.8, size: 'small' },
      { kind: 'tree', x: 79.8, y: 13.8, size: 'small' },
      { kind: 'tree', x: 64.2, y: 9, size: 'small' },
      { kind: 'tree', x: 72.3, y: 12.6, size: 'small' },
      { kind: 'tree', x: 66.4, y: 22, size: 'big' },
      { kind: 'tree', x: 71.8, y: 24.6, size: 'small' },
      { kind: 'tree', x: 76.8, y: 25.8, size: 'big' },
      { kind: 'tree', x: 82, y: 24.2, size: 'big' },
      { kind: 'tree', x: 81.2, y: 30.6, size: 'small' },
      { kind: 'tree', x: 79.2, y: 33.8, size: 'small' },
      { kind: 'tree', x: 82, y: 39.4, size: 'big' },
      // 새 캠핑장 자리에 있던 작은 나무들은 경계·북쪽 공터·옛 캠핑장 풀밭으로 고르게 비켜 심었습니다 (2026-12-19)
      { kind: 'tree', x: 80.5, y: 43, size: 'small' },
      { kind: 'tree', x: 78.2, y: 12, size: 'small' },
      { kind: 'tree', x: 74.2, y: 11, size: 'small' },
      { kind: 'tree', x: 80.8, y: 20.2, size: 'small' },
      { kind: 'tree', x: 64.8, y: 36, size: 'small' },
      // 🍊 동쪽 곳곳에 흩어 심은 과일나무 5그루 (2026-12-19 재배치) — 위(북쪽 공터)·8·9번 집 아래·중부·남동 공원
      { kind: 'tree', id: 'ft7', x: 71.8, y: 4.6, size: 'big', fruit: 'apple' },      // 북쪽 숲(비밀 동굴 왼쪽)
      { kind: 'tree', id: 'ft8', x: 80.2, y: 28.2, size: 'big', fruit: 'peach' },      // 동쪽 중부 공원
      { kind: 'tree', id: 'ft9', x: 72.2, y: 32.6, size: 'big', fruit: 'cherry' },     // 중부 공원 한가운데
      { kind: 'tree', id: 'ft10', x: 77.2, y: 17.8, size: 'big', fruit: 'tangerine' }, // 옛 9번 집 터(비밀 동굴 남쪽 숲) — 2026-12-19 이동
      { kind: 'tree', id: 'ft11', x: 77.4, y: 36.6, size: 'big', fruit: 'pear' },      // 남동쪽 공원(캠핑장 위)
      // 🌿 동쪽 곳곳에 흩어 둔 채집 식물 (허브·버섯) — 8·9번 집 옆·집 아래·중부·남동 공원
      { kind: 'gather', id: 'g7', item: 'herb', x: 74.5, y: 16.4 },
      { kind: 'gather', id: 'g8', item: 'mushroom', x: 70.8, y: 21.0 },
      { kind: 'gather', id: 'g9', item: 'herb', x: 78.8, y: 29.6 },
      { kind: 'gather', id: 'g10', item: 'mushroom', x: 68.0, y: 32.4 },
      { kind: 'gather', id: 'g11', item: 'herb', x: 72.8, y: 33.8 },
      // 🥕🥬🍄 마을 서쪽·북쪽·중앙·동쪽 풀밭에 고루 흩어 심은 당근·양배추·야생 버섯 (2026-12-19)
      { kind: 'gather', id: 'g12', item: 'carrot', x: 17.2, y: 25.6 },
      { kind: 'gather', id: 'g13', item: 'carrot', x: 37.2, y: 3.4 },
      { kind: 'gather', id: 'g14', item: 'carrot', x: 75.4, y: 32.0 },
      { kind: 'gather', id: 'g15', item: 'cabbage', x: 5.6, y: 28.8 },
      { kind: 'gather', id: 'g16', item: 'cabbage', x: 21.8, y: 3.2 },
      { kind: 'gather', id: 'g17', item: 'cabbage', x: 78.8, y: 36.4 },
      { kind: 'gather', id: 'g18', item: 'mushroom', x: 42.7, y: 21.7 },
      // 공원 꽃밭
      { kind: 'flower', x: 72.0, y: 27.4, tint: 'pink' },
      { kind: 'flower', x: 76.4, y: 28.6, tint: 'white' },
      { kind: 'flower', x: 75.6, y: 36.4, tint: 'yellow' },
      { kind: 'flower', x: 67.0, y: 34.8, tint: 'red' },
      { kind: 'flower', x: 81.2, y: 33.8, tint: 'yellow' },
      { kind: 'bush', x: 68.8, y: 24.6 },
      { kind: 'bush', x: 74.0, y: 24.8 },
      { kind: 'bush', x: 79.8, y: 24.6 },
      { kind: 'bush', x: 66.0, y: 32.6 },
      { kind: 'bush', x: 52.2, y: 42.8 },
      { kind: 'bush', x: 79.4, y: 40.4 },
      { kind: 'bush', x: 82.2, y: 36.0 },
      { kind: 'rock', x: 76.3, y: 33.6 },
      { kind: 'rock', x: 81.0, y: 34.6 },
      { kind: 'rock', x: 77.4, y: 13.2 },
      { kind: 'flower', x: 70.2, y: 27.8, tint: 'pink' },
      { kind: 'flower', x: 71.0, y: 28.4, tint: 'yellow' },
      { kind: 'flower', x: 78.2, y: 27.0, tint: 'white' },
      { kind: 'flower', x: 68.0, y: 33.6, tint: 'pink' },
      { kind: 'flower', x: 77.8, y: 31.6, tint: 'yellow' },
      { kind: 'flower', x: 75.2, y: 38.6, tint: 'pink' },
      { kind: 'flower', x: 80.6, y: 39.2, tint: 'white' },
      { kind: 'flower', x: 67.6, y: 38.4, tint: 'yellow' },
      { kind: 'flower', x: 74.2, y: 29.8, tint: 'red' },
      { kind: 'flower', x: 81.4, y: 31.8, tint: 'pink' },

      // 잡화점 문 앞 진열 — 길을 막지 않도록 가게 벽 쪽에 바짝 붙여 둡니다
      { kind: 'crate', x: 43.6, y: 30.0 },
      { kind: 'pot', x: 48.4, y: 30.0 },

      // 우물가 고양이 — 우물 바로 옆, 걷는 길을 막지 않는 자리
      { kind: 'cat', id: 'cat-1', x: 33.9, y: 21.4 },

      // 📋 우물 옆 일일 의뢰 NPC(마을 안내원) — 우물가 고양이 반대쪽, 우물과는 한 칸 넘게 띄워 길을 비켜섭니다
      { kind: 'quest_npc', x: 29.6, y: 21.2 },

      // 텃밭 농사 — 호미로 갈아 작물을 심는 밭칸
      // 오른쪽 텃밭은 가로 4 × 세로 3 = 열두 칸(plot-1~plot-12)
      // 서쪽 텃밭(집2 동쪽 · 광장서쪽 잔디)은 오른쪽 텃밭과 같은 간격으로 가로 4 × 세로 2 = 여덟 칸(fplot-1~fplot-8)
      { kind: 'plot', id: 'plot-1', x: 47.0, y: 17.2 },
      { kind: 'plot', id: 'plot-2', x: 49.2, y: 17.2 },
      { kind: 'plot', id: 'plot-3', x: 51.4, y: 17.2 },
      { kind: 'plot', id: 'plot-4', x: 47.0, y: 19.2 },
      { kind: 'plot', id: 'plot-5', x: 49.2, y: 19.2 },
      { kind: 'plot', id: 'plot-6', x: 51.4, y: 19.2 },
      { kind: 'plot', id: 'plot-7', x: 53.2, y: 17.2 },
      { kind: 'plot', id: 'plot-8', x: 53.2, y: 19.2 },
      { kind: 'plot', id: 'plot-9', x: 47.0, y: 21.2 },
      { kind: 'plot', id: 'plot-10', x: 49.2, y: 21.2 },
      { kind: 'plot', id: 'plot-11', x: 51.4, y: 21.2 },
      { kind: 'plot', id: 'plot-12', x: 53.2, y: 21.2 },
      // 서쪽 텃밭 — 흙(v)은 x13~20 · y21~24. 오른쪽 텃밭과 같은 칸 간격(가로 2.2 · 세로 2.0)
      { kind: 'plot', id: 'fplot-1', x: 14.0, y: 22.2 },
      { kind: 'plot', id: 'fplot-2', x: 16.2, y: 22.2 },
      { kind: 'plot', id: 'fplot-3', x: 18.4, y: 22.2 },
      { kind: 'plot', id: 'fplot-4', x: 20.2, y: 22.2 },
      { kind: 'plot', id: 'fplot-5', x: 14.0, y: 24.2 },
      { kind: 'plot', id: 'fplot-6', x: 16.2, y: 24.2 },
      { kind: 'plot', id: 'fplot-7', x: 18.4, y: 24.2 },
      { kind: 'plot', id: 'fplot-8', x: 20.2, y: 24.2 },
      // 서쪽 텃밭 울타리 — 오른쪽 텃밭과 같은 모양, 북쪽(마을 길 쪽) 가운데 두 칸은 출입구
      { kind: 'fence_h', x: 12.5, y: 20.95 },
      { kind: 'fence_h', x: 13.5, y: 20.95 },
      { kind: 'fence_h', x: 14.5, y: 20.95 },
      { kind: 'fence_h', x: 15.5, y: 20.95 },
      { kind: 'fence_h', x: 18.5, y: 20.95 },
      { kind: 'fence_h', x: 19.5, y: 20.95 },
      { kind: 'fence_h', x: 20.5, y: 20.95 },
      { kind: 'fence_h', x: 21.5, y: 20.95 },
      { kind: 'fence_h', x: 12.5, y: 25.9 },
      { kind: 'fence_h', x: 12.5, y: 25.9 },
      { kind: 'fence_h', x: 13.5, y: 25.9 },
      { kind: 'fence_h', x: 14.5, y: 25.9 },
      { kind: 'fence_h', x: 15.5, y: 25.9 },
      { kind: 'fence_h', x: 18.5, y: 25.9 },
      { kind: 'fence_h', x: 19.5, y: 25.9 },
      { kind: 'fence_h', x: 20.5, y: 25.9 },
      { kind: 'fence_h', x: 21.5, y: 25.9 },
      { kind: 'fence_v', x: 12.5, y: 21 },
      { kind: 'fence_v', x: 12.5, y: 22 },
      { kind: 'fence_v', x: 12.5, y: 23 },
      { kind: 'fence_v', x: 12.5, y: 24 },
      { kind: 'fence_v', x: 12.5, y: 25 },
      { kind: 'fence_v', x: 21.5, y: 21 },
      { kind: 'fence_v', x: 21.5, y: 22 },
      { kind: 'fence_v', x: 21.5, y: 23 },
      { kind: 'fence_v', x: 21.5, y: 24 },
      { kind: 'fence_v', x: 21.5, y: 25 },

      { kind: 'well', x: 32.0, y: 20.6 },

      // 🎄 12월 크리스마스 광장 — 광장 북서쪽 큰 트리(가로 3 × 세로 3칸, 우물·동선을 비켜서)
      // 트리·눈사람은 지나가는 길을 막지 않는 자리에 두고, 선물·포인세티아는 발밑에 까는 장식입니다.
      { kind: 'xmas_tree', x: 27.5, y: 18.0, season: 'xmas' },
      { kind: 'snowman', tint: 'red', x: 30.3, y: 17.5, season: 'xmas' },
      { kind: 'snowman', tint: 'blue', x: 24.5, y: 21.9, season: 'xmas' },
      { kind: 'snowman', tint: 'mint', x: 35.2, y: 23.7, season: 'xmas' },
      { kind: 'gift', tint: 'red', x: 25.2, y: 18.7, season: 'xmas' },
      { kind: 'gift', tint: 'gold', x: 29.9, y: 18.8, season: 'xmas' },
      { kind: 'gift', tint: 'green', x: 24.7, y: 17.5, season: 'xmas' },
      { kind: 'gift', tint: 'red', x: 30.9, y: 19.0, season: 'xmas' },
      { kind: 'poinsettia', x: 23.7, y: 16.9, season: 'xmas' },
      { kind: 'poinsettia', x: 31.6, y: 16.3, season: 'xmas' },
      { kind: 'poinsettia', x: 36.1, y: 19.9, season: 'xmas' },
      { kind: 'poinsettia', x: 38.5, y: 22.5, season: 'xmas' },
      { kind: 'poinsettia', x: 22.6, y: 21.2, season: 'xmas' },
      { kind: 'postbox', x: 30.0, y: 14.0 },
      { kind: 'bench', x: 14.0, y: 29.4, facing: 'down' },
      { kind: 'bench', x: 34.6, y: 26.2, facing: 'up' },
      { kind: 'bench', x: 22.0, y: 16.2, facing: 'down' },
      { kind: 'lamp', x: 21, y: 18 },
      { kind: 'lamp', x: 44, y: 21.2 },
      { kind: 'lamp', x: 25, y: 26 },
      { kind: 'lamp', x: 40, y: 26 },
      { kind: 'lamp', x: 31, y: 12 },
      { kind: 'lamp', x: 32.8, y: 33 },
      // 🏘️ 서쪽 집가(6·1·2번 집)와 서쪽 길·재즈바·4번 집·미용실 앞 가로등 — 2026-12-18
      // 모두 길 가장자리·잔디 경계에 두어 통행을 막지 않고, 길을 따라 5~6타일 간격으로 고르게 세웠습니다.
      { kind: 'lamp', x: 6.85, y: 8.8 },     // 6번 집 문 앞 · 위쪽 길(9행) 왼쪽 잔디 경계
      { kind: 'lamp', x: 11.8, y: 12.2 },    // 빵집 옆 서쪽 길 굽이 · 12행 길 왼쪽 잔디 경계
      { kind: 'lamp', x: 4.5, y: 18.8 },     // 19행 서쪽 길 왼끝 · 북쪽 잔디 경계
      { kind: 'lamp', x: 10.5, y: 18.8 },    // 1번 집 문 앞 · 19행 길 북쪽 잔디 경계
      { kind: 'lamp', x: 16.4, y: 18.8 },    // 19행 길 동쪽(서쪽 텃밭 입구 옆) · 북쪽 잔디 경계
      { kind: 'lamp', x: 22.55, y: 25.8 },   // 26행 길 북쪽 · 서쪽 밭 모퉁이 (2번 집 푯말 자리를 비켜 동쪽으로)
      { kind: 'lamp', x: 15.4, y: 27.2 },    // 26행 길 남쪽 잔디 경계
      { kind: 'lamp', x: 20.3, y: 27.2 },    // 26행 길 남쪽 잔디 경계
      { kind: 'lamp', x: 3.5, y: 47.35 },    // 재즈바 문 앞 왼쪽 잔디
      { kind: 'lamp', x: 42.2, y: 38.2 },    // 4번 집 문 앞 · 37행 길 남쪽 잔디 경계 (푯말 왼쪽으로 비킴)
      { kind: 'lamp', x: 36.4, y: 45.25 },   // 미용실 앞 · 44행 길 남쪽 모래밭 가장자리
      // 🌙 오른쪽 맨 위 구석 ‘밤 거리’ 앞길(10행) — 45~62열을 6타일 안팎 간격으로 고르게 (2026-12-18)
      { kind: 'lamp', x: 45.3, y: 11.35 },
      { kind: 'lamp', x: 51.0, y: 11.35 },
      { kind: 'lamp', x: 56.6, y: 11.4 },
      { kind: 'lamp', x: 62.4, y: 11.35 },
      // 🛤️ 오솔길 가로등 — 모두 길 가장자리·잔디 경계에 두어 통행을 막지 않습니다 (2026-12-18)
      // 한 곳에 몰리지 않도록 길을 따라 4~6타일 간격으로 고르게 분산했습니다.
      // 55열 오솔길 중간 오른쪽 경계 (입구 갈림길 등과 4.7타일, 19행 길 등과 4.2타일 간격)
      { kind: 'lamp', x: 56.65, y: 16.1 },
      // 19행 오솔길(등성이 길) 아래 잔디 경계 — 왼쪽 중간과 동쪽 끝
      { kind: 'lamp', x: 57.9, y: 20.3 },
      { kind: 'lamp', x: 63.2, y: 20.3 },
      // 남쪽 해변 길에서 올라오는 52열 오솔길 왼쪽 경계 · 37행 길 동쪽 끝
      { kind: 'lamp', x: 51.35, y: 33.3 },
      { kind: 'lamp', x: 61.2, y: 40.8 },    // 5번 집 아래·캠핑장 서쪽 풀밭
      // 앞길을 따라 늘어놓은 작은 소품 — 벤치·나무 상자·길가 꽃·돌
      { kind: 'bench', x: 46.8, y: 12.0, facing: 'up' },
      { kind: 'crate', x: 53.5, y: 9.9 },
      { kind: 'flower', x: 54.5, y: 12.6, tint: 'pink' },
      { kind: 'flower', x: 54.5, y: 15.6, tint: 'yellow' },
      { kind: 'flower', x: 54.5, y: 18.4, tint: 'white' },
      { kind: 'rock', x: 44.4, y: 13.6 },
      { kind: 'fence_h', x: 45, y: 15.4 },
      { kind: 'fence_h', x: 45, y: 22.2 },
      { kind: 'fence_h', x: 46, y: 15.4 },
      { kind: 'fence_h', x: 46, y: 22.2 },
      { kind: 'fence_h', x: 47, y: 15.4 },
      { kind: 'fence_h', x: 47, y: 22.2 },
      { kind: 'fence_h', x: 48, y: 15.4 },
      { kind: 'fence_h', x: 48, y: 22.2 },
      { kind: 'fence_h', x: 49, y: 15.4 },
      { kind: 'fence_h', x: 49, y: 22.2 },
      { kind: 'fence_h', x: 50, y: 15.4 },
      { kind: 'fence_h', x: 50, y: 22.2 },
      { kind: 'fence_h', x: 51, y: 15.4 },
      { kind: 'fence_h', x: 51, y: 22.2 },
      { kind: 'fence_h', x: 52, y: 15.4 },
      { kind: 'fence_h', x: 52, y: 22.2 },
      { kind: 'fence_h', x: 53, y: 15.4 },
      { kind: 'fence_h', x: 53, y: 22.2 },
      { kind: 'fence_h', x: 54, y: 15.4 },
      { kind: 'fence_h', x: 54, y: 22.2 },
      { kind: 'fence_v', x: 45.0, y: 16 },
      { kind: 'fence_v', x: 54.4, y: 16 },
      { kind: 'fence_v', x: 45.0, y: 17 },
      { kind: 'fence_v', x: 54.4, y: 17 },
      { kind: 'fence_v', x: 45.0, y: 19 },
      { kind: 'fence_v', x: 54.4, y: 19 },
      { kind: 'fence_v', x: 45.0, y: 20 },
      { kind: 'fence_v', x: 54.4, y: 20 },
      { kind: 'fence_v', x: 45.0, y: 21 },
      { kind: 'fence_v', x: 54.4, y: 21 },
      { kind: 'flower', x: 22.35, y: 27.6, tint: 'pink' },
      { kind: 'flower', x: 22.35, y: 29.0, tint: 'yellow' },
      { kind: 'flower', x: 22.35, y: 30.4, tint: 'white' },
      { kind: 'flower', x: 31.35, y: 27.6, tint: 'red' },
      { kind: 'flower', x: 31.35, y: 29.0, tint: 'pink' },
      { kind: 'flower', x: 31.35, y: 30.4, tint: 'yellow' },
      // 살구색 집 서쪽 길목을 막던 벚나무와 나무들을 남쪽·동쪽 빈 잔디로 띄웠습니다 (2026-12-14)
      // 🎀 벚나무 — 미용실이 들어온 자리라 옛 미용실 자리 잔디로 옮겼습니다 (2026-12-16)
      // 캠핑장이 4·5번 집 사이로 들어와 해변 쪽 벚나무는 5번 집 오른쪽 잔디로 비켰습니다 (2026-12-18)
      { kind: 'cherry', x: 49.4, y: 46.6 },
      { kind: 'cherry', x: 48, y: 33.6 },
      { kind: 'tree', x: 3.55, y: 3.4, size: 'big' },
      { kind: 'tree', x: 2.4, y: 9.6, size: 'small' },
      { kind: 'tree', x: 3.5, y: 13.2, size: 'small' },
      { kind: 'tree', x: 4.8, y: 11, size: 'small' },
      { kind: 'tree', id: 'ft1', x: 12.2, y: 6, size: 'big', fruit: 'tangerine' },
      { kind: 'tree', x: 14.6, y: 3, size: 'small' },
      { kind: 'tree', x: 13.4, y: 8.4, size: 'small' },
      { kind: 'tree', x: 23.9, y: 3.2, size: 'small' },
      { kind: 'tree', id: 'ft2', x: 18.4, y: 4.2, size: 'big', fruit: 'apple' },
      { kind: 'tree', x: 35.9, y: 5.2, size: 'small' },
      { kind: 'tree', x: 37, y: 2.7, size: 'small' },
      { kind: 'tree', x: 41.2, y: 3.9, size: 'small' },
      { kind: 'tree', id: 'ft3', x: 47.5, y: 2.8, size: 'big', fruit: 'pear' },
      { kind: 'tree', x: 52.5, y: 4, size: 'small' },
      { kind: 'tree', x: 65.4, y: 5.6, size: 'small' },
      { kind: 'tree', x: 69.5, y: 6.7, size: 'big' },
      { kind: 'tree', x: 52.2, y: 28.2, size: 'small' },
      { kind: 'tree', x: 63.4, y: 23.2, size: 'small' },
      { kind: 'tree', x: 62.3, y: 45.2, size: 'big' },
      { kind: 'tree', x: 60.2, y: 46.6, size: 'small' },
      // 미용실 자리에 있던 나무 2그루는 동쪽 빈 잔디로 비켜 두었습니다 (2026-12-16)
      { kind: 'tree', x: 47.2, y: 45.4, size: 'small' },
      { kind: 'tree', x: 42.8, y: 43.8, size: 'small' },
      // 옛 캠핑장 자리(루미·피루기 집 사이 풀밭) — 새 캠핑장 자리에서 비켜 온 작은 나무 두 그루 (2026-12-19)
      { kind: 'tree', x: 53.6, y: 40.8, size: 'small' },
      { kind: 'tree', x: 54.8, y: 43.6, size: 'small' },
      { kind: 'tree', x: 22, y: 43.7, size: 'small' },
      { kind: 'tree', id: 'ft6', x: 43.9, y: 40.8, size: 'big', fruit: 'pear' },
      // 미용실 새 자리에 있던 나무들은 옛 미용실 자리(48~54열 잔디)로 옮겨 심었습니다 (2026-12-16)
      { kind: 'tree', x: 30.4, y: 41.8, size: 'small' },
      { kind: 'tree', x: 35.2, y: 38.6, size: 'small' },
      { kind: 'tree', x: 27, y: 42.9, size: 'small' },
      { kind: 'tree', id: 'ft5', x: 12.6, y: 42.8, size: 'big', fruit: 'tangerine' },
      { kind: 'tree', x: 14.9, y: 44.8, size: 'small' },
      // 🥃 재즈바가 들어오면서 왼쪽 끝 나무를 조금 서쪽으로 비켜 세웠습니다 (2026-12-17) —
      // 건물 지붕 왼쪽 끝이 이 나무에 닿되, 나무가 간판 뒤로 숨지 않게.
      { kind: 'tree', x: 2.1, y: 41, size: 'small' },
      { kind: 'tree', x: 4.5, y: 31.4, size: 'small' },
      { kind: 'tree', x: 3.3, y: 25.8, size: 'big' },
      { kind: 'tree', x: 4.5, y: 21.3, size: 'small' },
      { kind: 'tree', x: 22.2, y: 7, size: 'small' },
      { kind: 'tree', x: 31.1, y: 4, size: 'small' },
      // 홀덤펍 자리에 있던 큰 나무는 펍 서쪽 잔디로 비켜 두었습니다 (2026-12-15)
      { kind: 'tree', x: 25.8, y: 5.2, size: 'big' },
      { kind: 'tree', x: 43.5, y: 12.8, size: 'small' },
      // 🌙 오른쪽 맨 위 구석 밤 거리 — 홀덤펍·마피아 회관이 올라오면서 비켜 심은 나무들 (2026-12-18)
      // 펍 뒤편 큰 나무와 오솔길 동쪽 나무, 앞길 양 끝을 감싸는 작은 나무
      { kind: 'tree', x: 38.2, y: 6.2, size: 'big' },
      { kind: 'tree', x: 44.4, y: 4.9, size: 'small' },
      { kind: 'tree', x: 64.8, y: 15.8, size: 'small' },
      { kind: 'tree', x: 42.4, y: 8, size: 'small' },
      { kind: 'tree', x: 57.5, y: 2.7, size: 'small' },
      { kind: 'tree', x: 61.8, y: 32, size: 'small' },
      { kind: 'tree', x: 75.4, y: 15, size: 'big' },
      { kind: 'tree', x: 82, y: 16.2, size: 'small' },
      // 살구색 집 서쪽 길목을 막던 나무 — 길을 비켜 북쪽 잔디와 길 건너 잔디로 옮겼습니다 (2026-12-14)
      { kind: 'tree', x: 37.4, y: 30.4, size: 'small' },
      // 미용실이 들어온 자리라 옮겨 심었던 나무 — 캠핑장 자리를 비켜 동쪽 공원으로 갔습니다 (2026-12-18)
      { kind: 'tree', id: 'ft4', x: 21, y: 34.2, size: 'big', fruit: 'cherry' },
      // 집(크림색)·빵집 사이 골목을 막고 있던 나무 — 9번 집 새 자리를 비켜 동쪽으로 (2026-12-19)
      { kind: 'tree', x: 70.6, y: 26.8, size: 'small' },
      { kind: 'tree', x: 16.6, y: 29.4, size: 'small' },
      // 목장 동쪽 길가·살구색 집 사이 통로를 막던 나무를 남쪽 빈 들판으로 옮겼습니다 (2026-12-14)
      { kind: 'tree', x: 19, y: 41.6, size: 'small' },
      { kind: 'tree', x: 58.8, y: 12.2, size: 'big' },
      { kind: 'tree', x: 25.2, y: 44.8, size: 'small' },
      { kind: 'tree', x: 46, y: 42, size: 'small' },
      { kind: 'bush', x: 22.5, y: 30.9 },
      // 연못 동쪽 모래톱으로 걸어 들어갈 수 있게 덤불을 연못 북쪽 잔디로 비켜 두었습니다 (2026-12-17)
      { kind: 'bush', x: 18.6, y: 30.4 },
      { kind: 'bush', x: 35.4, y: 28.6 },
      { kind: 'bush', x: 44.4, y: 23.6 },
      { kind: 'bush', x: 50.5, y: 33.4 },
      { kind: 'bush', x: 12.5, y: 27.9 },
      { kind: 'bush', x: 53.2, y: 13.4 },
      { kind: 'bush', x: 46.5, y: 22.9 },
      { kind: 'bush', x: 30.6, y: 35.2 },
      { kind: 'reed', x: 4.5, y: 33.9 },
      { kind: 'reed', x: 5.5, y: 37.9 },
      { kind: 'reed', x: 18.0, y: 39.4 },
      { kind: 'reed', x: 19.0, y: 33.4 },
      { kind: 'reed', x: 7.5, y: 41.9 },
      { kind: 'reed', x: 14.5, y: 42.4 },
      { kind: 'rock', x: 20.5, y: 35 },
      { kind: 'rock', x: 6.5, y: 34.5 },
      { kind: 'rock', x: 36, y: 22 },
      { kind: 'rock', x: 74.6, y: 17.6 },
      { kind: 'rock', x: 46, y: 35.5 },
      { kind: 'pot', x: 25.0, y: 15.7 },
      { kind: 'pot', x: 39.9, y: 15.7 },
      { kind: 'pot', x: 25.0, y: 24.3 },
      { kind: 'pot', x: 39.9, y: 24.3 },

      // 🌷 길가 꽃상자 — 길 옆 빈 잔디에만, 충돌 없이(발밑 판정 없음)
      { kind: 'flowerbox', x: 36.5, y: 13.6 },
      { kind: 'flowerbox', x: 14.5, y: 18.6 },
      { kind: 'flowerbox', x: 42.5, y: 16.6 },
      { kind: 'flowerbox', x: 43.2, y: 14.6 },
      { kind: 'flowerbox', x: 52.5, y: 25.6 },
      { kind: 'flowerbox', x: 6.5, y: 20.6 },
      { kind: 'flowerbox', x: 61.4, y: 21.0 }
    ]
  };

  /* ------------------------------------------------------------------ 집 실내 5채 */
  const HOUSE_ROOMS = {
    'house-1': {
      name: '크림색 집',
      theme: { wall: '#f2e1c6', wall2: '#e8d5b6', trim: '#a0784f', floor: 'wood', floorBase: '#c99b6c', wallStyle: 'stripe', floorStyle: 'plank' },
      objects: [
        { kind: 'window', x: 4.0, y: 2.0 }, { kind: 'window', x: 9.4, y: 2.0 },
        { kind: 'wall_shelf', x: 2.0, y: 1.55 }, { kind: 'wall_clock', x: 6.7, y: 2.05 },
        { kind: 'wall_frame', x: 11.9, y: 2.0 },
        { kind: 'lamp_floor', x: 12.2, y: 7.6 },
        { kind: 'exitmat', flat: true, x: 7.0, y: 9.5 }
      ]
    },
    'house-2': {
      name: '버터색 집',
      theme: { wall: '#efe4c8', wall2: '#e4d6b4', trim: '#9d7a55', floor: 'wood', floorBase: '#d0a878', wallStyle: 'stripe', floorStyle: 'plank' },
      objects: [
        { kind: 'window', x: 3.4, y: 2.0 }, { kind: 'window', x: 10.4, y: 2.0 },
        { kind: 'wall_clock', x: 6.9, y: 2.05 }, { kind: 'wall_frame', x: 8.5, y: 2.0 },
        { kind: 'wall_shelf', x: 12.8, y: 2.0 },
        { kind: 'lamp_floor', x: 3.0, y: 7.8 },
        { kind: 'exitmat', flat: true, x: 7.0, y: 9.5 }
      ]
    },
    'house-3': {
      name: '민트색 집',
      theme: { wall: '#dde8d7', wall2: '#cfdcc8', trim: '#8f7a5c', floor: 'wood', floorBase: '#c89a6b', wallStyle: 'stripe', floorStyle: 'plank' },
      objects: [
        { kind: 'window', x: 4.4, y: 2.0 }, { kind: 'window', x: 9.8, y: 2.0 },
        { kind: 'wall_frame', x: 2.2, y: 1.55 }, { kind: 'wall_clock', x: 7.1, y: 2.05 },
        { kind: 'wall_shelf', x: 12.4, y: 2.0 },
        { kind: 'exitmat', flat: true, x: 7.0, y: 9.5 }
      ]
    },
    'house-4': {
      name: '살구색 집',
      theme: { wall: '#f2dbd4', wall2: '#e7c9c1', trim: '#9c6f5a', floor: 'wood', floorBase: '#cfa071', wallStyle: 'stripe', floorStyle: 'plank' },
      objects: [
        { kind: 'window', x: 3.2, y: 2.0 }, { kind: 'window', x: 10.6, y: 2.0 },
        { kind: 'wall_clock', x: 6.9, y: 2.05 }, { kind: 'wall_frame', x: 8.8, y: 2.0 },
        { kind: 'wall_shelf', x: 12.8, y: 2.0 },
        { kind: 'exitmat', flat: true, x: 7.0, y: 9.5 }
      ]
    },
    'house-5': {
      name: '라일락색 집',
      theme: { wall: '#e8dcee', wall2: '#dccce4', trim: '#8b7395', floor: 'wood', floorBase: '#c4976e', wallStyle: 'stripe', floorStyle: 'plank' },
      objects: [
        { kind: 'window', x: 4.6, y: 2.0 }, { kind: 'window', x: 10.2, y: 2.0 },
        { kind: 'wall_frame', x: 2.4, y: 1.55 }, { kind: 'wall_clock', x: 7.4, y: 2.05 },
        { kind: 'wall_shelf', x: 12.4, y: 2.0 },
        { kind: 'exitmat', flat: true, x: 7.0, y: 9.5 }
      ]
    },
    // 🏡 6번 집 — 하늘빛 벽에 회색 지붕(1번 집 위 언덕)
    'house-6': {
      name: '하늘색 집',
      theme: { wall: '#dbe7f2', wall2: '#c8d9ea', trim: '#87939f', floor: 'wood', floorBase: '#cb9e6f', wallStyle: 'stripe', floorStyle: 'plank' },
      objects: [
        { kind: 'window', x: 3.8, y: 2.0 }, { kind: 'window', x: 10.0, y: 2.0 },
        { kind: 'wall_shelf', x: 2.0, y: 1.55 }, { kind: 'wall_clock', x: 6.8, y: 2.05 },
        { kind: 'wall_frame', x: 11.9, y: 2.0 },
        { kind: 'lamp_floor', x: 12.2, y: 7.6 },
        { kind: 'exitmat', flat: true, x: 7.0, y: 9.5 }
      ]
    },
    // 🏡 7번 집 — 보랏빛 벽에 자두색 지붕(마피아 회관 동쪽 아래)
    'house-7': {
      name: '보랏빛 집',
      theme: { wall: '#e6dcef', wall2: '#d6c8e3', trim: '#89719b', floor: 'wood', floorBase: '#c6976c', wallStyle: 'stripe', floorStyle: 'plank' },
      objects: [
        { kind: 'window', x: 4.2, y: 2.0 }, { kind: 'window', x: 10.4, y: 2.0 },
        { kind: 'wall_clock', x: 6.6, y: 2.05 }, { kind: 'wall_frame', x: 8.6, y: 2.0 },
        { kind: 'wall_shelf', x: 12.6, y: 2.0 },
        { kind: 'lamp_floor', x: 3.0, y: 7.8 },
        { kind: 'exitmat', flat: true, x: 7.0, y: 9.5 }
      ]
    },
    // 🏡 8번 집(복숭아색 집) · 9번 집(세이지색 집) — 2026-12-18 동쪽 확장 주거 구역
    'house-8': {
      name: '복숭아색 집',
      theme: { wall: '#f6e0d0', wall2: '#eccdb9', trim: '#9c7161', floor: 'wood', floorBase: '#cd9f70', wallStyle: 'stripe', floorStyle: 'plank' },
      objects: [
        { kind: 'window', x: 4.0, y: 2.0 }, { kind: 'window', x: 9.4, y: 2.0 },
        { kind: 'wall_shelf', x: 2.0, y: 1.55 }, { kind: 'wall_clock', x: 6.7, y: 2.05 },
        { kind: 'wall_frame', x: 11.9, y: 2.0 },
        { kind: 'lamp_floor', x: 12.2, y: 7.6 },
        { kind: 'exitmat', flat: true, x: 7.0, y: 9.5 }
      ]
    },
    'house-9': {
      name: '세이지색 집',
      theme: { wall: '#e2e9d3', wall2: '#d1dcc0', trim: '#86845a', floor: 'wood', floorBase: '#c79a6d', wallStyle: 'stripe', floorStyle: 'plank' },
      objects: [
        { kind: 'window', x: 3.6, y: 2.0 }, { kind: 'window', x: 10.2, y: 2.0 },
        { kind: 'wall_clock', x: 6.9, y: 2.05 }, { kind: 'wall_frame', x: 8.7, y: 2.0 },
        { kind: 'wall_shelf', x: 12.6, y: 2.0 },
        { kind: 'lamp_floor', x: 12.2, y: 7.6 },
        { kind: 'exitmat', flat: true, x: 7.0, y: 9.5 }
      ]
    }
  };

  const scenes = { outside: outside };

  Object.keys(HOUSE_ROOMS).forEach(function (id) {
    const def = HOUSE_ROOMS[id];
    const w = 14, h = 10;
    scenes[id] = {
      id: id,
      name: def.name,
      interior: true,
      theme: def.theme,
      width: w,
      height: h,
      wallRows: 3,
      spawn: { x: 7, y: 8.6 },
      walkableTiles: 'ws',
      solidTiles: '~W',
      map: room(w, h, 'w'),
      objects: def.objects,
      exit: { x: 7, y: 9.45, scene: 'outside' }
    };

    // 🏡 2층 · 3층 방 — 집을 업그레이드하면 1층 구석 계단으로 올라갑니다.
    // 각 층은 따로 꾸미고(가구·벽지·바닥재) 따로 저장합니다. 계단은 밟으면 바로 오르내립니다.
    // (층 장면 id는 'house-3-2'처럼 뒤에 층 수를 붙입니다 — 서버도 이 이름을 압니다)
    const upper = function (floor) {
      const attic = floor === 3;
      const theme = attic
        ? { wall: '#e6d3b6', wall2: '#d6bf9d', trim: '#8a6444',
            floor: 'wood', floorBase: '#b98f63', wallStyle: 'plankwall', floorStyle: 'plank' }
        : Object.assign({}, def.theme);
      const objects = attic
        ? [
            // 아늑한 다락방 — 낮은 창 하나와 들보, 책과 화분, 러그
            { kind: 'window', x: 7.0, y: 2.0 },
            { kind: 'wall_frame', x: 3.4, y: 1.6 }, { kind: 'wall_frame', x: 10.6, y: 1.6 },
            { kind: 'wall_clock', x: 5.2, y: 2.05 },
            { kind: 'shelf', x: 12.2, y: 3.9 },
            { kind: 'plant', x: 1.6, y: 3.8 },
            { kind: 'rug', flat: true, x: 7.0, y: 6.6 },
            { kind: 'chair', x: 9.8, y: 6.2 },
            { kind: 'pot', x: 12.8, y: 8.8 },
            { kind: 'lamp_floor', x: 2.0, y: 6.4 },
            { kind: 'stairs_down', x: 1.8, y: 8.8, to: id + '-2' }
          ]
        : [
            // 2층 — 창 두 개, 벽시계·액자·선반, 바닥 등·러그, 내려가는 계단(오른쪽 아래)과
            // 3층이면 올라가는 계단(왼쪽 아래)
            { kind: 'window', x: 4.2, y: 2.0 }, { kind: 'window', x: 9.8, y: 2.0 },
            { kind: 'wall_clock', x: 6.9, y: 2.05 },
            { kind: 'wall_frame', x: 8.6, y: 1.6 },
            { kind: 'wall_shelf', x: 12.4, y: 2.0 },
            { kind: 'lamp_floor', x: 3.0, y: 3.8 },
            { kind: 'rug', flat: true, x: 7.0, y: 6.4 },
            { kind: 'plant', x: 12.6, y: 3.9 },
            { kind: 'stairs_down', x: 12.2, y: 8.8, to: id },
            { kind: 'stairs_up', x: 1.8, y: 8.8, to: id + '-3' }
          ];
      scenes[id + '-' + floor] = {
        id: id + '-' + floor,
        name: def.name + ' ' + floor + '층',
        interior: true,
        theme: theme,
        width: w,
        height: h,
        wallRows: 3,
        spawn: { x: attic ? 3.8 : 9.8, y: 8.4 },
        walkableTiles: 'ws',
        solidTiles: '~W',
        map: room(w, h, 'w'),
        objects: objects
      };
    };
    upper(2);
    upper(3);
  });

  /* ------------------------------------------------------------------ 빵집 실내 */
  scenes.bakery = {
    id: 'bakery',
    name: '동네 빵집',
    interior: true,
    theme: { wall: '#f4e3c4', wall2: '#ebd6b0', trim: '#a07a4e', floor: 'tile', floorBase: '#e3c9a4', wallStyle: 'bakery', floorStyle: 'checker' },
    width: 16,
    height: 11,
    wallRows: 3,
    spawn: { x: 8, y: 9.4 },
    walkableTiles: 's',
    solidTiles: '~W',
    map: room(16, 11, 's'),
    objects: [
      { kind: 'window', x: 11.4, y: 2.0 },
      { kind: 'wall_clock', x: 7.35, y: 2.05 }, { kind: 'wall_menu', x: 9.2, y: 2.0 },
      { kind: 'counter', x: 4.2, y: 5.6 },
      { kind: 'oven', x: 13.4, y: 4.4 },
      // 🥖 벽을 따라 나란히 선 3단 빵 진열대 — 가지런한 빵집 선반 세 채(각기 다른 빵)
      { kind: 'bread_rack', v: 0, x: 1.4, y: 4.0 },
      { kind: 'bread_rack', v: 1, x: 3.55, y: 4.0 },
      { kind: 'bread_rack', v: 2, x: 5.7, y: 4.0 },
      // 오븐 옆 밀가루 자루 — 구운 빵을 식히는 자리
      { kind: 'flour_sack', x: 14.7, y: 6.5 },
      { kind: 'table', x: 11.0, y: 8.4 },
      { kind: 'chair', x: 9.6, y: 8.9 },
      { kind: 'chair', x: 12.4, y: 8.9 },
      { kind: 'plant', x: 14.8, y: 8.8 },
      { kind: 'baker', x: 7.6, y: 4.2 },
      { kind: 'exitmat', flat: true, x: 8, y: 10.4 }
    ],
    exit: { x: 8, y: 10.3, scene: 'outside' }
  };

  /* ------------------------------------------------------------------ 동네 잡화점 실내 */
  scenes.shop = {
    id: 'shop',
    name: '동네 잡화점',
    interior: true,
    theme: { wall: '#e9efe0', wall2: '#dbe5d1', trim: '#8a7a55', floor: 'tile', floorBase: '#e6d7b4', wallStyle: 'shop', floorStyle: 'shopTile' },
    width: 16,
    height: 11,
    wallRows: 3,
    spawn: { x: 8, y: 9.4 },
    walkableTiles: 's',
    solidTiles: '~W',
    map: room(16, 11, 's'),
    objects: [
      { kind: 'window', x: 4.6, y: 2.0 }, { kind: 'window', x: 11.2, y: 2.0 },
      { kind: 'wall_clock', x: 6.4, y: 2.05 }, { kind: 'wall_goods', x: 8.7, y: 2.0 },
      { kind: 'counter', shop: true, x: 8.0, y: 5.6 },
      { kind: 'merchant', x: 8.0, y: 4.2 },
      // 유리병 진열대·생활용품 걸이·과일 상자 — 책장 대신 잡화점답게
      { kind: 'jar_shelf', x: 2.4, y: 3.9 },
      { kind: 'goods_rack', x: 13.6, y: 3.9 },
      { kind: 'produce_bin', x: 3.0, y: 8.4 },
      { kind: 'produce_bin', x: 3.0, y: 7.2 },
      { kind: 'produce_bin', x: 13.2, y: 8.6 },
      { kind: 'pot', x: 14.6, y: 4.0 },
      { kind: 'exitmat', flat: true, x: 8, y: 10.4 }
    ],
    exit: { x: 8, y: 10.3, scene: 'outside' }
  };

  /* ------------------------------------------------------------------ 🪑 공방 가구점 실내 */
  // 따뜻한 원목 쇼룸 — 셰브론 마루에 우드 웨인스코팅 벽.
  // 왼쪽은 침대 쇼룸과 목공 작업대, 가운데는 상담 카운터, 오른쪽은 식탁 쇼룸과 벽지·바닥재 샘플대.
  // 주인은 수염 난 「공방 털보 아저씨」. 가구·벽지·바닥재를 팔고, 내 집 2층·3층 업그레이드도 여기서 맡습니다.
  scenes.workshop = {
    id: 'workshop',
    name: '공방 가구점',
    interior: true,
    theme: { wall: '#f8eedb', wall2: '#f1e2c9', trim: '#8a6444', floor: 'wood', floorBase: '#c99a6b', wallStyle: 'showroom', floorStyle: 'showroom' },
    width: 16,
    height: 11,
    wallRows: 3,
    spawn: { x: 8, y: 9.4 },
    walkableTiles: 's',
    solidTiles: '~W',
    map: room(16, 11, 's'),
    objects: [
      // 벽 — 창 두 개, 시계, 공구판, 따뜻한 벽 조명 두 개, 액자
      { kind: 'window', x: 2.3, y: 2.0 },
      { kind: 'wall_clock', x: 4.3, y: 2.05 },
      { kind: 'show_lamp', x: 5.6, y: 2.0 },
      { kind: 'wall_tools', x: 8.0, y: 2.0 },
      { kind: 'show_lamp', x: 10.4, y: 2.0 },
      { kind: 'wall_frame', x: 12.0, y: 2.0 },
      { kind: 'window', x: 13.8, y: 2.0 },
      // 가운데 — 상담 카운터와 그 뒤에 선 털보 아저씨
      { kind: 'workshop_counter', x: 8.0, y: 5.6 },
      { kind: 'craftsman', x: 8.0, y: 4.2 },
      // 왼쪽 위 구석 — 목공 작업대와 반듯하게 쌓은 나무 더미
      { kind: 'workbench', x: 1.9, y: 5.2 },
      { kind: 'wood_pile', x: 1.2, y: 6.3 },
      // 왼쪽 아래 — 침대 쇼룸: 러그 위에 침대·협탁·스탠드 램프·화분
      { kind: 'show_rug', flat: true, v: 0, x: 2.2, y: 10.0 },
      { kind: 'show_bed', x: 1.9, y: 9.2 },
      { kind: 'show_night', x: 4.4, y: 7.5 },
      { kind: 'lamp_floor', x: 3.55, y: 7.6 },
      { kind: 'pot', x: 0.9, y: 9.9 },
      // 오른쪽 위 — 벽지·바닥재 샘플대와 원목 책장
      { kind: 'sample_stand', x: 14.0, y: 4.6 },
      { kind: 'show_shelf', x: 14.7, y: 7.3 },
      // 오른쪽 아래 — 식탁 쇼룸: 러그 위에 원목 식탁과 의자 두 개
      { kind: 'show_rug', flat: true, v: 1, x: 12.5, y: 10.1 },
      { kind: 'show_table', x: 12.5, y: 9.0 },
      { kind: 'show_chair', x: 11.4, y: 10.02 },
      { kind: 'show_chair', x: 13.6, y: 10.02 },
      { kind: 'lamp_floor', x: 15.0, y: 7.9 },
      { kind: 'show_rug', flat: true, v: 2, x: 8, y: 8.9 },
      { kind: 'exitmat', flat: true, x: 8, y: 10.4 }
    ],
    exit: { x: 8, y: 10.3, scene: 'outside' }
  };

  /* ------------------------------------------------------------------ 🐾 유기동물 분양소 실내 */
  // 가운데 카운터(직원) · 양쪽에 동물 우리 네 개 · 먹이 자루 · 나가는 문
  scenes.shelter = {
    id: 'shelter',
    name: '유기동물 분양소',
    interior: true,
    theme: { wall: '#eef1df', wall2: '#e1e6cc', trim: '#8a7a55', floor: 'wood', floorBase: '#d2ac7c', wallStyle: 'shop', floorStyle: 'shopTile' },
    width: 16,
    height: 11,
    wallRows: 3,
    spawn: { x: 8, y: 9.4 },
    walkableTiles: 's',
    solidTiles: '~W',
    map: room(16, 11, 's'),
    objects: [
      { kind: 'window', x: 4.0, y: 2.0 }, { kind: 'window', x: 12.0, y: 2.0 },
      { kind: 'wall_paw', x: 8.0, y: 2.0 },
      { kind: 'wall_clock', x: 5.9, y: 2.05 },
      { kind: 'wall_photo', x: 10.2, y: 2.0 },
      { kind: 'shelter_counter', x: 8.0, y: 5.4 },
      { kind: 'shelter_staff', x: 8.0, y: 3.7 },
      // 동물 우리 — 왼쪽 고양이·강아지, 오른쪽 토끼·햄스터. 우리 앞에서도 분양 창이 열립니다.
      { kind: 'cage', x: 2.4, y: 5.0, sp: 'cat', c: 'cheese' },
      { kind: 'cage', x: 2.4, y: 7.6, sp: 'dog', c: 'hwanggu' },
      { kind: 'cage', x: 13.6, y: 5.0, sp: 'rabbit', c: 'white' },
      { kind: 'cage', x: 13.6, y: 7.6, sp: 'hamster', c: 'golden' },
      { kind: 'feed_sack', x: 5.2, y: 8.6 },
      { kind: 'feed_sack', x: 10.8, y: 8.6 },
      // 우리 사이 빈 바닥에 장난감·물그릇
      { kind: 'pet_toy', x: 5.4, y: 6.6 },
      { kind: 'water_bowl', x: 10.6, y: 6.6 },
      { kind: 'rug', flat: true, x: 8.0, y: 8.4 },
      { kind: 'pot', x: 5.2, y: 3.6 },
      { kind: 'exitmat', flat: true, x: 8, y: 10.4 }
    ],
    exit: { x: 8, y: 10.3, scene: 'outside' }
  };

  /* ------------------------------------------------------------------ 마피아 게임방(마을 회관) */
  scenes.mafia = {
    id: 'mafia',
    name: '마피아 게임방',
    interior: true,
    theme: { wall: '#3c2f2e', wall2: '#463735', trim: '#8a6a3c', floor: 'wood', floorBase: '#6d4b35', wallStyle: 'mafia', floorStyle: 'darkPlank' },
    width: 18,
    height: 12,
    wallRows: 3,
    spawn: { x: 9, y: 9.3 },
    walkableTiles: 'w',
    solidTiles: '~W',
    map: room(18, 12, 'w'),
    objects: [
      { kind: 'sconce', x: 2.4, y: 2.0 },
      { kind: 'sconce', x: 15.4, y: 2.0 },
      { kind: 'mafia_emblem', x: 9.0, y: 2.15 },
      { kind: 'wall_portrait', x: 4.8, y: 2.0 }, { kind: 'wall_portrait', x: 13.2, y: 2.0 },
      { kind: 'mafia_notice', x: 6.6, y: 2.0 },
      { kind: 'crate', x: 2.2, y: 4.4 },
      { kind: 'crate', x: 15.8, y: 4.6 },
      { kind: 'coat_rack', x: 1.4, y: 7.4 },
      { kind: 'mafia_sideboard', x: 16.2, y: 6.4 },
      { kind: 'mafia_rug', flat: true, x: 9.0, y: 7.6 },
      { kind: 'mafia_chair', x: 7.0, y: 5.9 },
      { kind: 'mafia_chair', x: 9.0, y: 5.5 },
      { kind: 'mafia_chair', x: 11.0, y: 5.9 },
      { kind: 'mafia_chair', x: 5.9, y: 7.3 },
      { kind: 'mafia_table', x: 9.0, y: 7.0 },
      { kind: 'mafia_chair', x: 12.1, y: 7.3 },
      { kind: 'mafia_chair', x: 7.3, y: 7.95 },
      { kind: 'mafia_chair', x: 10.7, y: 7.95 },
      { kind: 'candle', x: 7.5, y: 7.05 },
      { kind: 'candle', x: 10.5, y: 7.05 },
      { kind: 'pot', x: 16.6, y: 9.6 },
      { kind: 'pot', x: 1.6, y: 9.8 },
      { kind: 'exitmat', flat: true, x: 9, y: 11.4 }
    ],
    exit: { x: 9, y: 11.3, scene: 'outside' }
  };

  /* ------------------------------------------------------------------ ♠️ 홀덤펍 실내 */
  // 둥근 초록 펠트 테이블 · 바 카운터 · 은은한 펍 조명 · 나가는 문
  // (테이블을 가운데 두고 여섯 자리 스툴이 둘러싸도록 놓았습니다)
  scenes.holdem = {
    id: 'holdem',
    name: '홀덤펍',
    interior: true,
    theme: {
      wall: '#5a352c', wall2: '#4d2c24', trim: '#8a5a34',
      floor: 'wood', floorBase: '#7a5636', wallStyle: 'pub', floorStyle: 'darkPlank'
    },
    width: 18,
    height: 12,
    wallRows: 3,
    spawn: { x: 9, y: 10.2 },   // 문을 들어서면 스툴과 문 사이의 트인 바닥 — 어느 방향으로도 걸을 수 있는 자리
    walkableTiles: 'w',
    solidTiles: '~W',
    map: room(18, 12, 'w'),
    objects: [
      { kind: 'window', x: 2.6, y: 2.0 }, { kind: 'window', x: 14.6, y: 2.0 },
      // 벽에 거는 네온 표찰과 병 선반
      { kind: 'pub_wall_sign', x: 10.4, y: 2.05 },
      { kind: 'pub_shelf', x: 5.2, y: 2.15 },
      { kind: 'dartboard', x: 16.4, y: 2.0 },
      // 바 카운터 — 벽 쪽에 바짝 붙이고, 그 위에 펜던트 조명
      { kind: 'pub_bar', x: 5.2, y: 4.5 },
      // 바 뒤에 선 딜러 — AI 없이 짧은 고정 대사만 건넵니다 (카운터 위로 상반신이 보이게 벽 쪽으로)
      { kind: 'pub_dealer', x: 5.2, y: 2.15 },
      { kind: 'pub_lamp', x: 8.0, y: 3.15 },
      { kind: 'pub_lamp', x: 12.8, y: 3.15 },
      // 둥근 초록 펠트 홀덤 테이블 + 여섯 자리 스툴
      { kind: 'holdem_table', x: 10.4, y: 7.6 },
      { kind: 'holdem_stool', x: 8.4, y: 5.3 },
      { kind: 'holdem_stool', x: 12.2, y: 5.3 },
      { kind: 'holdem_stool', x: 6.9, y: 6.9 },
      { kind: 'holdem_stool', x: 13.9, y: 6.9 },
      { kind: 'holdem_stool', x: 8.4, y: 8.9 },
      { kind: 'holdem_stool', x: 12.2, y: 8.9 },
      // 구석 소품 — 술통·상자·화분
      { kind: 'pub_barrel', x: 16.5, y: 5.2 },
      { kind: 'pub_barrel', x: 1.9, y: 9.4 },
      { kind: 'crate', x: 16.4, y: 9.9 },
      { kind: 'pot', x: 2.1, y: 10.6 },
      { kind: 'pot', x: 15.4, y: 10.6 },
      { kind: 'exitmat', flat: true, x: 9, y: 11.4 }
    ],
    exit: { x: 9, y: 11.3, scene: 'outside' }
  };

  /* ------------------------------------------------------------------ 💇 동네 미용실 실내 */
  // 거울 두 대와 미용 의자, 샴푸대, 미용 제품 선반, 미용사 — 문 앞에는 나가는 매트
  scenes.salon = {
    id: 'salon',
    name: '동네 미용실',
    interior: true,
    theme: { wall: '#fbeade', wall2: '#f3ddcc', trim: '#a9794f',
      floor: 'tile', floorBase: '#f0ddc8', wallStyle: 'stripe', floorStyle: 'checker' },
    width: 16,
    height: 11,
    wallRows: 3,
    spawn: { x: 8, y: 9.4 },
    walkableTiles: 's',
    solidTiles: '~W',
    map: room(16, 11, 's'),
    objects: [
      { kind: 'window', x: 2.2, y: 2.0 }, { kind: 'window', x: 13.8, y: 2.0 },
      { kind: 'wall_clock', x: 8.0, y: 2.05 },
      { kind: 'hair_board', x: 11.4, y: 2.0 },
      // 벽에 기댄 전신 거울 두 대와 그 앞의 미용 의자
      { kind: 'salon_mirror', x: 4.2, y: 4.5 },
      { kind: 'salon_chair', x: 4.2, y: 6.1 },
      { kind: 'salon_mirror', x: 8.0, y: 4.5 },
      { kind: 'salon_chair', x: 8.0, y: 6.1 },
      // 샴푸대 — 오른쪽 벽, 살짝 비스듬한 자리
      { kind: 'salon_basin', x: 12.8, y: 5.6 },
      // 미용 제품 선반 — 왼쪽 벽과 오른쪽 구석
      { kind: 'salon_products', x: 1.6, y: 5.2 },
      { kind: 'magazine_rack', x: 1.8, y: 7.6 },
      { kind: 'salon_products', x: 14.4, y: 8.2 },
      // 미용사
      { kind: 'stylist', x: 10.4, y: 4.4 },
      // 러그·화분·나가는 매트
      { kind: 'rug', flat: true, x: 8.0, y: 8.0 },
      { kind: 'pot', x: 14.6, y: 3.7 },
      { kind: 'pot', x: 1.6, y: 8.9 },
      { kind: 'exitmat', flat: true, x: 8, y: 10.4 }
    ],
    exit: { x: 8, y: 10.3, scene: 'outside' }
  };

  /* ------------------------------------------------------------------ 🥃 바닷가 재즈바 「로우 타이드」 실내 */
  // 어두운 밤바다 톤 — 뒤쪽 벽에 술병 진열장과 「LOW TIDE」 네온, 가운데 바 카운터와 마스터,
  // 왼쪽에 그랜드 피아노, 오른쪽에 촛불 놓인 작은 테이블 두 개. 바닷가 쪽 큰 창은 game.js가
  // 실제 시간(낮·노을·밤)에 맞춰 밤바다 달빛으로 그려 줍니다.
  scenes.jazzbar = {
    id: 'jazzbar',
    name: '로우 타이드',
    interior: true,
    theme: {
      wall: '#2b3a44', wall2: '#22303a', trim: '#8a6a3c',
      floor: 'wood', floorBase: '#5b4130', wallStyle: 'jazz', floorStyle: 'darkPlank'
    },
    width: 18,
    height: 12,
    wallRows: 3,
    spawn: { x: 9, y: 10.4 },   // 문을 들어서면 카운터와 출입문 사이의 트인 바닥
    walkableTiles: 'w',
    solidTiles: '~W',
    map: room(18, 12, 'w'),
    objects: [
      // 벽 — 바닷가 쪽 큰 창 두 개와 네온 간판
      { kind: 'window', x: 2.6, y: 2.0 }, { kind: 'window', x: 15.4, y: 2.0 },
      { kind: 'jazz_wall_sign', x: 9.0, y: 2.08 },
      // 뒤쪽 술병 진열장 — 마스터를 사이에 두고 양옆에
      { kind: 'jazz_shelf', x: 5.4, y: 4.5 },
      { kind: 'jazz_shelf', x: 12.6, y: 4.5 },
      // 마스터 — 카운터 안쪽에 상주 (카운터 상판 위로 얼굴·어깨가 보이도록 조금 뒤로)
      { kind: 'jazz_master', x: 9.0, y: 3.9 },
      // 바 카운터와 그 앞 스툴(장식 — 지나다닐 수 있어요)
      { kind: 'jazz_bar', x: 9.0, y: 6.25 },
      { kind: 'jazz_stool', x: 6.8, y: 7.5 },
      { kind: 'jazz_stool', x: 10.7, y: 7.5 },
      // 왼쪽 — 그랜드 피아노와 연주 의자
      { kind: 'jazz_piano', x: 3.2, y: 9.5 },
      { kind: 'jazz_chair', x: 3.2, y: 10.6, face: 'up' },
      // 오른쪽 — 촛불 놓인 작은 테이블 두 개. 서로 붙지 않게 대각선으로 넉넉히 띄웠습니다.
      { kind: 'jazz_table', x: 12.6, y: 8.0 },
      { kind: 'jazz_chair', x: 11.6, y: 8.6, face: 'up' },
      { kind: 'jazz_chair', x: 13.6, y: 8.6, face: 'up' },
      { kind: 'jazz_table', x: 16.2, y: 10.0 },
      { kind: 'jazz_chair', x: 15.2, y: 10.6, face: 'up' },
      { kind: 'jazz_chair', x: 17.2, y: 10.6, face: 'up' },
      // 구석 소품 — 화분·러그·나가는 매트
      { kind: 'pot', x: 1.0, y: 4.4 },
      { kind: 'pot', x: 17.0, y: 4.4 },
      { kind: 'exitmat', flat: true, x: 9, y: 11.4 }
    ],
    exit: { x: 9, y: 11.3, scene: 'outside' }
  };

  /* ------------------------------------------------------------------ ⛺ 캠핑장 텐트 안 */
  // 해변가 캠핑장 텐트(scene:'tent') 안 — 포근한 캔버스 천막 벽(tentcanvas)과 짜임 깔개 바닥(tentmat).
  // 벽을 따라 알전구·만국기 가랜드, 바닥엔 패턴 러그·침낭·랜턴·작은 우드 캠핑 테이블·캠핑 상자·배낭.
  // 침낭 앞에서 [🛏️ 눕기]로 누워 쉴 수 있고, 출입문 매트 앞에서 나가면 캠핑장으로 돌아갑니다.
  scenes.tent = {
    id: 'tent',
    name: '캠핑장 텐트',
    interior: true,
    theme: { wall: '#f3e2c2', wall2: '#e7d0aa', trim: '#b8824f',
      floor: 'carpet', floorBase: '#d6b184', wallStyle: 'tentcanvas', floorStyle: 'tentmat' },
    width: 12,
    height: 9,
    wallRows: 3,
    spawn: { x: 6, y: 7.4 },
    walkableTiles: 'ws',
    solidTiles: '~W',
    map: room(12, 9, 'w'),
    // 2026-12-19: 가구를 아담하게 줄인 만큼 서로 겹치지 않게 재배치했습니다.
    //  왼쪽 = 랜턴·침낭·화분 / 가운데 = 위쪽 벽에 붙은 우드 테이블 + 러그 위 두 방석 / 오른쪽 = 캠핑 상자·배낭,
    //  출입문 매트는 아래 가운데 그대로예요.
    objects: [
      // 왼쪽 — 아늑한 침낭(베개·이불)과 그 옆 랜턴
      { kind: 'sleeping_bag', x: 2.7, y: 6.75 },
      { kind: 'lantern', x: 1.05, y: 5.15 },
      // 가운데 — 위쪽 벽에 붙은 작은 우드 캠핑 테이블(머그컵·간식 접시), 그 아래 패턴 러그와 방석 두 개
      { kind: 'tent_table', x: 6.5, y: 4.8 },
      { kind: 'tent_rug', flat: true, x: 6.5, y: 6.3 },
      { kind: 'tent_cushion', flat: true, x: 5.0, y: 7.0 },
      { kind: 'tent_cushion', flat: true, x: 8.0, y: 7.0 },
      // 오른쪽 — 캠핑 상자·배낭, 왼쪽 아래 화분
      { kind: 'camp_box', x: 10.7, y: 5.2 },
      { kind: 'camp_backpack', x: 10.7, y: 7.0 },
      { kind: 'pot', x: 0.8, y: 8.35 },
      { kind: 'exitmat', flat: true, x: 6, y: 8.4 }
    ],
    exit: { x: 6, y: 8.3, scene: 'outside' }
  };

  /* ------------------------------------------------------------------ 🏴‍☠️ 고잉 울프호 선실 (2026-12-20) */
  // 남쪽 해변 부두 끝에서 오르는 해적선 선실 — 어두운 원목 선실에 조타 수레바퀴·해도 펼친 테이블·의자·
  // 해적 선장이 있고, 오른쪽 아래 바닥엔 뚫린 구멍(merry_hole: 퀘스트 1을 마치면 수리된 모습),
  // 구석엔 발광버섯 램프 자리(merry_lamp: 퀘스트 2를 마치면 켜지며 선실이 환해집니다).
  // 배의 큰 창(outside view)은 game.js drawInteriorWindows가 밤낮 바다를 그려 줍니다.
  scenes.going_merry = {
    id: 'going_merry',
    name: '고잉 울프호 선실',
    interior: true,
    theme: {
      wall: '#3b2a20', wall2: '#312219', trim: '#7a5230',
      floor: 'wood', floorBase: '#6d4a2f', wallStyle: 'ship', floorStyle: 'darkPlank'
    },
    width: 16,
    height: 11,
    wallRows: 3,
    spawn: { x: 8, y: 9.4 },
    walkableTiles: 'w',
    solidTiles: '~W',
    map: room(16, 11, 'w'),
    objects: [
      // 벽 — 창 세 개(밖은 바다), 조타 수레바퀴
      { kind: 'window', x: 3.0, y: 2.0 },
      { kind: 'window', x: 8.0, y: 2.0 },
      { kind: 'window', x: 13.2, y: 2.0 },
      { kind: 'merry_wheel', x: 2.8, y: 4.9 },
      // 해도 펼친 나무 테이블과 의자 두 개, 그 뒤에 선 해적 선장
      { kind: 'merry_table', x: 8.0, y: 5.6 },
      { kind: 'merry_chair', x: 6.2, y: 6.9 },
      { kind: 'merry_chair', x: 9.8, y: 6.9 },
      { kind: 'pirate_captain', x: 8.0, y: 4.0, name: '해적 선장' },
      // 선실 구석 소품 — 나무 상자·술통 두 개
      { kind: 'crate', x: 1.6, y: 5.4 },
      { kind: 'pub_barrel', x: 14.6, y: 5.4 },
      { kind: 'pub_barrel', x: 1.6, y: 8.4 },
      // 🕳️ 배 구멍 (퀘스트 1: 유목 20개로 수리) — 오른쪽 아래 바닥
      { kind: 'merry_hole', flat: true, x: 12.8, y: 8.4 },
      // ✨ 발광버섯 램프 자리 (퀘스트 2: 발광버섯 20개로 점등) — 퀘스트 2 전에는 어둡고, 마치면 켜집니다
      { kind: 'merry_lamp', x: 2.4, y: 9.0 },
      { kind: 'merry_lamp', x: 14.2, y: 8.6 },
      { kind: 'merry_lamp', x: 5.6, y: 4.2 },
      { kind: 'exitmat', flat: true, x: 8, y: 10.4 }
    ],
    exit: { x: 8, y: 10.3, scene: 'outside' }
  };

  /* ------------------------------------------------------------------ 🪨 비밀 동굴 (2026-12-19) */
  // 마을 오른쪽 위 숲, 바위 절벽에 뻥 뚫린 어두운 아치형 입구로 들어가는 큰 동굴.
  // 2026-12-19 사용자 요청으로 24×18 → 40×44로 넓히고 깊게 팠습니다.
  //  · 입구(38행)는 좁은 통로, 안쪽으로 갈수록 넓어지다가 7~15행의 물웅덩이 앞에서 가장 넓습니다.
  //    그래서 동굴에 들어선 순간에는 폭포·웅덩이가 화면 밖(위)에 있고, 안으로 걸어 올라가면
  //    카메라가 따라 스크롤하며 폭포가 서서히 나타납니다(game.js computeZoom — 동굴은 실내라도 캐릭터 추적).
  //  · 위쪽 6줄은 바위 벽(W). 물웅덩이(~) 한가운데 바위(cave_rock) 위에 도인이 가부좌를 틉니다.
  //    물(~)은 solidTiles라 걸어 들어갈 수 없습니다.
  //  · 폭포·물보라·도인 등장 연출은 game.js가 그리고, 바닥의 야생버섯·석순은 c1~c9 채집물입니다.
  scenes.cave = {
    id: 'cave',
    name: '비밀 동굴',
    interior: true,
    theme: {
      wall: '#262733', wall2: '#1f202b', trim: '#3b3b49',
      floor: 'stone', floorBase: '#3f3f4b', wallStyle: 'cavewall', floorStyle: 'cavefloor'
    },
    width: 40,
    height: 44,
    wallRows: 6,
    spawn: { x: 20, y: 38.2 },
    walkableTiles: 'w',
    solidTiles: '~W',
    map: [
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'Wwwwwwwwwwwwwwww~~~~~~~~wwwwwwwwwwwwwwwW',
      'Wwwwwwwwwwwwww~~~~~~~~~~~~wwwwwwwwwwwwwW',
      'Wwwwwwwwwwwww~~~~~~~~~~~~~~wwwwwwwwwwwwW',
      'Wwwwwwwwwwwww~~~~~~~~~~~~~~wwwwwwwwwwwwW',
      'Wwwwwwwwwwwww~~~~~~~~~~~~~~wwwwwwwwwwwwW',
      'Wwwwwwwwwwwww~~~~~~~~~~~~~~wwwwwwwwwwwwW',
      'Wwwwwwwwwwwww~~~~~~~~~~~~~~wwwwwwwwwwwwW',
      'Wwwwwwwwwwwwww~~~~~~~~~~~~wwwwwwwwwwwwwW',
      'Wwwwwwwwwwwwww~~~~~~~~~~~~wwwwwwwwwwwwwW',
      'Wwwwwwwwwwwwwwww~~~~~~~~wwwwwwwwwwwwwwwW',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'Wwwwww~~~~wwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'Wwwwww~~~wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      'WWWWwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwWWWW',
      'WWWWwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwWWWW',
      'WWWWwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwWWWW',
      'WWWWwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwWWWW',
      'WWWWWWWWwwwwwwwwwwwwwwwww~~~~wwwWWWWWWWW',
      'WWWWWWWWwwwwwwwwwwwwwwwwww~~~wwwWWWWWWWW',
      'WWWWWWWWwwwwwwwwwwwwwwwwwwwwwwwwWWWWWWWW',
      'WWWWWWWWWWWWWWWwwwwwwwwwwWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWwwwwwwwwwwWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWwwwwwwwwwwWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWwwwwwwWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWwwwwwwWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWwwwwwwWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    ],
    objects: [
      // 나가는 매트 — 좁은 통로 안쪽. 밟고 [나가기]를 누르면 동굴 입구 앞으로 돌아갑니다.
      { kind: 'exitmat', flat: true, x: 20, y: 38.7 },
      // 🔥 벽 횃불 — 폭포 아귀 양옆 바위 벽과 좌우 벽, 통로 어귀 (은은한 주황빛 광원, game.js가 일렁이게)
      { kind: 'cave_torch', x: 15.6, y: 6.0 },
      { kind: 'cave_torch', x: 24.4, y: 6.0 },
      { kind: 'cave_torch', x: 0.9, y: 11.4 },
      { kind: 'cave_torch', x: 39.1, y: 11.4 },
      { kind: 'cave_torch', x: 0.9, y: 22.6 },
      { kind: 'cave_torch', x: 39.1, y: 22.6 },
      { kind: 'cave_torch', x: 8.1, y: 34.9 },
      { kind: 'cave_torch', x: 30.9, y: 34.9 },
      // 통로 어귀(나가는 매트 양옆)와 통로 안쪽의 작은 횃불 — 입구에 따뜻한 불빛이 머뭅니다
      { kind: 'cave_torch', x: 15.1, y: 38.9 },
      { kind: 'cave_torch', x: 24.9, y: 38.9 },
      { kind: 'cave_torch', x: 16.4, y: 35.9 },
      { kind: 'cave_torch', x: 23.6, y: 35.9 },
      // 🪨 통로를 따라 늘어선 돌무더기 — 길 가운데(17~23열)는 비워 둡니다
      { kind: 'rock', x: 12.4, y: 22.6 },
      { kind: 'rock', x: 27.6, y: 22.4 },
      { kind: 'rock', x: 12.6, y: 30.8 },
      { kind: 'rock', x: 27.4, y: 31.0 },
      { kind: 'rock', x: 16.6, y: 39.6 },
      { kind: 'rock', x: 23.4, y: 39.8 },
      { kind: 'rock', x: 9.4, y: 36.4 },
      { kind: 'rock', x: 30.6, y: 36.6 },
      { kind: 'rock', x: 15.2, y: 27.8 },
      { kind: 'rock', x: 24.8, y: 27.6 },
      // 💎 구석구석 반짝이는 수정 덩이 — 은은한 푸른·보라 빛을 냅니다
      { kind: 'cave_crystal', x: 4.2, y: 9.4 },
      { kind: 'cave_crystal', x: 35.8, y: 9.6 },
      { kind: 'cave_crystal', x: 6.4, y: 17.0 },
      { kind: 'cave_crystal', x: 33.6, y: 17.4 },
      { kind: 'cave_crystal', x: 3.2, y: 28.4 },
      { kind: 'cave_crystal', x: 36.4, y: 28.8 },
      { kind: 'cave_crystal', x: 5.8, y: 27.4 },
      { kind: 'cave_crystal', x: 16.8, y: 33.6 },
      { kind: 'cave_crystal', x: 23.2, y: 33.4 },
      { kind: 'cave_crystal', x: 31.8, y: 32.2 },
      { kind: 'cave_crystal', x: 17.8, y: 41.4 },
      { kind: 'cave_crystal', x: 22.2, y: 41.6 },
      // 물웅덩이 한가운데 바위 — 폭포 물줄기를 맞고 그 위에 도인이 가부좌를 틉니다
      { kind: 'cave_rock', x: 20, y: 12 },
      // ✨🍄 동굴 바닥 채집물 — 발광 버섯 4곳 · 석순 4곳 (1분마다 다시 자랍니다)
      { kind: 'gather', id: 'c1', item: 'glow_mushroom', x: 8.4, y: 8.6 },
      { kind: 'gather', id: 'c2', item: 'glow_mushroom', x: 31.6, y: 8.4 },
      { kind: 'gather', id: 'c3', item: 'glow_mushroom', x: 9.6, y: 34.4 },
      { kind: 'gather', id: 'c4', item: 'glow_mushroom', x: 23.6, y: 37.4 },
      { kind: 'gather', id: 'c5', item: 'stalagmite', x: 2.9, y: 14.6 },
      { kind: 'gather', id: 'c6', item: 'stalagmite', x: 37.1, y: 14.2 },
      { kind: 'gather', id: 'c7', item: 'stalagmite', x: 10.2, y: 26.4 },
      { kind: 'gather', id: 'c8', item: 'stalagmite', x: 29.8, y: 26.6 }
    ],
    exit: { x: 20, y: 38.4, scene: 'outside' }
  };

  /* ------------------------------------------------------------------ ☀️ 숨겨진 낙원 (2026-12-22 낮 리뉴얼) */
  // 비밀 동굴 오른쪽 벽 뒤 — 들어가기 버튼으로 누구나 바로 들어오는 비밀 정원 (40×44, 동굴과 비슷한 크기).
  //  · 항상 쾌청한 대낮 — 0~6행은 파란 하늘·뭉게구름·햇살, 7~9행은 밝은 석조 난간 테라스, 가운데는 에메랄드빛 연못.
  //  · 꽃나무·꽃덤불·석등·꽃밭·수련잎, 나비와 흩날리는 꽃잎, 바람의 요정 실피가 정원 곳곳을 자유롭게 산책합니다(위치는 game.js가 시간에 맞춰 계산).
  //  · 지도·접속자 목록·업데이트 소식 어디에도 이름을 내보내지 않습니다(안에 들어온 사람에게만 보입니다).
  //  · 출구로 나가면 leaveScene이 exit.at(동굴 벽 앞) 좌표로 돌려보냅니다.
  scenes.sun_garden = {
    id: 'sun_garden',
    name: '숨겨진 낙원',
    interior: true,
    theme: {
      wall: '#9fdcff', wall2: '#7cc8f2', trim: '#f2ecdc',
      floor: 'stone', floorBase: '#8bd267', wallStyle: 'sunhedge', floorStyle: 'sungarden'
    },
    width: 40,
    height: 44,
    wallRows: 7,
    spawn: { x: 20, y: 37.8 },
    walkableTiles: 'mp',
    solidTiles: '~WS',
    map: [
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'WppppppppppppppppppppppppppppppppppppppW',
      'WppppppppppppppppppppppppppppppppppppppW',
      'WppppppppppppppppppppppppppppppppppppppW',
      'WmmmpppmmmmmmmmmmmmmmmmmmmmmmmmmmpppmmmW',
      'Wmmmpppmmmmmmmm~~~~~~~~~~mmmmmmmmpppmmmW',
      'Wmmmpppmmmmmm~~~~~~~~~~~~~~mmmmmmpppmmmW',
      'Wmmmpppmmmmmm~~~~~~~~~~~~~~mmmmmmpppmmmW',
      'Wmmmpppmmmmm~~~~~~~~~~~~~~~~mmmmmpppmmmW',
      'Wmmmpppmmmmm~~~~~~~~~~~~~~~~mmmmmpppmmmW',
      'Wmmmpppmmmmmm~~~~~~~~~~~~~~mmmmmmpppmmmW',
      'Wmmmpppmmmmmmmm~~~~~~~~~~mmmmmmmmpppmmmW',
      'Wmmmpppmmmmmmmmmmm~~~~mmmmmmmmmmmpppmmmW',
      'WmmmppppppppppppppppppppppppppppmpppmmmW',
      'WmmmppppppppppppppppppppppppppppmpppmmmW',
      'WmmmpppmmmmmmmmmmmppppmmmmmmmmmmmpppmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmmppppmmmmmmmmmmmmmmmmmW',
      'WmmmmmmmmmmmmmmmmppppppmmmmmmmmmmmmmmmmW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    ],
    objects: [
      { kind: 'sun_balustrade', x: 4, y: 7.02 },
      { kind: 'sun_balustrade', x: 8, y: 7.02 },
      { kind: 'sun_balustrade', x: 12, y: 7.02 },
      { kind: 'sun_balustrade', x: 16, y: 7.02 },
      { kind: 'sun_balustrade', x: 20, y: 7.02 },
      { kind: 'sun_balustrade', x: 24, y: 7.02 },
      { kind: 'sun_balustrade', x: 28, y: 7.02 },
      { kind: 'sun_balustrade', x: 32, y: 7.02 },
      { kind: 'sun_balustrade', x: 36, y: 7.02 },
      { kind: 'sun_gate', x: 20, y: 41.3 },
      { kind: 'exitmat', flat: true, x: 20, y: 40.4 },
      { kind: 'sun_bush', x: 2.6, y: 11.4 },
      { kind: 'sun_bush', x: 37.2, y: 11.6 },
      { kind: 'sun_bush', x: 8.6, y: 13.2 },
      { kind: 'sun_bush', x: 31.2, y: 14.8 },
      { kind: 'sun_bush', x: 2.8, y: 22.6 },
      { kind: 'sun_bush', x: 36.8, y: 23.2 },
      { kind: 'sun_bush', x: 9.6, y: 26.8 },
      { kind: 'sun_bush', x: 30.4, y: 27.8 },
      { kind: 'sun_bush', x: 13.6, y: 33.2 },
      { kind: 'sun_bush', x: 26.4, y: 34.4 },
      { kind: 'sun_bush', x: 7.4, y: 37.8 },
      { kind: 'sun_bush', x: 33.0, y: 37.2 },
      { kind: 'sun_lantern', x: 10.0, y: 8.2 },
      { kind: 'sun_lantern', x: 30.0, y: 8.2 },
      { kind: 'sun_lantern', x: 8.2, y: 21.6 },
      { kind: 'sun_lantern', x: 31.8, y: 21.6 },
      { kind: 'sun_lantern', x: 15.2, y: 28.6 },
      { kind: 'sun_lantern', x: 24.8, y: 28.6 },
      { kind: 'sun_lantern', x: 14.8, y: 38.8 },
      { kind: 'sun_lantern', x: 25.2, y: 38.8 },
      { kind: 'sun_tree', x: 3.4, y: 14.4 },
      { kind: 'sun_tree', x: 36.6, y: 14.2 },
      { kind: 'sun_tree', x: 3.2, y: 30.4 },
      { kind: 'sun_tree', x: 36.8, y: 30.6 },
      { kind: 'sun_tree', x: 10.6, y: 38.8 },
      { kind: 'sun_tree', x: 29.4, y: 38.8 },
      { kind: 'sun_tree', x: 29.8, y: 21.9 },
      { kind: 'sun_rock', x: 2.6, y: 26.6 },
      { kind: 'sun_rock', x: 37.0, y: 26.8 },
      { kind: 'sun_rock', x: 12.4, y: 29.8 },
      { kind: 'sun_rock', x: 27.6, y: 30.2 },
      { kind: 'sun_rock', x: 9.2, y: 40.1 },
      { kind: 'sun_rock', x: 30.8, y: 40.1 },
      { kind: 'sun_lily', flat: true, x: 16.5, y: 14.2 },
      { kind: 'sun_lily', flat: true, x: 22.6, y: 13.4 },
      { kind: 'sun_lily', flat: true, x: 19.2, y: 16.6 },
      { kind: 'sun_lily', flat: true, x: 24.4, y: 16.4 },
      { kind: 'sun_lily', flat: true, x: 15.8, y: 16.0 },
      { kind: 'sun_lily', flat: true, x: 21.0, y: 15.6 },
      // ☀️ 숨겨진 낙원 한정 채집 식물 — 🌼 햇살꽃 4곳 · 💧 이슬 열매 4곳 (2026-12-23, 40~50초 리젠)
      { kind: 'gather', id: 'sg1', item: 'sun_bloom', x: 16.5, y: 23.5 },
      { kind: 'gather', id: 'sg2', item: 'sun_bloom', x: 23.5, y: 25.5 },
      { kind: 'gather', id: 'sg3', item: 'sun_bloom', x: 16.5, y: 31.5 },
      { kind: 'gather', id: 'sg4', item: 'sun_bloom', x: 23.5, y: 35.5 },
      { kind: 'gather', id: 'sg5', item: 'dew_berry', x: 16.5, y: 27.5 },
      { kind: 'gather', id: 'sg6', item: 'dew_berry', x: 23.5, y: 29.5 },
      { kind: 'gather', id: 'sg7', item: 'dew_berry', x: 16.5, y: 36.5 },
      { kind: 'gather', id: 'sg8', item: 'dew_berry', x: 23.5, y: 33.5 },
      // 봄·여름 들꽃 — 풀밭 곳곳에 흩어 핀 데이지·분홍꽃·수국빛·라벤더 들꽃 (54송이)
      { kind: 'sun_flower', flat: true, tint: 'lilac', x: 6.43, y: 26.49 },
      { kind: 'sun_flower', flat: true, tint: 'white', x: 11.51, y: 39.62 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 31.53, y: 29.43 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 23.57, y: 27.53 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 31.31, y: 37.74 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 10.49, y: 33.31 },
      { kind: 'sun_flower', flat: true, tint: 'white', x: 2.73, y: 18.49 },
      { kind: 'sun_flower', flat: true, tint: 'white', x: 12.63, y: 22.31 },
      { kind: 'sun_flower', flat: true, tint: 'white', x: 6.42, y: 24.43 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 14.56, y: 30.41 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 28.7, y: 35.28 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 35.65, y: 27.51 },
      { kind: 'sun_flower', flat: true, tint: 'white', x: 35.71, y: 25.48 },
      { kind: 'sun_flower', flat: true, tint: 'lilac', x: 13.33, y: 23.57 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 33.37, y: 33.53 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 8.42, y: 14.72 },
      { kind: 'sun_flower', flat: true, tint: 'lilac', x: 14.63, y: 36.51 },
      { kind: 'sun_flower', flat: true, tint: 'lilac', x: 16.49, y: 34.42 },
      { kind: 'sun_flower', flat: true, tint: 'white', x: 17.48, y: 28.28 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 13.39, y: 25.74 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 28.66, y: 28.47 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 6.32, y: 32.6 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 16.45, y: 26.7 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 16.32, y: 10.61 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 14.42, y: 23.36 },
      { kind: 'sun_flower', flat: true, tint: 'white', x: 15.73, y: 35.51 },
      { kind: 'sun_flower', flat: true, tint: 'white', x: 28.4, y: 10.29 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 32.39, y: 11.38 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 25.72, y: 25.28 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 30.72, y: 34.72 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 27.42, y: 25.43 },
      { kind: 'sun_flower', flat: true, tint: 'white', x: 10.47, y: 34.63 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 37.32, y: 37.57 },
      { kind: 'sun_flower', flat: true, tint: 'white', x: 32.32, y: 16.58 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 17.38, y: 32.58 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 35.46, y: 38.44 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 36.38, y: 36.33 },
      { kind: 'sun_flower', flat: true, tint: 'white', x: 11.27, y: 27.54 },
      { kind: 'sun_flower', flat: true, tint: 'lilac', x: 10.57, y: 28.62 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 3.4, y: 36.51 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 29.61, y: 15.39 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 8.43, y: 25.63 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 29.66, y: 29.41 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 22.37, y: 31.73 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 24.52, y: 18.37 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 5.34, y: 23.66 },
      { kind: 'sun_flower', flat: true, tint: 'white', x: 23.41, y: 21.61 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 28.55, y: 16.34 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 2.26, y: 23.68 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 10.3, y: 31.46 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 9.25, y: 15.63 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 24.45, y: 10.34 },
      { kind: 'sun_flower', flat: true, tint: 'pink', x: 9.61, y: 24.57 },
      { kind: 'sun_flower', flat: true, tint: 'sky', x: 31.54, y: 32.52 },
    ],
    // 출구 — 아래쪽 꽃 덩굴 아치. 나가면 동굴 오른쪽 벽 앞(exit.at)으로 돌아갑니다.
    exit: { x: 20, y: 40.15, scene: 'cave', at: { x: 38.05, y: 12.8 } }
  };
  window.WORLD = outside;
  window.SCENES = scenes;
})();
