'use strict';

// 浏览器存储沿用早期版本键，旧题号有效。
const key='triview.practice.v1',fresh=()=>({last:'T334',cat:0,rec:{},fav:[]});let db=fresh(),local=true;
function valid(x){return x&&Q.some(q=>q.id===x.last)&&Number.isInteger(x.cat)&&(cats[x.cat]||x.cat===14||focusNames[x.cat])&&Array.isArray(x.fav)&&x.fav.every(id=>Q.some(q=>q.id===id))&&x.rec&&typeof x.rec==='object'&&!Array.isArray(x.rec)&&Object.entries(x.rec).every(([id,v])=>Q.some(q=>q.id===id)&&[0,1].includes(v))}
try{let x=JSON.parse(localStorage.getItem(key));if(valid(x))db=x;localStorage.setItem(key,JSON.stringify(db))}catch{local=false}
function save(){try{localStorage.setItem(key,JSON.stringify(db))}catch{local=false} $('status').textContent=local?'● 离线可用　·　进度保存在当前浏览器':'仅本次会话可用，关闭前请导出记录'}
level=[0,1,2].includes(db.level)?db.level:0;let mode=0,cat=db.cat,deck=[],idx=0,sel=null,result=null,paint=[],hinted=false,order=[],exam=[],review=false,stamp=0,timer,toastTimer;
const qnow=()=>deck[idx],letter=n=>'ABCD'[n],shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[j],a[i]]=[a[i],a[j]]}return a};
function toast(s){$('msg').textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('msg').textContent='',2400)}
function popup(title,html){if($('modal').open)closeBox();$('modal').innerHTML='<div class="row"><h3>'+title+'</h3><button class="flat" onclick="closeBox()" aria-label="关闭">✕</button></div>'+html;$('modal').showModal()}
function closeBox(){$('modal').close()}
// 仅用于显示：数值和单位之间用不换行空格，避免“80”和“mm”被拆到两行；题库原文不变。
const keepUnits=s=>s.replace(/(\d)\s+(?=[A-Za-zμ°])/g,'$1\u00a0');
function navReveal(){let n=$('nav'),s=n&&n.querySelector?n.querySelector('.sel'):null;if(!s||(window.innerWidth||0)<=0||window.innerWidth>760)return;let nr=n.getBoundingClientRect(),sr=s.getBoundingClientRect();n.scrollLeft=Math.max(0,n.scrollLeft+(sr.left-nr.left)-(n.clientWidth-s.offsetWidth)/2)}
function nav(){
 const pages=[[9,'首页','book'],[8,'三视图','cube'],[7,'空间实验室','lab'],[4,'学习','grid'],[0,'练习','list'],[6,'AI 助教','ai']];
 const current=mode<=3?0:mode===5?4:mode;
 $('nav').innerHTML=pages.map(([id,title,icon])=>{
   const action=id===9?"Home6.show('grade')":id===0?"Home6.show('practice')":id===4?"Home6.show('study')":'go('+id+')';
   return `<button class="${current===id?'sel':''}" onclick="${action}">${ic(icon)}${title}</button>`;
 }).join('');
 $('data').innerHTML=ic('save')+'学习记录';
 if((window.innerWidth||0)>0&&window.innerWidth<=760)requestAnimationFrame(navReveal);
}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('resize',()=>{if((window.innerWidth||0)>0&&window.innerWidth<=760)requestAnimationFrame(navReveal)});
function busy(){return mode===1&&stamp&&!review}
function go(m){if(busy()&&!confirm('当前测验还没交卷，确定退出并放弃本次作答吗？'))return;clearInterval(timer);stamp=0;review=false;if(mode===7&&m!==7&&typeof labLeave==='function')labLeave();if(mode===6&&m!==6&&typeof spatialState!=='undefined')spatialState.aiContext=false;mode=m;nav();if(!m)return practice(cat,db.last);if(m===1)return setup();if(m===4)return notes();if(m===5)return workshop();if(m===6)return aiView();if(m===7)return labView();if(m===8)return Maker.render();if(m===9)return Home6.render();collection()}

// 打开题目。考试时恢复当次选项顺序、已选答案及绘图状态。
function openQ(i){
closeBox();showFixed=false;idx=i;board=0;yaw=.68;pitch=.53;zoom3=1;let q=qnow();ang=.65;tilt=.53;paint=[0,0,0,0,0];sel=result=null;hinted=false;order=shuffle(q.lab===3?q.opts:q.opts.map((_,i)=>i));if(mode===0){db.last=q.id;db.level=level;save()}
if(mode===1){let e=exam[i];order=e.order;sel=e.sel;paint=e.paint.slice();if(review){result=e.ok;showFixed=!!q.solution}}
render();window.scrollTo(0,0)}

