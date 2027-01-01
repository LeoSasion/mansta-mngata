'use strict';
const addStyle = () => button('新建款式', 'new', '', 'prime', 'plus');
function noStyle() {
  return `<section class="opening"><div class="eyebrow">经营总览</div><h1>从第一款开始。</h1><p>建立款式与色码，或从已有的聚水潭商品表开始。</p><div class="buttons">${addStyle()}${canReview() ? button('导入商品', 'go', 'import', 'soft', 'import') : ''}</div></section>
 <section class="onboard"><div class="eyebrow">款式流程</div><div class="process">${['款式核价', '生产质检', '素材制作', '上新审核', '订单履约', '售后复盘'].map((t, i) => `<button data-act="${!i ? 'new' : 'intro'}" data-id="${i}" class="${!i ? 'current' : ''}"><i>${icon(['style', 'factory', 'ai', 'store', 'stock', 'chart'][i], 23)}</i><span>${fixed(i + 1)}　${t}</span></button>`).join('')}</div>
 <div class="onboardFoot">${icon('shield', 18)}业务库为空。导入前可以预览明细，确认后才会入账。</div></section>`;
}
const metrics = (items) =>
  `<div class="metrics">${items.map(([label, value, foot, cls]) => `<div><span>${h(label)}</span><strong class="${cls || ''}">${h(value)}</strong><small>${h(foot)}</small></div>`).join('')}</div>`;
const logList = (entries) =>
  entries.length
    ? `<ol class="trace">${entries.map((e) => `<li><div><b>${h(e.action)}</b><span>${h(e.actor__username)} · ${when(e.created)}</span></div><p>${h(e.note)}</p></li>`).join('')}</ol>`
    : empty('还没有操作记录。');
