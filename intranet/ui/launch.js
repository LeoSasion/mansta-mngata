'use strict';
const releaseStatus = {
  open: '筹备中',
  posted: '待复盘',
  closed: '已复盘',
  expired: '版本已失效',
  cancelled: '已终止',
};
let diagramNo = 0;
const releaseInfo = (id) => api('launch/' + id);
async function latestPlan(id) {
  const plan = await releaseInfo(id);
  if (plan.style !== styleId) await prepareSource({ subject: 'launch', ref: id, style: plan.style });
  return plan;
}
function openStage(p, which) {
  const t = p.tickets[which];
  return t ? button('协作单 #' + t.id, 'ticket', t.id, 'text mini', 'flow') : '';
}
const statusOf = (p) =>
  p.state !== 'open'
    ? releaseStatus[p.state]
    : !p.stock || !p.pictures.length
      ? '并行准备'
      : !p.listing
        ? '待组包'
        : names[p.listingStatus] || '渠道上新';
function branchGraphic(p, small = false) {
  const id = ++diagramNo,
    ready = !!p.stock,
    creative = !!p.pictures.length,
    joined = ready && creative,
    archived = ['expired', 'cancelled'].includes(p.state);
  const passed = ['posted', 'closed'].includes(p.state);
  const action =
    p.listingStatus === 'approved'
      ? '登记回执'
      : p.listingStatus === 'pending'
        ? '渠道复核'
        : p.listingStatus === 'rejected'
          ? '修订退回稿'
          : '组装上架包';
  const nodes = [
    ['sample', '封样确认', 'V' + p.revision + ' · ' + p.code, 'style', true, false],
    [
      'stock_ready',
      '备货',
      ready
        ? '已核对 ' + p.count + ' 件'
        : p.missing
          ? '缺 ' + p.missing + ' 件'
          : '待点数 ' + p.count + ' 件',
      'stock',
      ready,
      !ready,
    ],
    [
      'artwork',
      '图文交付',
      creative ? p.pictures.length + ' 张商品图' : '待交付详情',
      'photo',
      creative,
      !creative,
    ],
    [
      'compose',
      p.listing ? '上架审核' : action,
      p.listing ? names[p.listingStatus] : joined ? '可以组包' : '等待两路齐备',
      'store',
      passed || p.listingStatus === 'approved',
      joined && !passed && p.listingStatus !== 'approved',
    ],
    [
      'post',
      '平台回查',
      passed ? '已登记回执' : p.listingStatus === 'approved' ? '待发布回执' : '等待复核',
      'check',
      passed,
      !passed && p.listingStatus === 'approved' && joined,
    ],
    [
      'retrospect',
      '复盘',
      p.state === 'closed' ? '已记录结论' : passed ? '核对经营结果' : '等待发布',
      'chart',
      p.state === 'closed',
      p.state === 'posted',
    ],
  ];
  const links = [
    [0, 1, 'M94 108 C190 108 170 53 292 53', 'M200 44 C200 120 105 83 105 150'],
    [0, 2, 'M94 108 C190 108 170 163 292 163', 'M200 44 C200 120 295 83 295 150'],
    [1, 3, 'M292 53 C406 53 400 108 508 108', 'M105 150 C105 222 200 185 200 264'],
    [2, 3, 'M292 163 C406 163 400 108 508 108', 'M295 150 C295 222 200 185 200 264'],
    [3, 4, 'M508 108 H710', 'M200 264 C200 330 105 304 105 376'],
    [4, 5, 'M710 108 H906', 'M105 376 H295'],
  ];
  function draw(mobile) {
    return `<svg aria-hidden="true" viewBox="0 0 ${mobile ? '400 422' : '1000 216'}" preserveAspectRatio="none" class="${mobile ? 'dropLines' : 'runLines'}">
 <defs><linearGradient id="beam-${id}-${+mobile}" gradientUnits="userSpaceOnUse" x1="${mobile ? 0 : -106}" x2="${mobile ? 0 : 0}" y1="${mobile ? -120 : 0}" y2="0"><stop stop-color="#dfff23" stop-opacity="0"/><stop offset=".84" stop-color="#ebff2b"/><stop offset=".93" stop-color="#fff"/><stop offset="1" stop-color="#e3fe6d" stop-opacity="0"/><animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="${mobile ? '0 550' : '1120 0'}" dur="${mobile ? '4.2s' : '5s'}" repeatCount="indefinite" /></linearGradient></defs>
 ${links
   .map((v) => {
     const target = nodes[v[1]],
       active = nodes[v[0]][4] && (target[4] || target[5]) && !archived;
     const line = v[mobile ? 3 : 2];
     return `<path d="${line}" vector-effect="non-scaling-stroke" stroke="${active ? '#96c7d5' : '#49627b'}" ${active ? '' : 'stroke-dasharray="3 5"'} />
 ${active ? `<path d="${line}" vector-effect="non-scaling-stroke" class="pulseLine" stroke="url(#beam-${id}-${+mobile})"/>` : ''}`;
   })
   .join('')}</svg>`;
  }
  return `<div class="releaseGraph ${small ? 'asModal' : ''}">${draw(false)}${draw(true)}
 ${nodes.map(([k, title, note, sym, ok, current], n) => `<button type="button" class="releaseNode n${n} ${!archived && current ? 'active' : ok ? 'passed' : ''}" data-act="launchNode" data-id="${p.id}:${k}" aria-label="${h(title + ' · ' + note)}"><i>${icon(sym, 18)}</i><span><b>${h(title)}</b><small>${h(note)}</small></span></button>`).join('')}</div>`;
}
function releaseCard(p) {
  if (!p) return '';
  return `<div class="flowScene roadmap"><div class="focusHead"><div><div class="eyebrow">${h(p.code)}　/　上新计划　·　${statusOf(p)}</div>
 <h2>${h(p.channel)}</h2></div><div class="buttons">${button('查看计划', 'launchDetail', p.id, 'soft', 'up')}${button('全部计划', 'launchList', '', 'text', 'flow')}</div></div>
 ${branchGraphic(p)}<div class="focusFoot"><span>目标可售　${p.count} 件</span><span>目标上新日　${h(p.deadline)}</span><span class="grow">${p.stock ? '已核对库存' : '库存按实时可售核对'}　·　${p.pictures.length ? '已交付图文' : '待视觉交付'}</span></div></div>`;
}
async function releaseList(p = 1) {
  const { rows, page: pg } = await api('launch?style=' + styleId + '&p=' + p);
  modal(
    '上新计划 · ' + st().code,
    `<div class="buttons full">${button('发起上新', 'launchStart', '', 'prime', 'plus')}${pg.page > 1 ? button('上一页', 'launchList', pg.page - 1, 'text mini') : ''}${pg.page < pg.pages ? button('下一页', 'launchList', pg.page + 1, 'text mini') : ''}</div>` +
      `<div class="full">${table(
        ['渠道', '版本', '上新日', '目标数量', '状态', ''],
        rows.map((x) => [
          h(x.channel),
          'V' + x.revision,
          h(x.deadline),
          x.count + ' 件',
          tag(statusOf(x)),
          button('查看', 'launchDetail', x.id, 'soft mini', 'arrow'),
        ]),
        '可从这里发起备货和图文并行的上新流程。',
      )}</div>`,
    null,
    null,
    true,
  );
}
function startRelease() {
  if (!st().approved) return route('style');
  const items = report().skus;
  modal(
    '发起上新 · ' + st().code,
    inp('channel', '渠道 / 店铺', '', 'required maxlength="100"') +
      inp(
        'deadline',
        '目标上新日',
        iso(data.today, st().lead_days),
        `type="date" required min="${data.today}"`,
      ) +
      desc(
        '填写本次需要具备的可售量，填 0 的色码不纳入目标。启动后，备货和视觉将同时收到任务。目标量不锁定库存。',
      ) +
      `<div class="full">${table(
        ['SKU', '当前可售', '在制', '目标可售（件）'],
        items.map((x) => [
          skuLabel(x),
          x.available,
          x.incoming,
          mini('r' + x.id, x.code + ' 目标可售', 0, 'type="number" min="0" max="100000" required'),
        ]),
      )}</div>` +
      `<div class="buttons full">${button('填入当前可售', 'launchFill', 'now', 'soft mini') + button('按净销与交期估算', 'launchFill', 'demand', 'soft mini')}<span id="releaseTotal"></span></div>`,
    '同时派单',
    (d) =>
      update(
        'launch',
        {
          ...base(),
          action: 'new',
          channel: d.channel,
          deadline: d.deadline,
          lines: items.map((x) => ({ sku: x.id, qty: +d['r' + x.id] })).filter((x) => x.qty > 0),
        },
        { page: 'store', after: (r) => releaseDetail(r.launch) },
      ),
    true,
  );
  const form = $('#dialog-form');
  form.oninput = () => {
    const qty = items.reduce((n, x) => n + (+form.elements['r' + x.id].value || 0), 0);
    $('#releaseTotal').textContent = '合计 ' + qty + ' 件';
    form.querySelector('[type=submit]').disabled = !qty;
  };
  form.oninput();
}
async function releaseDetail(id) {
  const p = await latestPlan(id),
    active = p.state === 'open',
    k = p.performance;
  const sign = (key, label, btn = 'soft') => button(label, 'launchNode', id + ':' + key, btn, 'arrow');
  modal(
    p.channel + '　/　' + statusOf(p),
    `<div class="full releaseTop">${branchGraphic(p, true)}</div>` +
      pair('计划号', 'L' + fixed(p.id) + ' · ' + h(p.code) + ' V' + p.revision) +
      pair('目标上新', h(p.deadline)) +
      `<div class="buttons full">${active && !p.stock ? sign('stock_ready', '核对备货') : ''}${active && !p.pictures.length ? sign('artwork', '交付图文') : ''}
 ${active && p.stock && p.pictures.length && !p.listing ? sign('compose', '组装上架包', 'prime') : ''}
 ${p.listing ? sign('post', '查看上架包') : ''}
 ${p.state === 'posted' ? sign('retrospect', '确认复盘', 'prime') : ''}
 ${canReview() && active ? button('终止计划', 'launchCancel', p.id, 'text') : ''}</div>` +
      (p.note ? desc(p.note) : '') +
      (k
        ? desc(
            k.start +
              ' 起 · 同款同渠道累计发货 ' +
              k.sold +
              ' 件，实退 ' +
              k.returned +
              ' 件，净销 ' +
              money(k.net),
          )
        : '') +
      (p.stock ? desc('仓库核对　' + p.stock) : '') +
      `<div class="full">${stockPlanTable(p)}</div>` +
      (p.batches.length
        ? `<div class="buttons full">${p.batches.map((b) => button(b.number + ' · ' + names[b.state], 'planBatch', b.id, 'soft mini', 'factory')).join('')}</div>`
        : '') +
      (p.title
        ? `<details class="full copyProof"><summary>${h(p.title)} · ${p.pictures.length} 张图</summary><p>${h(p.body)}</p>
 <div class="previews">${p.pictures.map((i) => `<button type="button" data-act="viewAsset" data-id="${i}"><img src="${fileUrl(i, true)}" alt="交付图"></button>`).join('')}</div></details>`
        : '') +
      line('流转记录') +
      `<div class="buttons full">${p.trail.map((t) => button('#' + t.id + '　' + t.title.split(' · ')[0] + ' · ' + (t.person || '待认领'), 'ticket', t.id, 'soft mini', 'flow')).join('')}</div>`,
    null,
    null,
    true,
  );
}
const stockPlanTable = (p) =>
  table(
    ['色码', '目标可售', '当前可售', '在制', '建议新做'],
    p.goods.map((g) => [
      h(g.code),
      g.target,
      g.available,
      g.incoming,
      g.needed ? tag(g.needed + ' 件', 'warm') : '—',
    ]),
  );
