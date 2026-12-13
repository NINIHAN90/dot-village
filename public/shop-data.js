/**
 * 소소한 동네 마을 — 잡화점·채집·낚시·가구 데이터
 *
 * 값을 더하거나 바꿀 때는 이 파일의 배열만 고치면 됩니다.
 *   GATHER  : 마을에서 캐는 과일·야채·식물 (1분마다 다시 자람)
 *   FISH    : 연못에서 낚는 물고기 10종 (희귀도·판매가)
 *   FURNITURE : 내 집에 놓을 수 있는 가구 (w·h는 타일 칸 수)
 *   STOCK   : 잡화점에서 파는 물건 (낚시대 + 변경권 + 모자·액세서리 + 가구)
 *   BAGUETTE: 빵집 반복 납품 보상 바게트 (1개 250코인 고정 판매가)
 *
 * 판매가는 모두 '1개 기준'이고, 오늘의 고가 매입 품목은 게임이 1.5배로 계산합니다.
 * 물고기는 희귀도마다 기다리는 시간(waitMin~waitMax, ms)이 달라, 드문 물고기일수록 오래 기다립니다.
 *   일반 10~13초 · 고급 14~18초 · 희귀 19~24초 · 전설 26~32초 (2026-12-13 조정)
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------ 채집물 6종 */
  window.GATHER_ITEMS = {
    apple: {
      name: '빨간 사과', price: 45,
      desc: '나무 아래에서 노을처럼 익었어요. 아삭아삭.',
      hint: '큰 나무 그늘 아래'
    },
    peach: {
      name: '달콤한 복숭아', price: 50,
      desc: '솜털까지 복슬복슬. 물면 과즙이 팡 터져요.',
      hint: '마을 오른쪽 나무 밑'
    },
    carrot: {
      name: '싱싱한 당근', price: 30,
      desc: '흙 묻은 잎까지 싱싱해요. 텃밭의 단골 손님.',
      hint: '텃밭 이랑 옆'
    },
    cabbage: {
      name: '아삭한 양배추', price: 35,
      desc: '잎을 한 장씩 벗겨도 꽉 찬 모양. 밭 끝에서 자랐어요.',
      hint: '양배추밭 가장자리'
    },
    herb: {
      name: '향긋한 허브', price: 25,
      desc: '손끝에 로즈메리 향이 남아요. 고기 구울 때 한 줌씩.',
      hint: '풀밭 수풀 근처'
    },
    mushroom: {
      name: '야생 버섯', price: 40,
      desc: '나무 그늘 아래 갓을 세운 버섯. 먹기 전에는 꼭 확인!',
      hint: '아래쪽 숲 그늘'
    }
  };

  /* ------------------------------------------------------------ 물고기 10종 */
  // weight : 잡힐 빈도(합 100 기준) — 일반이 흔하고 전설은 아주 드물게
  // waitMin·waitMax : 찌를 던진 뒤 물고기가 물기까지 기다리는 시간(ms)
  window.FISH_RARITY = {
    common: { label: '일반', color: '#6f8a9a', weight: 68, waitMin: 10000, waitMax: 13000 },
    uncommon: { label: '고급', color: '#4f8f56', weight: 23, waitMin: 14000, waitMax: 18000 },
    rare: { label: '희귀', color: '#8a5fc0', weight: 7.5, waitMin: 19000, waitMax: 24000 },
    legend: { label: '전설', color: '#c9922f', weight: 1.5, waitMin: 26000, waitMax: 32000 }
  };

  window.FISH = [
    { id: 'crucian', name: '붕어', rarity: 'common', price: 22,
      desc: '동네 연못에서 가장 흔한 얼굴. 통통하고 얌전해요.' },
    { id: 'minnow', name: '피라미', rarity: 'common', price: 25,
      desc: '손바닥만 한 은빛 몸. 물결이 일면 쏜살같이 사라져요.' },
    { id: 'carp', name: '잉어', rarity: 'common', price: 28,
      desc: '수염이 있는 큰 잉어. 연못 바닥을 느긋하게 지나요.' },
    { id: 'loach', name: '미꾸라지', rarity: 'common', price: 32,
      desc: '미끌미끌, 손에서 빠져나가기 일쑤. 뻘 속을 좋아해요.' },
    { id: 'trout', name: '송어', rarity: 'uncommon', price: 42,
      desc: '등에 점이 콕콕. 맑고 차가운 물에서만 자라요.' },
    { id: 'catfish', name: '메기', rarity: 'uncommon', price: 48,
      desc: '긴 수염과 넓은 입. 밤이 되면 연못가로 올라와요.' },
    { id: 'sweetfish', name: '은어', rarity: 'uncommon', price: 55,
      desc: '수박 향이 난다는 물고기. 은빛 몸이 물속에서 반짝여요.' },
    { id: 'brocade', name: '비단잉어', rarity: 'rare', price: 80,
      desc: '비단 같은 무늬를 가진 잉어. 연못의 주인처럼 유유히 헤엄쳐요.' },
    { id: 'rainbow', name: '무지개송어', rarity: 'rare', price: 95,
      desc: '비 오는 날 물보라 속에서 무지갯빛이 번뜩여요.' },
    { id: 'golden', name: '황금잉어', rarity: 'legend', price: 150,
      desc: '어떤 날에만 모습을 드러낸다는 황금빛 잉어. 만나면 행운이 온대요.' }
  ];

  /* ------------------------------------------------------------ 가구 5종 */
  // w, h : 방에서 차지하는 타일 칸 수 (flat 이면 그 위를 걸어다닐 수 있음)
  window.FURNITURE = {
    bed: { id: 'bed', name: '아늑한 침대', price: 150, w: 2, h: 2, flat: false,
      desc: '폭신한 이불과 베개 두 개. 두 사람이 나란히 누워도 넉넉한 더블 침대.' },
    sofa: { id: 'sofa', name: '폭신한 소파', price: 180, w: 2, h: 1, flat: false,
      desc: '앉으면 몸이 푹. 손님 오면 여기로 안내하세요.' },
    table: { id: 'table', name: '원목 테이블', price: 100, w: 2, h: 1, flat: false,
      desc: '나무 결이 살아 있는 작은 탁자. 차 한 잔 두기 좋아요.' },
    plant: { id: 'plant', name: '초록 화분', price: 60, w: 1, h: 1, flat: false,
      desc: '방 구석에 두면 초록 기운이 돌아요.' },
    rug: { id: 'rug', name: '따뜻한 러그', price: 80, w: 2, h: 2, flat: true,
      desc: '맨발로 딛고 싶은 보들보들한 러그.' }
  };

  /* ------------------------------------------------------------ 잡화점 판매 목록 */
  // 모자·액세서리 10종은 hats.js의 HATS에서 그대로 가져옵니다(그림도 hats.js).
  // 요리사 모자(chefOnly)처럼 퀘스트로만 받는 모자는 잡화점에 넣지 않습니다.
  var HAT_STOCK = (window.HATS || []).filter(function (h) { return !h.chefOnly && !h.questOnly; }).map(function (h) {
    return { id: h.id, kind: 'hat', name: h.name, price: h.price, icon: '🎩', desc: h.desc };
  });

  window.STOCK = [
    { id: 'rod', kind: 'rod', name: '낚시대', price: 120, once: true,
      desc: '연못가에서 물고기를 낚을 수 있어요. 한 번 사면 계속 써요.' },
    { id: 'ticket-nick', kind: 'ticket', item: 'nick', icon: '🎫', name: '닉네임 변경권', price: 500,
      desc: '내 캐릭터 창에서 닉네임을 한 번 바꿀 수 있어요. 한 장에 한 번.' },
    { id: 'ticket-avatar', kind: 'ticket', item: 'avatar', icon: '🎫', name: '아바타 변경권', price: 200,
      desc: '내 캐릭터 창에서 아바타를 한 번 바꿀 수 있어요. 한 장에 한 번.' }
  ].concat(HAT_STOCK).concat([
    { id: 'bed', kind: 'furniture', name: '아늑한 침대', price: 150,
      desc: '내 집에 놓으면 폭신한 잠자리가 생겨요.' },
    { id: 'sofa', kind: 'furniture', name: '폭신한 소파', price: 180,
      desc: '거실 한쪽에 놓기 좋은 두 사람용 소파.' },
    { id: 'table', kind: 'furniture', name: '원목 테이블', price: 100,
      desc: '작은 탁자. 러그 위에 놓으면 더 아늑해요.' },
    { id: 'plant', kind: 'furniture', name: '초록 화분', price: 60,
      desc: '방에 초록 한 점. 창가에 두면 잘 자라요.' },
    { id: 'rug', kind: 'furniture', name: '따뜻한 러그', price: 80,
      desc: '바닥에 깔면 방이 한결 따뜻해 보여요. 위로 걸어다닐 수 있어요.' }
  ]);

  /* ------------------------------------------------------------ 빵집 반복 납품 */
  // 1회 퀘스트를 깬 뒤에는 밀 10개를 가져갈 때마다 바게트 1개를 받고,
  // 바게트는 잡화점 상인에게 1개 250코인에 팔 수 있습니다(오늘의 1.5배 대상 아님, 고정가).
  window.BAGUETTE = { id: 'baguette', name: '바게트', price: 250, icon: '🥖' };
})();
