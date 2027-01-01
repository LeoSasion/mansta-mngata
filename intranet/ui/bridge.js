'use strict';

pages.platform = () => '<div id="bridge" aria-live="polite"><p class="quiet">正在读取平台接入清单…</p></div>';
const mountBridge = (() => {
  let info,
    run,
    show = 'all',
    which = '',
    query = '',
    batch = 1,
    group = '',
    pathFilter = '',
    pending = false,
    queryText = '';
  const roles = () => info.entries;
  const entry = (code) => roles().find((x) => x.code === code || x.key === code);
  const allowed = () => info.trial && st();
  const queryInfo = () => api('platform?style=' + (st()?.id || ''));
  const out = (type, props = {}) => '/api/platform/export/' + type + '?' + new URLSearchParams(props);
  const downloadExample = (code) =>
    link('下载合成样本', out('sample', { code, style: st()?.id }), 'text mini');
  const rowName = (code) =>
    entry(code)?.name || { all: '全部 27 项', jst: '聚水潭七项联查' }[code] || '合成核对';
  const marker = (state, text) => `<span class="brMark ${h(state)}">${h(text || info.states[state])}</span>`;
  const runButton = (code, label = '运行合成核对', type = 'prime') =>
    button(label, 'brCheck', code, type, 'arrow');
  const transfer = (code, btn = '上传合成表') =>
    canReview() ? button(btn, 'brUpload', code, 'soft mini', 'upload') : '';
  const source = (k) => `<div class="brPath"><b>${h(k.label)}</b><code>${h(k.path)}</code></div>`;
  const startTrial = () =>
    sessionInfo.local && !sessionInfo.trial
      ? '<a href="http://127.0.0.1:8819/#platform" target="_blank" rel="noopener" class="btn prime">打开本机试用库 ↗</a>'
      : desc('请在独立试用库选择合成款式。');
  const navigation = () =>
    `<div class="brNav">${button('接入清单', 'brHome', '', 'text mini', 'left')}${button('核对历史', 'brHistory', '1', 'text mini', 'log')}</div>`;
  const mapNodes = [
    ['11.06', '款式物料', 'style'],
    ['11.05', '采购入库', 'factory'],
    ['05.05', '在售监测', 'store'],
    ['10.03', '退款拦截', 'shield'],
    ['10.05', '仓库停发', 'stock'],
    ['10.06', '超时催派', 'log'],
    ['09.16', '退款通知', 'msg'],
  ];
  function diagram() {
    const branches = mapNodes
      .map(([code], i) => {
        const left = i < 3,
          x = left ? 16 : 84,
          y = left ? 17 + i * 33 : 12.5 + (i - 3) * 25;
        const d = left ? `M ${x} ${y} C 35 ${y} 33 50 50 50` : `M 50 50 C 67 50 65 ${y} ${x} ${y}`;
        const offset = left ? 12 : 46;
        return `<defs><linearGradient id="signal${i}" gradientUnits="userSpaceOnUse" x1="-13" x2="0" y1="0" y2="0">
          <stop stop-color="#efff19" stop-opacity="0"/><stop offset=".72" stop-color="#efff19" stop-opacity=".72"/>
          <stop offset=".94" stop-color="#fcffac"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
          <animateTransform attributeName="gradientTransform" type="translate" from="${offset} 0" to="${offset + 54} 0" dur="3.6s" begin="-${(i * 1.17).toFixed(2)}s" repeatCount="indefinite"/></linearGradient></defs>
          <path vector-effect="non-scaling-stroke" d="${d}"/><path class="brPulse" stroke="url(#signal${i})" vector-effect="non-scaling-stroke" d="${d}"/>`;
      })
      .join('');
    const node = ([code, name, symbol]) =>
      `<button data-act="brInfo" data-id="${code}">${icon(symbol, 16)}${name}</button>`;
    return `<div class="brTopology">
      <svg preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true">${branches}</svg>
      <div class="brBranches">${mapNodes.slice(0, 3).map(node).join('')}</div>
      <button class="brCenter" data-act="brSources" aria-label="查看聚水潭八个只读接口"><b>聚水潭</b><small>8 个查询</small></button>
      <div class="brBranches">${mapNodes.slice(3).map(node).join('')}</div></div>`;
  }
  function catalog() {
    const search = `<div class="brFilter"><input type="search" aria-label="搜索业务或权限" id="brSearch" placeholder="搜索业务、接口或权限" value="${h(queryText)}">
      <select id="brGroup" aria-label="业务分组">${options([['', '全部分类'], ...[...new Set(roles().map((x) => x.group))].map((x) => [x, x])], group)}</select></div>`;
    return `${header(
      '平台协同',
      link('权限清单', out('catalog'), 'text mini') +
        (allowed() ? link('全套合成样本', out('exercises', { style: st().id }), 'text mini') : '') +
        (allowed()
          ? button('核对历史', 'brHistory', '1', 'soft', 'log') + runButton('all', '核对全部 27 项')
          : ''),
      info.trial ? '本机演练 / 合成数据' : '接入规划 / 外部连接未启用',
    )}
      <section class="brLead">
      <div class="brCaption"><span class="eyebrow">聚水潭　/　优先接入</span>
      <h2>从入库到退款，七项联查</h2>
      <p>${allowed() ? `用「${h(st().name)}」回放合成订单，查出差异后交给对应部门复核。` : '可查看每项所需的接口与授权。合成演练与正式账本分开。'}</p>
      <div class="buttons">${allowed() ? runButton('jst', '运行七项联查') + transfer('jst', '导入回放包') : startTrial()}</div>
      <div class="brHint">${allowed() ? downloadExample('jst') : ''}${button('接口明细', 'brSources', '', 'text mini', 'book')}</div>
      </div>${diagram()}</section>
      ${allowed() && info.recent[0] ? `<button class="brRecent" data-act="brResult" data-id="${info.recent[0].id}"><span>最近一次 <b>#${info.recent[0].id}　${h(rowName(info.recent[0].code))}</b></span><span>${when(info.recent[0].created)}　查看结果 ${icon('arrow', 16)}</span></button>` : ''}
      <div class="brGuide"><div class="bar"><h2>外部业务 <small id="brN"></small></h2>${search}</div>
      <div class="brApproach" aria-label="接入路径">${['', ...new Set(roles().map((r) => r.approach))].map((k) => `<button data-act="brApproach" data-id="${h(k)}" aria-pressed="${pathFilter === k}">${h(k || '全部路径')} <b>${roles().filter((r) => !k || r.approach === k).length}</b></button>`).join('')}</div>
      <div id="brList"></div></div>`;
  }
  function renderList() {
    const term = queryText.trim().toLowerCase();
    const matched = roles().filter(
      (r) =>
        (!pathFilter || pathFilter === r.approach) &&
        (!group || group === r.group) &&
        [
          r.code,
          r.name,
          r.group,
          r.approach,
          r.channel,
          r.api,
          r.local,
          r.needs,
          r.rpa,
          ...r.methods.map((m) => m.path),
        ]
          .join(' ')
          .toLowerCase()
          .includes(term),
    );
    $('#brN').textContent = matched.length + ' / 27';
    $('#brList').innerHTML =
      matched
        .map(
          (r) => `<div class="brPlan"><button class="brPlanOpen" data-act="brInfo" data-id="${r.code}">
      <span class="brCode">${r.code}</span><span class="brRole">${h(r.name)}<small>${h(r.group)}　/　${h(info.departments[r.dept])}</small></span>
      <span class="brLocal">${h(r.local)}<small>${h(r.approach)}${r.channel ? ' / ' + h(r.channel) : ''}${r.calendar ? ' / 本地日历' : ''}</small></span></button>
      <div class="buttons">${demoAction(r) || button('接入条件', 'brInfo', r.code, 'text mini', 'key')}${allowed() ? runButton(r.code, '核对', 'soft mini') : ''}</div></div>`,
        )
        .join('') ||
      empty('没有匹配的业务，请调整分组或关键词。', button('清除筛选', 'brClear', '', 'soft mini'), 'search');
  }

  const demoAction = (item) =>
    sessionInfo.exercises && allowed() && (item.jst || canReview())
      ? button(item.jst ? '补证对照' : '修改样本', 'brDraft', item.code, 'text mini', item.jst ? 'search' : 'edit')
      : '';
  const previewItem = (row) => row
    ? `<div class="brCheckLine">${marker(row.state)}<strong>${h(row.title)}</strong></div>
       <p>${h(row.evidence)}</p><small>${h(row.next)}</small>`
    : `<strong>没有唯一对应记录</strong><p>保留原状态，按业务编号和核对范围补查。</p>`;

  function compareEvidence(code, pairs, episode) {
    const shifts = pairs.filter(({before, after}) => after && before.state !== after.state).length;
    modal(
      rowName(code) + ' · 补证对照',
      `<div class="full brProofPanel">
       ${episode?`<div class="brEpisode"><strong>合成练习　${h(episode)}</strong><small>仅回放题目中的凭证</small></div>`:''}
       <label ${pairs.length===1?'hidden':''}>合成样本 · ${pairs.length} 项中有 ${shifts} 项状态变化
         <select id="brComparePick">${options(pairs.map(({before:r,after:a},i) => [
          i, fixed(i+1)+'　'+r.ref+'　'+info.states[r.state]+' → '+(a ? info.states[a.state] : '待核对'),
         ]),0)}</select>
       </label>
       <div id="brDelta" aria-live="polite"></div>
       <div class="brSheetFoot"><small>对照内置样本，无外部请求，不更新原单。</small>
         ${episode ? '<button class="btn prime" type="button" id="brProofHandoff">带依据拟协作单</button>'
           : button('查看接入条件', 'brInfo', code, 'soft mini', 'key')}</div>
       </div>`,
      null, null, true,
    );
    const pick = $('#brComparePick');
    pick.onchange = () => {
      const { before, after } = pairs[Number(pick.value)];
      $('#brDelta').innerHTML = `<h3>${h(rowName(before.code))}　${h(before.ref)}</h3>
        <div class="brEvidencePair">
        <div><h4>初次核对</h4>${previewItem(before)}</div>
        <div><h4>补充凭证后</h4>${previewItem(after)}</div></div>`;
    };
    const changed = pairs.findIndex(({ before, after }) => after && before.state !== after.state);
    pick.value = String(Math.max(0, changed));
    pick.onchange();
    if (episode) $('#brProofHandoff').onclick = async () => {
      const {before, after} = pairs[Number(pick.value)];
      const proof = (row) => row ? [row.title,row.evidence,row.next].join(' · ') : '不能唯一匹配，保留原状态';
      try {
        const text = ['合成记录　' + before.ref, '初检　' + proof(before), '模拟补证　' + proof(after)].join('\n');
        await trialDesk.pass(episode, text);
      } catch (err) { showError(err); }
    };
  }

  // Use exactly the bytes the existing CSV importer will receive. Editing even a
  // single field invalidates the earlier preview, including cross-row checks.
  function worksheet(code, sample, context) {
    const { fields, records } = sample;
    const episode = context.exercise;
    const expired = episode === '03-08-B';
    const rows = records.map((r) => ({ ...r }));
    const columns = (row) => row.map((s) => '"' + String(s).replaceAll('"','""') + '"').join(',');
    const file = () => new File(
      ['\uFEFF' + [fields,...rows.map((r) => fields.map((k) => r[k]))].map(columns).join('\r\n')],
      '合成试算-' + code + '.csv', { type: 'text/csv' },
    );
    let selected = 0, changed = 0, preview = null, checking = false;
    modal(
      rowName(code) + ' · 修改合成样本',
      `<div class="full brSheet">
       ${episode ? `<div class="brEpisode"><strong>合成练习　${h(episode)}</strong>
        ${expired ? button('载入新一期合成预报', 'brDraft', '03-08-A', 'soft mini', 'refresh') : '<small>只核对下表，保存后可从差异行派单。</small>'}</div>` : ''}
       <div class="brSheetHead">
       <label>选择记录
         <select id="brSheetPick">${options(records.map((row, i) => [i, fixed(i+1)+'　'+(code === '03.08' ? row['日期'] : fields.slice(0,2).map(k=>row[k]).join(' / '))]),0)}</select>
       </label>
       <button type="button" id="brSheetReset" class="btn text mini">${icon('refresh',16)}还原本行</button></div>
       <div class="brSheetBody"><div id="brSheetFields"></div><div class="brSheetReport">
         <div id="brSheetState" role="status"></div>
         <div id="brSheetRead"></div></div>
       </div>
       <div class="brSheetFoot"><small>从内置样本开始，保存为新的本机记录，不修改原单。</small>
        <div class="buttons"><button type="button" id="brSheetTry" class="btn prime">试算全部</button>
        <button type="button" id="brSheetSave" class="btn soft" disabled>保存核对</button></div>
       </div></div>`,
      null, null, true,
    );
    const editor = $('#brSheetFields'), read = $('#brSheetRead'), status = $('#brSheetState');
    const test = $('#brSheetTry'), save = $('#brSheetSave'), pick = $('#brSheetPick');
    function valid() {
      return dlg.open && editor.isConnected && context.style === st()?.id && context.revision === st()?.revision;
    }
    function audit(result, label) {
      const counts = Object.entries(result.counts).filter(([,n]) => n).map(([s,n]) => info.states[s]+' '+n);
      status.textContent = label+'　·　'+counts.join(' / ');
      read.innerHTML = result.rows.map((r, i) => `<article>
        <h4>${fixed(i+1)}　${h(r.ref)}</h4>${previewItem(r)}
        </article>`).join('');
      read.scrollTop = 0;
    }
    function dirty() {
      changed++;
      preview = null;
      save.disabled = true;
      save.className = 'btn soft';
      test.className = 'btn prime';
      status.textContent = '已修改 · 待重新试算';
      read.innerHTML = '<p>会重新核对全部记录，检查跨行冲突。</p>';
      const error = $('#dialog-form .err');
      if (error) error.hidden = true;
    }
    function draw(){
      const row = rows[selected];
      editor.innerHTML = fields.map((k,i) => {
        const source = records[selected][k];
        const value = row[k];
        const control = ['是','否'].includes(source)
          ? `<select data-col="${i}">${options([['是','是'],['否','否']],value)}</select>`
          : `<input data-col="${i}" ${/^\d{4}-\d{2}-\d{2}/.test(source)?'data-calendar':''} maxlength="120" autocomplete="off" value="${h(value)}">`;
        return `<label class="${value!==source?'edited':''}"><span>${h(k)}</span>${control}</label>`;
      }).join('');
    }
    editor.oninput = (e) => {
      const k = fields[Number(e.target.dataset.col)];
      rows[selected][k] = e.target.value;
      e.target.closest('label').classList.toggle('edited', e.target.value!==records[selected][k]);
      dirty();
    };
    pick.onchange = () => { selected=Number(pick.value);draw(); };
    $('#brSheetReset').onclick = () => { rows[selected]={...records[selected]};dirty();draw(); };
    test.onclick = async () => {
      if (checking || !valid()) return;
      const revision = changed, packet = file();
      checking = true;
      save.disabled = test.disabled = true;
      status.textContent = '正在核对合成表…';
      $('#dialog-form .err').hidden = true;
      try {
        const response = await api('platform/preview',context,[packet]);
        if(!valid() || revision!==changed)return;
        audit(response,'试算结果');
        preview = packet;
        save.disabled = false;
        test.className = 'btn soft';
        save.className = 'btn prime';
        if(innerWidth < 740)status.scrollIntoView({block:'center'});
      } catch (error) {
        if(valid() && revision===changed){
          preview = null;
          status.textContent = '试算未通过';
          read.replaceChildren();
          showError(error);
        }
      } finally {
        checking = test.disabled = false;
      }
    };
    save.onclick = async () => {
      if (!valid() || !preview || pending || busy || checking) return;
      const proof = preview, form = editor.closest('.brSheet');
      preview = null;
      form.inert = true;
      save.disabled = test.disabled = true;
      try {
        await execute(code,'file',proof);
      } catch (error) {
        if (valid()) {
          status.textContent = '请检查核对历史后再继续';
          showError(error);
        } else notice(error.message,true);
      } finally { form.inert = false; test.disabled = false; }
    };
    draw();
    if (expired) {
      test.disabled = true;
      editor.inert = true;
      $('#brSheetReset').hidden = true;
    }
    audit(sample, episode ? '本题输入' : '原始样本');
  }

  let lastDraft = 0;
  async function openDraft(key) {
    const exercise = /^[0-9]{2}-[0-9]{2}-[AB]$/.test(key) ? key : undefined;
    const code = exercise ? key.slice(0,5).replace('-', '.') : key;
    const from = page, id = st()?.id, request = ++lastDraft;
    // A queued close event may still be cleaning up the previous form.
    const activeDialog = () => dlg.open ? dlg.firstElementChild : null;
    const previous = activeDialog();
    if (exercise && (!info || from !== 'platform')) {
      const meta = await queryInfo();
      if (from !== page || request !== lastDraft || id !== st()?.id || previous !== activeDialog()) return;
      info = meta;
    }
    const item = entry(code);
    if (!allowed() || !item || (!item.jst && !canReview())) return;
    const context = { ...base(), code, synthetic:true, exercise };
    const sample = await api('platform/preview', context);
    if (request !== lastDraft || from !== page || previous !== activeDialog()
        || st()?.id !== context.style || st()?.revision !== context.revision) return;
    if (item.jst) compareEvidence(code, sample.pairs, exercise);
    else worksheet(code,sample,context);
  }
  function infoModal(code) {
    const row = entry(code);
    if (!row) return;
    modal(
      row.name,
      `<div class="full brDetails">
      <div class="eyebrow">${row.code}　/　${h(row.group)}　/　${h(info.departments[row.dept])}</div>
      <p class="brWhat">${h(row.local)}</p>
      ${[
        ['建议路径', row.approach + (row.channel ? ' / ' + row.channel : '')],
        ['API 可接范围', row.api],
        ['RPA 与人工边界', row.rpa],
        ['所需授权及资料', row.needs],
        ['平台验收凭证', row.proof],
      ]
        .map(([title, value]) => `<dl><dt>${title}</dt><dd>${h(value)}</dd></dl>`)
        .join('')}
      ${row.methods.map(source).join('')}
      <p class="hint">仅在本机核对虚构数据。不会访问平台、发送消息或变更正式单据。</p>
      <div class="buttons">${allowed() ? runButton(row.code) + demoAction(row) + transfer(row.code, row.jst ? '导入回放包' : '导入合成表') + downloadExample(row.code) : startTrial()}
      ${st() && page !== 'ai' ? button('打开岗位工具', 'brRole', row.key, 'text mini', 'ai') : ''}</div></div>`,
      null,
    );
  }
  function historyModal(meta, p) {
    modal(
      '本款核对历史',
      `<div class="full brHistory">${
        meta.recent
          .map(
            (
              r,
            ) => `<button data-act="brResult" data-id="${r.id}"><span class="brCode">#${r.id}</span><span><b>${h(rowName(r.code))}</b><small>${h(meta.origins[r.origin])}　/　V${r.revision}　/　${h(r.actor__username)}　${when(r.created)}</small></span>
      <span>${marker('hold', r.counts.hold + ' 暂缓')}${icon('arrow', 16)}</span></button>`,
          )
          .join('') || empty('还没有记录。请选择一项业务核对。')
      }
      <div class="buttons">${p > 1 ? button('上一页', 'brHistory', p - 1, 'soft mini', 'left') : ''}${meta.has_more ? button('下一页', 'brHistory', p + 1, 'soft mini', 'arrow') : ''}</div></div>`,
      null,
      null,
      true,
    );
  }
  function reportTitle() {
    const ready = run.rows.filter((r) => r.can_prepare).length;
    const reset = `<div class="buttons">${entry(run.code)?demoAction(entry(run.code)):""}${run.rows.some((r) => r.prefill) ? button(ready ? '本机预填 ' + ready + ' 项' : '回查记录', 'brPrepare', '', 'soft mini', 'sheet') : ''}${run.origin === 'initial' && (['jst', 'all'].includes(run.code) || entry(run.code)?.jst) ? button(run.code === 'all' ? '聚水潭补证' : '回放补证样本', 'brAfter', run.code === 'all' ? 'jst' : run.code, 'soft mini', 'arrow') : ''}
        ${link('导出核对表', out('results', { run: run.id }), 'soft mini')}
        ${run.rows.some((r) => r.event && r.current && Date.parse(r.event.start + '+08:00') > Date.now()) ? link('导出本地日程', out('schedule', { run: run.id }), 'soft mini', 'log') : ''}</div>`;
    const stats = [['all', '所有记录'], ...Object.entries(info.states)];
    return `${navigation()}${header(rowName(run.code), reset, `合成核对 #${run.id} / ${info.origins[run.origin]} / V${run.revision}`)}
     <div class="brStamp"><span>${h(run.creator)}　·　${h(run.observed)}　·　无外部执行</span>
        ${run.sources.length ? button('回放明细 ' + run.sources.filter((x) => x.n !== null).length + '/' + run.sources.length, 'brSources', '', 'text mini', 'platform') : ''}</div>
     <div class="brStats">${stats.map(([key, label]) => `<button data-act="brState" data-id="${key}" class="${key}" aria-pressed="${show === key}"><b>${key === 'all' ? run.rows.length : run.counts[key]}</b><span>${h(label)}</span></button>`).join('')}</div>
     <section class="brGuide">
      <div class="bar"><h2>核对明细 <small id="brN"></small></h2>
        <div class="brFilter"><input id="brTerm" type="search" placeholder="查单号、色码或结论" aria-label="搜索结果" value="${h(query)}">
        <select id="brWhich" aria-label="筛选核对业务">${options([['', '全部业务'], ...[...new Set(run.rows.map((r) => r.code))].map((c) => [c, rowName(c)])], which)}</select></div></div>
     <div id="brDetail"></div></section>`;
  }
  function scopeOf(r) {
    if (r.shop != null) return '店铺 ' + r.shop;
    if (r.warehouse != null) return '仓库 ' + r.warehouse;
    return '';
  }
  const localForms = {
    '01.01': ['店铺', '活动', '款号', '报名价'],
    '01.05': ['渠道', '推广位', '线上商品', '佣金率百分比'],
    '01.10': ['事项编号', '日程资源', '开始时间', '结束时间'],
  };
  const formButton = (r) =>
    canReview() && r.can_prepare ? button('本机试填', 'brFill', r.i, 'soft mini', 'sheet') : '';
  // Write to the offline practice dialog only. Always compare a second read before allowing a mock receipt.
  async function fillForm(i) {
    const r = run.rows[Number(i)],
      fields = localForms[r.code],
      snapshot = run.id;
    if (!canReview() || !r.can_prepare || !fields || !info.trial) return;
    modal(
      rowName(r.code) + ' · 本机试填',
      `
      <div class="full brDetails">
        <div class="eyebrow">模拟商家表单　/　仅本机</div>
        <p class="quiet">原请求　${h(r.tracking)}</p>
        <div id="brFields">${fields.map((name, j) => `<label><span>${h(name)}</span><input required autocomplete="off" name="p${j}" data-local="${h(name)}" placeholder="等待填入"><i></i></label>`).join('')}</div>
        <div class="brProgress" aria-live="polite"></div>
        ${field(
          '模拟结果',
          `<select name="outcome" required>${options(
            [
              ['', '请选择模拟结果'],
              ['成功', '成功'],
              ['失败', '失败'],
              ['待查', '待查，按原请求号继续核对'],
            ],
            '',
          )}</select>`,
        )}
        <p class="hint">只记录到试用库，不向平台提交。待查内容可在 14.15 用原请求号补证。</p>
      </div>`,
      '记录模拟回执',
      async (d, f) => {
        const values = Object.fromEntries(fields.map((name, j) => [name, f.elements['p' + j].value]));
        if (!fields.every((name) => values[name] === r.prefill[name]))
          throw Error('回读内容与来源不符，请重新试填。');
        const response = await act('platform_rehearse', {
          ...base(),
          run: snapshot,
          i: r.i,
          request: r.tracking,
          values,
          outcome: d.outcome,
        });
        if (page === 'platform' && run?.id === snapshot && (await loadState())) showRun(response.run);
      },
    );
    const area = dlg.querySelector('#brFields'),
      submit = dlg.querySelector('button[type=submit]'),
      progress = dlg.querySelector('.brProgress');
    const readBack = () => {
      let verified = 0;
      area.querySelectorAll('input').forEach((el) => {
        const ok = el.value === r.prefill[el.dataset.local];
        if (ok) verified++;
        el.parentElement.dataset.state = ok ? 'match' : el.value ? 'error' : '';
        el.nextElementSibling.textContent = ok ? '✓' : el.value ? '!' : '';
      });
      submit.disabled = verified !== fields.length;
      progress.textContent =
        verified === fields.length ? '4 / 4　回读一致，等待人工确认' : verified + ' / 4　请核对填入值';
    };
    area.addEventListener('input', readBack);
    readBack();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const name of fields) {
      if (!reduced) await new Promise((done) => setTimeout(done, 270));
      if (!area.isConnected || !dlg.open) return;
      const el = area.querySelector(`[data-local="${name}"]`);
      if (el.value) continue;
      el.value = r.prefill[name];
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  function statusOf(r) {
    return (r.was && r.was !== r.state ? `<small>${h(info.states[r.was])} →</small>` : '') + marker(r.state);
  }
  const followupButton = (r) =>
    r.followup && canReview() ? button('补录回执', 'brFollowup', r.i, 'soft mini', 'sheet') : '';
  function rowAction(r) {
    if (r.ticket)
      return button('#' + r.ticket + ' ' + r.ticket_status, 'brTicket', r.ticket, 'soft mini', 'flow');
    if (!r.current)
      return r.latest !== run.id
        ? button('查看新结果', 'brResult', r.latest, 'text mini', 'up')
        : tag('历史');
    if (r.response_run && r.prefill)
      return button(r.track_state, 'brResult', r.response_run, 'soft mini', 'up');
    if (canReview() && r.can_prepare) return formButton(r);
    if (r.state !== 'ok' && canReview()) return button('派复核单', 'brAssign', r.i, 'soft mini', 'flow');
    return button('查看依据', 'brRow', r.i, 'text mini', 'up');
  }
  function results() {
    const term = query.trim().toLowerCase();
    const matched = run.rows.filter(
      (r) =>
        (show === 'all' || r.state === show) &&
        (!which || which === r.code) &&
        [r.code, rowName(r.code), r.ref, r.title, r.evidence, r.next, r.tracking, r.track_state, scopeOf(r)]
          .join(' ')
          .toLowerCase()
          .includes(term),
    );
    if (show === 'all')
      matched.sort(
        (a, b) => Object.keys(info.states).indexOf(a.state) - Object.keys(info.states).indexOf(b.state),
      );
    const start = 12 * (batch - 1),
      max = Math.ceil(matched.length / 12);
    $('#brN').textContent = matched.length + ' 条';
    $('#brDetail').innerHTML = matched.length
      ? matched
          .slice(start, start + 12)
          .map(
            (r) => `<div class="brLine">
      <button data-act="brRow" data-id="${r.i}" class="brBody">
        <span class="brState">${statusOf(r)}</span><span class="brRef"><b>${h(r.ref)}</b><small>${h(rowName(r.code))}</small></span>
        <span class="brVerdict"><b>${h(r.title)}</b><small>${h(r.evidence)}</small></span>
      </button><div class="brCell">${followupButton(r) || rowAction(r)}</div></div>`,
          )
          .join('') +
        (max > 1
          ? `<div class="brFoot">${batch > 1 ? button('上一页', 'brBatch', batch - 1, 'soft mini', 'left') : ''}<span>${batch} / ${max}</span>${batch < max ? button('下一页', 'brBatch', batch + 1, 'soft mini', 'arrow') : ''}</div>`
          : '')
      : empty('没有符合条件的记录。', button('重置筛选', 'brClear', '', 'soft mini'), 'search');
  }

  const planGroup = (c) =>
    ['10.03', '10.05', '10.06', '09.16'].includes(c) ? 'order' : ['11.05', '11.06'].includes(c) ? 'sku' : '';
  function evidence(i) {
    const r = run.rows[Number(i)];
    const related = run.rows.filter(
      (x) =>
        x.i !== r.i &&
        r.ref !== '查询范围' &&
        (x.shop === r.shop || (!x.shop && !r.shop)) &&
        ((planGroup(r.code) &&
          planGroup(r.code) === planGroup(x.code) &&
          x.ref.split(' / ')[0] === r.ref.split(' / ')[0]) ||
          (!planGroup(r.code) && r.code === x.code && x.ref === r.ref)),
    );
    const plan = entry(r.code);
    modal(
      r.title,
      `<div class="full brDetails">
      <div class="eyebrow">${h(r.ref)}　/　${h(plan.name)}</div>
      <div class="brState">${statusOf(r)}</div>
      ${scopeOf(r) ? `<dl><dt>核对范围</dt><dd>${h(scopeOf(r))}</dd></dl>` : ''}
      <dl><dt>判断依据</dt><dd>${h(r.evidence)}</dd></dl>
      <dl><dt>下一步</dt><dd>${h(r.next)}</dd></dl>
      <dl><dt>复核凭证</dt><dd>${h(plan.proof)}</dd></dl>
      ${r.tracking ? `<dl><dt>本机预填</dt><dd>${h(r.tracking)}　${h(r.response_run ? r.track_state : r.can_prepare ? '可预填' : '已失效')}</dd></dl>` : ''}
      ${related.length ? `<h3>同一对象</h3>${related.map((other) => `<button class="brRelated" data-act="brRow" data-id="${other.i}">${marker(other.state)}<span>${h(rowName(other.code))}<small>${h(other.title)}</small></span>${icon('arrow', 16)}</button>`).join('')}` : ''}
      <div class="buttons">${followupButton(r)}${r.ticket || r.can_prepare || (r.prefill && r.response_run) || (!r.current && r.latest !== run.id) || (r.current && r.state !== 'ok' && canReview()) ? rowAction(r) : ''}${demoAction(plan)}${button('接入与授权', 'brInfo', r.code, 'text mini', 'key')}</div>
      </div>`,
      null,
    );
  }
  function paint() {
    if (!$('#bridge')) return;
    $('#bridge').innerHTML = run ? reportTitle() : catalog();
    if (run) results();
    else renderList();
  }
  function showRun(id) {
    dlg.close();
    if (page !== 'platform') route('platform', false);
    const state = id ? { platformRun: Number(id), platformStyle: st()?.id } : {};
    if (history.state?.platformRun !== state.platformRun) history.pushState(state, '', '#platform');
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  async function execute(code, origin = 'initial', file) {
    if (pending) return;
    pending = true;
    const id = st()?.id;
    const stamp = page;
    try {
      if (stamp === 'ai') holdDraft();
      const res = await act(
        'platform_check',
        { ...base(), code, origin, synthetic: !!file },
        file ? [file] : [],
      );
      if (st()?.id !== id || page !== stamp) return;
      if ((await loadState()) && page === stamp && st()?.id === id) showRun(res.run);
      if (page !== 'platform') notice(res.message);
    } finally {
      pending = false;
    }
  }
  function refreshFilter() {
    if (page !== 'platform' || !$('#brN')) return;
    if (run) {
      batch = 1;
      $$('.brStats button').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.id === show)));
      results();
    } else renderList();
  }
  document.addEventListener('input', (e) => {
    switch (e.target.id) {
      case 'brSearch':
        queryText = e.target.value;
        break;
      case 'brTerm':
        query = e.target.value;
        break;
      case 'brGroup':
        group = e.target.value;
        break;
      case 'brWhich':
        which = e.target.value;
        break;
      default:
        return;
    }
    refreshFilter();
  });
  Object.assign(actions, {
    brHome: () => showRun(null),
    brResult: (id) => showRun(id),
    brClear: () => {
      show = 'all';
      batch = 1;
      query = queryText = which = group = pathFilter = '';
      paint();
    },
    brBatch: (p) => {
      batch = Number(p);
      results();
      $('.brGuide').scrollIntoView({ block: 'start' });
    },
    brApproach: (k) => {
      pathFilter = k;
      $$('.brApproach button').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.id === k)));
      renderList();
    },
    brState: (k) => {
      show = k;
      refreshFilter();
    },
    brHistory: async (p) => {
      const style = st()?.id;
      const meta = await api('platform?style=' + style + '&p=' + Number(p));
      if (page === 'platform' && st()?.id === style) historyModal(meta, Number(p));
    },
    brInfo: async (key) => {
      const stamp = page,
        style = st()?.id;
      if (!info || page !== 'platform') {
        const data = await queryInfo();
        if (stamp !== page || style !== st()?.id) return;
        info = data;
      }
      infoModal(key);
    },
    brRole: async (key) => {
      if (!catalogue[key]) catalogue = (await api('catalog')).tasks;
      return pickTool(key);
    },
    brCheck: (code) => execute(code),
    brAfter: (code) => execute(code, 'recheck'),
    brRow: evidence,
    brDraft: openDraft,
    brTicket: async (id) => ticket(id),
    brFill: fillForm,
    brFollowup: (i) => {
      const row = run.rows[Number(i)],
        snapshot = run.id;
      if (!row.followup || !canReview() || !info.trial) return;
      const original = row.followup;
      modal(
        '按原号补录模拟回执',
        `
        <div class="full brDetails">
          <div class="eyebrow">合成回查　/　${h(rowName(original.source.slice(3)))}</div>
          <dl><dt>原请求</dt><dd>${h(row.request)}</dd></dl>
          <dl><dt>原业务对象</dt><dd>${h(original.object)}</dd></dl>
          ${inp('ack', '模拟回执号', '', 'required maxlength="100" pattern="SIM-.+" placeholder="如 SIM-ACK-001" autocomplete="off"')}
          ${field(
            '模拟终态',
            `<select name="outcome" required>${options(
              [
                ['', '请选择模拟结果'],
                ['成功', '成功'],
                ['失败', '失败'],
              ],
              '',
            )}</select>`,
          )}
          <p class="hint">只补充本机模拟凭证。不会重新报名、改档或发送到外部平台。</p>
        </div>`,
        '核对回执',
        async (d) => {
          const response = await act('platform_rehearse', {
            ...base(),
            run: snapshot,
            i: row.i,
            request: row.request,
            object: original.object,
            ack: d.ack,
            outcome: d.outcome,
          });
          if (page === 'platform' && run?.id === snapshot && (await loadState())) showRun(response.run);
        },
      );
    },
    brPrepare: () => {
      const items = run.rows.filter((r) => r.prefill);
      const ready = items.filter((r) => r.can_prepare);
      modal(
        '预填与回查',
        `<div class="full brDetails">
        <p class="hint">仅用于模拟填表。已回查、待查或失效的记录不会再次预填。请保留原请求号，回执按原号核实。</p>
        ${items
          .map(
            (
              r,
            ) => `<div class="brPath"><b>${h(rowName(r.code))}　${marker(r.can_prepare ? 'ok' : 'watch', r.response_run ? r.track_state : r.can_prepare ? '可预填' : '已失效')}</b>
          <p>${h(r.ref)}</p><code>${h(r.tracking || '历史记录')}</code>${formButton(r)}
          ${r.response_run ? button('查看回查 #' + r.response_run, 'brResult', r.response_run, 'text mini', 'up') : ''}
        </div>`,
          )
          .join('')}
        <div class="buttons">${ready.length ? link('下载预填包', out('prefill', { run: run.id }), 'prime') : ''}${transfer('14.15', '导入回查表')}</div>
        <p class="quiet">解压后填写「14.15-回查模板.csv」的后四列。仅模拟授权流程，未连接平台，不会自动提交。</p>
        </div>`,
        null,
      );
    },
    brSources: () => {
      const list = run?.sources.length
        ? run.sources
        : Object.entries(info.methods).map(([key, m]) => ({ key, name: m.label }));
      modal(
        '聚水潭查询范围',
        `<div class="full brDetails">
        <p class="hint">本机合成回放。条数来自模拟响应，未连接聚水潭。</p>
        ${list
          .map(
            (
              m,
            ) => `<div class="brPath"><b>${h(m.name)} ${m.error ? marker('unknown') : m.n == null ? '' : marker('ok', m.pages + ' 页 / ' + m.n + ' 条')}</b><code>${h(info.methods[m.key].path)}</code>
        ${m.error ? `<p>${h(m.error)}</p>` : ''}</div>`,
          )
          .join('')}
        <div class="buttons">${allowed() ? downloadExample('jst') : ''}${link('权限清单', out('catalog'), 'text mini')}</div></div>`,
        null,
      );
    },
    brUpload: (code) => {
      const json = code === 'jst' || entry(code).jst;
      modal(
        '导入合成数据',
        `<div class="full brDetails">
        <div class="eyebrow">${h(rowName(code))}</div>
        ${desc((json ? '使用本款的 JSON 合成回放包。可修改模拟响应字段，保留范围、页码与款号。' : '按本项表头填写 CSV、XLS 或 XLSX。仅首表，最多 300 行。时间按北京时间填写。') + ' 单份不超过 2 MB。请勿上传真实单据、个人信息或密钥。')}
        ${downloadExample(code)}</div>
        ${field('本机文件', `<input required type="file" name="source" accept="${json ? '.json' : '.csv,.xls,.xlsx'}">`, 'full')}
        <label class="full brConsent"><input type="checkbox" name="confirmed" required> 我确认文件仅含虚构的合成数据</label>`,
        '核对文件',
        async (_, f) => execute(code, 'file', f.elements.source.files[0]),
      );
    },
    brAssign: (i) => {
      const r = run.rows[Number(i)],
        plan = entry(r.code),
        snapshot = run.id;
      modal(
        '派给' + info.departments[plan.dept],
        `<div class="brDetails full">
        <div class="eyebrow">${h(plan.name)}　/　${h(r.ref)}</div>
        <p class="brWhat">${h(r.title)}</p><p>${h(r.evidence)}</p>
        <dl><dt>复核要求</dt><dd>${h(r.next)}</dd></dl>
        <p class="hint">仅派试用库复核单，须填写模拟凭证再验收。不会在平台执行。</p></div>
        ${textBox('note', '补充说明（选填）', '', 'maxlength="500" rows="2"')}`,
        '确认派单',
        async (d) => {
          const response = await act('platform_assign', { ...base(), run: snapshot, i: r.i, note: d.note });
          run = await api('platform/' + snapshot);
          paint();
          await ticket(response.ticket);
          notice(response.message);
        },
      );
    },
  });
  return async function () {
    const area = $('#bridge'),
      session = history.state;
    const id = sessionInfo.trial && st() && session?.platformStyle === st().id ? session.platformRun : null;
    try {
      const [a, b] = await Promise.all([queryInfo(), id ? api('platform/' + id) : null]);
      if (!area?.isConnected) return;
      if (run?.id !== b?.id) {
        show = 'all';
        query = which = '';
        batch = 1;
      }
      info = a;
      run = b;
      paint();
    } catch (e) {
      if (area?.isConnected) area.innerHTML = empty(e.message, button('返回清单', 'brHome', '', 'soft'));
      throw e;
    }
  };
})();
