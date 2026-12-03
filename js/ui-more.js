/* ============================================================
   传讯小站 · 他的收藏 / 朋友圈 / 我的 / 设置
   ============================================================ */
let favTab = 'his';
let moOwner = 'me';
let tmpMomentImg = '';

/* ============================================================
   收藏
   ============================================================ */
VIEWS.fav = () => {
  const head = `
    <div class="view-head">
      <button class="back" data-back>${IcoBack()}</button>
      <div class="vt"><h2>收藏</h2><p>${favTab === 'his' ? '他从你的话里留下的' : '你自己收好的句子'}</p></div>
    </div>`;
  const tabs = `
    <div class="chip-row" style="margin-bottom:12px;">
      <button class="chip ${favTab === 'his' ? 'on' : ''}" data-sact="fav-tab" data-id="his">他的收藏 · ${S.hisFav.length}</button>
      <button class="chip ${favTab === 'mine' ? 'on' : ''}" data-sact="fav-tab" data-id="mine">我的收藏 · ${S.myFav.length}</button>
    </div>`;
  const list = favTab === 'his' ? S.hisFav : S.myFav;
  const body = `<div class="vbody">${tabs}${list.length
    ? `<div class="list">${list.map(f => `<div class="ci">
        <div class="txt"><div>${esc(f.text)}</div>
        <div class="sub">${favTab === 'his' ? S.him.name + ' 收藏' : '我收藏'} · ${fmtFull(f.ts)}</div></div>
        <button style="color:var(--ink3);font-size:12px;padding:2px 4px;" data-sact="fav-del" data-id="${f.id}" data-tab="${favTab}">删除</button>
      </div>`).join('')}</div>`
    : `<div class="empty"><span class="em">◌</span>${favTab === 'his' ? `他还没有收藏过你的话。<br>多发几句，他偶尔会偷偷收起来。` : '你还没有收藏任何句子。<br>在传讯里点一句话就能收藏。'}</div>`}</div>`;
  return {
    html: head + body,
    after() { }
  };
};

/* ============================================================
   朋友圈
   ============================================================ */
VIEWS.moments = () => {
  const posts = S.moments.filter(m => m.owner === moOwner).sort((a, b) => b.ts - a.ts);
  const total = S.moments.filter(m => m.owner === moOwner).length;
  const p = moOwner === 'me' ? S.me : S.him;
  const head = `
    <div class="view-head">
      <button class="back" data-back>${IcoBack()}</button>
      <div class="vt"><h2>朋友圈</h2><p>${esc(p.name)} 的次元账号</p></div>
      <button class="vhead-btn" id="moAdd">发布</button>
    </div>`;
  const body = `
    <div class="vbody">
      <div class="chip-row" style="margin-bottom:10px;">
        <button class="chip ${moOwner === 'me' ? 'on' : ''}" data-sact="mo-tab" data-id="me">我的</button>
        <button class="chip ${moOwner === 'him' ? 'on' : ''}" data-sact="mo-tab" data-id="him">他的</button>
      </div>
      <div class="ins-head">
        ${avatarHTML(moOwner, 'ins-av')}
        <div class="ins-info">
          <h3>${esc(p.name)}</h3>
          <p>${moOwner === 'me' ? '这一端的我' : '另一端的他'} · 跨次元频道</p>
          <div class="ins-stats">
            <span><b>${posts.length}</b> 条动态</span>
            <span><b>${S.myFav.length}</b> 句收藏</span>
            <span><b>${S.messages.filter(m => m.from === (moOwner === 'me' ? 'me' : 'him')).length}</b> 条传讯</span>
          </div>
        </div>
      </div>
      <div class="mo-grid">
        ${posts.length ? posts.map(m => `<div class="mo-cell ${m.img ? 'hasimg' : ''}" data-sact="mo-open" data-id="${m.id}">
          ${m.img ? `<img src="${m.img}" alt="">` : ''}
          <div class="cap">${esc(m.text || '')}</div>
        </div>`).join('') : `<div class="mo-cell" style="grid-column:span 3;aspect-ratio:3/2;"><div class="cap">还没有动态<br><span style="font-size:10px;opacity:.7;">点右上角发布一条</span></div></div>`}
      </div>
      <div class="mo-foot"><span>共 ${total} 条</span><span>${moOwner === 'him' ? `他发朋友圈的概率：${S.settings.momentsChance}%` : '记录这一端'}</span></div>
    </div>`;
  return {
    html: head + body,
    after() {
      document.getElementById('moAdd').onclick = () => openMomentSheet(moOwner);
    }
  };
};

