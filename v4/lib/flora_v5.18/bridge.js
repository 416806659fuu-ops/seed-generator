// flora_v5.16 / bridge.js：v2 画法加 竹秆节环・绣球几何小花（和图鉴一样）。
// flora_v5.10 / bridge.js（12/14：Liflora v3.1.2 —— 8 大类 × 4 具体活动 = 属 × 种；新的具体活动 → 新的 S_j；照片色直接上色：叶从下到上 = 场面色、花果 = ★ 照片的主体色、新叶 = 最新记录的主体色）
// flora_v5.9 / bridge.js（12/13：= v5.8 + 庭院比例尺按属的第一个种算，匍匐的种不再被拉高） — Liflora ↔ 图鉴 v5 的接口（12/10）
// Liflora 的一株（一个活动的全部记录 p.U）→ 图鉴 v5 的生成式 G(i)，形态由 genera.js 决定，颜色换成每次记录的照片色，
// 再变成 3D 的绘制单元，交给 Liflora 自己的透视相机画（对焦、景深、悬停照旧）。
// 浏览器：依次载入 sketch.js、genera.js、bridge.js → window.Flora5Bridge
// 以后改植物形态：只改 genera.js / sketch.js（复制成新版本文件夹再改），图鉴和 Liflora 一起变；这里的对应表也在同一个文件夹里。
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./sketch.js'), require('./genera.js')); else root.Flora5Bridge = factory(root.Flora5Sketch, root.Flora5); })(typeof self !== 'undefined' ? self : this, function (L, F) {
'use strict';
const { add, sub, mul, norm, cross, dot, perp, mix, LIGHT, petal, circlePts, rng } = L;
const GEN = Object.fromEntries(F.GENERA.map(G => [G.key, G]));
const VERSION = 'flora_v5.18'; // 12/17：= v5.17 ＋ ①（庭院）一个种的 p（人数 → 花茎・分枝数）= 这个种到目前为止记录里最多的人数（只增不减；以前 = 最近一次，会从 2 根穗变回 1 根）②芒的穗茎 = 叶丛的颜色（以前 = 照片的蓝茎，和天空背景一样 → 穗像飘在空中）、未开的穗 = 稻草色（以前 = 照片主体色，常是蓝天）。v5.17：12/16：= v5.16 ＋ 苔叶全部一样密・毛茸茸（fluff・fringe），每次记录那一片的间距按种（MOSS_SPREAD）。v5.16： // 12/16：= v5.15 ＋ 图鉴批注（竹 4 种分枝・叶形・秆粗、竹笋；苔 4 种 = 大圆整体・片状水洼・分散・密集；绣球小花 = 几何形）。12/16 Liflora v4.0.11 起也读（bridge 加了竹节环・绣球几何小花）。v5.15：= v5.14 ＋ 01 越橘的种子孔改成半圆。v5.14：= v5.13 ＋ 种子形状 v3（01 尖角倒圆、02 先对称再交错切口、03 圆筒形、08 照草图重画）。v5.13：种子形状 v2。v5.12：= v5.10 ＋ ★ 一个 = 果实（花・孢蒴・穗・孢子叶）一个（nFruit）。03 苔藓的新形状（v5.11）不在这里，等用户确认

// ---------- 1) v5.10：Liflora 的 8 大类 = 图鉴的 8 个属；具体活动 = 属里的种（图鉴每个种的 item） ----------
// 键名沿用 Liflora：hike＝01 挑战自我（登山・徒步・攀岩・滑雪）、party＝05 饮食・分享（聚餐・派对・做饭・烘焙）
// 第二个值 = 还认不出具体活动时用的种。snow / cook 是 v3.1.1 以前的记录（滑雪、做饭），读进来时归到同一属的那个种
const ACT_MAP = {
  hike: ['Vaccinium', 'base'],      // 01 挑战自我：登山 越橘
  ball: ['Phyllostachys', 'base'],  // 02 团队协作运动：足球 桂竹
  move: ['Hypnum', 'people'],       // 03 移动・开拓：散步 灰藓
  water: ['Hormosira', 'base'],     // 04 疗愈活动：看海 海神项链
  party: ['Hydrangea', 'jucan'],    // 05 饮食・分享：聚餐 额绣球
  study: ['Ginkgo', 'base'],        // 06 学习・读书：读书 银杏
  craft: ['Osmunda', 'base'],       // 07 手作・创作：画画 紫萁
  animal: ['Miscanthus', 'base'],   // 08 与自然相处：花草 芒
  snow: ['Vaccinium', 'scene'], cook: ['Hydrangea', 'zuofan'],
  scene: ['Miscanthus', 'base'], other: ['Miscanthus', 'base'],
};
// 大类 → 4 个具体活动（种的键、图鉴里的活动名、种名）。Liflora 的 CLIP 描述按这个表写
const SUBS = Object.fromEntries(['hike', 'ball', 'move', 'water', 'party', 'study', 'craft', 'animal'].map(a => { const G = GEN[ACT_MAP[a][0]]; return [a, G.order.map(k => ({ key: k, item: G.sp[k].item, zh: G.sp[k].zh, latin: G.sp[k].name }))]; }));
// 有高光的记录多长一根花枝：键名是 base/people/time/scene 的属按这次记录的因子选种，绣球按活动定种
function speciesOf(G, sp0, u) {
  const f = u.f || {};
  if (G.sp.people && (f.peopleMax || 0) >= 3) return 'people';
  if (G.sp.scene && (f.newCount || 0) >= 2) return 'scene';
  if (G.sp.time && (f.durationMin || 0) >= 120) return 'time';
  return sp0;
}
// Liflora 里的大小：图鉴里苔是贴地的薄垫、杜鹃是矮灌木，放进 Liflora 的取景框会太小，只在这里放大（图鉴不受影响）
const LIFLORA_K = { Hypnum: 2.0, Rhododendron: 1.3 };
// 记录次数 → 图鉴的 a（单项记录数）：1 次 0.9，5 次 3.1，9 次以上 5（长成）
const aOf = age => Math.min(5, 0.35 + 0.55 * age);

