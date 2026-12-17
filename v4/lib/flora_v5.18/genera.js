// flora_v5.18（12/17：芒的穗茎加 leafy、未开的穗加 bud 标记 → Liflora 庭院上色时用叶丛色・稻草色；图鉴的画法不变）＝ v5.17 ＋ 这些
// flora_v5.17（12/16：苔的叶片全部一样密、毛茸茸〔fluff・fringe〕；扩散形状・疏密按种不同）＝ v5.16 ＋ 这些
// flora_v5.16（12/16 图鉴批注：竹 4 种的分枝形・叶形・秆粗、竹笋；苔 4 种 = 大圆整体・片状水洼・分散・密集）＝ v5.15 的 genera ＋ 这些。只给图鉴用
// flora_v5.10（12/14：= v5.9 ＋ 叶数 leafK 从 Liflora 传进来：竹 B 的 2 + 叶数、银杏短枝 3 + 叶数、地面元素 R 的 5 + leafK。不传时和 v5.9 完全一样）
// flora_v5.9 / genera.js — 图鉴 v5 与 Liflora 共用：8 个属的 L-system 几何（产出 stem / leaf / face / floret 部件）
// Node：require('./genera.js')；浏览器：先载入 sketch.js，再 <script src="lib/flora_v5.8/genera.js"> → window.Flora5
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./sketch.js')); else root.Flora5 = factory(root.Flora5Sketch); })(typeof self !== 'undefined' ? self : this, function (L) {
'use strict';
const { D2R, add, sub, mul, norm, cross, dot, dirFrom, rotAxis, perp, mix, DESAT, PAL, rng, leafPrim } = L;
const UP = [0, 1, 0], DOWN = [0, -1, 0];
const TAU = Math.PI * 2;

// ---------- 小工具 ----------
// 弯曲的中线：d(t) = norm(d0 + bend·t²)
function arc(p0, d0, len, n, bend = [0, 0, 0]) { const pts = [p0]; let p = p0; for (let i = 1; i <= n; i++) { const t = i / n; const d = norm(add(d0, mul(bend, t * t))); p = add(p, mul(d, len / n)); pts.push(p); } return pts; }
const hside = d => { const s = cross(d, UP); return Math.hypot(...s) < 0.05 ? [1, 0, 0] : norm(s); };
const at = (pts, t) => { const f = Math.max(0, Math.min(1, t)) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i; return add(mul(pts[i], 1 - u), mul(pts[i + 1], u)); };
const dirAt = (pts, t) => { const f = Math.max(0, Math.min(1, t)) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)); return norm(sub(pts[i + 1], pts[i])); };
// 带状叶：中线 + 宽度方向 + 宽度函数
function ribbon(mid, side, wf, o = {}) {
  const n = mid.length - 1, Lp = [], Rp = [];
  mid.forEach((p, i) => { const t = i / n, w = wf(t), s = typeof side === 'function' ? side(t) : side; Lp.push(add(p, mul(s, w))); Rp.push(sub(p, mul(s, w))); });
  const d0 = norm(sub(mid[Math.min(2, n)], mid[0])), s0 = typeof side === 'function' ? side(0) : side;
  let nr = norm(cross(d0, s0)); if (nr[1] < 0) nr = mul(nr, -1);
  return { kind: 'leaf', mid, outline: Lp.concat(Rp.reverse()), normal: nr, ground: !!o.ground, color: o.color, fill: o.fill };
}
const leafFill = c => mix(c, '#b6cf8a', 0.3);
// 状态着色：休眠 fade → 叶混休眠色、花饱和度减半；存储 dried → 花变干枯色
function tints(o) {
  const f = o.fade || 0;
  return {
    lf: c => o.leafColor ? o.leafColor : (f ? mix(c, PAL.dormant, f) : c),
    fl: c => o.dried ? mix(c, PAL.dried, 0.8) : (f ? DESAT(mix(c, PAL.dormant, 0.2 * f)) : c),
  };
}
const growth = (o, Lfull) => Lfull * (1 - Math.exp(-(o.a ?? 3) / 1.6)) * (o.hScale ?? 1);
const leanDir = (o, R) => { const lean = o.lean ?? (R() - 0.5) * 8 * D2R, az = o.leanAz ?? R() * TAU; return dirFrom(UP, az, Math.abs(lean), [1, 0, 0]); };
const f1 = x => (+x.toFixed(2)).toString();

// =====================================================================
// 05 绣球 Hydrangea（沿用 liflora_sketch：branch / rosette，12/10 版）
// =====================================================================
const HY_PAL = { jucan: PAL.jucan, paidui: PAL.paidui, zuofan: PAL.zuofan, hongbei: PAL.hongbei };
const Hydrangea = {
  key: 'Hydrangea', act: 'food', num: '05', actName: '饮食・分享', zh: '绣球属', latin: 'Hydrangea',
  order: ['jucan', 'paidui', 'zuofan', 'hongbei'],
  sp: {
    jucan: { name: 'Hydrangea macrophylla f. normalis', zh: '额绣球', item: '聚餐', photo: 'Hydrangea macrophylla' },
    paidui: { name: "Hydrangea arborescens 'Annabelle'", zh: 'アナベル', item: '派对', photo: 'Hydrangea arborescens' },
    zuofan: { name: 'Hydrangea paniculata', zh: '圆锥绣球', item: '做饭', photo: 'Hydrangea paniculata' },
    hongbei: { name: 'Hydrangea serrata', zh: '山绣球', item: '烘焙', photo: 'Hydrangea serrata' },
  },
  shoot(base, sp, R, o) {
    const op = { ...o, leafColor: o.leafColor || PAL.leafLine };
    if (o.fade) { op.leafColor = mix(PAL.leafLine, PAL.dormant, o.fade); op.colors = Object.fromEntries(Object.entries(HY_PAL[sp]).map(([k, v]) => [k, DESAT(v)])); }
    if (o.dried) op.colors = { ks: PAL.dried, fill: '#d9c19a', kf: PAL.dried, bud: PAL.dried };
    return L.branch(base, sp, R, op);
  },
  ground: (pos, R, o) => L.rosette(pos, R, o),
  single: () => ({ a: 3 }),
  // 地面叶有疏有密（12/10 手绘）：左边一团密的叶丛，其他地方稀疏
  main: { c: 26, phi0: 100, idx: { 6: 'jucan', 9: 'zuofan', 12: 'paidui', 15: 'hongbei' }, cluster: { at: [-98, 10], n: 10, rad: 30 }, skip: b => Math.hypot(b[0] + 98, b[2] - 10) < 55 ? 0.1 : 0.55 },
  noCurve: true,
  seed: 'hydrangea', seedCol: ['#9488cf', '#6f63a8'],
  axisS: 1.25, axis2: true,
  stages: ['芽 i = 1：一对子叶 → 积累中 i = 3–10：叶对 n = ⌈5g − 0.15⌉ 从 1 加到 4，新项目 → 新的 S<sub>j</sub>', '兴趣扩展 i = 14–16：p = 2，前两种开花 → enjoying i = 24：4 种全开，p = 4，r × 1.24', '不开花：大小不变、只长叶 → 休眠：大小不变，叶混休眠色、花褪色 → 存储：干花 → 种子'],
  desc: '茎是细线、叶是平涂的叶形、小花是圆点。许多小花聚成一团，像围着餐桌的人；识别出一个新的具体项目，就多长出一根不同种的花枝，花枝分散在地面叶丛之间。',
  rows: () => [
    ['R 叶丛', 'R → F(1.2) [ &(72–84°){L} ]<sup>5+leafK</sup> [ &(50°){L} ]<sup>3</sup>；20% 不长，size = 0.55 + 0.75u²'],
    ['S<sub>j</sub> 花枝', 'S<sub>j</sub> → ( I(ℓ/n) [&(54°){L}] [/(180°)&(54°){L}] /(90°) )<sup>n</sup> I<sub>j</sub>；n = ⌈5g − 0.15⌉，g = 1 − e^(−a/1.6)；叶长 (31(1 − 0.1k) + 7)(0.55 + 0.45g)'],
    ['聚餐 额绣球', '中心小半球 + 外圈「一片一片」：I → [ /(137.5°·n) &(58°·√(n/N)) f(0.55r) Kf ]<sub>n</sub> [ /(360°·k/n<sub>s</sub>) &(84°) f(0.9r) P ]<sub>k</sub>；P = 1 片菱形装饰花；N = 22 + 5p，n<sub>s</sub> = 3 + p，r = 14'],
    ['派对 アナベル', '两层：内层小球 Q(0.68r) 上密排 N = 34 + 8p 朵；外层 [ /(137.5°·m + 68.75°) &(θ<sub>m</sub>) f(1.04r) Ks ]<sub>m</sub> 稀疏 M = 7 + p 朵；cos θ = 1 − 1.7k/K，r = 15'],
    ['做饭 圆锥绣球', '下球上锥：球面上开 N<sub>s</sub> = 26 + 5p 朵，锥面上全是花蕾，一圈 ⌈9(1 − t)⌉ 个；球和锥只决定小花排在哪里，本身不画；r<sub>s</sub> = 0.64r，r = 14'],
    ['烘焙 山绣球', 'I → [ /(120°·k) &(32°) A(0) ]³ [ &(70°) F(0.8r) Ks ]<sup>3+p</sup>；A(d) → I(0.3r·0.72<sup>d</sup>) [ &(±34°) A(d+1) ]，A(4) → Kf；r = 15'],
  ],
  tradeoff: [['形态要点', '花头 r = 14–15，约为花枝高（124–168）的 1/10，头轻脚稳。4 个种只靠花头的几何形区分：平顶 + 一圈片、两层球、球 + 锥、松散的小伞。'], ['要注意', '额绣球外圈只留 3 + p 片，片与片之间留空；アナベル外层要稀，才看得出里面那层实心球；圆锥绣球的锥不要比球粗。']],
  common: ['ω : G(0)　G(i) → +(137.5°) [ f(c√i) X(i) ] G(i+1)', 'X ∈ { R, S<sub>j</sub> }　R → F [ &(74°){L} ]^(5+leafK)', 'S<sub>j</sub> → ( I(ℓ/n) [&(54°){L}] [/(180°)&(54°){L}] /(90°) )<sup>n</sup> I<sub>j</sub>，n = ⌈5g − 0.15⌉', 'ℓ = L<sub>j</sub>·g，g = 1 − e^(−a/1.6)　r = r<sub>j</sub>(1 + 0.08(p − 1))'],
  spLines: {
    jucan: ['I → [ /(137.5°·n) &(58°·√(n/N)) f(0.55r) Kf ]<sub>n</sub>', '[ /(360°·k/n<sub>s</sub>) &(84°) f(0.9r) P ]<sub>k</sub>　P = 1 片菱形', 'N = 22 + 5p，n<sub>s</sub> = 3 + p，r = 14'],
    paidui: ['I → f(0.6r) { Q(0.68r) [ Ks ]<sub>N</sub> }', '[ /(137.5°·m + 68.75°) &(θ<sub>m</sub>) f(1.04r) Ks ]<sub>m</sub>', 'cos θ = 1 − 1.7k/K，N = 34 + 8p，M = 7 + p'],
    zuofan: ['I → f(0.85r<sub>s</sub>) { Q(r<sub>s</sub>) [ Kf ]<sub>N<sub>s</sub></sub> } f(0.72r<sub>s</sub>) { C(0.52r<sub>s</sub>, 2r<sub>s</sub>) [ Kb ] }', 'r<sub>s</sub> = 0.64r，N<sub>s</sub> = 26 + 5p；锥上一圈 ⌈9(1 − t)⌉ 个花蕾'],
    hongbei: ['I → [ /(120°·k) &(32°) A(0) ]³ [ &(70°) F(0.8r) Ks ]^(3+p)', 'A(d) → I(0.3r·0.72<sup>d</sup>) [ /(90°) &(±θ) A(d+1) ]，A(4) → Kf'],
  },
};

// =====================================================================
// 01 高山杜鹃 Rhododendron（挑战自我・山上运动）：矮而稳的灌木，枝端一轮叶＋花团
// =====================================================================
const RH = {
  base: { L: 72, r: 13, ang: 34, ks: '#f2d4dc', ks2: '#fbeef1', eye: '#d98aa0', leaf: '#4d6b3c' },
  people: { L: 80, r: 14, ang: 40, ks: '#f07c3a', ks2: '#f59a50', eye: '#c4502a', leaf: '#6f8f45' },
  time: { L: 66, r: 15, ang: 28, ks: '#e8669a', ks2: '#f08ab3', eye: '#b8406e', leaf: '#3f5f36' },
  scene: { L: 52, r: 12, ang: 46, ks: '#ecd77a', ks2: '#f6eeb0', eye: '#c9a83a', leaf: '#5a7a3e' },
};
const RH_WOOD = '#6a5f45';
function rhWhorl(prims, P, H, n, len, wid, color, R) {
  const az0 = R() * TAU;
  for (let i = 0; i < n; i++) prims.push(leafPrim(P, H, az0 + (i * 360 / n + R() * 20) * D2R, (66 + R() * 16) * D2R, len * (0.85 + 0.3 * R()), wid, [1, 0, 0], { droop: 22 * D2R, color }));
}
const Rhododendron = {
  key: 'Rhododendron', act: 'hike', num: '01', actName: '挑战自我（山上运动）', zh: '杜鹃花属', latin: 'Rhododendron',
  order: ['base', 'people', 'time', 'scene'],
  sp: {
    base: { name: 'Rhododendron brachycarpum', zh: '短果杜鹃', item: '登山', photo: 'Rhododendron brachycarpum' },
    people: { name: 'Rhododendron japonicum', zh: '日本杜鹃', item: '徒步', photo: 'Rhododendron japonicum' },
    time: { name: 'Rhododendron degronianum', zh: '东杜鹃', item: '攀岩', photo: 'Rhododendron degronianum' },
    scene: { name: 'Rhododendron aureum', zh: '牛皮杜鹃', item: '滑雪', photo: 'Rhododendron aureum' },
  },
  shoot(base, sp, R, o) {
    const S = RH[sp], T = tints(o), p = o.p ?? 3, bloom = o.bloom ?? 'open';
    const ell = growth(o, S.L), r = S.r * (1 + 0.08 * (p - 1)), g = Math.min(1, ell / S.L);
    const H = leanDir(o, R), wood = T.lf(RH_WOOD), lc = T.lf(leafFill(S.leaf));
    const prims = [], trunk = arc(base, H, 0.45 * ell, 6, mul(hside(H), 0.08));
    prims.push({ kind: 'stem', pts: trunk, color: wood, w: 1.35 });
    const top = trunk[trunk.length - 1];
    rhWhorl(prims, top, H, 5, 14 * (0.6 + 0.4 * g), 3.4, lc, R);
    const m = 2 + Math.floor(p / 2), az0 = R() * TAU; let best = null;
    for (let k = 0; k < m; k++) {
      const d = dirFrom(H, az0 + 137.5 * k * D2R, S.ang * D2R * (0.8 + 0.4 * R()), [1, 0, 0]);
      const pts = arc(top, d, 0.55 * ell * (1 - 0.12 * k), 6, mul(UP, 0.6));
      prims.push({ kind: 'stem', pts, color: wood, w: 0.95 });
      const tip = pts[pts.length - 1], Ht = dirAt(pts, 1);
      rhWhorl(prims, tip, Ht, 6, 17 * (0.6 + 0.4 * g), 3.8, lc, R);
      if ((bloom === 'open' || bloom === 'dried') && (o.nFruit == null || k < o.nFruit)) { // v5.12：★ 一个 = 花序一个
        const N = 7 + 2 * p;
        for (let n = 0; n < N; n++) {
          const dd = dirFrom(Ht, 137.5 * n * D2R, 62 * D2R * Math.sqrt(n / N), [1, 0, 0]);
          prims.push({ kind: 'floret', ftype: 'bell5', c: add(add(tip, mul(Ht, 0.35 * r)), mul(dd, 0.55 * r)), n: norm(add(dd, Ht)), size: 0.55 * r, color: T.fl(mix(S.ks, S.ks2, R() * 0.6)), eye: T.fl(S.eye), rot: R() * TAU });
        }
      } else if (bloom === 'bud') {
        for (let n = 0; n < 3; n++) prims.push({ kind: 'floret', ftype: 'bud', c: add(tip, mul(Ht, 1.6 + 1.6 * n)), n: Ht, size: 1.9 - 0.4 * n, color: T.lf('#8d9a52') });
      }
      const ht = add(tip, mul(Ht, bloom === 'open' || bloom === 'dried' ? 1.1 * r : 6));
      if (!best || ht[1] > best[1]) best = ht;
    }
    return { prims, anchor: { top, headTop: best, sp } };
  },
  ground(pos, R, o) { // R → F(1) [ /(360°·i/k) &(70–84°){L} ]^k
    const sz = o.size ?? 1, k = 5 + Math.floor(R() * 3), az0 = R() * TAU, prims = [];
    for (let i = 0; i < k; i++) prims.push(leafPrim(pos, UP, az0 + i * TAU / k + (R() - 0.5) * 0.4, (70 + R() * 14) * D2R, (12 + R() * 5) * sz, (4.5 + R()) * sz, [1, 0, 0], { ground: true, droop: 8 * D2R, fill: o.fill || '#4f7a45' }));
    return prims;
  },
  single: () => ({ a: 3 }),
  main: { c: 22, phi0: 100, idx: { 6: 'base', 9: 'people', 12: 'time', 15: 'scene' } },
  seed: 'Rhododendron', seedCol: ['#e8669a', '#a84070'],
  axisS: 1.6,
  desc: '在风大的高山上长得矮而稳：一根短干分成几根向上弯的枝，每个枝端一轮革质叶，叶上托一团漏斗形的花。人越多，分出的枝越多，花团也越多。',
  rows: () => [
    ['R 叶丛', 'R → F(1) [ /(360°·i/k) &(70–84°){L} ]<sup>k</sup>，k = 5–7；叶长 (12–17)·size，宽 (4.5–5.5)·size'],
    ['S<sub>j</sub> 灌木', `S<sub>j</sub> → F(0.45ℓ) W<sub>5</sub> [ /(137.5°·k) &(α<sub>j</sub>) B(k) ]<sub>k</sub>，k &lt; 2 + ⌊p/2⌋`],
    ['B 枝', 'B(k) → F(0.55ℓ(1 − 0.12k))<sup>↑0.6</sup> W<sub>6</sub> I<sub>j</sub>；W<sub>n</sub> → [ /(360°·i/n) &(66–82°){L} ]<sup>n</sup>，叶长 17，宽 3.8'],
    ...['base', 'people', 'time', 'scene'].map(k => [`${Rhododendron.sp[k].item} ${Rhododendron.sp[k].zh}`, `I → [ /(137.5°·n) &(62°·√(n/N)) f(0.55r) K<sub>5</sub> ]<sub>n</sub>，N = 7 + 2p；L = ${RH[k].L}，r = ${RH[k].r}，α = ${RH[k].ang}°，K<sub>5</sub> ${RH[k].ks}`]),
  ],
  tradeoff: [['形态要点', '整株矮（L = 52–80，绣球的一半），宽度靠分枝数 m = 2 + ⌊p/2⌋ 撑开；花是 5 枚圆瓣＋深色花心。'], ['要注意', '短果杜鹃是白粉色，透明底上偏淡；手绘时可加一圈浅描边。']],
  common: ['ω : G(0)　G(i) → +(137.5°) [ f(c√i) X(i) ] G(i+1)', 'X ∈ { R, S<sub>j</sub> }　R → F [ /(360°·i/k) &(77°){L} ]<sup>k</sup>', 'S<sub>j</sub> → F(0.45ℓ) W [ /(137.5°·k) &(α<sub>j</sub>) F(0.55ℓ) W I<sub>j</sub> ]<sub>k</sub>', 'ℓ = L<sub>j</sub>(1 − e^(−a/1.6))　r = r<sub>j</sub>(1 + 0.08(p − 1))'],
  spLines: Object.fromEntries(['base', 'people', 'time', 'scene'].map(k => [k, ['I → [ /(137.5°·n) &(62°·√(n/N)) f(0.55r) K<sub>5</sub> ]<sub>n</sub>', `N = 7 + 2p，L = ${RH[k].L}，r = ${RH[k].r}，α = ${RH[k].ang}°`]])),
};