// 双栏答题界面。移动端由 CSS 调整为上下结构。
function render(){let q=qnow(),md=q.a&&!q.staticArt,done=deck.filter(t=>t.id in db.rec).length,score=deck.filter(t=>db.rec[t.id]===1).length;
$('app').innerHTML='<div class="row intro"><div><h1>'+[headline(),review?'试卷解析':'模拟测验','错题重练','收藏练习'][mode]+'</h1><p class="muted">'+(mode===0?(subtitle()):mode===1?'本卷共 10 题 · 每题 10 分':'本组共 '+deck.length+' 题')+'</p></div><div class="tools">'+(mode===1?review?'<button onclick="report()">返回成绩</button>':'<strong id="time"></strong><button onclick="finish()">交卷</button>':mode?'<button onclick="collection()">返回列表</button>':'<button onclick="sources()">教材与国标</button><button class="revision"  onclick="log4()">勘误记录</button><button onclick="randomQ()">'+ic('reset')+'随机一题</button>')+'</div></div>'+(mode===0?chips()+(lab?labNav():levelbar()):'')+
 '<div class="grid box '+(q.lab?'labgrid':'')+'"><div class="draw"><div class="row"><span class="tag" id="plateTag">'+ic(md?'cube':'grid')+(q.lab?'实体 '+String(q.mid+1).padStart(2,'0')+' / 18　'+names[q.mid]:md?'立体模型':plateLabel(q))+'</span><button class="num flat" aria-label="分享本题" onclick="shareQ()">'+ic('share')+q.id+'</button></div><div id="art" aria-label="题目示意图" class="art '+(md?'drag':'')+'"></div><div class="tools" id="drawTools">'+(q.lab?'<small>几何训练 · 彩色为辅助标记，省略中心线</small>':md?'<button onclick="turn(-.32)">↶ 左转</button><button onclick="turn(0)">'+ic('reset')+'复位</button><button onclick="turn(.32)">右转 ↷</button>':'<small>示意仅供参考 · 以题设条件为准</small>')+'</div></div><div class="qa"><div class="row"><span class="tag">'+cats[q.c]+'　/　'+q.topic+'</span><span class="lv lv'+q.lv+'">'+levels[q.lv]+'</span><button id="fav" onclick="favorite()" class="flat"></button></div><div><h2>'+keepUnits(q.title)+'</h2><p class="muted">'+(q.sub||'单项选择 · 请选择一个最合适的答案。')+'</p></div><div id="opts"></div><div id="feedback" aria-live="polite"></div><div id="audit"></div><div class="actions row" id="actions"></div></div></div>'+
'<div class="strip box"><button onclick="sheet()" class="flat">'+ic('grid')+'题卡 '+(idx+1)+' / '+deck.length+'</button><div class="track"><div style="width:'+100*(mode===1?exam.filter((e,i)=>completeLab(deck[i],e.sel)).length:done)/deck.length+'%"></div></div><span class="muted" id="stats">'+(mode===1?'已答 '+exam.filter((e,i)=>completeLab(deck[i],e.sel)).length:'已练 '+done+'　·　答对 '+score)+'</span><div class="sep"></div><button '+(idx?'':'disabled')+' onclick="openQ(idx-1)">上一题</button><button onclick="next()">'+(idx===deck.length-1?mode===1?review?'成绩':'交卷':mode?'返回列表':'回到首题':'下一题')+'</button></div>';
let act=document.querySelector('.chips .on');if(act)act.parentNode.scrollLeft=act.offsetLeft-act.parentNode.offsetLeft-95;
draw();favorite(false);answers();if(busy())tick();
if(md){let box=$('art'),start;box.onpointerdown=e=>{start=[e.clientX,e.clientY,ang,tilt];box.setPointerCapture(e.pointerId)};box.onpointermove=e=>{if(start){ang=Math.max(-1.36,Math.min(1.36,start[2]+(e.clientX-start[0])*.009));tilt=Math.max(.12,Math.min(1.1,start[3]+(e.clientY-start[1])*.007));draw()}};box.onlostpointercapture=()=>start=null}}
function draw(){
 const q=qnow();
 if(q.lab)return labDraw();
 if(q.a&&!q.staticArt)$('art').innerHTML=model(q.a);
 else refreshPlate()
}
function turn(d){ang=d?Math.max(-1.36,Math.min(1.36,ang+d)):.65;if(!d)tilt=.53;draw()}
function favorite(toggle=true){let id=qnow().id;if(toggle){db.fav=db.fav.includes(id)?db.fav.filter(x=>x!==id):db.fav.concat(id);save()}let yes=db.fav.includes(id);$('fav').className='flat '+(yes?'saved':'');$('fav').innerHTML=ic('star')+(yes?'已收藏':'收藏')}

