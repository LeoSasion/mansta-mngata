'use strict';
const queueModes = {
  open: '进行中',
  mine: '我负责',
  pick: '待认领',
  review: '复核验收',
  late: '已逾期',
  hold: '挂起',
  archive: '已归档',
};
const deptSymbol = {
  design: 'style',
  supply: 'sheet',
  make: 'factory',
  quality: 'check',
  studio: 'photo',
  store: 'store',
  warehouse: 'stock',
  support: 'users',
  finance: 'chart',
  lead: 'home',
};
const subjectLabels = {
  launch: '上新计划',
  vendor: '供应商',
  style: '样衣',
  batch: '生产单',
  buy: '采购单',
  sale: '订单',
  refund: '售后单',
  listing: '上架包',
  job: 'AI 成果',
  manual: '协作单',
};
const followSteps = {
  sample: ['make', '安排首单'],
  amend: ['design', '样衣复核'],
  kit: ['make', '确认首件'],
  buy: ['supply', '采购回执'],
  place: ['supply', '到料签收'],
  inbound: ['make', '核对齐套'],
  start: ['make', '报工送检'],
  make: ['quality', '终检'],
  hold: ['make', '复工'],
  inspect: ['warehouse', '良品入库'],
  repair: ['quality', '返修复检'],
  recheck: ['warehouse', '良品入库'],
  audit: ['store', '登记上架'],
  revise: ['finance', '上架审核'],
  return: ['finance', '核对实退'],
  redo: ['studio', '核对新稿'],
};
const flowState = { kind: '', mode: 'open', dept: '', step: '', term: '', p: 1, all: true };
let flowSeq = 0,
  flowData = null,
  flowDirty = false,
  flowFocus = 0,
  ticketNow = null;
const isResolved = (t) => ['done', 'void'].includes(t.status);
const workTag = (t, m) =>
  tag(
    m.status[t.status],
    t.status === 'done'
      ? 'good'
      : ['returned', 'hold'].includes(t.status)
        ? 'warm'
        : t.status === 'review'
          ? 'sky'
          : '',
  );
const workQuery = () =>
  new URLSearchParams({
    ...flowState,
    view: mapView ? 'lanes' : 'list',
    style: flowState.all ? 'all' : styleId,
  });
const people = (m, review = false) =>
  m.members
    .filter((a) => !review || a.is_staff)
    .map((a) => [a.id, (a.first_name || a.username) + (a.is_staff ? ' · 复核' : '')]);
const freshBoard = async () => api('work?' + workQuery());
const metadata = async () => (page === 'flow' && flowData ? flowData : await api('work?style=' + styleId));
pages.flow = () =>
  header(
    '协作流程',
    button(mapView ? '聚焦单据' : '部门泳道', 'flowLayout', '', mapView ? 'on' : 'soft', 'flow') +
      button(flowState.all ? '查看本款' : '查看全店', 'switchFlow', '', 'soft', 'style') +
      button('AI 派单', 'tool', 'action_plan', 'soft', 'ai') +
      button('上新计划', 'launchList', '', 'soft', 'store') +
      (admin() ? button('派单规则', 'routing', '', 'soft', 'users') : '') +
      button('发起协作', 'newWork', '', 'prime', 'plus'),
    (flowState.all ? '全店' : st().code) + '　/　' + data.user.name,
  ) + `<div id="workBoard" aria-busy="true"><div class="hint">正在读取交接记录…</div></div>`;
