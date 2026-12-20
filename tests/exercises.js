{
const assert=require('node:assert/strict');
const fs=require('node:fs');
const saveVector=(file,s)=>{
  assert(!/undefined|NaN|Infinity/.test(s),file);
  if(!process.env.ART_CHECK)return;
  fs.mkdirSync(process.env.ART_CHECK,{recursive:true});
  fs.writeFileSync(process.env.ART_CHECK+'/'+file+'.svg',s.includes('xmlns=')?s:s.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '));
};
assert.equal(new Set(Q.map(q=>q.id)).size,Q.length);
assert.equal(qnow().id,'T229');
assert.equal(scope(13).length,72);
assert.equal(drills.length,examPool.filter(q=>q.solution).length);
for(const f of corrections)for(const n of f.ids)assert(questionById(code(n)),f.title);
for(const q of Q){
  assert.match(q.id,/^T\d{3,}$/);
  assert(q.title&&q.topic&&q.why&&q.hint&&[1,2].includes(q.lv),q.id);
  assert(q.ref[0]>=4&&q.ref[1]>=q.ref[0]&&q.ref[1]<=408&&q.ref[2],q.id);
  assert(reference(q).endsWith(String(q.ref[1]+7)),q.id);
  if(q.std)assert(standards[q.std],q.id);
  assert.equal(examPool.includes(q),!q.extra);
  if(!q.lab&&!q.paint){
    assert.equal(q.opts.length,4,q.id);
    assert.equal(new Set(q.opts.map(String)).size,4,q.id);
    assert(Number.isInteger(q.answer)&&q.answer>=0&&q.answer<=3,q.id);
    if(q.a)assert.equal(String(q.opts[q.answer]),String(q.a),q.id);
  }
  if(q.figures){
    assert.equal(new Set(q.figures).size,4,q.id);
    q.figures.forEach((s,i)=>saveVector(q.id+'-opt'+i,s));
  }
  if(q.paint)assert(q.a.length===5&&q.a.every(v=>Number.isInteger(v)&&v>0&&v<=4));
  practice(0,q.id);
  assert.equal(qnow(),q,q.id);
  assert(!$('audit').innerHTML.includes('PDF'),q.id);
  assert(!$('app').innerHTML.includes('undefined'),q.id);
  const right=q.lab?q.key:q.paint?q.a.join(''):q.answer;
  if(q.lab){
    for(let j=0;j<4;j++)saveVector(q.id+'-v'+j,viewLab(q,j,q.lab===4&&j===objects[q.mid].j,false));
    if(q.lab!==4)for(const i of q.opts)saveVector(q.id+'-c'+i,cutSVG(q,i));
    if(q.lab===4)assert.equal(q.key,gMarks(q).map(a=>a[0]?'H':'V').join(''));
    if(q.lab===3)assert.equal(q.key,q.opts.slice().sort((a,b)=>objects[q.mid].S[1][a][0]-objects[q.mid].S[1][b][0]).join(''));
    if(q.lab<=2)assert(q.opts.includes(q.key));
  }else{
    saveVector(q.id,$('art').innerHTML);
    if(q.solution){
      assert(art[q.solution]&&art[q.solution]!==art[q.art],q.id);
      saveVector(q.id+'-fixed',diagram(q.solution));
    }
  }
  const wrong=q.lab===4?(right[0]==='H'?'V':'H')+right.slice(1):
    q.lab===3?right.split('').reverse().join(''):q.lab?q.opts.find(o=>o!==right):
    q.paint?'11111'===right?'22222':'11111':(right+1)%4;
  choose(wrong);submitQ();
  assert.equal(result,false,q.id);
  assert.equal(db.rec[q.id],0);
  openQ(idx);
  if(q.paint)q.a.forEach((v,i)=>cell(i,v));
  else if(q.lab===4)gMarks(q).forEach(([v],i)=>{labChange(i);if(v)labChange(i)});
  else if(q.lab===3)q.opts.forEach(labChange);
  else choose(right);
  submitQ();assert.equal(result,true,q.id);
  assert.equal(db.rec[q.id],1);
  assert($('audit').innerHTML.includes('PDF'),q.id);
  if(q.fixes)assert($('audit').innerHTML.includes('订正'),q.id);
  if(q.solution){assert(showFixed);swapPlate(false);assert(!showFixed);enlargePlate();assert($('modal').innerHTML.includes('订正图'));closeBox()}
  if(q.lab&&q.lab!==4){replay();closeBox()}
  if(!q.lab&&!q.paint)assert($('feedback').innerHTML.includes('正确答案 '+letter(order.indexOf(q.answer))),q.id);
  if(q.bounds){
    // 独立穷举每个 3×3 高度图，复核体素数的上下界。
    let [a,b,minimum,v]=q.bounds,low=99,high=0;
    function rec(i,row,col,s){
      if(i===9){
        if(String(row)===String(b)&&String(col)===String(a)){low=Math.min(s,low);high=Math.max(s,high)}
        return
      }
      let x=i%3,y=Math.floor(i/3);
      for(let z=0;z<=Math.min(a[x],b[y]);z++){
        let r=row.slice(),c=col.slice();r[y]=Math.max(r[y],z);c[x]=Math.max(c[x],z);
        if(x===2&&r[y]!==b[y]||y===2&&c[x]!==a[x])continue;
        rec(i+1,r,c,s+z);
      }
    }
    rec(0,[0,0,0],[0,0,0],0);
    assert.equal(minimum?low:high,v,q.id);
    assert.equal(+q.opts[q.answer],v);
  }
}
for(let c of [0,1,2,3,4,5,6,7,8,9,10,11,12,14]){
  for(let l of [0,1,2]){
    level=l;practice(c);
    assert(deck.length>0&&deck.every(q=>(!level||q.lv===level)&&scope(c).includes(q)));
  }
}
for(let seq of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]){
  labStart(4);
  for(let i=0;i<deck.length;i++){
    openQ(i);const q=qnow();
    order=seq.map(k=>q.opts[k]);answers();
    const ids=[...$('opts').innerHTML.matchAll(/onclick="labChange\((\d)\)"/g)].map(m=>+m[1]);
    assert.deepEqual(ids,order);
    assert(!completeLab(q,ids[0].toString().repeat(3)));
    ids.slice().sort((a,b)=>objects[q.mid].S[1][a][0]-objects[q.mid].S[1][b][0]).forEach(labChange);
    submitQ();assert(result);
  }
}
for(let kind=0;kind<4;kind++){
  for(let i=0;i<100;i++){
    const batch=newPaper(kind);
    assert.equal(new Set(batch).size,10);
    if(kind!==3){
      assert(batch.every(q=>examPool.includes(q)&&!q.extra));
      assert.equal(new Set(batch.map(q=>q.c)).size,10);
      assert.equal(batch.filter(q=>q.lv===2).length,[5,0,10][kind]);
    }else assert.equal(new Set(batch.map(q=>q.mid)).size,10);
  }
  go(1);paper=kind;start();
  for(let i=0;i<10;i++){
    openQ(i);const q=qnow();
    choose(q.lab?q.key:q.paint?q.a.join(''):q.answer);
    assert.equal($('feedback').innerHTML,'');assert.equal($('audit').innerHTML,'');
  }
  finish(true);assert(exam.every(e=>e.ok));openQ(0);assert($('audit').innerHTML.includes('PDF'));
}
go(1);start();finish(true);assert(exam.every(e=>!e.ok));go(2);assert(deck.length>=10);
go(0);practice(0,'T201');favorite();go(3);assert(deck.includes(questionById('T201')));
go(4);$('search').value='T229';findQ();assert($('results').innerHTML.includes('相同孔注法'));
practice(0,'T229');log4();assert($('modal').innerHTML.includes('T181'));closeBox();
chapterPicker();closeBox();shareQ();assert($('sharing').value.endsWith('#T229'));closeBox();
selectBook({files:[new Blob(['%PDF'],{type:'application/pdf'})].map(b=>Object.assign(b,{name:'test.pdf'}))});
assert(pdfButton(qnow()).includes('#page=19'));
unlinkBook();assert(!bookFile);clearTimeout(toastTimer);
assert(valid(JSON.parse(localStorage.getItem(key))));
const updated=Object.values(focusSets).flat();
assert.equal(updated.length,200);
assert.equal(new Set(updated).size,200);
for(let i=321;i<=520;i++)assert(updated.includes(questionById(code(i))));
for(let n of Object.keys(focusSets).map(Number)){
 level=0;practice(n);
 assert.equal(deck.length,focusSets[n].length);
 assert(valid(db));
 topicsPicker();closeBox();
}
go(5);
for(let i=0;i<boards.length;i++){
 workshop(i);assert($('app').innerHTML.includes(boards[i].title));
 for(let k=0;k<=3;k++){
  showStep(k);saveVector('W'+(i+1)+'-'+k,wsDrawing(i,k));
  assert.equal($('key51').innerHTML,wsKey(i,k));
 }
 wsScore(0,true);assert(wbState[i].score[0]);
 const el=$('canvas51');
 el.createSVGPoint=()=>({matrixTransform(){return this}});
 el.getScreenCTM=()=>({inverse(){}});
 const evt=(x,y)=>({clientX:x,clientY:y,button:0,pointerId:12,preventDefault(){}});
 for(let j of [0,1,2,3,4,6,7]){
  setPen(j);
  el.onpointerdown(evt(100,100));el.onpointermove(evt(200,200));el.onpointerup(evt(200,200));
  if(j===7)el.onpointerdown(evt(100,200));
 }
 assert.equal(wbState[i].ink.length,7);
 wsHistory(0);assert.equal(wbState[i].ink.length,6);
 wsHistory(1);assert.equal(wbState[i].ink.length,7);
 wsHistory(2);assert.equal(wbState[i].ink.length,0);
}
console.log('专题、画板、分步参考、撤销与重做通过');
console.log(Q.length+' 题，教材 '+examPool.length+'，辨错 '+drills.length+'，拓展 '+scope(12).length+'，异形 '+scope(13).length+'，勘误 '+corrections.length+' 组。');
}
