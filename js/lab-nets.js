/*
 * TriView 空间实验室 · 展开与折叠拓扑内核
 * 对多面体保存真实顶点/边/面；沿生成树铰链做刚体旋转，不是把投影坐标线性插值。
 * 圆柱、圆锥使用 24 个平面小片逼近，界面必须明确标注“近似”。
 */
const LabNets = (() => {
  'use strict';
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.sqrt(dot(a, a));
  const norm = a => { const l = len(a); return l > 1e-12 ? mul(a, 1 / l) : [0, 0, 0]; };
  const avg = pts => pts.reduce((s, p) => add(s, p), [0, 0, 0]).map(v => v / pts.length);
  const IDENTITY = { R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: [0, 0, 0] };
  function apply(T, p) { const R = T.R; return [R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2] + T.t[0], R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2] + T.t[1], R[2][0] * p[0] + R[2][1] * p[1] + R[2][2] * p[2] + T.t[2]]; }
  function compose(A, B) {
    const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) R[i][j] += A.R[i][k] * B.R[k][j];
    return { R, t: add(apply(A, B.t), [0, 0, 0]) };
  }
  function inverse(T) { const R = T.R, Rt = [[R[0][0], R[1][0], R[2][0]], [R[0][1], R[1][1], R[2][1]], [R[0][2], R[1][2], R[2][2]]]; return { R: Rt, t: mul(apply({ R: Rt, t: [0, 0, 0] }, T.t), -1) }; }
  function rotationAround(A, u, angle) {
    const c = Math.cos(angle), s = Math.sin(angle), z = 1 - c, x = u[0], y = u[1], k = u[2];
    const R = [[c + x * x * z, x * y * z - k * s, x * k * z + y * s], [y * x * z + k * s, c + y * y * z, y * k * z - x * s], [k * x * z - y * s, k * y * z + x * s, c + k * k * z]];
    const RA = apply({ R, t: [0, 0, 0] }, A); return { R, t: sub(A, RA) };
  }
  function frame(o, a, b) { const e1 = norm(sub(a, o)); const n = norm(cross(sub(a, o), sub(b, o))); const e2 = cross(n, e1); return [e1, e2, n]; }
  function isometry(flat, closed) {
    let i0 = 0, i1 = 1, i2 = 2;
    for (let k = 2; k < flat.length; k++) if (len(cross(sub(flat[1], flat[0]), sub(flat[k], flat[0]))) > 1e-8) { i2 = k; break; }
    const P = frame(flat[i0], flat[i1], flat[i2]), Q = frame(closed[i0], closed[i1], closed[i2]);
    const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) R[i][j] += Q[k][i] * P[k][j];
    const rp = apply({ R, t: [0, 0, 0] }, flat[i0]); return { R, t: sub(closed[i0], rp) };
  }
  function prism(base, h) {
    const n = base.length, vertices = base.map(p => [p[0], p[1], 0]).concat(base.map(p => [p[0], p[1], h]));
    const faces = [{ id: 'bottom', vertices: Array.from({ length: n }, (_, i) => i), name: '下底面', short: '底', kind: 'base' }];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push({ id: 'side' + i, vertices: [i, j, j + n, i + n], name: '侧面 ' + (i + 1), short: n <= 6 ? String(i + 1) : '侧', kind: 'lateral' }); }
    faces.push({ id: 'top', vertices: Array.from({ length: n }, (_, i) => i + n), name: '上底面', short: '顶', kind: 'base' });
    return { vertices, faces, root: 'bottom', h, nSides: n, kind: 'prism' };
  }
  function cone(r, h, n) {
    const vertices = [], faces = [{ id: 'bottom', vertices: Array.from({ length: n }, (_, i) => i), name: '底面', short: '底', kind: 'base' }];
    for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; vertices.push([r * Math.cos(a), r * Math.sin(a), 0]); }
    vertices.push([0, 0, h]);
    for (let i = 0; i < n; i++) faces.push({ id: 'side' + i, vertices: [i, (i + 1) % n, n], name: '侧面 ' + (i + 1), short: n <= 6 ? String(i + 1) : '侧', kind: 'lateral' });
    return { vertices, faces, root: 'bottom', h, nSides: n, kind: 'cone' };
  }
  const r4 = n => Math.round(n * 10000) / 10000;
  function flattenChild(geo, child, shared, A, B, parentPoints) {
    const Ac = geo.vertices[shared[0]], Bc = geo.vertices[shared[1]], L = len(sub(Ac, Bc));
    const uc = norm(sub(Bc, Ac)), up = norm(sub(B, A)), pc = avg(parentPoints);
    const perp = cross(up, [0, 0, 1]); const side = dot(sub(pc, A), perp); const wout = side > 0 ? mul(perp, -1) : perp;
    let ref = 0; while (shared.includes(child.vertices[ref])) ref++;
    const rv = sub(geo.vertices[child.vertices[ref]], Ac), v0 = sub(rv, mul(uc, dot(rv, uc))), l0 = len(v0);
    return child.vertices.map(id => { const q = geo.vertices[id], r = sub(q, Ac), ax = dot(r, uc), radial = sub(r, mul(uc, ax)), coeff = dot(radial, v0) / (l0 * l0); return add(add(A, mul(up, ax)), mul(wout, coeff * l0)); });
  }
  /** 为指定立体与展开方案建立铰链生成树、平面展开坐标、闭合刚体映射。 */
  function buildNet(geo, variant) {
    const adj = {}; geo.faces.forEach(f => adj[f.id] = []);
    for (let i = 0; i < geo.faces.length; i++) for (let j = i + 1; j < geo.faces.length; j++) {
      const shared = geo.faces[i].vertices.filter(id => geo.faces[j].vertices.includes(id));
      if (shared.length >= 2) { adj[geo.faces[i].id].push({ id: geo.faces[j].id, shared }); adj[geo.faces[j].id].push({ id: geo.faces[i].id, shared }); }
    }
    const fmap = Object.fromEntries(geo.faces.map(f => [f.id, f])), flat = {}, parent = {}, edge = {}, order = [];
    const root = geo.root; flat[root] = fmap[root].vertices.map(id => geo.vertices[id].slice()); order.push(root);
    const queue = [root], visited = new Set([root]);
    while (queue.length) {
      const pid = queue.shift(); let ns = adj[pid].slice();
      if (pid === root && ns.length) { const r = ((variant | 0) % ns.length + ns.length) % ns.length; ns = ns.slice(r).concat(ns.slice(0, r)); }
      for (const link of ns) {
        if (visited.has(link.id)) continue; visited.add(link.id);
        const pf = fmap[pid], cf = fmap[link.id];
        const A = flat[pid][pf.vertices.indexOf(link.shared[0])], B = flat[pid][pf.vertices.indexOf(link.shared[1])];
        flat[link.id] = flattenChild(geo, cf, link.shared, A, B, flat[pid]);
        parent[link.id] = pid; edge[link.id] = { ids: link.shared, A, B }; order.push(link.id); queue.push(link.id);
      }
    }
    const G = { [root]: IDENTITY }, hinges = {};
    for (const id of order) {
      if (id === root) continue;
      const closed = fmap[id].vertices.map(v => geo.vertices[v]);
      G[id] = isometry(flat[id], closed);
      const pid = parent[id], e = edge[id], u = norm(sub(e.B, e.A)), rel = compose(inverse(G[pid]), G[id]);
      let j = 0; while (e.ids.includes(fmap[id].vertices[j])) j++;
      const v0 = flat[id][j], v1 = apply(rel, v0), A = e.A;
      const perp = v => sub(sub(v, A), mul(u, dot(sub(v, A), u)));
      const a = perp(v0), b = perp(v1);
      hinges[id] = { parent: pid, angle: Math.atan2(dot(cross(a, b), u), dot(a, b)), A, u };
    }
    const flatAdjacency = {}; geo.faces.forEach(f => flatAdjacency[f.id] = []);
    for (let i = 0; i < geo.faces.length; i++) for (let j = i + 1; j < geo.faces.length; j++) {
      const A = geo.faces[i], B = geo.faces[j], key = p => p.map(r4).join(',');
      const bs = new Set(flat[B.id].map(key)), shared = new Set(flat[A.id].map(key).filter(k => bs.has(k)));
      if (shared.size >= 2) { flatAdjacency[A.id].push(B.id); flatAdjacency[B.id].push(A.id); }
    }
    const oldAdj = {}; geo.faces.forEach(f => oldAdj[f.id] = adj[f.id].map(x => x.id));
    const variants = geo.kind === 'cone' ? 1 : Math.max(1, adj[root].length || 1);
    return { geo, variant: ((variant | 0) % variants + variants) % variants, root, order, parent, hinges, G, flat, flatAdjacency, foldedAdjacency: oldAdj, variants };
  }
  function transformsAt(net, closed) {
    const T = { [net.root]: IDENTITY };
    for (const id of net.order) if (id !== net.root) { const h = net.hinges[id]; T[id] = compose(T[h.parent], rotationAround(h.A, h.u, h.angle * closed)); }
    return T;
  }
  function positionsAt(net, closed) { const T = transformsAt(net, closed), out = {}; for (const id of net.order) out[id] = net.flat[id].map(p => apply(T[id], p)); return out; }
  function closureError(net) {
    const pos = positionsAt(net, 1), fmap = Object.fromEntries(net.geo.faces.map(f => [f.id, f])); let err = 0;
    for (const id of net.order) { const vs = fmap[id].vertices; for (let j = 0; j < vs.length; j++) { const a = pos[id][j], b = net.geo.vertices[vs[j]]; err = Math.max(err, len(sub(a, b))); } }
    return err;
  }
  const SHAPES = {
    cube: { name: '正方体', exact: true, make: () => prism([[-1, -1], [1, -1], [1, 1], [-1, 1]], 2) },
    cuboid: { name: '长方体', exact: true, make: () => prism([[-1.3, -0.8], [1.3, -0.8], [1.3, 0.8], [-1.3, 0.8]], 1.8) },
    triPrism: { name: '三棱柱', exact: true, make: () => { const r = 1.25; return prism([0, 1, 2].map(i => { const a = -Math.PI / 2 + 2 * Math.PI * i / 3; return [r * Math.cos(a), r * Math.sin(a)]; }), 2.1); } },
    quadPrism: { name: '四棱柱', exact: true, make: () => prism([[-0.95, -0.95], [0.95, -0.95], [0.95, 0.95], [-0.95, 0.95]], 2.35) },
    cylinder: { name: '圆柱', exact: false, make: () => { const n = 24, r = 1.45; return prism(Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n; return [r * Math.cos(a), r * Math.sin(a)]; }), 2.25); } },
    cone: { name: '圆锥', exact: false, make: () => cone(1.5, 2.45, 24) }
  };
  const cache = {};
  function get(kind, variant) { const def = SHAPES[kind] || SHAPES.cube; const v = ((variant | 0) % 12 + 12) % 12; const key = (SHAPES[kind] ? kind : 'cube') + ':' + v; return cache[key] || (cache[key] = buildNet(def.make(), v)); }
  function nameOf(kind) { return (SHAPES[kind] || SHAPES.cube).name; }
  function meta(net) {
    const kind = Object.keys(SHAPES).find(k => SHAPES[k].make === undefined) || '';
    const n = net.geo.nSides, h = net.geo.h, approx = SHAPES[Object.keys(SHAPES).find(k => SHAPES[k].make) || ''] || null;
    if (net.geo.kind === 'cone') { const r = 1.5, l = Math.sqrt(r * r + h * h); return { exact: false, text: '近似展开：曲面按 ' + n + ' 个三角形小片（正 ' + n + ' 棱锥）模拟；理想圆锥侧面展开为扇形，弧长 = 底面周长 ≈ ' + (2 * Math.PI * r).toFixed(2) + '，母线 l ≈ ' + l.toFixed(2) + '，圆心角 θ = 360°·r/l ≈ ' + (360 * r / l).toFixed(1) + '°。' }; }
    if (net.geo.kind === 'prism' && n === 24) { const r = 1.45; return { exact: false, text: '近似展开：曲面按 ' + n + ' 个矩形小片（正 ' + n + ' 棱柱）模拟；理想圆柱侧面展开为矩形，长 = 2πr ≈ ' + (2 * Math.PI * r).toFixed(2) + '，宽 = h = ' + h + '，上下底面是两个圆。' }; }
    return { exact: true, text: '精确多面体展开：' + net.geo.faces.length + ' 个平面、' + net.geo.vertices.length + ' 个顶点；每个子面绕与其父面共用的棱做刚体转动，边长与面角保持不变。' };
  }
  const PALETTE = ['#75c9b7', '#56afc4', '#8bbbe1', '#e7b86c', '#d79ba1', '#a6cc8b', '#bca7df', '#e2a378'];
  function rawProject(p, yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = p[0] * cy - p[1] * sy, y1 = p[0] * sy + p[1] * cy, Z = p[2];
    return { x: x1, y: y1 * sp + Z * cp, depth: y1 * cp - Z * sp };
  }
  function fittedFrame(frame, view, W, H, pad) {
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (const id in frame) for (const p of frame[id]) { const r = rawProject(p, view.yaw, view.pitch); minx = Math.min(minx, r.x); maxx = Math.max(maxx, r.x); miny = Math.min(miny, r.y); maxy = Math.max(maxy, r.y); }
    const scale = Math.min((W - pad * 2) / Math.max(0.001, maxx - minx), (H - pad * 2) / Math.max(0.001, maxy - miny));
    return { scale, ox: W / 2 - (minx + maxx) / 2 * scale, oy: H / 2 + (miny + maxy) / 2 * scale };
  }
  /** 立体/折叠中间态的 SVG；每个面都有 data-net-face，可点击定位。 */
  function render3D(net, closed, options = {}) {
    const W = options.width || 650, H = options.height || 430, view = options.view || { yaw: -Math.PI / 4, pitch: Math.atan(1 / Math.sqrt(2)) };
    const positions = positionsAt(net, closed), fit = fittedFrame(positions, view, W, H, 42), selected = options.selected || '', neighbors = options.neighbors || [];
    const items = net.geo.faces.map((f, idx) => {
      const pts = positions[f.id].map(p => { const r = rawProject(p, view.yaw, view.pitch); return [fit.ox + fit.scale * r.x, fit.oy - fit.scale * r.y]; });
      return { f, idx, pts, depth: positions[f.id].reduce((s, p) => s + rawProject(p, view.yaw, view.pitch).depth, 0) / positions[f.id].length };
    }).sort((a, b) => b.depth - a.depth);
    let body = '';
    for (const it of items) {
      const cls = 'net-face' + (it.f.id === selected ? ' selected' : '') + (neighbors.includes(it.f.id) ? ' neighbor' : '');
      body += '<polygon class="' + cls + '" data-net-face="' + it.f.id + '" points="' + it.pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" fill="' + PALETTE[it.idx % PALETTE.length] + '" onclick="labNetSelect(\'' + it.f.id + '\')"><title>' + fname(it.f) + '</title></polygon>';
      if (net.geo.faces.length <= 8) { const c = it.pts.reduce((s, p) => [s[0] + p[0] / it.pts.length, s[1] + p[1] / it.pts.length], [0, 0]); body += '<text class="net-label" x="' + c[0].toFixed(1) + '" y="' + (c[1] + 5).toFixed(1) + '" text-anchor="middle" pointer-events="none">' + it.f.short + '</text>'; }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" class="net-svg" viewBox="0 0 ' + W + ' ' + H + '" role="application" aria-label="可点击面片的折叠立体">' + body + '</svg>';
  }
  function fname(f) { return f.name; }
  /** 完全展开的平面图（俯视），用于与折叠视图相互定位。 */
  function renderFlat(net, options = {}) {
    const W = options.width || 360, H = options.height || 320, pad = 26; let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (const id of net.order) for (const p of net.flat[id]) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
    const k = Math.min((W - pad * 2) / Math.max(.001, maxx - minx), (H - pad * 2) / Math.max(.001, maxy - miny));
    const ox = W / 2 - (minx + maxx) / 2 * k, oy = H / 2 + (miny + maxy) / 2 * k;
    const selected = options.selected || '', neighbors = options.neighbors || []; let body = '';
    net.geo.faces.forEach((f, idx) => {
      const pts = net.flat[f.id].map(p => [ox + k * p[0], oy - k * p[1]]);
      const cls = 'net-face' + (f.id === selected ? ' selected' : '') + (neighbors.includes(f.id) ? ' neighbor' : '');
      body += '<polygon class="' + cls + '" data-flat-face="' + f.id + '" points="' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" fill="' + PALETTE[idx % PALETTE.length] + '" onclick="labNetSelect(\'' + f.id + '\')"><title>' + f.name + '</title></polygon>';
      if (net.geo.faces.length <= 8) { const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]); body += '<text class="net-label" x="' + c[0].toFixed(1) + '" y="' + (c[1] + 5).toFixed(1) + '" text-anchor="middle" pointer-events="none">' + f.short + '</text>'; }
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" class="net-svg net-flat-svg" viewBox="0 0 ' + W + ' ' + H + '" role="application" aria-label="完全展开的平面图，点击面可定位">' + body + '</svg>';
  }
  return { vec: { add, sub, mul, dot, cross, len, norm }, buildNet, transformsAt, positionsAt, closureError, get, nameOf, meta, SHAPES, render3D, renderFlat, PALETTE };
})();