// 按题型绘制答题区，根据是否交卷显示反馈。
function answers(){
let q=qnow(),locked=result!==null;
if(q.paint){$('opts').innerHTML='<div style="display:grid;grid-template-columns:repeat(5,1fr);max-width:260px;margin:auto;gap:3px">'+Array.from({length:20},(_,i)=>{let x=i%5,y=4-Math.floor(i/5),filled=paint[x]>=y,ok=q.a[x]>=y;return '<button aria-label="第'+(x+1)+'列，高'+y+'" style="padding:0;height:37px;border-radius:4px;opacity:1;background:'+(locked&&filled!==ok?filled?'#ffba91':'#fff4cd':filled?'#219d94':'#f5f8fb')+'" '+(locked?'disabled':'')+' onclick="cell('+x+','+y+')">'+(locked&&filled!==ok?filled?'×':'+':'')+'</button>'}).join('')+'</div><center class="muted">列高　'+paint.join('　')+'</center>'}
else $('opts').innerHTML='<div class="opts '+(q.a||q.figures?'pictures':'')+'">'+order.map((o,i)=>'<button '+(locked?'disabled':'')+' class="opt '+(locked?o===q.answer?'right':sel===o?'bad':'':sel===o?'chosen':'')+'" onclick="choose('+o+')" aria-label="'+letter(i)+' '+(q.a?'轮廓 '+q.opts[o].join(' '):q.opts[o])+'"><b>'+letter(i)+'</b>'+(q.figures?q.figures[o]:q.a?pic(q.opts[o]):q.opts[o])+'</button>').join('')+'</div>';
$('feedback').innerHTML=locked?'<div class="notice '+(result?'':'warn')+'"><strong>'+(result?'回答正确':sel===null?'未作答':'再看一看')+(q.paint?result?'':' · ＋ 表示缺少，× 表示多余':' · 正确答案 '+letter(order.indexOf(q.answer)))+'</strong><br>'+q.why+(q.solution?'<div><button class="compareBtn" onclick="enlargePlate()">对照原图与订正图</button></div>':'')+'</div>':hinted?'<div class="notice">'+q.hint+'</div>':'';
$('actions').innerHTML=(busy()?'<small>交卷后查看解析</small>':locked?review?'<small>试卷回顾</small>':'<button class="flat" onclick="openQ(idx)">'+ic('reset')+'再练一次</button>':'<button class="flat" onclick="hinted=!hinted;answers()">'+ic('hint')+(hinted?'收起提示':'查看提示')+'</button>')+'<button class="primary" '+(!locked&&!busy()&&sel===null?'disabled':'')+' onclick="submitQ()">'+(locked||busy()?idx===deck.length-1?mode===1?review?'返回成绩':'交卷':mode?'返回列表':'回到首题':'下一题':'提交答案')+ic('right')+'</button>';
if(q.lab)labAnswers(q,locked);audit4(q,locked);if(busy()){$('stats').textContent='已答 '+exam.filter((e,i)=>completeLab(deck[i],e.sel)).length;document.querySelector('.track div').style.width=exam.filter((e,i)=>completeLab(deck[i],e.sel)).length*10+'%'}}
function cell(x,y){if(result!==null)return;paint[x]=paint[x]===y?0:y;choose(paint.some(Boolean)?paint.join(''):null)}
function choose(o){if(result!==null)return;sel=o;if(busy())Object.assign(exam[idx],{sel,paint:paint.slice()});answers()}