// ---------- 2) 一株 → items：G(i) → +(137.5°)[ f(c√i) X(i) ] G(i+1)，X(i) 由第 i 次记录决定 ----------
// 第 0 次记录 = 主枝 S（默认种）；有高光的记录 = 多一根开花的 S；其余记录 = 地面元素 R
function itemsOf(p) {
  const [gk, sp0] = ACT_MAP[p.act] || ACT_MAP.other, G = GEN[gk], U = p.U || [];
  const live = U.map((u, k) => ({ u, k, age: u.age != null ? u.age : U.length - k })).filter(o => o.age > 0);
  const anyBloom = live.some(o => o.u.bloom), items = [];
  live.forEach(({ u, k, age }, j) => {
    const pp = Math.max(1, Math.min(5, u.branchK || 1));
    if (j === 0) items.push({ X: 'S', sp: sp0, a: aOf(age), p: pp, bloom: anyBloom ? 'open' : age >= 3 ? 'bud' : 'none', unit: k, id: 'u' + k });
    else if (u.bloom) items.push({ X: 'S', sp: speciesOf(G, sp0, u), a: aOf(age), p: pp, bloom: 'open', unit: k, id: 'u' + k });
    else items.push({ X: 'R', size: 0.45 + 0.5 * Math.min(1, age / 6), unit: k });
  });
  return { G, sp0, items };
}

// ---------- 3) 照片色：图鉴的固定色 → 这次记录的照片色 ----------
// 绿色的部件（叶、茎、藻的身体细胞…）→ 照片里挑的叶色，保留原来的明暗差；其他颜色（花、孢蒴、果）→ 照片的花色组，按原来的颜色分组对应
const h2r = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const r2h = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
function hsl(h) { const [r, g, b] = h2r(h), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); let H = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [H * 60, s, l]; }
function fromHsl(H, s, l) { const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return r2h([f(H / 360 + 1 / 3), f(H / 360), f(H / 360 - 1 / 3)]); }
const isGreen = h => { if (!h || h[0] !== '#') return false; const [H, s] = hsl(h); return H >= 62 && H <= 175 && s > .08; };
const REF_L = hsl('#6f9a4a')[2];
const shiftTo = (orig, target) => { const [, , l0] = hsl(orig), [H, s, l1] = hsl(target); return fromHsl(H, s, Math.max(.12, Math.min(.88, l1 + (l0 - REF_L) * .8))); };
// v5.2（12/10 用户：每种植物颜色要分得开）：每个属有自己的「基准色」（叶・茎）；花沿用图鉴里各种自己的花色当基准。
// 从这次记录的照片色（花色组＋叶色＋茎色）里挑「离基准色最近」的那个，再往基准色拉 IDENT_W → 颜色仍来自照片，但每个属挑到的不一样
const IDENT = {
  Vaccinium: { leaf: '#4e7a3a', stem: '#7a5a3a' },    // 深绿的小叶、褐色的木质枝
  Abies: { leaf: '#3f6a4a', stem: '#6b5a48' },        // 深的蓝绿针叶、灰褐的干
  Ginkgo: { leaf: '#b5b83e', stem: '#6b5a48' },        // 黄绿的扇形叶、灰褐的树干
  Phyllostachys: { leaf: '#6f9c86', stem: '#7f9a5a' }, // 偏蓝的绿叶、绿色的秆
  Miscanthus: { leaf: '#a3a878', stem: '#9a9a6a' },    // 灰绿、带一点稻草色
  Hydrangea: { leaf: '#4f7d4a', stem: '#5a7a4a' },     // 深绿
  Osmunda: { leaf: '#8fbf4a', stem: '#7a8a4a' },       // 鲜嫩的亮绿
  Rhododendron: { leaf: '#3f5f3a', stem: '#6a5f45' },  // 很深的亮面绿、木质茎
  Hormosira: { leaf: '#9a8a3a', stem: '#8a7a3a' },     // 橄榄褐（海藻）
  Hypnum: { leaf: '#7a9a3a', stem: '#8a5a30' },        // 苔绿，孢蒴柄红褐
};
let IDENT_W = 0.45; // 0 = 完全用照片里最近的那个颜色，1 = 完全用图鉴的基准色
function colorDist(a, b) { const [h1, s1, l1] = hsl(a), [h2, s2, l2] = hsl(b), dh = Math.min(Math.abs(h1 - h2), 360 - Math.abs(h1 - h2)) / 180; return dh * 2 * Math.min(1, (s1 + s2) * 1.5) + Math.abs(s1 - s2) + Math.abs(l1 - l2) * .6; }
function nearestFrom(target, list) { let best = list[0], bd = 1e9; for (const c of list) { const d = colorDist(target, c); if (d < bd) { bd = d; best = c; } } return best; }
const toward = (photo, ident, w) => { const [h1, s1, l1] = hsl(photo), [h2, s2, l2] = hsl(ident), dh = ((h2 - h1 + 540) % 360) - 180; return fromHsl((h1 + dh * w + 360) % 360, s1 + (s2 - s1) * w, l1 + (l2 - l1) * w); };
function recolorG(prims, pal, G, photoStem) { // photoStem：茎直接用这次记录照片里挑的茎色（Liflora v2 的规则：照片里的蓝色调 → v2 图鉴那样的蓝茎）
  if (!pal) return prims;
  const id = IDENT[G.key] || { leaf: '#6f9a4a', stem: '#5a7a4a' }, all = [...(pal.flower || []), pal.leaf, pal.stem].filter(Boolean), pool = pal.pool && pal.pool.length ? pal.pool : all;
  // 先在这次记录的照片色里找；离基准色太远（距离 > 0.55）就到这株所有记录的照片色里找
  const near = ident => { const a = nearestFrom(ident, all); return colorDist(ident, a) <= 0.55 ? a : nearestFrom(ident, pool); };
  const memo = new Map(), pick = (orig, ident) => { const k = orig + '|' + ident; if (!memo.has(k)) memo.set(k, toward(near(ident), ident, IDENT_W)); return memo.get(k); };
  const leafC = pick('L', id.leaf), stemC = pick('S', id.stem);
  const keepL = (orig, c) => shiftTo(orig, c);           // 保留原来的明暗差
  prims.forEach(p => {
    if (p.kind === 'floret') { if (p.color) p.color = isGreen(p.color) ? keepL(p.color, leafC) : pick(p.color, p.color); if (p.fill) p.fill = isGreen(p.fill) ? keepL(p.fill, leafC) : mix(p.color, '#ffffff', .35); if (p.eye) p.eye = mix(p.color, '#3a1f2a', .5); }
    else if (p.kind === 'stem') p.color = photoStem && pal.stem ? pal.stem : p.color && !isGreen(p.color) && hsl(p.color)[2] < .5 && G.key === 'Hypnum' ? pick(p.color, id.stem) : stemC;
    else if (p.kind === 'leaf') { if (p.ground) p.fill = keepL(p.fill || '#5f8a4c', leafC); else p.color = isGreen(p.color || '#7aa35e') ? keepL(p.color || '#7aa35e', leafC) : pick(p.color, p.color); }
    else if (p.kind === 'face') p.fill = keepL(p.fill, leafC);
  });
  return prims;
}
function recolor(prims, pal) {
  if (!pal) return prims;
  const fl = pal.flower && pal.flower.length ? pal.flower : ['#d9a0c0'], seen = new Map(), leaf = pal.leaf || '#6f9a4a', stem = pal.stem || mix(leaf, '#4a5a3a', .3);
  const fc = c => { if (!seen.has(c)) seen.set(c, fl[seen.size % fl.length]); return seen.get(c); };
  const any = (c, fb) => !c || c[0] !== '#' ? fb : isGreen(c) ? shiftTo(c, leaf) : fc(c);
  prims.forEach(p => {
    if (p.kind === 'floret') { if (p.color) p.color = any(p.color, fl[0]); if (p.fill) p.fill = isGreen(p.fill) ? shiftTo(p.fill, leaf) : mix(p.color, '#ffffff', .35); if (p.eye) p.eye = mix(p.color, '#3a1f2a', .5); }
    else if (p.kind === 'stem') p.color = p.color && !isGreen(p.color) && hsl(p.color)[2] < .45 ? mix(stem, '#5a3b2a', .35) : stem;
    else if (p.kind === 'leaf') { if (p.ground) p.fill = shiftTo(p.fill || '#5f8a4c', leaf); else p.color = any(p.color || '#7aa35e', leaf); }
    else if (p.kind === 'face') p.fill = shiftTo(p.fill, leaf);
  });
  return prims;
}

