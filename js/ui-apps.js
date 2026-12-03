/* ============================================================
   传讯小站 · 传讯（聊天）+ 字卡库
   ============================================================ */
window.VIEWS = window.VIEWS || {};
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

/* 通用：输入型浮层 */
function textSheet(opt) {
  const id = 'ts_' + uid();
  openSheet(`
    <h3>${esc(opt.title)}</h3>
    ${opt.hint ? `<p class="hint">${opt.hint}</p>` : ''}
    ${opt.multiline
      ? `<textarea id="${id}" placeholder="${esc(opt.placeholder || '')}">${esc(opt.value || '')}</textarea>`
      : `<input class="inp" id="${id}" value="${esc(opt.value || '')}" placeholder="${esc(opt.placeholder || '')}">`}
    <div class="acts">
      <button class="btn" data-sact="close">取消</button>
      <button class="btn solid" id="${id}_ok">${esc(opt.ok || '确定')}</button>
    </div>`);
  setTimeout(() => {
    const el = document.getElementById(id);
    if (!el) return;
    if (!opt.multiline) el.focus();
    document.getElementById(id + '_ok').onclick = () => {
      const v = el.value;
      if (!opt.multiline && !v.trim() && opt.required !== false) { toast('不能为空'); return; }
      closeSheet();
      opt.onOk(v);
    };
  }, 60);
}

function confirmSheet(title, msg, onOk, okText) {
  openSheet(`<h3>${esc(title)}</h3><p class="hint">${esc(msg)}</p>
    <div class="acts"><button class="btn" data-sact="close">再想想</button>
    <button class="btn danger" id="cfmOk">${esc(okText || '确定')}</button></div>`);
  setTimeout(() => { const b = document.getElementById('cfmOk'); if (b) b.onclick = () => { closeSheet(); onOk(); }; }, 40);
}

/* ============================================================
   聊天
   ============================================================ */
let chatQuote = null;
let chatDraft = '';

function msgMeta(m) {
  if (m.from === 'me') {
    return `<div class="meta"><span>${fmtHM(m.ts)}</span><span class="${m.read ? 'rd' : 'unrd'}">${m.read ? '已读' : '未读'}</span></div>`;
  }
  return `<div class="meta"><span>${fmtHM(m.ts)}</span></div>`;
}

function chatItemsHTML() {
  let out = '', lastDay = '';
  const valid = S.messages.filter(m => !m.deleted);
  if (!valid.length) {
    out += `<div class="empty"><span class="em">◌</span>还没有传讯。<br>写下第一句话，他会从字卡里回你。</div>`;
  }
  valid.forEach(m => {
    const dk = dayKey(m.ts);
    if (dk !== lastDay) {
      lastDay = dk;
      out += `<div class="dayline"><span>${dayLabel(m.ts)}</span></div>`;
    }
    if (m.from === 'sys') {
      out += `<div class="sysline"><span>${esc(m.text)}</span></div>`;
      return;
    }
    if (m.recalled) {
      out += `<div class="sysline"><span>${esc(S.him.name)} 撤回了一条消息</span></div>`;
      return;
    }
    const mine = m.from === 'me';
    const av = mine ? avatarHTML('me', 'av') : avatarHTML('him', 'av');
    const quote = m.quote ? `<span class="quote">${m.quote.from === 'me' ? '我：' : ''}${esc(m.quote.text)}</span>` : '';
    out += `<div class="msg ${mine ? 'mine' : 'them'}">
      ${av}
      <div class="col">
        <div class="bubble" data-msg="${m.id}">${quote}${esc(m.text)}</div>
        ${msgMeta(m)}
      </div>
    </div>`;
  });
  if (Engine.typing) {
    out += `<div class="msg them">${avatarHTML('him', 'av')}<div class="col"><div class="typing"><i></i><i></i><i></i></div></div></div>`;
  }
  return out;
}

function refreshChatList(scroll) {
  const el = document.getElementById('chatScroll');
  if (!el) return;
  const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  el.innerHTML = chatItemsHTML();
  if (scroll || nearBottom) el.scrollTop = el.scrollHeight;
}

