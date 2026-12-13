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
 * 장면(scene): outside(마을) · bakery(빵집) · house-1~house-5(집 안).
 * 이동·채팅·입장 알림은 같은 장면에 있는 사람에게만 전달됩니다.
 */
const ROOM_NAME = 'main-village';
const RESPAWN_MS = 90 * 1000;
const MAX_PLAYERS = 40;
const WORLD_W = 1024;
const WORLD_H = 704;

const SCENES = ['outside', 'shop', 'bakery', 'house-1', 'house-2', 'house-3', 'house-4', 'house-5'];
const HOUSE_IDS = ['house-1', 'house-2', 'house-3', 'house-4', 'house-5'];

// 집 앞 우편함 — 집마다 최근 30통까지, 한 통은 120자까지 남길 수 있습니다.
const MAIL_MAX = 30;
const MAIL_TEXT_MAX = 120;
const MAIL_GAP_MS = 1000;

// 2026-12-13 한 번만 하는 소유권 복구 — house-2가 옛 닉네임('코주부')으로 남아 있으면
// 지금 쓰는 닉네임('한가인을구속하라')으로 바로잡습니다. 이미 다른 이름이거나 비어 있으면
// 손대지 않으므로 여러 번 기동해도 안전합니다.
const LEGACY_NICKS = {
  'house-2': { from: '코주부', to: '한가인을구속하라' }
};
const NICK_HISTORY_MAX = 10;

// hats.js의 HATS와 같은 모자 id — 서버도 알아야 다른 사람 화면에 그 모자가 보입니다.
const HAT_IDS = [
  'cap_red', 'cap_blue', 'flower_crown', 'sunglasses', 'straw_hat',
  'beanie', 'beret', 'bunny_ears', 'star_pin', 'crown', 'chef_hat'
];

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
  golden: { name: '황금잉어', rarity: 'legend' }
};

