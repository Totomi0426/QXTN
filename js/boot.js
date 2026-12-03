/* ============================================================
   传讯小站 · 启动 / 行为分发 / PWA
   ============================================================ */
const isStandalone = () =>
  (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
  window.navigator.standalone === true ||
  (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches);

const ACTIONS = {
  close: () => closeSheet(),
  'close-modal': () => closeModal(),

  /* ---- 聊天 ---- */
  'chat-poke': () => { closeSheet(); Engine.poke(); },
  'chat-read': () => {
    closeSheet();
    S.messages.forEach(m => { if (m.from === 'me') m.read = true; });
    save(); refreshChatList();
    toast('都标成已读了');
  },
  'chat-clear': () => {
    closeSheet();
    confirmSheet('清空全部消息', '聊天记录会全部消失，字卡和收藏不受影响。', () => {
      S.messages = []; S.ui.readAt = Date.now(); save();
      if (currentView === 'chat') refreshChatList();
      renderHome(); toast('聊天清空了');
    }, '清空');
  },
  'msg-quote': (d) => {
    const m = S.messages.find(x => x.id === d.id); if (!m) return;
    closeSheet();
    chatQuote = { id: m.id, text: m.text, from: m.from };
    refreshQuoteBar();
    const inp = document.getElementById('chatInput');
    if (inp) inp.focus();
  },
  'msg-fav': (d) => {
    const m = S.messages.find(x => x.id === d.id); if (!m) return;
    const idx = S.myFav.findIndex(f => f.msgId === m.id);
    if (idx >= 0) { S.myFav.splice(idx, 1); toast('已取消收藏'); }
    else { S.myFav.unshift({ id: uid(), msgId: m.id, text: m.text, ts: Date.now() }); toast('已收进「我的收藏」'); }
    save(); closeSheet();
  },
  'msg-copy': (d) => {
    const m = S.messages.find(x => x.id === d.id); if (!m) return;
    if (navigator.clipboard) navigator.clipboard.writeText(m.text).then(() => toast('已复制'), () => toast('复制失败'));
    else toast('当前环境不支持复制');
    closeSheet();
  },
  'msg-del': (d) => {
    closeSheet();
    const m = S.messages.find(x => x.id === d.id); if (!m) return;
    confirmSheet('删除这条消息', '只从这一端删除，无法恢复。', () => {
      S.messages = S.messages.filter(x => x.id !== d.id);
      save(); if (currentView === 'chat') refreshChatList(); renderHome(); toast('已删除');
    }, '删除');
  },

  /* ---- 字卡库 ---- */
  'group-open': (d) => openView('group', { gid: d.gid }),
  'card-open': (d) => openCardSheet(d.id, d.gid),
  'lib-dedupe': () => {
    let removed = 0;
    S.groups.forEach(g => {
      const seen = new Set();
      g.cards = g.cards.filter(c => {
        const k = normalizeText(c.text);
        if (seen.has(k)) { removed++; return false; }
        seen.add(k); return true;
      });
    });
    save(); closeSheet(); openView('cards');
    toast(removed ? `清理了 ${removed} 张重复字卡` : '没有重复的字卡');
  },
  'lib-sort': () => {
    S.groups.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));
    save(); closeSheet(); openView('cards');
  },
  'group-rename': (d) => {
    const g = groupById(d.id); if (!g) return;
    closeSheet();
    textSheet({ title: '重命名分组', value: g.name, onOk: v => {
      const n = v.trim(); if (!n) return;
      g.name = n; save(); openView('group', { gid: g.id });
    }});
  },
  'group-moveall': (d) => {
    const g = groupById(d.id); if (!g) return;
    closeSheet();
    openMoveSheet(g.cards.map(c => c.id), () => openView('group', { gid: g.id }));
  },
  'group-del': (d) => {
    const g = groupById(d.id); if (!g) return;
    closeSheet();
    confirmSheet('删除分组', `「${g.name}」里的 ${g.cards.length} 张字卡会一起消失。`, () => {
      S.groups = S.groups.filter(x => x.id !== g.id);
      save(); openView('cards'); toast('分组已删除');
    }, '删除');
  },
  'do-move': (d) => {
    const ids = (d.ids || '').split(',').filter(Boolean);
    const target = groupById(d.id); if (!target) return;
    let moved = 0;
    S.groups.forEach(g => {
      if (g.id === target.id) return;
      const keep = [];
      g.cards.forEach(c => {
        if (ids.includes(c.id)) {
          if (!target.cards.some(x => normalizeText(x.text) === normalizeText(c.text))) { target.cards.push(c); moved++; }
        } else keep.push(c);
      });
      g.cards = keep;
    });
    save(); closeSheet();
    toast(moved ? `移动了 ${moved} 张字卡` : '没有可移动的字卡');
    if (currentView === 'group') openView('group', { gid: curGid });
    else openView('cards');
  },
  'card-edit': (d) => {
    const g = groupById(d.gid); if (!g) return;
    const c = g.cards.find(x => x.id === d.id); if (!c) return;
    closeSheet();
    textSheet({ title: '编辑字卡', value: c.text, multiline: true, onOk: v => {
      const n = normalizeText(v); if (!n) return;
      c.text = n; save(); if (currentView === 'group') openView('group', { gid: g.id });
    }});
  },
  'card-move': (d) => { closeSheet(); openMoveSheet([d.id], () => { if (currentView === 'group') openView('group', { gid: curGid }); }); },
  'card-copy': (d) => {
    const g = groupById(d.gid); const c = g && g.cards.find(x => x.id === d.id); if (!c) return;
    if (navigator.clipboard) navigator.clipboard.writeText(c.text).then(() => toast('已复制'));
    closeSheet();
  },
  'card-del': (d) => {
    const g = groupById(d.gid); if (!g) return;
    closeSheet();
    const c = g.cards.find(x => x.id === d.id);
    confirmSheet('删除字卡', `「${c ? c.text : ''}」会被删除。`, () => {
      g.cards = g.cards.filter(x => x.id !== d.id);
      save(); openView('group', { gid: g.id }); toast('已删除');
    }, '删除');
  },

  /* ---- 收藏 ---- */
  'fav-tab': (d) => { favTab = d.id; openView('fav'); },
  'fav-del': (d) => {
    const arr = d.tab === 'his' ? S.hisFav : S.myFav;
    const i = arr.findIndex(x => x.id === d.id);
    if (i >= 0) { arr.splice(i, 1); save(); openView('fav'); toast('已移出收藏'); }
  },

  /* ---- 朋友圈 ---- */
  'mo-tab': (d) => { moOwner = d.id; openView('moments'); },
  'mo-open': (d) => openMomentDetail(d.id),
  'mo-edit': (d) => {
    const m = S.moments.find(x => x.id === d.id); if (!m) return;
    closeModal();
    textSheet({ title: '编辑文案', value: m.text, multiline: true, required: false, onOk: v => {
      m.text = v.trim(); save(); openView('moments');
    }});
  },
  'mo-img': async (d) => {
    const m = S.moments.find(x => x.id === d.id); if (!m) return;
    const img = await pickImage(900);
    if (!img) return;
    m.img = img; save(); closeModal(); openView('moments'); toast('图片已更换');
  },
  'mo-del': (d) => {
    closeModal();
    confirmSheet('删除动态', '这条朋友圈会消失，无法恢复。', () => {
      S.moments = S.moments.filter(x => x.id !== d.id);
      save(); openView('moments'); toast('已删除');
    }, '删除');
  },

  /* ---- 我的 ---- */
  'pf-avatar': (d) => setAvatar(d.who),
  'pf-name': (d) => {
    const who = d.who; const p = who === 'me' ? S.me : S.him;
    textSheet({ title: who === 'me' ? '我的名字' : '他的名字', value: p.name, onOk: v => {
      const n = v.trim(); if (!n) return;
      p.name = n; save(); openView('profile'); renderHome();
    }});
  },
  'bg-pick': (d) => setBg(d.id),
  'bg-reset': (d) => { S.ui[d.id] = ''; save(); openView('profile'); renderHome(); toast('已还原'); },
  'icon-pick': (d) => setIcon(d.id),
  'icon-reset': (d) => { delete S.ui.icons[d.id]; save(); openView('profile'); renderHome(); toast('已还原图标'); },

  /* ---- 设置 ---- */
  't-proactive': (d, el) => {
    S.settings.proactiveOn = !S.settings.proactiveOn; save();
    if (el) el.classList.toggle('on', S.settings.proactiveOn);
    Engine.restartProactive();
    toast(S.settings.proactiveOn ? '他会主动找你了' : '主动消息已关闭');
  },
  't-compose': (d, el) => { S.settings.compose = !S.settings.compose; save(); if (el) el.classList.toggle('on', S.settings.compose); },
  't-sound': (d, el) => {
    S.settings.sound = !S.settings.sound; save();
    if (el) el.classList.toggle('on', S.settings.sound);
    if (S.settings.sound) Sound.preview(S.settings.soundPreset);
  },
  't-notify': (d, el) => {
    S.settings.notify = !S.settings.notify; save();
    if (el) el.classList.toggle('on', S.settings.notify);
    if (S.settings.notify && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  },
  's-preset': (d, el) => {
    S.settings.soundPreset = d.id; save(); Sound.preview(d.id);
    if (el && el.parentElement) Array.from(el.parentElement.children).forEach(c => c.classList.toggle('on', c === el));
  },
  's-perm': () => {
    if (!('Notification' in window)) { toast('这个浏览器不支持通知'); return; }
    Notification.requestPermission().then(() => { openView('settings'); toast(Notification.permission === 'granted' ? '通知已开启' : '没有拿到通知权限'); });
  },
  's-testnotify': async () => {
    if (!('Notification' in window)) { toast('这个浏览器不支持通知'); return; }
    let perm = Notification.permission;
    if (perm === 'default') perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('需要先允许通知权限'); return; }
    fireNotify('传讯小站', `${S.him.name}：我在这一端。`);
    toast('已发出测试通知');
  },
  's-export': () => { closeSheet(); exportData(); toast('正在导出'); },
  's-import': () => { closeSheet(); importData(); },
  's-clearchat': () => {
    confirmSheet('清空聊天', '只清空消息，字卡、收藏、朋友圈都保留。', () => {
      S.messages = []; S.ui.readAt = Date.now(); save(); renderHome(); openView('settings'); toast('聊天已清空');
    }, '清空');
  },
  's-reset': () => {
    confirmSheet('重置全部数据', '字卡、消息、朋友圈、收藏、设置都会回到初始状态。', () => {
      S = defaultState(); save(true);
      Engine.restartProactive(); renderHome(); openView('settings'); toast('已回到最初的样子');
    }, '全部重置');
  },
  's-install': () => {
    if (window.__deferredInstall) {
      window.__deferredInstall.prompt();
      window.__deferredInstall.userChoice.then(() => { window.__deferredInstall = null; });
      return;
    }
    openSheet(`<h3>装到手机桌面</h3>
      <p class="hint" style="text-align:left;">装好后从桌面图标打开，就是全屏，没有地址栏和搜索栏。</p>
      <div class="sheet-list">
        <div class="sl-item" style="display:block;">
          <b style="font-weight:normal;">安卓 · Edge</b>
          <div style="font-size:11.5px;color:var(--ink3);line-height:1.8;margin-top:4px;">打开本页 → 右上角「···」→ 选「添加到手机」或「安装此应用」→ 确认。图标会出现在桌面。</div>
        </div>
        <div class="sl-item" style="display:block;">
          <b style="font-weight:normal;">iPhone · Safari</b>
          <div style="font-size:11.5px;color:var(--ink3);line-height:1.8;margin-top:4px;">点底部「分享」→「添加到主屏幕」→ 添加。</div>
        </div>
        <div class="sl-item" style="display:block;">
          <b style="font-weight:normal;">小提示</b>
          <div style="font-size:11.5px;color:var(--ink3);line-height:1.8;margin-top:4px;">必须用 https 打开（GitHub Pages 自带），否则浏览器不认这个应用。装好后数据仍存在手机浏览器里。</div>
        </div>
      </div>
      <div class="acts"><button class="btn" data-sact="close">知道了</button></div>`);
  },
  's-poke': () => { closeSheet(); Engine.poke(); }
};

