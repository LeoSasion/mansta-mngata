'use strict';
const listingBy = (id) => data.listings.find((x) => x.id == id);
const signedMedia = (a) => !a.generated_by_id || a.generated_by__status === 'accepted';
const images = () =>
  data.assets.filter((a) => a.mime.startsWith('image/') && a.revision === st().revision && signedMedia(a));
const choicePics = (ids = [], rows = images()) =>
  `<div class="picChoices full">${rows
    .map(
      (a) =>
        `<label class="pickPhoto"><input type="checkbox" value="${a.id}" name="asset" ${ids.includes(a.id) ? 'checked' : ''}><img loading="lazy" src="${fileUrl(a.id, true)}" alt="${h(a.name)}"><small>${a.revision !== st().revision ? '旧版 V' + a.revision + ' · ' : ''}${h(a.name)}</small><b class="picOrder"></b></label>`,
    )
    .join('')}</div>`;
function store() {
  const s = st();
  const listings = data.listings
    .map(
      (l) =>
        `<article class="package"><img src="${fileUrl(l.assets[0], true)}" alt="主图"><div class="flex"><small>${h(l.channel)}　/　V${l.revision}　·　${when(l.created)}</small><h3>${h(l.title)}</h3><p>${money(l.price)}　·　${l.assets.length} 张图　${h(l.reference)}</p></div>${badge(l.state)}${button('查看', 'listingView', l.id, 'soft', 'arrow')}</article>`,
    )
    .join('');
  return (
    header(
      '渠道上新',
      button('全部计划', 'launchList', '', 'text', 'flow') +
        button('发起上新', 'launchStart', '', 'soft', 'plus') +
        button('宣传检查', 'tool', 'claims', 'soft', 'ai') +
        button('制作上架包', 'listing', '', 'prime', 'plus'),
      s.code + '　/　' + s.name,
    ) +
    (data.launches.length
      ? releaseCard(data.launches[0])
      : `<section class="release">${[
          ['style', s.approved ? '已封样' : '核对样衣'],
          ['ai', data.signed_count + ' 张图片'],
          ['stock', report().total.available + ' 件可售'],
          ['price', '底价 ' + money(s.floor)],
        ]
          .map(
            ([k, t]) =>
              `<button data-act="${k === 'price' ? 'tool' : 'go'}" data-id="${k}">${icon(k === 'price' ? 'shield' : nav[k][1])}<b>${h(t)}</b>${icon('up', 14)}</button>`,
          )
          .join('')}</section>`) +
    panel(
      '上新记录',
      listings ||
        empty(
          '提交图文和渠道价格，复核后下载上架包。',
          button('起草详情页', 'tool', 'detail', 'soft', 'ai'),
          'store',
        ),
    ) +
    desc('在渠道后台完成发布后，回来登记平台商品编号。本机不会直接修改外部店铺。')
  );
}
async function listingForm(draft = {}, handoff = null) {
  await includeAssets();
  if (!st().approved)
    return modal(
      '样衣还未确认',
      desc('先核对款式规格、单件成本和到手底价。') + button('查看款式', 'go', 'style', 'prime', 'style'),
    );
  if (!images().length)
    return modal(
      '还没有商品图',
      desc('上传实拍照片，或到工作台复核并采纳本版商品图。') +
        data.assets
          .filter(
            (a) =>
              a.revision === st().revision &&
              a.mime.startsWith('image/') &&
              a.generated_by__status === 'done',
          )
          .slice(0, 1)
          .map((a) =>
            button('查看待复核图 #' + a.generated_by_id, 'showJob', a.generated_by_id, 'soft', 'shield'),
          )
          .join('') +
        button('进入商品图工作台', 'tool', 'photo', 'prime', 'photo') +
        (canReview() && data.assets.some((a) => a.revision !== st().revision && a.mime.startsWith('image/'))
          ? button('复核旧版素材', 'reuseMedia', '', 'soft', 'check')
          : ''),
    );
  const approved = data.approvals.filter((j) => j.task === 'detail');
  const picks = (draft.assets || []).filter((id) => images().some((a) => a.id === id));
  const useCopy = approved.length
    ? `<div class="full draftBox"><select aria-label="已采纳的详情稿" name="copyChoice">${options(
        approved.map((j) => [j.id, '#' + j.id + '　' + when(j.created) + '　' + j.creator__username]),
        draft.source_job_id,
      )}</select><button type="button" class="btn soft mini" id="pullCopy">${icon('ai', 16)}载入已采纳详情</button></div>`
    : '';
  modal(
    handoff ? '交付图文 · ' + handoff.channel : '制作上架包',
    (handoff
      ? `<div class="buttons full">${button('本机起草详情', 'launchAI', handoff.id, 'soft', 'ai')}${button('制作商品图', 'tool', 'photo', 'soft', 'photo')}${openStage(handoff, 'artwork')}</div>`
      : inp('channel', '渠道 / 店铺', draft.channel, draft.launch_id ? 'required readonly' : 'required') +
        cash('price', '活动到手价（元）', price(draft.price ?? st().price)) +
        cash('fee', '渠道费率（%）', price(draft.fee_bp ?? 0)) +
        cash('shipping', '单件运费（元）', price(draft.shipping ?? 0)) +
        `<div id="marginCheck" class="full hint"></div>`) +
      useCopy +
      inp('title', '商品标题', draft.title, 'required maxlength="120"', 'full') +
      textBox('body', '商品详情', draft.body, 'required rows="6" maxlength="12000"') +
      (handoff
        ? ''
        : textBox(
            'evidence',
            '宣传依据（有功能性描述时填写）',
            draft.evidence,
            'rows="2" placeholder="检测报告编号、样衣测量记录等"',
          )) +
      line('商品图 · 按点选顺序排列，首张为主图，最多 12 张') +
      mediaBar() +
      optionalSelect(
        'video',
        '附加短片',
        [
          ['', '不附加'],
          ...data.assets
            .filter((a) => a.mime === 'video/mp4' && a.revision === st().revision && signedMedia(a))
            .map((a) => [a.id, a.name]),
        ],
        draft.video_id,
        'full',
      ),
    handoff ? '确认交付' : '提交复核',
    (d, f) =>
      handoff
        ? submitLaunch(handoff, 'content', { ...d, assets: picks, job: source })
        : update(
            'listing',
            {
              ...base(),
              ...d,
              assets: picks,
              source_job: source,
              launch: draft.launch_id,
              replaces: draft.state === 'rejected' && draft.revision === st().revision ? draft.id : null,
            },
            { page: 'store' },
          ),
    true,
  );
  let source = draft.revision && draft.revision !== st().revision ? null : draft.source_job_id || null;
  if ($('#pullCopy'))
    $('#pullCopy').onclick = async (e) => {
      const b = e.currentTarget;
      try {
        b.disabled = true;
        const job = await api('job/' + f.elements.copyChoice.value);
        if (
          !b.isConnected ||
          job.status !== 'accepted' ||
          job.style_id !== styleId ||
          job.revision !== st().revision
        )
          return;
        if (
          (f.elements.title.value || f.elements.body.value) &&
          !confirm('用这篇已采纳的稿件替换当前标题和正文吗？')
        )
          return;
        f.elements.title.value = job.result.title || '';
        f.elements.body.value = job.result.body || '';
        source = job.id;
        $('#pullCopy').textContent = '已载入 #' + job.id;
      } catch (error) {
        showError(error);
      } finally {
        b.disabled = false;
      }
    };
  const showOrder = () =>
    $$('#dialog-form .pickPhoto').forEach((label) => {
      const i = picks.indexOf(+label.querySelector('input').value);
      label.querySelector('.picOrder').textContent = i === 0 ? '主图' : i > 0 ? String(i + 1) : '';
    });
  browseMedia(images(), picks, (rows) => choicePics(picks, rows), showOrder);
  fSetup();
  function fSetup() {
    $('#dialog-form').onchange = (e) => {
      if (e.target.name !== 'asset') return;
      let id = Number(e.target.value),
        idx = picks.indexOf(id);
      if (idx !== -1) picks.splice(idx, 1);
      if (e.target.checked) picks.push(id);
      showOrder();
    };
    showOrder();
  }
  let f = $('#dialog-form');
  if (handoff) return;
  f.oninput = () => {
    let x = formData(f),
      cost = Math.max(
        st().cost,
        ...report()
          .skus.filter((s) => s.stock > 0)
          .map((s) => s.cost),
      );
    let profit =
      Math.round(x.price * 100) - Math.round(x.price * x.fee) - Math.round(x.shipping * 100) - cost;
    let msg =
      profit < 0 || Math.round(x.price * 100) < st().floor || Math.round(x.price * 100) > st().price
        ? ' · 请调整价格'
        : '';
    $('#marginCheck').textContent =
      '底价 ' + money(st().floor) + '　成本参考 ' + money(cost) + '　预计单件贡献 ' + money(profit) + msg;
    $('#marginCheck').classList.toggle('warm', !!msg);
  };
  f.oninput();
}
function viewListing(id) {
  const l = listingBy(id);
  let ok = ['approved', 'posted'].includes(l.state) && l.revision === st().revision;
  modal(
    l.channel + ' · ' + names[l.state],
    pair('到手价', money(l.price)) +
      pair('当前预计贡献', money(l.margin)) +
      `<div class="full previews">${l.assets.map((i) => `<button type="button" data-act="viewAsset" data-id="${i}"><img src="${fileUrl(i, true)}" alt="上架图"></button>`).join('')}</div>` +
      (l.video_id
        ? `<video controls preload="metadata" class="full caseMovie" src="${fileUrl(l.video_id)}"></video>`
        : '') +
      (l.replaces_id ? desc('替代退回稿 #' + l.replaces_id) : '') +
      button('查看流转', 'sourceTrail', 'listing:' + l.id, 'text', 'flow') +
      (l.launch_id ? button('查看上新计划', 'launchDetail', l.launch_id, 'soft', 'flow') : '') +
      (l.source_job_id ? desc('参考文稿　AI 工作台 #' + l.source_job_id) : '') +
      line(l.title) +
      `<p class="prose full">${h(l.body)}</p>` +
      desc(
        (l.flags.length ? '待核实词 ' + l.flags.join('、') + '　' : '') + '依据 ' + (l.evidence || '未提供'),
      ) +
      (l.note ? desc('复核记录　' + l.note) : '') +
      (l.reference ? desc('上架回执　' + l.reference) : '') +
      `<div class="buttons full">${ok ? link('下载上架包', '/api/package/' + l.id, 'prime') : ''}${l.state === 'approved' ? button('登记上架回执', 'posted', id, 'soft', 'check') : ''}
 ${l.state !== 'pending' && (!l.launch_id || l.state === 'rejected') ? button('复制修订', 'listing', id, 'text', 'copy') : ''}</div>` +
      (l.state === 'pending' && canReview()
        ? select(
            'decision',
            '复核结论',
            [
              [1, '通过'],
              [0, '退回'],
            ],
            1,
          ) + inp('note', '复核记录', '', 'required')
        : ''),
    l.state === 'pending' && canReview() ? '确认复核' : null,
    (d) => update('review', { ...d, id, approve: d.decision === '1' }),
    true,
  );
}
function pagination(key, info) {
  const { count, page, pages } = info;
  if (pages < 2) return '';
  return `<div class="turnPages">共 ${count} 条 · ${page} / ${pages}
  <button class="btn soft mini" type="button" data-act="turnLedger" data-id="${key}:${page - 1}" ${page <= 1 ? 'disabled' : ''}>上一页</button>
  <button class="btn soft mini" type="button" data-act="turnLedger" data-id="${key}:${page + 1}" ${page >= pages ? 'disabled' : ''}>下一页</button></div>`;
}
actions.turnLedger = async (k) => {
  const [ledger, n] = k.split(':');
  if (ledger === 'sale') orderPage = Number(n);
  else refundPageNo = Number(n);
  if (await loadState()) {
    render();
    $('.main .panel')?.scrollIntoView({ block: 'start' });
  }
};
function stockPage() {
  let r = report(),
    t = r.total;
  const tabs = Object.entries({ orders: '销售订单', inventory: '库存盘点', moves: '出入库流水' })
    .map(([k, n]) => button(n, 'stockTab', k, k === ledgerTab ? 'on' : ''))
    .join('');
  let body;
  if (ledgerTab === 'orders') {
    body =
      `<form id="orderQuery" class="inlineForm"><input type="search" aria-label="查询订单" name="q" placeholder="订单号、SKU 或店铺" value="${h(orderFilter)}"><button class="btn soft" type="submit">${icon('search')}查询</button>${sessionInfo.practice ? button('跟单练习', 'practiceOrders', '', 'text') : ''}</form>${pagination('sale', data.order_info)}` +
      table(
        ['订单 / 店铺', 'SKU', '件数', '实收', '费用', '日期', '状态', ''],
        data.sales.map((x) => [
          `<b>${h(x.ref)}</b><small>${h(x.channel)} · ${x.source === 'local' ? '本机' : x.source === 'file' ? '待发货导入' : '历史导入'}</small>`,
          h(x.sku),
          x.qty,
          money(x.amount),
          money(x.fees),
          h(x.day),
          badge(x.state) + (x.flag ? tag(markLabels[x.flag], 'warm') : ''),
          x.state === 'reserved'
            ? button('查看', 'saleView', x.id, 'text mini') +
              (x.flag === 'block' ? '' : button('发货', 'ship', x.id, 'prime mini'))
            : button('查看', 'saleView', x.id, 'soft mini'),
        ]),
        orderFilter ? '找不到该单据。' : '还没有销售订单。',
      ) +
      desc('待发货优先。查询仅筛选当前列表，导出按复盘页所选日期统计。');
  } else if (ledgerTab === 'inventory') {
    body = table(
      ['SKU', '实存', '锁定', '可售', '单位成本', '库存金额', ''],
      r.skus.map((x) => [
        skuLabel(x),
        x.stock,
        x.reserved + (x.external_hold ? '（外部 ' + x.external_hold + '）' : ''),
        x.available,
        money(x.cost),
        money(x.value),
        canReview() ? button('盘点', 'adjust', x.id, 'soft mini') : '',
      ]),
    );
  } else {
    body = table(
      ['时间', 'SKU', '变动', '单号', '件数', '金额', '结存', '经手人'],
      data.movements.map((x) => [
        when(x.created),
        h(x.sku__code),
        h(x.reason),
        h(x.ref),
        x.delta > 0 ? '+' + x.delta : x.delta,
        money(x.value),
        x.balance,
        h(x.actor__username),
      ]),
    );
  }
  return (
    header(
      '库存与订单',
      (ledgerTab === 'orders'
        ? (canReview() ? button('接入新订单', 'intake', 'reserve', 'soft', 'import') : '') +
          button('批量出库', 'intake', 'dispatch', 'soft', 'stock')
        : '') +
        link('导出', exportUrl({ orders: 'sale', moves: 'movement', inventory: 'stock' }[ledgerTab])) +
        button('登记销售', 'sale', '', 'prime', 'plus'),
      st().code + '　/　' + st().name,
    ) +
    `<section class="strip">${metrics([
      ['实存', t.stock + ' 件', '库存金额 ' + money(t.value)],
      ['已锁定', t.reserved + ' 件', '含来源系统占用'],
      ['可售', t.available + ' 件', '实存减锁定'],
      ['在制', t.incoming + ' 件', '未检合格不计入可售'],
    ])}</section>
 <section class="panel"><div class="tabs">${tabs}</div>${body}</section>`
  );
}
function saleBy(id) {
  let o = data.sales.find((f) => f.id == id);
  if (o) return o;
  const item = data.pendingSales.find((s) => s.id == id);
  if (item) return { ...item, sku: item.sku__code };
  throw Error('当前订单状态已更新，请刷新核对。');
}
function orderForm() {
  if (!report().total.available)
    return modal(
      '当前没有可售库存',
      desc('生产质检入库或录入期初盘点后，再登记销售。') +
        button('去生产质检', 'go', 'factory', 'prime', 'factory') +
        button('库存盘点', 'stockTab', 'inventory', 'soft', 'stock'),
    );
  modal(
    '登记已收款订单',
    skuPick('', true) +
      inp('channel', '店铺或渠道', '', 'required') +
      inp('ref', '订单号', '', 'required') +
      inp('line', '明细编号（选填）', '', 'placeholder="默认使用 SKU"') +
      inp('day', '下单日期', data.today, `type="date" max="${data.today}" required`) +
      int('qty', '销售件数', 1) +
      cash('amount', '本行实收合计（元）', price(st().price)) +
      cash('fees', '本行费用合计（元）', 0) +
      `<div class="hint" id="orderCalc"></div>` +
      desc('多件商品请填本行实收合计，同一订单可按明细编号分行登记。登记后锁库，确认发货后结转成本。'),
    '确认锁库',
    (d) =>
      update('order', d, {
        after: async () => {
          if (orderFilter || orderPage !== 1) {
            resetOrders();
            await loadState();
          }
          ledgerTab = 'orders';
          render();
        },
      }),
  );
  let f = $('#dialog-form');
  f.oninput = (e) => {
    let k = f.elements;
    if (e?.target.name === 'qty') k.amount.value = price(st().price * Number(k.qty.value));
    $('#orderCalc').textContent = '本行最低实收 ' + money(st().floor * Number(k.qty.value));
  };
  f.oninput();
}
function refundPage() {
  return (
    header(
      '售后处理',
      link('导出', exportUrl('refund')) +
        (canReview()
          ? button('逐笔登记实退', 'settleQueue', '', 'soft', 'check') +
            button('接入售后', 'intake', 'request', 'soft', 'import')
          : '') +
        button('从原单申请', 'stockTab', 'orders', 'prime', 'refund'),
      st().code + '　/　' + st().name,
    ) +
    panel(
      '售后记录',
      pagination('refund', data.refund_info) +
        table(
          ['售后单号', '原订单', 'SKU', '申请金额', '退货 / 回库', '原因', '状态', ''],
          data.refunds.map((x) => [
            h(x.ref),
            h(x.sale__ref),
            h(x.sale__sku__code),
            money(x.amount),
            x.qty + ' / ' + x.reinstate,
            h(x.reason),
            badge(x.state),
            button('查看', 'refundView', x.id, 'soft mini'),
          ]),
        ) +
        desc('仅退款请填 0 件。商品验收合格且确认外部退款后，按原销售成本回库。本机不发起支付。'),
      button('分析原因', 'tool', 'insight', 'text', 'ai'),
    )
  );
}
function reviewRefund(id) {
  const r = refundBy(id);
  if (!r) throw Error('当前列表已变化，请刷新后再试。');
  const receipt = r.inspection?.proof ? r.inspection : null,
    waiting = r.state === 'pending' && r.qty && !receipt,
    can = r.state === 'pending' && canReview() && !waiting;
  modal(
    '售后单 ' + r.ref,
    (practiceSales.isOrder(r) ? practiceSales.strip(waiting ? 3 : can ? 4 : 5) +
      button('回到跟单', 'resumeSale', r.sale_id, 'text', 'stock') : '') +
      pair('原订单', h(r.sale__ref)) +
      pair('SKU', h(r.sale__sku__code)) +
      pair('申请金额', money(r.amount)) +
      pair('申请退货', r.qty + ' 件') +
      (r.sale__batch__number
        ? pair(
            '实物批号',
            batchBy(r.sale__batch_id)
              ? button(r.sale__batch__number, 'batchOpen', r.sale__batch_id, 'text', 'up')
              : h(r.sale__batch__number),
          )
        : '') +
      desc(r.reason) +
      (r.followup?.kind
        ? desc(r.followup.kind + '　' + r.followup.by + ' · ' + r.followup.note)
        : r.state !== 'pending' && r.source === 'local'
          ? button('登记回查', 'notifyResult', id, 'prime', 'check')
          : '') +
      (receipt
        ? line('仓库验收 · ' + receipt.by + '　' + when(receipt.at)) +
          pair('可再售 / 隔离', receipt.good + ' / ' + (receipt.qty - receipt.good) + ' 件') +
          pair('签收凭证', h(receipt.proof)) +
          desc(receipt.note) +
          evidenceLinks(receipt.files)
        : '') +
      (waiting
        ? `<div class="buttons full">${button('签收验货', 'receiveReturn', id, 'prime', 'stock')}${canReview() ? button('驳回申请', 'rejectBeforeReturn', id, 'text') : ''}</div>`
        : '') +
      `<div class="buttons full">${button('查看流转', 'sourceTrail', 'refund:' + id, 'text', 'flow')}${button('发起品质改进', 'issueQuality', id, 'text', 'factory')}${button('生成回复', 'refundReply', id, 'text', 'ai')}</div>` +
      (can
        ? select(
            'decision',
            '处理结果',
            [
              [1, practiceSales.isOrder(r) ? '模拟回执已到，登记实退' : '已在外部退款，登记实退'],
              [0, '驳回申请'],
            ],
            1,
          ) +
          pair('确认后回库', (receipt?.good || 0) + ' 件') +
          inp('proof', practiceSales.isOrder(r) ? '模拟退款凭证号 / 驳回原因' : '外部退款凭证号 / 驳回原因', '', 'required', 'full') +
          desc(practiceSales.isOrder(r) ? '仅在本机记账。核对练习回执后，可售件才会回库。' : '确认后会记入退款并回库可售商品。请先核对平台流水，避免重复。')
        : pair('状态', badge(r.state)) + pair('凭证', h(r.receipt || '待处理'))),
    can ? '确认登记' : null,
    (d) => update('settle', { ...d, id, approve: d.decision === '1' },
      practiceSales.isOrder(r) ? { after: () => practiceSales.focus('refund', id) } : {}),
  );
}
function chart(r) {
  const width = 900,
    H = 205,
    ys = r.daily.map((x) => x.net),
    hi = Math.max(100, ...ys),
    lo = Math.min(0, ...ys);
  const x = (i) => 16 + (i / Math.max(1, ys.length - 1)) * (width - 32),
    y = (v) => H - 14 - ((v - lo) / (hi - lo)) * (H - 36);
  const pts = ys.map((v, i) => x(i) + ',' + y(v)).join(' '),
    last = ys.length - 1;
  return `<div class="salesGraph"><div class="graphReadout" aria-live="polite">${graphValue(r.daily[last])}</div><div class="graphPlot"><svg viewBox="0 0 ${width} ${H}" role="img" aria-label="每日净销售额曲线"><defs><linearGradient id="volume" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#deff20" stop-opacity=".27"/><stop offset="100%" stop-color="#deff20" stop-opacity="0"/></linearGradient></defs>
 ${[0, 0.25, 0.5, 0.75, 1].map((v) => `<line x1="0" x2="900" y1="${y(lo + v * (hi - lo))}" y2="${y(lo + v * (hi - lo))}" stroke="#aadaff22"/>`).join('')}
 <polygon fill="url(#volume)" points="${x(0)},${y(0)} ${pts} ${x(last)},${y(0)}"/>
 <polyline class="graphLine" fill="none" stroke="#eaff16" stroke-width="2" points="${pts}"/>
 <line class="dayMark" x1="${x(last)}" x2="${x(last)}" y1="12" y2="193" stroke="#dceaff70" stroke-dasharray="4 4"/>
 ${r.daily.map((d, i) => `<circle cx="${x(i)}" cy="${y(d.net)}" r="${d.net ? 4 : 2}" fill="#eaff16"><title>${d.day} · ${money(d.net)}</title></circle>`).join('')}</svg><input class="chartCursor" aria-label="移动查看每天的实收、实退和净销售" type="range" min="0" max="${last}" value="${last}"></div><div class="graphDates"><span>${r.from}</span><span>${r.to}</span></div></div>`;
}
function reviewPage() {
  const r = allStore ? data.overview : report(),
    t = r.total;
  const ranks = new Map();
  if (allStore)
    for (const row of r.skus) {
      const agg = ranks.get(row.style) || { stock: 0, sold: 0, net: 0, suggest: 0, contribution: 0 };
      for (const k of ['stock', 'sold', 'net', 'suggest']) agg[k] += row[k];
      agg.contribution =
        agg.contribution == null || row.contribution == null ? null : agg.contribution + row.contribution;
      ranks.set(row.style, agg);
    }
  const rankRows = [...ranks.entries()]
    .sort((a, b) => b[1].net - a[1].net)
    .map(([id, g]) => {
      const s = data.styles.find((v) => v.id === id);
      return [
        h(s.code),
        h(s.name),
        g.sold,
        money(g.net),
        money(g.contribution),
        g.stock,
        g.suggest,
        button('查看款式', 'choose', id, 'text', 'arrow'),
      ];
    });
  return (
    header(
      allStore ? '全店复盘' : '经营复盘',
      button(allStore ? '查看当前款' : '汇总全店', 'scope', '', 'soft', 'chart') +
        button(r.from + ' 至 ' + r.to, 'period', '', 'soft', 'log') +
        link('导出日报', exportUrl('daily')) +
        (allStore ? '' : button('补单分析', 'tool', 'replenish', 'prime', 'ai')),
      allStore ? data.styles.length + ' 款 · ' + r.skus.length + ' 个 SKU' : st().code + '　/　' + st().name,
    ) +
    `<div class="strip">${metrics([
      ['净销售额', money(t.net), `${t.orders} 单 · ${t.sold} 件`],
      ['实退金额', money(t.refund), `退回 ${t.returned} 件`],
      ['已录费用', money(t.fees), '仅含销售单录入的费用'],
      [
        '单据贡献',
        money(t.contribution),
        t.missing ? '存在缺失成本' : t.estimated ? '含商品成本估算' : '未计期间及报废费用',
      ],
    ])}</div>
 <div class="cols wideLeft">${panel('每日净销售额', chart(r), allStore ? '' : button('今日播报', 'tool', 'daily', 'text', 'ai'))}
 ${panel(
   '渠道贡献',
   table(
     ['渠道', '净销售', '贡献'],
     r.channels.map((x) => [h(x.channel), money(x.net), money(x.contribution)]),
     '本期无已发货订单。',
   ),
 )}</div>` +
    (allStore
      ? panel(
          '款式表现',
          table(['款号', '款式', '件数', '净销售', '单据贡献', '实存', '建议补单', ''], rankRows),
        )
      : panel(
          '分码补单',
          table(
            ['SKU', '销量', '退货', '可售', '在制', '覆盖天数', '建议补单', ''],
            r.skus.map((x) => [
              skuLabel(x),
              x.sold,
              x.returned,
              x.available,
              x.incoming,
              x.cover == null ? '—' : x.cover,
              `<b class="${x.suggest ? 'lime' : ''}">${x.suggest} 件</b>`,
              x.suggest && st().approved ? button('转排产', 'plan', x.id, 'soft mini') : '',
            ]),
          ) +
            desc(
              `按本期日均净销量，覆盖交期 ${st().lead_days} 天和安全期 ${st().safety_days} 天，扣除当前可售与在制，向上取整。库存为当前值。`,
            ),
          t.suggest && st().approved && r.skus.length > 1
            ? button('按建议分码下单', 'sizePlan', 'fill', 'soft', 'factory')
            : '',
        )) +
    desc('净销售按已发货订单的下单日扣除本期实退。单据贡献再减已录费用和销售成本，加回可再售退货成本。')
  );
}

