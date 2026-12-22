/*
 * TriView 空间实验室 · 纯几何核心
 * 坐标约定：x 向右，y 向后（0 是正面），z 向上；单位为一个正方体。
 * 这一层不读取 DOM、不保存画面状态，所有函数只依赖输入数据，可用 Node 独立测试。
 */
const LabCore = (() => {
  'use strict';
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const key = (x, y, z) => x + ',' + y + ',' + z;
  const clone = cells => cells.map(c => ({ x: c.x, y: c.y, z: c.z }));
  const sortCells = cells => cells.sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);

  /** 清掉重复格与非法坐标。max 为可选上界（不含）。 */
  function normalize(cells, max) {
    const seen = new Map();
    for (const raw of Array.from(cells || [])) {
      const x = Number(raw && raw.x), y = Number(raw && raw.y), z = Number(raw && raw.z);
      if (![x, y, z].every(Number.isInteger) || x < 0 || y < 0 || z < 0) continue;
      if (max && (x >= max[0] || y >= max[1] || z >= max[2])) continue;
      seen.set(key(x, y, z), { x, y, z });
    }
    return sortCells(Array.from(seen.values()));
  }
  function has(cells, x, y, z) { return cells.some(c => c.x === x && c.y === y && c.z === z); }
  function add(cells, x, y, z) {
    if (![x, y, z].every(Number.isInteger) || x < 0 || y < 0 || z < 0 || has(cells, x, y, z)) return false;
    cells.push({ x, y, z }); sortCells(cells); return true;
  }
  function remove(cells, x, y, z) {
    const i = cells.findIndex(c => c.x === x && c.y === y && c.z === z);
    if (i < 0) return false; cells.splice(i, 1); return true;
  }
  function bounds(cells) {
    if (!cells.length) return { minX: 0, minY: 0, minZ: 0, maxX: -1, maxY: -1, maxZ: -1, nx: 0, ny: 0, nz: 0 };
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const c of cells) { minX = Math.min(minX, c.x); minY = Math.min(minY, c.y); minZ = Math.min(minZ, c.z); maxX = Math.max(maxX, c.x); maxY = Math.max(maxY, c.y); maxZ = Math.max(maxZ, c.z); }
    return { minX, minY, minZ, maxX, maxY, maxZ, nx: maxX - minX + 1, ny: maxY - minY + 1, nz: maxZ - minZ + 1 };
  }
  /** heights[y][x] = 该列从地面叠起的方块数（0 表示空）。 */
  function fromHeights(heights) {
    const out = [];
    for (let y = 0; y < heights.length; y++) for (let x = 0; x < heights[y].length; x++) {
      for (let z = 0; z < (heights[y][x] | 0); z++) out.push({ x, y, z });
    }
    return sortCells(out);
  }
  /** 把任意体素集合压成“每列最高高度”；有悬空体素时只返回最高点，不能用于反推。 */
  function toHeights(cells, nx, ny) {
    const b = bounds(cells); nx = nx || b.maxX + 1; ny = ny || b.maxY + 1;
    const h = Array.from({ length: ny }, () => Array(nx).fill(0));
    for (const c of cells) if (c.x >= 0 && c.y >= 0 && c.x < nx && c.y < ny) h[c.y][c.x] = Math.max(h[c.y][c.x], c.z + 1);
    return h;
  }
  function isStacked(cells) {
    for (const c of cells) for (let z = 0; z < c.z; z++) if (!has(cells, c.x, c.y, z)) return false;
    return true;
  }
  function count(cells) { return cells ? cells.length : 0; }

  /**
   * 正交投影。返回 rows（从上到下）x cols（从左到右）的 0/1 方格。
   * 视图定义明确写出观察方向，避免“左/右视图”命名歧义。
   */
  const VIEWS = {
    front: { label: '正视图', hint: '从正面看（沿 +y）', colAxis: 'x', rowAxis: 'z' },
    top: { label: '俯视图', hint: '从上面看（向下）', colAxis: 'x', rowAxis: 'y' },
    right: { label: '右视图', hint: '从右面看（沿 −x）', colAxis: 'y', rowAxis: 'z' },
    left: { label: '左视图', hint: '从左面看（沿 +x）', colAxis: 'y', rowAxis: 'z' },
    back: { label: '后视图', hint: '从后面看（沿 −y）', colAxis: 'x', rowAxis: 'z' },
    bottom: { label: '底视图', hint: '从下面看（向上）', colAxis: 'x', rowAxis: 'y' }
  };
  /** size={nx,ny,nz}；返回 cols, rows, grid[row][col] 以及 cells:Set("col,row")。 */
  function projection(cells, view, size) {
    const b = bounds(cells);
    const nx = Math.max(size?.nx || 0, b.nx, 1), ny = Math.max(size?.ny || 0, b.ny, 1), nz = Math.max(size?.nz || 0, b.nz, 1);
    const def = VIEWS[view] || VIEWS.front;
    let cols, rows;
    if (view === 'front' || view === 'back') { cols = nx; rows = nz; }
    else if (view === 'right' || view === 'left') { cols = ny; rows = nz; }
    else { cols = nx; rows = ny; }
    const grid = Array.from({ length: rows }, () => Array(cols).fill(0));
    for (const c of cells) {
      let col, row;
      if (view === 'front') { col = c.x; row = nz - 1 - c.z; }
      else if (view === 'back') { col = nx - 1 - c.x; row = nz - 1 - c.z; }
      else if (view === 'top') { col = c.x; row = ny - 1 - c.y; }
      else if (view === 'bottom') { col = c.x; row = c.y; }
      else if (view === 'right') { col = c.y; row = nz - 1 - c.z; }
      else { col = ny - 1 - c.y; row = nz - 1 - c.z; }
      if (row >= 0 && row < rows && col >= 0 && col < cols) grid[row][col] = 1;
    }
    const filled = new Set();
    grid.forEach((line, r) => line.forEach((v, c) => { if (v) filled.add(c + ',' + r); }));
    return { view, def, nx, ny, nz, cols, rows, grid, filled };
  }
  /** 顶视剪影每列（x）的最高格数。 */
  function frontHeights(cells, nx, ny) {
    return toHeights(cells, nx, ny).reduce((out, row) => row.map((v, x) => Math.max(out[x], v)), Array(nx || bounds(cells).maxX + 1).fill(0));
  }
  /** 右视剪影每列（y，前→后）的最高格数。 */
  function rightHeights(cells, nx, ny) {
    return toHeights(cells, nx, ny).reduce((out, row) => row.map((v, y) => Math.max(out[y], v)), Array(ny || bounds(cells).maxY + 1).fill(0));
  }
  function heightConstraints(heights) {
    const ny = heights.length, nx = ny ? heights[0].length : 0;
    const front = Array(nx).fill(0), right = Array(ny).fill(0), top = [];
    for (let y = 0; y < ny; y++) {
      top.push(heights[y].map(v => v > 0 ? 1 : 0));
      for (let x = 0; x < nx; x++) { front[x] = Math.max(front[x], heights[y][x]); right[y] = Math.max(right[y], heights[y][x]); }
    }
    return { size: nx, front, right, top };
  }

  /**
   * 地面叠方块（每列从 z=0 连续堆叠）的反推穷举。
   * 输入 constraints 可由 heightConstraints 得到：front[x]、right[y] 是轮廓最高格数，top[y][x] 是有无占位。
   * 所有满足约束的高度矩阵都是有效候选，不引用任何“标准答案”。
   */
  function enumerateHeights(constraints, options) {
    const n = constraints.size, front = constraints.front, right = constraints.right, top = constraints.top;
    const limit = Math.max(1, Math.min(Number(options?.limit) || 20000, 20000));
    if (front.length !== n || right.length !== n || top.length !== n || top.some(r => r.length !== n)) return { solutions: [], total: 0, truncated: false, reason: '三组视图的网格大小不一致。' };
    if (front.some(v => v < 0 || v > n || !Number.isInteger(v)) || right.some(v => v < 0 || v > n || !Number.isInteger(v))) return { solutions: [], total: 0, truncated: false, reason: '轮廓高度必须是 0 到网格边长的整数。' };
    if (top.some(row => row.some(v => v !== 0 && v !== 1))) return { solutions: [], total: 0, truncated: false, reason: '俯视图占位必须是空或实格。' };
    if (front.every(v => v === 0) && right.every(v => v === 0) && top.every(row => row.every(v => !v))) return { solutions: [Array.from({ length: n }, () => Array(n).fill(0))], total: 1, truncated: false };
    // 每个有占位的格子，高度下界 1、上界为所在行列轮廓的较小值。
    const domains = top.map((row, y) => row.map((v, x) => {
      if (!v) return [0];
      const hi = Math.min(front[x], right[y]);
      return hi >= 1 ? Array.from({ length: hi }, (_, k) => k + 1) : [];
    }));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!domains[y][x].length) return { solutions: [], total: 0, truncated: false, reason: '目标不一致：有占位的位置无法同时达到正视图与右视图的列高。' };
    // 先检查侧面轮廓是否至少有一个可承载它的占位。没有同样会由搜索返回空集，但这里给出更具体原因。
    for (let x = 0; x < n; x++) if (front[x] > 0 && !Array.from({ length: n }, (_, y) => top[y][x] && right[y] >= front[x]).some(Boolean)) return { solutions: [], total: 0, truncated: false, reason: '正视图第 ' + (x + 1) + ' 列的轮廓高度没有俯视占位/右视图列可以支撑。' };
    for (let y = 0; y < n; y++) if (right[y] > 0 && !Array.from({ length: n }, (_, x) => top[y][x] && front[x] >= right[y]).some(Boolean)) return { solutions: [], total: 0, truncated: false, reason: '右视图第 ' + (y + 1) + ' 列的轮廓高度没有俯视占位/正视图列可以支撑。' };
    const h = Array.from({ length: n }, () => Array(n).fill(0));
    const curCol = Array(n).fill(0), curRow = Array(n).fill(0);
    const solutions = []; let total = 0, truncated = false;
    const complete = () => solutions.push(h.map(row => row.slice()));
    const rec = (i) => {
      if (i === n * n) { for (let x = 0; x < n; x++) if (curCol[x] !== front[x]) return; complete(); return; }
      const y = Math.floor(i / n), x = i % n;
      for (const v of domains[y][x]) {
        const oldC = curCol[x], oldR = curRow[y], nc = Math.max(oldC, v), nr = Math.max(oldR, v);
        if (nc > front[x] || nr > right[y]) continue;
        // 该行结束后必须立即等于目标右视轮廓；后续行不再改动这一行。
        if (x === n - 1 && nr !== right[y]) continue;
        h[y][x] = v; curCol[x] = nc; curRow[y] = nr;
        const nextY = y + 1;
        if (x === n - 1 && nextY === n) { if (curCol.every((m, k) => m === front[k])) { total++; if (solutions.length < limit) complete(); else truncated = true; } }
        else rec(i + 1);
        curCol[x] = oldC; curRow[y] = oldR;
      }
      h[y][x] = 0;
    };
    rec(0);
    return { solutions, total, truncated, reason: total ? '' : '当前三组视图互相矛盾，找不到同时满足的堆叠模型。' };
  }
  function candidateCost(solution) { return solution.reduce((s, row) => s + row.reduce((a, b) => a + b, 0), 0); }
  function candidateCounts(candidates) {
    if (!candidates.length) return { min: 0, max: 0 };
    const counts = candidates.map(candidateCost); return { min: Math.min(...counts), max: Math.max(...counts) };
  }
  function candidatesWithCount(candidates, exact) {
    const want = Number(exact); if (!Number.isFinite(want) || want <= 0) return candidates.slice();
    return candidates.filter(c => candidateCost(c) === Math.trunc(want));
  }

  /** 从 2D 轮廓约束比较当前体素模型，返回具体到列/格的差异。 */
  function compareConstraints(cells, constraints) {
    const n = constraints.size, out = [];
    const size = { nx: n, ny: n, nz: n }, pf = projection(cells, 'front', size), pr = projection(cells, 'right', size), top = toHeights(cells, n, n);
    for (let x = 0; x < n; x++) {
      let actual = 0; for (let z = 0; z < n; z++) if (pf.grid[n - 1 - z][x]) actual = Math.max(actual, z + 1);
      let same = true; for (let z = 0; z < n; z++) if ((z < constraints.front[x]) !== !!pf.grid[n - 1 - z][x]) same = false;
      if (!same) out.push({ view: 'front', index: x, actual, expected: constraints.front[x], message: '正视图第 ' + (x + 1) + ' 列：目标轮廓高 ' + constraints.front[x] + ' 格，当前最高 ' + actual + ' 格' + (actual < constraints.front[x] ? '（低了 ' + (constraints.front[x] - actual) + ' 格）' : actual > constraints.front[x] ? '（高了 ' + (actual - constraints.front[x]) + ' 格）' : '（高度相同但投影有空缺）') });
    }
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) if ((top[y][x] > 0 ? 1 : 0) !== (constraints.top[y][x] ? 1 : 0)) out.push({ view: 'top', index: x + ',' + y, x, y, actual: top[y][x] > 0 ? 1 : 0, expected: constraints.top[y][x] ? 1 : 0, message: '俯视图（第 ' + (y + 1) + ' 行，从前向后；第 ' + (x + 1) + ' 列，从左向右）：目标' + (constraints.top[y][x] ? '有' : '无') + '方块占位，当前' + (top[y][x] ? '多出占位' : '缺少占位') });
    }
    for (let y = 0; y < n; y++) {
      let actual = 0; for (let z = 0; z < n; z++) if (pr.grid[n - 1 - z][y]) actual = Math.max(actual, z + 1);
      let same = true; for (let z = 0; z < n; z++) if ((z < constraints.right[y]) !== !!pr.grid[n - 1 - z][y]) same = false;
      if (!same) out.push({ view: 'right', index: y, actual, expected: constraints.right[y], message: '右视图第 ' + (y + 1) + ' 列（从前向后）：目标轮廓高 ' + constraints.right[y] + ' 格，当前最高 ' + actual + ' 格' + (actual < constraints.right[y] ? '（低了 ' + (constraints.right[y] - actual) + ' 格）' : actual > constraints.right[y] ? '（高了 ' + (actual - constraints.right[y]) + ' 格）' : '（高度相同但投影有空缺）') });
    }
    return out;
  }
  function satisfies(cells, constraints) { return compareConstraints(cells, constraints).length === 0; }

  /** 由前后状态生成真实的变化反馈，不写与状态无关的固定文案。 */
  function describeChange(before, after) {
    const a = normalize(before), b = normalize(after), bAdd = b.filter(c => !has(a, c.x, c.y, c.z)), bDel = a.filter(c => !has(b, c.x, c.y, c.z));
    if (!bAdd.length && !bDel.length) return '模型未改变。';
    let text = '';
    if (bAdd.length) text += '新增 ' + bAdd.map(c => '(' + (c.x + 1) + ',' + (c.y + 1) + ',' + (c.z + 1) + ')').join('、') + ' 的方块。';
    if (bDel.length) text += '移除 ' + bDel.map(c => '(' + (c.x + 1) + ',' + (c.y + 1) + ',' + (c.z + 1) + ')').join('、') + ' 的方块。';
    const views = ['front', 'top', 'right'], changes = [];
    const ub = bounds(a.concat(b)), size = { nx: Math.max(1, ub.maxX + 1), ny: Math.max(1, ub.maxY + 1), nz: Math.max(1, ub.maxZ + 1) };
    for (const v of views) {
      // 前后必须使用同一个画布范围，否则最高层被移走后整张投影上移，会被误算成全图变化。
      const pa = projection(a, v, size), pb = projection(b, v, size);
      let added = 0, removed = 0;
      for (const cell of pb.filled) if (!pa.filled.has(cell)) added++;
      for (const cell of pa.filled) if (!pb.filled.has(cell)) removed++;
      if (added || removed) changes.push(VIEWS[v].label + (added ? ' +' + added + ' 格' : '') + (removed ? ' −' + removed + ' 格' : ''));
    }
    text += changes.length ? '投影同步更新：' + changes.join('；') + '。' : '三个视图的实格投影均未变化（可能只是被遮挡或前后移动）。';
    return text;
  }
  /** 删除方块是否会造成悬空。返回悬空方块坐标列表，不修改输入。 */
  function floatingCells(cells) {
    const out = []; for (const c of cells) { let floating = false; for (let z = 0; z < c.z; z++) if (!has(cells, c.x, c.y, z)) { floating = true; break; } if (floating) out.push({ ...c }); } return out;
  }
  /** 小正方体组合是否连通（按面相邻）；悬空不妨碍整体连通，但 UI 会另行说明反推仅针对叠放模型。 */
  function connected(cells) {
    if (!cells.length) return false;
    const seen = new Set([key(cells[0].x, cells[0].y, cells[0].z)]), q = [cells[0]];
    while (q.length) { const c = q.shift(); for (const d of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) { const n = { x: c.x + d[0], y: c.y + d[1], z: c.z + d[2] }, k = key(n.x, n.y, n.z); if (!seen.has(k) && has(cells, n.x, n.y, n.z)) { seen.add(k); q.push(n); } } }
    return seen.size === cells.length;
  }
  /** 六个相邻方向，顺序与 3D 视图面一致；用于添加/移动。 */
  const DIRS = [{ id: 'x+', d: [1,0,0], label: '右面' }, { id: 'x-', d: [-1,0,0], label: '左面' }, { id: 'y+', d: [0,1,0], label: '后面' }, { id: 'y-', d: [0,-1,0], label: '前面' }, { id: 'z+', d: [0,0,1], label: '上面' }, { id: 'z-', d: [0,0,-1], label: '下面' }];

  return { clamp, key, clone, normalize, has, add, remove, bounds, fromHeights, toHeights, isStacked, count, VIEWS, projection, frontHeights, rightHeights, heightConstraints, enumerateHeights, candidateCost, candidateCounts, candidatesWithCount, compareConstraints, satisfies, describeChange, floatingCells, connected, DIRS };
})();
