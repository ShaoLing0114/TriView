'use strict';
// 空间实验室纯几何回归：不启动浏览器。运行：node tests/lab-check.cjs
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(root, 'js/lab-core.js'), 'utf8'), ctx, { filename: 'lab-core.js' });
vm.runInContext(fs.readFileSync(path.join(root, 'js/lab-nets.js'), 'utf8'), ctx, { filename: 'lab-nets.js' });
vm.runInContext(fs.readFileSync(path.join(root, 'js/lab-section.js'), 'utf8'), ctx, { filename: 'lab-section.js' });
vm.runInContext(fs.readFileSync(path.join(root, 'js/lab-challenge.js'), 'utf8'), ctx, { filename: 'lab-challenge.js' });
const L = vm.runInContext('LabCore', ctx), N = vm.runInContext('LabNets', ctx), S = vm.runInContext('LabSection', ctx), C = vm.runInContext('LabChallenge', ctx);
const P = { nx: 3, ny: 3, nz: 3 };
const filled = (cells, view, size = P) => L.projection(cells, view, size).grid;

// 体素模型、坐标范围与法向投影。
assert.equal(JSON.stringify(L.normalize([{ x: 1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }]).map(c => L.key(c.x, c.y, c.z))), JSON.stringify(['0,0,0', '1,0,0']));
const stair = L.fromHeights([[1, 2, 0], [0, 2, 1], [0, 0, 0]]);
assert.equal(stair.length, 6); assert.equal(L.isStacked(stair), true); assert.equal(L.connected(stair), true);
assert.equal(L.add(L.clone(stair), 0, 0, 1), true); assert.equal(L.add(L.clone(stair), 0, 0, 0), false);
assert.equal(JSON.stringify(filled(stair, 'front')), JSON.stringify([[0, 0, 0], [0, 1, 0], [1, 1, 1]]));
assert.equal(JSON.stringify(filled(stair, 'top')), JSON.stringify([[0, 0, 0], [0, 1, 1], [1, 1, 0]]));
assert.equal(JSON.stringify(filled(stair, 'right')), JSON.stringify([[0, 0, 0], [1, 1, 0], [1, 1, 0]]));
assert.equal(JSON.stringify(filled(stair, 'left')), JSON.stringify(filled(stair, 'right').map(row => row.slice().reverse())));
assert.equal(L.floatingCells([{ x: 0, y: 0, z: 1 }]).length, 1);
let broken = L.normalize([{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }]); L.remove(broken, 0, 0, 0); assert.equal(L.connected(broken), false);

// 投影随模型改变；描述必须来自实际差分。
const h = [[2, 1, 0], [1, 3, 1], [0, 1, 2]], target = L.fromHeights(h), con = L.heightConstraints(h);
assert.equal(JSON.stringify(con.front), JSON.stringify([2, 3, 2])); assert.equal(JSON.stringify(con.right), JSON.stringify([2, 3, 2])); assert.equal(JSON.stringify(con.top), JSON.stringify([[1, 1, 0], [1, 1, 1], [0, 1, 1]]));
assert.equal(L.satisfies(target, con), true);
let after = L.clone(target); L.remove(after, 1, 1, 2); let d = L.compareConstraints(after, con);
assert(d.some(x => x.view === 'front' && x.index === 1 && x.expected === 3 && x.actual === 2), 'front-middle-column-low');
assert(d.some(x => x.view === 'right' && x.index === 1 && x.expected === 3 && x.actual === 2), 'right-middle-column-low');
assert.equal(L.describeChange(target, after).includes('正视图 −1 格'), true); assert.equal(L.describeChange(target, after).includes('右视图 −1 格'), true);
let topBroken = L.clone(target); L.remove(topBroken, 0, 1, 1); L.remove(topBroken, 0, 1, 0); let md = L.compareConstraints(topBroken, con);
assert(md.some(x => x.view === 'top' && x.expected === 1 && x.actual === 0), 'top-occupancy-missing');
let hole = L.clone(target); L.remove(hole, 1, 1, 1); let hd = L.compareConstraints(hole, con);
assert(hd.some(x => x.view === 'front' && x.expected === 3 && x.actual === 3 && x.message.includes('空缺')), 'front-hole-difference'); assert(hd.some(x => x.view === 'right' && x.message.includes('空缺')), 'right-hole-difference');

