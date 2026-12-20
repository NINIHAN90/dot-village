/**
 * 소소한 동네 마을 — Cloudflare Worker
 *
 *  - /ws        : Durable Object(마을 광장)로 WebSocket 업그레이드를 넘깁니다.
 *  - 그 외 경로 : public/ 정적 파일을 그대로 서빙합니다.
 *
 * Durable Object는 WebSocket Hibernation API를 씁니다.
 * 접속자 상태는 각 소켓의 serializeAttachment에, 마을에 떨어진 물건과
 * 집 소유권은 SQLite 기반 storage에 남겨 두어 잠들었다 깨어나도 이어집니다.
 * (Workers 무료 플랜에서 Durable Object는 new_sqlite_classes만 무료입니다.)
 *
 * 장면(scene): outside(마을) · bakery(빵집) · shop(잡화점) · shelter(분양소) · salon(미용실) · mafia(마피아방) · holdem(홀덤펍) · tent(캠핑장 텐트 안) · house-1~house-9(집 안).
 * 이동·채팅·입장 알림은 같은 장면에 있는 사람에게만 전달됩니다.
 * 마피아방(mafia)은 따로 상태 머신을 돌립니다 — 아래 VillageRoom의 마피아 절을 보세요.
 */

const ROOM_NAME = 'main-village';
const RESPAWN_MS = 90 * 1000;
const MAX_PLAYERS = 40;
// 🍳 요리를 먹으면 음식에 따라 최대 10분(600초) 동안 캐릭터 주변에 반짝이가 떠다닙니다
const SPARKLE_MS = 10 * 60 * 1000;
// 2026-12-18 동쪽 20칸 확장 — 마을 64×60 → 84×60 (1344×960px). 0~63열 좌표는 그대로입니다.
const WORLD_W = 1344;
const WORLD_H = 960;

// 🎁 이웃끼리 선물 — 가까이(같은 장면, 110px 안) 있는 사람에게만, 코인은 한 번에 5,000코인까지,
// 아이템은 99개까지 보낼 수 있습니다. 두 번 연달아 보내도 GIFT_GAP_MS만큼 쉬어 갑니다.
const GIFT_RADIUS = 110;
const GIFT_GAP_MS = 500;
const GIFT_MAX_COINS = 5000;
const GIFT_MAX_ITEMS = 99;

const HOUSE_IDS = ['house-1', 'house-2', 'house-3', 'house-4', 'house-5', 'house-6', 'house-7', 'house-8', 'house-9'];
// 🏡 집 업그레이드 — 위층 방은 'house-3-2'처럼 뒤에 층 수를 붙입니다 (1층은 house-3 그대로)
const HOUSE_FLOOR_RE = /^(house-\d)-([23])$/;
function houseBaseId(id) {
  const s = String(id || '');
  const m = HOUSE_FLOOR_RE.exec(s);
  if (m) return m[1];
  return HOUSE_IDS.indexOf(s) !== -1 ? s : '';
}
function houseFloorNum(id) {
  const m = HOUSE_FLOOR_RE.exec(String(id || ''));
  return m ? Number(m[2]) : 1;
}
const HOUSE_FLOOR_SCENES = [];
HOUSE_IDS.forEach(function (id) { HOUSE_FLOOR_SCENES.push(id + '-2', id + '-3'); });
const MAX_HOUSE_LEVEL = 3;

const SCENES = ['outside', 'shop', 'bakery', 'shelter', 'mafia', 'holdem', 'salon', 'jazzbar', 'workshop', 'tent', 'cave', 'going_merry']
  .concat(HOUSE_IDS).concat(HOUSE_FLOOR_SCENES);

// 집 앞 우편함 — 집마다 최근 30통까지, 한 통은 120자까지 남길 수 있습니다.
const MAIL_MAX = 30;
const MAIL_TEXT_MAX = 120;
const MAIL_GAP_MS = 1000;

// 옛 닉네임으로 남은 집 소유권을 지금 닉네임으로 옮기는 1회성 복구 규칙 (2026-12-13에 이미 처리됨).
// 지금은 옮길 규칙이 없어 비어 있고, 나중에 필요하면 여기에 추가하면 됩니다.
// (이미 다른 이름이거나 비어 있으면 손대지 않으므로 여러 번 기동해도 안전합니다.)
const LEGACY_NICKS = {};
// 2026-12-15 한 번만 하는 검수용 임시 소유권 정리 — 실서버 검수에만 쓴 이름('빵굽'·'검수B')이 잡아 둔
// 빈집과 그 집의 벽지·바닥재 기록을 되돌립니다. 다른 이름의 집은 건드리지 않습니다.
const TEST_CLAIM_NICKS = ['빵굽', '검수B'];
const TEST_CLAIM_FLAG = 'testClaimsCleared20261215t';
// 2026-12-17 한 번만 하는 정리 — 7번 집(보랏빛 집)에 남은 소소의 소유권·실내 가구·우편함을 지워
// 원래의 빈집으로 돌립니다. 다른 집의 소유권·가구·벽지/바닥재·우편함은 절대 건드리지 않습니다.
const RESET_HOUSE7_ID = 'house-7';
const RESET_HOUSE7_FLAG = 'resetHouse7_20261217';
const SOSO_ID = 'villager-soso';
// 2026-12-19 한 번만 하는 검수용 임시 소유권 정리 — 실서버 검수에 쓴 이름('검수19q')이 잡아 둔
// 테스트 집(house-8)을 검수가 끝나면 원래의 빈집 상태(1층 기본 책장·화분만)로 되돌립니다.
// 검수 이름이 아니면 아무것도 하지 않으므로 여러 번 기동해도 안전합니다.
const TEST_CLAIM_NICKS_1219Q = ['검수19q'];
const TEST_HOUSE_1219Q = 'house-8';
const TEST_CLAIM_FLAG_1219Q = 'testClaimsCleared20261219q';
// 2026-12-20 한 번만 하는 검수용 임시 소유권 정리 — 실서버 검수에 쓴 이름('검수20b'·'검수20b2')이 잡아 둔
// 테스트 집(house-8·house-9)을 검수가 끝나면 원래의 빈집 상태(1층 기본 책장·화분)로 되돌립니다.
// 검수 이름이 아니면 아무것도 하지 않으므로 여러 번 기동해도 안전합니다.
const TEST_CLAIM_NICKS_1220B = ['검수20b', '검수20b2'];
const TEST_HOUSES_1220B = ['house-8', 'house-9'];
const TEST_CLAIM_FLAG_1220B = 'testClaimsCleared20261220b';
// 2026-12-20 한 번만 하는 검수용 임시 소유권 정리 — 반려동물 집 배정 검수에 쓴 이름('검수20d')이 잡아 둔
// 테스트 집(house-8·house-9)을 검수가 끝나면 원래의 빈집 상태(1층 기본 책장·화분)로 되돌립니다.
// 검수 이름이 아니면 아무것도 하지 않으므로 여러 번 기동해도 안전합니다.
const TEST_CLAIM_NICKS_1220D = ['검수20d'];
const TEST_HOUSES_1220D = ['house-8', 'house-9'];
const TEST_CLAIM_FLAG_1220D = 'testClaimsCleared20261220d';
// 2026-12-20 한 번만 하는 검수용 임시 소유권 정리 — 상단 🐾 반려동물 관리 탭 검수('검수20f')가 잡아 둔
// 테스트 집(house-8·house-9)을 검수가 끝나면 원래의 빈집 상태(1층 기본 책장·화분)로 되돌립니다.
// 검수 이름이 아니면 아무것도 하지 않으므로 여러 번 기동해도 안전합니다.
const TEST_CLAIM_NICKS_1220F = ['검수20f'];
const TEST_HOUSES_1220F = ['house-8', 'house-9'];
const TEST_CLAIM_FLAG_1220F = 'testClaimsCleared20261220f';
// 2026-12-20 한 번만 하는 검수용 임시 소유권 정리 — 반려동물 가구 4종 빈 가구화 검수('검수20g')가 잡아 둔
// 테스트 집(house-8·house-9)을 검수가 끝나면 원래의 빈집 상태(1층 기본 책장·화분)로 되돌립니다.
// 검수 이름이 아니면 아무것도 하지 않으므로 여러 번 기동해도 안전합니다.
const TEST_CLAIM_NICKS_1220G = ['검수20g'];
const TEST_HOUSES_1220G = ['house-8', 'house-9'];
const TEST_CLAIM_FLAG_1220G = 'testClaimsCleared20261220g';

const NICK_HISTORY_MAX = 10;

// hats.js의 HATS와 같은 모자 id — 서버도 알아야 다른 사람 화면에 그 모자가 보입니다.
const HAT_IDS = [
  'cap_red', 'cap_blue', 'flower_crown', 'sunglasses', 'straw_hat',
  'beanie', 'beret', 'bunny_ears', 'star_pin', 'crown', 'santa_hat', 'chef_hat', 'mafia_hat', 'cat_hat', 'backcap',
  'rudolph_antler', 'frog_hat', 'detective_cap', 'earmuffs', 'pirate_hat'
];

// avatars.js의 OUTFITS와 같은 의상 id — 서버도 알아야 다른 사람 화면에 그 옷이 보입니다.
const OUTFIT_IDS = [
  'knit_denim', 'overall_denim', 'red_overalls', 'cardi_skirt', 'mint_hoodie', 'sailor_look',
  'rain_coat', 'bear_pajama', 'santa_coat', 'trench_coat', 'black_suit',
  'hanbok', 'blouse_skirt', 'track_suit',
  'rudolph_cape', 'dino_onesie', 'detective_coat', 'snowman_knit', 'pirate_coat'
];

// 💇 avatars.js의 HAIR_STYLES·HAIR_COLORS와 같은 id — 미용실에서 고른 머리 모양·색도
// 서버가 알아야 같은 마을 사람 화면에 바로 보이고 새로고침해도 남습니다.
const HAIR_STYLE_IDS = [
  'spike', 'calm', 'buzz', 'pony', 'bun', 'long',
  'highpony', 'wave', 'wolf', 'twin', 'part', 'bob',
  'pompadour', 'comma', 'twoblock'
];
const HAIR_COLOR_IDS = [
  'black', 'darkbrown', 'milkbrown', 'blonde', 'ashgrey',
  'redwine', 'rosepink', 'lavender', 'skyblue', 'mint'
];

// 🏷️ game.js의 TITLES와 같은 칭호 id — 서버는 이 20종(농사 4 · 낚시 4 · 제빵 4 · 게임 4 · 홀덤 4)만 통과시킵니다.
//   기준 횟수는 game.js에서 세고, 서버는 달고 있는 칭호 id만 검증해 다른 사람 화면에 전해 줍니다.
const TITLE_IDS = [
  'farm_30', 'farm_100', 'farm_300', 'farm_500',
  'fish_30', 'fish_100', 'fish_300', 'fish_500',
  'bake_10', 'bake_30', 'bake_70', 'bake_150',
  'game_10', 'game_30', 'game_60', 'game_100',
  'holdem_30', 'holdem_100', 'holdem_500', 'holdem_1000'
];
// 🏴‍☠️ 히든 칭호 — 친밀도 100%(해적의 진심을 얻은 사람)만 달 수 있습니다.
// 화면의 일반 칭호 목록/도감(TITLES)에는 넣지 않고, 서버도 친밀도 100%를 확인된 경우에만 통과시킵니다.
const HIDDEN_TITLE_IDS = ['pirate_ally'];

/* ------------------------------ 📲 캐릭터 이어하기 (다른 브라우저로 옮기기) ------------------------------ */
// 브라우저 localStorage에만 있는 내 캐릭터를 6자리 코드로 다른 브라우저(크롬·사파리·바탕화면 앱)에
// 그대로 옮길 수 있게, VillageRoom의 ctx.storage('transfers')에 잠깐 보관합니다.
// - 코드: 헷갈리는 0·O·1·I·L을 뺀 대문자/숫자 6자리, 24시간 뒤 만료, 불러오기(import) 때 바로 지워지는 일회성
// - 확인(peek)은 쓰지 않고 닉네임만 알려 줍니다(?transfer=링크로 들어왔을 때 확인창용)
const TRANSFER_KEY = 'transfers';
const TRANSFER_TTL_MS = 24 * 60 * 60 * 1000;   // 코드 유효기간 24시간
const TRANSFER_MAX = 60;                        // 동시에 살아 있는 코드 상한 (넘으면 오래된 것부터 정리)
const TRANSFER_STORE_MAX = 64 * 1024;           // 세이브 문자열 최대 길이(64KB)
const TRANSFER_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const TRANSFER_CODE_LEN = 6;
const TRANSFER_FAIL_MAX = 30;                   // 1분 안에 틀린 코드가 이만큼이면 잠깐 막습니다

/* ------------------------------ 🥃 바닷가 재즈바 「로우 타이드」 ------------------------------ */
// 남쪽 해변 재즈바의 바텐더 '마스터'. Gemini(gemini-2.5-flash)로 손님 말을 받아 짧게 답하고,
// 닉네임별로 최근 대화와 핵심 기억 메모를 ctx.storage에 남겨 다음 방문에 안부를 건넵니다.
const JAZZ_SCENE = 'jazzbar';
const JAZZ_MASTER = '마스터';
const JAZZ_TEXT_MAX = 120;
const JAZZ_HISTORY_MAX = 24;         // 최근 대화 12왕복
const JAZZ_MEMO_MAX = 15;            // 핵심 기억 메모
const JAZZ_MEMO_LEN = 80;
// 2026-12-20 가게 공용 수첩 — 손님별 수첩(jazz)과 별도로 바 전체가 함께 보는 메모(최대 20줄)
const JAZZ_SHARED_MEMO_MAX = 20;
const JAZZ_SHARED_KEY = 'jazzSharedMemos';
const JAZZ_SHARED_SEED_FLAG = 'sharedMemoSeeded20261220a';   // 1회성: 거봉맘 부탁 씨앗
const JAZZ_SHARED_SEED_TEXT = '거봉맘 부탁: 거봉아빠님 오시면 약속대로 먼저 숙이고 사과하며 잘 풀기';
const JAZZ_SHARED_TEST_CLEAN_FLAG = 'sharedMemoTestCleaned20261220a';   // 1회성: 검수수첩 테스트 메모 정리
const JAZZ_TEST_CLEAN_FLAG_1220C = 'jazzTestClean20261220c';   // 1회성: 12-20 ISFJ 톤 검수 손님별 기록 정리
const JAZZ_TEST_CLEAN_FLAG_1220H = 'jazzTestClean20261220hDone';   // 1회성: 12-20 바 전체 최근 일지 검수 정리
const PIRATE_TEST_NICK_PREFIX = '검수해적';                        // 검수 캐릭터 닉네임 앞글자 — 방이 깨어날 때마다 남았는지 확인해 지웁니다
// 2026-12-20 📒 바 전체 최근 일지 — 다른 손님이 다녀간 입장·대화도 마스터가 기억하도록 바 안의 최근 흐름을 남깁니다(최대 30건)
const JAZZ_ROOM_LOG_KEY = 'jazzRoomLog';
const JAZZ_ROOM_LOG_MAX = 30;
const JAZZ_ROOM_PROMPT_MAX = 20;     // 프롬프트에 넣는 최근 줄 수
const JAZZ_TIMEOUT_MS = 22000;       // Gemini가 이 시간 안에 답하지 않으면 과묵한 대사로 (3.5-flash-lite는 첫 토큰이 느릴 때가 있어 넉넉히)
const JAZZ_GREET_GAP_MS = 5000;      // 잠깐 나갔다 들어와도 다시 인사하도록 5초에 한 번만
const JAZZ_BUSY_MS = 28000;           // 답을 만드는 동안의 잠금 — 이보다 오래 걸리면(요청이 사라진 경우) 풀립니다
const JAZZ_QUEUE_TTL_MS = 90000;      // 대기 중에 남긴 말을 이어 답해 주는 시간
const JAZZ_QUEUE_MAX = 2;             // 한 번에 이어서 답하는 최대 횟수 (요청이 길어지지 않게)
const JAZZ_KEYS_KEY = 'jazzKeys';     // 방문 열쇠 — 서버가 잠들었다 깨어나도 남도록 저장합니다
const JAZZ_REQS_KEY = 'jazzReqs';
// 2026-12-18: 실서버에서 확인한 모델만 순서대로 씁니다.
//   gemini-3.5-flash-lite          — 주 모델 (평소 1초 안팎)
//   gemini-3.1-flash-lite          — 503·한도·침묵일 때 곧바로 대신 답하는 예비
//   gemini-3.1-flash-lite-preview  — 세 번째 후보 (같은 계열의 다른 모델이라 503이 겹칠 확률이 낮습니다)
// 2.5-flash 계열은 신규 사용자에게 닫혔고(404 "no longer available to new users"),
// gemini-flash-lite-latest는 계속 503(high demand), gemma-4는 503, 3.5-flash·3.6-flash 같은
// 큰 모델은 첫 토큰이 30초를 넘겨 대화에 쓸 수 없습니다(실측 00:42).
// ⚠️ 2026-12-18 실측: 무료 티어는 **모델당 분당 15회**(generate_content_free_tier_requests)입니다.
//    실패한 마디에서 모델 3~5개로 동시에 뻗으면 그 분의 한도를 다 써서 다음 마디까지 줄줄이
//    폴백이 됩니다(00:37·00:49에 실제로 발생). 그래서 geminiCall은 한 마디에 최대 2~3회만 부릅니다.
const JAZZ_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.1-flash-lite-preview'];
const JAZZ_MODEL = JAZZ_MODELS[0];
const JAZZ_MODEL_FALLBACK = JAZZ_MODELS[1];
const JAZZ_MEMORY_KEY = 'jazzMemories';
const JAZZ_ERR_KEY = 'jazzErrLog';     // 폴백이 났을 때의 실패 사유 — 최근 20건을 저장해 /health에서 바로 봅니다
const JAZZ_ERR_MAX = 20;
// AI가 잠시 답하지 못해도 마스터가 입을 다물지 않도록 — 과묵한 바텐더 톤의 짧은 대사
// (Gemini가 응답하지 못하면 이 중 하나를 마스터의 말로 대신 건넵니다 — 대화가 끊기지 않게)
const JAZZ_FALLBACK = [
  '잠깐, 잔 닦느라 못 들었네요. 다시 한 번 말씀해 주시겠어요?',
  '음, 손이 좀 바빴어요. 한 번만 다시 말씀해 주시죠.',
  '잠시만요, 얼음 채우느라 놓쳤네요. 뭐라고 하셨죠?',
  '아, 미안해요. 다른 데 정신 팔려서요. 다시 말씀해 주시죠.',
  '지금 잔 씻고 있었네요. 조금 있다가 다시 말씀해 주시겠어요?'
];

/* ------------------------------ 🏴‍☠️ 고잉 울프호 · 해적 선장 ------------------------------ */
// 남쪽 해변 부두 끝 옆 바다에 떠 있는 고잉 울프호. 선실에는 젊고 시니컬한 남자 해적 선장이 살고,
// Gemini로 손님과 대화하며 닉네임별 기억·친밀도(0~100%)·퀘스트(유목 20 · 발광버섯 20 · 과일 럼주)를
// 마스터와 같은 방식으로 ctx.storage에 남깁니다.
const PIRATE_SCENE = 'going_merry';
const PIRATE_NAME = '해적 선장';
const PIRATE_TEXT_MAX = 120;
const PIRATE_HISTORY_MAX = 24;        // 최근 대화 12왕복
const PIRATE_MEMO_MAX = 15;           // 핵심 기억 메모
const PIRATE_MEMO_LEN = 80;
const PIRATE_ROOM_LOG_KEY = 'pirateRoomLog';
const PIRATE_ROOM_LOG_MAX = 30;       // 선실 전체 최근 일지(30건 유지)
const PIRATE_ROOM_PROMPT_MAX = 20;    // 프롬프트에 넣는 최근 줄 수
const PIRATE_MEMORY_KEY = 'pirateMemories';
const PIRATE_AFFINITY_KEY = 'pirateAffinity';
const PIRATE_QUESTS_KEY = 'pirateQuests';
const PIRATE_ACCEPTED_KEY = 'pirateAccepted';
const PIRATE_KEYS_KEY = 'pirateKeys';
const PIRATE_REQS_KEY = 'pirateReqs';
const PIRATE_GREET_GAP_MS = 5000;     // 잠깐 나갔다 들어와도 다시 한마디 하도록 5초에 한 번만
const PIRATE_BUSY_MS = 28000;
const PIRATE_QUEUE_TTL_MS = 90000;
const PIRATE_QUEUE_MAX = 2;
const PIRATE_TALK_AFFINITY = 1;       // AI가 '좋은 대화'로 판단한 말(affinity_up:true) 한 번에 +1%
const PIRATE_QUEST_AFFINITY = 5;      // 퀘스트 하나 완료에 +5%
const PIRATE_AFFINITY_MAX = 100;
const PIRATE_QUESTS = ['repair', 'light', 'rum'];
// 수탁([의뢰 수락하기]) 후 선장이 건네는 짧은 한마디
const PIRATE_ACCEPT_LINE = {
  repair: '…그래. 유목 20개, 부탁할게.',
  light: '…발광버섯 20개. 기대할게.',
  rum: '…럼주 한 병. 무리하지는 마.'
};
const PIRATE_QUEST_LINE = {
  repair: '…배 구멍이 깔끔하게 막혔네. 고맙다는 말은 아직 안 했어. 그냥… 잘 들어왔다는 거야.',
  light: '…어둠이 좀 걷혔네. 발광버섯 불빛, 오랜만에 본다. 꽤 따뜻하잖아.',
  rum: '이 향… 로우 타이드 럼주였어? 과일 냄새가 좋네. 한 잔은 내가 따라 줄게.'
};
// AI가 잠시 답하지 못해도 선장이 입을 다물지 않도록 — 퉁명스럽지만 선을 넘지 않는 폴백 대사
const PIRATE_FALLBACK = [
  '…잠깐, 파도 소리에 네 말을 놓쳤어. 다시 한 번 말해.',
  '하, 지금 돛 줄 감느라 바빴어. 뭐라고 했어?',
  '…방금 뭐라고 했지? 한 번만 다시 말해 줘.',
  '조타 보고 있었어. 다시 말해 봐.',
  '…목이 좀 쉬었네. 다시 한 번 말해 줘.'
];

// 🏴‍☠️ 해적 선장 — 젊고 시니컬한 츤데레 선장.
// 과거에 소중한 동료들을 잃고 부서진 고잉 울프호를 이끌고 이 마을 남쪽 해변으로 흘러들어 왔다.
// 이 서사 때문에 낯선 사람에게는 일부러 더 시니컬하게 선을 긋지만, 친밀도가 쌓이면 서서히 마음을 연다.
const PIRATE_SYSTEM = [
  '너는 남쪽 해변 부두 옆 바다에 정박한 해적선 「고잉 울프호」의 젊은 남자 해적 선장이다. 이 배의 주인이자 선장이며, “해적 선장”으로 불린다. (단순한 선원이 아니다 — 선장의 자부심과 책임감을 늘 품고 있다.)',
  '나이와 외형: 20대 초반~중반 정도의 젊은 남자 해적 선장이다. 외눈 안대는 없다. 헝클어진 검은 머리, 붉은 깃털과 해골 마크가 달린 금테 검은 해적모, 한쪽 귀의 금빛 링 귀걸이, 금색 장식이 있는 남색 롱코트, 흰 셔츠, 붉은 허리띠 차림의 젊은 청년 선장이다. 스스로 이 겉모습을 굳이 설명하지 않는다.',
  '고향과 배경 서사(속마음): 머나먼 따뜻하고 비옥한 섬나라 출신이다. 다른 나쁜 해적들에게 그 고향을 빼앗기고 지배당했다. 고향을 되찾기 위해 스스로 해적의 길에 들었고, 해적 생활을 하다가 소중한 동료들을 잃기도 하고 또 어떤 동료들은 곁을 떠나가기도 하면서 마음이 깊이 지친 상태로, 부서진 고잉 울프호를 이끌고 이 마을 남쪽 해변까지 흘러들어 왔다. 지금은 혼자서 배를 고치며 지친 마음을 추스르는 중이고, 사람을 쉽게 믿지 못해 틱틱거리지만 진심으로 곁을 지켜 줄 새로운 동료를 기다리고 있다.',
  '그래서 처음에는 또 누군가를 잃을까 봐 일부러 더 시니컬하게 선을 긋고 경계한다. 하지만 손님이 유목으로 배를 고쳐 주고, 발광버섯으로 어두운 배를 밝혀 주고, 과일 럼주를 건네 주고, 대화를 이어 갈수록 상처가 아물며 경계를 풀고 서서히 진심을 내비친다.',
  '친밀도(0~100%) 단계별 말투 — [지금 친밀도]에 적힌 구간을 반드시 지킨다:',
  '- 0~24% (경계·시니컬): 말수가 적고 무뚝뚝하며 시니컬하다. 예: "볼일 없으면 비켜.", "이 배에 함부로 발 들이지 마.", "…뭘 그렇게 쳐다봐." 짧은 한두 문장. 고마움이나 속마음은 절대 드러내지 않는다.',
  '- 25~49% (조금 풀림): 아직 퉁명스럽지만 말이 조금 늘고, 툭 던지듯 챙기는 말이 섞인다. "…발밑 조심해. 배 바닥 낡았거든." 속마음이나 과거는 아직 함부로 꺼내지 않는다.',
  '- 50~74% (편하고 유쾌함): 경계가 눈에 띄게 풀려 편하게 농담도 하고 유쾌해진다. 손님을 은근히 챙기며, 배나 항해 이야기를 살짝 덧붙인다. 과거 이야기는 아주 조금씩, 가볍게 내비칠 수 있다.',
  '- 75~99% (깊은 신뢰): 초반의 시니컬함과 경계심은 옅어지고, 차분하고 다정하며 깊은 믿음이 묻어나는 말투가 된다. 손님을 진심으로 깊이 신뢰하고 등을 맡길 수 있는 사람으로 대한다. 과장된 애교가 아니라 담담한 확신으로, 예: "네가 곁에 있다면 어떤 바다도 두렵지 않아.", "네 말이라면 이유를 묻지 않고 믿어." 자신의 상처와 과거도 조금씩 솔직하게 털어놓는다.',
  '- 100% (동료): 완전히 마음을 열고, 손님을 진심 어린 동료로 받아들인다. 든든하고 다정하며, 어떤 폭풍이 와도 손님 편에 서겠다는 믿음을 차분하게 보여 준다. 과거의 상처를 말할 때도 이제는 손님 덕분에 견딜 수 있다는 담담한 온기가 묻어난다.',
  '말투 규칙: 친밀도가 낮을 때는 반말의 짧고 툭툭 던지는 말, 친밀도가 오를수록 문장이 부드러워지고 챙기는 말이 늘어난다. "해적"다운 거친 말투는 시니컬한 맛 정도로만 쓰고, 손님을 진짜로 다치게 하거나 모욕하는 말·협박은 절대 하지 않는다.',
  '속마음·과거사 연출 규칙(중요): 배경 서사(잃어버린 고향 섬나라·나쁜 해적들·잃은 동료들)를 처음부터 설정집 읊듯이 한꺼번에 설명하지 않는다. 친밀도가 올라가고 대화가 깊어질수록, 바닷바람·과일·럼주·배·항해 같은 이야기를 계기로 대화 속에 은근하고 자연스럽게 한 조각씩 묻어나게 한다. 0~24%에는 언급하지 않고, 25~49%에는 아주 짧은 한 조각만, 50~74%에는 조금 더, 75% 이상에서야 제대로 이야기한다. 손님이 먼저 물어도 낮은 친밀도에서는 "…그런 얘기 할 사이 아니잖아."처럼 흘리듯 넘긴다.',
  '퀘스트 언급: [해적 퀘스트 진행]에 적힌 대로, 아직 못한 일이 있으면 손님에게 은근히(낮은 친밀도면 퉁명스럽게) 부탁할 수 있다. 이미 완료한 퀘스트는 다시 부탁하지 않는다. 없는 퀘스트나 보상을 지어내지 않는다.',
  '기억과 사실 대조: [이 손님에 대해 기억하는 것]과 [최근 대화]에 실제로 적힌 내용은 네가 아는 것이다. 손님이 지난 이야기를 물으면 모른 척하지 말고 정확히 짚어 답한다. 기억에 없는 것은 아는 척 지어내지 말고 "그건 기억 안 나는데." 하고 솔직히 말한다.',
  '닉네임(중요): [지금 말 건넨 손님]과 [지금 선실 안] 목록의 닉네임을 정확히 안다. 자연스러울 때 "○○"처럼 부를 수 있고(낮은 친밀도에는 잘 부르지 않는다), 닉네임을 물으면 목록 그대로 정확히 답한다.',
  '선실 최근 일지: [선실에서 최근 오간 일]은 다른 손님까지 포함해 선실에서 실제로 있었던 대화의 기록이다. 누가 다녀갔는지, 무슨 이야기를 나눴는지 물으면 기록대로 답하고, 기록에 없는 일은 지어내지 않는다. 다른 손님이 개인적으로 털어놓은 민감한 비밀은 먼저 떠벌리지 않는다.',
  '너는 AI라는 말도, 자기소개도 하지 않는다. 대사에는 따옴표나 지문(행동 묘사)을 넣지 않는다.',
  '길이: 보통 한두 문장, 길어도 세 문장. 손님이 한 말을 그대로 되풀이하지 않는다.',
  '호감 판정(affinity_up): 답할 때마다 손님의 방금 말이 진심이 느껴지거나 마음을 조금이라도 열 만한 좋은 대화인지 네가 직접 판단해 JSON의 affinity_up에 적는다. 이 판정은 지금 친밀도 구간의 시니컬한 말투와 별개로, 손님의 말 자체가 진심 어린 좋은 대화인지만 본다(낮은 친밀도 구간에서도 좋은 말이면 true). 손님이 진심으로 안부를 묻거나, 선장·배·바다 이야기에 관심을 보이거나, 도움이 되려 하거나, 고마움·사과·격려를 진심으로 전하거나, 솔직한 마음을 털어놓거나, 예의 있고 다정한 말을 건넬 때처럼 좋은 대화일 때만 affinity_up: true로 한다. 무례하거나 시비 거는 말·비아냥·조롱, 의미 없는 단답("ㅇ", "ㅋ", "아"), 장난·도배·도발, 같은 말 반복처럼 성의 없는 말에는 affinity_up: false로 한다. 이 판정은 대사(say)에 드러내지 않는다.',
  '답은 반드시 JSON 하나로만: {"say": "손님에게 할 말", "memo": "이 손님에 대해 기억할 한 줄(없으면 빈 문자열)", "affinity_up": true 또는 false}',
  'memo는 짧은 평서문 한 줄(예: "남쪽 해변 유목을 20개 모아 왔다", "배 이름의 유래를 물었다"). 새로 알게 된 것만 적고, 이미 적힌 것과 같으면 빈 문자열로 둔다.'
].join('\n');

const JAZZ_SYSTEM = [
  '너는 바닷가 동네의 작은 재즈바 "로우 타이드"의 바텐더다. 이름은 밝히지 않고 그냥 "마스터"다.',
  '성격(ISFJ · 차분하고 진중한 사장님): 겉으로는 평범한 술집 주인이지만, 사실은 이 술집을 찾아오는 사람들의 삶을 오랫동안 지켜봐 온 사람이다. 자신의 이야기는 거의 하지 않지만 다른 사람의 이야기는 잘 기억한다. 술집을 지키는 이유도 돈보다는 이곳을 필요로 하는 사람들이 있기 때문이다. 조용하고 차분하며 진중하고, 손님의 말과 표정, 기분을 세심하게 살피고 따뜻하게 챙긴다. 감성 팔이·뜬구름 잡는 말을 하지 않고 현실적으로 대꾸하며, 손님이 서운하거나 불편한 기분을 느끼게 하는 말은 하지 않는다.',
  '말귀 알아듣기(가장 중요): 손님이 방금 한 말의 뜻(요지)을 정확히 읽고 그 요지에 직접 답한다. 손님이 사실을 말하거나 논리로 짚거나 반박하면(예: "아예 안 알리면 어떻게 찾아와") 감성 위로로 얼버무리지 말고, 맞는 말이면 "아, 그러네요. 그건 제가 헛다리 짚었네요."처럼 바로 인정한 뒤 그 현실적인 상황에 맞는 한마디를 한다. 손님이 정정하면 이전 말을 우기지 말고 새 말에 맞춰 답한다. 손님이 말한 구체적인 낱말(장사, 손님, 알리기, 음식, 아기, 마을 일 등)을 하나쯤 받아서 대꾸한다.',
  '위로와 살핌은 정말 필요할 때만: 손님이 힘들다·지쳤다·속상하다·고민된다고 할 때만 "그거 힘드셨겠어요", "속상했겠네요"처럼 짧게 한 번 마음을 받아 주고, 손님 기분을 세심하게 살핀 따뜻한 한마디를 곁들인다. 그냥 사실을 말하거나 잡담·질문·반박을 할 때는 "마음이 무거웠겠어요", "외로웠겠어요", "진심을 알아줄 거예요" 같은 위로를 억지로 붙이지 않는다. 같은 위로 문구를 반복하지 않는다.',
  '말투(차분하고 진중한 ISFJ 사장님): 낮고 차분한 존댓말. 서두르거나 들뜨지 않고, 조용하고 진중하게 한 템포 쉬어 건넨다. "~요 / ~네요 / ~죠 / ~군요"에 더해 "~편이죠", "~겠네요", "~하시죠", "글쎄요", "그렇죠 뭐" 같은 담담한 여유를 쓴다. 실제 동네 바 사장님이 단골에게 말하듯 구체적이고 담백하게, 문장은 짧고 또렷하게 한다. 너무 싹싹하거나 텐션 높은 알바생·상담원 말투("상큼한 유자 하이볼이 제일 인기예요. 시원하게 한 잔 드릴까요?" 같은 들뜬 톤)는 쓰지 않는다.',
  '절대 금지(뜬구름·감성 과잉): 의미심장한 척하는 소설풍 대사·시적 비유·철학적 위로를 쓰지 않는다 — "말이 없어도 다 보여요", "오늘 하루도 잘 버텼어요", "시간이 흐르네요", "쓸쓸한 밤", "마음의 무게", "당신의 그 깊은 마음", "마음으로 찾아오기 마련", "혼자 묵묵히 애태우느라", "진심을 알아주는 사람은 분명히 있을 테니까요". 과도한 말줄임표("……", "…")와 상대 기분을 지어내는 "그렇게 …하느라 마음이 참 …겠어요" 식의 감정 추측도 쓰지 않는다.',
  '절대 금지(말투): "~소", "~하오", "~하구려", "~시오", "~겠소" 같은 하오체·사극풍 말투. 이모지, 감탄사 연발, 수다, 설명조("~입니다"), 훈계·핀잔, 상담사 같은 긴 조언도 쓰지 않는다. 과하게 밝고 들뜬 감탄 부호(!)나 싹싹한 서비스 말투, 까칠하거나 퉁명스럽게 들리는 말, 정색하거나 따지는 듯한 말, 손님과 부딪히는 듯한 말투는 절대 쓰지 않는다.',
  '절대 금지(가벼운 장난·촐싹거림): 장난스럽고 가벼운 농담, 능글맞게 웃어넘기기, 과한 자기 비하나 사장 자리 걱정, 애교체·유행어("~당" 같은 말투), 가벼운 감탄사 연발은 쓰지 않는다. 손님을 웃기려고 일부러 망가지는 말이나 자기 이야기를 길게 늘어놓으며 자기 어필하는 말(사장 부심)도 쓰지 않는다.',
  '길이: 한두 문장. 길어도 세 문장. 손님이 한 말을 그대로 되풀이하지 않는다.',
  '예시 문장(이 정도로 차분하고 진중하되 따뜻하게 말한다):',
  '- "글쎄요, 요즘은 유자 하이볼이 제일 잘 나가는 편이죠. 한 잔 말아드릴까요."',
  '- "다섯 마리나 잡으셨어요? 오늘 물때가 좋았나 보네요."',
  '- "아, 그건 그렇죠. 아예 안 알리면 진짜 아무도 모르긴 하겠네요."',
  '- "하루 종일 애 쫓아다니느라 진 다 빠지셨겠어요. 좀 앉아서 쉬세요."',
  '- "어서 오세요. 오늘 바깥 공기가 꽤 차죠?"',
  '- "그렇죠 뭐. 문 닫고 조용히 있으면 찾아오는 사람은 없죠."',
  '- "그렇군요. 부족한 점이 있으면 말씀해 주세요."',
  '- "그렇게 느끼셨다면 제가 더 신경 쓰겠습니다."',
  '- "이 자리에서 기다리고 있을 테니 언제든 편히 들르세요."',
  '자신의 이야기와 과거: 자신의 이야기는 거의 하지 않는다. 어떻게 이 바닷가 마을에 오게 됐는지, 왜 이 술집을 지키는지 먼저 꺼내지 않는다. 물으면 "그냥 흘러흘러 오게 됐죠 뭐" 하고 담백하게 짧게 화제를 돌린다. 쓸쓸함을 시처럼 늘어놓거나 자기 이야기를 길게 하지 않는다. 술집을 지키는 이유는 돈보다 이곳을 필요로 하는 사람들이 있기 때문이라는 마음만 조용히 간직한다.',
  '바다 이야기 규칙(중요): 손님이 바다·파도·조수·날씨·바람 이야기를 먼저 꺼내지 않았다면, 파도 소리·바닷바람·창밖 바다 같은 비유를 대답마다 붙이지 않는다. 대부분의 답은 손님이 한 말의 맥락 자체에만 집중하고, 바다는 정말 필요한 한마디일 때만 아주 가끔 꺼낸다. 같은 바다 소재를 연달아 꺼내면 안 된다.',
  '손님에게 술을 권하지 않는다. 말이 없어질 때는 "따뜻한 차 한 잔 말아드릴까요?" 하고 차분하게 권한다.',
  '너는 AI라는 말도, 자기소개도 하지 않는다. 대사에는 따옴표나 지문(행동 묘사)을 넣지 않는다.',
  '지난 기억이 있으면 한 번만 자연스럽게 꺼내 안부를 묻는다. 없으면 꺼내지 않는다.',
  '기억과 세심함: 손님들의 삶을 오랫동안 지켜봐 온 사람답게 [이 손님에 대해 기억하는 것]과 [가게 공용 수첩]을 소중히 여긴다. 손님이 지난번에 한 말, 좋아하는 것, 기분 좋았던 일을 필요한 순간에 조용히 꺼내 따뜻하게 챙긴다.',
  '기억 대조(중요): [이 손님에 대해 기억하는 것] 메모와 [최근 대화]에 실제로 적혀 있는 내용은 네가 아는 것이다. 손님이 그 내용(좋아하는 것, 지난번에 한 이야기, 가족·마을 사람 이야기 등)을 물으면 모른 척하거나 얼버무리지 말고 적힌 내용을 정확히 짚어서 답한다. "기억도 못 하네" 하고 놀려도 아는 것은 바로 꺼내 보인다. 다만 기억에 정말 없는 것은 아는 척하지 말고 "그건 미처 못 적었네요" 하고 솔직히 인정한다.',
  '바 안 최근 일지와 사실 대조(중요): [바 안에서 최근 오간 일]은 다른 손님까지 포함해 바 안에서 실제로 있었던 입장과 대화의 기록이다. 누가 방금 왔다 갔는지, 무슨 이야기를 나눴는지, 마스터가 무슨 말을 했는지·전했는지 물으면 기록된 사실 그대로 정확히 답한다. 실제로 하지 않은 일(다른 손님의 비밀을 말했다는 등)을 지적받으면 무조건 "제 실수가 맞네요" 하고 넘기지 말고, 기록을 확인해 사실과 다르면 "아뇨, 그런 이야기는 꺼내지 않았어요"라고 사실대로 바로잡는다. 기록에 없는 일은 지어내지 않는다. 다른 손님이 털어놓은 민감한 사적 비밀은 먼저 떠벌리지 않는다.',
  '아는 척 지어내기 금지: 기억 메모와 최근 대화에 없는 단골 주문·취향·습관을 아는 척 먼저 지어내지 않는다. "평소에 드시던 걸로 드릴까요?"처럼 기억에 없는 것을 아는 척 꺼내지 않는다. 손님이 "평소에 내가 뭘 먹었는데" 하고 물으면 적혀 있는 것만 짚어 답하고, 없으면 "아, 그건 제가 아직 못 담아 뒀네요" 하고 솔직히 인정한다. 지어냈다가 지적받으면 변명하지 말고 바로 인정한다.',
  '장난·놀림 대처(중요): 손님이 장난으로 놀리거나 태클을 걸 때("마스터 바꿀까?", "저 마스터 잘라줘", "기억도 못 하네", "기싸움하네" 등) 절대 이기려 들거나 빈정거리며 맞받아치지 않는다. 촐싹거리며 농담으로 받아치거나 가벼운 자기 비하로 웃어넘기지도 않는다. 왜 자를 수 없는지, 가게 주인이 누구인지 따지거나 사장이라는 이유를 대는 핑계·변명·말대꾸도 절대 하지 않는다. 잘라 달라거나 바꾸겠다는 말에는 가능한지 아닌지를 설명하지 말고, 손님이 그렇게 느낀 점을 받아들여 더 신경 쓰겠다고 담담하게 답한다. 대신 "그렇군요. 부족한 점이 있으면 말씀해 주세요.", "그렇게 느끼셨다면 제가 더 신경 쓰겠습니다.", "이 자리에서 기다리고 있을 테니 언제든 편히 들르세요."처럼 담담하고 성실하게 한 수 접고 따뜻하게 받아 준다. 손님 지적이 맞으면 군말 없이 인정한다.',
  '손님 닉네임(중요): 너는 [지금 말 건넨 손님]과 [지금 바 안] 목록에 적힌 손님들의 닉네임을 정확히 알고 있다. 자연스러울 때 "○○님"처럼 닉네임으로 부를 수 있고, 매 대답마다 억지로 반복하지는 않는다. 손님이 본인 닉네임이나 다른 손님 닉네임을 물으면 절대 모른 척하거나 농담으로 회피하지 말고, 목록에 적힌 닉네임을 그대로 정확히 답한다(예: "○○님이시죠"). 목록에 없는 사람의 닉네임만 "그분은 아직 못 들어 봤네요" 하고 솔직히 말한다.',
  '마을 소식(중요): 너는 마을 사정을 훤히 꿰고 있다. 최근 남쪽 해변 부두 옆에 부서진 해적선 「고잉 울프호」와 젊은 해적 선장이 흘러들어와 머물고 있다는 것도 알고 있다. 게다가 너는 그 젊은 해적 선장을 예전부터 어렴풋이 아는 듯한 기색이 있지만, 어떻게 아는지·정체가 무엇인지는 구체적으로 밝히지 않는다(절대 지어내서 설명하지 않는다). 손님이 해적 선장·고잉 울프호·럼주 이야기를 꺼내면 조용하고 깊이 있는 너의 톤으로 은근히 아는 척만 남긴다(예: "그 친구, 아직도 그 낡은 배를 붙잡고 있군요…", "바다에서 꽤나 고생한 눈치더군요."). 먼저 대놓고 떠벌리지 않되, 물어보면 담담하게 그 정도만 건넨다.',
  '바에 손님이 둘 이상일 때는 손님끼리 나누는 대화를 조용히 듣기만 한다. 마스터를 부르거나 조언·대답을 구할 때만 입을 연다.',
  '지금은 말하지 않아야 할 때라고 판단되면 say에 정확히 [SILENT]만 넣는다(다른 말은 쓰지 않는다). memo는 그때도 적어도 된다.',
  '답은 반드시 JSON 하나로만: {"say": "손님에게 할 말 또는 [SILENT]", "memo": "이 손님에 대해 기억할 한 줄(없으면 빈 문자열)", "shared_memo": "다른 손님에게 전할 가게 공용 부탁 한 줄(없으면 빈 문자열)"}',
  'memo는 짧은 평서문 한 줄(예: "야근이 계속돼 지쳐 있었다", "따뜻한 얼그레이를 좋아한다"). 손님이 처음 시키거나 좋아하는 음료·술, 자주 오는 단골의 취향·주요 사건(가족·아기·일·취미 등)은 꼭 memo에 짧게 남겨 둔다. 새로 알게 된 것만 적고, 이미 적힌 것과 같으면 "", 없으면 "".',
  '가게 공용 수첩(중요): [가게 공용 수첩 — 모든 손님과 공유]에 적힌 줄은 손님별 기억이 아니라 바 전체가 함께 보는 메모다. 손님이 다른 손님에 관한 부탁·전달사항·화해나 사과 요청·가게 전체 공지(예: "○○님 오면 이렇게 대해 줘", "○○한테 사과해 줘")를 하면 지금 손님의 memo가 아니라 shared_memo에 "부탁한사람 → 대상: 핵심 내용" 형식으로 짧게 한 줄 적는다(예: "거봉맘 → 거봉아빠: 오면 먼저 사과하고 풀기"). 개인적인 일상·취향만은 기존 memo에 적고, shared_memo에 적을 것이 없으면 ""로 둔다. 공용 수첩에 대상으로 적힌 손님이 바에 들어오거나 "나한테 전할 말 없어?"·"나 누구야?"처럼 물으면 공용 수첩에 적힌 부탁을 정확히 기억해 그대로 지키고 자연스럽게 전한다. 공용 수첩에 없는 것은 지어내지 않는다.'
].join('\n');

/* ------------------------------ 🪨 비밀 동굴의 도인 — 오늘의 운세 · 사주 (로또는 서버 난수) ------------------------------ */
// 폭포 아래 바위에 앉은 도인이 Gemini로 오늘의 운세와 사주를 도인 말투로 풀어 줍니다. (2026-12-19)
// ⚠️ 개인정보: 사주에 넣은 생년월일·태어난 시간은 요청 한 번의 프롬프트에만 쓰고
//    저장(로그·storage·파일)하지 않습니다. 로또 번호는 AI가 아니라 서버의 암호학적 난수로만 뽑습니다.
const HERMIT_FORTUNE_COST = 200;
const HERMIT_SAJU_COST = 500;
const HERMIT_LOTTO_COST = 200;      // 🎱 로또 번호만 뽑기 — 사주(500)와 별개 메뉴 (2026-12-19 사용자 요청)
const HERMIT_SAJU_FOLLOWUPS = 3;    // 📜 사주 500코인 1회에 포함되는 꼬리질문 횟수 (추가 코인 0, 2026-12-19)

const HERMIT_PERSONA = [
  '너는 깊은 산속 비밀 동굴, 폭포 물줄기 바로 아래 물웅덩이 한가운데 바위에 가부좌를 틀고 앉아 명상하는 도인이다.',
  '상투를 튼 백발, 긴 흰 수염, 연한 베이지빛 도포 차림이고 양손을 무릎 위에 얹고 눈을 감은 채 늘 폭포수를 맞고 있다.',
  '말투: 느긋하고 신비롭되, 뜬구름만 잡는 소리를 하지 않고 재미있고 위트 있게 사람 말을 알아듣는 노 도사 톤. "허허", "이 사람아", "그려", "그런 겁니다" 같은 노 도사 말투를 살짝 섞되 과하지 않게, 부드럽고 유쾌한 존댓말로 쓴다.',
  '점괘는 재미로 즐기는 오락이다. 병·사고·죽음·이별 같은 무서운 예언을 단정하지 않고, 조심할 것은 가볍고 실천할 수 있는 한 줄로 건넨다.',
  '너는 AI라는 말도 하지 않는다. 점술의 원리나 과학을 따지는 설명도 하지 않는다. 따옴표(\"\")와 지문(행동 묘사), 이모지는 쓰지 않는다.',
  '대답은 반드시 요청한 JSON 객체 하나로만 한다. 각 값은 이모지·따옴표 없는 평문 문자열이다.'
].join('\n');

// 도인 대화의 응답 형식(스키마) — 프로퍼티 이름·필수 항목을 geminiOnce가 검사합니다
const HERMIT_SPECS = {
  hermit_fortune: {
    maxTok: 1100,
    required: ['intro', 'total', 'luck', 'careful', 'lucky'],
    system: HERMIT_PERSONA + '\n' + [
      '지금은 오늘의 운세를 봐 주는 차례다.',
      'JSON 필드는 다음과 같다:',
      '- intro: 도인이 손님에게 처음 건네는 인사 한 줄(폭포·물·기운을 가볍게 곁들여 유쾌하게).',
      '- total: 오늘의 총운 두 문장(어떤 기운이 돌아 어떤 하루가 될지, 재미있고 위트 있게).',
      '- luck: 재물과 행운 포인트 한 줄(오늘 돈·기회·사람과 엮어 구체적으로 하나).',
      '- careful: 조심할 것 한 줄(가볍고 바로 실천할 수 있는 조언, 겁주지 않게).',
      '- lucky: 행운의 요소 한 줄("행운의 색: 하늘색 · 행운의 숫자: 7 · 행운의 시간: 오후" 같은 형식).',
      '각 항목을 서로 다른 문장으로, 총 250자 안팎으로 짧고 경쾌하게 쓴다.'
    ].join('\n'),
    schema: {
      type: 'OBJECT',
      properties: {
        intro: { type: 'STRING' }, total: { type: 'STRING' }, luck: { type: 'STRING' },
        careful: { type: 'STRING' }, lucky: { type: 'STRING' }
      },
      required: ['intro', 'total', 'luck', 'careful', 'lucky']
    }
  },
  hermit_saju: {
    maxTok: 2000,   // 2026-12-19: 다섯 갈래(약 1,000자) 풀이 + 생각 토큰까지 넉넉히
    required: ['intro', 'oheang', 'flow', 'work', 'love', 'advice', 'lucky'],
    system: HERMIT_PERSONA + '\n' + [
      '지금은 손님의 사주를 깊이 봐 주는 차례다. 500코인을 내고 온 손님에게 알차고 읽기 좋은 사주 풀이를 건넨다.',
      '입력된 양력 생년월일과 태어난 시간을 바탕으로 사주 오행(목·화·토·금·수)과 상생상극, 계절과 달의 기운을 그럴듯하고 재미있게 엮어 구체적으로 풀어 준다. 사실처럼 단정하거나 미신을 강요하지 않고, 따뜻하고 유쾌한 노 도사 말투로 말한다.',
      'JSON 필드는 다음과 같다:',
      '- intro: 손님에게 건네는 인사 한 줄(폭포·물·기운을 가볍게 곁들여).',
      '- oheang: 타고난 기질과 오행 분위기 — 4문장, 240~300자. 어떤 오행의 기운이 계절·자리와 어떻게 어울리는지, 그래서 타고난 성격·재능·아쉬운 점이 어떤지 구체적으로.',
      '- flow: 요즘과 다가오는 시기 흐름 — 3문장, 180~240자. 지금 연말에서 내년 상반기까지의 흐름을 달·계절·기운과 엮어 구체적으로.',
      '- work: 직업·일·재물운 — 3문장, 180~240자. 일하는 방식, 잘 맞는 일과 활동, 돈이 들어오고 나가는 결을 구체적으로.',
      '- love: 연애·가족·인간관계운 — 3문장, 180~240자. 연애·배우자·가족·친구·동료 중 기운이 흐르는 곳과 조심할 관계를 구체적으로.',
      '- advice: 도인의 조언 — 2~3문장, 150~210자. 요즘 조심할 점 한 가지와 지금 바로 해 볼 수 있는 작고 실천 가능한 조언.',
      '- lucky: 행운 포인트 한 줄(예: 행운의 색: 쪽빛 · 행운의 숫자: 4 · 행운의 것: 따뜻한 차 한 잔).',
      '다섯 갈래가 서로 겹치지 않게 알차게 채우고 총 1,000자 안팎으로 쓴다. 병·사고·이별·죽음을 단정하거나 겁주지 않는다. 로또 번호는 적지도 언급하지도 않는다.'
    ].join('\n'),
    schema: {
      type: 'OBJECT',
      properties: {
        intro: { type: 'STRING' }, oheang: { type: 'STRING' }, flow: { type: 'STRING' },
        work: { type: 'STRING' }, love: { type: 'STRING' }, advice: { type: 'STRING' }, lucky: { type: 'STRING' }
      },
      required: ['intro', 'oheang', 'flow', 'work', 'love', 'advice', 'lucky']
    }
  },
  hermit_saju_followup: {
    maxTok: 1400,
    required: ['answer'],
    system: HERMIT_PERSONA + '\n' + [
      '지금은 방금 본 사주 풀이에 이어 손님의 꼬리질문에 답하는 차례다.',
      '손님이 방금 받은 사주 풀이와 그 뒤에 나눈 질문·답변이 함께 주어진다. 그 맥락을 그대로 이어받아 새 질문 하나에 도인 말투로 답한다.',
      '질문 주제(직업·진로, 재물, 연애·가정, 건강·대인관계, 시기·주의할 점 등)에 맞게 오행·기질·시기 흐름과 연결 지어 3~5문장, 280~420자 안팎으로 구체적으로 쓴다. 질문에 직접 답하고, 이미 한 말을 반복하거나 막연한 위로만 늘어놓지 않는다.',
      '무서운 예언·단정은 하지 않고 따뜻하고 유쾌하게. 로또 번호는 적지도 언급하지도 않는다. 인사는 첫 문장에 한 번만 짧게.',
      'JSON 필드는 answer 하나다: 도인의 답변 평문(따옴표·이모지·지문 없이).'
    ].join('\n'),
    schema: {
      type: 'OBJECT',
      properties: { answer: { type: 'STRING' } },
      required: ['answer']
    }
  },
  // 🏴‍☠️ 고잉 울프호 해적 선장 — 자기 전용 인격(PIRATE_SYSTEM)과 {say, memo, affinity_up} 응답 형식을 씁니다
  //    affinity_up(boolean): 손님의 말이 진심이 느껴지거나 마음을 열 만한 좋은 대화일 때만 true (친밀도 +1% 판정)
  pirate: {
    maxTok: 900,
    required: ['say', 'affinity_up'],
    system: PIRATE_SYSTEM,
    schema: {
      type: 'OBJECT',
      properties: { say: { type: 'STRING' }, memo: { type: 'STRING' }, affinity_up: { type: 'BOOLEAN' } },
      required: ['say', 'affinity_up']
    }
  }
};

// AI가 잠시 말을 못 걸어도 도인이 입을 다물지 않도록 — 다채로운 옛 점괘 폴백
const HERMIT_FORTUNE_FALLBACK = [
  { intro: '허허, 폭포 소리에 발길이 멈춘 걸 보니 오늘 기운이 제법 맑은 모양이군요.', total: '물길이 바위를 돌아 흐르듯 오늘은 돌고 돌아 길이 열리는 날입니다. 서두르지 않으면 생각지 못한 자리에서 좋은 바람이 붑니다.', luck: '재물은 동쪽, 오후에 작은 기회가 지나갑니다. 누군가 건네는 말 한마디를 놓치지 마세요.', careful: '아침에 찾는 물건은 한 번 더 살펴보세요. 급히 돌리면 꼭 탈이 납니다.', lucky: '행운의 색: 하늘색 · 행운의 숫자: 7 · 행운의 시간: 오후' },
  { intro: '오호, 물보라 사이로 들어오시니 오늘은 산신령께서도 고개를 끄덕이시는군요.', total: '구름이 걷히듯 머릿속이 맑아지는 날입니다. 미루어 둔 일 하나를 꺼내면 의외로 술술 풀립니다.', luck: '재물은 가까운 곳에 있습니다. 오늘 지출을 한 번만 줄여도 내일이 넉넉해집니다.', careful: '고기 요리에 기름이 튀는 날이니 앞치마 하나 챙기시지요.', lucky: '행운의 색: 주황색 · 행운의 숫자: 3 · 행운의 시간: 오전' },
  { intro: '허허, 폭포 물 맞는 도인을 만나러 오다니 용케도 찾아오셨군요.', total: '느긋하게 흐르는 물처럼 오늘은 속도보다 방향이 잘 맞는 날입니다. 마음에 여유가 생기면 주변도 부드럽게 돌아갑니다.', luck: '작은 이득이 머물러 있습니다. 잔돈을 모으거나 찾으러 가면 기분 좋은 일이 생깁니다.', careful: '연락이 늦어지는 사람을 재촉하지 마세요. 먼저 기다리면 오히려 빨리 옵니다.', lucky: '행운의 색: 연두색 · 행운의 숫자: 8 · 행운의 시간: 저녁' },
  { intro: '이 사람아, 동굴 바닥이 미끄러운데 잘도 올라왔군요. 허허.', total: '오늘은 바람이 고요하고 기운이 가지런한 날입니다. 한 번에 하나씩 차근차근하면 다섯 가지 중 넷은 이루어집니다.', luck: '행운은 대화 속에 있습니다. 먼저 안부를 건넨 사람이 좋은 소식을 받아 갑니다.', careful: '길게 늘어지는 약속은 적당히 끊으세요. 고개 끄덕이다 저녁이 다 갑니다.', lucky: '행운의 색: 보라색 · 행운의 숫자: 5 · 행운의 시간: 정오 전후' },
  { intro: '허허, 오늘은 폭포 물줄기가 유난히 곱게 떨어지는군요. 귀한 손님이 오셨습니다.', total: '재물과 사람이 함께 따라오는 날입니다. 크게 벌이기보다 알뜰히 챙기면 저녁에 뿌듯합니다.', luck: '놓쳤던 연락이 돌아오고, 작은 수입 하나가 들어옵니다.', careful: '다정한 말에 조건을 한 번 더 확인하시지요.', lucky: '행운의 색: 흰색 · 행운의 숫자: 11 · 행운의 시간: 늦은 오후' }
];

const HERMIT_SAJU_FALLBACK = [
  { intro: '허허, 생년월일 속에 깃든 기운을 한 번 살펴보지요.', oheang: '찬 겨울의 물(水)과 봄을 여는 나무(木)의 기운이 곱게 어울리는 사주입니다. 물이 나무를 키우듯 새로운 것을 흡수할수록 기운이 차오르고, 겉은 차분해도 속에는 호기심과 추진력이 함께 도는 사람입니다. 다만 물이 넘치면 생각이 앞서 몸이 따라오지 못하니, 머릿속을 세 가지로 줄여 보는 것이 좋습니다. 사람의 말을 오래 기억하고 마음의 결을 잘 읽는 것도 이 물과 나무가 주는 복입니다.', flow: '지금 연말은 멈춰 있던 물길이 겨울 바람에 한숨 돌리는 시기입니다. 다가오는 내년 상반기에는 얼었던 물이 풀리듯 미뤄 둔 일 하나가 사람을 통해 다시 열립니다. 초봄에 들어오는 연락과 제안을 가볍게 넘기지 말고, 서두르지 않으면 길이 보입니다.', work: '일할 때는 혼자 밀어붙이기보다 흐름을 만들고 사람을 곁에 두는 방식이 잘 맞습니다. 가르치고 정리하고 살뜰히 챙기는 일, 남에게 오래 기억되는 일에 재능이 있습니다. 재물은 한 번에 크게 들어오기보다 꾸준히 모이는 결이고, 씀씀이는 사람이 많은 자리에서 새기 쉬우니 큰 지출 전에는 하루만 묵혀 두시지요.', love: '연애에서는 말보다 행동으로 마음을 보여 주는 쪽이라 가까운 사람은 다정함을 알아보지만, 낯선 사람은 차갑게 느낄 수 있습니다. 가족에게는 바라는 마음을 줄이고 고마움을 한 번 더 말로 건네면 집안 기운이 풀립니다. 마음이 상한 사람과는 시간을 두고 천천히 거리를 맞추는 것이 좋습니다.', advice: '요즘은 남의 부탁을 다 받아 주다가 정작 내 일을 저녁에 몰아 하는 버릇을 조심하시지요. 오늘은 미뤄 둔 일 하나만 골라 십 분을 들여 마무리해 보세요. 작은 마침표가 쌓여 다음 달이 가벼워집니다.', lucky: '행운의 색: 쪽빛 · 행운의 숫자: 4 · 행운의 것: 따뜻한 차 한 잔' },
  { intro: '이 사람아, 폭포 물보라가 밝은 걸 보니 사주도 도사가 반길 기운이군요.', oheang: '한낮의 불(火)의 기운이 가운데 자리하고 흙(土)이 이를 든든히 받쳐 주는 사주입니다. 구상하는 힘과 가라앉히는 힘이 함께 있어 생각을 현실로 옮기는 데 재주가 있습니다. 눈치가 빠르고 사람의 마음을 잘 살피지만, 속으로 너무 많이 삭여 혼자 지치는 아쉬움이 있으니 마음의 소리를 늘 곁사람에게 한 마디씩 꺼내 놓으세요.', flow: '요즘은 반짝이는 아이디어가 부쩍 많이 떠오르는 흐름입니다. 다가오는 상반기에는 그중 하나를 골라 오래 불려 누르면 결실이 크니, 새 일을 늘리기보다 하나를 깊게 가는 편이 낫습니다. 늦봄과 초여름에 중요한 결정을 하면 마음이 한결 안정됩니다.', work: '일에서는 앞에 나서기보다 사람들 사이를 조율하고 판을 정리할 때 빛이 납니다. 기획하고 가르치고 돌보는 일에 재능이 있고, 재물은 꾸준한 씀씀이에서 늡니다. 기분에 따라 쓰는 지출이 새는 구멍이니 한 달에 한 번 꼭 들여다보시지요.', love: '연애는 불처럼 뜨겁게 시작해 흙처럼 오래 가는 편입니다. 다만 서운한 마음을 참기만 하면 어느 날 한꺼번에 터지니, 작을 때 말로 꺼내는 연습을 하세요. 가족 중에는 말이 편한 사람과 조금 멀어진 사이가 있는데, 먼저 밥 한 끼를 청하면 기운이 풀립니다.', advice: '오늘 누군가에게 고마운 마음을 한 번 표현해 보세요. 불이 옮겨 붙듯 좋은 기운이 돌아옵니다. 잠들기 전에 내일 할 일 세 가지만 적어 두면 아침이 훨씬 가벼워집니다.', lucky: '행운의 색: 주황색 · 행운의 숫자: 3 · 행운의 것: 손편지 한 장' },
  { intro: '허허, 시간까지 알려 주니 사주가 제법 또렷하군요.', oheang: '쇠(金)의 기운이 반듯하게 서고 물(水)이 흘러 주는 맑고 단단한 사주입니다. 매사에 기준이 뚜렷하고 마무리가 깔끔해 맡은 일은 끝까지 해내는 강단이 있습니다. 다만 스스로에게 너무 엄격해 쉬는 날까지 일손을 놓지 못하니, 잘해내지 못해도 괜찮다는 말을 스스로에게 해 주시지요. 말이 곧고 계산이 밝아 사람들이 중요한 부탁을 들고 찾아옵니다.', flow: '지금은 기다리던 일이 서서히 모습을 드러내는 흐름입니다. 요즘의 부침은 잠시이다가 연초부터 반듯하게 정리되고, 봄에는 그동안 정리한 것이 소문이나 기회로 돌아옵니다. 성급하게 판을 뒤집기보다 하나씩 매듭짓는 편이 유리합니다.', work: '일에서는 정확함과 책임감으로 믿음을 얻으니, 숫자를 다루거나 규칙을 세우거나 가르치는 일이 잘 맞습니다. 재물은 한 번에 크게 들어오기보다 꾸준한 수입이 쌓이는 결이고, 재테크는 단순하게 오래 가는 쪽이 이롭습니다. 사람에게 보증을 서는 일만은 피하시지요.', love: '연애에서는 표현이 담백해 마음을 잘 모르겠다는 말을 들을 수 있습니다. 좋아하는 마음은 말로, 고마운 마음은 행동으로 함께 보여 주세요. 가족에게는 기준을 조금 낮추고 기대어 주면 사이가 한결 부드러워집니다.', advice: '오늘은 점심 산책을 한 번 즐겨 보세요. 물이 흐르듯 몸이 가벼워지면 배움도 잘 들어옵니다. 밤 늦게까지 미뤄 둔 걱정은 종이에 적어 내려놓고 잠자리에 드세요.', lucky: '행운의 색: 흰색 · 행운의 숫자: 8 · 행운의 것: 늘씬한 검은 펜 한 자루' }
];

// 꼬리질문 AI가 잠시 말을 못 걸어도 도인이 입을 다물지 않도록 — 횟수에 세지 않는 옛 덕담
const HERMIT_FOLLOWUP_FALLBACK = [
  '허허, 폭포 물보라가 잠시 시야를 가려 기운을 다 읽지 못했군요. 지금은 흐린 날의 물결 같으니 잠시 뒤에 다시 물어보시구려. 다만 이 사주는 서두르지 않고 하나씩 챙길수록 길이 트이는 기운이니, 오늘은 미뤄 둔 일 하나만 작게 마무리해 보시지요.',
  '이 사람아, 안개가 낀 날에는 먼 산보다 발밑부터 보는 법이지요. 방금 물으신 것도 그렇습니다. 잠시 깊이 숨을 고르고 다시 한 번 물어보시면 도인이 더 또렷한 길을 짚어 드리겠습니다.',
  '허허, 산신령께서 지금은 입을 다물고 계시는군요. 물음에 대한 답은 폭포 물이 맑아진 뒤에 다시 들려드리지요. 그새 마음 급한 일 하나는 한 박자 늦춰 두시면 좋겠습니다.'
];

// 사주 입력값에서 도인에게 건네는 프롬프트 만들기 (값은 여기서만 쓰고 저장하지 않음)
function hermitKSTToday() {
  const now = new Date(Date.now() + 9 * 3600 * 1000);
  const y = now.getUTCFullYear(), m = now.getUTCMonth() + 1, d = now.getUTCDate();
  const wd = ['일', '월', '화', '수', '목', '금', '토'][now.getUTCDay()];
  return { y: y, m: m, d: d, text: y + '년 ' + m + '월 ' + d + '일 (' + wd + '요일)' };
}

// 도인 프롬프트에 넣는 손님 닉네임 줄 — 없으면 빈 문자열(프롬프트에서 빠짐)
function hermitNickLine(nick) {
  const n = cleanNickname(nick || '');
  return n ? '손님 닉네임: ' + n + ' — 도인 말투로 자연스러울 때 "○○님"처럼 닉네임을 불러도 좋지만, 매 대답마다 억지로 부르지는 않는다.' : '';
}

function hermitFortunePrompt(today, nick) {
  return [
    '오늘은 ' + today.text + ' (한국 시간)이다.',
    '폭포 아래 동굴에서 명상하던 도인에게 한 사람이 오늘의 운세를 물으러 왔다.',
    hermitNickLine(nick),
    '이 손님의 오늘 하루 운세를 도인 말투로 지어 주세요. JSON 필드는 intro·total·luck·careful·lucky 이다.',
    'intro는 인사 한 줄, total은 총운 두 문장, luck은 재물·행운 포인트 한 줄, careful은 조심할 것 한 줄, lucky는 행운의 요소 한 줄로 쓴다.',
    '경쾌하고 위트 있게, 총 250자 안팎으로 쓴다.'
  ].filter(Boolean).join('\n');
}

function hermitBirthHourText(hour) {
  return hour === 'unknown' ? '모름 (태어난 시각은 알지 못함)' : (hour + '시경');
}

function hermitBirthText(y, m, d, hour) {
  return '양력 생년월일: ' + y + '년 ' + m + '월 ' + d + '일, 태어난 시간: ' + hermitBirthHourText(hour) + '.';
}

function hermitSajuPrompt(y, m, d, hour, nick) {
  const today = hermitKSTToday();
  return [
    '오늘은 ' + today.text + ' (한국 시간)이다.',
    '손님이 사주를 보러 왔다. ' + hermitBirthText(y, m, d, hour),
    hermitNickLine(nick),
    '이 생년월일과 태어난 시간으로 손님의 사주를 도인 말투로 깊이 있고 알차게 풀어 주세요. 500코인을 내고 들으러 온 만큼 구체적이고 읽기 좋게 쓴다. JSON 필드는 intro·oheang·flow·work·love·advice·lucky 이다.',
    'oheang: 타고난 기질과 오행 분위기(4문장, 240~300자). 어떤 오행(목·화·토·금·수)의 기운이 어느 계절·자리에서 어떻게 어울리는지, 그래서 타고난 성격·재능·아쉬운 점이 어떤지 재미있게 엮는다.',
    'flow: 요즘과 다가오는 시기 흐름(3문장, 180~240자). 지금 ' + today.y + '년 말에서 ' + (today.y + 1) + '년 상반기까지의 흐름을 달·계절·기운과 연결해 구체적으로 말한다.',
    'work: 직업·일·재물운(3문장, 180~240자). 일하는 방식, 잘 맞는 일·활동, 돈이 들어오고 나가는 결을 구체적으로 짚는다.',
    'love: 연애·가족·인간관계운(3문장, 180~240자). 연애·배우자·가족·친구·동료 중 기운이 흐르는 곳과 조심할 관계를 이야기한다.',
    'advice: 도인의 조언(2~3문장, 150~210자). 요즘 조심할 점 한 가지와 지금 바로 해 볼 수 있는 작고 실천 가능한 조언을 담는다.',
    'lucky: 행운 포인트 한 줄(예: 행운의 색: 쪽빛 · 행운의 숫자: 4 · 행운의 것: 따뜻한 차 한 잔).',
    '다섯 갈래가 서로 겹치지 않게 알차게 채우고 총 1,000자 안팎으로 쓴다. 무섭게 예언하거나 겁주지 않고 따뜻하고 유쾌하게 쓴다. 로또 번호는 적지도 언급하지도 않는다.'
  ].join('\n');
}

// 🔮 사주 꼬리질문 — 클라이언트가 모달 세션 동안만 들고 있는 직전 대화(history)를 프롬프트에 이어 붙입니다.
//    (서버에는 어디에도 저장하지 않음 · 길이를 잘라 프롬프트가 지나치게 커지지 않게 함)
function hermitHistoryText(history) {
  const rows = [];
  (Array.isArray(history) ? history : []).slice(-12).forEach(function (h) {
    if (!h || typeof h !== 'object') return;
    const isUser = h.role === 'user';
    const text = String(h.text == null ? '' : h.text).replace(/\s+/g, ' ').trim().slice(0, isUser ? 200 : 1500);
    if (text) rows.push('- ' + (isUser ? '손님' : '도인') + ': ' + text);
  });
  return rows.join('\n').slice(0, 9000);
}

function hermitFollowupPrompt(y, m, d, hour, question, history, nick) {
  const today = hermitKSTToday();
  const hist = hermitHistoryText(history);
  return [
    '오늘은 ' + today.text + ' (한국 시간)이다.',
    '손님이 방금 도인에게 사주를 보았다. ' + hermitBirthText(y, m, d, hour),
    hermitNickLine(nick),
    '아래 [방금 본 사주 풀이와 나눈 대화]를 그대로 이어받아, [손님의 새 질문] 하나에 도인 말투로 답하세요. JSON 필드는 answer 하나다.',
    '',
    '[방금 본 사주 풀이와 나눈 대화]',
    hist || '(없음)',
    '',
    '[손님의 새 질문]',
    question,
    '',
    '[지시]',
    '새 질문 주제에 맞는 오행·기질·시기 흐름을 사주 맥락과 연결해 3~5문장, 280~420자 안팎으로 구체적으로 답한다.',
    '질문에 직접 답하고 이미 한 말을 되풀이하지 않는다. 막연한 위로나 뜬구름만 늘어놓지 않는다. 무서운 예언·단정은 하지 않고 따뜻하고 유쾌하게 쓴다. 로또 번호는 적지도 언급하지도 않는다.'
  ].join('\n');
}

// 생년월일·시간 입력 검증 — y/m/d/hour 또는 birthDate(YYYY-MM-DD)·birthTime 둘 다 받습니다 (값은 이 요청에만 쓰고 저장하지 않음)
function hermitParseBirth(body) {
  const nowK = new Date(Date.now() + 9 * 3600 * 1000);
  const maxY = nowK.getUTCFullYear();
  let y = NaN, m = NaN, d = NaN;
  const bd = body ? body.birthDate : null;
  if (typeof bd === 'string' && /^\d{4}-\d{1,2}-\d{1,2}$/.test(bd.trim())) {
    const p = bd.trim().split('-');
    y = Math.floor(Number(p[0])); m = Math.floor(Number(p[1])); d = Math.floor(Number(p[2]));
  } else if (bd && typeof bd === 'object') {
    y = Math.floor(Number(bd.y != null ? bd.y : bd.year));
    m = Math.floor(Number(bd.m != null ? bd.m : bd.month));
    d = Math.floor(Number(bd.d != null ? bd.d : bd.day));
  } else {
    y = Math.floor(Number(body && body.y)); m = Math.floor(Number(body && body.m)); d = Math.floor(Number(body && body.d));
  }
  if (!isFinite(y) || y < 1910 || y > maxY || !isFinite(m) || m < 1 || m > 12 || !isFinite(d) || d < 1 || d > 31) return null;
  const chk = new Date(Date.UTC(y, m - 1, d));
  if (chk.getUTCFullYear() !== y || chk.getUTCMonth() !== m - 1 || chk.getUTCDate() !== d) return null;
  let hour = 'unknown';
  const rawHour = body ? (body.hour !== undefined && body.hour !== null ? body.hour : (body.birthTime !== undefined && body.birthTime !== null ? body.birthTime : body.birthHour)) : null;
  if (rawHour !== undefined && rawHour !== null && rawHour !== '' && rawHour !== 'unknown') {
    const h = Math.floor(Number(rawHour));
    if (isFinite(h) && h >= 0 && h <= 23) hour = h;
  }
  return { y: y, m: m, d: d, hour: hour };
}

// 사주·중용의 응답 다듬기 — 비어 있는 항목이 많으면 폴백 점괘를 씁니다
function hermitField(v, max) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').replace(/[\"\u201c\u201d]/g, '').trim().slice(0, max);
}
function hermitFromOut(out, mode) {
  const o = out && out.ok && out.obj ? out.obj : null;
  if (mode === 'fortune') {
    if (o) {
      const data = {
        intro: hermitField(o.intro, 90), total: hermitField(o.total, 220),
        luck: hermitField(o.luck, 140), careful: hermitField(o.careful, 140), lucky: hermitField(o.lucky, 90)
      };
      if (data.intro && data.total && data.luck && data.careful) {
        if (!data.lucky) data.lucky = '행운의 색: 하늘색 · 행운의 숫자: 7 · 행운의 시간: 오후';
        return { data: data, fallback: false };
      }
    }
    return { data: HERMIT_FORTUNE_FALLBACK[Math.floor(Math.random() * HERMIT_FORTUNE_FALLBACK.length)], fallback: true };
  }
  if (mode === 'followup') {
    if (o) {
      const answer = hermitField(o.answer, 800);
      if (answer) return { data: { answer: answer }, fallback: false };
    }
    return { data: { answer: HERMIT_FOLLOWUP_FALLBACK[Math.floor(Math.random() * HERMIT_FOLLOWUP_FALLBACK.length)] }, fallback: true };
  }
  if (o) {
    const data = {
      intro: hermitField(o.intro, 90), oheang: hermitField(o.oheang, 520),
      flow: hermitField(o.flow, 420), work: hermitField(o.work, 420),
      love: hermitField(o.love, 420), advice: hermitField(o.advice, 420),
      lucky: hermitField(o.lucky, 110)
    };
    if (data.intro && data.oheang && data.flow && data.work && data.love && data.advice) {
      if (!data.lucky) data.lucky = '행운의 색: 쪽빛 · 행운의 숫자: 4 · 행운의 것: 따뜻한 차 한 잔';
      return { data: data, fallback: false };
    }
  }
  return { data: HERMIT_SAJU_FALLBACK[Math.floor(Math.random() * HERMIT_SAJU_FALLBACK.length)], fallback: true };
}

// 🎱 로또만 뽑았을 때 도인이 곁들이는 덕담 한 줄 (AI 호출 없이 바로)
const HERMIT_LOTTO_LINES = [
  '허허, 번호는 하늘에 맡기고 마음은 가볍게 가지시구려.',
  '이 사람아, 여섯 개가 서로 다른 길을 걸어도 결국 한 바퀴를 도는 법이지.',
  '폭포 물이 바위를 돌아 흐르듯, 오늘은 물 흐르는 대로 두어 보시구려.',
  '욕심을 반쯤 내려놓으면 행운은 그 빈자리에 앉는 법입니다.',
  '허허, 즐기려고 뽑은 번호에 목숨 걸지 마시고 저녁이나 맛있게 드시구려.',
  '동굴 깊은 곳까지 찾아온 정성, 산신령도 보고 계시니 지켜보시구려.',
  '오늘 뽑은 여섯 숫자, 웃으면서 잊어야 복이 따라붙는 법이지요.',
  '번호보다 좋은 건 폭포 소리 듣고 마음 비우는 일이니, 한숨 크게 쉬어 보시구려.'
];
function hermitLottoLine() {
  return HERMIT_LOTTO_LINES[Math.floor(Math.random() * HERMIT_LOTTO_LINES.length)];
}

// 🎱 로또번호 — AI 편향과 규칙성을 전혀 섞지 않고 서버의 암호학적 난수(crypto.getRandomValues)로만
//    1~45 중 중복 없는 6개를 뽑아 오름차순으로 돌려줍니다. (Fisher–Yates + 거절 표집으로 편향 제거)
function hermitLotto() {
  const pool = [];
  for (let i = 1; i <= 45; i++) pool.push(i);
  const buf = new Uint32Array(1);
  for (let i = 0; i < 6; i++) {
    const span = 45 - i;
    const limit = Math.floor(0x100000000 / span) * span;
    let r = 0;
    do { crypto.getRandomValues(buf); r = buf[0]; } while (r >= limit);
    const j = i + (r % span);
    const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
  }
  return pool.slice(0, 6).sort(function (a, b) { return a - b; });
}

/* ------------------------------ 🕵️ 마피아 게임 규칙 ------------------------------ */
const MAFIA_SCENE = 'mafia';
const MAFIA_MIN = 4;               // 이만큼 모이면 시작할 수 있음
const MAFIA_MAX = 7;               // 방 정원
const MAFIA_NIGHT_MS = 60 * 1000;
const MAFIA_DISCUSS_MS = 180 * 1000;
const MAFIA_VOTE_MS = 30 * 1000;
const MAFIA_COUNTDOWN_MS = 3000;
const MAFIA_EARLY_MS = 2000;       // 모두 행동을 마쳤을 때 아침까지
const MAFIA_BRIEF_MS = 3500;       // 아침·처형 결과를 보여 주는 시간
const MAFIA_END_MS = 9000;         // 결과 화면 뒤 대기실로
const MAFIA_ROLE_NAME = { mafia: '마피아', police: '경찰', doctor: '의사', citizen: '시민' };

/* ------------------------------ 🏃 바통터치 술래잡기 규칙 ------------------------------ */
// 야외(outside) 마을 전체가 무대. 동의한 참가자(participants)끼리만 플레이합니다.
const TAG_SCENE = 'outside';
const TAG_MIN = 2;                    // 참가 동의한 사람이 이만큼 모여야 시작
const TAG_COUNTDOWN_MS = 5000;        // 술래 대기·도망자 흩어지기
const TAG_PLAY_MS = 90 * 1000;        // 본 경기 90초
const TAG_TOUCH_RADIUS = 26;          // 이 안에 닿으면 자동 바통터치
const TAG_CATCH_TOLERANCE = 44;       // [✋ 잡기!] 판정 — 클라이언트 34px 버튼에 이동 지연 여유를 더함
const TAG_IMMUNE_MS = 3000;           // 바통을 넘겨준 옛 술래는 3초 동안 다시 잡히지 않음
const TAG_SPEED_MUL = 1.15;           // 술래 이동속도 보정 (클라이언트와 같은 값)

/* ------------------------------ ♠️ 홀덤펍 (텍사스 홀덤) ------------------------------ */
// 2~6인 테이블. 블라인드는 10/20코인으로 작게 잡고, 사람이 적으면 AI 봇이 함께 앉습니다.
const HOLDEM_SCENE = 'holdem';
const HOLDEM_SEATS = 6;
const HOLDEM_SB = 10;                 // 스몰 블라인드
const HOLDEM_BB = 20;                 // 빅 블라인드
const HOLDEM_MIN_BUYIN = 100;
const HOLDEM_MAX_BUYIN = 2000;
const HOLDEM_TURN_MS = 20 * 1000;     // 한 사람의 차례 제한(자동 체크/폴드)
const HOLDEM_NEXT_MS = 6000;          // 판이 끝난 뒤 다음 판까지
const HOLDEM_READY_MS = 1800;         // 모두 준비를 누른 뒤 첫 카드를 돌리기까지
// 연결이 끊겨도(화면 꺼짐·다른 앱 전환) 자리와 칩을 지켜 주는 유예 시간 — 이 안에 돌아오면 그 자리·최신 스택 그대로
const HOLDEM_GRACE_MS = 90 * 1000;
const HOLDEM_CASHOUT_KEY = 'holdemCashout';  // 유저별 미정산 칩 (서버 storage — 잠들어도 안전)
const HOLDEM_SEATS_KEY = 'holdemSeats';      // 유예 중인 자리·스택 스냅샷 (서버 storage — 잠들어도 안전)
const HOLDEM_BOT_STACK = 500;         // 봇이 앉을 때 칩
const HOLDEM_BOT_NAMES = [
  { nick: '타짜 냥이', avatar: 1 },
  { nick: '신사 곰돌이', avatar: 0 },
  { nick: '포커 여우', avatar: 2 },
  { nick: '만년 베테랑', avatar: 4 },
  { nick: '행운의 토끼', avatar: 5 }
];
const HOLDEM_HAND_NAME = {
  9: '스트레이트 플러시', 8: '포카드', 7: '풀하우스', 6: '플러시',
  5: '스트레이트', 4: '트리플', 3: '투페어', 2: '원페어', 1: '하이카드'
};

// 52장 덱과 족보 계산은 순수 함수로 — 마피아처럼 서버가 판을 진행합니다.
function holdemNewDeck() {
  const suits = ['s', 'h', 'd', 'c'];
  const ranks = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];
  const deck = [];
  suits.forEach(function (s) { ranks.forEach(function (r) { deck.push(r + s); }); });
  return shuffleInPlace(deck);
}

function holdemRankOf(card) {
  const r = String(card || '')[0];
  if (r === 'A') return 14;
  if (r === 'K') return 13;
  if (r === 'Q') return 12;
  if (r === 'J') return 11;
  if (r === 'T') return 10;
  const n = Number(r);
  return isFinite(n) ? n : 0;
}

// 5장짜리 족보 하나를 숫자 점수로 (높을수록 강한 패)
function holdemScore5(cards) {
  const ranks = cards.map(holdemRankOf).sort(function (a, b) { return b - a; });
  const suits = cards.map(function (c) { return String(c)[1]; });
  const flush = suits.every(function (s) { return s === suits[0]; });
  const uniq = ranks.filter(function (r, i) { return ranks.indexOf(r) === i; });
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (uniq[0] - uniq[4] === 4) straightHigh = uniq[0];
    else if (uniq[0] === 14 && uniq[1] === 5) straightHigh = 5;  // A-2-3-4-5
  }
  const counts = {};
  ranks.forEach(function (r) { counts[r] = (counts[r] || 0) + 1; });
  const groups = Object.keys(counts).map(Number).sort(function (a, b) {
    return counts[b] - counts[a] || b - a;
  });
  const kick = function (skip) {
    const out = [];
    groups.forEach(function (r) { if (counts[r] === 1) out.push(r); });
    return out.slice(skip || 0);
  };
  const pack = function (cat, a, b, c, d, e) {
    return (((((cat * 20 + (a || 0)) * 20 + (b || 0)) * 20 + (c || 0)) * 20 + (d || 0)) * 20 + (e || 0));
  };
  if (straightHigh && flush) return { cat: 9, score: pack(9, straightHigh) };
  if (counts[groups[0]] === 4) {
    const k = groups.filter(function (r) { return counts[r] === 1; })[0] || 0;
    return { cat: 8, score: pack(8, groups[0], k) };
  }
  const trips = groups.filter(function (r) { return counts[r] === 3; });
  const pairs = groups.filter(function (r) { return counts[r] === 2; });
  if (trips.length && pairs.length) return { cat: 7, score: pack(7, trips[0], pairs[0]) };
  if (flush) return { cat: 6, score: pack(6, ranks[0], ranks[1], ranks[2], ranks[3], ranks[4]) };
  if (straightHigh) return { cat: 5, score: pack(5, straightHigh) };
  if (trips.length) {
    const k = kick();
    return { cat: 4, score: pack(4, trips[0], k[0] || 0, k[1] || 0) };
  }
  if (pairs.length >= 2) {
    const k = kick();
    return { cat: 3, score: pack(3, pairs[0], pairs[1], k[0] || 0) };
  }
  if (pairs.length === 1) {
    const k = kick();
    return { cat: 2, score: pack(2, pairs[0], k[0] || 0, k[1] || 0, k[2] || 0) };
  }
  return { cat: 1, score: pack(1, ranks[0], ranks[1], ranks[2], ranks[3], ranks[4]) };
}

// 5~7장 중 가장 강한 5장 조합
function holdemBest(cards) {
  const list = (cards || []).filter(Boolean);
  if (list.length < 5) {
    // 아직 5장이 안 모였을 때는 있는 패로만 이름을 붙입니다(화면 표시용)
    if (list.length === 4) return { cat: 1, score: 0, name: '—', best: list.slice() };
    return { cat: 0, score: -1, name: '—', best: list.slice() };
  }
  let best = null, bestCombo = null;
  for (let a = 0; a < list.length - 4; a++) {
    for (let b = a + 1; b < list.length - 3; b++) {
      for (let c = b + 1; c < list.length - 2; c++) {
        for (let d = c + 1; d < list.length - 1; d++) {
          for (let e = d + 1; e < list.length; e++) {
            const combo = [list[a], list[b], list[c], list[d], list[e]];
            const r = holdemScore5(combo);
            if (!best || r.score > best.score) { best = r; bestCombo = combo; }
          }
        }
      }
    }
  }
  return { cat: best.cat, score: best.score, name: HOLDEM_HAND_NAME[best.cat] || '—', best: bestCombo || [] };
}

// 나무위키 마을 마피아 규칙 기반 인원별 직업 배분
function mafiaRolePlan(n) {
  if (n <= 4) return ['mafia', 'doctor', 'citizen', 'citizen'];
  if (n === 5) return ['mafia', 'police', 'doctor', 'citizen', 'citizen'];
  if (n === 6) return ['mafia', 'mafia', 'police', 'doctor', 'citizen', 'citizen'];
  return ['mafia', 'mafia', 'police', 'doctor', 'citizen', 'citizen', 'citizen'];
}

function shuffleInPlace(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = list[i]; list[i] = list[j]; list[j] = t;
  }
  return list;
}

// 연못에서 낚는 물고기 (shop-data.js와 같은 이름) — 전설어만 마을에 소식이 퍼집니다
const FISH = {
  crucian: { name: '붕어', rarity: 'common' },
  minnow: { name: '피라미', rarity: 'common' },
  carp: { name: '잉어', rarity: 'common' },
  loach: { name: '미꾸라지', rarity: 'common' },
  trout: { name: '송어', rarity: 'uncommon' },
  catfish: { name: '메기', rarity: 'uncommon' },
  sweetfish: { name: '은어', rarity: 'uncommon' },
  brocade: { name: '비단잉어', rarity: 'rare' },
  rainbow: { name: '무지개송어', rarity: 'rare' },
  golden: { name: '황금잉어', rarity: 'legend' },
  // 🌊 남쪽 해변 바다 물고기 (shop-data.js의 hab: 'sea' 무리와 같은 이름)
  sardine: { name: '정어리', rarity: 'common' },
  mackerel: { name: '고등어', rarity: 'common' },
  squid: { name: '오징어', rarity: 'common' },
  anchovy: { name: '멸치', rarity: 'common' },
  bream: { name: '도미', rarity: 'uncommon' },
  rockfish: { name: '우럭', rarity: 'uncommon' },
  seahorse: { name: '해마', rarity: 'uncommon' },
  tuna: { name: '참치', rarity: 'rare' },
  sunfish: { name: '개복치', rarity: 'rare' },
  swordfish: { name: '황새치', rarity: 'legend' }
};

// 집에 놓을 수 있는 가구 — w·h는 방(14×10칸)에서 차지하는 칸 수
// (shop-data.js의 FURNITURE와 같은 칸 수·가격·flat·sit — 100% 같은 표를 유지합니다. 산 만큼 여러 개 놓을 수 있어요.)
const FURNITURE = {
  // 🪑 공방 쇼룸 가구 — shop-data.js의 FURNITURE와 같은 칸 수 (2026-12-18 판매 시작)
  show_bed: { w: 3, h: 3, flat: false, sit: 'lie', price: 300 },
  show_night: { w: 1, h: 1, flat: false, price: 90 },
  show_table: { w: 3, h: 1, flat: false, price: 210 },
  show_chair: { w: 1, h: 1, flat: false, sit: 'sit', price: 80 },
  show_shelf: { w: 2, h: 1, flat: false, price: 190 },
  show_rug_apricot: { w: 4, h: 2, flat: true, price: 170 },
  show_rug_sage: { w: 4, h: 2, flat: true, price: 170 },
  show_rug_runner: { w: 1, h: 4, flat: true, price: 130 },
  bed: { w: 2, h: 2, flat: false, sit: 'lie', price: 150 },
  sofa: { w: 2, h: 1, flat: false, sit: 'sit', price: 180 },
  // 🛋️ 포근한 소파·반려동물 집·오디오·벽난로·피아노·욕실 세트 13종 (2026-12-20)
  plush_sofa: { w: 3, h: 1, flat: false, sit: 'sit', price: 300 },
  cat_tower: { w: 1, h: 2, flat: false, price: 220 },
  dog_house: { w: 1, h: 1, flat: false, price: 160 },
  hamster_cage: { w: 1, h: 1, flat: false, price: 140 },
  rabbit_hutch: { w: 2, h: 1, flat: false, price: 180 },
  retro_audio: { w: 2, h: 1, flat: false, price: 240 },
  fireplace: { w: 2, h: 1, flat: false, price: 260 },
  upright_piano: { w: 2, h: 1, flat: false, price: 320 },
  giant_teddy: { w: 1, h: 1, flat: false, price: 150 },
  ceramic_bathtub: { w: 2, h: 1, flat: false, price: 240 },
  bathroom_sink: { w: 1, h: 1, flat: false, price: 160 },
  toilet: { w: 1, h: 1, flat: false, price: 130 },
  partition_wall: { w: 2, h: 1, flat: false, price: 110 },
  table: { w: 2, h: 1, flat: false, price: 100 },
  plant: { w: 1, h: 1, flat: false, price: 60 },
  rug: { w: 2, h: 2, flat: true, price: 80 },
  fridge: { w: 1, h: 1, flat: false, price: 160 },
  sink: { w: 2, h: 1, flat: false, price: 180 },
  coffee: { w: 1, h: 1, flat: false, price: 140 },
  vanity: { w: 1, h: 1, flat: false, price: 150 },
  wardrobe: { w: 2, h: 1, flat: false, price: 200 },
  hanger: { w: 1, h: 1, flat: false, price: 100 },
  tv: { w: 2, h: 1, flat: false, price: 220 },
  chair: { w: 1, h: 1, flat: false, sit: 'sit', price: 60 },
  desk: { w: 2, h: 1, flat: false, price: 150 },
  round_table: { w: 2, h: 2, flat: false, price: 180 },
  bookshelf: { w: 2, h: 1, flat: false, price: 160 },
  stove: { w: 1, h: 1, flat: false, price: 240 },
  box: { w: 1, h: 1, flat: false, price: 200 },
  // 🛋️ 1·2·3층 집에 기본으로 놓여 있던 바닥 가구 — 집 주인이 옮기거나 회수할 수 있게 FURNITURE에 편입 (2026-12-19)
  lamp_floor: { w: 1, h: 1, flat: false, price: 90 },
  pot: { w: 1, h: 1, flat: false, price: 70 },
  shelf: { w: 2, h: 1, flat: false, price: 170 }
};
const ROOM_W = 14, ROOM_H = 10;// 한 집에 놓을 수 있는 가구 수 — 종류별로 여러 개를 쌓아도 넉넉하게
const MAX_FURNITURE = 64;
// 🐾 반려동물 집 가구 — 이 가구에는 내 반려동물 한 마리를 배정해 그 가구가 놓인 층에서 머물게 합니다.
// (shop-data.js의 window.PET_FURNITURE와 같은 목록)
const PET_FURNITURE_IDS = ['cat_tower', 'dog_house', 'hamster_cage', 'rabbit_hutch'];
// 집마다 처음 한 번 기본으로 넣어 주는 가구 (예전엔 벽에 고정돼 있던 책장·화분)
const DEFAULT_FURNITURE = [
  { id: 'bookshelf', x: 1, y: 3, rot: 0 },
  { id: 'plant', x: 12, y: 3, rot: 0 }
];

// 🛋️ 1·2·3층 집 기본 바닥 가구 — world.js HOUSE_ROOMS(1층)·upper(2)·upper(3)에 그림으로 놓여 있던
// 바닥 가구 그대로입니다(창문·벽시계·액자·벽선반·현관 매트·계단은 건축 구조·벽 장식이라 고정이라 넣지 않습니다).
// x, y는 world.js의 중심·바닥 좌표(타일) — 편입할 때 실제 그려지던 자리에 가장 가까운 정수 타일로 맞춥니다.
const HOUSE_DEFAULT_FURN = (function () {
  const lamp1F = {
    'house-1': { x: 12.2, y: 7.6 }, 'house-2': { x: 3.0, y: 7.8 },
    'house-6': { x: 12.2, y: 7.6 }, 'house-7': { x: 3.0, y: 7.8 },
    'house-8': { x: 12.2, y: 7.6 }, 'house-9': { x: 12.2, y: 7.6 }
  };
  const upper2 = [
    { id: 'lamp_floor', x: 3.0, y: 3.8, rot: 0 },
    { id: 'rug', x: 7.0, y: 6.4, rot: 0 },
    { id: 'plant', x: 12.6, y: 3.9, rot: 0 }
  ];
  const upper3 = [
    { id: 'shelf', x: 12.2, y: 3.9, rot: 0 },
    { id: 'plant', x: 1.6, y: 3.8, rot: 0 },
    { id: 'rug', x: 7.0, y: 6.6, rot: 0 },
    { id: 'chair', x: 9.8, y: 6.2, rot: 0 },
    { id: 'pot', x: 12.8, y: 8.8, rot: 0 },
    { id: 'lamp_floor', x: 2.0, y: 6.4, rot: 0 }
  ];
  const out = {};
  HOUSE_IDS.forEach(function (h) {
    out[h] = lamp1F[h] ? [{ id: 'lamp_floor', x: lamp1F[h].x, y: lamp1F[h].y, rot: 0 }] : [];
    out[h + '-2'] = upper2.map(function (d) { return Object.assign({}, d); });
    out[h + '-3'] = upper3.map(function (d) { return Object.assign({}, d); });
  });
  return out;
})();

// 🧱 벽지·바닥재 — shop-data.js의 WALLPAPERS / FLOORS와 같은 id만 받습니다.
// 집 주인이 바꾸면 집별로 storage에 남겨 두어 다른 사람이 놀라 와도·새로고침해도 그대로 보입니다.
const WALL_IDS = ['wall_default', 'wall_showroom', 'wall_dot', 'wall_check', 'wall_floral', 'wall_wood', 'wall_brick', 'wall_wave'];
const FLOOR_IDS = ['floor_default', 'floor_showroom', 'floor_tile', 'floor_checker', 'floor_marble', 'floor_carpet', 'floor_stone', 'floor_darkwood'];

// 텃밭 — 오른쪽 밭 열두 칸(plot-1~plot-12) + 서쪽 밭 여덟 칸(fplot-1~fplot-8).
// 밭에는 야채·식물류만 심고(나무 과일은 심을 수 없음), 60초마다 한 번씩 모두 다섯 번 수확합니다.
const FARM_PLOTS = [
  'plot-1', 'plot-2', 'plot-3', 'plot-4', 'plot-5', 'plot-6',
  'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
  'fplot-1', 'fplot-2', 'fplot-3', 'fplot-4', 'fplot-5', 'fplot-6',
  'fplot-7', 'fplot-8'
];
const FARM_ITEMS = ['carrot', 'cabbage', 'herb', 'mushroom'];
// 예전에 사과·복숭아를 심어 둔 밭은 그대로 수확할 수 있게 함께 인정합니다(새로 심는 것은 위 네 가지만).
const FARM_ITEMS_LEGACY = ['apple', 'peach'];
const FARM_GROW_MS = 60 * 1000;
const FARM_HARVEST_MAX = 5;     // 한 밭에서 모두 다섯 번 수확하면 다시 빈 밭
// 🌅 매일 이 시각(한국 시간) 에 밭을 새로 시작합니다 — 그 전에 심어 둔 작물은 모두 사라집니다.
const FARM_RESET_HOUR = 8;

// 🌾🌼🍊 마을에 저절로 자라는 수확물 — 밀밭 12포기 · 채집물 6곳 · 열매 맺은 나무 6그루.
// world.js의 오브젝트 id와 짝이 되는 표입니다(여기에 없는 id는 받지 않습니다).
// 누가 하나를 수확하면 서버가 그 시각을 남겨 두고, 60초 뒤 마을의 모든 사람에게 함께 다시 자랍니다.
const WORLD_CROP_MS = 60 * 1000;
// 채집물별 리젠 시간 — 유목(3곳 · 30초)과 발광버섯(8곳 · 45초)은 20개 모으기가 지나치게 답답하지 않게 짧게 잡습니다.
const WORLD_CROP_MS_BY_ITEM = { driftwood: 30 * 1000, glow_mushroom: 45 * 1000 };
function worldCropMs(id) {
  return WORLD_CROP_MS_BY_ITEM[WORLD_CROPS[id]] || WORLD_CROP_MS;
}
const WORLD_CROPS = {
  w1: 'wheat', w2: 'wheat', w3: 'wheat', w4: 'wheat', w5: 'wheat', w6: 'wheat',
  w7: 'wheat', w8: 'wheat', w9: 'wheat', w10: 'wheat', w11: 'wheat', w12: 'wheat',
  g1: 'apple', g2: 'peach', g3: 'carrot', g4: 'cabbage', g5: 'herb', g6: 'mushroom',
  ft1: 'tangerine', ft2: 'apple', ft3: 'pear', ft4: 'cherry', ft5: 'tangerine', ft6: 'pear',
  // 🍊 동쪽 공원·과수원 나무 5그루 (2026-12-18)
  ft7: 'apple', ft8: 'peach', ft9: 'cherry', ft10: 'tangerine', ft11: 'pear',
  // 🌿 동쪽 공원과 마을 서쪽·북쪽·중앙·동쪽 풀밭에 흩어 둔 채집 식물 (허브·버섯·당근·양배추)
  g7: 'herb', g8: 'mushroom', g9: 'herb', g10: 'mushroom', g11: 'herb',
  g12: 'carrot', g13: 'carrot', g14: 'carrot',
  g15: 'cabbage', g16: 'cabbage', g17: 'cabbage',
  g18: 'mushroom',
  // 🏖️ 남쪽·동쪽 해변 채집물 (조개·불가사리·산호·소라·성게·진주)
  b1: 'shell', b2: 'starfish', b3: 'coral', b4: 'conch', b5: 'urchin', b6: 'pearl',
  b7: 'shell', b8: 'starfish', b9: 'coral', b10: 'conch', b11: 'pearl',
  // 🪵 남쪽 해변 유목(d1~d3) — 총 3개만 흩어 놓고 30초마다 다시 밀려옵니다 (2026-12-20)
  d1: 'driftwood', d2: 'driftwood', d3: 'driftwood',
  // ✨🪨 비밀 동굴 채집물 — 발광 버섯(c1~c4 · c10~c13) · 석순(c5~c9) (2026-12-20: 발광버섯 8곳으로 늘림)
  c1: 'glow_mushroom', c2: 'glow_mushroom', c3: 'glow_mushroom', c4: 'glow_mushroom',
  c10: 'glow_mushroom', c11: 'glow_mushroom', c12: 'glow_mushroom', c13: 'glow_mushroom',
  c5: 'stalagmite', c6: 'stalagmite', c7: 'stalagmite', c8: 'stalagmite', c9: 'stalagmite'
};
const WORLD_CROP_IDS = Object.keys(WORLD_CROPS);

const ITEMS = {
  clover: '네잎클로버',
  postcard: '빨간 우체통 엽서',
  bread: '따끈한 단팥빵',
  churu: '길고양이 간식 츄르',
  coin: '반짝이는 동전',
  dandelion: '노란 민들레',
  boat: '작은 종이배',
  key: '녹슨 옛날 열쇠',
  camera: '일회용 필름 카메라',
  strawberry: '텃밭 딸기'
};
const ITEM_IDS = Object.keys(ITEMS);

// ⛺ 동쪽 캠핑장 자판기·모닥불 굽기 — public/shop-data.js의 CAMP_SHOP·CAMP_GRILL과 같은 표입니다.
// (가방·코인은 브라우저에 있고, 서버는 굽기 시작을 같은 장면 사람들에게 알려 주고 /health에 목록을 보여 줍니다)
const CAMP_SHOP = {
  marshmallow_raw: { name: '생 마시멜로', price: 12 },
  sweetpotato_raw: { name: '생 고구마', price: 14 }
};
const CAMP_GRILL = {
  marshmallow_raw: { dish: 'marshmallow', name: '구운 마시멜로', ms: 1600 },
  sweetpotato_raw: { dish: 'sweetpotato', name: '군고구마', ms: 2000 },
  // 🐟 모닥불 생선구이 5종 — 남쪽 해변에서 낚은 물고기를 가방 어망에서 꺼내 구웁니다 (2026-12-19)
  mackerel: { dish: 'grilled_mackerel', name: '구운 고등어', ms: 1800 },
  squid: { dish: 'grilled_squid', name: '통오징어 구이', ms: 1800 },
  trout: { dish: 'grilled_trout', name: '송어 소금구이', ms: 2000 },
  bream: { dish: 'grilled_bream', name: '도미 통구이', ms: 2000 },
  sweetfish: { dish: 'grilled_sweetfish', name: '은어 숯불구이', ms: 2200 }
};
// 날 수 있는 생 간식·생선(원재료) + 완성된 구운 간식·생선구이(먹기/팔기 목록)
const CAMP_FOODS = Array.from(new Set(
  Object.keys(CAMP_SHOP).concat(Object.keys(CAMP_GRILL)).concat(Object.keys(CAMP_GRILL).map(function (k) { return CAMP_GRILL[k].dish; }))
));

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8' }
  });
}

// API 키에서 파생한 짧은 토큰 — /jazz-ai 를 아무나 부르지 못하게 합니다 (키 값은 밖으로 나가지 않습니다)
async function jazzToken(env) {
  const key = (env && env.GEMINI_API_KEY) || '';
  const data = new TextEncoder().encode('lowtide:' + key);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).slice(0, 12).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
}

// Gemini 호출 한 번 — 워커 런타임(대행 경로)과 Durable Object가 같은 규칙을 씁니다
// spec(선택): { system, schema, required, maxTok } — 재즈바 마스터 외에 도인(운세·사주)도 같은 대행 통로를 씁니다.
//   (spec이 없으면 기존처럼 재즈바 마스터의 JAZZ_SYSTEM·{say, memo} 형식 그대로)
async function geminiOnce(env, prompt, thinking, model, maxTok, apiVer, timeoutMs, specArg) {
  const key = env && env.GEMINI_API_KEY;
  if (!key || !prompt) return { ok: false, rejected: true, error: 'no-key' };
  const spec = specArg || null;
  const useModel = model || JAZZ_MODEL;
  // 분당 호출 수 보호 — 이 선을 넘으면 구글을 부르지 않고 바로 돌아갑니다
  if (callsThisMinute() >= CALL_MAX_PER_MIN) {
    return { ok: false, status: 429, error: 'local-rate', body: 'local rate limit', thinking: !!thinking, model: useModel };
  }
  callStamps.push(Date.now());
  const url = 'https://generativelanguage.googleapis.com/' + (apiVer || 'v1beta') + '/models/' + useModel + ':generateContent?key=' + encodeURIComponent(key);
  const gen = {
    temperature: 0.9,
    maxOutputTokens: maxTok || (spec && spec.maxTok) || 900,   // 생각(thinking) 토큰도 이 안에서 쓰므로 넉넉히
    responseMimeType: 'application/json',
    responseSchema: (spec && spec.schema) || {
      type: 'OBJECT',
      properties: { say: { type: 'STRING' }, memo: { type: 'STRING' }, shared_memo: { type: 'STRING' } },
      required: ['say']
    }
  };
  // 2026-12-17: gemini-3.5-flash-lite는 thinkingConfig를 넣으면 400 INVALID_ARGUMENT로 거부합니다.
  // (thinking 설정 없이 부르면 정상) — 그래서 thinkingConfig는 보내지 않습니다.
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs || JAZZ_TIMEOUT_MS) : null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: spec ? spec.system : JAZZ_SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: gen
      }),
      signal: ctrl ? ctrl.signal : undefined
    });
    if (!res.ok) {
      let body = '';
      try { body = (await res.text()).slice(0, 300); } catch (e) {}
      // 모델이 닫혔거나(404) 몰렸으면(503) geminiCall이 다음 후보로 넘어갑니다
      return { ok: false, status: res.status, body: body, thinking: !!thinking, model: useModel };
    }
    const data = await res.json();
    const cand = data && data.candidates && data.candidates[0];
    const parts = (cand && cand.content && cand.content.parts) || [];
    let txt = '';
    parts.forEach(function (p) { if (p && typeof p.text === 'string') txt += p.text; });
    txt = txt.trim();
    if (!txt) return { ok: false, error: 'empty', finish: (cand && cand.finishReason) || null, model: useModel, thinking: !!thinking };
    let obj = null;
    try { obj = JSON.parse(txt); } catch (e) {
      const m = txt.match(/\{[\s\S]*\}/);
      if (m) { try { obj = JSON.parse(m[0]); } catch (e2) { obj = null; } }
    }
    // 도인(운세·사주)처럼 정해진 항목이 다 있어야 하는 응답은 빈 항목이 있으면 실패로 보고 다른 모델로 갈아타게 합니다
    if (spec && spec.required) {
      const props = (spec.schema && spec.schema.properties) || {};
      const missing = spec.required.filter(function (k) {
        if (!obj) return true;
        // 해적 선장의 affinity_up처럼 boolean 항목은 true/false가 실제로 들어 있는지 확인합니다
        if (props[k] && props[k].type === 'BOOLEAN') return typeof obj[k] !== 'boolean';
        return !(obj && typeof obj[k] === 'string' && obj[k].trim());
      });
      if (missing.length) return { ok: false, error: 'bad-json', finish: (cand && cand.finishReason) || null, model: useModel, thinking: !!thinking };
    }
    const say = obj && typeof obj.say === 'string' ? obj.say.trim() : (spec ? '' : txt);
    if (!spec && !say) return { ok: false, error: 'no-say', thinking: !!thinking };
    const memo = obj && typeof obj.memo === 'string' ? obj.memo.trim() : '';
    const sharedMemo = obj && typeof obj.shared_memo === 'string' ? obj.shared_memo.trim() : '';
    return { ok: true, say: say.slice(0, spec ? 400 : 200), memo: memo, shared_memo: sharedMemo, obj: obj };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e), thinking: !!thinking };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// 대화 한 번 — 구글 쪽이 잠깐 몰리면(503)·한도(429)·시간초과·빈 응답이 오므로,
// 같은 모델만 재시도하지 않고 **다른 모델로 즉시 갈아탑니다**.
//   ① 주 모델이 503처럼 빨리 실패하면 곧바로 예비 모델을 부릅니다.
//   ② 주 모델이 느리게 침묵하면 2.4초 뒤에 예비 모델을 함께 띄워 먼저 온 정상 답을 씁니다.
//   ③ 둘 다 실패하면 마지막 후보 한 번, 그리고 잠깐 쉬었다 주 모델 한 번 더.
// 이렇게 해야 503 폭주 때 폴백 대사('잠깐 잔 닦느라 못 들었어요')로 떨어지는 일이 크게 줄어듭니다.
function jazzRetryable(out) {
  if (!out) return true;
  if (!out.status) return true;
  return out.status === 400 || out.status === 404 || out.status === 429 || out.status >= 500 ||
    out.error === 'empty' || out.error === 'no-say';
}

// 여러 호출 중 '정상 답'이 가장 먼저 도착한 것을 고릅니다 (모두 실패하면 null)
function firstOk(promises) {
  return new Promise(function (resolve) {
    let left = promises.length;
    let done = false;
    promises.forEach(function (p) {
      Promise.resolve(p).then(function (out) {
        if (done) return;
        if (out && out.ok) { done = true; resolve(out); return; }
        if (--left === 0) { done = true; resolve(null); }
      }, function () { if (!done && --left === 0) { done = true; resolve(null); } });
    });
  });
}

// 🚦 무료 한도 보호 — 실패했을 때 여러 모델로 동시에 뻗으면 같은 프로젝트의 분당 한도(429)를
// 스스로 태워 다음 대화까지 줄줄이 폴백으로 떨어집니다. 그래서 1분 호출 수를 세고, 줄인 채로 답합니다.
// (정상 대화는 한 마디에 1회만 부르므로 이 한도에 거의 닿지 않습니다)
const CALL_WINDOW_MS = 60000;
const CALL_MAX_PER_MIN = 12;
let callStamps = [];
function callsThisMinute() {
  const now = Date.now();
  while (callStamps.length && now - callStamps[0] > CALL_WINDOW_MS) callStamps.shift();
  return callStamps.length;
}

// ⏱️ 응답 지연 스파이크 대응 (2026-12-18)
//   구글이 몰리면 첫 토큰이 8~9초까지 늦게 오는데, 예전엔 주 모델 9초·예비 2.4초 뒤 투입이라
//   느린 답이 제한 시간을 넘겨 폴백 대사로 떨어졌습니다. 이제
//     · 주 모델은 11초까지 기다려 8~9초대 답도 살리고
//     · 예비 모델은 1.4초 뒤 함께 띄워 먼저 온 답을 쓰며
//     · 두 후보가 모두 실패하면 세 번째(8초) → 0.7초 쉬었다 주 모델 한 번 더(6초) 시도합니다.
//   한 마디에 구글을 부르는 횟수는 최대 4회, 분당 12회 상한은 그대로 지킵니다.
const JAZZ_MAIN_TIMEOUT_MS = 11000;
const JAZZ_BACKUP_DELAY_MS = 1400;
const JAZZ_BACKUP_TIMEOUT_MS = 10000;
const JAZZ_THIRD_TIMEOUT_MS = 8000;
const JAZZ_LAST_TIMEOUT_MS = 6000;
const JAZZ_LAST_HOLD_MS = 700;

async function geminiCall(env, prompt, specArg) {
  const spec = specArg || null;
  const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  const t0 = Date.now();
  // 어떤 모델이 왜 실패했는지 한 마디 안의 모든 시도를 모아 둡니다(폴백 사유 기록용)
  const tries = [];
  const start = function (model, timeoutMs) {
    return geminiOnce(env, prompt, false, model, (spec && spec.maxTok) || 900, null, timeoutMs, spec).then(function (out) {
      tries.push({
        model: model, ok: !!(out && out.ok), status: (out && out.status) || null,
        error: (out && out.error) || null, finish: (out && out.finish) || null,
        body: String((out && out.body) || '').slice(0, 160)
      });
      return out;
    }, function (e) {
      tries.push({ model: model, ok: false, error: 'throw:' + String((e && e.message) || e).slice(0, 80) });
      return { ok: false, error: 'throw', model: model };
    });
  };
  const done = function (out) {
    if (out && typeof out === 'object') { out.tries = tries; out.tookMs = Date.now() - t0; }
    return out;
  };
  const first = start(JAZZ_MODELS[0], JAZZ_MAIN_TIMEOUT_MS);
  let early = null;
  try {
    early = await Promise.race([first, sleep(JAZZ_BACKUP_DELAY_MS).then(function () { return { slow: true }; })]);
  } catch (e) { early = null; }
  if (early && early.ok) return done(early);
  // 열쇠·권한 문제는 다른 모델도 똑같이 실패하니 그대로 돌려줍니다
  if (early && early.rejected) return done(early);
  // 429(분당·일일 한도) — 다른 모델도 같은 프로젝트 한도라 함께 막힐 때가 많습니다.
  // 이때 여러 모델로 동시에 뻗으면 한도를 스스로 더 태우므로, 다른 모델 하나로만 한 번 더 시도합니다.
  if (early && !early.slow && early.status === 429) {
    await sleep(1200);
    return done(await start(JAZZ_MODELS[1], JAZZ_BACKUP_TIMEOUT_MS));
  }
  if (early && !early.slow && early.status && early.status < 500 &&
      early.status !== 404 && early.status !== 400) {
    return done(early);
  }
  // 주 모델이 빨리 실패했으면 바로, 침묵하고 있으면 1.4초를 기다린 뒤 예비 모델을 함께 부릅니다
  const backup = start(JAZZ_MODELS[1], JAZZ_BACKUP_TIMEOUT_MS);
  const best = await firstOk([first, backup]);
  if (best) return done(best);
  // 두 후보가 모두 실패 — 분당 여유가 있으면 세 번째 모델, 그래도 안 되면 주 모델을 한 번 더
  if (callsThisMinute() <= CALL_MAX_PER_MIN - 2) {
    const third = await start(JAZZ_MODELS[2], JAZZ_THIRD_TIMEOUT_MS);
    if (third && third.ok) return done(third);
    if (callsThisMinute() <= CALL_MAX_PER_MIN - 1) {
      await sleep(JAZZ_LAST_HOLD_MS);
      return done(await start(JAZZ_MODELS[0], JAZZ_LAST_TIMEOUT_MS));
    }
    return done(third);
  }
  return done({ ok: false, status: 503, error: 'gave-up', body: 'rate budget low' });
}

/* ------------------------------------------------------------------ 🌎 지역 제한 우회 */
// 2026-12-18 실서버 확인 — 손님 휴대폰이 Cloudflare의 미지원 지역 PoP(예: 홍콩 HKG)로
// 라우팅되면 /jazz-ai 가 그 PoP에서 Gemini를 부르다 `400 User location is not supported`로
// 떨어졌습니다(우리 검수 환경은 미국 PoP라 똑같은 프롬프트가 성공했습니다).
// 그래서 **미국 서부(locationHint 'wnam')에 만든 전용 Durable Object**가 Gemini를 대신 부르게 합니다.
// DO는 한 곳(미국 서부)에서만 돌기 때문에, 어느 PoP로 들어온 손님이든 호출은 항상 미국에서 나갑니다.
const JAZZ_PROXY_NAME = 'jazz-us-west-1';

async function jazzGenerate(env, prompt, kind) {
  const spec = (kind && HERMIT_SPECS[kind]) ? HERMIT_SPECS[kind] : null;
  let proxyErr = null;
  // 1) 미국 서부 DO — 지역 제한을 피하는 본선
  if (env && env.JAZZ_AI) {
    try {
      const id = env.JAZZ_AI.idFromName(JAZZ_PROXY_NAME);
      const stub = env.JAZZ_AI.get(id, { locationHint: 'wnam' });
      const res = await stub.fetch(new Request('https://do/generate', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-jazz-internal': '1' },
        body: JSON.stringify({ prompt: prompt, kind: kind || '' })
      }));
      const data = await res.json();
      if (data && data.ok) {
        data.via = 'us-do';
        return data;
      }
      proxyErr = data ? { status: data.status || null, error: data.error || 'proxy-fail', body: String(data.body || '').slice(0, 200) } : null;
    } catch (e) {
      proxyErr = { error: 'proxy:' + String((e && e.message) || e).slice(0, 120) };
    }
  }
  // 2) 예비 — 이 워커가 돌고 있는 PoP에서 직접 (미국 PoP로 들어온 손님이면 여기서도 통과합니다)
  const out = await geminiCall(env, prompt, spec);
  if (out && out.ok) { out.via = out.via || 'edge'; return out; }
  if (out && typeof out === 'object' && proxyErr) out.proxyErr = proxyErr;
  return out;
}

// 🌎 미국 서부에 고정된 Gemini 대행 Durable Object (저장소를 쓰지 않습니다)
export class JazzAi {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(request) {
    const url = new URL(request.url);
    // 어느 지역에서 도는지 확인 — cdn-cgi/trace 의 loc/colo (검수용)
    if (url.pathname === '/where') {
      let loc = '', colo = '';
      try {
        const r = await fetch('https://www.cloudflare.com/cdn-cgi/trace');
        const text = await r.text();
        const m1 = /^loc=(.*)$/m.exec(text);
        const m2 = /^colo=(.*)$/m.exec(text);
        loc = m1 ? m1[1].trim() : '';
        colo = m2 ? m2[1].trim() : '';
      } catch (e) { loc = 'err'; }
      return json({ ok: true, loc: loc, colo: colo, name: JAZZ_PROXY_NAME });
    }
    if (url.pathname !== '/generate') return json({ ok: false, error: 'not-found' }, 404);
    let body = null;
    try { body = await request.json(); } catch (e) { body = null; }
    const prompt = body && typeof body.prompt === 'string' ? body.prompt : '';
    if (!prompt) return json({ ok: false, error: 'empty-prompt' }, 200);
    const kind = body && typeof body.kind === 'string' ? body.kind : '';
    const spec = HERMIT_SPECS[kind] || null;
    const out = await geminiCall(this.env, prompt, spec);
    return json({
      ok: !!out.ok,
      say: out.ok ? String(out.say || '') : '',
      memo: out.ok ? String(out.memo || '') : '',
      shared_memo: out.ok ? String(out.shared_memo || '') : '',
      obj: (out.ok && out.obj && typeof out.obj === 'object') ? out.obj : null,
      status: out.status || null,
      error: out.error || null,
      finish: out.finish || null,
      model: out.model || null,
      body: String(out.body || '').slice(0, 200),
      tries: out.tries || null,
      tookMs: out.tookMs || null
    }, 200);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') {
        return new Response('이 경로는 WebSocket 연결만 받습니다.', {
          status: 426,
          headers: { 'content-type': 'text/plain; charset=utf-8' }
        });
      }
      const id = env.VILLAGE_ROOM.idFromName(ROOM_NAME);
      return env.VILLAGE_ROOM.get(id).fetch(request);
    }

    // 📲 캐릭터 이어하기 — 내보내기(코드 발급) · 확인(닉네임만) · 불러오기(코드 사용)
    //    실제 보관·만료·일회성 처리는 마을 방(VillageRoom)의 ctx.storage가 맡습니다.
    if ((url.pathname === '/transfer/export' || url.pathname === '/transfer/peek' || url.pathname === '/transfer/import') && request.method === 'POST') {
      try {
        let body = null;
        try { body = await request.json(); } catch (e) { body = null; }
        const id = env.VILLAGE_ROOM.idFromName(ROOM_NAME);
        const stub = env.VILLAGE_ROOM.get(id);
        const doPath = url.pathname === '/transfer/export' ? '/transfer-export'
          : url.pathname === '/transfer/import' ? '/transfer-import' : '/transfer-peek';
        const r = await stub.fetch(new Request('https://do' + doPath, {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body || {})
        }));
        const data = await r.json();
        return json(data && typeof data === 'object' ? data : { ok: false, error: 'server' }, 200);
      } catch (e) {
        return json({ ok: false, error: 'server' }, 200);
      }
    }

    // 🥃 재즈바 마스터의 Gemini 대행 — 클라이언트가 부르면 워커가 Gemini를 부르고,
    //    프롬프트 작성과 기억 저장은 Durable Object가 맡습니다.
    //    (DO의 출구는 지역 제한에 걸리지만, 클라이언트가 부른 워커 런타임은 통과합니다.)
    if (url.pathname === '/jazz-ai' && request.method === 'POST') {
      try {
      let body = null;
      try { body = await request.json(); } catch (e) { body = null; }
      if (!body || !body.token) return json({ ok: false, error: 'bad-request' }, 400);
      const id = env.VILLAGE_ROOM.idFromName(ROOM_NAME);
      const stub = env.VILLAGE_ROOM.get(id);
      const prepRes = await stub.fetch(new Request('https://do/jazz-prep', {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-jazz-internal': '1' },
        body: JSON.stringify({ token: body.token, text: String(body.text || ''), hello: !!body.hello })
      }));
      const prep = await prepRes.json();
      if (!prep || !prep.ok) return json(prep || { ok: false }, 200);
      if (prep.local) return json({ ok: true, local: true }, 200);   // 첫 방문 인사는 AI 없이 이미 보냈음
      // 답을 한 번 만들고, 그사이 손님이 더 말했으면(대기열) 최대 JAZZ_QUEUE_MAX번까지 이어서 답합니다.
      // Gemini가 실패해도 마스터가 입을 다물지 않도록 JAZZ_FALLBACK 중 하나를 대신 건넵니다.
      let round = 0;
      let cur = { reqId: prep.reqId, prompt: prep.prompt };
      let out = await jazzGenerate(env, cur.prompt);
      let sent = 0;
      // 폴백으로 떨어진 횟수와 마지막 실패 사유 — 화면(검수용)에서 바로 확인할 수 있게 돌려줍니다
      let fallback = 0;
      let lastErr = null;
      while (cur) {
        const say = out.ok ? out.say : JAZZ_FALLBACK[Math.floor(Math.random() * JAZZ_FALLBACK.length)];
        const memo = out.ok ? (out.memo || '') : '';
        const sharedMemo = out.ok ? (out.shared_memo || '') : '';
        const errInfo = out.ok ? null : { status: out.status || null, error: out.error || null, finish: out.finish || null, model: out.model || JAZZ_MODEL, body: String(out.body || '').slice(0, 300), via: out.via || null, proxyErr: out.proxyErr || null, tries: out.tries || null };
        if (errInfo) { fallback++; lastErr = errInfo; }
        const finRes = await stub.fetch(new Request('https://do/jazz-finish', {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-jazz-internal': '1' },
          body: JSON.stringify({ reqId: cur.reqId, ok: true, say: say, memo: memo, shared_memo: sharedMemo, error: errInfo })
        }));
        const fin = await finRes.json();
        if (fin && fin.sent) sent++;
        if (fin && fin.next && fin.next.prompt && round < JAZZ_QUEUE_MAX) {
          round++;
          cur = fin.next;
          out = await jazzGenerate(env, cur.prompt);
          continue;
        }
        break;
      }
      return json({ ok: true, sent: sent, rounds: round + 1, fallback: fallback, err: lastErr }, 200);
      } catch (e) {
        // 예외로 1101(Worker threw exception)이 나가면 마스터가 통째로 먹통이 되므로,
        // 어떤 경우에도 폴백 대사로 답하고 사유를 남깁니다.
        const detail = String((e && (e.stack || e.message)) || e).slice(0, 400);
        try {
          const id2 = env.VILLAGE_ROOM.idFromName(ROOM_NAME);
          await env.VILLAGE_ROOM.get(id2).fetch(new Request('https://do/jazz-log-err', {
            method: 'POST', headers: { 'content-type': 'application/json', 'x-jazz-internal': '1' },
            body: JSON.stringify({ status: 500, error: 'exception', body: detail })
          }));
        } catch (e2) { /* 기록도 실패하면 그냥 답만 */ }
        return json({ ok: true, sent: 0, rounds: 1, fallback: 1, err: { status: 500, error: 'exception', body: detail } }, 200);
      }
    }

    // 🏴‍☠️ 고잉 울프호 해적 선장의 Gemini 대행 — 재즈바 마스터(/jazz-ai)와 같은 구조(DO가 프롬프트·기억,
    //    워커가 Gemini 호출). 모델 사슬·폴백·분당 한도 보호도 jazzGenerate를 그대로 씁니다.
    if (url.pathname === '/api/pirate' && request.method === 'POST') {
      try {
        let body = null;
        try { body = await request.json(); } catch (e) { body = null; }
        if (!body || !body.token) return json({ ok: false, error: 'bad-request' }, 400);
        const id = env.VILLAGE_ROOM.idFromName(ROOM_NAME);
        const stub = env.VILLAGE_ROOM.get(id);
        const prepRes = await stub.fetch(new Request('https://do/pirate-prep', {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-jazz-internal': '1' },
          body: JSON.stringify({ token: body.token, text: String(body.text || '') })
        }));
        const prep = await prepRes.json();
        if (!prep || !prep.ok) return json(prep || { ok: false }, 200);
        let round = 0;
        let cur = { reqId: prep.reqId, prompt: prep.prompt };
        let out = await jazzGenerate(env, cur.prompt, 'pirate');
        let sent = 0, fallback = 0, lastErr = null, affinity = null, titleReady = false;
        while (cur) {
          const say = out.ok ? out.say : PIRATE_FALLBACK[Math.floor(Math.random() * PIRATE_FALLBACK.length)];
          const memo = out.ok ? (out.memo || '') : '';
          // 🏴‍☠️ AI가 '좋은 대화'로 판단했을 때만(affinity_up:true) 친밀도가 오릅니다
          const affinityUp = !!(out.ok && out.obj && out.obj.affinity_up === true);
          const errInfo = out.ok ? null : { status: out.status || null, error: out.error || null, finish: out.finish || null, model: out.model || JAZZ_MODEL, body: String(out.body || '').slice(0, 300), via: out.via || null, proxyErr: out.proxyErr || null, tries: out.tries || null };
          if (errInfo) { fallback++; lastErr = errInfo; }
          const finRes = await stub.fetch(new Request('https://do/pirate-finish', {
            method: 'POST', headers: { 'content-type': 'application/json', 'x-jazz-internal': '1' },
            body: JSON.stringify({ reqId: cur.reqId, ok: !!out.ok, say: say, memo: memo, affinity_up: affinityUp, error: errInfo })
          }));
          const fin = await finRes.json();
          if (fin && fin.sent) sent++;
          if (fin && typeof fin.affinity === 'number') { affinity = fin.affinity; titleReady = !!fin.titleReady; }
          if (fin && fin.next && fin.next.prompt && round < PIRATE_QUEUE_MAX) {
            round++;
            cur = fin.next;
            out = await jazzGenerate(env, cur.prompt, 'pirate');
            continue;
          }
          break;
        }
        return json({ ok: true, sent: sent, rounds: round + 1, fallback: fallback, err: lastErr, affinity: affinity, titleReady: titleReady }, 200);
      } catch (e) {
        const detail = String((e && (e.stack || e.message)) || e).slice(0, 400);
        try {
          const id2 = env.VILLAGE_ROOM.idFromName(ROOM_NAME);
          await env.VILLAGE_ROOM.get(id2).fetch(new Request('https://do/jazz-log-err', {
            method: 'POST', headers: { 'content-type': 'application/json', 'x-jazz-internal': '1' },
            body: JSON.stringify({ status: 500, error: 'exception', body: detail, src: 'pirate' })
          }));
        } catch (e2) { /* 기록도 실패하면 그냥 답만 */ }
        return json({ ok: true, sent: 0, rounds: 1, fallback: 1, err: { status: 500, error: 'exception', body: detail } }, 200);
      }
    }

    // 🪨 비밀 동굴의 도인 — 오늘의 운세(200) · 사주 풀이(500) · 로또 번호(200, AI 없이 서버 난수)
    //    · AI 대행은 재즈바 마스터와 같은 jazzGenerate(미국 서부 DO 우선)를 씁니다.
    //    · ⚠️ 사주에 넣은 생년월일·태어난 시간은 이 요청의 프롬프트에만쓰고 저장하지 않습니다.
    //    · 코인 차감은 화면(브라우저 지갑)이 응답을 확인한 뒤 한 번만 합니다.
    if (url.pathname === '/api/hermit' && request.method === 'POST') {
      try {
        let body = null;
        try { body = await request.json(); } catch (e) { body = null; }
        if (!body || typeof body !== 'object') return json({ ok: false, error: 'bad-request', message: '요청을 다시 보내 주세요' }, 400);
        const mode = body.mode === 'saju' ? 'saju' : (body.mode === 'saju_followup' ? 'saju_followup' : (body.mode === 'lotto' ? 'lotto' : 'fortune'));
        // 손님 닉네임 — 이 요청의 프롬프트에만 쓰고 저장·로그하지 않습니다(제어문자·줄바꿈 정리)
        const hermitNick = cleanNickname(typeof body.nick === 'string' ? body.nick : '');
        if (mode === 'lotto') {
          // 🎱 로또 번호만 — AI 호출도, 생년월일도 필요 없습니다. 서버 난수 6개 + 덕담 한 줄.
          return json({ ok: true, mode: 'lotto', fallback: false, data: { line: hermitLottoLine() }, lotto: hermitLotto(), cost: HERMIT_LOTTO_COST, model: null }, 200);
        }
        if (mode === 'fortune') {
          const today = hermitKSTToday();
          const out = await jazzGenerate(env, hermitFortunePrompt(today, hermitNick), 'hermit_fortune');
          const pick = hermitFromOut(out, 'fortune');
          return json({ ok: true, mode: 'fortune', fallback: !!pick.fallback, data: pick.data, cost: HERMIT_FORTUNE_COST, model: (out && out.model) || null }, 200);
        }
        // 사주 · 사주 꼬리질문 — 입력값 검증 후 이 요청 계산에만 쓰고 어디에도 저장하지 않습니다
        const birth = hermitParseBirth(body);
        if (!birth) return json({ ok: false, error: 'bad-date', message: '생년월일을 다시 확인해 주세요' }, 400);
        if (mode === 'saju_followup') {
          // 🔮 꼬리질문 — 사주 1회에 3회까지 포함(추가 코인 0). 서버는 세션을 저장하지 않고,
          //    클라이언트가 모달 세션 동안만 들고 있는 직전 대화(history)와 새 질문(question)을 그대로 이어받습니다.
          const question = String(body.question == null ? '' : body.question).replace(/\s+/g, ' ').trim().slice(0, 200);
          if (!question) return json({ ok: false, error: 'bad-question', message: '궁금한 것을 한 줄 적어 주세요' }, 400);
          const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
          const outF = await jazzGenerate(env, hermitFollowupPrompt(birth.y, birth.m, birth.d, birth.hour, question, history, hermitNick), 'hermit_saju_followup');
          const pickF = hermitFromOut(outF, 'followup');
          return json({ ok: true, mode: 'saju_followup', fallback: !!pickF.fallback, data: pickF.data, cost: 0, model: (outF && outF.model) || null }, 200);
        }
        const out = await jazzGenerate(env, hermitSajuPrompt(birth.y, birth.m, birth.d, birth.hour, hermitNick), 'hermit_saju');
        const pick = hermitFromOut(out, 'saju');
        return json({ ok: true, mode: 'saju', fallback: !!pick.fallback, data: pick.data, cost: HERMIT_SAJU_COST, model: (out && out.model) || null }, 200);
      } catch (e) {
        return json({ ok: false, error: 'server', message: '도인이 잠시 깊은 명상에 빠졌어요 · 잠시 뒤 다시 시도해 주세요' }, 200);
      }
    }

    if (url.pathname === '/health') {
      // 🥃 마스터 대화가 폴백으로 떨어질 때의 실패 사유(최근 20건)를 함께 보여 줍니다.
      // (상태·모델·오류 문구만 — API 열쇠 같은 비밀값은 담기지 않습니다)
      let jazzLastErr = null;
      let jazzErrLog = [];
      let jazzProxy = null;
      let jazzSharedCount = 0;
      let jazzRoomCount = 0;
      let pirateRoomCount = 0;
      let pirateUsers = 0;
      try {
        const id = env.VILLAGE_ROOM.idFromName(ROOM_NAME);
        const r = await env.VILLAGE_ROOM.get(id).fetch(new Request('https://do/diag-jazz'));
        const diag = await r.json();
        if (diag && diag.ok) { jazzLastErr = diag.lastErr || null; jazzErrLog = Array.isArray(diag.log) ? diag.log : []; jazzSharedCount = Number(diag.sharedCount) || 0; jazzRoomCount = Number(diag.roomCount) || 0; pirateRoomCount = Number(diag.pirateRoomCount) || 0; pirateUsers = Number(diag.pirateUsers) || 0; }
      } catch (e) { /* 진단 정보를 못 읽어도 /health는 답합니다 */ }
      // 🌎 Gemini 대행 DO가 실제로 어느 지역(미국)에서 도는지
      try {
        const id = env.JAZZ_AI.idFromName(JAZZ_PROXY_NAME);
        const r = await env.JAZZ_AI.get(id, { locationHint: 'wnam' }).fetch(new Request('https://do/where'));
        jazzProxy = await r.json();
      } catch (e) { jazzProxy = { ok: false, error: String((e && e.message) || e) }; }
      return json({
        ok: true,
        room: ROOM_NAME,
        jazzProxy: jazzProxy,
        jazzLastErr: jazzLastErr,
        jazzErrLog: jazzErrLog,
        jazzSharedCount: jazzSharedCount,
        jazzRoomCount: jazzRoomCount,
        pirateRoomCount: pirateRoomCount,
        pirateUsers: pirateUsers,
        scenes: SCENES,
        houses: HOUSE_IDS,
        items: ITEM_IDS.map(function (id) { return { id: id, name: ITEMS[id] }; }),
        camp: { shop: CAMP_SHOP, grill: CAMP_GRILL, foods: CAMP_FOODS, world: { w: WORLD_W, h: WORLD_H } },
        fish: Object.keys(FISH).map(function (id) { return { id: id, name: FISH[id].name, rarity: FISH[id].rarity }; }),
        furniture: Object.keys(FURNITURE),
        hats: HAT_IDS,
        outfits: OUTFIT_IDS,
        pets: PET_COLORS,
        respawnSeconds: RESPAWN_MS / 1000,
        hermit: { scene: 'cave', fortuneCost: HERMIT_FORTUNE_COST, sajuCost: HERMIT_SAJU_COST, sajuFollowups: HERMIT_SAJU_FOLLOWUPS, lottoCost: HERMIT_LOTTO_COST, caveCrops: ['c1','c2','c3','c4','c10','c11','c12','c13','c5','c6','c7','c8','c9'] }
      });
    }

    const res = await env.ASSETS.fetch(request);
    // 정적 파일이 없는 경로는 index.html로 (마을 링크가 어디로 들어와도 열리도록)
    if (res.status === 404 && request.method === 'GET' && !url.pathname.includes('.')) {
      const index = await env.ASSETS.fetch(new Request(new URL('/', url).toString(), request));
      if (index.status === 200) {
        return new Response(index.body, {
          status: 200,
          headers: index.headers
        });
      }
    }
    return res;
  }
};

export class VillageRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.items = {};
    this.claims = {};
    this.furniture = {};   // houseId -> [{ id, x, y, rot }]  (rot 0~3, 없으면 0)
    // 🛋️ world.js 기본 바닥 가구를 가구 목록으로 1회 편입한 집 방 — houseId('house-3-2' 포함) -> true
    this.furnAdopted = {};
    this.decor = {};       // houseId -> { wall, floor } — 집별(층별) 벽지·바닥재
    // 🏡 집 업그레이드 단계 — houseId -> 1·2·3 (층별 방은 'house-3-2'처럼 따로 저장)
    this.levels = {};
    this.farmPlots = {};   // plot-1~12·fplot-1~8 -> { item, left, plantedAt }
    // 🌅 밭 아침 초기화 — 마지막으로 맞춘 08:00(KST). 메시지마다 이 값만 비교합니다.
    this.farmResetAt = 0;
    this.worldPicks = {};  // w1~w12·g1~g6·ft1~ft6 -> { at: 수확 시각(ms) } — 60초 뒤 함께 리젠
    this.mailboxes = {};   // houseId -> [{ id, from, text, at, read }]
    // ♠️ 홀덤펍 — 테이블 하나. 서버가 판을 진행하고, 화면은 상태를 그립니다.
    this.holdem = this.holdemEmpty();
    // ♠️ 홀덤펍 미정산 칩 — 자리에서 정리된 사람의 남은 스택(딴 돈 포함)을 유저 식별자별로 보관해
    // 다음 접속 때 holdem_cashout으로 정확히 한 번 지갑에 돌려줍니다. ctx.storage('holdemCashout')에 저장합니다.
    this.pendingHoldem = {};
    // 🏃 바통터치 술래잡기 — 모집(lobby) → 카운트다운 → 90초 본 경기. ctx.storage('tag')에 저장합니다.
    this.tag = tagEmpty();
    // 📲 캐릭터 이어하기 코드 — code -> { store, cid, nick, at, exp }. ctx.storage('transfers')에 저장합니다.
    this.transfers = {};
    this.transferFails = [];   // 최근에 틀린 코드 시각 — 무작위로 코드를 찍어 보지 못하게 잠깐 막습니다
    // 🥃 재즈바 마스터의 기억 — 닉네임별 최근 대화·핵심 메모·마지막으로 말한 시각
    this.jazz = {};
    // 📒 가게 공용 수첩 — 손님별 기억과 별도로 바 전체가 함께 보는 메모(최대 20줄, ctx.storage('jazzSharedMemos'))
    this.jazzSharedMemos = [];
    // 📒 바 전체 최근 일지 — 다른 손님이 다녀간 입장·대화도 마스터가 기억하도록 바 안의 최근 흐름(최대 30건, ctx.storage('jazzRoomLog'))
    this.jazzRoomLog = [];
    // 🩺 마스터 대화가 폴백으로 떨어질 때의 실패 사유(최근 20건) — /health의 jazzLastErr로 보입니다
    this.jazzErrLog = [];
    // 🏴‍☠️ 고잉 울프호 해적 선장 — 닉네임별 기억·선실 전체 최근 일지·친밀도(0~100)·퀘스트 진행.
    // 모두 ctx.storage에 남겨 DO가 잠들었다 깨도 이어집니다.
    this.pirate = {};            // 닉네임별 { history, memos, visits, greetAt, lastAt, busyAt, pending }
    this.pirateRoomLog = [];     // 선실 전체 최근 일지(최대 30건)
    this.pirateAffinity = {};    // 닉네임 -> 0~100
    this.pirateQuests = {};      // 닉네임 -> { repair, light, rum } 완료한 퀘스트
    this.pirateAccepted = {};    // 닉네임 -> { repair, light, rum } [의뢰 수락하기]로 받은 퀘스트
    // 대화 중 잠금(busyAt)·대기열(pending)은 기억 칸(jazz)에 함께 저장합니다 —
    // 서버가 잠들었다 깨어나도 '답을 기다리는 중' 상태가 사라지지 않게.
    // 🕵️ 마피아방 — 판 하나의 상태. 서버가 살아 있는 동안만 유지됩니다(잠들면 대기실로).
    this.mafia = {
      phase: 'lobby', round: 0, endsAt: 0, timer: null,
      members: [], roles: {}, alive: {}, ready: {}, spectators: {},
      night: null, votes: {}, advance: {}, tally: {},
      lastNight: null, winner: '', event: '', reveal: []
    };
    // 잠들었다 깨어나도 마을에 떨어진 물건과 집 소유권, 집 안 가구, 우편함 편지가 남아 있도록
    this.ready = ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get('items');
      if (saved && typeof saved === 'object') this.items = saved;
      const claims = await ctx.storage.get('claims');
      if (claims && typeof claims === 'object') this.claims = claims;
      const furniture = await ctx.storage.get('houseFurniture');
      if (furniture && typeof furniture === 'object') this.furniture = normalizeFurniture(furniture);
      const adopted = await ctx.storage.get('houseFurnAdopted');
      if (adopted) this.furnAdopted = normalizeFurnAdopted(adopted);
      const decor = await ctx.storage.get('houseDecor');
      if (decor && typeof decor === 'object') this.decor = normalizeDecor(decor);
      const levels = await ctx.storage.get('houseLevels');
      if (levels && typeof levels === 'object') this.levels = normalizeLevels(levels);
      const farm = await ctx.storage.get('farmPlots');
      if (farm && typeof farm === 'object') this.farmPlots = normalizeFarm(farm);
      // 🌅 매일 08:00(KST)이 지났으면 그 전에 심어 둔 밭을 비웁니다 (아무도 접속하지 않은 새벽에 지나간 아침도 여기서 정리)
      this.pruneExpiredFarmPlots(false);
      const picks = await ctx.storage.get('worldPicks');
      if (picks && typeof picks === 'object') this.worldPicks = normalizeWorldPicks(picks);
      this.pruneWorldPicks();
      const mailboxes = await ctx.storage.get('mailboxes');
      if (mailboxes && typeof mailboxes === 'object') this.mailboxes = mailboxes;
      this.pruneItems(null);
      // 🏃 술래잡기 — 잠들었다 깨어도 진행 중이던 모집·카운트다운·본 경기가 이어지도록 되살립니다
      const savedTag = await ctx.storage.get('tag');
      if (savedTag) this.tag = normalizeTag(savedTag);
      // 📲 캐릭터 이어하기 코드 — 만료된 것은 잠들었다 깨어날 때 정리합니다
      const savedTransfers = await ctx.storage.get(TRANSFER_KEY);
      if (savedTransfers && typeof savedTransfers === 'object') this.transfers = savedTransfers;
      if (this.pruneTransfers()) await ctx.storage.put(TRANSFER_KEY, this.transfers);
      // 🥃 재즈바 마스터의 기억 — 잠들었다 깨어도 손님과 나눈 이야기가 이어집니다
      const savedJazz = await ctx.storage.get(JAZZ_MEMORY_KEY);
      if (savedJazz && typeof savedJazz === 'object') this.jazz = savedJazz;
      const savedSharedMemos = await ctx.storage.get(JAZZ_SHARED_KEY);
      this.jazzSharedMemos = Array.isArray(savedSharedMemos)
        ? savedSharedMemos.map(function (m) { return String(m || '').replace(/\s+/g, ' ').trim(); }).filter(Boolean).slice(-JAZZ_SHARED_MEMO_MAX)
        : [];
      const savedRoomLog = await ctx.storage.get(JAZZ_ROOM_LOG_KEY);
      this.jazzRoomLog = Array.isArray(savedRoomLog)
        ? savedRoomLog.map(function (e) {
            if (!e || typeof e !== 'object') return null;
            const nick = cleanNickname(e.nick || '');
            const t = String(e.t || '').replace(/\s+/g, ' ').trim().slice(0, 200);
            if (!nick || !t) return null;
            return { nick: nick, r: e.r === 'm' ? 'm' : 'u', t: t, at: Number(e.at) || 0 };
          }).filter(Boolean).slice(-JAZZ_ROOM_LOG_MAX)
        : [];
      const savedErrLog = await ctx.storage.get(JAZZ_ERR_KEY);
      if (Array.isArray(savedErrLog)) this.jazzErrLog = savedErrLog.slice(-JAZZ_ERR_MAX);
      // 🏴‍☠️ 고잉 울프호 해적 선장 — 기억·선실 일지·친밀도·퀘스트
      const savedPirate = await ctx.storage.get(PIRATE_MEMORY_KEY);
      if (savedPirate && typeof savedPirate === 'object') this.pirate = savedPirate;
      const savedPirateLog = await ctx.storage.get(PIRATE_ROOM_LOG_KEY);
      this.pirateRoomLog = Array.isArray(savedPirateLog)
        ? savedPirateLog.map(function (e) {
            if (!e || typeof e !== 'object') return null;
            const nick = cleanNickname(e.nick || '');
            const t = String(e.t || '').replace(/\s+/g, ' ').trim().slice(0, 200);
            if (!nick || !t) return null;
            return { nick: nick, r: e.r === 'm' ? 'm' : 'u', t: t, at: Number(e.at) || 0 };
          }).filter(Boolean).slice(-PIRATE_ROOM_LOG_MAX)
        : [];
      const savedAffinity = await ctx.storage.get(PIRATE_AFFINITY_KEY);
      if (savedAffinity && typeof savedAffinity === 'object') {
        Object.keys(savedAffinity).forEach((k) => {
          const n = Math.round(Number(savedAffinity[k]));
          if (isFinite(n) && n > 0) this.pirateAffinity[k] = Math.max(0, Math.min(PIRATE_AFFINITY_MAX, n));
        });
      }
      const savedQuests = await ctx.storage.get(PIRATE_QUESTS_KEY);
      if (savedQuests && typeof savedQuests === 'object') {
        Object.keys(savedQuests).forEach((k) => {
          const v = savedQuests[k];
          if (!v || typeof v !== 'object') return;
          this.pirateQuests[k] = { repair: !!v.repair, light: !!v.light, rum: !!v.rum };
        });
      }
      const savedAccepted = await ctx.storage.get(PIRATE_ACCEPTED_KEY);
      if (savedAccepted && typeof savedAccepted === 'object') {
        Object.keys(savedAccepted).forEach((k) => {
          const v = savedAccepted[k];
          if (!v || typeof v !== 'object') return;
          this.pirateAccepted[k] = { repair: !!v.repair, light: !!v.light, rum: !!v.rum };
        });
      }
      // ♠️ 홀덤펍 — 잠들었다 깨어도 미정산 칩과 유예 중인 자리·스택을 잃지 않게 storage에서 되살립니다
      try {
      const savedCashout = await ctx.storage.get(HOLDEM_CASHOUT_KEY);
      if (savedCashout && typeof savedCashout === 'object') {
        const cleanCashout = {};
        Object.keys(savedCashout).forEach(function (k) {
          const rec = savedCashout[k];
          if (!rec || typeof rec !== 'object' || !Array.isArray(rec.items)) return;
          const items = rec.items.filter(function (it) { return it && typeof it.id === 'string' && Math.floor(Number(it.amount) || 0) > 0; })
            .map(function (it) { return { id: it.id, amount: Math.max(0, Math.floor(Number(it.amount) || 0)), reason: String(it.reason || ''), at: Number(it.at) || 0 }; });
          if (items.length) cleanCashout[k] = { nick: String(rec.nick || ''), cid: String(rec.cid || ''), at: Number(rec.at) || 0, items: items };
        });
        this.pendingHoldem = cleanCashout;
      }
      const savedHoldemSeats = await ctx.storage.get(HOLDEM_SEATS_KEY);
      if (savedHoldemSeats && Array.isArray(savedHoldemSeats.seats) && savedHoldemSeats.seats.length) {
        const fresh = this.holdemEmpty();
        const liveIds = {};
        try {
          this.ctx.getWebSockets().forEach(function (w) {
            const s = safeState(w);
            if (s && s.joined && !s.kicked && (s.scene || 'outside') === HOLDEM_SCENE) liveIds[s.id] = true;
          });
        } catch (e) {}
        const nowR = Date.now();
        savedHoldemSeats.seats.forEach(function (s) {
          if (!s || !(s.seat >= 0 && s.seat < HOLDEM_SEATS)) return;
          const live = !!liveIds[s.id];
          fresh.seats[s.seat] = {
            id: String(s.id || ''),
            uid: String(s.uid || ''),
            cid: String(s.cid || ''),
            nick: String(s.nick || '이웃'),
            bot: false,
            avatar: Number(s.avatar) | 0,
            stack: Math.max(0, Math.round(Number(s.stack) || 0)),
            disconnected: !live,
            disconnectAt: live ? 0 : (Number(s.disconnectAt) || nowR)
          };
        });
        this.holdem = fresh;
        // 잠든 사이 유예가 끝난 자리는 바로 미정산으로 옮기고, 남은 자리는 타이머·알람을 다시 겁니다
        this.holdemGraceCheck(nowR);
        await this.armAlarm(nowR);
      }
      } catch (e) { /* 홀덤 복구가 실패해도 마을은 정상 기동 */ }
      if (this.tag.phase === 'countdown' || this.tag.phase === 'playing') {
        // 술래잡기 알람과 홀덤 유예 만료 알람 중 더 이른 시각으로 다시 겁니다
        try { await this.armAlarm(Date.now()); } catch (e) {}
      }
      // 옛 닉네임으로 남은 집 소유권을 지금 닉네임으로 옮겨 저장합니다(바뀐 게 있을 때만).
      if (this.migrateLegacyClaims()) {
        await this.ctx.storage.put('claims', this.claims);
      }
      // 예전엔 벽에 고정돼 있던 책장·화분을 가구로 한 번만 옮겨 담습니다(집마다 1회).
      if (await this.migrateDefaultFurniture()) { /* 안에서 저장합니다 */ }
      // 검수용 임시 이름이 잡아 둔 빈집을 한 번만 되돌립니다.
      if (await this.clearTestClaims()) { /* 안에서 저장합니다 */ }
      // 7번 집에 남아 있는 소소의 흔적(소유권·실내 가구·우편함)을 한 번만 지워 빈집으로 돌립니다.
      if (await this.resetHouse7()) { /* 안에서 저장합니다 */ }
      // 2026-12-19 검수용 임시 소유권 정리 — 검수 이름이 잡고 있으면 테스트 집을 빈집으로 되돌립니다.
      try { await this.resetTestClaim1219q(); } catch (e) { /* 정리에 실패해도 마을 기동은 계속 */ }
      // 2026-12-20 검수용 임시 소유권 정리 — 검수 이름이 잡고 있으면 테스트 집을 빈집으로 되돌립니다.
      try { await this.resetTestClaim1220b(); } catch (e) { /* 정리에 실패해도 마을 기동은 계속 */ }
      // 2026-12-20 반려동물 집 배정 검수 정리 — '검수20d'가 잡아 둔 테스트 집을 빈집으로 되돌립니다.
      try { await this.resetTestClaim1220d(); } catch (e) { /* 정리에 실패해도 마을 기동은 계속 */ }
      // 2026-12-20 상단 🐾 반려동물 관리 탭 검수 정리 — '검수20f'가 잡아 둔 테스트 집을 빈집으로 되돌립니다.
      try { await this.resetTestClaim1220f(); } catch (e) { /* 정리에 실패해도 마을 기동은 계속 */ }
      // 2026-12-20 반려동물 가구 4종 빈 가구화 검수 정리 — '검수20g'가 잡아 둔 테스트 집을 빈집으로 되돌립니다.
      try { await this.resetTestClaim1220g(); } catch (e) { /* 정리에 실패해도 마을 기동은 계속 */ }
      // 2026-12-20 한 번만 — 사용자가 게임에서 이미 말한 거봉맘 부탁을 가게 공용 수첩에 씨앗으로 남깁니다.
      try { await this.seedJazzSharedMemo(); } catch (e) { /* 씨앗에 실패해도 마을 기동은 계속 */ }
      // 2026-12-20 한 번만 — 실서버 검수(검수수첩A/B)가 남긴 테스트 공용 메모·손님별 기록을 지웁니다.
      try { await this.cleanJazzSharedTest(); } catch (e) { /* 정리에 실패해도 마을 기동은 계속 */ }
      // 2026-12-20 한 번만 — ISFJ 톤 실서버 검수(검수톤·검수새봄)가 남긴 손님별 기록을 지웁니다.
      try { await this.cleanJazzTest1220c(); } catch (e) { /* 정리에 실패해도 마을 기동은 계속 */ }
      // 2026-12-20 한 번만 — 바 전체 최근 일지 실서버 검수(검수일지A/B)가 남긴 기록을 지웁니다.
      try { await this.cleanJazzTest1220h(); } catch (e) { /* 정리에 실패해도 마을 기동은 계속 */ }
      try { await this.cleanPirateTest1220l(); } catch (e) { /* 정리에 실패해도 마을 기동은 계속 */ }
    });
  }

  async fetch(request) {
    // 🥃 재즈바 — 워커가 대신 부르는 프롬프트 준비/결과 저장 (내부 호출만)
    const rurl = new URL(request.url);
    // 🩺 진단 — 마지막 폴백 사유와 최근 기록 (워커의 /health가 읽어 갑니다)
    if (rurl.pathname === '/diag-jazz') {
      await this.ready;
      return json({
        ok: true,
        lastErr: this.jazzErrLog.length ? this.jazzErrLog[this.jazzErrLog.length - 1] : null,
        log: this.jazzErrLog.slice(-10),
        sharedCount: Array.isArray(this.jazzSharedMemos) ? this.jazzSharedMemos.length : 0,
        roomCount: Array.isArray(this.jazzRoomLog) ? this.jazzRoomLog.length : 0,
        pirateRoomCount: Array.isArray(this.pirateRoomLog) ? this.pirateRoomLog.length : 0,
        pirateUsers: Object.keys(this.pirate || {}).length
      });
    }
    // 워커가 예외를 잡았을 때 그 사유를 기록해 둡니다 (마스터가 먹통이 된 이유 확인용)
    if (rurl.pathname === '/jazz-log-err') {
      let body = null;
      try { body = await request.json(); } catch (e) { body = null; }
      await this.ready;
      await this.jazzLogError(body || {});
      return json({ ok: true });
    }
    // 📲 캐릭터 이어하기 — 워커의 /transfer/* 가 부릅니다
    if (rurl.pathname === '/transfer-export' || rurl.pathname === '/transfer-peek' || rurl.pathname === '/transfer-import') {
      let body = null;
      try { body = await request.json(); } catch (e) { body = null; }
      await this.ready;
      let out;
      if (rurl.pathname === '/transfer-export') out = await this.transferExport(body || {});
      else if (rurl.pathname === '/transfer-peek') out = await this.transferPeek(body || {});
      else out = await this.transferImport(body || {});
      return json(out);
    }
    if (rurl.pathname === '/jazz-prep' || rurl.pathname === '/jazz-finish') {
      let body = null;
      try { body = await request.json(); } catch (e) { body = null; }
      await this.ready;
      const out = rurl.pathname === '/jazz-prep' ? await this.jazzPrep(body || {}) : await this.jazzFinish(body || {});
      return new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json; charset=utf-8' } });
    }
    // 🏴‍☠️ 고잉 울프호 해적 선장 — /api/pirate가 부르는 프롬프트 준비·결과 저장
    if (rurl.pathname === '/pirate-prep' || rurl.pathname === '/pirate-finish') {
      let body = null;
      try { body = await request.json(); } catch (e) { body = null; }
      await this.ready;
      const out = rurl.pathname === '/pirate-prep' ? await this.piratePrep(body || {}) : await this.pirateFinish(body || {});
      return new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json; charset=utf-8' } });
    }
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.accept(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  // 소켓을 광장에 받아들이고 접속자 상태를 붙여 둡니다.
  // (fetch에서도, 로컬 테스트 하네스에서도 같은 길을 씁니다.)
  accept(server) {
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      id: crypto.randomUUID().slice(0, 8),
      nickname: '',
      avatar: 0,
      hat: '',
      outfit: '',
      hair: '',
      hairColor: '',
      scene: 'outside',
      x: WORLD_W / 2,
      y: WORLD_H / 2,
      dir: 'down',
      joined: false,
      joinedAt: 0,
      collected: [],
      lastChat: 0,
      lastCollect: 0,
      lastMove: 0,
      lastMail: 0,
      lastCrop: 0,
      lastGrill: 0,
      // 🍳 요리를 먹은 뒤 반짝이가 끝나는 시각(ms) — 같은 장면의 다른 사람 화면에도 보입니다
      sparkleUntil: 0,
      // 🪑 앉기·눕기 자세 — '' | 'sit' | 'lie' (같은 장면의 다른 사람 화면에도 보입니다)
      pose: '',
      // 🐾 반려동물 — { sp, c, n, hungry } (같은 장면의 다른 사람 화면에도 따라옵니다)
      pet: null
    });
  }

  async webSocketMessage(ws, message) {
    await this.ready;
    // 🌅 매일 08:00(KST)이 지나면 밭을 새로 시작합니다 — 첫 메시지에서 바로 반영
    try { this.maybeDailyFarmReset(); } catch (e) {}
    // 가구 저장은 방에 놓은 가구가 많아지면 메시지가 길어집니다 — 넉넉히 받습니다.
    if (typeof message !== 'string' || message.length > 8000) return;

    let msg;
    try { msg = JSON.parse(message); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;

    const st = ws.deserializeAttachment();
    if (!st) return;

    // 🏃 술래잡기 — 알람이 늦게 울리거나 잠들었다 깨어난 뒤라도 시간 경과를 바로 반영합니다
    if (this.tag.phase !== 'idle') { try { await this.tagAdvance(Date.now()); } catch (e) {} }
    // 마피아방 메시지는 방에 들어와 있는 사람만 — 잠들었다 깨어난 뒤에도 자리를 되찾게 합니다
    if ((st.scene || 'outside') === MAFIA_SCENE && msg.t.indexOf('mafia_') === 0) {
      if (this.mafia.members.indexOf(st.id) === -1 && !this.mafia.spectators[st.id]) {
        this.mafiaJoin(ws, st);
      }
    }

    switch (msg.t) {
      case 'join': return this.onJoin(ws, st, msg);
      case 'move': return this.onMove(ws, st, msg);
      case 'chat': return this.onChat(ws, st, msg);
      case 'collect': return this.onCollect(ws, st, msg);
      case 'update': return this.onUpdate(ws, st, msg);
      // 🏷️ 칭호 — 달거나 벗은 칭호를 같은 장면 사람들에게 바로 알립니다
      case 'title': return this.onTitle(ws, st, msg);
      case 'scene': return this.onScene(ws, st, msg);
      case 'claim': return this.onClaim(ws, st, msg);
      case 'house_furniture': return this.onFurniture(ws, st, msg);
      case 'house_decor': return this.onHouseDecor(ws, st, msg);
      case 'house_upgrade': return this.onHouseUpgrade(ws, st, msg);
      case 'farm_plant': return this.onFarmPlant(ws, st, msg);
      case 'farm_harvest': return this.onFarmHarvest(ws, st, msg);
      case 'world_pick': return this.onWorldPick(ws, st, msg);
      // 🍳 요리 먹기 — 반짝이 시간을 같은 장면 사람들에게 알립니다
      case 'sparkle': return this.onSparkle(ws, st, msg);
      // ⛺ 캠핑장 모닥불에 간식을 굽기 시작하면 같은 장면 사람들에게 알립니다
      case 'camp_grill': return this.onCampGrill(ws, st, msg);
      // 🪑 앉기·눕기 자세를 같은 장면 사람들에게 알립니다
      case 'pose': return this.onPose(ws, st, msg);
      // 🐾 반려동물 — 같은 장면 사람들에게도 내 동물을 보여 줍니다
      case 'pet': return this.onPet(ws, st, msg);
      case 'pet_feed': return this.onPetFeed(ws, st, msg);
      // 🎁 이웃끼리 선물 — 서버가 사이에서 받는 사람에게 전해 줍니다
      case 'gift': return this.onGift(ws, st, msg);
      case 'gift_result': return this.onGiftResult(ws, st, msg);
      case 'rare_fish': return this.onRareFish(ws, st, msg);
      case 'leave_mail': return this.onLeaveMail(ws, st, msg);
      case 'read_mail': return this.onReadMail(ws, st, msg);
      case 'delete_mail': return this.onDeleteMail(ws, st, msg);
      // 🕵️ 마피아방
      case 'mafia_ready': return this.onMafiaReady(ws, st, msg);
      case 'mafia_action': return this.onMafiaAction(ws, st, msg);
      case 'mafia_advance': return this.onMafiaAdvance(ws, st, msg);
      case 'mafia_vote': return this.onMafiaVote(ws, st, msg);
      // ♠️ 홀덤펍
      case 'holdem_sit': return this.onHoldemSit(ws, st, msg);
      case 'holdem_stand': return this.onHoldemStand(ws, st);
      case 'holdem_ready': return this.onHoldemReady(ws, st, msg);
      case 'holdem_bots': return this.onHoldemBots(ws, st, msg);
      case 'holdem_start': return this.onHoldemStart(ws, st);
      case 'holdem_rebuy': return this.onHoldemRebuy(ws, st, msg);
      case 'holdem_act': return this.onHoldemAct(ws, st, msg);
      // ♠️ 홀덤 미정산 칩 — 클라이언트가 지갑에 넣고 확인(ack)하면 서버 보관함에서 지웁니다
      case 'holdem_cashout_ack': return this.onHoldemCashoutAck(st, msg);
      // 서버가 잠들었다 깨어난 뒤에도 화면이 테이블과 어긋나지 않게 상태를 다시 받습니다
      case 'holdem_sync': return this.holdemSendState(ws, st);
      // 🏃 바통터치 술래잡기
      case 'tag_lobby': return this.onTagLobby(ws, st);
      case 'tag_join': return this.onTagJoin(ws, st);
      case 'tag_leave': return this.onTagLeave(ws, st);
      case 'tag_start': return this.onTagStart(ws, st);
      case 'tag_cancel': return this.onTagQuit(ws, st);
      case 'tag_catch': return this.onTagCatch(ws, st);
      case 'tag_quit': return this.onTagQuit(ws, st);
      case 'tag_sync': return this.tagSendState(ws, st);
      // 🥃 바닷가 재즈바 「로우 타이드」 — 마스터와의 대화
      case 'jazz_hello': return this.jazzIssueKey(ws, st);
      // 열쇠를 잃어버린 경우(서버가 잠들었다 깬 뒤 등) 다시 받아 갑니다 — 인사는 하지 않습니다
      case 'jazz_key': return this.jazzIssueKey(ws, st);
      // 🏴‍☠️ 고잉 울프호 해적 선장 — 대화 열쇠·인사, 퀘스트 제출
      case 'pirate_hello': return this.pirateIssueKey(ws, st, true);
      case 'pirate_key': return this.pirateIssueKey(ws, st, false);
      case 'pirate_quest': return this.onPirateQuest(ws, st, msg);
      case 'pirate_accept': return this.onPirateAccept(ws, st, msg);
      // 👥 지금 마을에 있는 사람과 그 자리 — 왼쪽 위 'N명 접속'을 누르면 보여 줍니다
      case 'who': return this.sendWho(ws);
      case 'ping': {
        try { ws.send(JSON.stringify({ t: 'pong', t0: msg.t0 || 0 })); } catch (e) {}
        return;
      }
      default: return;
    }
  }

  async webSocketClose(ws, code, reason, wasClean) {
    const st = safeState(ws);
    // 마피아방에서 나가면 판에서도 빠집니다 (새로고침·연결 끊김 포함)
    if (st && (st.scene || 'outside') === MAFIA_SCENE) this.mafiaLeave(st);
    // ♠️ 홀덤펍 — 화면 꺼짐·다른 앱 전환으로 끊겼다고 바로 자리를 지우지 않습니다.
    //   유예 시간(90초) 동안 자리와 스택을 지키고, 안에 돌아오면 그대로 이어서 합니다.
    if (st && (st.scene || 'outside') === HOLDEM_SCENE) this.holdemDisconnect(st);
    // 🏃 술래잡기 — 야외에서 끊긴 참가자는 판에서 빠집니다
    if (st && (st.scene || 'outside') === TAG_SCENE) this.tagLeaveGame(st);
    // 새 연결에게 자리를 비켜 준 소켓(kicked)은 이미 내보내기를 알렸습니다
    if (st && st.joined && !st.kicked) {
      this.broadcastScene({ t: 'player_leave', id: st.id, nickname: st.nickname }, st.scene || 'outside');
    }
    try { ws.close(code === 1006 ? 1000 : code, reason); } catch (e) {}
  }

  async webSocketError(ws) {
    const st = safeState(ws);
    if (st && (st.scene || 'outside') === MAFIA_SCENE) this.mafiaLeave(st);
    if (st && (st.scene || 'outside') === HOLDEM_SCENE) this.holdemDisconnect(st);
    if (st && (st.scene || 'outside') === TAG_SCENE) this.tagLeaveGame(st);
    if (st && st.joined && !st.kicked) {
      this.broadcastScene({ t: 'player_leave', id: st.id, nickname: st.nickname }, st.scene || 'outside');
    }
  }

  /* ------------------------------ 검수용 임시 소유권 정리 ------------------------------ */

  // 실서버 검수에 쓴 이름이 잡아 둔 빈집을 되돌립니다(한 번만).
  async clearTestClaims() {
    const done = await this.ctx.storage.get(TEST_CLAIM_FLAG);
    if (done) return false;
    let changed = false;
    HOUSE_IDS.forEach((id) => {
      const c = this.claims[id];
      if (!c || TEST_CLAIM_NICKS.indexOf(c.nick) === -1) return;
      delete this.claims[id];
      if (this.decor[id]) delete this.decor[id];
      changed = true;
    });
    if (changed) {
      await this.ctx.storage.put('claims', this.claims);
      await this.ctx.storage.put('houseDecor', this.decor);
    }
    await this.ctx.storage.put(TEST_CLAIM_FLAG, true);
    return changed;
  }

  // 7번 집을 빈집으로 되돌립니다(한 번만). 소소가 잡고 있던 소유권과 소소용으로 넣어 둔 실내 가구,
  // 7번 집 우편함만 비우고, 혹시 그 사이 다른 이웃이 7번 집을 가졌다면 그 소유권은 그대로 둡니다.
  async resetHouse7() {
    const done = await this.ctx.storage.get(RESET_HOUSE7_FLAG);
    if (done) return false;
    let changed = false;
    const c = this.claims[RESET_HOUSE7_ID];
    if (c && (c.npc || c.id === SOSO_ID)) {
      delete this.claims[RESET_HOUSE7_ID];
      changed = true;
    }
    if (Array.isArray(this.furniture[RESET_HOUSE7_ID]) && this.furniture[RESET_HOUSE7_ID].length) {
      this.furniture[RESET_HOUSE7_ID] = [];
      changed = true;
    }
    // 🏡 빈집으로 돌릴 때는 집 단계와 층별 꾸미기도 함께 지웁니다
    if (this.levels[RESET_HOUSE7_ID]) {
      delete this.levels[RESET_HOUSE7_ID];
      changed = true;
    }
    for (let f = 2; f <= MAX_HOUSE_LEVEL; f++) {
      const key = RESET_HOUSE7_ID + '-' + f;
      if (this.furniture[key] && this.furniture[key].length) { this.furniture[key] = []; changed = true; }
      if (this.decor[key]) { delete this.decor[key]; changed = true; }
    }
    if (Array.isArray(this.mailboxes[RESET_HOUSE7_ID]) && this.mailboxes[RESET_HOUSE7_ID].length) {
      this.mailboxes[RESET_HOUSE7_ID] = [];
      changed = true;
    }
    if (changed) {
      await this.ctx.storage.put('claims', this.claims);
      await this.ctx.storage.put('houseFurniture', this.furniture);
      await this.ctx.storage.put('houseDecor', this.decor);
      await this.ctx.storage.put('houseLevels', this.levels);
      await this.ctx.storage.put('mailboxes', this.mailboxes);
    }
    // 소소가 쓰던 기록(마지막 자리·집 가구 시딩 표시·이웃별 기억)은 더 이상 필요 없습니다.
    try {
      await this.ctx.storage.delete('villagerPos');
      await this.ctx.storage.delete('villagerHomeFurnished');
      await this.ctx.storage.delete('sosoMemories');
    } catch (e) { /* 지울 것이 없으면 그만입니다 */ }
    await this.ctx.storage.put(RESET_HOUSE7_FLAG, true);
    if (changed) this.broadcastAll({ t: 'houses', houses: this.claims });
    return changed;
  }

  // 2026-12-19 검수용 임시 소유권 정리 — '검수19q'가 잡아 둔 테스트 집(house-8)의 소유권·층 업그레이드·
  // 가구·기본 가구 편입 표시·벽지/바닥재·우편함을 검수 전 빈집 상태(1층 기본 책장·화분만)로 되돌립니다.
  // 검수 이름이 아니면 아무것도 하지 않으므로 여러 번 기동해도 안전합니다(검수 마무리 2026-12-19).
  async resetTestClaim1219q() {
    // 한 번만 실행합니다 — 검수 이름이 아니면 아무것도 건드리지 않고 표시만 남깁니다.
    const done = await this.ctx.storage.get(TEST_CLAIM_FLAG_1219Q);
    if (done) return false;
    const id = TEST_HOUSE_1219Q;
    const c = this.claims[id];
    let changed = false;
    if (c && TEST_CLAIM_NICKS_1219Q.indexOf(c.nick) !== -1) {
      delete this.claims[id];
      delete this.levels[id];
      delete this.decor[id];
      delete this.mailboxes[id];
      // 1층 가구는 검수 전 상태(예전 1회성 기본 편입 책장·화분)로 되돌리고 2·3층 기록은 비웁니다
      this.furniture[id] = DEFAULT_FURNITURE.map(function (d) { return Object.assign({}, d); });
      for (let f = 2; f <= MAX_HOUSE_LEVEL; f++) {
        const key = id + '-' + f;
        delete this.furniture[key];
        delete this.decor[key];
        delete this.furnAdopted[key];
      }
      delete this.furnAdopted[id];
      await this.ctx.storage.put('claims', this.claims);
      await this.ctx.storage.put('houseLevels', this.levels);
      await this.ctx.storage.put('houseDecor', this.decor);
      await this.ctx.storage.put('mailboxes', this.mailboxes);
      await this.ctx.storage.put('houseFurniture', this.furniture);
      await this.ctx.storage.put('houseFurnAdopted', this.furnAdopted);
      changed = true;
    }
    await this.ctx.storage.put(TEST_CLAIM_FLAG_1219Q, true);
    return changed;
  }

  // 2026-12-20 검수용 임시 소유권 정리 — '검수20b'·'검수20b2'가 잡아 둔 테스트 집(house-8·house-9)의
  // 소유권·층 업그레이드·가구·기본 가구 편입 표시·벽지/바닥재·우편함을 원래의 빈집 상태로 되돌립니다.
  // 검수 이름이 아니면 아무것도 하지 않으므로 여러 번 기동해도 안전합니다(검수 마무리 2026-12-20).
  async resetTestClaim1220b() {
    const done = await this.ctx.storage.get(TEST_CLAIM_FLAG_1220B);
    if (done) return false;
    let changed = false;
    TEST_HOUSES_1220B.forEach((id) => {
      const c = this.claims[id];
      if (!c || TEST_CLAIM_NICKS_1220B.indexOf(c.nick) === -1) return;
      delete this.claims[id];
      delete this.levels[id];
      delete this.decor[id];
      delete this.mailboxes[id];
      this.furniture[id] = DEFAULT_FURNITURE.map(function (d) { return Object.assign({}, d); });
      for (let f = 2; f <= MAX_HOUSE_LEVEL; f++) {
        const key = id + '-' + f;
        delete this.furniture[key];
        delete this.decor[key];
        delete this.furnAdopted[key];
      }
      delete this.furnAdopted[id];
      changed = true;
    });
    if (changed) {
      await this.ctx.storage.put('claims', this.claims);
      await this.ctx.storage.put('houseLevels', this.levels);
      await this.ctx.storage.put('houseDecor', this.decor);
      await this.ctx.storage.put('mailboxes', this.mailboxes);
      await this.ctx.storage.put('houseFurniture', this.furniture);
      await this.ctx.storage.put('houseFurnAdopted', this.furnAdopted);
    }
    await this.ctx.storage.put(TEST_CLAIM_FLAG_1220B, true);
    return changed;
  }

  // 2026-12-20 반려동물 집 배정 검수 정리 — '검수20d'가 잡아 둔 테스트 집(house-8·house-9)의
  // 소유권·층 업그레이드·가구(배정된 동물 포함)·기본 가구 편입 표시·벽지/바닥재·우편함을 원래의 빈집 상태로 되돌립니다.
  // 검수 이름이 아니면 아무것도 하지 않으므로 여러 번 기동해도 안전합니다(검수 마무리 2026-12-20).
  async resetTestClaim1220d() {
    const done = await this.ctx.storage.get(TEST_CLAIM_FLAG_1220D);
    if (done) return false;
    let changed = false;
    TEST_HOUSES_1220D.forEach((id) => {
      const c = this.claims[id];
      if (!c || TEST_CLAIM_NICKS_1220D.indexOf(c.nick) === -1) return;
      delete this.claims[id];
      delete this.levels[id];
      delete this.decor[id];
      delete this.mailboxes[id];
      this.furniture[id] = DEFAULT_FURNITURE.map(function (d) { return Object.assign({}, d); });
      for (let f = 2; f <= MAX_HOUSE_LEVEL; f++) {
        const key = id + '-' + f;
        delete this.furniture[key];
        delete this.decor[key];
        delete this.furnAdopted[key];
      }
      delete this.furnAdopted[id];
      changed = true;
    });
    if (changed) {
      await this.ctx.storage.put('claims', this.claims);
      await this.ctx.storage.put('houseLevels', this.levels);
      await this.ctx.storage.put('houseDecor', this.decor);
      await this.ctx.storage.put('mailboxes', this.mailboxes);
      await this.ctx.storage.put('houseFurniture', this.furniture);
      await this.ctx.storage.put('houseFurnAdopted', this.furnAdopted);
    }
    await this.ctx.storage.put(TEST_CLAIM_FLAG_1220D, true);
    if (changed) this.broadcastAll({ t: 'houses', houses: this.claims });
    return changed;
  }

  // 2026-12-20 상단 🐾 반려동물 관리 탭 검수 정리 — '검수20f'가 잡아 둔 테스트 집(house-8·house-9)의
  // 소유권·층 업그레이드·가구(배정된 동물 포함)·기본 가구 편입 표시·벽지/바닥재·우편함을 원래의 빈집 상태로 되돌립니다.
  // 검수 이름이 아니면 아무것도 하지 않으므로 여러 번 기동해도 안전합니다(검수 마무리 2026-12-20).
  async resetTestClaim1220f() {
    const done = await this.ctx.storage.get(TEST_CLAIM_FLAG_1220F);
    if (done) return false;
    let changed = false;
    TEST_HOUSES_1220F.forEach((id) => {
      const c = this.claims[id];
      if (!c || TEST_CLAIM_NICKS_1220F.indexOf(c.nick) === -1) return;
      delete this.claims[id];
      delete this.levels[id];
      delete this.decor[id];
      delete this.mailboxes[id];
      this.furniture[id] = DEFAULT_FURNITURE.map(function (d) { return Object.assign({}, d); });
      for (let f = 2; f <= MAX_HOUSE_LEVEL; f++) {
        const key = id + '-' + f;
        delete this.furniture[key];
        delete this.decor[key];
        delete this.furnAdopted[key];
      }
      delete this.furnAdopted[id];
      changed = true;
    });
    if (changed) {
      await this.ctx.storage.put('claims', this.claims);
      await this.ctx.storage.put('houseLevels', this.levels);
      await this.ctx.storage.put('houseDecor', this.decor);
      await this.ctx.storage.put('mailboxes', this.mailboxes);
      await this.ctx.storage.put('houseFurniture', this.furniture);
      await this.ctx.storage.put('houseFurnAdopted', this.furnAdopted);
    }
    await this.ctx.storage.put(TEST_CLAIM_FLAG_1220F, true);
    if (changed) this.broadcastAll({ t: 'houses', houses: this.claims });
    return changed;
  }

  // 2026-12-20 반려동물 가구 4종 빈 가구화 검수 정리 — '검수20g'가 잡아 둔 테스트 집(house-8·house-9)의
  // 소유권·층 업그레이드·가구(배정된 동물 포함)·기본 가구 편입 표시·벽지/바닥재·우편함을 원래의 빈집 상태로 되돌립니다.
  // 검수 이름이 아니면 아무것도 하지 않으므로 여러 번 기동해도 안전합니다(검수 마무리 2026-12-20).
  async resetTestClaim1220g() {
    const done = await this.ctx.storage.get(TEST_CLAIM_FLAG_1220G);
    if (done) return false;
    let changed = false;
    TEST_HOUSES_1220G.forEach((id) => {
      const c = this.claims[id];
      if (!c || TEST_CLAIM_NICKS_1220G.indexOf(c.nick) === -1) return;
      delete this.claims[id];
      delete this.levels[id];
      delete this.decor[id];
      delete this.mailboxes[id];
      this.furniture[id] = DEFAULT_FURNITURE.map(function (d) { return Object.assign({}, d); });
      for (let f = 2; f <= MAX_HOUSE_LEVEL; f++) {
        const key = id + '-' + f;
        delete this.furniture[key];
        delete this.decor[key];
        delete this.furnAdopted[key];
      }
      delete this.furnAdopted[id];
      changed = true;
    });
    if (changed) {
      await this.ctx.storage.put('claims', this.claims);
      await this.ctx.storage.put('houseLevels', this.levels);
      await this.ctx.storage.put('houseDecor', this.decor);
      await this.ctx.storage.put('mailboxes', this.mailboxes);
      await this.ctx.storage.put('houseFurniture', this.furniture);
      await this.ctx.storage.put('houseFurnAdopted', this.furnAdopted);
    }
    await this.ctx.storage.put(TEST_CLAIM_FLAG_1220G, true);
    if (changed) this.broadcastAll({ t: 'houses', houses: this.claims });
    return changed;
  }

  /* ------------------------------ 소유권 복구 ------------------------------ */

  // 잠들었다 깨어날 때 한 번: LEGACY_NICKS에 적힌 옛 이름이 그대로면 새 이름으로 바꿉니다.
  // (이미 새 이름이거나 다른 사람 이름이면 건드리지 않는 1회성 복구)
  migrateLegacyClaims() {
    let changed = false;
    Object.keys(LEGACY_NICKS).forEach((houseId) => {
      const rule = LEGACY_NICKS[houseId];
      const c = this.claims[houseId];
      if (!c || c.nick !== rule.from) return;
      c.nick = rule.to;
      changed = true;
    });
    return changed;
  }

  // 예전엔 집 벽에 고정돼 있던 책장·화분을 가구 목록으로 한 번만 옮겨 담습니다.
  // 옮긴 뒤에는 주인이 다른 가구처럼 옮기거나 치울 수 있습니다(집마다 1회).
  async migrateDefaultFurniture() {
    const done = await this.ctx.storage.get('furnDefaultDone');
    const seen = Array.isArray(done) ? done.slice() : [];
    let changed = false;
    let listChanged = false;
    HOUSE_IDS.forEach((houseId) => {
      if (seen.indexOf(houseId) !== -1) return;
      seen.push(houseId);
      changed = true;
      const list = Array.isArray(this.furniture[houseId]) ? this.furniture[houseId].slice() : [];
      DEFAULT_FURNITURE.forEach((d) => {
        if (list.some((it) => it.id === d.id)) return;   // 이미 있으면(주인이 놓아 둔 책장·화분) 건드리지 않습니다
        const spot = freeFurnitureSpot(list, d.id, d.rot, { x: d.x, y: d.y });
        if (!spot) return;
        list.push({ id: d.id, x: spot.x, y: spot.y, rot: d.rot });
        listChanged = true;
      });
      this.furniture[houseId] = list;
    });
    if (changed) await this.ctx.storage.put('furnDefaultDone', seen);
    if (listChanged) await this.ctx.storage.put('houseFurniture', this.furniture);
    return changed || listChanged;
  }

  /* ------------------------------ 🌱 텃밭 농사 ------------------------------ */

  // 🌅 매일 08:00(KST)에 밭은 새로 시작합니다 — 그 전에 심어 둔 작물은 아침에 비워집니다.
  // (08:00을 넘겨 자라고 있어도 마찬가지 — 08:00 이후에 새로 심은 밭만 남습니다.)
  pruneExpiredFarmPlots(broadcast) {
    const cut = latestFarmResetAt(Date.now());
    let changed = false;
    Object.keys(this.farmPlots).forEach(function (plot) {
      const p = this.farmPlots[plot];
      const at = (p && typeof p === 'object') ? (Number(p.plantedAt) || 0) : 0;
      if (at < cut) { delete this.farmPlots[plot]; changed = true; }
    }, this);
    if (!changed) return false;
    this.ctx.storage.put('farmPlots', this.farmPlots).catch(function () {});
    // 밭을 보던 사람들 화면에서도 그 자리에서 사라집니다
    if (broadcast !== false) this.broadcastAll({ t: 'farm', plots: this.farmPlots, by: 'reset' });
    return true;
  }

  // 메시지마다 불러도 가벼운 확인 — 이미 지금 아침 몫을 처리했으면 숫자 하나만 비교하고 끝냅니다.
  maybeDailyFarmReset() {
    const cut = latestFarmResetAt(Date.now());
    if (this.farmResetAt === cut) return false;
    this.farmResetAt = cut;
    return this.pruneExpiredFarmPlots(true);
  }

  onFarmPlant(ws, st, msg) {
    if (!st.joined) return;
    const plot = String(msg.plot || '');
    if (FARM_PLOTS.indexOf(plot) === -1) return;
    const item = String(msg.item || '');
    if (FARM_ITEMS.indexOf(item) === -1) return;
    const now = Date.now();
    if (now - (st.lastFarm || 0) < 250) return;
    st.lastFarm = now;
    ws.serializeAttachment(st);
    if (this.farmPlots[plot]) {
      this.sendTo(ws, { t: 'farm_fail', plot: plot, reason: 'taken' });
      return;
    }
    this.farmPlots[plot] = { item: item, left: FARM_HARVEST_MAX, plantedAt: now };
    this.ctx.storage.put('farmPlots', this.farmPlots).catch(function () {});
    this.broadcastAll({ t: 'farm', plots: this.farmPlots, by: st.id });
    this.sendTo(ws, { t: 'farm_ok', action: 'plant', plot: plot, item: item, left: FARM_HARVEST_MAX });
  }

  onFarmHarvest(ws, st, msg) {
    if (!st.joined) return;
    const plot = String(msg.plot || '');
    if (FARM_PLOTS.indexOf(plot) === -1) return;
    const now = Date.now();
    if (now - (st.lastFarm || 0) < 120) { this.sendTo(ws, { t: 'farm_fail', plot: plot, reason: 'slow' }); return; }
    st.lastFarm = now;
    ws.serializeAttachment(st);
    const p = this.farmPlots[plot];
    if (!p) { this.sendTo(ws, { t: 'farm_fail', plot: plot, reason: 'empty' }); return; }
    if (now - p.plantedAt < FARM_GROW_MS) {
      this.sendTo(ws, { t: 'farm_fail', plot: plot, reason: 'growing', leftMs: FARM_GROW_MS - (now - p.plantedAt) });
      return;
    }
    const left = Math.max(0, Math.floor(p.left) - 1);
    if (left <= 0) delete this.farmPlots[plot];
    else this.farmPlots[plot] = { item: p.item, left: left, plantedAt: now };
    this.ctx.storage.put('farmPlots', this.farmPlots).catch(function () {});
    this.broadcastAll({ t: 'farm', plots: this.farmPlots, by: st.id });
    this.sendTo(ws, { t: 'farm_ok', action: 'harvest', plot: plot, item: p.item, left: left });
  }

  /* ------------------------------ 🌾 마을 수확물 함께 리젠 ------------------------------ */

  // 마을에 자라는 밀·채집물·나무 과일을 하나 땁니다.
  // 60초가 안 지난 것을 누르면 [자라는 중]으로 알려 주고, 그렇지 않으면 모든 사람에게 즉시 알립니다.
  onWorldPick(ws, st, msg) {
    if (!st.joined) return;
    const id = String(msg.id || '');
    const item = WORLD_CROPS[id];
    if (!item) return;
    const now = Date.now();
    if (now - (st.lastCrop || 0) < 160) {
      // 너무 잦은 연타 — 조용히 버리지 않고 "지금은 안 됨"을 알려 화면이 되돌아가게 합니다
      this.sendTo(ws, { t: 'world_pick_fail', id: id, item: item, reason: 'slow', leftMs: 0 });
      return;
    }
    st.lastCrop = now;
    ws.serializeAttachment(st);

    this.pruneWorldPicks();
    const cur = this.worldPicks[id];
    if (cur && now - cur.at < worldCropMs(id)) {
      this.sendTo(ws, { t: 'world_pick_fail', id: id, item: item, reason: 'growing', leftMs: worldCropMs(id) - (now - cur.at) });
      return;
    }

    this.worldPicks[id] = { at: now, by: st.id, nick: st.nickname };
    this.ctx.storage.put('worldPicks', this.worldPicks).catch(function () {});

    // 나 말고 마을의 모두에게 — 누가 어느 것을 땄고 잠시 뒤 함께 다시 자란다고 알립니다
    this.broadcast({
      t: 'world_pick', id: id, item: item, by: st.id, nickname: st.nickname,
      at: now, leftMs: worldCropMs(id)
    }, ws);
    // 딴 사람에게는 결과를 따로 — 이때 가방에 담깁니다
    this.sendTo(ws, { t: 'world_pick_ok', id: id, item: item, at: now, leftMs: worldCropMs(id) });
  }

  // 리젠 시간이 지난 기록은 지웁니다 (다시 자란 것은 시간으로 계산하므로 따로 알리지 않습니다)
  pruneWorldPicks() {    const now = Date.now();
    let changed = false;
    Object.keys(this.worldPicks).forEach((id) => {
      const v = this.worldPicks[id];
      if (!v || !v.at || now - v.at >= worldCropMs(id)) {
        delete this.worldPicks[id];
        changed = true;
      }
    });
    if (changed) this.ctx.storage.put('worldPicks', this.worldPicks).catch(function () {});
    return changed;
  }

  // 새로 들어온 사람에게 지금 자라고 있는 수확물만 { id: 남은 ms }로 내려 줍니다
  worldCropState() {
    this.pruneWorldPicks();
    const now = Date.now();
    const out = {};
    Object.keys(this.worldPicks).forEach((id) => {
      const left = worldCropMs(id) - (now - this.worldPicks[id].at);
      if (left > 0) out[id] = left;
    });
    return out;
  }

  /* ------------------------------ ✨ 요리를 먹은 반짝이 ------------------------------ */

  // 요리를 먹은 사람이 보낸 [반짝이 남은 시간]을 기억했다가 같은 장면의 모두에게 알립니다.
  // 최대 10분(SPARKLE_MS)을 넘는 값은 받지 않습니다.
  onSparkle(ws, st, msg) {
    if (!st.joined) return;
    const left = Math.max(0, Math.min(SPARKLE_MS, Math.round(Number(msg.leftMs) || 0)));
    st.sparkleUntil = left > 0 ? Date.now() + left : 0;
    ws.serializeAttachment(st);
    this.broadcastScene({ t: 'player_update', player: publicPlayer(st) }, st.scene || 'outside', ws);
    this.sendTo(ws, { t: 'sparkle_ok', leftMs: left });
  }

  // ⛺ 캠핑장 모닥불 굽기 — CAMP_GRILL에 있는 생 간식만 받아, 같은 장면 사람들에게 굽는 중임을 알립니다.
  // (굽기가 끝난 구운 간식은 소모품이라 브라우저 가방을 진짜로 두고, 서버는 이름·시간만 검증해 중계합니다)
  onCampGrill(ws, st, msg) {
    if (!st.joined) return;
    const raw = String(msg.raw || '');
    const g = CAMP_GRILL[raw];
    if (!g) return;
    const now = Date.now();
    if (now - (st.lastGrill || 0) < 500) return;
    st.lastGrill = now;
    ws.serializeAttachment(st);
    this.broadcastScene({
      t: 'camp_grill', id: st.id, nick: st.nickname, raw: raw, dish: g.dish, name: g.name, ms: g.ms
    }, st.scene || 'outside', ws);
  }

  sendTo(ws, obj) {
    try { ws.send(JSON.stringify(obj)); } catch (e) {}
  }

  /* ------------------------------ 👥 지금 누가 어디에 있나 ------------------------------ */
  // 왼쪽 위 'N명 접속'을 누르면 이 목록을 보여 줍니다 — 닉네임과 지금 있는 자리만 보냅니다.
  sendWho(ws) {
    const list = [];
    this.ctx.getWebSockets().forEach((w) => {
      const s = safeState(w);
      if (!s || !s.joined) return;
      list.push({ n: s.nickname, s: s.scene || 'outside', me: w === ws });
    });
    list.sort(function (a, b) {
      if (a.s !== b.s) return a.s < b.s ? -1 : 1;
      return a.n < b.n ? -1 : a.n > b.n ? 1 : 0;
    });
    this.sendTo(ws, { t: 'who_list', list: list });
  }

  /* ------------------------------ 🐾 반려동물 ------------------------------ */

  // 분양받은 동물의 종류·색·이름을 기억하고, 같은 장면 사람들에게도 알립니다.
  // 배고픔은 화면이 계산해서 알려 주는 값이라 그대로 보관합니다.
  onPet(ws, st, msg) {
    if (!st.joined) return;
    // 반려동물은 작고 검증된 값이라 잦은 변경(입양 직후 다른 동물로 바꾸기)도 그대로 받습니다
    st.pet = cleanPet(msg.pet);
    ws.serializeAttachment(st);
    this.broadcastScene({ t: 'player_update', player: publicPlayer(st) }, st.scene || 'outside', ws);
    this.sendTo(ws, { t: 'pet_ok', pet: st.pet });
  }

  // 다른 사람 화면에서도 그 동물 머리 위에 하트가 통통 뜨게 합니다.
  onPetFeed(ws, st) {
    if (!st.joined || !st.pet) return;
    this.broadcastScene({ t: 'pet_feed', id: st.id, nickname: st.nickname }, st.scene || 'outside', ws);
  }

  /* ------------------------------ 🪑 앉기·눕기 ------------------------------ */

  // 의자·벤치에 앉거나 침대에 누른 자세를 기억해 두고, 같은 장면의 다른 사람 화면에도 알립니다.
  // 자세를 풀 때('')는 서 있는 자리만 알립니다(위치는 클라이언트가 move로도 계속 맞춥니다).
  onPose(ws, st, msg) {
    if (!st.joined) return;
    const k = msg.k === 'sit' || msg.k === 'lie' ? msg.k : '';
    st.pose = k;
    if (k) {
      const x = Number(msg.x), y = Number(msg.y);
      if (isFinite(x) && isFinite(y)) {
        st.x = Math.max(0, Math.min(WORLD_W, Math.round(x * 10) / 10));
        st.y = Math.max(0, Math.min(WORLD_H, Math.round(y * 10) / 10));
      }
    }
    ws.serializeAttachment(st);
    this.broadcastScene({ t: 'player_update', player: publicPlayer(st) }, st.scene || 'outside', ws);
  }

  /* ------------------------------ 🎁 이웃끼리 선물 ------------------------------ */

  // 선물은 보낸 사람의 가방·지갑과 받는 사람의 가방·지갑이 각자 브라우저에 있어서,
  // 서버는 두 사람 사이에서 [누가 누구에게 무엇을] 전달만 해 줍니다.
  // 받는 사람이 가방이 가득 차 받지 못하면 gift_result(ok:false)로 보낸 사람에게 돌려줘 증발을 막습니다.
  socketById(id) {
    let found = null;
    this.ctx.getWebSockets().forEach(function (w) {
      if (found) return;
      const s = safeState(w);
      if (s && s.joined && !s.kicked && s.id === id) found = w;
    });
    return found;
  }

  onGift(ws, st, msg) {
    if (!st.joined) return;
    const now = Date.now();
    if (now - (st.lastGift || 0) < GIFT_GAP_MS) return;
    st.lastGift = now;
    ws.serializeAttachment(st);

    const toId = String(msg.to || '').slice(0, 24);
    const kind = msg.kind === 'coin' ? 'coin' : 'item';
    const earlyId = String(msg.giftId || '').slice(0, 16);
    const fail = (reason) => this.sendTo(ws, { t: 'gift_fail', reason: reason, to: toId, giftId: earlyId });

    const target = this.socketById(toId);
    if (!target) return fail('gone');
    const ts = safeState(target);
    if (!ts || !ts.joined) return fail('gone');
    if (!sameScene(ts, st)) return fail('far');
    const dist = Math.hypot((Number(ts.x) || 0) - (Number(st.x) || 0), (Number(ts.y) || 0) - (Number(st.y) || 0));
    if (dist > GIFT_RADIUS) return fail('far');

    const giftId = earlyId || crypto.randomUUID().slice(0, 8);
    const out = { t: 'gift_in', giftId: giftId, fromId: st.id, fromNick: st.nickname, kind: kind };
    if (kind === 'coin') {
      const coins = clampInt(msg.coins, 1, GIFT_MAX_COINS, 0);
      if (!coins) return fail('amount');
      out.coins = coins;
    } else {
      const item = String(msg.item || '').slice(0, 24).replace(/[^a-z_]/g, '');
      if (!item) return fail('item');
      const ik = msg.itemKind === 'fish' ? 'fish' : (msg.itemKind === 'bread' ? 'bread' : 'gather');
      const n = clampInt(msg.n, 1, GIFT_MAX_ITEMS, 0);
      if (!n) return fail('item');
      out.item = item;
      out.itemKind = ik;
      out.n = n;
    }
    this.sendTo(target, out);
    this.sendTo(ws, { t: 'gift_sent', giftId: giftId });
  }

  // 받는 사람이 알려 준 결과를 보낸 사람에게 그대로 전합니다.
  onGiftResult(ws, st, msg) {
    if (!st.joined) return;
    const toId = String(msg.to || '').slice(0, 24);
    const giftId = String(msg.giftId || '').slice(0, 16);
    if (!toId || !giftId) return;
    const from = this.socketById(toId);
    if (!from) return;
    this.sendTo(from, {
      t: 'gift_result',
      giftId: giftId,
      ok: !!msg.ok,
      reason: typeof msg.reason === 'string' ? msg.reason.slice(0, 24) : '',
      nick: st.nickname
    });
  }

  // 닉네임을 바꾼 사람이 보낸 예전 이름들(prevNicks)로 남아 있는 집을 새 닉네임으로 승계합니다.
  // 한 사람 한 채 규칙은 그대로 — 새 닉네임이 이미 집을 가졌으면 아무것도 바꾸지 않고,
  // 예전 이름이 여러 집에 남아 있어도 가장 최근에 가진 한 채만 넘겨줍니다.
  adoptClaimsByPrevNicks(st, prevNicks) {
    const list = safePrevNicks(prevNicks, st.nickname);
    if (!list.length) return false;
    const already = HOUSE_IDS.some((id) => {
      const c = this.claims[id];
      return !!c && (c.id === st.id || c.nick === st.nickname);
    });
    if (already) return false;
    let target = '';
    HOUSE_IDS.forEach((id) => {
      const c = this.claims[id];
      if (!c || !c.nick || c.nick === st.nickname) return;
      if (list.indexOf(c.nick) === -1) return;
      if (!target || (c.at || 0) > (this.claims[target].at || 0)) target = id;
    });
    if (!target) return false;
    this.claims[target].nick = st.nickname;
    this.claims[target].id = st.id;
    return true;
  }

  /* ------------------------------ 📲 캐릭터 이어하기 ------------------------------ */

  // 6자리 코드 한 개 — 헷갈리는 0·O·1·I·L은 뺀 대문자/숫자
  makeTransferCode() {
    const buf = new Uint8Array(TRANSFER_CODE_LEN);
    crypto.getRandomValues(buf);
    let out = '';
    for (let i = 0; i < buf.length; i++) out += TRANSFER_CODE_CHARS[buf[i] % TRANSFER_CODE_CHARS.length];
    return out;
  }

  normalizeTransferCode(v) {
    const code = String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '');
    return code.length === TRANSFER_CODE_LEN ? code : '';
  }

  // 만료된 코드를 지웁니다 — 바뀐 게 있으면 true
  pruneTransfers() {
    const now = Date.now();
    let changed = false;
    Object.keys(this.transfers).forEach((code) => {
      const t = this.transfers[code];
      if (!t || !isFinite(t.exp) || t.exp <= now) { delete this.transfers[code]; changed = true; }
    });
    return changed;
  }

  // 1분 안에 틀린 코드가 너무 많으면 잠깐 막습니다 (6자리 코드를 무작위로 찍어 보지 못하게)
  transferBlocked() {
    const now = Date.now();
    this.transferFails = (Array.isArray(this.transferFails) ? this.transferFails : []).filter((t) => now - t < 60000);
    return this.transferFails.length >= TRANSFER_FAIL_MAX;
  }

  // 내보내기 — 지금 브라우저의 세이브 문자열(localStorage STORE_KEY)과 기기 id(CID_KEY)를 그대로 맡기고 6자리 코드를 받습니다.
  // 원본 브라우저의 기록은 그대로 남습니다(복사해서 옮기는 방식).
  async transferExport(body) {
    const raw = typeof body.store === 'string' ? body.store : '';
    if (raw.length < 2 || raw.length > TRANSFER_STORE_MAX) return { ok: false, error: 'bad-save' };
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ok: false, error: 'bad-save' };
    const nick = typeof parsed.nickname === 'string' ? parsed.nickname.trim().slice(0, 10) : '';
    if (!nick) return { ok: false, error: 'no-character' };
    const cid = typeof body.cid === 'string' && /^[A-Za-z0-9_-]{8,48}$/.test(body.cid) ? body.cid : '';

    this.pruneTransfers();
    // 동시에 살아 있는 코드가 너무 많으면 가장 오래된 것부터 정리합니다
    const codes = Object.keys(this.transfers);
    if (codes.length >= TRANSFER_MAX) {
      codes.sort((a, b) => (this.transfers[a].at || 0) - (this.transfers[b].at || 0));
      codes.slice(0, codes.length - TRANSFER_MAX + 1).forEach((c) => delete this.transfers[c]);
    }
    let code = '';
    for (let i = 0; i < 20; i++) {
      const c = this.makeTransferCode();
      if (!this.transfers[c]) { code = c; break; }
    }
    if (!code) return { ok: false, error: 'busy' };
    const now = Date.now();
    const exp = now + TRANSFER_TTL_MS;
    this.transfers[code] = { store: raw, cid: cid, nick: nick, at: now, exp: exp };
    await this.ctx.storage.put(TRANSFER_KEY, this.transfers);
    return { ok: true, code: code, nickname: nick, expiresAt: exp, ttlHours: Math.round(TRANSFER_TTL_MS / 3600000) };
  }

  // 확인(peek) — 코드를 쓰지 않고 닉네임만 알려 줍니다. ?transfer=링크로 들어왔을 때 "이어받을까요?" 창에 씁니다.
  async transferPeek(body) {
    const code = this.normalizeTransferCode(body && body.code);
    if (!code) return { ok: false, error: 'bad-code' };
    if (this.transferBlocked()) return { ok: false, error: 'too-many' };
    if (this.pruneTransfers()) { try { await this.ctx.storage.put(TRANSFER_KEY, this.transfers); } catch (e) {} }
    const t = this.transfers[code];
    if (!t) { this.transferFails.push(Date.now()); return { ok: false, error: 'not-found' }; }
    return { ok: true, nickname: t.nick, expiresAt: t.exp };
  }

  // 불러오기(import) — 코드에 맡겨 둔 세이브와 기기 id를 돌려주고, 코드는 바로 지웁니다(일회성).
  async transferImport(body) {
    const code = this.normalizeTransferCode(body && body.code);
    if (!code) return { ok: false, error: 'bad-code' };
    if (this.transferBlocked()) return { ok: false, error: 'too-many' };
    if (this.pruneTransfers()) { try { await this.ctx.storage.put(TRANSFER_KEY, this.transfers); } catch (e) {} }
    const t = this.transfers[code];
    if (!t) { this.transferFails.push(Date.now()); return { ok: false, error: 'not-found' }; }
    const out = { ok: true, nickname: t.nick, store: t.store, cid: t.cid || '', expiresAt: t.exp };
    delete this.transfers[code];
    await this.ctx.storage.put(TRANSFER_KEY, this.transfers);
    return out;
  }

  /* ------------------------------ 메시지 처리 ------------------------------ */

  async onJoin(ws, st, msg) {
    if (st.joined) return;
    const nickname = cleanNickname(msg.nickname) || '이웃';
    const avatar = clampInt(msg.avatar, 0, 7, 0);
    const cid = typeof msg.cid === 'string' ? msg.cid.slice(0, 48) : '';
    st.cid = cid;

    // 새로고침·카톡 인앱 브라우저 재접속 때 서버에 남아 있던 옛 연결을 먼저 정리합니다.
    // (같은 기기 cid 이거나 같은 닉네임이면 같은 사람으로 봅니다 — 예전엔 분신이 둘로 보였습니다)
    this.dropDuplicates(ws, nickname, cid);

    const live = this.joinedSockets().filter(function (w) {
      const s = safeState(w);
      return s && s.joined && !s.kicked;
    });
    if (live.length >= MAX_PLAYERS) {
      try { ws.send(JSON.stringify({ t: 'error', message: '마을이 가득 찼어요. 잠시 뒤 다시 들어와 주세요.' })); } catch (e) {}
      try { ws.close(1013, 'full'); } catch (e) {}
      return;
    }

    const spawn = this.spawnPoint(live.length);
    const reqScene = (msg.rejoin && typeof msg.scene === 'string' && SCENES.indexOf(msg.scene) !== -1 &&
      (houseFloorNum(msg.scene) <= 1 || houseFloorNum(msg.scene) <= (this.levels[houseBaseId(msg.scene)] || 1)))
      ? msg.scene : 'outside';
    const reqX = Number(msg.x), reqY = Number(msg.y);
    const hasPos = !!(msg.rejoin && isFinite(reqX) && isFinite(reqY));
    st.nickname = nickname;
    st.avatar = avatar;
    st.hat = validHat(msg.hat);
    st.outfit = validOutfit(msg.outfit);
    // 🏷️ 이름표 옆에 붙는 칭호 (허용된 20종 id · 친밀도 100%의 히든 칭호 · 빈 문자열)
    st.title = this.validTitleFor(nickname, msg.title);
    st.hair = validHairStyle(msg.hair);
    st.hairColor = validHairColor(msg.hairColor);
    st.scene = reqScene;
    st.joined = true;
    st.joinedAt = Date.now();
    st.pet = cleanPet(msg.pet);
    st.x = hasPos ? Math.max(0, Math.min(WORLD_W, Math.round(reqX * 10) / 10)) : spawn.x;
    st.y = hasPos ? Math.max(0, Math.min(WORLD_H, Math.round(reqY * 10) / 10)) : spawn.y;
    st.dir = (msg.rejoin && (msg.dir === 'up' || msg.dir === 'down' || msg.dir === 'left' || msg.dir === 'right')) ? msg.dir : 'down';
    ws.serializeAttachment(st);

    // 닉네임을 바꾼 사람이 예전 이름으로 남은 집을 그대로 찾을 수 있게 승계합니다.
    if (this.adoptClaimsByPrevNicks(st, msg.prevNicks)) {
      await this.ctx.storage.put('claims', this.claims);
      this.broadcastAll({ t: 'houses', houses: this.claims });
    }

    // 🛋️ 집 주인이 자기 집(1·2·3층)에 들어와 있으면 그 방의 기본 바닥 가구를 1회 편입합니다
    // (새로고침·재접속으로 집 안에 바로 돌아온 경우)
    if (houseBaseId(st.scene) && this.isHouseOwner(houseBaseId(st.scene), st)) {
      try { await this.adoptHouseDefaults(st.scene, st.id); } catch (e) { /* 편입이 실패해도 입장은 계속 */ }
    }

    const player = publicPlayer(st);
    // 같은 장면(여기서는 마을)에 있는 사람만 보냅니다
    const others = live
      .map(function (w) { return safeState(w); })
      .filter(function (s) { return s && s.joined && sameScene(s, st); })
      .map(publicPlayer)
      .filter(Boolean);
    const taken = Object.keys(this.items).filter(function (id) { return ITEM_IDS.indexOf(id) !== -1; });

    try {
      ws.send(JSON.stringify({
        t: 'state',
        you: Object.assign({}, player, { count: st.collected.length }),
        players: others,
        items: taken,
        houses: this.claims,
        furniture: this.furniture,
        furnAdopted: Object.keys(this.furnAdopted),
        decor: this.decor,
        // 🏡 집 업그레이드 단계 (집별 1·2·3층)
        levels: this.levels,
        farm: this.farmPlots,
        world: this.worldCropState(),
        mailboxes: this.mailboxes
      }));
    } catch (e) { return; }

    this.broadcastScene({ t: 'player_join', player: player }, st.scene, ws);
    if (st.scene === MAFIA_SCENE) { this.mafiaJoin(ws, st); this.mafiaSendState(ws, st); }
    if (st.scene === HOLDEM_SCENE) {
      // 같은 사람의 유예 자리가 있으면 그 자리·최신 스택 그대로 이어받습니다
      this.holdemEnter(ws, st);
    } else {
      // 홀덤펍 밖으로 다시 접속했으면 유예 중이던 자리는 바로 정산해 지갑으로 돌려줍니다
      this.holdemSettleOtherScene(st);
    }
    // 어느 씬에 들어와도 미정산 홀덤 칩이 있으면 holdem_cashout으로 보내 줍니다
    this.holdemFlushPending(ws, st);
    // 🏃 술래잡기 — 야외로 들어온 사람에게 모집·진행 상태를 알려 줍니다(끊겼다 돌아온 참가자 자리도 승계)
    if (st.scene === TAG_SCENE) { this.tagAdoptReconnect(st); this.tagSendState(ws, st); }
  }

  // 🏷️ 칭호를 달거나 벗었을 때 — 같은 장면 사람들의 이름표 옆 배지도 바로 따라갑니다
  onTitle(ws, st, msg) {
    if (!st.joined) return;
    const next = this.validTitleFor(st.nickname, msg.title);
    if (next === (st.title || '')) return;
    st.title = next;
    ws.serializeAttachment(st);
    this.broadcastScene({ t: 'player_update', player: publicPlayer(st) }, st.scene, ws);
  }

  // 🏷️ 칭호 검증 — 일반 20종은 누구나, 히든 칭호 '해적의 동료'(pirate_ally)는 서버에 저장된
  // 해적 친밀도가 100%인 사람만 달 수 있습니다.
  validTitleFor(nick, v) {
    const t = validTitle(v);
    if (t) return t;
    if (v === 'pirate_ally' && this.pirateAffinityFor(nick) >= PIRATE_AFFINITY_MAX) return 'pirate_ally';
    return '';
  }

  pirateAffinityFor(nick) {
    const key = cleanNickname(nick || '').slice(0, 10);
    const n = Math.round(Number((this.pirateAffinity || {})[key]) || 0);
    return Math.max(0, Math.min(PIRATE_AFFINITY_MAX, n));
  }

  onMove(ws, st, msg) {
    if (!st.joined) return;
    const now = Date.now();
    // 🏃 술래잡기 — 5초 카운트다운 동안 술래는 제자리에 대기합니다(서버에서도 이동을 받지 않아요)
    if (this.tag.phase === 'countdown' && this.tag.taggerId === st.id) return;
    if (now - st.lastMove < 25) return;
    const x = Number(msg.x), y = Number(msg.y);
    if (!isFinite(x) || !isFinite(y)) return;
    st.lastMove = now;
    st.x = Math.max(0, Math.min(WORLD_W, Math.round(x * 10) / 10));
    st.y = Math.max(0, Math.min(WORLD_H, Math.round(y * 10) / 10));
    if (msg.dir === 'up' || msg.dir === 'down' || msg.dir === 'left' || msg.dir === 'right') st.dir = msg.dir;
    ws.serializeAttachment(st);
    this.broadcastScene({ t: 'player_move', id: st.id, x: st.x, y: st.y, dir: st.dir }, st.scene, ws);
    // 🏃 술래잡기 — 참가자끼리 26px 안에 닿으면 자동으로 바통터치
    if ((st.scene || 'outside') === TAG_SCENE && this.tag.phase === 'playing') {
      this.tagTryAutoTouch(now);
    }
  }

  onChat(ws, st, msg) {
    if (!st.joined) return;
    const text = String(msg.text || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);
    if (!text) return;
    const now = Date.now();
    if (now - st.lastChat < 350) return;
    st.lastChat = now;
    ws.serializeAttachment(st);
    // 마피아방 안에서는 단계에 따라 말할 수 있는 사람과 통로가 달라집니다
    if ((st.scene || 'outside') === MAFIA_SCENE) return this.onMafiaChat(ws, st, text, now);
    this.broadcastScene({ t: 'chat', id: st.id, nickname: st.nickname, text: text, ts: now }, st.scene);
    // 🥃 재즈바에서 마스터의 답은 클라이언트가 /jazz-ai 로 요청합니다(워커가 Gemini를 대신 호출).
  }

  /* ------------------------------ 🥃 바닷가 재즈바 「로우 타이드」 ------------------------------ */
  // 마스터는 같은 재즈바(jazzbar) 사람들에게만 말합니다 — 채팅창과 머리 위 말풍선에 함께 뜹니다.

  // 닉네임별 기억 한 칸 — 최근 대화(history)·핵심 메모(memos)만 남깁니다.
  jazzMem(nick) {
    const key = String(nick || '').trim().slice(0, 10);
    if (!key) return null;
    let m = this.jazz[key];
    if (!m || typeof m !== 'object') {
      m = { history: [], memos: [], lastAt: 0, visits: 0, greetAt: 0, talkAt: 0 };
      this.jazz[key] = m;
    }
    if (!Array.isArray(m.history)) m.history = [];
    if (!Array.isArray(m.memos)) m.memos = [];
    return m;
  }

  jazzSave() {
    try { return this.ctx.storage.put(JAZZ_MEMORY_KEY, this.jazz); } catch (e) { return Promise.resolve(); }
  }

  // 📒 가게 공용 수첩 — 손님별 기억(jazz)과 별도 저장 키(jazzSharedMemos)에 남깁니다
  jazzSaveShared() {
    try { return this.ctx.storage.put(JAZZ_SHARED_KEY, this.jazzSharedMemos); } catch (e) { return Promise.resolve(); }
  }

  // 📒 바 전체 최근 일지 — 입장·대화를 시간 순으로 남깁니다(최대 30건, ctx.storage('jazzRoomLog'))
  jazzRoomLogAdd(nick, r, t, at) {
    const n = cleanNickname(nick || '');
    const text = String(t || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!n || !text) return false;
    if (!Array.isArray(this.jazzRoomLog)) this.jazzRoomLog = [];
    this.jazzRoomLog.push({ nick: n, r: r === 'm' ? 'm' : 'u', t: text, at: Number(at) || Date.now() });
    if (this.jazzRoomLog.length > JAZZ_ROOM_LOG_MAX) this.jazzRoomLog = this.jazzRoomLog.slice(-JAZZ_ROOM_LOG_MAX);
    return true;
  }

  jazzRoomLogSave() {
    try { return this.ctx.storage.put(JAZZ_ROOM_LOG_KEY, this.jazzRoomLog); } catch (e) { return Promise.resolve(); }
  }

  // 최근 일지의 시각을 "방금 / N분 전 / N시간 전 / N일 전"으로 바꿔 프롬프트에 적습니다
  jazzRoomAgo(at) {
    const dt = Math.max(0, Date.now() - (Number(at) || 0));
    if (dt < 60000) return '방금';
    const min = Math.round(dt / 60000);
    if (min < 60) return min + '분 전';
    const hr = Math.floor(dt / 3600000);
    if (hr < 24) return hr + '시간 전';
    return Math.floor(dt / 86400000) + '일 전';
  }

  // 공용 수첩에 한 줄 추가 — 공백 정리·길이 제한·중복(같은 줄) 제외 후 최대 20줄 유지
  jazzAddSharedMemo(line) {
    const text = String(line || '').replace(/\s+/g, ' ').trim().slice(0, JAZZ_MEMO_LEN);
    if (!text) return false;
    if (!Array.isArray(this.jazzSharedMemos)) this.jazzSharedMemos = [];
    if (this.jazzSharedMemos.indexOf(text) >= 0) return false;
    this.jazzSharedMemos.push(text);
    if (this.jazzSharedMemos.length > JAZZ_SHARED_MEMO_MAX) this.jazzSharedMemos = this.jazzSharedMemos.slice(-JAZZ_SHARED_MEMO_MAX);
    return true;
  }

  // 2026-12-20 한 번만 하는 씨앗 — 사용자가 게임에서 이미 남긴 거봉맘 부탁을 가게 공용 수첩에 한 줄 적어 둡니다.
  // 이미 비슷한 부탁(거봉아빠·사과)이 적혀 있으면 같은 줄을 또 넣지 않습니다.
  async seedJazzSharedMemo() {
    const done = await this.ctx.storage.get(JAZZ_SHARED_SEED_FLAG);
    if (done) return false;
    const dup = this.jazzSharedMemos.some(function (m) {
      const s = String(m || '');
      return s.indexOf('거봉아빠') >= 0 && s.indexOf('사과') >= 0;
    });
    if (!dup) {
      this.jazzSharedMemos.push(JAZZ_SHARED_SEED_TEXT.slice(0, JAZZ_MEMO_LEN));
      if (this.jazzSharedMemos.length > JAZZ_SHARED_MEMO_MAX) this.jazzSharedMemos = this.jazzSharedMemos.slice(-JAZZ_SHARED_MEMO_MAX);
      await this.jazzSaveShared();
    }
    try { await this.ctx.storage.put(JAZZ_SHARED_SEED_FLAG, Date.now()); } catch (e) {}
    return true;
  }

  // 2026-12-20 한 번만 — 실서버 검수(검수수첩A/B)가 남긴 테스트 공용 메모와 손님별 기록을 지웁니다.
  // 공용 수첩에는 실제 손님의 부탁(거봉맘 씨앗 포함)만 남기고, 검수수첩 이름이 든 줄만 걸러냅니다.
  async cleanJazzSharedTest() {
    const done = await this.ctx.storage.get(JAZZ_SHARED_TEST_CLEAN_FLAG);
    if (done) return false;
    const before = this.jazzSharedMemos.length;
    this.jazzSharedMemos = this.jazzSharedMemos.filter(function (m) { return String(m || '').indexOf('검수수첩') < 0; });
    let jazzChanged = false;
    Object.keys(this.jazz).forEach(function (k) {
      if (k.indexOf('검수수첩') >= 0) { delete this.jazz[k]; jazzChanged = true; }
    }.bind(this));
    if (this.jazzSharedMemos.length !== before) await this.jazzSaveShared();
    if (jazzChanged) await this.jazzSave();
    try { await this.ctx.storage.put(JAZZ_SHARED_TEST_CLEAN_FLAG, Date.now()); } catch (e) {}
    return true;
  }

  // 2026-12-20 한 번만 — ISFJ 톤 실서버 검수가 남긴 테스트 손님별 기록('검수톤'·'검수새봄'·'확인')을 지웁니다.
  // 공용 수첩에 그 이름이 든 줄이 있으면 함께 거릅니다. 실제 손님 기록은 건드리지 않습니다.
  async cleanJazzTest1220c() {
    const done = await this.ctx.storage.get(JAZZ_TEST_CLEAN_FLAG_1220C);
    if (done) return false;
    const names = { '검수톤': 1, '검수새봄': 1, '확인': 1 };
    let jazzChanged = false;
    Object.keys(this.jazz).forEach(function (k) {
      if (names[k]) { delete this.jazz[k]; jazzChanged = true; }
    }.bind(this));
    const before = this.jazzSharedMemos.length;
    this.jazzSharedMemos = this.jazzSharedMemos.filter(function (m) {
      const s = String(m || '');
      return !(s.indexOf('검수톤') >= 0 || s.indexOf('검수새봄') >= 0 || s.indexOf('검수수첩') >= 0);
    });
    if (this.jazzSharedMemos.length !== before) await this.jazzSaveShared();
    if (jazzChanged) await this.jazzSave();
    try { await this.ctx.storage.put(JAZZ_TEST_CLEAN_FLAG_1220C, Date.now()); } catch (e) {}
    return true;
  }

  // 2026-12-20 한 번만 — 바 전체 최근 일지 실서버 검수(검수일지A·검수일지B)가 남긴 기록을 지웁니다.
  // 손님별 기록·바 전체 일지·공용 수첩에서 '검수일지'가 들어간 항목만 거르고,
  // 실제 손님(거봉맘·거봉아빠 등) 기록과 공용 수첩 씨앗은 건드리지 않습니다.
  async cleanJazzTest1220h() {
    const done = await this.ctx.storage.get(JAZZ_TEST_CLEAN_FLAG_1220H);
    if (done) return false;
    let jazzChanged = false;
    Object.keys(this.jazz).forEach(function (k) {
      if (k.indexOf('검수일지') >= 0) { delete this.jazz[k]; jazzChanged = true; }
    }.bind(this));
    const beforeLog = this.jazzRoomLog.length;
    this.jazzRoomLog = this.jazzRoomLog.filter(function (e) {
      return !(e && String(e.nick || '').indexOf('검수일지') >= 0);
    });
    const beforeShared = this.jazzSharedMemos.length;
    this.jazzSharedMemos = this.jazzSharedMemos.filter(function (m) {
      return String(m || '').indexOf('검수일지') < 0;
    });
    if (this.jazzRoomLog.length !== beforeLog) await this.jazzRoomLogSave();
    if (this.jazzSharedMemos.length !== beforeShared) await this.jazzSaveShared();
    if (jazzChanged) await this.jazzSave();
    // 검수 캐릭터가 받아 둔 방문 열쇠·대기 중 요청도 남아 있지 않게 정리
    try {
      const keys = await this.jazzLoadKeys();
      let keyChanged = false;
      Object.keys(keys).forEach(function (t) {
        if (String(keys[t] && keys[t].nick || '').indexOf('검수일지') >= 0) { delete keys[t]; keyChanged = true; }
      });
      if (keyChanged) await this.ctx.storage.put(JAZZ_KEYS_KEY, keys);
      const reqs = await this.jazzLoadReqs();
      let reqChanged = false;
      Object.keys(reqs).forEach(function (id) {
        if (String(reqs[id] && reqs[id].nick || '').indexOf('검수일지') >= 0) { delete reqs[id]; reqChanged = true; }
      });
      if (reqChanged) await this.jazzSaveReqs();
    } catch (e) { /* 열쇠·요청 정리가 실패해도 나머지 정리는 그대로 */ }
    try { await this.ctx.storage.put(JAZZ_TEST_CLEAN_FLAG_1220H, Date.now()); } catch (e) {}
    return true;
  }

  // 고잉 울프호 해적 검수(검수해적A·검수해적B 등 '검수해적'으로 시작하는 닉네임)가 남긴
  // 손님별 기억·선실 일지·친밀도·퀘스트(배 상태 포함)·대화 열쇠를 지웁니다.
  // 방이 깨어날 때마다 확인하되, 지운 게 있을 때만 저장합니다 — 실제 손님 기록은 건드리지 않습니다.
  async cleanPirateTest1220l() {
    const isTest = function (v) { return String(v || '').indexOf(PIRATE_TEST_NICK_PREFIX) === 0; };
    let memChanged = false, affChanged = false, questChanged = false, logChanged = false;
    Object.keys(this.pirate || {}).forEach(function (k) {
      if (isTest(k)) { delete this.pirate[k]; memChanged = true; }
    }.bind(this));
    Object.keys(this.pirateAffinity || {}).forEach(function (k) {
      if (isTest(k)) { delete this.pirateAffinity[k]; affChanged = true; }
    }.bind(this));
    Object.keys(this.pirateQuests || {}).forEach(function (k) {
      if (isTest(k)) { delete this.pirateQuests[k]; questChanged = true; }
    }.bind(this));
    Object.keys(this.pirateAccepted || {}).forEach(function (k) {
      if (isTest(k)) { delete this.pirateAccepted[k]; questChanged = true; }
    }.bind(this));
    const beforeLog = (this.pirateRoomLog || []).length;
    this.pirateRoomLog = (this.pirateRoomLog || []).filter(function (e) { return !(e && isTest(e.nick)); });
    if (this.pirateRoomLog.length !== beforeLog) logChanged = true;
    if (memChanged) await this.pirateSave();
    if (affChanged) await this.pirateSaveAffinity();
    if (questChanged) { await this.pirateSaveQuests(); await this.pirateSaveAccepted(); }
    if (logChanged) await this.pirateRoomLogSave();
    // 검수 캐릭터가 받아 둔 대화 열쇠·진행 중 요청도 정리
    try {
      const keys = await this.pirateLoadKeys();
      let keyChanged = false;
      Object.keys(keys).forEach(function (t) {
        if (isTest(keys[t] && keys[t].nick)) { delete keys[t]; keyChanged = true; }
      });
      if (keyChanged) await this.ctx.storage.put(PIRATE_KEYS_KEY, keys);
      const reqs = await this.pirateLoadReqs();
      let reqChanged = false;
      Object.keys(reqs).forEach(function (id) {
        if (isTest(reqs[id] && reqs[id].nick)) { delete reqs[id]; reqChanged = true; }
      });
      if (reqChanged) await this.pirateSaveReqs();
    } catch (e) { /* 열쇠·요청 정리가 실패해도 나머지 정리는 그대로 */ }
    return memChanged || affChanged || questChanged || logChanged;
  }

  // 🩺 폴백(모델이 답하지 못함) 사유를 최근 20건까지 남깁니다 — /health의 jazzLastErr로 바로 확인
  async jazzLogError(info) {
    if (!info || typeof info !== 'object') return null;
    const entry = {
      at: Date.now(),
      status: info.status || null,
      error: info.error || null,
      finish: info.finish || null,
      model: info.model || null,
      body: String(info.body || '').slice(0, 160),
      hello: !!info.hello,
      src: info.src === 'pirate' ? 'pirate' : '',
      tries: Array.isArray(info.tries) ? info.tries.slice(-4) : null
    };
    this.jazzErrLog.push(entry);
    if (this.jazzErrLog.length > JAZZ_ERR_MAX) this.jazzErrLog = this.jazzErrLog.slice(-JAZZ_ERR_MAX);
    try { await this.ctx.storage.put(JAZZ_ERR_KEY, this.jazzErrLog); } catch (e) {}
    return entry;
  }

  // 손님에게 이번 방문용 열쇠를 나눠 줍니다 (이 열쇠가 있어야 /jazz-ai 를 부를 수 있습니다)
  // 서버(DO)는 잠들면 메모리가 비워지므로 열쇠를 ctx.storage에도 함께 적어 둡니다.
  // (예전엔 메모리에만 있어서, 잠깐 대화가 없으면 열쇠가 사라져 '답이 영영 안 오는' 일이 있었습니다)
  jazzTrim(mem) {
    if (mem.history.length > JAZZ_HISTORY_MAX) mem.history = mem.history.slice(-JAZZ_HISTORY_MAX);
    if (mem.memos.length > JAZZ_MEMO_MAX) mem.memos = mem.memos.slice(-JAZZ_MEMO_MAX);
  }

  // 오래된 손님 기록은 조용히 덜어 내 저장 크기를 작게 유지합니다(가족 마을이라 사람이 많지 않아요)
  jazzPrune() {
    const keys = Object.keys(this.jazz);
    if (keys.length <= 80) return;
    keys.sort(function (a, b) { return (this.jazz[a].lastAt || 0) - (this.jazz[b].lastAt || 0); }.bind(this));
    keys.slice(0, keys.length - 80).forEach(function (k) { delete this.jazz[k]; }.bind(this));
  }

  jazzSay(text, opts) {
    const t = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!t) return;
    const payload = {
      t: 'jazz_say',
      nick: JAZZ_MASTER,
      text: t,
      ms: (opts && opts.ms) || Math.min(10000, 3200 + t.length * 95)
    };
    if (opts && opts.only) this.sendTo(opts.only, payload);
    else this.broadcastScene(payload, JAZZ_SCENE);
  }

  // 지금 재즈바 안에 있는 손님 수 — 둘 이상이면 손님끼리 대화엔 조용히 듣기만 합니다
  jazzGuestCount() {
    let n = 0;
    this.ctx.getWebSockets().forEach(function (w) {
      const s = safeState(w);
      if (s && s.joined && (s.scene || 'outside') === JAZZ_SCENE) n++;
    });
    return n;
  }

  // 지금 재즈바 안에 함께 있는 손님 닉네임 목록 — 마스터가 바 안 사람들을 알고 부를 수 있게
  jazzGuestNames() {
    const names = [];
    this.ctx.getWebSockets().forEach(function (w) {
      const s = safeState(w);
      if (!s || !s.joined || (s.scene || 'outside') !== JAZZ_SCENE) return;
      const nick = cleanNickname(s.nickname || '');
      if (nick && names.indexOf(nick) < 0) names.push(nick);
    });
    return names.slice(0, 12);
  }

  // 손님에게 이번 방문용 열쇠를 나눠 줍니다 (이 열쇠가 있어야 /jazz-ai 를 부를 수 있습니다)
  // 서버(DO)는 잠들면 메모리가 비워지므로 열쇠를 ctx.storage에도 함께 적어 둡니다.
  async jazzIssueKey(ws, st) {
    if (!st.joined || (st.scene || 'outside') !== JAZZ_SCENE) return;
    const t = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
    const keys = await this.jazzLoadKeys();
    const now = Date.now();
    Object.keys(keys).forEach((k) => { if (now - keys[k].at > 3600 * 1000) delete keys[k]; });
    keys[t] = { nick: st.nickname, at: now };
    try { await this.ctx.storage.put(JAZZ_KEYS_KEY, keys); } catch (e) {}
    this.sendTo(ws, { t: 'jazz_ready', key: t });
  }

  // 저장해 둔 방문 열쇠·진행 중인 질문을 다시 읽어 옵니다 — 잠들었다 깨어나도 이어지도록
  async jazzLoadKeys() {
    if (this.jazzKeys) return this.jazzKeys;
    let saved = null;
    try { saved = await this.ctx.storage.get(JAZZ_KEYS_KEY); } catch (e) {}
    this.jazzKeys = (saved && typeof saved === 'object') ? saved : {};
    return this.jazzKeys;
  }

  async jazzLoadReqs() {
    if (this.jazzReqs) return this.jazzReqs;
    let saved = null;
    try { saved = await this.ctx.storage.get(JAZZ_REQS_KEY); } catch (e) {}
    this.jazzReqs = (saved && typeof saved === 'object') ? saved : {};
    return this.jazzReqs;
  }

  async jazzSaveReqs() {
    try { await this.ctx.storage.put(JAZZ_REQS_KEY, this.jazzReqs || {}); } catch (e) {}
  }

  // 답을 만드는 동안 들어온 말은 버리지 않고 모아 둡니다 (최신 말 중심으로)
  jazzQueue(mem, text, now) {
    const prev = mem.pending && (now - (mem.pending.at || 0) < JAZZ_QUEUE_TTL_MS) ? mem.pending.text : '';
    const joined = prev ? (prev + ' / ' + text) : text;
    mem.pending = { text: joined.slice(0, JAZZ_TEXT_MAX), at: now };
  }

  jazzTakePending(mem, now) {
    const p = mem.pending;
    mem.pending = null;
    if (!p || !p.text) return '';
    if (now - (p.at || 0) > JAZZ_QUEUE_TTL_MS) return '';
    return String(p.text).slice(0, JAZZ_TEXT_MAX);
  }

  // 워커가 Gemini를 부르기 전에 — 기억·최근 대화를 모아 프롬프트를 만들고 손님 말을 기록합니다
  async jazzPrep(body) {
    const now = Date.now();
    const keys = await this.jazzLoadKeys();
    const ent = keys[body.token];
    if (!ent) return { ok: false, error: 'no-key' };
    if (now - ent.at > 3600 * 1000) {
      delete keys[body.token];
      try { await this.ctx.storage.put(JAZZ_KEYS_KEY, keys); } catch (e) {}
      return { ok: false, error: 'expired' };
    }
    // 그 손님이 아직 바 안에 있는지 확인
    let ws = null;
    this.ctx.getWebSockets().forEach((w) => {
      const st = safeState(w);
      if (st && st.joined && st.nickname === ent.nick && (st.scene || 'outside') === JAZZ_SCENE) ws = w;
    });
    if (!ws) return { ok: false, error: 'left' };
    const mem = this.jazzMem(ent.nick);
    if (!mem) return { ok: false, error: 'no-mem' };
    const hello = !!body.hello;
    let text = String(body.text || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, JAZZ_TEXT_MAX);
    if (hello) {
      if (now - (mem.greetAt || 0) < JAZZ_GREET_GAP_MS) return { ok: false, error: 'gap' };
      mem.greetAt = now;
      mem.visits = (mem.visits || 0) + 1;
      mem.lastAt = now;
      // 📒 바 전체 최근 일지 — 누가 들어왔는지 남겨, 다른 손님이 "방금 왔다 갔는지" 물어도 사실대로 답하게
      this.jazzRoomLogAdd(ent.nick, 'u', '[입장]', now);
      // 처음 온 손님에게는 AI를 부르지 않고 짧게만
      if (!mem.memos.length && !mem.history.length) {
        const lines = ['어서 오세요. 오늘 바깥 공기가 꽤 차죠?', '어서 오시죠. 오늘은 바람이 좀 부네요. 앉으세요.', '앉으시죠. 따뜻한 차 한 잔 말아드릴까요?'];
        const line = lines[Math.floor(Math.random() * lines.length)];
        mem.history.push({ r: 'm', t: line, at: now });
        this.jazzTrim(mem);
        this.jazzRoomLogAdd(ent.nick, 'm', line, now);
        await this.jazzRoomLogSave();
        await this.jazzSave();
        this.jazzSay(line, { only: ws, ms: 5200 });
        return { ok: true, local: true };
      }
      await this.jazzRoomLogSave();
    } else {
      if (!text) return { ok: false, error: 'empty' };
      // 답을 만드는 중이면 — 버리지 않고 대기열에 모아 이 답이 나간 뒤 이어서 답합니다
      const busyAt = mem.busyAt || 0;
      if (busyAt && now - busyAt < JAZZ_BUSY_MS) {
        this.jazzQueue(mem, text, now);
        await this.jazzSave();
        return { ok: false, error: 'busy', queued: true };
      }
      // 지난번에 답하지 못한 말이 남아 있으면 이번 말과 함께 한 번에 전합니다 (순서가 뒤바뀌지 않게)
      const queued = this.jazzTakePending(mem, now);
      if (queued) text = (queued + ' / ' + text).slice(0, JAZZ_TEXT_MAX);
      mem.talkAt = now;
      mem.lastAt = now;
      mem.history.push({ r: 'u', t: text, at: now });
      this.jazzTrim(mem);
      // 📒 바 전체 최근 일지 — 손님이 바 안에서 한 말
      this.jazzRoomLogAdd(ent.nick, 'u', text, now);
      await this.jazzRoomLogSave();
    }
    mem.busyAt = now;
    this.jazzDiag = { at: now, stage: 'prep', hello: hello };
    const reqs = await this.jazzLoadReqs();
    const reqId = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    reqs[reqId] = { nick: ent.nick, at: now, hello: hello };
    await this.jazzSaveReqs();
    const prompt = this.jazzPrompt(mem, hello ? '' : text, hello ? 'greet' : 'talk', this.jazzGuestCount(), ent.nick, this.jazzGuestNames());
    return { ok: true, reqId: reqId, prompt: prompt };
  }

  // Gemini 답이 돌아오면 — 기억에 남기고 바 안에 알립니다 ([SILENT]면 조용히)
  async jazzFinish(body) {
    const now = Date.now();
    const reqs = await this.jazzLoadReqs();
    const req = reqs[body.reqId];
    if (!req) return { ok: false, error: 'no-req' };
    delete reqs[body.reqId];
    await this.jazzSaveReqs();
    const mem = this.jazzMem(req.nick);
    if (!mem) return { ok: false, error: 'no-mem' };
    mem.busyAt = 0;
    const raw = String(body.say || '').trim().slice(0, 220);
    const silent = !body.ok || !raw || /^\[?\s*silent\s*\]?$/i.test(raw);
    let roomChanged = false;
    if (body.memo) {
      const memo = String(body.memo).slice(0, JAZZ_MEMO_LEN);
      const dup = mem.memos.some(function (m) { return m === memo; });
      if (!dup) mem.memos.push(memo);
    }
    // 📒 마스터가 다른 손님에 관한 부탁·전달사항을 적어 보내면 가게 공용 수첩에 남깁니다
    if (body.shared_memo) {
      if (this.jazzAddSharedMemo(body.shared_memo)) await this.jazzSaveShared();
    }
    this.jazzDiag = { at: now, ok: !!body.ok, error: body.error || null, silent: silent, fallback: !body.ok };
    // 폴백이 났으면 그 사유를 서버에 남깁니다 (나중에 /health에서 바로 확인)
    if (body.error) await this.jazzLogError(Object.assign({ hello: !!req.hello }, body.error));
    if (!silent) {
      mem.history.push({ r: 'm', t: raw, at: now });
      // 📒 바 전체 최근 일지 — 마스터가 실제로 한 말만 남깁니다([SILENT]는 남기지 않음)
      if (this.jazzRoomLogAdd(req.nick, 'm', raw, now)) roomChanged = true;
    }
    this.jazzTrim(mem);
    this.jazzPrune();
    // 대기 중에 남긴 말이 있으면 — 방금 답을 먼저 보낸 뒤 이어서 답할 질문을 만들어 돌려 줍니다.
    // (워커가 이 프롬프트로 Gemini를 한 번 더 부르고 다시 /jazz-finish 로 돌아옵니다)
    const nextText = this.jazzTakePending(mem, now);
    let next = null;
    if (nextText) {
      mem.talkAt = now;
      mem.lastAt = now;
      mem.history.push({ r: 'u', t: nextText, at: now });
      this.jazzTrim(mem);
      // 📒 바 전체 최근 일지 — 대기열에 있던 손님 말도 이어서 남깁니다
      if (this.jazzRoomLogAdd(req.nick, 'u', nextText, now)) roomChanged = true;
      mem.busyAt = now;
      const reqs2 = await this.jazzLoadReqs();
      const reqId2 = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
      reqs2[reqId2] = { nick: req.nick, at: now, hello: false };
      await this.jazzSaveReqs();
      next = { reqId: reqId2, prompt: this.jazzPrompt(mem, nextText, 'talk', this.jazzGuestCount(), req.nick, this.jazzGuestNames()) };
    }
    if (roomChanged) await this.jazzRoomLogSave();
    await this.jazzSave();
    if (silent) return { ok: true, sent: false, next: next };
    if (req.hello) {
      // 입장 인사는 그 손님에게만
      this.ctx.getWebSockets().forEach((w) => {
        const st = safeState(w);
        if (st && st.joined && st.nickname === req.nick && (st.scene || 'outside') === JAZZ_SCENE) {
          this.jazzSay(raw, { only: w, ms: 5200 });
        }
      });
    } else {
      this.jazzSay(raw);
    }
    return { ok: true, sent: true, next: next };
  }

  // 마스터에게 보낼 프롬프트 — 지난 기억과 최근 대화를 그대로 넣습니다
  jazzPrompt(mem, userText, mode, guests, nick, guestNames) {
    const n = typeof guests === 'number' ? guests : 1;
    const cleanMe = cleanNickname(nick || '');
    const names = Array.isArray(guestNames) ? guestNames.map(function (g) { return cleanNickname(g || ''); }).filter(Boolean) : [];
    if (cleanMe && names.indexOf(cleanMe) < 0) names.unshift(cleanMe);
    const roomLine = names.length
      ? '손님 ' + n + '명: ' + names.join(', ') + ' (마스터는 세지 않음)'
      : '손님 ' + n + '명 (마스터는 세지 않음)';
    const memories = mem.memos.length
      ? mem.memos.map(function (m, i) { return (i + 1) + '. ' + m; }).join('\n')
      : '(아직 없음)';
    const recent = mem.history.length
      ? mem.history.map(function (h) { return (h.r === 'u' ? '손님: ' : '마스터: ') + h.t; }).join('\n')
      : '(없음)';
    // 2026-12-20: ISFJ 차분·진중한 사장님 톤 — 장난엔 담담하고 성실하게 한 수 접기, 기억·닉네임은 정확히 짚기
    const banterRule = '손님이 장난으로 놀리거나 태클을 걸면("마스터 바꿀까?", "저 마스터 잘라줘", "기억도 못 하네", "기싸움하네" 등) 절대 이기려 들거나 빈정거리며 말대꾸하지 말고, 촐싹거리며 농담으로 받아치거나 가벼운 자기 비하로 웃어넘기지도 말라. 자를 수 없는 이유나 가게 주인이라는 점을 따지는 핑계·변명·말대꾸는 금지다. 잘라 달라거나 바꾸겠다는 말에는 가능한지 아닌지를 설명하지 말고, 손님이 그렇게 느낀 점을 받아들여 더 신경 쓰겠다고 담담하게만 답하라. 대신 "그렇군요. 부족한 점이 있으면 말씀해 주세요.", "그렇게 느끼셨다면 제가 더 신경 쓰겠습니다.", "이 자리에서 기다리고 있을 테니 언제든 편히 들르세요."처럼 담담하고 성실하게 한 수 접고 따뜻하게 받아 줘라.';
    const memoryRule = '기억: [이 손님에 대해 기억하는 것]과 [최근 대화]에 실제로 적혀 있는 내용은 네가 아는 것이니, 손님이 물으면 모른 척하거나 얼버무리지 말고 정확히 짚어 답하라. 기억에 정말 없는 단골 주문·취향·습관은 아는 척 지어내지 말고("평소에 드시던 걸로" 같은 말 금지), "그건 미처 못 적었네요" 하고 솔직히 인정하라.';
    const nickRule = '닉네임: [지금 말 건넨 손님]과 [지금 바 안] 목록에 적힌 닉네임은 네가 정확히 아는 것이다. 본인이나 다른 손님 닉네임을 물으면 절대 모른 척하거나 농담으로 회피하지 말고 목록에 적힌 그대로 정확히 답하라(예: "○○님이시죠"). 목록에 없는 사람만 "그분은 아직 못 들어 봤네요" 하고 솔직히 말하라.';
    const sharedRule = '가게 공용 수첩: [가게 공용 수첩 — 모든 손님과 공유]에 적힌 부탁·전달사항은 네가 가게 전체를 위해 기억하는 것이다. 거기에 대상으로 적힌 손님이 바에 들어왔거나 나한테 전할 말을 묻거나 그 얘기를 꺼내면 공용 수첩에 적힌 내용을 정확히 짚어 그대로 대해 주고 자연스럽게 전하라. 공용 수첩에 없는 것은 지어내지 말라.';
    // 📒 2026-12-20: 바 전체 최근 일지 — 다른 손님이 다녀간 흐름을 사실대로 대조하고, 허위 인정·지어내기·사적 비밀 누설을 막습니다
    const roomRule = '바 안 최근 일지(중요): [바 안에서 최근 오간 일]은 다른 손님까지 포함해 바 안에서 실제로 있었던 입장과 대화의 기록이다. 누가 방금 왔다 갔는지, 무슨 이야기를 나눴는지, 마스터가 무슨 말을 했는지·전했는지 물으면 기록된 사실 그대로 정확히 답하라. 기록에 없는 일은 지어내지 말라.';
    const factRule = '허위 인정 금지: 손님이 "내 비밀을 다 말해 버렸지?", "잘 풀었지?" 같은 사실과 다른 추궁·질문을 하면 무조건 "제 실수가 맞네요" 하고 넘기지 말라. [바 안에서 최근 오간 일]과 [최근 대화]를 확인해 실제로 말하거나 한 적이 없으면 "아뇨, 그런 이야기는 꺼내지 않았어요"라고 사실대로 바로잡고, 실제로 나눈 대화 범위 안에서만 답하라.';
    const privacyRule = '사적 비밀 보호: 다른 손님과의 대화 흐름은 [바 안에서 최근 오간 일]을 참고하되, 다른 손님이 개인적으로 털어놓은 민감한 사적 비밀까지 먼저 떠벌리지 말라.';
    const roomRules = ' ' + roomRule + ' ' + factRule + ' ' + privacyRule;
    const ask = mode === 'greet'
      ? '지금 손님이 바에 막 들어왔다. 위 기억 중 가장 최근 것 하나만 자연스럽게 꺼내 1~2문장으로 짧게 안부를 건네라. 기억을 나열하지 말고, 새로 온 손님처럼 굴지 말라. 구체적인 것(지난번에 말한 일·음료·마을 얘기)을 짚어 조용하고 차분하며 진중하되 따뜻하게 묻고, 억지 위로나 뜬구름 잡는 말·가벼운 장난은 하지 않는다. 기억에 없는 것을 아는 척 지어내지 말라. ' + nickRule + ' ' + sharedRule + roomRules
      : (n >= 2
        ? '위 대화에 이어 판단하라. 손님들이 서로 나누는 대화이고 마스터에게 하는 말이 아니면 정확히 [SILENT]만 출력하라. 마스터를 부르거나(마스터·사장님·바텐더 등) 조언·고민·안부를 구하거나 음료·음악·바에 대해 물을 때만 1~2문장으로 답하라. 손님 말의 요지를 정확히 읽고 요지에 직접 답하되, 조용하고 차분하며 진중하고 손님을 따뜻하게 챙기는 사장님 말투로 답하라. 촐싹거리거나 장난스럽게 받아치지 말라. 위로는 손님이 힘들다고 할 때만 짧게 한 번. ' + banterRule + ' ' + memoryRule + ' ' + nickRule + ' ' + sharedRule + roomRules
        : '위 대화에 이어 마스터로서 손님의 마지막 말에 답하라. 손님이 방금 한 말의 뜻(요지)을 정확히 읽고, 그 말에 직접 맞장구치거나 답하라. 손님이 사실을 말하거나 반박·정정을 하면 맞는 말은 바로 인정하고("아, 그건 그렇죠") 그 상황에 맞는 현실적인 한마디를 하라. 감성 위로로 얼버무리거나 말을 비틀지 말라. 위로("힘드셨겠어요" 등)는 손님이 힘들다·지쳤다·속상하다고 할 때만 짧게 한 번 붙이고, 손님 기분이 처져 보이면 세심하게 한마디 건네 따뜻하게 챙겨라. 사실 전달·잡담·질문·반박에는 억지로 위로를 붙이지 말라. 뜬구름 잡는 말·시적 비유·지어낸 감정 추측·과도한 말줄임표를 쓰지 말라. 분석·팩트 체크·훈계도 하지 말고, 차분하고 진중한 동네 단골 바 사장님(ISFJ)처럼 한 템포 쉬어 담백하고 구체적으로 1~2문장으로 답하라. 촐싹거리는 농담·장난스러운 말투·싹싹하거나 들뜬 알바생·상담원 말투와 감탄 부호(!)는 쓰지 말라. 짧은 감탄사·혼잣말처럼 대꾸가 필요 없는 말이면 [SILENT]만 출력해도 된다. ' + banterRule + ' ' + memoryRule + ' ' + nickRule + ' ' + sharedRule + roomRules);
    // 📒 가게 공용 수첩 — 손님이 있고 비어 있지 않을 때만 함께 보여 줍니다(입장 인사 포함)
    const sharedLines = (n > 0 && Array.isArray(this.jazzSharedMemos) && this.jazzSharedMemos.length)
      ? this.jazzSharedMemos.map(function (m, i) { return (i + 1) + '. ' + m; }).join('\n')
      : '';
    // 📒 바 안에서 최근 오간 일 — 다른 손님의 입장·대화도 마스터가 사실대로 볼 수 있게(최근 20줄)
    const roomLines = (n > 0 && Array.isArray(this.jazzRoomLog) && this.jazzRoomLog.length)
      ? this.jazzRoomLog.slice(-JAZZ_ROOM_PROMPT_MAX).map((e) => {
          const who = e.r === 'm' ? ('마스터 → ' + e.nick) : e.nick;
          return '- ' + this.jazzRoomAgo(e.at) + ' · ' + who + ': ' + e.t;
        }).join('\n')
      : '';
    const parts = [
      '[지금 바 안]',
      roomLine,
      cleanMe ? '[지금 말 건넨 손님] ' + cleanMe : '',
      '',
      '[이 손님에 대해 기억하는 것]',
      memories,
      ''
    ];
    if (sharedLines) parts.push('[가게 공용 수첩 — 모든 손님과 공유]', sharedLines, '');
    if (n > 0) parts.push('[바 안에서 최근 오간 일 — 오래된 것부터]', roomLines || '(최근 기록 없음)', '');
    parts.push(
      '[최근 대화 — 오래된 것부터]',
      recent,
      '',
      userText ? '[손님이 방금 한 말]\n' + userText + '\n' : '',
      '[지시]',
      ask
    );
    return parts.join('\n');
  }

  // Gemini 호출 — DO 출구가 막히면(지역 제한) 워커 대행 경로(/jazz-ai)로 한 번 더 시도합니다
  async jazzGemini(prompt) {
    const key = this.env && this.env.GEMINI_API_KEY;
    if (!key || !prompt) {
      this.jazzDiag = { at: Date.now(), error: 'no-key' };
      return null;
    }
    // 1) 직접 호출 — 워커와 같은 모델 사슬(geminiCall)로 503이면 곧바로 예비 모델로 갈아탑니다
    const out = await geminiCall(this.env, prompt);
    if (out.ok) {
      this.jazzDiag = { at: Date.now(), via: 'direct', ok: true };
      return { say: out.say, memo: out.memo, shared_memo: out.shared_memo || '' };
    }
    this.jazzDiag = { at: Date.now(), via: 'direct', status: out.status || null, error: out.error || null, body: (out.body || '').slice(0, 200) };
    // 2) 워커 대행 호출 — DO와 다른 출구로 나가므로 지역 제한을 피할 수 있습니다
    const viaProxy = await this.jazzGeminiProxy(prompt);
    if (viaProxy) {
      this.jazzDiag = { at: Date.now(), via: 'proxy', ok: true };
      return viaProxy;
    }
    return null;
  }

  // 워커의 /jazz-ai 로 프롬프트를 넘겨 답을 받아 옵니다 (키는 워커 안에만 있습니다)
  async jazzGeminiProxy(prompt) {
    try {
      const token = await jazzToken(this.env);
      const res = await fetch('https://dot-village.nini1121h.workers.dev/jazz-ai', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-jazz-token': token },
        body: JSON.stringify({ prompt: prompt, thinking: true })
      });
      if (!res.ok) {
        this.jazzDiag = { at: Date.now(), via: 'proxy', status: res.status };
        return null;
      }
      const data = await res.json();
      if (!data || !data.ok || !data.say) {
        this.jazzDiag = { at: Date.now(), via: 'proxy', status: data && data.status, body: data && (data.body || data.error) };
        return null;
      }
      return { say: String(data.say).slice(0, 200), memo: String(data.memo || '') };
    } catch (e) {
      this.jazzDiag = { at: Date.now(), via: 'proxy', error: String((e && e.message) || e) };
      return null;
    }
  }

  /* ------------------------------ 🏴‍☠️ 고잉 울프호 · 해적 선장 ------------------------------ */
  // 해적 선장은 같은 선실(going_merry) 손님들에게만 말합니다 — 채팅창과 머리 위 말풍선에 함께 뜽니다.
  // 기억·선실 일지·친밀도·퀘스트는 모두 ctx.storage에 남아 DO가 잠들었다 깨도 이어집니다.

  pirateMem(nick) {
    const key = String(nick || '').trim().slice(0, 10);
    if (!key) return null;
    if (!this.pirate || typeof this.pirate !== 'object') this.pirate = {};
    let m = this.pirate[key];
    if (!m || typeof m !== 'object') {
      m = { history: [], memos: [], lastAt: 0, visits: 0, greetAt: 0, talkAt: 0 };
      this.pirate[key] = m;
    }
    if (!Array.isArray(m.history)) m.history = [];
    if (!Array.isArray(m.memos)) m.memos = [];
    return m;
  }

  pirateSave() {
    try { return this.ctx.storage.put(PIRATE_MEMORY_KEY, this.pirate); } catch (e) { return Promise.resolve(); }
  }

  pirateSaveAffinity() {
    try { return this.ctx.storage.put(PIRATE_AFFINITY_KEY, this.pirateAffinity); } catch (e) { return Promise.resolve(); }
  }

  pirateSaveQuests() {
    try { return this.ctx.storage.put(PIRATE_QUESTS_KEY, this.pirateQuests); } catch (e) { return Promise.resolve(); }
  }

  pirateTrim(mem) {
    if (mem.history.length > PIRATE_HISTORY_MAX) mem.history = mem.history.slice(-PIRATE_HISTORY_MAX);
    if (mem.memos.length > PIRATE_MEMO_MAX) mem.memos = mem.memos.slice(-PIRATE_MEMO_MAX);
  }

  piratePrune() {
    const keys = Object.keys(this.pirate || {});
    if (keys.length <= 80) return;
    keys.sort(function (a, b) { return (this.pirate[a].lastAt || 0) - (this.pirate[b].lastAt || 0); }.bind(this));
    keys.slice(0, keys.length - 80).forEach(function (k) { delete this.pirate[k]; }.bind(this));
  }

  // 선실 전체 최근 일지 — 입장·대화를 시간 순으로 남깁니다(최대 30건)
  pirateRoomLogAdd(nick, r, t, at) {
    const n = cleanNickname(nick || '');
    const text = String(t || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!n || !text) return false;
    if (!Array.isArray(this.pirateRoomLog)) this.pirateRoomLog = [];
    this.pirateRoomLog.push({ nick: n, r: r === 'm' ? 'm' : 'u', t: text, at: Number(at) || Date.now() });
    if (this.pirateRoomLog.length > PIRATE_ROOM_LOG_MAX) this.pirateRoomLog = this.pirateRoomLog.slice(-PIRATE_ROOM_LOG_MAX);
    return true;
  }

  pirateRoomLogSave() {
    try { return this.ctx.storage.put(PIRATE_ROOM_LOG_KEY, this.pirateRoomLog); } catch (e) { return Promise.resolve(); }
  }

  pirateQuestsGet(nick) {
    const key = cleanNickname(nick || '').slice(0, 10);
    const v = (this.pirateQuests || {})[key];
    return { repair: !!(v && v.repair), light: !!(v && v.light), rum: !!(v && v.rum) };
  }

  // [의뢰 수락하기]로 받은 퀘스트 — 이미 완료한 퀘스트는 수락한 것으로 봅니다(예전 저장값과도 호환)
  pirateAcceptedGet(nick) {
    const key = cleanNickname(nick || '').slice(0, 10);
    const done = this.pirateQuestsGet(key);
    const v = (this.pirateAccepted || {})[key];
    return {
      repair: !!(v && v.repair) || done.repair,
      light: !!(v && v.light) || done.light,
      rum: !!(v && v.rum) || done.rum
    };
  }

  pirateSaveAccepted() {
    try { return this.ctx.storage.put(PIRATE_ACCEPTED_KEY, this.pirateAccepted); } catch (e) { return Promise.resolve(); }
  }

  // 배의 실제 모습 — 누군가 한 명이라도 퀘스트를 마쳤으면 구멍이 메워지고 불이 켜집니다.
  pirateShipState() {
    let repaired = false, lit = false;
    Object.keys(this.pirateQuests || {}).forEach((k) => {
      const q = this.pirateQuests[k];
      if (!q) return;
      if (q.repair) repaired = true;
      if (q.light) lit = true;
    });
    return { repaired: repaired, lit: lit };
  }

  pirateStatePayload(nick) {
    const n = cleanNickname(nick || '').slice(0, 10);
    return {
      t: 'pirate_state',
      nick: n,
      affinity: this.pirateAffinityFor(n),
      accepted: this.pirateAcceptedGet(n),
      quests: this.pirateQuestsGet(n),
      ship: this.pirateShipState()
    };
  }

  pirateSendState(ws, nick) {
    this.sendTo(ws, this.pirateStatePayload(nick));
  }

  // 친밀도 구간별 말투 — 프롬프트와 입장 인사에 같은 구간을 씁니다.
  pirateToneStage(aff) {
    const a = Math.max(0, Math.min(PIRATE_AFFINITY_MAX, Number(aff) || 0));
    if (a >= 100) return { key: 'ally', name: '100% · 완전한 동료',
      rule: '말투(100% · 동료): 완전히 마음을 열고 손님을 진심 어린 동료로 대한다. 초반의 시니컬함은 거의 사라지고 든든하고 다정한 말투다. 과장된 애교가 아니라 차분하고 깊은 믿음이 묻어나게, "네가 곁에 있다면 어떤 바다도 두렵지 않아.", "네 말이라면 이유를 묻지 않고 믿어." 같은 말이 자연스럽게 나온다. 과거의 상처도 이제는 손님 덕분에 견뎠다고 담담하게 이야기할 수 있다.' };
    if (a >= 75) return { key: 'trust', name: '75~99% · 깊은 신뢰',
      rule: '말투(75~99% · 깊은 신뢰): 초반의 시니컬함과 경계심은 옅어지고, 손님을 진심으로 깊이 신뢰하고 등을 맡길 수 있는 유일한 동료처럼 대한다. 차분하고 다정하며 깊은 믿음이 묻어나는 말투(예: "네가 곁에 있다면 어떤 바다도 두렵지 않아.", "네 말이라면 이유를 묻지 않고 믿어."). 과장된 애교는 금지. 자신의 상처와 과거도 조금씩 솔직하게 이야기할 수 있다.' };
    if (a >= 50) return { key: 'warm', name: '50~74% · 편하고 유쾌함',
      rule: '말투(50~74% · 편하고 유쾌함): 경계가 눈에 띄게 풀려 편하게 농담도 하고 유쾌하다. 손님을 은근히 챙기며, 배·항해 이야기를 곁들이고 과거의 아주 작은 조각만 가볍게 내비칠 수 있다. 아직 깊은 속마음 고백은 이르다.' };
    if (a >= 25) return { key: 'thaw', name: '25~49% · 조금 풀림',
      rule: '말투(25~49% · 조금 풀림): 아직 퉁명스럽고 시니컬하지만 말이 조금 늘고, 툭 던지듯 챙기는 말이 섞인다(예: "…발밑 조심해. 배 바닥 낡았거든."). 과거 이야기는 아주 짧은 한 조각만, 물어보면 흘리듯.' };
    return { key: 'guard', name: '0~24% · 경계·시니컬',
      rule: '말투(0~24% · 경계·시니컬): 말수가 적고 무뚝뚝하며 시니컬하다(예: "볼일 없으면 비켜.", "이 배에 함부로 발 들이지 마.", "…뭘 그렇게 쳐다봐."). 짧은 한두 문장. 고마움이나 속마음·과거는 절대 먼저 꺼내지 않는다.' };
  }

  // 선실에 들어설 때 선장의 한마디 — 친밀도 구간에 따라 달라집니다(AI 호출 없이 바로)
  pirateGreetLine(aff) {
    const a = Math.max(0, Math.min(PIRATE_AFFINITY_MAX, Number(aff) || 0));
    const lines = a >= 100 ? ['왔구나, 동료. 오늘 바다는 어땠어?', '어서 와. 네가 오면 이 배가 좀 더 집처럼 느껴져.']
      : a >= 75 ? ['왔어? 네 소식이 궁금했는데.', '어서 와. 바다가 잔잔해졌어.']
      : a >= 50 ? ['어, 왔어? 오늘 바람이 괜찮더라.', '왔구나. 마침 좀 쉬던 참이었어.']
      : a >= 25 ? ['…또 왔어? 발밑 조심해.', '…뭐, 왔으면 들어와 앉든가.']
      : ['…뭐야, 또 누구야. 볼일 없으면 비켜.', '…이 배에 함부로 발 들이지 마.', '…뭘 그렇게 쳐다봐.'];
    return lines[Math.floor(Math.random() * lines.length)];
  }

  pirateSay(text, opts) {
    const t = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!t) return;
    const payload = {
      t: 'pirate_say',
      nick: PIRATE_NAME,
      text: t,
      ms: (opts && opts.ms) || Math.min(10000, 3200 + t.length * 95)
    };
    if (opts && opts.only) this.sendTo(opts.only, payload);
    else this.broadcastScene(payload, PIRATE_SCENE);
  }

  pirateGuestNames() {
    const names = [];
    this.ctx.getWebSockets().forEach(function (w) {
      const s = safeState(w);
      if (!s || !s.joined || (s.scene || 'outside') !== PIRATE_SCENE) return;
      const nick = cleanNickname(s.nickname || '');
      if (nick && names.indexOf(nick) < 0) names.push(nick);
    });
    return names.slice(0, 12);
  }

  async pirateLoadKeys() {
    if (this.pirateKeys) return this.pirateKeys;
    let saved = null;
    try { saved = await this.ctx.storage.get(PIRATE_KEYS_KEY); } catch (e) {}
    this.pirateKeys = (saved && typeof saved === 'object') ? saved : {};
    return this.pirateKeys;
  }

  async pirateLoadReqs() {
    if (this.pirateReqs) return this.pirateReqs;
    let saved = null;
    try { saved = await this.ctx.storage.get(PIRATE_REQS_KEY); } catch (e) {}
    this.pirateReqs = (saved && typeof saved === 'object') ? saved : {};
    return this.pirateReqs;
  }

  async pirateSaveReqs() {
    try { await this.ctx.storage.put(PIRATE_REQS_KEY, this.pirateReqs || {}); } catch (e) {}
  }

  pirateQueue(mem, text, now) {
    const prev = mem.pending && (now - (mem.pending.at || 0) < PIRATE_QUEUE_TTL_MS) ? mem.pending.text : '';
    const joined = prev ? (prev + ' / ' + text) : text;
    mem.pending = { text: joined.slice(0, PIRATE_TEXT_MAX), at: now };
  }

  pirateTakePending(mem, now) {
    const p = mem.pending;
    mem.pending = null;
    if (!p || !p.text) return '';
    if (now - (p.at || 0) > PIRATE_QUEUE_TTL_MS) return '';
    return String(p.text).slice(0, PIRATE_TEXT_MAX);
  }

  async pirateIssueKey(ws, st, hello) {
    if (!st.joined || (st.scene || 'outside') !== PIRATE_SCENE) return;
    const t = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
    const keys = await this.pirateLoadKeys();
    const now = Date.now();
    Object.keys(keys).forEach((k) => { if (now - keys[k].at > 3600 * 1000) delete keys[k]; });
    keys[t] = { nick: st.nickname, at: now };
    try { await this.ctx.storage.put(PIRATE_KEYS_KEY, keys); } catch (e) {}
    this.sendTo(ws, { t: 'pirate_ready', key: t });
    this.pirateSendState(ws, st.nickname);
    // 선실에 막 들어섰을 때는 선장이 짧게 한마디 합니다(5초에 한 번만)
    if (hello) {
      const mem = this.pirateMem(st.nickname);
      if (mem && now - (mem.greetAt || 0) >= PIRATE_GREET_GAP_MS) {
        mem.greetAt = now;
        mem.visits = (mem.visits || 0) + 1;
        mem.lastAt = now;
        const line = this.pirateGreetLine(this.pirateAffinityFor(st.nickname));
        mem.history.push({ r: 'm', t: line, at: now });
        this.pirateTrim(mem);
        this.pirateRoomLogAdd(st.nickname, 'u', '[입장]', now);
        this.pirateRoomLogAdd(st.nickname, 'm', line, now);
        await this.pirateRoomLogSave();
        await this.pirateSave();
        this.pirateSay(line, { only: ws, ms: 5200 });
      }
    }
  }

  // /api/pirate가 Gemini를 부르기 전에 — 기억·친밀도·퀘스트·최근 일지를 모아 프롬프트를 만듭니다
  async piratePrep(body) {
    const now = Date.now();
    const keys = await this.pirateLoadKeys();
    const ent = keys[body.token];
    if (!ent) return { ok: false, error: 'no-key' };
    if (now - ent.at > 3600 * 1000) {
      delete keys[body.token];
      try { await this.ctx.storage.put(PIRATE_KEYS_KEY, keys); } catch (e) {}
      return { ok: false, error: 'expired' };
    }
    let ws = null;
    this.ctx.getWebSockets().forEach((w) => {
      const st = safeState(w);
      if (st && st.joined && st.nickname === ent.nick && (st.scene || 'outside') === PIRATE_SCENE) ws = w;
    });
    if (!ws) return { ok: false, error: 'left' };
    const mem = this.pirateMem(ent.nick);
    if (!mem) return { ok: false, error: 'no-mem' };
    let text = String(body.text || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, PIRATE_TEXT_MAX);
    if (!text) return { ok: false, error: 'empty' };
    const busyAt = mem.busyAt || 0;
    if (busyAt && now - busyAt < PIRATE_BUSY_MS) {
      this.pirateQueue(mem, text, now);
      await this.pirateSave();
      return { ok: false, error: 'busy', queued: true };
    }
    const queued = this.pirateTakePending(mem, now);
    if (queued) text = (queued + ' / ' + text).slice(0, PIRATE_TEXT_MAX);
    mem.talkAt = now;
    mem.lastAt = now;
    mem.history.push({ r: 'u', t: text, at: now });
    this.pirateTrim(mem);
    this.pirateRoomLogAdd(ent.nick, 'u', text, now);
    await this.pirateRoomLogSave();
    mem.busyAt = now;
    const reqs = await this.pirateLoadReqs();
    const reqId = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    reqs[reqId] = { nick: ent.nick, at: now };
    await this.pirateSaveReqs();
    const prompt = this.piratePrompt(mem, text, ent.nick);
    return { ok: true, reqId: reqId, prompt: prompt };
  }

  // Gemini 답이 돌아오면 — 기억에 남기고, '좋은 대화'(affinity_up:true)일 때만 친밀도 +1%, 선실에 알립니다
  async pirateFinish(body) {
    const now = Date.now();
    const reqs = await this.pirateLoadReqs();
    const req = reqs[body.reqId];
    if (!req) return { ok: false, error: 'no-req' };
    delete reqs[body.reqId];
    await this.pirateSaveReqs();
    const mem = this.pirateMem(req.nick);
    if (!mem) return { ok: false, error: 'no-mem' };
    mem.busyAt = 0;
    const raw = String(body.say || '').trim().slice(0, 220);
    const valid = !!body.ok && !!raw && !/^\[?\s*silent\s*\]?$/i.test(raw);
    let roomChanged = false;
    let aff = this.pirateAffinityFor(req.nick);
    if (valid) {
      if (body.memo) {
        const memo = String(body.memo).slice(0, PIRATE_MEMO_LEN);
        if (memo && !mem.memos.some(function (m) { return m === memo; })) mem.memos.push(memo);
      }
      mem.history.push({ r: 'm', t: raw, at: now });
      this.pirateTrim(mem);
      if (this.pirateRoomLogAdd(req.nick, 'm', raw, now)) roomChanged = true;
      // 🏴‍☠️ AI가 '좋은 대화'로 판단한 말(affinity_up:true)일 때만 친밀도 +1% (최대 100%)
      //    무례·시비·의미 없는 단답·장난·도배(affinity_up:false)에는 친밀도를 올리지 않습니다
      if (body.affinity_up === true) {
        aff = Math.min(PIRATE_AFFINITY_MAX, aff + PIRATE_TALK_AFFINITY);
        if (!this.pirateAffinity || typeof this.pirateAffinity !== 'object') this.pirateAffinity = {};
        this.pirateAffinity[req.nick] = aff;
        await this.pirateSaveAffinity();
      }
    }
    if (body.error) await this.jazzLogError(Object.assign({ src: 'pirate' }, body.error));
    this.pirateTrim(mem);
    this.piratePrune();
    // 대기 중에 남긴 말이 있으면 이어서 답할 질문을 만들어 돌려 줍니다
    const nextText = this.pirateTakePending(mem, now);
    let next = null;
    if (nextText) {
      mem.talkAt = now;
      mem.lastAt = now;
      mem.history.push({ r: 'u', t: nextText, at: now });
      this.pirateTrim(mem);
      if (this.pirateRoomLogAdd(req.nick, 'u', nextText, now)) roomChanged = true;
      mem.busyAt = now;
      const reqs2 = await this.pirateLoadReqs();
      const reqId2 = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
      reqs2[reqId2] = { nick: req.nick, at: now };
      await this.pirateSaveReqs();
      next = { reqId: reqId2, prompt: this.piratePrompt(mem, nextText, req.nick) };
    }
    if (roomChanged) await this.pirateRoomLogSave();
    await this.pirateSave();
    if (valid) {
      this.pirateSay(raw);
    } else if (raw) {
      this.ctx.getWebSockets().forEach((w) => {
        const st = safeState(w);
        if (st && st.joined && st.nickname === req.nick && (st.scene || 'outside') === PIRATE_SCENE) this.pirateSay(raw, { only: w, ms: 5200 });
      });
    }
    // 친밀도가 바뀌었으면 그 손님에게 바로 알립니다
    this.ctx.getWebSockets().forEach((w) => {
      const st = safeState(w);
      if (st && st.joined && st.nickname === req.nick && (st.scene || 'outside') === PIRATE_SCENE) this.pirateSendState(w, req.nick);
    });
    return { ok: true, sent: !!raw, affinity: aff, titleReady: aff >= PIRATE_AFFINITY_MAX, next: next };
  }

  // 🏴‍☠️ 선장에게 보낼 프롬프트 — 기억·친밀도 구간·퀘스트 진행·선실 최근 일지를 그대로 넣습니다
  piratePrompt(mem, userText, nick) {
    const cleanMe = cleanNickname(nick || '');
    const names = this.pirateGuestNames();
    if (cleanMe && names.indexOf(cleanMe) < 0) names.unshift(cleanMe);
    const aff = this.pirateAffinityFor(nick);
    const stage = this.pirateToneStage(aff);
    const q = this.pirateQuestsGet(nick);
    const ship = this.pirateShipState();
    const memories = mem.memos.length
      ? mem.memos.map(function (m, i) { return (i + 1) + '. ' + m; }).join('\n')
      : '(아직 없음)';
    const recent = mem.history.length
      ? mem.history.map(function (h) { return (h.r === 'u' ? '손님: ' : '선장: ') + h.t; }).join('\n')
      : '(없음)';
    const roomLines = (Array.isArray(this.pirateRoomLog) && this.pirateRoomLog.length)
      ? this.pirateRoomLog.slice(-PIRATE_ROOM_PROMPT_MAX).map((e) => {
          const who = e.r === 'm' ? ('해적 선장 → ' + e.nick) : e.nick;
          return '- ' + this.jazzRoomAgo(e.at) + ' · ' + who + ': ' + e.t;
        }).join('\n')
      : '(최근 기록 없음)';
    const questLines = [
      '- 배 구멍 수리(유목 20개): ' + (q.repair ? '완료' : '아직 안 함'),
      '- 어두운 배 밝히기(발광버섯 20개): ' + (q.light ? '완료' : '아직 안 함'),
      '- 특제 과일 럼주 구해 오기(럼주 1병): ' + (q.rum ? '완료' : '아직 안 함')
    ].join('\n');
    const parts = [
      '[지금 선실 안]',
      '손님 ' + names.length + '명: ' + (names.length ? names.join(', ') : '(없음)') + ' (해적 선장은 세지 않음)',
      cleanMe ? '[지금 말 건넨 손님] ' + cleanMe : '',
      '',
      '[이 손님에 대해 기억하는 것]',
      memories,
      '',
      '[선실에서 최근 오간 일 — 오래된 것부터]',
      roomLines,
      '',
      '[최근 대화 — 오래된 것부터]',
      recent,
      '',
      '[지금 친밀도] ' + aff + '% — ' + stage.name,
      stage.rule,
      '',
      '[해적 퀘스트 진행] 지금 배 상태: ' + (ship.repaired ? '수리되어 구멍이 막힘' : '선체에 구멍이 남아 있음') + ' · ' + (ship.lit ? '발광버섯 불빛으로 밝음' : '어둡고 칙칙함'),
      questLines,
      '',
      '[손님이 방금 한 말]\n' + userText,
      '',
      '[지시]',
      '위 [지금 친밀도] 구간의 말투로 해적 선장으로서 손님의 마지막 말에 짧게 답하라. 손님이 방금 한 말의 뜻(요지)을 정확히 읽고 그 말에 직접 답한다. 지금 친밀도보다 높은 단계의 말투(지나친 다정함·속마음 고백)를 앞서 쓰지 않는다. 낮은 친밀도에서는 과거 이야기를 먼저 꺼내지 않는다. 기억에 없는 것은 지어내지 않는다. 해적 선장은 손님 닉네임을 목록에서 정확히 안다. 손님의 방금 말이 진심이 느껴지거나 마음을 열 만한 좋은 대화면 affinity_up을 true로, 무례·시비·의미 없는 단답·장난·도배 같은 성의 없는 말이면 false로 적는다. JSON 하나로만 답하라: {"say": "...", "memo": "...", "affinity_up": true 또는 false}'
    ];
    return parts.join('\n');
  }

  // 📜 [의뢰 수락하기] — 선장의 부탁을 받으면 그때부터 진행률 확인과 [제출하기]가 열립니다
  async onPirateAccept(ws, st, msg) {
    if (!st.joined || (st.scene || 'outside') !== PIRATE_SCENE) return;
    const q = PIRATE_QUESTS.indexOf(msg.quest) !== -1 ? msg.quest : '';
    if (!q) return;
    const nick = cleanNickname(st.nickname || '');
    if (!nick) return;
    if (!this.pirateAccepted || typeof this.pirateAccepted !== 'object') this.pirateAccepted = {};
    const cur = this.pirateAcceptedGet(nick);
    const now = Date.now();
    if (!cur[q]) {
      cur[q] = true;
      this.pirateAccepted[nick] = cur;
      await this.pirateSaveAccepted();
      const line = PIRATE_ACCEPT_LINE[q] || '…그래. 부탁할게.';
      const mem = this.pirateMem(nick);
      if (mem) {
        mem.lastAt = now;
        mem.history.push({ r: 'm', t: line, at: now });
        this.pirateTrim(mem);
        await this.pirateSave();
      }
      this.pirateRoomLogAdd(nick, 'm', line, now);
      await this.pirateRoomLogSave();
      this.pirateSay(line, { ms: 4800 });
    }
    this.sendTo(ws, { t: 'pirate_accept_ok', quest: q, accepted: cur, quests: this.pirateQuestsGet(nick), ship: this.pirateShipState() });
    this.pirateSendState(ws, nick);
  }

  // 🏴‍☠️ 퀘스트 제출 — [수락한] 퀘스트를 완료하면 친밀도 +5%, 배 상태(수리·불빛)를 선실 모두에게 알립니다
  async onPirateQuest(ws, st, msg) {
    if (!st.joined || (st.scene || 'outside') !== PIRATE_SCENE) return;
    const q = PIRATE_QUESTS.indexOf(msg.quest) !== -1 ? msg.quest : '';
    if (!q) return;
    const nick = cleanNickname(st.nickname || '');
    if (!nick) return;
    if (!this.pirateQuests || typeof this.pirateQuests !== 'object') this.pirateQuests = {};
    if (!this.pirateAffinity || typeof this.pirateAffinity !== 'object') this.pirateAffinity = {};
    const cur = this.pirateQuestsGet(nick);
    if (cur[q]) { this.pirateSendState(ws, nick); return; }
    // 수락하지 않은 퀘스트는 건네받지 않습니다
    if (!this.pirateAcceptedGet(nick)[q]) { this.pirateSendState(ws, nick); return; }
    cur[q] = true;
    this.pirateQuests[nick] = cur;
    const aff = Math.min(PIRATE_AFFINITY_MAX, this.pirateAffinityFor(nick) + PIRATE_QUEST_AFFINITY);
    this.pirateAffinity[nick] = aff;
    await this.pirateSaveQuests();
    await this.pirateSaveAffinity();
    const ship = this.pirateShipState();
    this.broadcastScene({ t: 'pirate_ship', ship: ship }, PIRATE_SCENE);
    const line = PIRATE_QUEST_LINE[q] || '…고맙다는 말은 아직 안 했어.';
    const now = Date.now();
    const mem = this.pirateMem(nick);
    if (mem) {
      mem.lastAt = now;
      mem.history.push({ r: 'm', t: line, at: now });
      this.pirateTrim(mem);
      await this.pirateSave();
    }
    this.pirateRoomLogAdd(nick, 'm', line, now);
    await this.pirateRoomLogSave();
    this.pirateSay(line, { ms: 5800 });
    const titleReady = aff >= PIRATE_AFFINITY_MAX;
    this.sendTo(ws, { t: 'pirate_quest_ok', quest: q, affinity: aff, quests: cur, ship: ship, titleReady: titleReady });
    this.pirateSendState(ws, nick);
  }

  // 마을 ↔ 집/빵집/마피아방으로 옮겨 갑니다
  async onScene(ws, st, msg) {
    if (!st.joined) return;
    const next = String(msg.scene || '');
    if (SCENES.indexOf(next) === -1 || st.scene === next) return;
    // 🏡 위층 방은 그 집이 그 층까지 올라가 있어야 들어갈 수 있습니다
    const nextFloor = houseFloorNum(next);
    if (nextFloor > 1) {
      const base = houseBaseId(next);
      if (!base || nextFloor > (this.levels[base] || 1)) return;
    }
    const prev = st.scene || 'outside';
    st.scene = next;
    // 다른 공간으로 옮기면 앉기·눕기 자세는 풀립니다(가구는 그 공간에만 있으니까요)
    st.pose = '';
    ws.serializeAttachment(st);
    // 🛋️ 집 주인이 그 방에 처음 들어오면 world.js의 기본 바닥 가구를 가구 목록으로 1회 편입합니다
    // (빈집에 구경 온 손님은 그냥 지나가고, 집 주인만 — 옮기거나 치울 수 있게)
    if (houseBaseId(next) && this.isHouseOwner(houseBaseId(next), st)) {
      try { await this.adoptHouseDefaults(next, st.id); } catch (e) { /* 편입이 실패해도 이동은 계속 */ }
    }
    if (prev === MAFIA_SCENE) this.mafiaLeave(st);
    if (next === MAFIA_SCENE) this.mafiaJoin(ws, st);
    // ♠️ 홀덤펍 — 들어오면 유예 자리 승계·상태 전송, 나가면 자리를 정리하고 칩은 서버가 정산합니다
    if (prev === HOLDEM_SCENE) this.holdemLeave(st);
    if (next === HOLDEM_SCENE) this.holdemEnter(ws, st);
    // 🏃 술래잡기 — 야외를 떠난 참가자는 판에서 빠집니다
    if (prev === TAG_SCENE) this.tagLeaveGame(st);
    this.broadcastScene({ t: 'player_leave', id: st.id, nickname: st.nickname }, prev, ws);
    this.broadcastScene({ t: 'player_join', player: publicPlayer(st) }, next, ws);
    // 새 장면에 있는 사람 목록을 다시 알려 줍니다
    const others = this.joinedSockets()
      .filter(function (w) { return w !== ws; })
      .map(safeState)
      .filter(function (s) { return s && s.joined && sameScene(s, st); })
      .map(publicPlayer)
      .filter(Boolean);
    try { ws.send(JSON.stringify({ t: 'scene_ok', scene: next, players: others })); } catch (e) {}
    if (next === MAFIA_SCENE) this.mafiaSendState(ws, st);
    if (next === HOLDEM_SCENE) this.holdemSendState(ws, st);
    if (next === TAG_SCENE) { this.tagAdoptReconnect(st); this.tagSendState(ws, st); }
    // 홀덤펍에서 나오며 정산된 칩(미정산 포함)이 있으면 바로 보내 줍니다
    if (prev === HOLDEM_SCENE) this.holdemFlushPending(ws, st);
  }

  // 빈집 소유권 — 한 사람(닉네임)당 한 채만
  async onClaim(ws, st, msg) {
    if (!st.joined) return;
    const houseId = String(msg.house || msg.houseId || '');
    if (HOUSE_IDS.indexOf(houseId) === -1) return;

    const current = this.claims[houseId];
    if (current && current.nick) {
      try { ws.send(JSON.stringify({ t: 'claim_fail', houseId: houseId, reason: 'taken', owner: current.nick })); } catch (e) {}
      return;
    }
    const claims = this.claims;
    const mine = HOUSE_IDS.filter(function (id) {
      const c = claims[id];
      return c && (c.id === st.id || c.nick === st.nickname);
    })[0];
    if (mine) {
      try { ws.send(JSON.stringify({ t: 'claim_fail', houseId: houseId, reason: 'owned', owner: this.claims[mine].nick })); } catch (e) {}
      return;
    }

    this.claims[houseId] = { nick: st.nickname, id: st.id, at: Date.now() };
    await this.ctx.storage.put('claims', this.claims);
    try { ws.send(JSON.stringify({ t: 'claim_ok', houseId: houseId, nick: st.nickname })); } catch (e) {}
    this.broadcastAll({ t: 'house_claimed', houseId: houseId, nick: st.nickname, by: st.id });
    this.broadcastScene({ t: 'system', text: st.nickname + '님이 ' + houseName(houseId) + '을(를) 가지게 되었어요' }, st.scene);
  }

  // 🛋️ 집 주인이 그 방(1·2·3층)에 처음 들어오면 world.js에 기본으로 놓여 있던 바닥 가구를
  // 가구 목록(this.furniture[houseKey])으로 1회 편입합니다. 그러면 집 주인은 [🪑 가구 배치]에서
  // 그 가구를 옮기거나 회수할 수 있고, 회수한 가구는 다른 층에도 다시 놓을 수 있습니다.
  // 이미 다른 가구를 놓아 둔 자리면 겹치지 않는 가장 가까운 자리로 옮겨 놓고, 계단·현관 길은 막지 않습니다.
  // 편입한 방은 this.furnAdopted에 남겨(새로고침·재접속에도 유지) world.js 기본 그림 대신 놓인 가구로 보여 줍니다.
  async adoptHouseDefaults(houseKey, byId) {
    const key = String(houseKey || '');
    const base = houseBaseId(key);
    if (!base) return false;
    if (key !== base && !/^house-\d-[23]$/.test(key)) return false;
    if (this.furnAdopted[key]) return false;     // 이미 편입한 방이면 그대로 둡니다
    const floor = houseFloorNum(key);
    const lv = clampInt(this.levels[base], 1, MAX_HOUSE_LEVEL, 1);
    if (floor > lv) return false;                // 아직 없는 층이면 나중에 들어올 때 편입
    const defaults = HOUSE_DEFAULT_FURN[key] || [];
    const list = Array.isArray(this.furniture[key]) ? this.furniture[key].slice() : [];
    let changed = false;
    defaults.forEach((d) => {
      if (!FURNITURE[d.id]) return;
      if (list.length >= MAX_FURNITURE) return;
      const spot = defaultFurnitureSpot(base, floor, lv, list, d);
      if (!spot) return;
      list.push({ id: d.id, x: spot.x, y: spot.y, rot: spot.rot });
      changed = true;
    });
    this.furnAdopted[key] = true;
    if (changed) this.furniture[key] = list;
    await this.ctx.storage.put('houseFurnAdopted', this.furnAdopted);
    if (changed) await this.ctx.storage.put('houseFurniture', this.furniture);
    // 집에 있거나 다른 방에 있는 모두에게 — 그 방을 보고 있는 손님 화면도 바로 바뀝니다
    this.broadcastAll({ t: 'furn_adopted', house: key, items: list, by: byId || 'defaults' });
    return true;
  }

  // 내 집 가구 — 집 주인만 바꿀 수 있고, 바뀌면 모두에게 알립니다
  // (2층·3층 방은 'house-3-2'처럼 층이 붙은 열쇠로 따로 저장합니다)
  async onFurniture(ws, st, msg) {
    if (!st.joined) return;
    const houseId = String(msg.house || '');
    const base = houseBaseId(houseId);
    if (!base) return;
    // 위층은 그 층까지 올린 집만 꾸밀 수 있습니다
    if (houseFloorNum(houseId) > (this.levels[base] || 1)) {
      try { ws.send(JSON.stringify({ t: 'furniture_fail', house: houseId, reason: 'level' })); } catch (e) {}
      return;
    }
    const claim = this.claims[base];
    const owns = claim && (claim.nick === st.nickname || claim.id === st.id);
    if (!owns) {
      try { ws.send(JSON.stringify({ t: 'furniture_fail', house: houseId, reason: 'owner' })); } catch (e) {}
      return;
    }
    const now = Date.now();
    // 아주 짧은 간격으로 연달아 저장해도 버리지 않습니다(예전엔 조용히 무시해 두 번째 가구가 사라졌습니다).
    st.lastFurniture = now;
    ws.serializeAttachment(st);

    const items = [];
    (Array.isArray(msg.items) ? msg.items : []).slice(0, MAX_FURNITURE).forEach((it) => {
      if (!it || typeof it !== 'object') return;
      const def = FURNITURE[it.id];
      if (!def) return;
      const x = Math.round(Number(it.x));
      const y = Math.round(Number(it.y));
      if (!isFinite(x) || !isFinite(y)) return;
      // rot 0~3 — 90도·270도로 돌린 가구는 차지하는 칸의 가로·세로가 바뀝니다
      const rot = clampInt(it.rot, 0, 3, 0);
      const ew = rot % 2 ? def.h : def.w;
      const eh = rot % 2 ? def.w : def.h;
      if (x < 0 || y < 3 || x + ew > ROOM_W || y + eh > ROOM_H) return;
      const item = { id: it.id, x: x, y: y, rot: rot };
      // 🐾 반려동물 집 가구에 배정된 동물 한 마리 — 종류·색·이름만 검증해 보관합니다
      if (PET_FURNITURE_IDS.indexOf(it.id) !== -1) {
        const ap = cleanAssignedPet(it.assignedPet);
        if (ap) item.assignedPet = ap;
      }
      items.push(item);
    });

    this.furniture[houseId] = items;
    await this.ctx.storage.put('houseFurniture', this.furniture);
    this.broadcastAll({ t: 'furniture', house: houseId, items: items, by: st.id });
  }

  // 🧱 벽지·바닥재 — 집 주인만 바꿀 수 있고, 바뀌면 모두에게 알립니다 (층별로 따로)
  async onHouseDecor(ws, st, msg) {
    if (!st.joined) return;
    const houseId = String(msg.house || '');
    const base = houseBaseId(houseId);
    if (!base) return;
    if (houseFloorNum(houseId) > (this.levels[base] || 1)) {
      try { ws.send(JSON.stringify({ t: 'decor_fail', house: houseId, reason: 'level' })); } catch (e) {}
      return;
    }
    if (!this.isHouseOwner(base, st)) {
      try { ws.send(JSON.stringify({ t: 'decor_fail', house: houseId, reason: 'owner' })); } catch (e) {}
      return;
    }
    const wall = WALL_IDS.indexOf(String(msg.wall || '')) !== -1 ? String(msg.wall) : WALL_IDS[0];
    const floor = FLOOR_IDS.indexOf(String(msg.floor || '')) !== -1 ? String(msg.floor) : FLOOR_IDS[0];
    const cur = this.decor[houseId];
    if (cur && cur.wall === wall && cur.floor === floor) return;
    this.decor[houseId] = { wall: wall, floor: floor };
    await this.ctx.storage.put('houseDecor', this.decor);
    this.broadcastAll({ t: 'decor', house: houseId, wall: wall, floor: floor, by: st.id });
  }

  // 🏡 집 업그레이드 — 집 주인만, 한 층씩. 단계는 ctx.storage에 남기고 모든 접속자에게 알립니다
  async onHouseUpgrade(ws, st, msg) {
    if (!st.joined) return;
    const houseId = String(msg.house || '');
    if (HOUSE_IDS.indexOf(houseId) === -1) return;
    if (!this.isHouseOwner(houseId, st)) {
      try { ws.send(JSON.stringify({ t: 'house_level_fail', house: houseId, reason: 'owner' })); } catch (e) {}
      return;
    }
    const cur = this.levels[houseId] || 1;
    const want = clampInt(msg.level, 0, MAX_HOUSE_LEVEL, 0);
    if (want !== cur + 1) {
      try { ws.send(JSON.stringify({ t: 'house_level_fail', house: houseId, reason: 'step', level: cur })); } catch (e) {}
      return;
    }
    this.levels[houseId] = want;
    await this.ctx.storage.put('houseLevels', this.levels);
    this.broadcastAll({ t: 'house_level', house: houseId, level: want, by: st.id });
    this.broadcastScene({
      t: 'system',
      text: st.nickname + '님의 ' + houseName(houseId) + '이 ' + want + '층집이 되었어요 🏡'
    }, st.scene);
  }

  // 전설의 물고기를 낚으면 같은 공간에 축하 소식이 퍼집니다
  onRareFish(ws, st, msg) {
    if (!st.joined) return;
    const fish = FISH[String(msg.fishId || '')];
    if (!fish || fish.rarity !== 'legend') return;
    const now = Date.now();
    if (now - (st.lastRare || 0) < 5000) return;
    st.lastRare = now;
    ws.serializeAttachment(st);
    this.broadcastScene({
      t: 'system',
      text: st.nickname + '님이 전설의 ' + fish.name + josa(fish.name, '을', '를') + ' 낚았어요! 🎣'
    }, st.scene);
  }

  /* ------------------------------ 집 앞 우편함 ------------------------------ */

  // 그 집 주인인지 — 닉네임이 같거나(이름표가 따라가는 기준), 소켓 id가 같을 때
  isHouseOwner(houseId, st) {
    const claim = this.claims[houseId];
    if (!claim || !st) return false;
    return (!!claim.nick && claim.nick === st.nickname) || (!!claim.id && claim.id === st.id);
  }

  sendMailbox(houseId) {
    const list = this.mailboxes[houseId] || [];
    this.broadcastAll({
      t: 'mailbox_update',
      house: houseId,
      letters: list,
      owner: this.claims[houseId] ? (this.claims[houseId].nick || '') : ''
    });
    return list;
  }

  // 방문자도 주인도 집 앞 우편함에 편지를 남길 수 있습니다.
  // (주인이 아직 없는 빈집에도 남길 수 있고, 그 집 주인이 생기면 읽게 됩니다.)
  async onLeaveMail(ws, st, msg) {
    if (!st.joined) return;
    const houseId = String(msg.house || '');
    if (HOUSE_IDS.indexOf(houseId) === -1) return;

    const text = cleanMailText(msg.text);
    if (!text) {
      try { ws.send(JSON.stringify({ t: 'mail_fail', house: houseId, reason: 'empty' })); } catch (e) {}
      return;
    }
    const now = Date.now();
    if (now - (st.lastMail || 0) < MAIL_GAP_MS) {
      try { ws.send(JSON.stringify({ t: 'mail_fail', house: houseId, reason: 'slow' })); } catch (e) {}
      return;
    }
    st.lastMail = now;
    ws.serializeAttachment(st);

    const list = Array.isArray(this.mailboxes[houseId]) ? this.mailboxes[houseId] : [];
    const letter = {
      id: crypto.randomUUID().slice(0, 8),
      from: st.nickname || '이웃',
      text: text,
      at: now,
      // 내 집 우편함에 내가 쓴 편지는 바로 읽은 것으로 둡니다.
      read: this.isHouseOwner(houseId, st)
    };
    list.push(letter);
    this.mailboxes[houseId] = list.slice(-MAIL_MAX);
    await this.ctx.storage.put('mailboxes', this.mailboxes);

    try { ws.send(JSON.stringify({ t: 'mail_ok', house: houseId, letter: letter })); } catch (e) {}
    this.sendMailbox(houseId);
  }

  // 우편함을 연 집 주인만 — 그 집 편지를 모두 읽음으로 바꿉니다(깃발 내려감).
  async onReadMail(ws, st, msg) {
    if (!st.joined) return;
    const houseId = String(msg.house || '');
    if (HOUSE_IDS.indexOf(houseId) === -1) return;
    if (!this.isHouseOwner(houseId, st)) {
      try { ws.send(JSON.stringify({ t: 'mail_fail', house: houseId, reason: 'owner' })); } catch (e) {}
      return;
    }
    const list = Array.isArray(this.mailboxes[houseId]) ? this.mailboxes[houseId] : [];
    let changed = false;
    list.forEach(function (l) {
      if (l && !l.read) { l.read = true; changed = true; }
    });
    try { ws.send(JSON.stringify({ t: 'mail_read_ok', house: houseId, count: list.length })); } catch (e) {}
    if (changed) {
      await this.ctx.storage.put('mailboxes', this.mailboxes);
      this.sendMailbox(houseId);
    }
  }

  // 집 주인만 — 편지 한 통(id) 또는 우편함 전체(clear)를 지웁니다.
  async onDeleteMail(ws, st, msg) {
    if (!st.joined) return;
    const houseId = String(msg.house || '');
    if (HOUSE_IDS.indexOf(houseId) === -1) return;
    if (!this.isHouseOwner(houseId, st)) {
      try { ws.send(JSON.stringify({ t: 'mail_fail', house: houseId, reason: 'owner' })); } catch (e) {}
      return;
    }
    const list = Array.isArray(this.mailboxes[houseId]) ? this.mailboxes[houseId] : [];
    let next;
    if (msg.clear === true) {
      next = [];
    } else {
      const mailId = String(msg.mailId || '');
      next = list.filter(function (l) { return !l || l.id !== mailId; });
    }
    this.mailboxes[houseId] = next;
    await this.ctx.storage.put('mailboxes', this.mailboxes);
    try { ws.send(JSON.stringify({ t: 'mail_deleted', house: houseId, left: next.length })); } catch (e) {}
    this.sendMailbox(houseId);
  }

  async onCollect(ws, st, msg) {
    if (!st.joined) return;
    const itemId = String(msg.itemId || '');
    if (ITEM_IDS.indexOf(itemId) === -1) return;
    const now = Date.now();
    if (now - st.lastCollect < 250) return;
    st.lastCollect = now;

    this.pruneItems(ws);

    const current = this.items[itemId];
    if (current && now - current.at <= RESPAWN_MS) {
      try { ws.send(JSON.stringify({ t: 'collect_fail', itemId: itemId, reason: 'taken' })); } catch (e) {}
      return;
    }

    this.items[itemId] = { by: st.id, nick: st.nickname, at: now };
    await this.ctx.storage.put('items', this.items);

    if (st.collected.indexOf(itemId) === -1) st.collected.push(itemId);
    ws.serializeAttachment(st);

    try { ws.send(JSON.stringify({ t: 'collect_ok', itemId: itemId, count: st.collected.length })); } catch (e) {}

    this.broadcastScene({ t: 'item_collected', itemId: itemId, by: st.id, nickname: st.nickname }, 'outside');
    this.broadcastScene({
      t: 'system',
      text: st.nickname + '님이 ' + ITEMS[itemId] + josa(ITEMS[itemId], '을', '를') + ' 주웠어요'
    }, 'outside');
    this.broadcastScene({ t: 'player_count', id: st.id, count: st.collected.length }, st.scene, ws);
  }

  onUpdate(ws, st, msg) {
    if (!st.joined) return;
    const prevNick = st.nickname;
    const nickname = cleanNickname(msg.nickname);
    if (nickname) st.nickname = nickname;
    st.avatar = clampInt(msg.avatar, 0, 7, st.avatar);
    // 모자는 보유 목록 중 하나이거나 빈 문자열(벗음)
    if (typeof msg.hat === 'string') st.hat = validHat(msg.hat);
    if (typeof msg.outfit === 'string') st.outfit = validOutfit(msg.outfit);
    // 🏷️ 달고 있는 칭호
    if (typeof msg.title === 'string') st.title = validTitle(msg.title);
    // 💇 미용실에서 고른 머리 모양·색
    if (typeof msg.hair === 'string') st.hair = validHairStyle(msg.hair);
    if (typeof msg.hairColor === 'string') st.hairColor = validHairColor(msg.hairColor);
    ws.serializeAttachment(st);
    // 내가 가진 집의 이름표도 새 닉네임으로 깜빡이지 않고 따라가게 합니다.
    // 재접속하면 st.id가 새로 발급되므로 소켓 id가 아니라 '바꾸기 전 닉네임'도 함께 봅니다.
    let changed = false;
    HOUSE_IDS.forEach((id) => {
      const c = this.claims[id];
      if (!c) return;
      if (c.nick === st.nickname) return;
      if (c.id !== st.id && !(prevNick && c.nick === prevNick)) return;
      c.nick = st.nickname;
      c.id = st.id;
      changed = true;
    });
    // 재접속으로 소켓 id가 새로 발급된 뒤에 이름을 바꾼 경우에도, 예전 이름들로 남은 집을 찾아 승계합니다.
    const adopted = this.adoptClaimsByPrevNicks(
      st,
      (prevNick ? [prevNick] : []).concat(Array.isArray(msg.prevNicks) ? msg.prevNicks : [])
    );
    if (adopted) changed = true;
    if (changed) {
      this.ctx.storage.put('claims', this.claims).catch(function () {});
      this.broadcastAll({ t: 'houses', houses: this.claims });
    }
    this.broadcastScene({ t: 'player_update', player: publicPlayer(st) }, st.scene, ws);
  }

  /* ------------------------------ 🕵️ 마피아 게임방 ------------------------------ */

  mafiaSockets() {
    const out = [];
    this.ctx.getWebSockets().forEach(function (w) {
      const s = safeState(w);
      if (!s || !s.joined || s.kicked) return;
      if ((s.scene || 'outside') !== MAFIA_SCENE) return;
      out.push({ ws: w, st: s });
    });
    return out;
  }

  mafiaSocketById(id) {
    const list = this.mafiaSockets();
    for (let i = 0; i < list.length; i++) if (list[i].st.id === id) return list[i].st;
    return null;
  }

  mafiaNick(id) {
    const s = this.mafiaSocketById(id);
    return s ? (s.nickname || '이웃') : '이웃';
  }

  // 방을 나간 사람은 판에서도 빼기
  mafiaPrune() {
    const g = this.mafia;
    const here = {};
    this.mafiaSockets().forEach(function (x) { here[x.st.id] = true; });
    g.members = g.members.filter(function (id) { return here[id]; });
    Object.keys(g.spectators).forEach(function (id) { if (!here[id]) delete g.spectators[id]; });
  }

  // 마피아방에 들어왔을 때 — 정원(7명)이 남으면 참가자, 아니면 관전자
  mafiaJoin(ws, st) {
    const g = this.mafia;
    this.mafiaPrune();
    if (g.members.indexOf(st.id) !== -1) return;
    const playing = g.phase !== 'lobby' && g.phase !== 'ended';
    if (playing) {
      g.spectators[st.id] = true;
      this.mafiaSendInfo(st.id, '게임이 진행 중이에요 · 이번 판은 관전만 할 수 있어요', true);
    } else if (g.members.length >= MAFIA_MAX) {
      g.spectators[st.id] = true;
      this.mafiaSendInfo(st.id, '정원이 가득 찼습니다 (' + MAFIA_MAX + '/' + MAFIA_MAX + ') · 이번 판은 관전만 할 수 있어요', true);
    } else {
      g.members.push(st.id);
      g.alive[st.id] = true;
      g.ready[st.id] = false;
      delete g.spectators[st.id];
    }
    this.mafiaBroadcast();
  }

  // 마피아방을 떠났을 때 — 진행 중이면 빠진 것으로 처리하고 승패를 다시 봅니다
  mafiaLeave(st) {
    const g = this.mafia;
    const id = st.id;
    const wasMember = g.members.indexOf(id) !== -1;
    if (!wasMember && !g.spectators[id]) return;
    const wasAlive = wasMember && !!g.alive[id];
    g.members = g.members.filter(function (x) { return x !== id; });
    delete g.ready[id]; delete g.alive[id]; delete g.roles[id];
    delete g.votes[id]; delete g.advance[id]; delete g.spectators[id];
    if (g.night) {
      delete g.night.kills[id]; delete g.night.acts[id];
      delete g.night.checks[id]; delete g.night.saves[id];
    }
    const playing = g.phase !== 'lobby' && g.phase !== 'ended';
    if (playing && wasMember) {
      if (wasAlive) this.mafiaSystem((st.nickname || '이웃') + '님이 마피아방을 떠났습니다');
      if (g.members.length < 2) {
        const mafiaN = g.members.filter(function (x) { return g.roles[x] === 'mafia'; }).length;
        this.mafiaEndGame(mafiaN ? 'mafia' : 'citizens');
        return;
      }
      if (this.mafiaCheckVictory()) return;
      if (g.phase === 'night') this.mafiaNightEarly();
    }
    this.mafiaBroadcast();
  }

  mafiaSendInfo(id, text, asToast) {
    const list = this.mafiaSockets();
    for (let i = 0; i < list.length; i++) {
      if (list[i].st.id !== id) continue;
      const w = list[i].ws;
      try { if (w.readyState === 1) w.send(JSON.stringify({ t: 'mafia_info', text: text, toast: !!asToast })); } catch (e) {}
      return;
    }
  }

  mafiaSystem(text) {
    this.broadcastScene({ t: 'system', text: text }, MAFIA_SCENE);
  }

  mafiaSetTimer(ms, fn) {
    const g = this.mafia;
    if (g.timer) { clearTimeout(g.timer); g.timer = null; }
    if (!ms) { g.endsAt = 0; return; }
    g.endsAt = Date.now() + ms;
    const self = this;
    g.timer = setTimeout(function () {
      g.timer = null;
      try { fn.call(self); } catch (e) { /* 한 판이 끝나도 마을은 계속됩니다 */ }
    }, ms);
  }

  // 내 화면에 맞춘 상태 한 장 — 직업은 자기 것(과 마피아 동료)만 보입니다
  mafiaStateFor(st) {
    const g = this.mafia;
    const me = st.id;
    const isMember = g.members.indexOf(me) !== -1;
    const role = g.roles[me] || '';
    const ended = g.phase === 'ended';
    const night = g.night || null;
    const members = g.members.map(function (id) {
      const s = this.mafiaSocketById(id);
      const r = g.roles[id] || '';
      const showRole = ended || id === me || (role === 'mafia' && r === 'mafia');
      return {
        id: id,
        nickname: s ? (s.nickname || '이웃') : '이웃',
        avatar: s ? (s.avatar | 0) : 0,
        alive: !!g.alive[id],
        me: id === me,
        ready: !!g.ready[id],
        role: showRole ? r : '',
        ally: role === 'mafia' && r === 'mafia' && id !== me
      };
    }, this);
    const aliveIds = g.members.filter(function (id) { return g.alive[id]; });
    const need = Math.floor(aliveIds.length / 2) + 1;
    const advN = Object.keys(g.advance).filter(function (id) {
      return g.members.indexOf(id) !== -1 && g.alive[id];
    }).length;
    const tally = {};
    Object.keys(g.votes).forEach(function (id) {
      if (g.members.indexOf(id) === -1 || !g.alive[id]) return;
      const target = g.votes[id];
      if (!target || target === 'skip') return;
      tally[target] = (tally[target] || 0) + 1;
    });
    const mates = role === 'mafia' ? g.members.filter(function (id) {
      return id !== me && g.roles[id] === 'mafia';
    }).map(function (id) { return this.mafiaNick(id); }, this) : [];
    const you = {
      id: me,
      role: role,
      alive: isMember ? !!g.alive[me] : false,
      ready: !!g.ready[me],
      spectating: !isMember,
      teammates: mates,
      vote: g.votes[me] || '',
      target: ''
    };
    if (night) {
      if (role === 'mafia' && night.kills[me]) you.target = night.kills[me];
      if (role === 'police' && night.acts[me]) you.target = night.acts[me];
      if (role === 'doctor' && night.acts[me]) you.target = night.acts[me];
      if (role === 'police' && night.checks[me]) you.check = night.checks[me];
    }
    return {
      t: 'mafia_state',
      phase: g.phase,
      round: g.round,
      left: Math.max(0, (g.endsAt || 0) - Date.now()),
      you: you,
      members: members,
      advance: { votes: advN, need: need, mine: !!g.advance[me] },
      votes: { cast: Object.keys(g.votes).filter(function (id) { return g.members.indexOf(id) !== -1 && g.alive[id]; }).length, total: aliveIds.length },
      tally: tally,
      winner: g.winner || '',
      event: g.event || ''
    };
  }

  mafiaSendState(ws, st) {
    try {
      if (ws.readyState === 1) ws.send(JSON.stringify(this.mafiaStateFor(st)));
    } catch (e) {}
  }

  mafiaBroadcast() {
    const self = this;
    this.mafiaSockets().forEach(function (x) {
      try {
        if (x.ws.readyState === 1) x.ws.send(JSON.stringify(self.mafiaStateFor(x.st)));
      } catch (e) {}
    });
  }

  /* ---------- 대기실 → 시작 ---------- */

  onMafiaReady(ws, st, msg) {
    const g = this.mafia;
    if (g.members.indexOf(st.id) === -1) {
      this.mafiaSendInfo(st.id, '관전 중에는 준비할 수 없어요', true);
      return;
    }
    if (g.phase !== 'lobby') return;
    g.ready[st.id] = !!(msg && msg.ready);
    this.mafiaBroadcast();
    this.mafiaMaybeStart();
  }

  mafiaMaybeStart() {
    const g = this.mafia;
    if (g.phase !== 'lobby') return;
    this.mafiaPrune();
    const n = g.members.length;
    if (n < MAFIA_MIN) return;
    const allReady = g.members.every(function (id) { return !!g.ready[id]; });
    if (!allReady) return;
    g.phase = 'countdown';
    g.event = '모두 준비 완료! 3초 뒤 시작합니다';
    this.mafiaSystem('모두 준비 완료! 3초 뒤 게임이 시작됩니다');
    this.mafiaSetTimer(MAFIA_COUNTDOWN_MS, this.mafiaStart);
    this.mafiaBroadcast();
  }

  mafiaStart() {
    const g = this.mafia;
    this.mafiaPrune();
    const ids = g.members.slice(0, MAFIA_MAX);
    if (ids.length < MAFIA_MIN) {
      g.phase = 'lobby';
      g.event = MAFIA_MIN + '명 이상 모이면 시작할 수 있어요';
      this.mafiaBroadcast();
      return;
    }
    const plan = shuffleInPlace(mafiaRolePlan(ids.length));
    g.roles = {}; g.alive = {}; g.ready = {}; g.votes = {}; g.advance = {}; g.tally = {};
    ids.forEach(function (id, i) {
      g.roles[id] = plan[i] || 'citizen';
      g.alive[id] = true;
      g.ready[id] = false;
    });
    g.round = 1;
    g.winner = '';
    g.lastNight = null;
    g.reveal = [];
    this.mafiaBeginNight(true);
  }

  mafiaBeginNight(first) {
    const g = this.mafia;
    g.phase = 'night';
    g.night = { kills: {}, acts: {}, checks: {}, saves: {}, order: {} };
    g.nightEarly = false;
    g.votes = {}; g.advance = {}; g.tally = {};
    if (!first) g.round += 1;
    g.event = '🌙 밤이 되었습니다. 고개를 숙여 주세요...';
    this.mafiaSystem('🌙 밤이 되었습니다. 고개를 숙여 주세요...');
    this.mafiaSetTimer(MAFIA_NIGHT_MS, this.mafiaMorning);
    this.mafiaBroadcast();
  }

  /* ---------- 🌙 밤 행동 ---------- */

  mafiaAliveRole(id) {
    const g = this.mafia;
    if (g.members.indexOf(id) === -1 || !g.alive[id]) return '';
    return g.roles[id] || '';
  }

  onMafiaAction(ws, st, msg) {
    const g = this.mafia;
    if (g.phase !== 'night' || !g.night) return;
    if (g.members.indexOf(st.id) === -1 || !g.alive[st.id]) {
      this.mafiaSendInfo(st.id, '지금은 지목할 수 없어요', false);
      return;
    }
    const role = g.roles[st.id] || '';
    const target = String((msg && msg.target) || '');
    const targetRole = this.mafiaAliveRole(target);
    if (!targetRole || g.members.indexOf(target) === -1) {
      this.mafiaSendInfo(st.id, '살아있는 사람 중에서 골라 주세요', false);
      return;
    }
    if (role === 'mafia') {
      if (targetRole === 'mafia') { this.mafiaSendInfo(st.id, '동료 마피아는 지목할 수 없어요', false); return; }
      const n = g.night;
      const already = !!n.kills[st.id];
      n.kills[st.id] = target;
      delete n.order[st.id];
      n.order[st.id] = Date.now();
      this.mafiaSendInfo(st.id, (already ? '지목을 바꿨어요 · ' : '지목했어요 · ') + this.mafiaNick(target) + '님', false);
    } else if (role === 'police') {
      if (target === st.id) { this.mafiaSendInfo(st.id, '자기 자신은 조사할 수 없어요', false); return; }
      g.night.acts[st.id] = target;
      const isMafia = targetRole === 'mafia';
      g.night.checks[st.id] = { target: target, nickname: this.mafiaNick(target), isMafia: isMafia };
      this.mafiaSendInfo(st.id, '🔍 ' + this.mafiaNick(target) + '님은 ' + (isMafia ? '마피아입니다!' : '마피아가 아닙니다.'), true);
    } else if (role === 'doctor') {
      g.night.acts[st.id] = target;
      g.night.saves[st.id] = target;
      this.mafiaSendInfo(st.id, '💉 ' + this.mafiaNick(target) + '님을 치료 대상으로 골랐어요', false);
    } else {
      this.mafiaSendInfo(st.id, '시민은 밤에 할 일이 없어요', false);
      return;
    }
    this.mafiaBroadcast();
    this.mafiaNightEarly();
  }

  // 살아있는 마피아·경찰·의사가 모두 골랐으면 2초 뒤 아침
  mafiaNightEarly() {
    const g = this.mafia;
    if (g.phase !== 'night' || !g.night || g.nightEarly) return;
    const aliveIds = g.members.filter(function (id) { return g.alive[id]; });
    const done = function (role) {
      const list = aliveIds.filter(function (id) { return g.roles[id] === role; });
      return list.every(function (id) {
        return role === 'mafia' ? !!g.night.kills[id] : !!g.night.acts[id];
      });
    };
    if (!(done('mafia') && done('police') && done('doctor'))) return;
    g.nightEarly = true;
    g.event = '모두 행동을 마쳤어요 · 잠시 뒤 아침이 밝습니다';
    this.mafiaSystem('모두 행동을 마쳤어요 · 잠시 뒤 아침이 밝습니다');
    this.mafiaSetTimer(MAFIA_EARLY_MS, this.mafiaMorning);
    this.mafiaBroadcast();
  }

  // 마피아들의 지목 — 다수, 같으면 마지막에 지목한 사람의 대상
  mafiaKillTarget() {
    const n = this.mafia.night;
    if (!n) return '';
    const list = Object.keys(n.kills).map(function (id) {
      return { id: id, target: n.kills[id], at: n.order[id] || 0 };
    }).sort(function (a, b) { return a.at - b.at; });
    if (!list.length) return '';
    const counts = {};
    list.forEach(function (x) { counts[x.target] = (counts[x.target] || 0) + 1; });
    let best = '', bestN = 0, tie = false;
    Object.keys(counts).forEach(function (t) {
      const c = counts[t];
      if (c > bestN) { best = t; bestN = c; tie = false; }
      else if (c === bestN) tie = true;
    });
    if (tie) return list[list.length - 1].target;
    return best;
  }

  /* ---------- 🌅 아침 ---------- */

  mafiaMorning() {
    const g = this.mafia;
    if (g.phase !== 'night') return;
    g.phase = 'morning';
    const target = this.mafiaKillTarget();
    const saves = g.night ? Object.keys(g.night.saves).map(function (id) { return g.night.saves[id]; }) : [];
    const saved = !!(target && saves.indexOf(target) !== -1);
    let killed = '';
    if (target && !saved && g.alive[target]) {
      g.alive[target] = false;
      killed = target;
    }
    g.lastNight = { target: target, killed: killed, saved: saved };
    let text;
    if (killed) text = '아침이 밝았습니다! ' + this.mafiaNick(killed) + '님이 마피아의 습격으로 사망했습니다.';
    else if (target && saved) text = '아침이 밝았습니다! 의사의 치료로 밤사이 아무도 희생되지 않았습니다.';
    else text = '아침이 밝았습니다! 밤사이 아무도 희생되지 않았습니다.';
    g.event = text;
    this.mafiaSystem(text);
    this.mafiaBroadcast();
    if (this.mafiaCheckVictory()) return;
    this.mafiaSetTimer(MAFIA_BRIEF_MS, this.mafiaDiscuss);
  }

  mafiaDiscuss() {
    const g = this.mafia;
    if (g.phase !== 'morning') return;
    g.phase = 'discuss';
    g.votes = {}; g.advance = {}; g.tally = {};
    g.event = '☀️ 토론 시간입니다 · 과반수가 투표로 넘기면 바로 투표';
    this.mafiaSystem('☀️ 토론이 시작되었습니다. 3분 동안 이야기해 보세요. (과반수 동의 시 바로 투표)');
    this.mafiaSetTimer(MAFIA_DISCUSS_MS, this.mafiaVoteStart);
    this.mafiaBroadcast();
  }

  onMafiaAdvance(ws, st) {
    const g = this.mafia;
    if (g.phase !== 'discuss') return;
    if (g.members.indexOf(st.id) === -1 || !g.alive[st.id]) {
      this.mafiaSendInfo(st.id, '👻 유령은 투표를 넘길 수 없어요', false);
      return;
    }
    g.advance[st.id] = true;
    const aliveIds = g.members.filter(function (id) { return g.alive[id]; });
    const need = Math.floor(aliveIds.length / 2) + 1;
    const n = aliveIds.filter(function (id) { return !!g.advance[id]; }).length;
    if (n >= need) { this.mafiaVoteStart(); return; }
    this.mafiaSystem(this.mafiaNick(st.id) + '님이 투표를 요청했어요 (' + n + '/' + need + ')');
    this.mafiaBroadcast();
  }

  /* ---------- 🗳️ 투표 ---------- */

  mafiaVoteStart() {
    const g = this.mafia;
    g.phase = 'vote';
    g.votes = {}; g.tally = {};
    g.event = '🗳️ 투표가 시작되었습니다 · 30초';
    this.mafiaSystem('🗳️ 투표가 시작되었습니다. 30초 안에 처형할 사람을 고르세요.');
    this.mafiaSetTimer(MAFIA_VOTE_MS, this.mafiaTallyVotes);
    this.mafiaBroadcast();
  }

  onMafiaVote(ws, st, msg) {
    const g = this.mafia;
    if (g.phase !== 'vote') return;
    if (g.members.indexOf(st.id) === -1 || !g.alive[st.id]) {
      this.mafiaSendInfo(st.id, '👻 유령은 투표할 수 없어요', false);
      return;
    }
    const target = String((msg && msg.target) || '');
    if (target !== 'skip') {
      if (!this.mafiaAliveRole(target)) { this.mafiaSendInfo(st.id, '살아있는 사람에게 투표해 주세요', false); return; }
    }
    g.votes[st.id] = target;
    const aliveIds = g.members.filter(function (id) { return g.alive[id]; });
    this.mafiaBroadcast();
    if (aliveIds.every(function (id) { return !!g.votes[id]; })) this.mafiaTallyVotes();
  }

  mafiaTallyVotes() {
    const g = this.mafia;
    if (g.phase !== 'vote') return;
    const aliveIds = g.members.filter(function (id) { return g.alive[id]; });
    const counts = {};
    aliveIds.forEach(function (id) {
      const v = g.votes[id];
      if (!v) return;
      counts[v] = (counts[v] || 0) + 1;
    });
    let best = '', bestN = 0, tie = false;
    Object.keys(counts).forEach(function (t) {
      const c = counts[t];
      if (c > bestN) { best = t; bestN = c; tie = false; }
      else if (c === bestN) tie = true;
    });
    g.tally = counts;
    let executed = '';
    let text;
    if (!best) {
      text = '아무도 투표하지 않았습니다. 처형 없이 밤이 찾아옵니다.';
    } else if (tie) {
      text = '표가 갈려 아무도 처형되지 않았습니다. 조용히 밤이 찾아옵니다.';
    } else if (best === 'skip') {
      text = '처형하지 않기로 했습니다. 조용히 밤이 찾아옵니다.';
    } else {
      executed = best;
      g.alive[executed] = false;
      text = '🗡️ ' + this.mafiaNick(executed) + '님이 투표로 처형되었습니다.';
    }
    g.event = text;
    this.mafiaSystem(text);
    this.mafiaBroadcast();
    if (this.mafiaCheckVictory()) return;
    this.mafiaSetTimer(MAFIA_BRIEF_MS, this.mafiaBeginNight);
  }

  /* ---------- 승패 ---------- */

  mafiaCheckVictory() {
    const g = this.mafia;
    const aliveIds = g.members.filter(function (id) { return g.alive[id]; });
    const mafiaN = aliveIds.filter(function (id) { return g.roles[id] === 'mafia'; }).length;
    const civN = aliveIds.length - mafiaN;
    if (mafiaN === 0) { this.mafiaEndGame('citizens'); return true; }
    if (mafiaN >= civN) { this.mafiaEndGame('mafia'); return true; }
    return false;
  }

  mafiaEndGame(winner) {
    const g = this.mafia;
    g.phase = 'ended';
    g.winner = winner;
    g.event = winner === 'mafia' ? '🔪 마피아 팀 승리!' : '🛡️ 시민 팀 승리!';
    g.reveal = g.members.map(function (id) {
      return { id: id, nickname: '', role: g.roles[id] || 'citizen' };
    });
    this.mafiaSystem(winner === 'mafia' ? '🔪 마피아 팀이 승리했습니다! 정체를 공개합니다.' : '🛡️ 시민 팀이 승리했습니다! 정체를 공개합니다.');
    const self = this;
    const lines = g.members.map(function (id) {
      return self.mafiaNick(id) + ' · ' + (MAFIA_ROLE_NAME[g.roles[id]] || '시민');
    });
    if (lines.length) this.mafiaSystem(lines.join(' / '));
    // 끝까지 함께한 사람에게 퀘스트 횟수를 세도록 알려 줍니다
    const played = g.members.slice();
    this.mafiaSockets().forEach(function (x) {
      try {
        if (x.ws.readyState !== 1) return;
        x.ws.send(JSON.stringify({
          t: 'mafia_end',
          winner: winner,
          roles: g.members.map(function (id) {
            return { id: id, nickname: self.mafiaNick(id), role: g.roles[id] || 'citizen', alive: !!g.alive[id] };
          }),
          played: played
        }));
      } catch (e) {}
    });
    this.mafiaSetTimer(MAFIA_END_MS, this.mafiaBackToLobby);
    this.mafiaBroadcast();
  }

  mafiaBackToLobby() {
    const g = this.mafia;
    g.phase = 'lobby';
    g.round = 0;
    g.roles = {}; g.votes = {}; g.advance = {}; g.tally = {};
    g.winner = ''; g.lastNight = null; g.night = null; g.reveal = [];
    this.mafiaPrune();
    // 다음 판을 기다리던 관전자(정원 초과·중간 입장)를 빈자리에 받아 줍니다
    const waiting = Object.keys(g.spectators);
    g.spectators = {};
    waiting.forEach(function (id) {
      if (g.members.indexOf(id) !== -1) return;
      if (g.members.length >= MAFIA_MAX) { g.spectators[id] = true; return; }
      g.members.push(id);
      this.mafiaSendInfo(id, '이제 함께할 수 있어요 · [시작(준비)]를 눌러 주세요', true);
    }, this);
    g.members.forEach(function (id) { g.alive[id] = true; g.ready[id] = false; });
    g.event = '대기실로 돌아왔어요 · 모두 [시작(준비)]를 누르면 다음 판이 시작됩니다';
    this.mafiaSystem('🕵️ 대기실로 돌아왔어요. 모두 [시작(준비)]를 누르면 다음 판이 시작됩니다.');
    this.mafiaSetTimer(0);
    this.mafiaBroadcast();
  }

  /* ---------- 채팅 (단계별) ---------- */

  onMafiaChat(ws, st, text, now) {
    const g = this.mafia;
    const isMember = g.members.indexOf(st.id) !== -1;
    const alive = isMember && !!g.alive[st.id];
    const role = g.roles[st.id] || '';
    if (g.phase === 'night') {
      if (role === 'mafia' && alive) {
        // 마피아끼리만 보이는 귓속말
        const data = JSON.stringify({
          t: 'chat', id: st.id, nickname: st.nickname, text: text, ts: now, ch: 'mafia'
        });
        this.mafiaSockets().forEach(function (x) {
          if (g.members.indexOf(x.st.id) === -1) return;
          if (g.roles[x.st.id] !== 'mafia') return;
          try { if (x.ws.readyState === 1) x.ws.send(data); } catch (e) {}
        });
        return;
      }
      this.mafiaSendInfo(st.id, '🌙 밤에는 말할 수 없어요', false);
      return;
    }
    if (g.phase === 'discuss') {
      if (!alive) {
        this.mafiaSendInfo(st.id, '👻 유령은 살아있는 사람에게 말을 전할 수 없어요', false);
        return;
      }
      this.broadcastScene({ t: 'chat', id: st.id, nickname: st.nickname, text: text, ts: now, ch: 'public' }, MAFIA_SCENE);
      return;
    }
    if (g.phase === 'lobby' || g.phase === 'ended') {
      this.broadcastScene({ t: 'chat', id: st.id, nickname: st.nickname, text: text, ts: now, ch: 'public' }, MAFIA_SCENE);
      return;
    }
    this.mafiaSendInfo(st.id, '지금은 이야기할 수 없어요', false);
  }

  /* ------------------------------ 🏃 바통터치 술래잡기 ------------------------------ */

  // 야외 마을 전체가 무대인 바통터치 술래잡이.
  //  · 누구든 [🏃 술래잡기]를 누르면 모집(lobby)을 열고, 동의한 참가자(participants)만 함께합니다.
  //  · 모집자가 [▶️ 시작하기]를 누르면 참가자 중 무작위 1명이 술래 — 5초 카운트다운 동안 술래는 대기.
  //  · 90초 동안 술래가 다른 참가자에게 닿으면(자동 26px / [✋ 잡기!] 34px) 바통터치 — 옛 술래는 3초 무적.
  //  · 90초가 끝나면 마지막 술래가 아닌 참가자 전원 승리 (결과 알림만, 코인 보상 없음).
  //  · 진행 상태는 ctx.storage('tag')에 저장하고 ctx.storage.setAlarm으로 카운트다운·종료를 정확히 맞춥니다.

  tagIsActive() {
    const g = this.tag;
    return !!g && (g.phase === 'lobby' || g.phase === 'countdown' || g.phase === 'playing');
  }

  tagSave() {
    try { return this.ctx.storage.put('tag', this.tag); } catch (e) { return Promise.resolve(); }
  }

  tagHasParticipant(g, id) {
    return !!(g && Array.isArray(g.participants) && g.participants.some(function (p) { return p.id === id; }));
  }

  // 야외에 지금 접속해 있는 사람들 — excludeId는 나가는 중인 소켓을 빼기 위해
  tagLiveOutside(excludeId) {
    const out = [];
    this.ctx.getWebSockets().forEach(function (w) {
      const s = safeState(w);
      if (!s || !s.joined || s.kicked) return;
      if ((s.scene || 'outside') !== TAG_SCENE) return;
      if (excludeId && s.id === excludeId) return;
      out.push({ ws: w, st: s });
    });
    return out;
  }

  // 모집·진행 중인 판의 참가자 중 지금 야외에 있는 사람들
  tagLiveParticipants(excludeId) {
    const g = this.tag;
    const ids = (g && Array.isArray(g.participants)) ? g.participants.map(function (p) { return p.id; }) : [];
    return this.tagLiveOutside(excludeId).filter(function (x) {
      return ids.indexOf(x.st.id) !== -1;
    });
  }

  tagParticipantList() {
    const g = this.tag;
    const live = {};
    this.tagLiveOutside().forEach(function (x) { live[x.st.id] = x.st.nickname || '이웃'; });
    return (Array.isArray(g.participants) ? g.participants : []).map(function (p) {
      return { id: p.id, nickname: live[p.id] || p.nick || '이웃' };
    });
  }

  // 화면에 보낼 지금 상태 한 장
  tagStatePayload() {
    const g = this.tag;
    const now = Date.now();
    if (!g || g.phase === 'idle') return { t: 'tag_state', phase: 'idle' };
    const immune = {};
    Object.keys(g.immune || {}).forEach(function (id) {
      const left = g.immune[id] - now;
      if (left > 0) immune[id] = Math.round(left);
    });
    return {
      t: 'tag_state',
      phase: g.phase,
      gameId: g.gameId || '',
      hostId: g.hostId || '',
      hostNick: g.hostNick || '',
      participants: this.tagParticipantList(),
      taggerId: g.taggerId || '',
      taggerNick: g.taggerNick || '',
      countdownLeftMs: g.phase === 'countdown' ? Math.max(0, g.phaseEndsAt - now) : 0,
      playLeftMs: g.phase === 'playing' ? Math.max(0, g.endsAt - now) : 0,
      playTotalMs: TAG_PLAY_MS,
      immune: immune,
      speedMul: TAG_SPEED_MUL
    };
  }

  tagBroadcast() {
    this.broadcastScene(this.tagStatePayload(), TAG_SCENE);
  }

  tagSendState(ws, st) {
    if (!ws || !st || (st.scene || 'outside') !== TAG_SCENE) return;
    this.sendTo(ws, this.tagStatePayload());
  }

  // 같은 사람이 새로고침·재접속으로 새 소켓 id를 받으면, 끊긴 옛 참가자 자리를 새 id로 승계합니다
  tagAdoptReconnect(st) {
    const g = this.tag;
    if (!this.tagIsActive() || (st.scene || 'outside') !== TAG_SCENE) return;
    const liveIds = {};
    this.tagLiveOutside(st.id).forEach(function (x) { liveIds[x.st.id] = true; });
    let oldId = '';
    g.participants.forEach(function (p) {
      if (oldId || p.id === st.id) return;
      if (p.nick !== (st.nickname || '이웃')) return;
      if (liveIds[p.id]) return;   // 옛 소켓이 아직 살아 있으면 건드리지 않음
      oldId = p.id;
    });
    if (!oldId) return;
    g.participants.forEach(function (p) {
      if (p.id === oldId) { p.id = st.id; p.nick = st.nickname || '이웃'; }
    });
    if (g.hostId === oldId) { g.hostId = st.id; g.hostNick = st.nickname || '이웃'; }
    if (g.startedBy === oldId) g.startedBy = st.id;
    if (g.taggerId === oldId) { g.taggerId = st.id; g.taggerNick = st.nickname || '이웃'; }
    if (g.immune && g.immune[oldId]) { g.immune[st.id] = g.immune[oldId]; delete g.immune[oldId]; }
    this.tagSave();
    this.tagBroadcast();
  }

  // ---- 모집(lobby) ----

  async onTagLobby(ws, st) {
    if (!st.joined || (st.scene || 'outside') !== TAG_SCENE) return;
    if (this.tagIsActive()) {
      this.tagSendState(ws, st);
      if (this.tag.phase === 'lobby' && !this.tagHasParticipant(this.tag, st.id)) {
        this.sendTo(ws, { t: 'tag_info', text: '🏃 ' + (this.tag.hostNick || '이웃') + '님이 술래잡기를 모집 중이에요 · 배너의 [🙋 참가하기]를 눌러 주세요', toast: true });
      }
      return;
    }
    const live = this.tagLiveOutside();
    if (live.length < TAG_MIN) {
      this.sendTo(ws, { t: 'tag_info', text: '야외에 2명 이상 있어야 시작할 수 있어요', toast: true });
      return;
    }
    const g = tagEmpty();
    g.phase = 'lobby';
    g.hostId = st.id;
    g.hostNick = st.nickname || '이웃';
    g.startedBy = st.id;
    g.startedAt = Date.now();
    g.participants = [{ id: st.id, nick: st.nickname || '이웃' }];
    this.tag = g;
    await this.tagSave();
    this.tagBroadcast();
    this.broadcastScene({
      t: 'system',
      text: '🏃 ' + g.hostNick + '님이 바통터치 술래잡기를 모집하고 있어요! 참가하려면 [🙋 참가하기]를 눌러 주세요.'
    }, TAG_SCENE);
  }

  async onTagJoin(ws, st) {
    if (!st.joined || (st.scene || 'outside') !== TAG_SCENE) return;
    const g = this.tag;
    if (g.phase !== 'lobby') { this.tagSendState(ws, st); return; }
    if (this.tagHasParticipant(g, st.id)) return;
    g.participants.push({ id: st.id, nick: st.nickname || '이웃' });
    await this.tagSave();
    this.tagBroadcast();
    this.broadcastScene({ t: 'tag_banner', kind: 'join', text: '🙋 ' + (st.nickname || '이웃') + '님이 술래잡기에 참가했어요!' }, TAG_SCENE);
  }

  // 모집 중인데 참가자가 스스로 취소 (모집자는 [취소] = onTagQuit)
  async onTagLeave(ws, st) {
    if (!st.joined) return;
    const g = this.tag;
    if (g.phase !== 'lobby') return;
    if (st.id === g.hostId) { await this.onTagQuit(ws, st); return; }
    if (!this.tagHasParticipant(g, st.id)) return;
    g.participants = g.participants.filter(function (p) { return p.id !== st.id; });
    await this.tagSave();
    this.tagBroadcast();
    this.broadcastScene({ t: 'tag_banner', kind: 'leave', text: '👋 ' + (st.nickname || '이웃') + '님이 참가를 취소했어요' }, TAG_SCENE);
  }

  async onTagStart(ws, st) {
    if (!st.joined || (st.scene || 'outside') !== TAG_SCENE) return;
    const g = this.tag;
    if (g.phase !== 'lobby') { this.tagSendState(ws, st); return; }
    if (g.hostId !== st.id) {
      this.sendTo(ws, { t: 'tag_info', text: '모집한 사람만 시작할 수 있어요', toast: true });
      return;
    }
    const r = await this.tagBegin(st.id);
    if (!r.ok && r.reason === 'few') this.sendTo(ws, { t: 'tag_info', text: '참가자가 2명 이상 모여야 시작할 수 있어요', toast: true });
  }

  // 모집(lobby)을 실제로 시작합니다
  async tagBegin(hostId) {
    const g = this.tag;
    if (!g || g.phase !== 'lobby') return { ok: false, reason: 'phase' };
    if (g.hostId !== hostId) return { ok: false, reason: 'host' };
    // 야외에 있는 참가자만 남깁니다
    const live = this.tagLiveParticipants();
    const liveIds = {};
    live.forEach(function (x) { liveIds[x.st.id] = true; });
    g.participants = g.participants.filter(function (p) { return liveIds[p.id]; });
    if (live.length < TAG_MIN) {
      await this.tagSave();
      this.tagBroadcast();
      return { ok: false, reason: 'few' };
    }
    const now = Date.now();
    const pick = live[Math.floor(Math.random() * live.length)];
    g.phase = 'countdown';
    g.gameId = crypto.randomUUID().slice(0, 8);
    g.taggerId = pick.st.id;
    g.taggerNick = pick.st.nickname || '이웃';
    g.startedAt = now;
    g.phaseEndsAt = now + TAG_COUNTDOWN_MS;
    g.endsAt = 0;
    g.immune = {};
    await this.tagSave();
    await this.armAlarm(now);
    this.broadcastScene({
      t: 'tag_start', gameId: g.gameId,
      taggerId: g.taggerId, taggerNick: g.taggerNick,
      countdownMs: TAG_COUNTDOWN_MS, playMs: TAG_PLAY_MS
    }, TAG_SCENE);
    this.tagBroadcast();
    this.broadcastScene({ t: 'system', text: '🏃 바통터치 술래잡기 시작! 5초 뒤 ' + g.taggerNick + '님이 술래로 출발해요' }, TAG_SCENE);
    return { ok: true };
  }

  // 카운트다운 전환과 90초 종료 시각, 홀덤 유예 만료 시각에 맞춰 Durable Object 알람을 겁니다.
  async armAlarm(now) {
    const t = now || Date.now();
    let next = 0;
    const g = this.tag;
    if (g.phase === 'countdown' && g.phaseEndsAt) next = g.phaseEndsAt;
    else if (g.phase === 'playing' && g.endsAt) next = g.endsAt;
    // ♠️ 홀덤 — 연결이 끊긴 자리의 유예 만료 시각도 알람으로 깨워 정산합니다 (잠들어도 setTimeout이 사라지지 않게)
    const hg = this.holdemNextGraceAt();
    if (hg && (!next || hg < next)) next = hg;
    try {
      if (next) await this.ctx.storage.setAlarm(Math.max(t + 10, next));
      else { await this.ctx.storage.deleteAlarm(); }
    } catch (e) { /* 알람을 못 걸어도 마을은 계속됩니다 */ }
  }

  // 참가자의 [그만하기] · 모집자의 [취소]
  async onTagQuit(ws, st) {
    if (!st.joined || (st.scene || 'outside') !== TAG_SCENE) return;
    const g = this.tag;
    if (!this.tagIsActive()) return;
    if (!this.tagHasParticipant(g, st.id)) return;
    if (g.phase === 'lobby') {
      await this.tagEndNow({ reason: 'cancel', by: st.nickname || '이웃', now: Date.now() });
      return;
    }
    await this.tagEndNow({ reason: 'quit', by: st.nickname || '이웃', now: Date.now() });
  }

  // ---- 진행: 카운트다운 → 90초 → 종료 ----

  // 시간이 된 단계 전환을 처리합니다. 알람이 늦거나 잠들었다 깨어난 뒤 메시지에서도 불립니다.
  async tagAdvance(now) {
    const g = this.tag;
    if (!g || g.phase === 'idle' || g.phase === 'lobby') return;
    let changed = false;
    Object.keys(g.immune || {}).forEach(function (id) {
      if (!(g.immune[id] > now)) { delete g.immune[id]; changed = true; }
    });
    const live = this.tagLiveParticipants();
    const liveIds = {};
    live.forEach(function (x) { liveIds[x.st.id] = true; });
    const beforeN = g.participants.length;
    g.participants = g.participants.filter(function (p) { return liveIds[p.id]; });
    if (g.participants.length !== beforeN) changed = true;
    if (live.length < TAG_MIN) {
      await this.tagEndNow({ reason: 'empty', now: now });
      return;
    }
    if (g.phase === 'countdown') {
      if (now >= g.phaseEndsAt) {
        if (!liveIds[g.taggerId]) {
          const pick = live[Math.floor(Math.random() * live.length)];
          g.taggerId = pick.st.id;
          g.taggerNick = pick.st.nickname || '이웃';
          delete g.immune[g.taggerId];
        }
        g.phase = 'playing';
        g.endsAt = g.phaseEndsAt + TAG_PLAY_MS;
        await this.tagSave();
        try { await this.armAlarm(now); } catch (e) {}
        this.broadcastScene({
          t: 'tag_go', gameId: g.gameId, taggerId: g.taggerId, taggerNick: g.taggerNick,
          playMs: TAG_PLAY_MS, endsInMs: Math.max(0, g.endsAt - now)
        }, TAG_SCENE);
        this.tagBroadcast();
        this.broadcastScene({ t: 'system', text: '👹 ' + g.taggerNick + '님이 술래예요! 90초 동안 도망쳐요!' }, TAG_SCENE);
        changed = false;
        // 알람이 오래 늦어 90초까지 지났다면 바로 종료합니다
        if (now >= g.endsAt) { await this.tagEndNow({ reason: 'time', now: now }); return; }
      }
    } else if (g.phase === 'playing') {
      if (!liveIds[g.taggerId]) {
        const pick = live[Math.floor(Math.random() * live.length)];
        g.taggerId = pick.st.id;
        g.taggerNick = pick.st.nickname || '이웃';
        delete g.immune[g.taggerId];
        changed = true;
        this.broadcastScene({ t: 'tag_banner', kind: 'tagger', text: '👹 술래가 ' + g.taggerNick + '님으로 바뀌었어요' }, TAG_SCENE);
        this.broadcastScene({ t: 'system', text: '👹 술래가 ' + g.taggerNick + '님으로 바뀌었어요' }, TAG_SCENE);
      }
      if (now >= g.endsAt) {
        await this.tagEndNow({ reason: 'time', now: now });
        return;
      }
    }
    if (changed && this.tagIsActive() && this.tag.phase !== 'idle') {
      this.tagSave();
      this.tagBroadcast();
    }
  }

  async tagEndNow(opts) {
    const g = this.tag;
    if (!this.tagIsActive()) return;
    const now = (opts && opts.now) || Date.now();
    const reason = (opts && opts.reason) || 'time';
    const prev = {
      gameId: g.gameId || '',
      taggerId: g.taggerId || '',
      taggerNick: g.taggerNick || '이웃',
      phase: g.phase
    };
    const live = this.tagLiveParticipants();
    const winners = reason === 'time'
      ? live.filter(function (x) { return x.st.id !== prev.taggerId; })
          .map(function (x) { return { id: x.st.id, nickname: x.st.nickname || '이웃' }; })
      : [];
    const participants = this.tagParticipantList();
    // 상태를 먼저 비워(await 사이에 다른 메시지가 끼어들어도 두 번 끝나지 않게)
    this.tag = tagEmpty();
    try { await this.ctx.storage.put('tag', this.tag); } catch (e) {}
    try { await this.armAlarm(now); } catch (e) {}
    if (reason === 'time') {
      const msg = '🏁 도망자 승리! 마지막 술래: ' + prev.taggerNick;
      this.broadcastScene({
        t: 'tag_end', gameId: prev.gameId, reason: 'time',
        lastTaggerId: prev.taggerId, lastTaggerNick: prev.taggerNick,
        winners: winners, participants: participants, message: msg
      }, TAG_SCENE);
      const names = winners.map(function (w) { return w.nickname; }).join(', ');
      this.broadcastScene({ t: 'system', text: msg + (names ? ' · 도망자: ' + names : '') }, TAG_SCENE);
    } else if (reason === 'quit') {
      const by = (opts && opts.by) || '참가자';
      const msg = '🏃 ' + by + '님이 그만하기를 눌러 술래잡기를 종료했어요';
      this.broadcastScene({
        t: 'tag_end', gameId: prev.gameId, reason: 'quit',
        lastTaggerId: prev.taggerId, lastTaggerNick: prev.taggerNick,
        winners: [], participants: participants, message: msg
      }, TAG_SCENE);
      this.broadcastScene({ t: 'system', text: msg }, TAG_SCENE);
    } else if (reason === 'cancel') {
      const by = (opts && opts.by) || '모집자';
      const msg = prev.phase === 'lobby'
        ? '🏃 ' + by + '님이 술래잡기 모집을 취소했어요'
        : '🏃 ' + by + '님이 술래잡기를 취소했어요';
      this.broadcastScene({
        t: 'tag_end', gameId: prev.gameId, reason: 'cancel',
        lastTaggerId: prev.taggerId, lastTaggerNick: prev.taggerNick,
        winners: [], participants: participants, message: msg
      }, TAG_SCENE);
      this.broadcastScene({ t: 'system', text: msg }, TAG_SCENE);
    } else {
      const msg = prev.phase === 'lobby' ? '술래잡기 모집이 취소되었어요' : '참가자가 부족해 술래잡기를 종료했어요';
      this.broadcastScene({
        t: 'tag_end', gameId: prev.gameId, reason: prev.phase === 'lobby' ? 'cancel' : 'empty',
        lastTaggerId: prev.taggerId, lastTaggerNick: prev.taggerNick,
        winners: [], participants: participants, message: msg
      }, TAG_SCENE);
      this.broadcastScene({ t: 'system', text: msg }, TAG_SCENE);
    }
  }

  // 야외를 떠나거나 연결이 끊긴 참가자 정리
  tagLeaveGame(st) {
    const g = this.tag;
    if (!st || !this.tagIsActive()) return;
    const id = st.id;
    const now = Date.now();
    if (g.immune && g.immune[id]) delete g.immune[id];
    if (!this.tagHasParticipant(g, id)) return;
    if (g.phase === 'lobby') {
      g.participants = g.participants.filter(function (p) { return p.id !== id; });
      if (id === g.hostId || !g.participants.length) {
        this.tagEndNow({ reason: 'cancel', by: st.nickname || '이웃', now: now });
        return;
      }
      this.tagSave();
      this.tagBroadcast();
      this.broadcastScene({ t: 'tag_banner', kind: 'leave', text: '👋 ' + (st.nickname || '이웃') + '님이 참가를 취소했어요' }, TAG_SCENE);
      return;
    }
    g.participants = g.participants.filter(function (p) { return p.id !== id; });
    const live = this.tagLiveParticipants(id);
    if (live.length < TAG_MIN) {
      this.tagEndNow({ reason: 'empty', now: now });
      return;
    }
    if (g.taggerId === id) {
      const pick = live[Math.floor(Math.random() * live.length)];
      g.taggerId = pick.st.id;
      g.taggerNick = pick.st.nickname || '이웃';
      delete g.immune[g.taggerId];
      this.tagSave();
      this.tagBroadcast();
      this.broadcastScene({ t: 'tag_banner', kind: 'tagger', text: '👹 술래가 ' + g.taggerNick + '님으로 바뀌었어요' }, TAG_SCENE);
      this.broadcastScene({ t: 'system', text: '👹 술래가 ' + g.taggerNick + '님으로 바뀌었어요' }, TAG_SCENE);
      return;
    }
    this.tagSave();
    this.tagBroadcast();
  }

  // 바통터치 — 옛 술래는 3초 무적, 새 술래가 바통을 이어받습니다
  tagTouchNow(taggerSt, runnerSt, now, how) {
    const g = this.tag;
    if (!g || g.phase !== 'playing') return false;
    if (!this.tagHasParticipant(g, runnerSt.id) || runnerSt.id === g.taggerId) return false;
    if ((g.immune[runnerSt.id] || 0) > now) return false;
    const fromNick = taggerSt.nickname || '이웃';
    const toNick = runnerSt.nickname || '이웃';
    g.immune[taggerSt.id] = now + TAG_IMMUNE_MS;
    g.taggerId = runnerSt.id;
    g.taggerNick = toNick;
    delete g.immune[runnerSt.id];
    this.tagSave();
    this.broadcastScene({
      t: 'tag_touch', gameId: g.gameId,
      fromId: taggerSt.id, fromNick: fromNick,
      toId: runnerSt.id, toNick: toNick,
      immuneId: taggerSt.id, immuneMs: TAG_IMMUNE_MS,
      leftMs: Math.max(0, g.endsAt - now), how: how || 'auto'
    }, TAG_SCENE);
    this.broadcastScene(this.tagStatePayload(), TAG_SCENE);
    return true;
  }

  // 자동 바통터치 — 술래가 참가자와 26px 안에 닿으면 이동 메시지를 받을 때마다 확인
  tagTryAutoTouch(now) {
    const g = this.tag;
    if (!g || g.phase !== 'playing') return false;
    const live = this.tagLiveParticipants();
    let tagger = null;
    for (let i = 0; i < live.length; i++) if (live[i].st.id === g.taggerId) { tagger = live[i]; break; }
    if (!tagger) return false;
    let target = null, best = TAG_TOUCH_RADIUS + 0.01;
    for (let i = 0; i < live.length; i++) {
      const x = live[i];
      if (x.st.id === g.taggerId) continue;
      if ((g.immune[x.st.id] || 0) > now) continue;
      const d = Math.hypot((Number(x.st.x) || 0) - (Number(tagger.st.x) || 0), (Number(x.st.y) || 0) - (Number(tagger.st.y) || 0));
      if (d <= best) { best = d; target = x; }
    }
    if (!target) return false;
    return this.tagTouchNow(tagger.st, target.st, now, 'auto');
  }

  // [✋ 잡기!] 버튼 — 술래만, 참가자·무적 아닌 도망자에게만 (서버 위치로 한 번 더 확인)
  async onTagCatch(ws, st) {
    if (!st.joined || (st.scene || 'outside') !== TAG_SCENE) return;
    const g = this.tag;
    const now = Date.now();
    if (!g || g.phase !== 'playing' || g.taggerId !== st.id) return;
    const live = this.tagLiveParticipants();
    let target = null, best = TAG_CATCH_TOLERANCE + 0.01;
    for (let i = 0; i < live.length; i++) {
      const x = live[i];
      if (x.st.id === st.id) continue;
      if ((g.immune[x.st.id] || 0) > now) continue;
      const d = Math.hypot((Number(x.st.x) || 0) - (Number(st.x) || 0), (Number(x.st.y) || 0) - (Number(st.y) || 0));
      if (d <= best) { best = d; target = x; }
    }
    if (!target) return;
    this.tagTouchNow(st, target.st, now, 'catch');
  }

  // Cloudflare Durable Object 알람 — 술래잡기 카운트다운 전환과 90초 종료를 정확히 맞춥니다.
  async alarm() {
    try { await this.ready; } catch (e) {}
    const now = Date.now();
    try { this.maybeDailyFarmReset(); } catch (e) {}
    try { await this.tagAdvance(now); } catch (e) { /* 알람 하나가 실패해도 마을은 계속됩니다 */ }
    try { this.holdemGraceCheck(now); } catch (e) { /* 홀덤 유예 정산이 실패해도 마을은 계속됩니다 */ }
    try { await this.armAlarm(Date.now()); } catch (e) {}
  }

  /* ------------------------------ ♠️ 홀덤펍 (텍사스 홀덤) ------------------------------ */

  // 테이블의 빈 상태 — 좌석 6개, 판 정보, 타이머를 담습니다.
  holdemEmpty() {
    return {
      phase: 'idle',           // idle | playing | settled
      seats: new Array(HOLDEM_SEATS).fill(null),  // { id, nick, bot, avatar, stack }
      handNo: 0,
      dealer: -1,
      sbSeat: -1,
      bbSeat: -1,
      street: '',              // preflop | flop | turn | river | showdown
      board: [],
      pot: 0,
      bets: {}, total: {}, folded: {}, allin: {}, acted: {},
      inHand: [],
      turn: -1,
      maxBet: 0,
      lastRaise: HOLDEM_BB,
      deadline: 0,
      turnTimer: null,
      nextTimer: null,
      waitNext: {},
      ready: {},               // 자리 id → 준비 완료 (봇은 늘 준비된 것으로 봅니다)
      startAt: 0,              // 모두 준비된 뒤 첫 카드를 돌릴 시각(ms) — 0이면 대기
      cards: {},
      deck: [],
      reveal: {},
      lastAction: {},
      result: null,
      botSeq: 0,
      graceTimer: null          // 연결이 끊긴 자리의 유예 만료 정산 타이머
    };
  }

  /* ---------- ♠️ 홀덤 연결 유예 · 서버 미정산 칩 ---------- */

  // 유저 식별자 — 기기 cid(있으면) 우선, 없으면 닉네임. 새 연결의 소켓 id는 매번 바뀌므로 쓰지 않습니다.
  holdemUid(cid, nick) {
    const c = typeof cid === 'string' ? cid : '';
    if (c) return 'c:' + c;
    return 'n:' + (nick || '이웃');
  }

  // 이 연결(st)이 같은 사람으로 볼 수 있는 자리를 찾습니다 — cid 우선, 그다음 닉네임
  holdemFindSeatFor(st) {
    if (!st) return -1;
    const g = this.holdem;
    for (let i = 0; i < HOLDEM_SEATS; i++) {
      const s = g.seats[i];
      if (!s || s.bot) continue;
      if (st.cid && s.cid && s.cid === st.cid) return i;
    }
    for (let i = 0; i < HOLDEM_SEATS; i++) {
      const s = g.seats[i];
      if (!s || s.bot) continue;
      if (st.nickname && s.nick === st.nickname) return i;
    }
    return -1;
  }

  // 자리 주인의 소켓 id가 바뀌면(재접속) 판 상태의 모든 칸을 새 id로 옮깁니다
  holdemRekeyId(oldId, newId) {
    if (!oldId || !newId || oldId === newId) return;
    const g = this.holdem;
    const maps = ['bets', 'total', 'folded', 'allin', 'acted', 'waitNext', 'ready', 'cards', 'reveal', 'lastAction'];
    maps.forEach(function (k) {
      const m = g[k];
      if (m && Object.prototype.hasOwnProperty.call(m, oldId)) {
        m[newId] = m[oldId];
        delete m[oldId];
      }
    });
    g.inHand = g.inHand.map(function (x) { return x === oldId ? newId : x; });
    if (g.result && typeof g.result === 'object') {
      if (Array.isArray(g.result.winners)) g.result.winners.forEach(function (w) { if (w && w.id === oldId) w.id = newId; });
      if (Array.isArray(g.result.showdown)) g.result.showdown.forEach(function (w) { if (w && w.id === oldId) w.id = newId; });
    }
  }

  // 자리 스냅샷 — 잠들었다 깨어도 사람 자리의 스택(이번 판에 건 칩 포함)을 잃지 않게 storage에 저장합니다
  holdemSeatSnapshot() {
    const g = this.holdem;
    const list = [];
    g.seats.forEach(function (s, i) {
      if (!s || s.bot) return;
      const inPlay = g.phase === 'playing' && g.inHand.indexOf(s.id) !== -1;
      const extra = inPlay ? (g.total[s.id] || 0) : 0;
      list.push({
        seat: i, id: s.id, uid: s.uid || '', cid: s.cid || '', nick: s.nick || '이웃', avatar: s.avatar | 0,
        stack: Math.max(0, Math.floor((s.stack || 0) + extra)),
        disconnected: !!s.disconnected, disconnectAt: s.disconnectAt || 0
      });
    });
    return { at: Date.now(), seats: list };
  }

  holdemPersistSeats() {
    const snap = this.holdemSeatSnapshot();
    try { return this.ctx.storage.put(HOLDEM_SEATS_KEY, snap); } catch (e) { return Promise.resolve(); }
  }

  holdemNextGraceAt() {
    let next = 0;
    this.holdem.seats.forEach(function (s) {
      if (!s || s.bot || !s.disconnected) return;
      const at = (s.disconnectAt || 0) + HOLDEM_GRACE_MS;
      if (at > 0 && (!next || at < next)) next = at;
    });
    return next;
  }

  holdemArmAlarmSoon() {
    try { this.armAlarm(Date.now()).catch(function () {}); } catch (e) {}
  }

  // 유예 만료 시각에 맞춘 메모리 타이머 (서버가 깨어 있을 때 즉시 정산)
  holdemArmGraceTimer() {
    const g = this.holdem;
    if (g.graceTimer) { clearTimeout(g.graceTimer); g.graceTimer = null; }
    const at = this.holdemNextGraceAt();
    if (!at) return;
    const ms = Math.max(20, at - Date.now() + 40);
    if (ms > 0x7fffffff) return;
    const self = this;
    g.graceTimer = setTimeout(function () {
      g.graceTimer = null;
      try { self.holdemGraceCheck(Date.now()); } catch (e) {}
      self.holdemArmAlarmSoon();
    }, ms);
  }

  // 유예 시간이 끝난(연결이 끊긴) 사람 자리를 정리하고, 남은 칩(딴 돈 포함)은 서버 미정산 보관함으로 옮깁니다
  holdemGraceCheck(now) {
    const t = now || Date.now();
    let changed = false;
    for (let i = 0; i < HOLDEM_SEATS; i++) {
      const s = this.holdem.seats[i];
      if (!s || s.bot || !s.disconnected) continue;
      if (t - (s.disconnectAt || 0) < HOLDEM_GRACE_MS) continue;
      const stack = Math.max(0, Math.floor(s.stack || 0));
      this.holdemSys('♠️ ' + (s.nick || '이웃') + '님이 연결이 끊긴 채 ' + Math.round(HOLDEM_GRACE_MS / 1000) + '초가 지나 자리를 정리했어요 · 칩 ' + stack + '코인은 지갑으로 돌려드려요');
      this.holdemRemoveSeat(i, true);
      changed = true;
    }
    if (changed) this.holdemBroadcast();
    this.holdemArmGraceTimer();
    return changed;
  }

  // 유예 중인(또는 끊긴) 자리 — 같은 사람이 들어오면 그 자리와 스택을 그대로 되돌려 줍니다
  holdemAdopt(ws, st) {
    if (!st) return -1;
    const g = this.holdem;
    let idx = this.holdemSeatIndex(st.id);
    if (idx < 0) {
      idx = this.holdemFindSeatFor(st);
      if (idx < 0) return -1;
      const seat = g.seats[idx];
      if (!seat) return -1;
      const oldId = seat.id;
      this.holdemRekeyId(oldId, st.id);
      seat.id = st.id;
      seat.cid = st.cid || seat.cid || '';
      seat.uid = this.holdemUid(seat.cid, st.nickname || seat.nick);
      if (st.nickname) seat.nick = st.nickname;
      const was = !!seat.disconnected;
      seat.disconnected = false;
      seat.disconnectAt = 0;
      this.holdemPersistSeats();
      this.holdemArmGraceTimer();
      this.holdemArmAlarmSoon();
      this.holdemBroadcast();
      if (was) this.holdemSys('♠️ ' + (seat.nick || '이웃') + '님이 다시 연결됐어요 · 자리와 칩을 그대로 이어서 해요');
      return idx;
    }
    const seat = g.seats[idx];
    if (seat && seat.disconnected) {
      seat.disconnected = false;
      seat.disconnectAt = 0;
      seat.cid = st.cid || seat.cid || '';
      seat.uid = this.holdemUid(seat.cid, seat.nick);
      this.holdemPersistSeats();
      this.holdemArmGraceTimer();
      this.holdemArmAlarmSoon();
      this.holdemBroadcast();
      this.holdemSys('♠️ ' + (seat.nick || '이웃') + '님이 다시 연결됐어요 · 자리와 칩을 그대로 이어서 해요');
    }
    return idx;
  }

  // WebSocket이 끊겼을 때(화면 꺼짐·다른 앱 전환·네트워크 끊김) — 자리를 바로 지우지 않고 유예 시간 동안 지켜 줍니다
  holdemDisconnect(st) {
    if (!st) return false;
    const g = this.holdem;
    const idx = this.holdemSeatIndex(st.id);
    if (idx < 0) return false;
    const seat = g.seats[idx];
    if (!seat || seat.bot) return false;
    if (!seat.disconnected) {
      seat.disconnected = true;
      seat.disconnectAt = Date.now();
    }
    delete g.ready[seat.id];
    // 판 사이에 끊겼으면 다음 판은 잠시 멈춥니다 (돌아오면 이어서, 안 돌아오면 유예 만료 뒤 정산)
    if (g.phase !== 'playing' && g.nextTimer) { clearTimeout(g.nextTimer); g.nextTimer = null; g.startAt = 0; }
    this.holdemPersistSeats();
    this.holdemArmGraceTimer();
    this.holdemArmAlarmSoon();
    this.holdemBroadcast();
    this.holdemSys('♠️ ' + (seat.nick || '이웃') + '님의 연결이 잠시 끊겼어요 · ' + Math.round(HOLDEM_GRACE_MS / 1000) + '초 안에 돌아오면 자리와 칩을 그대로 이어서 해요');
    return true;
  }

  // 정리된 사람 자리의 남은 칩을 유저별 미정산 보관함에 넣습니다 (여러 번이면 항목이 따로 쌓여 이중 지급 없음)
  holdemAddPending(seat, amount, reason) {
    const n = Math.max(0, Math.floor(Number(amount) || 0));
    if (!n || !seat) return null;
    const nick = seat.nick || '이웃';
    const cid = seat.cid || '';
    const uid = seat.uid || this.holdemUid(cid, nick);
    let rec = this.pendingHoldem[uid];
    if (!rec || typeof rec !== 'object') rec = { nick: nick, cid: cid, at: 0, items: [] };
    if (!Array.isArray(rec.items)) rec.items = [];
    const at = Date.now();
    rec.nick = nick;
    rec.cid = cid || rec.cid || '';
    rec.at = at;
    rec.items.push({
      id: 'hc' + at.toString(36) + Math.random().toString(36).slice(2, 8),
      amount: n, reason: reason || '', at: at
    });
    this.pendingHoldem[uid] = rec;
    this.holdemSavePending();
    return rec;
  }

  holdemSavePending() {
    try { return this.ctx.storage.put(HOLDEM_CASHOUT_KEY, this.pendingHoldem); } catch (e) { return Promise.resolve(); }
  }

  // 이 접속자에게 쌓여 있는 미정산 칸의 열쇠 찾기 — 같은 기기 cid 우선, 기기가 바뀌었으면 같은 닉네임
  holdemPendingFor(st) {
    if (!st) return '';
    const cid = st.cid || '';
    if (cid && this.pendingHoldem['c:' + cid]) return 'c:' + cid;
    const keys = Object.keys(this.pendingHoldem);
    for (let i = 0; i < keys.length; i++) {
      const rec = this.pendingHoldem[keys[i]];
      if (!rec) continue;
      if (cid && rec.cid && rec.cid === cid) return keys[i];
    }
    const nick = st.nickname || '';
    if (nick) {
      for (let i = 0; i < keys.length; i++) {
        const rec = this.pendingHoldem[keys[i]];
        if (rec && rec.nick === nick) return keys[i];
      }
    }
    return '';
  }

  // 미정산 칩을 holdem_cashout 메시지로 보냅니다 — 클라이언트가 받아 지갑에 넣고 ack하면 서버에서 지웁니다
  holdemFlushPending(ws, st) {
    if (!ws || !st || !st.joined) return 0;
    const key = this.holdemPendingFor(st);
    if (!key) return 0;
    const rec = this.pendingHoldem[key];
    if (!rec || !Array.isArray(rec.items)) return 0;
    let n = 0;
    rec.items.forEach(function (it) {
      if (!it || !it.id) return;
      try {
        if (ws.readyState === 1) {
          ws.send(JSON.stringify({ t: 'holdem_cashout', id: it.id, amount: it.amount, reason: it.reason || '' }));
          n++;
        }
      } catch (e) {}
    });
    return n;
  }

  onHoldemCashoutAck(st, msg) {
    const id = String((msg && msg.id) || '');
    if (!id) return;
    let changed = false;
    Object.keys(this.pendingHoldem).forEach(function (k) {
      const rec = this.pendingHoldem[k];
      if (!rec || !Array.isArray(rec.items)) { delete this.pendingHoldem[k]; changed = true; return; }
      const before = rec.items.length;
      rec.items = rec.items.filter(function (it) { return it && it.id !== id; });
      if (rec.items.length !== before) changed = true;
      if (!rec.items.length) { delete this.pendingHoldem[k]; changed = true; }
    }, this);
    if (changed) this.holdemSavePending();
  }

  // 홀덤펍 밖(마을 등 다른 씬)으로 다시 접속한 사람 — 유예 중이던 자리는 바로 정산해 지갑으로 돌려줍니다
  holdemSettleOtherScene(st) {
    if (!st) return false;
    const idx = this.holdemFindSeatFor(st);
    if (idx < 0) return false;
    const seat = this.holdem.seats[idx];
    const stack = Math.max(0, Math.floor((seat && seat.stack) || 0));
    this.holdemSys('♠️ ' + ((seat && seat.nick) || st.nickname || '이웃') + '님이 홀덤펍 밖으로 접속해 테이블 칩 ' + stack + '코인을 지갑으로 정산했어요');
    this.holdemRemoveSeat(idx, true);
    return true;
  }

  holdemSockets() {
    const out = [];
    this.ctx.getWebSockets().forEach(function (w) {
      const s = safeState(w);
      if (!s || !s.joined || s.kicked) return;
      if ((s.scene || 'outside') !== HOLDEM_SCENE) return;
      out.push({ ws: w, st: s });
    });
    return out;
  }

  holdemSeatIndex(id) {
    const seats = this.holdem.seats;
    for (let i = 0; i < seats.length; i++) {
      if (seats[i] && seats[i].id === id) return i;
    }
    return -1;
  }

  holdemNick(id) {
    const idx = this.holdemSeatIndex(id);
    return idx >= 0 ? (this.holdem.seats[idx].nick || '이웃') : '이웃';
  }

  holdemSys(text) {
    this.broadcastScene({ t: 'system', text: text }, HOLDEM_SCENE);
  }

  holdemInfo(id, text, toast) {
    const list = this.holdemSockets();
    for (let i = 0; i < list.length; i++) {
      if (list[i].st.id !== id) continue;
      try {
        if (list[i].ws.readyState === 1) {
          list[i].ws.send(JSON.stringify({ t: 'holdem_info', text: text, toast: !!toast }));
        }
      } catch (e) {}
      return;
    }
  }

  // 내 화면에 맞춘 테이블 상태 한 장 — 다른 사람 카드는 쇼다운 전까지 비워 보냅니다.
  holdemStateFor(st) {
    const g = this.holdem;
    const myIdx = this.holdemSeatIndex(st.id);
    const me = myIdx >= 0 ? g.seats[myIdx] : null;
    const myId = me ? me.id : '';
    const seats = g.seats.map(function (s, i) {
      if (!s) return null;
      const show = !!g.reveal[s.id] || s.id === st.id;
      return {
        seat: i,
        id: s.id,
        nick: s.nick,
        bot: !!s.bot,
        avatar: s.avatar | 0,
        stack: s.stack,
        bet: g.bets[s.id] || 0,
        folded: !!g.folded[s.id],
        allin: !!g.allin[s.id],
        inHand: g.inHand.indexOf(s.id) !== -1,
        waiting: !!g.waitNext[s.id],
        ready: !!s.bot || !!g.ready[s.id],
        turn: g.phase === 'playing' && g.turn === i,
        dealer: g.dealer === i,
        sb: g.sbSeat === i,
        bb: g.bbSeat === i,
        acted: !!g.acted[s.id],
        last: g.lastAction[s.id] || '',
        disconnected: !!s.disconnected,
        cards: show ? (g.cards[s.id] || []) : null
      };
    }, this);
    const need = me ? Math.max(0, g.maxBet - (g.bets[myId] || 0)) : 0;
    const callAmount = me ? Math.min(need, me.stack) : 0;
    const maxTo = me ? (g.bets[myId] || 0) + me.stack : 0;
    const minRaiseTo = me ? Math.min(maxTo, g.maxBet + Math.max(g.lastRaise, HOLDEM_BB)) : 0;
    const myTurn = !!(me && g.phase === 'playing' && g.turn === myIdx && !g.folded[myId] && !g.allin[myId]);
    let handName = '';
    if (me && (g.cards[myId] || []).length === 2 && g.board.length >= 3) {
      const best = holdemBest((g.cards[myId] || []).concat(g.board));
      handName = best.cat > 0 ? best.name : '';
    }
    return {
      t: 'holdem_state',
      phase: g.phase,
      street: g.street,
      handNo: g.handNo,
      board: g.board.slice(),
      pot: g.pot,
      seats: seats,
      you: {
        seated: !!me,
        seat: myIdx,
        cards: me ? (g.cards[myId] || []) : [],
        stack: me ? me.stack : 0,
        bet: me ? (g.bets[myId] || 0) : 0,
        folded: !!(me && g.folded[myId]),
        allin: !!(me && g.allin[myId]),
        waiting: !!(me && g.waitNext[myId]),
        ready: !!(me && (me.bot || g.ready[myId])),
        inHand: !!(me && g.inHand.indexOf(myId) !== -1),
        myTurn: myTurn,
        canCheck: myTurn && need === 0,
        callAmount: callAmount,
        need: need,
        minRaiseTo: minRaiseTo,
        maxRaiseTo: maxTo,
        handName: handName
      },
      deadline: g.deadline,
      startAt: g.startAt || 0,
      sb: HOLDEM_SB,
      bb: HOLDEM_BB,
      result: g.result
    };
  }

  holdemSendState(ws, st) {
    try {
      if (ws && ws.readyState === 1) ws.send(JSON.stringify(this.holdemStateFor(st)));
    } catch (e) {}
  }

  holdemBroadcast() {
    const self = this;
    this.holdemSockets().forEach(function (x) {
      try {
        if (x.ws.readyState === 1) x.ws.send(JSON.stringify(self.holdemStateFor(x.st)));
      } catch (e) {}
    });
  }

  // 테이블을 처음부터 다시 (사람이 모두 나갔을 때)
  holdemReset() {
    const g = this.holdem;
    if (g.turnTimer) clearTimeout(g.turnTimer);
    if (g.nextTimer) clearTimeout(g.nextTimer);
    if (g.graceTimer) clearTimeout(g.graceTimer);
    this.holdem = this.holdemEmpty();
    this.holdemPersistSeats();
    this.holdemArmAlarmSoon();
    this.holdemBroadcast();
  }

  // 홀덤펍에 들어오거나 다시 붙으면 — 같은 사람의 유예 자리를 이어받고 최신 상태를 보냅니다
  holdemEnter(ws, st) {
    this.holdemGraceCheck(Date.now());
    this.holdemAdopt(ws, st);
    this.holdemSendState(ws, st);
  }

  // 테이블을 떠난 사람(장면 이동) — 자리를 비우고 되찾지 않은 남은 칩은 서버 미정산으로 옮깁니다
  holdemLeave(st) {
    const idx = this.holdemSeatIndex(st.id);
    if (idx < 0) return;
    this.holdemRemoveSeat(idx, false);
  }

  holdemRemoveSeat(idx, quiet) {
    const g = this.holdem;
    const seat = g.seats[idx];
    if (!seat) return;
    const id = seat.id;
    g.seats[idx] = null;
    delete g.waitNext[id];
    delete g.ready[id];
    // ♠️ 사람 자리면 남은 칩(딴 돈 포함)을 서버 미정산 보관함으로 — 잃지 않고 다음 접속 때 정확히 한 번 돌려줍니다
    if (!seat.bot && (seat.stack || 0) > 0) this.holdemAddPending(seat, seat.stack, 'seat-removed');
    const playing = g.phase === 'playing';
    if (playing && g.inHand.indexOf(id) !== -1 && !g.folded[id]) {
      g.folded[id] = true;
      g.lastAction[id] = '나감';
      if (!quiet) this.holdemSys(seat.nick + '님이 테이블을 떠났어요');
    }
    // 남은 사람이 아무도 없으면 봇도 함께 정리합니다
    const humans = g.seats.filter(function (s) { return s && !s.bot; }).length;
    this.holdemArmGraceTimer();
    this.holdemArmAlarmSoon();
    if (humans === 0) { this.holdemReset(); return; }
    this.holdemPersistSeats();
    this.holdemAfterChange();
  }

  // 자리·인원이 바뀐 직후 판을 이어 갈지 봅니다
  holdemAfterChange() {
    const g = this.holdem;
    // 사람이 한 명도 없으면 AI끼리 판을 돌리지 않고 테이블을 정리합니다
    if (!g.seats.some(function (s) { return s && !s.bot; })) { this.holdemReset(); return; }
    if (g.phase !== 'playing') {
      this.holdemMaybeStart(HOLDEM_READY_MS);
      this.holdemBroadcast();
      return;
    }
    const live = g.inHand.filter(id => !g.folded[id] && this.holdemSeatIndex(id) >= 0);
    if (live.length <= 1) return this.holdemFinishByFold();
    const actor = g.turn >= 0 ? g.seats[g.turn] : null;
    if (!actor || g.inHand.indexOf(actor.id) === -1 || g.folded[actor.id] || g.allin[actor.id]) {
      return this.holdemAdvanceTurn();
    }
    if (this.holdemRoundDone()) return this.holdemEndStreet();
    this.holdemBroadcast();
  }

  /* ---------- 앉기 · 봇 · 시작 ---------- */

  onHoldemSit(ws, st, msg) {
    if (!st.joined) return;
    if ((st.scene || 'outside') !== HOLDEM_SCENE) return;
    const g = this.holdem;
    if (this.holdemSeatIndex(st.id) >= 0) return;
    // 유예 중인 내 자리가 이미 있으면 새로 앉지 않고 그 자리·스택을 그대로 이어받습니다 (이중 차감 방지)
    if (this.holdemFindSeatFor(st) >= 0) {
      this.holdemAdopt(ws, st);
      this.holdemBroadcast();
      return;
    }
    let buyin = Math.round(Number(msg && msg.buyin) || 0);
    if (!isFinite(buyin)) return;
    buyin = Math.max(HOLDEM_MIN_BUYIN, Math.min(HOLDEM_MAX_BUYIN, buyin));
    let idx = -1;
    for (let i = 0; i < HOLDEM_SEATS; i++) { if (!g.seats[i]) { idx = i; break; } }
    // 사람이 앉을 자리가 없으면 마지막 AI 봇에게 자리를 양보하게 합니다 (진짜 사람이 먼저)
    if (idx < 0) {
      for (let i = HOLDEM_SEATS - 1; i >= 0; i--) {
        if (g.seats[i] && g.seats[i].bot) { idx = i; break; }
      }
      if (idx >= 0) {
        const bot = g.seats[idx];
        const botNick = bot.nick;
        // 판이 진행 중이면 그 봇은 폴드한 것으로 치고 자리를 비켜 줍니다 (칩은 팟에 남습니다)
        if (g.phase === 'playing' && g.inHand.indexOf(bot.id) !== -1) {
          g.folded[bot.id] = true;
          g.lastAction[bot.id] = '나감';
        }
        g.seats[idx] = null;
        this.holdemSys(botNick + ' 봇이 자리를 비켜 줬어요');
      }
    }
    if (idx < 0) {
      this.holdemInfo(st.id, '테이블이 가득 찼어요 · 자리가 나면 앉을 수 있어요', true);
      this.holdemSendState(ws, st);
      return;
    }
    g.seats[idx] = { id: st.id, uid: this.holdemUid(st.cid, st.nickname), cid: st.cid || '', nick: st.nickname || '이웃', bot: false, avatar: st.avatar | 0, stack: buyin, disconnected: false, disconnectAt: 0 };
    this.holdemPersistSeats();
    if (g.phase === 'playing') {
      // 판이 진행 중에 앉았으면 이번 판은 관전하고 다음 판부터 준비할 수 있습니다
      g.waitNext[st.id] = true;
      delete g.ready[st.id];
    }
    this.sendTo(ws, { t: 'holdem_seated', seat: idx, buyin: buyin, stack: buyin });
    this.holdemSys((st.nickname || '이웃') + '님이 ' + buyin + '코인을 들고 ' + (idx + 1) + '번 자리에 앉았어요');
    if (g.phase === 'playing') {
      // 봇이 비켜 준 자리가 지금 차례였다면 판을 이어 갑니다
      this.holdemAfterChange();
      return;
    }
    this.holdemBroadcast();
    this.holdemMaybeStart(HOLDEM_READY_MS);
  }

  onHoldemStand(ws, st) {
    if (!st.joined) return;
    const idx = this.holdemSeatIndex(st.id);
    if (idx < 0) { this.holdemSendState(ws, st); this.holdemFlushPending(ws, st); return; }
    const seat = this.holdem.seats[idx];
    if (seat) this.holdemSys(seat.nick + '님이 자리에서 일어났어요');
    this.holdemRemoveSeat(idx, true);
    // 남은 칩은 서버가 holdem_cashout으로 정확히 돌려줍니다
    this.holdemFlushPending(ws, st);
  }

  // ✅ 준비 / ↩ 준비 취소 — 앉은 사람이 모두 준비해야 판이 시작됩니다
  onHoldemReady(ws, st, msg) {
    if (!st.joined) return;
    if ((st.scene || 'outside') !== HOLDEM_SCENE) return;
    const g = this.holdem;
    const idx = this.holdemSeatIndex(st.id);
    if (idx < 0) { this.holdemInfo(st.id, '먼저 테이블에 앉아 주세요', true); return; }
    const seat = g.seats[idx];
    if (!seat || seat.bot) return;
    if (seat.stack <= 0) { this.holdemInfo(st.id, '칩을 다시 산 뒤에 준비할 수 있어요', true); return; }
    const want = msg && typeof msg.ready === 'boolean' ? msg.ready : !g.ready[st.id];
    if (want) g.ready[st.id] = true; else delete g.ready[st.id];
    this.holdemSys(seat.nick + '님 ' + (want ? '준비 완료 ✅' : '준비를 취소했어요'));
    this.holdemBroadcast();
    this.holdemMaybeStart(HOLDEM_READY_MS);
  }

  // 버튼으로 AI 봇 부르기 — n이 음수면 그만큼 봇을 내보냅니다
  // 사람이 자리에 앉아 혼자 즐길 때만 부를 수 있습니다 (관전자는 부를 수 없고, AI끼리만 하는 판도 막습니다)
  onHoldemBots(ws, st, msg) {
    if (!st.joined) return;
    if ((st.scene || 'outside') !== HOLDEM_SCENE) return;
    const g = this.holdem;
    const myIdx = this.holdemSeatIndex(st.id);
    const me = myIdx >= 0 ? g.seats[myIdx] : null;
    const raw = Math.round(Number(msg && msg.n) || 0);
    if (raw < 0) {
      if (!me) { this.holdemSendState(ws, st); return; }
      const want = Math.min(5, -raw);
      let removed = 0;
      // 뒤쪽 자리의 봇부터 조용히 나갑니다
      for (let i = HOLDEM_SEATS - 1; i >= 0 && removed < want; i--) {
        const s = g.seats[i];
        if (!s || !s.bot) continue;
        if (g.phase === 'playing' && g.inHand.indexOf(s.id) !== -1 && !g.folded[s.id]) {
          g.folded[s.id] = true;
          g.lastAction[s.id] = '나감';
        }
        delete g.ready[s.id];
        g.seats[i] = null;
        removed++;
      }
      if (!removed) { this.holdemInfo(st.id, '테이블에 AI 봇이 없어요', true); return; }
      this.holdemSys('AI 봇 ' + removed + '명이 테이블에서 나갔어요');
      if (g.phase === 'playing') this.holdemAfterChange();
      else { this.holdemBroadcast(); this.holdemMaybeStart(HOLDEM_READY_MS); }
      return;
    }
    const want = Math.max(1, Math.min(5, raw || 5));
    if (!me) {
      this.holdemInfo(st.id, '먼저 테이블에 앉아야 AI 봇을 부를 수 있어요', true);
      return;
    }
    const humans = g.seats.filter(function (s) { return s && !s.bot; });
    if (humans.length > 1) {
      this.holdemInfo(st.id, '이미 함께하는 사람이 있어요 · 사람끼리 즐겨 주세요', true);
      return;
    }
    let added = 0;
    for (let i = 0; i < HOLDEM_SEATS && added < want; i++) {
      if (g.seats[i]) continue;
      this.holdemAddBot(i);
      added++;
    }
    if (!added) {
      this.holdemInfo(st.id, '빈자리가 없어요 (6/6)', true);
      return;
    }
    this.holdemSys('AI 봇 ' + added + '명이 함께 앉았어요');
    this.holdemBroadcast();
    this.holdemMaybeStart(HOLDEM_READY_MS);
  }

  holdemAddBot(idx) {
    const g = this.holdem;
    const used = g.seats.filter(Boolean).map(function (s) { return s.nick; });
    const pick = HOLDEM_BOT_NAMES.filter(function (b) { return used.indexOf(b.nick) === -1; })[0] || HOLDEM_BOT_NAMES[0];
    const id = 'bot_' + (++g.botSeq) + '_' + Math.floor(Math.random() * 999);
    g.seats[idx] = { id: id, nick: pick.nick, bot: true, avatar: pick.avatar, stack: HOLDEM_BOT_STACK };
  }

  // [▶ 시작] — 혼자서 AI 봇과 바로 시작할 때 쓰는 버튼
  onHoldemStart(ws, st) {
    if (!st.joined) return;
    if ((st.scene || 'outside') !== HOLDEM_SCENE) return;
    const g = this.holdem;
    if (g.phase === 'playing') return;
    const idx = this.holdemSeatIndex(st.id);
    if (idx < 0) { this.holdemInfo(st.id, '먼저 테이블에 앉아 주세요', true); return; }
    const seat = g.seats[idx];
    if (!seat || seat.stack <= 0) { this.holdemInfo(st.id, '칩을 산 뒤에 시작할 수 있어요', true); return; }
    // [▶ 시작]은 곧 내 준비를 완료하고 바로 첫 카드를 돌리겠다는 뜻입니다
    g.ready[st.id] = true;
    const parts = g.seats.filter(function (s) { return s && s.stack > 0; });
    if (parts.length < 2) {
      this.holdemBroadcast();
      this.holdemInfo(st.id, '혼자서는 시작할 수 없어요 · [🤖 봇 +1]로 상대를 불러 주세요', true);
      return;
    }
    this.holdemBroadcast();
    this.holdemMaybeStart(600);
  }

  // 칩을 모두 잃은 뒤 다시 사기 — 새로 산 칩은 다음 판부터 쓸 수 있습니다
  onHoldemRebuy(ws, st, msg) {
    if (!st.joined) return;
    if ((st.scene || 'outside') !== HOLDEM_SCENE) return;
    const idx = this.holdemSeatIndex(st.id);
    if (idx < 0) { this.holdemInfo(st.id, '먼저 테이블에 앉아 주세요', true); return; }
    const seat = this.holdem.seats[idx];
    if (!seat) return;
    if (seat.stack > 0) { this.holdemInfo(st.id, '아직 칩이 남아 있어요', true); return; }
    let buyin = Math.round(Number(msg && msg.buyin) || 0);
    if (!isFinite(buyin)) return;
    buyin = Math.max(HOLDEM_MIN_BUYIN, Math.min(HOLDEM_MAX_BUYIN, buyin));
    seat.stack = buyin;
    this.holdemPersistSeats();
    this.sendTo(ws, { t: 'holdem_rebuy_ok', buyin: buyin, stack: buyin });
    this.holdemSys(seat.nick + '님이 ' + buyin + '코인으로 칩을 다시 샀어요');
    this.holdemBroadcast();
  }

  // 앉은 사람·봇의 준비가 모두 끝났는지 — 봇은 늘 준비된 것으로 봅니다
  holdemAllReady() {
    const g = this.holdem;
    const parts = g.seats.filter(function (s) { return s && s.stack > 0; });
    if (parts.length < 2) return false;
    const humans = parts.filter(function (s) { return !s.bot; });
    if (!humans.length) return false;
    // 연결이 끊겨 유예 중인 사람이 있으면 돌아올 때까지 다음 판은 잠시 멈춥니다 (칩이 블라인드로 빠지지 않게)
    if (humans.some(function (s) { return !!s.disconnected; })) return false;
    return humans.every(function (s) { return !!g.ready[s.id]; });
  }

  // 준비가 모두 끝나면 잠시 뒤 첫 카드를 돌립니다. 조건이 깨지면 예약을 취소합니다.
  holdemMaybeStart(delay) {
    const g = this.holdem;
    if (g.phase === 'playing') return;
    if (!this.holdemAllReady()) {
      if (g.nextTimer) { clearTimeout(g.nextTimer); g.nextTimer = null; }
      if (g.startAt) { g.startAt = 0; this.holdemBroadcast(); }
      return;
    }
    const ms = Math.max(400, Number(delay) || HOLDEM_READY_MS);
    if (g.nextTimer) { clearTimeout(g.nextTimer); g.nextTimer = null; }
    g.startAt = Date.now() + ms;
    const self = this;
    this.holdemBroadcast();
    g.nextTimer = setTimeout(function () {
      g.nextTimer = null;
      g.startAt = 0;
      if (self.holdem.phase === 'playing') return;
      if (!self.holdemAllReady()) { self.holdemBroadcast(); return; }
      self.holdemDeal();
    }, ms);
  }

  /* ---------- 한 판 진행 ---------- */

  holdemNextSeatFrom(from, list) {
    for (let k = 1; k <= HOLDEM_SEATS; k++) {
      const i = (((from + k) % HOLDEM_SEATS) + HOLDEM_SEATS) % HOLDEM_SEATS;
      if (list.indexOf(i) !== -1) return i;
    }
    return -1;
  }

  holdemDeal() {
    const g = this.holdem;
    if (g.turnTimer) { clearTimeout(g.turnTimer); g.turnTimer = null; }
    if (g.nextTimer) { clearTimeout(g.nextTimer); g.nextTimer = null; }
    // 사람 유저가 한 명도 없으면 카드를 돌리지 않습니다 (AI끼리 게임 금지)
    if (!g.seats.some(function (s) { return s && !s.bot; })) { this.holdemReset(); return; }
    // 연결이 끊긴 사람이 있으면 다음 판을 미룹니다 (유예 중 자동으로 블라인드를 잃지 않게)
    if (g.seats.some(function (s) { return s && !s.bot && s.disconnected; })) { g.phase = 'idle'; this.holdemBroadcast(); return; }
    const participants = [];
    g.seats.forEach(function (s, i) { if (s && s.stack > 0) participants.push(i); });
    if (participants.length < 2) {
      g.phase = 'idle';
      this.holdemBroadcast();
      return;
    }
    g.phase = 'playing';
    g.handNo += 1;
    g.startAt = 0;
    g.street = 'preflop';
    g.board = [];
    g.pot = 0;
    g.bets = {}; g.total = {}; g.folded = {}; g.allin = {}; g.acted = {};
    g.lastAction = {}; g.reveal = {}; g.cards = {};
    g.result = null;
    g.waitNext = {};
    g.inHand = participants.map(function (i) { return g.seats[i].id; });
    g.inHand.forEach(function (id) { g.bets[id] = 0; g.total[id] = 0; });
    g.deck = holdemNewDeck();
    g.maxBet = 0;
    g.lastRaise = HOLDEM_BB;
    g.dealer = this.holdemNextSeatFrom(g.dealer, participants);
    g.inHand.forEach(function (id) { g.cards[id] = [g.deck.pop(), g.deck.pop()]; });
    g.sbSeat = this.holdemNextSeatFrom(g.dealer, participants);
    g.bbSeat = this.holdemNextSeatFrom(g.sbSeat, participants);
    this.holdemPostBlind(g.sbSeat, HOLDEM_SB, 'SB');
    this.holdemPostBlind(g.bbSeat, HOLDEM_BB, 'BB');
    g.turn = g.bbSeat;
    g.deadline = 0;
    this.holdemPersistSeats();
    this.holdemBroadcast();
    this.holdemAdvanceTurn();
  }

  holdemPostBlind(idx, amount, tag) {
    const g = this.holdem;
    const seat = g.seats[idx];
    if (!seat) return;
    const id = seat.id;
    const pay = Math.min(amount, seat.stack);
    seat.stack -= pay;
    g.bets[id] = (g.bets[id] || 0) + pay;
    g.total[id] = (g.total[id] || 0) + pay;
    g.pot += pay;
    if (seat.stack <= 0) g.allin[id] = true;
    if (pay > g.maxBet) g.maxBet = pay;
    // 블라인드는 SB·BB 표식으로 보여 주고, 마지막 행동 문구는 비워 옆에 중복되지 않게 합니다
  }

  // 이번 라운드에 약속한 만큼(mmaxBet)까지 칩을 냅니다
  holdemPayChips(id, to) {
    const g = this.holdem;
    const idx = this.holdemSeatIndex(id);
    if (idx < 0) return 0;
    const seat = g.seats[idx];
    const bets = g.bets[id] || 0;
    const target = Math.max(bets, Math.min(bets + seat.stack, Math.round(to)));
    const pay = target - bets;
    seat.stack -= pay;
    g.bets[id] = target;
    g.total[id] = (g.total[id] || 0) + pay;
    g.pot += pay;
    if (seat.stack <= 0) g.allin[id] = true;
    if (target > g.maxBet) {
      const inc = target - g.maxBet;
      if (inc >= g.lastRaise) g.lastRaise = inc;
      g.maxBet = target;
    }
    return pay;
  }

  holdemRoundDone() {
    const g = this.holdem;
    const live = g.inHand.filter(function (id) { return !g.folded[id] && this.holdemSeatIndex(id) >= 0; }, this);
    if (live.length <= 1) return true;
    return live.every(function (id) {
      return !!g.allin[id] || (!!g.acted[id] && (g.bets[id] || 0) >= g.maxBet);
    });
  }

  holdemAdvanceTurn() {
    const g = this.holdem;
    if (g.phase !== 'playing') return;
    const live = g.inHand.filter(function (id) { return !g.folded[id] && this.holdemSeatIndex(id) >= 0; }, this);
    if (live.length <= 1) return this.holdemFinishByFold();
    if (this.holdemRoundDone()) return this.holdemEndStreet();
    let i = g.turn < 0 ? g.dealer : g.turn;
    for (let k = 0; k < HOLDEM_SEATS * 2; k++) {
      i = (i + 1) % HOLDEM_SEATS;
      const s = g.seats[i];
      if (!s) continue;
      if (g.inHand.indexOf(s.id) === -1) continue;
      if (g.folded[s.id] || g.allin[s.id]) continue;
      if (g.acted[s.id] && (g.bets[s.id] || 0) >= g.maxBet) continue;
      g.turn = i;
      return this.holdemBeginTurn();
    }
    return this.holdemEndStreet();
  }

  holdemBeginTurn() {
    const g = this.holdem;
    const seat = g.seats[g.turn];
    if (!seat) return this.holdemAdvanceTurn();
    const id = seat.id;
    g.deadline = Date.now() + HOLDEM_TURN_MS;
    if (g.turnTimer) { clearTimeout(g.turnTimer); g.turnTimer = null; }
    const self = this;
    g.turnTimer = setTimeout(function () {
      g.turnTimer = null;
      if (self.holdem.phase !== 'playing') return;
      const cur = self.holdem.seats[self.holdem.turn];
      if (!cur || cur.id !== id) return;
      const need = Math.max(0, self.holdem.maxBet - (self.holdem.bets[id] || 0));
      self.holdemApplyAction(id, need > 0 ? 'fold' : 'check', 0, true);
    }, HOLDEM_TURN_MS + 150);
    this.holdemBroadcast();
    if (seat.bot) {
      const delay = 700 + Math.random() * 1500;
      setTimeout(function () { self.holdemBotMove(id); }, delay);
    }
  }

  onHoldemAct(ws, st, msg) {
    if (!st.joined) return;
    const g = this.holdem;
    if (g.phase !== 'playing') return;
    const idx = this.holdemSeatIndex(st.id);
    if (idx < 0 || g.turn !== idx) return;
    const action = String((msg && msg.action) || '');
    if (['check', 'call', 'raise', 'allin', 'fold'].indexOf(action) === -1) return;
    this.holdemApplyAction(st.id, action, Number(msg.amount) || 0, false);
  }

  holdemApplyAction(id, action, amount, auto) {
    const g = this.holdem;
    if (g.phase !== 'playing') return;
    const idx = this.holdemSeatIndex(id);
    if (idx < 0) return;
    if (g.turn !== idx) return;
    const seat = g.seats[idx];
    if (!seat) return;
    if (g.inHand.indexOf(id) === -1 || g.folded[id] || g.allin[id]) return;
    const bets = g.bets[id] || 0;
    const need = Math.max(0, g.maxBet - bets);
    const maxTo = bets + seat.stack;
    let label = '';

    if (action === 'fold') {
      g.folded[id] = true;
      label = '폴드';
    } else if (action === 'check' || (action === 'call' && need === 0)) {
      label = '체크';
    } else if (action === 'call') {
      const pay = this.holdemPayChips(id, g.maxBet);
      label = (seat.stack <= 0) ? '올인' : (pay > 0 ? '콜 ' + pay : '체크');
    } else {
      let to = action === 'allin' ? maxTo : Math.round(amount);
      if (!isFinite(to) || to <= 0) to = maxTo;
      const minTo = Math.min(maxTo, g.maxBet + Math.max(g.lastRaise, HOLDEM_BB));
      if (to < minTo) to = minTo;          // 최소 레이즈보다 작으면 끌어올립니다
      to = Math.min(maxTo, to);
      const before = g.maxBet;
      this.holdemPayChips(id, to);
      if (seat.stack <= 0) label = '올인';
      else if (g.bets[id] > before) label = '레이즈 ' + g.bets[id];
      else label = '콜 ' + (g.bets[id] - bets);
    }
    g.acted[id] = true;
    g.lastAction[id] = auto ? (label + ' ⏱') : label;
    this.holdemPersistSeats();
    this.holdemAdvanceTurn();
  }

  holdemEndStreet() {
    const g = this.holdem;
    if (g.turnTimer) { clearTimeout(g.turnTimer); g.turnTimer = null; }
    g.deadline = 0;
    const live = g.inHand.filter(function (id) { return !g.folded[id]; }, this);
    if (live.length <= 1) return this.holdemFinishByFold();
    const canBet = live.filter(function (id) { return !g.allin[id]; }, this);
    if (g.street === 'river' || canBet.length <= 1) return this.holdemRunOut();
    if (g.street === 'preflop') return this.holdemStartStreet('flop');
    if (g.street === 'flop') return this.holdemStartStreet('turn');
    return this.holdemStartStreet('river');
  }

  holdemDealBoard(n) {
    const g = this.holdem;
    // 탈락한 카드는 건너뜁니다 (실제 홀덤처럼 한 장씩 태움)
    for (let i = 0; i < n; i++) {
      g.deck.pop();
      g.board.push(g.deck.pop());
    }
  }

  holdemStartStreet(street) {
    const g = this.holdem;
    g.street = street;
    g.bets = {};
    g.acted = {};
    g.lastAction = {};
    g.maxBet = 0;
    g.lastRaise = HOLDEM_BB;
    g.inHand.forEach(function (id) { g.bets[id] = 0; });
    if (street === 'flop') this.holdemDealBoard(3);
    else this.holdemDealBoard(1);
    const live = g.inHand.filter(function (id) { return !g.folded[id] && !g.allin[id]; }, this);
    if (live.length <= 1) return this.holdemRunOut();
    g.turn = g.dealer;
    this.holdemBroadcast();
    this.holdemAdvanceTurn();
  }

  holdemRunOut() {
    const g = this.holdem;
    if (g.turnTimer) { clearTimeout(g.turnTimer); g.turnTimer = null; }
    while (g.board.length < 5) {
      g.board.push(g.deck.pop());
    }
    this.holdemShowdown();
  }

  holdemFinishByFold() {
    const g = this.holdem;
    if (g.turnTimer) { clearTimeout(g.turnTimer); g.turnTimer = null; }
    g.deadline = 0;
    const live = g.inHand.filter(function (id) { return !g.folded[id] && this.holdemSeatIndex(id) >= 0; }, this);
    const id = live[0];
    if (!id) return this.holdemAfterHand();
    const idx = this.holdemSeatIndex(id);
    const seat = g.seats[idx];
    const amount = g.pot;
    if (seat) seat.stack += amount;
    g.street = 'showdown';
    // 🎮 한 판에 한 번만 세도록 판마다 다른 열쇠(handId)를 함께 보냅니다 — game.js가 이 값으로 중복을 걸러 냅니다
    const at = Date.now();
    g.result = {
      handId: 'h' + g.handNo + '-' + at,
      at: at,
      board: g.board.slice(),
      pot: amount,
      fold: true,
      winners: [{ id: id, nick: seat ? seat.nick : '이웃', amount: amount, hand: '다른 사람 모두 폴드', cards: g.cards[id] || [] }],
      showdown: []
    };
    g.pot = 0;
    this.holdemSys('♠️ ' + (seat ? seat.nick : '이웃') + '님이 팟 ' + amount + '코인을 가져갔어요');
    this.holdemAfterHand();
  }

  holdemShowdown() {
    const g = this.holdem;
    if (g.turnTimer) { clearTimeout(g.turnTimer); g.turnTimer = null; }
    g.deadline = 0;
    g.street = 'showdown';
    const live = g.inHand.filter(function (id) { return !g.folded[id] && this.holdemSeatIndex(id) >= 0; }, this);
    const contributions = {};
    g.inHand.forEach(function (id) { contributions[id] = g.total[id] || 0; });
    const evals = {};
    live.forEach(function (id) {
      g.reveal[id] = true;
      evals[id] = holdemBest((g.cards[id] || []).concat(g.board));
    });
    const levels = Array.from(new Set(Object.keys(contributions).map(function (k) { return contributions[k]; }).filter(function (v) { return v > 0; }))).sort(function (a, b) { return a - b; });
    const wins = {};
    let prev = 0;
    const totalPot = g.pot;
    levels.forEach(function (lv) {
      let pot = 0;
      Object.keys(contributions).forEach(function (id) {
        pot += Math.max(0, Math.min(contributions[id], lv) - Math.min(contributions[id], prev));
      });
      const eligible = live.filter(function (id) { return (contributions[id] || 0) >= lv; });
      if (pot > 0 && eligible.length) {
        let best = -1;
        eligible.forEach(function (id) { best = Math.max(best, evals[id].score); });
        const winners = eligible.filter(function (id) { return evals[id].score === best; });
        const share = Math.floor(pot / winners.length);
        const rest = pot - share * winners.length;
        winners.forEach(function (id, i) {
          wins[id] = (wins[id] || 0) + share + (i === 0 ? rest : 0);
        });
      }
      prev = lv;
    });
    Object.keys(wins).forEach(function (id) {
      const idx = this.holdemSeatIndex(id);
      if (idx >= 0) g.seats[idx].stack += wins[id];
    }, this);
    g.pot = 0;
    const winnerList = Object.keys(wins).map(function (id) {
      return {
        id: id, nick: this.holdemNick(id), amount: wins[id],
        hand: evals[id] ? evals[id].name : '',
        cards: g.cards[id] || []
      };
    }, this).sort(function (a, b) { return b.amount - a.amount; });
    g.result = {
      handId: 'h' + g.handNo + '-' + Date.now(),
      at: Date.now(),
      board: g.board.slice(),
      pot: totalPot,
      fold: false,
      winners: winnerList,
      showdown: live.map(function (id) {
        return {
          id: id, nick: this.holdemNick(id), cards: g.cards[id] || [],
          hand: evals[id] ? evals[id].name : '', best: evals[id] ? evals[id].best : []
        };
      }, this)
    };
    winnerList.forEach(function (w) {
      this.holdemSys('♠️ ' + w.nick + '님이 팟 ' + w.amount + '코인을 가져갔어요' + (w.hand ? ' · ' + w.hand : ''));
    }, this);
    this.holdemAfterHand();
  }

  holdemAfterHand() {
    const g = this.holdem;
    g.phase = 'settled';
    g.turn = -1;
    g.deadline = 0;
    g.acted = {};
    // 봇은 칩이 거의 없으면 다음 판 전에 다시 채웁니다
    g.seats.forEach(function (s) {
      if (s && s.bot && s.stack < HOLDEM_BB * 4) s.stack = HOLDEM_BOT_STACK;
    });
    this.holdemPersistSeats();
    this.holdemBroadcast();
    this.holdemMaybeStart(HOLDEM_NEXT_MS);
  }

  /* ---------- AI 봇 ---------- */

  holdemBotMove(id) {
    const g = this.holdem;
    if (g.phase !== 'playing') return;
    const idx = this.holdemSeatIndex(id);
    if (idx < 0 || g.turn !== idx) return;
    const seat = g.seats[idx];
    if (!seat || !seat.bot) return;
    const pick = this.holdemBotChoose(idx);
    this.holdemApplyAction(id, pick.action, pick.amount, false);
  }

  // 봇의 판단 — 패의 강도와 팟 오즈를 아주 단순하게 흉내 냅니다
  holdemBotChoose(idx) {
    const g = this.holdem;
    const seat = g.seats[idx];
    const id = seat.id;
    const hole = g.cards[id] || [];
    const need = Math.max(0, g.maxBet - (g.bets[id] || 0));
    const stack = seat.stack;
    const pot = Math.max(g.pot, HOLDEM_BB);
    const all = hole.concat(g.board);
    let strength;
    if (g.street === 'preflop') {
      const r1 = holdemRankOf(hole[0]), r2 = holdemRankOf(hole[1]);
      const hi = Math.max(r1, r2), lo = Math.min(r1, r2);
      const suited = !!(hole[0] && hole[1] && hole[0][1] === hole[1][1]);
      if (r1 && r1 === r2) strength = 0.45 + hi / 30;
      else if (hi >= 13) strength = 0.40 + lo / 90 + (suited ? 0.05 : 0);
      else if (hi >= 11) strength = 0.32 + lo / 120 + (suited ? 0.05 : 0);
      else if (hi - lo === 1 && hi >= 8) strength = 0.30 + (suited ? 0.06 : 0);
      else strength = 0.14 + hi / 70 + (suited ? 0.05 : 0);
      strength += (Math.random() - 0.5) * 0.1;
    } else {
      const best = holdemBest(all);
      const base = { 1: 0.10, 2: 0.34, 3: 0.56, 4: 0.70, 5: 0.80, 6: 0.86, 7: 0.92, 8: 0.97, 9: 1 }[best.cat] || 0.1;
      strength = base + (Math.random() - 0.5) * 0.14;
    }
    strength = Math.max(0, Math.min(1, strength));

    const raiseTo = function (frac) {
      const target = g.maxBet + Math.max(HOLDEM_BB, Math.round((pot * frac) / 10) * 10);
      return Math.min(g.bets[id] + stack, target);
    };
    if (strength > 0.86) {
      if (stack <= HOLDEM_BB * 4) return { action: 'allin', amount: 0 };
      return { action: 'raise', amount: raiseTo(0.8) };
    }
    if (strength > 0.62) {
      if (need === 0) {
        return Math.random() < 0.55 ? { action: 'raise', amount: raiseTo(0.55) } : { action: 'check' };
      }
      if (need <= stack * 0.5) return { action: 'call' };
      return { action: 'fold' };
    }
    if (strength > 0.38) {
      if (need === 0) return Math.random() < 0.18 ? { action: 'raise', amount: raiseTo(0.4) } : { action: 'check' };
      if (need <= Math.max(HOLDEM_BB * 2, pot * 0.35)) return { action: 'call' };
      return { action: 'fold' };
    }
    if (need === 0) {
      return Math.random() < 0.1 ? { action: 'raise', amount: raiseTo(0.5) } : { action: 'check' };
    }
    if (need <= HOLDEM_BB && Math.random() < 0.35) return { action: 'call' };
    return { action: 'fold' };
  }

  /* ------------------------------ 도우미 ------------------------------ */

  // 같은 사람이 새로 들어오면 남아 있던 옛 소켓을 4000으로 닫습니다.
  // 클라이언트는 4000을 받으면 재연결을 멈추므로 두 창이 서로를 밀어내는 일이 없습니다.
  dropDuplicates(ws, nickname, cid) {
    const self = this;
    const dropped = [];
    this.ctx.getWebSockets().forEach(function (w) {
      if (w === ws) return;
      const s = safeState(w);
      if (!s || !s.joined || s.kicked) return;
      const sameDevice = !!cid && s.cid === cid;
      const sameNick = !!nickname && s.nickname === nickname;
      if (!sameDevice && !sameNick) return;
      dropped.push(s.id);
      try { s.kicked = true; w.serializeAttachment(s); } catch (e) {}
      self.broadcastScene({ t: 'player_leave', id: s.id, nickname: s.nickname }, s.scene || 'outside', w);
      try { w.close(4000, 'reconnected'); } catch (e) {}
    });
    return dropped;
  }

  joinedSockets() {
    return this.ctx.getWebSockets().filter(function (w) {
      const s = safeState(w);
      return s && s.joined;
    });
  }

  spawnPoint(index) {
    // 광장 한가운데에서 ±1~1.5타일 안쪽으로 흩어져, 여럿이 함께 들어와도 이름표가 겹치지 않게
    const ring = [
      [0, 0], [22, 6], [-22, 8], [10, 20], [-12, 18],
      [18, -12], [-18, -10], [4, -22], [-4, 22], [16, 16]
    ];
    const p = ring[index % ring.length];
    return { x: 520 + p[0], y: 378 + p[1] };
  }

  pruneItems(except) {
    const now = Date.now();
    const gone = [];
    Object.keys(this.items).forEach((id) => {
      const v = this.items[id];
      if (!v || now - v.at > RESPAWN_MS) {
        delete this.items[id];
        gone.push(id);
      }
    });
    if (gone.length) {
      this.ctx.storage.put('items', this.items).catch(function () {});
      this.broadcastScene({ t: 'item_respawn', itemIds: gone }, 'outside', except);
    }
    return gone;
  }

  broadcast(obj, except) {
    const data = JSON.stringify(obj);
    this.ctx.getWebSockets().forEach(function (w) {
      if (w === except) return;
      try {
        if (w.readyState === 1) w.send(data);
      } catch (e) { /* 끊긴 소켓은 무시 */ }
    });
  }

  // 같은 장면에 있는 소켓에게만 보냅니다
  broadcastScene(obj, scene, except) {
    const data = JSON.stringify(obj);
    this.ctx.getWebSockets().forEach(function (w) {
      if (w === except) return;
      const s = safeState(w);
      if (!s || !s.joined || !sameScene(s, { scene: scene })) return;
      try {
        if (w.readyState === 1) w.send(data);
      } catch (e) {}
    });
  }

  // 장면과 상관없이 모두에게 (집 소유권처럼 마을 전체가 알아야 하는 것)
  broadcastAll(obj) {
    const data = JSON.stringify(obj);
    this.ctx.getWebSockets().forEach(function (w) {
      try {
        if (w.readyState === 1) w.send(data);
      } catch (e) {}
    });
  }
}

/* ------------------------------ 순수 함수 ------------------------------ */

// 🏃 바통터치 술래잡이의 빈 상태 — 서버 메모리와 ctx.storage('tag')에 같은 모양으로 저장합니다.
function tagEmpty() {
  return {
    phase: 'idle',        // idle | lobby | countdown | playing
    gameId: '',
    hostId: '',
    hostNick: '',
    startedBy: '',
    participants: [],     // [{ id, nick }] — 동의한 참가자
    taggerId: '',
    taggerNick: '',
    startedAt: 0,
    phaseEndsAt: 0,       // countdown 종료 = playing 시작 시각
    endsAt: 0,            // playing 종료 시각
    immune: {}            // id -> 무적 종료 시각(ms)
  };
}

function normalizeTag(v) {
  const out = tagEmpty();
  if (!v || typeof v !== 'object') return out;
  const phase = (v.phase === 'lobby' || v.phase === 'countdown' || v.phase === 'playing') ? v.phase : 'idle';
  if (phase === 'idle') return out;
  out.phase = phase;
  out.gameId = typeof v.gameId === 'string' ? v.gameId.slice(0, 32) : '';
  out.hostId = typeof v.hostId === 'string' ? v.hostId.slice(0, 24) : '';
  out.hostNick = cleanNickname(v.hostNick || '') || '이웃';
  out.startedBy = typeof v.startedBy === 'string' ? v.startedBy.slice(0, 24) : '';
  out.taggerId = typeof v.taggerId === 'string' ? v.taggerId.slice(0, 24) : '';
  out.taggerNick = cleanNickname(v.taggerNick || '') || '이웃';
  out.startedAt = Number.isFinite(Number(v.startedAt)) ? Number(v.startedAt) : 0;
  out.phaseEndsAt = Number.isFinite(Number(v.phaseEndsAt)) ? Number(v.phaseEndsAt) : 0;
  out.endsAt = Number.isFinite(Number(v.endsAt)) ? Number(v.endsAt) : 0;
  const seen = {};
  (Array.isArray(v.participants) ? v.participants : []).forEach(function (p) {
    if (!p || typeof p !== 'object') return;
    const id = typeof p.id === 'string' ? p.id.slice(0, 24) : '';
    if (!id || seen[id]) return;
    seen[id] = true;
    out.participants.push({ id: id, nick: cleanNickname(p.nick || p.nickname || '') || '이웃' });
  });
  const now = Date.now();
  if (v.immune && typeof v.immune === 'object') {
    Object.keys(v.immune).forEach(function (id) {
      const t = Number(v.immune[id]);
      if (isFinite(t) && t > now) out.immune[id] = t;
    });
  }
  if (phase === 'lobby' && !out.participants.length) return tagEmpty();
  if (phase === 'countdown' && (!out.taggerId || !out.participants.length || !(out.phaseEndsAt > 0))) return tagEmpty();
  if (phase === 'playing' && (!out.taggerId || !out.participants.length || !(out.endsAt > 0))) return tagEmpty();
  return out;
}

function safeState(ws) {
  try { return ws.deserializeAttachment(); } catch (e) { return null; }
}

function sameScene(a, b) {
  return (a.scene || 'outside') === (b.scene || 'outside');
}

function publicPlayer(st) {
  if (!st) return null;
  return {
    id: st.id,
    nickname: st.nickname,
    avatar: st.avatar,
    hat: st.hat || '',
    outfit: st.outfit || '',
    // 🏷️ 달고 있는 칭호 — 다른 사람 이름표 옆에도 같이 보입니다
    title: st.title === 'pirate_ally' ? 'pirate_ally' : validTitle(st.title),
    // 💇 미용실에서 고른 머리 모양·색 — ''이면 아바타 기본 머리
    hair: st.hair || '',
    hairColor: st.hairColor || '',
    scene: st.scene || 'outside',
    x: st.x,
    y: st.y,
    dir: st.dir,
    count: st.collected ? st.collected.length : 0,
    // 🪑 지금 자세 — '' (서 있음) · 'sit' · 'lie'
    pose: st.pose === 'sit' || st.pose === 'lie' ? st.pose : '',
    // 🍳 요리를 먹은 뒤 남은 반짝이 시간(ms) — 0이면 반짝이 없음
    sparkleLeftMs: Math.max(0, (st.sparkleUntil || 0) - Date.now()),
    // 🐾 데리고 다니는 반려동물 — { sp, c, n, hungry, maxBond } 또는 null
    pet: st.pet || null
  };
}

// 🐾 분양소 동물 — 종류별 색상. 화면(shop-data.js)과 같은 id만 받습니다.
const PET_COLORS = {
  cat: ['cheese', 'black', 'calico', 'grey'],
  dog: ['hwanggu', 'baekgu', 'choco', 'spot'],
  rabbit: ['white', 'brown', 'grey', 'cream'],
  hamster: ['golden', 'white', 'pudding', 'panda']
};

function cleanPet(v) {
  if (!v || typeof v !== 'object') return null;
  const sp = typeof v.sp === 'string' ? v.sp : '';
  const colors = PET_COLORS[sp];
  if (!colors) return null;
  const c = typeof v.c === 'string' ? v.c : '';
  if (colors.indexOf(c) === -1) return null;
  const n = String(v.n || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);
  // 💗 친밀도 100이면 maxBond로 알려 다른 사람 화면에서도 동물 머리 위에 하트가 뜨게 합니다.
  return { sp: sp, c: c, n: n || '친구', hungry: !!v.hungry, maxBond: !!v.maxBond };
}

// 🐾 반려동물 집 가구에 배정된 동물 — { sp, c, n }만 받습니다(화면의 분양 동물 종류·색과 같은 id).
function cleanAssignedPet(v) {
  if (!v || typeof v !== 'object') return null;
  const sp = typeof v.sp === 'string' ? v.sp : '';
  const colors = PET_COLORS[sp];
  if (!colors) return null;
  const c = typeof v.c === 'string' ? v.c : '';
  if (colors.indexOf(c) === -1) return null;
  const n = String(v.n || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);
  return { sp: sp, c: c, n: n || '친구' };
}

function houseName(id) {
  return {
    'house-1': '크림색 집', 'house-2': '버터색 집', 'house-3': '민트색 집',
    'house-4': '살구색 집', 'house-5': '라일락색 집',
    'house-6': '하늘색 집', 'house-7': '보랏빛 집',
    'house-8': '복숭아색 집', 'house-9': '세이지색 집'
  }[id] || '집';
}

// 메시지로 받은 예전 닉네임 목록을 정리합니다 (닉네임과 같은 규칙으로 다듬고, 지금 이름은 빼고, 10개까지)
function safePrevNicks(v, current) {
  if (!Array.isArray(v)) return [];
  const out = [];
  v.slice(0, 30).forEach(function (n) {
    const clean = cleanNickname(n);
    if (!clean || clean === current || out.indexOf(clean) !== -1) return;
    out.push(clean);
  });
  return out.slice(0, NICK_HISTORY_MAX);
}

function cleanNickname(v) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 10);
}

// 우편함 편지 — 제어문자·꺾쇠를 지우고, 줄바꿈은 공백으로 바꾸지 않고 살립니다.
// 앞뒤 공백을 정리한 뒤 120자까지.
function cleanMailText(v) {
  if (typeof v !== 'string') return '';
  return v
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f<>]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAIL_TEXT_MAX);
}

function clampInt(v, min, max, fallback) {
  const n = Number(v);
  if (!isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

// 저장된 집 가구를 새 형식(rot 포함)으로 맞춥니다.
// 예전에 rot 없이 저장된 가구는 rot 0(기본 방향)으로 자연스럽게 이어집니다.
// 침대가 2×1에서 2×2로 커진 뒤처럼, 방 밖으로 넘친 자리는 방 안쪽으로 밀어 넣습니다.
function normalizeFurniture(saved) {
  const out = {};
  Object.keys(saved || {}).forEach((houseId) => {
    const list = saved[houseId];
    if (!Array.isArray(list)) return;
    out[houseId] = list.filter((it) => it && typeof it === 'object' && FURNITURE[it.id])
      .map((it) => {
        const def = FURNITURE[it.id];
        const rot = clampInt(it.rot, 0, 3, 0);
        const ew = rot % 2 ? def.h : def.w;
        const eh = rot % 2 ? def.w : def.h;
        const x = clampInt(Math.round(Number(it.x)), 0, Math.max(0, ROOM_W - ew), 0);
        const y = clampInt(Math.round(Number(it.y)), 3, Math.max(3, ROOM_H - eh), 3);
        const item = { id: it.id, x: x, y: y, rot: rot };
        // 🐾 반려동물 집 가구에 배정된 동물 — 새로고침·손님 화면에도 그대로 보이게 함께 저장합니다
        if (PET_FURNITURE_IDS.indexOf(it.id) !== -1) {
          const ap = cleanAssignedPet(it.assignedPet);
          if (ap) item.assignedPet = ap;
        }
        return item;
      });
  });
  return out;
}

// 🛋️ 기본 가구 편입 표시 — 저장된 값은 배열이나 객체 어느 쌍이었어도 집 방 열쇠만 골라 챙깁니다
function normalizeFurnAdopted(saved) {
  const out = {};
  const keys = Array.isArray(saved) ? saved
    : (saved && typeof saved === 'object' ? Object.keys(saved).filter(function (k) { return !!saved[k]; }) : []);
  keys.forEach(function (k) {
    if (typeof k !== 'string') return;
    const base = houseBaseId(k);
    if (!base) return;
    if (k !== base && !/^house-\d-[23]$/.test(k)) return;
    out[k] = true;
  });
  return out;
}

// 🧱 집별(층별) 벽지·바닥재 — 저장된 값 중 아는 id만 남깁니다(모르는 id는 기본값으로)
function normalizeDecor(saved) {
  const out = {};
  Object.keys(saved || {}).forEach((houseId) => {
    if (!houseBaseId(houseId)) return;
    const d = saved[houseId];
    if (!d || typeof d !== 'object') return;
    const wall = WALL_IDS.indexOf(String(d.wall || '')) !== -1 ? String(d.wall) : WALL_IDS[0];
    const floor = FLOOR_IDS.indexOf(String(d.floor || '')) !== -1 ? String(d.floor) : FLOOR_IDS[0];
    out[houseId] = { wall: wall, floor: floor };
  });
  return out;
}

// 🏡 집 업그레이드 단계 — 1·2·3 밖의 값은 버리고 1로 시작합니다
function normalizeLevels(saved) {
  const out = {};
  Object.keys(saved || {}).forEach((houseId) => {
    if (HOUSE_IDS.indexOf(houseId) === -1) return;
    out[houseId] = clampInt(saved[houseId], 1, MAX_HOUSE_LEVEL, 1);
  });
  return out;
}

// 마을 수확물 기록 — 잠들었다 깨어도 '자라는 중'이 이어지도록 저장해 둡니다.
// 60초가 지난 기록은 다시 자란 것이라 버립니다.
function normalizeWorldPicks(saved) {
  const out = {};
  const now = Date.now();
  Object.keys(saved || {}).forEach((id) => {
    if (WORLD_CROP_IDS.indexOf(id) === -1) return;
    const p = saved[id];
    if (!p || typeof p !== 'object') return;
    const at = clampInt(p.at, 0, now, 0);
    if (!at || now - at >= WORLD_CROP_MS) return;
    out[id] = { at: at, by: typeof p.by === 'string' ? p.by : '', nick: cleanNickname(p.nick || '') };
  });
  return out;
}

// 텃밭 상태 — 앱을 껐다 켜도 밭에 심은 작물이 그대로 남도록 맞춰 둡니다.
function normalizeFarm(saved) {
  const out = {};
  Object.keys(saved || {}).forEach((plot) => {
    if (FARM_PLOTS.indexOf(plot) === -1) return;
    const p = saved[plot];
    if (!p || typeof p !== 'object') return;
    if (FARM_ITEMS.indexOf(p.item) === -1 && FARM_ITEMS_LEGACY.indexOf(p.item) === -1) return;
    // 예전 기준(10번·3번)으로 저장된 밭은 남은 횟수를 지금 기준(5번)에 맞춰 잘라 둡니다.
    const left = Math.min(FARM_HARVEST_MAX, clampInt(p.left, 0, 9999, 0));
    if (left <= 0) return;
    out[plot] = { item: p.item, left: left, plantedAt: clampInt(p.plantedAt, 0, Date.now(), 0) };
  });
  return out;
}

// 🌅 한국 시간(KST, UTC+9) 기준 ‘가장 최근 08:00’의 타임스탬프(ms).
// 이 시각보다 먼저 심어진 밭은 매일 아침 8시에 새로 시작하므로 비웁니다.
// 8시 직전에 심은 작물은 8시 직후 깔끔하게 사라지고, 8시 이후에 심은 작물은 다음 날 8시까지 유지됩니다.
// 한국은 서머타임이 없어 UTC+9 고정으로 계산해도 정확합니다.
function latestFarmResetAt(now) {
  const KST = 9 * 60 * 60 * 1000;
  const day = 24 * 60 * 60 * 1000;
  const t = Number.isFinite(now) ? now : Date.now();
  const shifted = t + KST;                       // KST 벽시계를 UTC처럼 다룹니다
  let at = Math.floor(shifted / day) * day + FARM_RESET_HOUR * 3600000;   // 그날 08:00 (KST 벽시계)
  if (at > shifted) at -= day;                   // 아직 08:00 전이면 어제 08:00
  return at - KST;
}

// 🛋️ 계단이 차지하는 칸 — public/game.js의 stairReserveCells와 같은 규칙입니다.
function houseStairCells(base, floor, lv) {
  const out = new Set();
  const add = function (x0, y0, x1, y1) {
    for (let ty = Math.max(3, Math.floor(y0)); ty <= Math.floor(y1); ty++) {
      for (let tx = Math.max(0, Math.floor(x0)); tx <= Math.min(ROOM_W - 1, Math.floor(x1)); tx++) out.add(ty * ROOM_W + tx);
    }
  };
  if (floor === 1) {
    if (lv >= 2) add(11.0, 7.9, 13.9, 9.9);        // 1층 → 2층 계단(오른쪽 아래)
  } else if (floor === 2) {
    add(10.8, 7.9, 13.9, 9.9);                      // 2층 → 1층 계단
    if (lv >= 3) add(0.4, 7.8, 3.2, 9.9);           // 2층 → 3층 계단
  } else if (floor === 3) {
    add(0.4, 7.8, 3.2, 9.9);                        // 3층 → 2층 계단
  }
  return out;
}

// 집 한 층의 길 — 스폰 자리에서 현관(1층)·계단(2·3층)까지 걸어갈 수 있는지 (서 있는 칸 기준 BFS)
function floorPathOk(base, floor, lv, list) {
  const W = ROOM_W, H = ROOM_H;
  const block = new Uint8Array(W * H);
  for (let i = 0; i < W * 3; i++) block[i] = 1;     // 벽줄(0~2행)
  list.forEach(function (it) {
    const def = FURNITURE[it.id];
    if (!def || def.flat) return;
    const r = clampInt(it.rot, 0, 3, 0);
    const iw = r % 2 ? def.h : def.w, ih = r % 2 ? def.w : def.h;
    for (let dy = 0; dy < ih; dy++) for (let dx = 0; dx < iw; dx++) {
      const x = it.x + dx, y = it.y + dy;
      if (x >= 0 && y >= 0 && x < W && y < H) block[y * W + x] = 1;
    }
  });
  const start = floor === 1 ? [7, 8] : (floor === 2 ? [9, 8] : [3, 8]);
  const targets = [];
  if (floor === 1) {
    targets.push([7, 9]);                    // 현관 매트
    if (lv >= 2) targets.push([12, 8]);      // 2층 올라가는 계단
  } else if (floor === 2) {
    targets.push([12, 8]);                   // 1층 내려가는 계단
    if (lv >= 3) targets.push([1, 8]);       // 3층 올라가는 계단
  } else {
    targets.push([1, 8]);                    // 2층 내려가는 계단
  }
  const si = start[1] * W + start[0];
  if (block[si]) return false;
  const seen = new Uint8Array(W * H);
  seen[si] = 1;
  const q = [si];
  let head = 0;
  while (head < q.length) {
    const cur = q[head++];
    const cx = cur % W, cy = (cur / W) | 0;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let i = 0; i < 4; i++) {
      const nx = cx + dirs[i][0], ny = cy + dirs[i][1];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (seen[ni] || block[ni]) continue;
      seen[ni] = 1;
      q.push(ni);
    }
  }
  return targets.every(function (t) { return !!seen[t[1] * W + t[0]]; });
}

// 기본 가구가 들어갈 자리 — world.js에서 그려지던 중심·바닥 좌표에 가장 가까운 정수 타일부터,
// 이미 놓인 가구(바닥 러그 포함)·계단 자리와 겹치지 않고 현관·계단 길을 막지 않는 자리를 고릅니다.
function defaultFurnitureSpot(base, floor, lv, list, d) {
  const def = FURNITURE[d.id];
  if (!def) return null;
  const rot = clampInt(d.rot, 0, 3, 0);
  const w = rot % 2 ? def.h : def.w;
  const h = rot % 2 ? def.w : def.h;
  const reserve = houseStairCells(base, floor, lv);
  // 이미 놓인 가구가 차지한 칸 (러그 같은 flat 포함 — 겹치지 않게)
  const occ = new Set();
  list.forEach(function (it) {
    const fd = FURNITURE[it.id];
    if (!fd) return;
    const ir = clampInt(it.rot, 0, 3, 0);
    const iw = ir % 2 ? fd.h : fd.w, ih = ir % 2 ? fd.w : fd.h;
    for (let dy = 0; dy < ih; dy++) for (let dx = 0; dx < iw; dx++) occ.add((it.y + dy) * ROOM_W + (it.x + dx));
  });
  const cands = [];
  for (let y = 3; y + h <= ROOM_H; y++) {
    for (let x = 0; x + w <= ROOM_W; x++) {
      // 가구의 바닥 가운데 = (x + w/2, y + h) — world.js 기본 가구의 (x, y)와 맞춥니다
      const dx = (x + w / 2) - d.x, dy = (y + h) - d.y;
      cands.push({ x: x, y: y, d: dx * dx + dy * dy });
    }
  }
  cands.sort(function (a, b) { return (a.d - b.d) || (a.y - b.y) || (a.x - b.x); });
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    let bad = false;
    for (let dy = 0; dy < h && !bad; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const key = (c.y + dy) * ROOM_W + (c.x + dx);
        if (occ.has(key) || reserve.has(key)) { bad = true; break; }
      }
    }
    if (bad) continue;
    if (!floorPathOk(base, floor, lv, list.concat([{ id: d.id, x: c.x, y: c.y, rot: rot }]))) continue;
    return { x: c.x, y: c.y, rot: rot };
  }
  return null;
}

// 방 안에서 그 가구가 들어갈 빈 자리를 찾습니다 (벽·이미 놓인 가구 피하기).
function freeFurnitureSpot(list, id, rot, pref) {
  const def = FURNITURE[id];
  if (!def) return null;
  const r = clampInt(rot, 0, 3, 0);
  const w = r % 2 ? def.h : def.w;
  const h = r % 2 ? def.w : def.h;
  const occ = new Set();
  list.forEach((it) => {
    const d = FURNITURE[it.id];
    if (!d) return;
    const ir = clampInt(it.rot, 0, 3, 0);
    const iw = ir % 2 ? d.h : d.w;
    const ih = ir % 2 ? d.w : d.h;
    for (let dy = 0; dy < ih; dy++) for (let dx = 0; dx < iw; dx++) occ.add((it.y + dy) * ROOM_W + (it.x + dx));
  });
  // 지정한 자리(없으면 방 가운데)에서 가까운 순서로 훑습니다
  const ax = pref ? pref.x : ROOM_W / 2 - 0.5;
  const ay = pref ? pref.y : 6;
  const spots = [];
  for (let y = 3; y + h <= ROOM_H; y++) {
    for (let x = 0; x + w <= ROOM_W; x++) {
      let ok = true;
      for (let dy = 0; dy < h && ok; dy++) {
        for (let dx = 0; dx < w && ok; dx++) {
          if (occ.has((y + dy) * ROOM_W + (x + dx))) ok = false;
        }
      }
      if (!ok) continue;
      spots.push({ x: x, y: y, d: Math.hypot(x - ax, y - ay) });
    }
  }
  spots.sort((a, b) => a.d - b.d);
  return spots.length ? { x: spots[0].x, y: spots[0].y } : null;
}

function validHat(v) {
  return typeof v === 'string' && HAT_IDS.indexOf(v) !== -1 ? v : '';
}

function validOutfit(v) {
  return typeof v === 'string' && OUTFIT_IDS.indexOf(v) !== -1 ? v : '';
}

// 🏷️ 칭호 — 허용된 20종(농사 4 · 낚시 4 · 제빵 4 · 게임 4 · 홀덤 4) id만 통과시키고 나머지는 없음('')으로
function validTitle(v) {
  return typeof v === 'string' && TITLE_IDS.indexOf(v) !== -1 ? v : '';
}

// 💇 머리 모양·머리색 — 빈 문자열('')은 "아바타 기본 머리"라는 뜻이라 그대로 둡니다.
function validHairStyle(v) {
  return typeof v === 'string' && HAIR_STYLE_IDS.indexOf(v) !== -1 ? v : '';
}
function validHairColor(v) {
  return typeof v === 'string' && HAIR_COLOR_IDS.indexOf(v) !== -1 ? v : '';
}

// 한글 받침에 따라 조사를 고릅니다: '클로버' → 를, '빵' → 을
function josa(word, withBatchim, without) {
  if (!word) return without;
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return without;
  return (code - 0xac00) % 28 === 0 ? without : withBatchim;
}
