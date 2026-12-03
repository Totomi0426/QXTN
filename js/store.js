/* ============================================================
   传讯小站 · 数据层 / 本地存储 / 工具 / 音效 / 图标
   ============================================================ */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad2 = n => (n < 10 ? '0' : '') + n;

function fmtHM(ts) {
  const d = new Date(ts);
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}
function fmtFull(ts) {
  const d = new Date(ts);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${fmtHM(ts)}`;
}
function dayLabel(ts) {
  const d = new Date(ts), t = new Date();
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (same(d, t)) return '今天';
  const y = new Date(t.getTime() - 86400000);
  if (same(d, y)) return '昨天';
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}
const dayKey = ts => { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

/* ------------------ 默认数据 ------------------ */
function defaultState() {
  const t = Date.now();
  const g1 = uid(), g2 = uid(), g3 = uid(), g4 = uid();
  return {
    v: 1,
    me: { name: '我', avatar: '' },
    him: { name: '秦彻', avatar: '' },
    ui: { wallpaper: '', chatBg: '', icons: {} },
    settings: {
      delayMin: 3, delayMax: 15,
      proactiveOn: true, proactiveMin: 30, proactiveMax: 90,
      notify: true,
      compose: false,
      sound: true, soundPreset: 'chime', volume: 0.7,
      favChance: 10, momentsChance: 30,
    },
    groups: [
      { id: g1, name: '日常', cards: [
        { id: uid(), text: '在。', ts: t },
        { id: uid(), text: '嗯，我在听。', ts: t },
        { id: uid(), text: '想我了？', ts: t },
      ]},
      { id: g2, name: '哄你', cards: [
        { id: uid(), text: '过来，抱一下。', ts: t },
        { id: uid(), text: '别闹，我在。', ts: t },
        { id: uid(), text: '再陪你一会儿。', ts: t },
      ]},
      { id: g3, name: '晚安', cards: [
        { id: uid(), text: '早点睡，梦里见。', ts: t },
        { id: uid(), text: '晚安，我守着这一端。', ts: t },
      ]},
      { id: g4, name: '情话', cards: [
        { id: uid(), text: '你比月亮更近一点。', ts: t },
        { id: uid(), text: '隔着次元，也只听你的。', ts: t },
      ]},
    ],
    messages: [
      { id: uid(), from: 'him', text: '在。这一端，我一直都在。', ts: t - 90000, read: true },
    ],
    myFav: [],
    hisFav: [],
    moments: [
      { id: uid(), owner: 'me', text: '第一封信，写给另一个次元的你。', img: '', ts: t - 3600000, likes: 3 },
      { id: uid(), owner: 'him', text: '她今天很乖。', img: '', ts: t - 7200000, likes: 7 },
    ],
    stats: { totalSent: 0, totalRecv: 0 },
  };
}

let S = defaultState();
const listeners = {};

/* ------------------ IndexedDB 存储 ------------------ */
const Store = (() => {
  let dbp = null;
  const open = () => {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(new Error('no idb'));
      const rq = indexedDB.open('chuanxun-db', 1);
      rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains('kv')) rq.result.createObjectStore('kv'); };
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    });
    return dbp;
  };
  return {
    async get(k) {
      try {
        const db = await open();
        return await new Promise((res, rej) => {
          const tx = db.transaction('kv', 'readonly'), rq = tx.objectStore('kv').get(k);
          rq.onsuccess = () => res(rq.result);
          rq.onerror = () => rej(rq.error);
        });
      } catch (e) {
        try { const raw = localStorage.getItem('cxz_' + k); return raw ? JSON.parse(raw) : null; } catch (_) { return null; }
      }
    },
    async set(k, v) {
      try {
        const db = await open();
        await new Promise((res, rej) => {
          const tx = db.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(v, k);
          tx.oncomplete = res; tx.onerror = () => rej(tx.error);
        });
      } catch (e) {
        try { localStorage.setItem('cxz_' + k, JSON.stringify(v)); } catch (_) {}
      }
    }
  };
})();

let saveTimer = null;
function save(now) {
  if (saveTimer) clearTimeout(saveTimer);
  const run = () => { Store.set('state', S); saveTimer = null; };
  if (now) run(); else saveTimer = setTimeout(run, 260);
}

/* ------------------ 事件 ------------------ */
function emit(t, p) { (listeners[t] || []).forEach(fn => { try { fn(p); } catch (e) {} }); }
function on(t, fn) { (listeners[t] = listeners[t] || []).push(fn); }

/* ------------------ 音效（实时合成，无外部文件） ------------------ */
const Sound = (() => {
  let ctx = null;
  const ac = () => {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  function note(freq, t0, dur, gain, type) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, c.currentTime + t0);
    g.gain.setValueAtTime(0, c.currentTime + t0);
    g.gain.linearRampToValueAtTime(gain, c.currentTime + t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + 0.02);
  }
  function sweep(f1, f2, dur, gain) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f1, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(f2, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur + 0.02);
  }
  function noise(dur, gain, freq) {
    const c = ac(); if (!c) return;
    const n = c.createBufferSource(), buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    n.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1200; f.Q.value = 1.2;
    const g = c.createGain(); g.gain.value = gain;
    n.connect(f); f.connect(g); g.connect(c.destination);
    n.start();
    return n;
  }
  const vol = () => (S.settings.sound ? S.settings.volume : 0);
  return {
    send() {
      const v = vol(); if (!v) return;
      const p = S.settings.soundPreset;
      if (p === 'wood') { noise(0.09, v * 0.3, 900); note(180, 0, 0.1, v * 0.12, 'triangle'); }
      else if (p === 'bubble') sweep(420, 880, 0.14, v * 0.25);
      else if (p === 'bell') { note(784, 0, 0.3, v * 0.18); note(1046, 0.05, 0.35, v * 0.12); }
      else { note(660, 0, 0.18, v * 0.2); note(880, 0.06, 0.2, v * 0.12); }
    },
    receive() {
      const v = vol(); if (!v) return;
      const p = S.settings.soundPreset;
      if (p === 'wood') { noise(0.12, v * 0.28, 1400); note(320, 0.02, 0.16, v * 0.1, 'triangle'); }
      else if (p === 'bubble') { sweep(700, 1200, 0.16, v * 0.24); note(1500, 0.12, 0.1, v * 0.08); }
      else if (p === 'bell') { note(987, 0, 0.35, v * 0.18); note(1318, 0.08, 0.4, v * 0.14); }
      else { note(880, 0, 0.22, v * 0.2); note(1174, 0.09, 0.28, v * 0.15); note(1568, 0.18, 0.3, v * 0.08); }
    },
    tick() { const v = vol(); if (!v) return; noise(0.05, v * 0.12, 2000); },
    preview(p) {
      const old = S.settings.soundPreset; S.settings.soundPreset = p;
      this.receive();
      S.settings.soundPreset = old;
    }
  };
})();

/* ------------------ 图片压缩 ------------------ */
function pickImage(maxSide = 1000) {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return resolve(null);
      const rd = new FileReader();
      rd.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          try { resolve(cv.toDataURL('image/jpeg', 0.82)); } catch (e) { resolve(rd.result); }
        };
        img.onerror = () => resolve(null);
        img.src = rd.result;
      };
      rd.readAsDataURL(f);
    };
    inp.click();
  });
}

/* ------------------ 图标（矢量，无 emoji） ------------------ */
const Ico = {
  chat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="2.6" y="5" width="18.8" height="12.4" rx="5.2" fill="none"/><path d="M8.6 17.2 6.2 21l5.4-3.8"/><circle cx="8.4" cy="11.2" r="1.05" fill="currentColor" stroke="none"/><circle cx="12" cy="11.2" r="1.05" fill="currentColor" stroke="none"/><circle cx="15.6" cy="11.2" r="1.05" fill="currentColor" stroke="none"/></svg>`,
  cards: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="7" y="3.6" width="13.4" height="9.4" rx="2.4" fill="none" opacity=".75"/><rect x="3.8" y="8.4" width="14.6" height="11.2" rx="2.8" fill="none"/><path d="M7 12.4h8.2M7 15.6h5.4" stroke-width="1.4"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.2c-.6 0-6.9-4.4-6.9-9.2A4.5 4.5 0 0 1 12 7.7a4.5 4.5 0 0 1 6.9 3.3c0 4.8-6.3 9.2-6.9 9.2z"/></svg>`,
  moments: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="2.8" y="5.4" width="18.4" height="14" rx="4.2"/><circle cx="12" cy="12.4" r="3.5"/><circle cx="17.6" cy="8.4" r=".9" fill="currentColor"/></svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="8.2" r="3.7"/><path d="M4.8 20.4c.7-4.2 3.7-6.4 7.2-6.4s6.5 2.2 7.2 6.4"/></svg>`,
  gear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9.5" cy="7" r="1.9" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.9" fill="currentColor" stroke="none"/><circle cx="11" cy="17" r="1.9" fill="currentColor" stroke="none"/></svg>`,
};

