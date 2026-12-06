// Giao diện sân đấu 1600×900: vẽ lại từ state sau mỗi hành động; AI chạy ở pid 1.
(() => {
  const { HEROES, CARDS, MINIONS, LANES, SLOT_NAME } = ATG;
  const ME = 0, AI = 1;
  const LANE_SHORT = { caesar: 'DSL', jungle: 'JGL', mid: 'MID', dragon: 'ADL', commander: 'SUP' };
  // Màu nền art tạm theo tướng (khi chưa có ảnh trong game/art/<id>.jpg)
  const HC = {
    valhein: 'radial-gradient(circle at 60% 35%,#c86bff,#5b2ca8 40%,#1c1450 80%)',
    violet: 'radial-gradient(circle at 60% 35%,#ff8fd1,#a1307a 40%,#2c0f3c 80%)',
    butterfly: 'radial-gradient(circle at 60% 35%,#ff7aa8,#8e1d4f 40%,#26081c 80%)',
    zephys: 'radial-gradient(circle at 60% 35%,#ff6b4a,#7a1414 40%,#1a0606 80%)',
    tulen: 'radial-gradient(circle at 60% 35%,#7ad7ff,#1d5fb0 40%,#0a1a45 80%)',
    lauriel: 'radial-gradient(circle at 60% 35%,#fff2b8,#c49a2a 40%,#3a2a08 80%)',
    thane: 'radial-gradient(circle at 60% 35%,#b8d4ff,#3a5a8e 40%,#101c33 80%)',
    arthur: 'radial-gradient(circle at 60% 35%,#ffe08a,#a86b12 40%,#2e1b04 80%)',
    alice: 'radial-gradient(circle at 60% 35%,#ffc2e6,#c04f9a 40%,#3a0f2e 80%)',
    caesar2: 'radial-gradient(circle at 60% 35%,#b08aff,#4c2a8e 50%,#150a2e)', caesar3: 'radial-gradient(circle at 60% 35%,#b08aff,#4c2a8e 50%,#150a2e)',
    kong: 'radial-gradient(circle at 60% 35%,#d6a46a,#6b3f17 50%,#1f1006)',
    effect: 'radial-gradient(circle at 50% 40%,#7aa8ff,#24448e 45%,#0b1430 85%)',
    equip: 'radial-gradient(circle at 50% 40%,#e6eef9,#56657e 45%,#141a28 85%)',
    infinity: 'radial-gradient(circle at 50% 40%,#c9a8ff,#5b2ca8 45%,#170b33 85%)',
    cmd: 'radial-gradient(circle at 50% 40%,#ffe7a8,#a8781e 45%,#2a1b05 85%)',
  };
  const ART_OK = {};
  for (const id of [...Object.keys(HEROES), 'caesar2', 'caesar3', 'kong']) {
    const im = new Image(); im.onload = () => { ART_OK[id] = true; if (s) render(); }; im.src = 'art/' + id + '.jpg';
  }
  const ICON = {
    sword: '<svg viewBox="0 0 24 24" fill="none" stroke="#f3d39a" stroke-width="2"><path d="M14.5 3H21v6.5L10 20.5 3.5 14z"/><path d="M5 19l-2 2M7 14l3 3"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="#ffb3c0" stroke-width="2"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M8 12h2l1-2 2 4 1-2h2"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" stroke-width="2"><path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/></svg>',
    ready: '<svg viewBox="0 0 24 24" fill="none" stroke="#6ee7a8" stroke-width="2.2"><path d="M20 11a8 8 0 0 0-14-4.5L4 9"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14 4.5l2-2.5"/><path d="M20 20v-5h-5"/></svg>',
    lane: '<svg viewBox="0 0 24 24" fill="none" stroke="#f5c56b" stroke-width="2"><path d="M4 18c4 0 6-2 8-6s4-6 8-6"/><path d="M15 6h5v5"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="#93c5fd" stroke-width="2"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  };
  const typeTag = { effect: 'EFFECT', signature: 'SIGNATURE', equip: 'TRANG BỊ', infinity: 'INFINITY', hero: 'HERO', cmd: 'COMMANDER' };
  const speedName = { fast: 'FAST', normal: 'NORMAL', slow: 'SLOW' };
  const speedDesc = { fast: 'Dùng cả khi giao tranh', normal: 'Dùng trong lượt của bạn', slow: 'Không dùng khi giao tranh' };

  let s, ui, aiTimer = null, lastBanner = 0;
  const app = document.getElementById('app');
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function newGame() {
    s = ATG.newGame(Date.now() & 0x7fffffff);
    ui = { sel: null, attack: new Set(), blocks: {}, blockPick: null, deployPick: null, drawer: false, log: false, cast: null };
    lastBanner = 0;
    render();
  }

  // ---------- Thẻ bài ----------
  function artStyle(id, fallback) {
    const bg = HC[id] || HC[fallback] || HC.effect;
    return `--hc:${bg};${ART_OK[id] ? `--art:url('art/${id}.jpg')` : ''}`;
  }
  function artDiv(id, mono, fallback) { return `<div class="art ${ART_OK[id] ? 'has' : ''}" style="${artStyle(id, fallback)}"><div class="mono">${esc(mono)}</div></div>`; }
  function wrap(inner, sc) { return `<div class="cw" style="width:${300 * sc}px;height:${420 * sc}px"><div class="tc ${inner.cls}" style="transform:scale(${sc})"><div class="tin">${inner.html}</div></div></div>`; }

  function heroFace(h, o = {}) {
    const H = HEROES[h], sig = CARDS[H.sig];
    const atk = o.atk ?? H.atk, hp = o.hp ?? H.hp;
    const cost = o.cost ?? H.cost;
    return { cls: '', html: `
      ${artDiv(h, H.name[0])}<div class="ashade"></div>
      <div class="cost ${o.cheap ? 'cheap' : ''}"><span>${cost}</span></div>
      <div class="ttl"><div class="n ${H.name.length > 7 ? 'sm' : ''}">${esc(H.name.toUpperCase())}</div><div class="s">${esc(H.title)}</div></div>
      <div class="tag">${H.commander ? 'COMMANDER' : 'HERO'}</div>
      <div class="badge a"><span>${ICON.sword}<i></i>${atk}</span></div>
      <div class="badge h"><span>${hp}<i></i>${ICON.heart}</span></div>
      <div class="box"><div class="h">${ICON.spark}NỘI TẠI</div><div class="t">${esc(H.passiveText || 'Không có nội tại.')}</div>
        <div class="h" style="margin-top:5px;color:#93c5fd">SIGNATURE · ${esc(sig.name.toUpperCase())} · ${sig.cost} MANA</div><div class="t" style="color:#c9d3e3">${esc(sig.text)}</div></div>
      <div class="chips"><div class="chip">${ICON.ready}<div style="min-width:0"><b>READY SKILL · ${o.ready ?? H.ready}</b><em title="${esc(H.readyText)}">${esc(H.readyText)}</em></div></div>
        <div class="chip lane">${ICON.lane}<div style="min-width:0"><b>LANE BUFF · ${LANE_SHORT[H.lane]}</b><em>${esc(H.laneText)}</em></div></div></div>` };
  }
  function spellFace(key, o = {}) {
    const c = CARDS[key];
    const heroArt = c.hero || null;
    const artId = heroArt || c.type;
    const mono = c.type === 'infinity' ? '∞' : c.type === 'equip' ? '⚔' : c.name[0];
    const cost = o.cost ?? (c.ult ? ATG.cardCost(s, ME, key) : c.cost);
    const sub = c.type === 'signature' ? `Signature · ${HEROES[c.hero].name}` : c.type === 'cmd' ? 'Commander Effect' : c.type === 'equip' ? (c.legendary ? 'Trang bị Huyền thoại' : 'Trang bị') : c.type === 'infinity' ? 'Infinity' : 'Effect';
    const badges = c.type === 'equip' ? `<div class="badge a"><span>${ICON.sword}<i></i>+${c.atk}</span></div><div class="badge h"><span>+${c.hp}<i></i>${ICON.heart}</span></div>` : '';
    const chips = [];
    if (c.speed) chips.push(`<div class="chip sp ${c.speed}">${ICON.bolt}<div style="min-width:0"><b>${speedName[c.speed]}</b><em>${speedDesc[c.speed]}</em></div></div>`);
    if (c.type === 'equip') chips.push(`<div class="chip sp">${ICON.sword}<div style="min-width:0"><b>GẮN LÊN HERO</b><em>Tối đa 2 món / Hero</em></div></div>`);
    if (c.type === 'infinity') chips.push(`<div class="chip sp slow">${ICON.spark}<div style="min-width:0"><b>INFINITY SLOT</b><em>Thay Infinity đang có</em></div></div>`);
    if ((c.target || []).includes('objective')) chips.push(`<div class="chip lane">${ICON.lane}<div style="min-width:0"><b>MỤC TIÊU LỚN</b><em>Nhắm được khi săn</em></div></div>`);
    if (o.eph) chips.push(`<div class="chip">${ICON.ready}<div style="min-width:0"><b>PHÙ DU</b><em>Tan khi hết Round</em></div></div>`);
    return { cls: (c.type === 'signature' ? 'sig ' : '') + (o.eph ? 'eph' : ''), html: `
      ${artDiv(artId, mono, c.type)}<div class="ashade"></div>
      <div class="cost ${o.cheap ? 'cheap' : ''}"><span>${cost}</span></div>
      <div class="ttl"><div class="n ${c.name.length > 9 ? 'sm' : ''}">${esc(c.name.toUpperCase())}</div><div class="s">${esc(sub)}</div></div>
      <div class="tag">${typeTag[c.type]}</div>${badges}
      <div class="box" style="${badges ? '' : 'top:250px'}"><div class="h">${ICON.spark}HIỆU ỨNG</div><div class="t">${esc(c.text)}</div></div>
      <div class="chips">${chips.slice(0, 2).join('')}</div>` };
  }
  function cardFor(cardObj) {
    const d = CARDS[cardObj.key];
    const ic = ATG.instCost(cardObj);
    if (d.type === 'hero') return heroFace(d.hero, { ready: ic, cheap: (cardObj.disc || 0) > 0 });
    return spellFace(cardObj.key, { cost: ic, cheap: (cardObj.disc || 0) > 0, eph: cardObj.eph });
  }

  // ---------- Target ----------
  function currentTargets() {
    if (!ui.sel) return [];
    if (ui.sel.kind === 'card') { const c = s.players[ME].hand.find(x => x.cid === ui.sel.cid); return c ? ATG.validTargets(s, ME, CARDS[c.key]) : []; }
    if (ui.sel.kind === 'cmd') return ATG.validTargets(s, ME, CARDS[ui.sel.key]);
    if (ui.sel.kind === 'fuse') return ATG.unitsOf(s, ME).filter(u => u.heroId && ATG.canEquip(s, u, CARDS.kongcore)).map(u => ({ k: 'u', uid: u.uid }));
    if (ui.sel.kind === 'hunt' && ui.sel.uid) return s.objectives.filter(o => !o.claimed).map(o => ({ k: 'o', id: o.id }));
    return [];
  }
  const isT = (ts, t) => ts.some(x => ATG.sameT(x, t));

  // Đơn vị đang ở dải giao tranh
  function awaySet() {
    const a = new Set();
    if (s.combat) { s.combat.attackers.forEach(x => a.add(x)); Object.values(s.combat.phase === 'block' ? ui.blocks : s.combat.blocks).forEach(x => a.add(x)); }
    else if (ui.sel && ui.sel.kind === 'attack') ui.attack.forEach(x => a.add(x));
    return a;
  }

  // ---------- Render ----------
  function render() {
    const me = s.players[ME], foe = s.players[AI];
    const ts = currentTargets(), away = awaySet();
    const dec = ATG.decider(s), w = ATG.phase(s);
    let banner = '';
    if (s.round !== lastBanner && s.winner === null) { lastBanner = s.round; banner = `<div class="banner">ROUND ${s.round}<small>${s.attackToken === ME ? 'Bạn giữ Attack Token' : 'Máy giữ Attack Token'}${OBJ_NEW() ? ' · Mục tiêu lớn mới xuất hiện' : ''}</small></div>`; }
    app.innerHTML = `<div class="stage" id="stage">
      <div class="rail l">
        ${nexus(foe, ts)}
        <div class="objs"><div class="rh4">MỤC TIÊU LỚN</div>${s.objectives.map(o => objHTML(o, ts)).join('')}</div>
        ${nexus(me, ts)}
      </div>
      <div class="center">
        <div class="ohand">${fan(foe.hand.length, true)}</div>
        <div class="minions foe">${foe.minions.filter(u => !away.has(u)).map(uid => unitHTML(s.units[uid], ts)).join('')}</div>
        <div class="lanes foe">${slotRow(AI, ts, away)}</div>
        <div class="battle">${battleHTML(ts)}</div>
        <div class="lanes me">${slotRow(ME, ts, away)}</div>
        <div class="minions me">${me.minions.filter(u => !away.has(u)).map(uid => unitHTML(s.units[uid], ts)).join('')}</div>
        <div class="hand">${handFan(me.hand)}</div>
      </div>
      <div class="rail r">
        <div class="topbtns"><button class="btn" data-btn="log">Diễn biến</button><button class="btn" data-btn="rules">Luật</button><button class="btn" data-btn="new">Ván mới</button></div>
        ${manaBox(foe)}
        ${hub(dec, w)}
        ${manaBox(me)}
        <div class="ticker">${s.log.slice(-3).map(l => esc(l.msg)).join('<br>')}</div>
      </div>
      <div class="zoom" id="zoom" hidden></div>
      ${ui.drawer && dec === ME && w === 'main' ? drawerHTML() : ''}
      ${ui.log ? `<div class="logp cham"><div class="pi cham"><div class="rh4">DIỄN BIẾN TRẬN ĐẤU</div><div class="log" id="log">${s.log.map(l => `<div class="l-${l.cls}">${esc(l.msg)}</div>`).join('')}</div></div></div>` : ''}
      ${ui.cast ? `<div class="cast"><div class="lab">${esc(ui.cast.label)}</div>${wrap(ui.cast.face, .82)}</div>` : ''}
      ${banner}
      ${s.winner !== null ? `<div class="win"><div class="boxw cham"><h1>${s.winner === ME ? 'CHIẾN THẮNG' : s.winner === 'draw' ? 'HÒA' : 'THẤT BẠI'}</h1><p class="muted">Kết thúc ở Round ${s.round} · HP ${me.hp} – ${foe.hp}</p><button class="btn gold" data-btn="new">Chơi ván mới</button></div></div>` : ''}
    </div>`;
    const hadCast = !!ui.cast; ui.cast = null;
    fit();
    const lg = document.getElementById('log'); if (lg) lg.scrollTop = lg.scrollHeight;
    showFx();
    scheduleAI(hadCast);
  }
  function OBJ_NEW() { return [1, 4, 8].includes(s.round); }
  function fit() {
    const st = document.getElementById('stage'); if (!st) return;
    const k = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    st.style.transform = `scale(${k})`;
  }
  window.addEventListener('resize', fit);

  function nexus(p, ts) {
    const foe = p.pid === AI, tgt = isT(ts, { k: 'p', pid: p.pid });
    const fresh = p.roster.filter(r => !r.used).length;
    return `<div class="panel cham nexus ${foe ? 'foe' : 'me'}"><div class="pi cham">
      <div class="orb ${tgt ? 'target' : ''}" data-player="${p.pid}" data-pid="${p.pid}">${p.hp}</div>
      <div style="flex:1;min-width:0"><div class="who">${foe ? 'MÁY' : 'BẠN'}</div>
        <div class="sub">Roster <b>${fresh}</b>/8 · Deck <b>${p.deck.length}</b><br>${p.hunted ? 'Đã săn Round này' : 'Chưa săn'}</div>
        <div class="hpbar"><i style="width:${Math.max(0, p.hp) / 35 * 100}%"></i></div></div></div></div>`;
  }
  function manaBox(p) {
    const gems = []; for (let i = 0; i < p.maxMana; i++) gems.push(`<span class="gem ${i < p.mana ? 'on' : ''}"></span>`);
    const tmp = []; for (let i = 0; i < 5; i++) tmp.push(`<span class="gem tmp ${i < p.temp ? 'on' : ''}"></span>`);
    const mine = p.pid === ME;
    return `<div class="panel cham manabox"><div class="pi cham">
      <div class="row"><span class="rh4">${mine ? 'MANA CỦA BẠN' : 'MANA MÁY'}</span><span class="big">${p.mana}<small>/${p.maxMana}</small> <small style="color:#c4b5fd">+${p.temp}</small></span></div>
      <div class="gems">${gems.join('')}</div><div class="gems" style="margin-top:5px">${tmp.join('')}</div>
      <div class="meta">
        <span class="pill inf" ${p.infinity ? `data-prev="card:${p.infinity.key}"` : ''}>∞ ${p.infinity ? esc(CARDS[p.infinity.key].name) + (CARDS[p.infinity.key].stages ? ` ${p.infinity.stage}/3` : '') : 'Trống'}</span>
        ${ATG.commanderActive(s, p.pid) ? `<span class="pill cmd">CMD ${p.cmdUses}/2 · Ult ${p.ultCost}</span>` : ''}
        ${mine ? `<button class="btn gold" data-btn="drawer" style="min-height:32px;padding:5px 12px;font-size:12px">Roster${ATG.commanderActive(s, ME) ? ' · Commander' : ''}</button>` : `<span class="pill">Tay <b>${p.hand.length}</b></span>`}
      </div></div></div>`;
  }

  function slotRow(pid, ts, away) {
    const p = s.players[pid];
    return [...LANES, 'commander'].map(sl => {
      const uid = p.slots[sl];
      const label = `<span class="ln">${SLOT_NAME[sl].toUpperCase()} · ${LANE_SHORT[sl]}</span>`;
      if (uid && !away.has(uid)) return `<div class="slot cham ${sl === 'commander' ? 'cmd' : ''}">${label}${unitHTML(s.units[uid], ts)}</div>`;
      if (uid) return `<div class="slot cham away">${label}<span class="ghost">ĐANG GIAO TRANH</span></div>`;
      const can = pid === ME && ui.sel && ui.sel.kind === 'deploy' && ui.sel.opt.slots.includes(sl);
      return `<div class="slot cham ${sl === 'commander' ? 'cmd' : ''} ${can ? 'can' : ''}" ${can ? `data-slot="${sl}"` : ''}>${label}<span class="ghost">${can ? 'ĐẶT VÀO ĐÂY' : SLOT_NAME[sl]}</span></div>`;
    }).join('');
  }

  function unitHTML(u, ts) {
    const st = ATG.stat(s, u), mine = u.pid === ME;
    const cls = ['unit', mine ? 'mine' : 'foe'];
    if (u.minionKey) cls.push('minion');
    if (isT(ts, { k: 'u', uid: u.uid })) cls.push('target');
    if (ui.sel && ui.sel.kind === 'hunt' && ui.sel.uid === u.uid) cls.push('sel');
    if (ui.blockPick === u.uid) cls.push('pick');
    if (clickableUnit(u)) cls.push('clickable');
    const kw = [];
    if (u.heroId) {
      const h = HEROES[u.heroId];
      if (u.slot === h.lane && h.laneBonus) kw.push(`<span class="kwi lane">${LANE_SHORT[h.lane]}</span>`);
      if (u.slot === 'commander') kw.push('<span class="kwi cmd">CMD</span>');
    }
    if (st.ow) kw.push('<span class="kwi ow">XUYÊN PHÁ</span>');
    for (const e of u.equip) kw.push(`<span class="kwi ${CARDS[e].legendary ? 'leg' : 'eq'}">${esc(CARDS[e].name.split(' ').pop())}</span>`);
    if (u.buffs.length) { const b = u.buffs.reduce((a, x) => [a[0] + x.atk, a[1] + x.hp], [0, 0]); kw.push(`<span class="kwi buff">${b[0] >= 0 ? '+' : ''}${b[0]}/+${b[1]}</span>`); }
    if (u.huntedRound === s.round) kw.push('<span class="kwi hunt">SĂN</span>');
    const id = u.heroId || u.minionKey;
    const base = u.heroId ? HEROES[u.heroId] : MINIONS[u.minionKey];
    let sac = '';
    if (mine && u.minionKey && MINIONS[u.minionKey].sacrifice && ATG.phase(s) === 'main' && ATG.decider(s) === ME && !ui.sel)
      sac = `<button class="sac" data-btn="sac" data-uid="${u.uid}">Hi sinh</button>`;
    return `<div class="uwrap">${sac}<div class="${cls.join(' ')}" data-unit="${u.uid}" data-prev="unit:${u.uid}"><div class="uin">
      ${artDiv(id, u.name[0])}<div class="shade"></div>
      <div class="kw">${kw.join('')}</div><div class="nm">${esc(u.name)}</div>
      <div class="ubadge a ${st.atk > base.atk ? 'up' : ''}">${ICON.sword}${st.atk}</div>
      <div class="ubadge h ${u.dmg ? 'hurt' : st.hp > base.hp ? 'up' : ''}">${st.cur}${ICON.heart}</div>
    </div></div></div>`;
  }

  function clickableUnit(u) {
    if (ATG.decider(s) !== ME) return false;
    const w = ATG.phase(s);
    if (w === 'block') return (u.pid === AI && s.combat.attackers.includes(u.uid)) || (u.pid === ME && u.slot !== 'commander');
    if (ui.sel && ui.sel.kind === 'attack') return u.pid === ME && ATG.canAttack(s, u, ME);
    if (ui.sel && ui.sel.kind === 'hunt' && !ui.sel.uid) return u.pid === ME && !!u.heroId && LANES.includes(u.slot);
    return false;
  }

  function battleHTML(ts) {
    const c = s.combat;
    if (ui.sel && ui.sel.kind === 'attack') {
      if (!ui.attack.size) return `<div class="idle"><div class="rt">CHỌN ATTACKER</div><div class="rs">BẤM HERO / LÍNH CỦA BẠN ĐỂ ĐƯA RA TRẬN</div></div>`;
      return [...ui.attack].map(uid => `<div class="pair"><div class="empty">?</div><span class="vs">VS</span>${unitHTML(s.units[uid], ts)}</div>`).join('');
    }
    if (!c) return `<div class="idle"><div class="rt">ROUND ${s.round}</div><div class="rs">${s.attackToken === ME ? 'BẠN' : 'MÁY'} GIỮ ATTACK TOKEN${s.attacked ? ' · ĐÃ TẤN CÔNG' : ''}</div></div>`;
    const blocks = c.phase === 'block' ? ui.blocks : c.blocks;
    return c.attackers.filter(id => s.units[id]).map(aid => {
      const a = s.units[aid], b = blocks[aid] && s.units[blocks[aid]];
      const myBlockPhase = c.phase === 'block' && c.def === ME;
      const empty = c.att === AI
        ? `<div class="empty ${myBlockPhase && ui.blockPick === aid ? 'can' : ''}">${myBlockPhase ? (ui.blockPick === aid ? 'Chọn đơn vị của bạn để chặn' : 'Bấm attacker để chặn') : 'Không chặn'}</div>`
        : `<div class="empty">${c.phase === 'block' ? 'Máy đang chọn…' : 'Không bị chặn'}</div>`;
      const top = c.att === AI ? unitHTML(a, ts) : (b ? unitHTML(b, ts) : empty);
      const bot = c.att === AI ? (b ? unitHTML(b, ts) : empty) : unitHTML(a, ts);
      return `<div class="pair">${top}<span class="vs">VS</span>${bot}</div>`;
    }).join('');
  }

  function fan(n, back) {
    const out = [];
    const sp = Math.min(46, 420 / Math.max(1, n));
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2;
      out.push(`<div class="oback" style="transform:translateX(${k * sp - 36}px) rotate(${-k * 3}deg);z-index:${i}"><i></i></div>`);
    }
    return out.join('');
  }
  function handFan(hand) {
    const n = hand.length, sc = .52, W = 300 * sc;
    const sp = Math.min(118, 760 / Math.max(1, n));
    return hand.map((c, i) => {
      const k = i - (n - 1) / 2;
      const d = CARDS[c.key];
      let playable = d.type === 'hero' ? false : ATG.canPlayCard(s, ME, c);
      if (d.type === 'hero') { const o = ATG.deployOptions(s, ME, d.hero); playable = !!(o && o.readyCost !== null && o.readyCost <= s.players[ME].mana && o.slots.length); }
      const sel = ui.sel && ui.sel.kind === 'card' && ui.sel.cid === c.cid;
      return `<div class="hcard ${playable ? 'playable' : 'dim'} ${sel ? 'sel' : ''}" data-hand="${c.cid}" data-prev="hand:${c.cid}"
        style="transform:translateX(${k * sp - W / 2}px) translateY(${Math.abs(k) * 5}px) rotate(${k * 3}deg);z-index:${i + 1}">${wrap(cardFor(c), sc)}</div>`;
    }).join('');
  }

  function objHTML(o, ts) {
    const me = s.players[ME].progress[o.id] || 0, foe = s.players[AI].progress[o.id] || 0;
    const t = isT(ts, { k: 'o', id: o.id });
    const col = o.id.startsWith('dragon') ? '#facc15' : o.id.startsWith('kong') ? '#d97706' : '#a855f7';
    return `<div class="panel cham obj ${o.claimed ? 'claimed' : ''} ${t ? 'target' : ''}" data-obj="${o.id}" style="--oc:${col}"><div class="pi cham">
      <div class="on">${esc(o.name)} · ${o.hp}${o.claimed ? ' · ĐÃ HẠ' : ''}</div><div class="ot">${esc(o.text)}</div>
      <div class="lbl"><span>Bạn</span><span>${me}/${o.hp}</span></div><div class="bar me"><i style="width:${Math.min(100, me / o.hp * 100)}%"></i></div>
      <div class="lbl"><span>Máy</span><span>${foe}/${o.hp}</span></div><div class="bar foe"><i style="width:${Math.min(100, foe / o.hp * 100)}%"></i></div></div></div>`;
  }

  function hub(dec, w) {
    const me = s.players[ME];
    let msg = '', big = null, subs = [];
    const mine = dec === ME;
    if (s.winner !== null) msg = 'Trận đấu đã kết thúc.';
    else if (!mine) { msg = w === 'block' ? 'Máy đang chọn đơn vị chặn…' : w === 'combat' ? 'Máy đang phản ứng…' : 'Máy đang suy nghĩ…'; big = ['wait', 'LƯỢT MÁY', 'wait']; }
    else if (ui.sel && ui.sel.kind === 'card') { const c = me.hand.find(x => x.cid === ui.sel.cid); msg = `Chọn mục tiêu cho <b>${esc(CARDS[c.key].name)}</b>.<small>Mục tiêu hợp lệ phát sáng vàng.</small>`; big = ['cancel', 'HỦY', '']; }
    else if (ui.sel && ui.sel.kind === 'cmd') { msg = `Chọn mục tiêu cho <b>${esc(CARDS[ui.sel.key].name)}</b>.`; big = ['cancel', 'HỦY', '']; }
    else if (ui.sel && ui.sel.kind === 'deploy') { msg = `Chọn ô cho <b>${esc(HEROES[ui.sel.hero].name)}</b>${ui.sel.ready ? ' (READY)' : ''}.<small>Lane sở trường: ${SLOT_NAME[HEROES[ui.sel.hero].lane]} (${LANE_SHORT[HEROES[ui.sel.hero].lane]}).</small>`; big = ['cancel', 'HỦY', '']; }
    else if (ui.sel && ui.sel.kind === 'fuse') { msg = 'Chọn Hero đồng minh để hợp thể King Kong.'; big = ['cancel', 'HỦY', '']; }
    else if (ui.sel && ui.sel.kind === 'attack') { msg = `Chọn đơn vị ra trận (${ui.attack.size}/6).<small>Bấm lại để rút về. Hero đã đi săn và Commander không tấn công.</small>`; big = ['confirmAttack', `TẤN CÔNG<br>${ui.attack.size}`, 'red']; subs.push(['cancel', 'Hủy', '']); }
    else if (ui.sel && ui.sel.kind === 'hunt') { msg = ui.sel.uid ? 'Chọn Mục tiêu lớn ở cột trái.' : 'Chọn Hero (ở lane chiến đấu) đi săn.'; big = ['cancel', 'HỦY', '']; }
    else if (w === 'block') { msg = `<b>Máy tấn công!</b><small>Bấm attacker của máy, rồi bấm đơn vị của bạn để chặn. Bấm lại blocker để bỏ.</small>`; big = ['confirmBlock', 'XÁC NHẬN<br>CHẶN', 'green']; }
    else if (w === 'combat') { msg = `Cửa sổ phản ứng — chỉ lá <b>FAST</b>.<small>Hai bên cùng Pass thì giao tranh diễn ra.</small>`; big = ['pass', 'PASS', '']; }
    else if (w === 'hunt') { msg = 'Giai đoạn Săn — dùng lá nhắm Mục tiêu lớn (Trừng Trị, Ám Khí…) hoặc kết thúc.'; big = ['endHunt', 'KẾT THÚC<br>SĂN', 'purple']; }
    else {
      msg = `<b>Lượt của bạn.</b><small>${s.passes ? 'Máy vừa Pass — Pass nữa là hết Round.' : 'Triển khai Hero, dùng lá, Săn hoặc Tấn công.'}</small>`;
      if (s.attackToken === ME && !s.attacked && ATG.combatUnitsOf(s, ME).some(u => ATG.canAttack(s, u, ME))) subs.push(['attack', 'Tấn công', 'red']);
      if (!me.hunted && s.objectives.some(o => !o.claimed) && ATG.combatUnitsOf(s, ME).some(u => u.heroId)) subs.push(['hunt', 'Săn Mục Tiêu', 'purple']);
      big = ['pass', s.passes ? 'KẾT THÚC<br>ROUND' : 'PASS', ''];
    }
    return `<div class="hub"><div class="round">ROUND ${s.round}</div>
      <div class="token">Attack Token: <b>${s.attackToken === ME ? 'Bạn' : 'Máy'}</b>${s.attacked ? ' (đã dùng)' : ''}</div>
      ${big ? `<button class="bigbtn ${big[2]}" ${big[0] === 'wait' ? 'disabled' : `data-btn="${big[0]}"`}>${big[1]}</button>` : ''}
      <div class="status">${msg}</div>
      <div class="subbtns">${subs.map(([k, t, c]) => `<button class="btn ${c}" data-btn="${k}">${t}</button>`).join('')}</div></div>`;
  }

  function drawerHTML() {
    const p = s.players[ME];
    const heroes = [...new Set(p.roster.map(r => r.hero))].concat([p.commander]);
    const items = heroes.map(h => {
      const opt = ATG.deployOptions(s, ME, h);
      const onField = ATG.heroOnField(s, ME, h);
      const can = opt && opt.slots.length && (opt.cost <= p.mana || (opt.readyCost !== null && opt.readyCost <= p.mana));
      const left = h === p.commander ? 'Commander' : `${p.roster.filter(r => r.hero === h && !r.used).length}/${p.roster.filter(r => r.hero === h).length} bản`;
      const face = heroFace(h, { cost: opt ? opt.cost : HEROES[h].cost, ready: opt && opt.readyCost !== null ? opt.readyCost : HEROES[h].ready, cheap: !!(opt && opt.readyCost !== null) });
      return `<button class="rh ${can ? 'can' : 'off'} ${ui.deployPick === h ? 'pick' : ''}" data-roster="${h}" data-prev="hero:${h}">${wrap(face, .4)}<span class="cnt">${onField ? 'Trên sân' : left}${opt && opt.readyCost !== null ? ' · READY ' + opt.readyCost : ''}</span></button>`;
    }).join('');
    let choice = '';
    if (ui.deployPick) {
      const opt = ATG.deployOptions(s, ME, ui.deployPick);
      if (opt) choice = `<div class="dchoice"><b>${esc(HEROES[ui.deployPick].name)}:</b>
        <button class="btn" data-btn="dep-normal" ${opt.cost <= p.mana ? '' : 'disabled'}>Triển khai thường · ${opt.cost} Mana</button>
        ${opt.readyCost !== null ? `<button class="btn green" data-btn="dep-ready" ${opt.readyCost <= p.mana ? '' : 'disabled'}>READY · ${opt.readyCost} Mana + Ready Skill</button>` : '<span class="muted">Không có Hero Card trên tay để READY.</span>'}</div>`;
    }
    let cmd = '';
    if (ATG.commanderActive(s, ME)) cmd = `<div class="cmdrow"><span class="rh4">COMMANDER DECK · ${p.cmdUses}/2</span>${HEROES[p.commander].cmd.map(k => {
      const c = CARDS[k]; const ok = ATG.canUseCmd(s, ME, k);
      return `<button class="cmdb" data-cmd="${k}" data-prev="card:${k}" ${ok ? '' : 'disabled'}><span class="cc">${ATG.cardCost(s, ME, k)}</span>${esc(c.name)} <span class="sp-${c.speed}" style="font-size:9.5px;font-weight:800">${speedName[c.speed]}</span></button>`;
    }).join('')}</div>`;
    return `<div class="drawer cham"><div class="pi cham"><h3>HERO ROSTER<small>Viền vàng: đủ Mana · ô xanh dương: giá thường · ô xanh lá: có thể READY</small><span class="sp"></span><button class="btn" data-btn="drawer">Đóng</button></h3>
      <div class="rgrid">${items}</div>${choice}${cmd}</div></div>`;
  }

  function zoomHTML(v) {
    const [kind, id] = v.split(':');
    const Z = 1.2;
    if (kind === 'hand') { const c = s.players[ME].hand.find(x => x.cid === id); return c ? wrap(cardFor(c), Z) : ''; }
    if (kind === 'card' && CARDS[id]) return CARDS[id].type === 'hero' ? wrap(heroFace(CARDS[id].hero), Z) : wrap(spellFace(id), Z);
    if (kind === 'hero') return wrap(heroFace(id), Z);
    if (kind === 'unit' && s.units[id]) {
      const u = s.units[id], st = ATG.stat(s, u);
      if (u.heroId) return wrap(heroFace(u.heroId, { atk: st.atk, hp: st.cur }), Z);
      const m = MINIONS[u.minionKey];
      return wrap({ cls: '', html: `${artDiv(u.minionKey, m.name[0])}<div class="ashade"></div>
        <div class="ttl"><div class="n sm">${esc(m.name.toUpperCase())}</div><div class="s">Lính triệu hồi</div></div><div class="tag">LÍNH</div>
        <div class="badge a"><span>${ICON.sword}<i></i>${st.atk}</span></div><div class="badge h"><span>${st.cur}<i></i>${ICON.heart}</span></div>
        <div class="box"><div class="h">${ICON.spark}KỸ NĂNG</div><div class="t">${esc(m.abilityText || 'Đơn vị phụ từ Mục tiêu lớn.')}${m.regen ? ' Hồi đầy máu sau giao tranh. Xuyên phá.' : ''}</div></div>` }, Z);
    }
    return '';
  }

  function showFx() {
    for (const f of s.fx) {
      let el = null, cls = '';
      if (f.kind === 'hit') el = app.querySelector(`[data-unit="${f.uid}"]`);
      if (f.kind === 'hitp') el = app.querySelector(`[data-pid="${f.pid}"]`);
      if (f.kind === 'hito') { el = app.querySelector(`[data-obj="${f.id}"]`); cls = 'o'; }
      if (!el || !f.n) continue;
      const host = el.closest('.uwrap') || el;
      const sp = document.createElement('span'); sp.className = 'float ' + cls; sp.textContent = (cls ? '+' : '-') + f.n;
      host.appendChild(sp); el.classList.add('shake');
    }
    s.fx = [];
  }

  // ---------- AI ----------
  function scheduleAI(slow) {
    if (aiTimer || s.winner !== null || ATG.decider(s) !== AI) return;
    aiTimer = setTimeout(() => {
      aiTimer = null;
      if (s.winner !== null || ATG.decider(s) !== AI) return;
      const a = ATG_AI.step(s, AI);
      let cast = null;
      if (a.t === 'play') { const c = s.players[AI].hand.find(x => x.cid === a.cid); if (c) cast = { label: 'MÁY DÙNG', face: cardFor(c) }; }
      if (a.t === 'cmd') cast = { label: 'MÁY DÙNG COMMANDER EFFECT', face: spellFace(a.key) };
      if (a.t === 'deploy') cast = { label: a.ready ? 'MÁY TRIỂN KHAI · READY' : 'MÁY TRIỂN KHAI', face: heroFace(a.hero) };
      const r = ATG.act(s, AI, a);
      if (!r.ok) { cast = null; const w = ATG.phase(s); ATG.act(s, AI, w === 'hunt' ? { t: 'endHunt' } : w === 'block' ? { t: 'block', blocks: {} } : { t: 'pass' }); }
      ui.blocks = {}; ui.blockPick = null; ui.cast = cast;
      render();
    }, slow ? 1400 : 800);
  }

  // ---------- Input ----------
  function resetSel() { ui.sel = null; ui.attack = new Set(); ui.deployPick = null; }
  function doAct(a) {
    const r = ATG.act(s, ME, a);
    if (!r.ok) { toast(r.err); return false; }
    resetSel(); ui.blocks = {}; ui.blockPick = null;
    if (a.t === 'deploy') ui.drawer = false;
    render(); return true;
  }
  function toast(msg) {
    const st = document.getElementById('stage'); if (!st) return;
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    st.appendChild(t); setTimeout(() => t.remove(), 1800);
  }

  app.addEventListener('mouseover', e => {
    const z = document.getElementById('zoom'); if (!z) return;
    const el = e.target.closest('[data-prev]');
    if (!el) { z.hidden = true; return; }
    const v = el.getAttribute('data-prev');
    z.innerHTML = zoomHTML(v); z.hidden = !z.innerHTML;
    z.style.top = el.closest('.drawer') || el.closest('.hand') ? '20px' : '120px';
  });

  app.addEventListener('click', e => {
    const btn = e.target.closest('[data-btn]');
    if (btn) return onButton(btn.getAttribute('data-btn'), btn);
    if (s.winner !== null || ATG.decider(s) !== ME) return;
    const ts = currentTargets();
    const unitEl = e.target.closest('[data-unit]'), plEl = e.target.closest('[data-player]'), objEl = e.target.closest('[data-obj]');
    const handEl = e.target.closest('[data-hand]'), slotEl = e.target.closest('[data-slot]'), rosEl = e.target.closest('[data-roster]'), cmdEl = e.target.closest('[data-cmd]');
    const tgt = unitEl ? { k: 'u', uid: unitEl.dataset.unit } : plEl ? { k: 'p', pid: +plEl.dataset.player } : objEl ? { k: 'o', id: objEl.dataset.obj } : null;

    if (ui.sel && (ui.sel.kind === 'card' || ui.sel.kind === 'cmd' || ui.sel.kind === 'fuse') && tgt) {
      if (!isT(ts, tgt)) return toast('Mục tiêu không hợp lệ');
      if (ui.sel.kind === 'card') return doAct({ t: 'play', cid: ui.sel.cid, target: tgt });
      if (ui.sel.kind === 'cmd') return doAct({ t: 'cmd', key: ui.sel.key, target: tgt });
      return doAct({ t: 'sacrifice', uid: ui.sel.uid, target: tgt });
    }
    if (ui.sel && ui.sel.kind === 'deploy' && slotEl) return doAct({ t: 'deploy', hero: ui.sel.hero, slot: slotEl.dataset.slot, ready: ui.sel.ready });
    if (ui.sel && ui.sel.kind === 'attack' && unitEl) {
      const u = s.units[unitEl.dataset.unit];
      if (!u || !ATG.canAttack(s, u, ME)) return;
      if (ui.attack.has(u.uid)) ui.attack.delete(u.uid); else if (ui.attack.size < 6) ui.attack.add(u.uid); else return toast('Tối đa 6 đơn vị');
      return render();
    }
    if (ui.sel && ui.sel.kind === 'hunt') {
      if (unitEl) { const u = s.units[unitEl.dataset.unit]; if (u && u.pid === ME && u.heroId && LANES.includes(u.slot)) { ui.sel.uid = u.uid; render(); } return; }
      if (objEl && ui.sel.uid) return doAct({ t: 'hunt', uid: ui.sel.uid, obj: objEl.dataset.obj });
      return;
    }
    if (ATG.phase(s) === 'block' && unitEl) {
      const u = s.units[unitEl.dataset.unit]; if (!u) return;
      if (u.pid === AI && s.combat.attackers.includes(u.uid)) { ui.blockPick = u.uid; return render(); }
      if (u.pid === ME && u.slot !== 'commander') {
        const existing = Object.keys(ui.blocks).find(k => ui.blocks[k] === u.uid);
        if (existing) { delete ui.blocks[existing]; return render(); }
        if (!ui.blockPick) return toast('Bấm một attacker của máy trước');
        ui.blocks[ui.blockPick] = u.uid; ui.blockPick = null; return render();
      }
      return;
    }
    if (handEl) {
      const c = s.players[ME].hand.find(x => x.cid === handEl.dataset.hand); if (!c) return;
      const d = CARDS[c.key];
      if (d.type === 'hero') {
        const o = ATG.deployOptions(s, ME, d.hero);
        if (!o || o.readyCost === null) return toast('Chưa thể triển khai lúc này');
        if (o.readyCost > s.players[ME].mana) return toast('Không đủ Mana thường');
        if (!o.slots.length) return toast('Không còn ô trống');
        resetSel(); ui.sel = { kind: 'deploy', hero: d.hero, ready: true, opt: o };
        if (o.slots.length === 1) return doAct({ t: 'deploy', hero: d.hero, slot: o.slots[0], ready: true });
        return render();
      }
      if (!ATG.canPlayCard(s, ME, c)) return toast(cantReason(c));
      if ((d.target || []).length) { resetSel(); ui.sel = { kind: 'card', cid: c.cid }; return render(); }
      return doAct({ t: 'play', cid: c.cid });
    }
    if (rosEl) {
      const h = rosEl.dataset.roster; const o = ATG.deployOptions(s, ME, h);
      if (!o) return toast(ATG.heroOnField(s, ME, h) ? 'Hero này đang trên sân' : 'Chưa thể triển khai lúc này');
      if (!o.slots.length) return toast('Không còn ô trống phù hợp');
      ui.deployPick = h; return render();
    }
    if (cmdEl) {
      const k = cmdEl.dataset.cmd; if (!ATG.canUseCmd(s, ME, k)) return;
      ui.drawer = false;
      if ((CARDS[k].target || []).length) { resetSel(); ui.sel = { kind: 'cmd', key: k }; return render(); }
      return doAct({ t: 'cmd', key: k });
    }
  });

  function cantReason(c) {
    const d = CARDS[c.key], p = s.players[ME], w = ATG.phase(s);
    if (ATG.decider(s) !== ME) return 'Chưa đến lượt bạn';
    if (p.mana + p.temp < ATG.instCost(c)) return 'Không đủ Mana';
    if (w === 'combat' && d.speed !== 'fast') return 'Trong giao tranh chỉ dùng được lá FAST';
    if (w === 'hunt') return 'Khi săn chỉ dùng lá nhắm được Mục tiêu lớn';
    if (w === 'block') return 'Hãy chọn chặn trước';
    if (d.type === 'equip') return 'Không có Hero nào còn ô Trang bị';
    return 'Không có mục tiêu hợp lệ';
  }

  function onButton(k, el) {
    if (k === 'new') return newGame();
    if (k === 'rules') return document.getElementById('rules').showModal();
    if (k === 'log') { ui.log = !ui.log; return render(); }
    if (s.winner !== null || ATG.decider(s) !== ME) return;
    if (k === 'drawer') { ui.drawer = !ui.drawer; ui.deployPick = null; if (ui.drawer) resetSel(); return render(); }
    if (k === 'cancel') { resetSel(); return render(); }
    if (k === 'pass') return doAct({ t: 'pass' });
    if (k === 'endHunt') return doAct({ t: 'endHunt' });
    if (k === 'attack') { resetSel(); ui.drawer = false; ui.sel = { kind: 'attack' }; ATG.combatUnitsOf(s, ME).filter(u => ATG.canAttack(s, u, ME)).slice(0, 6).forEach(u => ui.attack.add(u.uid)); return render(); }
    if (k === 'confirmAttack') { if (!ui.attack.size) return toast('Chọn ít nhất 1 đơn vị'); return doAct({ t: 'attack', uids: [...ui.attack] }); }
    if (k === 'confirmBlock') return doAct({ t: 'block', blocks: ui.blocks });
    if (k === 'hunt') { resetSel(); ui.drawer = false; ui.sel = { kind: 'hunt', uid: null }; return render(); }
    if (k === 'dep-normal' || k === 'dep-ready') {
      const h = ui.deployPick; const o = ATG.deployOptions(s, ME, h); if (!o) return;
      const ready = k === 'dep-ready';
      ui.deployPick = null; ui.drawer = false;
      if (o.slots.length === 1) return doAct({ t: 'deploy', hero: h, slot: o.slots[0], ready });
      ui.sel = { kind: 'deploy', hero: h, ready, opt: o };
      return render();
    }
    if (k === 'sac') {
      const u = s.units[el.dataset.uid]; if (!u) return;
      if (MINIONS[u.minionKey].sacrifice === 'fuse') { resetSel(); ui.sel = { kind: 'fuse', uid: u.uid }; return render(); }
      return doAct({ t: 'sacrifice', uid: u.uid });
    }
  }

  newGame();
  window.__atgDebug = { get s() { return s; }, render, ui: () => ui }; // để kiểm thử
  let seen = false;
  try { seen = !!localStorage.getItem('atg-rules-seen'); localStorage.setItem('atg-rules-seen', '1'); } catch (e) { }
  if (!seen) document.getElementById('rules').showModal();
})();
