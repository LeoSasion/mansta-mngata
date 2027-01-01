// The sample company is built from the same commands as a blank company.
// Starting figures are not independent constants maintained by the screens.
const OfficeCases=(()=>{
 const O=OfficeBook,P=OfficeProduct,B=SeasonBook
 function make(scene='day',params=null){
  let s=O.start()
  if(scene==='blank')return s
  if(scene==='feedback'){
   const after=make('journey')
   O.record(after,O.command(after,1,'rate',{id:1,stars:3,sku:1,topic:0,note:'衣长合适，里面穿薄毛衣时胸口偏紧，抬手时会牵到盘扣。'}))
   return after
  }
  if(scene==='recall'){
   const batch=make('day')
   const source=OfficeQuality.sources(batch,batch.cards[0])[0].seq
   O.record(batch,O.command(batch,1,'quarantine',{source,issue:1,note:'原单反映盘扣松动，请核对同批扣件和车缝加固记录。'}))
   return batch
  }
  const at=(id,op,d={},by)=>O.record(s,O.command(s,id,op,d,by))
  const c=id=>s.cards[id-1],t=id=>c(id).production
  const tick=until=>at(0,'tick',{until})
  const push=(id,result='success')=>at(id,'push',{id:c(id).mail.length,result})
  function create(shape,code,tone,lots,due,parent=0){
   const id=s.cards.length+1
   const design={...P.baseDesign(shape,code),tone,lots,due,budget:2400000}
   at(id,'create',{design,parent,mode:parent?1:0})
   return id
  }
  function measure(id,op='measure',bad=0){
   const size=1,actual=P.grade(c(id).d,size)
   actual[0]+=bad
   at(id,op,{size,actual,visual:0})
  }
  function order(id,line,vendor=1){
   at(id,'sample');measure(id);at(id,'seal')
   at(id,'request',{vendor});at(id,'approve')
   at(id,'plan',{line,start:c(id).expected,note:'按首批齐套日预占产能'})
  }
  function roll(id,loss=0){
   at(id,'arrival',{arrived:P.short(c(id)),bad:[loss,0,0,0],roll:O.unique(s,'roll')})
  }
  function publish(id,store=0){
   const d=c(id).d
   if(!c(id).proofs.length){
    at(id,'copy',O.copyDefaults(d));at(id,'proof',{pass:true,advice:'实样与尺码齐全'})
   }
   at(id,'publish',{store,price:d.price,floor:d.floor});at(id,'list',{store});push(id)
  }
  function stock(id){
   at(id,'report',{qty:P.qty(c(id)),bad:0})
   at(id,'receive',{lots:c(id).d.lots});publish(id)
  }
  function buy(id,items,first=0,store=0,ads=0){
   const ref=O.unique(s)
   at(id,'lock',{items,store,first,mode:0,cut:0,ads,ref})
   return c(id).refs.length
  }
  function ship(k,id,{sign=true,receipt='success'}={}){
   for(const b of t(k).orders[id-1].boxes){
    const {at:place}=b
    for(const [sku,n] of b.lots.entries())if(n)at(k,'pick',{id,at:place,sku,qty:n,code:P.sku(c(k),sku)})
    at(k,'ship',{id,at:place});push(k,receipt)
    if(sign)at(k,'custSign',{id,at:place})
   }
  }
  const bill=(k,id)=>at(k,'bill',{id,amount:B.due(t(k),t(k).orders[id-1])})
  function pay(k,doc,portion=1,last='post'){
   const v=t(k).cash.docs[doc-1]
   at(k,'pay',{doc,amount:Math.round(v.left*portion),serial:O.unique(s,'cash'),sign:v.sign})
   const row=t(k).cash.rows.length
   at(k,'release',{doc,row});at(k,last,{doc,row})
  }
  if(scene==='delay'){
   const y=create(0,'YW-01',0,[4,8,8,4],7)
   order(y,2);tick(2);roll(y);measure(y,'first');tick(3)
   at(y,'splitLot',{limit:8,order:2,note:'主码先开工，分扎交回。'})
   at(y,'openTie',{no:1,team:0})
   at(y,'sendWork',{no:1,task:0,vendor:0,due:4,note:'首扎八件绣片，原定明日交回。'})
   return s
  }
  if(scene==='tryout'){
   s=make('signals')
   const ref=create(2,'WY-03',4,[2,6,6,2],s.day+8)
   order(ref,1);tick(c(ref).expected)
   for(const [i,shrink] of [5,2].entries()){
    roll(ref)
    at(ref,'inspectRoll',{arrival:s.events.length,dye:i?'DY-WY02':'DY-WY01',width:150,shrink,shade:0,defect:0,
     note:i?'补料检测通过，按新卷登记。':'水洗缩水超标，整卷退供。'})
   }
   measure(ref,'first')
   const design={...c(1).d,chest:c(1).d.chest+4,fabric:c(ref).d.fabric,due:s.day+10}
   at(4,'create',{design,parent:1,mode:3})
   return s
  }
  if(scene==='signals'){
   // Matched coverage, with one confirmed return and a rating on the
   // same order. The comparison must not count them as two customers.
   const y=create(0,'YW-01',0,[2,10,4,2],10)
   order(y,2);tick(2);roll(y);measure(y,'first');tick(3);stock(y);publish(y,1)
   at(2,'create',{design:{...c(y).d,due:13},parent:y,mode:2})
   at(2,'request',{vendor:1});at(2,'approve')
   at(2,'plan',{line:2,start:c(2).expected,note:'追加原版，保留配色与工艺。'})
   tick(c(2).expected);roll(2);measure(2,'first')
   if(c(2).plan.end>s.day)tick(c(2).plan.end)
   stock(2);publish(2,1)
   const comments={
    6:['外套中间一颗盘扣缝得偏右，合上后门襟不平。','扣好后左右门襟错开，第二颗扣位似乎偏了。'],
    0:['内搭一件薄衫后胸口绷紧。','胸围余量小，扣到中间时有拉扯。','按平时尺码买的，抬手时前胸有点紧。','穿针织衫后胸口难扣，肩宽合适。'],
    7:['直播里说面料柔软，实物摸起来偏挺。','直播展示的垂感和我收到的手感有差异。'],
    4:['袖口遮住了手背，想要短一点。']
   }
   for(const batch of [1,2])for(const store of [0,1]){
    const topics=[0,batch===1?6:null,store===1?7:null,batch===2&&!store?4:null,null]
    for(const [j,topic] of topics.entries()){
     const id=buy(batch,j===4?[0,0,1,0]:[0,1,0,0],0,store)
     ship(batch,id)
     if(topic===null)continue
     at(batch,'rate',{id,stars:topic===6?2:3,sku:1,topic,note:comments[topic].shift()})
     if(topic===6&&!store){
      at(batch,'claim',{id,sku:1,qty:1,reason:1});at(batch,'take',{id,at:0,good:0})
      at(batch,'refund',{id,amount:c(batch).d.price});at(batch,'confirm',{id});push(batch)
     }
    }
   }
   tick(s.day+8)
   return s
  }
  if(scene==='fabric'){
   // The second ticket straddles two rolls from the same dye lot. One
   // dispatched unit and one awaiting dispatch have no ticket evidence.
   const y=create(0,'YW-01',0,[4,8,8,4],9)
   order(y,2);tick(2)
   const [a,b,d]=c(y).purchase.use.map(v=>v[0])
   for(const [i,cm] of [4*a+2*b,6*b+4*d,0].entries()){
    if(cm)at(y,'arrival',{arrived:[cm,0,0,0],bad:[0,0,0,0],roll:O.unique(s,'roll')})
    else roll(y)
    at(y,'inspectRoll',{arrival:s.events.length,dye:i===2?'DY-YW02B':'DY-YW01A',width:150,shrink:2,shade:0,defect:0,note:'验布对照样卡，门幅与缩水合格。'})
   }
   measure(y,'first');tick(3)
   at(y,'splitLot',{limit:4,order:0,note:'同码四件一扎，交界处保留两卷记录。'})
   for(const v of c(y).room.ties){
    if(v.day>s.day)tick(v.day)
    at(y,'openTie',{no:v.no,team:0})
    at(y,'finishTie',{no:v.no,bad:0,issue:0})
   }
   at(y,'receive',{lots:c(y).d.lots});publish(y)
   for(const [sku,qty,no,bound] of [[0,2,1,2],[1,3,2,2],[2,2,4,2],[3,1,6,1],[1,1,0,0]]){
    const items=B.zero();items[sku]=qty
    const id=buy(y,items)
    at(y,'pick',{id,at:0,sku,qty,code:P.sku(c(y),sku)})
    if(!no)continue
    at(y,'markTie',{id,at:0,no,qty:bound})
    at(y,'ship',{id,at:0});push(y)
    at(y,'custSign',{id,at:0})
   }
   at(y,'rate',{id:1,stars:2,sku:0,topic:6,note:'同一包里的两件外套在自然光下看起来有色差，请核对面料批次。'})
   return s
  }
  if(scene==='creative'){
   const y=create(0,'YW-01',0,[18,48,36,18],9)
   order(y,2);tick(2);roll(y);measure(y,'first');tick(3)
   stock(y)
   const sell=(n,back)=>{
    const id=buy(y,[0,n,0,0],0,0,n*2000)
    ship(y,id)
    if(back){
     at(y,'claim',{id,sku:1,qty:back,reason:0});at(y,'take',{id,at:0,good:back})
     at(y,'refund',{id,amount:c(y).d.price*back});at(y,'confirm',{id});push(y)
    }
    bill(y,id);pay(y,t(y).cash.docs.length)
    return c(y).refs[id-1].link.seq
   }
   const receipt=(orders,clicks)=>at(y,'logTraffic',{anchor:orders[0],segment:0,views:12000,clicks,orders,
    note:'品牌店新客展示记录，按模拟来源单逐笔核对。'})
   receipt([sell(3,2),sell(2,1)],720)
   tick(4)
   at(y,'copy',{...O.copyDefaults(c(y).d),tagline:'叠穿前，请核对成衣胸围',look:1})
   at(y,'proof',{pass:true,advice:'确认样衣胸围与选码说明。'})
   publish(y)
   receipt([sell(3,0),sell(2,0)],360)
   sell(1,0)
   pay(y,1)
   at(y,'count',{east:t(y).stock[0],south:t(y).stock[1]});at(y,'close')
   tick(11)
   at(y,'carry')
   return s
  }
  if(scene==='retail'){
   s=make('day')
   at(1,'tryVisit',{guest:1,site:0,sku:1,reason:1,note:'试穿 M 码偏紧，顾客决定自行考虑。'})
   at(1,'allowVisit',{visit:s.events.length,allow:false})
   at(1,'tryVisit',{guest:0,site:1,sku:3,reason:0,note:'本店 XL 码无现货，可从华东总仓发出。'})
   at(1,'allowVisit',{visit:s.events.length,allow:true})
   return s
  }
  if(scene==='trade'){
   s=make('day')
   publish(1,2)
   at(1,'bidGroup',{input:OfficeGroup.standard(s,c(1)),prior:0,note:'按封样分两次交付，合计 24 件，每次验收后分别起算账期。'})
   return s
  }
  if(scene==='standard'){
   s=make('day')
   const arrival=OfficeMaking.rollList(s,c(4))[0].seq
   at(4,'inspectRoll',{arrival,dye:'DY-HG01',width:148,shrink:4,shade:0,defect:0,note:'按原单复测缩水 4%，整卷退供。'})
   roll(4)
   return s
  }
  if(scene==='pattern'){
   s=make('day')
   const first=c(1),lots=[2,4,4,2],due=s.day+9,id=4
   at(7,'create',{design:{...first.d,lots,due},parent:1,mode:2})
   at(7,'request',{vendor:1});at(7,'approve')
   at(7,'plan',{line:2,start:c(7).expected,note:'原工艺最后一批按独立批号入库。'})
   tick(c(7).expected);roll(7);measure(7,'first')
   at(7,'report',{qty:4,bad:0})
   at(1,'rate',{id,stars:3,sku:1,topic:0,note:'M 码叠穿时胸围偏紧，抬手不太方便。'})
   at(1,'improve',{id,field:1,goal:112,note:'增加胸围 4 cm，复测叠穿余量。'})
   at(8,'create',{design:{...first.d,chest:112,lots,due},parent:1,mode:3})
   at(1,'adopt',{id,target:8})
   at(8,'sample');measure(8);at(8,'seal')
   at(1,'validateFix',{id,note:'按 M 码复测胸围 112 cm，实测方向与改版一致。'})
   at(8,'openPattern',{mode:1,note:'旧版按原标识履约，在制品核签后入库。新增批次改用新封样。'})
   return s
  }
  if(scene==='portfolio'){
   s=make('day')
   const D=OfficeDecision,C=OfficeCouncil
   const a={...D.standard(s,c(1)),goal:4,due:s.day+1,returns:0,perBox:2}
   const hold=(input,choice,note)=>{
    at(1,'meetSubmit',{input,choice,note,parent:0})
    const meeting=s.events.length
    for(const [name,,op] of C.checks)at(1,op,{meeting,pass:true,note:name+'，已按当前模拟原单核验。'})
    s=C.run(s,1,'meetSign',{meeting,note:'先核量，实际锁库仍以本仓现货为准。'})
    return meeting
   }
   const meeting=hold(a,0,'周末试卖四件 M 码，按华南仓现货限量。')
   for(let j=0;j<2;j++){
    s=C.run(s,1,'meetOrder',{meeting,batch:1,qty:2})
    const id=c(1).refs.length
    if(j)tick(s.day+1)
    ship(1,id)
    if(!j){bill(1,id);pay(1,t(1).cash.docs.length)}
   }
   at(1,'meetClose',{meeting,note:'四件按期发出，第二笔还在售后观察期，待结算后回看。'})
   tick(s.day+1)
   const id=c(1).refs.length
   at(1,'claim',{id,sku:1,qty:1,reason:0});at(1,'take',{id,at:1,good:1})
   at(1,'refund',{id,amount:t(1).orders[id-1].price});at(1,'confirm',{id});push(1);bill(1,id)
   pay(1,t(1).cash.docs.length,.5)
   at(1,'rate',{id,stars:3,sku:1,topic:0,note:'换厚内搭后胸口略紧，建议标注叠穿余量。'})
   const b={...D.standard(s,c(1)),sku:2,goal:40}
   hold(b,2,'下一场 L 码调仓与追单并行，核对到货与交期。')
   return s
  }
  const y=create(0,'YW-01',0,[18,48,36,18],9)
  if(scene==='journey'){
   at(y,'sample');measure(y,'measure',3)
   at(y,'remake',{reason:'调整下摆，重新压合门襟'});order(y,2)
   tick(2);roll(y,800);roll(y);measure(y,'first')
   tick(3);at(y,'report',{qty:120,bad:4});at(y,'repair',{qty:4,failed:0})
   at(y,'receive',{lots:c(y).d.lots});publish(y)
   const choice=params||{m:5,l:3,cut:0,ads:1500,back:1}
   const {m,l,ads,cut,back}=choice,n=m+l
   P.must(B.int(m,1,48)&&B.int(l,0,36)&&B.int(ads,0,20000)&&B.int(cut,0,2000)&&B.int(back,0,m),'请检查试购量、优惠或退货量。')
   let id
   if(cut){
    at(y,'promote',{store:0,name:'限量试穿',cut,ads,limit:n,start:s.day,end:s.day})
    at(y,'vetPromo',{id:1,pass:true,note:'已复核按件投放和到手价。'})
    id=1
    at(y,'custBuy',{items:[0,m,l,0],store:0,first:0,mode:0,cut,ads:ads*n,ref:O.unique(s)})
    at(y,'endPromo',{id:1,note:'本次试购完成。'})
   }else id=buy(y,[0,m,l,0],0,0,n*ads)
   ship(y,id,{receipt:'unknown'});at(y,'poll',{id:c(y).mail.length,result:'success'})
   bill(y,id);pay(y,1);pay(y,2)
   const finish=()=>{
    at(y,'count',{east:t(y).stock[0],south:t(y).stock[1]});at(y,'close')
   }
   finish();tick(4)
   if(!back)return s
   at(y,'carry')
   at(y,'ask',{id,sku:1,qty:back,kind:0,to:2,reason:0})
   at(y,'claim',{id,sku:1,qty:back,reason:0});at(y,'take',{id,at:0,good:back})
   at(y,'refund',{id,amount:(c(y).d.price-cut)*back});at(y,'timeout',{id})
   at(y,'confirm',{id});push(y);bill(y,id);pay(y,3);finish()
   return s
  }
  order(y,2)
  if(scene==='year'||scene==='swap'){
   tick(2);roll(y);measure(y,'first');tick(3);stock(y)
   const id=buy(y,[0,5,3,0],0,0,12000)
   ship(y,id);bill(y,id);pay(y,1);pay(y,2)
   at(y,'count',{east:t(y).stock[0],south:t(y).stock[1]});at(y,'close')
   tick(4);at(y,'carry')
   at(y,'ask',{id,sku:1,qty:1,kind:scene==='swap'?1:0,to:2,reason:0})
   return s
  }
  const w=create(2,'WY-02',4,[12,24,24,12],6)
  order(w,0,0)
  const shirt=create(3,'ZY-03',5,[6,18,18,6],7);order(shirt,1)
  const coat=create(1,'HG-04',1,[12,24,24,12],5);order(coat,1,0)
  tick(2);roll(y);measure(y,'first');roll(shirt);measure(shirt,'first');stock(shirt)
  tick(3);stock(y);publish(y,1)
  const qty=[0,12,6,0]
  at(y,'send',{at:0,qty});at(y,'arrive',{id:1,qty})
  let id=buy(y,[0,6,3,0],0,0,10600)
  ship(y,id);bill(y,id);pay(y,1,.6);pay(y,2,.5,'unknown')
  id=buy(y,[2,4,0,0],1,1,3500)
  at(y,'pick',{id,at:1,sku:1,qty:2,code:P.sku(c(y),1)})
  id=buy(shirt,[1,2,1,0]);ship(shirt,id);bill(shirt,id);pay(shirt,2)
  tick(4);roll(w);measure(w,'first')
  at(w,'report',{qty:30,bad:2})
  roll(coat,2500)
  at(coat,'copy',O.copyDefaults(c(coat).d))
  const navy=create(0,'YW-01',1,[6,18,18,6],12,y)
  at(navy,'sample');measure(navy,'measure',3)
  const j=create(1,'LX-05',3,[6,18,18,6],13)
  at(j,'sample');measure(j);at(j,'seal');at(j,'request',{vendor:0})
  id=buy(y,[1,2,0,1]);ship(y,id)
  at(y,'claim',{id,sku:1,qty:1,reason:1})
  at(y,'take',{id,at:0,good:0});at(y,'refund',{id,amount:c(y).d.price});at(y,'timeout',{id})
  id=buy(shirt,[0,2,0,1],0,0,1600);ship(shirt,id,{sign:false,receipt:'unknown'})
  at(shirt,'delay',{id,at:0})
  tick(5)
  id=buy(y,[0,3,0,0],1);ship(y,id)
  at(y,'ask',{id,sku:1,qty:1,kind:1,to:2,reason:0})
  at(y,'message',{id,note:'袖口合适，胸围略紧。能否只把其中一件换成 L 码？'},11)
  at(y,'memo',{to:6,note:'首笔平台款已发起，先按原号查回再收余款。',target:0},7)
  at(coat,'assign',{job:'supply/0',to:9,note:'追补短到的 25 米面料，到齐后重新核对排期。',due:5})
  return s
 }
 return {make}
})()