// =====================================================================
// 01 越橘 Vaccinium（挑战自我・山上运动）：12/11 用户要回到 v2 图鉴的「高山灌木」（ABOP 图 1.25），对应真实的高山矮灌木越橘属
// ω：A　A → [&FL!A] ///// ' [&FL!A] /////// ' [&FL!A]　F → S ///// F　S → F L　L → [ ''' ∧∧ { −f+f+f− | −f+f+f } ]；δ = 22.5°，n = 3–5
// =====================================================================
const VC = { // d：分枝角 δ；L：株高；leaf：叶长；creep：压扁（匍匐）；berry：浆果色
  base: { d: 22.5, L: 56, leaf: 3.0, creep: 0, berry: '#c8283c', leaf1: '#3f6a34', leaf2: '#5a8a40' },    // 登山 越橘（コケモモ）
  people: { d: 26, L: 64, leaf: 3.4, creep: 0, berry: '#3a3f7a', leaf1: '#5f8a6a', leaf2: '#7fa58a' },    // 徒步 笃斯越橘（クロマメノキ）
  time: { d: 30, L: 40, leaf: 4.2, creep: .15, berry: '#d23a2a', leaf1: '#4a7a34', leaf2: '#6a9a40' },     // 攀岩 イワツツジ（岩上，矮而宽）
  scene: { d: 18, L: 26, leaf: 2.2, creep: .55, berry: '#c0303a', leaf1: '#3f6a3a', leaf2: '#5f8a4a' },   // 滑雪 红莓苔子（ツルコケモモ，雪原湿地上匍匐）
};
const VC_WOOD = '#7a5a3a';
function vacDerive(n, R) { // ABOP 图 1.25（v2 的写法：每个分枝 25% 不长，株和株不一样）
  let str = 'A';
  for (let g = 0; g < n; g++) { let o = ''; for (const c of str) { if (c === 'A') o += ['[&FL!A]', '/////\'', '[&FL!A]', '///////\'', '[&FL!A]'].map(x => x[0] === '[' && g > 0 && R() < .25 ? '' : x).join(''); else if (c === 'F') o += 'S/////F'; else if (c === 'S') o += 'FL'; else if (c === 'L') o += "['''^^{-f+f+f-|-f+f+f}]"; else o += c; } str = o; } // 第一次分叉三根都长（g = 0 不丢枝）
  return str;
}
function vacShoot(base, sp, R, o) {
  const S = VC[sp], T = tints(o), p = o.p ?? 3, bloom = o.bloom ?? 'open', g = 1 - Math.exp(-(o.a ?? 3) / 1.6), n = Math.max(2, 3 + Math.round(2 * g) - (o.lod || 0)), str = vacDerive(n, R); // o.lod：Liflora 里少推一代
  let st = { p: [0, 0, 0], H: [0, 1, 0], L: [-1, 0, 0], U: [0, 0, 1], w: 1, ci: 0 }; const stack = [], segs = [], leaves = [], apex = []; let poly = null;
  const rot = (ax, deg, a, b) => { const an = deg * D2R; st[a] = rotAxis(st[a], st[ax], an); st[b] = rotAxis(st[b], st[ax], an); };
  for (const c of str) {
    if (c === 'F') { const q = add(st.p, st.H); segs.push([st.p, q, st.w]); st.p = q; }
    else if (c === 'f') { st.p = add(st.p, mul(st.H, S.leaf * .8)); if (poly) poly.push(st.p); }
    else if (c === '+') rot('U', S.d, 'H', 'L'); else if (c === '-') rot('U', -S.d, 'H', 'L');
    else if (c === '&') rot('L', S.d, 'H', 'U'); else if (c === '^') rot('L', -S.d, 'H', 'U');
    else if (c === '/') rot('H', S.d, 'L', 'U'); else if (c === '|') rot('U', 180, 'H', 'L');
    else if (c === '!') st.w *= .72; else if (c === "'") st.ci++;
    else if (c === '[') stack.push({ ...st }); else if (c === ']') st = stack.pop();
    else if (c === '{') poly = [st.p]; else if (c === '}') { if (poly && poly.length > 2) leaves.push({ pts: poly, n: st.U, ci: st.ci }); poly = null; }
    else if (c === 'A') apex.push(st.p);
  }
  // 整株缩放到株高 ℓ = L·g（叶的大小不跟着缩，保持 v2 里叶片清楚的比例）；匍匐的种压扁高度
  let top = 1e-6; segs.forEach(([, b]) => { if (b[1] > top) top = b[1]; });
  const k = S.L * g * (o.hScale ?? 1) / top, sq = 1 - S.creep, P = q => add(base, [q[0] * k, q[1] * k * sq, q[2] * k]);
  const prims = [], wood = T.lf(VC_WOOD);
  // 首尾相接的节连成一条折线（一根枝画一笔，Liflora 里画得快）
  let cur = null;
  segs.forEach(([a, b, w]) => { if (cur && cur.end === a && cur.w === w) { cur.pts.push(P(b)); cur.end = b; } else { cur = { pts: [P(a), P(b)], end: b, w }; prims.push({ kind: 'stem', pts: cur.pts, color: wood, w: Math.max(.3, .9 * w) }); } });
  leaves.forEach(L => { const c0 = L.pts[0], pts = L.pts.map(q => add(P(c0), mul(sub(q, c0), Math.min(1, k * 1.6)))); prims.push({ kind: 'leaf', mid: [pts[0], pts[Math.floor(pts.length / 2)]], outline: pts, normal: L.n[1] < 0 ? mul(L.n, -1) : L.n, color: T.lf(L.ci % 2 ? S.leaf2 : S.leaf1) }); });
  if (bloom !== 'none') { // 浆果（高光）：顶端 A 上结果，个数 3 + 2p
    const m = Math.min(apex.length, bloom === 'bud' || o.nFruit == null ? 3 + 2 * p : o.nFruit); // v5.12：★ 一个 = 浆果一个
    for (let j = 0; j < m; j++) { const q = P(apex[Math.floor(j * apex.length / m)]); prims.push({ kind: 'floret', ftype: 'dot', c: add(q, [0, -.8, 0]), n: UP, size: bloom === 'bud' ? .9 : 1.5, color: bloom === 'bud' ? T.lf('#a8b860') : T.fl(S.berry) }); }
  }
  let ht = base; prims.forEach(q => (q.pts || q.outline || [q.c]).forEach(v => { if (v && v[1] > ht[1]) ht = v; }));
  return { prims, anchor: { top: ht, headTop: add(ht, [0, 3, 0]), sp } };
}
const Vaccinium = {
  key: 'Vaccinium', act: 'hike', num: '01', actName: '挑战自我（山上运动）', zh: '越橘属', latin: 'Vaccinium',
  order: ['base', 'people', 'time', 'scene'],
  sp: {
    base: { name: 'Vaccinium vitis-idaea', zh: '越橘', item: '登山', photo: 'Vaccinium vitis-idaea' },
    people: { name: 'Vaccinium uliginosum', zh: '笃斯越橘', item: '徒步', photo: 'Vaccinium uliginosum' },
    time: { name: 'Vaccinium praestans', zh: '—', item: '攀岩', photo: 'Vaccinium praestans' },
    scene: { name: 'Vaccinium oxycoccos', zh: '红莓苔子', item: '滑雪', photo: 'Vaccinium oxycoccos' },
  },
  shoot: vacShoot,
  ground(pos, R, o) { return vacShoot(pos, 'base', R, { a: .3, p: 1, bloom: 'none', hScale: .45 * (o.size ?? 1), fade: o.fill ? .3 : 0, lod: o.lod }).prims; }, // 地面元素 R = 一株 3 代的小苗
  single: () => ({ a: 4 }),
  main: { c: 22, phi0: 100, idx: { 6: 'base', 9: 'people', 12: 'time', 15: 'scene' }, a: { base: 4, people: 4, time: 4, scene: 4 } },
  seed: 'Rhododendron', seedCol: ['#c8283c', '#7a1f28'],
  axisS: 1.6,
  desc: '高山上贴着地面长的小灌木。v2 图鉴的「高山灌木」（ABOP 图 1.25）：每个顶端分成三叉，每节长一片小叶；记录越多分叉的代数越多。高光时枝端结出浆果，4 个种的果色和长法不同（红莓苔子贴地匍匐）。',
  rows: () => [
    ['R 小苗', 'R → 一株 3 代的小越橘（高 0.45·size·ℓ）'],
    ['S<sub>j</sub> 灌木', 'ABOP 图 1.25：ω：A　A → [&FL!A] ///// ′ [&FL!A] /////// ′ [&FL!A]　F → S ///// F　S → F L'],
    ['L 叶', 'L → [ ′′′ ∧∧ { −f+f+f− | −f+f+f } ]：一片菱形小叶'],
    ['代数', 'n = 3 + round(2g)，g = 1 − e^(−a/1.6)；株高 ℓ = L<sub>j</sub>·g；25% 的分枝不长（株株不同）'],
    ...['base', 'people', 'time', 'scene'].map(k => [`${Vaccinium.sp[k].item} ${Vaccinium.sp[k].zh === '—' ? 'V. praestans' : Vaccinium.sp[k].zh}`, `δ = ${VC[k].d}°，L = ${VC[k].L}，叶 ${VC[k].leaf}${VC[k].creep ? `，匍匐（高 × ${(1 - VC[k].creep).toFixed(2)}）` : ''}`]),
    ['浆果（高光）', '顶端 A 结果，个数 3 + 2p'],
  ],
  tradeoff: [['形态要点', '4 个种靠分枝角 δ、株高和是否匍匐区分；果色：越橘・岩上的种是红，笃斯越橘是蓝黑。'], ['要注意', 'v2 图鉴的画法：枝是细线、叶是平涂的小菱形，浆果是小圆点。']],
  common: ['ω : G(0)　G(i) → +(137.5°) [ f(c√i) X(i) ] G(i+1)', 'X ∈ { R, S<sub>j</sub> }　R → 小苗（3 代）', 'S<sub>j</sub> → ABOP 图 1.25 灌木，n = 3 + round(2g)', 'ℓ = L<sub>j</sub>(1 − e^(−a/1.6))'],
  spLines: Object.fromEntries(['base', 'people', 'time', 'scene'].map(k => [k, ['A → [&FL!A]/////′[&FL!A]///////′[&FL!A]', `δ = ${VC[k].d}°，L = ${VC[k].L}，叶 ${VC[k].leaf}${VC[k].creep ? '，匍匐' : ''}`]])),
};

