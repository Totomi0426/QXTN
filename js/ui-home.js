/* ============================================================
   传讯小站 · 桌面 / 视图容器 / 浮层
   ============================================================ */
const hostEl = () => document.getElementById('viewHost');
let currentView = null;
let viewClosingTimer = null;

/* ---------- 桌面 ---------- */
function unreadCount() {
  const since = S.ui.readAt || 0;
  return S.messages.filter(m => m.from === 'him' && !m.recalled && m.ts > since).length;
}

function avatarHTML(who, cls) {
  const p = who === 'me' ? S.me : S.him;
  if (p.avatar) return `<div class="${cls}"><img src="${p.avatar}" alt=""></div>`;
  return `<div class="${cls}">${esc((p.name || '?').slice(0, 1))}</div>`;
}

function renderHome() {
  const grid = document.getElementById('appGrid');
  const un = unreadCount();
  grid.innerHTML = APPS.map(a => {
    const badge = (a.id === 'chat' && un) ? `<span class="badge">${un > 99 ? '99+' : un}</span>` : '';
    return `<button class="app" data-open="${a.id}" aria-label="${a.name}">
      ${appIconHTML(a)}${badge}
      <span class="app-name">${a.name}</span>
    </button>`;
  }).join('');

  document.getElementById('homeBg').style.backgroundImage = S.ui.wallpaper ? `url(${S.ui.wallpaper})` : '';
  const st = document.getElementById('homeStatus');
  st.textContent = un ? `他有 ${un} 条话，等你打开` : '他在另一端，等你写字';

  // 今日字句小组件
  const cards = allCards();
  const hw = document.getElementById('homeWidget');
  if (hw) {
    const d = new Date();
    document.getElementById('hwDate').textContent = `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
    const txt = document.getElementById('hwText');
    if (!cards.length) {
      txt.textContent = '字卡库还空着，先写第一句吧。';
    } else {
      const seed = d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate();
      txt.textContent = '「' + cards[seed % cards.length].text + '」';
    }
    document.getElementById('hwSub').textContent = cards.length ? `字卡 ${cards.length} 张 · 传讯 ${S.messages.filter(m => m.from !== 'sys').length} 条` : '还没有字卡';
    document.getElementById('hwCount').textContent = `${S.groups.length} 个分组`;
  }

  const dav = document.getElementById('dockAv');
  dav.innerHTML = S.him.avatar ? `<img src="${S.him.avatar}" alt="">` : esc((S.him.name || '秦').slice(0, 1));
  document.getElementById('dockName').textContent = S.him.name;
  document.getElementById('dockSub').textContent = un ? '刚传来新的字卡' : '随时会回你';
  updateClock();
}

function updateClock() {
  const d = new Date();
  const el = document.getElementById('sbClock');
  if (el) el.textContent = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

/* ---------- 视图 ---------- */
function openView(id, opts) {
  if (viewClosingTimer) { clearTimeout(viewClosingTimer); viewClosingTimer = null; }
  const def = window.VIEWS && window.VIEWS[id] ? window.VIEWS[id](opts || {}) : null;
  if (!def) return;
  const host = hostEl();
  host.innerHTML = def.html;
  host.dataset.view = id;
  currentView = id;
  host.classList.add('open');
  if (def.after) requestAnimationFrame(() => def.after(host));
  if (id === 'chat') {
    S.ui.readAt = Date.now(); save();
    renderHome();
  }
}

function closeView() {
  if (currentView === 'group') {
    currentView = null;
    openView('cards');
    return;
  }
  const host = hostEl();
  host.classList.remove('open');
  currentView = null;
  viewClosingTimer = setTimeout(() => { if (!host.classList.contains('open')) host.innerHTML = ''; }, 340);
  renderHome();
}

function refreshView() {
  if (currentView) openView(currentView);
}

/* ---------- 浮层 ---------- */
function openSheet(html) {
  const mask = document.getElementById('sheetMask');
  document.getElementById('sheet').innerHTML = `<div class="sheet-handle"></div>` + html;
  mask.classList.add('show');
}
function closeSheet() {
  document.getElementById('sheetMask').classList.remove('show');
}
function openModal(html, cls) {
  const mask = document.getElementById('modalMask');
  const box = document.getElementById('modal');
  box.className = 'modal' + (cls ? ' ' + cls : '');
  box.innerHTML = html;
  mask.classList.add('show');
}
function closeModal() {
  document.getElementById('modalMask').classList.remove('show');
}

document.addEventListener('click', (e) => {
  const mask = e.target.closest('#sheetMask, #modalMask');
  if (mask && e.target === mask) {
    if (mask.id === 'sheetMask') closeSheet(); else closeModal();
  }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeSheet(); closeModal(); } });

/* ---------- 全局事件 ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-open]');
  if (t) { e.preventDefault(); openView(t.dataset.open); }
  const b = e.target.closest('[data-back]');
  if (b) { e.preventDefault(); closeView(); }
});

on('refresh', () => { renderHome(); if (currentView) refreshView(); });
on('msg', () => { renderHome(); });
on('read', () => { renderHome(); });
on('fav', () => { renderHome(); });
on('moments', () => { renderHome(); });
//（注：内容由AI生成）
