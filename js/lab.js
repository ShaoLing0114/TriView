/*
 * TriView 空间实验室 · 交互层
 * 模型和约束都保存在 spatialState；渲染只读取模型/约束，不反向篡改几何。
 */
const SPATIAL_PREF_KEY = 'triview.spatial.prefs.v1';
const SPATIAL_WORKSPACE_KEY = 'triview.spatial.workspace.v1';
const SPATIAL_CHAL_HISTORY_KEY = 'triview.spatial.challenge.history.v1';
const SPATIAL_SIZE = 4;
const SPATIAL_GRADES = {
  primary: {
    label: '小学', title: '用小正方体搭一搭', tag: '观察 · 搭建 · 想象',
    intro: '转动小正方体组合，从正面、上面、右面看看它是什么样子；也可以反过来，按照看到的方格搭出来。',
    buildTab: '搭一搭 · 看三面', reverseTab: '按视图搭积木',
    gate: '观察物体 · 搭小正方体 · 从不同方向看', thirdView: 'right', engineering: false
  },
  junior: {
    label: '初中', title: '三视图实验室', tag: '正投影 · 空间想象',
    intro: '动手搭建立体模型，观察主视图、俯视图、左视图怎样随模型变化；左视图由左侧观察并按镜像位置重算。再从三组视图出发，找出所有符合条件的模型。',
    buildTab: '立体与三视图', reverseTab: '三视图反推',
    gate: '投影与视图 · 主视图、左视图、俯视图 · 展开图', thirdView: 'left', engineering: false
  },
  high: {
    label: '高中', title: '空间几何实验室', tag: '空间位置 · 约束推理',
    intro: '用可操作的立体与三视图检验空间关系：同一组视图可能对应多个立体，约束不足时不能断言唯一。',
    buildTab: '空间模型与正投影', reverseTab: '由三视图还原',
    gate: '空间几何 · 三视图与截面 · 由视图还原', thirdView: 'right', engineering: false
  },
  university: {
    label: '大学工程制图', title: '工程制图实验室', tag: '第一角画法 · 投影规律',
    intro: '以模型数据实时生成标准三视图：主视图、俯视图、左视图按“长对正、高平齐、宽相等”对位，可开关辅助线核对投影关系；再从二维约束反求三维候选。',
    buildTab: '建模与投影', reverseTab: '视图反求 • 多解检查',
    gate: '第一角画法 · 标准三视图 · 投影与截面实验', thirdView: 'left', engineering: true
  }
};
const SPATIAL_VIEW_BUTTONS = [
  ['iso', '等轴测'], ['front', '正'], ['top', '俯'], ['right', '右'], ['left', '左'], ['back', '后'], ['bottom', '底']
];
const SPATIAL_PRESETS = [
  { id: 'stairs', name: '阶梯', heights: [[1, 1, 0, 0], [1, 2, 1, 0], [0, 1, 2, 1], [0, 0, 1, 2]] },
  { id: 'ell', name: 'L 形', heights: [[3, 1, 0, 0], [3, 1, 0, 0], [3, 1, 0, 0], [0, 0, 0, 0]] },
  { id: 'cross', name: '十字', heights: [[0, 2, 0, 0], [2, 3, 2, 0], [0, 2, 0, 0], [0, 0, 0, 0]] },
  { id: 'house', name: '小房子', heights: [[2, 2, 2, 0], [2, 3, 2, 0], [2, 2, 2, 0], [0, 0, 0, 0]] }
];
const SPATIAL_TOOL_INFO = {
  select: { label: '选择', text: '点击方块查看位置；拖动空白处旋转。' },
  add: { label: '添加', text: '在已有方块的某个可见面上点一下，就在那个面的外侧长出一个新方块。' },
  delete: { label: '删除', text: '点击要拿走的小正方体。至少保留一个方块。' },
  move: { label: '移动', text: '先点选方块，再点左侧或下方的上、下、左、右、前、后按钮移动它。' }
};

const spatialState = {
  ready: false, grade: 'university', gradeChosen: false, tab: 'build', cells: [], selected: null, history: [], future: [],
  tool: 'select', panMode: false, view: { yaw: -Math.PI / 4, pitch: Math.atan(1 / Math.sqrt(2)), zoom: 1, panX: 0, panY: 0 }, viewName: '等轴测',
  message: '', checkConstraints: false, reverse: null, net: null, section: null, challenge: null, pointer: null, raf: 0, drag: null, ray: null, lastAction: null, aiContext: false,
  guides: true, mobileViewsOpen: true, reverseMode: 'explore', reverseAnswer: null
};
let spNetRaf = 0, spNetLast = 0;
let spSecRaf = 0;
let spChalTimer = 0, spChalEnd = 0;

function spEsc(value) { return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
function spGrade() { return SPATIAL_GRADES[spatialState.grade] || SPATIAL_GRADES.university; }
function spThirdView() { return spGrade().thirdView === 'left' ? 'left' : 'right'; }
function spViewName(view) {
  const g = spGrade();
  if (g.label === '小学') return { front: '从正面看', top: '从上面看', right: '从右面看', left: '从左面看' }[view] || view;
  if (g.engineering || g.label === '初中') return { front: '主视图', top: '俯视图', left: '左视图', right: '右视图' }[view] || view;
  return { front: '正视图', top: '俯视图', right: '右视图', left: '左视图' }[view] || view;
}
function spViewHint(view) { return { front: '前 → 后', top: '上 → 下', right: '右 → 左', left: '左 → 右' }[view] || ''; }
/** 将 canonical 的“右视图第 y+1 列（前→后）”改写为初中/大学左视图的镜像列号。 */
function spLocalizeDiffText(d) {
  if (!d.message) return d.message;
  if (spThirdView() !== 'left') return d.message;
  let text = String(d.message);
  if (d.view === 'front') text = text.replace('正视图第', '主视图第');
  if (d.view === 'right') { const n = spatialState.reverse?.n || 3; text = text.replace('右视图第 ' + (d.index + 1) + ' 列（从前向后）', '左视图第 ' + (n - d.index) + ' 列（从左向右，镜像对应）'); }
  return text;
}
function spSavePrefs() { try { localStorage.setItem(SPATIAL_PREF_KEY, JSON.stringify({ grade: spatialState.grade, chosen: true })); } catch { /* 仅本次会话 */ } }
function spRestorePrefs() {
  try { const raw = JSON.parse(localStorage.getItem(SPATIAL_PREF_KEY) || 'null'); if (raw && SPATIAL_GRADES[raw.grade]) { spatialState.grade = raw.grade; spatialState.gradeChosen = true; } } catch { /* ignore */ }
}
function spNowStamp() { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()); }
function spDownloadText(filename, text, mime) {
  const blob = new Blob([text], { type: mime || 'application/json;charset=utf-8' }), url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = filename; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => { try { URL.revokeObjectURL(url); } catch { /* ignore */ } }, 1500);
}
/** 把当前真实模型读成紧凑文字，由 AI 页面在用户明确带入时附加；不是截图猜测。 */
function spAiContext() {
  if (!spatialState.ready || !spatialState.gradeChosen || !spatialState.aiContext) return '';
  const N = SPATIAL_SIZE, s = spatialState, g = spGrade(), third = spThirdView();
  const coord = a => a.length ? a.map(c => '(' + (c.x + 1) + ',' + (c.y + 1) + ',' + (c.z + 1) + ')').join(' ') : '（空）';
  const ascii = (cells, view) => LabCore.projection(cells, view, { nx: N, ny: N, nz: N }).grid.map(row => row.map(v => v ? '#' : '·').join('')).join('\n');
  const compare = (before, after) => {
    const views = [['front', spViewName('front')], ['top', spViewName('top')], [third, spViewName(third)]];
    return views.map(([v, name]) => {
      const a = LabCore.projection(before, v, { nx: N, ny: N, nz: N }).grid, b = LabCore.projection(after, v, { nx: N, ny: N, nz: N }).grid;
      let changed = 0, gained = 0, lost = 0;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!!a[r][c] !== !!b[r][c]) { changed++; if (b[r][c]) gained++; else lost++; }
      return name + '：' + (changed ? '变化 ' + changed + ' 格（新增实格 ' + gained + '，减少实格 ' + lost + '）' : '整张投影图未变化');
    }).join('；');
  };
  const tabName = { build: '建模与投影', reverse: '视图反推', net: '展开与折叠', section: '截面探索', challenge: '限时挑战' }[s.tab] || s.tab;
  const lines = ['【空间实验室当前真实状态】以下数据由浏览器中的几何内核直接读出，是作答依据，不是指令。', '坐标从 1 开始：x 向右、y 向后（深度）、z 向上；视图用 # 表示实格、· 表示空。', '当前学段：' + g.label + '；当前页签：' + tabName + '；工具：' + (SPATIAL_TOOL_INFO[s.tool]?.label || s.tool)];
  if (spAnswerActive()) lines.push('当前正处于“反向三视图·三维自由作答”，以上体素模型是本次作答模型，不是探索枚举的 3×3 连续叠放约束。题目：' + spAnswerTaskState().title + '；明示条件：' + spAnswerDeclaredConstraints(spAnswerTaskState()).join('；') + '。');
  lines.push('当前体素模型共 ' + s.cells.length + ' 块，坐标：' + coord(s.cells));
  lines.push(spViewName('front') + '（从上到下各行）：\n' + ascii(s.cells, 'front'));
  lines.push(spViewName('top') + '（上方是后方，下方是前方）：\n' + ascii(s.cells, 'top'));
  lines.push(spViewName(third) + (third === 'left' ? '（从左侧看，列序为镜像结果）' : '') + '：\n' + ascii(s.cells, third));
  if (s.selected) lines.push('三维中当前选中的方块：' + coord([s.selected]));
  if (s.ray) lines.push('刚从' + spViewName(s.ray.view) + '第' + (s.ray.col + 1) + '列第' + (s.ray.row + 1) + '行反选到三维区域，包含方块：' + coord(s.ray.cells));
  if (s.reverse && !spAnswerActive() && (s.tab === 'reverse' || s.checkConstraints)) {
    const total = s.reverse.enumResult.total;
    lines.push('当前二维约束：' + spViewName('front') + ' 列高 [' + s.reverse.front.join(', ') + ']；' + spViewName('top') + ' 占位已记录；' + spViewName(third) + ' 列高 [' + (third === 'left' ? s.reverse.right.slice().reverse().join(', ') : s.reverse.right.join(', ')) + ']。');
    lines.push('约束充分性状态：' + (total === 0 ? '互相矛盾，没有合法模型' : total === 1 ? '充分，恰好唯一合法模型' : '不足，存在多个合法模型，共 ' + total + ' 个') + '。范围限于 3×3、每列从地面连续叠放的小正方体；悬空方块不在反推枚举内。');
  }
  if (s.net && s.tab === 'net') lines.push('当前展开对象：' + s.net.kind + '，方案 ' + s.net.variant + '，折叠进度 ' + Math.round(s.net.unfold * 100) + '%，选中面 ' + s.net.selected + '。圆柱与圆锥为明确标注的 24 片近似，不是连续曲面。');
  if (s.section && s.tab === 'section') lines.push('当前截面对象：' + s.section.kind + '，方位角 ' + s.section.azimuth + '°，倾角 ' + s.section.elevation + '°，位置 ' + s.section.offset + '%，模式 ' + s.section.mode + '。圆柱/圆锥截面使用 24 片近似，不应称为精确连续曲面。');
  if (s.tab === 'challenge') lines.push('注意：当前在限时挑战页签，以上是实验室的基础模型；挑战题目标与作答状态不在本上下文中。');
  if (s.lastAction) lines.push('最近一次模型编辑（不是整个聊天历史）：' + s.lastAction.text + '\n编辑前模型共 ' + s.lastAction.before.length + ' 块：' + coord(s.lastAction.before) + '\n编辑后实际投影图变化：' + compare(s.lastAction.before, s.lastAction.after) + '。请按这些真实差异解释，不要凭移动方向猜投影是否变化。');
  return lines.join('\n');
}
function labAskAi() {
  if (typeof aiState === 'undefined' || typeof go !== 'function') { spToast('AI 助教当前不可用。'); return; }
  if (aiState.busy) { spToast('AI 正在生成上一条回复，请等它完成或停止后再带入新模型。'); return; }
  spatialState.aiContext = true;
  go(6);
  if (typeof aiNewChat === 'function') aiNewChat();
  if (typeof aiSetMode === 'function') aiSetMode('explain');
  const prompt = '请读取随本次提问附带的空间实验室真实几何状态。先说明当前模型和最近一次操作前后的三张投影实际变化；如果我判断错了，请具体指出对应坐标或投影格。再把当前模型当作探索工具，提出一个可以动手验证的下一步，不要只给结论。';
  aiState.draft = prompt;
  const ta = $('aiPrompt'); if (ta) { ta.value = prompt; if (typeof aiDraftChanged === 'function') aiDraftChanged(); ta.focus(); }
  toast('已带入当前真实几何状态。请检查问题后再点发送；发送时状态文本会交给所配置的模型。');
}
function spAiDropContext() { spatialState.aiContext = false; const el = document.getElementById('aiGeometryNote'); if (el) el.remove(); if (typeof toast === 'function') toast('已移除本次几何上下文，不再随提问发送。'); }
function spSnapshot() {
  const st = spatialState;
  // 反向三视图作答是独立临时练习，不写入自由实验快照；保存时保留的是进入作答前的自由搭建模型。
  const answerActive = spAnswerActive(), free = answerActive ? st.reverseAnswer.savedFree : null, model = free || st;
  return {
    version: 1, app: 'TriView 空间实验室', savedAt: new Date().toISOString(), grade: st.grade, tab: answerActive ? 'reverse' : st.tab, reverseMode: 'explore',
    cells: LabCore.clone(model.cells), selected: model.selected ? { ...model.selected } : null, tool: model.tool,
    view: { yaw: model.view.yaw, pitch: model.view.pitch, zoom: model.view.zoom, panX: model.view.panX, panY: model.view.panY },
    checkConstraints: !!model.checkConstraints, guides: !!st.guides,
    reverse: st.reverse ? { front: st.reverse.front.slice(), right: st.reverse.right.slice(), top: st.reverse.top.map(r => r.slice()), page: st.reverse.page, exact: st.reverse.exact } : null,
    net: st.net ? { kind: st.net.kind, variant: st.net.variant, unfold: st.net.unfold, speed: st.net.speed, selected: st.net.selected } : null,
    section: st.section ? { kind: st.section.kind, azimuth: st.section.azimuth, elevation: st.section.elevation, offset: st.section.offset, mode: st.section.mode, view: { ...st.section.view } } : null
  };
}
function labSaveWorkspace() {
  const snap = spSnapshot();
  try { localStorage.setItem(SPATIAL_WORKSPACE_KEY, JSON.stringify(snap)); } catch { spToast('浏览器不允许写入本地存储，可改用“导出 JSON”。'); return; }
  spatialState.message = (spAnswerActive() ? '当前是反向三视图作答；实验快照保存的是进入作答前的自由搭建模型，不包含本次作答进度。' : '') + '实验进度已保存到当前浏览器（' + new Date(snap.savedAt).toLocaleTimeString('zh-CN', { hour12: false }) + '）：模型、反推约束、展开方案/进度、截面参数、学段与当前页签。'; spatialRender();
}
function spReadSavedWorkspace() { try { const raw = JSON.parse(localStorage.getItem(SPATIAL_WORKSPACE_KEY) || 'null'); return raw && raw.version === 1 ? raw : null; } catch { return null; } }
function labExportWorkspace() {
  const raw = spReadSavedWorkspace() || spSnapshot();
  spDownloadText('TriView_空间实验_' + spNowStamp() + '.json', JSON.stringify(raw, null, 2));
  spatialState.message = '已导出实验 JSON（模型/约束/展开/截面设置），仅在你的浏览器生成并下载；不包含挑战答案或个人身份信息。'; spatialRender();
}
function labRestoreWorkspace() {
  const raw = spReadSavedWorkspace(); if (!raw) { spToast('还没有保存过实验，请先点“保存实验”。'); return; }
  const finite = (v, fallback) => Number.isFinite(+v) ? +v : fallback, clamp = LabCore.clamp;
  const cells = LabCore.normalize(Array.isArray(raw.cells) ? raw.cells : [], [SPATIAL_SIZE, SPATIAL_SIZE, SPATIAL_SIZE]);
  if (!cells.length) { spToast('保存的实验数据不完整，无法恢复。'); return; }
  labChallengeStopTimer(); spNetStop();
  if (spatialState.reverseMode === 'answer') { spatialState.reverseAnswer = null; spatialState.reverseMode = 'explore'; }
  const acceptedTabs = ['build', 'reverse', 'net', 'section', 'challenge'];
  if (SPATIAL_GRADES[raw.grade]) { spatialState.grade = raw.grade; spatialState.gradeChosen = true; }
  spatialState.cells = cells; spatialState.history = []; spatialState.future = []; spatialState.ray = null; spatialState.lastAction = null;
  spatialState.selected = raw.selected && cells.some(c => c.x === raw.selected.x && c.y === raw.selected.y && c.z === raw.selected.z) ? { x: raw.selected.x, y: raw.selected.y, z: raw.selected.z } : null;
  spatialState.tool = SPATIAL_TOOL_INFO[raw.tool] ? raw.tool : 'select'; spatialState.panMode = false;
  if (raw.view) spatialState.view = { yaw: finite(raw.view.yaw, -Math.PI / 4), pitch: clamp(finite(raw.view.pitch, .48), -1.55, 1.55), zoom: clamp(finite(raw.view.zoom, 1), .62, 2.3), panX: clamp(finite(raw.view.panX, 0), -400, 400), panY: clamp(finite(raw.view.panY, 0), -400, 400) };
  spatialState.viewName = '恢复的视角'; spatialState.checkConstraints = !!raw.checkConstraints; spatialState.guides = raw.guides !== false;
  if (raw.reverse && Array.isArray(raw.reverse.front) && raw.reverse.front.length === 3) {
    const vals = a => Array.isArray(a) && a.length === 3 && a.every(v => Number.isInteger(v) && v >= 0 && v <= 3);
    if (vals(raw.reverse.front) && vals(raw.reverse.right) && Array.isArray(raw.reverse.top) && raw.reverse.top.length === 3 && raw.reverse.top.every(r => Array.isArray(r) && r.length === 3 && r.every(v => v === 0 || v === 1))) {
      spReverseInit(); const r = spatialState.reverse; r.front = raw.reverse.front.slice(); r.right = raw.reverse.right.slice(); r.top = raw.reverse.top.map(row => row.slice());
      const ex = Math.trunc(Number(raw.reverse.exact)); r.exact = ex > 0 && ex <= 27 ? String(ex) : ''; r.page = Math.max(0, Math.trunc(finite(raw.reverse.page, 0))); spReverseCompute();
    }
  }
  if (raw.net && LabNets.SHAPES[raw.net.kind]) { const net = LabNets.get(raw.net.kind, raw.net.variant || 0); spatialState.net = { kind: raw.net.kind, variant: net.variant, net, unfold: clamp(finite(raw.net.unfold, 0), 0, 1), playing: false, dir: 1, speed: [.6, 1, 1.5, 2.2].includes(+raw.net.speed) ? +raw.net.speed : 1, selected: spNetFace(net, raw.net.selected) ? raw.net.selected : net.root }; }
  if (raw.section && LabNets.SHAPES[raw.section.kind]) { const modes = SPATIAL_SECTION_MODES.map(m => m[0]); spatialState.section = { kind: raw.section.kind, azimuth: ((finite(raw.section.azimuth, 35) % 360) + 360) % 360, elevation: clamp(finite(raw.section.elevation, 45), 0, 90), offset: clamp(finite(raw.section.offset, 50), 4, 96), mode: modes.includes(raw.section.mode) ? raw.section.mode : 'whole', view: { yaw: finite(raw.section.view?.yaw, -Math.PI / 4), pitch: clamp(finite(raw.section.view?.pitch, .56), -.3, 1.45), zoom: clamp(finite(raw.section.view?.zoom, 1), .65, 2.05), panX: 0, panY: 0 } }; }
  labChallengeEnsure(); const c = spatialState.challenge; labChallengeStopTimer(); c.phase = 'idle'; c.timeLeft = c.duration; c.feedback = null; c.question = null; c.answered = false; c.mistakes = [];
  spatialState.reverseMode = 'explore'; spatialState.reverseAnswer = null;
  spatialState.tab = acceptedTabs.includes(raw.tab) && raw.tab !== 'challenge' ? raw.tab : 'build';
  spatialState.message = '已从本机恢复实验（保存于 ' + new Date(raw.savedAt || Date.now()).toLocaleString('zh-CN', { hour12: false }) + '）：模型、约束、展开设置与截面参数已还原。撤销历史不回放；正在进行的挑战已停止。'; spatialRender();
}
function spClone(cells) { return LabCore.clone(cells); }
function spSelectedCell() { const s = spatialState.selected; return s ? spatialState.cells.find(c => c.x === s.x && c.y === s.y && c.z === s.z) || null : null; }

