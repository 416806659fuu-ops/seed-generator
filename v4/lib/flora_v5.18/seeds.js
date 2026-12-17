// flora_v5.15 / seeds.js — 种子的形状 v4（2026-12-16）= v3（flora_v5.14）＋ 01 越橘的 5 个种子孔改成半圆（平边朝中心、圆顶朝尖角）
// v3 = v2（flora_v5.13「规范作图」）＋ 用户第二轮意见：
//   01 五个尖角倒圆；02 竹笋先画成左右对称，再切两道交错的切口；03 正方形改成圆筒形（上下 = 椭圆弧）；08 照草图重画（细茎 ＋ 椭圆下瓣 ＋ 两只粗臂）
// ---- 以下是 v2 的说明（01・02・03・08 以上面为准） ----
// 全部用 圆・圆弧・直线 作图，交点和相切点都算出来（不是手画的点）：
//   01 越橘：身体圆 ＋ 5 个尖角（五等分，尖角两边 = 凹圆弧，和身体相接处小圆角）＋ 5 个种子孔（五等分）
//   02 刚竹：不对称的竹笋 —— 笋尖（两段圆弧）＋ 左右两片笋壳，两道切口（宽度一样、里端半圆），切口外侧的小角倒圆
//   03 灰藓：椭圆 ＋ 正方形（圆角）合并
//   04 海神项链：小・大・小・大 交替，小的一样大、大的一样大，中心走同一个折线节奏
//   05 绣球：标准的四角圆弧形，正放（尖角朝上下左右，四边 = 同样的凹圆弧，尖角圆角）
//   06 银杏：不变（做右半边，镜像到左边）
//   07 紫萁：不变
//   08 芒：新形 —— 中轴纺锤（上细下粗）＋ 左右对称的两只臂（细端连中轴，粗端圆头，向上微拱）
// 每个函数 (c, r, R)：在 canvas 的当前路径上加子路径（中心 (0,0)、半径约 r），由调用方 fill('nonzero')。外形顺时针，孔逆时针
// SHAPES._geo[属] = { paths, cons }：单位半径的路径（段的列表）和作图辅助线（A3 作图页用）
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.Flora5Seeds = factory(); })(typeof self !== 'undefined' ? self : this, function () {
'use strict';
// ---------- 几何小工具（单位：种子半径 r = 1，y 向下） ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const len = a => Math.hypot(a[0], a[1]), unit = a => mul(a, 1 / len(a)), polar = (r, t) => [r * Math.cos(t), r * Math.sin(t)], ang = (c, p) => Math.atan2(p[1] - c[1], p[0] - c[0]);
const near = (pts, q) => pts.reduce((a, b) => len(sub(a, q)) <= len(sub(b, q)) ? a : b);
function ccx(c1, r1, c2, r2) { // 两圆交点
  const d = len(sub(c2, c1)), a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - a * a)), u = unit(sub(c2, c1)), m = add(c1, mul(u, a)), n = [-u[1], u[0]];
  return [add(m, mul(n, h)), sub(m, mul(n, h))];
}
function lcx(p, u, c, r) { // 直线 p + t·u（u 单位向量）与圆的交点
  const f = sub(p, c), b = f[0] * u[0] + f[1] * u[1], s = Math.sqrt(Math.max(0, b * b - (f[0] * f[0] + f[1] * f[1] - r * r)));
  return [add(p, mul(u, -b - s)), add(p, mul(u, -b + s))];
}
// 段：L 直线、A 圆弧（从点 a 到点 b，ccw = 逆时针）、E 整个椭圆、C 三次贝塞尔、Q 二次贝塞尔
const L = (a, b) => ({ t: 'L', a, b }), A = (c, r, a, b, ccw) => ({ t: 'A', c, r, a, b, ccw: !!ccw }), C = (a, c1, c2, b) => ({ t: 'C', a, c1, c2, b });
const circle = (c, r, ccw) => [A(c, r, add(c, [r, 0]), add(c, [r, 0]), ccw)]; // 整圆
const ellipse = (c, rx, ry, rot, ccw) => [{ t: 'E', c, rx, ry, rot, ccw: !!ccw }];
// 圆角：直线（点 p、方向 u、圆角中心那一侧的法线 n）与圆（圆心 c、半径 R；inside = 圆角在这个圆里面）之间，半径 f，选靠近 q 的那个
function filletLC(p, u, n, c, R, inside, f, q) {
  const o = near(lcx(add(p, mul(n, f)), u, c, inside ? R - f : R + f), q);
  return { o, f, onLine: sub(o, mul(n, f)), onCircle: add(c, mul(unit(sub(o, c)), R)) };
}
// 圆角：两圆之间（in1/in2 = 圆角在那个圆的里面。凸角的圆角在图形里，凹角的圆角在图形外）
function filletCC(c1, R1, in1, c2, R2, in2, f, q) {
  const o = near(ccx(c1, in1 ? R1 - f : R1 + f, c2, in2 ? R2 - f : R2 + f), q);
  return { o, f, on1: add(c1, mul(unit(sub(o, c1)), R1)), on2: add(c2, mul(unit(sub(o, c2)), R2)) };
}
// 和两个圆都相切的大圆：inside = 两圆都在大圆里面（内切）；否则外切。选圆心靠近 q 的那个
function tangentCircle(a, ra, b, rb, R, inside, q) {
  const o = near(ccx(a, inside ? R - ra : R + ra, b, inside ? R - rb : R + rb), q);
  const ta = inside ? add(o, mul(unit(sub(a, o)), R)) : add(a, mul(unit(sub(o, a)), ra)), tb = inside ? add(o, mul(unit(sub(b, o)), R)) : add(b, mul(unit(sub(o, b)), rb));
  return { o, R, ta, tb };
}
// ---------- 路径：取样・方向・镜像・输出 ----------
function sample(seg, n = 24) {
  if (seg.t === 'L') return [seg.a, seg.b];
  if (seg.t === 'C' || seg.t === 'Q') { const out = []; for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push(seg.t === 'C' ? [0, 1].map(k => s * s * s * seg.a[k] + 3 * s * s * t * seg.c1[k] + 3 * s * t * t * seg.c2[k] + t * t * t * seg.b[k]) : [0, 1].map(k => s * s * seg.a[k] + 2 * s * t * seg.c1[k] + t * t * seg.b[k])); } return out; }
  const [a0, sw] = sweep(seg), out = [];
  for (let i = 0; i <= n; i++) { const t = a0 + sw * i / n; out.push(seg.t === 'E' || seg.t === 'EA' ? ellPt(seg, t) : add(seg.c, polar(seg.r, t))); }
  return out;
}
const ellPt = (e, t) => { const x = Math.cos(t) * e.rx, y = Math.sin(t) * e.ry, c = Math.cos(e.rot || 0), s = Math.sin(e.rot || 0); return [e.c[0] + x * c - y * s, e.c[1] + x * s + y * c]; };
function sweep(seg) { // [起始角, 扫过的角（顺时针为正）]
  if (seg.t === 'E') return [0, seg.ccw ? -2 * Math.PI : 2 * Math.PI];
  if (seg.t === 'EA') { let sw = seg.t1 - seg.t0; if (!seg.ccw) { while (sw <= 0) sw += 2 * Math.PI; } else { while (sw >= 0) sw -= 2 * Math.PI; } return [seg.t0, sw]; }
  const a0 = ang(seg.c, seg.a); let a1 = ang(seg.c, seg.b), sw = a1 - a0;
  if (len(sub(seg.a, seg.b)) < 1e-9) sw = 2 * Math.PI; else if (!seg.ccw) { while (sw <= 0) sw += 2 * Math.PI; } else { while (sw >= 0) sw -= 2 * Math.PI; }
  return [a0, seg.ccw && Math.abs(sw) === 2 * Math.PI ? -sw : sw];
}
const area = segs => { let s = 0; const pts = segs.flatMap(g => sample(g)); for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const rev = segs => segs.slice().reverse().map(g => g.t === 'L' ? L(g.b, g.a) : g.t === 'A' ? A(g.c, g.r, g.b, g.a, !g.ccw) : g.t === 'C' ? C(g.b, g.c2, g.c1, g.a) : g.t === 'E' ? { ...g, ccw: !g.ccw } : g.t === 'EA' ? { ...g, t0: g.t1, t1: g.t0, ccw: !g.ccw, a: g.b, b: g.a } : { ...g, a: g.b, b: g.a });
const mx = p => [-p[0], p[1]];
const mirror = segs => rev(segs.map(g => g.t === 'L' ? L(mx(g.a), mx(g.b)) : g.t === 'A' ? A(mx(g.c), g.r, mx(g.a), mx(g.b), !g.ccw) : g.t === 'C' ? C(mx(g.a), mx(g.c1), mx(g.c2), mx(g.b)) : g));
const orient = (segs, hole) => (area(segs) > 0) === !hole ? segs : rev(segs); // 外形顺时针（屏幕上），孔逆时针
function emit(c, segs, s) {
  segs.forEach((g, i) => {
    if (g.t === 'E') { const p = ellPt(g, 0); c.moveTo(p[0] * s, p[1] * s); c.ellipse(g.c[0] * s, g.c[1] * s, g.rx * s, g.ry * s, g.rot, g.ccw ? 2 * Math.PI : 0, g.ccw ? 0 : 2 * Math.PI, g.ccw); return; }
    if (i === 0) c.moveTo(g.a[0] * s, g.a[1] * s);
    if (g.t === 'L') c.lineTo(g.b[0] * s, g.b[1] * s);
    else if (g.t === 'C') c.bezierCurveTo(g.c1[0] * s, g.c1[1] * s, g.c2[0] * s, g.c2[1] * s, g.b[0] * s, g.b[1] * s);
    else if (g.t === 'Q') c.quadraticCurveTo(g.c1[0] * s, g.c1[1] * s, g.b[0] * s, g.b[1] * s);
    else if (g.t === 'EA') { const [a0, sw] = sweep(g); c.ellipse(g.c[0] * s, g.c[1] * s, g.rx * s, g.ry * s, g.rot || 0, a0, a0 + sw, sw < 0); }
    else { const [a0, sw] = sweep(g); c.arc(g.c[0] * s, g.c[1] * s, g.r * s, a0, a0 + sw, sw < 0); }
  });
  if (segs[0].t !== 'E') c.closePath();
}
const GEO = {};
const def = (key, build) => { const g = build(); g.paths = g.paths.map(p => orient(p.segs || p, !!p.hole)); GEO[key] = g; return (c, r) => g.paths.forEach(p => emit(c, p, r)); };

// ---------- 01 越橘：五等分（v3：尖角倒圆） ----------
const Vaccinium = def('Vaccinium', () => {
  const n = 5, step = 2 * Math.PI / n, th = k => -Math.PI / 2 + k * step; // 尖角朝上，72° 一个
  const R0 = .74, Rt = 1.25, v = .65, f = .03, ft = .08; // 身体圆半径、（倒圆前的）尖角到中心、凹弧谷底、根部小圆角、尖端圆角
  const D = (Rt * Rt - v * v) / (2 * (Rt * Math.cos(step / 2) - v)), rho = D - v; // 凹弧：过相邻两个尖角，谷底在两尖角正中
  const O = k => polar(D, th(k) + step / 2), segs = [], cons = [];
  const tip = k => { const o = near(ccx(O(k - 1), rho + ft, O(k), rho + ft), polar(Rt, th(k))); return { o, L: add(O(k - 1), mul(unit(sub(o, O(k - 1))), rho)), R: add(O(k), mul(unit(sub(o, O(k))), rho)) }; }; // 尖端圆：和两边的凹弧外切
  for (let k = 0; k < n; k++) {
    const Ok = O(k), t0 = tip(k), t1 = tip(k + 1);
    const f1 = filletCC([0, 0], R0, false, Ok, rho, true, f, polar(R0, th(k) + .25)), f2 = filletCC([0, 0], R0, false, Ok, rho, true, f, polar(R0, th(k + 1) - .25)); // 凹角：圆角在身体圆外、凹弧圆内
    segs.push(A(t0.o, ft, t0.L, t0.R, false), A(Ok, rho, t0.R, f1.on2, true), A(f1.o, f, f1.on2, f1.on1, true), A([0, 0], R0, f1.on1, f2.on1, false), A(f2.o, f, f2.on1, f2.on2, true), A(Ok, rho, f2.on2, t1.L, true));
    cons.push({ circle: [Ok, rho] }, { line: [[0, 0], polar(1.3, th(k))] }, { circle: [t0.o, ft] });
  }
  const ext = len(tip(0).o) + ft;
  const hr = .14, hm = .30; // v4：种子孔 = 半圆（半径 0.14），平边的中点在 0.30 的圆上，圆顶朝外对着尖角
  const holes = Array.from({ length: n }, (_, k) => {
    const u = polar(1, th(k)), t = [-u[1], u[0]], m = polar(hm, th(k)), p1 = add(m, mul(t, hr)), p2 = sub(m, mul(t, hr));
    let dome = A(m, hr, p1, p2, false); const mid = sample(dome, 2)[1], d = sub(mid, m); if (d[0] * u[0] + d[1] * u[1] < 0) dome = A(m, hr, p1, p2, true);
    return { hole: true, segs: [dome, L(p2, p1)] };
  });
  cons.unshift({ circle: [[0, 0], R0] }, { circle: [[0, 0], Rt], dash: true }, { circle: [[0, 0], hm], dash: true });
  for (let k = 0; k < n; k++) cons.push({ circle: [polar(hm, th(k)), hr], dash: true });
  return { paths: [{ segs }, ...holes], cons, note: `身体圆 0.74 ＋ 5 个尖角（72° 等分）；尖角两边 = 过相邻两尖（1.25）的凹圆弧（谷底 0.65）；尖端倒圆 ${ft}（倒圆后尖到 ${ext.toFixed(2)}），根部圆角 0.03；种子孔 = 半圆（半径 ${hr}），平边中点在 ${hm} 的圆上、圆顶对着尖角` };
});

// ---------- 02 刚竹：先画对称的竹笋，再切两道交错的切口（v3） ----------
const Phyllostachys = def('Phyllostachys', () => {
  const T = [0, -1], cB = [0, .56], rB = .40, w = .10, fc = .03, fl = .06; // 笋尖、底圆、切口宽、笋尖侧小圆角、笋壳尖的圆角
  // 对称的轮廓：笋尖两边 = 同半径的圆弧（左右镜像）；笋壳外边 = 和底圆内切的同半径大圆弧（左右镜像）
  const coreR = { R: 1.15 }, coreL = { R: 1.15 }, shR = { R: 1.45 }, shL = { R: 1.45 };
  coreR.c = near(ccx(T, coreR.R, [.33, -.30], coreR.R), [-1, 0]); coreL.c = mx(coreR.c);
  shR.c = near(ccx(cB, shR.R - rB, [.42, -.30], shR.R), [-1, 0]); shL.c = mx(shR.c);
  const tBR = add(shR.c, mul(unit(sub(cB, shR.c)), shR.R)), tBL = mx(tBR); // 和底圆的切点
  // 两道切口：一样宽、一样斜（40°），左边的高、右边的低 → 笋壳左右交错
  const cut = (E, deg, sx) => { const u = [sx * Math.cos(deg * Math.PI / 180), -Math.sin(deg * Math.PI / 180)], nA = [u[1], -u[0]], nB = [-u[1], u[0]]; return { E, u, nA, nB }; };
  const c1 = cut([.05, -.40], 40, -1), c2 = cut([-.08, .02], 40, 1); // 上切口：从左上开口往右下；下切口：从右上开口往左下
  const coreSide = k => (k.nA[1] < 0 ? k.nA : k.nB), shSide = k => (k.nA[1] < 0 ? k.nB : k.nA); // 笋尖在上方
  const n2a = coreSide(c2), n2b = shSide(c2), e2a = add(c2.E, mul(n2a, w / 2)), e2b = add(c2.E, mul(n2b, w / 2));
  const fR1 = filletLC(e2a, c2.u, n2a, coreR.c, coreR.R, true, fc, add(c2.E, mul(c2.u, .45)));
  const fR2 = filletLC(e2b, c2.u, n2b, shR.c, shR.R, true, fl, add(c2.E, mul(c2.u, .55)));
  const n1a = coreSide(c1), n1b = shSide(c1), e1a = add(c1.E, mul(n1a, w / 2)), e1b = add(c1.E, mul(n1b, w / 2));
  const fL1 = filletLC(e1a, c1.u, n1a, coreL.c, coreL.R, true, fc, add(c1.E, mul(c1.u, .35)));
  const fL2 = filletLC(e1b, c1.u, n1b, shL.c, shL.R, true, fl, add(c1.E, mul(c1.u, .45)));
  const segs = [
    A(coreR.c, coreR.R, T, fR1.onCircle, false), A(fR1.o, fc, fR1.onCircle, fR1.onLine, false), L(fR1.onLine, e2a),
    A(c2.E, w / 2, e2a, e2b, false), // 里端半圆（方向下面再检查）
    L(e2b, fR2.onLine), A(fR2.o, fl, fR2.onLine, fR2.onCircle, false), A(shR.c, shR.R, fR2.onCircle, tBR, false),
    A(cB, rB, tBR, tBL, false), A(shL.c, shL.R, tBL, fL2.onCircle, false), A(fL2.o, fl, fL2.onCircle, fL2.onLine, false), L(fL2.onLine, e1b),
    A(c1.E, w / 2, e1b, e1a, false),
    L(e1a, fL1.onLine), A(fL1.o, fc, fL1.onLine, fL1.onCircle, false), A(coreL.c, coreL.R, fL1.onCircle, T, false),
  ];
  [[3, c2], [11, c1]].forEach(([i, k]) => { const m = sample(segs[i], 2)[1], d = sub(m, k.E); if (d[0] * k.u[0] + d[1] * k.u[1] > 0) segs[i] = { ...segs[i], ccw: !segs[i].ccw }; }); // 半圆要绕过 E 的里侧
  const cons = [{ line: [[0, -1.25], [0, 1.25]], dash: true }, { circle: [cB, rB] }, { circle: [coreL.c, coreL.R] }, { circle: [coreR.c, coreR.R] }, { circle: [shL.c, shL.R] }, { circle: [shR.c, shR.R] },
    { line: [c1.E, add(c1.E, mul(c1.u, .8))] }, { line: [c2.E, add(c2.E, mul(c2.u, .8))] }, { circle: [c1.E, w / 2] }, { circle: [c2.E, w / 2] },
    { circle: [fR2.o, fl] }, { circle: [fL2.o, fl] }, { dot: T }];
  return { paths: [{ segs }], cons, note: '① 先画对称的竹笋：笋尖两边 = 同样的圆弧 R1.15，笋壳外边 = 和底圆（R0.40）内切的同样圆弧 R1.45，左右镜像；② 再切两道交错的切口：宽 0.10、斜 40°、里端半圆，左高右低；切口外侧的笋壳尖倒圆 0.06，笋尖侧 0.03' };
});

// ---------- 03 灰藓：椭圆 ＋ 圆筒（v3：正方形 → 圆筒形） ----------
const Hypnum = def('Hypnum', () => {
  const a = 1, b = .40, s = .50, h = .40, e = .13; // 横椭圆；圆筒：半宽 s、上下两个扁椭圆（半轴 s×e）的中心在 ±h
  const y = b * Math.sqrt(1 - (s / a) ** 2), t = Math.acos(s / a); // 横椭圆和圆筒侧边的交点
  const EA = (c, rx, ry, t0, t1, pa, pb) => ({ t: 'EA', c, rx, ry, t0, t1, ccw: false, a: pa, b: pb });
  const segs = [EA([0, -h], s, e, Math.PI, 2 * Math.PI, [-s, -h], [s, -h]), L([s, -h], [s, -y]), EA([0, 0], a, b, -t, t, [s, -y], [s, y]), L([s, y], [s, h]),
    EA([0, h], s, e, 0, Math.PI, [s, h], [-s, h]), L([-s, h], [-s, y]), EA([0, 0], a, b, Math.PI - t, Math.PI + t, [-s, y], [-s, -y]), L([-s, -y], [-s, -h])];
  return { paths: [{ segs }], cons: [{ ellipse: [[0, 0], a, b, 0] }, { ellipse: [[0, -h], s, e, 0] }, { ellipse: [[0, h], s, e, 0], dash: true }, { line: [[-s, -h], [-s, h]] }, { line: [[s, -h], [s, h]] }, { line: [[-1.2, 0], [1.2, 0]] }, { line: [[0, -1.2], [0, 1.2]] }],
    note: `横椭圆 1.0×0.40 ＋ 圆筒（宽 1.0，上下 = 扁椭圆 0.50×${e} 的半边，中心在 ±${h}，高 ${(2 * (h + e)).toFixed(2)}），中心重合；侧边和椭圆交在 y = ±${y.toFixed(3)}` };
});

// ---------- 04 海神项链：小大小大 ----------
const Hormosira = def('Hormosira', () => {
  const rs = .22, rb = .34, d = (rs + rb) * .92, dx = .30, h = Math.sqrt(d * d - dx * dx), xs = -.21, xb = xs + dx; // 小圆・大圆半径，相邻圆心距离 = 半径和 × 0.92（稍微连在一起）
  const y0 = -(3 * h + rs + rb) / 2 + rs, cs = [0, 1, 2, 3].map(i => [i % 2 ? xb : xs, y0 + i * h]), rr = i => i % 2 ? rb : rs;
  return { paths: cs.map((c, i) => ({ segs: circle(c, rr(i)) })), cons: [{ poly: cs }, ...cs.map(c => ({ dot: c })), { line: [[xs, -1.2], [xs, 1.2]], dash: true }, { line: [[xb, -1.2], [xb, 1.2]], dash: true }],
    note: `小圆 ${rs}（左列）・大圆 ${rb}（右列）交替；圆心每一步往下 ${h.toFixed(3)}、左右摆 ${dx}；相邻圆心距离 = 半径和 × 0.92` };
});

// ---------- 05 绣球：标准四角圆弧形（正放） ----------
const Hydrangea = def('Hydrangea', () => {
  const n = 4, step = Math.PI / 2, th = k => -Math.PI / 2 + k * step, f = .13, v = .56; // 尖角朝上下左右；尖角圆角半径、凹边的谷底
  const D = ((1 - f) ** 2 - (f - v) ** 2) / (2 * (f - v) + 2 * Math.cos(step / 2) * (1 - f)), rho = D - v; // 凹边圆：圆心在对角线上，和尖角圆外切
  const segs = [], cons = [];
  for (let k = 0; k < n; k++) {
    const Fk = polar(1 - f, th(k)), Fk1 = polar(1 - f, th(k + 1)), Ok = polar(D, th(k) + step / 2);
    const p1 = add(Fk, mul(unit(sub(Ok, Fk)), f)), p2 = add(Fk1, mul(unit(sub(Ok, Fk1)), f)), p0 = add(Fk, mul(unit(sub(polar(D, th(k) - step / 2), Fk)), f));
    segs.push(A(Fk, f, p0, p1, false), A(Ok, rho, p1, p2, true));
    cons.push({ circle: [Ok, rho] }, { circle: [Fk, f] }, { line: [[0, 0], polar(1.3, th(k))] });
  }
  cons.unshift({ circle: [[0, 0], 1], dash: true }, { circle: [[0, 0], v], dash: true });
  return { paths: [{ segs }], cons, note: `四个尖角在上下左右（90° 等分），尖端圆角 ${f}；四条边 = 同样的凹圆弧（半径 ${rho.toFixed(3)}，圆心在对角线上，谷底离中心 ${v}）` };
});

// ---------- 06 银杏：右半边 ＋ 镜像 ----------
const Ginkgo = def('Ginkgo', () => {
  const half = [C([0, -1], [.62, -.55], [.7, .55], [0, .85])];
  return { paths: [{ segs: [...half, ...mirror(half)] }], cons: [{ line: [[0, -1.25], [0, 1.25]], dash: true }, { line: [[0, -1], [.62, -.55]] }, { line: [[0, .85], [.7, .55]] }, { dot: [.62, -.55] }, { dot: [.7, .55] }],
    note: '形不变：右半边 = 一段三次曲线（(0,-1) → (0,0.85)，控制点 (0.62,-0.55)・(0.70,0.55)），左半边 = 镜像' };
});

// ---------- 07 紫萁：不变 ----------
const Osmunda = def('Osmunda', () => {
  const p = []; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, w = i % 2 ? .78 : 1; p.push([Math.cos(a) * .62 * w, Math.sin(a) * w]); }
  const n = p.length, mid = i => mul(add(p[i], p[(i + 1) % n]), .5), segs = [];
  for (let i = 0; i < n; i++) segs.push({ t: 'Q', a: mid((i + n - 1) % n), c1: p[i], b: mid(i) });
  return { paths: [{ segs }], cons: [{ ellipse: [[0, 0], .62, 1, 0] }, { ellipse: [[0, 0], .62 * .78, .78, 0] }, ...p.map(q => ({ dot: q }))], note: '形不变：18 个点交替在两个椭圆上（0.62×1.0 / ×0.78），用经过中点的二次曲线连成' };
});

