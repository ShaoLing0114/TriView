const Maker=(()=>{
  const M=MakerCore,G=ThreeGeometry,N=M.N,storeKey='triview.maker.6';
  const copy=v=>JSON.parse(JSON.stringify(v));
  let parts=copy(M.examples['柱锥塔']),sel=2,history=[],future=[],saved=[],page='build',tool='select',type='box';
  let yaw=.68,pitch=.51,zoom=1,hidden=true,joints=true,merge=false,unit=2;
  const strokes=[];
  let comparing=false,cadHits=[],target=M.masks(parts),solutions=null,choice=0,brush='paint',status='',persistent=true;
  try{
    const data=JSON.parse(localStorage.getItem(storeKey));
    if(data&&M.valid(data.parts)){
      parts=data.parts;sel=parts.length-1;
      if(Array.isArray(data.saved))saved=data.saved.filter(s=>s&&typeof s.name==='string'&&M.valid(s.parts)).slice(0,30);
      if(data.target?.length===768&&Array.isArray(data.target)&&data.target.every(b=>b===0||b===1))target=new Uint8Array(data.target);
    }
  }catch{}
  function saveAll(){
    try{localStorage.setItem(storeKey,JSON.stringify({parts,saved,target:[...target]}));persistent=true;}
    catch{persistent=false;toast('本地存储不可用，请导出模型。');}
  }
  function remember(a,i=a.length-1){
    if(!M.valid(a)){toast('部件需在 16 × 16 × 16 范围内，最多 64 件。');return false;}
    history.push(copy(parts));if(history.length>60)history.shift();
    parts=copy(a);sel=i;future=[];status='';saveAll();return true;
  }
  function step(a,b){if(a.length){status='';b.push(parts);parts=a.pop();sel=parts.length-1;saveAll();render();}}
  function center(a){
    if(!a.length)return {x:8,y:8,z:2,r:10};
    const span=['x','y','z'].map((k,i)=>{
      const l=Math.min(...a.map(p=>p[k])),h=Math.max(...a.map(p=>p[k]+p['wdh'[i]]));
      return [(l+h)/2,h-l];
    });
    return {x:span[0][0],y:span[1][0],z:span[2][0],r:Math.max(2,Math.hypot(...span.map(p=>p[1]))/2)};
  }
  function camera(a,h,cen){
    const u=Math.cos(a),v=Math.sin(a),s=Math.sin(h),t=Math.cos(h);
    return xyz=>{
      const x=xyz[0]-cen.x,y=xyz[1]-cen.y,z=xyz[2]-cen.z;
      return [u*x+v*y,s*(v*x-u*y)-t*z,t*(v*x-u*y)+s*z];
    };
  }
  const btn=(id,label,active=false,disabled=false)=>`<button data-act="${id}" class="${active?'m-on':''}" ${disabled?'disabled':''}>${label}</button>`;
  const opt=(k,map,v)=>`<select data-opt="${k}" aria-label="${k==='example'?'示例模型':'轴向'}">${Object.entries(map).map(([id,label])=>`<option value="${id}" ${id===v?'selected':''}>${label}</option>`).join('')}</select>`;
  const presets=()=>opt('example',{'':'载入示例…',...Object.fromEntries(Object.keys(M.examples).map(v=>[v,v]))},'');
  function name(p){return (p.cut?'挖孔 · ':'')+G.names[p.type];}
  function scene(){
    return `<div class="m-scene"><div class="m-flex"><b>立体模型</b><i></i>${btn('out','−')}${btn('in','＋')}${btn('reset','复位')}</div>
      <div class="m-canvas"><canvas width="560" height="504" id="m-iso" aria-label="立体搭建场景"></canvas><canvas width="560" height="504" id="m-ghost"></canvas></div>
      <small>${page==='reverse'?'拖动旋转候选 · 滚轮缩放':tool==='add'?'点面吸附或点底板放置 · 按 Esc 退出添加':tool==='move'?'拖动部件沿水平面移动 · 用 Z 调整高度':'拖动空白处旋转 · 点选部件 · 滚轮缩放'}</small></div>`;
  }
  function editor(){
    const p=parts[sel];
    return `<aside class="m-card"><div class="m-flex"><b>积木盒</b><i></i><label>边长 <input id="m-unit" type="number" min="1" max="16" value="${unit}"></label></div>
      <div class="m-library">${Object.entries(G.names).map(([k,t])=>`<button draggable="true" data-shape="${k}" class="${type===k&&tool==='add'?'m-on':''}"><canvas width="92" height="72"></canvas>${t}</button>`).join('')}</div>
      <small>拖入模型，或选一种积木再点放置位置。</small>
      <div class="m-flex"><b>部件 · ${parts.length}</b><i></i>${btn('duplicate','复制',false,!p)}${btn('delete','删除',false,!p)}</div>
      <div class="m-list">${parts.map((q,i)=>btn('sel'+i,(i+1)+' '+name(q),i===sel)).join('')}</div>
      ${p?`<div class="m-flex">${opt('axis',G.directions(p.type),p.axis)}${btn('cut',p.cut?'恢复实体':'设为挖孔',p.cut)}</div>
      <div class="m-fields">${M.fields.map((k,i)=>`<label>${['右 X','后 Y','底 Z','长','宽','高'][i]}<input type="number" data-param="${k}" min="${i<3?0:1}" max="16" value="${p[k]}"></label>`).join('')}</div>`:''}
      <small>位置取外包框起点。挖孔件会从全部实体扣除。</small></aside>`;
  }
  function comparePanel(){
    if(!comparing)return '';
    const actual=M.masks(parts);
    const items=Object.values(G.views).map((v,j)=>{
      let diff=0,rects='';
      for(let i=0;i<256;i++){
        const k=256*j+i;
        if(!target[k]&&!actual[k])continue;
        const color=actual[k]===target[k]?'#138474':target[k]?'#6697ed':'#ec702f';
        if(actual[k]!==target[k])diff++;
        rects+='<rect x="'+i%16+'" y="'+Math.floor(i/16)+'" width=".95" height=".95" fill="'+color+'"/>';
      }
      return '<div><svg viewBox="0 0 16 16">'+rects+'</svg><small>'+v+' · 差 '+diff+'</small></div>';
    });
    return '<div class="m-diff">'+items.join('')+'</div><small>绿色一致，蓝色待补，橙色多出。每次搭建后自动核对。</small>';
  }
  function views(){
    return `<aside class="m-card"><b>三视图 · 第一角</b><div class="m-views">${Object.entries(G.views).map(([k,v])=>`<div><small>${v}</small><canvas id="m-${k}" width="324" height="324" aria-label="${v}"></canvas></div>`).join('')}
      <div class="m-toggles">${btn('hidden','不可见线',hidden)}${btn('joints','交线高亮',joints)}${btn('merge','合并接缝',merge)}</div></div>
      <small>点选投影定位部件。橙色为接触或相贯边界，虚线为被遮挡的投影边。</small>
      ${btn('derive','用整组三视图反推 →',true,!parts.length)}
      ${btn('verify',comparing?'收起逐格对照':'核对上次反推条件',comparing)}
      ${comparePanel()}
      <small id="m-message" role="status">${status}</small></aside>`;
  }
  function cadPicker(){
    return '<select data-opt="cad" aria-label="机械零件轮廓"><option value="">机械零件库…</option>'+names.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')+'</select>';
  }
  function cadDetail(i){
    popup('原始工程图 · '+names[i],'<div class="m-cad">'+[0,2,1,3].map(j=>'<div><b>'+axisNames[j]+'</b>'+viewLab({mid:i,lab:5},j)+'</div>').join('')+'</div><p>原库矢量图保留真实线型。反推使用同一零件网格采样后的三面轮廓，细孔和内部结构可能不同。</p>');
  }
  function inverse(){
    const r=solutions?.results||[],q=r[choice];
    return `<div class="m-card"><div class="m-flex"><b>整图轮廓 · 16 × 16</b><i></i>${cadPicker()}${presets()}</div>
    <div class="m-flex">${btn('paint','涂格',brush==='paint')}${btn('erase','擦除',brush==='erase')}${btn('backstroke','撤销绘制',false,!strokes.length)}${btn('empty','清空')}${btn('derive','提取当前模型')}</div>
    <div class="m-views">${Object.values(G.views).map((v,i)=>`<div><small>${v}</small><canvas class="m-board" id="m-board${i}" width="320" height="320" aria-label="${v}轮廓"></canvas></div>`).join('')}
      <div class="m-toggles"><small>主、左视图下方为底面，俯视图下方为前。左视图从后向前。</small>${btn('solve','自动分件反推',true)}</div></div>
    <small>填满实体投影，通孔留白。按格心采样，细小特征可能消失。算法只读取三张网格。</small></div>
    <div class="m-card">${q?scene():'<div class="m-wait"><b>从三面轮廓还原立体</b><p>涂画三面或载入示例，点击自动分件反推。每个候选都会重新投影核对。</p></div>'}</div>
    <aside class="m-card">${solutions?cadHits.map(i=>btn('cad'+i,'原图对照 · '+names[i])).join(''):''}<b>候选方案 · ${r.length}</b>
      <div role="status">${solutions?.error||status||(!solutions?'尚未计算':!r.length?'轮廓可行，但未找到 64 件内的分解方案。':'所有候选均通过三面核对。结果不穷尽所有可能。')}</div>
      ${r.length?`<div class="m-results">${r.map((a,i)=>btn('result'+i,(i+1)+'　'+a.method+' · '+a.parts.length+' 件',choice===i)).join('')}</div>
        <small>${[...new Set(q.parts.map(name))].join(' / ')}</small>
        ${btn('apply','载入搭建台继续编辑',true)}${btn('challenge','清空模型，自己搭建')}`:''}
      <small>库匹配会比较已有组合。轮廓分件搜索柱锥、球和方块，网格分件保留可行空间。不同分件可能有相同外形。</small></aside>`;
  }
  function gallery(){
    return `<div class="m-card"><div class="m-flex"><b>我的作品 · ${saved.length} / 30</b><i></i>${btn('save','保存当前模型',true)}${btn('import','导入 JSON')}</div>
    <div class="m-gallery">${saved.map((a,i)=>`<div><canvas width="260" height="190"></canvas><b>${spEsc(a.name)}</b><small>${a.parts.length} 个部件</small><div class="m-flex">${btn('load'+i,'打开')}${btn('drop'+i,'删除')}</div></div>`).join('')||'<small>在搭建台点击「保存作品」即可保存独立副本。</small>'}</div></div>`;
  }
  function render(){
    $('app').innerHTML=`<section id="maker"><div class="m-flex m-title"><h1>三视图</h1>${btn('build','自由搭建',page==='build')}${btn('reverse','组合体反推',page==='reverse')}${btn('saved','作品库',page==='saved')}<i></i>${btn('legacy','分件参数')}${btn('blocks','方块练习')}</div>
    ${page==='build'?`<div class="m-flex m-bar">${presets()}${['select','add','move'].map((k,i)=>btn(k,['选择','添加','移动'][i],tool===k)).join('')}${btn('undo','撤销',false,!history.length)}${btn('redo','重做',false,!future.length)}${btn('clear','清空')}<i></i>${btn('import','导入')}${btn('export','导出')}${btn('save','保存作品',true)}</div>
     <div class="m-layout">${editor()}<div class="m-card">${scene()}<small>${persistent?'自动保存 · ':''}16 格空间　X 向右 / Y 向后 / Z 向上</small></div>${views()}</div>`:
     page==='reverse'?'<div class="m-layout m-inverse">'+inverse()+'</div>':gallery()}
     <input type="file" id="m-file" accept=".json" hidden></section>`;
    const root=$('maker');
    root.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.shape){type=b.dataset.shape;tool='add';render();}
      else if(b.dataset.act)act(b.dataset.act);
    };
    root.onchange=edit;
    if(page==='build'){
      root.querySelectorAll('[data-shape]').forEach(b=>{
        const p=M.part(b.dataset.shape,0,0,0,4,4,4);
        makerRaster(b.querySelector('canvas'),[p],camera(.67,.48,center([p])),10,-1);
        b.ondragstart=e=>{e.dataTransfer.setData('text/plain',b.dataset.shape);type=b.dataset.shape;};
      });
      draw(parts);
    }else if(page==='saved'){
      root.querySelectorAll('canvas').forEach((cv,i)=>{const a=saved[i].parts,c=center(a);makerRaster(cv,a,camera(.7,.5,c),88/c.r,-1);});
    }else{
      boards();
      if($('m-iso'))draw(solutions.results[choice].parts);
    }
  }

  function open(s){page=s;status='';render();}
  function solve(){
    choice=0;status='';comparing=false;solutions=M.solve(target);cadHits=solutions.results?MakerCAD.identify(target):[];
    for(const i of cadHits){
      const sample=MakerCAD.get(i);
      const a=[[0,1,2],[2,1,0],[1,2,0]].map(order=>M.partition(sample.cells,order)).sort((a,b)=>a.length-b.length)[0];
      if(M.valid(a)&&M.same(target,M.masks(a)))solutions.results.unshift({parts:a,method:'库采样 · '+names[i]});
    }
    saveAll();render();
  }
  function update(p){
    const a=parts.slice();a[sel]=p;remember(a,sel);render();
  }
  function act(id){
    const p=parts[sel];
    if(['build','reverse','saved'].includes(id))return open(id);
    if(['select','add','move'].includes(id)){tool=id;return render();}
    if(id.startsWith('cad'))return cadDetail(+id.slice(3));
    if(id==='legacy')return ThreeStudio.render();
    if(id==='blocks')return Home6.open('blocks');
    if(id==='undo')return step(history,future);
    if(id==='redo')return step(future,history);
    if(id==='in'||id==='out')zoom=Math.max(.45,Math.min(3.5,zoom*(id==='in'?1.2:1/1.2)));
    if(id==='reset'){zoom=1;yaw=.68;pitch=.51;}
    if(id==='clear'){remember([]);tool='add';}
    if(id==='hidden')hidden=!hidden;
    if(id==='joints')joints=!joints;
    if(id==='merge')merge=!merge;
    if(/^sel\d/.test(id)){sel=Number(id.slice(3));tool='select';}
    if(id==='cut'&&p)return update({...p,cut:!p.cut});
    if(id==='delete'&&p)remember(parts.filter((_,i)=>i!==sel));
    if(id==='duplicate'&&p){
      let q;
      for(const k of ['z','x','y'])for(const sign of [1,-1]){
        const t={...p,[k]:p[k]+sign*p[{x:'w',y:'d',z:'h'}[k]]};
        if(!q&&M.valid([t])&&!parts.some(a=>M.fields.every(f=>a[f]===t[f])))q=t;
      }
      if(q)remember([...parts,q]);else toast('相邻位置不足，请先缩小或移动部件。');
    }
    if(id==='save'){
      if(!parts.length)return toast('请先添加积木。');
      if(saved.length>=30)return toast('作品库已满，请先导出并移除旧作品。');
      const title=prompt('作品名称','模型 '+(saved.length+1));
      if(!title?.trim())return;
      saved.unshift({name:title.trim().slice(0,50),parts:copy(parts)});saveAll();
      if(persistent)toast('已保存到作品库');
    }
    if(id==='export')return spDownloadText('TriView6-'+spNowStamp()+'.json',JSON.stringify({version:6,parts},null,2));
    if(id==='import')return $('m-file').click();
    if(id.startsWith('load')){remember(saved[+id.slice(4)].parts);return open('build');}
    if(id.startsWith('drop')&&confirm('删除这个作品副本？')){saved.splice(+id.slice(4),1);saveAll();}
    if(id==='derive'){strokes.length=0;target=M.masks(parts);page='reverse';return solve();}
    if(id==='solve')return solve();
    if(id==='backstroke'&&strokes.length){target=strokes.pop();solutions=null;saveAll();}
    if(id==='empty'){strokes.push(target.slice());target.fill(0);solutions=null;saveAll();}
    if(id==='paint'||id==='erase')brush=id;
    if(id.startsWith('result'))choice=Number(id.slice(6));
    if(id==='apply'||id==='challenge'){
      comparing=id==='challenge';
      remember(id==='apply'?solutions.results[choice].parts:[]);tool=id==='apply'?'select':'add';return open('build');
    }
    if(id==='verify'){
      comparing=!comparing;
      const actual=M.masks(parts),counts=Object.values(G.views).map((v,j)=>v+'差 '+actual.slice(256*j,256*(j+1)).filter((x,i)=>x!==target[j*256+i]).length+' 格');
      status=!target.some(Boolean)?'请先输入反推条件。':M.same(actual,target)?'三个方向的网格投影全部符合。':counts.join('，');
    }
    render();
  }
  async function edit(e){
    const t=e.target,v=t.value,k=t.dataset.param,id=t.dataset.opt;
    if(t.id==='m-file'){
      try{
        const f=t.files[0];if(!f)return;
        if(f.size>100000)throw Error();
        const data=JSON.parse(await f.text());
        if(data.version!==6||!M.valid(data.parts))throw Error();
        if(!$('maker'))return;
        remember(data.parts);open('build');
      }catch{t.value='';toast('请使用 TriView 6 导出的有效模型 JSON。');}
      return;
    }
    if(t.id==='m-unit'){unit=Math.max(1,Math.min(16,Math.round(Number(v))));t.value=unit;return;}
    if(id==='cad'&&v!==''){strokes.length=0;target=MakerCAD.get(+v).mask.slice();return solve();}
    if(id==='example'&&v){
      if(page==='reverse'){strokes.length=0;target=M.masks(M.examples[v]);return solve();}
      comparing=false;remember(M.examples[v]);zoom=1;tool=parts.length?'select':'add';return render();
    }
    if(k||id==='axis'){
      const p={...parts[sel]};
      if(k)p[k]=v===''?NaN:Number(v);else p.axis=v;
      return update(G.fit(p,k));
    }
  }
  const point=(cv,e)=>{
    const b=cv.getBoundingClientRect();
    return [(e.clientX-b.left)*cv.width/b.width,(e.clientY-b.top)*cv.height/b.height];
  };
  function boards(){
    for(let j=0;j<3;j++){
      const cv=$('m-board'+j),ctx=cv.getContext('2d');
      function paint(){
        for(let i=0;i<256;i++){
          const k=j*256+i;
          ctx.fillStyle=solutions?.bad?.[k]?'#df5338':target[k]?'#118477':'#e9eff3';
          ctx.fillRect(i%16*20,Math.floor(i/16)*20,19,19);
        }
      }
      let last=null;
      function stroke(e){
        const [x,y]=point(cv,e).map(a=>Math.max(0,Math.min(15,Math.floor(a/20))));
        const [u,v]=last||[x,y],n=Math.max(1,Math.abs(x-u),Math.abs(y-v));
        for(let k=1;k<=n;k++)target[j*256+Math.round(v+(y-v)*k/n)*16+Math.round(u+(x-u)*k/n)]=brush==='paint'?1:0;
        last=[x,y];paint();
      }
      cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);strokes.push(target.slice());if(strokes.length>50)strokes.shift();solutions=null;status='';stroke(e);};
      cv.onpointermove=e=>{if(last)stroke(e);};
      cv.onpointerup=cv.onpointercancel=()=>{last=null;saveAll();render();};
      paint();
    }
  }
  function draw(a){
    const reverse=page==='reverse',cv=$('m-iso'),ghost=$('m-ghost'),ctx=ghost.getContext('2d');
    const c=center(a),sc=()=>zoom*214/Math.max(c.r,reverse?3:8);
    const at=(el,e)=>{const [x,y]=point(el,e).map(Math.floor);return x+y*el.width;};
    function paint(){
      const proj=camera(yaw,pitch,c),s=sc();
      makerRaster(cv,a,proj,s,reverse?-1:sel,{merge,joints});
      if(reverse)return;
      const bg=cv.getContext('2d');bg.save();bg.globalCompositeOperation='destination-over';bg.strokeStyle='#bfdbdc';
      const xy=(x,y)=>{const [u,v]=proj([x,y,0]);return [cv.width/2+u*s,cv.height/2+v*s];};
      for(let i=0;i<=N;i++){
        bg.beginPath();bg.moveTo(...xy(i,0));bg.lineTo(...xy(i,N));bg.moveTo(...xy(0,i));bg.lineTo(...xy(N,i));bg.stroke();
      }
      bg.fillStyle='#126b70';bg.font='bold 14px Arial';bg.fillText('X',...xy(16,0));bg.fillText('Y',...xy(0,16));bg.restore();
    }
    paint();
    if(!reverse)for(const k in G.views){
      const el=$('m-'+k);
      makerRaster(el,a,v=>G.project[k]([v[0]-c.x,v[1]-c.y,v[2]-c.z]),144/Math.max(c.r,2),sel,{line:true,hidden,joints,merge});
      el.onclick=e=>{const i=el.pick[at(el,e)];if(i>=0)act('sel'+i);};
    }
    function world(e,plane){
      const [x,y]=point(cv,e),s=sc(),u=(x-cv.width/2)/s,v=(y-cv.height/2)/s;
      const sn=Math.sin(pitch),cs=Math.cos(pitch),r=Math.cos(yaw),t=Math.sin(yaw);
      const z=plane==null?cv.xyzDepth[at(cv,e)]/s:(plane-c.z+v*cs)/sn;
      const f=v*sn+z*cs;
      return [c.x+u*r+f*t,c.y+u*t-f*r,c.z-v*cs+z*sn];
    }
    function proposed(e){
      const k=at(cv,e),id=cv.pick[k],hit=id>=0,pt=world(e,hit?null:0);
      if(!pt.every(Number.isFinite))return null;
      const coords=pt.map(t=>Math.max(0,Math.min(N-unit,Math.round(t-unit/2))));
      if(hit){
        const n=cv.normalAt(k),proj=camera(yaw,pitch,{x:0,y:0,z:0});
        const normal=[[1,0,0],[0,1,0],[0,0,1]].map(v=>LabNets.vec.dot(proj(v),n));
        const i=normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs)));
        coords[i]=Math.round(pt[i])-(normal[i]<0?unit:0);
      }else{
        if(pt.slice(0,2).some(v=>v<0||v>N))return null;
        coords[2]=0;
      }
      const p=M.part(type,...coords,unit,unit,unit);
      return M.valid([p])?p:null;
    }
    function preview(p){
      ctx.clearRect(0,0,ghost.width,ghost.height);
      if(p&&M.valid([p]))makerRaster(ghost,[p],camera(yaw,pitch,c),sc(),0);
    }
    function place(e){
      const p=proposed(e);preview(null);if(!p)return toast('请选择底板或有足够空间的表面。');
      if(parts.some(q=>q.type===p.type&&q.axis===p.axis&&!q.cut&&M.fields.every(k=>p[k]===q[k])))return toast('这里已有相同积木。');
      if(remember([...parts,p]))render();
    }
    let drag=null,frame=0;
    cv.ondragover=e=>{if(!reverse){e.preventDefault();preview(proposed(e));}};
    cv.ondrop=e=>{e.preventDefault();if(!reverse&&Object.hasOwn(G.names,e.dataTransfer.getData('text/plain'))){type=e.dataTransfer.getData('text/plain');tool='add';place(e);}};
    cv.onpointerleave=cv.ondragleave=()=>preview(null);
    cv.onpointerdown=e=>{
      cv.setPointerCapture(e.pointerId);
      const id=cv.pick[at(cv,e)],move=!reverse&&tool==='move'&&id>=0;
      drag={x:e.clientX,y:e.clientY,yaw,pitch,id,move,start:move?world(e,a[id].z):null};
    };
    cv.onpointermove=e=>{
      if(!drag){if(!reverse&&tool==='add')preview(proposed(e));return;}
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<4)return;
      drag.moved=true;
      if(drag.move){
        const p=a[drag.id],t=world(e,p.z);
        drag.next={...p,x:Math.round(p.x+t[0]-drag.start[0]),y:Math.round(p.y+t[1]-drag.start[1])};
        preview(drag.next);return;
      }
      preview(null);yaw=drag.yaw+dx*.012;pitch=Math.max(.1,Math.min(1.53,drag.pitch+dy*.012));
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(cv.isConnected)paint();});
    };
    cv.onpointercancel=()=>{drag=null;preview(null);};
    cv.onpointerup=e=>{
      const d=drag;drag=null;preview(null);
      if(!d||reverse)return;
      if(d.move&&d.next){sel=d.id;return update(d.next);}
      if(d.moved)return;
      if(tool==='add')return place(e);
      if(d.id>=0){sel=d.id;render();}
    };
    cv.onwheel=e=>{e.preventDefault();zoom=Math.max(.45,Math.min(3.5,zoom*(e.deltaY<0?1.1:1/1.1)));preview(null);paint();};
  }
  window.addEventListener?.('keydown',e=>{
    if(!$('maker')||page!=='build'||$('modal').open||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
    const id=e.ctrlKey?({z:e.shiftKey?'redo':'undo',y:'redo',d:'duplicate'})[e.key.toLowerCase()]:({Delete:'delete',Escape:'select'})[e.key];
    if(id){e.preventDefault();act(id);}
  });
  return {render,open,center,camera};
})();
