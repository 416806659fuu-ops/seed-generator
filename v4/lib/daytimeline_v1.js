// daytimeline_v1（2026-12-16）：Liflora（v3.1.6〜）と Liflora・connect（garden v3.0.6〜）の共通の時間軸
//   単位＝日付（時刻は使わない）。点の色＝その記録・種の代表色（写真の base 色＝種パックの color.base）
//   日付の間隔 → 点の間隔：最小 MIN px ＋ 残りを √（あいた日数）で配分 → 間があくほど離れる（200 日の空白で他が潰れないよう √ で縮める）
//   同じ日の点は横に STEP px ずつ並べる（入りきらないときは STEP を 8 → 2 まで詰める。戻り値の k = STEP/8 で点も小さくする）。細い線 1 本、選んだ点の上に日付、両端の下に最初と最後の日付
(function (root) {
  const DAY = 864e5;
  const dayNum = t => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
  const dateOf = n => new Date(n * DAY); // dayNum の逆（UTC の日付として読む）
  const label = (n, withYear) => { const d = dateOf(n); return (withYear ? d.getUTCFullYear() + '/' : '') + (d.getUTCMonth() + 1) + '/' + d.getUTCDate(); };
  // dots：[{ day, ... }]（並べたい順）→ 各点に x をつける。戻り値 { days, xs }
  function layout(dots, X0, X1, o = {}) {
    const MIN = o.min ?? 14, STEP = o.step ?? 8;
    const days = [...new Set(dots.map(d => d.day))].sort((a, b) => a - b), per = new Map(days.map(d => [d, []]));
    dots.forEach(q => per.get(q.day).push(q));
    if (!days.length) return { days, xs: [], step: STEP, k: 1 };
    const plan = st => { const mn = Math.max(st + 4, MIN * st / STEP), hw = days.map(d => (per.get(d).length - 1) * st / 2), need = days.slice(1).map((d, i) => mn + hw[i] + hw[i + 1]); return { st, hw, need, sumN: need.reduce((t, v) => t + v, 0) + hw[0] + hw[hw.length - 1] }; };
    let P = plan(STEP); for (let st = STEP - 1; st >= 2 && P.sumN > X1 - X0; st--) P = plan(st); // 入りきらなければ同じ日の点の間隔を詰める
    const { st, hw, need } = P, a = X0 + hw[0], b = X1 - hw[hw.length - 1];
    let xs = [(X0 + X1) / 2];
    if (days.length > 1) {
      const w = days.slice(1).map((d, i) => Math.sqrt(d - days[i])), sumN = need.reduce((t, v) => t + v, 0), sumW = w.reduce((t, v) => t + v, 0) || 1, free = b - a - sumN;
      xs = [a]; need.forEach((n, i) => xs.push(xs[i] + (free >= 0 ? n + free * w[i] / sumW : n * (b - a) / sumN)));
    }
    days.forEach((d, i) => per.get(d).forEach((q, j, arr) => { q.x = xs[i] + (j - (arr.length - 1) / 2) * st; }));
    return { days, xs, step: st, k: Math.max(.6, st / STEP) };
  }
  // 描く。dots：[{ x, col, alpha?, r?, ring? }]、o：{ X0, X1, Y, label?: { x, text }, ends?: [左, 右] }
  function draw(c, dots, o) {
    const font = o.font || '700 12px "Helvetica Neue", Helvetica, sans-serif'; // v4：Helvetica Neue Bold（版式 v4）
    c.save(); c.globalAlpha = 1; c.setLineDash([]);
    c.strokeStyle = 'rgba(32,30,29,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(o.X0, o.Y); c.lineTo(o.X1, o.Y); c.stroke();
    dots.forEach(q => {
      c.globalAlpha = q.alpha ?? 1; c.fillStyle = q.col || '#9aa090'; c.beginPath(); c.arc(q.x, o.Y, q.r ?? 3.5, 0, Math.PI * 2); c.fill();
      if (q.ring) { c.strokeStyle = q.ring; c.lineWidth = 2; c.stroke(); }
    });
    c.globalAlpha = 1; c.font = font;
    if (o.ends) { const same = t => o.label && o.label.text === t; c.fillStyle = '#8d8a84'; c.textAlign = 'left'; if (!same(o.ends[0])) c.fillText(o.ends[0], o.X0, o.Y + 20); c.textAlign = 'right'; if (!same(o.ends[1])) c.fillText(o.ends[1], o.X1, o.Y + 20); } // v4.0.4：選んだ日付と同じ端の日付は省く
    if (o.label) { c.fillStyle = '#201e1d'; c.textAlign = 'center'; c.fillText(o.label.text, o.label.x, o.Y - 14); }
    c.restore();
  }
  root.DayTimeline = { VERSION: 'daytimeline_v1', DAY, dayNum, label, layout, draw };
})(typeof self !== 'undefined' ? self : this);