// ---------- 08 芒：照草图（v3）—— 细茎 ＋ 椭圆下瓣 ＋ 两只粗臂，左右对称 ----------
const Miscanthus = def('Miscanthus', () => {
  const ct = [0, -.70], rt = .055, cs = [0, -.16], rs = .065, Rs = 3; // 上面的细茎：上小圆・下小圆，两边 = 内切大圆弧（几乎直）
  const sl = tangentCircle(ct, rt, cs, rs, Rs, true, [3, 0]), sr = tangentCircle(ct, rt, cs, rs, Rs, true, [-3, 0]);
  const stem = [A(ct, rt, sl.ta, sr.ta, false), A(sr.o, Rs, sr.ta, sr.tb, false), A(cs, rs, sr.tb, sl.tb, false), A(sl.o, Rs, sl.tb, sl.ta, false)];
  const lobe = ellipse([0, .20], .14, .34, 0, false); // 下瓣：椭圆（上到 -0.14，下到 0.54）
  const a = [.07, -.10], ra = .075, b = [.56, .21], rbb = .10, R1 = 2.2, R2 = 1.8; // 右臂：根部圆 → 圆头；上沿 = 内切圆弧、下沿 = 外切圆弧（都很平，微微向上拱）
  const up = tangentCircle(a, ra, b, rbb, R1, true, [.3, 2.5]), lo = tangentCircle(a, ra, b, rbb, R2, false, [.3, 2.5]);
  const arm = [A(up.o, R1, up.ta, up.tb, false), A(b, rbb, up.tb, lo.tb, false), A(lo.o, R2, lo.tb, lo.ta, true), A(a, ra, lo.ta, up.ta, false)];
  return { paths: [{ segs: stem }, { segs: lobe }, { segs: arm }, { segs: mirror(arm) }],
    cons: [{ line: [[0, -1.25], [0, 1.25]], dash: true }, { circle: [ct, rt] }, { circle: [cs, rs] }, { ellipse: [[0, .20], .14, .34, 0] }, { circle: [a, ra] }, { circle: [b, rbb] }, { circle: [mx(a), ra] }, { circle: [mx(b), rbb] }, { circle: [up.o, R1] }, { circle: [lo.o, R2] }],
    note: '照草图：上面一根细茎（小圆 0.055 → 0.065，侧边几乎直）＋ 下瓣 = 椭圆 0.14×0.34 ＋ 两只臂（根部圆 0.075 → 圆头 0.10，上沿内切圆弧 R2.2、下沿外切 R1.8，几乎直、微微拱），左右镜像' };
});

const SHAPES = { Vaccinium, Phyllostachys, Hypnum, Hormosira, Hydrangea, Ginkgo, Osmunda, Miscanthus,
  // 不再使用的属（程序留着）
  Abies: (c, r) => { c.moveTo(0, -r); c.lineTo(r * .7, r * .8); c.lineTo(-r * .7, r * .8); c.closePath(); },
};
SHAPES.Rhododendron = SHAPES.Vaccinium;
Object.defineProperty(SHAPES, '_geo', { value: GEO, enumerable: false });
Object.defineProperty(SHAPES, '_tools', { value: { sample, sweep, ellPt }, enumerable: false });
return SHAPES;
});