function openMomentSheet(owner) {
  tmpMomentImg = '';
  const rebuild = () => {
    openSheet(`
      <h3>发布动态 · ${esc(owner === 'me' ? S.me.name : S.him.name)}</h3>
      <p class="hint">可以写一句话，也可以从字卡库随机抽一张。</p>
      <textarea id="moText" placeholder="此刻想说的话…"></textarea>
      ${tmpMomentImg ? `<img src="${tmpMomentImg}" style="width:100%;max-height:150px;object-fit:cover;border-radius:12px;margin-top:10px;">` : ''}
      <div class="chip-row" style="margin-top:10px;">
        <button class="chip" id="moPick">上传照片</button>
        <button class="chip" id="moRand">从字卡库抽一句</button>
      </div>
      <div class="acts"><button class="btn" data-sact="close">取消</button><button class="btn solid" id="moOk">发布</button></div>`);
    setTimeout(() => {
      const ta = document.getElementById('moText');
      if (!ta) return;
      document.getElementById('moPick').onclick = async () => {
        const img = await pickImage(900);
        if (img) { tmpMomentImg = img; const keep = ta.value; rebuild(); setTimeout(() => { const t2 = document.getElementById('moText'); if (t2) t2.value = keep; }, 50); }
      };
      document.getElementById('moRand').onclick = () => {
        const pool = allCards();
        if (!pool.length) { toast('字卡库是空的'); return; }
        ta.value = pool[randInt(0, pool.length - 1)].text;
      };
      document.getElementById('moOk').onclick = () => {
        const txt = ta.value.trim();
        if (!txt && !tmpMomentImg) { toast('写点什么，或者放张图'); return; }
        makeMoment(owner, txt, tmpMomentImg);
        closeSheet();
        if (currentView === 'moments') openView('moments');
        renderHome();
      };
    }, 60);
  };
  rebuild();
}

function openMomentDetail(id) {
  const m = S.moments.find(x => x.id === id); if (!m) return;
  const p = m.owner === 'me' ? S.me : S.him;
  openModal(`
    <h3>${esc(p.name)}</h3>
    ${m.img ? `<img src="${m.img}" alt="">` : ''}
    <div class="cap">${esc(m.text)}</div>
    <div class="meta2"><span>${fmtFull(m.ts)}</span><span>${m.likes} 次喜欢</span></div>
    <div class="acts" style="display:flex;gap:8px;margin-top:14px;">
      <button class="btn sm" data-sact="mo-edit" data-id="${m.id}">编辑</button>
      <button class="btn sm" data-sact="mo-img" data-id="${m.id}">换图</button>
      <button class="btn sm danger" data-sact="mo-del" data-id="${m.id}">删除</button>
      <button class="btn sm solid" data-sact="close-modal">关闭</button>
    </div>`);
}

/* ============================================================
   我的
   ============================================================ */
