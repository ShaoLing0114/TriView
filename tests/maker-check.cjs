'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict');
const run=s=>vm.runInThisContext(s);
for(const k of ['assets/parts','js/lab-nets','js/three-views','js/maker-core','js/maker-cad','js/maker-render'])
  run(fs.readFileSync(path.resolve(__dirname,'..',k+'.js'),'utf8'));
const M=run('MakerCore'),C=run('MakerCAD'),draw=run('makerRaster');
let count=0;
function check(m){
  const r=M.solve(m.slice());
  assert.ok(r.results?.length,r.error);
  for(const q of r.results){
    assert.ok(M.valid(q.parts));assert.ok(M.same(M.masks(q.parts),m));count++;
  }
  return r.results;
}
for(const a of Object.values(M.examples))if(a.length)check(M.masks(a));
for(let i=0;i<18;i++){
  const m=C.get(i).mask;
  assert.deepEqual([...C.identify(m)],[i]);check(m);
}
const translated=k=>M.examples[k].map(p=>({...p,z:p.z+1}));
assert.ok(check(M.masks(translated('通孔座'))).some(r=>r.parts.some(p=>p.type==='cylinder'&&p.cut)));
const amb=check(M.masks(translated('双柱支座')));
assert.ok(amb.some(r=>r.parts.filter(p=>p.type==='cylinder').length===2));
assert.ok(amb.some(r=>r.parts.every(p=>p.type==='box')));
const tower=[M.part('box',1,1,0,12,12,2),M.part('cylinder',4,4,2,6,6,5),M.part('cone',4,4,7,6,6,6)];
assert.ok(check(M.masks(tower)).some(r=>r.parts.map(p=>p.type).join()==='box,cylinder,cone'));
const bad=new Uint8Array(768);bad[128]=1;assert.equal(M.solve(bad).bad[128],1);
assert.ok(M.solve(new Uint8Array(768)).error);
assert.equal(M.valid([M.part('box',15,0,0,3,1,1)]),false);
const mock={width:160,height:160,getContext:()=>({createImageData:()=>({data:new Uint8ClampedArray(160*160*4)}),putImageData:({data})=>mock.output=data})};
const top=([x,y,z])=>[x-8,8-y,z],front=([x,y,z])=>[x-8,4-z,-y];
const seat=M.examples['通孔座'];
assert.equal(draw(mock,seat,top,9,-1).ids[80*160+80],-1);
assert.equal(draw(mock,[seat[0],{...seat[1],z:2,h:4}],top,9,-1).depth[80*160+80],18);
draw(mock,seat,front,9,-1,{line:true,hidden:true});const dash=mock.output;
draw(mock,seat,front,9,-1,{line:true,hidden:false});assert.ok(mock.output.some((c,i)=>c!==dash[i]));
draw(mock,M.examples['交叉圆柱'],front,9,-1,{joints:true});const joint=mock.output;
draw(mock,M.examples['交叉圆柱'],front,9,-1,{joints:false});assert.ok(mock.output.some((c,i)=>c!==joint[i]));
console.log('9 examples, 18 CAD parts, 3 custom assemblies, '+count+' validated decompositions; contradictions, bores, hidden edges and joints passed.');
