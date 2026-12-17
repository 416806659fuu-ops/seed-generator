// flora_v5.10 / sketch.js（= v5.9） — 图鉴 v5 与 Liflora 共用：几何小工具 + 绣球几何 + 片状渲染（12/10 起两边读同一个文件）
// Node：require('./sketch.js')；浏览器：<script src="lib/flora_v5.8/sketch.js"> → window.Flora5Sketch
// 改植物形态 → 复制整个文件夹为 flora_v5.2 再改，图鉴和新版 Liflora 指向新文件夹，旧版保留可退回
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.Flora5Sketch = factory(); })(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const D2R = Math.PI / 180;

// ---------- 随机与噪声 ----------
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function noise1(seed) { const R = rng(seed); const T = Array.from({ length: 256 }, () => R() * 2 - 1); return x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return T[i & 255] * (1 - u) + T[(i + 1) & 255] * u; }; }

// ---------- 向量 ----------
const V = (x, y, z) => [x, y, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return mul(a, 1 / l); };
function rotAxis(v, k, ang) { k = norm(k); const c = Math.cos(ang), s = Math.sin(ang); return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c))); }
function perp(H) { const t = Math.abs(H[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; return norm(cross(H, t)); }
// 从轴 H 出发：先绕 H 转 az（/），再俯 tilt（&）
function dirFrom(H, az, tilt, ref) { const u0 = ref || perp(H); const u = rotAxis(u0, H, az); return norm(add(mul(H, Math.cos(tilt)), mul(u, Math.sin(tilt)))); }

// ---------- 颜色 ----------
const hex2 = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgb2 = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => rgb2(hex2(a).map((v, i) => v + (hex2(b)[i] - v) * t));
function hueJit(h, amt, R) { // 在 RGB 里做小幅色相/明度抖动
  const c = hex2(h); const d = (R() * 2 - 1) * amt; const l = (R() * 2 - 1) * amt * 0.6;
  return rgb2([c[0] + d * 40 + l * 30, c[1] - d * 10 + l * 30, c[2] - d * 30 + l * 30]);
}
const DESAT = h => { const c = hex2(h); const g = (c[0] + c[1] + c[2]) / 3; return rgb2(c.map(v => v + (g - v) * 0.5)); };

const PAL = {
  stem: '#4f7d47', leafLine: '#4a7843', ground: '#6a9158', groundLine: '#4c6e40', sprout: '#8cbf5a',
  dormant: '#8e3a4e', dried: '#9a7650',
  jucan: { ks: '#6d72d6', kf: '#b23de0' },          // 聚餐 额绣球
  paidui: { ks: '#dcb13b', fill: '#f2d985' },       // 派对 アナベル
  zuofan: { ks: '#e48aa7', bud: '#e06f5e' },        // 做饭 圆锥
  hongbei: { kf: '#8f63d6', ks: '#e28fb6' },        // 烘焙 山绣球
};

// ---------- 投影 ----------
function makeCam(o) { // o: {ox, oy, s, elev}
  const e = (o.elev ?? 12) * D2R, ce = Math.cos(e), se = Math.sin(e);
  const view = [0, se, -ce]; // 指向相机
  return {
    view,
    P: p => [o.ox + p[0] * o.s, o.oy - (p[1] * ce + p[2] * se) * o.s, p[2] * ce - p[1] * se],
    n2: n => { const x = n[0], y = -(n[1] * ce + n[2] * se); const l = Math.hypot(x, y) || 1; return [x / l, y / l]; },
  };
}

// =====================================================================
// 几何：沿用原算式
// =====================================================================
function leafPrim(base, H, az, tilt, len, wid, ref, o) {
  // 叶片：主脉从 tilt 开始向下弯（droop），宽度 W(t)=wid·sin(π t^0.75)
  const pts = [], L = [], Rr = [];
  const n = 12; let p = base;
  const droop = o.droop ?? 28 * D2R;
  let d0 = dirFrom(H, az, tilt, ref);
  const side = norm(cross(d0, H[1] > 0.99 ? [0, 1, 0] : H)); // 叶宽方向
  const sideV = (Math.hypot(...side) < 0.1) ? perp(d0) : side;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const d = dirFrom(H, az, tilt + droop * t * t, ref);
    if (i > 0) p = add(p, mul(d, len / n));
    pts.push(p);
    const w = wid * Math.sin(Math.PI * Math.pow(t, 0.75));
    L.push(add(p, mul(sideV, w))); Rr.push(sub(p, mul(sideV, w)));
  }
  const outline = L.concat(Rr.slice().reverse());
  return { kind: 'leaf', mid: pts, outline, normal: norm(cross(d0, sideV)), ground: !!o.ground, color: o.color, fill: o.fill, line: o.line, scaleHint: len };
}

function rosette(pos, R, o = {}) { // R → F(1.2)[&(72–84°){L}]^(5+leafK) [&(50°){L}]^3
  const prims = []; const k = 5 + (o.leafK ?? Math.floor(R() * 3));
  const sz = o.size ?? 1; const up = [0, 1, 0];
  const az0 = R() * Math.PI * 2;
  for (let i = 0; i < k; i++) {
    const az = az0 + i * Math.PI * 2 / k + (R() - 0.5) * 0.4;
    const tilt = (72 + R() * 12) * D2R;
    prims.push(leafPrim(pos, up, az, tilt, (20 + R() * 9) * sz, (4.2 + R()) * sz, [1, 0, 0], { ground: true, droop: 8 * D2R, color: o.color, fill: o.fill, line: o.line }));
  }
  for (let i = 0; i < 3; i++) {
    const az = az0 + 0.5 + i * Math.PI * 2 / 3;
    prims.push(leafPrim(pos, up, az, 50 * D2R, 13 * sz, 2.6 * sz, [1, 0, 0], { ground: true, droop: 10 * D2R, color: o.color, fill: o.fill, line: o.line }));
  }
  return prims;
}

// v5.1（12/10 二次手绘修改）：花头再缩小，避免「大头娃娃」
const SPEC = { jucan: { L: 150, r: 14 },
  paidui: { L: 168, r: 15 }, zuofan: { L: 140, r: 14 }, hongbei: { L: 124, r: 15 } };

// Sj → ( I(ℓ/5) [&(54°){L}] [/(180°)&(54°){L}] /(90°) )^5 Ij
function branch(base, sp, R, o = {}) {
  const prims = []; const a = o.a ?? 3; const p = o.p ?? 3;
  const Lfull = (o.L ?? SPEC[sp].L) * (o.hScale ?? 1);
  const g = 1 - Math.exp(-a / 1.6);
  const ell = Lfull * g;
  const r = SPEC[sp].r * (1 + 0.08 * (p - 1)) * (o.rScale ?? 1);
  const lean = o.lean ?? (R() - 0.5) * 8 * D2R;
  const leanAz = o.leanAz ?? R() * Math.PI * 2;
  const H0 = [0, 1, 0];
  const H = dirFrom(H0, leanAz, Math.abs(lean), [1, 0, 0]);
  const bend = (R() - 0.5) * 0.06;
  const bendDir = perp(H);
  const stemPts = [];
  const at = s => add(add(base, mul(H, s)), mul(bendDir, bend * s * s / ell));
  for (let i = 0; i <= 24; i++) stemPts.push(at(ell * i / 24));
  const col = o.leafColor;
  prims.push({ kind: 'stem', pts: stemPts, color: col });
  const az0 = (45 + (R() - 0.5) * 20) * D2R; // 对生叶对斜 45° 朝向相机，两对都看得到侧面
  // 12/10 植物群图鉴分阶段：叶对数 n = ⌈5g − 0.15⌉（g = 1 − e^(−a/1.6)），叶长 × (0.55 + 0.45g) —— 记录少时只有 1–2 对小叶
  const nNodes = Math.max(1, Math.min(5, Math.ceil(5 * g - 0.15))), lsc = 0.55 + 0.45 * g;
  for (let k = 1; k <= nNodes; k++) {
    if ((o.bloom ?? 'open') === 'open' && sp === 'paidui' && k === nNodes && nNodes >= 4) continue; // 顶端换成花下一轮叶
    const s = ell * k / (nNodes + 0.4);
    const N = at(s);
    const az = az0 + k * 90 * D2R;
    const sc = (1 - 0.1 * k) * lsc;
    for (const off of [0, Math.PI]) prims.push(leafPrim(N, H, az + off, 54 * D2R, 31 * sc + 7, 5.6 * sc + 1.2, [1, 0, 0], { droop: 34 * D2R, color: col }));
  }
  const T = at(ell);
  const anchor = { top: T, r, sp };
  const bloom = o.bloom ?? 'open';
  // 平顶花序朝外点头（nod），让花面对着看的人；圆锥、球形保持直立
  const nod = o.nod ?? ((sp === 'jucan' || sp === 'hongbei') ? 48 * D2R : 0);
  const Hh = nod ? norm(rotAxis(H, [1, 0, 0], -nod)) : H;
  if (bloom === 'open' || bloom === 'dried') prims.push(...head(T, Hh, sp, r, p, a, R, o));
  else if (bloom === 'bud') prims.push(...budHead(T, H, R, o));
  anchor.headTop = add(T, mul(H, sp === 'paidui' ? 2.15 * r : sp === 'zuofan' ? 2.3 * r : 0.8 * r));
  if (bloom === 'bud' || bloom === 'none') anchor.headTop = add(T, mul(H, 6));
  return { prims, anchor };
}

function budHead(T, H, R, o) { // 未开花：顶端绿色花蕾
  const prims = []; const n = 7;
  for (let i = 0; i < n; i++) {
    const d = dirFrom(H, i * 137.5 * D2R, 40 * D2R * Math.sqrt(i / n), [1, 0, 0]);
    prims.push({ kind: 'floret', ftype: 'bud', c: add(T, mul(d, 3.2)), n: d, size: 2.4, color: o.budColor || '#6f9a52' });
  }
  return prims;
}

function head(T, H, sp, r, p, a, R, o) {
  const prims = []; const ref = [1, 0, 0];
  const C = o.colors || {};
  // 球面上均匀的点（Fibonacci）：cos θ = 1 − 2(k + ½)/K，方位 137.5°·k
  const fib = (C, rad, K, maxCos = -1) => { const out = []; for (let k = 0; k < K; k++) { const c = 1 - 2 * (k + 0.5) / K; if (c < maxCos) break; out.push({ d: dirFrom(H, 137.5 * k * D2R, Math.acos(c), ref), P: null }); } return out.map(o => ({ d: o.d, P: add(C, mul(o.d, rad)) })); };
  if (sp === 'jucan') {
    // 12/10 三次手绘修改：中心 = 两性花的小半球；外圈装饰花「简化为一片」—— 每朵 = 1 片菱形，片与片之间留空
    // I → { 半球 Q(0.58r) } [ /(137.5°·n) &(58°·√(n/N)) f(0.55r) Kf ]n [ /(360°·k/ns) &(84°) f(0.88r) P ]k
    const N = 22 + 5 * p, ns = 3 + p;
    for (let n = 0; n < N; n++) {
      const d = dirFrom(H, 137.5 * n * D2R, 58 * D2R * Math.sqrt(n / N), ref);
      prims.push({ kind: 'floret', ftype: 'cross', c: add(T, mul(d, 0.55 * r)), n: d, size: 0.24 * r, color: C.kf || PAL.jucan.kf, rot: R() * Math.PI });
    }
    for (let k = 0; k < ns; k++) {
      // 不排成整齐的一圈：偶数片之后紧跟一片（两片相叠），距离、大小、角度都打散
      const az = k % 2 ? 360 * (k - 1) / ns + 22 + R() * 14 : 360 * k / ns + (R() - 0.5) * 40;
      const d = dirFrom(H, az * D2R, (76 + R() * 14) * D2R, ref);
      const nn = norm(add(mul(H, 0.75 + 0.2 * R()), mul(d, 0.45)));
      prims.push({ kind: 'floret', ftype: 'sheet', c: add(add(T, mul(d, (0.95 + 0.3 * R()) * r)), mul(H, (R() - 0.3) * 0.16 * r)), n: nn, u: d, size: 0.5 * r * (0.7 + 0.5 * R()), color: C.ks || PAL.jucan.ks, rot: (R() - 0.5) * 1.1 });
    }
  } else if (sp === 'paidui') {
    // 两层构造（12/10 三次手绘修改）：内层 = 实心的小球（密），外层 = 稀疏的大花，小花梗连回内层
    // I → f(0.6r) { 球 Q(0.68r) [ Ks ]N } [ /(137.5°·m + 68.75°) &(θm) f(1.04r) Ks' ]M ；cos θ = 1 − 1.7k/K，N = 24 + 6p，M = 7 + p
    const rc = 0.68 * r, Cc = add(T, mul(H, 0.88 * rc)), ro = 1.04 * r;
    const N = 34 + 8 * p, M = 7 + p;
    const ks = C.ks || PAL.paidui.ks, fl = C.fill || PAL.paidui.fill;
    for (let n = 0; n < N; n++) {
      const th = Math.acos(Math.max(-1, 1 - 1.7 * n / N));
      const d = dirFrom(H, 137.5 * n * D2R, th, ref);
      prims.push({ kind: 'floret', ftype: 'star4', c: add(Cc, mul(d, rc)), n: d, size: 0.32 * r, color: mix(ks, '#6b5a1e', 0.22), fill: mix(fl, ks, 0.45), rot: R() * Math.PI, cull: true });
    }
    for (let m = 0; m < M; m++) {
      const th = Math.acos(Math.max(-1, 1 - 1.7 * (m + 0.5) / M));
      const d = dirFrom(H, (137.5 * m + 68.75) * D2R, th, ref), P = add(Cc, mul(d, ro));
      prims.push({ kind: 'floret', ftype: 'star4', c: P, n: d, size: 0.44 * r, color: ks, fill: mix(fl, '#ffffff', 0.25), rot: R() * Math.PI, cull: true });
    }
    // 花下一轮 5 片叶
    for (let i = 0; i < 5; i++) prims.push(leafPrim(T, H, (i * 72 + R() * 20) * D2R, 70 * D2R, 20, 4, ref, { droop: 30 * D2R, color: o.leafColor }));
  } else if (sp === 'zuofan') {
    // 12/10 三次手绘修改「注意比例」：下面一个球、上面一个细锥（锥 ≈ 球径的 0.85 倍高，底宽 ≈ 球径的 0.6）
    // I → f(0.85rs) { 球 Q(rs) [ Kf ]Ns } f(0.72rs) { 锥 C(0.52rs, 2rs) [ Kb ] } ；rs = 0.64r，Ns = 26 + 5p；锥上是没开的花蕾（只画小花，不画球和锥本身）
    const rs = 0.64 * r, C0 = add(T, mul(H, 0.85 * rs)), Cb = add(C0, mul(H, 0.72 * rs)), Ap = add(C0, mul(H, 2.75 * rs)), rcn = 0.52 * rs;
    const ks = C.ks || PAL.zuofan.ks, bud = C.bud || PAL.zuofan.bud;
    const Ns = 26 + 5 * p;
    for (const o2 of fib(C0, rs, Ns)) prims.push({ kind: 'floret', ftype: 'petal4', c: o2.P, n: norm(add(o2.d, mul(H, 0.3))), size: 0.4 * r, color: ks, rot: R() * Math.PI, cull: true });
    for (let j = 0; j < 7; j++) {
      const t = (j + 0.5) / 7, Cj = add(Cb, mul(sub(Ap, Cb), t)), rj = rcn * (1 - t), nj = Math.max(1, Math.round(9 * (1 - t)));
      for (let k = 0; k < nj; k++) { const d = dirFrom(H, (360 * k / nj + 47 * j) * D2R, 90 * D2R, ref); prims.push({ kind: 'floret', ftype: 'bud', c: add(Cj, mul(d, rj)), n: norm(add(d, mul(H, 0.6))), size: 0.075 * r + 0.55, color: bud, cull: true }); }
      prims.push({ kind: 'floret', ftype: 'bud', c: Cj, n: H, size: 0.07 * r + 0.5, color: mix(bud, '#8a3a30', 0.2) }); // 锥的中轴上也排一列，锥看起来是实的
    }
    prims.push({ kind: 'floret', ftype: 'bud', c: Ap, n: H, size: 0.07 * r + 0.5, color: bud });
  } else if (sp === 'hongbei') {
    // I → [ /(120°·k) &(32°) A(0) ]^3 [ &(70°) F(0.8r) Ks ]^(3+p)
    // A(d) → I(0.3r·0.72^d) [ /(90°) &(θ) A(d+1) ] [ /(90°) &(−θ) A(d+1) ], A(4) → Kf
    const th = 34 * D2R;
    const rec = (P, Hd, d, refv) => {
      const P2 = add(P, mul(Hd, 0.3 * r * Math.pow(0.72, d)));
      prims.push({ kind: 'stem', pts: [P, P2], color: o.leafColor, thin: true });
      if (d >= 4) { prims.push({ kind: 'floret', ftype: 'dot', c: P2, n: Hd, size: 0.06 * r + 0.5, color: C.kf || PAL.hongbei.kf }); return; }
      const ref2 = rotAxis(refv, Hd, Math.PI / 2);
      rec(P2, dirFrom(Hd, 0, th, ref2), d + 1, ref2);
      rec(P2, dirFrom(Hd, Math.PI, th, ref2), d + 1, ref2);
    };
    for (let k = 0; k < 3; k++) { const d = dirFrom(H, 120 * k * D2R, 32 * D2R, ref); rec(T, d, 0, perp(d)); }
    for (let k = 0; k < 3 + p; k++) {
      const d = dirFrom(H, (360 * k / (3 + p) + 20) * D2R, 70 * D2R, ref);
      prims.push({ kind: 'floret', ftype: 'square4', c: add(T, mul(d, 0.8 * r)), n: norm(add(H, mul(d, 0.5))), size: 0.3 * r, color: C.ks || PAL.hongbei.ks, rot: R() * Math.PI });
    }
  }
  return prims;
}

// G(i) → +(137.5°) [ f(c√i) X(i) ] G(i+1)
function plant(items, o) {
  const R = rng(o.seed ?? 7); const prims = []; const anchors = [];
  items.forEach((it, idx) => {
    const i = it.i ?? idx;
    const phi = 137.5 * i * D2R + (o.phi0 ?? 0), rr = (o.c ?? 9) * Math.sqrt(i + (o.i0 ?? 0.5));
    const pos = it.pos || [rr * Math.cos(phi) * (o.squash ?? 1), 0, rr * Math.sin(phi)];
    const base = add(pos, o.offset || [0, 0, 0]);
    const leafColor = it.leafColor || PAL.leafLine;
    if (it.X === 'R') {
      // 疏密（12/10 手绘修改）：没指定 size 的叶丛 —— 20% 不长；size = 0.55 + 0.75u²；40% 旁边再长 1–2 丛小的
      if (it.size == null && o.patchy !== false) {
        if (R() < 0.2) return;
        const sz = 0.55 + 0.75 * Math.pow(R(), 2);
        prims.push(...rosette(base, R, { size: sz, fill: it.fill, line: it.line, color: it.color, leafK: Math.floor(R() * 5) }));
        if (R() < 0.4) { const k = 1 + Math.floor(R() * 2); for (let j = 0; j < k; j++) { const a = R() * Math.PI * 2, d = 5 + R() * 6; prims.push(...rosette(add(base, [Math.cos(a) * d, 0, Math.sin(a) * d]), R, { size: 0.35 + R() * 0.25, fill: it.fill, line: it.line, color: it.color })); } }
      } else prims.push(...rosette(base, R, { size: it.size, fill: it.fill, line: it.line, color: it.color }));
    }
    else { const b = branch(base, it.sp, R, { ...it, leafColor }); prims.push(...b.prims); anchors.push({ ...b.anchor, id: it.id }); }
  });
  return { prims, anchors };
}

// =====================================================================
// 笔触：手绘化
// =====================================================================
function resample(pts, step) {
  const out = [pts[0].slice()]; let need = step;
  for (let i = 1; i < pts.length; i++) {
    let a = pts[i - 1]; const b = pts[i]; let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (d >= need) { const t = need / d; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; out.push(a); d -= need; need = step; }
    need -= d;
  }
  const last = pts[pts.length - 1]; const pl = out[out.length - 1];
  if (Math.hypot(last[0] - pl[0], last[1] - pl[1]) > step * 0.3) out.push(last.slice());
  return out;
}
function normals(p) { return p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; }); }