VIEWS.profile = () => {
  const head = `
    <div class="view-head">
      <button class="back" data-back>${IcoBack()}</button>
      <div class="vt"><h2>我的</h2><p>身份 · 头像 · 背景 · 图标</p></div>
    </div>`;
  const body = `
    <div class="vbody">
      <div class="pf-hero">
        <div class="pf-av" data-sact="pf-avatar" data-who="me">
          ${S.me.avatar ? `<img src="${S.me.avatar}" alt="">` : esc((S.me.name || '我').slice(0, 1))}
          <span class="edit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20h4l10-10a2.5 2.5 0 0 0-3.5-3.5L4 16v4z"/></svg></span>
        </div>
        <div class="pf-name">${esc(S.me.name)}</div>
        <div class="pf-sub">这一端的你 · 点右上角头像可以换图</div>
      </div>

      <div class="sec-title">我们</div>
      <div class="card">
        <div class="row"><div class="rt"><b>我的名字</b><span>显示在聊天气泡旁</span></div>
          <button class="btn sm" data-sact="pf-name" data-who="me">${esc(S.me.name)}</button></div>
        <div class="row"><div class="rt"><b>他的名字</b><span>他说的话都属于这个名字</span></div>
          <button class="btn sm" data-sact="pf-name" data-who="him">${esc(S.him.name)}</button></div>
        <div class="row"><div class="rt"><b>他的头像</b><span>也可以上传一张照片</span></div>
          <button class="btn sm" data-sact="pf-avatar" data-who="him">更换</button></div>
      </div>

      <div class="sec-title">背景</div>
      <div class="card">
        <div class="row"><div class="rt"><b>桌面壁纸</b><span>${S.ui.wallpaper ? '已设置自定义壁纸' : '默认是五种主色的柔和渐变'}</span></div>
          <button class="btn sm" data-sact="bg-pick" data-id="wallpaper">上传</button>
          ${S.ui.wallpaper ? `<button class="btn sm ghost" data-sact="bg-reset" data-id="wallpaper">重置</button>` : ''}</div>
        <div class="row"><div class="rt"><b>聊天背景</b><span>${S.ui.chatBg ? '已设置自定义背景' : '默认暖纸色'}</span></div>
          <button class="btn sm" data-sact="bg-pick" data-id="chatBg">上传</button>
          ${S.ui.chatBg ? `<button class="btn sm ghost" data-sact="bg-reset" data-id="chatBg">重置</button>` : ''}</div>
      </div>

      <div class="sec-title">桌面图标</div>
      <div class="card icon-edit-list">
        ${APPS.map(a => `<div class="ie">
          <span class="prev" style="background:${a.bg};color:${a.fg}">${S.ui.icons[a.id] ? `<img src="${S.ui.icons[a.id]}" alt="">` : Ico[a.icon]}</span>
          <span style="flex:1;font-size:13px;">${a.name}</span>
          <button class="btn sm" data-sact="icon-pick" data-id="${a.id}">上传</button>
          ${S.ui.icons[a.id] ? `<button class="btn sm ghost" data-sact="icon-reset" data-id="${a.id}">还原</button>` : ''}
        </div>`).join('')}
      </div>
      <div style="font-size:10.5px;color:var(--ink3);padding:8px 4px;line-height:1.7;">图标建议用正方形的图片，会自动裁成圆角。不上传就使用内置的矢量图标。</div>
    </div>`;
  return { html: head + body, after() { } };
};

/* ============================================================
   设置
   ============================================================ */
