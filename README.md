# 소소한 동네 마을

링크만 있으면 누구나 들어와 함께 걸어 다니는 작은 도트 마을입니다.
Cloudflare Workers 무료 플랜(정적 자산 + Durable Object)만으로 돌아갑니다.

- 마을을 같이 걸어 다니고, 말풍선으로 대화하고, 숨어 있는 물건 열 가지를 모읍니다.
- 물건은 마을 전체가 함께 나눠 갖습니다. 누가 먼저 주우면 90초 동안 사라졌다가 다시 나타납니다.
- 모은 물건은 내 브라우저(`localStorage`)에 남아 도감이 됩니다.
- **집 5채**: 문 앞에서 [들어가기]로 실내에 들어가고, 문 옆 표지판에서 빈집을 소유할 수 있습니다(한 사람 한 채, 서버에 저장).
- **빵집**: 실내의 제빵사에게 밀 10개를 가져다주는 퀘스트가 있고, 마을 밭의 밀은 캐면 60초 뒤 다시 자랍니다.
- 같은 공간(마을·빵집·잡화점·집 안)에 있는 사람끼리만 서로 보이고 대화가 오갑니다.
- **동네 잡화점**: 광장 동쪽 골목의 상점에서 채집물·물고기를 팔아 코인을 벌고, 낚시대와 가구를 삽니다.
  하루에 한 품목은 1.5배로 사 줍니다(가격표는 상점 안에 그대로 보입니다).
- **채집**: 마을의 과일·야채·식물 6종을 [채집하기]로 캐면 가방에 담기고 60초 뒤 다시 자랍니다.
- **낚시**: 낚시대를 산 뒤 연못가 낚시터에서 [🎣 낚시하기]. 물고기 10종(일반·고급·희귀·전설)을
  낚아 물고기 도감에 모으고, 전설의 황금잉어를 낚으면 마을에 축하 소식이 퍼집니다.
- **내 집 꾸미기**: 내가 소유한 집에서 [🪑 가구 배치]로 산 가구를 놓고 옮기고 회수합니다.
  놓은 가구는 서버(`houseFurniture`)에 저장되어 새로고침해도, 다른 사람이 놀러 와도 그대로 보입니다.
- **내 캐릭터 고정**: 처음 한 번 정한 닉네임과 아바타는 그대로 저장되어, 다시 들어오면 입장 화면 없이
  바로 마을로 들어갑니다(자동 입장). 바꾸려면 동네 잡화점에서 **닉네임 변경권(250코인)**·**아바타 변경권(200코인)**을
  사서 `내 캐릭터` 창에서 한 장씩 씁니다. 변경권이 없으면 그 항목은 잠겨 있습니다.

## 구성

```
dot-village/
├─ wrangler.jsonc        Cloudflare Workers 설정 (정적 자산 + Durable Object)
├─ src/worker.js         /ws → Durable Object, 그 외 → public/ 정적 파일
└─ public/
   ├─ index.html         화면 뼈대 (입장 화면, HUD, 도감, 표지판·퀘스트 창, 채팅)
   ├─ style.css          따뜻한 마을 테마 (PC·모바일)
   ├─ art.js             도트 그림 도구 (마을 타일·실내 바닥/벽·가구·밀·아이템 아이콘)
   ├─ avatars.js         도트 캐릭터 6종 (4방향 × 걷기 3프레임)
   ├─ world.js           마을 지도(64×44 타일) · 집/빵집 실내 지도와 오브젝트 배치
   ├─ items.js           모을 수 있는 물건 10가지 (이름·설명·힌트·좌표)
   ├─ shop-data.js       잡화점·채집물 6종·물고기 10종·가구 5종 데이터와 가격
   └─ game.js            게임 루프, 이동·충돌, 채팅, 도감, 낚시, 가구 배치, WebSocket 통신
```

## 로컬에서 돌리기

```bash
npm install
npx wrangler dev          # http://localhost:8787
```