function pipeline() {
  const s = st(),
    t = report().total,
    ordered = data.priorOrders,
    released = data.listings.some((l) => l.state === 'posted' && l.revision === s.revision);
  const nodes = [
    ['style', '核价封样', s.approved ? '已确认' : '待确认', s.approved],
    [
      'factory',
      '生产入库',
      t.incoming ? `在制 ${t.incoming} 件` : `实存 ${t.stock} 件`,
      t.stock > 0 || ordered,
    ],
    ['ai', '商品素材', `${data.signed_count} 张可用图`, data.signed_count > 0],
    [
      'store',
      '渠道上新',
      released ? '已有回执' : data.listings.length ? names[data.listings[0].state] : '待提交',
      released,
    ],
    ['stock', '销售履约', `待发 ${data.waiting} 行`, ordered],
    ['chart', '经营复盘', `实退 ${money(t.refund)}`, false],
  ];
  const current = nodes.findIndex((x) => !x[3]);
  return `<div class="process">${nodes.map(([key, title, sub, done], i) => `<button data-act="go" data-id="${key}" class="${i === current ? 'current' : done ? 'passed' : ''}"><i>${icon(nav[key][1], 19)}</i><b>${title}</b><small>${h(sub)}</small></button>`).join('')}</div>`;
}
function dashboard() {
  if (!st()) return noStyle();
  const s = st(),
    r = report(),
    t = r.total;
  const todo = data.work_counts.focus.map((w) => [
    w.title,
    [
      w.late
        ? '逾期'
        : w.status === 'hold'
          ? '挂起'
          : w.status === 'returned'
            ? '退回'
            : w.status === 'review'
              ? '待验收'
              : '',
      w.person || '待认领',
      when(w.due),
    ]
      .filter(Boolean)
      .join(' · '),
    button('查看', 'ticket', w.id, 'text', 'arrow'),
  ]);
  const cover = images().find((a) => a.kind === 'product') || data.cover;
  return `<div class="dashHero ${cover ? 'withItem' : ''}">${cover ? `<img class="dashCover" src="${fileUrl(cover.id)}" alt="本款商品图">` : ''}
 <div><div class="eyebrow">${h(s.code)}　/　V${s.revision}　·　${s.approved ? '已封样' : '待封样'}</div>
 <h1>${h(s.name)}</h1><div class="buttons">${s.approved ? button('安排生产', 'plan', '', 'prime', 'plus') : button('核对样衣', 'go', 'style', 'prime', 'style')}${button('进入 AI 工作台', 'go', 'ai', 'soft', 'ai')}${s.approved ? button('发起上新', 'launchStart', '', 'soft', 'flow') : ''}</div></div>
 ${metrics([
   ['净销售额', money(t.net), r.from + ' 至 ' + r.to],
   [
     '单据贡献',
     money(t.contribution),
     t.missing ? '有成本缺失' : t.estimated ? '含估算成本' : '已减已录单据费用',
   ],
   ['可售库存', number(t.available) + ' 件', `锁定 ${t.reserved} 件 · 在制 ${t.incoming} 件`],
   [
     '建议补单',
     number(t.suggest) + ' 件',
     `交期 ${s.lead_days} 天 · 安全 ${s.safety_days} 天`,
     t.suggest ? 'lime' : '',
   ],
 ])}</div>
 ${panel('当前进度', pipeline(), button('全店待办', 'teamTasks', '', 'text', 'users') + button('协作流程 · ' + data.work_counts.current, 'workScope', 'this', 'soft', 'flow'), 'flowPanel')}
 ${releaseCard(data.launches[0])}
 <div class="cols">${panel(
   '本款待处理 · ' + data.work_counts.current,
   todo.length
     ? `<div class="todo">${todo
         .slice(0, 7)
         .map((a) => `<div><b>${h(a[0])}</b><span>${h(a[1])}</span>${a[2]}</div>`)
         .join('')}</div>`
     : empty('当前没有待交接的单据。', '', 'check'),
   button('我负责 · ' + data.work_counts.mine, 'workScope', 'mine', 'text mini', 'users') +
     (data.work_counts.late
       ? button('全店逾期 · ' + data.work_counts.late, 'workScope', 'late', 'text mini', 'flow')
       : ''),
 )}
 ${panel('最近操作', logList(data.events.slice(0, 4)), button('全部', 'go', 'log', 'text', 'arrow'))}</div>`;
}
function stylePage() {
  const s = st(),
    t = report().total;
  return (
    header(
      s.name,
      (s.revision > 1 ? button('版本对照', 'versions', '', 'soft', 'log') : '') +
        button('修订款式', 'editStyle', '', 'soft', 'edit') +
        (!s.approved && canReview()
          ? button('样衣复核', 'sample', '', 'prime', 'shield')
          : button('企划与工艺', 'tool', 'design', 'prime', 'ai')),
      s.code + '　/　V' + s.revision + '　·　' + (s.approved ? '已封样' : '待封样'),
    ) +
    `<section class="strip">${metrics([
      ['吊牌价', money(s.price), s.season || '未设置季节'],
      ['计划单件成本', money(s.cost), '物料 + 加工与其他费用'],
      ['最低到手价', money(s.floor), '扣费前余量 ' + money(s.floor - s.cost), s.floor < s.cost ? 'warm' : ''],
      ['计划销量', s.target + ' 件', '现有可售 ' + t.available + ' 件'],
    ])}</section>
 <div class="cols wideLeft">${panel(
   '用料与成本',
   table(
     ['面辅料', '单耗', '损耗', '单价', '单件小计'],
     s.materials.map((m) => [
       h(m.name),
       h(m.usage + m.unit),
       price(m.waste) + '%',
       money(m.price),
       money(Math.round(m.price * m.usage * (1 + m.waste / 10000))),
     ]),
     '未拆分用料，按加工与其他费用计价。',
   ) +
     pair('每件加工与其他费用', money(s.labor)) +
     pair('合计', money(s.cost)),
   button('试算活动价', 'tool', 'price', 'text', 'ai'),
 )}
 ${panel('样衣档案', `<p class="prose">${h(s.spec || '尚未填写规格和工艺。')}</p>${pair('交期 / 安全天数', s.lead_days + ' 天 / ' + s.safety_days + ' 天')}<p class="note">${h(s.sample_note || '填写规格、成本和价格后，交由复核人确认。')}</p>`, tag(s.approved ? '已封样' : '待确认', s.approved ? 'good' : 'warm'))}</div>
 ${panel(
   '颜色与尺码',
   table(
     ['SKU', '颜色', '尺码', '实存', '锁定', '可售', '在制', ''],
     report().skus.map((x) => [
       h(x.code),
       h(x.color),
       h(x.size),
       x.stock,
       x.reserved,
       x.available,
       x.incoming,
       s.approved ? button('排产', 'plan', x.id, 'text', 'plus') : tag('待封样'),
     ]),
   ),
   button('添加色码', 'variant', '', 'soft', 'plus'),
 )}`
  );
}
function mini(name, title, value = '', attrs = 'required') {
  return `<input name="${name}" aria-label="${h(title)}" placeholder="${h(title)}" value="${h(value)}" ${attrs}>`;
}
const variantRow = (v = {}) =>
  `<div class="formRow variant">${mini('skuCode', 'SKU 编码', v.code) + mini('color', '颜色', v.color) + mini('size', '尺码', v.size) + ib('移除此行', 'removeRow', '', 'close')}</div>`;
