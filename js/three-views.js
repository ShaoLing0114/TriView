// Coordinate convention shared with LabReverseMvp. Each part occupies [x,x+w] × [y,y+d] × [z,z+h].
const ThreeGeometry = (() => {
  const names = {box:'长方体', cylinder:'圆柱', cone:'圆锥', frustum:'圆台', pyramid:'四棱锥',
    triPrism:'三棱柱', triPyramid:'三棱锥', hex:'六棱柱', sphere:'球'};
  const axes = {z:'向上 Z', x:'向右 X', y:'向后 Y','-z':'向下 −Z','-x':'向左 −X','-y':'向前 −Y'};
  const views = {front:'主视图', left:'左视图', top:'俯视图'};
  const dims = ['w','d','h'];
  const order = {z:[0,1,2], x:[2,0,1], y:[1,2,0]};
  const round = ['cylinder','cone','frustum'];
  function directions(type) {
    if (['box','sphere'].includes(type)) return {z:axes.z};
    if (['cylinder','hex','triPrism'].includes(type)) return {z:axes.z,x:axes.x,y:axes.y};
    return axes;
  }
  const variants = Object.keys(names).flatMap(type =>
    Object.keys(directions(type)).map(axis => ({type,axis})));
  function groups({type,axis}) {
    if (type === 'sphere') return [dims];
    if (round.includes(type)) return [dims.filter((_,i) => order[axis.slice(-1)][i] !== 2)];
    return [];
  }
  function fit(p, changed) {
    for (const keys of groups(p)) {
      const v = p[keys.includes(changed) ? changed : keys[0]];
      for (const k of keys) p[k] = v;
    }
    return p;
  }
  function mesh(p) {
    const {type,axis} = p;
    let vertices = [], faces = [];
    if (type === 'sphere') {
      for (let j=0;j<=24;j++) {
        const a = Math.PI*j/24;
        for (let i=0;i<48;i++) {
          const b = Math.PI*i/24, k = j*48+i, l = j*48+(i+1)%48;
          vertices.push([Math.cos(b)*Math.sin(a),Math.sin(b)*Math.sin(a),Math.cos(a)]);
          if (j) faces.push([k-48,l-48,l,k]);
        }
      }
    } else {
      const n = round.includes(type) ? 64 : type === 'hex' ? 6 : 0;
      const base = n ? Array.from({length:n},(_,i)=>[Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)])
        : type.startsWith('tri') ? LabNets.SHAPES.triPrism.make().vertices.slice(0,3)
        : LabNets.SHAPES.cube.make().vertices.slice(0,4);
      const count = base.length, taper = ['cone','pyramid','triPyramid'].includes(type) ? 0 : type === 'frustum' ? .5 : 1;
      // Centroid at the origin, including for triangular bases.
      vertices = base.map(([x,y])=>[x,y,0]).concat(base.map(([x,y])=>[x*taper,y*taper,1]));
      const ring = base.map((_,i)=>i);
      faces.push(ring);
      if (taper) faces.push(ring.map(i=>i+count));
      for (let i=0;i<count;i++) {
        const j = (i+1)%count;
        faces.push([i,j,j+count,i+count]);
      }
    }
    const min = [0,1,2].map(i=>Math.min(...vertices.map(v=>v[i])));
    const span = min.map((m,i)=>Math.max(...vertices.map(v=>v[i]))-m);
    return {faces, vertices:vertices.map(v=>order[axis.slice(-1)].map((k,i)=>{
      const u=(v[k]-min[k])/span[k];
      return [p.x,p.y,p.z][i]+(k===2&&axis.startsWith('-')?1-u:u)*p[dims[i]];
    }))};
  }

  // A normalized convex silhouette is independent of position and scale.
  const project = {front:([x,y,z])=>[x,-z,-y], left:([x,y,z])=>[-y,-z,-x], top:([x,y,z])=>[x,-y,z]};
  function hull(points) {
    const sorted = points.map(([x,y])=>[Math.round(x*1000),Math.round(y*1000)]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    function chain(list) {
      const out = [];
      for (const p of list) {
        while (out.length>1) {
          const a=out[out.length-2], b=out[out.length-1];
          if ((b[0]-a[0])*(p[1]-a[1]) > (b[1]-a[1])*(p[0]-a[0])) break;
          out.pop();
        }
        out.push(p);
      }
      return out.slice(0,-1);
    }
    return chain(sorted).concat(chain(sorted.reverse()));
  }
  const profiles = {};
  const signatures = variants.map(v=>{
    const points = mesh({...v,x:0,y:0,z:0,w:1,d:1,h:1}).vertices;
    const sig = {};
    for (const key in views) {
      const poly = hull(points.map(project[key]));
      const x = Math.min(...poly.map(a=>a[0])), y = Math.min(...poly.map(a=>a[1]));
      const path = poly.map(([u,v])=>[u-x,v-y]);
      let label;
      if (poly.length>8) label='圆';
      else if (poly.length===6) label=path[0][1]===0?'六边形 ↕':'六边形 ↔';
      else if (path.every(a=>a.every(b=>b===0||b===1000))) label='矩形';
      else {
        const tip = path.find(a=>a.some(b=>b>0&&b<1000));
        const arrow = tip[0]===0?'←':tip[0]===1000?'→':tip[1]===0?'↑':'↓';
        const offset = poly.length===3 && !tip.includes(500);
        label=(poly.length===3?(offset?'偏三角形':'三角形'):'梯形')+arrow;
        if (offset) label+=tip.includes(333)?' ⅓':' ⅔';
      }
      profiles[label]=path;
      sig[key]=label;
    }
    return {...v,sig};
  });
  function target(p) {
    const {x,y,z,w,d,h}=p;
    const match=signatures.find(v=>v.type===p.type&&v.axis===p.axis);
    return {x,y,z,w,d,h,...match.sig};
  }
  function solve(t) {
    return signatures.filter(v=>Object.keys(views).every(k=>!t[k]||t[k]===v.sig[k])
      && groups(v).every(keys=>keys.every(k=>t[k]===t[keys[0]])))
      .map(({type,axis})=>({type,axis,x:t.x,y:t.y,z:t.z,w:t.w,d:t.d,h:t.h}));
  }
  // Match parts without relying on creation order. Reassign a broad match
  // when a later target has stricter constraints.
  function check(model,targets) {
    const owner=new Map(), missing=[];
    const projected=model.map(target);
    function match(i,seen){
      const t=targets[i];
      for(let j=0;j<model.length;j++){
        if(seen.has(j)||!Object.keys(t).every(k=>t[k]===''||t[k]===projected[j][k]))continue;
        seen.add(j);
        if(!owner.has(j)||match(owner.get(j),seen)){owner.set(j,i);return true;}
      }
      return false;
    }
    targets.forEach((_,i)=>{if(!match(i,new Set()))missing.push(i+1);});
    return {missing,extra:model.length-owner.size};
  }
  return {names,axes,directions,views,variants,fit,mesh,project,profiles,target,solve,check};
})();