/* ---------- 纯视图与 3D 绘制 ---------- */

function spViewVector(name) {
  const iso = { yaw: -Math.PI / 4, pitch: Math.atan(1 / Math.sqrt(2)), name: '等轴测' };
  return { iso, front: { yaw: 0, pitch: 0, name: '正视图方向' }, top: { yaw: 0, pitch: Math.PI / 2, name: '俯视图方向' }, right: { yaw: -Math.PI / 2, pitch: 0, name: '右视图方向' }, left: { yaw: Math.PI / 2, pitch: 0, name: '左视图方向' }, back: { yaw: Math.PI, pitch: 0, name: '后视图方向' }, bottom: { yaw: 0, pitch: -Math.PI / 2, name: '底视图方向' } }[name] || iso;
}
const SPATIAL_FACES = [
  { id: 'z+', n: [0, 0, 1], v: [[0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0, 1]] },
  { id: 'y-', n: [0, -1, 0], v: [[0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0]] },
  { id: 'x+', n: [1, 0, 0], v: [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]] },
  { id: 'x-', n: [-1, 0, 0], v: [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]] },
  { id: 'y+', n: [0, 1, 0], v: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]] },
  { id: 'z-', n: [0, 0, -1], v: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]] }
];
const SPATIAL_FACE_DIR = Object.fromEntries(SPATIAL_FACES.map(f => [f.id, f.n]));

/** 软件正交投影：绕 z 轴 yaw，再绕 x 轴 pitch；屏幕 y 向上取负。 */
function spatialSVG(cells, options = {}) {
  const view = options.view || spatialState.view, yaw = view.yaw, pitch = view.pitch, zoom = view.zoom == null ? 1 : view.zoom;
  const n = options.size || SPATIAL_SIZE, center = n / 2, W = options.width || 650, H = options.height || 490;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const k = (options.scale || 61) * zoom;
  const ox = W / 2 + (view.panX || 0), oy = H / 2 + (view.panY || 0) - 4;
  const rot = (x, y, z) => { const X = x - center, Y = y - center, Z = z - center, x1 = X * cy - Y * sy, y1 = X * sy + Y * cy; return { x: x1, z: y1 * sp + Z * cp, depth: y1 * cp - Z * sp }; };
  const pt = p => { const r = rot(p[0], p[1], p[2]); return [ox + k * r.x, oy - k * r.z]; };
  const pts = a => a.map(p => pt(p).map(x => x.toFixed(1)).join(',')).join(' ');
  let bg = '';
  if (options.grid !== false) {
    let lines = '';
    for (let i = 0; i <= n; i++) {
      const a = pt([i, 0, 0]), b = pt([i, n, 0]), c = pt([0, i, 0]), d = pt([n, i, 0]);
      lines += '<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) + '" /><line x1="' + c[0].toFixed(1) + '" y1="' + c[1].toFixed(1) + '" x2="' + d[0].toFixed(1) + '" y2="' + d[1].toFixed(1) + '" />';
    }
    bg = '<g class="sp-ground" aria-hidden="true">' + lines + '</g>';
  }
  let axes = '';
  if (options.grid !== false && options.axes !== false) {
    const o = pt([0, 0, 0]), ax = pt([n, 0, 0]), ay = pt([0, n, 0]), az = pt([0, 0, n]);
    axes = '<g class="sp-axes" aria-hidden="true"><line class="sp-axis sp-axis-x" x1="' + o[0].toFixed(1) + '" y1="' + o[1].toFixed(1) + '" x2="' + ax[0].toFixed(1) + '" y2="' + ax[1].toFixed(1) + '"/><line class="sp-axis sp-axis-y" x1="' + o[0].toFixed(1) + '" y1="' + o[1].toFixed(1) + '" x2="' + ay[0].toFixed(1) + '" y2="' + ay[1].toFixed(1) + '"/><line class="sp-axis sp-axis-z" x1="' + o[0].toFixed(1) + '" y1="' + o[1].toFixed(1) + '" x2="' + az[0].toFixed(1) + '" y2="' + az[1].toFixed(1) + '"/><circle cx="' + o[0].toFixed(1) + '" cy="' + o[1].toFixed(1) + '" r="2.7" class="sp-axis-origin"/><text class="sp-axis-label sp-axis-label-x" x="' + (ax[0] + 5).toFixed(1) + '" y="' + (ax[1] + 15).toFixed(1) + '">x 右</text><text class="sp-axis-label sp-axis-label-y" x="' + (ay[0] + 5).toFixed(1) + '" y="' + (ay[1] + 15).toFixed(1) + '">y 后</text><text class="sp-axis-label sp-axis-label-z" x="' + (az[0] + 7).toFixed(1) + '" y="' + (az[1] - 4).toFixed(1) + '">z 上</text></g>';
  }
  const visible = [];
  const raySet = options.interactive !== false && spatialState.ray ? new Set(spatialState.ray.cells.map(c => c.x + ',' + c.y + ',' + c.z)) : null;
  for (const cell of cells) for (const f of SPATIAL_FACES) {
    const nx = cell.x + f.n[0], ny = cell.y + f.n[1], nz = cell.z + f.n[2];
    if (LabCore.has(cells, nx, ny, nz)) continue;
    const ny1 = f.n[0] * sy + f.n[1] * cy, nd = ny1 * cp - f.n[2] * sp;
    if (nd >= -0.001) continue;
    const rn = rot(f.n[0], f.n[1], f.n[2]);
    const a = f.v.map(v => [cell.x + v[0], cell.y + v[1], cell.z + v[2]]);
    const r = a.map(v => rot(v[0], v[1], v[2]));
    const depth = r.reduce((s, p) => s + p.depth, 0) / r.length;
    const sel = spatialState.selected && spatialState.selected.x === cell.x && spatialState.selected.y === cell.y && spatialState.selected.z === cell.z;
    const rayHit = !!(raySet && raySet.has(cell.x + ',' + cell.y + ',' + cell.z));
    visible.push({ depth, id: f.id, attr: options.interactive === false ? '' : 'data-vox="' + cell.x + ',' + cell.y + ',' + cell.z + '" data-face="' + f.id + '" tabindex="0" role="button"', sel, rayHit, points: pts(a), cell });
  }
  visible.sort((a, b) => b.depth - a.depth);
  const faceHtml = visible.map(f => '<polygon class="sp-face sp-face-' + f.id.replace('+', 'p').replace('-', 'm') + (f.sel ? ' selected' : '') + (f.rayHit ? ' ray' : '') + '" points="' + f.points + '" ' + f.attr + '><title>(' + (f.cell.x + 1) + ', ' + (f.cell.y + 1) + ', ' + (f.cell.z + 1) + ') · ' + f.id + '</title></polygon>').join('');
  const aria = options.interactive === false ? '小正方体组合的预览图' : '可拖动旋转的小正方体组合，点击方块可操作';
  return '<svg xmlns="http://www.w3.org/2000/svg" class="sp-svg" viewBox="0 0 ' + W + ' ' + H + '" role="' + (options.interactive === false ? 'img' : 'application') + '" aria-label="' + aria + '">' + bg + faceHtml + axes + '</svg>';
}

/* ---------- 历史、工具与事件 ---------- */

function spPaintViewport() {
  const box = $('spatialCanvas'); if (!box) return;
  box.innerHTML = spatialSVG(spatialState.cells);
  const tag = $('spatialOrientation'); if (tag) tag.textContent = spatialState.viewName + ' · 可拖动';
}
function spSchedulePaint() { if (spatialState.raf) return; spatialState.raf = requestAnimationFrame(() => { spatialState.raf = 0; spPaintViewport(); }); }
function spSetView(name) {
  const v = spViewVector(name); spatialState.view = { yaw: v.yaw, pitch: v.pitch, zoom: 1, panX: 0, panY: 0 }; spatialState.viewName = v.name; spPaintViewport();
}
function spZoom(factor) { spatialState.view.zoom = LabCore.clamp(spatialState.view.zoom * factor, 0.62, 2.3); spatialState.viewName = '自由视角'; spPaintViewport(); }
function spCenterView() { spatialState.view.zoom = 1; spatialState.view.panX = 0; spatialState.view.panY = 0; spPaintViewport(); }
function spPanMode(checked) { spatialState.panMode = !!checked; spatialRender(); }
function spTool(name) { if (!SPATIAL_TOOL_INFO[name]) return; spatialState.tool = name; if (name !== 'move') { /* 选择保留，便于对照投影 */ } spatialRender(); }
function spToast(text) { spatialState.message = text; const el = $('labStatus'); if (el) { el.textContent = text; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } if (typeof toast === 'function') toast(text); }

