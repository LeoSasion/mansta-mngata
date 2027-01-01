'use strict';
// Receipts and evidence are attached to the source document, never inferred by the model.
const poStatus = {
  short: '余量已终止',
  pending: '采购待审',
  approved: '待供应商确认',
  ordered: '待到料',
  received: '已到齐',
  rejected: '已退回',
  cancelled: '已撤单',
};
const floorStatus = {
  progress: '车间报工',
  patrol: '过程巡检',
  stop: '暂停生产',
  clear: '解除暂停',
  repaired: '返修送复检',
  inspect: '成衣终检',
  recheck: '返修复检',
  start: '首件确认',
  finish: '完工送检',
};
const materialOrders = (id, i) =>
  data.purchases.filter((p) => p.batch_id == id && (i == null || p.position == i));
const liveOrder = (id, i) =>
  materialOrders(id, i).find((p) => ['pending', 'approved', 'ordered'].includes(p.state));
const shopChecks = (id) => data.checks.filter((c) => c.batch_id == id);
const purchaseBy = (id) => data.purchases.find((p) => p.id == id);
const refundBy = (id) => data.refunds.find((r) => r.id == id) || data.refundTodo.find((r) => r.id == id);
const optionalSelect = (name, label, arr, v = '', cls = '') =>
  field(label, `<select name="${name}">${options(arr, v)}</select>`, cls);
const evidenceLinks = (ids = [], names = {}) =>
  ids
    .map((id) =>
      link(
        names[id] || data.assets.find((a) => a.id == id)?.name || '附件 #' + id,
        fileUrl(id),
        'text mini',
        'clip',
      ),
    )
    .join('');