// =====================================================================
// 01 冷杉 Abies（挑战自我・山上运动）：12/11 用户把杜鹃换成冷杉，形态照「植物与种子图鉴 v2」（Liflora v2.0 的「針葉樹」）
// ω：A　A → F F [+B] [−B] A（主干每代长两节、分出一对侧枝）　B → F B（侧枝每代多长一节 → 越下面越长 → 塔形）；δ ≈ 58°，n = 9；针叶 = 每节两侧一根短刺
// =====================================================================
const AB = { // δ：侧枝离主干的角度；b：侧枝长短；needle：针叶长；cone：球果色
  base: { L: 150, d: 58, bl: 1.0, droop: 0, needle: 3.0, cone: '#5b4a8a', leaf: '#2f5a43' },    // 登山 シラビソ
  people: { L: 140, d: 62, bl: 1.15, droop: .05, needle: 3.4, cone: '#6b5b9a', leaf: '#355f3f' }, // 徒步 ウラジロモミ
  time: { L: 175, d: 55, bl: 1.05, droop: .03, needle: 3.6, cone: '#7c8f4a', leaf: '#3c6a3a' },  // 攀岩 モミ（最高）
  scene: { L: 135, d: 72, bl: 0.8, droop: -.1, needle: 2.6, cone: '#3e3570', leaf: '#244c3a' },  // 滑雪 オオシラビソ（枝短而平、密：树冰的形）
};
const AB_WOOD = '#6b5a48';
function abiesShoot(base, sp, R, o) {
  const S = AB[sp], T = tints(o), p = o.p ?? 3, bloom = o.bloom ?? 'open', prims = [];
  const g = 1 - Math.exp(-(o.a ?? 3) / 1.6), n = Math.max(2, Math.round(9 * g)), Ht = S.L * g * (o.hScale ?? 1), seg = Ht / (2 * n + 1);
  const dirT = norm(add(UP, [(R() - .5) * .04, 0, (R() - .5) * .04])), top = add(base, mul(dirT, Ht)), wood = T.lf(AB_WOOD), ndl = T.lf(S.leaf);
  prims.push({ kind: 'stem', pts: [base, add(base, mul(dirT, Ht * .5)), top], color: wood, w: 1.2 });
  const tick = (q, d, len) => { const sd = hside(d); for (const sg of [-1, 1]) prims.push({ kind: 'stem', pts: [q, add(q, mul(norm(add(mul(d, .5), mul(sd, sg * .866))), len))], color: ndl, w: .35, thin: true }); };
  const nw = 2 + Math.floor((p - 1) / 2), az0 = R() * TAU; // 一节的侧枝数：一对；人多时 3、4 根
  let headTop = add(top, mul(UP, 4));
  for (let i = 0; i < n; i++) {
    const P = add(base, mul(dirT, seg * (2 * i + 2))), m = n - i, len = m * seg * S.bl * (.92 + .16 * R());
    tick(P, dirT, S.needle * .45);
    for (let q = 0; q < nw; q++) {
      const az = az0 + i * 40 * D2R + q * TAU / nw + (R() - .5) * .2; // 每节只转 40°：大部分侧枝在正面看得见（v2 图鉴是左右对称的一对）
      const d = dirFrom(UP, az, (S.d + (R() - .5) * 8) * D2R, [1, 0, 0]), pts = arc(P, d, len, Math.max(1, m), mul(UP, -S.droop - .08 * (1 - i / n)));
      prims.push({ kind: 'stem', pts, color: wood, w: .7 });
      for (let j = 1; j <= m; j++) tick(pts[j], dirAt(pts, j / m), S.needle * (1 - .25 * j / (m + 1)));
      if (bloom !== 'none' && i >= n * .55) { // 球果：上部的侧枝，在枝长 0.75 处直立
        const c = add(at(pts, .75), mul(UP, bloom === 'bud' ? 1.5 : 2.4));
        prims.push({ kind: 'floret', ftype: 'capsule', c, axis: mul(UP, bloom === 'bud' ? 1.8 : 3.2), n: UP, size: bloom === 'bud' ? 2.2 : 3.4, color: bloom === 'bud' ? T.lf('#8d9a52') : T.fl(S.cone), rot: 0 });
      }
    }
  }
  tick(top, dirT, S.needle * .45);
  return { prims, anchor: { top, headTop, sp } };
}
const Abies = {
  key: 'Abies', act: 'hike', num: '01', actName: '挑战自我（山上运动）', zh: '冷杉属', latin: 'Abies',
  order: ['base', 'people', 'time', 'scene'],
  sp: {
    base: { name: 'Abies veitchii', zh: '白叶冷杉', item: '登山', photo: 'Abies veitchii' },
    people: { name: 'Abies homolepis', zh: '日光冷杉', item: '徒步', photo: 'Abies homolepis' },
    time: { name: 'Abies firma', zh: '日本冷杉', item: '攀岩', photo: 'Abies firma' },
    scene: { name: 'Abies mariesii', zh: '大白叶冷杉', item: '滑雪', photo: 'Abies mariesii' },
  },
  shoot: abiesShoot,
  ground(pos, R, o) { // 地面元素 R = 冷杉的幼苗：短茎 + 一圈 5–6 根向上张开的针叶（贴地、不长成小树）
    const sz = o.size ?? 1, prims = [], top = add(pos, [0, 2.2 * sz, 0]), k = 5 + Math.floor(R() * 2), a0 = R() * TAU, col = o.fill ? mix(AB.base.leaf, PAL.dormant, .3) : AB.base.leaf;
    prims.push({ kind: 'stem', pts: [pos, top], color: AB_WOOD, w: .5 });
    for (let i = 0; i < k; i++) { const d = dirFrom(UP, a0 + i * TAU / k, 62 * D2R, [1, 0, 0]); prims.push({ kind: 'stem', pts: [top, add(top, mul(d, 4.2 * sz))], color: col, w: .35, thin: true }); }
    return prims;
  },
  single: () => ({ a: 5 }),
  main: { c: 30, phi0: 100, idx: { 6: 'base', 9: 'people', 12: 'time', 15: 'scene' }, a: { base: 5, people: 5, time: 5, scene: 5 } },
  ax2Spread: 1.3, ax2PeakA: 5, ax2Others: [5, 5, 4.6],
  seed: 'Abies', seedCol: ['#5b4a8a', '#3e3570'],
  axisS: 1.15,
  desc: '登山路上穿过的亚高山针叶林。一根主干笔直向上，每长两节就分出一对侧枝；侧枝每次也多长一节，所以越下面越长，长成塔形。人越多，一节分出的侧枝越多；高光时上部的侧枝上立起球果。',
  rows: () => [
    ['R 幼苗', 'R → F(2.2) [ /(360°·i/k) &(62°) F(4.2) ]<sup>k</sup>，k = 5–6：一圈张开的针叶（冷杉的幼苗）'],
    ['S<sub>j</sub> 冷杉', 'ω：A　A → F F [ /(φ<sub>i</sub>) &(δ<sub>j</sub>) B ]<sup>n<sub>w</sub></sup> A；n = ⌈9g⌉，g = 1 − e^(−a/1.6)；n<sub>w</sub> = 2 + ⌊(p − 1)/2⌋（人多枝多）'],
    ['B 侧枝', 'B → F B：每代多一节 → 第 i 代的枝长 (n − i)·F·b<sub>j</sub>，下长上短 = 塔形；φ 每节转 40°'],
    ['针叶', '每节两侧各 1 根短刺 [ ±(60°) F(ℓ<sub>n</sub>) ]（v2 图鉴的画法）'],
    ...['base', 'people', 'time', 'scene'].map(k => [`${Abies.sp[k].item} ${Abies.sp[k].zh}`, `δ = ${AB[k].d}°，L = ${AB[k].L}，b = ${AB[k].bl}，针叶 ${AB[k].needle}`]),
    ['球果（高光）', '上部 45% 的侧枝，在枝长 0.75 处立起一个球果 K<sub>c</sub>（直立的椭圆）'],
  ],
  tradeoff: [['形态要点', '4 个种只靠侧枝的角度 δ 和长短 b 区分：大白叶冷杉枝短而平（δ = 72°，b = 0.8，树冰的形），日本冷杉最高、枝斜向上。'], ['要注意', 'v2 图鉴的画法：主干、侧枝、针叶都是细线，只有球果是色块。']],
  common: ['ω : G(0)　G(i) → +(137.5°) [ f(c√i) X(i) ] G(i+1)', 'X ∈ { R, S<sub>j</sub> }　R → 幼苗（一圈张开的针叶）', 'S<sub>j</sub> → A：A → F F [ &(δ<sub>j</sub>) B ]<sup>n<sub>w</sub></sup> A，B → F B', 'ℓ = L<sub>j</sub>(1 − e^(−a/1.6))　n = ⌈9g⌉　n<sub>w</sub> = 2 + ⌊(p − 1)/2⌋'],
  spLines: Object.fromEntries(['base', 'people', 'time', 'scene'].map(k => [k, ['A → F F [ &(δ) B ]<sup>n<sub>w</sub></sup> A，B → F B', `δ = ${AB[k].d}°，L = ${AB[k].L}，b = ${AB[k].bl}，针叶 ${AB[k].needle}`]])),
};

// =====================================================================
// 02 竹 Phyllostachys（团队协作运动）：12/10 回退到图鉴 v3 版（lib_v3/flora_v3.js 的 GENUS.Phyllostachys），规则和参数原样搬过来
// v5.16（12/16 图鉴批注「分枝形状区分・叶片形状来区分・枝干粗细区分」）：4 个种再加 3 个参数 ——
//   culm = 秆在画面上的粗细（画成粗线 ＋ 节环）；br = 分枝形：pair 一对斜枝 / single 单枝陡立 / fork 分叉（Y）/ droop 长枝下垂；lf = 叶形：lance 披针 / broad 宽叶 / fan 一点散开的扇形 / long 细长下垂
const PH = {
  base: { H: 300, N: 14, cw: 1.6, curve: 0, base: 1, sp: 16, bl: 16, pair: .6, ls: 14, fl: '#8a6a3c', leaf: '#557a3a', stem: '#6f8f3e', culm: 2.2, br: 'pair', lf: 'lance' },
  people: { H: 230, N: 16, cw: 1.4, curve: 0, base: .45, sp: 10, bl: 10, pair: .6, ls: 11, fl: '#9a7a3c', leaf: '#6a8f3e', stem: '#a3a548', culm: 2.8, br: 'single', lf: 'broad' },
  time: { H: 380, N: 15, cw: 2.1, curve: .04, base: 1, sp: 20, bl: 15, pair: .7, ls: 8, fl: '#7a5a34', leaf: '#4f7a3e', stem: '#7d9a52', culm: 3.7, br: 'fork', lf: 'fan' },
  scene: { H: 240, N: 13, cw: 1.3, curve: 0, base: 1, sp: 14, bl: 18, pair: .8, ls: 16, fl: '#5a4a3c', leaf: '#4a6e34', stem: '#2b2a26', culm: 1.3, br: 'droop', lf: 'long' },
};
const PH_SC = 0.5, PH_DORM = '#b39a4f', LANCE3 = [[0, 0], [.2, .1], [.6, .08], [1, 0], [.6, -.08], [.2, -.1]];
const BROAD3 = [[0, 0], [.14, .17], [.5, .21], [1, 0], [.5, -.21], [.14, -.17]], LONG3 = [[0, 0], [.2, .055], [.65, .05], [1, 0], [.65, -.05], [.2, -.055]];
const PH_BR = { pair: '一对斜枝 ±45°', single: '单枝陡立 30°，左右交替', fork: '一对横枝 ±60°，枝中途分叉（Y）', droop: '一对长枝 ±50°，越往外越垂' };
const PH_LF = { lance: '披针叶，枝端 2 + 叶数 片', broad: '宽叶（宽 0.42），枝端 2 + 叶数 片', fan: '小叶从一点散开成扇（−45°…45°），3 + 叶数 片', long: '细长叶（宽 0.11）下垂' };
// v5.16：枝端的叶（按叶形）
function phLeaves(t, p, K, m) {
  if (p.lf === 'fan') { const n = K + 1; for (let z = 0; z < n; z++) t.push().pitch(-45 + 90 * z / Math.max(1, n - 1)).poly(LANCE3, p.ls * m, 'leaf', z).pop(); return; }
  const shape = p.lf === 'broad' ? BROAD3 : p.lf === 'long' ? LONG3 : LANCE3, droop = p.lf === 'long' ? -.6 : -.25;
  for (let z = 0; z < K; z++) t.push().roll(z * 120).pitch(55).bend(droop).poly(shape, p.ls * m, 'leaf', z).pop();
}
// v5.16：节上的枝（按分枝形）
function phBranch(t, p, i, K, m, h) {
  const r0 = i * 90 + (h - .5) * 30;
  if (p.br === 'single') { t.push().roll(i * 180 + (h - .5) * 30).pitch(30).F(p.bl * m, .45); phLeaves(t, p, K, m); t.pop(); return; }
  [[1, 1], [-1, p.pair]].forEach(([sd, kk]) => {
    t.push().roll(r0);
    if (p.br === 'fork') { t.pitch(60 * sd).F(p.bl * kk * m * .5, .45); for (const fy of [-28, 28]) { t.push().pitch(fy).F(p.bl * kk * m * .5, .35); phLeaves(t, p, K, m); t.pop(); } }
    else if (p.br === 'droop') { t.pitch(50 * sd); for (let q = 0; q < 3; q++) t.F(p.bl * kk * m / 3, .45).bend(-.32); phLeaves(t, p, K, m); }
    else { t.pitch(45 * sd).F(p.bl * kk * m, .45); phLeaves(t, p, K, m); }
    t.pop();
  });
}
// v3 原样：每次记录从地下茎长出 nc 根新稈；稈 N 节，上部 55% 的节各一对不等长分枝，枝端 2 + 叶数 片披针叶；高光 → 竹笋
function phGrow(t, p, U, A, seed) {
  let c = 0;
  U.forEach((Uk, k) => {
    const a = A[k]; if (a <= 0) return; const nc = Math.max(1, Uk.branchK || 1);
    for (let q = 0; q < nc; q++, c++) {
      const ang = c * 137.5 * D2R, r = p.sp * Math.sqrt(c), x0 = [Math.cos(ang) * r, 0, Math.sin(ang) * r];
      t.push().at(x0); t.reset();
      t.pitch((hr3(seed, c, 1) - .5) * 8).roll(hr3(seed, c, 2) * 360);
      const h = GF3.l(a, p.H, .5), N = p.N, K = 2 + (Uk.leafK || 1);
      for (let i = 0; i < N; i++) {
        const li = h * (0.6 + 0.8 * Math.sin(Math.PI * (i + .5) / N)) / N * (i < 3 ? p.base : 1);
        t.F(li, p.cw * (1 - i / N * .5), 'culm', i).bend(p.curve); // v5.16：秆单独标成 culm（画粗线 ＋ 节环）
        if (i > N * .45) phBranch(t, p, i, K, Math.min(1, a), hr3(seed, c, i));
      }
      if (Uk.fruit) t.dot(2.4, 'fruit');
      t.pop();
      if (Uk.bloom) { t.push().at(add(x0, [p.sp * .6, 0, 0])); t.reset(); for (let z = 0; z < 4; z++) t.push().roll(z * 90).pitch(12).poly(LANCE3, 9, 'flower', z).pop(); t.pop(); }
    }
  });
}
const Phyllostachys = {
  key: 'Phyllostachys', enjoySp: 'time', act: 'ball', num: '02', actName: '团队协作运动', zh: '刚竹属', latin: 'Phyllostachys',
  order: ['base', 'people', 'time', 'scene'],
  sp: {
    base: { name: 'Phyllostachys reticulata', zh: '桂竹', item: '足球', photo: 'Phyllostachys reticulata' },
    people: { name: 'Phyllostachys aurea', zh: '人面竹', item: '篮球', photo: 'Phyllostachys aurea' },
    time: { name: 'Phyllostachys edulis', zh: '毛竹', item: '网球', photo: 'Phyllostachys edulis' },
    scene: { name: 'Phyllostachys nigra', zh: '紫竹', item: '羽毛球', photo: 'Phyllostachys nigra' },
  },
  shoot(base, sp, R, o) {
    const S = PH[sp], a = o.a ?? 3, p = o.p ?? 3, bloom = o.bloom ?? 'open', f = o.fade || 0;
    // v5 → v3 记录：n = round(a)，A[k] = n − k；每次记录新稈 nc = 1 + ⌊(p − 1)/3⌋；高光 → 最后一次记录旁长竹笋，n ≥ 5 时结果
    const n = Math.max(1, Math.min(6, Math.round(a * (o.hScale ?? 1)))), A = [], U = [];
    for (let k = 0; k < n; k++) { A.push(n - k); U.push({ leafK: o.leafK || 1, branchK: 1 + Math.floor((p - 1) / 3), bloom: bloom === 'open' && k === n - 1, fruit: bloom === 'open' && k === n - 1 && n >= 5 }); }
    const t = T3v([0, 0, 0]), seed = Math.floor(R() * 1e6); phGrow(t, S, U, A, seed);
    const rot = R() * TAU, P = v => add(base, mul([v[0] * Math.cos(rot) - v[2] * Math.sin(rot), v[1], v[0] * Math.sin(rot) + v[2] * Math.cos(rot)], PH_SC));
    const leafCol = o.dried ? '#a8925a' : o.leafColor ? o.leafColor : mix(S.leaf, PH_DORM, f);
    const stemCol = o.dried ? '#9a8458' : mix(S.stem, PH_DORM, f * 0.6);
    const prims = []; let top = base, culm = null;
    for (const e of t.out) {
      if (e.k === 'L' && e.part === 'culm') { // v5.16：一根秆的各节连成一笔（中间夹着枝也接得上），每个接点 = 节
        if (culm && culm._end === e.a) { culm.pts.push(P(e.b)); culm._end = e.b; }
        else { culm = { kind: 'stem', pts: [P(e.a), P(e.b)], color: stemCol, w: S.culm / 1.35, nodes: true, _end: e.b }; prims.push(culm); }
      } else if (e.k === 'L') { // 首尾相接的枝合成一笔
        const last = prims[prims.length - 1];
        if (last && last.kind === 'stem' && !last.nodes && last._end === e.a) { last.pts.push(P(e.b)); last._end = e.b; }
        else prims.push({ kind: 'stem', pts: [P(e.a), P(e.b)], color: stemCol, w: Math.max(0.3, e.w * 0.55), _end: e.b });
      }
      else if (e.k === 'P') {
        const pts = e.pts.map(P), c = mul(pts.reduce((q, v) => add(q, v), [0, 0, 0]), 1 / pts.length);
        let nr = norm(cross(e.H, e.L)); if (nr[1] < 0) nr = mul(nr, -1);
        const fl = e.part === 'flower';
        prims.push({ kind: 'leaf', mid: [pts[0], c, pts[3]], outline: pts, normal: nr, color: fl ? (o.dried ? '#8a7048' : S.fl) : leafCol });
        if (!fl && pts[3][1] > top[1]) top = pts[3];
      } else if (e.k === 'D') prims.push({ kind: 'floret', ftype: 'dot', c: P(e.p), n: e.H, size: e.r * PH_SC * 1.2, color: '#7a4a2a' });
    }
    const tp = add(top, [0, 2, 0]);
    return { prims, anchor: { top: tp, headTop: tp, sp } };
  },
  ground(pos, R, o) { // 落叶：R → [ /(137.5°·i) f(2 + 3u) {Lance(7)}_地 ]^(2–3)（简洁：只有零星几片竹叶）
    const prims = [], sz = o.size ?? 1, k = 2 + Math.floor(R() * 2), col = o.fill || '#8fae5a';
    for (let i = 0; i < k; i++) { const a = i * 137.5 * D2R + R() * 6, r = (2 + 3 * R()) * sz; prims.push(leafPrim(add(pos, [Math.cos(a) * r, 0.2, Math.sin(a) * r]), UP, R() * TAU, 86 * D2R, 7 * sz, 0.9 * sz, [1, 0, 0], { ground: true, droop: 0, fill: mix(col, '#b9b27a', R() * 0.5) })); }
    return prims;
  },
  single: () => ({ a: 5, p: 1 }),
  main: { c: 26, phi0: 40, idx: { 6: 'base', 9: 'people', 12: 'time', 15: 'scene' }, a: { base: 4, people: 4, time: 4, scene: 4 } },
  seed: 'Phyllostachys', seedCol: ['#8a6a3c', '#5e4628'],
  axisS: 1.1,
  desc: '一丛直立的细秆（同图鉴 v3）。每次记录从地下茎长出新秆，秆一次就几乎长到全高；上部各节一对不等长的分枝，枝端几片披针叶。高光时新秆旁冒出一枚竹笋。',
  rows: () => [
    ['ω / 地下茎', 'ω：R　R → [ C ]<sup>n<sub>c</sub></sup> R，每次记录 n<sub>c</sub> = 1 + ⌊(p − 1)/3⌋ 根新秆，秆位 r = sp·√c，/(137.5°·c)'],
    ['C 秆', 'C(a) → ( I(l<sub>i</sub>) N )<sup>N</sup>，l<sub>i</sub> = h(0.6 + 0.8 sin(π(i + ½)/N))/N，下 3 节 × base；h(a) = H(1 − e<sup>−a/0.5</sup>)'],
    ['N 节', '上部 55% 的节 → [ +45° B<sub>l</sub> ] [ −45° B<sub>s</sub> ]，B<sub>l</sub> : B<sub>s</sub> = 1 : 0.6'],
    ['B 枝', 'B → F(bl) [ /(120°·z) &(55°) {Leaf(ls)} ]<sup>2 + 叶数</sup>；分枝形・叶形按种换（下表）'],
    ['高光・休眠', '高光：新秆旁一枚竹笋（4 片褐色鞘），n ≥ 5 时结果；休眠：叶 mix(c, #b39a4f, fade)'],
    ...['base', 'people', 'time', 'scene'].map(k => [`${Phyllostachys.sp[k].item}`, `秆粗 ${PH[k].culm}；分枝：${PH_BR[PH[k].br]}；叶：${PH_LF[PH[k].lf]}；H = ${PH[k].H}，N = ${PH[k].N}，base = ${PH[k].base}`]),
  ],
  tradeoff: [['形态要点', '只有直秆和上部的短枝叶，下半部全露出秆；4 个种靠分枝形（一对斜枝 / 单枝 / 分叉 / 下垂）、叶形（披针 / 宽 / 扇 / 细长）和秆粗（毛竹最粗、紫竹最细，节环都画出来）区分。'], ['要注意', '画面单位 × 0.5（v3 的 H = 300 → 150）。']],
  common: ['ω : G(0)　G(i) → +(137.5°) [ f(c√i) X(i) ] G(i+1)', 'X ∈ { R, S<sub>j</sub> }　R → 零星落叶', 'C(a) → ( I(l<sub>i</sub>) N )<sup>N</sup>　N → [ +45 B<sub>l</sub> ] [ −45 B<sub>s</sub> ]', 'h(a) = H(1 − e^(−a/0.5))'],
  spLines: Object.fromEntries(['base', 'people', 'time', 'scene'].map(k => [k, [`秆粗 ${PH[k].culm}，分枝：${PH_BR[PH[k].br]}`, `叶：${PH_LF[PH[k].lf]}；H = ${PH[k].H}，N = ${PH[k].N}，bl = ${PH[k].bl}，ls = ${PH[k].ls}`]])),
};