function refreshQuoteBar() {
  const bar = document.getElementById('quoteBar');
  if (!bar) return;
  if (!chatQuote) { bar.innerHTML = ''; return; }
  bar.innerHTML = `<div style="display:flex;align-items:center;gap:8px;background:rgba(236,156,157,.14);border-left:2px solid rgba(236,156,157,.9);padding:6px 9px;border-radius:9px;margin-bottom:7px;font-size:11px;color:var(--ink2);">
      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">引用：${esc(chatQuote.text)}</span>
      <button id="quoteX" style="color:var(--ink3);font-size:14px;padding:0 3px;">×</button>
    </div>`;
  const x = document.getElementById('quoteX');
  if (x) x.onclick = () => { chatQuote = null; refreshQuoteBar(); };
}

VIEWS.chat = () => {
  const head = `
    <div class="view-head">
      <button class="back" data-back aria-label="返回">${IcoBack()}</button>
      ${avatarHTML('him', 'chat-avatar')}
      <div class="vt"><h2 id="chatName">${esc(S.him.name)}</h2><p id="chatStatus">${Engine.typing ? '正在输入…' : '另一端 · 在线'}</p></div>
      <button class="vhead-btn" id="chatMenu">···</button>
    </div>`;
  const body = `
    <div class="chat-wrap">
      <div id="chatBg"></div>
      <div class="chat-scroll" id="chatScroll"></div>
    </div>`;
  const foot = `
    <div class="vfoot">
      <div id="quoteBar"></div>
      <div class="composer">
        <div class="box"><input id="chatInput" placeholder="写一句给他…" autocomplete="off" enterkeyhint="send"></div>
        <button class="send" id="chatSend" aria-label="发送">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 3 10.2 13.8"/><path d="M21 3 14.4 21l-3.6-7.6L3 9.6 21 3z"/></svg>
        </button>
      </div>
    </div>`;
  return {
    html: head + body + foot,
    after(host) {
      const sc = document.getElementById('chatScroll');
      sc.innerHTML = chatItemsHTML();
      sc.scrollTop = sc.scrollHeight;
      const bg = document.getElementById('chatBg');
      if (S.ui.chatBg) { bg.style.backgroundImage = `url(${S.ui.chatBg})`; bg.style.opacity = '.45'; }

      const inp = document.getElementById('chatInput');
      inp.value = chatDraft || '';
      const doSend = () => {
        const text = inp.value.trim();
        if (!text) return;
        const quote = chatQuote;
        inp.value = ''; chatDraft = '';
        refreshQuoteBar();
        const ok = Engine.send(text);
        if (!ok) { inp.value = text; return; }
        if (quote) {
          const mine = S.messages.filter(m => m.from === 'me').pop();
          if (mine) { mine.quote = quote; save(); }
        }
        chatQuote = null; refreshQuoteBar();
        setTimeout(() => refreshChatList(true), 40);
      };
      document.getElementById('chatSend').onclick = doSend;
      inp.oninput = () => { chatDraft = inp.value; };
      inp.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); doSend(); } };

      document.getElementById('chatMenu').onclick = () => openSheet(`
        <h3>传讯操作</h3><p class="hint">他能不能说上一句，由字卡库决定。</p>
        <div class="sheet-list">
          <button class="sl-item" data-sact="chat-poke">让他现在说一句</button>
          <button class="sl-item" data-sact="chat-read">把我的消息全部标为已读</button>
          <button class="sl-item" data-sact="chat-clear">清空全部消息</button>
        </div>
        <div class="acts"><button class="btn" data-sact="close">关闭</button></div>`);
    }
  };
};

function IcoBack() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4 7 12l8 8"/></svg>`;
}