// 二维反推：穷举、多解/唯一/无解、数量过滤，不以预设模型判错。
const all = L.enumerateHeights(con);
assert.equal(all.total, 25); assert.equal(all.solutions.length, 25); assert.equal(all.truncated, false);
for (const sol of all.solutions) { const c = L.fromHeights(sol); assert.equal(L.satisfies(c, con), true, 'candidate ' + JSON.stringify(sol)); }
assert(all.solutions.some(sol => JSON.stringify(sol) === JSON.stringify(h)));
const unique = L.enumerateHeights(L.heightConstraints([[0, 0, 0], [0, 2, 0], [0, 0, 0]])); assert.equal(unique.total, 1);
const none = L.enumerateHeights({ size: 3, front: [3, 0, 0], right: [1, 0, 0], top: [[1, 0, 0], [0, 0, 0], [0, 0, 0]] }); assert.equal(none.total, 0); assert(none.reason.includes('正视图第 1 列'));
const empty = L.enumerateHeights({ size: 3, front: [0, 0, 0], right: [0, 0, 0], top: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] }); assert.equal(empty.total, 1);
const counts = L.candidateCounts(all.solutions); assert.equal(counts.min, 11); assert.equal(counts.max, 15);
const exact = L.candidatesWithCount(all.solutions, 12); assert(exact.length > 0); assert(exact.every(s => L.candidateCost(s) === 12));
assert.equal(L.candidatesWithCount(all.solutions, 99).length, 0);

