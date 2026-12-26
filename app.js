const $=s=>document.querySelector(s)
const flow=[
['设计','下一款，<br>该保留什么？','从销量和退货反馈里找出改款依据。','查看选款流程','按款号汇总销量和退货率，区分版型、尺码和做工问题。','抽查顾客原话，与畅销款对照，生成配色和廓形草图。','设计师确认可打样的方案，记录需要验证的细节。'],
['打版','样衣变了，<br>谁还在用旧版？','按款号关联样衣、规格表和页面。','查看打版流程','版师确认新尺码表，记录款号、尺码和生效版本。','系统对比新旧尺寸，列出受影响的详情页、试穿说明和客服问答。','各岗位核对样衣并确认修改，审核完成后再替换旧版。'],
['排产','插一笔急单，<br>哪批货会晚？','结合订单交期和可用产能，标记冲突。','查看排产模拟','读取订单交期、物料齐套状态和各产线剩余工时。','对比原排期与插单后的预计完工时间，标出可能延误的批次。','计划员比较调线和分批交付方案，确认后更新排期。'],
['上架','一个系列，<br>如何同步上新？','核对款式与规格，批量生成商品图。','查看上新流程','按款号匹配主档、吊牌、实拍图和规格表，缺失字段交商品负责人确认。','保留商品主体，生成多场景素材。逐款核对刺绣、盘扣、颜色和版型。','程序比对价格与参数，运营审核渠道草稿，由授权人员发布。'],
['售后','同一个问题，<br>为什么反复出现？','把真实反馈带回下一轮商品企划。','查看售后流程','根据订单、店铺和生效时间查询适用的售后条款，展示依据。','AI 草拟回复，遇到条款冲突、例外赔付或资料不足时转人工。','按款号归纳高频问题，结合各尺码销量复核退货率，反馈给商品团队。']]
const home=$('#home'),rail=$('#rail'),dialog=$('dialog:not(#searchCase)'),content=$('#content')
const imgs=['factory.png',1,2,'studio.png',3]
const frames=imgs.map((src,i)=>{
 const el=document.createElement('div')
 el.className='frame'
 paint(el,src)
 home.prepend(el)
 const btn=document.createElement('button')
 btn.textContent='0'+(i+1)+' '+flow[i][0]
 btn.onclick=()=>show(i)
 rail.append(btn)
 return el
})
$('footer').style.backgroundImage='linear-gradient(#07101b77,#07101bf7),url('+imgs[0]+')'
let current=-1,timer,heroDue=0
function stop(){
 clearTimeout(timer);timer=null;heroDue=0
 rail.classList.remove('rolling')
}
function show(i){
 stop()
 current=i
 const idx=Math.max(i,0)
 frames.forEach((f,n)=>{
  f.classList.toggle('visible',n===idx)
  rail.children[n].classList.toggle('on',n===idx)
  rail.children[n].setAttribute('aria-pressed',String(n===i))
 })
 rail.style.setProperty('--pos',(7.5+21.25*idx)+'%')
 home.classList.toggle('chapter',i>=0)
 $('#intro').hidden=i>=0
 $('#story').hidden=i<0
 schedule()
 if(i<0)return
 $('#number').textContent='0'+(i+1)+' / 05　'+flow[i][0]
 $('#title').innerHTML=flow[i][1]
 $('#more').textContent=['进入商品企划','核对样衣','模拟插单','制作商品图','追溯生产批次'][i]+' ↗'
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function schedule(){
 stop()
 if(home.hasAttribute('data-manual')||document.hidden||dialog.open||home.getBoundingClientRect().bottom<innerHeight*.24)return
 const ms=current<0?6200:4800
 heroDue=performance.now()+ms
 rail.style.setProperty('--delay',ms+'ms')
 void rail.offsetWidth
 rail.classList.add('rolling')
 timer=setTimeout(()=>show(current===4?-1:current+1),ms)
}

reduced.addEventListener('change',schedule)
dialog.addEventListener('close',schedule)
show(-1)
function popup(html){
 stop()
 content.innerHTML=html
 if(!dialog.open)dialog.showModal()
}
$('#more').onclick=()=>current===1?goDemo(0):current===3?goDemo(6):jump(['planning','sop','schedule','bench','trace'][current])
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
function brief(i){
 popup('<h2>准备咨询需求</h2><p>生成可转交给曼加塔团队的简报。内容仅在本机处理，不会自动发送。</p><label>业务环节<select id="stage">'+['商品企划','研发打版','采购与排产','渠道上新','品质与售后','库存与补货','成本与利润','组织协同'].map(a=>'<option>'+a+'</option>').join('')+'</select></label><label>想改善的工作<textarea id="need" placeholder="例如，每周上新 30 款，尺码表需要重复录入"></textarea></label><label>优先目标<select id="goal"><option>降低差错率</option><option>缩短交付时间</option><option>降低单款成本</option><option>提高正价售罄率</option><option>改善贡献利润</option><option>减少库存资金占用</option><option>提升准时交付率</option></select></label><button class="cta" id="copy">复制简报</button>　<button class="under" id="save">下载 TXT ↓</button><p id="feedback" role="status"></p>')
 $('#stage').selectedIndex=Math.max(0,i)
 const report=()=>['曼加塔｜试点咨询需求','业务环节　'+$('#stage').value,'工作现状　'+($('#need').value.trim()||'待沟通'),'优先目标　'+$('#goal').value,'希望共同确定样本范围、当前基线与验收标准。'].join('\n')
 $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(report());$('#feedback').textContent='简报已复制，尚未发送。'}catch{$('#feedback').textContent='当前浏览器无法复制，请下载 TXT。'}}
 $('#save').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\ufeff',report()],{type:'text/plain;charset=utf-8'}))
  a.download='曼加塔-咨询需求.txt';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
}
$('#brief').onclick=()=>brief(current)
const menu=$('#menu'),nav=$('nav')
function toggle(on){nav.classList.toggle('open',on);menu.setAttribute('aria-expanded',on);menu.textContent=on?'×':'☰'}
menu.onclick=()=>toggle(!nav.classList.contains('open'))
document.querySelectorAll('a[href^="#"]').forEach(a=>a.onclick=()=>{
 toggle(false);stop()
 if(a.hash==='#home')show(-1)

 if(a.id==='finder')return false
})
document.addEventListener('keydown',e=>{
 if(dialog.open||$('#searchCase').open||e.target.matches('input,select,textarea'))return
 if(e.key==='Escape'){toggle(false);show(-1)}
 if(scrollY<100 && ['ArrowRight','ArrowLeft'].includes(e.key))show(Math.max(-1,Math.min(4,current+(e.key==='ArrowRight'?1:-1))))
})
function track(){
  if(!document.querySelector("#scene20"))return
 $('header').classList.toggle('dense',scrollY>35)

 let active=0
 Array.from(nav.children).forEach((a,i)=>{if($(a.hash==="#trace"?"#scene18":a.hash).getBoundingClientRect().top<115)active=i})
 if(innerHeight+scrollY>=document.documentElement.scrollHeight-3)active=nav.children.length-1
 Array.from(nav.children).forEach((a,i)=>a.classList.toggle('on',i===active))
}
addEventListener('scroll',track,{passive:true})
track()

function paint(el,src){
 if(typeof src==='string'){el.style.backgroundImage='url('+src+')';return}
 el.classList.add('panel')
 const shot=document.createElement('div')
 shot.style.backgroundPosition='center '+(src-1)*50+'%'
 el.append(shot)
}


