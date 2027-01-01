'use strict';
const favorites = [
  'detail',
  'qa',
  'action_plan',
  'vision',
  'reviews',
  'document',
  'photo',
  'poster',
  'stock_review',
];
const toolIcons = {
  vision: 'search',
  action_plan: 'flow',
  detail: 'sheet',
  qa: 'msg',
  reviews: 'chart',
  document: 'import',
  photo: 'photo',
  story: 'edit',
  video: 'video',
  claims: 'shield',
  price: 'shield',
  replenish: 'stock',
  daily: 'chart',
};
const prompts = {
  action_plan: '粘贴会议决定、异常记录或交付清单，生成可逐项确认的派单建议。',
  vision: '按选图顺序核对样衣，可指定检查点，例如领口、盘扣、纹样与拍摄角度。',
  detail: '平台、客群、风格和已核实的卖点。留空时按当前款式档案起草。',
  qa: '粘贴顾客的实际问题，如尺码、版型、库存或面料。',
  document: '说明要提取的字段，或直接上传规格单、样衣图、Excel、PDF。',
  reviews: '每条评价占一行，或选择去身份化的评价表。',
  story: '按选图顺序填写镜头内容、语气和卖点，自动起草字幕。',
  video: '每张图对应一行字幕，按选中顺序排列，每行最多 32 字。',
  titles: '目标平台、搜索词来源、字数限制。',
  claims: '粘贴待核查的标题或详情文案，并注明现有检测依据。',
  price: '附加的活动条件或优惠规则。',
  sizes: '粘贴或上传两个来源的尺寸表，请标注单位和量法。',
  insight: '粘贴顾客反馈，结合已登记的退货原因分析。',
  design: '目标客群、版型、面料、预算与开发要求。',
  daily: '按今天已登记的发货、退款和库存生成经营日报。',
  quality: '补充检验记录或上传检验单，结合近期批次分析。',
  replenish: '按复盘日期、当前可售与在制数量生成补单建议。',
};
const scenes = { hall: '银白展厅', sun: '日光长廊', dark: '暗场秀台', white: '白底', clear: '透明底' };
let tool = 'detail',
  catalogue = {},
  inputText = '',
  attachment = [],
  focusJob = 0,
  jobData = null,
  pollTimer = 0,
  formOpts = {},
  toolGroup = '';
