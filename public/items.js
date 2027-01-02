/**
 * 소소한 동네 마을 — 모을 수 있는 물건 10가지
 *
 * 물건을 더하려면 이 배열에 하나만 추가하면 됩니다.
 *   id     : 서버(worker.js)의 ITEMS 목록과 같은 이름
 *   name   : 화면에 보이는 이름
 *   where  : 도감에서 획득 후 보여 줄 장소
 *   hint   : 획득 전 보여 줄 힌트
 *   desc   : 한 줄 설명
 *   x, y   : 마을 좌표(타일 단위). y는 물건이 놓인 바닥 위치
 *   icon   : art.js의 drawItem에서 그리는 그림 이름 (없으면 id)
 *
 * 🥖 빵집에서 구운 빵(바게트·소금빵)은 도감 물건이 아니라서 이 목록에 넣지 않습니다.
 *    (도감은 숨은 물건 10가지 그대로 유지) 빵의 이름·값·효과는 shop-data.js의 BREADS에 있습니다.
 * ⛺ 캠핑장 간식(생 마시멜로·구운 마시멜로·생 고구마·군고구마)도 도감 물건이 아니라 가방 물건이라
 *    shop-data.js의 GATHER_ITEMS(가방·판매)·CAMP_SHOP(자판기)·CAMP_GRILL(모닥불 굽기)에 있습니다.
 *
 * 🦋 곤충 17종 (2026-12-27 15종 + 2026-12-28 비밀 동굴 전용 2종) — 마을에 공용으로 나타나는 곤충의 이름·희귀도·판매가·서식지·시간·날씨입니다.
 *    · window.BUGS : 도감(곤충 도감)·가방·잡화점·박물관·워커(src/worker.js BUGS)이 같은 id를 씁니다.
 *    · rarity : common(일반 55%) · uncommon(고급 30%) · rare(희귀 13%) · legend(전설 2%) — 확률·리젠은 shop-data.js BUG_RARITY
 *    · times  : day(낮) · dusk(노을) · night(밤) 중 나타나는 시간대 · weather: any | rain | clear | rainbow
 *    · zones  : 마을 안에 나타나는 서식지 구역 (src/worker.js BUG_SPOTS와 같은 이름)
 *    · scene  : 'cave'면 비밀 동굴 안(zones: caveinside)에서만 나타납니다 — 없으면 야외('outside')
 *    · where/hint : 도감에 보여 주는 서식지·시간·날씨 힌트
 *    · price  : 잡화점 판매가 (기존 물고기 시세와 같은 수준 — 일반 20~30 · 고급 42~58 · 희귀 80~105 · 전설 160~180코인)
 */