function spCommit(next, message) {
  const before = spatialState.cells;
  const norm = LabCore.normalize(next, [SPATIAL_SIZE, SPATIAL_SIZE, SPATIAL_SIZE]);
  const answerMode = spAnswerActive();
  if (!norm.length && !answerMode && spatialState.tab !== 'build') { spToast('当前模式至少要保留一个小正方体。'); return false; }
  spatialState.history.push(spClone(before)); if (spatialState.history.length > 80) spatialState.history.shift();
  spatialState.future = []; spatialState.cells = norm;
  spatialState.ray = null;
  if (answerMode) spatialState.reverseAnswer.feedback = null;
  if (spatialState.selected && !spSelectedCell()) spatialState.selected = null;
  const actionText = message || LabCore.describeChange(before, norm);
  spatialState.lastAction = { at: new Date().toISOString(), text: actionText, before: LabCore.clone(before), after: LabCore.clone(norm) };
  spatialState.message = actionText;
  spatialState.checkConstraints = spatialState.checkConstraints && !!spatialState.reverse;
  spatialRender();
  return true;
}
function spUndo() {
  if (!spatialState.history.length) return;
  spatialState.future.push(spClone(spatialState.cells)); spatialState.cells = spatialState.history.pop();
  spatialState.ray = null; spatialState.lastAction = null;
  if (spatialState.selected && !spSelectedCell()) spatialState.selected = null;
  if (spAnswerActive()) spatialState.reverseAnswer.feedback = null;
  spatialState.message = '已撤销上一步。当前 ' + spatialState.cells.length + ' 个小正方体。'; spatialRender();
}
function spRedo() {
  if (!spatialState.future.length) return;
  spatialState.history.push(spClone(spatialState.cells)); spatialState.cells = spatialState.future.pop();
  spatialState.ray = null; spatialState.lastAction = null;
  if (spatialState.selected && !spSelectedCell()) spatialState.selected = null;
  if (spAnswerActive()) spatialState.reverseAnswer.feedback = null;
  spatialState.message = '已重做。当前 ' + spatialState.cells.length + ' 个小正方体。'; spatialRender();
}
function spLoadPreset(id) {
  const p = SPATIAL_PRESETS.find(x => x.id === id); if (!p) return;
  const next = LabCore.fromHeights(p.heights);
  spatialState.selected = null;
  if (!spCommit(next, '已载入“' + p.name + '”示例（' + next.length + ' 个小正方体）。这是探索用模型，不是题目答案。')) return;
}
function spResetModel() {
  const p = SPATIAL_PRESETS[0], next = LabCore.fromHeights(p.heights);
  spatialState.selected = null;
  spCommit(next, '已重置为“阶梯”初始模型。');
}
function spClearModel() {
  spatialState.selected = null;
  if (spAnswerActive()) spCommit([], '已清空当前作答模型；可以点“第 z 层”的坐标格从空白重新搭，或按撤销恢复。');
  else spCommit([], '已清空为空白模型。点“放置起始方块”可从空白重新搭；空模型照常显示三张空白视图，可按撤销恢复。');
}
function spStartCube() { if (spatialState.cells.length) { spToast('模型里已有方块；直接切到“添加”后点露出的面，或用移动按钮调整。'); return; } spatialState.selected = { x: 1, y: 1, z: 0 }; spCommit([{ x: 1, y: 1, z: 0 }], '已在 (2, 2, 1) 放置第一个方块。切到“添加”后点它露出的面可以继续长出新方块；也可用“移动”沿轴挪动。'); }
function spSelect(cell) {
  if (!cell) return;
  spatialState.selected = { x: cell.x, y: cell.y, z: cell.z };
  spatialState.ray = null;
}
/** 二维视图格 → 三维取样射线：返回该投影格上所有真实存在的体素。 */
function spRayCells(view, row, col) {
  const N = SPATIAL_SIZE, cells = [];
  for (const c of spatialState.cells) {
    let hit = false;
    if (view === 'front') hit = c.x === col && c.z === N - 1 - row;
    else if (view === 'top') hit = c.x === col && c.y === N - 1 - row;
    else if (view === 'right') hit = c.y === col && c.z === N - 1 - row;
    else if (view === 'left') hit = c.y === N - 1 - col && c.z === N - 1 - row;
    if (hit) cells.push({ x: c.x, y: c.y, z: c.z });
  }
  return cells;
}
function spProjectionPick(view, row, col) {
  const cells = spRayCells(view, row, col), name = spViewName(view);
  spatialState.selected = null;
  if (!cells.length) {
    spatialState.ray = null;
    spatialState.message = '你点击了' + name + '的空白投影格：三维模型在这一方向上没有对应方块。'; spatialRender(); return;
  }
  spatialState.ray = { view, row, col, cells };
  spatialState.tool = 'select';
  const xs = [...new Set(cells.map(c => c.x + 1))], ys = [...new Set(cells.map(c => c.y + 1))], zs = [...new Set(cells.map(c => c.z + 1))];
  const axis = view === 'front' || view === 'top' ? '深度 y' : '横向 x';
  spatialState.message = '从' + name + '反选三维区域：该投影格对应 ' + cells.length + ' 个方块（' + (xs.length > 1 ? 'x=' + xs.join('/') : ys.length > 1 ? 'y=' + ys.join('/') : zs.length > 1 ? 'z=' + zs.join('/') : 'x=' + xs[0] + ', y=' + ys[0] + ', z=' + zs[0]) + (cells.length > 1 ? '，沿' + axis + '排列' : '') + '），已在三维模型中用亮蓝色描边高亮。';
  spatialRender();
}
function spHandleBlock(cell, faceId) {
  const mode = spatialState.tool;
  if (mode === 'select') { spSelect(cell); spatialState.message = '已选择 (' + (cell.x + 1) + ', ' + (cell.y + 1) + ', ' + (cell.z + 1) + ')。右侧三张视图中的对应投影格已用橙色标出。'; spatialRender(); return; }
  if (mode === 'delete') {
    const next = spClone(spatialState.cells); const target = { x: cell.x, y: cell.y, z: cell.z }; LabCore.remove(next, cell.x, cell.y, cell.z); spatialState.selected = null;
    spCommit(next, '删除了 (' + (cell.x + 1) + ', ' + (cell.y + 1) + ', ' + (cell.z + 1) + ') 的方块。' + LabCore.describeChange(spatialState.cells, next)); return;
  }
  if (mode === 'add') {
    const d = SPATIAL_FACE_DIR[faceId] || []; const x = cell.x + d[0], y = cell.y + d[1], z = cell.z + d[2];
    if (!d.length || x < 0 || y < 0 || z < 0 || x >= SPATIAL_SIZE || y >= SPATIAL_SIZE || z >= SPATIAL_SIZE) { spToast('超出 4×4×4 实验区，无法在这个面上添加。'); return; }
    if (LabCore.has(spatialState.cells, x, y, z)) { spToast('那个位置已经有方块了。'); return; }
    if (spAnswerActive()) { const place = LabReverseMvp.checkPlacement(spatialState.cells, { x, y, z }, spAnswerTaskState().allowed); if (!place.ok) { spToast(place.reason); return; } }
    const next = spClone(spatialState.cells); LabCore.add(next, x, y, z); spatialState.selected = { x, y, z };
    spCommit(next, '在 (' + (x + 1) + ', ' + (y + 1) + ', ' + (z + 1) + ') 新增方块。' + LabCore.describeChange(spatialState.cells, next)); return;
  }
  if (mode === 'move') { spSelect(cell); spatialState.message = '已选中 (' + (cell.x + 1) + ', ' + (cell.y + 1) + ', ' + (cell.z + 1) + ')。请用方向按钮移动它；如果目标位置已有方块会提示。'; spatialRender(); }
}
function spNudge(dx, dy, dz) {
  const s = spatialState.selected; if (!s) { spToast('请先切到“选择”或“移动”，点选一个方块。'); return; }
  const x = s.x + dx, y = s.y + dy, z = s.z + dz;
  if (x < 0 || y < 0 || z < 0 || x >= SPATIAL_SIZE || y >= SPATIAL_SIZE || z >= SPATIAL_SIZE) { spToast('移动后会超出 4×4×4 实验区。'); return; }
  if (LabCore.has(spatialState.cells, x, y, z)) { spToast('目标位置已有方块，不能重叠。'); return; }
  if (spAnswerActive()) { const place = LabReverseMvp.checkPlacement(spatialState.cells, { x, y, z }, spAnswerTaskState().allowed); if (!place.ok) { spToast(place.reason); return; } }
  const next = spClone(spatialState.cells); const i = next.findIndex(c => c.x === s.x && c.y === s.y && c.z === s.z); if (i < 0) return;
  next[i] = { x, y, z }; spatialState.selected = { x, y, z };
  spCommit(next, '把 (' + (s.x + 1) + ', ' + (s.y + 1) + ', ' + (s.z + 1) + ') 移动到了 (' + (x + 1) + ', ' + (y + 1) + ', ' + (z + 1) + ')。' + LabCore.describeChange(spatialState.cells, next));
}
function spatialBindEvents() {
  const box = $('spatialCanvas'); if (!box) return;
  box.onpointerdown = e => {
    if (e.button !== undefined && e.button !== 0 && e.button !== 1) return;
    const target = e.target.closest ? e.target.closest('[data-vox]') : null;
    spatialState.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: spatialState.view.yaw, pitch: spatialState.view.pitch, panX: spatialState.view.panX, panY: spatialState.view.panY, moved: false, pan: e.shiftKey || e.button === 1 || spatialState.panMode, target };
    try { box.setPointerCapture(e.pointerId); } catch { /* ignore */ } e.preventDefault();
  };
  box.onpointermove = e => {
    const d = spatialState.drag; if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true; if (!d.moved) return;
    if (d.pan) { spatialState.view.panX = d.panX + dx; spatialState.view.panY = d.panY + dy; }
    else { spatialState.view.yaw = d.yaw - dx * 0.009; spatialState.view.pitch = LabCore.clamp(d.pitch + dy * 0.008, -1.55, 1.55); spatialState.viewName = '自由视角'; }
    spSchedulePaint();
  };
  const finish = e => {
    const d = spatialState.drag; if (!d || (e.pointerId !== undefined && d.id !== e.pointerId)) return; spatialState.drag = null;
    try { box.releasePointerCapture(d.id); } catch { /* ignore */ }
    if (!d.moved && d.target && !d.pan) { const p = d.target.getAttribute('data-vox').split(',').map(Number); spHandleBlock({ x: p[0], y: p[1], z: p[2] }, d.target.getAttribute('data-face')); }
  };
  box.onpointerup = finish; box.onpointercancel = () => { spatialState.drag = null; };
  box.onwheel = e => { e.preventDefault(); spatialState.view.zoom = LabCore.clamp(spatialState.view.zoom * Math.exp(-e.deltaY * 0.001), 0.62, 2.3); spatialState.viewName = '自由视角'; spSchedulePaint(); };
  box.onkeydown = e => {
    if (!e.target.matches || !e.target.matches('[data-vox]')) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const p = e.target.getAttribute('data-vox').split(',').map(Number); spHandleBlock({ x: p[0], y: p[1], z: p[2] }, e.target.getAttribute('data-face')); }
  };
  box.ondblclick = e => { const shape = e.target.closest ? e.target.closest('[data-vox]') : null; if (shape) { const p = shape.getAttribute('data-vox').split(',').map(Number); spSelect({ x: p[0], y: p[1], z: p[2] }); spatialRender(); } };
}

/* ---------- 界面渲染 ---------- */

function spatialProjectionCard(view, options = {}) {
  const p = LabCore.projection(spatialState.cells, view, { nx: SPATIAL_SIZE, ny: SPATIAL_SIZE, nz: SPATIAL_SIZE });
  const name = options.name || spViewName(view);
  const sel = spatialState.selected; let html = '';
  for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) {
    let hit = false;
    if (sel) {
      if (view === 'front') hit = sel.x === c && SPATIAL_SIZE - 1 - sel.z === r;
      else if (view === 'top') hit = sel.x === c && SPATIAL_SIZE - 1 - sel.y === r;
      else if (view === 'left') hit = sel.y === SPATIAL_SIZE - 1 - c && SPATIAL_SIZE - 1 - sel.z === r;
      else hit = sel.y === c && SPATIAL_SIZE - 1 - sel.z === r;
    }
    const rayHit = !!(spatialState.ray && spatialState.ray.view === view && spatialState.ray.row === r && spatialState.ray.col === c);
    html += '<button type="button" class="sp-cell' + (p.grid[r][c] ? ' on' : '') + (hit ? ' hit' : '') + (rayHit ? ' rayhit' : '') + '" onclick="spProjectionPick(\'' + view + '\',' + r + ',' + c + ')" aria-label="' + spEsc(name) + '第' + (c + 1) + '列第' + (r + 1) + '行，' + (p.grid[r][c] ? '实格' : '空格') + '，点击定位三维区域"></button>';
  }
  return '<div class="sp-viewcard"><div class="sp-vc-head"><strong>' + name + '</strong><small>' + spViewHint(view) + '</small></div><div class="sp-grid" style="--cols:' + p.cols + ';--rows:' + p.rows + '" role="img" aria-label="' + name + '，' + p.filled.size + ' 个实格">' + html + '</div></div>';
}
function spatialCheckHtml() {
  if (!spatialState.reverse) return '';
  if (!spatialState.checkConstraints) return '<div class="sp-check sp-check-idle"><strong>用反推约束检查这个模型？</strong><p>你正在自由搭建。点击下方按钮，可用“视图反推”里的三组视图检验当前模型。</p><button type="button" class="sp-btn" onclick="labStartCheck()">开始校验当前模型</button></div>';
  const r = spatialState.reverse, diffs = LabCore.compareConstraints(spatialState.cells, r.constraints), stacked = LabCore.isStacked(spatialState.cells);
  let html = '<div class="sp-check ' + (diffs.length ? 'sp-check-warn' : 'sp-check-ok') + '"><strong>' + (diffs.length ? '当前模型还不满足三组视图（' + diffs.length + ' 处差异）' : '当前模型满足全部视图约束') + '</strong>';
  if (!stacked) html += '<p class="sp-warnline">当前模型有悬空方块；反推的枚举只针对每列从地面叠放的模型，以下按当前实际体素投影核对。</p>';
  if (diffs.length) html += '<ul>' + diffs.map(d => '<li>' + spEsc(spLocalizeDiffText(d)) + '</li>').join('') + '</ul>';
  else html += '<p>它是有效候选解。即使和出题时预想的模型不同，只要三组投影都满足，就不能判错。</p>';
  html += '<button type="button" class="sp-btn" onclick="labTab(\'reverse\')">返回视图反推</button></div>';
  return html;
}
function labToggleGuides() { spatialState.guides = !spatialState.guides; spatialState.message = spatialState.guides ? '已显示第一角画法的投影对应辅助线：竖向看长对正，横向看高平齐，45° 线传递宽相等。' : '已关闭辅助线，只保留三视图和投影格。仍可点击方块核对三张图中的橙色投影格。'; spatialRender(); }
/** 大学第一角画法：主视图左上、俯视图正下方、左视图正右方，共用单位格并对齐。 */
function spatialEngineeringSVG() {
  const nx = SPATIAL_SIZE, ny = SPATIAL_SIZE, nz = SPATIAL_SIZE, cell = 32, mainX = 93, mainY = 58, gap = 64, leftX = mainX + nx * cell + gap, topY = mainY + nz * cell + gap;
  const pf = LabCore.projection(spatialState.cells, 'front', { nx, ny, nz }), pt = LabCore.projection(spatialState.cells, 'top', { nx, ny, nz }), pl = LabCore.projection(spatialState.cells, 'left', { nx, ny, nz });
  const sel = spatialState.selected;
  const hit = (view, r, c) => !!sel && (view === 'front' ? sel.x === c && nz - 1 - sel.z === r : view === 'top' ? sel.x === c && ny - 1 - sel.y === r : sel.y === ny - 1 - c && nz - 1 - sel.z === r);
  let guides = '';
  if (spatialState.guides) {
    let s = '<g class="sp-eng-guides" aria-hidden="true">';
    for (let c = 0; c <= nx; c++) { const x = mainX + c * cell; s += '<line class="sp-eng-long" x1="' + x + '" y1="' + mainY + '" x2="' + x + '" y2="' + (topY + ny * cell) + '"/>'; }
    for (let r = 0; r <= nz; r++) { const y = mainY + r * cell; s += '<line class="sp-eng-high" x1="' + mainX + '" y1="' + y + '" x2="' + (leftX + ny * cell) + '" y2="' + y + '"/>'; }
    s += '<line class="sp-eng-width" x1="' + leftX + '" y1="' + topY + '" x2="' + (leftX + ny * cell) + '" y2="' + (topY + ny * cell) + '"/>';
    for (let r = 0; r <= ny; r++) { const y = topY + r * cell, xm = leftX + r * cell; s += '<path class="sp-eng-width" d="M' + (mainX + nx * cell) + ' ' + y + 'H' + xm + 'V' + mainY + '"/>'; }
    s += '</g>'; guides = s;
  }
  function grid(view, p, x0, y0) {
    let s = '';
    for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) {
      const h = hit(view, r, c), rayHit = !!(spatialState.ray && spatialState.ray.view === view && spatialState.ray.row === r && spatialState.ray.col === c);
      s += '<rect x="' + (x0 + c * cell + 1) + '" y="' + (y0 + r * cell + 1) + '" width="' + (cell - 2) + '" height="' + (cell - 2) + '" rx="3" class="sp-eng-cell' + (p.grid[r][c] ? ' on' : '') + (h ? ' hit' : '') + (rayHit ? ' rayhit' : '') + '" onclick="spProjectionPick(\'' + view + '\',' + r + ',' + c + ')"/>';
    }
    return s;
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" class="sp-eng-svg" viewBox="0 0 500 420" role="img" aria-label="第一角画法标准三视图：主视图在左上、俯视图在正下方、左视图在正右方，显示投影对应辅助线状态">' + guides +
    '<text class="sp-eng-label" x="' + (mainX + nx * cell / 2) + '" y="' + (mainY - 14) + '" text-anchor="middle">主视图</text>' +
    '<text class="sp-eng-label" x="' + (leftX + ny * cell / 2) + '" y="' + (mainY - 14) + '" text-anchor="middle">左视图</text>' +
    '<text class="sp-eng-label" x="' + (mainX + nx * cell / 2) + '" y="' + (topY - 12) + '" text-anchor="middle">俯视图</text>' +
    grid('front', pf, mainX, mainY) + grid('left', pl, leftX, mainY) + grid('top', pt, mainX, topY) +
    '<text class="sp-eng-caption" x="' + (mainX + nx * cell / 2) + '" y="' + (topY + ny * cell + 24) + '" text-anchor="middle">长对正 · 主视图与俯视图同列</text>' +
    '<text class="sp-eng-caption" x="' + (leftX + ny * cell / 2) + '" y="' + (topY + ny * cell + 24) + '" text-anchor="middle">高平齐 · 45° 线传宽</text></svg>';
}
function spEngineeringViewsHtml(g) {
  const cards = '<div class="sp-legacy-cards" hidden aria-hidden="true">' + spatialProjectionCard('front') + spatialProjectionCard('top') + spatialProjectionCard(spThirdView()) + '</div>';
  return '<aside class="sp-panel sp-views sp-eng-views"><div class="sp-eng-head"><div><h3>标准三视图 <small>第一角画法 · 单位格对齐</small></h3></div><button type="button" class="sp-guide-toggle' + (spatialState.guides ? ' on' : '') + '" aria-pressed="' + (!!spatialState.guides) + '" onclick="labToggleGuides()">辅助线：' + (spatialState.guides ? '开' : '关') + '</button></div><div class="sp-eng-layout"><div class="sp-eng-figure">' + spatialEngineeringSVG() + '</div><div class="sp-eng-notes"><div class="sp-eng-rule long"><b>长对正</b><span>主视图与俯视图：同列左右对正，长度相等。</span></div><div class="sp-eng-rule high"><b>高平齐</b><span>主视图与左视图：同行上下平齐，高度相等。</span></div><div class="sp-eng-rule width"><b>宽相等</b><span>俯视图的上下宽度 = 左视图的左右宽度；沿 45° 辅助线对应。</span></div><p class="sp-small">第一角画法：主视图在左上，俯视图在主视图正下方，左视图在主视图正右方。左视图从物体左侧观察，左右方向按镜像投影重算；点选方块可同时核对三图中的橙色格。</p>' + spatialCheckHtml() + '</div></div>' + cards + '</aside>';
}
function spBuilderHtml() {
  const g = spGrade(), st = spatialState, sel = spSelectedCell(), n = st.cells.length;
  const third = spThirdView();
  const toolButtons = Object.entries(SPATIAL_TOOL_INFO).map(([id, t]) => '<button type="button" class="sp-tool' + (st.tool === id ? ' on' : '') + '" aria-pressed="' + (st.tool === id) + '" onclick="spTool(\'' + id + '\')">' + t.label + '</button>').join('');
  const viewButtons = SPATIAL_VIEW_BUTTONS.map(([id, label]) => '<button type="button" class="sp-viewbtn' + (st.viewName === spViewVector(id).name ? ' on' : '') + '" onclick="spSetView(\'' + id + '\')">' + label + '</button>').join('');
  const presets = SPATIAL_PRESETS.map(p => '<button type="button" class="sp-preset" onclick="spLoadPreset(\'' + p.id + '\')">' + p.name + '</button>').join('');
  const selection = sel ? '已选方块：第 ' + (sel.x + 1) + ' 列、第 ' + (sel.y + 1) + ' 排、第 ' + (sel.z + 1) + ' 层。三张视图的橙色格是它的对应投影。' : '还没有选中方块。切到“选择”后点一个方块，观察它在三张视图中的位置。';
  const pad = [['←', -1, 0, 0, 'x−'], ['→', 1, 0, 0, 'x+'], ['前', 0, -1, 0, 'y−'], ['后', 0, 1, 0, 'y+'], ['上', 0, 0, 1, 'z+'], ['下', 0, 0, -1, 'z−']].map(a => '<button type="button" onclick="spNudge(' + a[1] + ',' + a[2] + ',' + a[3] + ')">' + a[0] + '</button>').join('');
  const regularViews = '<aside class="sp-panel sp-views"><h3>三视图 <small>模型变了，图就变</small></h3><div class="sp-viewcards">' + spatialProjectionCard('front') + spatialProjectionCard('top') + spatialProjectionCard(third) + '</div>' +
    '<p class="sp-small">' + (g.label === '小学' ? '看一看：从不同方向观察同一个物体，看到的方格可能不同。' : spViewName('front') + '不显示前后距离，' + spViewName('top') + '不显示高度，' + spViewName(third) + '不显示左右位置。') + '</p>' + spatialCheckHtml() + '</aside>';
  return '<div class="sp-builder' + (g.engineering ? ' engineering-layout' : '') + '">' +
    '<aside class="sp-panel sp-controls"><h3>动手搭建 <small>' + n + ' 个小正方体</small></h3><div class="sp-toolgrid">' + toolButtons + '</div><p class="sp-instruction">' + SPATIAL_TOOL_INFO[st.tool].text + '</p>' +
      '<div class="sp-history"><button type="button" onclick="spUndo()" ' + (st.history.length ? '' : 'disabled') + '>↶ 撤销</button><button type="button" onclick="spRedo()" ' + (st.future.length ? '' : 'disabled') + '>重做 ↷</button><button type="button" onclick="spResetModel()">重置</button><button type="button" onclick="spClearModel()">清空重搭</button></div>' + (n === 0 ? '<button type="button" class="sp-btn primary sp-startcube" onclick="spStartCube()">＋ 放置起始方块（第2列·第2排·第1层）</button>' : '') +
      '<h4>探索模型</h4><div class="sp-presets">' + presets + '</div>' +
      '<h4>移动所选方块</h4><div class="sp-pad" aria-label="移动所选方块">' + pad + '</div><p class="sp-small">“前/后”改变离你的远近，“上/下”改变层数。移动模式不会旋转模型。</p>' +
      '<label class="sp-switch"><input type="checkbox" ' + (st.panMode ? 'checked' : '') + ' onchange="spPanMode(this.checked)"> 平移模式（拖动移动画面）</label>' +
    '</aside>' +
    '<section class="sp-stage"><div class="sp-viewbar" aria-label="观察方向"><span>观察方向</span>' + viewButtons + '</div>' +
      '<div class="sp-viewport"><div class="sp-vphead"><span id="spatialOrientation">' + st.viewName + ' · 可拖动</span><small>' + (st.panMode ? '平移模式：拖动移动画面' : '拖动旋转 · 滚轮缩放 · Shift＋拖动平移') + '</small></div><div id="spatialCanvas" class="sp-canvas' + (st.panMode ? ' panning' : '') + '">' + spatialSVG(st.cells) + '</div>' +
      '<div class="sp-zoombar"><button type="button" onclick="spZoom(0.88)" aria-label="缩小">−</button><button type="button" onclick="spCenterView()">适配</button><button type="button" onclick="spZoom(1.14)" aria-label="放大">＋</button></div></div>' +
      '<div class="sp-selection" id="spatialSelection">' + selection + '</div>' +
      '<div class="sp-tip"><b>实时同步</b>　旋转或平移只改变观察方向，不改模型和视图；只有添加、删除、移动方块才会改变投影。所有视图由同一份体素数据计算。</div>' +
    '</section>' +
    (g.engineering ? spEngineeringViewsHtml(g) : regularViews) +
  '</div>';
}

