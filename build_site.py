from pathlib import Path
import json, re, html, base64
def read(name):return Path(name).read_text(encoding='utf-8-sig')
md=read('曼加塔公司简介.md')
def table(title):
 rows=re.search(r'(?:^\|.*\n)+',md[md.index(title):],re.M)[0].strip().splitlines()
 return [[v.strip() for v in row.strip('|').split('|')] for row in rows[2:]]
def fmt(s):
 s=re.sub(r'\*\*(.*?)\*\*',r'<b>\1</b>',html.escape(s))
 return re.sub(r'\[(.*?)\]\((.*?)\)',r'<a href="\2" target="_blank" rel="noopener">\1</a>',s)
def library(title,start,end):
 raw=md[md.index(start):md.index(end) if end else None].strip()
 out='<details><summary>'+title+'</summary>'
 for para in raw.split('\n\n'):
  if para.startswith('|'):
   rows=[[fmt(v.strip()) for v in line.strip('|').split('|')] for line in para.splitlines()]
   out+='<table><thead><tr>'+''.join('<th>'+x+'</th>' for x in rows[0])+'</tr></thead><tbody>'
   for row in rows[2:]:
    out+='<tr>'+''.join(f'<td data-label="{h}">{x}</td>' for h,x in zip(rows[0],row))+'</tr>'
   out+='</tbody></table>'
  elif para.startswith('#'):out+='<h3>'+fmt(para.lstrip('# '))+'</h3>'
  elif para!='---':out+='<p>'+fmt(para).replace('\n','<br>')+'</p>'
 return out+'</details>'
course_rows=table('### 23 门岗位进阶课')
columns=[[h]+[row[i+1] for row in course_rows] for i,h in enumerate(['工具 · 一线办公人员','运营 · 商品、运营与客服','设计 · 视觉与短视频'])]
data='const courseColumns='+json.dumps(columns,ensure_ascii=False)+'\n'
for key,t in [('workflows','### 六个工作流'),('tasks','### AI 工作台'),('departments','### 按部门')]:
 rows=table(t)
 assert len(rows)==dict(tasks=5,workflows=6,departments=18)[key]
 data+='const '+key+'='+json.dumps(rows,ensure_ascii=False)+'\n'
data+="document.querySelector('#department').value='店铺运营'\n"
Path('practice-data.js').write_text(data,encoding='utf8')
courses='<div class="library">'+library('一日通识课','### 一日通识课','### 23 门岗位进阶课')+library('三项实训 · 改款、视觉制作与客服','### 实训一','## 附录 B')+'</div>'
more='<div class="library light">'+library('一款外套的跨部门交接清单','| 环节 | 团队','## 二、')+library('合作交付物、团队与项目记录','| 企业需求','## 三、')+library('试点验收 · 成本、速度和质量','**先选一项任务','## 四、')+library('系统接入、权限和执行回查','以下是建议的实施架构','## 五、')+library('商品图、详情页与短视频审核','### 商品图怎样','## 附录 A')+library('技术选型参考','以下为 2026',None)+'</div>'
demo=read('demo.html').replace('id="resources"></div>', 'id="resources">'+courses+more+'</div>')
s=read('layout.html').replace('<!--swim-->',read('swim.html')).replace('<!--demo-->',demo)
Path('index.html').write_text(s,encoding='utf8')
s=re.sub(r'<link rel="stylesheet" href="(.*?)">',lambda m:'<style>'+read(m[1])+'</style>',s)
s=re.sub(r'<script src="(.*?)"></script>',lambda m:'<script>'+read(m[1])+'</script>',s)
# Embed each photograph once. Share its URI between CSS and the local preview canvas.
assets=['scenes','factory','studio','stage','sheet','model','rooms']
# Pages serves only the browser entry and its lossless pictures. Keep the
# source material, test suite, and standalone download outside its web root.
site=Path('docs')
site.mkdir(exist_ok=True)
web=s.replace('<title>','<link rel="preload" as="image" href="factory.webp" fetchpriority="high">\n<title>',1)
pictures={}
for name in assets:
 f=name+'.png'
 image=site/(name+'.webp')
 web=web.replace(f,image.name)
 uri='data:image/webp;base64,'+base64.b64encode(image.read_bytes()).decode()

 pictures[name]=uri
 s=s.replace('src="'+f+'"','data-picture="'+name+'"')
 # Replace URLs before parsing so the offline file never requests sibling PNGs.
 s=s.replace('url('+f+')','var(--photo-'+name+')')
s=s.replace("['factory.png',1,2,'studio.png',3]","[picture('factory'),1,2,picture('studio'),3]")
(site/'index.html').write_text(web,encoding='utf8')
(site/'.nojekyll').touch()
loader='''<script>
const imageData=PICTURES
function picture(name){return imageData[name]}
// Multi-megabyte images exceed CSS variable limits. Resolve the placeholders here.
for(const sheet of document.querySelectorAll('style')){
 sheet.textContent=sheet.textContent.replace(/var\\(--photo-([a-z]+)\\)/g,(_,name)=>'url('+picture(name)+')')
}
document.querySelectorAll('[data-picture]').forEach(img=>img.src=picture(img.dataset.picture))
</script>'''
loader=loader.replace('PICTURES',json.dumps(pictures))
s=s.replace('<script>const $=',loader+'<script>const $=')
assert loader in s
Path('曼加塔-经营版.html').write_text(s,encoding='utf8')