// 집에 놓을 수 있는 가구 — w·h는 방(14×10칸)에서 차지하는 칸 수
const FURNITURE = {
  bed: { w: 2, h: 2 },
  sofa: { w: 2, h: 1 },
  table: { w: 2, h: 1 },
  plant: { w: 1, h: 1 },
  rug: { w: 2, h: 2 }
};
const ROOM_W = 14, ROOM_H = 10;
const MAX_FURNITURE = 16;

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

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8' }
  });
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

    if (url.pathname === '/health') {
      return json({
        ok: true,
        room: ROOM_NAME,
        scenes: SCENES,
        houses: HOUSE_IDS,
        items: ITEM_IDS.map(function (id) { return { id: id, name: ITEMS[id] }; }),
        fish: Object.keys(FISH).map(function (id) { return { id: id, name: FISH[id].name, rarity: FISH[id].rarity }; }),
        furniture: Object.keys(FURNITURE),
        hats: HAT_IDS,
        respawnSeconds: RESPAWN_MS / 1000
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
    this.mailboxes = {};   // houseId -> [{ id, from, text, at, read }]
    // 잠들었다 깨어나도 마을에 떨어진 물건과 집 소유권, 집 안 가구, 우편함 편지가 남아 있도록
    this.ready = ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get('items');
      if (saved && typeof saved === 'object') this.items = saved;
      const claims = await ctx.storage.get('claims');
      if (claims && typeof claims === 'object') this.claims = claims;
      const furniture = await ctx.storage.get('houseFurniture');
      if (furniture && typeof furniture === 'object') this.furniture = normalizeFurniture(furniture);
      const mailboxes = await ctx.storage.get('mailboxes');
      if (mailboxes && typeof mailboxes === 'object') this.mailboxes = mailboxes;
      this.pruneItems(null);
      // 옛 닉네임으로 남은 집 소유권을 지금 닉네임으로 옮겨 저장합니다(바뀐 게 있을 때만).
      if (this.migrateLegacyClaims()) {
        await this.ctx.storage.put('claims', this.claims);
      }
    });
  }

  async fetch(request) {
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
      lastMail: 0
    });
  }

  async webSocketMessage(ws, message) {
    await this.ready;
    if (typeof message !== 'string' || message.length > 700) return;

    let msg;
    try { msg = JSON.parse(message); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;

    const st = ws.deserializeAttachment();
    if (!st) return;

    switch (msg.t) {
      case 'join': return this.onJoin(ws, st, msg);
      case 'move': return this.onMove(ws, st, msg);
      case 'chat': return this.onChat(ws, st, msg);
      case 'collect': return this.onCollect(ws, st, msg);
      case 'update': return this.onUpdate(ws, st, msg);
      case 'scene': return this.onScene(ws, st, msg);
      case 'claim': return this.onClaim(ws, st, msg);
      case 'house_furniture': return this.onFurniture(ws, st, msg);
      case 'rare_fish': return this.onRareFish(ws, st, msg);
      case 'leave_mail': return this.onLeaveMail(ws, st, msg);
      case 'read_mail': return this.onReadMail(ws, st, msg);
      case 'delete_mail': return this.onDeleteMail(ws, st, msg);
      case 'ping': {
        try { ws.send(JSON.stringify({ t: 'pong', t0: msg.t0 || 0 })); } catch (e) {}
        return;
      }
      default: return;
    }
  }

  async webSocketClose(ws, code, reason, wasClean) {
    const st = safeState(ws);
    // 새 연결에게 자리를 비켜 준 소켓(kicked)은 이미 내보내기를 알렸습니다
    if (st && st.joined && !st.kicked) {
      this.broadcastScene({ t: 'player_leave', id: st.id, nickname: st.nickname }, st.scene || 'outside');
    }
    try { ws.close(code === 1006 ? 1000 : code, reason); } catch (e) {}
  }

  async webSocketError(ws) {
    const st = safeState(ws);
    if (st && st.joined && !st.kicked) {
      this.broadcastScene({ t: 'player_leave', id: st.id, nickname: st.nickname }, st.scene || 'outside');
    }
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
    st.nickname = nickname;
    st.avatar = avatar;
    st.hat = validHat(msg.hat);
    st.scene = 'outside';
    st.joined = true;
    st.joinedAt = Date.now();
    st.x = spawn.x;
    st.y = spawn.y;
    st.dir = 'down';
    ws.serializeAttachment(st);

    // 닉네임을 바꾼 사람이 예전 이름으로 남은 집을 그대로 찾을 수 있게 승계합니다.
    if (this.adoptClaimsByPrevNicks(st, msg.prevNicks)) {
      await this.ctx.storage.put('claims', this.claims);
      this.broadcastAll({ t: 'houses', houses: this.claims });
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
        mailboxes: this.mailboxes
      }));
    } catch (e) { return; }

    this.broadcastScene({ t: 'player_join', player: player }, st.scene, ws);
  }

  onMove(ws, st, msg) {
    if (!st.joined) return;
    const now = Date.now();
    if (now - st.lastMove < 25) return;
    const x = Number(msg.x), y = Number(msg.y);
    if (!isFinite(x) || !isFinite(y)) return;
    st.lastMove = now;
    st.x = Math.max(0, Math.min(WORLD_W, Math.round(x * 10) / 10));
    st.y = Math.max(0, Math.min(WORLD_H, Math.round(y * 10) / 10));
    if (msg.dir === 'up' || msg.dir === 'down' || msg.dir === 'left' || msg.dir === 'right') st.dir = msg.dir;
    ws.serializeAttachment(st);
    this.broadcastScene({ t: 'player_move', id: st.id, x: st.x, y: st.y, dir: st.dir }, st.scene, ws);
  }

  onChat(ws, st, msg) {
    if (!st.joined) return;
    const text = String(msg.text || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);
    if (!text) return;
    const now = Date.now();
    if (now - st.lastChat < 350) return;
    st.lastChat = now;
    ws.serializeAttachment(st);
    this.broadcastScene({ t: 'chat', id: st.id, nickname: st.nickname, text: text, ts: now }, st.scene);
  }

  // 마을 ↔ 집/빵집 실내로 옮겨 갑니다
  onScene(ws, st, msg) {
    if (!st.joined) return;
    const next = String(msg.scene || '');
    if (SCENES.indexOf(next) === -1 || st.scene === next) return;
    const prev = st.scene || 'outside';
    st.scene = next;
    ws.serializeAttachment(st);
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

  // 내 집 가구 — 집 주인만 바꿀 수 있고, 바뀌면 모두에게 알립니다
  async onFurniture(ws, st, msg) {
    if (!st.joined) return;
    const houseId = String(msg.house || '');
    if (HOUSE_IDS.indexOf(houseId) === -1) return;
    const claim = this.claims[houseId];
    const owns = claim && (claim.nick === st.nickname || claim.id === st.id);
    if (!owns) {
      try { ws.send(JSON.stringify({ t: 'furniture_fail', house: houseId, reason: 'owner' })); } catch (e) {}
      return;
    }
    const now = Date.now();
    if (now - (st.lastFurniture || 0) < 100) return;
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
      items.push({ id: it.id, x: x, y: y, rot: rot });
    });

    this.furniture[houseId] = items;
    await this.ctx.storage.put('houseFurniture', this.furniture);
    this.broadcastAll({ t: 'furniture', house: houseId, items: items, by: st.id });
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
    scene: st.scene || 'outside',
    x: st.x,
    y: st.y,
    dir: st.dir,
    count: st.collected ? st.collected.length : 0
  };
}

function houseName(id) {
  return {
    'house-1': '크림색 집', 'house-2': '버터색 집', 'house-3': '민트색 집',
    'house-4': '살구색 집', 'house-5': '라일락색 집'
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
        return { id: it.id, x: x, y: y, rot: rot };
      });
  });
  return out;
}

function validHat(v) {
  return typeof v === 'string' && HAT_IDS.indexOf(v) !== -1 ? v : '';
}

// 한글 받침에 따라 조사를 고릅니다: '클로버' → 를, '빵' → 을
function josa(word, withBatchim, without) {
  if (!word) return without;
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return without;
  return (code - 0xac00) % 28 === 0 ? without : withBatchim;
}