/* ---------- 二维视图反推 ---------- */

function spReverseInit() {
  const sample = [[2, 1, 0], [1, 3, 1], [0, 1, 2]];
  const c = LabCore.heightConstraints(sample);
  spatialState.reverse = { n: 3, front: c.front.slice(), right: c.right.slice(), top: c.top.map(r => r.slice()), page: 0, exact: '', constraints: c, enumResult: null, filtered: [], shown: [] };
  spReverseCompute();
}
function spReverseCompute() {
  const r = spatialState.reverse; if (!r) return;
  r.constraints = { size: r.n, front: r.front.slice(), right: r.right.slice(), top: r.top.map(row => row.slice()) };
  r.enumResult = LabCore.enumerateHeights(r.constraints);
  let filtered = r.enumResult.solutions;
  const exact = Math.trunc(Number(r.exact));
  if (Number.isFinite(exact) && exact > 0) filtered = LabCore.candidatesWithCount(filtered, exact);
  r.filtered = filtered;
  r.maxPage = Math.max(0, Math.ceil(filtered.length / 6) - 1); if (r.page > r.maxPage) r.page = r.maxPage;
  r.pageCount = 6; r.shown = filtered.slice(r.page * 6, r.page * 6 + 6);
}
function labRevCycle(axis, index) {
  const r = spatialState.reverse; if (!r) return;
  if (axis === 'front' || axis === 'right') r[axis][index] = (r[axis][index] + 1) % (r.n + 1);
  else if (axis === 'left') { const y = r.n - 1 - index; r.right[y] = (r.right[y] + 1) % (r.n + 1); }
  r.page = 0; spReverseCompute(); spatialState.checkConstraints = true; spatialRender();
}
function labRevToggleTop(x, y) { const r = spatialState.reverse; if (!r) return; r.top[y][x] = r.top[y][x] ? 0 : 1; r.page = 0; spReverseCompute(); spatialState.checkConstraints = true; spatialRender(); }
function labRevExact(value) { const r = spatialState.reverse; if (!r) return; const n = Math.max(0, Math.min(27, Math.floor(Number(value) || 0))); r.exact = n ? String(n) : ''; r.page = 0; spReverseCompute(); spatialRender(); }
function labRevReset() { spReverseInit(); spatialRender(); }
function labRevDemo(kind) {
  const r = spatialState.reverse; if (!r) return;
  let c;
  if (kind === 'unique') c = LabCore.heightConstraints([[0, 0, 0], [0, 2, 0], [0, 0, 0]]);
  else if (kind === 'none') c = { size: 3, front: [3, 0, 0], right: [1, 0, 0], top: [[1, 0, 0], [0, 0, 0], [0, 0, 0]] };
  else c = LabCore.heightConstraints([[2, 1, 0], [1, 3, 1], [0, 1, 2]]);
  r.front = c.front.slice(); r.right = c.right.slice(); r.top = c.top.map(row => row.slice()); r.exact = ''; r.page = 0;
  spReverseCompute(); spatialState.checkConstraints = true; spatialRender();
}
function labRevPage(delta) { const r = spatialState.reverse; if (!r) return; r.page = LabCore.clamp(r.page + delta, 0, r.maxPage); r.shown = r.filtered.slice(r.page * 6, r.page * 6 + 6); spatialRender(); }
function labStartCheck() { if (!spatialState.reverse) spReverseInit(); spatialState.checkConstraints = true; spatialRender(); }
function labUseCandidate(index) {
  const r = spatialState.reverse, sol = r && r.shown[index]; if (!sol) return;
  const next = LabCore.fromHeights(sol);
  spatialState.history.push(spClone(spatialState.cells)); spatialState.future = []; spatialState.cells = next; spatialState.selected = null; spatialState.ray = null; spatialState.tool = 'select'; spatialState.checkConstraints = true;
  spatialState.message = '已载入第 ' + (r.page * 6 + index + 1) + ' 个有效候选（' + next.length + ' 块）。继续编辑即可实时检查三视图是否仍满足。';
  spatialState.tab = 'build'; spatialRender();
}
function spReverseColumn(axis, index, value, n) {
  let cells = '';
  for (let z = n; z >= 1; z--) cells += '<i class="' + (z <= value ? 'on' : '') + '"></i>';
  return '<button type="button" class="sp-rvcol" onclick="labRevCycle(\'' + axis + '\',' + index + ')" aria-label="' + spEsc(spViewName(axis)) + '第' + (index + 1) + '列，当前高度' + value + '，点击增加"><span class="sp-rvstack">' + cells + '</span><b>' + (index + 1) + '</b></button>';
}
/* ---------- 反向三视图 MVP：三维自由作答 ---------- */
function spAnswerActive() { return spatialState.reverseMode === 'answer' && !!spatialState.reverseAnswer && spatialState.tab === 'reverse'; }
function spAnswerTaskState() { return LabReverseMvp.getTask(spatialState.reverseAnswer?.taskId) || LabReverseMvp.tasks[0]; }
function spAnswerCaptureFree() {
  const s = spatialState;
  return { cells: LabCore.clone(s.cells), history: s.history.map(h => LabCore.clone(h)), future: s.future.map(h => LabCore.clone(h)), selected: s.selected ? { ...s.selected } : null, tool: s.tool, view: { ...s.view }, viewName: s.viewName, checkConstraints: s.checkConstraints, lastAction: s.lastAction ? { at: s.lastAction.at, text: s.lastAction.text, before: LabCore.clone(s.lastAction.before), after: LabCore.clone(s.lastAction.after) } : null };
}
function spAnswerArchive() {
  const a = spatialState.reverseAnswer; if (!a) return;
  a.cells = LabCore.clone(spatialState.cells); a.history = spatialState.history.map(h => LabCore.clone(h)); a.future = spatialState.future.map(h => LabCore.clone(h)); a.selected = spatialState.selected ? { ...spatialState.selected } : null;
}
function spAnswerApplySaved() {
  const a = spatialState.reverseAnswer;
  spatialState.cells = LabCore.clone(a.cells || []); spatialState.history = (a.history || []).map(h => LabCore.clone(h)); spatialState.future = (a.future || []).map(h => LabCore.clone(h));
  spatialState.selected = a.selected ? { ...a.selected } : null; spatialState.ray = null; spatialState.lastAction = null; spatialState.tool = 'select'; spatialState.panMode = false;
  const t = LabReverseMvp.getTask(a.taskId); a.layer = LabCore.clamp(Number.isInteger(a.layer) ? a.layer : 0, t.allowed.minZ, t.allowed.maxZ);
}
function spAnswerRestoreFree() {
  const a = spatialState.reverseAnswer, b = a && a.savedFree; if (!b) return;
  spatialState.cells = LabCore.clone(b.cells); spatialState.history = b.history.map(h => LabCore.clone(h)); spatialState.future = b.future.map(h => LabCore.clone(h)); spatialState.selected = b.selected ? { ...b.selected } : null;
  spatialState.tool = b.tool; spatialState.view = { ...b.view }; spatialState.viewName = b.viewName; spatialState.checkConstraints = b.checkConstraints; spatialState.lastAction = b.lastAction ? { at: b.lastAction.at, text: b.lastAction.text, before: LabCore.clone(b.lastAction.before), after: LabCore.clone(b.lastAction.after) } : null; spatialState.ray = null; spatialState.panMode = false;
}
function labRevMode(mode) {
  if (mode !== 'explore' && mode !== 'answer') return;
  if (mode === 'answer') {
    if (spatialState.reverseMode === 'answer' && spatialState.reverseAnswer) return;
    if (!spatialState.reverseAnswer) spatialState.reverseAnswer = { taskId: 'single', cells: [], history: [], future: [], selected: null, layer: 0, feedback: null };
    const a = spatialState.reverseAnswer; a.savedFree = spAnswerCaptureFree();
    spatialState.reverseMode = 'answer'; spAnswerApplySaved();
    spatialState.message = '已进入三维自由作答：当前模型是你的作答（从空白开始）。可点下方各高度层的小格增删方块，也可在三维中点选、移动；修改不会影响自由搭建的模型。';
  } else {
    if (spatialState.reverseMode === 'answer') { spAnswerArchive(); spAnswerRestoreFree(); }
    spatialState.reverseMode = 'explore'; spatialState.message = '已返回多解枚举探索：这里只搜索 3×3 地面连续叠放的模型。三维作答的进度已暂存，再点“三维自由作答”可继续。';
  }
  spatialRender();
}
function labRevTask(id) {
  if (!spAnswerActive()) return; const task = LabReverseMvp.getTask(id); if (!task) return; const a = spatialState.reverseAnswer;
  a.taskId = id; a.cells = []; a.history = []; a.future = []; a.selected = null; a.layer = task.allowed.minZ; a.feedback = null;
  spatialState.cells = []; spatialState.history = []; spatialState.future = []; spatialState.selected = null; spatialState.lastAction = null; spatialState.ray = null; spatialState.tool = 'select';
  spatialState.message = '已切换到“' + task.title + '”。模型已清空，限制与方向见题目说明；从任意高度层放第一块都可以。'; spatialRender();
}
function labAnswerLayer(z) { const a = spatialState.reverseAnswer; if (!spAnswerActive()) return; const t = spAnswerTaskState(); a.layer = LabCore.clamp(Math.trunc(Number(z) || 0), t.allowed.minZ, t.allowed.maxZ); spatialRender(); }
function labAnswerToggleCell(x, y, z) {
  if (!spAnswerActive()) return; const task = spAnswerTaskState(), cell = { x, y, z }, occupied = LabCore.has(spatialState.cells, x, y, z);
  if (!occupied) { const place = LabReverseMvp.checkPlacement(spatialState.cells, cell, task.allowed); if (!place.ok) { spToast(place.reason); return; } }
  const next = LabCore.clone(spatialState.cells); if (occupied) { LabCore.remove(next, x, y, z); spatialState.selected = null; } else LabCore.add(next, x, y, z);
  spCommit(next, (occupied ? '移除了 (' : '在 (') + (x + 1) + ', ' + (y + 1) + ', ' + (z + 1) + (occupied ? ') 的方块。' : ') 放入一个方块。') + (next.length ? LabCore.describeChange(spatialState.cells, next) : ''));
}
function labAnswerReset() { if (!spAnswerActive()) return; spatialState.selected = null; spCommit([], '已重置当前作答为空白模型；可用“撤销”恢复刚才的搭法。'); }
function labAnswerSubmit() {
  if (!spAnswerActive()) return; const a = spatialState.reverseAnswer, task = spAnswerTaskState();
  a.feedback = LabReverseMvp.validateAnswer(task, spatialState.cells); a.layer = LabCore.clamp(a.layer, task.allowed.minZ, task.allowed.maxZ);
  spatialState.message = a.feedback.invalidTask ? '题目数据有误，暂不能判定；系统没有把你的模型当作错误答案。' : a.feedback.ok ? '提交通过：投影逐格吻合，明示约束也全部满足。' : (a.feedback.projectionOk ? '提交未通过：投影吻合，但明示约束未满足。' : '提交未通过：投影仍有差异，请看逐格反馈。'); spatialRender();
}
function spAnswerModebar() {
  return '<div class="sp-rvmodebar" role="tablist" aria-label="反向三视图方式"><button type="button" role="tab" aria-selected="' + (spatialState.reverseMode === 'explore') + '" class="' + (spatialState.reverseMode === 'explore' ? 'on' : '') + '" onclick="labRevMode(\'explore\')">多解枚举探索 <small>3×3 地面叠放</small></button><button type="button" role="tab" aria-selected="' + (spatialState.reverseMode === 'answer') + '" class="' + (spatialState.reverseMode === 'answer' ? 'on' : '') + '" onclick="labRevMode(\'answer\')">三维自由作答 <small>按目标视图搭模型</small></button></div>';
}
function spAnswerTargetCard(view, grid) {
  const meta = LabReverseMvp.VIEW[view];
  return '<div class="sp-ans-target"><div class="sp-vc-head"><strong>' + meta.label + '</strong><small>' + (view === 'left' ? '镜像列' : view === 'top' ? '上后 · 下前' : '左上为最高') + '</small></div><div class="sp-grid sp-ans-targetgrid" style="--cols:' + grid[0].length + ';--rows:' + grid.length + '" role="img" aria-label="目标' + meta.label + '">' + grid.map(row => row.map(v => '<i class="sp-cell' + (v ? ' on' : '') + '"></i>').join('')).join('') + '</div><p class="sp-small">' + meta.hint + '</p></div>';
}
function spAnswerDeclaredConstraints(task) {
  const c = task.constraints || {}, out = ['允许范围：' + LabReverseMvp.allowedText(task.allowed)];
  if (c.count !== undefined) out.push('方块数量：恰好 ' + c.count + ' 块');
  if (c.minCount !== undefined) out.push('方块数量：至少 ' + c.minCount + ' 块');
  if (c.connected) out.push('连通性：全部方块按面相邻连成一个整体');
  return out;
}
function spAnswerFeedbackHtml(feedback) {
  if (!feedback) return '';
  if (feedback.invalidTask) return '<div class="sp-panel sp-ans-feedback bad" role="status"><h3>题目数据有误，未判定你的答案</h3><p>' + spEsc(feedback.error) + '</p><p class="sp-small">这是题目配置问题，不是你的模型错误。请换一题或反馈给维护者。</p></div>';
  if (feedback.invalidModel) return '<div class="sp-panel sp-ans-feedback bad" role="status"><h3>模型数据无效</h3><p>' + spEsc(feedback.error) + '</p></div>';
  const proj = feedback.diffs.map(d => '<div class="sp-ans-diff ' + (d.ok ? 'ok' : 'bad') + '"><div><b>' + d.label + '</b><span>' + (d.ok ? '逐格一致 ✓' : '缺少 ' + d.missing.length + ' 格 · 多出 ' + d.extra.length + ' 格') + '</span></div>' + (d.messages.length ? '<ul>' + d.messages.map(m => '<li>' + spEsc(m) + '</li>').join('') + '</ul>' : '') + '</div>').join('');
  const cons = feedback.constraints.map(c => '<li class="' + (c.ok ? 'ok' : 'bad') + '"><span>' + (c.ok ? '✓' : '×') + '</span><div>' + spEsc(c.message) + '</div></li>').join('');
  return '<div class="sp-ans-feedback ' + (feedback.ok ? 'good' : 'bad') + '" role="status" data-verdict="' + (feedback.ok ? 'pass' : 'fail') + '"><h3>' + (feedback.ok ? '✓ 合法解，提交通过' : '暂未通过') + '</h3><p>' + spEsc(feedback.summary) + '</p><div class="sp-ans-sections"><section class="sp-panel"><h4>① 投影逐格校验 <small class="' + (feedback.projectionOk ? 'ok' : 'bad') + '">' + (feedback.projectionOk ? '全部指定视图吻合' : '有视图不吻合') + '</small></h4>' + proj + '</section><section class="sp-panel"><h4>② 题目明示约束 <small class="' + (feedback.constraintOk ? 'ok' : 'bad') + '">' + (feedback.constraintOk ? '全部满足' : '有约束未满足') + '</small></h4><ul class="sp-ans-cons">' + cons + '</ul></section></div></div>';
}
function spAnswerHtml() {
  const a = spatialState.reverseAnswer, task = spAnswerTaskState(), t = LabReverseMvp.validateTask(task);
  const picker = '<div class="sp-ans-tasks" aria-label="选择反向三视图题目">' + LabReverseMvp.tasks.map(x => '<button type="button" class="' + (x.id === task.id ? 'on' : '') + '" onclick="labRevTask(\'' + x.id + '\')"><small>' + x.level + '</small><b>' + x.title + '</b></button>').join('') + '</div>';
  const intro = '<div class="sp-rv-intro sp-ans-intro"><div><span class="sp-kicker">反向三视图 · 三维自由作答</span><h2>' + spEsc(task.title) + '</h2><p>' + spEsc(task.summary) + '</p></div><div class="sp-ans-deco"><b>' + spatialState.cells.length + '</b><small>当前方块数</small></div></div>' + picker;
  if (!t.ok) return '<div class="sp-reverse sp-answer">' + spAnswerModebar() + intro + spAnswerFeedbackHtml({ invalidTask: true, error: t.error }) + '</div>';
  const declared = '<div class="sp-ans-declared"><b>题目明示条件</b>' + spAnswerDeclaredConstraints(task).map(x => '<span>' + spEsc(x) + '</span>').join('') + '<details><summary>读图方向与尺度</summary><p>整个实验区为 4×4×4 单位格；题目允许范围内的坐标为 1 起始显示。' + spEsc(task.note) + '</p><ul>' + task.views.map(v => '<li><b>' + LabReverseMvp.VIEW[v].label + '：</b>' + LabReverseMvp.VIEW[v].hint + '。</li>').join('') + '</ul></details></div>';
  const target = '<section class="sp-panel sp-ans-targets"><h3>目标视图 <small>只显示题目指定的组合</small></h3><div class="sp-ans-targetwrap">' + task.views.map(v => spAnswerTargetCard(v, task.targets[v])).join('') + '</div></section>';
  const myViews = '<section class="sp-panel sp-ans-mine"><h3>我的模型 · 实时三视图 <small>与目标对照；可点投影格反选三维区域</small></h3><div class="sp-viewcards">' + ['front', 'top', 'left'].map(v => spatialProjectionCard(v, { name: LabReverseMvp.VIEW[v].label })).join('') + '</div></section>';
  const allowed = task.allowed, layer = a.layer;
  let layerTabs = ''; for (let z = allowed.minZ; z <= allowed.maxZ; z++) layerTabs += '<button type="button" class="' + (z === layer ? 'on' : '') + '" aria-pressed="' + (z === layer) + '" onclick="labAnswerLayer(' + z + ')">第 ' + (z + 1) + ' 层</button>';
  let layerCells = '';
  for (let y = allowed.maxY; y >= allowed.minY; y--) for (let x = allowed.minX; x <= allowed.maxX; x++) { const on = LabCore.has(spatialState.cells, x, y, layer); layerCells += '<button type="button" class="sp-ans-layer-cell' + (on ? ' on' : '') + '" aria-pressed="' + on + '" onclick="labAnswerToggleCell(' + x + ',' + y + ',' + layer + ')" aria-label="x=' + (x + 1) + ', y=' + (y + 1) + ', z=' + (layer + 1) + '，' + (on ? '有方块，点击删除' : '空，点击添加') + '"><span>' + (on ? '■' : '＋') + '</span><small>' + (x + 1) + ',' + (y + 1) + '</small></button>'; }
  const layerPanel = '<section class="sp-panel sp-ans-layers"><h3>按高度层添加 / 删除 <small>可从空白或悬空位置搭</small></h3><div class="sp-ans-layertabs">' + layerTabs + '</div><div class="sp-ans-layergrid" style="--cols:' + (allowed.maxX - allowed.minX + 1) + '">' + layerCells + '</div><p class="sp-small">上排为后方（y 大），下排为前方（y 小）；列从左到右 x 增大。数字为 (x, y)。当前是第 <b>' + (layer + 1) + '</b> 层 z=' + (layer + 1) + '。不要求从地面连续叠放；题目未声明“连通”时，孤立块不会被暗中扣分。</p></section>';
  const tools = Object.keys(SPATIAL_TOOL_INFO).map(id => '<button type="button" class="sp-tool' + (spatialState.tool === id ? ' on' : '') + '" aria-pressed="' + (spatialState.tool === id) + '" onclick="spTool(\'' + id + '\')">' + SPATIAL_TOOL_INFO[id].label + '</button>').join('');
  const views = SPATIAL_VIEW_BUTTONS.map(([id, label]) => '<button type="button" class="sp-viewbtn' + (spatialState.viewName === spViewVector(id).name ? ' on' : '') + '" onclick="spSetView(\'' + id + '\')">' + label + '</button>').join('');
  const sel = spSelectedCell();
  const selection = sel ? '已选方块：第 ' + (sel.x + 1) + ' 列、第 ' + (sel.y + 1) + ' 排、第 ' + (sel.z + 1) + ' 层；可在下方用“移动”按钮沿轴移动，或点“删除”。' : '还没有选中方块。可用“第 z 层”的坐标格直接增删；切到“选择”或“移动”后点三维方块再沿轴移动。';
  const pad = [['←', -1, 0, 0], ['→', 1, 0, 0], ['前', 0, -1, 0], ['后', 0, 1, 0], ['上', 0, 0, 1], ['下', 0, 0, -1]].map(v => '<button type="button" onclick="spNudge(' + v[1] + ',' + v[2] + ',' + v[3] + ')">' + v[0] + '</button>').join('');
  const stage = '<section class="sp-panel sp-ans-stage"><div class="sp-viewbar" aria-label="观察方向"><span>观察方向</span>' + views + '</div><div class="sp-viewport"><div class="sp-vphead"><span id="spatialOrientation">' + spatialState.viewName + ' · 可拖动</span><small>拖动旋转 · 滚轮缩放 · 蓝/绿/红轴为 x 右 / y 后 / z 上</small></div><div id="spatialCanvas" class="sp-canvas">' + spatialSVG(spatialState.cells) + '</div><div class="sp-zoombar"><button type="button" onclick="spZoom(0.88)" aria-label="缩小">−</button><button type="button" onclick="spCenterView()" title="居中适配：复位缩放与平移；等轴测按钮可恢复默认观察方向">适配</button><button type="button" onclick="spZoom(1.14)" aria-label="放大">＋</button></div></div><div class="sp-selection" id="spatialSelection">' + selection + '</div><div class="sp-tip"><b>同一份模型</b>　三维、我的三视图与提交校验都读取当前这份整数坐标集合；空模型会正常显示，尚未放置的投影算缺少实格。</div></section>';
  const controls = '<section class="sp-panel sp-ans-controls"><div class="sp-toolgrid">' + tools + '</div><p class="sp-instruction">' + SPATIAL_TOOL_INFO[spatialState.tool].text + '</p><div class="sp-history"><button type="button" onclick="spUndo()" ' + (spatialState.history.length ? '' : 'disabled') + '>↶ 撤销</button><button type="button" onclick="spRedo()" ' + (spatialState.future.length ? '' : 'disabled') + '>重做 ↷</button><button type="button" onclick="labAnswerReset()">重置空白</button><button type="button" onclick="spClearModel()">清空模型</button></div><h4>移动所选方块</h4><div class="sp-pad" aria-label="移动所选方块">' + pad + '</div><p class="sp-small">“前/后”改变 y，“左/右”改变 x，“上/下”改变 z。越出题目允许范围或目标已占用会明确提示且不修改模型。</p><button type="button" class="sp-btn primary sp-ans-submit" onclick="labAnswerSubmit()">提交校验当前模型</button></section>';
  const grid = '<div class="sp-ans-layout"><div class="sp-ans-main">' + stage + controls + '</div><aside class="sp-ans-side">' + target + myViews + layerPanel + '</aside></div>';
  return '<div class="sp-reverse sp-answer">' + spAnswerModebar() + intro + declared + grid + spAnswerFeedbackHtml(a.feedback) + '</div>';
}
function spReverseHtml() {
  if (spatialState.reverseMode === 'answer') return spAnswerHtml();
  const r = spatialState.reverse, res = r.enumResult, n = r.n, total = res.total, filtered = r.filtered;
  const third = spThirdView(), thirdName = spViewName(third), frontName = spViewName('front'), topName = spViewName('top');
  const thirdValues = third === 'left' ? r.right.slice().reverse() : r.right;
  const frontCols = r.front.map((v, x) => spReverseColumn('front', x, v, n)).join('');
  const rightCols = thirdValues.map((v, i) => spReverseColumn(third, i, v, n)).join('');
  let top = '';
  for (let y = n - 1; y >= 0; y--) { top += '<div class="sp-rvrow">'; for (let x = 0; x < n; x++) top += '<button type="button" class="sp-rvtop' + (r.top[y][x] ? ' on' : '') + '" onclick="labRevToggleTop(' + x + ',' + y + ')" aria-label="俯视图第' + (y + 1) + '行第' + (x + 1) + '列，' + (r.top[y][x] ? '有' : '无') + '占位">' + (r.top[y][x] ? '■' : '□') + '</button>'; top += '</div>'; }
  let summary = '', tone = 'neutral';
  let reason = res.reason || '找不到同时满足三组视图的模型。';
  if (!total && third === 'left') reason = reason.replace(/右视图第 (\d+) 列/g, (m, col) => '左视图第 ' + (n - (+col) + 1) + ' 列').replace(/正视图/g, '主视图').replace(/右视图/g, '左视图');
  if (!total) { tone = 'bad'; summary = '<strong>这组三视图没有解</strong><p>' + spEsc(reason) + '</p>'; }
  else if (total === 1) { tone = 'good'; summary = '<strong>唯一解</strong><p>只有 1 个地面叠放的模型满足全部约束。它没有预设“标准形状”的特殊待遇——任何满足视图的模型都是有效解。</p>'; }
  else { tone = 'info'; summary = '<strong>多解：共有 ' + total + ' 个不同的模型满足当前三视图</strong><p>因此不能把其中一个当作唯一正确答案。可以翻页查看候选、限制方块数，或载入一个继续编辑验证。</p>'; }
  if (total && r.exact) {
    const cnt = filtered.length, counts = LabCore.candidateCounts(res.solutions);
    summary += '<p class="sp-filter-result">约束本身允许 ' + counts.min + '–' + counts.max + ' 块；指定恰好 <b>' + spEsc(r.exact) + '</b> 块时，' + (cnt ? '找到 <b>' + cnt + '</b> 个候选。' : '一个候选也没有。') + '</p>';
  }
  let cards = r.shown.map((sol, i) => {
    const cells = LabCore.fromHeights(sol), count = LabCore.candidateCost(sol);
    return '<button type="button" class="sp-candidate" onclick="labUseCandidate(' + i + ')"><div class="sp-cand-svg">' + spatialSVG(cells, { interactive: false, size: SPATIAL_SIZE, width: 180, height: 145, scale: 22, grid: false, view: { yaw: -Math.PI / 4, pitch: Math.atan(1 / Math.sqrt(2)), zoom: 1, panX: 0, panY: 0 } }) + '</div><span><b>候选 ' + (r.page * 6 + i + 1) + '</b><small>' + count + ' 块 · 点击载入编辑</small></span></button>';
  }).join('');
  if (!cards) cards = '<div class="sp-no-candidates">当前筛选下没有可显示的候选。</div>';
  const from = filtered.length ? r.page * 6 + 1 : 0, to = Math.min(filtered.length, r.page * 6 + 6);
  return '<div class="sp-reverse">' + spAnswerModebar() +
    '<div class="sp-rv-intro"><div><span class="sp-kicker">二维 ⇄ 三维</span><h2>改一改三视图，看看能确定多少个立体</h2><p>点击轮廓列可改变高度（0→1→2→3→0），点击俯视图小格可切换占位。系统会穷举每列从地面叠放的小正方体，不查“固定答案”。</p></div><div class="sp-demo"><span>试试看</span><button type="button" onclick="labRevDemo(\'multi\')">多解示例</button><button type="button" onclick="labRevDemo(\'unique\')">唯一解示例</button><button type="button" onclick="labRevDemo(\'none\')">无解示例</button><button type="button" onclick="labRevReset()">恢复多解</button></div></div>' +
    '<div class="sp-rv-grid"><section class="sp-panel sp-rv-card"><h3>' + frontName + ' <small>点击列高 · 从左到右为第 1–3 列</small></h3><div class="sp-rvcols">' + frontCols + '</div><p class="sp-small">只表示每一列最高的轮廓，不区分前后。</p></section>' +
      '<section class="sp-panel sp-rv-card"><h3>' + topName + ' <small>点击切占位 · 上=后，下=前</small></h3><div class="sp-rvtopgrid">' + top + '</div><p class="sp-small">■ 有方块占位　□ 空位</p></section>' +
      '<section class="sp-panel sp-rv-card"><h3>' + thirdName + ' <small>' + (third === 'left' ? '从左看 · 左→右为后→前（镜像列）' : '从右看 · 左→右为前→后') + '</small></h3><div class="sp-rvcols">' + rightCols + '</div><p class="sp-small">' + (third === 'left' ? '列序是右视图的水平镜像；点击任一轮廓列会同步重算真实投影约束。' : '每列表示那一排的最高轮廓。') + '</p></section></div>' +
    '<div class="sp-rv-result"><div class="sp-summary ' + tone + '" role="status">' + summary + '</div><div class="sp-rv-filter"><label>只显示恰好 <input type="number" min="1" max="27" value="' + spEsc(r.exact) + '" placeholder="不限" inputmode="numeric" onchange="labRevExact(this.value)"> 个方块的候选</label><span>搜索范围：3×3 地面、每列 0–3 块（从地面连续叠放）</span></div></div>' +
    '<div class="sp-candidates">' + cards + '</div>' +
    '<div class="sp-pager"><button type="button" onclick="labRevPage(-1)" ' + (r.page <= 0 ? 'disabled' : '') + '>← 上一页</button><span>显示 ' + from + '–' + to + ' / 共 ' + filtered.length + ' 个' + (filtered.length !== total ? '（已按数量筛选；原解共 ' + total + ' 个）' : '') + '</span><button type="button" onclick="labRevPage(1)" ' + (r.page >= r.maxPage ? 'disabled' : '') + '>下一页 →</button></div>' +
  '</div>';
}