function resetBench() {
  clearTimeout(pollTimer);
  inputText = '';
  attachment = [];
  focusJob = 0;
  jobData = null;
  tool = 'detail';
  formOpts = {};
}
function setTool(key, seed = '', ids = [], options = {}) {
  resetBench();
  tool = key;
  inputText = seed;
  attachment = [...ids];
  formOpts = options;
  route('ai');
}
function bench() {
  const label = data.tasks[tool] || catalogue[tool]?.name || '岗位任务';
  let toolList = favorites
    .map((k) => button(data.tasks[k], 'tool', k, k === tool ? 'on' : '', toolIcons[k]))
    .join('');
  let isPhoto = tool === 'photo',
    isVideo = tool === 'video';
  const media = inputPics(tool),
    opts = formOpts;
  const ids = attachment.map((id) => data.assets.find((a) => a.id == id)).filter(Boolean);
  return (
    header(
      'AI 工作台',
      button('知识库', 'libraryKB', '', 'soft', 'book') +
        button('任务记录', 'jobHistory', '', 'soft', 'log') +
        button('所有工具', 'tools', '', 'prime', 'menu'),
      st().code + '　/　' + st().name,
    ) +
    `<div class="tabs tools">${toolList}</div><div class="benchGrid">
 <form id="benchForm" class="panel composer"><div class="bar"><h2>${h(label)}</h2>${tag('V' + st().revision + ' · ' + (st().approved ? '已封样' : '待封样'), st().approved ? 'good' : '')}</div>
 ${opts.drop_ref ? `<p class="quiet">首单 ${h(opts.drop_ref)} · 独立合成数据</p>` : ''}
 ${opts.pairJob ? `<div class="bar pairSource"><span>图像核对 · 第 ${h(opts.pairNumber)} 张</span>${button('回到成图 #' + opts.pairJob, 'job', opts.pairJob, 'text mini', 'photo')}</div>` : ''}
 ${opts.returnColor ? '<p class="quiet">先制作三张成图。点所需画幅下方的「对比」，再点「取样比色」回到这组练习。</p>' : ''}
 ${workContext()}${toolFields(tool, opts, ids)}
 ${
   isPhoto
     ? `<div class="photoFields">
 <h3>场景与画幅</h3><div class="roomOpts">${Object.entries(scenes)
   .map(
     ([k, v], i) =>
       `<label><input type="checkbox" name="room" value="${k}" ${(opts.rooms || ['hall']).includes(k) ? 'checked' : ''}><i class="room ${k}"></i><small>${v}</small></label>`,
   )
   .join('')}</div>
 <div class="fields">${
   select(
     'ratio',
     '画幅',
     [
       ['1:1', '1:1 · 1080 × 1080'],
       ['3:4', '3:4 · 1080 × 1440'],
       ['9:16', '9:16 · 1080 × 1920'],
     ],
     opts.ratio || '3:4',
   ) +
   int('scale', '主体占比（%）', opts.scale ?? 88, 40, 140) +
   int('x', '水平偏移（%）', opts.x ?? 0, -35, 35) +
   int('y', '垂直偏移（%）', opts.y ?? 0, -35, 35)
 }</div></div>`
     : ''
 }
 ${tool === 'price' ? `<div class="fields">${cash('price', '活动到手价', opts.price ?? price(st().floor)) + cash('fee', '渠道费率（%）', opts.fee ?? 0) + cash('shipping', '单件运费', opts.shipping ?? 0)}</div>` : ''}
 ${isVideo ? int('seconds', '每张停留（秒）', opts.seconds ?? 3, 2, 8) : ''}
 ${!noText(tool) ? textBox('instruction', isVideo ? '字幕' : '任务材料与要求', inputText, `maxlength="6000" rows="6" placeholder="${h(prompts[tool] || '输入本次单据、约束和需要的交付物。可附资料。')}"`) : ''}
 <div class="benchFiles" ${attachmentTool(tool) && !opts.drop_ref ? '' : 'hidden'}><div class="bar filebar"><h3>${media ? '选取图片' : '附加资料'} · ${ids.length}</h3><div class="buttons">${button('资料库', 'files', '', 'text', 'photo')}<label class="btn soft mini fileAdd">${icon('upload', 15)}上传<input type="file" multiple id="benchUpload" accept="${sheetTools.includes(tool) ? '.csv,.xlsx,.xls' : media ? 'image/jpeg,image/png,image/webp' : '.jpg,.jpeg,.png,.webp,.pdf,.docx,.csv,.xlsx,.xls,.txt,.md'}"></label></div></div>
 <div class="picked">${ids.map((a, i) => `<button type="button" data-act="unpick" data-id="${a.id}" title="移除 ${h(a.name)}">${a.mime.startsWith('image/') ? `<img src="${fileUrl(a.id, true)}" alt="">` : icon('sheet')}<span>${i + 1}. ${h(a.name)}</span>${icon('close', 14)}</button>`).join('')}</div>
 </div><div class="composerFoot">
 <p class="note">${isPhoto ? '抠图和场景合成在本机完成，每次最多 12 张成图。' : isVideo ? '按选图顺序导出 720 × 1280 静音 MP4。' : rightTip()}</p>
 <button type="submit" class="btn prime">${icon(isPhoto ? 'photo' : isVideo ? 'video' : 'ai')}${isPhoto ? '生成商品图' : isVideo ? '导出短片' : actionLabel(label)}</button></div></form>
 <section class="panel output" id="result">${jobData ? resultView(jobData) : idleResult()}</section></div>
 <section class="panel" id="recent">${recentJobs()}</section>`
  );
}
function recentJobs() {
  return (
    `<div class="bar"><h2>最近任务</h2>${button('全部记录', 'jobHistory', '', 'text', 'arrow')}</div>` +
    jobRows(data.jobs.slice(0, 5))
  );
}
function idleResult() {
  return `<div class="bar"><h2>处理结果</h2>${tag(toolKind(tool) === '本机 AI' ? data.model.mode : toolKind(tool), 'sky')}</div><div class="readyArt"><div class="reticle">${icon(toolIcons[tool] || 'ai', 36)}</div><b>${tool === 'photo' ? '选择商品原图' : tool === 'video' ? '选择画面并填写字幕' : '等待本次任务'}</b><p>${h(st().name)} · ${h(st().code)} · V${st().revision}</p></div>`;
}
function jobRows(list) {
  return table(
    ['任务', '版本', '时间', '经手人', '状态', ''],
    list.map((j) => [
      h(j.label),
      'V' + j.revision,
      when(j.created),
      h(j.creator__username),
      badge(j.status),
      button('打开', 'job', j.id, 'text', 'arrow'),
    ]),
    '当前款式还没有任务记录。',
  );
}