window.BUGS = [
  /* 🟢 일반 5종 — 확률 55%, 리젠 60초, 거의 안 도망가요 */
  { id: 'bug_cabbage_butterfly', name: '배추흰나비', rarity: 'common', price: 20,
    where: '광장 · 텃밭', when: 'day', weather: 'any', zones: ['plaza', 'field'], flight: true, times: ['day'],
    hint: '낮 · 광장·텃밭',
    desc: '하얀 날개에 검은 점무늬가 콕콕. 배추밭과 광장 위를 팔랑팔랑 날아다녀요.' },
  { id: 'bug_ladybug', name: '무당벌레', rarity: 'common', price: 22,
    where: '풀밭 · 꽃밭', when: 'day', weather: 'any', zones: ['meadow', 'flower'], times: ['day'],
    hint: '낮 · 풀밭·꽃밭',
    desc: '빨간 등딱지에 까만 점 일곱 개. 손등에 올라오면 행운이 온다는 무당벌레.' },
  { id: 'bug_dragonfly', name: '고추잠자리', rarity: 'common', price: 30,
    where: '연못가', when: 'dusk', weather: 'any', zones: ['pond'], flight: true, times: ['day', 'dusk'],
    hint: '낮·노을 · 연못가',
    desc: '햇살에 꼬리가 빨갛게 익은 잠자리. 연못 위를 쌩쌩 지나가요.' },
  { id: 'bug_grasshopper', name: '방아깨비', rarity: 'common', price: 26,
    where: '밭 · 풀숲', when: 'day', weather: 'any', zones: ['field', 'meadow'], times: ['day'],
    hint: '낮 · 밭·풀숲',
    desc: '긴 더듬이와 초록 날개. 풀숲에서 톡톡 튀어 다녀요.' },
  { id: 'bug_water_strider', name: '소금쟁이', rarity: 'common', price: 24,
    where: '연못 물가 가장자리', when: 'day', weather: 'any', zones: ['pondedge'], times: ['day'],
    hint: '낮 · 연못 물가 가장자리',
    desc: '물 위를 미끄러지듯 걷는 작은 곤충. 긴 다리 뒤로 잔물결이 길게 이어져요.' },

  /* 🔵 고급 4종 — 확률 30%, 리젠 2분, 조건이 맞을 때만, 뛰면 가끔 도망가요 */
  { id: 'bug_snail', name: '달팽이', rarity: 'uncommon', price: 42,
    where: '풀밭 · 해변 길', when: 'rain', weather: 'rain', zones: ['meadow', 'beachroad'], times: ['day', 'dusk', 'night'],
    hint: '비 오는 날 · 풀밭·해변 길',
    desc: '비 온 뒤 축축한 풀길을 느릿느릿. 껍데기 나선이 동글동글해요.' },
  { id: 'bug_honeybee', name: '꿀벌', rarity: 'uncommon', price: 46,
    where: '과일나무 · 꽃밭', when: 'day', weather: 'any', zones: ['orchard', 'flower'], flight: true, times: ['day'],
    hint: '낮 · 과일나무·꽃밭',
    desc: '노란 줄무늬에 부지런한 윙윙 소리. 꽃과 열매 사이를 쉬지 않고 오가요.' },
  { id: 'bug_cicada', name: '매미', rarity: 'uncommon', price: 52,
    where: '나무 기둥', when: 'day', weather: 'clear', zones: ['tree'], times: ['day'],
    hint: '낮·맑음 · 나무 기둥',
    desc: '여름 숲을 울리는 맴맴 소리의 주인공. 나무줄기에 딱 달라붙어 있어요.' },
  { id: 'bug_cricket', name: '귀뚜라미', rarity: 'uncommon', price: 58,
    where: '해변가 캠핑장 · 풀숲', when: 'night', weather: 'any', zones: ['camp', 'meadow'], times: ['dusk', 'night'],
    hint: '노을·밤 · 해변가 캠핑장·풀숲',
    desc: '밤 풀숲에서 귀르르 귀르르 울어요. 긴 뒷다리로 폴짝 뛰어요.' },

  /* 🟣 희귀 4종 — 확률 13%, 리젠 5분, 전체 동시 최대 2마리, 뛰어가면 도망가요 */
  { id: 'bug_stag_beetle', name: '사슴벌레', rarity: 'rare', price: 90,
    where: '마을 위쪽 숲 · 나무', when: 'night', weather: 'any', zones: ['northforest'], times: ['night'],
    hint: '밤 · 마을 위쪽 숲·나무',
    desc: '큰 턱으로 위협하는 숲속의 사나이. 참나무 껍질 위를 기어 다녀요.' },
  { id: 'bug_rhino_beetle', name: '장수풍뎅이', rarity: 'rare', price: 95,
    where: '과일나무 · 동쪽 숲', when: 'night', weather: 'any', zones: ['orchard', 'eastforest'], times: ['night'],
    hint: '밤 · 과일나무·동쪽 숲',
    desc: '멋진 뿔을 뽐내는 장수풍뎅이. 과일 냄새가 나는 곳에 자주 보여요.' },
  { id: 'bug_firefly', name: '반딧불이', rarity: 'rare', price: 105,
    where: '연못가 · 캠핑장', when: 'night', weather: 'any', zones: ['pond', 'camp'], flight: true, glow: true, times: ['night'],
    hint: '밤 · 연못가·캠핑장',
    desc: '배 끝에서 노란빛을 반짝반짝. 여름밤 연못가의 작은 등불이에요.' },
  { id: 'bug_flower_mantis', name: '꽃사마귀', rarity: 'rare', price: 80,
    where: '꽃밭', when: 'dusk', weather: 'any', zones: ['flower'], times: ['day', 'dusk'],
    hint: '낮·노을 · 꽃밭',
    desc: '분홍빛 꽃처럼 생긴 사마귀. 꽃인 척하며 먹이를 기다려요.' },

  /* 🟡 전설 2종 — 확률 2%, 리젠 15분, 조건이 맞을 때 딱 1마리 · 잡으면 마을 게시판에 소식이 올라요 */
  { id: 'bug_golden_beetle', name: '황금 풍뎅이', rarity: 'legend', price: 160,
    where: '비밀 동굴 입구 · 숲', when: 'night', weather: 'any', zones: ['cave', 'northforest'], glow: true, times: ['night'],
    hint: '밤 · 비밀 동굴 입구·숲',
    desc: '온몸이 금빛으로 반짝이는 전설의 풍뎅이. 밤 숲에 아주 가끔 나타나요.' },
  { id: 'bug_rainbow_morpho', name: '무지개 모르포 나비', rarity: 'legend', price: 180,
    where: '해변 꽃밭', when: 'rainbow', weather: 'rainbow', zones: ['beachflower'], flight: true, glow: true, times: ['day', 'dusk', 'night'],
    hint: '맑음·무지개 · 해변 꽃밭',
    desc: '날갯짓마다 무지개빛이 번쩍이는 전설의 나비. 비 갠 하늘 아래에만 모습을 보여요.' },

  /* 🪨 비밀 동굴 전용 2종 (2026-12-28 ?v=20261228d) — 동굴 안(scene: 'cave', zones: caveinside)에서만 나타나고 밤낮·날씨와 상관없이 머물러요 */
  { id: 'bug_cave_pillbug', name: '동굴 쥐며느리', rarity: 'common', price: 24,
    where: '비밀 동굴 · 바위 틈·석순 근처', when: 'any', weather: 'any', zones: ['caveinside'], scene: 'cave', times: ['day', 'dusk', 'night'],
    hint: '비밀 동굴 안 · 바위 틈·석순 근처',
    desc: '동굴의 축축한 바위 틈을 기어 다니는 회청색 쥐며느리. 놀라면 공처럼 동그랗게 말려요.' },
  { id: 'bug_cave_moth', name: '은빛 동굴 나방', rarity: 'uncommon', price: 55,
    where: '비밀 동굴 · 벽면·폭포 위', when: 'any', weather: 'any', zones: ['caveinside'], scene: 'cave', flight: true, glow: true, times: ['day', 'dusk', 'night'],
    hint: '비밀 동굴 안 · 벽면·폭포 위 (은빛 발광)',
    desc: '동굴 벽과 폭포 물안개 사이를 나는 은빛 나방. 어둠 속에서 날개가 달빛처럼 은은하게 빛나요.' }
];

/* ⛏️ 광물 20종 (2026-12-29 ?v=20261229b) — 깊은 광산의 광맥을 곡괭이로 캐면 등급 확률에 따라 무작위로 얻습니다.
 *    · window.ORES : 도감(광물 도감)·가방·잡화점·박물관(광산존)·워커(src/worker.js ORES)이 같은 id를 씁니다.
 *    · rarity : common(일반 65%) · uncommon(고급 26%) · rare(희귀 8%) · legend(전설 1%) — 확률·리젠은 shop-data.js ORE_RARITY
 *    · price  : 잡화점 판매가 — 일반 20~30 · 고급 42~58 · 희귀 82~105 · 전설 160~180코인 (기존 물고기·곤충 시세와 같은 수준)
 *    · 외형은 public/art.js ORE_PIX(16×16 픽셀 격자)가 그립니다. */