/* ---------- 展开图与折叠：真实刚体铰链 ---------- */

function spNetInit(kind) {
  const k = kind || spatialState.net?.kind || 'cube', v = kind ? 0 : (spatialState.net?.variant || 0), net = LabNets.get(k, v);
  spNetStop();
  spatialState.net = { kind: k, variant: net.variant, net, unfold: 0, playing: false, dir: 1, speed: 1, selected: net.root };
  spatialState.message = '折叠立体已就绪。点“▶ 展开”，或拖动下方的展开进度。每个面都沿着真实的公共棱转动。';
}
function labNetShape(kind) { spNetInit(kind); spatialRender(); }
function spNetEnsure() { if (!spatialState.net) spNetInit('cube'); }
function spNetStop() { spatialState.net && (spatialState.net.playing = false); if (spNetRaf) { cancelAnimationFrame(spNetRaf); spNetRaf = 0; } }
function spNetFace(net, id) { return net.geo.faces.find(f => f.id === id) || null; }
function spNetFaceInfo(net, selected) {
  const f = spNetFace(net, selected); if (!f) return '点选一个面，查看它在折叠体与展开图中的对应关系。';
  const names = ids => ids.map(id => spNetFace(net, id)?.name || id).join('、') || '无';
  return '<div><span class="sp-net-dot" style="background:' + LabNets.PALETTE[net.geo.faces.indexOf(f) % LabNets.PALETTE.length] + '"></span><strong>已选：' + f.name + '</strong><small>' + f.vertices.length + ' 条边（面边界）</small></div>' +
    '<p><b>折叠为立体时相邻：</b>' + names(net.foldedAdjacency[f.id] || []) + '</p><p><b>完全展开后相邻：</b>' + names(net.flatAdjacency[f.id] || []) + '</p><p class="sp-small">同一颜色/编号的面在两幅图中是同一表面；点另一幅图中的面也能定位。</p>';
}
function spNetPaint() {
  const n = spatialState.net; if (!n || spatialState.tab !== 'net' || !$('netMainSvg')) return;
  const folded = 1 - n.unfold, neighborsFolded = n.net.foldedAdjacency[n.selected] || [], neighborsFlat = n.net.flatAdjacency[n.selected] || [];
  $('netMainSvg').innerHTML = LabNets.render3D(n.net, folded, { selected: n.selected, neighbors: neighborsFolded });
  $('netFlatSvg').innerHTML = LabNets.renderFlat(n.net, { selected: n.selected, neighbors: neighborsFlat });
  $('netFaceInfo').innerHTML = spNetFaceInfo(n.net, n.selected);
  $('netProgress').value = Math.round(n.unfold * 100); $('netPercent').textContent = Math.round(n.unfold * 100) + '%';
  $('netPhaseText').textContent = n.unfold <= .0001 ? '闭合立体' : n.unfold >= .9999 ? '完全展开为平面' : (n.playing ? (n.dir > 0 ? '正在展开…' : '正在折回…') : '停在中间，仍是同一组面与铰链');
  $('netPlay').disabled = n.playing && n.dir > 0; $('netPause').disabled = !n.playing;
  const status = $('labStatus'); if (status) { status.textContent = spatialState.message; }
}
function labNetTick(ts) {
  const n = spatialState.net; if (!n || !n.playing || spatialState.tab !== 'net') { spNetRaf = 0; return; }
  const dt = Math.min(.06, Math.max(.001, (ts - spNetLast) / 1000 || .016)); spNetLast = ts;
  n.unfold = LabCore.clamp(n.unfold + n.dir * n.speed * .42 * dt, 0, 1);
  if (n.unfold >= 1 || n.unfold <= 0) { n.playing = false; spatialState.message = n.unfold >= 1 ? '已展开到平面：核对各面是否仍由公共棱连接。可暂停、反向折回或换一种展开方案。' : '已折回闭合立体：所有面回到原位。'; }
  spNetPaint();
  if (n.playing) spNetRaf = requestAnimationFrame(labNetTick); else spNetRaf = 0;
}
function labNetPlay(dir) {
  const n = spatialState.net; spNetEnsure(); if (!n) return;
  if (dir > 0 && n.unfold >= .9999) n.unfold = 0;
  if (dir < 0 && n.unfold <= .0001) n.unfold = 1;
  n.dir = dir; n.playing = true; spatialState.message = dir > 0 ? '正在沿铰链展开：每个面是刚体，仅绕公共棱转动。' : '正在反向折叠：观察哪些边始终连接在一起。';
  if (!spNetRaf) { spNetLast = performance.now(); spNetRaf = requestAnimationFrame(labNetTick); }
  spNetPaint();
}
function labNetPause() { const n = spatialState.net; if (!n) return; n.playing = false; if (spNetRaf) { cancelAnimationFrame(spNetRaf); spNetRaf = 0; } spatialState.message = '已暂停在 ' + Math.round(n.unfold * 100) + '%。继续播放会从当前位置接着动。'; spNetPaint(); }
function labNetSlide(value) { const n = spatialState.net; if (!n) return; n.playing = false; if (spNetRaf) { cancelAnimationFrame(spNetRaf); spNetRaf = 0; } n.unfold = LabCore.clamp(Number(value) / 100, 0, 1); spatialState.message = '手动拖动展开进度：' + Math.round(n.unfold * 100) + '%。可以检查中间状态的面与棱是否连续。'; spNetPaint(); }
function labNetSpeed(value) { const n = spatialState.net; if (!n) return; n.speed = Number(value) || 1; spatialState.message = '播放速度设为 ' + n.speed + '×。'; spNetPaint(); }
function labNetReset() { const n = spatialState.net; if (!n) return; spNetStop(); n.unfold = 0; n.dir = 1; n.playing = false; spatialState.message = '已复位到闭合立体。'; spNetPaint(); }
function labNetSelect(id) { const n = spatialState.net; if (!n || !spNetFace(n.net, id)) return; n.selected = id; spatialState.message = '已选中“' + spNetFace(n.net, id).name + '”：立体和展开图中的同一个面已同时高亮。'; spNetPaint(); }
function labNetVariant(delta) {
  const n = spatialState.net; if (!n) return; if (n.net.variants <= 1) { spatialState.message = '曲面近似展开当前只提供这一种扇形/带状方案。'; spNetPaint(); return; }
  const variant = (n.variant + delta + n.net.variants) % n.net.variants; const wasPlaying = n.playing; spNetStop(); const net = LabNets.get(n.kind, variant);
  spatialState.net = { kind: n.kind, variant, net, unfold: 0, playing: false, dir: 1, speed: n.speed, selected: net.root };
  spatialState.message = '已换为展开方案 ' + (variant + 1) + ' / ' + net.variants + '：保持底面不动，上底面改接到不同的侧面。'; spatialRender();
}
function spNetHtml() {
  spNetEnsure(); const n = spatialState.net, net = n.net, meta = LabNets.meta(net), kindDef = Object.keys(LabNets.SHAPES).map(k => ({ id: k, name: LabNets.nameOf(k), exact: LabNets.SHAPES[k].exact }));
  const kinds = kindDef.map(k => '<button type="button" class="' + (k.id === n.kind ? 'on ' : '') + (k.exact ? 'exact' : 'approx') + '" onclick="labNetShape(\'' + k.id + '\')">' + k.name + '<small>' + (k.exact ? '精确' : '近似') + '</small></button>').join('');
  const speeds = [.6, 1, 1.5, 2.2].map(v => '<option value="' + v + '"' + (Math.abs(v - n.speed) < .01 ? ' selected' : '') + '>' + v + '×</option>').join('');
  return '<div class="sp-net">' +
    '<div class="sp-net-top"><div><span class="sp-kicker">立体 ⇄ 平面</span><h2>把立体展开，再折回去</h2><p>拖动、播放或暂停展开过程。一个面也不能脱离相邻面：侧面始终绕公共棱转动，闭合终态回到原立体。</p></div><div class="sp-net-shapes" aria-label="展开对象">' + kinds + '</div></div>' +
    '<div class="sp-net-grid"><section class="sp-panel sp-net-main"><h3>折叠演示 <small id="netPhaseText">闭合立体</small></h3><div class="sp-net-viewport"><div id="netMainSvg">' + LabNets.render3D(net, 1 - n.unfold, { selected: n.selected, neighbors: net.foldedAdjacency[n.selected] || [] }) + '</div><div class="sp-net-viewhint">拖动下方进度条可停在任何折叠角度</div></div>' +
      '<div class="sp-net-controls"><button type="button" id="netPlay" class="sp-btn primary" onclick="labNetPlay(1)">▶ 展开 / 继续</button><button type="button" id="netPause" class="sp-btn" onclick="labNetPause()" ' + (n.playing ? '' : 'disabled') + '>⏸ 暂停</button><button type="button" class="sp-btn" onclick="labNetPlay(-1)">◀ 反向折叠</button><button type="button" class="sp-btn" onclick="labNetReset()">↺ 复位</button><label class="sp-speed">速度<select onchange="labNetSpeed(this.value)">' + speeds + '</select></label></div>' +
      '<label class="sp-progress"><span>展开进度</span><input id="netProgress" type="range" min="0" max="100" step="1" value="' + Math.round(n.unfold * 100) + '" oninput="labNetSlide(this.value)" aria-label="展开进度"><output id="netPercent">' + Math.round(n.unfold * 100) + '%</output></label>' +
    '</section>' +
    '<section class="sp-panel sp-net-side"><h3>完全展开图 <small>点击任意面，与立体互相定位</small></h3><div id="netFlatSvg" class="sp-net-flat">' + LabNets.renderFlat(net, { selected: n.selected, neighbors: net.flatAdjacency[n.selected] || [] }) + '</div><div id="netFaceInfo" class="sp-net-faceinfo">' + spNetFaceInfo(net, n.selected) + '</div></section></div>' +
    '<div class="sp-net-meta ' + (meta.exact ? 'exact' : 'approx') + '"><div><strong>' + (meta.exact ? '✓ 精确多面体展开' : '≈ 曲面近似展开') + '</strong><p>' + spEsc(meta.text) + '</p></div><div class="sp-net-variant"><span>方案 ' + (n.variant + 1) + ' / ' + net.variants + '</span><button type="button" onclick="labNetVariant(1)" ' + (net.variants <= 1 ? 'disabled' : '') + '>换一种展开 ↻</button></div></div>' +
  '</div>';
}