// ---------- 4) 图鉴的部件 → 3D 绘制单元（片状的明暗只看法向，跟相机无关，所以在这里先算好） ----------
// P：多边形  L：折线（宽度按 F/深度）  D：圆点  E：沿轴的椭圆（孢蒴、穗）
const lit = n => Math.max(0, dot(norm(n), LIGHT));
const tone = (c, n) => { const l = lit(n); return mix(mix(c, '#2a2040', .22 * (1 - l)), '#ffffff', .25 * l); };
function basis(n, u0) { const n1 = norm(n); let u = u0 ? sub(u0, mul(n1, dot(u0, n1))) : perp(n1); if (Math.hypot(...u) < 1e-4) u = perp(n1); u = norm(u); return [u, cross(n1, u)]; }
function plane(c, n, rot, size, loc, u0) { const [u, v] = basis(n, u0), cr = Math.cos(rot), sr = Math.sin(rot); return loc.map(([x, y]) => { const X = (x * cr - y * sr) * size, Y = (x * sr + y * cr) * size; return add(c, add(mul(u, X), mul(v, Y))); }); }
const RHOMB = Array.from({ length: 20 }, (_, i) => { const a = i / 20 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = 1 / Math.pow(Math.pow(Math.abs(c), 1.2) + Math.pow(Math.abs(s), 1.2), 1 / 1.2); return [c * q * .62, s * q * .5]; });
// Liflora 的画布只有 276×436：轮廓点隔一个取一个（叶 26 点 → 13 点），投影的计算量减半，看起来没差别
const thin = pts => pts.length > 12 ? pts.filter((_, i) => i % 2 === 0) : pts;
function to3D(prims, Kin, style) { // Kin：数字（等比例）或 [kx, ky, kz]（苔：横向放大、纵向不放大）
  const Kv = Array.isArray(Kin) ? Kin : [Kin, Kin, Kin], K = Kv[0], out = [], S = q => [q[0] * Kv[0], q[1] * Kv[1], q[2] * Kv[2]];
  // v5.6 style 'v2'（12/10：图鉴 v5 换成 v2 图鉴的简洁画法，Liflora 也一样）：茎 = 细线；叶 = 平涂（不打光）；小花・果 = 1 个实心圆点；菱形一片、椭圆珠保留
  if (style === 'v2') {
    const R0 = { cross: .36, square: .45, square4: .42, star4: .42, petal4: .38, bell5: .45, bud: .5, dot: 1.0, sorus: .45 };
    for (const p of prims) {
      if (p.kind === 'stem') {
        const pts = (p.pts.length > 8 && !p.nodes ? p.pts.filter((_, i) => i % 3 === 0 || i === p.pts.length - 1) : p.pts).map(S), w = Math.max(.35, .5 * (p.w ?? (p.thin ? .55 : 1))) * K, col0 = p.color || '#6b8fd8';
        out.push({ k: 'L', pts, w, c: col0, a: .92, n: p.n, cull: p.cull });
        if (p.nodes) { const nc = mix(col0, '#1e2a50', .35); for (let i = 1; i < pts.length - 1; i++) for (const ax of [[1, 0, 0], [0, 0, 1]]) out.push({ k: 'L', pts: [add(pts[i], mul(ax, -w * .85)), add(pts[i], mul(ax, w * .85))], w: w * .38, c: nc, a: .95 }); } // v5.16：竹秆的节环（两条十字短线 → 从哪个方向看都是一道横线）
        continue;
      }
      if (p.kind === 'leaf') { const c = p.ground ? (p.fill || '#6a9455') : (p.color && p.color !== L.PAL.leafLine ? p.color : '#6f9c5a'); out.push({ k: 'P', pts: thin(p.outline).map(S), c, a: .88, n: p.n, cull: p.cull }); continue; }
      if (p.kind === 'face') { out.push({ k: 'P', pts: p.pts.map(S), c: p.normal[1] > .6 ? mix(p.fill, '#ffffff', .12) : mix(p.fill, '#2f4a1e', .15), a: 1, bias: (p.depthBias || 0) * K, n: p.normal, face: true }); continue; }
      if (p.kind !== 'floret') continue;
      const c = S(p.c), n = p.n || [0, 1, 0], sz = p.size * K, col = p.color || '#f2994a';
      if (p.ftype === 'sheet') { out.push({ k: 'P', pts: plane(c, n, p.rot || 0, sz, [[.62, 0], [0, .5], [-.62, 0], [0, -.5]], p.u), c: col, a: .9, at: c, n, cull: p.cull }); continue; }
      // v5.16（图鉴批注「做几何的形状」）：绣球的装饰花 square4 = 菱形 ◇；小花 cross・star4・petal4 = 四瓣 ✣（4 个圆）；可育花的圆点不变
      if (p.ftype === 'square4') { out.push({ k: 'P', pts: plane(c, n, 0, sz * .62, [[0, .62], [.48, 0], [0, -.62], [-.48, 0]], p.u), c: col, a: .92, at: c, n, cull: p.cull }); continue; }
      if (p.ftype === 'cross' || p.ftype === 'star4' || p.ftype === 'petal4') { const Rq = R0[p.ftype] * sz * 1.15, [u, v] = basis(n, p.u); for (const d of [u, mul(u, -1), v, mul(v, -1)]) out.push({ k: 'D', p: add(c, mul(d, Rq * .5)), r: Math.max(.25, Rq * .5), c: col, a: .95, n, cull: p.cull }); continue; }
      if (p.ftype === 'bead' || p.ftype === 'spike' || p.ftype === 'capsule') { const [rx, ry] = p.ftype === 'bead' ? [.55, .42] : p.ftype === 'spike' ? [.55, .16] : [.5, .28]; out.push({ k: 'E', p: c, d: norm(S(p.axis || [0, 1, 0])), rx: rx * sz, ry: ry * sz, c: col, a: .95 }); continue; }
      out.push({ k: 'D', p: c, r: Math.max(.3, (R0[p.ftype] ?? .4) * sz), c: col, a: .95, n, cull: p.cull });
    }
    return out;
  }
  for (const p of prims) {
    if (p.kind === 'stem') { out.push({ k: 'L', pts: (p.pts.length > 8 ? p.pts.filter((_, i) => i % 3 === 0 || i === p.pts.length - 1) : p.pts).map(S), w: (p.w ?? (p.thin ? .55 : 1)) * 1.05 * K, c: p.color || '#4f7d47', a: .85, n: p.n, cull: p.cull }); continue; }
    if (p.kind === 'face') { const l = lit(p.normal); out.push({ k: 'P', pts: p.pts.map(S), c: mix(mix(p.fill, '#1c2a16', .5 * (1 - l)), '#f3f7df', .14 * l), a: 1, bias: (p.depthBias || 0) * K, n: p.normal, face: true }); continue; }
    if (p.kind === 'leaf') {
      const l = lit(p.normal), base = p.ground ? (p.fill || '#5f8a4c') : (p.color && p.color !== L.PAL.leafLine ? p.color : '#7aa35e');
      const c = mix(mix(base, '#24361f', .28 * (1 - l)), '#e9f2cf', .28 * l);
      out.push({ k: 'P', pts: thin(p.outline).map(S), c, a: p.ground ? .86 : .8, n: p.n, cull: p.cull });
      continue;
    }
    if (p.kind !== 'floret') continue;
    const c = S(p.c), n = p.n || [0, 1, 0], sz = p.size * K, col = p.color || '#cccccc', rot = p.rot || 0, cull = p.cull;
    const P = (loc, cc, a, u0) => out.push({ k: 'P', pts: plane(c, n, rot, sz, thin(loc), u0), c: cc, a, at: c, n, cull });
    switch (p.ftype) {
      case 'cross': for (let j = 0; j < 4; j++) P(petal(j * Math.PI / 2, .5, .2), tone(col, n), .85); break;
      case 'square': case 'square4': { const big = p.ftype === 'square'; for (let j = 0; j < 4; j++) P(petal(j * Math.PI / 2 + Math.PI / 4, big ? .6 : .55, big ? .3 : .26), tone(col, n), .7); out.push({ k: 'D', p: c, r: sz * .07 + .35 * K, c: mix(col, '#20183a', .35), a: .85, n, cull }); break; }
      case 'star4': case 'petal4': { const star = p.ftype === 'star4', R = rng((Math.abs(Math.round(c[0] * 131 + c[1] * 71 + c[2] * 37)) % 99991) + 1); for (let j = 0; j < 4; j++) P(petal(j * Math.PI / 2 + (R() - .5) * .25, (star ? .6 : .5) * (.85 + R() * .3), star ? .2 : .24), tone(star && p.fill ? mix(col, p.fill, .35) : col, n), .66); break; }
      case 'bud': P(circlePts(1.1, .88, 12), tone(col, n), .85); break;
      case 'dot': out.push({ k: 'D', p: c, r: 1.15 * sz, c: tone(col, n), a: .85, n, cull }); break;
      case 'sheet': P(RHOMB, tone(col, n), .8, p.u); break;
      case 'bell5': for (let j = 0; j < 5; j++) P(petal(j * Math.PI * 2 / 5, .52, .27), tone(col, n), .72); if (p.eye) out.push({ k: 'D', p: c, r: sz * .09 + .25 * K, c: p.eye, a: .8 }); break;
      case 'bead': case 'spike': case 'capsule': { const [rx, ry, a] = p.ftype === 'bead' ? [.55, .42, .86] : p.ftype === 'spike' ? [.55, .14, .78] : [.5, .26, .88]; out.push({ k: 'E', p: c, d: norm(S(p.axis || [0, 1, 0])), rx: rx * sz, ry: ry * sz, c: tone(col, n), a: p.alpha ?? a }); break; }
      case 'sorus': for (let j = 0; j < 4; j++) { const a = j * 1.7 + rot; out.push({ k: 'D', p: plane(c, n, 0, sz, [[Math.cos(a) * .3, Math.sin(a) * .3]])[0], r: .32 * sz, c: tone(col, n), a: .82 }); } break;
      default: out.push({ k: 'D', p: c, r: .5 * sz, c: tone(col, n), a: .85 });
    }
  }
  return out;
}