/* 消息操作 */
function openMsgSheet(id) {
  const m = S.messages.find(x => x.id === id);
  if (!m || m.from === 'sys' || m.recalled) return;
  const faved = S.myFav.some(f => f.msgId === id);
  openSheet(`
    <h3>这条消息</h3>
    <div class="sheet-list">
      <button class="sl-item" data-sact="msg-quote" data-id="${id}">引用这句话</button>
      ${m.from === 'him'
        ? `<button class="sl-item" data-sact="msg-fav" data-id="${id}">${faved ? '取消收藏' : '收藏他的话'}</button>`
        : `<button class="sl-item" data-sact="msg-fav" data-id="${id}">${faved ? '取消收藏' : '收藏这句话'}</button>`}
      <button class="sl-item" data-sact="msg-copy" data-id="${id}">复制文字</button>
      <button class="sl-item" data-sact="msg-del" data-id="${id}" style="color:#9C4A44;">删除这条</button>
    </div>
    <div class="acts"><button class="btn" data-sact="close">关闭</button></div>`);
}

/* 聊天实时刷新 */
on('msg', () => {
  if (currentView !== 'chat') return;
  S.ui.readAt = Date.now(); save();
  renderHome();
  refreshChatList();
  const st = document.getElementById('chatStatus');
  if (st) st.textContent = Engine.typing ? '正在输入…' : '另一端 · 在线';
});
on('typing', (v) => {
  if (currentView !== 'chat') return;
  refreshChatList();
  const st = document.getElementById('chatStatus');
  if (st) st.textContent = v ? '正在输入…' : '另一端 · 在线';
});
on('ignored', () => {
  refreshChatList();
  const st = document.getElementById('chatStatus');
  if (st) st.textContent = '另一端 · 在线';
  if (currentView === 'chat') toast('这条他看过了，没有回', 1600);
  renderHome();
});
on('read', () => {
  if (currentView === 'chat') refreshChatList();
  renderHome();
});

/* ============================================================
   字卡库
   ============================================================ */
function normalizeText(t) {
  return String(t || '').replace(/\s+/g, ' ').trim();
}
function addCardToGroup(gid, text) {
  const g = groupById(gid);
  if (!g) return 'nogroup';
  const clean = normalizeText(text);
  if (!clean) return 'empty';
  if (g.cards.some(c => normalizeText(c.text) === clean)) return 'dup';
  g.cards.push({ id: uid(), text: clean, ts: Date.now() });
  return 'ok';
}

function parseBatch(text, fallbackGid) {
  let cur = fallbackGid;
  let added = 0, dup = 0, created = 0;
  text.split('\n').forEach(raw => {
    const line = raw.trim();
    if (!line) return;
    const m = line.match(/^【(.{1,20})】$/) || line.match(/^\[(.{1,20})\]$/);
    if (m) {
      const name = m[1].trim();
      let g = S.groups.find(x => x.name === name);
      if (!g) { g = { id: uid(), name, cards: [] }; S.groups.push(g); created++; }
      cur = g.id;
      return;
    }
    if (!cur && S.groups.length) cur = S.groups[0].id;
    if (!cur) { const g = { id: uid(), name: '未分组', cards: [] }; S.groups.push(g); cur = g.id; created++; }
    const r = addCardToGroup(cur, line);
    if (r === 'ok') added++;
    else if (r === 'dup') dup++;
  });
  save();
  return { added, dup, created };
}

function libSearchResults(qstr) {
  const kw = qstr.trim().toLowerCase();
  if (!kw) return null;
  return allCards().filter(c => c.text.toLowerCase().includes(kw));
}