// 手抖：P'(s) = P(s) + N(s)·A·ν(s/λ + seed)
function wobble(pts, A, lam, seed, closed) {
  let p = pts.slice();
  if (closed) { // 闭合形不完全闭合：起点随机，末端多画 δ
    const k = Math.floor((seed * 7919) % p.length); p = p.slice(k).concat(p.slice(0, k));
    const extra = Math.max(2, Math.round(p.length * 0.1)); p = p.concat(p.slice(0, extra));
  }
  const r = resample(p, 3);
  const nz = noise1(seed | 0); const N = normals(r);
  let s = 0;
  return r.map((q, i) => { if (i) s += Math.hypot(q[0] - r[i - 1][0], q[1] - r[i - 1][1]); const d = A * nz(s / lam + seed * 0.37); return [q[0] + N[i][0] * d, q[1] + N[i][1] * d]; });
}

// 笔宽：w(t) = w0·(0.72 + 0.28·sin πt) ，圆头 → 多边形
function brush(pts, w0, taper = 0.28) {
  if (pts.length < 2) return '';
  const N = normals(pts); const n = pts.length; const L = [], Rr = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1); const w = w0 * ((1 - taper) + taper * Math.sin(Math.PI * t)) / 2;
    L.push([pts[i][0] + N[i][0] * w, pts[i][1] + N[i][1] * w]); Rr.push([pts[i][0] - N[i][0] * w, pts[i][1] - N[i][1] * w]);
  }
  const cap = (c, nrm, w, sgn) => { const out = []; for (let k = 1; k < 6; k++) { const a = Math.PI * k / 6; const ca = Math.cos(a), sa = Math.sin(a); const tx = -nrm[1] * sgn, ty = nrm[0] * sgn; out.push([c[0] + (nrm[0] * ca + tx * sa) * w * sgn, c[1] + (nrm[1] * ca + ty * sa) * w * sgn]); } return out; };
  const w1 = w0 * (1 - taper) / 2;
  const endCap = cap(pts[n - 1], N[n - 1], w1, 1);
  const startCap = cap(pts[0], N[0], w1, -1);
  const all = L.concat(endCap, Rr.reverse(), startCap);
  return 'M' + all.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + 'Z';
}
const poly = (pts, close = true) => 'M' + pts.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + (close ? 'Z' : '');

