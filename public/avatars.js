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

/* ------------------------------------------------------------------ 👕 의상(코디)
 * avatars.js의 20x26 격자 위에 그대로 그려지도록, 색만 갈아 끼우는 게 아니라
 * cut(바지·치마·멜빵·코트)과 collar(티·카라·후드·수트 등)까지 의상마다 바꿔 입습니다.
 *   pal    : top·topDark·topLight(상의), pants·pantsDark(하의·치마), shoe(신발),
 *            inner(셔츠·속옷), accent(리본·벨트·넥타이 같은 포인트)
 *   cut    : pants | skirt | overalls | coat
 *   collar : tee | cara | knit | round | cardi | blouse |
 *            hood | sailor | suit | santa | trench | raincoat | hanbok | zip |
 *            cape | onesie | scarf | captain
 * 의상은 잡화점에서 사서 내 캐릭터 창에서 언제든 갈아입고, 기본 복장('')으로 되돌릴 수 있어요.
 */
window.OUTFITS = [
  {
    id: 'knit_denim', name: '코지 크림 니트&데님', price: 120,
    desc: '보들보들 크림 니트에 청바지를 맞춰 입은 편안한 코디. 어디에나 무난해요.',
    cut: 'pants', collar: 'knit',
    pal: { top: '#e8cfa2', topDark: '#c6a678', topLight: '#f7e7c8',
           pants: '#5b7fae', pantsDark: '#456490', shoe: '#4a3a2e',
           inner: '#fdf7ea', accent: '#dcc59b' }
  },
  {
    id: 'overall_denim', name: '데님 멜빵바지', price: 150,
    desc: '흰 티셔츠 위에 청 멜빵을 걸친 산뜻한 멜빵바지. 가슴 주머니까지 달았어요.',
    cut: 'overalls', collar: 'round',
    pal: { top: '#fbf6ec', topDark: '#ded4c2', topLight: '#ffffff',
           pants: '#6f93bd', pantsDark: '#557aab', shoe: '#3f5a7d',
           inner: '#fbf6ec', accent: '#557aab' }
  },
  {
    id: 'red_overalls', name: '빨간 멜빵옷', price: 220,
    desc: '새빨간 조끼에 파란 반바지, 노란 허리띠와 금색 단추를 단 멜빵옷. 밀짚모자를 함께 쓰면 바다로 나갈 준비가 끝나요.',
    cut: 'overalls', collar: 'round',
    pal: { top: '#d8392f', topDark: '#ad231c', topLight: '#f4675a',
           pants: '#3e6fbf', pantsDark: '#2b5296', shoe: '#a8703c',
           inner: '#fbf3e2', accent: '#f0c53f' }
  },
  {
    id: 'cardi_skirt', name: '핑크 카디건&치마', price: 180,
    desc: '살구빛 핑크 가디건에 크림색 주름치마를 맞춰 입은 산봄 코디.',
    cut: 'skirt', collar: 'cardi',
    pal: { top: '#f4a8b8', topDark: '#d9879b', topLight: '#ffc9d5',
           pants: '#f0e0ca', pantsDark: '#d3c0a4', shoe: '#9c6b56',
           inner: '#fdf3e8', accent: '#f6e3c8' }
  },
  {
    id: 'mint_hoodie', name: '민트 후드티', price: 160,
    desc: '머리 뒤로 툭 내려온 민트 후드에 끈까지 달린 편한 후드티.',
    cut: 'pants', collar: 'hood',
    pal: { top: '#9fd8c4', topDark: '#79b8a3', topLight: '#c6efdf',
           pants: '#4f6274', pantsDark: '#3d4d5c', shoe: '#333a41',
           inner: '#eef8f3', accent: '#f5f1e4' }
  },
  {
    id: 'sailor_look', name: '세일러 카라룩', price: 170,
    desc: '남색 네모 깃에 흰 줄과 빨간 리본. 바다가 생각나는 세일러 코디.',
    cut: 'skirt', collar: 'sailor',
    pal: { top: '#f7f4ec', topDark: '#2f4877', topLight: '#ffffff',
           pants: '#2f4877', pantsDark: '#22345a', shoe: '#43302a',
           inner: '#ffffff', accent: '#d4514e' }
  },
  {
    id: 'rain_coat', name: '노란 우비&장화', price: 200,
    desc: '비 오는 날 딱 좋은 노란 우비와 장화. 밑단에 반사 줄까지 있어요.',
    cut: 'coat', collar: 'raincoat',
    pal: { top: '#f3c93e', topDark: '#d3a62a', topLight: '#ffe27a',
           pants: '#f3c93e', pantsDark: '#d3a62a', shoe: '#e0a92b',
           inner: '#ffe27a', accent: '#f4f1e2' }
  },
  {
    id: 'bear_pajama', name: '포근 곰돌이 잠옷', price: 140,
    desc: '곰발바닥 무늬가 콕콕 박힌 베이지 잠옷. 흰 시보리로 소매·발목을 조았어요.',
    cut: 'pants', collar: 'round',
    pal: { top: '#dcc09a', topDark: '#b99a74', topLight: '#f0dcc0',
           pants: '#dcc09a', pantsDark: '#b99a74', shoe: '#8f7458',
           inner: '#f0dcc0', accent: '#6f5238' }
  },
  {
    id: 'santa_coat', name: '산타 코트', price: 350,
    desc: '흰 털 깃과 밑단, 반짝 버클 벨트를 두른 빨간 산타 코트. 12월 한정 기분!',
    cut: 'coat', collar: 'santa',
    pal: { top: '#c94a45', topDark: '#a13330', topLight: '#e8706a',
           pants: '#c94a45', pantsDark: '#a13330', shoe: '#2b2b33',
           inner: '#f7f3ea', accent: '#fbf7ee' }
  },
  {
    id: 'trench_coat', name: '트렌치 코트', price: 280,
    desc: '어깨 라펠과 허리 벨트가 멋스러운 카멜빛 트렌치 코트.',
    cut: 'coat', collar: 'trench',
    pal: { top: '#c9a97c', topDark: '#a98a5f', topLight: '#e3c9a4',
           pants: '#4a4238', pantsDark: '#38312a', shoe: '#33291f',
           inner: '#f3e7d3', accent: '#8a6a45' }
  },
  {
    id: 'black_suit', name: '블랙 정장 수트', price: 300,
    desc: '단정한 검정 수트에 흰 셔츠와 붉은 넥타이. 오늘은 멋 부리는 날.',
    cut: 'pants', collar: 'suit',
    pal: { top: '#31353f', topDark: '#232630', topLight: '#4b5160',
           pants: '#2a2d36', pantsDark: '#20232a', shoe: '#1c1c22',
           inner: '#f6f4ee', accent: '#a8404c' }
  },
  {
    id: 'hanbok', name: '분홍 저고리 한복', price: 350,
    desc: '흰 동정 깃과 고름을 단 분홍 저고리에 남색 치마. 명절에 입고 싶은 한복.',
    cut: 'skirt', collar: 'hanbok',
    pal: { top: '#f3a7b6', topDark: '#d9879b', topLight: '#ffd0da',
           pants: '#3f5187', pantsDark: '#2e3d69', shoe: '#f2ebdc',
           inner: '#ffffff', accent: '#d4514e' }
  },
  {
    id: 'blouse_skirt', name: '라벤더 블라우스&치마', price: 190,
    desc: '보랏빛 블라우스에 자줏빛 치마를 맞춘 차분한 코디. 목엔 작은 리본.',
    cut: 'skirt', collar: 'blouse',
    pal: { top: '#cfc6ec', topDark: '#aaa0d0', topLight: '#e7e1fa',
           pants: '#6d5a86', pantsDark: '#55446b', shoe: '#6e4a6a',
           inner: '#fdf8ff', accent: '#b26b8a' }
  },
  {
    id: 'track_suit', name: '스포티 트랙복', price: 130,
    desc: '몸에 붙는 지퍼 재킷에 옆줄 트랙팬츠. 가볍게 뛰어놀기 좋은 옷.',
    cut: 'pants', collar: 'zip',
    pal: { top: '#4f7bb5', topDark: '#3a5c8e', topLight: '#7aa3d4',
           pants: '#3a4a63', pantsDark: '#2c3a4f', shoe: '#f2f2f2',
           inner: '#f2f2f2', accent: '#ffffff' }
  },
  // 🎄 2026-12-18 겨울 코스튬 5종 — 모자와 따로 골라 입어요(모자 제외)
  {
    id: 'rudolph_cape', name: '루돌프 망토복', price: 260,
    desc: '크림색 털 트리밍을 두른 갈색 포근 망토에 겨울 부츠를 맞춘 코디. 가슴엔 빨간 방울 단추가 달려 있어요.',
    cut: 'coat', collar: 'cape',
    pal: { top: '#a4713f', topDark: '#83562c', topLight: '#c09362',
           pants: '#8a5c33', pantsDark: '#6d4626', shoe: '#5a3b25',
           inner: '#f8ecd6', accent: '#d9534a', furDark: '#e3ceac' }
  },
  {
    id: 'dino_onesie', name: '공룡 잠옷', price: 220,
    desc: '연두빛 한 벌 우주복 잠옷. 배는 크림색으로 포근하고 등줄기와 꼬리에는 작은 공룡 돌기가 솟아 있어요.',
    cut: 'pants', collar: 'onesie',
    pal: { top: '#8fc866', topDark: '#6aa64a', topLight: '#b9e28d',
           pants: '#8fc866', pantsDark: '#6aa64a', shoe: '#74ad52',
           inner: '#f4eca6', accent: '#5a9a41', bellyDark: '#ddd486', spikeLight: '#d6efaa' }
  },
  {
    id: 'detective_coat', name: '탐정 체크 케이프 코트', price: 290,
    desc: '브라운 체크 무늬의 셜록 케이프 코트에 흰 셔츠와 넥타이, 갈색 바지와 구두. 돋보기가 생각나는 탐정 코디.',
    cut: 'coat', collar: 'trench',
    pal: { top: '#a27e52', topDark: '#7f6039', topLight: '#c8a878',
           pants: '#6b5138', pantsDark: '#523d29', shoe: '#4a3626',
           inner: '#f6efe0', accent: '#8a4238' }
  },
  {
    id: 'snowman_knit', name: '눈사람 스웨터', price: 200,
    desc: '하늘색 겨울 니트 앞면에 눈사람이 콕 박힌 스웨터. 빨간 목도리를 두르고 어두운 바지에 털부츠를 신었어요.',
    cut: 'pants', collar: 'scarf',
    pal: { top: '#8fc4e8', topDark: '#6a9ec7', topLight: '#bfe0f5',
           pants: '#3f4f6a', pantsDark: '#2f3c52', shoe: '#6d4a30',
           inner: '#fdfbf3', accent: '#d9534a', scarfDark: '#b23f38',
           bootFur: '#f5ead6', snowHat: '#3d3d4a', carrot: '#e8873a' }
  },
  {
    id: 'pirate_coat', name: '해적 선장 코트', price: 320,
    desc: '금색 테두리와 단추를 두른 남색 롱코트, 빨간 허리띠, 검정 부츠. 오늘은 바다의 선장님이에요.',
    cut: 'coat', collar: 'captain',
    pal: { top: '#2f3f6b', topDark: '#222d4f', topLight: '#4a5d8e',
           pants: '#2a2f45', pantsDark: '#1f2336', shoe: '#1d1b1c',
           inner: '#f4ecd8', accent: '#e8c14e', sash: '#b83a34' }
  },
  // 🦑 2026-12-21 동물·스포츠 코스튬 5종 (오징어·꽃게·판다·코끼리·아스날 유니폼)
  {
    id: 'squid_suit', name: '오징어 코스튬', price: 260,
    desc: '연분홍과 하양이 몽글몽글한 오징어 코스튬. 동글동글한 몸통 아래로 말랑한 오징어 다리가 뻗어 있어요.',
    cut: 'pants', collar: 'onesie',
    pal: { top: '#f6bdd0', topDark: '#dc93ad', topLight: '#ffe2eb',
           pants: '#f9d3e0', pantsDark: '#e7aec2', shoe: '#ef83a8',
           inner: '#fff7fb', accent: '#ef83a8', bellyDark: '#f3c4d5' }
  },
  {
    id: 'crab_suit', name: '꽃게 코스튬', price: 260,
    desc: '주황빛 꽃게 등딱지 무늬가 선명한 통통한 코스튬. 양옆 집게발과 콕콕 박힌 무늬가 귀여워요.',
    cut: 'pants', collar: 'onesie',
    pal: { top: '#f2692b', topDark: '#c8451b', topLight: '#ff9c5f',
           pants: '#e85a27', pantsDark: '#bf401a', shoe: '#f59a52',
           inner: '#ffe7c0', accent: '#fff3d9', shellDark: '#a83213' }
  },
  {
    id: 'panda_suit', name: '판다 잠옷', price: 240,
    desc: '흑백 대비가 귀여운 포근한 판다 잠옷. 검정 팔·다리와 하얀 배가 통통해 보여요.',
    cut: 'pants', collar: 'onesie',
    pal: { top: '#fbf8f1', topDark: '#d9d4c9', topLight: '#ffffff',
           pants: '#2f2f36', pantsDark: '#1d1d23', shoe: '#25252b',
           inner: '#ffffff', accent: '#2b2b31' }
  },
  {
    id: 'elephant_suit', name: '코끼리 코스튬', price: 250,
    desc: '포근한 하늘회색 코끼리 코스튬. 밝은 배와 발끝, 꼬리까지 살랑살랑 움직여요.',
    cut: 'pants', collar: 'onesie',
    pal: { top: '#a9bccf', topDark: '#869bb0', topLight: '#cbdbe9',
           pants: '#a3b7cb', pantsDark: '#8096ab', shoe: '#748ba1',
           inner: '#e3ebf2', accent: '#f2b8bd', tail: '#6f8599' }
  },
  {
    id: 'arsenal_uniform', name: '아스날 유니폼', price: 280,
    desc: '빨간 몸통에 하얀 소매를 잇댄 클래식 홈 유니폼. 하얀 반바지와 빨강·하양 축구 양말, 축구화까지 갖췄어요.',
    cut: 'pants', collar: 'round',
    pal: { top: '#dc1e28', topDark: '#ad131b', topLight: '#ff5a60',
           pants: '#f8f6f0', pantsDark: '#d5d0c3', shoe: '#26262c',
           inner: '#ffffff', accent: '#e8c14e',
           sleeve: '#ffffff', sleeveDark: '#d6d1c6', sock: '#dc1e28', sockDark: '#a8131a' }
  },
  // ⚽ 바이에른 뮌헨 유니폼 — 1안 · 올레드 홈(딥 바이에른 레드 통일 + 흰 포인트). 아스날(흰 소매·흰 반바지)과 구분되는 빨간 소매·빨간 반바지.
  {
    id: 'bayern_uniform', name: '바이에른 뮌헨 유니폼', price: 280,
    desc: '딥 바이에른 레드 상의·반바지·양말에 어깨·바지 흰 포인트, 파랑·흰 배지 도트와 등번호 3을 넣은 올레드 홈 유니폼.',
    cut: 'pants', collar: 'round',
    pal: { top: '#dc052d', topDark: '#9c021f', topLight: '#ee264b',
           pants: '#dc052d', pantsDark: '#9c021f', shoe: '#26262c',
           inner: '#f8f6f0', accent: '#0066b2',
           sleeve: '#dc052d', sleeveDark: '#9c021f', sock: '#dc052d', sockDark: '#9c021f' }
  },
  // 🐑 2027 정미년(붉은 양의 해) 새해 한정 — 1월 1일·2일 접속 선물로 받는 붉은양 코스튬(몸통) · 잡화점에서는 팔지 않습니다(giftOnly)
  //    · 2027-01-01f: 후드(모자 슬롯 red_sheep_hood)와 몸통(의상 슬롯)으로 분리 — 단독으로 입으면 내 원래 머리·얼굴 그대로
  {
    id: 'red_sheep_suit', name: '붉은양 코스튬', price: 0, giftOnly: true,
    desc: '붉은 양의 해를 맞아 새해 선물로 받은 포근한 붉은양 코스튬의 몸통. 양털 몸통과 크림색 배, 골드 벨 목걸이, 동글 꼬리가 있어요. 붉은양 후드와 함께 입으면 한 벌의 양 코스튬이 돼요.',
    cut: 'pants', collar: 'onesie',
    art: 'sheep'
  },
  // 🐑 2027 새해 — 2027-01-01 00:00:00 KST(서버 시각)부터 잡화점 의상 탭에서 150코인 상시 판매하는 흰양(크림양) 코스튬 몸통
  //    · releaseAt(2026-12-31T15:00:00Z = 2027-01-01 00:00 KST) 전에는 잡화점 목록에 보이지 않습니다 — game.js가 서버 시각으로 판정합니다.
  {
    id: 'cream_sheep_suit', name: '흰양 코스튬', price: 150,
    releaseAt: Date.parse('2026-12-31T15:00:00.000Z'),
    desc: '포근한 크림빛 양털 코스튬의 몸통. 새하얀 배와 빨간 리본, 동글 꼬리가 있어요. 흰양 후드와 함께 입으면 한 벌의 양 코스튬이 돼요.',
    cut: 'pants', collar: 'onesie',
    art: 'sheep_cream'
  },
  // 🐷 2027-01-01k 아기돼지 코스튬 몸통 — 동네 잡화점 의상 탭에서 150코인 상시 판매(후드 pig_hood는 모자 탭 150코인)
  {
    id: 'pig_suit', name: '아기돼지 코스튬', price: 150,
    desc: '크림 배와 꼬불꼬불 꼬리가 포인트인 분홍 아기돼지 코스튬. 아기돼지 후드와 함께 입으면 한 벌의 아기돼지 코스튬이 돼요.',
    cut: 'pants', collar: 'onesie',
    art: 'pig_c'
  }
];

/* ------------------------------------------------------------------ 💇 머리 모양·색
 * 미용실에서 고를 수 있는 23종 헤어스타일입니다.
 * 앞의 6종은 처음부터 있던 기본 머리(spike·calm·buzz·pony·bun·long) 그대로고,
 * 그다음 6종(highpony·wave·wolf·twin·part·bob)이 새로 그린 머리,
 * 그다음 3종(pompadour·comma·twoblock)이 남자 머리(포마드·쉼표 머리·투블럭 숏컷)예요.
 * 2026-12-25에 8종(asperm·dandy·slickback·lowbun·halfup·doublebun·heihachi·mohawk)을 더하고
 * part(가르마 펌)·twoblock(투블럭 숏컷)을 둥근 두상으로 다듬어 모두 23종이 됐습니다 —
 *   asperm    : 부드러운 6:4 가르마 애즈펌
 *   dandy     : 눈썹 위 가벼운 시스루 일자 뱅의 댄디컷
 *   slickback : 이마를 드러내고 깔끔하게 넘긴 올백
 *   lowbun    : 매끈하게 떨어지는 옆선과 목 뒤 낮은 번(핑크 머리끈)
 *   halfup    : 귀까지 덮는 긴 머리에 납작한 클래식 왕리본(앞·옆·뒤 같은 높이)
 *   doublebun : 머리 양옆 위 동글동글 만두머리 2개(금색 머리끈)
 *   heihachi  : 반짝이는 민머리 정수리 + 양옆 위로 솟은 불꽃 날개 2개
 *   mohawk    : 은은한 옆머리 밀림 톤 + 가운데 세운 스트립
 * 저장된 값이 없으면 아바타의 기본 머리(avatars.js 첫 표의 hair)를 그대로 씁니다.
 */
window.HAIR_STYLES = [
  { id: 'spike', name: '스파이키', tag: '기본' },
  { id: 'calm', name: '단정 컷', tag: '기본' },
  { id: 'buzz', name: '스포츠 컷', tag: '기본' },
  { id: 'pony', name: '포니테일', tag: '기본' },
  { id: 'bun', name: '동글 똥머리', tag: '기본' },
  { id: 'long', name: '긴 생머리', tag: '기본' },
  { id: 'highpony', name: '하이 포니테일' },
  { id: 'wave', name: '웨이브 롱' },
  { id: 'wolf', name: '레이어드 컷' },
  { id: 'twin', name: '트윈테일' },
  { id: 'part', name: '가르마 펌' },
  { id: 'bob', name: '단발 보브' },
  { id: 'pompadour', name: '포마드 리젠트', tag: '남자' },
  { id: 'comma', name: '쉼표 머리', tag: '남자' },
  { id: 'twoblock', name: '투블럭 숏컷', tag: '남자' },
  { id: 'asperm', name: '애즈펌', tag: '남자' },
  { id: 'dandy', name: '시스루 댄디컷', tag: '남자' },
  { id: 'slickback', name: '슬릭 백', tag: '남자' },
  { id: 'lowbun', name: '로우번', tag: '여자' },
  { id: 'halfup', name: '반묶음 리본', tag: '여자' },
  { id: 'doublebun', name: '양갈래 만두', tag: '여자' },
  { id: 'heihachi', name: '헤이아치 컷', tag: '개성' },
  { id: 'mohawk', name: '모히칸', tag: '개성' }
];

/* 머리 색 — 빈 id('')는 아바타마다 정해진 원래 머리색입니다. */
window.HAIR_COLORS = [
  { id: '', name: '원래 머리색' },
  { id: 'black', name: '흑발', base: '#2f2f3a', dark: '#1b1b24', light: '#4e4e60' },
  { id: 'darkbrown', name: '다크브라운', base: '#4a3222', dark: '#2f2016', light: '#6d4a32' },
  { id: 'milkbrown', name: '밀크브라운', base: '#a87a52', dark: '#855c3a', light: '#c99f74' },
  { id: 'blonde', name: '금발', base: '#e6c877', dark: '#c3a250', light: '#f7e4a4' },
  { id: 'ashgrey', name: '애쉬그레이', base: '#9a9aa6', dark: '#74747f', light: '#c2c2cc' },
  { id: 'redwine', name: '레드와인', base: '#7d2c3e', dark: '#571b28', light: '#a14457' },
  { id: 'rosepink', name: '로즈핑크', base: '#e07a9a', dark: '#bb5877', light: '#f5a8c1' },
  { id: 'lavender', name: '라벤더', base: '#b2a0dc', dark: '#8f7cbb', light: '#d3c5f3' },
  { id: 'skyblue', name: '스카이블루', base: '#7cb6de', dark: '#5794bf', light: '#a9d9f3' },
  { id: 'mint', name: '민트', base: '#7fd6ba', dark: '#5ab298', light: '#a8f0da' }
];