// =====================================================================
// 03 苔藓 Hypnum（移动・开拓）：贴着地面向四周扩散，扁平
// =====================================================================
// v5.3（12/10 第二次手绘意见：「概括一点，几何形一点，不要都是球」）
// 4 个种 = 4 种移动方式 = 4 种「扩散的几何形」，再加疏密：
//   散步 → 半球（集中，最密）  跑步 → 水泊形平板（均匀摊开）  旅行 → 一串圆片（跳着扩散）  骑行 → 放射的细长条（沿路线走远，最稀）
// 体 B：不透明的几何面，按法向打光（顶亮侧暗 = 厚度）；表面小叶 T 按 Vogel 螺旋排，叶尖朝外 = 扩散方向；间距系数 g 决定疏密
// v5.16（12/16 图鉴批注，从上往下看的形）：散步 = 大又圆的一整块；跑步 = 片状的水洼；旅行 = 分散的小圆垫；骑行 = 挤在一起的一团小圆垫（不再是弯苔带）
const HYP = {
  people: { form: 'dome', R0: 15, H: 0.72, gap: 0.62, d: 2.0, pin: 0.7, sh: 26, leaf: '#6f9140', seta: '#9a4a28', cap: '#c8742e' },
  base: { form: 'puddle', R0: 22, H: 0.09, gap: 0.9, d: 2.4, pin: 0.9, sh: 30, leaf: '#7a9a46', seta: '#a0522d', cap: '#b8642e' },
  scene: { form: 'scatter', R0: 9, H: 0.4, gap: 1.0, d: 2.0, pin: 0.8, sh: 32, leaf: '#6a8a40', seta: '#a8582d', cap: '#c2843a' },
  time: { form: 'cluster', R0: 13, H: 0.45, gap: 0.8, d: 3.2, pin: 1.1, sh: 28, leaf: '#87a04c', seta: '#a0602d', cap: '#b27a3a' },
};
const MOSS_LEN = 2.6;
// v5.17（12/16 用户：所有的苔叶片都要像几次记录叠在一起那么密、毛茸茸；不同的只是扩散的形状和扩散的疏密）
//  → 叶的间距不再按种不同：全部用同一个密的间距 MOSS_C；叶短一点（MOSS_LF）；方向・长短・翘起随机；边缘一圈往外翘的叶（毛边）；叶色深浅混着
const MOSS_C = 0.72, MOSS_LF = 2.0;
const FORM_TXT = {
  dome: '半球 y = Hρ√(1 − r²/ρ²)，H = ', puddle: 'ρ(θ) = ρ(1 + 0.2 sin(5θ+φ) + 0.08 sin(3θ+ψ))，很薄、边缘圆，厚 Hρ，H = ',
  scatter: 'n = 4 + p 个小圆垫，ρ<sub>i</sub> = ρ(0.35–0.6)，在 2.4ρ 以内随机散开、互不相碰，H = ', cluster: 'n = 6 + p 个小圆垫按 Vogel 螺旋挤成一团（圆心距 < 半径和，互相叠着），H = ',
};
const FORM_ZH = { dome: '大又圆・整体', puddle: '片状・水洼', scatter: '分散', cluster: '密集' };
// 小叶 T：P 处沿切向 d 的一片小披针形叶（法向 N），叶尖略翘
function mossLeaf(prims, P, d, N, len, col, curl = 0.12) {
  const lf = ribbon([0, 0.5, 1].map(t => add(add(P, mul(d, len * t)), mul(N, curl * len * t * t))), norm(cross(d, N)), t => 0.27 * len * Math.sin(Math.PI * (0.12 + 0.88 * t)) + 0.12, { ground: true, fill: col });
  lf.normal = N; lf.n = N; lf.cull = true; prims.push(lf);
}
const face = (prims, pts, normal, fill) => prims.push({ kind: 'face', pts, normal: norm(normal), fill, depthBias: 0.8 });
const leafCol = (c, R) => { const u = R(); return u < 0.3 ? mix(c, '#2f4a1e', 0.08 + 0.18 * R()) : mix(c, '#d9e6a2', 0.18 + 0.28 * R()); }; // v5.17：深浅混着（毛茸茸的层次）
// v5.17：一片苔表面的毛茸茸小叶 —— 密的 Vogel 点上各一片，方向在「向外」±35° 里随机，长短 0.6–1.25，叶尖翘起随机
function fluff(prims, base, rMax, inside, surf, nrm, R, col) {
  vogel(rMax, MOSS_C, R() * TAU, (x, z, r) => {
    if (!inside(x, z, r)) return;
    const a0 = r > 0.01 ? Math.atan2(z, x) : R() * TAU, a = a0 + (R() - 0.5) * 1.2, N = nrm(x, z);
    const d0 = [Math.cos(a), 0, Math.sin(a)], d = norm(sub(d0, mul(N, dot(d0, N))));
    mossLeaf(prims, add(base, [x, surf(x, z) + 0.15 + 0.25 * R(), z]), d, N, MOSS_LF * (0.6 + 0.65 * R()), leafCol(col, R), 0.12 + 0.3 * R());
  });
}
// v5.17：边缘一圈毛边 —— 沿轮廓每隔 0.8·MOSS_C 一片，朝外、略往下垂，盖住几何体的硬边
function fringe(prims, base, radAt, yAt, R, col) {
  let per = 0; for (let k = 0; k < 48; k++) per += radAt(k / 48 * TAU) * TAU / 48;
  const n = Math.max(8, Math.round(per / (MOSS_C * 0.8)));
  for (let k = 0; k < n; k++) {
    const th = (k + R() * 0.6) / n * TAU, rr = radAt(th) * (0.9 + 0.08 * R()), a = th + (R() - 0.5) * 0.7, d = norm([Math.cos(a), -0.25 - 0.2 * R(), Math.sin(a)]);
    mossLeaf(prims, add(base, [Math.cos(th) * rr, yAt(th) + 0.1, Math.sin(th) * rr]), d, [0, 1, 0], MOSS_LF * (0.7 + 0.6 * R()), leafCol(col, R), 0.2 + 0.25 * R());
  }
}
// Vogel 螺旋撒点：r = c√(i + ½)，φ = 137.5°·i + φ0，直到出界
function vogel(rMax, c, ph0, fn) { for (let i = 0; ; i++) { const r = c * Math.sqrt(i + 0.5); if (r > rMax) break; const th = ph0 + 137.5 * i * D2R; fn(Math.cos(th) * r, Math.sin(th) * r, r, th); } }
// 半球：经纬网格的平面片（低多边形），顶亮侧暗
function mossDome(prims, base, rho, h, S, R, col) {
  const PH = [0, 24, 46, 64, 78, 90].map(x => x * D2R), NT = 14, t0 = R() * TAU;
  const V = (ph, th) => add(base, [rho * Math.sin(ph) * Math.cos(th), h * Math.cos(ph), rho * Math.sin(ph) * Math.sin(th)]);
  const nr = q => norm([(q[0] - base[0]) / (rho * rho), (q[1] - base[1]) / (h * h), (q[2] - base[2]) / (rho * rho)]);
  const body = mix(col, '#2f4a1e', 0.12);
  for (let i = 0; i < PH.length - 1; i++) for (let j = 0; j < NT; j++) {
    const a0 = t0 + j / NT * TAU, a1 = t0 + (j + 1) / NT * TAU;
    const q = i === 0 ? [V(0, 0), V(PH[1], a0), V(PH[1], a1)] : [V(PH[i], a0), V(PH[i + 1], a0), V(PH[i + 1], a1), V(PH[i], a1)];
    face(prims, q, nr(V((PH[i] + PH[i + 1]) / 2, (a0 + a1) / 2)), body);
  }
  const surf = (x, z) => h * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / (rho * rho)));
  fluff(prims, base, rho * 0.97, () => true, surf, (x, z) => norm([x / (rho * rho), Math.max(0.05, surf(x, z)) / (h * h), z / (rho * rho)]), R, col); // v5.17
  fringe(prims, base, () => rho, () => 0.2, R, col);
  return { c: base, r: 0.5 * rho, surf, hm: h };
}
// 软垫（v5.11 的写法）：截面 y = h(1 − u^2.2)^(1/2.2)（u = 到中心的距离 / 半径）→ 顶面平、边缘圆着落到地面
const PILLOW = u => Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, u), 2.2)), 1 / 2.2);
const faceN = (q, up = true) => { const n = cross(sub(q[2], q[0]), sub(q[q.length - 1], q[1])); return norm(up && n[1] < 0 ? mul(n, -1) : n); };
function mossSlab(prims, base, radFn, h, S, R, col) {
  const NT = 28, US = [0, 0.5, 0.74, 0.87, 0.95, 1], t0 = R() * TAU, body = mix(col, '#2f4a1e', 0.12);
  const V = (u, th) => add(base, [Math.cos(th) * u * radFn(th), h * PILLOW(u), Math.sin(th) * u * radFn(th)]);
  for (let i = 0; i < US.length - 1; i++) for (let j = 0; j < NT; j++) {
    const a0 = t0 + j / NT * TAU, a1 = t0 + (j + 1) / NT * TAU;
    if (i === 0) face(prims, [V(0, 0), V(US[1], a0), V(US[1], a1)], [0, 1, 0], body);
    else { const q = [V(US[i], a0), V(US[i + 1], a0), V(US[i + 1], a1), V(US[i], a1)]; face(prims, q, faceN(q), body); }
  }
  const rm = Math.min(...Array.from({ length: 12 }, (_, k) => radFn(k / 12 * TAU)));
  const uOf = (x, z, r) => r / radFn(Math.atan2(z, x));
  fluff(prims, base, Math.max(...Array.from({ length: 12 }, (_, k) => radFn(k / 12 * TAU))), (x, z, r) => r <= 0.96 * radFn(Math.atan2(z, x)) - 0.2, (x, z) => h * PILLOW(uOf(x, z, Math.hypot(x, z))), (x, z) => { const r = Math.hypot(x, z), u = uOf(x, z, r); return norm([x / (r || 1) * u * 0.6, 1, z / (r || 1) * u * 0.6]); }, R, col); // v5.17
  fringe(prims, base, radFn, th => h * PILLOW(0.92), R, col);
  return { c: base, r: 0.55 * rm, surf: (x, z) => h * PILLOW(Math.hypot(x, z) / rm), hm: h };
}
// 放射细长条：中心一个小圆片，k 条细长条向外，小叶羽状 ±48° 朝外
function mossSpokes(prims, base, rho, k, S, R, col) {
  const h = S.H, w0 = 3.0, body = mix(col, '#2f4a1e', 0.12), hubR = 3.4, a0 = R() * TAU, spots = [];
  spots.push(mossSlab(prims, base, () => hubR, h * 1.4, { ...S, gap: S.gap * 0.8 }, R, col));
  for (let i = 0; i < k; i++) {
    const az = a0 + i * TAU / k + (R() - 0.5) * 0.5, dir = [Math.cos(az), 0, Math.sin(az)], sd = [-dir[2], 0, dir[0]], Lk = rho * (0.75 + 0.3 * R()), M = 8;
    const C = t => add(base, mul(dir, hubR * 0.7 + (Lk - hubR * 0.7) * t)), W = t => w0 * (1 - 0.55 * t) / 2;
    for (let m = 0; m < M; m++) {
      const ta = m / M, tb = (m + 1) / M, A = C(ta), B = C(tb);
      const aL = add(A, mul(sd, W(ta))), aR = sub(A, mul(sd, W(ta))), bL = add(B, mul(sd, W(tb))), bR = sub(B, mul(sd, W(tb)));
      face(prims, [add(aL, [0, h, 0]), add(bL, [0, h, 0]), add(bR, [0, h, 0]), add(aR, [0, h, 0])], [0, 1, 0], body);
      face(prims, [add(aL, [0, h, 0]), aL, bL, add(bL, [0, h, 0])], add(sd, [0, 0.12, 0]), body);
      face(prims, [add(aR, [0, h, 0]), aR, bR, add(bR, [0, h, 0])], add(mul(sd, -1), [0, 0.12, 0]), body);
    }
    const E = C(1); face(prims, [add(E, add(mul(sd, W(1)), [0, h, 0])), add(E, mul(sd, W(1))), sub(E, mul(sd, W(1))), add(sub(E, mul(sd, W(1))), [0, h, 0])], add(dir, [0, 0.12, 0]), body);
    const step = S.gap * MOSS_LEN * 0.95;
    for (let s0 = hubR + 1; s0 < Lk - 1; s0 += step) {
      const P = add(add(base, mul(dir, s0)), [0, h + 0.2, 0]), f = 1 - 0.45 * (s0 / Lk);
      for (const sg of [-1, 1]) { const a = az + sg * 48 * D2R; mossLeaf(prims, P, [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], MOSS_LEN * 1.6 * f * (0.85 + 0.3 * R()), leafCol(col, R)); }
    }
    mossLeaf(prims, add(C(1), [0, h + 0.2, 0]), dir, [0, 1, 0], MOSS_LEN, leafCol(col, R));
    spots.push({ c: C(0.45), r: 0.6, surf: () => h, hm: h });
  }
  return spots;
}
const Hypnum = {
  key: 'Hypnum', act: 'move', num: '03', actName: '移动・开拓', zh: '灰藓属', latin: 'Hypnum',
  order: ['people', 'base', 'scene', 'time'],
  sp: {
    people: { name: 'Hypnum cupressiforme', zh: '灰藓', item: '散步', photo: 'Hypnum cupressiforme' },
    base: { name: 'Hypnum plumaeforme', zh: '大灰藓', item: '跑步', photo: 'Hypnum plumaeforme' },
    scene: { name: 'Hypnum imponens', zh: '—', item: '旅行', photo: 'Hypnum imponens' },
    time: { name: 'Hypnum jutlandicum', zh: '—', item: '骑行', photo: 'Hypnum jutlandicum' },
  },
  shoot(base, sp, R, o) {
    const S = HYP[sp], T = tints(o), p = o.p ?? 3, bloom = o.bloom ?? 'open', g = 1 - Math.exp(-(o.a ?? 3) / 1.6);
    const rho = Math.max(2.5, S.R0 * g * (o.hScale ?? 1) * (1 + 0.06 * (p - 1))), prims = [], col = T.lf(S.leaf);
    const spots = []; // 孢蒴可以长的位置：{c, r, surf}
    if (S.form === 'dome') spots.push(mossDome(prims, base, rho, S.H * rho, S, R, col));
    else if (S.form === 'puddle') { const ph = R() * TAU, ps = R() * TAU; spots.push(mossSlab(prims, base, th => rho * (1 + 0.2 * Math.sin(5 * th + ph) + 0.08 * Math.sin(3 * th + ps)), S.H * rho, S, R, col)); } // v5.16：5 个弯的水洼，很薄
    else if (S.form === 'scatter') { // v5.16 分散：小圆垫在 2.4ρ 以内随机散开，互不相碰（圆心距 ≥ 1.5 × 半径和）
      const n = 4 + p, pads = [];
      for (let tries = 0; pads.length < n && tries < 400; tries++) {
        const ri = rho * (0.35 + 0.25 * R()), a = R() * TAU, dd = 2.4 * rho * Math.sqrt(R()), c = [Math.cos(a) * dd * 1.3, Math.sin(a) * dd * 0.8];
        if (pads.every(q => Math.hypot(q.c[0] - c[0], q.c[1] - c[1]) >= 1.5 * (q.r + ri))) pads.push({ c, r: ri });
      }
      pads.forEach(q => spots.push(mossSlab(prims, add(base, [q.c[0], 0, q.c[1]]), () => q.r, S.H * q.r, S, R, col)));
    } else if (S.form === 'cluster') { // v5.16 密集：小圆垫按 Vogel 螺旋挤成一团，圆心距 < 半径和（互相叠着），中间的高一点
      const n = 6 + p, rp = rho * 0.42;
      for (let i = 0; i < n; i++) { const rr = rp * 0.95 * Math.sqrt(i + 0.3), th = i * 137.5 * D2R + 0.4, ri = rp * (0.9 + 0.25 * R()) * (1 - 0.03 * i), c = add(base, [Math.cos(th) * rr, 0, Math.sin(th) * rr]); spots.push(mossSlab(prims, c, () => ri, S.H * ri * (1.25 - 0.04 * i), S, R, col)); }
    }
    let best = add(base, [0, Math.max(...spots.map(s => s.hm)) + 2, 0]);
    if (bloom !== 'none') {
      const cnt = bloom === 'bud' || o.nFruit == null ? 3 + p : o.nFruit; // v5.12：★ 一个 = 孢蒴（连柄）一个
      for (let j = 0; j < cnt; j++) {
        const sp0t = spots[j % spots.length], rr = sp0t.r * Math.sqrt(R()), ph = R() * TAU, x = Math.cos(ph) * rr, z = Math.sin(ph) * rr;
        const P0 = add(sp0t.c, [x, sp0t.surf(x, z), z]), hs = S.sh * (0.55 + 0.45 * R()) * g * (bloom === 'bud' ? 0.55 : 1);
        const sd = dirFrom(UP, R() * TAU, 6 * D2R, [1, 0, 0]), pts = arc(P0, sd, hs, 6, mul(hside(sd), 0.15));
        prims.push({ kind: 'stem', pts, color: T.fl(S.seta), w: 0.35 });
        const top = pts[pts.length - 1], ax = dirFrom(dirAt(pts, 1), R() * TAU, 60 * D2R, [1, 0, 0]);
        prims.push({ kind: 'floret', ftype: 'capsule', c: add(top, mul(ax, 1.4)), axis: mul(ax, 2.4), n: ax, size: bloom === 'bud' ? 2.6 : 3.6, color: bloom === 'bud' ? T.fl('#b5b860') : T.fl(S.cap), rot: 0 });
        if (top[1] + 2 > best[1]) best = add(top, [0, 2, 0]);
      }
    }
    return { prims, anchor: { top: best, headTop: best, sp } };
  },
  // 地面元素 R：不长体，只是一小簇平铺的小叶（5 片，放射状）
  ground(pos, R, o) { const prims = [], k = 5, a0 = R() * TAU, sz = o.size ?? 1, col = o.fill || '#7a9a46'; for (let i = 0; i < k; i++) { const a = a0 + i * TAU / k + (R() - 0.5) * 0.5; mossLeaf(prims, add(pos, [0, 0.2, 0]), [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], MOSS_LEN * (1.1 + 0.5 * R()) * sz, leafCol(col, R)); } return prims; },
  single: () => ({ a: 3 }),
  main: { c: 15, phi0: 100, idx: { 6: 'base', 9: 'people', 12: 'time', 15: 'scene' } },
  enjoySp: 'people', cunchuSp: 'people',
  noCurve: true, ax2Spread: 1.0, ax2Z: 18, // 植物群图鉴：苔的几何形摊得宽，丛往后放，避免压到下面的轴线
  seed: 'Hypnum', seedCol: ['#b8642e', '#8a4a22'],
  axisS: 2.4,
  desc: '贴着地面向四周扩散。4 个种对应 4 种移动方式，用「扩散的几何形 + 疏密」区分：散步是集中的半球（最密），跑步是均匀摊开的水泊形平板，旅行是一串跳着散开的圆片，骑行是沿路线伸远的细长条（最稀）。高光时长出细长的孢蒴柄。',
  rows: () => [
    ['R 小枝簇', 'R → [ /(72°·k) &(90°) L ]⁵：不长体，只在地面平铺一小簇'],
    ['体 B<sub>j</sub>', '不透明的几何面：大圆整体 / 片状水洼 / 分散的小圆垫 / 密集的小圆垫（从上往下看的形）；每片按法向打光 → 顶亮、侧暗，表现厚度'],
    ['T 小叶', '表面上按 Vogel 螺旋 r = 0.6gℓ√(i + ½)、φ = 137.5°·i 排小叶，叶尖朝外 = 扩散方向；g 越小越密'],
    ['S<sub>j</sub> 苔', 'S<sub>j</sub> → B<sub>j</sub> + 表面 T（间距 g<sub>j</sub>）'],
    ...Hypnum.order.map(k => [`${Hypnum.sp[k].item} ${Hypnum.sp[k].name.replace('Hypnum ', 'H. ')}`, `${FORM_ZH[HYP[k].form]}・${FORM_TXT[HYP[k].form]}${HYP[k].H}；ρ<sub>j</sub> = ${HYP[k].R0}，g = ${HYP[k].gap}`]),
    ['孢蒴（高光）', '[ f(u) F(h<sub>s</sub>) K<sub>c</sub> ]<sup>3+p</sup>，h<sub>s</sub> = sh(0.55–1)(1 − e^(−a/1.6))，K<sub>c</sub> 斜 60°；未开 h<sub>s</sub> × 0.55'],
  ],
  tradeoff: [['形态要点', '4 个种靠从上往下看的形区分：散步 = 大又圆的一整块，跑步 = 片状水洼（很薄、5 个弯），旅行 = 分散的小圆垫，骑行 = 挤成一团的小圆垫。'], ['要注意', '体是不透明的几何面，靠顶亮侧暗表现厚度；小叶只管质感和方向（叶尖朝外）；孢蒴保持原样。']],
  common: ['ω : G(0)　G(i) → +(137.5°) [ f(c√i) X(i) ] G(i+1)', 'X ∈ { R, S<sub>j</sub> }　R → 小枝簇 [ L ]⁵', 'S<sub>j</sub> → 几何体 B<sub>j</sub> + 表面 Vogel 小叶 T（间距 g<sub>j</sub>）', 'ρ = ρ<sub>j</sub>(1 − e^(−a/1.6))(1 + 0.06(p − 1))'],
  spLines: Object.fromEntries(['base', 'people', 'time', 'scene'].map(k => [k, [`${FORM_ZH[HYP[k].form]}・${FORM_TXT[HYP[k].form]}${HYP[k].H}`, `ρ<sub>j</sub> = ${HYP[k].R0}，g = ${HYP[k].gap}，孢蒴柄 sh = ${HYP[k].sh}`]])),
};