window.ORES = [
  /* 🟢 일반 6종 — 확률 55% */
  { id: 'ore_pebble', name: '조약돌', rarity: 'common', price: 20,
    desc: '손에 쏙 들어오는 동글동글한 회색 돌멩이. 흔해도 주워 팔면 짠돌이 용돈이 돼요.' },
  { id: 'ore_coal', name: '석탄', rarity: 'common', price: 22,
    desc: '까맣고 가벼운 돌. 만지면 손끝이 살짝 검게 묻어요.' },
  { id: 'ore_granite', name: '화강암', rarity: 'common', price: 24,
    desc: '알알이 박힌 무늬가 단단한 돌. 건축 자재로도 꽤 쓸모 있어요.' },
  { id: 'ore_copper', name: '구리 원석', rarity: 'common', price: 26,
    desc: '회색 돌 사이로 주황빛 구리 결이 반짝반짝 박혀 있어요.' },
  { id: 'ore_iron', name: '철 원석', rarity: 'common', price: 28,
    desc: '은회색 금속 조각이 박힌 묵직한 돌. 대장간이 좋아할 돌이에요.' },
  { id: 'ore_limestone', name: '석회석', rarity: 'common', price: 30,
    desc: '베이지빛 결이 층층이 쌓인 돌. 부드러워서 분필 같은 가루가 나요.' },

  /* 🔵 고급 6종 — 확률 30% */
  { id: 'ore_quartz', name: '석영', rarity: 'uncommon', price: 42,
    desc: '푸른빛이 도는 뾰족한 수정 덩이. 빛을 비추면 유리처럼 맑게 반짝여요.' },
  { id: 'ore_silver', name: '은 원석', rarity: 'uncommon', price: 46,
    desc: '회색 돌 속에 하얀 은빛 덩이가 콕콕 박혀 있어요.' },
  { id: 'ore_pyrite', name: '황철석', rarity: 'uncommon', price: 48,
    desc: '금빛으로 찬란하게 반짝여 ‘바보의 금’이라 불려요. 만져 보면 금보다 가벼워요.' },
  { id: 'ore_obsidian', name: '흑요석', rarity: 'uncommon', price: 52,
    desc: '검보랏빛으로 유리처럼 매끈하게 갈라진 화산 암석이에요.' },
  { id: 'ore_amber', name: '호박석', rarity: 'uncommon', price: 55,
    desc: '오래된 나무 진액이 굳어 만든 주황빛 보석. 안에 빛이 고여 있어요.' },
  { id: 'ore_jade', name: '비취', rarity: 'uncommon', price: 58,
    desc: '초록빛이 은은한 매끈한 돌. 오래 곁에 두면 마음이 차분해져요.' },

  /* 🟣 희귀 5종 — 확률 13% */
  { id: 'ore_gold', name: '금 원석', rarity: 'rare', price: 82,
    desc: '어두운 돌 틈에 노란 금 덩이가 반짝반짝! 캐낼 때 두근거리는 광석이에요.' },
  { id: 'ore_amethyst', name: '자수정', rarity: 'rare', price: 88,
    desc: '보랏빛 수정이 뾰족뾰족 솟아난 보석. 빛에 따라 색이 짙어져요.' },
  { id: 'ore_topaz', name: '토파즈', rarity: 'rare', price: 92,
    desc: '햇살처럼 노란빛이 도는 매끈한 보석. 빛을 받으면 더 환하게 빛나요.' },
  { id: 'ore_lapis', name: '청금석', rarity: 'rare', price: 96,
    desc: '깊은 파랑 바탕에 금빛 조각이 별처럼 박힌 보석이에요.' },
  { id: 'ore_opal', name: '오팔', rarity: 'rare', price: 105,
    desc: '분홍·하늘빛이 무지개처럼 번지는 신비한 보석. 보는 각도마다 색이 달라요.' },

  /* 🟡 전설 3종 — 확률 2% · 캐면 마을 게시판에도 소식이 올라요 */
  { id: 'ore_ruby', name: '루비', rarity: 'legend', price: 160,
    desc: '핏빛처럼 진홍색으로 빛나는 전설의 보석. 만지면 심장이 두근거려요.' },
  { id: 'ore_emerald', name: '에메랄드', rarity: 'legend', price: 170,
    desc: '새잎처럼 맑은 초록빛이 깊게 울리는 전설의 보석이에요.' },
  { id: 'ore_diamond', name: '다이아몬드', rarity: 'legend', price: 180,
    desc: '빛을 받으면 눈이 부실 만큼 번쩍이는 전설의 보석. 깊은 광산의 주인공이에요.' }
];

/* 🦴 공룡 화석 10종 × 20부위 = 200조각 (2026-12-30 ?v=20261230k)
 *    · window.FOSSILS : 공룡 10종 — id·name·layer(1 황토 / 2 붉은 사암 / 3 깊은 청회)·sig(#20 시그니처 이름)·color/dark/light(아이콘 색)
 *    · window.FOSSIL_PARTS : 부위 20개 — id·name·rarity(common/uncommon/rare/epic)·weight(%)·price(코인). 합계 100%
 *    · 조각 하나의 id = 'fossil_' + dino.id + '_' + part.id (예: fossil_trex_skull · fossil_dooly_sig)
 *    · src/worker.js FOSSILS·FOSSIL_PARTS·shop-data.js FOSSIL_RARITY·FOSSIL_LAYERS 와 같은 값이어야 합니다.
 *    · 외형(16×16 아이콘)은 public/art.js drawItem의 fossil 아이콘 생성기가 그립니다. */