const evidenceInput =
  () => `<details class="full evidence"><summary>${icon('clip', 15)} 补充凭证或附件</summary>
<label class="field">上传本款资料<input type="file" name="proofFiles" multiple accept=".pdf,.txt,.jpg,.jpeg,.png,.webp,.csv,.xlsx,.docx"></label>
${data.assets.length ? `<div class="e-list">${data.assets.map((a) => `<label><input type="checkbox" name="checkedFiles" value="${a.id}"> <span>V${a.revision}　${h(a.name)}</span></label>`).join('')}</div>` : ''}</details>`;
async function readEvidence(f) {
  const ids = new FormData(f).getAll('checkedFiles').map(Number),
    fs = Array.from(f.elements.proofFiles?.files || []);
  if (ids.length + fs.length > 8) throw Error('附件最多 8 份。');
  if (fs.length) {
    const fresh = await act('upload', base(), fs);
    ids.push(...fresh.assets);
    // A retry must reuse files if validation of the business document fails.
    f.elements.proofFiles.value = '';
    for (const id of fresh.assets)
      f.insertAdjacentHTML('beforeend', `<input type="hidden" name="checkedFiles" value="${id}">`);
  }
  return [...new Set(ids)];
}
function materialButtons(b, i) {
  const key = b.id + ':' + i,
    p = liveOrder(b.id, i);
  if (p)
    return (
      button(poStatus[p.state], 'purchaseOpen', p.id, 'soft mini') +
      (p.state === 'ordered' ? button('按单收料', 'receive', key, 'prime mini') : '')
    );
  return button('申请采购', 'buy', key, 'soft mini') + button('现料领用', 'receive', key, 'text mini');
}
function poRows(b) {
  const rows = materialOrders(b.id),
    delivered = b.materials.flatMap((m) =>
      (m.receipts || []).map((r) => [
        h(m.name),
        h(r.ref),
        h(r.qty + m.unit),
        money(r.paid),
        h(purchaseBy(r.purchase)?.number || '现料'),
      ]),
    );
  return (
    (rows.length
      ? line('采购履历') +
        `<div class="full">${table(
          ['单号', '供应商', '物料', '核准总额', '进度'],
          rows.map((p) => [
            h(p.number),
            h(p.supplier),
            h(b.materials[p.position].name),
            money(p.amount),
            button(poStatus[p.state], 'purchaseOpen', p.id, 'soft mini'),
          ]),
        )}</div>`
      : '') +
    (delivered.length
      ? line('签收明细') +
        `<div class="full">${table(['物料', '凭证', '数量', '成本', '来源'], delivered)}</div>`
      : '')
  );
}
function floorButtons(b) {
  const c = (kind, title, type = 'soft') =>
    button(title || floorStatus[kind], 'checkpoint', b.id + ':' + kind, type);
  const go = (title) => button(title, 'advance', b.id, 'prime', 'arrow');
  let out = '';
  if (b.state === 'ready') out = go('确认首件并开工');
  if (b.state === 'making') {
    if (b.quality_hold) out = tag('生产已暂停', 'warm') + (canReview() ? c('clear', null, 'prime') : '');
    else
      out =
        (b.reported === 0 || b.reported === b.qty ? go('完工送检') : '') +
        (b.reported < b.qty
          ? c('progress', '报工 ' + b.reported + '/' + b.qty, b.reported ? 'prime' : 'soft')
          : '') +
        (canReview() ? c('patrol') + c('stop', null, 'text') : '');
  }
  if (b.state === 'rework' && shopChecks(b.id)[0]?.kind !== 'repaired')
    out = c('repaired', '返修完成，送复检', 'prime');
  else if (['inspection', 'rework'].includes(b.state))
    out = canReview() ? go(b.state === 'inspection' ? '登记终检' : '返修复检') : tag('待复核人检查', 'warm');
  if (
    canReview() &&
    ['purchase', 'ready'].includes(b.state) &&
    !b.materials.some((m) => m.spent) &&
    !materialOrders(b.id).some((p) => ['pending', 'approved', 'ordered'].includes(p.state))
  )
    out += button('取消批次', 'cancelBatch', b.id, 'text');
  if (canReview() && !['closed', 'cancelled'].includes(b.state))
    out += button('调整交期', 'reschedule', b.id, 'text', 'edit');
  return `<div class="buttons full">${out}${link('下载生产单', '/api/production/' + b.id)}${button('查看流转', 'sourceTrail', 'batch:' + b.id, 'text', 'flow')}</div>`;
}
function floorHistory(b) {
  let checks = shopChecks(b.id);
  if (!checks.length) return '';
  return (
    line('车间记录 · ' + b.reported + ' / ' + b.qty + ' 件完工') +
    `<div class="full caseLog">${checks.map((c) => `<div><small>${h(when(c.created))}　${h(c.actor__username)}　${h(c.ref)}</small><b>${h(floorStatus[c.kind] || c.kind)}　${c.count ? c.count + ' 件' : ''} ${['patrol', 'stop'].includes(c.kind) ? ' · 缺陷 ' + c.defects + ' 件' : ''}</b><p>${h(c.note)}</p>${evidenceLinks(c.files)}</div>`).join('')}</div>`
  );
}
Object.assign(actions, {
  buy: (key) => {
    const [id, i] = key.split(':'),
      b = batchBy(id),
      m = b.materials[i],
      left = +(m.need - m.received).toFixed(3);
    modal(
      '申请采购 · ' + m.name,
      pair('采购数量', h(left + m.unit)) +
        pair('对应批号', h(b.number)) +
        inp(
          'number',
          '采购单号',
          'CG-' + id + '-' + (+i + 1) + '-' + (materialOrders(id, i).length + 1),
          'maxlength="80" required',
        ) +
        field(
          '供应商',
          `<input required name="supplier" list="suppliers" maxlength="120" placeholder="选择已准入或填写临时供应商"><datalist id="suppliers">${data.vendors
            .filter((v) => v.state === 'approved')
            .map((v) => `<option value="${h(v.name)}">${h(v.category)}</option>`)
            .join('')}</datalist>`,
        ) +
        cash('amount', '本次采购总额（元）', price(Math.round(m.price * left)), 'min="0.01" required') +
        inp(
          'deadline',
          '预计到货日期',
          b.deadline,
          `type="date" min="${data.today}" max="${b.deadline}" required`,
        ) +
        desc('财务审核通过后，采购员登记供应商确认单号。系统不会自动对外下单。'),
      '提交采购申请',
      (d) => update('buy', { id, index: i, ...d }, { after: (r) => actions.purchaseOpen(r.purchase) }),
    );
  },
  purchaseOpen: (id) => {
    const p = purchaseBy(id);
    if (!p) throw Error('请刷新并在对应批次打开采购单。');
    const b = batchBy(p.batch_id),
      m = b.materials[p.position],
      audit = p.state === 'pending' && canReview(),
      post = p.state === 'approved',
      received = (m.receipts || []).filter((r) => r.purchase == id);
    modal(
      p.number + ' · ' + poStatus[p.state],
      pair('生产批号', button(b.number, 'batchOpen', b.id, 'text mini', 'up')) +
        pair('申请人', h(p.creator__username)) +
        pair('供应商', h(p.supplier)) +
        pair('预计到货', h(p.deadline)) +
        pair(m.name + ' · 数量', h(+p.quantity + m.unit)) +
        pair('总额', money(p.amount)) +
        (p.note ? desc('审核记录　' + p.note) : '') +
        (p.evidence ? desc('供应商确认单号　' + p.evidence) : '') +
        (received.length
          ? desc('收料凭证　' + received.map((r) => r.ref + '（' + r.qty + m.unit + '）').join('、'))
          : '') +
        (p.state === 'short'
          ? desc(
              '未交余量已终止 · ' +
                p.closure.by +
                ' · ' +
                when(p.closure.at) +
                '　' +
                p.closure.proof +
                '　' +
                p.closure.note,
            )
          : '') +
        (audit
          ? select(
              'decision',
              '采购复核',
              [
                [1, '批准采购'],
                [0, '退回申请'],
              ],
              1,
            ) + inp('note', '审核记录', '', 'required')
          : post
            ? inp('proof', '供应商确认单号', '', 'required maxlength="200"', 'full')
            : '') +
        `<div class="buttons full">${p.state === 'ordered' ? button('按单收料', 'receive', b.id + ':' + p.position, 'prime') : ''}${canReview() && ['pending', 'approved', 'ordered'].includes(p.state) && !received.length ? button('撤销采购', 'cancelPO', p.id, 'text') : ''}${canReview() && p.state === 'ordered' && received.length ? button('结束未交余量', 'stopSupply', p.id, 'text') : ''}${button('查看流转', 'sourceTrail', 'buy:' + id, 'text', 'flow')}</div>`,
      audit ? '确认复核' : post ? '登记供应商回执' : null,
      (d) =>
        update(
          audit ? 'buy_review' : 'buy_post',
          { ...d, id, approve: d.decision === '1' },
          { after: () => actions.purchaseOpen(id) },
        ),
    );
  },
  reschedule: (id) => {
    const b = batchBy(id);
    modal(
      '调整生产交期 · ' + b.number,
      pair('原交期', h(b.deadline)) +
        inp('deadline', '新交期', b.deadline, `type="date" required min="${data.today}"`) +
        textBox('note', '改期依据 / 工厂确认记录', '', 'maxlength="380" required') +
        desc('本批生产单及关联上新任务保留变更记录。渠道目标日保持不变。'),
      '确认改期',
      (d) => update('reschedule', { ...d, id, before: b.deadline }, { after: () => actions.batchOpen(id) }),
    );
  },
  stopSupply: (id) => {
    const p = purchaseBy(id),
      b = batchBy(p.batch_id),
      m = b.materials[p.position];
    const rows = m.receipts.filter((r) => r.purchase == id);
    const spent = rows.reduce((a, x) => a + x.paid, 0);
    modal(
      '结束未交余量 · ' + p.number,
      pair('已收实际金额', money(spent)) +
        pair('剩余缺口', h(+(m.need - m.received).toFixed(3) + m.unit)) +
        inp('proof', '供应商终止回执', '', 'required maxlength="180"', 'full') +
        textBox('note', '终止原因', '', 'required maxlength="450"') +
        desc('本批已签收的数量和成本保留。结束后可对余量另采或从现料领用。'),
      '确认结束余量',
      (d) =>
        update(
          'stop_supply',
          { ...d, id, count: rows.length, spent, last: rows.at(-1).ref },
          { after: () => actions.batchOpen(b.id) },
        ),
    );
  },
  cancelPO: (id) =>
    modal('撤销采购', textBox('note', '撤销依据或供应商回执', '', 'required'), '确认撤销', (d) =>
      update('buy_cancel', { ...d, id }, { after: () => openBatch(purchaseBy(id).batch_id) }),
    ),
  receive: (key) => {
    const [id, i] = key.split(':'),
      b = batchBy(id),
      m = b.materials[i],
      left = Number((m.need - m.received).toFixed(3)),
      p = liveOrder(id, i);
    if (p && p.state !== 'ordered') return actions.purchaseOpen(p.id);
    const balance = p
      ? p.amount - (m.receipts || []).filter((r) => r.purchase === p.id).reduce((n, r) => n + r.paid, 0)
      : Math.round(m.price * left);
    modal(
      (p ? '按单收料' : '现料领用') + ' · ' + m.name,
      (p ? desc(p.number + '　' + p.supplier + '　余额 ' + money(balance)) : '') +
        inp(
          'qty',
          '本次实收（' + m.unit + '）',
          left,
          `type="number" step="0.001" min="0.001" max="${left}" required`,
        ) +
        cash('paid', '本次成本合计（元）', price(balance), 'min="0.01" required') +
        inp('ref', p ? '收料凭证号' : '领用凭证号', '', 'required', 'full') +
        desc(
          p
            ? '支持分批收料。末次收料时，累计成本必须与审批金额一致。'
            : '仅用于现有库存物料，按领用成本计入批次。',
        ),
      p ? '确认到货' : '确认领用',
      (d) =>
        update(
          'receive',
          { id, index: i, purchase: p?.id, own_stock: !p, ...d },
          { after: () => openBatch(id) },
        ),
    );
    const f = $('#dialog-form');
    f.elements.qty.oninput = () =>
      (f.elements.paid.value = price(
        Math.round((p ? balance / left : m.price) * Number(f.elements.qty.value)),
      ));
  },
  checkpoint: (key) => {
    const [id, kind] = key.split(':'),
      b = batchBy(id),
      count = b.qty - b.reported,
      qc = ['patrol', 'stop'].includes(kind);
    modal(
      floorStatus[kind] + ' · ' + b.number,
      (qc
        ? int('qty', '抽查件数', '', 1, b.qty) + int('defects', '缺陷件数', 0, 0, b.qty)
        : kind === 'progress'
          ? int('qty', '本次完工件数', count, 1, count) + pair('已报工', b.reported + ' 件')
          : desc(
              kind === 'repaired'
                ? '将 ' + b.rework + ' 件返修品交给品质人员复检。'
                : '请先核对暂停原因和改正记录。',
            )) +
        inp('ref', '凭证号 / 工单号', '', 'required maxlength="100"', 'full') +
        textBox('note', kind === 'progress' ? '工序与班组' : '处理记录', '', 'required rows="3"') +
        evidenceInput(),
      '确认' + floorStatus[kind],
      async (d, f) =>
        update(
          'checkpoint',
          {
            id,
            kind,
            qty: d.qty,
            defects: d.defects,
            ref: d.ref,
            note: d.note,
            files: await readEvidence(f),
          },
          { after: () => openBatch(id) },
        ),
    );
  },
  receiveReturn: (id) => {
    const r = refundBy(id);
    modal(
      '退件验收 · ' + r.ref,
      desc(r.sale__sku__code + '　申请 ' + r.qty + ' 件　' + r.reason) +
        int('qty', '实际签收件数', '', 1, r.qty) +
        int('good', '可再售件数', '', 0, r.qty) +
        inp('proof', '仓库签收凭证', '', 'required', 'full') +
        textBox('note', '验货与隔离记录', '', 'required rows="3"') +
        evidenceInput() +
        desc('实收件数不符请先挂起核对。良品在财务登记实退后回库。'),
      '提交验收',
      async (d, f) =>
        update(
          'receive_return',
          { id, qty: d.qty, good: d.good, proof: d.proof, note: d.note, files: await readEvidence(f) },
          { after: () => actions.refundView(id) },
        ),
    );
  },
  rejectBeforeReturn: (id) =>
    modal('驳回退件申请', inp('proof', '驳回依据', '', 'required', 'full'), '确认驳回', (d) =>
      update('settle', { id, approve: false, ...d }),
    ),
});