VIEWS.cards = () => {
  const head = `
    <div class="view-head">
      <button class="back" data-back>${IcoBack()}</button>
      <div class="vt"><h2>字卡库</h2><p>${S.groups.length} 个分组 · ${cardCount()} 张字卡</p></div>
      <button class="vhead-btn" id="libAdd">添加</button>
      <button class="vhead-btn" id="libMore">···</button>
    </div>`;
  const body = `
    <div class="vbody">
      <div class="searchbar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>
        <input id="cardSearch" placeholder="搜索所有字卡…" autocomplete="off">
      </div>
      <div id="libBody"></div>
    </div>`;
  const foot = `
    <div class="vfoot">
      <div class="selbar">
        <button class="btn" id="newGroup" style="flex:1;">新建分组</button>
        <button class="btn solid" id="batchAdd" style="flex:1;">批量添加</button>
      </div>
    </div>`;

  const renderBody = () => {
    const el = document.getElementById('libBody');
    const kw = document.getElementById('cardSearch').value;
    const res = libSearchResults(kw);
    if (res) {
      if (!res.length) { el.innerHTML = `<div class="empty"><span class="em">◌</span>没有找到含「${esc(kw)}」的字卡</div>`; return; }
      el.innerHTML = `<div class="sec-title">搜索结果 ${res.length} 张</div>
        <div class="list">${res.map(c => `<div class="ci" data-sact="card-open" data-id="${c.id}" data-gid="${c.groupId}">
          <div class="txt"><div>${esc(c.text)}</div><div class="sub">${esc(c.groupName)}</div></div></div>`).join('')}</div>`;
      return;
    }
    if (!S.groups.length) { el.innerHTML = `<div class="empty"><span class="em">◌</span>还没有分组。<br>先新建一个分组，再往里写字卡。</div>`; return; }
    el.innerHTML = `<div class="sec-title">分组</div>
      <div class="list">${S.groups.map((g, i) => `<button class="group-item" data-gid="${g.id}" data-sact="group-open">
        <span class="gmark ${i % 3 === 2 ? 'alt2' : i % 3 === 1 ? 'alt' : ''}">${esc(g.name.slice(0, 1))}</span>
        <span class="rt" style="flex:1;min-width:0;"><b style="font-size:13.5px;display:block;font-weight:normal;text-align:left;">${esc(g.name)}</b>
        <span style="font-size:10.5px;color:var(--ink3);">${g.cards.length} 张</span></span>
        <span style="color:var(--ink3);font-size:13px;">›</span>
      </button>`).join('')}</div>`;
  };

  return {
    html: head + body + foot,
    after() {
      renderBody();
      document.getElementById('cardSearch').oninput = renderBody;

      document.getElementById('libAdd').onclick = () => {
        const gid = S.groups[0] ? S.groups[0].id : null;
        if (!gid) { toast('先新建一个分组'); return; }
        textSheet({ title: '添加字卡', hint: '会加到第一个分组，也可以在分组里单独添加。', placeholder: '写一句他会说的话…', multiline: true, onOk: v => {
          const r = addCardToGroup(gid, v);
          if (r === 'dup') { toast('这句话已经有了'); return; }
          if (r === 'empty') { toast('写点什么'); return; }
          save(); openView('cards'); toast('已添加');
        }});
      };
      document.getElementById('libMore').onclick = () => openSheet(`
        <h3>字卡库</h3><div class="sheet-list">
          <button class="sl-item" data-sact="lib-dedupe">清理重复字卡</button>
          <button class="sl-item" data-sact="lib-sort">按分组名重新排序</button>
        </div><div class="acts"><button class="btn" data-sact="close">关闭</button></div>`);
      document.getElementById('newGroup').onclick = () => textSheet({ title: '新建分组', placeholder: '比如：晚安 / 撒娇 / 他的口头禅', onOk: v => {
        const name = v.trim(); if (!name) return;
        if (S.groups.some(g => g.name === name)) { toast('这个分组已经存在'); return; }
        S.groups.push({ id: uid(), name, cards: [] }); save(); openView('cards'); toast('分组已建好');
      }});
      document.getElementById('batchAdd').onclick = () => batchSheet(S.groups[0] && S.groups[0].id);
    }
  };
};

function batchSheet(defaultGid) {
  openSheet(`
    <h3>批量添加字卡</h3>
    <p class="hint">一行一张。用【分组名】起一行，下面的字卡就会归到这个分组。<br>
    【晚安】<br>早点睡<br>梦里见</p>
    <textarea id="batchTa" placeholder="【日常】&#10;在。&#10;嗯，我在听。&#10;【晚安】&#10;早点睡，梦里见。"></textarea>
    <div class="acts"><button class="btn" data-sact="close">取消</button>
    <button class="btn solid" id="batchOk">写入字卡库</button></div>`);
  setTimeout(() => {
    const ta = document.getElementById('batchTa');
    ta.focus();
    document.getElementById('batchOk').onclick = () => {
      const txt = ta.value;
      if (!txt.trim()) { toast('还没有内容'); return; }
      const r = parseBatch(txt, defaultGid);
      closeSheet();
      openView('cards');
      toast(`新增 ${r.added} 张${r.dup ? `，跳过 ${r.dup} 张重复` : ''}${r.created ? `，新建 ${r.created} 个分组` : ''}`, 2400);
    };
  }, 60);
}

