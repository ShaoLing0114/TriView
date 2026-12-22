/*
 * TriView · 反向三视图 MVP（纯逻辑）
 * 单位立方体、x 向右 / y 向后 / z 向上；主视沿 +y，俯视沿 -z，左视沿 +x。
 * 不保存任何“唯一标准三维答案”：校验只比较从作答模型重新计算出的投影与题目明示约束。
 */
const LabReverseMvp = (() => {
  'use strict';
  const SIZE = { nx: 4, ny: 4, nz: 4 };
  const VIEW_ORDER = ['front', 'top', 'left'];
  const VIEW = {
    front: { label: '主视图', hint: '从正前方向后看；左→右对应 x=1→4，上→下对应高 z', cols: 'x', rows: 'z' },
    top: { label: '俯视图', hint: '从上往下看；左→右对应 x=1→4，上→下对应 y=4→1（上=后，下=前）', cols: 'x', rows: 'y' },
    left: { label: '左视图', hint: '从左侧向右看；左→右对应 y=4→1（后→前，镜像列），上→下对应高 z', cols: 'y', rows: 'z' }
  };
  const FULL_ALLOWED = { minX: 0, maxX: 3, minY: 0, maxY: 3, minZ: 0, maxZ: 3 };
  const cellsFromArrays = rows => LabCore.normalize((rows || []).map(a => ({ x: a[0], y: a[1], z: a[2] })), [SIZE.nx, SIZE.ny, SIZE.nz]);
  const copyGrid = g => g.map(row => row.slice());
  const withinAllowed = (allowed, c) => c.x >= allowed.minX && c.x <= allowed.maxX && c.y >= allowed.minY && c.y <= allowed.maxY && c.z >= allowed.minZ && c.z <= allowed.maxZ;
  function normalizeAllowed(input) {
    const a = Object.assign({}, FULL_ALLOWED, input || {});
    for (const k of Object.keys(FULL_ALLOWED)) a[k] = Number(a[k]);
    return a;
  }
  function allowedText(a) { return 'x=' + (a.minX + 1) + '–' + (a.maxX + 1) + '，y=' + (a.minY + 1) + '–' + (a.maxY + 1) + '，z=' + (a.minZ + 1) + '–' + (a.maxZ + 1); }
  function targetFromCells(cells, views) {
    const out = {};
    for (const v of views) out[v] = LabCore.projection(cells, v, SIZE).grid;
    return out;
  }
  function createTask(def) {
    const views = (def.views || VIEW_ORDER).slice();
    const seed = cellsFromArrays(def.seed), allowed = normalizeAllowed(def.allowed);
    const task = { id: def.id, title: def.title, level: def.level || 'MVP', summary: def.summary || '', note: def.note || '', size: { ...SIZE }, views, allowed, constraints: Object.assign({}, def.constraints || {}), seedCountForTest: seed.length, targets: targetFromCells(seed, views) };
    return task;
  }
  const TASK_DEFS = [
    { id: 'single', title: '单立方体', level: '热身', summary: '三张视图都只有一个实格。把三个方向的信息合起来，找到那个唯一的格子。', note: '从空白网格开始；可以先用“第 z 层”的坐标格放第一块，再到三维里观察。', seed: [[1, 1, 0]], constraints: { count: 1, connected: true } },
    { id: 'line', title: '直线排列', level: '入门', summary: '沿 x 方向排成一行三块。主视图显示三列，左视图只看到最前面的一块。', note: '在允许的 3×3×3 区域内作答；沿 x 方向的长、沿 y 方向的宽度、沿 z 方向的高不要混用。', seed: [[0, 0, 0], [1, 0, 0], [2, 0, 0]], allowed: { minX: 0, maxX: 2, minY: 0, maxY: 2, minZ: 0, maxZ: 2 }, constraints: { count: 3, connected: true } },
    { id: 'lshape', title: 'L 形组合体', level: '入门', summary: '三块组成两层：底层两块沿 x 并排，左端上方再放一块。三张图组合后才确定形状。', note: '“连通”在本模块指方块按面相邻，不是只靠边或角接触。约束全部列在题目上，不暗藏其他限制。', seed: [[0, 0, 0], [1, 0, 0], [0, 0, 1]], allowed: { minX: 0, maxX: 2, minY: 0, maxY: 2, minZ: 0, maxZ: 2 }, constraints: { count: 3, connected: true } },
    { id: 'occlusion', title: '前后遮挡：三块像一块', level: '观察', summary: '三块沿 y 方向一前一后排开。从正面看时后块被前块挡住，主视图只出现一个实格；俯视和左视仍能看到三层深度。', note: '遮挡只影响投影图的轮廓，不改变真实方块数。请满足全部三张图与“恰好 3 块”。', seed: [[0, 0, 0], [0, 1, 0], [0, 2, 0]], allowed: { minX: 0, maxX: 2, minY: 0, maxY: 2, minZ: 0, maxZ: 2 }, constraints: { count: 3, connected: true } },
    { id: 'multi', title: '多解：恰好 5 块的两种合法搭法', level: '挑战', summary: '这组三视图不只有一种形状。题目只要求“在 2×2×2 范围内、恰好 5 块、按面连通”，没有隐藏的预设模型。', note: '系统重新计算你搭出的三张图；任何满足图示与全部明示约束的模型都通过。多放一块即使投影仍相同，也会因数量约束失败。', seed: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [1, 0, 0], [1, 1, 0]], allowed: { minX: 0, maxX: 1, minY: 0, maxY: 1, minZ: 0, maxZ: 1 }, constraints: { count: 5, connected: true } }
  ];
  const tasks = TASK_DEFS.map(createTask);
  const byId = new Map(tasks.map(t => [t.id, t]));
  const getTask = id => byId.get(id) || null;

  /** 检查题目数据本身；数据缺失/矛盾时返回 invalidTask，不把用户答案一律判错。 */
  function validateTask(task) {
    if (!task || typeof task !== 'object') return { ok: false, error: '题目数据缺失。' };
    if (!Array.isArray(task.views) || !task.views.length) return { ok: false, error: '题目没有指定需要核对的视图。' };
    for (const v of task.views) if (!VIEW[v]) return { ok: false, error: '题目包含不支持的视图：' + String(v) + '。' };
    if (!task.targets || typeof task.targets !== 'object') return { ok: false, error: '题目缺少目标三视图数据。' };
    const a = task.allowed;
    if (!a || !['minX', 'maxX', 'minY', 'maxY', 'minZ', 'maxZ'].every(k => Number.isInteger(a[k])) || a.minX < 0 || a.minY < 0 || a.minZ < 0 || a.maxX >= SIZE.nx || a.maxY >= SIZE.ny || a.maxZ >= SIZE.nz || a.minX > a.maxX || a.minY > a.maxY || a.minZ > a.maxZ) return { ok: false, error: '题目的允许空间范围无效。' };
    const c = task.constraints || {};
    for (const key of ['count', 'minCount']) if (c[key] !== undefined && (!Number.isInteger(c[key]) || c[key] < 0)) return { ok: false, error: '题目的方块数量约束无效。' };
    if (c.count !== undefined && c.minCount !== undefined && c.minCount > c.count) return { ok: false, error: '题目的数量约束互相矛盾：最少块数大于恰好块数。' };
    for (const v of task.views) {
      const g = task.targets[v], label = VIEW[v].label, cols = (v === 'front' || v === 'top') ? SIZE.nx : SIZE.ny, rows = v === 'top' ? SIZE.ny : SIZE.nz;
      if (!Array.isArray(g) || g.length !== rows) return { ok: false, error: label + '目标数据缺失或行数不符。' };
      for (const row of g) if (!Array.isArray(row) || row.length !== cols || row.some(x => x !== 0 && x !== 1 && x !== true && x !== false)) return { ok: false, error: label + '目标数据尺寸或取值无效。' };
    }
    // 可能占据的格子须在每个指定视图中都落到实格；目标每个实格又必须至少被一个可能格子覆盖。
    const visual = visualHull(task);
    for (const v of task.views) {
      const p = VIEW[v].label, g = task.targets[v];
      for (let r = 0; r < g.length; r++) for (let col = 0; col < g[r].length; col++) if (g[r][col]) {
        const covered = visual.some(cell => { const pg = LabCore.projection([cell], v, SIZE).grid; return !!pg[r][col]; });
        if (!covered) return { ok: false, error: p + '的实格与允许范围或其他视图矛盾：没有任何允许的方块能同时落在这些投影位置上（第 ' + (r + 1) + ' 行第 ' + (col + 1) + ' 列）。' };
      }
    }
    return { ok: true, error: '' };
  }
  /** 所有在允许范围内、且单块投影都落在目标实格中的候选位置（视觉外壳）。 */
  function visualHull(task) {
    const a = task.allowed, out = [];
    for (let z = a.minZ; z <= a.maxZ; z++) for (let y = a.minY; y <= a.maxY; y++) for (let x = a.minX; x <= a.maxX; x++) {
      const c = { x, y, z };
      let possible = true;
      for (const v of task.views) { const pg = LabCore.projection([c], v, SIZE).grid, g = task.targets[v]; if (!pg.some((row, r) => row.some((val, col) => val && g[r][col]))) { possible = false; break; } }
      if (possible) out.push(c);
    }
    return LabCore.normalize(out, [SIZE.nx, SIZE.ny, SIZE.nz]);
  }
  function constraintChecks(task, cells) {
    const out = [], a = task.allowed, c = task.constraints || {}, n = cells.length;
    const outside = cells.filter(x => !withinAllowed(a, x));
    out.push({ type: 'range', ok: outside.length === 0, message: outside.length ? '超出允许范围：' + outside.map(x => '(' + (x.x + 1) + ',' + (x.y + 1) + ',' + (x.z + 1) + ')').join('、') + '。本题只允许 ' + allowedText(a) + '。' : '允许范围：全部方块都在 ' + allowedText(a) + ' 内。' });
    if (c.count !== undefined) out.push({ type: 'count', ok: n === c.count, message: '方块数量：要求恰好 ' + c.count + ' 块，当前 ' + n + ' 块' + (n === c.count ? '，符合。' : n < c.count ? '，还差 ' + (c.count - n) + ' 块。' : '，多了 ' + (n - c.count) + ' 块。') });
    if (c.minCount !== undefined) out.push({ type: 'minCount', ok: n >= c.minCount, message: '最少方块数：要求至少 ' + c.minCount + ' 块，当前 ' + n + ' 块' + (n >= c.minCount ? '，符合。' : '，还差 ' + (c.minCount - n) + ' 块。') });
    if (c.connected) { const ok = !n || LabCore.connected(cells); out.push({ type: 'connected', ok, message: ok ? '连通性：' + (n ? '所有方块按面相邻连成一个整体。' : '当前为空模型；放入方块后会检查按面连通。') : '连通性：当前方块没有全部按面连通；请补上与主体有公共面的方块，或检查是否出现了孤立块。' }); }
    return out;
  }
  function checkPlacement(cells, cell, allowed) {
    const a = allowed || FULL_ALLOWED;
    if (!cell || !['x', 'y', 'z'].every(k => Number.isInteger(cell[k]))) return { ok: false, reason: '目标坐标必须是整数格。' };
    if (cell.x < 0 || cell.y < 0 || cell.z < 0 || cell.x >= SIZE.nx || cell.y >= SIZE.ny || cell.z >= SIZE.nz) return { ok: false, reason: '目标位置超出 4×4×4 实验区。' };
    if (!withinAllowed(a, cell)) return { ok: false, reason: '目标位置超出本题允许范围（' + allowedText(a) + '）。' };
    if (LabCore.has(cells, cell.x, cell.y, cell.z)) return { ok: false, reason: '目标位置已有方块，禁止重复占用。' };
    return { ok: true, reason: '' };
  }
  function coordinateHint(view, row, col) {
    if (view === 'front') return '固定 x=' + (col + 1) + '、z=' + (SIZE.nz - row) + '，沿 y 深度观察';
    if (view === 'top') return '固定 x=' + (col + 1) + '、y=' + (SIZE.ny - row) + '，沿高度 z 观察';
    return '固定 y=' + (SIZE.ny - col) + '、z=' + (SIZE.nz - row) + '，沿 x 横向观察';
  }
  /** 校验：先投影逐格，再明示约束；两者分别返回。任何满足二者的模型都通过。 */
  function validateAnswer(task, inputCells) {
    const t = validateTask(task); if (!t.ok) return { ok: false, invalidTask: true, error: t.error, projectionOk: false, constraintOk: false, diffs: [], constraints: [] };
    const raw = Array.from(inputCells || []), seen = new Set(), dup = [], invalid = [];
    for (const x of raw) { const vals = [x && x.x, x && x.y, x && x.z]; if (!vals.every(Number.isInteger) || vals[0] < 0 || vals[1] < 0 || vals[2] < 0 || vals[0] >= SIZE.nx || vals[1] >= SIZE.ny || vals[2] >= SIZE.nz) { invalid.push(x); continue; } const k = LabCore.key(vals[0], vals[1], vals[2]); if (seen.has(k)) dup.push(k); else seen.add(k); }
    if (invalid.length || dup.length) return { ok: false, invalidModel: true, error: '模型数据无效：' + (dup.length ? '存在重复占用格 ' + dup.join('；') : '') + (invalid.length ? ' 存在越界或非整数坐标。' : ''), projectionOk: false, constraintOk: false, diffs: [], constraints: [] };
    const cells = LabCore.normalize(raw, [SIZE.nx, SIZE.ny, SIZE.nz]);
    const diffs = []; let projectionOk = true;
    for (const v of task.views) {
      const actual = LabCore.projection(cells, v, SIZE).grid, target = task.targets[v], missing = [], extra = [];
      for (let r = 0; r < target.length; r++) for (let c = 0; c < target[r].length; c++) if (!!target[r][c] !== !!actual[r][c]) (target[r][c] ? missing : extra).push({ row: r, col: c, row1: r + 1, col1: c + 1 });
      const label = VIEW[v].label, d = { view: v, label, ok: !missing.length && !extra.length, missing, extra, actual, messages: [] };
      for (const m of missing) d.messages.push(label + '（第 ' + m.row1 + ' 行，自上而下；第 ' + m.col1 + ' 列，从左向右）：目标应有实格，当前缺少。位置：' + coordinateHint(v, m.row, m.col) + '。');
      for (const m of extra) d.messages.push(label + '（第 ' + m.row1 + ' 行，自上而下；第 ' + m.col1 + ' 列，从左向右）：目标为空，当前多出实格。位置：' + coordinateHint(v, m.row, m.col) + '。');
      if (!d.ok) projectionOk = false;
      diffs.push(d);
    }
    const constraints = constraintChecks(task, cells), constraintOk = constraints.every(x => x.ok), ok = projectionOk && constraintOk;
    let summary = ok ? '通过：三张指定视图逐格一致，全部明示约束也满足。你的模型是合法解，不要求等于出题时的种子模型。' : !projectionOk && !constraintOk ? '未通过：投影有差异，同时还有其他明示约束不满足；下面分开列出。' : !projectionOk ? '未通过：投影与目标不一致；明示约束均已满足。请按下面列出的行列位置调整。' : '投影全部吻合，但明示约束未满足；请看下方约束原因，不要只盯三张图。';
    return { ok, invalidTask: false, invalidModel: false, projectionOk, constraintOk, diffs, constraints, summary, cells: cells.length };
  }
  /** 用于测试/教学：枚举小题目的全部合法模型（不是运行时判分依据）。 */
  function enumerateValid(task) {
    const t = validateTask(task); if (!t.ok) return { ok: false, error: t.error, models: [] };
    const hull = visualHull(task); if (hull.length > 18) return { ok: false, error: '候选位置超过小题目枚举上限。', models: [] };
    const models = [], total = 1 << hull.length;
    for (let mask = 0; mask < total; mask++) { const cells = hull.filter((_, i) => (mask >> i) & 1); const v = validateAnswer(task, cells); if (v.ok) models.push(cells); }
    return { ok: true, models };
  }
  return { SIZE, VIEW_ORDER, VIEW, FULL_ALLOWED, cellsFromArrays, normalizeAllowed, allowedText, targetFromCells, createTask, tasks, getTask, validateTask, visualHull, constraintChecks, checkPlacement, validateAnswer, enumerateValid };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { LabReverseMvp };
