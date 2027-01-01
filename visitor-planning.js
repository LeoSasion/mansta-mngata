// The public look-up contains only the aggregate outputs for one synthetic
// style, SKU and destination. It never instantiates the internal workroom.
function visitorPlanning() {
  const {$,all,sequence,select,accent,icon,reduced} = Film
  const {first,minimum,limit,min,max,plans} = VisitorFacts
  const panel=$('#stock'), units=$('.lot'), ask=$('#askPlan'), form=$('#tunePlan')
  const dates=[[12,0],[12,7],[14,7]]
  const examples=[[30,12,0],[31,12,0],[44,12,7],[44,14,7]]
  const choices=all('#promises button'), presets=all('.tryCases button')
  const fields=all('.givens select')
  const currency=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY',minimumFractionDigits:2})
  const money=fen => currency.format(fen/100)
  const labels=['local','transit','order','absent']
  const sizes=[[min,max,n=>n],[6,20,n=>'第 '+n+' 天'],[0,10,n=>n?n+' 天':'按期']]
  fields.forEach((field,i) => {
    const [start,end,label]=sizes[i]
    for(let n=start;n<=end;n++) field.add(new Option(label(n),String(n)))
    field.addEventListener('change',preview)
  })

  function paint(goal,day,delay) {
    const readyDay=first+delay
    const late=day<readyDay && goal>limit
    const [here,moving,used,batch,cash,gain]=plans[(late?limit:goal)-min]
    const sum=here+moving+used, gap=goal-sum
    // Extra production can exceed the goal because of the factory minimum.
    // Only units allocated to the event belong in the pictogram.
    let summary,batchNote,reason
    if(late) {
      summary=`缺 ${gap} 件。追单最早第 ${readyDay} 天到，赶不上本次活动。`
      batchNote=`预计第 ${readyDay} 天到仓`
      reason=`活动在第 ${day} 天，先按 ${sum} 件安排。若要接满 ${goal} 件，可把活动改到第 ${readyDay} 天再试算。`
    } else if(gap) {
      summary=`还差 ${gap} 件。按预计贡献比较，建议先接 ${sum} 件。`
      batchNote=`最低起订 ${minimum} 件`
      reason=`只缺 ${gap} 件，但追单至少要做 ${minimum} 件。多接这一件后预计销售贡献反而降低。把目标改为 31 件，看看建议如何变化。`
    } else if(!batch) {
      summary=`调拨 ${moving} 件即可备齐，不用安排追单。`
      batchNote='本次不需生产'
      reason=`华南仓可用 ${here} 件，另一个仓库最多可调 ${limit-here} 件。调拨前先确认调出仓的保留量和到仓时间。`
    } else {
      batchNote=batch>used?`其中 ${used} 件用于活动`:delay?'到料延误后仍能赶上':'先审批，再生产与入库'
      summary=batch>used?`追单 ${batch} 件，活动用 ${used} 件，另留 ${batch-used} 件。`:
        delay?`晚到 ${delay} 天，预计第 ${readyDay} 天可备齐。`:'按计划调拨和追单，预计能在活动前备齐。'
      reason=batch>used?
        `补足 ${used} 件的缺口需要起订 ${minimum} 件。另有 ${batch-used} 件留仓，预计销售贡献仍比只调拨多 ${money(gain-plans[limit-min][5])}。`:
        `本仓和调拨合计 ${limit} 件，再追 ${batch} 件，最早第 ${readyDay} 天备齐。先核产线、采购和资金，再向渠道承诺。`
    }
    $('#stockGoal').textContent=goal
    $('#goalLabel').textContent=' / '+goal+' 件'
    $('#moveCount').textContent=moving+' 件'
    $('#orderLabel').textContent=gap?'未能覆盖':'生产追单'
    $('#newPieces').textContent=(gap||batch)+' 件'
    $('#promiseNote').textContent=summary
    $('#batchNote').textContent=batchNote
    $('#promiseCount').textContent=sum
    $('#due').textContent='第 '+day+' 天'
    $('#askCash').textContent=money(cash)
    $('#askGain').textContent=money(gain)
    $('#askAdvice').textContent=reason
    $('.sourceList>div:last-child').classList.toggle('late',!!gap)
    $('.supplyTotal').classList.toggle('late',!!gap)
    units.setAttribute('aria-label',`目标 ${goal} 件，本仓 ${here} 件，调拨 ${moving} 件，追单用于活动 ${used} 件，缺 ${gap} 件。`)
    if(units.childElementCount!==goal) {
      units.innerHTML=Array.from({length:goal},()=>
        '<svg aria-hidden="true"><use href="#coat"/></svg>').join('')
    }
    let pos=0
    for (const [type,n] of [here,moving,used,gap].entries()) {
      for (let k=0;k<n;k++) {
        const coat=units.children[pos++]
        coat.setAttribute('class',labels[type])
        coat.style.setProperty('--index',k)
      }
    }
    accent($('#promiseCount'))
  }
  function setFields(values) {
    fields.forEach((el,j) => el.value=values[j])
    preview()
  }
  function preview() {
    const values=fields.map(f=>Number(f.value))
    select(presets,examples.findIndex(group=>group.every((v,j)=>values[j]===v)))
    paint(...values)
  }
  const stock=sequence(panel,dates.length,5700,i => {
    select(choices,i)
    paint(44,...dates[i])
  })
  choices.forEach((button,i)=>button.addEventListener('click',()=>stock.choose(i)))
  presets.forEach((button,i)=>button.addEventListener('click',()=>setFields(examples[i])))
  ask.addEventListener('click',() => {
    const open=form.hidden, n=stock.current()
    stock.show(n,open)
    panel.classList.toggle('editingPlan',open)
    form.hidden=$('#financeNote').hidden=!open
    $('#promises').hidden=$('#stockIntro').hidden=open
    ask.setAttribute('aria-expanded',String(open))
    ask.innerHTML=open?'恢复演示'+icon('reset'):'自己试算'+icon('beyond')
    if(open) {
      setFields([44,...dates[n]])
      fields[0].focus({preventScroll:true})
    } else choices[n].focus({preventScroll:true})
    const y=panel.getBoundingClientRect().top
    if(y<$('.mast').offsetHeight-12 || y>innerHeight*.24)
      panel.scrollIntoView({behavior:reduced.matches?'instant':'smooth'})
  })
}
