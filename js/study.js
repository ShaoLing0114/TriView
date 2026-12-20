'use strict';
// 来源索引。标准链接仅在点击后联网，作答流程不请求外部资源。
const standards={
  surf:["131-2006", "表面结构表示法", "E83E2264601B94071763C2D0537B927A"],
  geo:["1182-2018", "几何公差标注", "C87A687A21B36E2F2D3A09BDF03DCA01"],
  sheet:["14689-2008", "图纸幅面和格式", "6C3BD0FCD8FFFE7CEC6404FB0180EA96"],
  proj:["14692-2008", "投影法", "1072044E4F129FBC0423C354C2D6FE51"],
  title:["10609.1-2008", "标题栏", "0F8577CB9AB82D5819048A87920CABAB"],
  seq:["4458.2-2003", "装配图中零、部件序号及其编排方法", "6A25994FA2F4188305AE8AB6DF632347"],
  gear:["4459.2-2003", "齿轮表示法", "DB37A333DC65C632DE6538C6DAD74E44"],
  spring:["4459.4-2003", "弹簧表示法", "3F9A4EB0A1F6C9E483BAC10087F1B4B8"],
  bear:["4459.7-2017", "滚动轴承表示法", "43E31287F183E9E15FEA56C31BFF1B6B"],
  bom:["10609.2-2009", "明细栏", "9CEFF0911E541E55BCBCAFD161583376"],

  line:['4457.4-2002','机械制图　图样画法　图线','5B789BF5B537CF6F89B5D743DA71D883'],
  view:['4458.1-2002','机械制图　图样画法　视图','1B3AE836354647D640A592D775EDB683'],
  dim:['4458.4-2003','机械制图　尺寸注法','08588A5F3FE19F16B9EE8D5D87E064D5'],
  tol:['4458.5-2003','机械制图　尺寸公差与配合注法','B3D186FBD9E19A097724C5BB61AB2C4C'],
  section:['4458.6-2002','机械制图　图样画法　剖视图和断面图','98FC4489987C8309C89CC2816AFFCE9C'],
  thread:['4459.1-1995','机械制图　螺纹及螺纹紧固件表示法','026B5C6659F37FBE052E85E8C4C9D83E'],
  hatch:['17453-2005','技术制图　图样画法　剖面区域的表示法','53CBA855629E05F0ACF4FF2C67184521'],
  simple:['16675.2-2012','技术制图　简化表示法　第 2 部分　尺寸注法','B417261FEA72D7DFA7511F436BCC5344'],
  weld:['324-2008','焊缝符号表示法','708B4123AC470E5A50E60EE89D898A92']
};
const examPool=Q.filter(q=>!q.extra&&!q.lab&&q.c>=1&&q.c<=11);
const drills=examPool.filter(q=>q.solution);
Q.sort((a,b)=>a.id.localeCompare(b.id));
examPool.sort((a,b)=>a.c-b.c||a.ref[0]-b.ref[0]||a.id.localeCompare(b.id));
const questionById=id=>Q.find(q=>q.id===id);
const code=n=>'T'+String(n).padStart(3,'0');
for(const f of corrections)for(const n of f.ids){
  const q=questionById(code(n));
  if(q)(q.fixes??=[]).push(f);
}
function refLink(k,full=false){
  if(!k)return '';
  const [num,title,id]=standards[k];
  return '<a class="std" rel="noreferrer noopener" target="_blank" href="https://openstd.samr.gov.cn/bzgk/std/newGbInfo?hcno='+id+'">GB/T '+num+(full?'　'+title:'')+' ↗</a>';
}
let bookFile='',offset=7,showFixed=false;
function reference(q){
  const [a,b,tag]=q.ref;
  const range=n=>String(a+n)+(a===b?'':'–'+(b+n));
  return (q.extra?'相关原理 · ':'')+tag+'　·　书页 '+range(0)+'　/　PDF '+range(offset);
}
function pdfButton(q){
  if(!bookFile)return '<button class="doc" onclick="sources()">关联本地教材</button>';
  const page=q.ref[0]+offset;
  return '<a class="doc" target="_blank" rel="noopener" href="'+bookFile+'#page='+page+'">打开 PDF 第 '+page+' 页 ↗</a>';
}
function sources(){
  if(busy())return toast('交卷后可查看教材索引');
  popup('教材与国标','<div class="ledger"><p><b>《机械制图》第 7 版</b>　何铭新、钱可强、徐祖茂主编</p>'+
  '<p>教材练习依照原书知识点另编，题图按考查内容重绘，书页取页脚印刷号。拓展题的页码只定位相关原理。图样按第 7 版示例编写。几何公差章节原书依据 GB/T 1182—2008，链接提供 2018 版供对照；版本有差异时请区分教材练习和实际设计。标准链接指向国家标准全文公开系统的信息页。</p>'+
  '<div class="refbox"><b>对照本机教材</b><p>选择 PDF 后，解析和速查卡片会出现原页链接。文件只在本次打开网页期间使用，不会上传。原扫描件的第 1 书页在 PDF 第 8 页。若阅读器不自动跳转，请手动输入显示的页码。</p>'+
  '<input type="file" id="pdfFile" accept=".pdf,application/pdf" onchange="selectBook(this)">'+
  '<div class="docline"><label>PDF 页码偏移　<input id="shift" type="number" value="'+offset+'" min="0" max="100" onchange="setOffset(this)"></label>'+
  (bookFile?'<button onclick="unlinkBook()">解除关联</button>':'')+'</div></div>'+
  '<p><b>相关标准</b>　点击查阅，需联网</p><div class="sourceList">'+Object.keys(standards).map(k=>refLink(k,true)).join('')+'</div>'+
  '<p>局部图只保留考查所需的图线和尺寸。青色辅助线、模型着色、选项序号和红色截切提示均为教学标记。屏幕图不用于量取实物尺寸。</p></div>');
}
function refreshLinks(){
  if(mode===5)workshop();else if(mode===4)findQ();
  else if($('audit')&&qnow())audit4(qnow(),result!==null);
}
function setOffset(input){
  const n=Number(input.value);
  if(Number.isInteger(n)&&n>=0&&n<=100){offset=n;refreshLinks()}else input.value=offset;
}
function selectBook(input){
  const file=input.files[0];if(!file)return;
  if(!/\.pdf$/i.test(file.name))return alert('请选择 PDF 教材。');
  if(bookFile)URL.revokeObjectURL(bookFile);
  bookFile=URL.createObjectURL(new Blob([file],{type:'application/pdf'}));
  closeBox();refreshLinks();toast('已关联本地 PDF，在解析或速查中打开原页');
}
function unlinkBook(){
  if(bookFile)URL.revokeObjectURL(bookFile);
  bookFile='';closeBox();refreshLinks();toast('已解除关联');
}
function explain(){
  popup('分级与练习范围','<p><b>中档题</b>　识别图线、直接读图、单一规则的应用。</p><p><b>拔高题</b>　比较多项条件、处理特殊画法、跨视图推断和综合作图。</p>'+
    '<p><b>教材练习</b>　覆盖第 1～11 章选定知识点。“图样辨错”收集其中可切换订正图的题目，数量不重复计入。题号沿用各版的新增顺序。</p>'+
    '<p><b>拓展练习</b>　推导拓展与异形专练单列，不参加教材组卷。异形题取材料截形或判断虚实线。截形和规定断面画法的区别可比较 T201、T203。</p>');
}
function errBody(f){
  return '<div class="errbody"><b>'+f.type+' · '+f.title+'</b><p><span>旧版</span>'+f.old+'</p><p><span>订正</span>'+f.now+'</p><small>'+f.source+'</small></div>';
}
function log4(){
  if(busy())return toast('交卷后可查看勘误');
  popup('题库勘误记录','<div class="ledger"><p>共 '+corrections.length+' 组。记录本站题干、图形、解析与程序的修订，点击题号可练习对应题目。这些记录不代表出版社对教材的勘误。</p>'+
  corrections.slice().reverse().map(f=>'<section>'+errBody(f)+'<div class="jump">'+f.ids.map(n=>'<button onclick="practice(0,\''+code(n)+'\')">'+code(n)+'</button>').join('')+'</div></section>').join('')+'</div>');
}
function audit4(q,locked){
  if(busy()){$('audit').innerHTML='';return}
  $('audit').innerHTML=locked?
    '<div class="refbox"><b>'+(q.extra?'拓展练习 · 相关知识':'《机械制图》第 7 版 · 第 '+q.c+' 章')+'</b><br>'+reference(q)+'<div class="docline">'+refLink(q.std)+pdfButton(q)+'</div></div>'+
    (q.fixes||[]).map(errBody).join(''):q.fixes?'<div class="preaudit">本题有勘误记录，提交后可查阅修订内容。</div>':'';
  if(q.solution&&!q.lab)refreshPlate();
}
function plateLabel(q){
  if(q.solution)return showFixed?'订正图':q.id==='T298'?'待补线图':'辨错题图';
  return plates.has(q.art)?'制图局部图':'辅助示意';
}
function refreshPlate(){
  const q=qnow();
  if(!q||q.lab||q.art==='model')return;
  const locked=result!==null;
  $('art').innerHTML=diagram(showFixed&&locked&&q.solution?q.solution:q.art);
  $('plateTag').innerHTML=ic('grid')+plateLabel(q);
  $('drawTools').innerHTML=(locked&&q.solution?
    '<button class="'+(!showFixed?'current':'')+'" onclick="swapPlate(false)">原题图</button><button class="'+(showFixed?'current':'')+'" onclick="swapPlate(true)">订正图</button>':
    '<small>'+(q.solution?'题图含待补或待订正内容':plates.has(q.art)?'局部表达 · 不按屏幕量取尺寸':'示意图 · 以题设为准')+'</small>')+
    '<button onclick="enlargePlate()">放大图纸</button>';
}
function swapPlate(v){showFixed=v;refreshPlate()}
function enlargePlate(){
  const q=qnow();
  const compare=q.solution&&result!==null;
  const panel=(k,name)=>'<div class="sheetView"><small>'+name+'</small>'+diagram(k)+'</div>';
  popup(q.id+' · '+q.topic,'<div class="large '+(compare?'comparison':'')+'">'+panel(q.art,compare?'原题图':'题图')+(compare?panel(q.solution,'订正图'):'')+'</div>');
}
const topics51=[["表面结构与测量", [[321, 344], [496, 500], [515, 515]]], ["几何公差与基准", [[345, 362], [514, 514]]], ["齿轮与啮合", [[374, 382], [477, 486], [516, 516]]], ["键销、轴承与弹簧", [[383, 400], [492, 495]]], ["螺纹紧固件", [[401, 409], [487, 491]]], ["零件工艺与综合识读", [[363, 373], [410, 413], [470, 471], [501, 505]]], ["装配读图与拆画", [[414, 434], [517, 520]]], ["图幅、图框与工具", [[435, 444], [506, 509]]], ["第一角与第三角", [[445, 453]]], ["AutoCAD 上机", [[454, 469]]], ["尺规作图与圆弧连接", [[472, 476], [510, 513]]]];
const focusNames={},focusSets={};
topics51.forEach(([name,ranges],i)=>{
  focusNames[15+i]=name;
  focusSets[15+i]=Q.filter(q=>ranges.some(([lo,hi])=>+q.id.slice(1)>=lo&&+q.id.slice(1)<=hi));
});
function topicsPicker(){
 popup('新增专题 · 200 题','<div class="chapters">'+topics51.map(([name],i)=>{
 const set=scope(15+i);return '<button onclick="switchScope('+(15+i)+')">'+name+'<small>'+set.filter(q=>q.id in db.rec).length+' / '+set.length+'</small></button>'
 }).join('')+'<button onclick="closeBox();go(5)">作图工坊 <small>分步自评</small></button></div><p>计数为已练 / 总数。块参照与中心孔为拓展，不进教材卷。</p>');
}
function scope(n){
  if(focusSets[n])return focusSets[n];
  return n===0?examPool:n===14?drills:Q.filter(q=>q.c===n);
}
function practice(n=0,id=null){
  if(busy())return;
  const target=questionById(id);
  if(target?.lab)return labStart(1,id);
  if(target&&!scope(n).includes(target))n=target.c;
  if(n===13)return labStart(1,id);
  if(!scope(n).length)n=0;
  if((target&&target.lv!==level)||!scope(n).some(q=>q.lv===level))level=0;
  cat=db.cat=n;lab=0;mode=0;review=false;stamp=0;nav();
  deck=scope(n).filter(q=>!level||q.lv===level);
  openQ(Math.max(0,deck.findIndex(q=>q.id===id)));
}
function switchScope(n){if(lab)level=0;practice(n)}
function chips(){
  const sel=(active)=>active?'on':'';
  const chapter=cat>=1&&cat<=11;
  return '<div class="chips">'+
    '<button class="focusbtn '+sel(cat>=15)+'" onclick="topicsPicker()">新增专题 <span>200</span> ▾</button>'+
    '<button class="'+sel(cat===0)+'" onclick="switchScope(0)">教材全章 <span>'+examPool.length+'</span></button>'+
    '<button class="'+sel(chapter)+'" onclick="chapterPicker()">'+(chapter?'第 '+cat+' 章 · '+cats[cat]:'按章选题')+' ▾</button>'+
    '<button class="'+sel(cat===14)+'" onclick="switchScope(14)">图样辨错 <span>'+drills.length+'</span></button>'+
    '<button class="'+sel(cat===12)+'" onclick="switchScope(12)">推导拓展 <span>'+scope(12).length+'</span></button>'+
    '<button class="hot '+sel(!!lab)+'" onclick="labStart(1)">异形专练 <span>'+scope(13).length+'</span></button></div>';
}
function chapterPicker(){
  popup('按章选题','<div class="chapters">'+cats.slice(1,12).map((t,i)=>{
    const n=i+1,p=scope(n),done=p.filter(q=>q.id in db.rec).length;
    return '<button onclick="switchScope('+n+')"><span><small>'+String(n).padStart(2,'0')+'</small>　'+t+'</span><small>'+done+' / '+p.length+'</small></button>';
  }).join('')+'</div><p class="muted">右侧数字表示已练题数与本章总数。</p>');
}
function changeLevel(i){level=i;practice(cat)}
function levelbar(){
  return '<div class="levels">'+levels.map((x,i)=>{
    const count=scope(cat).filter(q=>!i||q.lv===i).length;
    return '<button class="'+(i===level?'current':'')+'" '+(!count?'disabled':'')+' onclick="changeLevel('+i+')">'+x+' · '+count+'</button>';
  }).join('')+'<button onclick="explain()">分级说明</button></div>';
}
function headline(){
  if(focusNames[cat])return focusNames[cat];
  return cat===13?'异形专练':cat===12?'推导拓展':cat===14?'图样辨错':cat?'第 '+cat+' 章 · '+cats[cat]:'教材精练';
}
function subtitle(){
  if(focusNames[cat])return '新增专题　·　'+scope(cat).length+' 题　·　'+scope(cat).filter(q=>q.lv===2).length+' 道拔高题';
  return cat===13?'18 个三维零件 · 单独训练几何截形与可见性':cat===12?'自编计算与空间推理 · 不计入教材组卷':cat===14?'找出图线与标注问题 · 提交后可并排对照':'《机械制图》第 7 版　·　11 章　·　'+examPool.length+' 道教材练习';
}
function newPaper(kind){
  if(kind===3)return shuffle(objects.map((_,i)=>i)).slice(0,10).map((m,i)=>Q.find(q=>q.mid===m&&q.lab===1+i%4));
  // 尽量覆盖不同章节，避免同一组 3D 轮廓题在一份卷中反复出现。
  const chapters=shuffle([...new Set(examPool.map(q=>q.c))]).slice(0,10);
  const diff=shuffle([1,1,1,1,1,2,2,2,2,2]);
  const out=[];
  for(const [i,c] of chapters.entries()){
    const lv=kind||diff[i];
    const pool=examPool.filter(q=>q.lv===lv&&!out.includes(q));
    const match=pool.filter(q=>q.c===c);
    out.push(shuffle(match.length?match:pool)[0]);
  }
  return shuffle(out);
}
function notes(){
  $('app').innerHTML='<div class="row intro"><h1>知识速查</h1><button onclick="sources()">教材与国标</button></div><input id="search" type="search" placeholder="搜题号、知识点、书页或勘误，例如 T201、螺纹、书页 238" oninput="findQ()"><div class="flash" id="results"></div>';
  findQ();
}
function findQ(){
  const term=$('search').value.trim().toLowerCase(),seen=new Set();
  $('results').innerHTML=Q.map(q=>{
    const key=q.c+q.topic+q.lv;
    const fields=[q.topic,q.id,q.title,q.opts.join(' '),q.why,reference(q),q.fixes?'勘误':'',cats[q.c],levels[q.lv],q.std?'GB/T '+standards[q.std][0]:'',q.solution?'辨错':''];
    if(!fields.join(' ').toLowerCase().includes(term)||!term&&seen.has(key))return '';
    seen.add(key);
    return '<section class="box"><span class="tag">'+cats[q.c]+' · '+levels[q.lv]+' · '+q.id+'</span><h3>'+q.topic+'</h3><p>'+q.title+'</p><p>'+q.why+'</p><p class="refbox">'+reference(q)+'</p>'+(q.fixes||[]).map(errBody).join('')+'<div class="docline"><button class="flat" onclick="practice('+q.c+',\''+q.id+'\')">去练习 '+ic('right')+'</button>'+pdfButton(q)+'</div></section>';
  }).join('')||'<p>没有找到，试试其他关键词。</p>';
}