function submitLaunch(p, action, d, after) {
  const w = p.tickets[{ content: 'artwork', stock: 'stock_ready', plan: 'stock_ready' }[action]];
  return update(
    'launch',
    { id: p.id, version: p.version, ticket: w?.id, ticket_version: w?.version, action, ...d },
    { after: after || (() => releaseDetail(p.id)) },
  );
}
function stockCheck(p) {
  const needs = p.goods.some((x) => x.needed > 0);
  modal(
    '核对备货 · ' + p.channel,
    `<div class="full">${stockPlanTable(p)}</div>` +
      (p.missing
        ? desc(
            '待补足可售 ' + p.missing + ' 件。计算需新做数量时，已扣除本款在制量。只有合格入库后才能签收。',
          )
        : inp('note', '仓库核对记录 / 快照凭据', '', 'required maxlength="400"', 'full')) +
      `<div class="buttons full">${needs ? button('按缺口安排生产', 'launchPlan', p.id, 'prime', 'factory') : ''}${button('查看生产', 'go', 'factory', 'soft', 'factory')}${button('盘点', 'stockTab', 'inventory', 'soft', 'stock')}${openStage(p, 'stock_ready')}</div>`,
    p.missing ? null : '确认可售',
    (d) => submitLaunch(p, 'stock', { ...d, available: p.goods.map((x) => x.available) }),
    true,
  );
}