const APPS = [
  { id: 'chat', name: '传讯', icon: 'chat', fg: '#5C3A32',
    bg: 'linear-gradient(150deg,rgba(250,205,199,.92) 0%,rgba(236,156,157,.66) 52%,rgba(219,142,139,.52) 100%)' },
  { id: 'cards', name: '字卡库', icon: 'cards', fg: '#FFF8F0',
    bg: 'linear-gradient(150deg,rgba(202,158,127,.86) 0%,rgba(170,127,102,.68) 52%,rgba(139,98,67,.6) 100%)' },
  { id: 'moments', name: '朋友圈', icon: 'moments', fg: '#6B4636',
    bg: 'linear-gradient(150deg,rgba(253,236,232,.95) 0%,rgba(242,206,202,.78) 52%,rgba(234,178,174,.6) 100%)' },
  { id: 'fav', name: '他的收藏', icon: 'heart', fg: '#66443A',
    bg: 'linear-gradient(150deg,rgba(248,198,195,.9) 0%,rgba(236,156,157,.66) 52%,rgba(178,132,111,.55) 100%)' },
  { id: 'profile', name: '我的', icon: 'user', fg: '#FFF8F0',
    bg: 'linear-gradient(150deg,rgba(154,116,82,.86) 0%,rgba(127,88,54,.74) 52%,rgba(78,55,40,.68) 100%)' },
  { id: 'settings', name: '设置', icon: 'gear', fg: '#FFF8F0',
    bg: 'linear-gradient(150deg,rgba(190,148,115,.84) 0%,rgba(154,114,83,.72) 52%,rgba(91,65,48,.66) 100%)' },
];