window.FOSSILS = [
  { id: 'trex', name: '티라노사우루스', layer: 3, sig: '거대 발톱', rarity: 'legend', emoji: '🦖',
    color: '#c8563a', dark: '#7c2f20', light: '#f08e68',
    desc: '깊은 청회 암반층에 잠든 백악기의 왕. 거대한 두개골과 낫처럼 굽은 거대 발톱이 트레이드마크예요.' },
  { id: 'trike', name: '트리케라톱스', layer: 1, sig: '뿔·프릴', rarity: 'rare', emoji: '🦏',
    color: '#d09a3c', dark: '#8a5f1c', light: '#f4cc7a',
    desc: '황토 흙층에서 가장 먼저 만나는 세 뿔 공룡. 커다란 프릴과 코뿔 세 개가 멋져요.' },
  { id: 'brachio', name: '브라키오사우루스', layer: 2, sig: '초장신 목뼈', rarity: 'rare', emoji: '🦕',
    color: '#5f9b6a', dark: '#35603f', light: '#9ed4a8',
    desc: '붉은 사암층에 길게 누운 초장신 목 공룡. 목뼈 하나만도 사람 키를 훌쩍 넘어요.' },
  { id: 'stego', name: '스테고사우루스', layer: 1, sig: '등 골판', rarity: 'rare', emoji: '🦎',
    color: '#4f86b8', dark: '#2c5278', light: '#94c2e8',
    desc: '등을 따라 빼곡한 골판과 꼬리 가시가 인상적인 황토층의 초식 공룡.' },
  { id: 'raptor', name: '벨로키랍토르', layer: 2, sig: '낫 발톱', rarity: 'rare', emoji: '🦅',
    color: '#b9853f', dark: '#77501f', light: '#e8bc7a',
    desc: '날렵한 몸집에 낫처럼 휘어진 발톱. 사암층을 민첩하게 누비던 사냥꾼이에요.' },
  { id: 'anky', name: '안킬로사우루스', layer: 1, sig: '꼬리 곤봉', rarity: 'rare', emoji: '🐢',
    color: '#8f7a55', dark: '#5a4a30', light: '#c9b48c',
    desc: '등딱지 갑옷과 커다란 꼬리 곤봉을 가진 황토층의 탱크 같은 공룡.' },
  { id: 'spino', name: '스피노사우루스', layer: 3, sig: '등 돛뼈', rarity: 'legend', emoji: '🐊',
    color: '#7a5aa8', dark: '#4a316e', light: '#b596e0',
    desc: '깊은 청회 암반층의 거대한 어룡 사냥꾼. 등에 돛처럼 솟은 골격이 웅장해요.' },
  { id: 'dooly', name: '둘리사우르스', layer: 3, sig: '초능력 코뿔', rarity: 'legend', emoji: '🦕',
    color: '#e27aa8', dark: '#9c3f6c', light: '#ffc0dc', hidden: true, legend: true,
    desc: '깊은 청회 암반층에서 아주 가끔만 모습을 드러내는 전설의 공룡. 초능력 코뿔이 빛나요!' },
  { id: 'ptera', name: '프테라노돈', layer: 2, sig: '날개뼈', rarity: 'rare', emoji: '🦇',
    color: '#4fa7b5', dark: '#2a6773', light: '#9ce0ea',
    desc: '하늘을 가르던 익룡. 사암층에 길게 접혀 누운 날개뼈가 시원하게 펼쳐져요.' },
  { id: 'mosa', name: '모사사우루스', layer: 2, sig: '지느러미뼈', rarity: 'rare', emoji: '🐋',
    color: '#3f7a9a', dark: '#234a60', light: '#86bcd8',
    desc: '옛 바다를 지배하던 해룡. 사암층의 지느러미뼈가 거대한 노처럼 길어요.' }
];

window.FOSSIL_PARTS = [
  /* 흔함 8부위 — 각 6.89% (합 55.12%) */
  { id: 'rib_l', name: '갈비뼈(좌)', rarity: 'common', weight: 6.89, price: 30, icon: 'rib' },
  { id: 'rib_r', name: '갈비뼈(우)', rarity: 'common', weight: 6.89, price: 30, icon: 'rib' },
  { id: 'spine', name: '등뼈', rarity: 'common', weight: 6.89, price: 30, icon: 'spine' },
  { id: 'lumbar', name: '허리뼈', rarity: 'common', weight: 6.89, price: 30, icon: 'spine' },
  { id: 'tail', name: '꼬리뼈', rarity: 'common', weight: 6.89, price: 30, icon: 'tail' },
  { id: 'tooth', name: '이빨', rarity: 'common', weight: 6.89, price: 30, icon: 'tooth' },
  { id: 'shin', name: '정강이뼈', rarity: 'common', weight: 6.89, price: 30, icon: 'leg' },
  { id: 'forefoot', name: '앞발뼈', rarity: 'common', weight: 6.89, price: 30, icon: 'foot' },
  /* 보통 7부위 — 각 3.94% (합 27.58%) */
  { id: 'neck', name: '목뼈', rarity: 'uncommon', weight: 3.94, price: 50, icon: 'neck' },
  { id: 'sacrum', name: '엉치뼈', rarity: 'uncommon', weight: 3.94, price: 50, icon: 'hip' },
  { id: 'chest', name: '가슴뼈', rarity: 'uncommon', weight: 3.94, price: 50, icon: 'chest' },
  { id: 'shoulder', name: '어깨뼈', rarity: 'uncommon', weight: 3.94, price: 50, icon: 'blade' },
  { id: 'upperarm', name: '위팔뼈', rarity: 'uncommon', weight: 3.94, price: 50, icon: 'leg' },
  { id: 'lowerarm', name: '아래팔뼈', rarity: 'uncommon', weight: 3.94, price: 50, icon: 'leg' },
  { id: 'hindfoot', name: '뒷발뼈', rarity: 'uncommon', weight: 3.94, price: 50, icon: 'foot' },
  /* 희귀 3부위 — 골반 3.85% · 넓적다리 3.85% · 아래턱 3.10% (합 10.80%) */
  { id: 'hip', name: '골반뼈', rarity: 'rare', weight: 3.85, price: 90, icon: 'hip' },
  { id: 'femur', name: '넓적다리뼈', rarity: 'rare', weight: 3.85, price: 90, icon: 'leg' },
  { id: 'jaw', name: '아래턱뼈', rarity: 'rare', weight: 3.10, price: 90, icon: 'jaw' },
  /* 극악 핵심 2부위 — 두개골 4.0% · #20 시그니처 2.5% (합 6.5%) · 🎯 2027-01-02 ?v=20270102f 둘리 시그니처 1/1000 */
  { id: 'skull', name: '두개골', rarity: 'epic', weight: 4.0, price: 220, icon: 'skull' },
  { id: 'sig', name: '시그니처', rarity: 'epic', weight: 2.5, price: 360, icon: 'sig' }
];