`wrangler dev`는 Durable Object를 로컬 SQLite로 흉내 내므로 그대로 멀티플레이를 시험할 수 있습니다.
브라우저 창을 두 개 열어 서로 다른 닉네임으로 들어가면 바로 확인됩니다.

> `wrangler.jsonc`의 `compatibility_date`가 오늘보다 뒤 날짜면 로컬 실행이 거절될 수 있습니다.
> 그때는 `npx wrangler dev --compatibility-date <오늘 날짜>`로 실행하거나 설정 값을 오늘 날짜로 바꾸세요.

## 배포 (무료)

```bash
npx wrangler login
npx wrangler deploy
```

- 배포하면 `https://dot-village.<계정>.workers.dev` 주소가 나옵니다. 이 링크를 공유하면 끝입니다.
- 무료 플랜에서 Durable Object는 **SQLite 백엔드(`new_sqlite_classes`)** 만 무료이므로 `migrations` 설정을 그대로 두세요.
- 정적 자산 요청은 무료로 무제한, Worker 요청은 하루 10만 건까지 무료입니다. 작은 마을에는 충분합니다.

## 조작

| | PC | 폰 |
|---|---|---|
| 걷기 | 방향키 / WASD | 왼쪽 아래 방향 버튼, 또는 화면을 눌러 그 자리로 걸어가기 |
| 줍기 | Space | 오른쪽 아래 `[줍기!]` (물건이 가까우면 밝아짐) |
| 대화 | Enter로 입력, Enter로 보내기 | 아래 입력창 |
| 들어가기·수확·채집·낚시·대화·표지판 | Space (가까운 대상에 맞춰 동작) | 오른쪽 아래 버튼 |
| 도감 | 오른쪽 위 `도감` / `🐟` | 오른쪽 위 `📖` / `🐟` |
| 상점 | 잡화점 상인 앞에서 [대화하기] | 상인 앞에서 버튼 |
| 가구 배치 | 내 집에서 `🪑 가구 배치` → 바닥을 클릭 | 같은 버튼 → 바닥을 탭 |

## 서버 프로토콜 (`/ws`)

클라이언트 → 서버

| 메시지 | 내용 |
|---|---|
| `{t:'join', nickname, avatar}` | 입장 (한 소켓당 한 번, 마을에서 시작) |
| `{t:'scene', scene}` | 마을(`outside`)·잡화점(`shop`)·빵집(`bakery`)·집 안(`house-1`~`house-5`)으로 이동 |
| `{t:'claim', house}` | 빈집 소유 (한 사람 한 채, 서버 storage에 영구 저장) |
| `{t:'move', x, y, dir}` | 위치·방향 (약 90ms 간격) |
| `{t:'chat', text}` | 대화 (최대 120자, 350ms 간격 제한) |
| `{t:'collect', itemId}` | 물건 줍기 (250ms 간격 제한) |
| `{t:'update', nickname, avatar}` | 닉네임·캐릭터 변경 |
| `{t:'house_furniture', house, items}` | 내 집 가구 배치 저장 (집 주인만, 방(14×10) 안쪽만) |
| `{t:'rare_fish', fishId}` | 전설의 물고기 자랑 → 같은 장면에 시스템 메시지 |
| `{t:'ping', t0}` | 연결 확인 |

서버 → 클라이언트

| 메시지 | 내용 |
|---|---|
| `state` | 입장 직후: 내 정보(`you`), 다른 접속자(`players`), 지금 사라진 물건(`items`) |
| `player_join` / `player_leave` | 누가 들어오고 나갔는지 |
| `player_move` / `player_update` / `player_count` | 이동·캐릭터·도감 수 변화 |
| `chat` / `system` | 대화와 안내 문구 |
| `collect_ok` / `collect_fail` | 줍기 결과 (이미 누가 주웠으면 `taken`) |
| `item_collected` / `item_respawn` | 마을에서 물건이 사라짐 / 90초 뒤 다시 나타남 |
| `scene_ok` | 장면 이동 결과 + 그 장면에 있는 사람 목록 |
| `house_claimed` / `claim_ok` / `claim_fail` | 집 소유권 변화 (`taken`·`owned`) |
| `houses` | 집 소유권 목록 (입장할 때, 닉네임을 바꿀 때) |
| `furniture` / `furniture_fail` | 집 안 가구 목록(입장·변경 시 모두에게) / 주인이 아니면 거절 |