// 2D 小形状（局部坐标，单位=size）
const circlePts = (rx, ry, n = 18, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
function roundSquare(n = 28) { // 圆角方形 = 4 枚萼片的外轮廓
  return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; const c = Math.cos(a), s = Math.sin(a); const k = 4; const r = 1 / Math.pow(Math.pow(Math.abs(c), k) + Math.pow(Math.abs(s), k), 1 / k); return [c * r * 0.5, s * r * 0.5]; });
}
function petal(angle, len, wid) { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; const w = wid * Math.sin(Math.PI * t); pts.push([t * len, w]); } for (let i = 10; i >= 0; i--) { const t = i / 10; const w = wid * Math.sin(Math.PI * t); pts.push([t * len, -w]); } const c = Math.cos(angle), s = Math.sin(angle); return pts.map(q => [q[0] * c - q[1] * s, q[0] * s + q[1] * c]); }

// 2D 凸包（Andrew monotone chain）
function hull2(P) {
  const pts = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// 局部形 → 屏幕：旋转 ρ，再沿法线投影方向压扁 f = max(0.32,|n·v|)
function place(local, center, size, rot, n2, f) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return local.map(q => { let x = (q[0] * c - q[1] * s) * size, y = (q[0] * s + q[1] * c) * size; const k = x * n2[0] + y * n2[1]; x -= (1 - f) * k * n2[0]; y -= (1 - f) * k * n2[1]; return [center[0] + x, center[1] + y]; });
}