// ---------- 5) 入口：Liflora 的一株 → 绘制用的精灵 ----------
// palOf(k)：第 k 次记录的照片色 { flower: [...], leaf, stem }（Liflora 里已经乘过天气的鲜艳度和休眠的暗淡）
// opt.K：图鉴单位 → Liflora 世界单位；opt.c：Vogel 间距（× 属的 c）
function plantForLiflora(p, palOf, opt = {}) {
  const { G, items } = itemsOf(p);
  const K = (opt.K ?? 1.6) * (LIFLORA_K[G.key] || 1), c = (opt.c ?? 0.22) * G.main.c, seed = ((p.U && p.U[0] ? p.U[0].rs >>> 0 : 7) % 99991) + 1, phi0 = (seed % 360) * Math.PI / 180;
  const all = [], anchors = [];
  items.forEach((it, j) => { // 每一项单独生成、单独上色（颜色来自那一次记录的照片），位置仍按 G(i) 的第 j 项
    const pl = F.plant(G, [{ ...it, i: j }], { seed: seed + j * 7919, c: c * (G.key === 'Hypnum' ? MOSS_SPREAD[it.sp] ?? 1 : 1), phi0, patchy: false }); // v5.17：苔的扩散疏密按种
    recolorG(pl.prims, palOf ? palOf(it.unit) : null, G);
    all.push(...pl.prims); anchors.push(...pl.anchors);
  });
  const items3 = to3D(all, K);
  let top = 1; items3.forEach(o => (o.pts || [o.p]).forEach(q => { if (q[1] > top) top = q[1]; }));
  const heads = (p.U || []).map((u, k) => { const a = anchors.find(q => q.id === 'u' + k); return a ? mul(a.headTop, K) : [0, top * .5, 0]; });
  return { v5: true, flora: VERSION, genus: G.key, items: items3, heads, top };
}