Durable Object는 **WebSocket Hibernation API**를 씁니다. 접속자 상태(위치·장면)는 각 소켓의
`serializeAttachment`에, 사라진 물건과 집 소유권, 집 안 가구(`houseFurniture`)는 `ctx.storage`에
남겨 두어 잠들었다 깨어나도 이어집니다. 코인·가방·물고기 도감은 브라우저(`localStorage`)에 남습니다.
이동·채팅·입장 알림은 같은 장면에 있는 소켓에만 전달됩니다.

## 늘리기

- **물건 추가**: `public/items.js`에 한 항목을 더하고, `src/worker.js`의 `ITEMS` 목록에도 같은
  `id`와 이름을 넣습니다. 아이콘은 `public/art.js`의 `drawItem`에 그리면 됩니다.
- **구역·건물 추가**: `public/world.js`의 `objects`에 오브젝트를 넣습니다. 충돌 범위는
  `public/game.js`의 `footprint()`에서 정합니다.
- **집/실내 추가**: `world.js`의 `SCENES`에 방(`room(w,h,'w')`)과 `exit`를 넣고, 마을 쪽 집 오브젝트에
  `scene: 'house-6'`·`doorAt`을 지정합니다. 표지판은 `kind:'sign'`에 `house`를 붙입니다.
- **채집물 추가**: `public/shop-data.js`의 `GATHER_ITEMS`에 이름·가격·설명을 넣고, `world.js`에
  `{kind:'gather', id:'g7', item:'<id>', x, y}`를 놓습니다. 그림은 `art.js`의 `gatherPlant`에 그립니다.
- **물고기 추가**: `shop-data.js`의 `FISH`에 한 줄(희귀도·가격·설명)을 더하고 `art.js`의 `drawItem`에
  아이콘을, `src/worker.js`의 `FISH`에도 같은 `id`를 넣습니다(전설어 소식용).
- **가구 추가**: `shop-data.js`의 `FURNITURE`(칸 수)·`STOCK`(가격)에 넣고, `art.js`의 `FURN_DRAW`에
  그림을 더한 뒤 `src/worker.js`의 `FURNITURE`에도 칸 수를 맞춰 넣습니다.
- **상호작용 추가**: `game.js`의 `findInteraction()`과 `doAction()`에 한 갈래씩 더하면
  Space·오른쪽 아래 버튼이 같이 따라옵니다.
- **캐릭터 추가**: `public/avatars.js`의 `AVATARS` 배열에 색과 머리 모양(`bob`, `short`, `bun`,
  `long`, `cap`, `spiky`)만 더하면 4방향·걷기 프레임이 자동으로 만들어집니다.
- **맵 늘리기**: `world.js`의 `map`은 64×44 문자열 지도입니다. `.` 풀밭, `#` 흙길, `=` 돌광장,
  `~` 물, `b` 나무다리, `:` 모래, `v` 텃밭 흙, `V` 밀밭입니다. 실내는 `W` 벽, `w` 나무 바닥,
  `s` 빵집 바닥을 씁니다.

## 오프라인 미리보기

WebSocket에 붙지 못하는 환경(파일로 열기, 정적 호스팅만 있는 경우)에서는 조용히 혼자 모드로
내려갑니다. 마을을 걸어 다니고 물건을 주울 수는 있지만 다른 사람은 보이지 않고, 상단 배지에
`혼자 둘러보는 중`(미리보기에서는 `미리보기 모드`)이라고 표시됩니다.