// 单选题比较原始选项索引，绘图比较列高，异形题比较切面编号或线型串。
function correct(q,v){return q.lab?v===q.key:q.paint?q.a.join('')===v:v===q.answer}
function submitQ(){if(result!==null||busy())return next();if(!completeLab(qnow(),sel))return;let q=qnow();result=correct(q,sel);showFixed=!!q.solution;db.rec[q.id]=+result;save();answers();$('stats').textContent='已练 '+deck.filter(t=>t.id in db.rec).length+'　·　答对 '+deck.filter(t=>db.rec[t.id]===1).length;document.querySelector('.track div').style.width=deck.filter(t=>t.id in db.rec).length*100/deck.length+'%';$('feedback').scrollIntoView({block:'nearest'})}
function next(){if(idx+1<deck.length)return openQ(idx+1);if(mode===1)return review?report():finish();if(mode>1)return collection();openQ(0)}
function randomQ(){let pool=deck.filter(q=>!(q.id in db.rec)&&q!==qnow());if(!pool.length)pool=deck.filter(q=>q!==qnow());openQ(pool.length?deck.indexOf(shuffle(pool)[0]):0)}
function sheet(){popup('答题卡','<p class="muted">'+(busy()?'绿色为已选答案，交卷前可修改。':'绿色为答对，橙色为答错。点击题号跳转。')+'</p><div class="dots">'+deck.map((q,i)=>{let s=mode===1?review?+exam[i].ok:completeLab(q,exam[i].sel)?1:undefined:db.rec[q.id];return '<button class="'+(idx===i?'here ':'')+(s===1?'yes':s===0?'no':'')+'" onclick="openQ('+i+')">'+(i+1)+'</button>'}).join('')+'</div>')}
function collection(){let err=mode===2;deck=Q.filter(q=>err?db.rec[q.id]===0:db.fav.includes(q.id));$('app').innerHTML='<div class="intro row"><h1>'+(err?'错题本':'收藏夹')+' · '+deck.length+'</h1>'+(deck.length?'<button class="primary" onclick="openQ(0)">开始练习</button>':'')+'</div><div class="box panel"><p>'+(err?'按最近一次结果收录，答对后自动移出。':'点击题目旁的星标，可以在这里再次打开。')+'</p><div class="list">'+(deck.length?deck.map((q,i)=>'<button onclick="openQ('+i+')"><span><small>'+q.id+' · '+levels[q.lv]+' · '+q.topic+'</small><br>'+q.title+'</span>›</button>').join(''):'<button onclick="go(0)">去专项练习 '+ic('right')+'</button>')+'</div></div>'}