const materialRow = (m = {}) =>
  `<div class="formRow material">${mini('mat', '面料名称', m.name) + mini('unit', '单位', m.unit || '米') + mini('usage', '单耗', m.usage, 'type="number" step="0.001" min="0.001" required') + mini('waste', '损耗 %', price(m.waste) || 0, 'type="number" min="0" max="100" step="0.01" required') + mini('unitPrice', '单价 ¥', price(m.price), 'type="number" step="0.01" min="0.01" required') + ib('移除此行', 'removeRow', '', 'close')}</div>`;
function designForm(edit = false, proposal = null, sourceFile = null) {
  let s = edit ? st() : proposal?.draft || {};
  if (proposal) {
    for (const k of ['price', 'labor', 'floor']) s[k] = s[k] === '' ? null : Math.round(s[k] * 100);
    s.materials = s.materials.map((m) => ({
      ...m,
      price: m.price ? Math.round(m.price * 100) : null,
      waste: Number(m.waste) * 100,
    }));
  }
  modal(
    edit ? '修订款式 · V' + (s.revision + 1) : '新建款式',
    (proposal
      ? `<div class="full hint">AI 预填草稿。请对照原件检查款号、用料、价格与规格，确认后才会建款。<details><summary>展开识别原文${proposal.truncated ? '（仅显示前 6000 字）' : ''}</summary><pre>${h(proposal.source)}</pre></details></div>`
      : edit
        ? ''
        : `<div class="full draftBox">${button('从工艺单智能提取', 'readStyle', '', 'soft', 'ai')}<small>图片、文档或粘贴文字</small></div>`) +
      (edit ? desc('修订后需要重新封样，原有待审和已通过的上架包将失效。已发生的订单与库存保留。') : '') +
      inp('code', '款号', s.code, edit ? 'readonly' : 'required placeholder="如 YW-01"') +
      inp('name', '款式名称', s.name, 'required placeholder="商品名"') +
      inp('season', '季节 / 系列（选填）', s.season) +
      int('target', '计划销量（件）', s.target || 0, 0, 10000000) +
      int('lead_days', '交期（天）', s.lead_days ?? 14, 1, 365) +
      int('safety_days', '安全库存（天）', s.safety_days ?? 3, 0, 365) +
      textBox(
        'spec',
        '样衣规格与已核实的卖点',
        s.spec,
        'rows="3" placeholder="材质、版型、工艺、实测尺寸等。封样前补全。"',
      ) +
      (edit
        ? ''
        : `<div class="full"><div class="bar"><h3>颜色与尺码</h3>${button('增加 SKU', 'row', 'var', 'text', 'plus')}</div><div id="varRows">${s.variants?.length ? s.variants.map(variantRow).join('') : variantRow()}</div></div>`) +
      `<div class="full"><div class="bar"><h3>面辅料清单</h3>${button('增加物料', 'row', 'mat', 'text', 'plus')}</div><div id="matRows">${(s.materials || []).map(materialRow).join('')}</div></div>` +
      cash('labor', '加工与其他费用（元 / 件）', price(s.labor) || 0) +
      cash('price', '吊牌价（元）', price(s.price)) +
      cash('floor', '最低到手价（元）', price(s.floor)) +
      `<div class="hint" id="costPreview"></div>`,
    '保存款式',
    async (d, f) => {
      const rows = (sel) =>
        $$(sel).map((row) =>
          Object.fromEntries([...row.querySelectorAll('input')].map((x) => [x.name, x.value])),
        );
      const materials = rows('#matRows .material').map((x) => ({ ...x, name: x.mat, price: x.unitPrice }));
      const variants = rows('#varRows .variant').map((x) => ({ ...x, code: x.skuCode }));
      await update(
        'save',
        { ...d, ...(edit ? base() : {}), materials, variants },
        { page: 'style', after: resetBench, files: sourceFile ? [sourceFile] : [] },
      );
    },
    true,
  );
  dlg.oninput = previewCost;
  previewCost();
}
function previewCost() {
  if (!$('#costPreview')) return;
  let total = Number(dlg.querySelector('[name=labor]').value);
  for (const row of $$('#matRows .material')) {
    const val = (k) => Number(row.querySelector('[name=' + k + ']').value);
    total += val('usage') * val('unitPrice') * (1 + val('waste') / 100);
  }
  $('#costPreview').textContent = '计划单件成本　' + money(Math.round(total * 100));
}
const batchBy = (id) => data.batches.find((b) => b.id == id);
function stageBar(b) {
  const state = ['purchase', 'ready', 'making', 'inspection', 'rework', 'closed'].indexOf(b.state);
  if (state < 0) return badge(b.state);
  return `<div class="smallFlow">${['到料', '首件', '缝制', '终检', '返修', '完成'].map((name, i) => `<span class="${state === i ? 'now' : state > i ? 'past' : ''}">${name}</span>`).join('')}</div>`;
}
function factoryPage() {
  const active = data.batches.filter((b) => !['closed', 'cancelled'].includes(b.state)),
    t = report().total;
  return (
    header(
      '生产与质检',
      button('供应商', 'vendors', '', 'soft', 'users') +
        button('质检分析', 'tool', 'quality_report', 'soft', 'chart') +
        (st().approved && report().skus.length > 1
          ? button('分码下单', 'sizePlan', '', 'soft', 'sheet')
          : '') +
        (st().approved
          ? button('新建批次', 'plan', '', 'prime', 'plus')
          : button('先确认样衣', 'go', 'style', 'prime', 'style')),
      st().code + '　/　' + st().name,
    ) +
    `<div class="factoryStrip">${metrics([
      ['生产中批次', active.length, '未结清批次'],
      ['在制数量', t.incoming + ' 件', '含待到料和待检'],
      ['返修隔离', active.reduce((a, b) => a + b.rework, 0) + ' 件', '复检合格后入库'],
      ['逾期批次', t.overdue, '超过约定交期', t.overdue ? 'warm' : ''],
    ])}</div>` +
    panel(
      '批次进度',
      data.batches.length
        ? `<div class="batchList">${data.batches.map((b) => `<button data-act="batchOpen" data-id="${b.id}"><span><b>${h(b.number)}</b><small>${h(b.vendor + ' · ' + b.sku__code)}</small></span>${stageBar(b)}<span><b>${b.good} / ${b.qty} 件</b><small>${h(b.deadline)} 交货</small></span>${badge(b.state)}${icon('arrow')}</button>`).join('')}</div>`
        : empty(
            '当前款式没有生产批次。',
            st().approved ? button('安排生产', 'plan', '', 'soft', 'plus') : '',
            'factory',
          ),
    )
  );
}
function planForm(id) {
  if (!st().approved) return route('style');
  const s = st(),
    sku = currentSku(id);
  modal(
    '新建生产批次',
    skuPick(id) +
      inp(
        'number',
        '批号',
        s.code + '-' + data.today.replaceAll('-', '').slice(2) + '-' + fixed(data.batchCount + 1),
        'required',
      ) +
      int('qty', '本批件数', sku?.suggest || '') +
      inp('vendor', '工厂 / 班组', '', 'required') +
      inp('deadline', '交货日期', iso(data.today, s.lead_days), 'type="date" required') +
      `<div id="batchCost" class="full"></div>`,
    '下达生产',
    (d) => update('plan', { ...d, ...base() }, { page: 'factory', after: (r) => actions.batchOpen(r.batch) }),
  );
  let f = $('#dialog-form');
  f.oninput = () => {
    let n = Number(f.elements.qty.value);
    $('#batchCost').innerHTML =
      pair('预计总成本', money(n * s.cost)) +
      s.materials
        .map((m) =>
          pair(m.name, h(Math.ceil(m.usage * n * (1 + m.waste / 10000) * 1000 - 1e-6) / 1000 + m.unit)),
        )
        .join('');
  };
  f.oninput();
}
function openBatch(id) {
  const b = batchBy(id),
    state = b.state;
  const controls = floorButtons(b);
  const details = b.materials.map((m, i) => [
    h(m.name),
    h(m.need + m.unit),
    h(m.received + m.unit),
    money(m.spent),
    state === 'cancelled'
      ? badge(state)
      : +m.received < +m.need
        ? materialButtons(b, i)
        : tag('齐套', 'good'),
  ]);
  modal(
    '批号 ' + b.number,
    `<div class="full">${stageBar(b)}</div>` +
      pair('状态', badge(state)) +
      pair('生产单', h(b.work_order || b.number)) +
      pair('款式', h(b.sku__code) + ' · V' + b.revision) +
      pair('工厂 / 班组', h(b.vendor)) +
      pair('交货日期', h(b.deadline)) +
      pair('投产件数', b.qty) +
      pair('累计合格', b.good) +
      pair('返修中 / 已报废', b.rework + ' / ' + b.scrap) +
      pair(
        '首检合格率',
        ['closed', 'rework'].includes(state) ? ((100 * b.first_good) / b.qty).toFixed(1) + '%' : '待检',
      ) +
      (b.quality_hold ? tag('巡检暂停', 'warm') : '') +
      (details.length
        ? `<div class="full">${table(['物料', '需求', '实收', '成本', ''], details)}</div>`
        : '') +
      pair('本批加工与其他费用', money(b.labor * b.qty)) +
      pair('物料实收成本', money(b.materials.reduce((a, m) => a + m.spent, 0))) +
      (b.note ? desc(b.note) : '') +
      controls +
      poRows(b) +
      floorHistory(b),
    null,
    null,
    true,
  );
}
Object.assign(actions, {
  intro: (id) =>
    modal(
      ['企划', '生产质检', '素材制作', '上新审核', '订单履约', '售后复盘'][id],
      desc(
        [
          '',
          '按批次记录到料、首件、完工、返修与合格入库。',
          '用实拍素材和样衣档案，生成商品文案、主图和短片。',
          '核对证据与到手价，通过后下载上架包并登记平台回执。',
          '记录实收并锁定库存，按发货凭证结转成本。',
          '按原销售单申请售后，确认退款及合格返仓件数。',
        ][id],
      ) + addStyle(),
    ),
  new: () => designForm(),
  editStyle: () => designForm(true),
  row: (k) => {
    $('#' + k + 'Rows').insertAdjacentHTML('beforeend', k === 'var' ? variantRow() : materialRow());
    previewCost();
  },
  removeRow: (_, b) => {
    b.closest('.formRow').remove();
    previewCost();
  },
  variant: () =>
    modal(
      '新增色码',
      (st().approved ? desc('新增后会归档当前版本，原待审和通过的上架包失效。新版本需要重新封样。') : '') +
        inp('code', 'SKU 编码', '', 'required', 'full') +
        inp('color', '颜色', '', 'required') +
        inp('size', '尺码', '', 'required'),
      '添加',
      (d) => update('variant', { ...base(), ...d }, { after: resetBench }),
    ),
  sample: () =>
    modal(
      '样衣复核',
      pair('计划成本', money(st().cost)) +
        pair('到手底价', money(st().floor)) +
        desc(st().spec || '请修订款式，补齐规格') +
        select(
          'result',
          '复核结论',
          [
            [1, '确认封样'],
            [0, '退回修订'],
          ],
          1,
          'full',
        ) +
        textBox('note', '核对记录', '', 'required rows="3" placeholder="实测尺寸、工艺核对与核价依据"'),
      '确认记录',
      (d) => update('sample', { ...base(), ...d, approve: d.result === '1' }),
    ),
  plan: planForm,
  batchOpen: openBatch,
  cancelBatch: (id) =>
    modal('取消生产批次', textBox('note', '取消原因', '', 'required'), '确认取消', (d) =>
      update('batch', { id, step: 'cancel', ...d }),
    ),
  advance: (id) => {
    const b = batchBy(id),
      state = b.state;
    if (['rework', 'inspection'].includes(state)) {
      const n = state === 'rework' ? b.rework : b.qty;
      modal(
        (state === 'rework' ? '返修复检' : '成衣终检') + ' · ' + n + ' 件',
        int('good', '合格入库', '', 0, n) +
          int('rework', '隔离返修', 0, 0, n) +
          int('scrap', '报废', 0, 0, n) +
          `<div class="hint" id="checkSum">待分配 ${n} 件</div>` +
          textBox('note', '检验结论', '', 'required placeholder="缺陷位置、复检情况与凭证号"'),
        '确认入库',
        (d) => update('inspect', { id, state, ...d }, { after: () => openBatch(id) }),
      );
      let f = $('#dialog-form');
      f.oninput = () => {
        const left = n - ['good', 'rework', 'scrap'].reduce((a, k) => a + Number(f.elements[k].value), 0);
        $('#checkSum').textContent =
          left > 0 ? '待分配 ' + left + ' 件' : left < 0 ? '超出 ' + -left + ' 件' : '数量已平衡';
        f.querySelector('button[type=submit]').disabled = !!left;
      };
      f.oninput();
      return;
    }
    const start = state === 'ready';
    modal(
      start ? '首件确认' : '完工送检',
      (start ? '' : cash('labor', '实际单件加工及其他费用（元）', price(b.labor))) +
        textBox('note', start ? '首件检查记录' : '完工记录', '', 'required'),
      '确认',
      (d) => update('batch', { id, step: start ? 'start' : 'inspect', ...d }, { after: () => openBatch(id) }),
    );
  },
});
Object.assign(pages, {
  home: dashboard,
  style: stylePage,
  factory: factoryPage,
  log: () => header('操作记录', '', st()?.code || '内网版') + panel('最新 90 条', logList(data.events)),
});