// =====================================================================
// 04 Hormosira（疗愈活动・水边）：12/10 改为 v2 的细胞链型
// =====================================================================
const HO = { // 12/10 改为 v2 的细胞链型（ABOP 式 1.1 Anabaena catenula）；4 个种用「散开方式」区分形态
  //  bias：整体偏向　fan：链与链之间的散开　jit：随机偏斜　curl：顶端向外弯　amp：波浪侧摆
  base: { mode: 'V 字散开', nf0: 2, gmax: 8, bias: 0, fan: 1.5, jit: 0.5, curl: 0, amp: 2.0, cl: ['#e9c45a', '#ec9a4a', '#d65a3a'] },
  people: { mode: '宽扇形、短而多', nf0: 4, gmax: 7, bias: 0, fan: 2.3, jit: 0.4, curl: 0, amp: 1.2, cl: ['#f0b84a', '#e8744a', '#d4503a'] },
  time: { mode: '同向斜伸、长', nf0: 1, gmax: 9, bias: 1.0, fan: 0.5, jit: 0.2, curl: 0, amp: 1.4, cl: ['#e6cc6a', '#e0a050', '#c8663a'] },
  scene: { mode: '喷泉形、顶端外弯', nf0: 2, gmax: 8, bias: 0, fan: 1.0, jit: 0.3, curl: 0.005, amp: 3.0, cl: ['#f2d070', '#e88a5a', '#d86a7a'] },
};
const HO_RULE = { ar: ['al', 'br'], al: ['bl', 'ar'], br: ['ar'], bl: ['al'] }, HO_CS = 2.0, HO_GREEN = '#94b68a';
// 一条细胞链：从 a_r 开始分裂 gen 代，每代每个细胞 12% 不分裂；链在 (x, y) 平面里，x = (bias + λ)·0.35y + c·sgn·y² + 侧摆
function hoFilament(prims, base, frame, lean, sgn, gen, S, R, T, open, st, col) {
  let s = ['ar']; for (let i = 0; i < gen; i++) s = s.flatMap(c => R() < 0.88 ? HO_RULE[c] : [c]);
  const ph = R() * 6, amp = S.amp * (0.75 + 0.5 * R()), dz = (R() - 0.5) * 0.12; let y = 0;
  s.forEach(c => {
    const len = c[0] === 'a' ? 1.7 : 1.05, yy = y + len / 2;
    const x = Math.sin(yy * 0.09 + ph) * amp * Math.min(1, yy / 30) + lean * yy * 0.35 + sgn * S.curl * yy * yy;
    const P = add(base, mul(add(add(mul(frame.x, x), mul(UP, yy)), mul(frame.z, dz * yy)), HO_CS));
    const hi = c[0] === 'a' && R() < 0.4;
    const color = hi ? (open ? T.fl(col) : T.lf(mix(HO_GREEN, '#c9d9a0', 0.35))) : T.lf(mix(HO_GREEN, '#b8cf98', c[0] === 'a' ? 0.3 : 0));
    prims.push({ kind: 'floret', ftype: 'dot', c: P, n: frame.z, size: len * HO_CS * 0.34, color, rot: 0, ...(hi && open ? { hiCell: 1 } : {}) });
    const sc = P[1] - 0.8 * Math.hypot(P[0] - base[0], P[2] - base[2]); if (sc > (st.bs ?? -1e9)) { st.bs = sc; st.best = add(P, [0, 2, 0]); }
    y += len + 0.12;
  });
}
const hoFrame = az => ({ x: [Math.cos(az), 0, Math.sin(az)], z: [-Math.sin(az), 0, Math.cos(az)] }); // 链所在的竖直平面，大致朝向相机
const Hormosira = {
  key: 'Hormosira', act: 'water', num: '04', actName: '疗愈活动（水边・海边）', zh: '海神项链属', latin: 'Hormosira',
  order: ['base', 'people', 'time', 'scene'],
  sp: {
    base: { name: 'Hormosira banksii', zh: '海神项链', item: '看海', photo: 'Hormosira banksii · Kaitarakihi' },
    people: { name: 'H. banksii（链多）', zh: '链多', item: '游泳', photo: 'Hormosira banksii · Long Reef' },
    time: { name: 'H. banksii（长链）', zh: '长链', item: '划船', photo: 'Hormosira banksii · necklace' },
    scene: { name: 'H. banksii（潮池）', zh: '潮池', item: '日出日落', photo: 'Hormosira banksii · rock pool' },
  },
  shoot(base, sp, R, o) {
    const S = HO[sp], T = tints(o), p = o.p ?? 3, a = o.a ?? 3, bloom = o.bloom ?? 'open', prims = [];
    const nf = S.nf0 + 2 * p, gen = Math.min(S.gmax, 3 + Math.round(1.6 * a * (o.hScale ?? 1)));
    const frame = hoFrame((R() - 0.5) * 0.5), st = { best: add(base, [0, 2, 0]) }, open = bloom === 'open' || bloom === 'dried';
    const side = (o.leanAz ?? R()) < 0.5 ? -1 : 1, bias = S.bias * side;
    for (let k = 0; k < nf; k++) {
      const u = nf > 1 ? k / (nf - 1) - 0.5 : 0, lean = bias + u * 2 * S.fan * (nf > 1 ? 1 : 0) + (R() - 0.5) * S.jit;
      // 每次记录都长出新链：链的代数错开 0–3 代（老链长、新链短，根部自然变密）
      hoFilament(prims, base, frame, lean, Math.sign(lean || (R() - 0.5)), Math.max(2, gen - Math.floor(R() * 4)), S, R, T, open, st, S.cl[k % S.cl.length]);
    }
    for (let k = 0; k < 2; k++) hoFilament(prims, base, frame, (R() - 0.5) * 0.6 + S.bias * side, 0, 3 + Math.floor(R() * 2), { ...S, curl: 0 }, R, T, open, st, S.cl[k % S.cl.length]); // 根部 2 条新链
    if (open && o.nFruit != null) prims.filter(q => q.hiCell).sort((a, b) => b.c[1] - a.c[1]).forEach((q, i) => { if (i >= o.nFruit) q.color = T.lf(mix(HO_GREEN, '#c9d9a0', 0.35)); }); // v5.12：★ 一个 = 高光细胞一个（最上面的）
    return { prims, anchor: { top: st.best, headTop: st.best, sp } };
  },
  ground(pos, R, o) { // 地面：2–3 条刚冒出的直立短链（2–3 代）
    const prims = [], k = 2 + Math.floor(R() * 2), T = { fl: c => c, lf: c => o.fill ? mix(c, o.fill, 0.4) : c }, st = { best: pos }, fr = hoFrame(R() - 0.5);
    for (let c = 0; c < k; c++) hoFilament(prims, pos, fr, (R() - 0.5) * 0.5, 0, 2 + Math.floor(R() * 2 * (o.size ?? 1)), { ...HO.base, amp: 0.5 }, R, T, false, st, HO_GREEN);
    return prims;
  },
  single: () => ({ a: 5 }),
  main: { c: 26, phi0: 100, idx: { 6: 'base', 9: 'people', 12: 'time', 15: 'scene' }, a: { base: 5, people: 5, time: 5, scene: 5 } },
  seed: 'Hormosira', seedCol: ['#e2a23a', '#a8742a'],
  axisS: 1.25,
  desc: '细胞链型（同图鉴 v2）。细胞一个接一个分裂，一条条链从同一处向上散开，沿波浪延伸。每次记录多长出几条链，之后每条链继续分裂变长；高光时链上较大的细胞（a 型）变成高光照片的颜色。',
  rows: () => [
    ['细胞分裂', 'ω : a<sub>r</sub>　a<sub>r</sub> → a<sub>l</sub> b<sub>r</sub>　a<sub>l</sub> → b<sub>l</sub> a<sub>r</sub>　b<sub>r</sub> → a<sub>r</sub>　b<sub>l</sub> → a<sub>l</sub>（ABOP 式 1.1）；每代每个细胞 12% 不分裂'],
    ['细胞大小', 'a 型长 1.7、b 型长 1.05，间隔 0.12，画成圆点；单位 × 2.0；a 型 40% 换高光色，其余为绿'],
    ['S<sub>j</sub> 藻体', 'S<sub>j</sub> → [ C(λ<sub>k</sub>) ]<sub>k</sub>，n<sub>f</sub> = n<sub>0</sub> + 2p（条数 = 持续时间）；λ<sub>k</sub> = β<sub>j</sub> + 2φ<sub>j</sub>(k/(n<sub>f</sub> − 1) − ½) + ε<sub>j</sub>(u − ½)'],
    ['C 链', '代数 g = min(g<sub>max</sub>, 3 + round(1.6a)) − ⌊4u⌋（新老链长短错开），根部另加 2 条 3–4 代新链；x(y) = 0.35λy + c<sub>j</sub>·sgn·y² + A<sub>j</sub>·sin(0.09y + ψ)·min(1, y/30)'],
    ['R 新芽', 'R → 2–3 条 2–3 代的直立短链（全绿），斜 4–18°'],
    ...['base', 'people', 'time', 'scene'].map(k => [`${Hormosira.sp[k].item}`, `${HO[k].mode}：n<sub>0</sub> = ${HO[k].nf0}，g<sub>max</sub> = ${HO[k].gmax}，β = ${HO[k].bias}，φ = ${HO[k].fan}，ε = ${HO[k].jit}，c = ${HO[k].curl}，A = ${HO[k].amp}`]),
  ],
  tradeoff: [['形态要点', '没有叶也没有茎，整株只由一粒粒细胞组成；绿色是 b 型，高光时 a 型细胞换成照片的颜色（黄・橙・红）。'], ['要注意', '4 个种靠散开方式区分：看海 V 字、游泳宽扇形（短而多）、划船同向斜伸（长）、日出日落喷泉形（顶端外弯）。']],
  common: ['ω : G(0)　G(i) → +(137.5°) [ f(c√i) X(i) ] G(i+1)', 'X ∈ { R, S<sub>j</sub> }　R → 短链', 'a<sub>r</sub> → a<sub>l</sub> b<sub>r</sub>　a<sub>l</sub> → b<sub>l</sub> a<sub>r</sub>　b<sub>r</sub> → a<sub>r</sub>　b<sub>l</sub> → a<sub>l</sub>', 'n<sub>f</sub> = n<sub>0</sub> + 2p　g = min(g<sub>max</sub>, 3 + round(1.6a))'],
  spLines: Object.fromEntries(['base', 'people', 'time', 'scene'].map(k => [k, [`${HO[k].mode}：n<sub>f</sub> = ${HO[k].nf0} + 2p 条，g<sub>max</sub> = ${HO[k].gmax}`, `β = ${HO[k].bias}，φ = ${HO[k].fan}，c = ${HO[k].curl}，A = ${HO[k].amp}`]])),
};