const importTypes = {
  product: '商品资料',
  stock: '库存快照',
  sale: '历史销售',
  refund: '历史售后',
  reserve: '待发货订单',
  dispatch: '出库与取消回执',
  request: '待处理售后',
};
const importText = {
  product: '按款号和商品编码建立色码。已有商品保留当前资料，导入后请核实规格和底价。',
  stock:
    '按 SKU 盘点实存和价值。锁定口径默认「仅外部」，若快照含本机待发货量，请填「全部锁定」，避免重复锁库。多仓先汇总。',
  reserve:
    '已付款待发货明细。锁库方式填「新增锁定」，订单已计入快照占用时填「转入占用」。确认后创建仓储任务，不计销售。',
  dispatch:
    '按店铺、原单、明细和商品编码匹配本机待发货单。处理结果填「发货」或「取消」，须附真实凭证。发货扣库存，取消释放锁定。',
  request: '只录入待处理申请，关联已发货明细。退件先派仓库验货，仅退款交财务复核。不会自动退款或回库。',
  sale: '只计入已发货销售，不再扣库存。表格请用分摊后的货品实收。JSON 多行订单按商品金额分摊整单优惠。',
  refund: '按店铺、原订单、明细和 SKU 匹配历史销售。只计入确认实退，不再次回库。',
};
let impKind = 'product',
  preview = null;
