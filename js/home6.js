const Home6=(()=>{
  const grades={primary:['小学','观察与搭建','阶梯积木'],junior:['初中','投影与展开','柱锥塔'],high:['高中','空间关系与截面','交叉圆柱'],university:['大学','机械制图与零件','法兰盘']};
  let grade='',stage='grade';
  try{const g=JSON.parse(localStorage.getItem(SPATIAL_PREF_KEY))?.grade;if(Object.hasOwn(grades,g))grade=g;}catch{}
  const glyph={
    primary:'<path d="M5 13 20 5l15 8-15 8zM5 13v15l15 8 15-8V13M20 21v15"/>',
    junior:'<rect x="5" y="5" width="13" height="13"/><circle cx="28" cy="11.5" r="6.5"/><path d="M5 34h13L11 22zM22 24h13m-13 6h13"/>',
    high:'<path d="M5 29 19 4l16 25-15 7zM19 4l1 32M5 29l30 0M11 18l9 5 8-5"/>',
    university:'<ellipse cx="20" cy="12" rx="15" ry="7"/><ellipse cx="20" cy="12" rx="6" ry="3"/><path d="M5 12v15a15 7 0 0 0 30 0V12M5 21a15 7 0 0 0 30 0"/>'
  };
  function icon(k){return '<svg width="38" height="38" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">'+glyph[k]+'</svg>';}
  function choose(g){
    grade=g;stage='tasks';spatialState.grade=g;spatialState.gradeChosen=true;spSavePrefs();render();
  }
  function show(s){stage=s;go(9);}
  function tasks(){
    const junior=grade==='primary'||grade==='junior';
    const tabs=[
      ['实验','搭模型、看投影、研究截面','lab','experiment'],
      ['刷题','专项练习、模拟测验、错题','book','practice'],
      ['学习','知识速查、作图与 AI 答疑','grid','study'],
      ['作品','查看保存的模型或继续搭建','cube','saved']
    ];
    const items={
      tasks:tabs,
      experiment:[
        ['自由搭积木','拖入零件，点选表面继续搭建','cube','build'],
        ['组合体反推','画出三面轮廓，还原立体','grid','reverse'],
        ['展开与折叠','把立体展开成平面图','book','net'],
        ['截面探索','移动切平面，观察截面变化','lab','section'],
        ['方块实验','方块投影、约束与多解','cube','blocks'],
        ['机械零件库','查看内置零件，按零件选题','grid','parts']
      ],
      practice:[
        ...(junior?[['空间挑战','从投影与空间想象开始','clock','challenge']]:[]),
        ['专项练习','机械制图题库 · '+Q.length+' 题','book',0],['模拟测验','计时作答与试卷解析','clock',1],
        ['错题本','重做练习中出错的题目','list',2],['收藏夹','回顾标记过的题目','star',3],
        ...(!junior?[['空间挑战','限时空间推理','lab','challenge']]:[]),
        ['方块反推','按投影条件自由搭建','cube','voxel']
      ],
      study:[['知识速查','查概念、题号和知识点','book',4],['作图工坊','作图步骤与示范','grid',5],['AI 助教','提问、读资料、生成练习','ai',6],['机械零件库','按结构观察内置零件','cube','parts']]
    };
    return items[stage].map(([title,desc,i,a])=>`<button class="h6-choice" data-route="${a}"><b>${ic(i)}</b><span><strong>${title}</strong><small>${desc}</small></span><em>↗</em></button>`).join('');
  }
  function open(a){
    if(['experiment','practice','study'].includes(a))return show(a);
    if(a==='parts')return browseParts();
    if(['net','blocks','section','challenge','voxel'].includes(a)){
      go(7);if(mode===7)labTab(a==='blocks'?'build':a==='voxel'?'reverse':a);return;
    }
    if(['build','reverse','saved'].includes(a)){
      go(8);if(mode===8)Maker.open(a);return;
    }
    go(Number(a));
  }
  function render(){
    const first=stage==='grade',g=grade||'junior';
    const title={grade:'你在哪个学段？',tasks:'今天想做什么？',experiment:'动手做个实验',practice:'选择练习方式',study:'从哪里开始学？'}[stage];
    const cards=first?Object.entries(grades).map(([k,[name,desc]])=>`<button class="h6-choice" data-grade="${k}"><b>${icon(k)}</b><span><strong>${name}</strong><small>${desc}</small></span><em>→</em></button>`).join(''):tasks();
    $('app').innerHTML=`<section id="h6">
      <div class="h6-progress">${['选择学段','选择任务','进入工具'].map((t,i)=>`<span class="${i===(first?0:stage==='tasks'?1:2)?'now':''}"><i>0${i+1}</i> ${t}</span>`).join('<u></u>')}</div>
      <div class="h6-main"><div class="h6-intro">
      <div class="h6-tag">${first?'TRIVIEW　/　空间几何与工程制图':`<button onclick="Home6.show('${stage==='tasks'?'grade':'tasks'}')">← 返回</button>　${grades[g][0]} · ${grades[g][1]}`}</div>
      <h1>${title}</h1>
      <p>${first?'选择适合你的讲解方式。所有学段都可以使用完整的三视图工具。':stage==='practice'?'题库以机械制图为主，空间挑战和方块反推可直接上手。':'选择一项开始，随时可以回到首页切换。'}</p>
      <div class="h6-grid">${cards}</div>
      <div class="h6-continue">${first&&grade?`<button onclick="Home6.choose('${grade}')">继续上次的学段 · ${grades[grade][0]} →</button>`:''}<button onclick="Home6.open('build')">直接进入搭建台 ↗</button></div>
      </div>
      <aside class="h6-preview"><div><span>模型预览</span><span id="h6-count"></span></div>
      <canvas width="520" height="416" id="h6-object" aria-label="可拖动旋转的示例"></canvas>
      <div><span><strong id="h6-name"></strong><small>拖动旋转 · 点击箭头换一件</small></span><button aria-label="上一个模型" id="h6-prev">←</button><button aria-label="下一个模型" id="h6-next">→</button></div></aside></div></section>`;
    $('h6').onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.grade)choose(b.dataset.grade);
      if(b.dataset.route)open(b.dataset.route);
    };
    const cv=$('h6-object'),list=Object.keys(MakerCore.examples).slice(0,-1);
    let i=list.indexOf(grades[g][2]),a=.68,h=.48,drag;
    function draw(){
      if(!cv.isConnected)return;
      const parts=MakerCore.examples[list[i]],cen=Maker.center(parts),proj=Maker.camera(a,h,cen);
      makerRaster(cv,parts,proj,172/cen.r,-1,{joints:true});
      $('h6-name').textContent=list[i];$('h6-count').textContent='0'+(i+1)+' / 0'+list.length;
    }
    $('h6-prev').onclick=()=>{i=(i+list.length-1)%list.length;draw();};
    $('h6-next').onclick=()=>{i=(i+1)%list.length;draw();};
    cv.onpointerdown=e=>{drag=[e.clientX,e.clientY,a,h];cv.setPointerCapture(e.pointerId);};
    cv.onpointermove=e=>{if(drag){a=drag[2]+(e.clientX-drag[0])*.014;h=Math.max(-1.45,Math.min(1.45,drag[3]+(e.clientY-drag[1])*.014));draw();}};
    cv.onpointerup=cv.onpointercancel=()=>drag=null;
    draw();
  }
  return {render,show,choose,open};
})();