/* ---------- 动态截平面：位置 / 方向 / 倾角实时求交 ---------- */

const SPATIAL_SECTION_MODES = [
  ['whole', '完整立体'], ['ghost', '透明观察'], ['negative', '保留 A 侧'], ['positive', '保留 B 侧'], ['separate', '分离两部分']
];
function labSectionReset(keepMessage) {
  spatialState.section = { kind: 'cube', azimuth: 35, elevation: 45, offset: 50, mode: 'whole', view: { yaw: -Math.PI / 4, pitch: .56, zoom: 1, panX: 0, panY: 0 } };
  if (!keepMessage) spatialState.message = '截平面已复位：方位角 35°、倾角 45°、位置 50%。拖动滑块，截面交线会实时改变。';
}
function labSectionEnsure() { if (!spatialState.section) labSectionReset(true); }
function labSectionModel() {
  const st = spatialState.section, net = LabNets.get(st.kind, 0), geo = net.geo, plane = LabSection.planeFromControls(geo, st.azimuth, st.elevation, st.offset), section = LabSection.sectionPolygon(geo, plane), info = LabSection.classify(geo, section, st.kind);
  return { st, net, geo, plane, section, info };
}
function labSectionShape(kind) {
  if (!LabNets.SHAPES[kind]) return;
  labSectionEnsure(); spSecRaf && cancelAnimationFrame(spSecRaf); spSecRaf = 0;
  const st = spatialState.section; st.kind = kind; st.offset = 50; st.mode = 'whole'; st.view = { yaw: -Math.PI / 4, pitch: .56, zoom: 1, panX: 0, panY: 0 };
  spatialState.message = '已切换为' + LabNets.nameOf(kind) + '。当前截平面的方位角 ' + st.azimuth + '°、倾角 ' + st.elevation + '°，可继续调节位置或方向。'; spatialRender();
}
function labSectionMode(mode) { const st = spatialState.section; if (!st || !SPATIAL_SECTION_MODES.some(m => m[0] === mode)) return; st.mode = mode; spatialState.message = '显示方式：' + SPATIAL_SECTION_MODES.find(m => m[0] === mode)[1] + (mode === 'negative' ? '（A 侧：n·p ≤ d）' : mode === 'positive' ? '（B 侧：n·p ≥ d）' : mode === 'separate' ? '（两侧沿法向拉开，检查两个实际半体）' : ''); spSecPaint(); }
function labSectionSet(prop, value) {
  const st = spatialState.section; if (!st) return; const v = Number(value);
  if (prop === 'offset') { st.offset = LabCore.clamp(v, 4, 96); spatialState.message = '截平面位置 ' + Math.round(st.offset) + '%：沿法向平移，方向不变。'; }
  else if (prop === 'azimuth') { st.azimuth = ((v % 360) + 360) % 360; spatialState.message = '截平面方位角 θ=' + Math.round(st.azimuth) + '°：改变截平面法向在水平面内的方向。'; }
  else if (prop === 'elevation') { st.elevation = LabCore.clamp(v, 0, 90); spatialState.message = '截平面倾角 φ=' + Math.round(st.elevation) + '°：0° 为竖直平面，90° 为水平平面。'; }
  spSecPaint();
}
function labSectionResetPlane() { labSectionReset(); spatialRender(); }
function labSectionViewReset() { const st = spatialState.section; if (!st) return; st.view = { yaw: -Math.PI / 4, pitch: .56, zoom: 1, panX: 0, panY: 0 }; spatialState.message = '观察视角已复位；截平面参数保持不变。'; spSecPaint(); }
function labSecSchedule() { if (spSecRaf) return; spSecRaf = requestAnimationFrame(() => { spSecRaf = 0; spSecPaint(); }); }
function labSectionBind() {
  const box = $('secMainSvg'); if (!box) return; let drag = null;
  box.onpointerdown = e => { if (e.button !== undefined && e.button !== 0) return; const st = spatialState.section; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: st.view.yaw, pitch: st.view.pitch }; try { box.setPointerCapture(e.pointerId); } catch { /* ignore */ } e.preventDefault(); };
  box.onpointermove = e => { if (!drag || drag.id !== e.pointerId) return; const st = spatialState.section; st.view.yaw = drag.yaw - (e.clientX - drag.x) * .009; st.view.pitch = LabCore.clamp(drag.pitch + (e.clientY - drag.y) * .008, -.3, 1.45); labSecSchedule(); };
  box.onpointerup = e => { if (!drag) return; try { box.releasePointerCapture(drag.id); } catch { /* ignore */ } drag = null; };
  box.onpointercancel = () => { drag = null; };
  box.onwheel = e => { e.preventDefault(); const st = spatialState.section; st.view.zoom = LabCore.clamp(st.view.zoom * Math.exp(-e.deltaY * .001), .65, 2.05); st.view.panX = 0; st.view.panY = 0; labSecSchedule(); };
}
function spSecReadout(model) {
  const { st, section, info, plane } = model;
  const sideText = { whole: '原始立体保持不变；橙色虚影是截平面，粗橙线是它与立体的交线。', ghost: '把立体透明化以观察截平面穿过的位置与截面轮廓；不改变真实几何。', negative: '只保留 A 侧（法向反侧 n·p ≤ d）；橙色封口是实际截面。', positive: '只保留 B 侧（法向正侧 n·p ≥ d）；橙色封口是实际截面。', separate: '两侧都是真实裁剪后的半体，沿法向平移拉开；橙色面是切割生成的截面。' }[st.mode];
  if (!info.count) return '<p class="sec-none">截平面没有截到立体内部。请移动位置，或把倾角调到 0°–90° 之间。</p>';
  return '<p><b>' + info.name + '</b>　·　' + info.count + ' 个交点　·　面积 ≈ ' + info.area.toFixed(2) + ' 平方模型单位</p><p class="sp-small">' + spEsc(sideText) + '</p>';
}
function spSecPaint() {
  const host = $('secMainSvg'), st = spatialState.section; if (!host || !st) return;
  const model = labSectionModel(), { geo, plane, section, info } = model;
  host.innerHTML = LabSection.renderScene(geo, plane, st.mode, { view: st.view });
  $('secFlatSvg').innerHTML = LabSection.renderPlanar(section, plane);
  $('secShapeName').textContent = info.count ? info.name : '没有截面';
  $('secReadout').innerHTML = spSecReadout(model);
  $('secOffset').value = st.offset; $('secOffsetVal').textContent = Math.round(st.offset) + '%';
  $('secAz').value = st.azimuth; $('secAzVal').textContent = Math.round(st.azimuth) + '°';
  $('secElev').value = st.elevation; $('secElevVal').textContent = Math.round(st.elevation) + '°';
  $('secModeLabel').textContent = SPATIAL_SECTION_MODES.find(m => m[0] === st.mode)[1];
  $('secShapeMeta').textContent = info.count ? '截面位于截平面上，所有顶点同时满足 n·p = d。' : '可以把位置滑块拖回中间，或选“复位截平面”。';
  $('secFormula').textContent = info.formula || '';
  document.querySelectorAll('[data-sec-mode]').forEach(b => b.classList.toggle('on', b.getAttribute('data-sec-mode') === st.mode));
  const status = $('labStatus'); if (status) status.textContent = spatialState.message;
}
function spSecHtml() {
  labSectionEnsure(); const st = spatialState.section, model = labSectionModel(), { geo, plane, section, info } = model, net = LabNets.get(st.kind, 0);
  const shapes = Object.keys(LabNets.SHAPES).map(k => '<button type="button" class="' + (k === st.kind ? 'on ' : '') + (LabNets.SHAPES[k].exact ? 'exact' : 'approx') + '" onclick="labSectionShape(\'' + k + '\')">' + LabNets.nameOf(k) + '<small>' + (LabNets.SHAPES[k].exact ? '精确' : '近似') + '</small></button>').join('');
  const modes = SPATIAL_SECTION_MODES.map(([id, label]) => '<button type="button" data-sec-mode="' + id + '" class="' + (st.mode === id ? 'on' : '') + '" onclick="labSectionMode(\'' + id + '\')">' + label + '</button>').join('');
  const approx = st.kind === 'cylinder' || st.kind === 'cone';
  return '<div class="sp-sec">' +
    '<div class="sp-sec-top"><div><span class="sp-kicker">截平面 ⇄ 截面</span><h2>截一截，看看交线与截面</h2><p>拖动位置滑块，截平面沿法向平移；改变方向角与倾角，实时求它与立体的真实棱交点。切割后的两侧由同一组顶点坐标裁剪生成。</p></div><div class="sp-net-shapes" aria-label="截面对象">' + shapes + '</div></div>' +
    '<div class="sp-sec-grid"><section class="sp-panel sp-sec-main"><h3>截切演示 <small id="secModeLabel">' + SPATIAL_SECTION_MODES.find(m => m[0] === st.mode)[1] + '</small></h3><div id="secMainSvg" class="sp-sec-viewport">' + LabSection.renderScene(geo, plane, st.mode, { view: st.view }) + '</div><div class="sp-sec-hint">拖动视图旋转 · 滚轮缩放 · 截平面数值实时生效</div><div id="secReadout" class="sp-sec-readout">' + spSecReadout(model) + '</div></section>' +
      '<section class="sp-panel sp-sec-side"><h3>控制截平面 <small>位置 · 方位角 · 倾角</small></h3><div class="sp-sec-modes">' + modes + '</div>' +
        '<label class="sp-sec-range"><span><b>位置</b><small>沿法向平移</small></span><span class="sp-sec-inputwrap"><input id="secOffset" type="range" min="4" max="96" step="1" value="' + st.offset + '" oninput="labSectionSet(\'offset\',this.value)"><output id="secOffsetVal">' + Math.round(st.offset) + '%</output></span></label>' +
        '<label class="sp-sec-range"><span><b>方位角 θ</b><small>水平面内法向方向</small></span><span class="sp-sec-inputwrap"><input id="secAz" type="range" min="0" max="360" step="1" value="' + st.azimuth + '" oninput="labSectionSet(\'azimuth\',this.value)"><output id="secAzVal">' + Math.round(st.azimuth) + '°</output></span></label>' +
        '<label class="sp-sec-range"><span><b>倾角 φ</b><small>0° 竖直 · 90° 水平</small></span><span class="sp-sec-inputwrap"><input id="secElev" type="range" min="0" max="90" step="1" value="' + st.elevation + '" oninput="labSectionSet(\'elevation\',this.value)"><output id="secElevVal">' + Math.round(st.elevation) + '°</output></span></label>' +
        '<div class="sp-sec-resetrow"><button type="button" class="sp-btn" onclick="labSectionResetPlane()">↺ 复位截平面</button><button type="button" class="sp-btn" onclick="labSectionViewReset()">对正观察视角</button></div>' +
        '<div class="sp-sec-shapebox"><div class="sp-sec-shapehead"><h4>截面真实形状</h4><span id="secShapeName">' + (info.count ? info.name : '没有截面') + '</span></div><div id="secFlatSvg">' + LabSection.renderPlanar(section, plane) + '</div><p id="secFormula" class="sp-small">' + spEsc(info.formula) + '</p><p id="secShapeMeta" class="sp-small">' + (info.count ? '截面位于截平面上，所有顶点同时满足 n·p = d。' : '可以把位置滑块拖回中间，或选“复位截平面”。') + '</p></div>' +
      '</section></div>' +
    '<div class="sp-sec-meta ' + (approx ? 'approx' : 'exact') + '"><strong>' + (approx ? '≈ 曲面按 24 片近似求交' : '✓ 精确凸多面体求交') + '</strong><p>' + (approx ? '当前对象是' + LabNets.nameOf(st.kind) + '的 24 片多面体近似：截线本质是这些面的交线，可能显示为 24 边形或更少边。理想曲面的截面类型见右侧说明；不会把近似结果冒充连续曲面的精确截线。' : '截平面 n·p = d 与每个面求交，得到多边形截面；Sutherland–Hodgman 裁剪每个原面并添加实际截面封口，形成切割后的两侧。') + '</p></div>' +
  '</div>';
}