// ---------- 7) v5.2：庭院（12/10 用户：分布太均匀、高矮不分、苔只有一小坨）----------
// 一个画面 = 一个庭院：统一的比例尺（真实高度压成对数比例）、后排高前排矮、成团不均匀、中间一条小路、海藻在小水洼里、
// 苔是往外铺的地被；整片地面铺一层连续的低矮地被，把各株连起来，边缘淡出（没有边界）
const HEIGHT = { Vaccinium: 55, Abies: 210, Ginkgo: 230, Phyllostachys: 200, Miscanthus: 115, Hydrangea: 95, Osmunda: 65, Rhododendron: 52, Hormosira: 30 }; // 长成后的高度（Liflora 世界单位）
const FLAT = { Hypnum: { xz: 2.0, y: 0.6 } };                       // 苔：不长高（高度 × 0.6），横向放大 2 倍往外铺
const RATE = { Ginkgo: 0.38, Phyllostachys: 1.0, Abies: 0.45 };                  // 每次记录 a 增加多少（默认 0.55）：银杏长得慢，竹几次就到顶
const MAXS = { Ginkgo: 3, Phyllostachys: 9, Hypnum: 99, Abies: 3, Osmunda: 3 };
const LOD = { Osmunda: 3, Vaccinium: 1 }; // Liflora 里少推几代（复叶的细节在 276×436 的画面里看不见）           // 一株最多几根花枝 / 几棵（默认 6）
const SPACE = { Abies: 12, Ginkgo: 13, Phyllostachys: 6, Hypnum: 15, Hormosira: 5 };
const MOSS_SPREAD = { people: 0.5, base: 0.85, scene: 2.0, time: 0.4 }; // v5.17：苔每次记录那一片之间的间距 × —— 散步 集中・跑步 均匀・旅行 分散・骑行 密集 // 丛里 Vogel 间距 c（世界单位，默认 7）
const LAYOUT = { // 方块里每个活动的位置（相机在 +z 一侧）：后排乔木、中排高草和绣球、前排矮株；小路从前往后穿过中间
  study: [-44, -86], ball: [50, -104], animal: [74, -40], party: [-14, -46], cook: [-42, -26],
  craft: [-76, 6], hike: [34, 8], snow: [58, 28], water: [-38, 52], move: [26, 66], scene: [-64, -64], other: [72, -86], // 12/11：hike・snow = 冷杉（高树）→ 放到后排
};
const PATH = [[-20, 135], [-2, 64], [12, 18], [4, -30], [22, -78], [36, -140]], PATH_W = 9, POND_R = 24;
const tops = {};
function matureTop(G, sp) { const k = G.key + sp; if (tops[k] == null) { const pl = F.plant(G, [{ X: 'S', sp, a: 5, p: 3, pos: [0, 0, 0] }], { seed: 3 }); let t = 1; pl.prims.forEach(q => (q.pts || q.outline || [q.c]).forEach(v => { if (v && v[1] > t) t = v[1]; })); tops[k] = t; } return tops[k]; }
function Kof(G, sp) { if (FLAT[G.key]) return [FLAT[G.key].xz, FLAT[G.key].y, FLAT[G.key].xz]; const k = HEIGHT[G.key] / matureTop(G, G.order[0]); return [k, k, k]; } // 12/13：按属的第一个种（base）定比例尺，同属的种保持图鉴里的高矮差（v5.8 按各自的种算 → 匍匐的红莓苔子被拉高 4.6 倍，浆果变成大球）
function distSeg(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); }
const pathDist = (x, z) => Math.min(...PATH.slice(1).map((b, i) => distSeg(x, z, PATH[i], b)));
// v5.10（Liflora v3.1.2）：一株的 items = 图鉴第 2 页「植物群」的长法
//   一天的一个活动 = 一次记录 = G(i) 的一项；第一次出现的具体活动 → 新的 S_j（那个种）；同一具体活动的记录 → S_j 的 a 增加，这次记录在旁边长 R（叶数 = 持续时间）
//   a_j = 0.35 + rate × (这个种的记录次数)；p = 这个种最近一次记录的人数；★ → S_j 开花・结果（花果色 = 加星照片的主体色）
function gardenItems(p) {
  const [gk, spDef] = ACT_MAP[p.act] || ACT_MAP.other, G = GEN[gk], U = p.U || [], rate = RATE[gk] ?? 0.55, maxS = MAXS[gk] ?? 6, items = [];
  const live = U.map((u, k) => ({ u, k, age: u.age != null ? u.age : U.length - k })).filter(o => o.age > 0);
  const spOf = u => (u.sp && G.sp[u.sp] ? u.sp : spDef), lastK = live.length ? live[live.length - 1].k : -1;
  const bySp = new Map(); live.forEach(o => { const s = spOf(o.u); if (!bySp.has(s)) bySp.set(s, []); bySp.get(s).push(o); });
  const headId = {}; let nS = 0;
  live.forEach(({ u, k, age }) => {
    const s = spOf(u), grp = bySp.get(s), first = grp[0].k === k, lk = Math.max(1, Math.min(4, u.leafK || 1));
    if (gk === 'Hypnum' && nS < maxS) { // 苔：每次记录都铺开一片（那次的种）
      items.push({ X: 'S', sp: s, a: Math.min(5, 0.35 + rate * age), p: Math.max(1, Math.min(5, u.branchK || 1)), nFruit: (u.stars || []).length || (u.bloom ? 1 : 0), bloom: u.bloom ? 'open' : 'none', leafK: lk, unit: k, units: [k], isNew: k === lastK, id: 'u' + k });
      headId[k] = 'u' + k; nS++; return;
    }
    if (first && nS < maxS) {
      const w = grp.reduce((t, o) => t + Math.min(1, o.age), 0), lastU = grp[grp.length - 1].u, stars = grp.some(o => o.u.bloom);
      items.push({ X: 'S', sp: s, a: Math.min(5, 0.35 + rate * w), p: Math.max(1, Math.min(5, Math.max(...grp.map(o => o.u.branchK || 1)))), /* v5.18：历次最多的人数（只增不减） */ nFruit: grp.reduce((t, o) => t + ((o.u.stars || []).length || (o.u.bloom ? 1 : 0)), 0), bloom: stars ? 'open' : w >= 3 ? 'bud' : 'none', leafK: Math.max(1, Math.min(4, lastU.leafK || 1)), unit: k, units: grp.map(o => o.k), isNew: grp.some(o => o.k === lastK), id: 'u' + k });
      grp.forEach(o => { headId[o.k] = 'u' + k; }); nS++;
    } else items.push({ X: 'R', size: 0.45 + 0.5 * Math.min(1, age / 6), leafK: lk, unit: k, units: [k], isNew: k === lastK });
  });
  return { G, sp0: spDef, items, headId };
}
// v5.10：照片色直接上到植物上（不再往属的基准色拉）
//   叶（绿色的部件）：从下到上 = 这一枝的记录里的场面色（景别・场面变了就换下一个色，时间顺序）
//   花・果・藻的高光细胞（非绿色的部件）：★ 照片的主体色；新叶（最新一次记录那一枝的顶端 22%）：最新记录的主体色
//   茎：照片里挑的茎色（v2 的蓝茎）
function paintG(prims, pal, G) {
  if (!pal) return prims;
  const seq = pal.seq && pal.seq.length ? pal.seq : [pal.leaf || '#6f9a4a'], hi = pal.hi && pal.hi.length ? pal.hi : [pal.leaf || '#d9a0c0'], tip = pal.tip || null;
  let y0 = 1e9, y1 = -1e9; prims.forEach(q => (q.pts || q.outline || [q.c]).forEach(v => { if (v) { if (v[1] < y0) y0 = v[1]; if (v[1] > y1) y1 = v[1]; } }));
  const H = Math.max(1e-3, y1 - y0), cy = q => { const ps = q.outline || q.pts || [q.c]; let t = 0; ps.forEach(v => { t += v[1]; }); return (t / ps.length - y0) / H; };
  const leafAt = (orig, t) => { if (tip && t > 0.78) return shiftTo(orig, tip); const c = seq[Math.min(seq.length - 1, Math.floor(Math.max(0, t) * seq.length))]; return shiftTo(orig, c); };
  let fi = 0; const flower = () => hi[fi++ % hi.length];
  const leafMid = leafAt('#7aa35e', 0.35), STRAW = ['#d3bf8c', '#a68e60']; // v5.18：芒的穗茎 = 叶丛中段的颜色；未开的穗 = 稻草色（带 20% 叶色 → 休眠时跟着暗）
  prims.forEach(q => {
    if (q.bud) { q.color = mix(q.kind === 'stem' ? STRAW[1] : STRAW[0], leafMid, 0.2); return; }
    if (q.leafy) { q.color = mix(leafMid, '#5a5040', 0.15); return; }
    if (q.kind === 'stem') { if (pal.stem) q.color = pal.stem; return; }
    if (q.kind === 'face') { q.fill = leafAt(q.fill || '#6f9a4a', cy(q)); return; }
    if (q.kind === 'leaf') {
      if (q.ground) { q.fill = shiftTo(q.fill || '#5f8a4c', seq[0]); return; }
      const c0 = q.color || '#7aa35e'; q.color = isGreen(c0) ? leafAt(c0, cy(q)) : flower(); return;
    }
    if (q.kind === 'floret') {
      const c0 = q.color || '#f2994a';
      if (isGreen(c0)) { q.color = leafAt(c0, cy(q)); if (q.fill) q.fill = q.color; }
      else { q.color = flower(); if (q.fill) q.fill = isGreen(q.fill) ? leafAt(q.fill, cy(q)) : mix(q.color, '#ffffff', .35); }
      if (q.eye) q.eye = mix(q.color, '#3a1f2a', .5);
    }
  });
  return prims;
}
// plants：[{ act, U, fade }]（Liflora 的株）；palOf(pi, k)：第 pi 株第 k 次记录的照片色
// v5.3（12/10 用户：v3 的视角怪）：相机没变，但 v5.2 的庭院比 v2 小 3–10 倍，所以同一个相机看起来像从很远的高处往下看。
// 改成跟摄像机模拟器定下的数值一致：位置 posScale（布局半径约 100 = 「配置 r = min(100, 50√i)」的范围），大小 sizeScale（最高的银杏长成约 700 = 「植物の最高 700」）
function gardenForLiflora(plants, palOf, opt = {}) {
  const P = opt.posScale ?? 1, Z = opt.sizeScale ?? 1, LAY = k => { const q = LAYOUT[k] || LAYOUT.other; return [q[0] * P, q[1] * P]; };
  const PATHs = PATH.map(([a, b]) => [a * P, b * P]), PW = PATH_W * P, PR = POND_R * P, pDist = (x, z) => Math.min(...PATHs.slice(1).map((b, i) => distSeg(x, z, PATHs[i], b)));
  const items3 = [], info = [], pond = opt.pond !== false && plants.some(p => p.act === 'water') ? LAY('water') : null; // 12/14：opt.pond = false → 不要水洼（Liflora v3.1.3）
  const pools = plants.map((p, pi) => palOf ? [...new Set((p.U || []).flatMap((u, k) => { const q = palOf(pi, k) || {}; return [...(q.flower || []), q.leaf, q.stem].filter(Boolean); }))] : []);
  const palP = (pi, k) => { const q = palOf ? palOf(pi, k) : null; return q ? { ...q, pool: pools[pi] } : null; };
  // v5.10：一项的颜色 —— S_j 跨几次记录：叶的场面色按记录的先后从下往上接起来（最多 8 段）；花果 = 这个种所有 ★ 照片的主体色；新叶 = 最新记录的主体色
  const palItem = (pi, it) => { if (!palOf) return null; const ks = it.units || [it.unit], qs = ks.map(k => palOf(pi, k) || {}), last = qs[qs.length - 1];
    const seq = qs.flatMap(q => q.seq || (q.leaf ? [q.leaf] : [])).slice(-8), star = qs.flatMap(q => q.star || []);
    return { seq, hi: star.length ? star : last.hi, tip: it.isNew && last.hi && last.hi.length ? last.hi[0] : null, stem: last.stem, leaf: last.leaf }; };
  plants.forEach((p, pi) => {
    const { G, sp0, items, headId } = gardenItems(p), Kv = Kof(G, sp0).map((k, i) => FLAT[G.key] && i === 1 ? k * Math.sqrt(Z) : k * Z), [ax, az] = LAY(p.act); // 苔：横向跟着放大，高度只放大 √Z（还是贴地）
    const seed = ((p.U && p.U[0] ? p.U[0].rs >>> 0 : 7) % 99991) + 1, phi0 = (seed % 360) * Math.PI / 180, cW = (SPACE[G.key] ?? 7) * Math.sqrt(Z), anchors = [];
    let rad = 0;
    items.forEach((it, j) => {
      const ph = 137.5 * j * Math.PI / 180 + phi0, rr = cW * (G.key === 'Hypnum' ? MOSS_SPREAD[it.sp] ?? 1 : 1) * Math.sqrt(j + 0.5) * (j === 0 ? 0 : 1), wx = ax + rr * Math.cos(ph), wz = az + rr * Math.sin(ph) * 0.8; // v5.17：苔的扩散疏密按种
      if (it.X === 'R' && pDist(wx, wz) < PW) return;                                  // 小路上不长
      if (it.X === 'R' && pond && G.key !== 'Hormosira' && Math.hypot(wx - pond[0], wz - pond[1]) < PR) return; // 水里只长海藻
      rad = Math.max(rad, rr);
      const pl = F.plant(G, [{ ...it, i: 0, pos: [0, 0, 0], lod: LOD[G.key] }], { seed: seed + j * 7919, offset: [wx / Kv[0], 0, wz / Kv[2]], patchy: false });
      paintG(pl.prims, palItem(pi, it), G);
      to3D(pl.prims, Kv, opt.style).forEach(o => { o.pi = pi; items3.push(o); }); anchors.push(...pl.anchors.map(a => ({ ...a, headTop: [a.headTop[0] * Kv[0], a.headTop[1] * Kv[1], a.headTop[2] * Kv[2]] })));
    });
    let top = 1; items3.forEach(o => { if (o.pi === pi) (o.pts || [o.p]).forEach(q => { if (q[1] > top) top = q[1]; }); });
    info.push({ act: p.act, genus: G.key, sp: sp0, root: [ax, 0, az], rad: rad + 8, top, heads: (p.U || []).map((u, k) => { const a = anchors.find(q => q.id === (headId[k] || 'u' + k)); return a ? a.headTop : [ax, top * .5, az]; }) }); // v5.10：同一个种的记录都连到那个种的 S_j
  });
  // 地面：整片连续的低矮地被。密度 = 各株周围高（高斯）＋ 0.1 的底，小路上为 0，水里为 0，离中心远了淡出（没有边界）
  const R = rng(opt.seed || 5), gnd = [], step = (opt.groundStep || 8.5) * P;
  if (opt.groundCover !== false) for (let z = -150 * P; z <= 130 * P; z += step) for (let x = -120 * P; x <= 120 * P; x += step) { // opt.groundCover = false → 不铺整片地被（12/10 用户：没有意义），只留各株自己根部的地面元素
    const jx = x + (R() - .5) * step, jz = z + (R() - .5) * step, e = Math.hypot(jx / (112 * P), jz / (132 * P)), fade = Math.max(0, Math.min(1, (1 - e) / 0.35));
    if (fade <= 0 || pDist(jx, jz) < PW - P || (pond && Math.hypot(jx - pond[0], jz - pond[1]) < PR + 2 * P)) continue;
    let D = 0.1, best = -1, bd = 1e9;
    info.forEach((q, pi) => { const d = Math.hypot(jx - q.root[0], (jz - q.root[2]) * 1.15), s = q.rad * 0.9 + 12 * P; D += 0.9 * Math.exp(-d * d / (2 * s * s)); if (d - q.rad < bd && q.genus !== 'Hormosira') { bd = d - q.rad; best = pi; } });
    D = Math.min(1, D) * fade;
    if (best < 0 || R() > D) continue;
    const q = info[best], G = GEN[q.genus], kg = q.genus === 'Hypnum' ? [1.6 * Z, Math.sqrt(Z), 1.6 * Z] : Math.min(1.1, Kof(G, q.sp)[0]) * 0.85 * Math.sqrt(Z), kk = Array.isArray(kg) ? kg : [kg, kg, kg];
    const pr = G.ground([jx / kk[0], 0, jz / kk[2]], R, { size: 0.3 + 0.55 * D * (0.5 + 0.5 * R()) });
    paintG(pr, palItem(best, { unit: plants[best].U.length - 1 }), G);
    to3D(pr, kg, opt.style).forEach(o => { o.pi = best; gnd.push(o); }); // 地被归到最近的那一株：跟着它一起对焦、模糊、排前后
  }
  // 水洼：地面上的一块浅色水面（画在最下面）
  if (pond) { const pal = palOf ? palOf(plants.findIndex(p => p.act === 'water'), 0) : null, wc = mix(pal && pal.stem ? pal.stem : '#8fb0c8', '#ffffff', .45); gnd.push({ k: 'P', pts: Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2; return [pond[0] + Math.cos(a) * PR * (1 + .08 * Math.sin(3 * a)), 0.3, pond[1] + Math.sin(a) * PR * .9]; }), c: wc, a: .62, bias: 400, pi: plants.findIndex(p => p.act === 'water') }); }
  // 整个庭院等比例缩放（= 相机拉远）：opt.scale（默认 0.62，让最高的银杏也在取景框里）
  const gs = opt.scale ?? 1, sc = q => [q[0] * gs, q[1] * gs, q[2] * gs], all = items3.concat(gnd);
  all.forEach(o => { if (o.pts) o.pts = o.pts.map(sc); if (o.p) o.p = sc(o.p); if (o.at) o.at = sc(o.at); if (o.r) o.r *= gs; if (o.w) o.w *= gs; if (o.rx) { o.rx *= gs; o.ry *= gs; } if (o.bias) o.bias *= gs; });
  info.forEach(q => { q.root = sc(q.root); q.top *= gs; q.rad *= gs; q.heads = q.heads.map(sc); });
  // 每株一个精灵：坐标换成以这株的根为原点（Liflora 原来的「一株一个位置」的画法、对焦、悬停、连线都照旧）
  const rel = (q, r) => [q[0] - r[0], q[1], q[2] - r[2]];
  const sprites = info.map((q, pi) => { const r = q.root, its = all.filter(o => o.pi === pi).map(o => ({ ...o, pts: o.pts && o.pts.map(v => rel(v, r)), p: o.p && rel(o.p, r), at: o.at && rel(o.at, r) })); let top = 1; its.forEach(o => (o.pts || [o.p]).forEach(v => { if (v[1] > top) top = v[1]; })); return { v5: true, flora: VERSION, genus: q.genus, items: its, heads: q.heads.map(v => rel(v, r)), top, root: r }; });
  return { v5: true, garden: true, flora: VERSION, scale: gs, items: all, plants: info, sprites, path: PATHs.map(([a, b]) => [a * gs, b * gs]), pond: pond && [pond[0] * gs, pond[1] * gs], pondR: PR * gs };
}

