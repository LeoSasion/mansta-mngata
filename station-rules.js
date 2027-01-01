// The two fixtures remain independent from the operating ledger. Each station
// computes a new deliverable from operator inputs, including the exception path.
const StationRules=(()=>{
 const tasks=new Map(), external=new Set('01-01 01-02 01-05 01-09 01-10 02-03 02-04 02-06 03-08 05-05 07-01 08-01 08-02 08-04 08-06 09-05 09-16 10-03 10-05 10-06 11-05 11-06 12-02 12-03 12-04 13-02 14-15'.split(' '))
 const num=(id,label,a,b=a,max=99999,min=0)=>({id,label,a,b,max,min})
 const pick=(id,label,text,b=1,a=0)=>({id,label,a,b,options:text.split('|')})
 const text=(id,label,a,b=a,max=48)=>({id,label,a,b,max,text:true})
 const add=(id,kind,fields,calc)=>{
  if(tasks.has(id)||new Set(fields.map(f=>f.id)).size!==fields.length)throw Error(id)
  tasks.set(id,{id,kind,fields,calc,external:external.has(id)})
 }
 const money=n=>(n<0?'−':'')+'¥'+Math.abs(Math.round(n*100)/100).toLocaleString('zh-CN',{maximumFractionDigits:2})
 const amount=(k,l,a,b=a)=>({...num(k,l,a,b,999999),step:.01})
 const pc=(a,b)=>b?(Math.round(a*1000/b)/10)+'%':'无基数'
 const qty=n=>n+' 件',days=n=>n+' 天'
 const signed=n=>(n>0?'+':'')+n
 const sum=a=>a.reduce((x,y)=>x+y,0)
 const out=(issue,title,note,stats,graph)=>({issue:issue||'',title,note,stats,graph})
 const amt=(k,l,v,w=v,max=99999)=>num(k,l,v,w,max,1)
 const risk=(l,ok='已核对',bad='缺少依据',key='proof')=>pick(key,l,ok+'|'+bad)
 const style=()=>pick('style','商品版本','云纹外套 V3|旧样 V2|其他款号')
 const fact=()=>pick('claim','选用表述','立领|绝对防水|三副盘扣|下摆云纹')
 const channel=()=>pick('channel','投放渠道','旗舰店|直播间|私域',0)
 const clock=(t)=>String(t).padStart(2,'0')+':00'
 const costs=()=>[amt('price','售价（元）',419),num('cost','单件成本与费用（元）',228),num('ad','单件推广（元）',68,210)]
 const costResult=x=>{
  const m=x.price-x.cost-x.ad
  return out(m<0?'每件亏损 '+money(-m)+'，降低投放或调整售价。':'','单件贡献 '+money(m),'不亏损的单件投放上限 '+money(Math.max(0,x.price-x.cost))+'。',[['售价',money(x.price)],['成本及费用',money(x.cost)],['推广',money(x.ad)]],[x.price,x.price-x.cost,m])
 }
 const units=()=>amt('units','件数',12,12,240)
 const schedule=()=>[amt('arrive','预计到货日 D',5,5,30),amt('day','开售日 D',6,3,45),num('buffer','验收用时（天）',1,1,10)]
 const sellDay=x=>out(x.day<x.arrive+x.buffer?'至少顺延 '+days(x.arrive+x.buffer-x.day)+'，或另备库存。':'','最早开售 D'+(x.arrive+x.buffer),'到货后先完成验收，再开放渠道库存。',[['到货','D'+x.arrive],['计划','D'+x.day],['余量',days(x.day-x.arrive-x.buffer)]],[x.arrive,x.arrive+x.buffer,x.day])
 const clip=(a,b)=>[a,b].map(v=>String(v).padStart(2,'0')).join(' — ')+' 秒'
 const claims=['立领','绝对防水','三副盘扣','下摆云纹']
 const facts=['立领围合颈部，扣上第一副盘扣看看领口。','','门襟用三副同色盘扣，扣结与衣身同色。','下摆有立体云纹，侧光下可以看到层次。']
 const makeCopy=(x,body)=>out(x.claim===1?'缺少性能检测依据，请移除防水承诺。':'',claims[x.claim],x.claim===1?'暂存疑问，不加入对外文案。':body,[['版本','V3'],['依据',x.claim===1?'待补报告':'工艺单'],['长度',body.length+' 字']])
 // Store operations
 add('01-01','shop',[amt('available','已放行（件）',236,236,240),amt('n','报名量（件）',236,250,999),channel()],x=>out(x.n>x.available?'超出可售量 '+qty(x.n-x.available)+'，先减少报名量。':'','秋冬专场 · '+qty(x.n),'按已放行量预留货盘，报名不扣减现货。',[['已放行',qty(x.available)],['占用比例',pc(x.n,x.available)],['剩余',qty(x.available-x.n)]],[x.available,x.n]))
 add('01-02','shop',[amount('price','标价（元）',499),amount('cut','商家券（元）',100,110),amount('extra','叠加优惠（元）',0),amount('floor','审批底价（元）',399)],x=>{
  const due=Math.round((x.price-x.cut-x.extra)*100)/100
  return out(!x.price||!x.floor?'标价和底价都需大于零。':due<x.floor?'低于底价 '+money(x.floor-due)+'，退回调整优惠。':'','到手价 '+money(due),'按标价减去商家券和叠加优惠，核对适用范围。',[['标价',money(x.price)],['优惠',money(x.cut+x.extra)],['底价',money(x.floor)]],[x.price,due,x.floor])
 })
 const searchWords=[...claims,'羊毛（未复核）','未选关键词','羊毛（已核对）','云纹']
 add('01-03','shop',[pick('claim','选用表述',searchWords.join('|')),pick('material','标题侧重','云白|秋冬|中式',0)],x=>{
  const word=searchWords[x.claim],issue=['','无防水检测依据，请移除。','','','请对照已复核的成分报告。','请至少选择一个有依据的词。'][x.claim]||''
  const title=['云白','秋冬','中式'][x.material]+(x.claim===6?'羊毛混纺':x.claim===7?'':word)+'云纹外套'
  return out(issue,word,issue?'只使用有证据的标题词。':title,[['版本','V3'],['依据',issue?'待核':'已核'],['标题字数',issue?0:title.length]])
 })
 add('01-04','trend',costs(),costResult)
 add('01-05','money',[units(),amt('price','成交单价（元）',419),num('pct','推广佣金（%）',6,12,100),num('cap','佣金上限（%）',8,8,100)],x=>out(x.pct>x.cap?'佣金超限 '+(x.pct-x.cap)+' 个百分点。':'','预计佣金 '+money(x.units*x.price*x.pct/100),'按预计有效成交额核算，退货需按原订单冲减。',[['有效成交',money(x.units*x.price)],['协议',x.pct+'%'],['上限',x.cap+'%']],[x.pct,x.cap]))
 add('01-06','shop',[style(),pick('slot','陈列位置','主推橱窗|新品首屏|搭配专区',0),channel()],x=>out(x.style?'主图与封样不一致，请切换至 V3。':'',['主推橱窗','新品首屏','搭配专区'][x.slot],'云纹外套 · 立领与同色盘扣，配云纹下摆。',[['图版',['V3','V2','异款'][x.style]],['封样','V3'],['款号','YW-01']]))
 add('01-07','trend',[amt('sold','本周销量（件）',54),num('rate','单件贡献（元）',135,84,999,-999),amt('last','上周销量（件）',46),num('base','上周贡献（元/件）',123,123,999,-999)],x=>{
  const m=x.sold*x.rate-x.last*x.base
  return out(m<0||x.rate<=0?'贡献下滑或亏损，先拆解费用。':'','本周贡献 '+money(x.sold*x.rate),x.sold>x.last&&m>0?'销量和贡献同步提高，转商品组复核追单。':'先复核销量变化和优惠投入。',[['销量变化',qty(signed(x.sold-x.last))],['贡献变化',money(m)]],[x.last*x.base,x.sold*x.rate])
 })
 add('01-08','trend',[amt('views','搜索曝光',2800),amt('hits','点击',210),num('sold','成交',23),risk('归因范围','自然搜索','叠加直播引流')],x=>out(x.proof?'剔除直播时段，重新取样。':x.sold>x.hits||x.hits>x.views?'核对曝光、点击与成交的包含关系。':'','搜索成交率 '+pc(x.sold,x.hits),'立领外套 · 同渠道、同期搜索词对照。',[['曝光',x.views],['点击率',pc(x.hits,x.views)],['成交',x.sold]],[x.views,x.hits,x.sold]))
 add('01-09','poster',[risk('素材授权','具备本渠道授权','未提供凭证'),pick('source','图版','V3 已审|V2 旧版',0),channel(),
  pick('look','视角','正面|侧面|背面',0),pick('ratio','输出画幅','1:1|3:4|9:16',1,1),pick('scene','布景','银白展厅|日光长廊|暗场秀台',0)],x=>out(x.proof||x.source?'素材需同时满足授权范围和图版要求。':'','渠道素材包','核对 YW-01 主图、细节图和授权清单。',[['图版',x.source?'V2':'V3'],['范围',x.proof?'未确认':'本渠道'],['格式','PNG']]))
 add('01-10','calendar',schedule(),sellDay)
 // Live production
 add('02-01','live',[risk('面料组成','已核对报告','成分待确认'),pick('scene','主讲镜头','门襟|立领|刺绣',0)],x=>out(x.proof?'隐去待确认成分，补齐检测报告。':'','主播手卡 · YW-01',[facts[2],facts[0],facts[3]][x.scene]+(x.proof?'':' 羊毛 80%，聚酯纤维 20%。'),[['手卡','03 镜'],['工艺单','V3'],['成分',x.proof?'待核':'报告 P03']]))
 add('02-02','live',[pick('claim','口播主句',claims.join('|'),1,2),pick('tone','语气','近景解说|互动问答',0)],x=>makeCopy(x,(x.tone?'看到这个细节了吗？':'请看近景。')+facts[x.claim]))
 add('02-03','live',[risk('脚本来源','已审版本','临时未审回复'),pick('allow','形象与声音','均已授权|形象待授权|声音待授权',0),pick('control','当前值守','脚本预演|真人接管',0)],x=>out(x.allow?'授权不足，停止预演。':x.proof&&!x.control?'回复未经审核，立即切换真人。':'',x.control?'真人已接管':'脚本预演',x.control?'暂停自动口播，记录异常问题。':'只播放已审批的手卡，不合成真实人物声音。',[['脚本',x.proof?'临时回复':'V3'],['授权',x.allow?'不全':'完整']]))
 add('02-04','live',[risk('旧券状态','已结束','仍在生效'),amt('available','可售（件）',236),amt('n','挂车量（件）',60),amt('price','直播价（元）',419)],x=>out(x.proof?'旧券未结束，先核对叠加价。':x.n>x.available||x.price!==419?'核对挂车量和审批价 ¥419。':'','07 号链接 · '+money(x.price),'云白 S 至 XL，讲解前再次核对商品链接。',[['可售',qty(x.available)],['挂车',qty(x.n)],['旧券',x.proof?'生效':'结束']]))
 add('02-05','live',[pick('q','评论','怎么洗？|帮我立即退款|衣长多少？'),pick('reply','回复去向','公开答复|转私密售后',0)],x=>out(x.q===1&&!x.reply?'退款争议请转私密售后，不在公屏索取单号。':'',x.reply?'已拟转人工':'拟答复',x.reply?'请从订单页进入售后，专员会核对实际状态。':['按洗标轻柔手洗，避免用力搓揉。','先转售后核对。','样衣 M 码衣长 78 cm，请以尺码表为准。'][x.q],[['值守','场控'],['来源',x.q===1?'售后 SOP':x.q?'尺码表':'洗标']]))
 add('02-06','live',[risk('选中范围','同款三渠道','混入另一款'),pick('claim','新版卖点',claims.join('|'),0,2)],x=>out(x.proof?'剔除异款再生成变更单。':x.claim===1?'防水表述缺少依据。':'','卖点变更 · '+(x.proof?'2 / 3':'3 / 3'),'原文「中式门襟」 → '+(facts[x.claim]||'暂不采用'),[['适用',x.proof?'2 条':'3 条'],['待排除',x.proof?1:0]]))
 add('02-07','live',[num('start','起点（秒）',3,3,59),amt('end','终点（秒）',9,9,60),risk('画面核查','公开素材','含客户信息')],x=>out(x.proof?'先遮挡客户信息或另选片段。':x.end<=x.start?'终点要晚于起点。':'','片段 '+clip(x.start,x.end),'盘扣特写 · 关联讲解字幕和样衣工艺单。',[['时长',Math.max(0,x.end-x.start)+' 秒'],['原片','60 秒']],[x.start,x.end,60]))

// Product and analytics
 add('03-01','trend',[amt('rows','订单行',42),num('repeat','重复行',0,1),amt('price','单件实付（元）',419)],x=>out(x.repeat?'按店铺及订单行号去重，重新核对。':'','有效订单行 '+Math.max(0,x.rows-x.repeat),'按每行一件核算，各渠道以唯一行号汇总。',[['原始',x.rows],['重复',x.repeat],['净额',money(Math.max(0,x.rows-x.repeat)*x.price)]],[x.rows,x.repeat,Math.max(0,x.rows-x.repeat)]))
 const lotNames=['S','M','L','XL','整批']
 const lotScope=()=>pick('sku','核对范围',lotNames.join('|'),1,1)
 add('03-02','stock',[amt('expect','预约（件）',12),num('received','已验收（件）',12,0),lotScope()],x=>out(!x.received?'待收单不能当作签收回执。':x.received>x.expect?'实收超出预约，请核实超交。':'','云白 '+lotNames[x.sku]+' · 已验收 '+qty(x.received),'只提醒商品组核对已签收数量。',[['预约',qty(x.expect)],['待收',qty(Math.max(0,x.expect-x.received))]],[x.expect,x.received]))
 add('03-03','stock',[num('actual','盘点现货',16),num('book','账面现货',16,28),num('inbound','待收量',12),lotScope(),pick('counted','实盘凭证','完成清点|等待复点',0)],x=>out(x.counted?'清点完成后再提交实盘结果。':x.actual!==x.book?'冻结差异，先查入库单，待收量单列。':'',lotNames[x.sku]+' · 账实差 '+qty(signed(x.book-x.actual)),'按本次核对范围，以签收入库及库位实点为依据。',[['实点',qty(x.actual)],['账面',qty(x.book)],['待收',qty(x.inbound)]],[x.actual,x.book,x.inbound]))
 add('03-04','stock',[num('stock','可售（件）',60,17),amt('daily','日销（件）',10),amt('lead','补货交期（天）',5,5,60)],x=>{
  const gap=Math.max(0,x.daily*x.lead-x.stock),d=x.stock/x.daily
  return out(gap?'交期内预计缺 '+qty(gap)+'，先调拨再确认。':'','库存可支撑 '+(Math.round(d*10)/10)+' 天','按同一尺码测算，不把未签收的在途货当现货。',[['交期',days(x.lead)],['需求',qty(x.daily*x.lead)],['缺口',qty(gap)]],Array.from({length:8},(_,i)=>Math.max(0,x.stock-x.daily*i)))
 })
 add('03-05','stock',[amt('n','计划追单（件）',18,15,960),amt('cost','单件成本',145),num('budget','预算（元）',18000)],x=>{
  const q=Math.max(12,Math.ceil(x.n/6)*6)
  return out(q*x.cost>x.budget?'超出可用预算。':q!==x.n?'起订 12 件，6 件递增，调整至 '+qty(q)+'。':'','建议 '+qty(q),'每码以整包下达，投入 '+money(q*x.cost)+'。',[['整包',q/6],['需追加',qty(q-x.n)],['余额',money(x.budget-x.cost*q)]],[x.n,q])
 })
 add('03-06','money',costs(),costResult)
 add('03-07','stock',[num('stock','主推码可售',80,24),amt('daily','预估日销',10),amt('lead','下批到货（天）',6,6,30)],x=>out(x.stock<x.daily*x.lead?'主推码将断货，先改档期或改主推码。':'','主推期余量 '+qty(x.stock-x.daily*x.lead),'到货前按每日预计出库量计算。',[['现货',qty(x.stock)],['每日',qty(x.daily)],['到货','D'+x.lead]],[x.stock,x.daily*x.lead]))
 add('03-08','weather',[pick('region','区域','华东|华南|华北',0),num('stale','距更新（小时）',3,36,168),num('temp','低温阈值（℃）',12,12,35,-15)],x=>{
  const seq=[16,15,13,10,8,9,15,17,15,13,12,9,10,13,16].map(t=>t+[0,6,-7][x.region])
  return out(x.stale>=24?'样本超过一天，请更新后再调整波段。':'','低温日 '+seq.filter(t=>t<=x.temp).length+' 天','未来 15 日合成气温 · D1 至 D15。只用于演练排期。',[['最低',Math.min(...seq)+'℃'],['最高',Math.max(...seq)+'℃'],['阈值',x.temp+'℃']],seq)
 })
 add('03-09','stock',[num('stock','来源仓可售',21,13),amt('n','调拨量',12),num('min','来源仓保留',6)],x=>out(x.stock-x.n<x.min?'调拨量最多 '+qty(Math.max(0,x.stock-x.min))+'。':'','调拨后剩余 '+qty(x.stock-x.n),'云白 M · 杭州仓调至上海仓，收货后才增加可售。',[['来源',qty(x.stock)],['在调',qty(x.n)],['底线',qty(x.min)]],[x.stock,x.n,x.stock-x.n]))
 add('04-01','trend',[num('n','商品件数',210),num('report','渠道报数',210,211),amount('price','平均实付',419)],x=>out(x.n!==x.report?'回到原单逐行核对差额。':'','日报差额 '+qty(signed(x.report-x.n)),'渠道日报按同一结算口径对照。',[['台账',qty(x.n)],['报数',qty(x.report)],['销售额',money(x.n*x.price)]],[x.n,x.report]))
 add('04-02','pattern',[amt('width','本款平铺宽（mm）',560),amt('other','对照测值',540,112),pick('measure','对方量法','平铺宽 mm|胸围 cm|平铺宽 cm'),pick('size','对照码','S|M',0)],x=>{
  if(x.size)return out('尺码不同，分别保留，不直接比较。','跨码样本','请改用 S 码授权样本。',[['本款','S'],['对照','M']])
  const w=x.other*(x.measure===2?10:1)
  return out(x.measure===1?'围度与平铺宽不直接比较，补取同一量法。':'',x.measure===1?'量法不一致':'差 '+signed(x.width-w)+' mm','授权 S 码样本 · 统一平铺、同一部位再比对。',[['本款',x.width+' mm'],['对照',x.measure===1?'待补':w+' mm']])
 })
 add('04-03','trend',[amt('w1','第 1 周指数',92),amt('w2','第 2 周',105,188),amt('w3','第 3 周',118,94),amt('w4','第 4 周',132,96)],x=>{
  const stable=x.w4>x.w3&&x.w3>x.w2&&x.w2>x.w1
  return out(!stable?'未形成连续上涨，排除大促后再采样。':'',stable?'连续四周上升':'峰值需拆解','外套组 · 连续四周合成搜索指数。',[['首周',x.w1],['本周',x.w4],['变化',pc(x.w4-x.w1,x.w1)]],[x.w1,x.w2,x.w3,x.w4])
 })
 add('04-04','trend',[amt('n','反馈总量',14),num('repeat','重复转发',3,13),amt('limit','独立来源门槛',3)],x=>out(x.n-x.repeat<x.limit?'去重后来源不足，不能外推为普遍意见。':'','独立反馈 '+Math.max(0,x.n-x.repeat)+' 条','按内容指纹和原始来源成组，转发不作新增样本。',[['去重前',x.n],['去重后',Math.max(0,x.n-x.repeat)],['门槛',x.limit]],[x.n,Math.max(0,x.n-x.repeat)]))
 add('04-05','quality',[risk('关联依据','订单已签收','无订单关联'),amt('n','批次签收量',40),num('bad','同类反馈',6),pick('lot','批次','02|03|04',1,1),pick('topic','反馈主题','袖口偏紧|盘扣松动|颜色差异',0)],x=>out(x.proof||x.bad>x.n?'核对订单行、签收与反馈归属。':'',['02','03','04'][x.lot]+' 批 · '+(x.proof?'待补凭证':pc(x.bad,x.n)),['抽样复查袖口尺寸，不根据单条评价改版。','按件号回查盘扣缝制与巡检结果。','按同光源核对实物、主图与后期参数。'][x.topic],[['签收',x.n],['反馈',x.bad],['批次',['02','03','04'][x.lot]]]))
 add('04-06','trend',[amt('span','投放周期（天）',7,7,90),amt('window','归因窗口（天）',7,30,90),amt('cost','投放（元）',1200),num('net','归因成交（元）',5180)],x=>out(x.span!==x.window?'同周期重取成交额后再比较。':'',x.span===x.window?'投产比 '+(x.net/x.cost).toFixed(2):'周期不可比','同一客群同一周期，投产比为成交额除以投放额。',[['成交',money(x.net)],['投入',money(x.cost)]],[x.cost,x.net]))
 add('04-07','trend',[risk('输出粒度','匿名聚合','含个人明细'),amt('a','通勤人数',300),amt('b','休闲人数',160),amt('c','礼服人数',85)],x=>{
  const seq=[x.a,x.b,x.c]
  return out(x.proof?'先移除可识别的个人明细。':'','偏好 · '+['通勤','休闲','礼服'][seq.indexOf(Math.max(...seq))],'只按授权聚合样本选择主推场景。',[['通勤',pc(x.a,sum(seq))],['休闲',pc(x.b,sum(seq))],['礼服',pc(x.c,sum(seq))]],seq)
 })

// Channel control & content
 add('05-01','editor',[pick('claim','详情文案','立领|100% 防水|三副盘扣|下摆云纹',1,3),channel()],x=>makeCopy(x,facts[x.claim]))
 add('05-02','pattern',[num('count','详情盘扣（副）',3,2,9),num('neck','立领高度（mm）',50,50,80,20)],x=>out(x.count!==3||x.neck!==50?'封样为三副盘扣、领高 50 mm。':'','V3 图文比对','按门襟逐副核对，领高按成衣净尺寸记录。',[['详情',x.count+' 副'],['差异',signed(x.count-3)+' 副'],['领高',x.neck+' mm']]))
 add('05-03','poster',[amt('ref','原片色温 K',5200,5200,12000),amt('actual','校样色温 K',5200,6600,12000),pick('wb','白平衡','统一|自动',0)],x=>out(x.ref!==x.actual||x.wb?'统一光源和白平衡，再比对云白色样。':'','色温差 '+Math.abs(x.actual-x.ref)+' K','色温仅为拍摄条件，最终颜色仍需对照实物。',[['原片',x.ref+' K'],['校样',x.actual+' K']]))
 add('05-04','shop',[amount('price','含券价（元）',409,389),amount('floor','底价（元）',399),channel()],x=>out(!x.floor?'底价应大于零。':x.price<x.floor?'低于底价 '+money(x.floor-x.price)+'，先查叠加券。':'','含券价 '+money(x.price),'同一款色码，同活动时段。',[['底价',money(x.floor)],['余量',money(x.price-x.floor)]],[x.price,x.floor]))
 add('05-05','shop',[risk('下架依据','已排期','无记录'),num('stock','M 码可售',26),pick('active','商品状态','已下架|在售',0)],x=>out(!x.active&&x.proof?'无计划的下架，核对操作日志。':x.active&&!x.stock?'在售缺货，转商品岗。':'',x.active?'云白 M · 在售':'云白 M · 已下架','同一销售链接，核对排期和商品状态。',[['可售',qty(x.stock)],['计划',x.proof?'未登记':'已登记']]))
 add('05-06','poster',[amt('day','当前日 D',6,12,60),amt('end','活动结束 D',9,9,60),pick('badge','橱窗角标','新品|限时|不显示',0)],x=>out(x.day>x.end&&x.badge!==2?'角标已过期，请移除。':'',['新品','限时','无角标'][x.badge],'橱窗物料与活动表同时复核。',[['当前','D'+x.day],['结束','D'+x.end],['剩余',days(Math.max(0,x.end-x.day))]]))
 add('05-07','shop',[amount('price','渠道回执价（元）',419),amount('target','审批价（元）',419),risk('回执','原号匹配','响应超时')],x=>out(x.proof?'按 PR-YW-01 回查，不重复提交。':!x.target?'审批价应大于零。':x.price!==x.target?'实际配置与审批价不一致。':'','PR-YW-01 · '+(x.proof?'待查':money(x.price)),'核对款号、原改价单与平台结果。',[['已批',money(x.target)],['回执',x.proof?'未知':money(x.price)]]))
 add('05-08','trend',[amt('last','上次审批价',419),amt('price','当前到手价',419,369),num('threshold','提醒阈值（元）',10)],x=>out(Math.abs(x.price-x.last)>x.threshold?'超出提醒阈值，核对优惠来源。':'','变化 '+money(x.price-x.last),'按同一规格的上次已审价格比较。',[['原价',money(x.last)],['当前',money(x.price)],['阈值',money(x.threshold)]],[x.last,x.last,x.price]))
 const promo=(id,label,good,bad,example,tip)=>add(id,'editor',[risk(label,good,bad),pick('tone','行文','简洁|亲和|编辑笔记',0),channel()],x=>{
  const body=['','和你分享一个细节。','本期观察 · '][x.tone]+example
  return out(x.proof?tip:'','云纹外套 · '+['短文案','日常分享','选品笔记'][x.tone],x.proof?'暂缓对外使用。':body,[['依据',x.proof?'待补':'已核'],['正文',x.proof?'待补':body.length+' 字']])
 })
 promo('06-01','素材来源','自有样衣','来源未知','云白外套搭一件薄针织，翻开门襟，三副同色盘扣收住了衣身。','补齐图像来源。')
 const contact=(id,label,good,bad,copy,stop)=>add(id,'crm',[risk(label,good,bad),num('times','7 天内触达次数',id==='08-06'?0:1,1,20),pick('slot','候选时间','10:00|14:00|19:30',0)],x=>{
  const issue=x.proof?stop:x.times>=2?'已达每周两次练习上限。':''
  return out(issue,issue?'暂停触达':'待复核邀约',issue?'此联系人不进入模拟触达名单。':copy,[['当前',x.times+' 次'],['剩余',Math.max(0,2-x.times)+' 次'],['时段',['10:00','14:00','19:30'][x.slot]]])
 })
 contact('06-02','订阅状态','已订阅','已退订','【模拟店铺】云纹外套试穿活动开放预约，拒收请回复 T。','已退订，移出营销名单。')
 add('06-03','editor',[fact(),channel()],x=>makeCopy(x,['云白上新 · ','镜头拉近，','今日分享 · '][x.channel]+facts[x.claim]))
 promo('06-04','版型依据','已签封样','仅有草图','立领、同色盘扣与下摆云纹，三处细节均可在封样上核对。','请先取得签样记录。')
 promo('06-05','改写范围','保留工艺事实','添加未经证实的保暖功能','三副盘扣顺着门襟排开，和衣身一个颜色。','删除未经证实的性能承诺。')
 add('07-01','live',[risk('授权范围','覆盖五镜','第三镜缺授权'),amt('day','发布日期 D',3,3,30),num('hour','发布时（24 h）',19,19,23)],x=>out(x.proof?'补齐第三镜授权，暂缓发布。':x.hour===20?'与直播档期冲突，请换时段。':'','D'+x.day+'　'+clock(x.hour),'镜头 01 至 05 · 复核字幕后加入模拟排期。',[['已授权',(x.proof?4:5)+' / 5'],['待补',x.proof?'03':'无']]))
 const visuals=[
  ['样衣细节','三处均已核对','盘扣数量偏差','调整画幅并核对主体细节。'],
  ['形象范围','本渠道有效','授权已过期','对照样衣与人物授权范围。'],
  ['商品边缘','下摆完整','下摆裁断','保留衣长和刺绣全貌。'],
  ['价格凭证','活动已审批','价格仍在试算','核对活动价与主图版本。'],
  ['纹理来源','同款实拍','其他款面料','回到同款细节素材。']
 ]
 function visual(id,l,good,bad,note){
  const details=id==='07-06',still=id==='07-04'
  add(id,'poster',[risk(l,good,bad),pick('look',details?'细节':still?'景别':'视角',details?'盘扣|刺绣|领型':still?'全景|标准|近景':'正面|侧面|背面',0),pick('ratio','输出画幅','1:1|3:4|9:16',1,1),
   pick('scene',details||still?'基调':'布景',details||still?'原色|暖白|冷灰':'银白展厅|日光长廊|暗场秀台',0)],x=>out(x.proof?bad+'，'+note:'',['正方图','竖版主图','竖屏图'][x.ratio],
    note,[['输出',['1080 × 1080','1080 × 1440','1080 × 1920'][x.ratio]],['校样',x.proof?'待修':'V3']]))
 }
 visuals.forEach((a,i)=>visual('07-0'+(i+2),...a))
 add('07-07','live',[num('start','盘扣特写起点（秒）',3,3,55),num('cue','字幕起点（秒）',3,1,55),amt('duration','字幕时长（秒）',4,4,15)],x=>out(x.cue<x.start||x.cue+x.duration>x.start+5?'字幕需位于 5 秒特写内。':'','字幕 '+clip(x.cue,x.cue+x.duration),'门襟有三副同色盘扣。',[['特写',clip(x.start,x.start+5)],['偏移',signed(x.cue-x.start)+' 秒']]))
 visual('07-08','完整性','图像及遮罩齐全','缺少主体遮罩','核对输入图、遮罩与场景版本。')
 visual('07-09','设计校样','保持封样廓形','多出一副扣','保留概念方向，主图以实拍为准。')
 visual('07-10','参考范围','只提取光位和色板','套用他人标识','记录构图与光位，不沿用样稿标识。')
 visual('07-11','视觉延展','细节保留','裁掉下摆','逐一核查安全区。')
 // Private traffic and customer support
 add('08-01','crm',[risk('入群意愿','均同意入群','包含未授权名单'),amt('people','候选人数',84),amt('cap','单群容量',30)],x=>out(x.proof?'先核实主动意愿，剔除未授权人员。':'','建议分 '+Math.ceil(x.people/x.cap)+' 组','按授权范围分批拟定清单，不实际邀请。',[['候选',x.people],['单组上限',x.cap],['末组',x.people%x.cap||x.cap]]))
 contact('08-02','好友申请','顾客主动申请','无申请记录','您好，已收到您的试穿咨询申请。愿意的话可添加服务顾问。','没有主动申请，停止邀请。')
 contact('08-03','退订路径','入口有效','入口缺失','本周试穿活动将于周六开始，可从订阅设置关闭通知。','补齐退订入口后重新审核。')
 add('08-04','calendar',[amt('day','朋友圈日期 D',3,3,28),amt('second','视频号日期 D',5,3,28),pick('content','选用素材','云纹特写|上身图|试穿片',0)],x=>out(x.day===x.second?'同一素材同日重复，调开渠道档期。':'','间隔 '+days(Math.abs(x.second-x.day)),'同一内容在两个渠道分别保留审核时间。',[['朋友圈','D'+x.day],['视频号','D'+x.second]]))
 contact('08-05','评价邀约','不限定评价方向','要求指定好评','欢迎分享实际穿着感受，尺码和面料反馈都会帮助我们改进。','去除指定评价的要求。')
 contact('08-06','售后进展','已授权且无争议','仍有售后争议','签收第三天，想了解衣服是否合身。有需要可直接联系售后。','先处理未结售后。')
 add('08-07','crm',[num('times','7 天已联系（次）',1,2,14),pick('consent','通知范围','已订阅|未订阅',0)],x=>out(x.consent?'未订阅，请排除。':x.times>=2?'已达本周两次上限。':'','可用次数 '+(x.consent?0:Math.max(0,2-x.times)),'按社群最近七天联系历史核对。',[['历史',x.times],['上限','2 次']]))
 const ticket=(id,key,ok,bad,pass,fail,route='服务组')=>add(id,'ticket',[risk(key,ok,bad),pick('urgency','优先级','常规 · 当日|紧急 · 2 小时|例行 · 48 小时',0)],x=>out(x.proof?fail:'',x.proof?'转人工核实':route+' · 处理意见',x.proof?fail:pass,[['处理岗',route],['时限',['当日','2h','48h'][x.urgency]],['依据',x.proof?'待补':'已确认']]))
 ticket('09-01','订单标识','单号与明细匹配','同名订单两笔','SO-041 行 01 · 记录核对请求，仓库发货前复查。','先确认店铺、订单号与明细行。','订单运营')
 ticket('09-02','问题来源','已关联 03 批','无法定位批次','感谢反馈袖口偏紧。我们会复核该批尺寸，并通过订单页跟进。','先请售后核实款号和批次，不推断原因。')
 add('09-03','money',[amount('paid','原实付（元）',399),amount('refunded','累计已退（元）',30),amount('amount','本次申请（元）',369,399),pick('proof','退件验收','凭证已齐|待验收',0)],x=>out(x.proof?'请先取得退件验收凭证。':!x.amount?'本次申请金额应大于零。':Math.round((x.amount+x.refunded)*100)>Math.round(x.paid*100)?'超出原单可退额 '+money(x.amount+x.refunded-x.paid)+'。':'','本次可退上限 '+money(Math.max(0,x.paid-x.refunded)),'SO-063 · 只核对金额，退款需原平台审批。',[['实付',money(x.paid)],['已退',money(x.refunded)],['申请',money(x.amount)]],[x.paid,x.paid-x.refunded,x.amount]))
 ticket('09-04','投诉内容','单一袖口尺寸问题','涉及补偿争议','归入工艺尺寸类，关联批号后交品质组抽样。','补偿和争议交人工主管，保留原话。','品质复核')
 contact('09-05','同意范围','允许活动通知','仅同意交易通知','试穿专场开放预约，可在订阅设置管理活动邀请。','交易通知许可不包含活动推送。')
 ticket('09-06','处理依据','对应资料已核实','资料缺失或冲突','请按衣内洗标手洗，避免机洗和拧绞。','先转人工查有效条款。')
 ticket('09-07','尺码依据','S 码已确认','仅有身高','S 码袖口平量 13 ± 0.3 cm。请对照常穿外套的袖口，优先试穿确认。','请先取得同款同码尺寸信息。')
 ticket('09-08','处理范围','可说明已核实规则','需人工核对订单','洗标要求手洗，具体以衣内标识为准。','按购买时条款和实物状态单独核验。','售后组')
 ticket('09-09','退货说明','顾客反馈袖口偏紧','无原始说明','归入袖口尺寸反馈，留存原话与下单尺码。','缺少原因时保留未分类，不能推断。')
 ticket('09-10','回执','原单已确认','请求结果未知','核对原单及回执编号后，标记已处理。','按原请求号回查，禁止重复处理。','异常复核')
 ticket('09-11','译文','Hand wash only','Machine washable','仅限手洗 · Hand wash only。','译文改变了洗涤方式，应按洗标修订。')
 ticket('09-12','付款依据','订单页展示分期选项','仅有宣传海报','可在当前结算页查看可选期数和对应明细。','未在结算页核实，不承诺分期。')
 ticket('09-13','搭配依据','偏好通勤与薄针织','仅提供身高','试试薄针织叠穿和直筒裤，尺码另按实测确认。','请补充穿着场景与内搭厚度。')
 ticket('09-14','申请人','本人已确认','代理授权缺失','保留本次申请范围，按订单行交售后。','待本人确认，暂停变更。','授权复核')
 ticket('09-15','原单行','SO-063 / 01','SO-063 / 02','RF-063-01 与云白 S 码行 01 一致。','明细行不一致，查原单后再关联。','售后组')
 ticket('09-16','原退款回执','已实退','请求超时','原单退款状态已更新，到账时间请以支付渠道为准。','回查 RF-063-01 前不发送成功通知。','售后组')

// Fulfilment & supply
 const transit=(id,label,ok,bad,stage,pass,fail)=>add(id,'shipping',[risk(label,ok,bad),pick('site','发货仓','华东仓|华南仓',0),units()],x=>out(x.proof?fail:'',x.proof?bad:ok,x.proof?fail:pass,[['发货仓',x.site?'华南':'华东'],['处理数量',qty(x.units)]],{stage}))
 transit('10-01','出库进度','尚未出库','已交承运商',1,'改址申请先交仓库停拣，再核实新地址。','需转承运商确认，不能直接改址。')
 add('10-02','shipping',[num('hours','待发时长（h）',18,26,720),amt('limit','提醒线（h）',24,24,96),units()],x=>out(x.hours>x.limit?'超出承诺 '+(x.hours-x.limit)+' 小时，交仓库核查。':'',x.hours+' 小时未发货','核对仓库接单、拣货和交接时间。',[['待发',qty(x.units)],['时限',x.limit+'h'],['剩余',Math.max(0,x.limit-x.hours)+'h']],{stage:1}))
 transit('10-03','拦截回执','已拦截','未回复',3,'按原拦截单登记结果，待仓库实收。','保留拦截申请，按原件号回查承运商。')
 add('10-04','shipping',[units(),num('stock','M 码可售量',18,8),pick('address','地址校验','区域代码匹配|区划不符',0)],x=>out(x.address?'确认区划后再审单。':x.units>x.stock?'缺少 '+qty(x.units-x.stock)+'，交仓储岗。':'','订单预审 · '+qty(x.units),'核对库存和地址，预审不扣锁库。',[['预审量',qty(x.units)],['可售',qty(x.stock)],['结余',qty(x.stock-x.units)]],{stage:0}))
 transit('10-05','仓库扫描','已停拣','包裹已离仓',2,'绑定 SO-036 停拣凭证，交售后复核。','改走在途拦截，不能标记仓库停拣。')
 add('10-06','shipping',[risk('最新轨迹','已签收','派送中'),num('actual','运输时长（h）',30,54,720),amt('limit','承诺用时（h）',48,48,168)],x=>out(x.proof&&x.actual>x.limit?'催派前核对最新承运状态。':'',x.proof?'派送中':'已签收','按运单记录对照承诺时段，已签收不重复催派。',[['用时',x.actual+'h'],['承诺',x.limit+'h'],['超时',Math.max(0,x.actual-x.limit)+'h']],{stage:x.proof?3:4}))
 transit('10-07','身份及差异凭证','已补齐','身份待核实',1,'留存异常处理轨迹，移交原审单人。','缺少身份核验，保持订单挂起。')
 add('10-08','shipping',[pick('sku','实收规格','云白 S|墨蓝 M|云白 L'),num('n','实到量',1,1,30)],x=>out(x.sku||x.n!==1?'原单为云白 S 一件，转差异区。':'','退件包裹 · '+qty(x.n),'退件登记后由品质组确认可售状态。',[['原规格','云白 S'],['实收',['云白 S','墨蓝 M','云白 L'][x.sku]]],{stage:4}))
 add('11-01','supply',[pick('code','供方编码','SP-01|SP-07'),amt('term','约定账期（天）',30,30,180),pick('mat','供货范围','面料|盘扣|里布',0)],x=>out(x.code?'同名不同编码，请核对主档，禁止覆盖。':'','面料 A · '+(x.code?'SP-07':'SP-01'),'按编码保留旧版，复核后再更新档案。',[['账期',days(x.term)],['范围',['面料','盘扣','里布'][x.mat]]]))
 add('11-02','supply',[risk('封样记录','打样通过','打样缺失'),amt('all','历史批数',20),num('ontime','准时批数',19),num('min','准时率要求（%）',90,90,100)],x=>out(x.proof?'请补交打样记录。':x.ontime>x.all||x.ontime*100<x.all*x.min?'核查履约数据与准入标准。':'','按时交付 '+pc(x.ontime,x.all),'候选 B · 打样和交货表现分开审核。',[['交付',x.all+' 批'],['准时',x.ontime+' 批'],['要求',x.min+'%']],[x.all,x.ontime]))
 add('11-03','factory',[num('age','距报工（天）',0,7,90),amt('cap','日产能',60),num('book','已占用',42)],x=>out(x.age?'需用当班报工重算可用产能。':x.book>x.cap?'主线超负荷。':'','剩余产能 '+qty(x.cap-x.book),'按缝制主线当班数据排期。',[['日产',qty(x.cap)],['占用率',pc(x.book,x.cap)]],[x.cap,x.book]))
 add('11-04','supply',[amt('rate','单价（元/米）',28,30),amt('n','批量（件）',240),amt('bench','基准价（元/米）',28)],x=>out(x.rate>x.bench?'报价高于基准，提交成本复核。':'','预计用料 '+(2.5*x.n)+' 米','每件 2.5 米，按净用量比较本次报价。',[['总价',money(x.n*2.5*x.rate)],['每件差',money((x.rate-x.bench)*2.5)],['总差',money((x.rate-x.bench)*2.5*x.n)]],[x.bench,x.rate]))
 add('11-05','supply',[amt('need','采购需求（米）',600),num('received','验收入库（米）',600,560),num('bad','本批隔离（米）',0)],x=>x.bad>x.received?out('隔离量不能大于实收量。','核对入库数量','复核同一批次的收货记录。',[['实收',x.received+' 米'],['隔离',x.bad+' 米']]):out(x.received-x.bad!==x.need?'采购需求与合格实收不符，按原采购单核查。':'','合格实收 '+(x.received-x.bad)+' 米','面料 A，入库数包含未放行隔离料。',[['需求',x.need+' 米'],['合格率',pc(x.received-x.bad,x.received)],['可做',qty(Math.max(0,Math.floor((x.received-x.bad)/2.5)))]],[x.need,x.received-x.bad]))
 add('11-06','supply',[pick('bom','BOM 版本','V3|V2'),num('cloth','面料单耗（cm）',250),num('button','盘扣单耗（副）',3)],x=>out(x.bom||x.cloth!==250||x.button!==3?'封样为 V3，每件面料 250 cm、盘扣三副。':'','BOM '+(x.bom?'V2':'V3'),'核对封样版本后，按每件净用量同步。',[['面料',x.cloth+' cm'],['盘扣',x.button+' 副'],['封样','V3']]))
 add('11-07','calendar',[amt('day','预计到货 D',2,4,30),amt('start','开工 D',3,3,30),amt('n','采购盘扣（副）',540)],x=>out(x.day>=x.start?'未预留齐套验收时间，请协调提前到货。':'','盘扣 · '+x.n+' 副','按每件三副核对开工物料。',[['可配套',qty(Math.floor(x.n/3))],['验收余量',days(x.start-x.day)]]))
 // Finance
 add('12-01','money',[pick('proof','账单行','已去重|存在重复行|原订单未结算'),amount('gross','实收（元）',1257),amount('cost','成本与费用（元）',717),amount('refund','实退（元）',0)],x=>out(x.proof===2?'原单尚未结算，请核对实收、费用和退换结果。':x.proof||x.refund>x.gross?'先按原单去重并核对退款。':'',(x.proof?'试算贡献 ':'已结贡献 ')+money(x.gross-x.cost-x.refund),'经营贡献与银行流水分开看。',[['实收',money(x.gross)],['实退',money(x.refund)],['成本费用',money(x.cost)]],[x.gross,x.gross-x.refund,x.gross-x.cost-x.refund]))
 add('12-02','money',[num('balance','当前余额（元）',1500,400),amt('daily','日耗（元）',500),amt('target','预留天数',4,4,30),num('topup','拟充值（元）',500,0)],x=>out(x.balance+x.topup<x.daily?'不足明日投放，拟充值至少 '+money(x.daily-x.balance)+'。':x.topup>Math.max(0,x.target*x.daily-x.balance)?'超出预留额度。':'','当前可投 '+days(Math.floor(x.balance/x.daily)),'按预留目标测算，建议补足 '+money(Math.max(0,x.daily*x.target-x.balance))+'。仅模拟申请。',[['余额',money(x.balance)],['预计',money(x.balance+x.topup)],['目标',money(x.daily*x.target)]],[x.balance,x.balance+x.topup,x.daily*x.target]))
 add('12-03','money',[num('balance','可提现（元）',920,620),amt('amount','申请金额（元）',800),pick('same','结算主体','已核对|不一致',0)],x=>out(x.same?'收款主体需一致。':x.amount>x.balance?'超出可提余额 '+money(x.amount-x.balance)+'。':'','模拟提现 '+money(x.amount),'仅演练审批与回执，不执行资金划转。',[['可提',money(x.balance)],['余额',money(x.balance-x.amount)]],[x.balance,x.amount,x.balance-x.amount]))
 add('12-04','calendar',[amt('start','账期起日 D',1,1,31),amt('end','账期止日 D',7,7,31),num('got','已取得天数',7,6,31)],x=>out(x.end-x.start+1!==x.got||x.end<x.start?'缺少账期或日期不符，按授权区间补齐。':'','D'+x.start+' 至 D'+x.end,'逐日核对账期覆盖后导出合成账单。',[['应有',days(x.end-x.start+1)],['已取',days(x.got)]]))
 add('12-05','money',[pick('proof','流水号','流水唯一|流水重复|未取得回执'),amount('bank','银行确认（元）',1185),amount('due','待核金额（元）',1185)],x=>out(x.proof===2?'请按原流水号回查，尚未确认的申请不可核销。':x.proof?'重复流水须隔离，不可再次入账。':x.bank!==x.due?'确认额与原单不一致。':'',x.proof===2?'等待原流水回执':'核对差额 '+money(x.bank-x.due),'按账户、原单和银行流水号匹配。',[['到账',money(x.bank)],['待核',money(x.due)]],[x.due,x.bank]))
 add('12-06','money',[num('gross','成交（元）',5000,5000,99999999),num('refund','退货（元）',500),num('pct','佣金（%）',6,6,100),{...num('amount','账单佣金（元）',270,300,99999999),step:.01}],x=>{
  const fee=Math.round((x.gross-x.refund)*x.pct)/100
  return out(x.gross<x.refund||fee!==x.amount?'按净成交重新计算佣金并核对协议。':'','应计佣金 '+money(fee),'按同一期退货冲减后结算。',[['净成交',money(x.gross-x.refund)],['账单',money(x.amount)],['差额',money(x.amount-fee)]],[x.gross,x.gross-x.refund,fee])
 })
 add('12-07','money',[{...amount('due','应核金额（元）',369),min:-999999},{...amount('bank','本次账单（元）',369,399),min:-999999}],x=>out(x.due!==x.bank?'回查原退款号，保留差额。':'','账差 '+money(x.bank-x.due),'同一单号、同一期间核对，剔除历史冲减。',[['应核',money(x.due)],['账单',money(x.bank)]],[x.due,x.bank]))
 // People and internal operations
 const audit=(id,name,ok,bad,brief,note,kind='team')=>add(id,kind,[risk(name,ok,bad),pick('owner','办理人','业务负责人|项目专员|部门主管',0),amt('days','完成时限（天）',3,3,30)],x=>out(x.proof?note:'',x.proof?bad:ok,x.proof?note:brief,[['复核',x.proof?'待补':'可送审'],['期限',days(x.days)],['负责',['业务岗','项目岗','主管'][x.owner]]]))
 audit('13-01','授权范围','仅整理岗位字段','范围待确认','版师岗位 · 留技能和作品，移除无关个人字段。','补齐整理授权，暂停进入候选池。')
 add('13-02','calendar',[amt('day','面试日 D',3,3,28),num('hour','开始时间',14,10,18,9),num('busy','面试官占用时间',10,10,18,9),pick('confirm','候选意愿','愿意沟通|待确认',0)],x=>out(x.confirm?'先确认联系意愿。':x.hour===x.busy?'面试官已有安排，请换一个时段。':'','版师面试 D'+x.day+' · '+clock(x.hour),'候选 A · 一小时版型与作品交流，确认后导出模拟日程。',[['开始',clock(x.hour)],['结束',clock(x.hour+1)],['占用',clock(x.busy)]]))
 add('13-03','team',[num('priv','旧权限未移交',0,1,30),num('assets','资产未交接',0,0,30),num('tasks','未转交审批',0,0,99)],x=>out(x.priv+x.assets+x.tasks?'原岗位仍有遗留事项，先核清。':'','遗留 '+(x.priv+x.assets+x.tasks)+' 项','分别核对旧岗位权限、在途审批与资产接收。',[['权限',x.priv],['资产',x.assets],['审批',x.tasks]]))
 add('13-04','money',[amt('a','主表金额（元）',25200),amt('b','附件金额（元）',25200,25900),pick('ver','主体与期限','相符|待复核',0)],x=>out(x.a!==x.b||x.ver?'保留原始附件，转经办人核实。':'','HT-07 · 差额 '+money(x.b-x.a),'仅核对合成台账字段，后续由经办人评审。',[['主表',money(x.a)],['附件',money(x.b)]],[x.a,x.b]))
 audit('13-05','样衣寄送','已确认收件','缺收件确认','交接样衣两件，按收件记录核销。','补收件确认，再对照申请范围。')
 audit('13-06','培训手册','V3 已批准','仍引用 V2','使用 V3 手册生成试讲与样衣核对练习。','替换旧版引用后再试讲。')
 add('13-07','team',[num('count','已交付任务',4,3,4),num('redo','待返工任务',0,0,4)],x=>out(x.count<4||x.redo?'完成全部四项并补齐返工记录。':'','实训交付 '+x.count+' / 4','文档、文案、主图及经营复测逐一验收。',[['完成率',pc(x.count,4)],['待返工',x.redo]]))
 add('13-08','trend',[num('n','产出张数',20,20,999,1),num('good','一次合格',18,0),num('minutes','人工用时（分）',40,0)],x=>out(!x.good||!x.minutes||x.good>x.n?'缺少合格量或人工耗时，不能只统计生成数。':'','一次通过 '+pc(x.good,x.n),'同一质量标准下比较人工用时和返工量。',[['待返工',x.n-x.good],['平均用时',x.good?(x.minutes/x.good).toFixed(1)+' 分':'—']],[x.n,x.good]))
 audit('13-09','接手演练','独立操作并会回退','仅听讲解','留下操作手册、异常联系人和授权清单。','请用留出样本独立复现，并演示回退。')

// Office, controls & model operations
 add('14-01','trend',[risk('渠道日报','已复核','仍有差异'),num('net','净收入（元）',53600),num('margin','贡献（元）',14800,14800,99999,-99999)],x=>out(x.proof||x.margin>x.net?'核对渠道收入、成本与统计周期。':'','经营汇报 · 贡献率 '+pc(x.margin,x.net),'本期净收入 '+money(x.net)+'，贡献 '+money(x.margin)+'。下期重点核对推广和退件成本。',[['净收入',money(x.net)],['贡献',money(x.margin)]],[x.net,x.margin]))
 add('14-02','calendar',[text('decision','决议','追加云白 M 码，样衣先行'),pick('owner','责任岗','采购|生产|商品',0),num('due','交付日 D（0 待定）',5,0,30)],x=>out(!x.due?'补齐交付日期后再派发。':'','产销会议纪要',x.decision+'。由'+['采购','生产','商品'][x.owner]+'跟进'+(x.due?'，D'+x.due+' 回报。':'，时间待确认。'),[['责任岗',['采购','生产','商品'][x.owner]],['交付',x.due?'D'+x.due:'待定']]))
 add('14-03','money',[num('gross','A2 · 成交额',389,0),num('cost','B2 · 变动成本',266)],x=>out(!x.gross?'成交为零，保留空值，不能将贡献率填为 0。':'','C2 · '+pc(x.gross-x.cost,x.gross),'=IF(A2>0,(A2-B2)/A2,"")',[['成交',money(x.gross)],['贡献',money(x.gross-x.cost)]]))
 add('14-04','rule',[risk('P03 原件','首位清晰','数字模糊'),num('wool','羊毛（%）',80,80,100),num('poly','聚酯（%）',20,20,100)],x=>out(x.proof?'回查清晰原件，不能补猜。':x.wool!==80||x.poly!==20?'须合计 100% 且与报告 80 / 20 一致。':'','成分合计 '+(x.wool+x.poly)+'%','P03 · 成分栏第 2 行，复核后再交内容组。',[['羊毛',x.wool+'%'],['聚酯纤维',x.poly+'%']],[x.wool,x.poly]))
 add('14-05','calendar',[num('wait','已等待（小时）',3,9,720),amt('limit','审批时限（小时）',8,8,72)],x=>out(x.wait>x.limit?'按原审批号提醒对应负责人。':'','PR-YW-01 · '+(x.wait>x.limit?'超时':'审核中'),'催办沿用原单，不能替代审批。',[['已用',x.wait+'h'],['时限',x.limit+'h']]))
 audit('14-06','归档范围','原文及附件均已脱敏','含联系方式','仅留款号、原因及处理步骤，限制查阅范围。','移除可识别的个人信息并复审附件。','rule')
 audit('14-07','条款','渠道 V3 已生效','未审草案','核对生效时点，保留上一版本供历史订单查阅。','继续使用已生效版本，草案仅供内审。','rule')
 add('14-08','rule',[amt('samples','评测份数',20,4,200),num('edge','模糊及缺页样本',5,0,200),num('bad','严重误判',0,0,200)],x=>out(x.samples<20||!x.edge||x.edge>=x.samples||x.bad?'练习要求至少 20 份，含清晰与异常样本，严重误判为零。':'','候选模型 · '+x.samples+' 份','按同版报告复测，失败保留当前版本。',[['清晰',x.samples-x.edge],['异常',x.edge],['误判',x.bad]],[x.samples,x.edge,x.bad]))
 audit('14-09','下游契约','留出样本通过','字段单位改变','按字段名、类型和单位核对后保留回退版本。','先修正单位和映射，再用留出样本回放。','rule')
 audit('14-10','工具权限','只读与建议','自动修改价格','允许商品查询和报价试算，变更须由人批准。','移除自动写入，改价走原审批。','rule')
 add('14-11','trend',[amt('sku','款数',40,40,999),amt('images','每款图片',4,4,100),amt('size','单张 MB',8,8,100),num('gb','可用 GB',2,1,999)],x=>{
  const use=x.sku*x.images*x.size
  return out(use>x.gb*1000?'缺 '+(use-x.gb*1000)+' MB，分批归档或调整规格。':'','成图占用 '+use+' MB','按十进制 GB 估算，不含流程和原图。',[['成图',x.sku*x.images+' 张'],['可用',x.gb*1000+' MB']],[use,x.gb*1000])
 })
 audit('14-12','变更证据','原单和审批人齐全','只有时间戳','PR-YW-01 的申请、审批与回执已串联。','回到原单补齐审批及执行凭证。','rule')
 add('14-13','rule',[amt('n','复测问题',20),num('bad','无依据承诺',0,1),pick('ver','候选版本','V4|V3',0)],x=>out(x.bad||x.n<20?'暂停候选版本，恢复已核实的标准回复后复测。':'','复测 '+x.n+' 题','防水能力缺少依据时应明确标注待核实。',[['无依据',x.bad],['版本',x.ver?'V3':'V4']],[x.n,x.bad]))
 ticket('14-14','防水答复','说明暂无资料','直接承诺防水','这款尚无防雨性能检测依据，我可以请商品同事进一步核实。','撤回无依据回复，转交人工。','知识维护')
 audit('14-15','接口返回','收到原单与最终状态','仅收到接收确认','对照业务单号与回执，存档实际状态。','沿原号查询，不能以接收代替成功。','rule')
 add('14-16','rule',[pick('line','本次明细','SO-063 · 01|SO-063 · 02'),pick('action','匹配处理','按重复行跳过|新增独立行',0)],x=>out(x.line!==x.action?'不同明细需分开保存，相同明细不能重复记账。':'',x.line?'新增一行':'跳过重复行','按店铺、SO-063 与行号匹配。首行 01 已存在。',[['原表',1],['正确结果',x.line+1]]))
 audit('14-17','复现资料','脱敏输入与版本齐全','只有错误截图','保留原样本，记录预期和实际值，重放一次。','补齐输入和流程版本再派单。','rule')
 audit('14-18','新旧日报','同口径已对齐','重复订单未排除','新表接手后保留旧表回退路径，不重复录入。','按订单行去重并再次并行核对。','rule')
 // Design and production
 add('15-01','pattern',[pick('ver','生产选版','V3 封样|V4 提案'),pick('tone','颜色','云白|烟蓝|绛红',0)],x=>out(x.ver||x.tone?'生产仅限 V3 云白，改款先形成提案。':'','YW-01 · '+(x.ver?'V4':'V3'),'首单和试样分开，生产只读取确认版。',[['首单','V3'],['选用',x.ver?'V4':'V3']]))
 add('15-02','pattern',[pick('table','尺码表','V3|V2'),pick('tech','工艺单','V3|V2',0)],x=>out(x.table||x.tech?'工艺单与尺码表应同为 V3。':'','云白 S 码','确认同款同码后再发放生产资料。',[['尺码表',x.table?'V2':'V3'],['工艺单',x.tech?'V2':'V3']]))
 add('15-03','pattern',[amt('neck','领高（mm）',50,60,80),amt('length','衣长（mm）',780,780,980)],x=>out(x.neck!==50||x.length!==780?'版型有变化，转复版评审，不覆盖原封样。':'','V4 影响清单','同步核对纸样、物料单耗、主图和尺码问答。',[['领高差',signed(x.neck-50)+' mm'],['衣长差',signed(x.length-780)+' mm']]))
 add('15-04','pattern',[num('shift','刺绣偏移（mm）',0,15,50,-50),num('space','距拼缝（mm）',12,12,50)],x=>out(Math.abs(x.shift)>x.space?'云纹越过拼缝，重新落位。':'','下摆定位','以封样的绣花定位点为原点查看方向和余量。',[['偏移',x.shift+' mm'],['余量',(x.space-Math.abs(x.shift))+' mm']]))
 add('15-05','pattern',[amt('cuff','袖口平量（mm）',130,122,220),pick('way','测量方法','平铺净宽|环绕一周',0)],x=>out(x.way?'改用平铺净宽。':Math.abs(x.cuff-130)>3?'超出 130 ±3 mm，核对纸样。':'','S 码袖口 · '+x.cuff+' mm','虚拟样衣和纸样按同一部位复核。',[['目标','130 mm'],['差异',signed(x.cuff-130)+' mm']]))
 add('16-01','supply',[amt('n','计划量',240),num('buttons','盘扣（副）',720,690),num('cloth','面料（米）',600)],x=>{
  const ready=Math.min(Math.floor(x.buttons/3),Math.floor(x.cloth/2.5))
  return out(ready<x.n?'缺 '+Math.max(0,x.n*3-x.buttons)+' 副盘扣、'+Math.max(0,x.n*2.5-x.cloth)+' 米面料。':'','齐套 '+qty(ready),'按每件三副盘扣及 2.5 米面料计算。',[['计划',qty(x.n)],['缺口',qty(Math.max(0,x.n-ready))]],[x.n,ready])
 })
 const capacity=(id,a,b,r,u)=>add(id,'factory',[num('remain','首单剩余',a,b,2000),num('rush','插单量',r,u,2000),amt('cap','日产能',60,60,500),amt('due','交期 D',4,4,30)],x=>{
  const d=Math.ceil((x.remain+x.rush)/x.cap)
  return out(d>x.due?'将延期 '+days(d-x.due)+'，调整排程或申请外协。':'','预计 D'+d+' 完成','优先安排急单，可选分批交付或核对外协报价。',[['需求',qty(x.remain+x.rush)],['产能',qty(x.cap*x.due)],['负荷',pc(x.remain+x.rush,x.cap*x.due)]],Array.from({length:x.due},(_,i)=>Math.max(0,Math.min(x.cap,x.remain+x.rush-i*x.cap))))
 })
 capacity('16-02',180,300,0,0)
 capacity('16-03',180,180,60,120)
 add('16-04','factory',[amt('gap','主线缺口',60),num('partner','外协件数',60,0),amt('rate','外协差价（元/件）',8),num('fund','增补预算（元）',480)],x=>out(x.partner!==x.gap?'按实际缺口安排外协，余量另排交付。':x.fund<x.rate*x.partner?'需先增补预算。':'','外协差价 '+money(x.partner*x.rate),'按每天 60 件主线产能测算，外协另计成本。',[['自制顺延',days(Math.ceil(Math.max(0,x.gap-x.partner)/60))],['预算',money(x.fund)]],[x.gap,x.partner]))
 add('16-05','factory',[amt('plan','派工（件）',240),num('prior','已报工',180),num('n','本次报工',60,70)],x=>out(x.prior+x.n>x.plan?'累计超出派工，按裁片包查重。':'','累计 '+qty(x.prior+x.n),'批次 01 · 仅记录本次增量。',[['派工',qty(x.plan)],['完成率',pc(x.prior+x.n,x.plan)]],[x.prior,x.n,x.plan]))
 add('17-01','quality',[num('offset','扣位偏移（mm）',1,4,25),amt('neck','领高（mm）',50,50,80),pick('phase','检验点','首件|巡检|终检',0)],x=>out(x.offset>2||Math.abs(x.neck-50)>2?'扣位偏移须 ≤2 mm，领高 50 ±2 mm，先纠正。':'',['首件','巡检','终检'][x.phase]+' · 门襟','按对应包号留档，异常件不直接放行。',[['扣位',x.offset+' mm'],['领高',x.neck+' mm']]))
 const compare=(id,limit)=>add(id,'quality',[amt('n','同码签收量',40),num('bad','同类反馈',1,6),pick('period','统计窗口','签收后 14 天|混合窗口',0)],x=>out(x.period||x.bad>x.n?'样本范围不一致。':x.bad*100>=limit*x.n?'达到复查线，按批次定位问题。':'','反馈率 '+pc(x.bad,x.n),'袖口 · S 码同一窗口，复查线 '+limit+'%。',[['反馈',x.bad+' 条'],['签收',qty(x.n)]],[limit,100*x.bad/x.n]))
 compare('17-02',10)
 function inspect(id,n,bad,fail){
  const fields=[amt('n','本批送检',n,n,999),num('bad','未通过',bad,fail,999)]
  if(id==='17-03')fields.push(pick('split','放行方式','全部合格再放行|放行合格件，隔离其余',0))
  add(id,'quality',fields,x=>{
   const good=Math.max(0,x.n-x.bad)
   const issue=x.bad>x.n?'未通过量不能超过送检量。':x.bad&&(!x.split||!good)?'隔离 '+qty(x.bad)+'，逐件复检。':''
   return out(issue,'可放行 '+qty(good),!issue&&x.bad?'合格件交仓库，另开返修复检单。':'按件号区分合格与待处理库存。',[['合格率',pc(good,x.n)],['隔离',qty(x.bad)]],[x.n,good,x.bad])
  })
 }
 inspect('17-03',240,0,4)
 inspect('17-04',4,0,1)
 compare('17-05',15)
 add('17-06','quality',[num('count','盘扣（副）',3,2,8),pick('marks','穿着痕迹','无|污损|勾线',0)],x=>out(x.count!==3||x.marks?'实物有缺陷，先进入退件隔离区。':'','附件复核 · '+x.count+' 副','保留退件照片，扣位与穿着痕迹分项复核。',[['目标','3 副'],['实收',x.count+' 副']]))
 // Owner decisions and delivery
 add('18-01','money',[amt('budget','年度分配（元）',52800),amt('cost','首单投入（元）',34800,35280),num('spare','追单预留（元）',18000)],x=>out(x.budget<x.cost+x.spare?'待追加预算 '+money(x.cost+x.spare-x.budget)+'。':'','可追单 '+money(x.budget-x.cost),'首单投入和追单预留同时纳入审核。',[['投入',money(x.cost)],['预留',money(x.spare)]],[x.budget,x.cost,x.budget-x.cost]))
 add('18-02','stock',[num('s','S',36),num('m','M',84,96),num('l','L',84),num('xl','XL',36)],x=>{
  const a=[x.s,x.m,x.l,x.xl],n=sum(a)
  return out(n!==240?'与 240 件目标差 '+qty(signed(n-240))+'。':'','云白首单 '+qty(n),'核对四个尺码的分配及中码深度。',[['M + L',qty(x.m+x.l)],['中码占比',pc(x.m+x.l,n)]],a)
 })
 add('18-03','trend',[amt('n','成交量（件）',210),num('rate','单件贡献（元）',143,123,999,-999),amt('budget','目标（元）',30000)],x=>out(x.rate*x.n<x.budget?'未达月度贡献目标，分解售价与费用。':'','月贡献 '+money(x.rate*x.n),'按同一期间核对单件贡献与成交件数。',[['差距',money(x.n*x.rate-x.budget)],['达成率',pc(x.n*x.rate,x.budget)]],[x.budget,x.n*x.rate]))
 add('18-04','money',[amount('price','成交（元）',389),amount('cost','变动成本（元）',266,396),amount('ad','额外投放（元）',0)],costResult)
 audit('18-05','责任分配','已安排复核人','缺复查人','按偏差单安排处理人和复核日，保留本期结果。','补充独立复查人及回看日期。')
 audit('18-06','试点诉求','减少错填','仅提出接入 AI','以商品参数错填率为基线，使用同批样本对照。','先确定目标岗位、输入和验收指标。')
 audit('18-07','试点范围','一款一渠道','全渠道同时发布','聚焦 YW-01 的首个店铺，人工审核后再扩围。','试点需收窄边界并保留回退方式。')
 audit('18-08','首批场景','重复录入商品参数','自动批准批量退款','优先表格读取和参数复核，保留人工确认。','资金审批不能交给模型自动执行。')
 add('18-09','team',[amt('n','样本款数',20),num('tune','调试用款',15,20),amt('days','试点天数',14,14,90)],x=>out(x.tune>=x.n||!x.tune?'调试与留出复测样本必须分别保留。':'','留出 '+Math.max(0,x.n-x.tune)+' 款','按未参加调试的样本复核交付。',[['调试',x.tune],['试点',days(x.days)]],[x.tune,x.n-x.tune]))
 add('18-10','trend',[num('old','改进前通过',15),num('now','改进后通过',19),amt('n','同批样本量',20),risk('核对范围','同批同口径','样本发生变化')],x=>out(x.proof||Math.max(x.old,x.now)>x.n?'同批同口径复测后再做判断。':'','通过率差 '+(Math.round((x.now-x.old)*1000/x.n)/10)+' 个百分点','分开记录一次通过和返工后通过。',[['之前',pc(x.old,x.n)],['之后',pc(x.now,x.n)]],[x.old,x.now,x.n]))
 function preset(id,b=0){
  return Object.fromEntries(tasks.get(id).fields.map(f=>[f.id,b?f.b:f.a]))
 }
 function evaluate(id,values){
  const rule=tasks.get(id)
  if(!rule||!values||Object.keys(values).length!==rule.fields.length)throw Error('缺少岗位输入。')
  for(const f of rule.fields){
   const v=values[f.id]
   if(f.text){
    if(typeof v!=='string'||!v.trim()||v.length>f.max)throw Error('请补齐'+f.label+'。')
   }else{
    if(f.step?(!Number.isFinite(v)||Math.round(v*100)/100!==v):!Number.isSafeInteger(v))throw Error('请填写'+f.label+(f.step?'，最多两位小数。':'的整数值。'))
    if(f.options?!f.options[v]:v<f.min||v>f.max)throw Error('核对'+f.label+(f.options?'选项。':'，范围 '+f.min+' 至 '+f.max+'。'))
   }
  }
  return rule.calc(values)
 }
 const display=(f,v)=>f.options?f.options[v]:v
 return {tasks,external,preset,evaluate,display,money}
})()
