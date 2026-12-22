'use strict';
// 反向三视图 MVP 纯逻辑回归：坐标/投影集合、显式约束、独立报错、非法操作与多解接受。
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert');
const root = path.resolve(__dirname, '..');
const ctx = { console }; vm.createContext(ctx);
for (const f of ['lab-core.js', 'lab-reverse-mvp.js']) vm.runInContext(fs.readFileSync(path.join(root, 'js', f), 'utf8'), ctx);
const C = vm.runInContext('LabCore', ctx), R = vm.runInContext('LabReverseMvp', ctx);
const cell = (x, y, z) => ({ x, y, z });
const clone = cells => C.clone(cells);
// 统一定义：x右，y后，z上；主视沿+y，俯视向下，左视从-x侧看并被水平镜像为“左→右=后→前”。
const one = [cell(1, 2, 0)], S = { nx: 4, ny: 4, nz: 4 };
const pf = C.projection(one, 'front', S).grid, pt = C.projection(one, 'top', S).grid, pl = C.projection(one, 'left', S).grid, pr = C.projection(one, 'right', S).grid;
assert.equal(pf[3][1], 1, '主视：列=x，行从上到下为高 z'); assert.equal(pt[1][1], 1, '俯视：列=x，上=后 y=4，下=前 y=1');
assert.equal(pl[3][1], 1, '左视：左→右 y 从大到小（镜像）'); assert.equal(pl[3][1], pr[3][2], '左视应等于右视水平镜像');
assert.equal(C.projection([cell(1, 2, 0), cell(1, 2, 0), cell(2, 0, 3)], 'front', S).grid.flat().reduce((a, b) => a + b, 0), 2, '同投影位置多个方块只计一格，集合去重');
assert.deepEqual(C.normalize([cell(2, 0, 3), cell(1, 2, 0), cell(2, 0, 3)], [4, 4, 4]), [cell(1, 2, 0), cell(2, 0, 3)], '整数坐标集合与输入顺序无关');
// 五道演示题数据有效；单立方体、直线、L形、前后遮挡的唯一合法模型。
for (const t of R.tasks) assert.equal(R.validateTask(t).ok, true, t.id + ' task metadata valid');
for (const id of ['single', 'line', 'lshape', 'occlusion']) { const e = R.enumerateValid(R.getTask(id)); assert.equal(e.ok, true); assert.equal(e.models.length, 1, id + ' 恰好一个合法模型'); const v = R.validateAnswer(R.getTask(id), e.models[0]); assert.equal(v.ok, true); assert.equal(v.projectionOk, true); assert.equal(v.constraintOk, true); }
const single = R.getTask('single'), oneModel = R.enumerateValid(single).models[0]; assert.deepEqual(oneModel, [cell(1, 1, 0)]);
const line = R.getTask('line'), lineModel = R.enumerateValid(line).models[0]; assert.deepEqual(lineModel, [cell(0, 0, 0), cell(1, 0, 0), cell(2, 0, 0)], '直线沿 x 三块');
const lmodel = R.enumerateValid(R.getTask('lshape')).models[0]; assert.deepEqual(lmodel, [cell(0, 0, 0), cell(1, 0, 0), cell(0, 0, 1)], 'L形：底层沿 x 两块 + 左端上方一块');
const occl = R.enumerateValid(R.getTask('occlusion')).models[0]; assert.deepEqual(occl, [cell(0, 0, 0), cell(0, 1, 0), cell(0, 2, 0)], '遮挡：沿 y 前后三块');
assert.equal(C.projection(occl, 'front', S).grid.flat().reduce((a, b) => a + b, 0), 1, '遮挡时主视图只出现一格');
// 多解：恰好 5 块的两个不同模型都通过；校验不读取/比较种子模型。
const multi = R.getTask('multi'), em = R.enumerateValid(multi); assert.equal(em.ok, true); assert.equal(em.models.length, 2, '恰好 5 块且按面连通时有两个不同合法模型');
const keySet = cells => cells.map(c => C.key(c.x, c.y, c.z)).sort().join(' ');
assert.notEqual(keySet(em.models[0]), keySet(em.models[1])); for (const m of em.models) { assert.equal(m.length, 5); assert.equal(C.connected(m), true); const r = R.validateAnswer(multi, m); assert.equal(r.ok, true); assert.equal(r.projectionOk, true); assert.equal(r.constraintOk, true); }
const alt = em.models.find(m => keySet(m) !== keySet(em.models[0])); assert.equal(R.validateAnswer(multi, clone(alt).reverse()).ok, true, '输入数组顺序不能影响合法判定');
// 只违反明示约束：把视觉外壳内 6 个可能位置都放上方块仍产生相同三视图，但数量不是 5；必须投影通过、约束失败并分开报告。
const eight = R.visualHull(multi); assert.equal(eight.length, 6); const q = R.validateAnswer(multi, eight);
assert.equal(q.ok, false); assert.equal(q.projectionOk, true); assert.equal(q.constraintOk, false); assert.equal(q.diffs.every(d => d.ok), true); assert.equal(q.constraints.find(c => c.type === 'count').ok, false); assert.match(q.summary, /投影全部吻合.*明示约束未满足/); assert.ok(q.constraints.some(c => c.message.includes('恰好 5 块')) && q.constraints.some(c => c.message.includes('当前 6 块')));
// 投影错误逐视图、逐格指出缺少/多出；空白模型给出缺失格而不是报错崩溃。
const two = clone(alt).slice(0, 3), wrong = R.validateAnswer(multi, two); assert.equal(wrong.ok, false); assert.equal(wrong.projectionOk, false); assert.equal(wrong.constraintOk, false); assert.ok(wrong.diffs.some(d => d.missing.length > 0)); assert.ok(wrong.diffs.some(d => d.messages.some(m => m.includes('当前缺少') && m.includes('位置：固定 x='))));
const extra = R.validateAnswer(single, [cell(1, 1, 0), cell(0, 0, 0)]); assert.equal(extra.projectionOk, false); assert.equal(extra.ok, false); assert.ok(extra.diffs.some(d => d.extra.length > 0) && extra.diffs.some(d => d.messages.some(m => m.includes('当前多出'))));
const blank = R.validateAnswer(single, []); assert.equal(blank.ok, false); assert.equal(blank.invalidTask, false); assert.equal(blank.projectionOk, false); assert.ok(blank.diffs.every(d => d.missing.length > 0)); assert.equal(blank.constraints.find(c => c.type === 'count').ok, false);
// 任意指定的视图组合：只用俯视图时，改变高度不可见但超出允许 z 仍违反明示范围；
const topOnly = R.createTask({ id: 'test-top', title: '组合测试', seed: [[0, 0, 0]], allowed: { minX: 0, maxX: 1, minY: 0, maxY: 1, minZ: 0, maxZ: 1 }, views: ['top'], constraints: {} });
assert.equal(R.validateTask(topOnly).ok, true); const lift = R.validateAnswer(topOnly, [cell(0, 0, 2)]); assert.equal(lift.ok, false); assert.equal(lift.projectionOk, true); assert.equal(lift.constraintOk, false); assert.ok(lift.constraints.find(c => c.type === 'range' && !c.ok).message.includes('超出允许范围'));
// 未声明的“连通”不得暗中判错：两张分离但投影一致的方块，不声明连通时应通过；声明后才单独失败。
const twoSeed = R.createTask({ id: 'test-two', title: '组合测试', seed: [[0, 0, 0], [2, 0, 0]], allowed: { minX: 0, maxX: 2, minY: 0, maxY: 2, minZ: 0, maxZ: 2 }, views: ['front'], constraints: { count: 2 } });
const disconnected = [cell(0, 0, 0), cell(2, 0, 0)]; assert.equal(C.connected(disconnected), false); assert.equal(R.validateAnswer(twoSeed, disconnected).ok, true, '未声明连通不得拒绝');
const connectedTask = R.createTask({ id: 'test-connected', title: '组合测试', seed: [[0, 0, 0], [2, 0, 0]], allowed: { minX: 0, maxX: 2, minY: 0, maxY: 2, minZ: 0, maxZ: 2 }, views: ['front'], constraints: { count: 2, connected: true } });
const connFail = R.validateAnswer(connectedTask, disconnected); assert.equal(connFail.ok, false); assert.equal(connFail.projectionOk, true); assert.equal(connFail.constraintOk, false); assert.equal(connFail.constraints.find(c => c.type === 'connected').ok, false);
const connectedOk = R.createTask({ id: 'test-connected-ok', title: '组合测试', seed: [[0, 0, 0], [0, 0, 1]], allowed: { minX: 0, maxX: 1, minY: 0, maxY: 1, minZ: 0, maxZ: 1 }, views: ['front'], constraints: { count: 2, connected: true } }); assert.equal(R.validateAnswer(connectedOk, [cell(0, 0, 0), cell(0, 0, 1)]).ok, true, '声明连通后按面相邻两块通过');
// 数量优化条件显式：count / minCount；数据缺失或自相矛盾时 invalidTask，不把用户模型判错。
assert.equal(R.validateAnswer(multi, [cell(0, 0, 0), cell(0, 0, 1)]).constraints.find(c => c.type === 'count').ok, false);
const minTask = R.createTask({ id: 'test-min', title: '组合测试', seed: [[0, 0, 0]], allowed: { minX: 0, maxX: 1, minY: 0, maxY: 1, minZ: 0, maxZ: 1 }, views: ['front'], constraints: { minCount: 2 } }); assert.equal(R.validateTask(minTask).ok, true); assert.equal(R.validateAnswer(minTask, [cell(0, 0, 0)]).constraints.find(c => c.type === 'minCount').ok, false); assert.equal(R.validateAnswer(minTask, [cell(0, 0, 0), cell(0, 0, 1)]).constraintOk, true);
const badMissing = { ...cloneTask(multi), targets: {} }, badResult = R.validateAnswer(badMissing, em.models[0]); assert.equal(R.validateTask(badMissing).ok, false); assert.equal(badResult.invalidTask, true); assert.equal(badResult.ok, false); assert.match(badResult.error, /缺少目标三视图|目标数据/);
const badContradict = cloneTask(single); badContradict.targets.front = Array.from({ length: 4 }, () => [0, 0, 0, 0]); const bc = R.validateTask(badContradict); assert.equal(bc.ok, false); assert.match(bc.error, /矛盾/);
const badCount = cloneTask(multi); badCount.constraints.count = 2; badCount.constraints.minCount = 3; assert.equal(R.validateTask(badCount).ok, false);
function cloneTask(t) { return JSON.parse(JSON.stringify(t)); }
// 非法操作：重叠、越界、超出题目允许范围都要拒绝；合法空位可添加。
assert.equal(R.checkPlacement([cell(1, 1, 0)], cell(1, 1, 0), R.FULL_ALLOWED).ok, false); assert.match(R.checkPlacement([cell(1, 1, 0)], cell(1, 1, 0), R.FULL_ALLOWED).reason, /禁止重复占用/);
assert.equal(R.checkPlacement([], cell(4, 0, 0), R.FULL_ALLOWED).ok, false); assert.match(R.checkPlacement([], cell(4, 0, 0), R.FULL_ALLOWED).reason, /超出 4×4×4/);
assert.equal(R.checkPlacement([], cell(2, 0, 0), multi.allowed).ok, false); assert.match(R.checkPlacement([], cell(2, 0, 0), multi.allowed).reason, /超出本题允许范围/);
assert.equal(R.checkPlacement([], cell(0, 0, 0), multi.allowed).ok, true);
const badModel = R.validateAnswer(multi, [cell(0, 0, 0), cell(0, 0, 0)]); assert.equal(badModel.invalidModel, true); assert.equal(badModel.ok, false); assert.ok(badModel.error.includes('重复占用格'));
console.log('反向三视图 MVP 纯逻辑通过：统一投影/左视镜像、单立方体/直线/L形/遮挡、多解接受异解、投影与约束分别反馈、范围/数量/最少/连通明示约束、缺失/矛盾题目与非法重叠。');
