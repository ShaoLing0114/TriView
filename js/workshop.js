'use strict';
// 作图工坊：在固定坐标系上叠加学生笔迹和分步解答。参考图不用于自动判分。
const boards=(()=>{
 const line=(d,w=3,dash='')=>'<path d="'+d+'" stroke-width="'+w+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
 const dot=d=>line(d,1.5,'26 5 2 5'),thin=d=>line(d,1.5),hidden=d=>line(d,1.5,'10 5');
 const circle=(x,y,r,w=3)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke-width="'+w+'"/>';
 const txt=(x,y,s,a=0)=>'<text transform="translate('+x+' '+y+') rotate('+a+')" text-anchor="middle" stroke="none" fill="currentColor" font-size="19">'+s+'</text>';
 const solid=d=>'<path d="'+d+'" stroke="none" fill="currentColor"/>';
 const dim=(x,y,n,s,v=false)=>'<g transform="translate('+x+' '+y+') rotate('+(v?-90:0)+')">'+thin('M0 0H'+n)+solid('M0 0l16 -2.5v5ZM'+n+' 0l-16 -2.5v5Z')+txt(n/2,-7,s)+'</g>';
 const mat=d=>'<path d="'+d+'" fill="url(#wHatch)"/>';
 const ring=(x,y)=>dot('M'+(x-114)+' '+y+'h228M'+x+' '+(y-114)+'v228')+circle(x,y,100);
 const blank=line('M70 150H530V310H70Z')+dot('M50 230H550');
 return [
 {title:'直角内圆弧连接',ref:[26,29,'图 1-25'],brief:'每格 5 mm。把两段直线用 R50 的四分之一圆弧光滑连接。标圆心、切点与半径，交点位于左下方。',base:line('M170 50V170M270 270H540')+thin('M170 170V270H270'),
 stages:[
 ['作圆心轨迹','分别向右和向上偏移 10 格，交点为 O。',thin('M270 50V300M135 170H545')+txt(293,161,'O')],
 ['确定切点','过 O 向两边作垂线，垂足分别是 T₁、T₂。',txt(143,161,'T₁')+txt(270,332,'T₂')+thin('M170 155h15v15M270 255h15v15')],
 ['描弧并标尺寸','以 O 为圆心通过两切点。半径箭头落在圆弧上。',line('M170 170A100 100 0 0 0 270 270')+thin('M270 170L199.29 240.71')+solid('M199.29 240.71l10 -14 4 4Z')+txt(225,196,'R50',-45)]
 ]},
 {title:'两圆外切连接',ref:[27,29,'圆弧连接'],brief:'每格 5 mm。两已知圆半径均为 50，圆心距 160。作半径 50 的连接弧，取两圆心连线上方的解和较短弧。',base:ring(140,260)+ring(460,260),
 stages:[
 ['用半径和作轨迹','以两已知圆心为中心，各取 100 mm 作辅助圆弧，交点 O 在中点上方 12 格。',thin('M140 60A200 200 0 0 1 340 260M260 260A200 200 0 0 1 460 60')+txt(300,120,'O')],
 ['找两个外切点','连接 O 与两已知圆心。三圆半径相同，两个切点都在相应连心线的中点。',thin('M140 260L300 140L460 260')+txt(194,155,'T₁')+txt(409,155,'T₂')],
 ['取短弧','圆心为 O，半径 10 格。短弧通过两切点并向下凸，最低点在 O 下方 10 格。',line('M220 200A100 100 0 0 0 380 200')]
 ]},
 {title:'第一角 · 补左视图并标尺寸',ref:[242,245,'基本视图对照'],brief:'通长阶梯块，后高前低，无孔。每格 5 mm。由主视、俯视补左视图，标出确定形状所需的五个独立尺寸。',base:line('M80 60H320V180H80ZM80 130H320M80 240H320V380H80ZM80 300H320'),
 stages:[
 ['转移宽度和高度','左视图在主视图右边，后方在左。宽 70、高 60，高台深 30、低台高 25。',thin('M335 60H552M335 130H552M335 180H552M400 43V195M460 43V195M540 43V195')],
 ['封闭外轮廓','高台占左侧 6 格，右侧低台上表面和主视图内的横线等高。',line('M400 180V60H460V130H540V180Z')],
 ['按形状分配尺寸','长 120 在主视图上方。高、深和两级尺寸集中在反映台阶形状的左视图上。',thin('M80 55V26M320 55V26M397 60H366M397 180H366M400 55V26M460 55V26M400 185V224M540 185V224M545 180H582M545 130H582')+dim(80,32,240,120)+dim(372,180,120,60,true)+dim(400,32,60,30)+dim(400,218,140,70)+dim(576,180,50,25,true)]
 ]},
 {title:'第三角 · 穿孔台阶的右视图',ref:[243,245,'图 7-28 至 7-30'],brief:'图中俯视在上，主视在下。低台有一个竖直通孔。每格 5 mm，在主视图右侧补出右视图、孔的投影与轴线。',base:line('M60 40H300V200H60ZM60 100H300M60 250H300V370H60ZM60 290H300')+circle(180,150,20)+hidden('M160 290V370M200 290V370')+dot('M150 150H210M180 117V210M180 278V381'),
 stages:[
 ['判断前后','第三角右视图前方在左。低台占前 10 格，后方高台占 6 格。',thin('M320 250H547M320 290H547M320 370H547M370 230V385M470 230V385M530 230V385')],
 ['补外轮廓','高台在右，最高面和底面均与主视图平齐。',line('M370 370V290H470V250H530V370Z')],
 ['补孔与轴线','孔中心距前缘 5 格。孔径为 4 格，两条虚线只贯穿低台。',hidden('M400 290V370M440 290V370')+dot('M420 278V381')]
 ]},
 {title:'装配拆画 · 分离轴套',ref:[339,344,'§10-5'],brief:'上方为实心轴与轴套的装配纵剖。轴套外径 50、孔轴配合 Φ30 H7/g6、套长 80。按每格 5 mm，在下方拆画套筒全剖主视图并标尺寸，忽略倒角。',base:line('M60 60H500V120H60Z')+mat('M190 40H350V60H190ZM190 120H350V140H190Z')+dot('M50 90H510')+txt(105,185,'装配纵剖'),
 stages:[
 ['提取边界','取套筒两端面之间的 16 格，保持同轴。将两条配合轮廓还原为孔壁。',dot('M170 280H370')+line('M190 230H350V250H190ZM190 310H350V330H190Z')],
 ['只剖材料','同一零件的两段剖面线方向、间隔一致，孔内不填线，去除轴的伸出段。',mat('M190 230H350V250H190ZM190 310H350V330H190Z')],
 ['拆分公差代号','零件图只标套孔 H7，g6 留给轴。直径尺寸与套长各标一次。',thin('M185 230H125M185 330H125M355 250H423M355 310H423M190 337V380M350 337V380')+dim(190,372,160,80)+dim(131,330,100,'⌀50',true)+thin('M415 218V344')+solid('M415 250l-2.5 -16h5ZM415 310l-2.5 16h5Z')+txt(405,280,'⌀30 H7',-90)]
 ]},
 {title:'几何公差 · 底面基准',ref:[313,316,'图 9-39 至 9-45'],brief:'以底面为基准 A，左侧平面垂直度公差为 0.05 mm。补出基准符号、完整框格及指引线。',base:line('M130 150H490V290H130Z'),
 stages:[
 ['标识基准面','基准三角形底边贴底面，字母 A 写在与其相连的方框内。',solid('M298 290H322L310 310Z')+thin('M310 310V340M290 340H330V380H290Z')+txt(310,367,'A')],
 ['填写公差框格','依次写垂直度、0.05、A。此处是平面控制，数值前不加直径符号。',thin('M210 50H380V90H210ZM250 50V90M340 50V90M217 81H243M230 81V58')+txt(295,77,'0.05')+txt(360,77,'A')],
 ['接到被测面','指引线末段垂直指向左侧轮廓，测量对象是该侧平面。',thin('M210 70H70V210H130')+solid('M130 210l-18 -3v6Z')]
 ]},
 {title:'表面结构 · 外圆要求',ref:[300,303,'表 9-4、图 9-20 至 9-26'],brief:'按第 7 版，在轴的外圆上标注去除材料获得、Ra 上限 1.6 μm，按默认规则评定。',base:blank,
 stages:[
 ['找被标表面','在代表圆柱面的上方轮廓上选点，符号尖端从材料外侧接触该轮廓。',thin('M210 150l-23 -39.84M210 150l46 -79.68')],
 ['限定工艺','在两斜边之间加横线，表示去除材料。禁止去除材料才在夹角内加圆。',thin('M187 110.16H233')],
 ['写入参数','在长边末端向右加横线，参数与极限值置于横线下方。单向上限的 U 省略。',thin('M256 70.32H357')+txt(304,99,'Ra 1.6')]
 ]},
 {title:'盲孔 · 由端视补虚线',ref:[318,319,'图 9-54'],brief:'右侧为第一角左视图。自工件左端沿轴线钻 Φ30 盲孔，圆柱深 90 mm，底锥按 120°。每格 5 mm，在主视图补不可见轮廓。',base:line('M40 120H320V280H40Z')+dot('M28 200H332M360 200H550M460 100V300')+circle(460,200,80)+circle(460,200,30),
 stages:[
 ['投影孔径','孔的上、下素线分别距轴线 3 格。',thin('M40 170H460M40 230H460')],
 ['定位有效孔深','左端向右 18 格为锥底起点。不要把钻尖算进圆柱深度。',hidden('M40 170H220M40 230H220M220 170V230')],
 ['绘制钻尖','半角 60°，锥尖再向右约 1.73 格，锥面轮廓也用细虚线。',hidden('M220 170L237.32 200L220 230')]
 ]}
 ];
})();
let wi=0,pen=0,step=0,snap=true,paperGrid=true;
const wbState=boards.map(()=>({ink:[],undo:[],score:[false,false,false]}));
const tools51=['直线','虚线','中心线','圆','手绘','文字','细线','圆弧'];
function wsKey(i,k){
 // 转移投影用的延长线不应覆盖最后的虚线和外轮廓。
 return boards[i].stages.slice(0,k).map((s,n)=>n===0&&k>=2&&[2,3,7].includes(i)?'':s[2]).join('');
}
function wsDrawing(i,k){
 const w=boards[i],st=wbState[i];
 return '<svg xmlns="http://www.w3.org/2000/svg" id="canvas51" viewBox="0 0 600 400" role="img" aria-label="'+w.title+'"><defs>'+
 '<pattern id="wGrid" patternUnits="userSpaceOnUse" width="10" height="10"><path d="M10 0H0V10" stroke="#c5d5dd" stroke-width=".7" fill="none"/></pattern>'+
 '<pattern id="wHatch" patternUnits="userSpaceOnUse" width="10" height="10"><path d="M0 10L10 0" stroke="currentColor" stroke-width="1.5"/></pattern></defs>'+
 '<rect width="600" height="400" fill="white"/><rect id="plane51" width="600" height="400" fill="'+(paperGrid?'url(#wGrid)':'none')+'"/>'+
 '<g fill="none" stroke-width="3" stroke="currentColor"><g color="#122c41">'+w.base+'</g>'+
 '<g color="#0869c4" stroke-linecap="round"><g id="ink51">'+st.ink.join('')+'</g><g id="temp51"></g></g>'+
 '<g id="key51" color="#a1410e">'+wsKey(i,k)+'</g></g></svg>';
}
function workshop(i=wi){
 if(i!==wi)step=0;
 wi=i;
 const w=boards[i];
 $('app').innerHTML='<div class="intro row"><div><h1>作图工坊</h1><p class="muted">8 道分步自评题　·　蓝色为笔迹，棕色为参考图</p></div><div class="tools"><button onclick="sources()">教材与国标</button><button onclick="window.print()">打印当前图纸</button></div></div>'+
 '<div class="wlayout box"><section class="wleft"><div class="wselect"><span>图纸 '+(i+1)+' / '+boards.length+'</span><select onchange="workshop(+this.value)" aria-label="作图题">'+boards.map((x,n)=>'<option value="'+n+'" '+(i===n?'selected':'')+'>'+String(n+1).padStart(2,'0')+'　'+x.title+'</option>').join('')+'</select></div><h2 class="print51">'+w.title+'</h2><p>'+w.brief+'</p>'+
 '<div class="wtools" id="pens51"></div><div id="work51">'+wsDrawing(wi,step)+'</div>'+
 '<div class="wtools" id="control51"></div><small id="guide51"></small></section>'+
 '<aside class="wright"><b>分步核对</b><p class="muted">先独立作图，再显示参考线。完成一项勾选一项，按自评计分。</p><div id="steps51"></div><div class="wtools"><button onclick="showStep(0)">隐藏参考</button><button class="primary" onclick="showStep(3)">完整参考</button></div>'+
 '<div id="points51" role="status"></div><p class="muted">笔迹和自评只保留在本次打开的页面中。可打印当前图纸或另存为 PDF。</p><div class="refbox">'+reference(w)+'<br>'+pdfButton(w)+'</div><div class="wtools"><button onclick="workshop('+(i?i-1:boards.length-1)+')">上一题</button><button onclick="workshop('+((i+1)%boards.length)+')">下一题</button></div></aside></div>';
 wsBind();wsToolbar();showStep(step);
}
function wsToolbar(){
 $('pens51').innerHTML=tools51.map((s,j)=>'<button aria-pressed="'+(pen===j)+'" onclick="setPen('+j+')">'+s+'</button>').join('');
 const st=wbState[wi];
 $('control51').innerHTML='<button onclick="wsHistory(0)" '+(st.ink.length?'':'disabled')+'>撤销</button><button onclick="wsHistory(1)" '+(st.undo.length?'':'disabled')+'>重做</button><button onclick="wsHistory(2)" '+(st.ink.length?'':'disabled')+'>清空笔迹</button>'+
 '<button aria-pressed="'+snap+'" onclick="snap=!snap;wsToolbar()">吸附 '+(snap?'开':'关')+'</button><button onclick="paperGrid=!paperGrid;workshop()">'+(paperGrid?'隐藏':'显示')+'网格</button>';
 $('guide51').textContent=pen===7?'拖动指定圆心和起点，松手后在终点单击，默认取短弧。切换工具取消。':pen===5?'单击要放置文字的位置，输入尺寸、代号等。':pen===3?'从圆心拖至圆周。':'在图纸上拖动绘制。关闭吸附可自由选点。';
}
function setPen(n){pen=n;wsBind();$('temp51').innerHTML='';wsToolbar()}
function wsHistory(op){
 const st=wbState[wi];setPen(pen);
 if(op===2){if(!confirm('清空本题笔迹？'))return;st.ink=[];st.undo=[]}
 else {const [from,to]=op?[st.undo,st.ink]:[st.ink,st.undo];if(from.length)to.push(from.pop())}
 $('ink51').innerHTML=st.ink.join('');wsToolbar()
}
function wsBind(){
 const el=$('canvas51'),st=wbState[wi];
 let start=null,arc=null,pts=[],pid=null;
 function pos(e){
  const pt=el.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;
  const p=pt.matrixTransform(el.getScreenCTM().inverse()),s=snap&&pen!==4?10:1;
  return [p.x,p.y].map((x,i)=>Math.max(0,Math.min(i?400:600,s*Math.round(x/s))))
 }
 function add(s){
  if(s){st.ink.push(s);st.undo=[];$('ink51').innerHTML=st.ink.join('')}
  $('temp51').innerHTML='';wsToolbar()
 }
 function stroke(b){
  const [x,y]=start,[u,v]=b,r=Math.hypot(u-x,v-y);
  if(pen===3||pen===7)return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke-width="'+(pen===7?1:2.8)+'"/>';
  if(pen===4){pts.push(b);return '<polyline points="'+pts.join(' ')+'" stroke-width="2.1" stroke-linejoin="round"/>'}
  return '<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke-width="'+(pen===0?3:1.5)+'" stroke-dasharray="'+(pen===1?'10 5':pen===2?'26 5 2 5':'none')+'"/>'
 }
 el.onpointerdown=e=>{
  if(pid!==null||e.button>0)return;
  e.preventDefault();
  const a=pos(e);
  if(pen===5){
   const s=prompt('输入标注文字，例如 ⌀30、Ra 1.6、A','');
   if(s)add('<text x="'+a[0]+'" y="'+a[1]+'" stroke="none" fill="currentColor" text-anchor="middle" font-size="18">'+s.slice(0,60).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'</text>');
   return
  }
  if(pen===7&&arc){
   const [[x,y],[u,v]]=arc,dx=a[0]-x,dy=a[1]-y,L=Math.hypot(dx,dy),r=Math.hypot(u-x,v-y);
   if(!L)return;
   const sign=(u-x)*dy-(v-y)*dx>=0?1:0;
   add('<path d="M'+u+' '+v+'A'+r+' '+r+' 0 0 '+sign+' '+(x+r*dx/L)+' '+(y+r*dy/L)+'"/>');arc=null;return
  }
  start=a;pts=[a];pid=e.pointerId;el.setPointerCapture(pid);
 };
 el.onpointermove=e=>{if(e.pointerId===pid)$('temp51').innerHTML=stroke(pos(e))};
 el.onpointerup=e=>{
  if(e.pointerId!==pid)return;
  const b=pos(e);pid=null;
  if(pen===7&&String(start)!==String(b)){arc=[start,b];$('temp51').innerHTML=stroke(b);$('guide51').textContent='单击终点，按圆心方向投到圆周。'}
  else add(String(start)!==String(b)||pen===4?stroke(b):'');
  start=null
 };
 el.onpointercancel=()=>{pid=null;start=null;$('temp51').innerHTML=''}
}
function showStep(k){
 step=k;const w=boards[wi];
 $('key51').innerHTML=wsKey(wi,k);
 $('steps51').innerHTML=w.stages.map(([label,desc],j)=>'<div class="step51"><button aria-expanded="'+(j<k)+'" onclick="showStep('+(j+1)+')">'+(j+1)+'　'+label+'</button>'+(j<k?'<p>'+desc+'</p>':'')+'<label><input type="checkbox" onchange="wsScore('+j+',this.checked)" '+(wbState[wi].score[j]?'checked':'')+'> 本项已完成</label></div>').join('');
 wsScore()
}
function wsScore(j,value){
 if(j!==undefined)wbState[wi].score[j]=value;
 $('points51').textContent='自评　'+wbState[wi].score.filter(Boolean).length+' / 3　·　完成 '+wbState.filter(s=>s.score.every(Boolean)).length+' / '+boards.length+' 题';
}