const vendorNames = { pending: '待准入', approved: '已准入', rejected: '已退回', paused: '已停用' };
const markLabels = { '': '无标记', watch: '跟进', urgent: '优先', block: '暂停发货' };
const vendorBy = (id) => data.vendors.find((v) => v.id == id);
function vendorPanel() {
  modal(
    '供应商档案',
    `<div class="buttons full">${button('登记供应商', 'vendorEdit', '', 'prime', 'plus') + button('采购核对', 'tool', 'material', 'soft', 'chart')}</div>` +
      `<div class="full">${table(
        ['供应商', '品类', '供货周期', '状态', ''],
        data.vendors.map((v) => [
          h(v.name),
          h(v.category),
          v.lead_days + ' 天',
          tag(vendorNames[v.state], v.state === 'approved' ? 'good' : 'warm'),
          button('查看', 'vendorView', v.id, 'soft mini', 'arrow'),
        ]),
        '暂无供应商档案。',
      )}</div>` +
      desc('档案全店共用，准入按发起款式留痕。已登记但未准入或暂停供货的供应商，不能新增采购。'),
    null,
    null,
    true,
  );
}
Object.assign(actions, {
  vendors: vendorPanel,
  vendorEdit: (id) => {
    const v = vendorBy(id) || {};
    modal(
      id ? '修订供应商 · ' + v.name : '登记供应商',
      (id ? '' : inp('name', '供应商全称', '', 'required', 'full')) +
        inp('category', '品类', v.category, 'required') +
        int('lead_days', '供货周期（天）', v.lead_days || 7, 1, 730) +
        textBox('evidence', '供货能力与评估依据', v.evidence, 'required rows="4"') +
        desc('提交或修订后需重新确认准入。'),
      '提交复核',
      (d) =>
        update(
          'vendor',
          { ...base(), action: id ? 'edit' : 'new', id, version: v.version, ...d },
          { after: (r) => actions.vendorView(r.vendor) },
        ),
    );
  },
  vendorView: (id) => {
    const v = vendorBy(id);
    if (!v) throw Error('请选择有效供应商。');
    const can = canReview() && v.state === 'pending';
    modal(
      v.name + ' · ' + vendorNames[v.state],
      pair('供货周期', v.lead_days + ' 天') +
        pair('品类', h(v.category)) +
        desc(v.evidence) +
        (v.note ? desc('复核意见　' + v.note) : '') +
        `<div class="buttons full">${button('返回档案', 'vendors', '', 'text')}${canReview() || v.state === 'rejected' ? button('修订', 'vendorEdit', id, 'soft', 'edit') : ''}${canReview() && v.state === 'approved' ? button('停用', 'pauseVendor', id, 'text') : ''}${button('流转记录', 'sourceTrail', 'vendor:' + id, 'text', 'flow')}</div>` +
        (can
          ? select('action', '复核结论', [
              ['accept', '准入'],
              ['reject', '退回'],
            ]) + inp('note', '依据', '', 'required')
          : ''),
      can ? '确认复核' : null,
      (d) => update('vendor', { ...d, id, version: v.version }, { after: vendorPanel }),
    );
  },
  pauseVendor: (id) => {
    const v = vendorBy(id);
    modal('停用供应商 · ' + v.name, textBox('note', '停用原因', '', 'required'), '确认停用', (d) =>
      update('vendor', { id, action: 'pause', version: v.version, ...d }, { after: vendorPanel }),
    );
  },
  orderNote: (id) => {
    const o = saleBy(id);
    modal(
      '订单标记 · ' + o.ref,
      select(
        'flag',
        '内部标记',
        Object.entries(markLabels).filter(([k]) => k !== 'block' || o.state === 'reserved'),
        o.flag,
        'full',
      ) +
        textBox('note', '跟进备注', o.memo, 'required rows="3"') +
        desc('暂停发货后，仅复核人可解除。标记仅对本机操作生效。'),
      '保存标记',
      async (d) => {
        await update(
          'mark_order',
          { ...d, id, version: o.mark_version },
          {
            after: async () => {
              await loadState({ subject: 'sale', ref: id });
              actions.saleView(id);
            },
          },
        );
      },
    );
  },
  notifyResult: (id) => {
    const r = refundBy(id);
    modal(
      '售后回查 · ' + r.ref,
      desc('记录已经发生的沟通或无需联系的依据。系统不会向客户发送消息。') +
        select(
          'kind',
          '处理情况',
          ['平台已通知', '人工已回访', '无需触达'].map((v) => [v, v]),
          '',
          'full',
        ) +
        textBox('note', '处理回执或原因', '', 'required rows="3"'),
      '确认回查',
      (d) => update('followup', { ...d, id }, practiceSales.isOrder(r) ? { after: () => practiceSales.focus('sale', r.sale_id) } : {}),
    );
  },
  refundReply: (id) => {
    const r = refundBy(id);
    setTool(
      'qa',
      '针对顾客反馈「' +
        r.reason +
        '」，起草售后回复。当前状态为' +
        (r.state === 'pending'
          ? r.inspection?.proof
            ? '仓库已签收，尚未确认实退'
            : '申请待处理'
          : r.state === 'settled'
            ? '已登记实退，到账仍以平台为准'
            : '申请未通过') +
        '。请勿承诺未确认的时间或补偿。',
    );
  },
});
