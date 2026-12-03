/* ============================================================
   传讯小站 · 回复引擎（随机延迟 / 已读不回 / 造句 / 撤回 / 收藏 / 主动消息）
   ============================================================ */
const Engine = (() => {
  let recentCards = [];
  let typingTimer = null, typingFlag = false;
  let proactiveTimer = null;
  let replyTimers = [];
  let batchToken = 0;

  const setTyping = (v) => {
    if (typingFlag === v) return;
    typingFlag = v;
    emit('typing', v);
  };

  function clearReplyTimers() {
    replyTimers.forEach(t => clearTimeout(t));
    replyTimers = [];
    setTyping(false);
  }

  function pickCard(exclude) {
    const pool = allCards().filter(c => !(exclude || []).includes(c.id));
    if (!pool.length) return null;
    const c = pool[randInt(0, pool.length - 1)];
    recentCards.push(c.id);
    if (recentCards.length > 8) recentCards.shift();
    return c;
  }

  function buildOneMessage() {
    if (S.settings.compose && Math.random() < 0.62) {
      const n = Math.random() < 0.45 ? 2 : 3;
      const texts = [];
      const used = [];
      for (let i = 0; i < n; i++) {
        const c = pickCard(used);
        if (!c) break;
        used.push(c.id);
        texts.push(c.text.trim().replace(/[，。？?!！…]+$/, ''));
      }
      if (!texts.length) return null;
      const seps = ['，', '。', '？'];
      let out = texts[0];
      for (let i = 1; i < texts.length; i++) out += seps[randInt(0, 2)] + texts[i];
      if (Math.random() < 0.55) out += seps[randInt(0, 2)];
      return out;
    }
    const c = pickCard(recentCards.slice(-3));
    return c ? c.text : null;
  }

  function countRoll() {
    const r = Math.random();
    if (r < 0.5) return 1;
    if (r < 0.85) return 2;
    return 3;
  }

  /* 追加一条消息 */
  function pushMsg(from, text, extra) {
    const m = Object.assign({ id: uid(), from, text, ts: Date.now(), read: from === 'me' ? false : true }, extra || {});
    S.messages.push(m);
    if (from === 'him') S.stats.totalRecv++; else S.stats.totalSent++;
    if (m.from === 'him') {
      // 他发消息时，顺手把我的消息标为已读
      S.messages.forEach(x => { if (x.from === 'me' && !x.read) x.read = true; });
    }
    save();
    emit('msg', m);
    return m;
  }

  function pushSys(text) {
    S.messages.push({ id: uid(), from: 'sys', text, ts: Date.now() });
    save(); emit('msg', null);
  }

  function markMyMessagesRead() {
    let changed = false;
    S.messages.forEach(x => { if (x.from === 'me' && !x.read) { x.read = true; changed = true; } });
    if (changed) { save(); emit('read'); }
  }

  /* 通知：前台弹窗 + 后台系统通知 */
  function notifyHe(text) {
    if (!S.settings.notify) return;
    const name = S.him.name;
    // 正在和他聊天的页面里，消息本身已经看得见，就不再弹一次遮住标题
    if (typeof currentView !== 'undefined' && currentView === 'chat') return;
    if (document.hidden) {
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          if (navigator.serviceWorker && navigator.serviceWorker.controller) {
            navigator.serviceWorker.ready.then(reg => reg.showNotification('传讯小站', {
              body: `${name}：${text}`, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
              tag: 'cxz-msg', renotify: true, data: { url: './' }
            }));
          } else {
            new Notification('传讯小站', { body: `${name}：${text}`, icon: 'icons/icon-192.png' });
          }
        } catch (e) {}
      }
    } else {
      toast(`${name}：${text}`, 2600);
    }
  }

  function deliver(text, opts) {
    const extra = {};
    const myMsgs = S.messages.filter(m => m.from === 'me' && !m.deleted);
    if (myMsgs.length && Math.random() < 0.18) {
      const q = myMsgs[Math.min(myMsgs.length - 1, randInt(Math.max(0, myMsgs.length - 4), myMsgs.length - 1))];
      extra.quote = { id: q.id, text: q.text, from: 'me' };
    }
    const m = pushMsg('him', text, extra);
    Sound.receive();
    notifyHe(text);

    // 他收藏我的消息：5% ~ 15%
    const favP = clamp(Number(S.settings.favChance) || 0, 0, 100);
    if (myMsgs.length && Math.random() * 100 < favP) {
      const q = myMsgs[randInt(0, myMsgs.length - 1)];
      if (q && !S.hisFav.some(f => f.msgId === q.id)) {
        S.hisFav.unshift({ id: uid(), msgId: q.id, text: q.text, ts: Date.now(), group: '他收藏的' });
        save();
        const t = setTimeout(() => {
          pushSys(`${S.him.name} 收藏了你的消息`);
          toast('他收藏了你的一句话');
          emit('fav');
        }, randInt(900, 2600));
        replyTimers.push(t);
      }
    }

    // 撤回：5%
    if (Math.random() < 0.05) {
      const t = setTimeout(() => {
        const mm = S.messages.find(x => x.id === m.id);
        if (!mm) return;
        mm.recalled = true; mm.read = true;
        save(); emit('msg', null);
      }, randInt(2200, 5200));
      replyTimers.push(t);
    }
  }

  function afterBatch() {
    // 他删除我的一条消息（很小概率，体现“对方也能删除”）
    if (Math.random() < 0.04) {
      const mine = S.messages.filter(x => x.from === 'me' && !x.deleted);
      if (mine.length) {
        const t = mine[randInt(0, mine.length - 1)];
        t.deleted = true;
        pushSys(`${S.him.name} 删除了一条消息`);
        save(); emit('msg', null);
      }
    }
    // 朋友圈概率
    if (Math.random() * 100 < clamp(Number(S.settings.momentsChance) || 0, 0, 100)) {
      makeMoment('him');
    }
  }

  function replyBatch(token) {
    markMyMessagesRead();
    // 15% 已读不回
    if (Math.random() < 0.15) {
      setTyping(false);
      emit('ignored');
      return;
    }
    const n = countRoll();
    let gap = 0;
    for (let i = 0; i < n; i++) {
      const text = buildOneMessage();
      if (!text) { toast('字卡库是空的，先去写几张字卡'); return; }
      const delay = i === 0 ? 0 : randInt(2600, 8000);
      gap += delay;
      const t = setTimeout(() => {
        if (token !== batchToken) return;
        setTyping(false);
        deliver(text);
        if (i < n - 1) setTyping(true);
        if (i === n - 1) { afterBatch(); emit('batch-end'); }
      }, gap);
      replyTimers.push(t);
    }
    // 打字气泡在第一条前 2.5s 出现
    const tt = setTimeout(() => { if (token === batchToken) setTyping(true); }, Math.max(0, 0));
    replyTimers.push(tt);
  }

  function scheduleReply() {
    const wait = rand(Number(S.settings.delayMin) || 1, Math.max(Number(S.settings.delayMax) || 10, Number(S.settings.delayMin) || 1)) * 1000;
    const token = ++batchToken;
    const t1 = setTimeout(() => { if (token === batchToken) setTyping(true); }, Math.max(200, wait - 3000));
    replyTimers.push(t1);
    const t2 = setTimeout(() => { if (token === batchToken) replyBatch(token); }, wait);
    replyTimers.push(t2);
  }

  /* 我发送 */
  function send(text) {
    text = (text || '').trim();
    if (!text) return false;
    if (!allCards().length) { toast('字卡库还是空的，他无话可说'); return false; }
    pushMsg('me', text);
    Sound.send();
    scheduleReply();
    return true;
  }

  /* 主动消息 */
  function armProactive() {
    if (proactiveTimer) { clearTimeout(proactiveTimer); proactiveTimer = null; }
    if (!S.settings.proactiveOn) return;
    const min = Math.max(1, Number(S.settings.proactiveMin) || 30);
    const max = Math.max(min, Number(S.settings.proactiveMax) || 90);
    const wait = rand(min, max) * 60000;
    proactiveTimer = setTimeout(() => {
      const text = buildOneMessage();
      if (text && allCards().length) {
        deliver(text);
      }
      armProactive();
    }, wait);
  }
  function restartProactive() { armProactive(); }

  /* 主动催一条（供调试） */
  function poke() {
    if (!allCards().length) { toast('字卡库是空的'); return; }
    setTyping(true);
    setTimeout(() => { setTyping(false); deliver(buildOneMessage()); }, randInt(1200, 2400));
  }

  return { send, armProactive, restartProactive, poke, pushSys, clearReplyTimers, setTyping, get typing() { return typingFlag; } };
})();

/* ------------------ 朋友圈 ------------------ */
function makeMoment(owner, text, img) {
  if (!text && !img) {
    // 从字卡库随机取 1-2 条
    const pool = allCards();
    if (!pool.length) { toast('字卡库是空的'); return null; }
    if (Math.random() < 0.75) {
      text = pool[randInt(0, pool.length - 1)].text;
    } else {
      const a = pool[randInt(0, pool.length - 1)];
      let b = pool[randInt(0, pool.length - 1)];
      if (b.id === a.id) b = pool[randInt(0, pool.length - 1)];
      const strip = t => String(t).replace(/[，。？?!！…]+$/, '');
      text = strip(a.text) + '。' + strip(b.text);
    }
  }
  const m = { id: uid(), owner, text: text || '', img: img || '', ts: Date.now(), likes: randInt(0, 5) };
  S.moments.unshift(m);
  save();
  emit('moments', m);
  toast(owner === 'him' ? `${S.him.name} 发了一条朋友圈` : '已发布');
  return m;
}
//（注：内容由AI生成）
