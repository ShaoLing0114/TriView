"""Generate the TriView 6 workflow and appendices from the verified local UI."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from PIL import Image
from pypdf import PdfReader, PdfWriter
import os
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'dist'
REPORT=ROOT/'reports'
doc=OUT/'TriView_6.0_流程图与附录.pdf'
for font,file in [('Y','msyh.ttc'),('B','msyhbd.ttc')]:
    pdfmetrics.registerFont(TTFont(font,os.path.join(os.environ.get('WINDIR','C:/Windows'),'Fonts',file)))
W,H=595,842
c=canvas.Canvas(str(doc),pagesize=(W,H))
c.setTitle('三视界 TriView 6.0 | 功能流程图与附录')
ink='#142F45';teal='#00786F';mint='#DFF4EE';muted='#466176';blue='#285DA5';paper='#F1F6F8';line='#CADAE3';orange='#AB500F';cream='#FFF0DB';white='#FFFFFF'
def rect(x,y,w,h,col,rad=8):
    c.setFillColor(HexColor(col));c.roundRect(x,H-y-h,w,h,rad,stroke=0,fill=1)
def text(x,y,s,sz=11,col=ink,b=False,align='left'):
    c.setFont('B' if b else 'Y',sz);c.setFillColor(HexColor(col))
    getattr(c,{'left':'drawString','mid':'drawCentredString','right':'drawRightString'}[align])(x,H-y,s)
def lines(x,y,s,width=510,sz=11,leading=19,col=muted):
    t=''
    for a in s:
        if pdfmetrics.stringWidth(t+a,'Y',sz)>width and a not in '。，：）”！、':
            text(x,y,t,sz,col);t='';y+=leading
        t+=a
    if t:text(x,y,t,sz,col)
    return y+leading
def rule(x,y,X,Y,col=line,weight=1):
    c.setStrokeColor(HexColor(col));c.setLineWidth(weight);c.line(x,H-y,X,H-Y)
def arrow(x,y,Y):
    rule(x,y,x,Y-2,teal,1.3)
    for d in (-3,3):rule(x+d,Y-6,x,Y-2,teal,1.3)
def page(n,tag,title,desc):
    c.bookmarkPage(str(n));c.addOutlineEntry(title,str(n))
    rect(38,29,17,17,teal,4);text(46.5,42,'T',12,white,True,'mid')
    text(63,42,'三视界   /   TriView 6.0',11,ink,True)
    text(557,42,tag,10,teal,True,'right')
    rule(38,60,557,60);text(38,103,title,25,ink,True)
    text(38,130,desc,10.6,muted)
    rule(38,792,557,792);text(38,814,'TRIVIEW   /   空间几何与工程制图',9,muted)
    text(557,814,f'{n:02d}    /    06',9,teal,True,'right')
def node(x,y,w,h,t,sub='',bg=mint,col=teal):
    rect(x,y,w,h,bg)
    text(x+w/2,y+h/2+(4 if not sub else -4),t,12,col,True,'mid')
    if sub:text(x+w/2,y+h/2+14,sub,9,muted if bg!=ink else white,False,'mid')
def section(y,t):
    rect(38,y-11,4,14,teal,1);text(50,y,t,13,ink,True)
def note(y,title,s,h=67):
    rect(38,y,519,h,mint);text(51,y+20,title,11,teal,True)
    lines(51,y+39,s,489,10,16,ink)
def shot(k,y,h,bounds):
    im=Image.open(REPORT/('v6-'+k+'.png')).convert('RGB').crop(bounds)
    w=min(517,h*im.width/im.height);height=w*im.height/im.width
    rect(37,y-2,521,height+4,line,3)
    c.drawImage(ImageReader(im),(W-w)/2,H-y-height,width=w,height=height)
def rows(y,items,h=47):
    for i,(a,b) in enumerate(items):
        if i%2==0:rect(38,y,519,h,paper,3)
        text(49,y+18,a,10.6,teal,True);lines(163,y+18,b,380,10.2,16)
        y+=h
page(1,'功能流程图   /   01','从选择学段到完成一次学习','双击 TriView_v6_0.html 打开首页。学段调整推荐和讲解方式，三视图始终可用。')
node(164,155,267,47,'打开首页','首页右侧可旋转、切换模型',ink,white)
arrow(297,202,225)
node(114,225,366,49,'01   选择学段','小学   /   初中   /   高中   /   大学')
arrow(297,274,298);node(165,298,265,38,'02   选择任务')
rule(297,336,297,351,teal)
for i,(t,sub,tools) in enumerate([
 ('实验','动手操作',['自由搭建','组合体反推','展开与截面','方块实验 / 零件库']),
 ('刷题','检验理解',['专项练习','模拟测验','错题 / 收藏','挑战 / 方块反推']),
 ('学习','查阅与绘制',['知识速查','作图工坊','AI 助教','机械零件库']),
 ('作品','接着上次做',['打开模型','保存副本','导入 JSON','继续编辑'])]):
    x=38+132*i;u=x+61.5
    if i<3:rule(u,351,u+132,351,teal)
    arrow(u,351,372);node(x,372,123,53,t,sub,ink,white)
    rect(x,432,123,127,paper)
    for j,k in enumerate(tools):text(u,455+28*j,k,10,ink,False,'mid')
    arrow(u,559,583)
    node(x,583,123,39,['观察投影','核对答案','复习知识','整理作品'][i])
section(659,'快捷入口')
lines(38,683,'顶部“三视图”和首页“直接进入搭建台”都能跳过学段选择。旧题号链接仍直达对应题目。首页的“实验”和顶部“空间实验室”都能进入原有方块、展开、截面等工具。')
note(720,'如何阅读附录','A 功能清单与入口　　B 建模和投影原理　　C 组合体反推流程　　D 快捷键与练习　　E 测试与边界',60)
c.showPage()
page(2,'附录 A   /   功能清单','找到适合你的入口','主导航保留首页、三视图、空间实验室、学习、练习和 AI 助教。')
shot('home',154,255,(95,88,1348,679))
section(432,'各入口可以做什么')
rows(449,[
('首页 / 学段','选择小学、初中、高中或大学后，再选实验、刷题、学习或作品。已选学段可快速继续。'),
('三视图 / 自由搭建','拖入或点放积木，调整尺寸、位置和轴向。观察立体与三个方向的可见轮廓、虚线及相交边界。'),
('三视图 / 组合体反推','绘制三张网格、提取当前模型，或加载内置机械件。切换候选，载入后编辑或自主搭建。'),
('三视图 / 分件参数','沿用旧版独立工作区。已知部件位置和尺寸时，可按单件的三向轮廓筛选形体及轴向，也可放宽某一面的条件。'),
('空间实验室','方块自由搭建、方块反推、展开折叠、截面探索、限时挑战。实验室有独立的保存与恢复功能。'),
('学习与练习','题库以机械制图为主，包含 520 题。可检索题号、按零件练习、画图和复盘。AI 助教需自行配置服务。'),
('作品库','最多保存 30 个作品副本。模型 JSON 和练习记录分别备份，换浏览器或移动网页前请分别导出。')],46)
c.showPage()
page(3,'附录 B   /   建模与投影','从积木到带孔零件','示例选用法兰盘。观察中心通孔、四个安装孔和上方圆柱的投影。')
shot('flange',153,286,(65,207,1360,892))
section(463,'几何与显示规则')
rows(478,[
('基本形体','长方体、圆柱、圆锥、圆台、四棱锥、三棱柱、三棱锥、六棱柱、球。等边长的长方体就是正方体。'),
('尺寸与坐标','X 向右，Y 向后，Z 向上。位置取外包框左前下角。圆底直径联动，球的三个尺寸相同，圆台顶径为底径的一半。'),
('挖孔','把实体与孔件分别合并，再从实体中扣除所有孔件。沿观察射线比较网格前后深度，可显示通孔和盲孔。'),
('三面对应','主视与俯视长对正，主视与左视高平齐，俯视与左视宽相等。左视图横向从后到前，俯视图上方为后。'),
('线型','深色为可见边，虚线提示遮挡，橙色标示相接或相交处。合并接缝用于抑制共面分界，曲面和交线均为显示近似。')],46)
note(720,'搭建提示','部件列表可以选中被遮挡的零件。挖孔件仍可移动、改尺寸或恢复成实体。孔件超出实体的部分不会单独显示。',60)
c.showPage()
page(4,'附录 C   /   组合体反推','三张轮廓如何变成候选模型','本页描述实际求解路径。输入为 16 × 16 的三张占用网格，算法不读取原模型的部件列表。')
for i,(t,s) in enumerate([('手动涂格','实体填满，通孔留白'),('提取当前模型','按格心判断实体占用'),('示例与机械零件','从库网格采样')]):
    node(38+i*176,158,167,51,t,s)
    rule(121+i*176,209,121+i*176,224,teal)
rule(121,224,473,224,teal);arrow(297,224,244)
node(127,244,340,49,'统一主、左、俯三个方向','取三面射线都允许的格点，构造最大可行体',ink,white)
arrow(297,293,316)
node(38,316,519,45,'重新投影能否覆盖每个输入格？')
arrow(152,361,389);arrow(404,361,389)
node(38,389,215,53,'不能 · 标红冲突格','补齐缺失轮廓或擦除多余格',cream,orange)
node(266,389,291,53,'可以 · 搜索候选','识别封闭留白，尝试圆孔或方孔')
arrow(411,442,465)
node(266,465,291,56,'分层拟合 / 轮廓分件 / 库匹配','补充长方体分解和稀疏解',paper,ink)
arrow(411,521,544)
node(266,544,291,55,'逐一核对全部 768 格','仅展示三面一致且不超过 64 件的方案',ink,white)
arrow(411,599,623)
node(266,623,291,52,'切换候选 → 载入搭建台','继续调整，或清空后自行搭建再核对')
rect(38,465,215,210,paper)
text(52,491,'为什么会有多解？',12,teal,True)
lines(52,516,'例如双柱支座的底板覆盖了两根立柱的俯视轮廓。圆柱换成等宽的方柱，三面占用格仍可能相同。',186,10.5,18)
lines(52,607,'候选是可行解释。数量受搜索上限、分件方式与采样精度影响，不能据此证明唯一。',186,10.5,18)
note(700,'两种提示要区分','红格表示该格无法同时满足另外两面。若提示“未找到 64 件内的分解方案”，说明可行空间存在，但本次搜索没有生成可编辑候选。',72)
c.showPage()
page(5,'附录 D   /   实操与快捷键','用开口轴承座练习反推','在“三视图 → 组合体反推 → 机械零件库”选择开口轴承座。')
shot('cad',151,276,(64,133,1360,816))
section(448,'试一遍')
rows(463,[
('01   对照原图','打开“原图对照”，对比完整矢量线图与三张网格。注意曲面轮廓、凹槽和内部结构在采样后的变化。'),
('02   查看候选','拖动立体查看背面。分别切换库采样、网格分件和稀疏解，观察相同投影下部件数量与内部填充的差别。'),
('03   自己还原','选“清空模型，自己搭建”，参考反推页面的轮廓搭建。蓝格待补、橙格多出、绿格一致，随搭建自动更新。')],47)
section(631,'常用操作')
rows(647,[
('放置 / 移动','选积木后点底板或已有表面。移动模式可水平拖动，改底 Z 调整高度。'),
('旋转 / 缩放','拖动空白处旋转，滚轮或加减按钮缩放。选择部件后可切换可用轴向。'),
('编辑快捷键','Esc 退出添加，Delete 删除，Ctrl+D 复制，Ctrl+Z 撤销，Ctrl+Y 重做。')],43)
c.showPage()
page(6,'附录 E   /   验证记录','测试结果与使用边界','验证对象为本地构建的 TriView 6.0 HTML。浏览器检查使用断网的 Chrome 临时配置。')
for i,(n,t) in enumerate([('520','原有题目'),('18','CAD 零件'),('30','组合测试输入'),('196','重新投影通过的分件')]):
    x=38+131*i;rect(x,157,125,74,mint);text(x+62,190,n,21,teal,True,'mid');text(x+62,215,t,9,ink,False,'mid')
section(268,'验证范围')
rows(286,[
('源码与离线版','检查脚本一致性和题库逻辑。已有空间实验室、方块反推、分件参数及 AI 逻辑测试分别执行。'),
('组合测试','9 个示例、18 个 CAD 采样和 3 个自定义组合。共核对 196 个分件方案，逐格检查三视图。不同方案可能有相同外形。'),
('几何回归','平移后的通孔座与双柱支座、自定义柱锥塔、空输入和冲突格。另核对通孔、盲孔、不可见线与交叉圆柱交线开关。'),
('浏览器操作','验证首页与四学段入口、点面叠放、反推载入、机械件原图、冲突提示和练习入口。检查 390 像素视口下的页面宽度。')],49)
section(517,'适用范围')
rows(534,[
('采样精度','16 × 16 × 16 整数格，最多 64 件。小孔、尖顶和薄壁可能丢失。机械件识别限于内置库轮廓比对及形体拟合。'),
('工程制图','可见边和虚线采用网格深度近似，接触高亮不输出解析相贯线。结果用于教学，不能作为加工图或精密 CAD 实体。'),
('输入与计算','支持网格绘制、模型和库样例。暂不解析照片、扫描图、DWG 或 STEP。未用隐藏线和尺寸标注反推内部结构。'),
('数据保存','模型与学习记录仅保存在当前浏览器。模型导出只含当前作品，不包含其他作品、题库进度或反推历史。')],48)
note(739,'离线说明','首页、搭建、反推和题库可离线使用。AI 服务需要单独配置，验收未调用外部模型。',45)
c.showPage();c.save()
reader=PdfReader(doc)
assert len(reader.pages)==6
for i,p in enumerate(reader.pages):
    assert '三视界' in p.extract_text()
for ids,label in [([0,3],'功能流程图'),([1,2,3,4,5],'附录')]:
    writer=PdfWriter()
    for i in ids:writer.add_page(reader.pages[i])
    with (OUT/f'TriView_6.0_{label}.pdf').open('wb') as f:writer.write(f)
print(doc,doc.stat().st_size)
