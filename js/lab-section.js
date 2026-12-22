/*
 * TriView 空间实验室 · 动态截面几何
 * 截平面 n·p = d 与凸多面体求交；裁剪面片得到切割后的两侧，并给出真实截面多边形。
 * 所有曲面体沿用 LabNets 的 24 片近似，界面必须标注“近似”。
 */
const LabSection = (() => {
  'use strict';
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.sqrt(dot(a, a));
  const norm = a => { const l = len(a); return l > 1e-12 ? mul(a, 1 / l) : [0, 0, 0]; };
  const avg = pts => pts.reduce((s, p) => add(s, p), [0, 0, 0]).map(v => v / Math.max(1, pts.length));
  const EPS = 1e-8;
  function basis(n) {
    const u = norm(Math.abs(n[2]) < .9 ? cross([0, 0, 1], n) : cross([1, 0, 0], n));
    return [u, cross(n, u)];
  }
  /** 由方位角 θ、倾角 φ、位置百分比生成截平面；位置在模型顶点的最小/最大投影之间。 */
  function planeFromControls(geo, azimuth, elevation, offsetPct) {
    const th = Number(azimuth) * Math.PI / 180, ph = Number(elevation) * Math.PI / 180;
    const n = norm([Math.cos(ph) * Math.cos(th), Math.cos(ph) * Math.sin(th), Math.sin(ph)]);
    let min = Infinity, max = -Infinity; for (const p of geo.vertices) { const v = dot(n, p); min = Math.min(min, v); max = Math.max(max, v); }
    const pct = Math.max(0, Math.min(100, Number(offsetPct)));
    return { n, d: min + (max - min) * pct / 100, min, max, azimuth: Number(azimuth), elevation: Number(elevation), offsetPct: pct };
  }
  function rawEdges(geo) {
    const seen = new Set(), edges = [];
    for (const f of geo.faces) for (let i = 0; i < f.vertices.length; i++) {
      const a = f.vertices[i], b = f.vertices[(i + 1) % f.vertices.length], id = Math.min(a, b) + ':' + Math.max(a, b);
      if (!seen.has(id)) { seen.add(id); edges.push([geo.vertices[a], geo.vertices[b]]); }
    }
    return edges;
  }
  function polygonArea(points) {
    if (points.length < 3) return 0;
    let c = [0, 0, 0]; for (let i = 0; i < points.length; i++) c = add(c, cross(points[i], points[(i + 1) % points.length]));
    return len(c) / 2;
  }
  /** 平面与凸多面体的截面：收集棱交点、去重、绕法向排序。 */
  function sectionPolygon(geo, plane) {
    const { n, d } = plane, pts = [];
    for (const [A, B] of rawEdges(geo)) {
      const sa = dot(n, A) - d, sb = dot(n, B) - d;
      if (Math.abs(sa) <= EPS && Math.abs(sb) <= EPS) { pts.push(A, B); continue; }
      if (Math.abs(sa) <= EPS) { pts.push(A); continue; }
      if (Math.abs(sb) <= EPS) { pts.push(B); continue; }
      if (sa * sb < 0) { const t = sa / (sa - sb); pts.push(add(A, mul(sub(B, A), t))); }
    }
    const unique = [];
    for (const p of pts) if (!unique.some(q => len(sub(p, q)) < 1e-6)) unique.push(p);
    if (unique.length < 3) return [];
    const c = avg(unique), [u, w] = basis(n);
    unique.sort((a, b) => Math.atan2(dot(sub(a, c), w), dot(sub(a, c), u)) - Math.atan2(dot(sub(b, c), w), dot(sub(b, c), u)));
    return polygonArea(unique) > 1e-7 ? unique : [];
  }
  /** Sutherland–Hodgman：保留 inside（negative=true 为 n·p<=d，否则 n·p>=d）的半空间。 */
  function clipPolygon(poly, plane, negative) {
    const { n, d } = plane, inside = p => negative ? dot(n, p) - d <= EPS : dot(n, p) - d >= -EPS, out = [];
    for (let i = 0; i < poly.length; i++) {
      const A = poly[i], B = poly[(i + 1) % poly.length], sa = dot(n, A) - d, sb = dot(n, B) - d, inA = inside(A), inB = inside(B);
      if (inA && inB) out.push(B);
      else if (inA && !inB) { const t = sa / (sa - sb); out.push(add(A, mul(sub(B, A), t))); }
      else if (!inA && inB) { const t = sa / (sa - sb); out.push(add(A, mul(sub(B, A), t)), B); }
    }
    return out;
  }
  /** 把凸多面体裁成 A 侧（n·p≤d）与 B 侧（n·p≥d），每侧都附上真实截面封口。 */
  function splitSolid(geo, plane) {
    const section = sectionPolygon(geo, plane), negative = [], positive = [], palette = (typeof LabNets !== 'undefined' && LabNets.PALETTE) || ['#75c9b7', '#56afc4', '#8bbbe1', '#e7b86c', '#d79ba1', '#a6cc8b'];
    geo.faces.forEach((f, idx) => {
      const pts = f.vertices.map(v => geo.vertices[v]);
      for (const negativeSide of [true, false]) {
        const clipped = clipPolygon(pts, plane, negativeSide);
        if (clipped.length >= 3 && polygonArea(clipped) > 1e-7) (negativeSide ? negative : positive).push({ pts: clipped, fill: palette[idx % palette.length], opacity: 1, stroke: '#174653', width: 1.15, cap: false });
      }
    });
    if (section.length >= 3) {
      negative.push({ pts: section.map(p => p.slice()), fill: '#ffd18a', opacity: 1, stroke: '#a95823', width: 1.9, cap: true });
      positive.push({ pts: section.map(p => p.slice()), fill: '#ffd18a', opacity: 1, stroke: '#a95823', width: 1.9, cap: true });
    }
    return { negative, positive, section };
  }
  function planeCorners(geo, plane, section) {
    const { n, d } = plane, [u, w] = basis(n); let c;
    if (section.length) c = avg(section); else { c = avg(geo.vertices); c = add(c, mul(n, d - dot(n, c))); }
    let r = .6; for (const p of geo.vertices) { const v = sub(p, c); r = Math.max(r, Math.abs(dot(v, u)), Math.abs(dot(v, w))); }
    r = r * 1.12 + .25; const a = mul(u, r), b = mul(w, r);
    return [add(add(c, a), b), add(sub(c, a), b), sub(sub(c, a), b), sub(add(c, a), b)];
  }
  /** 当前显示模式的原面片 + 封口面。whole/ghost 保留完整立体，其余使用裁剪后的真实半体。 */
  function scenePolygons(geo, plane, mode, gap = .92) {
    const full = geo.faces.map((f, idx) => ({ pts: f.vertices.map(v => geo.vertices[v]), fill: LabNets.PALETTE[idx % LabNets.PALETTE.length], opacity: mode === 'ghost' ? .23 : .92, stroke: '#174653', width: 1.15, cap: false }));
    if (mode === 'whole' || mode === 'ghost') return { polygons: full, section: sectionPolygon(geo, plane), overlay: true };
    const split = splitSolid(geo, plane);
    if (mode === 'negative') return { polygons: split.negative, section: split.section, overlay: false };
    if (mode === 'positive') return { polygons: split.positive, section: split.section, overlay: false };
    const shift = mul(plane.n, gap / 2), move = (polys, vec) => polys.map(p => ({ ...p, pts: p.pts.map(q => add(q, vec)) }));
    return { polygons: move(split.negative, mul(shift, -1)).concat(move(split.positive, shift)), section: split.section, overlay: false };
  }
  function rawProject(p, yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), x1 = p[0] * cy - p[1] * sy, y1 = p[0] * sy + p[1] * cy;
    return { x: x1, y: y1 * sp + p[2] * cp, depth: y1 * cp - p[2] * sp };
  }
  /** 主 3D 截面视图：真实裁剪后的面片与真实截面多边形。 */
  function renderScene(geo, plane, mode, options = {}) {
    const W = options.width || 680, H = options.height || 450, view = options.view || { yaw: -Math.PI / 4, pitch: .56, zoom: 1, panX: 0, panY: 0 };
    const scene = scenePolygons(geo, plane, mode), quad = scene.overlay ? planeCorners(geo, plane, scene.section) : null;
    const allPts = scene.polygons.flatMap(p => p.pts).concat(quad || []);
    if (!allPts.length) return '<svg xmlns="http://www.w3.org/2000/svg" class="sec-svg" viewBox="0 0 ' + W + ' ' + H + '"></svg>';
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (const p of allPts) { const r = rawProject(p, view.yaw, view.pitch); minx = Math.min(minx, r.x); maxx = Math.max(maxx, r.x); miny = Math.min(miny, r.y); maxy = Math.max(maxy, r.y); }
    const pad = 52, zoom = view.zoom == null ? 1 : view.zoom, k = Math.min((W - pad * 2) / Math.max(.01, maxx - minx), (H - pad * 2) / Math.max(.01, maxy - miny)) * zoom;
    const ox = W / 2 - (minx + maxx) / 2 * k + (view.panX || 0), oy = H / 2 + (miny + maxy) / 2 * k + (view.panY || 0);
    const screen = p => { const r = rawProject(p, view.yaw, view.pitch); return [ox + k * r.x, oy - k * r.y]; };
    const ptstr = pts => pts.map(p => { const s = screen(p); return s[0].toFixed(1) + ',' + s[1].toFixed(1); }).join(' ');
    const items = scene.polygons.map(p => ({ ...p, depth: p.pts.reduce((s, q) => s + rawProject(q, view.yaw, view.pitch).depth, 0) / p.pts.length })).sort((a, b) => b.depth - a.depth);
    let body = '';
    if (quad) body += '<polygon class="sec-plane" points="' + ptstr(quad) + '" fill="#f39a4b" fill-opacity=".13" stroke="#bd6627" stroke-width="1.4" stroke-dasharray="7 4"/>';
    for (const p of items) body += '<polygon class="sec-surface' + (p.cap ? ' sec-cap' : '') + '" points="' + ptstr(p.pts) + '" fill="' + p.fill + '" fill-opacity="' + p.opacity + '" stroke="' + p.stroke + '" stroke-width="' + p.width + '"/>';
    if (scene.section.length >= 3 && scene.overlay) body += '<polygon class="sec-section-line" points="' + ptstr(scene.section) + '" fill="#ffc25c" fill-opacity=".46" stroke="#a8511d" stroke-width="2.6" stroke-linejoin="round"/>';
    return '<svg xmlns="http://www.w3.org/2000/svg" class="sec-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="截平面与立体的实时截面">' + body + '</svg>';
  }
  /** 截面在自身平面内的真实形状，按边/顶点原顺序绘制。 */
  function renderPlanar(section, plane, options = {}) {
    const W = options.width || 310, H = options.height || 220;
    if (!section || section.length < 3) return '<div class="sec-empty">截平面没有截到立体内部</div>';
    const { n } = plane, [u, w] = basis(n), c = avg(section); let pts = section.map(p => [dot(sub(p, c), u), dot(sub(p, c), w)]);
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity; for (const p of pts) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
    const pad = 30, k = Math.min((W - pad * 2) / Math.max(.01, maxx - minx), (H - pad * 2) / Math.max(.01, maxy - miny));
    const screen = p => [(W / 2 + (p[0] - (minx + maxx) / 2) * k).toFixed(1), (H / 2 - (p[1] - (miny + maxy) / 2) * k).toFixed(1)];
    let body = '<polygon class="sec-planar-shape" points="' + pts.map(p => screen(p).join(',')).join(' ') + '" fill="#ffd391" fill-opacity=".91" stroke="#9f4c19" stroke-width="2.2" stroke-linejoin="round"/>';
    for (const p of pts) { const s = screen(p); body += '<circle cx="' + s[0] + '" cy="' + s[1] + '" r="3.1" fill="#fff" stroke="#88431a" stroke-width="1.4"/>'; }
    return '<svg xmlns="http://www.w3.org/2000/svg" class="sec-planar-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="截面真实形状">' + body + '</svg>';
  }
  function classify(geo, section, kind) {
    const count = section.length, area = polygonArea(section);
    const approx = kind === 'cylinder' || kind === 'cone';
    let name = approx ? count + ' 边形（曲面近似截线）' : count + ' 边形';
    if (approx && count >= 20) name = count + ' 边形（近似圆/椭圆截线）';
    else if (!approx && count === 3) name = '三角形'; else if (!approx && count === 4) name = '四边形'; else if (!approx && count === 5) name = '五边形'; else if (!approx && count === 6) name = '六边形';
    return { count, area, name, approximate: approx, formula: kind === 'cylinder' ? '理想圆柱：平面平行于底面时截面为圆；斜切且未切到底面时为椭圆。当前动画用 24 片棱柱近似。' : kind === 'cone' ? '理想圆锥：随截平面方向不同可得到圆、椭圆、抛物线、双曲线等截线；当前动画用 24 个三角形侧面近似。' : '当前多面体是精确平面体；截面多边形由真实棱交点得到。' };
  }
  return { planeFromControls, sectionPolygon, clipPolygon, splitSolid, scenePolygons, polygonArea, renderScene, renderPlanar, classify, basis, planeCorners };
})();