document.addEventListener('click', (e) => {
  const bubble = e.target.closest('[data-msg]');
  if (bubble) { openMsgSheet(bubble.dataset.msg); }
  const el = e.target.closest('[data-sact]');
  if (!el) return;
  const act = el.dataset.sact;
  if (ACTIONS[act]) {
    e.preventDefault();
    e.stopPropagation();
    ACTIONS[act](el.dataset, el);
  }
});

/* ---------- 通知 ---------- */
function fireNotify(title, body) {
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then(reg => reg.showNotification(title, {
          body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'cxz-test'
        }));
      } else {
        new Notification(title, { body, icon: 'icons/icon-192.png' });
      }
    } catch (e) {}
  }
}

/* ---------- 启动 ---------- */
(async function boot() {
  await loadState();

  if (!S.ui.readAt) { S.ui.readAt = Date.now(); save(); }
  renderHome();
  Engine.armProactive();
  setInterval(updateClock, 15000);
  updateClock();

  on('typing', () => renderHome());
  on('batch-end', () => renderHome());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { renderHome(); }
  });

  // PWA：自动更新，不用手动改版本号
  if ('serviceWorker' in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    // 新版本接管后自动刷新一次（仅当本次打开时已有旧版在控制）
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then((reg) => {
        reg.update().catch(() => {});
        // 每 30 分钟检查一次新版本；回到前台时也检查
        setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) reg.update().catch(() => {});
        });
      }).catch(() => {});
    });
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.__deferredInstall = e;
  });

  // 第一次打开时的引导
  window.addEventListener('pagehide', () => save(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });

  const tipKey = 'cxz_tip_v1';
  try {
    if (!isStandalone() && !localStorage.getItem(tipKey)) {
      localStorage.setItem(tipKey, '1');
      setTimeout(() => toast('点「设置 · 装到手机桌面」，可全屏使用', 4200), 1600);
    }
  } catch (e) {}
})();
//（注：内容由AI生成）
