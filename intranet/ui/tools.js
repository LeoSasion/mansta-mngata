'use strict';
const reportTools = () => data.reports || [];
const layoutTools = ['poster', 'crop', 'resize'];
const samples = ['color_check', 'visual_check'];
const sheetTools = ['price_watch', 'campaign', 'duplicates', 'reconcile'];
const inputPics = (k) => ['vision', 'photo', 'video', 'story', ...layoutTools, ...samples].includes(k);
const noText = (k) => reportTools().includes(k) || layoutTools.includes(k) || k === 'photo';
const attachmentTool = (k) => !reportTools().includes(k) || samples.includes(k) || sheetTools.includes(k);
const toolKind = (k) =>
  reportTools().includes(k)
    ? '本机核算'
    : inputPics(k) && !['story', 'vision'].includes(k)
      ? '本机制作'
      : '本机 AI';
const actionNames = {
  import: '预检导入',
  plan: '分码下单',
  daily: '经营日报',
  reviews: '分析评价',
  claims: '逐句核查',
  price: '核算价格',
  story: '制作分镜',
  replay: '调取历史参数',
  orders: '查看订单',
  refund: '查看售后',
  vendor: '供应商档案',
  factory: '生产批次',
  document: '解析文档',
  knowledge: '核准知识库',
  style: '款式档案',
  sizes: '对比尺码',
  store: '制作上架包',
  stock: '库存与订单',
  support: '商品问答',
  chart: '经营复盘',
  design: '工艺建议',
  titles: '标题选词',
  reconcile: '核对账单',
  video: '合成短片',
  external: '人工回查',
  single: '发起交接',
  launch: '上新协作',
  quality: '品质改进',
  retro: '产销复盘',
};
const toolTips = {
  orders: '按订单号、明细号、渠道、SKU 或发货凭证查找原单。',
  late_orders: '以本机建单时间为准，只列锁定超过 24 小时仍未发货的明细。',
  stock_review: '计算当前可售、锁定、在制和建议追单量。核对结果后可分码下单。',
  material: '分批查看已下达的材料需求、采购金额、实际签收与未到数量。',
  capacity: '按工厂汇总本款未交、逾期和返修明细，点击批次办理报工。',
  schedule: '插单前后对照同厂所有在制批次。假设连续生产、急单优先，不写入排产。',
  price_watch: '重算渠道价格和单件贡献。可按实测文件对照当前发布记录。',
  channel: '按店铺汇总实收、退款和已录费用，不补齐未知成本。',
  target: '请选择同一口径的预算区间和目标。可选年度、季度或自定义天数。',
  quality_report: '关联报工、巡检、首检和实物批次，逐笔追溯售后。',
  returns: '按退货凭证、订单号、售后号、SKU 或批次核验实际退件和实退状态。',
  versions: '按款号回看旧版本、上架包及生产批次，找出需要重新确认的资料。',
  backlog: '查看各部门的办理人、到期日、异常和验收记录。',
  journal: '按操作人、单号或内容回查本款写入记录。',
  assets: '核对本款素材占用与最近任务耗时，含人工等待。',
  campaign: '按投放计划、搜索词或人群核算点击、成交与花费，比较两个等长期间。',
  reconcile:
    '上传本款逐单净收表。渠道、订单号、明细号必须与原单一致，净收金额按实收减费用及实退填写，单位元。',
  duplicates: '上传表格，按指定列名定位重复行，不更改原始文件。',
  color_check: '先选标准图，再选待检图。点击两图中同一块面料，比较局部 RGB 均值。',
  visual_check: '识别真实尺寸、比例、透明通道和平均亮度。最多 8 张。',
  poster: '按原片留边排版，标题与副文按填写内容输出。请核对字数和宣传依据。',
  crop: '点击原照选择截取中心。按比例放大细节，不生成新的纹理。',
  resize: '每张图导出方图、3∶4 和 9∶16 三种画幅，白边留全主体。一次最多四张。',
};
Object.assign(toolIcons, {
  campaign: 'chart',
  poster: 'photo',
  crop: 'photo',
  resize: 'photo',
  channel: 'chart',
  orders: 'store',
  returns: 'refund',
  price_watch: 'shield',
  quality_report: 'factory',
  stock_review: 'stock',
  material: 'sheet',
  capacity: 'factory',
  schedule: 'factory',
  visual_check: 'photo',
  color_check: 'photo',
  assets: 'photo',
  journal: 'log',
  backlog: 'flow',
  versions: 'log',
  reconcile: 'chart',
  target: 'chart',
  late_orders: 'log',
});
const traceOnly = ['document', 'reviews', 'sizes'];
const canAttach = (key, a) =>
  a.mime !== 'video/mp4' &&
  (!inputPics(key) || a.mime.startsWith('image/')) &&
  (!sheetTools.includes(key) || /\.(xlsx?|csv)$/i.test(a.name));
const attachmentLimit = (key) =>
  key === 'vision' || key === 'resize' ? 4 : key === 'color_check' ? 2 : sheetTools.includes(key) ? 1 : 8;
const useTaskFiles = (key, ids) =>
  attachmentTool(key)
    ? ids
        .filter((id) => {
          const a = data.assets.find((x) => x.id === id);
          return a && canAttach(key, a);
        })
        .slice(0, attachmentLimit(key))
    : [];
const contextFor = (j) =>
  j.work_id && j.work_available !== false ? { work: j.work_id, workTitle: j.options.workTitle } : {};
const roleOf = () => catalogue[formOpts.origin || tool];
function pickTool(key, seed = '', ids = [], opts = null) {
  const keep = opts === null && page === 'ai' && !!formOpts.work;
  opts = opts || {};
  const role = catalogue[key];
  let actual = ['M', 'R'].includes(role?.mode) ? role.target : key;
  if (
    role?.mode === 'B' &&
    ['daily', 'reviews', 'claims', 'price', 'story', 'document', 'sizes'].includes(role.target)
  )
    actual = role.target;
  if (keep) {
    holdDraft();
    opts = { work: formOpts.work, workTitle: formOpts.workTitle };
    if (attachmentTool(actual)) ids = useTaskFiles(actual, attachment);
  }
  setTool(actual, seed, ids, role ? { ...opts, origin: key } : opts);
}
function workContext() {
  const role = roleOf(),
    opts = formOpts;
  let head = '';
  if (opts.source)
    head += `<div class="contextBar"><span>依据文稿 #${opts.source}</span>${button('查看', 'job', opts.source, 'text mini', 'up')}${ib('解除文稿关联', 'detach', 'source', 'close')}</div>`;
  if (opts.work)
    head += `<div class="contextBar"><span>协作 #${opts.work}　${h(opts.workTitle)}</span>${button('查看', 'ticket', opts.work, 'text mini', 'up')}${ib('解除关联', 'detach', 'work', 'close')}</div>`;
  if (opts.work && !noText(tool) && tool !== 'video')
    head += `<div class="contextBar"><small>请核对后引用，删除无关信息。</small>${button('引用交付要求', 'quoteWork', opts.work, 'text mini', 'sheet')}</div>`;
  if (opts.redoes)
    head += `<div class="contextBar"><span>修订退回稿 #${opts.redoes}</span>${button('核对意见', 'job', opts.redoes, 'text mini', 'up')}</div>`;
  if (opts.basis)
    head += `<div class="contextBar"><span>附带核算 #${opts.basis}</span>${ib('移除核算依据', 'detach', 'basis', 'close')}</div>`;
  if (role) {
    const handoff = ['W', 'X'].includes(role.mode),
      host = role.mode === 'B' && tool !== role.target;
    const direct =
      host ||
      (!handoff && role.mode === 'A' && actionNames[role.target]) ||
      (role.mode === 'X' && ['price', 'store', 'import', 'orders', 'style'].includes(role.target));
    const description = `<div class="roleLead"><div>${tag(role.type, role.mode === 'X' ? 'warm' : 'sky')}<b>${h(role.name)}</b></div><p>${h(role.brief)}</p>
  <div class="buttons">${role.mode === 'X' ? button(sessionInfo.trial ? '本地核对' : '接入条件', 'brInfo', opts.origin || tool, 'soft mini', 'platform') : ''}${direct ? button(actionNames[role.target] || '办理原单', 'roleDestination', role.target, 'soft mini', 'up') : ''}${handoff ? button(role.mode === 'X' ? '派给经办人' : actionNames[role.target] || '发起协作', 'roleWork', opts.origin || tool, 'soft mini', 'flow') : ''}</div>
  ${role.mode === 'X' ? '<small>AI 可准备资料。离线规则可在试用库核对合成数据，平台操作需另行授权。</small>' : ''}</div>`;
    const practice = sessionInfo.exercises ? trialDesk.panel(opts.origin || tool) : '';
    head += practice && opts.exercise
      ? practice + `<details class="exerciseMore"><summary>岗位说明与更多操作</summary>${description}</details>`
      : description + practice;
  } else if (toolTips[tool]) head += desc(toolTips[tool]);
  const isolated = traceOnly.includes(tool) || (role?.input_only && tool.startsWith('role-'));
  if (isolated && !opts.basis) head += desc('只分析输入与所选文件。需要工单原文时请先引用。');
  if (!noText(tool) && tool !== 'video' && !isolated) {
    const refs = data.knowledge.filter((e) => e.revision === st().revision && e.active);
    if (refs.length)
      head += `<div class="contextBar"><span>可用核准知识 · ${refs.length} 条</span>${button('查看依据', 'libraryKB', '', 'text mini', 'book')}</div>`;
  }
  return head;
}
const ratioField = (v) =>
  select(
    'ratio',
    '输出画幅',
    [
      ['1:1', '1∶1　1080 × 1080'],
      ['3:4', '3∶4　1080 × 1440'],
      ['9:16', '9∶16　1080 × 1920'],
    ],
    v || '3:4',
  );