actions.readStyle = () => {
  modal(
    '从工艺单建款',
    textBox(
      'source',
      '粘贴原始资料',
      '',
      'rows="7" placeholder="款号、款名、SKU 编码、颜色尺码、规格、单耗、损耗率、吊牌价等。"',
    ) +
      field(
        '或选择一份材料',
        '<input name="file" type="file" accept=".jpg,.jpeg,.webp,.png,.pdf,.csv,.xls,.xlsx,.docx,.txt,.md">',
        'full',
      ) +
      desc(
        '请先移除私人信息。仅提取已有内容，保存款式后，所选文件会归档到该款资料库。未提供的信息需要你补充。',
      ),
    '本机提取',
    async (d, f, b) => {
      const file = f.elements.file.files[0],
        label = b.innerHTML;
      if (!file && !d.source.trim()) throw Error('请上传文件或粘贴资料。');
      b.textContent = '正在本机识别…';
      try {
        let result = await act('read_style', { source: d.source }, file ? [file] : []);
        if (dlg.open && $('#dialog-form') === f) designForm(false, result, file);
      } finally {
        b.innerHTML = label;
      }
    },
  );
};

actions.versions = async () => {
  const { current, archive } = await api('versions/' + styleId);
  if (!archive.length) return notice('当前为首版。');
  modal(
    '款式版本对照 · ' + current.code,
    select(
      'archive',
      '选择旧版',
      archive.map((r) => [r.revision, 'V' + r.revision + ' · ' + when(r.created) + ' 归档']),
      archive[0].revision,
    ) +
      pair('当前', tag('V' + current.revision + ' · ' + (current.approved ? '已封样' : '待封样'), 'good')) +
      '<div class="full diff" id="versionDiff"></div>',
    null,
    null,
    true,
  );
  const field = $('#dialog-form').elements.archive;
  field.onchange = () => {
    const old = archive.find((r) => r.revision == field.value),
      a = old.definition;
    const values = (x) => ({
      款名: x.name,
      系列: x.season,
      封样记录: x.sample_note,
      规格与工艺: x.spec,
      色码: x.variants.map((v) => [v.code, v.color, v.size].filter(Boolean).join(' · ')).join('\n'),
      单件计划成本: money(x.cost),
      吊牌价: money(x.price),
      最低到手价: money(x.floor),
      物料: x.materials
        .map(
          (m) => m.name + ' ' + m.usage + m.unit + ' × ' + money(m.price) + ' · 损耗 ' + price(m.waste) + '%',
        )
        .join('\n'),
      每件加工与其他费用: money(x.labor),
      计划销量: x.target + ' 件',
      '交期 / 安全期': x.lead_days + ' 天 / ' + x.safety_days + ' 天',
    });
    const from = values(a),
      to = values(current);
    $('#versionDiff').innerHTML =
      table(
        ['项目', 'V' + a.revision, 'V' + current.revision],
        Object.keys(from).map((k) => [
          h(k),
          h(from[k] || '—'),
          '<span class="' + (to[k] !== from[k] ? 'lime' : '') + '">' + h(to[k] || '—') + '</span>',
        ]),
      ) + desc('旧版由 ' + old.archived_by__username + ' 归档。黄色标记变动内容。');
  };
  field.onchange();
};