/* 分组详情 */
let selMode = false;
let selIds = new Set();
let curGid = null;

VIEWS.group = (opts) => {
  const gid = opts.gid || curGid;
  curGid = gid;
  selMode = false; selIds = new Set();
  const g = groupById(gid);
  if (!g) return { html: `<div class="view-head"><button class="back" data-back>${IcoBack()}</button><div class="vt"><h2>分组不存在</h2></div></div><div class="vbody"></div>` };

  let sortDesc = true;

  const head = `
    <div class="view-head">
      <button class="back" data-back>${IcoBack()}</button>
      <div class="vt"><h2>${esc(g.name)}</h2><p id="gCount">${g.cards.length} 张字卡</p></div>
      <button class="vhead-btn" id="gSel">选择</button>
      <button class="vhead-btn" id="gMore">···</button>
    </div>`;
  const body = `
    <div class="vbody">
      <div class="searchbar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>
        <input id="gSearch" placeholder="在这个分组里搜索…">
      </div>
      <div class="chip-row" style="margin-bottom:10px;">
        <button class="chip on" id="sortNew">最新在前</button>
        <button class="chip" id="sortOld">最早在前</button>
      </div>
      <div id="gList"></div>
    </div>`;
  const foot = `
    <div class="vfoot" id="gFoot">
      <div id="gAddRow" class="composer">
        <div class="box"><input id="gAddInput" placeholder="写一句新的字卡…" enterkeyhint="done"></div>
        <button class="send" id="gAddBtn" style="width:42px;height:42px;border-radius:14px;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
        </button>
      </div>
      <div id="gSelBar" class="selbar hidden">
        <button class="btn sm" id="selAll">全选</button>
        <button class="btn sm danger" id="selDel">删除</button>
        <button class="btn sm solid" id="selMove">移动到…</button>
      </div>
    </div>`;

  const renderList = () => {
    const el = document.getElementById('gList');
    if (!el) return;
    const kw = document.getElementById('gSearch').value.trim().toLowerCase();
    let cards = g.cards.slice();
    cards.sort((a, b) => sortDesc ? b.ts - a.ts : a.ts - b.ts);
    if (kw) cards = cards.filter(c => c.text.toLowerCase().includes(kw));
    const cnt = document.getElementById('gCount');
    if (cnt) cnt.textContent = `${g.cards.length} 张字卡`;
    if (!cards.length) { el.innerHTML = `<div class="empty"><span class="em">◌</span>${kw ? '没有匹配的字卡' : '这个分组还空着<br>在下面写第一句'}</div>`; return; }
    el.innerHTML = `<div class="list">${cards.map(c => `
      <div class="ci" data-sact="card-open" data-id="${c.id}" data-gid="${g.id}">
        ${selMode ? `<span class="check ${selIds.has(c.id) ? 'on' : ''}" data-tick="${c.id}">${selIds.has(c.id) ? '✓' : ''}</span>` : ''}
        <div class="txt"><div>${esc(c.text)}</div><div class="sub">${fmtHM(c.ts)}</div></div>
      </div>`).join('')}</div>`;
  };

  return {
    html: head + body + foot,
    after() {
      renderList();
      document.getElementById('gSearch').oninput = renderList;
      document.getElementById('sortNew').onclick = function () { sortDesc = true; this.classList.add('on'); document.getElementById('sortOld').classList.remove('on'); renderList(); };
      document.getElementById('sortOld').onclick = function () { sortDesc = false; this.classList.add('on'); document.getElementById('sortNew').classList.remove('on'); renderList(); };

      const add = () => {
        const inp = document.getElementById('gAddInput');
        const v = inp.value.trim(); if (!v) return;
        const r = addCardToGroup(g.id, v);
        if (r === 'dup') { toast('这句话已经有了'); return; }
        inp.value = ''; save(); renderList(); Sound.tick();
        if (g.cards.length === 1) toast('第一张字卡收好了');
      };
      document.getElementById('gAddBtn').onclick = add;
      document.getElementById('gAddInput').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(); } };

      document.getElementById('gSel').onclick = function () {
        selMode = !selMode;
        this.textContent = selMode ? '取消' : '选择';
        selIds = new Set();
        document.getElementById('gSelBar').classList.toggle('hidden', !selMode);
        document.getElementById('gAddRow').classList.toggle('hidden', selMode);
        renderList();
      };
      document.getElementById('gMore').onclick = () => openSheet(`
        <h3>${esc(g.name)}</h3><div class="sheet-list">
          <button class="sl-item" data-sact="group-rename" data-id="${g.id}">重命名分组</button>
          <button class="sl-item" data-sact="group-moveall" data-id="${g.id}">把整组字卡移到别的分组</button>
          <button class="sl-item" data-sact="group-del" data-id="${g.id}" style="color:#9C4A44;">删除这个分组</button>
        </div><div class="acts"><button class="btn" data-sact="close">关闭</button></div>`);

      document.getElementById('selAll').onclick = () => {
        if (selIds.size === g.cards.length) selIds.clear();
        else g.cards.forEach(c => selIds.add(c.id));
        renderList();
      };
      document.getElementById('selDel').onclick = () => {
        if (!selIds.size) { toast('先勾选字卡'); return; }
        confirmSheet('删除字卡', `将删除 ${selIds.size} 张字卡，无法恢复。`, () => {
          g.cards = g.cards.filter(c => !selIds.has(c.id));
          selIds = new Set(); save(); renderList(); toast('已删除');
        }, '删除');
      };
      document.getElementById('selMove').onclick = () => {
        if (!selIds.size) { toast('先勾选字卡'); return; }
        openMoveSheet(Array.from(selIds), () => { selIds = new Set(); selMode = false; document.getElementById('gSelBar').classList.add('hidden'); document.getElementById('gAddRow').classList.remove('hidden'); document.getElementById('gSel').textContent = '选择'; renderList(); });
      };
    }
  };
};