// =====================================================================
// 06 银杏 Ginkgo（学习・读书）：安静、缓慢、一圈圈年轮
// =====================================================================
// 12/10：银杏完全改为图鉴 v3.2 版（lib_v3/flora_v3_2.js 的 GENUS.Ginkgo），规则和 4 个种的参数原样搬过来
const GK = {
  base: { L: 16, tw: 1.5, trop: .3, btrop: .05, ba: 52, D: 1, bL: 11, bmax: 5, ls: 8, lp: 50, leaf: '#7aa04a', stem: '#6b5a48' },
  people: { L: 10, tw: 1.3, trop: .2, btrop: .1, ba: 60, D: .6, bL: 8, bmax: 4, ls: 7, lp: 55, leaf: '#6f9a44', stem: '#6b5a48' },
  time: { L: 20, tw: 1.8, trop: .35, btrop: .02, ba: 40, D: 1.2, bL: 13, bmax: 6, ls: 9, lp: 48, leaf: '#84a852', stem: '#665444' },
  scene: { L: 15, tw: 1.4, trop: .25, btrop: -.05, ba: 70, D: .9, bL: 12, bmax: 5, ls: 8, lp: 58, leaf: '#78a04c', stem: '#6b5a48' },
};
const GK_SEED = ['#e8a83a', '#d89432', '#f2c45a'], GK_FRUIT = '#c4542a', GK_DORM = '#e2b81e', GK_SC = 1.25; // 单位 × 1.25 对齐 v5 画面
const GOLD = ['#e8a83a', '#f2c45a', '#d89432', '#f0b840'];
const GF3 = { l: (a, M, tau) => a <= 0 ? 0 : M * (1 - Math.exp(-a / tau)), s: (a, M) => a <= 0 ? 0 : M * a / (a + .6), w: a => .45 + .3 * Math.sqrt(Math.max(0, a)) };
const hr3 = (...xs) => { let h = 2166136261; for (const x of xs) { h ^= (x * 2654435761) >>> 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } return (h >>> 0) / 4294967296; };
const FAN3 = [[0, 0], [.35, .18], [.7, .42], [.92, .5], [1, .3], [1.02, .1], [.86, 0], [1.02, -.1], [1, -.3], [.92, -.5], [.7, -.42], [.35, -.18]];
function T3v(base) { // v2.4.9 / v3 的 3D 海龟
  let s = { p: base, H: [0, 1, 0], L: [-1, 0, 0], U: [0, 0, 1] }; const st = [], out = [];
  const rot = (ax, deg, a, b) => { const an = deg * D2R; s[a] = rotAxis(s[a], s[ax], an); s[b] = rotAxis(s[b], s[ax], an); };
  const t = {
    out,
    F(len, w, part = 'stem', ci = 0) { if (len <= 0) return t; const q = add(s.p, mul(s.H, len)); out.push({ k: 'L', a: s.p, b: q, w, part, ci }); s.p = q; return t; },
    f(len) { s.p = add(s.p, mul(s.H, len)); return t; },
    at(p) { s.p = p; return t; }, reset() { Object.assign(s, { H: [0, 1, 0], L: [-1, 0, 0], U: [0, 0, 1] }); return t; },
    yaw(d) { rot('U', d, 'H', 'L'); return t; }, pitch(d) { rot('L', d, 'H', 'U'); return t; }, roll(d) { rot('H', d, 'L', 'U'); return t; },
    bend(e) { if (!e) return t; const H = norm(add(s.H, mul(UP, e))), d = dot(s.L, H), L = norm(sub(s.L, mul(H, d))); s.H = H; s.L = L; s.U = cross(H, L); return t; },
    push() { st.push({ ...s }); return t; }, pop() { s = st.pop(); return t; },
    poly(shape, size, part = 'leaf', ci = 0) { if (size > .25) out.push({ k: 'P', pts: shape.map(([x, y]) => add(add(s.p, mul(s.H, x * size)), mul(s.L, y * size))), H: s.H, L: s.L, part, ci }); return t; },
    dot(r, part = 'flower', ci = 0) { if (r > .2) out.push({ k: 'D', p: s.p, r, H: s.H, part, ci }); return t; },
  };
  return t;
}
// 生长（v3.2 原样）：每次记录主干长 2 节；侧枝在长出 D 次记录后抽出；短枝簇生 3 + 叶数 片扇形叶
function gkGrow(t, p, U, A, seed) {
  let phy = 0, last = -1;
  const spur = (a, K, hl, id) => {
    const nl = 3 + K;
    for (let q = 0; q < nl; q++) t.push().roll(q * 360 / nl + id * 23).pitch(p.lp + (hr3(seed, id, q) - .5) * 20).F(GF3.s(a, p.ls) * .45, .25, 'leaf', q).poly(FAN3, GF3.s(a, p.ls), 'leaf', q).pop();
    if (hl) for (let q = 0; q < 2; q++) t.push().roll(q * 180 + 40).pitch(120).F(4, .25, 'stem').dot(2.2, 'flower', q).pop();
  };
  const branch = (age, id, K) => {
    const m = Math.min(p.bmax, Math.ceil(age * 1.5));
    for (let j = 0; j < m; j++) {
      const a = age - j / 1.5; if (a <= 0) break;
      t.yaw((hr3(seed, id, j, 5) - .5) * 16).F(GF3.l(a, p.bL, 1.5), Math.max(.35, GF3.w(a) * .55)).bend(p.btrop);
      t.push().roll(j * 137.5).pitch(40); spur(a, K, false, id * 9 + j); t.pop();
    }
    spur(age, K, false, id * 9 + 99);
  };
  U.forEach((Uk, k) => {
    const a0 = A[k]; if (a0 <= 0) return; last = k;
    const K = Uk.leafK || 1, nb = Math.max(1, Uk.branchK || 1);
    for (let j = 0; j < 2; j++) {
      const a = a0 - j / 2; if (a <= 0) break; const id = k * 8 + j;
      t.yaw((hr3(seed, id, 1) - .5) * 8).pitch((hr3(seed, id, 2) - .5) * 8);
      t.F(GF3.l(a, p.L, 1.5), GF3.w(a) * p.tw).bend(p.trop);
      phy += 137.5;
      t.push().roll(phy).pitch(55); spur(a, K, Uk.bloom && j === 1, id); t.pop();
      for (let q = 0; q < nb; q++) if (a > p.D) { t.push().roll(phy + 90 + q * 360 / nb).pitch(p.ba); branch(a - p.D, id * 4 + q, K); t.pop(); }
    }
  });
  if (last >= 0) { spur(A[last], U[last].leafK || 1, false, 999); if (U[last].fruit) t.dot(3, 'fruit'); }
}
function fan(q, d, s, color, ground) { // 地面落叶用的扇形叶
  const side = hside(d), p1 = add(q, mul(d, 0.4 * s)), R0 = 0.6 * s, out = [p1];
  for (let k = 0; k <= 14; k++) { const ps = (-50 + 100 * k / 14), r = R0 * (1 - 0.22 * Math.exp(-Math.pow(ps / 8, 2))); const a = ps * D2R; out.push(add(p1, add(mul(d, Math.cos(a) * r), mul(side, Math.sin(a) * r)))); }
  let nr = norm(cross(d, side)); if (nr[1] < 0) nr = mul(nr, -1);
  return { kind: 'leaf', mid: [q, p1, add(p1, mul(d, 0.45 * s))], outline: out, normal: nr, ground: !!ground, color, fill: ground ? color : undefined };
}
const Ginkgo = {
  key: 'Ginkgo', enjoySp: 'time', act: 'study', num: '06', actName: '学习・读书', zh: '银杏属', latin: 'Ginkgo',
  order: ['base', 'people', 'time', 'scene'],
  sp: {
    base: { name: 'Ginkgo biloba', zh: '银杏', item: '读书', photo: 'Ginkgo biloba' },
    people: { name: "Ginkgo biloba 'Mariken'", zh: '矮性品种', item: '上课', photo: "Ginkgo biloba 'Mariken'" },
    time: { name: "Ginkgo biloba 'Kazimierz Wielki'", zh: '品种', item: '自学', photo: "Ginkgo biloba 'Kazimierz Wielki'" },
    scene: { name: "Ginkgo biloba 'Leda'", zh: '品种', item: '讲座', photo: "Ginkgo biloba 'Leda'" },
  },
  shoot(base, sp, R, o) {
    const S = GK[sp], a = o.a ?? 3, p = o.p ?? 3, bloom = o.bloom ?? 'open', f = o.fade || 0;
    // v5 → v3.2 记录：n = 记录次数，A[k] = n − k；branchK = 1 + ⌊(p − 1)/2⌋；高光 → 最后一次记录挂种子，n ≥ 4 时顶端结果
    const n = Math.max(1, Math.min(6, Math.round(a * (o.hScale ?? 1)))), A = [], U = [];
    for (let k = 0; k < n; k++) { A.push(n - k); U.push({ leafK: o.leafK || 1, branchK: 1 + Math.floor((p - 1) / 2), bloom: bloom === 'open' && k === n - 1, fruit: bloom === 'open' && k === n - 1 && n >= 4 }); }
    const t = T3v([0, 0, 0]), seed = Math.floor(R() * 1e6); t.roll(R() * 360); gkGrow(t, S, U, A, seed);
    const P = v => add(base, mul(v, GK_SC));
    const leafCol = o.dried ? '#a8864a' : o.leafColor ? o.leafColor : mix(S.leaf, GK_DORM, f);
    const stemCol = o.dried ? '#7a6248' : mix(S.stem, '#9a8a3a', f * 0.5);
    const prims = []; let top = base;
    for (const e of t.out) {
      if (e.k === 'L') { if (e.part === 'leaf') continue; prims.push({ kind: 'stem', pts: [P(e.a), P(e.b)], color: stemCol, w: Math.max(0.3, e.w * 0.62) }); }
      else if (e.k === 'P') {
        const pts = e.pts.map(P), c = mul(pts.reduce((s, v) => add(s, v), [0, 0, 0]), 1 / pts.length);
        let nr = norm(cross(e.H, e.L)); if (nr[1] < 0) nr = mul(nr, -1);
        prims.push({ kind: 'leaf', mid: [pts[0], c, pts[6]], outline: pts, normal: nr, color: mix(leafCol, '#a9c66a', hr3(e.ci, pts.length, Math.round(c[0] * 10)) * 0.25 * (1 - f)) });
        if (pts[3][1] > top[1]) top = pts[3];
      } else if (e.k === 'D') prims.push({ kind: 'floret', ftype: 'dot', c: P(e.p), n: e.H, size: e.r * GK_SC * 0.9, color: e.part === 'fruit' ? GK_FRUIT : GK_SEED[e.ci % 3] });
    }
    const tp = add(top, [0, 2, 0]);
    return { prims, anchor: { top: tp, headTop: tp, sp } };
  },
  ground(pos, R, o) { // 落叶：R → [ /(137.5°·i) f(3 + 3u) {Fan}_地 ]^(3–5)
    const prims = [], sz = o.size ?? 1, k = 3 + Math.floor(R() * 3), col = o.fill || '#8fae5a';
    for (let i = 0; i < k; i++) { const a = i * 137.5 * D2R + R(), r = (3 + 3 * R()) * sz; prims.push(fan(add(pos, [Math.cos(a) * r, 0.2, Math.sin(a) * r]), dirFrom(UP, R() * TAU, 84 * D2R, [1, 0, 0]), 8 * sz, mix(col, '#c9b45a', R() * 0.3), true)); }
    return prims;
  },
  single: () => ({ a: 5 }),
  main: { c: 30, phi0: 100, idx: { 6: 'base', 9: 'people', 12: 'time', 15: 'scene' }, a: { base: 5, people: 5, time: 5, scene: 5 } },
  ax2Spread: 1.5, ax2PeakA: 5, ax2Others: [5, 5, 4.6], // 植物群图鉴：最密处 4 种树都长成，才看得出形态差别；树冠大，丛间距放宽
  seed: 'Ginkgo', seedCol: ['#e8a83a', '#a8742a'],
  axisS: 1.15,
  desc: '单主轴的小树（同图鉴 v3.2）。每次记录主干长 2 节、变粗一圈（像年轮）；长出一段时间后抽出侧枝，枝上的短枝簇生扇形叶。高光时短枝挂银杏果，休眠时叶变黄。',
  rows: () => [
    ['ω / 主干', 'ω：A　A → ( F(ℓ) [ ∧β B ] S )<sup>2</sup> A；每次记录主干长 2 节，干宽 w(a) = 0.45 + 0.3√a 累积（年轮）'],
    ['S 短枝', 'S → [ /(360°·q/n) &(lp ± 10°) F(0.45s) {Fan(s)} ]<sub>q</sub>，n = 3 + 叶数；扇形叶前缘中间缺刻'],
    ['B 侧枝', '主干那一节长出 D 次记录后抽出，枝数 = 1 + ⌊(p − 1)/2⌋；B → ( F(ℓ<sub>b</sub>) [ /(137.5°·j) &(40°) S ] )<sup>m</sup>，m = min(bmax, ⌈1.5a⌉)'],
    ['生长', 'ℓ(a) = L(1 − e<sup>−a/1.5</sup>)，s(a) = ls·a/(a + 0.6)；记录 n = round(a)，A<sub>k</sub> = n − k'],
    ['高光・休眠', '高光：最后一次记录的短枝挂 2 颗种子，n ≥ 4 时顶端结果；休眠：叶 mix(c, #e2b81e, fade)'],
    ...['base', 'people', 'time', 'scene'].map(k => [`${Ginkgo.sp[k].item}`, `L = ${GK[k].L}，tw = ${GK[k].tw}，ba = ${GK[k].ba}°，bL = ${GK[k].bL}，ls = ${GK[k].ls}，D = ${GK[k].D}`]),
  ],
  tradeoff: [['形态要点', '只有一根主干往上长，侧枝短而斜；叶不是一片片挂在枝上，而是一簇簇长在短枝上。'], ['要注意', '高度跟记录次数走：同样记录次数下，自学（L = 20）最高，上课（L = 10，矮性品种）最矮。']],
  common: ['ω : G(0)　G(i) → +(137.5°) [ f(c√i) X(i) ] G(i+1)', 'X ∈ { R, S<sub>j</sub> }　R → 落叶', 'A → ( F(ℓ) [ ∧β B ] S )² A', 'ℓ(a) = L(1 − e^(−a/1.5))　s(a) = ls·a/(a + 0.6)'],
  spLines: Object.fromEntries(['base', 'people', 'time', 'scene'].map(k => [k, [`L = ${GK[k].L}，tw = ${GK[k].tw}，ba = ${GK[k].ba}°，bL = ${GK[k].bL}，ls = ${GK[k].ls}`, `D = ${GK[k].D}，bmax = ${GK[k].bmax}，lp = ${GK[k].lp}°，trop = ${GK[k].trop}`]])),
};