// Orthographic software depth buffer. The same triangles drive picking, shading and visible contours.
function threeRaster(canvas, parts, project, scale, active, lineOnly) {
  const {dot,cross,sub,norm}=LabNets.vec;
  const W=canvas.width,H=canvas.height,ctx=canvas.getContext('2d');
  const pixels=ctx.createImageData(W,H), depth=new Float32Array(W*H).fill(-Infinity);
  const ids=new Int16Array(W*H).fill(-1), face=new Int32Array(W*H);
  const normals=[], light=norm([-.4,-.65,1]);
  const palette=[[27,160,150],[239,155,66],[71,130,201],[155,111,199],[193,90,111]];
  parts.forEach(({vertices,faces},id)=>{
    const pts=vertices.map(v=>{
      const [u,vv,z]=project(v);
      return [W/2+scale*u,H/2+scale*vv,z*scale];
    });
    for (const f of faces) {
      const a=pts[f[0]], b=pts[f[1]], c=pts[f[2]];
      const N=norm(cross(sub(b,a),sub(c,a)));
      if (Math.abs(N[2])<1e-7) continue;
      if (N[2]<0) for(let i=0;i<3;i++) N[i]*=-1;
      const fn=normals.push(N)-1, intensity=.72+.35*dot(N,light);
      const color=lineOnly?(id===active?[214,244,238]:[246,250,251]):palette[id%palette.length].map(x=>x*intensity);
      for(let j=2;j<f.length;j++){
        const q=pts[f[j-1]],r=pts[f[j]];
        const ux=q[0]-a[0],uy=q[1]-a[1],vx=r[0]-a[0],vy=r[1]-a[1],det=ux*vy-uy*vx;
        if(Math.abs(det)<1e-7)continue;
        const x0=Math.max(0,Math.ceil(Math.min(a[0],q[0],r[0]))),x1=Math.min(W-1,Math.floor(Math.max(a[0],q[0],r[0])));
        const y0=Math.max(0,Math.ceil(Math.min(a[1],q[1],r[1]))),y1=Math.min(H-1,Math.floor(Math.max(a[1],q[1],r[1])));
        for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){
          const u=((x-a[0])*vy-(y-a[1])*vx)/det,v=((y-a[1])*ux-(x-a[0])*uy)/det;
          if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue;
          const z=a[2]+u*(q[2]-a[2])+v*(r[2]-a[2]), k=y*W+x;
          if(z<=depth[k])continue;
          depth[k]=z;ids[k]=id;face[k]=fn;
          pixels.data[k*4]=color[0];pixels.data[k*4+1]=color[1];pixels.data[k*4+2]=color[2];pixels.data[k*4+3]=255;
        }
      }
    }
  });
  for(let k=W+1;k<W*(H-1)-1;k++){
    if(ids[k]<0)continue;
    const reach=lineOnly?2:1;
    for(const l of [k-reach,k+reach,k-W*reach,k+W*reach]){
      if(ids[l]!==ids[k] || (face[l]!==face[k]&&dot(normals[face[l]],normals[face[k]])<.94)){
        pixels.data.set(ids[k]===active?[0,100,97,255]:[24,54,76,255],k*4);
        break;
      }
    }
  }
  ctx.putImageData(pixels,0,0);
  canvas.pick=ids;
}