function importPage() {
  if (!canReview()) {
    impKind = 'dispatch';
    if (preview?.kind !== 'dispatch') preview = null;
  }
  const p = preview,
    q = p?.summary;
  return (
    header(
      canReview() ? '聚水潭导入' : '出库回执',
      button('平台协同', 'go', 'platform', 'soft', 'platform') +
        (sessionInfo.trial && admin() ? link('下载合成样本', '/api/export/trial') : ''),
      '数据接入',
    ) +
    `<section class="panel importPanel">
 <div class="tabs importTabs">${Object.entries(importTypes)
   .filter(([key]) => canReview() || key === 'dispatch')
   .map(([k, v], i) => button(fixed(i + 1) + '　' + v, 'importKind', k, impKind === k ? 'on' : ''))
   .join('')}</div>
 <div class="bar"><p class="quiet">${importText[impKind]}</p>${link('下载空模板', '/api/export/' + impKind + '?template=1', 'text')}</div>
 ${impKind === 'dispatch' ? `<div class="buttons dispatchBatch">${link('导出当前可办拣货单', '/api/export/picking', 'soft mini')}<span>按最早订单取前 300 行。核对后在首张表填回执，选「暂缓」的行保留原状。${canReview() ? '' : '仅办理本人认领的发货单。'}</span></div>` : ''}
 <label class="drop">${icon('upload', 32)}<b>选择或拖放${importTypes[impKind]}文件</b><span>CSV / XLS / XLSX / JSON　·　12 MB 内　·　首张表不超过 ${['reserve', 'dispatch', 'request'].includes(impKind) ? '300' : '1 万'} 行</span>
 <input id="importFile" type="file" accept=".xls,.xlsx,.csv,.json,.tsv"></label>
 ${
   p
     ? `<div class="bar"><h3>${h(p.name)}</h3>${p.plan ? button('确认入账 ' + q.post + ' 行', 'commit', p.plan, 'prime', 'check') : tag(q.error ? '请修正后重传' : '没有可入账的明细', q.error ? 'warm' : '')}</div>
 ${metrics([
   ['可入账', q.post, '行'],
   ['跳过', q.skip, '行'],
   ['需处理', q.error, '行', q.error ? 'warm' : ''],
   ['订单 / 退款金额', money(q.total), '仅统计可入账的明细'],
 ])}
 ${table(
   ['来源行', '商品编码', '结果', '核对信息'],
   p.rows.map((x) => [
     x.row,
     h(x.sku),
     tag(
       { post: '可入账', skip: '跳过', error: '异常' }[x.status],
       x.status === 'error' ? 'warm' : x.status === 'post' ? 'good' : '',
     ),
     h(x.info),
   ]),
 )}
 ${desc('预览最多 150 行，异常优先。整批无异常才能入账，确认有效期为 30 分钟。')}`
     : ''
 }
 </section>` +
    panel(
      '最近导入',
      table(
        ['编号', '类型', '文件', '时间', '经手人'],
        data.recentImports.map((x) => [
          'JST-' + x.id,
          importTypes[x.kind],
          h(x.name),
          when(x.created),
          h(x.creator__username),
        ]),
        '还没有导入记录。',
      ),
    ) +
    desc('仅接收你有权使用的文件。保留订单与商品字段，导入不调用模型，也不连接外部商家账号。')
  );
}
async function handleImport(f) {
  if (!f || busy) return;
  const kind = impKind;
  busy = true;
  notice('正在校验明细…');
  try {
    preview = await act('preview', { kind }, [f]);
    if (page === 'import' && impKind === kind) render();
    notice(preview.summary.error ? '发现异常，请核对预览。' : '校验完成，尚未入账。');
  } catch (e) {
    preview = null;
    render();
    showError(e);
  } finally {
    busy = false;
  }
}
document.addEventListener('change', (e) => {
  if (e.target.id === 'importFile') handleImport(e.target.files[0]);
});
Object.assign(actions, {
  listing: (id) => listingForm(listingBy(id) || {}),
  listingView: viewListing,
  posted: (id) =>
    modal(
      '登记平台回执',
      inp('ref', '平台商品编号或发布回执', '', 'required', 'full') +
        desc('请先在渠道完成上架，提交后仅记录外部结果。'),
      '确认登记',
      (d) => update('posted', { id, ...d }),
    ),
  stockTab: (k) => {
    ledgerTab = k;
    route('stock');
  },
  sale: orderForm,
  saleView: (id) => {
    const o = saleBy(id);
    modal(
      '销售单 ' + o.ref,
      practiceSales.detail(o) +
        pair('SKU', h(o.sku)) +
        pair('状态', badge(o.state)) +
        pair('实收合计', money(o.amount)) +
        pair('结转成本', money(o.cost)) +
        pair('已录费用', money(o.fees)) +
        pair('可退余额', money(o.remaining)) +
        pair('明细号', h(o.line)) +
        pair('凭证', h(o.fulfillment || '—')) +
        (o.memo ? desc(markLabels[o.flag] + ' · ' + o.memo) : '') +
        `<div class="buttons full">${o.state === 'reserved' ? button(o.flag === 'block' ? '处理锁库' : '处理发货', 'ship', o.id, 'prime', 'stock') : ''}${button('标记备注', 'orderNote', id, 'soft', 'edit')}${button('查看流转', 'sourceTrail', 'sale:' + id, 'text', 'flow')}</div>` +
        (o.number
          ? pair(
              '实物批号',
              batchBy(o.batch) ? button(o.number, 'batchOpen', o.batch, 'text', 'up') : h(o.number),
            )
          : '') +
        (o.state === 'shipped' && o.remaining ? button('发起售后', 'refund', o.id, 'prime', 'refund') : '') +
        (o.cost_basis === 'estimated' ? desc('按商品参考成本估算。') : '') +
        (['missing', 'estimated'].includes(o.cost_basis) && canReview()
          ? button('补录成本', 'fixCost', o.id, 'soft', 'edit')
          : ''),
    );
  },
  ship: (id) => {
    let o = saleBy(id);
    modal(
      '处理销售单 ' + o.ref,
      pair('SKU', h(o.sku)) +
        pair('锁定件数', o.qty) +
        (o.memo ? desc(markLabels[o.flag] + ' · ' + o.memo) : '') +
        (o.flag === 'block' ? button('核对暂停原因', 'orderNote', id, 'soft', 'edit') : '') +
        select(
          'step',
          '处理方式',
          [...(o.flag === 'block' ? [] : [['ship', '已发货，扣减库存']]), ['cancel', '取消订单并释放库存']],
          'ship',
          'full',
        ) +
        field(
          '实物批号（选填，按出库凭证登记）',
          `<select name="batch">${options([['', '未提供批号'], ...data.batches.filter((b) => b.sku_id === o.sku_id && b.good).map((b) => [b.id, b.number + ' · 已放行 ' + b.good + ' 件'])])}</select>`,
          'full',
        ) +
        inp('proof', '发货单号或取消原因', '', 'required', 'full') +
        (practiceSales.isOrder(o) ? desc('可用模拟运单 YF-' + o.ref.slice(3) + '，撤单请填原因。') : ''),
      '确认处理',
      (d) => update('ship', { ...d, id }, practiceSales.isOrder(o) ? { after: () => practiceSales.focus('sale', id) } : {}),
    );
  },
  refund: (id) => {
    const o = saleBy(id);
    modal(
      '登记售后 · ' + o.ref,
      inp('ref', '售后单号', practiceSales.isOrder(o) ? 'RF-' + o.ref.slice(3) + '-' + ((o.after_sales?.length || 0) + 1) : '', 'required', 'full') +
        int('qty', '退货件数（仅退款填 0）', 0, 0, o.returnable) +
        cash('amount', '申请退款（元）', '', `required min=".01" max="${price(o.remaining)}"`) +
        textBox('reason', '售后原因', '', 'required rows="3"') +
        desc('可退 ' + money(o.remaining) + '，可退货 ' + o.returnable + ' 件。申请不会修改库存或发起付款。'),
      '提交复核',
      (d) => {
        refundPageNo = 1;
        return update('refund', { ...d, id }, { page: 'refund', after: practiceSales.isOrder(o) ? (x) => practiceSales.focus('refund', x.refund) : null });
      },
    );
  },
  refundView: reviewRefund,
  adjust: (id) => {
    const x = currentSku(id);
    modal(
      '盘点 · ' + x.code,
      pair('当前实存', x.stock + ' 件') +
        pair('已锁定', x.reserved + ' 件') +
        int('qty', '盘点后实存', x.stock, x.reserved, 10000000) +
        cash('cost', '盘点单位成本（元）', price(x.cost)) +
        inp('ref', '盘点单号', '', 'required', 'full') +
        textBox('note', '差异原因', '', 'required rows="2"') +
        desc('确认后记入差额，库存总金额按盘点数量 × 单位成本重算。'),
      '确认盘点',
      (d) => update('adjust', { ...d, sku: id, before: x.stock, before_value: x.value }),
    );
  },
  scope: async () => {
    allStore = !allStore;
    try {
      await loadState();
      render();
    } catch (e) {
      allStore = !allStore;
      throw e;
    }
  },
  period: () =>
    modal(
      '统计区间',
      inp('end', '截至日期', cutDate || data.today, `type="date" required max="${data.today}"`) +
        select(
          'days',
          '统计周期',
          [
            [1, '当日'],
            [7, '7 天'],
            [30, '30 天'],
            [90, '90 天'],
            [365, '365 天'],
          ],
          range,
        ),
      '查看',
      async (d) => {
        cutDate = d.end;
        range = Number(d.days);
        await loadState();
        dlg.close();
        render();
      },
    ),
  intake: (k) => {
    impKind = k;
    preview = null;
    route('import');
  },
  importKind: (k) => {
    impKind = k;
    preview = null;
    render();
  },
  commit: (id) => {
    let kind = preview.kind;
    modal(
      '确认入账 · ' + importTypes[kind],
      desc(preview.name + '　/　' + preview.summary.post + ' 行') + desc(importText[kind]),
      '确认入账',
      () =>
        update(
          'commit',
          { id },
          {
            after: () => {
              preview = null;
              if (['reserve', 'dispatch', 'request'].includes(kind)) {
                Object.assign(flowState, {
                  all: true,
                  kind: '',
                  mode: kind === 'dispatch' ? 'archive' : 'open',
                  dept: '',
                  step: '',
                  term: '',
                  p: 1,
                });
                flowFocus = 0;
                mapView = false;
                return route('flow');
              }
              render();
            },
          },
        ),
    );
  },
});
Object.assign(pages, { store, stock: stockPage, refund: refundPage, chart: reviewPage, import: importPage });