// =====================================================================
// 渲染
// =====================================================================
const STYLES = {
  marker: { label: '马克笔', A: 0.9, lam: 22, stemW: 3.4, leafW: 2.3, florW: 2.3, crossW: 3.6, alpha: 0.8 },
  riso: { label: '套色错位', A: 1.3, lam: 18, stemW: 1.5, leafW: 1.3, florW: 1.3, crossW: 1.7, alpha: 1, off: [4.2, -3.2] },
  hatch: { label: '彩色排线', A: 0.7, lam: 16, stemW: 1.3, leafW: 1.1, florW: 1.2, crossW: 1.6, alpha: 0.9 },
  petal: { label: '片状', A: 0.8, lam: 20, stemW: 2.6, leafW: 1.2, florW: 1.2, crossW: 2, alpha: 0.78 },
  tonal: { label: '明暗叠笔', A: 1.0, lam: 20, stemW: 2.6, leafW: 1.9, florW: 1.8, crossW: 3.4, alpha: 0.62 },
};
const LIGHT = norm([-0.55, 0.75, -0.45]);

function render(prims, cam, styleName, opt = {}) {
  const st = STYLES[styleName]; const R = rng(opt.seed ?? 3);
  const k = opt.k ?? 1; // 线宽缩放
  const items = prims.map(p => {
    let depth;
    if (p.kind === 'floret') depth = cam.P(p.c)[2];
    else if (p.kind === 'leaf') depth = cam.P(p.mid[Math.floor(p.mid.length / 2)])[2];
    else if (p.kind === 'face') depth = p.pts.reduce((s, q) => s + cam.P(q)[2], 0) / p.pts.length;
    else depth = Math.max(...p.pts.map(q => cam.P(q)[2])) + 0.5; // 茎画在自己的叶和花后面
    return { p, depth: depth + (p.depthBias ?? 0) };
  }).filter(x => !(x.p.cull && dot(x.p.n, cam.view) < -0.15) && !(x.p.kind === 'face' && dot(x.p.normal, cam.view) < -0.02));
  items.sort((a, b) => b.depth - a.depth);
  const fillL = [];
  const lineL = styleName === 'petal' ? fillL : []; // 片状：只有一层，按深度排序，茎不会压在花上
  let sd = 1;
  const ns = () => (sd++ * 13.7 + (opt.seed ?? 0)) % 997;
  const passesOf = n => styleName === 'tonal' ? 1 + Math.round(2 * (1 - Math.max(0, dot(n, LIGHT)))) : 1;
  const lit = n => Math.max(0, dot(n, LIGHT));
  const pathF = (d, fill, a) => `<path d="${d}" fill="${fill}"${a < 1 ? ` fill-opacity="${a.toFixed(2)}"` : ''}/>`;
  const strokeTo = (layer, pts, w, color, a, closed = false, A = st.A) => {
    const wp = wobble(pts, A, st.lam, ns(), closed);
    layer.push(pathF(brush(wp, w * k), color, a));
  };

  // v5.5 style 'v2'（12/10 用户：回到「植物与种子图鉴 v2」（12/01）的简洁视觉语言）：
  //  茎 = 均匀的细蓝线；叶 = 平涂的简单叶形（不打光、不画叶脉、不描边）；小花・果 = 实心小圆点；藻的细胞 = 平涂的椭圆珠
  if (styleName === 'v2') {
    const V2C = { stem: '#6b8fd8', leaf: '#6f9c5a', ground: '#6a9455' }, dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const line = (pts, w, c) => fillL.push(`<path d="${poly(pts, false)}" fill="none" stroke="${c}" stroke-width="${w.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`);
    const dot = (c2, r, c, a = .95) => fillL.push(pathF(poly(circlePts(r, r, 14, c2[0], c2[1])), c, a));
    for (const { p } of items) {
      if (p.kind === 'stem') {
        const p2 = p.pts.map(q => cam.P(q).slice(0, 2)), W = Math.max(.8, 1.35 * (p.w ?? (p.thin ? .55 : 1))) * k; line(p2, W, V2C.stem);
        if (p.nodes) for (let i = 1; i < p2.length - 1; i++) { // v5.16：竹秆的节环 —— 节上一道比秆稍宽的深色短线
          const a = p2[i - 1], b = p2[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, h = W * 0.78, q = p2[i];
          fillL.push(`<path d="M${(q[0] - nx * h).toFixed(2)} ${(q[1] - ny * h).toFixed(2)}L${(q[0] + nx * h).toFixed(2)} ${(q[1] + ny * h).toFixed(2)}" fill="none" stroke="#3f5fae" stroke-width="${Math.max(.5, W * 0.34).toFixed(2)}" stroke-linecap="round"/>`);
        }
        continue;
      }
      if (p.kind === 'leaf') { const c = p.ground ? (p.fill && p.fill !== PAL.ground ? p.fill : V2C.ground) : (p.color && p.color !== PAL.leafLine ? p.color : V2C.leaf); fillL.push(pathF(poly(p.outline.map(q => cam.P(q).slice(0, 2))), c, .88)); continue; }
      if (p.kind === 'face') { fillL.push(pathF(poly(p.pts.map(q => cam.P(q).slice(0, 2))), p.normal[1] > .6 ? mix(p.fill, '#ffffff', .12) : mix(p.fill, '#2f4a1e', .15), 1)); continue; }
      if (p.kind !== 'floret') continue;
      const c2 = cam.P(p.c).slice(0, 2), S = p.size * opt.scale, col = p.color || '#f2994a';
      // v5.16（12/16 图鉴批注「做几何的形状」）：绣球的小花 = 几何形 —— 装饰花（sheet・square4）= 正放的菱形 ◇；小花（cross・star4・petal4）= 四瓣花 ✣（4 个圆）；圆点不变
      if (p.ftype === 'sheet' || p.ftype === 'square4') { const s = (p.ftype === 'sheet' ? p.size * opt.scale * 0.62 : .42 * S * 1.15); fillL.push(pathF(poly([[0, -s], [s * .78, 0], [0, s], [-s * .78, 0]].map(([x, y]) => [c2[0] + x, c2[1] + y])), col, .92)); continue; }
      if (p.ftype === 'cross' || p.ftype === 'star4' || p.ftype === 'petal4') {
        const Rq = Math.max(1.1, { cross: .36, star4: .42, petal4: .38 }[p.ftype] * S * 1.15), pr = Rq * .5, off = Rq * .5;
        fillL.push(pathF([[0, -1], [1, 0], [0, 1], [-1, 0]].map(([x, y]) => poly(circlePts(pr, pr, 12, c2[0] + x * off, c2[1] + y * off))).join(''), col, .95)); continue; }
      if (p.ftype === 'bead' || p.ftype === 'spike' || p.ftype === 'capsule') { const q = cam.P(add(p.c, p.axis)); let ax = [q[0] - c2[0], q[1] - c2[1]]; const al = Math.hypot(...ax) || 1; ax = [ax[0] / al, ax[1] / al]; const [rx, ry] = p.ftype === 'bead' ? [.55, .42] : p.ftype === 'spike' ? [.55, .16] : [.5, .28];
        fillL.push(pathF(poly(circlePts(rx * S, ry * S, 14).map(([x, y]) => [c2[0] + ax[0] * x - ax[1] * y, c2[1] + ax[1] * x + ax[0] * y])), col, .95)); continue; }
      const R0 = { cross: .36, square: .45, square4: .42, star4: .42, petal4: .38, bell5: .45, bud: .5, dot: 1.0, sorus: .45 }[p.ftype] ?? .4;
      dot(c2, Math.max(.9, R0 * S), col);
    }
    return `<g class="plant">${fillL.join('')}</g>`;
  }
  for (const { p } of items) {
    if (p.kind === 'face') { // 12/10 苔藓的几何体：不透明的平面，按法向打光（顶亮、侧暗），同色描边盖住接缝
      const out = p.pts.map(q => cam.P(q).slice(0, 2)), l = lit(p.normal);
      const fcol = mix(mix(p.fill, '#1c2a16', 0.5 * (1 - l)), '#f3f7df', 0.14 * l);
      fillL.push(`<path d="${poly(out)}" fill="${fcol}" stroke="${fcol}" stroke-width="${(0.8 * k).toFixed(2)}" stroke-linejoin="round"/>`);
      continue;
    }
    if (p.kind === 'stem') {
      const pts = p.pts.map(q => cam.P(q).slice(0, 2));
      const c = p.color || PAL.stem; const w = (p.w ?? (p.thin ? 0.55 : 1)) * st.stemW;
      if (styleName === 'hatch') { strokeTo(lineL, pts, w, hueJit(c, 0.4, R), st.alpha); if (!p.thin) strokeTo(lineL, pts.map(q => [q[0] + 2.2, q[1]]), w * 0.8, hueJit(c, 0.6, R), 0.7); }
      else strokeTo(lineL, pts, w, styleName === 'riso' ? mix(c, '#1f2d1c', 0.45) : c, p.alpha ?? st.alpha);
      continue;
    }
    if (p.kind === 'leaf') {
      const out = p.outline.map(q => cam.P(q).slice(0, 2));
      const mid = p.mid.map(q => cam.P(q).slice(0, 2));
      const ground = p.ground; const lc = p.color || (ground ? PAL.groundLine : PAL.leafLine);
      const fc = p.fill || PAL.ground;
      if (styleName === 'petal') {
        // 片状：叶面填色，亮度随 n·L；边缘手抖、不描边
        const l = lit(p.normal);
        const base = ground ? (p.fill || '#5f8a4c') : (p.color && p.color !== PAL.leafLine ? p.color : '#7aa35e');
        const fcol = mix(mix(base, '#24361f', 0.28 * (1 - l)), '#e9f2cf', 0.28 * l);
        fillL.push(pathF(poly(wobble(out, st.A, st.lam, ns(), false)), fcol, ground ? 0.86 : 0.8));
        lineL.push(pathF(brush(wobble(mid.slice(0, Math.ceil(mid.length * 0.8)), 0.3, 20, ns(), false), 1.1 * k), mix(fcol, '#1d2b19', 0.35), 0.35));
        continue;
      }
      if (styleName === 'marker' || styleName === 'tonal') {
        const passes = passesOf(p.normal);
        if (ground) {
          const fcol = styleName === 'tonal' ? mix(fc, '#ffffff', 0.35 * lit(p.normal)) : fc;
          fillL.push(pathF(poly(wobble(out, st.A * 0.6, st.lam, ns(), false)), fcol, styleName === 'tonal' ? 0.8 : 0.92));
          strokeTo(lineL, out, st.leafW * 0.7, lc, st.alpha * 0.9, true);
        } else {
          for (let i = 0; i < passes; i++) strokeTo(lineL, out, st.leafW, i ? mix(lc, '#1d2b19', 0.2) : (styleName === 'tonal' ? mix(lc, '#ffffff', 0.25 * lit(p.normal)) : lc), st.alpha, true);
          strokeTo(lineL, mid.slice(0, Math.ceil(mid.length * 0.75)), st.leafW * 0.6, lc, st.alpha * 0.8);
        }
      } else if (styleName === 'riso') {
        const [dx, dy] = st.off;
        fillL.push(pathF(poly(out.map(q => [q[0] + dx, q[1] + dy])), ground ? '#7fae63' : '#9cc77c', ground ? 0.75 : 0.6));
        strokeTo(lineL, out, st.leafW, ground ? '#29462a' : '#2f5a34', 1, true);
        if (!ground) strokeTo(lineL, mid.slice(0, 9), st.leafW * 0.7, '#2f5a34', 1);
      } else if (styleName === 'hatch') {
        // 叶脉方向排线：从主脉 M(t) 画到叶缘 E(t+0.14)
        const n = mid.length; const half = (out.length) / 2;
        const Ls = out.slice(0, half), Rs = out.slice(half).reverse();
        const gap = ground ? 1 : 1;
        for (let i = 1; i < n - 2; i += gap) {
          const j = Math.min(n - 1, i + 2);
          for (const side of [Ls, Rs]) { const col = hueJit(ground ? '#3f6e3c' : '#4c8a4a', 0.7, R); strokeTo(lineL, [mid[i], side[j]], st.leafW * (ground ? 1.2 : 1), col, 0.85, false, 0.3); }
        }
        strokeTo(lineL, mid, st.leafW * 0.9, hueJit(lc, 0.4, R), 0.9);
      }
      continue;
    }
    // ---- 花 ----
    const c2 = cam.P(p.c).slice(0, 2); const n2 = cam.n2(p.n); const f = Math.max(p.ftype === 'square' || p.ftype === 'square4' ? 0.72 : p.ftype === 'petal4' ? 0.66 : 0.42, Math.abs(dot(p.n, cam.view)));
    const sz = p.size * cam.s ? p.size * opt.scale : p.size; const S = p.size * opt.scale;
    const color = p.color; const passes = passesOf(p.n);
    const shade = styleName === 'tonal' ? (i => i ? mix(color, '#2a1f3a', 0.25) : mix(color, '#ffffff', 0.3 * lit(p.n))) : (() => color);
    const rot = p.rot ?? 0;
    const off = styleName === 'riso' ? st.off : [0, 0];
    const fillPlate = (local, col, a) => fillL.push(pathF(poly(place(local, [c2[0] + off[0], c2[1] + off[1]], S, rot, n2, f)), col, a));
    if (styleName === 'petal') {
      const l = lit(p.n); const tone = c => mix(mix(c, '#2a2040', 0.22 * (1 - l)), '#ffffff', 0.25 * l);
      const blob = (local, col, a) => fillL.push(pathF(poly(wobble(place(local, c2, S, rot, n2, f), 0.35, 8, ns(), false)), col, a));
      if (p.ftype === 'cross') { for (let j = 0; j < 4; j++) blob(petal(j * Math.PI / 2, 0.5, 0.2), tone(color), 0.85); }
      else if (p.ftype === 'square' || p.ftype === 'square4') {
        const big = p.ftype === 'square';
        for (let j = 0; j < 4; j++) blob(petal(j * Math.PI / 2 + Math.PI / 4, big ? 0.6 : 0.55, big ? 0.3 : 0.26), tone(big ? color : color), big ? 0.62 : 0.7);
        lineL.push(pathF(poly(circlePts(S * 0.07 + 0.8, S * 0.07 + 0.8, 8, c2[0], c2[1])), mix(color, '#20183a', 0.35), 0.85));
      } else if (p.ftype === 'star4' || p.ftype === 'petal4') {
        const star = p.ftype === 'star4';
        for (let j = 0; j < 4; j++) blob(petal(j * Math.PI / 2 + (R() - 0.5) * 0.25, (star ? 0.6 : 0.5) * (0.85 + R() * 0.3), star ? 0.2 : 0.24), tone(star ? (p.fill ? mix(color, p.fill, 0.35) : color) : color), 0.66);
      } else if (p.ftype === 'bud') { fillL.push(pathF(poly(wobble(place(circlePts(0.5, 0.4, 14), c2, S * 2.2, rot, n2, f), 0.3, 8, ns(), false)), tone(color), 0.85)); }
      else if (p.ftype === 'dot') { fillL.push(pathF(poly(place(circlePts(0.55, 0.55, 10), c2, S * 2.1, 0, n2, 1)), tone(color), 0.85)); }
      else if (p.ftype === 'sheet') { // 12/10：额绣球的装饰花简化为一片 —— 3D 里的一块圆角菱形，按透视投影
        const u = norm(sub(p.u, mul(p.n, dot(p.u, p.n)))), v = cross(p.n, u), cr = Math.cos(rot), sr = Math.sin(rot);
        const loc = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = 1 / Math.pow(Math.pow(Math.abs(c), 1.2) + Math.pow(Math.abs(s), 1.2), 1 / 1.2); return [c * q * 0.62, s * q * 0.5]; }) // 菱形 |x|^1.2 + |y|^1.2 = 1
          .map(([x, y]) => [x * cr - y * sr, x * sr + y * cr]);
        const pts = loc.map(([x, y]) => cam.P(add(p.c, add(mul(u, x * p.size), mul(v, y * p.size)))).slice(0, 2));
        fillL.push(pathF(poly(wobble(pts, 0.3, 8, ns(), false)), tone(color), 0.8));
      } else if (p.ftype === 'hull') { // 12/10：花序的整体体积（球 / 锥）—— 3D 点投影后的凸包，薄薄一层底色
        const h = hull2(p.pts3.map(q => cam.P(q).slice(0, 2)));
        fillL.push(pathF(poly(wobble(h.concat([h[0]]), 0.5, 12, ns(), false)), tone(color), p.alpha ?? 0.5));
      }
      // ---- v5 新增小花形 ----
      else if (p.ftype === 'bell5') { // 杜鹃：5 枚圆瓣 + 深色花心
        for (let j = 0; j < 5; j++) blob(petal(j * Math.PI * 2 / 5 + (R() - 0.5) * 0.2, 0.52, 0.27), tone(color), 0.72);
        if (p.eye) fillL.push(pathF(poly(circlePts(S * 0.09 + 0.6, S * 0.09 + 0.6, 8, c2[0], c2[1])), p.eye, 0.8));
      } else if (p.ftype === 'bead' || p.ftype === 'spike' || p.ftype === 'capsule') { // 沿轴的椭圆：海藻气囊 / 芒的小穗 / 苔的孢蒴
        const q = cam.P(add(p.c, p.axis)); let ax = [q[0] - c2[0], q[1] - c2[1]]; const al = Math.hypot(...ax) || 1; ax = [ax[0] / al, ax[1] / al];
        const [rx, ry, a] = p.ftype === 'bead' ? [0.55, 0.42, 0.86] : p.ftype === 'spike' ? [0.55, 0.14, 0.78] : [0.5, 0.26, 0.88];
        const loc = circlePts(rx * S, ry * S, 16).map(([x, y]) => [c2[0] + ax[0] * x - ax[1] * y, c2[1] + ax[1] * x + ax[0] * y]);
        fillL.push(pathF(poly(wobble(loc, 0.25, 8, ns(), false)), tone(color), p.alpha ?? a));
      } else if (p.ftype === 'sorus') { // 孢子囊群：几粒小圆聚成一团
        for (let j = 0; j < 4; j++) { const a = j * 1.7 + rot; fillL.push(pathF(poly(circlePts(S * 0.32, S * 0.32, 8, c2[0] + Math.cos(a) * S * 0.3, c2[1] + Math.sin(a) * S * 0.3)), tone(color), 0.82)); }
      }
      continue;
    }
    if (p.ftype === 'cross') {
      const arms = [[[-0.5, 0], [0.5, 0]], [[0, -0.5], [0, 0.5]]];
      if (styleName === 'riso') fillPlate(circlePts(0.42, 0.42, 10), '#d58cf0', 0.6);
      for (let i = 0; i < passes; i++) for (const a of arms) {
        const pts = place(a, c2, S, rot + i * 0.3, n2, f);
        if (styleName === 'hatch') { strokeTo(lineL, pts, st.crossW, hueJit(color, 0.6, R), 0.85, false, 0.3); strokeTo(lineL, pts.map(q => [q[0] + 1.2, q[1] + 1]), st.crossW, hueJit(color, 0.6, R), 0.7, false, 0.3); }
        else strokeTo(lineL, pts, styleName === 'riso' ? st.crossW : st.crossW, styleName === 'riso' ? mix(color, '#2a1440', 0.4) : shade(i), st.alpha, false, 0.25);
      }
    } else if (p.ftype === 'square' || p.ftype === 'square4') {
      const sq = roundSquare();
      if (styleName === 'riso') fillPlate(sq, mix(color, '#ffffff', 0.35), 0.7);
      if (styleName === 'hatch') {
        // 四条边分开画，角不相接
        const q = place(sq, c2, S, rot, n2, f); const m = q.length;
        for (let s = 0; s < 4; s++) strokeTo(lineL, q.slice(Math.floor(s * m / 4) + 1, Math.floor((s + 1) * m / 4)), st.florW * 1.2, hueJit(color, 0.6, R), 0.9, false, 0.3);
      } else {
        if (styleName === 'tonal') fillL.push(pathF(poly(place(sq, c2, S, rot, n2, f)), mix(color, '#ffffff', 0.55), 0.35 + 0.3 * lit(p.n)));
        for (let i = 0; i < passes; i++) strokeTo(lineL, place(sq, c2, S * (1 - 0.06 * i), rot + 0.08 * i, n2, f), st.florW * (p.ftype === 'square4' ? 0.9 : 1.15), styleName === 'riso' ? mix(color, '#1c1840', 0.45) : shade(i), st.alpha, true, 0.35);
      }
      lineL.push(pathF(poly(circlePts(S * 0.06 + 0.8, S * 0.06 + 0.8, 8, c2[0], c2[1])), styleName === 'riso' ? mix(color, '#1c1840', 0.45) : mix(color, '#20183a', 0.2), 0.9));
    } else if (p.ftype === 'star4' || p.ftype === 'petal4') {
      const star = p.ftype === 'star4'; const pl = star ? 0.62 : 0.5, pw = star ? 0.13 : 0.2;
      const fillC = p.fill || mix(color, '#ffffff', 0.5);
      for (let j = 0; j < 4; j++) {
        const loc = petal(j * Math.PI / 2 + (R() - 0.5) * 0.25, pl * (0.85 + R() * 0.3), pw);
        if (styleName === 'riso') { fillPlate(loc, star ? '#f3d46a' : '#f4a7c0', 0.7); strokeTo(lineL, place(loc, c2, S, rot, n2, f), st.florW, mix(color, '#3a2a10', 0.5), 1, true, 0.25); }
        else if (styleName === 'hatch') { const a = place([[0.05, 0], [pl, 0]], c2, S, rot + j * Math.PI / 2, n2, f); strokeTo(lineL, a, st.florW * 1.6, hueJit(color, 0.6, R), 0.85, false, 0.3); const b = place([[0.1, pw * 0.8], [pl * 0.8, pw * 0.5]], c2, S, rot + j * Math.PI / 2, n2, f); strokeTo(lineL, b, st.florW, hueJit(color, 0.8, R), 0.7, false, 0.3); }
        else {
          fillL.push(pathF(poly(place(loc, c2, S, rot, n2, f)), styleName === 'tonal' ? mix(fillC, '#ffffff', 0.4 * lit(p.n)) : fillC, styleName === 'tonal' ? 0.5 : 0.5));
          for (let i = 0; i < passes; i++) strokeTo(lineL, place(loc, c2, S * (1 + 0.07 * i), rot + 0.05 * i, n2, f), st.florW, shade(i), st.alpha, true, 0.22);
        }
      }
    } else if (p.ftype === 'bud') {
      const loop = circlePts(0.5, 0.42, 14);
      if (styleName === 'riso') fillPlate(loop, mix(color, '#ffffff', 0.3), 0.7);
      for (let i = 0; i < passes; i++) strokeTo(lineL, place(loop, c2, S * 2.2, rot, n2, f), st.florW * (styleName === 'hatch' ? 1 : 0.95), styleName === 'riso' ? mix(color, '#3a1010', 0.4) : shade(i), st.alpha, true, 0.3);
    } else if (p.ftype === 'dot') {
      const loop = circlePts(0.5, 0.5, 10);
      if (styleName === 'riso') fillPlate(loop, mix(color, '#ffffff', 0.3), 0.75);
      if (styleName === 'hatch') strokeTo(lineL, place([[-0.4, 0.2], [0.4, -0.2]], c2, S * 2.4, R() * 3, n2, 1), st.florW * 1.3, hueJit(color, 0.7, R), 0.85, false, 0.2);
      else lineL.push(pathF(poly(place(loop, c2, S * 2.1, 0, n2, 1)), styleName === 'riso' ? mix(color, '#1c1840', 0.4) : shade(0), styleName === 'tonal' ? 0.75 : 0.85));
    }
  }
  if (styleName === 'petal') return `<g class="plant">${fillL.join('')}</g>`; // 柔化、颗粒留到 Liflora 程序里再加
  return `<g class="fill">${fillL.join('')}</g><g class="line">${lineL.join('')}</g>`;
}

