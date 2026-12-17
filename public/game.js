/**
 * 소소한 동네 마을 — 게임 본체
 *
 * - 마을/집/빵집 지도와 오브젝트는 world.js, 물건은 items.js, 그림은 art.js/avatars.js에 있습니다.
 * - 서버(worker.js)와는 /ws WebSocket으로 이야기합니다.
 * - 장면(scene)은 outside(마을) · bakery(빵집) · house-1~5(집 안)이 있고,
 *   서버도 같은 장면에 있는 사람끼리만 이동·채팅을 주고받습니다.
 * - WebSocket이 막힌 정적 미리보기에서도 혼자 걷고 줍는 것이 되도록
 *   연결 실패 시 조용히 오프라인 모드로 내려갑니다.
 */
(function () {
  'use strict';

  const TILE = 16;
  const SCENES = window.SCENES;
  const ITEMS = window.ITEMS;
  const ART = window.ART;
  const SPR = window.AVATAR_SPRITES;
  const TOTAL_ITEMS = ITEMS.length;
  const STORE_KEY = 'dotvillage.save.v1';
  const CID_KEY = 'dotvillage.cid.v1';

  /* ------------------------------------------------------------------ 📢 업데이트 소식 */
  // 새로 배포할 때마다 APP_VERSION을 올리고 UPDATE_POSTS 맨 앞에 그날의 소식을 적습니다.
  // 처음 들어온 사람이나 마지막으로 본 버전과 다른 사람에게는 이 창을 한 번만 띄웁니다.
  // 같은 버전에서는 [확인]·닫기를 누른 뒤 새로고침해도 다시 뜨지 않습니다.
  const APP_VERSION = '20261218zd';
  const SEEN_VERSION_KEY = 'dotvillage.seenVersion';
    // ♠️ 홀덤펍 오류(선차감·중복 차감)로 빠진 코인을 따로 복구해 줍니다 — 계정당 한 번만
  const HOLDEM_REFUND_KEY = 'dotvillage.holdemRefund20261215';
  const HOLDEM_REFUND_NICK = '거봉맘';
  const HOLDEM_REFUND_COINS = 5000;
  // 📢 업데이트 소식 — 날짜별 게시글 하나씩. 각 글은 접어 두고 제목을 눌러 펼칩니다.
  // 새 버전 첫 접속 시 1회 자동으로 열리고, 이후에는 내 캐릭터 창의 [📢 업데이트 소식]에서 다시 볼 수 있습니다.
  const UPDATE_POSTS = [
    {
      date: '2026-12-18',
      title: '12월 18일 새벽 업데이트 (2)',
      summary: '🪑 공방 안을 가구 쇼룸처럼 다시 단장 · ♠️ 홀덤펍·🕵️ 마피아 회관을 마을 오른쪽 맨 위 구석 ‘밤 거리’로 옮기고 오솔길·가로등 · 🗺️ 지도에 공방 가구점 표시 · 🏡 내 집 2층(10,000)·3층(50,000) 업그레이드 · 📋 잡화점 오늘의 가격표는 접어 둠 · 🌎 마스터가 휴대폰 회선에서도 답하기',
      items: [
        { icon: '🪑', title: '공방 안을 가구 쇼룸처럼 다시 꾸몄어요',
          body: '바닥에 흩어져 있던 톱밥 점은 거두고, 따뜻한 원목을 45도로 물려 깐 셰브론 마루와 우드 웨인스코팅 벽으로 단장했어요. 가운데 카운터 뒤에는 공구판과 원목 선반을 걸고 벽 조명 두 개를 켰어요. 왼쪽은 러그 위에 침대·협탁·스탠드 램프를 놓은 침대 쇼룸, 오른쪽은 원목 식탁에 의자 두 개와 책장·액자를 놓은 식탁 쇼룸이에요. 입구에서 카운터까지는 복도 러그가 이어지고, 구석에는 목공 작업대와 벽지·바닥재 샘플대를 가지런히 세웠어요. 가구·벽지·바닥재를 고르는 창은 카운터·작업대·샘플대 앞에서 여전히 열려요.' },
        { icon: '🪑', title: '공방 가구점이 문을 열었어요',
          body: '기존 홀덤펍 자리(마을 북쪽 광장 길)에 수염 난 목수 「공방 털보 아저씨」의 가구점이 들어왔어요. 안에는 목공 작업대·나무 더미·가구 견본(침대·의자·탁자)·벽지와 바닥재 견본판이 있어요. 카운터나 작업대 앞에서 [🪑 가구점 보기]를 누르면 가구 17종과 벽지·바닥재를 살 수 있고, 집 업그레이드도 여기서 맡아요. 잡화점은 이제 도구·의상·모자·생활용품(나무 보관함)·잡화만 팔아요.'
        },
        { icon: '♠️', title: '홀덤펍과 마피아 회관이 마을 오른쪽 맨 위 구석으로 이사했어요',
          body: '홀덤펍과 마피아 회관을 마을 오른쪽 맨 위 구석에 나란히 세웠어요. 남쪽 해변 길에서 올라오던 오솔길(흙길)을 그 자리까지 이어 붙이고, 두 건물 바로 앞에는 앞길을 냈어요. 앞길 양 끝과 오솔길 입구에는 가로등 세 개가 서서 밤이 되면 따뜻한 불빛으로 길을 비추고, 벤치·나무 상자·길가 꽃도 놓았어요. 두 건물 문은 새 앞길을 향하고 있어요. 지도(🗺️)에도 그 자리에 표시되고, 남쪽 해변 길은 모래성 근처에서 끝나도록 다시 정리했어요.'
        },
        { icon: '🗺️', title: '지도에 공방 가구점이 보여요',
          body: '지도(🗺️)에 빠져 있던 🪑 공방 가구점을 넣었어요. 가구점은 나무 널 지붕 그대로 그려지고 이름표도 붙어서, 광장 북쪽 길에서 어느 집이 가구점인지 한눈에 보여요. 홀덤펍·마피아 회관도 새 자리로 옮겨 표시됩니다.'
        },
        { icon: '🏡', title: '내 집을 2층·3층으로 올릴 수 있어요',
          body: '공방 털보 아저씨의 [🏡 집 업그레이드]에서 2층집(10,000코인)과 3층집(50,000코인)으로 한 층씩 올릴 수 있어요. 2층집은 2층 창문과 발코니가, 3층집은 테라스와 다락 지붕·다락창이 생겨서 마을 지도에서도 확실히 구분돼요. 1층 구석 계단을 밟으면 2층 방으로 올라가고, 3층집이면 2층 구석 계단으로 아늑한 다락방까지 올라가요. 계단은 밟기만 해도 오르내려지고 버튼으로도 오갈 수 있어요. 1층·2층·3층은 가구·벽지·바닥재를 각각 따로 꾸미고 따로 저장해요.'
        },
        { icon: '📋', title: '잡화점 오늘의 가격표는 접어 두었어요',
          body: '잡화점 [팔기] 창을 열 때마다 시세표가 길게 펼쳐져 있던 것을, [📋 오늘의 가격표 보기 ▾] 버튼을 눌렀을 때만 펼쳐지도록 바꿨어요. 창이 짧아져 가방 목록을 보기 편해졌어요.'
        },
        { icon: '💛', title: '마스터가 한층 더 다정해졌어요',
          body: '차분하고 점잖은 말투는 그대로지만, 이제는 언제나 손님 편에서 마음을 먼저 헤아려요. 지친 일이나 속상한 일을 꺼내면 \"힘드셨겠어요\" 같은 말을 먼저 건네고, 필요할 때만 짧게 한 마디 덧붙여요. 까칠하거나 툭툭 끊는 말투는 쓰지 않고, 조용히 곁에 앉아 있는 듯 포근하게 말해요.'
        },
        { icon: '🌎', title: '마스터가 휴대폰 회선에서도 답해요',
          body: '재즈바 마스터가 어떤 날은 갑자기 짧은 대사만 남기던 원인은, 휴대폰이 접속한 인터넷 회선 지역에서 AI 호출이 막히는 것이었어요. 이제 마스터의 대화는 미국 서부에 둔 전용 통로로 나가서, 어느 회선으로 접속해도 똑같이 답해요. 혹시 또 답이 막히면 그 사유가 서버에 기록돼 바로 확인할 수 있어요.'
        }
      ]
    },
    {
      date: '2026-12-18',
      title: '12월 18일 새벽 업데이트',
      summary: '🥖 빵집에 가지런한 빵 진열대 세 채 · 🧹 바닥에 흩어져 있던 빵바구니 정리 · 🥃 마스터가 503에 막혀도 다른 모델로 바로 답하기 · 💬 노란 안내 말풍선은 PC에서만(휴대폰은 동그란 버튼) · 🍸 행동 버튼 낱말 묶어 줄바꿈 · 🌊 마스터가 바다 비유를 남발하지 않게 · 🥖 제빵사가 빵 효능을 설명 · 🎹 로우 타이드 피아노 BGM을 새 곡 「Low Tide Roost」로',
      items: [
        { icon: '🥖', title: '빵집에 빵 진열대가 나란히 섰어요',
          body: '빵집 벽을 따라 3단 나무 진열대 세 채가 가지런히 섰어요. 왼쪽부터 바게트와 둥근 빵·크루아상·소금빵, 금속 쟁반에 담은 롤빵, 바구니에 담은 페이스트리와 단팥빵이 층층이 놓여 있어요. 오븐 옆에는 갓 구운 바게트를 꽂아 둔 자루를 세워 두었고, 판매대·오븐·제빵사·테이블과 의자·나가는 길은 그대로라 빵을 구우러 다니던 길과 대화는 하나도 달라지지 않았어요.' },
        { icon: '🧹', title: '바닥에 흩어져 있던 빵바구니는 거뒀어요',
          body: '빵집 바닥 여기저기 대강 놓여 있던 빵바구니 세 개를 없애고, 빵은 모두 선반 위에만 놓이도록 정리했어요. 바닥이 넓어져 돌아다니기도 한결 가벼워졌어요.' },
        { icon: '🥃', title: '마스터가 갑자기 입을 다물던 문제',
          body: '구글 쪽이 잠깐 몰리면(503) 같은 모델만 다시 부르다가 결국 과묵한 대사로 떨어지던 것을, 이제 다른 모델로 곧바로 갈아타 답하게 했어요. 주 모델이 늦으면 2.4초 뒤 예비 모델을 함께 띄워 먼저 온 답을 건네요.' },
        { icon: '💬', title: '노란 안내 말풍선은 PC에서만 (휴대폰은 동그란 버튼만)',
          body: '휴대폰처럼 오른쪽 아래 동그란 행동 버튼이 뜨는 화면에서는, 같은 안내를 두 번 보여 줄 필요가 없어서 캐릭터 머리 위 노란 타원 말풍선을 아예 띄우지 않아요. 데스크톱에서는 그대로 보이고, 화면 좌우 끝에 닿을 때 글씨가 왼쪽으로 쏠려 잘리던 것도 글씨가 박스 정가운데에 그려지도록 고쳤어요.' },
        { icon: '🍸', title: '동그란 행동 버튼의 낱말이 예쁘게 접혀요',
          body: '오른쪽 아래 동그란 버튼에 [🍸 바에서 한 잔]이 "🍸 바에서 한 / 잔"처럼 마지막 한 글자만 다음 줄로 떨어지던 것을, 낱말끼리 붙여 "🍸 바에서 / 한 잔"으로 접히게 다듬었어요. 다른 긴 이름들도 한 글자만 외톨이로 남지 않습니다.' },
        { icon: '🌊', title: '마스터가 바다 이야기를 남발하지 않아요',
          body: '어떤 말을 해도 파도·바닷바람 이야기를 꺼내던 것을 줄였어요. 이제 손님이 바다·날씨 이야기를 먼저 꺼내지 않으면 대답은 손님이 한 말의 맥락 안에서만 이어지고, 바다는 정말 필요한 한마디일 때만 아주 가끔 나옵니다.' },
        { icon: '🥖', title: '제빵사가 빵의 효능을 먼저 알려 줘요',
          body: '제빵사가 "잡화점에 250코인에 팔 수 있다"는 말만 하던 것을, 실제로 어떤 효과가 있는지 먼저 설명하도록 바꿨어요. 🥖 바게트는 먹으면 10분 동안 걷는 속도가 1.4배로 빨라지고, 🥐 소금빵은 10분 동안 낚시 입질을 기다리는 시간이 절반으로 줄어요. 받은 빵은 가방에서 [먹기]를 누르면 바로 효과가 나고, 남으면 잡화점에서 250코인에 팔 수도 있어요.' },
        { icon: '🎹', title: '로우 타이드 피아노 BGM을 새 곡으로',
          body: '바에 들어설 때 흐르는 피아노가 새로 만든 심야 카페 재즈 「Low Tide Roost」(1분 27초)로 바뀌었어요. 곡 자체의 소리가 넘치지 않게 녹음되어 있어서(피크 -4.9dB) 휴대폰 스피커에서도 지직거리지 않고, 재생 경로에 부드러운 리미터를 한 단계 두어 크게 틀어도 잘리지 않아요.' }
      ]
    },
    {
      date: '2026-12-17',
      title: '12월 17일 밤 업데이트',
      summary: '🥃 마스터가 대화 도중 입을 다물지 않게(연속 대화·재입장 인사) · 👥 왼쪽 위 인원 칩을 누르면 접속자·자리 목록 · 🏬 빵집·잡화점·분양소·미용실·홀덤펍·마피아 회관 실내 꾸미기 · 👋 상가에 들어서면 점원이 건네는 인사 · ♠️ 홀덤펍 딜러',
      items: [
        { icon: '🥃', title: '마스터가 대화 도중 입을 다물지 않아요',
          body: '재즈바 마스터와 대화하다 두세 번째 말부터 아무 대답이 없어지는 문제를 고쳤어요. 한동안 조용하면 서버가 잠들면서 바에 들어올 때 받은 대화 열쇠를 잊어버리고 있었는데, 이제 열쇠를 안전하게 남겨 두고 대답이 오지 않으면 화면이 새 열쇠를 다시 받아 같은 말을 다시 전해요. 마스터가 답을 만드는 사이에 연달아 말을 걸어도 버리지 않고, 그 답이 나간 뒤 이어서 답해요. 잠깐 나갔다 다시 들어와도 인사를 건네요.' },
        { icon: '👥', title: '왼쪽 위 인원을 누르면 지금 누가 어디 있는지',
          body: '왼쪽 위 [● N명 접속]을 누르면 지금 마을에 있는 사람들의 닉네임과 있는 자리가 나와요. 마을 광장 · 로우 타이드 · 빵집 · 잡화점 · 분양소 · 미용실 · 홀덤펍 · 마피아 회관, 그리고 ○○의 집까지 자리별로 묶어서 보여 주고 내 이름에는 (나)가 붙어요. 열어 둔 동안에는 몇 초마다 새로 고쳐서 들어오고 나가는 사람이 바로 반영돼요.' },
        { icon: '🏬', title: '상가 안이 가게답게 바뀌었어요',
          body: '책장만 있던 상가 안을 하나씩 손봤어요. 빵집에는 바게트·둥근 빵이 층층이 놓인 빵 진열대와 바닥 빵바구니가, 잡화점에는 유리병·단지 진열대와 생활용품을 걸어 둔 진열대·과일 상자가 들어왔어요. 분양소에는 분양된 아이들 사진과 장난감 공·물그릇, 미용실에는 잡지꽂이와 염색 견본판이 생겼어요. 팔고 계신 물건·카운터·거울·포커 테이블은 그대로라 지나다니던 길과 대화는 하나도 달라지지 않았어요.' },
        { icon: '👋', title: '가게에 들어서면 점원이 인사해요',
          body: '빵집·잡화점·분양소·미용실·홀덤펍에 들어서면 점원·주인이 머리 위 말풍선과 채팅창으로 짧게 인사해요. 가게마다 하는 말이 조금씩 다르고, 같은 가게에서 1분에 한 번만 말을 걸어요. 마피아 회관은 판이 돌아가는 곳이라 아무도 인사하지 않고 조용해요(회관 안은 수배 전단·옷걸이·찬장으로만 다듬었어요).' },
        { icon: '♠️', title: '홀덤펍에 딜러가 섰어요',
          body: '홀덤펍 바 뒤에 검은 조끼 차림의 딜러가 서 있어요. 들어서면 인사를 하고, 한참 조용하면 물 한 잔 권하는 정도의 짧은 한마디를 건네요. AI를 부르지 않는 고정 대사라 느려지지 않고, 테이블이 돌아가는 중에는 가만히 있어요. 벽에는 다트판과 오늘의 안내판도 걸었어요.' }
      ]
    },
    {
      date: '2026-12-17',
      title: '12월 17일 업데이트',
      summary: '🥃 남쪽 해변 재즈바 「로우 타이드」 · 🎹 느린 피아노 재즈 BGM · 🍸 칵테일·음료 5종 · 🥃 바텐더 마스터(게임 채팅으로 AI 대화·기억·눈치) · 🪑 재즈바 의자에 앉기 · 🎅 잡화점 산타모자(130코인) · 🏷️ 제빵·게임·홀덤 칭호 12종 추가(모두 20종) · 🌱 밭 수확 5번 · 🌅 매일 아침 8시 밭 새로 시작 · 🪧 집 푯말 글씨 가운데 정렬 · ❄️ 12월 23~25일 화이트 크리스마스 · 🎄 26일부터 트리 정리 · 🏡 7번 집이 다시 빈집으로 · 🎷 홀덤펍 재즈 라운지 BGM · 👣 마을 곳곳의 투명 벽 제거',
      items: [
        { icon: '🥃', title: '남쪽 해변에 재즈바 「로우 타이드」가 문을 열었어요',
          body: '남쪽 해변 가장 왼쪽, 모래사장 위쪽 경계에 아담한 바닷가 재즈바 「로우 타이드」를 지었어요. 뾰족한 지붕 대신 네모난 평지붕 건물이라 지붕이 통행을 가리지 않고, 어두운 벽돌 벽에 따뜻한 호박색 창문 두 개와 지붕 위로 내민 「LOW TIDE」 간판이 걸려 있어요. 문은 남쪽 모래사장을 향하고, 문 앞에는 나무 푯말이 서 있어요. 지도(🗺️)에도 🥃 로우 타이드로 표시됩니다.' },
        { icon: '🎹', title: '들어서면 느린 피아노 재즈가 흐르고, 그랜드 피아노가 있어요',
          body: '재즈바에 들어서면 홀덤펍 라운지와는 확실히 다른, 느리고 운치 있는 피아노 재즈 연주가 흘러요(마을 BGM이 서서히 잠기고 이 곡이 이어받으며, 나가면 다시 마을 음악으로 돌아옵니다). 방을 나갔다 다시 들어와도 곡이 이어지고, 🔊 소리 버튼을 끄면 다른 소리와 함께 조용해져요. 왼쪽에는 열린 뚜껑과 건반이 있는 그랜드 피아노가 분위기를 내고, 바로 앞 의자에 앉아 쉴 수 있어요.' },
        { icon: '🍸', title: '칵테일·음료 5종을 코인으로 한 잔',
          body: '바 카운터 앞에서 [🍸 바에서 한 잔]을 누르면 오늘의 잔이 나와요 — 미드나잇 에스프레소(22) · 블루 라군(24) · 올드 패션드(32) · 진저 하이볼(26) · 따뜻한 얼그레이(15). 한 잔을 고르면 그 자리에서 마시고 잔 주위로 반짝이가 떠요. 술을 못 마셔도 괜찮도록 따뜻한 얼그레이도 넣어 두었어요.' },
        { icon: '🥃', title: '과묵한 바텐더 「마스터」와 이야기해 보세요',
          body: '카운터 안쪽에 어두운 조끼와 앞치마 차림의 마스터가 서 있어요. 따로 대화창을 열지 않고, 재즈바 안에서 아래 채팅창에 그냥 말을 건네면 돼요. 마스터의 대답은 게임 채팅창에 [마스터]로 올라오고 머리 위 말풍선에도 함께 떠요. 고민을 털어놓으면 조용히 들어 주고, 이름을 묻거나 몇 번 왔는지로 사람을 판단하지 않아요.' },
        { icon: '🤫', title: '여러 명이 있을 땐 조용히 듣기만 해요',
          body: '바에 손님이 한 명뿐이면 마스터가 자연스럽게 받아 주지만, 둘 이상이면 손님끼리 나누는 이야기는 가만히 듣고만 있어요. "마스터"·"사장님"처럼 부르거나, 고민·조언·음료·음악 이야기를 꺼낼 때만 조용히 한마디 건네요. 지금 바 안에 몇 명이 있는지까지 보고 판단해요.' },
        { icon: '🧠', title: '마스터는 지난번 이야기를 기억해요',
          body: '마스터는 지난 대화와 기억할 만한 이야기(요즘 고민·좋아하는 음료 같은 것)를 닉네임별로 남겨 두어요. 그래서 며칠 뒤 다시 들어가면 "…왔네요." 하고 지난번 이야기를 꺼내 안부를 물어요. 나중에 다시 말을 걸어도 이어지는 이야기로 받아 줘요.' },
        { icon: '🪑', title: '재즈바 의자·바 스툴에도 앉을 수 있어요',
          body: '바 스툴과 테이블 의자, 피아노 앞 의자에 가까이 가면 [🪑 앉기]가 떠요. 앉으면 테이블·카운터를 바라보는 자세로 앉고, 움직이면 바로 일어나요. 촛불 켜진 테이블에 앉아 한 잔 하는 기분을 내 보세요.' },
        { icon: '📍', title: '재즈바 자리를 조금 올려 잡았어요',
          body: '모래사장 안으로 너무 내려와 있던 자리를 왼쪽 잔디로 올렸어요. 이제 기단은 잔디에 서고 평지붕 끝이 왼쪽 나무에 닿을 만큼만 내려와 있어요. 앞쪽 해변 띠·서쪽 잔디·동쪽 모래사장 모두 그대로 걸어 다닐 수 있고, 왼쪽 나무도 가려지지 않게 조금 서쪽으로 비켜 세웠어요.' },
        { icon: '👣', title: '빈 땅인데 막히던 투명 벽을 없앴어요',
          body: '미용실 옆·간판 왼쪽, 빵집 북서쪽 나무, 오늘의 의뢰 NPC와 우물가, 크리스마스 트리, 목장 푯말과 돌뿌리 주변처럼 빈 땅인데 캐릭터가 가지 않던 곳을 마을 전체에서 찾아 고쳤어요. 원인은 건물·나무·소품의 충돌 범위를 16px 칸 단위로 넓게 잡고 있던 것이라, 그림이 칸 경계에 1~2px만 걸쳐도 그 칸 전체가 막히고 있었어요. 이제는 실제로 땅에 딛고 있는 부분(벽·기단·나무 밑동·표지판 기둥)만 픽셀 단위로 정확히 막고, 캐릭터는 그림 바로 옆까지 붙어서 걸을 수 있어요. 길찾기도 칸이 아니라 실제로 걸어갈 수 있는 자리를 따라가고, 칸 경계에 살짝 걸리면 미끄러지듯 지나갑니다.' },
        { icon: '🎅', title: '산타모자가 잡화점에 나왔어요',
          body: '12월 기분을 내라고 잡화점 🎩 액세서리에 🎅 산타모자(130코인)를 들여놨어요. 새하얀 털 테두리 위로 빨간 고깔이 살짝 옆으로 기울어 올라가고, 끝에는 동그란 흰 방울이 달려 있어요. 잡화점 👕 의상의 산타 코트(350코인)와 함께 입으면 마을에서 제일 크리스마스 같은 차림이 됩니다. 한 번 사면 영구 보유라 내 캐릭터 창에서 변경권 없이 언제든 쓰고 벗을 수 있고, 같은 자리에 있는 마을 사람들 화면에도 그대로 보여요.' },
        { icon: '🏷️', title: '제빵·게임·홀덤 칭호 12종이 더 생겼어요',
          body: '이제 칭호가 모두 20종이에요. 빵집에서 바게트·소금빵을 구울 때마다 제빵 기록이 쌓여 10번 🥐 꼬마 제빵사 · 30번 🥖 동네 빵집 주인 · 70번 🧑‍🍳 황금 오븐 장인 · 150번 👑 전설의 파티시에가 열려요. 마피아·바통터치 술래잡기에서 한 판을 마칠 때마다 게임 기록이 쌓여 10판 🎲 동네 게임 루키 · 30판 🃏 승부사 · 60판 🏆 마을 게임 고수 · 100판 👑 전설의 올라운더가 열립니다. 홀덤펍에서 내가 참여한 한 판이 끝날 때마다 홀덤 기록이 따로 쌓여 30판 🂡 홀덤 루키 · 100판 ♠️ 포커 페이스 · 500판 💎 하이롤러 · 1000판 👑 전설의 타짜가 열려요. 상단 [🏷️ 칭호]를 열면 농사·낚시·제빵·게임·홀덤 다섯 가지 기록과 다음 칭호까지 남은 횟수가 한눈에 보여요. 이름표 옆 배지는 농사(초록)·낚시(파랑)·제빵(호박색)·게임(보라)·홀덤(금빛 갈색)으로 색이 달라서 어떤 칭호인지 멀리서도 알아볼 수 있어요.' },
        { icon: '🏷️', title: '칭호 얻는 기준을 높였어요',
          body: '칭호가 너무 쉽게 열린다는 이야기를 듣고 기준을 크게 올렸어요. 이제 오래 해 온 기록만 칭호로 남습니다 — 농사는 밭에 심은 횟수로 30·100·300·500번, 낚시 30·100·300·500마리, 제빵 10·30·70·150번, 게임(마피아·술래잡기) 10·30·60·100판, 홀덤 30·100·500·1000판. 기준에 못 미치는 칭호를 달고 있었다면 자동으로 벗겨지고, [🏷️ 칭호] 창에는 다음 칭호까지 남은 횟수가 함께 보여요.' },
        { icon: '🪧', title: '집 푯말 글씨가 가운데로',
          body: '집 앞 푯말의 이름이 두 줄로 나뉠 때 윗줄이 판넬 위 테두리에 붙고 아래만 비어 보이던 것을 고쳤어요. 이제 한 줄이든 두 줄이든 글씨가 판넬 세로 가운데에 나란히 놓입니다.' },
        { icon: '🌱', title: '밭 수확은 이제 다섯 번',
          body: '한 밭에서 수확하는 횟수를 다섯 번으로 정했어요. 60초마다 다시 자라고 다섯 번 수확하면 밭이 비어 바로 다시 심을 수 있어요. 이미 자라고 있던 밭도 남은 횟수가 다섯 번을 넘지 않게 맞춰 두었으니 그대로 이어서 수확하면 돼요.' },
        { icon: '🌅', title: '매일 아침 8시, 밭은 새로 시작',
          body: '한국 시간 매일 아침 8시가 지나면 그 전에 심어 둔 밭작물은 모두 비워지고 밭이 깨끗해져요. 아침 8시 이후에 새로 심은 작물은 다음 날 아침 8시까지 그대로 자라니, 자고 나서 밭을 새로 심는 하루가 됩니다. 수확하지 않은 작물은 아침에 사라지니 자라면 그때그때 수확해 주세요.' },
        { icon: '🏷️', title: '농사·낚시 칭호 8종이 생겼어요',
          body: '농사와 낚시를 하면 기록이 차곡차곡 쌓이고, 기록이 차면 칭호가 열려요. 농사는 밭에 작물을 심을 때마다 세어 30번 🌱 새싹 농부 · 100번 🌾 성실한 농부 · 300번 🚜 황금손 농부 · 500번 👑 전설의 농부, 낚시는 30마리 🪱 초보 낚시꾼 · 100마리 🎣 강태공 · 300마리 🐟 월척 장인 · 500마리 🐋 전설의 낚시왕이에요. 상단 [🏷️ 칭호]를 열면 지금까지의 농사·낚시 기록과 다음 칭호까지 남은 횟수를 한눈에 보고, 원하는 칭호를 골라 달거나 벗을 수 있어요. 처음 칭호가 열리면 그 칭호를 바로 달아 드리고, 달고 있는 칭호는 내 이름표 옆에 작은 배지로 붙어서 마을 사람들 모두에게 똑같이 보여요.' },
        { icon: '❄️', title: '12월 23·24·25일은 눈 내리는 마을',
          body: '한국 시간 12월 23일 0시부터 25일 밤까지 사흘 동안 마을 풀밭·길이 하얀 눈밭으로 바뀌고, 집·빵집·잡화점·마피아 회관·홀덤펍·분양소·미용실 지붕과 나무 위에 눈이 소복이 쌓여요. 하늘에서는 굵은 함박눈이 부드럽게 내립니다. 12월 26일 0시가 되면 눈과 크리스마스 트리·눈사람·선물상자가 모두 깔끔하게 정리되고 원래의 푸른 마을로 돌아와요.' },
        { icon: '🏡', title: '7번 집이 다시 빈집이에요',
          body: '마피아 회관 오른쪽 아래 보랏빛 집(7번)이 다시 빈집으로 돌아왔어요. 안에 있던 가구와 우편함도 모두 비워 두었으니, 표지판에서 주인을 정하면 다른 집처럼 가구·우편함·벽지까지 똑같이 쓸 수 있어요.' },
        { icon: '🎷', title: '홀덤펍 재즈 라운지 BGM 2차',
          body: '홀덤펍 음악이 한층 재즈스럽고 풍성해졌어요. 블루노트와 9th·13th 텐션이 살아있는 멜로디에 비브라토가 들어간 뮤트 트럼펫·색소폰 느낌의 브라스 리드, 잔향이 붙은 로즈 피아노, 더 묵직해진 업라이트 워킹 베이스가 어우러진 라운지 바 사운드예요.' }
      ]
    },
    {
      date: '2026-12-16',
      title: '12월 16일 업데이트',
      summary: '💇 동네 미용실 · 헤어스타일 15종(남자 머리 3종) · 머리색 10색 · 🥐 빵집 바게트·소금빵 · 🏃 바통터치 술래잡기(건물 잠금·방향 힌트·추격전 BGM)',
      items: [
        { icon: '🏃', title: '바통터치 술래잡기',
          body: '야외 상단 [🏃 술래잡기] 버튼으로 모집을 열고, 동의한 참가자끼리 5초 카운트다운 뒤 90초 동안 술래잡기를 즐겨요. 술래는 1.15배 빠르게 뛰고 닿으면 자동으로 잡히며 [✋ 잡기!] 버튼도 있어요. 방금 술래였던 사람은 3초 무적! 90초가 끝나면 도망자 승리 — 10판을 마치면 한정 🧢 뒤로 쓴 노란 캡모자를 받아요.' },
        { icon: '🔒', title: '술래잡기 중엔 건물 출입 잠금',
          body: '카운트다운부터 경기가 끝날 때까지 참가자는 집·잡화점·빵집·미용실·마피아방·홀덤펍 같은 건물 문으로 들어갈 수 없어요. 문 앞에서 [들어가기]를 누르면 🏃 술래잡기 중엔 건물에 들어갈 수 없어요! 안내가 뜨고, 구경하는 사람은 평소처럼 드나들 수 있어요.' },
        { icon: '🧭', title: '술래 화면 밖 도망자 힌트',
          body: '술래가 된 사람 화면 가장자리에 붉은 화살표가 떠서 화면 밖 도망자가 어느 쪽에 있는지 알려 줘요. 조이스틱·채팅창·상단 HUD를 피해 캔버스 가장자리에 놓이고, 거리(칸)도 함께 보여요. 도망자가 화면 안에 보이면 화살표는 사라져요.' },
        { icon: '🗺️', title: '지도에 참가자 표시',
          body: '술래잡기 중에 🗺️ 지도를 열면 참가자 위치가 점으로 찍혀요. 술래는 붉은 점, 도망자는 주황 점이고 이름표와 범례도 함께 나와서 어디로 쫓아갈지 한눈에 보여요.' },
        { icon: '🎵', title: '술래잡기 추격전 BGM',
          body: '술래잡기 참가자가 되면 마을 BGM이 잠기고 BPM 160의 박진감 넘치는 추격전 음악으로 바뀌어요. 16분음표로 달리는 베이스·고음 옥타브 포인트가 있는 스타카토 신스 리드·킥·스네어·16비트 하이햇에 마지막 마디 라이저까지 8마디를 몰아치고, 경기가 끝나면 여운을 남기며 평소 마을 BGM으로 돌아와요. 🔊 소리 버튼을 끄면 다른 소리와 함께 조용해져요.' },
        { icon: '🥖', title: '빵집에서 빵 고르기',
          body: '빵집 제빵사에게 밀 10개를 가져가면 이제 🥖 바게트와 🥐 소금빵 중 하나를 골라 구울 수 있어요. 제빵사 창에 두 버튼이 나란히 나오고, 누른 빵이 가방에 딱 하나 들어와요.' },
        { icon: '🥐', title: '새 빵 소금빵',
          body: '버터 향 가득한 소금빵이 마을 빵집에 새로 나왔어요. 가격은 바게트와 똑같이 동네 잡화점 상인에게 1개 250코인 고정가이고, 잡화점 시세표에도 함께 올라가요. 가방에서 먹으면 10분 동안 낚시 입질이 빨라져요.' },
        { icon: '🏃', title: '빵을 먹으면 10분 효과',
          body: '🥖 바게트를 먹으면 10분 동안 발걸음이 가벼워져요(걷는 속도 1.4배). 🥐 소금빵을 먹으면 10분 동안 물고기가 무는 시간이 절반으로 짧아져요. 두 효과는 따로따로 돌아가고, 같은 빵을 다시 먹으면 10분으로 새로 채워집니다. 요리처럼 캐릭터 둘레에 반짝이는 이펙트는 없고 실제 효과만 생겨요.' },
        { icon: '⏱️', title: '남은 시간 확인',
          body: '효과가 있는 동안 화면 위쪽에 🥖 9:41 · 🥐 8:20처럼 작은 칩으로 남은 시간이 보여요. 새로고침하거나 앱을 닫았다 열어도 남은 시간이 그대로 이어집니다.' },
        { icon: '💇', title: '동네 미용실',
          body: '미용실이 부두로 내려가는 길목, 4번 집 왼쪽 아래 잔디로 이사했어요. 회전 삼색 등과 가위 간판이 달린 파스텔빛 가게이고, 남쪽 해변 길(44행)을 따라가면 문 앞에 바로 닿아요. 지도(🗺️)에도 💇 미용실로 표시되고, 안에는 거울 두 대와 미용 의자·샴푸대·제품 선반이 있어요.' },
        { icon: '✂️', title: '헤어스타일 15종',
          body: '미용사에게 말을 걸거나 거울 앞에 서면 [💇 머리 바꾸기]가 떠요. 원래 있던 기본 머리 6종(스파이키·단정 컷·스포츠 컷·포니테일·동글 똥머리·긴 생머리), 새로 그린 6종(하이 포니테일·웨이브 롱·레이어드 컷·트윈테일·가르마 펌·단발 보브)에 남자 머리 3종(포마드 리젠트·쉼표 머리·투블럭 숏컷)이 더해져 모두 15종을 고를 수 있어요.' },
        { icon: '👨', title: '남자 머리 3종',
          body: '포마드 리젠트는 이마를 드러내고 위로 쓸어 올린 단정한 머리, 쉼표 머리는 한쪽으로 넘긴 앞머리 끝이 쉼표처럼 말리는 댄디 머리, 투블럭 숏컷은 윗머리만 길게 남기고 옆을 짧게 민 크롭 머리예요. 셋 다 앞·뒤·옆 어느 방향에서 봐도 실루엣이 뚜렷이 다르고, 걷기·앉기·눕기와 모자 위에서도 그대로 어울려요.' },
        { icon: '🎨', title: '머리색 10색',
          body: '흑발·다크브라운·밀크브라운·금발·애쉬그레이·레드와인·로즈핑크·라벤더·스카이블루·민트까지 10색과 원래 머리색을 골라 입힐 수 있어요. 고르면 미리보기에 바로 보이고, 그 자리에서 머리가 바뀌어요.' },
        { icon: '🤝', title: '다른 사람에게도 바로',
          body: '바꾼 머리 모양과 색은 새로고침해도 그대로 남고, 같은 자리에 있는 다른 사람 화면에도 바로 보여요. 시술비는 지금 오픈 기념으로 무료예요.' }
      ]
    },
    {
      date: '2026-12-15',
      title: '12월 15일 업데이트',
      summary: '🏖️ 남쪽 해변 · 🌊 바다 물고기 10종 · 🐚 해변 채집물 · 🧱 벽지·바닥재 · 🏡 빈집 2채',
      items: [
        { icon: '🏖️', title: '남쪽 해변과 바다',
          body: '마을 남쪽 길을 따라 내려가면 모래사장과 바다가 펼쳐져요. 나무 데크 부두가 바다로 쭉 뻗어 있고, 파라솔·돗자리·모래성·유목까지 놓아 해변 분위기를 냈어요. 지도(🗺️)에도 해변과 바다가 표시돼요.' },
        { icon: '🌊', title: '바다 낚시 · 물고기 10종',
          body: '해변 물가 두 곳과 데크 끝에서 낚시대를 던지면 바다 물고기가 잡혀요. 정어리·고등어·오징어·멸치·도미·우럭·해마·참치·개복치, 그리고 전설의 황새치까지 10종이 도감에 새로 들어왔어요(민물 10 + 바다 10 = 20종). 도감은 연못·바다로 나뉘어 보이고, 바다 물고기도 잡화점에서 팔 수 있어요.' },
        { icon: '🐚', title: '해변 채집물 6종',
          body: '모래사장과 얕은 물가에 조개·불가사리·산호·소라·성게·진주가 생겼어요. 다가가서 [채집하기]로 주우면 가방에 들어가고, 잡화점에서 팔거나 오늘의 시세표에서 값을 볼 수 있어요. 한 번 주우면 60초 뒤 다시 생겨요.' },
        { icon: '🧱', title: '벽지 · 바닥재',
          body: '잡화점 사기 탭에 🧱 벽지·바닥재 칸이 생겼어요. 벽지 6종(물방울·격자체크·들꽃·나무널·벽돌·잔물결)과 바닥재 6종(민트타일·격자타일·대리석·카펫·돌바닥·짙은원목)을 사서, 내 집에서 [🎨 벽지·바닥]을 누르면 바로 바뀌어요. 다른 사람이 집에 놀러 와도 바뀜 모습 그대로 보이고 새로고침해도 유지돼요.' },
        { icon: '🏡', title: '빈집 2채 추가 (총 7채)',
          body: '1번 집 위 언덕에 하늘색 집(6번), 마피아 회관 오른쪽 아래에 보랏빛 집(7번)이 생겼어요. 빈집 표지판에서 주인을 정하면 가구·우편함·벽지까지 다른 집과 똑같이 쓸 수 있어요.' },
        { icon: '🛤️', title: '오솔길 정비',
          body: '새 집 두 채와 해변으로 내려가는 길을 이었어요. 빵집·분양소·홀덤펍·잡화점·3번 집 앞처럼 문 앞에서 길이 끊져 보이던 곳도 오솔길로 매끄럽게 이어 두었어요. 광장 위 갈래길의 작은 이정표는 지도가 대신하도록 거두어 길목이 시원해졌어요.' },
        { icon: '👕', title: '빨간 멜빵옷',
          body: '잡화점 사기 탭 👕 의상에 새빨간 멜빵옷(220코인)이 들어왔어요. 파란 반바지에 노란 허리띠, 멜빵 끈을 잡아 주는 금색 단추까지 달았어요. 밀짚모자를 함께 쓰면 바다로 나갈 준비가 끝난 기분이에요.' },
        { icon: '📱', title: '아이폰 사파리 스크롤',
          body: '아이폰 사파리에서 창 맨 아래까지 스크롤되지 않던 문제를 고쳤어요. 주소창·하단 바 높이까지 계산해 창이 화면 안에 딱 맞고, 잡화점·내 캐릭터·도감·업데이트 소식처럼 긴 창도 아래 버튼까지 끝까지 내려가요.' },
        { icon: '🐾', title: '유기동물 분양소',
          body: '광장 북쪽(빵집과 홀덤펍 사이)에 분양소가 생겼어요. 고양이·강아지·토끼·햄스터 16가지 중 한 마리를 150~320코인에 분양하고 이름을 지어 줄 수 있어요. 분양한 동물은 내 캐릭터 뒤를 졸졸 따라다니고 다른 사람 화면에도 함께 보여요. 분양소 안 우리는 쇠 창살 대신 따뜻한 원목 틀에 유리 가림막을 올려 아늑해졌어요.' },
        { icon: '✏️', title: '반려동물 이름 짓기·바꾸기',
          body: '분양할 때 원하는 이름을 적어 줄 수 있고, 분양 뒤에도 내 캐릭터 창의 [✏️ 데리고 다니는 동물 이름 바꾸기]나 분양소 [🏠 내 동물]의 [✏️ 이름]으로 언제든 바꿔요. 지어 준 이름은 동물 머리 위에 작게 뜨고, 다른 사람 화면에도 함께 보여요.' },
        { icon: '🍖', title: '동물 먹이 · 포만감 · 친밀도',
          body: '분양소에서 먹이를 사서 언제든 [🍖 먹이 주기]로 먹일 수 있어요. 포만감은 32시간에 걸쳐 천천히 줄어 하루 한 번만 먹여도 넉넉하고, 배고픈 채로 오래 두면 친밀도가 시간당 2씩 조금씩 줄어요. 밥을 줄 때마다 💗 친밀도가 4씩 올라 내 캐릭터·분양소 [내 동물]에서 게이지로 볼 수 있어요. 친밀도가 100(Lv.6 최고의 친구)이 되면 데리고 다닐 때 동물 이름표 옆에 작은 하트가 떠요 · 다른 사람 화면에도 함께 보여요.' },
        { icon: '🐈', title: '동물 크기 다듬기',
          body: '사람 캐릭터보다 작게 — 고양이·강아지는 무릎~허리, 토끼는 그보다 작게, 햄스터는 아주 앙증맞게 줄였어요. 우물가 고양이와 목장 닭도 사람 옆에 서면 자연스러운 크기예요.' },
        { icon: '📋', title: '우물 옆 안내원 · 일일 의뢰',
          body: '우물 옆 안내원에게 [📋 오늘의 의뢰]를 받아 재료를 모아 오면 하루 한 번 500코인을 받아요. 의뢰는 서울 날짜 기준으로 매일 바뀌고 자정에 새로 걸려요.' },
        { icon: '📦', title: '집 안 보관함',
          body: '잡화점 가구의 나무 보관함(200코인)을 집에 놓으면 가방(30칸)과 보관함 사이에 물건을 옮겨 담을 수 있어요. 보관함은 한 개에 45칸이고, 집에 놓은 개수만큼 늘어나요(2개면 90칸). 보관함을 회수해 칸이 모자라게 되더라도 든 물건은 그대로 있고, 그때는 꺼내기만 할 수 있어요.' },
        { icon: '🎁', title: '이웃 선물',
          body: '가까운 이웃에게 코인이나 가방 속 물건을 선물할 수 있어요. 받는 사람 가방이 가득 차면 보낸 물건이 내 가방으로 돌아와요.' },
        { icon: '🪑', title: '앉기 · 눕기',
          body: '마을 벤치·마피아홀 의자·홀덤펍 테이블 스툴·집 안 의자와 침대에 앉거나 누울 수 있어요. 침대는 놓인 방향에 맞춰 머리를 베개 쪽에 두고 눕고, 의자·소파도 돌려 놓은 방향(앞·뒤·좌·우)을 바라보며 앉아요. 홀덤펍 스툴은 방석에 앉고, 테이블 너머 자리에서도 얼굴과 모자가 가려지지 않아요.' },
        { icon: '🧑‍🌾', title: '마을 사람들',
          body: '제빵사·잡화점 상인·마을 안내원·분양소 직원을 모두 내 캐릭터와 같은 크기와 비율로 다시 그렸어요. 우물 옆에는 게시판 대신 안내원만 서 있어요.' },
        { icon: '🔘', title: '행동 버튼',
          body: '주울 것·말 걸 사람·앉을 자리·들어갈 문이 가까이 없을 때는 오른쪽 아래 행동 버튼이 숨겨져 화면이 깔끔해요.' },
        { icon: '📢', title: '업데이트 소식은 이제 여기서',
          body: '접속할 때 소식 창이 저절로 뜨지 않아요. 내 캐릭터 창의 [📢 업데이트 소식]에서 날짜별로 모아 볼 수 있어요.' }
      ]
    },
    {
      date: '2026-12-14',
      title: '12월 14일 업데이트',
      summary: '🌱 밭·나무 과일 · 🐄 목장 · 🍳 요리 · 🎵 마피아방 음악',
      items: [
        { icon: '🌱', title: '텃밭과 나무 과일',
          body: '오른쪽 밭 12칸과 서쪽 밭 8칸에서 당근·양배추·허브·버섯을 심고, 나무에서 귤·사과·배·체리를 따요. 심은 작물은 60초마다 다시 자라 다섯 번까지 수확해요.' },
        { icon: '🐄', title: '목장과 밀밭',
          body: '밀밭 12포기와 소·닭이 사는 목장이 생겼어요. 닭은 밀 2개, 소는 밀 3개를 먹고 계란·닭고기·우유·소고기를 줘요.' },
        { icon: '🍳', title: '가스레인지 요리',
          body: '가스레인지를 집에 놓으면 스테이크·따뜻한 우유·계란프라이를 만들 수 있어요. 만든 요리를 먹으면 5분 동안 캐릭터 주변에 반짝이가 떠요.' },
        { icon: '🎵', title: '마피아방 음악',
          body: '마피아방에 들어서면 스윙 탐정 테마로 음악이 바뀌고, 방을 나오면 마을 음악으로 돌아와요.' },
        { icon: '🛠️', title: '길과 배치 정비',
          body: '나무가 막고 있던 길목을 트고 밭·밀밭·목장 자리를 정리했어요. 마을 지도에도 목장과 밭이 표시돼요.' }
      ]
    },
    {
      date: '2026-12-13',
      title: '12월 13일 업데이트',
      summary: '🏘️ 마을 개장 · 🏠 집 · 🥖 빵집 · 🎣 낚시 · 🎩 모자',
      items: [
        { icon: '🏘️', title: '소소한 동네 마을',
          body: '링크만 있으면 누구나 들어오는 실시간 도트 마을이 문을 열었어요. 한 번 정한 닉네임과 아바타로 다시 들어와요.' },
        { icon: '🏠', title: '집 5채와 가구',
          body: '빈집 표지판에서 집을 소유하고, 잡화점에서 산 가구로 방을 꾸며요. 집 앞 우편함으로 이웃과 편지를 주고받아요.' },
        { icon: '🥖', title: '빵집과 잡화점',
          body: '밀 10개를 가져가면 요리사 모자를 주고, 그 뒤로는 바게트로 구워 줘요. 잡화점에서 물건을 사고팔아요.' },
        { icon: '🎣', title: '낚시와 도감',
          body: '연못에서 물고기 10종을 낚아 도감을 채우고, 전설의 황금잉어를 노려 보세요.' },
        { icon: '🎩', title: '모자와 의상',
          body: '모자 10종과 의상 13종을 사서 변경권 없이 언제든 갈아입어요.' }
      ]
    }
  ];

  // 이 기기(브라우저)를 알아보는 고유 id — 새로고침·인앱 브라우저 재접속 때
  // 서버에 남은 옛 연결을 같은 사람으로 찾아 정리하는 데 씁니다.
  function loadClientId() {
    try {
      const kept = localStorage.getItem(CID_KEY);
      if (kept && kept.length >= 8 && kept.length <= 48) return kept;
    } catch (e) { /* 저장을 못 해도 접속은 됩니다 */ }
    let id = '';
    try {
      if (window.crypto && typeof crypto.randomUUID === 'function') id = crypto.randomUUID();
    } catch (e) { id = ''; }
    if (!id) id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    id = id.replace(/[^A-Za-z0-9-]/g, '').slice(0, 48);
    try { localStorage.setItem(CID_KEY, id); } catch (e) { /* 무시 */ }
    return id;
  }
  const CLIENT_ID = loadClientId();
  const SPEED = 94;
  const PICK_RADIUS = 28;
  const WHEAT_RADIUS = 34;
  const SIGN_RADIUS = 38;
  const MAILBOX_RADIUS = 30;
  const MAIL_TEXT_MAX = 120;
  const DOOR_RADIUS = 30;
  const BAKER_RADIUS = 40;
  const EXIT_RADIUS = 30;
  const BUBBLE_MS = 5000;
  const WHEAT_REGEN_MS = 60 * 1000;   // 밀은 한 번 캐면 60초 뒤 다시 자랍니다
  const WHEAT_GOAL = 10;
  const HOUSE_IDS = ['house-1', 'house-2', 'house-3', 'house-4', 'house-5', 'house-6', 'house-7'];

  /* 🏡 집 업그레이드 — 층별 방 이름 규칙 ---------------------------------- */
  // 'house-3' → 1층, 'house-3-2' → 2층, 'house-3-3' → 3층. 집 밖 장면 id는 그대로 house-3.
  const FLOOR_SCENE_RE = /^(house-\d)-([23])$/;
  function houseBaseOf(id) {
    const s = String(id || '');
    const m = FLOOR_SCENE_RE.exec(s);
    if (m) return m[1];
    return HOUSE_IDS.indexOf(s) !== -1 ? s : '';
  }
  function houseFloorOf(id) {
    const m = FLOOR_SCENE_RE.exec(String(id || ''));
    return m ? Number(m[2]) : 1;
  }

  /* 잡화점·채집·낚시·가구 (shop-data.js) */
  const GATHER_ITEMS = window.GATHER_ITEMS || {};
  const FISH = window.FISH || [];
  const FISH_RARITY = window.FISH_RARITY || {};
  const FURN = window.FURNITURE || {};
  // 🧱 벽지·바닥재 — 잡화점에서 사서 내 집에 바로 적용합니다 (서버가 집별로 기억해요)
  const WALLPAPERS = window.WALLPAPERS || [];
  const FLOORS = window.FLOORS || [];
  const WALL_BY_ID = {};
  const FLOOR_BY_ID = {};
  WALLPAPERS.forEach(function (w) { WALL_BY_ID[w.id] = w; });
  FLOORS.forEach(function (f) { FLOOR_BY_ID[f.id] = f; });
  const DEFAULT_WALL = (WALLPAPERS[0] && WALLPAPERS[0].id) || '';
  const DEFAULT_FLOOR = (FLOORS[0] && FLOORS[0].id) || '';
  const STOCK = window.STOCK || [];
  const HATS = window.HATS || [];
  const HAT_SPRITES = window.HAT_SPRITES;
  // 👕 의상(코디) — avatars.js의 OUTFITS, 잡화점 STOCK의 kind 'outfit'
  const OUTFITS = window.OUTFITS || [];
  // 💇 미용실 머리 모양 15종 · 머리색 10색 (avatars.js)
  const HAIR_STYLES = window.HAIR_STYLES || [];
  const HAIR_COLORS = window.HAIR_COLORS || [];
  const HAIR_STYLE_BY_ID = {};
  const HAIR_COLOR_BY_ID = {};
  HAIR_STYLES.forEach(function (h) { HAIR_STYLE_BY_ID[h.id] = h; });
  HAIR_COLORS.forEach(function (c) { HAIR_COLOR_BY_ID[c.id] = c; });
  // 미용실 시술비 — 지금은 오픈 기념으로 무료(0코인). 값을 올리면 잔액 부족 안내가 함께 동작합니다.
  const SALON_PRICE = { style: 0, color: 0 };
  const BAGUETTE = window.BAGUETTE || { id: 'baguette', name: '바게트', price: 250, icon: '🥖' };
  // 🥖 빵집 빵 2종 — 바게트(빨리 걷기) · 소금빵(낚시 입질 빨라지기). shop-data.js의 BREADS.
  const BREADS = (Array.isArray(window.BREADS) && window.BREADS.length) ? window.BREADS : [BAGUETTE];
  const BREAD_BY_ID = {};
  BREADS.forEach(function (b) { BREAD_BY_ID[b.id] = b; });
  // 빵을 먹으면 생기는 효과 — 둘은 서로 독립된 타이머로 10분씩 돌아갑니다(다시 먹으면 10분으로 갱신).
  const BREAD_BUFF_MS = 10 * 60 * 1000;   // 빵 하나가 주는 효과 시간
  const SPEED_BUFF_MUL = 1.4;             // 🥖 바게트 — 걷는 속도 1.4배
  const BITE_BUFF_MUL = 0.5;              // 🥐 소금빵 — 입질까지 기다리는 시간 절반
  const BITE_WAIT_MIN_BUFF = 3000;        // 효과가 있어도 최소 3초는 기다립니다

  // 🌱 텃밭 농사 — 호미로 갈아 가방의 채집물을 심고, 60초마다 한 번씩 모두 다섯 번 수확합니다.
  // 밭은 매일 아침 8시(한국 시간)에 새로 시작합니다 — 서버가 그 전에 심은 작물을 비웁니다.
  const FARM_CROPS = window.FARM_CROPS || [];
  // 나무에서 따는 과일 — 밭에 심을 수 없고 잡화점에서만 팔 수 있어요.
  const FARM_TREE_FRUITS = window.FARM_TREE_FRUITS || ['tangerine', 'apple', 'pear', 'cherry', 'peach'];
  const FARM_GROW_MS = window.FARM_GROW_MS || 60 * 1000;
  const FARM_MAX = window.FARM_HARVEST_MAX || 5;
  const PLOT_RADIUS = 36;
  // 🍊 나무 과일 — 다가가 [과일 따기]로 한 개씩 따고 60초 뒤에 다시 열립니다.
  const FRUIT_REGEN_MS = 60 * 1000;
  const FRUIT_RADIUS = 36;
  // ❄️ 연말 계절 규칙 — 모두 한국 시각(Asia/Seoul) 달력 날짜로 판정합니다.
  // 🎄 크리스마스 장식(트리·눈사람·선물·포인세티아)은 12월 1일 ~ 12월 25일까지 보입니다.
  // ❄️ 눈 쌓인 화이트 크리스마스(눈밭·지붕·나무 눈·함박눈)는 12월 23일 ~ 12월 25일 사흘만입니다.
  const XMAS_DECOR_FROM = [12, 1], XMAS_DECOR_TO = [12, 25];
  const SNOW_FROM = [12, 23], SNOW_TO = [12, 25];
  // 🐱 우물가 고양이 — 츄르를 먹여 하트를 채우면 고양이 모자를 받아요.
  const CAT_FEED_MAX = 10;
  const CHURU = 'churu';
  const SHOP_CATS = window.SHOP_CATS || [{ id: 'tool', name: '🔧 도구' }];
  // 🪑 공방 가구점 — 가구·벽지·바닥재 판매와 집 업그레이드를 맡습니다 (shop-data.js)
  const WORKSHOP_CATS = window.WORKSHOP_CATS || [{ id: 'furniture', name: '🪑 가구' }];
  const WORKSHOP_STOCK = window.WORKSHOP_STOCK || [];
  const HOUSE_UPGRADE = window.HOUSE_UPGRADE || {};
  // 가방은 채집물·나무 과일·물고기·🥖 바게트를 모두 합쳐 30칸까지 담습니다. (상단 🎒 n/30)
  const BAG_MAX = 30;
  // 📦 집 안 보관함 상자 — 한 개에 45칸, 집에 놓은 개수만큼 칸이 늘어요(2개 90칸). 앞에서 가방과 서로 넣고 뺴요.
  const BOX_ID = 'box';
  const BOX_SLOTS = 45;   // 보관함 한 개의 칸 수 — 총 칸 수는 boxCap(house) = 놓은 개수 × 45
  const BOX_RADIUS = 42;
  // 🪑 앉기·눕기 — 의자·소파·벤치 앞에서 [앉기], 침대 앞에서 [눕기]
  const SEAT_RADIUS = 34;
  const SEAT_SPR_H = 28;   // 앉은 자세 그림 높이(20×28)
  // 🎁 선물 — 같은 공간에서 이만큼 안에 있는 사람에게 보낼 수 있습니다
  const GIFT_NEAR = 72;
  const GIFT_PENDING_MS = 12000;
  const HAT_BY_ID = {};
  HATS.forEach(function (h) { HAT_BY_ID[h.id] = h; });
  const HAT_IDS = HATS.map(function (h) { return h.id; });
  const OUTFIT_BY_ID = {};
  OUTFITS.forEach(function (o) { OUTFIT_BY_ID[o.id] = o; });
  const GATHER_ITEMS_IDS = Object.keys(GATHER_ITEMS);
  const GATHER_REGEN_MS = 60 * 1000;  // 채집물도 60초 뒤 다시 자랍니다
  const GATHER_RADIUS = 32;
  const FISH_RADIUS = 36;
  const MERCHANT_RADIUS = 44;
  // 희귀도별 대기시간 기본값 (shop-data.js의 FISH_RARITY.waitMin/waitMax가 있으면 그쪽을 씁니다)
  // 일반 물고기도 최소 10초는 기다려야 물립니다.
  const FISH_WAIT_MIN = 10000;
  const FISH_WAIT_FALLBACK = {
    common: [10000, 13000], uncommon: [14000, 18000], rare: [19000, 24000], legend: [26000, 32000]
  };
  const GATHER_ICON = {
    apple: '🍎', peach: '🍑', tangerine: '🍊', pear: '🍐', cherry: '🍒',
    carrot: '🥕', cabbage: '🥬', herb: '🌿', mushroom: '🍄',
    shell: '🐚', starfish: '⭐', coral: '🪸', conch: '🐌', urchin: '🟣', pearl: '🫧',
    beef: '🥩', milk: '🥛', chicken_meat: '🍗', egg: '🥚',
    steak_beef: '🍽️', steak_chicken: '🍽️', warm_milk: '☕', fried_egg: '🍳'
  };

  /* -------------------------------------------------- 🐄 목장 · 🍳 요리 (실내 가스레인지) */
  // 목장의 소·닭에게 밀을 먹이면 재료 하나를 얻습니다(shop-data.js의 RANCH_FEED) — 닭 2개, 소 3개.
  // 집 안에 가스레인지를 놓으면 가까이서 [요리하기]로 재료를 요리로 바꿀 수 있습니다.
  const RANCH_FEED = window.RANCH_FEED || {
    cow: { name: '소', emoji: '🐄', need: 3, gives: ['beef', 'milk'], say: ['음메~ 🐄'] },
    chicken: { name: '닭', emoji: '🐓', need: 2, gives: ['chicken_meat', 'egg'], say: ['꼬끼오! 🐓'] }
  };
  const COOK_RECIPES = window.COOK_RECIPES || [];
  // ⏱️ 조리 시간 — 요리마다 r.ms(계란프라이 30초·스테이크 60초), 없으면 기본 30초
  const COOK_DEFAULT_MS = window.COOK_DEFAULT_MS || 30 * 1000;
  const SPARKLE_MS = window.COOK_SPARKLE_MS || 5 * 60 * 1000;  // 요리를 먹으면 5분 동안 반짝이
  const ANIMAL_RADIUS = 40;      // 동물에게 다가가 밀을 먹일 수 있는 거리(px)
  const ANIMAL_CLOSE = 26;       // 바로 앞에 서면 다른 행동보다 먼저 잡히는 거리
  const STOVE_RADIUS = 38;       // 집 안 가스레인지에서 [요리하기]가 뜨는 거리
  const STOVE_ID = 'stove';

  /* ------------------------------------------------------------------ 🐾 분양소·반려동물 */
  const PET_SPECIES = window.PET_SPECIES || [];
  const PET_FOOD = window.PET_FOOD || {};
  const PET_HUNGRY_MS = window.PET_HUNGRY_MS || 32 * 60 * 60 * 1000;
  const PET_MAX = window.PET_MAX || 8;
  // 💗 반려동물 친밀도 — 밥을 줄 때마다 4씩, 100이면 최고의 친구
  const PET_BOND_MAX = 100;
  const PET_BOND_UP = 4;
  const PET_BOND_STEPS = [
    { at: 0, lv: 1, name: '낯가림' },
    { at: 20, lv: 2, name: '친해지는 중' },
    { at: 40, lv: 3, name: '친구' },
    { at: 60, lv: 4, name: '단짝' },
    { at: 80, lv: 5, name: '가족' },
    { at: 100, lv: 6, name: '최고의 친구' }
  ];
  const CAGE_RADIUS = 54;       // 분양소 우리 앞에서 [분양소 상담]이 뜨는 거리
  const SHELTER_RADIUS = 54;    // 카운터 직원 앞 거리
  const BOARD_RADIUS = 44;      // 우물 옆 안내원 앞 거리
  const DAILY_COINS = 500;      // 일일 의뢰 보상
  const DAILY_GAP_MS = 1500;    // 보상 받기 연타 방지

  // 📋 매일 바뀌는 일일 의뢰 — 마을에서 그날그날 모을 수 있는 재료만 씁니다.
  // 날짜(서울) 일수로 골라서 하루가 지나면 다음 의뢰로 넘어가고, 15일마다 한 바퀴 돌아요.
  const DAILY_QUESTS = [
    { id: 'q-carrot', kind: 'gather', item: 'carrot', n: 3, title: '당근 3개를 모아 주세요',
      desc: '마을 잔치국수에 당근이 필요해요. 텃밭 이랑에서 싱싱한 당근을 캐 와 주세요.' },
    { id: 'q-cabbage', kind: 'gather', item: 'cabbage', n: 2, title: '양배추 2통을 모아 주세요',
      desc: '겉잎이 싱싱한 양배추면 좋아요. 양배추밭 가장자리에서 캘 수 있어요.' },
    { id: 'q-herb', kind: 'gather', item: 'herb', n: 4, title: '향긋한 허브 4줌을 모아 주세요',
      desc: '오늘 저녁 목장 고기 구이에 허브를 뿌릴 거예요. 풀밭 수풀 근처에서 캐 와 주세요.' },
    { id: 'q-mushroom', kind: 'gather', item: 'mushroom', n: 3, title: '야생 버섯 3개를 모아 주세요',
      desc: '비 온 뒤라 버섯이 올라왔어요. 마을 아래쪽 숲 그늘을 살펴보세요.' },
    { id: 'q-apple', kind: 'gather', item: 'apple', n: 2, title: '빨간 사과 2개를 모아 주세요',
      desc: '나무 위에 노을처럼 익은 사과가 있어요. [과일 따기]로 하나씩 따 와 주세요.' },
    { id: 'q-tangerine', kind: 'gather', item: 'tangerine', n: 3, title: '새콤한 귤 3개를 모아 주세요',
      desc: '겨울 광장에 귤 향이 솔솔. 열매 맺은 나무에서 귤을 따 와 주세요.' },
    { id: 'q-peach', kind: 'gather', item: 'peach', n: 2, title: '달콤한 복숭아 2개를 모아 주세요',
      desc: '복슬복슬한 복숭아 두 개면 충분해요. 마을 오른쪽 나무 밑에서 캘 수 있어요.' },
    { id: 'q-crucian', kind: 'fish', item: 'crucian', n: 2, title: '붕어 2마리를 낚아 주세요',
      desc: '연못가 낚시터에서 붕어를 두 마리 낚아 와 주세요. 찌를 던지면 금방 물어요.' },
    { id: 'q-carp', kind: 'fish', item: 'carp', n: 2, title: '잉어 2마리를 낚아 주세요',
      desc: '수염이 멋진 잉어 두 마리. 연못 바닥을 느긋하게 지나다녀요.' },
    { id: 'q-trout', kind: 'fish', item: 'trout', n: 1, title: '송어 1마리를 낚아 주세요',
      desc: '차가운 물에서만 자라는 송어예요. 기다림이 조금 길어요.' },
    { id: 'q-catfish', kind: 'fish', item: 'catfish', n: 1, title: '메기 1마리를 낚아 주세요',
      desc: '밤이 되면 연못가로 올라오는 메기. 한 마리만 잡아 주세요.' },
    { id: 'q-milk', kind: 'gather', item: 'milk', n: 1, title: '우유 1병을 가져와 주세요',
      desc: '목장의 소에게 밀 3개를 먹이면 우유를 받아요. 따뜻하게 데워 마실 거예요.' },
    { id: 'q-egg', kind: 'gather', item: 'egg', n: 2, title: '계란 2개를 가져와 주세요',
      desc: '목장의 닭에게 밀 2개를 먹이면 계란을 받아요. 갓 낳은 계란이면 더 좋아요.' },
    { id: 'q-beef', kind: 'gather', item: 'beef', n: 1, title: '소고기 1덩이를 가져와 주세요',
      desc: '목장의 소에게 밀 3개를 먹이면 소고기를 받아요. 오늘 마을 잔치에 필요해요.' },
    { id: 'q-chicken', kind: 'gather', item: 'chicken_meat', n: 2, title: '닭고기 2조각을 가져와 주세요',
      desc: '목장의 닭에게 밀 2개를 먹이면 닭고기를 받아요. 두 조각이면 충분해요.' }
  ];

  /* ------------------------------------------------------------------ 🌙 실제 시간 (낮·노을·밤) */
  // 서울(Asia/Seoul) 벽시계를 기준으로 마을의 시간대·계절을 정합니다.
  // 검수용 훅(setTestHour·setTestDate, 주소의 ?testDate=)을 쓰면 그 값이 시계보다 우선합니다.
  let testHour = null;    // 0~24 (예: 22.5 = 밤 10시 30분)
  let testDate = null;    // { y, m, d } — 이 날짜의 서울 달력으로 계절을 판정합니다
  const TIME = { year: 2026, month: 12, day: 17, hour: 12, phase: 'day', xmas: true, snowy: false };

  function seoulDate() {
    const now = new Date();
    // 브라우저 시간대와 상관없이 서울 벽시계로 맞춘 Date (연·월·일·시·분만 씁니다)
    return new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 9 * 3600000);
  }

  // 'YYYY-MM-DD' → { y, m, d } (형식이 틀리면 null)
  function parseYmd(s) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s == null ? '' : s).trim());
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (!isFinite(y) || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return { y: y, m: mo, d: d };
  }
  function dateLabel(p) {
    return p.y + '-' + (p.m < 10 ? '0' : '') + p.m + '-' + (p.d < 10 ? '0' : '') + p.d;
  }

  // [월, 일] 범위 비교 (연말이라 해를 넘기지 않습니다)
  function mdFrom(md, from) { return md.m > from[0] || (md.m === from[0] && md.d >= from[1]); }
  function mdTo(md, to) { return md.m < to[0] || (md.m === to[0] && md.d <= to[1]); }

  function refreshTime() {
    const d = seoulDate();
    const realHour = d.getHours() + d.getMinutes() / 60;
    TIME.year = testDate ? testDate.y : d.getFullYear();
    TIME.month = testDate ? testDate.m : (d.getMonth() + 1);
    TIME.day = testDate ? testDate.d : d.getDate();
    TIME.hour = (testHour == null) ? realHour : ((testHour % 24) + 24) % 24;
    // ☀️ 낮 06:30~16:59 · 🌅 노을 17:00~18:29 · 🌙 밤 18:30~06:29
    TIME.phase = (TIME.hour >= 6.5 && TIME.hour < 17) ? 'day'
      : (TIME.hour >= 17 && TIME.hour < 18.5) ? 'dusk' : 'night';
    const md = { m: TIME.month, d: TIME.day };
    // 🎄 12월 1일~25일: 트리·눈사람·선물 등 크리스마스 장식
    TIME.xmas = mdFrom(md, XMAS_DECOR_FROM) && mdTo(md, XMAS_DECOR_TO);
    // ❄️ 12월 23일~25일: 눈 쌓인 마을 + 함박눈
    TIME.snowy = mdFrom(md, SNOW_FROM) && mdTo(md, SNOW_TO);
    TIME.seasonKey = (TIME.xmas ? 'x' : '-') + (TIME.snowy ? 's' : '-');
    return TIME;
  }
  refreshTime();

  // 검수용 — 주소에 ?testDate=2026-12-24 처럼 날짜를 넣으면 그 날짜로 그려 봅니다.
  // (일반 접속은 늘 실제 서울 날짜를 씁니다)
  (function readTestDateFromUrl() {
    let q = null;
    try { q = new URLSearchParams(location.search).get('testDate'); } catch (e) { return; }
    const p = parseYmd(q);
    if (p) { testDate = p; refreshTime(); }
  })();

  // 크리스마스 소품인지 — 장식 기간(12월 25일까지)이 아니면 화면·충돌에서 빠집니다
  function seasonHidden(o) { return !!o && o.season === 'xmas' && !TIME.xmas; }

  /* ------------------------------------------------------------------ 저장 */
  function loadSave() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return {};
      const v = JSON.parse(raw);
      return v && typeof v === 'object' ? v : {};
    } catch (e) { return {}; }
  }

  const save = loadSave();

  // 예전 닉네임 목록을 정리합니다 — 문자열만, 빈 값·중복은 빼고, 최근 것부터 10개까지
  function cleanNickHistory(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    list.forEach(function (n) {
      if (typeof n !== 'string') return;
      const clean = n.trim().slice(0, 10);
      if (!clean || out.indexOf(clean) !== -1) return;
      out.push(clean);
    });
    return out.slice(0, 10);
  }

  // 닉네임을 바꾼 직후(S.nickname은 이미 새 이름)에 불러, 바꾸기 전 이름을 기록합니다.
  // 기록은 join·update 메시지의 prevNicks로 서버에 전해지고, 서버가 옛 이름으로 남은 집을 새 이름으로 승계합니다.
  function pushNickHistory(prev) {
    const clean = typeof prev === 'string' ? prev.trim().slice(0, 10) : '';
    if (!clean || clean === S.nickname) return S.nickHistory;
    S.nickHistory = [clean].concat(S.nickHistory.filter(function (n) {
      return n !== clean && n !== S.nickname;
    })).slice(0, 10);
    return S.nickHistory;
  }

  function persist() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        nickname: S.nickname,
        avatar: S.avatar,
        // 💇 미용실에서 고른 머리 모양·머리색
        hair: S.hair,
        hairColor: S.hairColor,
        collection: Array.from(S.collection),
        regen: S.regen,
        wheatCount: S.wheatCount,
        quest: S.quest,
        hats: Array.from(S.hats),
        hat: S.hat,
        ownedOutfits: Array.from(S.outfits),
        outfit: S.outfit,
        coins: S.coins,
        inv: S.inv,
        fishBag: S.fishBag,
        fishDex: Array.from(S.fishDex),
        rod: S.rod,
        hoe: S.hoe,
        catLove: S.catLove,
        catHatGiven: S.catHatGiven,
        farm: S.farm,
        shopCat: S.shopCat,
        owned: S.owned,
        placed: S.placed,
        // 📦 집 안 보관함 상자 — 집마다 { items: {아이템: 개수}, fish: {물고기: 개수} }
        box: S.box,
        // 🧱 산 벽지·바닥재와 집별 적용 상태
        wallOwned: Array.from(S.wallOwned),
        floorOwned: Array.from(S.floorOwned),
        decor: S.decor,
        // 🏡 집 업그레이드 단계 (집별 1·2·3층) — 서버가 진짜지만 화면 첫 그림에도 먼저 입힙니다
        levels: S.levels,
        furnMigrated: S.furnMigrated,
        tickets: S.tickets,
        // 내가 가진 집과 예전 닉네임들 — 닉네임을 바꾸거나 기기를 바꿔도
        // 서버가 이 집을 찾아 줄 수 있게 함께 보관합니다(서버 승계용).
        ownedHouse: S.ownedHouse,
        nickHistory: S.nickHistory,
        // 마피아 게임을 끝까지 마친 횟수 (5판이면 🕵️ 마피아 모자)
        mafiaGamesPlayed: S.mafiaGames,
        mafiaHatGiven: S.mafiaHatGiven,
        // 🏃 바통터치 술래잡기를 90초까지 마친 횟수 (10판이면 한정 모자)
        tagPlays: S.tagPlays,
        // ♠️ 홀덤펍 — 테이블에 맡긴 칩(앉아 있는 동안). 새로고침·앱 종료로 판이 끊기면
        // 다음에 들어올 때 지갑으로 돌려받습니다.
        holdemStack: S.holdemStack || 0,
        // 무료 칩을 받은 날 (하루 한 번 200코인)
        freeChipDay: S.freeChipDay || 0,
        // 🍳 요리를 먹으면 5분(300초) 동안 캐릭터 주변에 반짝이가 떠다닙니다 — 남은 시각을 저장해 두어요
        sparkleUntil: S.sparkleUntil || 0,
        // 🥖 빵 효과 — 새로고침해도 남은 시간이 이어집니다
        buffSpeedUntil: S.buffSpeedUntil || 0,
        buffBiteUntil: S.buffBiteUntil || 0,
        // ⏱️ 요리 중인 음식 { recipeId, readyAt } — 조리 중 새로고침해도 남은 시간이 이어집니다
        cooking: S.cooking || null,
        // 소리 켜짐/꺼짐 — 끄면 BGM·효과음이 함께 조용해집니다(?v=20261214a)
        sound: S.sound,
        // 🐾 반려동물 — 입양한 동물·데리고 다니는 동물·마지막 밥 준 시각·먹이
        pets: S.pets,
        petIdx: S.petIdx,
        petFedAt: S.petFedAt,
        petFood: S.petFood,
        // 📋 오늘의 의뢰 상태 (날짜와 함께 저장 — 자정이 지나면 새 의뢰)
        daily: S.daily,
        // 🏷️ 누적 기록과 지금 달고 있는 칭호
        farmCount: S.farmCount || 0,
        fishCount: S.fishCount || 0,
        bakeCount: S.bakeCount || 0,
        gameCount: S.gameCount || 0,
        holdemCount: S.holdemCount || 0,
        holdemHand: S.holdemHand || '',
        title: S.title || ''
      }));
    } catch (e) { /* 저장 공간이 없어도 게임은 계속됩니다 */ }
  }

  /* ------------------------------------------------------------------ 화면 요소 */
  const $ = function (sel) { return document.querySelector(sel); };
  const dom = {
    canvas: $('#world'),
    conn: $('#conn'), connText: $('#connText'),
    // 👥 접속자 목록
    whoPop: $('#whoPop'), whoList: $('#whoList'), whoTitle: $('#whoTitle'), whoClose: $('#whoClose'),
    bag: $('#bag'), bagCount: $('#bagCount'),
    bagModal: $('#bagModal'), bagClose: $('#bagClose'), bagCoins: $('#bagCoins'),
    bagMax: $('#bagMax'),
    bagItemCount: $('#bagItemCount'), bagItemMax: $('#bagItemMax'), bagItemList: $('#bagItemList'), bagFullNote: $('#bagFullNote'),
    bagWheat: $('#bagWheat'), bagWheatNote: $('#bagWheatNote'),
    bagFishCount: $('#bagFishCount'), bagFishNote: $('#bagFishNote'), bagFishList: $('#bagFishList'),
    btnBook: $('#btnBook'), btnAvatar: $('#btnAvatar'), btnSound: $('#btnSound'),
    chatPanel: $('#chatPanel'), chatToggle: $('#chatToggle'), chatLog: $('#chatLog'),
    chatBar: $('#chatBar'), chatInput: $('#chatInput'), chatSend: $('#chatSend'),
    dpad: $('#dpad'), actionBtn: $('#actionBtn'), actionKey: $('#actionBtn .action-key'),
    stick: $('#stick'), stickBase: $('#stickBase'), stickKnob: $('#stickKnob'),
    hud: $('#hud'),
    // 🏃 바통터치 술래잡기
    btnTag: $('#btnTag'), tagLobby: $('#tagLobby'), tgLobbyText: $('#tgLobbyText'),
    tgJoin: $('#tgJoin'), tgLeave: $('#tgLeave'), tgStart: $('#tgStart'), tgCancel: $('#tgCancel'),
    tagHud: $('#tagHud'), tgTagger: $('#tgTagger'), tgTimer: $('#tgTimer'), tgRole: $('#tgRole'), tgQuit: $('#tgQuit'),
    tagCount: $('#tagCount'), tgCountNum: $('#tgCountNum'), tgCountSub: $('#tgCountSub'),
    tagBanner: $('#tagBanner'),
    tagResult: $('#tagResult'), tgResultTitle: $('#tgResultTitle'), tgResultSub: $('#tgResultSub'), tgResultPlays: $('#tgResultPlays'),
    toast: $('#toast'), sceneFade: $('#sceneFade'),
    entry: $('#entry'), nickInput: $('#nickInput'), avatarList: $('#avatarList'), enterBtn: $('#enterBtn'),
    bookModal: $('#bookModal'), bookClose: $('#bookClose'), bookGrid: $('#bookGrid'),
    bookCount: $('#bookCount'), bookHintText: $('#bookHintText'), bookTitle: $('#bookTitle'),
    avatarModal: $('#avatarModal'), avatarClose: $('#avatarClose'), editNickInput: $('#editNickInput'),
    editAvatarList: $('#editAvatarList'), avatarSave: $('#avatarSave'),
    hatList: $('#hatList'), hatNote: $('#hatNote'),
    outfitList: $('#outfitList'), outfitNote: $('#outfitNote'),
    ticketNick: $('#ticketNick'), ticketAvatar: $('#ticketAvatar'), ticketNote: $('#ticketNote'),
    nickNote: $('#nickNote'), avatarNote: $('#avatarNote'),
    nickLockTag: $('#nickLockTag'), avatarLockTag: $('#avatarLockTag'),
    avatarShopBtn: $('#avatarShopBtn'),
    celebrate: $('#celebrate'), celebrateClose: $('#celebrateClose'),
    avatarTitle: $('#avatarTitle'),
    questBadge: $('#questBadge'), questCount: $('#questCount'), questMax: $('#questMax'), questBadgeIcon: $('#questBadgeIcon'),
    // 🥖 빵 효과 남은 시간 (상단 HUD)
    buffChip: $('#buffChip'), buffSpeed: $('#buffSpeed'), buffSpeedTime: $('#buffSpeedTime'),
    buffBite: $('#buffBite'), buffBiteTime: $('#buffBiteTime'),
    // 🥖 바게트 · 🥐 소금빵 고르기
    questBreadPick: $('#questBreadPick'), questBake: $('#questBake'), questBakeSalt: $('#questBakeSalt'),
    questBreadNote: $('#questBreadNote'),
    signModal: $('#signModal'), signTitle: $('#signTitle'), signText: $('#signText'),
    signNote: $('#signNote'), signClose: $('#signClose'), signCancel: $('#signCancel'), signClaim: $('#signClaim'),
    questModal: $('#questModal'), questTitle: $('#questTitle'), questText: $('#questText'),
    questClose: $('#questClose'), questAccept: $('#questAccept'), questLater: $('#questLater'),
    questProgress: $('#questProgress'), questProgressText: $('#questProgressText'), questBar: $('#questBar'),
    bakerPortrait: $('#bakerPortrait'),
    coinCount: $('#coinCount'), coinChip: $('#coinChip'), fishHudCount: $('#fishHudCount'),
    btnFish: $('#btnFish'), furnishBtn: $('#furnishBtn'),
    bookTabItems: $('#bookTabItems'), bookTabFish: $('#bookTabFish'),
    bookProgressItems: $('#bookProgressItems'), bookProgressFish: $('#bookProgressFish'),
    fishGrid: $('#fishGrid'), bookFishCount: $('#bookFishCount'), bookFishHint: $('#bookFishHint'),
    bookFishMax: $('#bookFishMax'),
    shopModal: $('#shopModal'), shopClose: $('#shopClose'), shopCoins: $('#shopCoins'),
    walletModal: $('#walletModal'), walletClose: $('#walletClose'), walletCoins: $('#walletCoins'),
    walletBuyList: $('#walletBuyList'), walletPriceTable: $('#walletPriceTable'), walletHot: $('#walletHot'),
    shopTabSell: $('#shopTabSell'), shopTabBuy: $('#shopTabBuy'),
    shopSellPane: $('#shopSellPane'), shopBuyPane: $('#shopBuyPane'),
    sellList: $('#sellList'), priceTable: $('#priceTable'), sellAllBtn: $('#sellAllBtn'), buyList: $('#buyList'),
    shopCats: $('#shopCats'), buyCatNote: $('#buyCatNote'),
    // 📋 잡화점 오늘의 가격표 접기
    priceToggle: $('#priceToggle'), priceTableWrap: $('#priceTableWrap'),
    // 🪑 공방 가구점
    workshopModal: $('#workshopModal'), workshopClose: $('#workshopClose'),
    workshopCoins: $('#workshopCoins'), workshopCats: $('#workshopCats'),
    workshopCatNote: $('#workshopCatNote'), workshopList: $('#workshopList'),
    workshopUpgrade: $('#workshopUpgrade'), upgradeCard: $('#upgradeCard'),
    catModal: $('#catModal'), catClose: $('#catClose'), catPet: $('#catPet'), catFeed: $('#catFeed'),
    catHearts: $('#catHearts'), catLoveText: $('#catLoveText'), catNote: $('#catNote'), catArt: $('#catArt'),
    seedModal: $('#seedModal'), seedClose: $('#seedClose'), seedList: $('#seedList'), seedNote: $('#seedNote'),
    seedTitle: $('#seedTitle'),
    cookModal: $('#cookModal'), cookClose: $('#cookClose'), cookList: $('#cookList'), cookNote: $('#cookNote'),
    cookStatus: $('#cookStatus'), cookStatusText: $('#cookStatusText'), cookBar: $('#cookBar'),
    bagSparkle: $('#bagSparkle'),
    furnishModal: $('#furnishModal'), furnishClose: $('#furnishClose'),
    // 🧱 벽지·바닥재
    decorBtn: $('#decorBtn'), decorModal: $('#decorModal'), decorClose: $('#decorClose'),
    decorTabWall: $('#decorTabWall'), decorTabFloor: $('#decorTabFloor'),
    decorList: $('#decorList'), decorNote: $('#decorNote'),
    ownList: $('#ownList'), placedList: $('#placedList'), hotNote: $('#hotNote'),
    placeBanner: $('#placeBanner'), placeBannerName: $('#placeBannerName'),
    placeRotate: $('#placeRotate'), placeCancel: $('#placeCancel'),
    btnMap: $('#btnMap'), mapModal: $('#mapModal'), mapClose: $('#mapClose'),
    mapWhere: $('#mapWhere'), mapCanvas: $('#mapCanvas'),
    mailboxModal: $('#mailboxModal'), mailboxClose: $('#mailboxClose'), mailboxTitle: $('#mailboxTitle'),
    mailboxSub: $('#mailboxSub'), mailForm: $('#mailForm'), mailText: $('#mailText'),
    mailSend: $('#mailSend'), mailCount: $('#mailCount'), mailList: $('#mailList'),
    mailTotal: $('#mailTotal'), mailClear: $('#mailClear'),
    mafiaHud: $('#mafiaHud'), mfPhase: $('#mfPhase'), mfTimer: $('#mfTimer'), mfRound: $('#mfRound'),
    // ♠️ 홀덤펍
    holdemHud: $('#holdemHud'), hdStreet: $('#hdStreet'), hdTimer: $('#hdTimer'), hdPot: $('#hdPot'),
    hdRules: $('#hdRules'), hdFoldBtn: $('#hdFold'), hdOpen: $('#hdOpen'), hdSeats: $('#hdSeats'),
    hdBoardCards: $('#hdBoardCards'), hdResult: $('#hdResult'),
    hdMyCards: $('#hdMyCards'), hdMyHand: $('#hdMyHand'), hdMyStack: $('#hdMyStack'),
    hdRaiseRow: $('#hdRaiseRow'), hdRaiseRange: $('#hdRaiseRange'), hdRaiseVal: $('#hdRaiseVal'),
    hdRaiseMinus: $('#hdRaiseMinus'), hdRaisePlus: $('#hdRaisePlus'),
    hdActions: $('#hdActions'), hdLobby: $('#hdLobby'),
    holdemBuyinModal: $('#holdemBuyinModal'), hdBuyinClose: $('#hdBuyinClose'),
    hdBuyinCoins: $('#hdBuyinCoins'), hdBuyinList: $('#hdBuyinList'), hdFreeChipNote: $('#hdFreeChipNote'),
    holdemRulesModal: $('#holdemRulesModal'), hdRulesClose: $('#hdRulesClose'), hdRulesOk: $('#hdRulesOk'),
    mfRole: $('#mfRole'), mfFold: $('#mfFold'), mfNote: $('#mfNote'), mfPlayers: $('#mfPlayers'),
    mfCount: $('#mfCount'), mfRules: $('#mfRules'),
    mafiaRulesModal: $('#mafiaRulesModal'), mafiaRulesClose: $('#mafiaRulesClose'), mafiaRulesOk: $('#mafiaRulesOk'),
    mfActions: $('#mfActions'), mfReady: $('#mfReady'), mfAdvance: $('#mfAdvance'),
    mfSkip: $('#mfSkip'), mfQuest: $('#mfQuest'), app: $('#app'),
    mfStartModal: $('#mfStartModal'), mfStartTitle: $('#mfStartTitle'), mfStartRoster: $('#mfStartRoster'),
    mfStartRole: $('#mfStartRole'), mfStartOk: $('#mfStartOk'), mfStartClose: $('#mfStartClose'),
    // 📢 업데이트 소식 (새 버전으로 처음 들어오면 1회 알림창)
    updateModal: $('#updateModal'), updateClose: $('#updateClose'), updateOk: $('#updateOk'),
    updateList: $('#updateList'), updateVersion: $('#updateVersion'), updateTitle: $('#updateTitle'),
    updateBtn: $('#updateBtn'),
    // 📦 집 안 보관함 상자
    boxModal: $('#boxModal'), boxClose: $('#boxClose'),
    boxBagList: $('#boxBagList'), boxStoreList: $('#boxStoreList'),
    boxBagTotal: $('#boxBagTotal'), boxStoreTotal: $('#boxStoreTotal'),
    boxBagEmpty: $('#boxBagEmpty'), boxStoreEmpty: $('#boxStoreEmpty'),
    boxOver: $('#boxOver'), boxTip: $('#boxTip'),
    // 🎁 이웃 선물
    giftModal: $('#giftModal'), giftClose: $('#giftClose'), giftTo: $('#giftTo'),
    giftCoins: $('#giftCoins'), giftCoinRow: $('#giftCoinRow'), giftList: $('#giftList'),
    giftBar: $('#giftBar'), giftPickName: $('#giftPickName'), giftQty: $('#giftQty'),
    giftMinus: $('#giftMinus'), giftPlus: $('#giftPlus'), giftSend: $('#giftSend'),
    giftNote: $('#giftNote'), giftNear: $('#giftNear'), giftNearName: $('#giftNearName'),
    // 🐾 분양소 · 배고픈 반려동물 밥 주기
    petFeedNear: $('#petFeedNear'), petFeedNearName: $('#petFeedNearName'),
    shelterModal: $('#shelterModal'), shelterClose: $('#shelterClose'), shelterCoins: $('#shelterCoins'),
    shelterPetCount: $('#shelterPetCount'), shelterPetMax: $('#shelterPetMax'),
    shelterTabAdopt: $('#shelterTabAdopt'), shelterTabFood: $('#shelterTabFood'), shelterTabMine: $('#shelterTabMine'),
    shelterAdoptPane: $('#shelterAdoptPane'), shelterFoodPane: $('#shelterFoodPane'), shelterMinePane: $('#shelterMinePane'),
    shelterCats: $('#shelterCats'), shelterName: $('#shelterName'), shelterNameNote: $('#shelterNameNote'),
    shelterAdoptList: $('#shelterAdoptList'), shelterFoodList: $('#shelterFoodList'), shelterFoodNote: $('#shelterFoodNote'),
    shelterMineList: $('#shelterMineList'), shelterMineEmpty: $('#shelterMineEmpty'),
    petRenameBtn: $('#petRenameBtn'), petFeedNow: $('#petFeedNow'), petNameModal: $('#petNameModal'), petNameInput: $('#petNameInput'),
    petNameSave: $('#petNameSave'), petNameClose: $('#petNameClose'), petNameNote: $('#petNameNote'), petNameTitle: $('#petNameTitle'),
    petList: $('#petList'), petNote: $('#petNote'),
    // 💇 동네 미용실 — 머리 모양 15종 · 머리색 10색
    salonModal: $('#salonModal'), salonClose: $('#salonClose'), salonPreview: $('#salonPreview'),
    salonStyleName: $('#salonStyleName'), salonStyleList: $('#salonStyleList'),
    salonColorList: $('#salonColorList'), salonNote: $('#salonNote'), salonCoins: $('#salonCoins'),
    salonReset: $('#salonReset'), salonDone: $('#salonDone'),
    // 🥃 바닷가 재즈바 「로우 타이드」 — 칵테일·음료와 마스터 대화
    jazzModal: $('#jazzModal'), jazzClose: $('#jazzClose'), jazzDrinks: $('#jazzDrinks'),
    jazzCoins: $('#jazzCoins'), jazzNote: $('#jazzNote'),
    jazzClose2: $('#jazzClose2'),
    // 📋 우물 옆 마을 안내원 · 일일 의뢰
    dailyModal: $('#dailyModal'), dailyClose: $('#dailyClose'), dailyArt: $('#dailyArt'),
    dailyDate: $('#dailyDate'), dailyTitleText: $('#dailyTitleText'), dailyDesc: $('#dailyDesc'),
    dailyItemLabel: $('#dailyItemLabel'), dailyProgressText: $('#dailyProgressText'), dailyBar: $('#dailyBar'),
    dailyReward: $('#dailyReward'), dailyAccept: $('#dailyAccept'), dailyClaim: $('#dailyClaim'),
    dailyNote: $('#dailyNote'),
    // 🏷️ 누적 기록 · 칭호 (농사·낚시·제빵·게임)
    btnTitle: $('#btnTitle'), titleModal: $('#titleModal'), titleClose: $('#titleClose'),
    titleFarmCount: $('#titleFarmCount'), titleFishCount: $('#titleFishCount'),
    titleBakeCount: $('#titleBakeCount'), titleGameCount: $('#titleGameCount'),
    titleHoldemCount: $('#titleHoldemCount'),
    titleList: $('#titleList'), titleNote: $('#titleNote')
  };

  const ctx = dom.canvas.getContext('2d');  const FONT_STACK = getComputedStyle(document.body).fontFamily;
  const FONT_11 = '700 11px ' + FONT_STACK;
  const FONT_115 = '600 11.5px ' + FONT_STACK;
  const FONT_11B = '800 11px ' + FONT_STACK;
  // 🏷️ 이름표 옆 칭호 배지 글씨 — 이름표보다 한 단계 작게
  const TITLE_FONT = '800 9.5px ' + FONT_STACK;

  /* ------------------------------------------------------------------ 상태 */
  // 🥖 저장된 빵 효과 시각을 안전하게 다듬습니다 — 과거·이상한 값은 버리고, 아무리 커도 10분을 넘지 않게.
  function clampBuffUntil(v) {
    const n = Number(v);
    if (!isFinite(n) || n <= 0) return 0;
    const now = Date.now();
    if (n <= now) return 0;
    return Math.min(n, now + BREAD_BUFF_MS);
  }

  /* ---- 🏷️ 칭호 목록 ---- */
  // 농사·낚시·제빵·게임에서 실제로 해 낸 횟수가 기준에 닿으면 열립니다.
  // 기준을 바꿀 때는 여기 숫자만 고치면 화면·안내·이름표가 모두 따라갑니다.
  // kind별 기록 키·이름·단위·이름표 배지 색을 한 곳에 모아 두었습니다.
  const TITLE_KINDS = {
    farm: { key: 'farmCount', icon: '🌱', name: '농사', unit: '번 심기', short: '번', badge: '#3f7338', bar: 'linear-gradient(90deg, #9dcb7e, #6fae5b)' },
    fish: { key: 'fishCount', icon: '🎣', name: '낚시', unit: '마리 낚음', short: '마리', badge: '#2f6b8e', bar: 'linear-gradient(90deg, #9cd0e4, #5aa4c6)' },
    bake: { key: 'bakeCount', icon: '🥖', name: '제빵', unit: '번 구움', short: '번', badge: '#a4652a', bar: 'linear-gradient(90deg, #f0c58b, #cf8f45)' },
    game: { key: 'gameCount', icon: '🎮', name: '게임', unit: '판 마침', short: '판', badge: '#5c4a9c', bar: 'linear-gradient(90deg, #c0b6ea, #8b7ad6)' },
    holdem: { key: 'holdemCount', icon: '♠️', name: '홀덤', unit: '판 마침', short: '판', badge: '#8a5a1e', bar: 'linear-gradient(90deg, #e3c489, #b8862f)' }
  };
  const TITLE_KIND_ORDER = ['farm', 'fish', 'bake', 'game', 'holdem'];
  const TITLES = [
    { id: 'farm_30',   kind: 'farm', need: 30,   emoji: '🌱', name: '새싹 농부' },
    { id: 'farm_100',  kind: 'farm', need: 100,  emoji: '🌾', name: '성실한 농부' },
    { id: 'farm_300',  kind: 'farm', need: 300,  emoji: '🚜', name: '황금손 농부' },
    { id: 'farm_500',  kind: 'farm', need: 500,  emoji: '👑', name: '전설의 농부' },
    { id: 'fish_30',   kind: 'fish', need: 30,   emoji: '🪱', name: '초보 낚시꾼' },
    { id: 'fish_100',  kind: 'fish', need: 100,  emoji: '🎣', name: '강태공' },
    { id: 'fish_300',  kind: 'fish', need: 300,  emoji: '🐟', name: '월척 장인' },
    { id: 'fish_500',  kind: 'fish', need: 500,  emoji: '🐋', name: '전설의 낚시왕' },
    { id: 'bake_10',   kind: 'bake', need: 10,   emoji: '🥐', name: '꼬마 제빵사' },
    { id: 'bake_30',   kind: 'bake', need: 30,   emoji: '🥖', name: '동네 빵집 주인' },
    { id: 'bake_70',   kind: 'bake', need: 70,   emoji: '🧑‍🍳', name: '황금 오븐 장인' },
    { id: 'bake_150',  kind: 'bake', need: 150,  emoji: '👑', name: '전설의 파티시에' },
    { id: 'game_10',   kind: 'game', need: 10,   emoji: '🎲', name: '동네 게임 루키' },
    { id: 'game_30',   kind: 'game', need: 30,   emoji: '🃏', name: '승부사' },
    { id: 'game_60',   kind: 'game', need: 60,   emoji: '🏆', name: '마을 게임 고수' },
    { id: 'game_100',  kind: 'game', need: 100,  emoji: '👑', name: '전설의 올라운더' },
    { id: 'holdem_30',   kind: 'holdem', need: 30,   emoji: '🂡', name: '홀덤 루키' },
    { id: 'holdem_100',  kind: 'holdem', need: 100,  emoji: '♠️', name: '포커 페이스' },
    { id: 'holdem_500',  kind: 'holdem', need: 500,  emoji: '💎', name: '하이롤러' },
    { id: 'holdem_1000', kind: 'holdem', need: 1000, emoji: '👑', name: '전설의 타짜' }
  ];
  const TITLE_BY_ID = {};
  TITLES.forEach(function (t) { TITLE_BY_ID[t.id] = t; });
  const TITLE_IDS = TITLES.map(function (t) { return t.id; });

  const S = {
    joined: false,
    nickname: typeof save.nickname === 'string' ? save.nickname : '',
    avatar: Number.isInteger(save.avatar) ? Math.max(0, Math.min(window.AVATARS.length - 1, save.avatar)) : 0,
    // 💇 미용실에서 고른 머리 모양·색. 빈 값('')이면 아바타의 기본 머리 그대로입니다.
    hair: (typeof save.hair === 'string' && HAIR_STYLE_BY_ID[save.hair]) ? save.hair : '',
    hairColor: (typeof save.hairColor === 'string' && HAIR_COLOR_BY_ID[save.hairColor]) ? save.hairColor : '',
    collection: new Set(Array.isArray(save.collection) ? save.collection : []),
    wheatCount: Number.isFinite(save.wheatCount) ? save.wheatCount : 0,
    // 🌾 밀·채집물·나무 과일이 '다시 자라는 시각'(이 기기 시계 기준 ms). 서버가 진짜입니다.
    // 예전 판은 wheat·gather·fruit 마다 수확 시각을 따로 저장했으므로 그 값을 옮겨 담습니다.
    regen: (function () {
      const now = Date.now();
      const out = {};
      const kept = (save.regen && typeof save.regen === 'object') ? save.regen : null;
      if (kept) {
        Object.keys(kept).forEach(function (id) {
          const until = Number(kept[id]);
          if (isFinite(until) && until > 0) out[id] = Math.min(until, now + 60 * 1000);
        });
      }
      ['wheat', 'gather', 'fruit'].forEach(function (key) {
        const m = save[key];
        if (!m || typeof m !== 'object') return;
        Object.keys(m).forEach(function (id) {
          if (out[id]) return;
          const at = Number(m[id]);
          if (!isFinite(at) || at <= 0) return;
          out[id] = Math.min(now + 60 * 1000, at + 60 * 1000);
        });
      });
      return out;
    })(),
    quest: save.quest === 'active' || save.quest === 'done' ? save.quest : 'none',
    // 산 모자(영구 보유)와 지금 쓰고 있는 모자. hats.js에 없는 id는 버립니다.
    hats: new Set((Array.isArray(save.hats) ? save.hats : []).filter(function (id) {
      return typeof id === 'string' && !!HAT_BY_ID[id];
    })),
    hat: typeof save.hat === 'string' ? save.hat : '',
    // 👕 산 의상(영구 보유)과 지금 입고 있는 의상. avatars.js에 없는 id는 버립니다.
    outfits: new Set((Array.isArray(save.ownedOutfits) ? save.ownedOutfits : []).filter(function (id) {
      return typeof id === 'string' && !!OUTFIT_BY_ID[id];
    })),
    outfit: typeof save.outfit === 'string' ? save.outfit : '',
    claims: {},
    selfId: null,
    connected: false,
    offline: false,
    connecting: false,
    superseded: false,   // 같은 사람이 다른 곳에서 다시 접속해 이 창의 연결을 비켜 준 상태
    tries: 0,
    playerCount: 1,
    sound: save.sound !== false,
    celebrating: false,
    bookOpen: false,
    avatarOpen: false,
    signOpen: false,
    questOpen: false,
    shopOpen: false,
    bagOpen: false,
    walletOpen: false,
    furnishOpen: false,
    workshopOpen: false,
    decorOpen: false,
    mapOpen: false,
    catOpen: false,
    seedOpen: false,
    cookOpen: false,
    // 집 앞 우편함 — houseId -> [{ id, from, text, at, read }]
    mailboxes: {},
    mailOpen: false,
    mailHouse: '',
    // 🍳 요리를 먹은 뒤 반짝이가 떠다니는 마지막 시각(ms) — 5분이 지나면 저절로 끝납니다
    sparkleUntil: Number.isFinite(save.sparkleUntil) ? Math.max(0, Number(save.sparkleUntil)) : 0,
    // 🥖 빵을 먹은 뒤 효과가 끝나는 시각(ms) — 새로고침해도 남은 시간이 이어집니다.
    //   저장된 시각이 지나 있거나 시계가 이상하면 버립니다(최대 10분).
    buffSpeedUntil: clampBuffUntil(save.buffSpeedUntil),
    buffBiteUntil: clampBuffUntil(save.buffBiteUntil),
    // ⏱️ 조리 중인 음식 — { recipeId, readyAt }. 예전 저장에는 없으므로 없으면 null.
    // 저장된 시각이 지났으면 첫 프레임에서 바로 완성되고, 시계가 이상하면 요리 시간만큼으로 묶어 둡니다.
    cooking: (function () {
      const c = save.cooking;
      if (!c || typeof c !== 'object') return null;
      const id = typeof c.recipeId === 'string' ? c.recipeId : '';
      const readyAt = Number(c.readyAt);
      const r = COOK_RECIPES.filter(function (x) { return x.dish === id; })[0];
      if (!r || !isFinite(readyAt) || readyAt <= 0) return null;
      const ms = Math.max(1000, Number(r.ms) || COOK_DEFAULT_MS);
      return { recipeId: id, readyAt: Math.min(readyAt, Date.now() + ms) };
    })(),
    coins: Number.isFinite(save.coins) ? Math.max(0, Math.floor(save.coins)) : 0,
    inv: (save.inv && typeof save.inv === 'object') ? save.inv : {},
    fishBag: (save.fishBag && typeof save.fishBag === 'object') ? save.fishBag : {},
    fishDex: new Set(Array.isArray(save.fishDex) ? save.fishDex : []),
    rod: !!save.rod,
    hoe: !!save.hoe,
    // 🐱 우물가 고양이 호감도(츄르를 먹인 횟수)와 고양이 모자 지급 여부
    catLove: Number.isFinite(save.catLove) ? Math.max(0, Math.min(CAT_FEED_MAX, Math.floor(save.catLove))) : 0,
    catHatGiven: !!save.catHatGiven,
    // 🌱 텃밭 상태 — 서버(VillageRoom SQLite)가 진짜이고, 화면은 이걸 그립니다
    farm: (save.farm && typeof save.farm === 'object') ? save.farm : {},
    // 🏷️ 누적 기록 — 밭에서 실제로 수확한 횟수·물고기를 실제로 낚아 올린 횟수·빵을 구운 횟수·게임을 마친 판 수
    //    (마지막 '게임 기록'은 아래에서 예전 마피아·술래잡기 횟수를 이어받습니다)
    farmCount: Number.isFinite(save.farmCount) ? Math.max(0, Math.floor(save.farmCount)) : 0,
    fishCount: Number.isFinite(save.fishCount) ? Math.max(0, Math.floor(save.fishCount)) : 0,
    bakeCount: Number.isFinite(save.bakeCount) ? Math.max(0, Math.floor(save.bakeCount)) : 0,
    gameCount: Number.isFinite(save.gameCount) ? Math.max(0, Math.floor(save.gameCount)) : 0,
    holdemCount: Number.isFinite(save.holdemCount) ? Math.max(0, Math.floor(save.holdemCount)) : 0,
    // ♠️ 이미 세어 둔 홀덤 판 열쇠 — 같은 판을 새로고침해 다시 세지 않게
    holdemHand: typeof save.holdemHand === 'string' ? save.holdemHand : '',
    title: (typeof save.title === 'string' && TITLE_BY_ID[save.title]) ? save.title : '',
    titleOpen: false,
    shopCat: typeof save.shopCat === 'string' ? save.shopCat : 'tool',
    gather: (save.gather && typeof save.gather === 'object') ? save.gather : {},
    // 🍊 나무 과일 — 나무 id별로 마지막으로 딴 시각(60초 뒤 다시 열림)
    fruit: (save.fruit && typeof save.fruit === 'object') ? save.fruit : {},
    owned: (save.owned && typeof save.owned === 'object') ? save.owned : {},
    placed: (save.placed && typeof save.placed === 'object') ? save.placed : {},
    // 🧱 산 벽지·바닥재(영구 보유)와 집별로 지금 적용한 상태(서버가 진짜)
    wallOwned: new Set((Array.isArray(save.wallOwned) ? save.wallOwned : []).filter(function (id) {
      return typeof id === 'string' && !!WALL_BY_ID[id] && !WALL_BY_ID[id].free;
    })),
    floorOwned: new Set((Array.isArray(save.floorOwned) ? save.floorOwned : []).filter(function (id) {
      return typeof id === 'string' && !!FLOOR_BY_ID[id] && !FLOOR_BY_ID[id].free;
    })),
    decor: (save.decor && typeof save.decor === 'object') ? save.decor : {},
    // 📦 보관함 상자 — houseId -> { items: {id: n}, fish: {id: n} } (가방과 마찬가지로 이 기기에 남습니다)
    box: (save.box && typeof save.box === 'object') ? save.box : {},
    // 책장·화분을 가구로 옮긴 집 목록(집마다 1회)
    furnMigrated: Array.isArray(save.furnMigrated) ? save.furnMigrated : [],
    // 상점에서 산 변경권. 처음 쓰는 저장 데이터에는 없으므로 0장으로 채웁니다.
    tickets: {
      nick: (save.tickets && Number.isFinite(save.tickets.nick)) ? Math.max(0, Math.floor(save.tickets.nick)) : 0,
      avatar: (save.tickets && Number.isFinite(save.tickets.avatar)) ? Math.max(0, Math.floor(save.tickets.avatar)) : 0
    },
    // 🏡 집 업그레이드 단계 — 집별 1·2·3층. 서버(VillageRoom)가 진짜이고 여기는 화면용 사본입니다.
    levels: (save.levels && typeof save.levels === 'object') ? save.levels : {},
    ownedHouse: (typeof save.ownedHouse === 'string' && HOUSE_IDS.indexOf(save.ownedHouse) !== -1) ? save.ownedHouse : '',
    nickHistory: cleanNickHistory(save.nickHistory),
    // 🕵️ 마피아 퀘스트 — 끝까지 마친 판 수와 모자 지급 여부
    mafiaGames: Number.isFinite(save.mafiaGamesPlayed) ? Math.max(0, Math.floor(save.mafiaGamesPlayed))
      : (Number.isFinite(save.mafiaGames) ? Math.max(0, Math.floor(save.mafiaGames)) : 0),
    mafiaHatGiven: !!save.mafiaHatGiven,
    // 🏃 바통터치 술래잡이 — 90초 정상 종료까지 참가한 횟수
    tagPlays: Number.isFinite(save.tagPlays) ? Math.max(0, Math.floor(save.tagPlays)) : 0,
    // ♠️ 홀덤펍 — 테이블에 맡긴 칩과 무료 칩 받은 날
    holdemStack: Number.isFinite(save.holdemStack) ? Math.max(0, Math.floor(save.holdemStack)) : 0,
    freeChipDay: Number.isFinite(save.freeChipDay) ? Math.max(0, Math.floor(save.freeChipDay)) : 0,
    // 🐾 분양받은 반려동물 — [{sp, c, n}] · 지금 데리고 다니는 인덱스 · 마지막 밥 준 시각 · 먹이 개수
    pets: (function () {
      const out = [];
      (Array.isArray(save.pets) ? save.pets : []).forEach(function (p) {
        if (!p || typeof p !== 'object') return;
        const spDef = PET_SPECIES.filter(function (s) { return s.id === p.sp; })[0];
        if (!spDef) return;
        const cDef = spDef.colors.filter(function (c) { return c.id === p.c; })[0];
        if (!cDef) return;
        if (out.some(function (o) { return o.sp === p.sp && o.c === p.c; })) return;
        const nm = (typeof p.n === 'string' ? p.n.trim() : '').slice(0, 8);
        out.push({ sp: p.sp, c: p.c, n: nm || cDef.nick || cDef.name,
          bond: Math.max(0, Math.min(100, Math.round(Number(p.bond) || 0))) });
      });
      return out.slice(0, PET_MAX);
    })(),
    petIdx: Number.isFinite(save.petIdx) ? Math.max(0, Math.min(PET_MAX - 1, Math.floor(save.petIdx))) : 0,
    petFedAt: Number.isFinite(save.petFedAt) ? Math.max(0, Number(save.petFedAt)) : 0,
    petFood: (function () {
      const src = (save.petFood && typeof save.petFood === 'object') ? save.petFood : {};
      const out = {};
      PET_SPECIES.forEach(function (s) {
        const n = Math.floor(Number(src[s.id]) || 0);
        if (n > 0) out[s.id] = n;
      });
      return out;
    })(),
    // 📋 오늘의 의뢰 상태 — { date: 'YYYY-MM-DD', accepted, done }
    daily: (save.daily && typeof save.daily === 'object' && typeof save.daily.date === 'string') ? save.daily : null
  };

  // 저장된 칭호가 지금 기록으로는 열리지 않는 것(저장 데이터 편집 등)이면 달지 않은 것으로 정리합니다.
  if (S.title && !titleUnlocked(S.title)) S.title = '';
  // 🎮 게임 기록이 생기기 전에 저장한 분은 그때까지의 마피아·술래잡기 판 수를 이어받습니다
  if (!Number.isFinite(save.gameCount)) {
    S.gameCount = (S.mafiaGames || 0) + (S.tagPlays || 0);
  }

  /* ------------------------------------------------------------------ 가구 회전 */
  // rot 0~3 — 0은 기본(뒤쪽에 머리판·등받이), 1은 오른쪽, 2는 앞쪽, 3은 왼쪽.
  // 90도·270도(rot 1·3)로 돌리면 2×1칸 가구가 1×2칸으로 서므로 차지 칸이 바뀝니다.
  function furnRot(v) {
    const n = Math.round(Number(v));
    return isFinite(n) ? ((n % 4) + 4) % 4 : 0;
  }

  function furnSpan(id, rot) {
    const def = FURN[id];
    if (!def) return { w: 0, h: 0 };
    return furnRot(rot) % 2 ? { w: def.h, h: def.w } : { w: def.w, h: def.h };
  }

  function furnSize(f) { return furnSpan(f && f.id, f && f.rot); }

  // 예전 저장 데이터의 가구에는 rot이 없습니다 — 0으로 채워 새 형식에 맞춥니다.
  // 침대가 2×1에서 2×2로 커진 뒤처럼 돌린 모양이 방 밖으로 넘치면 방 안쪽으로 밀어 넣습니다.
  const HOUSE_ROOM = { w: 14, h: 10, wall: 3 };
  function normalizePlaced(list) {
    const out = [];
    (Array.isArray(list) ? list : []).forEach(function (f) {
      if (!f || typeof f !== 'object' || !FURN[f.id]) return;
      const x = Math.round(Number(f.x)), y = Math.round(Number(f.y));
      if (!isFinite(x) || !isFinite(y)) return;
      const rot = furnRot(f.rot);
      const span = furnSpan(f.id, rot);
      out.push({
        id: f.id,
        x: Math.max(0, Math.min(x, HOUSE_ROOM.w - span.w)),
        y: Math.max(HOUSE_ROOM.wall, Math.min(y, HOUSE_ROOM.h - span.h)),
        rot: rot
      });
    });
    return out;
  }

  Object.keys(S.placed).forEach(function (h) { S.placed[h] = normalizePlaced(S.placed[h]); });

  /* ---- 집마다 책장·화분을 가구로 한 번만 넣어 주기 ---- */
  // 예전엔 집 벽에 고정돼 있던 책장·화분을 가구 목록으로 옮깁니다(집마다 1회).
  // 서버도 같은 일을 하므로, 연결되면 서버가 보낸 목록이 우선입니다(혼자 모드에서도 똑같이 보이도록 여기서도).
  const DEFAULT_HOUSE_FURN = [{ id: 'bookshelf', x: 1, y: 3, rot: 0 }, { id: 'plant', x: 12, y: 3, rot: 0 }];

  function freeSpotFor(list, id, rot, pref) {
    const def = FURN[id];
    if (!def) return null;
    const r = furnRot(rot);
    const w = r % 2 ? def.h : def.w;
    const h = r % 2 ? def.w : def.h;
    const occ = new Set();
    list.forEach(function (it) {
      const d = FURN[it.id];
      if (!d) return;
      const ir = furnRot(it.rot);
      const iw = ir % 2 ? d.h : d.w;
      const ih = ir % 2 ? d.w : d.h;
      for (let dy = 0; dy < ih; dy++) for (let dx = 0; dx < iw; dx++) occ.add((it.y + dy) * HOUSE_ROOM.w + (it.x + dx));
    });
    const ax = pref ? pref.x : HOUSE_ROOM.w / 2 - 0.5;
    const ay = pref ? pref.y : 6;
    const spots = [];
    for (let y = HOUSE_ROOM.wall; y + h <= HOUSE_ROOM.h; y++) {
      for (let x = 0; x + w <= HOUSE_ROOM.w; x++) {
        let ok = true;
        for (let dy = 0; dy < h && ok; dy++) {
          for (let dx = 0; dx < w && ok; dx++) if (occ.has((y + dy) * HOUSE_ROOM.w + (x + dx))) ok = false;
        }
        if (ok) spots.push({ x: x, y: y, d: Math.hypot(x - ax, y - ay) });
      }
    }
    spots.sort(function (a, b) { return a.d - b.d; });
    return spots.length ? { x: spots[0].x, y: spots[0].y } : null;
  }

  function ensureDefaultHouseFurniture() {
    const done = Array.isArray(S.furnMigrated) ? S.furnMigrated : [];
    let changed = false;
    HOUSE_IDS.forEach(function (h) {
      if (done.indexOf(h) !== -1) return;
      done.push(h);
      changed = true;
      const list = Array.isArray(S.placed[h]) ? S.placed[h].slice() : [];
      DEFAULT_HOUSE_FURN.forEach(function (d) {
        if (list.some(function (it) { return it.id === d.id; })) return;
        const spot = freeSpotFor(list, d.id, d.rot, { x: d.x, y: d.y });
        if (!spot) return;
        list.push({ id: d.id, x: spot.x, y: spot.y, rot: d.rot });
      });
      S.placed[h] = list;
    });
    if (changed) {
      S.furnMigrated = done;
      persist();
      sendOwnDefaults();
    }
  }

  // 내 집 목록을 서버에 올립니다(집 주인일 때만 서버가 받아 줍니다)
  function sendOwnDefaults() {
    const mine = myHouse();
    if (mine && net.send && S.connected) sendFurniture(mine);
  }

  // 가진 적 없는 모자를 쓰고 있었다면 벗깁니다. (저장 데이터가 지워졌거나 다른 기기에서 들어온 경우)
  if (!S.hats.has(S.hat)) S.hat = '';
  // 의상도 같아요 — 가지고 있지 않은 옷을 입고 있었으면 기본 복장으로 돌립니다.
  if (!S.outfits.has(S.outfit)) S.outfit = '';

  // 예전 세이브의 따로 세던 바게트(save.baguettes)는 가방 아이템 S.inv.baguette로 옮깁니다.
  // 옮긴 뒤에는 save.baguettes를 0으로 정리해 다시 세지 않습니다.
  let movedBaguettes = 0;
  if (Number.isFinite(save.baguettes) && save.baguettes > 0) {
    movedBaguettes = Math.max(0, Math.floor(save.baguettes));
    S.inv[BAGUETTE.id] = gatherCount(BAGUETTE.id) + movedBaguettes;
  }
  save.baguettes = 0;
  if (movedBaguettes > 0) persist();

  let sceneId = 'outside';
  // 장면이 바뀔 때 BGM 세기를 맞춰 줍니다 (sfx가 정의된 뒤 연결됩니다)
  let bgmSceneHook = null;
  let scene = SCENES.outside;
  let SOLID = null;

  const self = {
    id: 'me',
    nickname: S.nickname,
    avatar: S.avatar,
    hair: S.hair,
    hairColor: S.hairColor,
    hat: S.hat,
    outfit: S.outfit,
    // 🏷️ 지금 달고 있는 칭호 — 내 이름표 옆에 배지로 붙습니다
    title: S.title,
    x: scene.spawn.x * TILE,
    y: scene.spawn.y * TILE,
    dir: 'down',
    moving: false,
    animT: 0,
    bubble: null,
    sparkleUntil: S.sparkleUntil,
    // 🪑 앉기('sit')·눕기('lie') 자세. poseKey는 자리(가구·벤치)를 가리키는 열쇠입니다.
    pose: '',
    poseKey: '',
    poseFlip: false
  };

  const players = new Map();      // id -> player (다른 사람들)
  const hiddenItems = new Set();  // 서버 기준 지금 마을에서 사라진 물건
  let nearItem = null;            // 지금 가까이 있는 물건
  let interaction = null;         // 지금 할 수 있는 행동 (줍기/들어가기/수확/표지판/대화/나가기)
  let pendingSign = null;         // 표지판까지 걸어가면 열어 줄 표지판
  let pendingMail = null;         // 우편함까지 걸어가면 열어 줄 우편함
  let catWalk = false;            // 고양이까지 걸어가면 고양이 창을 열어 줍니다

  const items = ITEMS.map(function (def, i) {
    return { def: def, x: def.x * TILE, y: def.y * TILE, phase: i * 1.73 };
  });

  let wheatPlots = [];
  function refreshWheatPlots() {
    wheatPlots = scene.objects.filter(function (o) { return o.kind === 'wheat'; });
  }
  refreshWheatPlots();

  let gatherPlots = [];
  function refreshGatherPlots() {
    gatherPlots = scene.objects.filter(function (o) { return o.kind === 'gather'; });
  }
  refreshGatherPlots();

  // 🍊 열매 맺은 나무들 (귤·사과·배·체리)
  let fruitTrees = [];
  function refreshFruitTrees() {
    fruitTrees = scene.objects.filter(function (o) { return o.kind === 'tree' && !!o.fruit; });
  }
  refreshFruitTrees();

  // 내가 놓은 가구가 막고 있는 칸 (지금 장면 기준)
  let furnSolid = new Set();

  let zoom = 3;
  let viewW = 0, viewH = 0, dpr = 1;
  let cam = { x: 0, y: 0 };
  let camTarget = { x: 0, y: 0 };
  let walkPath = null;   // [{x,y}] 픽셀 좌표
  let walkStall = 0;     // 경유점에 다가가지 못하고 맴도는 프레임 수
  let walkNearDist = 0;
  let walkNearTarget = null;
  let walkMark = null;   // 터치 이동 표시
  let lastMoveSent = { x: -1, y: -1, dir: '', t: 0 };

  /* ------------------------------------------------------------------ 장면 그림·충돌 */
  const gfxCache = new Map();
  // 🏡 집 업그레이드 단계의 서명 — 바뀔 때만 마을 그림을 다시 만듭니다
  let outsideLevelSig = '';

  // 오브젝트가 실제로 땅에 딛고 서 있는 부분(기단·벽·밑동·기둥)만 감싸는 충돌 상자입니다.
  // 예전에는 이 상자를 16px 타일로 올림해서 1~2px만 걸쳐도 칸 전체가 막혔고, 일부 상자는
  // 그림보다 훨씬 위(빈 하늘·잔디)까지 잡혀 있어 마을 곳곳에 '투명 벽'이 생겼습니다.
  // 이제 이 상자와 캐릭터 발밑 상자를 픽셀 단위로 정확히 겹쳐 보고, 칸 올림은 하지 않습니다.
  function footprint(o) {
    const x = o.x * TILE, y = o.y * TILE;
    switch (o.kind) {
      // 🏠 건물 — 벽 폭·벽 높이 그대로 (지붕 처마는 땅을 덮지 않으므로 뺍니다)
      // 2층·3층으로 올리면 벽이 그만큼 높아집니다(층마다 30px)
      case 'house': {
        const lv = Math.max(1, Math.min(3, Math.round(Number(o.level) || 1)));
        return { x0: x - 50, x1: x + 50, y0: y - 46 - (lv - 1) * 30, y1: y - 1 };
      }
      // 🪑 공방 가구점 — 잡화점과 같은 크기
      case 'workshop':
      case 'bakery':
      case 'shop': return { x0: x - 62, x1: x + 62, y0: y - 54, y1: y - 1 };
      // 🪑 공방 실내 소품 — 딛고 선 부분만
      case 'workshop_counter': return { x0: x - 36, x1: x + 36, y0: y - 20, y1: y - 4 };
      case 'craftsman': return { x0: x - 7, x1: x + 7, y0: y - 7, y1: y };
      case 'workbench': return { x0: x - 23, x1: x + 23, y0: y - 28, y1: y - 2 };
      case 'wood_pile': return { x0: x - 15, x1: x + 15, y0: y - 14, y1: y };
      // 🪑 공방 쇼룸 가구 — 딛고 선 부분만 막습니다 (러그는 flat이라 비켜 갑니다)
      case 'show_bed': return { x0: x - 21, x1: x + 21, y0: y - 45, y1: y - 2 };
      case 'show_night': return { x0: x - 8, x1: x + 8, y0: y - 14, y1: y };
      case 'show_table': return { x0: x - 21, x1: x + 21, y0: y - 20, y1: y - 1 };
      case 'show_chair': return { x0: x - 8, x1: x + 8, y0: y - 8, y1: y };
      case 'show_shelf': return { x0: x - 16, x1: x + 16, y0: y - 40, y1: y - 3 };
      case 'sample_stand': return { x0: x - 20, x1: x + 20, y0: y - 34, y1: y - 2 };
      // 🏡 집 계단 — 밟고 지나가는 자리라 발밑을 막지 않습니다
      case 'stairs_up':
      case 'stairs_down': return null;
      case 'mafia_hall': return { x0: x - 64, x1: x + 64, y0: y - 60, y1: y - 1 };
      // 🐾 유기동물 분양소 — 건물과 실내 소품
      case 'shelter': return { x0: x - 58, x1: x + 58, y0: y - 52, y1: y - 1 };
      // 💇 동네 미용실 — 건물과 실내 소품
      case 'salon': return { x0: x - 48, x1: x + 48, y0: y - 41, y1: y - 1 };
      // 🥃 바닷가 재즈바 — 평지붕 네모 건물이라 벽 폭·높이 그대로 (지붕이 땅을 덮지 않습니다)
      case 'jazzbar': return { x0: x - 54, x1: x + 54, y0: y - 56, y1: y - 0.5 };
      // 앞쪽 푯말·실내 소품 — 그림에 딛고 서 있는 부분만
      case 'jazzsign': return { x0: x - 3.5, x1: x + 3.5, y0: y - 6, y1: y };
      case 'jazz_shelf': return { x0: x - 22, x1: x + 22, y0: y - 46, y1: y - 2 };
      case 'jazz_bar': return { x0: x - 72, x1: x + 72, y0: y - 38, y1: y - 4 };
      case 'jazz_stool': return null;   // 스툴은 장식 — 카운터 앞을 자유롭게 걷습니다
      case 'jazz_piano': return { x0: x - 46, x1: x + 46, y0: y - 44, y1: y - 2 };
      case 'jazz_table': return { x0: x - 20, x1: x + 20, y0: y - 26, y1: y - 2 };
      case 'jazz_chair': return null;   // 의자는 장식 — 앉았다 일어설 때 끼이지 않게 막지 않습니다
      case 'jazz_master': return { x0: x - 7, x1: x + 7, y0: y - 7, y1: y };
      // ♠️ 홀덤펍 — 건물·테이블·바 카운터는 지나갈 수 없고, 스툴은 장식입니다
      case 'holdem_pub': return { x0: x - 58, x1: x + 58, y0: y - 56, y1: y - 1 };
      case 'quest_npc': return { x0: x - 7, x1: x + 7, y0: y - 7, y1: y };
      case 'shelter_staff': return { x0: x - 7, x1: x + 7, y0: y - 7, y1: y };
      // 🏬 상가별 실내 소품 — 실제로 딛고 선 부분만
      case 'bread_rack': return { x0: x - 18, x1: x + 18, y0: y - 44, y1: y - 2 };
      case 'flour_sack': return { x0: x - 9, x1: x + 9, y0: y - 8, y1: y };
      case 'bread_basket': return { x0: x - 11, x1: x + 11, y0: y - 10, y1: y };
      case 'jar_shelf': return { x0: x - 17, x1: x + 17, y0: y - 42, y1: y - 2 };
      case 'goods_rack': return { x0: x - 17, x1: x + 17, y0: y - 44, y1: y - 2 };
      case 'produce_bin': return { x0: x - 15, x1: x + 15, y0: y - 16, y1: y };
      case 'pet_toy': return null;      // 장난감은 바닥 장식 — 밟고 지나갈 수 있어요
      case 'water_bowl': return { x0: x - 8, x1: x + 8, y0: y - 4, y1: y };
      case 'magazine_rack': return { x0: x - 13, x1: x + 13, y0: y - 24, y1: y - 2 };
      case 'pub_dealer': return { x0: x - 7, x1: x + 7, y0: y - 7, y1: y };
      case 'coat_rack': return { x0: x - 7, x1: x + 7, y0: y - 5, y1: y };
      case 'mafia_sideboard': return { x0: x - 22, x1: x + 22, y0: y - 20, y1: y - 2 };
      // 벽에 거는 것들(사진·염색판·다트판·게시판)은 벽면 장식 — 발밑을 막지 않습니다
      case 'salon_mirror': return { x0: x - 9, x1: x + 9, y0: y - 36, y1: y - 2 };
      case 'salon_chair': return { x0: x - 9, x1: x + 9, y0: y - 18, y1: y };
      case 'salon_basin': return { x0: x - 11, x1: x + 11, y0: y - 16, y1: y };
      case 'salon_products': return { x0: x - 11, x1: x + 11, y0: y - 30, y1: y - 2 };
      case 'stylist': return { x0: x - 7, x1: x + 7, y0: y - 7, y1: y };
      case 'cage': return { x0: x - 24, x1: x + 24, y0: y - 30, y1: y - 2 };
      case 'shelter_counter': return { x0: x - 36, x1: x + 36, y0: y - 20, y1: y - 4 };
      case 'feed_sack': return { x0: x - 9, x1: x + 9, y0: y - 10, y1: y };
      case 'holdem_table': return { x0: x - 50, x1: x + 50, y0: y - 30, y1: y - 2 };
      case 'holdem_stool': return null;   // 스툴은 장식 — 테이블 주변을 자유롭게 걷도록 막지 않습니다
      case 'pub_bar': return { x0: x - 50, x1: x + 50, y0: y - 30, y1: y - 4 };
      case 'pub_barrel': return { x0: x - 9, x1: x + 9, y0: y - 18, y1: y };
      case 'mafia_table': return { x0: x - 50, x1: x + 50, y0: y - 30, y1: y - 2 };
      case 'mafia_chair': return { x0: x - 8, x1: x + 8, y0: y - 8, y1: y };
      case 'crate': return { x0: x - 13, x1: x + 13, y0: y - 18, y1: y };
      case 'fishspot': return { x0: x - 9, x1: x + 9, y0: y - 9, y1: y - 1 };
      case 'merchant': return { x0: x - 7, x1: x + 7, y0: y - 7, y1: y };
      // 우물 — 돌 테두리(가로 40px)만 땅을 덮습니다. 기둥·지붕은 위쪽이라 뺍니다
      case 'well': return { x0: x - 20, x1: x + 20, y0: y - 12, y1: y };
      case 'bench': return { x0: x - 14, x1: x + 14, y0: y - 8, y1: y };
      case 'lamp': return { x0: x - 4, x1: x + 4, y0: y - 3, y1: y };
      case 'lamp_floor': return { x0: x - 5, x1: x + 5, y0: y - 4, y1: y };
      case 'postbox': return { x0: x - 7, x1: x + 7, y0: y - 8, y1: y };
      case 'fence_h': return { x0: x - 8, x1: x + 8, y0: y - 6, y1: y };
      case 'fence_v': return { x0: x - 4, x1: x + 4, y0: y - 12, y1: y };
      // 🌳 나무는 그림자가 지는 밑동(기둥)만 막습니다 — 잎 그늘 아래로는 걸어갈 수 있어요
      case 'tree': {
        const w = o.size === 'big' ? 4.5 : 3.5;
        return { x0: x - w, x1: x + w, y0: y - (o.size === 'big' ? 13 : 10), y1: y };
      }
      // 🎄 크리스마스 소품 — 트리는 밑동과 선물 받침만, 눈사람은 몸통 아래만
      case 'xmas_tree': return { x0: x - 14, x1: x + 14, y0: y - 14, y1: y };
      case 'snowman': return { x0: x - 8, x1: x + 8, y0: y - 14, y1: y };
      case 'cherry': return { x0: x - 3.5, x1: x + 3.5, y0: y - 12, y1: y };
      case 'bush': return { x0: x - 11, x1: x + 11, y0: y - 9, y1: y };
      case 'rock': return { x0: x - 9, x1: x + 9, y0: y - 9, y1: y };
      case 'pot': case 'plant': return { x0: x - 6, x1: x + 6, y0: y - 7, y1: y };
      // 표지판·푯말은 기둥만 — 판넬은 위로 떠 있어서 발밑을 막지 않습니다
      case 'signpost': return { x0: x - 3.5, x1: x + 3.5, y0: y - 6, y1: y };
      case 'sign': return { x0: x - 3.5, x1: x + 3.5, y0: y - 6, y1: y };
      case 'ranchname': return { x0: x - 3.5, x1: x + 3.5, y0: y - 6, y1: y };
      case 'mailbox': return { x0: x - 6, x1: x + 6, y0: y - 8, y1: y };
      case 'bed': return { x0: x - 17, x1: x + 17, y0: y - 33, y1: y - 6 };
      // 🐄 목장 소품 — 동물(cow·chicken)은 고양이처럼 충돌 없이 지나다닐 수 있습니다
      case 'hay': return { x0: x - 10, x1: x + 10, y0: y - 14, y1: y };
      case 'trough': return { x0: x - 13, x1: x + 13, y0: y - 9, y1: y };
      case 'table': return { x0: x - 15, x1: x + 15, y0: y - 16, y1: y - 4 };
      case 'chair': return { x0: x - 7, x1: x + 7, y0: y - 8, y1: y };
      case 'shelf': return { x0: x - 16, x1: x + 16, y0: y - 34, y1: y - 4 };
      case 'counter': return { x0: x - 34, x1: x + 34, y0: y - 20, y1: y - 4 };
      case 'oven': return { x0: x - 19, x1: x + 19, y0: y - 36, y1: y - 4 };
      case 'baker': return { x0: x - 7, x1: x + 7, y0: y - 7, y1: y };
      // 🏖️ 해변 소품 — 파라솔 기둥·모래성·유목·표지판은 지나가면 막히고, 돗자리는 flat이라 비켜 갑니다
      case 'parasol': return { x0: x - 3, x1: x + 3, y0: y - 4, y1: y };
      case 'sandcastle': return { x0: x - 13, x1: x + 13, y0: y - 14, y1: y };
      case 'driftwood': return { x0: x - 21, x1: x + 14, y0: y - 9, y1: y };
      case 'beachsign': return { x0: x - 3, x1: x + 3, y0: y - 6, y1: y };
      default: return null;
    }
  }

  /* 픽셀 정밀 충돌 — 캐릭터 발밑 상자(가로 9 × 세로 6.5)가 지나갈 자리를 그대로 봅니다 */
  const BODY_HW = 4.5, BODY_HH = 7, BODY_HB = 0.5;
  // 한 칸 안에서 설 수 있는 자리 후보 (칸 기준 좌표) — 길찾기는 이 중 실제로 설 수 있는 점을 씁니다
  const STAND_SPOTS = [[8, 13], [4, 13], [12, 13], [8, 10], [8, 15], [4, 10], [12, 10], [4, 15], [12, 15]];

  let COL = null;   // 지금 장면의 충돌 정보 { w, h, pxW, pxH, terrain, boxes, buckets, solid, spots }

  // 장면 하나의 충돌 정보를 만듭니다 — 지형(물·벽) / 오브젝트 픽셀 상자 / 길찾기용 칸
  function makeCollision(sc) {
    const w = sc.width, h = sc.height;
    const terrain = new Uint8Array(w * h);
    const solidChars = String(sc.solidTiles || '');
    for (let ty = 0; ty < h; ty++) {
      const row = sc.map[ty] || '';
      for (let tx = 0; tx < w; tx++) {
        if (row && solidChars.indexOf(row.charAt(tx)) !== -1) terrain[ty * w + tx] = 1;
      }
    }
    const boxes = [];
    (sc.objects || []).forEach(function (o) {
      if (seasonHidden(o)) return;   // 12월이 아니면 크리스마스 소품은 비켜 갑니다
      const fp = footprint(o);
      if (!fp) return;
      const list = Array.isArray(fp) ? fp : [fp];
      list.forEach(function (b) {
        if (!(b.x1 > b.x0) || !(b.y1 > b.y0)) return;
        boxes.push({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, k: o.kind });
      });
    });
    // 칸별 색인 — 발밑 상자가 걸치는 칸의 상자만 골라 보면 되도록
    const buckets = new Map();
    boxes.forEach(function (b) {
      const tx0 = Math.max(0, Math.floor(b.x0 / TILE)), tx1 = Math.min(w - 1, Math.floor((b.x1 - 0.001) / TILE));
      const ty0 = Math.max(0, Math.floor(b.y0 / TILE)), ty1 = Math.min(h - 1, Math.floor((b.y1 - 0.001) / TILE));
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          const k = ty * w + tx;
          let arr = buckets.get(k);
          if (!arr) { arr = []; buckets.set(k, arr); }
          arr.push(b);
        }
      }
    });
    const col = {
      w: w, h: h, pxW: w * TILE, pxH: h * TILE,
      terrain: terrain, boxes: boxes, buckets: buckets,
      solid: new Uint8Array(w * h), spots: new Uint8Array(w * h)
    };
    // 길찾기용 칸 — 그 칸 안에 설 수 있는 자리가 하나라도 있으면 지나갈 수 있는 칸입니다
    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        const i = ty * w + tx;
        if (terrain[i]) { col.solid[i] = 1; continue; }
        let spot = 0;
        for (let s = 0; s < STAND_SPOTS.length; s++) {
          if (bodyClearIn(col, tx * TILE + STAND_SPOTS[s][0], ty * TILE + STAND_SPOTS[s][1])) { spot = s + 1; break; }
        }
        if (!spot) col.solid[i] = 1;
        col.spots[i] = spot;
      }
    }
    return col;
  }

  // 발밑 상자가 이 자리에서 지형(물·벽)·오브젝트 그림과 겹치지 않는지 픽셀 단위로 봅니다
  function bodyClearIn(col, px, py) {
    const L = px - BODY_HW, R = px + BODY_HW, T = py - BODY_HH, B = py - BODY_HB;
    if (L < 0 || T < 0 || R > col.pxW || B > col.pxH) return false;
    const tx0 = Math.floor(L / TILE), tx1 = Math.floor(R / TILE);
    const ty0 = Math.floor(T / TILE), ty1 = Math.floor(B / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const k = ty * col.w + tx;
        if (col.terrain[k]) return false;
        const arr = col.buckets.get(k);
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const b = arr[i];
          if (L < b.x1 && R > b.x0 && T < b.y1 && B > b.y0) return false;
        }
      }
    }
    return true;
  }

  // 실내에 놓은 가구는 칸 단위로 막습니다 (가구는 칸에 맞춰 놓으므로)
  function furnBlocked(col, px, py) {
    const L = px - BODY_HW, R = px + BODY_HW, T = py - BODY_HH, B = py - BODY_HB;
    const tx0 = Math.floor(L / TILE), tx1 = Math.floor(R / TILE);
    const ty0 = Math.floor(T / TILE), ty1 = Math.floor(B / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (furnSolid.has(ty * col.w + tx)) return true;
      }
    }
    return false;
  }

  function gfxFor(sc, key) {
    const k = sc.id + '|' + (key || '');
    if (!gfxCache.has(k)) {
      gfxCache.set(k, {
        ground: ART.buildGround(sc),
        objects: ART.buildObjects(sc),
        col: makeCollision(sc)
      });
    }
    return gfxCache.get(k);
  }

  // 지금 장면의 충돌 정보를 갈아 끼웁니다
  function useGFX(g) {
    GFX = g;
    COL = g.col;
    SOLID = COL.solid;
  }

  // 저장해 둔 집 업그레이드 단계를 첫 그림에 먼저 입혀 둡니다 (서버 값은 접속하며 도착)
  (function stampHouseLevels() {
    let sig = '';
    SCENES.outside.objects.forEach(function (o) {
      if (o.kind !== 'house') return;
      o.level = houseLevel(o.id);
      sig += o.id + o.level + ',';
    });
    outsideLevelSig = sig;
  })();
  let GFX = gfxFor(SCENES.outside, 'lv' + outsideLevelSig);
  useGFX(GFX);

  // ❄️ 화이트 크리스마스(12월 23~25일) — 눈 덮인 땅과 지붕·나무 위의 눈은 처음 필요할 때 한 번만 만듭니다
  let snowGroundGfx = null;
  const snowCapCache = new Map();
  function snowGround() {
    if (!snowGroundGfx) snowGroundGfx = ART.buildSnowGround(SCENES.outside);
    return snowGroundGfx;
  }
  function snowCapOf(b) {
    if (!b || !b.sprite) return null;
    if (snowCapCache.has(b.sprite)) return snowCapCache.get(b.sprite);
    let sp = null;
    try { sp = ART.snowCapFor(b.o, b.sprite); } catch (e) { sp = null; }
    snowCapCache.set(b.sprite, sp || null);
    return sp || null;
  }
  // 계절이 바뀌면 벺 판정을 다시 만듭니다 — 12월 26일 0시에 트리 자리가 바로 걸어갈 수 있게
  let solidSeasonKey = TIME.seasonKey;
  function syncSolidSeason() {
    if (TIME.seasonKey === solidSeasonKey) return;
    solidSeasonKey = TIME.seasonKey;
    // 계절 소품(트리·눈사람)이 사라지면 그 자리 충돌 상자도 함께 없어집니다
    COL = makeCollision(scene);
    GFX.col = COL;
    SOLID = COL.solid;
  }

  function solidAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= scene.width || ty >= scene.height) return true;
    const i = ty * scene.width + tx;
    if (SOLID[i]) return true;
    return furnSolid.has(i);
  }

  // 캐릭터 발밑 상자(9 × 6.5)가 이 자리에서 지나갈 수 있는지 — 픽셀 단위 정확한 판정
  function canStand(px, py) {
    if (!COL) return false;
    return bodyClearIn(COL, px, py) && !furnBlocked(COL, px, py);
  }

  // 누른 자리에 설 수 없으면 가장 가까운 설 수 있는 자리로 (그림자 끝·돌부리에 살짝 걸친 경우)
  function snapWalkPoint(px, py) {
    if (!COL) return { x: px, y: py };
    if (canStand(px, py)) return { x: px, y: py };
    let best = null;
    for (let r = 2; r <= 20 && !best; r += 2) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const x = px + Math.cos(ang) * r, y = py + Math.sin(ang) * r * 0.7;
        if (!canStand(x, y)) continue;
        const d = (x - px) * (x - px) + (y - py) * (y - py);
        if (!best || d < best.d) best = { x: x, y: y, d: d };
      }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  function segmentClear(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(d / 5));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!canStand(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------ 길찾기 */
  // 칸 안에서 실제로 설 수 있는 자리 (길찾기 경유점)
  function standPoint(tx, ty) {
    const spot = COL && COL.spots ? COL.spots[ty * scene.width + tx] : 0;
    if (spot) {
      const off = STAND_SPOTS[spot - 1];
      return { x: tx * TILE + off[0], y: ty * TILE + off[1] };
    }
    return { x: tx * TILE + 8, y: ty * TILE + 13 };
  }

  // 두 경유점 사이를 실제로 걸어갈 수 있는지 — 칸 경계에 살짝 걸린 곳을 막습니다
  function edgeClear(ax, ay, bx, by) {
    for (let i = 1; i < 4; i++) {
      const t = i / 4;
      if (!canStand(ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
    }
    return true;
  }

  function findPath(fromX, fromY, toX, toY) {
    const w = scene.width, h = scene.height;
    const cx0 = function (v, m) { return Math.max(0, Math.min(m - 1, v)); };
    const sx = cx0(Math.floor(fromX / TILE), w), sy = cx0(Math.floor(fromY / TILE), h);
    let tx = cx0(Math.floor(toX / TILE), w), ty = cx0(Math.floor(toY / TILE), h);
    if (solidAt(tx, ty)) {
      // 누른 곳이 막힌 칸이면 가까운 빈 칸으로
      let best = null;
      for (let r = 1; r <= 8 && !best; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            const nx = tx + dx, ny = ty + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            if (!solidAt(nx, ny)) {
              const d = (nx - tx) * (nx - tx) + (ny - ty) * (ny - ty);
              if (!best || d < best.d) best = { x: nx, y: ny, d: d };
            }
          }
        }
      }
      if (!best) return null;
      tx = best.x; ty = best.y;
    }
    const start = sy * w + sx, goal = ty * w + tx;
    if (start === goal) {
      const dest = snapWalkPoint(toX, toY);
      return dest ? [dest] : null;
    }

    // 칸 사이 가장자리까지 보는 BFS — 막힌 곳을 돌아가는 길을 찾습니다
    const runBfs = function (checkEdges) {
      const prev = new Int32Array(w * h).fill(-1);
      const queue = [start];
      prev[start] = start;
      let head = 0;
      while (head < queue.length) {
        const cur = queue[head++];
        if (cur === goal) break;
        const cx = cur % w, cy = (cur / w) | 0;
        const cp = checkEdges ? standPoint(cx, cy) : null;
        for (let i = 0; i < 4; i++) {
          const n = i === 0 ? cur + 1 : i === 1 ? cur - 1 : i === 2 ? cur + w : cur - w;
          if (n < 0 || n >= w * h) continue;
          const nx = n % w, ny = (n / w) | 0;
          if (Math.abs(nx - cx) + Math.abs(ny - cy) !== 1) continue;
          if (prev[n] !== -1 || solidAt(nx, ny)) continue;
          if (checkEdges) {
            const np = standPoint(nx, ny);
            if (!edgeClear(cp.x, cp.y, np.x, np.y)) continue;
          }
          prev[n] = cur;
          queue.push(n);
        }
      }
      return prev[goal] === -1 ? null : prev;
    };
    // 가장자리 검사로 길을 못 찾으면(아주 좁은 틈) 칸 단위로 한 번 더 찾습니다
    let prev = runBfs(true);
    if (!prev) prev = runBfs(false);
    if (!prev) return null;

    const cells = [];
    let cur = goal;
    while (cur !== start) {
      cells.push(cur);
      cur = prev[cur];
      if (cells.length > w * h) return null;
    }
    cells.reverse();

    const pts = cells.map(function (c) {
      const cx = c % w, cy = (c / w) | 0;
      return standPoint(cx, cy);
    });
    // 도착 — 누른 자리에 설 수 있으면 그 자리까지, 아니면 가장 가까운 설 수 있는 자리로
    const dest = snapWalkPoint(toX, toY) || standPoint(tx, ty);
    pts.push(dest);

    // 곧게 걸어갈 수 있는 구간은 합치기
    const out = [];
    let px = fromX, py = fromY;
    let i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      for (; j > i; j--) {
        if (segmentClear(px, py, pts[j].x, pts[j].y)) break;
      }
      const p = pts[j];
      out.push(p);
      px = p.x; py = p.y;
      i = j + 1;
    }
    return out;
  }

  /* ------------------------------------------------------------------ 장면 이동 */
  function sceneSize(id) {
    const sc = SCENES[id];
    return { w: sc.width * TILE, h: sc.height * TILE };
  }

  /* ------------------------------------------------------------------ 🧱 벽지·바닥재 */
  // 집별로 지금 적용된 벽지·바닥재. 서버(VillageRoom)가 진짜이고 화면은 그걸 그립니다.
  function decorOf(house) {
    const d = S.decor && S.decor[house];
    return d && typeof d === 'object' ? d : null;
  }

  function decorKey(house) {
    const d = decorOf(house);
    if (!d) return '';
    return (d.wall || '') + ':' + (d.floor || '');
  }

  // 집 장면의 기본 테마에 벽지·바닥재를 덮어 그립니다
  function houseThemeFor(house, base) {
    const th = Object.assign({
      wall: '#f2e1c6', wall2: '#e8d5b6', trim: '#a0784f',
      floor: 'wood', floorBase: '#c99b6c', wallStyle: 'stripe', floorStyle: 'plank'
    }, base || {});
    const d = decorOf(house);
    if (!d) return th;
    const w = WALL_BY_ID[d.wall];
    const f = FLOOR_BY_ID[d.floor];
    if (w) {
      th.wall = w.wall || th.wall;
      th.wall2 = w.wall2 || th.wall2;
      th.trim = w.trim || th.trim;
      th.wallStyle = w.style || th.wallStyle;
    }
    if (f) {
      th.floorBase = f.base || th.floorBase;
      th.floorStyle = f.style || th.floorStyle;
    }
    return th;
  }

  // 집 장면이면 벽지·바닥재를 입힌 사본을, 아니면 원래 장면을 그대로
  // 🏡 업그레이드한 집이면 계단을 더합니다 — 1층(2층 이상이면 올라가는 계단),
  // 2층(내려가는 계단 + 3층이면 올라가는 계단), 3층(내려가는 계단)
  function themedScene(id) {
    const base = SCENES[id];
    if (!base || !isHouseScene(id)) return base;
    const lv = houseLevel(id);
    const floor = houseFloorOf(id);
    let objects = base.objects;
    if (floor === 1 && lv >= 2) {
      objects = base.objects.concat([{ kind: 'stairs_up', x: 12.4, y: 8.9, to: houseBaseOf(id) + '-2' }]);
    } else if (floor === 2 && lv < 3) {
      objects = base.objects.filter(function (o) { return o.kind !== 'stairs_up'; });
    }
    const theme = decorOf(id) ? houseThemeFor(id, base.theme) : base.theme;
    if (!objects.length && !theme) return base;
    return Object.assign({}, base, { theme: theme, objects: objects });
  }

  // 집 장면 그림 열쇠 — 벽지·바닥재 + 업그레이드 단계(계단이 생기거나 빠지면 다시 그립니다)
  // 마을(밖)은 집 업그레이드 서명을 함께 넣어, 집이 커지면 그림·충돌이 함께 새로 만들어집니다.
  function sceneGfxKey(id) {
    if (id === 'outside') return 'lv' + outsideLevelSig;
    return decorKey(id) + (isHouseScene(id) ? '|L' + houseLevel(id) : '');
  }

  // 벽지·바닥재가 바뀌면 지금 서 있는 방을 바로 다시 그립니다
  function applyDecorToScene() {
    if (!isHouseScene(sceneId)) return;
    scene = themedScene(sceneId);
    useGFX(gfxFor(scene, sceneGfxKey(sceneId)));
    if (typeof rebuildFurnSolid === 'function') rebuildFurnSolid();
  }

  /* ------------------------------------------------------------------ 🏡 집 업그레이드 (외관) */
  // 서버가 알려 준 집별 단계를 마을 지도 건물에 입히고, 그림·충돌 상자를 다시 만듭니다.
  // (2층집·3층집은 벽이 높아져 발밑 상자도 함께 커집니다)
  function applyHouseLevels() {
    let sig = '';
    SCENES.outside.objects.forEach(function (o) {
      if (o.kind !== 'house') return;
      const lv = houseLevel(o.id);
      o.level = lv;
      sig += o.id + lv + ',';
    });
    if (sig === outsideLevelSig) return false;
    outsideLevelSig = sig;
    if (sceneId === 'outside') {
      scene = SCENES.outside;
      useGFX(gfxFor(scene, 'lv' + sig));
      rebuildFurnSolid();
    }    return true;
  }

  function enterScene(id, at, opts) {
    const sc = SCENES[id];
    if (!sc || id === sceneId && !(opts && opts.force)) return;
    // ♠️ 홀덤펍을 떠날 때는 테이블 칩을 먼저 지감으로 돌려받고 자리를 정리합니다
    // (출입문·디버그 이동·서버 장면 변경 어느 길로 나가도 빠짐없이 정산)
    if (sceneId === 'holdem' && id !== 'holdem' && H.you && H.you.seated) {
      cashOutHoldem(false);
      net.send({ t: 'holdem_stand' });
      H.you = null;
      H.seatCharged = false;
    }
    sceneId = id;
    scene = sc;
    refreshWheatPlots();
    refreshGatherPlots();
    refreshFruitTrees();
    particles.length = 0;
    // 🧱 내 집 벽지·바닥재가 적용되어 있으면 그 테마로 방을 그립니다
    scene = themedScene(id);
    useGFX(gfxFor(scene, sceneGfxKey(id)));
    furnSolid = new Set();
    rebuildFurnSolid();
    // 🏡 업그레이드한 내 집이면 계단 자리에 놓여 있던 가구를 비켜 둡니다
    if (isHouseScene(id) && myHouseHere()) dislodgeFromStairs(id);

    const p = at || sc.spawn;
    self.x = p.x * TILE;
    self.y = p.y * TILE;
    // 입구가 가구·벽과 겹치면 설 수 있는 가까운 칸으로 자리를 옮깁니다 (끼어 들어와 걷지 못하는 일을 막습니다)
    if (!canStand(self.x, self.y)) {
      let found = null;
      for (let r = 1; r <= 6 && !found; r++) {
        for (let dy = -r; dy <= r && !found; dy++) {
          for (let dx = -r; dx <= r && !found; dx++) {
            if (canStand((p.x + dx) * TILE, (p.y + dy) * TILE)) found = { x: p.x + dx, y: p.y + dy };
          }
        }
      }
      if (found) { self.x = found.x * TILE; self.y = found.y * TILE; }
    }
    walkPath = null;
    walkMark = null;
    pendingSign = null;
    pendingMail = null;
    pendingGift = null;
    catWalk = false;
    // 다른 공간으로 옻기면 앉기·눕기 자세는 풀립니다
    self.pose = '';
    self.poseKey = '';
    self.poseFlip = false;
    // 🐾 공간을 옮기면 반려동물도 발밑에서 다시 따라오기 시작합니다
    if (self.pet) self.petPos = { x: self.x, y: self.y + 8 };
    nearItem = null;
    interaction = null;
    fishing = null;
    if (placing) cancelPlace(true);
    if (bgmSceneHook) bgmSceneHook(id);

    resize();
    const size = sceneSize(id);
    cam.x = clampCam(self.x - viewW / zoom / 2, size.w, viewW / zoom);
    cam.y = clampCam(self.y - viewH / zoom / 2, size.h, viewH / zoom);
    camTarget.x = cam.x; camTarget.y = cam.y;

    if (id !== 'mafia') {
      // 마피아방을 나가면 판 정보를 다시 받을 때까지 안내판을 내립니다
      M.on = false;
      M.members = [];
      M.phase = 'lobby';
      self.ghost = false;
      players.forEach(function (p) { p.ghost = false; });
    }
    if (id === 'holdem') {
      // 펍에 들어오면 테이블 판은 접힌 채로 — 조이스틱·행동 버튼이 보이고 자유롭게 걸을 수 있습니다
      H.folded = true;
      H.sig = '';
    }
    if (id !== 'holdem') {
      // 홀덤펍을 나가면 테이블 화면을 내립니다 (칩은 leaveHoldem에서 이미 정산)
      H.on = false;
      H.seats = [];
      H.you = null;
      H.phase = 'idle';
      H.board = [];
      H.pot = 0;
      H.result = null;
      H.startAt = 0;
      H.folded = true;
      H.sig = '';
    }
    renderMafia();
    renderHoldem();

    if (S.joined) {
      net.send({ t: 'scene', scene: id });
      lastMoveSent = { x: -99, y: -99, dir: '', t: 0 };
      net.send({ t: 'move', x: Math.round(self.x * 10) / 10, y: Math.round(self.y * 10) / 10, dir: self.dir });
      // 🥃 재즈바에 들어서면 마스터에게 인사를 청합니다 — 지난 기억이 있으면 안부를 건네요
      if (id === 'jazzbar') {
        jazzTalk = null;
        jazzKey = '';
        jazzPending = null;
        jazzNeedHello = true;
        net.send({ t: 'jazz_hello' });
      }
    }
    // 🏪 상가에 들어서면 점원·주인이 짧게 인사합니다 (마피아 회관은 인사 없이 조용히)
    if (SHOP_GREET[id]) greetShop(id);
    if (id === 'holdem') holdemDealerAt = 0;

    if (opts && opts.fade !== false) fadeScene();
    if (opts && opts.notice) appendChat({ system: true, text: opts.notice });
    updateActionButton();
    updateFurnishButton();
  }

  let fadeTimer = null;
  function fadeScene() {
    dom.sceneFade.classList.add('on');
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(function () { dom.sceneFade.classList.remove('on'); }, 130);
  }

  // 이 실내에서 나가면 서게 될 마을 자리
  function outsideDoorFor(buildingScene) {
    const host = SCENES.outside.objects.filter(function (o) { return o.scene === buildingScene; })[0];
    if (!host || !host.doorAt) return { x: SCENES.outside.spawn.x, y: SCENES.outside.spawn.y };
    return { x: host.doorAt.x, y: host.doorAt.y + 0.3 };
  }

  /* ------------------------------------------------------------------ 입력 */
  const keys = { up: false, down: false, left: false, right: false };

  const KEYMAP = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right',
    W: 'up', S: 'down', A: 'left', D: 'right'
  };

  function anyKey() { return keys.up || keys.down || keys.left || keys.right; }

  function isTyping() {
    const a = document.activeElement;
    return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
  }

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (isUpdateOpen()) { closeUpdate(); return; }
      if (dom.mafiaRulesModal && !dom.mafiaRulesModal.hidden) { closeMafiaRules(); return; }
      if (dom.catModal && !dom.catModal.hidden) { closeCat(); return; }
      if (dom.cookModal && !dom.cookModal.hidden) { closeCook(); return; }
      if (dom.seedModal && !dom.seedModal.hidden) { closeSeed(); return; }
      if (placing) { cancelPlace(false); return; }
      if (S.shopOpen) { closeShop(); return; }
      if (S.bagOpen) { closeBag(); return; }
      if (S.walletOpen) { closeWallet(); return; }
      if (S.mapOpen) { closeMap(); return; }
      if (S.furnishOpen) { closeFurnish(); return; }
      if (S.workshopOpen) { closeWorkshop(); return; }
      if (S.signOpen) { closeSign(); return; }
      if (S.mailOpen) { closeMailbox(); return; }
      if (S.questOpen) { closeQuest(); return; }
      if (dom.salonModal && !dom.salonModal.hidden) { closeSalon(); return; }
      if (dom.jazzModal && !dom.jazzModal.hidden) { closeJazzDrinks(); return; }
    }
    if (anyOverlayOpen()) return;
    const dir = KEYMAP[e.key];
    if (dir) {
      keys[dir] = true;
      walkPath = null;
      e.preventDefault();
      return;
    }
    if (isTyping()) {
      if (e.key === 'Escape') dom.chatInput.blur();
      return;
    }
    // 가구를 놓는 중에는 R 키로 90도씩 돌립니다
    if (placing && (e.key === 'r' || e.key === 'R')) {
      e.preventDefault();
      rotatePlace();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      doAction(true);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      openChat();
    }
  }, { passive: false });

  window.addEventListener('keyup', function (e) {
    const dir = KEYMAP[e.key];
    if (dir) keys[dir] = false;
  });

  window.addEventListener('blur', function () {
    keys.up = keys.down = keys.left = keys.right = false;
  });

  // 모바일 가상 조이스틱 — 누른 곳에서 노브가 따라오고, 끌면 그 방향·기울기대로 걷습니다.
  const stick = { x: 0, y: 0 };        // -1 ~ 1 (아날로그)
  const STICK_DEAD = 0.16;             // 살짝 비뚤어진 손가락까지는 걸리지 않게
  let stickPointer = null;

  function stickCenter() {
    const b = dom.stickBase.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: Math.max(24, b.width * 0.31) };
  }

  function stickKnobMove(dx, dy) {
    if (!dom.stickKnob) return;
    dom.stickKnob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
  }

  function stickUpdate(clientX, clientY) {
    const c = stickCenter();
    let dx = clientX - c.x, dy = clientY - c.y;
    const len = Math.hypot(dx, dy);
    if (len > c.r) { dx = dx / len * c.r; dy = dy / len * c.r; }
    stickKnobMove(dx, dy);
    const nx = dx / c.r, ny = dy / c.r;
    stick.x = Math.abs(nx) < STICK_DEAD ? 0 : nx;
    stick.y = Math.abs(ny) < STICK_DEAD ? 0 : ny;
    if (stick.x || stick.y) { walkPath = null; pendingSign = null; }
  }

  function stickReset() {
    stickPointer = null;
    stick.x = 0; stick.y = 0;
    if (dom.stick) dom.stick.classList.remove('active');
    stickKnobMove(0, 0);
  }

  if (dom.stickBase) {
    dom.stickBase.addEventListener('pointerdown', function (e) {
      if (!S.joined || anyOverlayOpen()) return;
      e.preventDefault();
      stickPointer = e.pointerId;
      dom.stick.classList.add('active');
      try { dom.stickBase.setPointerCapture(e.pointerId); } catch (err) {}
      if (isTyping()) dom.chatInput.blur();
      stickUpdate(e.clientX, e.clientY);
    });
    dom.stickBase.addEventListener('pointermove', function (e) {
      if (stickPointer === null || e.pointerId !== stickPointer) return;
      e.preventDefault();
      stickUpdate(e.clientX, e.clientY);
    });
    const end = function (e) {
      if (stickPointer === null || (e && e.pointerId !== stickPointer)) return;
      stickReset();
    };
    dom.stickBase.addEventListener('pointerup', end);
    dom.stickBase.addEventListener('pointercancel', end);
    dom.stickBase.addEventListener('lostpointercapture', end);
    dom.stickBase.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    window.addEventListener('blur', function () { if (stickPointer !== null) stickReset(); });
  }

  // 오른쪽 아래 행동 버튼 (모바일·태블릿)
  dom.actionBtn.addEventListener('click', function (e) {
    e.preventDefault();
    doAction(true);
  });

  // 화면 눌러 걷기 (표지판을 누르면 걸어가서 바로 열어 줍니다)
  dom.canvas.addEventListener('pointerdown', function (e) {
    if (isTyping()) dom.chatInput.blur();
    if (!S.joined || anyOverlayOpen()) return;
    const rect = dom.canvas.getBoundingClientRect();
    const wx = (e.clientX - rect.left) / zoom + cam.x;
    const wy = (e.clientY - rect.top) / zoom + cam.y;

    // 가구를 놓는 중: 누른 칸으로 미리보기를 옮기고, 손을 떼었을 때 같은 자리면 놓습니다
    if (placing) {
      const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
      const ignore = placing.from ? { x: placing.from.x, y: placing.from.y, id: placing.id } : null;
      placeGhost = { x: tx, y: ty, ok: placeCheck(tx, ty, ignore).ok };
      placeDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: tx, ty: ty, moved: false };
      try { dom.canvas.setPointerCapture(e.pointerId); } catch (err) { /* 캡처가 안 되어도 그대로 둡니다 */ }
      if (e.cancelable) e.preventDefault();
      return;
    }

    // 다른 사람을 톡 누르면 다가가서 [🎁 선물하기] 창을 열어 줍니다
    const peer = playerAtPoint(wx, wy);
    if (peer) {
      if (Math.hypot(peer.x - self.x, peer.y - self.y) < GIFT_NEAR) { openGift(peer); return; }
      const path = findPath(self.x, self.y, peer.x, peer.y + 10);
      if (path && path.length) {
        walkPath = path;
        pendingGift = peer.id;
        walkMark = { x: path[path.length - 1].x, y: path[path.length - 1].y, until: performance.now() + 900 };
      } else {
        openGift(peer);
      }
      return;
    }

    // 고양이를 누르면 다가가서 고양이 창(하트·츄르)을 엽니다
    const catHit = (function () {
      if (sceneId !== 'outside') return null;
      const o = catObject();
      if (!o) return null;
      const cx = o.x * TILE, cy = o.y * TILE;
      if (wx > cx - 14 && wx < cx + 14 && wy > cy - 30 && wy < cy + 8) return o;
      return null;
    })();
    if (catHit) {
      if (catDist() < 44) { openCat(); return; }
      const path = findPath(self.x, self.y, catHit.x * TILE, (catHit.y + 0.8) * TILE);
      if (path && path.length) {
        walkPath = path;
        catWalk = true;
        walkMark = { x: path[path.length - 1].x, y: path[path.length - 1].y, until: performance.now() + 900 };
        return;
      }
      openCat();
      return;
    }

    // 텃밭 밭칸을 누르면 심기·수확·남은 시간 안내
    const plotHit = plotAtPoint(wx, wy);
    if (plotHit) {
      const p = farmOf(plotHit.id);
      const d = Math.hypot(plotHit.x * TILE - self.x, plotHit.y * TILE - (self.y - 2));
      if (d < PLOT_RADIUS) {
        if (!p) openSeed(plotHit);
        else if (farmReady(p)) harvestFarm(plotHit);
        else toast('🌱 아직 자라는 중이에요 · ' + Math.ceil(farmLeftMs(p) / 1000) + '초 뒤에 수확할 수 있어요');
      } else {
        const path = findPath(self.x, self.y, plotHit.x * TILE, (plotHit.y + 0.7) * TILE);
        if (path && path.length) walkPath = path;
      }
      return;
    }

    const sign = signAtPoint(wx, wy);
    if (sign) {
      const p = signFront(sign);
      const path = findPath(self.x, self.y, p.x, p.y);
      if (path && path.length) {
        walkPath = path;
        pendingSign = sign;
        walkMark = { x: p.x, y: p.y, until: performance.now() + 900 };
      } else {
        openSign(sign);
      }
      return;
    }

    // 우편함을 누르면 앞까지 걸어가 바로 열어 줍니다
    const mb = mailboxAtPoint(wx, wy);
    if (mb) {
      const p = mailboxFront(mb);
      const path = findPath(self.x, self.y, p.x, p.y);
      if (path && path.length) {
        walkPath = path;
        pendingMail = mb;
        walkMark = { x: p.x, y: p.y, until: performance.now() + 900 };
      } else {
        openMailbox(mb);
      }
      return;
    }

    const path = findPath(self.x, self.y, wx, wy);
    if (path && path.length) {
      walkPath = path;
      walkMark = { x: path[path.length - 1].x, y: path[path.length - 1].y, until: performance.now() + 900 };
    }
  });

  dom.canvas.addEventListener('pointermove', function (e) {
    if (!placing) { placeGhost = null; placeDrag = null; return; }
    if (placeDrag && e.pointerId !== placeDrag.id) return;
    const rect = dom.canvas.getBoundingClientRect();
    const wx = (e.clientX - rect.left) / zoom + cam.x;
    const wy = (e.clientY - rect.top) / zoom + cam.y;
    const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
    const ignore = placing.from ? { x: placing.from.x, y: placing.from.y, id: placing.id } : null;
    placeGhost = { x: tx, y: ty, ok: placeCheck(tx, ty, ignore).ok };
    if (placeDrag) {
      if (Math.hypot(e.clientX - placeDrag.x, e.clientY - placeDrag.y) > 7) placeDrag.moved = true;
      placeDrag.tx = tx; placeDrag.ty = ty;
    }
  });

  // 손을 떼었습니다 — 끌지 않고 톡 누른 것이면 그 자리에 놓고, 끌어서 옮겼으면 미리보기만 남깁니다
  dom.canvas.addEventListener('pointerup', function (e) {
    if (!placing || !placeDrag || e.pointerId !== placeDrag.id) return;
    const drag = placeDrag;
    placeDrag = null;
    try { dom.canvas.releasePointerCapture(e.pointerId); } catch (err) { /* 이미 풀렸으면 넘어갑니다 */ }
    if (!drag.moved) tryPlaceAt(drag.tx, drag.ty);
  });
  dom.canvas.addEventListener('pointercancel', function (e) {
    if (placeDrag && e.pointerId === placeDrag.id) placeDrag = null;
  });

  /* ------------------------------------------------------------------ 이동 */
  function moveAxis(dx, dy) {
    const size = sceneSize(sceneId);
    if (dx) {
      const nx = self.x + dx;
      if (canStand(nx, self.y)) self.x = nx;
    }
    if (dy) {
      const ny = self.y + dy;
      if (canStand(self.x, ny)) self.y = ny;
    }
    self.x = Math.max(8, Math.min(size.w - 8, self.x));
    self.y = Math.max(12, Math.min(size.h - 4, self.y));
  }

  // 한 번에 3px 넘게 움직이지 않게 나눠서 옮깁니다(빠른 이동에서도 벽을 넘지 않도록).
  function moveStep(dx, dy) {
    const len = Math.hypot(dx, dy);
    const parts = Math.max(1, Math.ceil(len / 3));
    for (let i = 0; i < parts; i++) moveAxis(dx / parts, dy / parts);
  }

  function updateSelf(dt) {
    let dx = 0, dy = 0;
    if (keys.left) dx -= 1;
    if (keys.right) dx += 1;
    if (keys.up) dy -= 1;
    if (keys.down) dy += 1;
    // 조이스틱은 민 만큼의 세기로 더해집니다 (살짝 = 천천히, 끝까지 = 전속력)
    dx += stick.x;
    dy += stick.y;

    let moving = false;

    // 조이스틱·방향키를 움직이거나 화면을 눌러 걸어가면 앉거나 누운 자세에서 바로 일어납니다
    if (self.pose && (dx || dy || (walkPath && walkPath.length))) standUp(true);

    // 낚시하는 동안에는 찌를 바라보고 가만히 서 있습니다
    if (fishing) {
      keys.up = keys.down = keys.left = keys.right = false;
      walkPath = null;
      self.animT = 0;
      self.moving = false;
      return;
    }

    // 🏃 술래잡기 — 5초 카운트다운 동안 술래는 제자리에 대기합니다
    const tagLocked = tagSelfLocked();
    if (tagLocked) walkPath = null;

    if (dx || dy) {
      walkPath = null;
      pendingSign = null;
      pendingMail = null;
      pendingGift = null;
      catWalk = false;
      const len = Math.hypot(dx, dy) || 1;
      // 🥖 바게트 1.4배 · 🏃 술래 1.15배 — 한 번에 벽을 넘지 않게 잘게 나눠 옮깁니다.
      const step = SPEED * speedMul() * tagSelfSpeedMul() * dt * Math.min(1, len);
      if (!tagLocked) {
        moveStep((dx / len) * step, (dy / len) * step);
        self.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
        moving = true;
      }
    } else if (walkPath && walkPath.length && !tagLocked) {
      const target = walkPath[0];
      const ddx = target.x - self.x, ddy = target.y - self.y;
      const dist = Math.hypot(ddx, ddy);
      // 경유점 가까이 가지 못하고 제자리에서 걷기만 하면 오래 맴돌지 않게 멈춥니다
      if (walkNearTarget !== target) { walkNearTarget = target; walkNearDist = dist; walkStall = 0; }
      if (dist < walkNearDist - 0.15) walkStall = 0; else walkStall++;
      walkNearDist = dist;
      if (walkStall > 40) { walkPath = null; walkNearTarget = null; walkStall = 0; }
      if (dist < 3) {
        walkPath.shift();
        walkNearTarget = null;
        walkStall = 0;
      } else if (walkPath) {
        const step = Math.min(SPEED * speedMul() * tagSelfSpeedMul() * dt, dist);
        const nx = self.x + (ddx / dist) * step;
        const ny = self.y + (ddy / dist) * step;
        if (canStand(nx, ny)) {
          self.dir = Math.abs(ddx) > Math.abs(ddy) ? (ddx < 0 ? 'left' : 'right') : (ddy < 0 ? 'up' : 'down');
          self.x = nx; self.y = ny;
          moving = true;
        } else {
          // 경유점이 칸 경계에 살짝 걸렸을 때는 한 축씩 밀어 미끄러지듯 지나갑니다
          let slid = false;
          if (canStand(nx, self.y)) {
            self.x = nx;
            self.dir = ddx < 0 ? 'left' : 'right';
            slid = true;
          }
          if (canStand(self.x, ny)) {
            self.y = ny;
            if (!slid) self.dir = ddy < 0 ? 'up' : 'down';
            slid = true;
          }
          if (slid) moving = true;
          else walkPath = null;
        }
      }
    }

    // 표지판 앞까지 걸어오면 표지판을 열어 줍니다
    if (pendingSign && (!walkPath || !walkPath.length)) {
      if (distToSign(pendingSign) < SIGN_RADIUS) openSign(pendingSign);
      pendingSign = null;
    }
    // 우편함 앞까지 걸어오면 편지함을 열어 줍니다
    if (pendingMail && (!walkPath || !walkPath.length)) {
      if (distToMailbox(pendingMail) < MAILBOX_RADIUS) openMailbox(pendingMail);
      pendingMail = null;
    }
    // 고양이 앞까지 걸어오면 고양이 창을 열어 줍니다
    if (catWalk && (!walkPath || !walkPath.length)) {
      catWalk = false;
      if (nearCat()) openCat();
    }
    // 선물할 사람 앞까지 걸어오면 선물 창을 열어 줍니다
    if (pendingGift && (!walkPath || !walkPath.length)) {
      const who = players.get(pendingGift);
      pendingGift = null;
      if (who && who.scene === sceneId && Math.hypot(who.x - self.x, who.y - self.y) < GIFT_NEAR) openGift(who);
    }

    if (moving) {
      self.animT += SPEED * speedMul() * tagSelfSpeedMul() * dt;
    } else {
      self.animT = 0;
    }
    self.moving = moving;

    // 서버로 내 위치 알리기
    const now = performance.now();
    if (S.joined && now - lastMoveSent.t > 90) {
      const moved = Math.abs(self.x - lastMoveSent.x) > 0.6 || Math.abs(self.y - lastMoveSent.y) > 0.6;
      if (moved || self.dir !== lastMoveSent.dir) {
        lastMoveSent = { x: self.x, y: self.y, dir: self.dir, t: now };
        net.send({ t: 'move', x: Math.round(self.x * 10) / 10, y: Math.round(self.y * 10) / 10, dir: self.dir });
      } else {
        lastMoveSent.t = now;
      }
    }
  }

  function updatePlayers(dt) {
    const k = 1 - Math.exp(-dt * 14);
    players.forEach(function (p) {
      p.x += (p.tx - p.x) * k;
      p.y += (p.ty - p.y) * k;
      const speed = Math.hypot(p.tx - p.x, p.ty - p.y);
      p.moving = speed > 0.35;
      if (p.moving) p.animT += speed * 8;
      else p.animT = 0;
    });
  }

  /* ------------------------------------------------------------------ 물건 */
  function itemAvailable(it) {
    if (S.collection.has(it.def.id)) return false;
    if (hiddenItems.has(it.def.id)) return false;
    return true;
  }

  function findNearItem() {
    if (sceneId !== 'outside') return null;
    let best = null, bestD = PICK_RADIUS;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!itemAvailable(it)) continue;
      const d = Math.hypot(it.x - self.x, it.y - (self.y - 2));
      if (d < bestD) { bestD = d; best = it; }
    }
    return best;
  }

  function josa(word, withBatchim, without) {
    if (!word) return without;
    const code = word.charCodeAt(word.length - 1);
    if (code < 0xac00 || code > 0xd7a3) return without;
    return (code - 0xac00) % 28 === 0 ? without : withBatchim;
  }

  function doCollect(showHint) {
    if (!S.joined) return;
    const it = findNearItem();
    if (!it) {
      if (showHint) toast('가까이에 주울 물건이 없어요');
      return;
    }
    const def = it.def;
    // 먼저 숨기고 서버에 알림 (실패하면 되돌림)
    hiddenItems.add(def.id);
    S.collection.add(def.id);
    persist();
    updateBag();
    burst(it.x, it.y - 10, '#ffe9a8', 14);
    sfx.pickup();
    if (S.connected) net.send({ t: 'collect', itemId: def.id });
    const count = S.collection.size;
    toast(def.name + josa(def.name, '을', '를') + ' 주웠어요 · ' + count + '/' + TOTAL_ITEMS);
    if (!S.connected) appendChat({ system: true, text: self.nickname + '님이 ' + def.name + josa(def.name, '을', '를') + ' 주웠어요' });
    if (count >= TOTAL_ITEMS && !S.celebrating) {
      setTimeout(celebrate, 450);
    }
  }

  function onCollectFail(itemId, reason) {
    hiddenItems.delete(itemId);
    // 내가 주웠다고 착각한 것을 되돌리기
    S.collection.delete(itemId);
    persist();
    updateBag();
    toast(reason === 'taken' ? '다른 사람이 먼저 주웠어요' : '지금은 주울 수 없어요');
  }

  /* -------------------------------------------------- 🌾 마을 수확물 함께 리젠 (공용) */
  // 밀·채집물·나무 과일은 이제 서버(VillageRoom worldPicks)가 진짜입니다.
  // 한 사람이 하나를 따면 서버가 60초를 세고, 마을의 모든 화면에서 함께 사라졌다가 함께 다시 자랍니다.
  // S.regen[id] = '다시 자라는 시각(이 기기 시계 ms)'. 서버가 남은 시간(leftMs)을 알려 주면
  // 그만큼을 이 기기 시계에 더해 적으므로, 기기 시계가 조금 달라도 함께 맞습니다.
  // 혼자 둘러보는(오프라인·미리보기) 중에는 이 기기에서만 60초를 셉니다.
  function regenLeftMs(id) {
    const until = Number(S.regen[id] || 0);
    return until > 0 ? Math.max(0, until - Date.now()) : 0;
  }

  function regenReady(id) { return regenLeftMs(id) <= 0; }

  function setRegenLeft(id, leftMs) {
    const left = Math.max(0, Number(leftMs) || 0);
    if (left > 0) S.regen[id] = Date.now() + left;
    else delete S.regen[id];
  }

  // 서버가 내려 준 { id: 남은 ms } — 새로 들어왔을 때 지금 자라고 있는 것만 맞춥니다
  function applyServerWorld(map) {
    const next = {};
    const now = Date.now();
    Object.keys(map && typeof map === 'object' ? map : {}).forEach(function (id) {
      const left = Number(map[id]);
      if (isFinite(left) && left > 0) next[id] = now + left;
    });
    S.regen = next;
    persist();
  }

  // 서버가 "땄다"고 확인해 준 것을 마무리합니다 — id로 밀·채집물·과일을 알아서 가립니다
  function finishWorldPick(id, leftMs) {
    for (let i = 0; i < wheatPlots.length; i++) {
      if (wheatPlots[i].id === id) return finishWheatPick(id, leftMs == null ? WHEAT_REGEN_MS : leftMs);
    }
    for (let i = 0; i < gatherPlots.length; i++) {
      if (gatherPlots[i].id === id) return finishGatherPick(id, gatherPlots[i].item, leftMs == null ? GATHER_REGEN_MS : leftMs);
    }
    for (let i = 0; i < fruitTrees.length; i++) {
      if (fruitTrees[i].id === id) return finishFruitPick(id, fruitTrees[i].fruit, leftMs == null ? FRUIT_REGEN_MS : leftMs);
    }
    return false;
  }

  // 내가 땄다고 생각했는데 서버가 [아직 자라는 중]이라 할 때 — 그 사이 누가 먼저 땄습니다
  function onWorldPickFail(id, leftMs, reason) {
    if (reason === 'slow') {
      // 너무 빨리 연달아 눌렀습니다 — 이 기기에서만 되돌리고 바로 다시 누를 수 있게 합니다
      setRegenLeft(id, 0);
      persist();
      return;
    }
    setRegenLeft(id, leftMs);
    persist();
    toast('아직 자라는 중이에요 · ' + Math.max(1, Math.ceil(regenLeftMs(id) / 1000)) + '초 뒤에 다시 자라요');
  }

  /* ------------------------------------------------------------------ 밀밭 */
  function wheatElapsed(id) {
    return WHEAT_REGEN_MS - regenLeftMs(id);
  }

  function wheatReady(id) {
    return regenReady(id);
  }

  function wheatStage(plot) {
    const e = wheatElapsed(plot.id);
    if (e >= WHEAT_REGEN_MS) return 3;
    if (e > 40000) return 2;
    if (e > 15000) return 1;
    return 0;
  }

  function findNearWheat() {
    if (sceneId !== 'outside') return null;
    let best = null, bestD = WHEAT_RADIUS;
    let fallback = null, fbD = WHEAT_RADIUS;
    for (let i = 0; i < wheatPlots.length; i++) {
      const p = wheatPlots[i];
      const d = Math.hypot(p.x * TILE - self.x, p.y * TILE - (self.y - 2));
      if (d < fbD) { fbD = d; fallback = p; }
      if (wheatReady(p.id) && d < bestD) { bestD = d; best = p; }
    }
    return best || fallback;
  }

  function harvestWheat(plot) {
    if (!plot) return;
    if (!wheatReady(plot.id)) {
      toast('아직 자라는 중이에요 · ' + Math.max(1, Math.ceil(regenLeftMs(plot.id) / 1000)) + '초 뒤에 자라요');
      return;
    }
    // 서버에 알려 마을 모두에게 함께 적용합니다 (혼자 모드면 이 기기에서만)
    if (!net.send({ t: 'world_pick', id: plot.id })) { finishWheatPick(plot.id, WHEAT_REGEN_MS); return; }
    // 누르자마자 사라지고 함께 '자라는 중'으로 — 답이 오면 그때 밀이 쌓입니다
    setRegenLeft(plot.id, WHEAT_REGEN_MS);
    persist();
  }

  // 실제로 밀 한 포기를 땄을 때 (서버 확인 또는 혼자 모드) — 여기서만 수가 늘어납니다
  function finishWheatPick(id, leftMs) {
    setRegenLeft(id, leftMs);
    S.wheatCount += 1;
    persist();
    const plot = wheatPlots.filter(function (p) { return p.id === id; })[0];
    if (plot) burst(plot.x * TILE, plot.y * TILE - 12, '#ffe08a', 12);
    sfx.wheat();
    const left = wheatPlots.filter(function (p) { return wheatReady(p.id); }).length;
    toast('🌾 밀 +1 · 내 밀 ' + S.wheatCount + '개' + (left === 0 ? ' (밭이 잠깐 쉬는 중)' : ''));
    if (S.wheatCount >= WHEAT_GOAL) {
      toast(S.quest === 'done'
        ? '🌾 밀 10개가 모였어요! 빵집 제빵사에게 가서 바게트로 구워 보세요'
        : '🌾 밀을 다 모았어요! 빵집 제빵사에게 가 보세요');
    }
    updateQuestHud();
    return true;
  }

  /* ------------------------------------------------------------------ 지갑·가방·시세 */
  function gatherCount(item) {
    const n = Number(S.inv[item] || 0);
    return isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  function fishBagCount(id) {
    const n = Number(S.fishBag[id] || 0);
    return isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  function fishDef(id) {
    for (let i = 0; i < FISH.length; i++) if (FISH[i].id === id) return FISH[i];
    return null;
  }

  function itemName(kind, id) {
    if (kind === 'fish') { const f = fishDef(id); return f ? f.name : '물고기'; }
    if (kind === 'bread') { const b = BREAD_BY_ID[id]; return b ? b.name : '빵'; }
    if (id === CHURU) return '고양이 간식 츄르';
    return (GATHER_ITEMS[id] || {}).name || '채집물';
  }

  // 🥖 빵은 가방(S.inv)에 담기는 물건입니다 — id를 주면 그 빵만, 없으면 모든 빵의 합계.
  function breadCount(id) {
    if (id) return gatherCount(id);
    let n = 0;
    BREADS.forEach(function (b) { n += gatherCount(b.id); });
    return n;
  }

  // 목록에 보여 줄 빵 한 줄 — [{ kind: 'bread', id, count }] 들을 만듭니다.
  function breadRows() {
    const rows = [];
    BREADS.forEach(function (b) {
      const c = gatherCount(b.id);
      if (c > 0) rows.push({ kind: 'bread', id: b.id, count: c });
    });
    return rows;
  }

  function bagTotal() {
    let n = 0;
    GATHER_ITEMS_IDS.forEach(function (id) { n += gatherCount(id); });
    FISH.forEach(function (f) { n += fishBagCount(f.id); });
    n += breadCount();
    return n;
  }

  function updateWallet() {
    if (dom.coinCount) dom.coinCount.textContent = String(S.coins);
    if (dom.coinChip) dom.coinChip.title = '보유 코인 ' + S.coins + '코인';
    if (dom.shopCoins) dom.shopCoins.textContent = '🪙 ' + S.coins;
    if (dom.walletCoins) dom.walletCoins.textContent = '🪙 ' + S.coins;
    if (dom.fishHudCount) dom.fishHudCount.textContent = String(S.fishDex.size);
    if (dom.btnFish) dom.btnFish.title = '물고기 도감 ' + S.fishDex.size + '/' + FISH.length;
  }

  function addCoins(n) {
    S.coins = Math.max(0, Math.floor(S.coins + n));
  }

  // 오늘의 1.5배 고가 매입 품목 (날짜마다 바뀝니다)
  function dayNumber() {
    const d = new Date();
    return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
  }

  function hotItemId() {
    const ids = GATHER_ITEMS_IDS.concat(FISH.map(function (f) { return f.id; }));
    if (!ids.length) return null;
    const n = ART.hash2(dayNumber(), 29, 71);
    return ids[Math.min(ids.length - 1, Math.floor(n * ids.length))];
  }

  function basePrice(kind, id) {
    if (kind === 'fish') { const f = fishDef(id); return f ? f.price : 0; }
    if (kind === 'bread') { const b = BREAD_BY_ID[id]; return b ? b.price : 0; }
    return (GATHER_ITEMS[id] || {}).price || 0;
  }

  function sellPrice(kind, id) {
    const base = basePrice(kind, id);
    return id === hotItemId() ? Math.round(base * 1.5) : base;
  }

  function kindOf(id) {
    if (GATHER_ITEMS[id]) return 'gather';
    if (BREAD_BY_ID[id]) return 'bread';
    return 'fish';
  }

  function sellOne(kind, id) {
    const have = kind === 'fish' ? fishBagCount(id)
      : kind === 'bread' ? breadCount(id) : gatherCount(id);
    if (have <= 0) { toast('가방에 없는 물건이에요'); return 0; }
    const price = sellPrice(kind, id);
    if (kind === 'fish') S.fishBag[id] = have - 1;
    else S.inv[id] = have - 1;
    addCoins(price);
    persist(); updateBag(); renderShopIfOpen(); renderWalletIfOpen();
    sfx.pickup();
    toast('🪙 +' + price + ' · ' + itemName(kind, id) + josa(itemName(kind, id), '을', '를') + ' 팔았어요');
    return price;
  }

  function sellStack(kind, id) {
    const c = kind === 'fish' ? fishBagCount(id)
      : kind === 'bread' ? breadCount(id) : gatherCount(id);
    if (!c) return 0;
    const price = sellPrice(kind, id) * c;
    if (kind === 'fish') S.fishBag[id] = 0;
    else S.inv[id] = 0;
    addCoins(price);
    persist(); updateBag(); renderShopIfOpen(); renderWalletIfOpen();
    sfx.pickup();
    toast('🪙 +' + price.toLocaleString() + ' · ' + itemName(kind, id) + ' ' + c + '개를 팔았어요');
    return price;
  }

  function sellEverything() {
    let total = 0, n = 0;
    GATHER_ITEMS_IDS.forEach(function (id) {
      const c = gatherCount(id);
      if (!c) return;
      total += sellPrice('gather', id) * c;
      n += c;
      S.inv[id] = 0;
    });
    FISH.forEach(function (f) {
      const c = fishBagCount(f.id);
      if (!c) return;
      total += sellPrice('fish', f.id) * c;
      n += c;
      S.fishBag[f.id] = 0;
    });
    // 🥖 빵도 가방에 든 물건이라 '가방 전부 팔기'에 함께 포함합니다.
    BREADS.forEach(function (b) {
      const c = gatherCount(b.id);
      if (!c) return;
      total += sellPrice('bread', b.id) * c;
      n += c;
      S.inv[b.id] = 0;
    });
    if (!total) { toast('팔 것이 없어요'); return 0; }
    addCoins(total);
    persist(); updateBag(); renderShopIfOpen(); renderWalletIfOpen();
    sfx.fanfare();
    toast('🪙 +' + total.toLocaleString() + ' · 가방을 비우고 ' + n + '개를 팔았어요');
    return total;
  }

  function buyStock(id) {
    const row = STOCK.concat(WORKSHOP_STOCK).filter(function (s) { return s.id === id; })[0];
    if (!row) return false;
    if (row.kind === 'rod' && S.rod) { toast('낚시대는 이미 가지고 있어요'); return false; }
    if (row.kind === 'hoe' && S.hoe) { toast('호미는 이미 가지고 있어요'); return false; }
    if (row.kind === 'hat' && S.hats.has(row.id)) { toast('이미 가지고 있는 모자예요'); return false; }
    if (row.kind === 'outfit' && S.outfits.has(row.id)) { toast('이미 가지고 있는 의상이에요'); return false; }
    if (row.kind === 'wall' && S.wallOwned.has(row.item)) { toast('이미 가지고 있는 벽지예요'); return false; }
    if (row.kind === 'floor' && S.floorOwned.has(row.item)) { toast('이미 가지고 있는 바닥재예요'); return false; }
    if (row.kind === 'churu' && gatherCount(CHURU) >= 20) {
      toast('츄르는 20개까지 챙길 수 있어요 · 고양이에게 먼저 먹여 주세요');
      return false;
    }
    if (S.coins < row.price) {
      toast('코인이 ' + (row.price - S.coins) + '개 모자라요. 채집물이나 물고기를 팔아 보세요');
      return false;
    }
    addCoins(-row.price);
    if (row.kind === 'rod') S.rod = true;
    else if (row.kind === 'hoe') S.hoe = true;
    else if (row.kind === 'churu') S.inv[CHURU] = gatherCount(CHURU) + 1;
    else if (row.kind === 'ticket') S.tickets[row.item] = ticketCount(row.item) + 1;
    else if (row.kind === 'hat') S.hats.add(row.id);
    else if (row.kind === 'outfit') S.outfits.add(row.id);
    else if (row.kind === 'wall') S.wallOwned.add(row.item);
    else if (row.kind === 'floor') S.floorOwned.add(row.item);
    else S.owned[id] = (S.owned[id] || 0) + 1;
    persist(); updateBag(); renderShopIfOpen(); renderWalletIfOpen(); renderWorkshopIfOpen();
    if (row.kind === 'rod') {
      sfx.fanfare();
      toast('🎣 낚시대를 샀어요! 연못가에서 낚시해 보세요');
    } else if (row.kind === 'hoe') {
      sfx.fanfare();
      toast('🌱 호미를 샀어요! 오른쪽 텃밭 빈 밭에서 [심기]를 눌러 보세요');
    } else if (row.kind === 'churu') {
      sfx.pickup();
      toast('🐱 츄르를 샀어요 (가방 ' + gatherCount(CHURU) + '개) · 우물가 고양이에게 줘 보세요');
    } else if (row.kind === 'ticket') {
      sfx.fanfare();
      toast('🎫 ' + row.name + josa(row.name, '을', '를') + ' 샀어요 · 내 캐릭터 창에서 쓸 수 있어요 (보유 ' + ticketCount(row.item) + '장)');
    } else if (row.kind === 'hat') {
      // 산 모자는 바로 써 보고, 내 캐릭터 창에서 언제든 바꿀 수 있게 합니다.
      equipHat(row.id);
      sfx.fanfare();
      toast('🎩 ' + row.name + josa(row.name, '을', '를') + ' 샀어요! 바로 써 봤어요 · 내 캐릭터 창에서 바꿀 수 있어요');
    } else if (row.kind === 'outfit') {
      // 산 의상은 바로 입어 보고, 내 캐릭터 창 옷장에서 언제든 갈아입을 수 있게 합니다.
      equipOutfit(row.id);
      sfx.fanfare();
      toast('👕 ' + row.name + josa(row.name, '을', '를') + ' 샀어요! 바로 입어 봤어요 · 내 캐릭터 창에서 바꿀 수 있어요');
    } else if (row.kind === 'wall' || row.kind === 'floor') {
      // 산 벽지·바닥재는 바로 적용해 보고, 내 집에서 언제든 다시 바꿀 수 있게 합니다.
      const house = myHouseHere() ? sceneId : (myHouse() || '');
      sfx.fanfare();
      if (house) {
        applyDecor(row.kind, row.item, house);
        toast((row.kind === 'wall' ? '🧱 ' : '🪵 ') + row.name + josa(row.name, '을', '를') +
          ' 샀어요! ' + houseName(house) + '에 바로 적용했어요 · 집 안 [🎨 벽지·바닥]에서 바꿀 수 있어요');
      } else {
        toast((row.kind === 'wall' ? '🧱 ' : '🪵 ') + row.name + josa(row.name, '을', '를') +
          ' 샀어요 · 내 집에서 [🎨 벽지·바닥]으로 바꿔 보세요');
      }
    } else {
      sfx.pickup();
      toast(row.name + josa(row.name, '을', '를') + ' 샀어요 · 내 집에서 놓아 보세요');
    }
    return true;
  }

  /* ------------------------------------------------------------------ 잡화점 화면 */
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function iconCanvas(id, px) {
    const cv = document.createElement('canvas');
    cv.width = 16; cv.height = 16;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(ART.itemCanvas(id), 0, 0);
    cv.style.width = px + 'px';
    cv.style.height = px + 'px';
    return cv;
  }

  // 목록 한 줄의 아이콘 칸 — 채집물·물고기·빵 모두 도트 그림(art.js drawItem)으로 그립니다.
  function iconWrapFor(id, px) {
    const wrap = el('div', 'icon-wrap');
    wrap.appendChild(iconCanvas(id, px || 30));
    return wrap;
  }

  function furnCanvas(id, px, rot) {
    const sp = ART.furnitureSprite(id, rot || 0);
    if (!sp) return null;
    const cv = document.createElement('canvas');
    cv.width = sp.canvas.width; cv.height = sp.canvas.height;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(sp.canvas, 0, 0);
    const k = px / Math.max(cv.width, cv.height, 1);
    cv.style.width = Math.round(cv.width * k) + 'px';
    cv.style.height = Math.round(cv.height * k) + 'px';
    return cv;
  }

  // 모자 아이콘 — 내 캐릭터가 그 모자를 쓴 모습을 도트로 그립니다.
  function hatIconCanvas(id, px, avatarIndex, outfitId, hairStyle, hairColor) {
    if (!HAT_SPRITES) return null;
    const src = HAT_SPRITES.worn(id, avatarIndex | 0, 'down', outfitId || '', hairStyle || '', hairColor || '');
    if (!src) return null;
    const cv = document.createElement('canvas');
    cv.width = src.width; cv.height = src.height;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0);
    const k = px / Math.max(cv.height, 1);
    cv.style.width = Math.round(cv.width * k) + 'px';
    cv.style.height = Math.round(cv.height * k) + 'px';
    return cv;
  }

  // 👕 의상 아이콘 — 내 캐릭터가 그 옷을 입은 모습(지금 쓴 모자까지)을 도트로 그립니다.
  function outfitIconCanvas(id, px, avatarIndex, hairStyle, hairColor) {
    const src = SPR.lookPreview(avatarIndex | 0, id, hairStyle || '', hairColor || '', 'down');
    if (!src) return null;
    const cv = document.createElement('canvas');
    cv.width = src.width; cv.height = src.height;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0);
    if (S.hat && HAT_SPRITES) {
      const hs = HAT_SPRITES.canvas(S.hat, 'down');
      if (hs) g.drawImage(hs, 0, 0);
    }
    const k = px / Math.max(cv.height, 1);
    cv.style.width = Math.round(cv.width * k) + 'px';
    cv.style.height = Math.round(cv.height * k) + 'px';
    return cv;
  }

  let shopTab = 'sell';
  let shopCat = SHOP_CATS.some(function (c) { return c.id === S.shopCat; }) ? S.shopCat : SHOP_CATS[0].id;

  function openShop(tab, cat) {
    if (!S.joined) return;
    shopTab = tab === 'buy' ? 'buy' : 'sell';
    if (cat && SHOP_CATS.some(function (c) { return c.id === cat; })) shopCat = cat;
    renderShop();
    dom.shopModal.hidden = false;
    S.shopOpen = true;
    walkPath = null;
    setChatOpen(false);
  }

  function closeShop() {
    dom.shopModal.hidden = true;
    S.shopOpen = false;
  }

  function setShopTab(tab) {
    shopTab = tab === 'buy' ? 'buy' : 'sell';
    renderShop();
  }

  function setShopCat(cat) {
    if (!SHOP_CATS.some(function (c) { return c.id === cat; })) return;
    shopCat = cat;
    S.shopCat = cat;
    persist();
    renderShop();
  }

  function renderShopIfOpen() {
    if (S.shopOpen) renderShop();
  }

  function renderShop() {
    updateWallet();
    dom.shopTabSell.classList.toggle('active', shopTab === 'sell');
    dom.shopTabBuy.classList.toggle('active', shopTab === 'buy');
    dom.shopTabSell.setAttribute('aria-selected', String(shopTab === 'sell'));
    dom.shopTabBuy.setAttribute('aria-selected', String(shopTab === 'buy'));
    dom.shopSellPane.hidden = shopTab !== 'sell';
    dom.shopBuyPane.hidden = shopTab !== 'buy';
    if (shopTab === 'sell') renderSell();
    else renderBuy();
  }

  function renderSell() {
    dom.sellList.innerHTML = '';
    dom.priceTable.innerHTML = '';
    const hot = hotItemId();
    if (hot) {
      const hk = kindOf(hot);
      const base = basePrice(hk, hot);
      dom.hotNote.hidden = false;
      dom.hotNote.textContent = '🔥 오늘은 ' + itemName(hk, hot) + josa(itemName(hk, hot), '을', '를') +
        ' 1.5배로 사드려요 (' + base + ' → ' + Math.round(base * 1.5) + '코인)';
    } else {
      dom.hotNote.hidden = true;
      dom.hotNote.textContent = '';
    }
    const rows = [];
    GATHER_ITEMS_IDS.forEach(function (id) {
      const c = gatherCount(id);
      if (c > 0) rows.push({ kind: 'gather', id: id, count: c });
    });
    FISH.forEach(function (f) {
      const c = fishBagCount(f.id);
      if (c > 0) rows.push({ kind: 'fish', id: f.id, count: c });
    });
    // 빵집에서 구운 바게트·소금빵은 잡화점 상인에게 1개 250코인(고정가)에 팔 수 있어요.
    breadRows().forEach(function (r) { rows.push(r); });

    if (!rows.length) {
      dom.sellList.appendChild(el('p', 'shop-empty', '가방이 비어 있어요. 마을의 과일·야채를 캐거나 연못에서 물고기를 낚아 보세요.'));
    }
    rows.forEach(function (r) {
      const price = sellPrice(r.kind, r.id);
      const name = itemName(r.kind, r.id);
      const row = el('div', 'shop-row');
      const wrap = iconWrapFor(r.id, 30);
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', name));
      const meta = el('div', 'meta');
      meta.appendChild(el('span', 'price', price + '코인'));
      if (r.id === hot) meta.appendChild(el('span', 'hot', ' · 오늘 1.5배'));
      if (r.kind === 'bread') meta.appendChild(el('span', 'desc', ' · 고정가'));
      meta.appendChild(el('span', 'have', ' · 가방 ' + r.count + '개'));
      info.appendChild(meta);
      const act = el('div', 'act');
      const one = el('button', 'mini', '1개');
      one.addEventListener('click', function () { sellOne(r.kind, r.id); });
      act.appendChild(one);
      if (r.count > 1) {
        const all = el('button', 'mini accent', '전부');
        all.addEventListener('click', function () { sellStack(r.kind, r.id); });
        act.appendChild(all);
      }
      row.appendChild(wrap); row.appendChild(info); row.appendChild(act);
      dom.sellList.appendChild(row);
    });

    dom.sellAllBtn.disabled = bagTotal() === 0;
    fillPriceTable(dom.priceTable);
  }

  // 오늘의 시세표 — 파는 사람(잡화점 안)과 보는 사람(지갑) 모두 같은 표를 씁니다.
  function priceCell(name, price, isHot) {
    const cell = el('div', 'price-cell');
    const label = el('span', isHot ? 'fire' : null, (isHot ? '🔥 ' : '') + name);
    cell.appendChild(label);
    const b = el('b', isHot ? 'hot' : null, (isHot ? Math.round(price * 1.5) : price) + '코인');
    cell.appendChild(b);
    return cell;
  }

  function fillPriceTable(root) {
    if (!root) return;
    root.innerHTML = '';
    const hot = hotItemId();
    GATHER_ITEMS_IDS.forEach(function (id) {
      root.appendChild(priceCell(GATHER_ITEMS[id].name, GATHER_ITEMS[id].price, id === hot));
    });
    FISH.forEach(function (f) {
      root.appendChild(priceCell(f.name, f.price, f.id === hot));
    });
    // 빵집 바게트·소금빵은 날짜와 상관없이 늘 250코인 고정가예요.
    BREADS.forEach(function (b) {
      const bread = el('div', 'price-cell');
      bread.appendChild(el('span', null, b.icon + ' ' + b.name));
      bread.appendChild(el('b', null, b.price + '코인'));
      root.appendChild(bread);
    });
  }

  function hotNoteText() {
    const hot = hotItemId();
    if (!hot) return '';
    const hk = kindOf(hot);
    const base = basePrice(hk, hot);
    return '🔥 오늘은 ' + itemName(hk, hot) + josa(itemName(hk, hot), '을', '를') +
      ' 1.5배로 사드려요 (' + base + ' → ' + Math.round(base * 1.5) + '코인)';
  }

  function renderBuy() {
    dom.buyList.innerHTML = '';
    // 사기 — 도구 / 가구 / 액세서리 / 잡화 네 칸으로 나눠서 보여 줍니다
    if (dom.shopCats) {
      dom.shopCats.innerHTML = '';
      SHOP_CATS.forEach(function (c) {
        const b = el('button', 'shop-cat' + (shopCat === c.id ? ' active' : ''), c.name);
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(shopCat === c.id));
        b.addEventListener('click', function () { setShopCat(c.id); });
        dom.shopCats.appendChild(b);
      });
    }
    const catDef = SHOP_CATS.filter(function (c) { return c.id === shopCat; })[0] || {};
    if (dom.buyCatNote) {
      const extra = shopCat === 'furniture'
        ? ' · 보유한 만큼 여러 개를 놓을 수 있어요'
        : shopCat === 'hat' ? ' · 쓰고 벗는 건 언제든 무료'
        : shopCat === 'outfit' ? ' · 갈아입는 건 언제든 무료'
        : shopCat === 'decor' ? ''
        : shopCat === 'goods' ? ' · 쓰면 줄어드는 물건이에요'
        : '';
      dom.buyCatNote.textContent = (catDef.desc || '') + extra;
    }

    const rows = STOCK.filter(function (s) { return (s.cat || 'goods') === shopCat; });
    if (!rows.length) {
      dom.buyList.appendChild(el('p', 'shop-empty', '지금은 이 칸에 파는 물건이 없어요.'));
      return;
    }

    rows.forEach(function (s) {
      const row = el('div', 'shop-row');
      const wrap = el('div', 'icon-wrap');
      const ownedHat = s.kind === 'hat' && S.hats.has(s.id);
      const ownedOutfit = s.kind === 'outfit' && S.outfits.has(s.id);
      const ownedTool = (s.kind === 'rod' && S.rod) || (s.kind === 'hoe' && S.hoe);
      const ownedDecor = (s.kind === 'wall' && S.wallOwned.has(s.item)) ||
        (s.kind === 'floor' && S.floorOwned.has(s.item));
      if (s.kind === 'rod' || s.kind === 'hoe') wrap.appendChild(iconCanvas(s.id, 30));
      else if (s.kind === 'churu') wrap.appendChild(iconCanvas('churu', 30));
      else if (s.kind === 'ticket') {
        wrap.classList.add('emoji');
        wrap.textContent = s.icon || '🎫';
      } else if (s.kind === 'hat') {
        const hc = hatIconCanvas(s.id, 34, S.avatar, S.outfit, S.hair, S.hairColor);
        if (hc) wrap.appendChild(hc);
        else { wrap.classList.add('emoji'); wrap.textContent = '🎩'; }
      } else if (s.kind === 'outfit') {
        const oc = outfitIconCanvas(s.id, 34, S.avatar, S.hair, S.hairColor);
        if (oc) wrap.appendChild(oc);
        else { wrap.classList.add('emoji'); wrap.textContent = '👕'; }
      } else if (s.kind === 'wall' || s.kind === 'floor') {
        const pc = decorPreviewCanvas(s.kind, s.item, 38);
        if (pc) wrap.appendChild(pc);
        else { wrap.classList.add('emoji'); wrap.textContent = s.icon || '🧱'; }
      } else {
        const c = furnCanvas(s.id, 32);
        if (c) wrap.appendChild(c);
      }
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', s.name + (s.kind === 'furniture' ? ' · ' + FURN[s.id].w + '×' + FURN[s.id].h + '칸' : '')));
      const meta = el('div', 'meta');
      meta.appendChild(el('span', 'price', s.price + '코인'));
      if (s.kind === 'furniture') {
        const n = S.owned[s.id] || 0;
        const placed = placedFor(myHouse() || '').filter(function (f) { return f.id === s.id; }).length;
        meta.appendChild(el('span', 'have', ' · 보유 ' + n + '개' + (placed ? ' (놓은 ' + placed + '개)' : '')));
        meta.appendChild(el('span', 'desc', ' · 산 만큼 여러 개 놓기'));
      }
      if (s.kind === 'churu') {
        meta.appendChild(el('span', 'have', ' · 가방 ' + gatherCount(CHURU) + '개'));
      }
      if (s.kind === 'ticket') {
        meta.appendChild(el('span', 'have', ' · 보유 ' + ticketCount(s.item) + '장'));
      }
      if (s.kind === 'hat') {
        meta.appendChild(el('span', ownedHat ? 'have' : 'desc', ownedHat ? ' · 보유 중' : ' · 한 번 사면 계속 써요'));
      }
      if (s.kind === 'outfit') {
        meta.appendChild(el('span', ownedOutfit ? 'have' : 'desc', ownedOutfit ? ' · 보유 중' : ' · 한 번 사면 계속 입어요'));
      }
      if (s.kind === 'wall' || s.kind === 'floor') {
        meta.appendChild(el('span', ownedDecor ? 'have' : 'desc', ownedDecor ? ' · 보유 중' : ' · 한 번 사면 계속 써요'));
      }
      if (s.desc && s.kind !== 'furniture' && s.kind !== 'hat' && s.kind !== 'outfit' && s.kind !== 'wall' && s.kind !== 'floor') {
        meta.appendChild(el('span', 'desc', (meta.childNodes.length ? ' · ' : '') + s.desc));
      }
      info.appendChild(meta);
      const act = el('div', 'act');
      const bought = ownedHat || ownedOutfit || ownedTool || ownedDecor;
      const b = el('button', bought ? 'mini' : 'mini accent',
        bought ? ((s.kind === 'hat' || s.kind === 'outfit') ? '보유 중' : '가지고 있어요') : '사기');
      b.disabled = bought;
      b.addEventListener('click', function () { buyStock(s.id); });
      act.appendChild(b);
      row.appendChild(wrap); row.appendChild(info); row.appendChild(act);
      dom.buyList.appendChild(row);
    });
  }

  dom.shopClose.addEventListener('click', closeShop);
  dom.shopModal.addEventListener('click', function (e) { if (e.target === dom.shopModal) closeShop(); });
  dom.shopTabSell.addEventListener('click', function () { setShopTab('sell'); });
  dom.shopTabBuy.addEventListener('click', function () { setShopTab('buy'); });
  dom.sellAllBtn.addEventListener('click', function () { sellEverything(); });

  // 📋 오늘의 가격표는 기본으로 접어 둡니다 — 보고 싶은 사람만 펼쳐요 (창이 길어지지 않게)
  let priceTableOpen = false;
  function syncPriceTable() {
    if (!dom.priceTableWrap) return;
    dom.priceTableWrap.hidden = !priceTableOpen;
    if (dom.priceToggle) {
      dom.priceToggle.textContent = priceTableOpen ? '📋 오늘의 가격표 접기 ▴' : '📋 오늘의 가격표 보기 ▾';
      dom.priceToggle.setAttribute('aria-expanded', String(priceTableOpen));
      dom.priceToggle.classList.toggle('open', priceTableOpen);
    }
  }
  if (dom.priceToggle) dom.priceToggle.addEventListener('click', function () {
    priceTableOpen = !priceTableOpen;
    syncPriceTable();
  });
  syncPriceTable();

  /* ------------------------------------------------------------------ 🪑 공방 가구점 화면 */
  // 가구·벽지·바닥재 판매와 집 업그레이드를 털보 아저씨가 맡습니다.
  let workshopCat = 'furniture';

  function openWorkshop(cat) {
    if (!S.joined) return false;
    if (!dom.workshopModal) { toast('공방 가구점 화면을 불러오지 못했어요'); return false; }
    if (cat && WORKSHOP_CATS.some(function (c) { return c.id === cat; })) workshopCat = cat;
    renderWorkshop();
    dom.workshopModal.hidden = false;
    S.workshopOpen = true;
    walkPath = null;
    setChatOpen(false);
    return true;
  }

  function closeWorkshop() {
    if (!dom.workshopModal) return;
    dom.workshopModal.hidden = true;
    S.workshopOpen = false;
  }

  function renderWorkshopIfOpen() {
    if (S.workshopOpen) renderWorkshop();
  }

  function setWorkshopCat(cat) {
    if (!WORKSHOP_CATS.some(function (c) { return c.id === cat; })) return;
    workshopCat = cat;
    renderWorkshop();
  }

  // 공방 아이콘 — 가구·벽지·바닥재 그림을 그대로 보여 줍니다
  function workshopIcon(s) {
    const wrap = el('div', 'icon-wrap');
    if (s.kind === 'wall' || s.kind === 'floor') {
      const pc = decorPreviewCanvas(s.kind, s.item, 38);
      if (pc) wrap.appendChild(pc);
      else { wrap.classList.add('emoji'); wrap.textContent = s.icon || '🧱'; }
    } else {
      const c = furnCanvas(s.id, 32);
      if (c) wrap.appendChild(c);
      else { wrap.classList.add('emoji'); wrap.textContent = '🪑'; }
    }
    return wrap;
  }

  function renderWorkshop() {
    if (!dom.workshopModal) return;
    if (dom.workshopCoins) dom.workshopCoins.textContent = '🪙 ' + S.coins.toLocaleString('ko-KR');
    if (dom.workshopCats) {
      dom.workshopCats.innerHTML = '';
      WORKSHOP_CATS.forEach(function (c) {
        const b = el('button', 'shop-cat' + (workshopCat === c.id ? ' active' : ''), c.name);
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(workshopCat === c.id));
        b.addEventListener('click', function () { setWorkshopCat(c.id); });
        dom.workshopCats.appendChild(b);
      });
    }
    const catDef = WORKSHOP_CATS.filter(function (c) { return c.id === workshopCat; })[0] || {};
    if (dom.workshopCatNote) dom.workshopCatNote.textContent = catDef.desc || '';
    const isUpgrade = workshopCat === 'upgrade';
    if (dom.workshopList) dom.workshopList.hidden = isUpgrade;
    if (dom.workshopUpgrade) dom.workshopUpgrade.hidden = !isUpgrade;
    if (isUpgrade) { renderUpgradePane(); return; }
    if (!dom.workshopList) return;
    dom.workshopList.innerHTML = '';
    const rows = WORKSHOP_STOCK.filter(function (s) { return (s.cat || 'furniture') === workshopCat; });
    if (!rows.length) {
      dom.workshopList.appendChild(el('p', 'shop-empty', '지금은 이 칸에 파는 물건이 없어요.'));
      return;
    }
    rows.forEach(function (s) {
      const row = el('div', 'shop-row');
      row.appendChild(workshopIcon(s));
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', s.name + (s.kind === 'furniture' && FURN[s.id] ? ' · ' + FURN[s.id].w + '×' + FURN[s.id].h + '칸' : '')));
      const meta = el('div', 'meta');
      meta.appendChild(el('span', 'price', s.price + '코인'));
      const ownedDecor = (s.kind === 'wall' && S.wallOwned.has(s.item)) ||
        (s.kind === 'floor' && S.floorOwned.has(s.item));
      if (s.kind === 'furniture') {
        const n = S.owned[s.id] || 0;
        const placed = housePlacedCount(s.id, myHouse() || '');
        meta.appendChild(el('span', 'have', ' · 보유 ' + n + '개' + (placed ? ' (놓은 ' + placed + '개)' : '')));
      } else if (ownedDecor) {
        meta.appendChild(el('span', 'have', ' · 보유 중'));
      } else {
        meta.appendChild(el('span', 'desc', ' · 한 번 사면 계속 써요'));
      }
      info.appendChild(meta);
      const act = el('div', 'act');
      const b = el('button', ownedDecor ? 'mini' : 'mini accent', ownedDecor ? '가지고 있어요' : '사기');
      b.disabled = !!ownedDecor;
      b.addEventListener('click', function () { buyStock(s.id); });
      act.appendChild(b);
      row.appendChild(info); row.appendChild(act);
      dom.workshopList.appendChild(row);
    });
  }

  // 🏡 집 업그레이드 칸 — 지금 층수와 다음 단계, 코인을 보여 줍니다
  function renderUpgradePane() {
    if (!dom.upgradeCard) return;
    const box = dom.upgradeCard;
    box.innerHTML = '';
    const mine = myHouse();
    if (mine && S.coins !== undefined) { /* 코인 표시는 위 지갑에 */ }
    if (!mine) {
      box.appendChild(el('p', 'shop-empty', '아직 내 집이 없어요. 마을에서 빈집 문 옆 표지판을 눌러 집을 먼저 가져오세요.'));
      return;
    }
    const lv = houseLevel(mine);
    const head = el('div', 'upgrade-head');
    head.appendChild(el('div', 'upgrade-house', '🏡 ' + houseName(mine)));
    head.appendChild(el('div', 'upgrade-now', '지금 ' + lv + '층집' + (lv === 1 ? ' · 기본 집' : '') + (lv === 3 ? ' · 다락방까지 있어요' : '')));
    box.appendChild(head);
    const next = lv + 1;
    const info = HOUSE_UPGRADE[next];
    if (!info) {
      box.appendChild(el('p', 'upgrade-done', '이미 3층집이에요! 1층·2층·3층을 각각 가구와 벽지로 꾸며 보세요.'));
      return;
    }
    const card = el('div', 'upgrade-tier');
    card.appendChild(el('div', 'upgrade-name', info.name + ' · ' + info.price.toLocaleString('ko-KR') + '코인'));
    card.appendChild(el('div', 'upgrade-desc', info.desc));
    const can = S.coins >= info.price;
    const b = el('button', 'upgrade-btn' + (can ? '' : ' off'),
      can ? (info.name + '으로 올리기') : ('코인 ' + (info.price - S.coins).toLocaleString('ko-KR') + '개 부족'));
    b.type = 'button';
    b.disabled = !can;
    b.addEventListener('click', function () { upgradeHouse(next); });
    card.appendChild(b);
    box.appendChild(card);
    const third = HOUSE_UPGRADE[3];
    if (next === 2 && third) {
      box.appendChild(el('p', 'upgrade-next', '그다음 ' + third.name + '은 ' + third.price.toLocaleString('ko-KR') + '코인이에요.'));
    }
  }

  // 한 층씩 올립니다 — 코인을 먼저 내고, 서버에 알려 모든 접속자 화면에 바로 반영합니다
  function upgradeHouse(level) {
    const mine = myHouse();
    if (!mine) { toast('먼저 마을에서 내 집을 가져와야 해요'); return false; }
    const info = HOUSE_UPGRADE[level];
    if (!info) return false;
    const cur = houseLevel(mine);
    if (level !== cur + 1) { toast('집은 한 층씩 올릴 수 있어요'); return false; }
    if (S.coins < info.price) { toast('🪙 코인이 ' + (info.price - S.coins).toLocaleString('ko-KR') + '개 모자라요'); return false; }
    addCoins(-info.price);
    S.levels[mine] = level;
    persist();
    applyHouseLevels();
    if (isHouseScene(sceneId) && houseBaseOf(sceneId) === mine) applyDecorToScene();
    net.send({ t: 'house_upgrade', house: mine, level: level });
    sfx.fanfare();
    toast('🏡 ' + houseName(mine) + '이 ' + info.name + '이 되었어요! ' +
      (level === 2 ? '1층 구석 계단을 밟으면 2층 방으로 올라가요' : '2층 구석 계단을 밟으면 다락방으로 올라가요'));
    renderWorkshop();
    updateFurnishButton();
    updateWallet();
    return true;
  }


  if (dom.workshopClose) dom.workshopClose.addEventListener('click', closeWorkshop);
  if (dom.workshopModal) dom.workshopModal.addEventListener('click', function (e) { if (e.target === dom.workshopModal) closeWorkshop(); });

  /* ------------------------------------------------------------------ 내 지갑(변경권 상점·시세표) */
  // 상단 코인 칩/내 캐릭터 창에서는 변경권만 사고, 오늘의 시세는 보기만 합니다.
  // 채집물·물고기 사고팔기와 낚시대·가구 구매는 마을 잡화점 안 상인에게만 있습니다.
  function walletStock() {
    return STOCK.filter(function (s) { return s.kind === 'ticket'; });
  }

  function openWallet() {
    if (!S.joined) return;
    renderWallet();
    dom.walletModal.hidden = false;
    S.walletOpen = true;
    walkPath = null;
    setChatOpen(false);
  }

  function closeWallet() {
    dom.walletModal.hidden = true;
    S.walletOpen = false;
  }

  function renderWalletIfOpen() {
    if (S.walletOpen) renderWallet();
  }

  function renderWallet() {
    updateWallet();
    if (dom.walletCoins) dom.walletCoins.textContent = '🪙 ' + S.coins;
    dom.walletBuyList.innerHTML = '';
    walletStock().forEach(function (s) {
      const row = el('div', 'shop-row');
      const wrap = el('div', 'icon-wrap emoji');
      wrap.textContent = s.icon || '🎫';
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', s.name));
      const meta = el('div', 'meta');
      meta.appendChild(el('span', 'price', s.price + '코인'));
      meta.appendChild(el('span', 'have', ' · 보유 ' + ticketCount(s.item) + '장'));
      if (s.desc) meta.appendChild(el('span', 'desc', ' · ' + s.desc));
      info.appendChild(meta);
      const act = el('div', 'act');
      const b = el('button', 'mini accent', '사기');
      b.addEventListener('click', function () { buyStock(s.id); });
      act.appendChild(b);
      row.appendChild(wrap); row.appendChild(info); row.appendChild(act);
      dom.walletBuyList.appendChild(row);
    });

    const hot = hotNoteText();
    dom.walletHot.hidden = !hot;
    dom.walletHot.textContent = hot;
    fillPriceTable(dom.walletPriceTable);
  }

  if (dom.coinChip) {
    dom.coinChip.addEventListener('click', function () { openWallet(); });
    dom.coinChip.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openWallet(); }
    });
  }
  dom.walletClose.addEventListener('click', closeWallet);
  dom.walletModal.addEventListener('click', function (e) { if (e.target === dom.walletModal) closeWallet(); });

  /* ------------------------------------------------------------------ 물고기 도감 */
  let bookTab = 'items';

  function renderFishBook() {
    dom.fishGrid.innerHTML = '';
    const pondAll = FISH.filter(function (f) { return fishHabitat(f) === 'pond'; });
    const seaAll = FISH.filter(function (f) { return fishHabitat(f) === 'sea'; });
    const seaGot = seaAll.filter(function (f) { return S.fishDex.has(f.id); }).length;
    const pondGot = pondAll.filter(function (f) { return S.fishDex.has(f.id); }).length;
    // 🏞️ 민물·🌊 바다 무리를 나눠서 보여 줍니다
    [['pond', pondAll, pondGot, '🏞️ 연못 · 민물'], ['sea', seaAll, seaGot, '🌊 남쪽 바다']].forEach(function (grp) {
      if (!grp[1].length) return;
      const head = el('div', 'book-group', grp[3] + '  ' + grp[2] + '/' + grp[1].length);
      dom.fishGrid.appendChild(head);
      grp[1].forEach(function (f) {
        const got = S.fishDex.has(f.id);
        const rarity = FISH_RARITY[f.rarity] || { label: '', color: '#8a8a8a' };
        const card = el('div', 'book-card ' + (got ? 'got' : 'locked'));
        const wrap = el('div', 'icon-wrap');
        wrap.appendChild(iconCanvas(f.id, 32));
        const txt = el('div', 'txt');
        const name = el('div', 'name', got ? f.name : '???');
        if (got && rarity.label) {
          const badge = el('span', 'rarity', rarity.label);
          badge.style.background = rarity.color;
          name.appendChild(badge);
        }
        const hab = el('span', 'hab ' + grp[0], grp[0] === 'sea' ? '🌊' : '🏞️');
        name.appendChild(hab);
        txt.appendChild(name);
        txt.appendChild(el('div', 'where', got ? f.price + '코인' : '아직 낚지 못했어요'));
        txt.appendChild(el('div', 'desc', got ? f.desc : (grp[0] === 'sea'
          ? '남쪽 해변 낚시터에서 낚시하면 모습을 보여 줄지도 몰라요.'
          : '연못가 낚시터에서 낚시하면 모습을 보여 줄지도 몰라요.')));
        card.appendChild(wrap); card.appendChild(txt);
        dom.fishGrid.appendChild(card);
      });
    });
    dom.bookFishCount.textContent = String(S.fishDex.size);
    if (dom.bookFishMax) dom.bookFishMax.textContent = String(FISH.length);
    dom.bookFishHint.textContent = S.fishDex.size >= FISH.length
      ? '연못과 바다의 물고기를 모두 만났어요!'
      : '연못과 남쪽 해변 낚시터에서 낚시대를 들고 기다려 보세요';
  }

  function setBookTab(tab) {
    bookTab = tab === 'fish' ? 'fish' : 'items';
    const fish = bookTab === 'fish';
    dom.bookTabItems.classList.toggle('active', !fish);
    dom.bookTabFish.classList.toggle('active', fish);
    dom.bookTabItems.setAttribute('aria-selected', String(!fish));
    dom.bookTabFish.setAttribute('aria-selected', String(fish));
    dom.bookGrid.hidden = fish;
    dom.fishGrid.hidden = !fish;
    dom.bookProgressItems.hidden = fish;
    dom.bookProgressFish.hidden = !fish;
    dom.bookTitle.textContent = fish ? '연못과 바다의 물고기들' : '마을의 소소한 물건들';
    if (fish) renderFishBook();
    else renderBook();
  }

  dom.bookTabItems.addEventListener('click', function () { setBookTab('items'); });
  dom.bookTabFish.addEventListener('click', function () { setBookTab('fish'); });
  dom.btnFish.addEventListener('click', function () {
    S.bookOpen = true;
    dom.bookModal.hidden = false;
    setBookTab('fish');
  });

  /* ------------------------------------------------------------------ 채집 (1분 리젠) */
  function gatherElapsed(id) {
    return GATHER_REGEN_MS - regenLeftMs(id);
  }

  function gatherReady(id) {
    return regenReady(id);
  }

  function findNearGather() {
    if (sceneId !== 'outside') return null;
    let best = null, bestD = GATHER_RADIUS;
    let fallback = null, fbD = GATHER_RADIUS;
    for (let i = 0; i < gatherPlots.length; i++) {
      const p = gatherPlots[i];
      const d = Math.hypot(p.x * TILE - self.x, p.y * TILE - (self.y - 2));
      if (d < fbD) { fbD = d; fallback = p; }
      if (gatherReady(p.id) && d < bestD) { bestD = d; best = p; }
    }
    return best || fallback;
  }

  function harvestGather(plot) {
    if (!plot) return false;
    if (!gatherReady(plot.id)) {
      toast('아직 자라는 중이에요 · ' + Math.max(1, Math.ceil(regenLeftMs(plot.id) / 1000)) + '초 뒤에 열려요');
      return false;
    }
    // 서버에 알려 마을 모두에게 함께 적용합니다 (혼자 모드면 이 기기에서만)
    if (!net.send({ t: 'world_pick', id: plot.id })) { finishGatherPick(plot.id, plot.item, GATHER_REGEN_MS); return true; }
    setRegenLeft(plot.id, GATHER_REGEN_MS);
    persist();
    return true;
  }

  function finishGatherPick(id, item, leftMs) {
    setRegenLeft(id, leftMs);
    if (!GATHER_ITEMS[item]) return false;
    S.inv[item] = gatherCount(item) + 1;
    persist(); updateBag(); renderShopIfOpen();
    const plot = gatherPlots.filter(function (p) { return p.id === id; })[0];
    if (plot) burst(plot.x * TILE, plot.y * TILE - 12, '#ffe08a', 12);
    sfx.wheat();
    const def = GATHER_ITEMS[item] || { name: '채집물' };
    toast((GATHER_ICON[item] || '🌿') + ' ' + def.name + ' +1 · 가방에 담았어요');
    return true;
  }

  function drawGatherTimers() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < gatherPlots.length; i++) {
      const p = gatherPlots[i];
      if (gatherReady(p.id)) continue;
      const left = Math.max(1, Math.ceil((GATHER_REGEN_MS - gatherElapsed(p.id)) / 1000));
      const pt = project(p.x * TILE, p.y * TILE - 22);
      if (pt.x < -40 || pt.x > viewW + 40 || pt.y < -30 || pt.y > viewH + 30) continue;
      const label = '🌱 ' + left + '초';
      ctx.font = FONT_11B;
      const w = ctx.measureText(label).width + 12;
      const x = pt.x - w / 2, y = pt.y - 9;
      ctx.fillStyle = 'rgba(58,47,35,.72)';
      roundRect(x, y, w, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#ffeeb8';
      ctx.fillText(label, pt.x, y + 9.5);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  /* ------------------------------------------------------------------ 🍊 나무 과일 (1분 리젠) */
  // 마을 나무 몇 그루에 귤·사과·배·체리가 열립니다. 다가가 [과일 따기]로 한 개씩 따고,
  // 따면 열매가 사라졌다가 60초 뒤 다시 열립니다. 나무 과일은 밭에 심을 수 없어요.
  function fruitElapsed(id) {
    return FRUIT_REGEN_MS - regenLeftMs(id);
  }

  function fruitReady(id) {
    return regenReady(id);
  }

  function fruitLabel(tree) {
    const def = GATHER_ITEMS[tree.fruit] || { name: '과일' };
    return (GATHER_ICON[tree.fruit] || '🍎') + ' ' + def.name;
  }

  function findNearFruitTree() {
    if (sceneId !== 'outside') return null;
    let best = null, bestD = FRUIT_RADIUS;
    let fallback = null, fbD = FRUIT_RADIUS;
    for (let i = 0; i < fruitTrees.length; i++) {
      const p = fruitTrees[i];
      const d = Math.hypot(p.x * TILE - self.x, p.y * TILE - (self.y - 2));
      if (d < fbD) { fbD = d; fallback = p; }
      if (fruitReady(p.id) && d < bestD) { bestD = d; best = p; }
    }
    return best || fallback;
  }

  function pickFruit(tree) {
    if (!tree) return false;
    if (!fruitReady(tree.id)) {
      toast('아직 열매가 없어요 · ' + Math.max(1, Math.ceil(regenLeftMs(tree.id) / 1000)) + '초 뒤에 다시 열려요');
      return false;
    }
    if (bagTotal() >= BAG_MAX) {
      toast('가방이 가득 찼어요. 잡화점에서 비우고 오세요');
      return false;
    }
    // 서버에 알려 마을 모두에게 함께 적용합니다 (혼자 모드면 이 기기에서만)
    if (!net.send({ t: 'world_pick', id: tree.id })) { finishFruitPick(tree.id, tree.fruit, FRUIT_REGEN_MS); return true; }
    setRegenLeft(tree.id, FRUIT_REGEN_MS);
    persist();
    return true;
  }

  function finishFruitPick(id, fruit, leftMs) {
    setRegenLeft(id, leftMs);
    if (!GATHER_ITEMS[fruit]) return false;
    S.inv[fruit] = gatherCount(fruit) + 1;
    persist(); updateBag(); renderShopIfOpen();
    const tree = fruitTrees.filter(function (p) { return p.id === id; })[0];
    if (tree) burst(tree.x * TILE, tree.y * TILE - 34, '#ffe08a', 12);
    sfx.wheat();
    const label = tree ? fruitLabel(tree) : ((GATHER_ICON[fruit] || '🍎') + ' ' + (GATHER_ITEMS[fruit] || { name: '과일' }).name);
    toast(label + ' +1 · 가방에 담았어요 (1분 뒤 다시 열려요)');
    return true;
  }

  // 열매를 다 딴 나무 위에 남은 시간을 작게 보여 줍니다
  function drawFruitTimers() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < fruitTrees.length; i++) {
      const p = fruitTrees[i];
      if (fruitReady(p.id)) continue;
      const left = Math.max(1, Math.ceil((FRUIT_REGEN_MS - fruitElapsed(p.id)) / 1000));
      const pt = project(p.x * TILE, p.y * TILE - 52);
      if (pt.x < -40 || pt.x > viewW + 40 || pt.y < -30 || pt.y > viewH + 30) continue;
      const label = '🌱 ' + left + '초';
      ctx.font = FONT_11B;
      const w = ctx.measureText(label).width + 12;
      const x = pt.x - w / 2, y = pt.y - 9;
      ctx.fillStyle = 'rgba(58,47,35,.72)';
      roundRect(x, y, w, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#ffeeb8';
      ctx.fillText(label, pt.x, y + 9.5);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  /* ------------------------------------------------------------------ 낚시 */
  let fishing = null;

  function nearFishSpot() {
    if (sceneId !== 'outside') return null;
    let best = null, bestD = FISH_RADIUS;
    scene.objects.forEach(function (o) {
      if (o.kind !== 'fishspot') return;
      const d = Math.hypot(o.x * TILE - self.x, o.y * TILE - (self.y - 2));
      if (d < bestD) { bestD = d; best = o; }
    });
    return best;
  }

  // 낚시터의 서식지 — 바다 낚시터는 바다 물고기만, 연못 낚시터는 민물 물고기만 잡힙니다.
  function fishHabitat(fish) { return fish && fish.hab === 'sea' ? 'sea' : 'pond'; }

  // 잡힐 물고기를 먼저 정합니다 — 서식지 안에서 희귀도 가중치로 뽑은 뒤, 그 희귀도의 대기시간을 씁니다.
  function pickFish(hab) {
    const want = hab === 'sea' ? 'sea' : 'pond';
    const pool0 = FISH.filter(function (f) { return fishHabitat(f) === want; });
    const src = pool0.length ? pool0 : FISH;
    const order = ['common', 'uncommon', 'rare', 'legend'].filter(function (r) {
      return src.some(function (f) { return f.rarity === r; }) && FISH_RARITY[r];
    });
    if (!order.length) return src[0] || null;
    let total = 0;
    order.forEach(function (r) { total += FISH_RARITY[r].weight || 1; });
    let roll = Math.random() * total;
    let rarity = order[order.length - 1];
    for (let i = 0; i < order.length; i++) {
      roll -= FISH_RARITY[order[i]].weight || 1;
      if (roll <= 0) { rarity = order[i]; break; }
    }
    const pool = src.filter(function (f) { return f.rarity === rarity; });
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : src[0];
  }

  function fishWaitRange(rarity) {
    const def = FISH_RARITY[rarity];
    const lo = def ? Number(def.waitMin) : NaN;
    const hi = def ? Number(def.waitMax) : NaN;
    if (isFinite(lo) && isFinite(hi) && lo > 0 && hi >= lo) return [lo, hi];
    return FISH_WAIT_FALLBACK[rarity] || FISH_WAIT_FALLBACK.common;
  }

  function fishWaitMs(fish) {
    const r = fishWaitRange(fish && fish.rarity);
    return Math.round(r[0] + Math.random() * (r[1] - r[0]));
  }

  // 낚시터에서 물이 있는 쪽 (찌를 던질 방향)
  function waterOffset(spot) {
    const tx = Math.floor(spot.x), ty = Math.floor(spot.y);
    // 바다 낚시터는 어느 쪽이든 가까운 바다로 — 모래 위에 서 있어도 물을 향합니다
    const dirs = spot.sea ? [[0, 1], [1, 0], [-1, 0], [0, -1]] : [[0, 1], [0, -1], [1, 0], [-1, 0]];
    for (let i = 0; i < dirs.length; i++) {
      const row = SCENES.outside.map[ty + dirs[i][1]] || '';
      if (row[tx + dirs[i][0]] === '~') return dirs[i];
    }
    return [0, 1];
  }

  function startFishing() {
    if (fishing) { toast('물고기가 오기를 기다리는 중이에요'); return; }
    if (!S.rod) { toast('상점에서 낚시대를 먼저 사야 해요'); sfx.chat(); return; }
    const spot = nearFishSpot();
    if (!spot) { toast('연못가나 바다 낚시터에 가까이 서 주세요'); return; }
    walkPath = null;
    // 낚시터(물 쪽)를 바라봅니다
    self.dir = spot.y * TILE > self.y ? 'down' : 'up';
    if (Math.abs(spot.x * TILE - self.x) > Math.abs(spot.y * TILE - self.y)) {
      self.dir = spot.x * TILE > self.x ? 'right' : 'left';
    }
    const off = waterOffset(spot);
    // 먼저 잡힐 물고기를 정하고, 그 희귀도에 맞는 만큼 기다립니다(일반도 최소 10초).
    const fish = pickFish(spot.sea ? 'sea' : 'pond');
    // 🥐 소금빵 효과가 남아 있으면 기다리는 시간이 절반으로 줄어 입질이 훨씬 빨리 옵니다.
    const biteFast = biteBuffLeft() > 0;
    let wait = Math.max(FISH_WAIT_MIN, fishWaitMs(fish));
    if (biteFast) wait = Math.max(BITE_WAIT_MIN_BUFF, Math.round(wait * BITE_BUFF_MUL));
    const now = performance.now();
    fishing = {
      spot: spot,
      fish: fish,
      sea: !!spot.sea,
      wait: wait,
      bob: { x: spot.x * TILE + off[0] * 15, y: spot.y * TILE + off[1] * 12 },
      t0: now, biteAt: now + wait - 450, end: now + wait, bit: false, hints: 0
    };
    if (biteFast) toast('🥐 소금빵 효과! 입질이 빨리 와요 · 기다리는 시간이 절반이에요');
    else toast(spot.sea ? '🌊 바다로 찌를 던졌어요… 물고기가 올 때까지 천천히 기다려 보세요'
      : '찌를 던졌어요… 물고기가 올 때까지 천천히 기다려 보세요');
    sfx.cast();
  }

  function updateFishing(now) {
    if (!fishing) return;
    // 기다리는 동안 잔잔한 안내 (남은 시간이 느껴지도록 두 번만)
    if (!fishing.bit) {
      const k = (now - fishing.t0) / Math.max(1, fishing.wait || (fishing.end - fishing.t0));
      if (fishing.hints === 0 && k >= 0.32) {
        fishing.hints = 1;
        toast('물결이 잔잔해요… 조금만 더 기다려 봐요');
      } else if (fishing.hints === 1 && k >= 0.7) {
        fishing.hints = 2;
        toast('찌가 살짝 흔들려요… 곧 올 것 같아요');
      }
    }
    if (!fishing.bit && now >= fishing.biteAt) {
      fishing.bit = true;
      toast('입질이 왔다!');
      sfx.bite();
      burst(fishing.bob.x, fishing.bob.y, '#bfe8f4', 8);
    }
    if (now >= fishing.end) {
      const f = fishing.fish || pickFish(fishing.sea ? 'sea' : 'pond');
      fishing = null;
      if (f) awardFish(f);
    }
  }

  function awardFish(f) {
    S.fishBag[f.id] = fishBagCount(f.id) + 1;
    S.fishDex.add(f.id);
    // 🏷️ 실제로 낚아 올린 물고기 한 마리 — 낚시 기록 +1
    bumpTitleCount('fish', 1);
    persist(); updateBag(); renderShopIfOpen();
    if (S.bookOpen) renderFishBook();
    burst(self.x, self.y - 26, '#bfe8f4', 18);
    const rarity = FISH_RARITY[f.rarity] || {};
    toast('🎣 ' + f.name + josa(f.name, '을', '를') + ' 낚았어요! · ' + f.price + '코인');
    if (f.rarity === 'legend') {
      sfx.fanfare();
      net.send({ t: 'rare_fish', fishId: f.id });
      if (!S.connected) appendChat({ system: true, text: self.nickname + '님이 전설의 ' + f.name + josa(f.name, '을', '를') + ' 낚았어요! 🎣' });
    } else if (f.rarity === 'rare') {
      sfx.fanfare();
    } else {
      sfx.pickup();
    }
    return f;
  }

  /* ------------------------------------------------------------------ 🏷️ 칭호 */
  // 농사·낚시·제빵·게임에서 실제로 해 낸 횟수를 세어 두고, 기준에 닿으면 칭호가 열립니다.
  // 달고 있는 칭호는 서버에도 알려 같은 마을 다른 사람의 이름표 옆에도 똑같이 보입니다.
  function titleKindOf(kind) { return TITLE_KINDS[kind] || TITLE_KINDS.farm; }
  function titleCountOf(kind) {
    const k = TITLE_KINDS[kind];
    const n = k ? S[k.key] : 0;
    return Number.isFinite(n) ? n : 0;
  }
  function titleUnlocked(id) {
    const t = TITLE_BY_ID[id];
    return !!t && titleCountOf(t.kind) >= t.need;
  }
  function titleLabel(id) {
    const t = TITLE_BY_ID[id];
    return t ? t.emoji + ' ' + t.name : '';
  }
  function titleKindName(kind) { return titleKindOf(kind).name; }
  function titleUnit(kind) { return titleKindOf(kind).unit; }
  function titleShortUnit(kind) { return titleKindOf(kind).short; }

  // 기록이 하나 늘어날 때마다 부릅니다 — 새로 열린 칭호가 있으면 알려 주고,
  // 아직 아무 칭호도 달고 있지 않으면 그 칭호를 바로 달아 줍니다.
  function bumpTitleCount(kind, n) {
    const k = TITLE_KINDS[kind];
    if (!k) return 0;
    const before = titleCountOf(kind);
    const after = Math.min(999999, before + Math.max(1, Math.floor(Number(n) || 1)));
    S[k.key] = after;
    const opened = TITLES.filter(function (t) {
      return t.kind === kind && before < t.need && after >= t.need;
    });
    let equipped = false;
    if (opened.length) {
      if (!S.title) { S.title = opened[opened.length - 1].id; equipped = true; }
      const names = opened.map(function (t) { return t.emoji + ' ' + t.name; }).join(' · ');
      toast('🏷️ 새 칭호 해금! ' + names + (equipped
        ? ' · 바로 달았어요 · [🏷️ 칭호]에서 바꿀 수 있어요'
        : ' · [🏷️ 칭호]에서 바꿀 수 있어요'));
      sfx.fanfare();
    }
    persist();
    if (equipped) syncTitle();
    else updateTitleChip();
    if (S.titleOpen) renderTitlePanel();
    return S[k.key];
  }

  // 칭호를 달거나([달기]) 벗는다([벗기]) — 연금도 아니고 언제든 바꿀 수 있습니다.
  function equipTitle(id) {
    const next = (typeof id === 'string' && TITLE_BY_ID[id] && titleUnlocked(id)) ? id : '';
    if (S.title === next) return S.title;
    S.title = next;
    persist();
    syncTitle();
    toast(next ? '🏷️ 칭호를 달았어요 · ' + titleLabel(next) : '🏷️ 칭호를 벗었어요');
    sfx.chat();
    return S.title;
  }

  // 달고 있는 칭호를 내 화면과 서버(다른 사람 화면)에 함께 알립니다
  function syncTitle() {
    self.title = S.title;
    net.send({ t: 'title', title: S.title });
    updateTitleChip();
    if (S.titleOpen) renderTitlePanel();
  }

  function updateTitleChip() {
    if (!dom.btnTitle) return;
    const t = TITLE_BY_ID[S.title] || null;
    dom.btnTitle.setAttribute('aria-pressed', t ? 'true' : 'false');
    dom.btnTitle.title = t ? ('지금 칭호 · ' + t.emoji + ' ' + t.name) : '아직 단 칭호가 없어요';
    const ico = dom.btnTitle.querySelector('.t-ico');
    if (ico) ico.textContent = t ? t.emoji : '🏷️';
  }

  function renderTitlePanel() {
    if (!dom.titleList) return;
    if (dom.titleFarmCount) dom.titleFarmCount.textContent = String(titleCountOf('farm'));
    if (dom.titleFishCount) dom.titleFishCount.textContent = String(titleCountOf('fish'));
    if (dom.titleBakeCount) dom.titleBakeCount.textContent = String(titleCountOf('bake'));
    if (dom.titleGameCount) dom.titleGameCount.textContent = String(titleCountOf('game'));
    if (dom.titleHoldemCount) dom.titleHoldemCount.textContent = String(titleCountOf('holdem'));
    dom.titleList.innerHTML = '';
    // 달고 있는 칭호가 있으면 맨 위에 [칭호 없음]으로 벗을 수 있게
    if (S.title) {
      const off = el('div', 'title-row bare');
      off.appendChild(el('div', 'title-mark', '🚫'));
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', '칭호 없음'));
      info.appendChild(el('div', 'meta', '이름표에 칭호를 달지 않아요'));
      off.appendChild(info);
      const act = el('div', 'act');
      const b = el('button', 'mini', '벗기');
      b.addEventListener('click', function () { equipTitle(''); });
      act.appendChild(b);
      off.appendChild(act);
      dom.titleList.appendChild(off);
    }
    TITLE_KIND_ORDER.forEach(function (kind) {
      const k = titleKindOf(kind);
      dom.titleList.appendChild(el('p', 'title-group', k.icon + ' ' + k.name + ' 칭호'));
      const have = titleCountOf(kind);
      TITLES.filter(function (t) { return t.kind === kind; }).forEach(function (t) {
        const got = have >= t.need;
        const wearing = S.title === t.id;
        const row = el('div', 'title-row' + (got ? '' : ' locked') + (wearing ? ' wearing' : ''));
        row.dataset.title = t.id;
        row.dataset.kind = kind;
        row.appendChild(el('div', 'title-mark', t.emoji));
        const info = el('div', 'info');
        const nameLine = el('div', 'name', t.name);
        if (wearing) nameLine.appendChild(el('span', 'wearing-tag', '착용 중'));
        info.appendChild(nameLine);
        info.appendChild(el('div', 'meta', titleKindName(kind) + ' ' + t.need + titleUnit(kind)
          + (got ? ' · 해금' : ' · ' + (t.need - have) + titleShortUnit(kind) + ' 남음')));
        const bar = el('div', 'title-bar');
        const fill = el('i');
        fill.style.width = Math.round(Math.min(1, have / t.need) * 100) + '%';
        fill.style.background = k.bar;
        bar.appendChild(fill);
        info.appendChild(bar);
        row.appendChild(info);
        const act = el('div', 'act');
        const b = el('button', 'mini' + (got ? ' accent' : ''), got ? (wearing ? '착용 중' : '달기') : '🔒');
        b.disabled = !got || wearing;
        b.addEventListener('click', function () { equipTitle(t.id); });
        act.appendChild(b);
        row.appendChild(act);
        dom.titleList.appendChild(row);
      });
    });
    if (dom.titleNote) {
      const bits = [];
      TITLE_KIND_ORDER.forEach(function (kind) {
        const have = titleCountOf(kind);
        const next = TITLES.filter(function (t) { return t.kind === kind && have < t.need; })[0];
        if (next) bits.push(titleKindName(kind) + ' ' + (next.need - have) + titleShortUnit(kind));
      });
      dom.titleNote.textContent = bits.length
        ? '다음 칭호까지 ' + bits.join(' · ') + ' 남았어요. 밭에 작물을 심을 때·물고기를 낚을 때·빵을 구울 때·게임(마피아·술래잡기) 한 판을 마칠 때·홀덤 한 판을 마칠 때마다 1씩 쌓여요.'
        : '모든 칭호를 다 모았어요! 이제 마음에 드는 칭호를 골라 달아 보세요.';
    }
  }

  function openTitlePanel() {
    if (!S.joined) { toast('마을에 들어가면 칭호를 볼 수 있어요'); return; }
    renderTitlePanel();
    dom.titleModal.hidden = false;
    S.titleOpen = true;
  }
  function closeTitlePanel() {
    dom.titleModal.hidden = true;
    S.titleOpen = false;
  }
  if (dom.btnTitle) dom.btnTitle.addEventListener('click', function () {
    if (S.titleOpen) closeTitlePanel(); else openTitlePanel();
  });
  if (dom.titleClose) dom.titleClose.addEventListener('click', closeTitlePanel);
  if (dom.titleModal) dom.titleModal.addEventListener('click', function (e) { if (e.target === dom.titleModal) closeTitlePanel(); });
  updateTitleChip();

  /* ------------------------------------------------------------------ 내 집 가구 */
  let placing = null;      // { id, from: {x,y}|null }
  let placeGhost = null;   // { x, y, ok }
  let placeDrag = null;    // { id, x, y, tx, ty, moved } — 손가락으로 끌어 미리보기를 옮기는 중

  function placedFor(house) {
    const list = S.placed[house];
    return Array.isArray(list) ? list : [];
  }

  function placedCount(id, house) {
    return placedFor(house).filter(function (f) { return f.id === id; }).length;
  }

  // 🏡 그 집의 모든 층(1층·2층·3층)에 놓인 같은 가구의 수 — 층마다 따로 놓아도 보유 수량을 넘지 않게
  function housePlacedCount(id, house) {
    const base = houseBaseOf(house) || house;
    if (!base) return 0;
    let n = 0;
    for (let f = 1; f <= 3; f++) {
      const key = f === 1 ? base : base + '-' + f;
      n += placedCount(id, key);
    }
    return n;
  }

  function rebuildFurnSolid() {
    furnSolid = new Set();
    const list = placedFor(sceneId);
    list.forEach(function (f) {
      const def = FURN[f.id];
      if (!def || def.flat) return;
      const span = furnSize(f);
      for (let dy = 0; dy < span.h; dy++) {
        for (let dx = 0; dx < span.w; dx++) {
          const tx = f.x + dx, ty = f.y + dy;
          if (tx >= 0 && ty >= 0 && tx < scene.width && ty < scene.height) {
            furnSolid.add(ty * scene.width + tx);
          }
        }
      }
    });
    // 방에 놓인 가구는 보유 수량에도 반영 (기본 책장·화분 포함)
    syncOwnedFromPlaced();
  }

  // 내 집에 이미 놓여 있는 가구는 보유 수량에도 들어 있게 맞춥니다.
  // (예전에 벽에 고정돼 있던 책장·화분처럼 서버가 기본으로 넣어 준 가구도 다시 꺼내 쓸 수 있도록)
  function syncOwnedFromPlaced() {
    const mine = myHouse();
    if (!mine) return;
    const counts = {};
    // 🏡 층별로 놓은 가구를 모두 셀니다 (1층·2층·3층 합계)
    for (let f = 1; f <= 3; f++) {
      const key = f === 1 ? mine : mine + '-' + f;
      placedFor(key).forEach(function (it) {
        if (!FURN[it.id]) return;
        counts[it.id] = (counts[it.id] || 0) + 1;
      });
    }
    let changed = false;
    Object.keys(counts).forEach(function (id) {
      if ((S.owned[id] || 0) < counts[id]) { S.owned[id] = counts[id]; changed = true; }
    });
    if (changed) persist();
  }

  // 계단이 차지하는 칸 — 바닥에는 계단만 놓입니다 (가구는 비켜 놓습니다)
  function stairReserveCells(house) {
    const out = new Set();
    if (!isHouseScene(house)) return out;
    const sc = SCENES[house];
    if (!sc) return out;
    const W = sc.width;
    const add = function (x0, y0, x1, y1) {
      for (let ty = Math.max(3, Math.floor(y0)); ty <= Math.floor(y1); ty++) {
        for (let tx = Math.max(0, Math.floor(x0)); tx <= Math.min(W - 1, Math.floor(x1)); tx++) {
          out.add(ty * W + tx);
        }
      }
    };
    const floor = houseFloorOf(house);
    const lv = houseLevel(house);
    if (floor === 1) {
      if (lv >= 2) add(11.0, 7.9, 13.9, 9.9);      // 1층 → 2층 계단(오른쪽 아래)
    } else if (floor === 2) {
      add(10.8, 7.9, 13.9, 9.9);                    // 2층 → 1층 계단
      if (lv >= 3) add(0.4, 7.8, 3.2, 9.9);         // 2층 → 3층 계단
    } else if (floor === 3) {
      add(0.4, 7.8, 3.2, 9.9);                      // 3층 → 2층 계단
    }
    return out;
  }

  // 계단 자리에 놓여 있던 가구를 가장 가까운 빈 자리로 옮깁니다 (집 주인 화면에서만)
  function dislodgeFromStairs(house) {
    if (!isHouseScene(house) || sceneId !== house) return false;
    const reserve = stairReserveCells(house);
    if (!reserve.size) return false;
    const list = placedFor(house);
    if (!list.length) return false;
    const W = scene.width;
    const occOf = function (arr) {
      const occ = new Set();
      arr.forEach(function (f) {
        const def = FURN[f.id];
        if (!def || def.flat) return;
        const span = furnSize(f);
        for (let dy = 0; dy < span.h; dy++) for (let dx = 0; dx < span.w; dx++) occ.add((f.y + dy) * W + (f.x + dx));
      });
      return occ;
    };
    const keep = [];
    let moved = 0;
    list.forEach(function (f) {
      const span = furnSize(f);
      let hit = false;
      for (let dy = 0; dy < span.h && !hit; dy++) {
        for (let dx = 0; dx < span.w; dx++) {
          if (reserve.has((f.y + dy) * W + (f.x + dx))) { hit = true; break; }
        }
      }
      if (!hit) { keep.push(f); return; }
      const occ = occOf(keep);
      const cands = [];
      for (let y = scene.wallRows; y + span.h <= scene.height; y++) {
        for (let x = 0; x + span.w <= scene.width; x++) {
          let bad = false;
          for (let dy = 0; dy < span.h && !bad; dy++) {
            for (let dx = 0; dx < span.w; dx++) {
              const key = (y + dy) * W + (x + dx);
              if (occ.has(key) || reserve.has(key) || solidAt(x + dx, y + dy)) { bad = true; break; }
            }
          }
          if (!bad) cands.push({ x: x, y: y, d: Math.abs(x - f.x) + Math.abs(y - f.y) });
        }
      }
      cands.sort(function (a, b) { return a.d - b.d; });
      if (cands.length) {
        keep.push({ id: f.id, x: cands[0].x, y: cands[0].y, rot: furnRot(f.rot) });
        moved++;
      } else {
        keep.push(f);   // 빈 자리가 없으면 그대로 둡니다
      }
    });
    if (!moved) return false;
    S.placed[house] = keep;
    rebuildFurnSolid();
    persist();
    sendFurniture(house);
    toast('🏡 계단이 생겨서 그 자리에 있던 가구를 옮겨 두었어요');
    return true;
  }

  function canDecorate() {
    return scene.interior && !!myHouseHere();
  }

  function updateFurnishButton() {
    if (!dom.furnishBtn) return;
    dom.furnishBtn.hidden = !canDecorate();
    dom.furnishBtn.setAttribute('aria-label', canDecorate() ? '가구 배치 열기' : '가구 배치');
    updateDecorButton();
    syncChatTop();
  }

  /* ------------------------------------------------------------------ 🧱 벽지·바닥재 */
  // 집 주인이 보유한 벽지·바닥재를 골라 바로 적용합니다. 적용 결과는 서버가 집별로 기억해
  // 다른 사람이 놀러 와도 그대로 보이고, 새로고침해도 유지됩니다.
  let decorTab = 'wall';

  function decorListFor(kind) { return kind === 'floor' ? FLOORS : WALLPAPERS; }

  // 미리보기 — 작은 방(벽 2줄 + 바닥 3줄)을 실제 무늬 그대로 그립니다
  function decorPreviewCanvas(kind, id, px) {
    const th = { wall: '#f2e1c6', wall2: '#e8d5b6', trim: '#a0784f',
      floorBase: '#c99b6c', wallStyle: 'stripe', floorStyle: 'plank' };
    const cur = decorOf(isHouseScene(sceneId) ? sceneId : '') || {};
    const wallId = kind === 'wall' ? id : (cur.wall || DEFAULT_WALL);
    const floorId = kind === 'floor' ? id : (cur.floor || DEFAULT_FLOOR);
    const w = WALL_BY_ID[wallId];
    const f = FLOOR_BY_ID[floorId];
    if (w) { th.wall = w.wall; th.wall2 = w.wall2; th.trim = w.trim || th.trim; th.wallStyle = w.style; }
    if (f) { th.floorBase = f.base; th.floorStyle = f.style; }
    const map = [];
    for (let y = 0; y < 5; y++) {
      let row = '';
      for (let x = 0; x < 5; x++) row += (y < 2 ? 'W' : 'w');
      map.push(row);
    }
    const sc = { width: 5, height: 5, map: map, interior: true, wallRows: 2, theme: th };
    const full = ART.buildGround(sc);
    const cv = document.createElement('canvas');
    cv.width = full.width; cv.height = full.height;
    cv.getContext('2d').drawImage(full, 0, 0);
    cv.style.width = px + 'px';
    cv.style.height = px + 'px';
    cv.style.imageRendering = 'pixelated';
    return cv;
  }

  function updateDecorButton() {
    if (!dom.decorBtn) return;
    dom.decorBtn.hidden = !canDecorate();
  }

  function openDecor() {
    if (!S.joined) return;
    if (!canDecorate()) { toast('내 집에서만 벽지·바닥재를 바꿀 수 있어요'); return; }
    if (placing) cancelPlace(true);
    renderDecor();
    dom.decorModal.hidden = false;
    S.decorOpen = true;
    walkPath = null;
    setChatOpen(false);
  }

  function closeDecor() {
    if (!dom.decorModal) return;
    dom.decorModal.hidden = true;
    S.decorOpen = false;
  }

  function renderDecor() {
    if (!dom.decorList) return;
    const house = sceneId;
    const cur = decorOf(house) || {};
    const curId = decorTab === 'wall' ? (cur.wall || DEFAULT_WALL) : (cur.floor || DEFAULT_FLOOR);
    if (dom.decorTabWall) dom.decorTabWall.classList.toggle('active', decorTab === 'wall');
    if (dom.decorTabFloor) dom.decorTabFloor.classList.toggle('active', decorTab === 'floor');
    dom.decorList.innerHTML = '';
    const owned = decorTab === 'wall' ? S.wallOwned : S.floorOwned;
    decorListFor(decorTab).forEach(function (it) {
      const have = !!it.free || owned.has(it.id);
      const row = el('div', 'decor-item' + (curId === it.id ? ' active' : ''));
      const wrap = el('div', 'decor-thumb');
      const cv = decorPreviewCanvas(decorTab, it.id, 54);
      if (cv) wrap.appendChild(cv);
      row.appendChild(wrap);
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', it.name + (it.free ? ' · 기본' : '')));
      info.appendChild(el('div', 'desc', have ? (it.desc || '') : (it.price + '코인 · 공방 가구점에서 살 수 있어요')));
      row.appendChild(info);
      const act = el('div', 'act');
      if (curId === it.id) {
        act.appendChild(el('span', 'decor-on', '적용 중'));
      } else if (have) {
        const b = el('button', 'mini accent', '적용');
        b.type = 'button';
        b.addEventListener('click', function () { applyDecor(decorTab, it.id, house); });
        act.appendChild(b);
      } else {
        const b = el('button', 'mini', it.price + '코인');
        b.type = 'button';
        b.addEventListener('click', function () { closeDecor(); openWorkshop('decor'); });
        act.appendChild(b);
      }
      row.appendChild(act);
      dom.decorList.appendChild(row);
    });
    if (dom.decorNote) {
      dom.decorNote.textContent = decorTab === 'wall'
        ? '벽지는 방의 벽면에 바로 적용돼요. 다른 사람이 놀러 와도 바뀐 모습 그대로 보여요.'
        : '바닥재는 방 전체 마루에 적용돼요. 벽지와 따로 골라도 잘 어울려요.';
    }
  }

  // 벽지·바닥재 적용 — 집 주인만. 서버에 알려 층별로 남깁니다 (1층·2층·3층 따로)
  function applyDecor(kind, id, houseArg) {
    const key = houseArg || sceneId;
    if (!isHouseScene(key)) return false;
    const base = houseBaseOf(key) || key;
    if (myHouse() !== base) { toast('내 집에서만 벽지·바닥재를 바꿀 수 있어요'); return false; }
    const cur = decorOf(key) || {};
    const next = { wall: cur.wall || DEFAULT_WALL, floor: cur.floor || DEFAULT_FLOOR };
    if (kind === 'wall') next.wall = id; else next.floor = id;
    if (next.wall === cur.wall && next.floor === cur.floor) return true;
    S.decor[key] = next;
    persist();
    if (key === sceneId) applyDecorToScene();
    if (S.decorOpen) renderDecor();
    net.send({ t: 'house_decor', house: key, wall: next.wall, floor: next.floor });
    return true;
  }

  function openFurnish() {
    if (!S.joined) return;
    if (!canDecorate()) { toast('내가 소유한 집에서만 가구를 놓을 수 있어요'); return; }
    if (placing) cancelPlace(true);
    renderFurnish();
    dom.furnishModal.hidden = false;
    S.furnishOpen = true;
    walkPath = null;
  }

  function closeFurnish() {
    dom.furnishModal.hidden = true;
    S.furnishOpen = false;
  }

  function renderFurnish() {
    dom.ownList.innerHTML = '';
    dom.placedList.innerHTML = '';
    const house = sceneId;
    const ownedIds = Object.keys(FURN).filter(function (id) { return (S.owned[id] || 0) > 0; });
    if (!ownedIds.length) {
      dom.ownList.appendChild(el('p', 'shop-empty', '아직 산 가구가 없어요. 마을 북쪽 공방 가구점에서 가구를 사 보세요.'));
    }
    ownedIds.forEach(function (id) {
      const def = FURN[id];
      const total = S.owned[id] || 0;
      const used = housePlacedCount(id, house);
      const row = el('div', 'shop-row');
      const wrap = el('div', 'icon-wrap');
      const c = furnCanvas(id, 30);
      if (c) wrap.appendChild(c);
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', def.name));
      const remain = Math.max(0, total - used);
      info.appendChild(el('div', 'meta', def.w + '×' + def.h + '칸 · 보유 ' + total + '개 · 놓인 ' + used + '개 · 남은 ' + remain + '개'));
      const act = el('div', 'act');
      const b = el('button', 'mini accent', '놓기');
      b.disabled = used >= total;
      b.addEventListener('click', function () { beginPlace(id, null); });
      act.appendChild(b);
      row.appendChild(wrap); row.appendChild(info); row.appendChild(act);
      dom.ownList.appendChild(row);
    });

    const list = placedFor(house);
    if (!list.length) {
      dom.placedList.appendChild(el('p', 'shop-empty', '아직 방에 놓인 가구가 없어요.'));
    }
    list.forEach(function (f, i) {
      const def = FURN[f.id];
      if (!def) return;
      const span = furnSize(f);
      const row = el('div', 'shop-row');
      const wrap = el('div', 'icon-wrap');
      const c = furnCanvas(f.id, 30, furnRot(f.rot));
      if (c) wrap.appendChild(c);
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', def.name));
      const rotTag = furnRot(f.rot) % 2 ? ' · 세로' : '';
      info.appendChild(el('div', 'meta', '가로 ' + (f.x + 1) + ' · 세로 ' + (f.y + 1) + '칸 · ' + span.w + '×' + span.h + rotTag));
      const act = el('div', 'act');
      const move = el('button', 'mini', '옮기기');
      move.addEventListener('click', function () { beginPlace(f.id, { x: f.x, y: f.y, rot: furnRot(f.rot) }); });
      const take = el('button', 'mini accent', '회수');
      take.addEventListener('click', function () { removePlaced(i); });
      act.appendChild(move); act.appendChild(take);
      row.appendChild(wrap); row.appendChild(info); row.appendChild(act);
      dom.placedList.appendChild(row);
    });
  }

  // 지금 옮기려고 들고 있는 가구인지 (원래 자리에는 그리지 않습니다)
  function isMovingItem(f) {
    if (!placing || !placing.from || !f) return false;
    return f.id === placing.id && f.x === placing.from.x && f.y === placing.from.y;
  }

  // 미리보기를 처음 놓아 둘 자리 후보 — 옮기기면 원래 자리, 새로 놓기면 발 앞·방 가운데
  function ghostCandidates() {
    const span = furnSpan(placing.id, placing.rot);
    const px = Math.floor(self.x / TILE), py = Math.floor(self.y / TILE);
    const out = [];
    if (placing.from) {
      out.push({ x: placing.from.x, y: placing.from.y });
      out.push({ x: px - Math.floor((span.w - 1) / 2), y: py + 1 });
      for (let r = 1; r <= 2; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            out.push({ x: placing.from.x + dx, y: placing.from.y + dy });
          }
        }
      }
    }
    // 방 가운데 → 발 앞 → 옆 (새로 놓을 때는 가운데가 가장 잘 보입니다)
    out.push({ x: Math.floor((scene.width - span.w) / 2), y: Math.floor((scene.height - span.h) / 2) });
    out.push({ x: px - Math.floor((span.w - 1) / 2), y: py + 1 });
    out.push({ x: px - Math.floor((span.w - 1) / 2), y: py + 2 });
    out.push({ x: px - 1, y: py + 1 });
    out.push({ x: px + 1, y: py + 1 });
    out.push({ x: px - Math.floor((span.w - 1) / 2), y: py - 1 });
    // 그래도 놓을 자리가 없으면 플레이어에서 가까운 순서로 방 전체를 훑습니다
    const rest = [];
    for (let y = scene.wallRows; y + span.h <= scene.height; y++) {
      for (let x = 0; x + span.w <= scene.width; x++) {
        rest.push({ x: x, y: y, d: Math.hypot((x + span.w / 2) * TILE - self.x, (y + span.h / 2) * TILE - self.y) });
      }
    }
    rest.sort(function (a, b) { return a.d - b.d; });
    rest.forEach(function (c) { out.push({ x: c.x, y: c.y }); });
    return out;
  }

  // 미리보기를 화면에 바로 띄웁니다 — 놓을 수 있는 첫 후보, 없으면 첫 후보(빨간 테두리)
  function resetGhost() {
    if (!placing) { placeGhost = null; return null; }
    const ignore = placing.from ? { x: placing.from.x, y: placing.from.y, id: placing.id } : null;
    let fallback = null;
    const cands = ghostCandidates();
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      const chk = placeCheck(c.x, c.y, ignore);
      if (chk.ok) { placeGhost = { x: c.x, y: c.y, ok: true }; return placeGhost; }
      if (!fallback) fallback = c;
    }
    placeGhost = fallback ? { x: fallback.x, y: fallback.y, ok: false } : null;
    return placeGhost;
  }

  function beginPlace(id, from) {
    if (!canDecorate()) { toast('내가 소유한 집에서만 가구를 놓을 수 있어요'); return; }
    if (!FURN[id]) return;
    placing = { id: id, from: from || null, rot: from ? furnRot(from.rot) : 0 };
    placeGhost = null;
    closeFurnish();
    updatePlaceBanner();
    dom.placeBanner.hidden = false;
    syncPlaceUi();
    resetGhost();   // 바닥을 누르기 전에도 회전 모습을 볼 수 있게 바로 미리보기를 띄웁니다
    toast('바닥을 눌러 자리를 골라요 · 🔄 돌리기(R)');
  }

  // (x,y)에서 가까운 순서로, 돌린 모양이 들어가는 칸을 찾습니다
  function nearestGhostSpot(x, y, ignore) {
    const span = furnSpan(placing.id, placing.rot);
    for (let r = 1; r <= 3; r++) {
      const ring = [];
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          ring.push({ x: x + dx, y: y + dy, d: Math.abs(dx) + Math.abs(dy) });
        }
      }
      ring.sort(function (a, b) { return a.d - b.d; });
      for (let i = 0; i < ring.length; i++) {
        if (placeCheck(ring[i].x, ring[i].y, ignore).ok) return { x: ring[i].x, y: ring[i].y, ok: true };
      }
    }
    return null;
  }

  // 놓는 중인 가구를 90도씩 돌립니다 (미리보기 크기·충돌 칸도 바로 바뀜)
  function rotatePlace() {
    if (!placing) return false;
    placing.rot = (furnRot(placing.rot) + 1) % 4;
    updatePlaceBanner();
    if (!placeGhost) resetGhost();
    if (placeGhost) {
      const ignore = placing.from ? { x: placing.from.x, y: placing.from.y, id: placing.id } : null;
      if (!placeCheck(placeGhost.x, placeGhost.y, ignore).ok) {
        // 돌린 모양이 그 자리에 안 들어가면(벽 끝·다른 가구) 가까운 놓을 수 있는 칸으로 살짝 옮깁니다
        const near = nearestGhostSpot(placeGhost.x, placeGhost.y, ignore);
        if (near) placeGhost = near;
      }
      placeGhost.ok = placeCheck(placeGhost.x, placeGhost.y, ignore).ok;
    }
    sfx.rotate();
    return true;
  }

  // 배너에는 마지막 한 단어(침대·소파·러그…)만 — 좁은 폰에서도 '가로 2×1'까지 잘리지 않게
  function furnShortName(def) {
    const full = (def && def.name) ? def.name : '가구';
    const words = full.split(' ').filter(Boolean);
    return words.length ? words[words.length - 1] : full;
  }

  function placeBannerText() {
    if (!placing) return '';
    const def = FURN[placing.id];
    const span = furnSpan(placing.id, placing.rot);
    // 2×2처럼 가로·세로가 같으면 '가로/세로' 없이 크기만 (돌려도 크기는 그대로)
    const shape = span.w === span.h ? (span.w + '×' + span.h)
      : ((furnRot(placing.rot) % 2 ? '세로 ' : '가로 ') + span.w + '×' + span.h);
    return furnShortName(def) + ' · ' + shape;
  }

  function updatePlaceBanner() {
    if (!placing) { dom.placeBanner.hidden = true; return; }
    dom.placeBannerName.textContent = placeBannerText();
    if (dom.placeRotate) {
      const square = (function () { const sp = furnSpan(placing.id, placing.rot); return sp.w === sp.h; })();
      const dir = (square ? ['기본', '오른쪽', '뒤집힘', '왼쪽'] : ['기본', '세로', '뒤집힘', '세로 뒤집힘'])[furnRot(placing.rot)];
      dom.placeRotate.setAttribute('aria-label',
        (FURN[placing.id] ? FURN[placing.id].name : '가구') + ' 돌리기 (' + dir + ' 방향)');
    }
  }

  // 가구를 놓는 동안에는 조이스틱·행동 버튼을 숨겨 방 바닥을 가리지 않게 합니다
  function syncPlaceUi() {
    const on = !!placing;
    if (dom.app) dom.app.classList.toggle('placing-mode', on);
    if (dom.placeBanner) dom.placeBanner.hidden = !on;
  }

  function cancelPlace(silent) {
    if (!placing) { dom.placeBanner.hidden = true; syncPlaceUi(); return; }
    placing = null;
    placeGhost = null;
    dom.placeBanner.hidden = true;
    syncPlaceUi();
    if (!silent) toast('가구 놓기를 그만둘게요');
  }

  // 지금 놓여 있는 가구가 차지하는 칸 (옮기는 중인 하나는 빼고)
  function furnitureOccupancy(ignore) {
    const occ = new Set();
    placedFor(sceneId).forEach(function (f) {
      if (ignore && f.x === ignore.x && f.y === ignore.y && f.id === ignore.id) return;
      const def = FURN[f.id];
      if (!def || def.flat) return;
      const span = furnSize(f);
      for (let dy = 0; dy < span.h; dy++) {
        for (let dx = 0; dx < span.w; dx++) occ.add((f.y + dy) * scene.width + (f.x + dx));
      }
    });
    return occ;
  }

  function placeCheck(tx, ty, ignore) {
    if (!placing) return { ok: false, why: 'none' };
    const def = FURN[placing.id];
    if (!def) return { ok: false, why: 'none' };
    const span = furnSpan(placing.id, placing.rot);
    if (tx < 0 || ty < scene.wallRows || tx + span.w > scene.width || ty + span.h > scene.height) {
      return { ok: false, why: 'room' };
    }
    const occ = furnitureOccupancy(ignore);
    // 🏡 계단 자리에는 가구를 놓지 않습니다 (계단을 가리거나 오르내리길 막지 않게)
    const reserve = isHouseScene(sceneId) ? stairReserveCells(sceneId) : null;
    for (let dy = 0; dy < span.h; dy++) {
      for (let dx = 0; dx < span.w; dx++) {
        const x = tx + dx, y = ty + dy;
        if (solidAt(x, y) || occ.has(y * scene.width + x)) return { ok: false, why: 'taken' };
        if (reserve && reserve.has(y * scene.width + x)) return { ok: false, why: 'stairs' };
      }
    }
    return { ok: true, why: '' };
  }

  function exitReachable() {
    if (!scene.exit) return true;
    const w = scene.width, h = scene.height;
    const sx = Math.floor(scene.spawn.x), sy = Math.floor(scene.spawn.y);
    const gx = Math.floor(scene.exit.x), gy = Math.floor(scene.exit.y);
    const start = sy * w + sx, goal = gy * w + gx;
    const seen = new Uint8Array(w * h);
    seen[start] = 1;
    const q = [start];
    while (q.length) {
      const cur = q.shift();
      if (cur === goal) return true;
      const cx = cur % w, cy = (cur / w) | 0;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        const nx = cx + d[0], ny = cy + d[1];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
        const n = ny * w + nx;
        if (seen[n] || solidAt(nx, ny) || furnSolid.has(n)) return;
        seen[n] = 1;
        q.push(n);
      });
    }
    return false;
  }

  function sendFurniture(house) {
    if (!S.connected) return;
    net.send({
      t: 'house_furniture',
      house: house,
      items: placedFor(house).map(function (f) {
        return { id: f.id, x: f.x, y: f.y, rot: furnRot(f.rot) };
      })
    });
  }

  function tryPlaceAt(tx, ty) {
    if (!placing) return false;
    const def = FURN[placing.id];
    if (!def) { cancelPlace(true); return false; }
    const span = furnSpan(placing.id, placing.rot);
    const rot = furnRot(placing.rot);
    const ignore = placing.from ? { x: placing.from.x, y: placing.from.y, id: placing.id } : null;
    const chk = placeCheck(tx, ty, ignore);
    if (!chk.ok) {
      toast(chk.why === 'room' ? '방 안쪽 빈 바닥에 놓아 주세요'
        : chk.why === 'stairs' ? '계단 자리에는 가구를 놓을 수 없어요'
        : '여기에는 놓을 수 없어요. 다른 칸을 골라 주세요');
      return false;
    }
    const prev = placedFor(sceneId).map(function (f) { return { id: f.id, x: f.x, y: f.y, rot: furnRot(f.rot) }; });
    const next = prev.filter(function (f) { return !(ignore && f.x === ignore.x && f.y === ignore.y && f.id === ignore.id); });
    next.push({ id: placing.id, x: tx, y: ty, rot: rot });
    S.placed[sceneId] = next;
    rebuildFurnSolid();
    if (!exitReachable()) {
      S.placed[sceneId] = prev;
      rebuildFurnSolid();
      toast('이 자리에 놓으면 나가는 길이 막혀요. 다른 자리를 골라 주세요');
      return false;
    }
    const name = def.name;
    placing = null;
    placeGhost = null;
    dom.placeBanner.hidden = true;
    syncPlaceUi();
    persist();
    sendFurniture(sceneId);
    burst((tx + span.w / 2) * TILE, (ty + span.h) * TILE - 8, '#ffe9a8', 14);
    sfx.door();
    toast(name + josa(name, '을', '를') + ' 놓았어요!');
    renderFurnish();
    return true;
  }

  function removePlaced(index) {
    if (!canDecorate()) return;
    const list = placedFor(sceneId).slice();
    if (index < 0 || index >= list.length) return;
    const gone = list.splice(index, 1)[0];
    S.placed[sceneId] = list;
    rebuildFurnSolid();
    persist();
    sendFurniture(sceneId);
    renderFurnish();
    const def = FURN[gone.id];
    toast((def ? def.name : '가구') + josa(def ? def.name : '가구', '을', '를') + ' 회수했어요');
    // 📦 보관함을 회수하면 칸이 줄지만 든 물건은 지워지지 않습니다 — 그대로 있다는 걸 알려 줍니다
    if (gone.id === BOX_ID) {
      const left = boxTotal(sceneId);
      const cap = boxCap(sceneId);
      if (left > 0) {
        setTimeout(function () {
          toast(cap > 0
            ? '📦 보관함 칸보다 ' + (left - cap) + '개 많아요 · 든 물건은 그대로 있고 지금은 꺼내기만 할 수 있어요'
            : '📦 보관함을 다 회수했어요 · 물건 ' + left + '개는 그대로 있어요. 보관함을 다시 놓으면 꺼낼 수 있어요');
        }, 1600);
      }
    }
    renderBoxIfOpen();
  }

  dom.furnishBtn.addEventListener('click', openFurnish);
  dom.furnishClose.addEventListener('click', closeFurnish);
  dom.furnishModal.addEventListener('click', function (e) { if (e.target === dom.furnishModal) closeFurnish(); });
  if (dom.decorBtn) dom.decorBtn.addEventListener('click', openDecor);
  if (dom.decorClose) dom.decorClose.addEventListener('click', closeDecor);
  if (dom.decorModal) dom.decorModal.addEventListener('click', function (e) { if (e.target === dom.decorModal) closeDecor(); });
  if (dom.decorTabWall) dom.decorTabWall.addEventListener('click', function () { decorTab = 'wall'; renderDecor(); });
  if (dom.decorTabFloor) dom.decorTabFloor.addEventListener('click', function () { decorTab = 'floor'; renderDecor(); });
  dom.placeBanner.addEventListener('click', function (e) {
    // 배너 글씨를 눌러도 놓기를 그만둡니다 (돌리기·취소 버튼은 따로)
    if (e.target === dom.placeRotate || e.target === dom.placeCancel) return;
    cancelPlace(false);
  });
  // 예전 화면(index.html)이 캐시에 남아 있어도 게임이 멈추지 않게 버튼은 있을 때만 붙입니다
  if (dom.placeRotate) dom.placeRotate.addEventListener('click', function (e) { e.stopPropagation(); rotatePlace(); });
  if (dom.placeCancel) dom.placeCancel.addEventListener('click', function (e) { e.stopPropagation(); cancelPlace(false); });

  /* ------------------------------------------------------------------ 🐱 우물가 고양이 */
  // 우물 바로 옆에 앉은 통통한 치즈태비. 쓰다듬으면 야옹~ 하고 울고, 츄르를 먹이면 하트가 하나씩 차요.
  // 하트 10개를 채우면 🐱 고양이 모자를 받아 내 캐릭터 창에서 쓸 수 있습니다.
  let catTalk = null;          // { text, until } — 고양이 머리 위 말풍선
  let catHeartPop = 0;         // 하트가 통통 튀는 효과 시간

  function catObject() {
    return SCENES.outside.objects.filter(function (o) { return o.kind === 'cat'; })[0] || null;
  }

  function catDist() {
    const o = catObject();
    if (!o) return Infinity;
    return Math.hypot(o.x * TILE - self.x, (o.y * TILE - 4) - (self.y - 2));
  }

  function nearCat() {
    if (sceneId !== 'outside') return null;
    const o = catObject();
    if (!o) return null;
    return catDist() < 34 ? o : null;
  }

  function heartsText(n, max) {
    const full = Math.max(0, Math.min(max, Math.round(n)));
    return '♥'.repeat(full) + '♡'.repeat(max - full);
  }

  function catSay(text, ms) {
    catTalk = { text: text, until: performance.now() + (ms || 2600) };
  }

  function petCat(silent) {
    const o = catObject();
    if (!o) return false;
    const love = S.catLove;
    catSay(love >= CAT_FEED_MAX ? '야옹~ 🐱 (골골골)' : '야옹~ 🐱');
    catHeartPop = performance.now() + 900;
    sfx.meow();
    if (o) burst(o.x * TILE, o.y * TILE - 10, '#ffd0e2', 8);
    if (!silent) toast('🐱 고양이가 야옹~ 하고 울어요 · 호감도 ' + heartsText(S.catLove, CAT_FEED_MAX) + ' ' + S.catLove + '/' + CAT_FEED_MAX);
    renderCatIfOpen();
    return true;
  }

  function giveCatHat() {
    if (S.hats.has('cat_hat')) return false;
    S.hats.add('cat_hat');
    S.catHatGiven = true;
    persist();
    celebrate();
    sfx.fanfare();
    toast('🎉 고양이와 하트 10개를 채웠어요! 🐱 고양이 모자를 받았어요 · 내 캐릭터 창에서 써 보세요');
    appendChat({ system: true, text: '🐱 ' + S.nickname + '님이 츄르 10개로 고양이 모자를 받았어요!' });
    renderHatListIfOpen();
    return true;
  }

  function feedCat() {
    if (S.catLove >= CAT_FEED_MAX) {
      toast('고양이는 이미 마음이 가득해요 · ' + heartsText(CAT_FEED_MAX, CAT_FEED_MAX) + ' ' + CAT_FEED_MAX + '/' + CAT_FEED_MAX);
      return false;
    }
    if (gatherCount(CHURU) <= 0) {
      toast('가방에 츄르가 없어요 · 동네 잡화점 🍬 잡화에서 70코인에 살 수 있어요');
      return false;
    }
    S.inv[CHURU] = gatherCount(CHURU) - 1;
    S.catLove = Math.min(CAT_FEED_MAX, S.catLove + 1);
    persist();
    updateBag();
    renderShopIfOpen();
    const o = catObject();
    if (o) burst(o.x * TILE, o.y * TILE - 12, '#f2c94c', 12);
    catSay('냠냠… 야옹~ 🐱');
    catHeartPop = performance.now() + 1200;
    sfx.meow();
    toast('🍬 츄르를 먹였어요 · ' + heartsText(S.catLove, CAT_FEED_MAX) + ' ' + S.catLove + '/' + CAT_FEED_MAX);
    if (S.catLove >= CAT_FEED_MAX) giveCatHat();
    renderCatIfOpen();
    return true;
  }

  function renderCatModal() {
    if (!dom.catModal) return;
    if (dom.catHearts) dom.catHearts.textContent = heartsText(S.catLove, CAT_FEED_MAX);
    if (dom.catLoveText) dom.catLoveText.textContent = '호감도 ' + S.catLove + ' / ' + CAT_FEED_MAX;
    const n = gatherCount(CHURU);
    if (dom.catFeed) {
      dom.catFeed.textContent = '🍬 츄르 먹이기 (' + n + ')';
      dom.catFeed.disabled = S.catLove >= CAT_FEED_MAX || n <= 0;
    }
    if (dom.catNote) {
      dom.catNote.textContent = S.catLove >= CAT_FEED_MAX
        ? '고양이가 내 손끝에 얼굴을 부벼요. 골골골… 🐱'
        : '머리를 쓰다듬어 주면 야옹~ 하고 울어요. 츄르를 주면 하트가 하나씩 차요.';
    }
    if (dom.catArt) {
      const src = ART.catSprite(0).canvas;
      const g = dom.catArt.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, dom.catArt.width, dom.catArt.height);
      // 도트가 뭉개지지 않게 정수배로만 키우고 가운데에 놓습니다
      const s = Math.max(1, Math.floor(Math.min(dom.catArt.width / src.width, dom.catArt.height / src.height)));
      const dw = src.width * s, dh = src.height * s;
      g.drawImage(src, Math.round((dom.catArt.width - dw) / 2), Math.round((dom.catArt.height - dh) / 2), dw, dh);
    }
  }

  function renderCatIfOpen() {
    if (dom.catModal && !dom.catModal.hidden) renderCatModal();
  }

  function openCat() {
    if (!S.joined) return;
    renderCatModal();
    dom.catModal.hidden = false;
    S.catOpen = true;
    walkPath = null;
    setChatOpen(false);
  }

  function closeCat() {
    dom.catModal.hidden = true;
    S.catOpen = false;
  }

  if (dom.catClose) dom.catClose.addEventListener('click', closeCat);
  if (dom.catModal) dom.catModal.addEventListener('click', function (e) { if (e.target === dom.catModal) closeCat(); });
  if (dom.catPet) dom.catPet.addEventListener('click', function () { petCat(false); });
  if (dom.catFeed) dom.catFeed.addEventListener('click', function () { feedCat(); });

  /* ------------------------------------------------------------------ 🐄 목장 (소·닭에게 밀 먹이기) */
  // 밀밭 아래 울타리 우리의 소·닭. 다가가서 [🌾 밀 N개 먹이기]를 누르면 밀을 먹고(닭 2개·소 3개)
  // 소는 소고기·우유, 닭은 닭고기·계란 중 하나를 받습니다(같은 확률).
  const fedAnimals = {};       // 동물 id -> 먹인 횟수 (목장 팻말에 표시)
  let animalTalk = null;       // { id, text, until } — 동물 머리 위 말풍선

  function animalsOf() {
    if (sceneId !== 'outside') return [];
    return scene.objects.filter(function (o) { return o.kind === 'cow' || o.kind === 'chicken'; });
  }

  function animalFront(o) {
    return o ? { x: o.x * TILE, y: (o.y + 0.2) * TILE } : { x: 0, y: 0 };
  }

  function distToAnimal(o) {
    if (!o) return Infinity;
    const p = animalFront(o);
    return Math.hypot(p.x - self.x, p.y - (self.y - 2));
  }

  function findNearAnimal(radius) {
    const lim = radius == null ? ANIMAL_RADIUS : radius;
    let best = null, bestD = lim;
    animalsOf().forEach(function (o) {
      const d = distToAnimal(o);
      if (d < bestD) { bestD = d; best = o; }
    });
    return best;
  }

  // 행동 버튼 글씨 — 밀이 모자라면 미리 알려 줍니다 (닭 2개 · 소 3개)
  function animalFeedText(o) {
    const feed = RANCH_FEED[o.kind] || {};
    const need = feed.need || 1;
    if (S.wheatCount < need) return '🌾 밀 ' + need + '개 필요';
    return '🌾 밀 ' + need + '개 먹이기';
  }

  function feedAnimal(o) {
    if (!o) return false;
    const feed = RANCH_FEED[o.kind];
    if (!feed) return false;
    const need = feed.need || 1;
    if (S.wheatCount < need) {
      toast('🌾 밀이 모자라요 · ' + (feed.name || '동물') + '에게는 밀 ' + need + '개가 필요해요 · 밀밭에서 밀을 캐 와 주세요');
      return false;
    }
    if (bagTotal() >= BAG_MAX) {
      toast('가방이 가득 찼어요 · 잡화점에서 팔고 다시 먹여 주세요');
      return false;
    }
    S.wheatCount -= need;
    const gives = (feed.gives && feed.gives.length) ? feed.gives : ['beef'];
    const item = gives[Math.floor(Math.random() * gives.length)];
    S.inv[item] = gatherCount(item) + 1;
    fedAnimals[o.id] = (fedAnimals[o.id] || 0) + 1;
    persist();
    updateBag();
    updateQuestHud();
    renderShopIfOpen();
    const p = animalFront(o);
    burst(p.x, (o.y - 0.4) * TILE, '#ffe08a', 10);
    sfx.feed();
    const says = feed.say && feed.say.length ? feed.say : [feed.emoji || '🐄'];
    animalTalk = { id: o.id, text: says[Math.floor(Math.random() * says.length)], until: performance.now() + 2800 };
    const nm = itemName('gather', item);
    toast('🌾 밀 ' + need + '개를 먹여 ' + (feed.emoji || '') + ' ' + nm + josa(nm, '을', '를') + ' 얻었어요 · 가방 ' + gatherCount(item) + '개 (내 밀 ' + S.wheatCount + '개)');
    return true;
  }

  // 동물 머리 위 말풍선 — 먹이면 '음메~' / '꼬끼오!'
  function drawAnimalBubble(t) {
    if (!animalTalk || animalTalk.until < performance.now()) return;
    const o = animalsOf().filter(function (a) { return a.id === animalTalk.id; })[0];
    if (!o) return;
    const head = project(o.x * TILE, o.y * TILE - (o.kind === 'cow' ? 30 : 20));
    if (head.x < -60 || head.x > viewW + 60 || head.y < -40 || head.y > viewH + 40) return;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = FONT_11B;
    const w = ctx.measureText(animalTalk.text).width + 18;
    const h = 22;
    const x = head.x - w / 2, y = head.y - h;
    ctx.fillStyle = 'rgba(255,252,244,.97)';
    ctx.strokeStyle = 'rgba(74,58,45,.18)';
    ctx.lineWidth = 1;
    roundRect(x, y, w, h, 9);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(head.x - 5, y + h);
    ctx.lineTo(head.x, y + h + 6);
    ctx.lineTo(head.x + 5, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2f28';
    ctx.fillText(animalTalk.text, head.x, y + h / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // 목장 팻말 위 — '목장' 글씨와, 가까이 갔을 때 둥실떠는 '🐄 목장' 이름표
  function drawRanchLabel(t) {
    if (sceneId !== 'outside') return;
    const sign = scene.objects.filter(function (o) { return o.kind === 'ranchname'; })[0];
    if (!sign) return;
    const bp = project(sign.x * TILE, sign.y * TILE - 25);
    if (bp.x > -80 && bp.x < viewW + 80 && bp.y > -40 && bp.y < viewH + 40) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 9px ' + FONT_STACK;
      ctx.fillStyle = '#6b4a2c';
      ctx.fillText('목장', bp.x, bp.y + 0.5);
    }
    // 우리 안에 들어와 있거나 동물 바로 앞이면 이름표를 띄움
    const inside = self.x / TILE >= 20 && self.x / TILE <= 29 && self.y / TILE >= 35 && self.y / TILE <= 41;
    const near = inside || !!findNearAnimal();
    if (!near) { ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; return; }
    const pt = project(sign.x * TILE, sign.y * TILE - 46);
    if (pt.x < -80 || pt.x > viewW + 80 || pt.y < -40 || pt.y > viewH + 40) {
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; return;
    }
    const label = '🐄 목장 · 닭 밀 2개 · 소 밀 3개';
    ctx.font = FONT_11B;
    const w = ctx.measureText(label).width + 16;
    const x = pt.x - w / 2, y = pt.y - 9;
    ctx.fillStyle = 'rgba(79,140,86,.9)';
    roundRect(x, y, w, 18, 9);
    ctx.fill();
    ctx.fillStyle = '#f4ffe8';
    ctx.fillText(label, pt.x, y + 9.5);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  /* ------------------------------------------------------------------ 🐾 분양소 · 반려동물 */
  const PET_BY_ID = {};
  PET_SPECIES.forEach(function (s) { PET_BY_ID[s.id] = s; });

  function petSpeciesDef(sp) { return PET_BY_ID[sp] || null; }
  function petColorDef(sp, c) {
    const s = petSpeciesDef(sp);
    if (!s) return null;
    return s.colors.filter(function (x) { return x.id === c; })[0] || null;
  }
  function defaultPetName(sp, c) {
    const cd = petColorDef(sp, c);
    return cd ? (cd.nick || cd.name) : '이름없음';
  }
  function petDisplayName(pet) {
    if (!pet) return '';
    const cd = petColorDef(pet.sp, pet.c);
    return (cd ? cd.name : '동물') + ' ' + pet.n;
  }
  function activePet() {
    if (!S.pets.length) return null;
    const i = Math.max(0, Math.min(S.pets.length - 1, S.petIdx | 0));
    return S.pets[i] || null;
  }
  function petHungryMsLeft() {
    if (!activePet()) return 0;
    return Math.max(0, PET_HUNGRY_MS - (Date.now() - (S.petFedAt || 0)));
  }
  function petHungry() { return !!activePet() && petHungryMsLeft() <= 0; }
  function petFoodCount(sp) { return Math.max(0, Math.floor(S.petFood[sp] || 0)); }

  let petTalk = null;   // { text, until } — 내 반려동물 머리 위 말풍선

  // 서버에 알릴 내 반려동물 모습 — 다른 사람 화면에도 같은 동물이 따라다닙니다
  function syncSelfPet() {
    const pet = activePet();
    if (pet) {
      const hungry = petHungry();
      // 💗 친밀도 100(최고의 친구)이면 머리 위에 하트가 떠요 — 다른 사람 화면에도 maxBond로 알립니다
      self.pet = { sp: pet.sp, c: pet.c, n: pet.n, hungry: hungry, maxBond: petBondInfo(pet).pts >= PET_BOND_MAX };
      if (!self.petPos) self.petPos = { x: self.x, y: self.y + 8 };
    } else {
      self.pet = null;
      self.petPos = null;
    }
    return self.pet;
  }

  function sendPet() {
    syncSelfPet();
    net.send({ t: 'pet', pet: self.pet });
    renderPetListIfOpen();
    renderShelterIfOpen();
    updatePetFeedBtn();
  }

  function petIconCanvas(sp, c, px) {
    const sp2 = ART.petSprite(sp, c, 0, 'down');
    if (!sp2) return null;
    const cv = document.createElement('canvas');
    cv.width = sp2.canvas.width; cv.height = sp2.canvas.height;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(sp2.canvas, 0, 0);
    const k = px / Math.max(cv.width, cv.height, 1);
    cv.style.width = Math.round(cv.width * k) + 'px';
    cv.style.height = Math.round(cv.height * k) + 'px';
    return cv;
  }

  /* ----- 분양소 창 ----- */
  let shelterOpen = false;
  let shelterTab = 'adopt';
  let shelterSpecies = 'cat';

  function setShelterTab(tab) {
    if (tab !== 'adopt' && tab !== 'food' && tab !== 'mine') return;
    shelterTab = tab;
    if (dom.shelterTabAdopt) dom.shelterTabAdopt.classList.toggle('active', tab === 'adopt');
    if (dom.shelterTabFood) dom.shelterTabFood.classList.toggle('active', tab === 'food');
    if (dom.shelterTabMine) dom.shelterTabMine.classList.toggle('active', tab === 'mine');
    if (dom.shelterTabAdopt) dom.shelterTabAdopt.setAttribute('aria-selected', tab === 'adopt' ? 'true' : 'false');
    if (dom.shelterTabFood) dom.shelterTabFood.setAttribute('aria-selected', tab === 'food' ? 'true' : 'false');
    if (dom.shelterTabMine) dom.shelterTabMine.setAttribute('aria-selected', tab === 'mine' ? 'true' : 'false');
    if (dom.shelterAdoptPane) dom.shelterAdoptPane.hidden = tab !== 'adopt';
    if (dom.shelterFoodPane) dom.shelterFoodPane.hidden = tab !== 'food';
    if (dom.shelterMinePane) dom.shelterMinePane.hidden = tab !== 'mine';
    renderShelter();
  }

  function renderShelter() {
    if (!dom.shelterModal || dom.shelterModal.hidden) return;
    if (dom.shelterCoins) dom.shelterCoins.textContent = '🪙 ' + S.coins.toLocaleString();
    if (dom.shelterPetCount) dom.shelterPetCount.textContent = S.pets.length;
    if (dom.shelterPetMax) dom.shelterPetMax.textContent = PET_MAX;

    // 종류 탭
    if (dom.shelterCats) {
      dom.shelterCats.textContent = '';
      PET_SPECIES.forEach(function (s) {
        const b = el('button', 'shop-cat' + (s.id === shelterSpecies ? ' active' : ''), s.icon + ' ' + s.name);
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', s.id === shelterSpecies ? 'true' : 'false');
        b.addEventListener('click', function () { shelterSpecies = s.id; renderShelter(); });
        dom.shelterCats.appendChild(b);
      });
    }

    // 분양 목록
    if (dom.shelterAdoptList) {
      dom.shelterAdoptList.textContent = '';
      const sp = petSpeciesDef(shelterSpecies) || PET_SPECIES[0];
      if (sp) {
        sp.colors.forEach(function (cd) {
          const owned = S.pets.some(function (p) { return p.sp === sp.id && p.c === cd.id; });
          const row = el('div', 'shop-row');
          const wrap = el('div', 'icon-wrap pet');
          const cv = petIconCanvas(sp.id, cd.id, 34);
          if (cv) wrap.appendChild(cv);
          else wrap.textContent = sp.icon;
          const info = el('div', 'info');
          info.appendChild(el('div', 'name', cd.name + (owned ? ' · 보유 중' : '')));
          const meta = el('div', 'meta');
          meta.appendChild(el('span', 'price', cd.price + '코인'));
          meta.appendChild(el('span', 'desc', ' · ' + cd.desc));
          info.appendChild(meta);
          const act = el('div', 'act');
          const b = el('button', owned ? 'mini' : 'mini accent', owned ? '보유 중' : '분양');
          b.type = 'button';
          b.disabled = owned || S.pets.length >= PET_MAX;
          b.addEventListener('click', function () {
            adoptPet(sp.id, cd.id, dom.shelterName ? dom.shelterName.value : '');
          });
          act.appendChild(b);
          row.appendChild(wrap); row.appendChild(info); row.appendChild(act);
          dom.shelterAdoptList.appendChild(row);
        });
      }
      if (dom.shelterNameNote) {
        dom.shelterNameNote.textContent = S.pets.length >= PET_MAX
          ? '분양소가 좁아요 · 한 사람이 ' + PET_MAX + '마리까지 데려갈 수 있어요'
          : '이름은 [내 동물] 탭과 내 캐릭터 창에서 볼 수 있어요.';
      }
    }

    // 먹이
    if (dom.shelterFoodList) {
      dom.shelterFoodList.textContent = '';
      PET_SPECIES.forEach(function (s) {
        const f = PET_FOOD[s.id];
        if (!f) return;
        const row = el('div', 'shop-row');
        const wrap = el('div', 'icon-wrap emoji');
        wrap.textContent = f.icon;
        const info = el('div', 'info');
        info.appendChild(el('div', 'name', f.name));
        const meta = el('div', 'meta');
        meta.appendChild(el('span', 'price', f.price + '코인'));
        meta.appendChild(el('span', 'have', ' · 가진 먹이 ' + petFoodCount(s.id) + '개'));
        meta.appendChild(el('span', 'desc', ' · ' + f.desc));
        info.appendChild(meta);
        const act = el('div', 'act');
        const b = el('button', 'mini accent', '사기');
        b.type = 'button';
        b.addEventListener('click', function () { buyPetFood(s.id); });
        act.appendChild(b);
        row.appendChild(wrap); row.appendChild(info); row.appendChild(act);
        dom.shelterFoodList.appendChild(row);
      });
    }

    // 내 동물
    if (dom.shelterMineList) {
      dom.shelterMineList.textContent = '';
      if (dom.shelterMineEmpty) dom.shelterMineEmpty.hidden = S.pets.length > 0;
      S.pets.forEach(function (pet, i) {
        const sp = petSpeciesDef(pet.sp);
        const cd = petColorDef(pet.sp, pet.c);
        const isActive = i === (Math.max(0, Math.min(S.pets.length - 1, S.petIdx | 0)));
        const hungry = isActive && petHungry();
        const row = el('div', 'shop-row');
        const wrap = el('div', 'icon-wrap pet');
        const cv = petIconCanvas(pet.sp, pet.c, 34);
        if (cv) wrap.appendChild(cv);
        const info = el('div', 'info');
        const nm = el('div', 'name', pet.n);
        nm.appendChild(el('span', 'pet-tag' + (hungry ? ' hungry' : ''), hungry ? '🍖 배고파요' : (isActive ? '데리고 다니는 중' : '쉬는 중')));
        info.appendChild(nm);
        const meta = el('div', 'meta');
        const bd = petBondInfo(pet);
        meta.appendChild(el('span', 'desc', (sp ? sp.name : '동물') + ' · ' + (cd ? cd.name : '') +
          ' · ' + petFullnessText(pet, isActive)));
        meta.appendChild(el('span', 'pet-bond-line', '💗 친밀도 ' + bd.pct + '% · Lv.' + bd.lv + ' ' + bd.name + (bd.pts >= PET_BOND_MAX ? ' ♥' : '')));
        info.appendChild(meta);
        const act = el('div', 'act');
        if (isActive) {
          const fb = el('button', 'mini accent', hungry ? '🍖 밥 주기' : '🍖 먹이 주기');
          fb.type = 'button';
          fb.addEventListener('click', function () { feedActivePet(); });
          act.appendChild(fb);
        }
        const rb = el('button', 'mini', '✏️ 이름');
        rb.type = 'button';
        rb.addEventListener('click', function () { openPetRename(i); });
        act.appendChild(rb);
        const sb = el('button', 'mini' + (isActive ? '' : ' accent'), isActive ? '데리고 있음' : '데리고 다니기');
        sb.type = 'button';
        sb.disabled = isActive;
        sb.addEventListener('click', function () { setActivePet(i); });
        act.appendChild(sb);
        row.appendChild(wrap); row.appendChild(info); row.appendChild(act);
        dom.shelterMineList.appendChild(row);
      });
    }
  }

  function renderShelterIfOpen() {
    if (dom.shelterModal && !dom.shelterModal.hidden) renderShelter();
  }

  function openShelter(sp) {
    if (!S.joined || !dom.shelterModal) return false;
    if (sp && PET_BY_ID[sp]) { shelterSpecies = sp; shelterTab = 'adopt'; }
    setShelterTab(shelterTab);
    dom.shelterModal.hidden = false;
    shelterOpen = true;
    walkPath = null;
    setChatOpen(false);
    renderShelter();
    return true;
  }

  function closeShelter() {
    if (!dom.shelterModal) return;
    dom.shelterModal.hidden = true;
    shelterOpen = false;
  }

  function adoptPet(sp, c, name) {
    const sd = petSpeciesDef(sp), cd = petColorDef(sp, c);
    if (!sd || !cd) return { ok: false, reason: 'bad' };
    if (S.pets.some(function (p) { return p.sp === sp && p.c === c; })) {
      toast('이미 ' + cd.name + josa(cd.name, '을', '를') + ' 분양받았어요');
      return { ok: false, reason: 'owned' };
    }
    if (S.pets.length >= PET_MAX) {
      toast('한 사람이 데려갈 수 있는 동물은 ' + PET_MAX + '마리까지예요');
      return { ok: false, reason: 'max' };
    }
    if (S.coins < cd.price) {
      toast('코인이 모자라요 · ' + cd.name + josa(cd.name, '은', '는') + ' ' + cd.price + '코인이에요');
      return { ok: false, reason: 'coins' };
    }
    const nm = (typeof name === 'string' ? name.trim() : '').slice(0, 8) || (cd.nick || cd.name);
    S.coins -= cd.price;
    S.pets.push({ sp: sp, c: c, n: nm });
    S.petIdx = S.pets.length - 1;
    S.petFedAt = Date.now();
    self.petPos = { x: self.x - 10, y: self.y + 8 };
    persist();
    updateWallet();
    updateBag();
    syncSelfPet();
    sendPet();
    burst(self.x, self.y - 10, '#ffd0e2', 14);
    sfx.fanfare();
    toast('🐾 ' + nm + josa(nm, '을', '를') + ' 분양받았어요! 내 뒤를 졸졸 따라와요');
    appendChat({ system: true, text: '🐾 ' + S.nickname + '님이 ' + sd.name + ' ' + nm + josa(nm, '을', '를') + ' 분양받았어요!' });
    if (dom.shelterName) dom.shelterName.value = '';
    renderShelter();
    return { ok: true, pet: S.pets[S.pets.length - 1] };
  }

  function buyPetFood(sp) {
    const f = PET_FOOD[sp];
    if (!f) return false;
    if (S.coins < f.price) {
      toast('코인이 모자라요 · ' + f.name + josa(f.name, '은', '는') + ' ' + f.price + '코인이에요');
      return false;
    }
    S.coins -= f.price;
    S.petFood[sp] = petFoodCount(sp) + 1;
    persist();
    updateWallet();
    sfx.pickup();
    toast('🍖 ' + f.name + josa(f.name, '을', '를') + ' 샀어요 · ' + S.petFood[sp] + '개 있어요');
    renderShelter();
    return true;
  }

  function setActivePet(index) {
    const i = Math.max(0, Math.min(S.pets.length - 1, Math.floor(Number(index) || 0)));
    if (!S.pets[i] || i === S.petIdx) return false;
    S.petIdx = i;
    persist();
    self.petPos = { x: self.x - 8, y: self.y + 8 };
    syncSelfPet();
    sendPet();
    toast('🐾 이제 ' + S.pets[i].n + josa(S.pets[i].n, '이', '가') + ' 따라와요');
    sfx.join();
    renderShelter();
    return true;
  }

  // 🍖 밥 주기 — 지금 데리고 다니는 동물이 배고플 때만 먹이를 먹습니다.
  // 배고픈 채로 오래 두면 친밀도가 시간당 2씩 조금씩 줄어요 (밥을 주면 그만큼 깎인 값에서 다시 올라감)
  function petBondDecay(pet, base) {
    if (!pet || pet !== activePet() || !petHungry()) return 0;
    const overMs = Date.now() - (S.petFedAt + PET_HUNGRY_MS);
    if (overMs <= 0) return 0;
    return Math.floor(overMs / 3600000) * 2;
  }

  function petBondInfo(pet) {
    const base = Math.max(0, Math.min(PET_BOND_MAX, Math.round(Number(pet && pet.bond) || 0)));
    const pts = Math.max(0, base - petBondDecay(pet, base));
    let step = PET_BOND_STEPS[0];
    PET_BOND_STEPS.forEach(function (x) { if (pts >= x.at) step = x; });
    return { pts: pts, pct: pts, lv: step.lv, name: step.name, base: base };
  }

  // 포만감 — 데리고 다니는 동물만 시간이 흐르고, 나머지는 가득 찬 상태로 쉽니다
  function petFullnessText(pet, isActive) {
    if (!isActive) return '포만감 가득';
    if (petHungry()) return '포만감 0% · 배고파요';
    const leftMs = Math.max(0, petHungryMsLeft());
    const pct = Math.min(100, Math.round(leftMs / PET_HUNGRY_MS * 100));
    const h = Math.floor(leftMs / 3600000), m = Math.floor((leftMs % 3600000) / 60000);
    return '포만감 ' + pct + '% · ' + (h > 0 ? h + '시간 ' : '') + m + '분 남음';
  }

  function feedActivePet() {
    const pet = activePet();
    if (!pet) {
      toast('아직 반려동물이 없어요 · 광장 북쪽 🐾 분양소에서 분양받아 보세요');
      return false;
    }
    const f = PET_FOOD[pet.sp];
    if (!f) return false;
    if (petFoodCount(pet.sp) <= 0) {
      toast('🍖 ' + pet.n + ' 먹이가 없어요 · 분양소 [🍖 먹이]에서 ' + f.name + josa(f.name, '을', '를') + ' 사 주세요');
      return false;
    }
    // 밥을 주기 전에 깎인 친밀도를 먼저 계산합니다 (먹인 시각을 새로 찍으면 방치 시간이 사라져요)
    const beforeBond = petBondInfo(pet);
    const wasHungry = petHungry();
    S.petFood[pet.sp] = petFoodCount(pet.sp) - 1;
    S.petFedAt = Date.now();
    pet.bond = Math.min(PET_BOND_MAX, beforeBond.pts + PET_BOND_UP);
    const afterBond = petBondInfo(pet);
    persist();
    const pos = self.petPos || { x: self.x, y: self.y };
    burst(pos.x, pos.y - 10, '#ff8fa3', 14);
    burst(pos.x, pos.y - 16, '#ffc2cf', 8);
    petTalk = { text: '냠냠! 🍖 고마워요', until: performance.now() + 2400 };
    self.petHearts = performance.now() + 1600;
    sfx.feed();
    toast('🍖 ' + pet.n + josa(pet.n, '이', '가') + ' 맛있게 먹었어요 · ' + (wasHungry ? '포만감 가득 · ' : '') +
      '💗 친밀도 +' + PET_BOND_UP + ' (' + afterBond.pct + '%)' +
      (afterBond.lv > beforeBond.lv ? ' · Lv.' + afterBond.lv + ' ' + afterBond.name + '!' : ''));
    net.send({ t: 'pet_feed' });
    syncSelfPet();
    sendPet();
    renderPetListIfOpen();
    return true;
  }

  let petFeedBtnState = '';
  function updatePetFeedBtn() {
    if (!dom.petFeedNear) return;
    const pet = activePet();
    const hungry = !!pet && petHungry();
    const label = !hungry ? '' : (petFoodCount(pet.sp) > 0 ? '밥 주기' : '먹이 필요');
    const state = hungry ? '1|' + label : '0';
    if (state === petFeedBtnState) return;
    petFeedBtnState = state;
    dom.petFeedNear.hidden = !hungry;
    if (dom.petFeedNearName) dom.petFeedNearName.textContent = label;
  }

  // 반려동물이 캐릭터 뒤를 따라옵니다 — 발끝이 조금 늦게 따라와 졸졸 걷는 느낌을 냅니다
  function updatePets(dt) {
    const list = [];
    if (self.pet) list.push(self);
    players.forEach(function (p) { if (p.pet && p.scene === sceneId) list.push(p); });
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      // 작아진 동물이 캐릭터 머리 위로 겹치지 않게, 뒤·옆으로 살짝 비켜 섭니다
      // 작아진 동물이 캐릭터 몸에 겹치지 않도록 발밑 옆자리에 섭니다 (걸으면 살짝 뒤처져 따라옵니다)
      const side = 15;
      let ox = side, oy = 1;
      if (p.dir === 'up') { ox = side; oy = 1; }
      else if (p.dir === 'down') { ox = -side; oy = 1; }
      else if (p.dir === 'left') { ox = side; oy = 1; }
      else if (p.dir === 'right') { ox = -side; oy = 1; }
      const tx = p.x + ox, ty = p.y + oy;
      if (!p.petPos) p.petPos = { x: tx, y: ty };
      const k = 1 - Math.exp(-dt * (p === self ? 9 : 12));
      p.petPos.x += (tx - p.petPos.x) * k;
      p.petPos.y += (ty - p.petPos.y) * k;
      const dx = tx - p.petPos.x, dy = ty - p.petPos.y;
      const moving = Math.hypot(dx, dy) > 1.1;
      p.petAnimT = (p.petAnimT || 0) + dt * (moving ? 9 : 1.3);
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 0.5) p.petDir = dx > 0 ? 'right' : 'left';
      else if (Math.abs(dy) > 0.5) p.petDir = dy > 0 ? 'down' : 'up';
      else p.petDir = p.dir || 'down';
    }
    // 배가 고파지는 순간 — 머리 위에 말풍선이 뜨고 [밥 주기] 버튼이 나타납니다
    if (self.pet && !self.pet.hungry && petHungry()) {
      syncSelfPet();
      net.send({ t: 'pet', pet: self.pet });
      const pet = activePet();
      if (pet) toast('🍖 ' + pet.n + josa(pet.n, '이', '가') + ' 배고파해요 · [🍖 밥 주기]로 먹이를 주세요');
    }
    // 친밀도가 100이 되거나(하트) 시간이 지나 깎여 100 아래로 내려가면 다른 사람 화면에도 바로 알립니다
    const petNow = activePet();
    if (self.pet && petNow && !!self.pet.maxBond !== (petBondInfo(petNow).pts >= PET_BOND_MAX)) {
      syncSelfPet();
      net.send({ t: 'pet', pet: self.pet });
    }
    updatePetFeedBtn();
    syncDailyIfNeeded();
  }

  // ---------------- 📋 우물 옆 안내원 · 일일 의뢰 ----------------
  function seoulDateKey(d) {
    const x = d || seoulDate();
    const pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
  }

  function dailyQuestForDate(key) {
    const parts = String(key || '').split('-').map(Number);
    const days = Math.floor(Date.UTC(parts[0], (parts[1] || 1) - 1, parts[2] || 1) / 86400000);
    const i = ((days % DAILY_QUESTS.length) + DAILY_QUESTS.length) % DAILY_QUESTS.length;
    return DAILY_QUESTS[i];
  }

  // 날짜가 바뀌면 새 의뢰로 리셋합니다 (accepted·done은 그날에만 유효)
  function dailyState() {
    const key = seoulDateKey();
    if (!S.daily || S.daily.date !== key) {
      S.daily = { date: key, accepted: false, done: false };
      persist();
    }
    return { key: key, def: dailyQuestForDate(key), st: S.daily };
  }

  let dailyCheckedAt = 0;
  function syncDailyIfNeeded() {
    const now = Date.now();
    if (now - dailyCheckedAt < 20000) return;
    dailyCheckedAt = now;
    dailyState();
  }

  function dailyItemName(def) {
    if (!def) return '';
    if (def.kind === 'fish') {
      const f = FISH.filter(function (x) { return x.id === def.item; })[0];
      return f ? f.name : def.item;
    }
    return (GATHER_ITEMS[def.item] && GATHER_ITEMS[def.item].name) || def.item;
  }
  function dailyItemHint(def) {
    if (!def) return '';
    if (def.kind === 'fish') return '연못가 낚시터에서 낚을 수 있어요';
    const g = GATHER_ITEMS[def.item];
    return (g && g.hint) ? g.hint + '에서 모을 수 있어요' : '마을에서 모을 수 있어요';
  }
  function dailyItemIcon(def) {
    if (!def) return '🌱';
    if (def.kind === 'fish') return '🐟';
    if (def.item === 'milk') return '🥛';
    if (def.item === 'egg') return '🥚';
    if (def.item === 'beef') return '🥩';
    if (def.item === 'chicken_meat') return '🍗';
    return '🧺';
  }
  function dailyHave(def) {
    if (!def) return 0;
    return def.kind === 'fish' ? fishBagCount(def.item) : gatherCount(def.item);
  }

  // 안내원 앞 행동 버튼 글씨 — 오늘 의뢰 상태에 따라 달라집니다
  function dailyLabel() {
    const d = dailyState();
    if (d.st.done) return '📋 오늘 의뢰 완료';
    if (d.st.accepted && dailyHave(d.def) >= d.def.n) return '📋 의뢰 납품';
    return '📋 오늘의 의뢰';
  }

  function dailyDateLabel(key) {
    const parts = String(key).split('-').map(Number);
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    const wd = ['일', '월', '화', '수', '목', '금', '토'][d.getUTCDay()];
    return parts[0] + '년 ' + parts[1] + '월 ' + parts[2] + '일 ' + wd + '요일';
  }

  function renderDailyQuest() {
    if (!dom.dailyModal || dom.dailyModal.hidden) return;
    const d = dailyState();
    const def = d.def, st = d.st;
    const have = dailyHave(def);
    const need = def.n;
    if (dom.dailyDate) dom.dailyDate.textContent = dailyDateLabel(d.key);
    if (dom.dailyTitleText) dom.dailyTitleText.textContent = def.title;
    if (dom.dailyDesc) dom.dailyDesc.textContent = def.desc;
    if (dom.dailyItemLabel) dom.dailyItemLabel.textContent = dailyItemIcon(def) + ' ' + dailyItemName(def);
    if (dom.dailyProgressText) dom.dailyProgressText.textContent = Math.min(have, need) + ' / ' + need;
    if (dom.dailyBar) dom.dailyBar.style.width = Math.max(0, Math.min(100, Math.round(have / need * 100))) + '%';
    if (dom.dailyProgress) dom.dailyProgress.classList.toggle('full', have >= need);
    if (dom.dailyReward) {
      dom.dailyReward.textContent = st.done
        ? '✅ 오늘 의뢰를 마쳤어요 · 보상 🪙 500코인을 받았어요'
        : '보상 🪙 ' + DAILY_COINS + '코인 · 하루에 한 번만 받을 수 있어요';
      dom.dailyReward.classList.toggle('done', !!st.done);
    }
    if (dom.dailyAccept) {
      dom.dailyAccept.hidden = !!st.done || !!st.accepted;
      dom.dailyAccept.disabled = !!st.done;
    }
    if (dom.dailyClaim) {
      dom.dailyClaim.hidden = !!st.done || !st.accepted;
      dom.dailyClaim.disabled = !!st.done || have < need;
      dom.dailyClaim.textContent = st.done ? '✅ 보상 받음' : (have >= need ? '🪙 보상 받기' : '🪙 ' + need + '개 모아야 해요');
    }
    if (dom.dailyNote) {
      dom.dailyNote.textContent = st.done
        ? '자정(00:00)이 지나면 새 의뢰가 걸립니다. 내일 다시 들러 주세요!'
        : (st.accepted
          ? '재료는 ' + dailyItemHint(def) + '. 자정(00:00)이 지나면 새 의뢰로 바뀝니다.'
          : '재료는 마을에서 모아 오면 돼요. [의뢰 수락]을 누른 뒤 [보상 받기]로 납품해요.');
    }
    if (dom.dailyArt) {
      const src = (ART.objectSprite({ kind: 'quest_npc' }) || {}).canvas;
      if (src) {
        const g = dom.dailyArt.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.clearRect(0, 0, dom.dailyArt.width, dom.dailyArt.height);
        const s = Math.max(1, Math.floor(Math.min(dom.dailyArt.width / src.width, dom.dailyArt.height / src.height)));
        const dw = src.width * s, dh = src.height * s;
        g.drawImage(src, Math.round((dom.dailyArt.width - dw) / 2), Math.round((dom.dailyArt.height - dh) / 2), dw, dh);
      }
    }
  }

  function openDailyQuest() {
    if (!S.joined || !dom.dailyModal) return false;
    // 창을 먼저 띄운 뒤 그립니다 (renderDailyQuest는 창이 열려 있을 때만 그립니다)
    dom.dailyModal.hidden = false;
    renderDailyQuest();
    walkPath = null;
    setChatOpen(false);
    return true;
  }
  function closeDailyQuest() {
    if (!dom.dailyModal) return;
    dom.dailyModal.hidden = true;
  }

  function acceptDailyQuest() {
    const d = dailyState();
    if (d.st.done) { toast('📋 오늘 의뢰는 이미 마쳤어요 · 내일 새 의뢰가 걸려요'); return false; }
    if (d.st.accepted) return true;
    d.st.accepted = true;
    persist();
    sfx.chat();
    toast('📋 오늘의 의뢰를 받았어요 · ' + d.def.title);
    renderDailyQuest();
    return true;
  }

  function claimDailyQuest() {
    const d = dailyState();
    const def = d.def, st = d.st;
    if (st.done) { toast('📋 오늘 의뢰는 이미 마쳤어요 · 내일 새 의뢰가 걸려요'); return false; }
    if (!st.accepted) { acceptDailyQuest(); return false; }
    const have = dailyHave(def);
    if (have < def.n) {
      toast(dailyItemName(def) + josa(dailyItemName(def), '이', '가') + ' 모자라요 · ' + Math.min(have, def.n) + '/' + def.n + ' (' + dailyItemHint(def) + ')');
      return false;
    }
    if (def.kind === 'fish') S.fishBag[def.item] = have - def.n;
    else S.inv[def.item] = have - def.n;
    addCoins(DAILY_COINS);
    st.done = true;
    persist();
    updateWallet();
    updateBag();
    burst(self.x, self.y - 12, '#ffd76b', 16);
    sfx.fanfare();
    toast('📋 오늘의 의뢰를 마쳤어요! 🪙 ' + DAILY_COINS + '코인을 받았어요');
    appendChat({ system: true, text: '📋 ' + S.nickname + '님이 오늘의 의뢰를 마치고 ' + DAILY_COINS + '코인을 받았어요!' });
    renderDailyQuest();
    return true;
  }

  /* ----- 안내원·분양소에서 다가갈 수 있는 곳 ----- */
  // 🧑‍🌾 우물 옆 마을 안내원 — 일일 의뢰를 걸어 두는 사람
  function dailySpot() {
    if (sceneId !== 'outside') return null;
    let best = null, bestD = BOARD_RADIUS;
    SCENES.outside.objects.forEach(function (o) {
      if (o.kind !== 'quest_npc') return;
      const d = Math.hypot(o.x * TILE - self.x, o.y * TILE - (self.y - 2));
      if (d < bestD) { bestD = d; best = o; }
    });
    return best;
  }

  function shelterStaff() {
    if (sceneId !== 'shelter') return null;
    const o = scene.objects.filter(function (x) { return x.kind === 'shelter_staff'; })[0];
    if (!o) return null;
    const d = Math.hypot(o.x * TILE - self.x, o.y * TILE - (self.y - 2));
    return d < SHELTER_RADIUS ? { o: o, d: d } : null;
  }

  function nearCage() {
    if (sceneId !== 'shelter') return null;
    let best = null, bestD = CAGE_RADIUS;
    scene.objects.forEach(function (o) {
      if (o.kind !== 'cage') return;
      const d = Math.hypot(o.x * TILE - self.x, (o.y * TILE - 6) - (self.y - 2));
      if (d < bestD) { bestD = d; best = o; }
    });
    return best ? { o: best, d: bestD } : null;
  }

  // 내 캐릭터 창의 반려동물 목록 — 누르면 데리고 다닐 동물이 바뀝니다
  function renderPetList() {
    if (!dom.petList) return;
    dom.petList.textContent = '';
    if (!S.pets.length) {
      dom.petList.appendChild(el('p', 'hat-empty', '아직 반려동물이 없어요 · 마을 광장 북쪽 🐾 분양소에서 분양받아 보세요.'));
      return;
    }
    const cur = Math.max(0, Math.min(S.pets.length - 1, S.petIdx | 0));
    if (dom.petFeedNow) dom.petFeedNow.disabled = !S.pets.length;
    S.pets.forEach(function (pet, i) {
      const b = el('button', 'hat-opt');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', i === cur ? 'true' : 'false');
      const cv = petIconCanvas(pet.sp, pet.c, 36);
      if (cv) b.appendChild(cv);
      else b.appendChild(el('span', 'none-mark', '🐾'));
      b.appendChild(el('small', null, pet.n + (i === cur ? ' · 따라오는 중' : '')));
      const bd = petBondInfo(pet);
      const bond = el('span', 'pet-bond');
      const fill = document.createElement('i');
      fill.style.width = bd.pct + '%';
      bond.appendChild(fill);
      b.appendChild(bond);
      b.appendChild(el('small', 'pet-bond-txt', '친밀도 ' + bd.pct + '% · Lv.' + bd.lv + ' ' + bd.name));
      b.appendChild(el('small', 'pet-full-txt', petFullnessText(pet, i === cur)));
      b.addEventListener('click', function () { setActivePet(i); });
      dom.petList.appendChild(b);
    });
  }
  /* ----- ✏️ 반려동물 이름 짓기·바꾸기 ----- */
  let renamePetIdx = -1;

  function openPetRename(i) {
    if (!S.pets.length) { toast('아직 반려동물이 없어요 · 분양소에서 분양받아 보세요'); return; }
    const idx = Math.max(0, Math.min(S.pets.length - 1, (i === undefined || i === null) ? (S.petIdx | 0) : (i | 0)));
    renamePetIdx = idx;
    const pet = S.pets[idx];
    const sp = petSpeciesDef(pet.sp), cd = petColorDef(pet.sp, pet.c);
    if (dom.petNameTitle) dom.petNameTitle.textContent = '이름 지어 주기';
    if (dom.petNameNote) dom.petNameNote.textContent = (sp ? sp.name : '동물') + ' · ' + (cd ? cd.name : '') + ' — 1~8자까지 지을 수 있어요.';
    if (dom.petNameInput) dom.petNameInput.value = pet.n || '';
    closeAvatarModal();
    closeShelter();
    if (dom.petNameModal) dom.petNameModal.hidden = false;
    walkPath = null;
    setChatOpen(false);
    setTimeout(function () { try { dom.petNameInput.focus(); dom.petNameInput.select(); } catch (e) {} }, 60);
    return true;
  }

  function closePetRename() {
    if (dom.petNameModal) dom.petNameModal.hidden = true;
    renamePetIdx = -1;
  }

  function savePetRename() {
    if (renamePetIdx < 0 || !S.pets[renamePetIdx]) { closePetRename(); return false; }
    const nm = String((dom.petNameInput && dom.petNameInput.value) || '').replace(/[<>\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);
    if (!nm) { toast('이름을 한 글자 이상 적어 주세요'); try { dom.petNameInput.focus(); } catch (e) {} return false; }
    const pet = S.pets[renamePetIdx];
    const old = pet.n;
    pet.n = nm;
    persist();
    renderPetListIfOpen();
    renderShelterIfOpen();
    sendPet();
    closePetRename();
    toast('🐾 ' + (old && old !== nm ? old + ' → ' + nm : nm) + josa(nm, '으로', '로') + ' 이름을 지었어요');
    return true;
  }

  function renderPetListIfOpen() {
    if (dom.avatarModal && !dom.avatarModal.hidden) renderPetList();
  }

  if (dom.shelterClose) dom.shelterClose.addEventListener('click', closeShelter);
  if (dom.salonClose) dom.salonClose.addEventListener('click', closeSalon);
  if (dom.salonModal) dom.salonModal.addEventListener('click', function (e) { if (e.target === dom.salonModal) closeSalon(); });
  if (dom.salonReset) dom.salonReset.addEventListener('click', resetSalonLook);
  if (dom.salonDone) dom.salonDone.addEventListener('click', closeSalon);
  // 🥃 바닷가 재즈바 — 칵테일·음료 창, 마스터 대화창, 피아노
  initJazzUI();
  // 👥 왼쪽 위 'N명 접속' — 누르면 지금 있는 사람과 자리
  initWhoUI();
  if (dom.shelterModal) dom.shelterModal.addEventListener('click', function (e) { if (e.target === dom.shelterModal) closeShelter(); });
  if (dom.shelterTabAdopt) dom.shelterTabAdopt.addEventListener('click', function () { setShelterTab('adopt'); });
  if (dom.shelterTabFood) dom.shelterTabFood.addEventListener('click', function () { setShelterTab('food'); });
  if (dom.shelterTabMine) dom.shelterTabMine.addEventListener('click', function () { setShelterTab('mine'); });
  if (dom.dailyClose) dom.dailyClose.addEventListener('click', closeDailyQuest);
  if (dom.dailyModal) dom.dailyModal.addEventListener('click', function (e) { if (e.target === dom.dailyModal) closeDailyQuest(); });
  if (dom.dailyAccept) dom.dailyAccept.addEventListener('click', function () { acceptDailyQuest(); });
  if (dom.dailyClaim) dom.dailyClaim.addEventListener('click', function () { claimDailyQuest(); });
  if (dom.petFeedNear) dom.petFeedNear.addEventListener('click', function () { feedActivePet(); });
  if (dom.petRenameBtn) dom.petRenameBtn.addEventListener('click', function () { openPetRename(); });
  if (dom.petFeedNow) dom.petFeedNow.addEventListener('click', function () {
    if (feedActivePet()) renderPetListIfOpen();
  });
  if (dom.petNameSave) dom.petNameSave.addEventListener('click', savePetRename);
  if (dom.petNameClose) dom.petNameClose.addEventListener('click', closePetRename);
  if (dom.petNameModal) dom.petNameModal.addEventListener('click', function (e) { if (e.target === dom.petNameModal) closePetRename(); });
  if (dom.petNameInput) dom.petNameInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); savePetRename(); } });

  // 🍳 가스레인지 요리
  let cookOpen = false;
  let cookStove = null;        // 요리 창을 연 가스레인지(놓인 가구)
  let cookWarnedFull = false;   // 가방이 가득 차 완성 요리를 못 받았을 때 안내를 한 번만
  let cookUiSecond = -1;        // 요리 창을 1초마다 새로 그리기 위한 마지막 초

  function stovesHere() {
    if (sceneId === 'outside') return [];
    return placedFor(sceneId).filter(function (f) { return f.id === STOVE_ID; });
  }

  function stoveFront(f) {
    const span = furnSize(f);
    return { x: (f.x + span.w / 2) * TILE, y: (f.y + span.h) * TILE + 2 };
  }

  function distToStove(f) {
    if (!f) return Infinity;
    const p = stoveFront(f);
    return Math.hypot(p.x - self.x, p.y - (self.y - 2));
  }

  function nearStove() {
    let best = null, bestD = STOVE_RADIUS;
    stovesHere().forEach(function (f) {
      const d = distToStove(f);
      if (d < bestD) { bestD = d; best = f; }
    });
    return best;
  }

  function openCook(stove) {
    if (!S.joined) return false;
    cookStove = stove || nearStove();
    if (!cookStove) { toast('가스레인지 가까이에서 요리할 수 있어요'); return false; }
    renderCook();
    dom.cookModal.hidden = false;
    cookOpen = true;
    S.cookOpen = true;
    walkPath = null;
    setChatOpen(false);
    return true;
  }

  function closeCook() {
    dom.cookModal.hidden = true;
    cookOpen = false;
    S.cookOpen = false;
    cookStove = null;
  }

  function renderCook() {
    if (!dom.cookList) return;
    dom.cookList.innerHTML = '';
    const cooking = S.cooking;
    const leftSec = cookLeftSec();
    // 조리 중이면 창 맨 위에 무엇을 얼마나 더 기다리면 되는지 보여 줍니다
    if (dom.cookStatus) {
      dom.cookStatus.hidden = !cooking;
      if (cooking) {
        const cr = cookRecipeById(cooking.recipeId);
        const total = cr ? cookMs(cr) : COOK_DEFAULT_MS;
        const pct = total > 0 ? Math.max(0, Math.min(1, 1 - cookLeftMs() / total)) : 1;
        if (dom.cookStatusText) {
          dom.cookStatusText.textContent = leftSec > 0
            ? '🍳 ' + cookName() + ' 조리 중... ' + leftSec + '초'
            : '🍳 ' + cookName() + ' 완성! 가방 자리가 나면 담아 드려요';
        }
        if (dom.cookBar) dom.cookBar.style.width = (pct * 100).toFixed(1) + '%';
      }
    }
    if (dom.cookNote) {
      const ing = COOK_RECIPES.map(function (r) { return itemName('gather', r.need) + ' ' + gatherCount(r.need); }).join(' · ');
      dom.cookNote.textContent = '재료 하나로 요리 하나를 만들어요. ' + ing +
        ' · 조리 시간은 계란프라이·따뜻한 우유 30초, 스테이크 1분이에요. 만든 요리는 가방에서 [먹기]로 먹거나 잡화점에 팔 수 있어요.';
    }
    if (!COOK_RECIPES.length) {
      dom.cookList.appendChild(el('p', 'shop-empty', '아직 만들 수 있는 요리가 없어요.'));
      return;
    }
    COOK_RECIPES.forEach(function (r) {
      const need = r.n || 1;
      const have = gatherCount(r.need);
      const dishHave = gatherCount(r.dish);
      const mine = !!cooking && cooking.recipeId === r.dish;
      const row = el('div', 'shop-row cook-row');
      const wrap = el('div', 'icon-wrap');
      wrap.appendChild(iconCanvas(r.dish, 30));
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', r.icon + ' ' + r.name));
      const meta = el('div', 'meta');
      meta.appendChild(el('span', have >= need ? 'have' : 'desc', itemName('gather', r.need) + ' ' + need + '개'));
      meta.appendChild(el('span', 'desc', ' · 가방 ' + have + '개'));
      meta.appendChild(el('span', 'price', ' · ' + ((GATHER_ITEMS[r.dish] || {}).price || 0) + '코인'));
      meta.appendChild(el('span', 'desc', ' · ⏱️ ' + cookTimeLabel(cookMs(r))));
      if (dishHave > 0) meta.appendChild(el('span', 'price', ' · 만든 요리 ' + dishHave + '개'));
      if (mine) meta.appendChild(el('span', 'have', ' · 조리 중 ' + leftSec + '초'));
      info.appendChild(meta);
      const act = el('div', 'act');
      const b = el('button', 'mini' + (have >= need && !cooking ? ' accent' : ''), mine ? '조리 중…' : '요리하기');
      b.disabled = !!cooking || have < need;
      b.title = cooking
        ? (mine ? '지금 조리 중이에요' : '조리가 끝난 뒤에 다시 눌러 주세요')
        : (have < need ? itemName('gather', r.need) + ' ' + need + '개가 필요해요' : cookTimeLabel(cookMs(r)) + ' 뒤에 완성돼요');
      b.addEventListener('click', function () { cookDish(r.dish); });
      act.appendChild(b);
      row.appendChild(wrap); row.appendChild(info); row.appendChild(act);
      dom.cookList.appendChild(row);
    });
  }

  /* ----- ⏱️ 조리 시간 (계란프라이·따뜻한 우유 30초 · 스테이크 1분) ----- */
  function cookRecipeById(id) {
    return COOK_RECIPES.filter(function (r) { return r.dish === id; })[0] || null;
  }

  function cookMs(r) {
    return Math.max(1000, Number(r && r.ms) || COOK_DEFAULT_MS);
  }

  function cookLeftMs() {
    return S.cooking ? Math.max(0, S.cooking.readyAt - Date.now()) : 0;
  }

  function cookLeftSec() {
    return Math.ceil(cookLeftMs() / 1000);
  }

  function cookName() {
    const r = S.cooking ? cookRecipeById(S.cooking.recipeId) : null;
    return r ? r.name : '';
  }

  // 30000 → '30초', 60000 → '1분'
  function cookTimeLabel(ms) {
    const sec = Math.round((Number(ms) || 0) / 1000);
    if (sec < 60) return sec + '초';
    return (sec % 60 === 0) ? (sec / 60) + '분' : Math.floor(sec / 60) + '분 ' + (sec % 60) + '초';
  }

  function cookDish(dishId) {
    const r = cookRecipeById(dishId);
    if (!r) return false;
    // 조리 중에는 다른 요리를 겹쳐 시작할 수 없어요
    if (S.cooking) {
      const left = cookLeftSec();
      toast(left > 0
        ? '🍳 ' + cookName() + ' 조리 중이에요 · ' + left + '초 뒤에 완성돼요'
        : '🍳 ' + cookName() + '이 완성됐어요 · 잡화점에서 가방을 비워 주세요');
      return false;
    }
    if (!nearStove()) { toast('가스레인지 가까이에서 요리할 수 있어요'); return false; }
    const need = r.n || 1;
    if (gatherCount(r.need) < need) {
      toast('재료가 모자라요 · ' + itemName('gather', r.need) + ' ' + need + '개가 필요해요');
      return false;
    }
    S.inv[r.need] = gatherCount(r.need) - need;
    const ms = cookMs(r);
    S.cooking = { recipeId: r.dish, readyAt: Date.now() + ms };
    cookWarnedFull = false;
    cookUiSecond = -1;
    persist();
    updateBag();
    renderShopIfOpen();
    renderCook();
    const st = cookStove || nearStove();
    if (st) {
      const p = stoveFront(st);
      burst(p.x, p.y - 34, '#ffe6a8', 8);
    }
    sfx.cook();
    toast('🍳 ' + r.name + josa(r.name, '을', '를') + ' 조리 시작 · ' + cookTimeLabel(ms) + ' 뒤에 완성돼요');
    return true;
  }

  // 시간이 다 된 요리를 가방에 담습니다 — 가방이 가득 차면 자리가 날 때까지 기다립니다.
  function finishCooking() {
    if (!S.cooking) return false;
    const r = cookRecipeById(S.cooking.recipeId);
    if (!r) { S.cooking = null; persist(); if (cookOpen) renderCook(); return false; }
    if (bagTotal() >= BAG_MAX) {
      if (!cookWarnedFull) {
        cookWarnedFull = true;
        toast('가방이 가득 찼어요 · 잡화점에서 팔고 ' + r.name + josa(r.name, '을', '를') + ' 받아 주세요');
      }
      if (cookOpen) renderCook();
      return false;
    }
    S.cooking = null;
    cookWarnedFull = false;
    cookUiSecond = -1;
    S.inv[r.dish] = gatherCount(r.dish) + 1;
    persist();
    updateBag();
    renderShopIfOpen();
    if (cookOpen) renderCook();
    const st = sceneId === 'outside' ? null : stovesHere()[0];
    if (st) {
      const p = stoveFront(st);
      burst(p.x, p.y - 34, '#ffe6a8', 14);
    }
    sfx.cookDone();
    toast('🍳 ' + r.name + ' 완성! 가방에 담았어요 · [먹기] 또는 잡화점에서 팔기');
    return true;
  }

  // 매 프레임 — 조리가 끝났는지 보고, 요리 창이 열려 있으면 1초마다 남은 시간을 새로 그립니다.
  function cookTick() {
    if (S.cooking) {
      if (cookLeftMs() <= 0) finishCooking();
      const sec = cookLeftSec();
      if (cookOpen && sec !== cookUiSecond) { cookUiSecond = sec; renderCook(); }
    } else if (cookUiSecond !== -1) {
      cookUiSecond = -1;
      if (cookOpen) renderCook();
    }
  }

  // 가스레인지 위에 지금 조리 중인 음식과 남은 시간을 띄웁니다
  function drawCookingLabel() {
    if (!S.cooking || sceneId === 'outside') return;
    const stoves = stovesHere();
    if (!stoves.length) return;
    const st = stoves[0];
    const span = furnSize(st);
    const head = project((st.x + span.w / 2) * TILE, st.y * TILE - 18);
    if (head.x < -80 || head.x > viewW + 80 || head.y < -40 || head.y > viewH + 40) return;
    const left = cookLeftSec();
    const text = left > 0 ? '🍳 ' + cookName() + ' ' + left + '초' : '🍳 ' + cookName() + ' 완성!';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = FONT_11B;
    const w = ctx.measureText(text).width + 16;
    const h = 19;
    const x = head.x - w / 2, y = head.y - h;
    ctx.fillStyle = 'rgba(255,252,244,.97)';
    ctx.strokeStyle = 'rgba(196,140,60,.45)';
    ctx.lineWidth = 1;
    roundRect(x, y, w, h, 9);
    ctx.fill();
    ctx.stroke();
    // 남은 시간 막대 (찬 만큼 완성에 가까워요)
    const cr = cookRecipeById(S.cooking.recipeId);
    const total = cr ? cookMs(cr) : COOK_DEFAULT_MS;
    const pct = total > 0 ? Math.max(0, Math.min(1, 1 - cookLeftMs() / total)) : 1;
    ctx.fillStyle = 'rgba(240,205,120,.35)';
    ctx.fillRect(x + 4, y + h + 2, w - 8, 3);
    ctx.fillStyle = '#e0a53c';
    ctx.fillRect(x + 4, y + h + 2, (w - 8) * pct, 3);
    ctx.fillStyle = '#7a4a13';
    ctx.fillText(text, head.x, y + h / 2 + 0.5);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  /* ------------------------------------------------------------------ ✨ 요리 먹기 · 음식별 반짝이 (최대 10분) */
  function sparkleLeftMs() {
    return Math.max(0, (S.sparkleUntil || 0) - Date.now());
  }

  function sparkleDurationFor(id) {
    const map = window.COOK_SPARKLE_BY_DISH || {};
    if (typeof map[id] === 'number' && map[id] > 0) return Math.min(SPARKLE_MS, map[id]);
    const rec = (window.COOK_RECIPES || []).filter(function (r) { return r.dish === id; })[0];
    if (rec && typeof rec.sparkleMs === 'number' && rec.sparkleMs > 0) return Math.min(SPARKLE_MS, rec.sparkleMs);
    return 5 * 60 * 1000;
  }

  function eatDish(id) {
    if (gatherCount(id) <= 0) { toast('가방에 없는 요리예요'); return false; }
    const def = GATHER_ITEMS[id] || {};
    if (!def.cooked) { toast('요리만 먹을 수 있어요'); return false; }
    const ms = sparkleDurationFor(id);
    const mins = Math.max(1, Math.round(ms / 60000));
    S.inv[id] = gatherCount(id) - 1;
    S.sparkleUntil = Date.now() + ms;
    self.sparkleUntil = S.sparkleUntil;
    persist();
    updateBag();
    renderShopIfOpen();
    burst(self.x, self.y - 16, '#fff2b0', 20);
    sfx.eat();
    // 같은 마을에 있는 다른 사람 화면에도 반짝이가 보이도록 서버에 알립니다
    if (S.connected) net.send({ t: 'sparkle', leftMs: ms });
    toast('✨ 기분이 좋아졌다! · ' + mins + '분 동안 반짝반짝 ✨');
    return true;
  }

  /* ------------------------------------------------------------------ 🥖 빵 효과 (10분 · 반짝이 없음) */
  // 빵집에서 구운 빵을 먹으면 10분짜리 효과가 생깁니다.
  //   🥖 바게트 → 걷는 속도 1.4배  ·  🥐 소금빵 → 낚시 입질까지 기다리는 시간 절반
  // 두 효과는 서로 독립된 타이머이고, 같은 빵을 다시 먹으면 10분으로 갱신됩니다.
  // 요리(반짝이)와 달리 빛나거나 별이 뜨는 이펙트는 전혀 없습니다 — 실제 효과만 있습니다.
  function speedBuffLeft() { return Math.max(0, (S.buffSpeedUntil || 0) - Date.now()); }
  function biteBuffLeft() { return Math.max(0, (S.buffBiteUntil || 0) - Date.now()); }
  function speedMul() { return speedBuffLeft() > 0 ? SPEED_BUFF_MUL : 1; }

  // 남은 시간을 9:59 모양으로
  function mmss(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(total / 60), s = total % 60;
    return m + ':' + (s < 10 ? '0' + s : s);
  }

  // 상단 HUD의 작은 빵 효과 칩 — 남은 시간이 1초 바뀔 때만 그립니다.
  let buffHudLast = '';
  function updateBuffHud() {
    if (!dom.buffChip) return;
    const sp = speedBuffLeft(), bi = biteBuffLeft();
    const key = Math.ceil(sp / 1000) + '|' + Math.ceil(bi / 1000);
    if (key === buffHudLast) return;
    buffHudLast = key;
    const on = sp > 0 || bi > 0;
    dom.buffChip.hidden = !on;
    if (!on) return;
    if (dom.buffSpeed) dom.buffSpeed.hidden = sp <= 0;
    if (dom.buffBite) dom.buffBite.hidden = bi <= 0;
    if (dom.buffSpeedTime) dom.buffSpeedTime.textContent = mmss(sp);
    if (dom.buffBiteTime) dom.buffBiteTime.textContent = mmss(bi);
    const parts = [];
    if (sp > 0) parts.push('🥖 빨리 걷기 ' + mmss(sp));
    if (bi > 0) parts.push('🥐 낚시 입질 ' + mmss(bi));
    dom.buffChip.title = parts.join(' · ');
  }

  // 소금빵을 먹은 순간 이미 찌를 던져 기다리고 있다면, 남은 기다림도 절반으로 줄입니다.
  function shortenFishingWait() {
    if (!fishing || fishing.bit) return;
    const now = performance.now();
    const left = fishing.end - now;
    if (left <= 0) return;
    const cut = Math.round(left * (1 - BITE_BUFF_MUL));
    fishing.t0 -= cut;
    fishing.biteAt -= cut;
    fishing.end -= cut;
  }

  // 🥖🥐 빵 먹기 — 가방에서 바로. 효과만 생기고 이펙트는 없습니다.
  function eatBread(id) {
    const b = BREAD_BY_ID[id];
    if (!b) { toast('먹을 수 있는 빵이 아니에요'); return false; }
    if (gatherCount(id) <= 0) { toast('가방에 없는 빵이에요'); return false; }
    const ms = Math.max(1000, Number(b.buffMs) || BREAD_BUFF_MS);
    const mins = Math.max(1, Math.round(ms / 60000));
    S.inv[id] = gatherCount(id) - 1;
    if (b.buff === 'speed') {
      S.buffSpeedUntil = Date.now() + ms;
    } else if (b.buff === 'bite') {
      S.buffBiteUntil = Date.now() + ms;
      shortenFishingWait();
    }
    persist();
    updateBag();
    renderShopIfOpen();
    updateBuffHud();
    sfx.eat();
    toast(b.icon + ' ' + b.name + josa(b.name, '을', '를') + ' 먹었어요! · ' + mins + '분 동안 ' + b.effect);
    return true;
  }

  // 캐릭터 주변에 떠다니는 별·빛 도트 (요리를 먹은 뒤 5분 동안)
  // — 작은 빛무리 위에 네 갈래 반짝이 별이 떠올랐다 사라지길 반복합니다.
  function drawSparkles(p, t) {
    const left = Math.max(0, ((p.sparkleUntil || 0) - Date.now()));
    if (!left) return;
    const fade = Math.min(1, left / 3000);   // 끝나기 3초 전부터 서서히 사라집니다
    // 캐릭터를 감싼 은은한 금빛 후광
    const aura = ctx.createRadialGradient(p.x, p.y - 12, 2, p.x, p.y - 12, 18);
    aura.addColorStop(0, 'rgba(255,232,150,' + (0.16 * fade).toFixed(3) + ')');
    aura.addColorStop(1, 'rgba(255,232,150,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(p.x - 18, p.y - 30, 36, 36);
    const sizes = [2, 1, 1, 3];
    for (let i = 0; i < 12; i++) {
      const k = (t * 0.42 + i * 0.084) % 1;
      const ang = i * 1.91 + t * 0.8;
      const rx = 9 + Math.sin(t * 1.4 + i * 1.7) * 5;
      const x = Math.round(p.x + Math.cos(ang) * rx);
      const y = Math.round(p.y - 2 - k * 34);
      const a = Math.sin(k * Math.PI) * fade;
      if (a <= 0.03) continue;
      const size = sizes[i % sizes.length];
      const big = size >= 2;
      // 빛무리
      const g2 = ctx.createRadialGradient(x, y, 0, x, y, size + 4.5);
      g2.addColorStop(0, 'rgba(255,236,160,' + (a * 0.7).toFixed(3) + ')');
      g2.addColorStop(1, 'rgba(255,236,160,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(x - size - 5, y - size - 5, size * 2 + 10, size * 2 + 10);
      // 네 갈래 별 — 가로·세로로 길게 빛나는 모양
      ctx.globalAlpha = a;
      ctx.fillStyle = i % 2 ? '#fffbe2' : '#ffd257';
      ctx.fillRect(x - size, y, size * 2 + 1, 1);
      ctx.fillRect(x, y - size, 1, size * 2 + 1);
      if (big) {
        ctx.fillRect(x - 1, y - size - 1, 1, 1);
        ctx.fillRect(x + 1, y - size - 1, 1, 1);
        ctx.fillRect(x - 1, y + size + 1, 1, 1);
        ctx.fillRect(x + 1, y + size + 1, 1, 1);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  if (dom.cookClose) dom.cookClose.addEventListener('click', closeCook);
  if (dom.cookModal) dom.cookModal.addEventListener('click', function (e) { if (e.target === dom.cookModal) closeCook(); });

  /* ------------------------------------------------------------------ 🌱 텃밭 농사 */
  // 오른쪽 텃밭의 빈 밭 여섯 칸. 호미가 있으면 가방의 채집물을 심고, 60초마다 다시 자라 모두 다섯 번 수확해요.
  // 밭 상태는 서버(VillageRoom SQLite farmPlots)에 저장되어 다른 사람 화면에도 그대로 보입니다.
  let seedPlot = null;         // 지금 씨앗을 고르는 밭

  function farmPlotsOf() {
    return scene.objects.filter(function (o) { return o.kind === 'plot'; });
  }

  function farmOf(plotId) {
    const p = S.farm && S.farm[plotId];
    if (!p || typeof p !== 'object') return null;
    // 예전에 심어 둔 밭(사과·복숭아)도 수확할 수 있게 채집물이면 모두 인정합니다.
    // 새로 심는 작물은 FARM_CROPS(야채·식물류)만 — 나무 과일은 심을 수 없어요.
    if (!GATHER_ITEMS[p.item]) return null;
    return p;
  }

  function farmLeftMs(p) {
    if (!p) return 0;
    const at = Number(p.plantedAt) || 0;
    return Math.max(0, FARM_GROW_MS - (Date.now() - at));
  }

  function farmReady(p) { return !!p && farmLeftMs(p) <= 0; }

  function findNearPlot() {
    if (sceneId !== 'outside') return null;
    let best = null, bestD = PLOT_RADIUS;
    farmPlotsOf().forEach(function (o) {
      const d = Math.hypot(o.x * TILE - self.x, (o.y * TILE) - (self.y - 2));
      if (d < bestD) { bestD = d; best = o; }
    });
    return best;
  }

  function distToPlot(o) {
    if (!o) return Infinity;
    return Math.hypot(o.x * TILE - self.x, (o.y * TILE) - (self.y - 2));
  }

  function plotAtPoint(wx, wy) {
    if (sceneId !== 'outside') return null;
    for (let i = 0; i < scene.objects.length; i++) {
      const o = scene.objects[i];
      if (o.kind !== 'plot') continue;
      const x = o.x * TILE, y = o.y * TILE;
      if (wx > x - 14 && wx < x + 14 && wy > y - 26 && wy < y + 8) return o;
    }
    return null;
  }

  function openSeed(plot) {
    if (!plot) return;
    if (!S.hoe) { toast('잡화점에서 호미를 먼저 사 오세요!'); return; }
    seedPlot = plot;
    renderSeedModal();
    dom.seedModal.hidden = false;
    S.seedOpen = true;
    walkPath = null;
  }

  function closeSeed() {
    dom.seedModal.hidden = true;
    S.seedOpen = false;
    seedPlot = null;
  }

  function renderSeedModal() {
    if (!dom.seedList) return;
    dom.seedList.innerHTML = '';
    const have = FARM_CROPS.filter(function (id) { return gatherCount(id) > 0; });
    if (dom.seedTitle) dom.seedTitle.textContent = '무엇을 심을까요?';
    if (dom.seedNote) {
      dom.seedNote.textContent = have.length
        ? '가방에 있는 채집물 하나를 심어요. 60초마다 다시 자라 모두 ' + FARM_MAX + '번 수확할 수 있어요. 밭은 매일 아침 8시에 새로 시작해요.'
        : '가방에 심을 채집물이 없어요. 마을에서 야채·허브·버섯을 캐 보세요!';
    }
    if (!have.length) {
      dom.seedList.appendChild(el('p', 'shop-empty', '가방이 비어 있어요 · 밭에는 당근·양배추·허브·버섯만 심을 수 있고, 나무 과일은 심을 수 없어요.'));
      return;
    }
    have.forEach(function (id) {
      const row = el('div', 'shop-row seed-row');
      const wrap = el('div', 'icon-wrap');
      wrap.appendChild(iconCanvas(id, 30));
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', itemName('gather', id)));
      const meta = el('div', 'meta');
      meta.appendChild(el('span', 'have', '가방 ' + gatherCount(id) + '개'));
      meta.appendChild(el('span', 'desc', ' · 1개를 심어요'));
      info.appendChild(meta);
      const act = el('div', 'act');
      const b = el('button', 'mini accent', '심기');
      b.addEventListener('click', function () { plantCrop(id); });
      act.appendChild(b);
      row.appendChild(wrap); row.appendChild(info); row.appendChild(act);
      dom.seedList.appendChild(row);
    });
  }

  function plantCrop(item) {
    if (!seedPlot) return false;
    if (!S.hoe) { toast('잡화점에서 호미를 먼저 사 오세요!'); return false; }
    // 밭에는 야채·식물류(당근·양배추·허브·버섯)만. 나무에서 따는 과일은 심을 수 없어요.
    if (FARM_CROPS.indexOf(item) === -1) {
      toast('나무 과일은 밭에 심을 수 없어요 · 밭에는 당근·양배추·허브·버섯만!');
      return false;
    }
    if (gatherCount(item) <= 0) { toast('가방에 그 작물이 없어요'); return false; }
    const plot = seedPlot;
    S.inv[item] = gatherCount(item) - 1;
    S.farm[plot.id] = { item: item, left: FARM_MAX, plantedAt: Date.now() };
    persist();
    updateBag();
    renderShopIfOpen();
    const planted = net.send({ t: 'farm_plant', plot: plot.id, item: item });
    // 🏷️ 혼자 둘러보는(오프라인) 중에도 심은 것으로 세어 둡니다 (온라인은 서버 확인 farm_ok에서 셈)
    if (!planted) bumpTitleCount('farm', 1);
    closeSeed();
    burst(plot.x * TILE, plot.y * TILE - 4, '#a8d890', 10);
    sfx.wheat();
    toast('🌱 ' + itemName('gather', item) + josa(itemName('gather', item), '을', '를') + ' 심었어요 · 60초 뒤부터 수확할 수 있어요');
    return true;
  }

  function harvestFarm(plot) {
    if (!plot) return false;
    const p = farmOf(plot.id);
    if (!p) { toast('빈 밭이에요 · [심기]로 작물을 심어 보세요'); return false; }
    if (!farmReady(p)) {
      const left = Math.ceil(farmLeftMs(p) / 1000);
      toast('🌱 아직 자라는 중이에요 · ' + left + '초 뒤에 수확할 수 있어요');
      return false;
    }
    const sent = net.send({ t: 'farm_harvest', plot: plot.id });
    if (!sent) {
      // 혼자 둘러보는(오프라인) 중에도 밭이 그대로 동작하게
      const left = Math.max(0, p.left - 1);
      if (left <= 0) delete S.farm[plot.id];
      else S.farm[plot.id] = { item: p.item, left: left, plantedAt: Date.now() };
      S.inv[p.item] = gatherCount(p.item) + 1;
      persist(); updateBag(); renderShopIfOpen();
      const nm = itemName('gather', p.item);
      sfx.pickup();
      toast('🧺 ' + nm + josa(nm, '을', '를') + ' 수확했어요 · 남은 수확 ' + left + '/' + FARM_MAX + (left ? '' : ' · 밭이 다시 비었어요'));
    }
    return true;
  }
  if (dom.seedClose) dom.seedClose.addEventListener('click', closeSeed);
  if (dom.seedModal) dom.seedModal.addEventListener('click', function (e) { if (e.target === dom.seedModal) closeSeed(); });

  /* ------------------------------------------------------------------ 상호작용 */
  function signFront(sign) {
    return { x: sign.x * TILE, y: (sign.y + 0.55) * TILE };
  }
  function distToSign(sign) {
    const p = signFront(sign);
    return Math.hypot(p.x - self.x, p.y - (self.y - 2));
  }
  function nearSign() {
    if (sceneId !== 'outside') return null;
    let best = null, bestD = SIGN_RADIUS;
    scene.objects.forEach(function (o) {
      if (o.kind !== 'sign') return;
      const d = distToSign(o);
      if (d < bestD) { bestD = d; best = o; }
    });
    return best;
  }
  function signAtPoint(wx, wy) {
    if (sceneId !== 'outside') return null;
    for (let i = 0; i < scene.objects.length; i++) {
      const o = scene.objects[i];
      if (o.kind !== 'sign') continue;
      const x = o.x * TILE, y = o.y * TILE;
      if (wx > x - 22 && wx < x + 22 && wy > y - 38 && wy < y + 6) return o;
    }
    return null;
  }

  // 집 앞 우편함 앞 자리(아래쪽 한 칸 반) — 우편함에 가까이 서면 [편지함]이 됩니다
  function mailboxFront(o) {
    return { x: o.x * TILE, y: (o.y + 0.75) * TILE };
  }
  function distToMailbox(o) {
    const p = mailboxFront(o);
    return Math.hypot(p.x - self.x, p.y - (self.y - 2));
  }
  function nearMailbox() {
    if (sceneId !== 'outside') return null;
    let best = null, bestD = MAILBOX_RADIUS;
    scene.objects.forEach(function (o) {
      if (o.kind !== 'mailbox') return;
      const d = distToMailbox(o);
      if (d < bestD) { bestD = d; best = o; }
    });
    return best ? { o: best, dist: bestD } : null;
  }
  function mailboxAtPoint(wx, wy) {
    if (sceneId !== 'outside') return null;
    for (let i = 0; i < scene.objects.length; i++) {
      const o = scene.objects[i];
      if (o.kind !== 'mailbox') continue;
      const x = o.x * TILE, y = o.y * TILE;
      if (wx > x - 12 && wx < x + 12 && wy > y - 32 && wy < y + 6) return o;
    }
    return null;
  }

  function nearDoor() {
    if (sceneId !== 'outside') return null;
    let best = null, bestD = DOOR_RADIUS;
    scene.objects.forEach(function (o) {
      if (!o.scene) return;
      const dx = (o.doorAt ? o.doorAt.x : o.x) * TILE;
      const dy = (o.doorAt ? o.doorAt.y : o.y) * TILE;
      const d = Math.hypot(dx - self.x, dy - (self.y - 2));
      if (d < bestD) { bestD = d; best = o; }
    });
    return best;
  }

  function nearBaker() {
    if (sceneId !== 'bakery') return null;
    const b = scene.objects.filter(function (o) { return o.kind === 'baker'; })[0];
    if (!b) return null;
    const d = Math.hypot(b.x * TILE - self.x, b.y * TILE - (self.y - 2));
    return d < BAKER_RADIUS ? b : null;
  }

  function nearMerchant() {
    if (sceneId !== 'shop') return null;
    const m = scene.objects.filter(function (o) { return o.kind === 'merchant'; })[0];
    if (!m) return null;
    const d = Math.hypot(m.x * TILE - self.x, m.y * TILE - (self.y - 2));
    return d < MERCHANT_RADIUS ? m : null;
  }

  // 🪑 공방 가구점 안 — 털보 아저씨(카운터)나 작업대 앞에 서면 가게 창이 열립니다
  function nearCraftsman() {
    if (sceneId !== 'workshop') return null;
    let best = null, bestD = 46;
    scene.objects.forEach(function (o) {
      if (o.kind !== 'craftsman' && o.kind !== 'workbench' && o.kind !== 'sample_stand') return;
      const d = Math.hypot(o.x * TILE - self.x, o.y * TILE - (self.y - 2));
      if (d < bestD) { bestD = d; best = o; }
    });
    return best;
  }

  /* ------------------------------------------------------------------ 🏡 집 계단 */
  // 1층 구석 계단을 밟으면 2층 방으로, 2층 구석 계단을 밟으면 3층 다락으로 올라갑니다.
  // 내려가는 계단도 똑같이 밟으면 내려옵니다. (버튼으로도 오르내릴 수 있어요)
  let stairCooldownUntil = 0;

  function stairsHere() {
    if (!isHouseScene(sceneId)) return [];
    return scene.objects.filter(function (o) { return o.kind === 'stairs_up' || o.kind === 'stairs_down'; });
  }

  function stairNear() {
    let best = null;
    stairsHere().forEach(function (o) {
      const d = Math.hypot(o.x * TILE - self.x, (o.y * TILE - 8) - (self.y - 2));
      if (!best || d < best.d) best = { o: o, d: d };
    });
    return best && best.d < 34 ? best : null;
  }

  function stairLabel(o) {
    const f = houseFloorOf(sceneId);
    if (o.kind === 'stairs_up') return f === 1 ? '⬆️ 2층으로' : '⬆️ 3층 다락으로';
    return f === 2 ? '⬇️ 1층으로' : '⬇️ 2층으로';
  }

  function useStairs(o) {
    if (!o || !o.to || !SCENES[o.to]) return false;
    const target = SCENES[o.to];
    const f = houseFloorOf(o.to);
    const notice = f === 3 ? '⬆️ 3층 다락방으로 올라왔어요 · 세 층을 각각 꾸밀 수 있어요'
      : f === 2 ? (houseFloorOf(sceneId) === 3 ? '⬇️ 2층 방으로 내려왔어요' : '⬆️ 2층 방으로 올라왔어요 · 1층과 따로 꾸밀 수 있어요')
      : '⬇️ 1층으로 내려왔어요';
    stairCooldownUntil = performance.now() + 1100;
    enterScene(o.to, target.spawn, { notice: notice });
    sfx.door();
    return true;
  }

  // 계단 발치를 실제로 밟았는지 — 좌우 ±15px, 앞뒤 -6~+10px 안이면 바로 오르내립니다
  function maybeStepStairs() {
    if (!isHouseScene(sceneId)) return;
    if (performance.now() < stairCooldownUntil) return;
    if (placing) return;
    const best = stairNear();
    if (!best) return;
    const o = best.o;
    const dx = Math.abs(o.x * TILE - self.x);
    const dy = self.y - o.y * TILE;
    if (dx <= 15 && dy >= -7 && dy <= 11) useStairs(o);
  }

  // 💇 미용실 안 — 미용사나 전신 거울 앞에 서면 [머리 바꾸기]가 떨어집니다
  function nearSalonSpot() {
    if (sceneId !== 'salon') return null;
    let best = null, bestD = 42;
    scene.objects.forEach(function (o) {
      if (o.kind !== 'stylist' && o.kind !== 'salon_mirror') return;
      const d = Math.hypot(o.x * TILE - self.x, o.y * TILE - (self.y - 2));
      if (d < bestD) { bestD = d; best = o; }
    });
    return best;
  }

    // ♠️ 홀덤펍 테이블 — 테이블 옆에 서면 [앉기]·[테이블 보기]가 떠요
  function nearHoldemTable() {
    if (sceneId !== 'holdem') return null;
    const t = scene.objects.filter(function (o) { return o.kind === 'holdem_table'; })[0];
    if (!t) return null;
    const d = Math.hypot(t.x * TILE - self.x, (t.y - 0.6) * TILE - (self.y - 2));
    return d < 62 ? t : null;
  }

  function nearExit() {
    if (!scene.exit) return null;
    const d = Math.hypot(scene.exit.x * TILE - self.x, scene.exit.y * TILE - (self.y - 2));
    return d < EXIT_RADIUS ? scene.exit : null;
  }

  function distToDoor(o) {
    const dx = (o.doorAt ? o.doorAt.x : o.x) * TILE;
    const dy = (o.doorAt ? o.doorAt.y : o.y) * TILE;
    return Math.hypot(dx - self.x, dy - (self.y - 2));
  }

  function findInteraction() {
    if (!S.joined) return null;
    // 앉아 있거나 누워 있으면 먼저 [일어나기]
    if (self.pose) return { kind: 'stand', label: '일어나기' };
    if (sceneId === 'outside') {
      // 🏃 술래잡기 — 술래가 참가자 도망자 34px 안에 있으면 [✋ 잡기!]
      const tagTarget = tagNearCatch();
      if (tagTarget) return { kind: 'tagCatch', label: '✋ 잡기!', target: tagTarget };
      // 우편함 바로 앞 한 칸 안쪽에 서면, 옆에 다른 것이 있어도 편지함이 먼저 잡힙니다.
      const box = nearMailbox();
      if (box && box.dist <= 18) return { kind: 'mailbox', label: '✉️ 편지함', box: box.o };
      // 📋 우물 옆 마을 안내원 — 오늘의 의뢰
      const dailyNear = dailySpot();
      if (dailyNear) return { kind: 'daily', label: dailyLabel(), spot: dailyNear };
      // 고양이·밭·목장 동물 바로 앞(아주 가까이)에 서 있으면 그쪽 행동이 먼저예요 ( 옆에 떨어진 물건보다 )
      const catClose = nearCat();
      if (catClose && catDist() <= 22) return { kind: 'cat', label: '🐱 쓰다듬기', cat: catClose };
      const animalClose = findNearAnimal(ANIMAL_CLOSE);
      if (animalClose) return { kind: 'animal', label: animalFeedText(animalClose), animal: animalClose };
      const it = findNearItem();
      if (it) return { kind: 'item', label: '줍기!', item: it };
      const plotClose = findNearPlot();
      if (plotClose && distToPlot(plotClose) <= 26) {
        const pc = farmOf(plotClose.id);
        if (!pc) return { kind: 'plot', label: S.hoe ? '🌱 심기' : '호미가 필요해요', plot: plotClose };
        if (farmReady(pc)) return { kind: 'plot', label: '수확하기', plot: plotClose };
        return { kind: 'plot', label: '🌱 자라는 중', plot: plotClose };
      }
      const g = findNearGather();
      if (g) return { kind: 'gather', label: gatherReady(g.id) ? '채집하기' : '🌱 자라는 중', plot: g };
      const ft = findNearFruitTree();
      if (ft) return { kind: 'fruit', label: fruitReady(ft.id) ? '과일 따기' : '🌱 열매 없음', tree: ft };
      const fs = nearFishSpot();
      if (fs) return { kind: 'fish', label: '🎣 낚시하기', spot: fs };
      const w = findNearWheat();
      if (w) return { kind: 'wheat', label: wheatReady(w.id) ? '밀 수확' : '🌱 자라는 중', plot: w };
      const animal = findNearAnimal();
      if (animal) return { kind: 'animal', label: animalFeedText(animal), animal: animal };
      const cat = nearCat();
      if (cat) return { kind: 'cat', label: '🐱 쓰다듬기', cat: cat };
      const plot = findNearPlot();
      if (plot) {
        const p = farmOf(plot.id);
        if (!p) return { kind: 'plot', label: S.hoe ? '🌱 심기' : '호미가 필요해요', plot: plot };
        if (farmReady(p)) return { kind: 'plot', label: '수확하기', plot: plot };
        return { kind: 'plot', label: '🌱 자라는 중', plot: plot };
      }
      // 우편함과 문이 둘 다 가까우면 더 가까운 쪽을 고릅니다.
      const seat = nearSeat();
      if (seat) return { kind: 'seat', label: seat.kind === 'lie' ? '🛏️ 눕기' : '🪑 앉기', seat: seat };
      const dr = nearDoor();
      if (box && dr) {
        if (box.dist <= distToDoor(dr)) return { kind: 'mailbox', label: '✉️ 편지함', box: box.o };
        return { kind: 'door', label: '들어가기', door: dr };
      }
      if (box) return { kind: 'mailbox', label: '✉️ 편지함', box: box.o };
      if (dr) return { kind: 'door', label: '들어가기', door: dr };
      const sg = nearSign();
      if (sg) return { kind: 'sign', label: '표지판 보기', sign: sg };
      return null;
    }
    if (sceneId === 'bakery') {
      const b = nearBaker();
      if (b) return { kind: 'baker', label: '대화하기', npc: b };
      const seat = nearSeat();
      if (seat) return { kind: 'seat', label: seat.kind === 'lie' ? '🛏️ 눕기' : '🪑 앉기', seat: seat };
    }
    if (sceneId === 'shop') {
      const m = nearMerchant();
      if (m) return { kind: 'merchant', label: '대화하기', npc: m };
    }
    if (sceneId === 'holdem') {
      // 문 앞 발판에 서면 언제든 나가기가 먼저, 테이블 옆에서는 앉기 · 판 열기
      const exHoldem = nearExit();
      if (exHoldem) return { kind: 'exit', label: '나가기', exit: exHoldem };
      const t = nearHoldemTable();
      if (t) {
        const seated = !!(H.you && H.you.seated);
        if (!seated) return { kind: 'holdem', label: '🪑 앉기' };
        if (H.folded) return { kind: 'holdem', label: '♠️ 테이블 보기' };
      }
      // 테이블 게임 착석과는 따로 — 펍 안 테이블 스툴에 걸터앉아 쉬기
      if (!(H.you && H.you.seated)) {
        const seat = nearSeat();
        if (seat) return { kind: 'seat', label: '🪑 앉기', seat: seat };
      }
    }
    if (sceneId === 'mafia') {
      const exM = nearExit();
      if (exM) return { kind: 'exit', label: '나가기', exit: exM };
      const seatM = nearSeat();
      if (seatM) return { kind: 'seat', label: '🪑 앉기', seat: seatM };
      return null;
    }
    if (sceneId === 'shelter') {
      const cands = [];
      const exS = nearExit();
      if (exS) {
        cands.push({ d: Math.hypot(exS.x * TILE - self.x, exS.y * TILE - (self.y - 2)),
          make: function () { return { kind: 'exit', label: '나가기', exit: exS }; } });
      }
      const stf = shelterStaff();
      if (stf) {
        cands.push({ d: stf.d,
          make: function () { return { kind: 'shelter', label: '🐾 분양소 상담' }; } });
      }
      const cage = nearCage();
      if (cage) {
        const sp = petSpeciesDef(cage.o.sp);
        cands.push({ d: cage.d,
          make: function () { return { kind: 'cage', label: '🐾 ' + (sp ? sp.name : '동물') + ' 보기', cage: cage.o }; } });
      }
      const live = cands.filter(Boolean);
      if (!live.length) return null;
      live.sort(function (a, b) { return a.d - b.d; });
      return live[0].make();
    }
    if (sceneId === 'workshop') {
      // 🪑 공방 가구점 — 나가기 · 털보 아저씨 · 작업대/샘플대 중 가까운 것
      const cwCands = [];
      const exW = nearExit();
      if (exW) {
        cwCands.push({ d: Math.hypot(exW.x * TILE - self.x, exW.y * TILE - (self.y - 2)),
          make: function () { return { kind: 'exit', label: '나가기', exit: exW }; } });
      }
      const cw = nearCraftsman();
      if (cw) {
        cwCands.push({ d: Math.hypot(cw.x * TILE - self.x, cw.y * TILE - (self.y - 2)),
          make: function () { return { kind: 'craftsman', label: '🪑 가구점 보기', npc: cw }; } });
      }
      if (!cwCands.length) return null;
      cwCands.sort(function (a, b) { return a.d - b.d; });
      return cwCands[0].make();
    }
    if (sceneId === 'salon') {
      // 미용실 안 — 미용사·거울·나가기 중 가장 가까운 것
      const cands = [];
      const exSal = nearExit();
      if (exSal) {
        cands.push({ d: Math.hypot(exSal.x * TILE - self.x, exSal.y * TILE - (self.y - 2)),
          make: function () { return { kind: 'exit', label: '나가기', exit: exSal }; } });
      }
      const spot = nearSalonSpot();
      if (spot) {
        const label = spot.kind === 'stylist' ? '💇 머리 바꾸기' : '💇 거울 보기';
        cands.push({ d: Math.hypot(spot.x * TILE - self.x, spot.y * TILE - (self.y - 2)),
          make: function () { return { kind: 'salon', label: label }; } });
      }
      if (!cands.length) return null;
      cands.sort(function (a, b) { return a.d - b.d; });
      return cands[0].make();
    }
    if (sceneId === 'jazzbar') {
      // 🥃 재즈바 안 — 나가기 · 바 카운터 · 피아노 · 마스터 중 가장 가까운 것
      const cands = [];
      const exJ = nearExit();
      if (exJ) {
        cands.push({ d: Math.hypot(exJ.x * TILE - self.x, exJ.y * TILE - (self.y - 2)),
          make: function () { return { kind: 'exit', label: '나가기', exit: exJ }; } });
      }
      const jbar = jazzBarNear();
      if (jbar) {
        const x0 = jbar.x * TILE - 72, x1 = jbar.x * TILE + 72;
        const y0 = jbar.y * TILE - 38, y1 = jbar.y * TILE - 4;
        const px = Math.max(x0, Math.min(self.x, x1));
        const py = Math.max(y0, Math.min(self.y - 2, y1));
        cands.push({ d: Math.hypot(px - self.x, py - (self.y - 2)) + 4,
          make: function () { return { kind: 'jazzdrink', label: '🍸 바에서 한 잔' }; } });
      }
      const jm = jazzMasterDist();
      if (jm <= JAZZ_MASTER_RADIUS) {
        // 마스터와의 대화는 게임 안 채팅창으로 — 여기서는 바 카운터(음료)만 열립니다
        cands.push({ d: jm + 2,
          make: function () { return { kind: 'jazzdrink', label: '🍸 바에서 한 잔' }; } });
      }
      const jseat = nearSeat();
      if (jseat) {
        cands.push({ d: jseat.d,
          make: function () { return { kind: 'seat', label: '🪑 앉기', seat: jseat }; } });
      }
      if (!cands.length) return null;
      cands.sort(function (a, b) { return a.d - b.d; });
      return cands[0].make();
    }
    // 집 안 — 가스레인지 · 보관함 상자 · 계단 · 의자/침대 · 나가기 중 가장 가까운 것
    const cands = [];
    const st = stairNear();
    if (st) {
      cands.push({ d: st.d - 6,
        make: function () { return { kind: 'stairs', label: stairLabel(st.o), stair: st.o }; } });
    }
    const ex = nearExit();
    if (ex) {
      cands.push({ d: Math.hypot(ex.x * TILE - self.x, ex.y * TILE - (self.y - 2)),
        make: function () { return { kind: 'exit', label: '나가기', exit: ex }; } });
    }
    const stove = nearStove();
    if (stove) {
      cands.push({ d: distToStove(stove),
        make: function () { return { kind: 'stove', label: '🍳 요리하기', stove: stove }; } });
    }
    const bx = nearBox();
    if (bx) {
      cands.push({ d: bx.d,
        make: function () { return { kind: 'box', label: '📦 보관함 열기', box: bx.f }; } });
    }
    const seat = nearSeat();
    if (seat) {
      cands.push({ d: seat.d,
        make: function () { return { kind: 'seat', label: seat.kind === 'lie' ? '🛏️ 눕기' : '🪑 앉기', seat: seat }; } });
    }
    if (!cands.length) return null;
    cands.sort(function (a, b) { return a.d - b.d; });
    return cands[0].make();
  }

  let actionBtnIdle = null;
  function updateActionButton() {
    const it = interaction;
    if (!dom.actionKey) return;
    // 할 수 있는 행동이 없으면 버튼을 숨깁니다 (예전에는 늘 '줍기!'가 떠 있었어요)
    const idle = !it;
    if (actionBtnIdle !== idle) {
      actionBtnIdle = idle;
      dom.actionBtn.classList.toggle('idle', idle);
      dom.actionBtn.setAttribute('aria-hidden', idle ? 'true' : 'false');
      dom.actionBtn.tabIndex = idle ? -1 : 0;
    }
    if (!it) {
      dom.actionBtn.classList.remove('near');
      return;
    }
    const label = it.label;
    // 한 글자짜리 낱말만 다음 줄로 떨어지지 않게 앞 낱말과 붙여 둡니다 (🍸 바에서 / 한 잔)
    dom.actionKey.textContent = actionKeyText(label);
    dom.actionKey.className = 'action-key' +
      (label.length >= 6 ? ' xlong' : label.length >= 4 ? ' long' : '');
    dom.actionBtn.classList.add('near');
    dom.actionBtn.setAttribute('aria-label', label);
  }

  // 동그란 행동 버튼 안에서 낱말이 어색하게 쪼개지지 않도록 — 마지막 낱말이 한 글자면
  // 앞 낱말과 줄바꿈 없이 붙여서 '🍸 바에서 한 / 잔' 대신 '🍸 바에서 / 한 잔'으로 접힙니다
  function actionKeyText(label) {
    const parts = String(label).split(' ');
    if (parts.length >= 3 && parts[parts.length - 1].length === 1) {
      const last = parts.pop();
      parts[parts.length - 1] += '\u00a0' + last;
      return parts.join(' ');
    }
    return String(label);
  }

  function doAction(showHint) {
    if (!S.joined) return;
    if (fishing) { toast('물고기가 오기를 기다리는 중이에요'); return; }
    if (placing) { toast('놓을 자리를 바닥에서 골라 주세요'); return; }
    const it = interaction || findInteraction();
    if (!it) {
      if (showHint) {
        if (sceneId === 'outside') toast('가까이에 할 일이 없어요');
        else toast('나가려면 출입문 매트 위에 서 보세요');
      }
      return;
    }
    switch (it.kind) {
      case 'item': doCollect(true); break;
      case 'tagCatch': tagDoCatch(); break;
      case 'gather': harvestGather(it.plot); break;
      case 'fruit': pickFruit(it.tree); break;
      case 'fish': startFishing(); break;
      case 'wheat': harvestWheat(it.plot); break;
      case 'animal': feedAnimal(it.animal); break;
      case 'stove': openCook(it.stove); break;
      case 'cat': petCat(false); break;
      case 'plot': {
        const p = farmOf(it.plot.id);
        if (!p) openSeed(it.plot);
        else if (farmReady(p)) harvestFarm(it.plot);
        else toast('🌱 아직 자라는 중이에요 · ' + Math.ceil(farmLeftMs(p) / 1000) + '초 뒤에 수확할 수 있어요');
        break;
      }
      case 'mailbox': openMailbox(it.box); break;
      case 'daily': openDailyQuest(); break;
      case 'shelter': openShelter(); break;
      case 'jazzdrink': openJazzDrinks(); break;
      case 'salon': openSalon(); break;
      case 'cage': openShelter(it.cage ? it.cage.sp : ''); break;
      case 'sign': openSign(it.sign); break;
      case 'door': enterBuilding(it.door); break;
      case 'baker': openQuest(); break;
      case 'merchant': openShop(); break;
      case 'craftsman': openWorkshop('furniture'); break;
      case 'stairs': useStairs(it.stair); break;
      case 'holdem': {
        const seated = !!(H.you && H.you.seated);
        if (!seated) openHoldemBuyin('sit');
        else openHoldemPanel();
        break;
      }
      case 'seat': sitOn(it.seat); break;
      case 'stand': standUp(false); break;
      case 'box': openBox(sceneId); break;
      case 'exit': leaveScene(); break;
      default: break;
    }
  }

  function enterBuilding(o) {
    if (!o || !o.scene) return;
    // 🏃 술래잡기 중에는 참가자가 건물로 숨을 수 없어요 (구경하는 사람은 평소처럼 출입)
    if (tagBuildingLocked()) {
      toast('🏃 술래잡기 중엔 건물에 들어갈 수 없어요!');
      return;
    }
    const target = SCENES[o.scene];
    if (!target) return;
    enterScene(o.scene, target.spawn, {
      notice: o.scene === 'bakery' ? '빵집 안으로 들어왔어요'
        : o.scene === 'shop' ? '동네 잡화점에 들어왔어요'
        : o.scene === 'workshop' ? '🪑 공방 가구점에 들어왔어요 · 털보 아저씨에게 가구·벽지·바닥재와 집 업그레이드를 맡길 수 있어요'
        : o.scene === 'shelter' ? '🐾 유기동물 분양소에 들어왔어요 · 카운터나 우리 앞에서 [🐾 분양소 상담]을 눌러 보세요'
        : o.scene === 'mafia' ? '🕵️ 마피아 게임방에 들어왔어요 · [시작(준비)]를 눌러 게임을 시작하세요'
        : o.scene === 'holdem' ? '♠️ 홀덤펍에 들어왔어요 · [🪑 앉기]로 테이블에 앉아 보세요'
        : o.scene === 'jazzbar' ? '🥃 재즈바 「로우 타이드」에 들어왔어요 · 카운터 앞에서 [🍸 바에서 한 잔]'
        : '집 안으로 들어왔어요'
    });
    sfx.door();
  }

  function leaveScene() {
    if (!scene.exit) return;
    const to = scene.exit.scene;
    const at = to === 'outside' ? outsideDoorFor(sceneId) : SCENES[to].spawn;
    const leaving = sceneId;
    enterScene(to, at, {
      notice: leaving === 'bakery' ? '빵집에서 나왔어요'
        : leaving === 'shop' ? '잡화점에서 나왔어요'
        : leaving === 'workshop' ? '🪑 공방 가구점에서 나왔어요'
        : leaving === 'shelter' ? '🐾 분양소에서 나왔어요 · 데리고 온 동물도 함께 나왔어요'
        : leaving === 'mafia' ? '마피아방에서 나왔어요'
        : leaving === 'holdem' ? '♠️ 홀덤펍에서 나왔어요 · 테이블 칩은 지갑으로 돌려받았어요'
        : leaving === 'jazzbar' ? '🥃 로우 타이드에서 나왔어요 · 파도 소리가 다시 크게 들려요'
        : '집 밖으로 나왔어요'
    });
    sfx.door();
  }

  /* ---------------------------------------------------------------- 🥃 로우 타이드 재즈바 */
  // 바 카운터에서 코인으로 한 잔 — 마시면 그 자리에서 잔이 비고, 마스터가 짧게 한마디 건넵니다.
  // 대화는 서버(VillageRoom)가 Gemini로 답하고, 닉네임별 기억을 남겨 다음 방문에 안부를 묻습니다.
  const JAZZ_DRINKS = [
    { id: 'midnight', name: '미드나잇 에스프레소', icon: '☕', price: 22, tint: '#6b4632',
      note: '차가운 에스프레소에 달콤한 거품. 늦은 밤 잠을 깨우는 한 잔.',
      master: '늦은 밤엔 이 잔이 나아요.' },
    { id: 'bluelagoon', name: '블루 라군', icon: '💙', price: 24, tint: '#3fb6d8',
      note: '바다처럼 파란 빛. 한 모금에 바닷바람이 나는 듯한 기분.',
      master: '바다를 닮은 색이죠.' },
    { id: 'oldfashioned', name: '올드 패션드', icon: '🥃', price: 32, tint: '#b4702a',
      note: '진한 위스키에 오렌지 껍질. 마스터가 오래 젓어 만드는 잔.',
      master: '천천히 드세요.' },
    { id: 'gingerhighball', name: '진저 하이볼', icon: '🥂', price: 26, tint: '#e0c070',
      note: '생강 향이 톡 쏘는 시원한 하이볼. 머리를 맑게.',
      master: '오늘은 이게 시원할 거예요.' },
    { id: 'earlgrey', name: '따뜻한 얼그레이', icon: '🍵', price: 15, tint: '#c08a4a',
      note: '베르가못 향이 은은한 따뜻한 홍차. 술 없이도 앉아 있기 좋아요.',
      master: '따뜻한 게 좋겠네요.' }
  ];
  const JAZZ_MASTER_RADIUS = 66;    // 마스터 앞까지(카운터 앞에 서도 닿게)
  const JAZZ_BAR_RADIUS = 26;       // 카운터 모서리에서
  const JAZZ_BUBBLE_MS = 7200;      // 마스터 말풍선이 떠 있는 시간

  let jazzTalk = null;              // { text, until } — 마스터 머리 위 말풍선
  let jazzLastGlass = 0;            // 마지막으로 마신 시각(잔 반짝임)

  function jazzObj(kind) {
    if (sceneId !== 'jazzbar') return null;
    const list = scene.objects.filter(function (o) { return o.kind === kind; });
    return list.length ? list[0] : null;
  }

  // 마스터와의 거리 — 그의 얼굴께(m.y*TILE-12)에서 잽니다
  function jazzMasterDist() {
    const m = jazzObj('jazz_master');
    if (!m) return 1e9;
    return Math.hypot(m.x * TILE - self.x, m.y * TILE - 12 - (self.y - 2));
  }

  // 바 카운터에 바짝 서 있는지 — 상판 모서리에서 26px 안
  function jazzBarNear() {
    const b = jazzObj('jazz_bar');
    if (!b) return null;
    const x0 = b.x * TILE - 72, x1 = b.x * TILE + 72;
    const y0 = b.y * TILE - 38, y1 = b.y * TILE - 4;
    const px = Math.max(x0, Math.min(self.x, x1));
    const py = Math.max(y0, Math.min(self.y - 2, y1));
    return Math.hypot(px - self.x, py - (self.y - 2)) <= JAZZ_BAR_RADIUS ? b : null;
  }


  function jazzMasterSay(text, ms) {
    const t = String(text || '').trim();
    if (!t) return;
    jazzTalk = { text: t, until: performance.now() + (ms || JAZZ_BUBBLE_MS) };
  }

  // 마스터의 말 — 채팅창과 말풍선에 함께 남깁니다
  function jazzMasterSpeak(text, ms) {
    jazzMasterSay(text, ms);
    appendChat({ who: '마스터', text: text });
  }

  /* ----- 칵테일 · 음료 ----- */
  function openJazzDrinks() {
    if (!S.joined || !dom.jazzModal) return false;
    dom.jazzModal.hidden = false;
    walkPath = null;
    setChatOpen(false);
    renderJazzDrinks();
    return true;
  }

  function closeJazzDrinks() {
    if (dom.jazzModal) dom.jazzModal.hidden = true;
  }

  function renderJazzDrinks() {
    if (!dom.jazzDrinks) return;
    dom.jazzCoins.textContent = '🪙 ' + S.coins.toLocaleString('ko-KR');
    dom.jazzDrinks.innerHTML = '';
    JAZZ_DRINKS.forEach(function (d) {
      const card = document.createElement('div');
      card.className = 'jazz-drink';
      card.setAttribute('role', 'button');
      card.dataset.drink = d.id;
      const can = S.coins >= d.price;
      card.innerHTML =
        '<span class="jazz-drink-icon" style="background:' + d.tint + '22;border-color:' + d.tint + '55">' + d.icon + '</span>' +
        '<span class="jazz-drink-body"><b class="jazz-drink-name">' + d.name + '</b>' +
        '<span class="jazz-drink-note">' + d.note + '</span></span>' +
        '<span class="jazz-drink-buy' + (can ? '' : ' off') + '">' + (can ? '🪙 ' + d.price : '코인 부족') + '</span>';
      card.addEventListener('click', function () { buyJazzDrink(d.id); });
      dom.jazzDrinks.appendChild(card);
    });
  }

  // 한 번 결제가 끝나면 바로 창을 닫습니다 — 연타로 코인이 여러 번 빠지지 않게 잠금도 둡니다
  let jazzBuyLock = 0;
  function buyJazzDrink(id) {
    const now = performance.now();
    if (now < jazzBuyLock) return;
    const d = JAZZ_DRINKS.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    if (S.coins < d.price) { toast('🪙 코인이 모자라요 · ' + d.name + '은 ' + d.price + '코인이에요'); return; }
    jazzBuyLock = now + 900;
    addCoins(-d.price);
    updateWallet();
    persist();
    jazzLastGlass = now;
    // 주문 창은 바로 닫고, 결과는 토스트와 마스터의 짧은 한마디로 보여 줍니다
    closeJazzDrinks();
    // 그 자리에서 한 모금 — 잔 주위로 반짝이
    burst(self.x, self.y - 14, d.tint, 14);
    sfx.eat();
    toast(d.icon + ' ' + d.name + ' 한 잔 마셨어요 · 🪙 ' + S.coins.toLocaleString('ko-KR') + ' 남았어요');
    jazzMasterSpeak(d.master);
  }

  /* ----- 마스터의 말은 게임 안 채팅창과 말풍선으로만 — 별도 대화창은 두지 않습니다 ----- */

  // 마스터의 답은 워커(/jazz-ai)가 Gemini로 만들어 바 안에 뿌려 줍니다.
  // 이 브라우저는 재즈바에 들어설 때 받은 열쇠로만 요청할 수 있어요.
  let jazzKey = '';
  let jazzNeedHello = false;    // 바에 들어섰는데 아직 인사를 청하지 못한 상태
  let jazzPending = null;       // 열쇠를 다시 받는 동안 잠깐 들고 있는 말 { text, hello }
  let jazzWatch = null;         // 답이 끝내 오지 않을 때를 대비한 안전장치
  // 마지막으로 워커가 알려 준 실패 사유(폴백으로 떨어질 때) — 검수용으로만 쓰고 화면에는 안 보입니다
  let jazzLastErr = null;

  // 서버에 말을 전합니다 — 보낸 뒤 결과를 보고, 열쇠가 죽었으면 새로 받아 다시 보냅니다.
  // (예전엔 결과를 보지 않아서 열쇠가 사라지면 이후 대화가 통째로 먹통이 됐습니다)
  function jazzPost(text, isHello) {
    const body = JSON.stringify({ token: jazzKey, text: text || '', hello: !!isHello });
    return fetch('./jazz-ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body })
      .then(function (r) { return r.json(); })
      .catch(function () { return null; });
  }

  function armJazzWatch() {
    if (jazzWatch) clearTimeout(jazzWatch);
    jazzWatch = setTimeout(function () {
      jazzWatch = null;
      if (sceneId !== 'jazzbar') return;
      // 마스터가 너무 오래 조용합니다 — 조용히 한마디 남기고 열쇠를 새로 받아 둡니다
      jazzMasterSpeak('……잠깐, 정신이 없었어요. 다시 한 번 말해 줄래요.');
      jazzKey = '';
      net.send({ t: 'jazz_key' });
    }, 38000);
  }

  // 마스터에게 물어보기 — 답은 서버가 채팅·말풍선으로 뿌려 줍니다.
  // (연달아 물어도 서버가 순서대로 이어 답합니다. 여기서 막으면 인사 중에 친 말이 묻힙니다.)
  function jazzAsk(text, isHello) {
    if (sceneId !== 'jazzbar') return;
    if (!isHello && text) armJazzWatch();
    if (!jazzKey) {
      jazzPending = { text: text || '', hello: !!isHello };
      net.send({ t: 'jazz_key' });
      return;
    }
    jazzPost(text, isHello).then(function (res) {
      if (res && res.err) jazzLastErr = { at: Date.now(), fallback: res.fallback || 0, err: res.err };
      if (!res || res.ok) return;
      if (res.error === 'no-key' || res.error === 'expired') {
        // 서버가 잠들었다 깨어 열쇠를 잊은 경우 — 새 열쇠를 받아 같은 말을 다시 전합니다
        jazzKey = '';
        jazzPending = { text: text || '', hello: !!isHello };
        net.send({ t: 'jazz_key' });
      }
    });
  }

  // 열쇠가 준비되면: 들고 있던 말을 보내고, 없으면 새로 들어온 손님 인사를 청합니다
  function jazzOnReady() {
    if (sceneId !== 'jazzbar') return;
    const pending = jazzPending;
    jazzPending = null;
    if (pending && (pending.text || pending.hello)) { jazzAsk(pending.text, pending.hello); return; }
    if (jazzNeedHello) { jazzNeedHello = false; jazzAsk('', true); }
  }


  function initJazzUI() {
    if (dom.jazzClose) dom.jazzClose.addEventListener('click', closeJazzDrinks);
    if (dom.jazzClose2) dom.jazzClose2.addEventListener('click', closeJazzDrinks);
    if (dom.jazzModal) dom.jazzModal.addEventListener('click', function (e) { if (e.target === dom.jazzModal) closeJazzDrinks(); });
  }


  /* ----- 🏪 상가 입장 인사 · ♠️ 홀덤펍 딜러 — AI 없이 짧은 고정 대사만 ----- */
  // 들어설 때 점원·주인이 한마디 건넵니다. 같은 가게에서 1분에 한 번만 말을 걸어요.
  const SHOP_GREET = {
    bakery: { who: '빵집 주인', npc: 'baker', lines: [
      '어서 오세요. 갓 나온 빵 냄새, 괜찮죠?',
      '따끈한 게 방금 나왔어요. 천천히 둘러보세요.',
      '밀 가져오시면 여기서 바로 구워 드려요.'
    ] },
    shop: { who: '잡화점 주인', npc: 'merchant', lines: [
      '어서 오세요. 필요한 게 있으면 말씀만 하세요.',
      '오늘은 새로 들어온 물건이 꽤 있어요.',
      '무거운 건 제가 챙겨 드릴게요.'
    ] },
    workshop: { who: '공방 털보 아저씨', npc: 'craftsman', lines: [
      '어서 와요. 가구는 직접 짜야 제맛이지.',
      '벽지·바닥재 견본은 저쪽에 있어요. 천천히 보세요.',
      '집을 2층으로 올릴 생각이면 말만 해요. 내가 계단까지 짜 줄게.'
    ] },
    shelter: { who: '분양소 직원', npc: 'shelter_staff', lines: [
      '어서 오세요. 아이들이 기다리고 있었어요.',
      '천천히 보시고, 마음에 드는 아이가 있으면 말씀해 주세요.',
      '오늘은 고양이들이 유난히 조용하네요.'
    ] },
    salon: { who: '미용사', npc: 'stylist', lines: [
      '어서 오세요. 오늘 머리는 좀 어떠세요?',
      '새로 들어온 색이 예뻐요. 한번 볼래요?',
      '앉으시면 바로 해 드릴게요.'
    ] },
    holdem: { who: '딜러', npc: 'pub_dealer', lines: [
      '어서 오세요. 자리는 비어 있어요.',
      '오늘은 카드가 잘 붙는 날이에요.',
      '앉으시면 한 장 돌려 드릴게요.'
    ] }
  };
  // 홀덤펍 딜러가 가끔 건네는 한마디 (게임 중이 아닐 때만)
  const DEALER_LINES = [
    '물 한 잔 드릴까요?',
    '천천히 고르셔도 돼요.',
    '오늘 테이블은 조용하네요.',
    '카드가 안 풀리면 잠깐 쉬었다 하세요.',
    '자리는 언제든 비워 둘게요.'
  ];
  let shopGreetAt = {};
  let npcTalk = null;          // 지금 말하는 점원의 말풍선 { x, y, text, until }
  let holdemDealerAt = 0;

  function npcSay(kind, text) {
    const objs = (scene && scene.objects) || [];
    const o = objs.filter(function (x) { return x.kind === kind; })[0];
    if (!o) return;
    // 머리 위쪽에 말풍선 — NPC마다 키가 비슷해 한 높이로 맞춥니다
    npcTalk = { x: o.x * TILE, y: o.y * TILE - 30, text: text, until: performance.now() + 5200 };
  }

  function greetShop(id) {
    const g = SHOP_GREET[id];
    if (!g) return;
    const now = performance.now();
    if (now - (shopGreetAt[id] || -1e9) < 60000) return;
    shopGreetAt[id] = now;
    const line = g.lines[Math.floor(Math.random() * g.lines.length)];
    appendChat({ who: g.who, text: line });
    npcSay(g.npc, line);
  }

  // 홀덤펍 딜러 — 한참 조용하면 가끔 한마디 (화면에 보이지 않아도 소리는 나지 않게 말풍선만)
  function holdemDealerIdle() {
    if (sceneId !== 'holdem') return;
    const now = performance.now();
    if (!holdemDealerAt) { holdemDealerAt = now + 24000; return; }
    if (now < holdemDealerAt) return;
    holdemDealerAt = now + 40000 + Math.random() * 25000;
    if (H && H.on && H.phase && H.phase !== 'idle') return;   // 판이 돌아갈 때는 가만히
    npcSay('pub_dealer', DEALER_LINES[Math.floor(Math.random() * DEALER_LINES.length)]);
  }

  function drawNpcTalk() {
    if (!npcTalk || npcTalk.until < performance.now()) return;
    const p = project(npcTalk.x, npcTalk.y);
    if (p.x < -140 || p.x > viewW + 140 || p.y < -60 || p.y > viewH + 60) return;
    const lines = wrapText(npcTalk.text, Math.min(196, viewW - 40), '600 11.5px ' + FONT_STACK);
    let maxW = 0;
    ctx.font = '600 11.5px ' + FONT_STACK;
    lines.forEach(function (l) { maxW = Math.max(maxW, ctx.measureText(l).width); });
    const padX = 9, lineH = 15;
    const bw = maxW + padX * 2, bh = lines.length * lineH + 10;
    const bx = p.x - bw / 2, by = p.y - bh;
    ctx.fillStyle = 'rgba(255,252,244,.97)';
    ctx.strokeStyle = 'rgba(120,90,60,.38)';
    ctx.lineWidth = 1;
    roundRect(bx, by, bw, bh, 9);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - 5, by + bh);
    ctx.lineTo(p.x, by + bh + 6);
    ctx.lineTo(p.x + 5, by + bh);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,252,244,.97)';
    ctx.fill();
    ctx.fillStyle = '#3a2f28';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) { ctx.fillText(l, p.x, by + 5 + i * lineH + lineH / 2); });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // 카운터 위 조명 — 벽과 마스터 주변을 따뜻하게 밝혀 얼굴이 묻히지 않게
  function drawJazzBarGlow() {
    const m = jazzObj('jazz_master');
    const b = jazzObj('jazz_bar');
    if (!b) return;
    const cx = (m ? m.x : b.x) * TILE;
    const cy = b.y * TILE - 34;
    const r = 92;
    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, r);
    g.addColorStop(0, 'rgba(255,206,140,.20)');
    g.addColorStop(0.55, 'rgba(255,196,120,.09)');
    g.addColorStop(1, 'rgba(255,196,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 마스터 머리 위 이름표와 말풍선 — 재즈바 안에서만
  function drawJazzMaster() {
    if (sceneId !== 'jazzbar') return;
    const m = jazzObj('jazz_master');
    if (!m) return;
    const now = performance.now();
    // 머리 꼭대기 — 이름표와 말풍선은 그 위로 쌓습니다 (얼굴을 가리지 않게)
    // 마스터 그림에 위쪽 여백 3px을 더하면서 머리 기준점도 그만큼 올리고, 이름표를 5px 더 띄웁니다
    const head = project(m.x * TILE, m.y * TILE - 26);
    if (head.x < -120 || head.x > viewW + 120 || head.y < -60 || head.y > viewH + 60) return;
    const talking = jazzTalk && jazzTalk.until > now;
    const near = jazzMasterDist() <= JAZZ_MASTER_RADIUS + 26;
    // 이름표 — 머리카락 바로 위에 조용히 붙어 있습니다(살짝 더 띄워 머리를 가리지 않게)
    const tagY = head.y - 15;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 10px ' + FONT_STACK;
    const label = '마스터';
    const lw = ctx.measureText(label).width + 12;
    ctx.fillStyle = 'rgba(24,26,30,.72)';
    roundRect(head.x - lw / 2, tagY, lw, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#f4e6c8';
    ctx.fillText(label, head.x, tagY + 7.5);
    if (!talking) return;
    // 말풍선 — 이름표 위에 어두운 바에 어울리는 짙은 남색 판
    const text = jazzTalk.text;
    const lines = wrapText(text, Math.min(196, viewW - 40), '600 11.5px ' + FONT_STACK);
    let maxW = 0;
    ctx.font = '600 11.5px ' + FONT_STACK;
    lines.forEach(function (l) { maxW = Math.max(maxW, ctx.measureText(l).width); });
    const padX = 10, lineH = 15;
    const bw = maxW + padX * 2, bh = lines.length * lineH + 10;
    const bx = head.x - bw / 2, by = tagY - 6 - bh;
    ctx.fillStyle = 'rgba(20,28,34,.94)';
    ctx.strokeStyle = 'rgba(158,216,226,.42)';
    ctx.lineWidth = 1;
    roundRect(bx, by, bw, bh, 9);
    ctx.fill();
    ctx.stroke();
    // 꼬리
    ctx.beginPath();
    ctx.moveTo(head.x - 5, by + bh);
    ctx.lineTo(head.x, by + bh + 6);
    ctx.lineTo(head.x + 5, by + bh);
    ctx.closePath();
    ctx.fillStyle = 'rgba(20,28,34,.94)';
    ctx.fill();
    ctx.fillStyle = '#eef4f2';
    ctx.font = '600 11.5px ' + FONT_STACK;
    lines.forEach(function (l, i) {
      ctx.fillText(l, head.x, by + 6 + i * lineH + lineH / 2 - 1);
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  const particles = [];
  let lastBakerySmoke = 0;
  let lastPetal = 0;

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 12 + Math.random() * 34;
      particles.push({
        kind: 'spark', x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 18,
        life: 0.55 + Math.random() * 0.5, max: 1,
        color: color, size: Math.random() < 0.4 ? 2 : 1
      });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') p.vy += 120 * dt;
      if (p.kind === 'smoke') { p.vy -= 4 * dt; p.x += Math.sin((p.life) * 3) * 4 * dt; }
      if (p.kind === 'petal') {
        p.phase += dt * 2.4;
        p.x += Math.sin(p.phase) * 16 * dt;
        p.y += p.vy * dt;
      }
    }
    if (sceneId !== 'outside') return;
    // 벚꽃잎
    lastPetal += dt;
    if (lastPetal > 0.22) {
      lastPetal = 0;
      const cherries = scene.objects.filter(function (o) { return o.kind === 'cherry'; });
      if (cherries.length) {
        const o = cherries[Math.floor(Math.random() * cherries.length)];
        particles.push({
          kind: 'petal', x: o.x * TILE + (Math.random() - 0.5) * 40,
          y: o.y * TILE - 28 - Math.random() * 16,
          vx: 0, vy: 10 + Math.random() * 10, phase: Math.random() * 6,
          life: 4, max: 4, color: Math.random() < 0.5 ? '#ffd0e2' : '#f2a8c4', size: 2
        });
      }
    }
    // 빵집 굴뚝 연기
    lastBakerySmoke += dt;
    if (lastBakerySmoke > 0.5) {
      lastBakerySmoke = 0;
      const bakery = scene.objects.filter(function (o) { return o.kind === 'bakery'; })[0];
      if (bakery) {
        particles.push({
          kind: 'smoke', x: bakery.x * TILE + 36, y: bakery.y * TILE - 96,
          vx: 4 + Math.random() * 4, vy: -7 - Math.random() * 4, life: 2.4, max: 2.4,
          color: 'rgba(255,250,240,.7)', size: 4
        });
      }
    }
  }

  /* ------------------------------------------------------------------ 소리 */
  // 모바일 브라우저는 "사용자가 누른 그 순간"에만 오디오를 열어 줍니다.
  //   · 손가락이 닿는 즉시 unlock()으로 AudioContext를 깨워 두고
  //   · 효과음은 resume()이 끝난 뒤 예약해서, 첫 야옹~도 묵음이 되지 않게 합니다
  const sfx = (function () {
    let ac = null;
    let meowCount = 0;
    let meowLast = 0;

    function ctx() {
      if (!ac) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        try { ac = new C(); } catch (e) { return null; }
      }
      return ac;
    }

    function unlock() {
      const a = ctx();
      if (!a) return null;
      if (a.state === 'suspended' && a.resume) {
        try { a.resume().catch(function () {}); } catch (e) {}
      }
      return a;
    }

    // 효과음 하나를 예약합니다 — 컨텍스트가 잠들어 있으면 깨운 뒤에 울려요
    function play(build) {
      if (!S.sound) return false;
      const a = ctx();
      if (!a) return false;
      if (a.state === 'running') { build(a, a.currentTime); return true; }
      const start = function () { build(a, a.currentTime); };
      if (a.resume) {
        try { a.resume().then(start).catch(start); return true; } catch (e) { start(); return true; }
      }
      start();
      return true;
    }

    function tone(freq, dur, type, gain, delay) {
      play(function (a, now) {
        const t0 = now + (delay || 0);
        const osc = a.createOscillator();
        const g = a.createGain();
        osc.type = type || 'square';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(gain || 0.06, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g).connect(a.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      });
    }

    // 🐱 "야-옹~" — 620 → 880 → 520Hz로 미끄러지는 두 음절 신스.
    //    triangle(부드러운 울림) + sine 배음(밝은 결) + 살짝 떨리는 꼬리(비브라토)
    function meowNodes(a, t0) {
      const dur = 0.62;
      // 1) 야- : 620 → 880Hz  ·  2) 옹~ : 760 → 520Hz
      const osc = a.createOscillator();
      osc.type = 'triangle';
      const f = osc.frequency;
      f.setValueAtTime(620, t0);
      f.exponentialRampToValueAtTime(880, t0 + 0.13);
      f.exponentialRampToValueAtTime(780, t0 + 0.30);
      f.exponentialRampToValueAtTime(520, t0 + 0.58);
      // 살짝 떨리는 꼬리
      const lfo = a.createOscillator();
      const lfoGain = a.createGain();
      lfo.frequency.setValueAtTime(5.8, t0);
      lfo.frequency.linearRampToValueAtTime(7.4, t0 + 0.5);
      lfoGain.gain.setValueAtTime(2, t0);
      lfoGain.gain.linearRampToValueAtTime(8, t0 + 0.45);
      lfo.connect(lfoGain).connect(f);
      // 한 옥타브 위 배음 — 고양이 울음의 밝은 결
      const harm = a.createOscillator();
      harm.type = 'sine';
      harm.frequency.setValueAtTime(1240, t0);
      harm.frequency.exponentialRampToValueAtTime(1760, t0 + 0.13);
      harm.frequency.exponentialRampToValueAtTime(1040, t0 + 0.58);
      const harmGain = a.createGain();
      harmGain.gain.setValueAtTime(0.0001, t0);
      harmGain.gain.exponentialRampToValueAtTime(0.03, t0 + 0.05);
      harmGain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      // 전체 볼륨 — 첫 음절과 둘째 음절 사이에 살짝 숨을 고릅니다
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.085, t0 + 0.045);
      g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.24);
      g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.31);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      // 부드러운 저역 통과로 사각거림을 덜어 냅니다
      const lp = a.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, t0);
      lp.frequency.linearRampToValueAtTime(1700, t0 + dur);
      osc.connect(g);
      harm.connect(harmGain).connect(g);
      g.connect(lp).connect(a.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.04);
      harm.start(t0); harm.stop(t0 + dur + 0.04);
      lfo.start(t0); lfo.stop(t0 + dur + 0.04);
    }

    /* ---------------------------------------------------------------- 🎵 BGM
       평온한 동네 마을 배경음악 — 오르골·마림바·부드러운 피아노 감성
         · BPM 94, 16마디 루프 (C · Am7 · F · G7 진행)
         · 네 겹의 소리로 화음을 채웁니다
             ① 코드 패드   — 마디 코드(근음·3도·5도·7도)를 완만한 어택으로 길게 겹쳐 화성감
             ② 아르페지오 — 8분음표로 코드 구성음을 한 옥타브 위에서 굴려 빈 공간을 채움
             ③ 베이스     — 1박 근음 · 3박 5도로 저음을 안정적으로
             ④ 멜로디     — triangle + 배음의 맑은 톤으로 반주 위에서도 또렷하게,
                             마디 끝에는 3도 아래 작은 화음을 겹쳐 풍성하게
         · 효과음과 같은 AudioContext를 써서 첫 터치에서 함께 깨어납니다 */
    const BGM_BPM = 94;
    const BGM_BEAT = 60 / BGM_BPM;
    const BGM_BAR = BGM_BEAT * 4;
    const BGM_LEVEL = 0.42;     // 소리 버튼을 켰을 때의 기본 세기 (효과음보다 은은하게)
    // 마피아 테마는 이미 완성된 오디오라, 마을 BGM과 같은 크기로 들리도록 세기를 한 번 더 줄입니다
    //   (마을 BGM 렌더 피크 0.177·RMS 0.036 / 시안 오디오 RMS 0.171 → 0.21배에서 나란해집니다)
    const BGM_MAFIA_LEVEL = 0.21;
    // 한 마디의 화음 — [근음, 3도, 5도, 7도] (MIDI)
    const BGM_CHORDS = [
      [48, 52, 55, 59],  // C
      [45, 48, 52, 55],  // Am7
      [41, 45, 48, 52],  // F
      [43, 47, 50, 53],  // G7
      [48, 52, 55, 59],  // C
      [45, 48, 52, 55],  // Am7
      [41, 45, 48, 52],  // F
      [43, 47, 50, 53],  // G7
      [48, 52, 55, 59],  // C
      [41, 45, 48, 52],  // F
      [48, 52, 55, 59],  // C
      [45, 48, 52, 55],  // Am7
      [41, 45, 48, 52],  // F
      [43, 47, 50, 53],  // G7
      [48, 52, 55, 59],  // C
      [48, 52, 55, 59]   // C
    ];
    // 멜로디 — 마디마다 [음(MIDI), 시작 박, 길이 박]
    const BGM_MELODY = [
      [[76, 0, 1.5], [79, 1.5, 0.5], [76, 2, 1], [72, 3, 1]],
      [[69, 0, 1], [72, 1, 1], [76, 2, 2]],
      [[77, 0, 1.5], [76, 1.5, 0.5], [74, 2, 1], [72, 3, 1]],
      [[74, 0, 1], [71, 1, 1], [67, 2, 2]],
      [[79, 0, 1], [76, 1, 1], [74, 2, 1], [76, 3, 1]],
      [[72, 0, 1.5], [69, 1.5, 0.5], [72, 2, 2]],
      [[74, 0, 1], [72, 1, 1], [69, 2, 1], [65, 3, 1]],
      [[67, 0, 1], [71, 1, 1], [74, 2, 2]],
      [[76, 0, 1], [79, 1, 1], [81, 2, 2]],
      [[79, 0, 1.5], [77, 1.5, 0.5], [76, 2, 2]],
      [[74, 0, 1], [76, 1, 1], [72, 2, 2]],
      [[76, 0, 1], [72, 1, 1], [69, 2, 2]],
      [[77, 0, 1], [76, 1, 1], [74, 2, 2]],
      [[74, 0, 1], [71, 1, 1], [67, 2, 2]],
      [[72, 0, 1], [76, 1, 1], [79, 2, 2]],
      [[76, 0, 2], [72, 2, 2]]
    ];
    // 아르페지오 순서 — 코드 구성음 0=근음 · 1=3도 · 2=5도 · 3=7도 (8분음표 8개)
    const BGM_ARP_LOOP = [0, 1, 2, 3, 2, 1, 2, 3];
    const BGM_ARP_TURN = [0, 2, 3, 2, 1, 2, 3, 1];
    // 가장 높은 음(A5=880Hz) — 검수에서 "귀가 편안한 대역"인지 확인하는 값
    const BGM_MAX_HZ = 880;
    // 음색 — 파형을 여러 겹 쌓아 오르골·마림바·나일론 기타 사이의 부드러운 결을 만듭니다
    const BGM_VOICE = {
      // 코드 패드: 아주 살짝 어긋난 두 파형이 겹쳐 두꺼운 화음을 만듭니다
      pad: { parts: [{ type: 'sine', mul: 1, gain: 1 }, { type: 'triangle', mul: 1.0035, gain: 0.24, detune: 5 }],
             atk: 0.34, sustain: 0.84, tail: 0.5, cutMul: 4.2, cutTop: 1700 },
      // 아르페지오: 짧게 튕기고 옥타브 배음을 살짝 얹은 마림바 결
      arp: { parts: [{ type: 'triangle', mul: 1, gain: 0.85 }, { type: 'sine', mul: 2.002, gain: 0.3 }],
             atk: 0.018, sustain: 0.26, tail: 0.42, cutMul: 7, cutTop: 4200 },
      // 베이스: 둥근 사인 + 옥타브 배음, 낮게 깔리는 저역 통과
      bass: { parts: [{ type: 'sine', mul: 1, gain: 1 }, { type: 'sine', mul: 2, gain: 0.16 }],
              atk: 0.03, sustain: 0.52, tail: 0.3, cutMul: 5, cutTop: 720 },
      // 멜로디: 2·3배음을 얹은 맑은 톤 — 반주 위에서도 앞으로 나옵니다
      lead: { parts: [{ type: 'triangle', mul: 1, gain: 0.9 }, { type: 'sine', mul: 2, gain: 0.27 }, { type: 'sine', mul: 3, gain: 0.08 }],
              atk: 0.035, sustain: 0.52, tail: 0.6, cutMul: 8, cutTop: 5200 },
      // 종소리: 길게 남는 여운
      bell: { parts: [{ type: 'sine', mul: 1, gain: 0.9 }, { type: 'sine', mul: 2, gain: 0.24 }, { type: 'sine', mul: 3.01, gain: 0.06 }],
              atk: 0.012, sustain: 0.16, tail: 1.1, cutMul: 8, cutTop: 5000 }
    };

    const bgm = {
      on: false,      // 소리 버튼이 켜져 BGM을 돌리는 중
      paused: false,  // 탭이 백그라운드라 잠시 멈춤
      duck: false,    // (예전 호환) 마피아방에서는 마을 BGM을 낮춥니다
      theme: 'village', // 'village' | 'mafia' | 'tag' | 'holdem' | 'lowtide' — 지금 흐르는 배경음악
      bus: null,
      bar: 0,
      tagBar: 0,      // 🏃 술래잡기 테마의 마디 번호
      holdemBar: 0,   // ♠️ 홀덤펍 재즈 라운지 테마의 마디 번호
      nextBar: 0,
      timer: null,
      notes: 0
    };

    /* ----- 🕵 마피아방 테마 (승인된 시안 오디오를 그대로 흘립니다) -----
       · public/bgm/mafia-theme.mp3 — BPM 116 · E minor · 스윙 2/3+1/3 셔플 탐정 테마
       · 마피아방에 들어가면 마을 BGM이 서서히 잠기고 이 곡이 이어받으며,
         방을 나가면 이 곡이 잠기고 마을 BGM이 다시 올라옵니다.
       · 음소거(소리 버튼)·탭 가림·볼륨(BGM_LEVEL)은 마을 BGM과 똑같이 따릅니다. */
    const MAFIA_BGM_URL = './bgm/mafia-theme.mp3?v=20261214j';
    const mafiaBgm = {
      buf: null,        // 디코딩한 오디오
      loading: false,   // 받는 중
      failed: false,    // 받기 실패 (다시 시도하지 않음)
      src: null,        // AudioBufferSourceNode
      gain: null,       // 세기 조절
      offset: 0,        // 멈춰 둔 재생 위치(초)
      startedAt: 0
    };

    function mafiaBus(a) {
      if (!mafiaBgm.gain) {
        const g = a.createGain();
        g.gain.value = 0.0001;
        g.connect(a.destination);
        mafiaBgm.gain = g;
      }
      return mafiaBgm.gain;
    }

    function mafiaLevel(a) {
      if (!mafiaBgm.gain) return 0;
      return Math.round(mafiaBgm.gain.gain.value * 1000) / 1000;
    }

    function rampMafia(a, target, secs) {
      if (!a || !mafiaBgm.gain) return;
      const g = mafiaBgm.gain.gain;
      const now = a.currentTime;
      try {
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.0001, g.value), now);
        g.linearRampToValueAtTime(Math.max(0.0001, target), now + secs);
      } catch (e) { g.value = target; }
    }

    function mafiaLoad() {
      if (mafiaBgm.buf || mafiaBgm.loading || mafiaBgm.failed) return mafiaBgm.buf;
      const a = ac;
      if (!a || typeof fetch !== 'function') return null;   // 아직 오디오가 없으면 다음 기회에
      mafiaBgm.loading = true;
      fetch(MAFIA_BGM_URL).then(function (r) {
        if (!r.ok) throw new Error('bgm ' + r.status);
        return r.arrayBuffer();
      }).then(function (buf) {
        return new Promise(function (res, rej) { a.decodeAudioData(buf, res, rej); });
      }).then(function (decoded) {
        mafiaBgm.buf = decoded;
        mafiaBgm.loading = false;
        if (bgm.theme === 'mafia' && bgm.on && !bgm.paused) mafiaStart(a);
      }).catch(function () {
        mafiaBgm.failed = true;
        mafiaBgm.loading = false;
        // 오디오를 못 받으면 마피아방이 조용해지지 않게 마을 BGM을 다시 올립니다
        if (bgm.theme === 'mafia' && bgm.on && !bgm.paused && ac && bgm.bus) {
          bgm.theme = 'village';
          bgm.nextBar = ac.currentTime + 0.2;
          rampBus(ac, BGM_LEVEL, 1.2);
          bgmTick();
        }
      });
      return null;
    }

    function mafiaStart(a) {
      const A = a || ac;
      if (!A) return false;
      mafiaLoad();
      mafiaBus(A);
      if (!mafiaBgm.buf) return false;         // 아직 받는 중 — 다 받으면 위에서 이어 틀어요
      if (!mafiaBgm.src) {
        const src = A.createBufferSource();
        src.buffer = mafiaBgm.buf;
        src.loop = true;
        src.connect(mafiaBgm.gain);
        const dur = mafiaBgm.buf.duration || 0;
        const off = dur > 0.5 ? (mafiaBgm.offset % dur) : 0;
        try { src.start(A.currentTime, off); } catch (e) { try { src.start(); } catch (e2) {} }
        mafiaBgm.src = src;
        mafiaBgm.startedAt = A.currentTime - off;
      }
      rampMafia(A, BGM_MAFIA_LEVEL, 1.4);
      return true;
    }

    function mafiaStop(a, secs) {
      const A = a || ac;
      if (!A) return false;
      const had = !!mafiaBgm.src;
      if (mafiaBgm.src) {
        const dur = (mafiaBgm.buf && mafiaBgm.buf.duration) || 0;
        const played = A.currentTime - mafiaBgm.startedAt;
        mafiaBgm.offset = dur > 0.5 ? (played % dur) : 0;
        const src = mafiaBgm.src;
        mafiaBgm.src = null;
        try { src.stop(A.currentTime + Math.max(0.05, secs || 0.9)); } catch (e) { try { src.stop(); } catch (e2) {} }
      }
      rampMafia(A, 0.0001, secs || 0.9);
      return had;
    }

    /* ----- 🏃 술래잡기 스릴 BGM (Web Audio로 직접 연주) -----
       · BPM 160 · D 단조 · 8마디 루프 — 16분음표로 달리는 스타카토 베이스 + 고음 옥타브 포인트 신스 리드
       · 킥·스네어·16비트 하이햇에 마지막 마디 라이저·스네어 롤로 박진감을 올립니다
       · 술래잡기 참가자가 되어 카운트다운·경기 중일 때 마을 BGM이 잠기고 이 곡이 올라오며,
         경기가 끝나면 여운을 조금 남기고 마을 BGM이 다시 올라옵니다(크로스페이드).
       · 음소거(소리 버튼)·탭 가림·볼륨(BGM_LEVEL)은 마을 BGM·마피아 테마와 똑같이 따릅니다. */
    const TAG_BGM_BPM = 160;
    const TAG_BGM_BEAT = 60 / TAG_BGM_BPM;      // 0.375초
    const TAG_BGM_BAR = TAG_BGM_BEAT * 4;       // 1.5초
    const TAG_BGM_16 = TAG_BGM_BEAT * 0.25;     // 16분음표
    const TAG_BGM_LEVEL = 0.42;                 // 마을 BGM과 비슷한 세기 (음이 많아 컴프레서가 받아 줍니다)
    // 한 마디의 화음 — [근음, 단3도, 5도, 7도] (MIDI) · Dm → B♭ → Gm → A7
    const TAG_BGM_CHORDS = [
      [50, 53, 57, 60],  // Dm
      [46, 50, 53, 57],  // B♭
      [43, 46, 50, 53],  // Gm
      [45, 49, 52, 55],  // A7
      [50, 53, 57, 60],  // Dm
      [46, 50, 53, 57],  // B♭
      [43, 46, 50, 53],  // Gm
      [45, 49, 52, 57]   // A7(♭9) — 다음 바퀴로 넘어가는 긴장
    ];
    // 베이스 오스티나토 — 근음 기준 반음 거리 16칸 (16분음표로 달립니다)
    const TAG_BGM_BASS_PAT = [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 7, 12, 0, 12];
    // 리드 리프 — [화음 구성음 번호, 시작 박, 길이 박, 세기, (선택) 반음 이동, (선택) 옥타브↑]
    const TAG_BGM_RIFF = [
      [[3, 0, 0.22, 0.09], [2, 0.25, 0.18, 0.075], [3, 0.5, 0.22, 0.09], [1, 0.75, 0.18, 0.07],
       [2, 1, 0.22, 0.085], [3, 1.25, 0.18, 0.075], [2, 1.5, 0.2, 0.08], [3, 1.75, 0.18, 0.09, 0, 1],
       [1, 2, 0.22, 0.085], [2, 2.25, 0.18, 0.075], [3, 2.5, 0.22, 0.09], [2, 2.75, 0.18, 0.075],
       [0, 3, 0.2, 0.08], [1, 3.25, 0.18, 0.075], [2, 3.5, 0.44, 0.09]],
      [[3, 0, 0.2, 0.095], [3, 0.25, 0.18, 0.08], [2, 0.5, 0.22, 0.09], [3, 0.75, 0.18, 0.08, 0, 1],
       [1, 1, 0.22, 0.085], [2, 1.25, 0.18, 0.075], [3, 1.5, 0.44, 0.09], [2, 2, 0.22, 0.085],
       [1, 2.25, 0.18, 0.075], [0, 2.5, 0.2, 0.08], [1, 2.75, 0.18, 0.075, 0, 1],
       [2, 3, 0.22, 0.09], [3, 3.25, 0.18, 0.08], [1, 3.5, 0.44, 0.095, 0, 1]],
      [[3, 0, 0.22, 0.09], [2, 0.25, 0.18, 0.075], [3, 0.5, 0.22, 0.09], [1, 0.75, 0.18, 0.07],
       [2, 1, 0.22, 0.085], [3, 1.25, 0.18, 0.075], [2, 1.5, 0.2, 0.08], [3, 1.75, 0.18, 0.09, 0, 1],
       [1, 2, 0.22, 0.085], [2, 2.25, 0.18, 0.075], [3, 2.5, 0.22, 0.09], [1, 2.75, 0.18, 0.08],
       [0, 3, 0.2, 0.08], [1, 3.25, 0.18, 0.075], [2, 3.5, 0.44, 0.09]],
      [[3, 0, 0.2, 0.095], [1, 0.25, 0.18, 0.085], [3, 0.5, 0.2, 0.095], [1, 0.75, 0.18, 0.085],
       [2, 1, 0.22, 0.09], [1, 1.25, 0.18, 0.08], [0, 1.5, 0.2, 0.085], [1, 1.75, 0.18, 0.08],
       [3, 2, 0.22, 0.095], [2, 2.25, 0.18, 0.085], [1, 2.5, 0.2, 0.09], [0, 2.75, 0.18, 0.08, 1],
       [1, 3, 0.22, 0.095], [2, 3.25, 0.18, 0.085], [1, 3.5, 0.44, 0.1, 1]]
    ];
    // 음색 — 짧게 끊는 스타카토 베이스, 톱니 같은 신스 리드, 낮게 깔리는 드론
    const TAG_BGM_VOICE = {
      bass: { parts: [{ type: 'sawtooth', mul: 1, gain: 0.55 }, { type: 'square', mul: 0.5, gain: 0.4 }, { type: 'sine', mul: 0.5, gain: 0.34 }],
              atk: 0.004, sustain: 0.16, tail: 0.05, cutMul: 6, cutTop: 1700 },
      lead: { parts: [{ type: 'square', mul: 1, gain: 0.6 }, { type: 'sawtooth', mul: 2.004, gain: 0.2 }, { type: 'sine', mul: 3, gain: 0.06 }],
              atk: 0.004, sustain: 0.22, tail: 0.12, cutMul: 8, cutTop: 4200 },
      drone: { parts: [{ type: 'sine', mul: 1, gain: 0.8 }, { type: 'sawtooth', mul: 1.002, gain: 0.12 }],
               atk: 0.18, sustain: 0.72, tail: 0.3, cutMul: 3.4, cutTop: 760 }
    };

    let tagBus = null;
    let tagNoiseBuf = null;

    function tagBusNode(a) {
      if (!tagBus) tagBus = bgmMakeBus(a, 0.0001);
      return tagBus;
    }
    function tagLevel() { return tagBus ? Math.round(tagBus.gain.value * 1000) / 1000 : 0; }
    function rampTag(a, target, secs) {
      if (!a || !tagBus) return;
      const g = tagBus.gain;
      const now = a.currentTime;
      try {
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.0001, g.value), now);
        g.linearRampToValueAtTime(Math.max(0.0001, target), now + secs);
      } catch (e) { g.value = target; }
    }
    // 짧은 잡음(하이햇·스네어)을 만들 버퍼 — 한 번만 만들어 둡니다
    function tagNoise(a) {
      if (tagNoiseBuf && tagNoiseBuf.sampleRate === a.sampleRate) return tagNoiseBuf;
      const len = Math.max(1, Math.round(a.sampleRate * 0.4));
      const buf = a.createBuffer(1, len, a.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      tagNoiseBuf = buf;
      return buf;
    }
    // 킥 — 낮게 떨어지는 사인 한 방 (어택을 세워 타격감을 올립니다)
    function tagKick(a, bus, t, vol) {
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(168, t);
      o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
      o.connect(g).connect(bus);
      o.start(t); o.stop(t + 0.22);
      // 클릭 성분 — 킥 앞머리를 또렷하게
      const cl = a.createOscillator();
      const cg = a.createGain();
      cl.type = 'triangle';
      cl.frequency.setValueAtTime(1100, t);
      cg.gain.setValueAtTime(0.0001, t);
      cg.gain.exponentialRampToValueAtTime(vol * 0.30, t + 0.002);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      cl.connect(cg).connect(bus);
      cl.start(t); cl.stop(t + 0.04);
    }
    // 하이햇·스네어 — 잡음을 걸러 짧게 때립니다
    function tagHit(a, bus, t, vol, dur, type, freq) {
      const src = a.createBufferSource();
      src.buffer = tagNoise(a);
      const f = a.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(freq, t);
      f.Q.setValueAtTime(0.7, t);
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(bus);
      try { src.start(t); src.stop(t + dur + 0.03); } catch (e) { /* 무시 */ }
    }
    // 라이저 — 마지막 마디에서 숨을 몰아쉬는 잡음 상승(빌드업)
    function tagRiser(a, bus, t0, dur, vol) {
      const src = a.createBufferSource();
      src.buffer = tagNoise(a);
      src.loop = true;
      const f = a.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.setValueAtTime(1.1, t0);
      f.frequency.setValueAtTime(420, t0);
      f.frequency.exponentialRampToValueAtTime(6800, t0 + dur);
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + dur * 0.94);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f).connect(g).connect(bus);
      try { src.start(t0); src.stop(t0 + dur + 0.03); } catch (e) { /* 무시 */ }
    }

    // 한 마디 — 16분 베이스 펌핑·드론·스타카토 리드·드럼 (OfflineAudioContext에서도 그대로 씁니다)
    function tagBgmScheduleBar(a, bus, idx, t0) {
      const bar = idx % TAG_BGM_CHORDS.length;
      const ch = TAG_BGM_CHORDS[bar];
      const last = bar === TAG_BGM_CHORDS.length - 1;   // 8번째 마디 = 빌드업
      let n = 0;

      // ① 16분음표 베이스 — 근음·옥타브·5도를 오가며 달립니다 (박마다 강세)
      for (let i = 0; i < 16; i++) {
        const accent = (i % 4 === 0) ? 0.105 : (i % 2 === 0 ? 0.078 : 0.062);
        const vol = last ? accent * 1.08 : accent;
        n += bgmVoice(a, bus, ch[0] + TAG_BGM_BASS_PAT[i], t0 + i * TAG_BGM_16, TAG_BGM_16 * 0.62, vol, TAG_BGM_VOICE.bass);
      }

      // ② 드론 — 마디 내내 낮은 근음·5도를 깔아 불안감을 만듭니다
      n += bgmVoice(a, bus, ch[0] - 12, t0, TAG_BGM_BAR * 0.94, 0.05, TAG_BGM_VOICE.drone);
      n += bgmVoice(a, bus, ch[2] - 12, t0, TAG_BGM_BAR * 0.94, 0.028, TAG_BGM_VOICE.drone);

      // ③ 신스 리드 — 16분 스타카토 리프 + 고음 옥타브 포인트
      TAG_BGM_RIFF[bar % TAG_BGM_RIFF.length].forEach(function (note) {
        const midi = ch[note[0]] + 12 + (note[4] || 0) + (note[5] ? 12 : 0);
        n += bgmVoice(a, bus, midi, t0 + note[1] * TAG_BGM_BEAT, note[2] * TAG_BGM_BEAT, note[3] || 0.075, TAG_BGM_VOICE.lead);
      });

      // ④ 드럼 — 킥 4방 + 싱커페이션, 스네어 2·4박, 16비트 하이햇, 오픈햇
      tagKick(a, bus, t0, 0.30);
      tagKick(a, bus, t0 + TAG_BGM_BEAT * 1.5, 0.24);
      tagKick(a, bus, t0 + TAG_BGM_BEAT * 2, 0.27);
      tagKick(a, bus, t0 + TAG_BGM_BEAT * 3.5, 0.23);
      if (bar % 2 === 1) tagKick(a, bus, t0 + TAG_BGM_BEAT * 0.75, 0.13);
      tagHit(a, bus, t0 + TAG_BGM_BEAT * 1, 0.15, 0.12, 'bandpass', 2100);   // 스네어
      tagHit(a, bus, t0 + TAG_BGM_BEAT * 3, 0.16, 0.12, 'bandpass', 2100);
      tagHit(a, bus, t0 + TAG_BGM_BEAT * 2.5, 0.055, 0.07, 'bandpass', 2600); // 고스트 스네어
      for (let i = 0; i < 16; i++) {
        const accentHat = (i % 4 === 2);
        tagHit(a, bus, t0 + i * TAG_BGM_16, accentHat ? 0.034 : (i % 2 === 0 ? 0.022 : 0.012), 0.03, 'highpass', 7600);
      }
      tagHit(a, bus, t0 + TAG_BGM_BEAT * 1.5, 0.042, 0.12, 'highpass', 6600);  // 오픈햇
      tagHit(a, bus, t0 + TAG_BGM_BEAT * 3.75, 0.038, 0.09, 'highpass', 6600);
      // 4마디마다 첫 박에 크래시
      if (bar % 4 === 0) tagHit(a, bus, t0, 0.05, 0.34, 'highpass', 5200);
      // 마지막 마디는 라이저 + 스네어 롤로 다음 바퀴를 몰아칩니다
      if (last) {
        tagRiser(a, bus, t0, TAG_BGM_BAR, 0.05);
        for (let i = 0; i < 8; i++) {
          tagHit(a, bus, t0 + TAG_BGM_BEAT * 2 + i * TAG_BGM_16 * 2, 0.05 + i * 0.008, 0.06, 'bandpass', 2300);
        }
      }

      bgm.notes += n;
      return n;
    }

    /* ----- ♠️ 홀덤펍 재즈 라운지 BGM (Web Audio로 직접 연주) -----
       · BPM 112 · F 장조 · 스윙 2/3+1/3 · 8마디 루프 — Fmaj7 → Dm7 → Gm7 → C13 → Am7 → Dm7 → Gm7 → C13
       · 따뜻한 로즈/일렉피아노 코드 컴핑 + 둥근 업라이트 워킹 베이스 + 비브라폰 결의 여유로운 멜로디
       · 라이드 심벌 스윙 패턴·브러시 스네어·페달 하이햇·아주 여린 페더링 킥으로 바(펍) 라운지 분위기
       · 홀덤펍에 들어가면 마을 BGM이 서서히 잠기고 이 곡이 이어받으며, 나가면 마을 BGM이 다시 올라옵니다.
       · 음소거(소리 버튼)·탭 가림·볼륨(BGM_LEVEL)은 마을 BGM·마피아 테마·술래잡기 테마와 똑같이 따릅니다. */
    // ♠️ 홀덤펍 재즈 라운지 BGM 2차 — 2026-12-17
    //  · BPM 112 · F 장조 · 스윙 2/3+1/3 · 8마디 (Fmaj9 → Dm9 → Gm9 → C13 → Am9 → Dm9 → Gm9 → C13alt)
    //  · 블루노트(A♭·E♭·B)와 9th·13th 텐션이 살아있는 멜로디를 뮤트 트럼펫/색소폰 느낌의 브라스 리드가
    //    비브라토와 함께 노래하고, 비브라폰이 같은 선율을 받쳐 줍니다.
    //  · 로즈 피아노는 9th·13th까지 쌓은 보이싱에 짧은 딜레이 잔향을 얹고,
    //    업라이트 베이스는 100~180Hz 바디를 올려 더 묵직하고 따뜻하게 걷습니다.
    //  · 호른 섹션 패드·그레이스 노트·브러시 고스트로 라운지 바의 공기를 채웁니다.
    const HOLDEM_BGM_BPM = 112;
    const HOLDEM_BGM_BEAT = 60 / HOLDEM_BGM_BPM;   // 0.536초
    const HOLDEM_BGM_BAR = HOLDEM_BGM_BEAT * 4;    // 2.143초
    const HOLDEM_BGM_SWING = 2 / 3;                // 스윙 8분음표: 앞 2/3 · 뒤 1/3
    const HOLDEM_BGM_LEVEL = 0.46;
    // 화음 — [로즈 보이싱(9th·13th까지)] + [워킹 베이스 4박]
    const HOLDEM_BGM_CHORDS = [
      { v: [57, 60, 64, 67, 72], b: [41, 44, 45, 47] },  // Fmaj9    — F A C E G
      { v: [53, 57, 60, 64, 67], b: [50, 53, 48, 46] },  // Dm9      — D F A C E
      { v: [55, 58, 62, 65, 69], b: [43, 46, 50, 48] },  // Gm9      — G B♭ D F A
      { v: [52, 55, 58, 62, 64], b: [48, 50, 52, 46] },  // C13      — C E♭ B♭ D E
      { v: [57, 60, 64, 67, 71], b: [45, 48, 52, 50] },  // Am9      — A C E G B
      { v: [53, 57, 60, 64, 67], b: [50, 53, 55, 49] },  // Dm9      — D F A C E
      { v: [55, 58, 60, 62, 65], b: [43, 46, 49, 48] },  // Gm9(11)  — G B♭ C D F
      { v: [52, 55, 59, 62, 64], b: [48, 46, 43, 45] }   // C13(♭9)  — C E♭ B D E
    ];
    // 멜로디 — 스윙 8분음표 자리(0~7)에서 [음(MIDI), 자리, 길이(박), 세기]
    //  A♭(68)·E♭(75)·B(71) 같은 블루노트와 9th·13th 텐션을 섞어 재즈 어법을 살렸습니다.
    const HOLDEM_BGM_MELODY = [
      [[69, 0, 1.25, 0.15], [72, 2, 0.55, 0.12], [75, 3, 0.5, 0.12], [76, 4, 0.55, 0.13], [72, 5, 0.5, 0.11], [69, 6, 1.3, 0.15]],
      [[74, 0, 1.2, 0.15], [72, 2, 0.5, 0.12], [70, 3, 0.5, 0.12], [69, 4, 1.1, 0.14], [67, 6, 0.5, 0.11], [65, 7, 0.45, 0.1]],
      [[70, 0, 1.2, 0.15], [74, 2, 0.5, 0.12], [77, 3, 0.5, 0.13], [79, 4, 0.55, 0.14], [77, 5, 0.5, 0.12], [74, 6, 1.25, 0.15]],
      [[76, 0, 1.1, 0.15], [75, 2, 0.5, 0.12], [72, 3, 0.5, 0.12], [70, 4, 0.55, 0.12], [72, 5, 0.5, 0.11], [76, 6, 0.5, 0.13], [79, 7, 0.4, 0.12]],
      [[76, 0, 1.15, 0.15], [79, 2, 0.5, 0.12], [81, 3, 0.5, 0.13], [79, 4, 0.55, 0.13], [76, 5, 0.5, 0.11], [72, 6, 1.25, 0.15]],
      [[77, 0, 1.1, 0.15], [76, 2, 0.5, 0.12], [74, 3, 0.5, 0.12], [70, 4, 1.2, 0.14], [69, 6, 0.5, 0.11], [67, 7, 0.45, 0.1]],
      [[74, 0, 1.1, 0.15], [70, 2, 0.5, 0.12], [67, 3, 0.5, 0.12], [69, 4, 0.55, 0.12], [70, 5, 0.5, 0.12], [74, 6, 0.5, 0.13], [75, 7, 0.5, 0.13]],
      [[76, 0, 1.1, 0.15], [75, 2, 0.5, 0.13], [72, 3, 0.5, 0.12], [70, 4, 0.95, 0.13], [68, 6, 0.6, 0.12], [67, 7, 0.5, 0.12]]
    ];
    // 코드 컴핑 — 스윙 8분음표 자리에서 [자리, 길이(박), 세기]
    const HOLDEM_BGM_COMP_A = [[0, 1.15, 1.0], [5, 0.55, 0.74]];        // 찰스턴: 1박 길게 → 2박 뒤(스윙)
    const HOLDEM_BGM_COMP_B = [[0, 0.7, 0.92], [3, 0.45, 0.66], [6, 0.6, 0.82]];
    // 음색 — 로즈/일렉피아노·업라이트 베이스·비브라폰 결 리드 (브라스는 holdemBrass가 따로 그립니다)
    const HOLDEM_BGM_VOICE = {
      rhodes: { parts: [{ type: 'sine', mul: 1, gain: 1 }, { type: 'triangle', mul: 1.003, gain: 0.24, detune: 6 },
                         { type: 'sine', mul: 2, gain: 0.24 }, { type: 'sine', mul: 3, gain: 0.08 }],
                atk: 0.012, sustain: 0.55, tail: 0.5, cutMul: 5, cutTop: 3200 },
      bass: { parts: [{ type: 'sine', mul: 1, gain: 1 }, { type: 'triangle', mul: 1, gain: 0.28 }, { type: 'sine', mul: 2, gain: 0.16 }],
              atk: 0.014, sustain: 0.36, tail: 0.14, cutMul: 3.8, cutTop: 900 },
      vibes: { parts: [{ type: 'sine', mul: 1, gain: 0.9 }, { type: 'sine', mul: 1.003, gain: 0.22, detune: 5 },
                        { type: 'triangle', mul: 1, gain: 0.2 }, { type: 'sine', mul: 2, gain: 0.16 }, { type: 'sine', mul: 4, gain: 0.09 }],
               atk: 0.018, sustain: 0.42, tail: 0.5, cutMul: 6, cutTop: 4500 }
    };

    const HOLDEM_BGM_URL = './bgm/holdem-jazz.mp3?v=20261217f';
    const holdemBgm = {
      buf: null,
      loading: false,
      failed: false,
      src: null,
      gain: null,
      offset: 0,
      startedAt: 0
    };
    let holdemBus = null;
    let holdemNoiseBuf = null;

    function holdemBusNode(a) {
      if (!holdemBgm.gain) {
        const g = a.createGain();
        g.gain.value = 0.0001;
        g.connect(a.destination);
        holdemBgm.gain = g;
      }
      return holdemBgm.gain;
    }
    function holdemLevel() { return holdemBgm.gain ? Math.round(holdemBgm.gain.gain.value * 1000) / 1000 : 0; }
    function rampHoldem(a, target, secs) {
      if (!a || !holdemBgm.gain) return;
      const g = holdemBgm.gain.gain;
      const now = a.currentTime;
      try {
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.0001, g.value), now);
        g.linearRampToValueAtTime(Math.max(0.0001, target), now + secs);
      } catch (e) { g.value = target; }
    }
    function holdemLoad() {
      if (holdemBgm.buf || holdemBgm.loading || holdemBgm.failed) return holdemBgm.buf;
      const a = ac;
      if (!a || typeof fetch !== 'function') return null;
      holdemBgm.loading = true;
      fetch(HOLDEM_BGM_URL).then(function (r) {
        if (!r.ok) throw new Error('holdem bgm ' + r.status);
        return r.arrayBuffer();
      }).then(function (buf) {
        return new Promise(function (res, rej) { a.decodeAudioData(buf, res, rej); });
      }).then(function (decoded) {
        holdemBgm.buf = decoded;
        holdemBgm.loading = false;
        if (bgm.theme === 'holdem' && bgm.on && !bgm.paused) holdemStart(a);
      }).catch(function () {
        holdemBgm.failed = true;
        holdemBgm.loading = false;
      });
      return null;
    }
    function holdemStart(a) {
      const A = a || ac;
      if (!A) return false;
      holdemLoad();
      holdemBusNode(A);
      if (!holdemBgm.buf) return false;
      if (!holdemBgm.src) {
        const src = A.createBufferSource();
        src.buffer = holdemBgm.buf;
        src.loop = true;
        src.connect(holdemBgm.gain);
        const dur = holdemBgm.buf.duration || 0;
        const off = dur > 0.5 ? (holdemBgm.offset % dur) : 0;
        try { src.start(A.currentTime, off); } catch (e) { try { src.start(); } catch (e2) {} }
        holdemBgm.src = src;
        holdemBgm.startedAt = A.currentTime - off;
      }
      rampHoldem(A, HOLDEM_BGM_LEVEL, 1.2);
      return true;
    }
    function holdemStop(a, secs) {
      const A = a || ac;
      if (!A) return false;
      const had = !!holdemBgm.src;
      if (holdemBgm.src) {
        const dur = (holdemBgm.buf && holdemBgm.buf.duration) || 0;
        const played = A.currentTime - holdemBgm.startedAt;
        holdemBgm.offset = dur > 0.5 ? (played % dur) : 0;
        const src = holdemBgm.src;
        holdemBgm.src = null;
        try { src.stop(A.currentTime + Math.max(0.05, secs || 0.9)); } catch (e) { try { src.stop(); } catch (e2) {} }
      }
      rampHoldem(A, 0.0001, secs || 0.9);
      return had;
    }
    /* ----- 🥃 바닷가 재즈바 피아노 BGM (public/bgm/lowtide-piano.mp3) -----
       · 2026-12-18: 새로 만든 심야 카페 재즈 피아노 「Low Tide Roost」(87초)로 교체했습니다.
         피크가 -4.9 dBFS로 낮아 잘림이 없고, 마스터 게인 0.62 + 리미터로 휴대폰에서도 담백하게 들립니다.
       · 느리고 운치 있는 피아노 재즈 연주 — 홀덤펍 라운지(빠른 스윙)와 확실히 다른 곡입니다.
       · 재즈바(jazzbar)에 들어가면 마을 BGM이 서서히 잠기고 이 곡이 이어받으며,
         방을 나오면 이 곡이 잠기고 마을 BGM이 다시 올라옵니다.
       · 음소거(소리 버튼)·탭 가림·볼륨은 마피아 테마·홀덤펍과 똑같이 따릅니다. */
    const LOWTIDE_BGM_URL = './bgm/lowtide-piano.mp3?v=20261218w';
    const LOWTIDE_BGM_LEVEL = 0.62;
    const lowtideBgm = {
      buf: null,
      loading: false,
      failed: false,
      src: null,
      gain: null,
      offset: 0,
      startedAt: 0
    };

    function lowtideBusNode(a) {
      if (!lowtideBgm.gain) {
        const g = a.createGain();
        g.gain.value = 0.0001;
        // 휴대폰 스피커에서 소리가 지직거리지 않게 부드러운 리미터를 한 단계 둡니다
        // (따뜻한 피아노라 피크가 튀는 구간이 있어도 잘리지 않고 부드럽게 눌립니다)
        if (typeof a.createDynamicsCompressor === 'function') {
          const comp = a.createDynamicsCompressor();
          comp.threshold.value = -14;
          comp.knee.value = 20;
          comp.ratio.value = 4;
          comp.attack.value = 0.004;
          comp.release.value = 0.2;
          g.connect(comp);
          comp.connect(a.destination);
          lowtideBgm.comp = comp;
        } else {
          g.connect(a.destination);
        }
        lowtideBgm.gain = g;
      }
      return lowtideBgm.gain;
    }
    function lowtideLevel() { return lowtideBgm.gain ? Math.round(lowtideBgm.gain.gain.value * 1000) / 1000 : 0; }
    function rampLowtide(a, target, secs) {
      if (!a || !lowtideBgm.gain) return;
      const g = lowtideBgm.gain.gain;
      const now = a.currentTime;
      try {
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.0001, g.value), now);
        g.linearRampToValueAtTime(Math.max(0.0001, target), now + secs);
      } catch (e) { g.value = target; }
    }
    function lowtideLoad() {
      if (lowtideBgm.buf || lowtideBgm.loading || lowtideBgm.failed) return lowtideBgm.buf;
      const a = ac;
      if (!a || typeof fetch !== 'function') return null;
      lowtideBgm.loading = true;
      fetch(LOWTIDE_BGM_URL).then(function (r) {
        if (!r.ok) throw new Error('lowtide bgm ' + r.status);
        return r.arrayBuffer();
      }).then(function (buf) {
        return new Promise(function (res, rej) { a.decodeAudioData(buf, res, rej); });
      }).then(function (decoded) {
        lowtideBgm.buf = decoded;
        lowtideBgm.loading = false;
        if (bgm.theme === 'lowtide' && bgm.on && !bgm.paused) lowtideStart(a);
      }).catch(function () {
        lowtideBgm.failed = true;
        lowtideBgm.loading = false;
        // 곡을 못 받아도 재즈바가 무음이 되지 않게 마을 BGM을 다시 올립니다
        if (bgm.theme === 'lowtide' && bgm.on && !bgm.paused && ac && bgm.bus) {
          bgm.theme = 'village';
          bgm.nextBar = ac.currentTime + 0.2;
          rampBus(ac, BGM_LEVEL, 1.2);
          bgmTick();
        }
      });
      return null;
    }
    function lowtideStart(a) {
      const A = a || ac;
      if (!A) return false;
      lowtideLoad();
      lowtideBusNode(A);
      if (!lowtideBgm.buf) return false;
      if (!lowtideBgm.src) {
        const src = A.createBufferSource();
        src.buffer = lowtideBgm.buf;
        src.loop = true;
        src.connect(lowtideBgm.gain);
        const dur = lowtideBgm.buf.duration || 0;
        const off = dur > 0.5 ? (lowtideBgm.offset % dur) : 0;
        try { src.start(A.currentTime, off); } catch (e) { try { src.start(); } catch (e2) {} }
        lowtideBgm.src = src;
        lowtideBgm.startedAt = A.currentTime - off;
      }
      rampLowtide(A, LOWTIDE_BGM_LEVEL, 1.4);
      return true;
    }
    function lowtideStop(a, secs) {
      const A = a || ac;
      if (!A) return false;
      const had = !!lowtideBgm.src;
      if (lowtideBgm.src) {
        const dur = (lowtideBgm.buf && lowtideBgm.buf.duration) || 0;
        const played = A.currentTime - lowtideBgm.startedAt;
        lowtideBgm.offset = dur > 0.5 ? (played % dur) : 0;
        const src = lowtideBgm.src;
        lowtideBgm.src = null;
        try { src.stop(A.currentTime + Math.max(0.05, secs || 0.9)); } catch (e) { try { src.stop(); } catch (e2) {} }
      }
      rampLowtide(A, 0.0001, secs || 0.9);
      return had;
    }

    // 짧은 잡음(드럼) 버퍼 — 한 번만 만들어 둡니다
    function holdemNoise(a) {
      if (holdemNoiseBuf && holdemNoiseBuf.sampleRate === a.sampleRate) return holdemNoiseBuf;
      const len = Math.max(1, Math.round(a.sampleRate * 0.5));
      const buf = a.createBuffer(1, len, a.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      holdemNoiseBuf = buf;
      return buf;
    }
    // 스윙 자리(0~7) → 마디 안 시간(초): 앞 8분음표 2/3박 · 뒤 8분음표 1/3박
    function holdemSwingSec(pos) {
      const beat = Math.floor(pos / 2) + ((pos % 2) ? HOLDEM_BGM_SWING : 0);
      return beat * HOLDEM_BGM_BEAT;
    }
    // 라이드 심벌 — 야금야금 울리는 고역 잡음 + 금속 "팅" 성분
    function holdemRide(a, bus, t, vol) {
      const src = a.createBufferSource();
      src.buffer = holdemNoise(a);
      const f = a.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.setValueAtTime(4200, t);
      f.Q.setValueAtTime(0.7, t);
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      src.connect(f).connect(g).connect(bus);
      try { src.start(t); src.stop(t + 0.26); } catch (e) { /* 무시 */ }
      // 심벌의 맑은 금속 성분
      [3350, 5120, 6940].forEach(function (freq, i) {
        const o = a.createOscillator();
        const og = a.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, t);
        og.gain.setValueAtTime(0.0001, t);
        og.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * (i === 0 ? 0.55 : (i === 1 ? 0.34 : 0.22))), t + 0.003);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
        o.connect(og).connect(bus);
        o.start(t); o.stop(t + 0.22);
      });
    }
    // 브러시 스네어 — 부드럽게 쓸어 내리는 대역 잡음(어택이 완만하고 꼬리가 길게)
    function holdemBrush(a, bus, t, vol, dur) {
      const src = a.createBufferSource();
      src.buffer = holdemNoise(a);
      const f = a.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1750, t);
      f.Q.setValueAtTime(0.75, t);
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + 0.028);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(bus);
      try { src.start(t); src.stop(t + dur + 0.03); } catch (e) { /* 무시 */ }
      // 브러시 끝이 닿는 작은 "탁"
      const src2 = a.createBufferSource();
      src2.buffer = holdemNoise(a);
      const f2 = a.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(2900, t);
      f2.Q.setValueAtTime(1.1, t);
      const g2 = a.createGain();
      g2.gain.setValueAtTime(0.0001, t + 0.02);
      g2.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * 0.45), t + 0.026);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      src2.connect(f2).connect(g2).connect(bus);
      try { src2.start(t + 0.018); src2.stop(t + 0.15); } catch (e) { /* 무시 */ }
    }
    // 페달 하이햇 "칫" — 아주 짧은 고역 잡음
    function holdemHat(a, bus, t, vol) {
      const src = a.createBufferSource();
      src.buffer = holdemNoise(a);
      const f = a.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.setValueAtTime(5200, t);
      f.Q.setValueAtTime(0.8, t);
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      src.connect(f).connect(g).connect(bus);
      try { src.start(t); src.stop(t + 0.07); } catch (e) { /* 무시 */ }
    }
    // 페더링 킥 — 재즈 드러머가 아주 여리게 밟는 둥근 저음
    function holdemKick(a, bus, t, vol) {
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(96, t);
      o.frequency.exponentialRampToValueAtTime(50, t + 0.1);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      o.connect(g).connect(bus);
      o.start(t); o.stop(t + 0.2);
    }

    /* ----- 홀덤펍 2차 음색 — 로즈 잔향·브라스 비브라토·묵직한 업라이트 베이스 ----- */
    // 짧은 공간 잔향(딜레이 탭 한 벌) — 컨텍스트마다 하나만 만들어 재사용합니다
    const holdemFxMap = new WeakMap();
    function holdemFx(a, bus) {
      if (!a || !bus) return null;
      if (holdemFxMap.has(a)) return holdemFxMap.get(a);
      try {
        const send = a.createGain();
        send.gain.value = 0.30;
        const d1 = a.createDelay(1.5);
        d1.delayTime.value = 0.263;
        const d2 = a.createDelay(1.5);
        d2.delayTime.value = 0.402;
        const fb = a.createGain();
        fb.gain.value = 0.24;
        const lp = a.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2700;
        const hp = a.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 340;
        send.connect(d1);
        send.connect(d2);
        d1.connect(lp);
        d2.connect(lp);
        lp.connect(hp);
        hp.connect(fb);
        fb.connect(d1);
        fb.connect(d2);
        hp.connect(bus);
        holdemFxMap.set(a, send);
        return send;
      } catch (e) { return null; }
    }

    // 로즈/일렉피아노 한 음 — 두 겹 사인 + 살짝 어긋난 삼각파 + 배음, 짧은 잔향을 함께 보냅니다
    function holdemRhodes(a, bus, midi, t0, dur, vol) {
      const f = midiHz(midi);
      const g = a.createGain();
      const lp = a.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(3400, f * 5.6), t0);
      lp.frequency.linearRampToValueAtTime(Math.min(2300, f * 4), t0 + Math.max(0.3, dur));
      lp.Q.setValueAtTime(0.7, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0004, vol), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * 0.52), t0 + Math.max(0.09, dur * 0.55));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.55);
      const parts = [
        [1, 1, 'sine', 0], [1.004, 0.3, 'triangle', 5], [2, 0.26, 'sine', 0], [3, 0.1, 'sine', 0], [4.02, 0.05, 'sine', 0]
      ];
      for (let i = 0; i < parts.length; i++) {
        const o = a.createOscillator();
        o.type = parts[i][2];
        o.frequency.setValueAtTime(f * parts[i][0], t0);
        if (parts[i][3] && o.detune) o.detune.setValueAtTime(parts[i][3], t0);
        const pg = a.createGain();
        pg.gain.setValueAtTime(parts[i][1], t0);
        o.connect(pg).connect(g);
        o.start(t0);
        o.stop(t0 + dur + 0.6);
      }
      g.connect(lp).connect(bus);
      const fx = holdemFx(a, bus);
      if (fx) lp.connect(fx);
      return 1;
    }

    // 업라이트 워킹 베이스 한 음 — 100~180Hz 바디를 올려 묵직하고 따뜻하게
    function holdemBass(a, bus, midi, t0, dur, vol) {
      const f = midiHz(midi);
      const g = a.createGain();
      const lp = a.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(1150, f * 6.5), t0);
      lp.frequency.linearRampToValueAtTime(Math.min(760, f * 4.4), t0 + dur);
      lp.Q.setValueAtTime(0.8, t0);
      const body = a.createBiquadFilter();
      body.type = 'peaking';
      body.frequency.setValueAtTime(142, t0);
      body.Q.setValueAtTime(1.1, t0);
      body.gain.setValueAtTime(6.5, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0004, vol), t0 + 0.016);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * 0.42), t0 + Math.max(0.06, dur * 0.55));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.16);
      const parts = [[1, 1, 'sine'], [1.002, 0.34, 'triangle'], [2, 0.18, 'sine'], [0.5, 0.16, 'sine']];
      for (let i = 0; i < parts.length; i++) {
        const o = a.createOscillator();
        o.type = parts[i][2];
        o.frequency.setValueAtTime(f * parts[i][0], t0);
        const pg = a.createGain();
        pg.gain.setValueAtTime(parts[i][1], t0);
        o.connect(pg).connect(g);
        o.start(t0);
        o.stop(t0 + dur + 0.2);
      }
      // 업라이트 특유의 살짝 거친 결 — 아주 옅은 톱니
      const growl = a.createOscillator();
      growl.type = 'sawtooth';
      growl.frequency.setValueAtTime(f, t0);
      const gg = a.createGain();
      gg.gain.setValueAtTime(0.028, t0);
      growl.connect(gg).connect(g);
      growl.start(t0);
      growl.stop(t0 + dur + 0.1);
      g.connect(body).connect(lp).connect(bus);
      return 1;
    }

    // 뮤트 트럼펫·색소폰 느낌의 브라스 리드 — 낮게 깔린 컷오프가 열렸다 닫히고, 비브라토가 늦게 들어옵니다
    function holdemBrass(a, bus, midi, t0, dur, vol) {
      const f = midiHz(midi);
      const g = a.createGain();
      const lp = a.createBiquadFilter();
      lp.type = 'lowpass';
      const cut = Math.min(3000, f * 7);
      lp.frequency.setValueAtTime(cut * 0.72, t0);
      lp.frequency.linearRampToValueAtTime(cut, t0 + 0.07);
      lp.frequency.linearRampToValueAtTime(cut * 0.55, t0 + Math.max(0.26, dur));
      lp.Q.setValueAtTime(1.5, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0004, vol), t0 + 0.035);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * 0.78), t0 + Math.max(0.12, dur * 0.62));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.24);
      // 비브라토 — 살짝 늦게 깊어지는 5.2Hz
      const lfo = a.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(5.2, t0);
      const depth = a.createGain();
      depth.gain.setValueAtTime(0, t0);
      depth.gain.linearRampToValueAtTime(14, t0 + 0.32);
      depth.gain.linearRampToValueAtTime(9, t0 + dur + 0.2);
      lfo.connect(depth);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.3);
      const parts = [[1, 0.52, 'sawtooth'], [1.003, 0.24, 'square'], [2, 0.16, 'sine'], [3.008, 0.05, 'sine']];
      for (let i = 0; i < parts.length; i++) {
        const o = a.createOscillator();
        o.type = parts[i][2];
        o.frequency.setValueAtTime(f * parts[i][0], t0);
        if (o.detune) depth.connect(o.detune);
        const pg = a.createGain();
        pg.gain.setValueAtTime(parts[i][1], t0);
        o.connect(pg).connect(g);
        o.start(t0);
        o.stop(t0 + dur + 0.3);
      }
      g.connect(lp).connect(bus);
      const fx = holdemFx(a, bus);
      if (fx) { const sg = a.createGain(); sg.gain.setValueAtTime(0.5, t0); lp.connect(sg).connect(fx); }
      return 1;
    }

    // 한 마디 — 재즈 라운지 스윙 2차 (OfflineAudioContext에서도 그대로 씁니다)
    function holdemBgmScheduleBar(a, bus, idx, t0) {
      const bar = idx % HOLDEM_BGM_CHORDS.length;
      const ch = HOLDEM_BGM_CHORDS[bar];
      let n = 0;

      // ① 로즈/일렉피아노 코드 컴핑 — 9th·13th까지 쌓은 보이싱, 짧은 잔향과 함께
      const comp = (bar % 2 === 0) ? HOLDEM_BGM_COMP_A : HOLDEM_BGM_COMP_B;
      comp.forEach(function (hit) {
        const at = t0 + holdemSwingSec(hit[0]);
        const dur = hit[1] * HOLDEM_BGM_BEAT;
        for (let i = 0; i < ch.v.length; i++) {
          n += holdemRhodes(a, bus, ch.v[i], at, dur, (i === ch.v.length - 1 ? 0.030 : 0.036) * hit[2]);
        }
      });
      // 마디 중간에 살짝 얹는 13th 장식 (2·4마디마다)
      if (bar % 2 === 1) {
        n += holdemRhodes(a, bus, ch.v[ch.v.length - 1] + 12, t0 + holdemSwingSec(4), HOLDEM_BGM_BEAT * 0.4, 0.022);
      }

      // ② 업라이트 워킹 베이스 — 4박을 걸어가며 다음 근음으로 반음·온음 접근, 2박 뒤 가끔 옥타브 팝
      for (let b = 0; b < 4; b++) {
        const at = t0 + b * HOLDEM_BGM_BEAT;
        const vol = (b === 0) ? 0.125 : (b === 2 ? 0.108 : 0.098);
        n += holdemBass(a, bus, ch.b[b], at, HOLDEM_BGM_BEAT * 0.9, vol);
      }
      if (bar % 4 === 3) n += holdemBass(a, bus, ch.b[3] + 12, t0 + holdemSwingSec(7), HOLDEM_BGM_BEAT * 0.35, 0.07);

      // ③ 멜로디 — 브라스 리드가 블루노트로 노래하고 비브라폰이 한 옥타브 위에서 받쳐 줍니다
      HOLDEM_BGM_MELODY[bar].forEach(function (note, i) {
        const at = t0 + holdemSwingSec(note[1]);
        const dur = note[2] * HOLDEM_BGM_BEAT;
        const vol = note[3] || 0.13;
        n += holdemBrass(a, bus, note[0], at, dur, vol);
        n += bgmVoice(a, bus, note[0] + 12, at, dur * 0.92, vol * 0.42, HOLDEM_BGM_VOICE.vibes);
        // 그레이스 노트 — 긴 음 앞에 살짝 미끄러지는 한 음
        if (i > 0 && note[2] >= 1 && Math.abs(note[0] - HOLDEM_BGM_MELODY[bar][i - 1][0]) > 1) {
          n += holdemBrass(a, bus, note[0] - 1, Math.max(t0 - 0.1, at - 0.075), 0.07, vol * 0.55);
        }
      });

      // ④ 호른 섹션 패드 — 마디 첫머리에 3도·7도를 길게 깔아 공기를 채웁니다
      n += holdemBrass(a, bus, ch.v[1], t0, HOLDEM_BGM_BEAT * 1.7, 0.030);
      n += holdemBrass(a, bus, ch.v[3], t0, HOLDEM_BGM_BEAT * 1.7, 0.024);

      // ⑤ 드럼 — 라이드 스윙(1 · 2 · 2& · 3 · 4 · 4&) + 2·4박 브러시 스네어 + 페달 하이햇 + 여린 킥
      const rideHits = [[0, 0.046], [2, 0.064], [3, 0.031], [4, 0.046], [6, 0.064], [7, 0.033]];
      rideHits.forEach(function (h) { holdemRide(a, bus, t0 + holdemSwingSec(h[0]), h[1]); n += 1; });
      if (bar % 4 === 3) { holdemRide(a, bus, t0 + holdemSwingSec(1), 0.024); n += 1; }
      holdemBrush(a, bus, t0 + holdemSwingSec(2), 0.048, 0.27); n += 1;   // 2박 브러시
      holdemBrush(a, bus, t0 + holdemSwingSec(6), 0.054, 0.29); n += 1;   // 4박 브러시
      // 고스트 브러시 — 1&·3& 에 아주 여리게
      holdemBrush(a, bus, t0 + holdemSwingSec(1), 0.020, 0.16); n += 1;
      holdemBrush(a, bus, t0 + holdemSwingSec(5), 0.018, 0.15); n += 1;
      holdemHat(a, bus, t0 + holdemSwingSec(2), 0.030); n += 1;
      holdemHat(a, bus, t0 + holdemSwingSec(6), 0.032); n += 1;
      if (bar % 2 === 1) { holdemHat(a, bus, t0 + holdemSwingSec(4), 0.022); n += 1; }
      holdemKick(a, bus, t0, 0.085); n += 1;
      holdemKick(a, bus, t0 + holdemSwingSec(4), 0.074); n += 1;
      // 8마디 끝 — 다음 바퀴로 넘어가는 부드러운 브러시 휘슬
      if (bar === HOLDEM_BGM_CHORDS.length - 1) {
        holdemBrush(a, bus, t0 + holdemSwingSec(7), 0.05, 0.4); n += 1;
      }

      bgm.notes += n;
      return n;
    }

    function midiHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

    // 한 음 — 여러 파형을 겹치고 저역 통과를 건 뒤 완만한 어택·여운을 붙입니다
    function bgmVoice(a, bus, midi, t0, dur, vol, cfg) {
      const f = midiHz(midi);
      const g = a.createGain();
      const lp = a.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(cfg.cutTop, f * cfg.cutMul), t0);
      lp.frequency.linearRampToValueAtTime(Math.min(cfg.cutTop * 0.72, f * cfg.cutMul * 0.72), t0 + Math.max(0.28, dur));
      lp.Q.setValueAtTime(0.5, t0);
      const atk = cfg.atk;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + atk);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * cfg.sustain), t0 + Math.max(atk + 0.05, Math.min(dur, dur * 0.62)));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + cfg.tail);
      for (let i = 0; i < cfg.parts.length; i++) {
        const part = cfg.parts[i];
        const o = a.createOscillator();
        o.type = part.type;
        o.frequency.setValueAtTime(f * part.mul, t0);
        if (part.detune && o.detune) o.detune.setValueAtTime(part.detune, t0);
        const pg = a.createGain();
        pg.gain.setValueAtTime(part.gain, t0);
        o.connect(pg).connect(g);
        o.start(t0); o.stop(t0 + dur + cfg.tail + 0.05);
      }
      g.connect(lp).connect(bus);
      return 1;
    }

    // 마스터 버스 — 세기 조절 → 안전한 컴프레서(여러 겹이 겹쳐도 클리핑 없이) → 스피커
    // 한 줄 PCM을 WAV(dataURL)로 묶습니다 (검수·미리듣기용)
    function wavDataUrl(d, sr) {
      const n = d.length;
      const ab = new ArrayBuffer(44 + n * 2);
      const v = new DataView(ab);
      const str = function (off, s) { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
      str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE');
      str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
      str(36, 'data'); v.setUint32(40, n * 2, true);
      for (let i = 0; i < n; i++) {
        const x = Math.max(-1, Math.min(1, d[i]));
        v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
      }
      const u8 = new Uint8Array(ab);
      let s = '';
      for (let i = 0; i < u8.length; i += 0x8000) {
        s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      }
      return 'data:audio/wav;base64,' + btoa(s);
    }

    function bgmMakeBus(a, level) {
      const input = a.createGain();
      input.gain.value = level;
      let out = input;
      if (a.createDynamicsCompressor) {
        const comp = a.createDynamicsCompressor();
        comp.threshold.value = -6;
        comp.knee.value = 8;
        comp.ratio.value = 4;
        comp.attack.value = 0.006;
        comp.release.value = 0.25;
        input.connect(comp);
        out = comp;
      }
      out.connect(a.destination);
      return input;
    }

    // 마디 끝 화음 — 멜로디 마지막 음에서 3도(장·단3도) 아래 코드 구성음을 고릅니다
    function bgmThirdBelow(midi, ch) {
      let best = null, bestIv = 99;
      for (let k = -1; k <= 2; k++) {
        for (let i = 0; i < ch.length; i++) {
          const c = ch[i] + 12 * k;
          const iv = midi - c;
          if (iv >= 3 && iv <= 5) {
            const off = Math.abs(iv - 4);
            if (off < bestIv) { bestIv = off; best = c; }
          }
        }
      }
      return best === null ? midi - 4 : best;
    }

    // 한 마디를 예약합니다 (OfflineAudioContext에서도 그대로 씁니다)
    function bgmScheduleBar(a, bus, idx, t0) {
      const bar = idx % BGM_CHORDS.length;
      const ch = BGM_CHORDS[bar];
      const mel = BGM_MELODY[bar];
      let n = 0;

      // ① 코드 패드 — 3도·5도·7도를 마디 내내 겹쳐 울리고, 근음은 아르페지오에 맡깁니다
      const pad = [ch[1], ch[2], ch[3], ch[0] + 12];
      for (let i = 0; i < pad.length; i++) {
        n += bgmVoice(a, bus, pad[i], t0, BGM_BAR * 0.94, i === 3 ? 0.024 : 0.034, BGM_VOICE.pad);
      }

      // ② 아르페지오 — 8분음표로 코드 구성음을 한 옥타브 위에서 부드럽게 펼칩니다
      const arp = (bar % 4 === 3) ? BGM_ARP_TURN : BGM_ARP_LOOP;
      for (let i = 0; i < arp.length; i++) {
        n += bgmVoice(a, bus, ch[arp[i]] + 12, t0 + i * BGM_BEAT * 0.5, BGM_BEAT * 0.78, i === 0 ? 0.075 : 0.062, BGM_VOICE.arp);
      }

      // ③ 베이스 — 1박 근음, 3박 5도 (4마디 끝에는 다음 마디로 넘기는 여린 근음)
      n += bgmVoice(a, bus, ch[0], t0, BGM_BEAT * 1.9, 0.085, BGM_VOICE.bass);
      n += bgmVoice(a, bus, Math.max(36, ch[2] - 12), t0 + BGM_BEAT * 2, BGM_BEAT * 1.85, 0.065, BGM_VOICE.bass);
      if (bar % 4 === 3) n += bgmVoice(a, bus, ch[0], t0 + BGM_BEAT * 3.5, BGM_BEAT * 0.45, 0.05, BGM_VOICE.bass);

      // ④ 멜로디 — 반주 위에서도 또렷한 맑은 톤
      mel.forEach(function (note) {
        n += bgmVoice(a, bus, note[0], t0 + note[1] * BGM_BEAT, note[2] * BGM_BEAT, 0.155, BGM_VOICE.lead);
      });
      // 마디 끝 3도 아래 작은 화음 — 멜로디에 화음이 겹쳐 들리게
      const last = mel[mel.length - 1];
      n += bgmVoice(a, bus, bgmThirdBelow(last[0], ch), t0 + last[1] * BGM_BEAT, last[2] * BGM_BEAT, 0.062, BGM_VOICE.lead);
      // 4마디마다 마디 끝에 아주 여린 종소리
      if (bar % 4 === 3) n += bgmVoice(a, bus, ch[2] + 12, t0 + BGM_BEAT * 3.5, BGM_BEAT * 0.8, 0.042, BGM_VOICE.bell);

      bgm.notes += n;
      return n;
    }

    // 마을 BGM 세기 — 마피아방·술래잡기에서는 마을 곡을 잠기게 하고 그 테마가 이어받습니다
    function busTarget() { return bgm.theme === 'village' ? BGM_LEVEL : 0.0001; }

    function rampBus(a, target, secs) {
      if (!bgm.bus) return;
      const g = bgm.bus.gain;
      const now = a.currentTime;
      try {
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.0001, g.value), now);
        g.linearRampToValueAtTime(Math.max(0.0001, target), now + secs);
      } catch (e) { g.value = target; }
    }

    function bgmTick() {
      const a = ac;
      if (!bgm.on || bgm.paused || !a) return;
      const theme = bgm.theme;
      if (theme === 'mafia' || theme === 'holdem' || theme === 'lowtide') return;  // 전용 오디오 파일 재생 중엔 마디 예약 불필요
      const bus = theme === 'tag' ? tagBus : bgm.bus;
      if (!bus) return;
      const barLen = theme === 'tag' ? TAG_BGM_BAR : BGM_BAR;
      if (a.state !== 'running') return;   // 잠들어 있으면 깨어난 다음 틱에
      if (bgm.nextBar < a.currentTime - 0.25) bgm.nextBar = a.currentTime + 0.05;  // 오래 멈췄으면 지금부터
      while (bgm.nextBar < a.currentTime + 1.5) {
        if (theme === 'tag') tagBgmScheduleBar(a, bus, bgm.tagBar, bgm.nextBar);
        else bgmScheduleBar(a, bus, bgm.bar, bgm.nextBar);
        if (theme === 'tag') bgm.tagBar += 1;
        else bgm.bar += 1;
        bgm.nextBar += barLen;
      }
    }

    function bgmStart() {
      if (!S.sound) return false;
      const a = ctx();
      if (!a) return false;
      if (!bgm.bus) bgm.bus = bgmMakeBus(a, 0.0001);
      if (a.state === 'suspended' && a.resume) { try { a.resume().catch(function () {}); } catch (e) {} }
      const wasOn = bgm.on;
      bgm.on = true;
      bgm.paused = false;
      if (bgm.theme === 'mafia') {
        mafiaStart(a);                         // 마피아방이면 마피아 테마만
      } else if (bgm.theme === 'tag') {
        tagBusNode(a);                         // 🏃 술래잡기면 추격전 테마
        rampTag(a, TAG_BGM_LEVEL, wasOn ? 0.7 : 1.0);
        if (!wasOn || bgm.nextBar < a.currentTime) bgm.nextBar = a.currentTime + 0.12;
      } else if (bgm.theme === 'holdem') {
        holdemStart(a);                        // ♠️ 홀덤펍이면 스모키 재즈 라운지 곡
      } else if (bgm.theme === 'lowtide') {
        lowtideStart(a);                       // 🥃 재즈바면 느린 피아노 재즈
      } else {
        rampBus(a, busTarget(), wasOn ? 0.9 : 1.6);
        if (!wasOn || bgm.nextBar < a.currentTime) bgm.nextBar = a.currentTime + 0.2;
      }
      if (!bgm.timer) bgm.timer = setInterval(bgmTick, 200);
      bgmTick();
      return true;
    }

    function bgmStop() {
      bgm.on = false;
      bgm.paused = false;
      if (bgm.timer) { clearInterval(bgm.timer); bgm.timer = null; }
      const a = ac;
      if (a && bgm.bus) rampBus(a, 0.0001, 0.35);
      if (a && mafiaBgm.src) mafiaStop(a, 0.35);
      if (a && tagBus) rampTag(a, 0.0001, 0.35);
      if (a && holdemBgm.src) holdemStop(a, 0.35);
      if (a && lowtideBgm.src) lowtideStop(a, 0.35);
      return true;
    }

    function bgmPause() {
      if (!bgm.on) return false;
      bgm.paused = true;
      if (bgm.timer) { clearInterval(bgm.timer); bgm.timer = null; }
      const a = ac;
      if (a && bgm.bus) rampBus(a, 0.0001, 0.2);
      if (a && mafiaBgm.src) mafiaStop(a, 0.25);
      if (a && tagBus) rampTag(a, 0.0001, 0.2);
      if (a && holdemBgm.src) holdemStop(a, 0.25);
      if (a && lowtideBgm.src) lowtideStop(a, 0.25);
      return true;
    }

    function bgmResume() {
      if (!S.sound || !bgm.on) return false;   // 아직 시작 전이면 첫 터치에서 시작
      bgm.paused = false;
      const a = ctx();
      if (a && a.state === 'suspended' && a.resume) { try { a.resume().catch(function () {}); } catch (e) {} }
      if (bgm.theme === 'mafia') {
        mafiaStart(a);
      } else if (bgm.theme === 'tag') {
        if (a) { tagBusNode(a); rampTag(a, TAG_BGM_LEVEL, 0.6); }
        if (a && bgm.nextBar < a.currentTime) bgm.nextBar = a.currentTime + 0.12;
      } else if (bgm.theme === 'holdem') {
        holdemStart(a);
      } else if (bgm.theme === 'lowtide') {
        lowtideStart(a);
      } else {
        if (a) rampBus(a, busTarget(), 1.0);
        if (a && bgm.nextBar < a.currentTime) bgm.nextBar = a.currentTime + 0.2;
      }
      if (!bgm.timer) bgm.timer = setInterval(bgmTick, 200);
      bgmTick();
      return true;
    }

    // 지금 흘러야 할 테마 — 마피아방 > 홀덤펍 > 재즈바 > 술래잡기(참가자·야외) > 마을
    function tagThemeWanted() {
      return !!(T.on && (T.phase === 'countdown' || T.phase === 'playing') && tagIAmParticipant() && sceneId === 'outside');
    }
    function desiredTheme() {
      if (sceneId === 'mafia') return 'mafia';
      if (sceneId === 'holdem') return 'holdem';
      if (sceneId === 'jazzbar') return 'lowtide';
      if (tagThemeWanted()) return 'tag';
      return 'village';
    }

    // 테마를 바꿉니다 — 마을 곡·마피아 테마·술래잡기 진곡을 서로 크로스페이드합니다
    function applyTheme(next) {
      const prev = bgm.theme;
      bgm.duck = next === 'mafia';
      if (next === prev) return bgm.theme;
      bgm.theme = next;
      const a = ac || ctx();
      if (!a) return bgm.theme;
      if (next === 'mafia') {
        // 마을 곡은 서서히 잠기고(이미 예약된 음은 여운으로 사라집니다) 마피아 테마가 올라옵니다
        if (tagBus) rampTag(a, 0.0001, 0.4);
        if (holdemBgm.src) holdemStop(a, 0.4);
        if (lowtideBgm.src) lowtideStop(a, 0.4);
        if (bgm.bus) rampBus(a, 0.0001, 1.2);
        if (bgm.on && !bgm.paused) mafiaStart(a);
        else mafiaLoad();
      } else if (next === 'tag') {
        // 🏃 추격전 — 마을 곡을 잠시 잠기게 하고 스릴 BGM을 올립니다
        if (mafiaBgm.src) mafiaStop(a, 0.5);
        if (holdemBgm.src) holdemStop(a, 0.5);
        if (lowtideBgm.src) lowtideStop(a, 0.5);
        tagBusNode(a);
        bgm.nextBar = a.currentTime + 0.12;
        if (bgm.on && !bgm.paused) rampTag(a, TAG_BGM_LEVEL, 0.7);
        if (bgm.bus) rampBus(a, 0.0001, 0.7);
      } else if (next === 'holdem') {
        // ♠️ 홀덤펍 — 마을 곡을 서서히 잠기게 하고 스모키 재즈 라운지 곡을 올립니다
        if (mafiaBgm.src) mafiaStop(a, 0.5);
        if (lowtideBgm.src) lowtideStop(a, 0.5);
        if (tagBus) rampTag(a, 0.0001, 0.5);
        if (bgm.bus) rampBus(a, 0.0001, 0.8);
        if (bgm.on && !bgm.paused) holdemStart(a);
        else holdemLoad();
      } else if (next === 'lowtide') {
        // 🥃 재즈바 — 마을 곡과 다른 전용 곡을 잠기게 하고 느린 피아노 재즈를 올립니다
        if (mafiaBgm.src) mafiaStop(a, 1.0);
        if (holdemBgm.src) holdemStop(a, 0.8);
        if (tagBus) rampTag(a, 0.0001, 0.8);
        if (bgm.bus) rampBus(a, 0.0001, 1.0);
        if (bgm.on && !bgm.paused) lowtideStart(a);
        else lowtideLoad();
      } else {
        // 경기가 끝나거나 펍·재즈바를 나오면 전용 곡은 여운을 남기며 잠기고 마을 BGM이 부드럽게 돌아옵니다
        if (mafiaBgm.src) mafiaStop(a, 1.0);
        if (tagBus) rampTag(a, 0.0001, 0.9);
        if (holdemBgm.src) holdemStop(a, 0.9);
        if (lowtideBgm.src) lowtideStop(a, 1.1);
        if (bgm.on && !bgm.paused && bgm.bus) {
          bgm.nextBar = a.currentTime + (prev === 'tag' ? 0.75 : prev === 'holdem' ? 0.6 : prev === 'lowtide' ? 1.0 : 0.25);
          rampBus(a, BGM_LEVEL, 1.2);
        }
      }
      return bgm.theme;
    }

    // 방을 옮길 때 — 방·경기 상태에 맞는 테마로 자연스럽게 바꿉니다
    function bgmScene() { return applyTheme(desiredTheme()); }
    // 술래잡기 상태가 바뀔 때마다 — 참가자가 되면 추격전 테마, 끝나면 마을 BGM
    function bgmTag() { return applyTheme(desiredTheme()); }

    return {
      unlock: unlock,
      pickup: function () { tone(660, 0.09, 'square', 0.05); tone(990, 0.12, 'square', 0.045, 0.07); tone(1320, 0.16, 'triangle', 0.035, 0.15); },
      wheat: function () { tone(520, 0.08, 'triangle', 0.05); tone(780, 0.1, 'triangle', 0.04, 0.06); },
      chat: function () { tone(520, 0.06, 'sine', 0.035); },
      cast: function () { tone(720, 0.07, 'triangle', 0.035); tone(420, 0.1, 'sine', 0.03, 0.08); },
      bite: function () { tone(880, 0.07, 'square', 0.045); tone(1170, 0.09, 'square', 0.04, 0.08); },
      fish: function () { tone(620, 0.08, 'triangle', 0.045); tone(880, 0.1, 'triangle', 0.04, 0.07); tone(1180, 0.14, 'sine', 0.035, 0.15); },
      join: function () { tone(440, 0.08, 'sine', 0.03); tone(660, 0.1, 'sine', 0.03, 0.08); },
      door: function () { tone(300, 0.07, 'square', 0.03); tone(420, 0.09, 'sine', 0.03, 0.06); },
      mail: function () { tone(880, 0.08, 'triangle', 0.045); tone(1180, 0.1, 'triangle', 0.04, 0.08); tone(1560, 0.12, 'sine', 0.03, 0.17); },
      fanfare: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.18, 'triangle', 0.045, i * 0.12); }); },
      rotate: function () { tone(520, 0.05, 'triangle', 0.03); tone(700, 0.07, 'triangle', 0.025, 0.04); },
      // 🐄 목장 — 밀을 먹이면 소·닭이 대답하는 듯한 낮고 부드러운 소리
      feed: function () { tone(220, 0.16, 'sine', 0.05); tone(320, 0.18, 'triangle', 0.035, 0.1); tone(262, 0.2, 'sine', 0.03, 0.22); },
      // 🍳 요리 — 팬이 지지직거리는 소리
      cook: function () { tone(880, 0.05, 'square', 0.03); tone(1046, 0.06, 'triangle', 0.03, 0.07); tone(1318, 0.12, 'sine', 0.028, 0.15); },
      // ⏱️ 조리 완료 — 종이 울리듯 세 음
      cookDone: function () { [1047, 1319, 1568].forEach(function (f, i) { tone(f, 0.16, 'sine', 0.04, i * 0.1); }); },
      // ✨ 먹기 — 반짝이는 세 음
      eat: function () { [784, 988, 1245, 1568].forEach(function (f, i) { tone(f, 0.16, 'sine', 0.035, i * 0.08); }); },
      // 🎹 재즈바 피아노 — 건반 하나를 두드린 소리(잔향 있는 사인+삼각파)
      piano: function (freq, delay) {
        const f = freq || 523.25;
        tone(f, 0.5, 'sine', 0.05, delay || 0);
        tone(f * 2, 0.3, 'triangle', 0.02, (delay || 0) + 0.01);
        tone(f * 0.5, 0.6, 'sine', 0.025, delay || 0);
      },
      // 🐱 야옹~ — 쓰다듬을 때도 츄르를 먹일 때도 이 소리를 씁니다
      meow: function () {
        const ok = play(function (a, now) { meowNodes(a, now); });
        if (ok) { meowCount += 1; meowLast = performance.now(); }
        return ok;
      },
      // 검수용 — 지금 소리 상태와 야옹~ 횟수
      status: function () {
        return {
          on: !!S.sound,
          state: ac ? ac.state : 'none',
          meows: meowCount,
          lastMeowAt: Math.round(meowLast)
        };
      },
      // 검수용 — 야옹~ 소리를 오프라인으로 렌더해 실제로 소리가 나는지(진폭) 확인
      renderMeow: function () {
        const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!O) return Promise.resolve(null);
        const sr = 44100;
        const o = new O(1, Math.round(sr * 0.9), sr);
        meowNodes(o, 0.02);
        return o.startRendering().then(function (buf) {
          const d = buf.getChannelData(0);
          let peak = 0, sum = 0;
          for (let i = 0; i < d.length; i++) {
            const v = Math.abs(d[i]);
            if (v > peak) peak = v;
            sum += d[i] * d[i];
          }
          return { peak: peak, rms: Math.sqrt(sum / d.length), seconds: d.length / sr };
        });
      },
      /* ----- 🎵 BGM (검수용 포함) ----- */
      bgmStart: bgmStart,
      bgmStop: bgmStop,
      bgmPause: bgmPause,
      bgmResume: bgmResume,
      bgmScene: bgmScene,
      // 🏃 술래잡기 상태가 바뀔 때 — 추격전 테마 ↔ 마을 BGM
      bgmTag: bgmTag,
      bgmStatus: function () {
        return {
          on: bgm.on,
          paused: bgm.paused,
          duck: bgm.duck,
          theme: bgm.theme,
          bar: bgm.bar,
          notes: bgm.notes,
          level: bgm.bus ? Math.round(bgm.bus.gain.value * 1000) / 1000 : 0,
          target: Math.round(busTarget() * 1000) / 1000,
          scheduledAheadMs: ac && (bgm.bus || tagBus) ? Math.round((bgm.nextBar - ac.currentTime) * 1000) : 0,
          ctxState: ac ? ac.state : 'none',
          bpm: BGM_BPM,
          bars: BGM_CHORDS.length,
          barSeconds: Math.round(BGM_BAR * 100) / 100,
          maxNoteHz: BGM_MAX_HZ,
          // 🏃 술래잡기 추격전 테마 — 실제로 이 곡이 흐르고 있는지 검수용
          tag: {
            wanted: tagThemeWanted(),
            level: tagLevel(),
            bar: bgm.tagBar,
            bpm: TAG_BGM_BPM,
            bars: TAG_BGM_CHORDS.length,
            barSeconds: Math.round(TAG_BGM_BAR * 100) / 100,
            busy: !!tagBus
          },
          // ♠️ 홀덤펍 재즈 라운지 테마 — 실제로 이 곡이 흐르고 있는지 검수용
          holdem: {
            level: holdemLevel(),
            bar: bgm.holdemBar,
            bpm: HOLDEM_BGM_BPM,
            bars: HOLDEM_BGM_CHORDS.length,
            barSeconds: Math.round(HOLDEM_BGM_BAR * 100) / 100,
            busy: !!holdemBus
          },
          // 🥃 재즈바 피아노 테마 — 실제로 이 곡이 흐르고 있는지 검수용
          lowtide: {
            level: lowtideLevel(),
            loaded: !!lowtideBgm.buf,
            playing: !!lowtideBgm.src,
            failed: !!lowtideBgm.failed,
            seconds: lowtideBgm.buf ? Math.round(lowtideBgm.buf.duration * 10) / 10 : 0
          },
          // 🕵 마피아방 테마 — 승인된 시안 오디오가 실제로 실렸는지 검수용
          mafia: {
            url: MAFIA_BGM_URL,
            loaded: !!mafiaBgm.buf,
            loading: mafiaBgm.loading,
            failed: mafiaBgm.failed,
            playing: !!mafiaBgm.src,
            level: mafiaLevel(ac),
            duration: mafiaBgm.buf ? Math.round(mafiaBgm.buf.duration * 100) / 100 : 0,
            offset: Math.round(mafiaBgm.offset * 100) / 100
          }
        };
      },
      // 마피아 테마를 미리 받아만 둡니다 (검수·미리듣기용)
      bgmMafiaLoad: function () { mafiaLoad(); return !!mafiaBgm.buf; },
      // BGM 한 바퀴를 오프라인으로 렌더해 실제로 소리가 나는지(진폭) 확인
      renderBgm: function (seconds) {
        const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!O) return Promise.resolve(null);
        const sr = 44100;
        const dur = Math.max(2, Math.min(60, Number(seconds) || 12));
        const o = new O(1, Math.round(sr * dur), sr);
        const bus = bgmMakeBus(o, BGM_LEVEL);
        bgm.notes = 0;
        let t = 0.05, bars = 0;
        while (t < dur - 0.05) {
          bgmScheduleBar(o, bus, bars, t);
          bars += 1;
          t += BGM_BAR;
        }
        const notes = bgm.notes;
        return o.startRendering().then(function (buf) {
          const d = buf.getChannelData(0);
          let peak = 0, sum = 0, loud = 0;
          for (let i = 0; i < d.length; i++) {
            const v = Math.abs(d[i]);
            if (v > peak) peak = v;
            sum += d[i] * d[i];
            if (v > 0.005) loud += 1;
          }
          return {
            peak: Math.round(peak * 10000) / 10000,
            rms: Math.round(Math.sqrt(sum / d.length) * 10000) / 10000,
            seconds: Math.round((d.length / sr) * 100) / 100,
            bars: bars,
            notes: notes,
            soundingRatio: Math.round((loud / d.length) * 1000) / 1000
          };
        });
      },
      // BGM을 WAV(dataURL)로 렌더 — 미리듣기 파일을 만들 때 씁니다
      renderBgmWav: function (seconds) {
        const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!O) return Promise.resolve(null);
        const sr = 22050;
        const dur = Math.max(2, Math.min(60, Number(seconds) || 24.6));
        const o = new O(1, Math.round(sr * dur), sr);
        const bus = bgmMakeBus(o, BGM_LEVEL);
        let t = 0.05, bars = 0;
        while (t < dur - 0.05) { bgmScheduleBar(o, bus, bars, t); bars += 1; t += BGM_BAR; }
        return o.startRendering().then(function (buf) {
          const d = buf.getChannelData(0);
          const n = d.length;
          const ab = new ArrayBuffer(44 + n * 2);
          const v = new DataView(ab);
          const str = function (off, s) { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
          str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE');
          str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
          v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
          str(36, 'data'); v.setUint32(40, n * 2, true);
          for (let i = 0; i < n; i++) {
            const x = Math.max(-1, Math.min(1, d[i]));
            v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
          }
          const u8 = new Uint8Array(ab);
          let s = '';
          for (let i = 0; i < u8.length; i += 0x8000) {
            s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
          }
          return 'data:audio/wav;base64,' + btoa(s);
        });
      },
      // 🏃 술래잡기 추격전 BGM을 오프라인으로 렌더해 실제로 소리가 나는지(진폭) 확인
      renderTagBgm: function (seconds) {
        const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!O) return Promise.resolve(null);
        const sr = 44100;
        const dur = Math.max(2, Math.min(60, Number(seconds) || 12));
        const o = new O(1, Math.round(sr * dur), sr);
        const bus = bgmMakeBus(o, TAG_BGM_LEVEL);
        bgm.notes = 0;
        let t = 0.02, bars = 0;
        while (t < dur - 0.05) {
          tagBgmScheduleBar(o, bus, bars, t);
          bars += 1;
          t += TAG_BGM_BAR;
        }
        const notes = bgm.notes;
        return o.startRendering().then(function (buf) {
          const d = buf.getChannelData(0);
          let peak = 0, sum = 0, loud = 0;
          for (let i = 0; i < d.length; i++) {
            const v = Math.abs(d[i]);
            if (v > peak) peak = v;
            sum += d[i] * d[i];
            if (v > 0.005) loud += 1;
          }
          return {
            peak: Math.round(peak * 10000) / 10000,
            rms: Math.round(Math.sqrt(sum / d.length) * 10000) / 10000,
            seconds: Math.round((d.length / sr) * 100) / 100,
            bars: bars,
            notes: notes,
            bpm: TAG_BGM_BPM,
            soundingRatio: Math.round((loud / d.length) * 1000) / 1000
          };
        });
      },
      // 추격전 BGM을 WAV(dataURL)로 — 사용자에게 들려줄 미리듣기 파일
      renderTagBgmWav: function (seconds) {
        const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!O) return Promise.resolve(null);
        const sr = 44100;
        // 마디 단위로 딱 맞춰 렌더합니다 — 실제 게임 루프(8마디) + 여운 0.6초
        const want = Math.max(4, Math.min(90, Number(seconds) || 12.6));
        let bars = Math.max(1, Math.round((want - 0.6) / TAG_BGM_BAR));
        const dur = bars * TAG_BGM_BAR + 0.6;
        const o = new O(1, Math.round(sr * dur), sr);
        const bus = bgmMakeBus(o, Math.min(1, TAG_BGM_LEVEL * 1.7));
        for (let i = 0; i < bars; i++) tagBgmScheduleBar(o, bus, i, 0.02 + i * TAG_BGM_BAR);
        return o.startRendering().then(function (buf) {
          return wavDataUrl(buf.getChannelData(0), sr);
        });
      },
      // ♠️ 홀덤펍 재즈 라운지 BGM을 오프라인으로 렌더해 실제로 소리가 나는지(진폭) 확인
      renderHoldemBgm: function (seconds) {
        const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!O) return Promise.resolve(null);
        const sr = 44100;
        const dur = Math.max(2, Math.min(60, Number(seconds) || 12));
        const o = new O(1, Math.round(sr * dur), sr);
        const bus = bgmMakeBus(o, HOLDEM_BGM_LEVEL);
        bgm.notes = 0;
        let t = 0.02, bars = 0;
        while (t < dur - 0.05) {
          holdemBgmScheduleBar(o, bus, bars, t);
          bars += 1;
          t += HOLDEM_BGM_BAR;
        }
        const notes = bgm.notes;
        return o.startRendering().then(function (buf) {
          const d = buf.getChannelData(0);
          let peak = 0, sum = 0, loud = 0;
          for (let i = 0; i < d.length; i++) {
            const v = Math.abs(d[i]);
            if (v > peak) peak = v;
            sum += d[i] * d[i];
            if (v > 0.005) loud += 1;
          }
          return {
            peak: Math.round(peak * 10000) / 10000,
            rms: Math.round(Math.sqrt(sum / d.length) * 10000) / 10000,
            seconds: Math.round((d.length / sr) * 100) / 100,
            bars: bars,
            notes: notes,
            bpm: HOLDEM_BGM_BPM,
            soundingRatio: Math.round((loud / d.length) * 1000) / 1000
          };
        });
      },
      // 홀덤펍 BGM을 WAV(dataURL)로 — 사용자에게 들려줄 미리듣기 파일
      renderHoldemBgmWav: function (seconds) {
        const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!O) return Promise.resolve(null);
        const sr = 44100;
        // 마디 단위로 딱 맞춰 렌더합니다 — 실제 게임 루프 그대로 + 여운
        const want = Math.max(4, Math.min(90, Number(seconds) || 13.6));
        const tail = 0.7;
        let bars = Math.max(1, Math.round((want - tail) / HOLDEM_BGM_BAR));
        const dur = bars * HOLDEM_BGM_BAR + tail;
        const o = new O(1, Math.round(sr * dur), sr);
        const bus = bgmMakeBus(o, Math.min(1, HOLDEM_BGM_LEVEL * 1.45));
        for (let i = 0; i < bars; i++) holdemBgmScheduleBar(o, bus, i, 0.02 + i * HOLDEM_BGM_BAR);
        return o.startRendering().then(function (buf) {
          return wavDataUrl(buf.getChannelData(0), sr);
        });
      }
    };
  })();

  // 첫 터치·클릭·키 입력에서 오디오를 미리 열어 둡니다 (모바일 자동재생 정책)
  //   · 같은 순간 BGM도 자연스럽게 시작합니다 (소리 버튼이 꺼져 있으면 조용히 대기)
  ['pointerdown', 'touchstart', 'mousedown', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function () { sfx.unlock(); sfx.bgmStart(); }, { once: true, passive: true });
  });
  // 장면(마피아방)에 맞춰 BGM 세기를 조절하는 연결
  bgmSceneHook = sfx.bgmScene;

  // 탭이 백그라운드로 가면 BGM을 잠시 멈추고(배터리·모바일 배려), 돌아오면 이어서 재생
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) sfx.bgmPause();
    else sfx.bgmResume();
  });
  window.addEventListener('pagehide', function () { sfx.bgmPause(); });
  window.addEventListener('pageshow', function () { if (!document.hidden) sfx.bgmResume(); });

  /* ------------------------------------------------------------------ 마피아 게임방 */
  // 서버(src/worker.js)가 판을 진행하고, 여기서는 그 상태를 그리고 내 선택을 보냅니다.
  const MAFIA_MIN = 4;
  const MAFIA_MAX = 7;
  const MAFIA_GOAL = 5;
  const MAFIA_ROLE = {
    mafia: { ico: '🔪', name: '마피아' },
    police: { ico: '🔍', name: '경찰' },
    doctor: { ico: '💉', name: '의사' },
    citizen: { ico: '🧑‍🌾', name: '시민' },
    spectator: { ico: '👀', name: '관전' },
    '': { ico: '🕵️', name: '대기' }
  };

  const M = {
    on: false,          // 서버에서 받은 마피아방 상태가 있는지
    phase: 'lobby',
    round: 0,
    role: '',
    alive: true,
    ready: false,
    spectating: false,
    teammates: [],
    members: [],
    deadline: 0,
    advance: { votes: 0, need: 0, mine: false },
    votes: { cast: 0, total: 0 },
    tally: {},
    myTarget: null,
    myVote: null,
    winner: '',
    lastEvent: '',
    folded: false,
    tickAt: 0
  };

  function mafiaRoleOf(role) { return MAFIA_ROLE[role] || MAFIA_ROLE['']; }
  // 인원별 마피아 수 — 4·5명 1명, 6·7명 2명 (규칙 표와 같은 값)
  function mafiaCountFor(n) { return Number(n) >= 6 ? 2 : 1; }
  function inMafiaRoom() { return sceneId === 'mafia'; }

  // 지금 채팅이 어떤 모드인지 — public(그냥 대화) · whisper(마피아 귓속말) · muted(잠김)
  function mafiaChatMode() {
    if (!inMafiaRoom()) return 'public';
    if (!M.on) return 'public';
    if (M.phase === 'night') return (M.role === 'mafia' && M.alive) ? 'whisper' : 'muted';
    if (M.phase === 'discuss') return M.alive ? 'public' : 'muted';
    if (M.phase === 'lobby' || M.phase === 'ended') return 'public';
    return 'muted';
  }

  // 입력창 placeholder는 짧게 (긴 문장은 토스트로)
  function mafiaMuteShort() {
    if (M.spectating) return '👀 관전 중에는 말할 수 없어요';
    if (!M.alive) return '👻 유령은 말할 수 없어요';
    if (M.phase === 'night') return '🌙 밤에는 말할 수 없어요';
    if (M.phase === 'vote') return '🗳️ 투표 중에는 대화를 쉬어요';
    if (M.phase === 'countdown') return '⏳ 곧 시작해요';
    return '지금은 말할 수 없어요';
  }

  function mafiaMuteReason() {
    if (M.spectating) return '👀 관전 중에는 말할 수 없어요';
    if (!M.alive) return '👻 유령은 살아있는 사람에게 말을 전할 수 없어요';
    if (M.phase === 'night') return '🌙 밤에는 말할 수 없어요 (마피아만 귓속말)';
    if (M.phase === 'vote') return '🗳️ 투표 중에는 대화를 쉬어요';
    if (M.phase === 'countdown') return '⏳ 곧 시작해요';
    return '지금은 말할 수 없어요';
  }

  // 퀘스트 진행도 — 5판을 마치면 🕵️ 마피아 모자
  function mafiaQuestText() {
    const n = Math.min(MAFIA_GOAL, S.mafiaGames);
    return '🕵️ 마피아 퀘스트: ' + n + '/' + MAFIA_GOAL + '판 (보상: 마피아 모자)';
  }

  function updateMafiaQuest() {
    if (!dom.mfQuest) return;
    dom.mfQuest.innerHTML = '';
    dom.mfQuest.appendChild(document.createTextNode('🕵️ 마피아 퀘스트: '));
    const b = document.createElement('b');
    b.textContent = Math.min(MAFIA_GOAL, S.mafiaGames) + '/' + MAFIA_GOAL;
    dom.mfQuest.appendChild(b);
    dom.mfQuest.appendChild(document.createTextNode('판 (보상: 🕵️ 마피아 모자)'));
    dom.mfQuest.classList.toggle('ready', S.hats.has('mafia_hat'));
    if (S.hats.has('mafia_hat')) {
      dom.mfQuest.textContent = '🕵️ 마피아 모자 획득 완료 · 내 캐릭터 창에서 써 보세요';
      dom.mfQuest.classList.add('ready');
    }
  }

  // 게임을 끝까지 마친 횟수 +1. 5판째에 모자를 자동 지급합니다.
  function mafiaCountPlayed() {
    S.mafiaGames += 1;
    // 🏷️ 마피아 한 판도 게임 기록에 함께 쌓입니다 (모자 소식이 마지막에 남도록 먼저 셈)
    bumpTitleCount('game', 1);
    const reached = S.mafiaGames >= MAFIA_GOAL;
    let gave = false;
    if (reached && !S.hats.has('mafia_hat')) {
      S.hats.add('mafia_hat');
      S.mafiaHatGiven = true;
      gave = true;
    }
    persist();
    updateMafiaQuest();
    renderHatListIfOpen();
    if (gave) {
      sfx.fanfare();
      burst(self.x, self.y - 30, '#ffe6a8', 26);
      toast('🕵️ 마피아 5판 완료! 마피아 모자를 받았어요 · 내 캐릭터 창에서 써 보세요');
    } else if (reached && S.mafiaGames === MAFIA_GOAL) {
      toast('🕵️ 마피아 퀘스트 완료! 내 캐릭터 창에서 마피아 모자를 써 보세요');
    } else {
      toast('🕵️ 마피아 ' + Math.min(MAFIA_GOAL, S.mafiaGames) + '/' + MAFIA_GOAL + '판 완료' +
        (S.hats.has('mafia_hat') ? '' : ' · 5판이면 마피아 모자를 받아요'));
    }
  }

  function mafiaFmt(ms) {
    const left = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(left / 60);
    const s = left % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function mafiaApply(msg) {
    M.on = true;
    M.phase = msg.phase || 'lobby';
    M.round = msg.round || 0;
    const you = msg.you || {};
    M.role = you.role || '';
    M.alive = you.alive !== false;
    M.ready = !!you.ready;
    M.spectating = !!you.spectating;
    M.teammates = Array.isArray(you.teammates) ? you.teammates : [];
    M.myTarget = you.target || null;
    M.myVote = you.vote || null;
    M.members = Array.isArray(msg.members) ? msg.members : [];
    M.deadline = Date.now() + (Number(msg.left) || 0);
    M.advance = msg.advance || { votes: 0, need: 0, mine: false };
    M.votes = msg.votes || { cast: 0, total: 0 };
    M.tally = msg.tally || {};
    M.winner = msg.winner || '';
    M.lastEvent = msg.event || '';
    mafiaSyncGhosts();
    renderMafia();
    maybeMafiaStartNotice();
  }

  // 유령·생존 표시를 캐릭터 목록에 옮겨 붙입니다
  function mafiaSyncGhosts() {
    const aliveIds = {};
    M.members.forEach(function (m) { if (m && m.alive) aliveIds[m.id] = true; });
    players.forEach(function (p) {
      if (M.members.length) p.ghost = !aliveIds[p.id];
      else p.ghost = false;
    });
    self.ghost = M.members.length ? !M.alive : false;
  }

  function mafiaPlayerRow(m, phase) {
    const li = document.createElement('li');
    const role = mafiaRoleOf(m.role);
    let cls = 'mf-p';
    if (m.me) cls += ' me';
    if (!m.alive) cls += ' dead';
    if (m.ally) cls += ' ally';
    // 의사는 자기 자신도 고를 수 있으므로 내 줄도 눌립니다 (마피아·경찰은 아닙니다)
    const canPick = m.alive && mafiaCanPick(phase) && mafiaTargetable(m);
    const canVote = m.alive && mafiaCanVote(phase);
    if (canPick || canVote) cls += ' pick';
    const picked = (canPick && M.myTarget === m.id) || (canVote && M.myVote === m.id);
    if (picked) cls += ' sel';
    li.className = cls;
    li.dataset.id = m.id;
    li.dataset.nick = m.nickname || '';
    if (m.role && (m.me || m.ally || m.role !== 'citizen' || phase === 'ended')) {
      const ico = document.createElement('span');
      ico.className = 'mf-ico';
      ico.textContent = role.ico;
      li.appendChild(ico);
    }
    if (!m.alive) {
      const g = document.createElement('span');
      g.className = 'mf-ico';
      g.textContent = '👻';
      li.insertBefore(g, li.firstChild);
    }
    li.appendChild(document.createTextNode((m.nickname || '이웃') + (m.me ? ' (나)' : '')));
    const vc = M.tally && M.tally[m.id] ? M.tally[m.id] : 0;
    if (phase === 'vote' && vc) {
      const v = document.createElement('span');
      v.className = 'mf-votes';
      v.textContent = vc + '표';
      li.appendChild(v);
    }
    if (canPick) {
      li.addEventListener('click', function () { mafiaPick(m.id); });
    } else if (canVote) {
      li.addEventListener('click', function () { mafiaVote(m.id); });
    }
    return li;
  }

  function mafiaCanPick(phase) {
    if (phase !== 'night' || !M.alive) return false;
    return M.role === 'mafia' || M.role === 'police' || M.role === 'doctor';
  }

  function mafiaCanVote(phase) {
    return phase === 'vote' && M.alive && !M.spectating;
  }

  // 밤에 고를 수 있는 사람인지 (마피아는 동료 제외, 경찰은 자기 자신 제외, 의사는 자기 포함)
  function mafiaTargetable(m) {
    if (!m.alive) return false;
    if (M.role === 'mafia') return !m.ally;
    if (M.role === 'police') return !m.me;
    if (M.role === 'doctor') return true;
    return false;
  }

  function mafiaPick(id) {
    if (!M.alive) { toast('👻 유령이 된 뒤에는 지목할 수 없어요'); return; }
    const m = M.members.filter(function (x) { return x.id === id; })[0];
    if (!m || !mafiaTargetable(m)) { toast('그 사람은 고를 수 없어요'); return; }
    net.send({ t: 'mafia_action', target: id });
    M.myTarget = id;
    renderMafia();
  }

  function mafiaVote(id) {
    if (!M.alive) { toast('👻 유령은 투표할 수 없어요'); return; }
    net.send({ t: 'mafia_vote', target: id });
    M.myVote = id;
    renderMafia();
  }

  function mafiaSkipVote() {
    if (!M.alive) { toast('👻 유령은 투표할 수 없어요'); return; }
    net.send({ t: 'mafia_vote', target: 'skip' });
    M.myVote = 'skip';
    renderMafia();
  }

  function mafiaToggleReady() {
    net.send({ t: 'mafia_ready', ready: !M.ready });
    M.ready = !M.ready;
    renderMafia();
  }

  function mafiaAdvance() {
    if (!M.alive) { toast('👻 유령은 투표를 넘길 수 없어요'); return; }
    net.send({ t: 'mafia_advance' });
  }

  function mafiaNoteText() {
    const count = M.members.length;
    const aliveCount = M.members.filter(function (m) { return m.alive; }).length;
    if (M.spectating) {
      return count >= MAFIA_MAX
        ? '정원이 가득 찼습니다 (' + Math.min(count, MAFIA_MAX) + '/' + MAFIA_MAX + ') · 이번 판은 <b>관전</b>만 할 수 있어요'
        : '이번 판은 <b>관전</b>이에요. 다음 판부터 함께할 수 있어요';
    }
    switch (M.phase) {
      case 'lobby': {
        if (count < MAFIA_MIN) return '<b>' + MAFIA_MIN + '명 이상</b> 모이면 시작할 수 있어요 · 지금 ' + count + '명';
        const readyN = M.members.filter(function (m) { return m.ready; }).length;
        return '모두 <b>[시작(준비)]</b>를 누르면 3초 뒤 시작해요 · 준비 ' + readyN + '/' + count;
      }
      case 'countdown': return '잠시 뒤 게임이 시작돼요...';
      case 'night':
        if (!M.alive) return '👻 유령이 되었어요 · 돌아다닐 수 있지만 말은 전할 수 없어요';
        if (M.role === 'mafia') return '마피아 귓속말로 작전을 나눠요 · <b>처형할 사람</b>을 고르세요';
        if (M.role === 'police') return '<b>조사할 사람</b>을 고르면 마피아인지 바로 알려 드려요';
        if (M.role === 'doctor') return '<b>치료할 사람</b>을 고르세요 · 자기 자신도 됩니다';
        return '고개를 숙여 주세요... 밤이 지나면 아침이 와요';
      case 'morning': return M.lastEvent || '아침이 밝았습니다!';
      case 'discuss':
        return M.alive
          ? '토론으로 마피아를 찾아내세요 · 과반수가 <b>[투표로 넘어가기]</b>를 누르면 바로 투표'
          : '👻 유령은 말을 전할 수 없어요 · 조용히 지켜봐요';
      case 'vote':
        return M.alive
          ? '<b>처형할 사람</b>에게 투표하거나 <b>건너뛰기</b>를 눌러요 · ' + M.votes.cast + '/' + M.votes.total + '명 투표'
          : '👻 유령은 투표할 수 없어요';
      case 'ended':
        return M.winner === 'mafia' ? '🔪 <b>마피아 팀 승리!</b> 잠시 뒤 대기실로 돌아가요' : '🛡️ <b>시민 팀 승리!</b> 잠시 뒤 대기실로 돌아가요';
      default: return '';
    }
  }

  function mafiaPhaseText() {
    switch (M.phase) {
      case 'lobby': return { text: '🕵️ 대기실', cls: '' };
      case 'countdown': return { text: '⏳ 곧 시작', cls: 'night' };
      case 'night': return { text: '🌙 밤', cls: 'night' };
      case 'morning': return { text: '🌅 아침', cls: 'discuss' };
      case 'discuss': return { text: '☀️ 토론', cls: 'discuss' };
      case 'vote': return { text: '🗳️ 투표', cls: 'vote' };
      case 'ended': return { text: M.winner === 'mafia' ? '🔪 마피아 승리' : '🛡️ 시민 승리', cls: 'ended' };
      default: return { text: '🕵️ 대기실', cls: '' };
    }
  }

  function renderMafia() {
    if (!dom.mafiaHud) return;
    const on = inMafiaRoom();
    dom.mafiaHud.hidden = !on;
    if (dom.app) dom.app.classList.toggle('mafia-mode', on);
    if (!on) {
      document.documentElement.style.removeProperty('--mafia-h');
      dom.chatBar.classList.remove('whisper', 'muted');
      dom.chatInput.disabled = false;
      dom.chatInput.placeholder = '하고 싶은 말을 적어 보세요';
      return;
    }

    const ph = mafiaPhaseText();
    dom.mfPhase.textContent = ph.text;
    dom.mfPhase.className = 'mf-phase' + (ph.cls ? ' ' + ph.cls : '');
    dom.mfRound.textContent = M.phase === 'lobby' ? '' : (M.round ? M.round + '판' : '');

    const hasTimer = M.phase === 'night' || M.phase === 'discuss' || M.phase === 'vote' || M.phase === 'countdown' || M.phase === 'morning';
    dom.mfTimer.hidden = !hasTimer;
    if (hasTimer) {
      const left = Math.max(0, M.deadline - Date.now());
      dom.mfTimer.textContent = mafiaFmt(left);
      dom.mfTimer.classList.toggle('urgent', left <= 10000);
    }

    const role = mafiaRoleOf(M.role);
    dom.mfRole.hidden = !M.on;
    dom.mfRole.textContent = M.spectating ? '👀 관전' : (role.ico + ' ' + role.name + (M.alive ? '' : ' · 유령'));
    dom.mfRole.className = 'mf-role' + (M.spectating ? ' ghost' : (M.role ? ' ' + M.role : ''));

    // 이번 판 전체 인원과 마피아 수 — 누구나 아는 공개 정보(인원별 직업표)
    if (dom.mfCount) {
      const total = M.members.length;
      const showCount = M.on && M.phase !== 'lobby' && total > 0;
      dom.mfCount.hidden = !showCount;
      if (showCount) dom.mfCount.textContent = '총 ' + total + '명 · 🔴 마피아 ' + mafiaCountFor(total) + '명';
    }

    dom.mfNote.innerHTML = mafiaNoteText();

    dom.mfPlayers.innerHTML = '';
    if (!M.on) {
      const li = document.createElement('li');
      li.className = 'mf-p';
      li.textContent = '마을 서버에 연결되면 함께 게임할 수 있어요';
      dom.mfPlayers.appendChild(li);
    } else {
      M.members.forEach(function (m) { dom.mfPlayers.appendChild(mafiaPlayerRow(m, M.phase)); });
    }

    const lobby = M.phase === 'lobby' && !M.spectating && M.on;
    dom.mfReady.hidden = !lobby;
    if (lobby) {
      dom.mfReady.textContent = M.ready ? '준비 완료 ✓ (취소)' : '시작(준비)';
      dom.mfReady.classList.toggle('on', M.ready);
      dom.mfReady.disabled = M.members.length < 1;
    }
    const canAdv = M.phase === 'discuss' && M.alive && !M.spectating && M.on;
    dom.mfAdvance.hidden = !canAdv;
    if (canAdv) {
      dom.mfAdvance.textContent = '투표로 넘어가기 ' + M.advance.votes + '/' + Math.max(1, M.advance.need);
      dom.mfAdvance.classList.toggle('vote', M.advance.mine);
    }
    const canSkip = M.phase === 'vote' && M.alive && !M.spectating && M.on;
    dom.mfSkip.hidden = !canSkip;
    if (canSkip) dom.mfSkip.textContent = M.myVote === 'skip' ? '건너뛰기 ✓' : '건너뛰기';

    // 퀘스트 줄은 대기실/결과 화면에서만
    dom.mfQuest.hidden = !(M.phase === 'lobby' || M.phase === 'ended');
    if (!dom.mfQuest.hidden) updateMafiaQuest();

    // 채팅창 상태
    const mode = mafiaChatMode();
    dom.chatBar.classList.toggle('whisper', mode === 'whisper');
    dom.chatBar.classList.toggle('muted', mode === 'muted');
    dom.chatInput.disabled = mode === 'muted';
    dom.chatInput.placeholder = mode === 'whisper'
      ? '🔪 마피아 귓속말'
      : (mode === 'muted' ? mafiaMuteShort() : '하고 싶은 말을 적어 보세요');
    if (mode === 'muted' && document.activeElement === dom.chatInput) dom.chatInput.blur();

    // 안내판이 대화 토글을 가리지 않게 실제 높이를 CSS에 넘깁니다
    const h = dom.mafiaHud.classList.contains('folded') ? 0 : Math.ceil(dom.mafiaHud.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--mafia-h', (h + 6) + 'px');
  }

  /* ------------------------------------------------------------------ 🕵️ 시작 안내창 */
  // 게임이 시작돼 역할이 배정되면, 인원 구성(마피아·경찰·의사·시민)과 내 역할을
  // 크게 한 번 보여 줍니다. 4초 뒤 스스로 닫히고, [확인]이나 바깥을 눌러도 바로 닫혀요.
  const MF_START_MS = 4000;
  let mfStartTimer = null;
  let mfPrevPhase = '';

  // 서버(src/worker.js)의 mafiaRolePlan과 같은 표 — 인원별 직업 구성
  function mafiaRolePlanCount(n) {
    const c = { mafia: 0, police: 0, doctor: 0, citizen: 0 };
    const total = Math.max(0, n | 0);
    if (total <= 4) { c.mafia = 1; c.doctor = 1; c.citizen = Math.max(0, total - 2); }
    else if (total === 5) { c.mafia = 1; c.police = 1; c.doctor = 1; c.citizen = 2; }
    else if (total === 6) { c.mafia = 2; c.police = 1; c.doctor = 1; c.citizen = 2; }
    else { c.mafia = 2; c.police = 1; c.doctor = 1; c.citizen = Math.max(0, total - 4); }
    return c;
  }

  function mafiaRosterText(n) {
    const c = mafiaRolePlanCount(n);
    const parts = [];
    if (c.mafia) parts.push('🔴 마피아 ' + c.mafia + '명');
    if (c.police) parts.push('👮 경찰 ' + c.police + '명');
    if (c.doctor) parts.push('🩺 의사 ' + c.doctor + '명');
    if (c.citizen) parts.push('👤 시민 ' + c.citizen + '명');
    return parts.join(' · ');
  }

  function closeMafiaStart() {
    if (mfStartTimer) { clearTimeout(mfStartTimer); mfStartTimer = null; }
    if (dom.mfStartModal) dom.mfStartModal.hidden = true;
  }

  function showMafiaStartNotice() {
    if (!dom.mfStartModal) return false;
    const total = M.members.length;
    const role = mafiaRoleOf(M.role);
    const myRole = M.spectating ? '👀 관전' : (M.role ? role.ico + ' ' + role.name : '—');
    if (dom.mfStartTitle) dom.mfStartTitle.textContent = '🕵️ 마피아 게임 시작! (총 ' + total + '명)';
    if (dom.mfStartRoster) dom.mfStartRoster.textContent = mafiaRosterText(total);
    if (dom.mfStartRole) dom.mfStartRole.textContent = M.spectating ? '당신은 관전이에요' : ('당신의 역할: ' + myRole);
    dom.mfStartModal.hidden = false;
    if (mfStartTimer) clearTimeout(mfStartTimer);
    mfStartTimer = setTimeout(closeMafiaStart, MF_START_MS);
    return true;
  }

  // 밤(1판)로 넘어가는 순간에만 — 판이 바뀌거나 대기실로 돌아가면 다시 준비
  function maybeMafiaStartNotice() {
    if (!dom.mfStartModal) return;
    const started = M.on && M.phase === 'night' && M.round === 1 && mfPrevPhase !== 'night';
    if (started) showMafiaStartNotice();
    if (M.phase === 'lobby') closeMafiaStart();
    mfPrevPhase = M.phase;
  }

  if (dom.mfStartOk) dom.mfStartOk.addEventListener('click', closeMafiaStart);
  if (dom.mfStartClose) dom.mfStartClose.addEventListener('click', closeMafiaStart);
  if (dom.mfStartModal) {
    dom.mfStartModal.addEventListener('click', function (e) {
      if (e.target === dom.mfStartModal) closeMafiaStart();
    });
  }

  function mafiaTick() {
    if (!inMafiaRoom() || !M.on) return;
    if (!(M.phase === 'night' || M.phase === 'discuss' || M.phase === 'vote' || M.phase === 'countdown' || M.phase === 'morning')) return;
    const now = Date.now();
    if (now - M.tickAt < 200) return;
    M.tickAt = now;
    const left = Math.max(0, M.deadline - now);
    dom.mfTimer.textContent = mafiaFmt(left);
    dom.mfTimer.classList.toggle('urgent', left <= 10000);
  }

  dom.mfFold.addEventListener('click', function () {
    M.folded = !M.folded;
    dom.mafiaHud.classList.toggle('folded', M.folded);
    dom.mfFold.textContent = M.folded ? '▾' : '▴';
    dom.mfFold.setAttribute('aria-expanded', String(!M.folded));
    renderMafia();
  });

  // ❓ 규칙 — 누구나 언제든 인원별 직업·밤낮 규칙을 볼 수 있는 팝업
  function openMafiaRules() {
    if (!dom.mafiaRulesModal) return false;
    dom.mafiaRulesModal.hidden = false;
    return true;
  }
  function closeMafiaRules() {
    if (!dom.mafiaRulesModal) return;
    dom.mafiaRulesModal.hidden = true;
  }
  if (dom.mfRules) dom.mfRules.addEventListener('click', function (e) { e.stopPropagation(); openMafiaRules(); });
  if (dom.mafiaRulesClose) dom.mafiaRulesClose.addEventListener('click', closeMafiaRules);
  if (dom.mafiaRulesOk) dom.mafiaRulesOk.addEventListener('click', closeMafiaRules);
  if (dom.mafiaRulesModal) dom.mafiaRulesModal.addEventListener('click', function (e) { if (e.target === dom.mafiaRulesModal) closeMafiaRules(); });

  dom.mfReady.addEventListener('click', mafiaToggleReady);
  dom.mfAdvance.addEventListener('click', mafiaAdvance);
  dom.mfSkip.addEventListener('click', mafiaSkipVote);

  // 유령 아바타 — 하얗고 반투명하게 둥둥 떠다니는 도트 유령
  function drawGhost(x, y, dir, t, phaseSeed) {
    const bob = Math.sin(t * 2.4 + phaseSeed) * 2.4;
    const cx = Math.round(x), cy = Math.round(y - 16 + bob);
    const look = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    ctx.save();
    // 그림자 없이 둥실
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = '#eef2ff';
    // 머리(둥근 윗부분)
    ctx.beginPath();
    ctx.arc(cx, cy, 8, Math.PI, 0);
    ctx.lineTo(cx + 8, cy + 7);
    ctx.closePath();
    ctx.fill();
    // 몸통 — 물결 밑단
    ctx.fillRect(cx - 8, cy, 16, 7);
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 7);
    ctx.quadraticCurveTo(cx - 4, cy + 12, cx - 1, cy + 7);
    ctx.quadraticCurveTo(cx + 2, cy + 12, cx + 5, cy + 7);
    ctx.quadraticCurveTo(cx + 7, cy + 11, cx + 8, cy + 7);
    ctx.closePath();
    ctx.fill();
    // 옅은 그림자 결
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#c9d4f5';
    ctx.fillRect(cx - 8, cy + 6, 16, 2);
    ctx.fillRect(cx - 6, cy - 5, 3, 2);
    // 눈
    if (dir !== 'up') {
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = '#3a3350';
      ctx.fillRect(cx - 4 + look, cy - 2, 2, 3);
      ctx.fillRect(cx + 2 + look, cy - 2, 2, 3);
    }
    // 반짝임
    const sp = (t * 1.4 + phaseSeed) % 2;
    if (sp < 0.6) {
      ctx.globalAlpha = 0.7 * (1 - sp / 0.6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx + 9, cy - 6, 1, 2);
      ctx.fillRect(cx + 8, cy - 5, 3, 1);
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ ♠️ 홀덤펍 */
  // 서버(src/worker.js)가 홀덤 판을 진행하고, 여기서는 그 상태를 그리고 내 선택을 보냅니다.
  const HD_BUYINS = [200, 500, 1000];
  const HD_STREET_TEXT = { preflop: '프리플랍', flop: '플랍', turn: '턴', river: '리버', showdown: '쇼다운' };
  const HD_FREE_CHIP = 200;      // 하루 한 번, 코인이 모자랄 때 주는 무료 칩
  const HD_SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };

  const H = {
    on: false,
    phase: 'idle',
    street: '',
    handNo: 0,
    board: [],
    pot: 0,
    seats: [],
    you: null,
    deadline: 0,
    result: null,
    sig: '',          // 액션 버튼을 다시 그릴지 판단하는 서명
    raiseTo: 0,
    tickAt: 0,
    syncAt: 0,
    folded: true,     // 입장 직후에는 테이블 판을 접어 두고 자유롭게 걸어 다닐 수 있게
    startAt: 0,       // 서버가 모두 준비를 확인한 뒤 첫 카드를 돌릴 시각
    handSeen: 0,      // 이미 펼쳐 본 판 번호
    wasSeated: false, // 앉기/일어나기를 감지해 판을 펼치고 접는다
    sitAt: 0,         // 앉기 요청을 보낸 시각 (서버 확정 전 연타·중복 차감 방지)
    sitTimer: null,
    seatCharged: false, // 이번 착석에서 이미 코인을 내려 들였는지
    buyMode: 'sit'    // sit | rebuy
  };

  function inHoldemRoom() { return sceneId === 'holdem'; }

  // 카드 한 장 — 무늬와 숫자로 그리는 작은 DOM 카드
  function hdCardEl(card, extra) {
    const el = document.createElement('div');
    el.className = 'hd-card' + (extra ? ' ' + extra : '');
    if (card === 'back') { el.classList.add('back'); return el; }
    if (!card) { el.classList.add('ph'); return el; }
    const suit = String(card)[1];
    const rank = String(card)[0] === 'T' ? '10' : String(card)[0];
    if (suit === 'h' || suit === 'd') el.classList.add('red');
    const r = document.createElement('span');
    r.className = 'r';
    r.textContent = rank;
    const s = document.createElement('span');
    s.className = 's';
    s.textContent = HD_SUIT[suit] || '?';
    el.appendChild(r);
    el.appendChild(s);
    return el;
  }

  function hdFmt(n) { return String(Math.max(0, Math.round(Number(n) || 0))); }

  // 테이블에 맡긴 칩을 지갑으로 돌려놓습니다 (일어나기·펍 나가기·새로고침 대비)
  function cashOutHoldem(silent) {
    const n = Math.max(0, Math.floor(S.holdemStack || 0));
    S.holdemStack = 0;
    if (!n) return 0;
    addCoins(n);
    updateWallet();
    persist();
    if (!silent) {
      toast('🪙 테이블에 둔 칩 ' + n + '코인을 지갑으로 돌려받았어요');
      sfx.pickup();
    }
    return n;
  }

  // ♠️ 홀덤 한 판이 끝났을 때 홀덤 기록 +1 — 판마다 다른 handId로 한 번만 셉니다.
  // 앉아서 이번 판에 카드를 받은 사람만 세고, 관전하거나 다음 판을 기다리던 사람은 세지 않습니다.
  // (게임 칭호의 gameCount는 마피아·술래잡기만 셉니다 — 홀덤은 따로 홀덤 칭호로 쌓입니다)
  function countHoldemHand() {
    const r = H.result;
    if (!r || !Array.isArray(r.winners) || !r.winners.length) return false;
    const key = (typeof r.handId === 'string' && r.handId) ? r.handId : ('h' + H.handNo + '-' + (Number(r.at) || 0));
    if (!key || key === S.holdemHand) return false;   // 같은 판을 다시 받아도 한 번만
    S.holdemHand = key;
    if (H.you && H.you.seated && H.you.inHand) { bumpTitleCount('holdem', 1); return true; }
    persist();
    return false;
  }

  function holdemApply(msg) {
    const wasSeated = !!(H.you && H.you.seated);
    H.on = true;
    H.phase = typeof msg.phase === 'string' ? msg.phase : 'idle';
    H.street = typeof msg.street === 'string' ? msg.street : '';
    H.handNo = Number(msg.handNo) || 0;
    H.board = Array.isArray(msg.board) ? msg.board.slice() : [];
    H.pot = Number(msg.pot) || 0;
    H.seats = Array.isArray(msg.seats) ? msg.seats : [];
    H.you = msg.you && typeof msg.you === 'object' ? msg.you : null;
    H.deadline = Number(msg.deadline) || 0;
    H.startAt = Number(msg.startAt) || 0;
    H.result = msg.result && typeof msg.result === 'object' ? msg.result : null;

    // 앉아 있는 동안에는 테이블 칩을 세이브에 맞춰 둡니다(새로고침·앱 종료 대비)
    if (H.you && H.you.seated) {
      clearSitPending();
      const st = Math.max(0, Math.floor(H.you.stack || 0));
      // 재접속 등으로 holdem_seated를 못 받았는데 서버는 앉아 있다면 이때 한 번 차감해 지갑과 맞춥니다
      if (!wasSeated && st > 0 && (S.holdemStack || 0) <= 0) chargeHoldemSeat(st, st);
      if (S.holdemStack !== st) {
        S.holdemStack = st;
        persist();
      }
    } else if (wasSeated || S.holdemStack > 0) {
      // 자리에서 나왔거나 테이블이 정리됨 → 맡긴 칩을 돌려받습니다
      H.seatCharged = false;
      cashOutHoldem(false);
    }
    countHoldemHand();
    renderHoldem();
  }

  // 테이블 위 좌석 한 칸
  function hdSeatEl(s, i) {
    const li = document.createElement('li');
    li.className = 'hd-seat';
    if (!s) {
      li.classList.add('empty');
      li.textContent = '빈자리 ' + (i + 1);
      return li;
    }
    const mine = !!(H.you && H.you.seated && H.you.seat === i);
    if (mine) li.classList.add('me');
    if (s.turn) li.classList.add('turn');
    if (s.folded) li.classList.add('folded');
    const nm = document.createElement('span');
    nm.className = 'nm';
    nm.textContent = (s.bot ? '🤖 ' : '') + s.nick;
    const st = document.createElement('span');
    st.className = 'st';
    st.textContent = '🪙 ' + hdFmt(s.stack);
    li.appendChild(nm);
    li.appendChild(st);
    const tags = document.createElement('div');
    tags.className = 'tags';
    const tag = function (cls, text) {
      const t = document.createElement('span');
      t.className = 'tag ' + cls;
      t.textContent = text;
      tags.appendChild(t);
    };
    if (s.dealer) tag('d', 'D');
    if (s.bot) tag('bot', '🤖');
    if (s.ready && !s.folded && H.phase !== 'playing') tag('ready', '✅ 준비');
    if (s.sb) tag('', 'SB');
    if (s.bb) tag('', 'BB');
    if (s.bet > 0) tag('bet', '베팅 ' + hdFmt(s.bet));
    if (s.allin) tag('allin', '올인');
    else if (s.folded) tag('', '폴드');
    else if (s.waiting) tag('wait', '다음 판');
    else if (s.last) tag('act', s.last);
    if (tags.childNodes.length) li.appendChild(tags);
    if (Array.isArray(s.cards) && s.cards.length) {
      const wrap = document.createElement('div');
      wrap.className = 'seat-cards';
      s.cards.forEach(function (c) {
        const sc = document.createElement('div');
        const suit = String(c)[1];
        sc.className = 'sc' + (suit === 'h' || suit === 'd' ? ' red' : '');
        sc.textContent = (String(c)[0] === 'T' ? '10' : String(c)[0]) + (HD_SUIT[suit] || '');
        wrap.appendChild(sc);
      });
      li.appendChild(wrap);
    }
    return li;
  }

  function hdResultText() {
    const r = H.result;
    if (!r || !Array.isArray(r.winners) || !r.winners.length) return '';
    const w = r.winners[0];
    if (r.fold) return '🏆 ' + w.nick + '님이 팟 ' + hdFmt(w.amount) + '코인을 가져갔어요';
    const more = r.winners.length > 1 ? ' 외 ' + (r.winners.length - 1) + '명' : '';
    return '🏆 ' + w.nick + more + ' · ' + (w.hand || '') + ' · +' + hdFmt(w.amount) + '코인';
  }

  // 테이블 판 접기/펼치기 — 접으면 조이스틱·행동 버튼이 보여 자유롭게 걸을 수 있습니다
  function setHoldemFolded(fold) {
    H.folded = !!fold;
    if (dom.holdemHud) dom.holdemHud.classList.toggle('folded', H.folded);
    if (dom.app) dom.app.classList.toggle('hd-expanded', !H.folded);
    // 기다리는 동안에는 바닥·내 패 칸을 숨겨 판을 짧게 둡니다
    if (dom.holdemHud) dom.holdemHud.classList.toggle('hd-idle', H.phase !== 'playing' && !H.result);
    if (dom.hdFoldBtn) {
      dom.hdFoldBtn.textContent = H.folded ? '▾' : '▴';
      dom.hdFoldBtn.setAttribute('aria-expanded', String(!H.folded));
      dom.hdFoldBtn.setAttribute('aria-label', H.folded ? '홀덤 안내 펼치기' : '홀덤 안내 접기');
    }
    if (dom.hdOpen) dom.hdOpen.hidden = !H.folded;
    if (dom.hdRules) dom.hdRules.hidden = H.folded;
  }

  function openHoldemPanel() {
    if (!inHoldemRoom()) return;
    setHoldemFolded(false);
    renderHoldem();
  }

  function renderHoldem() {
    if (!dom.holdemHud) return;
    const on = inHoldemRoom();
    dom.holdemHud.hidden = !on;
    if (dom.app) dom.app.classList.toggle('holdem-mode', on);
    if (!on) {
      if (dom.app) dom.app.classList.remove('hd-expanded');
      return;
    }

    const you = H.you;
    const myTurn = !!(you && you.seated && you.myTurn && H.phase === 'playing');
    const inHand = !!(you && you.seated && you.inHand && H.phase === 'playing');
    // 새 판이 시작되거나 내 차례가 되면 한 번 판을 펼쳐 줍니다 (그 뒤에는 사용자가 접고 펼 수 있어요)
    if (H.handNo !== H.handSeen) {
      H.handSeen = H.handNo;
      if (inHand) H.folded = false;
    }
    if (myTurn && H.folded) H.folded = false;
    // 앉으면 판을 펼치고, 자리에서 일어나면 접어 자유롭게 걸어다닐 수 있게 합니다
    const seatedNow = !!(you && you.seated);
    if (seatedNow && !H.wasSeated) H.folded = false;
    if (!seatedNow && H.wasSeated) H.folded = true;
    H.wasSeated = seatedNow;
    setHoldemFolded(H.folded);

    const streetTxt = H.phase === 'playing'
      ? (HD_STREET_TEXT[H.street] || '진행 중')
      : H.phase === 'settled' ? '결과' : '대기 중';
    dom.hdStreet.textContent = '♠️ ' + streetTxt + (H.handNo ? ' · ' + H.handNo + '판' : '');
    dom.hdStreet.className = 'hd-street' +
      (H.phase === 'playing' ? ' turn' : H.phase === 'settled' ? ' done' : '');
    dom.hdPot.textContent = '팟 🪙 ' + hdFmt(H.pot);
    dom.hdTimer.hidden = !(H.phase === 'playing' && H.deadline > 0);

    dom.hdSeats.innerHTML = '';
    for (let i = 0; i < 6; i++) dom.hdSeats.appendChild(hdSeatEl(H.seats[i] || null, i));

    dom.hdBoardCards.innerHTML = '';
    for (let i = 0; i < 5; i++) dom.hdBoardCards.appendChild(hdCardEl(H.board[i] || '', ''));

    dom.hdMyCards.innerHTML = '';
    const mine = (H.you && Array.isArray(H.you.cards)) ? H.you.cards : [];
    if (mine.length) mine.forEach(function (c) { dom.hdMyCards.appendChild(hdCardEl(c, '')); });
    else {
      dom.hdMyCards.appendChild(hdCardEl('', ''));
      dom.hdMyCards.appendChild(hdCardEl('', ''));
    }
    if (H.you && H.you.seated) {
      dom.hdMyHand.textContent = H.you.handName || (H.you.folded ? '폴드' : (H.you.waiting ? '다음 판부터' : '내 패'));
      dom.hdMyStack.textContent = '🪙 ' + hdFmt(H.you.stack) + (H.you.bet ? ' · 베팅 ' + hdFmt(H.you.bet) : '');
    } else {
      dom.hdMyHand.textContent = '관전 중';
      dom.hdMyStack.textContent = '🪙 ' + hdFmt(S.coins);
    }

    const resTxt = hdResultText();
    dom.hdResult.hidden = !resTxt;
    dom.hdResult.textContent = resTxt;

    renderHoldemActions();
    renderHoldemLobby();
  }

  function renderHoldemActions() {
    const you = H.you;
    const myTurn = !!(you && you.seated && you.myTurn && H.phase === 'playing');
    const sig = [H.handNo, H.street, you ? you.seat : -1, you ? you.bet : -1, you ? you.minRaiseTo : 0,
      you ? you.maxRaiseTo : 0, myTurn ? 1 : 0, you ? you.callAmount : 0, you && you.canCheck ? 1 : 0].join('|');
    if (sig === H.sig) return;
    H.sig = sig;

    dom.hdActions.innerHTML = '';
    dom.hdRaiseRow.hidden = !myTurn;
    if (!myTurn) return;

    const add = function (cls, text, fn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hd-btn ' + cls;
      b.textContent = text;
      b.addEventListener('click', fn);
      dom.hdActions.appendChild(b);
      return b;
    };
    add('fold', '폴드', function () { net.send({ t: 'holdem_act', action: 'fold' }); });
    if (you.canCheck) add('ok', '체크', function () { net.send({ t: 'holdem_act', action: 'check' }); });
    else add('ok', '콜 ' + hdFmt(you.callAmount), function () { net.send({ t: 'holdem_act', action: 'call' }); });
    add('gold', '레이즈', function () {
      net.send({ t: 'holdem_act', action: 'raise', amount: Number(dom.hdRaiseRange.value) || 0 });
    });
    add('allin', '올인', function () { net.send({ t: 'holdem_act', action: 'allin' }); });

    // 레이즈 금액 — 최소 레이즈부터 내 칩 전부까지
    const min = Math.max(20, Math.round((you.minRaiseTo || 0) / 10) * 10);
    const max = Math.max(min, Math.round((you.maxRaiseTo || min) / 10) * 10);
    dom.hdRaiseRange.min = String(min);
    dom.hdRaiseRange.max = String(max);
    dom.hdRaiseRange.step = '10';
    let val = Math.round((H.raiseTo || min) / 10) * 10;
    if (val < min) val = min;
    if (val > max) val = max;
    dom.hdRaiseRange.value = String(val);
    H.raiseTo = val;
    dom.hdRaiseVal.textContent = hdFmt(val);
  }

  function renderHoldemLobby() {
    if (!dom.hdLobby) return;
    const you = H.you;
    dom.hdLobby.innerHTML = '';
    const add = function (cls, text, fn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hd-btn ' + cls;
      b.textContent = text;
      b.addEventListener('click', fn);
      dom.hdLobby.appendChild(b);
      return b;
    };
    const note = function (text) {
      const p = document.createElement('p');
      p.className = 'hd-lobby-note';
      p.textContent = text;
      dom.hdLobby.appendChild(p);
    };
    if (!you || !you.seated) {
      add('gold', '🪑 앉기', function () { openHoldemBuyin('sit'); });
      add('', '🚪 나가기', leaveHoldem);
      note('블라인드 10/20 · 앉으면 다른 사람을 기다렸다가 [✅ 준비]로 시작해요. 혼자 할 때는 앉은 뒤 [🤖 봇 +1]로 AI를 부르면 돼요.');
      return;
    }
    if (H.phase === 'playing' && you.inHand && !you.folded) {
      add('', '🚪 일어나기(폴드)', function () { standHoldem(); });
      note(you.myTurn ? '내 차례예요! 20초가 지나면 자동으로 체크/폴드돼요.' : '다른 사람 차례를 기다리는 중이에요.');
      return;
    }
    if (you.stack <= 0) {
      add('gold', '🪙 다시 사기', function () { openHoldemBuyin('rebuy'); });
      add('', '🚪 일어나기', function () { standHoldem(); });
      note('칩을 모두 잃었어요 · 다시 사면 다음 판부터 함께할 수 있어요.');
      return;
    }

    // 대기실 — 사람은 [✅ 준비], 봇은 늘 준비된 것으로 봐요
    const seated = H.seats.filter(Boolean);
    const humans = seated.filter(function (s) { return !s.bot; });
    const bots = seated.filter(function (s) { return s.bot; });
    const readyCount = seated.filter(function (s) { return s.ready && s.stack > 0; }).length;
    const iAmReady = !!you.ready;

    if (iAmReady) add('fold', '↩ 준비 취소', function () { net.send({ t: 'holdem_ready', ready: false }); });
    else add('ok', '✅ 준비', function () { net.send({ t: 'holdem_ready', ready: true }); });
    // AI 봇은 사람이 혼자 앉아 있을 때만 부르게 합니다 (AI끼리 게임 방지)
    if (humans.length <= 1) {
      if (bots.length) add('gold', '▶ 시작', function () { net.send({ t: 'holdem_start' }); });
      add('', '🤖 봇 +1', function () { net.send({ t: 'holdem_bots', n: 1 }); });
      if (bots.length) add('', '🤖 봇 빼기', function () { net.send({ t: 'holdem_bots', n: -1 }); });
    }
    add('', '🚪 일어나기', function () { standHoldem(); });

    if (H.startAt > 0) {
      note('전원 준비 완료! 곧 첫 카드를 돌려요…');
    } else if (you.waiting) {
      note('이번 판은 관전하고 다음 판부터 함께해요 · [✅ 준비]를 눌러 두세요.');
    } else if (humans.length <= 1 && !bots.length) {
      note('다른 사람을 기다리는 중이에요 · 친구가 앉거나 [🤖 봇 +1]로 AI와 시작할 수 있어요.');
    } else if (humans.length <= 1) {
      note('AI 봇 ' + bots.length + '명이 기다리고 있어요 · [✅ 준비] 또는 [▶ 시작]을 누르면 바로 시작해요.');
    } else {
      const humansReady = humans.filter(function (s) { return s.ready || s.stack <= 0; }).length;
      note('앉은 사람 ' + humans.length + '명 중 ' + humansReady + '명 준비 · 전원 준비하면 ' + readyCount + '명이 함께 시작해요.');
    }
  }

  function holdemTick() {
    if (!inHoldemRoom() || !H.on) return;
    // 가끔 서버에 상태를 다시 물어 테이블과 화면이 어긋나지 않게 합니다
    if (S.connected && Date.now() - (H.syncAt || 0) > 12000) {
      H.syncAt = Date.now();
      net.send({ t: 'holdem_sync' });
    }
    if (!(H.phase === 'playing' && H.deadline > 0)) { dom.hdTimer.hidden = true; return; }
    const now = Date.now();
    if (now - H.tickAt < 180) return;
    H.tickAt = now;
    const left = Math.max(0, H.deadline - now);
    dom.hdTimer.textContent = Math.ceil(left / 1000) + '초';
    dom.hdTimer.classList.toggle('urgent', left <= 5000);
  }

  /* ---------- 앉기·일어나기·무료 칩 ---------- */

  function standHoldem() {
    net.send({ t: 'holdem_stand' });
  }

  // 앉기 요청이 아직 서버 답을 기다리는 중인지 (연타로 코인이 여러 번 빠지는 일을 막음)
  function sitPending() {
    return !!(H.sitAt && Date.now() - H.sitAt < 9000);
  }

  function clearSitPending() {
    H.sitAt = 0;
    if (H.sitTimer) { clearTimeout(H.sitTimer); H.sitTimer = null; }
  }

  // 앉을 때 지갑 → 테이블 칩으로 옮기는 차감은 자리당 딱 한 번만.
  function chargeHoldemSeat(buyin, stack) {
    if (H.seatCharged) return false;
    const pay = Math.max(0, Math.round(Number(buyin) || 0));
    if (!pay) return false;
    H.seatCharged = true;
    addCoins(-pay);
    S.holdemStack = Math.max(0, Math.floor(Number(stack) || pay));
    updateWallet();
    persist();
    return true;
  }

  // 펍을 나갈 때 — enterScene이 칩을 정산하고 자리를 정리합니다
  function leaveHoldem() {
    leaveScene();
  }

  function openHoldemBuyin(mode) {
    H.buyMode = mode === 'rebuy' ? 'rebuy' : 'sit';
    if (!dom.holdemBuyinModal) return;
    dom.holdemBuyinModal.hidden = false;
    renderHoldemBuyin();
  }

  function closeHoldemBuyin() {
    if (dom.holdemBuyinModal) dom.holdemBuyinModal.hidden = true;
  }

  function renderHoldemBuyin() {
    if (!dom.hdBuyinList) return;
    const rebuy = H.buyMode === 'rebuy';
    const title = document.getElementById('hdBuyinTitle');
    if (title) title.textContent = rebuy ? '🪙 칩 다시 사기' : '🪑 테이블에 앉기';
    dom.hdBuyinCoins.textContent = '🪙 ' + S.coins;
    dom.hdBuyinList.innerHTML = '';
    HD_BUYINS.forEach(function (amt) {
      const row = document.createElement('div');
      row.className = 'shop-row';
      const icon = document.createElement('div');
      icon.className = 'icon-wrap emoji';
      icon.textContent = '🪙';
      const info = document.createElement('div');
      info.className = 'info';
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = amt + '코인' + (amt === 500 ? ' (기본)' : '');
      const meta = document.createElement('div');
      meta.className = 'meta';
      const desc = document.createElement('span');
      desc.className = 'desc';
      desc.textContent = '블라인드 ' + Math.floor(amt / 20) + '번 · ' + (amt === 200 ? '짧게 한 판' : amt === 500 ? '무난하게 여러 판' : '오래 즐기기');
      meta.appendChild(desc);
      info.appendChild(name);
      info.appendChild(meta);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mini primary-mini';
      btn.textContent = rebuy ? '다시 사기' : '앉기';
      btn.disabled = S.coins < amt || (!rebuy && sitPending());
      btn.addEventListener('click', function () {
        if (S.coins < amt) { toast('코인이 모자라요 · 무료 칩을 받아 보세요'); return; }
        if (rebuy) {
          if (!net.send({ t: 'holdem_rebuy', buyin: amt })) toast('연결이 끊겼어요 · 잠시 뒤 다시 시도해 주세요');
          closeHoldemBuyin();
          return;
        }
        // 코인은 서버가 자리를 확정해 holdem_seated를 보낸 뒤에 한 번만 차감합니다.
        // (연결이 끊긴 채로 누르거나 연타해도 지갑에서 코인이 빠지지 않습니다)
        if (sitPending()) { toast('자리를 확인하는 중이에요 · 잠시만 기다려 주세요'); return; }
        if (!S.connected) {
          toast('아직 연결 중이에요 · 잠시 뒤 다시 앉아 주세요');
          closeHoldemBuyin();
          return;
        }
        H.sitAt = Date.now();
        H.seatCharged = false;   // 새 앉기 시도 — 확정될 때 한 번만 차감
        const ok = net.send({ t: 'holdem_sit', buyin: amt });
        if (!ok) {
          clearSitPending();
          toast('연결이 끊겼어요 · 잠시 뒤 다시 시도해 주세요');
          closeHoldemBuyin();
          return;
        }
        if (H.sitTimer) clearTimeout(H.sitTimer);
        H.sitTimer = setTimeout(function () {
          H.sitTimer = null;
          H.sitAt = 0;
          const seated = !!(H.you && H.you.seated);
          if (!seated) toast('자리를 잡지 못했어요 · 연결을 확인한 뒤 다시 앉아 주세요');
        }, 9000);
        closeHoldemBuyin();
      });
      row.appendChild(icon);
      row.appendChild(info);
      row.appendChild(btn);
      dom.hdBuyinList.appendChild(row);
    });

    // 무료 칩 — 코인이 적을 때 하루 한 번
    const canFree = S.coins < 200 && S.freeChipDay !== dayNumber();
    dom.hdFreeChipNote.hidden = !canFree;
    dom.hdFreeChipNote.innerHTML = '';
    if (canFree) {
      const span = document.createElement('span');
      span.textContent = '🪙 코인이 모자라네요 · 오늘의 무료 칩 ' + HD_FREE_CHIP + '코인을 받을까요? ';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mini primary-mini';
      b.textContent = '무료 칩 받기';
      b.addEventListener('click', function () {
        S.freeChipDay = dayNumber();
        addCoins(HD_FREE_CHIP);
        updateWallet();
        persist();
        toast('🪙 오늘의 무료 칩 ' + HD_FREE_CHIP + '코인을 받았어요');
        sfx.fanfare();
        renderHoldemBuyin();
      });
      dom.hdFreeChipNote.appendChild(span);
      dom.hdFreeChipNote.appendChild(b);
    }
  }

  function openHoldemRules() {
    if (!dom.holdemRulesModal) return;
    dom.holdemRulesModal.hidden = false;
  }

  function closeHoldemRules() {
    if (dom.holdemRulesModal) dom.holdemRulesModal.hidden = true;
  }

  if (dom.hdRules) dom.hdRules.addEventListener('click', function (e) { e.stopPropagation(); openHoldemRules(); });
  if (dom.hdRulesClose) dom.hdRulesClose.addEventListener('click', closeHoldemRules);
  if (dom.hdRulesOk) dom.hdRulesOk.addEventListener('click', closeHoldemRules);
  if (dom.holdemRulesModal) dom.holdemRulesModal.addEventListener('click', function (e) { if (e.target === dom.holdemRulesModal) closeHoldemRules(); });
  if (dom.hdBuyinClose) dom.hdBuyinClose.addEventListener('click', closeHoldemBuyin);
  if (dom.holdemBuyinModal) dom.holdemBuyinModal.addEventListener('click', function (e) { if (e.target === dom.holdemBuyinModal) closeHoldemBuyin(); });
  if (dom.hdFoldBtn) dom.hdFoldBtn.addEventListener('click', function () {
    // 접으면 조이스틱·행동 버튼이 보여 펍 안을 자유롭게 걸어다닐 수 있습니다
    setHoldemFolded(!H.folded);
    renderHoldem();
  });
  if (dom.hdOpen) dom.hdOpen.addEventListener('click', function (e) {
    e.stopPropagation();
    openHoldemPanel();
  });
  if (dom.hdRaiseRange) {
    const sync = function () {
      const v = Number(dom.hdRaiseRange.value) || 0;
      H.raiseTo = v;
      dom.hdRaiseVal.textContent = hdFmt(v);
    };
    dom.hdRaiseRange.addEventListener('input', sync);
    dom.hdRaiseRange.addEventListener('change', sync);
  }
  if (dom.hdRaiseMinus) dom.hdRaiseMinus.addEventListener('click', function () {
    dom.hdRaiseRange.value = String(Math.max(Number(dom.hdRaiseRange.min), Number(dom.hdRaiseRange.value) - 10));
    dom.hdRaiseRange.dispatchEvent(new Event('change'));
  });
  if (dom.hdRaisePlus) dom.hdRaisePlus.addEventListener('click', function () {
    dom.hdRaiseRange.value = String(Math.min(Number(dom.hdRaiseRange.max), Number(dom.hdRaiseRange.value) + 10));
    dom.hdRaiseRange.dispatchEvent(new Event('change'));
  });

  /* ------------------------------------------------------------------ 🏃 바통터치 술래잡기 */
  // 야외(outside) 마을이 무대. 서버가 모집(lobby) → 5초 카운트다운 → 90초 본 경기를 진행하고,
  // 이 화면은 같은 장면의 상태를 그대로 그립니다. 참가 동의(participants)한 사람들끼리만 놀고,
  // 구경하는 사람은 평소처럼 걷고 캐서·낚시를 계속합니다. 90초가 끝나면 도망자 승리(코인 보상 없음).
  const TAG_PLAY_MS = 90 * 1000;
  const TAG_SPEED_MUL = 1.15;          // 술래는 기본 이동속도의 1.15배
  const TAG_CATCH_BTN = 34;            // 이 안에 도망자가 있으면 [✋ 잡기!] 버튼이 떠요 (자동 터치는 서버 26px)
  const TAG_GOAL = 10;                 // 90초까지 마친 10판이면 한정 모자
  const TAG_REWARD_HAT = 'backcap';    // 🧢 뒤로 쓴 노란 캡모자

  const T = {
    on: false,
    phase: 'idle',            // idle | lobby | countdown | playing
    gameId: '',
    hostId: '', hostNick: '',
    participants: [],         // [{ id, nickname }]
    taggerId: '', taggerNick: '',
    deadline: 0,              // 이 기기 시계 기준 카운트다운·경기 종료 시각
    immuneUntil: {},          // id -> 이 기기 시계 기준 무적 종료 시각
    result: null
  };
  let tagUiKey = '';
  let tagBannerTimer = null;
  let tagResultTimer = null;

  function tagFmt(ms) {
    const left = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(left / 60), s = left % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function tagIdIsParticipant(id) {
    return !!(id && T.participants.some(function (p) { return p.id === id; }));
  }
  function tagIAmParticipant() {
    return !!(S.selfId && tagIdIsParticipant(S.selfId));
  }
  function tagIAmTagger() {
    return !!(S.selfId && T.taggerId === S.selfId);
  }
  // 🏃 술래잡기 참가 중(카운트다운·경기)에는 야외 건물 문으로 들어갈 수 없습니다
  function tagBuildingLocked() {
    return !!(T.on && (T.phase === 'countdown' || T.phase === 'playing') && tagIAmParticipant() && sceneId === 'outside');
  }
  // 🗺️ 미니맵에 찍을 술래잡기 참가자 점 — 같은 야외에 있는 사람만 (나는 따로 '나' 마커)
  function tagMapDots() {
    const out = [];
    if (!(T.on && (T.phase === 'countdown' || T.phase === 'playing') && tagIAmParticipant())) return out;
    const parts = Array.isArray(T.participants) ? T.participants : [];
    for (let i = 0; i < parts.length; i++) {
      const pt = parts[i];
      if (!pt || !pt.id || pt.id === S.selfId) continue;
      const p = players.get(pt.id);
      if (!p || p.scene !== 'outside') continue;
      out.push({
        id: pt.id,
        nick: pt.nickname || p.nickname || '이웃',
        x: p.x / TILE,
        y: p.y / TILE,
        tagger: pt.id === T.taggerId
      });
    }
    return out;
  }
  function tagImmuneLeft(id) {
    return id ? Math.max(0, (T.immuneUntil[id] || 0) - Date.now()) : 0;
  }
  function tagPlaying() {
    return T.on && T.phase === 'playing';
  }
  // 카운트다운 동안 술래는 제자리에 대기 (서버도 이동 메시지를 받지 않습니다)
  function tagSelfLocked() {
    return !!(T.on && T.phase === 'countdown' && tagIAmTagger());
  }
  function tagSelfSpeedMul() {
    return (tagPlaying() && tagIAmTagger()) ? TAG_SPEED_MUL : 1;
  }
  function tagParticipantNick(id) {
    const p = T.participants.filter(function (x) { return x.id === id; })[0];
    return p ? (p.nickname || '이웃') : '';
  }

  function tagApplyState(msg) {
    if (!msg || !msg.phase || msg.phase === 'idle') {
      T.on = false; T.phase = 'idle'; T.gameId = '';
      T.hostId = ''; T.hostNick = ''; T.participants = [];
      T.taggerId = ''; T.taggerNick = ''; T.deadline = 0; T.immuneUntil = {};
      tagRender();
      sfx.bgmTag();   // 🏃 경기가 끝났으면 마을 BGM으로 돌아옵니다
      return;
    }
    const prevPhase = T.phase;
    T.on = true;
    T.phase = msg.phase;
    T.gameId = msg.gameId || '';
    T.hostId = msg.hostId || '';
    T.hostNick = msg.hostNick || '이웃';
    T.participants = Array.isArray(msg.participants) ? msg.participants.map(function (p) {
      return { id: p.id || '', nickname: p.nickname || '이웃' };
    }) : [];
    T.taggerId = msg.taggerId || '';
    T.taggerNick = msg.taggerNick || '';
    const now = Date.now();
    if (T.phase === 'countdown') T.deadline = now + (Number(msg.countdownLeftMs) || 0);
    else if (T.phase === 'playing') T.deadline = now + (Number(msg.playLeftMs) || 0);
    else T.deadline = 0;
    T.immuneUntil = {};
    if (msg.immune && typeof msg.immune === 'object') {
      Object.keys(msg.immune).forEach(function (id) {
        const left = Number(msg.immune[id]) || 0;
        if (left > 0) T.immuneUntil[id] = now + left;
      });
    }
    if (T.phase === 'countdown' && prevPhase !== 'countdown' && tagIAmParticipant()) {
      tagShowBanner('🏃 술래잡기 시작! 5초 뒤 ' + (T.taggerNick || '?') + '님이 술래로 출발해요', 2500);
    }
    tagRender();
    sfx.bgmTag();   // 🏃 참가자가 되면 추격전 BGM으로
  }

  function tagApplyGo(msg) {
    if (!T.on) return;
    T.phase = 'playing';
    T.gameId = msg.gameId || T.gameId;
    T.taggerId = msg.taggerId || T.taggerId;
    T.taggerNick = msg.taggerNick || T.taggerNick;
    const ms = (msg.endsInMs !== undefined && msg.endsInMs !== null) ? Number(msg.endsInMs) : Number(msg.playMs || TAG_PLAY_MS);
    T.deadline = Date.now() + Math.max(0, ms || TAG_PLAY_MS);
    T.immuneUntil = {};
    if (tagIAmParticipant()) {
      tagShowBanner('👹 ' + (T.taggerNick || '?') + '님이 술래! 90초 동안 도망쳐요!', 2500);
      sfx.join();
    }
    tagRender();
    sfx.bgmTag();
  }

  function tagApplyTouch(msg) {
    if (!T.on) return;
    T.taggerId = msg.toId || T.taggerId;
    T.taggerNick = msg.toNick || T.taggerNick || '';
    if (msg.immuneId) T.immuneUntil[msg.immuneId] = Date.now() + (Number(msg.immuneMs) || 3000);
    if (msg.toId) delete T.immuneUntil[msg.toId];
    if (typeof msg.leftMs === 'number' && T.phase === 'playing') T.deadline = Date.now() + Math.max(0, msg.leftMs);
    if (!tagIAmParticipant()) return;   // 구경하는 사람은 방해되지 않도록
    const text = '🏃 ' + (msg.fromNick || '이웃') + '님이 ' + (msg.toNick || '이웃') + '님을 잡았어요! 👹 새 술래: ' + (msg.toNick || '이웃');
    tagShowBanner(text, 2600);
    if (msg.toId === S.selfId) {
      self.bubble = { text: '👹 내가 술래!', until: performance.now() + 2200 };
      sfx.join();
    } else if (msg.fromId === S.selfId) {
      self.bubble = { text: '🏃 바통터치!', until: performance.now() + 2200 };
      sfx.pickup();
    } else {
      sfx.chat();
    }
    tagRender();
  }

  // 90초 정상 종료까지 참가한 판 수 +1. 10판째에 한정 모자를 자동으로 받습니다.
  function tagCountCompleted() {
    S.tagPlays = Math.min(99999, (S.tagPlays || 0) + 1);
    // 🏷️ 바통터치 술래잡기 한 판도 게임 기록에 함께 쌓입니다
    bumpTitleCount('game', 1);
    let gave = false;
    if (S.tagPlays >= TAG_GOAL && !S.hats.has(TAG_REWARD_HAT) && HAT_BY_ID[TAG_REWARD_HAT]) {
      S.hats.add(TAG_REWARD_HAT);
      gave = true;
    }
    persist();
    renderHatListIfOpen();
    return gave;
  }

  function tagApplyEnd(msg) {
    const myId = S.selfId;
    const parts = Array.isArray(msg.participants) ? msg.participants : [];
    const wasPart = !!(myId && parts.some(function (p) { return p.id === myId; }));
    const reason = msg.reason || 'time';
    T.on = false; T.phase = 'idle'; T.gameId = '';
    T.hostId = ''; T.hostNick = ''; T.participants = [];
    T.taggerId = ''; T.taggerNick = ''; T.deadline = 0; T.immuneUntil = {};
    T.result = {
      reason: reason,
      message: msg.message || '술래잡기 종료',
      lastTaggerNick: msg.lastTaggerNick || '',
      winners: Array.isArray(msg.winners) ? msg.winners : [],
      wasPart: wasPart
    };
    if (!wasPart) { tagRender(); sfx.bgmTag(); return; }   // 구경하던 사람은 조용히 지나갑니다
    let gave = false;
    if (reason === 'time') gave = tagCountCompleted();
    tagShowResult(T.result, gave);
    if (reason === 'time') sfx.fanfare();
    if (gave) {
      setTimeout(function () {
        toast('🎉 술래잡기 10판 완료! 한정 \'🧢 뒤로 쓴 노란 캡모자\'를 받았어요!');
        sfx.fanfare();
        burst(self.x, self.y - 30, '#ffe06a', 26);
      }, 2600);
    }
    tagRender();
    sfx.bgmTag();   // 🏃 경기 종료 — 추격전 BGM을 닫고 마을 BGM으로
  }

  function tagShowBanner(text, ms) {
    if (!dom.tagBanner) return;
    dom.tagBanner.textContent = text;
    dom.tagBanner.hidden = false;
    dom.tagBanner.classList.remove('show');
    void dom.tagBanner.offsetWidth;
    dom.tagBanner.classList.add('show');
    clearTimeout(tagBannerTimer);
    tagBannerTimer = setTimeout(function () {
      dom.tagBanner.classList.remove('show');
      setTimeout(function () { if (!dom.tagBanner.classList.contains('show')) dom.tagBanner.hidden = true; }, 260);
    }, ms || 2400);
  }

  function tagShowResult(res, gave) {
    if (!dom.tagResult) return;
    if (res.reason === 'time') {
      dom.tgResultTitle.textContent = '🏁 도망자 승리!';
      const names = res.winners.map(function (w) { return w.nickname; }).join(', ');
      dom.tgResultSub.textContent = '마지막 술래: ' + (res.lastTaggerNick || '?') + (names ? ' · 도망자: ' + names : '');
      const owned = S.hats.has(TAG_REWARD_HAT);
      dom.tgResultPlays.textContent = '술래잡기 누적 ' + S.tagPlays + '/' + TAG_GOAL + '판' +
        (owned ? (gave ? ' · 🎉 한정 🧢 뒤로 쓴 노란 캡모자 획득!' : ' · 한정 🧢 모자 획득 완료')
          : ' · ' + Math.max(0, TAG_GOAL - S.tagPlays) + '판 더 하면 한정 🧢 뒤로 쓴 노란 캡모자!');
      dom.tgResultPlays.hidden = false;
    } else {
      dom.tgResultTitle.textContent = '🏁 술래잡기 종료';
      dom.tgResultSub.textContent = res.message;
      dom.tgResultPlays.hidden = true;
      dom.tgResultPlays.textContent = '';
    }
    dom.tagResult.hidden = false;
    dom.tagResult.classList.remove('show');
    void dom.tagResult.offsetWidth;
    dom.tagResult.classList.add('show');
    clearTimeout(tagResultTimer);
    tagResultTimer = setTimeout(function () {
      dom.tagResult.classList.remove('show');
      setTimeout(function () { if (!dom.tagResult.classList.contains('show')) dom.tagResult.hidden = true; }, 260);
    }, res.reason === 'time' ? 8500 : 4500);
  }

  function tagSyncChatTop() {
    const app = document.getElementById('app');
    if (!app || !app.classList.contains('tag-ui-on')) {
      document.documentElement.style.setProperty('--tag-h', '0px');
      return;
    }
    let h = 0;
    if (dom.tagLobby && !dom.tagLobby.hidden) h = Math.max(h, dom.tagLobby.offsetHeight);
    if (dom.tagHud && !dom.tagHud.hidden) h = Math.max(h, dom.tagHud.offsetHeight);
    document.documentElement.style.setProperty('--tag-h', Math.ceil(h) + 'px');
  }

  function tagUpdateHud() {
    const now = Date.now();
    const left = Math.max(0, T.deadline - now);
    const iAmPart = tagIAmParticipant();
    const iAmTagger = tagIAmTagger();
    if (dom.tgTagger) dom.tgTagger.textContent = '👹 술래: ' + (T.taggerNick || '—');
    if (dom.tgTimer) {
      dom.tgTimer.textContent = (T.phase === 'countdown' ? '⏳ ' : '⏱️ ') + tagFmt(left);
      dom.tgTimer.classList.toggle('urgent', T.phase === 'playing' && left <= 10000);
    }
    if (dom.tgRole) {
      let role = '';
      if (!iAmPart) role = '👀 구경 중';
      else if (iAmTagger && T.phase === 'countdown') role = '👹 당신이 술래! 5초 동안 기다려요';
      else if (iAmTagger) {
        role = tagNearCatch()
          ? '👹 술래! [✋ 잡기!]를 누르거나 닿으면 바통터치'
          : '👹 당신이 술래! 도망자를 잡아요';
      } else if (T.phase === 'countdown') {
        role = '😱 도망자! 흩어질 준비!';
      } else {
        const im = tagImmuneLeft(S.selfId);
        role = im > 0 ? '😱 도망자 · 🛡️ 무적 ' + Math.ceil(im / 1000) + '초' : '😱 도망자! 술래에게서 도망쳐요';
      }
      dom.tgRole.textContent = role;
    }
    if (dom.tgQuit) dom.tgQuit.hidden = !iAmPart;
    if (dom.tagCount) {
      if (T.phase === 'countdown' && iAmPart) {
        const n = Math.max(1, Math.ceil(left / 1000));
        dom.tagCount.hidden = false;
        if (dom.tgCountNum) dom.tgCountNum.textContent = String(n);
        if (dom.tgCountSub) dom.tgCountSub.textContent = iAmTagger ? '👹 술래는 잠시 기다려요!' : '도망갈 준비!';
      } else {
        dom.tagCount.hidden = true;
      }
    }
    tagSyncChatTop();
  }

  function tagRender() {
    const outside = S.joined && sceneId === 'outside';
    const app = document.getElementById('app');
    const lobbyOn = !!(outside && T.on && T.phase === 'lobby');
    const hudOn = !!(outside && T.on && tagIAmParticipant() && (T.phase === 'countdown' || T.phase === 'playing'));
    if (dom.btnTag) dom.btnTag.hidden = !outside;
    if (dom.tagLobby) {
      dom.tagLobby.hidden = !lobbyOn;
      if (lobbyOn) {
        const n = T.participants.length;
        const host = T.hostNick || tagParticipantNick(T.hostId) || '이웃';
        dom.tgLobbyText.textContent = '🏃 ' + host + '님이 술래잡기 모집 중 (현재 ' + n + '명)';
        const iAmHost = !!(S.selfId && T.hostId === S.selfId);
        const joined = tagIAmParticipant();
        if (dom.tgJoin) dom.tgJoin.hidden = joined;
        if (dom.tgLeave) dom.tgLeave.hidden = !joined || iAmHost;
        if (dom.tgStart) {
          dom.tgStart.hidden = !iAmHost;
          dom.tgStart.disabled = n < 2;
          dom.tgStart.classList.toggle('wait', n < 2);
        }
        if (dom.tgCancel) dom.tgCancel.hidden = !iAmHost;
      }
    }
    if (dom.tagHud) dom.tagHud.hidden = !hudOn;
    if (dom.tagCount && !hudOn) dom.tagCount.hidden = true;
    if (hudOn) tagUpdateHud();
    if (app) app.classList.toggle('tag-ui-on', lobbyOn || hudOn);
    tagSyncChatTop();
  }

  // 프레임마다 — 버튼 표시와 초 단위 타이머 갱신
  function tagTick() {
    const outside = S.joined && sceneId === 'outside';
    if (dom.btnTag) dom.btnTag.hidden = !outside;
    if (!outside) {
      if (dom.tagLobby && !dom.tagLobby.hidden) dom.tagLobby.hidden = true;
      if (dom.tagHud && !dom.tagHud.hidden) dom.tagHud.hidden = true;
      if (dom.tagCount && !dom.tagCount.hidden) dom.tagCount.hidden = true;
      const app = document.getElementById('app');
      if (app) app.classList.remove('tag-ui-on');
      tagUiKey = '';
      return;
    }
    const now = Date.now();
    if (T.on && T.phase === 'lobby') {
      const key = 'L|' + T.hostId + '|' + T.participants.map(function (p) { return p.id; }).join(',') + '|' + (tagIAmParticipant() ? 1 : 0);
      if (key !== tagUiKey) { tagUiKey = key; tagRender(); }
    } else if (T.on && tagIAmParticipant() && (T.phase === 'countdown' || T.phase === 'playing')) {
      const left = Math.max(0, T.deadline - now);
      const im = Math.ceil(tagImmuneLeft(S.selfId) / 1000);
      const near = tagIAmTagger() ? (tagNearCatch() ? 1 : 0) : 0;
      const key = 'G|' + T.phase + '|' + T.taggerId + '|' + Math.ceil(left / 1000) + '|' + im + '|' + near;
      if (key !== tagUiKey) { tagUiKey = key; tagRender(); }
    } else {
      if (dom.tagLobby && !dom.tagLobby.hidden) dom.tagLobby.hidden = true;
      if (dom.tagHud && !dom.tagHud.hidden) dom.tagHud.hidden = true;
      if (dom.tagCount && !dom.tagCount.hidden) dom.tagCount.hidden = true;
      const app = document.getElementById('app');
      if (app) app.classList.remove('tag-ui-on');
      tagUiKey = '';
    }
  }

  // 술래가 [✋ 잡기!]를 누르면 잡히는 참가자 도망자 (34px 안, 무적 아닌 사람)
  function tagNearCatch() {
    if (!tagPlaying() || !tagIAmTagger()) return null;
    let best = null, bestD = TAG_CATCH_BTN + 0.01;
    players.forEach(function (p) {
      if (p.scene !== sceneId) return;
      if (!tagIdIsParticipant(p.id)) return;
      if (tagImmuneLeft(p.id) > 0) return;
      const d = Math.hypot(p.x - self.x, p.y - self.y);
      if (d <= bestD) { bestD = d; best = p; }
    });
    return best;
  }

  function tagDoCatch() {
    if (!tagPlaying() || !tagIAmTagger()) return;
    const target = tagNearCatch();
    if (!target) return;
    net.send({ t: 'tag_catch' });
  }

  if (dom.btnTag) dom.btnTag.addEventListener('click', function () {
    if (!S.joined) return;
    if (sceneId !== 'outside') { toast('야외에서만 술래잡기를 할 수 있어요'); return; }
    if (T.on && T.phase === 'lobby') {
      if (tagIAmParticipant()) {
        if (S.selfId && T.hostId === S.selfId) toast('🏃 모집 중이에요 · 배너의 [▶️ 시작하기]를 눌러 주세요');
        else toast('🏃 이미 참가 중이에요 · 배너의 [참가 취소]로 빠질 수 있어요');
      } else {
        net.send({ t: 'tag_join' });
      }
      return;
    }
    if (T.on && (T.phase === 'countdown' || T.phase === 'playing')) {
      toast('🏃 술래잡기가 진행 중이에요 · 이번 판이 끝나면 다시 모집할 수 있어요');
      return;
    }
    if (!net.send({ t: 'tag_lobby' })) toast('연결이 끊겼어요 · 잠시 뒤 다시 시도해 주세요');
  });
  if (dom.tgJoin) dom.tgJoin.addEventListener('click', function () { net.send({ t: 'tag_join' }); });
  if (dom.tgLeave) dom.tgLeave.addEventListener('click', function () { net.send({ t: 'tag_leave' }); });
  if (dom.tgStart) dom.tgStart.addEventListener('click', function () {
    if (T.participants.length < 2) { toast('참가자가 2명 이상 모여야 시작할 수 있어요'); return; }
    net.send({ t: 'tag_start' });
  });
  if (dom.tgCancel) dom.tgCancel.addEventListener('click', function () { net.send({ t: 'tag_cancel' }); });
  if (dom.tgQuit) dom.tgQuit.addEventListener('click', function () { net.send({ t: 'tag_quit' }); });

  /* ------------------------------------------------------------------ 네트워크 */
  const net = (function () {
    let ws = null;
    let reconnectTimer = null;
    let downTimer = null;
    let leaving = false;
    let hasState = false;

    function url() {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      return proto + '//' + location.host + '/ws';
    }

    function isPreview() {
      return location.protocol === 'file:' || !location.host;
    }

    function setConn(state, text) {
      dom.conn.className = 'chip live ' + state;
      dom.connText.textContent = text;
      dom.conn.title = text;
    }

    function connLabel(n) {
      const narrow = window.matchMedia('(max-width: 820px)').matches;
      return narrow ? n + '명' : n + '명 접속';
    }

    // 서버가 있는지 먼저 물어보고, 없으면 조용히 혼자 모드로 갑니다
    function hasServer() {
      if (typeof fetch !== 'function') return Promise.resolve(false);
      return fetch('/health', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { return !!(j && j.ok); })
        .catch(function () { return false; });
    }

    function connect() {
      if (S.superseded) return;   // 다른 곳에서 접속한 창은 스스로 다시 붙지 않습니다 (새로고침하면 풀립니다)
      if (ws || S.connected || S.connecting) return;
      if (isPreview()) { goOffline('미리보기'); return; }
      S.connecting = true;
      setConn('wait', '연결 중…');
      hasServer().then(function (ok) {
        if (!ok) { S.connecting = false; goOffline(); return; }
        openSocket();
      });
    }

    function openSocket() {
      let socket;
      try {
        socket = new WebSocket(url());
      } catch (e) { S.connecting = false; goOffline(); return; }
      ws = socket;

      downTimer = setTimeout(function () {
        if (socket.readyState === 0) {
          try { socket.close(); } catch (e) {}
        }
      }, 7000);

      socket.onopen = function () {
        clearTimeout(downTimer);
        S.connecting = false;
        S.tries = 0;
        S.offline = false;
        S.connected = true;
        setConn('ok', '연결됨');
        const joinMsg = { t: 'join', nickname: S.nickname, avatar: S.avatar, hair: S.hair, hairColor: S.hairColor, hat: S.hat, outfit: S.outfit, title: S.title, scene: sceneId, prevNicks: S.nickHistory, cid: CLIENT_ID, pet: syncSelfPet() };
        if (hasState) {
          joinMsg.rejoin = true;
          joinMsg.x = Math.round(self.x * 10) / 10;
          joinMsg.y = Math.round(self.y * 10) / 10;
          joinMsg.dir = self.dir;
        }
        send(joinMsg);
        // 요리를 먹은 반짝이가 아직 남아 있으면 새로 접속한 마을에도 알립니다
        const sparkle = sparkleLeftMs();
        if (sparkle > 0) send({ t: 'sparkle', leftMs: sparkle });
      };

      socket.onmessage = function (ev) {
        let msg;
        try { msg = JSON.parse(ev.data); } catch (e) { return; }
        handle(msg);
      };

      socket.onerror = function () { /* onclose가 이어서 처리합니다 */ };

      socket.onclose = function (ev) {
        clearTimeout(downTimer);
        const wasConnected = S.connected;
        S.connected = false;
        S.connecting = false;
        ws = null;
        players.clear();
        // 창을 닫거나 다른 화면으로 갈 때 스스로 닫은 연결
        if (leaving) return;
        // 4000: 같은 사람이 다른 곳(새로고침·새 탭)에서 다시 들어와 이 연결을 비켜 준 경우
        if (ev && ev.code === 4000) {
          S.superseded = true;
          S.playerCount = 1;
          setConn('off', '다른 창에서 접속 중');
          appendChat({ system: true, text: '다른 곳에서 다시 접속해서 이 창은 잠시 멈췄어요. 여기서 이어 하려면 새로고침해 주세요.' });
          toast('다른 곳에서 접속해서 이 창은 멈췄어요 · 새로고침하면 다시 들어와요');
          return;
        }
        if (wasConnected) setConn('wait', '다시 연결 중…');
        scheduleReconnect();
      };
    }

    // 창을 닫거나 앱이 백그라운드로 갈 때: 서버에 남은 내 연결을 바로 정리합니다
    function leave() {
      leaving = true;
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
      if (ws) {
        const sock = ws;
        ws = null;
        try { sock.close(1000, 'bye'); } catch (e) { /* 이미 닫혔으면 그냥 둡니다 */ }
      }
      S.connected = false;
      S.connecting = false;
    }

    // 뒤로 가기 등으로 페이지가 되살아났을 때 다시 붙습니다 (pagehide에서 끊어 둔 연결)
    function resume() {
      if (!leaving) return;
      leaving = false;
      S.tries = 0;
      connect();
    }

    function scheduleReconnect() {
      if (leaving) return;
      if (reconnectTimer) return;
      if (S.tries >= 4) { goOffline(); return; }
      const delay = Math.min(8000, 700 * Math.pow(1.9, S.tries));
      S.tries++;
      setConn(S.tries > 1 ? 'off' : 'wait', S.tries > 1 ? '혼자 둘러보는 중' : '다시 연결 중…');
      reconnectTimer = setTimeout(function () {
        reconnectTimer = null;
        connect();
      }, delay);
    }

    function goOffline(reason) {
      S.offline = true;
      S.connected = false;
      S.connecting = false;
      S.playerCount = 1;
      players.clear();
      setConn('off', reason === '미리보기' ? '미리보기 모드' : '혼자 둘러보는 중');
      updateBag();
    }

    function send(obj) {
      if (S.connected && ws && ws.readyState === 1) {
        try { ws.send(JSON.stringify(obj)); return true; } catch (e) { return false; }
      }
      return false;
    }

    function handle(msg) {
      if (!msg || !msg.t) return;
      switch (msg.t) {
        case 'state': {
          S.selfId = msg.you && msg.you.id ? msg.you.id : S.selfId;
          if (msg.you) {
            if (typeof msg.you.nickname === 'string' && msg.you.nickname) self.nickname = msg.you.nickname;
            if (typeof msg.you.avatar === 'number') self.avatar = msg.you.avatar;
            if (typeof msg.you.hair === 'string') self.hair = HAIR_STYLE_BY_ID[msg.you.hair] ? msg.you.hair : S.hair;
            if (typeof msg.you.hairColor === 'string') self.hairColor = HAIR_COLOR_BY_ID[msg.you.hairColor] ? msg.you.hairColor : S.hairColor;
            if (typeof msg.you.hat === 'string') {
              // 서버가 확인해 준 내 모자 (내가 낀 것과 같아야 정상)
              self.hat = HAT_BY_ID[msg.you.hat] ? msg.you.hat : S.hat;
            }
            if (typeof msg.you.outfit === 'string') {
              // 서버가 확인해 준 내 의상
              self.outfit = OUTFIT_BY_ID[msg.you.outfit] ? msg.you.outfit : S.outfit;
            }
            // 🏷️ 서버가 확인해 준 내 칭호
            if (typeof msg.you.title === 'string') {
              self.title = TITLE_BY_ID[msg.you.title] ? msg.you.title : S.title;
            }
            // 서버가 더 오래 남은 반짝이를 알고 있으면 그쪽을 따릅니다 (다른 기기에서 먹은 경우)
            if (typeof msg.you.sparkleLeftMs === 'number' && msg.you.sparkleLeftMs > sparkleLeftMs()) {
              S.sparkleUntil = Date.now() + msg.you.sparkleLeftMs;
              self.sparkleUntil = S.sparkleUntil;
              persist();
            }
            if (!hasState) {
              if (typeof msg.you.scene === 'string' && SCENES[msg.you.scene] && msg.you.scene !== sceneId) {
                enterScene(msg.you.scene, { x: msg.you.x / TILE, y: msg.you.y / TILE }, { fade: false });
              }
              // 사람마다 살짝 다른 자리에 서도록 서버가 정해 준 자리를 따릅니다
              const sx = Number(msg.you.x), sy = Number(msg.you.y);
              if (isFinite(sx) && isFinite(sy) && canStand(sx, sy)) {
                self.x = sx;
                self.y = sy;
              }
            }
            hasState = true;
          }
          applyClaims(msg.houses);
          S.mailboxes = (msg.mailboxes && typeof msg.mailboxes === 'object') ? msg.mailboxes : {};
          if (msg.farm && typeof msg.farm === 'object') { S.farm = msg.farm; persist(); }
          // 🧱 집별 벽지·바닥재 — 서버가 진짜입니다
          if (msg.decor && typeof msg.decor === 'object') {
            S.decor = msg.decor;
            if (isHouseScene(sceneId)) applyDecorToScene();
            if (S.decorOpen) renderDecor();
          }
          // 🏡 집 업그레이드 단계 — 서버가 진짜입니다
          if (msg.levels && typeof msg.levels === 'object') {
            S.levels = msg.levels;
            persist();
            applyHouseLevels();
            if (isHouseScene(sceneId)) applyDecorToScene();
            renderWorkshopIfOpen();
          }
          if (msg.world && typeof msg.world === 'object') applyServerWorld(msg.world);
          if (S.mailOpen) renderMailbox();
          const localPlaced = S.placed;
          if (msg.furniture && typeof msg.furniture === 'object') {
            const incoming = {};
            Object.keys(msg.furniture).forEach(function (h) { incoming[h] = normalizePlaced(msg.furniture[h]); });
            S.placed = incoming;
            // 혼자 모드에서 꾸민 가구가 있으면 서버로 올려 줍니다
            const mine = myHouse();
            if (mine && placedFor(mine).length === 0 && Array.isArray(localPlaced[mine]) && localPlaced[mine].length) {
              S.placed[mine] = localPlaced[mine];
              sendFurniture(mine);
            }
            rebuildFurnSolid();
            persist();
          }
          players.clear();
          (msg.players || []).forEach(addPlayer);
          (msg.items || []).forEach(function (id) { hiddenItems.add(id); });
          S.playerCount = players.size + 1;
          setConn('ok', connLabel(S.playerCount));
          break;
        }
        case 'player_join': {
          const p = addPlayer(msg.player);
          if (p && p.scene === sceneId) {
            appendChat({ system: true, text: p.nickname + '님이 ' + placeName() + '에 들어왔어요' });
            sfx.join();
          }
          S.playerCount = Math.max(S.playerCount, players.size + 1);
          updateConnCount();
          break;
        }
        case 'player_leave': {
          const p = players.get(msg.id);
          if (p) {
            players.delete(msg.id);
            if (p.scene === sceneId) appendChat({ system: true, text: (msg.nickname || p.nickname) + '님이 ' + placeName() + '에서 나갔어요' });
            S.playerCount = players.size + 1;
            updateConnCount();
          }
          break;
        }
        case 'player_move': {
          const p = players.get(msg.id);
          if (p) {
            p.tx = msg.x; p.ty = msg.y;
            if (Math.hypot(p.tx - p.x, p.ty - p.y) > 90) { p.x = msg.x; p.y = msg.y; }
            if (typeof msg.dir === 'string') p.dir = msg.dir;
          }
          break;
        }
        case 'player_update': {
          if (msg.player && msg.player.id) {
            const p = players.get(msg.player.id);
            if (p) {
              p.nickname = msg.player.nickname || p.nickname;
              p.avatar = typeof msg.player.avatar === 'number' ? msg.player.avatar : p.avatar;
              if (typeof msg.player.hair === 'string') p.hair = HAIR_STYLE_BY_ID[msg.player.hair] ? msg.player.hair : '';
              if (typeof msg.player.hairColor === 'string') p.hairColor = HAIR_COLOR_BY_ID[msg.player.hairColor] ? msg.player.hairColor : '';
              if (typeof msg.player.hat === 'string') p.hat = msg.player.hat;
              if (typeof msg.player.outfit === 'string') p.outfit = msg.player.outfit;
              // 🏷️ 다른 사람이 칭호를 달거나 벗으면 이름표 옆 배지도 바로 따라갑니다
              if (typeof msg.player.title === 'string') p.title = TITLE_BY_ID[msg.player.title] ? msg.player.title : '';
              if (typeof msg.player.scene === 'string') p.scene = msg.player.scene;
              // 🪑 다른 사람이 앉거나 누우면 그 자세도 바로 따라갑니다
              if (typeof msg.player.pose === 'string') p.pose = (msg.player.pose === 'sit' || msg.player.pose === 'lie') ? msg.player.pose : '';
              // 🐾 다른 사람이 반려동물을 바꾸거나 배고파지면 그 동물도 따라옵니다
              if (msg.player.pet !== undefined) {
                const pt = msg.player.pet;
                p.pet = (pt && typeof pt === 'object' && pt.sp) ? { sp: String(pt.sp), c: String(pt.c || ''), n: String(pt.n || '친구').slice(0, 8), hungry: !!pt.hungry, maxBond: !!pt.maxBond } : null;
                if (p.pet && !p.petPos) p.petPos = { x: p.x, y: p.y + 8 };
                if (!p.pet) p.petPos = null;
              }
              // 다른 사람이 요리를 먹었으면 내 화면에서도 그 사람 주변에 반짝이가 떠다닙니다
              if (typeof msg.player.sparkleLeftMs === 'number') {
                p.sparkleUntil = msg.player.sparkleLeftMs > 0 ? Date.now() + msg.player.sparkleLeftMs : 0;
              }
            }
          }
          break;
        }
        case 'pet_feed': {
          // 다른 사람의 반려동물이 밥을 먹었습니다 — 그 자리에서 하트가 통통
          const p = players.get(msg.id);
          if (p && p.scene === sceneId) {
            p.petHearts = performance.now() + 1400;
            p.petTalkObj = { text: '냠냠! 🍖', until: performance.now() + 2400 };
          }
          break;
        }
        case 'player_count': {
          const p = players.get(msg.id);
          if (p) p.count = msg.count;
          break;
        }
        case 'chat': {
          const p = msg.id === S.selfId ? self : players.get(msg.id);
          const text = String(msg.text || '').slice(0, 120);
          if (!text) break;
          const whisper = msg.ch === 'mafia';
          if (p && !whisper) p.bubble = { text: text, until: performance.now() + BUBBLE_MS };
          appendChat({ who: msg.nickname, text: text, me: msg.id === S.selfId, whisper: whisper });
          if (msg.id !== S.selfId && !whisper) sfx.chat();
          break;
        }
        // 🥃 재즈바 — 들어설 때 받은 열쇠로 마스터에게 입장 인사를 청합니다
        case 'jazz_ready': {
          jazzKey = String(msg.key || '');
          // scene_ok가 먼저 오든 jazz_ready가 먼저 오든, 재즈바에 들어왔다면 인사가 반드시 나가도록
          jazzOnReady();
          break;
        }
        // 🥃 재즈바 마스터 — 게임 채팅창에 [마스터]로 올라오고, 머리 위에도 말풍선이 뜹니다
        case 'jazz_say': {
          const jtext = String(msg.text || '').slice(0, 220);
          if (!jtext) break;
          if (jazzWatch) { clearTimeout(jazzWatch); jazzWatch = null; }
          jazzTalk = { text: jtext, until: performance.now() + (Number(msg.ms) || JAZZ_BUBBLE_MS) };
          appendChat({ who: '[마스터]', text: jtext });
          if (sceneId === 'jazzbar') sfx.chat();
          break;
        }
        // 🏡 동네 주민의 혼잣말 — 말풍선만 띄우고 채팅 기록에는 남기지 않습니다
        case 'bubble': {
          const p = players.get(msg.id);
          const text = String(msg.text || '').slice(0, 120);
          if (p && text) p.bubble = { text: text, until: performance.now() + (Number(msg.ms) || 6000) };
          break;
        }
        case 'mafia_state': {
          mafiaApply(msg);
          break;
        }
        case 'holdem_state': {
          holdemApply(msg);
          break;
        }
        /* ----- 🏃 바통터치 술래잡기 ----- */
        case 'tag_state': {
          tagApplyState(msg);
          break;
        }
        case 'tag_go': {
          tagApplyGo(msg);
          break;
        }
        case 'tag_touch': {
          tagApplyTouch(msg);
          break;
        }
        case 'tag_end': {
          tagApplyEnd(msg);
          break;
        }
        case 'tag_banner': {
          if (msg.text && sceneId === 'outside' && ((T.on && T.phase === 'lobby') || tagIAmParticipant())) {
            tagShowBanner(msg.text, 2400);
            toast(msg.text);
          }
          break;
        }
        case 'tag_info': {
          if (msg.text) {
            if (msg.toast) toast(msg.text);
            appendChat({ system: true, text: msg.text });
          }
          break;
        }
        case 'holdem_seated': {
          // 서버가 자리를 확인했습니다 — 이때 지갑에서 칩으로 바뀝니다
          const buyin = Math.max(0, Math.round(Number(msg.buyin) || 0));
          clearSitPending();
          chargeHoldemSeat(buyin, msg.stack);
          toast('🪙 ' + buyin + '코인을 들고 ' + ((Number(msg.seat) || 0) + 1) + '번 자리에 앉았어요');
          sfx.join();
          break;
        }
        case 'holdem_rebuy_ok': {
          addCoins(-(Number(msg.buyin) || 0));
          S.holdemStack = Number(msg.stack) || 0;
          updateWallet();
          persist();
          toast('🪙 ' + msg.buyin + '코인으로 칩을 다시 샀어요');
          break;
        }
        case 'holdem_info': {
          if (msg.text) {
            // 자리를 잡지 못한 안내라면 다음에 다시 앉을 수 있게 확인 대기 상태를 풀어 둡니다
            if (/가득|자리가 없|먼저 테이블/.test(msg.text)) clearSitPending();
            appendChat({ system: true, text: msg.text });
            if (msg.toast) toast(msg.text);
          }
          break;
        }
        case 'mafia_end': {
          if (msg.winner) M.winner = msg.winner;
          if (Array.isArray(msg.roles)) M.revealed = msg.roles;
          // 승패 판정이 끝난 판을 끝까지 함께한 사람만 퀘스트 횟수에 셉니다
          if (Array.isArray(msg.played) && S.selfId && msg.played.indexOf(S.selfId) !== -1) {
            mafiaCountPlayed();
          }
          break;
        }
        case 'mafia_info': {
          if (msg.text) {
            appendChat({ system: true, text: msg.text });
            if (msg.toast) toast(msg.text);
          }
          break;
        }
        case 'system': {
          appendChat({ system: true, text: msg.text });
          break;
        }
        /* ----- 🎁 이웃끼리 선물 ----- */
        case 'gift_in': {
          // 누군가 나에게 선물을 보냈습니다 — 가방에 자리가 있으면 받고, 없으면 돌려보냅니다
          const fromNick = String(msg.fromNick || '이웃').slice(0, 10);
          let ok = true, reason = '', label = '';
          if (msg.kind === 'coin') {
            const coins = Math.max(0, Math.min(5000, Math.round(Number(msg.coins) || 0)));
            if (coins > 0) {
              addCoins(coins);
              updateWallet();
              label = coins.toLocaleString() + '코인';
            } else { ok = false; reason = 'amount'; }
          } else {
            const n = Math.max(1, Math.min(99, Math.floor(Number(msg.n) || 0)));
            const ik = msg.itemKind === 'fish' ? 'fish' : (msg.itemKind === 'bread' ? 'bread' : 'gather');
            const id = String(msg.item || '').slice(0, 24);
            if (!n || !id) { ok = false; reason = 'item'; }
            else if (bagTotal() + n > BAG_MAX) { ok = false; reason = 'bagfull'; }
            else {
              bagAddOf(ik, id, n);
              label = itemName(ik, id) + ' ' + n + '개';
            }
          }
          persist();
          updateBag();
          net.send({ t: 'gift_result', to: msg.fromId || '', giftId: msg.giftId || '', ok: ok, reason: reason });
          if (ok) {
            toast('🎁 ' + fromNick + '님이 ' + label + ' 선물했어요!');
            appendChat({ system: true, text: '🎁 ' + fromNick + '님이 ' + label + ' 선물했어요!' });
            self.bubble = { text: '🎁 고마워요!', until: performance.now() + BUBBLE_MS };
            burst(self.x, self.y - 14, '#ffd76b', 12);
            sfx.mail();
          } else {
            toast('🎁 ' + fromNick + '님이 선물을 보냈지만 가방이 가득 차 받지 못했어요');
            appendChat({ system: true, text: '🎁 ' + fromNick + '님의 선물을 가방이 가득 차 받지 못했어요' });
          }
          break;
        }
        case 'gift_result': {
          const gid = String(msg.giftId || '');
          const entry = giftsOut.get(gid);
          if (!entry) break;
          giftsOut.delete(gid);
          clearTimeout(entry.timer);
          if (msg.ok) {
            const nick = String(msg.nick || entry.nick);
            toast('🎁 ' + nick + '님께 ' + entry.label + ' 선물을 보냈어요!');
            appendChat({ system: true, text: '🎁 ' + nick + '님에게 ' + entry.label + ' 선물을 보냈어요' });
            self.bubble = { text: '🎁 기분 좋아!', until: performance.now() + BUBBLE_MS };
            burst(self.x, self.y - 14, '#ffd76b', 10);
            sfx.fanfare();
          } else {
            restoreGift(entry);
            toast(msg.reason === 'bagfull'
              ? '🎁 ' + (msg.nick || entry.nick) + '님 가방이 가득 차서 ' + entry.label + '을(를) 돌려받았어요'
              : '🎁 선물을 전하지 못해 ' + entry.label + '이(가) 가방으로 돌아왔어요');
          }
          break;
        }
        case 'gift_fail': {
          const gid = String(msg.giftId || '');
          const entry = giftsOut.get(gid);
          if (entry) {
            giftsOut.delete(gid);
            clearTimeout(entry.timer);
            restoreGift(entry);
          }
          toast(msg.reason === 'far' ? '🎁 선물은 가까이 있는 사람에게만 보낼 수 있어요'
            : msg.reason === 'gone' ? '🎁 상대가 마을을 떠나 선물을 보내지 못했어요'
            : '🎁 선물을 보내지 못했어요');
          break;
        }
        case 'gift_sent': {
          break;
        }
        case 'item_collected': {
          hiddenItems.add(msg.itemId);
          if (msg.by !== S.selfId) {
            const def = ITEMS.filter(function (d) { return d.id === msg.itemId; })[0];
            if (def) toast(msg.nickname + '님이 ' + def.name + josa(def.name, '을', '를') + ' 주웠어요');
          }
          break;
        }
        case 'item_respawn': {
          (msg.itemIds || []).forEach(function (id) { hiddenItems.delete(id); });
          break;
        }
        case 'collect_ok': {
          // 이미 낙관적으로 반영했으므로 도감 수만 맞춥니다
          if (msg.itemId && !S.collection.has(msg.itemId)) {
            S.collection.add(msg.itemId);
            persist();
            updateBag();
          }
          break;
        }
        case 'collect_fail': {
          onCollectFail(msg.itemId, msg.reason);
          break;
        }
        case 'scene_ok': {
          // 새 장면에 있는 사람들로 화면을 다시 채웁니다
          players.clear();
          (msg.players || []).forEach(addPlayer);
          S.playerCount = Math.max(1, players.size + 1);
          updateConnCount();
          // jazz_ready가 scene_ok보다 늦게 오거나 먼저 와도 입장 인사는 한 번은 나갑니다
          if (sceneId === 'jazzbar' && jazzNeedHello && jazzKey) jazzOnReady();
          break;
        }
        case 'who_list': {
          renderWhoList(msg.list || []);
          break;
        }
        case 'houses': {
          applyClaims(msg.houses);
          // 닉네임이 바뀌면 열려 있던 표지판·편지함도 바로 새 이름으로
          refreshSignModalIfOpen();
          refreshMailboxIfOpen();
          break;
        }
        case 'house_claimed': {
          if (!S.claims) S.claims = {};
          S.claims[msg.houseId] = { nick: msg.nick };
          if (msg.by !== S.selfId) {
            toast(msg.nick + '님이 ' + houseName(msg.houseId) + '을(를) 가졌어요');
          }
          refreshSignModalIfOpen();
          refreshMailboxIfOpen();
          break;
        }
        case 'claim_ok': {
          if (!S.claims) S.claims = {};
          S.claims[msg.houseId] = { nick: msg.nick };
          rememberOwnedHouse();
          updateFurnishButton();
          setSignNote('', false);
          renderSignModal();
          refreshMailboxIfOpen();
          toast('🎉 이제 ' + msg.nick + '님의 집이에요!');
          sfx.fanfare();
          break;
        }
        case 'claim_fail': {
          renderSignModal(msg.reason, msg.owner, msg.houseId);
          break;
        }        case 'furniture': {
          if (typeof msg.house === 'string') {
            S.placed[msg.house] = normalizePlaced(msg.items);
            persist();
            if (msg.house === sceneId) rebuildFurnSolid();
            if (S.furnishOpen) renderFurnish();
          }
          break;
        }
        // 🏡 누군가 집을 올리면 마을의 집 그림이 바로 바뀝니다 (모든 접속자)
        case 'house_level': {
          if (typeof msg.house === 'string' && HOUSE_IDS.indexOf(msg.house) !== -1) {
            const lv = Math.max(1, Math.min(3, Math.round(Number(msg.level) || 1)));
            S.levels[msg.house] = lv;
            persist();
            applyHouseLevels();
            if (isHouseScene(sceneId) && houseBaseOf(sceneId) === msg.house) applyDecorToScene();
            if (S.workshopOpen) renderWorkshop();
            if (msg.by !== S.selfId) toast('🏡 ' + houseName(msg.house) + '이 ' + lv + '층집이 되었어요');
          }
          break;
        }
        case 'house_level_fail': {
          toast('집 업그레이드를 저장하지 못했어요 · 잠시 뒤 다시 시도해 주세요');
          break;
        }
        case 'decor': {
          // 누군가 집 주인이 벽지·바닥재를 바꾸면 같은 집에 있는 사람 화면도 함께 바뀝니다
          if (typeof msg.house === 'string' && isHouseScene(msg.house)) {
            S.decor[msg.house] = { wall: msg.wall, floor: msg.floor };
            persist();
            if (msg.house === sceneId) applyDecorToScene();
            if (S.decorOpen && msg.house === sceneId) renderDecor();
          }
          break;
        }
        case 'farm': {
          S.farm = (msg.plots && typeof msg.plots === 'object') ? msg.plots : {};
          persist();
          break;
        }
        case 'farm_ok': {
          if (msg.action === 'plant') {
            // 🏷️ 밭에 작물을 심은 것을 서버가 확인했습니다 — 농사 기록 +1 (수확으로는 세지 않습니다)
            bumpTitleCount('farm', 1);
          } else if (msg.action === 'harvest' && msg.item) {
            S.inv[msg.item] = gatherCount(msg.item) + 1;
            persist(); updateBag(); renderShopIfOpen();
            const nm = itemName('gather', msg.item);
            sfx.pickup();
            toast('🧺 ' + nm + josa(nm, '을', '를') + ' 수확했어요 · 남은 수확 ' + msg.left + '/' + FARM_MAX + (msg.left ? '' : ' · 밭이 다시 비었어요'));
          }
          break;
        }
        case 'farm_fail': {
          if (msg.reason === 'taken') toast('이미 다른 분이 작물을 심은 밭이에요');
          else if (msg.reason === 'growing') toast('🌱 아직 자라는 중이에요 · ' + Math.ceil((msg.leftMs || 0) / 1000) + '초 뒤에 수확할 수 있어요');
          else if (msg.reason === 'empty') toast('빈 밭이에요 · [심기]로 작물을 심어 보세요');
          break;
        }
        case 'world_pick': {
          // 다른 사람이 밀·채집물·과일을 땄습니다 — 내 화면에서도 바로 사라지고 함께 다시 자랍니다
          const id = String(msg.id || '');
          if (id) { setRegenLeft(id, msg.leftMs); persist(); }
          break;
        }
        case 'world_pick_ok': {
          // 서버가 내 수확을 확인했습니다 — 이때 가방에 담습니다
          const id = String(msg.id || '');
          if (id) finishWorldPick(id, msg.leftMs);
          break;
        }
        case 'world_pick_fail': {
          const id = String(msg.id || '');
          if (id) onWorldPickFail(id, msg.leftMs, msg.reason);
          break;
        }
        case 'mailbox_update': {
          const house = String(msg.house || '');
          if (!house) break;
          const before = unreadLetters(house);
          S.mailboxes[house] = Array.isArray(msg.letters) ? msg.letters : [];
          if (msg.owner) {
            if (!S.claims[house]) S.claims[house] = {};
            if (!S.claims[house].nick) S.claims[house].nick = msg.owner;
          }
          if (S.mailOpen && S.mailHouse === house) renderMailbox();
          // 내 집 우편함에 새 편지가 쌓이면 알려 드립니다 (깃발이 올라갑니다)
          if (isMyHouse(house) && unreadLetters(house) > before) {
            toast('📬 집 앞 편지함에 새 편지가 도착했어요!');
            sfx.mail();
          }
          break;
        }
        case 'mail_ok': {
          // 보낸 편지는 곧이어 오는 mailbox_update가 목록에 넣어 줍니다.
          toast('✉️ 편지를 남겼어요');
          sfx.chat();
          break;
        }
        case 'mail_read_ok': {
          break;
        }
        case 'mail_deleted': {
          if (S.mailOpen) renderMailbox();
          break;
        }
        case 'mail_fail': {
          if (msg.reason === 'owner') toast('내 집 우편함만 정리할 수 있어요');
          else if (msg.reason === 'slow') toast('조금 천천히 남겨 주세요');
          else if (msg.reason === 'empty') toast('편지 내용을 적어 주세요');
          else toast('편지를 남기지 못했어요 · 잠시 뒤 다시 시도해 주세요');
          if (S.mailOpen) { dom.mailSend.disabled = false; renderMailbox(); }
          break;
        }
        case 'error': {
          appendChat({ system: true, text: msg.message || '잠시 문제가 생겼어요' });
          break;
        }
        default: break;
      }
    }

    function addPlayer(p) {
      if (!p || !p.id || p.id === S.selfId) return null;
      const existing = players.get(p.id);
      if (existing) {
        if (typeof p.scene === 'string') existing.scene = p.scene;
        return existing;
      }
      const np = {
        id: p.id,
        nickname: p.nickname || '이웃',
        avatar: typeof p.avatar === 'number' ? p.avatar : 0,
        hair: (typeof p.hair === 'string' && HAIR_STYLE_BY_ID[p.hair]) ? p.hair : '',
        hairColor: (typeof p.hairColor === 'string' && HAIR_COLOR_BY_ID[p.hairColor]) ? p.hairColor : '',
        hat: typeof p.hat === 'string' && p.hat ? p.hat : '',
        outfit: typeof p.outfit === 'string' && p.outfit ? p.outfit : '',
        // 🏷️ 이름표 옆에 붙는 칭호 (''면 없음)
        title: (typeof p.title === 'string' && TITLE_BY_ID[p.title]) ? p.title : '',
        scene: p.scene || 'outside',
        x: p.x || scene.spawn.x * TILE,
        y: p.y || scene.spawn.y * TILE,
        tx: p.x || scene.spawn.x * TILE,
        ty: p.y || scene.spawn.y * TILE,
        dir: p.dir || 'down',
        count: p.count || 0,
        animT: 0,
        moving: false,
        bubble: null,
        // 🐾 반려동물 — 다른 사람 화면에도 같이 보입니다
        pet: (p.pet && typeof p.pet === 'object' && p.pet.sp) ? { sp: String(p.pet.sp), c: String(p.pet.c || ''), n: String(p.pet.n || '친구').slice(0, 8), hungry: !!p.pet.hungry, maxBond: !!p.pet.maxBond } : null,
        petPos: null,
        petAnimT: 0,
        petDir: p.dir || 'down',
        // 🪑 앉기('sit')·눕기('lie') 자세
        pose: (p.pose === 'sit' || p.pose === 'lie') ? p.pose : '',
        poseFlip: false,
        sparkleUntil: (typeof p.sparkleLeftMs === 'number' && p.sparkleLeftMs > 0) ? Date.now() + p.sparkleLeftMs : 0
      };
      players.set(p.id, np);
      if (np.pet) np.petPos = { x: np.x, y: np.y + 8 };
      return np;
    }

    function updateConnCount() {
      if (S.connected) {
        dom.connText.textContent = connLabel(S.playerCount);
        dom.conn.title = S.playerCount + '명 접속';
      }
    }

    return { connect: connect, send: send, goOffline: goOffline, isPreview: isPreview, connLabel: connLabel, leave: leave, resume: resume };
  })();

  function updateConnCount() {
    if (S.connected) {
      dom.connText.textContent = window.innerWidth <= 820 ? S.playerCount + '명' : S.playerCount + '명 접속';
      dom.conn.title = S.playerCount + '명 접속 · 누르면 지금 있는 사람을 볼 수 있어요';
    }
  }

  /* ------------------------------------------------------------------ 👥 접속자 목록 */
  // 왼쪽 위 'N명 접속'을 누르면 지금 마을에 있는 사람과 그 자리를 보여 줍니다.
  // (서버가 닉네임과 장면만 보내 주고, 이름은 이 화면에서 붙입니다)
  const WHO_ICON = { outside: '🌳', bakery: '🥖', shop: '🧺', workshop: '🪑', shelter: '🐾', salon: '💇', holdem: '♠️', mafia: '🕵️', jazzbar: '🥃' };
  let whoTimer = null;

  function whoWhere(sc) {
    if (!sc || sc === 'outside') return '마을 광장';
    if (isHouseScene(sc)) {
      const base = houseBaseOf(sc);
      const c = S.claims && S.claims[base];
      const nm = houseName(base);
      const floor = houseFloorOf(sc);
      const where = c && c.nick ? c.nick + '의 집' : nm.replace(/\s*집$/, '') + ' 빈집';
      return floor > 1 ? where + ' ' + floor + '층' : where;
    }
    return WHO_LABEL[sc] || '마을';
  }

  const WHO_LABEL = {
    bakery: '동네 빵집', shop: '동네 잡화점', workshop: '공방 가구점', shelter: '분양소',
    salon: '동네 미용실', holdem: '홀덤펍', mafia: '마피아 회관', jazzbar: '로우 타이드'
  };

  function whoIcon(sc) {
    if (isHouseScene(sc)) return '🏠';
    return WHO_ICON[sc] || '🌳';
  }

  function renderWhoList(list) {
    if (!dom.whoList || !dom.whoPop || dom.whoPop.hidden) return;
    const groups = [];
    const seen = {};
    list.forEach(function (p) {
      const where = whoWhere(p.s);
      let g = seen[where];
      if (!g) { g = { where: where, icon: whoIcon(p.s), names: [] }; seen[where] = g; groups.push(g); }
      g.names.push({ n: String(p.n || '이름 없음'), me: !!p.me });
    });
    dom.whoList.innerHTML = '';
    if (!groups.length) {
      const li = document.createElement('li');
      li.className = 'who-empty';
      li.textContent = '지금은 아무도 없어요';
      dom.whoList.appendChild(li);
    }
    groups.forEach(function (g) {
      const li = document.createElement('li');
      const where = document.createElement('span');
      where.className = 'where';
      where.textContent = g.icon + ' ' + g.where;
      const names = document.createElement('span');
      names.className = 'names';
      g.names.forEach(function (p, i) {
        if (i) names.appendChild(document.createTextNode(', '));
        const b = document.createElement(p.me ? 'b' : 'span');
        if (p.me) b.className = 'me';
        b.textContent = p.n + (p.me ? ' (나)' : '');
        names.appendChild(b);
      });
      li.appendChild(where);
      li.appendChild(names);
      dom.whoList.appendChild(li);
    });
    if (dom.whoTitle) dom.whoTitle.textContent = '지금 ' + list.length + '명이 마을에 있어요';
  }

  function openWho() {
    if (!dom.whoPop) return;
    dom.whoPop.hidden = false;
    if (dom.whoList) dom.whoList.innerHTML = '<li class="who-empty">불러오는 중…</li>';
    if (dom.whoTitle) dom.whoTitle.textContent = '지금 마을에 있어요';
    net.send({ t: 'who' });
    if (whoTimer) clearInterval(whoTimer);
    // 열어 둔 동안에는 몇 초마다 새로 고칩니다 (누가 들어오고 나가는지)
    whoTimer = setInterval(function () { if (dom.whoPop && !dom.whoPop.hidden) net.send({ t: 'who' }); }, 6000);
  }

  function closeWho() {
    if (!dom.whoPop) return;
    dom.whoPop.hidden = true;
    if (whoTimer) { clearInterval(whoTimer); whoTimer = null; }
  }

  function toggleWho() {
    if (!dom.whoPop) return;
    if (dom.whoPop.hidden) openWho(); else closeWho();
  }

  function initWhoUI() {
    if (dom.conn) {
      dom.conn.addEventListener('click', toggleWho);
      dom.conn.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleWho(); }
      });
    }
    if (dom.whoClose) dom.whoClose.addEventListener('click', closeWho);
    document.addEventListener('pointerdown', function (e) {
      if (!dom.whoPop || dom.whoPop.hidden) return;
      if (dom.whoPop.contains(e.target) || (dom.conn && dom.conn.contains(e.target))) return;
      closeWho();
    });
  }

  // 창을 닫거나 앱을 떠날 때 소켓을 깔끔히 닫아, 서버에 옛 연결이 남지 않게 합니다.
  // (카톡 인앱 브라우저에서 새로고침하면 이 연결이 남아 분신이 생기던 문제)
  window.addEventListener('pagehide', function () { net.leave(); });
  window.addEventListener('beforeunload', function () { net.leave(); });
  window.addEventListener('pageshow', function (e) { if (e && e.persisted) net.resume(); });

  /* ------------------------------------------------------------------ 채팅 */
  function placeName() {
    if (sceneId === 'outside') return '마을';
    if (sceneId === 'bakery') return '빵집';
    if (sceneId === 'shop') return '잡화점';
    if (sceneId === 'workshop') return '공방 가구점';
    if (sceneId === 'shelter') return '분양소';
    if (sceneId === 'mafia') return '마피아방';
    if (sceneId === 'holdem') return '홀덤펍';
    if (sceneId === 'jazzbar') return '로우 타이드';
    if (sceneId === 'salon') return '미용실';
    if (isHouseScene(sceneId)) return houseName(sceneId);
    return '집';
  }

  let chatCollapsed = true;

  function appendChat(o) {
    const li = document.createElement('li');
    if (o.system) {
      li.className = 'sys';
      li.textContent = o.text;
    } else {
      if (o.whisper) li.className = 'whisper';
      const who = document.createElement('span');
      who.className = 'who' + (o.me ? ' me' : '');
      who.textContent = o.who || '이웃';
      li.appendChild(who);
      li.appendChild(document.createTextNode((o.whisper ? '🔪 ' : '') + o.text));
    }
    dom.chatLog.appendChild(li);
    while (dom.chatLog.children.length > 60) dom.chatLog.removeChild(dom.chatLog.firstChild);
    dom.chatLog.scrollTop = dom.chatLog.scrollHeight;
  }

  function openChat() {
    dom.chatInput.focus();
    setChatOpen(true);
  }

  function setChatOpen(open) {
    chatCollapsed = !open;
    dom.chatPanel.classList.toggle('collapsed', !open);
    dom.chatPanel.classList.toggle('expanded', open);
    dom.chatToggle.setAttribute('aria-expanded', String(open));
    dom.chatToggle.setAttribute('aria-label', open ? '대화 접기' : '대화 열기');
    dom.chatToggle.innerHTML = open
      ? '접기 <span class="caret">▲</span>'
      : '💬 대화 <span class="caret">▼</span>';
    if (open) dom.chatLog.scrollTop = dom.chatLog.scrollHeight;
    syncChatTop();
  }

  dom.chatToggle.addEventListener('click', function () { setChatOpen(chatCollapsed); });

  // 상단 HUD가 밀 퀘스트 칩 등으로 두 줄·세 줄이 되어도 대화 패널·토글이
  // HUD 아래에서 시작하도록 실제 HUD 높이를 재어 --hud-h에 넣어 둡니다.
  function syncChatTop() {
    if (!dom.hud) return;
    const h = Math.ceil(dom.hud.getBoundingClientRect().height);
    if (h > 0) document.documentElement.style.setProperty('--hud-h', h + 'px');
  }
  if (dom.hud && typeof ResizeObserver === 'function') {
    new ResizeObserver(function () { syncChatTop(); }).observe(dom.hud);
  }
  syncChatTop();

  function sendChat(e) {
    if (e) e.preventDefault();
    const text = dom.chatInput.value.trim().slice(0, 120);
    if (!text) return;
    const mode = mafiaChatMode();
    if (mode === 'muted') {
      dom.chatInput.value = '';
      toast(mafiaMuteReason());
      dom.chatInput.blur();
      return;
    }
    dom.chatInput.value = '';
    const whisper = mode === 'whisper';
    // 귓속말은 다른 사람에게 보이지 않으니 말풍선도 띄우지 않습니다
    if (!whisper) self.bubble = { text: text, until: performance.now() + BUBBLE_MS };
    if (!net.send({ t: 'chat', text: text, ch: whisper ? 'mafia' : 'public' })) {
      appendChat({ who: self.nickname, text: text, me: true, whisper: whisper });
    }
    setChatOpen(true);
    // 🥃 재즈바 안이면 마스터가 조용히 듣고 있다가 자기에게 하는 말이면 답합니다
    if (sceneId === 'jazzbar' && !whisper) jazzAsk(text, false);
    // 보내고 나면 바로 다시 걸어다닐 수 있게 입력에서 손을 뗍니다
    dom.chatInput.blur();
  }

  dom.chatBar.addEventListener('submit', sendChat);
  dom.chatSend.addEventListener('click', sendChat);

  dom.chatInput.addEventListener('focus', function () { setChatOpen(true); });

  /* ------------------------------------------------------------------ 토스트 */
  let toastTimer = null;
  function toast(text) {
    dom.toast.textContent = text;
    dom.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { dom.toast.classList.remove('show'); }, 2400);
  }

  /* ------------------------------------------------------------------ 가방 */
  function updateBag() {
    // 상단 🎒 칩은 가방에 든 물건 수예요. 눌러서 가방을 열어 볼 수 있습니다.
    const n = bagTotal();
    dom.bagCount.textContent = String(n);
    if (dom.bagMax) dom.bagMax.textContent = '/' + BAG_MAX;
    dom.bag.title = n >= BAG_MAX
      ? '가방이 가득 찼어요 (' + n + '/' + BAG_MAX + ') · 잡화점에서 팔면 비워져요'
      : '내 가방 ' + n + '/' + BAG_MAX + ' · 눌러서 가방 열기';
    dom.bag.classList.toggle('full', n >= BAG_MAX);
    if (dom.btnBook) dom.btnBook.title = '도감 ' + S.collection.size + '/' + TOTAL_ITEMS;
    if (S.bagOpen) renderBag();
    updateWallet();
  }

  // 내 가방 창 — 채집물·바게트·밀·어망(물고기)에 든 것을 한눈에 보여 줍니다.
  function renderBag() {
    dom.bagItemCount.textContent = String(bagTotal());
    dom.bagItemMax.textContent = '/' + BAG_MAX;
    dom.bagCoins.textContent = '🪙 ' + S.coins;
    dom.bagFullNote.hidden = bagTotal() < BAG_MAX;
    dom.bagItemList.innerHTML = '';
    dom.bagFishList.innerHTML = '';

    const rows = [];
    GATHER_ITEMS_IDS.forEach(function (id) {
      const c = gatherCount(id);
      if (c > 0) rows.push({ id: id, kind: 'gather', count: c });
    });
    breadRows().forEach(function (r) { rows.push(r); });
    const churu = gatherCount(CHURU);
    if (churu > 0) rows.push({ id: CHURU, kind: 'churu', count: churu });

    // ✨ 요리를 먹은 뒤 남은 반짝이 시간
    if (dom.bagSparkle) {
      const left = sparkleLeftMs();
      dom.bagSparkle.hidden = left <= 0;
      if (left > 0) {
        const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
        dom.bagSparkle.textContent = '✨ 반짝반짝 중 · ' + (m > 0 ? m + '분 ' : '') + s + '초 남았어요';
      }
    }

    if (!rows.length) {
      dom.bagItemList.appendChild(el('p', 'shop-empty', '아직 가방이 비어 있어요. 마을에서 과일·야채를 캐 보세요!'));
    }
    rows.forEach(function (r) {
      const row = el('div', 'shop-row');
      const wrap = iconWrapFor(r.id, 30);
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', itemName(r.kind, r.id)));
      const meta = el('div', 'meta');
      meta.appendChild(el('span', 'have', r.count + '개'));
      const def = GATHER_ITEMS[r.id] || {};
      if (r.kind === 'churu') {
        meta.appendChild(el('span', 'desc', ' · 우물가 고양이 간식 (가방 칸을 쓰지 않아요)'));
      } else {
        meta.appendChild(el('span', 'desc', ' · 개당 ' + sellPrice(r.kind, r.id) + '코인'));
        if (def.cooked) meta.appendChild(el('span', 'hot', ' · 먹으면 5분 반짝'));
        else if (def.mat) meta.appendChild(el('span', 'desc', ' · 가스레인지 재료'));
        const bd = BREAD_BY_ID[r.id];
        if (bd) meta.appendChild(el('span', 'desc', ' · 먹으면 10분 ' + bd.effect));
        if (r.id === hotItemId()) meta.appendChild(el('span', 'hot', ' · 오늘 1.5배'));
      }
      info.appendChild(meta);
      row.appendChild(wrap);
      row.appendChild(info);
      // 🍳 만든 요리와 🥖 빵은 가방에서 바로 먹을 수 있어요
      if (def.cooked || BREAD_BY_ID[r.id]) {
        const act = el('div', 'act');
        const eat = el('button', 'mini accent', '먹기');
        eat.addEventListener('click', function () { if (def.cooked) eatDish(r.id); else eatBread(r.id); });
        act.appendChild(eat);
        row.appendChild(act);
      }
      dom.bagItemList.appendChild(row);
    });

    // 🌾 밀 — 가방이 아니라 빵집 재료라 따로 셉니다.
    dom.bagWheat.textContent = S.wheatCount + '개';
    dom.bagWheatNote.textContent = S.quest === 'active'
      ? '빵집 제빵사에게 10개를 가져가면 요리사 모자를 받아요'
      : (S.quest === 'done'
        ? '빵집 제빵사에게 10개를 가져가면 🥖 바게트나 🥐 소금빵 중 하나로 구워 줘요'
        : '빵집 제빵사에게 10개를 가져가면 퀘스트를 받을 수 있어요');

    // 🐟 어망 — 물고기 종류별 개수와 도감 진행도
    let fishCount = 0;
    FISH.forEach(function (f) {
      const c = fishBagCount(f.id);
      if (!c) return;
      fishCount += c;
      const row = el('div', 'shop-row');
      const wrap = el('div', 'icon-wrap');
      wrap.appendChild(iconCanvas(f.id, 30));
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', f.name));
      const meta = el('div', 'meta');
      meta.appendChild(el('span', 'have', c + '마리'));
      meta.appendChild(el('span', 'desc', ' · 개당 ' + sellPrice('fish', f.id) + '코인'));
      if (f.id === hotItemId()) meta.appendChild(el('span', 'hot', ' · 오늘 1.5배'));
      info.appendChild(meta);
      row.appendChild(wrap);
      row.appendChild(info);
      dom.bagFishList.appendChild(row);
    });
    dom.bagFishCount.textContent = fishCount + '마리';
    dom.bagFishNote.textContent = '물고기 도감 ' + S.fishDex.size + '/' + FISH.length;
    if (!fishCount) {
      dom.bagFishList.appendChild(el('p', 'shop-empty', '어망이 비어 있어요. 연못에서 낚시해 보세요!'));
    }
  }

  function openBag() {
    if (!S.joined) return;
    renderBag();
    dom.bagModal.hidden = false;
    S.bagOpen = true;
    walkPath = null;
    setChatOpen(false);
  }

  function closeBag() {
    dom.bagModal.hidden = true;
    S.bagOpen = false;
  }

  dom.bag.addEventListener('click', openBag);
  dom.bagClose.addEventListener('click', closeBag);
  dom.bagModal.addEventListener('click', function (e) { if (e.target === dom.bagModal) closeBag(); });

  /* ------------------------------------------------------------------ 가방 ↔ 가방 밖 도우미 */
  // 가방에 들어가는 품목은 세 갈래입니다 — 채집물·요리(gather, S.inv) · 물고기(fish, S.fishBag) · 바게트(bread, S.inv.baguette).
  // 📦 보관함과 🎁 선물이 가방을 다룰 때 이 세 갈래를 한 가지 방법으로 넣고 뺄니다.
  function kindForId(id) {
    if (BREAD_BY_ID[id]) return 'bread';
    if (GATHER_ITEMS[id]) return 'gather';
    if (fishDef(id)) return 'fish';
    return 'gather';
  }

  function bagCountOf(kind, id) {
    if (kind === 'fish') return fishBagCount(id);
    if (kind === 'bread') return breadCount(id);
    return gatherCount(id);
  }

  function bagAddOf(kind, id, n) {
    if (n <= 0) return;
    if (kind === 'fish') S.fishBag[id] = fishBagCount(id) + n;
    else S.inv[id] = gatherCount(id) + n;
  }

  function bagRemoveOf(kind, id, n) {
    if (n <= 0) return;
    const left = Math.max(0, bagCountOf(kind, id) - n);
    if (kind === 'fish') {
      if (left) S.fishBag[id] = left; else delete S.fishBag[id];
    } else {
      if (left) S.inv[id] = left; else delete S.inv[id];
    }
  }

  // 가방에 든 것들을 [{ kind, id, n }] 로 — 채집물·요리 → 바게트 → 물고기 순
  function bagRowsList() {
    const rows = [];
    GATHER_ITEMS_IDS.forEach(function (id) {
      const n = gatherCount(id);
      if (n > 0) rows.push({ kind: 'gather', id: id, n: n });
    });
    breadRows().forEach(function (r) { rows.push({ kind: 'bread', id: r.id, n: r.count }); });
    FISH.forEach(function (f) {
      const n = fishBagCount(f.id);
      if (n > 0) rows.push({ kind: 'fish', id: f.id, n: n });
    });
    return rows;
  }

  /* ------------------------------------------------------------------ 📦 집 안 보관함 상자 */
  // 집 안에 놓은 [나무 보관함] 앞에서 가방(30칸)과 보관함(놓은 개수 × 45칸) 사이에 물건을 넣고 뺴요.
  // 보관함 내용은 집(houseId)별로 저장(S.box)되어 새로고침해도 그대로 남는다.
  let boxHouse = '';

  // 📦 지금 이 집에 놓인 나무 보관함 개수 × 45칸 — 보관함을 회수해 칸 수가 줄어도 든 물건은 지우지 않습니다.
  //   (칸보다 많이 들었으면 꺼내기만 되고, 넣기는 room이 0이라 막힙니다)
  function boxBoxesIn(house) {
    const id = String(house || '');
    if (!id) return 0;
    return placedFor(id).filter(function (f) { return f && f.id === BOX_ID; }).length;
  }

  function boxCap(house) {
    return boxBoxesIn(house) * BOX_SLOTS;
  }

  function boxStore(house) {
    const id = String(house || '');
    if (!id) return null;
    let v = S.box[id];
    if (!v || typeof v !== 'object') v = S.box[id] = {};
    if (!v.items || typeof v.items !== 'object') v.items = {};
    if (!v.fish || typeof v.fish !== 'object') v.fish = {};
    return v;
  }

  function boxCountOf(store, kind, id) {
    if (!store) return 0;
    const map = kind === 'fish' ? store.fish : store.items;
    const n = Number(map[id] || 0);
    return isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  function boxTotal(house) {
    const store = S.box[String(house || '')];
    if (!store) return 0;
    let n = 0;
    const sum = function (map) {
      if (!map || typeof map !== 'object') return;
      Object.keys(map).forEach(function (k) { n += Math.max(0, Math.floor(Number(map[k]) || 0)); });
    };
    sum(store.items);
    sum(store.fish);
    return n;
  }

  // 보관함에 든 것들 — 많았던 것부터
  function boxRowsList(house) {
    const store = S.box[String(house || '')];
    if (!store) return [];
    const rows = [];
    const grab = function (map, kind) {
      if (!map || typeof map !== 'object') return;
      Object.keys(map).forEach(function (id) {
        const n = Math.max(0, Math.floor(Number(map[id]) || 0));
        if (n > 0) rows.push({ kind: kind || kindForId(id), id: id, n: n });
      });
    };
    grab(store.items, null);
    grab(store.fish, 'fish');
    rows.sort(function (a, b) { return b.n - a.n; });
    return rows;
  }

  function boxItemRow(r, side) {
    // side: 'bag' (가방→보관함) | 'box' (보관함→가방)
    const row = el('div', 'shop-row');
    const wrap = iconWrapFor(r.id, 30);
    const info = el('div', 'info');
    info.appendChild(el('div', 'name', itemName(r.kind, r.id)));
    const meta = el('div', 'meta');
    meta.appendChild(el('span', 'have', r.n + '개'));
    info.appendChild(meta);
    const act = el('div', 'act box-act');
    // 보관함 칸이 모자라면(회수해서 칸이 줄었거나 가득 찼으면) 넣기 버튼을 잠급니다 — 꺼내기는 그대로 됩니다.
    const noRoom = side === 'bag' && (boxCap(boxHouse || sceneId) - boxTotal(boxHouse || sceneId)) <= 0;
    const one = el('button', 'mini' + (side === 'bag' ? ' accent' : ''), side === 'bag' ? '넣기' : '꺼내기');
    one.type = 'button';
    if (noRoom) { one.disabled = true; one.title = '보관함 칸이 모자라요 · 먼저 꺼내 주세요'; }
    one.addEventListener('click', function () {
      if (side === 'bag') boxPut(r.kind, r.id, 1);
      else boxTake(r.kind, r.id, 1);
    });
    act.appendChild(one);
    if (r.n > 1) {
      const all = el('button', 'mini', '전부');
      all.type = 'button';
      if (noRoom) { all.disabled = true; all.title = '보관함 칸이 모자라요 · 먼저 꺼내 주세요'; }
      all.addEventListener('click', function () {
        if (side === 'bag') boxPut(r.kind, r.id, r.n);
        else boxTake(r.kind, r.id, r.n);
      });
      act.appendChild(all);
    }
    row.appendChild(wrap);
    row.appendChild(info);
    row.appendChild(act);
    return row;
  }

  function renderBox() {
    if (!dom.boxModal) return;
    const house = boxHouse || sceneId;
    const store = boxStore(house);
    const bagRows = bagRowsList();
    const boxRows = boxRowsList(house);
    const cap = boxCap(house);
    const total = boxTotal(house);
    const over = total > cap;
    dom.boxBagTotal.textContent = bagTotal() + '/' + BAG_MAX;
    dom.boxStoreTotal.textContent = total + '/' + cap;
    if (dom.boxOver) {
      dom.boxOver.hidden = !over;
      if (over) {
        dom.boxOver.textContent = '⚠️ 보관함이 ' + (total - cap) + '칸 넘게 들어 있어요 · 든 물건은 그대로 있고, 지금은 꺼내기만 할 수 있어요';
      }
    }
    if (dom.boxTip) {
      dom.boxTip.textContent = '한 개씩 넣고 뺄거나 [전부]로 한꺼번에 옮길 수 있어요. 보관함은 지금 ' + cap + '칸(나무 보관함 '
        + boxBoxesIn(house) + '개 × ' + BOX_SLOTS + '칸), 가방은 30칸까지예요.';
    }
    dom.boxBagList.innerHTML = '';
    dom.boxStoreList.innerHTML = '';
    bagRows.forEach(function (r) { dom.boxBagList.appendChild(boxItemRow(r, 'bag')); });
    boxRows.forEach(function (r) { dom.boxStoreList.appendChild(boxItemRow(r, 'box')); });
    if (dom.boxBagEmpty) dom.boxBagEmpty.hidden = bagRows.length > 0;
    if (dom.boxStoreEmpty) dom.boxStoreEmpty.hidden = boxRows.length > 0;
    if (!store) return;
  }

  function renderBoxIfOpen() {
    if (dom.boxModal && !dom.boxModal.hidden) renderBox();
  }

  // 가방 → 보관함
  function boxPut(kind, id, n) {
    const house = boxHouse || sceneId;
    const store = boxStore(house);
    if (!store) return;
    const have = bagCountOf(kind, id);
    let cnt = Math.min(Math.max(1, Math.floor(Number(n) || 1)), have);
    if (!cnt) return;
    const room = boxCap(house) - boxTotal(house);
    if (room <= 0) {
      toast(boxTotal(house) > boxCap(house)
        ? '📦 보관함 칸보다 많이 들어 있어요 · 꺼내기만 할 수 있어요'
        : '📦 보관함이 가득 찾어요 · 잠시 꺼내서 자리를 만들어 주세요');
      return;
    }
    if (cnt > room) {
      cnt = room;
      toast('📦 보관함에 ' + cnt + '개만 들어가요');
    }
    bagRemoveOf(kind, id, cnt);
    const map = kind === 'fish' ? store.fish : store.items;
    map[id] = boxCountOf(store, kind, id) + cnt;
    persist();
    updateBag();
    renderBox();
    sfx.pickup();
    toast('📦 ' + itemName(kind, id) + ' ' + cnt + '개를 보관함에 넣었어요');
  }

  // 보관함 → 가방
  function boxTake(kind, id, n) {
    const house = boxHouse || sceneId;
    const store = boxStore(house);
    if (!store) return;
    const have = boxCountOf(store, kind, id);
    let cnt = Math.min(Math.max(1, Math.floor(Number(n) || 1)), have);
    if (!cnt) return;
    const room = BAG_MAX - bagTotal();
    if (room <= 0) { toast('🎒 가방이 가득 찾어요 · 잡화점에서 팔거나 보관함에 더 넣어 두세요'); return; }
    if (cnt > room) {
      cnt = room;
      toast('🎒 가방에 ' + cnt + '개만 들어가요');
    }
    const map = kind === 'fish' ? store.fish : store.items;
    const left = have - cnt;
    if (left > 0) map[id] = left; else delete map[id];
    bagAddOf(kind, id, cnt);
    persist();
    updateBag();
    renderBox();
    sfx.pickup();
    toast('🎒 ' + itemName(kind, id) + ' ' + cnt + '개를 꺼냈어요');
  }

  function openBox(house) {
    boxHouse = String(house || sceneId);
    boxStore(boxHouse);
    renderBox();
    dom.boxModal.hidden = false;
    S.boxOpen = true;
    walkPath = null;
    setChatOpen(false);
  }

  function closeBox() {
    if (!dom.boxModal) return;
    dom.boxModal.hidden = true;
    S.boxOpen = false;
  }

  if (dom.boxClose) dom.boxClose.addEventListener('click', closeBox);
  if (dom.boxModal) dom.boxModal.addEventListener('click', function (e) { if (e.target === dom.boxModal) closeBox(); });

  /* ------------------------------------------------------------------ 🎁 이웃끼리 선물 */
  // 같은 공간에 있는 사람 가까이 가면 [🎁 선물하기]가 뜨고, 상대를 톡 누르면 그 사람에게 바로 선물 창이 열립니다.
  // 보낸 사람은 바로 가방·지갑에서 뺴고, 받는 사람이 받으면(가방이 가득 차지 않았으면) toast·말풍선·반짝이가 뜨고,
  // 받지 못하면 gift_result로 돌려받아 사라지지 않습니다.
  let giftTarget = null;
  let giftPick = null;
  let giftQty = 1;
  let pendingGift = null;
  const giftsOut = new Map();

  function peersHere() {
    const out = [];
    players.forEach(function (p) { if (p.scene === sceneId) out.push(p); });
    return out;
  }

  function nearestPeer(radius) {
    let best = null, bestD = radius;
    peersHere().forEach(function (p) {
      const d = Math.hypot(p.x - self.x, (p.y - 6) - (self.y - 6));
      if (d < bestD) { bestD = d; best = p; }
    });
    return best ? { player: best, d: bestD } : null;
  }

  // 화면에서 다른 사람을 골랐을 때 — 캐릭터 그림(발끝에서 머리 위까지) 안이면 그 사람
  function playerAtPoint(wx, wy) {
    let best = null, bestD = 1e9;
    peersHere().forEach(function (p) {
      if (wx < p.x - 11 || wx > p.x + 11) return;
      if (wy < p.y - 26 || wy > p.y + 6) return;
      const d = Math.hypot(wx - p.x, wy - p.y);
      if (d < bestD) { bestD = d; best = p; }
    });
    return best;
  }

  function updateGiftNear() {
    if (!dom.giftNear) return;
    const near = (S.joined && !self.pose && !anyOverlayOpen()) ? nearestPeer(GIFT_NEAR) : null;
    dom.giftNear.hidden = !near;
    if (near) {
      dom.giftNearName.textContent = near.player.nickname + '님 선물';
      dom.giftNear.dataset.peer = near.player.id;
    } else {
      dom.giftNear.dataset.peer = '';
    }
  }

  if (dom.giftNear) {
    dom.giftNear.addEventListener('click', function () {
      const id = dom.giftNear.dataset.peer || '';
      const p = id ? players.get(id) : null;
      const near = p ? p : (nearestPeer(GIFT_NEAR) || {}).player;
      if (near) openGift(near);
    });
  }

  // 가방에서 선물할 수 있는 것 — 개수가 있는 것만
  function giftItemRows() {
    const rows = bagRowsList();
    return rows.filter(function (r) { return r.n > 0; });
  }

  function renderGift() {
    if (!dom.giftModal || dom.giftModal.hidden) return;
    dom.giftTo.textContent = giftTarget ? giftTarget.nickname : '—';
    dom.giftCoins.textContent = '🪙 ' + S.coins;
    // 🪙 코인 선물 버튼 — 가진 만큼만 보여 줍니다
    dom.giftCoinRow.innerHTML = '';
    const amounts = [100, 500, 1000];
    if (S.coins > 0) amounts.push(S.coins);
    const seen = {};
    amounts.forEach(function (amt) {
      if (amt <= 0 || amt > S.coins || seen[amt]) return;
      seen[amt] = 1;
      const b = el('button', 'gift-coin', (amt === S.coins ? '전액 ' : '') + amt.toLocaleString() + '🪙');
      b.type = 'button';
      b.addEventListener('click', function () { sendGiftCoins(amt); });
      dom.giftCoinRow.appendChild(b);
    });
    if (!dom.giftCoinRow.children.length) {
      dom.giftCoinRow.appendChild(el('p', 'shop-empty', '보낼 코인이 없어요'));
    }
    // 🎒 가방 아이템
    const rows = giftItemRows();
    dom.giftList.innerHTML = '';
    if (!rows.length) {
      dom.giftList.appendChild(el('p', 'shop-empty', '가방이 비어 있어요 · 마을에서 과일·야채를 캐 보세요!'));
    }
    rows.forEach(function (r) {
      const row = el('div', 'shop-row pick' + (giftPick && giftPick.kind === r.kind && giftPick.id === r.id ? ' picked' : ''));
      row.setAttribute('role', 'button');
      row.tabIndex = 0;
      const wrap = iconWrapFor(r.id, 30);
      const info = el('div', 'info');
      info.appendChild(el('div', 'name', itemName(r.kind, r.id)));
      info.appendChild(el('div', 'meta', r.n + '개'));
      row.appendChild(wrap);
      row.appendChild(info);
      const pick = function () {
        giftPick = { kind: r.kind, id: r.id, n: r.n };
        giftQty = 1;
        renderGift();
      };
      row.addEventListener('click', pick);
      row.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      dom.giftList.appendChild(row);
    });
    // 고른 것 — 수량 고르고 보내기
    const has = !!(giftPick && giftPick.n > 0);
    dom.giftBar.hidden = !has;
    if (has) {
      giftQty = Math.max(1, Math.min(giftQty, giftPick.n));
      dom.giftPickName.textContent = itemName(giftPick.kind, giftPick.id);
      dom.giftQty.textContent = String(giftQty);
      dom.giftSend.textContent = '🎁 ' + giftQty + '개 선물 보내기';
      dom.giftMinus.disabled = giftQty <= 1;
      dom.giftPlus.disabled = giftQty >= giftPick.n;
    }
  }

  function openGift(peer) {
    if (!peer || !peer.id) return;
    giftTarget = { id: peer.id, nickname: peer.nickname || '이웃' };
    giftPick = null;
    giftQty = 1;
    dom.giftTo.textContent = giftTarget.nickname;
    dom.giftModal.hidden = false;
    S.giftOpen = true;
    walkPath = null;
    setChatOpen(false);
    renderGift();
  }

  function closeGift() {
    if (!dom.giftModal) return;
    dom.giftModal.hidden = true;
    S.giftOpen = false;
    giftTarget = null;
    giftPick = null;
    giftQty = 1;
  }

  if (dom.giftClose) dom.giftClose.addEventListener('click', closeGift);
  if (dom.giftModal) dom.giftModal.addEventListener('click', function (e) { if (e.target === dom.giftModal) closeGift(); });
  if (dom.giftMinus) dom.giftMinus.addEventListener('click', function () { if (giftPick) { giftQty = Math.max(1, giftQty - 1); renderGift(); } });
  if (dom.giftPlus) dom.giftPlus.addEventListener('click', function () { if (giftPick) { giftQty = Math.min(giftPick.n, giftQty + 1); renderGift(); } });
  if (dom.giftSend) dom.giftSend.addEventListener('click', sendGiftItem);

  function sendGiftItem() {
    if (!giftTarget || !giftPick) return;
    const cnt = Math.max(1, Math.min(giftQty, bagCountOf(giftPick.kind, giftPick.id)));
    if (cnt < 1) { toast('가방에 그만큼 없어요'); return; }
    if (!net.send) return;
    const nm = itemName(giftPick.kind, giftPick.id);
    const kind = giftPick.kind;
    const id = giftPick.id;
    bagRemoveOf(kind, id, cnt);
    persist();
    updateBag();
    dispatchGift({ kind: 'item', item: id, itemKind: kind, n: cnt, nick: giftTarget.nickname, label: nm + ' ' + cnt + '개' });
  }

  function sendGiftCoins(coins) {
    if (!giftTarget) return;
    const amt = Math.max(0, Math.floor(Number(coins) || 0));
    if (amt <= 0) return;
    if (S.coins < amt) { toast('🪙 코인이 모자라요'); return; }
    S.coins -= amt;
    updateWallet();
    persist();
    dispatchGift({ kind: 'coin', coins: amt, nick: giftTarget.nickname, label: amt.toLocaleString() + '코인' });
  }

  function dispatchGift(o) {
    const target = giftTarget;
    if (!target) return;
    const giftId = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const entry = {
      kind: o.kind,
      item: o.item || '',
      itemKind: o.itemKind || 'gather',
      n: o.n || 0,
      coins: o.coins || 0,
      nick: o.nick || target.nickname,
      label: o.label || '선물'
    };
    entry.timer = setTimeout(function () {
      if (!giftsOut.has(giftId)) return;
      giftsOut.delete(giftId);
      restoreGift(entry);
      toast('🎁 ' + entry.nick + '님께 전하지 못해 ' + entry.label + '이(가) 가방으로 돌아왔어요');
    }, GIFT_PENDING_MS);
    giftsOut.set(giftId, entry);
    const sent = net.send({ t: 'gift', giftId: giftId, to: target.id, kind: o.kind, item: o.item || '', itemKind: o.itemKind || 'gather', n: o.n || 0, coins: o.coins || 0 });
    if (!sent) {
      giftsOut.delete(giftId);
      clearTimeout(entry.timer);
      restoreGift(entry);
      toast('지금은 연결이 끊겨 선물을 보낼 수 없어요');
      return;
    }
    self.bubble = { text: '🎁 ' + entry.label + ' 선물!', until: performance.now() + BUBBLE_MS };
    closeGift();
  }

  // 보내지 못한 선물을 가방·지갑으로 되돌립니다 (증발 방지)
  function restoreGift(entry) {
    if (!entry) return;
    if (entry.kind === 'coin') {
      addCoins(entry.coins || 0);
      updateWallet();
    } else if (entry.n > 0) {
      bagAddOf(entry.itemKind, entry.item, entry.n);
    }
    persist();
    updateBag();
  }

  /* ------------------------------------------------------------------ 🪑 앉기 · 🛏️ 눕기 */
  // 집 안 의자·소파(앉기)·침대(눕기), 마피아홀 의자, 홀덤펍 스툴, 마을 벤치 앞에서 앉고 누워요.
  // 자세는 서버로 함께 알려 같은 공간의 다른 사람 화면에도 그대로 보입니다.
  function towardDir(fromX, fromY, toX, toY) {
    const dx = toX - fromX, dy = toY - fromY;
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'up' : 'down';
  }

  function seatsHere() {
    const out = [];
    const push = function (s) { out.push(s); };
    if (sceneId === 'outside') {
      scene.objects.forEach(function (o) {
        if (o.kind !== 'bench') return;
        push({ kind: 'sit', x: o.x, y: o.y, lift: 11, dir: 'down', key: 'bench:' + o.x + ',' + o.y });
      });
    } else if (sceneId === 'mafia') {
      scene.objects.forEach(function (o) {
        if (o.kind !== 'mafia_chair') return;
        push({ kind: 'sit', x: o.x, y: o.y, lift: 7, dir: towardDir(o.x, o.y, 9.0, 7.0),
          key: 'mchair:' + o.x + ',' + o.y });
      });
    } else if (sceneId === 'holdem') {
      scene.objects.forEach(function (o) {
        if (o.kind !== 'holdem_stool') return;
        push({ kind: 'sit', x: o.x, y: o.y, lift: 9, dir: towardDir(o.x, o.y, 10.4, 7.6),
          key: 'stool:' + o.x + ',' + o.y });
      });
    } else if (sceneId === 'bakery') {
      scene.objects.forEach(function (o) {
        if (o.kind !== 'chair') return;
        push({ kind: 'sit', x: o.x, y: o.y, lift: 11, dir: 'down', key: 'bchair:' + o.x + ',' + o.y });
      });
    } else if (sceneId === 'jazzbar') {
      // 🥃 재즈바 — 바 스툴과 테이블 의자, 피아노 앞 의자에 앉을 수 있어요.
      // 앉는 방향은 가까운 테이블(피아노)을 바라보게 잡습니다.
      const tables = scene.objects.filter(function (o) { return o.kind === 'jazz_table' || o.kind === 'jazz_piano'; });
      const nearest = function (o) {
        let best = null, bd = 1e9;
        tables.forEach(function (t) {
          const d = Math.hypot(t.x - o.x, t.y - o.y);
          if (d < bd) { bd = d; best = t; }
        });
        return best;
      };
      scene.objects.forEach(function (o) {
        if (o.kind === 'jazz_stool') {
          // 스툴 방석이 높아(25px) 그만큼 올려 앉습니다 — 카운터를 바라보고 앉아요
          push({ kind: 'sit', x: o.x, y: o.y, lift: 24, dir: towardDir(o.x, o.y, 9.0, 6.0),
            key: 'jstool:' + o.x + ',' + o.y });
        } else if (o.kind === 'jazz_chair') {
          const t = nearest(o);
          push({ kind: 'sit', x: o.x, y: o.y, lift: 11,
            dir: t ? towardDir(o.x, o.y, t.x, t.y + (t.kind === 'jazz_piano' ? 0.6 : 0)) : 'down',
            key: 'jchair:' + o.x + ',' + o.y });
        }
      });
    } else if (sceneId !== 'shop') {
      // 집 안 — 내가 놓은 가구 중 앉거나 누울 수 있는 것
      placedFor(sceneId).forEach(function (f) {
        const def = FURN[f.id];
        if (!def || !def.sit) return;
        const span = furnSize(f);
        const cx = f.x + span.w / 2;
        const cy = f.y + span.h / 2;
        const rot = furnRot(f.rot) | 0;
        if (def.sit === 'lie') {
          push({ kind: 'lie', x: cx, y: f.y + span.h - 0.5, lift: 0, dir: 'down', rot: rot,
            key: 'lie:' + f.x + ',' + f.y + ',' + f.id });
        } else {
          // 의자·소파도 놓인 방향(rot)을 따라 앉습니다 — 등받이가 있는 쪽에 몸을 두고 그 반대를 바라봐요
          // (원목 의자(chair)는 rot=1이 오른쪽 보기, rot=3이 왼쪽 보기라 소파와 좌우가 반대입니다)
          const chairSide = f.id === 'chair';
          const dir = rot === 2 ? 'up'
            : rot === 1 ? (chairSide ? 'right' : 'left')
            : rot === 3 ? (chairSide ? 'left' : 'right')
            : 'down';
          const sideY = chairSide ? 0.45 : 0.7;
          const off = rot === 2 ? { x: 0, y: chairSide ? 0.15 : -0.05 }
            : rot === 1 ? { x: chairSide ? 0.1 : -0.1, y: sideY }
            : rot === 3 ? { x: chairSide ? -0.1 : 0.1, y: sideY }
            : { x: 0, y: 0.48 };
          push({ kind: 'sit', x: cx + off.x, y: cy + off.y, lift: 11, dir: dir, rot: rot,
            key: 'sit:' + f.x + ',' + f.y + ',' + f.id + ',' + rot });
        }
      });
    }
    return out;
  }

  function nearSeat() {
    let best = null;
    seatsHere().forEach(function (s) {
      const d = Math.hypot(s.x * TILE - self.x, s.y * TILE - (self.y - 2));
      if (d > SEAT_RADIUS) return;
      if (!best || d < best.d) best = Object.assign({}, s, { d: d });
    });
    return best;
  }

  // 📦 집 안 보관함 상자 앞인지 — 내 집 보관함만 열 수 있습니다
  function isHouseScene(id) { return houseBaseOf(id) !== ''; }

  // 그 집의 업그레이드 단계(1·2·3)
  function houseLevel(id) {
    const base = houseBaseOf(id);
    const n = Math.round(Number(S.levels && S.levels[base]) || 1);
    return Math.max(1, Math.min(3, n));
  }
  // 지금 장면이 내가 꾸밀 수 있는 층인지 (1층·2층·3층 모두)
  function myHouseHere() {
    const base = houseBaseOf(sceneId);
    return base && myHouse() === base ? base : '';
  }

  function canUseBoxHere() {
    if (!isHouseScene(sceneId)) return false;
    return !!S.claims[sceneId] && S.claims[sceneId].nick === S.nickname;
  }

  function nearBox() {
    if (!canUseBoxHere()) return null;
    let best = null;
    placedFor(sceneId).forEach(function (f) {
      if (f.id !== BOX_ID) return;
      const span = furnSize(f);
      const cx = (f.x + span.w / 2) * TILE;
      const cy = (f.y + span.h) * TILE;
      const d = Math.hypot(cx - self.x, cy - (self.y - 2));
      if (d > BOX_RADIUS) return;
      if (!best || d < best.d) best = { f: f, d: d, x: cx, y: cy };
    });
    return best;
  }

  /* ----- 앉은 자세 그림 (20×28) -----
     서 있는 그림의 머리·몸통(0~19행)을 그대로 쓰고, 다리만 무릎을 굽힌 모습으로 다시 그립니다. */
  const poseCache = new Map();

  function avatarPalette(index, outfitId) {
    const list = window.AVATARS || [];
    const base = list[Math.max(0, Math.min(list.length - 1, index | 0))];
    if (!base) return null;
    const p = Object.assign({}, base.pal, { cut: base.cut });
    const o = outfitId ? OUTFIT_BY_ID[outfitId] : null;
    if (o) {
      if (o.pal) Object.assign(p, o.pal);
      if (o.cut) p.cut = o.cut;
    }
    return p;
  }

  function drawSeatLegs(g, pal, view) {
    const LINE = '#3a2a24';
    const P = pal.pants || '#37456c';
    const PD = pal.pantsDark || P;
    const SH = pal.shoe || '#2b2c35';
    const SK = pal.skin || '#f2c8a4';
    const SKD = pal.skinDark || SK;
    const skirt = pal.cut === 'skirt' || pal.cut === 'coat';
    const cells = new Map();
    const flipX = view === 'left';
    const put = function (x, y, col) {
      const px = flipX ? (SPR.width - 1 - x) : x;
      if (px < 0 || px >= SPR.width || y < 0 || y >= SEAT_SPR_H) return;
      cells.set(px + ',' + y, col);
    };
    const box = function (x0, y0, w, h, col) {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, col);
    };
    if (view === 'left' || view === 'right') {
      // 옆모습 — 허벅지가 앞(오른쪽)으로, 정강이가 아래로
      box(7, 20, 8, 2, P);
      box(7, 20, 1, 2, PD);
      box(13, 20, 2, 2, PD);
      box(11, 22, 3, 3, skirt ? SK : P);
      box(11, 22, 1, 3, skirt ? SKD : PD);
      box(10, 25, 5, 2, SH);
      box(14, 25, 1, 2, '#1f2028');
    } else {
      box(6, 20, 8, 2, P);
      box(6, 20, 1, 2, PD);
      box(13, 20, 1, 2, PD);
      box(6, 22, 3, 3, skirt ? SK : P);
      box(11, 22, 3, 3, skirt ? SK : P);
      box(6, 22, 1, 3, skirt ? SKD : PD);
      box(11, 22, 1, 3, skirt ? SKD : PD);
      box(5, 25, 4, 2, SH);
      box(11, 25, 4, 2, SH);
    }
    // 실루엣 외곽선
    const edge = [];
    cells.forEach(function (c, k) {
      const q = k.split(',');
      const x = +q[0], y = +q[1];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        if (!cells.has((x + d[0]) + ',' + (y + d[1]))) edge.push([x + d[0], y + d[1]]);
      });
    });
    g.fillStyle = LINE;
    edge.forEach(function (q) { g.fillRect(q[0], q[1], 1, 1); });
    cells.forEach(function (c, k) {
      const q = k.split(',');
      g.fillStyle = c;
      g.fillRect(+q[0], +q[1], 1, 1);
    });
  }

  function seatedSprite(index, dir, outfitId, hairStyle, hairColor) {
    const list = window.AVATARS || [];
    const i = Math.max(0, Math.min(list.length - 1, index | 0));
    const d = (dir === 'left' || dir === 'right' || dir === 'up') ? dir : 'down';
    const oid = (typeof outfitId === 'string' && OUTFIT_BY_ID[outfitId]) ? outfitId : '';
    const hs = (typeof hairStyle === 'string' && HAIR_STYLE_BY_ID[hairStyle]) ? hairStyle : '';
    const hc = (typeof hairColor === 'string' && HAIR_COLOR_BY_ID[hairColor] && hairColor) ? hairColor : '';
    const key = 'sit:' + i + ':' + oid + ':' + hs + ':' + hc + ':' + d;
    if (poseCache.has(key)) return poseCache.get(key);
    const base = SPR.canvas(i, d, 0, oid, hs, hc);
    const pal = avatarPalette(i, oid) || {};
    const c = document.createElement('canvas');
    c.width = SPR.width;
    c.height = SEAT_SPR_H;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(base, 0, 0, SPR.width, 20, 0, 0, SPR.width, 20);
    drawSeatLegs(g, pal, d);
    poseCache.set(key, c);
    return c;
  }

  // 자리에 맞는 앉는 높이(좌판까지 픽셀) — 다른 사람 자세도 근처 자리에서 알아냅니다
  function seatLiftFor(p) {
    let best = null, bestD = 40;
    seatsHere().forEach(function (s) {
      const d = Math.hypot(s.x * TILE - p.x, s.y * TILE - p.y);
      if (d < bestD) { bestD = d; best = s; }
    });
    if (best) return best.lift;
    return p.pose === 'lie' ? 0 : 11;
  }

  // 테이블 너머(위쪽) 자리에 앉으면 테이블 그림에 가려지지 않도록 그리기 순서를 올립니다
  function seatSortBoost(p) {
    if (p.pose !== 'sit') return 0;
    // 앉은 가구(의자·소파)보다는 나중에 그려야 등받이에 가려지지 않습니다
    let boost = 6;
    scene.objects.forEach(function (o) {
      if (o.kind !== 'mafia_table') return;   // 홀덤 테이블은 낮게 그려 뒤에 앉은 사람의 머리·어깨만 보이게
      const ox = o.x * TILE, oy = o.y * TILE;
      if (oy <= p.y + 4) return;   // 앞쪽(아래) 테이블이면 그대로 가려지는 게 자연스럽습니다
      if (Math.hypot(ox - p.x, oy - p.y) > 110) return;
      boost = Math.max(boost, oy - p.y + 14);
    });
    return boost;
  }

  function drawSeated(p, t) {
    const sp = seatedSprite(p.avatar | 0, p.dir, p.outfit || '', p.hair || '', p.hairColor || '');
    const lift = seatLiftFor(p);
    const ox = Math.round(p.x - SPR.width / 2);
    let oy = Math.round(p.y - lift - 19);
    oy = Math.min(oy, Math.round(p.y) + 2 - 27);
    ctx.fillStyle = 'rgba(40,64,36,.16)';
    ctx.fillRect(Math.round(p.x - 8), Math.round(p.y - 2), 16, 3);
    ctx.drawImage(sp, ox, oy);
    if (p.hat && HAT_SPRITES) {
      const hs = HAT_SPRITES.canvas(p.hat, p.dir);
      if (hs) ctx.drawImage(hs, ox, oy);
    }
  }

  // 누운 자리의 침대가 어느 방향인지 — 0 머리판 위 · 1 오른쪽 · 2 아래 · 3 왼쪽
  // (2×2 침대라 차지하는 칸은 같지만, 베개·머리판 위치가 rot마다 달라집니다)
  function bedRotAt(x, y) {
    let best = null, bestD = 40;
    placedFor(sceneId).forEach(function (f) {
      const def = FURN[f.id];
      if (!def || def.sit !== 'lie') return;
      const span = furnSize(f);
      const cx = (f.x + span.w / 2) * TILE, cy = (f.y + span.h / 2) * TILE;
      const d = Math.hypot(cx - x, cy - y);
      if (d < bestD) { bestD = d; best = f; }
    });
    return best ? (furnRot(best.rot) | 0) : 0;
  }

  function drawLying(p, t) {
    const sp = SPR.canvas(p.avatar | 0, 'down', 0, p.outfit || '', p.hair || '', p.hairColor || '');
    const hs = (p.hat && HAT_SPRITES) ? HAT_SPRITES.canvas(p.hat, 'down') : null;
    // 침대 길이 방향으로, 머리는 베개 쪽에 두고 눕습니다
    const rot = bedRotAt(p.x, p.y);
    const angle = rot === 2 ? Math.PI : rot === 1 ? Math.PI / 2 : rot === 3 ? -Math.PI / 2 : 0;
    const cx = Math.round(p.x);
    const cy = Math.round(p.y - 8);
    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);
    ctx.drawImage(sp, -Math.round(SPR.width / 2), -Math.round(SPR.height / 2));
    if (hs) ctx.drawImage(hs, -Math.round(SPR.width / 2), -Math.round(SPR.height / 2));
    ctx.restore();
    // 살금살금 떼오는 z
    const k = (performance.now() % 2400) / 2400;
    ctx.font = '700 10px ' + FONT_STACK;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.9 * (1 - k)).toFixed(2) + ')';
    ctx.fillText('z', cx + 7 + k * 7, cy - 11 - k * 10);
  }

  // 앉을 때는 자리 위로, 일어날 때는 앞쪽 빈 칸으로
  function freeSpotNear(x, y) {
    if (canStand(x, y)) return { x: x, y: y };
    for (let r = 6; r <= 54; r += 6) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const nx = x + Math.cos(a) * r;
        const ny = y + Math.sin(a) * r;
        if (canStand(nx, ny)) return { x: nx, y: ny };
      }
    }
    return { x: x, y: y };
  }

  function sitOn(seat) {
    if (!seat || !S.joined) return;
    self.pose = seat.kind === 'lie' ? 'lie' : 'sit';
    self.poseKey = seat.key || '';
    self.poseFlip = false;
    self.x = seat.x * TILE;
    self.y = seat.y * TILE;
    if (seat.dir) self.dir = seat.dir;
    self.moving = false;
    self.animT = 0;
    walkPath = null;
    fishing = null;
    net.send({ t: 'pose', k: self.pose, x: Math.round(self.x * 10) / 10, y: Math.round(self.y * 10) / 10 });
    sfx.chat();
    if (self.pose === 'lie') toast('🛏️ 누웠어요 · 움직이면 바로 일어나요');
    else toast('🪑 앉았어요 · 움직이면 바로 일어나요');
    updateActionButton();
  }

  function standUp(silent) {
    if (!self.pose) return;
    const wasLie = self.pose === 'lie';
    self.pose = '';
    self.poseKey = '';
    self.poseFlip = false;
    const spot = freeSpotNear(self.x, self.y + 12);
    self.x = spot.x;
    self.y = spot.y;
    net.send({ t: 'pose', k: '', x: Math.round(self.x * 10) / 10, y: Math.round(self.y * 10) / 10 });
    net.send({ t: 'move', x: Math.round(self.x * 10) / 10, y: Math.round(self.y * 10) / 10, dir: self.dir });
    if (!silent) toast(wasLie ? '🛏️ 일어났어요' : '🪑 일어났어요');
    updateActionButton();
  }

  function renderBook() {
    dom.bookGrid.innerHTML = '';
    ITEMS.forEach(function (def) {
      const got = S.collection.has(def.id);
      const card = document.createElement('div');
      card.className = 'book-card ' + (got ? 'got' : 'locked');

      const wrap = document.createElement('div');
      wrap.className = 'icon-wrap';
      const cv = document.createElement('canvas');
      cv.width = 16; cv.height = 16;
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(ART.itemCanvas(def.icon || def.id), 0, 0);
      wrap.appendChild(cv);

      const txt = document.createElement('div');
      txt.className = 'txt';
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = got ? def.name : '???';
      const where = document.createElement('div');
      where.className = 'where';
      where.textContent = got ? def.where : def.hint;
      const desc = document.createElement('div');
      desc.className = 'desc';
      desc.textContent = got ? def.desc : '아직 찾지 못했어요.';
      txt.appendChild(name); txt.appendChild(where); txt.appendChild(desc);

      card.appendChild(wrap);
      card.appendChild(txt);
      dom.bookGrid.appendChild(card);
    });
    dom.bookCount.textContent = String(S.collection.size);
    dom.bookHintText.textContent = S.collection.size >= TOTAL_ITEMS
      ? '도감을 모두 채웠어요!'
      : '가까이 가면 [줍기!]가 밝아져요';
  }

  function openBook() {
    S.bookOpen = true;
    dom.bookModal.hidden = false;
    setBookTab('items');
  }
  function closeBook() { S.bookOpen = false; dom.bookModal.hidden = true; }

  dom.btnBook.addEventListener('click', openBook);
  dom.bookClose.addEventListener('click', closeBook);
  dom.bookModal.addEventListener('click', function (e) { if (e.target === dom.bookModal) closeBook(); });

  /* ------------------------------------------------------------------ 마을 지도(미니맵) */
  const MAP_W = SCENES.outside.width, MAP_H = SCENES.outside.height;
  const MAP_TILE_COLOR = {
    '.': '#8fca7c', '#': '#c9a97a', '=': '#d2cab6', '~': '#93cbe9', 'b': '#b58a5a',
    ':': '#e9daa9', 'v': '#a87f4f', 'V': '#e2c766'
  };
  const MAP_WALL = { cream: '#f6e9cf', butter: '#f7e3b4', mint: '#d5e8d3', rose: '#f3dcd6', sky: '#dbe7f2', lilac: '#e8dcee' };
  const MAP_ROOF = { terracotta: '#d4785c', slate: '#8b98a6', moss: '#9cbb85', plum: '#9b6a86' };
  let mapOpen = false;
  let mapRaf = 0;

  function mapRR(g, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  function mapBuildingText(o) {
    if (o.kind === 'bakery') return '빵집';
    if (o.kind === 'shop') return '잡화점';
    if (o.kind === 'workshop') return '🪑 공방';
    if (o.kind === 'shelter') return '🐾 분양소';
    if (o.kind === 'mafia_hall') return '🕵️ 마피아방';
    if (o.kind === 'holdem_pub') return '♠️ 홀덤펍';
    if (o.kind === 'salon') return '💇 미용실';
    if (o.kind === 'jazzbar') return '🥃 로우 타이드';
    const n = HOUSE_IDS.indexOf(o.id) + 1;
    const c = S.claims[o.id];
    // 지도 라벨은 좁아서 괄호가 붙은 이름은 앞부분만 씁니다
    const owner = (c && c.nick) ? String(c.nick).replace(/\s*\([^)]*\)\s*/g, ' ').trim().slice(0, 6) : '빈집';
    return '집' + n + ' · ' + owner;
  }

  function mapIndoorAnchor(id) {
    const o = SCENES.outside.objects.filter(function (x) { return x.scene === id; })[0];
    if (!o) return null;
    const at = o.doorAt || o;
    return { x: at.x, y: at.y };
  }

  // 야외면 내 좌표에, 실내면 그 건물 문 앞에 마커를 둡니다.
  function mapMarker() {
    if (sceneId === 'outside') return { x: self.x / TILE, y: self.y / TILE, inside: false };
    const at = mapIndoorAnchor(sceneId);
    if (at) return { x: at.x, y: at.y, inside: true };
    return { x: SCENES.outside.spawn.x, y: SCENES.outside.spawn.y, inside: false };
  }

  function mapWhereText() {
    if (sceneId === 'outside') {
      const tx = self.x / TILE, ty = self.y / TILE;
      if (ty >= 50) return '현재 위치: 🌊 바다 낚시터';
      if (tx >= 33 && tx <= 45 && ty >= 40 && ty <= 45) return '현재 위치: 💇 미용실 앞';
      if (ty >= 44) return '현재 위치: 🏖️ 남쪽 해변';
      if (tx >= 20 && tx <= 29 && ty >= 35 && ty <= 41) return '현재 위치: 🐄 목장';
      if (tx < 22 && ty > 28) return '현재 위치: 연못가';
      if (tx >= 12 && tx <= 21 && ty >= 20 && ty <= 26) return '현재 위치: 🌱 서쪽 밭';
      if (tx >= 22 && tx <= 31 && ty >= 26 && ty <= 33) return '현재 위치: 🌾 밀밭 앞';
      if (tx >= 23 && tx <= 41 && ty >= 13 && ty <= 26) return '현재 위치: 마을 광장';
      // 🌙 오른쪽 맨 위 구석 ‘밤 거리’ — 홀덤펍·마피아 회관 (2026-12-18)
      if (tx >= 44 && ty <= 13.5) return '현재 위치: 🌙 밤 거리';
      if (ty < 13) return '현재 위치: 마을 북쪽 길';
      return '현재 위치: 마을 길';
    }
    const sc = SCENES[sceneId];
    return '현재 위치: ' + (sc && sc.name ? sc.name : '건물') + ' 안';
  }

  function drawMapFrame() {
    const cv = dom.mapCanvas;
    if (!cv || !mapOpen) return;
    const g = cv.getContext('2d');
    const cssW = cv.clientWidth || 320;
    const cssH = cv.clientHeight || Math.round(cssW * MAP_H / MAP_W);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.round(cssW * ratio), bh = Math.round(cssH * ratio);
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, cssW, cssH);

    const sc = Math.min(cssW / MAP_W, cssH / MAP_H);
    const ox = (cssW - MAP_W * sc) / 2, oy = (cssH - MAP_H * sc) / 2;
    const outside = SCENES.outside;

    g.fillStyle = '#7bb56c';
    g.fillRect(0, 0, cssW, cssH);

    // 땅 — 길·광장·연못·밭을 타일 그대로 옮깁니다
    for (let y = 0; y < MAP_H; y++) {
      const row = outside.map[y] || '';
      for (let x = 0; x < MAP_W; x++) {
        const ch = row[x] || '.';
        g.fillStyle = MAP_TILE_COLOR[ch] || MAP_TILE_COLOR['.'];
        g.fillRect(ox + x * sc - 0.35, oy + y * sc - 0.35, sc + 0.7, sc + 0.7);
      }
    }

    // 나무·벚꽃나무는 작은 점으로
    outside.objects.forEach(function (o) {
      if (o.kind !== 'tree' && o.kind !== 'cherry') return;
      const cx = ox + o.x * sc, cy = oy + (o.y - 0.5) * sc;
      g.fillStyle = o.kind === 'cherry' ? '#e6a8bd' : (o.size === 'big' ? '#5f9a56' : '#6fae62');
      g.beginPath();
      g.arc(cx, cy, Math.max(1.3, sc * (o.size === 'big' ? 0.95 : 0.68)), 0, Math.PI * 2);
      g.fill();
    });

    // 우물·우체통
    outside.objects.forEach(function (o) {
      if (o.kind === 'well') {
        g.fillStyle = '#b9b3a6';
        g.beginPath(); g.arc(ox + o.x * sc, oy + (o.y - 0.3) * sc, Math.max(1.6, sc * 0.8), 0, Math.PI * 2); g.fill();
        g.fillStyle = '#7fb3d4';
        g.beginPath(); g.arc(ox + o.x * sc, oy + (o.y - 0.3) * sc, Math.max(0.9, sc * 0.45), 0, Math.PI * 2); g.fill();
      } else if (o.kind === 'postbox') {
        g.fillStyle = '#d4544a';
        g.fillRect(ox + o.x * sc - Math.max(1, sc * 0.4), oy + (o.y - 1) * sc, Math.max(2, sc * 0.8), Math.max(2, sc * 0.8));
      }
    });

    const labels = [];
    // 건물 — 지붕·벽·문을 작게 그립니다
    outside.objects.forEach(function (o) {
      if (o.kind !== 'house' && o.kind !== 'bakery' && o.kind !== 'shop' && o.kind !== 'workshop' && o.kind !== 'mafia_hall' && o.kind !== 'holdem_pub' && o.kind !== 'shelter' && o.kind !== 'salon' && o.kind !== 'jazzbar') return;
      const big = o.kind !== 'house';
      const w = big ? 7.6 : 6.2;
      const h = big ? 4.6 : 3.8;
      const x0 = ox + (o.x - w / 2) * sc, y0 = oy + (o.y - h) * sc;
      const ww = w * sc, hh = h * sc;
      g.fillStyle = 'rgba(40,32,22,.18)';
      mapRR(g, x0 + 1, y0 + 1.6, ww, hh, Math.max(2, sc * 0.55));
      g.fill();
      g.fillStyle = o.kind === 'mafia_hall' ? '#4a4254' : (o.kind === 'holdem_pub' ? '#6d4034' : (o.kind === 'jazzbar' ? '#4b3a32' : (o.kind === 'shelter' ? '#f4e6cd' : (o.kind === 'salon' ? '#fbeade' : (o.kind === 'workshop' ? '#d8b98e' : (MAP_WALL[o.wall] || '#f6e9cf'))))));
      mapRR(g, x0, y0, ww, hh, Math.max(2, sc * 0.55));
      g.fill();
      if (o.kind === 'jazzbar') {
        // 평지붕 네모 건물 — 뾰족한 지붕 없이 지붕선만 얇은 네모 띠로 (2026-12-17)
        g.fillStyle = '#333c40';
        g.fillRect(x0 - sc * 0.3, y0 - sc * 0.5, ww + sc * 0.6, Math.max(1.6, sc * 0.7));
        g.fillStyle = '#ffce7a';
        g.fillRect(x0 + ww * 0.22, y0 + hh * 0.42, sc * 0.9, sc * 0.7);
        labels.push({ x: o.x, y: o.y + 1.5, text: mapBuildingText(o), kind: 'jazzbar' });
        return;
      }
      g.fillStyle = o.kind === 'bakery' ? '#d4785c'
        : o.kind === 'mafia_hall' ? '#8c3034'
        : o.kind === 'holdem_pub' ? '#2f4a3a'
        : o.kind === 'shelter' ? '#5f9887'
        : o.kind === 'salon' ? '#f0aab2'
        : o.kind === 'workshop' ? '#7d5334'
        : (MAP_ROOF[o.roof] || '#d4785c');
      g.beginPath();
      g.moveTo(x0 - sc * 0.5, y0 + hh * 0.44);
      g.lineTo(x0 + ww / 2, y0 - sc * 0.7);
      g.lineTo(x0 + ww + sc * 0.5, y0 + hh * 0.44);
      g.closePath();
      g.fill();
      g.fillStyle = '#8a6a48';
      g.fillRect(x0 + ww / 2 - sc * 0.45, y0 + hh - sc * 1.25, sc * 0.9, sc * 1.25);
      labels.push({ x: o.x, y: o.y + (o.kind === 'holdem_pub' ? 2.9 : big ? 1.6 : 1.35), text: mapBuildingText(o), mine: !!S.claims[o.id] && S.claims[o.id].nick === S.nickname });
    });

    // 밀밭·서쪽 밭·목장·연못 라벨
    labels.push({ x: 26.6, y: 29.6, text: '밀밭', kind: 'field' });
    labels.push({ x: 16.8, y: 19.4, text: '🌱 밭', kind: 'plot' });
    labels.push({ x: 9.8, y: 35.2, text: '연못 · 낚시터', kind: 'pond' });
    // 🏖️ 남쪽 해변과 바다
    labels.push({ x: 15.0, y: 47.4, text: '🏖️ 해변', kind: 'beach' });
    labels.push({ x: 48.0, y: 53.0, text: '🌊 바다', kind: 'sea' });
    // 🐄 목장 — 울타리 우리를 작게 그리고 이름표를 붙입니다
    const rx0 = ox + 21 * sc, ry0 = oy + 36 * sc, rw = 8 * sc, rh = 5 * sc;
    g.fillStyle = 'rgba(246,226,186,.75)';
    g.fillRect(rx0, ry0, rw, rh);
    g.strokeStyle = '#a87f4f';
    g.lineWidth = Math.max(1, sc * 0.35);
    g.strokeRect(rx0, ry0, rw, rh);
    labels.push({ x: 33.4, y: 38.9, text: '🐄 목장', kind: 'ranch' });

    const fs = Math.max(8, Math.min(10.5, Math.round(sc * 1.6)));
    g.font = '800 ' + fs + 'px ' + FONT_STACK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    labels.forEach(function (lb) {
      const cx = ox + lb.x * sc, cy = oy + lb.y * sc;
      const tw = g.measureText(lb.text).width;
      const pw = tw + fs * 0.9, ph = fs + 5;
      g.fillStyle = lb.mine ? 'rgba(255,244,214,.96)' : 'rgba(255,250,241,.92)';
      mapRR(g, cx - pw / 2, cy - ph / 2, pw, ph, ph / 2);
      g.fill();
      g.fillStyle = lb.mine ? '#a05a1e' : '#4a4034';
      g.fillText(lb.text, cx, cy + 0.5);
    });

    // 🏃 술래잡기 — 참가자 위치를 점으로 (술래는 붉은 점 · 도망자는 주황 점)
    const tagDots = tagMapDots();
    if (tagDots.length) {
      tagDots.forEach(function (d) {
        const cx = ox + d.x * sc, cy = oy + d.y * sc;
        g.fillStyle = '#fffaf0';
        g.beginPath(); g.arc(cx, cy, Math.max(3.6, sc * 1.2), 0, Math.PI * 2); g.fill();
        g.fillStyle = d.tagger ? '#c81e1e' : '#f0862f';
        g.beginPath(); g.arc(cx, cy, Math.max(2.5, sc * 0.88), 0, Math.PI * 2); g.fill();
      });
      // 이름표는 점 위에 작은 글씨로 — 겹치면 뒤엣것은 생략합니다
      const placedLabels = [];
      tagDots.forEach(function (d) {
        const cx = ox + d.x * sc, cy = oy + d.y * sc;
        const text = (d.tagger ? '👹 ' : '') + (d.nick || '이웃');
        g.font = '800 9px ' + FONT_STACK;
        const tw = g.measureText(text).width + 6;
        const lx = cx, ly = cy - Math.max(8, sc * 1.6) - 4;
        if (placedLabels.some(function (q) { return Math.abs(q.x - lx) < (q.w + tw) / 2 && Math.abs(q.y - ly) < 10; })) return;
        placedLabels.push({ x: lx, y: ly, w: tw });
        g.fillStyle = d.tagger ? 'rgba(200,30,30,.92)' : 'rgba(122,78,26,.88)';
        mapRR(g, lx - tw / 2, ly - 6, tw, 12, 6);
        g.fill();
        g.fillStyle = '#fff8ec';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(text, lx, ly + 0.5);
      });
      // 범례
      const legend = '👹 술래  ·  😱 도망자';
      g.font = '800 9.5px ' + FONT_STACK;
      const lw = g.measureText(legend).width + 14;
      g.fillStyle = 'rgba(255,250,241,.94)';
      mapRR(g, 6, cssH - 24, lw, 18, 9);
      g.fill();
      g.fillStyle = '#8a3a24';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(legend, 13, cssH - 14.5);
    }

    // 현재 내 위치 — 반짝이는 마커
    const mk = mapMarker();
    const mx = ox + mk.x * sc, my = oy + mk.y * sc;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 360);
    g.fillStyle = 'rgba(224,90,86,' + (0.14 + 0.2 * pulse).toFixed(2) + ')';
    g.beginPath(); g.arc(mx, my, sc * 1.4 + pulse * sc * 0.8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e05a56';
    g.strokeStyle = '#fffaf0';
    g.lineWidth = Math.max(1, sc * 0.28);
    g.beginPath(); g.arc(mx, my, Math.max(2.2, sc * 0.8), 0, Math.PI * 2); g.fill(); g.stroke();
    const lbl = '나';
    g.font = '900 ' + fs + 'px ' + FONT_STACK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const nw = g.measureText(lbl).width + fs * 0.9, nh = fs + 5;
    // 야외면 점 위에, 실내면 점 오른쪽에 "나"를 붙여 건물 라벨과 겹치지 않게 합니다.
    const nx = mk.inside ? mx + sc * 1.6 + nw / 2 : mx;
    const ny = mk.inside ? my - sc * 0.1 : my - sc * 2.6 - nh / 2;
    g.fillStyle = '#e05a56';
    mapRR(g, nx - nw / 2, ny - nh / 2, nw, nh, nh / 2);
    g.fill();
    g.fillStyle = '#fffaf0';
    g.fillText(lbl, nx, ny + 0.5);

    const where = mapWhereText();
    const whereText = tagMapDots().length ? where + ' · 🏃 술래잡기 참가자 표시' : where;
    if (dom.mapWhere.textContent !== whereText) dom.mapWhere.textContent = whereText;
  }

  function mapLoop() {
    if (!mapOpen) return;
    drawMapFrame();
    mapRaf = requestAnimationFrame(mapLoop);
  }

  function openMap() {
    if (!S.joined) { toast('마을에 들어가면 지도를 볼 수 있어요'); return; }
    mapOpen = true;
    S.mapOpen = true;
    dom.mapModal.hidden = false;
    walkPath = null;
    drawMapFrame();
    if (!mapRaf) mapRaf = requestAnimationFrame(mapLoop);
  }

  function closeMap() {
    mapOpen = false;
    S.mapOpen = false;
    dom.mapModal.hidden = true;
    if (mapRaf) { cancelAnimationFrame(mapRaf); mapRaf = 0; }
  }

  dom.btnMap.addEventListener('click', openMap);
  dom.mapClose.addEventListener('click', closeMap);
  dom.mapModal.addEventListener('click', function (e) { if (e.target === dom.mapModal) closeMap(); });

  /* ------------------------------------------------------------------ 축하 */
  let confetti = [];

  function celebrate() {
    S.celebrating = true;
    dom.celebrate.hidden = false;
    sfx.fanfare();
    confetti = [];
    for (let i = 0; i < 90; i++) {
      confetti.push({
        x: Math.random() * viewW,
        y: -20 - Math.random() * viewH * 0.5,
        vx: (Math.random() - 0.5) * 40,
        vy: 60 + Math.random() * 90,
        spin: Math.random() * 6,
        size: 3 + Math.floor(Math.random() * 4),
        color: ['#e4715a', '#f2c94c', '#6cbb6e', '#6fb3d8', '#f08fa6', '#fff6e6'][i % 6]
      });
    }
  }

  dom.celebrateClose.addEventListener('click', function () {
    dom.celebrate.hidden = true;
    S.celebrating = false;
  });

  /* ------------------------------------------------------------------ 캐릭터 선택 */
  function buildAvatarList(container, selected, onPick, locked) {
    container.innerHTML = '';
    container.classList.toggle('locked', !!locked);
    window.AVATARS.forEach(function (av, i) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'avatar-opt';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(i === selected));
      b.dataset.index = String(i);
      const cv = document.createElement('canvas');
      cv.width = SPR.width; cv.height = SPR.height;
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(SPR.preview(i), 0, 0);
      const label = document.createElement('small');
      label.textContent = av.name;
      b.appendChild(cv);
      b.appendChild(label);
      b.addEventListener('click', function () {
        if (locked) {
          toast('아바타 변경권이 없어요. 🪙 지갑이나 동네 잡화점에서 사야 바꿀 수 있어요');
          return;
        }
        Array.prototype.forEach.call(container.children, function (c) { if (c !== b) c.setAttribute('aria-checked', 'false'); });
        b.setAttribute('aria-checked', 'true');
        onPick(i);
      });
      container.appendChild(b);
    });
  }

  let entryAvatar = S.avatar;
  buildAvatarList(dom.avatarList, entryAvatar, function (i) { entryAvatar = i; });
  dom.nickInput.value = S.nickname;
  if (!S.nickname) setTimeout(function () { try { dom.nickInput.focus({ preventScroll: true }); } catch (e) {} }, 350);

  let editAvatar = S.avatar;

  // 마을에 들어가기 — 처음 입장과 저장된 캐릭터로 들어오는 재접속이 같은 길을 씁니다.
  function joinVillage(nick, avatar, again) {
    const beforeNick = S.nickname;
    S.nickname = nick;
    // 입장 화면에서 다른 이름으로 들어와도 예전 이름을 기억해 둡니다(집 승계용).
    if (beforeNick && beforeNick !== nick) pushNickHistory(beforeNick);
    S.avatar = avatar;
    self.nickname = nick;
    self.avatar = avatar;
    self.hat = S.hat;
    self.outfit = S.outfit;
    self.hair = S.hair;
    self.hairColor = S.hairColor;
    syncSelfPet();
    self.x = scene.spawn.x * TILE;
    self.y = scene.spawn.y * TILE;
    self.dir = 'down';
    persist();
    dom.entry.style.display = 'none';
    document.getElementById('app').classList.remove('intro-mode');
    S.joined = true;
    updateBag();
    updateQuestHud();
    appendChat({
      system: true,
      text: again
        ? nick + '님, 다시 오셨네요. 저장해 둔 캐릭터로 들어왔어요.'
        : '소소한 동네 마을에 왔어요. 천천히 둘러보세요.'
    });
    setChatOpen(false);
    net.connect();
    if (seenVersion() !== APP_VERSION) {
      rememberSeenVersion();
      openUpdate();
    }
    // 첫 소리 재생을 위해 오디오 준비
    sfx.chat();
  }

  function startGame() {
    const nick = (dom.nickInput.value || '').trim().replace(/\s+/g, ' ').slice(0, 10);
    if (!nick) {
      toast('닉네임을 적어 주세요');
      dom.nickInput.focus();
      return;
    }
    joinVillage(nick, entryAvatar, false);
    setTimeout(function () {
      const touch = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 820;
      toast(touch ? '화면을 눌러 걷고, 오른쪽 아래 버튼으로 다녀 보세요' : '방향키로 걷고, Space로 줍거나 들어가요');
    }, 700);
  }

  dom.enterBtn.addEventListener('click', startGame);
  dom.nickInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); startGame(); }
  });

  /* ------------------------------------------------------------------ 캐릭터 변경 */
  /* ------------------------------------------------------------------ 캐릭터 변경 (변경권 필요) */
  function ticketCount(kind) {
    return Math.max(0, Math.floor((S.tickets && S.tickets[kind]) || 0));
  }

  // 내 캐릭터 창을 현재 상태(보유 변경권·저장된 닉네임/아바타)에 맞춰 그립니다.
  function renderAvatarModal() {
    const nickT = ticketCount('nick');
    const avT = ticketCount('avatar');
    const nickLocked = nickT <= 0;
    const avatarLocked = avT <= 0;

    dom.ticketNick.textContent = String(nickT);
    dom.ticketAvatar.textContent = String(avT);

    dom.editNickInput.value = S.nickname;
    dom.editNickInput.disabled = nickLocked;
    dom.nickLockTag.hidden = !nickLocked;
    dom.nickNote.hidden = false;
    dom.nickNote.textContent = nickLocked
      ? '닉네임 변경권이 없어요. 🪙 지갑이나 동네 잡화점에서 사면 바꿀 수 있어요.'
      : '저장하면 닉네임 변경권 1장을 써요 (남은 ' + nickT + '장).';

    dom.avatarLockTag.hidden = !avatarLocked;
    dom.avatarNote.hidden = false;
    dom.avatarNote.textContent = avatarLocked
      ? '아바타 변경권이 없어요. 🪙 지갑이나 동네 잡화점에서 사면 바꿀 수 있어요.'
      : '저장하면 아바타 변경권 1장을 써요 (남은 ' + avT + '장).';

    dom.ticketNote.hidden = !(nickLocked || avatarLocked);

    editAvatar = S.avatar;
    buildAvatarList(dom.editAvatarList, editAvatar, function (i) { editAvatar = i; }, avatarLocked);
    renderHatList();
    renderOutfitList();
    renderPetList();
  }

  /* ----- 🎩 모자·액세서리 — 변경권 없이 언제든 쓰고 벗기 */
  function hatName(id) { return (HAT_BY_ID[id] || {}).name || '모자'; }

  // 모자를 쓰거나(보유 중인 것만) 벗깁니다(id를 '' 로). 서버에도 바로 알려 다른 사람 화면에 보이게 합니다.
  function equipHat(id) {
    const next = (typeof id === 'string' && S.hats.has(id)) ? id : '';
    const changed = next !== S.hat;
    S.hat = next;
    self.hat = next;
    persist();
    net.send({ t: 'update', hat: next, prevNicks: S.nickHistory });
    renderHatListIfOpen();
    return changed;
  }

  function renderHatList() {
    if (!dom.hatList) return;
    dom.hatList.innerHTML = '';
    const owned = HATS.filter(function (h) { return S.hats.has(h.id); });
    const opts = [{ id: '', name: '쓰지 않음' }].concat(owned.map(function (h) {
      return { id: h.id, name: h.name };
    }));
    opts.forEach(function (o) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hat-opt';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String((S.hat || '') === o.id));
      b.setAttribute('aria-label', o.name);
      b.dataset.hat = o.id;
      const cv = document.createElement('canvas');
      const src = HAT_SPRITES ? HAT_SPRITES.worn(o.id || null, S.avatar, 'down', S.outfit, S.hair, S.hairColor) : null;
      cv.width = src ? src.width : 20;
      cv.height = src ? src.height : 26;
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      if (src) g.drawImage(src, 0, 0);
      b.appendChild(cv);
      const label = document.createElement('small');
      label.textContent = o.name;
      b.appendChild(label);
      b.addEventListener('click', function () {
        const was = S.hat;
        equipHat(o.id);
        if (S.hat !== was) {
          sfx.pickup();
          toast(S.hat
            ? '🎩 ' + hatName(S.hat) + josa(hatName(S.hat), '을', '를') + ' 썼어요'
            : '🎩 모자를 벗었어요');
        }
      });
      dom.hatList.appendChild(b);
    });
    if (dom.hatNote) {
      dom.hatNote.textContent = owned.length
        ? '가진 모자를 누르면 바로 쓰고, [쓰지 않음]을 누르면 벗어요. 변경권은 들지 않아요.'
        : '아직 가진 모자가 없어요. 동네 잡화점 "사기" 탭에서 모자를 사거나, 빵집 퀘스트를 깨면 요리사 모자, 마피아 게임을 5판 마치면 마피아 모자를 받아요.';
    }
  }

  function renderHatListIfOpen() {
    if (S.avatarOpen) renderHatList();
  }

  /* ----- 👕 의상(옷장) — 변경권 없이 언제든 갈아입기 */
  function outfitName(id) { return (OUTFIT_BY_ID[id] || {}).name || '의상'; }

  // 의상을 입거나(보유 중인 것만) 기본 복장(id '')으로 돌립니다. 서버에도 바로 알려 다른 사람 화면에 보이게 합니다.
  function equipOutfit(id) {
    const next = (typeof id === 'string' && S.outfits.has(id)) ? id : '';
    const changed = next !== S.outfit;
    S.outfit = next;
    self.outfit = next;
    persist();
    net.send({ t: 'update', outfit: next, prevNicks: S.nickHistory });
    renderOutfitListIfOpen();
    renderHatListIfOpen();   // 모자 미리보기도 지금 옷을 입은 모습으로 다시 그립니다
    return changed;
  }

  function renderOutfitList() {
    if (!dom.outfitList) return;
    dom.outfitList.innerHTML = '';
    const owned = OUTFITS.filter(function (o) { return S.outfits.has(o.id); });
    const opts = [{ id: '', name: '기본 복장' }].concat(owned.map(function (o) {
      return { id: o.id, name: o.name };
    }));
    opts.forEach(function (o) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hat-opt outfit-opt';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String((S.outfit || '') === o.id));
      b.setAttribute('aria-label', o.name);
      b.dataset.outfit = o.id;
      const cv = document.createElement('canvas');
      const src = SPR.lookPreview(S.avatar, o.id, S.hair, S.hairColor, 'down');
      cv.width = src ? src.width : 20;
      cv.height = src ? src.height : 26;
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      if (src) g.drawImage(src, 0, 0);
      // 지금 쓴 모자까지 함께 보여 줍니다
      if (S.hat && HAT_SPRITES) {
        const hs = HAT_SPRITES.canvas(S.hat, 'down');
        if (hs) g.drawImage(hs, 0, 0);
      }
      b.appendChild(cv);
      const label = document.createElement('small');
      label.textContent = o.name;
      b.appendChild(label);
      b.addEventListener('click', function () {
        const was = S.outfit;
        equipOutfit(o.id);
        if (S.outfit !== was) {
          sfx.pickup();
          toast(S.outfit
            ? '👕 ' + outfitName(S.outfit) + josa(outfitName(S.outfit), '을', '를') + ' 입었어요'
            : '👕 기본 복장으로 돌아갔어요');
        }
      });
      dom.outfitList.appendChild(b);
    });
    if (dom.outfitNote) {
      dom.outfitNote.textContent = owned.length
        ? '가진 의상을 누르면 바로 갈아입고, [기본 복장]을 누르면 원래 옷으로 돌아가요. 변경권은 들지 않아요.'
        : '아직 가진 의상이 없어요. 동네 잡화점 "사기" 탭의 👕 의상에서 사면 여기서 갈아입을 수 있어요.';
    }
  }

  function renderOutfitListIfOpen() {
    if (S.avatarOpen) renderOutfitList();
  }

  /* ------------------------------------------------------------------ 💇 동네 미용실
   * 머리 모양 15종(기본 6 + 새 6 + 남자 머리 3)과 머리색 10색을 미리보기로 보며 바로 바꿉니다.
   * 바꾼 모습은 localStorage에 남고, 서버로도 알려 같은 마을 사람 화면에 바로 보입니다.
   * 시술비는 SALON_PRICE(=0) — 지금은 오픈 기념 무료, 값을 올리면 잔액 부족 안내가 함께 동작합니다.
   */
  let salonOpen = false;
  let salonDraftStyle = '';
  let salonDraftColor = '';

  function baseHairStyle(index) {
    const a = window.AVATARS[Math.max(0, Math.min(window.AVATARS.length - 1, index | 0))] || {};
    return a.hair || '';
  }

  // 저장된 값이 ''이면 아바타 기본 머리를 쓰는 중입니다.
  function currentHairStyle() { return S.hair || baseHairStyle(S.avatar); }

  function hairStyleName(id) {
    if (!id) return '기본 머리';
    return (HAIR_STYLE_BY_ID[id] || {}).name || '기본 머리';
  }
  function hairColorName(id) {
    if (!id) return '원래 머리색';
    return (HAIR_COLOR_BY_ID[id] || {}).name || '원래 머리색';
  }

  // 지금(또는 고른) 머리·옷·모자까지 그대로 그린 내 캐릭터 캔버스
  function lookCanvas(styleId, colorId, dir, frame, px) {
    const src = SPR.lookPreview(S.avatar, S.outfit, styleId || '', colorId || '', dir || 'down', frame || 0);
    const cv = document.createElement('canvas');
    cv.width = src.width; cv.height = src.height;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0);
    if (S.hat && HAT_SPRITES) {
      const hs = HAT_SPRITES.canvas(S.hat, dir || 'down');
      if (hs) g.drawImage(hs, 0, 0);
    }
    if (px) {
      cv.style.width = px + 'px';
      cv.style.height = Math.round(px * cv.height / cv.width) + 'px';
      cv.style.imageRendering = 'pixelated';
    }
    return cv;
  }

  function renderSalonPreview() {
    if (dom.salonPreview) {
      dom.salonPreview.innerHTML = '';
      dom.salonPreview.appendChild(lookCanvas(salonDraftStyle, salonDraftColor, 'down', 0, 132));
    }
    if (dom.salonStyleName) {
      dom.salonStyleName.textContent = hairStyleName(salonDraftStyle) + ' · ' + hairColorName(salonDraftColor);
    }
  }

  function renderSalon() {
    if (!dom.salonModal || dom.salonModal.hidden) return;
    if (dom.salonCoins) dom.salonCoins.textContent = '🪙 ' + S.coins;
    const free = (SALON_PRICE.style || 0) <= 0 && (SALON_PRICE.color || 0) <= 0;
    if (dom.salonNote) {
      dom.salonNote.textContent = free
        ? '지금은 미용실 오픈 기념으로 머리 모양·색을 무료로 바꿀 수 있어요. 고르면 바로 적용돼요!'
        : '한 번 바꿀 때 ' + Math.max(SALON_PRICE.style || 0, SALON_PRICE.color || 0) + '코인이 들어요.';
    }
    renderSalonPreview();

    // 머리 모양 15종 — 지금 색으로 그린 작은 미리보기
    if (dom.salonStyleList) {
      dom.salonStyleList.innerHTML = '';
      HAIR_STYLES.forEach(function (st) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hair-opt';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(currentHairStyle() === st.id));
        b.setAttribute('aria-label', st.name);
        b.dataset.hair = st.id;
        b.appendChild(lookCanvas(st.id, salonDraftColor, 'down', 0, 44));
        const t = document.createElement('small');
        t.textContent = st.name;
        b.appendChild(t);
        b.addEventListener('click', function () { equipHair(st.id); });
        dom.salonStyleList.appendChild(b);
      });
    }

    // 머리색 10색 + 원래 머리색
    if (dom.salonColorList) {
      dom.salonColorList.innerHTML = '';
      HAIR_COLORS.forEach(function (col) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hair-color';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String((S.hairColor || '') === col.id));
        b.setAttribute('aria-label', col.name);
        b.dataset.hairColor = col.id || 'base';
        const sw = document.createElement('i');
        sw.className = 'swatch';
        if (col.base) {
          sw.style.background = 'linear-gradient(135deg,' + col.light + ' 0%,' + col.base + ' 55%,' + col.dark + ' 100%)';
        } else {
          const own = (window.AVATARS[S.avatar] || { pal: {} }).pal.hair || '#4a3222';
          sw.style.background = 'linear-gradient(135deg,#e8e0d4 0%,' + own + ' 60%,#3a2a24 100%)';
        }
        b.appendChild(sw);
        const t = document.createElement('small');
        t.textContent = col.name;
        b.appendChild(t);
        b.addEventListener('click', function () { equipHairColor(col.id); });
        dom.salonColorList.appendChild(b);
      });
    }
  }

  // 고른 머리 모양·색을 실제로 적용하고 서버·로컬 저장에 남깁니다.
  function applySalonLook(styleId, colorId) {
    const styleChanged = (styleId || '') !== (S.hair || '') && styleId !== currentHairStyle();
    const colorChanged = (colorId || '') !== (S.hairColor || '');
    if (!styleChanged && !colorChanged) return false;
    const fee = Math.max(styleChanged ? (SALON_PRICE.style || 0) : 0, colorChanged ? (SALON_PRICE.color || 0) : 0);
    if (fee > 0) {
      if (S.coins < fee) {
        toast('코인이 모자라요 · 시술비 ' + fee + '코인 (내 지갑 🪙 ' + S.coins + ')');
        return false;
      }
      S.coins -= fee;
      updateWallet();
    }
    S.hair = HAIR_STYLE_BY_ID[styleId] ? styleId : '';
    S.hairColor = HAIR_COLOR_BY_ID[colorId] ? colorId : '';
    salonDraftStyle = currentHairStyle();
    salonDraftColor = S.hairColor || '';
    self.hair = S.hair;
    self.hairColor = S.hairColor;
    persist();
    net.send({ t: 'update', hair: S.hair, hairColor: S.hairColor, prevNicks: S.nickHistory });
    renderSalon();
    renderHatListIfOpen();
    renderOutfitListIfOpen();
    return true;
  }

  function equipHair(styleId) {
    const before = currentHairStyle();
    if (!applySalonLook(styleId, salonDraftColor)) return;
    sfx.pickup();
    if (currentHairStyle() !== before) toast('💇 ' + hairStyleName(styleId) + ' 머리로 바꿨어요');
    else toast('💇 머리 모양을 그대로 두었어요');
  }

  function equipHairColor(colorId) {
    if (!applySalonLook(salonDraftStyle, colorId)) return;
    sfx.pickup();
    toast('🎨 머리색을 ' + hairColorName(colorId) + '(으)로 바꿨어요');
  }

  function resetSalonLook() {
    salonDraftStyle = baseHairStyle(S.avatar);
    if (!applySalonLook('', '')) { renderSalon(); return; }
    sfx.pickup();
    toast('💇 처음 머리로 돌아갔어요');
  }

  function openSalon() {
    if (!S.joined || !dom.salonModal) return false;
    salonDraftStyle = currentHairStyle();
    salonDraftColor = S.hairColor || '';
    dom.salonModal.hidden = false;
    salonOpen = true;
    walkPath = null;
    setChatOpen(false);
    renderSalon();
    return true;
  }

  function closeSalon() {
    if (!dom.salonModal) return;
    dom.salonModal.hidden = true;
    salonOpen = false;
  }


  dom.btnAvatar.addEventListener('click', function () {
    if (!S.joined) return;
    renderAvatarModal();
    dom.avatarModal.hidden = false;
    S.avatarOpen = true;
  });
  function closeAvatarModal() {
    dom.avatarModal.hidden = true;
    S.avatarOpen = false;
  }
  dom.avatarClose.addEventListener('click', closeAvatarModal);
  dom.avatarModal.addEventListener('click', function (e) { if (e.target === dom.avatarModal) closeAvatarModal(); });

  dom.avatarShopBtn.addEventListener('click', function () {
    closeAvatarModal();
    openWallet();
  });

  dom.avatarSave.addEventListener('click', function () {
    const nick = (dom.editNickInput.value || '').trim().replace(/\s+/g, ' ').slice(0, 10);
    if (!nick) { toast('닉네임을 적어 주세요'); return; }
    const nickChanged = nick !== S.nickname;
    const avatarChanged = editAvatar !== S.avatar;
    if (!nickChanged && !avatarChanged) {
      toast('바뀐 게 없어요');
      closeAvatarModal();
      return;
    }
    if (nickChanged && ticketCount('nick') <= 0) {
      toast('닉네임을 바꾸려면 🪙 지갑이나 동네 잡화점에서 닉네임 변경권을 사야 해요');
      return;
    }
    if (avatarChanged && ticketCount('avatar') <= 0) {
      toast('아바타를 바꾸려면 동네 잡화점에서 아바타 변경권을 사야 해요');
      return;
    }
    if (nickChanged) S.tickets.nick = ticketCount('nick') - 1;
    if (avatarChanged) S.tickets.avatar = ticketCount('avatar') - 1;
    const prevNick = S.nickname;
    S.nickname = nick;
    S.avatar = editAvatar;
    self.nickname = nick;
    self.avatar = editAvatar;
    // 서버가 새 이름을 확인해 줄 때까지도 내 집 표지판·지도·가구 배치 버튼이
    // 바로 새 닉네임으로 보이도록 로컬 사본(claims)도 함께 고칩니다.
    if (nickChanged) {
      pushNickHistory(prevNick);
      HOUSE_IDS.forEach(function (id) {
        const c = S.claims[id];
        if (c && c.nick === prevNick) c.nick = nick;
      });
      updateFurnishButton();
      refreshSignModalIfOpen();
    }
    persist();
    net.send({ t: 'update', nickname: nick, avatar: editAvatar, prevNicks: S.nickHistory, title: S.title });
    closeAvatarModal();
    const used = [];
    if (nickChanged) used.push('닉네임');
    if (avatarChanged) used.push('아바타');
    const usedText = used.join('·');
    sfx.pickup();
    toast('🎫 변경권을 써서 ' + usedText + josa(usedText, '을', '를') + ' 바꿨어요');
  });

  /* ------------------------------------------------------------------ 소리 버튼 */
  // 🔊 / 🔇 — BGM과 효과음이 함께 꺼지고 켜집니다. 끈 상태는 저장(다음에도 조용히)
  function syncSoundButton() {
    dom.btnSound.textContent = S.sound ? '🔊' : '🔇';
    dom.btnSound.setAttribute('aria-pressed', String(S.sound));
    dom.btnSound.setAttribute('aria-label', S.sound ? '소리 끄기' : '소리 켜기');
  }
  syncSoundButton();
  dom.btnSound.addEventListener('click', function () {
    S.sound = !S.sound;
    syncSoundButton();
    persist();
    if (S.sound) sfx.bgmStart(); else sfx.bgmStop();
    if (S.sound) sfx.chat();
  });

  /* ------------------------------------------------------------------ 집 표지판 */
  const HOUSE_NAMES = {
    'house-1': '크림색 집', 'house-2': '버터색 집', 'house-3': '민트색 집',
    'house-4': '살구색 집', 'house-5': '라일락색 집',
    'house-6': '하늘색 집', 'house-7': '보랏빛 집'
  };
  function houseName(id) {
    const base = houseBaseOf(id) || id;
    const nm = HOUSE_NAMES[base] || '집';
    const f = houseFloorOf(id);
    return f > 1 ? nm + ' ' + f + '층' : nm;
  }

  function myHouse() {
    const nick = S.nickname;
    for (let i = 0; i < HOUSE_IDS.length; i++) {
      const c = S.claims[HOUSE_IDS[i]];
      if (c && c.nick === nick) return HOUSE_IDS[i];
    }
    return null;
  }

  // 내가 가진 집을 저장해 둡니다 — 닉네임을 바꾸거나 기기를 바꿔도 서버가 이 집을 찾아 줄 수 있게요.
  // (집이 바뀌었을 때만 씀)
  function rememberOwnedHouse() {
    const mine = myHouse();
    if (mine && S.ownedHouse !== mine) {
      S.ownedHouse = mine;
      persist();
    }
    return S.ownedHouse;
  }

  function signLabel(houseId) {
    const c = S.claims[houseId];
    if (c && c.nick) return c.nick + '의 집';
    return '빈집';
  }

  function applyClaims(houses) {
    if (houses && typeof houses === 'object') S.claims = houses;
    rememberOwnedHouse();
    updateFurnishButton();
  }

  let currentSign = null;

  function setSignNote(text, warn) {
    if (!text) {
      dom.signNote.hidden = true;
      dom.signNote.textContent = '';
      dom.signNote.classList.remove('warn');
      return;
    }
    dom.signNote.hidden = false;
    dom.signNote.textContent = text;
    dom.signNote.classList.toggle('warn', !!warn);
  }

  function renderSignModal(failReason, ownerNick, failHouse) {
    if (!currentSign) return;
    const house = currentSign.house;
    const claim = S.claims[house];
    const mine = myHouse();

    if (claim && claim.nick) {
      dom.signTitle.textContent = claim.nick + '의 집';
      if (claim.nick === S.nickname) {
        dom.signText.textContent = '내가 소유한 집이에요. 문 앞에서 [들어가기]를 눌러 들어가 보세요.';
      } else {
        dom.signText.textContent = claim.nick + '님이 살고 있는 집이에요. 다른 빈집을 찾아보세요.';
      }
      dom.signClaim.hidden = true;
      dom.signCancel.hidden = true;
      dom.signNote.hidden = false;
      dom.signNote.textContent = '소유자는 바뀌지 않아요.';
      dom.signNote.classList.remove('warn');
      return;
    }

    dom.signTitle.textContent = '빈집';
    dom.signText.textContent = '이 집을 소유하겠습니까? 한번 선택하면 취소할 수 없습니다.';
    dom.signClaim.hidden = false;
    dom.signCancel.hidden = false;
    dom.signClaim.disabled = false;
    dom.signClaim.textContent = '소유하기';

    if (failReason === 'taken') {
      setSignNote((ownerNick || '다른 이웃') + '님이 방금 이 집을 가져갔어요. 다른 빈집을 찾아보세요.', true);
    } else if (failReason === 'owned') {
      setSignNote('한 사람은 집 한 채만 가질 수 있어요. 내 집은 ' + houseName(mine || failHouse) + '이에요.', true);
    } else if (failReason === 'offline') {
      setSignNote('마을 서버에 연결되면 집을 가질 수 있어요.', true);
    } else if (mine) {
      setSignNote('이미 ' + houseName(mine) + '을(를) 가지고 있어요. 한 사람은 집 한 채만 가질 수 있어요.', true);
      dom.signClaim.disabled = true;
    } else {
      setSignNote('', false);
    }
  }

  function openSign(sign) {
    currentSign = sign;
    renderSignModal();
    dom.signModal.hidden = false;
    S.signOpen = true;
    walkPath = null;
  }

  function closeSign() {
    dom.signModal.hidden = true;
    S.signOpen = false;
    currentSign = null;
  }

  function refreshSignModalIfOpen() {
    if (S.signOpen) renderSignModal();
  }

  dom.signClose.addEventListener('click', closeSign);
  dom.signCancel.addEventListener('click', closeSign);
  dom.signModal.addEventListener('click', function (e) { if (e.target === dom.signModal) closeSign(); });
  dom.signClaim.addEventListener('click', function () {
    if (!currentSign) return;
    const house = currentSign.house;
    dom.signClaim.disabled = true;
    dom.signClaim.textContent = '소유하는 중…';
    if (!S.connected) {
      renderSignModal('offline');
      return;
    }
    net.send({ t: 'claim', house: house });
  });

  /* ------------------------------------------------------------------ 집 앞 우편함 */
  function mailOwner(house) {
    const c = S.claims[house];
    return c && c.nick ? c.nick : '';
  }

  function isMyHouse(house) {
    const c = S.claims[house];
    if (!c) return false;
    return (!!c.nick && c.nick === S.nickname) || (!!c.id && !!S.selfId && c.id === S.selfId);
  }

  function mailboxLetters(house) {
    const list = S.mailboxes[house];
    return Array.isArray(list) ? list : [];
  }

  function unreadLetters(house) {
    return mailboxLetters(house).filter(function (l) { return l && !l.read; }).length;
  }

  // 편지 도착 시각을 "방금 전 / 3분 전 / 2시간 전 / 3일 전 / 12. 3."로
  function timeAgo(ms) {
    const at = Number(ms);
    if (!isFinite(at) || at <= 0) return '';
    const d = Math.max(0, Date.now() - at);
    if (d < 60 * 1000) return '방금 전';
    const m = Math.floor(d / 60000);
    if (m < 60) return m + '분 전';
    const h = Math.floor(m / 60);
    if (h < 24) return h + '시간 전';
    const days = Math.floor(h / 24);
    if (days < 7) return days + '일 전';
    const dt = new Date(at);
    return (dt.getMonth() + 1) + '. ' + dt.getDate() + '.';
  }

  function updateMailCount() {
    if (!dom.mailCount) return;
    const n = dom.mailText.value.length;
    dom.mailCount.textContent = n + ' / ' + MAIL_TEXT_MAX;
    dom.mailCount.classList.toggle('full', n >= MAIL_TEXT_MAX);
  }

  function renderMailbox() {
    const house = S.mailHouse;
    if (!house || !dom.mailboxModal) return;
    const owner = mailOwner(house);
    const mine = isMyHouse(house);
    const letters = mailboxLetters(house);

    dom.mailboxTitle.textContent = owner ? owner + '의 편지함' : '빈집 편지함';
    if (owner) {
      dom.mailboxSub.textContent = (mine ? '내가 관리하는 우편함 · ' : houseName(house) + ' 앞 우편함 · ')
        + '받은 편지 ' + letters.length + '통';
    } else {
      dom.mailboxSub.textContent = '빈집 편지함 — 아직 주인이 없어요.'
        + (letters.length ? ' 주인이 생기면 남긴 편지가 전해져요.' : ' 편지를 남겨 두면 주인이 생겼을 때 전해져요.');
    }

    dom.mailTotal.textContent = String(letters.length);
    dom.mailClear.hidden = !mine || letters.length === 0;
    resetClearArm();

    dom.mailList.textContent = '';
    if (!letters.length) {
      dom.mailList.appendChild(el('div', 'mail-empty',
        mine ? '아직 편지가 없어요 · 이웃이 남긴 인사가 여기에 모여요'
             : '아직 편지가 없어요 · 첫 번째 인사를 남겨 보세요'));
      return;
    }

    // 최근 편지가 맨 위로
    letters.slice().reverse().forEach(function (l) {
      if (!l) return;
      const row = el('div', 'mail-row' + (!l.read ? ' unread' : ''));
      const top = el('div', 'mail-top');
      const from = el('span', 'mail-from');
      if (!l.read && mine) from.appendChild(el('span', 'new-dot'));
      from.appendChild(document.createTextNode(l.from || '이웃'));
      top.appendChild(from);
      top.appendChild(el('span', 'mail-time', timeAgo(l.at)));
      row.appendChild(top);
      row.appendChild(el('p', 'mail-text', String(l.text || '')));
      if (mine) {
        const del = el('button', 'mail-del', '삭제');
        del.type = 'button';
        del.setAttribute('aria-label', (l.from || '이웃') + '님의 편지 삭제');
        del.addEventListener('click', function () { deleteLetter(l.id); });
        row.appendChild(del);
      }
      dom.mailList.appendChild(row);
    });
  }

  function openMailbox(box) {
    if (!box || !box.house) return;
    S.mailHouse = box.house;
    S.mailOpen = true;
    dom.mailboxModal.hidden = false;
    walkPath = null;
    pendingMail = null;
    // 주인이 열면 바로 읽음 처리 — 우편함 깃발이 내려갑니다.
    if (isMyHouse(box.house) && unreadLetters(box.house) > 0) {
      net.send({ t: 'read_mail', house: box.house });
    }
    renderMailbox();
    updateMailCount();
  }

  function closeMailbox() {
    if (!dom.mailboxModal) return;
    dom.mailboxModal.hidden = true;
    S.mailOpen = false;
    S.mailHouse = '';
    resetClearArm();
  }

  function refreshMailboxIfOpen(house) {
    if (!S.mailOpen) return;
    if (house && house !== S.mailHouse) return;
    renderMailbox();
  }

  function sendMail() {
    const house = S.mailHouse;
    if (!house) return;
    const text = String(dom.mailText.value || '').trim().slice(0, MAIL_TEXT_MAX);
    if (!text) {
      toast('편지 내용을 적어 주세요');
      try { dom.mailText.focus(); } catch (e) {}
      return;
    }
    if (!S.connected) {
      toast('마을 서버에 연결되면 편지를 남길 수 있어요');
      return;
    }
    if (!net.send({ t: 'leave_mail', house: house, text: text })) {
      toast('잠시 뒤 다시 시도해 주세요');
      return;
    }
    dom.mailText.value = '';
    updateMailCount();
    // 도배 방지 — 서버도 1초에 한 통만 받습니다.
    dom.mailSend.disabled = true;
    setTimeout(function () { dom.mailSend.disabled = false; }, 1100);
  }

  function deleteLetter(id) {
    const house = S.mailHouse;
    if (!house || !id) return;
    if (!isMyHouse(house)) return;
    if (!S.connected) { toast('마을 서버에 연결되면 정리할 수 있어요'); return; }
    net.send({ t: 'delete_mail', house: house, mailId: id });
  }

  // 모두 비우기는 두 번 눌러야 지워집니다 (실수로 통째로 지우지 않게)
  let clearArmTimer = null;
  function resetClearArm() {
    if (clearArmTimer) { clearTimeout(clearArmTimer); clearArmTimer = null; }
    if (!dom.mailClear) return;
    dom.mailClear.dataset.armed = '';
    dom.mailClear.textContent = '모두 비우기';
    dom.mailClear.classList.remove('armed');
  }
  function clearAllMail() {
    const house = S.mailHouse;
    if (!house || !isMyHouse(house)) return;
    if (!S.connected) { toast('마을 서버에 연결되면 정리할 수 있어요'); return; }
    if (dom.mailClear.dataset.armed !== '1') {
      dom.mailClear.dataset.armed = '1';
      dom.mailClear.textContent = '정말 모두 지울까요?';
      dom.mailClear.classList.add('armed');
      if (clearArmTimer) clearTimeout(clearArmTimer);
      clearArmTimer = setTimeout(resetClearArm, 3000);
      return;
    }
    resetClearArm();
    net.send({ t: 'delete_mail', house: house, clear: true });
  }

  if (dom.mailForm) {
    dom.mailForm.addEventListener('submit', function (e) { e.preventDefault(); sendMail(); });
    dom.mailText.addEventListener('input', updateMailCount);
    dom.mailboxClose.addEventListener('click', closeMailbox);
    dom.mailClear.addEventListener('click', clearAllMail);
    dom.mailboxModal.addEventListener('click', function (e) { if (e.target === dom.mailboxModal) closeMailbox(); });
  }

  /* ------------------------------------------------------------------ 제빵사 퀘스트 */
  // 첫 퀘스트(1회성): 밀 10개 → 👨‍🍳 요리사 모자
  // 그 뒤로는 밀 10개를 가져갈 때마다 🥖 바게트나 🥐 소금빵 1개(잡화점에서 250코인에 판매 · 먹으면 10분 효과)
  function updateQuestHud() {
    // 첫 퀘스트를 진행하는 동안(S.quest === 'active')에만 🌾 n/10을 보여 주고,
    // 퀘스트를 마친 뒤에는 상단 HUD를 한 줄로 깔끔하게 유지하려고 배지를 숨깁니다.
    // (완료 후에도 모은 밀 개수는 빵집 제빵사 창에서 확인할 수 있어요.)
    const started = S.quest === 'active';
    if (dom.questBadgeIcon) dom.questBadgeIcon.textContent = '🌾';
    dom.questBadge.hidden = !started;
    if (started) {
      dom.questCount.textContent = String(S.wheatCount);
      dom.questMax.textContent = '/' + WHEAT_GOAL;
      dom.questBadge.classList.toggle('ready', S.wheatCount >= WHEAT_GOAL);
      dom.questBadge.title = '제빵사 퀘스트 · 밀 ' + S.wheatCount + '/' + WHEAT_GOAL;
    } else {
      dom.questBadge.classList.remove('ready');
    }
    syncChatTop();
  }

  function paintBakerPortrait() {
    const cv = dom.bakerPortrait;
    if (!cv) return;
    const spr = ART.objectSprite({ kind: 'baker' });
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(spr.canvas, 0, 0, spr.canvas.width, spr.canvas.height, 0, 0, cv.width, cv.height);
  }

  // 가방에 든 빵을 ' (가방에 든 바게트 2개 · 소금빵 1개)'처럼 한 줄로
  function breadHaveNote() {
    const parts = [];
    BREADS.forEach(function (b) {
      const c = gatherCount(b.id);
      if (c > 0) parts.push(b.name + ' ' + c + '개');
    });
    return parts.length ? ' (가방에 든 ' + parts.join(' · ') + ')' : '';
  }

  function renderQuestModal() {
    const n = Math.min(S.wheatCount, WHEAT_GOAL);
    paintBakerPortrait();
    dom.questProgress.hidden = false;
    dom.questProgressText.textContent = S.wheatCount + ' / ' + WHEAT_GOAL;
    dom.questBar.style.width = Math.min(100, (n / WHEAT_GOAL) * 100) + '%';
    // 🥖🥐 빵 고르기 줄은 밀 10개를 모은 뒤(done)에만 보입니다 — 나머지 상태에서는 늘 숨김
    if (dom.questBreadPick) dom.questBreadPick.hidden = true;
    if (dom.questBreadNote) dom.questBreadNote.hidden = true;
    dom.questAccept.hidden = false;

    if (S.quest === 'done') {
      // 1회 퀘스트를 깬 뒤에는 밀 10개를 가져올 때마다 빵 1개로 구워 줍니다 — 바게트/소금빵 중 고르기.
      const have = breadHaveNote();
      if (S.wheatCount >= WHEAT_GOAL) {
        dom.questTitle.textContent = '밀을 또 모아 왔구나!';
        dom.questText.textContent = '밀 10개로 빵 하나를 구워 줄게. 🥖 바게트는 먹으면 10분 동안 걷는 속도가 1.4배로 가벼워지고, 🥐 소금빵은 10분 동안 낚시에서 물고기가 무는 시간이 절반으로 줄어든단다. 받은 빵은 가방에서 [먹기]를 누르면 그 자리에서 효과가 나.' + have;
        dom.questAccept.hidden = true;          // 빵 고르기 버튼으로 대신합니다
        if (dom.questBreadPick) dom.questBreadPick.hidden = false;
        if (dom.questBreadNote) dom.questBreadNote.hidden = false;
        dom.questLater.hidden = false;
        dom.questLater.textContent = '조금 있다가';
      } else {
        dom.questTitle.textContent = '또 와 줘서 고마워';
        dom.questText.textContent = '밀 10개를 모아 오면 빵 하나를 구워 줄게. 🥖 바게트는 먹으면 10분 동안 발걸음이 1.4배 빨라지고, 🥐 소금빵은 10분 동안 낚시 입질을 기다리는 시간이 절반으로 줄어. 둘 다 가방에서 [먹기]로 먹으면 바로 효과가 생긴단다.' + have;
        dom.questAccept.textContent = '닫기';
        dom.questLater.hidden = true;
      }
      return;
    }
    if (S.quest === 'active' && S.wheatCount >= WHEAT_GOAL) {
      dom.questTitle.textContent = '밀을 다 모았구나!';
      dom.questText.textContent = '고마워! 덕분에 맛있는 빵을 구울 수 있겠어!';
      dom.questAccept.textContent = '🥖 빵 받기';
      dom.questAccept.hidden = false;
      dom.questLater.hidden = false;
      dom.questLater.textContent = '조금 있다가';
      return;
    }
    if (S.quest === 'active') {
      dom.questTitle.textContent = '밀가루가 필요해!';
      dom.questText.textContent = '빵을 만들기 위한 밀가루가 필요해! 마을의 밭에서 밀 10개를 구해줘. 밀은 캐면 1분마다 다시 자란단다.';
      dom.questAccept.textContent = '알겠어요';
      dom.questAccept.hidden = false;
      dom.questLater.hidden = true;
      return;
    }
    // 아직 시작 전
    dom.questTitle.textContent = '밀가루가 필요해!';
    dom.questText.textContent = '빵을 만들기 위한 밀가루가 필요해! 마을의 밭에서 밀 10개를 구해줘.';
    dom.questProgress.hidden = S.wheatCount === 0;
    dom.questAccept.textContent = '좋아요, 모아 올게요';
    dom.questAccept.hidden = false;
    dom.questLater.hidden = false;
    dom.questLater.textContent = '나중에';
  }

  function openQuest() {
    renderQuestModal();
    dom.questModal.hidden = false;
    S.questOpen = true;
    walkPath = null;
  }

  function closeQuest() {
    dom.questModal.hidden = true;
    S.questOpen = false;
  }

  function acceptQuest() {
    if (S.quest === 'none') {
      S.quest = 'active';
      persist();
      updateQuestHud();
      toast('🌾 밀 10개를 모아 오는 퀘스트를 받았어요');
      sfx.chat();
    }
  }

  function turnInQuest() {
    if (S.quest !== 'active' || S.wheatCount < WHEAT_GOAL) return false;
    S.wheatCount -= WHEAT_GOAL;
    S.quest = 'done';
    const newHat = !S.hats.has('chef_hat');
    S.hats.add('chef_hat');
    persist();
    updateQuestHud();
    renderHatListIfOpen();
    sfx.fanfare();
    burst(self.x, self.y - 30, '#ffd76e', 22);
    toast(newHat
      ? '👨‍🍳 퀘스트 완료! 요리사 모자를 받았어요 · 내 캐릭터 창에서 써 보세요'
      : '👨‍🍳 퀘스트 완료! 이제 밀 10개마다 바게트를 구워 드려요');
    return true;
  }

  // 1회 퀘스트를 깬 뒤: 밀 10개를 빵 1개로 — 🥖 바게트 또는 🥐 소금빵 중 고른 것으로 구워 줍니다.
  function bakeBread(id) {
    const b = BREAD_BY_ID[id] || BREADS[0];
    if (S.quest !== 'done' || S.wheatCount < WHEAT_GOAL) return false;
    // 빵도 가방 아이템이라 가방에 자리가 있어야 받을 수 있습니다.
    if (bagTotal() >= BAG_MAX) {
      toast('가방이 가득 찼어요. 잡화점에서 비우고 오세요');
      return false;
    }
    S.wheatCount -= WHEAT_GOAL;
    S.inv[b.id] = gatherCount(b.id) + 1;
    persist();
    updateQuestHud();
    updateBag();
    renderShopIfOpen();
    sfx.fanfare();
    burst(self.x, self.y - 30, '#ffe0a0', 18);
    toast(b.icon + ' ' + b.name + ' 1개를 받았어요! 가방 ' + bagTotal() + '/' + BAG_MAX +
      ' · 가방에서 [먹기]로 먹으면 10분 동안 ' + b.effect);
    // 🏷️ 빵을 한 번 구울 때마다 제빵 기록 +1 — 새 칭호가 열리면 그 소식을 마지막에 띄웁니다
    bumpTitleCount('bake', 1);
    return true;
  }

  // 예전 이름 그대로 둔 도우미 — 바게트 굽기
  function bakeBaguette() { return bakeBread('baguette'); }

  dom.questClose.addEventListener('click', closeQuest);
  dom.questModal.addEventListener('click', function (e) { if (e.target === dom.questModal) closeQuest(); });
  dom.questLater.addEventListener('click', closeQuest);
  // 🥖 바게트 · 🥐 소금빵 중 고르기 — 밀 10개를 모은 뒤에만 나타납니다
  if (dom.questBake) {
    dom.questBake.addEventListener('click', function () {
      if (bakeBread('baguette')) { renderQuestModal(); setTimeout(closeQuest, 900); }
    });
  }
  if (dom.questBakeSalt) {
    dom.questBakeSalt.addEventListener('click', function () {
      if (bakeBread('salt_bread')) { renderQuestModal(); setTimeout(closeQuest, 900); }
    });
  }
  dom.questAccept.addEventListener('click', function () {
    if (S.quest === 'done') {
      if (S.wheatCount >= WHEAT_GOAL) {
        if (bakeBread('baguette')) { renderQuestModal(); setTimeout(closeQuest, 900); }
        return;
      }
      closeQuest();
      return;
    }
    if (S.quest === 'active' && S.wheatCount >= WHEAT_GOAL) {
      if (turnInQuest()) { renderQuestModal(); setTimeout(closeQuest, 900); }
      return;
    }
    if (S.quest === 'active') { closeQuest(); return; }
    acceptQuest();
    renderQuestModal();
  });

  /* ------------------------------------------------------------------ 화면 크기 */
  function computeZoom() {
    const z = Math.min(viewW / 430, viewH / 290);
    const base = Math.max(2, Math.min(3.2, Math.round(z * 4) / 4));
    if (!scene.interior) return base;
    const w = scene.width * TILE, h = scene.height * TILE;
    const fit = Math.min(viewW / w, viewH / (h * 0.96));
    const zz = Math.floor(Math.min(base, fit) * 4) / 4;
    return Math.max(1.25, zz);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    // 아이폰 사파리는 주소창·하단 바 뒤쪽까지 100vh에 세기 때문에, 실제 보이는 높이(innerHeight)로
    // 앱 판을 맞춥니다. 그래야 창(모달)이 화면 가운데 놓여도 위아래가 잘리지 않습니다.
    if (dom.app) dom.app.style.height = viewH + 'px';
    dom.canvas.width = Math.round(viewW * dpr);
    dom.canvas.height = Math.round(viewH * dpr);
    dom.canvas.style.width = viewW + 'px';
    dom.canvas.style.height = viewH + 'px';
    zoom = computeZoom();
    const size = sceneSize(sceneId);
    cam.x = clampCam(self.x - viewW / zoom / 2, size.w, viewW / zoom);
    cam.y = clampCam(self.y - viewH / zoom / 2, size.h, viewH / zoom);
    syncChatTop();
  }

  function clampCam(v, worldSize, viewSize) {
    if (worldSize <= viewSize) return (worldSize - viewSize) / 2;
    return Math.max(0, Math.min(worldSize - viewSize, v));
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 150); });
  // 아이폰 사파리는 주소창이 접히고 펼쳐질 때 window resize 없이 visualViewport만 바뀌기도 합니다.
  // 여러 번 불리면 무거우므로 잠깐 모아 한 번만 맞춥니다.
  if (window.visualViewport) {
    let vvTimer = 0;
    window.visualViewport.addEventListener('resize', function () {
      clearTimeout(vvTimer);
      vvTimer = setTimeout(resize, 150);
    });
  }

  /* ------------------------------------------------------------------ 그리기 */
  function playerFrame(p) {
    if (!p.moving) return 0;
    return Math.floor(p.animT / 6) % 2 === 0 ? 1 : 2;
  }

  function drawWaterSparkles(t) {
    if (sceneId !== 'outside') return;
    for (let i = 0; i < 60; i++) {
      const seed = ART.hash2(i, 3, 21);
      const tx = Math.floor(seed * scene.width);
      const ty = Math.floor(ART.hash2(i, 7, 5) * scene.height);
      if (scene.map[ty] && scene.map[ty][tx] === '~') {
        const phase = (t * 0.6 + i * 0.37) % 1;
        if (phase < 0.35) {
          const a = Math.sin(phase / 0.35 * Math.PI) * 0.8;
          ctx.fillStyle = 'rgba(230,250,255,' + a.toFixed(2) + ')';
          ctx.fillRect(tx * TILE + 4 + (i % 6), ty * TILE + 4 + (i % 5), 2, 1);
        }
      }
    }
    // 가로등 불빛
    scene.objects.forEach(function (o) {
      if (o.kind !== 'lamp') return;
      const x = o.x * TILE, y = o.y * TILE - 39;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, 26);
      grad.addColorStop(0, 'rgba(255,226,150,.30)');
      grad.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 26, y - 26, 52, 52);
    });
    // 우물 물 반짝임
    const well = scene.objects.filter(function (o) { return o.kind === 'well'; })[0];
    if (well) {
      const a = 0.18 + Math.sin(t * 1.6) * 0.1;
      ctx.fillStyle = 'rgba(190,240,255,' + a.toFixed(2) + ')';
      ctx.fillRect(well.x * TILE - 8, well.y * TILE - 15, 16, 1);
    }
  }

  function drawParticles() {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.kind === 'smoke') {
        const life = p.life / p.max;
        ctx.fillStyle = 'rgba(250,245,235,' + (0.32 * life).toFixed(2) + ')';
        const s = p.size + (1 - life) * 5;
        ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), Math.round(s), Math.round(s));
      } else {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.min(1, p.life / 0.4);
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        ctx.globalAlpha = 1;
      }
    }
  }

  // 집 앞 우편함 위에 새 편지 깃발과 둥실거리는 편지 봉투 배지를 그립니다.
  // (집 주인에게는 읽지 않은 편지가 있다는 표시, 방문자에게는 남긴 편지가 있다는 표시)
  function drawMailFlags(t) {
    if (sceneId !== 'outside') return;
    for (let i = 0; i < scene.objects.length; i++) {
      const o = scene.objects[i];
      if (o.kind !== 'mailbox') continue;
      if (!unreadLetters(o.house)) continue;
      const bx = o.x * TILE, by = o.y * TILE;
      const p = project(bx, by - 20);
      if (p.x < -60 || p.x > viewW + 60 || p.y < -60 || p.y > viewH + 60) continue;

      // 1) 깃대 위로 올라간 빨간 깃발 (살짝 펄럭임)
      const fTop = by - 28;
      const wave = Math.sin(t * 4.2 + i * 1.7) * 1.4;
      ctx.fillStyle = '#d9534b';
      ctx.beginPath();
      ctx.moveTo(bx + 8, fTop);
      ctx.lineTo(bx + 16 + wave, fTop + 1);
      ctx.lineTo(bx + 16 + wave * 0.5, fTop + 5);
      ctx.lineTo(bx + 8, fTop + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f2907f';
      ctx.fillRect(bx + 9, fTop + 1, 3, 1);

      // 2) 머리 위에서 둥실거리는 편지 봉투
      const bob = Math.sin(t * 2.4 + i * 1.1) * 1.8;
      const ex = Math.round(bx), ey = Math.round(by - 38 + bob);
      ctx.fillStyle = 'rgba(58,47,35,.16)';
      ctx.fillRect(ex - 5, ey + 1, 12, 9);
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(ex - 6, ey - 2, 12, 9);
      ctx.fillStyle = '#f2dfc2';
      ctx.fillRect(ex - 6, ey - 2, 12, 1);
      ctx.strokeStyle = '#cbb08c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ex - 5.5, ey - 1.5);
      ctx.lineTo(ex, ey + 3);
      ctx.lineTo(ex + 5.5, ey - 1.5);
      ctx.stroke();
      ctx.fillStyle = '#e4715a';
      ctx.fillRect(ex + 1, ey + 1, 2, 2);
      // 반짝임
      const sp = (Math.sin(t * 3 + i) + 1) * 0.5;
      ctx.fillStyle = 'rgba(255,245,200,' + (0.35 + sp * 0.55).toFixed(2) + ')';
      ctx.fillRect(ex + 8, ey - 4, 1, 1);
      ctx.fillRect(ex - 9, ey + 3, 1, 1);
    }
  }

  function drawItem(it, t) {
    if (!itemAvailable(it)) return;
    const bob = Math.sin(t * 2 + it.phase) * 1.6;
    const x = it.x, y = it.y;
    // 그림자
    ctx.fillStyle = 'rgba(50,70,45,.22)';
    ctx.fillRect(Math.round(x - 5), Math.round(y - 1), 10, 2);
    // 반짝임 고리
    const pulse = 0.5 + Math.sin(t * 2.2 + it.phase) * 0.5;
    const g = ctx.createRadialGradient(x, y - 8, 0, x, y - 8, 14);
    g.addColorStop(0, 'rgba(255,240,170,' + (0.32 * pulse).toFixed(2) + ')');
    g.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 14, y - 22, 28, 28);
    ctx.drawImage(ART.itemCanvas(it.def.icon || it.def.id), Math.round(x - 8), Math.round(y - 18 + bob));
    // 반짝 별
    const sp = (t * 0.9 + it.phase) % 1;
    if (sp < 0.5) {
      ctx.fillStyle = 'rgba(255,255,225,' + (1 - sp * 2).toFixed(2) + ')';
      ctx.fillRect(Math.round(x + 7), Math.round(y - 19 + bob), 1, 3);
      ctx.fillRect(Math.round(x + 6), Math.round(y - 18 + bob), 3, 1);
    }
  }

  function drawWheatPlot(p, t) {
    const stage = wheatStage(p);
    const spr = ART.objectSprite({ kind: 'wheat', stage: stage });
    const x = p.x * TILE, y = p.y * TILE;
    ctx.fillStyle = 'rgba(60,50,30,.18)';
    ctx.fillRect(Math.round(x - 7), Math.round(y - 1), 14, 2);
    ctx.drawImage(spr.canvas, Math.round(x - spr.ax), Math.round(y - spr.ay));
    if (stage === 3) {
      const pulse = 0.5 + Math.sin(t * 2.4 + p.x) * 0.5;
      ctx.fillStyle = 'rgba(255,236,160,' + (0.20 * pulse).toFixed(2) + ')';
      const w = 22;
      ctx.fillRect(Math.round(x - w / 2), Math.round(y - 26), w, 22);
    }
  }

  function drawGatherPlot(p, t) {
    const ready = gatherReady(p.id);
    const spr = ART.objectSprite({ kind: 'gather', item: p.item, stage: ready ? 1 : 0 });
    if (!spr) return;
    const x = p.x * TILE, y = p.y * TILE;
    ctx.fillStyle = 'rgba(60,50,30,.16)';
    ctx.fillRect(Math.round(x - 7), Math.round(y - 1), 14, 2);
    ctx.drawImage(spr.canvas, Math.round(x - spr.ax), Math.round(y - spr.ay));
    if (ready) {
      const pulse = 0.5 + Math.sin(t * 2.4 + p.x) * 0.5;
      const g = ctx.createRadialGradient(x, y - 8, 0, x, y - 8, 16);
      g.addColorStop(0, 'rgba(255,240,170,' + (0.26 * pulse).toFixed(2) + ')');
      g.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 16, y - 24, 32, 32);
      const sp = (t * 0.9 + p.x) % 1;
      if (sp < 0.5) {
        ctx.fillStyle = 'rgba(255,255,225,' + (1 - sp * 2).toFixed(2) + ')';
        ctx.fillRect(Math.round(x + 8), Math.round(y - 20), 1, 3);
        ctx.fillRect(Math.round(x + 7), Math.round(y - 19), 3, 1);
      }
    }
  }

  // 낚싯대를 쥔 손 — 캐릭터 스프라이트(20×26 도트, 발이 self.y)의 실제 손 자리에서
  //   대각선 바깥쪽으로 낚싯대가 뻗고, 그 끝(rod tip)에서 낚싯줄이 찌까지 이어집니다.
  function fishingPose() {
    if (!fishing) return null;
    const dir = self.dir;
    const side = fishing.bob.x === self.x ? 1 : (fishing.bob.x > self.x ? 1 : -1);
    // 손 높이 — 발에서 6px 위, 몸통 옆(스프라이트 손 픽셀 자리)
    let hx = self.x + side * 5;
    let hy = self.y - 6;
    // 낚싯대 방향 — 몸을 가로지르지 않게 바깥쪽으로 비스듬히
    let rx = side * 0.8, ry = 1;
    if (dir === 'left') { hx = self.x - 5; rx = -1; ry = -0.34; }
    else if (dir === 'right') { hx = self.x + 5; rx = 1; ry = -0.34; }
    else if (dir === 'up') { rx = side * 0.62; ry = -1; }
    else { rx = side * 0.8; ry = 1; }
    const len = Math.hypot(rx, ry) || 1;
    const ROD = 13;   // 낚싯대 길이(도트)
    const tip = { x: hx + (rx / len) * ROD, y: hy + (ry / len) * ROD };
    return {
      dir: dir, side: side,
      hand: { x: hx, y: hy },
      tip: tip,
      bob: { x: fishing.bob.x, y: fishing.bob.y },
      foot: { x: self.x, y: self.y }
    };
  }

  // 낚시 중 — 손에 쥔 낚싯대와, 그 끝에서 물속 찌까지 이어지는 낚싯줄
  function drawFishingLine(t) {
    if (!fishing) return;
    const pose = fishingPose();
    const bx = fishing.bob.x, by = fishing.bob.y;
    const bob = Math.sin(t * 2.6) * (fishing.bit ? 2.4 : 0.9);
    const now = performance.now();
    const span = Math.max(1, (fishing.wait || (fishing.end - fishing.t0)));
    const k = Math.max(0, Math.min(1, (now - fishing.t0) / span));
    // 물 위에 잔잔한 물결 — 기다리는 동안 천천히 퍼집니다
    const ripple = ((now - fishing.t0) % 2600) / 2600;
    ctx.strokeStyle = 'rgba(235,250,255,' + (0.30 * (1 - ripple)).toFixed(2) + ')';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.ellipse(bx, by + bob + 1, 3 + ripple * 11, (3 + ripple * 11) * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 낚싯대 — 손에서 바깥쪽으로 (어두운 테두리 + 원목색 속)
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(44,29,17,.92)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(pose.hand.x, pose.hand.y);
    ctx.lineTo(pose.tip.x, pose.tip.y);
    ctx.stroke();
    ctx.strokeStyle = '#b5804a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(pose.hand.x, pose.hand.y);
    ctx.lineTo(pose.tip.x, pose.tip.y);
    ctx.stroke();
    // 손에 쥔 손잡이 — 손 위치에 작은 마디
    ctx.fillStyle = '#5b3c22';
    ctx.fillRect(Math.round(pose.hand.x) - 1, Math.round(pose.hand.y) - 1, 3, 3);
    ctx.fillStyle = '#8c6136';
    ctx.fillRect(Math.round(pose.hand.x) - 1, Math.round(pose.hand.y) - 2, 1, 1);
    // 낚싯줄 — 낚싯대 끝에서 찌까지
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(pose.tip.x, pose.tip.y);
    ctx.lineTo(bx, by + bob);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#e05a56';
    ctx.fillRect(Math.round(bx - 1), Math.round(by + bob), 3, 2);
    ctx.fillStyle = '#fff6ea';
    ctx.fillRect(Math.round(bx - 1), Math.round(by + bob) - 1, 1, 1);
    if (!fishing.bit) {
      // 기다린 만큼 채워지는 작은 진행 고리 (찌를 둘러쌈)
      ctx.strokeStyle = 'rgba(255,255,255,.42)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(bx, by + bob, 5.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,226,120,.98)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(bx, by + bob, 5.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      ctx.stroke();
    }
    if (fishing.bit) {
      const k = Math.max(0, Math.min(1, (performance.now() - (fishing.end - 450)) / 450));
      ctx.strokeStyle = 'rgba(230,250,255,' + (0.6 * (1 - k)).toFixed(2) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bx, by + bob, 3 + k * 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPlayer(p, t) {
    // 죽은 사람은 하얀 유령으로 — 둥둥 떠다니며 방향을 바꿉니다
    if (p.ghost) {
      drawGhost(p.x, p.y, p.dir, t, (p.x * 0.021 + p.y * 0.013) % 6.28);
      return;
    }
    // 🏃 술래잡기 — 술래 발밑에 붉은 링 (참가자에게만 보입니다)
    if (T.on && (T.phase === 'countdown' || T.phase === 'playing') && tagIAmParticipant()) {
      const pid = (p === self) ? S.selfId : p.id;
      if (pid && pid === T.taggerId && tagIdIsParticipant(pid)) drawTaggerRing(p, t);
    }
    // 🪑 의자·벤치에 앉은 모습, 🛏️ 침대에 누운 모습
    if (p.pose === 'sit') {
      drawSeated(p, t);
      drawSparkles(p, t);
      return;
    }
    if (p.pose === 'lie') {
      drawLying(p, t);
      drawSparkles(p, t);
      return;
    }
    const sp = SPR.canvas(p.avatar | 0, p.dir, playerFrame(p), p.outfit || '', p.hair || '', p.hairColor || '');
    // 🪑 앉기·눕기 자세는 아래에서 따로 그립니다
    // 그림자
    ctx.fillStyle = 'rgba(40,64,36,.24)';
    const sw = 12;
    ctx.fillRect(Math.round(p.x - sw / 2), Math.round(p.y - 2), sw, 3);
    const ox = Math.round(p.x - SPR.width / 2);
    const oy = Math.round(p.y - SPR.height + 4);
    ctx.drawImage(sp, ox, oy);
    // 머리에 쓴 모자 — 캐릭터 그림과 같은 자리에 겹쳐 그립니다
    if (p.hat && HAT_SPRITES) {
      const hs = HAT_SPRITES.canvas(p.hat, p.dir);
      if (hs) ctx.drawImage(hs, ox, oy);
    }
    // ✨ 요리를 먹은 뒤 5분 동안 주변에 떠다니는 반짝이
    drawSparkles(p, t);
  }

  /* ---------------- 실내 창문 · 빛줄기 · 방 액자 · 풀새록 ---------------- */
  // 위쪽 벽의 창밖 하늘을 실제 시간대(낮·노을·밤)에 맞춰 다시 그리고,
  // 창에서 바닥으로 사선 햇살/노을빛/달빛이 은은하게 비치게 합니다.
  function drawInteriorWindows(t) {
    if (!scene.interior || !ART.windowGeom) return;
    const phase = TIME.phase;
    const floorTop = (scene.wallRows || 3) * TILE;
    const sky = phase === 'dusk' ? ['#ffc98f', '#ff9468']
      : phase === 'night' ? ['#232d54', '#41508a']
        : ['#a4d9ee', '#dcf1f9'];
    const beam = phase === 'dusk' ? '255,170,110' : phase === 'night' ? '150,182,255' : '255,238,186';
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, scene.width * TILE, scene.height * TILE);
    ctx.clip();

    scene.objects.forEach(function (o) {
      if (o.kind !== 'window') return;
      const r = ART.windowGeom(o);
      // 창밖 하늘
      const skyG = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      skyG.addColorStop(0, sky[0]);
      skyG.addColorStop(1, sky[1]);
      ctx.fillStyle = skyG;
      ctx.fillRect(r.x, r.y, r.w, r.h);

      if (phase === 'night') {
        for (let i = 0; i < 7; i++) {
          const sx = r.x + 2 + Math.floor(ART.hash2(i, o.x, 7) * (r.w - 4));
          const sy = r.y + 2 + Math.floor(ART.hash2(i, o.y, 9) * (r.h - 4));
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.4 + i * 1.3));
          ctx.fillStyle = 'rgba(250,250,220,' + tw.toFixed(2) + ')';
          ctx.fillRect(sx, sy, 1, 1);
        }
        ctx.fillStyle = '#fdf6d2';
        ctx.beginPath();
        ctx.arc(r.x + r.w - 7, r.y + 5, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = sky[0];
        ctx.beginPath();
        ctx.arc(r.x + r.w - 5.6, r.y + 4, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (phase === 'dusk') {
        ctx.fillStyle = 'rgba(255,236,170,.9)';
        ctx.beginPath();
        ctx.arc(r.x + r.w * 0.66, r.y + r.h * 0.66, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        ctx.fillRect(r.x + 3, r.y + 4, 6, 1);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.fillRect(r.x + 3, r.y + 4, 6, 2);
        ctx.fillRect(r.x + 5, r.y + 3, 3, 1);
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.fillRect(r.x + 11, r.y + 9, 5, 1);
      }
      // 유리 반사
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.fillRect(r.x + 1, r.y + 1, 3, r.h - 3);
      // 창틀 살대
      ctx.fillStyle = '#a0784f';
      ctx.fillRect(r.x + r.w / 2 - 1, r.y, 2, r.h);
      ctx.fillRect(r.x, r.y + r.h / 2 - 1, r.w, 2);
      ctx.strokeStyle = 'rgba(120,88,58,.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);

      // 창 아래 벽에 번지는 은은한 빛
      const wallGlow = ctx.createLinearGradient(0, r.y + r.h, 0, floorTop + 4);
      wallGlow.addColorStop(0, 'rgba(' + beam + ',.10)');
      wallGlow.addColorStop(1, 'rgba(' + beam + ',0)');
      ctx.fillStyle = wallGlow;
      ctx.fillRect(r.x - 2, r.y + r.h, r.w + 4, Math.max(2, floorTop + 4 - (r.y + r.h)));

      // 바닥에 비치는 사선 빛줄기 — 가장자리를 부드럽게 풀어 은은한 햇살처럼
      const slant = 14;
      const a0 = phase === 'night' ? 0.07 : (phase === 'dusk' ? 0.11 : 0.09);
      const beamH = 78;
      [[0, 0.18, 0.35], [0.18, 0.82, 1], [0.82, 1, 0.35]].forEach(function (st) {
        const sx0 = r.x + r.w * st[0];
        const sx1 = r.x + r.w * st[1];
        const bg = ctx.createLinearGradient(0, floorTop, 0, floorTop + beamH);
        bg.addColorStop(0, 'rgba(' + beam + ',0)');
        bg.addColorStop(0.14, 'rgba(' + beam + ',' + (a0 * st[2] * 0.85).toFixed(3) + ')');
        bg.addColorStop(0.45, 'rgba(' + beam + ',' + (a0 * st[2] * 0.55).toFixed(3) + ')');
        bg.addColorStop(0.8, 'rgba(' + beam + ',' + (a0 * st[2] * 0.18).toFixed(3) + ')');
        bg.addColorStop(1, 'rgba(' + beam + ',0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(sx0, floorTop);
        ctx.lineTo(sx1, floorTop);
        ctx.lineTo(sx1 + slant, floorTop + beamH);
        ctx.lineTo(sx0 + slant, floorTop + beamH);
        ctx.closePath();
        ctx.fill();
      });
    });
    ctx.restore();
  }

  // 방 외곽을 감싸는 나무 단면 액자 — 미니어처 집을 들여다보는 느낌
  function drawRoomFrame(rw, rh) {
    const ft = 7;
    ctx.fillStyle = '#6b4a33';
    ctx.fillRect(-ft, -ft, rw + ft * 2, ft);
    ctx.fillRect(-ft, rh, rw + ft * 2, ft);
    ctx.fillRect(-ft, -ft, ft, rh + ft * 2);
    ctx.fillRect(rw, -ft, ft, rh + ft * 2);
    // 위·왼쪽은 밝게, 아래·오른쪽은 그늘지게
    ctx.fillStyle = 'rgba(216,175,131,.50)';
    ctx.fillRect(-ft, -ft, rw + ft * 2, 2);
    ctx.fillRect(-ft, -ft, 2, rh + ft * 2);
    ctx.fillStyle = 'rgba(26,16,9,.50)';
    ctx.fillRect(-ft, rh + ft - 2, rw + ft * 2, 2);
    ctx.fillRect(rw + ft - 2, -ft, 2, rh + ft * 2);
    // 방 안쪽 얇은 하이라이트
    ctx.fillStyle = 'rgba(255,238,206,.22)';
    ctx.fillRect(-1, -1, rw + 2, 1);
    ctx.fillRect(-1, -1, 1, rh + 2);
  }

  // 바람에 살랑이는 들풀 — 보이는 풀밭 타일에서만 아주 조금씩 흔들립니다
  function drawGrassSway(t) {
    if (scene.interior) return;
    const t0x = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const t1x = Math.min(scene.width - 1, Math.ceil((cam.x + viewW / zoom) / TILE) + 1);
    const t0y = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const t1y = Math.min(scene.height - 1, Math.ceil((cam.y + viewH / zoom) / TILE) + 1);
    for (let ty = t0y; ty <= t1y; ty++) {
      const row = scene.map[ty];
      if (!row) continue;
      for (let tx = t0x; tx <= t1x; tx++) {
        if (row[tx] !== '.') continue;
        const h = ART.hash2(tx, ty, 17);
        if (h > 0.2) continue;
        const sway = Math.sin(t * 1.5 + tx * 0.7 + ty * 0.45) * 1.3;
        const bx = tx * TILE + 3 + Math.floor(ART.hash2(tx, ty, 18) * 9);
        const by = ty * TILE + 6 + Math.floor(ART.hash2(tx, ty, 19) * 6);
        ctx.fillStyle = 'rgba(95,158,90,.55)';
        ctx.fillRect(Math.round(bx + sway), by, 1, 2);
        ctx.fillRect(Math.round(bx + 2 + sway * 1.4), by - 1, 1, 3);
        ctx.fillStyle = 'rgba(168,224,152,.5)';
        ctx.fillRect(Math.round(bx + sway), by, 1, 1);
      }
    }
  }

  // 가구 아래 은은한 바닥 그림자
  function drawFurnShadow(cx, cy, span) {
    const w = Math.max(12, span.w * TILE * 0.78);
    const h = Math.max(4, Math.min(9, span.w * TILE * 0.14));
    ctx.fillStyle = 'rgba(52,36,24,.17)';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 1.5, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function render(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (scene.interior) {
      // 실내 — 어두운 판자 배경 위에 방 하나가 불 켜진 것처럼
      const pat = ctx.createPattern(ART.backdrop(), 'repeat');
      ctx.fillStyle = pat || '#241c17';
      ctx.fillRect(0, 0, viewW, viewH);
    } else {
      ctx.fillStyle = '#7fbf70';
      ctx.fillRect(0, 0, viewW, viewH);
    }

    const size = sceneSize(sceneId);
    const viewWorldW = viewW / zoom, viewWorldH = viewH / zoom;
    const targetCamX = clampCam(self.x - viewWorldW / 2, size.w, viewWorldW);
    const targetCamY = clampCam(self.y - viewWorldH / 2, size.h, viewWorldH);
    camTarget.x = targetCamX;
    camTarget.y = targetCamY;
    const ease = S.joined ? 0.16 : 0.06;
    cam.x += (camTarget.x - cam.x) * ease;
    cam.y += (camTarget.y - cam.y) * ease;

    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(-cam.x, -cam.y);

    if (scene.interior) {
      const rw = scene.width * TILE, rh = scene.height * TILE;
      const glow = ctx.createRadialGradient(rw / 2, rh / 2, Math.min(rw, rh) * 0.2, rw / 2, rh / 2, Math.max(rw, rh) * 0.85);
      glow.addColorStop(0, 'rgba(255,214,150,.16)');
      glow.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(rw / 2 - Math.max(rw, rh) * 0.9, rh / 2 - Math.max(rw, rh) * 0.9, Math.max(rw, rh) * 1.8, Math.max(rw, rh) * 1.8);
      ctx.shadowColor = 'rgba(0,0,0,.6)';
      ctx.shadowBlur = 18;
      ctx.drawImage(GFX.ground, 0, 0);
      ctx.shadowBlur = 0;
      drawInteriorWindows(t);
      drawRoomFrame(rw, rh);
    } else {
      ctx.drawImage(TIME.snowy ? snowGround() : GFX.ground, 0, 0);
      if (!TIME.snowy) drawGrassSway(t);   // 눈이 쌓인 동안엔 잔디가 흔들리지 않습니다
      drawWaterSparkles(t);
    }

    // 바닥에 깔리는 것(러그)은 먼저
    GFX.objects.forEach(function (b) {
      if (seasonHidden(b.o)) return;
      if (b.o.flat) ctx.drawImage(b.sprite.canvas, Math.round(b.x - b.sprite.ax), Math.round(b.y - b.sprite.ay));
    });
    // 내가 놓은 가구 중 바닥에 깔리는 것(러그)
    placedFor(sceneId).forEach(function (f) {
      const def = FURN[f.id];
      if (!def || !def.flat) return;
      if (isMovingItem(f)) return;   // 옮기는 중인 가구는 미리보기로만 보여 줍니다
      const span = furnSize(f);
      const sp = ART.furnitureSprite(f.id, furnRot(f.rot));
      if (!sp) return;
      ctx.drawImage(sp.canvas,
        Math.round((f.x + span.w / 2) * TILE - sp.ax),
        Math.round((f.y + span.h) * TILE - sp.ay));
    });

    // 깊이 정렬: 오브젝트 + 물건 + 밀 + 채집물 + 가구 + 캐릭터
    const drawables = [];
    for (let i = 0; i < GFX.objects.length; i++) {
      const b = GFX.objects[i];
      if (b.o.flat) continue;
      if (seasonHidden(b.o)) continue;   // 12월이 아니면 크리스마스 소품은 그리지 않습니다
      drawables.push({ sortY: b.sortY, type: 'obj', b: b });
    }
    if (sceneId === 'outside') {
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (!itemAvailable(it)) continue;
        drawables.push({ sortY: it.y, type: 'item', it: it });
      }
      for (let i = 0; i < wheatPlots.length; i++) {
        const p = wheatPlots[i];
        drawables.push({ sortY: p.y * TILE, type: 'wheat', plot: p });
      }
      for (let i = 0; i < gatherPlots.length; i++) {
        const p = gatherPlots[i];
        drawables.push({ sortY: p.y * TILE, type: 'gather', plot: p });
      }
      // 텃밭 밭칸과 우물가 고양이
      farmPlotsOf().forEach(function (p) {
        drawables.push({ sortY: p.y * TILE, type: 'plot', plot: p });
      });
      const cat = catObject();
      if (cat) drawables.push({ sortY: cat.y * TILE, type: 'cat', o: cat });
      // 🐄 목장의 소·닭 — 살랑이는 대기 모션으로 그립니다
      animalsOf().forEach(function (a) {
        drawables.push({ sortY: a.y * TILE, type: 'animal', o: a });
      });
    }
    placedFor(sceneId).forEach(function (f) {
      const def = FURN[f.id];
      if (!def || def.flat) return;
      if (isMovingItem(f)) return;   // 옮기는 중인 가구는 미리보기로만 보여 줍니다
      const span = furnSize(f);
      drawables.push({ sortY: (f.y + span.h) * TILE, type: 'furn', f: f, def: def, span: span });
    });
    // 침대에 누운 사람은 침대 그림(발치 기준)보다 위에 그려지도록 아래쪽 정렬값을 살짝 더 줍니다
    drawables.push({ sortY: (self.pose === 'lie' ? self.y + 40 : self.y + seatSortBoost(self)), type: 'player', p: self });
    players.forEach(function (p) {
      if (p.scene !== sceneId) return;
      drawables.push({ sortY: (p.pose === 'lie' ? p.y + 40 : p.y + seatSortBoost(p)), type: 'player', p: p });
    });
    // 🐾 반려동물 — 사람과 같은 깊이 정렬로 그립니다
    if (self.pet && self.petPos) drawables.push({ sortY: self.petPos.y, type: 'pet', p: self });
    players.forEach(function (p) {
      if (p.scene !== sceneId || !p.pet || !p.petPos) return;
      drawables.push({ sortY: p.petPos.y, type: 'pet', p: p });
    });
    // 🥃 재즈바 — 카운터 위 스탠드 조명이 마스터와 술병을 비추는 따뜻한 빛무리
    if (sceneId === 'jazzbar') drawJazzBarGlow();
    drawables.sort(function (a, b) { return a.sortY - b.sortY; });

    drawParticles();

    for (let i = 0; i < drawables.length; i++) {
      const d = drawables[i];
      if (d.type === 'obj') {
        const b = d.b;
        const ox = Math.round(b.x - b.sprite.ax), oy = Math.round(b.y - b.sprite.ay);
        ctx.drawImage(b.sprite.canvas, ox, oy);
        // ❄️ 지붕·나무 위에 소복이 앉은 눈
        if (TIME.snowy) {
          const cap = snowCapOf(b);
          if (cap) ctx.drawImage(cap.canvas, ox, oy);
        }
      } else if (d.type === 'item') {
        drawItem(d.it, t);
      } else if (d.type === 'wheat') {
        drawWheatPlot(d.plot, t);
      } else if (d.type === 'gather') {
        drawGatherPlot(d.plot, t);
      } else if (d.type === 'plot') {
        const st = farmOf(d.plot.id);
        const stage = !st ? 0 : (farmReady(st) ? 2 : 1);
        const sp = ART.farmPlot(st ? st.item : null, stage);
        if (sp) ctx.drawImage(sp.canvas, Math.round(d.plot.x * TILE - sp.ax), Math.round(d.plot.y * TILE - sp.ay));
      } else if (d.type === 'cat') {
        drawCat(d.o, t);
      } else if (d.type === 'animal') {
        drawAnimal(d.o, t);
      } else if (d.type === 'furn') {
        const sp = ART.furnitureSprite(d.f.id, furnRot(d.f.rot));
        if (sp) {
          drawFurnShadow((d.f.x + d.span.w / 2) * TILE, (d.f.y + d.span.h) * TILE, d.span);
          ctx.drawImage(sp.canvas,
            Math.round((d.f.x + d.span.w / 2) * TILE - sp.ax),
            Math.round((d.f.y + d.span.h) * TILE - sp.ay));
        }
      } else if (d.type === 'pet') {
        drawPetFor(d.p, t);
      } else {
        drawPlayer(d.p, t);
      }
    }

    // 집 앞 우편함 새 편지 표시(깃발·봉투 배지)
    drawMailFlags(t);

    // 가구 놓는 중: 반투명 미리보기 (돌린 방향·크기 그대로)
    if (placing && placeGhost && FURN[placing.id]) {
      const span = furnSpan(placing.id, placing.rot);
      const sp = ART.furnitureSprite(placing.id, furnRot(placing.rot));
      if (sp) {
        ctx.globalAlpha = 0.82;
        ctx.drawImage(sp.canvas,
          Math.round((placeGhost.x + span.w / 2) * TILE - sp.ax),
          Math.round((placeGhost.y + span.h) * TILE - sp.ay));
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = placeGhost.ok ? 'rgba(95,158,90,.95)' : 'rgba(224,90,86,.95)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(placeGhost.x * TILE + 1, placeGhost.y * TILE + 1, span.w * TILE - 2, span.h * TILE - 2);
    }

    drawFishingLine(t);

    // 걸어갈 목표 표시
    if (walkMark && walkMark.until > performance.now()) {
      const k = (performance.now() - (walkMark.until - 900)) / 900;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.9 * (1 - k)).toFixed(2) + ')';
      ctx.lineWidth = 1;
      const r = 4 + k * 6;
      ctx.beginPath();
      ctx.arc(walkMark.x, walkMark.y - 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // 화면 공간: 밤 어둡게 + 촛불 빛
    if (sceneId === 'mafia' && M.on) {
      const night = M.phase === 'night';
      ctx.fillStyle = night ? 'rgba(8,10,38,.58)'
        : (M.phase === 'ended' ? 'rgba(20,14,30,.2)' : 'rgba(24,18,26,.16)');
      ctx.fillRect(0, 0, viewW, viewH);
      if (night) {
        // 촛불 하나가 방 가운데를 비추는 느낌 — 가장자리는 더 어둡게
        const gx = viewW / 2, gy = viewH / 2;
        const glow = ctx.createRadialGradient(gx, gy, 16, gx, gy, Math.min(viewW, viewH) * 0.66);
        glow.addColorStop(0, 'rgba(255,190,110,.18)');
        glow.addColorStop(0.45, 'rgba(255,170,90,.06)');
        glow.addColorStop(1, 'rgba(8,10,38,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, viewW, viewH);
      }
    }

    // 마을의 실제 시간(낮·노을·밤) 색조와 가로등·창문·트리 불빛, 겨울 눈송이
    drawDayNight(t);
    drawSnow(t);

    // 화면 공간: 이름표와 말풍선
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawNameTag(self, true);
    players.forEach(function (p) { if (p.scene === sceneId) drawNameTag(p, false); });
    bubbleRects = [];
    drawBubble(self);
    players.forEach(function (p) { if (p.scene === sceneId) drawBubble(p); });
    drawPetLabels(t);
    if (sceneId === 'outside') drawCatBubble(t);
    if (sceneId === 'jazzbar') drawJazzMaster();
    drawNpcTalk();
    if (sceneId === 'holdem') holdemDealerIdle();
    if (sceneId === 'outside') drawAnimalBubble(t);
    if (sceneId === 'outside') drawRanchLabel(t);
    drawInteractHint();
    // 🏃 술래 화면 밖 도망자 방향 화살표
    if (sceneId === 'outside') drawTagDirectionHint(t);

    if (sceneId === 'outside') drawSignLabels();
    if (sceneId === 'outside') drawWheatTimers();
    if (sceneId === 'outside') drawGatherTimers();
    if (sceneId === 'outside') drawFruitTimers();
    if (sceneId === 'outside') drawFarmLabels(t);
    if (sceneId !== 'outside') drawCookingLabel();

    updateActionButton();
    updateGiftNear();

    drawConfetti();
  }

  function project(x, y) {
    return { x: (x - cam.x) * zoom, y: (y - cam.y) * zoom };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // 🏃 술래 발밑에 그리는 붉은 링 — 맥박처럼 살짝 커졌다 작아집니다 (월드 좌표)
  function drawTaggerRing(p, t) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 6.2);
    const cx = p.x, cy = p.y - 1;
    ctx.save();
    ctx.fillStyle = 'rgba(255,64,64,' + (0.14 + 0.10 * pulse).toFixed(2) + ')';
    ctx.strokeStyle = 'rgba(255,58,58,' + (0.72 + 0.26 * pulse).toFixed(2) + ')';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, 11.5 + pulse * 1.4, 5.4 + pulse * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 🏃 술래 화면 가장자리 방향 힌트 — 화면 밖에 있는 가장 가까운 도망자를 가리킵니다
  const tagHintView = { visible: false, x: 0, y: 0, angle: 0, dist: 0, targetNick: '', offscreen: 0, onScreen: 0, clamped: false };

  // 술래잡기 참가자 중 나(술래)를 뺀 도망자 목록 — 같은 장면에 있는 사람만
  function tagHintTargets() {
    const out = [];
    if (!tagPlaying() || !tagIAmTagger() || sceneId !== 'outside') return out;
    players.forEach(function (p) {
      if (p.scene !== sceneId) return;
      if (!p.id || p.id === S.selfId) return;
      if (!tagIdIsParticipant(p.id)) return;
      if (p.id === T.taggerId) return;
      out.push(p);
    });
    return out;
  }

  // 화살표를 피해야 할 화면 요소(상단 HUD·술래 HUD·채팅창·조이스틱·행동 버튼·입력줄)의 사각형
  //   · 매 프레임 getBoundingClientRect를 부르면 모바일이 버벅여 400ms마다만 읽습니다
  let tagHintRectsCache = { at: -1e9, list: [] };
  function tagHintAvoidRects() {
    const now = performance.now();
    if (now - tagHintRectsCache.at < 400) return tagHintRectsCache.list;
    const rects = [];
    const add = function (el, pad) {
      if (!el || el.hidden) return;
      let st = null;
      try { st = getComputedStyle(el); } catch (e) { return; }
      if (!st || st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      rects.push({ x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 });
    };
    add(dom.hud, 6);
    add(dom.tagHud, 6);
    add(dom.tagLobby, 6);
    add(dom.chatPanel, 6);
    add(dom.chatBar, 6);
    add(dom.stick, 6);
    add(dom.actionBtn, 8);
    tagHintRectsCache = { at: now, list: rects };
    return rects;
  }

  function tagHintHits(x, y, hw, hh, rects) {
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (x + hw > r.x && x - hw < r.x + r.w && y + hh > r.y && y - hh < r.y + r.h) return true;
    }
    return false;
  }

  // 화면 공간 — 술래에게만, 도망자가 화면 밖에 있을 때만
  function drawTagDirectionHint(t) {
    tagHintView.visible = false;
    if (!tagPlaying() || !tagIAmTagger() || sceneId !== 'outside') return;
    if (mapOpen) return;   // 지도를 보고 있을 때는 미니맵이 안내합니다
    const list = tagHintTargets();
    if (!list.length) return;

    const seenMargin = 24;
    const selfPt = project(self.x, self.y - 10);
    let nearest = null, nearestD = Infinity, onScreen = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const pt = project(p.x, p.y - 10);
      const visible = pt.x >= -seenMargin && pt.x <= viewW + seenMargin && pt.y >= -seenMargin && pt.y <= viewH + seenMargin;
      if (visible) { onScreen += 1; continue; }
      const d = Math.hypot(p.x - self.x, p.y - self.y);
      if (d < nearestD) { nearestD = d; nearest = p; }
    }
    tagHintView.offscreen = list.length - onScreen;
    tagHintView.onScreen = onScreen;
    if (onScreen > 0 || !nearest) return;   // 도망자가 이미 화면에 보이면 화살표 숨김

    const tp = project(nearest.x, nearest.y - 10);
    const ang = Math.atan2(tp.y - selfPt.y, tp.x - selfPt.x);
    const cs = Math.cos(ang), sn = Math.sin(ang);

    // 화살표 알맹이(원형 배지) 크기와 화면 가장자리 여백
    const rad = 19, halfW = rad + 4, halfH = rad + 4;
    const margin = 10;
    const minX = margin + halfW, maxX = viewW - margin - halfW;
    const minY = margin + halfH, maxY = viewH - margin - halfH;
    if (maxX <= minX || maxY <= minY) return;

    const ox = Math.max(minX, Math.min(maxX, selfPt.x));
    const oy = Math.max(minY, Math.min(maxY, selfPt.y));
    let tMax = Infinity;
    if (cs > 0.0001) tMax = Math.min(tMax, (maxX - ox) / cs);
    else if (cs < -0.0001) tMax = Math.min(tMax, (minX - ox) / cs);
    if (sn > 0.0001) tMax = Math.min(tMax, (maxY - oy) / sn);
    else if (sn < -0.0001) tMax = Math.min(tMax, (minY - oy) / sn);
    if (!isFinite(tMax) || tMax < 0) return;

    // 가장자리부터 안쪽으로 물러나며 HUD·조이스틱·채팅창과 겹치지 않는 자리를 찾습니다
    const rects = tagHintAvoidRects();
    let bx = ox + cs * tMax, by = oy + sn * tMax, placed = false;
    tagHintView.clamped = false;
    for (let k = 0; k < 70; k++) {
      const tt = tMax - k * 7;
      if (tt < 6) break;
      const qx = ox + cs * tt, qy = oy + sn * tt;
      if (!tagHintHits(qx, qy, halfW, halfH, rects)) {
        bx = qx; by = qy; placed = true;
        tagHintView.clamped = k > 0;
        break;
      }
    }
    if (!placed) { bx = Math.max(minX, Math.min(maxX, bx)); by = Math.max(minY, Math.min(maxY, by)); }

    // 깜빡임 — 시선을 끌되 과하지 않게
    const pulse = 0.5 + 0.5 * Math.sin(t * 7.4);
    const scale = 1 + 0.07 * pulse;

    ctx.save();
    ctx.translate(bx, by);
    // 배지 그림자
    ctx.fillStyle = 'rgba(60,10,10,.28)';
    ctx.beginPath();
    ctx.ellipse(0, rad * 0.72, rad * 1.02, rad * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // 붉은 원 — 테두리는 크림색으로 마을 UI와 맞춥니다
    const glow = ctx.createRadialGradient(-rad * 0.3, -rad * 0.35, rad * 0.25, 0, 0, rad);
    glow.addColorStop(0, '#ff6b5e');
    glow.addColorStop(0.6, '#e02b28');
    glow.addColorStop(1, '#a4161a');
    ctx.scale(scale, scale);
    ctx.fillStyle = glow;
    ctx.strokeStyle = 'rgba(255,246,232,' + (0.82 + 0.18 * pulse).toFixed(2) + ')';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 방향 삼각형 — 대상을 향해 바깥을 가리킵니다
    ctx.rotate(ang);
    ctx.fillStyle = '#fff8ee';
    ctx.beginPath();
    ctx.moveTo(rad * 0.62, 0);
    ctx.lineTo(-rad * 0.26, -rad * 0.42);
    ctx.lineTo(-rad * 0.06, 0);
    ctx.lineTo(-rad * 0.26, rad * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-ang);
    // 👹 표식 — 배지 위쪽에 작은 원
    ctx.fillStyle = 'rgba(255,248,238,.96)';
    ctx.beginPath();
    ctx.arc(0, -rad - 8, 8.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '900 12px ' + FONT_STACK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b0261f';
    ctx.fillText('👹', 0, -rad - 7.4);
    ctx.restore();

    // 거리 — 배지 안쪽에 작은 알약 (방향과 반대로 조금 들어간 자리)
    const distTiles = Math.max(1, Math.round(nearestD / TILE));
    const label = distTiles + '칸';
    const lx = Math.max(minX - halfW + 24, Math.min(maxX + halfW - 24, bx - cs * (rad + 18)));
    const ly = Math.max(minY - halfH + 10, Math.min(maxY + halfH - 10, by - sn * (rad + 18)));
    ctx.save();
    ctx.font = '900 10.5px ' + FONT_STACK;
    const tw = ctx.measureText(label).width;
    const pw = tw + 14, ph = 18;
    ctx.fillStyle = 'rgba(150,20,20,.90)';
    roundRect(lx - pw / 2, ly - ph / 2, pw, ph, ph / 2);
    ctx.fill();
    ctx.fillStyle = '#fff6ea';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx, ly + 0.5);
    ctx.restore();

    tagHintView.visible = true;
    tagHintView.x = Math.round(bx);
    tagHintView.y = Math.round(by);
    tagHintView.angle = Math.round(ang * 100) / 100;
    tagHintView.dist = distTiles;
    tagHintView.targetNick = nearest.nickname || '';
  }

  function drawNameTag(p, isSelf) {
    if (!S.joined) return;
    const foot = project(p.x, p.y);
    if (foot.y < -40 || foot.y > viewH + 40 || foot.x < -60 || foot.x > viewW + 60) return;
    const pid = isSelf ? S.selfId : p.id;
    const tagOn = !!(T.on && (T.phase === 'countdown' || T.phase === 'playing') && tagIAmParticipant() && pid && tagIdIsParticipant(pid));
    const isTagger = !!(tagOn && pid === T.taggerId);
    const immune = !!(tagOn && !isTagger && tagImmuneLeft(pid) > 0);
    const label = (p.ghost ? '👻 ' : '') + ((isSelf ? p.nickname + ' (나)' : p.nickname) || '이웃') + (immune ? ' 🛡️' : '');
    // 🏷️ 달고 있는 칭호 — 이름표 왼쪽에 작은 배지로 붙입니다 (같은 마을 사람 모두에게 보입니다)
    const title = TITLE_BY_ID[isSelf ? (p.title || S.title) : (p.title || '')] || null;
    const titleText = title ? (title.emoji + ' ' + title.name) : '';
    // 칭호 갈래별 배지 색 — 농사(초록) · 낚시(파랑) · 제빵(호박색) · 게임(보라)
    const titleColor = title ? titleKindOf(title.kind).badge : '#3f7338';
    ctx.font = FONT_11;
    const tw = ctx.measureText(label).width;
    const w = tw + 12, h = 17;
    let badgeW = 0, badgeH = 15;
    if (title) {
      ctx.font = TITLE_FONT;
      badgeW = ctx.measureText(titleText).width + 10;
    }
    const gapW = title ? 4 : 0;
    const totalW = badgeW + gapW + w;
    // 이름이 길어도 화면 밖으로 잘이지지 않게 살짝 밀어 넣습니다
    const gx = Math.max(3, Math.min(foot.x - totalW / 2, viewW - totalW - 3));
    const y = foot.y + 5;
    if (title) {
      // 칭호 배지 — 크림색 바탕에 칭호 색 테두리·글씨
      const by = y + (h - badgeH) / 2;
      ctx.fillStyle = 'rgba(255,250,241,.96)';
      roundRect(gx, by, badgeW, badgeH, 7.5);
      ctx.fill();
      ctx.strokeStyle = titleColor;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = titleColor;
      ctx.font = TITLE_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(titleText, gx + badgeW / 2, by + badgeH / 2 + 0.5);
      ctx.font = FONT_11;
    }
    const x = gx + badgeW + gapW;
    ctx.fillStyle = isTagger ? 'rgba(204,48,48,.95)' : (isSelf ? 'rgba(95,158,90,.92)' : 'rgba(48,39,31,.68)');
    roundRect(x, y, w, h, 8);
    ctx.fill();
    if (isSelf || isTagger) {
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = '#fff8ec';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
    // 👹 술래 — 머리 위에 붉은 배지
    if (isTagger) {
      const head = project(p.x, p.y - SPR.height);
      const badge = '👹 술래';
      ctx.font = FONT_11B;
      const bw = ctx.measureText(badge).width + 14, bh = 18;
      const bx = head.x - bw / 2, by = head.y - bh - 6;
      ctx.fillStyle = 'rgba(214,48,48,.96)';
      ctx.strokeStyle = 'rgba(255,255,255,.88)';
      ctx.lineWidth = 1;
      roundRect(bx, by, bw, bh, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff8ec';
      ctx.fillText(badge, head.x, by + bh / 2 + 0.5);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // 집 표지판 위에 "빈집" 또는 "{이름}의 집"을 그립니다
  // 이름이 길면 두 줄로 나눠 표지판 위에 얹습니다.
  function signLabelLines(label, maxW) {
    let size = 9 * Math.min(1.6, Math.max(1, zoom / 2.2));
    ctx.font = '800 ' + size.toFixed(1) + 'px ' + FONT_STACK;
    let lines = [label];
    if (ctx.measureText(label).width > maxW) {
      // "○○의 집" 은 이름과 "의 집"을 나눠 두 줄로 — 이름이 길어도 표지판 위에서 읽힙니다
      if (label.slice(-3) === '의 집' && label.length > 5) lines = [label.slice(0, -3).trim(), '의 집'];
      else {
        const cut = label.indexOf('(');
        if (cut > 0 && cut < label.length - 1) lines = [label.slice(0, cut), label.slice(cut)];
        else {
          const sp = label.lastIndexOf(' ');
          if (sp > 0) lines = [label.slice(0, sp), label.slice(sp + 1)];
        }
      }
    }
    while (size > 5.5 && lines.some(function (l) { return ctx.measureText(l).width > maxW; })) {
      size -= 0.5;
      ctx.font = '800 ' + size.toFixed(1) + 'px ' + FONT_STACK;
    }
    return { lines: lines, size: size };
  }

  function drawSignLabels() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < scene.objects.length; i++) {
      const o = scene.objects[i];
      if (o.kind !== 'sign') continue;
      const p = project(o.x * TILE, o.y * TILE - 23);
      if (p.x < -80 || p.x > viewW + 80 || p.y < -40 || p.y > viewH + 40) continue;
      const label = signLabel(o.house);
      const maxW = 26 * zoom - 6;
      ctx.font = '800 ' + (9 * Math.min(1.6, Math.max(1, zoom / 2.2))).toFixed(1) + 'px ' + FONT_STACK;
      const laid = signLabelLines(label, maxW);
      const mine = S.claims[o.house] && S.claims[o.house].nick === S.nickname;
      const lineH = laid.size * 1.12;
      // 한 줄이든 두 줄이든 글자 뭉치 전체가 푯말 판넬의 세로 가운데에 오도록 맞춥니다.
      // (예전에는 마지막 줄을 기준으로 위로 쌓아 두 줄일 때 윗줄이 판넬 위 테두리에 붙었습니다)
      const y0 = p.y - (laid.lines.length - 1) * lineH / 2;
      // 잔디·벽 위에서도 읽히도록 밝은 테두리를 살짝 두릅니다
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(1.4, laid.size * 0.34);
      ctx.strokeStyle = 'rgba(255,250,238,.92)';
      for (let k = 0; k < laid.lines.length; k++) ctx.strokeText(laid.lines[k], p.x, y0 + k * lineH);
      ctx.restore();
      ctx.fillStyle = mine ? '#3f6f33' : (S.claims[o.house] ? '#4a3a2c' : '#8d7c66');
      for (let k = 0; k < laid.lines.length; k++) ctx.fillText(laid.lines[k], p.x, y0 + k * lineH);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // 아직 자라는 밀 위에 남은 시간을 작게 보여 줍니다
  function drawWheatTimers() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < wheatPlots.length; i++) {
      const p = wheatPlots[i];
      if (wheatReady(p.id)) continue;
      const left = Math.max(1, Math.ceil((WHEAT_REGEN_MS - wheatElapsed(p.id)) / 1000));
      const pt = project(p.x * TILE, p.y * TILE - 20);
      if (pt.x < -40 || pt.x > viewW + 40 || pt.y < -30 || pt.y > viewH + 30) continue;
      const label = '🌱 ' + left + '초';
      ctx.font = FONT_11B;
      const w = ctx.measureText(label).width + 12;
      const x = pt.x - w / 2, y = pt.y - 9;
      ctx.fillStyle = 'rgba(58,47,35,.72)';
      roundRect(x, y, w, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#ffeeb8';
      ctx.fillText(label, pt.x, y + 9.5);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // 우물가 고양이 — 숨쉬기·꼬리 흔들기 4프레임
  function drawCat(o, t) {
    const f = Math.floor(t * 2.4) % 4;
    const sp = ART.catSprite(f);
    if (!sp) return;
    // 하트가 차오르는 동안 살짝 둥실
    const hop = performance.now() < catHeartPop ? Math.round(Math.sin(t * 14) * 1.5) : 0;
    ctx.drawImage(sp.canvas, Math.round(o.x * TILE - sp.ax), Math.round(o.y * TILE - sp.ay + hop));
  }

  // 🐄 소 · 🐓 닭 — 꼬리 살랑·머리 까닥·눈 깜빡임 4프레임 (동물마다 박자를 살짝 다르게)
  function drawAnimal(o, t) {
    const phase = (o.x * 3.1 + o.y * 1.7) % 4;
    const f = Math.floor(t * 2.2 + phase) % 4;
    const sp = o.kind === 'cow' ? ART.cowSprite(f) : ART.chickenSprite(f);
    if (!sp) return;
    const talking = animalTalk && animalTalk.id === o.id && animalTalk.until > performance.now();
    const hop = talking ? Math.round(-Math.abs(Math.sin(t * 8)) * 1.6) : 0;
    ctx.drawImage(sp.canvas, Math.round(o.x * TILE - sp.ax), Math.round(o.y * TILE - sp.ay + hop));
  }

  // 🐾 반려동물 — 고양이·강아지·토끼·햄스터가 캐릭터 뒤를 졸졸 따라옵니다
  function drawPetFor(p, t) {
    if (!p.pet || !p.petPos) return;
    const frame = Math.floor(p.petAnimT || 0) % 4;
    const sp = ART.petSprite(p.pet.sp, p.pet.c, frame, p.petDir || p.dir || 'down');
    if (!sp) return;
    const hop = p.petHearts && performance.now() < p.petHearts ? -Math.abs(Math.sin(t * 12)) * 1.6 : 0;
    ctx.drawImage(sp.canvas, Math.round(p.petPos.x - sp.ax), Math.round(p.petPos.y - sp.ay + hop));
  }

  // 💗 친밀도 100(최고의 친구)인 반려동물 머리 위에 뜨는 작은 도트 하트
  //    이름표 오른쪽에 놓아 [🍖 배고파요] 말풍선(이름표 위)과 겹치지 않습니다.
  const PET_HEART_ROWS = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  function drawPetHeart(x, y, t, cell) {
    const c = cell || 2;
    const bob = Math.sin(t * 3) > 0.6 ? -1 : 0;   // 살랑살랑 떠 있는 느낌
    const ox = Math.round(x - (7 * c) / 2), oy = Math.round(y - (6 * c) / 2) + bob;
    for (let r = 0; r < PET_HEART_ROWS.length; r++) {
      const row = PET_HEART_ROWS[r];
      for (let i = 0; i < row.length; i++) {
        if (row.charAt(i) !== '#') continue;
        ctx.fillStyle = r === 0 ? '#f57e96' : '#e2555f';
        ctx.fillRect(ox + i * c, oy + r * c, c, c);
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,.85)';   // 반짝 하이라이트
    ctx.fillRect(ox + c, oy + c, c, c);
  }

  // 반려동물 이름표와 배고픔 말풍선 — 화면 공간에 그립니다
  function drawPetLabels(t) {
    const list = [];
    if (self.pet && self.petPos) list.push(self);
    players.forEach(function (p) { if (p.pet && p.petPos && p.scene === sceneId) list.push(p); });
    if (!list.length) return;
    const now = performance.now();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    list.forEach(function (p) {
      const pos = p.petPos;
      const pk = (ART.PET_SCALE && ART.PET_SCALE[p.pet.sp]) || 1;
      const head = project(pos.x, pos.y - Math.round(26 * pk) - 3);
      if (head.x < -70 || head.x > viewW + 70 || head.y < -50 || head.y > viewH + 50) return;
      const mine = p === self;
      const name = String(p.pet.n || '친구');
      const maxBond = !!p.pet.maxBond;
      ctx.font = FONT_11B;
      // 💗 친밀도 100이면 이름표 안 오른쪽에 작은 하트를 넣어 이름표만 커집니다
      const nw = ctx.measureText(name).width + (maxBond ? 27 : 12);
      ctx.fillStyle = 'rgba(255,250,241,.82)';
      roundRect(head.x - nw / 2, head.y - 7, nw, 14, 7);
      ctx.fill();
      ctx.fillStyle = '#5b4a3a';
      ctx.fillText(name, head.x - (maxBond ? 7 : 0), head.y + 0.5);
      if (maxBond) drawPetHeart(head.x + nw / 2 - 8, head.y, t, 1);
      let text = '';
      if (mine) {
        if (petTalk && petTalk.until > now) text = petTalk.text;
        else if (petHungry()) text = '🍖 배고파요..';
      } else {
        if (p.petTalkObj && p.petTalkObj.until > now) text = p.petTalkObj.text;
        else if (p.pet.hungry) text = '🍖 배고파요..';
      }
      if (!text) return;
      ctx.font = FONT_115;
      const tw = ctx.measureText(text).width + 16;
      const bx = head.x - tw / 2, by = head.y - 26;
      ctx.fillStyle = 'rgba(255,252,244,.97)';
      ctx.strokeStyle = 'rgba(74,58,45,.18)';
      ctx.lineWidth = 1;
      roundRect(bx, by, tw, 20, 10);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(head.x - 4, by + 20);
      ctx.lineTo(head.x, by + 26);
      ctx.lineTo(head.x + 4, by + 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a2f28';
      ctx.fillText(text, head.x, by + 10.5);
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // 고양이 머리 위 말풍선 — 쓰다듬으면 '야옹~ 🐱', 하트가 차면 하트 줄
  function drawCatBubble(t) {
    const o = catObject();
    if (!o) return;
    const now = performance.now();
    const talking = catTalk && catTalk.until > now;
    const popping = now < catHeartPop;
    const near = nearCat();
    if (!talking && !popping && !near) return;
    const head = project(o.x * TILE, o.y * TILE - 26);
    if (head.x < -60 || head.x > viewW + 60 || head.y < -40 || head.y > viewH + 40) return;
    const lines = [];
    if (talking) lines.push(catTalk.text);
    if ((popping || near) && S.catLove > 0) lines.push(heartsText(S.catLove, CAT_FEED_MAX));
    if (popping) lines.push(S.catLove + ' / ' + CAT_FEED_MAX);
    if (!lines.length) return;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let maxW = 0;
    lines.forEach(function (l, i) {
      ctx.font = i === 0 && talking ? FONT_115 : FONT_11B;
      maxW = Math.max(maxW, ctx.measureText(l).width);
    });
    const padX = 9, lineH = 15;
    const w = maxW + padX * 2, h = lines.length * lineH + 8;
    const x = head.x - w / 2;
    const y = head.y - 20 - h;
    ctx.fillStyle = 'rgba(255,252,244,.97)';
    ctx.strokeStyle = 'rgba(74,58,45,.18)';
    ctx.lineWidth = 1;
    roundRect(x, y, w, h, 9);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(head.x - 5, y + h);
    ctx.lineTo(head.x, y + h + 6);
    ctx.lineTo(head.x + 5, y + h);
    ctx.closePath();
    ctx.fill();
    lines.forEach(function (l, i) {
      const isHearts = l.indexOf('♥') !== -1 || l.indexOf('♡') !== -1;
      ctx.font = i === 0 && talking && !isHearts ? FONT_115 : FONT_11B;
      ctx.fillStyle = isHearts ? '#e0656a' : '#3a2f28';
      ctx.fillText(l, head.x, y + 4 + lineH * i + lineH / 2);
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // 텃밭 밭칸 위 — 자라는 중이면 남은 초, 다 자랐으면 남은 수확 횟수
  function drawFarmLabels(t) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const near = findNearPlot();
    farmPlotsOf().forEach(function (o) {
      const p = farmOf(o.id);
      const pt = project(o.x * TILE, o.y * TILE - 26);
      if (pt.x < -50 || pt.x > viewW + 50 || pt.y < -30 || pt.y > viewH + 30) return;
      let label = '';
      let bg = 'rgba(58,47,35,.72)';
      let fg = '#ffeeb8';
      if (!p) {
        // 빈 밭은 지금 가까이 선 밭 하나만 안내합니다
        if (!near || near.id !== o.id) return;
        label = S.hoe ? '🌱 심기' : '호미 필요';
        bg = S.hoe ? 'rgba(79,140,86,.8)' : 'rgba(150,90,70,.8)';
        fg = '#f4ffe8';
      } else if (farmReady(p)) {
        label = '🧺 ' + p.left + '/' + FARM_MAX;
        bg = 'rgba(64,124,70,.85)';
      } else {
        label = '🌱 ' + Math.max(1, Math.ceil(farmLeftMs(p) / 1000)) + '초';
      }
      ctx.font = FONT_11B;
      const w = ctx.measureText(label).width + 12;
      const x = pt.x - w / 2, y = pt.y - 9;
      ctx.fillStyle = bg;
      roundRect(x, y, w, 18, 9);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.fillText(label, pt.x, y + 9.5);
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function wrapText(text, maxW, font) {
    ctx.font = font;
    const lines = [];
    let cur = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '\n') { lines.push(cur); cur = ''; continue; }
      const test = cur + ch;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = ch;
      } else {
        cur = test;
      }
      if (lines.length >= 3) break;
    }
    if (cur && lines.length < 3) lines.push(cur);
    return lines;
  }

  let bubbleRects = [];

  function drawBubble(p) {
    if (!p.bubble) return;
    if (performance.now() > p.bubble.until) { p.bubble = null; return; }
    const head = project(p.x, p.y - SPR.height + 4);
    const font = FONT_115;
    const lines = wrapText(p.bubble.text, 132, font);
    if (!lines.length) return;
    ctx.font = font;
    let maxW = 0;
    lines.forEach(function (l) { maxW = Math.max(maxW, ctx.measureText(l).width); });
    const padX = 8, padY = 6, lineH = 15;
    const w = Math.min(maxW + padX * 2, 148);
    const h = lines.length * lineH + padY * 2;
    const x = head.x - w / 2;
    let y = head.y - 30 - h;
    // 두 사람이 가까이 서 있으면 말풍선이 겹치지 않게 위로 쌓습니다
    for (let guard = 0; guard < 4; guard++) {
      const hit = bubbleRects.some(function (r) {
        return !(x + w < r.x || x > r.x + r.w || y + h < r.y || y > r.y + r.h);
      });
      if (!hit) break;
      y -= h + 5;
    }
    bubbleRects.push({ x: x, y: y, w: w, h: h });
    ctx.fillStyle = 'rgba(255,252,244,.97)';
    ctx.strokeStyle = 'rgba(74,58,45,.18)';
    ctx.lineWidth = 1;
    roundRect(x, y, w, h, 9);
    ctx.fill();
    ctx.stroke();
    // 꼬리
    const tailTop = y + h - 1;
    const tailBottom = head.y - 26;
    ctx.fillStyle = 'rgba(255,252,244,.97)';
    if (tailBottom > tailTop) {
      ctx.fillRect(head.x - 1, tailTop, 2, tailBottom - tailTop);
    }
    ctx.beginPath();
    ctx.moveTo(head.x - 5, tailBottom);
    ctx.lineTo(head.x, tailBottom + 6);
    ctx.lineTo(head.x + 5, tailBottom);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2f28';
    ctx.textAlign = 'center';
    lines.forEach(function (l, i) {
      ctx.fillText(l, x + w / 2, y + padY + lineH * i + 11);
    });
    ctx.textAlign = 'left';
  }

  // 지금 할 수 있는 행동을 대상 위에 살짝 보여 줍니다
  // (모바일·터치 화면에서는 오른쪽 아래 동그란 행동 버튼이 같은 안내를 하므로, 머리 위 노란 타원은 그리지 않습니다)
  const interactHintMQ = window.matchMedia ? window.matchMedia('(pointer: coarse), (max-width: 820px)') : null;
  function interactHintAllowed() {
    return !(interactHintMQ && interactHintMQ.matches);
  }

  function drawInteractHint() {
    if (!interactHintAllowed()) return;
    if (!interaction || fishing) return;
    let px = 0, py = 0, label = interaction.label;
    if (interaction.kind === 'item') {
      px = interaction.item.x; py = interaction.item.y - 18;
    } else if (interaction.kind === 'wheat') {
      px = interaction.plot.x * TILE; py = interaction.plot.y * TILE - 30;
    } else if (interaction.kind === 'gather') {
      px = interaction.plot.x * TILE; py = interaction.plot.y * TILE - 30;
    } else if (interaction.kind === 'fruit') {
      px = interaction.tree.x * TILE; py = interaction.tree.y * TILE - 44;
    } else if (interaction.kind === 'fish') {
      px = interaction.spot.x * TILE; py = interaction.spot.y * TILE - 34;
    } else if (interaction.kind === 'sign') {
      px = interaction.sign.x * TILE; py = interaction.sign.y * TILE - 40;
    } else if (interaction.kind === 'mailbox') {
      px = interaction.box.x * TILE; py = interaction.box.y * TILE - 54;
    } else if (interaction.kind === 'door') {
      const d = interaction.door.doorAt || interaction.door;
      px = d.x * TILE; py = d.y * TILE - 40;
    } else if (interaction.kind === 'baker') {
      px = interaction.npc.x * TILE; py = interaction.npc.y * TILE - 42;
    } else if (interaction.kind === 'merchant') {
      px = interaction.npc.x * TILE; py = interaction.npc.y * TILE - 42;
    } else if (interaction.kind === 'exit') {
      px = scene.exit.x * TILE; py = scene.exit.y * TILE - 48;
    } else if (interaction.kind === 'stove') {
      const st = interaction.stove;
      const span = furnSize(st);
      px = (st.x + span.w / 2) * TILE; py = st.y * TILE - 34;
    } else if (interaction.kind === 'holdem') {
      // 홀덤펍 테이블 위에 안내 말품을 띄워 둔다
      const t = scene.objects.filter(function (o) { return o.kind === 'holdem_table'; })[0];
      if (t) { px = t.x * TILE; py = (t.y - 1.6) * TILE; }
    } else if (interaction.kind === 'tagCatch') {
      px = interaction.target.x; py = interaction.target.y - 26;
    } else if (interaction.kind === 'stairs') {
      // 🏡 계단 안내 — 계단 위쪽에 (화면 왼쪽 위 구석에 뜨던 문제)
      const st = interaction.stair;
      if (st) { px = st.x * TILE; py = st.y * TILE - 46; }
    } else if (interaction.kind === 'craftsman') {
      px = interaction.npc.x * TILE; py = interaction.npc.y * TILE - 42;
    }
    const head = project(px, py);
    if (head.x < -80 || head.x > viewW + 80 || head.y < -40 || head.y > viewH + 40) return;
    const text = 'Space · ' + label;
    ctx.font = FONT_11B;
    const tw = Math.ceil(ctx.measureText(text).width);
    const w = tw + 20, h = 20;
    // 화면 왼쪽·오른쪽 끝에서 말풍선이 잘리지 않도록 안쪽으로 붙입니다
    const x = Math.max(6, Math.min(viewW - w - 6, head.x - w / 2));
    const y = Math.max(6, Math.min(viewH - h - 8, head.y - 26));
    ctx.fillStyle = interaction.kind === 'wheat' || interaction.kind === 'baker' ||
      interaction.kind === 'gather' || interaction.kind === 'fish' || interaction.kind === 'merchant' ||
      interaction.kind === 'fruit'
      ? 'rgba(250,232,170,.96)' : 'rgba(242,201,76,.96)';
    ctx.strokeStyle = 'rgba(120,85,25,.28)';
    ctx.lineWidth = 1;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4a3413';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 글자는 화면 끝에서 밀려난 뒤의 '상자' 기준 정가운데에 그립니다
    // (예전에는 캐릭터 머리 좌표(head.x)에 그려서, 상자만 안쪽으로 밀리면 글자가 왼쪽으로 쏠려 잘렸어요)
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  /* ------------------------------------------------------------------ 🌙 낮·노을·밤과 불빛 */
  // 화면 색조는 화면 좌표에서, 가로등·집 창문·크리스마스 트리 불빛은 마을 좌표에서 그립니다.
  // 서울 시계가 06:30~16:59 낮, 17:00~18:29 노을, 18:30~06:29 밤입니다.
  // ❄️ 함박눈 — 화이트 크리스마스(12월 23~25일) 사흘 동안 화면에 부드럽게 내립니다
  const snowFlakes = [];
  for (let i = 0; i < 58; i++) {
    snowFlakes.push({
      x: Math.random(),
      y0: Math.random() * 1.1,
      spd: 0.020 + Math.random() * 0.038,   // 화면 높이 대비 초당 — 굵은 눈이라 조금 느리게
      r: Math.random() < 0.55 ? 2 : 3,
      drift: 0.4 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2
    });
  }

  function drawSnow(t) {
    if (scene.interior || !TIME.snowy) return;   // 실내·마피아방·눈 없는 날에는 내리지 않습니다
    ctx.save();
    for (let i = 0; i < snowFlakes.length; i++) {
      const f = snowFlakes[i];
      const y = ((f.y0 + t * f.spd) % 1.08) * viewH;
      const x = f.x * viewW + Math.sin(t * f.drift + f.phase) * 11;
      const tw = 0.5 + 0.5 * Math.sin(t * 1.6 + f.phase);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.42 * tw).toFixed(2) + ')';
      ctx.fillRect(Math.round(x), Math.round(y), f.r, f.r);
      if (f.r > 2) {
        ctx.fillStyle = 'rgba(236,246,255,.6)';
        ctx.fillRect(Math.round(x) - 1, Math.round(y) + 1, f.r + 2, 1);
        ctx.fillRect(Math.round(x) + 1, Math.round(y) - 1, 1, f.r + 1);
      }
    }
    ctx.restore();
  }

  // 집·빵집·잡화점 창문 자리 (스프라이트 그린 자리와 같은 좌표)
  function windowRects(o) {
    // ♠️ 홀덤펍 — 벽에 난 창문 두 개의 위치 (art.js의 holdemPub와 같은 자리)
    if (o.kind === 'holdem_pub') {
      const bx = o.x * TILE, by = o.y * TILE;
      return [-44, 16].map(function (wx) {
        return { x: bx + wx, y: by - 41, w: 20, h: 18 };
      });
    }
    // 🥃 재즈바 로우 타이드 — 벽에 난 호박색 창문 두 개 (art.js의 jazzBarBuilding과 같은 자리)
    if (o.kind === 'jazzbar') {
      const bx = o.x * TILE, by = o.y * TILE;
      return [-50, 24].map(function (wx) {
        return { x: bx + wx + (o.flip ? -22 : 0), y: by - 45, w: 22, h: 18 };
      });
    }
    // 🪑 공방 가구점 — 세로 나무널 벽에 난 나무 덧창 두 개 (art.js의 workshopBuilding과 같은 자리)
    if (o.kind === 'workshop') {
      const bx = o.x * TILE, by = o.y * TILE;
      return [-50, 32].map(function (wx) {
        return { x: bx + (o.flip ? -(wx + 16) : wx), y: by - 40, w: 16, h: 14 };
      });
    }
    // 🐾 유기동물 분양소(애견샵) — 동물 발자국 커튼을 건 창문 두 개 (art.js의 shelterBuilding과 같은 자리)
    if (o.kind === 'shelter') {
      const bx = o.x * TILE, by = o.y * TILE;
      return [-46, 28].map(function (wx) {
        return { x: bx + (o.flip ? -(wx + 16) : wx), y: by - 42, w: 16, h: 12 };
      });
    }
    // 💇 동네 미용실 — 가발 마네킹을 세운 쇼윈도 두 개 (art.js의 salonBuilding과 같은 자리)
    if (o.kind === 'salon') {
      const bx = o.x * TILE, by = o.y * TILE;
      return [-42, 20].map(function (wx) {
        return { x: bx + (o.flip ? -(wx + 22) : wx), y: by - 29, w: 22, h: 19 };
      });
    }
    const big = o.kind !== 'house';
    const wallW = big ? 124 : 100, wallH = big ? 54 : 46;
    const half = wallW / 2;
    const winY = -wallH + (big ? 10 : 12);
    const winW = 16, winH = big ? 12 : 14;
    const wins = big ? [-half + 12, half - 30] : [-half + 10, half - 28];
    const bx = o.x * TILE, by = o.y * TILE;
    return wins.map(function (wx) {
      const x0 = o.flip ? -(wx + winW) : wx;
      return { x: bx + x0, y: by + winY, w: winW, h: winH };
    });
  }

  function glowAt(x, y, r, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,214,140,' + (a).toFixed(3) + ')');
    g.addColorStop(0.45, 'rgba(255,186,110,' + (a * 0.45).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // 마을에서 밤에 불이 켜지는 곳들을 그립니다 (globalCompositeOperation: 'lighter')
  function drawNightLights(t, strength) {
    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(-cam.x, -cam.y);
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < scene.objects.length; i++) {
      const o = scene.objects[i];
      if (seasonHidden(o)) continue;
      if (o.kind === 'lamp') {
        // 가로등 불빛 — 등 아래로 은은한 빛무리
        const x = o.x * TILE, y = o.y * TILE - 39;
        glowAt(x, y, 46, 0.36 * strength);
        ctx.fillStyle = 'rgba(255,238,180,' + (0.32 * strength).toFixed(2) + ')';
        ctx.fillRect(x - 3, y - 3, 6, 6);
      } else if (o.kind === 'house' || o.kind === 'bakery' || o.kind === 'shop' || o.kind === 'holdem_pub' ||
                 o.kind === 'workshop' || o.kind === 'shelter' || o.kind === 'salon') {
        // 창문 노란 불빛 — 집·빵집·잡화점과 같은 따뜻한 불빛을 가게(공방·분양소·미용실) 창에도 켭니다.
        // 미용실 쇼윈도는 창이 커서 빛무리를 조금 넓게 잡아요.
        const winGlow = o.kind === 'holdem_pub' ? 34 : o.kind === 'salon' ? 38 : 30;
        windowRects(o).forEach(function (w) {
          const cx = w.x + w.w / 2, cy = w.y + w.h / 2;
          glowAt(cx, cy, winGlow, (o.kind === 'holdem_pub' ? 0.3 : 0.26) * strength);
          ctx.fillStyle = 'rgba(255,202,116,' + (0.24 * strength).toFixed(2) + ')';
          ctx.fillRect(w.x, w.y, w.w, w.h);
          ctx.fillStyle = 'rgba(255,246,214,' + (0.2 * strength).toFixed(2) + ')';
          ctx.fillRect(w.x + 2, w.y + 2, w.w - 4, 3);
        });
        // 문 옆 등불 (홀덤펍은 문 위 네온 간판도 함께 빛나요)
        const dx = o.x * TILE + (o.kind === 'house' ? -2 : 4) * (o.flip ? -1 : 1);
        glowAt(dx, o.y * TILE - 22, 16, 0.18 * strength);
        if (o.kind === 'holdem_pub') {
          // HOLD'EM ★ PUB 네온 번짐
          glowAt(o.x * TILE, o.y * TILE - 66, 58, 0.28 * strength);
          ctx.fillStyle = 'rgba(255,120,176,' + (0.12 * strength).toFixed(2) + ')';
          ctx.fillRect(o.x * TILE - 38, o.y * TILE - 77, 76, 20);
          [-10, 28].forEach(function (lx) {
            glowAt(o.x * TILE + lx, o.y * TILE - 29, 18, 0.26 * strength);
          });
        }
      } else if (o.kind === 'jazzbar') {
        // 🥃 로우 타이드 — 다른 집들의 노란 불빛보다 조금 붉은 호박색·버건디 톤.
        // 창문에서 새어 나온 빛이 건물 앞 바닥까지 웅덩이처럼 번집니다.
        windowRects(o).forEach(function (w) {
          const cx = w.x + w.w / 2, cy = w.y + w.h / 2;
          // 창문 자체의 빛 — 노란기보다 붉은기를 섞습니다
          const wg = ctx.createRadialGradient(cx, cy, 1, cx, cy, 34);
          wg.addColorStop(0, 'rgba(255,186,112,' + (0.30 * strength).toFixed(3) + ')');
          wg.addColorStop(0.5, 'rgba(226,116,74,' + (0.14 * strength).toFixed(3) + ')');
          wg.addColorStop(1, 'rgba(160,58,62,0)');
          ctx.fillStyle = wg;
          ctx.fillRect(cx - 34, cy - 34, 68, 68);
          ctx.fillStyle = 'rgba(255,172,104,' + (0.24 * strength).toFixed(2) + ')';
          ctx.fillRect(w.x, w.y, w.w, w.h);
          ctx.fillStyle = 'rgba(255,226,178,' + (0.16 * strength).toFixed(2) + ')';
          ctx.fillRect(w.x + 2, w.y + 2, w.w - 4, 3);
          // 창문에서 벽을 타고 바닥까지 내려오는 빛줄기 — 창턱 아래로 번지는 옅은 사다리꼴
          const gy = o.y * TILE - 2;
          const beamTop = w.y + w.h - 2;
          const beam = ctx.createLinearGradient(cx, beamTop, cx, gy + 6);
          beam.addColorStop(0, 'rgba(255,178,108,' + (0.16 * strength).toFixed(3) + ')');
          beam.addColorStop(0.55, 'rgba(232,124,88,' + (0.10 * strength).toFixed(3) + ')');
          beam.addColorStop(1, 'rgba(180,70,66,' + (0.03 * strength).toFixed(3) + ')');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(cx - w.w * 0.52, beamTop);
          ctx.lineTo(cx + w.w * 0.52, beamTop);
          ctx.lineTo(cx + w.w * 1.15, gy + 6);
          ctx.lineTo(cx - w.w * 1.15, gy + 6);
          ctx.closePath();
          ctx.fill();
          // 바닥에 떨어지는 불빛 — 창턱 아래에서 앞쪽으로 퍼지는 타원 두 겹
          const pool = ctx.createRadialGradient(cx, gy - 3, 3, cx, gy + 3, 36);
          pool.addColorStop(0, 'rgba(255,184,112,' + (0.30 * strength).toFixed(3) + ')');
          pool.addColorStop(0.4, 'rgba(214,100,74,' + (0.18 * strength).toFixed(3) + ')');
          pool.addColorStop(1, 'rgba(150,52,58,0)');
          ctx.fillStyle = pool;
          ctx.beginPath();
          ctx.ellipse(cx, gy + 3, 35, 17, 0, 0, Math.PI * 2);
          ctx.fill();
          // 바닥에 닿는 밝은 띠 — 창문 폭만큼 은은하게
          ctx.fillStyle = 'rgba(255,206,148,' + (0.16 * strength).toFixed(3) + ')';
          ctx.beginPath();
          ctx.ellipse(cx, gy, w.w * 0.66, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        });
        // 문 위 작은 등불 — 붉은 기운이 도는 호박색
        glowAt(o.x * TILE, o.y * TILE - 26, 18, 0.2 * strength);
        // 지붕 위 LOW TIDE 간판 번짐
        glowAt(o.x * TILE, o.y * TILE - 62, 42, 0.14 * strength);
      } else if (o.kind === 'mafia_hall') {
        [-26, 26].forEach(function (lx) {
          glowAt(o.x * TILE + lx, o.y * TILE - 23, 22, 0.3 * strength);
        });
        // MAFIA / ★ HALL 네온 간판 번짐 — 글자 위치에 부드럽게 퍼지는 빛
        const mx = o.x * TILE, my = o.y * TILE - 72;
        const mg = ctx.createRadialGradient(mx, my, 2, mx, my, 56);
        mg.addColorStop(0, 'rgba(255,176,120,' + (0.22 * strength).toFixed(3) + ')');
        mg.addColorStop(0.5, 'rgba(226,86,74,' + (0.10 * strength).toFixed(3) + ')');
        mg.addColorStop(1, 'rgba(180,60,60,0)');
        ctx.fillStyle = mg;
        ctx.fillRect(mx - 56, my - 56, 112, 112);
        // 글자와 별 자리의 작은 네온 반짝임 (부드럽게 숨쉬이는 빛)
        const breathe = 0.72 + 0.28 * Math.sin(t * 1.3);
        [[-18, -6, 0.9], [10, -6, 0.9], [-10, 8, 1.5], [8, 8, 1.5]].forEach(function (pt) {
          const g2 = ctx.createRadialGradient(mx + pt[0], my + pt[1], 0, mx + pt[0], my + pt[1], 16 * pt[2]);
          const warm = pt[1] > 0 ? '255,150,120' : '255,214,140';
          g2.addColorStop(0, 'rgba(' + warm + ',' + (0.34 * breathe * strength).toFixed(3) + ')');
          g2.addColorStop(1, 'rgba(' + warm + ',0)');
          ctx.fillStyle = g2;
          ctx.fillRect(mx + pt[0] - 16 * pt[2], my + pt[1] - 16 * pt[2], 32 * pt[2], 32 * pt[2]);
        });
      } else if (o.kind === 'xmas_tree') {
        // 트리 전체의 따뜻한 빛무리 + 전구 반짝임
        const bx = o.x * TILE, by = o.y * TILE;
        const halo = ctx.createRadialGradient(bx, by - 52, 6, bx, by - 52, 88);
        halo.addColorStop(0, 'rgba(255,196,120,' + (0.2 * strength).toFixed(3) + ')');
        halo.addColorStop(0.55, 'rgba(255,170,90,' + (0.1 * strength).toFixed(3) + ')');
        halo.addColorStop(1, 'rgba(255,150,70,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(bx - 88, by - 140, 176, 176);
        const lights = ART.xmasLights || [];
        const cols = ART.lightColors || ['#fff0b0'];
        for (let k = 0; k < lights.length; k++) {
          const l = lights[k];
          const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 3.1 + k * 1.7));
          const lx = bx + l[0], ly = by + l[1];
          const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 6.5);
          g.addColorStop(0, 'rgba(255,236,170,' + (0.5 * tw * strength).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(255,200,110,0)');
          ctx.fillStyle = g;
          ctx.fillRect(lx - 7, ly - 7, 14, 14);
          ctx.fillStyle = cols[l[2] || 0];
          ctx.globalAlpha = 0.55 + 0.45 * tw;
          ctx.fillRect(Math.round(lx), Math.round(ly), 1, 1);
          ctx.globalAlpha = 1;
        }
        // 꼭대기 별빛
        const st = 0.6 + 0.4 * Math.sin(t * 2.2);
        glowAt(bx, by - 100, 22 + st * 5, 0.3 * st * strength);
      }
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  function drawDayNight(t) {
    if (scene.interior) return;
    if (TIME.phase === 'dusk') {
      const g = ctx.createLinearGradient(0, 0, 0, viewH);
      g.addColorStop(0, 'rgba(255,178,110,.12)');
      g.addColorStop(0.55, 'rgba(255,148,84,.17)');
      g.addColorStop(1, 'rgba(255,116,66,.24)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, viewW, viewH);
    } else if (TIME.phase === 'night') {
      const g = ctx.createLinearGradient(0, 0, 0, viewH);
      g.addColorStop(0, 'rgba(10,16,44,.62)');
      g.addColorStop(0.5, 'rgba(16,24,58,.55)');
      g.addColorStop(1, 'rgba(22,30,66,.5)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, viewW, viewH);
      const vg = ctx.createRadialGradient(viewW / 2, viewH * 0.55, Math.min(viewW, viewH) * 0.26,
        viewW / 2, viewH * 0.55, Math.max(viewW, viewH) * 0.8);
      vg.addColorStop(0, 'rgba(8,12,32,0)');
      vg.addColorStop(1, 'rgba(6,10,28,.42)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    if (sceneId !== 'outside') return;
    const strength = TIME.phase === 'night' ? 1 : TIME.phase === 'dusk' ? 0.42 : 0;
    if (strength > 0) drawNightLights(t, strength);
  }

  function drawConfetti() {
    if (!S.celebrating) return;
    confetti.forEach(function (c) {
      c.x += c.vx * 0.016;
      c.y += c.vy * 0.016;
      c.spin += 0.1;
      if (c.y > viewH + 20) { c.y = -20; c.x = Math.random() * viewW; }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.spin);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size * 0.6);
      ctx.restore();
    });
  }

  /* ------------------------------------------------------------------ 루프 */
  let lastT = 0;

  function frame(now) {
    if (!lastT) lastT = now;
    let dt = (now - lastT) / 1000;
    lastT = now;
    dt = Math.min(dt, 0.05);
    const t = now / 1000;

    if (S.joined) {
      updateSelf(dt);
      maybeStepStairs();   // 🏡 계단 발치를 밟으면 위·아래층으로
      nearItem = findNearItem();
      interaction = findInteraction();
      updateFishing(now);
      cookTick();
    }
    updatePets(dt);
    updatePlayers(dt);
    updateParticles(dt);
    mafiaTick();
    holdemTick();
    refreshTime();
    syncSolidSeason();   // 날짜가 바뀌어 크리스마스 소품이 빠지면 그 자리도 바로 열어 줍니다
    updateBuffHud();
    tagTick();
    render(t);
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ 📢 업데이트 소식 */
  // 마지막으로 알림창을 확인한 버전 — 이 값이 APP_VERSION과 다르면 한 번 띄웁니다.
  function seenVersion() {
    try { return localStorage.getItem(SEEN_VERSION_KEY) || ''; } catch (e) { return ''; }
  }
  function rememberSeenVersion() {
    try { localStorage.setItem(SEEN_VERSION_KEY, APP_VERSION); } catch (e) { /* 저장을 못 해도 게임은 계속됩니다 */ }
  }
  function isUpdateOpen() {
    return !!(dom.updateModal && !dom.updateModal.hidden);
  }
  // 날짜별 게시글을 목록으로 그립니다 — 처음엔 날짜 제목만 보이고 누르면 그날 소식이 펼쳐집니다.
  function renderUpdateNotes() {
    if (!dom.updateList) return;
    while (dom.updateList.firstChild) dom.updateList.removeChild(dom.updateList.firstChild);
    UPDATE_POSTS.forEach(function (post) {
      const li = document.createElement('li');
      li.className = 'update-post';
      const head = document.createElement('button');
      head.type = 'button';
      head.className = 'update-post-head';
      head.setAttribute('aria-expanded', 'false');
      const label = document.createElement('span');
      label.className = 'update-post-label';
      const title = document.createElement('b');
      title.className = 'update-post-title';
      title.textContent = post.title;
      const sum = document.createElement('small');
      sum.className = 'update-post-summary';
      sum.textContent = post.summary;
      label.appendChild(title);
      label.appendChild(sum);
      const caret = document.createElement('span');
      caret.className = 'update-post-caret';
      caret.setAttribute('aria-hidden', 'true');
      caret.textContent = '▼';
      head.appendChild(label);
      head.appendChild(caret);
      const body = document.createElement('div');
      body.className = 'update-post-body';
      body.hidden = true;
      post.items.forEach(function (item) {
        const row = document.createElement('div');
        row.className = 'update-row';
        const ico = document.createElement('span');
        ico.className = 'update-ico';
        ico.setAttribute('aria-hidden', 'true');
        ico.textContent = item.icon;
        const txt = document.createElement('div');
        txt.className = 'update-txt';
        const t = document.createElement('b');
        t.className = 'update-title';
        t.textContent = item.title;
        const pEl = document.createElement('p');
        pEl.className = 'update-body';
        pEl.textContent = item.body;
        txt.appendChild(t);
        txt.appendChild(pEl);
        row.appendChild(ico);
        row.appendChild(txt);
        body.appendChild(row);
      });
      head.addEventListener('click', function () {
        const open = body.hidden;
        body.hidden = !open;
        head.setAttribute('aria-expanded', open ? 'true' : 'false');
        caret.textContent = open ? '▲' : '▼';
        li.classList.toggle('open', open);
      });
      li.appendChild(head);
      li.appendChild(body);
      dom.updateList.appendChild(li);
    });
    if (dom.updateVersion) dom.updateVersion.textContent = 'ver. ' + APP_VERSION;
  }
  function openUpdate() {
    if (!dom.updateModal) return;
    renderUpdateNotes();
    dom.updateModal.hidden = false;
  }
  // [확인]을 누르거나 ✕로 닫으면 지금 버전을 기억해 두어, 같은 버전에서는 다시 뜨지 않습니다.
  function closeUpdate() {
    if (!dom.updateModal) return;
    dom.updateModal.hidden = true;
    rememberSeenVersion();
  }
  if (dom.updateOk) dom.updateOk.addEventListener('click', closeUpdate);
  if (dom.updateClose) dom.updateClose.addEventListener('click', closeUpdate);
  if (dom.updateBtn) {
    dom.updateBtn.addEventListener('click', function () {
      // 내 캐릭터 창 위에 겹치지 않도록 창을 닫고 소식을 띄웁니다.
      if (S.avatarOpen) closeAvatarModal();
      openUpdate();
    });
  }

  /* ------------------------------------------------------------------ 시작 */
  function anyOverlayOpen() {
    return !dom.entry ? false : (dom.entry.style.display !== 'none' || !dom.bookModal.hidden ||
      !dom.avatarModal.hidden || !dom.celebrate.hidden || !dom.signModal.hidden ||
      !dom.questModal.hidden ||
      (dom.shopModal && !dom.shopModal.hidden) || (dom.workshopModal && !dom.workshopModal.hidden) ||
      !dom.bagModal.hidden || !dom.walletModal.hidden || !dom.furnishModal.hidden || !dom.mapModal.hidden || !dom.mailboxModal.hidden ||
      !dom.updateModal.hidden ||
      (dom.boxModal && !dom.boxModal.hidden) ||
      (dom.giftModal && !dom.giftModal.hidden) ||
      (dom.cookModal && !dom.cookModal.hidden) ||
      (dom.catModal && !dom.catModal.hidden) || (dom.seedModal && !dom.seedModal.hidden) ||
      (dom.shelterModal && !dom.shelterModal.hidden) || (dom.dailyModal && !dom.dailyModal.hidden) ||
      (dom.salonModal && !dom.salonModal.hidden) ||
      (dom.jazzModal && !dom.jazzModal.hidden) ||
      (dom.petNameModal && !dom.petNameModal.hidden) ||
      (dom.decorModal && !dom.decorModal.hidden) ||
      (dom.mafiaRulesModal && !dom.mafiaRulesModal.hidden) ||
      (dom.holdemBuyinModal && !dom.holdemBuyinModal.hidden) ||
      (dom.holdemRulesModal && !dom.holdemRulesModal.hidden) || isTyping());
  }

  function boot() {
    resize();
    document.getElementById('app').classList.add('intro-mode');
    // ♠️ 지난번에 홀덤펍 테이블에 맡긴 칩이 있으면(새로고침·앱 종료) 지갑으로 돌려받습니다
    if (S.holdemStack > 0) {
      const back = S.holdemStack;
      S.holdemStack = 0;
      addCoins(back);
      persist();
      setTimeout(function () {
        toast('🪙 지난번 테이블에 맡겨 둔 칩 ' + back + '코인을 지갑으로 돌려받았어요');
      }, 1500);
    }
    self.x = scene.spawn.x * TILE;
    self.y = scene.spawn.y * TILE;
    const size = sceneSize(sceneId);
    cam.x = clampCam(self.x - viewW / zoom / 2, size.w, viewW / zoom);
    cam.y = clampCam(self.y - viewH / zoom / 2, size.h, viewH / zoom);
    updateBag();
    updateQuestHud();
    updateMafiaQuest();
    renderMafia();
    // 예전에 벽에 고정돼 있던 책장·화분을 가구로 옮겨 둡니다(집마다 1회)
    ensureDefaultHouseFurniture();
    // 예전 세이브의 바게트를 가방으로 옮겼다면 한 번만 알려 드립니다.
    if (movedBaguettes > 0) {
      const moved = movedBaguettes;
      setTimeout(function () {
        toast('🥖 예전에 받은 바게트 ' + moved + '개를 가방으로 옮겨 두었어요 · 잡화점에서 250코인에 팔 수 있어요');
      }, 1600);
    }
    // 예전 버전에서 빵집 퀘스트를 이미 깼던 분에게는 요리사 모자를 한 번만 챙겨 드립니다.
    // (보유 목록에 이미 있으면 아무 일도 없으니, 새로고침해서 또 받는 일은 없어요.)
    if (S.quest === 'done' && !S.hats.has('chef_hat')) {
      S.hats.add('chef_hat');
      persist();
      setTimeout(function () {
        toast('👨‍🍳 예전에 빵집 퀘스트를 깨 주셔서 요리사 모자를 드렸어요 · 내 캐릭터 창에서 써 보세요');
        renderHatListIfOpen();
      }, 1400);
    }
    // ♠️ 홀덤펍 오류(선차감·중복 차감)로 빠진 코인을 따로 복구해 줍니다 — 계정당 한 번만
    if (S.nickname === HOLDEM_REFUND_NICK && !localStorage.getItem(HOLDEM_REFUND_KEY)) {
      try { localStorage.setItem(HOLDEM_REFUND_KEY, '1'); } catch (e) { /* 저장이 안 되어도 게임은 계속됩니다 */ }
      if (S.coins < HOLDEM_REFUND_COINS) {
        addCoins(HOLDEM_REFUND_COINS - S.coins);
        updateWallet();
        persist();
        setTimeout(function () {
          toast('🪙 홀덤펍 오류로 빠졌던 코인을 5,000코인으로 복구해 드렸어요!');
          sfx.fanfare();
        }, 1800);
      }
    }
    // 저장된 캐릭터가 있으면 입장 화면 없이 바로 마을로 들어갑니다.
    if (S.nickname) joinVillage(S.nickname, S.avatar, true);
    requestAnimationFrame(frame);
  }

  boot();

  /* ------------------------------------------------------------------ 디버그(검수용) */
  window.__dotVillage = {
    status: function () {
      return {
        joined: S.joined,
        connected: S.connected,
        offline: S.offline,
        playerCount: S.playerCount,
        selfId: S.selfId,
        scene: sceneId,
        collection: Array.from(S.collection),
        quest: { state: S.quest, wheat: S.wheatCount, goal: WHEAT_GOAL, baguettes: breadCount() },
        claims: S.claims,
        hat: S.hat,
        hats: Array.from(S.hats),
        coins: S.coins,
        outfit: S.outfit,
        outfits: Array.from(S.outfits),
        // 💇 미용실에서 고른 머리 모양·색 (''이면 아바타 기본)
        hair: S.hair,
        hairColor: S.hairColor,
        hairNow: currentHairStyle(),
        hairStyles: HAIR_STYLES.map(function (h) { return { id: h.id, name: h.name }; }),
        hairColors: HAIR_COLORS.map(function (c) { return { id: c.id, name: c.name }; }),
        salonOpen: !!(dom.salonModal && !dom.salonModal.hidden),
        // 🥃 재즈바 — 칵테일 창·마스터 말풍선(검수용)
        jazz: {
          drinksOpen: !!(dom.jazzModal && !dom.jazzModal.hidden),
          bubble: jazzTalk && jazzTalk.until > performance.now() ? jazzTalk.text : null,
          masterNear: Math.round(jazzMasterDist()),
          barNear: !!jazzBarNear(),
          talkModal: false,
          seats: seatsHere().length,
          // 폴백으로 떨어졌을 때의 실제 실패 사유(검수용)
          lastErr: jazzLastErr
        },
        outfitOptions: OUTFITS.map(function (o) { return { id: o.id, name: o.name, price: o.price, cut: o.cut, collar: o.collar }; }),
        baguettes: breadCount(),
        bag: { total: bagTotal(), max: BAG_MAX, inv: S.inv, fish: S.fishBag, wheat: S.wheatCount },
        bagModalOpen: !dom.bagModal.hidden,
        self: { x: Math.round(self.x), y: Math.round(self.y), dir: self.dir, nickname: self.nickname, avatar: self.avatar, hair: self.hair, hairColor: self.hairColor, hat: self.hat, outfit: self.outfit, title: self.title || '', bubble: self.bubble ? self.bubble.text : null },
        others: Array.from(players.values()).map(function (p) {
          return { id: p.id, nickname: p.nickname, avatar: p.avatar, hair: p.hair || '', hairColor: p.hairColor || '', hat: p.hat || '', outfit: p.outfit || '', title: p.title || '', scene: p.scene, x: Math.round(p.x), y: Math.round(p.y), dir: p.dir, bubble: p.bubble ? p.bubble.text : null };
        }),
        // 🏷️ 농사·낚시 누적 기록과 칭호
        title: {
          farmCount: S.farmCount || 0, fishCount: S.fishCount || 0, equipped: S.title,
          list: TITLES.map(function (t) {
            return { id: t.id, kind: t.kind, need: t.need, label: t.emoji + ' ' + t.name, unlocked: titleUnlocked(t.id) };
          })
        },
        nearItem: nearItem ? nearItem.def.id : null,
        hoe: S.hoe,
        catLove: S.catLove,
        catHat: S.hats.has('cat_hat'),
        catNear: !!nearCat(),
        farm: S.farm,
        time: { phase: TIME.phase, hour: Math.round(TIME.hour * 100) / 100, month: TIME.month, xmas: TIME.xmas },
        regen: S.regen,
        shopCat: shopCat,
        interaction: interaction ? { kind: interaction.kind, label: interaction.label } : null,
        sparkle: { leftMs: Math.round(sparkleLeftMs()), until: S.sparkleUntil || 0 },
        cookOpen: !!(dom.cookModal && !dom.cookModal.hidden),
        cooking: S.cooking ? { recipeId: S.cooking.recipeId, name: cookName(), leftMs: Math.round(cookLeftMs()), seconds: cookLeftSec() } : null,
        ranch: { animals: animalsOf().length, wheat: S.wheatCount },
        mail: { open: !dom.mailboxModal.hidden, house: S.mailHouse, unread: S.mailHouse ? unreadLetters(S.mailHouse) : 0 },
        connectedMail: S.mailboxes,
        actionLabel: dom.actionKey ? dom.actionKey.textContent : null,
        appVersion: APP_VERSION,
        seenVersion: seenVersion(),
        updateOpen: isUpdateOpen(),
        // ♠️ 홀덤펍 — 테이블 상태(검수용)
        holdem: {
          on: H.on, phase: H.phase, street: H.street, handNo: H.handNo, pot: H.pot,
          board: H.board.slice(), you: H.you,
          seats: H.seats.map(function (s) {
            return s ? { seat: s.seat, nick: s.nick, bot: !!s.bot, stack: s.stack, bet: s.bet, folded: s.folded, allin: s.allin, turn: s.turn, waiting: s.waiting, ready: !!s.ready, cards: s.cards } : null;
          }),
          escrow: S.holdemStack || 0,
          panelOpen: dom.holdemHud ? !dom.holdemHud.hidden : false,
          folded: H.folded,
          startAt: H.startAt || 0,
          sitPending: !!(H.sitAt && Date.now() - H.sitAt < 9000),
          result: H.result
        },
        bagText: dom.bagCount.textContent,
        tag: {
          on: T.on, phase: T.phase, gameId: T.gameId, hostId: T.hostId, hostNick: T.hostNick,
          participants: T.participants.slice(), taggerId: T.taggerId, taggerNick: T.taggerNick,
          iAmParticipant: tagIAmParticipant(), iAmTagger: tagIAmTagger(),
          leftMs: Math.round(Math.max(0, T.deadline - Date.now())),
          immuneLeftMs: Math.round(tagImmuneLeft(S.selfId)),
          plays: S.tagPlays, hasBackcap: S.hats.has(TAG_REWARD_HAT),
          lobbyOpen: dom.tagLobby ? !dom.tagLobby.hidden : false,
          hudOpen: dom.tagHud ? !dom.tagHud.hidden : false,
          countOpen: dom.tagCount ? !dom.tagCount.hidden : false,
          result: T.result, speedMul: tagSelfSpeedMul(), locked: tagSelfLocked(),
          buildingLocked: tagBuildingLocked(),
          // 🧭 화면 밖 도망자 방향 화살표 (검수용)
          hint: {
            visible: tagHintView.visible, x: tagHintView.x, y: tagHintView.y,
            angle: tagHintView.angle, distTiles: tagHintView.dist,
            target: tagHintView.targetNick, offscreen: tagHintView.offscreen,
            onScreen: tagHintView.onScreen, clamped: tagHintView.clamped,
            view: { w: viewW, h: viewH }
          },
          mapDots: tagMapDots(),
          lobbyText: dom.tgLobbyText ? dom.tgLobbyText.textContent : '',
          taggerText: dom.tgTagger ? dom.tgTagger.textContent : '',
          timerText: dom.tgTimer ? dom.tgTimer.textContent : '',
          roleText: dom.tgRole ? dom.tgRole.textContent : ''
        },
        bagText: dom.bagCount.textContent,
        bagMaxText: dom.bagMax ? dom.bagMax.textContent : null,
        questBadge: dom.questBadge.hidden ? null : (dom.questBadge.textContent || '').trim(),
        questBadgeIcon: dom.questBadgeIcon ? dom.questBadgeIcon.textContent : null,
        rewardBadge: null,
        chatLines: Array.from(dom.chatLog.children).map(function (li) { return li.textContent; }),
        itemsVisible: sceneId === 'outside' ? items.filter(itemAvailable).map(function (i) { return i.def.id; }) : [],
        signs: sceneId === 'outside' ? scene.objects.filter(function (o) { return o.kind === 'sign'; }).map(function (o) {
          return { house: o.house, label: signLabel(o.house), x: o.x, y: o.y };
        }) : [],
        wheat: wheatPlots.map(function (p) {
          return { id: p.id, stage: wheatStage(p), ready: wheatReady(p.id), leftMs: Math.max(0, WHEAT_REGEN_MS - wheatElapsed(p.id)) };
        }),
        regenMs: WHEAT_REGEN_MS,
        zoom: zoom
      };
    },
    /* ----- 이동·통로 검사 (검수용) ----- */
    walkable: function (tx, ty) { return canStand((tx + 0.5) * TILE, (ty + 0.5) * TILE); },
    // 🔎 검수용 — 픽셀 좌표 한 점에 캐릭터가 설 수 있는지 / 지금 장면의 충돌 상자
    walkableAt: function (x, y) { return canStand(Number(x), Number(y)); },
    collisionBoxes: function () {
      return COL ? COL.boxes.map(function (b) { return { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, k: b.k }; }) : [];
    },
    pathPoints: function (ax, ay, bx, by) {
      const p = findPath(Number(ax), Number(ay), Number(bx), Number(by));
      return p ? p.map(function (q) { return { x: Math.round(q.x), y: Math.round(q.y) }; }) : null;
    },
    pathTest: function (ax, ay, bx, by) {
      const p = findPath((ax + 0.5) * TILE, (ay + 0.5) * TILE, (bx + 0.5) * TILE, (by + 0.5) * TILE);
      return p ? p.length : 0;
    },
    walkProbe: function (tx, ty) {
      // 검수용 — 그 칸까지 실제로 걸어가 걸린 시간과 속도(px/초)를 돌려줍니다.
      // 걷는 코드(updateSelf)가 그대로 돌아가므로 빵 효과(1.4배)도 이 값에 반영됩니다.
      const path = findPath(self.x, self.y, (Number(tx) + 0.5) * TILE, (Number(ty) + 0.5) * TILE);
      if (!path || !path.length) return Promise.resolve(null);
      const from = { x: self.x, y: self.y };
      walkPath = path;
      const t0 = performance.now();
      return new Promise(function (resolve) {
        const id = setInterval(function () {
          if (walkPath && walkPath.length) return;
          clearInterval(id);
          const t1 = performance.now();
          const dist = Math.hypot(self.x - from.x, self.y - from.y);
          resolve({
            ms: Math.round(t1 - t0), dist: Math.round(dist),
            pxPerSec: Math.round(dist / ((t1 - t0) / 1000)),
            speedMul: speedMul(), from: { x: Math.round(from.x), y: Math.round(from.y) },
            to: { x: Math.round(self.x), y: Math.round(self.y) }
          });
        }, 25);
      });
    },
    teleport: function (tx, ty) {
      // 테스트에서도 물 위나 건물 안으로 순간이동하지 않도록 가까운 빈 칸을 찾습니다
      let x = tx, y = ty;
      if (!canStand(x * TILE, y * TILE)) {
        outer:
        for (let r = 1; r <= 5; r++) {
          for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
              if (canStand((x + dx) * TILE, (y + dy) * TILE)) { x = x + dx; y = y + dy; break outer; }
            }
          }
        }
      }
      self.x = x * TILE;
      self.y = y * TILE;
      walkPath = null;
      net.send({ t: 'move', x: Math.round(self.x * 10) / 10, y: Math.round(self.y * 10) / 10, dir: self.dir });
    },
    face: function (dir) { self.dir = dir; net.send({ t: 'move', x: self.x, y: self.y, dir: dir }); },
    collect: function () { doCollect(true); },
    chat: function (text) { dom.chatInput.value = text; sendChat(); },
    openBook: openBook,
    openShopBuy: function (cat) { openShop('buy', cat || 'furniture'); return !dom.shopModal.hidden; },
    // 🪑 공방 가구점 검수용 — 창을 열고 카테고리를 고릅니다
    openWorkshop: function (cat) { return openWorkshop(cat || 'furniture'); },
    workshopOpen: function () { return !!(dom.workshopModal && !dom.workshopModal.hidden); },
    // 🏡 집 업그레이드 검수용 — 단계 확인·설정
    houseLevel: function (id) { return houseLevel(id); },
    // 🏡 검수용 — 서버에 알리지 않고 이 화면에서만 내 집인 것처럼 해 봅니다(업그레이드 카드 확인용)
    previewClaim: function (house) {
      if (HOUSE_IDS.indexOf(house) === -1) return false;
      if (!S.claims) S.claims = {};
      S.claims[house] = { nick: S.nickname };
      updateFurnishButton();
      if (S.workshopOpen) renderWorkshop();
      return myHouse();
    },
    setHouseLevel: function (id, lv) {
      S.levels[id] = Math.max(1, Math.min(3, Math.round(Number(lv) || 1)));
      persist();
      applyHouseLevels();
      if (isHouseScene(sceneId)) applyDecorToScene();
      return houseLevel(id);
    },
    stairs: function () {
      return stairsHere().map(function (o) { return { kind: o.kind, x: o.x, y: o.y, to: o.to, label: stairLabel(o) }; });
    },
    priceTableOpen: function () { return !!(dom.priceTableWrap && !dom.priceTableWrap.hidden); },
    scene: function () { return sceneId; },
    roomSize: function () { return { id: sceneId, w: scene.width, h: scene.height, wallRows: scene.wallRows }; },
    screenOf: function (wx, wy) {
      return { x: (wx - cam.x) * zoom, y: (wy - cam.y) * zoom, zoom: zoom };
    },
    goScene: function (id, x, y) {
      if (!SCENES[id]) return false;
      enterScene(id, (x != null && y != null) ? { x: x, y: y } : null, { fade: false });
      return true;
    },
    action: function () { doAction(true); },
    // 검수용 — 서버로 보내는 향가 호출을 그대로 보냅니다 (서버 검사 목적)
    send: function (obj) { return net.send(obj); },
    interaction: function () { return interaction ? { kind: interaction.kind, label: interaction.label } : null; },
    signs: function () {
      return scene.objects.filter(function (o) { return o.kind === 'sign'; }).map(function (o) {
        return { house: o.house, label: signLabel(o.house), x: o.x, y: o.y };
      });
    },
    /* ----- 집 앞 우편함 (검수용) ----- */
    mailboxes: function () { return S.mailboxes; },
    mailboxesAt: function () {
      return scene.objects.filter(function (o) { return o.kind === 'mailbox'; }).map(function (o) {
        return { house: o.house, x: o.x, y: o.y, unread: unreadLetters(o.house), letters: mailboxLetters(o.house).length };
      });
    },
    mailbox: function (house) {
      const h = house || S.mailHouse;
      return {
        open: !dom.mailboxModal.hidden,
        house: S.mailHouse,
        title: dom.mailboxTitle.textContent,
        sub: dom.mailboxSub.textContent,
        total: dom.mailTotal.textContent,
        clearVisible: !dom.mailClear.hidden,
        clearLabel: dom.mailClear.textContent,
        unread: h ? unreadLetters(h) : 0,
        letters: h ? mailboxLetters(h).map(function (l) {
          return { id: l.id, from: l.from, text: l.text, at: l.at, read: !!l.read };
        }) : [],
        rows: Array.prototype.map.call(dom.mailList.querySelectorAll('.mail-row'), function (r) {
          return r.textContent.replace(/\s+/g, ' ').trim();
        }),
        empty: (dom.mailList.querySelector('.mail-empty') || {}).textContent || null,
        deleteButtons: dom.mailList.querySelectorAll('.mail-del').length,
        input: dom.mailText.value,
        count: dom.mailCount.textContent
      };
    },
    openMailbox: function (house) {
      const o = scene.objects.filter(function (x) { return x.kind === 'mailbox' && x.house === house; })[0];
      if (!o) return false;
      openMailbox(o);
      return !dom.mailboxModal.hidden;
    },
    closeMailbox: closeMailbox,
    typeMail: function (text) {
      dom.mailText.value = text;
      dom.mailText.dispatchEvent(new Event('input'));
      return dom.mailText.value;
    },
    sendMail: function (text) {
      if (text != null) dom.mailText.value = String(text).slice(0, MAIL_TEXT_MAX);
      sendMail();
      return true;
    },
    deleteMail: function (id) { deleteLetter(id); },
    deleteMailAt: function (i) {
      const btns = dom.mailList.querySelectorAll('.mail-del');
      if (!btns[i]) return false;
      btns[i].click();
      return true;
    },
    clearMailbox: function () { clearAllMail(); clearAllMail(); },
    mailboxFlags: function () {
      const out = {};
      scene.objects.forEach(function (o) {
        if (o.kind === 'mailbox') out[o.house] = unreadLetters(o.house);
      });
      return out;
    },
    doors: function () {
      return scene.objects.filter(function (o) { return !!o.scene; }).map(function (o) {
        return { kind: o.kind, id: o.id || null, scene: o.scene, doorAt: o.doorAt };
      });
    },
    openSign: function (house) {
      const s = scene.objects.filter(function (o) { return o.kind === 'sign' && o.house === house; })[0];
      if (s) openSign(s);
      return !!s;
    },
    signModal: function () {
      return {
        open: !dom.signModal.hidden,
        title: dom.signTitle.textContent,
        text: dom.signText.textContent,
        note: dom.signNote.hidden ? null : dom.signNote.textContent,
        claimVisible: !dom.signClaim.hidden,
        claimDisabled: dom.signClaim.disabled
      };
    },
    closeSign: closeSign,
    claim: function (house) { net.send({ t: 'claim', house: house }); },
    talk: function () {
      const b = scene.objects.filter(function (o) { return o.kind === 'baker'; })[0];
      if (!b) return false;
      openQuest();
      return true;
    },
    questModal: function () {
      return {
        open: !dom.questModal.hidden,
        title: dom.questTitle.textContent,
        text: dom.questText.textContent,
        accept: dom.questAccept.textContent,
        acceptHidden: dom.questAccept.hidden,
        laterHidden: dom.questLater.hidden,
        progress: dom.questProgress.hidden ? null : dom.questProgressText.textContent,
        // 🥖🥐 빵 고르기 버튼
        breadPickVisible: dom.questBreadPick ? !dom.questBreadPick.hidden : false,
        baguetteBtn: dom.questBake ? dom.questBake.textContent.trim() : null,
        saltBtn: dom.questBakeSalt ? dom.questBakeSalt.textContent.trim() : null,
        wheat: S.wheatCount
      };
    },
    closeQuest: closeQuest,
    acceptQuest: function () { acceptQuest(); renderQuestModal(); },
    turnIn: function () { return turnInQuest(); },
    bakeBaguette: function () { return bakeBaguette(); },
    // 검수용 — 빵 고르기 버튼을 실제로 눌러 봅니다 (고른 빵의 개수를 돌려줍니다)
    clickBake: function (id) {
      const btn = id === 'salt_bread' ? dom.questBakeSalt : dom.questBake;
      if (!btn || dom.questBreadPick.hidden) return null;
      btn.click();
      return breadCount(id);
    },
    // 검수용 — 빵·효과 상태
    breads: function () {
      return BREADS.map(function (b) {
        return {
          id: b.id, name: b.name, price: b.price, icon: b.icon, buff: b.buff,
          buffMs: b.buffMs, effect: b.effect, have: gatherCount(b.id),
          sellPrice: basePrice('bread', b.id)
        };
      });
    },
    baguettes: function () { return breadCount(); },
    breadCount: function (id) { return breadCount(id); },
    giveBaguette: function (n) {
      S.inv[BAGUETTE.id] = breadCount(BAGUETTE.id) + Math.max(0, Math.floor(n == null ? 1 : Number(n)));
      persist(); updateQuestHud(); updateBag(); renderShopIfOpen();
      return breadCount(BAGUETTE.id);
    },
    eatBread: function (id) { return eatBread(id); },
    buffs: function () {
      const sp = speedBuffLeft(), bi = biteBuffLeft();
      return {
        speedLeftMs: Math.round(sp), biteLeftMs: Math.round(bi),
        speedMul: speedMul(), biteMul: BITE_BUFF_MUL, speedBuffMul: SPEED_BUFF_MUL,
        sparkleLeftMs: Math.round(sparkleLeftMs()),
        hud: {
          visible: dom.buffChip ? !dom.buffChip.hidden : false,
          speedVisible: dom.buffSpeed ? !dom.buffSpeed.hidden : false,
          biteVisible: dom.buffBite ? !dom.buffBite.hidden : false,
          speedText: dom.buffSpeed ? dom.buffSpeed.textContent.replace(/\s+/g, ' ').trim() : '',
          biteText: dom.buffBite ? dom.buffBite.textContent.replace(/\s+/g, ' ').trim() : '',
          title: dom.buffChip ? dom.buffChip.title : ''
        }
      };
    },
    // 검수용 — 효과 시간을 직접 맞춥니다(0이면 끔)
    setBuff: function (kind, ms) {
      const until = Math.max(0, Number(ms) || 0) > 0 ? Date.now() + Math.max(0, Number(ms) || 0) : 0;
      if (kind === 'speed') S.buffSpeedUntil = until;
      else if (kind === 'bite') S.buffBiteUntil = until;
      else if (kind === 'all') { S.buffSpeedUntil = until; S.buffBiteUntil = until; }
      persist(); updateBuffHud();
      return { speedLeftMs: Math.round(speedBuffLeft()), biteLeftMs: Math.round(biteBuffLeft()) };
    },
    bagTotal: function () { return bagTotal(); },
    bagMax: function () { return BAG_MAX; },
    /* ----- 🌙 실제 시간·🎄 크리스마스·🍊 나무 과일 (검수용) ----- */
    timeOfDay: function () {
      refreshTime();
      const lights = (TIME.phase === 'day' || sceneId !== 'outside') ? 0 : scene.objects.filter(function (o) {
        return !seasonHidden(o) && ['lamp', 'house', 'bakery', 'shop', 'mafia_hall', 'xmas_tree'].indexOf(o.kind) !== -1;
      }).length;
      return {
        phase: TIME.phase, hour: Math.round(TIME.hour * 100) / 100,
        year: TIME.year, month: TIME.month, day: TIME.day,
        xmas: TIME.xmas, snowy: TIME.snowy,
        testHour: testHour, testDate: testDate ? dateLabel(testDate) : null,
        snowScene: sceneId === 'outside' && TIME.snowy,
        snowflakes: snowFlakes.length,
        litObjects: lights,
        seoulHour: (function () {
          const d = seoulDate();
          return d.getHours() + Math.round(d.getMinutes() / 6) / 10;
        })()
      };
    },
    // 검수용 — 12 → 낮, 17 → 노을, 22 → 밤 (null이면 실제 서울 시계)
    setTestHour: function (h) {
      testHour = (h == null || h === '') ? null : Number(h);
      if (testHour != null && !isFinite(testHour)) testHour = null;
      refreshTime();
      return TIME.phase;
    },
    // 검수용 — '2026-12-24'처럼 날짜를 고정합니다(null이면 실제 서울 날짜)
    setTestDate: function (d) {
      testDate = (d == null || d === '') ? null : parseYmd(d);
      refreshTime();
      return { xmas: TIME.xmas, snowy: TIME.snowy, date: testDate ? dateLabel(testDate) : null };
    },
    // 예전 이름 — 달만 바꾸면 그 달 17일로 그려 봅니다
    setTestMonth: function (m) {
      const mo = (m == null || m === '') ? null : Math.max(1, Math.min(12, Math.round(Number(m))));
      testDate = (mo == null || !isFinite(mo)) ? null : { y: TIME.year || 2026, m: mo, d: 17 };
      refreshTime();
      return TIME.xmas;
    },
    christmas: function () {
      return scene.objects.filter(function (o) { return o.season === 'xmas'; }).map(function (o) {
        return { kind: o.kind, x: o.x, y: o.y, hidden: seasonHidden(o), solid: solidAt(Math.floor(o.x), Math.floor(o.y - 0.6)) };
      });
    },
    // 검수용 — 눈이 어디에 얼마나 쌓였는지 (땅·지붕·나무 눈 확인)
    snow: function () {
      const kinds = {};
      let capped = 0;
      GFX.objects.forEach(function (b) {
        if (!snowCapOf(b)) return;
        capped++;
        kinds[b.o.kind] = (kinds[b.o.kind] || 0) + 1;
      });
      return {
        snowy: TIME.snowy,
        groundBuilt: !!snowGroundGfx,
        groundSize: snowGroundGfx ? { w: snowGroundGfx.width, h: snowGroundGfx.height } : null,
        capped: capped, objects: GFX.objects.length, capKinds: kinds,
        flakes: snowFlakes.length
      };
    },
    fruitTrees: function () {
      return fruitTrees.map(function (o) {
        return {
          id: o.id, fruit: o.fruit, x: o.x, y: o.y,
          ready: fruitReady(o.id), leftMs: Math.max(0, FRUIT_REGEN_MS - fruitElapsed(o.id))
        };
      });
    },
    fruitState: function () { return { regenMs: FRUIT_REGEN_MS, regen: S.regen, bag: bagTotal() }; },
    /* ----- 🌾 마을 수확물 리젠 (검수용) ----- */
    regenState: function () {
      return {
        regenMs: WHEAT_REGEN_MS,
        map: S.regen,
        wheat: wheatPlots.map(function (p) { return { id: p.id, ready: wheatReady(p.id), leftMs: Math.round(regenLeftMs(p.id)) }; }),
        gather: gatherPlots.map(function (p) { return { id: p.id, item: p.item, ready: gatherReady(p.id), leftMs: Math.round(regenLeftMs(p.id)) }; }),
        fruit: fruitTrees.map(function (p) { return { id: p.id, fruit: p.fruit, ready: fruitReady(p.id), leftMs: Math.round(regenLeftMs(p.id)) }; })
      };
    },
    // 서버가 내려 준 것처럼 { id: 남은 ms }를 적용합니다
    feedWorld: function (map) { applyServerWorld(map); return S.regen; },
    pickFruitAt: function (id) {
      const t = fruitTrees.filter(function (o) { return o.id === id; })[0];
      return t ? pickFruit(t) : false;
    },
    setFruitAge: function (id, ms) { setRegenLeft(id, FRUIT_REGEN_MS - Math.max(0, Number(ms) || 0)); persist(); return regenLeftMs(id); },
    farmCrops: function () { return FARM_CROPS.slice(); },
    treeFruits: function () { return FARM_TREE_FRUITS.slice(); },
    openBag: openBag,
    closeBag: closeBag,
    bagModal: function () {
      const rows = function (root) {
        return Array.prototype.map.call(root.querySelectorAll('.shop-row'), function (r) {
          return r.textContent.replace(/\s+/g, ' ').trim();
        });
      };
      return {
        open: !dom.bagModal.hidden,
        count: dom.bagItemCount.textContent + dom.bagItemMax.textContent,
        coins: dom.bagCoins.textContent,
        items: rows(dom.bagItemList),
        emptyNote: (dom.bagItemList.querySelector('.shop-empty') || {}).textContent || null,
        wheat: dom.bagWheat.textContent,
        wheatNote: dom.bagWheatNote.textContent,
        fish: dom.bagFishCount.textContent,
        fishNote: dom.bagFishNote.textContent,
        fishRows: rows(dom.bagFishList),
        tip: (dom.bagModal.querySelector('.shop-tip') || {}).textContent || null
      };
    },
    // 🥖 빵집 검수용 — 퀘스트 상태·모은 밀을 바로 맞추고 제빵사 창도 새로 그립니다
    setQuest: function (v) {
      S.quest = v === 'active' || v === 'done' ? v : 'none';
      persist(); updateQuestHud(); renderQuestModal();
      return S.quest;
    },
    setWheat: function (n) {
      S.wheatCount = Math.max(0, Math.floor(Number(n) || 0));
      persist(); updateQuestHud(); updateBag(); renderQuestModal();
      return S.wheatCount;
    },
    harvest: function (i) { harvestWheat(wheatPlots[i]); },
    harvestNear: function () { harvestWheat(findNearWheat()); },
    wheatTimers: function () { return S.regen; },
    setWheatAge: function (id, ms) { setRegenLeft(id, WHEAT_REGEN_MS - Math.max(0, Number(ms) || 0)); },
    resetWheat: function () { wheatPlots.forEach(function (p) { setRegenLeft(p.id, 0); }); persist(); },
    /* ----- 잡화점·채집·낚시·가구 (검수용) ----- */
    coins: function () { return S.coins; },
    wallet: function () {
      return {
        coins: S.coins, inv: S.inv, fishBag: S.fishBag, fishDex: Array.from(S.fishDex),
        rod: S.rod, owned: S.owned, placed: S.placed, bag: bagTotal()
      };
    },
    give: function (item, n) {
      S.inv[item] = gatherCount(item) + (n || 1);
      persist(); updateBag(); renderShopIfOpen();
      return S.inv[item];
    },
    giveFish: function (id, n) {
      S.fishBag[id] = fishBagCount(id) + (n || 1);
      S.fishDex.add(id);
      persist(); updateBag(); renderShopIfOpen();
      return S.fishBag[id];
    },
    setCoins: function (n) {
      S.coins = Math.max(0, Math.floor(n));
      persist(); updateBag(); renderShopIfOpen();
      return S.coins;
    },
    /* ----- 🏷️ 농사·낚시·제빵·게임 누적 기록·칭호 (검수용) ----- */
    titleState: function () {
      return {
        farmCount: titleCountOf('farm'), fishCount: titleCountOf('fish'),
        bakeCount: titleCountOf('bake'), gameCount: titleCountOf('game'),
        holdemCount: titleCountOf('holdem'), equipped: S.title,
        mafiaGames: S.mafiaGames || 0, tagPlays: S.tagPlays || 0, holdemHand: S.holdemHand || '',
        list: TITLES.map(function (t) {
          return { id: t.id, kind: t.kind, need: t.need, label: t.emoji + ' ' + t.name, unlocked: titleUnlocked(t.id) };
        })
      };
    },
    // 실제 수확·낚시·제빵·게임 없이 기록을 임의로 맞춰 볼 때만(검수용)
    titleBump: function (kind, n) {
      return bumpTitleCount(TITLE_KINDS[kind] ? kind : 'farm', n || 1);
    },
    setTitleCounts: function (farm, fish, bake, game, holdem) {
      if (farm !== undefined) S.farmCount = Math.max(0, Math.floor(Number(farm) || 0));
      if (fish !== undefined) S.fishCount = Math.max(0, Math.floor(Number(fish) || 0));
      if (bake !== undefined) S.bakeCount = Math.max(0, Math.floor(Number(bake) || 0));
      if (game !== undefined) S.gameCount = Math.max(0, Math.floor(Number(game) || 0));
      if (holdem !== undefined) S.holdemCount = Math.max(0, Math.floor(Number(holdem) || 0));
      if (S.title && !titleUnlocked(S.title)) S.title = '';
      persist(); updateTitleChip();
      if (S.titleOpen) renderTitlePanel();
      return { farmCount: S.farmCount, fishCount: S.fishCount, bakeCount: S.bakeCount, gameCount: S.gameCount, holdemCount: S.holdemCount, equipped: S.title };
    },
    openTitles: function () { openTitlePanel(); return !!(dom.titleModal && !dom.titleModal.hidden); },
    closeTitles: closeTitlePanel,
    equipTitle: function (id) { return equipTitle(id); },
    titlePanel: function () {
      return {
        open: !!(dom.titleModal && !dom.titleModal.hidden),
        farmCount: dom.titleFarmCount ? dom.titleFarmCount.textContent : null,
        fishCount: dom.titleFishCount ? dom.titleFishCount.textContent : null,
        bakeCount: dom.titleBakeCount ? dom.titleBakeCount.textContent : null,
        gameCount: dom.titleGameCount ? dom.titleGameCount.textContent : null,
        holdemCount: dom.titleHoldemCount ? dom.titleHoldemCount.textContent : null,
        note: dom.titleNote ? dom.titleNote.textContent : null,
        rows: Array.prototype.map.call(dom.titleList ? dom.titleList.querySelectorAll('.title-row') : [], function (r) {
          const b = r.querySelector('button.mini');
          return {
            id: r.dataset.title || '', text: (r.textContent || '').replace(/\s+/g, ' ').trim(),
            button: b ? b.textContent : '', disabled: b ? !!b.disabled : null,
            wearing: r.classList.contains('wearing')
          };
        })
      };
    },
    setRod: function (v) {
      S.rod = v !== false;
      persist(); updateBag(); renderShopIfOpen();
      return S.rod;
    },
    openShop: openShop,
    closeShop: closeShop,
    setShopTab: setShopTab,
    /* ----- 내 캐릭터·변경권 (검수용) ----- */
    tickets: function () { return { nick: ticketCount('nick'), avatar: ticketCount('avatar') }; },
    giveTickets: function (kind, n) {
      S.tickets[kind] = ticketCount(kind) + (n || 1);
      persist(); renderShopIfOpen();
      return S.tickets[kind];
    },
    entryVisible: function () { return !!dom.entry && dom.entry.style.display !== 'none'; },
    openAvatar: function () {
      if (!S.joined) return false;
      dom.btnAvatar.click();
      return !dom.avatarModal.hidden;
    },
    closeAvatar: closeAvatarModal,
    avatarPanel: function () {
      const sel = dom.editAvatarList.querySelector('.avatar-opt[aria-checked="true"]');
      return {
        open: !dom.avatarModal.hidden,
        nickValue: dom.editNickInput.value,
        nickDisabled: dom.editNickInput.disabled,
        avatarLocked: dom.editAvatarList.classList.contains('locked'),
        selected: sel ? Number(sel.dataset.index) : null,
        tickets: { nick: dom.ticketNick.textContent, avatar: dom.ticketAvatar.textContent },
        note: dom.nickNote.hidden ? null : dom.nickNote.textContent,
        avatarNote: dom.avatarNote.hidden ? null : dom.avatarNote.textContent,
        banner: dom.ticketNote.hidden ? null : dom.ticketNote.textContent
      };
    },
    typeNick: function (v) {
      dom.editNickInput.value = v;
      return dom.editNickInput.value;
    },
    pickAvatar: function (i) {
      const b = dom.editAvatarList.children[i];
      if (b) b.click();
      return editAvatar;
    },
    saveAvatar: function () { dom.avatarSave.click(); },
    identity: function () {
      return { nickname: S.nickname, avatar: S.avatar, self: { nickname: self.nickname, avatar: self.avatar } };
    },
    sell: sellOne,
    sellAll: sellEverything,
    buyStock: buyStock,
    giveHat: function (id) {
      if (!HAT_BY_ID[id]) return null;
      S.hats.add(id);
      persist(); renderShopIfOpen(); renderHatListIfOpen();
      return Array.from(S.hats);
    },
    wearHat: function (id) { equipHat(id); return S.hat; },
    giveOutfit: function (id) {
      if (!OUTFIT_BY_ID[id]) return null;
      S.outfits.add(id);
      persist(); renderShopIfOpen(); renderOutfitListIfOpen();
      return Array.from(S.outfits);
    },
    wearOutfit: function (id) { equipOutfit(id); return S.outfit; },
    // 💇 미용실 (검수용)
    openSalon: openSalon,
    closeSalon: closeSalon,
    setHair: function (style, color) { applySalonLook(style || '', color || ''); return { hair: S.hair, hairColor: S.hairColor }; },
    resetHair: resetSalonLook,
    salonPanel: function () {
      return {
        open: !!(dom.salonModal && !dom.salonModal.hidden),
        current: { hair: S.hair, hairColor: S.hairColor, styleName: hairStyleName(currentHairStyle()), colorName: hairColorName(S.hairColor) },
        note: dom.salonNote ? dom.salonNote.textContent : null,
        preview: dom.salonPreview ? { w: dom.salonPreview.clientWidth, h: dom.salonPreview.clientHeight, canvases: dom.salonPreview.querySelectorAll('canvas').length } : null,
        styleCount: dom.salonStyleList ? dom.salonStyleList.querySelectorAll('.hair-opt').length : 0,
        colorCount: dom.salonColorList ? dom.salonColorList.querySelectorAll('.hair-color').length : 0,
        styles: Array.prototype.map.call(dom.salonStyleList ? dom.salonStyleList.querySelectorAll('.hair-opt') : [], function (b) {
          return { hair: b.dataset.hair, label: (b.querySelector('small') || {}).textContent || '', checked: b.getAttribute('aria-checked') === 'true' };
        }),
        colors: Array.prototype.map.call(dom.salonColorList ? dom.salonColorList.querySelectorAll('.hair-color') : [], function (b) {
          return { color: b.dataset.hairColor, label: (b.querySelector('small') || {}).textContent || '', checked: b.getAttribute('aria-checked') === 'true' };
        })
      };
    },
    outfitPanel: function () {
      return {
        open: !dom.avatarModal.hidden,
        current: S.outfit,
        owned: Array.from(S.outfits),
        note: dom.outfitNote ? dom.outfitNote.textContent : null,
        options: Array.prototype.map.call(dom.outfitList ? dom.outfitList.querySelectorAll('.outfit-opt') : [], function (b) {
          return {
            outfit: b.dataset.outfit,
            label: (b.querySelector('small') || {}).textContent || '',
            checked: b.getAttribute('aria-checked') === 'true'
          };
        })
      };
    },
    hatPanel: function () {
      return {
        open: !dom.avatarModal.hidden,
        current: S.hat,
        owned: Array.from(S.hats),
        note: dom.hatNote ? dom.hatNote.textContent : null,
        options: Array.prototype.map.call(dom.hatList ? dom.hatList.querySelectorAll('.hat-opt') : [], function (b) {
          return {
            hat: b.dataset.hat,
            label: (b.querySelector('small') || {}).textContent || '',
            checked: b.getAttribute('aria-checked') === 'true'
          };
        })
      };
    },
    hatShopRows: function () {
      return Array.prototype.map.call(dom.buyList.querySelectorAll('.shop-row'), function (r) {
        return r.textContent.replace(/\s+/g, ' ').trim();
      });
    },
    hot: hotItemId,
    shop: function () {
      const rows = function (root) {
        return Array.prototype.map.call(root.querySelectorAll('.shop-row'), function (r) {
          return r.textContent.replace(/\s+/g, ' ').trim();
        });
      };
      return {
        open: !dom.shopModal.hidden,
        tab: shopTab,
        sellRows: rows(dom.sellList),
        buyRows: rows(dom.buyList),
        prices: Array.prototype.map.call(dom.priceTable.children, function (c) {
          return c.textContent.replace(/\s+/g, ' ').trim();
        }),
        sellAllDisabled: dom.sellAllBtn.disabled,
        wallet: dom.shopCoins.textContent
      };
    },
    stock: function () {
      return STOCK.map(function (s) { return { id: s.id, kind: s.kind, name: s.name, price: s.price }; });
    },
    openShop: openShop,
    closeShop: closeShop,
    gatherState: function () {
      return {
        plots: gatherPlots.map(function (p) {
          return { id: p.id, item: p.item, ready: gatherReady(p.id), leftMs: Math.max(0, GATHER_REGEN_MS - gatherElapsed(p.id)) };
        }),
        inv: S.inv,
        regenMs: GATHER_REGEN_MS
      };
    },
    harvestGatherAt: function (i) { return harvestGather(gatherPlots[i]); },
    setGatherAge: function (id, ms) { setRegenLeft(id, GATHER_REGEN_MS - Math.max(0, Number(ms) || 0)); },
    fishSpots: function () {
      return scene.objects.filter(function (o) { return o.kind === 'fishspot'; }).map(function (o) {
        return { id: o.id, x: o.x, y: o.y };
      });
    },
    startFishing: startFishing,
    fishing: function () {
      if (!fishing) return null;
      const now = performance.now();
      const span = Math.max(1, fishing.wait || (fishing.end - fishing.t0));
      return {
        spot: fishing.spot.id,
        fish: fishing.fish ? fishing.fish.id : null,
        rarity: fishing.fish ? fishing.fish.rarity : null,
        waitMs: span,
        elapsedMs: Math.round(now - fishing.t0),
        progress: Math.max(0, Math.min(1, (now - fishing.t0) / span)),
        leftMs: Math.max(0, fishing.end - now),
        bit: fishing.bit
      };
    },
    // 낚싯대·낚싯줄 기하 (검수용) — 손/낚싯대 끝/찌 좌표
    fishingRig: function () {
      const pose = fishingPose();
      if (!pose) return null;
      return pose;
    },
    // 희귀도별 빈도·대기시간 (검수용)
    fishTiming: function () {
      const out = {};
      Object.keys(FISH_RARITY).forEach(function (r) {
        const range = fishWaitRange(r);
        out[r] = { weight: FISH_RARITY[r].weight, waitMinMs: range[0], waitMaxMs: range[1] };
      });
      return out;
    },
    // 물고기를 n번 뽑아 희귀도 분포·대기시간 범위를 확인 (검수용)
    sampleFish: function (n) {
      const count = {};
      const mins = {}, maxs = {};
      let minWait = Infinity, maxWait = 0;
      const rounds = Math.max(1, Math.min(20000, Number(n) || 2000));
      for (let i = 0; i < rounds; i++) {
        const f = pickFish();
        if (!f) continue;
        count[f.rarity] = (count[f.rarity] || 0) + 1;
        const w = Math.max(FISH_WAIT_MIN, fishWaitMs(f));
        if (w < minWait) minWait = w;
        if (w > maxWait) maxWait = w;
        const range = fishWaitRange(f.rarity);
        if (!mins[f.rarity] || range[0] < mins[f.rarity]) mins[f.rarity] = range[0];
        if (!maxs[f.rarity] || range[1] > maxs[f.rarity]) maxs[f.rarity] = range[1];
      }
      return { rounds: rounds, count: count, minWaitMs: minWait === Infinity ? null : minWait, maxWaitMs: maxWait, ranges: mins };
    },
    forceBite: function (holdMs) {
      if (!fishing) return false;
      fishing.biteAt = 0;
      fishing.end = performance.now() + (Number(holdMs) > 0 ? Number(holdMs) : 80);
      return true;
    },
    awardFish: function (id) {
      const f = fishDef(id) || FISH[0];
      return awardFish(f).id;
    },
    fishList: function () {
      return FISH.map(function (f) {
        return { id: f.id, name: f.name, rarity: f.rarity, price: f.price, dex: S.fishDex.has(f.id) };
      });
    },
    openFishBook: function () { S.bookOpen = true; dom.bookModal.hidden = false; setBookTab('fish'); },
    setBookTab: setBookTab,
    fishBook: function () {
      return {
        cards: Array.prototype.map.call(dom.fishGrid.querySelectorAll('.book-card'), function (c) {
          return c.textContent.replace(/\s+/g, ' ').trim();
        }),
        count: dom.bookFishCount.textContent,
        title: dom.bookTitle.textContent
      };
    },
    openFurnish: openFurnish,
    closeFurnish: closeFurnish,
    /* ----- 🐱 고양이·🌱 텃밭 (검수용) ----- */
    cat: function () {
      return {
        love: S.catLove, max: CAT_FEED_MAX, hearts: heartsText(S.catLove, CAT_FEED_MAX),
        chat: gatherCount(CHURU), hat: S.hats.has('cat_hat'), hatGiven: S.catHatGiven,
        near: !!nearCat(), talk: (catTalk && catTalk.until > performance.now()) ? catTalk.text : null,
        modalOpen: !!(dom.catModal && !dom.catModal.hidden),
        feedLabel: dom.catFeed ? dom.catFeed.textContent : '',
        feedDisabled: dom.catFeed ? dom.catFeed.disabled : null,
        heartsText: dom.catHearts ? dom.catHearts.textContent : ''
      };
    },
    petCat: function () { return petCat(true); },
    feedCat: feedCat,
    openCat: openCat,
    closeCat: closeCat,
    /* ----- 🐄 목장 · 🍳 요리 · ✨ 반짝이 (검수용) ----- */
    ranch: function () {
      return {
        pasture: { x0: 21, x1: 28, y0: 36, y1: 40 },
        wheat: S.wheatCount,
        fed: fedAnimals,
        animals: animalsOf().map(function (o) {
          return {
            id: o.id, kind: o.kind, x: o.x, y: o.y,
            gives: (RANCH_FEED[o.kind] || {}).gives || [],
            need: (RANCH_FEED[o.kind] || {}).need || 1,
            fed: fedAnimals[o.id] || 0,
            dist: Math.round(distToAnimal(o)),
            talk: animalTalk && animalTalk.id === o.id ? animalTalk.text : null
          };
        })
      };
    },
    nearAnimal: function () {
      const a = findNearAnimal();
      return a ? { id: a.id, kind: a.kind, label: animalFeedText(a) } : null;
    },
    feed: function (id) {
      const list = animalsOf();
      const o = id ? list.filter(function (a) { return a.id === id; })[0] : findNearAnimal();
      return o ? feedAnimal(o) : false;
    },
    animals: function () {
      return animalsOf().map(function (o) { return { id: o.id, kind: o.kind, x: o.x, y: o.y }; });
    },
    sparkle: function () {
      return {
        ms: SPARKLE_MS,
        until: S.sparkleUntil || 0,
        leftMs: Math.round(sparkleLeftMs()),
        onSelf: Math.round(Math.max(0, ((self.sparkleUntil || 0) - Date.now()))),
        others: Array.from(players.values()).map(function (p) {
          return { id: p.id, nickname: p.nickname, leftMs: Math.round(Math.max(0, ((p.sparkleUntil || 0) - Date.now()))) };
        })
      };
    },
    eat: function (id) { return eatDish(id); },
    stove: function () {
      return {
        scene: sceneId,
        placed: stovesHere().map(function (f) { return { id: f.id, x: f.x, y: f.y, rot: furnRot(f.rot) }; }),
        near: !!nearStove(),
        dist: Math.round(distToStove(nearStove()))
      };
    },
    cookModal: function () {
      return {
        open: !!(dom.cookModal && !dom.cookModal.hidden),
        note: dom.cookNote ? dom.cookNote.textContent : '',
        rows: dom.cookList ? Array.prototype.map.call(dom.cookList.querySelectorAll('.shop-row'), function (r) {
          const b = r.querySelector('button');
          return { text: r.textContent.replace(/\s+/g, ' ').trim(), disabled: b ? b.disabled : null };
        }) : []
      };
    },
    openCook: function () { return openCook(nearStove()); },
    closeCook: closeCook,
    cookDish: function (id) { return cookDish(id); },
    cooking: function () {
      const r = S.cooking ? cookRecipeById(S.cooking.recipeId) : null;
      return {
        active: !!S.cooking,
        recipeId: S.cooking ? S.cooking.recipeId : null,
        name: r ? r.name : null,
        readyAt: S.cooking ? S.cooking.readyAt : 0,
        leftMs: Math.round(cookLeftMs()),
        seconds: cookLeftSec(),
        ms: r ? cookMs(r) : 0,
        statusText: dom.cookStatusText ? dom.cookStatusText.textContent : null,
        statusHidden: dom.cookStatus ? dom.cookStatus.hidden : null,
        barWidth: dom.cookBar ? dom.cookBar.style.width : null,
        bag: bagTotal(), bagMax: BAG_MAX
      };
    },
    // 검수용 — 남은 조리 시간을 바꿉니다. 0이면 다음 프레임에 완성됩니다.
    setCookLeft: function (ms) {
      if (!S.cooking) return false;
      S.cooking.readyAt = Date.now() + Math.max(0, Number(ms) || 0);
      persist();
      return S.cooking.readyAt;
    },
    cookPrices: function () {
      return COOK_RECIPES.map(function (r) {
        return { dish: r.dish, name: r.name, price: (GATHER_ITEMS[r.dish] || {}).price || 0, ms: cookMs(r) };
      });
    },
    recipes: function () {
      return COOK_RECIPES.map(function (r) {
        return { dish: r.dish, need: r.need, n: r.n, name: r.name, have: gatherCount(r.need), made: gatherCount(r.dish) };
      });
    },
    setCatLove: function (n) { S.catLove = Math.max(0, Math.min(CAT_FEED_MAX, Math.floor(Number(n) || 0))); persist(); renderCatIfOpen(); return S.catLove; },
    farm: function () {
      return {
        hoe: S.hoe,
        plots: farmPlotsOf().map(function (o) {
          const p = farmOf(o.id);
          return {
            id: o.id, x: o.x, y: o.y,
            item: p ? p.item : null, left: p ? p.left : 0,
            ready: farmReady(p), leftMs: p ? Math.round(farmLeftMs(p)) : 0
          };
        }),
        seedModalOpen: !!(dom.seedModal && !dom.seedModal.hidden),
        seedRows: dom.seedList ? Array.prototype.map.call(dom.seedList.querySelectorAll('.shop-row'), function (r) { return r.textContent.replace(/\s+/g, ' ').trim(); }) : []
      };
    },
    plant: function (plotId, item) {
      const o = farmPlotsOf().filter(function (p) { return p.id === plotId; })[0];
      if (!o) return false;
      seedPlot = o;
      const ok = plantCrop(item);
      return ok;
    },
    harvestPlot: function (plotId) {
      const o = farmPlotsOf().filter(function (p) { return p.id === plotId; })[0];
      return o ? harvestFarm(o) : false;
    },
    openSeed: function (plotId) {
      const o = farmPlotsOf().filter(function (p) { return p.id === plotId; })[0];
      if (!o) return false;
      openSeed(o);
      return !!(dom.seedModal && !dom.seedModal.hidden);
    },
    closeSeed: closeSeed,
    setFarmAge: function (plotId, ms) {
      const p = farmOf(plotId);
      if (!p) return null;
      p.plantedAt = Date.now() - Math.max(0, Number(ms) || 0);
      persist();
      return p;
    },
    setHoe: function (v) { S.hoe = v !== false; persist(); renderShopIfOpen(); return S.hoe; },
    setShopCat: setShopCat,
    shopCat: function () { return shopCat; },
    shopCats: function () {
      return dom.shopCats ? Array.prototype.map.call(dom.shopCats.querySelectorAll('.shop-cat'), function (b) {
        return { label: b.textContent.trim(), active: b.classList.contains('active') };
      }) : [];
    },
    furnish: function () {
      const rows = function (root) {
        return Array.prototype.map.call(root.querySelectorAll('.shop-row'), function (r) {
          return r.textContent.replace(/\s+/g, ' ').trim();
        });
      };
      return {
        open: !dom.furnishModal.hidden,
        placing: placing ? { id: placing.id, rot: furnRot(placing.rot) } : null,
        banner: !dom.placeBanner.hidden,
        bannerText: dom.placeBanner.hidden ? '' : dom.placeBanner.textContent.replace(/\s+/g, ' ').trim(),
        canDecorate: canDecorate(),
        owned: S.owned,
        placed: placedFor(sceneId).map(function (f) { return { id: f.id, x: f.x, y: f.y, rot: furnRot(f.rot) }; }),
        ownRows: rows(dom.ownList),
        placedRows: rows(dom.placedList)
      };
    },
    place: function (id, from) {
      beginPlace(id, from || null);
      return placing ? placing.id : null;
    },
    placeAt: function (tx, ty) { return tryPlaceAt(tx, ty); },
    rotate: function () { return rotatePlace(); },
    placeState: function () {
      return {
        placing: placing ? { id: placing.id, rot: furnRot(placing.rot), span: furnSpan(placing.id, placing.rot) } : null,
        ghost: placeGhost ? { x: placeGhost.x, y: placeGhost.y, ok: placeGhost.ok } : null,
        bannerHidden: dom.placeBanner.hidden
      };
    },
    // 마우스를 올리지 않아도 미리보기 위치를 잡아 둑니다 (검수용)
    ghostAt: function (tx, ty) {
      if (!placing) { placeGhost = null; return null; }
      const ignore = placing.from ? { x: placing.from.x, y: placing.from.y, id: placing.id } : null;
      placeGhost = { x: tx, y: ty, ok: placeCheck(tx, ty, ignore).ok };
      return placeGhost;
    },
    furnSpan: function (id, rot) { return furnSpan(id, rot); },
    cancelPlace: function () { cancelPlace(true); },
    removeAt: function (i) { removePlaced(i); },
    furnSolidTiles: function () { return Array.from(furnSolid); },
    /* ----- 🔊 소리 · 🕵️ 시작 안내창 · 🪑 배치 모드 (검수용) ----- */
    audio: function () { return sfx.status(); },
    renderMeow: function () { return sfx.renderMeow(); },
    /* ----- 🎵 BGM (검수용) ----- */
    bgm: function () { return sfx.bgmStatus(); },
    bgmStart: function () { sfx.unlock(); return sfx.bgmStart(); },
    bgmStop: function () { return sfx.bgmStop(); },
    bgmPause: function () { return sfx.bgmPause(); },
    bgmResume: function () { return sfx.bgmResume(); },
    bgmMafiaLoad: function () { return sfx.bgmMafiaLoad(); },
    // 🏃 술래잡기 추격전 BGM (검수·미리듣기용)
    renderTagBgm: function (s) { return sfx.renderTagBgm(s); },
    renderTagBgmWav: function (s) { return sfx.renderTagBgmWav(s); },
    bgmTag: function () { return sfx.bgmTag(); },
    renderHoldemBgm: function (s) { return sfx.renderHoldemBgm(s); },
    renderHoldemBgmWav: function (s) { return sfx.renderHoldemBgmWav(s); },
    renderBgm: function (s) { return sfx.renderBgm(s); },
    // BGM을 WAV(dataURL)로 — 미리듣기 파일용
    renderBgmWav: function (s) { return sfx.renderBgmWav(s); },
    sound: function () { return { on: !!S.sound, label: dom.btnSound.textContent, pressed: dom.btnSound.getAttribute('aria-pressed') }; },
    mafiaStartNotice: function () {
      return {
        open: !!(dom.mfStartModal && !dom.mfStartModal.hidden),
        title: dom.mfStartTitle ? dom.mfStartTitle.textContent : '',
        roster: dom.mfStartRoster ? dom.mfStartRoster.textContent : '',
        role: dom.mfStartRole ? dom.mfStartRole.textContent : '',
        counts: mafiaRolePlanCount(M.members.length)
      };
    },
    closeMafiaStart: function () { closeMafiaStart(); return !dom.mfStartModal.hidden; },
    placeUi: function () {
      const vis = function (el) {
        if (!el) return false;
        const st = getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      };
      const stick = vis(dom.stick);
      return {
        placing: !!placing,
        banner: !dom.placeBanner.hidden,
        dpadVisible: stick,      // 조이스틱(#stick)
        stickVisible: stick,
        actionVisible: vis(dom.actionBtn),
        placingClass: !!(dom.app && dom.app.classList.contains('placing-mode'))
      };
    },
    /* ----- 📢 업데이트 소식 (검수용) ----- */
    update: function () {
      return {
        version: APP_VERSION,
        seen: seenVersion(),
        open: isUpdateOpen(),
        title: dom.updateTitle ? dom.updateTitle.textContent : '',
        versionLabel: dom.updateVersion ? dom.updateVersion.textContent : '',
        items: dom.updateList ? Array.prototype.map.call(dom.updateList.querySelectorAll('.update-post'), function (li) {
          return li.textContent.replace(/\s+/g, ' ').trim();
        }) : [],
        posts: UPDATE_POSTS.map(function (post) { return { date: post.date, title: post.title, summary: post.summary, n: post.items.length }; }),
        buttonInProfile: dom.updateBtn ? dom.updateBtn.textContent.trim() : null
      };
    },
    openUpdate: openUpdate,
    closeUpdate: function () { closeUpdate(); return isUpdateOpen(); },
    // 검수용 — 다른 버전을 본 것으로 맞춰 두고 새로고침하면 알림창이 다시 뜨는지 확인
    setSeenVersion: function (v) {
      try {
        if (v) localStorage.setItem(SEEN_VERSION_KEY, String(v));
        else localStorage.removeItem(SEEN_VERSION_KEY);
      } catch (e) { /* 무시 */ }
      return seenVersion();
    },
    hud: function () {
      const r = function (sel) {
        const e = document.querySelector(sel);
        if (!e) return null;
        const b = e.getBoundingClientRect();
        return { text: e.textContent.replace(/\s+/g, ' ').trim(), hidden: e.hidden, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
      };
      return {
        coins: r('#coinChip'), fish: r('#btnFish'), bag: r('#bag'), book: r('#btnBook'), map: r('#btnMap'),
        avatar: r('#btnAvatar'), sound: r('#btnSound'), furnish: r('#furnishBtn'), placeBanner: r('#placeBanner'),
        chatToggle: r('#chatToggle'), chatPanel: r('#chatPanel'), chatLog: r('#chatLog'),
        hud: r('#hud'), stick: r('#stick'), stickBase: r('#stickBase'), action: r('#actionBtn'),
        chatBar: r('#chatBar'), hudVar: getComputedStyle(document.documentElement).getPropertyValue('--hud-h').trim()
      };
    },
    chatPanel: function () {
      return {
        collapsed: dom.chatPanel.classList.contains('collapsed'),
        expanded: dom.chatPanel.classList.contains('expanded'),
        toggleText: dom.chatToggle.textContent.replace(/\s+/g, ' ').trim(),
        expandedAria: dom.chatToggle.getAttribute('aria-expanded'),
        logVisible: !!(dom.chatLog.offsetParent && dom.chatLog.getBoundingClientRect().height > 0),
        lines: dom.chatLog.children.length
      };
    },
    stick: function () { return { x: stick.x, y: stick.y, active: dom.stick.classList.contains('active'), pointer: stickPointer }; },
    openMap: openMap,
    closeMap: closeMap,
    setClaims: function (obj) { applyClaims(obj || {}); return S.claims; },
    map: function () {
      const mk = mapMarker();
      return {
        open: mapOpen,
        where: dom.mapWhere.textContent,
        scene: sceneId,
        marker: { x: Math.round(mk.x * 100) / 100, y: Math.round(mk.y * 100) / 100, inside: mk.inside },
        labels: SCENES.outside.objects.filter(function (o) {
          return o.kind === 'house' || o.kind === 'bakery' || o.kind === 'shop' || o.kind === 'shelter' || o.kind === 'mafia_hall' || o.kind === 'holdem_pub' || o.kind === 'salon';
        }).map(function (o) { return { kind: o.kind, id: o.id || null, text: mapBuildingText(o) }; }),
        ranchLabel: { x0: 21, x1: 28, y0: 36, y1: 40, text: '🐄 목장' }
      };
    },
    /* ----- 🕵️ 마피아 게임방 (검수용) ----- */
    mafiaState: function () {
      const rect = function (elm) {
        if (!elm) return null;
        const b = elm.getBoundingClientRect();
        return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), hidden: !!elm.hidden };
      };
      return {
        scene: sceneId,
        on: M.on,
        phase: M.phase,
        phaseText: dom.mfPhase ? dom.mfPhase.textContent : '',
        round: M.round,
        role: M.role,
        alive: M.alive,
        ready: M.ready,
        spectating: M.spectating,
        teammates: M.teammates,
        members: M.members.map(function (m) {
          return { id: m.id, nickname: m.nickname, alive: !!m.alive, me: !!m.me, role: m.role || '', ally: !!m.ally, ready: !!m.ready };
        }),
        leftMs: Math.max(0, M.deadline - Date.now()),
        advance: M.advance,
        votes: M.votes,
        tally: M.tally,
        myTarget: M.myTarget,
        myVote: M.myVote,
        winner: M.winner,
        chat: mafiaChatMode(),
        chatDisabled: !!dom.chatInput.disabled,
        placeholder: dom.chatInput.placeholder,
        note: dom.mfNote ? dom.mfNote.textContent : '',
        hudRoleText: dom.mfRole ? dom.mfRole.textContent : '',
        hud: rect(dom.mafiaHud),
        timer: dom.mfTimer && !dom.mfTimer.hidden ? dom.mfTimer.textContent : '',
        countText: dom.mfCount && !dom.mfCount.hidden ? dom.mfCount.textContent : '',
        rulesOpen: !!(dom.mafiaRulesModal && !dom.mafiaRulesModal.hidden),
        readyVisible: dom.mfReady ? !dom.mfReady.hidden : false,
        advanceVisible: dom.mfAdvance ? !dom.mfAdvance.hidden : false,
        advanceText: dom.mfAdvance ? dom.mfAdvance.textContent : '',
        skipVisible: dom.mfSkip ? !dom.mfSkip.hidden : false,
        quest: dom.mfQuest ? dom.mfQuest.textContent : '',
        selfGhost: !!self.ghost,
        others: Array.from(players.values()).map(function (p) {
          return { id: p.id, nickname: p.nickname, ghost: !!p.ghost, scene: p.scene };
        }),
        games: S.mafiaGames,
        hats: Array.from(S.hats),
        hat: S.hat,
        hudRects: {
          hud: rect(document.querySelector('#hud')),
          stick: rect(document.querySelector('#stick')),
          action: rect(document.querySelector('#actionBtn')),
          chatBar: rect(document.querySelector('#chatBar')),
          mafia: rect(dom.mafiaHud),
          players: rect(dom.mfPlayers),
          actions: rect(dom.mfActions)
        }
      };
    },
    mafiaTargets: function () {
      return M.members.filter(mafiaTargetable).map(function (m) { return m.id; });
    },
    mafiaPick: mafiaPick,
    mafiaVote: mafiaVote,
    mafiaSkip: mafiaSkipVote,
    mafiaReady: mafiaToggleReady,
    mafiaAdvance: mafiaAdvance,
    mafiaChatMode: mafiaChatMode,
    mafiaQuest: function () { return { games: S.mafiaGames, goal: MAFIA_GOAL, text: dom.mfQuest ? dom.mfQuest.textContent : '' }; },
    openMafiaRules: openMafiaRules,
    closeMafiaRules: closeMafiaRules,
    mafiaRules: function () {
      return {
        open: !!(dom.mafiaRulesModal && !dom.mafiaRulesModal.hidden),
        title: dom.mafiaRulesModal ? (dom.mafiaRulesModal.querySelector('#rulesTitle') || {}).textContent : null,
        rows: dom.mafiaRulesModal ? Array.prototype.map.call(dom.mafiaRulesModal.querySelectorAll('.rules-table tbody tr'), function (tr) {
          return tr.textContent.replace(/\s+/g, ' ').trim();
        }) : [],
        countText: dom.mfCount && !dom.mfCount.hidden ? dom.mfCount.textContent : ''
      };
    },
    reachability: function () {
      const sx = Math.floor(scene.spawn.x), sy = Math.floor(scene.spawn.y);
      const seen = new Uint8Array(scene.width * scene.height);
      const q = [sy * scene.width + sx];
      seen[q[0]] = 1;
      while (q.length) {
        const cur = q.shift();
        const cx = cur % scene.width, cy = (cur / scene.width) | 0;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          const nx = cx + d[0], ny = cy + d[1];
          if (nx < 0 || ny < 0 || nx >= scene.width || ny >= scene.height) return;
          const n = ny * scene.width + nx;
          if (seen[n] || SOLID[n]) return;
          seen[n] = 1;
          q.push(n);
        });
      }
      if (sceneId !== 'outside') {
        return scene.objects.filter(function (o) { return o.kind !== 'window' && !o.flat; }).map(function (o) {
          const tx = Math.floor(o.x), ty = Math.floor(o.y);
          let ok = false;
          for (let dy = -1; dy <= 1 && !ok; dy++) {
            for (let dx = -1; dx <= 1 && !ok; dx++) {
              const nx = tx + dx, ny = ty + dy;
              if (nx >= 0 && ny >= 0 && nx < scene.width && ny < scene.height && seen[ny * scene.width + nx]) ok = true;
            }
          }
          return { id: o.id || o.kind, reachable: ok };
        });
      }
      const out = ITEMS.map(function (def) {
        const tx = Math.floor(def.x), ty = Math.floor(def.y);
        let ok = false;
        for (let dy = -1; dy <= 1 && !ok; dy++) {
          for (let dx = -1; dx <= 1 && !ok; dx++) {
            const nx = tx + dx, ny = ty + dy;
            if (nx >= 0 && ny >= 0 && nx < scene.width && ny < scene.height && seen[ny * scene.width + nx]) ok = true;
          }
        }
        return { id: def.id, reachable: ok };
      });
      // 집 문 앞, 표지판, 밀밭도 닿는지
      scene.objects.forEach(function (o) {
        if (o.scene && o.doorAt) {
          const nx = Math.floor(o.doorAt.x), ny = Math.floor(o.doorAt.y);
          out.push({ id: 'door:' + (o.id || o.scene), reachable: !!(seen[ny * scene.width + nx]) });
        }
        if (o.kind === 'sign') {
          const nx = Math.floor(o.x), ny = Math.floor(o.y + 0.6);
          out.push({ id: 'sign:' + o.house, reachable: !!(seen[ny * scene.width + nx]) });
        }
        if (o.kind === 'wheat') {
          const nx = Math.floor(o.x), ny = Math.floor(o.y);
          out.push({ id: 'wheat:' + o.id, reachable: !!(seen[ny * scene.width + nx]) });
        }
        if (o.kind === 'gather') {
          const nx = Math.floor(o.x), ny = Math.floor(o.y);
          let ok = !!(seen[ny * scene.width + nx]);
          for (let dy = -1; dy <= 1 && !ok; dy++) {
            for (let dx = -1; dx <= 1 && !ok; dx++) {
              const ax = nx + dx, ay = ny + dy;
              if (ax >= 0 && ay >= 0 && ax < scene.width && ay < scene.height && seen[ay * scene.width + ax]) ok = true;
            }
          }
          out.push({ id: 'gather:' + o.id, reachable: ok });
        }
        if (o.kind === 'fishspot') {
          const nx = Math.floor(o.x), ny = Math.floor(o.y);
          let ok = false;
          for (let dy = -1; dy <= 1 && !ok; dy++) {
            for (let dx = -1; dx <= 1 && !ok; dx++) {
              const ax = nx + dx, ay = ny + dy;
              if (ax >= 0 && ay >= 0 && ax < scene.width && ay < scene.height && seen[ay * scene.width + ax]) ok = true;
            }
          }
          out.push({ id: 'fishspot:' + o.id, reachable: ok });
        }
      });
      return out;
    },
    /* ----- 📦 보관함 · 🎁 선물 · 🪑 앉기 검수용 ----- */
    setClaimsForTest: function (houses) { S.claims = houses || {}; updateFurnishButton(); updateActionButton(); return S.claims; },
    giveCoins: function (n) { addCoins(Number(n) || 0); updateWallet(); persist(); return S.coins; },
    giveItems: function (obj) {
      Object.keys(obj || {}).forEach(function (k) { const v = Math.floor(Number(obj[k]) || 0); if (v > 0) S.inv[k] = v; });
      persist(); updateBag(); return S.inv;
    },
    giveFishBag: function (obj) {
      Object.keys(obj || {}).forEach(function (k) { const v = Math.floor(Number(obj[k]) || 0); if (v > 0) S.fishBag[k] = v; });
      persist(); updateBag(); return S.fishBag;
    },
    giveFurniture: function (obj) {
      Object.keys(obj || {}).forEach(function (k) {
        const v = Math.max(0, Math.floor(Number(obj[k]) || 0));
        S.owned[k] = v;
      });
      persist(); return S.owned;
    },
    placeFurniture: function (house, list) {
      if (!house) return null;
      S.placed[house] = normalizePlaced(list);
      persist();
      if (house === sceneId) rebuildFurnSolid();
      return S.placed[house];
    },
    seats: function () { return seatsHere().map(function (s) { return { kind: s.kind, x: s.x, y: s.y, lift: s.lift, key: s.key }; }); },
    nearSeat: function () { const s = nearSeat(); return s ? { kind: s.kind, x: s.x, y: s.y, d: Math.round(s.d) } : null; },
    sit: function () { const s = nearSeat(); if (!s) return false; sitOn(s); return self.pose; },
    stand: function () { standUp(true); return self.pose; },
    pose: function () {
      return {
        self: { pose: self.pose, key: self.poseKey, x: Math.round(self.x), y: Math.round(self.y), bedRot: self.pose === 'lie' ? bedRotAt(self.x, self.y) : null },
        others: Array.from(players.values()).map(function (p) { return { id: p.id, nickname: p.nickname, pose: p.pose || '', x: Math.round(p.x), y: Math.round(p.y), bedRot: p.pose === 'lie' ? bedRotAt(p.x, p.y) : null }; })
      };
    },
    bedRotAt: function (x, y) { return bedRotAt(Number(x) || 0, Number(y) || 0); },
    boxState: function (house) {
      const h = house || sceneId;
      return { house: h, total: boxTotal(h), max: boxCap(h), slots: BOX_SLOTS, boxes: boxBoxesIn(h),
        over: boxTotal(h) > boxCap(h), header: dom.boxStoreTotal ? dom.boxStoreTotal.textContent : '',
        overNote: dom.boxOver && !dom.boxOver.hidden ? dom.boxOver.textContent : '',
        items: (S.box[h] || {}).items || {}, fish: (S.box[h] || {}).fish || {} };
    },
    openBox: function (house) { openBox(house || sceneId); return !dom.boxModal.hidden; },
    closeBox: function () { closeBox(); return dom.boxModal.hidden; },
    boxPut: function (kind, id, n) { boxPut(kind, id, n); return boxTotal(sceneId); },
    boxTake: function (kind, id, n) { boxTake(kind, id, n); return boxTotal(sceneId); },
    boxNear: function () { const b = nearBox(); return b ? { id: b.f.id, d: Math.round(b.d) } : null; },
    giftToNick: function (nick) {
      const p = Array.from(players.values()).filter(function (x) { return x.nickname === nick; })[0];
      if (!p) return false;
      openGift(p);
      return !dom.giftModal.hidden;
    },
    giftState: function () {
      return {
        open: dom.giftModal ? !dom.giftModal.hidden : false,
        target: giftTarget ? giftTarget.nickname : null,
        pick: giftPick ? { kind: giftPick.kind, id: giftPick.id, n: giftPick.n } : null,
        qty: giftQty,
        coins: S.coins,
        bag: { total: bagTotal(), inv: S.inv, fish: S.fishBag },
        pending: giftsOut.size,
        nearBtn: dom.giftNear ? !dom.giftNear.hidden : false,
        toast: dom.toast ? dom.toast.textContent : ''
      };
    },
    giftPick: function (kind, id, qty) {
      const rows = giftItemRows().filter(function (r) { return r.kind === kind && r.id === id; });
      if (!rows.length) return false;
      giftPick = { kind: rows[0].kind, id: rows[0].id, n: rows[0].n };
      giftQty = Math.max(1, Math.min(Number(qty) || 1, giftPick.n));
      renderGift();
      return true;
    },
    giftSend: function () { sendGiftItem(); return dom.giftModal.hidden; },
    giftCoins: function (n) { sendGiftCoins(n); return dom.giftModal.hidden; },
    openGiftTo: function (id) { const p = players.get(id); if (!p) return false; openGift(p); return !dom.giftModal.hidden; },
    closeGift: function () { closeGift(); return dom.giftModal.hidden; },
    refreshGift: function () { renderGift(); return true; },
    /* ----- 🐾 분양소 · 반려동물 (검수용) ----- */
    openPetRename: function (i) { return openPetRename(i); },
    renamePet: function (i, n) {
      openPetRename(i);
      if (dom.petNameInput) dom.petNameInput.value = String(n == null ? '' : n);
      return savePetRename();
    },
    petNameOpen: function () { return !!(dom.petNameModal && !dom.petNameModal.hidden); },
    shelter: function () {
      const sc = SCENES.shelter;
      const host = SCENES.outside.objects.filter(function (o) { return o.kind === 'shelter'; })[0];
      const npc = SCENES.outside.objects.filter(function (o) { return o.kind === 'quest_npc'; })[0];
      return {
        host: host ? { x: host.x, y: host.y, scene: host.scene, door: host.doorAt } : null,
        scene: sc ? { name: sc.name, w: sc.width, h: sc.height, exit: sc.exit, objects: sc.objects.map(function (o) { return { kind: o.kind, x: o.x, y: o.y, sp: o.sp || null, c: o.c || null }; }) } : null,
        npc: npc ? { x: npc.x, y: npc.y } : null,
        species: PET_SPECIES.map(function (s) { return { id: s.id, name: s.name, colors: s.colors.map(function (c) { return { id: c.id, name: c.name, price: c.price }; }) }; }),
        food: PET_FOOD,
        modalOpen: !!(dom.shelterModal && !dom.shelterModal.hidden)
      };
    },
    openShelter: function (sp) { return openShelter(sp); },
    closeShelter: function () { closeShelter(); return dom.shelterModal.hidden; },
    shelterTab: function (tab) { setShelterTab(tab); return shelterTab; },
    adopt: function (sp, c, name) { return adoptPet(sp, c, name); },
    buyPetFood: function (sp) { return buyPetFood(sp); },
    pets: function () {
      const pet = activePet();
      return {
        owned: S.pets.map(function (p) { const b = petBondInfo(p); return { sp: p.sp, c: p.c, n: p.n, bond: b.pts, baseBond: b.base, lv: b.lv, lvName: b.name }; }),
        idx: S.petIdx,
        active: pet ? { sp: pet.sp, c: pet.c, n: pet.n, bond: petBondInfo(pet).pts } : null,
        food: S.petFood,
        fedAt: S.petFedAt,
        hungryMs: PET_HUNGRY_MS,
        leftMs: Math.round(petHungryMsLeft()),
        hungry: petHungry(),
        pos: self.petPos ? { x: Math.round(self.petPos.x), y: Math.round(self.petPos.y) } : null,
        selfPet: self.pet ? { sp: self.pet.sp, c: self.pet.c, n: self.pet.n, hungry: self.pet.hungry, maxBond: !!self.pet.maxBond } : null,
        feedBtn: dom.petFeedNear ? { hidden: dom.petFeedNear.hidden, text: dom.petFeedNear.textContent.replace(/\s+/g, ' ').trim() } : null,
        others: Array.from(players.values()).map(function (p) {
          return { nickname: p.nickname, scene: p.scene, pet: p.pet, petPos: p.petPos ? { x: Math.round(p.petPos.x), y: Math.round(p.petPos.y) } : null };
        })
      };
    },
    setPetActive: function (i) { return setActivePet(i); },
    setPetStarve: function (hours) {
      if (!activePet()) return false;
      S.petFedAt = Date.now() - PET_HUNGRY_MS - Math.max(0, Number(hours) || 0) * 3600000;
      persist();
      syncSelfPet();
      net.send({ t: 'pet', pet: self.pet });
      updatePetFeedBtn();
      renderShelterIfOpen();
      renderPetListIfOpen();
      return petHungry();
    },
    setPetHungry: function (v) {
      if (!activePet()) return false;
      S.petFedAt = (v === false) ? Date.now() : Date.now() - PET_HUNGRY_MS - 1000;
      persist();
      syncSelfPet();
      net.send({ t: 'pet', pet: self.pet });
      updatePetFeedBtn();
      renderShelterIfOpen();
      renderPetListIfOpen();
      return petHungry();
    },
    feedPet: function () { return feedActivePet(); },
    /* ----- 📋 일일 의뢰 (검수용) ----- */
    daily: function () {
      const d = dailyState();
      const def = d.def;
      return {
        date: d.key,
        dateLabel: dailyDateLabel(d.key),
        quest: { id: def.id, kind: def.kind, item: def.item, n: def.n, title: def.title, name: dailyItemName(def), icon: dailyItemIcon(def) },
        accepted: !!d.st.accepted,
        done: !!d.st.done,
        have: dailyHave(def),
        enough: dailyHave(def) >= def.n,
        reward: DAILY_COINS,
        label: dailyLabel(),
        modalOpen: !!(dom.dailyModal && !dom.dailyModal.hidden),
        button: dom.dailyClaim ? { hidden: dom.dailyClaim.hidden, disabled: dom.dailyClaim.disabled, text: dom.dailyClaim.textContent } : null
      };
    },
    openDaily: function () { return openDailyQuest(); },
    closeDaily: function () { closeDailyQuest(); return dom.dailyModal.hidden; },
    acceptDaily: function () { return acceptDailyQuest(); },
    claimDaily: function () { return claimDailyQuest(); },
    setDailyForTest: function (accepted, done) {
      const d = dailyState();
      d.st.accepted = !!accepted;
      d.st.done = !!done;
      persist();
      renderDailyQuest();
      return d.st;
    }
  };
})();