function appIconHTML(app, size) {
  const custom = S.ui.icons[app.id];
  const inner = custom ? `<img src="${custom}" alt="">` : Ico[app.icon];
  return `<span class="app-icon${custom ? ' has-img' : ''}" style="background:${app.bg};color:${app.fg}${size ? ';width:' + size + 'px;height:' + size + 'px;border-radius:' + Math.round(size * 0.3) + 'px' : ''}">${inner}</span>`;
}

/* ------------------ 数据导入导出 ------------------ */
function exportData() {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `传讯小站-备份-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function importData() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const obj = JSON.parse(rd.result);
        if (!obj || !Array.isArray(obj.groups) || !Array.isArray(obj.messages)) throw 0;
        S = Object.assign(defaultState(), obj);
        S.ui = Object.assign({ wallpaper: '', chatBg: '', icons: {} }, obj.ui || {});
        S.settings = Object.assign(defaultState().settings, obj.settings || {});
        save(true); emit('refresh');
        toast('备份已导入');
      } catch (e) { toast('文件格式不对，导入失败'); }
    };
    rd.readAsText(f);
  };
  inp.click();
}

/* ------------------ 提示条 ------------------ */
let toastTimer = null;
function toast(msg, ms = 1900) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

/* ------------------ 初始化读取 ------------------ */
async function loadState() {
  const saved = await Store.get('state');
  if (saved && Array.isArray(saved.groups)) {
    S = Object.assign(defaultState(), saved);
    S.ui = Object.assign({ wallpaper: '', chatBg: '', icons: {} }, saved.ui || {});
    S.settings = Object.assign(defaultState().settings, saved.settings || {});
    S.me = Object.assign({ name: '我', avatar: '' }, saved.me || {});
    S.him = Object.assign({ name: '秦彻', avatar: '' }, saved.him || {});
    S.stats = Object.assign({ totalSent: 0, totalRecv: 0 }, saved.stats || {});
  }
  emit('loaded');
}

/* 全员卡片扁平化 */
function allCards() {
  const out = [];
  S.groups.forEach(g => g.cards.forEach(c => out.push({ ...c, groupId: g.id, groupName: g.name })));
  return out;
}
function groupById(id) { return S.groups.find(g => g.id === id); }
function cardCount() { return allCards().length; }
//（注：内容由AI生成）