// 组卷类型依次为教材混合、中档、拔高与异形。
let paper=0;function setup(){paper=0;$('app').innerHTML='<h1 class="intro">模拟测验</h1><section class="box panel"><span class="tag">教材分级组卷</span><h2 style="margin-top:16px">10 道题 · 常规 20 分钟</h2><p>教材卷随机选取 10 章，每章 1 题，每题 10 分。混合卷各含 5 道中档题与拔高题。推导拓展不参与组卷。可以用题卡回看和修改，交卷后查看解析。未答题按 0 分计算，答错和未答的题收进错题本。</p><p>异形专卷从 10 个不同零件各抽一题，限时 30 分钟。测验过程中请勿刷新或关闭页面。</p><div style="margin-bottom:18px">组卷难度　<select id="paperLevel" onchange="paper=+this.value"><option value="0">混合卷</option><option value="1">中档题</option><option value="2">拔高题</option><option value="3">异形专卷 · 30 分钟</option></select></div><button class="primary" onclick="start()">开始测验 '+ic('right')+'</button></section>'}
function start(){deck=newPaper(paper);exam=deck.map(q=>({sel:null,paint:[0,0,0,0,0],order:shuffle(q.lab===3?q.opts:q.opts.map((_,i)=>i))}));stamp=Date.now()+(paper===3?1800000:1200000);timer=setInterval(tick,500);openQ(0)}
function tick(){let n=Math.ceil((stamp-Date.now())/1000);if(n<=0)return finish(true);if($('time'))$('time').textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
function finish(auto=false){if(!busy())return;let n=exam.filter((e,i)=>!completeLab(deck[i],e.sel)).length;if(!auto&&!confirm('还有 '+n+' 题未答。确定交卷？'))return;clearInterval(timer);closeBox();review=true;stamp=0;exam.forEach((e,i)=>{e.ok=correct(deck[i],e.sel);db.rec[deck[i].id]=+e.ok});save();report()}
function report(){$('app').innerHTML='<section class="box panel"><h2>本次测验</h2><div class="big">'+exam.filter(e=>e.ok).length*10+' 分</div><p>点击任意一题查看你的答案与解析。</p><div class="list">'+deck.map((q,i)=>'<button onclick="openQ('+i+')">'+(i+1)+' · '+levels[q.lv]+' · '+q.topic+'<span class="'+(exam[i].ok?'yes':'no')+'">'+(exam[i].ok?'正确':exam[i].sel===null?'未答':'错误')+'</span></button>').join('')+'</div><p><button onclick="go(1)">再测一次</button></p></section>'}

// 本地进度备份和恢复。
function dataBox(){popup('学习记录','<p>已练 '+Object.keys(db.rec).length+' / '+Q.length+' 题，最近答对 '+Object.values(db.rec).filter(Boolean).length+' 题，收藏 '+db.fav.length+' 题。</p><p>记录仅保存在本机当前浏览器中。换设备、移动文件或清理浏览器数据前，请先导出备份。分享 HTML 文件不会包含你的记录。此处备份只含练习记录。搭建模型请在三视图中单独导出。</p><div class="tools"><button onclick="backup()">导出 JSON</button><button onclick="$(\'imp\').click()">导入备份</button><input style="display:none" id="imp" type="file" accept=".json" onchange="restore(this)"></div>')}
function backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));a.download='TriView-progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function restore(input){try{let file=input.files[0];if(!file)return;if(file.size>100000)throw Error();let x=JSON.parse(await file.text());if(!valid(x))throw Error();if(!confirm('导入 '+Object.keys(x.rec).length+' 道练习记录？同题以备份为准，收藏将合并。'))return;Object.assign(db.rec,x.rec);db.fav=[...new Set(db.fav.concat(x.fav))];save();closeBox();if(mode===0)render();else if(mode===2||mode===3)collection();toast('已合并备份')}catch{alert('文件格式不正确，请选择本站导出的 JSON。')}}
function help(){popup('使用说明','<p><b>三视图搭建台</b>　选择积木，点底板或已有表面放置。选「移动」水平拖动，修改底 Z 调高。用「设为挖孔」从所有实体扣除该件。按 Esc 返回选择，Ctrl+D 复制，Ctrl+Z 撤销。</p><p><b>组合体反推</b>　填满三个方向的实体投影，通孔留白。点击自动分件后可切换候选。候选按 16 格采样验证，未使用工程图中的虚线约束。</p><p>异形专练可点击图纸放大。选择「旋转实体」观察遮挡关系。正截形与斜截形按红线箭头方向观察，作答后可用「切面复盘」对比四个切割位置。补线题仅判断着色段，不判断轴线和尺寸线。<br>图形题可左右拖动改变观察角度，上下拖动调整俯仰。主视方向始终以模型上的箭头为准，高度图以标注的前后方向为准。轮廓题只比较外形，方格不代表实体棱线。</p><p>用题卡跳转。与同学交流时发送题号，例如 T098，在知识速查中输入题号即可定位，也可搜索“勘误”或书页编号。每次练习会打乱选项顺序，请避免只记字母。</p><p>视图默认采用第一角画法，投影法对照和明确指定第三角的题目按题意作答。作图工坊使用鼠标或触笔绘制，逐步核对后自行评分。尺寸数字表示实际尺寸，屏幕图不能直接量取。剖面线仅表示切到的材料，不能把整个可见投影都填上斜线。截面实形与它的投影可能不同。</p><p>如发现问题，请记录题号、题干和具体图形，便于核对。本题库按教材知识点独立编题，未内置书页或原课件。</p>')}
function shareQ(){
let id=qnow().id,online=/^https?:$/.test(location.protocol),text=online?location.href.split('#')[0]+'#'+id:'三视界 · '+id+'（在知识速查中搜索题号）';
popup('分享本题','<p>请分享题号或网页链接。选择题的选项每次打乱，交流时请描述图形或答案内容。</p><input readonly id="sharing"><p><button onclick="copyText()">复制</button></p>');
$('sharing').value=text;$('sharing').select()
}
async function copyText(){let input=$('sharing');input.select();try{await navigator.clipboard.writeText(input.value)}catch{if(!document.execCommand('copy'))return}closeBox();toast('已复制')}
// 题号链接优先于上次练习进度。测验期间保持答题状态。
function route(){
  if(busy())return;
  const linked=questionById(location.hash.slice(1).toUpperCase());
  if(linked)practice(0,linked.id);
  else Home6.show('grade');
}
save();
route();
window.addEventListener?.('hashchange',route);
