// The graph, the evidence shown by each node, and the output all come
// from a single evaluation. These samples run entirely in the browser.
const CaseLab=(()=>{
 const {safe,download}=Studio
 const daily={units:null,ledger:false,reported:null}
 const title={words:new Set([0,1,3])}
 const copy={text:'云纹立领外套，100% 防水。',fromDraft:false}
 const compare={item:0}
 const survey={topic:0,threshold:4}
 const words=['云纹','立领','盘扣','防水','羊毛']
 const reports=Studio.topics
 const row=(label,control)=>`<label>${label}${control}</label>`
 const num=(name,n,min=0,max=999)=>`<input type="number" inputmode="numeric" step="1" required name="${name}" min="${min}" max="${max}" value="${n}">`
 const select=(name,labels,i)=>`<select name="${name}">${labels.map((label,k)=>`<option value="${k}" ${k===i?'selected':''}>${label}</option>`).join('')}</select>`
 const pair=(label,value)=>`<div class="casePair"><span>${label}</span><b>${value}</b></div>`
 const example=(id,text)=>`<button type="button" data-preset="${id}">${text}</button>`
 const rmb=n=>Number(n.toFixed(2)).toLocaleString('zh-CN',{maximumFractionDigits:2})
 const ref=(to,label)=>`<button class="opJump" data-demo="${to}">${label} ↗</button>`
 function useLedger(on){
  daily.ledger=!!on
  daily.reported=null
 }
 function actualReport(){
  const t=OrderDesk.reportData()
  const {units,net}=daily.reported||{units:t.qty,net:t.net}
  const delta=units-t.qty,diff=net-t.net,bad=delta!==0||diff!==0
  const money=OrderBook.money
  const details=[delta?'渠道'+(delta>0?'多报':'少报')+Math.abs(delta)+' 件':'',diff?'净收入'+(diff>0?'多计':'少计')+money(Math.abs(diff)):''].filter(Boolean)
  const basis=t.done+' 单原单发货 '+t.qty+' 件，退款 '+money(t.refund)+'，净收入 '+money(t.net)+'，贡献 '+money(t.contribution)+'。'
  const correct=()=>{daily.reported={units:t.qty,net:t.net}}
  return {
   title:'核对已结订单',tag:'成交复盘',
   route:['已结原单|'+t.qty+' 件','渠道报送|'+units+' 件','净收入|'+money(t.net),'两项一致？|'+(bad?'有差异':'已对齐'),'复核原单','生成日报',bad],
   notes:['仅取本标签页已结算的 '+t.done+' 单，按首次发货件数合计。换货补发不重复计销量，撤单与未结单不计。','渠道报送 '+units+' 件，净收入 '+money(net)+'。可修改报表测试漏报和未扣退款。',basis,
    '逐项比对原单发货量与退款后的净收入。'+details.join('，'),'先按原单核查数量与退款。模拟更正只改渠道报表，不重记订单。','按逐单实际费用与退件回收成本汇总，不套用首单试算单价。'],
   fields:pair('本批已结',t.done+' 单 · '+t.qty+' 件')+
    row('渠道件数',num('units',units,0,999999))+
    row('渠道净收入（元）',`<input name="net" type="number" required min="0" max="999999999999" step="0.01" inputmode="decimal" value="${(net/100).toFixed(2)}">`)+
    `<div class="odPresets">${example('short','模拟漏报')+example('forecast','改看试算')}</div>`,
   apply:f=>{daily.reported={units:Number(f.get('units')),net:Math.round(Number(f.get('net'))*100)}},
   preset:key=>{if(key==='forecast')useLedger(false);else daily.reported={units:t.qty-t.items[0].n,net:t.net-t.items[0].net}},
   headline:bad?'渠道报表有差异':'已结贡献 '+money(t.contribution),
   detail:bad?details.join('，')+'。按原单核对后取回更正报表。':basis,
   link:'<button class="opJump" data-order-open="ledger">回查已结订单 ↗</button>',
   action:bad?'取回模拟更正报表':'下载成交日报',
   deliver:()=>{
    if(bad){correct();return true}
    download('YW-01-成交日报.txt',['云纹外套 YW-01　/　已结订单（模拟）',basis,
     ...t.items.map(o=>o.ref+'　'+o.size+' × '+o.n+'　退款 '+money(o.refund)+'　净收入 '+money(o.net)+'　贡献 '+money(o.contribution)),
     '按首次发货件数统计，未结单与撤单不计，换货补发不重复登记。'].join('\n'))
   }
  }
 }
 function report(){
  const hasSales=OrderDesk.summary().done>0
  if(daily.ledger&&hasSales)return actualReport()
  const sold=+$('#execQty').value
  const n=daily.units??sold+1
  const delta=n-sold,bad=delta!==0
  const total=+(charge()*sold).toFixed(2),contrib=+(Ops.margin()*sold).toFixed(2)
  const progress=(contrib/30000*100).toFixed(1)+'%'
  const money='¥'+rmb(total)
  const info=`${sold} 件 × ${currency(charge())}，模拟成交额 ${money}。`
  const msg=bad?`渠道多报 ${delta} 件，检查重复订单行。`:`目标 ¥30,000，贡献 ¥${rmb(contrib)}，达成率 ${progress}。`
  return {
   title:'核对经营日报',tag:'订单对账',
   route:['订单明细|'+sold+' 件','渠道日报|'+n+' 件','成交额|'+money,'件数一致？|'+(bad?'差 '+Math.abs(delta)+' 件':'已对齐'),'退回核对','生成日报',bad],
   notes:['首单模拟售出件数取自经营复盘，按款号与订单行去重。','渠道报送的 YW-01 成交件数，可在右侧调整。',info,
    '同一统计周期、同一款号，两份记录的件数应当相等。','检查重复同步和未入账的订单行。','汇总销售与贡献，保留两者不同的计算口径。'],
   fields:pair('首单售出',sold+' 件')+row('渠道报送件数',num('units',n,0,9999))+pair('试算成交单价',currency(charge())),
   apply:f=>daily.units=+f.get('units'),
   headline:bad?'差异 '+Math.abs(delta)+' 件':'贡献达成 '+progress,
   detail:delta<0?'渠道少报 '+(-delta)+' 件，请回查漏传的订单行。':msg,
   link:ref('cockpit','调整售出件数'),
   switchToLedger:hasSales,
   action:bad?'对齐订单并重算':'下载模拟日报',
   deliver:()=>{if(bad){daily.units=sold;return true}
    download('YW-01-经营日报.txt','云纹外套 YW-01　/　经营日报（模拟）\n'+info+'\n'+msg+'\n贡献未扣固定费用及税费。')
   }
  }
 }
 function phrase(){
  const picked=words.filter((w,i)=>title.words.has(i))
  const denied=picked.filter(w=>w==='防水'||(w==='羊毛'&&!Studio.draft.verified))
  const ok=picked.filter(w=>!denied.includes(w))
  const bad=!!denied.length||!ok.length
  const result=ok.join('')+'外套'
  const absent=denied.join('、')
  return {
   title:'筛选标题用词',tag:'标题选词',picked,denied,
   route:['商品档案|样衣 V3','搜索词表|'+picked.length+' 个词','属性匹配|'+ok.length+' 项有据','都有依据？|'+(bad?'待处理':'已匹配'),'剔除疑点','使用标题',bad],
   notes:['工艺单确认立领和盘扣，图案单确认云纹。面料以复核后的检测报告为准。','从演示搜索词表手动选取候选词，搜索热度不能代替事实依据。',
    '将用词与当前款的资料匹配，未核实词不进入候选标题。','防水性能没有对应报告。羊毛成分需在文档解析中核实。','仅保留有样衣或检测依据的词。','生成标题草稿，交给编辑核对。'],
   fields:`<div class="wordPick">${words.map((word,i)=>`<label><input type="checkbox" name="term" value="${i}" ${title.words.has(i)?'checked':''}>${word}</label>`).join('')}</div>`,
   auto:true,apply:f=>title.words=new Set(f.getAll('term').map(Number)),
   headline:ok.length?result:'还没有可用词',
   detail:!picked.length?'请选择至少一个有依据的词。':bad?'待移除 · '+absent+'。'+(denied.includes('羊毛')?'先复核面料成分。':'未找到检测依据。'):'已逐词匹配本款资料，可写入商品标题。',
   link:ref(7,'看原件'),
   action:bad?ok.length?'移除无依据词':'选择样衣特征':'写入详情页',
   deliver:()=>{
    if(bad){title.words=new Set(ok.length?ok.map(w=>words.indexOf(w)):[0,1,2]);return true}
    Studio.draft.title=result
    goDemo(3)
   }
  }
 }
 const unsafe='云纹立领外套，100% 防水。'
 function loadDraft(){copy.fromDraft=true;copy.text=Studio.copyText()}
 function wording(){
  const exact=copy.fromDraft&&copy.text===Studio.copyText()
  const source=copy.text,hits=[]
  function flag(label,match,note){
   if(match)hits.push({label,at:match.index,length:match[0].length,note})
  }
  flag('防水',source.match(/防水|防雨|不透水/),'缺少防水性能报告。')
  flag('绝对表述',source.match(/第一|百分之百|100\s*[%％]|绝对|最[佳好强高]|零风险|永久/),'请核对限定条件与上下文。')
  const wool=source.match(/纯羊毛|纯毛|羊毛/)
  if(wool){
   const fractions=source.matchAll(/(\d+(?:\.\d+)?)\s*[%％]\s*羊毛|羊毛(?:含量)?\s*[为占：:]?\s*(\d+(?:\.\d+)?)\s*[%％]/g)
   const mismatch=[...fractions].find(m=>Number(m[1]??m[2])!==80)
   flag('羊毛含量',!Studio.draft.verified?wool:source.match(/纯羊毛|纯毛/)||mismatch,
    Studio.draft.verified?'本款报告为 80% 羊毛，请核对含量。':'先从文档解析核对面料成分。')
  }
  flag('材质或功效',source.match(/羊绒|真丝|羽绒|纯棉|抗菌|防晒/),'当前资料没有对应的材质或功效依据。')
  const terms=hits.map(h=>h.label),bad=hits.length>0
  const pending=exact&&Studio.draft.approved===source
  const reason=hits[0]?.note
  const sample=terms[0]||'未见疑点'
  const resolved=Studio.draft.verified?'工艺与成分':'工艺单 V3'
  return {
   title:'核对宣传用语',tag:'宣传检查',
   route:[(exact?'详情草稿':'待审文案')+'|'+source.length+' 字','资料索引|'+resolved,'识别表述|'+sample,'有依据？|'+(bad?'待核实':'待人审'),'退回修改','交给编辑',bad],
   notes:['读取当前输入框全文，含标题和正文。本演示检查文字，不读取图片。','查找本款的工艺单与已复核的成分。',bad?terms.join('、')+'。'+reason:'未命中示例词库，仍需人工核对。','模拟规则检查防水、绝对表述及部分面料词，不作合规判断。','确认缺少对应记录后，可移除疑点或修改草稿。','编辑核对材料、价格和宣传措辞后另行审批发布。'],
   fields:`<div class="casePresets">${example('sample','问题样例')+example('draft','读取详情草稿')}</div>
    <label class="caseCopy">文案原文<textarea name="copy" rows="4" maxlength="500" required>${safe(source)}</textarea></label>`,
   preset:key=>{if(key==='draft')loadDraft();else{copy.fromDraft=false;copy.text=unsafe}},
   apply:f=>{copy.text=f.get('copy').trim();copy.fromDraft=copy.text===Studio.copyText()},
   hits,headline:bad?'定位疑点':pending?'已交运营复核':'未命中示例规则',
   detail:bad?reason+' 点选疑点查看原文。':'仅检查示例词库。发布前需人工核对事实和上下文。',
   link:ref(7,'核实依据'),
   action:bad?(exact?'返回详情修改':'改用已核实卖点'):exact?(pending?'查看详情草稿':'交给运营复核'):'下载待审文案',
   deliver:()=>{
    if(exact){
     if(!bad){Studio.draft.approved=source;if(Ops.run?.started())return Ops.run.publish()}
     goDemo(3);return
    }
    if(bad){copy.text='云纹立领外套，门襟用三副盘扣收合。';copy.fromDraft=false;return true}
    download('YW-01-待审文案.txt',source+'\n\n模拟检查 · 待编辑复核')
   }
  }
 }

 const measures=[['S','胸围','112 cm',112],['S','胸宽','540 mm',54],['M','胸宽','56 cm',56]]
 function comparison(){
  const [size,field,value,cm]=measures[compare.item]
  const bad=size!=='S'||field!=='胸宽'
  const label=size!=='S'?'尺码不同':bad?'量法不同':'同尺同量'
  const detail=bad?(size!=='S'?'S 与 M 码分列，避免把尺码差当成款式差。':'胸围是周长，胸宽是平量。缺少量法说明时不能直接折半。'):'样本 B 的 540 mm 折算为 54 cm，比本款窄 2 cm。'
  return {
   title:'比较同码规格',tag:'竞品对比',
   route:['本款 · S|胸宽 56 cm','对照款 · '+size+'|'+field+' '+value,'统一单位|'+cm+' cm','可以比较？|'+label,'分列展示','计算差值',bad],
   notes:['YW-01 · 规格表 V3 · S，平铺后取两侧腋下的水平距离。','演示对照款 B · 样衣测量记录，保留原始单位和尺码。','只统一长度单位，不改变测量定义。',detail,'分别保留原始值和量法，不计算差值。','同码、同量法时，计算胸宽差与后续试穿建议。'],
   fields:pair('本款 S · 胸宽','56 cm')+row('对照款 B',select('item',measures.map(([size,name,n])=>[size,name,n].join(' · ')),compare.item))+
    `<div class="caseGauge ${bad?'splitUnit':''}">${['A','B'].map((x,i)=>`<div><b>${x}</b><i style="--extent:${bad?100:100*(i?cm:56)/56}%"></i><span>${i?cm:56} cm</span></div>`).join('')}</div>`,
   apply:f=>compare.item=+f.get('item'),auto:true,
   headline:bad?label+' · 暂不比较':'本款宽 2 cm',
   detail,link:ref('planning','首单企划'),
   action:bad?'切换同码同量法':'下载规格对照表',
   deliver:()=>{if(bad){compare.item=1;return true}
    download('YW-01-规格对照.csv','来源,尺码,量法,原始值,换算厘米\nYW-01 规格表 V3,S,胸宽,56 cm,56\n样本 B 量体表,S,胸宽,540 mm,54\n')
   }
  }
 }
 function insight(){
  const {topic,threshold}=survey
  const [key,counts]=reports[topic]
  const total=counts.reduce((a,b)=>a+b,0)
  const most=Math.max(...counts),index=counts.indexOf(most)
  const bad=most<threshold
  const lot=cuffLots[index][0]
  return {
   title:'找出集中反馈',tag:'消费者洞察',
   route:['签收样本|120 件','反馈主题|'+key,'分批统计|共 '+total+' 件','达到阈值？|'+threshold+' 件 / 批','继续观察','核对原文',bad],
   notes:['云纹外套 S 码，同一渠道三个批次各 40 件，观察签收后 14 天。','按订单行去重，同一件同一问题只计一次。','02 / 03 / 04 批分别有 '+counts.join('、')+' 件反馈。',
    '若某一批的反馈件数达到设定值，进入原文复核。阈值为演示设定。','未到预警线时继续记录，不能据此断定没有问题。','优先抽查最集中的批次，复核顾客原文再定位原因。'],
   fields:row('反馈主题',select('topic',reports.map(r=>r[0]),topic))+row('每批预警线',select('threshold',['2 件','4 件','6 件','8 件'],threshold/2-1))+
    `<div class="caseLots">${counts.map((n,i)=>`<span class="${n>=threshold?'hit':''}"><b>${n}</b><i style="--height:${100*n/8}%"></i><small>${cuffLots[i][0]} 批</small></span>`).join('')}</div>`,
   apply:f=>{survey.topic=+f.get('topic');survey.threshold=(+f.get('threshold')+1)*2},auto:true,
   headline:bad?'暂无批次达到预警线':lot+' 批 · '+most+' 件待核实',
   detail:'该主题共 '+total+' 件，'+lot+' 批占 '+Math.round(most/total*100)+'%。'+(bad?'继续观察下一批。':'先核对原文和工序记录。'),
   link:ref('scene18','客服旅程'),
   action:'回看 '+lot+' 批原话',
   deliver:()=>{Studio.reviews.topic=topic;Studio.reviews.lot=index;openTool(2);jump('bench',{task:true})}
  }
 }
 // A side trip can change the source of a completed check. Locally edited
 // text stays independent until the operator explicitly reloads the draft.
 function inputs(i){
  if(i===0)return daily.ledger?'ledger/'+OrderDesk.reportData().version:[$('#execQty').value,charge(),Ops.margin(),OrderDesk.summary().done].join('/')
  if(i===1)return Studio.draft.verified
  if(i===3)return JSON.stringify([Studio.draft.verified,copy.fromDraft&&Studio.copyText(),Studio.draft.approved])
  return null
 }
 function evaluate(i){
  if(i===3&&copy.fromDraft)loadDraft()
  return [report,phrase,null,wording,comparison,insight][i]()
 }
 function render(c){
  const result=$('#result')
  result.innerHTML=`<div class="caseTop"><button class="wsFlowLink" data-ws-from="workflow" data-ws-open="">岗位实操 ↗</button><span>YW-01　/　模拟数据</span><h3>${c.title}</h3></div>
   <form id="caseFields">${c.fields}${c.auto?'':'<button type="submit">重新核对 ↻</button>'}</form>
   <div id="answer"><strong>${c.headline}</strong><p>${c.detail}</p><button id="reviewRoute" class="cta">${c.action} →</button></div>
   <p id="pending" role="status" hidden>数据已修改，请重新核对。</p>
   <div class="caseEnd">${c.link}${c.switchToLedger?'<button class="opJump" id="useLedger">用已结订单 ↗</button>':'<small>本地演示</small>'}</div>`
  const form=$('#caseFields')
  if(c.hits?.length){
   const labels=$('#answer strong')
   labels.className='caseMatches'
   labels.replaceChildren()
   for(const hit of c.hits){
    const button=document.createElement('button')
    button.textContent=hit.label
    button.title='定位原文 · '+hit.label
    button.onclick=()=>{
     const text=form.elements.namedItem('copy')
     text.focus()
     text.setSelectionRange(hit.at,hit.at+hit.length)
     $('#answer p').textContent=hit.note
    }
    labels.append(button)
   }
  }
  const refresh=()=>{
   const recent=result.scrollTop
   setCase(wf)
   result.scrollTop=recent
   runChangedCase()
  }
  const view=result.querySelector('#useLedger')
  if(view)view.onclick=()=>{useLedger(true);refresh()}
  form.oninput=e=>{
   if(e.target.tagName==='TEXTAREA')e.target.setCustomValidity(e.target.value.trim()?'':'请输入待检查的文案。')
   if(!c.auto)pendingResult('已修改，请重新核对。')
  }
  form.onsubmit=e=>{
   e.preventDefault()
   c.apply(new FormData(form))
   refresh()
   $('#caseFields button[type=submit]')?.focus({preventScroll:true})
  }
  if(c.auto)form.onchange=e=>{
   const idx=Array.from(form.elements).indexOf(e.target)
   c.apply(new FormData(form));refresh()
   $('#caseFields').elements[idx]?.focus({preventScroll:true})
  }
  form.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{c.preset(b.dataset.preset);refresh()})
  $('#reviewRoute').onclick=()=>{if(c.deliver()===true)refresh()}
 }
 function reportSnapshot(){
  const orders=OrderDesk.reportData()
  if(daily.ledger&&orders.done){
   const {units,net}=daily.reported||{units:orders.qty,net:orders.net}
   if(net!==orders.net)return {id:'12-07',x:{due:orders.net/100,bank:net/100},note:'日报净额差异 · 仅带入核对金额'}
   const price=orders.qty?Math.round(orders.net/orders.qty)/100:0
   return {id:'04-01',x:{n:orders.qty,report:units,price},note:'已结订单 · 按退款后净额折合单价'}
  }
  const n=+$('#execQty').value
  return {id:'04-01',x:{n,report:daily.units??n,price:charge()},note:'经营日报 · 试算口径'}
 }
 return {inputs,evaluate,render,loadDraft,copy,report,compare,survey,useLedger,reportSnapshot}
})()
