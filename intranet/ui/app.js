'use strict';
const $ = (q) => document.querySelector(q),
  $$ = (q) => [...document.querySelectorAll(q)],
  root = $('#root'),
  dlg = $('#dialog');
const h = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const money = (n) =>
  n == null
    ? '待核算'
    : (n < 0 ? '−' : '') + '¥' + (Math.abs(n) / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
const number = (n) => Number(n || 0).toLocaleString('zh-CN');
const price = (n) => (n == null ? '' : Number((n / 100).toFixed(2)));
const fixed = (n) => String(n).padStart(2, '0');
const when = (v) =>
  new Date(v).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
const iso = (d, days = 0) => {
  let t = new Date(d + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
};
const brand = `<b class="brand">曼斯塔 <i>x</i> MNGATA</b>`;
const nav = {
  home: ['经营总览', 'home'],
  flow: ['协作流程', 'flow'],
  style: ['款式与核价', 'style'],
  factory: ['生产与质检', 'factory'],
  ai: ['AI 工作台', 'ai'],
  store: ['渠道上新', 'store'],
  stock: ['库存与订单', 'stock'],
  refund: ['售后处理', 'refund'],
  chart: ['经营复盘', 'chart'],
  platform: ['平台协同', 'platform'],
  import: ['聚水潭导入', 'import'],
  log: ['操作记录', 'log'],
};
const roles = { admin: '管理员', review: '复核人', member: '成员' };
const names = {
  pending: '待复核',
  rejected: '已退回',
  approved: '已通过',
  posted: '有上架回执',
  expired: '已失效',
  purchase: '待到料',
  ready: '待开工',
  making: '生产中',
  inspection: '待质检',
  rework: '待返修',
  closed: '已完工',
  cancelled: '已取消',
  reserved: '待发货',
  shipped: '已发货',
  settled: '已实退',
  queued: '排队中',
  running: '处理中',
  done: '待采纳',
  accepted: '已采纳',
  failed: '未完成',
};
const tones = {
  pending: 'warm',
  inspection: 'warm',
  rework: 'warm',
  rejected: 'warm',
  failed: 'warm',
  reserved: 'warm',
  queued: 'sky',
  running: 'sky',
  done: 'sky',
  approved: 'good',
  posted: 'good',
  shipped: 'good',
  settled: 'good',
  accepted: 'good',
  closed: 'good',
};
const tag = (s, t = '') => `<span class="tag ${t}">${h(s)}</span>`,
  badge = (s) => tag(names[s] || s, tones[s]);
const button = (label, act, id = '', type = '', symbol = '') =>
  `<button type="button" class="btn ${type}" data-act="${act}" data-id="${h(id)}">${symbol ? icon(symbol, 16) : ''}${h(label)}</button>`;
const ib = (title, act, id = '', sym = act) =>
  `<button type="button" title="${h(title)}" aria-label="${h(title)}" class="ib" data-act="${act}" data-id="${h(id)}">${icon(sym)}</button>`;
const link = (label, url, cls = 'soft', symbol = 'download') =>
  `<a class="btn ${cls}" href="${h(url)}">${icon(symbol, 16)}${h(label)}</a>`;
const empty = (msg, button = '', sym = 'sheet') =>
  `<div class="empty">${icon(sym, 28)}<span>${h(msg)}</span>${button}</div>`;
const header = (title, actions = '', label = '') =>
  `<header class="heading"><div>${label ? `<div class="eyebrow">${h(label)}</div>` : ''}<h1>${h(title)}</h1></div><div class="buttons">${actions}</div></header>`;
const panel = (title, content, buttons = '', cls = '') =>
  `<section class="panel ${cls}"><div class="bar"><h2>${h(title)}</h2><div class="buttons">${buttons}</div></div>${content}</section>`;
const table = (labels, rows, msg = '暂无记录') =>
  rows.length
    ? `<div class="tableWrap"><table><thead><tr>${labels.map((v) => `<th>${h(v)}</th>`).join('')}</tr></thead><tbody>${rows.map((cells) => `<tr>${cells.map((v) => `<td>${v ?? '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    : empty(msg);
const field = (label, control, cls = '') =>
  `<label class="field ${cls}"><span>${h(label)}</span>${control}</label>`;
const inp = (name, label, value = '', attrs = '', cls = '') =>
  field(label, `<input name="${name}" value="${h(value)}" ${attrs} data-field="${name}">`, cls);
const textBox = (name, label, value = '', attrs = '', cls = 'full') =>
  field(label, `<textarea name="${name}" ${attrs}>${h(value)}</textarea>`, cls);
const cash = (name, label, value = '', attrs = 'required min="0"') =>
  inp(name, label, value, `type="number" step="0.01" ${attrs}`);
const int = (name, label, value = '', min = 1, max = 100000) =>
  inp(name, label, value, `type="number" step="1" required min="${min}" max="${max}"`);
const options = (vals, v) =>
  vals
    .map(
      ([key, label]) =>
        `<option value="${h(key)}" ${String(key) === String(v) ? 'selected' : ''}>${h(label)}</option>`,
    )
    .join('');
const select = (name, label, vals, v = '', cls = '') =>
  field(label, `<select name="${name}" required>${options(vals, v)}</select>`, cls);
const skuPick = (v, ready = false) =>
  select(
    'sku',
    '色码 / 可售',
    report()
      .skus.filter((x) => !ready || x.available > 0)
      .map((x) => [x.id, `${x.code} · ${x.color} ${x.size} / ${x.available} 件`]),
    v,
    'full',
  );
const desc = (s) => `<div class="hint full">${h(s)}</div>`;
const pair = (k, v) => `<div class="pair"><span>${h(k)}</span><b>${v}</b></div>`;
const line = (text) => `<h3 class="line full">${h(text)}</h3>`;
const formData = (f) => Object.fromEntries(new FormData(f));
let allStore = false,
  orderPage = 1,
  refundPageNo = 1;
function resetOrders() {
  orderPage = refundPageNo = 1;
  orderFilter = '';
  ledgerTab = 'orders';
}
let data = null,
  sessionInfo = null,
  page = 'home',
  styleId = '',
  range = 30,
  cutDate = '',
  orderFilter = '',
  ledgerTab = 'orders',
  latest = 0,
  busy = false,
  dialogFn,
  toastTimer;
const st = () => data?.style,
  report = () => data.report,
  canReview = () => data.user.role !== 'member',
  admin = () => data.user.role === 'admin';
const base = () => ({ style: st()?.id, revision: st()?.revision });
const currentSku = (id) => report().skus.find((x) => x.id == id);
const fileUrl = (id, thumb = false) => '/api/file/' + id + (thumb ? '?thumb=1' : '');
const skuLabel = (x) =>
  `<b>${h(x.code)}</b><small>${h([x.color, x.size].filter(Boolean).join(' / '))}</small>`;
const params = () =>
  new URLSearchParams({
    style: styleId || '',
    overview: allStore ? 1 : 0,
    days: range,
    end: cutDate,
    q: orderFilter,
    order_page: orderPage,
    refund_page: refundPageNo,
  });
const exportUrl = (k) => {
  const q = params();
  if (allStore && page === 'chart') q.set('style', 'all');
  return '/api/export/' + k + '?' + q;
};
const actions = {},
  pages = {};
function uuid() {
  const a = crypto.getRandomValues(new Uint8Array(16));
  a[6] = (a[6] & 15) | 64;
  a[8] = (a[8] & 63) | 128;
  return [...a]
    .map((n, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + n.toString(16).padStart(2, '0'))
    .join('');
}
function notice(msg, error = false, queuedJob = null) {
  const n = $('#notice');
  clearTimeout(toastTimer);
  n.dataset.queuedJob = queuedJob ?? '';
  n.textContent = msg;
  n.className = 'show' + (error ? ' error' : '');
  toastTimer = setTimeout(() => (n.className = ''), error ? 5800 : 3000);
}
function showError(err) {
  const msg = err?.message || '操作未完成。';
  const box = dlg.open ? dlg.querySelector('.err') : $('#login-error');
  if (box) {
    box.textContent = msg;
    box.hidden = false;
    box.scrollIntoView({ block: 'nearest' });
  } else notice(msg, true);
}
function cookie(name) {
  return (
    document.cookie
      .split('; ')
      .find((x) => x.startsWith(name + '='))
      ?.split('=')
      .slice(1)
      .join('=') || ''
  );
}
// Only read the original receipt. A lost response must never cause a second dispatch.
async function recoverReceipt(key) {
  for (const wait of [0, 350, 950]) {
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2600);
    try {
      const receipt = await fetch('/api/ack/' + encodeURIComponent(key), {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (receipt.status === 401 || receipt.status === 403) break;
      if (!receipt.ok) continue;
      const result = await receipt.json();
      if (result.found && result.reply?.ok) return result.reply;
    } catch {
      // A short network interruption may also affect the first receipt lookup.
    } finally {
      clearTimeout(timer);
    }
  }
  throw Error('尚未取得回执，请刷新并核对原单和操作记录，勿重复提交。操作编号 ' + key);
}
async function api(path, body, files, nonce) {
  const opts = { headers: {}, cache: 'no-store' };
  if (body !== undefined) {
    opts.method = 'POST';
    opts.headers['X-CSRFToken'] = cookie(sessionInfo?.practice ? 'mngata_csrf_practice' : sessionInfo?.trial ? 'mngata_csrf_trial' : 'mngata_csrf');
    opts.headers['X-Request-Id'] = nonce || uuid();
    if (files?.length) {
      opts.body = new FormData();
      opts.body.append('payload', JSON.stringify(body));
      for (const f of files) opts.body.append('file', f);
    } else {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
  }
  const track =
    opts.method === 'POST' &&
    path.startsWith('act/') &&
    !['password', 'network', 'member', 'preview', 'connect', 'read_style'].includes(path.slice(4));
  const key = opts.headers['X-Request-Id'];
  let r, out;
  try {
    r = await fetch('/api/' + path, opts);
  } catch {
    if (track) return recoverReceipt(key);
    throw Error('本机连接中断，请先刷新核对原单，再继续操作。');
  }
  if (track && r.status >= 500) return recoverReceipt(key);
  out = await r.json().catch(() => null);
  if (!out || typeof out !== 'object' || (track && r.ok && out.ok !== true)) {
    if (track && r.ok) return recoverReceipt(key);
    out = { error: r.status === 413 ? '文件过大，请分批上传。' : '服务器没有返回有效结果，请刷新核对。' };
  }
  if (!r.ok || out.error) {
    if (r.status === 401 && data) {
      data = null;
      latest++;
      styleId = '';
      preview = null;
      resetOrders();
      resetBench();
      dlg.close();
      await launch();
    }
    throw Error(out.error || '没有完成操作，请刷新核对。');
  }
  return out;
}
const act = (op, d, files, key) => api('act/' + op, d, files, key);
async function loadState(target = null) {
  const id = ++latest,
    q = params(),
    attached = formOpts.work;
  if (attached) q.set('attached_work', attached);
  if (target?.subject && target?.ref) {
    q.set('target', target.subject);
    q.set('ref', target.ref);
    q.set('order_page', '1');
    q.set('refund_page', '1');
    q.set('q', '');
  }
  const out = await api('state?' + q);
  if (id !== latest) return false;
  if (attached && formOpts.work === attached && !out.attached_work) {
    delete formOpts.work;
    delete formOpts.workTitle;
    if (jobData?.work_id === attached) jobData.work_available = false;
  }
  const pinned =
    data && data.style?.id === out.style?.id
      ? data.assets?.filter((a) => attachment.includes(a.id)) || []
      : [];
  data = out;
  if (pinned.length) mergeMaterials(pinned.filter((row) => !out.assets.some((a) => a.id === row.id)));
  styleId = st()?.id || '';
  orderPage = data.order_info?.page || 1;
  refundPageNo = data.refund_info?.page || 1;
  return true;
}
async function update(op, d, config = {}) {
  const r = await act(op, d, config.files, config.nonce);
  dlg.close();
  if (r.style) {
    styleId = r.style;
    allStore = false;
    resetOrders();
    resetBench();
  }
  if (config.page) route(config.page, false);
  await loadState();
  render();
  notice(r.message || config.msg || '已保存。');
  if (config.after) await config.after(r);
  return r;
}
function modal(title, body, submit, fn, wide = false) {
  dlg.oninput = null;
  dialogFn = fn;
  dlg.className = wide ? 'wide' : '';
  dlg.innerHTML = `<form id="dialog-form"><div class="modalHead"><h2 id="dialog-title">${h(title)}</h2>${ib('关闭', 'close')}</div><div class="modalBody"><div class="fields">${body}</div><div class="err" hidden></div></div>${submit ? `<footer>${button('取消', 'close', '', 'text')}<button class="btn prime" type="submit">${h(submit)}${icon('arrow', 16)}</button></footer>` : ''}</form>`;
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.modalBody').scrollTop = 0;
}
function roster() {
  return Object.entries(nav)
    .filter(([k]) => k !== 'import' || canReview())
    .map(
      ([key, [name, sym]], i) =>
        `${key === 'platform' ? '<div class="railSep"></div>' : ''}<button data-act="go" data-id="${key}" class="navItem ${page === key ? 'active' : ''}" ${page === key ? 'aria-current="page"' : ''}>${icon(sym, 19)}${name}${countTag(key)}</button>`,
    )
    .join('');
}
function countTag(k) {
  if (k === 'flow')
    return data.work_counts?.total ? `<span class="count">${data.work_counts.total}</span>` : '';
  if (k === 'refund' && data.pendingRefunds != null)
    return data.pendingRefunds ? `<span class="count">${data.pendingRefunds}</span>` : '';
  if (k === 'stock' && data.waiting != null)
    return data.waiting ? `<span class="count">${data.waiting}</span>` : '';
  const n = {
    factory: data.batches?.filter((b) => ['inspection', 'rework'].includes(b.state)),
    stock: data.sales?.filter((s) => s.state === 'reserved'),
    refund: data.refunds?.filter((s) => s.state === 'pending'),
    store: data.listings?.filter((s) => s.state === 'pending'),
    ai: data.jobs?.filter((j) => ['running', 'queued'].includes(j.status)),
  }[k]?.length;
  return n ? `<span class="count">${n}</span>` : '';
}
function render() {
  if (!data) return;
  const u = data.user,
    s = st();
  const needs = !s && !['import', 'home', 'log', 'platform'].includes(page);
  root.innerHTML = `<div id="shell">
 <header class="top"><button class="mobileOnly ib" aria-label="菜单" data-act="menu">${icon('menu', 22)}</button><button class="logo" data-act="go" data-id="home">${brand}</button>
 <div class="productSelect">
 ${s ? `<button id="switchStyle" data-act="switch"><span class="code">${h(s.code)}</span><strong>${h(s.name)}</strong>${icon('chev', 16)}</button>` : `<span class="quiet">服装经营工作台</span>`}
 ${ib('新建款式', 'new', '', 'plus')}</div>
 <div class="topActions">${sessionInfo.trial ? tag(sessionInfo.practice ? '岗位练习库' : '试用库', 'warm') : ''}<span class="device"><i class="led"></i>内网版</span>${ib('刷新数据', 'refresh')}
 <button class="avatar" data-act="account" aria-label="我的账号">${h(u.name.slice(0, 1))}</button></div></header>
 <aside id="rail"><nav>${roster()}</nav><div class="railBottom">${admin() ? button('成员管理', 'users', '', 'text', 'users') : ''}<button data-act="service" class="engine">${icon('ai')}<span>本机推理<small>${h(data.model.mode)}</small></span></button></div></aside>
 <main class="main ${page}">${needs ? noStyle() : pages[page]()}</main>
 </div>`;
  if (page === 'platform') mountBridge().catch(showError);
  if (page === 'ai' && s) mountBench();
  if (page === 'flow' && s) mountFlow().catch(showError);
  if (sessionInfo.trial)
    root
      .querySelector('.main')
      .insertAdjacentHTML(
        'afterbegin',
        `<div class="trialBanner">${sessionInfo.practice ? '岗位练习库' : '独立试用库'}　·　合成练习数据，不代表商家实际经营情况</div>`,
      );
  document.title = nav[page][0] + ' · 曼斯塔 x MNGATA';
}
function route(key, paint = true) {
  if (key !== 'chart') allStore = false;
  page = Object.hasOwn(nav, key) ? key : 'home';
  if (location.hash !== '#' + page) history.pushState({}, '', '#' + page);
  if (paint) {
    dlg.close();
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}
function loginScreen(info) {
  const setup = info.setup;
  root.innerHTML = `<main class="gate"><div class="gateArt"></div><div class="gateHeader">${brand}${tag(info.practice ? '岗位练习库' : info.trial ? '试用库' : '内网版', 'sky')}</div>
 <div class="entry"><div class="eyebrow">服装经营工作台</div><h1>${setup ? '创建管理员' : '登录工作台'}</h1>
 ${
   setup && !info.local
     ? desc('请先在服务器本机初始化管理员。')
     : `<form id="auth">
 ${inp('username', '账号', '', 'required minlength="2" maxlength="40" placeholder="输入账号" autocomplete="username"')}
 ${inp('password', '密码', '', `type="password" required minlength="8" maxlength="128" placeholder="${setup ? '至少 8 位' : '输入密码'}" autocomplete="${setup ? 'new-password' : 'current-password'}"`)}
 ${setup ? inp('confirm', '确认密码', '', 'type="password" required minlength="8" placeholder="再输入一次" autocomplete="new-password"') : ''}
 <div id="login-error" class="err" hidden></div>
 <button type="submit" class="btn prime">${setup ? '创建并进入' : '登录'}${icon('arrow')}</button>
 </form>`
 }
 <p class="quiet">${setup ? (info.practice ? '此处仅载入合成服装单据。练习账号与试用库、正式库相互独立。' : info.trial ? '独立试用库将载入合成服装单据。与正式库账号分开设置。' : '首次设置仅在本机进行。进入后可添加团队成员。') : '账号由本机管理员分配。'}</p>
 ${info.showcase ? `<a class="viewSite" href="/showcase/">浏览曼斯塔官网${icon('arrow', 16)}</a>` : ''}
 </div><span class="gateCaption">企划 <i></i> 生产 <i></i> 上新 <i></i> 复盘</span></main>`;
}
async function launch() {
  sessionInfo = await api('session');
  if (!sessionInfo.user) {
    loginScreen(sessionInfo);
    return;
  }
  if (location.hash === '#prototype' && sessionInfo.prototype) {
    location.replace('/prototype/#office/chain/1');
    return;
  }
  await loadState();
  if (sessionInfo.practice && sessionInfo.exercises && /^#(review|dropplan)\//.test(location.hash)) {
    const fragment = location.hash;
    history.replaceState({}, '', '#ai');
    try {
      if (fragment.startsWith('#dropplan/')) await trialDesk.dropPlan(fragment);
      else await trialDesk.review(fragment);
    } catch (err) {
      route('ai');
      showError(err);
    }
    return;
  }
  if (sessionInfo.practice && sessionInfo.exercises && location.hash.startsWith('#order/')) {
    const draft = location.hash.slice('#order/'.length);
    history.replaceState({}, '', '#stock');
    route('stock');
    try {
      await practiceSales.preview(draft);
    } catch (err) {
      showError(err);
    }
    return;
  }
  if (sessionInfo.practice && sessionInfo.exercises && /^#(sample|batch|receipt|material|count|sewing|firstpiece|cashcheck|accepted)\//.test(location.hash)) {
    const fragment = location.hash;
    history.replaceState({}, '', '#flow');
    route('flow');
    try {
      await trialDesk.proposal(fragment);
    } catch (err) {
      showError(err);
    }
    return;
  }
  if (sessionInfo.exercises && location.hash.startsWith('#exercise/')) {
    const code = location.hash.slice('#exercise/'.length);
    // Consume this read-only deep link once, even on a failed or outdated exercise.
    history.replaceState({}, '', '#ai');
    try {
      await trialDesk.start(code);
      return;
    } catch (err) {
      route('ai');
      showError(err);
      return;
    }
  }
  route(location.hash.slice(1) || 'home');
}
Object.assign(actions, {
  close: () => dlg.close(),
  go: (key) => route(key),
  menu: () =>
    modal(
      '工作导航',
      `<div class="drawerNav full">${roster()}${admin() ? button('成员管理', 'users', '', 'text', 'users') : ''}${button('本机推理', 'service', '', 'text', 'ai')}${button('刷新数据', 'refresh', '', 'text', 'refresh')}${button('新建款式', 'new', '', 'text', 'plus')}</div>`,
    ),
  refresh: async () => {
    dlg.close();
    if (await loadState()) render();
    notice('已读取最新数据。');
  },
  switch: () => {
    modal(
      '切换款式',
      inp('query', '搜索款号或款名', '', 'type="search" autofocus', 'full') +
        `<div class="pickList full">${data.styles.map((s) => `<button type="button" data-act="choose" data-id="${s.id}"><span class="code">${h(s.code)}</span><b>${h(s.name)}</b>${s.id === styleId ? icon('check') : tag('V' + s.revision)}</button>`).join('')}</div>`,
    );
    dlg.querySelector('input').oninput = (e) =>
      $$('.pickList button').forEach(
        (b) => (b.hidden = !b.textContent.toLowerCase().includes(e.target.value.toLowerCase())),
      );
  },
  choose: async (id) => {
    styleId = Number(id);
    allStore = false;
    resetOrders();
    resetBench();
    dlg.close();
    await loadState();
    render();
  },
  account: () =>
    modal(
      data.user.name,
      pair('权限', roles[data.user.role]) +
        pair('账号', h(data.user.username)) +
        (sessionInfo.showcase ? '<a class="viewSite" href="/showcase/">浏览曼斯塔官网</a>' : '') +
        (sessionInfo.prototype ? '<a class="viewSite" href="/prototype/#office/chain/1">全链路演练 · 仅模拟数据</a>' : '') +
        `<div class="buttons full">${button('修改密码', 'password', '', 'soft', 'key')}${admin() ? button('成员管理', 'users', '', 'soft', 'users') : ''}${admin() && sessionInfo.local && !sessionInfo.trial ? button('局域网共享', 'network', '', 'soft', 'store') : ''}${button('退出登录', 'logout', '', 'text', 'exit')}</div>`,
    ),
  network: async () => {
    let n = await api('network');
    modal(
      '局域网共享',
      n.url
        ? desc('本次服务正在共享。将以下地址提供给同一内网的成员，用各自的账号登录。') +
            inp('url', '内网地址', n.url, 'readonly', 'full')
        : n.addresses.length
          ? select(
              'address',
              '本机内网地址',
              n.addresses.map((v) => [v, v]),
              n.addresses[0],
              'full',
            ) +
            desc(
              '仅在信任的局域网中开启。选择后会用 HTTP 监听该地址，服务重启后恢复仅本机访问。不会修改防火墙或公网配置。',
            )
          : desc('没有找到本机的局域网 IPv4 地址。请先连接内部网络。'),
      n.fixed ? null : n.url ? '关闭共享' : n.addresses.length ? '开启本次共享' : null,
      async (d) => {
        await act('network', { action: n.url ? 'disable' : 'enable', address: d.address });
        await actions.network();
      },
    );
  },
  connect: () =>
    modal(
      '连接本机 LM Studio',
      desc(
        '仅连接 127.0.0.1:1234。本次服务进程在内存中使用令牌，重启后恢复原配置。未配置令牌时通过本机命令行推理。有兼容的本机视觉模型时可看图，否则仅读取图片文字。',
      ) +
        inp(
          'token',
          'LM Studio 推理令牌',
          '',
          'type="password" required maxlength="512" autocomplete="off"',
          'full',
        ),
      '验证并启用',
      (d) => update('connect', d),
    ),
  password: () =>
    modal(
      '修改密码',
      inp('old', '原密码', '', 'type="password" required autocomplete="current-password"', 'full') +
        inp(
          'password',
          '新密码，至少 8 位',
          '',
          'type="password" required minlength="8" autocomplete="new-password"',
          'full',
        ),
      '保存',
      (d) => update('password', d),
    ),
  logout: async () => {
    await api('auth/logout', {});
    location.replace('/');
  },
  service: () =>
    modal(
      '本机处理',
      `<div class="full">${pair('语言模型', h(data.model.model))}${pair('连接方式', h(data.model.mode))}${pair('画面理解', h(data.model.vision || '仅识别图片文字'))}${pair('抠图模型', data.model.cutout ? '已安装' : '需安装')}${pair('文件解析', '本机 OCR / PDF / Office')}</div>` +
        desc(
          data.model.vision
            ? '业务数据和附件在本机处理。' +
                (data.model.vision === '本机 GGUF 视觉'
                  ? '看图时临时加载本机视觉模型，任务结束后释放。'
                  : '本机视觉 API 已连接。')
            : '文件与单据保存在本机。当前识别图片中的文字，管理员可在本机连接视觉模型。',
        ) +
        button('进入 AI 工作台', 'go', 'ai', 'prime', 'ai') +
        (admin() && sessionInfo.local ? button('连接本机视觉模型', 'connect', '', 'soft', 'key') : ''),
    ),
  users: () =>
    modal(
      '成员管理',
      `<div class="full">${table(
        ['成员', '账号', '身份', '状态', ''],
        data.accounts.map((u) => [
          h(u.name),
          h(u.username),
          roles[u.role],
          tag(u.active ? '启用' : '停用', u.active ? 'good' : ''),
          u.id !== data.user.id ? button('编辑', 'member', u.id, 'text') : '本人',
        ]),
      )}</div>` + button('添加账号', 'member', '', 'prime', 'plus'),
      null,
      null,
      true,
    ),
  member: (id) => {
    let m = data.accounts.find((u) => u.id == id);
    modal(
      m ? '修改成员' : '添加成员',
      inp('username', '登录账号', m?.username, m ? 'readonly' : 'required minlength="2"') +
        inp('name', '显示名', m?.name) +
        select('role', '身份', Object.entries(roles), m?.role || 'member') +
        select(
          'active',
          '状态',
          [
            [1, '启用'],
            [0, '停用'],
          ],
          m && !m.active ? 0 : 1,
        ) +
        inp(
          'password',
          m ? '新密码，留空不修改' : '初始密码',
          '',
          'type="password" minlength="8" autocomplete="new-password" ' + (m ? '' : 'required'),
          'full',
        ) +
        desc('成员可录入业务、处理订单和使用 AI。复核人还可审核放行、盘点和导入。管理员可管理成员。'),
      '保存',
      (d) => update('member', { ...d, id: m?.id, active: d.active === '1' }, { after: actions.users }),
    );
  },
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  if (busy) return notice('正在保存，请稍候。');
  const fn = actions[b.dataset.act];
  if (!fn) return;
  try {
    await fn(b.dataset.id || '', b, e);
  } catch (err) {
    showError(err);
  }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  let f = e.target,
    submit = e.submitter;
  busy = true;
  if (submit) submit.disabled = true;
  document.body.classList.add('saving');
  try {
    const d = formData(f);
    if (f.id === 'auth') {
      if (sessionInfo.setup && d.password !== d.confirm) throw Error('两次输入的密码不一致。');
      if (submit && sessionInfo.setup && sessionInfo.trial) submit.textContent = '正在创建试用库，约需几秒…';
      await api('auth/' + (sessionInfo.setup ? 'setup' : 'login'), {
        username: d.username,
        password: d.password,
      });
      await launch();
    } else if (f.id === 'dialog-form' && dialogFn) await dialogFn(d, f, submit);
    else if (f.id === 'benchForm') await sendJob(d, f);
    else if (f.id === 'flowSearch') await filterWork({ term: d.term.trim(), dept: d.dept, step: d.step });
    else if (f.id === 'orderQuery') {
      orderFilter = d.q;
      orderPage = 1;
      await loadState();
      render();
    }
  } catch (err) {
    showError(err);
  } finally {
    busy = false;
    document.body.classList.remove('saving');
    if (submit) {
      submit.disabled = false;
      if (f.id === 'auth' && sessionInfo.setup && sessionInfo.trial) submit.textContent = '创建并进入';
    }
  }
});
window.addEventListener('popstate', () => {
  if (data) route(location.hash.slice(1));
});
window.addEventListener('DOMContentLoaded', () =>
  launch().catch((e) => {
    root.innerHTML = empty(e.message);
    showError(e);
  }),
);

// Co-workers' actions should never overwrite a draft in a form.
let polling = false;
async function checkChanges() {
  if (!data || document.hidden || polling || busy || dlg.open) return;
  polling = true;
  try {
    const marker = await api('changes');
    if (!data || busy || dlg.open) return;
    const changed = data.marker.event !== marker.event || data.marker.day !== marker.day;
    if (changed && page === 'flow' && !document.activeElement?.closest('form,button') && !flowDirty) {
      if ((await loadState()) && page === 'flow' && !dlg.open && !flowDirty) render();
      return;
    }
    const refresh = $('.topActions [data-act=refresh]');
    $('.top .mobileOnly')?.classList.toggle('hasChanges', changed);
    if (refresh) {
      refresh.classList.toggle('hasChanges', changed);
      refresh.title = changed ? '有新业务记录，点击刷新' : '刷新数据';
      refresh.setAttribute('aria-label', refresh.title);
    }
  } catch (e) {
    if (data) $('.topActions [data-act=refresh]')?.classList.add('hasChanges');
  } finally {
    polling = false;
  }
}
document.addEventListener('visibilitychange', checkChanges);
window.setInterval(checkChanges, 15000);

// Closed dialogs must not leave password fields or duplicate controls behind.
dlg.addEventListener('close', () => {
  if (dlg.open) return;
  dlg.replaceChildren();
  dlg.oninput = null;
  dialogFn = null;
});