function approvedLists(p) {
  for (const a of p.assets) if (!data.assets.some((x) => x.id === a.id)) data.assets.push(a);
}
async function releaseStage(composite) {
  const [id, key] = composite.split(':'),
    p = await latestPlan(id);
  if (key === 'sample') {
    route('style');
    return;
  }
  if (p.state === 'open' && key === 'stock_ready' && !p.stock) return stockCheck(p);
  if (p.state === 'open' && key === 'artwork' && !p.pictures.length)
    return listingForm({ channel: p.channel, launch_id: p.id }, p);
  if (key === 'retrospect' && p.state === 'posted') {
    const perf = p.performance;
    return modal(
      '上新复盘 · ' + p.channel,
      desc(perf.start + ' 起 · 同款同渠道，按已发货单和已实退单统计。') +
        pair('已发 / 退件', perf.sold + ' / ' + perf.returned + ' 件') +
        pair('净销售额', money(perf.net)) +
        textBox('note', '经营结论与下一批决策', '', 'required maxlength="1800" rows="5"') +
        `<div class="buttons full">${openStage(p, 'retrospect')}${button('按渠道核算', 'tool', 'channel', 'soft', 'chart') + button('发起产销复盘', 'newWork', 'retro', 'soft', 'flow')}</div>`,
      '确认复盘',
      (d) => submitLaunch(p, 'close', d),
    );
  }
  if (['compose', 'post'].includes(key) && p.listing) {
    return openSource({ subject: 'listing', ref: p.listing, style: p.style });
  }
  if (key === 'compose' && p.tickets.compose) {
    approvedLists(p);
    return listingForm({
      channel: p.channel,
      title: p.title,
      body: p.body,
      source_job_id: p.source_job,
      assets: p.pictures,
      video_id: p.video,
      launch_id: p.id,
      revision: p.revision,
    });
  }
  return releaseDetail(p.id);
}
Object.assign(actions, {
  launchDetail: releaseDetail,
  launchList: (p) => releaseList(p || 1),
  launchStart: startRelease,
  launchNode: releaseStage,
  launchCancel: async (id) => {
    const p = await latestPlan(id);
    modal(
      '终止上新计划',
      desc('已派出的生产及采购单需要独立处理。此计划的待审和未发布上架包会失效。') +
        textBox('note', '原因', '', 'required maxlength="800"'),
      '确认终止',
      (d) => submitLaunch(p, 'cancel', d),
    );
  },
  planBatch: (id) => openSource({ style: styleId, subject: 'batch', ref: id }),
  launchPlan: async (id) => {
    const p = await latestPlan(id);
    const need = p.goods.filter((x) => x.needed > 0);
    modal(
      '按缺口排产 · ' + p.channel,
      inp(
        'number',
        '生产单号',
        p.code + '-L' + id + '-' + (p.batches.length + 1),
        'maxlength="72" required',
        'full',
      ) +
        inp('vendor', '承做工厂 / 班组', '', 'required') +
        inp('deadline', '交货日期', p.deadline, 'type="date" required') +
        `<div class="full">${table(
          ['SKU', '建议新做（件）', '计划成本'],
          need.map((g) => [h(g.code), g.needed, money(st().cost * g.needed)]),
        )}</div>` +
        desc('按已核对缺口下达生产单。交期或数量需单独安排时可从生产与质检分批下单。'),
      '下达生产',
      (d) =>
        submitLaunch(
          p,
          'plan',
          {
            ...d,
            lines: need.map((g) => ({
              sku: g.id,
              qty: g.needed,
              available: g.available,
              incoming: g.incoming,
            })),
          },
          () => releaseDetail(id),
        ),
      true,
    );
  },
  launchFill: (key) => {
    const f = $('#dialog-form');
    for (const x of report().skus) {
      const n = Math.ceil(
        (Math.max(0, x.sold - x.returned) * (st().lead_days + st().safety_days)) / report().days,
      );
      f.elements['r' + x.id].value = key === 'now' ? x.available : n;
    }
    f.oninput();
  },
  launchAI: async (id) => {
    const p = await latestPlan(id);
    const w = p.tickets.artwork;
    if (w) setTool('detail', '为' + p.channel + '制作本款上架详情。', [], { work: w.id, workTitle: w.title });
  },
  visualHandoff: async (id) => {
    const p = await latestPlan(id),
      j = jobData;
    if (!p.tickets.artwork) return releaseDetail(id);
    return listingForm(
      {
        channel: p.channel,
        launch_id: p.id,
        title: j.task === 'detail' ? j.result.title : '',
        body: j.task === 'detail' ? j.result.body : '',
        source_job_id: j.task === 'detail' ? j.id : null,
        assets: j.task === 'video' ? [] : j.result.assets || [],
        video_id: j.task === 'video' ? j.result.assets[0] : null,
      },
      p,
    );
  },
  reuseMedia: async () => {
    await includeAssets();
    const old = data.assets.filter((a) => a.revision !== st().revision && /^(image|video)\//.test(a.mime));
    if (!old.length) return notice('没有可沿用的旧版素材。');
    modal(
      '复核旧版素材',
      select(
        'id',
        '选择已与新样核对的文件',
        old.map((a) => [a.id, 'V' + a.revision + '　' + a.name]),
        '',
        'full',
      ) +
        '<div id="proofPreview" class="full"></div>' +
        textBox('note', '沿用依据', '', 'required maxlength="250"'),
      '另存为本版',
      (d) => update('reconfirm', { ...d, ...base() }),
    );
    const f = $('#dialog-form');
    f.onchange = () => {
      const item = old.find((a) => a.id == f.elements.id.value);
      $('#proofPreview').innerHTML =
        item.mime === 'video/mp4'
          ? `<video class="caseMovie" controls src="${fileUrl(item.id)}"></video>`
          : `<img class="largePic" src="${fileUrl(item.id)}" alt="旧版原图">`;
    };
    f.onchange();
  },
});