// =====================================================================
// 07 紫萁 Osmunda（手作・创作）：卷着的嫩芽慢慢打开
// =====================================================================
const OS = { // 12/11：叶片 = v2 图鉴的复叶（ABOP 图 5.11）；D = 顶端延迟（几回羽状），RR = 节间伸长率，dl = 分枝角
  base: { L: 105, tilt: 28, pin: 11, pw: 0.16, fert: 'separate', sp: '#8a4a26', leaf: '#5d8a3a', D: 2, RR: 1.25, n: 12, dl: 45 },   // 紫萁：二回羽状
  people: { L: 120, tilt: 22, pin: 12, pw: 0.16, fert: 'middle', sp: '#6e3e22', leaf: '#5a8a40', D: 1, RR: 1.5, n: 9, dl: 50 },  // 绒蕨萁：一回，中段是孢子叶
  time: { L: 135, tilt: 30, pin: 9, pw: 0.2, fert: 'tip', sp: '#a3642e', leaf: '#6a923e', D: 3, RR: 1.16, n: 14, dl: 42 },      // 欧紫萁：三回，最细
  scene: { L: 90, tilt: 26, pin: 11, pw: 0.09, fert: 'separate', sp: '#7a4426', leaf: '#4e7e3a', D: 1, RR: 1.5, n: 9, dl: 36 },  // 狭叶紫萁：一回，分枝角小 → 更窄
};
// ABOP 图 5.11 复叶：ω：A(0)　A(d)：d > 0 → A(d − 1)；d = 0 → F(1) [+A(D)] [−A(D)] F(1) A(0)　F(a) → F(a·R)
// 推到第 n 代，在叶面的二维平面里用海龟画；太细的枝（< 叶长 2%）和太小的叶尖不画（v2 里它们本来就小于 1 像素）
const ABOP511 = new Map();
function abop511(S) {
  const key = S.D + '|' + S.RR + '|' + S.n + '|' + S.dl; if (ABOP511.has(key)) return ABOP511.get(key);
  const R = rng(S.D * 131 + S.n * 7 + 3); let str = [['A', 0]];
  for (let g = 0; g < S.n; g++) { const o = []; for (const m of str) { if (m[0] === 'A') { if (m[1] > 0) o.push(['A', m[1] - 1]); else if (R() < .12) o.push(['F', 1], ['['], ['+'], ['A', S.D], [']'], ['F', 1], ['A', 0]); else o.push(['F', 1], ['['], ['+'], ['A', S.D], [']'], ['['], ['-'], ['A', S.D], [']'], ['F', 1], ['A', 0]); } else if (m[0] === 'F') o.push(['F', m[1] * S.RR]); else o.push(m); } str = o; }
  const dl = S.dl * D2R, paths = [], tips = []; let x = 0, y = 0, a = Math.PI / 2, cur = [[0, 0]], lastF = 1, depth = 0; const st = [];
  for (const m of str) {
    if (m[0] === 'F') { x += Math.cos(a) * m[1]; y += Math.sin(a) * m[1]; cur.push([x, y]); lastF = m[1]; }
    else if (m[0] === '+') a += dl; else if (m[0] === '-') a -= dl;
    else if (m[0] === '[') { st.push([x, y, a, cur, lastF]); depth++; cur = [[x, y]]; }
    else if (m[0] === ']') { if (cur.length > 1) paths.push({ pts: cur, depth }); [x, y, a, cur, lastF] = st.pop(); depth--; }
    else if (m[0] === 'A') tips.push({ x, y, a, s: lastF, depth });
  }
  if (cur.length > 1) paths.push({ pts: cur, depth: 0 });
  const Y = Math.max(...paths.flatMap(p => p.pts.map(q => q[1]))), len = p => p.pts.reduce((t, q, i) => i ? t + Math.hypot(q[0] - p.pts[i - 1][0], q[1] - p.pts[i - 1][1]) : 0, 0);
  const keep = paths.filter(p => len(p) >= .015 * Y).map(p => ({ pts: p.pts.map(([u, v]) => [u / Y, v / Y]), depth: p.depth }));
  const tk = tips.map(t => ({ x: t.x / Y, y: t.y / Y, a: t.a, s: .032 })); // 叶尖的小叶：和 v2 一样，每个顶端一片固定大小的小叶
  const out = { paths: keep, tips: tk }; ABOP511.set(key, out); return out;
}
const FIDDLE = '#8b8a4a';
function crozier(prims, end, e1, rest, color, w = 1) {
  const ax = hside(e1); let e2 = norm(cross(ax, e1)); if (e2[1] > 0) e2 = mul(e2, -1);
  const rho0 = rest / (TAU * 1.2), C = add(end, mul(e2, rho0)), pts = [];
  for (let i = 0; i <= 24; i++) { const th = 2.4 * Math.PI * i / 24, r = rho0 * (1 - th / (3 * Math.PI)); pts.push(add(C, mul(add(mul(e2, -Math.cos(th)), mul(e1, Math.sin(th))), r))); }
  prims.push({ kind: 'stem', pts, color, w });
  return pts;
}
function frond(prims, base, d0, len, u, S, R, T, mode, colOverride) {
  // 12/11：一片叶 = ABOP 图 5.11 的复叶（v2 图鉴的画法），沿着向下弯的叶轴铺开；没完全展开（u < 1）时只画下半段，顶端是卷芽
  const su = Math.max(1, u * len), axis = arc(base, d0, len, 16, mul(DOWN, 0.3 * u)), cut = Math.min(1, u);
  const lc = colOverride || T.lf(leafFill(S.leaf)), rim = T.lf(mix(S.sp, '#d08a4a', .5)), rach = T.lf('#5d7a3a');
  const L5 = abop511(S.lod ? { ...S, n: Math.max(4, S.n - S.lod) } : S), map = // S.lod：Liflora 里少推几代（画面小，细节本来就看不见）
    (q, sc = 1) => { const t = Math.min(1, q[1] / cut), P = at(axis, t), sd = hside(dirAt(axis, t)); return add(P, mul(sd, q[0] * len * sc)); };
  for (const p of L5.paths) { if (p.pts[0][1] > cut) continue; const pts = p.pts.filter(q => q[1] <= cut + .02).map(q => map(q)); if (pts.length > 1) prims.push({ kind: 'stem', pts, color: rach, w: p.depth ? .35 : .55, thin: p.depth > 0 }); }
  for (const t of L5.tips) {
    if (t.y > cut) continue;
    const P = map([t.x, t.y]), d = norm(add(mul(dirAt(axis, Math.min(1, t.y / cut)), Math.sin(t.a)), mul(hside(dirAt(axis, Math.min(1, t.y / cut))), Math.cos(t.a)))), ll = Math.max(1.2, t.s * len);
    const fert = mode === 'full' || (mode === 'middle' && t.y > .3 && t.y < .55) || (mode === 'tip' && t.y > .68);
    if (fert) { prims.push({ kind: 'floret', ftype: 'sorus', c: P, n: UP, size: Math.max(1.2, ll * .55), color: T.fl(mix(S.sp, '#c08a4a', R() * 0.3)), rot: R() * TAU }); continue; }
    const side = norm(cross(d, UP)), sv = Math.hypot(...side) < .1 ? [1, 0, 0] : side;
    const mid = [0, .5, 1].map(f => add(P, mul(d, ll * f))); prims.push(ribbon(mid, sv, tt => .4 * ll * Math.sin(Math.PI * (.08 + .92 * tt)), { color: mix(lc, rim, .3) })); // 小叶：一片（v2 是叶色混一点暖色）
  }
  let tipPts = axis.slice(0, Math.max(2, Math.round(16 * cut) + 1));
  if (u < 0.98) tipPts = crozier(prims, tipPts[tipPts.length - 1], dirAt(axis, cut), (1 - u) * len, T.lf(FIDDLE), 1.1);
  return tipPts.concat(axis);
}
const Osmunda = {
  key: 'Osmunda', act: 'craft', num: '07', actName: '手作・创作', zh: '紫萁属', latin: 'Osmunda',
  order: ['base', 'people', 'time', 'scene'],
  sp: {
    base: { name: 'Osmunda japonica', zh: '紫萁', item: '画画', photo: 'Osmunda japonica' },
    people: { name: 'Osmunda claytoniana', zh: '绒蕨萁', item: '手工', photo: 'Osmunda claytoniana' },
    time: { name: 'Osmunda regalis', zh: '欧紫萁', item: '编织', photo: 'Osmunda regalis' },
    scene: { name: 'Osmunda lancea', zh: '狭叶紫萁', item: '乐器', photo: 'Osmunda lancea' },
  },
  shoot(base, sp, R, o) {
    const S = OS[sp], T = tints(o), a = o.a ?? 3, p = o.p ?? 3, bloom = o.bloom ?? 'open', prims = [];
    const ell = growth(o, S.L), nf = 2 + Math.floor(p / 2), az0 = R() * TAU, open = bloom === 'open' || bloom === 'dried'; // 12/11：复叶本身就很密 → 一株的叶数 3 + p → 2 + ⌊p/2⌋
    const S2 = o.lod ? { ...S, lod: o.lod } : S;
    let best = base, bs = -1e9; const track = pts => pts.forEach(q => { const sc = q[1] - 0.8 * Math.hypot(q[0] - base[0], q[2] - base[2]); if (sc > bs) { bs = sc; best = q; } });
    let fertN = 0; // v5.12：★ 一个 = 孢子叶一片
    for (let k = 0; k < nf; k++) {
      const u = bloom === 'bud' ? 0.35 + 0.1 * R() : Math.min(1, 0.3 + a / 3);
      const d0 = dirFrom(UP, az0 + 137.5 * k * D2R, (S.tilt + 8 * (k % 3)) * D2R, [1, 0, 0]);
      const mode = open && k % 2 === 0 && (S.fert === 'middle' || S.fert === 'tip') && (o.nFruit == null || fertN++ < o.nFruit) ? S.fert : 'none';
      track(frond(prims, base, d0, ell * (0.85 + 0.15 * R()), u, S2, R, T, mode));
    }
    if (open && S.fert === 'separate') for (let k = 0; k < (o.nFruit == null ? 1 + (p >= 3 ? 1 : 0) : Math.min(4, o.nFruit)); k++) track(frond(prims, base, dirFrom(UP, R() * TAU, 10 * D2R, [1, 0, 0]), 0.8 * ell, 1, S2, R, T, 'full'));
    const top = add(best, [0, 2, 0]);
    return { prims, anchor: { top, headTop: top, sp } };
  },
  ground(pos, R, o) { // 幼芽：2–3 个卷芽 + 2 片小叶
    const prims = [], sz = o.size ?? 1, k = 2 + Math.floor(R() * 2), T = tints({});
    for (let i = 0; i < k; i++) { const P = add(pos, [(R() - 0.5) * 6 * sz, 0, (R() - 0.5) * 6 * sz]); const st = arc(P, dirFrom(UP, R() * TAU, 15 * D2R, [1, 0, 0]), 5 * sz, 4); prims.push({ kind: 'stem', pts: st, color: o.fill ? mix(o.fill, FIDDLE, 0.4) : FIDDLE, w: 0.9 }); crozier(prims, st[st.length - 1], dirAt(st, 1), 9 * sz, o.fill ? mix(o.fill, FIDDLE, 0.4) : FIDDLE, 1); }
    for (let i = 0; i < 2; i++) frond(prims, pos, dirFrom(UP, R() * TAU, 60 * D2R, [1, 0, 0]), 16 * sz, 1, { ...OS.base, pin: 5, n: 8, lod: o.lod || 0 }, R, T, 'none', o.fill || '#6f9a52');
    return prims;
  },
  single: () => ({ a: 3 }),
  main: { c: 24, phi0: 100, idx: { 6: 'base', 9: 'people', 12: 'time', 15: 'scene' } },
  seed: 'Osmunda', seedCol: ['#8a4a26', '#5e3018'],
  axisS: 1.4,
  desc: '卷着的嫩芽一点点打开，像作品慢慢成形。每片叶是 v2 图鉴的复叶（ABOP 图 5.11）：主轴每长一节就向两侧分出小轴，小轴等 D 代以后也照样分下去。舒展度 u 跟着记录数增加，没打开的部分卷成螺旋；高光时长出褐色的孢子叶。',
  rows: () => [
    ['R 幼芽', 'R → [ F(5) @卷(9) ]<sup>2–3</sup> [ &(60°) W(16, u = 1) ]<sup>2</sup>'],
    ['S<sub>j</sub> 叶丛', 'S<sub>j</sub> → [ /(137.5°·k) &(τ<sub>j</sub> + 8°(k mod 3)) W(ℓ<sub>k</sub>) ]<sub>k</sub>，k &lt; 2 + ⌊p/2⌋，ℓ<sub>k</sub> = ℓ(0.85–1)'],
    ['W 舒展', 'u = min(1, 0.3 + a/3)；未开的 (1 − u)ℓ 卷成 ρ(θ) = ρ<sub>0</sub>(1 − θ/3π)，θ ≤ 2.4π'],
    ['W 复叶', 'ABOP 图 5.11：ω：A(0)　A(d)：d &gt; 0 → A(d − 1)；d = 0 → F(1) [+A(D)] [−A(D)] F(1) A(0)　F(a) → F(a·R)；每个顶端 A 一片小叶'],
    ...['base', 'people', 'time', 'scene'].map(k => [`${Osmunda.sp[k].item} ${Osmunda.sp[k].zh}`, `D = ${OS[k].D}，R = ${OS[k].RR}，n = ${OS[k].n}，δ = ${OS[k].dl}°，L = ${OS[k].L}；孢子叶：${({ separate: '中央另长 1–2 片', middle: '叶中段 0.25–0.5', tip: '叶端 ≥ 0.68' })[OS[k].fert]}`]),
  ],
  tradeoff: [['形态要点', '「开花」= 褐色孢子囊群：紫萁・狭叶紫萁是单独的孢子叶，绒蕨萁在叶中段，欧紫萁在叶端。'], ['要注意', '积累中的几株用 u &lt; 0.45 的卷芽表示；卷芽是一笔螺旋线，手绘时可以加绒毛。']],
  common: ['ω : G(0)　G(i) → +(137.5°) [ f(c√i) X(i) ] G(i+1)', 'X ∈ { R, S<sub>j</sub> }　R → 卷芽 + 小叶', 'S<sub>j</sub> → [ /(137.5°·k) &(τ<sub>j</sub>) W(ℓ<sub>k</sub>) ]<sub>k</sub>，k &lt; 2 + ⌊p/2⌋；W = ABOP 图 5.11 复叶', 'ℓ = L<sub>j</sub>(1 − e^(−a/1.6))　u = min(1, 0.3 + a/3)'],
  spLines: Object.fromEntries(['base', 'people', 'time', 'scene'].map(k => [k, [`W：A(d) → … F(1)[+A(D)][−A(D)]F(1)A(0)，D = ${OS[k].D}，R = ${OS[k].RR}，n = ${OS[k].n}`, `孢子叶：${({ separate: '中央 1 + [p ≥ 3] 片，羽片 × 0.45', middle: 'j/n ∈ [0.25, 0.5)', tip: 'j/n ≥ 0.68' })[OS[k].fert]}`]])),
};