function stepLabel(t, m) {
  return (m.steps[t.step]?.[1] || t.title.split(' · ')[0]).slice(0, 22);
}
function drawPath(item, m, mini = false) {
  const chain = item.history.map((t) => ({ ...t, focus: t.id === item.id }));
  if (item.stages.length && !isResolved(item)) {
    for (const [department, name, external] of item.stages)
      chain.push({ department, title: name, future: true, external });
  } else if (item.children.length) {
    for (const q of item.children.slice(0, 1)) chain.push({ ...q, status: q.state });
  } else if (!isResolved(item) && followSteps[item.step]) {
    const [department, name] = followSteps[item.step];
    chain.push({ department, title: name, future: true });
  }
  const track = chain
    .map((t, i) => {
      const future = !!t.future,
        done = t.status === 'done';
      const caption = future
        ? t.external
          ? '需外部回执'
          : '后续环节'
        : 'W' + String(t.id).padStart(4, '0') + ' · ' + m.status[t.status];
      return `<button type="button" class="journeyStep ${t.focus ? 'chosen' : ''} ${future ? 'future' : done ? 'passed' : ''}" ${future ? 'disabled' : `data-act="ticket" data-id="${t.id}"`}>
 <i>${icon(deptSymbol[t.department] || 'sheet', 18)}</i><span>${h(m.dept[t.department])}</span><b>${h(stepLabel(t, m))}</b><small>${h(caption)}</small>
 ${i < chain.length - 1 ? `<u class="pathBridge ${chain[i + 1].future ? 'isFuture' : ''} ${chain[i + 1].focus && !isResolved(item) ? 'toNow' : ''}"></u>` : ''}</button>`;
    })
    .join('');
  return `<div class="journey ${mini ? 'compact full' : ''}"><div>${track}</div></div>`;
}
function centerStep(el) {
  for (const host of el.querySelectorAll('.journey')) {
    const point = host.querySelector('.chosen');
    if (point) host.scrollLeft = point.offsetLeft - host.clientWidth / 2 + point.offsetWidth / 2;
  }
}
function focusStrip(w, m) {
  if (!w)
    return `<div class="flowScene clearScene"><span class="eyebrow">${h(queueModes[flowState.mode])}　/　${h(st().code)}</span><h2>${m.totals.open ? '当前筛选没有匹配记录' : '当前没有未完成的交接'}</h2>
 <div class="buttons">${m.totals.open ? button('清空筛选', 'resetFlow', '', 'soft') : button('核对款式', 'go', 'style', 'soft', 'style') + button('发起产销复盘', 'newWork', 'retro', 'soft', 'flow')}</div></div>`;
  return `<div class="flowScene"><div class="focusHead"><div><div class="eyebrow">${h(w.code)}　/　V${w.revision}　·　${h(subjectLabels[w.subject])}　#${w.id}</div><h2>${h(w.title)}</h2></div>
 <div class="buttons">${w.late ? tag('已逾期', 'warm') : ''}${workTag(w, m)}${button('查看交接', 'ticket', w.id, 'soft', 'arrow')}</div></div>
 ${drawPath(w, m)}
 <div class="focusFoot"><span>${icon('users', 15)} ${h(w.person || '等待认领')}　·　${h(m.dept[w.department])}</span><span>${isResolved(w) ? '更新 ' + when(w.when) : '截止 ' + when(w.due)}</span>
 <span class="grow">${h(w.logs[0]?.action || '')}　${h((w.logs[0]?.note || w.outcome || w.body).slice(0, 96))}</span></div></div>`;
}
function workRow(w, m) {
  const quick = w.status === 'open' && (!w.reviewer || canReview());
  return `<div class="workLine ${w.id === flowFocus ? 'tracking' : ''}" data-work="${w.id}">
 <button class="trackBtn" data-act="track" data-id="${w.id}" title="查看流转路径" aria-label="追踪协作单 ${w.id}">${icon(deptSymbol[w.department])}</button>
 <button class="workTitle" data-act="ticket" data-id="${w.id}"><b>${w.urgent ? '<i>急</i> ' : ''}${h(w.title)}</b><small>${h(w.code)} · V${w.revision}　/　${h(m.dept[w.department])}　#${w.id}</small></button>
 <span>${workTag(w, m)}</span><span class="owner">${h(w.person || '未分配')}</span><span class="deadline ${w.late ? 'over' : ''}">${isResolved(w) ? when(w.when) : when(w.due)}${w.late ? ' · 逾期' : ''}</span>
 <div class="buttons">${quick ? button('认领', 'claimWork', w.id, 'soft mini') : ''}${button('查看', 'ticket', w.id, 'text mini', 'arrow')}</div></div>`;
}
async function mountFlow() {
  const seq = ++flowSeq,
    host = $('#workBoard');
  if (!host) return;
  host.setAttribute('aria-busy', 'true');
  const m = await freshBoard();
  if (seq !== flowSeq || !host.isConnected) return;
  flowDirty = false;
  flowData = m;
  flowState.p = m.page.page;
  let spot = m.spot;
  if (flowFocus && spot?.id !== flowFocus && m.rows.some((t) => t.id === flowFocus))
    spot = await api('work/' + flowFocus);
  if (seq !== flowSeq || !host.isConnected) return;
  flowFocus = spot?.id || 0;
  const depts = Object.entries(m.dept).map(([k, name]) => [
    k,
    name + ' · ' + m.groups.filter((g) => g.department === k).reduce((n, g) => n + g.n, 0),
  ]);
  const steps = [['manual', '人工协作'], ...Object.entries(m.steps).map(([k, i]) => [k, i[1]])];
  const pg = m.page;
  host.innerHTML = `<div id="tracking">${mapView ? laneMap(m) : focusStrip(spot, m)}</div>
 ${flowState.kind ? `<div class="buttons flowSelection">${tag('仅看' + subjectLabels[flowState.kind], 'sky')}${button('取消筛选', 'resetFlow', '', 'text mini')}</div>` : ''}
 <nav class="modeLine" aria-label="按任务状态筛选">${Object.entries(queueModes)
   .map(
     ([k, n]) =>
       `<button data-act="queueMode" data-id="${k}" aria-pressed="${flowState.mode === k}">${n}<b>${m.totals[k]}</b></button>`,
   )
   .join('')}</nav>
 <section class="panel workList"><div class="queryArea"><form id="flowSearch">
 <input type="search" name="term" placeholder="款号、单号、任务或负责人" aria-label="查找交接记录" value="${h(flowState.term)}" maxlength="100">
 <select name="dept" aria-label="按部门">${options([['', '全部部门'], ...depts], flowState.dept)}</select>
 <select name="step" aria-label="按环节">${options([['', '全部环节'], ...steps], flowState.step)}</select>
 <button class="btn soft" type="submit">${icon('search', 15)}查询</button></form>
 <div class="buttons">${flowState.term || flowState.dept || flowState.step || flowState.kind ? button('清空', 'resetFlow', '', 'text mini') : ''}${link('导出', '/api/export/work?' + workQuery(), 'text mini')}</div></div>
 ${m.rows.length ? m.rows.map((w) => workRow(w, m)).join('') : empty('没有符合条件的任务。', '', 'check')}
 <div class="workFoot"><span>共 ${pg.count} 项　·　第 ${pg.page} / ${pg.pages} 页</span>
 <div class="buttons">${pg.page > 1 ? button('上一页', 'queuePage', pg.page - 1, 'soft mini') : ''}${pg.page < pg.pages ? button('下一页', 'queuePage', pg.page + 1, 'soft mini') : ''}</div></div></section>`;
  host.setAttribute('aria-busy', 'false');
  centerStep(host);
  const form = $('#flowSearch');
  form.oninput = () => {
    flowDirty = true;
  };
  form.onchange = (e) => {
    if (e.target.tagName === 'SELECT') form.requestSubmit();
  };
}
async function filterWork(patch) {
  Object.assign(flowState, { p: 1 }, patch);
  flowFocus = 0;
  await mountFlow();
}
async function prepareSource(t) {
  const switched = styleId !== t.style;
  if (switched) {
    styleId = t.style;
    resetBench();
  }
  allStore = false;
  resetOrders();
  if (!(await loadState(t))) throw Error('当前单据已切换，请重试。');
  if (switched) render();
}
async function openSource(t) {
  if (!t) return;
  await prepareSource(t);
  if (t.subject === 'launch') return releaseStage(t.ref + ':' + (t.step || 'detail'));
  if (t.subject === 'job') {
    route('ai');
    return actions.job(t.ref);
  }
  if (t.subject === 'style') {
    route('style');
    if (t.step === 'amend' && !isResolved(t)) return actions.editStyle();
    if (t.step === 'sample' && canReview() && !st().approved && !t.obsolete) return actions.sample();
    return;
  }
  const f = {
    vendor: 'vendorView',
    batch: 'batchOpen',
    buy: 'purchaseOpen',
    sale: 'saleView',
    listing: 'listingView',
    refund: 'refundView',
  }[t.subject];
  if (f) return actions[f](t.ref);
  throw Error('当前协作单没有独立原单。');
}
async function openTrail(key) {
  const [subject, ref] = key.split(':');
  const m = await api('work?mode=trail&subject=' + subject + '&ref=' + ref);
  if (m.spot) return ticket(m.spot.id, m);
  return modal(
    '流转记录',
    desc('这张单据没有协作记录，可发起跟进。') + button('发起协作', 'newWork', '', 'soft', 'flow'),
  );
}
async function ticket(id, board) {
  const m = board || (await metadata()),
    w = board?.spot?.id == id ? board.spot : await api('work/' + id);
  const active = !isResolved(w),
    manual = w.subject === 'manual',
    own = w.owner === data.user.id,
    review = w.status === 'review';
  ticketNow = w;
  const ops = [];
  const offer = (label, op, cls = 'soft') => ops.push(button(label, 'workStep', op, cls));
  if (active && !review) {
    if (w.status === 'open' && (!w.reviewer || canReview()))
      ops.push(button('认领', 'claimWork', w.id, 'prime', 'check'));
    if (manual && own && ['working', 'returned'].includes(w.status)) offer('提交验收', 'submit', 'prime');
    if (own || canReview()) {
      if (w.status === 'hold') offer('恢复', 'resume');
      else offer('挂起', 'hold', 'text');
    }
    if (own || canReview() || data.user.id === w.creator) offer('转派', 'assign');
  }
  if (review && canReview()) {
    offer('验收通过', 'accept', 'prime');
    offer('退回', 'return');
  }
  if (active) offer('补充记录', 'comment', 'text');
  if (!manual)
    ops.unshift(
      button(
        active && w.status !== 'hold' ? '办理原单' : '查看原单',
        'workOrigin',
        w.id,
        active && w.status !== 'open' ? 'prime' : 'soft',
        'up',
      ),
    );
  if (active && !w.obsolete && w.status !== 'hold' && !review && (own || !w.owner || canReview()))
    ops.push(button('交给 AI', 'workAssist', w.id, 'soft', 'ai'));
  if (manual && active && (canReview() || data.user.id === w.creator)) offer('取消协作', 'cancel', 'text');
  ops.push(button('继续派单', 'followWork', w.id, 'text', 'plus'));
  const docs = `<div class="buttons full">${w.related.map(([k, ref, label]) => button(subjectLabels[k] + ' · ' + label, 'relatedSource', k + ':' + ref, 'soft mini', 'up')).join('')}${w.job ? button('成果 #' + w.job, 'workJob', w.job, 'soft mini', 'ai') : ''}
 ${w.origin_plan && w.origin_plan !== w.job ? button('派单方案 #' + w.origin_plan, 'workJob', w.origin_plan, 'soft mini', 'flow') : ''}${w.jobs.map((j) => button('#' + j.id + ' ' + j.label + ' · ' + (names[j.status] || j.status), 'workJob', j.id, 'text mini', 'ai')).join('')}</div>`;
  modal(
    '协作单 #' + w.id + '　/　' + m.dept[w.department],
    `<div class="full caseTitle"><div class="eyebrow">${h(w.code)}　/　V${w.revision}　${workTag(w, m)} ${w.urgent ? tag('优先处理', 'warm') : ''}</div><h2>${h(w.title)}</h2><p>${h(w.body)}</p></div>` +
      (w.obsolete ? desc('这张单据关联旧版款式。生产和售后按原批次办理，新内容需重新核准。') : '') +
      pair('经办人', h(w.person || '待认领')) +
      pair('截止', tag(when(w.due), w.late ? 'warm' : '')) +
      `<div class="buttons full workOps">${ops.join('')}</div>` +
      drawPath(w, m, true) +
      docs +
      (w.children.length
        ? line('下游事项') +
          `<div class="buttons full">${w.children.map((t) => button('#' + t.id + ' ' + t.title + ' · ' + m.status[t.state], 'ticket', t.id, 'soft mini', 'flow')).join('')}</div>`
        : '') +
      line('交接记录 · ' + w.initiator + ' 发起') +
      `<div class="caseLog full">${w.logs.map((l) => `<div><small>${h(when(l.at))}　${h(l.actor__username)}</small><b>${h(l.action)}</b><p>${h(l.note)}</p>${evidenceLinks(l.files, w.title_files)}${l.job_id ? button('查看成果 #' + l.job_id, 'workJob', l.job_id, 'text mini', 'ai') : ''}</div>`).join('')}</div>`,
    null,
    null,
    true,
  );
  centerStep(dlg);
}
const acceptedPicker = (jobId) =>
  optionalSelect(
    'job',
    '关联已采纳成果',
    [['', '不关联'], ...data.approvals.map((j) => [j.id, '#' + j.id + '　' + j.label])],
    jobId,
    'full',
  );