actions.fixCost = (id) =>
  modal(
    '补录销售成本',
    cash('cost', '本行全部件数的实际成本合计（元）') +
      inp('proof', '成本凭证号', '', 'required') +
      desc('同步修订该行历史退货的成本回收，不影响当前库存。'),
    '确认核算',
    (d) => update('cost', { ...d, id }),
  );

function graphValue(d) {
  return `<time>${d.day}</time><span>实收 ${money(d.amount)}　实退 ${money(d.refund)}</span><b>净销售 ${money(d.net)}</b>`;
}
function showDay(pos) {
  const daily = (allStore ? data.overview : report()).daily;
  const i = Math.max(0, Math.min(daily.length - 1, pos));
  const x = 16 + (i / Math.max(1, daily.length - 1)) * 868;
  const cursor = $('.dayMark');
  if (!cursor) return;
  cursor.setAttribute('x1', x);
  cursor.setAttribute('x2', x);
  $('.chartCursor').value = i;
  $('.graphReadout').innerHTML = graphValue(daily[i]);
}
document.addEventListener('input', (e) => {
  if (e.target.matches('.chartCursor')) showDay(Number(e.target.value));
});
document.addEventListener('pointermove', (e) => {
  if (e.target.matches('.chartCursor') && e.pointerType === 'mouse') {
    const box = e.target.getBoundingClientRect();
    showDay(Math.round(((e.clientX - box.left) / box.width) * Number(e.target.max)));
  }
});

