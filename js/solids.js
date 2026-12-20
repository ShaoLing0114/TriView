let lab=0,board=0,yaw=.68,pitch=.53,zoom3=1;
function groupQ(n){return Q.filter(q=>n===1?q.lab:q.lab===n-1)}
function labStart(n,id){review=false;stamp=0;mode=0;nav();cat=db.cat=13;level=2;lab=n;deck=groupQ(n);openQ(Math.max(0,deck.findIndex(q=>q.id===id)))}
function labNav(){return '<div class="labnav"><button onclick="browseParts()" style="color:#00746e;border-color:#8accc5">'+ic('cube')+'按零件选题</button>' +workNames.map((v,i)=>'<button class="'+(lab===i+1?'selected':'')+'" onclick="labStart('+(i+1)+')">'+v+' <small>'+groupQ(i+1).length+'</small></button>').join('')+'</div>'}
const colors=['#da4b24','#066bcb','#853dbf','#008769'];
function pathLine(path,color,w,dash=''){return '<path fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-linejoin="round" '+(dash?'stroke-dasharray="'+dash+'" ':'')+'d="'+path+'"/>'}
function lineText(x,y,t,sz=3.6,fill='#c63e21'){return '<text x="'+x+'" y="'+y+'" text-anchor="middle" font-weight="700" font-size="'+sz+'" stroke="#fff" stroke-width=".9" paint-order="stroke" fill="'+fill+'">'+t+'</text>'}
function frame(v,inner,aria='题图'){return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+v+'" role="img" aria-label="'+aria+'">'+inner+'</svg>'}
function viewLab(q,j,mark=false,solution=false){
 let g=objects[q.mid],v=g.V[j],box=j===0?'-43 -64 86 72':j===1?'-50 -42 100 84':j===2?'-39 -64 78 72':'-51 -71 102 102',s='';
 for(let k of [1,0]){
 let paths=v[k].filter((p,i)=>!mark||!g.marks.some(m=>m[0]===k&&m[1]===i));
 if(j===3&&k)continue;
 s+=pathLine(paths.join(''),k?'#556c80':'#13384b',k?.30:.60,k?'2 1.1':'')
 }
 if(mark){
 g.marks.forEach(([k,i,x,y],a)=>{s+=pathLine(v[k][i],colors[a],solution?(k?.55:.85):1.08,solution&&k?'2 1.1':'')});
 g.marks.forEach(([k,i,x,y],a)=>{s+='<circle cx="'+x+'" cy="'+y+'" r="2.36" fill="'+colors[a]+'" stroke="white" stroke-width=".25"/><text x="'+x+'" y="'+(y+1.12)+'" font-size="3.2" fill="white" font-weight="bold" text-anchor="middle">'+(a+1)+'</text>'})
 }
 if(q.lab<3&&j===1){
 let y=-g.S[q.cut][q.key][0],a=q.lab===2?-35:0;
 s+='<g transform="rotate('+a+') translate(0 '+y+')">'+pathLine('M-41 0H41','#d04c2a',.69,'5 1 1 1');
 for(let x of [-39,39])s+='<path d="M'+x+' 8v-7" stroke="#d04c2a" stroke-width=".7"/><path d="M'+x+' 0l-1.5 3.5h3z" fill="#d04c2a"/>'+lineText(x,-1.4,x<0?'L':'R',3.4)+lineText(x,12,'A',3.4);
 s+='</g>';if(a)box='-55 -51 110 102'
 }
 if(q.lab===3&&j===0)q.opts.forEach((o,i)=>{let y=-g.S[1][o][0];s+=pathLine('M-36 '+y+'H36','#ce4b24',.55,'4 1 1 1')+lineText(-39,y+1,'①②③'[i],4.7)})
 return frame(box,s,axisNames[j]||'轴测线图')
}
function cutSVG(q,o){
 let g=objects[q.mid],p=g.S[q.cut][o][1],id='h'+q.mid+'c'+q.cut+'o'+o;
 return frame(q.cut===1?'-37 -31 74 62':q.cut===2?'-43 -60 86 64':'-36 -60 72 64','<defs><pattern id="'+id+'" width="3.3" height="3.3" patternUnits="userSpaceOnUse"><path d="M0 3.3L3.3 0" stroke="#428b89" stroke-width=".36"/></pattern></defs><path fill-rule="evenodd" stroke="#10394b" stroke-width=".72" stroke-linejoin="round" fill="url(#'+id+')" d="'+p+'"/>','几何截形')
}
function labCard(q,j,mark=false,solution=false){return '<div class="plate" onclick="enlarge('+j+')"><small>'+axisNames[j]+(mark?' · '+(solution?'标准线型':'待判线段'):'')+'</small>'+viewLab(q,j,mark,solution)+'</div>'}
function labDraw(){
 let q=qnow(),g=objects[q.mid],locked=result!==null,main=q.lab===4?g.j:q.lab===3?0:1;
 let buttons=['读图','旋转实体','四图对照'];
 $('art').innerHTML='<div class="desk"><div class="tabs">'+buttons.map((s,i)=>'<button class="'+(board===i?'selected':'')+'" onclick="board='+i+';labDraw()">'+s+'</button>').join('')+'</div>'+
 (board===1?'<canvas width="680" height="580" id="mesh" aria-label="可拖动的零件模型"></canvas><div class="tools"><button onclick="align3(.68,.53)">复位</button><button onclick="align3(0,0)">前</button><button onclick="align3(-1.570796,0)">左</button><button onclick="align3(0,1.570796)">顶</button><button onclick="zoomModel(1.14)">＋</button><button onclick="zoomModel(.88)">−</button></div><center class="muted">拖动旋转 · 点方向对正 · 材质仅作示意</center>':
 board===2?'<div class="triple">'+[0,1,2].map(j=>labCard(q,j,j===main&&q.lab===4,locked)).join('')+'<div class="plate" onclick="enlarge(3)"><small>轴测线图</small>'+viewLab(q,3)+'</div></div>':
 '<div class="heroPlot">'+labCard(q,main,q.lab===4,locked)+'</div><div class="twins withmodel">'+[0,1,2].filter(j=>j!==main).map(j=>labCard(q,j)).join('')+'<button class="plate preview3" onclick="board=1;labDraw()"><small>旋转实体 ↗</small><canvas id="preview3" width="380" height="324"></canvas></button></div>')+'</div>';
 if(board===1)bindModel();else if(board===0)shade($('preview3'),g)
}
function align3(a,b){yaw=a;pitch=b;zoom3=1;shade()}
function zoomModel(f){zoom3=Math.max(.7,Math.min(1.65,zoom3*f));shade()}
function bindModel(){
 let c=$('mesh'),start,raf=0;
 c.onpointerdown=e=>{start=[e.clientX,e.clientY,yaw,pitch];c.setPointerCapture(e.pointerId)};
 c.onpointermove=e=>{if(start){yaw=start[2]-(e.clientX-start[0])*.011;pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,start[3]+(e.clientY-start[1])*.011));if(!raf)raf=requestAnimationFrame(()=>{raf=0;if($('mesh')===c)shade()})}};
 c.onlostpointercapture=()=>start=null;shade()
}
function shade(cv=$('mesh'),g=objects[qnow().mid]){
 const mini=cv.id!=='mesh',ya=mini?.68:yaw,ph=mini?.53:pitch,p=g.p,t=g.t,W=cv.width,H=cv.height,ctx=cv.getContext('2d'),img=ctx.createImageData(W,H),pix=img.data,zbuf=new Float32Array(W*H).fill(-1e4),s=Math.sin(ya),c=Math.cos(ya),a=Math.sin(ph),b=Math.cos(ph),k=6.25*W/680*(mini?1:zoom3),u=new Float32Array(p.length);
 for(let i=0;i<p.length;i+=3){
 let x=p[i]*.01,y=p[i+1]*.01,z=p[i+2]*.01-24,d=s*x-c*y;
 u[i]=W/2+k*(c*x+s*y);u[i+1]=H/2+k*(a*d-b*z);u[i+2]=k*(b*d+a*z)
 }
 for(let i=0;i<t.length;i+=3){
 let f=t[i]*3,l=t[i+1]*3,m=t[i+2]*3,x=u[f],y=u[f+1],z=u[f+2],dx=u[l]-x,dy=u[l+1]-y,dz=u[l+2]-z,ex=u[m]-x,ey=u[m+1]-y,ez=u[m+2]-z,D=dx*ey-dy*ex;if(Math.abs(D)<.001)continue;
 let nx=(dy*ez-dz*ey)/D,ny=(dz*ex-dx*ez)/D,r=Math.sqrt(1+nx*nx+ny*ny),light=Math.min(1,Math.max(0,(.64-.42*nx-.65*ny)/r)),R=17+light*73+90*light**6,G=75+light*113+50*light**5,B=100+light*78+52*light**5;
 let x0=Math.max(0,Math.ceil(x+Math.min(0,dx,ex))),x1=Math.min(W-1,x+Math.max(0,dx,ex)),y0=Math.max(0,Math.ceil(y+Math.min(0,dy,ey))),y1=Math.min(H-1,y+Math.max(0,dy,ey));
 for(let j=y0;j<=y1;j++)for(let xx=x0;xx<=x1;xx++){
 let v=((xx-x)*ey-(j-y)*ex)/D,w=((j-y)*dx-(xx-x)*dy)/D;if(v< -1e-6||w< -1e-6||v+w>1.000001)continue;
 let id=j*W+xx,zz=z+v*dz+w*ez;if(zz<zbuf[id])continue;zbuf[id]=zz;let off=id*4;pix[off]=R;pix[off+1]=G;pix[off+2]=B;pix[off+3]=255
 }}
 for(let i=W;i<zbuf.length-W;i++){let d=zbuf[i];if(d< -9999)continue;if(Math.max(Math.abs(d-zbuf[i+1]),Math.abs(d-zbuf[i+W]),Math.abs(d-zbuf[i-1]),Math.abs(d-zbuf[i-W]))>6){pix[i*4]=17;pix[i*4+1]=59;pix[i*4+2]=76}}
 ctx.putImageData(img,0,0)
}
function labChange(v){
 let q=qnow();if(result!==null)return;
 if(q.lab===3){let s=sel||'';s=s.includes(String(v))?s.replace(String(v),''):s+v;choose(s||null)}
 else if(q.lab===4){let s=(sel||'____').split('');s[v]=s[v]==='_'?'V':s[v]==='V'?'H':'_';choose(s.every(a=>a==='_')?null:s.join(''))}
 else choose(v)
}
function completeLab(q,v){if(v===null)return false;if(q.lab===3)return String(v).length===3&&q.opts.every(o=>String(v).includes(String(o)));if(q.lab===4)return /^[VH]{4}$/.test(v);return true}
function labAnswers(q,locked){
 let s=sel??'',txt='',ok=result===true;
 if(q.lab===4)txt='<div class="wires">'+gMarks(q).map(([h],i)=>'<button class="'+(locked?(s[i]===(h?'H':'V')?'yes':'no'):'')+'" '+(locked?'disabled':'')+' onclick="labChange('+i+')"><b style="background:'+colors[i]+'">'+(i+1)+'</b><span style="border-top:'+(s[i]==='H'?'2px dashed':s[i]==='V'?'3px solid':'1px dotted')+' currentColor;flex:1"></span>'+(s[i]==='V'?'粗实线':s[i]==='H'?'细虚线':'待判定')+'</button>').join('')+'</div><small>点击每一行切换　待判定 → 粗实线 → 细虚线</small>';
 else txt='<div class="cuts">'+order.map((o,i)=>{let pos=q.lab===3?String(s).indexOf(o):-1;return '<button class="'+(q.lab===3?pos<0?'':!locked?'chosen':pos===q.opts.indexOf(o)?'right':'bad':locked?o===q.key?'right':o===s?'bad':'':o===s?'chosen':'')+'" '+(locked?'disabled':'')+' onclick="labChange('+o+')"><b>'+letter(i)+'</b>'+(pos>=0?'<em>'+(pos+1)+'</em>':'')+cutSVG(q,o)+'</button>'}).join('')+(q.lab===3?'<div class="sortinfo"><small>低 → 高</small><strong>'+(s?String(s).split('').map(o=>letter(order.indexOf(+o))).join(' → '):'—')+'</strong><small>再次点击可撤销</small></div>':'')+'</div>';
 $('opts').innerHTML=txt+(q.lab<4?'<div class="extra"><button onclick="zoomOpt()">放大选项</button>'+(locked?'<button onclick="replay()">切面复盘</button>':'')+'</div>':'');
 if(locked){let answer=q.lab===4?gMarks(q).map(([h],i)=>(i+1)+(h?' 虚':' 实')).join(' · '):q.lab===3?q.opts.map(o=>letter(order.indexOf(o))).join(' → '):letter(order.indexOf(q.key));
 $('feedback').innerHTML='<div class="notice '+(ok?'':'warn')+'"><strong>'+(ok?'正确':completeLab(q,sel)?'需要订正':'未完成')+'　'+answer+'</strong><br>'+q.why+'</div>';if(q.lab===4&&board!==1)labDraw()}
 if(!locked&&!busy())$('actions').querySelector('.primary').disabled=!completeLab(q,sel)
}
function gMarks(q){return objects[q.mid].marks}
function enlarge(j){let q=qnow();popup(j===3?'轴测线图':axisNames[j],'<div class="large">'+viewLab(q,j,q.lab===4&&objects[q.mid].j===j,result!==null)+'</div>')}
function zoomOpt(){
 let q=qnow();popup('放大截形 · 对照选项','<div class="large cuts">'+order.map((o,i)=>'<div><strong>'+letter(i)+'</strong>'+cutSVG(q,o).replaceAll('id="h','id="big').replaceAll('url(#h','url(#big')+'</div>').join('')+'</div>')
}
function replay(){
 let q=qnow(),g=objects[q.mid];
 popup('切面复盘 · '+names[q.mid],'<div class="large" id="liveCut"></div><div class="tools">'+g.S[q.cut].map((s,i)=>'<button onclick="sliceAt('+i+')">'+(i+1)+'</button>').join('')+'</div>');
 sliceAt(q.lab===3?q.opts[0]:q.key)
}
function sliceAt(i){
 let q=qnow(),copy={...q,key:i,opts:[i]};
 $('liveCut').innerHTML='<div class="twins">'+viewLab(copy,q.lab===3?0:1)+cutSVG(q,i).replaceAll('id="h','id="big').replaceAll('url(#h','url(#big')+'</div><center>第 '+(i+1)+' 个位置 · '+(q.lab===3?'由低到高':q.lab===2?'由右前到左后':'由前到后')+'　'+(q.lab!==3&&i===q.key?'（本题位置）':'')+'</center>'
}
function browseParts(){
 let kind=lab>=2?lab-1:2;
 popup('按零件选题','<div class="large"><div class="tabs" id="typePick"></div><div class="catalog">'+objects.map((g,i)=>'<button onclick="selectPart('+i+')"><canvas id="piece'+i+'" width="260" height="218"></canvas><span>'+String(i+1).padStart(2,'0')+'　'+names[i]+'</span></button>').join('')+'</div></div>');typePick(kind);
 objects.forEach((g,i)=>shade($('piece'+i),g))
}
let chosenType=2;
function typePick(kind){chosenType=kind;$('typePick').innerHTML=workNames.slice(1).map((t,i)=>'<button class="'+(kind===i+1?'selected':'')+'" onclick="typePick('+(i+1)+')">'+t+'</button>').join('')}
function selectPart(i){labStart(chosenType+1,Q.find(q=>q.lab===chosenType&&q.mid===i).id)}
