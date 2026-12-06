// ATG TCG — lõi luật (không phụ thuộc UI). Action → Validate → New State + log.
const ATG = (() => {
  const LANES = ['caesar', 'jungle', 'mid', 'dragon'];
  const SLOT_NAME = { caesar: 'Caesar', jungle: 'Jungle', mid: 'Mid', dragon: 'Dragon', commander: 'Commander' };
  const START_HP = 35, MAX_MANA = 9, TEMP_CAP = 5, MAX_ATTACKERS = 6, MAX_MINIONS = 4, HAND_LIMIT = 10;
  const PERM = 99;

  // ---------- Dữ liệu Hero ----------
  const HEROES = {
    valhein: { name: 'Valhein', title: 'Thợ săn ác quỷ', cost: 4, ready: 3, atk: 3, hp: 4, lane: 'dragon',
      laneBonus: { atk: 1, hp: 1 }, laneText: 'Tăng 1 ATK và 1 HP',
      passive: 'valhein', passiveText: 'Gây 1 sát thương lên 1 kẻ địch mỗi đầu lượt và giảm 1 tiêu hao cho 1 lá ngẫu nhiên trên tay.',
      readyText: 'Tạo 1 lá Ám Khí (Phù du) trên tay.', readyFx: [{ op: 'create', key: 'amkhi' }], sig: 'sig_valhein' },
    violet: { name: 'Violet', title: 'Nữ xạ thủ', cost: 3, ready: 2, atk: 3, hp: 2, lane: 'dragon',
      laneBonus: { overwhelm: true }, laneText: 'Xuyên phá',
      readyText: 'Nhận vĩnh viễn +1/+0.', readyFx: [{ op: 'buffSelf', atk: 1, hp: 0, rounds: PERM }], sig: 'sig_violet' },
    butterfly: { name: 'Butterfly', title: 'Sát thủ bướm đêm', cost: 4, ready: 3, atk: 4, hp: 3, lane: 'jungle',
      laneBonus: { atk: 1 }, laneText: '+1/+0',
      readyText: 'Gây 2 sát thương lên Hero địch yếu máu nhất.', readyFx: [{ op: 'snipe', n: 2 }], sig: 'sig_butterfly' },
    zephys: { name: 'Zephys', title: 'Tử thần', cost: 5, ready: 4, atk: 4, hp: 5, lane: 'jungle',
      laneBonus: { overwhelm: true }, laneText: 'Xuyên phá',
      readyText: 'Nhận vĩnh viễn +0/+2.', readyFx: [{ op: 'buffSelf', atk: 0, hp: 2, rounds: PERM }], sig: 'sig_zephys' },
    tulen: { name: 'Tulen', title: 'Lôi thần', cost: 4, ready: 3, atk: 3, hp: 3, lane: 'mid',
      laneBonus: { atk: 1 }, laneText: '+1/+0',
      readyText: 'Gây 2 sát thương lên Player đối phương.', readyFx: [{ op: 'face', n: 2 }], sig: 'sig_tulen' },
    lauriel: { name: 'Lauriel', title: 'Thiên sứ', cost: 5, ready: 4, atk: 3, hp: 5, lane: 'mid',
      laneBonus: { hp: 1 }, laneText: '+0/+1',
      readyText: 'Hồi 3 HP cho Player của bạn.', readyFx: [{ op: 'healSelf', n: 3 }], sig: 'sig_lauriel' },
    thane: { name: 'Thane', title: 'Hiệp sĩ cuối cùng', cost: 4, ready: 3, atk: 2, hp: 6, lane: 'caesar',
      laneBonus: { hp: 2 }, laneText: '+0/+2',
      readyText: 'Mọi đồng minh trên sân vĩnh viễn +0/+1.', readyFx: [{ op: 'buffAll', atk: 0, hp: 1, rounds: PERM }], sig: 'sig_thane' },
    arthur: { name: 'Arthur', title: 'Hiệp sĩ thánh kiếm', cost: 3, ready: 2, atk: 3, hp: 3, lane: 'caesar',
      laneBonus: { atk: 1, hp: 1 }, laneText: '+1/+1',
      readyText: 'Rút 1 lá.', readyFx: [{ op: 'draw', n: 1 }], sig: 'sig_arthur' },
    alice: { name: 'Alice', title: 'Tiểu thư phép thuật', cost: 3, ready: 2, atk: 1, hp: 4, lane: 'commander', commander: true,
      laneText: 'Mở Commander Deck',
      readyText: 'Hồi 2 HP cho Player của bạn.', readyFx: [{ op: 'healSelf', n: 2 }], sig: 'sig_alice',
      cmd: ['cmd_chucphuc', 'cmd_thanhquang', 'cmd_ult'] },
  };

  // ---------- Dữ liệu lá bài ----------
  // target: danh sách nhóm hợp lệ. 'objective' chỉ dùng được trong Giai đoạn Săn Mục Tiêu.
  const CARDS = {
    amkhi: { name: 'Ám Khí', type: 'effect', speed: 'fast', cost: 1, target: ['enemyUnit', 'enemyPlayer', 'objective'],
      fx: [{ op: 'damage', n: 1 }], text: 'Gây 1 sát thương lên Hero/Lính, Player địch hoặc Mục tiêu lớn.' },
    sig_valhein: { name: 'Ám Khí Bộc Phá', type: 'signature', hero: 'valhein', speed: 'fast', cost: 1, target: ['enemyUnit', 'enemyPlayer', 'objective'],
      fx: [{ op: 'damage', n: 2 }], text: 'Gây 2 sát thương lên Hero/Lính, Player địch hoặc Mục tiêu lớn.' },
    sig_violet: { name: 'Lộn Nhào', type: 'signature', hero: 'violet', speed: 'fast', cost: 0, target: ['allyUnit'],
      fx: [{ op: 'buff', atk: 2, hp: 0, rounds: 1 }], text: 'Đồng minh +2/+0 trong Round này.' },
    sig_butterfly: { name: 'Ám Sát', type: 'signature', hero: 'butterfly', speed: 'normal', cost: 2, target: ['enemyUnit'],
      fx: [{ op: 'damage', n: 3 }], text: 'Gây 3 sát thương lên Hero/Lính địch.' },
    sig_zephys: { name: 'Lưỡi Hái', type: 'signature', hero: 'zephys', speed: 'fast', cost: 1, target: ['allyUnit'],
      fx: [{ op: 'buff', atk: 1, hp: 3, rounds: 1 }], text: 'Đồng minh +1/+3 trong Round này.' },
    sig_tulen: { name: 'Lôi Điểu', type: 'signature', hero: 'tulen', speed: 'slow', cost: 3, target: [],
      fx: [{ op: 'aoe', n: 2 }], text: 'Gây 2 sát thương lên mọi Hero/Lính địch (trừ Commander).' },
    sig_lauriel: { name: 'Thiên Phạt', type: 'signature', hero: 'lauriel', speed: 'normal', cost: 2, target: ['enemyUnit'],
      fx: [{ op: 'damage', n: 2 }, { op: 'healSelf', n: 2 }], text: 'Gây 2 sát thương lên Hero/Lính địch, hồi 2 HP cho bạn.' },
    sig_thane: { name: 'Thần Hộ', type: 'signature', hero: 'thane', speed: 'fast', cost: 1, target: ['allyUnit'],
      fx: [{ op: 'buff', atk: 0, hp: 4, rounds: 1 }], text: 'Đồng minh +0/+4 trong Round này.' },
    sig_arthur: { name: 'Thánh Kiếm', type: 'signature', hero: 'arthur', speed: 'normal', cost: 1, target: ['allyUnit'],
      fx: [{ op: 'buff', atk: 1, hp: 1, rounds: PERM }], text: 'Đồng minh vĩnh viễn +1/+1.' },
    sig_alice: { name: 'Phép Nhiệm Màu', type: 'signature', hero: 'alice', speed: 'fast', cost: 1, target: ['allyUnit'],
      fx: [{ op: 'heal', n: 3 }, { op: 'buff', atk: 0, hp: 1, rounds: 1 }], text: 'Hồi 3 máu và +0/+1 trong Round cho đồng minh.' },

    // Effect thường
    trungtri: { name: 'Trừng Trị', type: 'effect', speed: 'fast', cost: 1, target: ['enemyUnit', 'objective'],
      fx: [{ op: 'damage', n: 3 }], text: 'Gây 3 sát thương lên Hero/Lính địch hoặc Mục tiêu lớn.' },
    tocbien: { name: 'Tốc Biến', type: 'effect', speed: 'fast', cost: 1, target: ['allyUnit'],
      fx: [{ op: 'buff', atk: 0, hp: 2, rounds: 1 }], text: 'Đồng minh +0/+2 trong Round này.' },
    hoacau: { name: 'Hỏa Cầu', type: 'effect', speed: 'normal', cost: 3, target: ['enemyUnit', 'enemyPlayer'],
      fx: [{ op: 'damage', n: 3 }], text: 'Gây 3 sát thương lên Hero/Lính hoặc Player địch.' },
    hoimau: { name: 'Hồi Máu', type: 'effect', speed: 'fast', cost: 2, target: ['allyUnit', 'allyPlayer'],
      fx: [{ op: 'heal', n: 4 }], text: 'Hồi 4 máu cho đồng minh hoặc Player của bạn.' },
    tiepvien: { name: 'Tiếp Viện', type: 'effect', speed: 'normal', cost: 2, target: [],
      fx: [{ op: 'draw', n: 2 }], text: 'Rút 2 lá.' },
    tichtu: { name: 'Tích Tụ', type: 'effect', speed: 'normal', cost: 1, target: ['enemyPlayer'],
      fx: [{ op: 'wasteDamage', cap: 5 }], text: 'Gây sát thương lên Player địch bằng Mana bỏ phí ở Round trước (tối đa 5).' },
    phahuy: { name: 'Phá Hủy', type: 'effect', speed: 'slow', cost: 2, target: [],
      fx: [{ op: 'breakInfinity' }, { op: 'draw', n: 1 }], text: 'Phá Infinity của đối phương. Rút 1 lá.' },
    chucphuc_main: { name: 'Chúc Phúc', type: 'effect', speed: 'fast', cost: 3, target: ['allyUnit'],
      fx: [{ op: 'buff', atk: 1, hp: 2, rounds: 1 }], text: 'Đồng minh +1/+2 trong Round này. (bản Main Deck, đắt hơn)' },

    // Trang bị
    muramasa: { name: 'Kiếm Muramasa', type: 'equip', cost: 2, atk: 2, hp: 0, target: ['allyHero'], text: 'Gắn lên Hero: +2/+0.' },
    giaphomenh: { name: 'Giáp Hộ Mệnh', type: 'equip', cost: 2, atk: 0, hp: 3, target: ['allyHero'], text: 'Gắn lên Hero: +0/+3.' },
    longinus: { name: 'Thương Longinus', type: 'equip', cost: 3, atk: 2, hp: 1, overwhelm: true, target: ['allyHero'], text: 'Gắn lên Hero: +2/+1, Xuyên phá.' },
    kongcore: { name: 'Lõi King Kong', type: 'equip', legendary: true, cost: 0, atk: 8, hp: 8, overwhelm: true, regen: true, target: ['allyHero'],
      text: 'Huyền thoại: +8/+8, Xuyên phá, hồi đầy máu sau giao tranh.' },

    // Infinity
    thapcanh: { name: 'Tháp Canh', type: 'infinity', cost: 3, target: [], text: 'Cuối mỗi Round: gây 1 sát thương lên Player địch.' },
    hangrong: { name: 'Hang Rồng', type: 'infinity', cost: 2, target: [], text: 'Đầu mỗi Round: Hero ở Dragon của bạn +1/+1 trong Round.' },
    tientri: { name: 'Lời Tiên Tri', type: 'infinity', cost: 4, target: [], stages: 3,
      text: 'Tiến trình 3 mốc (cuối Round): ① rút 1 lá ② +2 Mana tạm thời ③ gây 4 sát thương lên Player địch rồi tự kết thúc.' },

    // Commander Deck của Alice
    cmd_chucphuc: { name: 'Chúc Phúc', type: 'cmd', speed: 'fast', cost: 2, target: ['allyUnit'],
      fx: [{ op: 'buff', atk: 1, hp: 2, rounds: 1 }], text: 'Đồng minh +1/+2 trong Round này.' },
    cmd_thanhquang: { name: 'Thánh Quang', type: 'cmd', speed: 'normal', cost: 3, target: [],
      fx: [{ op: 'healSelf', n: 4 }, { op: 'draw', n: 1 }], text: 'Hồi 4 HP cho bạn, rút 1 lá.' },
    cmd_ult: { name: 'Bức Tường Ánh Sáng', type: 'cmd', ult: true, speed: 'slow', startCost: 14, minCost: 7, target: [],
      fx: [{ op: 'buffAll', atk: 3, hp: 3, rounds: 1, overwhelm: true }], text: 'ULTIMATE: Mọi đồng minh +3/+3 và Xuyên phá trong Round này. Cost giảm 1 mỗi Round (14 → 7).' },
  };
  for (const id in HEROES) CARDS['hero_' + id] = { name: HEROES[id].name, type: 'hero', hero: id, cost: HEROES[id].ready, target: [] };

  const MINIONS = {
    caesar2: { name: 'Lính Caesar', atk: 2, hp: 2 },
    caesar3: { name: 'Lính Caesar', atk: 3, hp: 3, sacrifice: 'blast', abilityText: 'Hi sinh: 2 sát thương lên mọi kẻ địch và Player đối phương.' },
    kong: { name: 'King Kong', atk: 8, hp: 8, overwhelm: true, regen: true, sacrifice: 'fuse', abilityText: 'Hi sinh: hợp thể thành Trang bị Huyền thoại cho 1 Hero.' },
  };

  const OBJ_WAVES = {
    1: [{ id: 'dragon1', name: 'Rồng Ánh Sáng', hp: 10, text: 'Đồng minh đang trên sân +1/+0 trong 2 Round.' },
        { id: 'caesar1', name: 'Caesar Bóng Tối', hp: 8, text: 'Triệu hồi 1 Lính Caesar 2/2.' }],
    4: [{ id: 'dragon4', name: 'Rồng Ánh Sáng', hp: 14, text: 'Đồng minh đang trên sân +2/+1 trong 2 Round.' },
        { id: 'caesar4', name: 'Caesar Bóng Tối', hp: 14, text: 'Triệu hồi 2 Lính Caesar 3/3 (có thể hi sinh nổ 2).' }],
    8: [{ id: 'tyrant8', name: 'Caesar Bạo Chúa', hp: 20, text: 'Đồng minh +3/+2 trong 3 Round, triệu hồi 3 Lính Caesar 3/3.' },
        { id: 'kong8', name: 'King Kong', hp: 20, text: 'Triệu hồi King Kong 8/8 (Xuyên phá, hồi máu sau giao tranh, có thể hợp thể).' }],
  };

  const DECKS = {
    player: {
      roster: ['valhein', 'valhein', 'violet', 'butterfly', 'zephys', 'tulen', 'thane', 'arthur'], commander: 'alice',
      main: { hero_valhein: 2, hero_violet: 2, hero_butterfly: 2, hero_zephys: 2, hero_tulen: 2, hero_thane: 2, hero_arthur: 2,
        trungtri: 3, tocbien: 3, hoacau: 3, hoimau: 2, tiepvien: 2, tichtu: 2, phahuy: 1, chucphuc_main: 1,
        muramasa: 2, giaphomenh: 2, longinus: 2, thapcanh: 1, hangrong: 1, tientri: 1 },
    },
    ai: {
      roster: ['zephys', 'zephys', 'lauriel', 'tulen', 'butterfly', 'violet', 'thane', 'arthur'], commander: 'alice',
      main: { hero_zephys: 2, hero_lauriel: 2, hero_tulen: 2, hero_butterfly: 2, hero_violet: 2, hero_thane: 2, hero_arthur: 2,
        trungtri: 3, tocbien: 3, hoacau: 3, hoimau: 2, tiepvien: 2, tichtu: 2, phahuy: 1, chucphuc_main: 1,
        muramasa: 2, giaphomenh: 2, longinus: 2, thapcanh: 1, hangrong: 1, tientri: 1 },
    },
  };

  // ---------- Tiện ích ----------
  function rng(s) { // mulberry32 tất định theo MatchSeed
    s.rngState = (s.rngState + 0x6D2B79F5) | 0;
    let t = s.rngState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(s, arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng(s) * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
  const log = (s, msg, cls) => { s.log.push({ msg, cls: cls || '', r: s.round }); if (s.log.length > 200) s.log.shift(); };
  const P = (s, pid) => s.players[pid];
  const pname = (s, pid) => P(s, pid).name;

  function mkPlayer(s, pid, deckDef, name) {
    const deck = [];
    for (const k in deckDef.main) for (let i = 0; i < deckDef.main[k]; i++) deck.push(k);
    shuffle(s, deck);
    return {
      pid, name, hp: START_HP, mana: 0, maxMana: 0, temp: 0, lastWasted: 0, totalWasted: 0,
      deck, hand: [], roster: deckDef.roster.map(h => ({ hero: h, used: false })), commander: deckDef.commander,
      commanderUsed: false, commanderDeadRound: -1, cmdUses: 0, ultCost: CARDS.cmd_ult.startCost,
      slots: { caesar: null, jungle: null, mid: null, dragon: null, commander: null }, minions: [],
      infinity: null, hunted: false, progress: {},
    };
  }

  function newGame(seed) {
    const s = { seed, rngState: seed | 0, round: 0, players: [], units: {}, nextId: 1, priority: 0, passes: 0,
      attackToken: 0, attacked: false, combat: null, hunt: null, objectives: [], log: [], winner: null, fx: [] };
    s.players.push(mkPlayer(s, 0, DECKS.player, 'Bạn'));
    s.players.push(mkPlayer(s, 1, DECKS.ai, 'Máy'));
    for (const p of s.players) for (let i = 0; i < 4; i++) draw(s, p.pid, true);
    log(s, 'Trận đấu bắt đầu. Mỗi bên 35 HP, 4 lá trên tay.', 'sys');
    startRound(s);
    return s;
  }

  // ---------- Đơn vị ----------
  function heroOnField(s, pid, heroId) {
    const p = P(s, pid);
    return Object.values(p.slots).some(uid => uid && s.units[uid].heroId === heroId);
  }
  function unitsOf(s, pid) {
    const p = P(s, pid);
    return [...Object.values(p.slots), ...p.minions].filter(Boolean).map(uid => s.units[uid]);
  }
  function combatUnitsOf(s, pid) { return unitsOf(s, pid).filter(u => u.slot !== 'commander'); }

  function stat(s, u) {
    let atk = u.atk, hp = u.hp, ow = !!u.overwhelm, regen = !!u.regen;
    if (u.heroId) {
      const h = HEROES[u.heroId];
      if (u.slot === h.lane && h.laneBonus) { atk += h.laneBonus.atk || 0; hp += h.laneBonus.hp || 0; if (h.laneBonus.overwhelm) ow = true; }
    }
    for (const b of u.buffs) { atk += b.atk; hp += b.hp; if (b.overwhelm) ow = true; }
    for (const e of u.equip) { const c = CARDS[e]; atk += c.atk || 0; hp += c.hp || 0; if (c.overwhelm) ow = true; if (c.regen) regen = true; }
    return { atk: Math.max(0, atk), hp, cur: hp - u.dmg, ow, regen };
  }

  function addUnit(s, pid, data, slot) {
    const uid = 'u' + (s.nextId++);
    const u = Object.assign({ uid, pid, slot, dmg: 0, buffs: [], equip: [], huntedRound: -1, born: s.round }, data);
    s.units[uid] = u;
    if (slot === 'minion') P(s, pid).minions.push(uid); else P(s, pid).slots[slot] = uid;
    return u;
  }
  function summonMinion(s, pid, key) {
    const p = P(s, pid);
    if (p.minions.length >= MAX_MINIONS) { log(s, `${p.name}: hàng Lính đã đầy, ${MINIONS[key].name} không được triệu hồi.`); return null; }
    const m = MINIONS[key];
    const u = addUnit(s, pid, { minionKey: key, name: m.name, atk: m.atk, hp: m.hp, overwhelm: m.overwhelm, regen: m.regen }, 'minion');
    log(s, `${p.name} triệu hồi ${m.name} ${m.atk}/${m.hp}.`);
    return u;
  }

  function killUnit(s, u) {
    const p = P(s, u.pid);
    if (u.slot === 'minion') p.minions = p.minions.filter(x => x !== u.uid); else p.slots[u.slot] = null;
    if (u.slot === 'commander') { p.commanderDeadRound = s.round; log(s, `${u.name} (Commander) bị hạ — Commander Deck bị khóa đến Round sau.`, 'dead'); }
    else log(s, `${u.name} của ${p.name} bị hạ.`, 'dead');
    s.fx.push({ kind: 'die', uid: u.uid });
    delete s.units[u.uid];
  }
  function cleanup(s) {
    for (const u of Object.values(s.units)) if (stat(s, u).cur <= 0) killUnit(s, u);
    const dead = s.players.filter(p => p.hp <= 0);
    if (dead.length && s.winner === null) {
      s.winner = dead.length === 2 ? 'draw' : 1 - dead[0].pid;
      log(s, s.winner === 'draw' ? 'Hòa!' : `${pname(s, s.winner)} chiến thắng!`, 'win');
    }
  }

  // ---------- Bài ----------
  function makeCard(s, key, eph) { return { cid: 'c' + (s.nextId++), key, eph: !!eph }; }
  function addToHand(s, pid, card) {
    const p = P(s, pid);
    if (p.hand.length >= HAND_LIMIT) { log(s, `${p.name}: tay đầy, ${CARDS[card.key].name} bị hủy.`); return; }
    const c = CARDS[card.key];
    if (c.type === 'hero' && heroOnField(s, pid, c.hero)) { card.key = HEROES[c.hero].sig; }
    p.hand.push(card);
  }
  function draw(s, pid, silent) {
    const p = P(s, pid);
    if (!p.deck.length) { if (!silent) log(s, `${p.name} hết bài để rút.`); return; }
    const key = p.deck.shift();
    addToHand(s, pid, makeCard(s, key));
    if (!silent && pid === 0) {
      const last = p.hand[p.hand.length - 1];
      if (last && last.key !== key) log(s, `Rút ${CARDS[key].name} → biến thành Signature Skill ${CARDS[last.key].name}.`, 'sig');
    }
  }
  function convertHeroCards(s, pid, heroId) {
    for (const c of P(s, pid).hand) if (c.key === 'hero_' + heroId) c.key = HEROES[heroId].sig;
  }

  // ---------- Mana ----------
  function canPay(p, cost, heroOnly) { return heroOnly ? p.mana >= cost : p.mana + p.temp >= cost; }
  function pay(p, cost, heroOnly) {
    if (heroOnly) { p.mana -= cost; return; }
    const fromTemp = Math.min(p.temp, cost); p.temp -= fromTemp; p.mana -= cost - fromTemp;
  }

  // ---------- Round ----------
  function startRound(s) {
    s.round++;
    s.attackToken = (s.round % 2 === 1) ? 0 : 1;
    s.priority = s.attackToken; s.passes = 0; s.attacked = false; s.combat = null; s.hunt = null;
    log(s, `— ROUND ${s.round} — ${pname(s, s.attackToken)} giữ Attack Token.`, 'round');
    if (OBJ_WAVES[s.round]) {
      s.objectives = OBJ_WAVES[s.round].map(o => Object.assign({ claimed: false }, o));
      for (const p of s.players) p.progress = {};
      log(s, `Mục tiêu lớn xuất hiện: ${s.objectives.map(o => o.name + ' (' + o.hp + ')').join(' / ')}.`, 'obj');
    }
    for (const p of s.players) {
      p.maxMana = Math.min(MAX_MANA, 3 + s.round); p.mana = p.maxMana;
      p.hunted = false; p.cmdUses = 0;
      if (s.round > 1) p.ultCost = Math.max(CARDS.cmd_ult.minCost, p.ultCost - 1);
      if (p.infinity && p.infinity.key === 'hangrong' && p.slots.dragon) {
        s.units[p.slots.dragon].buffs.push({ atk: 1, hp: 1, rounds: 1 });
        log(s, `Hang Rồng: Hero ở Dragon của ${p.name} +1/+1.`);
      }
      draw(s, p.pid);
    }
    // Nội tại đầu Round
    for (const p of s.players) for (const u of unitsOf(s, p.pid)) {
      if (u.heroId !== 'valhein') continue;
      const foes = combatUnitsOf(s, 1 - p.pid);
      if (foes.length) { const t = foes[Math.floor(rng(s) * foes.length)]; t.dmg += 1; log(s, `Nội tại Valhein: 1 sát thương lên ${t.name}.`, 'sig'); }
      else { P(s, 1 - p.pid).hp -= 1; log(s, `Nội tại Valhein: 1 sát thương lên ${pname(s, 1 - p.pid)}.`, 'sig'); }
      const pool = p.hand.filter(c => instCost(c) > 0);
      if (pool.length) { const c = pool[Math.floor(rng(s) * pool.length)]; c.disc = (c.disc || 0) + 1; if (p.pid === 0) log(s, `Nội tại Valhein: ${CARDS[c.key].name} giảm 1 tiêu hao.`, 'sig'); }
    }
    cleanup(s);
  }
  function instCost(c) {
    const d = CARDS[c.key];
    const base = d.type === 'hero' ? HEROES[d.hero].ready : d.cost;
    return Math.max(0, base - (c.disc || 0));
  }

  function endRound(s) {
    // Infinity cuối Round
    for (const p of s.players) {
      const inf = p.infinity; if (!inf) continue;
      const foe = P(s, 1 - p.pid);
      if (inf.key === 'thapcanh') { foe.hp -= 1; log(s, `Tháp Canh của ${p.name} gây 1 sát thương lên ${foe.name}.`); }
      if (inf.key === 'tientri') {
        inf.stage++;
        if (inf.stage === 1) { draw(s, p.pid); log(s, `Lời Tiên Tri (${p.name}) mốc 1: rút 1 lá.`); }
        if (inf.stage === 2) { p.temp = Math.min(TEMP_CAP, p.temp + 2); log(s, `Lời Tiên Tri (${p.name}) mốc 2: +2 Mana tạm thời.`); }
        if (inf.stage === 3) { foe.hp -= 4; p.infinity = null; log(s, `Lời Tiên Tri (${p.name}) mốc 3: 4 sát thương lên ${foe.name}, rồi kết thúc.`); }
      }
    }
    // Bùa hết hạn + hồi máu đơn vị (kiểu LoR)
    for (const u of Object.values(s.units)) {
      u.buffs = u.buffs.map(b => Object.assign({}, b, { rounds: b.rounds - 1 })).filter(b => b.rounds > 0);
      u.dmg = 0;
    }
    // Kiểm tra Mục tiêu lớn cuối Round
    for (const o of s.objectives) {
      if (o.claimed) continue;
      const prog = s.players.map(p => p.progress[o.id] || 0);
      const reached = s.players.filter(p => prog[p.pid] >= o.hp);
      if (!reached.length) continue;
      const best = Math.max(...reached.map(p => prog[p.pid]));
      const winners = reached.filter(p => prog[p.pid] === best);
      o.claimed = true;
      for (const w of winners) { log(s, `${w.name} hạ ${o.name}!`, 'obj'); grantObjective(s, w.pid, o.id); }
    }
    // Phù du + Mana bỏ phí → Mana tạm thời
    for (const p of s.players) {
      const before = p.hand.length; p.hand = p.hand.filter(c => !c.eph);
      if (before !== p.hand.length) log(s, `${p.name}: ${before - p.hand.length} lá Phù du tan biến.`);
      p.lastWasted = p.mana; p.totalWasted += p.mana;
      p.temp = Math.min(TEMP_CAP, p.temp + p.mana); p.mana = 0;
    }
    cleanup(s);
    if (s.winner === null) startRound(s);
  }

  function grantObjective(s, pid, id) {
    const all = () => unitsOf(s, pid).filter(u => u.slot !== 'commander');
    if (id === 'dragon1') all().forEach(u => u.buffs.push({ atk: 1, hp: 0, rounds: 2 }));
    if (id === 'caesar1') summonMinion(s, pid, 'caesar2');
    if (id === 'dragon4') all().forEach(u => u.buffs.push({ atk: 2, hp: 1, rounds: 2 }));
    if (id === 'caesar4') { summonMinion(s, pid, 'caesar3'); summonMinion(s, pid, 'caesar3'); }
    if (id === 'tyrant8') { unitsOf(s, pid).forEach(u => u.buffs.push({ atk: 3, hp: 2, rounds: 3 })); for (let i = 0; i < 3; i++) summonMinion(s, pid, 'caesar3'); }
    if (id === 'kong8') summonMinion(s, pid, 'kong');
  }

  // ---------- Mục tiêu (target) ----------
  function validTargets(s, pid, card) {
    const out = [];
    const foe = 1 - pid;
    for (const t of card.target || []) {
      if (t === 'enemyUnit') combatUnitsOf(s, foe).concat(P(s, foe).slots.commander ? [s.units[P(s, foe).slots.commander]] : []).forEach(u => out.push({ k: 'u', uid: u.uid }));
      if (t === 'allyUnit') unitsOf(s, pid).forEach(u => out.push({ k: 'u', uid: u.uid }));
      if (t === 'allyHero') unitsOf(s, pid).filter(u => u.heroId && canEquip(s, u, card)).forEach(u => out.push({ k: 'u', uid: u.uid }));
      if (t === 'enemyPlayer') out.push({ k: 'p', pid: foe });
      if (t === 'allyPlayer') out.push({ k: 'p', pid });
      if (t === 'objective' && s.hunt && s.hunt.pid === pid) s.objectives.filter(o => !o.claimed).forEach(o => out.push({ k: 'o', id: o.id }));
    }
    return out;
  }
  const sameT = (a, b) => a && b && a.k === b.k && (a.uid === b.uid) && (a.pid === b.pid) && (a.id === b.id);
  function canEquip(s, u, card) {
    if (u.equip.length >= 2) return false;
    if (card.legendary && u.equip.some(e => CARDS[e].legendary)) return false;
    return true;
  }

  // ---------- Hiệu ứng ----------
  function applyFx(s, pid, fxList, target, srcUid) {
    const p = P(s, pid), foe = P(s, 1 - pid);
    for (const fx of fxList) {
      switch (fx.op) {
        case 'damage': hit(s, pid, target, fx.n); break;
        case 'heal':
          if (target.k === 'u') { const u = s.units[target.uid]; if (u) u.dmg = Math.max(0, u.dmg - fx.n); }
          if (target.k === 'p') { const q = P(s, target.pid); q.hp = Math.min(START_HP, q.hp + fx.n); }
          break;
        case 'healSelf': p.hp = Math.min(START_HP, p.hp + fx.n); break;
        case 'buff': { const u = s.units[target.uid]; if (u) u.buffs.push({ atk: fx.atk, hp: fx.hp, rounds: fx.rounds, overwhelm: fx.overwhelm }); break; }
        case 'buffSelf': { const u = s.units[srcUid]; if (u) u.buffs.push({ atk: fx.atk, hp: fx.hp, rounds: fx.rounds }); break; }
        case 'buffAll': unitsOf(s, pid).forEach(u => u.buffs.push({ atk: fx.atk, hp: fx.hp, rounds: fx.rounds, overwhelm: fx.overwhelm })); break;
        case 'aoe': combatUnitsOf(s, 1 - pid).forEach(u => { u.dmg += fx.n; s.fx.push({ kind: 'hit', uid: u.uid, n: fx.n }); }); break;
        case 'face': foe.hp -= fx.n; s.fx.push({ kind: 'hitp', pid: foe.pid, n: fx.n }); break;
        case 'snipe': {
          const tg = combatUnitsOf(s, 1 - pid).filter(u => u.heroId).sort((a, b) => stat(s, a).cur - stat(s, b).cur)[0];
          if (tg) { tg.dmg += fx.n; s.fx.push({ kind: 'hit', uid: tg.uid, n: fx.n }); log(s, `→ ${fx.n} sát thương lên ${tg.name}.`); }
          break;
        }
        case 'draw': for (let i = 0; i < fx.n; i++) draw(s, pid); break;
        case 'create': addToHand(s, pid, makeCard(s, fx.key, true)); break;
        case 'wasteDamage': hit(s, pid, target, Math.min(fx.cap, p.lastWasted)); break;
        case 'breakInfinity': if (foe.infinity) { log(s, `Infinity ${CARDS[foe.infinity.key].name} của ${foe.name} bị phá.`); foe.infinity = null; } break;
      }
    }
  }
  function hit(s, pid, target, n) {
    if (!target || n <= 0) return;
    if (target.k === 'u') { const u = s.units[target.uid]; if (u) { u.dmg += n; s.fx.push({ kind: 'hit', uid: u.uid, n }); } }
    if (target.k === 'p') { P(s, target.pid).hp -= n; s.fx.push({ kind: 'hitp', pid: target.pid, n }); }
    if (target.k === 'o') { const p = P(s, pid); p.progress[target.id] = (p.progress[target.id] || 0) + n; s.fx.push({ kind: 'hito', id: target.id, n }); }
  }

  // ---------- Ai đang phải quyết định ----------
  function decider(s) {
    if (s.winner !== null) return null;
    if (s.combat && s.combat.phase === 'block') return s.combat.def;
    if (s.hunt) return s.hunt.pid;
    return s.priority;
  }
  function phase(s) {
    if (s.combat) return s.combat.phase === 'block' ? 'block' : 'combat';
    if (s.hunt) return 'hunt';
    return 'main';
  }

  // ---------- Kiểm tra lá có chơi được không ----------
  function cardCost(s, pid, key) {
    const c = CARDS[key];
    if (c.type === 'cmd' && c.ult) return P(s, pid).ultCost;
    return c.cost;
  }
  function canPlayCard(s, pid, cardObj) {
    const c = CARDS[cardObj.key], p = P(s, pid), w = phase(s);
    if (decider(s) !== pid || w === 'block') return false;
    if (c.type === 'hero') return false; // Hero Card dùng qua nút triển khai Ready
    if (!canPay(p, instCost(cardObj), false)) return false;
    if (w === 'combat' && c.speed !== 'fast') return false;
    if (w === 'hunt' && !(c.target || []).includes('objective')) return false;
    if (c.type === 'equip' && !validTargets(s, pid, c).length) return false;
    if (c.type === 'infinity' && w !== 'main') return false;
    if ((c.target || []).length && !validTargets(s, pid, c).length) return false;
    return true;
  }
  function commanderActive(s, pid) {
    const p = P(s, pid); const uid = p.slots.commander;
    return !!(uid && s.units[uid] && HEROES[s.units[uid].heroId].commander);
  }
  function canUseCmd(s, pid, key) {
    const c = CARDS[key], p = P(s, pid), w = phase(s);
    if (decider(s) !== pid || !commanderActive(s, pid) || p.cmdUses >= 2) return false;
    if (w === 'block' || w === 'hunt') return false;
    if (w === 'combat' && c.speed !== 'fast') return false;
    if (!canPay(p, cardCost(s, pid, key), false)) return false;
    if ((c.target || []).length && !validTargets(s, pid, c).length) return false;
    return true;
  }
  function deployOptions(s, pid, heroId) {
    // Trả về {cost, readyCost|null, slots[]} hoặc null
    const p = P(s, pid), h = HEROES[heroId];
    if (phase(s) !== 'main' || decider(s) !== pid) return null;
    if (heroOnField(s, pid, heroId)) return null;
    const isCmdHero = heroId === p.commander;
    if (!isCmdHero && !p.roster.some(r => r.hero === heroId)) return null;
    if (isCmdHero && p.commanderDeadRound === s.round) return null;
    let fresh = isCmdHero ? true : p.roster.some(r => r.hero === heroId && !r.used);
    const tax = fresh ? 0 : 2;
    const cost = h.cost + tax;
    const hasCard = p.hand.some(c => c.key === 'hero_' + heroId);
    const readyCost = hasCard ? Math.min(...p.hand.filter(c => c.key === 'hero_' + heroId).map(instCost)) + tax : null;
    const slots = isCmdHero ? ['commander'].filter(sl => !p.slots[sl]) : LANES.filter(l => !p.slots[l]);
    return { cost, readyCost, slots, fresh };
  }

  // ---------- Thực thi hành động ----------
  function act(s, pid, a) {
    s.fx = [];
    const r = doAct(s, pid, a);
    if (r.ok) cleanup(s);
    return r;
  }
  const fail = err => ({ ok: false, err });
  const OK = { ok: true };

  function passPriority(s) { s.priority = 1 - s.priority; }
  function acted(s) { s.passes = 0; passPriority(s); }

  function doAct(s, pid, a) {
    if (s.winner !== null) return fail('Trận đã kết thúc');
    if (decider(s) !== pid) return fail('Chưa đến lượt bạn');
    const p = P(s, pid), foe = 1 - pid, w = phase(s);

    if (a.t === 'pass') {
      if (w === 'block' || w === 'hunt') return fail('Không thể Pass lúc này');
      if (w === 'combat') {
        s.combat.passes++;
        log(s, `${p.name} Pass.`);
        if (s.combat.passes >= 2) resolveCombat(s); else passPriority(s);
        return OK;
      }
      s.passes++;
      log(s, `${p.name} Pass.`);
      if (s.passes >= 2) endRound(s); else passPriority(s);
      return OK;
    }

    if (a.t === 'deploy') {
      const opt = deployOptions(s, pid, a.hero);
      if (!opt) return fail('Không thể triển khai Hero này');
      if (!opt.slots.includes(a.slot)) return fail('Vị trí không hợp lệ');
      const cost = a.ready ? opt.readyCost : opt.cost;
      if (cost === null) return fail('Không có Hero Card để Ready');
      if (!canPay(p, cost, true)) return fail('Không đủ Mana thường');
      pay(p, cost, true);
      const h = HEROES[a.hero];
      if (a.hero !== p.commander) { const r = p.roster.find(x => x.hero === a.hero && !x.used); if (r) r.used = true; }
      const u = addUnit(s, pid, { heroId: a.hero, name: h.name, atk: h.atk, hp: h.hp }, a.slot);
      log(s, `${p.name} triển khai ${h.name} ở ${SLOT_NAME[a.slot]}${a.ready ? ' (READY)' : ''} — ${cost} Mana${opt.fresh ? '' : ' (respawn +2)'}.`, pid === 0 ? 'me' : 'foe');
      if (a.ready) {
        const cands = p.hand.filter(c => c.key === 'hero_' + a.hero).sort((x, y) => instCost(x) - instCost(y)); p.hand.splice(p.hand.indexOf(cands[0]), 1);
        log(s, `Ready Bonus: ${h.readyText}`, 'sig');
        applyFx(s, pid, h.readyFx, null, u.uid);
      }
      if (a.hero === 'tulen' && a.slot === 'mid') { /* lane bonus thuần chỉ số */ }
      convertHeroCards(s, pid, a.hero);
      acted(s); return OK;
    }

    if (a.t === 'play') {
      const idx = p.hand.findIndex(c => c.cid === a.cid);
      if (idx < 0) return fail('Không có lá này');
      const cardObj = p.hand[idx], c = CARDS[cardObj.key];
      if (!canPlayCard(s, pid, cardObj)) return fail('Không thể dùng lá này lúc này');
      const vt = validTargets(s, pid, c);
      if ((c.target || []).length && !vt.some(t => sameT(t, a.target))) return fail('Mục tiêu không hợp lệ');
      if (w === 'hunt' && (!a.target || a.target.k !== 'o')) return fail('Trong Giai đoạn Săn chỉ nhắm Mục tiêu lớn');
      pay(p, instCost(cardObj), false);
      p.hand.splice(idx, 1);
      log(s, `${p.name} dùng ${c.name}${describeTarget(s, a.target)}.`, pid === 0 ? 'me' : 'foe');
      if (c.type === 'equip') {
        const u = s.units[a.target.uid]; u.equip.push(cardObj.key);
      } else if (c.type === 'infinity') {
        if (p.infinity) log(s, `${CARDS[p.infinity.key].name} bị thay thế.`);
        p.infinity = { key: cardObj.key, stage: 0 };
      } else applyFx(s, pid, c.fx, a.target);
      if (w === 'combat') { s.combat.passes = 0; passPriority(s); }
      else if (w === 'hunt') { /* vẫn trong cửa sổ săn */ }
      else acted(s);
      return OK;
    }

    if (a.t === 'cmd') {
      const c = CARDS[a.key];
      if (!HEROES[p.commander].cmd.includes(a.key)) return fail('Không có Commander Effect này');
      if (!canUseCmd(s, pid, a.key)) return fail('Không thể dùng Commander Effect lúc này');
      const vt = validTargets(s, pid, c);
      if ((c.target || []).length && !vt.some(t => sameT(t, a.target))) return fail('Mục tiêu không hợp lệ');
      pay(p, cardCost(s, pid, a.key), false); p.cmdUses++;
      if (c.ult) p.ultCost = c.startCost;
      log(s, `${p.name} dùng Commander Effect ${c.name}${describeTarget(s, a.target)}.`, pid === 0 ? 'me' : 'foe');
      applyFx(s, pid, c.fx, a.target);
      if (w === 'combat') { s.combat.passes = 0; passPriority(s); } else acted(s);
      return OK;
    }

    if (a.t === 'hunt') {
      if (w !== 'main') return fail('Chỉ săn ngoài giao tranh');
      if (p.hunted) return fail('Round này bạn đã săn rồi');
      const u = s.units[a.uid];
      if (!u || u.pid !== pid || !u.heroId || !LANES.includes(u.slot)) return fail('Chọn một Hero ở lane chiến đấu');
      const o = s.objectives.find(x => x.id === a.obj && !x.claimed);
      if (!o) return fail('Mục tiêu không hợp lệ');
      p.hunted = true; u.huntedRound = s.round;
      const n = stat(s, u).atk;
      p.progress[o.id] = (p.progress[o.id] || 0) + n;
      s.fx.push({ kind: 'hito', id: o.id, n });
      log(s, `${p.name} cho ${u.name} săn ${o.name}: +${n} tiến độ (${p.progress[o.id]}/${o.hp}).`, 'obj');
      s.hunt = { pid, uid: u.uid };
      return OK;
    }
    if (a.t === 'endHunt') {
      if (w !== 'hunt') return fail('Không ở Giai đoạn Săn');
      s.hunt = null; acted(s); return OK;
    }

    if (a.t === 'attack') {
      if (w !== 'main') return fail('Không thể tấn công lúc này');
      if (s.attackToken !== pid || s.attacked) return fail('Bạn không giữ Attack Token');
      const uids = [...new Set(a.uids)];
      if (!uids.length || uids.length > MAX_ATTACKERS) return fail('Chọn 1–6 đơn vị tấn công');
      for (const id of uids) { const u = s.units[id]; if (!canAttack(s, u, pid)) return fail('Có đơn vị không thể tấn công'); }
      s.combat = { att: pid, def: foe, attackers: uids, blocks: {}, phase: 'block', passes: 0 };
      s.attacked = true; s.passes = 0;
      log(s, `${p.name} tấn công với ${uids.map(id => s.units[id].name).join(', ')}.`, 'atk');
      return OK;
    }
    if (a.t === 'block') {
      if (w !== 'block') return fail('Không ở bước chặn');
      const used = new Set();
      for (const [att, blk] of Object.entries(a.blocks || {})) {
        if (!s.combat.attackers.includes(att)) return fail('Attacker không hợp lệ');
        const b = s.units[blk];
        if (!b || b.pid !== pid || b.slot === 'commander' || used.has(blk)) return fail('Blocker không hợp lệ');
        used.add(blk);
      }
      s.combat.blocks = Object.assign({}, a.blocks);
      s.combat.phase = 'response'; s.combat.passes = 0; s.priority = s.combat.att;
      const n = Object.keys(a.blocks || {}).length;
      log(s, `${p.name} chặn ${n} đơn vị. Mở cửa sổ phản ứng (chỉ Fast).`, 'atk');
      return OK;
    }

    if (a.t === 'sacrifice') {
      if (w !== 'main') return fail('Chỉ hi sinh ngoài giao tranh');
      const u = s.units[a.uid];
      if (!u || u.pid !== pid || !u.minionKey || !MINIONS[u.minionKey].sacrifice) return fail('Không thể hi sinh');
      const kind = MINIONS[u.minionKey].sacrifice;
      if (kind === 'fuse') {
        const h = s.units[a.target && a.target.uid];
        if (!h || h.pid !== pid || !h.heroId || !canEquip(s, h, CARDS.kongcore)) return fail('Chọn Hero đồng minh còn ô Trang bị');
        killUnit(s, u); h.equip.push('kongcore');
        log(s, `King Kong hợp thể với ${h.name}: nhận Lõi King Kong (+8/+8, Xuyên phá).`, 'obj');
      } else {
        killUnit(s, u);
        combatUnitsOf(s, foe).forEach(x => { x.dmg += 2; s.fx.push({ kind: 'hit', uid: x.uid, n: 2 }); });
        P(s, foe).hp -= 2; s.fx.push({ kind: 'hitp', pid: foe, n: 2 });
        log(s, `Lính Caesar hi sinh: 2 sát thương lên mọi kẻ địch và ${pname(s, foe)}.`, 'atk');
      }
      acted(s); return OK;
    }
    return fail('Hành động không rõ');
  }

  function canAttack(s, u, pid) {
    return !!(u && u.pid === pid && u.slot !== 'commander' && u.huntedRound !== s.round && stat(s, u).atk >= 0);
  }

  function resolveCombat(s) {
    const c = s.combat, def = P(s, c.def);
    log(s, 'Giao tranh!', 'atk');
    for (const aid of c.attackers) {
      const a = s.units[aid]; if (!a) continue;
      const as = stat(s, a);
      const bid = c.blocks[aid];
      if (bid) {
        const b = s.units[bid];
        if (!b) { if (as.ow) { def.hp -= as.atk; s.fx.push({ kind: 'hitp', pid: c.def, n: as.atk }); log(s, `${a.name} xuyên phá ${as.atk} vào ${def.name}.`); } continue; }
        const bs = stat(s, b);
        const excess = as.atk - Math.max(0, bs.cur);
        b.dmg += as.atk; a.dmg += bs.atk;
        s.fx.push({ kind: 'hit', uid: b.uid, n: as.atk }, { kind: 'hit', uid: a.uid, n: bs.atk });
        log(s, `${a.name} (${as.atk}) đấu ${b.name} (${bs.atk}).`);
        if (as.ow && excess > 0) { def.hp -= excess; s.fx.push({ kind: 'hitp', pid: c.def, n: excess }); log(s, `Xuyên phá: ${excess} sát thương dư vào ${def.name}.`, 'atk'); }
      } else {
        def.hp -= as.atk; s.fx.push({ kind: 'hitp', pid: c.def, n: as.atk });
        log(s, `${a.name} đánh thẳng ${as.atk} vào ${def.name}.`, 'atk');
      }
    }
    // Hồi phục sau giao tranh (King Kong / Lõi King Kong)
    for (const u of Object.values(s.units)) if (stat(s, u).regen && stat(s, u).cur > 0 && u.dmg > 0) { u.dmg = 0; log(s, `${u.name} hồi phục sau giao tranh.`); }
    s.combat = null; s.priority = c.def; s.passes = 0;
  }

  function describeTarget(s, t) {
    if (!t) return '';
    if (t.k === 'u') return ' lên ' + (s.units[t.uid] ? s.units[t.uid].name : '?');
    if (t.k === 'p') return ' lên ' + pname(s, t.pid);
    if (t.k === 'o') return ' lên ' + (s.objectives.find(o => o.id === t.id) || {}).name;
    return '';
  }

  return { LANES, SLOT_NAME, HEROES, CARDS, MINIONS, MAX_ATTACKERS, START_HP,
    newGame, act, stat, instCost, decider, phase, validTargets, sameT, canPlayCard, canUseCmd, deployOptions, cardCost,
    unitsOf, combatUnitsOf, canAttack, heroOnField, commanderActive, canEquip };
})();
if (typeof module !== 'undefined') module.exports = ATG;