async function settleQueue() {
  const current = styleId;
  const result = await api('settlement?style=' + current);
  if (styleId !== current) return;
  const rows = result.rows;
  const msg = `本款待处理 ${result.pending} 笔 · 你可复核 ${result.queue} 笔。仅列最早 50 笔，待验货、已挂起和他人负责的单据请先办理原单。`;
  if (!rows.length)
    return modal('待财务复核', desc(msg) + button('查看协作', 'workScope', 'this', 'soft', 'flow'));
  const inputs = rows
    .map(
      (r) => `<article class="receiptLine">
 <label><input type="checkbox" name="approve${r.id}" ${r.blocked ? 'disabled' : ''}>
 <div><b>${h(r.ref)}　${money(r.amount)}</b><small>${h(r.channel)}　${h(r.order)} / ${h(r.line)} · ${h(r.sku)}</small>
 <small>${h(r.reason)}</small></div></label>
 <div><b>${r.qty ? '退回 ' + r.qty + ' 件 · 可售 ' + r.good + ' 件' : '仅退款'}</b><small>${r.blocked ? '待补销售成本，先核对原单' : h([r.proof, r.inspection].filter(Boolean).join(' · '))}</small></div>
 <input name="proof${r.id}" maxlength="120" disabled placeholder="外部实退凭证号" autocomplete="off" aria-label="${h(r.ref)} 的实退凭证"></article>`,
    )
    .join('');
  function values(f) {
    const lines = rows
      .filter((r) => f.elements['approve' + r.id].checked)
      .map(({ id, ticket, version, amount, good }) => ({
        id,
        ticket,
        version,
        amount,
        good,
        proof: f.elements['proof' + id].value.trim(),
      }));
    return {
      lines,
      amount: lines.reduce((sum, r) => sum + r.amount, 0),
      good: lines.reduce((sum, r) => sum + r.good, 0),
    };
  }
  modal(
    '逐笔登记实退 · ' + st().code,
    desc(msg) +
      `<div class="full receiptList">${inputs}</div>` +
      desc('只勾选已在外部完成退款的单据。本机按仓库验收回库并转客服确认。任一行有冲突，整批不写入。') +
      `<label class="full priority"><input required name="checked" type="checkbox">我已逐笔比对实退凭证、金额与可售件数</label>`,
    '登记实退',
    async (d, f) => {
      const pack = values(f);
      if (!pack.lines.length) throw Error('请勾选已核实的明细。');
      return update('settle_many', { ...base(), ...pack }, { page: 'refund' });
    },
    true,
  );
  const f = $('#dialog-form');
  function show() {
    for (const r of rows) {
      const flag = f.elements['approve' + r.id].checked;
      const box = f.elements['proof' + r.id];
      box.disabled = !flag;
      box.required = flag;
    }
    const pack = values(f),
      ok = f.querySelector('[type=submit]');
    ok.textContent = pack.lines.length
      ? '登记 ' + pack.lines.length + ' 笔 · ' + money(pack.amount) + ' · 回库 ' + pack.good + ' 件'
      : '登记实退';
    ok.disabled = !pack.lines.length;
  }
  f.oninput = (e) => {
    if (e.target.name !== 'checked') f.elements.checked.checked = false;
    show();
  };
  show();
}
actions.settleQueue = settleQueue;