// =====================================================================
// 08 芒 Miscanthus（与自然相处）：从一点向四方弯出的丛生草，秋天的穗
// =====================================================================
const MS = {
  base: { L: 150, lw: 1.9, nr: 10, droop: 0.5, pl: '#e8dcc0', pl2: '#c9a98a', leaf: '#6f8f4e', tuft: true },
  people: { L: 115, lw: 1.7, nr: 8, droop: 1.3, pl: '#e2c98c', pl2: '#c8a050', leaf: '#7a9452', tuft: true },
  time: { L: 185, lw: 2.2, nr: 14, droop: 0.4, pl: '#e6d8c8', pl2: '#d9b0a8', leaf: '#5f8a48', tuft: true },
  scene: { L: 160, lw: 1.8, nr: 12, droop: 0.3, pl: '#f4f0e6', pl2: '#d8d0bc', leaf: '#77924f', tuft: false },
};
function grassLeaf(prims, P, d0, len, w, color, bend = 1.6) {
  const mid = arc(P, d0, len, 14, mul(DOWN, bend)).map(q => [q[0], Math.max(q[1], P[1] - P[1] + 0.3), q[2]]);
  prims.push(ribbon(mid, hside(d0), t => w * Math.pow(1 - t, 0.8) * Math.min(1, 6 * t) + 0.05, { color }));
}
const Miscanthus = {
  key: 'Miscanthus', enjoySp: 'time', act: 'animal', num: '08', actName: '与自然相处', zh: '芒属', latin: 'Miscanthus',
  order: ['base', 'people', 'time', 'scene'],
  sp: {
    base: { name: 'Miscanthus sinensis', zh: '芒', item: '花草', photo: 'Miscanthus sinensis' },
    people: { name: 'Miscanthus nepalensis', zh: '尼泊尔芒', item: '露营', photo: 'Miscanthus nepalensis' },
    time: { name: 'Miscanthus floridulus', zh: '五节芒', item: '观鸟', photo: 'Miscanthus floridulus' },
    scene: { name: 'Miscanthus sacchariflorus', zh: '荻', item: '宠物', photo: 'Miscanthus sacchariflorus' },
  },
  shoot(base, sp, R, o) {
    const S = MS[sp], T = tints(o), p = o.p ?? 3, bloom0 = o.bloom ?? 'open', prims = [];
    const ell = growth(o, S.L), lc = T.lf(leafFill(S.leaf)), az0 = R() * TAU;
    let best = add(base, [0, 0.45 * ell, 0]);
    if (S.tuft) {
      const n = 10 + 3 * p;
      for (let i = 0; i < n; i++) { const tl = (10 + 60 * Math.pow(i / n, 0.7) + R() * 8); grassLeaf(prims, base, dirFrom(UP, az0 + 137.5 * i * D2R, tl * D2R, [1, 0, 0]), 0.7 * ell * (0.6 + 0.4 * R()), S.lw, T.lf(mix(lc, '#b9cf86', R() * 0.25)), 1.6 * (0.4 + tl / 90)); }
    }
    const nc = 1 + Math.floor(p / 2);
    for (let c = 0; c < nc; c++) {
      const bloom = (bloom0 === 'open' || bloom0 === 'dried') && o.nFruit != null && c >= o.nFruit ? 'none' : bloom0; // v5.12：★ 一个 = 穗一个
      const P = S.tuft ? add(base, [(R() - 0.5) * 3, 0, (R() - 0.5) * 3]) : add(base, [Math.cos(az0 + c * 2.4) * 8 * c, 0, Math.sin(az0 + c * 2.4) * 8 * c]);
      const h = ell * (1 - 0.1 * c), Hc = dirFrom(UP, az0 + c * 2.4 + 1, (4 + 6 * c) * D2R, [1, 0, 0]);
      const cp = arc(P, Hc, h, 10, mul(hside(Hc), 0.05));
      if (bloom !== 'none' || !S.tuft) prims.push({ kind: 'stem', pts: cp, color: T.lf('#8a9a5a'), w: 0.7, leafy: true }); // v5.18：leafy → Liflora 里穗茎 = 叶丛色
      const leaves = S.tuft ? [0.3, 0.5] : [0.1, 0.18, 0.27, 0.36, 0.46, 0.56];
      if (bloom !== 'none' || !S.tuft) leaves.forEach((t, k) => grassLeaf(prims, at(cp, t), dirFrom(dirAt(cp, t), (az0 + 180 * k) * D2R, 40 * D2R, [1, 0, 0]), (S.tuft ? 0.3 : 0.42) * ell, S.lw * 0.9, lc, 1.3));
      if (bloom === 'none') continue;
      const Tp = cp[cp.length - 1], Ht = dirAt(cp, 1), opn = bloom === 'open' || bloom === 'dried', nr = S.nr + p;
      for (let k = 0; k < nr; k++) {
        const P0 = sub(Tp, mul(Ht, 0.06 * ell * (1 - k / nr))), spread = opn ? 8 + 24 * (k / nr) : 3;
        const rd = dirFrom(Ht, 137.5 * k * D2R, spread * D2R, [1, 0, 0]), rl = (opn ? 0.2 : 0.15) * ell * (0.8 + 0.2 * R());
        const rp = arc(P0, rd, rl, 8, mul(DOWN, opn ? S.droop : 0.1));
        prims.push({ kind: 'stem', pts: rp, color: T.fl(opn ? S.pl2 : '#7d6458'), w: 0.3, bud: !opn }); // v5.18：bud → Liflora 里未开的穗 = 稻草色
        for (let q = 1; q <= 8; q++) { const t = q / 8; prims.push({ kind: 'floret', ftype: 'spike', n: UP, c: add(at(rp, t), [(R() - 0.5) * 0.8, 0, (R() - 0.5) * 0.8]), axis: mul(norm(add(dirAt(rp, t), [0, -0.3, 0])), 2), size: opn ? 3.8 : 2.6, color: opn ? T.fl(mix(S.pl, S.pl2, R() * 0.5)) : T.fl('#8b6f62'), rot: 0, bud: !opn }); }
        rp.forEach(q => { if (q[1] > best[1]) best = q; });
      }
    }
    return { prims, anchor: { top: best, headTop: best, sp } };
  },
  ground(pos, R, o) { // 小草丛：R → [ /(137.5°·i) &(25–60°) {L_lin} ]^(5–7)
    const prims = [], sz = o.size ?? 1, k = 5 + Math.floor(R() * 3), az0 = R() * TAU;
    for (let i = 0; i < k; i++) grassLeaf(prims, pos, dirFrom(UP, az0 + 137.5 * i * D2R, (25 + R() * 35) * D2R, [1, 0, 0]), (14 + R() * 8) * sz, 1.3 * sz, o.fill || mix('#6f9a52', '#9cbf6a', R() * 0.4), 1.2);
    return prims;
  },
  single: () => ({ a: 3, p: 1 }),
  main: { c: 24, phi0: 100, idx: { 6: 'base', 9: 'people', 12: 'time', 15: 'scene' } },
  seed: 'Miscanthus', seedCol: ['#d9c7a0', '#9a8458'],
  axisS: 1.15,
  desc: '从一点向四方弯出的丛生草。叶是细长的带，向外拱成弧；秋天抽出花茎，顶端一束散开的穗。人越多，花茎越多。荻不成丛，花茎沿地下茎分散长出。',
  rows: () => [
    ['R 小草丛', 'R → [ /(137.5°·i) &(25–60°) {L<sub>lin</sub>} ]<sup>5–7</sup>，叶长 (14–22)·size'],
    ['S<sub>j</sub> 草丛', 'S<sub>j</sub> → [ /(137.5°·i) &(10° + 60°(i/n)<sup>0.7</sup>) {L<sub>lin</sub>} ]<sub>i</sub>，n = 10 + 3p；叶弯 d(t) = d<sub>0</sub> − 1.6(0.4 + θ/90°)t²ŷ'],
    ['花茎', '[ f(c) F(ℓ(1 − 0.1c)) I<sub>j</sub> ]<sub>c</sub>，c &lt; 1 + ⌊p/2⌋；L<sub>lin</sub>：W(t) = w(1 − t)<sup>0.8</sup>·min(1, 6t)'],
    ['I 穗', 'I<sub>j</sub> → [ /(137.5°·k) &(8° + 24°k/n<sub>r</sub>) R(0.2ℓ) ]<sub>k</sub>，k &lt; n<sub>r</sub> + p；R → ( F(ℓ<sub>r</sub>/8) K<sub>s</sub> )<sup>8</sup>，下垂 g<sub>j</sub>；未开：&(3°)，紫褐'],
    ...['base', 'people', 'time', 'scene'].map(k => [`${Miscanthus.sp[k].item} ${Miscanthus.sp[k].zh}`, `L = ${MS[k].L}，n<sub>r</sub> = ${MS[k].nr}，g = ${MS[k].droop}，叶宽 ${MS[k].lw}，穗 ${MS[k].pl}${MS[k].tuft ? '' : '；无叶丛，叶在茎上互生，花茎间距 8'}`]),
  ],
  tradeoff: [['形态要点', '穗是一束细枝＋沿枝排列的小穗片；尼泊尔芒 g = 1.3，穗向下垂，颜色偏金。'], ['要注意', '穗的颜色接近白色，透明底上要放在有色背景上检查。']],
  common: ['ω : G(0)　G(i) → +(137.5°) [ f(c√i) X(i) ] G(i+1)', 'X ∈ { R, S<sub>j</sub> }　R → [ &(25–60°){L<sub>lin</sub>} ]<sup>5–7</sup>', 'S<sub>j</sub> → [ /(137.5°·i) &(θ<sub>i</sub>) {L<sub>lin</sub>} ]<sub>i</sub> [ F(ℓ) I<sub>j</sub> ]<sub>c</sub>', 'ℓ = L<sub>j</sub>(1 − e^(−a/1.6))　n = 10 + 3p'],
  spLines: Object.fromEntries(['base', 'people', 'time', 'scene'].map(k => [k, [`I → [ /(137.5°·k) &(8° + 24°k/n<sub>r</sub>) R(0.2ℓ) ]<sub>k</sub>，n<sub>r</sub> = ${MS[k].nr} + p`, `L = ${MS[k].L}，下垂 g = ${MS[k].droop}${MS[k].tuft ? '' : '，无叶丛'}`]])),
};

// ---------- 芽（12/10 植物群图鉴「产生兴趣」「再开」）----------
// 胚轴 + 一对子叶：k < 0.55 时顶端还弯成钩、子叶合着；k → 1 子叶摊开，k ≥ 0.9 中间冒出一对小真叶
function seedling(base, R, k = 1, o = {}) {
  const prims = [], col = o.color || '#8cbf5a', h = 9 + 17 * k, hook = Math.max(0, 1 - k * 1.8), n = 12;
  let p = base, phi = 0; const pts = [base];
  for (let i = 1; i <= n; i++) { const t = i / n; phi = hook * Math.PI * Math.pow(Math.max(0, (t - 0.45) / 0.55), 1.4); p = add(p, [Math.sin(phi) * h / n, Math.cos(phi) * h / n, 0]); pts.push(p); }
  prims.push({ kind: 'stem', pts, color: mix(col, '#4f7d47', 0.35), w: 0.8 });
  const dTop = [Math.sin(phi), Math.cos(phi), 0];
  if (hook > 0.3) { for (const sg of [-1, 1]) prims.push(leafPrim(p, dTop, sg * Math.PI / 2, 16 * D2R, 6.5, 2.8, [0, 0, 1], { droop: 0, color: col })); }
  else {
    const az0 = 0.5 + R() * 0.5;
    for (const off of [0, Math.PI]) prims.push(leafPrim(p, UP, az0 + off, (66 + 10 * hook) * D2R, 9 + 5 * k, 4.4 + 1.6 * k, [1, 0, 0], { droop: 14 * D2R, color: col }));
    if (k >= 0.9) for (const off of [0, Math.PI]) prims.push(leafPrim(add(p, [0, 0.8, 0]), UP, az0 + Math.PI / 2 + off, 38 * D2R, 6.5, 2.2, [1, 0, 0], { droop: 10 * D2R, color: mix(col, '#4a7843', 0.45) }));
  }
  return { prims, anchor: { headTop: add(p, [0, 4, 0]) } };
}

// 竹笋（v5.16：图鉴批注「竹笋呢？」→ 画成一眼看得出的笋）：圆锥 = 3 层三角形的箨，从下往上一层层包住，左右交错，尖端一片小叶
function bambooShoot(base, R, k = 1) {
  const prims = [], h = 12 + 20 * k, w = 4.2 + 3.4 * k, cols = ['#8a6a3c', '#a5834a', '#7d8f3e'];
  const tri = (y0, y1, hw, dx, col) => { const pts = [add(base, [dx - hw, y0, 0.2]), add(base, [dx + hw, y0, 0.2]), add(base, [dx * 0.4, y1, 0.2])]; prims.push({ kind: 'leaf', mid: [pts[0], pts[2], pts[1]], outline: pts, normal: [0, 0, 1], color: col }); };
  tri(0, h, w, 0, cols[0]); // 整个笋的外形（最外一层）
  tri(h * 0.28, h * 0.82, w * 0.62, w * 0.22, cols[1]); // 第二层：偏右
  tri(h * 0.52, h * 1.0, w * 0.36, -w * 0.12, cols[2]); // 第三层：偏左、发绿
  return { prims, anchor: { headTop: add(base, [0, h + 2, 0]) } };
}
// 各属的芽：双子叶植物 → 子叶；竹 → 笋；苔、藻、蕨、芒 → 用它们自己最小的地面元素（原丝体小簇 / 短链 / 卷芽 / 小草叶）
function sprout(G, base, R, k = 1) {
  if (G.key === 'Phyllostachys') return bambooShoot(base, R, k);
  if (['Hydrangea', 'Rhododendron', 'Ginkgo'].includes(G.key)) return seedling(base, R, k);
  return { prims: G.ground(base, R, { size: 0.35 + 0.4 * k }) };
}

// ---------- 通用：G(i) → +(137.5°) [ f(c√i) X(i) ] G(i+1) ----------
function plant(G, items, o) {
  const R = rng(o.seed ?? 7); const prims = []; const anchors = [];
  items.forEach((it, idx) => {
    const i = it.i ?? idx;
    const phi = 137.5 * i * D2R + (o.phi0 ?? 0), rr = (o.c ?? 9) * Math.sqrt(i + (o.i0 ?? 0.5));
    const pos = it.pos || [rr * Math.cos(phi) * (o.squash ?? 1), 0, rr * Math.sin(phi)];
    const base = add(pos, o.offset || [0, 0, 0]);
    if (it.X === 'R') {
      if (it.size == null && o.patchy !== false) {
        if (R() < (o.skip ? o.skip(base) : 0.2)) return; // 12/10：疏密 —— skip(位置) 给出这一处不长的概率
        const sc = o.rScale ?? 1, sz = (0.55 + 0.75 * Math.pow(R(), 2)) * sc; // rScale：植物群图鉴里，年轻的丛叶丛小
        prims.push(...G.ground(base, R, { size: sz, fill: it.fill, lod: it.lod }));
        if (R() < 0.4) { const k = 1 + Math.floor(R() * 2); for (let j = 0; j < k; j++) { const a = R() * TAU, d = (5 + R() * 6) * Math.sqrt(sc); prims.push(...G.ground(add(base, [Math.cos(a) * d, 0, Math.sin(a) * d]), R, { size: (0.35 + R() * 0.25) * sc, fill: it.fill })); } }
      } else prims.push(...G.ground(base, R, { size: it.size ?? 1, fill: it.fill, lod: it.lod, leafK: it.leafK }));
    } else { const b = G.shoot(base, it.sp, R, it); prims.push(...b.prims); anchors.push({ ...b.anchor, id: it.id, base, sp: it.sp }); } // v5.16：anchor 带上根的位置（图鉴第 1 页在植物旁写名字）
  });
  return { prims, anchors };
}

// 12/12：每个属对 ABOP 的引用（图鉴第 1 页「引用」一行）；照搬 / 参照 / 自创 分开写
const CITE = {
 "Vaccinium": [
  "S<sub>j</sub> 灌木、L 叶：ABOP 图 1.25（照搬，v2 图鉴「高山灌木」）",
  "25% 的分枝不长：ABOP 1.7 节（随机 L 系统）",
  "G(i) 地面螺旋：ABOP 式 4.1（Vogel，第 4 章 叶序）"
 ],
 "Phyllostachys": [
  "秆・节・枝：自创（v2 图鉴「竹」）；写法用 ABOP 1.10 节（参数 L 系统）",
  "G(i) 地面螺旋：ABOP 式 4.1（Vogel，第 4 章 叶序）"
 ],
 "Hypnum": [
  "体 B<sub>j</sub>（几何面）：自创（v2 图鉴「苔」，更几何化）",
  "表面小叶的排法、G(i) 地面螺旋：ABOP 式 4.1（Vogel，第 4 章 叶序）"
 ],
 "Hormosira": [
  "细胞链：ABOP 式 1.1（Anabaena catenula，照搬，v2 图鉴「藻」）",
  "G(i) 地面螺旋：ABOP 式 4.1（Vogel，第 4 章 叶序）"
 ],
 "Hydrangea": [
  "花枝、叶：自创（v2 图鉴「伞形花」）",
  "花序的构成：参照 ABOP 3.3 节（花序）；花头上小花的排法：ABOP 第 4 章（137.5° 螺旋）",
  "G(i) 地面螺旋：ABOP 式 4.1（Vogel，第 4 章 叶序）"
 ],
 "Ginkgo": [
  "主干・短枝・侧枝：自创（v2 图鉴里没有银杏）；写法用 ABOP 1.10 节（参数 L 系统）",
  "G(i) 地面螺旋：ABOP 式 4.1（Vogel，第 4 章 叶序）"
 ],
 "Osmunda": [
  "W 复叶：ABOP 图 5.11（照搬，v2 图鉴「シダ」）",
  "卷芽（舒展度 u）：自创",
  "G(i) 地面螺旋：ABOP 式 4.1（Vogel，第 4 章 叶序）"
 ],
 "Miscanthus": [
  "叶丛・花茎・穗：自创；叶、穗的方位角 137.5°：ABOP 第 4 章",
  "G(i) 地面螺旋：ABOP 式 4.1（Vogel，第 4 章 叶序）"
 ]
};
[Vaccinium, Phyllostachys, Hypnum, Hormosira, Hydrangea, Ginkgo, Osmunda, Miscanthus].forEach(G => { G.cite = CITE[G.key]; });
const GENERA = [Vaccinium, Phyllostachys, // 12/11：01 → 越橘（v2 图鉴的高山灌木，ABOP 图 1.25）；冷杉、杜鹃的程序都留着，不再用
   Hypnum, Hormosira, Hydrangea, Ginkgo, Osmunda, Miscanthus];
return { GENERA, plant, seedling, sprout, L, tints };
});
