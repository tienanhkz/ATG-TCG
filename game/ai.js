// AI đối thủ đơn giản: chọn một hành động hợp lệ theo thứ tự ưu tiên.
const ATG_AI = (() => {
  const { HEROES, CARDS, LANES } = ATG;

  function hpOf(s, u) { return ATG.stat(s, u).cur; }
  function atkOf(s, u) { return ATG.stat(s, u).atk; }

  function chooseBlocks(s, pid) {
    const c = s.combat, me = s.players[pid];
    const attackers = c.attackers.map(id => s.units[id]).filter(Boolean).sort((a, b) => atkOf(s, b) - atkOf(s, a));
    const free = ATG.combatUnitsOf(s, pid);
    const blocks = {};
    const take = u => free.splice(free.indexOf(u), 1);
    let incoming = attackers.reduce((t, a) => t + atkOf(s, a), 0);
    for (const a of attackers) {
      const aAtk = atkOf(s, a), aHp = hpOf(s, a);
      // Chặn có lời: sống sót hoặc đổi mạng có giá trị
      let best = free.filter(b => hpOf(s, b) > aAtk && atkOf(s, b) > 0).sort((x, y) => atkOf(s, y) - atkOf(s, x))[0];
      if (!best) best = free.filter(b => atkOf(s, b) >= aHp && hpOf(s, b) <= aAtk && (b.minionKey === 'caesar2' || aAtk >= 4)).sort((x, y) => hpOf(s, x) - hpOf(s, y))[0];
      if (!best && incoming >= me.hp) best = free.sort((x, y) => (x.minionKey ? 0 : 1) - (y.minionKey ? 0 : 1) || hpOf(s, x) - hpOf(s, y))[0];
      if (best) { blocks[a.uid] = best.uid; take(best); incoming -= ATG.stat(s, a).ow ? Math.min(aAtk, hpOf(s, best)) : aAtk; }
    }
    return { t: 'block', blocks };
  }

  function pickTarget(s, pid, card, prefer) {
    const ts = ATG.validTargets(s, pid, card);
    return ts.find(prefer) || null;
  }

  function step(s, pid) {
    const w = ATG.phase(s), me = s.players[pid], foe = s.players[1 - pid];
    const playable = me.hand.filter(c => ATG.canPlayCard(s, pid, c));

    if (w === 'block') return chooseBlocks(s, pid);

    if (w === 'hunt') {
      const hunt = s.objectives.filter(o => !o.claimed);
      for (const c of playable) {
        const card = CARDS[c.key], dmg = (card.fx || []).find(f => f.op === 'damage');
        if (!dmg) continue;
        const o = hunt.find(o => (me.progress[o.id] || 0) < o.hp && (me.progress[o.id] || 0) + dmg.n >= o.hp);
        if (o) return { t: 'play', cid: c.cid, target: { k: 'o', id: o.id } };
      }
      return { t: 'endHunt' };
    }

    if (w === 'combat') {
      // Cứu blocker/attacker sắp chết bằng buff Fast
      const c = s.combat;
      for (const card of playable) {
        const d = CARDS[card.key];
        const buff = (d.fx || []).find(f => f.op === 'buff' && f.hp > 0);
        if (!buff) continue;
        for (const [aid, bid] of Object.entries(c.blocks)) {
          const a = s.units[aid], b = s.units[bid]; if (!a || !b) continue;
          const mine = a.pid === pid ? a : b, other = mine === a ? b : a;
          if (hpOf(s, mine) <= atkOf(s, other) && hpOf(s, mine) + buff.hp > atkOf(s, other))
            return { t: 'play', cid: card.cid, target: { k: 'u', uid: mine.uid } };
        }
      }
      return { t: 'pass' };
    }

    // ---- Main ----
    // 1. Kết liễu
    for (const c of playable) {
      const d = CARDS[c.key], dmg = (d.fx || []).find(f => f.op === 'damage');
      if (dmg && (d.target || []).includes('enemyPlayer') && foe.hp <= dmg.n) return { t: 'play', cid: c.cid, target: { k: 'p', pid: 1 - pid } };
    }
    // 2. Triển khai Hero
    const heroIds = [...new Set(me.roster.map(r => r.hero))];
    let bestDeploy = null;
    for (const h of heroIds) {
      const o = ATG.deployOptions(s, pid, h); if (!o || !o.slots.length) continue;
      const useReady = o.readyCost !== null && o.readyCost <= me.mana;
      const cost = useReady ? o.readyCost : o.cost;
      if (cost > me.mana) continue;
      const slot = o.slots.includes(HEROES[h].lane) ? HEROES[h].lane : o.slots[0];
      const score = HEROES[h].atk + HEROES[h].hp + (useReady ? 3 : 0) + (slot === HEROES[h].lane ? 1 : 0) - (o.fresh ? 0 : 2);
      if (!bestDeploy || score > bestDeploy.score) bestDeploy = { score, a: { t: 'deploy', hero: h, slot, ready: useReady } };
    }
    if (bestDeploy) return bestDeploy.a;
    const cmdOpt = ATG.deployOptions(s, pid, me.commander);
    if (cmdOpt && cmdOpt.slots.length) {
      const ready = cmdOpt.readyCost !== null && cmdOpt.readyCost <= me.mana;
      const cost = ready ? cmdOpt.readyCost : cmdOpt.cost;
      if (cost <= me.mana) return { t: 'deploy', hero: me.commander, slot: 'commander', ready };
    }
    // 3. Diệt đơn vị địch bằng phép
    for (const c of playable) {
      const d = CARDS[c.key], dmg = (d.fx || []).find(f => f.op === 'damage');
      if (!dmg || d.speed === 'fast' && c.key !== 'trungtri' && !c.eph) continue;
      const t = pickTarget(s, pid, d, t => t.k === 'u' && s.units[t.uid] && hpOf(s, s.units[t.uid]) <= dmg.n);
      if (t) return { t: 'play', cid: c.cid, target: t };
    }
    if (playable.find(c => c.key === 'sig_tulen') && ATG.combatUnitsOf(s, 1 - pid).length >= 2) return { t: 'play', cid: playable.find(c => c.key === 'sig_tulen').cid };
    // 4. Infinity / Trang bị
    if (!me.infinity) { const inf = playable.find(c => CARDS[c.key].type === 'infinity'); if (inf) return { t: 'play', cid: inf.cid }; }
    if (foe.infinity) { const ph = playable.find(c => c.key === 'phahuy'); if (ph) return { t: 'play', cid: ph.cid }; }
    for (const c of playable) {
      const d = CARDS[c.key]; if (d.type !== 'equip') continue;
      const t = ATG.validTargets(s, pid, d).map(t => s.units[t.uid]).sort((a, b) => atkOf(s, b) - atkOf(s, a))[0];
      if (t) return { t: 'play', cid: c.cid, target: { k: 'u', uid: t.uid } };
    }
    // 5. Commander: Ultimate / Thánh Quang
    if (ATG.canUseCmd(s, pid, 'cmd_ult') && s.attackToken === pid && !s.attacked && ATG.combatUnitsOf(s, pid).length >= 2) return { t: 'cmd', key: 'cmd_ult' };
    if (ATG.canUseCmd(s, pid, 'cmd_thanhquang') && me.hp <= 25) return { t: 'cmd', key: 'cmd_thanhquang' };
    // 6. Săn Mục Tiêu
    if (!me.hunted && s.objectives.some(o => !o.claimed)) {
      const heroes = ATG.combatUnitsOf(s, pid).filter(u => u.heroId && LANES.includes(u.slot));
      if (heroes.length >= (s.attackToken === pid && !s.attacked ? 2 : 1)) {
        const hunter = heroes.sort((a, b) => (s.attackToken === pid ? atkOf(s, a) - atkOf(s, b) : atkOf(s, b) - atkOf(s, a)))[0];
        const o = s.objectives.filter(o => !o.claimed).sort((a, b) => (a.hp - (me.progress[a.id] || 0)) - (b.hp - (me.progress[b.id] || 0)))[0];
        if (atkOf(s, hunter) > 0) return { t: 'hunt', uid: hunter.uid, obj: o.id };
      }
    }
    // 7. Tấn công
    if (s.attackToken === pid && !s.attacked) {
      const att = ATG.combatUnitsOf(s, pid).filter(u => ATG.canAttack(s, u, pid) && atkOf(s, u) > 0).slice(0, ATG.MAX_ATTACKERS);
      const def = ATG.combatUnitsOf(s, 1 - pid);
      const myPow = att.reduce((t, u) => t + atkOf(s, u), 0);
      if (att.length && (att.length > def.length || myPow >= foe.hp || myPow >= def.reduce((t, u) => t + hpOf(s, u), 0)))
        return { t: 'attack', uids: att.map(u => u.uid) };
    }
    // 8. Hi sinh Lính Caesar khi có lợi
    for (const u of ATG.unitsOf(s, pid)) if (u.minionKey === 'caesar3' && ATG.combatUnitsOf(s, 1 - pid).filter(x => hpOf(s, x) <= 2).length >= 2) return { t: 'sacrifice', uid: u.uid };
    // 9. Phép rút bài / đánh mặt
    const tv = playable.find(c => c.key === 'tiepvien'); if (tv) return { t: 'play', cid: tv.cid };
    const tt = playable.find(c => c.key === 'tichtu' && me.lastWasted >= 2); if (tt) return { t: 'play', cid: tt.cid, target: { k: 'p', pid: 1 - pid } };
    return { t: 'pass' };
  }

  return { step };
})();