/* 🐚 일반 지층화석 20종 (2026-12-30 ?v=20261230p)
 *    · 화석 발굴터('fossil')의 3단 지층에서 공룡 뼈 조각과 함께 발굴됩니다 — 지층화석 60% / 공룡 조각 40%.
 *    · 1층 황토 흙층 7종(흔함/보통) · 2층 붉은 사암층 7종(보통/희귀) · 3층 깊은 청회 암반층 6종(희귀/전설).
 *    · id = 'sf_…' (공룡 조각 'fossil_<공룡>_<부위>'와 겹치지 않음) · 가방(S.fossilBag)·도감(S.fossilDex)을 공룡 화석과 함께 씁니다.
 *    · 이름·가격·등급·층 가중치는 src/worker.js STRATA_FOSSILS·STRATA_LAYER_WEIGHTS, shop-data.js STRATA_FOSSIL_RARITY·STRATA_LAYERS와 같은 값이어야 합니다.
 *    · 아이콘(16×16)은 public/art.js drawStrataIcon이 그립니다 — 까만 외곽선 없이 재질별 부드러운 동색(황토·사암·청회) 마감. */
window.STRATA_FOSSILS = [
  /* 1층 · 황토 흙층 (7종 — 흔함/보통) */
  { id: 'sf_fern', name: '고사리 잎 화석', layer: 1, rarity: 'common', price: 26, icon: 'fern',
    desc: '황토층에서 가장 자주 만나는 고사리 잎 자국. 잎맥이 또렷하게 남아 있어요.' },
  { id: 'sf_shell', name: '조개 껍데기 화석', layer: 1, rarity: 'common', price: 26, icon: 'shell',
    desc: '옛 물가에 쌓였던 작은 조개 껍데기. 부챗살 무늬가 곱게 남았어요.' },
  { id: 'sf_snail', name: '달팽이 화석', layer: 1, rarity: 'common', price: 30, icon: 'snail',
    desc: '나선 껍데기가 돌 위에 살짝 도드라진 작은 달팽이 친구예요.' },
  { id: 'sf_leaf', name: '나뭇잎 각인 화석', layer: 1, rarity: 'common', price: 30, icon: 'leaf',
    desc: '톱니 가장자리까지 고스란히 찍힌 나뭇잎 도장. 어제 떨어진 잎처럼 또렷해요.' },
  { id: 'sf_insect_track', name: '고대 곤충 발자국', layer: 1, rarity: 'common', price: 34, icon: 'insectTrack',
    desc: '작은 다리 자국이 점점이 이어진 돌판. 아주 오래전 곤충이 기어간 길이에요.' },
  { id: 'sf_minifish', name: '작은 물고기 뼈 화석', layer: 1, rarity: 'uncommon', price: 52, icon: 'minifish',
    desc: '손가락만 한 물고기의 척추와 갈비뼈가 가지런히 누워 있어요.' },
  { id: 'sf_mammoth', name: '매머드 어금니', layer: 1, rarity: 'uncommon', price: 68, icon: 'mammoth',
    desc: '주름진 판 같은 어금니 조각. 황토층에 남은 가장 큰 포유류의 흔적이에요.' },

  /* 2층 · 붉은 사암층 (7종 — 보통/희귀) */
  { id: 'sf_ammonite', name: '암모나이트', layer: 2, rarity: 'uncommon', price: 70, icon: 'ammonite',
    desc: '나선이 점점 커지는 고대 두족류의 껍데기. 붉은 사암층의 대표 화석이에요.' },
  { id: 'sf_amber_mosquito', name: '호박 속 모기', layer: 2, rarity: 'rare', price: 120, icon: 'amber',
    desc: '반투명한 호박 속에 아주 오래전 모기가 그대로 갇혀 있어요.' },
  { id: 'sf_conch', name: '소라 껍데기 화석', layer: 2, rarity: 'uncommon', price: 60, icon: 'conch',
    desc: '나선이 도톰하게 솟은 소라 껍데기. 사암 속에서 분홍빛으로 빛나요.' },
  { id: 'sf_starfish', name: '불가사리 화석', layer: 2, rarity: 'uncommon', price: 62, icon: 'starfish',
    desc: '다섯 팔이 별처럼 퍼진 불가사리 자국. 모래가 굳으면서 그대로 남았어요.' },
  { id: 'sf_dragonfly', name: '잠자리 날개 화석', layer: 2, rarity: 'uncommon', price: 66, icon: 'dragonfly',
    desc: '잔물결 같은 날개맥이 고스란히 남은 잠자리 날개 조각이에요.' },
  { id: 'sf_dinotrack', name: '공룡 발자국 석판', layer: 2, rarity: 'rare', price: 110, icon: 'dinotrack',
    desc: '커다란 세 발톱 자국이 찍힌 돌판. 공룡이 지나간 자리를 통째로 잘라 냈어요.' },
  { id: 'sf_coral', name: '산호 화석', layer: 2, rarity: 'rare', price: 100, icon: 'coral',
    desc: '촘촘한 구멍이 벌집처럼 박힌 산호 조각. 옛 바다가 사암이 된 증거예요.' },

  /* 3층 · 깊은 청회 암반층 (6종 — 희귀/전설) */
  { id: 'sf_trilobite', name: '삼엽충', layer: 3, rarity: 'rare', price: 140, icon: 'trilobite',
    desc: '등이 세 갈래로 나뉜 고생대의 대표 화석. 청회 암반층의 주인공이에요.' },
  { id: 'sf_crinoid', name: '바다나리 화석', layer: 3, rarity: 'rare', price: 125, icon: 'crinoid',
    desc: '백합처럼 생긴 줄기와 꽃잎 모양 팔이 마디마디 남아 있는 바다나리예요.' },
  { id: 'sf_sharktooth', name: '고대 상어 이빨', layer: 3, rarity: 'rare', price: 150, icon: 'sharktooth',
    desc: '삼각형으로 날카롭게 톱니 진 고대 상어의 이빨. 크기부터 남달라요.' },
  { id: 'sf_giant_ammonite', name: '거대 암모나이트', layer: 3, rarity: 'rare', price: 180, icon: 'giantAmmonite',
    desc: '손바닥을 덮을 만큼 크게 뱅글뱅글 감긴 암모나이트. 한눈에 시선을 사로잡아요.' },
  { id: 'sf_meteorite', name: '운석 파편 화석', layer: 3, rarity: 'legend', price: 320, icon: 'meteorite',
    desc: '지층 깊숙이 박혀 있던 우주의 조각. 검은 껍질 안쪽이 은빛으로 반짝여요.' },
  { id: 'sf_mystery_egg', name: '신비한 알 화석', layer: 3, rarity: 'legend', price: 360, icon: 'mysteryEgg',
    desc: '매끈한 알 모양 그대로 돌이 된 정체불명의 화석. 안에서 아주 희미한 빛이 돈다는 소문이 있어요.' }
];