// Only the isolated practice profile accepts the public demo's typed order draft.
// State transitions still run through the standard stock, refund and workflow actions.
const practiceSales = (() => {
  const channel = '跟单练习';
  const isOrder = (o) => sessionInfo.practice && (o?.channel || o?.sale__channel) === channel;
  const strip = (at) =>
    '<div class="practiceTransit full">' +
    ['核单', '锁库', '出库', '售后', '验收', '复盘']
      .map((title, i) => `<span ${at === i ? 'aria-current="step"' : i < at ? 'class="past"' : ''}>${title}</span>`)
      .join('') + '</div>';

  async function focus(subject, id) {
    resetOrders();
    ledgerTab = 'orders';
    if (!(await loadState({ subject, ref: id }))) return;
    route(subject === 'sale' ? 'stock' : 'refund');
    if (subject === 'sale') actions.saleView(id);
    else actions.refundView(id);
  }

  async function list() {
    await trialDesk.selectSample();
    resetOrders();
    orderFilter = channel;
    ledgerTab = 'orders';
    if (await loadState()) route('stock');
  }

  async function preview(draft) {
    if (!sessionInfo.practice || !/^MN-[A-Z0-9]{8}-[0-9]{3}\/[0-3]\/[1-9][0-9]{0,2}\/[1-9][0-9]{0,7}(\/[0-9]{1,6}){3}$/.test(draft))
      throw Error('请从云纹外套的模拟订单重新打开。');
    const o = await api('practice/order?draft=' + encodeURIComponent(draft));
    await trialDesk.selectSample();
    if (o.sale) return focus('sale', o.sale);
    const issue = o.available < o.qty ? '该尺码可售量不足。先核对入库，或回演示页另建一单。'
      : !o.floor || o.price < o.floor ? '本机底价未设置或高于成交价，无法锁单。' : '';
    modal(
      '跟单练习 · 核对订单',
      strip(0) +
      pair('演示单号', h(o.ref)) + pair('款色码', h(o.code)) +
      pair('订购 / 本机可售', o.qty + ' / ' + o.available + ' 件') +
      pair('单价 / 本机底价', money(o.price) + ' / ' + money(o.floor)) +
      pair('实收合计', money(o.price * o.qty)) + pair('预计费用', money(o.fees)) +
      desc('每件平台费 ' + money(o.fee) + '，推广 ' + money(o.ad) + '，每单标准运费 ' + money(o.freight) + '。') +
      (issue ? desc(issue) + button('核对库存', 'stockTab', 'inventory', 'soft', 'stock')
        : desc('只带入下单参数。确认后用本机独立库存从锁库开始，原演示的发货、售后和结算状态不会写入。')),
      issue ? null : '确认锁库',
      () => update('order', { practice_order: draft }, { after: (x) => focus('sale', x.sale) }),
    );
  }

  function detail(o) {
    if (!isOrder(o)) return '';
    const returns = o.after_sales || [];
    const posted = returns.filter((r) => r.state === 'settled');
    const sum = (key) => posted.reduce((v, r) => v + r[key], 0);
    const pending = returns.some((r) => r.state === 'pending');
    const contribution = o.amount - sum('amount') - o.fees - o.cost + sum('recovered');
    return (o.state === 'cancelled' ? desc('撤单已释放库存。') :
      strip(o.state === 'reserved' ? 1 : pending ? 3 : posted.length ? 5 : 2)) +
      (o.state === 'shipped' ? pair('已退款 / 已回库', money(sum('amount')) + ' / ' + sum('good') + ' 件') +
        pair('当前贡献', o.cost == null ? '成本待核对' : money(contribution)) +
        desc('实收减去已退款、已录费用和出库成本，加回退件回收成本。未结售后暂不扣款。') : '') +
      (returns.length ? `<div class="buttons full">${returns.map((r) =>
        button(r.ref + ' · ' + ({pending:'继续办理', settled:'查看回执', rejected:'已驳回'}[r.state] || '查看'),
          'resumeRefund', r.id, 'soft', 'refund')).join('')}</div>` : '') +
      `<div class="buttons full">${button('本机跟单记录', 'practiceOrders', '', 'text', 'stock')}</div>`;
  }

  return { isOrder, strip, preview, focus, list, detail };
})();
actions.practiceOrders = practiceSales.list;
actions.resumeRefund = (id) => practiceSales.focus('refund', id);
actions.resumeSale = (id) => practiceSales.focus('sale', id);
