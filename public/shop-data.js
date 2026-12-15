/**
 * 소소한 동네 마을 — 잡화점·채집·낚시·가구·텃밭 데이터
 *
 * 값을 더하거나 바꿀 때는 이 파일의 배열만 고치면 됩니다.
 *   GATHER  : 마을에서 캐는 과일·야채·식물 (1분마다 다시 자람)
 *   FISH    : 연못에서 낚는 물고기 10종 (희귀도·판매가)
 *   FURNITURE : 내 집에 놓을 수 있는 가구 (w·h는 타일 칸 수)
 *   SHOP_CATS : 잡화점 '사기' 탭의 4가지 카테고리
 *   STOCK   : 잡화점에서 파는 물건 (도구 + 가구 + 모자·액세서리 + 잡화)
 *   FARM_CROPS : 텃밭에 심을 수 있는 작물 (가방의 채집물을 심습니다)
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
    tangerine: {
      name: '새콤한 귤', price: 40,
      desc: '겨울 햇살에 노랗게 익은 귤. 껍질을 벗기면 상큼한 향이 훅.',
      hint: '열매 맺은 나무 위'
    },
    pear: {
      name: '달큰한 배', price: 55,
      desc: '아래가 둥글고 위가 가느다란 모양. 한 입 물면 단물이 흘러요.',
      hint: '열매 맺은 나무 위'
    },
    cherry: {
      name: '빨간 체리', price: 60,
      desc: '꼭지에 두 알씩 나란히 달린 체리. 반짝반짝 윤기가 흘러요.',
      hint: '열매 맺은 나무 위'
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
    },

    /* 🐄 목장 재료 — 목장의 소·닭에게 밀을 먹이면 얻습니다 (가방에 담기고 잡화점에서 팔 수 있어요) */
    beef: {
      name: '소고기', price: 60, mat: true,
      desc: '소에게 밀을 먹여 얻은 두툼한 살코기. 가스레인지에 구우면 스테이크가 돼요.',
      hint: '목장의 소'
    },
    milk: {
      name: '우유', price: 40, mat: true,
      desc: '갓 짜낸 듯 고소한 우유. 데우면 몸이 따뜻해지는 따뜻한 우유가 돼요.',
      hint: '목장의 소'
    },
    chicken_meat: {
      name: '닭고기', price: 45, mat: true,
      desc: '닭에게 밀을 먹여 얻은 담백한 살코기. 노릇하게 구우면 닭고기 스테이크!',
      hint: '목장의 닭'
    },
    egg: {
      name: '계란', price: 35, mat: true,
      desc: '껍질이 매끈한 갓 낳은 계란. 프라이팬에 하나 깨면 노른자가 통통.',
      hint: '목장의 닭'
    },

    /* 🍳 요리 — 집 안 가스레인지에서 재료 하나로 만듭니다 (재료보다 비싸게 팔려요)
       2026-12-14 시세 조정: 계란프라이 70 · 따뜻한 우유 90 · 닭고기 스테이크 100 · 소고기 스테이크 140 */
    steak_beef: {
      name: '소고기 스테이크', price: 140, cooked: true,
      desc: '겉은 노릇하고 속은 촉촉한 두툼한 스테이크. 먹으면 기분이 좋아져요.',
      hint: '가스레인지에서 소고기로'
    },
    steak_chicken: {
      name: '닭고기 스테이크', price: 100, cooked: true,
      desc: '꼬치 없이 담백하게 구운 닭고기 스테이크. 허브 향이 살짝.',
      hint: '가스레인지에서 닭고기로'
    },
    warm_milk: {
      name: '따뜻한 우유', price: 90, cooked: true,
      desc: '김이 살살 오르는 따뜻한 우유. 한 모금 마시면 마음이 포근해져요.',
      hint: '가스레인지에서 우유로'
    },
    fried_egg: {
      name: '계란프라이', price: 70, cooked: true,
      desc: '가장자리는 바삭하고 노른자는 촉촉한 계란프라이. 소금 한 꼬집.',
      hint: '가스레인지에서 계란으로'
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

  /* ------------------------------------------------------------ 가구 18종 */
  // w, h : 방에서 차지하는 타일 칸 수 (flat 이면 그 위를 걸어다닐 수 있음)
  // 어느 가구든 네 방향(rot 0~3)으로 돌려 놓을 수 있고, 산 만큼 여러 개 놓을 수 있습니다.
  window.FURNITURE = {
    bed: { id: 'bed', name: '아늑한 침대', price: 150, w: 2, h: 2, flat: false, sit: 'lie',
      desc: '폭신한 이불과 베개 두 개. 두 사람이 나란히 누워도 넉넉한 더블 침대. 앞에서 [🛏️ 눕기]로 누워 보세요.' },
    sofa: { id: 'sofa', name: '폭신한 소파', price: 180, w: 2, h: 1, flat: false, sit: 'sit',
      desc: '앉으면 몸이 푹. 앞에서 [🪑 앉기]로 앉아 쉬어요.' },
    table: { id: 'table', name: '원목 테이블', price: 100, w: 2, h: 1, flat: false,
      desc: '나무 결이 살아 있는 작은 탁자. 차 한 잔 두기 좋아요.' },
    plant: { id: 'plant', name: '초록 화분', price: 60, w: 1, h: 1, flat: false,
      desc: '방 구석에 두면 초록 기운이 돌아요.' },
    rug: { id: 'rug', name: '따뜻한 러그', price: 80, w: 2, h: 2, flat: true,
      desc: '맨발로 딛고 싶은 보들보들한 러그.' },
    fridge: { id: 'fridge', name: '하얀 냉장고', price: 160, w: 1, h: 1, flat: false,
      desc: '위아래 두 짜리 문과 은색 손잡이. 문을 열면 반찬이 가득할 것 같은 냉장고.' },
    sink: { id: 'sink', name: '주방 싱크대', price: 180, w: 2, h: 1, flat: false,
      desc: '수납장 위에 스테인리스 개수대와 수도꼭지. 설거지하기 딱 좋은 높이.' },
    coffee: { id: 'coffee', name: '커피머신 홈카페', price: 140, w: 1, h: 1, flat: false,
      desc: '작은 수납장 위 에스프레소 머신. 아침마다 집이 카페가 돼요.' },
    vanity: { id: 'vanity', name: '화장대', price: 150, w: 1, h: 1, flat: false,
      desc: '동그란 거울과 작은 서랍. 앉아서 머리를 고르기 좋아요.' },
    wardrobe: { id: 'wardrobe', name: '원목 옷장', price: 200, w: 2, h: 1, flat: false,
      desc: '두 짝 여닫이 문에 나뭇결이 살아 있는 옷장. 겨울 코트도 넉넉해요.' },
    hanger: { id: 'hanger', name: '스탠드 옷걸이', price: 100, w: 1, h: 1, flat: false,
      desc: '가느다란 봉에 옷 몇 벌을 걸어 둔 스탠드. 방 한쪽에 두면 옷방이 돼요.' },
    tv: { id: 'tv', name: 'TV장', price: 220, w: 2, h: 1, flat: false,
      desc: '낮은 서랍장 위에 올린 텔레비전. 소파 맞은편에 두면 딱이에요.' },
    chair: { id: 'chair', name: '원목 의자', price: 60, w: 1, h: 1, flat: false, sit: 'sit',
      desc: '등받이가 살짝 기운 나무 의자. 식탁·책상 주변에 여러 개 놓기 좋아요. 앞에서 [🪑 앉기]로 앉아요.' },
    desk: { id: 'desk', name: '원목 책상', price: 150, w: 2, h: 1, flat: false,
      desc: '넓은 상판과 서랍 두 칸. 책과 노트를 펼쳐 두기 좋은 책상.' },
    round_table: { id: 'round_table', name: '동그란 식탁', price: 180, w: 2, h: 2, flat: false,
      desc: '둥근 상판에 꽃병 하나. 가운데에 놓으면 온 가족이 둘러앉기 좋아요.' },
    bookshelf: { id: 'bookshelf', name: '원목 책장', price: 160, w: 2, h: 1, flat: false,
      desc: '네 칸 선반에 책이 빼곡한 책장. 집마다 하나씩 있는 기본 가구예요.' },
    stove: { id: 'stove', name: '가스레인지', price: 240, w: 1, h: 1, flat: false,
      desc: '두 화구와 오븐이 달린 가스레인지. 가까이에서 [요리하기]로 목장 재료를 요리해요.' },
    box: { id: 'box', name: '나무 보관함', price: 200, w: 1, h: 1, flat: false, store: true,
      desc: '내 집에 놓고 채집물·물고기·바게트·요리를 잠시 맡겨 두는 나무 상자예요. 가방이 넘칠 때 앞에서 [📦 보관함 열기]로 넣고 빼요. 보관함은 45칸까지 들어가요.' }
  };

  /* ------------------------------------------------------------ 🐄 목장 · 🍳 요리 */
  // 목장의 소·닭에게 밀을 먹이면 아래 재료를 하나 얻습니다(둘 중 하나가 같은 확률로).
  // 2026-12-14 조정 — 닭은 밀 2개, 소는 밀 3개를 먹습니다.
  // 얻은 재료는 가방에 담기고, 집 안 가스레인지에서 요리로 만들어 더 비싸게 팔 수 있어요.
  window.RANCH_FEED = {
    cow: { name: '소', emoji: '🐄', need: 3, gives: ['beef', 'milk'],
      say: ['음메~ 🐄', '음메에~ 고마워!', '냠냠, 맛있다 🐄'] },
    chicken: { name: '닭', emoji: '🐓', need: 2, gives: ['chicken_meat', 'egg'],
      say: ['꼬끼오! 🐓', '삐약삐약 🐤', '꼬꼬댁! 🐓'] }
  };

  // 요리 4종 — 재료 하나로 요리 하나. 만든 요리는 가방에서 [먹기] 또는 잡화점에서 판매.
  // ms : [요리하기]를 누른 뒤 완성까지 걸리는 시간 — 계란프라이·따뜻한 우유 30초, 스테이크 1분.
  // sparkleMs : 먹었을 때 반짝이 이펙트 유지 시간 (음식 등급별 차등, 최대 10분)
  window.COOK_RECIPES = [
    { dish: 'steak_beef', need: 'beef', n: 1, name: '소고기 스테이크', icon: '🥩', ms: 60 * 1000, sparkleMs: 10 * 60 * 1000 },
    { dish: 'steak_chicken', need: 'chicken_meat', n: 1, name: '닭고기 스테이크', icon: '🍗', ms: 60 * 1000, sparkleMs: 7 * 60 * 1000 },
    { dish: 'warm_milk', need: 'milk', n: 1, name: '따뜻한 우유', icon: '🥛', ms: 30 * 1000, sparkleMs: 5 * 60 * 1000 },
    { dish: 'fried_egg', need: 'egg', n: 1, name: '계란프라이', icon: '🍳', ms: 30 * 1000, sparkleMs: 3 * 60 * 1000 }
  ];
  // 조리 시간·반짝이 시간을 적지 않은 요리에 쓰는 기본값 및 최대치
  window.COOK_DEFAULT_MS = 30 * 1000;
  window.COOK_SPARKLE_MS = 10 * 60 * 1000;
  window.COOK_SPARKLE_BY_DISH = {
    steak_beef: 10 * 60 * 1000,
    steak_chicken: 7 * 60 * 1000,
    warm_milk: 5 * 60 * 1000,
    fried_egg: 3 * 60 * 1000
  };

  /* ------------------------------------------------------------ 잡화점 '사기' 카테고리 */
  window.SHOP_CATS = [
    { id: 'tool', name: '🔧 도구', desc: '한 번 사면 평생 써요' },
    { id: 'outfit', name: '👕 의상', desc: '한 번 사면 영구 보유 · 언제든 갈아입어요' },
    { id: 'furniture', name: '🪑 가구', desc: '산 만큼 여러 개 놓아요 · 네 방향 회전' },
    { id: 'hat', name: '🎩 액세서리', desc: '한 번 사면 영구 보유 · 중복 구매 없음' },
    { id: 'goods', name: '🍬 잡화', desc: '쓰면 줄어드는 소모품' }
  ];

  /* ------------------------------------------------------------ 텃밭 작물 */
  // 가방에 있는 채집물을 밭에 심습니다. 한 번 심으면 열 번까지 수확할 수 있어요.
  // 나무에서 따는 과일(귤·사과·배·체리·복숭아)은 밭에 심을 수 없고, 밭에는 야채·식물류만 심습니다.
  window.FARM_CROPS = ['carrot', 'cabbage', 'herb', 'mushroom'];
  window.FARM_TREE_FRUITS = ['tangerine', 'apple', 'pear', 'cherry', 'peach'];
  window.FARM_GROW_MS = 60 * 1000;   // 심고 60초마다 다시 자라 수확할 수 있어요
  window.FARM_HARVEST_MAX = 10;      // 한 밭에서 모두 열 번 수확하면 다시 빈 밭

  /* ------------------------------------------------------------ 잡화점 판매 목록 */
  // 모자·액세서리 10종은 hats.js의 HATS에서 그대로 가져옵니다(그림도 hats.js).
  // 요리사·마피아·고양이 모자처럼 퀘스트로만 받는 모자는 잡화점에 넣지 않습니다.
  var HAT_STOCK = (window.HATS || []).filter(function (h) {
    return !h.chefOnly && !h.questOnly;
  }).map(function (h) {
    return { id: h.id, kind: 'hat', cat: 'hat', name: h.name, price: h.price, icon: '🎩', desc: h.desc };
  });

  // 👕 의상(코디)은 avatars.js의 OUTFITS에서 그대로 가져옵니다(그림도 avatars.js).
  var OUTFIT_STOCK = (window.OUTFITS || []).map(function (o) {
    return { id: o.id, kind: 'outfit', cat: 'outfit', name: o.name, price: o.price, icon: '👕', desc: o.desc };
  });

  window.STOCK = [
    // 🔧 도구
    { id: 'rod', kind: 'rod', cat: 'tool', name: '낚시대', price: 120, once: true,
      desc: '연못가에서 물고기를 낚을 수 있어요. 한 번 사면 계속 써요.' },
    { id: 'hoe', kind: 'hoe', cat: 'tool', name: '호미', price: 120, once: true,
      desc: '텃밭을 갈아 작물을 심고 수확할 수 있어요. 한 번 사면 계속 써요.' },
    // 🍬 잡화
    { id: 'churu', kind: 'churu', cat: 'goods', name: '고양이 간식 츄르', price: 70,
      desc: '우물가 고양이에게 주면 호감도가 올라요. 하트 10개를 채우면 고양이 모자!' },
    { id: 'ticket-nick', kind: 'ticket', cat: 'goods', item: 'nick', icon: '🎫', name: '닉네임 변경권', price: 500,
      desc: '내 캐릭터 창에서 닉네임을 한 번 바꿀 수 있어요. 한 장에 한 번.' },
    { id: 'ticket-avatar', kind: 'ticket', cat: 'goods', item: 'avatar', icon: '🎫', name: '아바타 변경권', price: 200,
      desc: '내 캐릭터 창에서 아바타를 한 번 바꿀 수 있어요. 한 장에 한 번.' }
  ].concat(OUTFIT_STOCK).concat(HAT_STOCK).concat(Object.keys(window.FURNITURE).map(function (id) {
    var f = window.FURNITURE[id];
    return { id: id, kind: 'furniture', cat: 'furniture', name: f.name, price: f.price, desc: f.desc };
  }));

  /* ------------------------------------------------------------ 🐾 유기동물 분양소 */
  // 분양소에서 데려올 수 있는 동물 4종 × 색상 4가지. 가격은 150~320코인.
  // 한 번 분양받으면 내 것이 되어 이름을 지어 줄 수 있고, 한 마리만 데리고 다닙니다.
  window.PET_SPECIES = [
    {
      id: 'cat', name: '고양이', icon: '🐱',
      colors: [
        { id: 'cheese', name: '치즈태비', nick: '치즈', price: 250, desc: '햇살 같은 치즈빛 털에 줄무늬가 살랑살랑.' },
        { id: 'black', name: '검은 고양이', nick: '까망', price: 250, desc: '노란 눈이 반짝이는 까만 털. 밤에도 잘 보여요.' },
        { id: 'calico', name: '삼색이', nick: '삼색', price: 280, desc: '흰 바탕에 주황·검정 무늬. 복이 온다는 삼색 고양이.' },
        { id: 'grey', name: '회색 고양이', nick: '회색', price: 250, desc: '구름 같은 회색 털에 분홍 귀. 얌전한 성격이에요.' }
      ]
    },
    {
      id: 'dog', name: '강아지', icon: '🐶',
      colors: [
        { id: 'hwanggu', name: '황구', nick: '황구', price: 300, desc: '우리 마을에서 제일 흔한 다정한 황구.' },
        { id: 'baekgu', name: '백구', nick: '백구', price: 300, desc: '새하얀 털에 촉촉한 코. 꼬리를 세차게 흔들어요.' },
        { id: 'choco', name: '초코', nick: '초코', price: 320, desc: '달콤한 초콜릿 색 털. 눈이 동그래요.' },
        { id: 'spot', name: '점박이', nick: '점박이', price: 320, desc: '흰 털에 갈색 점이 콕콕. 장난꾸러기 얼굴.' }
      ]
    },
    {
      id: 'rabbit', name: '토끼', icon: '🐰',
      colors: [
        { id: 'white', name: '흰 토끼', nick: '하양', price: 200, desc: '솜사탕 같은 흰 토끼. 귀가 쫑긋.' },
        { id: 'brown', name: '갈색 토끼', nick: '갈색', price: 220, desc: '밤색 털에 분홍 귀 안쪽. 당근을 좋아해요.' },
        { id: 'grey', name: '회색 토끼', nick: '회색', price: 200, desc: '잿빛 털이 보들보들. 조용히 앉아 있어요.' },
        { id: 'cream', name: '크림 토끼', nick: '크림', price: 220, desc: '크림색 털에 동그란 꼬리. 낮잠을 좋아해요.' }
      ]
    },
    {
      id: 'hamster', name: '햄스터', icon: '🐹',
      colors: [
        { id: 'golden', name: '골든', nick: '골든', price: 150, desc: '볼주머니가 빵빵한 골든 햄스터.' },
        { id: 'white', name: '화이트', nick: '하양', price: 150, desc: '눈처럼 하얀 햄스터. 손바닥에 쏙.' },
        { id: 'pudding', name: '푸딩', nick: '푸딩', price: 170, desc: '노르스름한 푸딩 색. 부들부들한 털.' },
        { id: 'panda', name: '팬더', nick: '판다', price: 170, desc: '눈 주위가 까만 팬더 햄스터. 귀도 까매요.' }
      ]
    }
  ];

  // 동물마다 먹는 먹이 — 분양소 안에서만 살 수 있어요(코인).
  window.PET_FOOD = {
    cat: { id: 'cat_can', name: '고양이 캔', icon: '🐟', price: 40, desc: '비린내 솔솔, 고양이가 제일 좋아하는 캔.' },
    dog: { id: 'dog_feed', name: '강아지 사료', icon: '🦴', price: 35, desc: '오독오독 씹는 맛. 뼈다귀 모양 사료.' },
    rabbit: { id: 'rabbit_hay', name: '토끼 건초', icon: '🌿', price: 30, desc: '향긋한 건초 한 줌. 토끼의 하루 세 끼.' },
    hamster: { id: 'hamster_seed', name: '해바라기씨', icon: '🌻', price: 25, desc: '볼주머니에 차곡차곡 넣는 작은 씨앗.' }
  };
  // 마지막으로 밥을 준 뒤 이만큼 지나면 배고파해요(검수용 훅으로 바로 배고프게 할 수 있어요).
  // 포만감은 아주 천천히 줄어요 — 32시간에 걸쳐 100% → 0% (하루 25%p, 하루 한 번만 먹여도 유지)
  window.PET_HUNGRY_MS = 32 * 60 * 60 * 1000;
  window.PET_MAX = 8;   // 한 사람이 분양소에서 데려올 수 있는 동물 수

  /* ------------------------------------------------------------ 빵집 반복 납품 */
  // 1회 퀘스트를 깬 뒤에는 밀 10개를 가져갈 때마다 바게트 1개를 받고,
  // 바게트는 잡화점 상인에게 1개 250코인에 팔 수 있습니다(오늘의 1.5배 대상 아님, 고정가).
  window.BAGUETTE = { id: 'baguette', name: '바게트', price: 250, icon: '🥖' };
})();
