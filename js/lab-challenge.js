/*
 * TriView 空间实验室 · 限时挑战与错因分析（纯逻辑）
 * 题目从随机生成的体素模型和真实正投影产生；干扰项是正确投影的真实格位改动。
 */
const LabChallenge = (() => {
  'use strict';
  function rng(seed) {
    let a = (Number(seed) || 1) >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const cloneGrid = g => g.map(r => r.slice());
  function randomModel(random) {
    for (let attempt = 0; attempt < 120; attempt++) {
      const heights = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => random() < .74 ? 1 + Math.floor(random() * 3) : 0));
      const cells = LabCore.fromHeights(heights), counts = new Set(cells.map(c => c.z));
      if (cells.length >= 6 && counts.size >= 2 && LabCore.connected(cells)) return { heights, cells };
    }
    return { heights: [[1, 2, 0], [1, 2, 1], [0, 1, 2]], cells: LabCore.fromHeights([[1, 2, 0], [1, 2, 1], [0, 1, 2]]) };
  }
  function projectionQuestion(random, override) {
    const model = randomModel(random), view = override || ['front', 'top', 'right'][Math.floor(random() * 3)], correct = LabCore.projection(model.cells, view, { nx: 3, ny: 3, nz: 3 }).grid;
    const options = [cloneGrid(correct)], guards = new Set([JSON.stringify(correct)]);
    for (let tries = 0; tries < 80 && options.length < 4; tries++) {
      const g = cloneGrid(correct), changes = 1 + Math.floor(random() * 2);
      for (let k = 0; k < changes; k++) { const r = Math.floor(random() * 3), c = Math.floor(random() * 3); g[r][c] = g[r][c] ? 0 : 1; }
      const key = JSON.stringify(g); if (!guards.has(key)) { guards.add(key); options.push(g); }
    }
    // 保证四个选项互不相同（极少数随机补丁碰撞时的确定性回退）。
    while (options.length < 4) { const g = cloneGrid(correct), k = options.length - 1, r = Math.floor(k / 3), c = k % 3; g[r][c] = g[r][c] ? 0 : 1; const key = JSON.stringify(g); if (!guards.has(key)) { guards.add(key); options.push(g); } else { const g2 = cloneGrid(correct); g2[2 - r][2 - c] = g2[2 - r][2 - c] ? 0 : 1; const k2 = JSON.stringify(g2); if (!guards.has(k2)) { guards.add(k2); options.push(g2); } else break; } }
    // Fisher–Yates 洗牌；记录正确选项的新位置。
    for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; }
    return { type: 'projection', view, cells: model.cells, heights: model.heights, correctGrid: correct, options, answer: options.findIndex(g => JSON.stringify(g) === JSON.stringify(correct)), title: '看图选视图', prompt: '下面这个立体的“' + LabCore.VIEWS[view].label + '”是哪一个？', points: 10 };
  }
  function buildQuestion(random) {
    const model = randomModel(random), constraints = LabCore.heightConstraints(model.heights);
    return { type: 'build', heights: model.heights, cells: model.cells, constraints, title: '按三视图搭一搭', prompt: '按照正视图、俯视图、右视图，在右侧搭出任意一个满足全部视图的立体。', points: 10 };
  }
  /** 每局题型交替：第 0 题视图判断，第 1 题搭建，之后循环，确保两种模式都会出现。 */
  function nextQuestion(random, asked) {
    const projection = asked % 2 === 0;
    if (projection) return projectionQuestion(random);
    return buildQuestion(random);
  }
  function diffGridMessages(chosen, correct, view) {
    const out = [], name = LabCore.VIEWS[view].label;
    for (let r = 0; r < correct.length; r++) for (let c = 0; c < correct[r].length; c++) if (!!chosen[r][c] !== !!correct[r][c]) {
      if (view === 'top') out.push('俯视图第 ' + (r + 1) + ' 行（图的上方是物体后方）、第 ' + (c + 1) + ' 列：应为' + (correct[r][c] ? '实格' : '空格') + '，所选是' + (chosen[r][c] ? '实格' : '空格'));
      else out.push(name + '第 ' + (c + 1) + ' 列、自上而下第 ' + (r + 1) + ' 行：应为' + (correct[r][c] ? '实格' : '空格') + '，所选是' + (chosen[r][c] ? '实格' : '空格'));
    }
    return out;
  }
  function cycleHeight(h) { return (h + 1) % 4; }
  return { rng, randomModel, projectionQuestion, buildQuestion, nextQuestion, diffGridMessages, cycleHeight };
})();