actions.sizePlan = (mode) => {
  const s = st(),
    r = report(),
    items = r.skus;
  const rows = items.map((x) => [
    skuLabel(x),
    x.available,
    x.incoming,
    x.suggest,
    mini(
      'n' + x.id,
      x.code + ' 件数',
      mode === 'fill' ? x.suggest : 0,
      'type="number" step="1" min="0" max="100000" class="planQty"',
    ),
  ]);
  modal(
    '分码下单 · ' + s.code,
    inp(
      'number',
      '生产单号',
      s.code + '-' + data.today.replaceAll('-', '').slice(2) + '-' + fixed(data.batchCount + 1),
      'required maxlength="72"',
      'full',
    ) +
      inp('vendor', '承做工厂 / 班组', '', 'required maxlength="100"') +
      inp('deadline', '交货日期', iso(data.today, s.lead_days), 'type="date" required') +
      `<div class="bar full"><h3>按颜色尺码分批</h3><div class="buttons">${button('填入建议', 'applyQty', 'fill', 'text', 'chart') + button('清空', 'applyQty', '', 'text')}</div></div>` +
      `<div class="full sizeLines">${table(['SKU', '可售', '在制', '建议', '本次件数'], rows)}</div><div class="hint full" id="sizeBudget"></div>` +
      desc('建议基于 ' + r.from + ' 至 ' + r.to + ' 净销量。每个非零色码生成独立批号，收料和质检按批记录。'),
    '下达生产',
    (d) => {
      const lines = items
        .map((x) => ({ sku: x.id, qty: +d['n' + x.id], available: x.available, incoming: x.incoming }))
        .filter((it) => it.qty > 0);
      return update(
        'plan_many',
        { ...base(), number: d.number, deadline: d.deadline, vendor: d.vendor, lines },
        { page: 'factory', after: (r) => actions.batchOpen(r.batch) },
      );
    },
    true,
  );
  const f = $('#dialog-form');
  f.oninput = () => {
    const values = items.map((x) => Number(f.elements['n' + x.id].value));
    const total = values.reduce((a, b) => a + b, 0);
    $('#sizeBudget').textContent =
      '本次 ' +
      values.filter((x) => x > 0).length +
      ' 个批次　·　合计 ' +
      number(total) +
      ' 件　·　计划成本 ' +
      money(total * s.cost);
    f.querySelector('button[type=submit]').disabled = total <= 0;
  };
  f.oninput();
};
actions.applyQty = (mode) => {
  const f = $('#dialog-form');
  for (const x of report().skus) f.elements['n' + x.id].value = mode === 'fill' ? x.suggest : 0;
  f.oninput();
};