async function dispatchForm(seed = {}) {
  const m = await metadata(),
    initial = seed.route || '';
  let steps = seed.steps || [
    { department: seed.dept || 'store', title: '' },
    { department: 'quality', title: '' },
  ];
  function customPath() {
    $('#routePreview').innerHTML = `<div class="routeBuild">
   <div class="bar"><b>接力顺序 · ${steps.length} / 8</b>${steps.length < 8 ? '<button type="button" class="btn soft mini" data-map="add">＋ 增加一步</button>' : ''}</div>
   ${steps
     .map(
       (row, i) => `<div class="routeBuildRow" data-row="${i}">
   <b>${fixed(i + 1)}</b><select aria-label="第 ${i + 1} 步部门" data-key="department">${options(Object.entries(m.dept), row.department)}</select>
   <input aria-label="第 ${i + 1} 步交付物" required data-key="title" value="${h(row.title)}" maxlength="32" placeholder="本步要交付什么">
   <label><input data-key="external" type="checkbox" ${row.external ? 'checked' : ''}>需回执</label>
   <div class="routeMoves">${[
     ['up', '↑', '上移', !i],
     ['down', '↓', '下移', i === steps.length - 1],
     ['remove', '×', '移除', steps.length <= 2],
   ]
     .map(
       ([op, glyph, title, off]) =>
         `<button type="button" title="${title}" aria-label="${title}第 ${i + 1} 步" data-map="${op}" ${off ? 'disabled' : ''}>${glyph}</button>`,
     )
     .join('')}</div></div>`,
     )
     .join('')}
   <small>本步验收通过后再交接。后续负责人和时限按部门规则分派，勾选回执的环节须登记外部处理依据。</small></div>`;
    f.elements.department.value = steps[0].department;
  }
  const renderPath = (seq) =>
    `<div class="routePreview">${seq.map(([dept, name], i) => `<span><small>${fixed(i + 1)} · ${h(m.dept[dept])}</small>${h(name)}</span>`).join('')}</div>`;
  modal(
    '发起协作 · ' + st().code,
    optionalSelect('route', '交接方式', [['', '单项交付'], ...Object.entries(m.routes)], initial) +
      select('department', '接收部门', Object.entries(m.dept), seed.dept || 'store') +
      inp('title', '事项', seed.title || '', 'maxlength="120" required', 'full') +
      textBox('body', '工作要求与验收依据', seed.body || '', `rows="${seed.body ? 6 : 4}" maxlength="4500" required`) +
      '<div class="full" id="routePreview"></div>' +
      optionalSelect('owner', '首位负责人', [['', '按部门规则派单'], ...people(m)]) +
      inp('hours', '首步时限（小时）', '', 'min="1" max="720" type="number" placeholder="按部门默认时限"') +
      acceptedPicker(seed.job) +
      evidenceInput() +
      `<label class="full priority"><input type="checkbox" name="urgent">优先处理</label>`,
    '发起协作',
    async (d, f) =>
      update(
        'work',
        {
          ...base(),
          title: d.title,
          department: d.department,
          route: d.route,
          stages: d.route === 'custom' ? steps : undefined,
          owner: d.owner,
          body: d.body,
          hours: d.hours,
          job: d.job,
          files: await readEvidence(f),
          urgent: !!d.urgent,
          previous: seed.previous,
        },
        {
          after: async (r) => {
            flowFocus = r.ticket;
            if (page === 'flow') await filterWork({ mode: 'open', dept: '', term: '', step: '', kind: '' });
            await ticket(r.ticket);
          },
        },
      ),
    true,
  );
  const f = $('#dialog-form');
  const preview = $('#routePreview');
  preview.oninput = (e) => {
    const el = e.target,
      idx = el.closest('[data-row]')?.dataset.row;
    if (idx == null || !el.dataset.key) return;
    steps[idx][el.dataset.key] = el.type === 'checkbox' ? el.checked : el.value;
    f.elements.department.value = steps[0].department;
  };
  preview.onclick = (e) => {
    const btn = e.target.closest('[data-map]');
    if (!btn || btn.disabled) return;
    let pos = Number(btn.closest('[data-row]')?.dataset.row);
    const op = btn.dataset.map;
    if (op === 'add' && steps.length < 8) {
      pos = steps.length;
      steps.push({ department: 'store', title: '' });
    } else if (op === 'remove' && steps.length > 2) {
      steps.splice(pos, 1);
      pos = Math.min(steps.length - 1, pos);
    } else if (op === 'up' || op === 'down') {
      const n = pos + (op === 'up' ? -1 : 1);
      if (!steps[n]) return;
      [steps[pos], steps[n]] = [steps[n], steps[pos]];
      pos = n;
    } else return;
    customPath();
    preview.querySelector(`[data-row="${pos}"] input`)?.focus();
  };
  f.elements.route.onchange = () => {
    const key = f.elements.route.value,
      q = m.process[key] || [];
    if (key === 'custom') {
      f.elements.department.disabled = true;
      customPath();
      return;
    }
    const lock = q.length > 0 && key !== 'external';
    if (lock) f.elements.department.value = q[0][0];
    f.elements.department.disabled = lock;
    $('#routePreview').innerHTML = lock
      ? renderPath(q)
      : key === 'external'
        ? desc('负责人在授权平台办理，提交回执后由复核人验收。')
        : '';
  };
  f.elements.route.onchange();
}
async function submitTransition(t, op, d = {}) {
  return update(
    'transition',
    { id: t.id, op, version: t.version, ...d },
    {
      after: async (r) => {
        await ticket(r.ticket);
      },
    },
  );
}
async function actionForm(op) {
  const w = ticketNow;
  await prepareSource(w);
  const m = await metadata(),
    title = {
      hold: '挂起',
      resume: '恢复',
      comment: '补充记录',
      submit: '提交验收',
      accept: '验收通过',
      return: '退回修改',
      assign: '转派',
      cancel: '取消协作',
    }[op];
  const next = w.stages[0];
  const prompt = {
    hold: '需要解决的问题',
    resume: '恢复依据',
    comment: '补充说明',
    submit: '交付成果、凭证号与处理结果',
    accept: '验收依据',
    return: '退回原因和修改要求',
    assign: '交接说明',
    cancel: '取消原因',
  }[op];
  const latest = w.jobs.find((j) => j.status === 'accepted');
  modal(
    title + ' · #' + w.id,
    desc(w.title) +
      (op === 'assign'
        ? select(
            'owner',
            '交给',
            people(m, w.reviewer).filter(([id]) => id !== w.owner),
          ) +
          inp('hours', '重新计时（小时）', '', 'type="number" placeholder="沿用原截止时间" min="1" max="720"')
        : '') +
      (op === 'accept'
        ? desc(w.outcome) +
          (next ? desc('通过后交给' + m.dept[next[0]] + ' · ' + next[1] + (next[2] ? ' · 需回执' : '')) : '')
        : '') +
      (op === 'submit' && w.external
        ? inp('proof', '外部回执号或未执行依据', '', 'required maxlength="140"', 'full')
        : '') +
      textBox('note', prompt, '', 'required rows="4" maxlength="2500"') +
      (['submit', 'comment'].includes(op) ? acceptedPicker(op === 'submit' ? latest?.id : '') : '') +
      evidenceInput() +
      button('返回协作单', 'ticket', w.id, 'text'),
    title,
    async (d, f) =>
      submitTransition(w, op, {
        note: d.note,
        proof: d.proof,
        owner: d.owner,
        hours: d.hours,
        job: d.job,
        files: await readEvidence(f),
      }),
  );
}
async function routing() {
  const m = await freshBoard();
  modal(
    '部门派单规则',
    desc('新任务自动交给指定负责人。未配置、成员已停用或无复核权限时，进入待认领队列。') +
      `<div class="full">${table(
        ['部门', '默认经办人', '时限', ''],
        Object.entries(m.dept).map(([k, name]) => {
          const rule = m.rules.find((r) => r.department === k);
          return [
            h(name),
            h(people(m).find((a) => a[0] === rule?.owner_id)?.[1] || '待认领'),
            (rule?.hours || 24) + ' 小时',
            button('修改', 'deptRule', k, 'soft mini', 'edit'),
          ];
        }),
      )}</div>`,
    null,
    null,
    true,
  );
}
Object.assign(actions, {
  workScope: (key, b, e, kind = '') => {
    Object.assign(flowState, {
      mode: key === 'this' ? 'open' : key,
      all: key !== 'this',
      kind,
      dept: '',
      term: '',
      step: '',
      p: 1,
    });
    mapView = false;
    flowFocus = 0;
    route('flow');
  },
  queueMode: (mode) => filterWork({ mode }),
  queuePage: (p) => filterWork({ p }),
  resetFlow: () => filterWork({ kind: '', term: '', step: '', dept: '', mode: 'open' }),
  switchFlow: () => {
    flowState.all = !flowState.all;
    flowState.p = 1;
    flowFocus = 0;
    render();
  },
  track: async (id) => {
    if (mapView) {
      flowFocus = Number(id);
      mapView = false;
      render();
      return;
    }
    const seq = ++flowSeq,
      w = await api('work/' + id);
    if (seq !== flowSeq || page !== 'flow' || !$('#tracking')) return;
    flowFocus = Number(id);
    $('#tracking').innerHTML = focusStrip(w, flowData);
    $$('.workLine').forEach((el) => el.classList.toggle('tracking', el.dataset.work === id));
    centerStep($('#tracking'));
    if ($('#tracking').getBoundingClientRect().top < 50)
      $('#tracking').scrollIntoView({ block: 'center', behavior: 'smooth' });
  },
  ticket: (id) => ticket(id),
  newWork: (route) => dispatchForm({ route }),
  followWork: async () => {
    const w = ticketNow;
    await prepareSource(w);
    return dispatchForm({
      previous: w.id,
      title: '跟进 ' + w.title,
      body: w.outcome || w.body,
      dept: w.department,
    });
  },
  claimWork: async (id) => {
    const row = dlg.open && ticketNow?.id == id ? ticketNow : flowData?.rows.find((w) => w.id == id);
    if (!row) throw Error('请刷新任务。');
    return submitTransition(row, 'claim');
  },
  workStep: actionForm,
  workOrigin: () => openSource(ticketNow),
  sourceTrail: openTrail,
  relatedSource: (key) => {
    const [subject, ref] = key.split(':');
    return openSource({ subject, ref, style: ticketNow.style });
  },
  workJob: async (id) => {
    await prepareSource(ticketNow);
    route('ai');
    return actions.job(id);
  },
  issueQuality: (id) => {
    const r = refundBy(id);
    return dispatchForm({
      route: 'quality',
      title: '售后 ' + r.ref,
      body:
        '原单 ' +
        r.sale__ref +
        ' · ' +
        r.sale__sku__code +
        '　' +
        (r.sale__batch__number || '') +
        '\n' +
        r.reason +
        '\n核对原单、验货证据和批次，对改进效果复验。',
    });
  },
  workAssist: async () => {
    const w = ticketNow;
    await prepareSource(w);
    const task =
      {
        stock_ready: 'stock_review',
        artwork: 'detail',
        compose: 'titles',
        retrospect: 'insight',
        vendor: 'document',
        confirm: 'qa',
        sample: 'design',
        amend: 'design',
        kit: 'material',
        buy: 'material',
        place: 'material',
        inbound: 'material',
        start: 'quality',
        make: 'quality',
        hold: 'quality',
        inspect: 'quality',
        repair: 'quality',
        recheck: 'quality',
        audit: 'claims',
        revise: 'detail',
        post: 'titles',
        ship: 'orders',
        return: 'returns',
        refund: 'returns',
        manual:
          {
            studio: 'detail',
            store: 'titles',
            support: 'qa',
            quality: 'quality',
            finance: 'price',
            design: 'design',
            lead: 'daily',
            supply: 'replenish',
          }[w.department] || 'document',
      }[w.step] || 'document';
    if (w.step === 'redo' || w.step === 'ai') {
      route('ai');
      await actions.job(w.ref);
      return;
    }
    const ids = [...new Set(w.logs.flatMap((l) => l.files))].slice(0, 8);
    await includeAssets(ids);
    const files = useTaskFiles(task, ids);
    const seed =
      traceOnly.includes(task) || noText(task) || ['detail', 'titles', 'qa', 'claims'].includes(task)
        ? ''
        : '结合交接要求处理。缺少的信息单列，不代替人工签字。';
    const prefill =
      w.step === 'vendor'
        ? [w.title, w.body, '提取准入证据、交付约束和还需补充的材料。'].filter(Boolean).join('\n')
        : w.step === 'confirm'
          ? '按照本次售后反馈和实际处理进展起草答复。不承诺具体到账时间。'
          : seed;
    setTool(task, prefill, files, { work: w.id, workTitle: w.title });
  },
  routing,
  deptRule: async (department) => {
    const m = await freshBoard(),
      rule = m.rules.find((r) => r.department === department);
    modal(
      m.dept[department] + ' · 派单规则',
      optionalSelect('owner', '默认经办人', [['', '不指定 · 待认领'], ...people(m)], rule?.owner_id) +
        int('hours', '时限（小时）', rule?.hours || 24, 1, 720),
      '保存规则',
      (d) => update('route', { ...d, department }, { after: routing }),
    );
  },
});