function toolFields(k, o, ids) {
  let fields = '';
  if (['campaign', 'stock_review', 'channel', 'target', 'journal', 'reconcile'].includes(k)) {
    fields +=
      inp('end', '截至日期', o.end || cutDate || data.today, `type="date" required max="${data.today}"`) +
      int('days', '期间天数', o.days || range, 1, 366) +
      `<div class="buttons full">${['本月', '本季', '今年', '近 30 天'].map((label, n) => button(label, 'datePreset', n, 'text mini')).join('')}</div>`;
  }
  if (
    [
      'orders',
      'late_orders',
      'returns',
      'quality_report',
      'material',
      'capacity',
      'price_watch',
      'backlog',
      'journal',
    ].includes(k)
  )
    fields += inp(
      'term',
      '查找关键字',
      o.term || '',
      o.work
        ? 'type="search" maxlength="100" placeholder="留空优先核对原单，填写关键词搜索本款"'
        : 'type="search" maxlength="100" placeholder="留空查看本款全部记录"',
      'full',
    );
  if (k === 'target')
    fields +=
      cash('target', '目标净销额（元）', o.target || '', 'required min=".01"') +
      int('plan', '目标净销量（件，0 不对比）', o.plan ?? 0, 0, 9999999);
  if (k === 'schedule') {
    const seen = [...new Set(data.batches.map((b) => b.vendor))];
    fields +=
      field(
        '工厂 / 班组',
        `<input name="vendor" list="scheduleVendors" required value="${h(o.vendor || seen[0] || '')}"><datalist id="scheduleVendors">${seen.map((n) => `<option value="${h(n)}"></option>`).join('')}</datalist>`,
        'full',
      ) +
      int('capacity', '可用日产能（件）', o.capacity || '') +
      int('add', '新增订单（件）', o.add || '') +
      int('outsource', '外协数量（件）', o.outsource || 0, 0) +
      inp('delivery', '外协到货日', o.delivery || '', `type="date" min="${data.today}"`);
  }
  if (k === 'price_watch')
    fields +=
      link('下载渠道实测价模板', '/api/export/price_template', 'text mini') +
      desc(
        '未附文件时核对本地上架包。上传 1 份实测表可查破价与负贡献。应收填优惠及补贴结算后、扣渠道费和运费前的单件金额。',
      );
  if (k === 'campaign') {
    const dimensions = { 'role-1-4': '投放计划', 'role-1-8': '搜索词', 'role-4-6': '人群' };
    const axis = dimensions[o.origin];
    fields +=
      (axis
        ? pair('拆分方式', axis)
        : select(
            'dimension',
            '拆分方式',
            Object.values(dimensions).map((x) => [x, x]),
            o.dimension,
          )) +
      inp(
        'roas',
        '目标投产比（可选）',
        o.roas || '',
        'type="number" step=".01" min="0" max="10000" placeholder="留空不估算点击上限"',
      ) +
      inp(
        'window',
        '归因口径',
        o.window || '',
        'maxlength="80" placeholder="如点击后 7 天，按支付日统计"',
        'full',
      ) +
      link('下载投放表模板', '/api/export/campaign_template', 'text mini') +
      desc('仅填本款。保留全部列，未用维度留空。每行唯一，排除小计与重叠行。金额单位元。');
  }
  if (k === 'duplicates')
    fields += inp('field', '查重列名', o.field || '', 'placeholder="例如 订单号" required', 'full');
  if (k === 'reconcile') fields += link('下载净收表空模板', '/api/export/bill_template', 'text mini');
  if (k === 'poster')
    fields +=
      ratioField(o.ratio) +
      select(
        'layout',
        '版面配色',
        [
          ['night', '午夜蓝'],
          ['pearl', '暖瓷白'],
        ],
        o.layout || 'night',
      ) +
      inp('headline', '海报主标题', o.headline ?? st().name.slice(0, 24), 'required maxlength="24"', 'full') +
      inp('subtitle', '副文', o.subtitle || '', 'maxlength="45"', 'full');
  if (k === 'crop')
    fields +=
      ratioField(o.ratio) +
      int('percent', '截取比例（%）', o.percent ?? 40, 10, 100) +
      int('cx', '中心横坐标（%）', o.cx ?? 50, 0, 100) +
      int('cy', '中心纵坐标（%）', o.cy ?? 50, 0, 100);
  if (k === 'color_check')
    for (let i = 1; i <= 2; i++)
      fields +=
        int('x' + i, i + ' 号图 · 横坐标 %', o['x' + i] ?? 50, 0, 100) +
        int('y' + i, i + ' 号图 · 纵坐标 %', o['y' + i] ?? 50, 0, 100);
  if (['color_check', 'crop'].includes(k) && ids.length) {
    fields += `<div class="pickZones full">${ids
      .slice(0, k === 'crop' ? 1 : 2)
      .map(
        (a, i) =>
          `<button class="sampleZone" type="button" data-act="sampleColor" data-id="${k === 'crop' ? 'c' : i + 1}" aria-label="选择图 ${i + 1} 取样点"><img alt="${h(a.name)}" src="${fileUrl(a.id, true)}"><i></i></button>`,
      )
      .join('')}</div>`;
  }
  return fields ? `<div class="fields toolFields">${fields}</div>` : '';
}
function pinCoordinates() {
  const f = $('#benchForm');
  if (!f) return;
  $$('.sampleZone').forEach((b) => {
    const i = b.dataset.id,
      x = f.elements[i === 'c' ? 'cx' : 'x' + i],
      y = f.elements[i === 'c' ? 'cy' : 'y' + i];
    b.querySelector('i').style.left = Math.max(0, Math.min(100, +x.value)) + '%';
    b.querySelector('i').style.top = Math.max(0, Math.min(100, +y.value)) + '%';
  });
}
function actionLabel(label) {
  if (reportTools().includes(tool)) return '开始核对';
  if (layoutTools.includes(tool)) return '制作成图';
  if (roleOf()?.mode === 'X') return '准备办理资料';
  if (roleOf()?.mode === 'W') return '起草交接单';
  if (roleOf()?.mode === 'B' && tool.startsWith('role-')) return '整理办理依据';
  return label.length > 8 ? '生成结果' : '运行 ' + h(label);
}
function rightTip() {
  if (tool === 'action_plan' && formOpts.drop_ref)
    return '独立首单演练 · 只使用本次复盘文字，不混入练习库的库存、知识库或其他工单。核对建议后再派发。';
  if (tool === 'action_plan')
    return '依据业务快照与提交的文字记录拆分事项。图片只提取文字。复核后由你选择和分派。';
  if (reportTools().includes(tool)) return '核算结果来自原单和指定文件，可逐项核对、导出。';
  if (layoutTools.includes(tool)) return '仅使用已选图片，本机生成，无外部图像服务。';
  if (tool === 'vision')
    return data.model.vision
      ? '首张选封样照，后续选细节或待核图。一次 1 至 4 张，按顺序核对可见差异。'
      : '缺少视觉模型。请在本机处理设置中连接视觉服务。';
  if (data.model.vision)
    return '本机推理 · ' + h(data.model.vision) + '。看图结果用于核对，不能作为成分、尺寸或功效凭证。';
  return data.model.mode === 'LM Studio CLI'
    ? '本机模型与款式资料。图片仅读取文字，不能仅凭图片判断版型或工艺。'
    : '本机模型 · 仅在这台电脑上读取所选资料。';
}