// ---------- 6) 画：proj(q) → [x, y, 深度]；按深度从远到近；同一个视角的投影结果缓存起来（模糊层、清晰层各画一次只算一次） ----------
// eye：相机在这株的局部坐标里的位置 —— 背对相机的小花、苔的背面不画（和图鉴一样）
function draw(ctx, sp, proj, F0, al, key, eye) {
  if (al < .01) return;
  if (sp._key !== key) {
    const list = [], back = o => { if (!eye || !o.n || !(o.cull || o.face)) return false; const at = o.at || o.p || o.pts[0]; return dot(norm(o.n), norm(sub(eye, at))) < (o.face ? -0.02 : -0.15); };
    for (const o of sp.items) {
      if (back(o)) continue;
      if (o.k === 'P') { const q = o.pts.map(proj); let z = 0; for (const v of q) z += v[2]; list.push({ o, q, z: z / q.length + (o.bias || 0) }); }
      else if (o.k === 'L') { const q = o.pts.map(proj); list.push({ o, q, z: Math.max(...q.map(v => v[2])) + .5 }); }
      else if (o.k === 'D') { const q = proj(o.p); list.push({ o, q, z: q[2] }); }
      else if (o.k === 'E') { const q = proj(o.p), q2 = proj(add(o.p, mul(o.d, o.rx))); list.push({ o, q, q2, z: q[2] }); }
    }
    list.sort((a, b) => b.z - a.z); sp._list = list; sp._key = key;
  }
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  for (const it of sp._list) {
    const o = it.o; ctx.globalAlpha = al * o.a;
    if (o.k === 'P') { ctx.fillStyle = o.c; ctx.beginPath(); it.q.forEach((v, i) => i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])); ctx.closePath(); ctx.fill(); if (o.face) { ctx.strokeStyle = o.c; ctx.lineWidth = .6; ctx.stroke(); } }
    else if (o.k === 'L') { ctx.strokeStyle = o.c; ctx.lineWidth = Math.max(.3, o.w * F0 / it.q[0][2]); ctx.beginPath(); it.q.forEach((v, i) => i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])); ctx.stroke(); }
    else if (o.k === 'D') { ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(it.q[0], it.q[1], Math.max(.35, o.r * F0 / it.q[2]), 0, Math.PI * 2); ctx.fill(); }
    else if (o.k === 'E') { const dx = it.q2[0] - it.q[0], dy = it.q2[1] - it.q[1], rx = Math.max(.4, Math.hypot(dx, dy)), ry = Math.max(.3, o.ry * F0 / it.q[2]); ctx.fillStyle = o.c; ctx.beginPath(); ctx.ellipse(it.q[0], it.q[1], rx, ry, Math.atan2(dy, dx), 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

return { VERSION, ACT_MAP, SUBS, gardenItems, paintG, LIFLORA_K, HEIGHT, LAYOUT, IDENT, setIdentW: w => { IDENT_W = w; }, gardenForLiflora, matureTop, itemsOf, recolor, to3D, plantForLiflora, draw, GEN };
});
