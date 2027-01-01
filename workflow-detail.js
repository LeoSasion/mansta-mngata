// Reuse each workflow's current evaluation. The two input nodes feed one calculation.
// Changes made in this inspector are provisional until the user explicitly recalculates.
function inspectStep(index,at,model){
 const {safe}=Studio
 const target=wrong?4:5
 const reached=at<4||at===target
 const phase=at<2?0:Math.min(at-1,3)
 const pending=!resultReady||checkedInputs!==CaseLab.inputs(index)
 const name=k=>route[k].split('|')[0]
 const label=k=>route[k].replace('|',' · ')
 const nodes=$$('#nodes button')
 if(!pending&&reached)progress=phase/3
 pauseWorkflow()
 if(!pending&&reached)nodes.forEach((el,k)=>el.classList.toggle('currentPhase',k===at))
 const nav=[0,1,2,3,target]
 const next=at<2?2:at===2?3:target
 const change=k=>nodes[k].click()
 const goText=at===target?$('#reviewRoute').textContent:(reached?'下一步 · ':'查看实际分支 · ')+name(next)
 const heading=pending?'输入待核对':label(at)
 const editable=at<2||pending
 const title=workflows[index][0]
 const outcome=isPrice()?$('#answer strong').textContent:model.headline
 const related=['日报统计与异常提示','标题热搜词优化','活动改价核对','页面宣传用语检查','授权竞品数据提取','真实商品评价分析'][index]
 popup(`<div class="tracePane">
  <h2 tabindex="-1">${safe(heading)}</h2>
  <div class="traceMeta"><span>${safe(title)}</span><b class="${pending||!reached||wrong&&phase===3?'attention':''}">${pending?'原结果已暂停':!reached?'本次未走该分支':['输入记录','计算与匹配','判断依据','本次结果'][phase]}</b></div>
  ${pending?'':`<div class="tracePath" role="group" aria-label="本次核对路径">${nav.map(k=>`<button data-path="${k}" aria-pressed="${k===at}" title="${safe(label(k))}">${safe(name(k))}</button>`).join('')}<svg aria-hidden="true" class="traceMerge" viewBox="0 0 100 100" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="M0 24C60 24 40 50 100 50M0 76C60 76 40 50 100 50"/></svg></div>`}
  <p>${pending?'请先核对修改后的输入，再查看本次计算和处理分支。':safe(model.notes[at])}</p>
  ${editable?'<form id="traceEdit"></form>':`<dl class="traceFacts">${[0,1,2,3].map(k=>{
    const [key,v]=route[k].split('|')
    return `<div><dt>${safe(key)}</dt><dd>${safe(v||'—')}</dd></div>`
   }).join('')}</dl>
   <div class="traceDecision"><strong>${safe(outcome)}</strong><span>${safe(name(target))}</span></div>`}
  <div class="traceFoot">
   ${editable?'<button id="traceCancel">返回画布</button>':'<button data-path="1">修改输入</button>'}
   <button class="cta" id="traceGo" ${editable?'form="traceEdit" type="submit"':''}>${pending?'重新核对':safe(goText)}</button>
  </div>
  ${!pending&&at===target?`<div class="traceResources"><button data-catalog="${related}">关联练习 · ${related}</button><button data-ws-from="workflow" data-ws-open="">进入实操 ↗</button><button id="traceSave">下载核对单 ↓</button></div>`:''}
 </div>`)
 dialog.scrollTop=0
 const pane=$('.tracePane')
 pane.querySelector('h2').focus({preventScroll:true})
 pane.querySelectorAll('[data-path]').forEach(el=>el.onclick=()=>change(+el.dataset.path))
 if(editable){
  const form=$('#traceEdit')
  const main=$(isPrice()?'#prices':'#caseFields')
  main.querySelectorAll('label').forEach(label=>{
   const row=label.cloneNode(true),control=row.querySelector('input,textarea,select')
   const original=label.querySelector('input,textarea,select')
   control.value=original.value
   if(control.type==='checkbox')control.checked=original.checked
   form.append(row)
  })
  form.oninput=()=>{
   form.querySelectorAll('input,textarea').forEach(el=>el.setCustomValidity(''))
   $('#traceGo').textContent='重新计算'
   pane.classList.add('editing')
   $('.traceMeta b').textContent='修改后待重算'
   $('.traceMeta b').classList.add('attention')
  }
  $('#traceCancel').onclick=()=>dialog.close()
  form.onsubmit=e=>{
   e.preventDefault()
   if(!pending&&!pane.classList.contains('editing')){change(2);return}
   const text=form.querySelector('textarea')
   if(text&&!text.value.trim()){text.setCustomValidity('请输入待检查的文案。');text.reportValidity();return}
   if(isPrice()){if(!commitQuote(form))return}
   else model.apply(new FormData(form))
   setCase(index)
   $('#nodes').children[2].click()
  }
 }else{
  $('#traceGo').onclick=()=>{
   if(at!==target){change(next);return}
   dialog.close()
   // The result panel owns downloads, SOP gates, exception checks and tool handoffs.
   $('#reviewRoute').click()
  }
  const file=$('#traceSave')
  if(file)file.onclick=()=>Studio.download('YW-01-'+title+'-核对单.txt',
    ['云纹外套 YW-01 · '+title+'（模拟数据）',...nav.map(k=>label(k)+'　'+model.notes[k]),outcome,'仅记录本次核对，未执行外部操作。'].join('\n'))
 }
}
