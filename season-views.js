// Visual language shared by the next-lot workstations. Diagrams use the same
// light ramp as the management maps. Each lit path corresponds to a real route.
const SeasonViews=(()=>{
 const B=SeasonBook,{sum,available,depots}=B,{sizes}=OrderBook
 const {safe,icon}=Studio
 const num=n=>String(n).padStart(2,'0')
 const tabs={board:'总览',batch:'投产入库',move:'分仓调拨',price:'渠道核价',orders:'订单售后',cash:'收付款',end:'结账',log:'凭证'}
 const symbols=['layers','mill','truck','store','pack','money','trend','lens']
 const link=(key,name,cls='snLink',attrs='')=>`<button type="button" class="${cls}" data-sn="${key}" ${attrs}>${name}</button>`
 const line=(key,label,info,active=false,alert=false)=>link(key,`<b>${label}</b><span>${info}</span><i>↗</i>`,'snRow'+(alert?' snCaution':''),'aria-pressed="'+active+'"')
 const small=(name,value,cls='')=>`<div class="snSmall ${cls}"><span>${name}</span><b>${value}</b></div>`
 const caption=(title,action='')=>`<div class="snCap"><b>${title}</b>${action}</div>`
 const title=(name,tag='')=>`<div class="snTitle"><h3>${name}</h3><span>${tag}</span></div>`
 const note=(text,bad=false)=>`<p class="snNote${bad?' snCaution':''}">${text}</p>`
 const pair=rows=>`<div class="snValues">${rows.map(([k,v,t])=>small(k,v,t)).join('')}</div>`
 const metrics=rows=>`<div class="snMetrics" style="--cnt:${rows.length}">${rows.map(r=>link('tab:'+r[2],small(r[0],r[1],r[3]),'snJump')).join('')}</div>`
 const select=(name,label,opts,val)=>`<label>${label}<select name="${name}">${opts.map((row,i)=>{
   const [key,t]=Array.isArray(row)?row:[i,row]
   return `<option value="${key}" ${String(val)===String(key)?'selected':''}>${t}</option>`
  }).join('')}</select></label>`
 const field=(name,label,val,mode='numeric')=>`<label>${label}<input type="text" maxlength="13" name="${name}" value="${safe(val)}" autocomplete="off" inputmode="${mode}"></label>`
 const fee=(name,label,val)=>field(name,label,+(val/100).toFixed(2),'decimal')
 const vector=(key,lots,label='数量')=>`<div class="snVector" role="group" aria-label="${label}">${sizes.map((n,i)=>field(key+i,n,lots[i])).join('')}</div>`
 const grid=body=>`<div class="snGrid">${body}</div>`
 const panel=(left,right,cls='')=>`<div class="snPanels ${cls}"><div class="snLeft">${left}</div><div class="snRight" tabindex="-1">${right}</div></div>`
 const subtitle=(s)=>s.closed?'已结账':s.count?s.count.diff?'盘点有差异':'待结账':({plan:s.returned?'重排计划':'待排产',review:'计划待审',sewing:'生产中',arrival:'待签收',selling:'经营中'})[s.phase]
 const brief=(a)=>a.map(n=>`<span>${n}</span>`).join('')
 const stockTable=(rows,label='分码库存')=>`<div class="snTable" role="group" aria-label="${label}"><div><span>尺码</span>${brief(sizes)}</div>${rows.map(([k,values,urgent])=>`<div class="${urgent?'snEm':''}"><span>${k}</span>${brief(values)}</div>`).join('')}</div>`
 const depotTable=(s,i)=>stockTable([['良品',s.stock[i]],['已锁',s.locks[i]],['隔离',s.hold[i]],['可售',available(s,i),true]],depots[i])
 const tag=base=>base.key
 const batchName=base=>['云白','烟蓝','绛红'][base.design.color]+' · '+base.revision
 const box=(x,y,w,h,l,mode)=>`<g transform="translate(${x},${y})" class="snBlock ${mode}">
  <path d="M0 0l${w} ${w*.44}v-${h}l-${w} -${w*.44}Z" fill="#315779"/>
  <path d="M${w} ${w*.44}l${l} -${l*.44}v-${h}l-${l} ${l*.44}Z" fill="#152e48"/>
  <path d="M0 -${h}l${w} ${w*.44} ${l} -${l*.44} -${w} -${w*.44}Z" fill="#5e86a3"/>
  <path d="M0 -${h-3}l${w} ${w*.44} ${l} -${l*.44}" stroke="currentColor" fill="none"/></g>`
 function warehouse(x,y,reversed,hot){
  return `<g transform="translate(${x} ${y}) scale(${reversed?-1:1} 1)" class="snIso ${hot?'on':''}">
    <path d="M-90 9L0 -31 90 9 0 49Z" fill="#0c283c" stroke="currentColor" stroke-opacity=".7"/>
    <path d="M-102 9L0 -36 102 9 0 54Z" stroke="currentColor" stroke-opacity=".4" fill="none"/>
    ${box(-61,4,65,56,53,'roof')}
    ${[0,1,2,3].map(n=>`<path d="M${-50+n*13} ${-46+n*5.72}l51 -22" stroke="#aac3d1" stroke-width="1.4"/>`).join('')}
    ${[0,1,2].map(n=>`<g transform="translate(${-55+n*18},${7+n*7.92})"><path d="M0 0v-29l13 5.72v29" fill="#0b2139" stroke="#83adc9"/><path d="M1 -26l11 5M1 -22l11 5M1 -18l11 5" fill="none" stroke="#597e9e"/><path d="M0 -35l13 5.72" stroke="currentColor" stroke-width="2"/></g>`).join('')}
    ${[0,1,2].map(i=>box(20+i*13,30-i*5.72,11,12,11,'crate')).join('')}
    <path d="M11 8l39 -17M11 1l39 -17M11 -6l39 -17" stroke="#7aa7c7"/>
   </g>`
 }
 function network({free,held=[0,0],from=0,moving=0,issue=false,items=false,locked=false}){
  const d=from?'M386 99C320 36 230 36 164 99':'M164 99C230 36 320 36 386 99'
  return `<div class="snNetwork${issue?' snCaution':''}">
   <svg viewBox="0 0 550 208" aria-hidden="true">
    <g opacity=".3" stroke="#5684a8" stroke-width=".8">${Array.from({length:19},(_,i)=>`<path d="M${(i-6)*46} 16l415 185 M${(i-3)*46} 200l415 -185"/>`).join('')}</g>
    <path d="${d}" class="${moving?'snEdge active':'snEdge'}"/>
    <path d="M163 118Q274 194 387 118" class="snEdge passive"/>
    ${warehouse(120,106,false,free[0]||held[0])}
    ${warehouse(430,106,true,free[1]||held[1])}
   </svg>
   <span class="snHub">${icon(signs[moving?'truck':'pack'])}<b>${moving?moving+' 件':items?'配货方案':'双仓'}</b><small>${moving?issue?'短收待查':'在途调拨':items?locked?'原单分配':'按仓试算':'库存分布'}</small></span>
   ${free.map((n,i)=>link(items&&!locked?'warehouse:'+i:'depot:'+i,`<span>${depots[i]}</span><strong>${n}</strong><small>${items?'配货':'可售 · 锁 '+held[i]}</small>`,'snDepot')).join('')}
   </div>`
 }
 function map(s,at){
  const short=s.moves.find(m=>m.status==='short'),m=short||s.moves.find(r=>sum(r.left))
  return network({free:[0,1].map(i=>sum(available(s,i))),held:s.locks.map(sum),from:m?.from??at,moving:B.totals(s).transit,issue:!!short})
 }
 function vertical(rows,cls=''){
  return `<div class="snPath ${cls}">${rows.map(([name,info,lit,key])=>{
   const inside=`<i></i><b>${name}</b><span>${info}</span>`
   const style='snNode '+(lit===1?'live':lit===2?'past':lit===3?'fault':'')
   return key?link(key,inside,style):`<div class="${style}">${inside}</div>`
  }).join('')}</div>`
 }
 function beams(root){
  if(typeof addBeam!=='function'||reduced.matches||systemMotion.matches)return
  root.querySelectorAll('path.snEdge.active').forEach((p,i)=>addBeam(p,'snGlow'+i,2.65,.2+i*.65))
 }
 return {num,tabs,symbols,link,line,caption,title,note,pair,small,metrics,select,field,fee,vector,grid,panel,subtitle,stockTable,depotTable,tag,batchName,network,map,vertical,beams}
})()