const ThreeStudio = (() => {
  const G=ThreeGeometry, key='triview.three.workspace.v1';
  const piece=(type,x,y,z,w,d,h,axis='z')=>({type,x,y,z,w,d,h,axis});
  const examples={
    '柱锥塔':[piece('box',0,0,0,8,8,1),piece('cylinder',1,1,1,6,6,5),piece('cone',1,1,6,6,6,4)],
    '双柱支座':[piece('box',0,0,0,12,7,2),piece('cylinder',1,1,2,4,4,6),piece('hex',7,2,2,4,4,4)],
    '卧式轴':[piece('cylinder',0,0,0,3,8,8,'x'),piece('cylinder',3,2,2,7,4,4,'x'),piece('cone',10,2,2,3,4,4,'x')],
    '棱锥顶':[piece('box',0,0,0,6,6,4),piece('pyramid',0,0,4,6,6,4)],
    '单个部件':[piece('cylinder',0,0,0,4,4,6)]
  };
  const fields={w:'长 X',d:'宽 Y',h:'高 Z',x:'左端 X',y:'前端 Y',z:'底端 Z'};
  const min=k=>'wdh'.includes(k)?1:-1000;
  const clone=v=>JSON.parse(JSON.stringify(v));
  let model=clone(examples['柱锥塔']), targets=model.map(G.target), reverse=false, selected=0;
  let yaw=.65,pitch=.44,zoom=1, undo=[],redo=[], notice='';
  const list=()=>reverse?targets:model;
  let choices=[], candidates=[], preview=[];
  const state=()=>({model,targets,reverse,selected,choices});
  function valid(s){
    const check=(arr,isTarget)=>Array.isArray(arr)&&arr.length>0&&arr.length<=24&&arr.every(p=>p&&
      Object.keys(fields).every(k=>Number.isInteger(p[k])&&p[k]>=min(k)&&p[k]<=1000)&&
      (isTarget?Object.keys(G.views).every(k=>p[k]===''||Object.hasOwn(G.profiles,p[k])):
        G.variants.some(v=>v.type===p.type&&v.axis===p.axis)&&Object.keys(fields).every(k=>G.fit({...p})[k]===p[k])));
    return s&&typeof s.reverse==='boolean'&&check(s.model,false)&&check(s.targets,true)&&
      Number.isInteger(s.selected)&&s.selected>=0&&s.selected<(s.reverse?s.targets:s.model).length;
  }
  function restore(s){
    ({model,targets,reverse,selected}=s);
    choices=targets.map((_,i)=>{
      const j=s.choices?.[i];
      return Number.isInteger(j)&&j>=0?j:0;
    });
  }
  try {const s=JSON.parse(localStorage.getItem(key));if(valid(s))restore(s);}catch{}
  function save(){
    try{localStorage.setItem(key,JSON.stringify(state()));}
    catch{notice='浏览器无法保存，本次修改仅在当前页面有效。';}
  }
  function change(action){
    const old=clone(state());
    notice='';action();
    if(!valid(state())){restore(old);notice='尺寸或坐标超出范围，请缩小尺寸或移动部件。';}
    else{undo.push(old);if(undo.length>60)undo.shift();redo=[];save();}
    render();
  }
  function step(from,to){
    if(!from.length)return;
    to.push(clone(state()));restore(from.pop());notice='';save();render();
  }
  const label=p=>G.names[p.type]+(['sphere','box'].includes(p.type)?'':' · '+G.axes[p.axis]);
  const options=(map,current)=>Object.entries(map).map(([v,t])=>`<option value="${v}" ${v===current?'selected':''}>${t}</option>`).join('');
  const btn=(id,title,off=false,cls='')=>`<button class="${cls}" data-do="${id}" ${off?'disabled':''}>${title}</button>`;
  function selector(k,title,map,value){
    return `<label>${title}<select data-key="${k}">${options(map,value)}</select></label>`;
  }
  function outline(k,p){
    const poly=G.profiles[p[k]];
    if(!poly)return '<span>不限轮廓</span>';
    const w=k==='left'?p.d:p.w,h=k==='top'?p.d:p.h;
    return `<svg viewBox="-0.2 -0.2 ${w+.4} ${h+.4}"><polygon points="${poly.map(([x,y])=>[x*w/1000,y*h/1000].join(',')).join(' ')}" fill="#d3f2ed" stroke="#08756b" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function compute(){
    if(!reverse){preview=model;return;}
    candidates=targets.map(G.solve);
    choices=candidates.map((a,i)=>Math.min(choices[i]||0,Math.max(0,a.length-1)));
    preview=candidates.every(a=>a.length)?candidates.map((a,i)=>a[choices[i]]):[];
  }
  function reversePanel(p){
    const total=candidates.reduce((n,a)=>n*BigInt(a.length),1n);
    const bad=candidates.flatMap((a,i)=>a.length?[]:[i+1]);
    const shapes={'':'不限轮廓'};
    for(const k in G.profiles)shapes[k]=k;
    return `<div class="tv-profiles">${Object.keys(G.views).map(k=>
      `<div>${selector(k,G.views[k],shapes,p[k])}<div class="tv-outline">${outline(k,p)}</div></div>`).join('')}</div>
      <p role="status">${total ? '满足约束的组合共 <b>'+total+'</b> 种。' : '部件 '+bad.join('、')+' 无解。请核对轮廓方向、圆底直径和球的三个尺寸。'}</p>
      ${candidates[selected].length?selector('candidate','本部件候选',candidates[selected].map(label),String(choices[selected])):''}
      ${btn('apply','用候选搭模型',!total,'primary')}
      <small>按部件分别给出外轮廓，尺寸和位置共用 XYZ 坐标。忽略内部棱线，可用“不限轮廓”查看多解。仅匹配库中形体，不限制部件相交。</small>`;
  }
  function render(){
    compute();
    const p=list()[selected];
    $('app').innerHTML=`<section id="tv-studio">
      <div class="tv-row tv-head"><button onclick="Maker.render()">← 搭建台</button><h1>分件参数</h1>
        ${btn('build','搭模型',false,!reverse?'primary':'')}${btn('reverse','反推三视图',false,reverse?'primary':'')}
        ${btn('blocks','方块练习')}<span></span>${btn('undo','撤销',!undo.length)}${btn('redo','重做',!redo.length)}
      </div>
      <div class="tv-layout">
       <aside class="tv-panel">
        <div class="tv-row"><strong>${reverse?'轮廓条件':'组合部件'}</strong><select aria-label="载入示例" data-key="example"><option value="">载入示例…</option>${options(Object.fromEntries(Object.keys(examples).map(n=>[n,n])),'')}</select></div>
        <div class="tv-list">${list().map((q,i)=>btn('pick'+i,(i+1)+' '+(reverse?(candidates[i].length+' 个候选'):label(q)),false,i===selected?'current':'')).join('')}</div>
        <div class="tv-row">${btn('add','＋ 添加',list().length>=24)}${btn('copy','复制',list().length>=24)}${btn('remove','删除',list().length===1)}</div>
        ${reverse?'':`<div class="tv-row">${selector('type','形体',G.names,p.type)}${['sphere','box'].includes(p.type)?'':selector('axis','轴向',G.directions(p.type),p.axis)}</div>`}
        <div class="tv-fields">${Object.entries(fields).map(([k,t])=>`<label>${t}<input type="number" data-key="${k}" min="${min(k)}" max="1000" value="${p[k]}"></label>`).join('')}</div>
        ${reverse?reversePanel(p):`<small>X 向右，Y 向后，Z 向上。坐标为外包框起点。圆底直径、球径自动联动。圆台顶径为底径的一半。</small>
        ${btn('derive','从当前模型提取反推条件',false,'primary')}`}
        ${btn('check','核对搭建模型与反推条件')}
        <small role="status">${notice||'自动保存在本机浏览器 · 最多 24 个部件'}</small>
       </aside>
       <div class="tv-panel tv-scene">
        <div class="tv-row"><strong>${reverse?'候选预览':'立体模型'}</strong><span></span>${btn('out','缩小')}${btn('in','放大')}${btn('reset','复位')}</div>
        ${preview.length?`<canvas id="tv-iso" width="660" height="660" aria-label="可旋转的立体模型"></canvas>
        <small>拖动旋转 · 点选部件 · 滚轮缩放</small>`:'<p>修正无解的部件后显示组合模型。</p>'}
       </div>
       <div class="tv-panel"><strong>第一角画法</strong><div class="tv-views">
       ${preview.length?Object.entries(G.views).map(([k,v])=>`<figure><figcaption>${v}</figcaption><canvas id="tv-${k}" width="420" height="420" aria-label="${v}"></canvas></figure>`).join(''):''}
       <small>三面同尺度<br>左视从后到前<br>浅绿为选中部件的可见面</small></div>
       <small>显示可见轮廓和接缝，曲面采用网格近似。反推条件按单件提取，遮挡不丢失部件。</small>
       </div>
      </div></section>`;
    const root=$('tv-studio');
    root.onclick=e=>{const b=e.target.closest('button[data-do]');if(b)act(b.dataset.do);};
    root.onchange=e=>{if(e.target.dataset.key)edit(e.target.dataset.key,e.target.value);};
    if(preview.length)draw();
  }


  function edit(k,v){
    if(k==='candidate'){change(()=>{choices[selected]=Number(v);});return;}
    if(k==='example'&&!v)return;
    change(()=>{
      const p=list()[selected];
      if(k==='example'){
        if(reverse)targets=examples[v].map(G.target);
        else model=clone(examples[v]);
        selected=0;if(reverse)choices=[];return;
      }
      if(k in fields){
        if(!v||!Number.isInteger(Number(v))){notice='请填写整数。';return;}
        p[k]=Number(v);
      }else p[k]=v;
      if(!reverse){
        if(!Object.hasOwn(G.directions(p.type),p.axis))p.axis='z';
        G.fit(p,k);
      }else choices[selected]=0;
    });
  }
  function act(id){
    if(id==='check'){
      const {missing,extra}=G.check(model,targets);
      notice=missing.length||extra?
        (missing.length?'条件 '+missing.join('、')+' 未匹配，请检查轮廓、尺寸与坐标。':'')+
        (extra?'模型有 '+extra+' 个未匹配部件。':''):'搭建模型符合全部反推条件。';
      render();return;
    }
    if(id==='blocks'){go(7);labTab(reverse?'reverse':'build');return;}
    if(id==='undo')return step(undo,redo);
    if(id==='redo')return step(redo,undo);
    if(id.startsWith('pick')){selected=Number(id.slice(4));save();render();return;}
    if(['in','out','reset'].includes(id)){
      if(id==='reset'){yaw=.65;pitch=.44;zoom=1;}
      else zoom=Math.max(.35,Math.min(4,zoom*(id==='in'?1.2:1/1.2)));
      if(preview.length)paintIso();
      return;
    }
    if(id==='build'||id==='reverse'){
      reverse=id==='reverse';selected=0;notice='';save();render();return;
    }
    change(()=>{
      const a=list();
      if(id==='derive'){targets=model.map(G.target);choices=[];reverse=true;}
      if(id==='apply'){model=clone(preview);reverse=false;}
      if(id==='remove'){a.splice(selected,1);if(reverse)choices.splice(selected,1);selected=Math.max(0,selected-1);}
      if(id==='copy'||id==='add'){
        const p=a[selected], q=id==='copy'?{...p}:piece('box',p.x,p.y,p.z,3,3,3);
        q.z=p.z+p.h;
        a.push(reverse&&id==='add'?G.target(q):q);selected=a.length-1;
      }
    });
  }
  let meshes=[],radius=1;
  function paintIso(){
    const c=$('tv-iso');if(!c)return;
    const u=Math.cos(yaw),v=Math.sin(yaw),s=Math.sin(pitch),t=Math.cos(pitch);
    threeRaster(c,meshes,([x,y,z])=>[u*x+v*y,s*(v*x-u*y)-t*z,t*(v*x-u*y)+s*z],295*zoom/radius,selected,false);
  }
  function draw(){
    const bounds=['x','y','z'].map((k,i)=>{
      const low=Math.min(...preview.map(p=>p[k])),high=Math.max(...preview.map(p=>p[k]+p['wdh'[i]]));
      return {center:(low+high)/2,size:high-low};
    });
    radius=Math.hypot(...bounds.map(b=>b.size))/2;
    meshes=preview.map(p=>{
      const m=G.mesh(p);
      m.vertices=m.vertices.map(v=>v.map((a,i)=>a-bounds[i].center));
      return m;
    });
    const scale=366/Math.max(...bounds.map(b=>b.size));
    for(const k in G.views)threeRaster($('tv-'+k),meshes,G.project[k],scale,selected,true);
    paintIso();
    const c=$('tv-iso');
    let drag=null,frame=0;
    c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,yaw,pitch,moved:false};};
    c.onpointermove=e=>{
      if(!drag)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)<3&&!drag.moved)return;
      drag.moved=true;yaw=drag.yaw+dx*.012;pitch=Math.max(-1.56,Math.min(1.56,drag.pitch+dy*.012));
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;paintIso();});
    };
    c.onpointercancel=()=>{drag=null;};
    c.onpointerup=e=>{
      if(drag&&!drag.moved){
        const b=c.getBoundingClientRect(),i=c.pick[Math.floor((e.clientY-b.top)*c.height/b.height)*c.width+Math.floor((e.clientX-b.left)*c.width/b.width)];
        if(i>=0){selected=i;save();render();}
      }
      drag=null;
    };
    c.onwheel=e=>{e.preventDefault();act(e.deltaY<0?'in':'out');};
  }
  return {render};
})();