// 地面上的短笔划（手绘稿下方的小草）
function groundScribble(x0, x1, y, R, color = '#8fbf62', k = 1) {
  const out = []; let x = x0;
  const nz = noise1(Math.floor(R() * 1000));
  while (x < x1) {
    const len = 6 + R() * 18; const yy = y + (R() - 0.5) * 4;
    const pts = [[x, yy], [x + len * 0.5, yy - 1 - R() * 2], [x + len, yy + (R() - 0.5) * 2]];
    out.push(`<path d="${brush(wobble(pts, 0.6, 10, R() * 900, false), 2.8 * k)}" fill="${color}" fill-opacity="0.85"/>`);
    x += len + 4 + R() * 22;
  }
  return out.join('');
}

function fitSVG(inner, pad = 8, bg) {
  const nums = [...inner.matchAll(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g)].map(m => [+m[1], +m[2]]);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of nums) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0.toFixed(0)} ${y0.toFixed(0)} ${(x1 - x0).toFixed(0)} ${(y1 - y0).toFixed(0)}" width="${(x1 - x0).toFixed(0)}" height="${(y1 - y0).toFixed(0)}">${bg ? `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${bg}"/>` : ''}${inner}</svg>`, w: x1 - x0, h: y1 - y0 };
}
return { leafPrim, rosette, branch, budHead, head, SPEC, dirFrom, rotAxis, perp, norm, add, sub, mul, dot, cross, noise1, hueJit, fitSVG, plant, render, makeCam, rng, PAL, STYLES, mix, DESAT, groundScribble, brush, wobble, poly, circlePts, D2R, LIGHT, petal, roundSquare, place, hull2 };
});