function resultView(j) {
  const r = j.result,
    done = ['done', 'accepted', 'rejected'].includes(j.status);
  let html = `<div class="bar"><h2>${h(j.label)} · #${j.id}</h2>${badge(j.status)}</div>`;
  if (sessionInfo.trial && j.options?.exercise)
    html += '<p class="quiet">合成练习　' + h(j.options.exercise) + '</p>';
  if (['queued', 'running'].includes(j.status))
    return (
      html +
      `<div class="readyArt working"><div class="reticle">${icon('ai', 38)}</div><b>${h(j.progress || '本机处理中')}</b><p>${j.queued_before ? '前方还有 ' + j.queued_before + ' 个任务。' : ''}可以离开，稍后从任务记录查看。</p>${canReview() || j.creator_id === data.user.id ? button('取消任务', 'cancelRun', j.id, 'text mini') : ''}</div>`
    );
  if (!done)
    return html + desc(r.error || '任务未完成。') + button('重新编辑', 'rerun', j.id, 'soft', 'refresh');
  const files = r.assets || [];
  const editable =
    !r.tables &&
    !r.actions &&
    !files.length &&
    j.status === 'done' &&
    (canReview() || j.creator_id === data.user.id);
  const readOnly = editable ? '' : ' readonly';
  const old = st().revision !== j.revision;
  html += `<div class="resultBody">${old ? desc('此结果基于旧版 V' + j.revision + '，请重新核对。') : ''}
 ${
   files.length
     ? `<div class="deliveries">${files
         .map((id) =>
           j.task === 'video'
             ? `<video controls playsinline preload="metadata" src="${fileUrl(id)}"></video>${link('下载 MP4', fileUrl(id) + '?download=1', 'prime')}`
             : `<div class="delivery"><button type="button" data-act="viewAsset" data-id="${id}"><img src="${fileUrl(id, true)}" alt="商品图"></button><div class="buttons">${button('对比', 'compare', id, 'text') + link('原尺寸', fileUrl(id) + '?download=1', 'text')}</div></div>`,
         )
         .join('')}</div>`
     : ''
 }
 ${
   j.context?.程序核价
     ? `<div class="factbox">${Object.entries(j.context.程序核价)
         .map(([k, v]) => pair(k, h(v)))
         .join('')}</div>`
     : ''
 }
 ${j.task === 'vision' ? `<div class="previews">${j.files.map((id, i) => `<button type="button" data-act="viewAsset" data-id="${id}" aria-label="放大图 ${i + 1}"><img src="${fileUrl(id, true)}" alt="图 ${i + 1}"></button>`).join('')}</div>` : ''}
 ${r.actions ? proposalView(j) : r.tables ? imageReadings(j) + desc(r.body) + r.tables.map((a, i) => tableOutput(j, i)).join('') : files.length ? desc(r.body) : inp('resultTitle', '标题', r.title, 'id="resultTitle"' + readOnly) + textBox('resultText', '交付正文', r.body, 'id="resultText" rows="10"' + readOnly)}
 ${r.captions?.length ? textBox('subtitles', '分镜字幕', r.captions.join('\n'), 'id="subtitles" rows="4"' + readOnly) : ''}
 ${r.checks?.length ? `<div class="checks"><h3>待人工核实</h3>${r.checks.map((c) => `<p>${h(c)}</p>`).join('')}</div>` : ''}
 ${r.sources?.map((a) => `<details><summary>${h(a.name)} · 识别摘录</summary><pre>${h(a.excerpt)}${a.partial ? '\n… 仅显示摘录' : ''}</pre></details>`).join('') || ''}
 ${r.original ? `<details><summary>AI 原稿 · 已由 ${h(r.editor)} 修订 ${r.edit_version} 次</summary><pre>${h(r.original.title)}\n${h(r.original.body)}</pre></details>` : ''}
 ${r.draft ? `<details><summary>查看事实核对前的原稿</summary><pre>${h(r.draft)}</pre></details>` : ''}
 <details><summary>任务依据 · ${h(j.engine)}${r.basis ? ' / ' + h(r.basis) : ''}</summary><pre>${h(j.instruction)}\n${h(JSON.stringify(j.context, null, 2))}</pre></details>
 ${j.review ? desc('复核　' + j.review) : ''}</div>
 <div class="buttons outputButtons">
 ${toolResultLinks(j)}
 ${!old && j.status !== 'rejected' && j.task === 'story' ? button('制作短片', 'makeMovie', '', 'prime', 'video') : ''}
 ${!old && ['detail', 'photo', 'titles', 'video', ...layoutTools].includes(j.task) && j.status === 'accepted' ? button('带入上新', 'fromJob', '', 'prime', 'store') : ''}
 ${!files.length && editable ? button('保存修订', 'saveJob', j.id, 'soft', 'check') : ''}
 ${r.actions ? link('导出方案', '/api/job/' + j.id + '/download', 'text') : !r.tables && !files.length ? button('另存文本', 'downloadJob', '', 'soft', 'download') + button('复制', 'copyJob', '', 'text', 'copy') : ''}
 ${!old && j.status === 'done' && canReview() ? button('复核', 'assess', j.id, 'soft', 'shield') : ''}
 ${button(j.status === 'rejected' && !j.next_job ? '按意见修订' : r.tables || files.length ? '再次运行' : '重新编辑', 'rerun', j.id, 'text', 'refresh')}</div>`;
  return html;
}
function holdDraft() {
  let f = $('#benchForm');
  if (!f) return;
  let v = formData(f);
  inputText = v.instruction || '';
  formOpts = { ...formOpts, ...v, rooms: new FormData(f).getAll('room') };
}
async function sendJob(d, f) {
  holdDraft();
  let done = await act('start', {
    ...base(),
    task: ['M', 'R'].includes(roleOf()?.mode) ? formOpts.origin : tool,
    origin: formOpts.origin,
    work: formOpts.work,
    redoes: formOpts.redoes,
    basis: formOpts.basis,
    source: formOpts.source,
    instruction: inputText,
    files: attachment,
    options: formOpts,
    days: formOpts.days || range,
    end: formOpts.end || cutDate,
  });
  focusJob = done.job;
  if (formOpts.returnColor) formOpts.returnJob = focusJob;
  notice(done.message, false, done.job);
  await fetchJob(focusJob);
  if (innerWidth < 840) $('#result')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
async function fetchJob(id) {
  clearTimeout(pollTimer);
  let j;
  try {
    j = await api('job/' + id);
    // The operator can reassign a suggestion before issuing it. Resolve the
    // actual department, without replacing the job's original AI evidence.
    if (j.dispatches?.some((w) => w.department !== j.result.actions?.find((a) => a.position === w.position)?.department)) {
      j.departmentNames = await metadata().then((board) => board.dept, () => ({}));
    }
  } catch (err) {
    if (
      id == focusJob &&
      page === 'ai' &&
      data &&
      (!jobData || ['running', 'queued'].includes(jobData.status))
    ) {
      pollTimer = setTimeout(() => fetchJob(id).catch(showError), 7000);
    }
    throw err;
  }
  if (id != focusJob || j.style_id !== styleId || page !== 'ai') return;
  const active = ['running', 'queued'].includes(j.status);
  const toast = $('#notice');
  if (!active && toast.dataset.queuedJob === String(j.id)) {
    clearTimeout(toastTimer);
    toast.className = '';
    toast.textContent = '';
    delete toast.dataset.queuedJob;
  }
  const changed = data.jobs.find((x) => x.id === j.id)?.status !== j.status;
  if (!active && changed) {
    await loadState();
    if (id != focusJob || page !== 'ai' || j.style_id !== styleId || !$('#result')) return;
    $('#recent').innerHTML = recentJobs();
    $('#rail nav').innerHTML = roster();
  }
  if (
    !active ||
    !jobData ||
    jobData.status !== j.status ||
    j.progress !== jobData.progress ||
    j.queued_before !== jobData.queued_before
  ) {
    mergeMaterials(j.materials || []);
    jobData = j;
    if ($('#result')) $('#result').innerHTML = resultView(j);
  }
  if (active) pollTimer = setTimeout(() => fetchJob(id).catch(showError), 1300);
}
function mountBench() {
  if (focusJob && (!jobData || ['running', 'queued'].includes(jobData.status)))
    fetchJob(focusJob).catch(showError);
  pinCoordinates();
  $('#benchForm').oninput = () => {
    holdDraft();
    pinCoordinates();
  };
  $('#benchUpload').onchange = (e) => uploadFiles([...e.target.files]).catch(showError);
}
async function uploadFiles(fs) {
  if (!fs.length || busy) return;
  holdDraft();
  if (attachment.length + fs.length > attachmentLimit(tool))
    throw Error('本次最多选择 ' + attachmentLimit(tool) + ' 份资料，请先移除部分附件。');
  if (sheetTools.includes(tool) && fs.some((file) => !/[.](csv|xlsx?)$/i.test(file.name)))
    throw Error('请上传 CSV、XLS 或 XLSX 表格。');
  busy = true;
  try {
    const v = await act('upload', base(), fs);
    attachment = [...new Set([...attachment, ...v.assets])].slice(0, 8);
    await loadState();
    render();
    notice(v.message + ' 已选择 ' + attachment.length + ' 份。');
  } finally {
    busy = false;
  }
}
function mergeMaterials(rows) {
  const all = new Map(data.assets.map((a) => [a.id, a]));
  for (const a of rows) all.set(a.id, a);
  data.assets = [...all.values()].sort((a, b) => b.id - a.id);
}
async function includeAssets(ids = null) {
  if (ids ? ids.every((id) => data.assets.some((a) => a.id === id)) : data.assets.length >= data.asset_total)
    return;
  const response = await api('assets?style=' + styleId);
  if (response.style !== styleId) throw Error('款式已切换，请重新打开资料库。');
  data.assets = response.rows;
  data.asset_total = response.rows.length;
}
function mediaBar() {
  return `<div class="full mediaBar">
 <input aria-label="搜索文件" type="search" placeholder="文件名、编号" maxlength="120" autocomplete="off" id="mediaKeyword">
 <select id="mediaMode" aria-label="筛选文件">${options([
   ['', '全部'],
   ['current', '当前版本'],
   ['original', '上传原件'],
   ['made', '本机制作'],
   ['picked', '已选择'],
 ])}</select>
 <span></span><button type="button" class="btn soft mini" data-delta="-1">上一页</button><button type="button" class="btn soft mini" data-delta="1">下一页</button></div>
 <div class="full" id="mediaList"></div>`;
}
function browseMedia(rows, picked, render, refresh) {
  const search = $('#mediaKeyword'),
    filter = $('#mediaMode'),
    bar = search.parentElement;
  let pos = 0;
  function draw() {
    const term = search.value.trim().toLowerCase();
    const v = filter.value;
    const matches = rows.filter((a) => {
      if (term && !a.name.toLowerCase().includes(term) && a.id !== Number(term.replace(/^#/, '')))
        return false;
      return (
        !v ||
        (v === 'current' && a.revision === st().revision) ||
        (v === 'original' && !a.generated_by_id) ||
        (v === 'made' && a.generated_by_id) ||
        (v === 'picked' && picked.includes(a.id))
      );
    });
    const pages = Math.max(1, Math.ceil(matches.length / 18));
    pos = Math.max(0, Math.min(pos, pages - 1));
    const page = matches.slice(pos * 18, pos * 18 + 18);
    $('#mediaList').innerHTML = page.length
      ? render(page)
      : empty(rows.length ? '没有符合条件的文件。' : '请先从工作台上传资料。');
    bar.querySelector('span').textContent = `${matches.length} 份 · ${pos + 1} / ${pages}`;
    bar.querySelector('[data-delta="-1"]').disabled = pos === 0;
    bar.querySelector('[data-delta="1"]').disabled = pos + 1 === pages;
    if (refresh) refresh();
  }
  search.oninput = filter.onchange = () => {
    pos = 0;
    draw();
  };
  search.onkeydown = (e) => {
    if (e.key === 'Enter') e.preventDefault();
  };
  bar.onclick = (e) => {
    if (e.target.dataset.delta) {
      pos += Number(e.target.dataset.delta);
      draw();
    }
  };
  draw();
}
async function chooseFiles() {
  holdDraft();
  await includeAssets();
  const list = data.assets.filter((a) => canAttach(tool, a));
  const chosen = [...attachment];
  const limit = attachmentLimit(tool);
  function choices(rows) {
    return `<div class="picChoices library full">${rows
      .map(
        (
          a,
        ) => `<label class="pickPhoto"><input type="checkbox" name="file" value="${a.id}" ${chosen.includes(a.id) ? 'checked' : ''}>
 ${a.mime.startsWith('image/') ? `<img src="${fileUrl(a.id, true)}" loading="lazy" alt="${h(a.name)}">` : `<i>${icon('sheet', 32)}</i>`}<small>V${a.revision} · ${h(a.name)}</small><b class="picOrder"></b></label>`,
      )
      .join('')}</div>`;
  }
  modal(
    '本款资料库',
    desc('按点选顺序处理，翻页保留选择。最多 ' + limit + ' 份。') + mediaBar(),
    '使用所选',
    () => {
      if (chosen.length > limit) throw Error('最多选择 ' + limit + ' 份资料。');
      attachment = chosen;
      dlg.close();
      render();
    },
    true,
  );
  const f = $('#dialog-form');
  function refresh() {
    f.querySelector('[type=submit]').textContent = '使用所选 · ' + chosen.length;
    f.querySelectorAll('.pickPhoto').forEach((row) => {
      const idx = chosen.indexOf(+row.querySelector('input').value);
      row.querySelector('.picOrder').textContent = idx >= 0 ? String(idx + 1) : '';
    });
  }
  browseMedia(list, chosen, choices, refresh);
  f.onchange = (e) => {
    if (e.target.name !== 'file') return;
    const n = Number(e.target.value),
      i = chosen.indexOf(n);
    if (i >= 0) chosen.splice(i, 1);
    if (e.target.checked) chosen.push(n);
    refresh();
  };
}
function jobText() {
  return [$('#resultTitle')?.value, $('#resultText')?.value, $('#subtitles')?.value]
    .filter(Boolean)
    .join('\n\n');
}
// The renderer groups all variants of a single input together. Never compare a
// later input's output against the first original, even for a multi-room batch.
function matchedImage(id) {
  const j = jobData, assets = j?.result.assets || [], index = assets.indexOf(Number(id));
  const variants = j?.task === 'photo' ? j.options.rooms?.length : j?.task === 'resize' ? 3 : 1;
  if (index < 0 || !variants || j.files.length * variants !== assets.length)
    throw Error('无法确认当前成图的原片，请重新选择制作任务。');
  const group = Math.floor(index / variants);
  return { j, assets, index, group, origin: j.files[group], result: assets[index], box: j.result.geometry?.[index] };
}

function compare(id) {
  const { j, assets, index, group, origin, result, box: m } = matchedImage(id);
  const allowed = j.revision === st().revision && j.status !== 'rejected';
  const assetName = (n) => h(data.assets.find(a=>a.id===n)?.name || ('#' + n));
  const image = (n, label) =>
    `<figure><img src="${fileUrl(n)}" alt="${label}"><figcaption>${label} · ${assetName(n)}</figcaption></figure>`;
  const compareBox = m
    ? `<div class="compare full" style="aspect-ratio:${m.ratio};width:min(100%,${m.ratio * 50}dvh);height:auto;margin:auto"><img src="${fileUrl(result)}" alt="成图">
 <div class="beforeLayer"><img src="${fileUrl(origin)}" alt="原图" style="width:${m.width * 100}%;height:${m.height * 100}%;max-width:none;top:${m.top * 100}%;left:${m.left * 100}%;object-fit:fill"></div>
 <span></span><input type="range" min="0" max="100" value="50" aria-label="原图显示比例"></div>
 <div class="bar full"><span>原图 · ${assetName(origin)}</span><span>成图</span></div>`
    : `<div class="imagePair full">${image(origin,'原图')}${image(result,'成图')}</div>`;
  const step = (delta) => {
    const to = assets[index + delta];
    return to ? button(delta > 0 ? '下一张 →' : '← 上一张', 'compare', to, 'text mini') : '<span></span>';
  };
  modal(
    '原图与成图',
    (assets.length > 1 ? `<div class="pairStep full">${step(-1)}<b>原图 ${group + 1}　·　成图 ${index + 1} / ${assets.length}</b>${step(1)}</div>` : '') +
      compareBox +
      `<div class="buttons pairChecks full">${allowed
        ? button('取样比色','pairColor',result,'prime','search') + button('检查规格','pairSize',result,'soft','photo') + button('AI 看图','pairVision',result,'soft','ai')
        : tag('历史结果 · 仅供查看', 'warm')}${link('下载成图',fileUrl(result)+'?download=1','text')}</div>`,
    null, null, true,
  );
  if (m)
    $('.compare input').oninput = (e) => $('.compare').style.setProperty('--split', e.target.value + '%');
}

async function auditImage(id, key) {
  const { j, origin, result, index, box } = matchedImage(id);
  if (j.revision !== st().revision || j.status === 'rejected') throw Error('请先选取本版成图。');
  const pair = [origin, result];
  await includeAssets(pair);
  if (jobData?.id !== j.id || page !== 'ai') return;
  if (useTaskFiles(key, pair).length !== 2) throw Error('缺少原片或成图，请重新选择。');
  const opts = { ...contextFor(j), pairJob: j.id, pairNumber: index + 1 };
  if (key === 'color_check') {
    // Map the original centre into its actual composition. Both marks remain editable.
    if (box) {
      const percent = v => Math.min(100, Math.max(0, Math.round(v * 100)));
      opts.x2 = percent(box.left + box.width / 2);
      opts.y2 = percent(box.top + box.height / 2);
    }
    if (j.task === 'crop') {
      opts.x1 = j.options.cx;
      opts.y1 = j.options.cy;
    }
    if (sessionInfo.exercises && tool === 'resize' && formOpts.returnColor && j.id === formOpts.returnJob && origin === formOpts.returnOrigin) {
      opts.exercise = formOpts.returnColor;
      opts.origin = formOpts.returnRole;
    }
  }
  const instruction = key === 'vision' ? '第 1 张是对应原片，第 2 张是成图。检查主体边缘、色调、扣位、纹样和裁切，列出需人工复核的位置。' : '';
  setTool(key, instruction, pair, opts);
}
Object.assign(actions, {
  files: chooseFiles,
  compare,
  pairColor: (id) => auditImage(id, 'color_check'),
  pairSize: (id) => auditImage(id, 'visual_check'),
  pairVision: (id) => auditImage(id, 'vision'),
  unpick: (id) => {
    holdDraft();
    attachment = attachment.filter((x) => x != id);
    render();
  },
  job: async (id) => {
    dlg.close();
    focusJob = Number(id);
    jobData = null;
    await fetchJob(focusJob);
    if ($('#result')) $('#result').scrollIntoView({ block: 'nearest' });
  },
  viewAsset: (id) =>
    modal(
      '查看图片',
      `<img class="largePic full" src="${fileUrl(id)}" alt="商品图片">${link('下载图片', fileUrl(id) + '?download=1', 'prime')}`,
      null,
      null,
      true,
    ),
  saveJob: (id) =>
    update(
      'draft',
      {
        id,
        edit_version: jobData.result.edit_version || 0,
        title: $('#resultTitle').value,
        body: $('#resultText').value,
        captions: $('#subtitles')?.value || '',
      },
      { after: () => fetchJob(id) },
    ),
  assess: (id) => {
    if (
      $('#resultText') &&
      ($('#resultText').value !== jobData.result.body ||
        $('#resultTitle').value !== jobData.result.title ||
        ($('#subtitles')?.value || '') !== (jobData.result.captions || []).join('\n'))
    )
      throw Error('请先保存修订，再复核已保存的内容。');
    modal(
      '复核生成结果',
      desc('确认复核已保存的版本。复核结束后，如需再修改，可重新编辑并生成。') +
        select(
          'review',
          '结果',
          [
            [1, '采纳'],
            [0, '退回'],
          ],
          1,
          'full',
        ) +
        textBox('note', '复核意见', '', 'required'),
      '确认',
      (d) =>
        update(
          'assess',
          { id, edit_version: jobData.result.edit_version || 0, note: d.note, approve: d.review === '1' },
          { after: () => fetchJob(id) },
        ),
    );
  },
  fromJob: () =>
    listingForm({
      title: $('#resultTitle')?.value || '',
      body: jobData.task === 'titles' ? '' : $('#resultText')?.value || '',
      source_job_id: jobData.task === 'detail' && jobData.status === 'accepted' ? jobData.id : null,
      video_id: jobData.task === 'video' ? jobData.result.assets[0] : null,
      assets:
        jobData.task !== 'video' && jobData.result.assets?.length
          ? jobData.result.assets
          : jobData.files.filter((id) => images().some((a) => a.id === id)),
    }),
  makeMovie: () => setTool('video', $('#subtitles')?.value || '', jobData.files, contextFor(jobData)),
  downloadJob: () => {
    let a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([jobText()], { type: 'text/plain;charset=utf-8' }));
    a.download = st().code + '-' + jobData.label + '.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  copyJob: async () => {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(jobText());
      notice('已复制正文。');
    } else {
      $('#resultText').select();
      notice('已选中正文，请使用复制快捷键。');
    }
  },
});
pages.ai = bench;