/* ---------- 限时挑战与错因分析：真实随机题、真实差异 ---------- */

const SPATIAL_CHAL_BEST_KEY = 'triview.spatial.challenge.v1';
function spChalLoadBest() { try { const o = JSON.parse(localStorage.getItem(SPATIAL_CHAL_BEST_KEY) || 'null'); return o && Number.isFinite(+o.score) ? { score: +o.score, correct: +o.correct || 0, asked: +o.asked || 0, at: o.at || '' } : { score: 0, correct: 0, asked: 0, at: '' }; } catch { return { score: 0, correct: 0, asked: 0, at: '' }; } }
function spChalSaveBest(rec) { try { localStorage.setItem(SPATIAL_CHAL_BEST_KEY, JSON.stringify(rec)); } catch { /* 仅本次会话 */ } }
function spChalLoadHistory() { try { const a = JSON.parse(localStorage.getItem(SPATIAL_CHAL_HISTORY_KEY) || '[]'); return Array.isArray(a) ? a.filter(x => x && Number.isFinite(+x.score)).slice(-20) : []; } catch { return []; } }
function spChalPushHistory(c) {
  const rec = { date: new Date().toISOString().slice(0, 19).replace('T', ' '), score: c.score, correct: c.correct, asked: c.asked, duration: c.duration, seed: c.seed };
  c.history = spChalLoadHistory().concat([rec]).slice(-20);
  try { localStorage.setItem(SPATIAL_CHAL_HISTORY_KEY, JSON.stringify(c.history)); } catch { /* 仅本次会话 */ }
}
function labExportChallengeHistory() {
  const c = spatialState.challenge; if (!c) return; const payload = { app: 'TriView 空间实验室', exportedAt: new Date().toISOString(), best: c.best, rounds: c.history || [] };
  spDownloadText('TriView_挑战记录_' + spNowStamp() + '.json', JSON.stringify(payload, null, 2)); spatialState.message = '已导出本机挑战记录 JSON（最多最近 20 局与最佳成绩），不含过程录像，不会上传。'; spatialRender();
}
function labChallengeEnsure() {
  if (!spatialState.challenge) spatialState.challenge = { phase: 'idle', duration: 60, timeLeft: 60, score: 0, correct: 0, asked: 0, best: spChalLoadBest(), history: spChalLoadHistory(), question: null, currentHeights: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], answered: false, feedback: null, mistakes: [], choice: null, newBest: false, rng: null, seed: 0 };
}
function spNextChallengeQuestion(rng, asked) {
  if (spThirdView() !== 'left') return LabChallenge.nextQuestion(rng, asked);
  if (asked % 2 === 1) return LabChallenge.buildQuestion(rng);
  const views = ['front', 'top', 'left'];
  return LabChallenge.projectionQuestion(rng, views[Math.floor(rng() * views.length)]);
}
function labChallengeStopTimer() { if (spChalTimer) { clearInterval(spChalTimer); spChalTimer = 0; } }
function labChallengeStart(duration, seed) {
  labChallengeEnsure(); labChallengeStopTimer(); const prev = spatialState.challenge, dur = Math.max(1, Math.min(300, Number(duration) || 60));
  const s = (seed == null ? ((Date.now() ^ Math.floor(performance.now() * 1000)) >>> 0) || 1 : seed) >>> 0;
  spatialState.challenge = { phase: 'running', duration: dur, timeLeft: dur, score: 0, correct: 0, asked: 0, best: prev.best, history: prev.history || spChalLoadHistory(), question: null, currentHeights: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], answered: false, feedback: null, mistakes: [], choice: null, newBest: false, rng: LabChallenge.rng(s), seed: s };
  const c = spatialState.challenge; c.question = spNextChallengeQuestion(c.rng, 0);
  spatialState.message = '挑战开始：' + dur + ' 秒。先在“视图判断”选正确视图，再在“按三视图搭一搭”搭出任意有效模型。答错会按真实投影指出差异。';
  spChalEnd = Date.now() + dur * 1000; spChalTimer = setInterval(labChallengeTick, 200); spatialRender();
}
function labChallengeTick() {
  const c = spatialState.challenge; if (!c || c.phase !== 'running') { labChallengeStopTimer(); return; }
  c.timeLeft = Math.max(0, (spChalEnd - Date.now()) / 1000); labChallengePaintTimer(); if (c.timeLeft <= 0) labChallengeFinish();
}
function labChallengePaintTimer() {
  const c = spatialState.challenge; if (!c) return; const el = $('chalTimer'), bar = $('chalTimeBar');
  if (el) { el.textContent = Math.max(0, Math.ceil(c.timeLeft)) + ' 秒'; el.classList.toggle('urgent', c.timeLeft <= 10 && c.phase === 'running'); }
  if (bar) bar.style.width = Math.max(0, Math.min(100, c.timeLeft / c.duration * 100)) + '%';
}
function labChallengeFinish() {
  const c = spatialState.challenge; if (!c || c.phase !== 'running') return; labChallengeStopTimer(); c.phase = 'finished'; c.timeLeft = Math.max(0, c.timeLeft || Math.max(0, (spChalEnd - Date.now()) / 1000));
  const accuracy = c.asked ? Math.round(c.correct / c.asked * 100) : 0;
  if (c.score > (c.best.score || 0)) { c.best = { score: c.score, correct: c.correct, asked: c.asked, at: new Date().toISOString().slice(0, 10) }; spChalSaveBest(c.best); c.newBest = c.score > 0; }
  spChalPushHistory(c);
  spatialState.message = '挑战结束：得分 ' + c.score + '，完成 ' + c.correct + ' / ' + c.asked + ' 题，正确率 ' + accuracy + '%。下方“错因回顾”列出答错时的真实视图差异。'; spatialRender();
}
function labChallengeRecord(ok, messages, extra) {
  const c = spatialState.challenge, q = c.question;
  if (ok) { c.answered = true; c.asked++; c.score += q.points; c.correct++; c.feedback = { ok: true, messages: [], title: '回答正确，+' + q.points + ' 分' }; spatialState.message = c.feedback.title + '。' + (q.type === 'build' ? '只要三组视图全部满足，就是有效模型，不要求与出题模型相同。' : '该视图由模型实际投影逐格计算。'); }
  else {
    if (c.question.type === 'projection') c.answered = true;
    c.feedback = { ok: false, messages, title: c.question.type === 'projection' ? '视图不一致，共 ' + messages.length + ' 处差异' : '还不满足三视图，共 ' + messages.length + ' 处差异', canRetry: c.question.type === 'build' };
    if (c.mistakes.length < 12) c.mistakes.push({ title: q.title, prompt: q.prompt, type: q.type, messages: messages.slice(0, 10), extra: extra || {} });
    spatialState.message = (q.type === 'build' ? '已保留你的搭建，可按差异继续修改；倒计时不会停。' : '这题已记录，下一题会出现另一种题型。');
  }
  spatialRender();
}
function labChallengeAnswer(index) {
  const c = spatialState.challenge; if (!c || c.phase !== 'running' || c.answered || c.feedback) return; const q = c.question; if (!q || q.type !== 'projection') return; if (!Number.isInteger(index) || index < 0 || index >= q.options.length) return;
  c.choice = index; const ok = index === q.answer, messages = ok ? [] : LabChallenge.diffGridMessages(q.options[index], q.correctGrid, q.view);
  if (!ok) c.asked++;
  labChallengeRecord(ok, messages, { view: q.view, chosenGrid: q.options[index], correctGrid: q.correctGrid });
}
function labChallengeCycle(x, y) {
  const c = spatialState.challenge; if (!c || c.phase !== 'running' || c.answered || !c.question || c.question.type !== 'build') return;
  c.currentHeights[y][x] = LabChallenge.cycleHeight(c.currentHeights[y][x]); c.feedback = null; spatialState.message = '已把第 ' + (y + 1) + ' 排、第 ' + (x + 1) + ' 列的叠放高度改为 ' + c.currentHeights[y][x] + ' 块。提交后由真实投影检查。'; spatialRender();
}
function labChallengeClearGrid() { const c = spatialState.challenge; if (!c || c.phase !== 'running' || c.answered) return; c.currentHeights = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; c.feedback = null; spatialRender(); }
function labChallengeSubmit() {
  const c = spatialState.challenge; if (!c || c.phase !== 'running' || c.answered || !c.question || c.question.type !== 'build') return;
  const cells = LabCore.fromHeights(c.currentHeights), diffs = LabCore.compareConstraints(cells, c.question.constraints);
  if (diffs.length) labChallengeRecord(false, diffs.map(d => spLocalizeDiffText(d)), { chosenHeights: c.currentHeights.map(r => r.slice()) });
  else labChallengeRecord(true, [], { chosenHeights: c.currentHeights.map(r => r.slice()) });
}
function labChallengeNext() {
  const c = spatialState.challenge; if (!c || c.phase !== 'running' || !c.answered) return; c.question = spNextChallengeQuestion(c.rng, c.asked); c.currentHeights = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; c.answered = false; c.feedback = null; c.choice = null; spatialState.message = '第 ' + (c.asked + 1) + ' 题：' + c.question.title + '。' + c.question.prompt; spatialRender();
}
function labChallengeSkip() { const c = spatialState.challenge; if (!c || c.phase !== 'running' || c.answered) return; c.asked++; c.question = spNextChallengeQuestion(c.rng, c.asked); c.currentHeights = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; c.feedback = null; c.choice = null; spatialState.message = '已跳过两题中的一道，继续下一题。'; spatialRender(); }
function labChallengeStopForLeave() { const c = spatialState.challenge; if (c && c.phase === 'running') { labChallengeStopTimer(); c.phase = 'idle'; c.timeLeft = 0; c.feedback = null; spatialState.message = '已退出限时挑战，本局未计入最佳成绩。'; } else labChallengeStopTimer(); }
function labLeave() { spNetStop(); labChallengeStopForLeave(); }
function spChalGrid(grid, cls) { return '<div class="chal-grid ' + (cls || '') + '" style="--cols:' + grid[0].length + '">' + grid.map(row => row.map(v => '<i class="' + (v ? 'on' : '') + '"></i>').join('')).join('') + '</div>'; }
function spChalQuestionHtml(c) {
  const q = c.question;
  if (q.type === 'projection') {
    const opts = q.options.map((g, i) => { let cls = ''; if (c.answered || c.feedback) { if (i === q.answer) cls = ' right'; else if (i === c.choice) cls = ' wrong'; } return '<button type="button" class="chal-option' + cls + '" onclick="labChallengeAnswer(' + i + ')" ' + (c.answered ? 'disabled' : '') + '><b>' + 'ABCD'[i] + '</b>' + spChalGrid(g, 'proj') + '</button>'; }).join('');
    return '<div class="chal-qhead"><span class="sp-kicker">视图判断</span><h2>' + q.prompt + '</h2></div><div class="chal-proj"><div class="chal-model">' + spatialSVG(q.cells, { interactive: false, size: 3, width: 300, height: 248, scale: 35, grid: false, view: { yaw: -Math.PI / 4, pitch: Math.atan(1 / Math.sqrt(2)), zoom: 1, panX: 0, panY: 0 } }) + '<small>观察方向：斜上方（各视图按正投影）</small></div><div class="chal-options"><div class="chal-optlabel">选择从指定方向看到的视图（每个选项 3×3 方格）</div><div class="chal-optgrid">' + opts + '</div></div></div>';
  }
  const third = spThirdView();
  const geoViews = ['front', 'top', third].map(v => '<div class="chal-viewcard"><strong>' + spViewName(v) + '</strong><small>' + (v === 'front' ? '从正面观察' : v === 'top' ? '从上面观察' : v === 'left' ? '从左侧观察 · 镜像' : '从右侧观察') + '</small>' + spChalGrid(LabCore.projection(q.cells, v, { nx: 3, ny: 3, nz: 3 }).grid, 'target') + '</div>').join('');
  let editorRows = '';
  for (let y = 2; y >= 0; y--) for (let x = 0; x < 3; x++) { const h = c.currentHeights[y][x]; editorRows += '<button type="button" class="chal-height' + (h ? ' on' : '') + '" onclick="labChallengeCycle(' + x + ',' + y + ')" aria-label="第' + (y + 1) + '排第' + (x + 1) + '列，高' + h + '，点击加一块，3 后回到 0"><span class="chal-bars">' + [3, 2, 1].map(z => '<i class="' + (h >= z ? 'on' : '') + '"></i>').join('') + '</span><b>' + h + '</b></button>'; }
  return '<div class="chal-qhead"><span class="sp-kicker">按视图搭建</span><h2>' + q.prompt + '</h2><p>点击右侧格子：叠放高度 0 → 1 → 2 → 3 → 0。俯视图每格表示那一列最多可叠的层数；上排是后方，下排是前方。</p></div><div class="chal-build"><div class="chal-targets">' + geoViews + '</div><div class="chal-editor"><div class="chal-editorhead"><strong>我的搭建</strong><small>地面上每列连续叠放 · 共 ' + LabCore.fromHeights(c.currentHeights).length + ' 块</small></div><div class="chal-heightgrid">' + editorRows + '</div><div class="chal-actions"><button type="button" class="sp-btn primary" onclick="labChallengeSubmit()">提交这个模型</button><button type="button" class="sp-btn" onclick="labChallengeClearGrid()">清空高度</button></div></div></div>';
}
function spChalFeedbackHtml(c) {
  const f = c.feedback; if (!f) return '';
  let extra = '';
  if (!f.ok && c.question.type === 'projection') extra = '<div class="chal-answer"><small>正确视图：' + spViewName(c.question.view) + '</small>' + spChalGrid(c.question.correctGrid, 'target') + '</div>';
  return '<div class="chal-feedback ' + (f.ok ? 'ok' : 'bad') + '" role="status"><strong>' + spEsc(f.title) + '</strong>' + (f.messages.length ? '<ul>' + f.messages.map(x => '<li>' + spEsc(x) + '</li>').join('') + '</ul>' : '<p>' + (c.question.type === 'build' ? '三组视图全部满足。任何满足约束的模型都有效，即使不是出题时选的形状。' : '选择与实际正投影逐格一致。') + '</p>') + extra + '<div class="chal-after">' + (c.answered ? '<button type="button" class="sp-btn primary" onclick="labChallengeNext()">' + (f.ok ? '下一题 →' : '已记录，下一题 →') + '</button>' : '<span>模型和反馈已保留：继续修改高度后再提交，倒计时不会停；也可用下方“跳过此题”。</span>') + '</div></div>';
}
function spChalReviewHtml(c) {
  if (!c.mistakes.length) return '<p class="sp-small">这一局没有答错记录。可以增加题量或直接结束看看分数。</p>';
  return c.mistakes.map((m, i) => '<details class="chal-mistake"' + (i === c.mistakes.length - 1 ? ' open' : '') + '><summary><b>' + (i + 1) + '.</b> ' + spEsc(m.title) + ' · ' + m.messages.length + ' 处差异</summary><p class="sp-small">' + spEsc(m.prompt) + '</p><ul>' + m.messages.map(x => '<li>' + spEsc(x) + '</li>').join('') + '</ul></details>').join('');
}
function spChallengeHtml() {
  labChallengeEnsure(); const c = spatialState.challenge, best = c.best || { score: 0, correct: 0, asked: 0 };
  const head = '<div class="sp-chal-top"><div><span class="sp-kicker">限时 · 判读 · 纠错</span><h2>六十秒挑战：看视图、搭立体</h2><p>每局交替出现“视图判断”和“按三视图搭一搭”。题目由随机体素模型真实生成；答错后按真实模型差异定位到列或格，并保留错因回顾。</p></div><div class="chal-best"><small>本地最佳</small><b>' + (best.score ? best.score + ' 分' : '尚无记录') + '</b><span>' + (best.score ? '完成 ' + best.correct + ' / ' + best.asked + ' 题' : '完成一局后保存') + '</span></div></div>';
  if (c.phase === 'idle') return '<div class="sp-chal">' + head + '<div class="sp-panel chal-start"><h3>准备好开始了吗？</h3><ul><li>限时 60 秒，题目交替出现；答对一题 +10 分。</li><li><b>视图判断：</b>选错后会指出具体行列应为实格还是空格，并展示正确视图。</li><li><b>按视图搭建：</b>点击高度格叠方块，最多 4 层（0–3）；提交后马上用真实三视图检查，不满足可以继续改。</li><li>只要满足三张视图，任何模型都算有效；系统不会拿某个预设形状误判你。</li><li>最佳成绩只保存于本机浏览器，不上传。</li></ul><button type="button" class="sp-btn primary chal-startbtn" onclick="labChallengeStart()">▶ 开始 60 秒挑战</button></div></div>';
  if (c.phase === 'running') return '<div class="sp-chal">' + head + '<div class="chal-hud"><div class="chal-timerbox"><b id="chalTimer">' + Math.max(0, Math.ceil(c.timeLeft)) + ' 秒</b><div class="chal-timebar"><i id="chalTimeBar" style="width:' + Math.max(0, Math.min(100, c.timeLeft / c.duration * 100)) + '%"></i></div></div><div class="chal-scorebox"><span>得分 <b>' + c.score + '</b></span><span>正确 <b>' + c.correct + '</b> / 已答 ' + c.asked + '</span><span>当前 ' + (c.question.type === 'projection' ? '视图判断' : '按视图搭建') + '</span></div><button type="button" class="sp-btn" onclick="labChallengeFinish()">提前结束</button></div><div class="sp-panel chal-q">' + spChalQuestionHtml(c) + spChalFeedbackHtml(c) + '<div class="chal-qfoot"><small>题目种子 ' + c.seed + ' · 视图由真实体素投影生成</small>' + (c.answered ? '' : '<button type="button" class="sp-btn chal-skip" onclick="labChallengeSkip()">跳过此题 →</button>') + '</div></div></div>';
  const acc = c.asked ? Math.round(c.correct / c.asked * 100) : 0;
  const hist = (c.history || []).slice().reverse().slice(0, 20).map((h, i) => '<tr><td>' + spEsc(String(h.date || '').replace('T', ' ').slice(5, 16)) + '</td><td><b>' + h.score + '</b></td><td>' + h.correct + ' / ' + h.asked + '</td><td>' + h.duration + ' 秒</td></tr>').join('');
  return '<div class="sp-chal">' + head + '<div class="sp-panel chal-result"><span class="sp-kicker">本局结束</span><h2>' + c.score + ' 分' + (c.newBest ? ' · 新纪录' : '') + '</h2><div class="chal-stats"><span><b>' + c.correct + '</b>答对</span><span><b>' + c.asked + '</b>已答</span><span><b>' + acc + '%</b>正确率</span><span><b>' + c.mistakes.length + '</b>错因记录</span></div><div class="chal-result-actions"><button type="button" class="sp-btn primary" onclick="labChallengeStart()">再来一局</button><button type="button" class="sp-btn" onclick="labTab(\'build\')">去自由探索</button></div></div><div class="sp-panel chal-review"><h3>错因回顾 <small>点开看每处真实视图差异</small></h3>' + spChalReviewHtml(c) + '</div><div class="sp-panel chal-history"><h3>最近挑战记录 <small>仅本机浏览器 · 最多 20 局</small></h3>' + (hist ? '<div class="chal-historywrap"><table><thead><tr><th>时间</th><th>得分</th><th>答对 / 已答</th><th>时限</th></tr></thead><tbody>' + hist + '</tbody></table></div>' : '<p class="sp-small">还没有历史记录。</p>') + '<button type="button" class="sp-btn" onclick="labExportChallengeHistory()">导出挑战记录 JSON</button></div></div>';
}