window.ITEMS = [
  {
    id: 'clover',
    name: '네잎클로버',
    where: '광장 남쪽 풀밭',
    hint: '광장 남쪽 풀숲, 잔디 사이에서 반짝여요',
    desc: '네 잎을 찾으면 오늘 하루가 조금 더 좋아질지도. 책갈피에 끼워 두고 싶은 초록.',
    x: 22.5, y: 28.4
  },
  {
    id: 'postcard',
    name: '빨간 우체통 엽서',
    where: '우체통 앞',
    hint: '광장 위쪽 빨간 우체통 옆',
    desc: '누군가 부치지 못한 채 남겨 둔 엽서. 뒷면에는 "잘 지내지?" 한 줄이 적혀 있어요.',
    x: 29.8, y: 14.6
  },
  {
    id: 'bread',
    name: '따끈한 단팥빵',
    where: '동네 빵집 앞',
    hint: '차양이 달린 빵집 앞, 왼쪽 창가',
    desc: '갓 나온 단팥빵. 겉은 바삭하고 속은 따뜻해요. 봉투에 손자국이 남아 있어요.',
    x: 16.3, y: 14.6
  },
  {
    id: 'churu',
    name: '길고양이 간식 츄르',
    where: '왼쪽 집 담벼락 벤치',
    hint: '왼쪽 집 담벼락 벤치 근처',
    desc: '치즈 맛 츄르 한 통. 오늘은 길고양이가 보이지 않네요. 내일 다시 와 볼까요.',
    x: 11.2, y: 24.8
  },
  {
    id: 'coin',
    name: '반짝이는 동전',
    where: '광장 우물가',
    hint: '광장 한가운데 우물 옆',
    desc: '누가 떨어뜨린 십 원짜리. 우물에 던져 소원을 빌어도 좋겠어요.',
    x: 32.5, y: 21.6
  },
  {
    id: 'dandelion',
    name: '노란 민들레',
    where: '광장 아래 꽃밭',
    hint: '광장 아래 꽃밭 가장자리',
    desc: '봄 햇살을 닮은 노란 꽃. 후 하고 불면 하얀 씨가 바람에 날아가요.',
    x: 31.6, y: 27.3
  },
  {
    id: 'boat',
    name: '작은 종이배',
    where: '연못 나무다리',
    hint: '연못 나무다리 북쪽 끝',
    desc: '누가 접어 둔 종이배. 물에 띄우면 어디까지 갈까요. 이름표 같은 글씨가 있어요.',
    x: 12.4, y: 29.2
  },
  {
    id: 'key',
    name: '녹슨 옛날 열쇠',
    where: '큰 벚꽃나무 밑',
    hint: '큰 벚꽃나무 뿌리 근처',
    desc: '어떤 문의 열쇠였을까요. 손때가 묻은 작은 쇠. 꽃잎이 하나 붙어 있어요.',
    x: 37.4, y: 34.9
  },
  {
    id: 'camera',
    name: '일회용 필름 카메라',
    where: '연못 전망 벤치',
    hint: '연못을 바라보는 벤치 옆',
    desc: '필름 스무 장이 남아 있어요. 오늘 마을 풍경을 담아 볼까요.',
    x: 15.5, y: 30.4
  },
  {
    id: 'strawberry',
    name: '텃밭 딸기',
    where: '작은 텃밭',
    hint: '울타리 안 텃밭 이랑',
    desc: '새빨간 딸기 한 알. 따서 먹기엔 아까운, 여름의 맛.',
    x: 50.0, y: 19.0
  }
];

/* 🔨 보석 세공 작업대 — 보석 장식 12종 (2026-12-31 ?v=20261231b)
 *    · 박물관 ⛏️ 광산화석존의 🔨 보석 세공 작업대에서 깊은 광산 광물 20종(ORES)을 재료로 만듭니다.
 *    · group : 'furniture'(① 집 꾸미기 장식 가구 5종) · 'good'(② 선물·고가 판매용 공예품 4종) · 'legend'(③ 전설 원석 한정 스페셜 3종)
 *    · kind  : 'furniture' = 성공 시 내 집 가구 보관함(S.owned)으로 / 'good' = 가방(S.inv)으로 (선물·편지 동봉·판매 가능)
 *    · rarity: 'normal'(성공 80%) · 'rare'(성공 55%) · 'legend'(성공 35%) — 🌶️ 중맛 (사용자 확정)
 *    · 레시피(needs·fee)는 public/shop-data.js GEM_RECIPES, 서버 권위 판정은 src/worker.js GEM_ITEMS·GEM_RECIPES·onGemCraft 와 같은 값입니다.
 *    · 아이콘(16×16)은 public/art.js drawGemIcon — 까만 외곽선 없이 재질별 부드러운 동색 마감. */
