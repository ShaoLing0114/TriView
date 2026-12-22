'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const G=vm.runInNewContext(['lab-nets','three-views'].map(n=>fs.readFileSync(__dirname+'/../js/'+n+'.js','utf8')).join('\n')+';ThreeGeometry');
assert.equal(G.variants.length,35);
for(const v of G.variants){
  const p=G.fit({...v,x:-3,y:4,z:2,w:8,d:5,h:6});
  const mesh=G.mesh(p);
  for(const [i,k] of ['x','y','z'].entries()){
    const vals=mesh.vertices.map(a=>a[i]);
    assert.equal(Math.min(...vals),p[k]);
    assert.equal(Math.max(...vals),p[k]+p['wdh'[i]]);
  }
  const t=G.target(p);
  const matches=G.solve(t);
  assert.equal(matches.length,1,JSON.stringify(t));
  assert.equal(matches[0].type,p.type);
  assert.equal(matches[0].axis,p.axis);
  assert.equal(G.check([p],[t]).missing.length,0);
}
const a={type:'cylinder',axis:'z',x:2,y:1,z:0,w:4,d:4,h:6};
const b={...a,type:'cone'};
const t={x:2,y:1,z:0,w:4,d:4,h:6,front:'矩形',left:'矩形',top:'圆'};
assert.equal(G.solve(t)[0].type,'cylinder');
assert.equal(G.solve({...t,d:3}).length,0);
assert.equal(G.solve({...t,front:'圆'}).length,0);
assert.equal(G.solve({...t,front:'三角形↓',left:'三角形↓'})[0].axis,'-z');
const loose={...t,front:'',left:''};
assert.ok(G.solve(loose).length>1);
assert.equal(G.check([a,b],[loose,t]).missing.length,0);
assert.equal(G.check([a,b],[t,t]).missing.length,1);
assert.equal(G.check([a,b],[t]).extra,1);
assert.equal(G.check([{...a,x:1}],[t]).missing.length,1);
assert.equal(G.target({...b,axis:'y',h:4}).left,'三角形←');
assert.equal(G.project.left([0,4,3])[0],-4);
assert.equal(G.project.top([0,4,3])[1],-4);
console.log('三视图通过 35 种形体与轴向、轮廓反推、坐标镜像、多解、无解和组合核对');
