// Giao diện: vẽ lại toàn bộ từ state sau mỗi hành động; AI chạy ở pid 1.
(() => {
  const { HEROES, CARDS, MINIONS, LANES, SLOT_NAME } = ATG;
  const ME = 0, AI = 1;
  let s, ui, aiTimer = null, preview = null;
  const app = document.getElementById('app');
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function newGame() {
    s = ATG.newGame(Date.now() & 0x7fffffff);
    ui = { sel: null, attack: new Set(), blocks: {}, blockPick: null, deployPick: null };
    preview = null;
    render();
  }

  // ---------- Helpers ----------
  function resetSel() { ui.sel = null; ui.attack = new Set(); ui.deployPick = null; }
  function doAct(a) {
    const r = ATG.act(s, ME, a);
    if (!r.ok) { toast(r.err); return false; }
    resetSel(); ui.blocks = {}; ui.blockPick = null;
    render(); return true;
  }
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 1800);
  }
  const speedName = { fast: 'FAST', normal: 'NORMAL', slow: 'SLOW' };
  const typeName = { effect: 'EFFECT', signature: 'SIGNATURE', equip: 'TRANG BỊ', infinity: 'INFINITY', hero: 'HERO', cmd: 'COMMANDER' };

  function cardText(key) {
    const c = CARDS[key];
    if (c.type === 'hero') { const h = HEROES[c.hero]; return `Triển khai READY: ${h.ready} Mana (gốc ${h.cost}). ${h.readyText}`; }
    return c.text;
  }

  // ---------- Target highlight ----------
  function currentTargets() {
    if (!ui.sel) return [];
    if (ui.sel.kind === 'card') { const c = s.players[ME].hand.find(x => x.cid === ui.sel.cid); return c ? ATG.validTargets(s, ME, CARDS[c.key]) : []; }
    if (ui.sel.kind === 'cmd') return ATG.validTargets(s, ME, CARDS[ui.sel.key]);
    if (ui.sel.kind === 'fuse') return ATG.unitsOf(s, ME).filter(u => u.heroId && ATG.canEquip(s, u, CARDS.kongcore)).map(u => ({ k: 'u', uid: u.uid }));
    if (ui.sel.kind === 'hunt' && ui.sel.uid) return s.objectives.filter(o => !o.claimed).map(o => ({ k: 'o', id: o.id }));
    return [];
  }
  const isT = (ts, t) => ts.some(x => ATG.sameT(x, t));

  // ---------- Render ----------
  function render() {
    const me = s.players[ME], foe = s.players[AI];
    const ts = currentTargets();
    const dec = ATG.decider(s), w = ATG.phase(s);
    app.innerHTML = `
      <div class="top">
        <span class="logo">ATG TCG</span>
        <span class="round">Round ${s.round}</span>
        <span class="token ${s.attackToken === ME ? 'me' : 'foe'}">Attack Token: ${s.attackToken === ME ? 'Bạn' : 'Máy'}${s.attacked ? ' (đã dùng)' : ''}</span>
        <span class="sp"></span>
        <button class="btn" data-btn="rules">Luật chơi</button>
        <button class="btn" data-btn="new">Ván mới</button>
      </div>
      <div class="board">
        ${playerBar(foe, ts)}
        <div class="row minrow">${minionRow(AI, ts)}</div>
        <div class="row">${slotRow(AI, ts)}</div>
        ${midBar(dec, w)}
        <div class="row">${slotRow(ME, ts)}</div>
        <div class="row minrow">${minionRow(ME, ts)}</div>
        ${playerBar(me, ts)}
        <div class="bottom">
          ${rosterPanel()}
          <div class="hand">${me.hand.map(c => handCard(c)).join('') || '<span class="muted">Tay trống</span>'}</div>
        </div>
      </div>
      <div class="side">
        <div class="objs"><h4>MỤC TIÊU LỚN</h4>${s.objectives.map(o => objHTML(o, ts)).join('') || '<div class="muted">Chưa có</div>'}</div>
        <div class="preview"><h4>XEM CHI TIẾT</h4>${previewHTML()}</div>
        <div class="logwrap"><h4>DIỄN BIẾN</h4><div class="log" id="log">${s.log.map(l => `<div class="l-${l.cls}">${esc(l.msg)}</div>`).join('')}</div></div>
      </div>
      ${s.winner !== null ? `<div class="win-overlay"><div class="boxw"><h1>${s.winner === ME ? 'CHIẾN THẮNG' : s.winner === 'draw' ? 'HÒA' : 'THẤT BẠI'}</h1><p class="muted">Kết thúc ở Round ${s.round} · HP ${me.hp} – ${foe.hp}</p><button class="btn gold" data-btn="new">Chơi ván mới</button></div></div>` : ''}
    `;
    const lg = document.getElementById('log'); lg.scrollTop = lg.scrollHeight;
    showFx();
    scheduleAI();
  }

  function playerBar(p, ts) {
    const foe = p.pid === AI;
    const gems = [];
    for (let i = 0; i < p.maxMana; i++) gems.push(`<span class="gem ${i < p.mana ? 'on' : ''}"></span>`);
    const tmp = []; for (let i = 0; i < 5; i++) tmp.push(`<span class="gem tmp ${i < p.temp ? 'on' : ''}"></span>`);
    const tgt = isT(ts, { k: 'p', pid: p.pid });
    const fresh = p.roster.filter(r => !r.used).length;
    return `<div class="pbar">
      <span class="who">${foe ? 'MÁY' : 'BẠN'}</span>
      <span class="hpbox ${tgt ? 'target' : ''}" data-player="${p.pid}" data-pid="${p.pid}">♥ ${p.hp}<small>/35</small></span>
      <span class="mana" title="Mana thường">${gems.join('')}<span class="num">${p.mana}/${p.maxMana}</span></span>
      <span class="mana" title="Mana tạm thời (chỉ cho lá bài)">${tmp.join('')}<span class="num" style="color:#ddd6fe">+${p.temp}</span></span>
      <span class="chip">Deck <b>${p.deck.length}</b></span>
      <span class="chip">Roster còn <b>${fresh}</b>/8</span>
      ${foe ? `<span class="chip">Tay <b>${p.hand.length}</b></span><span class="backs">${p.hand.map(() => '<span class="back"></span>').join('')}</span>` : ''}
      <span class="inf ${p.infinity ? '' : 'empty'}" ${p.infinity ? `data-prev="card:${p.infinity.key}"` : ''}>∞ ${p.infinity ? esc(CARDS[p.infinity.key].name) + (CARDS[p.infinity.key].stages ? ` (mốc ${p.infinity.stage}/3)` : '') : 'Infinity trống'}</span>
      ${p.hunted ? '<span class="chip" style="color:#ddd6fe">Đã săn Round này</span>' : ''}
      ${ATG.commanderActive(s, p.pid) ? `<span class="chip" style="color:#fde68a">Commander: ${p.cmdUses}/2 · Ult ${p.ultCost}</span>` : ''}
    </div>`;
  }

  function slotRow(pid, ts) {
    const p = s.players[pid];
    const order = pid === AI ? [...LANES, 'commander'] : [...LANES, 'commander'];
    return order.map((sl, i) => {
      const uid = p.slots[sl];
      const sep = sl === 'commander' ? '<span class="sep"></span>' : '';
      if (uid) return sep + unitHTML(s.units[uid], ts);
      const can = pid === ME && ui.sel && ui.sel.kind === 'deploy' && ui.sel.opt.slots.includes(sl);
      return `${sep}<div class="slot ${sl === 'commander' ? 'cmd' : ''} ${can ? 'can' : ''}" ${can ? `data-slot="${sl}"` : ''}><span class="lname">${SLOT_NAME[sl].toUpperCase()}</span>${can ? 'ĐẶT VÀO ĐÂY' : SLOT_NAME[sl]}</div>`;
    }).join('');
  }
  function minionRow(pid, ts) {
    const p = s.players[pid];
    if (!p.minions.length) return `<div class="muted" style="align-self:center;font-size:11px;letter-spacing:2px">HÀNG LÍNH (0/4)</div>`;
    return p.minions.map(uid => unitHTML(s.units[uid], ts)).join('');
  }

  function unitHTML(u, ts) {
    const st = ATG.stat(s, u), mine = u.pid === ME;
    const cls = ['unit', mine ? 'mine' : 'foe'];
    if (u.minionKey) cls.push('minion');
    if (isT(ts, { k: 'u', uid: u.uid })) cls.push('target');
    const c = s.combat;
    let note = '';
    if (c && c.attackers.includes(u.uid)) { cls.push('attacking'); const b = c.blocks[u.uid] || (ui.blocks[u.uid]); if (b && s.units[b]) note = `<span class="note">bị ${esc(s.units[b].name)} chặn</span>`; }
    if (c) { const bl = Object.entries(c.phase === 'block' ? ui.blocks : c.blocks).find(([, b]) => b === u.uid); if (bl) { cls.push('blocking'); note = `<span class="note b">chặn ${esc(s.units[bl[0]].name)}</span>`; } }
    if (ui.sel && ui.sel.kind === 'attack' && ui.attack.has(u.uid)) cls.push('sel');
    if (ui.sel && ui.sel.kind === 'hunt' && ui.sel.uid === u.uid) cls.push('sel');
    if (ui.blockPick === u.uid) cls.push('sel');
    if (clickableUnit(u)) cls.push('clickable');
    const tags = [];
    if (u.heroId) {
      const h = HEROES[u.heroId];
      if (u.slot === h.lane && h.laneBonus) tags.push(`<span class="tag lane">LANE ${esc(h.laneText)}</span>`);
      if (u.slot === 'commander') tags.push('<span class="tag lane">COMMANDER</span>');
    }
    if (st.ow) tags.push('<span class="tag ow">XUYÊN PHÁ</span>');
    for (const e of u.equip) tags.push(`<span class="tag ${CARDS[e].legendary ? 'leg' : 'eq'}">${esc(CARDS[e].name)}</span>`);
    const bsum = u.buffs.reduce((a, b) => [a[0] + b.atk, a[1] + b.hp], [0, 0]);
    if (u.buffs.length) tags.push(`<span class="tag buff">BÙA ${bsum[0] >= 0 ? '+' : ''}${bsum[0]}/+${bsum[1]}</span>`);
    if (u.huntedRound === s.round) tags.push('<span class="tag hunt">ĐI SĂN</span>');
    let abil = '';
    if (mine && u.minionKey && MINIONS[u.minionKey].sacrifice && ATG.phase(s) === 'main' && ATG.decider(s) === ME && !ui.sel)
      abil = `<button class="btn abil red" data-btn="sac" data-uid="${u.uid}">Hi sinh</button>`;
    const title = u.heroId ? HEROES[u.heroId].title : 'Lính triệu hồi';
    return `<div class="${cls.join(' ')}" data-unit="${u.uid}" data-prev="unit:${u.uid}">
      <div class="uname">${esc(u.name)}</div><div class="utitle">${esc(title)}</div>
      <div class="tags">${tags.join('')}</div>${abil}
      <div class="stats"><span class="sh a">${st.atk}</span><span class="sh h ${u.dmg ? 'hurt' : ''}">${st.cur}</span></div>
      ${note}</div>`;
  }

  function clickableUnit(u) {
    if (ATG.decider(s) !== ME) return false;
    const w = ATG.phase(s);
    if (w === 'block') return (u.pid === AI && s.combat.attackers.includes(u.uid)) || (u.pid === ME && u.slot !== 'commander');
    if (ui.sel && ui.sel.kind === 'attack') return u.pid === ME && ATG.canAttack(s, u, ME);
    if (ui.sel && ui.sel.kind === 'hunt' && !ui.sel.uid) return u.pid === ME && !!u.heroId && LANES.includes(u.slot);
    return false;
  }

  function midBar(dec, w) {
    const me = s.players[ME];
    let msg = '', btns = [];
    const mine = dec === ME;
    if (s.winner !== null) msg = 'Trận đấu đã kết thúc.';
    else if (!mine) msg = w === 'block' ? 'Máy đang chọn đơn vị chặn…' : 'Máy đang suy nghĩ…';
    else if (ui.sel && ui.sel.kind === 'card') { const c = me.hand.find(x => x.cid === ui.sel.cid); msg = `Chọn mục tiêu cho <b>${esc(CARDS[c.key].name)}</b>.<small>Ô viền vàng là mục tiêu hợp lệ.</small>`; btns.push(['cancel', 'Hủy']); }
    else if (ui.sel && ui.sel.kind === 'cmd') { msg = `Chọn mục tiêu cho Commander Effect <b>${esc(CARDS[ui.sel.key].name)}</b>.`; btns.push(['cancel', 'Hủy']); }
    else if (ui.sel && ui.sel.kind === 'deploy') { msg = `Chọn ô để đặt <b>${esc(HEROES[ui.sel.hero].name)}</b>${ui.sel.ready ? ' (READY)' : ''}. Lane sở trường: <b>${SLOT_NAME[HEROES[ui.sel.hero].lane]}</b>.`; btns.push(['cancel', 'Hủy']); }
    else if (ui.sel && ui.sel.kind === 'fuse') { msg = 'Chọn Hero đồng minh để hợp thể King Kong.'; btns.push(['cancel', 'Hủy']); }
    else if (ui.sel && ui.sel.kind === 'attack') { msg = `Chọn đơn vị tấn công (${ui.attack.size}/6).<small>Hero đã đi săn Round này không thể tấn công. Commander không tấn công.</small>`; btns.push(['confirmAttack', `Tấn công (${ui.attack.size})`, 'red'], ['cancel', 'Hủy']); }
    else if (ui.sel && ui.sel.kind === 'hunt') { msg = ui.sel.uid ? 'Chọn Mục tiêu lớn ở cột bên phải.' : 'Chọn Hero (ở lane chiến đấu) đi săn.'; btns.push(['cancel', 'Hủy']); }
    else if (w === 'block') { msg = `Máy tấn công! Bấm 1 attacker của máy, rồi bấm đơn vị của bạn để chặn.<small>Bấm lại blocker để bỏ. Không chặn ⇒ nhận sát thương thẳng vào HP.</small>`; btns.push(['confirmBlock', 'Xác nhận chặn', 'green']); }
    else if (w === 'combat') { msg = `Cửa sổ phản ứng — chỉ dùng được lá <b>FAST</b>.<small>Pass khi xong; hai bên cùng Pass thì giao tranh diễn ra.</small>`; btns.push(['pass', 'Pass', 'gold']); }
    else if (w === 'hunt') { msg = 'Giai đoạn Săn Mục Tiêu — có thể dùng lá nhắm Mục tiêu lớn (Trừng Trị, Ám Khí…).'; btns.push(['endHunt', 'Kết thúc săn', 'purple']); }
    else {
      msg = `Lượt của bạn.<small>Triển khai Hero từ Roster, dùng lá, Săn Mục Tiêu${s.attackToken === ME && !s.attacked ? ', Tấn công' : ''} hoặc Pass. ${s.passes ? 'Máy vừa Pass — nếu bạn Pass, Round kết thúc.' : ''}</small>`;
      if (s.attackToken === ME && !s.attacked) btns.push(['attack', 'Tấn công', 'red']);
      if (!me.hunted && s.objectives.some(o => !o.claimed)) btns.push(['hunt', 'Săn Mục Tiêu', 'purple']);
      btns.push(['pass', s.passes ? 'Pass (hết Round)' : 'Pass', 'gold']);
    }
    return `<div class="mid ${mine ? 'mine' : 'wait'}"><div class="msg">${msg}</div>${btns.map(([k, t, c]) => `<button class="btn ${c || ''}" data-btn="${k}">${t}</button>`).join('')}</div>`;
  }

  function rosterPanel() {
    const p = s.players[ME];
    const heroes = [...new Set(p.roster.map(r => r.hero))];
    const items = heroes.concat([p.commander]).map(h => {
      const H = HEROES[h];
      const opt = ATG.deployOptions(s, ME, h);
      const onField = ATG.heroOnField(s, ME, h);
      const left = h === p.commander ? '' : `${p.roster.filter(r => r.hero === h && !r.used).length}/${p.roster.filter(r => r.hero === h).length}`;
      const can = opt && opt.slots.length && (opt.cost <= p.mana || (opt.readyCost !== null && opt.readyCost <= p.mana));
      const cost = opt ? opt.cost : H.cost;
      return `<button class="rh ${can ? 'can' : ''} ${onField ? 'on' : ''} ${ui.deployPick === h ? 'pick' : ''}" data-roster="${h}" data-prev="hero:${h}" ${can ? '' : 'aria-disabled="true"'}>
        <span class="c">${cost}</span>${opt && opt.readyCost !== null ? `<span class="c r">${opt.readyCost}</span>` : ''}
        <span class="n">${esc(H.name)}<small>${h === p.commander ? 'Commander' : SLOT_NAME[H.lane] + ' · ' + left}${onField ? ' · trên sân' : ''}</small></span></button>`;
    }).join('');
    let choice = '';
    if (ui.deployPick) {
      const opt = ATG.deployOptions(s, ME, ui.deployPick);
      if (opt) {
        choice = `<div class="deploychoice">
          <button class="btn" data-btn="dep-normal" ${opt.cost <= p.mana ? '' : 'disabled'}>Thường · ${opt.cost} Mana</button>
          ${opt.readyCost !== null ? `<button class="btn green" data-btn="dep-ready" ${opt.readyCost <= p.mana ? '' : 'disabled'}>READY · ${opt.readyCost} Mana</button>` : ''}
          <button class="btn" data-btn="cancel">Hủy</button></div>`;
      }
    }
    let cmd = '';
    if (ATG.commanderActive(s, ME)) {
      cmd = `<div class="cmdpanel"><h4>COMMANDER DECK (${p.cmdUses}/2 Round này)</h4>${HEROES[p.commander].cmd.map(k => {
        const c = CARDS[k]; const ok = ATG.canUseCmd(s, ME, k);
        return `<button class="cmdbtn" data-cmd="${k}" data-prev="card:${k}" ${ok ? '' : 'disabled'}><span class="c" style="width:22px;height:20px;clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%);background:#2f7be0;display:inline-flex;align-items:center;justify-content:center;font-weight:800;color:#fff">${ATG.cardCost(s, ME, k)}</span>${esc(c.name)} <span class="sp-${c.speed}" style="margin-left:auto;font-size:9px">${speedName[c.speed]}</span></button>`;
      }).join('')}</div>`;
    }
    return `<div class="roster"><h4>HERO ROSTER — xanh dương: giá thường · xanh lá: READY</h4><div class="rlist">${items}</div>${choice}${cmd}</div>`;
  }

  function handCard(c) {
    const d = CARDS[c.key];
    const playable = d.type === 'hero' ? false : ATG.canPlayCard(s, ME, c);
    const heroDeploy = d.type === 'hero' && ATG.deployOptions(s, ME, d.hero);
    const cls = ['card'];
    if (playable) cls.push('playable');
    else if (!(heroDeploy && heroDeploy.readyCost !== null && heroDeploy.readyCost <= s.players[ME].mana && heroDeploy.slots.length)) cls.push('dim');
    else cls.push('playable');
    if (ui.sel && ui.sel.kind === 'card' && ui.sel.cid === c.cid) cls.push('sel');
    if (c.eph) cls.push('eph');
    if (d.type === 'signature') cls.push('sig');
    return `<div class="${cls.join(' ')}" data-hand="${c.cid}" data-prev="card:${c.key}">
      <div class="in"><div class="art"><span class="cost">${d.cost}</span><span class="kind">${typeName[d.type]}</span></div>
      <div class="nm">${esc(d.name)}</div><div class="tx">${esc(cardText(c.key))}</div>
      <div class="ft"><span class="sp-${d.speed || ''}">${d.speed ? speedName[d.speed] : ''}</span><span>${c.eph ? 'PHÙ DU' : ''}</span></div></div></div>`;
  }

  function objHTML(o, ts) {
    const me = s.players[ME].progress[o.id] || 0, foe = s.players[AI].progress[o.id] || 0;
    const t = isT(ts, { k: 'o', id: o.id });
    return `<div class="obj ${o.claimed ? 'claimed' : ''} ${t ? 'target' : ''}" data-obj="${o.id}">
      <div class="on">${esc(o.name)} · ${o.hp}${o.claimed ? ' · ĐÃ HẠ' : ''}</div><div class="ot">${esc(o.text)}</div>
      <div class="lbl"><span>Bạn</span><span>${me}/${o.hp}</span></div><div class="bar me"><i style="width:${Math.min(100, me / o.hp * 100)}%"></i></div>
      <div class="lbl"><span>Máy</span><span>${foe}/${o.hp}</span></div><div class="bar foe"><i style="width:${Math.min(100, foe / o.hp * 100)}%"></i></div></div>`;
  }

  function previewHTML() {
    if (!preview) return '<div class="muted" style="font-size:12px">Rê chuột lên lá bài, đơn vị hoặc Hero trong Roster.</div>';
    const [kind, id] = preview.split(':');
    if (kind === 'card' && CARDS[id]) {
      const c = CARDS[id];
      if (c.type === 'hero') return heroBig(c.hero);
      const stats = c.type === 'equip' ? `<div class="row2"><span class="tag eq">+${c.atk}/+${c.hp}</span>${c.overwhelm ? '<span class="tag ow">XUYÊN PHÁ</span>' : ''}${c.legendary ? '<span class="tag leg">HUYỀN THOẠI</span>' : ''}</div>` : '';
      return `<div class="big"><div class="in"><div class="bn">${esc(c.name)}</div><div class="bt">${typeName[c.type]}${c.speed ? ' · ' + speedName[c.speed] : ''} · ${c.ult ? ATG.cardCost(s, ME, id) : c.cost} Mana</div>${stats}<div class="sec">${esc(c.text)}</div></div></div>`;
    }
    if (kind === 'hero') return heroBig(id);
    if (kind === 'unit' && s.units[id]) {
      const u = s.units[id];
      if (u.heroId) return heroBig(u.heroId, u);
      const m = MINIONS[u.minionKey], st = ATG.stat(s, u);
      return `<div class="big"><div class="in"><div class="bn">${esc(m.name)}</div><div class="bt">Lính triệu hồi · ${st.atk}/${st.cur}</div>${m.abilityText ? `<div class="sec">${esc(m.abilityText)}</div>` : ''}${m.regen ? '<div class="sec">Hồi đầy máu sau mỗi giao tranh. Xuyên phá.</div>' : ''}</div></div>`;
    }
    return '';
  }
  function heroBig(h, u) {
    const H = HEROES[h]; const st = u ? ATG.stat(s, u) : null;
    const sig = CARDS[H.sig];
    return `<div class="big"><div class="in"><div class="bn">${esc(H.name)}</div><div class="bt">${esc(H.title)} · ${H.commander ? 'Commander' : 'Lane ' + SLOT_NAME[H.lane]}</div>
      <div class="row2"><span class="tag" style="background:#1747a6">Cost ${H.cost}</span><span class="tag" style="background:#0f6b3c">Ready ${H.ready}</span><span class="tag" style="background:#8a5a12">Công ${st ? st.atk : H.atk}</span><span class="tag" style="background:#7f1d26">Máu ${st ? st.cur + '/' + st.hp : H.hp}</span></div>
      <div class="sec"><b style="color:#6ee7a8">READY BONUS</b>${esc(H.readyText)}</div>
      <div class="sec"><b style="color:#f5c56b">LANE BONUS · ${SLOT_NAME[H.lane].toUpperCase()}</b>${esc(H.laneText)}</div>
      <div class="sec"><b style="color:#b6c3d6">SIGNATURE · ${esc(sig.name)} (${sig.cost})</b>${esc(sig.text)}</div>
      ${u && u.equip.length ? `<div class="sec"><b>TRANG BỊ</b>${u.equip.map(e => esc(CARDS[e].name)).join(', ')}</div>` : ''}</div></div>`;
  }

  function showFx() {
    for (const f of s.fx) {
      let el = null, cls = '';
      if (f.kind === 'hit') el = app.querySelector(`[data-unit="${f.uid}"]`);
      if (f.kind === 'hitp') el = app.querySelector(`[data-pid="${f.pid}"]`);
      if (f.kind === 'hito') { el = app.querySelector(`[data-obj="${f.id}"]`); cls = 'o'; }
      if (!el || !f.n) continue;
      el.style.position = el.style.position || 'relative';
      const sp = document.createElement('span'); sp.className = 'float ' + cls; sp.textContent = (cls ? '+' : '-') + f.n;
      el.appendChild(sp); el.classList.add('shake');
    }
    s.fx = [];
  }

  // ---------- AI ----------
  function scheduleAI() {
    if (aiTimer || s.winner !== null || ATG.decider(s) !== AI) return;
    aiTimer = setTimeout(() => {
      aiTimer = null;
      if (s.winner !== null || ATG.decider(s) !== AI) return;
      let a = ATG_AI.step(s, AI);
      let r = ATG.act(s, AI, a);
      if (!r.ok) { const w = ATG.phase(s); ATG.act(s, AI, w === 'hunt' ? { t: 'endHunt' } : w === 'block' ? { t: 'block', blocks: {} } : { t: 'pass' }); }
      ui.blocks = {}; ui.blockPick = null;
      render();
    }, 750);
  }

  // ---------- Input ----------
  app.addEventListener('mouseover', e => {
    const el = e.target.closest('[data-prev]'); if (!el) return;
    const v = el.getAttribute('data-prev'); if (v === preview) return;
    preview = v; const pv = app.querySelector('.preview'); if (pv) pv.innerHTML = '<h4>XEM CHI TIẾT</h4>' + previewHTML();
  });

  app.addEventListener('click', e => {
    const btn = e.target.closest('[data-btn]');
    if (btn) return onButton(btn.getAttribute('data-btn'), btn);
    if (s.winner !== null || ATG.decider(s) !== ME) return;
    const ts = currentTargets();
    const unitEl = e.target.closest('[data-unit]'), plEl = e.target.closest('[data-player]'), objEl = e.target.closest('[data-obj]');
    const handEl = e.target.closest('[data-hand]'), slotEl = e.target.closest('[data-slot]'), rosEl = e.target.closest('[data-roster]'), cmdEl = e.target.closest('[data-cmd]');
    const tgt = unitEl ? { k: 'u', uid: unitEl.dataset.unit } : plEl ? { k: 'p', pid: +plEl.dataset.player } : objEl ? { k: 'o', id: objEl.dataset.obj } : null;

    // Đang chọn mục tiêu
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
      if (ui.attack.has(u.uid)) ui.attack.delete(u.uid); else if (ui.attack.size < 6) ui.attack.add(u.uid);
      return render();
    }
    if (ui.sel && ui.sel.kind === 'hunt') {
      if (unitEl) { const u = s.units[unitEl.dataset.unit]; if (u && u.pid === ME && u.heroId && LANES.includes(u.slot)) { ui.sel.uid = u.uid; render(); } return; }
      if (objEl && ui.sel.uid) return doAct({ t: 'hunt', uid: ui.sel.uid, obj: objEl.dataset.obj });
      return;
    }
    // Bước chặn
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
    // Mặc định
    if (handEl) {
      const c = s.players[ME].hand.find(x => x.cid === handEl.dataset.hand); if (!c) return;
      const d = CARDS[c.key];
      if (d.type === 'hero') { const o = ATG.deployOptions(s, ME, d.hero); if (!o || o.readyCost === null) return toast('Chưa thể triển khai lúc này'); if (o.readyCost > s.players[ME].mana) return toast('Không đủ Mana thường'); resetSel(); ui.sel = { kind: 'deploy', hero: d.hero, ready: true, opt: o }; return render(); }
      if (!ATG.canPlayCard(s, ME, c)) return toast(cantReason(c));
      if ((d.target || []).length) { resetSel(); ui.sel = { kind: 'card', cid: c.cid }; return render(); }
      return doAct({ t: 'play', cid: c.cid });
    }
    if (rosEl) {
      const h = rosEl.dataset.roster; const o = ATG.deployOptions(s, ME, h);
      if (!o) return toast(ATG.heroOnField(s, ME, h) ? 'Hero này đang trên sân' : 'Chưa thể triển khai lúc này');
      if (!o.slots.length) return toast('Không còn ô trống phù hợp');
      resetSel(); ui.deployPick = h; return render();
    }
    if (cmdEl) {
      const k = cmdEl.dataset.cmd; if (!ATG.canUseCmd(s, ME, k)) return;
      if ((CARDS[k].target || []).length) { resetSel(); ui.sel = { kind: 'cmd', key: k }; return render(); }
      return doAct({ t: 'cmd', key: k });
    }
  });

  function cantReason(c) {
    const d = CARDS[c.key], p = s.players[ME], w = ATG.phase(s);
    if (p.mana + p.temp < d.cost) return 'Không đủ Mana';
    if (w === 'combat' && d.speed !== 'fast') return 'Trong giao tranh chỉ dùng được lá FAST';
    if (w === 'hunt') return 'Khi săn chỉ dùng lá nhắm được Mục tiêu lớn';
    if (w === 'block') return 'Hãy chọn chặn trước';
    if (d.type === 'equip') return 'Không có Hero nào còn ô Trang bị';
    return 'Không có mục tiêu hợp lệ';
  }

  function onButton(k, el) {
    if (k === 'new') return newGame();
    if (k === 'rules') return document.getElementById('rules').showModal();
    if (s.winner !== null || ATG.decider(s) !== ME) return;
    if (k === 'cancel') { resetSel(); return render(); }
    if (k === 'pass') return doAct({ t: 'pass' });
    if (k === 'endHunt') return doAct({ t: 'endHunt' });
    if (k === 'attack') { resetSel(); ui.sel = { kind: 'attack' }; ATG.combatUnitsOf(s, ME).filter(u => ATG.canAttack(s, u, ME)).slice(0, 6).forEach(u => ui.attack.add(u.uid)); return render(); }
    if (k === 'confirmAttack') { if (!ui.attack.size) return toast('Chọn ít nhất 1 đơn vị'); return doAct({ t: 'attack', uids: [...ui.attack] }); }
    if (k === 'confirmBlock') return doAct({ t: 'block', blocks: ui.blocks });
    if (k === 'hunt') { resetSel(); ui.sel = { kind: 'hunt', uid: null }; return render(); }
    if (k === 'dep-normal' || k === 'dep-ready') {
      const h = ui.deployPick; const o = ATG.deployOptions(s, ME, h); if (!o) return;
      ui.sel = { kind: 'deploy', hero: h, ready: k === 'dep-ready', opt: o }; ui.deployPick = null;
      if (o.slots.length === 1) return doAct({ t: 'deploy', hero: h, slot: o.slots[0], ready: ui.sel.ready });
      return render();
    }
    if (k === 'sac') {
      const u = s.units[el.dataset.uid]; if (!u) return;
      if (MINIONS[u.minionKey].sacrifice === 'fuse') { resetSel(); ui.sel = { kind: 'fuse', uid: u.uid }; return render(); }
      return doAct({ t: 'sacrifice', uid: u.uid });
    }
  }

  newGame();
  window.__atgDebug = { get s() { return s; }, render }; // để kiểm thử
  let seen = false;
  try { seen = !!localStorage.getItem('atg-rules-seen'); localStorage.setItem('atg-rules-seen', '1'); } catch (e) { }
  if (!seen) document.getElementById('rules').showModal();
})();