window.GEM_ITEMS = [
  /* ① 집 꾸미기 장식 가구 5종 — 성공 시 내 집 가구 보관함/배치함으로 지급 */
  { id: 'gem_amethyst_lamp', name: '자수정 무드등', emoji: '🔮', group: 'furniture', kind: 'furniture', rarity: 'normal', chance: 80, price: 500,
    desc: '둥근 자수정 구슬에 은은한 보랏빛이 차오르는 무드등. 침실 한쪽을 포근하게 밝혀 줘요.' },
  { id: 'gem_crystal_vase', name: '투명 수정 꽃병', emoji: '💎', group: 'furniture', kind: 'furniture', rarity: 'normal', chance: 80, price: 520,
    desc: '석영을 깎아 만든 맑고 투명한 꽃병. 꽃 한 송이만 꽂아도 유리처럼 반짝여요.' },
  { id: 'gem_gold_mirror', name: '황금 테두리 거울', emoji: '🪞', group: 'furniture', kind: 'furniture', rarity: 'rare', chance: 55, price: 1200,
    desc: '금 원석을 두드려 만든 화려한 황금 테두리 거울. 방이 한층 넓어 보여요.' },
  { id: 'gem_star_jewelbox', name: '별빛 보석함', emoji: '✨', group: 'furniture', kind: 'furniture', rarity: 'rare', chance: 55, price: 1250,
    desc: '청금석과 토파즈를 박아 밤하늘처럼 반짝이는 보석함. 소소한 보물을 넣어 두기 좋아요.' },
  { id: 'gem_rock_cluster', name: '대형 원석 클러스터', emoji: '🪨', group: 'furniture', kind: 'furniture', rarity: 'rare', chance: 55, price: 1150,
    desc: '자수정이 뾰족뾰족 솟아난 화강암 원석 덩어리. 광산의 기운을 그대로 옮겨 온 듯한 소품이에요.' },

  /* ② 선물·고가 판매용 공예품 4종 — 성공 시 가방으로 지급 (선물·편지 동봉·판매 가능) */
  { id: 'gem_ruby_ring', name: '루비 반지', emoji: '💍', group: 'good', kind: 'good', rarity: 'rare', chance: 55, price: 900,
    desc: '진홍빛 루비를 금테에 물린 반지. 손끝에서 붉은 빛이 조용히 번져요.' },
  { id: 'gem_emerald_necklace', name: '에메랄드 목걸이', emoji: '📿', group: 'good', kind: 'good', rarity: 'rare', chance: 55, price: 940,
    desc: '새잎빛 에메랄드를 은사슬에 매단 목걸이. 목선을 따라 초록빛이 맑게 흐르는 공예품이에요.' },
  { id: 'gem_sapphire_brooch', name: '사파이어 브로치', emoji: '⌚', group: 'good', kind: 'good', rarity: 'rare', chance: 55, price: 980,
    desc: '청금석과 오팔을 겹쳐 물린 브로치. 옷깃에 하나 달면 단정한 멋이 살아나요.' },
  { id: 'gem_mini_crown', name: '마을 미니 왕관', emoji: '👑', group: 'good', kind: 'good', rarity: 'legend', chance: 35, price: 2400,
    desc: '금 원석과 루비·다이아몬드로 두드려 만든 작은 왕관. 마을에서 하나뿐인 자랑거리예요.' },

  /* ③ 전설 원석 한정 스페셜 3종 — 성공 시 내 집 가구 보관함/배치함으로 지급 */
  { id: 'gem_moon_orb', name: '달빛 오르골', emoji: '🌙', group: 'legend', kind: 'furniture', rarity: 'legend', chance: 35, price: 2600,
    desc: '다이아몬드와 오팔로 빚은 달이 도는 오르골. 태엽을 감으면 길게 뻗은 저녁의 선율이 방 안에 번져요.' },
  { id: 'gem_rainbow_mobile', name: '무지개 프리즘 모빌', emoji: '🌈', group: 'legend', kind: 'furniture', rarity: 'legend', chance: 35, price: 2600,
    desc: '에메랄드·오팔·토파즈를 프리즘처럼 매단 모빌. 창가에 걸면 햇살이 무지개빛으로 흩어져요.' },
  { id: 'gem_legend_trophy', name: '전설의 다이아 트로피', emoji: '🏆', group: 'legend', kind: 'furniture', rarity: 'legend', chance: 35, price: 2800,
    desc: '다이아몬드와 금·루비로 완성한 전설의 트로피. 어떤 방에 두어도 시선을 단번에 사로잡아요.' }
];

/* 🎆 폭죽 5종 (2027-01-02 ?v=20270102a) — 동네 잡화점 '🍬 잡화' 탭에서 파는 소모품 (1,000 ~ 3,000코인).
 *    · window.FIREWORKS : 잡화점 판매 목록(STOCK) · 가방 · 서버(worker.js FIREWORK_IDS) · 하늘 연출(game.js)이 같은 id를 씁니다.
 *    · 가방 칸(bagTotal)을 쓰지 않아 가방이 가득 차도 살 수 있어요 — S.inv에 쌓이고 가방에서 [🎆 쏘기]로 사용합니다.
 *    · short : 토스트에 보여 주는 짧은 이름 · desc : 잡화점·가방 설명
 *    · 아이콘(16×16)은 public/art.js drawItem의 fw_* 그림입니다. */
window.FIREWORKS = [
  { id: 'fw_star', name: '별똥별 폭죽', short: '별똥별 폭죽', price: 1000,
    desc: '단발 컬러 스타버스트 · 노랑·하늘·민트 불꽃이 반짝' },
  { id: 'fw_twin', name: '쌍둥이 국화 폭죽', short: '쌍둥이 국화 폭죽', price: 1500,
    desc: '2연발 둥근 국화 불꽃 · 주황·보라 불빛이 나란히' },
  { id: 'fw_heart', name: '핑크 하트 폭죽', short: '하트 폭죽', price: 2000,
    desc: '하늘에 하트 모양으로 크게 퍼지는 핑크·화이트 불꽃' },
  { id: 'fw_willow', name: '금빛 버들 폭포 폭죽', short: '금빛 버들 폭포 폭죽', price: 2500,
    desc: '높이 올라가 길게 흘러내리는 금빛·무지개 꼬리 버들 불꽃' },
  { id: 'fw_finale', name: '그랜드 피날레 폭죽', short: '그랜드 피날레 폭죽', price: 3000,
    desc: '5연발 초대형 멀티 컬러 · 미세한 화면 흔들림과 반짝이 여운' }
];