(function () {
  'use strict';

  const W = 20, H = 26;
  const LINE = '#3a2a24';
  const OUTFIT_BY_ID = {};
  const HAIR_STYLE_BY_ID = {};
  (window.HAIR_STYLES || []).forEach(function (s) { HAIR_STYLE_BY_ID[s.id] = s; });
  const HAIR_COLOR_BY_ID = {};
  (window.HAIR_COLORS || []).forEach(function (c) { HAIR_COLOR_BY_ID[c.id] = c; });
  (window.OUTFITS || []).forEach(function (o) { OUTFIT_BY_ID[o.id] = o; });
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
      } else if (cut === 'coat') {
        // 코트 — 밑단이 발목까지 내려와 다리는 가리고, 발목과 신발만 보인다
        if (f1) {
          g.row(21, 8, 9, SK);
          g.row(22, 7, 9, SH);
          g.row(21, 11, 12, SK);
          g.row(22, 12, 15, SH);
        } else if (f2) {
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
      if (cut === 'coat') {
        // 코트 밑단 — 다리는 가리고 몸통과 같은 폭으로 곱게 떨어집니다
        g.row(19, 7, 14, B);
        g.row(20, 7, 14, B);
        g.set(7, 19, D); g.set(14, 19, D);
        g.row(20, 8, 14, D);
      }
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
      if (p.outfit) drawOutfitDetail(g, p, view, frame);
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
    } else if (cut === 'coat') {
      // 코트 — 밑단에 가려 발목·신발만 보인다
      if (f1) {
        g.row(21, 5, 7, SK);
        g.row(22, 5, 7, SH);
      } else {
        g.row(21, 6, 8, SK);
        g.row(22, 6, 8, SH);
      }
      if (f2) {
        g.row(21, 12, 14, SK);
        g.row(22, 12, 14, SH);
      } else {
        g.row(21, 11, 13, SK);
        g.row(22, 11, 13, SH);
      }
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
    if (cut === 'coat') {
      // 코트 밑단 — 다리는 가리고 몸통과 같은 폭으로 곱게 떨어집니다
      g.row(19, 6, 13, B);
      g.row(20, 6, 13, B);
      g.set(6, 19, D); g.set(13, 19, D);
      g.set(6, 20, D); g.set(13, 20, D);
      g.row(20, 7, 12, D);
    }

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
      if (p.outfit) drawOutfitDetail(g, p, view, frame);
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
    } else if (collar === 'hood') {
      // 후드 — 목 뒤로 둘러 내려온 두툼한 깃과 앞으로 늘어진 끈
      g.rect(7, 14, 6, 1, B);
      g.set(9, 15, D);
      g.set(10, 15, D);
      g.set(9, 16, p.accent); g.set(11, 16, p.accent);
      g.set(9, 17, p.accent); g.set(11, 17, p.accent);
      g.set(9, 18, D); g.set(11, 18, D);
    } else if (collar === 'zip') {
      // 지퍼 재킷 — 목까지 올라온 깃과 가운데 지퍼
      g.set(8, 14, D); g.set(11, 14, D);
      g.set(9, 15, D); g.set(10, 15, D);
      g.set(10, 16, p.accent); g.set(10, 17, p.accent); g.set(10, 18, p.accent);
    } else if (collar === 'suit') {
      // 수트 — 흰 셔츠 깃 사이로 내려오는 넥타이와 어깨 라펠
      g.set(7, 15, L); g.set(12, 15, D);
      g.set(9, 15, p.inner); g.set(10, 15, p.inner);
      g.set(8, 15, D); g.set(11, 15, D);
      g.set(9, 16, p.inner); g.set(10, 16, p.inner);
      g.set(8, 16, D); g.set(11, 16, D);
      g.set(9, 17, p.accent); g.set(10, 17, p.accent);
      g.set(9, 18, p.accent); g.set(10, 18, p.accent);
      g.set(9, 19, p.accent);
    } else if (collar === 'santa') {
      // 산타 — 목을 감싸는 흰 털 깃
      g.rect(7, 14, 6, 1, p.accent);
      g.set(8, 15, p.accent); g.set(11, 15, p.accent);
      g.set(9, 15, D); g.set(10, 15, D);
    } else if (collar === 'trench') {
      // 트렌치 — 벌어진 라펠과 안쪽 셔츠
      g.set(8, 14, L); g.set(11, 14, L);
      g.set(9, 15, p.inner); g.set(10, 15, p.inner);
      g.set(8, 15, D); g.set(11, 15, D);
      g.set(9, 16, p.inner); g.set(10, 16, p.inner);
      g.set(8, 16, D); g.set(11, 16, D);
      g.set(9, 17, D); g.set(10, 17, D);
    } else if (collar === 'raincoat') {
      // 우비 — 목까지 올라온 깃과 단추 여밈
      g.rect(7, 14, 6, 1, B);
      g.set(9, 14, D); g.set(10, 14, D);
      g.set(9, 16, D); g.set(10, 17, D); g.set(9, 18, D);
    } else if (collar === 'hanbok') {
      // 한복 저고리 — 흰 동정 깃이 V로 내려오고 고름이 늘어진다
      g.set(8, 14, p.inner); g.set(11, 14, p.inner);
      g.set(9, 15, p.inner); g.set(10, 15, p.inner);
      g.set(9, 16, p.inner); g.set(10, 16, p.inner);
      g.set(11, 16, p.accent); g.set(12, 16, p.accent);
      g.set(12, 17, p.accent); g.set(12, 18, p.accent);
    } else if (collar === 'sailor') {
      // 세일러 — 어깨를 덮는 남색 네모 깃과 흰 셔츠, 빨간 리본
      g.set(8, 14, D); g.set(11, 14, D);
      g.set(7, 15, D); g.set(8, 15, D);
      g.set(11, 15, D); g.set(12, 15, D);
      g.set(9, 15, SKD); g.set(10, 15, SKD);
      g.set(8, 16, D); g.set(11, 16, D);
      g.set(9, 16, p.inner); g.set(10, 16, p.inner);
      g.set(9, 17, p.accent); g.set(10, 17, p.accent); g.set(11, 17, p.accent);
      g.set(10, 18, p.accent);
    }
    if (p.outfit) drawOutfitDetail(g, p, view, frame);
  }

  /* ------------------------------------------------ 👕 의상 디테일 (cut·collar 별 소품)
   * 의상마다 cut(바지·치마·멜빵·코트)과 collar(티·후드·수트…)가 달라 몸통·깃 모양은
   * drawBody가 그리고, 여기서는 멜빵 끈·벨트·흰 털·주름·옆줄 같은 소품을 덧그립니다. */
  function drawOutfitDetail(g, p, view, frame) {
    const id = p.outfit;
    if (!id) return;
    const B = p.top, D = p.topDark, L = p.topLight;
    const P = p.pants, PD = p.pantsDark, SH = p.shoe;
    const A = p.accent || L;
    const IN = p.inner || L;
    const down = view === 'down', up = view === 'up';
    const f1 = frame === 1, f2 = frame === 2;

    // 소매(팔)만 다른 색으로 통째로 덧칠하는 도우미 — 래글런 유니폼·판다 잠옷처럼 소매 색이 다를 때
    const paintSleeves = function (cl, cd) {
      if (view === 'side') {
        if (f1) {
          g.set(13, 16, cl); g.set(13, 17, cl);
          g.set(14, 16, cd); g.set(14, 17, cd);
        } else if (f2) {
          g.set(10, 16, cl); g.set(10, 17, cl);
          g.set(11, 16, cd); g.set(11, 17, cd);
          g.set(12, 18, cd);
        } else {
          g.set(12, 16, cl); g.set(12, 17, cl);
          g.set(13, 16, cd); g.set(13, 17, cd);
          g.set(11, 18, cd);
        }
        return;
      }
      const offL = f2 ? -1 : (f1 ? 1 : 0);
      const offR = f1 ? -1 : (f2 ? 1 : 0);
      if (offL < 0) { g.set(6, 15, cl); g.set(6, 16, cl); }
      else if (offL > 0) { g.set(6, 17, cl); g.set(6, 18, cl); }
      else { g.set(6, 16, cl); g.set(6, 17, cl); }
      if (offR < 0) { g.set(13, 15, cd); g.set(13, 16, cd); }
      else if (offR > 0) { g.set(13, 17, cd); g.set(13, 18, cd); }
      else { g.set(13, 16, cd); g.set(13, 17, cd); }
    };

    switch (id) {
      /* ---------------- 멜빵바지 — 어깨 끈과 가슴 받침 */
      case 'overall_denim': {
        if (down) {
          g.set(8, 14, P); g.set(11, 14, P);
          g.rect(8, 15, 4, 3, P);
          g.set(8, 15, PD); g.set(11, 15, PD);
          g.set(9, 16, PD); g.set(10, 16, PD);
          g.set(8, 17, PD); g.set(11, 17, PD);
        } else if (up) {
          g.set(8, 14, P); g.set(11, 14, P);
          g.row(15, 8, 11, P);
          g.set(8, 16, P); g.set(11, 16, P);
          g.row(16, 8, 11, PD);
          g.set(8, 17, PD); g.set(11, 17, PD);
        } else {
          g.set(10, 14, P); g.set(11, 14, P);
          g.set(12, 15, P); g.set(12, 16, P);
          g.set(12, 17, PD);
        }
        break;
      }

      /* ---------------- 빨간 멜빵옷 — 어깨로 넘어가는 파란 멜빵 끈·금색 단추·노란 허리띠 */
      case 'red_overalls': {
        const GOLD = '#f0c53f', GOLDD = '#c99a22';
        if (down) {
          // 가슴 바깥쪽으로 곧게 내려오는 멜빵 끈 (가운데는 빨간 조끼가 보이게)
          g.set(7, 14, P); g.set(12, 14, P);
          g.set(7, 15, P); g.set(12, 15, P);
          g.set(7, 16, P); g.set(12, 16, P);
          g.set(7, 17, GOLD); g.set(12, 17, GOLD);  // 끈을 잡아 주는 금색 단추
          g.row(18, 7, 12, A);                      // 노란 허리띠
          g.set(9, 18, GOLDD); g.set(10, 18, GOLDD);
        } else if (up) {
          g.set(7, 14, P); g.set(12, 14, P);
          g.set(7, 15, P); g.set(12, 15, P);
          g.set(7, 16, P); g.set(12, 16, P);
          g.set(7, 17, GOLD); g.set(12, 17, GOLD);
          g.row(18, 7, 12, A);
        } else {
          g.set(10, 14, P); g.set(11, 14, P);
          g.set(12, 15, P); g.set(12, 16, P);
          g.set(12, 17, GOLD);
          g.row(18, 8, 11, A);
          g.set(10, 18, GOLDD);
        }
        break;
      }

      /* ---------------- 니트 — 밑단·소매의 골 */
      case 'knit_denim': {
        if (down || up) {
          g.set(7, 18, D); g.set(10, 18, D); g.set(13, 18, D);
        } else {
          g.set(9, 18, D); g.set(12, 18, D);
        }
        break;
      }

      /* ---------------- 카디건&치마 — 치마 주름과 단추 */
      case 'cardi_skirt': {
        if (down) {
          g.set(10, 16, A); g.set(10, 17, A);
          g.set(8, 19, PD); g.set(8, 20, PD);
          g.set(11, 19, PD); g.set(11, 20, PD);
        } else if (up) {
          g.set(8, 19, PD); g.set(8, 20, PD);
          g.set(11, 19, PD); g.set(11, 20, PD);
          g.set(9, 16, D);
        } else {
          g.set(9, 19, PD); g.set(9, 20, PD);
          g.set(12, 19, PD); g.set(12, 20, PD);
        }
        break;
      }

      /* ---------------- 후드티 — 등 뒤로 내려온 후드 */
      case 'mint_hoodie': {
        if (up) {
          g.row(14, 7, 12, B);
          g.row(15, 8, 11, B);
          g.set(7, 14, L); g.set(12, 14, D);
          g.row(16, 9, 10, D);
        } else if (down) {
          g.set(6, 17, D); g.set(13, 17, D);   // 소매 시보리
        } else {
          g.set(7, 14, B); g.set(7, 15, B); g.set(8, 14, B);
          g.set(6, 15, D);
          g.set(9, 18, D);
        }
        break;
      }

      /* ---------------- 세일러 — 등판의 네모 깃과 치마 주름 */
      case 'sailor_look': {
        if (up) {
          g.row(15, 7, 12, D);
          g.row(16, 7, 12, D);
          g.row(17, 7, 12, D);
          g.row(17, 8, 11, IN);
        } else if (down) {
          g.set(8, 19, PD); g.set(8, 20, PD);
          g.set(11, 19, PD); g.set(11, 20, PD);
        } else {
          g.set(10, 14, D); g.set(11, 14, D);
          g.set(12, 15, D);
          g.set(11, 16, IN);
          g.set(11, 17, A);
          g.set(9, 19, PD); g.set(12, 19, PD);
        }
        break;
      }

      /* ---------------- 우비 — 밑단 반사 줄과 노란 장화 */
      case 'rain_coat': {
        if (down) {
          g.row(20, 6, 13, A);
          g.set(8, 18, PD); g.set(11, 18, PD);
          if (f1) g.row(21, 5, 7, SH); else g.row(21, 6, 8, SH);
          if (f2) g.row(21, 12, 14, SH); else g.row(21, 11, 13, SH);
        } else if (up) {
          g.row(20, 6, 13, A);
        } else {
          g.row(20, 7, 14, A);
          if (f1) { g.row(21, 8, 9, SH); g.row(21, 11, 12, SH); }
          else { g.row(21, 9, 10, SH); g.row(21, 11, 12, SH); }
        }
        break;
      }

      /* ---------------- 곰돌이 잠옷 — 콕콕 박힌 곰발바닥 무늬와 흰 시보리 */
      case 'bear_pajama': {
        const CW = '#fdf4e2';
        if (down) {
          g.set(7, 16, A); g.set(8, 16, A);     // 곰발바닥
          g.set(7, 17, A); g.set(8, 17, A);
          g.set(11, 18, A); g.set(12, 18, A);
          g.set(9, 15, CW); g.set(10, 15, CW);   // 동그란 깃
          g.set(6, 17, CW); g.set(13, 17, CW);   // 소매 시보리
          g.set(8, 20, CW); g.set(11, 20, CW);   // 발목 시보리
        } else if (up) {
          g.set(7, 16, A); g.set(8, 16, A);
          g.set(11, 17, A); g.set(12, 17, A);
          g.set(6, 17, CW); g.set(13, 17, CW);
          g.set(8, 20, CW); g.set(11, 20, CW);
        } else {
          g.set(8, 16, A); g.set(8, 17, A);
          g.set(11, 18, A);
          g.set(13, 17, CW);
          g.set(9, 20, CW);
        }
        break;
      }

      /* ---------------- 산타 코트 — 흰 털 밑단·소매와 벨트 */
      case 'santa_coat': {
        const belt = '#2f2b2f', buckle = '#e8c14e';
        if (down) {
          g.set(7, 16, A); g.set(12, 16, A);   // 흰 털 깃이 어깨까지
          g.set(6, 17, A); g.set(13, 17, A);   // 소매 털
          g.row(18, 7, 12, belt);
          g.set(9, 18, buckle); g.set(10, 18, buckle);
          g.row(20, 6, 13, A);                 // 밑단 털
        } else if (up) {
          g.set(7, 16, A); g.set(12, 16, A);
          g.set(6, 17, A); g.set(13, 17, A);
          g.row(18, 7, 12, belt);
          g.row(20, 6, 13, A);
        } else {
          g.set(13, 17, A);
          g.row(18, 7, 13, belt);
          g.set(8, 18, buckle);
          g.row(20, 7, 14, A);
        }
        break;
      }

      /* ---------------- 트렌치 코트 — 어깨 견장과 허리 벨트 */
      case 'trench_coat': {
        const belt = A, buckle = '#f0dcae';
        if (down) {
          g.set(7, 15, L); g.set(12, 15, D);
          g.set(7, 16, D); g.set(12, 16, D);
          g.row(18, 7, 12, belt);
          g.set(9, 18, buckle); g.set(10, 18, buckle);
          g.set(9, 17, D); g.set(10, 17, D);
          g.set(8, 19, D); g.set(11, 19, D);
        } else if (up) {
          g.set(7, 15, D); g.set(12, 15, D);
          g.row(18, 7, 12, belt);
          g.set(9, 17, D);
        } else {
          g.set(11, 15, L);
          g.row(18, 8, 11, belt);
          g.set(9, 18, buckle);
          g.set(11, 17, D);
        }
        break;
      }

      /* ---------------- 블랙 수트 — 단추와 등판 솔기 */
      case 'black_suit': {
        if (down) {
          g.set(12, 17, L);
          g.set(12, 18, L);
        } else if (up) {
          g.row(17, 9, 10, D);
          g.set(12, 16, D);
        } else {
          g.set(11, 18, L);
        }
        break;
      }

      /* ---------------- 한복 — 허리부터 올라온 치마와 주름 */
      case 'hanbok': {
        if (down) {
          g.row(17, 6, 13, P);
          g.row(18, 5, 14, P);
          g.row(19, 5, 14, P);
          g.row(20, 5, 14, PD);
          g.set(8, 18, PD); g.set(11, 18, PD);
          g.set(8, 19, PD); g.set(11, 19, PD);
        } else if (up) {
          g.row(17, 6, 13, P);
          g.row(18, 5, 14, P);
          g.row(19, 5, 14, P);
          g.row(20, 5, 14, PD);
          g.row(17, 7, 12, PD);
        } else {
          g.row(17, 7, 13, P);
          g.row(18, 6, 14, P);
          g.row(19, 6, 14, P);
          g.row(20, 6, 14, PD);
          g.set(10, 18, PD);
        }
        break;
      }

      /* ---------------- 블라우스&치마 — 목 리본과 주름 */
      case 'blouse_skirt': {
        if (down) {
          g.set(11, 16, A); g.set(11, 17, A);
          g.set(8, 19, PD); g.set(8, 20, PD);
          g.set(11, 19, PD); g.set(11, 20, PD);
        } else if (up) {
          g.set(8, 19, PD); g.set(8, 20, PD);
          g.set(11, 19, PD); g.set(11, 20, PD);
          g.set(9, 16, D);
        } else {
          g.set(9, 19, PD); g.set(9, 20, PD);
          g.set(12, 19, PD); g.set(12, 20, PD);
          g.set(11, 16, A);
        }
        break;
      }

      /* ---------------- 트랙복 — 소매·바지 옆줄 */
      case 'track_suit': {
        const ST = '#a9c0d8';
        if (down) {
          g.set(6, 16, ST); g.set(6, 17, ST);
          g.set(13, 16, ST); g.set(13, 17, ST);
          g.set(6, 20, ST); g.set(6, 21, ST);
          g.set(13, 20, ST); g.set(13, 21, ST);
        } else if (up) {
          g.set(6, 16, ST); g.set(6, 17, ST);
          g.set(13, 16, ST); g.set(13, 17, ST);
          g.set(6, 20, ST); g.set(6, 21, ST);
          g.set(13, 20, ST); g.set(13, 21, ST);
        } else {
          g.set(13, 16, ST); g.set(13, 17, ST);
          g.set(8, 20, ST); g.set(8, 21, ST);
        }
        break;
      }

      /* ================= 🎄 겨울 코스튬 5종 (2026-12-18) ================= */

      /* ---------------- 루돌프 망토복 — 크림 털 깃·밑단과 빨간 방울 단추, 겨울 부츠 */
      case 'rudolph_cape': {
        const F = IN, FD = p.furDark || '#e3ceac';
        if (down) {
          // 목·어깨를 감싸는 두툼한 크림 털 깃
          g.row(14, 7, 12, F);
          g.set(8, 14, FD); g.set(11, 14, FD);
          g.set(7, 15, F); g.set(8, 15, F);
          g.set(11, 15, F); g.set(12, 15, F);
          g.set(9, 15, D); g.set(10, 15, D);
          // 가슴의 빨간 방울 단추와 여밈 끈
          g.set(9, 16, A); g.set(10, 16, A);
          g.set(9, 17, D); g.set(10, 17, D);
          // 소매 털
          g.set(6, 17, F); g.set(13, 17, F);
          // 밑단 털
          g.row(20, 6, 13, F);
          g.set(7, 20, FD); g.set(10, 20, FD); g.set(13, 20, FD);
          // 겨울 부츠 — 발목까지 올라오는 갈색 부츠
          if (f1) g.row(21, 5, 7, SH); else g.row(21, 6, 8, SH);
          if (f2) g.row(21, 12, 14, SH); else g.row(21, 11, 13, SH);
          g.set(6, 21, L); g.set(11, 21, L);
        } else if (up) {
          g.row(14, 7, 12, F);
          g.set(8, 14, FD); g.set(11, 14, FD);
          g.set(7, 15, F); g.set(12, 15, F);
          // 등 뒤의 망토 주름
          g.set(10, 16, D); g.set(10, 17, D); g.set(10, 18, D);
          g.row(20, 6, 13, F);
          g.set(7, 20, FD); g.set(10, 20, FD); g.set(13, 20, FD);
          if (f1) g.row(21, 5, 7, SH); else g.row(21, 6, 8, SH);
          if (f2) g.row(21, 12, 14, SH); else g.row(21, 11, 13, SH);
          g.set(6, 21, L); g.set(11, 21, L);
        } else {
          g.row(14, 10, 13, F);
          g.set(11, 14, FD);
          g.set(9, 15, F);
          g.set(13, 17, F);
          g.row(20, 7, 14, F);
          g.set(8, 20, FD); g.set(11, 20, FD); g.set(14, 20, FD);
          if (f1) { g.row(21, 8, 9, SH); g.row(21, 11, 12, SH); }
          else { g.row(21, 9, 10, SH); g.row(21, 11, 12, SH); }
          g.set(9, 21, L);
        }
        break;
      }

      /* ---------------- 공룡 잠옷 — 크림 배와 등줄기·꼬리 돌기 */
      case 'dino_onesie': {
        const BD = p.bellyDark || '#ddd486';
        const SP = A, SL = p.spikeLight || '#d6efaa';
        if (down) {
          // 잠옷 깃
          g.set(8, 14, D); g.set(11, 14, D);
          g.set(9, 15, D); g.set(10, 15, D);
          // 크림색 둥근 배
          g.set(9, 16, IN); g.set(10, 16, IN);
          g.row(17, 8, 11, IN);
          g.row(18, 8, 11, IN);
          g.row(19, 9, 10, BD);
          // 초록 비늘 점
          g.set(7, 17, SP); g.set(12, 16, SP);
          // 소매 시보리
          g.set(6, 17, D); g.set(13, 17, D);
          // 공룡 발 — 크림 발톱
          if (f1) { g.set(5, 22, IN); } else { g.set(6, 22, IN); }
          if (f2) { g.set(14, 22, IN); } else { g.set(13, 22, IN); }
        } else if (up) {
          // 잠옷 깃
          g.set(8, 14, D); g.set(11, 14, D);
          // 등줄기를 따라 솟은 작은 공룡 돌기
          g.set(9, 15, SP); g.set(10, 15, SP);
          g.set(10, 16, SL);
          g.set(9, 17, SP); g.set(10, 17, SP);
          g.set(9, 18, SL);
          g.set(10, 19, SP);
          // 다리 사이로 내려온 꼬리
          g.set(9, 20, B); g.set(10, 20, B);
          g.set(9, 21, BD); g.set(10, 21, BD);
          g.set(6, 17, D); g.set(13, 17, D);
          if (f1) { g.set(5, 22, IN); } else { g.set(6, 22, IN); }
          if (f2) { g.set(14, 22, IN); } else { g.set(13, 22, IN); }
        } else {
          // 옆모습 — 앞쪽(오른쪽)의 크림 배
          g.set(9, 15, D); g.set(13, 15, IN);
          g.row(16, 11, 13, IN);
          g.row(17, 11, 12, IN);
          g.set(13, 17, D);
          g.set(10, 18, IN); g.set(11, 18, IN);
          g.row(19, 10, 13, BD);
          // 뒤쪽(왼쪽)으로 삐죽 올라온 꼬리
          g.set(7, 19, B); g.set(6, 19, B); g.set(6, 18, B); g.set(6, 17, B); g.set(6, 16, SL);
          // 등 가시
          g.set(8, 16, SP); g.set(8, 17, SP);
          // 크림 발톱
          if (f1) g.set(9, 22, IN); else g.set(10, 22, IN);
          if (f2) g.set(13, 22, IN); else g.set(14, 22, IN);
        }
        break;
      }

      /* ---------------- 탐정 체크 케이프 코트 — 브라운 체크 무늬와 넥타이, 갈색 바지 */
      case 'detective_coat': {
        const CK1 = p.topLight || '#c8a878', CK2 = p.topDark || '#7f6039';
        const tie = A;
        // 코트 부분(몸통·소매)만 체크무늬로 물들인다 — 목·손·다리는 건드리지 않는다
        const plaid = function (x0, x1, y0, y1) {
          for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
              const c = g.c[y][x];
              if (c === B || c === D || c === L) {
                g.set(x, y, ((x + y) % 2 === 0) ? CK1 : CK2);
              }
            }
          }
        };
        if (down) {
          plaid(6, 13, 15, 20);
          // 흰 셔츠와 넥타이
          g.set(9, 15, IN); g.set(10, 15, IN);
          g.set(9, 16, IN); g.set(10, 16, tie);
          g.set(10, 17, tie);
          // 어깨 케이프 단과 단추
          g.set(7, 16, CK2); g.set(12, 16, CK2);
          g.set(12, 17, CK2); g.set(12, 18, CK2);
          g.set(11, 19, CK2);
          // 갈색 바지 — 발목까지 내려오는 바지
          if (f1) g.row(21, 5, 7, P); else g.row(21, 6, 8, P);
          if (f2) g.row(21, 12, 14, P); else g.row(21, 11, 13, P);
          g.set(6, 21, PD); g.set(11, 21, PD);
        } else if (up) {
          plaid(6, 13, 15, 20);
          g.row(14, 7, 12, CK2);
          // 등 뒤 케이프 단과 가운데 주름
          g.row(16, 7, 12, CK2);
          g.set(9, 17, CK2); g.set(10, 17, CK2);
          g.set(9, 18, CK2); g.set(10, 18, CK2);
          if (f1) g.row(21, 5, 7, P); else g.row(21, 6, 8, P);
          if (f2) g.row(21, 12, 14, P); else g.row(21, 11, 13, P);
          g.set(6, 21, PD); g.set(11, 21, PD);
        } else {
          plaid(8, 13, 15, 20);
          g.set(11, 14, CK2); g.set(12, 14, IN);
          g.set(13, 15, CK2);
          g.set(11, 17, CK2); g.set(12, 17, CK2);
          if (f1) { g.row(21, 8, 9, P); g.row(21, 11, 12, P); }
          else { g.row(21, 9, 10, P); g.row(21, 11, 12, P); }
          g.set(8, 21, PD); g.set(11, 21, PD);
        }
        break;
      }

      /* ---------------- 눈사람 스웨터 — 앞면 눈사람, 빨간 목도리, 털부츠 */
      case 'snowman_knit': {
        const SC = A, SD = p.scarfDark || '#b23f38';
        const SN = IN, HATD = p.snowHat || '#3d3d4a', CAR = p.carrot || '#e8873a';
        const BF = p.bootFur || '#f5ead6';
        if (down) {
          // 빨간 목도리 — 목을 감싸고 짧게 늘어뜨린 자락
          g.row(14, 8, 11, SC);
          g.set(8, 14, SD); g.set(11, 14, SD);
          g.set(11, 15, SC); g.set(12, 15, SD);
          // 앞면 눈사람 — 모자·얼굴·몸통과 단추, 당근 코, 나뭇가지 팔
          g.set(9, 15, HATD); g.set(10, 15, HATD);
          g.set(9, 16, SN); g.set(10, 16, SN); g.set(11, 16, CAR);
          g.row(17, 8, 11, SN);
          g.row(18, 8, 11, SN); g.set(9, 18, HATD); g.set(10, 18, HATD);
          g.row(19, 9, 10, SN);
          g.set(7, 17, '#7a5a3a'); g.set(12, 17, '#7a5a3a');
          // 소매 시보리
          g.set(6, 17, BF); g.set(13, 17, BF);
          // 털부츠 — 크림 털 시보리 위에 갈색 부츠
          g.row(20, 6, 8, BF); g.row(20, 11, 13, BF);
          if (f1) g.row(21, 5, 7, SH); else g.row(21, 6, 8, SH);
          if (f2) g.row(21, 12, 14, SH); else g.row(21, 11, 13, SH);
        } else if (up) {
          g.row(14, 8, 11, SC);
          g.set(8, 14, SD); g.set(11, 14, SD);
          // 등판의 눈꽃 무늬
          g.set(10, 15, SN);
          g.row(16, 9, 11, SN);
          g.set(10, 17, SN);
          g.set(8, 17, SN); g.set(12, 17, SN);
          g.set(8, 15, p.topLight); g.set(12, 15, p.topLight);
          g.set(6, 17, BF); g.set(13, 17, BF);
          g.row(20, 6, 8, BF); g.row(20, 11, 13, BF);
          if (f1) g.row(21, 5, 7, SH); else g.row(21, 6, 8, SH);
          if (f2) g.row(21, 12, 14, SH); else g.row(21, 11, 13, SH);
        } else {
          g.row(14, 10, 13, SC);
          g.set(13, 14, SD);
          g.set(12, 15, SC); g.set(13, 15, SD);
          // 옆모습 눈사람 — 앞쪽에 모자·얼굴·몸통 일부
          g.set(12, 16, HATD);
          g.set(11, 17, SN); g.set(12, 17, SN);
          g.set(11, 18, SN);
          g.set(13, 17, BF);
          g.row(20, 8, 9, BF); g.row(20, 11, 12, BF);
          g.row(21, 8, 9, SH); g.row(21, 11, 12, SH);
        }
        break;
      }

      /* ---------------- 해적 선장 코트 — 금색 테두리·단추, 빨간 허리띠, 검정 부츠 */
      case 'pirate_coat': {
        const GOLD = A, GOLDD = '#c99a22';
        const SASH = p.sash || '#b83a34', SASHD = '#8f2a26';
        if (down) {
          // 흰 셔츠 깃과 금색 견장
          g.set(8, 14, D); g.set(11, 14, D);
          g.set(9, 14, IN); g.set(10, 14, IN);
          g.set(7, 15, GOLD); g.set(12, 15, GOLD);
          g.set(8, 15, D); g.set(11, 15, D);
          g.set(9, 15, IN); g.set(10, 15, IN);
          g.set(9, 16, IN); g.set(10, 16, IN);
          // 코트 앞자락 금색 테두리와 단추
          g.set(8, 16, GOLD); g.set(11, 16, GOLD);
          g.set(8, 17, GOLD); g.set(11, 17, GOLD);
          g.set(7, 17, D); g.set(12, 17, D);
          // 빨간 허리띠와 금색 버클
          g.row(18, 7, 12, SASH);
          g.set(7, 18, SASHD); g.set(12, 18, SASHD);
          g.set(9, 18, GOLD); g.set(10, 18, GOLD);
          // 밑단 금색 테두리
          g.row(20, 6, 13, GOLD);
          g.set(8, 20, GOLDD); g.set(11, 20, GOLDD);
          // 검정 부츠
          if (f1) g.row(21, 5, 7, SH); else g.row(21, 6, 8, SH);
          if (f2) g.row(21, 12, 14, SH); else g.row(21, 11, 13, SH);
        } else if (up) {
          g.set(9, 14, IN); g.set(10, 14, IN);
          g.set(7, 15, GOLD); g.set(12, 15, GOLD);
          // 등판 가운데 솔기와 금색 단추
          g.set(10, 16, D); g.set(10, 17, D);
          g.set(9, 16, GOLDD); g.set(9, 17, GOLDD);
          // 빨간 허리띠
          g.row(18, 7, 12, SASH);
          g.set(7, 18, SASHD); g.set(12, 18, SASHD);
          // 밑단 금색 테두리
          g.row(20, 6, 13, GOLD);
          g.set(8, 20, GOLDD); g.set(11, 20, GOLDD);
          if (f1) g.row(21, 5, 7, SH); else g.row(21, 6, 8, SH);
          if (f2) g.row(21, 12, 14, SH); else g.row(21, 11, 13, SH);
        } else {
          g.set(11, 14, IN); g.set(12, 14, D);
          g.set(13, 15, GOLD);
          g.set(13, 16, GOLD); g.set(13, 17, GOLD);
          g.set(9, 16, GOLD);
          // 빨간 허리띠
          g.row(18, 8, 11, SASH); g.set(13, 18, SASH);
          g.set(8, 18, SASHD);
          g.set(11, 18, GOLD);
          // 밑단 금색 테두리
          g.row(20, 7, 14, GOLD);
          g.set(9, 20, GOLDD); g.set(13, 20, GOLDD);
          if (f1) { g.row(21, 8, 9, SH); g.row(21, 11, 12, SH); }
          else { g.row(21, 9, 10, SH); g.row(21, 11, 12, SH); }
        }
        break;
      }

      /* ================= 🦑 2026-12-21 동물·스포츠 코스튬 5종 ================= */

      /* ---------------- 🦑 오징어 코스튬 — 하얀 배와 말랑한 오징어 다리 네 가닥 */
      case 'squid_suit': {
        const W = IN, TIP = A, BL = p.bellyDark || '#f3c4d5';
        // 다리(촉수) 끝 — 양옆에 말린 가는 촉수 두 가닥씩
        if (down || up) {
          // 바깥쪽 말린 촉수
          g.set(5, 20, B); g.set(4, 21, B); g.set(4, 22, L); g.set(5, 23, TIP);
          g.set(14, 20, B); g.set(15, 21, B); g.set(15, 22, L); g.set(14, 23, TIP);
          // 다리 촉수 두 가닥의 말린 끝
          g.set(f1 ? 6 : 7, 23, TIP);
          g.set(f2 ? 13 : 12, 23, TIP);
          // 빨판 점
          g.set(7, 20, W); g.set(12, 20, W);
        } else {
          // 옆모습 — 뒤·앞으로 말린 촉수
          g.set(7, 20, B); g.set(6, 21, B); g.set(6, 22, L); g.set(7, 23, TIP);
          g.set(14, 20, B); g.set(15, 21, B); g.set(15, 22, L); g.set(14, 23, TIP);
          g.set(9, 20, W); g.set(12, 20, W);
        }
        if (down) {
          // 하얀 오징어 배 — 몽글한 타원
          g.set(9, 15, W); g.set(10, 15, W);
          g.row(16, 8, 11, W);
          g.row(17, 8, 11, W);
          g.row(18, 8, 11, W);
          g.row(19, 9, 10, W);
          // 연분홍 무늬 점 두 개
          g.set(8, 17, TIP); g.set(11, 17, TIP);
          // 배 가장자리 옅은 그늘
          g.set(8, 18, BL); g.set(11, 18, BL);
        } else if (up) {
          // 등판 — 연분홍 몸통에 하얗게 반짝이는 점무늬
          g.set(8, 16, L); g.set(11, 16, L);
          g.set(8, 18, L); g.set(11, 18, L);
          g.set(9, 17, BL); g.set(10, 17, BL);
        } else {
          // 옆모습 — 앞쪽의 하얀 배와 몸통의 점무늬
          g.row(16, 9, 10, W);
          g.row(17, 9, 10, W);
          g.row(18, 9, 10, W);
          g.set(11, 17, TIP);
          g.set(8, 16, L);
        }
        break;
      }

      /* ---------------- 🦀 꽃게 코스튬 — 꽃게 등딱지 무늬와 작은 집게발 */
      case 'crab_suit': {
        const SP = A;                      // 크림색 등딱지 점
        const drawClaw = function (hx, hy, dx) {
          g.set(hx, hy, B);                 // 집게 손바닥 (손 자리)
          g.set(hx + dx, hy - 1, L);        // 윗집게
          g.set(hx + dx, hy + 1, L);        // 아랫집게
          g.set(hx + dx * 2, hy - 1, SP);   // 집게 끝
          g.set(hx + dx * 2, hy + 1, SP);
        };
        // 양옆 집게발 — 손 위치에 맞춰 걷기 프레임마다 따라 움직인다
        if (view === 'side') {
          drawClaw(f1 ? 13 : (f2 ? 10 : 12), 18, 1);
        } else {
          drawClaw(f2 ? 5 : 6, f2 ? 17 : (f1 ? 19 : 18), -1);
          drawClaw(f1 ? 14 : 13, f1 ? 17 : (f2 ? 19 : 18), 1);
        }
        // 등딱지 양옆 뾰족한 가시 + 작은 헤엄다리
        if (down || up) {
          g.set(5, 16, B); g.set(4, 16, L);
          g.set(14, 16, B); g.set(15, 16, L);
          g.set(4, 18, D); g.set(15, 18, D);
        } else {
          g.set(7, 16, B); g.set(6, 16, L);
          g.set(6, 18, D);
        }
        if (down) {
          // 가슴 가운데 밝은 주황 등딱지
          g.row(15, 8, 11, L);
          g.row(16, 7, 12, L);
          g.row(17, 7, 12, L);
          g.row(18, 8, 11, L);
          // 꽃게 특유의 콕콕 크림 점무늬와 가운데 홈
          g.set(8, 16, SP); g.set(11, 16, SP);
          g.set(9, 17, D); g.set(10, 17, D);
          g.set(8, 18, SP); g.set(11, 18, SP);
        } else if (up) {
          // 등딱지 뒷면 — 둥근 밝은 주황과 크림 점무늬
          g.row(15, 8, 11, L);
          g.row(16, 7, 12, L);
          g.row(17, 7, 12, L);
          g.row(18, 8, 11, L);
          g.set(8, 16, SP); g.set(11, 16, SP);
          g.set(9, 17, D); g.set(10, 17, D);
          g.set(8, 18, SP); g.set(11, 18, SP);
        } else {
          // 옆모습 — 등 쪽(왼쪽)의 밝은 등딱지와 크림 점
          g.row(15, 9, 12, L);
          g.row(16, 8, 12, L);
          g.row(17, 8, 11, L);
          g.row(18, 9, 11, L);
          g.set(9, 16, SP); g.set(8, 17, SP);
          g.set(10, 17, D);
        }
        break;
      }

      /* ---------------- 🐼 판다 잠옷 — 검정 소매·다리와 하얀 배, 동그란 꼬리 */
      case 'panda_suit': {
        const ARM = '#2e2e36', ARML = '#44444f', ARMD = '#1c1c22';
        // 팔·소매 전체를 검정으로
        paintSleeves(ARML, ARMD);
        if (down) {
          // 어깨선을 가로지르는 판다의 검은 띠
          g.row(15, 7, 12, ARM);
          // 하얀 배 가장자리 옅은 그늘
          g.set(8, 18, D); g.set(11, 18, D);
          // 소매 끝 흰 시보리
          g.set(6, f1 ? 18 : (f2 ? 16 : 17), '#fbf8f1');
          g.set(13, f1 ? 16 : (f2 ? 18 : 17), '#fbf8f1');
        } else if (up) {
          g.row(15, 7, 12, ARM);
          // 동그란 판다 꼬리
          g.set(9, 18, ARM); g.set(10, 18, ARM);
          g.set(9, 19, ARM); g.set(10, 19, ARM);
          g.set(6, f1 ? 18 : (f2 ? 16 : 17), '#fbf8f1');
          g.set(13, f1 ? 16 : (f2 ? 18 : 17), '#fbf8f1');
        } else {
          // 옆모습 — 검은 어깨·팔, 뒤쪽의 동그란 꼬리
          g.row(15, 9, 13, ARM);
          g.set(7, 18, ARM); g.set(6, 18, ARM);
          g.set(f1 ? 14 : (f2 ? 11 : 13), 17, '#fbf8f1');
        }
        break;
      }

      /* ---------------- 🐘 코끼리 코스튬 — 하늘회색 몸통, 밝은 배, 살랑이는 꼬리 */
      case 'elephant_suit': {
        const NAIL = '#e9f0f5';
        const TL = '#7c92a8', TUFT = p.tail || '#5f7589';
        if (down) {
          // 밝은 회색 배 — 둥근 타원
          g.set(9, 15, IN); g.set(10, 15, IN);
          g.row(16, 8, 11, IN);
          g.row(17, 8, 11, IN);
          g.row(18, 8, 11, IN);
          g.row(19, 9, 10, IN);
          // 발끝 동그란 발톱
          if (f1) { g.set(5, 22, NAIL); g.set(7, 22, NAIL); } else { g.set(6, 22, NAIL); g.set(8, 22, NAIL); }
          if (f2) { g.set(12, 22, NAIL); g.set(14, 22, NAIL); } else { g.set(11, 22, NAIL); g.set(13, 22, NAIL); }
        } else if (up) {
          // 다리 사이로 내려오는 꼬리와 짙은 꼬리 술
          g.set(10, 16, D); g.set(10, 17, D); g.set(10, 18, D); g.set(10, 19, D);
          g.set(10, 20, TL); g.set(9, 20, TL);
          g.set(9, 21, TUFT); g.set(10, 21, TUFT);
          if (f1) { g.set(5, 22, NAIL); g.set(7, 22, NAIL); } else { g.set(6, 22, NAIL); g.set(8, 22, NAIL); }
          if (f2) { g.set(12, 22, NAIL); g.set(14, 22, NAIL); } else { g.set(11, 22, NAIL); g.set(13, 22, NAIL); }
        } else {
          // 옆모습 — 앞쪽 밝은 배, 뒤쪽으로 살랑거리는 꼬리
          g.row(16, 11, 13, IN);
          g.row(17, 11, 13, IN);
          g.row(18, 11, 12, IN);
          g.set(9, 19, IN);
          g.set(7, 17, TL); g.set(6, 18, TL); g.set(5, 18, TL); g.set(4, 19, TL);
          g.set(4, 20, TUFT); g.set(5, 19, TUFT);
          if (f1) { g.set(9, 22, NAIL); g.set(15, 22, NAIL); }
          else if (f2) { g.set(10, 22, NAIL); g.set(13, 22, NAIL); }
          else { g.set(10, 22, NAIL); g.set(14, 22, NAIL); }
        }
        // 등·팔의 옅은 주름
        if (down || up) { g.set(7, 16, D); g.set(12, 17, D); }
        break;
      }

      /* ---------------- ⚽ 아스날 유니폼 — 빨간 몸통, 하얀 래글런 소매, 흰 반바지, 빨간 양말 */
      case 'arsenal_uniform': {
        const SL = p.sleeve || '#ffffff', SLD = p.sleeveDark || '#d6d1c6';
        const GOLD = A, SOCK = p.sock || '#dc1e28';
        // 하얀 소매 (래글런)
        paintSleeves(SL, SLD);
        if (down) {
          // 하얀 래글런 어깨선
          g.set(7, 15, SL); g.set(8, 15, SL);
          g.set(11, 15, SL); g.set(12, 15, SL);
          // 금색 가슴 휘장
          g.set(11, 16, GOLD); g.set(12, 16, GOLD);
          g.set(11, 17, GOLD);
          // 하얀 스폰서 레터링
          g.row(17, 8, 10, SL);
          g.set(8, 18, SL); g.set(10, 18, SL);
          // 흰 반바지 — 허리선
          g.row(19, 7, 12, SL);
          if (!f1) g.set(6, 19, SLD);
          if (!f2) g.set(13, 19, SLD);
          g.set(9, 19, GOLD); g.set(10, 19, GOLD);
          // 빨강·하양 축구 양말
          if (f1) g.row(21, 5, 7, SOCK); else g.row(21, 6, 8, SOCK);
          if (f2) g.row(21, 12, 14, SOCK); else g.row(21, 11, 13, SOCK);
          g.set(f1 ? 6 : 7, 21, SL); g.set(f2 ? 13 : 12, 21, SL);
          // 축구화 — 하얀 스터드 포인트
          g.set(f1 ? 6 : 7, 22, SL);
          g.set(f2 ? 13 : 12, 22, SL);
        } else if (up) {
          // 하얀 래글런 어깨선과 흰 넥라인
          g.set(7, 15, SL); g.set(8, 15, SL);
          g.set(9, 15, SL); g.set(10, 15, SL);
          g.set(11, 15, SL); g.set(12, 15, SL);
          // 등번호 7
          g.row(16, 9, 11, SL);
          g.set(11, 17, SL);
          g.set(10, 18, SL);
          // 흰 반바지
          g.row(19, 7, 12, SL);
          if (!f1) g.set(6, 19, SLD);
          if (!f2) g.set(13, 19, SLD);
          // 빨강·하양 축구 양말
          if (f1) g.row(21, 5, 7, SOCK); else g.row(21, 6, 8, SOCK);
          if (f2) g.row(21, 12, 14, SOCK); else g.row(21, 11, 13, SOCK);
          g.set(f1 ? 6 : 7, 21, SL); g.set(f2 ? 13 : 12, 21, SL);
          g.set(f1 ? 6 : 7, 22, SL);
          g.set(f2 ? 13 : 12, 22, SL);
        } else {
          // 옆모습 — 하얀 어깨·소매, 흰 반바지, 빨간 양말
          g.set(10, 15, SL); g.set(11, 15, SL); g.set(12, 15, SL);
          g.set(10, 16, GOLD);
          g.row(19, 7, 14, SL);
          g.set(8, 19, SLD);
          // 빨강·하양 축구 양말
          if (f1) { g.row(21, 8, 9, SOCK); g.row(21, 11, 12, SOCK); g.set(8, 21, SL); g.set(12, 21, SL); }
          else { g.row(21, 9, 10, SOCK); g.row(21, 11, 12, SOCK); g.set(9, 21, SL); g.set(12, 21, SL); }
          // 축구화 스터드 포인트
          g.set(f1 ? 9 : 10, 22, SL);
          g.set(12, 22, SL);
        }
        break;
      }

      /* ---------------- ⚽ 바이에른 뮌헨 유니폼 — 딥 바이에른 레드 올레드 홈
       *    빨간 상의·소매·반바지·양말 + 흰 카라 포인트, 어깨·소매 끝 흰 띠,
       *    왼쪽 가슴 파랑·흰 2×2 배지, 흰 T 스폰서, 흰 등번호 3, 반바지 옆 흰 세로 포인트 */
      case 'bayern_uniform': {
        const SL = p.sleeve || '#dc052d', SLD = p.sleeveDark || '#9c021f';
        const WH = p.inner || '#f8f6f0', BLUE = p.accent || '#0066b2';
        const SOCK = p.sock || '#dc052d';
        // 빨간 소매 — 걷기 프레임에 맞춰 팔 칸을 다시 칠합니다(아스날의 흰 래글런과 달리 통째 빨강)
        paintSleeves(SL, SLD);
        if (down) {
          // 걷기 프레임별 팔 칸 [위, 끝]
          const armL = f2 ? [15, 16] : (f1 ? [17, 18] : [16, 17]);
          const armR = f1 ? [15, 16] : (f2 ? [17, 18] : [16, 17]);
          // 흰 카라 포인트 — 넥라인 중앙
          g.set(9, 14, WH); g.set(10, 14, WH);
          // 어깨 흰 띠(왼어깨) + 왼쪽 가슴(화면 오른쪽) 파랑·흰 2×2 바이에른 배지
          g.set(7, 15, WH);
          g.set(11, 15, BLUE); g.set(12, 15, WH);
          g.set(11, 16, WH); g.set(12, 16, BLUE);
          // 중앙 하단 흰 T 스폰서
          g.row(17, 8, 10, WH);
          g.set(9, 18, WH);
          // 소매 끝 흰 띠
          g.set(6, armL[1], WH);
          g.set(13, armR[1], WH);
          // 반바지 양옆 흰 세로 포인트
          if (!f1) g.set(6, 19, WH);
          if (!f2) g.set(13, 19, WH);
          g.set(6, 20, WH); g.set(13, 20, WH);
          // 빨간 양말 + 흰 띠
          g.row(21, f1 ? 5 : 6, f1 ? 7 : 8, SOCK);
          g.set(f1 ? 6 : 7, 21, WH);
          g.row(21, f2 ? 12 : 11, f2 ? 14 : 13, SOCK);
          g.set(f2 ? 13 : 12, 21, WH);
        } else if (up) {
          const armL = f2 ? [15, 16] : (f1 ? [17, 18] : [16, 17]);
          const armR = f1 ? [15, 16] : (f2 ? [17, 18] : [16, 17]);
          // 어깨 흰 띠
          g.set(7, 15, WH); g.set(12, 15, WH);
          // 흰 등번호 3 — 5줄 × 2칸(가운데 x=9..10)
          g.row(15, 9, 10, WH);
          g.set(10, 16, WH);
          g.row(17, 9, 10, WH);
          g.set(10, 18, WH);
          g.row(19, 9, 10, WH);
          // 소매 끝 흰 띠
          g.set(6, armL[1], WH);
          g.set(13, armR[1], WH);
          // 반바지 양옆 흰 세로 포인트
          if (!f1) g.set(6, 19, WH);
          if (!f2) g.set(13, 19, WH);
          g.set(6, 20, WH); g.set(13, 20, WH);
          // 빨간 양말 + 흰 띠
          g.row(21, f1 ? 5 : 6, f1 ? 7 : 8, SOCK);
          g.set(f1 ? 6 : 7, 21, WH);
          g.row(21, f2 ? 12 : 11, f2 ? 14 : 13, SOCK);
          g.set(f2 ? 13 : 12, 21, WH);
        } else {
          // 옆모습 — 빨간 상의·팔·반바지·양말, 팔 위/끝 흰 포인트, 반바지 옆 흰 세로 라인, 양말 흰 띠
          const armB = f1 ? 14 : (f2 ? 11 : 13);   // 팔 뒤쪽(어두운) 칸
          // 흰 카라(목 아래)
          g.set(11, 15, WH); g.set(12, 15, WH);
          // 팔 위(어깨) · 팔 끝(소매 끝) 흰 포인트 — 소매 뒤쪽 세로 흰 띠
          g.set(armB, 16, WH); g.set(armB, 17, WH);
          // 흰 T 스폰서(가슴 앞쪽)
          g.set(11, 17, WH);
          // 반바지 옆 흰 세로 라인
          g.set(10, 19, WH); g.set(10, 20, WH);
          // 양말 흰 띠
          g.set(9, 21, WH); g.set(12, 21, WH);
        }
        break;
      }
    }
  }

  /* ---------------------------------------------------------- 머리카락 */
  // 💇 2026-12-25 — 새로 다듬고 더한 헤어 10종(가르마 펌·투블럭 숏컷·애즈펌·시스루 댄디컷·슬릭 백·
  //   로우번·반묶음 리본·양갈래 만두·헤이아치 컷·모히칸) + 2차로 다듬은 긴 생머리(반묶음 리본에서
  //   리본만 뺀 모양)·레이어드 컷(2단 층)의 픽셀 배치입니다. 화면(앞 down·옆 side·뒤 up)마다
  //   [y, x0, x1, 키] 한 줄이 가로 한 구간이고, 키는 머리색(B·D·L)이나 고정 액세서리·피부입니다.
  //     R·r·x 리본(진함·밝음·어두움) / G·g 금색 머리끈 / T 핑크 머리끈 / F 밀림 톤 / H 반짝임 / s·d·h 피부
  const HAIR_RUNS = {
    part_down: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,5,'B'], [6,6,6,'L'], [6,7,9,'B'], [6,10,10,'D'], [6,11,15,'B'],
      [7,4,8,'B'], [7,9,9,'D'], [7,10,15,'B'], [8,4,15,'B'], [9,4,7,'B'], [9,8,8,'D'], [9,12,12,'D'], [9,13,15,'B'],
      [10,3,3,'s'], [10,4,4,'B'], [10,5,5,'D'], [10,14,14,'D'], [10,15,15,'B'], [10,16,16,'s'], [11,3,3,'d'],
      [11,16,16,'d'],
    ],
    part_side: [
      [5,5,13,'B'], [6,3,5,'B'], [6,6,10,'L'], [6,11,14,'B'], [7,3,8,'B'], [7,9,9,'D'], [7,10,14,'B'], [8,3,14,'B'],
      [9,3,13,'B'], [10,3,7,'B'], [10,8,11,'s'], [11,3,6,'B'], [11,7,11,'s'], [11,13,13,'s'], [12,3,6,'B'], [12,7,10,'s'],
      [12,12,12,'s'], [13,4,6,'D'], [13,7,11,'d'], [13,12,12,'s'],
    ],
    part_up: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,6,'B'], [6,7,7,'L'], [6,8,9,'B'], [6,10,10,'D'], [6,11,15,'B'],
      [7,4,8,'B'], [7,9,9,'D'], [7,10,15,'B'], [8,4,15,'B'], [9,4,15,'B'], [10,4,6,'B'], [10,7,7,'D'], [10,8,11,'B'],
      [10,12,12,'D'], [10,13,15,'B'], [11,4,15,'B'], [12,5,14,'B'], [13,5,5,'B'], [13,6,13,'D'], [13,14,14,'B'],
    ],
    twoblock_down: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,5,'B'], [6,6,7,'L'], [6,8,15,'B'], [7,4,15,'B'], [8,4,15,'B'],
      [9,4,4,'D'], [9,5,7,'B'], [9,8,8,'D'], [9,9,10,'B'], [9,11,11,'D'], [9,12,14,'B'], [9,15,15,'D'], [10,3,3,'s'],
      [10,4,4,'D'], [10,15,15,'D'], [10,16,16,'s'], [11,3,3,'d'], [11,4,4,'D'], [11,15,15,'D'], [11,16,16,'d'],
    ],
    twoblock_side: [
      [5,5,13,'B'], [6,3,5,'B'], [6,6,10,'L'], [6,11,14,'B'], [7,3,14,'B'], [8,3,14,'B'], [9,3,14,'B'], [10,3,3,'B'],
      [10,4,7,'D'], [10,8,11,'s'], [11,3,3,'B'], [11,4,4,'D'], [11,5,5,'s'], [11,6,6,'D'], [11,7,11,'s'], [11,13,13,'s'],
      [12,3,5,'D'], [12,6,6,'B'], [12,7,10,'s'], [12,12,12,'s'], [13,5,5,'s'], [13,6,11,'d'], [13,12,12,'s'],
    ],
    twoblock_up: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,6,'B'], [6,7,12,'L'], [6,13,15,'B'], [7,4,15,'B'], [8,4,15,'B'],
      [9,4,15,'B'], [10,4,15,'B'], [11,4,4,'B'], [11,5,14,'D'], [11,15,15,'B'], [12,5,14,'D'], [13,5,5,'B'],
      [13,6,13,'d'], [13,14,14,'B'],
    ],
    asperm_down: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,5,'B'], [6,6,7,'L'], [6,8,9,'B'], [6,10,10,'D'], [6,11,15,'B'],
      [7,4,8,'B'], [7,9,9,'D'], [7,10,15,'B'], [8,4,15,'B'], [9,4,7,'B'], [9,8,8,'D'], [9,11,11,'D'], [9,12,15,'B'],
      [10,3,3,'s'], [10,4,4,'B'], [10,5,5,'D'], [10,14,14,'D'], [10,15,15,'B'], [10,16,16,'s'], [11,3,3,'d'],
      [11,16,16,'d'],
    ],
    asperm_side: [
      [5,5,13,'B'], [6,3,5,'B'], [6,6,10,'L'], [6,11,14,'B'], [7,3,8,'B'], [7,9,9,'D'], [7,10,14,'B'], [8,3,14,'B'],
      [9,3,13,'B'], [10,3,7,'B'], [10,8,11,'s'], [11,3,6,'B'], [11,7,11,'s'], [11,13,13,'s'], [12,4,6,'B'], [12,7,10,'s'],
      [12,12,12,'s'], [13,5,5,'s'], [13,6,11,'d'], [13,12,12,'s'],
    ],
    asperm_up: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,6,'B'], [6,7,7,'L'], [6,8,15,'B'], [7,4,8,'B'], [7,9,9,'D'],
      [7,10,15,'B'], [8,4,15,'B'], [9,4,15,'B'], [10,4,7,'B'], [10,8,8,'D'], [10,9,10,'B'], [10,11,11,'D'],
      [10,12,15,'B'], [11,4,15,'B'], [12,5,14,'B'], [13,5,5,'B'], [13,6,13,'D'], [13,14,14,'B'],
    ],
    dandy_down: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,5,'B'], [6,6,7,'L'], [6,8,15,'B'], [7,4,15,'B'], [8,4,15,'B'],
      [9,4,6,'B'], [9,7,7,'D'], [9,8,9,'B'], [9,10,10,'D'], [9,11,12,'B'], [9,13,13,'D'], [9,14,15,'B'], [10,3,3,'s'],
      [10,4,4,'B'], [10,15,15,'B'], [10,16,16,'s'], [11,3,3,'d'], [11,4,4,'D'], [11,15,15,'D'], [11,16,16,'d'],
    ],
    dandy_side: [
      [5,5,13,'B'], [6,3,5,'B'], [6,6,10,'L'], [6,11,14,'B'], [7,3,14,'B'], [8,3,14,'B'], [9,3,14,'B'], [10,3,7,'B'],
      [10,8,11,'s'], [11,3,6,'B'], [11,7,11,'s'], [11,13,13,'s'], [12,4,6,'B'], [12,7,10,'s'], [12,12,12,'s'],
      [13,5,5,'s'], [13,6,11,'d'], [13,12,12,'s'],
    ],
    dandy_up: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,6,'B'], [6,7,12,'L'], [6,13,15,'B'], [7,4,15,'B'], [8,4,15,'B'],
      [9,4,15,'B'], [10,4,15,'B'], [11,4,15,'B'], [12,5,14,'B'], [13,5,5,'B'], [13,6,13,'D'], [13,14,14,'B'],
    ],
    slickback_down: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,6,'B'], [6,7,12,'L'], [6,13,15,'B'], [7,4,6,'B'], [7,7,7,'D'],
      [7,8,9,'B'], [7,10,10,'D'], [7,11,12,'B'], [7,13,13,'D'], [7,14,15,'B'], [8,4,15,'B'], [9,4,4,'B'], [9,5,5,'D'],
      [9,14,14,'D'], [9,15,15,'B'], [10,3,3,'s'], [10,4,4,'D'], [10,15,15,'D'], [10,16,16,'s'], [11,3,3,'d'],
      [11,16,16,'d'],
    ],
    slickback_side: [
      [5,5,13,'B'], [6,3,5,'B'], [6,6,10,'L'], [6,11,14,'B'], [7,3,8,'B'], [7,9,9,'D'], [7,10,14,'B'], [8,3,6,'B'],
      [8,7,7,'D'], [8,8,14,'B'], [9,3,9,'B'], [9,10,13,'s'], [10,3,7,'B'], [10,8,11,'s'], [10,13,13,'s'], [11,3,3,'B'],
      [11,4,4,'d'], [11,5,5,'s'], [11,6,6,'B'], [11,7,11,'s'], [11,13,13,'s'], [12,3,5,'d'], [12,6,6,'B'], [12,7,10,'s'],
      [12,12,12,'s'], [13,5,5,'s'], [13,6,11,'d'], [13,12,12,'s'],
    ],
    slickback_up: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,6,'B'], [6,7,12,'L'], [6,13,15,'B'], [7,4,15,'B'], [8,4,15,'B'],
      [9,4,15,'B'], [10,4,15,'B'], [11,4,4,'B'], [11,5,14,'D'], [11,15,15,'B'], [12,5,5,'B'], [12,6,13,'d'],
      [12,14,14,'B'], [13,5,5,'B'], [13,6,13,'d'], [13,14,14,'B'],
    ],
    lowbun_down: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,5,'B'], [6,6,7,'L'], [6,8,15,'B'], [7,4,15,'B'], [8,4,15,'B'],
      [9,4,7,'B'], [9,8,8,'D'], [9,11,11,'D'], [9,12,15,'B'], [10,4,5,'B'], [10,14,15,'B'], [11,4,5,'B'], [11,14,15,'B'],
      [12,4,4,'B'], [12,5,5,'D'], [12,14,14,'D'], [12,15,15,'B'],
    ],
    lowbun_side: [
      [5,6,13,'B'], [6,4,6,'B'], [6,7,11,'L'], [6,12,15,'B'], [7,4,15,'B'], [8,4,15,'B'], [9,4,14,'B'], [10,2,3,'L'],
      [10,4,9,'B'], [10,10,12,'s'], [11,1,8,'B'], [11,9,12,'s'], [12,1,4,'B'], [12,5,8,'D'], [12,9,11,'s'],
      [12,13,13,'s'], [13,2,3,'D'], [13,6,6,'s'], [13,7,12,'d'], [13,13,13,'s'],
    ],
    lowbun_up: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,6,'B'], [6,7,7,'L'], [6,8,15,'B'], [7,4,15,'B'], [8,4,15,'B'],
      [9,4,15,'B'], [10,4,7,'B'], [10,8,8,'L'], [10,9,10,'Q'], [10,11,15,'B'], [11,4,15,'B'], [12,5,5,'B'], [12,6,6,'D'],
      [12,7,12,'B'], [12,13,13,'D'], [12,14,14,'B'], [13,5,6,'B'], [13,7,7,'d'], [13,8,11,'D'], [13,12,12,'d'],
      [13,13,14,'B'],
    ],
    halfup_down: [
      [4,6,6,'r'], [4,7,8,'R'], [4,9,10,'x'], [4,11,12,'R'], [4,13,13,'r'], [5,6,8,'R'], [5,9,10,'r'], [5,11,13,'R'],
      [6,4,5,'B'], [6,6,7,'x'], [6,8,11,'B'], [6,12,13,'x'], [6,14,15,'B'], [7,4,15,'B'], [8,4,15,'B'], [9,4,7,'B'],
      [9,8,8,'D'], [9,11,11,'D'], [9,12,15,'B'], [10,4,5,'B'], [10,14,15,'B'], [11,4,4,'B'], [11,5,5,'D'], [11,14,14,'D'],
      [11,15,15,'B'], [12,4,5,'B'], [12,14,15,'B'], [13,4,5,'B'], [13,14,15,'B'], [14,4,4,'B'], [14,5,5,'D'],
      [14,14,14,'D'], [14,15,15,'B'], [15,4,4,'B'], [15,5,5,'D'], [15,14,14,'D'], [15,15,15,'B'], [16,4,4,'B'],
      [16,15,15,'B'], [17,4,4,'B'], [17,15,15,'B'], [18,4,4,'B'], [18,15,15,'B'], [19,4,4,'B'], [19,15,15,'B'],
      [20,4,4,'D'], [20,15,15,'D'],
    ],
    halfup_side: [
      [4,1,1,'r'], [4,2,4,'R'], [5,1,1,'R'], [5,2,2,'x'], [5,3,5,'R'], [5,6,6,'B'], [5,7,10,'L'], [5,11,13,'B'],
      [6,2,4,'x'], [6,5,6,'L'], [6,7,14,'B'], [7,1,1,'R'], [7,3,14,'B'], [8,3,14,'B'], [9,3,3,'D'], [9,4,6,'B'], [9,7,7,'D'], [9,8,8,'s'], [9,9,13,'B'],
      [10,3,3,'D'], [10,4,6,'B'], [10,7,7,'D'], [10,8,11,'s'], [11,3,3,'D'], [11,4,6,'B'], [11,7,7,'D'], [11,8,11,'s'],
      [11,13,13,'s'], [12,3,3,'D'], [12,4,6,'B'], [12,7,7,'D'], [12,8,10,'s'], [12,12,12,'s'], [13,3,3,'D'], [13,4,6,'B'],
      [13,7,7,'D'], [13,8,11,'d'], [13,12,12,'s'],
    ],
    halfup_up: [
      [4,6,6,'r'], [4,7,8,'R'], [4,9,10,'x'], [4,11,12,'R'], [4,13,13,'r'], [5,6,8,'R'], [5,9,10,'r'], [5,11,13,'R'],
      [6,4,5,'B'], [6,6,8,'x'], [6,9,10,'B'], [6,11,13,'x'], [6,14,15,'B'], [7,4,7,'B'], [7,8,8,'x'], [7,9,10,'B'],
      [7,11,11,'x'], [7,12,15,'B'], [8,4,6,'B'], [8,7,7,'R'], [8,8,11,'B'], [8,12,12,'R'], [8,13,15,'B'], [9,4,4,'D'],
      [9,5,14,'B'], [9,15,15,'D'], [10,4,4,'D'], [10,5,14,'B'], [10,15,15,'D'], [11,4,4,'D'], [11,5,14,'B'],
      [11,15,15,'D'], [12,4,4,'D'], [12,5,14,'B'], [12,15,15,'D'], [13,4,4,'D'], [13,5,14,'B'], [13,15,15,'D'],
      [14,4,4,'D'], [14,5,14,'B'], [14,15,15,'D'], [15,4,4,'D'], [15,5,14,'B'], [15,15,15,'D'], [16,4,4,'D'],
      [16,5,14,'B'], [16,15,15,'D'], [17,4,4,'D'], [17,5,14,'B'], [17,15,15,'D'], [18,4,4,'D'], [18,5,14,'B'],
      [18,15,15,'D'], [19,5,14,'D'],
    ],
    /* 💇 2026-12-25 2차 — 긴 생머리(반묶음 리본에서 리본만 뺀 모양) · 레이어드 컷(2단 층) */
    long_down: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,5,'B'], [6,6,7,'L'], [6,8,15,'B'],
      [7,4,8,'B'], [7,9,10,'D'], [7,11,15,'B'],
      [8,4,6,'B'], [8,7,7,'D'], [8,8,11,'s'], [8,12,12,'D'], [8,13,15,'B'],
      [9,4,5,'B'], [9,6,6,'D'], [9,7,12,'s'], [9,13,13,'D'], [9,14,15,'B'],
      [10,4,5,'B'], [10,14,15,'B'], [11,4,4,'B'], [11,5,5,'D'], [11,14,14,'D'], [11,15,15,'B'],
      [12,4,5,'B'], [12,14,15,'B'], [13,4,5,'B'], [13,14,15,'B'], [14,4,4,'B'], [14,5,5,'D'],
      [14,14,14,'D'], [14,15,15,'B'], [15,4,4,'B'], [15,5,5,'D'], [15,14,14,'D'], [15,15,15,'B'],
      [16,4,4,'B'], [16,15,15,'B'], [17,4,4,'B'], [17,15,15,'B'], [18,4,4,'B'], [18,15,15,'B'],
      [19,4,4,'B'], [19,15,15,'B'], [20,4,4,'D'], [20,15,15,'D'],
    ],
    long_side: [
      [5,6,6,'B'], [5,7,10,'L'], [5,11,13,'B'], [6,5,6,'L'], [6,7,14,'B'],
      [7,3,13,'B'], [7,14,14,'D'],
      [8,3,10,'B'], [8,11,11,'D'], [8,12,14,'s'],
      [9,3,3,'D'], [9,4,6,'B'], [9,7,7,'D'], [9,8,14,'s'],
      [10,3,3,'D'], [10,4,6,'B'], [10,7,7,'D'], [10,8,11,'s'],
      [11,3,3,'D'], [11,4,6,'B'], [11,7,7,'D'], [11,8,11,'s'], [11,13,13,'s'],
      [12,3,3,'D'], [12,4,6,'B'], [12,7,7,'D'], [12,8,10,'s'], [12,12,12,'s'],
      [13,3,3,'D'], [13,4,6,'B'], [13,7,7,'D'], [13,8,11,'d'], [13,12,12,'s'],
    ],
    long_up: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,5,'B'], [6,6,7,'L'], [6,8,15,'B'], [7,4,15,'B'], [8,4,15,'B'],
      [9,4,4,'D'], [9,5,14,'B'], [9,15,15,'D'], [10,4,4,'D'], [10,5,14,'B'], [10,15,15,'D'], [11,4,4,'D'],
      [11,5,14,'B'], [11,15,15,'D'], [12,4,4,'D'], [12,5,14,'B'], [12,15,15,'D'], [13,4,4,'D'], [13,5,14,'B'],
      [13,15,15,'D'], [14,4,4,'D'], [14,5,14,'B'], [14,15,15,'D'], [15,4,4,'D'], [15,5,14,'B'], [15,15,15,'D'],
      [16,4,4,'D'], [16,5,14,'B'], [16,15,15,'D'], [17,4,4,'D'], [17,5,14,'B'], [17,15,15,'D'], [18,4,4,'D'],
      [18,5,14,'B'], [18,15,15,'D'], [19,5,14,'D'],
    ],
    wolf_down: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,5,'B'], [6,6,6,'L'], [6,7,15,'B'], [7,4,15,'B'], [8,4,15,'B'],
      [9,4,7,'B'], [9,8,8,'D'], [9,9,10,'B'], [9,11,11,'D'], [9,12,15,'B'], [10,4,5,'B'], [10,14,15,'B'],
      [11,4,5,'B'], [11,14,15,'B'], [12,4,4,'D'], [12,5,5,'B'], [12,6,6,'D'], [12,13,13,'D'], [12,14,14,'B'],
      [12,15,15,'D'], [13,3,5,'B'], [13,14,16,'B'], [14,3,5,'B'], [14,14,16,'B'], [15,2,4,'B'], [15,15,17,'B'],
      [16,2,4,'D'], [16,15,17,'D'], [17,3,3,'D'], [17,16,16,'D'],
    ],
    wolf_side: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,5,'B'], [6,6,6,'L'], [6,7,15,'B'], [7,4,15,'B'], [8,4,15,'B'],
      [9,4,7,'B'], [9,8,8,'D'], [9,9,13,'B'], [10,4,7,'B'], [10,8,8,'D'], [11,4,7,'B'], [11,8,8,'D'], [12,4,7,'B'], [12,8,8,'D'],
      [13,4,5,'B'], [13,6,8,'D'], [14,3,7,'B'], [15,2,6,'B'], [16,2,5,'D'], [17,3,3,'D'],
    ],
    wolf_up: [
      [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [6,4,5,'B'], [6,6,6,'L'], [6,7,15,'B'], [7,4,15,'B'], [8,4,15,'B'],
      [9,4,4,'D'], [9,5,14,'B'], [9,15,15,'D'], [10,4,4,'D'], [10,5,14,'B'], [10,15,15,'D'], [11,4,4,'D'],
      [11,5,14,'B'], [11,15,15,'D'], [12,4,15,'D'], [13,4,15,'B'], [14,4,4,'D'], [14,5,14,'B'], [14,15,15,'D'],
      [15,3,16,'B'], [16,2,5,'D'], [16,7,12,'B'], [16,14,17,'D'], [17,3,3,'D'], [17,8,8,'D'], [17,11,11,'D'],
      [17,16,16,'D'],
    ],
    doublebun_down: [
      [2,3,4,'L'], [2,5,5,'B'], [2,14,14,'B'], [2,15,16,'L'], [3,2,6,'B'], [3,13,17,'B'], [4,2,5,'B'], [4,6,6,'D'],
      [4,13,16,'B'], [4,17,17,'D'], [5,3,4,'D'], [5,5,6,'G'], [5,7,12,'B'], [5,13,14,'G'], [5,15,16,'D'], [6,4,6,'B'],
      [6,7,10,'L'], [6,11,15,'B'], [7,4,15,'B'], [8,4,15,'B'], [9,4,6,'B'], [9,7,7,'D'], [9,9,10,'B'], [9,12,12,'D'],
      [9,13,15,'B'], [10,3,3,'s'], [10,4,4,'B'], [10,5,5,'D'], [10,14,14,'D'], [10,15,15,'B'], [10,16,16,'s'],
      [11,3,3,'d'], [11,4,4,'B'], [11,15,15,'B'], [11,16,16,'d'],
    ],
    doublebun_side: [
      [2,4,5,'L'], [2,6,6,'B'], [3,3,7,'B'], [4,3,3,'D'], [4,4,7,'B'], [5,4,6,'G'], [5,7,13,'B'], [6,3,5,'B'],
      [6,6,10,'L'], [6,11,14,'B'], [7,3,14,'B'], [8,3,14,'B'], [9,3,13,'B'], [10,3,7,'B'], [10,8,11,'s'], [11,3,7,'B'],
      [11,8,11,'s'], [11,13,13,'s'], [12,4,5,'B'], [12,6,6,'D'], [12,7,10,'s'], [12,12,12,'s'], [13,5,5,'s'],
      [13,6,11,'d'], [13,12,12,'s'],
    ],
    doublebun_up: [
      [2,3,4,'L'], [2,5,5,'B'], [2,14,14,'B'], [2,15,16,'L'], [3,2,6,'B'], [3,13,17,'B'], [4,2,5,'B'], [4,6,6,'D'],
      [4,13,16,'B'], [4,17,17,'D'], [5,3,5,'D'], [5,6,7,'B'], [5,8,11,'L'], [5,12,13,'B'], [5,14,16,'D'], [6,4,4,'B'],
      [6,5,6,'G'], [6,7,7,'L'], [6,8,12,'B'], [6,13,14,'G'], [6,15,15,'B'], [7,4,15,'B'], [8,4,15,'B'], [9,4,15,'B'],
      [10,4,15,'B'], [11,4,15,'B'], [12,5,5,'B'], [12,6,13,'D'], [12,14,14,'B'], [13,5,6,'B'], [13,7,12,'d'],
      [13,13,14,'B'],
    ],
    heihachi_down: [
      [3,1,1,'L'], [3,2,2,'B'], [3,17,17,'B'], [3,18,18,'L'], [4,1,1,'B'], [4,2,2,'L'], [4,3,3,'B'], [4,16,16,'B'],
      [4,17,17,'L'], [4,18,18,'B'], [5,2,4,'B'], [5,8,8,'H'], [5,15,17,'B'], [6,2,4,'B'], [6,8,10,'h'], [6,15,17,'B'],
      [7,3,4,'B'], [7,15,16,'B'], [8,3,3,'D'], [8,4,4,'B'], [8,15,15,'B'], [8,16,16,'D'], [9,3,4,'D'], [9,15,16,'D'],
      [10,3,3,'s'], [10,16,16,'s'], [11,3,3,'d'], [11,16,16,'d'],
    ],
    heihachi_side: [
      [3,2,2,'L'], [3,3,4,'B'], [4,1,2,'B'], [4,3,3,'L'], [4,4,5,'B'], [5,1,6,'B'], [5,7,11,'s'], [6,2,6,'B'],
      [6,7,8,'s'], [6,9,11,'h'], [6,12,12,'s'], [7,2,5,'B'], [7,6,13,'s'], [8,2,5,'B'], [8,6,13,'s'], [9,3,5,'D'],
      [9,6,13,'s'], [10,3,4,'D'], [10,5,11,'s'], [10,13,13,'s'], [11,3,4,'s'], [11,5,5,'d'], [11,6,11,'s'],
      [11,13,13,'s'], [12,4,10,'s'], [12,12,12,'s'], [13,5,5,'s'], [13,6,11,'d'], [13,12,12,'s'],
    ],
    heihachi_up: [
      [3,1,1,'L'], [3,2,2,'B'], [3,17,17,'B'], [3,18,18,'L'], [4,1,3,'B'], [4,16,18,'B'], [5,2,4,'B'], [5,7,13,'s'],
      [5,15,17,'B'], [6,2,4,'B'], [6,6,7,'s'], [6,8,11,'h'], [6,12,13,'s'], [6,15,17,'B'], [7,3,16,'B'], [8,3,16,'B'],
      [9,3,16,'B'], [10,3,16,'B'], [11,4,4,'s'], [11,5,14,'D'], [11,15,15,'s'], [12,5,5,'s'], [12,6,13,'d'],
      [12,14,14,'s'], [13,6,6,'s'], [13,7,12,'d'], [13,13,13,'s'],
    ],
    mohawk_down: [
      [2,9,9,'L'], [2,10,10,'B'], [3,8,11,'B'], [4,8,8,'B'], [4,9,9,'L'], [4,10,11,'B'], [5,6,7,'F'], [5,8,11,'B'],
      [5,12,13,'F'], [6,4,7,'F'], [6,8,9,'B'], [6,10,10,'L'], [6,11,11,'B'], [6,12,15,'F'], [7,4,7,'F'], [7,8,11,'B'],
      [7,12,15,'F'], [8,4,7,'F'], [8,8,11,'D'], [8,12,15,'F'], [9,4,7,'F'], [9,12,15,'F'], [10,3,3,'s'], [10,16,16,'s'],
      [11,3,3,'d'], [11,16,16,'d'],
    ],
    mohawk_side: [
      [2,8,8,'L'], [2,9,10,'B'], [3,5,5,'L'], [3,6,9,'B'], [3,10,10,'L'], [3,11,11,'B'], [4,4,12,'B'], [5,3,13,'B'],
      [6,3,5,'B'], [6,6,8,'F'], [6,9,13,'s'], [7,3,4,'B'], [7,5,8,'F'], [7,9,13,'s'], [8,3,4,'D'], [8,5,8,'F'],
      [8,9,13,'s'], [9,3,4,'D'], [9,5,8,'F'], [9,9,13,'s'], [10,3,11,'s'], [10,13,13,'s'], [11,3,4,'s'], [11,5,5,'d'],
      [11,6,11,'s'], [11,13,13,'s'], [12,4,10,'s'], [12,12,12,'s'], [13,5,5,'s'], [13,6,11,'d'], [13,12,12,'s'],
    ],
    mohawk_up: [
      [2,8,8,'B'], [2,9,10,'L'], [2,11,11,'B'], [3,8,11,'B'], [4,8,11,'B'], [5,6,7,'F'], [5,8,8,'B'], [5,9,10,'L'],
      [5,11,11,'B'], [5,12,13,'F'], [6,4,7,'F'], [6,8,11,'B'], [6,12,15,'F'], [7,4,7,'F'], [7,8,11,'B'], [7,12,15,'F'],
      [8,4,7,'F'], [8,8,11,'B'], [8,12,15,'F'], [9,4,7,'F'], [9,8,11,'B'], [9,12,15,'F'], [10,4,7,'F'], [10,8,11,'B'],
      [10,12,15,'F'], [11,4,7,'s'], [11,8,11,'B'], [11,12,15,'s'], [12,5,8,'s'], [12,9,10,'D'], [12,11,14,'s'],
      [13,6,6,'s'], [13,7,12,'d'], [13,13,13,'s'],
    ],
  };

  function paintHairRuns(g, p, runs) {
    const col = {
      B: p.hair, D: p.hairDark, L: p.hairLight,
      R: '#e06478', r: '#f59aa8', x: '#a83c50',
      G: '#f0b65e', g: '#c88c3c', T: '#e8788a', F: '#d2b498', H: '#fff8ef',
      s: p.skin, d: p.skinDark, h: p.skinLight
    };
    for (let i = 0; i < runs.length; i++) {
      const c = col[runs[i][3]];
      if (c) g.row(runs[i][0], runs[i][1], runs[i][2], c);
    }
  }

  function backHead(g, p) {
    const B = p.hair, D = p.hairDark, L = p.hairLight;
    const st = p.style;
    // 💇 새·수정 헤어 10종은 뒤통수 배치를 그대로 칠합니다
    const upRuns = HAIR_RUNS[st + '_up'];
    if (upRuns) { paintHairRuns(g, p, upRuns); return; }

    if (st === 'bun') {
      g.row(2, 9, 10, B);
      g.row(3, 8, 11, B);
      g.set(8, 2, B);
      g.set(11, 2, B);
      g.row(4, 9, 10, D);
      g.set(9, 2, L);
      g.set(11, 3, D);
      // 똥머리 아래 뒤통수 — 기존 둥근 머리 모양 그대로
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
      return;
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

    if (st === 'wave') {
      // 기존 긴 생머리 뒷모습 — 허리선까지 일자로 떨어지는 커튼(longBackOverlay가 마저 그림)
      g.row(5, 7, 12, B);
      g.row(6, 6, 13, B);
      g.row(7, 5, 14, B);
      for (let y = 8; y < 13; y++) g.row(y, 4, 15, B);
      g.row(13, 4, 15, B);
      g.set(7, 5, L); g.set(8, 5, L); g.set(7, 6, L);
      return;
    }

    /* ---- 🆕 미용실에서 고르는 6종 (뒷모습) ---- */
    if (st === 'highpony') {
      // 높이 묶은 자리가 정수리에 동글게 올라오고, 꼬리는 hairBack이 그립니다
      g.row(2, 8, 11, B);
      g.row(3, 8, 11, B);
      g.row(4, 7, 12, B);
      g.row(5, 7, 12, B);
      g.row(6, 6, 13, B);
      g.row(7, 5, 14, B);
      for (let y = 8; y < 12; y++) g.row(y, 4, 15, B);
      g.row(12, 5, 14, B);
      g.row(13, 6, 13, B);
      g.set(6, 13, D); g.set(13, 13, D);
      g.row(9, 7, 12, L);
      g.set(9, 3, D);
      return;
    }

    if (st === 'twin') {
      g.row(3, 8, 11, B);
      g.row(4, 7, 12, B);
      g.row(5, 6, 13, B);
      g.row(6, 5, 14, B);
      g.row(7, 4, 15, B);
      for (let y = 8; y < 12; y++) g.row(y, 4, 15, B);
      g.row(12, 5, 14, B);
      g.row(13, 6, 13, B);
      g.set(6, 13, D); g.set(13, 13, D);
      g.row(9, 7, 12, L);
      return;
    }

    if (st === 'bob') {
      g.row(3, 8, 11, B);
      g.row(4, 7, 12, B);
      g.row(5, 6, 13, B);
      g.row(6, 5, 14, B);
      g.row(7, 4, 15, B);
      for (let y = 8; y <= 12; y++) g.row(y, 4, 15, B);
      g.row(13, 4, 15, B);
      g.row(14, 4, 15, D);
      g.set(4, 12, D); g.set(15, 12, D);
      g.row(8, 7, 11, L);
      return;
    }

    /* ---- 🆕 남자 머리 3종 (뒷모습) ---- */
    if (st === 'pompadour') {
      // 위로 쓸어 올린 볼륨이 정수리 위로 솟고, 목덜미는 짧게 밀었습니다
      g.row(2, 6, 10, B);
      g.row(3, 5, 12, B);
      g.row(4, 4, 14, B);
      g.row(5, 4, 15, B);
      for (let y = 6; y <= 11; y++) g.row(y, 4, 15, B);
      g.row(12, 5, 14, B);
      g.row(13, 6, 13, D);
      g.row(2, 6, 9, L);
      g.set(11, 3, D); g.set(12, 3, D);
      g.row(10, 7, 12, D);
      return;
    }

    if (st === 'comma') {
      // 한쪽이 더 부푼 댄디 볼륨 — 뒤에서도 좌우 높이가 다릅니다
      g.row(3, 6, 12, B);
      g.row(4, 5, 14, B);
      g.row(5, 4, 15, B);
      for (let y = 6; y < 12; y++) g.row(y, 4, 15, B);
      g.row(12, 5, 14, B);
      g.row(13, 5, 14, B);
      g.set(6, 13, D); g.set(13, 13, D);
      g.row(3, 7, 11, L);
      g.set(12, 4, D);
      // 넘긴 머리 끝이 오른쪽 목덜미로 살짝 내려옵니다
      g.set(14, 12, B); g.set(14, 13, B); g.set(15, 13, D);
      return;
    }

    // pony (공통) — 뒷모습 정수리는 볼록하게 솟지 않게 둥근 두상으로 평탄하게 다듬습니다
    g.row(5, 6, 13, B);
    g.row(6, 4, 15, B);
    g.row(7, 4, 15, B);
    for (let y = 8; y < 12; y++) g.row(y, 4, 15, B);
    g.row(12, 5, 14, B);
    g.row(13, 5, 8, B);
    g.row(13, 11, 14, B);
    g.set(6, 13, D);
    g.set(13, 13, D);
    g.row(5, 8, 11, L);
    g.set(6, 6, L); g.set(7, 6, L);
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

    /* ---- 🆕 몸 뒤로 흘러내리는 새 머리 ---- */
    const sway2 = frame === 1 ? 1 : frame === 2 ? -1 : 0;

    if (st === 'highpony') {
      if (view === 'side') {
        // 옆 — 정수리 뒤에 묶은 꼬리가 뒤통수를 따라 내려갑니다
        g.row(2, 8, 11, B);
        g.set(6, 2, B); g.set(5, 3, B);
        g.set(4, 4, B); g.set(4, 5, B);
        g.set(3, 6, B); g.set(3, 7, B);
        g.set(3, 8, B); g.set(3, 9, B);
        g.set(4, 10, B); g.set(4, 11, B);
        g.set(4 + (sway2 > 0 ? 1 : 0), 12, B);
        g.set(4, 7, D); g.set(3, 9, D);
      } else {
        // 정면·뒷면 — 높이 묶어 뒤로 넘긴 꼬리가 오른쪽 어깨 아래로 내려옵니다
        g.set(12, 13, B); g.set(13, 13, B);
        g.set(12, 14, B); g.set(13, 14, B); g.set(14, 14, D);
        g.set(12, 15, B); g.set(13, 15, B); g.set(14, 15, B);
        g.set(12, 16, B); g.set(13, 16, B); g.set(14, 16, B);
        g.set(13, 17, B); g.set(14, 17, D);
        g.set(13 + sway2, 18, B);
        g.set(14, 14, D); g.set(14, 16, D);
      }
    }

    if (st === 'twin') {
      if (view === 'side') {
        // 옆 — 뒤쪽으로 한 갈래만 보입니다
        g.set(3, 5, B); g.set(2, 6, B);
        for (let y = 6; y <= 11; y++) { g.set(1, y, B); g.set(2, y, D); }
        g.set(2, 12, B); g.set(3, 13, B);
      } else {
        // 정면·뒷면 — 귀 옆에서 묶어 아래로 떨어지는 두 갈래
        for (let y = 7; y <= 11; y++) {
          g.set(2, y, B); g.set(3, y, D);
          g.set(16, y, D); g.set(17, y, B);
        }
        g.set(2, 12, B); g.set(1, 12, B);
        g.set(17, 12, B); g.set(18, 12, B);
        g.set(1, 13 + (sway2 > 0 ? 1 : 0), B);
        g.set(18, 13 + (sway2 < 0 ? 1 : 0), B);
        g.set(2, 11, D);
        g.set(17, 11, D);
      }
    }

    if ((st === 'halfup' || st === 'long') && view === 'side') {
      // 옆 — 목덜미에서 등 뒤로 곧게 떨어지는 긴 머리 (몸통보다 먼저 그려 몸 뒤에 깔립니다)
      for (let y = 14; y <= 18; y++) { g.set(3, y, D); g.row(y, 4, 6, B); g.set(7, y, D); }
      const sway3 = frame === 1 ? 1 : frame === 2 ? -1 : 0;
      if (sway3 === 0) g.row(19, 3, 6, D);
      else if (sway3 > 0) g.row(19, 3, 7, D);
      else g.row(19, 3, 5, D);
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

    // 💇 새·수정 헤어 10종 — 앞모습 배치를 그대로 칠합니다
    const downRuns = HAIR_RUNS[st + '_down'];
    if (downRuns) {
      if (st === 'heihachi') {
        // 민머리 — 공통 덮개를 피부로 되돌리고 반짝이는 정수리만 남깁니다
        g.row(5, 7, 12, p.skin); g.row(6, 6, 13, p.skin); g.row(7, 5, 14, p.skin); g.row(8, 4, 15, p.skin);
      }
      paintHairRuns(g, p, downRuns);
      return;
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

    if (st === 'wave') {
      // 기존 긴 생머리 앞모습 — 가운데 가른 앞머리와 어깨까지 내려오는 두 갈래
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
      return;
    }

    /* ---- 🆕 미용실에서 고르는 6종 (앞모습) ---- */
    if (st === 'highpony') {
      // 뒤로 싹 넘겨 높이 묶은 머리 — 정수리에 묶은 자리만 동글게
      g.row(2, 8, 11, B);
      g.row(3, 8, 11, B);
      g.set(9, 2, L); g.set(8, 2, D);
      g.row(4, 7, 12, B);
      g.set(7, 3, D); g.set(12, 3, D);
      // 이마를 시원하게 넘긴 옆머리 — 귀 앞쪽만 살짝
      for (let y = 9; y <= 11; y++) {
        g.set(4, y, B); g.set(15, y, B); g.set(5, y, D); g.set(14, y, D);
      }
      g.set(4, 12, B); g.set(15, 12, B);
      // 넘긴 결
      g.set(6, 7, D); g.set(9, 7, D); g.set(12, 7, D);
      g.row(6, 8, 11, L);
      return;
    }

    if (st === 'twin') {
      // 가지런한 앞머리
      g.row(9, 4, 15, B);
      g.set(6, 9, D); g.set(9, 9, D); g.set(13, 9, D);
      for (let y = 10; y <= 11; y++) {
        g.set(4, y, B); g.set(5, y, D);
        g.set(15, y, B); g.set(14, y, D);
      }
      // 귀 옆에 묶은 자리 — 리본
      g.set(3, 6, B); g.set(4, 6, D); g.set(2, 6, L);
      g.set(16, 6, B); g.set(15, 6, D); g.set(17, 6, L);
      // 윤기
      g.row(7, 7, 10, L);
      return;
    }

    if (st === 'bob') {
      // 눈썹 위 가지런한 단발 앞머리
      g.row(9, 4, 15, B);
      g.set(8, 9, D); g.set(11, 9, D);
      // 턱선까지 곧게 떨어지는 옆머리
      for (let y = 10; y <= 13; y++) {
        g.set(4, y, B); g.set(5, y, D);
        g.set(15, y, B); g.set(14, y, D);
      }
      // 안쪽으로 말린 밑단
      g.row(14, 3, 6, B); g.row(14, 13, 16, B);
      g.row(15, 3, 5, B); g.row(15, 14, 16, B);
      g.set(3, 14, D); g.set(16, 14, D);
      // 윤기
      g.row(6, 7, 11, L);
      return;
    }

    /* ---- 🆕 남자 머리 3종 (앞모습) ---- */
    if (st === 'pompadour') {
      // 위로 쓸어 올린 리젠트 — 반듯하게 솟은 볼륨과 시원한 이마
      g.row(2, 7, 11, B);
      g.row(3, 5, 13, B);
      g.row(4, 4, 15, B);
      g.row(5, 4, 15, B);
      g.row(6, 4, 15, B);
      g.set(5, 3, D); g.set(13, 3, D);
      g.set(4, 4, D);
      g.set(8, 2, L); g.set(9, 3, L);
      // 빗어 넘긴 결 — 왼쪽에서 오른쪽 뒤로
      g.set(6, 5, D); g.set(9, 6, D); g.set(12, 6, D); g.set(14, 5, D);
      // 이마선 — 관자놀이만 살짝 덮고 이마는 시원하게 (짧게 정리한 옆머리)
      g.set(4, 9, B); g.set(5, 9, D);
      g.set(15, 9, B); g.set(14, 9, D);
      g.set(4, 10, B); g.set(15, 10, D);
      return;
    }

    if (st === 'comma') {
      // 한쪽으로 쓸어내려 끝이 쉼표처럼 말리는 앞머리
      g.row(3, 5, 11, B);
      g.row(4, 4, 13, B);
      g.row(5, 4, 14, B);
      g.set(5, 3, D); g.set(11, 3, D); g.set(12, 4, D);
      g.row(3, 6, 9, L);
      // 앞머리 — 이마 왼쪽을 덮고 오른쪽 이마는 드러납니다
      g.row(9, 4, 11, B);
      g.set(8, 9, D); g.set(11, 9, D);
      // 말린 끝(쉼표) — 왼쪽 관자놀이에서 안으로 살짝 감깁니다
      g.set(4, 10, B); g.set(5, 10, B); g.set(5, 11, B);
      g.set(6, 11, B); g.set(5, 12, D);
      // 오른쪽은 짧게 — 이마와 귀가 시원합니다
      g.set(15, 9, B); g.set(15, 10, D);
      g.set(10, 5, D);
      return;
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

    // 💇 새·수정 헤어 10종 — 옆모습 배치를 그대로 칠합니다
    const sideRuns = HAIR_RUNS[st + '_side'];
    if (sideRuns) {
      if (st === 'heihachi' || st === 'mohawk') {
        // 민머리·밀림 옆머리 — 공통 옆 덮개를 피부로 되돌립니다
        g.row(5, 8, 13, p.skin); g.row(6, 6, 13, p.skin); g.row(7, 5, 14, p.skin); g.row(8, 5, 15, p.skin);
        g.row(9, 4, 10, p.skin); g.row(10, 4, 8, p.skin); g.row(11, 4, 7, p.skin); g.row(12, 5, 7, p.skin);
        g.set(6, 13, p.skinDark); g.set(7, 13, p.skinDark); g.set(8, 13, p.skin);
        g.set(10, 9, p.skin); g.set(8, 10, p.skin); g.set(7, 11, p.skin); g.set(5, 11, p.skin);
        g.set(8, 6, p.skin); g.set(7, 7, p.skin);
      } else {
        g.set(15, 8, null);
      }
      paintHairRuns(g, p, sideRuns);
      return;
    }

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

    if (st === 'wave') {
      // 기존 긴 생머리 옆모습 — 뒤통수·귀를 덮고 목덜미에서 어깨 아래로 곧게 떨어집니다
      for (let y = 8; y <= 13; y++) g.set(4, y, B);
      g.set(5, 13, B);
      const sway = frame === 1 ? -1 : frame === 2 ? 1 : 0;
      for (let y = 14; y <= 19; y++) {
        g.set(4, y, B); g.set(5, y, B); g.set(6, y, B); g.set(7, y, D);
      }
      g.set(7 - (sway ? 1 : 0), 19, null);
      g.set(7 + sway, 19, B);
      if (sway) g.set(4 + sway, 19, D);
      g.set(5, 11, B);
      return;
    }

    /* ---- 🆕 미용실에서 고르는 6종 (옆모습) ---- */
    if (st === 'highpony') {
      // 정수리 뒤로 넘겨 묶은 자리 — 꼬리는 hairBack이 그립니다
      g.row(2, 8, 10, B);
      g.row(3, 8, 11, D);
      g.set(8, 2, L);
      g.set(14, 6, B);
      return;
    }

    if (st === 'twin') {
      // 앞머리 + 귀 옆 리본 (꼬리는 hairBack)
      g.set(14, 6, B);
      g.set(5, 6, D);
      g.set(4, 6, L);
      return;
    }

    if (st === 'bob') {
      // 턱선에서 곱게 잘린 단발
      for (let y = 9; y <= 13; y++) { g.set(3, y, B); g.set(4, y, D); }
      g.row(14, 3, 6, B);
      g.row(15, 3, 6, B);
      g.set(3, 14, D);
      g.set(14, 7, B);
      return;
    }

    /* ---- 🆕 남자 머리 3종 (옆모습) ---- */
    if (st === 'pompadour') {
      // 앞쪽으로 솟았다가 뒤로 넘어가는 볼륨
      g.row(2, 9, 12, B);
      g.row(3, 7, 13, B);
      g.row(4, 6, 14, B);
      g.set(8, 2, D); g.set(13, 3, D);
      g.row(2, 9, 11, L);
      g.set(14, 4, B); g.set(15, 5, B);
      // 빗어 넘긴 결
      g.set(10, 5, D); g.set(11, 6, D);
      // 귀 앞은 짧게 — 관자놀이를 드러냅니다
      g.row(9, 8, 9, B);
      return;
    }

    if (st === 'comma') {
      // 둥글게 부푼 앞머리가 이마 쪽으로 넘어옵니다
      g.row(3, 8, 12, B);
      g.row(4, 6, 14, B);
      g.row(5, 5, 15, B);
      g.set(7, 3, D); g.set(13, 4, D);
      g.row(3, 9, 11, L);
      // 쉼표처럼 말린 앞머리 끝
      g.row(9, 10, 12, B);
      g.set(12, 10, D); g.set(13, 9, B);
      g.set(6, 4, L);
      return;
    }

  }

  // 뒷면 — 정수리부터 허리선까지 넓고 매끈하게 일자로 떨어지는 커튼 (웨이브 롱)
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
      if (p.style === 'wave') longBackOverlay(g, p, frame);
      else if (!HAIR_RUNS[p.style + '_up']) {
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

  /* ---------------------------------------------------------- 🐑 양 코스튬 스프라이트 (붉은양 · 흰양)
   * 2027-01-01e — 일반 캐릭터(20×26·발밑 줄 22)를 베이스로 그린 뒤 양 코스튬을 입힙니다.
   *   ① 일반 캐릭터 build()로 아바타·머리 모양·머리색·태닝·방향·걷기 프레임을 그대로 그립니다.
   *   ② 상의·하의·신발 색을 양 팔레트(붉은양/흰양)로 물들이고, 머리(0~14행)를 지운 자리에
   *      양 후드·황금 뿔·양귀·얼굴 창·크림/흰 배·리본/목걸이·골드 벨·꼬리를 얹습니다.
   *   ③ 얼굴 창(앞 8~13행 · 옆 8~13행)에는 일반 캐릭터의 얼굴(피부·눈·볼·입·앞머리·머리색)을 그대로 비춥니다.
   *   ④ 15행 아래 몸통은 머리카락이 덮기 전의 온전한 몸으로 먼저 채웁니다 — 가장 짧은 머리('buzz') 기준
   *      build()에서 뽑은 몸통 픽셀만 사용(2027-01-01d에서 긴 머리 뒷모습의 몸통이 통째로 비던 구멍 수정).
   *      머리카락(포니테일 끝·긴 머리 갈래)은 쓰지 않으므로 23종 헤어 × 4방향 × 걷기 0/1/2 어디서도
   *      후드 밖 머리카락이 0픽셀이고, 몸통은 100% 꽉 찹니다.
   *   방향 down/up/right + left=right 좌우 반전, 걷기 0/1/2 — 모두 캐시합니다. */
  function isSheepOutfit(oid) {
    const o = oid ? OUTFIT_BY_ID[oid] : null;
    return !!(o && (o.art === 'sheep' || o.art === 'sheep_cream'));
  }
  // 양 종류별 팔레트 — O 외곽선 · M 후드/몸통 · D 그늘 · L 밝음 · W/w 배·꼬리 · G/g/Y 황금 뿔 · P/Q 양귀 ·
  //                 R/r/s 목걸이(붉은양) 또는 빨간 리본(흰양) · B/b/y 골드 벨 · S 신발 · e/n 후드 위 작은 양 얼굴
  const SHEEP_KINDS = {
    sheep: {
      O: LINE,
      M: '#c93b44', D: '#9c262e', L: '#e05861', X: '#ef8089',
      W: '#fff6e8', w: '#ecd8bd',
      G: '#f5c453', g: '#c88f2c', Y: '#ffe9a4',
      P: '#f2a3ab', Q: '#d97c88',
      R: '#fff6e8', r: '#e2c9a8', s: '#ffffff',
      B: '#f5c453', b: '#c88f2c', y: '#ffe9a4',
      S: '#7c1f26', e: '#3a2a24', n: '#6b3b32'
    },
    sheep_cream: {
      O: LINE,
      M: '#fbf7ee', D: '#e2d6c5', L: '#ffffff', X: '#ffffff',
      W: '#ffffff', w: '#e9dcc6',
      G: '#f5c453', g: '#c88f2c', Y: '#ffe9a4',
      P: '#f2a3ab', Q: '#d97c88',
      R: '#d94343', r: '#a8292f', s: '#f47a77',
      B: '#f5c453', b: '#c88f2c', y: '#ffe9a4',
      S: '#cdb99e', e: '#3a2a24', n: '#6b3b32'
    }
  };
  // 후드 실루엣 — [행, [[x0, x1], ...]]
  const SHEEP_HOOD = {
    down: [
      [1, [[7, 8], [11, 12]]], [2, [[6, 13]]], [3, [[4, 15]]], [4, [[3, 16]]],
      [5, [[3, 16]]], [6, [[2, 17]]], [7, [[2, 17]]], [8, [[2, 17]]], [9, [[2, 17]]],
      [10, [[2, 17]]], [11, [[2, 17]]], [12, [[3, 16]]], [13, [[4, 15]]], [14, [[5, 6], [13, 14]]]
    ],
    up: [
      [1, [[7, 8], [11, 12]]], [2, [[6, 13]]], [3, [[4, 15]]], [4, [[3, 16]]],
      [5, [[3, 16]]], [6, [[2, 17]]], [7, [[2, 17]]], [8, [[2, 17]]], [9, [[2, 17]]],
      [10, [[2, 17]]], [11, [[2, 17]]], [12, [[3, 16]]], [13, [[4, 15]]], [14, [[6, 13]]]
    ],
    side: [
      [1, [[7, 8], [11, 12]]], [2, [[5, 13]]], [3, [[4, 14]]], [4, [[3, 15]]],
      [5, [[2, 15]]], [6, [[2, 15]]], [7, [[1, 15]]], [8, [[1, 12]]], [9, [[1, 10]]],
      [10, [[2, 8]]], [11, [[2, 7]]], [12, [[3, 7]]], [13, [[4, 7]]], [14, [[5, 8]]]
    ]
  };
  // 후드 얼굴 창 — 일반 캐릭터의 얼굴 픽셀을 그대로 비추는 칸 (앞: 정면 얼굴 8~13행 · 옆: 오른쪽 얼굴 8~13행)
  const SHEEP_WIN = {
    down: [[8, 6, 13], [9, 5, 14], [10, 4, 15], [11, 4, 15], [12, 5, 14], [13, 7, 12]],
    up: [],
    side: [[8, 13, 15], [9, 11, 15], [10, 9, 16], [11, 8, 16], [12, 8, 15], [13, 8, 14]]
  };
  const SHEEP_HORN6 = [
    ' .OOOO.',
    'OYYGGGO',
    'OYGgGGO',
    'OYGgGGO',
    'OGGggGO',
    ' .OOOO.'
  ];
  const SHEEP_EAR_L = ['.OO.', 'OPPO', 'OQPO', '.OO.'];
  const SHEEP_EAR_R = ['.OO.', 'OPPO', 'OPQO', '.OO.'];
  // 후드 밖(20×26 격자 밖)으로 나간 오버레이 픽셀 수 — 자동 검사에서 0을 확인합니다
  const sheepClip = { n: 0 };

  function sheepPut(ov, x, y, role) {
    if (x >= 0 && x < W && y >= 0 && y < H) ov[y][x] = role;
    else sheepClip.n++;
  }
  function sheepGet(ov, x, y) {
    return (x >= 0 && x < W && y >= 0 && y < H) ? ov[y][x] : null;
  }
  function sheepWool(ov, pts, role) {
    for (let i = 0; i < pts.length; i++) {
      const cur = sheepGet(ov, pts[i][0], pts[i][1]);
      if (cur === 'M' || cur === 'L' || cur === 'X' || cur === 'D') sheepPut(ov, pts[i][0], pts[i][1], role);
    }
  }
  function sheepStamp(ov, rows, x0, y0) {
    for (let j = 0; j < rows.length; j++) {
      for (let i = 0; i < rows[j].length; i++) {
        const ch = rows[j].charAt(i);
        if (ch !== ' ' && ch !== '.') sheepPut(ov, x0 + i, y0 + j, ch);
      }
    }
  }
  function sheepRow(ov, y, x0, x1, role) {
    for (let x = x0; x <= x1; x++) sheepPut(ov, x, y, role);
  }

  // 일반 캐릭터 팔레트(p)·방향(view: down|up|side)·걷기(frame: 0/1/2) → 양 코스튬 20×26 픽셀 격자
  // hairTail=true(양 후드 없이 몸통만 단독 착용, 2027-01-01h): 15행 아래로 내려오는 착용자의 진짜 머리카락을
  //   양 몸통 위에 그대로 덮습니다. false(후드와 함께 착용)면 기존처럼 buzz 기준 몸통만 남깁니다.
  function sheepCompose(kind, p, view, frame, hairTail) {
    const kc = SHEEP_KINDS[kind] || SHEEP_KINDS.sheep;
    // 얼굴 창(앞·옆)과 옆모습 손은 착용자의 진짜 머리(base)에서, 15행 아래 몸통은 가장 짧은 머리('buzz') 기준
    // bodyBase 에서 뽑습니다 — 긴 머리(긴 생머리·웨이브 롱·레이어드 컷·반묶음 리본)가 등판을 덮고 있어도 몸통에 구멍이 생기지 않습니다
    const base = build(p, view, frame);
    const pBody = Object.assign({}, p, { style: 'buzz' });
    const bodyBase = build(pBody, view, frame);
    const out = [];
    const body = [];
    for (let y = 0; y < H; y++) {
      out.push(new Array(W).fill(null));
      body.push(new Array(W).fill(false));
    }
    // ① 몸(상의·하의·신발)을 양 팔레트로 물들입니다
    const map = {};
    if (p.top) map[p.top] = kc.M;
    if (p.topDark) map[p.topDark] = kc.D;
    if (p.topLight) map[p.topLight] = kc.L;
    if (p.pants) map[p.pants] = kc.M;
    if (p.pantsDark) map[p.pantsDark] = kc.D;
    if (p.shoe) map[p.shoe] = kc.S;
    const bodyCol = {};
    [kc.M, kc.D, kc.L, kc.S, p.skin, p.skinDark].forEach(function (c) { if (c) bodyCol[c] = true; });
    // 0~14행(머리)은 새로 그리므로 버리고, 15행 아래는 짧은 머리 기준 몸통(bodyBase)에서 몸 팔레트(상의·하의·신발·
    // 피부) 픽셀만 옮깁니다 — 머리카락·머리끈·옛 외곽선은 bodyBase 에 아예 없어 후드 밖으로 삐져나오지 않고,
    // 긴 머리가 등판을 덮었던 자리도 몸통으로 100% 채워집니다.
    for (let y = 15; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c0 = bodyBase[y][x];
        if (!c0) continue;
        const c = map[c0] || c0;
        if (bodyCol[c]) { out[y][x] = c; body[y][x] = true; }
      }
    }
    // 몸 실루엣 외곽선 — 기본 캐릭터의 g.outline과 같은 1px #3a2a24
    for (let y = 15; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (out[y][x]) continue;
        if ((x > 0 && body[y][x - 1]) || (x < W - 1 && body[y][x + 1]) ||
            (y > 15 && body[y - 1][x]) || (y < H - 1 && body[y + 1][x])) out[y][x] = LINE;
      }
    }

    // ② 후드·황금 뿔·양귀·얼굴 창·배·리본/목걸이·꼬리 오버레이
    const ov = [];
    for (let y = 0; y < H; y++) ov.push(new Array(W).fill(null));
    const hood = SHEEP_HOOD[view] || SHEEP_HOOD.down;
    for (let i = 0; i < hood.length; i++) {
      const spans = hood[i][1];
      for (let j = 0; j < spans.length; j++) sheepRow(ov, hood[i][0], spans[j][0], spans[j][1], 'M');
    }
    if (view === 'down' || view === 'up') {
      sheepWool(ov, [[4, 4], [5, 4], [3, 6], [3, 7], [4, 10], [3, 11]], 'L');
      sheepWool(ov, [[16, 6], [17, 7], [17, 8], [16, 9], [16, 10], [15, 12]], 'D');
      sheepWool(ov, [[6, 5], [7, 5], [6, 6]], 'L');
      sheepWool(ov, [[7, 6], [8, 6]], 'D');
      sheepWool(ov, [[12, 4], [13, 4]], 'L');
      sheepWool(ov, [[13, 5], [14, 5]], 'D');
      sheepWool(ov, [[5, 11], [6, 11]], 'L');
      sheepWool(ov, [[6, 12], [7, 12]], 'D');
      sheepWool(ov, [[13, 11], [14, 11]], 'L');
      sheepWool(ov, [[12, 12], [13, 12]], 'D');
      if (view === 'up') {
        sheepWool(ov, [[15, 10], [14, 11], [13, 12], [12, 12], [11, 12], [10, 12], [9, 12], [8, 11], [15, 8]], 'D');
        sheepWool(ov, [[4, 8], [4, 9], [5, 10], [6, 11]], 'L');
      }
    } else {
      sheepWool(ov, [[5, 3], [6, 3], [3, 5], [2, 6], [4, 10], [3, 11]], 'L');
      sheepWool(ov, [[13, 5], [14, 6], [14, 7], [10, 8], [8, 11], [7, 12]], 'D');
      sheepWool(ov, [[7, 4], [8, 4]], 'L');
      sheepWool(ov, [[8, 5], [9, 5]], 'D');
      sheepWool(ov, [[3, 8], [3, 9]], 'L');
      sheepWool(ov, [[4, 9], [4, 10]], 'D');
      sheepWool(ov, [[6, 10], [7, 10]], 'L');
      sheepWool(ov, [[7, 11], [8, 11]], 'D');
    }
    if (view === 'down' || view === 'up') {
      sheepStamp(ov, SHEEP_HORN6, 1, 2);
      sheepStamp(ov, SHEEP_HORN6.map(function (r) { return r.split('').reverse().join(''); }), 13, 2);
      sheepStamp(ov, SHEEP_EAR_L, 0, 8);
      sheepStamp(ov, SHEEP_EAR_R, 16, 8);
    } else {
      sheepStamp(ov, SHEEP_HORN6, 3, 2);
      sheepStamp(ov, SHEEP_EAR_L, 0, 8);
    }

    if (view === 'down') {
      // 후드 위 작은 양 얼굴 — 눈 2개 + 갈색 주둥이
      sheepPut(ov, 8, 4, 'e'); sheepPut(ov, 11, 4, 'e');
      sheepPut(ov, 9, 5, 'n'); sheepPut(ov, 10, 5, 'n');
      // 크림/흰 배
      sheepRow(ov, 15, 9, 10, 'W');
      sheepRow(ov, 16, 8, 11, 'W');
      sheepRow(ov, 17, 8, 11, 'W');
      sheepRow(ov, 18, 8, 11, 'W');
      sheepRow(ov, 19, 9, 10, 'w');
      sheepPut(ov, 8, 18, 'w'); sheepPut(ov, 11, 18, 'w');
      if (kind === 'sheep_cream') {
        // 빨간 리본
        sheepPut(ov, 7, 14, 'R'); sheepPut(ov, 8, 14, 's'); sheepPut(ov, 9, 14, 'r'); sheepPut(ov, 10, 14, 'r'); sheepPut(ov, 11, 14, 's'); sheepPut(ov, 12, 14, 'R');
        sheepPut(ov, 7, 15, 'r'); sheepPut(ov, 8, 15, 'R'); sheepPut(ov, 9, 15, 's'); sheepPut(ov, 10, 15, 's'); sheepPut(ov, 11, 15, 'R'); sheepPut(ov, 12, 15, 'r');
        sheepPut(ov, 8, 13, 'R'); sheepPut(ov, 11, 13, 'R');
        sheepPut(ov, 8, 16, 'r'); sheepPut(ov, 11, 16, 'r');
      } else {
        // 크림 목걸이 + 골드 벨
        sheepRow(ov, 14, 7, 12, 'r');
        sheepPut(ov, 9, 14, 'B'); sheepPut(ov, 10, 14, 'y');
        sheepPut(ov, 9, 15, 'G'); sheepPut(ov, 10, 15, 'b');
        sheepPut(ov, 9, 16, 'b'); sheepPut(ov, 10, 16, 'b');
        sheepPut(ov, 8, 13, 'r'); sheepPut(ov, 11, 13, 'r');
      }
    } else if (view === 'up') {
      // 동글동글한 양 꼬리
      const inner = [[18, 8, 11], [19, 7, 12], [20, 7, 12], [21, 8, 11], [22, 9, 10]];
      for (let i = 0; i < inner.length; i++) sheepRow(ov, inner[i][0], inner[i][1], inner[i][2], 'W');
      sheepPut(ov, 8, 19, 'L'); sheepPut(ov, 9, 19, 'L');
      sheepPut(ov, 11, 20, 'w'); sheepPut(ov, 12, 20, 'w'); sheepPut(ov, 11, 21, 'w'); sheepPut(ov, 10, 22, 'w');
      [[9, 17], [10, 17], [7, 18], [12, 18], [6, 19], [13, 19], [6, 20], [13, 20],
       [7, 21], [12, 21], [8, 22], [11, 22], [9, 23], [10, 23]].forEach(function (q) { sheepPut(ov, q[0], q[1], 'O'); });
      if (kind === 'sheep_cream') {
        sheepPut(ov, 8, 13, 'R'); sheepPut(ov, 11, 13, 'R');
        sheepPut(ov, 7, 14, 'R'); sheepPut(ov, 8, 14, 's'); sheepPut(ov, 9, 14, 'r'); sheepPut(ov, 10, 14, 'r'); sheepPut(ov, 11, 14, 's'); sheepPut(ov, 12, 14, 'R');
        sheepPut(ov, 7, 15, 'r'); sheepPut(ov, 8, 15, 'R'); sheepPut(ov, 9, 15, 's'); sheepPut(ov, 10, 15, 's'); sheepPut(ov, 11, 15, 'R'); sheepPut(ov, 12, 15, 'r');
        sheepPut(ov, 8, 16, 'r'); sheepPut(ov, 11, 16, 'r');
      } else {
        sheepRow(ov, 13, 7, 12, 'r');
        sheepPut(ov, 9, 14, 'B'); sheepPut(ov, 10, 14, 'y');
        sheepPut(ov, 9, 15, 'G'); sheepPut(ov, 10, 15, 'b');
      }
    } else {
      // 오른쪽 보기 — 배·등 쪽 꼬리 뭉치·리본/벨
      sheepRow(ov, 15, 12, 13, 'W');
      sheepRow(ov, 16, 11, 13, 'W');
      sheepRow(ov, 17, 11, 13, 'W');
      sheepRow(ov, 18, 11, 13, 'W');
      sheepRow(ov, 19, 11, 13, 'w');
      const inner = [[17, 6, 7], [18, 5, 8], [19, 5, 8], [20, 6, 7]];
      for (let i = 0; i < inner.length; i++) sheepRow(ov, inner[i][0], inner[i][1], inner[i][2], 'W');
      sheepPut(ov, 5, 18, 'L'); sheepPut(ov, 6, 18, 'L');
      sheepPut(ov, 7, 19, 'w'); sheepPut(ov, 8, 19, 'w'); sheepPut(ov, 7, 20, 'w');
      [[6, 16], [7, 16], [5, 17], [8, 17], [4, 18], [4, 19], [5, 20], [6, 21], [7, 21]].forEach(function (q) { sheepPut(ov, q[0], q[1], 'O'); });
      if (kind === 'sheep_cream') {
        sheepPut(ov, 11, 14, 'R'); sheepPut(ov, 12, 14, 's'); sheepPut(ov, 13, 14, 'R');
        sheepPut(ov, 11, 15, 'r'); sheepPut(ov, 12, 15, 'R'); sheepPut(ov, 13, 15, 'r');
        sheepPut(ov, 13, 16, 'r');
      } else {
        sheepRow(ov, 14, 10, 13, 'r');
        sheepPut(ov, 12, 14, 'B'); sheepPut(ov, 13, 14, 'y');
        sheepPut(ov, 12, 15, 'G'); sheepPut(ov, 13, 15, 'b');
      }
    }

    // 옆모습 — 배 앞으로 흔들리는 손(일반 캐릭터의 피부 픽셀)을 그대로 되살립니다
    if (view === 'side') {
      for (let y = 15; y <= 19; y++) {
        for (let x = 0; x < W; x++) {
          if (bodyBase[y][x] && bodyBase[y][x] === p.skin) { ov[y][x] = null; out[y][x] = bodyBase[y][x]; }
        }
      }
    }

    // ③ 얼굴 창 — 일반 캐릭터의 진짜 얼굴(피부·눈·볼·입·앞머리·머리색·태닝)을 그대로 비춥니다
    const win = SHEEP_WIN[view] || [];
    const winSet = {};
    for (let i = 0; i < win.length; i++) {
      const y = win[i][0];
      for (let x = win[i][1]; x <= win[i][2]; x++) {
        winSet[x + ',' + y] = true;
        out[y][x] = base[y][x] || null;
        ov[y][x] = null;
      }
    }
    // 얼굴 창 테두리 — 창에 맞닿은 후드 칸을 외곽선으로
    for (let i = 0; i < win.length; i++) {
      const y = win[i][0];
      for (let x = win[i][1]; x <= win[i][2]; x++) {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          const nx = x + d[0], ny = y + d[1];
          if (nx < 0 || nx >= W || ny < 0 || ny >= H) return;
          if (winSet[nx + ',' + ny]) return;
          if (ov[ny][nx] !== null) ov[ny][nx] = 'O';
        });
      }
    }
    // 후드 실루엣 1px 외곽선 — 빈 곳/격자 밖에 닿은 오버레이 칸을 외곽선 색으로
    const add = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const role = ov[y][x];
        if (role === null || role === 'O') continue;
        let edge = false;
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (let k = 0; k < 4 && !edge; k++) {
          const nx = x + nb[k][0], ny = y + nb[k][1];
          if (nx < 0 || nx >= W || ny < 0 || ny >= H) edge = true;
          else if (ov[ny][nx] === null && !out[ny][nx]) edge = true;
        }
        if (edge) add.push([x, y]);
      }
    }
    for (let i = 0; i < add.length; i++) ov[add[i][1]][add[i][0]] = 'O';
    // 턱 밑 1px 빈틈 메우기 — 옆모습 14행(후드와 몸통 사이)에 좌우로 꽉 찬 칸 사이로 남는 투명 칸이
    // 생기지 않도록 몸 외곽선으로 채웁니다 (2027-01-01e — 1픽셀 구멍 0)
    for (let x = 0; x < W; x++) {
      if (out[14][x] || ov[14][x]) continue;
      let r = x;
      while (r < W && !out[14][r] && !ov[14][r]) r++;
      if (x > 0 && r < W && (out[14][x - 1] || ov[14][x - 1]) && (out[14][r] || ov[14][r])) {
        for (let k = x; k < r; k++) out[14][k] = LINE;
      }
      x = r;
    }

    // 후드를 함께 쓰면(hairTail=false) 기존 그대로 — 후드 밖으로 머리카락이 삐져나오지 않게 buzz 기준 몸통만 남깁니다
    if (!hairTail) {
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const role = ov[y][x];
          if (role === null) continue;
          const h = kc[role];
          if (!h) continue;
          out[y][x] = h;
        }
      }
      return out;
    }

    // ④ 2027-01-01h — 양 후드 없이 양 몸통만 단독 착용:
    //    15행 아래로 내려오는 착용자 본인의 실제 머리카락(긴 생머리·웨이브 롱·레이어드 컷·반묶음 리본·
    //    포니테일·하이 포니테일·단발 보브·트윈테일 꼬리, 머리끈·장식, 머리 외곽선)을 양 몸통 위에 그대로 덮습니다.
    //    base(실제 머리로 그린 일반 캐릭터)와 bodyBase(가장 짧은 머리 buzz 기준 몸통)의 15행 아래에서
    //    서로 다른 픽셀이 곧 착용자의 머리카락 레이어입니다 — 일반 평상복 + 같은 머리일 때와 머리 실루엣이
    //    100% 같아지고 머리카락 잘림 0px. 몸통에 가려져 원래 안 보이던 뒤머리 픽셀은 차이에 없으므로
    //    몸통 안쪽을 머리카락으로 침범하지 않습니다.
    //    단, 양 꼬리 뭉치(뒷모습 17행 아래 · 옆모습 뒤쪽 16행 아래)만은 머리카락 위에 마지막으로 얹어
    //    긴 머리를 입어도 양 꼬리가 귀엽게 그대로 보이도록 합니다.
    const isTail = function (x, y) {
      if (view === 'up') return y >= 17;
      if (view === 'side') return x <= 8 && y >= 16;
      return false;
    };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const role = ov[y][x];
        if (role === null || isTail(x, y)) continue;
        const h = kc[role];
        if (!h) continue;
        out[y][x] = h;
      }
    }
    for (let y = 15; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const hb = base[y][x], bb = bodyBase[y][x];
        if (hb !== bb && hb) out[y][x] = hb;
      }
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!isTail(x, y)) continue;
        const role = ov[y][x];
        if (role === null) continue;
        const h = kc[role];
        if (!h) continue;
        out[y][x] = h;
      }
    }
    return out;
  }

  function sheepToCanvas(cells) {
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

  /* ---------------------------------------------------------- 🐑 양 코스튬 후드·몸통 분리 (2027-01-01f)
   *  · 후드(모자 슬롯 red_sheep_hood / cream_sheep_hood): 0~14행의 오버레이(얼굴 창은 비움)만 뽑아
   *    hats.js가 모자 스프라이트로 그립니다. 후드 그림은 아바타·헤어·머리색·피부톤·걷기 프레임과 무관하게
   *    kind·view마다 하나로 고정입니다(전수 검사로 확인).
   *  · 몸통(의상 슬롯 red_sheep_suit / cream_sheep_suit): 15~25행은 전체 세트와 100% 같은 양 몸통,
   *    0~14행은 단독이면 착용자 본인의 머리·얼굴 그대로, 후드를 함께 쓰면(masked) 얼굴 창만 남깁니다.
   *    → 후드 오버레이 + (얼굴 창만 남긴) 몸통 = 기존 20270101e 전체 세트와 픽셀 동일. */
  const SHEEP_HOOD_ART = { red_sheep_hood: 'sheep', cream_sheep_hood: 'sheep_cream' };
  function sheepHoodArtOf(hatId) {
    return (typeof hatId === 'string' && SHEEP_HOOD_ART[hatId]) ? SHEEP_HOOD_ART[hatId] : '';
  }
  const sheepWinCache = {};
  function sheepInWin(view, x, y) {
    let m = sheepWinCache[view];
    if (!m) {
      m = {};
      const win = SHEEP_WIN[view] || [];
      for (let i = 0; i < win.length; i++) {
        for (let k = win[i][1]; k <= win[i][2]; k++) m[win[i][0] + ',' + k] = true;
      }
      sheepWinCache[view] = m;
    }
    return !!m[y + ',' + x];
  }
  // 후드 오버레이 격자(0~14행만, 얼굴 창은 투명) — kind·view마다 한 번만 계산합니다
  const sheepHoodGrids = {};
  function sheepHoodGrid(kind, view) {
    const k = (kind === 'sheep_cream' ? 'sheep_cream' : 'sheep') + ':' + view;
    if (sheepHoodGrids[k]) return sheepHoodGrids[k];
    const ref = buildPalette(0, '', 'buzz', '', null);
    ref.cut = 'pants'; ref.outfit = ''; ref.accent = '';
    const full = sheepCompose(kind, ref, view, 0);
    const grid = [];
    for (let y = 0; y < H; y++) {
      const row = new Array(W).fill(null);
      if (y <= 14) {
        for (let x = 0; x < W; x++) {
          if (sheepInWin(view, x, y)) continue;
          row[x] = full[y][x] || null;
        }
      }
      grid.push(row);
    }
    sheepHoodGrids[k] = grid;
    return grid;
  }
  const sheepHoodCanvases = {};
  function sheepHoodCanvas(kind, view) {
    const k = (kind === 'sheep_cream' ? 'sheep_cream' : 'sheep') + ':' + view;
    if (sheepHoodCanvases[k]) return sheepHoodCanvases[k];
    const c = sheepToCanvas(sheepHoodGrid(kind, view));
    sheepHoodCanvases[k] = c;
    return c;
  }
  // 몸통 전용 격자 — masked=true(후드와 함께): 0~14행은 얼굴 창만 / masked=false(단독): 0~14행은 본인 머리·얼굴
  function sheepBodyCells(kind, p, view, frame, masked) {
    // 후드 없이 몸통만 단독(masked=false)이면 15행 아래에도 착용자의 진짜 머리카락을 덮습니다(2027-01-01h)
    const full = sheepCompose(kind, p, view, frame, !masked);
    let base = null;
    const out = [];
    for (let y = 0; y < H; y++) {
      const row = new Array(W).fill(null);
      if (y <= 14) {
        if (masked) {
          for (let x = 0; x < W; x++) if (sheepInWin(view, x, y)) row[x] = full[y][x] || null;
        } else {
          if (!base) base = build(p, view, frame);
          for (let x = 0; x < W; x++) row[x] = base[y][x] || null;
        }
      } else {
        for (let x = 0; x < W; x++) row[x] = full[y][x] || null;
      }
      out.push(row);
    }
    return out;
  }
  // 후드를 쓸 때 평상복 캐릭터의 0~14행은 얼굴 창만 남기고 지우고, 15행 아래는 긴 머리끝·포니테일 꼬리가
  // 후드 밑으로 삐져나오지 않도록 가장 짧은 머리('buzz') 기준의 같은 몸·옷을 씁니다 — 목·어깨·뒷머리 삐져나옴 0px
  function hoodComposeCells(base, body, view) {
    const out = [];
    for (let y = 0; y < H; y++) {
      const row = new Array(W).fill(null);
      if (y <= 14) {
        for (let x = 0; x < W; x++) if (sheepInWin(view, x, y)) row[x] = base[y][x] || null;
      } else {
        for (let x = 0; x < W; x++) row[x] = body[y][x] || null;
      }
      out.push(row);
    }
    return out;
  }

  // 양 몸통 캔버스 — art · dir · frame · avatar · hairStyle · hairColor · 실제 색(피부톤 포함) · 후드 동반 여부가 모두 캐시 키에 들어가
  // 방향·걷기 프레임마다, 또 유저마다 다른 그림을 돌려줍니다
  function sheepCanvas(art, dir, frame, avatarIndex, hairStyle, hairColor, extraPal, masked) {
    const kind = SHEEP_KINDS[art] ? art : 'sheep';
    const d = (dir === 'up' || dir === 'left' || dir === 'right') ? dir : 'down';
    const f = (frame === 1 || frame === 2) ? frame : 0;
    const i = Math.max(0, Math.min(window.AVATARS.length - 1, avatarIndex | 0));
    const hs = (typeof hairStyle === 'string' && HAIR_STYLE_BY_ID[hairStyle]) ? hairStyle : '';
    const hc = (typeof hairColor === 'string' && HAIR_COLOR_BY_ID[hairColor] && hairColor) ? hairColor : '';
    // 일반 캐릭터 팔레트 — 아바타 기본 옷·머리 모양·머리색·피부톤(extraPal)이 모두 반영됩니다
    const p = buildPalette(i, '', hs, hc, extraPal);
    p.cut = 'pants'; p.outfit = ''; p.accent = '';   // 양 코스튬은 바지 차림 — 깃(카라)은 아바타 기본값 유지(베이스 그림과 동일)
    const key = 'sheep20:' + kind + ':' + d + ':' + f + ':' + i + ':' + (p.style || '') + ':' + hc + ':' +
      [p.skin, p.skinDark, p.skinLight, p.hair, p.hairDark, p.hairLight].join(',') + (masked ? ':hood' : '');
    if (cache.has(key)) return cache.get(key);
    const view = (d === 'left' || d === 'right') ? 'side' : d;
    let cells = sheepBodyCells(kind, p, view, f, !!masked);
    if (d === 'left') cells = cells.map(function (r) { return r.slice().reverse(); });
    const c = sheepToCanvas(cells);
    cache.set(key, c);
    return c;
  }

  /* ---------------------------------------------------------- 🐷 아기돼지 코스튬 후드·몸통 분리 (2027-01-01k)
   * 확정 시안(베이비 핑크 아기돼지 몸통·크림 배·금색 단추·이마 코·꼬불꼬리 + 동그란 돼지 귀)을
   * 양 코스튬(2027-01-01f·h)과 똑같이 후드(모자 슬롯 pig_hood) + 몸통(의상 슬롯 pig_suit)으로 나눕니다.
   *   · 후드: 동그란 돼지 귀 · 이마 돼지 코 포인트 · 얼굴 창(착용자 본인 얼굴·앞머리·피부톤 그대로)
   *   · 몸통: 핑크 돼지 + 크림 배·금색 단추 · 꼬불꼬불 말린 꼬리(뒷모습·옆모습)
   *   · 후드 밖 머리카락 0px · 몸통 단독(긴 머리) 잘림 0px — 양 코스튬과 같은 규칙. */
  function isPigOutfit(oid) {
    const o = oid ? OUTFIT_BY_ID[oid] : null;
    return !!(o && o.art === 'pig_c');
  }
  // 팔레트 — O 외곽선 · M 몸통(피부) · D 그늘 · L 밝음 · X 하이라이트 · W/w 배
  //   N/n/o/H 코주부·콧구멍·코 하이라이트 · E/e/K 귀 안쪽·눈·볼 · G/g/y 금색 단추 · r 목둘레 · S 발굽 · h 꼬리 말림 그늘
  const PIG_COLORS = {
    O: '#4a2a30',
    M: '#f6a8bf', D: '#dd84a1', L: '#ffc7d7', X: '#ffe1ea',
    W: '#fff4e6', w: '#f0d5c2',
    N: '#ee7f9d', n: '#d4637f', o: '#7c3348', H: '#ffb5c9',
    E: '#ffd0dc', e: '#3a2a24', K: '#f28aa6',
    R: '#fff4e6', r: '#ecd2b8', s: '#ffffff', P: '#fffaf2',
    G: '#f5c453', g: '#c88f2c', y: '#ffe9a4',
    V: '#8a4b5c', v: '#6c3947', U: '#a86273',
    S: '#8a4b5c', h: '#c2657f'
  };
  // 얼굴 창 — 양 코스튬과 같은 자리(일반 캐릭터의 진짜 얼굴을 그대로 비춥니다)
  const PIG_WIN = SHEEP_WIN;
  // 후드 기본 실루엣 (귀·코·디테일은 따로 얹습니다) — 20칸 × 0~14행
  const PIG_DOME = {
    down: [
      '....................',
      '.......XXMMMD.......',
      '.....XXMMMMMMDD.....',
      '....XMMMMMMMDDDD....',
      '...XMMMMMMMMMDDDD...',
      '...LMMMMMMMMMDDDD...',
      '..LLMMMMMMMMMMMDDD..',
      '..LMMMMMMMMMMMMMDD..',
      '..LMMMMMMMMMMMMMDD..',
      '..LMMMMMMMMMMMMMDD..',
      '..LMMMMMMMMMMMMMDD..',
      '..LMMMMMMMMMMMMMDD..',
      '..LMMMMMMMMMMMMMDD..',
      '...LMMMMMMMMMMMDD...',
      '.....MM......MM.....'
    ],
    up: [
      '....................',
      '.......XXMMMD.......',
      '.....XXMMMMMMDD.....',
      '....XMMMMMMMDDDD....',
      '...XMMMMMMMMMDDDD...',
      '...LMMMMMMMMMDDDD...',
      '..LLMMMMMMMMMMMDDD..',
      '..LMMMMMMMMMMMMMDD..',
      '..LMMMMMMMMMMMMMDD..',
      '..LMMMMMMMMMMMMMDD..',
      '..LMMMMMMMMMMMMMDD..',
      '..LMMMMMMMMMMMMMDD..',
      '..LMMMMMMMMMMMMMDD..',
      '...LMMMMMMMMMMMDD...',
      '......MMMMMMMM......'
    ],
    side: [
      '....................',
      '......XXMMMD........',
      '....XXMMMMMMD.......',
      '...XMMMMMMMMMD......',
      '..XMMMMMMMMMMDD.....',
      '..LMMMMMMMMMMDD.....',
      '.XMMMMMMMMMMMMDD....',
      '.LMMMMMMMMMMMMDD....',
      '.LMMMMMMMMMMD.......',
      '.LMMMMMMMMD.........',
      '.LMMMMMMD...........',
      '.LMMMMMD............',
      '..LMMMMD............',
      '...LMMMD............',
      '....LMMMD...........'
    ]
  };
  // 동그란 돼지 귀
  const PIG_EAR = {
    down: ['.LLM.', 'LLMMD', 'LEEMD', '.MDD.'],
    side: ['.LLM.', 'LLMMD', 'LEEMD', '.MDD.']
  };
  // 꼬불꼬불 돼지 꼬리 — 뒷모습(오른쪽 엉덩이 옆으로 말려 나온 소용돌이) · 옆모습(뒤쪽으로 말린 꼬리)
  const PIG_TAIL_UP = [
    '..OOOO',
    '.OMMLMO',
    'OMMDDMO',
    'OMODDMO',
    'OMMOMMO',
    '.OMMMO.'
  ];
  const PIG_TAIL_SIDE = [
    '.OOO...',
    'OMLMO..',
    'OMOhMO.',
    '.OMMMOO',
    '..OOOO.'
  ];
  const pigClip = { n: 0 };

  function pigPut(ov, x, y, role) {
    if (x >= 0 && x < W && y >= 0 && y < H) ov[y][x] = role;
    else pigClip.n++;
  }
  function pigRow(ov, y, x0, x1, role) {
    for (let x = x0; x <= x1; x++) pigPut(ov, x, y, role);
  }
  function pigAscii(ov, rows, x0, y0, mirror) {
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j];
      for (let i = 0; i < row.length; i++) {
        const ch = row.charAt(i);
        if (ch === '.' || ch === ' ') continue;
        const x = mirror ? (x0 + row.length - 1 - i) : (x0 + i);
        pigPut(ov, x, y0 + j, ch);
      }
    }
  }
  // 좌우 대칭으로 한 쌍 찍기 — 왼쪽은 x0에서, 오른쪽은 격자 오른쪽 끝에 맞춰 뒤집어 찍습니다
  function pigAsciiPair(ov, rows, x0, y0) {
    const w = rows[0].length;
    pigAscii(ov, rows, x0, y0, false);
    pigAscii(ov, rows, W - x0 - w, y0, true);
  }
  // 양 코스튬과 같은 방식 — 일반 캐릭터 팔레트(p)·방향·걷기 프레임 → 아기돼지 코스튬 20×26 격자
  // hairTail=true(몸통만 단독): 15행 아래 착용자의 진짜 머리카락을 돼지 몸통 위에 그대로 덮습니다.
  function pigCompose(p, view, frame, hairTail) {
    const kc = PIG_COLORS;
    const base = build(p, view, frame);
    const pBody = Object.assign({}, p, { style: 'buzz' });
    const bodyBase = build(pBody, view, frame);
    const out = [];
    const body = [];
    for (let y = 0; y < H; y++) {
      out.push(new Array(W).fill(null));
      body.push(new Array(W).fill(false));
    }
    // ① 몸(상의·하의·신발)을 핑크 아기돼지 팔레트로 물들입니다 — 상의·하의 모두 핑크
    const map = {};
    if (p.top) map[p.top] = kc.M;
    if (p.topDark) map[p.topDark] = kc.D;
    if (p.topLight) map[p.topLight] = kc.L;
    if (p.pants) map[p.pants] = kc.M;
    if (p.pantsDark) map[p.pantsDark] = kc.D;
    if (p.shoe) map[p.shoe] = kc.S;
    const bodyCol = {};
    [kc.M, kc.D, kc.L, kc.S, kc.V, kc.v, kc.U, p.skin, p.skinDark].forEach(function (c) { if (c) bodyCol[c] = true; });
    for (let y = 15; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c0 = bodyBase[y][x];
        if (!c0) continue;
        const c = map[c0] || c0;
        if (bodyCol[c]) { out[y][x] = c; body[y][x] = true; }
      }
    }
    // 몸 실루엣 외곽선
    for (let y = 15; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (out[y][x]) continue;
        if ((x > 0 && body[y][x - 1]) || (x < W - 1 && body[y][x + 1]) ||
            (y > 15 && body[y - 1][x]) || (y < H - 1 && body[y + 1][x])) out[y][x] = kc.O;
      }
    }

    // ② 후드 실루엣 + 귀 + 이마 돼지 코·눈·볼
    const ov = [];
    for (let y = 0; y < H; y++) ov.push(new Array(W).fill(null));
    const dome = PIG_DOME[view] || PIG_DOME.down;
    pigAscii(ov, dome, 0, 0, false);
    const ear = PIG_EAR[view] || PIG_EAR.down;
    if (view === 'down' || view === 'up') {
      pigAsciiPair(ov, ear, 3, 0);
    } else {
      pigAscii(ov, ear, 4, 0, false);
    }
    if (view === 'down') {
      // 이마 콧구멍 포인트 — 동그란 돼지 코
      pigRow(ov, 2, 8, 11, 'N');
      pigRow(ov, 3, 7, 12, 'N');
      pigPut(ov, 8, 3, 'H');
      pigPut(ov, 7, 4, 'N'); pigPut(ov, 8, 4, 'o'); pigPut(ov, 9, 4, 'N');
      pigPut(ov, 10, 4, 'N'); pigPut(ov, 11, 4, 'o'); pigPut(ov, 12, 4, 'N');
      pigRow(ov, 5, 8, 11, 'n');
      // 작은 돼지 눈 두 개 + 볼터치
      pigPut(ov, 5, 4, 'e'); pigPut(ov, 14, 4, 'e');
      pigPut(ov, 4, 5, 'K'); pigPut(ov, 15, 5, 'K');
    } else if (view === 'side') {
      // 옆모습 — 앞쪽으로 동그랗게 뻗은 돼지 코 (콧구멍 포인트)
      pigPut(ov, 14, 4, 'N'); pigPut(ov, 15, 4, 'H'); pigPut(ov, 16, 4, 'N');
      pigPut(ov, 14, 5, 'N'); pigPut(ov, 15, 5, 'N'); pigPut(ov, 16, 5, 'o'); pigPut(ov, 17, 5, 'N');
      pigPut(ov, 14, 6, 'n'); pigPut(ov, 15, 6, 'n'); pigPut(ov, 16, 6, 'n');
      pigPut(ov, 11, 4, 'e');
      pigPut(ov, 9, 6, 'K');
    } else {
      // 뒷모습 — 후드 가운데 잔잔한 세로 박음질 선
      for (let y = 5; y <= 12; y++) pigPut(ov, 9, y, 'D');
    }

    // ③ 배·목둘레(금색 단추)·꼬리
    if (view === 'down') {
      // 크림 배 + 크림 목둘레 + 작은 금색 단추
      pigRow(ov, 15, 8, 11, 'W');
      pigRow(ov, 16, 7, 12, 'W');
      pigRow(ov, 17, 7, 12, 'W');
      pigRow(ov, 18, 8, 11, 'W');
      pigPut(ov, 8, 18, 'w'); pigPut(ov, 11, 18, 'w');
      pigPut(ov, 7, 14, 'r'); pigRow(ov, 14, 8, 11, 'W'); pigPut(ov, 12, 14, 'r');
      pigPut(ov, 9, 15, 'G'); pigPut(ov, 10, 15, 'y');
      pigPut(ov, 8, 15, 'W'); pigPut(ov, 11, 15, 'W');
    } else if (view === 'up') {
      // 뒷모습 — 꼬불꼬불 꼬리 (오른쪽 엉덩이 옆으로 말려 나온 소용돌이)
      pigAscii(ov, PIG_TAIL_UP, 11, 15, false);
      pigPut(ov, 8, 13, 'r'); pigPut(ov, 11, 13, 'r');
    } else {
      // 옆모습 — 배·꼬불꼬리·단추
      pigRow(ov, 15, 12, 13, 'W');
      pigRow(ov, 16, 11, 13, 'W');
      pigRow(ov, 17, 11, 13, 'W');
      pigRow(ov, 18, 11, 13, 'W');
      pigRow(ov, 19, 11, 13, 'w');
      pigAscii(ov, PIG_TAIL_SIDE, 2, 16, false);
      pigRow(ov, 14, 10, 13, 'r');
      pigPut(ov, 12, 14, 'G'); pigPut(ov, 13, 14, 'y');
      pigPut(ov, 12, 15, 'G'); pigPut(ov, 13, 15, 'g');
    }

    // 옆모습 — 배 앞으로 흔들리는 손(일반 캐릭터의 피부 픽셀)을 그대로 되살립니다
    if (view === 'side') {
      for (let y = 15; y <= 19; y++) {
        for (let x = 0; x < W; x++) {
          if (bodyBase[y][x] && bodyBase[y][x] === p.skin) { ov[y][x] = null; out[y][x] = bodyBase[y][x]; }
        }
      }
    }

    // ④ 얼굴 창 — 일반 캐릭터의 진짜 얼굴(피부·눈·볼·입·앞머리·머리색·태닝)을 그대로 비춥니다
    const win = PIG_WIN[view] || [];
    const winSet = {};
    for (let i = 0; i < win.length; i++) {
      const y = win[i][0];
      for (let x = win[i][1]; x <= win[i][2]; x++) {
        winSet[x + ',' + y] = true;
        out[y][x] = base[y][x] || null;
        ov[y][x] = null;
      }
    }
    // 얼굴 창 테두리 — 창에 맞닿은 후드 칸을 외곽선으로
    for (let i = 0; i < win.length; i++) {
      const y = win[i][0];
      for (let x = win[i][1]; x <= win[i][2]; x++) {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          const nx = x + d[0], ny = y + d[1];
          if (nx < 0 || nx >= W || ny < 0 || ny >= H) return;
          if (winSet[nx + ',' + ny]) return;
          if (ov[ny][nx] !== null) ov[ny][nx] = 'O';
        });
      }
    }
    // 후드 실루엣 1px 외곽선
    const add = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const role = ov[y][x];
        if (role === null || role === 'O') continue;
        let edge = false;
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (let k = 0; k < 4 && !edge; k++) {
          const nx = x + nb[k][0], ny = y + nb[k][1];
          if (nx < 0 || nx >= W || ny < 0 || ny >= H) edge = true;
          else if (ov[ny][nx] === null && !out[ny][nx]) edge = true;
        }
        if (edge) add.push([x, y]);
      }
    }
    for (let i = 0; i < add.length; i++) ov[add[i][1]][add[i][0]] = 'O';
    // 턱 밑 1px 빈틈 메우기 (양 코스튬과 동일)
    for (let x = 0; x < W; x++) {
      if (out[14][x] || ov[14][x]) continue;
      let r = x;
      while (r < W && !out[14][r] && !ov[14][r]) r++;
      if (x > 0 && r < W && (out[14][x - 1] || ov[14][x - 1]) && (out[14][r] || ov[14][r])) {
        for (let k = x; k < r; k++) out[14][k] = kc.O;
      }
      x = r;
    }

    // 후드를 함께 쓰면(hairTail=false) — 후드 밖으로 머리카락이 삐져나오지 않게 buzz 기준 몸통만 남깁니다
    if (!hairTail) {
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const role = ov[y][x];
          if (role === null) continue;
          const h = kc[role];
          if (!h) continue;
          out[y][x] = h;
        }
      }
      return out;
    }

    // 몸통만 단독(hairTail=true) — 15행 아래 착용자의 진짜 머리카락을 돼지 몸통 위에 덮고,
    // 꼬리(뒷모습 15행 아래 · 옆모습 뒤쪽)만 머리카락 위에 마지막으로 얹습니다
    const isTail = function (x, y) {
      if (view === 'up') return y >= 15 && x >= 10;
      if (view === 'side') return x <= 9 && y >= 16;
      return false;
    };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const role = ov[y][x];
        if (role === null || isTail(x, y)) continue;
        const h = kc[role];
        if (!h) continue;
        out[y][x] = h;
      }
    }
    for (let y = 15; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const hb = base[y][x], bb = bodyBase[y][x];
        if (hb !== bb && hb) out[y][x] = hb;
      }
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!isTail(x, y)) continue;
        const role = ov[y][x];
        if (role === null) continue;
        const h = kc[role];
        if (!h) continue;
        out[y][x] = h;
      }
    }
    return out;
  }

  /* ---- 🐷 아기돼지 코스튬 후드·몸통 분리
   *  · 후드(모자 슬롯 pig_hood): 0~14행의 오버레이(얼굴 창은 비움)
   *  · 몸통(의상 슬롯 pig_suit): 15~25행은 풀세트와 100% 같은 돼지 몸통,
   *    0~14행은 단독이면 착용자 본인의 머리·얼굴 그대로, 후드를 함께 쓰면(masked) 얼굴 창만 남깁니다. */
  const PIG_HOOD_ART = { pig_hood: 'pig_c' };
  function pigHoodArtOf(hatId) {
    return (typeof hatId === 'string' && PIG_HOOD_ART[hatId]) ? PIG_HOOD_ART[hatId] : '';
  }
  function pigInWin(view, x, y) {
    return sheepInWin(view, x, y);
  }
  const pigHoodGrids = {};
  function pigHoodGrid(view) {
    const k = 'pig_c:' + view;
    if (pigHoodGrids[k]) return pigHoodGrids[k];
    const ref = buildPalette(0, '', 'buzz', '', null);
    ref.cut = 'pants'; ref.outfit = ''; ref.accent = '';
    const full = pigCompose(ref, view, 0);
    const grid = [];
    for (let y = 0; y < H; y++) {
      const row = new Array(W).fill(null);
      if (y <= 14) {
        for (let x = 0; x < W; x++) {
          if (pigInWin(view, x, y)) continue;
          row[x] = full[y][x] || null;
        }
      }
      grid.push(row);
    }
    pigHoodGrids[k] = grid;
    return grid;
  }
  const pigHoodCanvases = {};
  function pigHoodCanvas(view) {
    const k = 'pig_c:' + view;
    if (pigHoodCanvases[k]) return pigHoodCanvases[k];
    const c = sheepToCanvas(pigHoodGrid(view));
    pigHoodCanvases[k] = c;
    return c;
  }
  // 몸통 전용 격자 — masked=true(후드와 함께): 0~14행은 얼굴 창만 / masked=false(단독): 0~14행은 본인 머리·얼굴
  function pigBodyCells(p, view, frame, masked) {
    const full = pigCompose(p, view, frame, !masked);
    let base = null;
    const out = [];
    for (let y = 0; y < H; y++) {
      const row = new Array(W).fill(null);
      if (y <= 14) {
        if (masked) {
          for (let x = 0; x < W; x++) if (pigInWin(view, x, y)) row[x] = full[y][x] || null;
        } else {
          if (!base) base = build(p, view, frame);
          for (let x = 0; x < W; x++) row[x] = base[y][x] || null;
        }
      } else {
        for (let x = 0; x < W; x++) row[x] = full[y][x] || null;
      }
      out.push(row);
    }
    return out;
  }
  function pigCanvas(dir, frame, avatarIndex, hairStyle, hairColor, extraPal, masked) {
    const d = (dir === 'up' || dir === 'left' || dir === 'right') ? dir : 'down';
    const f = (frame === 1 || frame === 2) ? frame : 0;
    const i = Math.max(0, Math.min(window.AVATARS.length - 1, avatarIndex | 0));
    const hs = (typeof hairStyle === 'string' && HAIR_STYLE_BY_ID[hairStyle]) ? hairStyle : '';
    const hc = (typeof hairColor === 'string' && HAIR_COLOR_BY_ID[hairColor] && hairColor) ? hairColor : '';
    const p = buildPalette(i, '', hs, hc, extraPal);
    p.cut = 'pants'; p.outfit = ''; p.accent = '';
    const key = 'pig20:' + d + ':' + f + ':' + i + ':' + (p.style || '') + ':' + hc + ':' +
      [p.skin, p.skinDark, p.skinLight, p.hair, p.hairDark, p.hairLight].join(',') + (masked ? ':hood' : '');
    if (cache.has(key)) return cache.get(key);
    const view = (d === 'left' || d === 'right') ? 'side' : d;
    let cells = pigBodyCells(p, view, f, !!masked);
    if (d === 'left') cells = cells.map(function (r) { return r.slice().reverse(); });
    const c = sheepToCanvas(cells);
    cache.set(key, c);
    return c;
  }

  /* ---------------- ☀️ 태닝 피부톤(0~100) 팔레트 (?v=20270101c)
   * tone: null/undefined(또는 빈 값·비정상) → null — 아바타 원래 skin/skinDark/skinLight 그대로(기본 톤)
   *        0~100 숫자 → 뽀얀 톤(0) → 내추럴 베이지(30) → 건강한 꿀피부(55) → 구릿빛 브론즈(80) → 딥 초코 태닝(100)
   *        사이 값은 RGB 선형 보간, 0~100 밖 숫자는 0~100으로 잘라 씁니다.
   * 반환: { skin, skinDark, skinLight } — avatarCanvas·lookPreview·outfitPreview·sheepCanvas 의 7번째 extraPal 로 넘깁니다. */
  const SKIN_TONE_STOPS = [
    { at: 0,   skin: '#fbe6d7', skinDark: '#ebcab3', skinLight: '#fff6ee' },
    { at: 30,  skin: '#f5cfa8', skinDark: '#dfaa80', skinLight: '#ffe4c8' },
    { at: 55,  skin: '#e2aa78', skinDark: '#c48555', skinLight: '#f4c99c' },
    { at: 80,  skin: '#c07f50', skinDark: '#9a5e36', skinLight: '#d99e6c' },
    { at: 100, skin: '#8a5636', skinDark: '#663c24', skinLight: '#a56c48' }
  ];
  function toneHexRgb(h) {
    const v = parseInt(String(h).slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  function toneRgbHex(c) {
    return '#' + [0, 1, 2].map(function (k) {
      const n = Math.max(0, Math.min(255, Math.round(c[k])));
      return (n < 16 ? '0' : '') + n.toString(16);
    }).join('');
  }
  function skinTonePal(tone) {
    if (tone === null || tone === undefined || tone === '' || typeof tone === 'boolean') return null;
    const n = Number(tone);
    if (!isFinite(n)) return null;
    const t = Math.max(0, Math.min(100, Math.round(n)));
    let lo = SKIN_TONE_STOPS[0], hi = SKIN_TONE_STOPS[SKIN_TONE_STOPS.length - 1];
    for (let i = 0; i < SKIN_TONE_STOPS.length - 1; i++) {
      if (t >= SKIN_TONE_STOPS[i].at && t <= SKIN_TONE_STOPS[i + 1].at) {
        lo = SKIN_TONE_STOPS[i]; hi = SKIN_TONE_STOPS[i + 1];
        break;
      }
    }
    const k = hi.at === lo.at ? 0 : (t - lo.at) / (hi.at - lo.at);
    function mix(key) {
      const a = toneHexRgb(lo[key]), b = toneHexRgb(hi[key]);
      return toneRgbHex([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);
    }
    return { skin: mix('skin'), skinDark: mix('skinDark'), skinLight: mix('skinLight') };
  }
  // extraPal(피부톤 등) 중 실제로 덮어쓸 색 3종만 캐시 키용 문자열로
  function skinExtraKey(extraPal) {
    if (!extraPal || typeof extraPal !== 'object') return '';
    const a = typeof extraPal.skin === 'string' ? extraPal.skin : '';
    const b = typeof extraPal.skinDark === 'string' ? extraPal.skinDark : '';
    const c = typeof extraPal.skinLight === 'string' ? extraPal.skinLight : '';
    return (a || b || c) ? (a + ',' + b + ',' + c) : '';
  }
  function applyExtraPal(p, extraPal) {
    if (!extraPal || typeof extraPal !== 'object') return p;
    ['skin', 'skinDark', 'skinLight'].forEach(function (k) {
      if (typeof extraPal[k] === 'string' && extraPal[k]) p[k] = extraPal[k];
    });
    return p;
  }

  // 기본 팔레트(아바타)에 의상 팔레트를 덮어쓰고 cut·collar 를 의상 것으로 바꿉니다.
  // hairStyle·hairColor 를 주면 미용실에서 고른 머리 모양·색으로, extraPal 을 주면 피부톤 등 pal 색을 덮어씁니다.
  function buildPalette(i, oid, hairStyle, hairColor, extraPal) {
    const base = window.AVATARS[i];
    const style = (typeof hairStyle === 'string' && HAIR_STYLE_BY_ID[hairStyle]) ? hairStyle : base.hair;
    const p = Object.assign({}, base.pal, {
      style: style,
      cut: base.cut,
      collar: base.collar,
      inner: base.inner,
      outfit: '',
      accent: ''
    });
    const hc = (typeof hairColor === 'string' && hairColor) ? HAIR_COLOR_BY_ID[hairColor] : null;
    if (hc && hc.base) {
      p.hair = hc.base;
      p.hairDark = hc.dark || hc.base;
      p.hairLight = hc.light || hc.base;
    }
    const o = oid ? OUTFIT_BY_ID[oid] : null;
    if (o) {
      if (o.pal) Object.keys(o.pal).forEach(function (k) { p[k] = o.pal[k]; });
      if (o.cut) p.cut = o.cut;
      if (o.collar) p.collar = o.collar;
      p.outfit = o.id;
    }
    // ☀️ 태닝 피부톤 — 의상 팔레트 위에 마지막으로 피부 3색을 덮어씁니다
    applyExtraPal(p, extraPal);
    return p;
  }

  // outfitId 가 없으면 기본 복장. 캐시 키에 의상·머리 모양·머리색을 넣어 섞이지 않게 합니다.
  // extraPal(선택) — 추후 피부톤(태닝) 같은 pal 값을 덮어씌워 양 코스튬에도 그대로 반영됩니다.
  // hatId(선택) — 양 후드(red_sheep_hood · cream_sheep_hood)를 쓰면 0~14행을 얼굴 창만 남기고 지워
  //               후드 스프라이트가 머리·머리카락을 온전히 덮게 합니다(후드 단독 + 평상복 착용용).
  function avatarCanvas(index, dir, frame, outfitId, hairStyle, hairColor, extraPal, hatId) {
    const i = Math.max(0, Math.min(window.AVATARS.length - 1, index | 0));
    const d = dir === 'left' || dir === 'right' || dir === 'up' ? dir : 'down';
    const oid = (typeof outfitId === 'string' && OUTFIT_BY_ID[outfitId]) ? outfitId : '';
    const hoodArt = sheepHoodArtOf(hatId);
    // 🐑 양 코스튬(붉은양·흰양)은 몸통 전용 의상 — 후드를 함께 쓰면(hoodArt) 얼굴 창만 남기고 후드가 덮습니다
    if (isSheepOutfit(oid)) return sheepCanvas(OUTFIT_BY_ID[oid].art, d, frame, i, hairStyle, hairColor, extraPal, !!hoodArt);
    // 🐷 아기돼지 코스튬 — 몸통 전용 의상 · 후드(pig_hood)를 함께 쓰면 얼굴 창만 남기고 후드가 덮습니다
    const pigKind = pigHoodArtOf(hatId);
    if (isPigOutfit(oid)) return pigCanvas(d, frame, i, hairStyle, hairColor, extraPal, !!(hoodArt || pigKind));
    const f = frame === 1 || frame === 2 ? frame : 0;
    const hs = (typeof hairStyle === 'string' && HAIR_STYLE_BY_ID[hairStyle]) ? hairStyle : '';
    const hc = (typeof hairColor === 'string' && HAIR_COLOR_BY_ID[hairColor] && hairColor) ? hairColor : '';
    const ex = skinExtraKey(extraPal);
    const key = i + ':' + oid + ':' + hs + ':' + hc + ':' + d + ':' + f + (ex ? ':' + ex : '') + (hoodArt ? ':hood' : '') + (pigKind ? ':pighood' : '');
    if (cache.has(key)) return cache.get(key);
    const view = d === 'left' || d === 'right' ? 'side' : d;
    const pal = buildPalette(i, oid, hs, hc, extraPal);
    let cells;
    if (hoodArt || pigKind) {
      const base = build(pal, view, f);
      const body = build(Object.assign({}, pal, { style: 'buzz' }), view, f);
      cells = hoodComposeCells(base, body, view);
    } else {
      cells = build(pal, view, f);
    }
    let c = toCanvas(cells);
    if (d === 'left') c = flip(c);
    cache.set(key, c);
    return c;
  }

  window.AVATAR_SPRITES = {
    width: W,
    height: H,
    canvas: avatarCanvas,
    // ☀️ 태닝 피부톤(0~100) → { skin, skinDark, skinLight } / null(기본 톤)
    skinTonePal: skinTonePal,
    // 🎀 모자 위에 하이 포니테일 꼬리를 덧그릴 때 쓰는 머리색 — 고른 머리색(hairColor)이 있으면 그것, 없으면 아바타 원래 머리색
    hairPalette: function (index, hairColor) {
      const i = Math.max(0, Math.min(window.AVATARS.length - 1, index | 0));
      const base = window.AVATARS[i];
      const hc = (typeof hairColor === 'string' && hairColor) ? HAIR_COLOR_BY_ID[hairColor] : null;
      if (hc && hc.base) return { base: hc.base, dark: hc.dark || hc.base, light: hc.light || hc.base };
      return { base: base.pal.hair, dark: base.pal.hairDark, light: base.pal.hairLight };
    },
    // 🐑 의상별 스프라이트 기준 — 양 코스튬(붉은양·흰양)도 일반 캐릭터와 같은 20×26(발밑 줄 footY 22)
    //    · 2027-01-01f 분리 후에는 양 코스튬도 몸통 전용 의상 — 모자(후드·다른 모자)를 그대로 얹습니다
    frame: function (outfitId) {
      return { width: W, height: H, footY: H - 4, hat: true };
    },
    // 🐑 양 코스튬 오버레이가 20×26 격자 밖으로 나간 픽셀 수(자동 검사용 — 0이어야 정상)
    sheepClipped: function () { return sheepClip.n; },
    // 🐷 아기돼지 코스튬 오버레이가 20×26 격자 밖으로 나간 픽셀 수(자동 검사용 — 0이어야 정상)
    pigClipped: function () { return pigClip.n; },
    // 🐷 아기돼지 몸통 의상인지 — 앉기 자세 등에 씁니다
    isPigSuit: function (outfitId) { return isPigOutfit(outfitId || ''); },
    // 🐷 아기돼지 후드(모자 슬롯)의 art(kind) — 'pig_c' | ''
    pigHoodArt: function (hatId) { return pigHoodArtOf(hatId); },
    // 🐷 후드 오버레이 스프라이트(20×26 · 0~14행 · 얼굴 창은 투명) — hats.js가 모자 캔버스로 옮겨 그립니다
    pigHood: function (kind, view) { return pigHoodCanvas(view || 'down'); }, 
    // 2027-01-01f: 양 코스튬이 몸통 전용이 되며 모자를 더 이상 숨기지 않습니다(호환용으로 남김)
    hidesHat: function () { return false; },
    // 🐑 양 몸통 의상인지(붉은양·흰양) — 앉기 자세 등에 씁니다
    isSheepSuit: function (outfitId) { return isSheepOutfit(outfitId || ''); },
    // 🐑 양 후드(모자 슬롯)의 art(kind) — 'sheep' | 'sheep_cream' | ''
    sheepHoodArt: function (hatId) { return sheepHoodArtOf(hatId); },
    // 🐑 후드 오버레이 스프라이트(20×26 · 0~14행 · 얼굴 창은 투명) — hats.js가 모자 캔버스로 옮겨 그립니다
    sheepHood: function (kind, view) { return sheepHoodCanvas(kind, view || 'down'); },
    preview: function (index) { return avatarCanvas(index, 'down', 0); },
    // 옷 미리보기 — 그 의상을 입은 내 캐릭터(모자 없이, extraPal: 피부톤 등 선택 · hatId: 쓰고 있는 후드가 있으면 얼굴 창 처리)
    outfitPreview: function (index, outfitId, dir, hairStyle, hairColor, extraPal, hatId) {
      return avatarCanvas(index, dir || 'down', 0, outfitId, hairStyle || '', hairColor || '', extraPal, hatId || '');
    },
    // 💇 미용실 미리보기 — 지금 옷·머리 모양·머리색을 그대로 그린 내 캐릭터 (extraPal: 피부톤 등 선택 · hatId: 후드)
    lookPreview: function (index, outfitId, hairStyle, hairColor, dir, frame, extraPal, hatId) {
      return avatarCanvas(index, dir || 'down', frame || 0, outfitId || '', hairStyle || '', hairColor || '', extraPal, hatId || '');
    },
    styles: window.HAIR_STYLES || [],
    colors: window.HAIR_COLORS || [],
    outfits: window.OUTFITS || []
  };
})();