function openMoveSheet(ids, done) {
  const others = S.groups;
  openSheet(`<h3>移动到分组</h3><p class="hint">共 ${ids.length} 张字卡</p>
    <div class="sheet-list">${others.map(g => `<button class="sl-item" data-sact="do-move" data-id="${g.id}" data-ids="${ids.join(',')}">
      <span class="gmark" style="width:26px;height:26px;border-radius:8px;font-size:11px;">${esc(g.name.slice(0, 1))}</span><span>${esc(g.name)}</span></button>`).join('')}</div>
    <div class="acts"><button class="btn" data-sact="close">取消</button></div>`);
  if (!others.length) toast('还没有别的分组');
}

/* 卡片动作（编辑 / 删除 / 复制 / 移动） */
function openCardSheet(id, gid) {
  const g = groupById(gid); if (!g) return;
  const c = g.cards.find(x => x.id === id); if (!c) return;
  openSheet(`<h3>这张字卡</h3><p class="hint" style="max-height:60px;overflow:hidden;">${esc(c.text)}</p>
    <div class="sheet-list">
      <button class="sl-item" data-sact="card-edit" data-id="${id}" data-gid="${gid}">编辑这句话</button>
      <button class="sl-item" data-sact="card-move" data-id="${id}" data-gid="${gid}">移动到别的分组</button>
      <button class="sl-item" data-sact="card-copy" data-id="${id}" data-gid="${gid}">复制文字</button>
      <button class="sl-item" data-sact="card-del" data-id="${id}" data-gid="${gid}" style="color:#9C4A44;">删除这张</button>
    </div><div class="acts"><button class="btn" data-sact="close">关闭</button></div>`);
}
//（注：内容由AI生成）