// 展开 / 折叠：真实面拓扑与刚体铰链，不靠缩放出动画。
for (const kind of Object.keys(N.SHAPES)) {
  const net = N.get(kind, 0), err = N.closureError(net);
  assert(err < 1e-8, kind + ' closure error ' + err);
  const flat = N.positionsAt(net, 0);
  for (const id in flat) for (const p of flat[id]) assert(Math.abs(p[2]) < 1e-8, kind + ' flat z ' + p[2]);
  const mid = N.positionsAt(net, 0.37); let maxZ = 0; for (const id in mid) for (const p of mid[id]) maxZ = Math.max(maxZ, Math.abs(p[2])); assert(maxZ > 0.05, kind + ' mid-state must leave plane');
  const area = pts => { let a = [0, 0, 0]; for (let i = 0; i < pts.length; i++) a = N.vec.add(a, N.vec.cross(pts[i], pts[(i + 1) % pts.length])); return N.vec.len(a) / 2; };
  const fmap = Object.fromEntries(net.geo.faces.map(f => [f.id, f]));
  for (const id of net.order) assert(Math.abs(area(mid[id]) - area(net.flat[id])) < 1e-8, kind + ' rigid face area ' + id);
  // 每个子面都与父面共享两个真实顶点，铰链位置就是该公共棱。
  for (const id of net.order) if (id !== net.root) { const hh = net.hinges[id]; assert(hh && net.order.includes(hh.parent)); assert.equal(hh.u.every(Number.isFinite), true); }
}
assert.equal(JSON.stringify(N.get('cube', 0).flatAdjacency.bottom.slice().sort()), JSON.stringify(['side0', 'side1', 'side2', 'side3']));
assert.equal(JSON.stringify(N.get('cube', 0).foldedAdjacency.top.slice().sort()), JSON.stringify(['side0', 'side1', 'side2', 'side3']));
const cube0 = N.get('cube', 0), cube1 = N.get('cube', 1); assert.notEqual(cube0.parent.top, cube1.parent.top); assert(cube0.variant !== cube1.variant); assert(cube0.flat.top[0].join(',') !== cube1.flat.top[0].join(','));
for (const kind of ['cube', 'cuboid', 'triPrism', 'quadPrism', 'cylinder', 'cone']) { const meta = N.meta(N.get(kind, 0)); assert.equal(meta.exact, ['cylinder', 'cone'].includes(kind) ? false : true, kind + ' exact flag'); if (!meta.exact) assert(meta.text.includes('近似展开') && meta.text.includes('理想')); }
assert.equal(N.nameOf('cylinder'), '圆柱');
// 动态截面：真实棱交点、半体裁剪、封口与近似标注。
const cubeGeo = N.get('cube', 0).geo, oblique = S.planeFromControls(cubeGeo, 35, 45, 50), obliqueSec = S.sectionPolygon(cubeGeo, oblique);
assert.equal(obliqueSec.length, 6); assert(S.polygonArea(obliqueSec) > 5); for (const p of obliqueSec) assert(Math.abs(p[0] * oblique.n[0] + p[1] * oblique.n[1] + p[2] * oblique.n[2] - oblique.d) < 1e-8);
assert.equal(S.sectionPolygon(cubeGeo, S.planeFromControls(cubeGeo, 0, 90, 50)).length, 4); assert(Math.abs(S.polygonArea(S.sectionPolygon(cubeGeo, S.planeFromControls(cubeGeo, 0, 90, 50))) - 4) < 1e-8);
assert.equal(S.sectionPolygon(cubeGeo, S.planeFromControls(cubeGeo, 0, 0, 50)).length, 4);
assert.equal(S.sectionPolygon(N.get('triPrism', 0).geo, S.planeFromControls(N.get('triPrism', 0).geo, 30, 90, 50)).length, 3);
const cylSec = S.sectionPolygon(N.get('cylinder', 0).geo, S.planeFromControls(N.get('cylinder', 0).geo, 30, 90, 50)); assert.equal(cylSec.length, 24); assert.equal(S.classify(N.get('cylinder', 0).geo, cylSec, 'cylinder').approximate, true);
assert.equal(S.sectionPolygon(N.get('cylinder', 0).geo, S.planeFromControls(N.get('cylinder', 0).geo, 0, 0, 50)).length, 4);
const coneSec = S.sectionPolygon(N.get('cone', 0).geo, S.planeFromControls(N.get('cone', 0).geo, 25, 35, 50)); assert(coneSec.length >= 3); assert.equal(S.classify(N.get('cone', 0).geo, coneSec, 'cone').approximate, true);
const split = S.splitSolid(cubeGeo, oblique); assert(split.section.length === 6 && split.negative.length > 6 && split.positive.length > 6);
for (const [side, arr] of [['negative', split.negative], ['positive', split.positive]]) for (const poly of arr) for (const p of poly.pts) { const s = p[0] * oblique.n[0] + p[1] * oblique.n[1] + p[2] * oblique.n[2] - oblique.d; if (poly.cap) assert(Math.abs(s) < 1e-7, 'cap-on-plane'); else if (side === 'negative') assert(s <= 1e-7, 'negative-clipped'); else assert(s >= -1e-7, 'positive-clipped'); }
const wholeScene = S.scenePolygons(cubeGeo, oblique, 'whole'), ghostScene = S.scenePolygons(cubeGeo, oblique, 'ghost'), negScene = S.scenePolygons(cubeGeo, oblique, 'negative'), posScene = S.scenePolygons(cubeGeo, oblique, 'positive'), sepScene = S.scenePolygons(cubeGeo, oblique, 'separate');
assert.equal(wholeScene.polygons.length, cubeGeo.faces.length); assert.equal(ghostScene.polygons[0].opacity, .23); assert.equal(negScene.polygons.length, split.negative.length); assert.equal(posScene.polygons.length, split.positive.length); assert.equal(sepScene.polygons.length, split.negative.length + split.positive.length);
assert(S.renderScene(cubeGeo, oblique, 'whole').includes('sec-section-line')); assert(S.renderScene(cubeGeo, oblique, 'separate').includes('sec-cap')); assert(S.renderPlanar(obliqueSec, oblique).includes('sec-planar-shape'));
assert(S.renderPlanar([], oblique).includes('sec-empty'));
// 限时挑战题：随机体素真实投影，四个选项互异，干扰项差异可定位；搭建题的目标模型本身必满足约束。
for (let seed = 1; seed <= 80; seed++) {
  const r = C.rng(seed), p = C.projectionQuestion(r);
  assert(['front', 'top', 'right'].includes(p.view)); assert.equal(p.options.length, 4, 'four options seed ' + seed); assert.equal(new Set(p.options.map(g => JSON.stringify(g))).size, 4, 'unique options seed ' + seed);
  assert.equal(JSON.stringify(p.options[p.answer]), JSON.stringify(p.correctGrid)); assert.equal(p.correctGrid.length, 3); assert(p.cells.length >= 6 && C.randomModel(C.rng(seed)).cells.length >= 6);
  assert(L.satisfies(p.cells, L.heightConstraints(L.toHeights(p.cells, 3, 3))));
  for (let i = 0; i < 4; i++) { if (i === p.answer) assert.equal(C.diffGridMessages(p.options[i], p.correctGrid, p.view).length, 0); else assert(C.diffGridMessages(p.options[i], p.correctGrid, p.view).length > 0); }
  const b = C.buildQuestion(r); assert.equal(L.satisfies(b.cells, b.constraints), true);
}
const cycleSeeded = C.rng(77); assert.equal(C.cycleHeight(0), 1); assert.notEqual(JSON.stringify(C.nextQuestion(cycleSeeded, 0)), JSON.stringify(C.nextQuestion(C.rng(77), 1)));
console.log('空间实验室纯几何回归通过：投影、视图差异、25 个多解候选、唯一/无解、数量过滤、六个立体的刚体展开闭合、截平面求交/半体裁剪/近似标注，以及 80 组随机挑战题唯一选项与真实答案。');
