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
 *   BREADS  : 빵집에서 구울 수 있는 빵 2종 — 바게트 · 소금빵 (1개 250코인 고정 판매가 · 먹으면 10분 효과)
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
    /* ✨ 비밀 동굴 전용 채집물 — 어둠 속에서 푸른빛으로 빛나는 발광 버섯 (2026-12-19). 60초마다 다시 자랍니다 */
    glow_mushroom: {
      name: '발광 버섯', price: 55, cave: true,
      desc: '동굴 어둠 속에서 푸른빛으로 은은히 빛나는 버섯.',
      hint: '🪨 비밀 동굴 안쪽'
    },
    /* 🪨 비밀 동굴 채집물 — 동굴 바닥의 석순 (2026-12-19). 60초마다 다시 자랍니다 */
    stalagmite: {
      name: '석순', price: 60, cave: true,
      desc: '동굴 바닥에서 물방울이 쌓여 뾰족하게 자란 돌기둥. 차갑고 반짝여요.',
      hint: '🪨 비밀 동굴 안쪽'
    },

    /* ☀️ 숨겨진 낙원 한정 채집 식물 2종 (2026-12-23) — 숨겨진 낙원 안에서만 자라고 채집할 수 있어요.
       secret: true — 잡화점 [팔기]에는 가방에 있을 때만 보이고, 오늘의 가격표·1.5배 품목·사기 목록에는 나오지 않습니다. */
    sun_bloom: {
      name: '햇살꽃', price: 15, secret: true,
      desc: '낙원의 햇살을 머금어 노랗게 핀 꽃. 복슮한 🌻 빛이 감돌아요.',
      hint: '☀️ 숨겨진 낙원'
    },
    dew_berry: {
      name: '이슬 열매', price: 20, secret: true,
      desc: '맑은 하늘빛 이슬방울처럼 반짝이는 작은 열매. 낙원의 연못가 풀숲에 열려요.',
      hint: '☀️ 숨겨진 낙원'
    },

    /* 🏖️ 남쪽 해변 채집물 6종 — 모래사장·얕은 물가에서 줍습니다 (1분마다 다시 생겨요) */
    shell: {
      name: '무지개 조개', price: 28, beach: true,
      desc: '햇살에 비치면 분홍빛이 도는 조개 껍데기. 귀에 대면 파도 소리가 들려요.',
      hint: '해변 모래사장'
    },
    starfish: {
      name: '주황 불가사리', price: 32, beach: true,
      desc: '다섯 팔을 활짝 펼친 불가사리. 만지면 뻣뻣, 조금 있으면 말랑해져요.',
      hint: '해변 모래와 물가 사이'
    },
    coral: {
      name: '분홍 산호', price: 55, beach: true,
      desc: '물결에 떠밀려 올라온 산호 한 조각. 가지 끝이 분홍빛으로 반짝여요.',
      hint: '해변 동쪽 모래'
    },
    conch: {
      name: '나선 소라', price: 45, beach: true,
      desc: '나선을 따라 돌돌 감긴 소라. 입구에 손을 대면 어떻게 불까 궁금해져요.',
      hint: '해변 모래사장'
    },
    urchin: {
      name: '보라 성게', price: 38, beach: true,
      desc: '가시가 뾰족한 보랏빛 성게 껍데기. 함부로 잡으면 손이 아파요.',
      hint: '서쪽 얕은 물가'
    },
    pearl: {
      name: '해변 진주', price: 70, beach: true,
      desc: '벌어진 조개 속에서 반짝이던 작은 진주. 누가 떨어뜨리고 갔울까요.',
      hint: '해변 동쪽 모래'
    },

    /* 🪵 남쪽 해변 유목 · 🥃 고잉 울프호 관련 재료 (2026-12-20) — 잡화점에 팔거나 해적 선장에게 건넬 수 있어요
       (유목 30코인 · 특제 과일 럼주 1,500코인 고정가) */
    driftwood: {
      name: '유목', price: 30,
      desc: '바다에 떠밀려 남쪽 해변에 닿은 나무 조각. 고잉 울프호 해적 선장에게 건네거나 잡화점에 팔 수 있어요.',
      hint: '🏖️ 남쪽 해변'
    },
    rum: {
      name: '특제 과일 럼주', price: 1500, fixed: true,
      desc: '로우 타이드 마스터가 마을 과일 20개로 빚어 준 향긋한 럼주. 고잉 울프호 해적 선장에게 갖다 주거나 잡화점에 팔 수 있어요.',
      hint: '🥃 로우 타이드 마스터'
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
    },

    /* 🍳 부엌 작물·과일·버섯 요리 6종 (2026-12-21) — 가스레인지에서 작물·과일로 만들고,
       향긋한 허브티와 햇살 과일 에이드 2종은 커피머신(coffee)에서도 만들 수 있어요.
       가격: 허브티 90 · 샐러드 160 · 버섯 볶음 190 · 에이드 250 · 체리 배 파이 320 · 버섯 전골 420코인 */
    herb_tea: {
      name: '향긋한 허브티', price: 90, cooked: true,
      desc: '허브 잎을 우려낸 노란빛 차. 김이 살살 오르고 향이 코끝에 맴돌아요.',
      hint: '가스레인지 · 커피머신에서 허브 2개로'
    },
    veggie_salad: {
      name: '당근 양배추 샐러드', price: 160, cooked: true,
      desc: '아삭한 당근과 양배추에 향긋한 허브를 얹은 샐러드. 산뜻하고 아삭해요.',
      hint: '가스레인지에서 당근·양배추·허브로'
    },
    mushroom_stirfry: {
      name: '버섯 허브 볶음', price: 190, cooked: true,
      desc: '야생 버섯을 노릇하게 볶아 허브 향을 입힌 반찬. 씹는 맛이 고소해요.',
      hint: '가스레인지에서 야생 버섯·허브로'
    },
    sunshine_ade: {
      name: '햇살 과일 에이드', price: 250, cooked: true,
      desc: '귤·사과·복숭아를 섞어 톡 쏘는 노란빛 에이드. 햇살처럼 상큼해요.',
      hint: '가스레인지 · 커피머신에서 귤·사과·복숭아로'
    },
    cherry_pear_pie: {
      name: '체리 배 파이', price: 320, cooked: true,
      desc: '겉은 바삭한 밀 반죽에 달큰한 배와 새콤한 체리를 채운 파이. 갓 구우면 향이 가득해요.',
      hint: '가스레인지에서 배·체리·밀 2개로'
    },
    glow_mushroom_hotpot: {
      name: '빛나는 버섯 전골', price: 420, cooked: true,
      desc: '발광 버섯과 야생 버섯·양배추·허브를 가득 넣은 전골. 은은한 푸른 빛이 감도는 듯해요.',
      hint: '가스레인지에서 발광 버섯·야생 버섯·양배추·허브로'
    },

    /* ⛺ 캠핑장 간식 4종 — 동쪽 캠핑장 자판기에서 사서 모닥불에 직접 구워요 (2026-12-18)
       생 간식(camp:true)은 모닥불에 굽고, 구운 간식(cooked:true)은 가방에서 [먹기]로 먹거나 잡화점에 팔아요.
       가격: 생 마시멜로 4 · 생 고구마 5 (자판기 판매 12/14코인) / 구운 마시멜로 17 · 군고구마 19코인
       (2026-12-19: 잡화점 판매가 24→17코인 · 26→19코인으로 조정 — 둘 다 자판기값 대비 5코인 이득) */
    marshmallow_raw: {
      name: '생 마시멜로', price: 4, camp: true,
      desc: '자판기에서 꺼낸 폭신한 흰 마시멜로. 모닥불에 살짝 구우면 겉은 노릇하고 속은 쫄깃해져요.',
      hint: '캠핑장 자판기에서 사서 모닥불에'
    },
    sweetpotato_raw: {
      name: '생 고구마', price: 5, camp: true,
      desc: '자줏빛 껍질에 속은 노란 생 고구마. 모닥불 숯불에 천천히 구우면 달콤한 군고구마가 돼요.',
      hint: '캠핑장 자판기에서 사서 모닥불에'
    },
    marshmallow: {
      name: '구운 마시멜로', price: 17, cooked: true,
      desc: '모닥불에 노릇하게 구운 마시멜로. 겉은 살짝 바삭하고 속은 폭신 달콤해요.',
      hint: '모닥불에 생 마시멜로를 구워요'
    },
    sweetpotato: {
      name: '군고구마', price: 19, cooked: true,
      desc: '숯불에 푹 익혀 껍질이 갈라진 군고구마. 김이 살살 오르는 노란 속이 달콤해요.',
      hint: '모닥불에 생 고구마를 구워요'
    },

    /* 🐟 캠핑장 모닥불 생선구이 12종 — 남쪽 해변·연못 낚시터에서 낚은 물고기를 모닥불에 구워요 (2026-12-19 · 2026-12-28 ?v=20261228h 7종 추가)
       물고기는 가방의 어망(S.fishBag)에 들어가고, 1마리를 꺼내 모닥불에 구우면 아래 구운 생선이 돼요.
       가격: 고등어 26→38 · 오징어 28→40 (2분 반짝) / 송어 42→58 · 도미 46→64 · 은어 55→75 (3분 반짝)
       꽁치 22→34 · 전어 27→39 · 문어 32→44 (2분 반짝) / 꽃게 50→68 · 장어 52→72 · 쏘가리 58→78 (3분 반짝) · 연어 98→126 (4분 반짝) */
    grilled_mackerel: {
      name: '구운 고등어', price: 38, cooked: true,
      desc: '모닥불에 노릇하게 구운 고등어. 기름이 살짝 올라 껍질이 바삭하고 속살이 고소해요.',
      hint: '캠핑장 모닥불에서 고등어를 구워요'
    },
    grilled_squid: {
      name: '통오징어 구이', price: 40, cooked: true,
      desc: '꼬챙이에 꿰어 통째로 구운 오징어. 가장자리가 살짝 그을려 불향이 고소하고 쫄깃해요.',
      hint: '캠핑장 모닥불에서 오징어를 구워요'
    },
    grilled_trout: {
      name: '송어 소금구이', price: 58, cooked: true,
      desc: '소금을 살짝 뿌려 노릇하게 구운 송어. 담백한 흰 살과 고소한 껍질이 어울려요.',
      hint: '캠핑장 모닥불에서 송어를 구워요'
    },
    grilled_bream: {
      name: '도미 통구이', price: 64, cooked: true,
      desc: '모닥불에 통째로 구운 도미. 두툼한 살이 촉촉하고 껍질이 바삭해요.',
      hint: '캠핑장 모닥불에서 도미를 구워요'
    },
    grilled_sweetfish: {
      name: '은어 숯불구이', price: 75, cooked: true,
      desc: '숯불에 꼬챙이째 구운 은어. 겉은 바삭하고 속은 향긋하고 달콤해요.',
      hint: '캠핑장 모닥불에서 은어를 구워요'
    },
    /* 🐟 모닥불 생선구이 7종 추가 (2026-12-28 ?v=20261228h) — 바다 4종(꽁치·전어·문어·꽃게) + 민물 3종(장어·쏘가리·연어) */
    grilled_saury: {
      name: '꽁치 소금구이', price: 34, cooked: true,
      desc: '소금을 살짝 뿌려 노릇하게 구운 꽁치. 날렵한 살이 담백하고 껍질이 고소해요.',
      hint: '캠핑장 모닥불에서 꽁치를 구워요'
    },
    grilled_gizzard_shad: {
      name: '전어 숯불구이', price: 39, cooked: true,
      desc: '숯불에 노릇하게 구운 전어. 뼈째 오도독 씹히는 고소함이 별미예요.',
      hint: '캠핑장 모닥불에서 전어를 구워요'
    },
    grilled_octopus: {
      name: '통문어 숯불구이', price: 44, cooked: true,
      desc: '꼬챙이에 통째로 꿰어 숯불에 구운 문어. 다리가 탱글탱글하고 불향이 살짝 배어요.',
      hint: '캠핑장 모닥불에서 문어를 구워요'
    },
    grilled_blue_crab: {
      name: '꽃게 숯불구이', price: 68, cooked: true,
      desc: '등딱지째 숯불에 구운 꽃게. 달큰한 게살과 고소한 게장 맛이 가득해요.',
      hint: '캠핑장 모닥불에서 꽃게를 구워요'
    },
    grilled_eel: {
      name: '민물장어 숯불구이', price: 72, cooked: true,
      desc: '숯불 위에서 노릇하게 구워 낸 민물장어. 두툼한 살이 쫄깃하고 기름진 맛이 기운을 돋워요.',
      hint: '캠핑장 모닥불에서 장어를 구워요'
    },
    grilled_mandarin: {
      name: '쏘가리 구이', price: 78, cooked: true,
      desc: '단단한 흰 살을 숯불에 노릇하게 구운 쏘가리. 쫄깃하고 담백한 맛이 일품이에요.',
      hint: '캠핑장 모닥불에서 쏘가리를 구워요'
    },
    grilled_salmon: {
      name: '연어 숯불 스테이크', price: 126, cooked: true,
      desc: '두툼하게 썬 연어를 숯불에 구워 낸 스테이크. 입에서 살살 녹는 기름진 살이 가득해요.',
      hint: '캠핑장 모닥불에서 연어를 구워요'
    },

    /* 🐋 용연향 — 고래가 나타났다! 특별 이벤트 보상 (2026-12-26).
       event: true — 특별 이벤트 아이템이라 가방 칸(bagTotal)을 쓰지 않아요. 고정가 개당 100코인(오늘의 1.5배 대상 아님). */
    whale_amber: {
      name: '용연향', price: 100, fixed: true, event: true,
      desc: '깊은 바다의 고래가 감사의 마음으로 남긴 은빛·호박빛 향 덩어리. 특별 이벤트 아이템이라 가방 칸을 쓰지 않아요 · 잡화점에서 개당 100코인에 팔 수 있어요.',
      hint: '🐋 고래 이벤트'
    },

    /* 🍜 2027 새해 떡국 — 1월 1일·2일(KST) 접속자에게 1인 1회 자동 지급 (2026-12-30 ?v=20261230b)
       newyear: true — 가방 칸(bagTotal)을 쓰지 않아 가방이 가득 차도 받을 수 있고, 잡화점 팔기·시세표·보관함·선물 목록에 나오지 않아요.
       가방에서 [먹기]로 먹으면 3시간(10800초) 동안 「해오름 금빛 오라 + 구름 띠」가 빛납니다. */
    tteokguk: {
      name: '떡국', price: 0, fixed: true, newyear: true,
      desc: '사골 국물에 하얀 떡과 김가루·지단 고명을 올린 새해 떡국. 먹으면 3시간 동안 해오름 금빛 오라가 빛나요.',
      hint: '2027 새해 1월 1일·2일 접속 선물'
    }
  };

  /* 🔨 2026-12-31(?v=20261231b) 보석 세공 작업대 — 선물·고가 판매용 공예품 4종 (성공 시 가방 S.inv로 지급)
     · public/items.js GEM_ITEMS 중 kind 'good' 4종을 GATHER_ITEMS에 등록해 가방·보관함·선물·편지 동봉·잡화점 판매를 그대로 씁니다.
     · fixed: true — 고정가(오늘의 1.5배 품목 제외) · secret: true — 잡화점 시세표에는 나오지 않고, 가방에 있을 때만 [팔기]에 보여요. */
  (window.GEM_ITEMS || []).forEach(function (g) {
    if (g.kind !== 'good') return;
    window.GATHER_ITEMS[g.id] = {
      name: g.name, price: g.price, fixed: true, secret: true, gem: true,
      desc: g.desc,
      hint: '⛏️ 광산화석존 · 🔨 보석 세공 작업대'
    };
  });

  /* 🧸 2027-01-02(?v=20270102d) 인형뽑기 가게 — 도트 인형 20종을 GATHER_ITEMS에 등록해 가방·선물·편지 동봉을 그대로 씁니다.
     · plush: true — 2027-01-02(?v=20270102e)부터 잡화점 [팔기]에서 등급별 고정가(일반 150 · 귀함 250 · 희귀 400코인)로 팔 수 있어요.
       단, 집에 가구로 놓아 둔 인형은 빼고 미배치 여분만(plushSellRemaining = furnOwnedTotal - myHousesPlacedCount) 팔 수 있고,
       '가방 전부 팔기'와 시세표(secret)에는 올리지 않습니다. 가격은 PLUSHIES의 sell 값(고정가)입니다.
     · 집에는 FURNITURE의 1×1 가구(plush_*)로도 등록되어 [🪑 가구 배치]에서 놓을 수 있어요. */
  (window.PLUSHIES || []).forEach(function (p) {
    window.GATHER_ITEMS[p.id] = {
      name: p.name + ' 인형', price: (p.sell || p.price), fixed: true, secret: true, plush: true, rarity: p.rarity,
      desc: p.desc,
      hint: '🧸 인형뽑기 가게'
    };
  });

  /* ------------------------------------------------------------ 🔨 보석 세공 작업대 (2026-12-31 ?v=20261231b)
     · 광산화석존(museum_mine)의 보석 세공 작업대에서 깊은 광산 원석(ORES 20종)으로 보석 장식을 만듭니다.
     · rarity: normal 성공 80% · rare 성공 55% · legend 성공 35% (🌶️ 중맛 · 사용자 확정)
     · 성공: 필요 원석 전부 + 세공비 코인 차감 → 아이템 지급
     · 실패: 필요 원석 중 1개만 소멸 + 세공비 코인 차감 + 위로금 조약돌 코인(15~30) 지급 (나머지 원석 보존)
     · 레시피(needs·fee)는 서버 src/worker.js GEM_RECIPES와 같은 값이어야 합니다 — 판정은 서버(onGemCraft)가 합니다. */
  window.GEM_RARITY = {
    normal: { label: '일반', chance: 80, color: '#6f8a4e', bg: '#eaf2dc', line: '#b9cf98' },
    rare:   { label: '희귀', chance: 55, color: '#3f6fae', bg: '#e2ecfa', line: '#a9c4e8' },
    legend: { label: '전설', chance: 35, color: '#b47a1e', bg: '#fbeccb', line: '#e2c067' }
  };
  window.GEM_CRAFT_GROUPS = [
    { id: 'all', name: '전체', emoji: '🔨' },
    { id: 'furniture', name: '집 장식', emoji: '🪑' },
    { id: 'good', name: '공예품', emoji: '🎁' },
    { id: 'legend', name: '전설 한정', emoji: '👑' }
  ];
  window.GEM_RECIPES = {
    /* ① 집 꾸미기 장식 가구 5종 */
    gem_amethyst_lamp:   { needs: [{ id: 'ore_amethyst', n: 1 }, { id: 'ore_quartz', n: 1 }], fee: 200 },
    gem_crystal_vase:    { needs: [{ id: 'ore_quartz', n: 2 }], fee: 150 },
    gem_gold_mirror:     { needs: [{ id: 'ore_gold', n: 1 }, { id: 'ore_silver', n: 1 }, { id: 'ore_quartz', n: 1 }], fee: 450 },
    gem_star_jewelbox:   { needs: [{ id: 'ore_lapis', n: 1 }, { id: 'ore_topaz', n: 1 }, { id: 'ore_obsidian', n: 1 }], fee: 480 },
    gem_rock_cluster:    { needs: [{ id: 'ore_amethyst', n: 2 }, { id: 'ore_granite', n: 1 }], fee: 420 },
    /* ② 선물·고가 판매용 공예품 4종 */
    gem_ruby_ring:       { needs: [{ id: 'ore_ruby', n: 1 }, { id: 'ore_gold', n: 1 }, { id: 'ore_silver', n: 1 }], fee: 520 },
    gem_emerald_necklace:{ needs: [{ id: 'ore_emerald', n: 1 }, { id: 'ore_silver', n: 1 }, { id: 'ore_quartz', n: 1 }], fee: 520 },
    gem_sapphire_brooch: { needs: [{ id: 'ore_lapis', n: 1 }, { id: 'ore_opal', n: 1 }, { id: 'ore_gold', n: 1 }], fee: 560 },
    gem_mini_crown:      { needs: [{ id: 'ore_gold', n: 1 }, { id: 'ore_ruby', n: 1 }, { id: 'ore_diamond', n: 1 }], fee: 900 },
    /* ③ 전설 원석 한정 스페셜 3종 */
    gem_moon_orb:        { needs: [{ id: 'ore_diamond', n: 1 }, { id: 'ore_opal', n: 1 }, { id: 'ore_silver', n: 1 }], fee: 900 },
    gem_rainbow_mobile:  { needs: [{ id: 'ore_emerald', n: 1 }, { id: 'ore_opal', n: 1 }, { id: 'ore_topaz', n: 1 }], fee: 950 },
    gem_legend_trophy:   { needs: [{ id: 'ore_diamond', n: 1 }, { id: 'ore_gold', n: 1 }, { id: 'ore_ruby', n: 1 }], fee: 1000 }
  };

  /* ------------------------------------------------------------ 💎 보석 감정사 (2026-12-31 ?v=20261231d)
     · 광산화석존 베이지 구역 위쪽 감정 카운터의 「보석 감정사」 NPC가 쓰는 표입니다.
     · GEM_APPRAISE_SELL : 가방의 보석 공예품 4종을 감정사가 사 가는 값 — 잡화점가 +15% (900→1,035 · 940→1,081 · 980→1,127 · 2,400→2,760).
       서버 src/worker.js GEM_APPRAISE_SELL과 같은 값이고, 판매 판정은 서버 권위(gem_sell → gem_sell_ok)입니다.
     · GEM_APPRAISE_INFO : 광물 20종·공예품 4종의 감정 한 마디 — 빛깔(look) · 감정 한 줄(grade) · 재치 있는 한 마디(say).
       감정은 무료·무제한 재미용이고, 밸런스(판매가·확률)에는 영향을 주지 않습니다. */
  window.GEM_APPRAISE_PREMIUM = 1.15;
  window.GEM_APPRAISE_SELL = {
    gem_ruby_ring: 1035,
    gem_emerald_necklace: 1081,
    gem_sapphire_brooch: 1127,
    gem_mini_crown: 2760
  };
  window.GEM_APPRAISE_INFO = {
    /* 🟢 일반 광물 6종 */
    ore_pebble:   { look: '흙빛 도는 동근 회색', grade: '평범한 돌멩이', say: '흠… 그냥 동글동글한 돌이네요. 그래도 오래 물길에 닳은 결이 참 순해요.' },
    ore_coal:     { look: '숯빛 검정', grade: '숯 한 덩이', say: '손끝 좀 보세요, 벌써 검어졌잖아요? 수고 많으셨어요.' },
    ore_granite:  { look: '알록달록 반점', grade: '단단한 돌', say: '알맹이가 또박또박 박혔네요. 갈고 닦으면 제법 쓸 만해져요.' },
    ore_copper:   { look: '주황빛 결', grade: '구리 원석', say: '주황빛이 얼굴을 살짝 비추네요. 녹여 두면 더 고운 빛이 나요.' },
    ore_iron:     { look: '은회색 금속 조각', grade: '묵직한 돌', say: '무게감이 묵직한 게 믿음직스러워요. 테두리·받침에 좋아요.' },
    ore_limestone: { look: '크림빛 켜', grade: '층층이 쌓인 돌', say: '베이지 결이 우리 구역 바닥이랑 참 잘 어울리네요.' },
    /* 🔵 고급 광물 6종 */
    ore_quartz:   { look: '푸른빛 도는 맑은 유리', grade: '맑은 수정', say: '빛을 대면 유리처럼 맑게 통과하네요. 꽃병이나 무드등에 딱이에요.' },
    ore_silver:   { look: '하얀 은빛 덩이', grade: '은 원석', say: '흰빛이 콕콕 박힌 걸 보니 반지·목걸이의 든든한 테가 될 거예요.' },
    ore_pyrite:   { look: '찬란한 금빛', grade: '바보의 금', say: '금인 척하는 교활한 녀석이죠. 그래도 반짝임만큼은 일품이에요.' },
    ore_obsidian: { look: '검보랏빛 유리', grade: '화산의 유리', say: '매끈하게 갈라진 결이 멋져요. 보석함에 넣으면 밤하늘 같을 거예요.' },
    ore_amber:    { look: '주황빛 호박', grade: '빛이 고인 돌', say: '안에 빛이 고여 있네요. 따뜻한 무드등에 참 잘 어울려요.' },
    ore_jade:     { look: '은은한 초록', grade: '차분한 옥', say: '두고 보니 마음이 차분해지는 초록이에요. 목걸이로 엮어 주고 싶네요.' },
    /* 🟣 희귀 광물 5종 */
    ore_gold:     { look: '노란 금빛 덩이', grade: '금 원석', say: '어두운 돌 틈에 금빛이! 거울 테두리나 왕관에 딱이에요.' },
    ore_amethyst: { look: '보랏빛 뾰족 수정', grade: '자수정', say: '뾰족뾰족 잘 자랐네요. 무드등이나 원석 클러스터로 빚으면 예쁠 거예요.' },
    ore_topaz:    { look: '햇살 같은 노랑', grade: '토파즈', say: '햇살을 머금은 노랑이에요. 보석함이나 모빌에 넣으면 환해져요.' },
    ore_lapis:    { look: '깊은 파랑에 금빛 별', grade: '청금석', say: '파란 바탕에 금빛 별이 박혔어요. 브로치나 보석함에 잘 어울려요.' },
    ore_opal:     { look: '분홍·하늘빛 무지개', grade: '오팔', say: '각도마다 색이 바뀌네요, 참 변덕스러운 보석이죠. 브로치나 오르골에 딱이에요.' },
    /* 🟡 전설 광물 3종 */
    ore_ruby:     { look: '심장 같은 진홍빛', grade: '전설의 루비', say: '심장이 두근거리는 진홍빛이에요! 반지나 왕관, 트로피에 꼭 넣어 보세요.' },
    ore_emerald:  { look: '새잎처럼 맑은 초록', grade: '전설의 에메랄드', say: '초록빛이 깊게 울려요. 목걸이나 무지개 프리즘 모빌이 잘 어울려요.' },
    ore_diamond:  { look: '눈부신 무색의 번쩍임', grade: '전설의 다이아몬드', say: '눈이 부실 만큼 번쩍이네요! 왕관이나 달빛 오르골 같은 일품에 써야죠.' },
    /* 🎁 보석 공예품 4종 */
    gem_ruby_ring:        { look: '진홍빛 루비 + 금테', grade: '감정 보증된 세공품', say: '테두리 마감이 야무지네요. 잡화점보다 15% 더 쳐 드릴게요!' },
    gem_emerald_necklace: { look: '새잎빛 에메랄드 + 은사슬', grade: '감정 보증된 세공품', say: '사슬 결이 고와요. 목선을 따라 초록빛이 맑게 흐르겠어요.' },
    gem_sapphire_brooch:  { look: '파랑·분홍이 겹친 빛', grade: '감정 보증된 세공품', say: '청금석과 오팔이 겹쳐 신비롭네요. 옷깃에 달면 단정해 보여요.' },
    gem_mini_crown:       { look: '금빛 + 루비·다이아', grade: '감정 보증된 걸작', say: '이건 마을에 하나뿐이겠는걸요. 제값은커녕 프리미엄을 얹어 드려야겠어요!' }
  };


  /* ------------------------------------------------------------ 물고기 10종 */
  // weight : 잡힐 빈도(합 100 기준) — 일반이 흔하고 전설은 아주 드물게
  //   💛 2026-12-31(?v=20261231a): 12-30r 매운맛(전설 0.5%)을 원래대로 원복 — 전설 1.5% (일반 68 · 고급 23 · 희귀 7.5 · 전설 1.5 = 합 100)
  // waitMin·waitMax : 찌를 던진 뒤 물고기가 물기까지 기다리는 시간(ms)
  window.FISH_RARITY = {
    common: { label: '일반', color: '#6f8a9a', weight: 68, waitMin: 10000, waitMax: 13000 },
    uncommon: { label: '고급', color: '#4f8f56', weight: 23, waitMin: 14000, waitMax: 18000 },
    rare: { label: '희귀', color: '#8a5fc0', weight: 7.5, waitMin: 19000, waitMax: 24000 },
    legend: { label: '전설', color: '#c9922f', weight: 1.5, waitMin: 26000, waitMax: 32000 }
  };

  /* ------------------------------------------------------------ 🦋 곤충 희귀도 (2026-12-27) */
  // 곤충 15종의 이름·가격·서식지는 items.js의 window.BUGS에 있습니다.
  //   weight  : 새 곤충이 나타날 때 뽑히는 확률(%) — 일반 55 · 고급 30 · 희귀 13 · 전설 2 (합 100 · 💛 2026-12-31 ?v=20261231a 원복)
  //   regenMs : 한 마리가 잡히거나 떠난 뒤 그 등급이 다시 나타나기까지 기다리는 시간 (전설 15분)
  //   maxAlive: 그 등급이 마을에 동시에 떠 있을 수 있는 최대 마리 수 (희귀 2 · 전설 1 · 전체는 BUG_MAX_ALIVE=8)
  //   lifeMs  : 한 마리가 나타나 머무는 시간 — 지나면 저절로 떠나요
  //   flee    : 'rarely'(거의 안 도망) · 'sometimes'(뛰면 가끔 도망 — 바게트 효과로 빨리 걸을 때) · 'always'(뛰어가면 도망)
  window.BUG_RARITY = {
    common:   { label: '일반', color: '#4f8f56', weight: 55, regenMs: 60 * 1000,  maxAlive: 4, lifeMs: 90 * 1000,  flee: 'rarely' },
    uncommon: { label: '고급', color: '#3f7fb0', weight: 30, regenMs: 120 * 1000, maxAlive: 3, lifeMs: 120 * 1000, flee: 'sometimes' },
    rare:     { label: '희귀', color: '#8a5fc0', weight: 13, regenMs: 300 * 1000, maxAlive: 2, lifeMs: 180 * 1000, flee: 'always' },
    legend:   { label: '전설', color: '#c9922f', weight: 2,  regenMs: 900 * 1000, maxAlive: 1, lifeMs: 300 * 1000, flee: 'always' }
  };
  window.BUG_MAX_ALIVE = 8;
  window.BUG_RARITY_ORDER = ['common', 'uncommon', 'rare', 'legend'];

  /* ------------------------------------------------------------ ⛏️ 광물 희귀도 (2026-12-29 ?v=20261229b) */
  // 광물 20종의 이름·가격·설명은 items.js의 window.ORES에 있습니다.
  //   weight : 광맥을 캤을 때 뽑히는 등급 확률(%) — 일반 65 · 고급 26 · 희귀 8 · 전설 1 (합 100 · 💛 2026-12-31 ?v=20261231a 원복)
  //   regenMs: 캔 광맥이 다시 광석을 품기까지 기다리는 시간 (45~60초 사이 무작위 · 기본값 50초)
  //   · src/worker.js MINE_ORE_WEIGHTS·game.js rollOre와 같은 값이어야 합니다
  window.ORE_RARITY = {
    common:   { label: '일반', color: '#6f8a9a', weight: 65 },
    uncommon: { label: '고급', color: '#3f7fb0', weight: 26 },
    rare:     { label: '희귀', color: '#8a5fc0', weight: 8 },
    legend:   { label: '전설', color: '#c9922f', weight: 1 }
  };
  window.ORE_RARITY_ORDER = ['common', 'uncommon', 'rare', 'legend'];
  window.ORE_REGEN_MS = 50 * 1000;
  window.ORE_REGEN_MIN = 45 * 1000;
  window.ORE_REGEN_MAX = 60 * 1000;

  /* ------------------------------------------------------------ 🦴 공룡 화석 (2026-12-30 ?v=20261230k) */
  // 공룡 10종·부위 20개 이름/가격은 items.js의 window.FOSSILS·window.FOSSIL_PARTS에 있습니다.
  //   weight : 부위를 뽑을 때 등급 확률(%) — 흔함 55.12(각 6.89×8) · 보통 27.58(각 3.94×7) · 희귀 10.80(3.85·3.85·3.10) · 극악 핵심 6.5(두개골 4.0·시그니처 2.5) = 합 100
  //   · 🎯 2027-01-02 둘리 시그니처 1/1000 — 두개골 0.2%→4.0% · 시그니처 0.1%→2.5% (나머지 18부위는 기존 비율 유지 비례 축소)
  //   · src/worker.js FOSSIL_RARITY·FOSSIL_PARTS·game.js rollFossilPart 와 같은 값이어야 합니다
  window.FOSSIL_RARITY = {
    common:   { label: '흔함', color: '#8a8f7a', weight: 55.12 },
    uncommon: { label: '보통', color: '#4f8f56', weight: 27.58 },
    rare:     { label: '희귀', color: '#8a5fc0', weight: 10.8 },
    epic:     { label: '극악 핵심', color: '#d98a1f', weight: 6.5 }
  };
  window.FOSSIL_RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic'];
  // 층별 정보 — 필요 타격 수(1층 3타 · 2층 5타 · 3층 7타, 3층에서 둘리사우르스/두개골/시그니처는 8타) · 흙먼지 색
  window.FOSSIL_LAYERS = {
    1: { name: '황토 흙층', short: '1층 황토', color: '#c9974a', dark: '#8f6428', light: '#e7c584',
      dust: ['#d8a95c', '#b9833c', '#e7c584', '#8f6428'], hits: 3,
      dinos: { trike: 35, stego: 35, anky: 30 } },
    2: { name: '붉은 사암층', short: '2층 사암', color: '#b4553c', dark: '#7d3322', light: '#e09070',
      dust: ['#c76a4c', '#9a4532', '#e09070', '#7d3322'], hits: 5,
      dinos: { brachio: 30, raptor: 30, ptera: 22, mosa: 18 } },
    3: { name: '깊은 청회 암반층', short: '3층 암반', color: '#4a5d72', dark: '#2b3848', light: '#8ea3b8',
      dust: ['#5d7188', '#3a4a5e', '#8ea3b8', '#25303e'], hits: 7,
      dinos: { trex: 45, spino: 45, dooly: 10 } }
  };
  window.FOSSIL_REGEN_MIN = 45 * 1000;
  window.FOSSIL_REGEN_MAX = 60 * 1000;
  // 3층에서 이 부위/공룡이 나오면 8타(더 묵직하게) — 2026-12-30 추가 지시
  window.FOSSIL_HEAVY_HITS = 8;

  /* ------------------------------------------------------------ 🐚 일반 지층화석 20종 (2026-12-30 ?v=20261230p) */
  // 화석 20종의 이름·가격·설명은 items.js의 window.STRATA_FOSSILS에 있습니다.
  //   STRATA_FOSSIL_DROP_CHANCE(%): fossil 노드를 막타로 깼을 때 공룡 조각 대신 지층화석이 나올 확률(60%) — 서버(worker.js)가 단일 원본
  //   STRATA_LAYERS[layer].weights: 그 층에서 지층화석이 나올 때 종별 가중치(층마다 합 100)
  //   · 필요 타격 수는 그 층의 공룡 조각과 같고(1층 3타 · 2층 5타 · 3층 7타), 3층의 전설(운석 파편·신비한 알)만 8타
  //   · src/worker.js STRATA_FOSSIL_RARITY·STRATA_FOSSIL_DROP_CHANCE·STRATA_LAYER_WEIGHTS 와 같은 값이어야 합니다
  window.STRATA_FOSSIL_RARITY = {
    common:   { label: '흔함', color: '#8a8f7a' },
    uncommon: { label: '보통', color: '#4f8f56' },
    rare:     { label: '희귀', color: '#8a5fc0' },
    legend:   { label: '전설', color: '#c9922f' }
  };
  window.STRATA_FOSSIL_RARITY_ORDER = ['common', 'uncommon', 'rare', 'legend'];
  window.STRATA_FOSSIL_DROP_CHANCE = 60;
  window.STRATA_LAYERS = {
    1: { name: '황토 흙층', short: '1층 황토', color: '#c9974a', dark: '#8f6428', light: '#e7c584',
      weights: { sf_fern: 20, sf_shell: 20, sf_snail: 16, sf_leaf: 16, sf_insect_track: 14, sf_minifish: 8, sf_mammoth: 6 } },
    2: { name: '붉은 사암층', short: '2층 사암', color: '#b4553c', dark: '#7d3322', light: '#e09070',
      weights: { sf_conch: 22, sf_starfish: 18, sf_dragonfly: 16, sf_ammonite: 16, sf_coral: 12, sf_dinotrack: 10, sf_amber_mosquito: 6 } },
    3: { name: '깊은 청회 암반층', short: '3층 암반', color: '#4a5d72', dark: '#2b3848', light: '#8ea3b8',
      weights: { sf_crinoid: 28, sf_sharktooth: 22, sf_trilobite: 22, sf_giant_ammonite: 16, sf_meteorite: 7, sf_mystery_egg: 5 } }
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
      desc: '어떤 날에만 모습을 드러낸다는 황금빛 잉어. 만나면 행운이 온대요.' },

    /* 🏞️ 새 호수(민물) 물고기 10종 (2026-12-28 ?v=20261228d) — 연못 낚시터. 기존 10종 뒤에 이어 붙여 도감·수족관에서 민물 20종이 나란히 놓입니다 */
    { id: 'killifish', name: '송사리', rarity: 'common', price: 20,
      desc: '손끝만 한 연못의 말썽꾸러기. 그림자만 드리워도 물풀 사이로 쏙 숨어요.' },
    { id: 'stone_moroko', name: '돌고기', rarity: 'common', price: 24,
      desc: '바닥에 배를 붙이고 돌 틈을 부지런히 오가는 구릿빛 물고기. 수염이 까슬까슬해요.' },
    { id: 'fat_minnow', name: '버들치', rarity: 'common', price: 26,
      desc: '맑은 시냇물 위를 잽싸게 오가요. 버들잎처럼 가느다란 은빛 몸이 물결에 번쩍여요.' },
    { id: 'snakehead', name: '가물치', rarity: 'common', price: 32,
      desc: '연못의 대장님. 넓은 입과 초록 얼룩무늬로 물풀 속에 딱 숨어 있어요.' },
    { id: 'goldfish', name: '금붕어', rarity: 'uncommon', price: 45,
      desc: '동그란 눈에 주홍빛 치렁치렁 꼬리. 어항이 아니라 연못에서 만났네요!' },
    { id: 'eel', name: '장어', rarity: 'uncommon', price: 52,
      desc: '뱀처럼 길쭉한 몸으로 진흙 속을 미끄러져요. 잡고 나면 왜 미끄러워지는지 알게 돼요.' },
    { id: 'mandarin', name: '쏘가리', rarity: 'uncommon', price: 58,
      desc: '등에 짙은 세로무늬가 멋진 연못의 사냥꾼. 큰 입을 벌리면 위압감이 느껴져요.' },
    { id: 'softshell', name: '자라', rarity: 'rare', price: 85,
      desc: '등딱지가 아니라 부드러운 가죽 같은 등! 연못 바닥에서 목을 길게 빼고 있어요.' },
    { id: 'salmon', name: '연어', rarity: 'rare', price: 98,
      desc: '산천을 거슬러 오르는 힘센 물고기. 복숭아빛 옆줄이 물속에서 선명해요.' },
    { id: 'arowana', name: '아로와나', rarity: 'legend', price: 160,
      desc: '은빛·홍금빛 비늘이 물빛을 머금은 전설의 물고기. 수면 가까이 유유히 떠올라요.' },

    /* 🌊 바다 물고기 10종 — 남쪽 해변 낚시터에서만 잡힙니다 (hab: 'sea') */
    { id: 'sardine', name: '정어리', rarity: 'common', price: 24, hab: 'sea',
      desc: '떼를 지어 반짝이는 은빛 물고기. 파도 밑에서 세상이 소란해져요.' },
    { id: 'mackerel', name: '고등어', rarity: 'common', price: 26, hab: 'sea',
      desc: '등에 물결 무늬가 줄줄이. 회로 떠도, 구워도 맛있는 바다의 얼굴.' },
    { id: 'squid', name: '오징어', rarity: 'common', price: 28, hab: 'sea',
      desc: '눈이 동그랗고 다리가 열 개. 물에서 나오면 깜빡깜빡 색이 변해요.' },
    { id: 'anchovy', name: '멸치', rarity: 'common', price: 20, hab: 'sea',
      desc: '손끝만 한 자잘한 은빛. 말려 두면 국물이 깊어지는 물고기.' },
    { id: 'bream', name: '도미', rarity: 'uncommon', price: 46, hab: 'sea',
      desc: '분홍빛 몸에 작은 점. 잔칫상에 오르던 바다의 귀한 손님.' },
    { id: 'rockfish', name: '우럭', rarity: 'uncommon', price: 50, hab: 'sea',
      desc: '바위 틈에 숨어 지내는 얼룩무늬 물고기. 입이 크고 힘이 세요.' },
    { id: 'seahorse', name: '해마', rarity: 'uncommon', price: 58, hab: 'sea',
      desc: '꼬리를 말고 파도에 몸을 맡긴 해마. 보는 것만으로 신기해요.' },
    { id: 'tuna', name: '참치', rarity: 'rare', price: 88, hab: 'sea',
      desc: '멀리 바다를 가로지르는 큰 물고기. 몸이 은빛으로 번쩍여요.' },
    { id: 'sunfish', name: '개복치', rarity: 'rare', price: 100, hab: 'sea',
      desc: '둥글넓적한 몸으로 파도 위에 눕듯 떠 있어요. 눈이 참 말똥말똥.' },
    { id: 'swordfish', name: '황새치', rarity: 'legend', price: 165, hab: 'sea',
      desc: '긴 부리로 물길을 가르는 바다의 왕. 만나면 사연이 생길지도 물라요.' },

    /* 🌊 새 바다 물고기 10종 (2026-12-28 ?v=20261228d) — 남쪽 해변 바다 낚시터 */
    { id: 'saury', name: '꽁치', rarity: 'common', price: 22, hab: 'sea',
      desc: '은빛 칼처럼 가로로 길쭉한 바다 물고기. 무리 지어 물살을 가를 때 물빛이 번쩍여요.' },
    { id: 'goby', name: '망둥어', rarity: 'common', price: 25, hab: 'sea',
      desc: '모래 위를 팔딱팔딱 뛰어다녀요. 볼록 올라온 눈이 참 영리하게 생겼어요.' },
    { id: 'gizzard_shad', name: '전어', rarity: 'common', price: 27, hab: 'sea',
      desc: '봄이면 바다에서 놀러 오는 은빛 손님. 뼈까지 오도독 씹히는 게 별미래요.' },
    { id: 'octopus', name: '문어', rarity: 'common', price: 32, hab: 'sea',
      desc: '긴 다리를 쭉쭉 뻗어 바위 사이를 미끄러져요. 머리도 좋아서 도망칠 줄 안다죠.' },
    { id: 'clownfish', name: '흰동가리', rarity: 'uncommon', price: 44, hab: 'sea',
      desc: '주황빛 몸에 하얀 줄무늬 세 개. 말미잘 속에 살아서 바다의 광대라고 불려요.' },
    { id: 'blue_crab', name: '꽃게', rarity: 'uncommon', price: 50, hab: 'sea',
      desc: '집게발을 번쩍 든 파란 등딱지 꽃게. 모래 속에 콕 박혀 있다가 불쑥 나와요.' },
    { id: 'puffer', name: '복어', rarity: 'uncommon', price: 56, hab: 'sea',
      desc: '무서우면 물을 잔뜩 머금어 풍선처럼 부풀어요. 둥글둥글 눈이 귀여워요.' },
    { id: 'stingray', name: '가오리', rarity: 'rare', price: 86, hab: 'sea',
      desc: '넓적한 날개를 퍼덕이며 모래 위를 미끄러지듯 날아요. 꼬리에 조심!' },
    { id: 'sea_turtle', name: '바다거북', rarity: 'rare', price: 95, hab: 'sea',
      desc: '초록 등딱지를 지고 산호 숲 사이를 느릿느릿 오가요. 오래오래 사는 바다의 어르신.' },
    { id: 'coelacanth', name: '실러캔스', rarity: 'legend', price: 175, hab: 'sea',
      desc: '수억 년 전 모습 그대로라는 살아 있는 화석. 푸른 비늘이 어둠 속에서 은은히 빛나요.' }
  ];

  /* ------------------------------------------------------------ 가구 58종 */
  // w, h : 방에서 차지하는 타일 칸 수 (flat 이면 그 위를 걸어다닐 수 있음)
  // 어느 가구든 네 방향(rot 0~3)으로 돌려 놓을 수 있고, 산 만큼 여러 개 놓을 수 있습니다.
  window.FURNITURE = {
    // 🪑 공방 쇼룸 가구 — 공방 가구점 쇼룸에 놓인 그대로 실제 판매 가구가 되었어요 (2026-12-18)
    show_bed: { id: 'show_bed', name: '원목 살대 침대', price: 300, w: 3, h: 3, flat: false, sit: 'lie',
      desc: '세로 살대 머리판에 크림색 매트리스, 베개 두 개, 세이지색 퀼트 이불과 테라코타 담요를 얹은 원목 침대. 앞에서 [🛏️ 눕기]로 누워 보세요.' },
    show_night: { id: 'show_night', name: '원목 협탁', price: 90, w: 1, h: 1, flat: false,
      desc: '작은 서랍 하나 달린 원목 협탁. 꽃병과 책 두 권을 올려 두었어요. 침대 옆에 두기 좋아요.' },
    show_table: { id: 'show_table', name: '원목 식탁', price: 210, w: 3, h: 1, flat: false,
      desc: '넓은 원목 상판에 크림색 러너, 접시 두 개와 가운데 꽃병을 차린 식탁. 의자를 곁들여 놓으면 온 가족이 둘러앉기 좋아요.' },
    show_chair: { id: 'show_chair', name: '원목 방석 의자', price: 80, w: 1, h: 1, flat: false, sit: 'sit',
      desc: '속을 뚫은 등받이 살에 크림색 방석을 얹은 원목 의자. 앞에서 [🪑 앉기]로 앉아요.' },
    show_shelf: { id: 'show_shelf', name: '원목 3단 책장', price: 190, w: 2, h: 1, flat: false,
      desc: '원목 세 칸에 수납 상자와 책, 화분을 정돈해 놓은 책장. 쇼룸의 책장 그대로예요.' },
    show_rug_apricot: { id: 'show_rug_apricot', name: '살구빛 패턴 러그', price: 170, w: 4, h: 2, flat: true,
      desc: '따뜻한 살구빛 바탕에 다이아몬드 무늬와 술을 단 사각 러그. 위를 걸어 다닐 수 있어요.' },
    show_rug_sage: { id: 'show_rug_sage', name: '세이지 패턴 러그', price: 170, w: 4, h: 2, flat: true,
      desc: '차분한 세이지빛 바탕에 다이아몬드 무늬와 술을 단 사각 러그. 위를 걸어 다닐 수 있어요.' },
    show_rug_runner: { id: 'show_rug_runner', name: '복도용 긴 러그', price: 130, w: 1, h: 4, flat: true,
      desc: '입구에서 방 안쪽까지 길게 이어지는 복도 러그. 가운데 다이아몬드 무늬가 이어져요. 돌려서 가로로도 깔 수 있어요.' },
    bed: { id: 'bed', name: '아늑한 침대', price: 150, w: 2, h: 2, flat: false, sit: 'lie',
      desc: '폭신한 이불과 베개 두 개. 두 사람이 나란히 누워도 넉넉한 더블 침대. 앞에서 [🛏️ 눕기]로 누워 보세요.' },
    sofa: { id: 'sofa', name: '폭신한 소파', price: 180, w: 2, h: 1, flat: false, sit: 'sit',
      desc: '앉으면 몸이 푹. 앞에서 [🪑 앉기]로 앉아 쉬어요.' },
    // 🛋️ 포근한 소파·반려동물 집·오디오·벽난로·피아노·욕실 세트 13종 (2026-12-20)
    plush_sofa: { id: 'plush_sofa', name: '포근한 구름 소파', price: 300, w: 3, h: 1, flat: false, sit: 'sit',
      desc: '구름처럼 폭신한 쿠션 세 칸과 둥근 팔걸이를 얹은 패브릭 카우치 소파. 앞에서 [🪑 앉기]로 앉아 쉬어요.' },
    cat_tower: { id: 'cat_tower', name: '원목 캣타워', price: 220, w: 1, h: 2, flat: false, petHouse: true,
      desc: '기둥과 해먹, 숨숨집, 작은 고양이까지 올라간 원목 캣타워. 창가에 두면 좋아요. 🐾 반려동물을 배정해 이 층에서 머물게 할 수 있어요.' },
    dog_house: { id: 'dog_house', name: '아늑한 강아지집', price: 160, w: 1, h: 1, flat: false, petHouse: true,
      desc: '빨간 지붕이 있는 나무 강아지집. 입구에 앉은 강아지가 반겨 줘요. 🐾 반려동물을 배정해 이 층에서 머물게 할 수 있어요.' },
    hamster_cage: { id: 'hamster_cage', name: '햄스터 하우스', price: 140, w: 1, h: 1, flat: false, petHouse: true,
      desc: '투명 케이지 안에 챗바퀴와 작은 햄스터가 살고 있는 아늑한 하우스. 🐾 반려동물을 배정해 이 층에서 머물게 할 수 있어요.' },
    rabbit_hutch: { id: 'rabbit_hutch', name: '토끼 하우스', price: 180, w: 2, h: 1, flat: false, petHouse: true,
      desc: '울타리와 건초, 작은 흰 토끼가 함께 사는 아기자기한 토끼집. 🐾 반려동물을 배정해 이 층에서 머물게 할 수 있어요.' },
    retro_audio: { id: 'retro_audio', name: '빈티지 오디오', price: 240, w: 2, h: 1, flat: false,
      desc: '우드 턴테이블과 스피커 두 개를 나란히 올린 따뜻한 빈티지 오디오 세트.' },
    fireplace: { id: 'fireplace', name: '벽난로', price: 260, w: 2, h: 1, flat: false,
      desc: '붉은 벽돌 아치 안에서 장작불이 타닥타닥 타오르는 따뜻한 벽난로.' },
    upright_piano: { id: 'upright_piano', name: '업라이트 피아노', price: 320, w: 2, h: 1, flat: false,
      desc: '악보와 건반이 반짝이는 원목 업라이트 피아노와 포근한 의자.' },
    giant_teddy: { id: 'giant_teddy', name: '커다란 곰인형', price: 150, w: 1, h: 1, flat: false,
      desc: '리본을 목에 두른 포근한 대형 곰인형. 방 한쪽에 앉혀 두면 마음이 놓여요.' },
    ceramic_bathtub: { id: 'ceramic_bathtub', name: '하얀 세라믹 욕조', price: 240, w: 2, h: 1, flat: false,
      desc: '거품과 따뜻한 물이 가득한 하얀 세라믹 욕조. 금빛 수전이 포인트예요.' },
    bathroom_sink: { id: 'bathroom_sink', name: '세면대', price: 160, w: 1, h: 1, flat: false,
      desc: '동그란 거울과 하얀 세면 볼이 함께 있는 깔끔한 욕실 세면대.' },
    toilet: { id: 'toilet', name: '양변기', price: 130, w: 1, h: 1, flat: false,
      desc: '새하얗고 반짝이는 깔끔한 도기 양변기.' },
    partition_wall: { id: 'partition_wall', name: '인테리어 가벽', price: 110, w: 2, h: 1, flat: false, boundary: true,
      desc: '바닥 칸을 차지하지 않고 타일 경계선 위에 얇게 서는 원목 상판 가벽. 양옆에 침대·소파를 딱 붙일 수 있고, 돌려서 가로·세로로 세워 공간을 나눠요. 사람은 통과하지 못해요.' },
    table: { id: 'table', name: '원목 테이블', price: 100, w: 2, h: 1, flat: false,
      desc: '나무 결이 살아 있는 작은 탁자. 차 한 잔 두기 좋아요.' },
    plant: { id: 'plant', name: '초록 화분', price: 60, w: 1, h: 1, flat: false,
      desc: '방 구석에 두면 초록 기운이 돌아요.' },
    // 🛋️ 1·2·3층 집에 기본으로 놓여 있던 바닥 가구 — 이제 집 주인이 옮기거나 치울 수 있고, 공방에서 더 살 수도 있어요 (2026-12-19)
    lamp_floor: { id: 'lamp_floor', name: '스탠드 조명', price: 90, w: 1, h: 1, flat: false,
      desc: '따뜻한 크림색 갓을 단 원목 스탠드 조명. 방 구석에 두면 포근한 빛이 돌아요.' },
    pot: { id: 'pot', name: '도자기 화분', price: 70, w: 1, h: 1, flat: false,
      desc: '작은 꽃이 핀 도자기 화분. 창가나 방 한쪽에 두기 좋아요.' },
    shelf: { id: 'shelf', name: '작은 책장', price: 170, w: 2, h: 1, flat: false,
      desc: '네 칸 선반에 알록달록한 책이 꽂힌 아담한 책장. 다락방에 잘 어울려요.' },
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
      desc: '집에 놓고 물건을 맡겨 두는 나무 상자 · 45칸' },
    // ☀️ 빛의 횃대(둥지) — 빛 올빼미 입양 선물 전용. 공방 가구점에서는 팔지 않습니다(secret)
    light_perch: { id: 'light_perch', name: '빛의 횃대(둥지)', price: 0, w: 1, h: 2, flat: false, petHouse: true, secret: true,
      desc: '햇살 같은 볏짚 둥지가 포근히 얹힌 나무 횃대. 빛 올빼미가 앉아 쉽니다. 🐾 반려동물을 배정해 이 층에서 머물게 할 수 있어요.' },

    // ✨ 신규 예쁜 가구 15종 (2026-12-28 ?v=20261228h) — 감성 거실·휴식 / 포근 침실·서재 / 힐링 카페·정원
    rattan_round_table: { id: 'rattan_round_table', name: '원형 라탄 테이블', price: 220, w: 2, h: 2, flat: false,
      desc: '두툼한 라탄 림을 둘러 엮은 둥근 테이블. 머그컵과 새싹 화분, 쿠키 접시를 올려 두었어요.' },
    arch_mirror: { id: 'arch_mirror', name: '아치형 전신 거울', price: 280, w: 1, h: 1, flat: false,
      desc: '아치형 원목 프레임에 하늘빛 거울을 끼운 전신 거울. 꼭대기에 작은 분홍 리본이 달려 있어요.' },
    rocking_armchair: { id: 'rocking_armchair', name: '흔들 안락의자', price: 340, w: 2, h: 1, flat: false, sit: 'sit',
      desc: '캐러멜 원목 팔걸이에 테라코타 방석을 얹고 굽은 흔들 받침을 단 안락의자. 앞에서 [🪑 앉기]로 흔들흔들 쉬어요.' },
    vintage_turntable: { id: 'vintage_turntable', name: '빈티지 LP 턴테이블', price: 360, w: 2, h: 1, flat: false,
      desc: '월넛 캐비닛 위 검은 LP와 은색 톤암, 황동 손잡이가 반짝이는 빈티지 턴테이블. 옆에는 레코드 재킷이 기대어 있어요.' },
    mini_aquarium: { id: 'mini_aquarium', name: '분수대 미니 어항', price: 420, w: 2, h: 1, flat: false,
      desc: '원목 받침 위 유리 수조 안에 모래와 수초, 작은 분수대가 있는 미니 어항. 물고기 두 마리가 살랑살랑 헤엄쳐요.' },
    canopy_bed: { id: 'canopy_bed', name: '캐노피 레이스 침대', price: 580, w: 3, h: 3, flat: false, sit: 'lie',
      desc: '네 원목 기둥에 레이스 휘장과 리본을 단 캐노피 침대. 분홍 퀼트 이불과 베개 두 개가 포근해요. 앞에서 [🛏️ 눕기]로 누워 보세요.' },
    cloud_rug: { id: 'cloud_rug', name: '구름 둥근 러그', price: 160, w: 2, h: 2, flat: true,
      desc: '폭신폭신한 흰 구름 모양의 둥근 러그. 밟고 그 위를 걸어 다닐 수 있어요.' },
    wood_cabinet: { id: 'wood_cabinet', name: '원목 다용도 수납장', price: 290, w: 2, h: 1, flat: false,
      desc: '서랍 두 칸과 문짝, 라탄 바구니 칸을 갖춘 원목 수납장. 위에는 새싹 화분과 책, 촛불을 올려 두었어요.' },
    moon_lamp: { id: 'moon_lamp', name: '달빛 무드등', price: 140, w: 1, h: 1, flat: false, glow: true,
      desc: '원목 삼각 받침 위에 달빛 구슬을 올린 무드등. 밤과 노을에 은은한 노란빛을 발해요.' },
    wood_hammock: { id: 'wood_hammock', name: '아늑한 원목 해먹', price: 320, w: 3, h: 2, flat: false, sit: 'lie',
      desc: 'A자 원목 거치대에 넉넉하게 매단 해먹. 베개와 니트 담요가 준비되어 있어요. 앞에서 [🛏️ 눕기]로 다리 쭉 뻗고 누워 쉬어요.' },
    teatime_tray: { id: 'teatime_tray', name: '티타임 2단 트레이', price: 180, w: 1, h: 1, flat: false,
      desc: '황금 기둥의 2단 쟁반에 마카롱과 컵케이크, 미니 케이크를 차린 티타임 트레이.' },
    hanging_vine_pot: { id: 'hanging_vine_pot', name: '행잉 덩굴 화분', price: 150, w: 1, h: 1, flat: false,
      desc: '원목 갈고리 거치대에 밧줄로 매단 테라코타 화분. 초록 덩굴이 아래로 길게 흘러내려요.' },
    pastel_bench: { id: 'pastel_bench', name: '파스텔 원목 벤치', price: 240, w: 3, h: 1, flat: false, sit: 'sit',
      desc: '민트빛 등받이와 쿠션을 얹은 넉넉한 3칸 폭 원목 벤치. 분홍 쿠션과 니트 담요가 포인트예요. 앞에서 [🪑 앉기]로 앉아요.' },
    rattan_basket_set: { id: 'rattan_basket_set', name: '빈티지 라탄 바구니 세트', price: 190, w: 2, h: 1, flat: false,
      desc: '크기가 다른 라탄 바구니 두 개에 포근한 크림 니트 담요와 털실을 살짝 얹은 세트.' },
    mini_terrarium: { id: 'mini_terrarium', name: '미니 온실 테라리움', price: 260, w: 1, h: 1, flat: false,
      desc: '초록 철제 틀의 작은 유리 온실 안에 이끼와 다육, 작은 꽃과 버섯이 자라는 미니 테라리움.' },

    // 🔨 2026-12-31(?v=20261231b) 보석 세공 작업대 — 보석 장식 가구 8종 (공방 비판매 · secret · 🔨 세공 성공 시 가구 보관함으로)
    //    · 5종(자수정 무드등·투명 수정 꽃병·황금 테두리 거울·별빛 보석함·대형 원석 클러스터) + 전설 한정 3종(달빛 오르골·무지개 프리즘 모빌·전설의 다이아 트로피)
    //    · 이름·설명은 public/items.js GEM_ITEMS와 같은 아이디의 작품입니다 — 가격은 공방 되팔기(30%) 계산용입니다.
    gem_amethyst_lamp: { id: 'gem_amethyst_lamp', name: '자수정 무드등', price: 500, w: 1, h: 1, flat: false, glow: true, secret: true,
      desc: '둥근 자수정 구슬에 은은한 보랏빛이 차오르는 무드등. 침실 한쪽을 포근하게 밝혀 줘요.' },
    gem_crystal_vase: { id: 'gem_crystal_vase', name: '투명 수정 꽃병', price: 520, w: 1, h: 1, flat: false, secret: true,
      desc: '석영을 깎아 만든 맑고 투명한 꽃병. 꽃 한 송이만 꽂아도 유리처럼 반짝여요.' },
    gem_gold_mirror: { id: 'gem_gold_mirror', name: '황금 테두리 거울', price: 1200, w: 1, h: 1, flat: false, secret: true,
      desc: '금 원석을 두드려 만든 화려한 황금 테두리 거울. 방이 한층 넓어 보여요.' },
    gem_star_jewelbox: { id: 'gem_star_jewelbox', name: '별빛 보석함', price: 1250, w: 1, h: 1, flat: false, secret: true,
      desc: '청금석과 토파즈를 박아 밤하늘처럼 반짝이는 보석함. 소소한 보물을 넣어 두기 좋아요.' },
    gem_rock_cluster: { id: 'gem_rock_cluster', name: '대형 원석 클러스터', price: 1150, w: 1, h: 1, flat: false, secret: true,
      desc: '자수정이 뾰족뾰족 솟아난 화강암 원석 덩어리. 광산의 기운을 그대로 옮겨 온 듯한 소품이에요.' },
    gem_moon_orb: { id: 'gem_moon_orb', name: '달빛 오르골', price: 2600, w: 1, h: 1, flat: false, glow: true, secret: true,
      desc: '다이아몬드와 오팔로 빚은 달이 도는 오르골. 태엽을 감으면 길게 뻗은 저녁의 선율이 방 안에 번져요.' },
    gem_rainbow_mobile: { id: 'gem_rainbow_mobile', name: '무지개 프리즘 모빌', price: 2600, w: 1, h: 1, flat: false, glow: true, secret: true,
      desc: '에메랄드·오팔·토파즈를 프리즘처럼 매단 모빌. 창가에 걸면 햇살이 무지개빛으로 흩어져요.' },
    gem_legend_trophy: { id: 'gem_legend_trophy', name: '전설의 다이아 트로피', price: 2800, w: 1, h: 1, flat: false, glow: true, secret: true,
      desc: '다이아몬드와 금·루비로 완성한 전설의 트로피. 어떤 방에 두어도 시선을 단번에 사로잡아요.' },

    // 🧸 2027-01-02(?v=20270102d) 인형뽑기 가게 — 도트 인형 20종 (1×1 가구 · 공방 비판매 secret · 인형뽑기 성공 시 가방에 들어와 집에 배치 가능)
    //    · 이름·가격은 public/items.js PLUSHIES와 같은 아이디입니다. 서버 src/worker.js FURNITURE에도 같은 칸 수·가격이 있습니다.
    plush_bear: { id: 'plush_bear', name: '곰돌이 인형', price: 60, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '클래식 1등 인형 · 크림 주둥이. 집에 가구로 놓을 수 있어요.' },
    plush_rabbit: { id: 'plush_rabbit', name: '흰 토끼 인형', price: 60, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '길쭉 분홍 귀 · 흰 동글 몸. 집에 가구로 놓을 수 있어요.' },
    plush_shiba: { id: 'plush_shiba', name: '시바견 인형', price: 60, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '눈썹 점 · 크림 볼 시바견. 집에 가구로 놓을 수 있어요.' },
    plush_calico: { id: 'plush_calico', name: '삼색 고양이 인형', price: 60, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '삼색 얼룩 · 줄무늬 꼬리. 집에 가구로 놓을 수 있어요.' },
    plush_chick: { id: 'plush_chick', name: '병아리 인형', price: 60, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '노란 솜털 · 작은 주황 부리. 집에 가구로 놓을 수 있어요.' },
    plush_frog: { id: 'plush_frog', name: '개구리 인형', price: 60, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '볼록 눈두덩이 · 초록 개구리. 집에 가구로 놓을 수 있어요.' },
    plush_penguin: { id: 'plush_penguin', name: '아기 펭귄 인형', price: 60, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '하얀 얼굴 · 주황 부리와 발. 집에 가구로 놓을 수 있어요.' },
    plush_duck: { id: 'plush_duck', name: '아기 오리 인형', price: 60, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '넓적 주황 부리 · 아기 오리. 집에 가구로 놓을 수 있어요.' },
    plush_hamster: { id: 'plush_hamster', name: '햄스터 인형', price: 60, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '해바라기씨 꼭 안고 있기. 집에 가구로 놓을 수 있어요.' },
    plush_squirrel: { id: 'plush_squirrel', name: '다람쥐 인형', price: 60, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '부슬부슬 큰 꼬리 · 도토리. 집에 가구로 놓을 수 있어요.' },
    plush_panda: { id: 'plush_panda', name: '판다 인형', price: 120, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '검은 눈 패치 · 하얀 배. 집에 가구로 놓을 수 있어요.' },
    plush_otter: { id: 'plush_otter', name: '수달 인형', price: 120, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '부채꼴 조개를 꼭 들고 있기. 집에 가구로 놓을 수 있어요.' },
    plush_seal: { id: 'plush_seal', name: '물개 인형', price: 120, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '몽글몽글 하늘색 · 수염. 집에 가구로 놓을 수 있어요.' },
    plush_redpanda: { id: 'plush_redpanda', name: '레서판다 인형', price: 120, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '흰 볼 · 줄무늬 꼬리. 집에 가구로 놓을 수 있어요.' },
    plush_fennec: { id: 'plush_fennec', name: '사막여우 인형', price: 120, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '커다란 귀 · 흰 꼬리 끝. 집에 가구로 놓을 수 있어요.' },
    plush_pig: { id: 'plush_pig', name: '아기 돼지 인형', price: 120, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '분홍 돼지코 · 꼬불꼬리. 집에 가구로 놓을 수 있어요.' },
    plush_dragon: { id: 'plush_dragon', name: '아기 용 인형', price: 220, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '민트빛 아기 용 · 작은 날개와 뿔. 집에 가구로 놓을 수 있어요.' },
    plush_unicorn: { id: 'plush_unicorn', name: '유니콘 인형', price: 220, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '무지개 갈기 · 황금 뿔. 집에 가구로 놓을 수 있어요.' },
    plush_goldbear: { id: 'plush_goldbear', name: '황금 곰돌이 인형', price: 220, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '반짝이는 황금빛 · 아기 왕관. 집에 가구로 놓을 수 있어요.' },
    plush_starcat: { id: 'plush_starcat', name: '별빛 고양이 인형', price: 220, w: 1, h: 1, flat: false, secret: true, plush: true,
      desc: '네이비 별무늬 · 노란 별눈. 집에 가구로 놓을 수 있어요.' }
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

  // 요리 10종 (2026-12-21 재조정) — 만든 요리는 가방에서 [먹기] 또는 잡화점에서 판매.
  //   needs : [{ id, n }] — 재료 여러 가지를 한꺼번에 써요(밀이 필요하면 id: 'wheat' — 밭에서 캔 밀 S.wheatCount).
  //   need·n : 예전 코드 호환용(첫 번째 재료).
  //   ms : [요리하기]를 누른 뒤 완성까지 걸리는 시간 · sparkleMs : 먹었을 때 반짝이 유지 시간(최대 10분).
  //   stations : 만들 수 있는 곳 — 'stove'(가스레인지) · 'coffee'(커피머신 홈카페).
  //   2026-12-21 조정 — 계란프라이 5초/2분 · 따뜻한 우유 5초/2분 · 닭고기 스테이크 20초/3분 · 소고기 스테이크 30초/4분
  window.COOK_RECIPES = [
    { dish: 'steak_beef', needs: [{ id: 'beef', n: 1 }], need: 'beef', n: 1, name: '소고기 스테이크', icon: '🥩', ms: 30 * 1000, sparkleMs: 4 * 60 * 1000, stations: ['stove'] },
    { dish: 'steak_chicken', needs: [{ id: 'chicken_meat', n: 1 }], need: 'chicken_meat', n: 1, name: '닭고기 스테이크', icon: '🍗', ms: 20 * 1000, sparkleMs: 3 * 60 * 1000, stations: ['stove'] },
    { dish: 'warm_milk', needs: [{ id: 'milk', n: 1 }], need: 'milk', n: 1, name: '따뜻한 우유', icon: '🥛', ms: 5 * 1000, sparkleMs: 2 * 60 * 1000, stations: ['stove'] },
    { dish: 'fried_egg', needs: [{ id: 'egg', n: 1 }], need: 'egg', n: 1, name: '계란프라이', icon: '🍳', ms: 5 * 1000, sparkleMs: 2 * 60 * 1000, stations: ['stove'] },
    { dish: 'herb_tea', needs: [{ id: 'herb', n: 2 }], need: 'herb', n: 2, name: '향긋한 허브티', icon: '🍵', ms: 10 * 1000, sparkleMs: 2 * 60 * 1000, stations: ['stove', 'coffee'] },
    { dish: 'veggie_salad', needs: [{ id: 'carrot', n: 1 }, { id: 'cabbage', n: 1 }, { id: 'herb', n: 1 }], need: 'carrot', n: 1, name: '당근 양배추 샐러드', icon: '🥗', ms: 25 * 1000, sparkleMs: 4 * 60 * 1000, stations: ['stove'] },
    { dish: 'mushroom_stirfry', needs: [{ id: 'mushroom', n: 2 }, { id: 'herb', n: 1 }], need: 'mushroom', n: 2, name: '버섯 허브 볶음', icon: '🍄', ms: 35 * 1000, sparkleMs: 5 * 60 * 1000, stations: ['stove'] },
    { dish: 'sunshine_ade', needs: [{ id: 'tangerine', n: 1 }, { id: 'apple', n: 1 }, { id: 'peach', n: 1 }], need: 'tangerine', n: 1, name: '햇살 과일 에이드', icon: '🍹', ms: 40 * 1000, sparkleMs: 6 * 60 * 1000, stations: ['stove', 'coffee'] },
    { dish: 'cherry_pear_pie', needs: [{ id: 'pear', n: 1 }, { id: 'cherry', n: 1 }, { id: 'wheat', n: 2 }], need: 'pear', n: 1, name: '체리 배 파이', icon: '🥧', ms: 80 * 1000, sparkleMs: 8 * 60 * 1000, stations: ['stove'] },
    { dish: 'glow_mushroom_hotpot', needs: [{ id: 'glow_mushroom', n: 2 }, { id: 'mushroom', n: 1 }, { id: 'cabbage', n: 1 }, { id: 'herb', n: 1 }], need: 'glow_mushroom', n: 2, name: '빛나는 버섯 전골', icon: '✨', ms: 120 * 1000, sparkleMs: 10 * 60 * 1000, stations: ['stove'] }
  ];
  // 조리 시간·반짝이 시간을 적지 않은 요리에 쓰는 기본값 및 최대치
  window.COOK_DEFAULT_MS = 30 * 1000;
  window.COOK_SPARKLE_MS = 10 * 60 * 1000;
  window.COOK_SPARKLE_BY_DISH = {
    steak_beef: 4 * 60 * 1000,
    steak_chicken: 3 * 60 * 1000,
    warm_milk: 2 * 60 * 1000,
    fried_egg: 2 * 60 * 1000,
    herb_tea: 2 * 60 * 1000,
    veggie_salad: 4 * 60 * 1000,
    mushroom_stirfry: 5 * 60 * 1000,
    sunshine_ade: 6 * 60 * 1000,
    cherry_pear_pie: 8 * 60 * 1000,
    glow_mushroom_hotpot: 10 * 60 * 1000,
    // ⛺ 캠핑장 모닥불 간식 — 구운 마시멜로 · 군고구마 둘 다 1분 반짝 (2026-12-19 조정)
    marshmallow: 1 * 60 * 1000,
    sweetpotato: 1 * 60 * 1000,
    // 🐟 모닥불 생선구이 5종 — 고등어·오징어 2분, 송어·도미·은어 3분 반짝 (2026-12-19)
    grilled_mackerel: 2 * 60 * 1000,
    grilled_squid: 2 * 60 * 1000,
    grilled_trout: 3 * 60 * 1000,
    grilled_bream: 3 * 60 * 1000,
    grilled_sweetfish: 3 * 60 * 1000,
    // 🐟 모닥불 생선구이 7종 추가 (2026-12-28 ?v=20261228h)
    grilled_saury: 2 * 60 * 1000,
    grilled_gizzard_shad: 2 * 60 * 1000,
    grilled_octopus: 2 * 60 * 1000,
    grilled_blue_crab: 3 * 60 * 1000,
    grilled_eel: 3 * 60 * 1000,
    grilled_mandarin: 3 * 60 * 1000,
    grilled_salmon: 4 * 60 * 1000
  };

  /* ------------------------------------------------------------ ⛺ 동쪽 캠핑장 자판기 · 모닥불 굽기 */
  // 자판기에서 코인으로 사는 생 간식 2종. 산 것은 가방(S.inv)에 담기고,
  // 모닥불 앞에서 [🔥 모닥불에 굽기]로 1.6~2초만에 구운 간식으로 바뀝니다.
  // (서버 src/worker.js의 CAMP_SHOP·CAMP_GRILL과 같은 id·이름·가격·시간을 유지하세요)
  window.CAMP_SHOP = [
    { id: 'marshmallow_raw', name: '생 마시멜로', price: 12, icon: '🍡',
      desc: '폭신폭신한 흰 마시멜로 · 모닥불에 구워요.' },
    { id: 'sweetpotato_raw', name: '생 고구마', price: 14, icon: '🍠',
      desc: '자줏빛 생 고구마 · 모닥불에 구워요.' }
  ];
  // rawId -> { dish, name, icon, ms, say } — ms는 굽는 시간(1.6~2.2초)
  // fish: true 인 항목은 자판기 간식이 아니라 가방 어망(S.fishBag)의 물고기를 꺼내 구워요.
  window.CAMP_GRILL = {
    marshmallow_raw: { dish: 'marshmallow', name: '구운 마시멜로', icon: '🍡', ms: 1600, say: '🍡 달짝지근~' },
    sweetpotato_raw: { dish: 'sweetpotato', name: '군고구마', icon: '🍠', ms: 2000, say: '🍠 따끈따끈~' },
    // 🐟 낚은 물고기를 모닥불에 구우면 완성되는 생선구이 5종 (2026-12-19)
    mackerel: { fish: true, srcName: '고등어', dish: 'grilled_mackerel', name: '구운 고등어', icon: '🐟', ms: 1800, say: '🐟 노릇노릇~' },
    squid: { fish: true, srcName: '오징어', dish: 'grilled_squid', name: '통오징어 구이', icon: '🦑', ms: 1800, say: '🦑 쫄깃쫄깃~' },
    trout: { fish: true, srcName: '송어', dish: 'grilled_trout', name: '송어 소금구이', icon: '🐟', ms: 2000, say: '🐟 짭조름~' },
    bream: { fish: true, srcName: '도미', dish: 'grilled_bream', name: '도미 통구이', icon: '🐠', ms: 2000, say: '🐠 통통 도미~' },
    sweetfish: { fish: true, srcName: '은어', dish: 'grilled_sweetfish', name: '은어 숯불구이', icon: '🐟', ms: 2200, say: '🐟 향긋한 은어~' },
    // 🐟 모닥불 생선구이 7종 추가 (2026-12-28 ?v=20261228h) — 바다 4종 + 민물 3종 (모두 20초 미만 · 요리왕비룡 카운트 제외)
    saury: { fish: true, srcName: '꽁치', dish: 'grilled_saury', name: '꽁치 소금구이', icon: '🐟', ms: 2000, say: '🐟 고소한 꽁치~' },
    gizzard_shad: { fish: true, srcName: '전어', dish: 'grilled_gizzard_shad', name: '전어 숯불구이', icon: '🐟', ms: 2000, say: '🐟 집 나간 며느리도~' },
    octopus: { fish: true, srcName: '문어', dish: 'grilled_octopus', name: '통문어 숯불구이', icon: '🐙', ms: 2200, say: '🐙 탱글탱글~' },
    blue_crab: { fish: true, srcName: '꽃게', dish: 'grilled_blue_crab', name: '꽃게 숯불구이', icon: '🦀', ms: 2200, say: '🦀 달큰한 게살~' },
    eel: { fish: true, srcName: '장어', dish: 'grilled_eel', name: '민물장어 숯불구이', icon: '🐍', ms: 2400, say: '🔥 힘 불끈 장어~' },
    mandarin: { fish: true, srcName: '쏘가리', dish: 'grilled_mandarin', name: '쏘가리 구이', icon: '🐟', ms: 2200, say: '🐟 탱탱한 쏘가리~' },
    salmon: { fish: true, srcName: '연어', dish: 'grilled_salmon', name: '연어 숯불 스테이크', icon: '🍣', ms: 2500, say: '🍣 입에서 살살~' }
  };

  /* ------------------------------------------------------------ 🧱 벽지 · 바닥재 */
  // 집 안을 꾸미는 벽지와 바닥재. 산 것은 영구 보유라 내 집에서 언제든 바꿔 붙일 수 있습니다.
  // style은 art.js의 paintRoomTile이 그리는 무늬 — 목록에 없는 style은 기본 모양으로 그립니다.
  // (free: true인 기본 벽지·바닥은 처음부터 가지고 있어서 잡화점에서 팔지 않습니다)
  window.WALLPAPERS = [
    { id: 'wall_default', name: '기본 줄무늬 벽지', free: true, style: 'stripe',
      wall: '#f2e1c6', wall2: '#e8d5b6', trim: '#a0784f',
      desc: '집마다 처음 들어 있는 은은한 세로 줄무늬 벽지예요.' },
    { id: 'wall_showroom', name: '우드 웨인스코팅 린넨 벽지', price: 320, style: 'showroom',
      wall: '#f8eedb', wall2: '#f1e2c9', trim: '#8a6444',
      desc: '공방 가구점의 따뜻한 린넨 벽지. 아랫부분은 원목 널판 웨인스코팅과 걸레받이 몰딩으로 마감했어요.' },
    { id: 'wall_dot', name: '물방울 벽지', price: 180, style: 'dots',
      wall: '#fdf3e3', wall2: '#f4dfc2', trim: '#b08a5e',
      desc: '작은 물방울 무늬가 아기자기한 벽지. 햇살이 들면 더 포근해 보여요.' },
    { id: 'wall_check', name: '격자 체크 벽지', price: 200, style: 'check',
      wall: '#f7ece4', wall2: '#eed6ce', trim: '#a97c6e',
      desc: '연한 살구빛 격자가 포인트가 되는 벽지. 식탁이 잘 어울려요.' },
    { id: 'wall_floral', name: '들꽃 벽지', price: 240, style: 'floral',
      wall: '#f5f1de', wall2: '#e2ddc2', trim: '#8f8a5e',
      desc: '들꽃이 소복이 다려진 벽지. 창문을 열면 꽃밭에 앉은 기분이에요.' },
    { id: 'wall_wood', name: '나무 널 벽지', price: 260, style: 'plankwall',
      wall: '#e3c9a6', wall2: '#d3b48f', trim: '#8a6444',
      desc: '나뭇결이 살아 있는 세로 판자 벽. 산장에 온 것 같은 따뜻함.' },
    { id: 'wall_brick', name: '붉은 벽돌 벽지', price: 280, style: 'brick',
      wall: '#d99a7c', wall2: '#c8876a', trim: '#8d5a44',
      desc: '차분한 붉은 벽돌 쌓기 무늬. 책장이나 소파와 잘 맞아요.' },
    { id: 'wall_wave', name: '잔물결 벽지', price: 300, style: 'wave',
      wall: '#dcecf3', wall2: '#c2dde9', trim: '#7f9fae',
      desc: '푸른 물결이 잔잔히 이어지는 벽지. 해변 집에 어울려요.' }
  ];

  window.FLOORS = [
    { id: 'floor_default', name: '기본 원목 마루', free: true, style: 'plank',
      base: '#c99b6c', desc: '집마다 깔려 있는 따뜻한 원목 마루예요.' },
    { id: 'floor_showroom', name: '셰브론 원목 마루', price: 340, style: 'showroom',
      base: '#c99a6b', desc: '넓은 원목 판자를 45도로 물려 깐 셰브론 마루. 공방 쇼룸과 같은 정갈한 바닥이에요.' },
    { id: 'floor_tile', name: '민트 사각 타일', price: 200, style: 'tile',
      base: '#dfe7d5', desc: '상쾌한 민트빛 사각 타일. 물을 쏱아도 금방 마릅니다.' },
    { id: 'floor_checker', name: '격자 타일', price: 220, style: 'checker',
      base: '#ecd9b9', desc: '빵집 같은 따뜻한 격자 타일. 작은 식탁이 잘 어울려요.' },
    { id: 'floor_marble', name: '회색 대리석', price: 280, style: 'marble',
      base: '#e4e2dd', desc: '은은한 회색 결이 흐르는 대리석 바닥. 반짝임이 시원해요.' },
    { id: 'floor_carpet', name: '보들보들 카펫', price: 260, style: 'carpet',
      base: '#d8bfae', desc: '맨발로 딛고 싶은 폭신한 카펫 바닥. 겨울에 딱이에요.' },
    { id: 'floor_stone', name: '자갈 돌바닥', price: 240, style: 'stone',
      base: '#cfc7b4', desc: '오시길처럼 자갈이 깔린 돌바닥. 마당이 방 안에 들어온 느낌.' },
    { id: 'floor_darkwood', name: '짙은 원목 마루', price: 300, style: 'plank',
      base: '#8a6448', desc: '짙은 색 원목 마루. 불빛이 닿으면 결이 깊게 빛나요.' }
  ];

  /* ------------------------------------------------------------ 잡화점 '사기' 카테고리 */
  // 2026-12-18 — 가구·벽지·바닥재 판매는 새로 생긴 「공방 가구점」으로 옮겼습니다.
  // 잡화점에는 도구·의상·액세서리·생활용품(보관함)·잡화만 남깁니다.
  window.SHOP_CATS = [
    { id: 'tool', name: '🔧 도구', desc: '도구 5종 내구도 100회 · 예비 구매 가능' },
    { id: 'outfit', name: '👕 의상', desc: '한 번 사면 평생 보유 · 언제든 갈아입어요' },
    { id: 'hat', name: '🎩 액세서리', desc: '한 번 사면 평생 보유' },
    { id: 'home', name: '📦 생활용품', desc: '집에 놓고 쓰는 살림살이' },
    { id: 'goods', name: '🍬 잡화', desc: '쓰면 줄어드는 소모품 · 🎆 폭죽 5종' }
  ];

  /* ------------------------------------------------------------ 🪑 공방 가구점 '사기' 카테고리 */
  // 가구·벽지·바닥재는 공방에서만 팔고, 집 업그레이드도 공방 털보 아저씨가 맡습니다.
  // 💰 팔기(2026-12-28 ?v=20261228f) — 안 쓰는 가구를 원가의 30%에 되팔아요.
  //    · 집에 놓아 둔 가구는 팔 수 없고, 먼저 [🪑 가구 배치]에서 회수해야 팔 수 있어요.
  //    · 실제 판매는 서버(worker.js onFurnSell)가 가격표(FURNITURE)로 계산해 확인합니다.
  window.WORKSHOP_SELL_RATE = 0.3;
  window.WORKSHOP_CATS = [
    { id: 'furniture', name: '🪑 가구', desc: '산 만큼 여러 개 놓아요 · 네 방향 회전' },
    { id: 'sell', name: '💰 팔기', desc: '안 쓰는 가구를 원가의 30%에 팔아요 · 집에 놓아 둔 가구는 먼저 회수해 주세요' },
    { id: 'decor', name: '🧱 벽지·바닥재', desc: '한 번 사면 평생 보유' },
    { id: 'upgrade', name: '🏡 집 업그레이드', desc: '2층집 10,000 · 3층집 50,000코인' }
  ];
  // 집 업그레이드 가격 — 공방 털보 아저씨가 맡습니다
  window.HOUSE_UPGRADE = {
    2: { price: 10000, name: '2층집', desc: '2층 창문과 발코니가 생기고, 1층 구석 계단으로 2층 방에 올라가요. 2층은 따로 꾸밀 수 있어요.' },
    3: { price: 50000, name: '3층집', desc: '다락 지붕과 테라스가 있는 3층집이에요. 2층 구석 계단으로 다락방에 올라가요.' }
  };

  /* ------------------------------------------------------------ 텃밭 작물 */
  // 가방에 있는 채집물을 밭에 심습니다. 한 번 심으면 다섯 번까지 수확할 수 있어요.
  // 나무에서 따는 과일(귤·사과·배·체리·복숭아)은 밭에 심을 수 없고, 밭에는 야채·식물류만 심습니다.
  window.FARM_CROPS = ['carrot', 'cabbage', 'herb', 'mushroom'];
  window.FARM_TREE_FRUITS = ['tangerine', 'apple', 'pear', 'cherry', 'peach'];
  window.FARM_GROW_MS = 60 * 1000;   // 심고 60초마다 다시 자라 수확할 수 있어요
  window.FARM_HARVEST_MAX = 5;       // 한 밭에서 모두 다섯 번 수확하면 다시 빈 밭

  /* ------------------------------------------------------------ 잡화점 판매 목록 */
  // 모자·액세서리 — hats.js의 HATS에서 그대로 가져옵니다(그림도 hats.js).
  // 요리사·마피아·고양이 모자처럼 퀘스트로만 받는 모자와 giftOnly(붉은양 후드)는 잡화점에 넣지 않습니다.
  // releaseAt이 있는 모자(흰양 후드 — 2027-01-01 00:00 KST부터)는 game.js가 서버 시각으로 판매 시작을 판정해
  // 그 전에는 목록에 보이지 않습니다.
  var HAT_STOCK = (window.HATS || []).filter(function (h) {
    return !h.chefOnly && !h.questOnly && !h.giftOnly;
  }).map(function (h) {
    return { id: h.id, kind: 'hat', cat: 'hat', name: h.name, price: h.price, icon: '🎩', desc: h.desc, releaseAt: h.releaseAt || 0 };
  });

  // 👕 의상(코디)은 avatars.js의 OUTFITS에서 그대로 가져옵니다(그림도 avatars.js).
  //    giftOnly(새해 접속 선물로만 받는 붉은양 코스튬)는 잡화점에서 팔지 않습니다.
  //    releaseAt이 있는 의상(흰양 코스튬 — 2027-01-01 00:00 KST부터)은 game.js가 서버 시각으로 판매 시작을 판정해
  //    그 전에는 목록에 보이지 않습니다.
  var OUTFIT_STOCK = (window.OUTFITS || []).filter(function (o) {
    return !o.giftOnly && !o.noShop;
  }).map(function (o) {
    return { id: o.id, kind: 'outfit', cat: 'outfit', name: o.name, price: o.price, icon: '👕', desc: o.desc, releaseAt: o.releaseAt || 0 };
  });

  // 🧱 벽지·바닥재 — 기본 벽지·바닥은 이미 가지고 있으니 잡화점에서 팔지 않습니다.
  var WALL_STOCK = (window.WALLPAPERS || []).filter(function (w) { return !w.free; }).map(function (w) {
    return { id: w.id, kind: 'wall', cat: 'decor', item: w.id, name: w.name, price: w.price, icon: '🧱', desc: w.desc };
  });
  var FLOOR_STOCK = (window.FLOORS || []).filter(function (f) { return !f.free; }).map(function (f) {
    return { id: f.id, kind: 'floor', cat: 'decor', item: f.id, name: f.name, price: f.price, icon: '🪵', desc: f.desc };
  });

  // 🎆 폭죽 5종 (2027-01-02 ?v=20270102a) — 잡화점 '🍬 잡화' 탭에서 1,000 ~ 3,000코인에 팔아요.
  //    · 여러 개 구매 가능 · 가방 칸(bagTotal)을 쓰지 않아 가방이 가득 차도 살 수 있어요.
  //    · 가방에서 [🎆 쏘기] → 서버(worker.js onFirework)가 id·쿨다운을 확인해 마을 모두의 하늘에 알립니다.
  var FIREWORK_STOCK = (window.FIREWORKS || []).map(function (f) {
    return { id: f.id, kind: 'firework', cat: 'goods', name: f.name, price: f.price, icon: '🎆', desc: f.desc };
  });

  window.STOCK = [
    // 🔧 도구 — 낚시대·호미·잠자리채·곡괭이 4종 모두 내구도 100회 · 언제든 예비를 여러 개 사 둘 수 있어요 (2026-12-29 ?v=20261229f)
    { id: 'rod', kind: 'rod', cat: 'tool', name: '낚시대', price: 120,
      desc: '연못가·바다 낚시터에서 낚시해요 · 내구도 100회 · 부서지면 예비 자동 교체' },
    { id: 'hoe', kind: 'hoe', cat: 'tool', name: '호미', price: 120,
      desc: '텃밭에 작물을 심고 수확해요 · 내구도 100회 · 부서지면 예비 자동 교체' },
    // 🦋 잠자리채 — 마을에 나타나는 곤충을 잡는 도구 (2026-12-27 · ?v=20261229f 내구도 100)
    { id: 'bug_net', kind: 'net', cat: 'tool', name: '잠자리채', price: 120,
      desc: '마을에 나타나는 곤충 가까이 가서 [🦋 잡기]로 잡아요 · 내구도 100회 · 부서지면 예비 자동 교체' },
    // ⛏️ 곡괭이 — 깊은 광산의 광맥을 캐는 도구 (2026-12-29 ?v=20261229b · ?v=20261229d 내구도 100 · ?v=20261229f 예비 자동 교체)
    { id: 'pickaxe', kind: 'pickaxe', cat: 'tool', name: '곡괭이', price: 150,
      desc: '깊은 광산의 광맥을 캐요 · 내구도 100회 · 부서지면 예비 자동 교체' },
    // 🦴 발굴 브러시 — 거봉아빠 집 옆 오솔길 끝 화석 발굴터의 지층을 부드럽게 발굴하는 도구 (2026-12-30 ?v=20261230k)
    { id: 'brush', kind: 'brush', cat: 'tool', name: '발굴 브러시', price: 180,
      desc: '화석 발굴터의 지층을 발굴해요 · 내구도 100회 · 부서지면 예비 자동 교체' },
    // 🎒 도구 — 살 때마다 가방 최대 칸 수가 10칸씩 늘어요(반복 구매 가능, once 아님)
    { id: 'bag_plus', kind: 'bagplus', cat: 'tool', name: '가방 확장 주머니', price: 5000,
      desc: '살 때마다 가방 최대 칸 수를 10칸 늘려요' },
    // 📦 생활용품 — 나무 보관함은 잡화점에도 그대로 남고, 공방 가구점(가구 탭 · 식탁·책상·수납)에서도 팝니다 (2026-12-29 ?v=20261229n)
    { id: 'box', kind: 'furniture', cat: 'home', name: '나무 보관함', price: 200,
      desc: '집에 놓고 물건을 맡겨 둬요 · 45칸' },
    // 🍬 잡화
    { id: 'churu', kind: 'churu', cat: 'goods', name: '고양이 간식 츄르', price: 70,
      desc: '우물가 고양이 호감도 +1 · 하트 10개를 채우면 고양이 모자' },
    { id: 'ticket-nick', kind: 'ticket', cat: 'goods', item: 'nick', icon: '🎫', name: '닉네임 변경권', price: 500,
      desc: '내 캐릭터 창에서 닉네임을 한 번 바꿔요.' },
    { id: 'ticket-avatar', kind: 'ticket', cat: 'goods', item: 'avatar', icon: '🎫', name: '아바타 변경권', price: 200,
      desc: '내 캐릭터 창에서 아바타를 한 번 바꿔요.' }
  ].concat(OUTFIT_STOCK).concat(HAT_STOCK).concat(FIREWORK_STOCK);

  /* ------------------------------------------------------------ 🪑 공방 가구점 '🪑 가구' 소분류 (2026-12-20) */
  // 공방 가구점의 🪑 가구 탭 바로 아래에 뜨는 필터 칩 6개(전체 + 5가지)와 가구별 소분류 표입니다.
  // WORKSHOP_STOCK의 가구 57종(2026-12-29 ?v=20261229n부터 나무 보관함 box 포함)이 빠짐없이 5가지 중 하나에만 속합니다.
  // (2026-12-28 ?v=20261228h: 신규 예쁜 가구 15종 추가 — 침대·의자 4종, 식탁·수납 3종, 소품·러그·조명 8종)
  window.WORKSHOP_SUBCATS = [
    { id: 'all', name: '전체' },
    { id: 'seat', name: '🛏️ 침대·소파·의자' },
    { id: 'table', name: '🪑 식탁·책상·수납' },
    { id: 'living', name: '🍳 주방·욕실' },
    { id: 'pet', name: '🐾 반려동물' },
    { id: 'decor', name: '🎵 취미·러그·소품' }
  ];
  window.FURNITURE_SUB = {
    // 📦 나무 보관함(box)은 2026-12-29 ?v=20261229n부터 공방 가구점에서도 팝니다 — table(식탁·책상·수납) 끝에 넣어 FURNITURE_SUB_OF['box'] = 'table'
    seat: ['show_bed', 'bed', 'sofa', 'plush_sofa', 'show_chair', 'chair',
      'rocking_armchair', 'canopy_bed', 'wood_hammock', 'pastel_bench'],
    table: ['show_night', 'show_table', 'show_shelf', 'table', 'shelf', 'desk', 'round_table', 'bookshelf', 'wardrobe', 'hanger', 'vanity',
      'rattan_round_table', 'wood_cabinet', 'rattan_basket_set', 'box'],
    living: ['fridge', 'sink', 'coffee', 'stove', 'ceramic_bathtub', 'bathroom_sink', 'toilet', 'partition_wall'],
    pet: ['cat_tower', 'dog_house', 'hamster_cage', 'rabbit_hutch'],
    decor: ['show_rug_apricot', 'show_rug_sage', 'show_rug_runner', 'rug', 'retro_audio', 'fireplace', 'upright_piano', 'giant_teddy', 'tv', 'plant', 'lamp_floor', 'pot',
      'arch_mirror', 'vintage_turntable', 'mini_aquarium', 'cloud_rug', 'moon_lamp', 'teatime_tray', 'hanging_vine_pot', 'mini_terrarium']
  };
  // 가구 id → 소분류 id 조회표
  window.FURNITURE_SUB_OF = (function () {
    var map = {};
    Object.keys(window.FURNITURE_SUB).forEach(function (sub) {
      window.FURNITURE_SUB[sub].forEach(function (id) { map[id] = sub; });
    });
    return map;
  })();

  // 🪑 공방 가구점 판매 목록 — 가구(나무 보관함 box 포함 · 빛의 횃대만 제외) + 벽지 + 바닥재
  // 2026-12-29 ?v=20261229n부터 나무 보관함(box, 200코인)은 잡화점과 공방 가구점 둘 다에서 팝니다.
  // 가구마다 sub(소분류)가 붙어 가구 탭의 소분류 칩 필터가 바로 걸러 냅니다.
  window.WORKSHOP_STOCK = WALL_STOCK.concat(FLOOR_STOCK).concat(
    Object.keys(window.FURNITURE).filter(function (id) {
      // 🔨 2026-12-31(?v=20261231b): 보석 세공으로만 얻는 보석 장식 가구 8종(secret)은 공방에서 팔지 않습니다
      return id !== 'light_perch' && !window.FURNITURE[id].secret;
    }).map(function (id) {
      var f = window.FURNITURE[id];
      return { id: id, kind: 'furniture', cat: 'furniture', sub: window.FURNITURE_SUB_OF[id] || '', name: f.name, price: f.price, desc: f.desc };
    })
  );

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
  // 🐾 반려동물 집 가구 — 이 가구에는 내 반려동물 한 마리를 배정해 그 가구가 놓인 층에서 머물게 할 수 있어요.
  // (☀️ light_perch = 빛 올빼미 전용 빛의 횃대(둥지) — 공방 미판매, 입양 선물)
  window.PET_FURNITURE = ['cat_tower', 'dog_house', 'hamster_cage', 'rabbit_hutch', 'light_perch'];

  /* ------------------------------------------------------------ 빵집 반복 납품 · 굽기 */
  // 1회 퀘스트를 깬 뒤에는 밀 10개를 가져갈 때마다 아래 빵 중 하나를 골라 구워 줍니다.
  // 두 빵 모두 잡화점 상인에게 1개 250코인에 팔 수 있고(오늘의 1.5배 대상 아님, 고정가),
  // 가방에서 [먹기]로 먹으면 10분짜리 효과가 생깁니다.
  //   buff: 'speed' — 걷는 속도가 빨라져요 (반짝이 이펙트 없이 실제 이동만)
  //   buff: 'bite'  — 낚시에서 물고기가 무는 시간이 짧아져요 (기다리는 시간 절반)
  //   buffMs: 효과가 이어지는 시간(ms). 같은 빵을 다시 먹으면 처음부터 10분으로 갱신됩니다.
  window.BREADS = [
    {
      id: 'baguette', name: '바게트', price: 250, icon: '🥖',
      buff: 'speed', buffMs: 10 * 60 * 1000, effect: '빨리 걷기', buffIcon: '🏃',
      desc: '갓 구운 바삭한 바게트. 먹으면 10분 동안 발걸음이 가벼워져요.',
      hint: '빵집에서 밀 10개로 구워요'
    },
    {
      id: 'salt_bread', name: '소금빵', price: 250, icon: '🥐',
      buff: 'bite', buffMs: 10 * 60 * 1000, effect: '낚시 입질 빨라지기', buffIcon: '🎣',
      desc: '겉은 바삭하고 속은 버터 향이 가득한 소금빵. 먹으면 10분 동안 물고기가 더 빨리 물어요.',
      hint: '빵집에서 밀 10개로 구워요'
    }
  ];
  // 예전 코드가 이름으로 찾던 두 빵은 그대로 둡니다(가방·잡화점·검수 훅에서 사용).
  window.BAGUETTE = window.BREADS[0];
  window.SALT_BREAD = window.BREADS[1];
})();