/* 🧸 인형뽑기 가게 (2027-01-02 ?v=20270102d) — 도트 인형 20종 (일반 10 · 귀함 6 · 희귀 4)
 *    · id 'plush_<key>' — 가방(S.inv · shop-data.js GATHER_ITEMS 등록)과 집 가구(FURNITURE 1×1)에서 같은 id를 씁니다.
 *    · PLUSH_MACHINES[기계번호 0..9] = [인형A, 인형B] — 20종을 중복 없이 두 종씩 배정합니다.
 *    · 등급별 집게 난이도·성공 구간은 서버(src/worker.js CLAW_TIER)가 정합니다.
 *    · 2027-01-02(?v=20270102e) 잡화점 [팔기] — 잡화점 판매가(고정)는 등급별 PLUSH_SELL(일반 150 · 귀함 250 · 희귀 400코인),
 *      집에 가구로 놓아 둔 인형은 제외한 '미배치 여분'만 팔 수 있습니다. */
window.PLUSH_RARITY = {
  common: { label: '일반', color: '#4f9a52', bg: '#def0d6', line: '#b8d3a8' },
  uncommon: { label: '귀함', color: '#3f6fc4', bg: '#dbe5f6', line: '#b0c5e8' },
  epic: { label: '희귀', color: '#c98a1e', bg: '#fbe9c5', line: '#e7cb8e' }
};
// 💰 2027-01-02(?v=20270102e) 잡화점 인형 판매가(고정) — 일반 150 · 귀함 250 · 희귀 400코인
window.PLUSH_SELL = { common: 150, uncommon: 250, epic: 400 };
window.PLUSHIES = [
  { id: 'plush_bear', key: 'bear', name: '곰돌이', rarity: 'common', price: 60, sell: 150, desc: '클래식 1등 인형 · 크림 주둥이' },
  { id: 'plush_rabbit', key: 'rabbit', name: '흰 토끼', rarity: 'common', price: 60, sell: 150, desc: '길쭉 분홍 귀 · 흰 동글 몸' },
  { id: 'plush_shiba', key: 'shiba', name: '시바견', rarity: 'common', price: 60, sell: 150, desc: '눈썹 점 · 크림 볼 시바견' },
  { id: 'plush_calico', key: 'calico', name: '삼색 고양이', rarity: 'common', price: 60, sell: 150, desc: '삼색 얼룩 · 줄무늬 꼬리' },
  { id: 'plush_chick', key: 'chick', name: '병아리', rarity: 'common', price: 60, sell: 150, desc: '노란 솜털 · 작은 주황 부리' },
  { id: 'plush_frog', key: 'frog', name: '개구리', rarity: 'common', price: 60, sell: 150, desc: '볼록 눈두덩이 · 초록 개구리' },
  { id: 'plush_penguin', key: 'penguin', name: '아기 펭귄', rarity: 'common', price: 60, sell: 150, desc: '하얀 얼굴 · 주황 부리와 발' },
  { id: 'plush_duck', key: 'duck', name: '아기 오리', rarity: 'common', price: 60, sell: 150, desc: '넓적 주황 부리 · 아기 오리' },
  { id: 'plush_hamster', key: 'hamster', name: '햄스터', rarity: 'common', price: 60, sell: 150, desc: '해바라기씨 꼭 안고 있기' },
  { id: 'plush_squirrel', key: 'squirrel', name: '다람쥐', rarity: 'common', price: 60, sell: 150, desc: '부슬부슬 큰 꼬리 · 도토리' },
  { id: 'plush_panda', key: 'panda', name: '판다', rarity: 'uncommon', price: 120, sell: 250, desc: '검은 눈 패치 · 하얀 배' },
  { id: 'plush_otter', key: 'otter', name: '수달', rarity: 'uncommon', price: 120, sell: 250, desc: '부채꼴 조개를 꼭 들고 있기' },
  { id: 'plush_seal', key: 'seal', name: '물개', rarity: 'uncommon', price: 120, sell: 250, desc: '몽글몽글 하늘색 · 수염' },
  { id: 'plush_redpanda', key: 'redpanda', name: '레서판다', rarity: 'uncommon', price: 120, sell: 250, desc: '흰 볼 · 줄무늬 꼬리' },
  { id: 'plush_fennec', key: 'fennec', name: '사막여우', rarity: 'uncommon', price: 120, sell: 250, desc: '커다란 귀 · 흰 꼬리 끝' },
  { id: 'plush_pig', key: 'pig', name: '아기 돼지', rarity: 'uncommon', price: 120, sell: 250, desc: '분홍 돼지코 · 꼬불꼬리' },
  { id: 'plush_dragon', key: 'dragon', name: '아기 용', rarity: 'epic', price: 220, sell: 400, desc: '민트빛 아기 용 · 작은 날개와 뿔' },
  { id: 'plush_unicorn', key: 'unicorn', name: '유니콘', rarity: 'epic', price: 220, sell: 400, desc: '무지개 갈기 · 황금 뿔' },
  { id: 'plush_goldbear', key: 'goldbear', name: '황금 곰돌이', rarity: 'epic', price: 220, sell: 400, desc: '반짝이는 황금빛 · 아기 왕관' },
  { id: 'plush_starcat', key: 'starcat', name: '별빛 고양이', rarity: 'epic', price: 220, sell: 400, desc: '네이비 별무늬 · 노란 별눈' }
];
window.PLUSH_MACHINES = [
  ['plush_bear', 'plush_rabbit'],
  ['plush_shiba', 'plush_calico'],
  ['plush_chick', 'plush_duck'],
  ['plush_frog', 'plush_penguin'],
  ['plush_hamster', 'plush_squirrel'],
  ['plush_panda', 'plush_otter'],
  ['plush_seal', 'plush_redpanda'],
  ['plush_fennec', 'plush_pig'],
  ['plush_dragon', 'plush_unicorn'],
  ['plush_goldbear', 'plush_starcat']
];
