// Each leaf can name a shared workbench, SOP or workflow after @.
// Keep the binding explicit: similar words often describe different tools.
const lessonTargets=[
 ['systems',8,null,7,null,6,6,'film'],
 ['planning',8,'profit',10,'note','stock','live',4],
 [null,6,'film','style',6,'detail',null]
]
const lessonGroups=courseColumns.map(([, ...lessons],k)=>lessons.filter(t=>t!=='—').map((t,i)=>{
 const target=lessonTargets[k][i]
 return t+(target==null?'':'@'+target)
}).join('|'))
const diagrams={
 10:['研发协作','从草图到首单，要过几关？',[
 '趋势洞察|评价分析@5|价格带与波段@planning',
 '图案设计|款式设计@style|3D 制版',
 '领型与盘扣@0|袖口公差@trace|规格表 V3@7',
 '物料单耗@cost|加工工价|目标成本',
 '面辅料齐套|物料批号|供应商交期@schedule',
 '需求预测|以销定产|交期反馈@schedule',
 '定价分析@profit|库存管理@stock|补货预警',
 '视觉与卖点@6|上架与投放@swim|退换反馈@trace'
 ]],
 12:['岗位实训','同一件样衣，四组实训。',[
 '',...lessonGroups,
 '经营 · 复核单款贡献与预算差异@cockpit|商品 · 分配尺码和采购预算@planning|生产 · 对比插单与外协方案@schedule|供应链 · 测算分码追单量@stock'
 ],[[0,'一日通识课'],[1,'实训项目']]],
 18:['客服旅程','从试穿咨询，到再次购买。',[
 '服务话术|制作海报|商品介绍@3|试穿示意图@6',
 '个性化推荐|情绪识别与转人工|面料说明@qaFabric|尺码建议@qaSize',
 '优惠试算@10|商品比较@12|方言与外语翻译|付款与分期说明',
 '地址校验@qaAddress|天气预警|签收提醒|洗护建议@qaCare',
 '退货图片核验|投诉分流|退款送审@settle|退换处理@scene26',
 '衣橱搭配建议|专属优惠草稿|关怀时机|授权偏好分析'
 ],[['support','服务管理工具']]],
 20:['试点验收','试点达标，再交给团队。',[
 '访谈经营与业务负责人|盘点岗位任务和交接断点|记录耗时、返工与差错|交付 · 试点清单',
 '按价值与难度排序|确定负责人和验收标准|从只读查询开始配置权限|交付 · 项目计划',
 '启动小范围试用|业务与技术共同排查异常|按周复盘岗位操作|交付 · 改进记录',
 '对比交付时间|核算合格成本@pilot|复核通过率|未达标 · 调整后复测',
 '管理层定目标，中层定责任|撤掉重复录入和旧报表|培训骨干与交接样本@train|交付 · 手册与权限清单'
 ],[[4,'验收方法'],[2,'交接清单']]],
 21:['产销协同','产销会上，这款还要追多少？',[
 '按款色码看销量@stock|核对退货与促销影响|预测日销',
 '可用库存|到货前可售天数|识别断码规格@stock',
 '在途与齐套时间|可用产线与日产能|最早到货日@schedule',
 '采购余额@planning|单件成本@cost|核对单款贡献@profit',
 '按尺码分配|优先覆盖热销规格|生成追单建议@stock',
 '到货前调拨|调整渠道排期|下一轮销量复盘@cockpit'
 ],[['market','市场与品牌依据']]],
 22:['企业架构','企业 AI 如何支持决策？',[
 '岗位责任与激励|人才培养@scene12|协作与试错机制',
 '算力与存储|数据权限|接口与审计|评测与版本回退',
 '企业模型库|工具库|知识库@4|数据平台|AI 开发平台|智能体平台',
 '研发|供应链|营销|视觉|商品|运营|人力|财务|客服|物流',
 '经营目标|转型蓝图|流程重构@handoffs'
 ],[[5,'接入与权限']]],
 24:['自动化全景','十八类工作，如何自动化？',[]],
 25:['渠道运营','从一张主图，到下一次投放。',[
 '短视频分镜与排期@film|小红书笔记草稿@note|平面素材批量生成@6|会员短信草稿|营销文案生成@3|提炼商品卖点',
 '生成直播手卡@live|优化主播话术|数字人直播与人工接管|创建直播商品|辅助回复评论@4|更新商品卖点',
 '平台活动报名|优惠券配置@10|标题搜索词优化@9|广告出价建议|淘客报名|店铺装修与陈列',
 '商品报表更新@8|到仓提醒|库存同步与对账|畅销款库存预警@stock|追单尺码拆分|备货与定价@profit',
 '日报与异常提示@8|授权竞品数据@12|市场趋势|舆情汇总|商品评价分析@5|人群投放效果',
 '宣传用语检查@11|商品描述核对@inspectCopy|主图色差提醒@reviewColor|分销渠道价格巡查@10|异常下架提醒|橱窗标识检查'
 ],[[6,'视觉审核标准']]],
 26:['退款履约','一笔退款，要核对哪些凭证？',[
 '关联售后单与订单行|核对款号和规格|确认申请与授权',
 '查下单日退换条款@2|核对申请金额|判断发货状态',
 '未发货 · 暂停出库@refundNew|在途 · 等待拦截回执@refundTransit|已签收 · 跟踪退件@refundReceived',
 '核对退货单和包裹|检查扣位与穿着痕迹|合格入库或隔离@quality',
 '核对实付与已退金额@settle|复核仓库或未发货凭证|提交授权审批',
 '沿原单查询结果@settle|核对到账与账单|结果不明暂停执行',
 '通知顾客|归类退货原因@5|异常批次追溯@trace'
 ]],
 39:['服务交付','从企业需求，到可用成果。',[
 '', '管理与供应链实训@train|研发、视觉、运营与客服',
 '线上按需咨询|驻场指导与试点验收@pilot',
 '智能体应用|数字人直播|AI 工具评测|工作台搭建@6',
 'AI 与 RPA 工作流@scene24|ComfyUI 视觉流程|智能体与 API 集成'
 ],[[3,'团队与项目']]]
}
const mapResources={
 support:['服务管理工具',['服务质检、知识库维护、服务规划与顾客反馈分析','模拟训练、试题与课件制作、面试辅助','语料分类、案例挖掘、会议记录与创新建议','按数据范围和操作权限选择在线工具、SaaS、智能体、RPA 或 API 集成。'],'scene24','查看自动化任务'],
 market:['市场与品牌依据',['市场洞察　结合搜索趋势、顾客评价和实销，区分季节性需求与促销峰值。','品牌定位　复核目标客群、价格带和视觉表达，再决定款式组合。','商品企划　同步上新波段、调价与渠道计划，结合会员和售后反馈复核下轮备货。'],'planning','查看商品企划']
}
function mapInfo(key){
 const entry=mapResources[key]
 if(!entry){info(+key);return}
 const [name,rows,to,action]=entry
 popup('<div class="mapGuide"><h2>'+name+'</h2>'+rows.map(row=>'<p>'+row+'</p>').join('')+'<button class="cta" data-demo="'+to+'">'+action+' ↗</button></div>')
}
const pagesRoot=$('#mapBody')
for(const [page,[label,title,,refs=[]]] of Object.entries(diagrams)){
 const container=document.createElement('article')
 container.className='scene'
 container.dataset.source=page
 container.id='scene'+page
 container.setAttribute('aria-labelledby','title'+page)
 container.innerHTML=`<div class="mapTop"><div><div class="folio">${label}</div><h2 id="title${page}">${title}</h2></div><div class="mapRefs"></div></div>`
 const film=document.createElement('div')
 film.className='sceneArt';film.setAttribute('aria-hidden','true')
 const frame=({10:1,12:3,20:1,21:2,22:2,25:3,39:2})[page]
 if(frame)paint(film,frame)
 container.append(film)
 const links=container.querySelector('.mapRefs')
 for(const [key,text] of refs){
  const b=document.createElement('button')
  b.textContent=text+' ↗'
  b.onclick=()=>mapInfo(key)
  links.append(b)
 }
 if(page==='24')links.append($('#finder'))
 pagesRoot.append(container)
}