let mapView = false;
function laneMap(m) {
  const mat = m.matrix;
  if (!mat?.cells.length) return empty('完成首次业务操作后，会按交付记录绘制部门泳道。', '', 'flow');
  const rows = Object.keys(m.dept).filter((k) => mat.cells.some((c) => c.department === k));
  const pts = Object.fromEntries(
    mat.cells.map((c) => [c.key, [76 + 152 * c.col, 37 + 74 * rows.indexOf(c.department)]]),
  );
  const H = rows.length * 74,
    W = mat.headings.length * 152;
  const wires = mat.links
    .map((l) => {
      const [x1, y1] = pts[l.start],
        [x2, y2] = pts[l.end];
      const dir = x2 > x1 ? 1 : -1,
        side = y2 > y1 ? 1 : -1;
      let d;
      if (x1 === x2) {
        if (Math.abs(y2 - y1) === 74) d = `M${x1} ${y1 + 26 * side} V${y2 - 26 * side}`;
        else {
          const x = x1 + 74 * side;
          d = `M${x1 + 60 * side} ${y1} Q${x} ${y1} ${x} ${y1 + 13 * side} V${y2 - 13 * side} Q${x} ${y2} ${x2 + 60 * side} ${y2}`;
        }
      } else if (Math.abs(x2 - x1) === 152) {
        const x = (x1 + x2) / 2;
        d = `M${x1 + 60 * dir} ${y1} C${x + 10 * dir} ${y1} ${x - 10 * dir} ${y2} ${x2 - 60 * dir} ${y2}`;
      } else {
        const y = y2 + (y2 > y1 ? -36 : 36),
          x = x1 + 74 * dir;
        d = `M${x1 + 60 * dir} ${y1} Q${x} ${y1} ${x} ${y1 + 10 * side} V${y - 10 * side} Q${x} ${y} ${x + 12 * dir} ${y} H${x2 - 12 * dir} Q${x2} ${y} ${x2} ${y + (y2 > y ? 10 : -10)} V${y2 + (y2 > y ? -26 : 26)}`;
      }
      const beam = l.active
        ? [14, 9, 5, 2]
            .map(
              (n) =>
                `<path d="${d}" pathLength="100" stroke-dasharray="${n} ${100 - n}" style="--length:${n}"/>`,
            )
            .join('')
        : '';
      return `<g class="${l.active ? 'on' : ''}"><title>${h(m.dept[l.start.split(':')[0]])} → ${h(m.dept[l.end.split(':')[0]])} · ${l.count} 次</title><path d="${d}"/>${beam}</g>`;
    })
    .join('');
  const nodes = mat.cells
    .map((c) => {
      const n = c.count - c.done,
        flag = c.late || c.hold;
      const labels = Object.keys(c.steps).map((k) => m.steps[k]?.[1] || '人工交接');
      const primary = Object.keys(n ? c.pending : c.steps).sort(
        (a, b) => (c.pending[b] || c.steps[b]) - (c.pending[a] || c.steps[a]),
      )[0];
      const title = (m.steps[primary]?.[1] || '人工交接') + (labels.length > 1 ? ' 等' : '');
      return `<button class="departmentNode ${n ? 'active' : ''} ${flag ? 'warn' : ''}" data-act="laneCell" data-id="${c.key}" style="grid-column:${c.col + 1};grid-row:${rows.indexOf(c.department) + 1}" title="${h(labels.join('、'))}" aria-label="${h(m.dept[c.department] + '，' + mat.headings[c.col] + '，' + labels.join('、'))}，在办 ${n} 项，完成 ${c.done} 项"><b>${h(title)}</b><small>${flag ? (c.late ? '逾期 ' + c.late : '挂起 ' + c.hold) + ' / ' + c.count : n ? '待办 ' + n + ' / ' + c.count : '已完成 ' + c.done}</small></button>`;
    })
    .join('');
  return `<section class="flowScene liveMatrix"><div class="focusHead"><div><div class="eyebrow">${flowState.all ? '全店' : h(st().code)}　/　部门泳道</div><h2>${rows.length} 个部门 · ${mat.total - mat.done} 项在办</h2></div>
 <div class="buttons">${tag('已完成 ' + mat.done, 'good')}${m.totals.late ? button('逾期 ' + m.totals.late, 'queueMode', 'late', 'soft mini') : ''}</div></div>
 <div class="laneViewport" tabindex="0" aria-label="跨部门交接图，可左右滚动查看各环节">
 <div class="laneDept"><span>责任部门</span>${rows.map((k) => `<b>${icon(deptSymbol[k], 16)}${h(m.dept[k])}</b>`).join('')}</div>
 <div class="laneContent"><div class="laneHeads">${mat.headings.map((n, i) => `<b><small>${fixed(i + 1)}</small>${h(n)}</b>`).join('')}</div>
 <div class="laneBody"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${wires}</svg>${nodes}</div></div></div>
 <div class="focusFoot"><span>连线表示有记录的上下游交接，同部门同环节合并显示。</span><span>点击节点查看原单</span></div></section>`;
}
async function laneCell(value) {
  const [dept, c, scope = '', n = 1] = value.split(':'),
    cell = dept + ':' + c;
  const query = new URLSearchParams({
    mode: 'lane',
    cell,
    scope,
    p: n,
    style: flowState.all ? 'all' : styleId,
  });
  const m = await api('work?' + query);
  const key = (k, p = 1) => [dept, c, k, p].join(':');
  const pg = m.page;
  modal(
    m.dept[dept] + '　/　' + flowData.matrix.headings[c],
    `<div class="buttons full">${[
      ['', '全部'],
      ['active', '在办'],
      ['hold', '挂起'],
      ['late', '逾期'],
      ['done', '已完成'],
    ]
      .map(([k, label]) => button(label, 'laneCell', key(k), scope === k ? 'prime mini' : 'soft mini'))
      .join('')}
 ${link('导出明细', '/api/export/work?' + query, 'text mini')}</div>
 <div class="full">${table(
   ['单号 / 款号', '事项', '经办人', '状态', ''],
   m.rows.map((w) => [
     '#' + w.id + ' / ' + h(w.code),
     h(w.title),
     h(w.person || '待认领'),
     workTag(w, m),
     button('办理记录', 'ticket', w.id, 'text mini', 'arrow'),
   ]),
   '暂无匹配记录。',
 )}</div>
 <div class="full buttons"><span>${pg.count} 项</span>${pg.page > 1 ? button('上一页', 'laneCell', key(scope, pg.page - 1), 'soft mini') : ''}${pg.page < pg.pages ? button('下一页', 'laneCell', key(scope, pg.page + 1), 'soft mini') : ''}</div>`,
    null,
    null,
    true,
  );
}
Object.assign(actions, {
  laneCell,
  flowLayout: () => {
    mapView = !mapView;
    render();
  },
});