actions.teamTasks = async () => {
  const { rows } = await api('queues');
  const list = rows
    .map(
      (row) => `<article><div><b>${h(row.name)}</b><small>${h(row.code)}</small></div>
 <div class="buttons">${row.items.map((t) => button(t.label + ' ' + t.count, 'handoff', row.style + ':' + t.page + (t.page === 'flow' ? ':' + t.subject : ''), 'soft mini', 'up')).join('')}</div></article>`,
    )
    .join('');
  modal(
    '全店待办 · ' + rows.length + ' 款',
    list
      ? inp('query', '查找款号或名称', '', 'type="search" placeholder="搜索待办款式"', 'full') +
          `<div class="full teamTasks">${list}</div>`
      : empty('当前没有待交接单据。', '', 'check'),
    null,
    null,
    true,
  );
  if (list)
    $('#dialog-form input').oninput = (e) => {
      const str = e.target.value.trim().toLowerCase();
      for (const el of $$('.teamTasks article')) el.hidden = !el.textContent.toLowerCase().includes(str);
    };
};
actions.handoff = async (key) => {
  const [id, target, kind] = key.split(':');
  styleId = Number(id);
  allStore = false;
  resetOrders();
  resetBench();
  if (await loadState()) {
    if (target === 'flow') return actions.workScope('this', null, null, kind);
    route(target);
  }
};