function imageReadings(j) {
  if (!samples.includes(j.task)) return '';
  const rows = j.result.tables[0]?.rows || [];
  if (j.task === 'color_check') {
    if (rows.length !== 2 || rows.some(r=>!/^#[0-9a-f]{6}$/i.test(r[6]))) return '';
    return `<div class="sampleReadings">${rows.map((r,i) =>
      `<button type="button" data-act="dataRow" data-id="0:${i}:0" aria-label="查看图 ${i+1} 的取样详情">
        <i style="background:${r[6]}"></i><span>${i ? '待检' : '参考'} <b>${r[6]}</b> ↗</span></button>`
    ).join('')}</div>`;
  }
  return `<div class="sizeReadings">${rows.map((r,i) =>
    `<button type="button" data-act="dataRow" data-id="0:${i}:0">
      <img src="${fileUrl(j.files[i],true)}" alt="图 ${i+1}"><span><b>${h(r[1])} × ${h(r[2])}</b>
      <small>${h(r[3])} · ${h(r[4])}</small></span><span class="${Math.min(r[1],r[2])<1080?'low':''}">${h(r[6])} ↗</span></button>`
  ).join('')}</div>`;
}
function tableOutput(j, idx, p = 1, wide = false) {
  const a = j.result.tables[idx],
    count = a.rows.length,
    n = wide ? 30 : 8,
    start = (p - 1) * n,
    pages = Math.ceil(count / n),
    refs = a.refs.some(Boolean);
  const rows = a.rows.slice(start, start + n).map((row, i) => {
    const ref = a.refs[i + start];
    const cells = row.map((x) =>
      /^#[0-9a-fA-F]{6}$/.test(String(x)) && j.task === 'color_check'
        ? `<i class="swatch" style="background:${x}"></i>${h(x)}`
        : `<span class="${String(x ?? '').length <= 19 ? 'keepCell' : ''}">${h(x)}</span>`,
    );
    cells.unshift(
      `<button type="button" class="openLine" title="查看第 ${i + start + 1} 行" aria-label="查看第 ${i + start + 1} 行" data-act="dataRow" data-id="${idx}:${start + i}:${wide ? '1' : '0'}">${fixed(start + i + 1)} ${icon('arrow', 12)}</button>` +
        (refs && ref
          ? button(ref[0] === 'work' ? '查看' : '原单', 'tableRef', ref.join(':'), 'text mini', 'up')
          : ''),
    );
    return cells;
  });
  const pager = (text, value) =>
    button(text, wide ? 'expandTable' : 'resultPart', idx + ':' + value, 'text mini');
  return `<section class="checkedData ${wide ? 'full' : ''}" data-table="${idx}"><div class="bar"><h3>${h(a.name)} · ${count}</h3><div class="buttons">${wide ? '' : button('展开', 'expandTable', idx + ':1', 'text mini', 'up')}${link('CSV', '/api/job/' + j.id + '/download?table=' + idx, 'text mini')}</div></div>
 ${table(['逐行看', ...a.columns], rows, '没有符合条件的单据。')}
 ${pages > 1 ? `<div class="tableTurn">${p > 1 ? pager('上一页', p - 1) : ''}<span>${p} / ${pages}</span>${p < pages ? pager('下一页', p + 1) : ''}</div>` : ''}</section>`;
}
function toolResultLinks(j) {
  const out = [],
    main = j.status === 'accepted',
    ok = j.revision === st().revision && j.status !== 'rejected',
    r = j.result;
  if (j.work_id) out.push(button('回到协作 #' + j.work_id, 'ticket', j.work_id, 'soft', 'flow'));
  if (j.redoes_id) out.push(button('查看上稿', 'job', j.redoes_id, 'text', 'log'));
  if (j.next_job) out.push(button('查看修订稿', 'job', j.next_job, 'soft', 'arrow'));
  if (ok && main && ['photo', 'video', 'detail', ...layoutTools].includes(j.task)) {
    for (const p of data.launches.filter((x) => x.tickets.artwork))
      out.push(button('交付至 ' + p.channel, 'visualHandoff', p.id, 'prime', 'flow'));
  }
  if (ok && main && r.actions) {
    if (j.dispatches.length < r.actions.length)
      out.push(button('确认部门派单', 'issuePlan', j.id, 'prime', 'flow'));
    if (j.dispatches.length) out.push(button('刷新办理进度', 'reviewPlan', j.id, 'soft', 'refresh'));
  }
  if (ok && (r.tables || (main && !r.actions && !r.assets?.length)))
    out.push(button('AI 拆解派单', 'splitFromResult', '', 'soft', 'flow'));
  if (ok && main && !r.actions) {
    const practice = sessionInfo.trial && j.options.exercise;
    const feedback = sessionInfo.practice && j.options.review_case;
    out.push(button(feedback ? '带复核单交接 · 三步' : practice ? '带成果交接 · 两步' : '派发成果', 'dispatchJob', j.id, 'soft', 'flow'));
  }
  if (ok && main && !r.actions && canReview() && !r.tables && !r.assets?.length)
    out.push(button('核准为知识', 'adoptFact', j.id, 'soft', 'book'));
  if (ok && ['replenish', 'stock_review'].includes(j.task) && st().approved)
    out.push(button('分码下单', 'applyPlan', '', 'soft', 'stock'));
  if (ok && j.task === 'price' && j.context.程序核价?.结论 === '可提请核价')
    out.push(button('带入活动价格', 'pricedListing', '', 'soft', 'store'));
  if (ok && j.task === 'returns' && canReview())
    out.push(button('逐笔登记实退', 'settleQueue', '', 'soft', 'check'));
  if (ok && r.tables) out.push(button('AI 解读', 'analyseTable', j.id, 'soft', 'ai'));
  if (ok && j.task === 'quality_report') out.push(button('品质改进', 'newWork', 'quality', 'soft', 'flow'));
  if (ok && j.task === 'vision') {
    out.push(button('建立品质改进单', 'visionFeedback', '', 'soft', 'flow'));
    out.push(button('按原片制作商品图', 'composePhoto', '', 'soft', 'photo'));
  }
  if (ok && ['photo', 'poster', 'resize', 'crop'].includes(j.task))
    out.push(button(j.files.length > 1 ? '逐张看图核对' : '看图核对', 'checkResult', '', 'soft', 'search'));
  if (ok && j.task === 'photo') out.push(button('制作海报', 'posterJob', '', 'soft', 'photo'));
  if (ok && ['photo', 'poster', 'crop', 'resize'].includes(j.task))
    out.push(button('起草分镜', 'storyJob', '', 'soft', 'video'));
  if (ok && j.task === 'document') out.push(button('提取建款字段', 'documentToStyle', '', 'soft', 'style'));
  if (ok && ['detail', 'titles'].includes(j.task))
    out.push(button('检查用语', 'auditCopy', '', 'soft', 'shield'));

  return out.join('');
}
async function allTools() {
  if (!Object.keys(catalogue).length) catalogue = (await api('catalog')).tasks;
  const groups = [...new Set(Object.values(catalogue).map((v) => v.group))];
  const all = Object.entries(data.tasks)
    .map(([key, name]) => [
      key,
      { group: '专用工具', name, type: toolKind(key), brief: toolTips[key] || prompts[key] || '' },
    ])
    .concat(Object.entries(catalogue));
  modal(
    '所有工具 · ' +
      Object.keys(data.tasks).length +
      ' 个工具 / ' +
      Object.keys(catalogue).length +
      ' 项岗位任务',
    inp('query', '搜索任务', '', 'type="search" autocomplete="off" placeholder="如主图、尺码、订单、成本"') +
      optionalSelect(
        'dept',
        '按岗位筛选',
        [['', '所有岗位'], ['专用工具', '专用工具'], ...groups.map((n) => [n, n])],
        toolGroup,
      ) +
      `<div class="buttons full kinds">${['全部', '本机核算', '业务办理', '本机制作', 'AI 辅助', '协作验收', '外部办理'].map((k) => `<button type="button" data-kind="${k}" aria-pressed="${k === '全部'}">${k}</button>`).join('')}</div><div id="toolResults" class="full"></div>`,
    null,
    null,
    true,
  );
  const f = $('#dialog-form');
  let kind = '全部';
  f.oninput = () => {
    const q = f.elements.query.value.trim().toLowerCase();
    toolGroup = f.elements.dept.value;
    const choices = ['专用工具', ...groups].filter((g) => !toolGroup || g === toolGroup);
    $('#toolResults').innerHTML =
      choices
        .map((g) => {
          const items = all.filter(
            ([k, v]) =>
              v.group === g &&
              (kind === '全部' ||
                (v.type === '本机制图' ? '本机制作' : v.type === '本机 AI' ? 'AI 辅助' : v.type) === kind) &&
              (v.name + ' ' + v.group + ' ' + k + ' ' + (v.brief || '')).toLowerCase().includes(q),
          );
          if (!items.length) return '';
          return `<h3>${h(g)} · ${items.length}</h3><div class="toolPicks">${items.map(([k, v]) => `<button class="btn ${k === (formOpts.origin || tool) ? 'on' : ''}" type="button" data-act="tool" data-id="${k}" title="${h(v.brief || v.name)}">${icon(toolIcons[v.target || k] || deptSymbol[v.department] || 'ai', 16)}<span>${h(v.name)}<small class="${v.mode === 'X' ? 'external' : ''}">${h(v.type)}${v.input ? ' · 需材料' : ''}</small></span></button>`).join('')}</div>`;
        })
        .join('') || empty('没有匹配的任务。');
  };
  f.querySelector('.kinds').onclick = (e) => {
    const b = e.target.closest('[data-kind]');
    if (!b) return;
    kind = b.dataset.kind;
    for (const btn of f.querySelectorAll('[data-kind]')) btn.setAttribute('aria-pressed', btn === b);
    f.oninput();
  };
  f.oninput();
  f.elements.query.focus();
}
async function jobHistory(p = 1, filters = {}) {
  const { rows, page: info } = await api('jobs?' + new URLSearchParams({ style: styleId, p, ...filters }));
  modal(
    '本款任务记录',
    inp('query', '按名称、任务编号或经手人', filters.query || '', 'type="search"') +
      optionalSelect(
        'status',
        '处理状态',
        [
          ['', '全部状态'],
          ...['queued', 'running', 'done', 'accepted', 'rejected', 'failed', 'cancelled'].map((k) => [
            k,
            names[k],
          ]),
        ],
        filters.status,
      ) +
      `<div class="buttons full"><button class="btn soft mini" type="submit">查询</button><label class="priority"><input type="checkbox" value="1" name="media" ${filters.media ? 'checked' : ''}>仅视觉任务</label><small>共 ${info.count} 项　${info.page} / ${info.pages}</small>
 ${info.page > 1 ? button('上一页', 'jobPage', info.page - 1, 'text mini') : ''}${info.page < info.pages ? button('下一页', 'jobPage', info.page + 1, 'text mini') : ''}</div>` +
      `<div class="full">${jobRows(rows)}</div>`,
    null,
    (d) => jobHistory(1, d),
    true,
  );
}
function libraryKB() {
  const entries = data.knowledge || [],
    current = entries.filter((x) => x.active && x.revision === st().revision);
  modal(
    '核准知识 · ' + st().code,
    desc('仅当前版本的已核准事实会随提问送给本机模型。来源编号供内部复核，换版后需重新核准。') +
      `<div class="buttons full">${canReview() ? button('添加知识', 'addFact', '', 'prime', 'plus') : ''}${button('商品问答', 'tool', 'qa', 'soft', 'msg')}</div>` +
      line('当前可引用 · ' + current.length) +
      (entries.length
        ? `<div class="full knowledgeRows">${[...current, ...entries.filter((x) => !current.includes(x))]
            .map(
              (
                x,
              ) => `<article><h3>${h(x.title)} ${tag('V' + x.revision + ' · ' + (current.includes(x) ? '已核准' : x.active ? '旧版' : '已停用'), current.includes(x) ? 'good' : '')}</h3>
 <p>${h(x.facts)}</p><small>${h(x.source)}　·　${h(x.actor__username)}　${when(x.created)}</small><div class="buttons">${x.job_id ? button('查看来源 #' + x.job_id, 'showJob', x.job_id, 'text mini', 'up') : ''}${canReview() ? (current.includes(x) ? button('停用', 'retireFact', x.id, 'text mini') : button('重新核准', 'renewFact', x.id, 'soft mini', 'check')) : ''}</div></article>`,
            )
            .join('')}</div>`
        : desc('还没有核准知识。可从实测记录录入，或采纳工作台文稿后摘录。')),
    null,
    null,
    true,
  );
}
function factForm(x = {}, job = null) {
  modal(
    '核准知识 · V' + st().revision,
    inp('title', '条目', x.title || '', 'maxlength="100" required', 'full') +
      textBox('facts', '可用于顾客答复的事实', x.facts || '', 'maxlength="2200" required rows="6"') +
      inp(
        'source',
        '可回查来源',
        x.source || '',
        'required maxlength="210" placeholder="如封样记录、检测报告编号或政策版本"',
        'full',
      ) +
      desc('只录入本版可核实的事实。请排除个人资料、成本、库存数量和内部底价。'),
    '确认核准',
    (d) => update('knowledge', { ...base(), job, ...d }, { after: libraryKB }),
  );
}

async function destination(k) {
  holdDraft();
  const seed = inputText,
    files = [...attachment];
  if (k === 'vendor') return vendorPanel();
  if (k === 'knowledge') return libraryKB();
  if (k === 'replay') return jobHistory(1, { media: '1' });
  if (k === 'plan') {
    if (!st().approved) return route('style');
    return actions.sizePlan('fill');
  }
  if (k === 'orders') return actions.stockTab('orders');
  if (k === 'import' && !canReview()) throw Error('请由复核人打开导入预检。');
  if (nav[k]) return route(k);
  const key = k === 'support' ? 'qa' : k;
  if (data.tasks[key])
    return setTool(
      key,
      noText(key) ? '' : seed,
      useTaskFiles(key, files),
      formOpts.work ? { work: formOpts.work, workTitle: formOpts.workTitle } : {},
    );
  return dispatchForm({
    route: ['retro', 'quality', 'launch', 'external'].includes(k) ? k : '',
    title: roleOf()?.name,
    body: seed,
  });
}
async function taskToWork(key, j) {
  const spec = catalogue[key] || {};
  const route =
    spec.mode === 'X' ? 'external' : spec.mode === 'W' && spec.target !== 'single' ? spec.target : '';
  const body = j ? j.result.body || j.label : inputText || spec.brief || '';
  return dispatchForm({
    route,
    dept: spec.department || 'store',
    title: (j?.label || spec.name || '跟进工作').slice(0, 120),
    body: body.slice(0, 4500),
    job: j?.id,
    previous: j?.work_id || (!j ? formOpts.work : null),
  });
}
Object.assign(actions, {
  checkResult: () => {
    const j = jobData;
    if (j.files.length > 1) return compare(j.result.assets[0]);
    const files = [...new Set([j.files[0], ...j.result.assets])].slice(0, 4);
    setTool(
      'vision',
      '第一张是原片，对比后续成图，检查主体边缘、色调、扣位、纹样和裁切。',
      files,
      contextFor(j),
    );
  },
  composePhoto: () => setTool('photo', '', jobData.files, contextFor(jobData)),
  visionFeedback: () =>
    dispatchForm({
      route: 'quality',
      title: '核实样衣图差异 · #' + jobData.id,
      body: jobData.result.body.slice(0, 3000),
      previous: jobData.work_id,
      job: jobData.status === 'accepted' ? jobData.id : '',
    }),
  tool: async (key) => {
    const linked = formOpts.work;
    if (linked && page === 'ai') {
      const w = await api('work/' + linked);
      if (linked !== formOpts.work || page !== 'ai') return;
      if (
        !['working', 'open', 'returned'].includes(w.status) ||
        w.obsolete ||
        (w.owner && w.owner !== data.user.id && !canReview())
      ) {
        delete formOpts.work;
        delete formOpts.workTitle;
        notice('原协作已移交或暂停，新任务不再附到该单。');
      }
    }
    return pickTool(key);
  },
  tools: allTools,
  roleDestination: destination,
  roleWork: (key) => {
    holdDraft();
    return taskToWork(key);
  },
  quoteWork: async (id) => {
    const w = await api('work/' + id);
    if (w.id !== formOpts.work || w.style !== styleId || !$('#benchForm [name="instruction"]')) return;
    const box = $('#benchForm [name="instruction"]');
    const quote = [w.body, w.logs.find((l) => l.action === '上游交付')?.note].filter(Boolean).join('\n');
    if (!quote) throw Error('该任务没有可引用的文字，请查看原单或附件。');
    if (!box.value.includes(quote)) {
      const v = [box.value.trim(), quote].filter(Boolean).join('\n');
      if (v.length > 6000) throw Error('内容超过 6000 字，请从协作单摘录。');
      box.value = v;
    }
    box.focus();
    holdDraft();
  },
  detach: (k) => {
    holdDraft();
    delete formOpts[k];
    if (k === 'work') delete formOpts.workTitle;
    render();
  },
  datePreset: (value) => {
    const f = $('#benchForm'),
      [y, m] = data.today.split('-').map(Number),
      start = new Date(Date.UTC(y, [m - 1, Math.floor((m - 1) / 3) * 3, 0][+value] || 0, 1));
    f.elements.days.value =
      Number(value) === 3 ? 30 : Math.round((Date.parse(data.today) - start.getTime()) / 86400000) + 1;
    f.elements.end.value = data.today;
    holdDraft();
  },
  sampleColor: (id, b, e) => {
    const r = b.querySelector('img').getBoundingClientRect(),
      f = $('#benchForm').elements;
    const pos = (a, offset, n) =>
      e.detail === 0 ? 50 : Math.round(Math.min(100, Math.max(0, ((a - offset) / n) * 100)));
    f[id === 'c' ? 'cx' : 'x' + id].value = pos(e.clientX, r.left, r.width);
    f[id === 'c' ? 'cy' : 'y' + id].value = pos(e.clientY, r.top, r.height);
    holdDraft();
    pinCoordinates();
  },
  dataRow: (k) => {
    const [index, pos, expanded] = k.split(':').map(Number),
      source = jobData.result.tables[index];
    const ref = source.refs[pos],
      row = source.rows[pos],
      total = source.rows.length;
    const turn = (title, x) => button(title, 'dataRow', [index, x, expanded].join(':'), 'soft mini');
    const preview = samples.includes(jobData.task) && jobData.files[pos]
      ? `<figure class="sampleEvidence full"><img src="${fileUrl(jobData.files[pos],true)}" alt="图 ${pos+1}">${
          jobData.task === 'color_check' ? `<i style="left:${Number(jobData.options['x'+(pos+1)])}%;top:${Number(jobData.options['y'+(pos+1)])}%"></i>` : ''
        }</figure>` : '';
    modal(
      source.name + ' · ' + (pos + 1) + ' / ' + total,
      `<div class="buttons full">
 ${pos > 0 ? turn('上一行', pos - 1) : ''}${pos + 1 < total ? turn('下一行', pos + 1) : ''}
 ${expanded ? button('返回全表', 'expandTable', index + ':' + (Math.floor(pos / 30) + 1), 'text mini') : ''}
 ${ref ? button(ref[0] === 'work' ? '进入交接' : '办理原单', 'tableRef', ref.join(':'), 'prime mini', 'up') : ''}
 </div>${preview}<dl class="full detailSheet">${row.map((v, i) => `<div><dt>${h(source.columns[i])}</dt><dd>${h(v)}</dd></div>`).join('')}</dl>`,
    );
  },
  resultPart: (k) => {
    const [i, p] = k.split(':').map(Number);
    $('#result [data-table="' + i + '"]').outerHTML = tableOutput(jobData, i, p);
  },
  expandTable: (k) => {
    const [i, p] = k.split(':').map(Number);
    modal(jobData.label, tableOutput(jobData, i, p, true), null, null, true);
  },
  tableRef: (k) => {
    const [subject, ref] = k.split(':');
    if (subject === 'work') return ticket(ref);
    return openSource({ subject, ref, style: styleId });
  },
  showJob: async (id) => {
    if (page !== 'ai') route('ai');
    await actions.job(id);
  },
  jobHistory: () => jobHistory(),
  jobPage: (p) => jobHistory(p, formData($('#dialog-form'))),
  rerun: async () => {
    const j = jobData;
    if (j.options.origin || j.task.startsWith('role-')) catalogue = (await api('catalog')).tasks;
    const opts = { ...j.options };
    if (opts.exercise) await trialDesk.load();
    if (j.revision !== st().revision) {
      delete opts.work;
      delete opts.basis;
      delete opts.redoes;
      delete opts.source;
    } else if (j.status === 'rejected' && !j.next_job) opts.redoes = j.id;
    else if (!['failed', 'cancelled'].includes(j.status)) delete opts.redoes;
    if (j.task === 'target') opts.target = price(opts.target);
    if (opts.work) {
      const w = await api('work/' + opts.work);
      if (!['working', 'open', 'returned'].includes(w.status)) {
        delete opts.work;
        delete opts.workTitle;
      }
    }
    pickTool(opts.origin || j.task, j.instruction, j.files, opts);
  },
  cancelRun: (id) =>
    modal('取消任务 #' + id, desc('已开始的本机计算会在当前阶段退出，本次结果不会入库。'), '取消任务', () =>
      update('cancel_job', { id }, { after: () => fetchJob(id) }),
    ),
  dispatchJob: async (id) => {
    const j = jobData;
    if (!j || Number(id) !== j.id || j.status !== 'accepted' || j.revision !== st().revision)
      throw Error('请先核对当前版本的已采纳成果。');
    if (sessionInfo.practice && j.task === 'reviews' && j.options.review_case) return trialDesk.reviewWork(j);
    if (sessionInfo.trial && j.options.exercise) return trialDesk.deliver(j);
    if (j.options.origin && !catalogue[j.options.origin]) catalogue = (await api('catalog')).tasks;
    return taskToWork(j.options.origin || j.task, j);
  },
  libraryKB,
  addFact: () => factForm(),
  adoptFact: () =>
    factForm({ title: jobData.result.title || jobData.label, facts: jobData.result.body }, jobData.id),
  renewFact: (id) => factForm(data.knowledge.find((x) => x.id == id)),
  retireFact: (id) =>
    modal('停用知识', desc('之后的新任务不再引用该条目，历史结果仍保留当时依据。'), '确认停用', () =>
      update('knowledge', { ...base(), retire: id }, { after: libraryKB }),
    ),
  analyseTable: (id) => {
    const key =
      {
        quality_report: 'quality',
        capacity: 'quality',
        material: 'design',
        stock_review: 'replenish',
        returns: 'insight',
      }[jobData.task] || 'document';
    setTool(
      key,
      '解读所附核算结果。只分析已给出的行，指出需复核的原单、异常和下一步。不要对截取的样本推算全表。',
      [],
      { ...contextFor(jobData), basis: id, days: jobData.options.days, end: jobData.options.end },
    );
  },
  applyPlan: async () => {
    if (jobData.options.days) {
      range = +jobData.options.days;
      cutDate = jobData.options.end;
    }
    await loadState();
    if (!st().approved) return route('style');
    actions.sizePlan('fill');
  },
  pricedListing: () =>
    listingForm({
      price: Math.round(+jobData.options.price * 100),
      fee_bp: Math.round(+jobData.options.fee * 100),
      shipping: Math.round(+jobData.options.shipping * 100),
    }),
  posterJob: () => setTool('poster', '', jobData.result.assets.slice(0, 1), contextFor(jobData)),
  storyJob: () => setTool('story', '', jobData.result.assets.slice(0, 8), contextFor(jobData)),
  auditCopy: () => setTool('claims', jobText().slice(0, 6000)),
  documentToStyle: () => {
    const body = jobData.result.sources?.map((s) => s.excerpt).join('\n') || jobData.instruction;
    if (!body) throw Error('缺少原文，请上传原始资料建款。');
    actions.readStyle();
    $('#dialog-form').elements.source.value = body.slice(0, 7000);
  },
});

function proposalView(j) {
  const { actions: lines, title, body } = j.result;
  const issued = j.dispatches || [];
  const status = { open: '待认领', working: '在办', returned: '待修改', hold: '挂起', review: '待验收', done: '已验收', void: '已取消' };
  const count = (s) => issued.filter((w) => w.status === s).length;
  const summary = issued.length ? `<div class="planPulse">
    <span>待派发 <b>${lines.length - issued.length}</b></span>
    <span>在办 <b>${issued.length - count('done') - count('review') - count('void')}</b></span>
    <span>待验收 <b>${count('review')}</b></span><span>已验收 <b>${count('done')}</b></span>
    ${count('void') ? `<span>已取消 <b>${count('void')}</b></span>` : ''}
    <div aria-hidden="true">${lines.map((a) => `<i class="${issued.find((w) => w.position === a.position)?.status || 'draft'}"></i>`).join('')}</div>
  </div>` : '';
  const cards = lines.map((a) => {
    const w = issued.find((item) => item.position === a.position);
    const name = !w || w.department === a.department ? a.name : j.departmentNames?.[w.department] || '已改派';
    const suggestion = `<p>${h(a.body)}</p><small>验收　${h(a.evidence)}</small>`;
    const actual = w ? `<small>${['done', 'void'].includes(w.status) ? '更新 ' + when(w.when) : '截止 ' + when(w.due)}</small>
      <div class="buttons">${button('#' + w.id + ' · ' + status[w.status] + '　查看办理单', 'ticket', w.id, 'soft mini', 'flow')}</div>
      <details><summary>原始建议 · ${h(a.name)} · ${a.hours} 小时</summary><b>${h(a.title)}</b>${suggestion}</details>` : suggestion;
    return `<article class="${w ? 'sent' : ''}"><header><span>${fixed(a.position)}　${h(name)}</span>
     <small>${w ? h(w.person || '待认领') : a.hours + ' 小时'}</small></header>
     <b>${h(w ? w.title : a.title)}</b>${actual}</article>`;
  });
  return `<section class="actionResults"><h3>${h(title)}</h3><p>${h(body)}</p>${summary}${cards.join('')}</section>`;
}
async function issuePlan() {
  const j = await api('job/' + jobData.id),
    m = await freshBoard();
  if (
    j.style_id !== styleId ||
    j.task !== 'action_plan' ||
    j.status !== 'accepted' ||
    j.revision !== st().revision
  )
    throw Error('请核对已采纳的本版计划。');
  const lines = j.result.actions.filter((a) => !j.dispatches.some((w) => w.position === a.position));
  if (!lines.length) {
    await fetchJob(j.id);
    return notice('已全部派发。');
  }
  modal(
    '确认部门派单 · #' + j.id,
    desc('只派发勾选的任务。可以分别修改接收部门、时限和验收内容。涉及外部办理时勾选回执要求。') +
      `<div class="buttons full">${button('选中全部', 'pickAllLines', '', 'soft mini', 'check')}<b id="lineCount"></b></div>` +
      lines
        .map((a) => {
          const i = a.position;
          return `<article class="assignLine full"><label class="priority"><input type="checkbox" name="take${i}" data-select="${i}"><b>${fixed(i)}　${h(a.title)}</b></label>
 <fieldset class="fields" disabled>
 ${inp('task' + i, '事项', a.title, 'required maxlength="120"', 'full')}
 ${select('dept' + i, '接收部门', Object.entries(m.dept), a.department)}
 ${int('hours' + i, '时限（小时）', a.hours, 1, 720)}
 ${optionalSelect('owner' + i, '经办人', [['', '遵循部门派单规则'], ...people(m)], '', 'full')}
 ${textBox('body' + i, '交付与验收', a.body + '\n验收要求　' + a.evidence, 'required rows="3" maxlength="3200"')}
 <label class="priority full"><input type="checkbox" name="outside${i}">外部办理，交付时须填写回执</label></fieldset></article>`;
        })
        .join(''),
    '确认派单',
    (d) => {
      const selected = lines
        .filter((a) => d['take' + a.position])
        .map(({ position: i }) => ({
          position: i,
          title: d['task' + i],
          department: d['dept' + i],
          body: d['body' + i],
          hours: d['hours' + i],
          owner: d['owner' + i],
          external: !!d['outside' + i],
        }));
      if (!selected.length) throw Error('请先选取要派发的事项。');
      return update('dispatch', { ...base(), id: j.id, lines: selected }, { after: () => fetchJob(j.id) });
    },
    true,
  );
  const f = $('#dialog-form');
  f.onchange = () => {
    let n = 0;
    f.querySelectorAll('[data-select]').forEach((c) => {
      const box = c.closest('.assignLine');
      box.querySelector('fieldset').disabled = !c.checked;
      box.classList.toggle('selected', c.checked);
      if (c.checked) n++;
    });
    f.querySelector('button[type=submit]').disabled = !n;
    $('#lineCount').textContent = '已选 ' + n + ' / ' + lines.length;
  };
  f.onchange();
}
Object.assign(actions, {
  issuePlan,
  pickAllLines: () => {
    const items = $$('dialog [data-select]');
    const on = items.some((c) => !c.checked);
    items.forEach((c) => (c.checked = on));
    $('#dialog-form').onchange();
  },
  splitFromResult: () => {
    const j = jobData;
    setTool('action_plan', '依据所附记录拆解需执行的工作。按部门给出可验收产物，列出仍需核对的事项。', [], {
      ...(j.result.tables ? { basis: j.id } : { source: j.id }),
      ...contextFor(j),
    });
  },
  reviewPlan: (id) => fetchJob(id),
});

// The link from an offline demo contains only a task ID and an A/B branch.
// Resolve it against the authenticated trial catalog before filling any inputs.
const trialDesk = (() => {
  let samples;
  async function load() {
    if (!sessionInfo.trial) throw Error('仅试用库可打开岗位练习。');
    if (samples) return;
    const doc = await api('catalog?exercises=1');
    if (!doc.exercises) throw Error('请重新启动本机试用版，载入岗位练习。');
    samples = doc.exercises;
    catalogue = doc.tasks;
  }
  function resolve(id) {
    const pick = /^([0-9]{2}-[0-9]{2})-([AB])$/.exec(id);
    const s = pick && samples?.[pick[1]];
    if (!s || !sessionInfo.trial) throw Error('未找到该练习，可从「所有工具」选择岗位。');
    const b = pick[2] === 'B' ? 1 : 0;
    const role = catalogue[s.key];
    const related = catalogue[samples[s.links[b] || s.links[0]].key];
    return { ...s, id, b, role, related, value: s.values[b] };
  }
  const brief = (row) =>
    ['仅作岗位练习 · ' + row.id, row.source, '输入　' + row.value, '依据　' + row.rule, '请核对　' + row.prompt].join('\n');

  function defaults(r) {
    const opts = { exercise: r.id };
    const kind = r.role.target;
    if (kind === 'duplicates') opts.field = '明细号';
    if (kind === 'campaign') opts.window = '合成投放表，按支付日核对，干扰渠道单列';
    if (['campaign', 'reconcile'].includes(kind)) Object.assign(opts, { days: 30, end: data.today });
    if (kind === 'schedule') {
      const split = r.key === 'role-16-4';
      Object.assign(opts, { capacity: 60, add: split || r.b ? 120 : 60, vendor: '试用一组' });
      if (split && !r.b) {
        const delivery = new Date(data.today + 'T00:00:00Z');
        delivery.setUTCDate(delivery.getUTCDate() + 4);
        Object.assign(opts, { outsource: 60, delivery: delivery.toISOString().slice(0, 10) });
      }
    }
    if (kind === 'target') Object.assign(opts, { target: 30000, plan: 240 });
    return opts;
  }

  async function selectSample() {
    if (!sessionInfo.trial || !sessionInfo.exercises) throw Error('请在本机练习库打开。');
    const target = data.styles.find((s) => s.code === 'YW-01');
    if (!target) throw Error('此练习需要试用款 YW-01，未切换当前款式。');
    if (st()?.id !== target.id) await actions.choose(target.id);
    if (st()?.code !== 'YW-01') throw Error('请先选择试用款 YW-01。');
  }

  // A local demo can prefill a draft, never create an order. Reject free-form URL input.
  function receiptDraft(fragment) {
    const rows = fragment.slice('#receipt/'.length).split('/');
    if (rows.length > 8) throw Error('最多 8 个款色码，请重新打开验收单。');
    const seen = new Set();
    let total = 0, short = 0, held = 0;
    const detail = rows.map((row) => {
      const match = /^([0-7])-([1-9]\d{1,2})-(0|[1-9]\d{0,2})-(0|[1-9]\d{0,2})$/.exec(row);
      if (!match) throw Error('分码验收参数不完整，请重新打开验收单。');
      const [, id, order, remaining, blocked] = match.map(Number);
      if (seen.has(id) || order < 12 || order % 6 || remaining + blocked > order)
        throw Error('分码重复或验收量不符，请重新核对。');
      seen.add(id);
      total += order;
      short += remaining;
      held += blocked;
      return (id < 4 ? '云白' : '墨蓝') + ' ' + ['S','M','L','XL'][id % 4] +
        '　分配 ' + order + '，短到 ' + remaining + '，隔离 ' + blocked + '，入库 ' + (order - remaining - blocked);
    });
    const lines = [
      '季中追单 · 与首批分开核算。计划 ' + total + ' 件，累计放行 ' + (total - short - held) + ' 件。',
      ...detail,
      '仅对差额补收、复检，按原规格核对数量。此演示草稿不直接修改库存或结算。',
    ];
    const title = short + held ? '追单验收 · ' + (short + held) + ' 件待处理' : '追单验收 · 结算复核';
    const steps = [];
    if (short) steps.push(['supply', '催补短到 ' + short + ' 件并核对送货单']);
    if (held || short) steps.push(['quality', held ? '复检隔离 ' + held + ' 件并核对补到品' : '确认补到件质检结果']);
    steps.push(['warehouse', '分码核对补收及累计入库件数']);
    if (!short && !held) steps.push(['finance', '对照入库单与采购单核实结算数量']);
    return { title, steps, lines };
  }

  function countDraft(fragment) {
    const match = /^#count\/(S|M|L|XL)\/(\d{1,3})-(\d{1,3})-(\d{1,3})\/(\d{1,3})-(\d{1,3})\/(gap|review|redo|done)$/.exec(fragment);
    if (!match) throw Error('盘点资料不完整，请回到分码流水重新核对。');
    const sku = match[1], state = match[7];
    const [good, locked, held, n, isolated] = match.slice(2, 7).map(Number);
    const differs = good !== n || held !== isolated;
    if (good + held > 240 || locked > good || (state === 'gap') !== differs)
      throw Error('盘点数量和复核进度不符，请回到本轮流水。');
    const stage = {gap:'数量不符', review:'待复核', redo:'退回复点', done:'已复核'}[state];
    const title = '首批盘点 · 云白 ' + sku + ' 码 · ' + stage;
    const lines = [
      '首批 01 · 云白 ' + sku + ' 码。良品包含锁库 ' + locked + ' 件，隔离件单列。',
      '良品账面 ' + good + ' 件，实点 ' + n + ' 件，差额 ' + (n - good) + ' 件。',
      '退件隔离账面 ' + held + ' 件，实点 ' + isolated + ' 件，差额 ' + (isolated - held) + ' 件。',
      differs ? '演示中已暂停本尺码锁库与出库。重新点数后由复核岗决定后续处理。' : '本轮状态为' + stage + '。核对后续出入库变化，必要时重新点数。',
      '只核对离线练习快照。协作单不调整本机账本，也不代替演示中的复核与放行。',
    ];
    const steps = [['warehouse', differs || state === 'redo' ? '按货位复点并核查良品和锁库流水' : '核对分码结存、锁库数与本轮凭证']];
    if (held || isolated) steps.push(['quality', '复核退件隔离及返修记录，排除首检未放行件']);
    steps.push(['finance', differs ? '复核差异原因和复盘记录，未核实前保留异常' : '归档核对记录，确认未重复记账']);
    return {title, steps, lines};
  }

  function materialDraft(fragment) {
    const parts = fragment.slice('#material/'.length).split('/');
    const items = [['提花面料', '米', 450, 18, 46], ['手工盘扣', '副', 540, 1, 9], ['同色里布', '米', 270, 4, 22]];
    if (parts.length !== 3) throw Error('请从完整采购单打开。');
    let budget = 0, received = 0;
    const lines = items.map(([name, unit, max, low, high], i) => {
      const match = /^(\d{1,3})-(\d{1,3})-(\d{1,6})-(\d{1,2})$/.exec(parts[i]);
      if (!match) throw Error('物料参数不完整，请重新打开采购单。');
      const [, order, good, rejected, rate] = match.map(Number);
      if (order > max || good > order || rate < low || rate > high || (i !== 1 && rate % 2) || (!order && rejected))
        throw Error('原料数量或价格异常，请重新核对。');
      budget += order * rate;
      received += good * rate;
      return name + '　订购 ' + order + unit + '，已收合格 ' + good + unit + '，累计退供 ' + rejected +
        unit + '，待补 ' + (order - good) + unit + '，单价 ' + rate + ' 元';
    });
    if (!budget) throw Error('全部使用已有库存，无需提交采购单。');
    const steps = [];
    if (received < budget) steps.push(['supply', '按原单催补缺料，核对退供及到货时间']);
    steps.push(['quality', '复核合格接收及退供记录'], ['warehouse', '核对 180 件的齐套用量与领料记录'],
      ['finance', '只按验收合格数量核对供应商账单']);
    lines.unshift('首批 240 件，已备 60 件，按其余 180 件核算材料。核准 ' + budget + ' 元，合格应付 ' + received + ' 元。');
    lines.push('仅生成练习任务草稿，不修改本机物料库存、采购单或应付账款。');
    return { title: received < budget ? '首批备料 · 待补交' : '首批备料 · 齐套复核', steps, lines };
  }

  function productionIssue(fragment) {
    const first = /^#firstpiece\/([3-6]\d|70)\/(0|[1-9]|1\d|20)$/.exec(fragment);
    if (first) {
      const height = +first[1], offset = +first[2];
      if (Math.abs(height - 50) <= 2 && offset <= 2) throw Error('两项均在工单模拟范围内，无需纠正首件。');
      return {
        title: 'B02 首件 · 开线前纠正',
        steps: [['make', '按超差项调整领口模板或扣位定位板'], ['quality', '记录复测值，达到封样要求再开线']],
        lines: [
          'MO-YW01-01 · B02 首件未通过。领高 ' + height + ' mm，扣位偏差 ' + offset + ' mm。',
          '本款模拟要求为领高 48 至 52 mm，扣位偏差不超过 2 mm。首件含在 B02 内，不重复计算成衣。',
          '仅拟整改交接，不在本机台账登记报工或放行。',
        ],
      };
    }
    const pack = /^#sewing\/([0-2])\/([1-9]|[1-5]\d|60)\/([1-9]|[1-5]\d|60)\/(0|60)$/.exec(fragment);
    if (!pack || +pack[2] > +pack[3]) throw Error('工单裁片包号、报工或隔离件数有误。');
    const external = pack[4] === '60' && pack[1] === '2', name = 'B0' + (+pack[1] + 2);
    const steps = [];
    if (external) steps.push(['supply', '核对外协交付批号与返修期限']);
    steps.push(['make', '按裁片包修复线迹并提交逐件记录'], ['quality', '核对本包复检合格件与仍隔离件']);
    return {
      title: name + ' · 车间返修复检', steps,
      lines: [
        'MO-YW01-01 · ' + name + ' · ' + (external ? '外协' : '主线') + '，计划 60 件，已报 ' + pack[3] +
          ' 件，隔离 ' + pack[2] + ' 件，尚未报工 ' + (60 - pack[3]) + ' 件。',
        '本次为过程返修，与终检时另一组待查的 4 件分开核对。不提前入库，不修改原工单。',
      ],
    };
  }

  function cashIssue(fragment) {
    const parts = /^#cashcheck\/(PO-YW01-01|MN-[A-Z0-9]{8}-\d{3})\/(SIM-\d{4,8})\/(-?[1-9]\d{0,10})\/([1-9]\d{0,10})$/.exec(fragment);
    if (!parts || parts[1].endsWith('-000') || +parts[4] > Math.abs(+parts[3]) ||
        (parts[1] === 'PO-YW01-01' && +parts[3] >= 0)) throw Error('模拟流水与未核销金额不符。');
    const [, ref, serial, left, amount] = parts;
    const purchase = ref === 'PO-YW01-01', direction = +left > 0 ? '收款' : '付款';
    return {
      title: '回执未明 · ' + serial,
      steps: [[purchase ? 'supply' : 'store', '调出已核账原单，核对收付方向与本次金额'],
        ['finance', '按原流水回查并记录结果，回执未明不得重复记账']],
      lines: [
        ref + ' · ' + serial + '，模拟' + direction + ' ' + (+amount / 100).toFixed(2) +
          ' 元，原单尚余 ' + (Math.abs(+left) / 100).toFixed(2) + ' 元。',
        '未查到明确结果前保留原号。本单仅供核对，不能提交银行操作或改变网页中的核销状态。',
      ],
    };
  }

  async function dropPlan(fragment) {
    const match = /^#dropplan\/([A-Z0-9]{8})\/([1-9]\d{0,2})\/(-?\d{1,14})\/(-?\d{1,14})\/(\d{1,14})\/(\d{1,3})\/([0-2])\/([1-9]|[12]\d|30)$/.exec(fragment);
    if (!match || +match[6] > 240 || +match[4] > +match[5]) throw Error('整款复盘参数有误，请从已签收的经营复盘重新打开。');
    const [, ref, count, netCash, margin, revenue, stock, choice, days] = match;
    const focus = [
      '商品与设计复核版型，提交试样方案，交品质组对照封样。',
      '店铺运营复核推广预算与试销条件，交财务核对单件贡献。',
      '计划采购按尺码复核追加量与交期，交仓库核对分码库存。',
    ][choice];
    await selectSample();
    const note = [
      '云纹外套 YW-01 · 首单演练 ' + ref + ' · 独立合成样本。已结 ' + count + ' 单，当前可售 ' + stock + ' 件。',
      '已结净收入 ' + (+revenue / 100).toFixed(2) + ' 元，已结贡献 ' + (+margin / 100).toFixed(2) +
        ' 元，净收付 ' + (+netCash / 100).toFixed(2) + ' 元。净收付仅含平台结算和首单原料付款，不等于经营贡献。',
      '已签收的经营决定：' + focus,
      '只拆分上述两个岗位的后续工作，约定 ' + days + ' 天内交付，时限不超过 ' + (+days * 24) +
        ' 小时。缺少的数据列入待核对项，不预测销量或追加金额，不复用其他批次的数量。',
    ];
    setTool('action_plan', note.join('\n'), [], { drop_ref: ref });
  }

  // Recalculate the signed proposal from its typed inputs. Never take a cash
  // balance, an inventory transaction or a dispatch instruction from a URL.
  function acceptedDraft(fragment) {
    const reject = () => { throw Error('交付凭证无法复算，请从整款复盘的已接收记录重新进入。'); };
    const [, ref, seq, days, type, ...args] = fragment.split('/');
    const check = (s, lo, hi) => {
      if (!/^(0|[1-9]\d{0,8})$/.test(s) || +s < lo || +s > hi) reject();
      return +s;
    };
    if (!/^[A-Z0-9]{8}$/.test(ref)) reject();
    check(seq, 1, 9999);
    check(days, 1, 30);
    // Optional checked result. Rebuild its limits from the original proposal,
    // without carrying over an authorisation or a transaction from the offline demo.
    const cut = args.indexOf('fix');
    const fix = cut < 0 ? null : args.splice(cut).slice(1);
    const method = fix ? check(fix.shift(), 0, 2) : null;
    const yuan = (n) => (n / 100).toFixed(2) + ' 元';
    const head = '首单 ' + ref + ' · 交付凭证 ' + seq + ' · 原交付约定 ' + days + ' 天';
    const lines = [head, '合成凭证复算。仅作练习分工，不自动批准、更改库存或对外执行。'];
    if (type === 'sample' && args.length === 5) {
      const [color, length, half, trim, count] = args.map((v, i) => check(v, [0,68,8,0,1][i], [2,88,14,1,12][i]));
      if (!color && length === 78 && half === 10 && !trim) reject();
      lines.push('V4 试样 ' + count + ' 件，V3 继续有效。',
        ['云白','烟蓝','绛红'][color] + ' · 衣长 ' + length + ' cm · 领高 ' + (half / 2) + ' cm · ' + (trim ? '素面' : '同色云纹'));
      if (fix) {
        if (fix.length !== 2) reject();
        const affected = check(fix[0], 1, count), inspected = check(fix[1], affected, count);
        lines.push('曾返修 ' + affected + ' 件，已复验 ' + inspected + ' 件，最终无未处理的不合格件。',
          '纠偏措施 · ' + ['复核纸样与放码','复核缝制定位','复核配色与整理'][method] + '。保留首单原版。');
        return { title: '返修复验与改版评审', lines, steps: [['quality','核对返修件与末次复验记录'],['design','确认纸样及工艺改动范围'],['lead','登记新版是否进入小批验证']] };
      }
      return { title: '试样与版型验证', lines, steps: [['design','提交试样与放码差异'],['quality','核对试样件数与规格'],['lead','记录是否进入改版评估']] };
    }
    if (type === 'trial' && args.length === 8) {
      const [price, cost, fee, freight, loss, stock, count, budget] = args.map((v,i) =>
        check(v, [1,1,2000,1200,0,1,1,0][i], [99999999,30000,2000,1200,12000,240,240,60000][i]));
      const unit = price - cost - fee - freight - loss;
      const contribution = unit * count - budget * 100;
      if (unit <= 0 || contribution < 0 || count > stock) reject();
      lines.push('可售 ' + stock + ' 件，预计成交 ' + count + ' 件，预算 ' + budget + ' 元。',
        '成交单价 ' + yuan(price) + '，成本 ' + yuan(cost) + '，服务费 ' + yuan(fee) + '，单件运费 ' + yuan(freight) + '，售后预留 ' + yuan(loss) + '。',
        '保本 ' + Math.ceil(budget * 100 / unit) + ' 件，预计贡献 ' + yuan(contribution) + '。按一件一单测算，非真实成交。');
      if (fix) {
        if (fix.length !== 5 || !/^(0|-?[1-9]\d{0,10})$/.test(fix[2])) reject();
        const sold = check(fix[0], 0, 240), spent = check(fix[1], 0, 99999999), gain = +fix[2];
        const more = check(fix[3], 0, Math.max(0, count - sold)), amount = check(fix[4], 0, 60000);
        const left = Math.max(0, budget * 100 - spent);
        if (gain > sold * price || (sold >= count && spent <= budget * 100 && gain >= contribution)) reject();
        if (amount * 100 > Math.min(more * unit, left)) reject();
        lines.push('净销 ' + sold + ' 件，已投 ' + yuan(spent) + '，实际贡献 ' + yuan(gain) + '，差额 ' + yuan(gain-contribution) + '。',
          '剩余预算 ' + yuan(left) + '。' + (more
            ? ['调整投放人群','更换主图再试','缩小投放范围'][method] + '，追加目标 ' + more + ' 件，拟投 ' + amount + ' 元，预计新增贡献 ' + yuan(more*unit - amount*100)
            : '停止追加投放 · ' + ['复核人群','复核主图','收缩范围'][method]) + '。尚未扣款。');
        return { title: '试销调整与预算复核', lines, steps: [['store','核对试销订单与净销差异'],['finance','核对剩余预算与预计贡献'],['lead','登记后续安排，不执行投放']] };
      }
      return { title: '试销预算与保本量', lines, steps: [['store','核对试销尺码与目标'],['finance','核对费用、保本量与预算'],['lead','登记是否继续试销']] };
    }
    if (type === 'reorder' && args.length === 6) {
      const cost = check(args[0], 1, 30000), budget = check(args[1], 0, 6000000);
      const lead = check(args[2], 1, 14), cap = check(args[3], 60, 60);
      const bySize = (s) => {
        const a = s.split('-').map((q) => check(q, 0, 240));
        if (a.length !== 4) reject();
        return a;
      };
      const stock = bySize(args[4]), need = bySize(args[5]);
      if (stock.reduce((n,x) => n+x, 0) > 240) reject();
      let qty = 0;
      for (const [i,size] of ['S','M','L','XL'].entries()) {
        const gap = need[i] - stock[i];
        const q = gap > 0 ? Math.max(12, Math.ceil(gap / 6) * 6) : 0;
        qty += q;
        lines.push(size + ' 码　可售 ' + stock[i] + ' · 需求 ' + need[i] + ' · 补 ' + q + ' 件');
      }
      if (qty * cost > budget || qty > lead * cap) reject();
      lines.push('交期 ' + lead + ' 天，日产 ' + cap + ' 件。' +
        (qty ? '建议追单 ' + qty + ' 件，投入 ' + yuan(qty * cost) + '，预算 ' + yuan(budget) : '暂缓补单，继续核对净出库与库存。'));
      if (fix) {
        if (fix.length !== 4 || !qty) reject();
        const day = check(fix[0], Math.ceil(qty/cap), 90), rejected = check(fix[1], 0, 3000*qty);
        const checked = check(fix[2], rejected ? qty : 0, qty), late = Math.max(0, day - lead);
        const extra = check(fix[3], late, 90);
        if (!late && !rejected) reject();
        lines.push('到齐 D' + day + '，迟交 ' + late + ' 天，累计退供 ' + rejected + ' 件，最终复验合格 ' + checked + ' 件。',
          '纠偏措施 · ' + ['提前锁产能','加做出货检验','改为分段交付'][method] + '。下次预留 ' + extra + ' 天，不重复入库或付款。');
        return { title: '供货复核与下批排期', lines, steps: [['quality','核对退供与复验范围'],['supply','确认交期余量与供方承诺'],['lead','确认下一批采购条件']] };
      }
      return { title: qty ? '首单分码追单复核' : '库存观察', lines, steps: [['warehouse','核对分码库存'],['supply','复核交期、起订量与成本'],['lead','登记补单或暂缓的依据']] };
    }
    reject();
  }

  async function proposal(fragment) {
    const sample = /^#sample\/([012])\/(6[89]|7\d|8[0-8])\/([456](?:\.5)?|7)\/([01])$/.exec(fragment);
    const parts = /^#batch\/([123]{4})$/.exec(fragment);
    let title, steps, lines;
    if (sample && fragment !== '#sample/0/78/5/0') {
      const [, color, length, neck, trim] = sample;
      const changes = [
        color !== '0' && '配色　云白 → ' + ['云白', '烟蓝', '绛红'][color] + '，打样核对面辅料色差',
        length !== '78' && '衣长　78 cm → ' + length + ' cm，修订纸样与排料单耗',
        neck !== '5' && '领高　5 cm → ' + neck + ' cm，复量领口与扣位',
        trim === '1' && '下摆　同色云纹 → 素面，复核绣花工价与商品图',
      ].filter(Boolean);
      title = 'V4 改款 · 复版试样';
      steps = [['design', '提交修订纸样和尺寸表'], ['supply', '核算面辅料与成本变化'], ['quality', '核对试样与复版要求']];
      lines = ['首批沿用 V3 封样，仅评审 V4 试样。', ...changes, '未列参数按封样处理。附试样记录和差异说明，验收后再决定是否改版。'];
    } else if (parts) {
      const units = [...parts[1]];
      const held = units.filter((n) => n !== '1').length;
      title = '首批复检 · ' + (held ? held + ' 件待再修' : '核对放行凭证');
      steps = held
        ? [['make', '按件号返修隔离品'], ['quality', '按封样复查并记录结论'], ['warehouse', '仅补录复检合格件并核单']]
        : [['quality', '复核首批放行凭证'], ['warehouse', '按件号核对已入库数量']];
      lines = [
        '批次 01 · 首检合格 236 件，另有 4 件返修。当前累计放行 ' + (240 - held) + ' 件，隔离 ' + held + ' 件。',
        ...units.map((n, i) => '01-' + (237 + i) + '　' + ['', '复检合格，已放行', '扣位偏差，继续隔离', '拆线痕迹，继续隔离'][n]),
        '单独记录返修结论，已放行件不得重复入库。此练习清单与试用台账独立。',
      ];
    } else if (fragment.startsWith('#accepted/')) {
      ({ title, steps, lines } = acceptedDraft(fragment));
    } else if (fragment.startsWith('#sewing/') || fragment.startsWith('#firstpiece/')) {
      ({ title, steps, lines } = productionIssue(fragment));
    } else if (fragment.startsWith('#cashcheck/')) {
      ({ title, steps, lines } = cashIssue(fragment));
    } else if (fragment.startsWith('#count/')) {
      ({ title, steps, lines } = countDraft(fragment));
    } else if (fragment.startsWith('#material/')) {
      ({ title, steps, lines } = materialDraft(fragment));
    } else if (fragment.startsWith('#receipt/')) {
      ({ title, steps, lines } = receiptDraft(fragment));
    } else {
      throw Error('演示参数不完整，请从改款台或首批复检单重新打开。');
    }
    await selectSample();
    return dispatchForm({
      route: 'custom', title: '练习 · ' + title, dept: steps[0][0],
      steps: steps.map(([department, title]) => ({ department, title })),
      body: ['云纹外套 YW-01 · 离线演示合成样本', ...lines].join('\n'),
    });
  }

  // Only map the fixed local fixtures to the reviews tool. Do not submit inference.
  async function review(fragment) {
    const lot = /^#review\/lot\/([0-2])\/([0-2])\/(none|-?\d{1,3})\/([0-4])$/.exec(fragment);
    const sale = /^#review\/order\/(MN-[A-Z0-9]{8}-\d{3})\/(S|M|L|XL)\/([0-2])\/(none|-?\d{1,3})\/([0-4])$/.exec(fragment);
    const invalid = () => { throw Error('复核单编号或测值不符，请回到复核原单。'); };
    if ((!lot && !sale) || sale?.[1].endsWith('-000')) invalid();
    const topic = lot ? Number(lot[1]) : Number(sale[3]) + 3;
    const step = Number((lot || sale).at(-1));
    const code = (lot || sale).at(-2);
    const value = code === 'none' ? null : Number(code) / 10;
    const [name, field, low, high, unit] = [
      ['袖口偏紧', '袖口平量', 12.7, 13.3, 'cm'], ['盘扣松动', '抽检 5 件中松扣', 0, 0, '件'],
      ['颜色差异', '同光源比色差值', 0, 2, 'ΔE'], ['尺码偏小', '胸围相对封样偏差', -1, 1, 'cm'],
      ['盘扣偏位', '扣位偏差', 0, 2, 'mm'], ['云纹勾线', '抽检 5 件中勾线', 0, 0, '件'],
    ][topic];
    if (value != null && (value > 40 || value < (low < 0 ? -20 : 0) ||
          (unit === '件' && (!Number.isInteger(value) || value > 5)) || step < 2)) invalid();
    if (step >= 3 && (value == null || value < low || value > high)) invalid();
    const note = ['云纹外套 YW-01 · 合成反馈 · ' + name];
    let sample;
    if (lot) {
      const i = Number(lot[2]);
      const [count, quote, measure] = [
        [[1,'扣起来有点紧，放下手臂还好。',13],[6,'S 码抬手时袖口勒，换了同款还是有点紧。',12.2],[1,'里面加针织衫，手腕这里略紧。',13.1]],
        [[1,'最上面那副扣子有些松。',0],[1,'扣眼边缘有线头。',1],[2,'第二副盘扣往外翘，想看看能不能加固。',2]],
        [[0,'',0],[2,'实物比主图暖一些，是云白吗？',3.4],[1,'房间里看起来偏米色。',1.4]],
      ][topic][i];
      if (!count) invalid();
      note.push('追单批次 0' + (i+2) + ' · S 码，签收 40 件，签收后 14 天内同类反馈 ' + count + ' 件。', '选取的原话样本仅 1 条。“' + quote + '”');
      sample = measure;
    } else {
      note.push('首批 01 · ' + sale[1] + ' · ' + sale[2] + ' 码。仅原单售后原因，未提供评价原话。');
      sample = [-1.4, 4, 1][topic - 3];
    }
    note.push('模拟标准 ' + field + ' ' + low + ' 至 ' + high + ' ' + unit + '，初检 ' + sample + ' ' + unit + '。',
      '当前环节 · ' + ['复核','分派','验证','签收','结案'][step] + (value == null ? '，还未复测。' : '，最近复测 ' + value + ' ' + unit + '。'),
      '区分反馈和复测证据，给出回访建议。不要推断未提供的原话、责任归属或整体退货率。');
    await selectSample();
    const source = lot ? 'lot/' + lot[1] + '/' + lot[2] : 'order/' + sale[1] + '/' + sale[2] + '/' + sale[3];
    setTool('reviews', note.join('\n'), [], { review_case: source });
  }

  function reviewWork(job) {
    const parts = job.options.review_case.split('/');
    const lot = parts[0] === 'lot';
    const topic = lot ? Number(parts[1]) : Number(parts[3]) + 3;
    const ref = lot ? 'RV-0' + (Number(parts[2]) + 2) + '-0' + (topic + 1) : 'RV-' + parts[1].slice(3);
    const [issue, department, action] = [
      ['袖口偏紧', 'make', '核实缝份版本、首件平量和复测记录'],
      ['盘扣松动', 'make', '核实盘扣加固记录与抽查结果'],
      ['颜色差异', 'studio', '复核同光源对照与商品图版本'],
      ['尺码偏小', 'design', '核对封样、放码表和尺码提示'],
      ['盘扣偏位', 'make', '核对扣位定位板和复测结果'],
      ['云纹勾线', 'make', '检查绣框及同工位成衣抽检记录'],
    ][topic];
    return dispatchForm({
      route: 'custom', title: ref + ' · ' + issue + '复查', dept: 'quality',
      steps: [
        { department: 'quality', title: '核实反馈来源与初检、复测证据' },
        { department, title: action },
        { department: 'support', title: '记录模拟回访结果或无需回访的依据' },
      ],
      body: [ref + ' · 云纹外套 YW-01 · 合成练习', '复核依据', job.instruction.slice(0, 1200),
        '已采纳分析 #' + job.id, job.result.body.slice(0, 3100)].join('\n'),
      job: job.id, previous: job.work_id,
    });
  }

  async function start(id) {
    await load();
    const r = resolve(id);
    await selectSample();
    const media = inputPics(r.role.target);
    const sample = media && data.assets.find((a) => a.name === '云纹外套-原图.webp' && a.mime.startsWith('image/'));
    const seed = ['R', 'M'].includes(r.role.mode) ? '' : brief(r);
    pickTool(r.key, seed, sample ? [sample.id] : [], defaults(r));
  }

  function panel(key) {
    if (!formOpts.exercise) return `<div class="exerciseStart">${button('试用样本', 'exercisePick', key, 'text mini', 'sheet')}</div>`;
    const r = resolve(formOpts.exercise);
    if (r.key !== key || st()?.code !== 'YW-01') return '';
    const fromLedger = reportTools().includes(tool) && !sheetTools.includes(tool) && !['color_check', 'visual_check'].includes(tool);
    const info = fromLedger
      ? '核算取试用账本中的记录。上方独立样本仅用于练习交接。'
      : sheetTools.includes(tool)
        ? '合成表用于核算练习，与题目单独取样。' + (tool === 'reconcile' ? '按今日重建初始账单，试用库有变动时会出现其他差异。' : '')
        : tool === 'color_check'
          ? attachment.length === 2
            ? '选择两张图的相同面料位置，再进行核对。画幅适配只用于测量练习，不能代替实物校色。'
            : '另选一张待检图，或先用原图制作三种画幅，选成图进行比色。'
          : r.role.mode === 'X'
            ? '仅在本机核对合成数据，不连接外部平台。'
            : '拟单后仍可调整岗位和交付要求，确认提交才会派单。';
    return `<div class="exerciseStrip">
      <div class="bar"><strong>合成练习　${h(r.id)}</strong>${button('换样本', 'exercisePick', key, 'text mini', 'refresh')}</div>
      <p>${h(r.source)}　<b>${h(r.value)}</b></p>
      <p>${h(r.prompt)}</p>
      <div class="exercisePair"><span>交接</span>${icon('arrow',16)}<span>${h(r.related.group)} · ${h(r.related.name)}</span></div>
      <small>${h(info)}</small>
      <div class="buttons">${tool === 'color_check' && attachment.length === 1 ? button('先制待检图', 'colorSource', r.id, 'prime mini', 'photo') : ''}${r.role.mode==='X' && canReview() ? button('核对本题', 'brDraft', r.id, 'prime mini', 'platform') : ''}${sheetTools.includes(tool) && !attachment.length ? button('添加合成表', 'exerciseFile', r.id, 'prime mini', 'sheet') : ''}${button('拟两步协作单', 'exercisePass', r.id, 'soft mini', 'flow')}</div>
    </div>`;
  }

  async function deliver(job) {
    await load();
    if (page !== 'ai' || jobData !== job || st()?.code !== 'YW-01') return;
    const r = resolve(job.options.exercise);
    if (r.key !== job.options.origin) throw Error('练习与原岗位不符，请核对原成果。');
    if (!data.approvals.some(x => x.id === job.id))
      throw Error('请刷新后再关联本版已采纳的成果。');
    const summary = (job.result.body || job.result.title || job.label).slice(0,1100);
    return relay(r, '本机成果 #' + job.id + '　' + job.label + '\n' + summary +
      '\n复核意见　' + job.review + '\n请打开关联成果核对完整内容，区分原练习与核算输入。', job);
  }
  function pass(id, proof = '') {
    const r = resolve(id);
    if (page !== 'ai' || formOpts.exercise !== id || st()?.code !== 'YW-01') return;
    holdDraft();
    const note = inputText.trim();
    return relay(r, [proof, note !== brief(r) ? note : ''].filter(Boolean).join('\n'));
  }
  function relay(r, extra, job) {
    const requirement = brief(r);
    return dispatchForm({
      route: 'custom',
      title: '练习 ' + r.id + ' · ' + r.role.name,
      dept: r.role.department,
      steps: [
        { department: r.role.department, title: ('核对' + r.role.name).slice(0, 32) },
        { department: r.related.department, title: ('复查' + r.related.name).slice(0, 32) },
      ],
      job: job?.id,
      previous: job?.work_id,
      body: [
        requirement,
        '首步交核对依据和处理意见。下一步结合「' + r.related.name + '」复查影响，记录结论。仅在试用库内办理。',
        extra && extra !== requirement ? '\n补充材料\n' + extra : '',
      ].filter(Boolean).join('\n'),
    });
  }

  Object.assign(actions, {
    exercisePick: async (key) => {
      await load();
      const code = Object.keys(samples).find((id) => samples[id].key === key);
      if (!code || page !== 'ai' || (formOpts.origin || tool) !== key) return;
      const row = samples[code];
      modal(
        '选择试用样本 · ' + catalogue[key].name,
        `<div class="full"><p>${h(row.source)}</p>${desc(h(row.rule))}
          <div class="exerciseChoices">${row.values.map((v,i) =>
            button((i ? 'B　' : 'A　') + v, 'exerciseStart', code + (i ? '-B' : '-A'), 'soft', 'sheet')).join('')}</div>
          ${desc('选择后将切到 YW-01，替换当前编辑区的草稿、选图及关联。已保存的资料和协作单不变。')}</div>`,
      );
    },
    exerciseStart: start,
    colorSource: (id) => {
      if (!sessionInfo.exercises || tool !== 'color_check' || formOpts.exercise !== id || attachment.length !== 1) return;
      setTool('resize', '', attachment, { returnColor: id, returnRole: formOpts.origin, returnOrigin: attachment[0] });
    },
    exercisePass: (id) => pass(id),
    exerciseFile: async (id) => {
      resolve(id);
      if (attachment.length || !sheetTools.includes(tool) || formOpts.exercise !== id) return;
      const file = await api('exercise/' + id);
      if (page !== 'ai' || formOpts.exercise !== id || st()?.code !== 'YW-01' || attachment.length) return;
      await uploadFiles([new File(['\uFEFF' + file.csv], file.name, { type: 'text/csv' })]);
    },
  });
  return { panel, start, load, deliver, pass, proposal, review, reviewWork, dropPlan, selectSample };
})();