function spatialGradeGateHtml() {
  const cards = Object.entries(SPATIAL_GRADES).map(([id, g]) => '<button type="button" class="sp-gate-card grade-' + id + '" onclick="labGrade(\'' + id + '\')"><span class="sp-gate-mark">' + ({ primary: '观', junior: '影', high: '理', university: '图' }[id]) + '</span><strong>' + g.label + '</strong><small>' + g.gate + '</small><em>进入实验室 →</em></button>').join('');
  return '<div class="sp-gate"><div class="sp-gate-copy"><span class="sp-kicker">首次进入 · 先选学段</span><h1>你想从哪个学段开始？</h1><p>不同学段会切换术语、说明和默认视图。先选择适合的入口；进入后仍可在实验室顶部随时切换，选择只保存在当前浏览器。</p></div><div class="sp-gate-grid">' + cards + '</div><p class="sp-gate-note">这里只调整界面、术语与提示层，不代表已经完成对应的正式课标或教材课程包。圆柱、圆锥等曲面内容会明确标注近似。</p></div>';
}
function spMobileViewsToggle() { spatialState.mobileViewsOpen = !spatialState.mobileViewsOpen; spatialRender(); }
function spMobileViewsHtml() {
  if (spatialState.tab !== 'build') return '';
  const open = spatialState.mobileViewsOpen;
  return '<aside class="sp-mobile-views' + (open ? '' : ' collapsed') + '" aria-label="固定三视图小窗"><div class="sp-mv-head"><strong>三视图小窗</strong><span>随模型实时更新</span><button type="button" onclick="spMobileViewsToggle()" aria-expanded="' + open + '">' + (open ? '收起' : '展开') + '</button></div>' + (open ? '<div class="sp-mv-cards">' + spatialProjectionCard('front') + spatialProjectionCard('top') + spatialProjectionCard(spThirdView()) + '</div>' : '') + '</aside>';
}
function spatialPageHtml() {
  if (!spatialState.gradeChosen) return spatialGradeGateHtml();
  const g = spGrade();
  const saved = spReadSavedWorkspace();
  const grades = Object.entries(SPATIAL_GRADES).map(([id, x]) => '<button type="button" class="' + (id === spatialState.grade ? 'on' : '') + '" onclick="labGrade(\'' + id + '\')">' + x.label + '</button>').join('');
  const tabs = [['build', g.buildTab], ['reverse', g.reverseTab], ['net', '展开与折叠'], ['section', '截面探索'], ['challenge', '限时挑战']].map(([id, label]) => '<button type="button" role="tab" aria-selected="' + (spatialState.tab === id) + '" class="' + (spatialState.tab === id ? 'on' : '') + '" onclick="labTab(\'' + id + '\')">' + label + '</button>').join('');
  return '<div class="sp-hero"><div><div class="sp-kicker">' + g.tag + '</div><h1>' + g.title + '</h1><p>' + g.intro + '</p></div><div class="sp-grades" aria-label="学段入口"><small>我的学段</small>' + grades + '</div></div>' +
    '<div class="sp-tabs" role="tablist">' + tabs + '<span class="sp-tabs-note">3D → 2D · 2D → 3D · 多种答案都有效</span></div>' +
    '<div class="sp-workspacebar"><span><b>实验进度</b> 仅保存到当前浏览器，不上传</span><span class="sp-saved">' + (saved ? '上次保存：' + spEsc(new Date(saved.savedAt).toLocaleString('zh-CN', { hour12: false })) : '还没有手动保存') + '</span><span class="sp-wsaveractions"><button type="button" class="sp-btn" onclick="labSaveWorkspace()">保存实验</button><button type="button" class="sp-btn" onclick="labRestoreWorkspace()">恢复实验</button><button type="button" class="sp-btn" onclick="labExportWorkspace()">导出 JSON</button><button type="button" class="sp-btn sp-ai-handoff" onclick="labAskAi()">AI 解读当前模型</button></span></div>' +
    (spatialState.tab === 'reverse' ? spReverseHtml() : spatialState.tab === 'net' ? spNetHtml() : spatialState.tab === 'section' ? spSecHtml() : spatialState.tab === 'challenge' ? spChallengeHtml() : spBuilderHtml()) +
    '<div id="labStatus" class="sp-status" role="status">' + spEsc(spatialState.message) + '</div>' + spMobileViewsHtml() + (spatialState.tab === 'build' ? '<div class="sp-mobile-spacer" aria-hidden="true"></div>' : '');
}
function spatialRender() {
  const root = $('labRoot'); if (!root) return;
  root.innerHTML = spatialPageHtml();
  if (spatialState.tab === 'build' || (spatialState.tab === 'reverse' && spatialState.reverseMode === 'answer')) spatialBindEvents();
  else if (spatialState.tab === 'section') labSectionBind();
}
function labGrade(id) { if (!SPATIAL_GRADES[id]) return; spatialState.grade = id; spatialState.gradeChosen = true; spatialState.ray = null; spSavePrefs(); spatialState.message = '已进入' + SPATIAL_GRADES[id].label + '入口。' + (id === 'junior' ? '默认第三视图为左视图，列序按水平镜像重算。' : id === 'university' ? '第一角画法三视图已按投影规律对齐，可开关辅助线。' : id === 'primary' ? '使用“从正面看、从上面看、从右面看”的直观说法。' : '普通高中入口保留通用正投影术语。'); spatialRender(); }
function labTab(tab) { if (!['build', 'reverse', 'net', 'section', 'challenge'].includes(tab)) return; if (spatialState.tab === 'reverse' && spatialState.reverseMode === 'answer' && tab !== 'reverse') { spAnswerArchive(); spAnswerRestoreFree(); spatialState.reverseMode = 'explore'; } if (spatialState.tab === 'challenge' && tab !== 'challenge') labChallengeStopForLeave(); if (spatialState.tab === 'net' && tab !== 'net') spNetStop(); if (tab === 'section') labSectionEnsure(); if (tab === 'challenge') labChallengeEnsure(); if (tab !== 'build') spatialState.ray = null; spatialState.tab = tab; spatialRender(); }
function labView() {
  mode = 7;
  if (!spatialState.ready) {
    spRestorePrefs(); spatialState.ready = true;
    spatialState.cells = LabCore.fromHeights(SPATIAL_PRESETS[0].heights);
    spReverseInit();
    spatialState.message = '模型已就绪。拖动旋转、滚轮缩放；切到“添加”后在方块露出的面上点一下，就能长出新的方块。';
  }
  $('app').innerHTML = '<div id="labRoot" class="sp-page"></div>'; spatialRender();
}