VIEWS.settings = () => {
  const s = S.settings;
  const head = `
    <div class="view-head">
      <button class="back" data-back>${IcoBack()}</button>
      <div class="vt"><h2>设置</h2><p>节奏 · 概率 · 声音 · 通知</p></div>
    </div>`;
  const body = `
    <div class="vbody">
      <div class="sec-title">回复节奏</div>
      <div class="card">
        <div class="set-row">
          <div class="st"><b>回复延迟</b><span>他在这段时间里随机挑一个时刻回你</span></div>
          <input class="num" id="dMin" inputmode="numeric" value="${s.delayMin}"><span style="color:var(--ink3);font-size:11px;">秒 — </span>
          <input class="num" id="dMax" inputmode="numeric" value="${s.delayMax}"><span style="color:var(--ink3);font-size:11px;">秒</span>
        </div>
        <div class="set-row">
          <div class="st"><b>已读不回</b><span>每轮有 15% 的概率他看完了却不回</span></div>
          <span style="font-size:11.5px;color:var(--ink2);">固定 15%</span>
        </div>
        <div class="set-row">
          <div class="st"><b>每条回复数量</b><span>每轮随机 1 — 3 条，不强制每句都回</span></div>
          <span style="font-size:11.5px;color:var(--ink2);">1 ~ 3 条</span>
        </div>
      </div>

      <div class="sec-title">主动消息</div>
      <div class="card">
        <div class="set-row">
          <div class="st"><b>让他主动找你</b><span>在间隔内随机挑一个时间发来一条</span></div>
          <div class="toggle ${s.proactiveOn ? 'on' : ''}" data-sact="t-proactive"></div>
        </div>
        <div class="set-row">
          <div class="st"><b>间隔范围</b><span>单位：分钟（网页/应用打开时生效）</span></div>
          <input class="num" id="pMin" inputmode="numeric" value="${s.proactiveMin}"><span style="font-size:11px;color:var(--ink3);">— </span>
          <input class="num" id="pMax" inputmode="numeric" value="${s.proactiveMax}"><span style="font-size:11px;color:var(--ink3);">分</span>
        </div>
        <div class="set-row"><div class="st"><b>立刻试一条</b><span>看看主动消息是什么样子</span></div>
          <button class="btn sm" data-sact="s-poke">试一条</button></div>
      </div>

      <div class="sec-title">概率</div>
      <div class="card">
        <div class="set-row vert">
          <div class="st"><b>他会收藏你的话</b><span>落在「他的收藏」里</span></div>
          <div class="line"><input type="range" class="range" id="favChance" min="5" max="15" step="1" value="${s.favChance}"><span class="val" id="favChanceV">${s.favChance}%</span></div>
        </div>
        <div class="set-row vert">
          <div class="st"><b>他发朋友圈的概率</b><span>每次回完话后，可能顺手发一条</span></div>
          <div class="line"><input type="range" class="range" id="moChance" min="0" max="100" step="1" value="${s.momentsChance}"><span class="val" id="moChanceV">${s.momentsChance}%</span></div>
        </div>
        <div class="set-row">
          <div class="st"><b>撤回</b><span>他发完消息后有小概率撤回</span></div>
          <span style="font-size:11.5px;color:var(--ink2);">固定 5%</span>
        </div>
      </div>

      <div class="sec-title">表达方式</div>
      <div class="card">
        <div class="set-row">
          <div class="st"><b>自由造句</b><span>把 1 — 3 张字卡用「，。？」拼成一条消息</span></div>
          <div class="toggle ${s.compose ? 'on' : ''}" data-sact="t-compose"></div>
        </div>
      </div>

      <div class="sec-title">声音</div>
      <div class="card">
        <div class="set-row">
          <div class="st"><b>收发音效</b><span>发送与接收各有一种声音</span></div>
          <div class="toggle ${s.sound ? 'on' : ''}" data-sact="t-sound"></div>
        </div>
        <div class="set-row vert">
          <div class="st"><b>音色</b><span>点一下就能试听</span></div>
          <div class="chip-row">
            ${[['chime', '风铃'], ['wood', '木叩'], ['bubble', '气泡'], ['bell', '双音']].map(([k, n]) =>
              `<button class="chip ${s.soundPreset === k ? 'on' : ''}" data-sact="s-preset" data-id="${k}">${n}</button>`).join('')}
          </div>
        </div>
        <div class="set-row vert">
          <div class="st"><b>音量</b></div>
          <div class="line"><input type="range" class="range" id="volRange" min="0" max="100" step="5" value="${Math.round(s.volume * 100)}"><span class="val" id="volV">${Math.round(s.volume * 100)}%</span></div>
        </div>
      </div>

      <div class="sec-title">通知</div>
      <div class="card">
        <div class="set-row">
          <div class="st"><b>消息通知</b><span>他发消息时系统通知 + 页内弹窗</span></div>
          <div class="toggle ${s.notify ? 'on' : ''}" data-sact="t-notify"></div>
        </div>
        <div class="set-row"><div class="st"><b>通知权限</b><span id="permText">${'Notification' in window ? ({ granted: '已授权', denied: '已拒绝，需去浏览器设置里改', default: '还没有授权' }[Notification.permission]) : '当前浏览器不支持'}</span></div>
          <button class="btn sm" data-sact="s-perm">授权</button></div>
        <div class="set-row"><div class="st"><b>测试通知</b><span>确认手机上能弹出来</span></div>
          <button class="btn sm" data-sact="s-testnotify">发一条</button></div>
      </div>

      <div class="sec-title">数据</div>
      <div class="card">
        <div class="row"><div class="rt"><b>导出备份</b><span>字卡、消息、朋友圈、收藏都在里面</span></div>
          <button class="btn sm" data-sact="s-export">导出</button></div>
        <div class="row"><div class="rt"><b>导入备份</b><span>会覆盖当前全部数据</span></div>
          <button class="btn sm" data-sact="s-import">导入</button></div>
        <div class="row"><div class="rt"><b>清空聊天</b><span>只清空消息，字卡保留</span></div>
          <button class="btn sm danger" data-sact="s-clearchat">清空</button></div>
        <div class="row"><div class="rt"><b>清空所有数据</b><span>回到初始状态，无法恢复</span></div>
          <button class="btn sm danger" data-sact="s-reset">重置</button></div>
      </div>

      <div class="sec-title">安装</div>
      <div class="card">
        <div class="row"><div class="rt"><b>装到手机桌面</b><span>${isStandalone() ? '现在已经是全屏应用模式' : '安装后会全屏打开，没有地址栏'}</span></div>
        <button class="btn sm" data-sact="s-install">怎么装</button></div>
      </div>

      <div style="text-align:center;font-size:10px;color:var(--ink3);padding:18px 0 6px;line-height:1.9;">
        传讯小站 · 只给一个人用的网站<br>所有数据只存在这台设备的浏览器里
      </div>
    </div>`;
  return {
    html: head + body,
    after() {
      const s2 = S.settings;
      const numBind = (id, key, min, max) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.onchange = () => {
          let v = parseInt(el.value, 10);
          if (isNaN(v)) v = s2[key];
          v = clamp(v, min, max);
          S.settings[key] = v;
          if (key === 'delayMin') S.settings.delayMax = Math.max(S.settings.delayMax, v);
          if (key === 'delayMax') S.settings.delayMin = Math.min(S.settings.delayMin, v);
          if (key === 'proactiveMin') S.settings.proactiveMax = Math.max(S.settings.proactiveMax, v);
          if (key === 'proactiveMax') S.settings.proactiveMin = Math.min(S.settings.proactiveMin, v);
          save(); Engine.restartProactive();
          openView('settings');
        };
      };
      numBind('dMin', 'delayMin', 1, 600);
      numBind('dMax', 'delayMax', 1, 600);
      numBind('pMin', 'proactiveMin', 1, 720);
      numBind('pMax', 'proactiveMax', 1, 720);

      const fav = document.getElementById('favChance');
      if (fav) fav.oninput = () => { S.settings.favChance = +fav.value; const v = document.getElementById('favChanceV'); if (v) v.textContent = fav.value + '%'; save(); };
      const mo = document.getElementById('moChance');
      if (mo) mo.oninput = () => { S.settings.momentsChance = +mo.value; const v = document.getElementById('moChanceV'); if (v) v.textContent = mo.value + '%'; save(); };
      const vol = document.getElementById('volRange');
      if (vol) vol.oninput = () => { S.settings.volume = +vol.value / 100; const v = document.getElementById('volV'); if (v) v.textContent = vol.value + '%'; save(); };
      const tv = document.getElementById('volV');
      if (vol && tv) vol.onchange = () => Sound.preview(S.settings.soundPreset);
    }
  };
};

/* ============================================================
   Instagram / 设置 的一些直接操作
   ============================================================ */
async function setAvatar(who) {
  const img = await pickImage(700);
  if (!img) return;
  if (who === 'me') S.me.avatar = img; else S.him.avatar = img;
  save(); openView('profile'); renderHome(); toast('头像已更新');
}

async function setBg(key) {
  const img = await pickImage(1200);
  if (!img) return;
  S.ui[key] = img; save(); openView('profile'); toast('背景已更新');
}

async function setIcon(appId) {
  const img = await pickImage(400);
  if (!img) return;
  S.ui.icons[appId] = img; save(); openView('profile'); renderHome(); toast('图标已更新');
}
//（注：内容由AI生成）
