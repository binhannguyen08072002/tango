/*
 * Chấm chữ Hán viết tay: so các nét bạn viết với thứ tự nét chuẩn (dữ liệu KanjiVG, khung toạ độ 109 × 109).
 *
 *   StrokeCheck.judge(nétChuẩn, nétĐãViết) → {
 *     pass       viết đúng: đủ nét, đúng thứ tự, đúng chiều, không nét nào lệch nhiều
 *     ok, total  số nét viết đúng / số nét của chữ
 *     summary    câu kết luận; issues: từng lỗi (thiếu, thừa, sai thứ tự, ngược chiều, lệch, tách nét, viết liền)
 *     marks      màu, số thứ tự của từng nét đã viết và các nét còn thiếu, để tô lên bảng viết (draw-pad)
 *   }
 *
 * Cách chấm:
 *  1. Đưa chữ bạn viết về cùng khung với chữ chuẩn, nên viết to, nhỏ hay lệch trong ô vẫn chấm được.
 *  2. Mỗi nét lấy 32 điểm cách đều. Độ lệch giữa hai nét là khoảng cách trung bình giữa các điểm tương ứng;
 *     so thêm với nét đảo chiều để biết nét nào viết ngược.
 *  3. Ghép mỗi nét đã viết với một nét chuẩn sao cho tổng độ lệch nhỏ nhất (thuật toán Hungary).
 *     Nét chuẩn không ghép được là thiếu, nét đã viết không ghép được là thừa.
 *  4. Thứ tự: giữ dãy dài nhất các nét viết đúng thứ tự, nét nằm ngoài dãy đó là viết sai thứ tự.
 *  5. Nối thử hai nét liền nhau để nhận ra lỗi tách một nét làm hai, hoặc viết liền hai nét thành một.
 */
(function () {
  'use strict';

  angular.module('tangoApp').factory('StrokeCheck', StrokeCheck);

  var BOX = 109;        // khung toạ độ của KanjiVG
  var K = 32;           // số điểm lấy trên mỗi nét
  var MISS = 1.15;      // "giá" của một nét thiếu / thừa, tính theo độ lệch cho phép của nét đó
  var FAR = 1e6;        // hai nét quá khác nhau: không ghép
  var IDENTITY = { sx: 1, sy: 1, tx: 0, ty: 0 };

  function StrokeCheck() {
    return { judge: judge, pathPoints: pathPoints };
  }

  // ================================================================ Chấm cả chữ

  /**
   * @param refPaths    đường vẽ SVG của từng nét chuẩn, theo thứ tự viết (KanjiVG)
   * @param userStrokes các nét đã viết theo thứ tự, mỗi nét là dãy điểm {x, y} trong khung 0–1
   */
  function judge(refPaths, userStrokes) {
    var ref = refPaths.map(function (d) { return prep(pathPoints(d)); });
    var raw = userStrokes.map(function (s) {
      return s.map(function (p) { return [p.x * BOX, p.y * BOX]; });
    });
    var tol = ref.map(function (r) { return tolerance(r.len); });

    // Căn chữ: thử giữ nguyên vị trí trong ô và thử khớp khung bao quanh chữ, lấy cách ghép tốt hơn rồi tinh chỉnh
    var best = null;
    [IDENTITY, boxFit(raw, ref)].forEach(function (T) {
      var a = assign(ref, raw, T, tol);
      if (!best || a.total < best.total) best = a;
    });
    for (var round = 0; round < 3; round++) {
      var T = refit(best, ref, tol);
      if (!T) break;
      var next = assign(ref, raw, T, tol);
      if (next.total >= best.total - 0.01) break;
      best = next;
    }
    untangle(best);
    return grade(best, ref, tol);
  }

  /**
   * Hai nét giống nhau nằm sát nhau (VD bốn chấm 灬) dễ bị ghép tréo khi viết hơi lệch.
   * Nếu ghép lại cho đúng thứ tự mà độ lệch chỉ tăng rất ít thì coi như bạn viết đúng thứ tự.
   */
  function untangle(a) {
    var m = a.match;
    for (var round = 0, changed = true; changed && round < 50; round++) {
      changed = false;
      for (var i1 = 0; i1 < m.length; i1++) {
        for (var i2 = i1 + 1; i2 < m.length; i2++) {
          var j1 = m[i1];
          var j2 = m[i2];
          if (j1 < 0 || j2 < 0 || j1 < j2) continue;
          var now = least(a.pair[i1][j1]) + least(a.pair[i2][j2]);
          var swapped = least(a.pair[i1][j2]) + least(a.pair[i2][j1]);
          if (swapped - now > 2.5) continue;
          m[i1] = j2;
          m[i2] = j1;
          a.owner[j2] = i1;
          a.owner[j1] = i2;
          changed = true;
        }
      }
    }
  }

  function least(d) {
    return Math.min(d.fwd, d.rev);
  }

  /** Độ lệch trung bình cho phép của một nét: nét dài được phép lệch nhiều hơn nét ngắn. */
  function tolerance(len) {
    return clamp(12 + 0.09 * len, 14, 20);
  }

  /** Đưa các nét đã viết vào khung chữ chuẩn bằng phép biến đổi T rồi ghép từng cặp nét. */
  function assign(ref, raw, T, tol) {
    var user = raw.map(function (s) { return prep(s.map(function (p) { return move(p, T); })); });
    var N = ref.length;
    var M = user.length;
    var S = N + M;
    var pair = [];
    var cost = [];
    var i, j;
    for (i = 0; i < S; i++) {
      var row = [];
      if (i < N) pair.push([]);
      for (j = 0; j < S; j++) {
        var c = 0;
        if (i < N && j < M) {
          var d = distance(user[j].k, ref[i].k);
          pair[i].push(d);
          c = Math.min(d.fwd, d.rev);
          c = c > 3 * tol[i] ? FAR : c + 0.01 * Math.abs(i - j);   // ngang nhau thì ưu tiên ghép đúng thứ tự
        } else if (i < N) {
          c = MISS * tol[i];                                        // nét chuẩn không ai viết: thiếu nét
        } else if (j < M) {
          c = MISS * tolerance(user[j].len);                        // nét viết thêm: thừa nét
        }
        row.push(c);
      }
      cost.push(row);
    }

    var col = hungarian(cost);
    var match = [];
    var owner = [];
    var total = 0;
    for (j = 0; j < M; j++) owner.push(-1);
    for (i = 0; i < S; i++) total += cost[i][col[i]];
    for (i = 0; i < N; i++) {
      var jj = col[i] < M ? col[i] : -1;
      match.push(jj);
      if (jj >= 0) owner[jj] = i;
    }
    return { T: T, user: user, pair: pair, match: match, owner: owner, total: total };
  }

  /** Phép căn ban đầu: đưa khung bao quanh chữ đã viết về khung bao quanh chữ chuẩn (giữ gần đúng tỉ lệ). */
  function boxFit(raw, ref) {
    var ub = bounds(raw);
    var rb = bounds(ref.map(function (r) { return r.pts; }));
    var uw = ub.x1 - ub.x0;
    var uh = ub.y1 - ub.y0;
    var rw = rb.x1 - rb.x0;
    var rh = rb.y1 - rb.y0;
    var okx = uw > 2 && uw > 0.25 * Math.max(uw, uh) && rw > 0.25 * Math.max(rw, rh);
    var oky = uh > 2 && uh > 0.25 * Math.max(uw, uh) && rh > 0.25 * Math.max(rw, rh);
    var sx = rw / uw;
    var sy = rh / uh;
    if (okx && oky) {
      var g = Math.sqrt(sx * sy);
      sx = clamp(sx, g / 1.3, g * 1.3);
      sy = clamp(sy, g / 1.3, g * 1.3);
    } else if (okx) {
      sy = sx;                     // chữ dẹt như 一: chỉ dựa vào chiều ngang
    } else if (oky) {
      sx = sy;
    } else {
      sx = sy = 1;
    }
    sx = clamp(sx, 0.25, 8);
    sy = clamp(sy, 0.25, 8);
    return {
      sx: sx, sy: sy,
      tx: (rb.x0 + rb.x1) / 2 - sx * (ub.x0 + ub.x1) / 2,
      ty: (rb.y0 + rb.y1) / 2 - sy * (ub.y0 + ub.y1) / 2
    };
  }

  /**
   * Tinh chỉnh phép căn theo các cặp nét đã ghép (bình phương tối thiểu có trọng số, trên từng trục).
   * Nét khớp càng kém (có thể là nét viết lệch chỗ) càng ít ảnh hưởng, để phép căn không "nuốt" mất lỗi đó.
   */
  function refit(a, ref, tol) {
    var us = [];
    var rs = [];
    var ws = [];
    var used = 0;
    a.match.forEach(function (j, i) {
      if (j < 0) return;
      var d = a.pair[i][j];
      var ratio = span(a.user[j].k) / Math.max(span(ref[i].k), 1);
      if (ratio < 0.7 || ratio > 1.43) return;         // một nửa nét bị tách ra sẽ kéo lệch phép căn
      var w = 1 / (1 + Math.pow(least(d) / tol[i], 6));
      if (w < 0.05) return;
      var rev = d.rev < d.fwd;
      used++;
      for (var k = 0; k < K; k++) {
        us.push(a.user[j].k[rev ? K - 1 - k : k]);
        rs.push(ref[i].k[k]);
        ws.push(w);
      }
    });
    if (!us.length) return null;

    var fx = axisFit(us, rs, ws, 0);
    var fy = axisFit(us, rs, ws, 1);
    var cx = fx.s;
    var cy = fy.s;
    if (used < 2) {
      cx = cy = 1;                 // chỉ một nét: chỉ dời chỗ, không đổi cỡ theo một nét
    } else if (fx.ok && fy.ok) {
      if (cx <= 0 || cy <= 0) return null;
      var g = Math.sqrt(cx * cy);
      cx = clamp(cx, g / 1.25, g * 1.25);
      cy = clamp(cy, g / 1.25, g * 1.25);
    } else if (fx.ok) {
      cy = cx;
    } else if (fy.ok) {
      cx = cy;
    } else {
      cx = cy = 1;                 // chỉ khớp được vài nét ngắn: chỉ dời chỗ, không đổi cỡ
    }
    if (!(cx > 0) || !(cy > 0)) return null;
    cx = clamp(cx, 0.8, 1.25);     // mỗi lần chỉ chỉnh nhẹ quanh phép căn ban đầu
    cy = clamp(cy, 0.8, 1.25);

    // Ghép vào phép căn cũ, không để chữ bị kéo dãn quá 1,4 lần theo một chiều
    var T = a.T;
    var sx = cx * T.sx;
    var sy = cy * T.sy;
    var ratio = sx / sy;
    if (ratio > 1.4 || ratio < 1 / 1.4) {
      var m = Math.sqrt(sx * sy);
      var r = Math.sqrt(clamp(ratio, 1 / 1.4, 1.4));
      sx = m * r;
      sy = m / r;
      cx = sx / T.sx;
      cy = sy / T.sy;
    }
    return { sx: sx, sy: sy, tx: cx * T.tx + fx.mr - cx * fx.mu, ty: cy * T.ty + fy.mr - cy * fy.mu };
  }

  /** Hồi quy tuyến tính có trọng số trên một trục: toạ độ chuẩn ≈ s · toạ độ đã viết + hằng số. */
  function axisFit(us, rs, ws, ax) {
    var n = us.length;
    var sw = 0;
    var mu = 0;
    var mr = 0;
    var cov = 0;
    var vu = 0;
    var i;
    for (i = 0; i < n; i++) {
      sw += ws[i];
      mu += ws[i] * us[i][ax];
      mr += ws[i] * rs[i][ax];
    }
    mu /= sw;
    mr /= sw;
    for (i = 0; i < n; i++) {
      var du = us[i][ax] - mu;
      cov += ws[i] * du * (rs[i][ax] - mr);
      vu += ws[i] * du * du;
    }
    // trục chỉ có nét gần như thẳng hàng (VD chỉ khớp được một nét ngang) thì không đủ để tính cỡ chữ
    return { ok: vu / sw > 36, s: vu > 0 ? cov / vu : 1, mu: mu, mr: mr };
  }

  // ================================================================ Nhận xét

  function grade(a, ref, tol) {
    var N = ref.length;
    var user = a.user;
    var owner = a.owner.slice();
    var res = ref.map(function (r, i) {
      return { n: i + 1, kind: 'missing', user: [], order: false, reverse: false, off: '', cost: Infinity };
    });

    a.match.forEach(function (j, i) {
      if (j < 0) return;
      var d = a.pair[i][j];
      var s = res[i];
      var directed = ref[i].len >= 12 && user[j].len >= 6;     // nét quá ngắn (nét chấm) thì không xét chiều
      s.kind = 'single';
      s.user = [j];
      s.reverse = directed && d.rev + Math.max(2, 0.1 * ref[i].len) < d.fwd;
      s.cost = s.reverse ? d.rev : (directed ? d.fwd : Math.min(d.fwd, d.rev));
      if (s.cost > tol[i]) s.off = offKind(user[j].k, ref[i].k, d.rev < d.fwd, tol[i]);
      if (!s.off && turned(user[j], ref[i], d.rev < d.fwd)) s.off = 'form';
      // đúng chỗ mà dài / ngắn gấp đôi nét chuẩn
      var ratio = span(user[j].k) / Math.max(span(ref[i].k), 1);
      if (!s.off && ref[i].len >= 15 && ratio < 0.5) s.off = 'short';
      if (!s.off && ref[i].len >= 15 && ratio > 2.2) s.off = 'long';
    });

    findSplits(user, ref, res, owner, tol);
    findMerges(user, ref, res, owner);
    markOrder(res);

    var extras = [];
    owner.forEach(function (i, j) { if (i < 0) extras.push(j); });

    var colors = user.map(function () { return 'bad'; });
    res.forEach(function (s) {
      s.ok = s.kind === 'single' && !s.off && !s.order && !s.reverse;
      var color = s.kind !== 'single' || s.off ? 'bad' : (s.order || s.reverse ? 'warn' : 'ok');
      s.user.forEach(function (j) { colors[j] = color; });
    });

    var ok = res.filter(function (s) { return s.ok; }).length;
    var pass = ok === N && !extras.length;
    return {
      pass: pass,
      ok: ok,
      total: N,
      written: user.length,
      strokes: res,
      extras: extras,
      summary: pass
        ? 'Chính xác! Đủ ' + N + ' nét, đúng thứ tự và chiều viết.'
        : 'Chưa đúng: viết đúng ' + ok + '/' + N + ' nét.',
      issues: pass ? [] : describe(res, extras, ref),
      marks: {
        colors: colors,
        labels: user.map(function (u, j) { return j + 1; }),
        ghosts: res.filter(function (s) { return s.kind === 'missing'; }).map(function (s) {
          return ref[s.n - 1].pts.map(function (p) { return back(p, a.T); });
        })
      }
    };
  }

  /** Nét lệch nhiều: hình dạng vẫn đúng mà sai chỗ ("lệch vị trí"), hay hình dạng khác hẳn ("sai hình dạng"). */
  function offKind(u, r, reversed, tol) {
    var cu = centroid(u);
    var cr = centroid(r);
    var sum = 0;
    for (var k = 0; k < K; k++) {
      var p = u[reversed ? K - 1 - k : k];
      sum += Math.sqrt(sq(p[0] - cu[0] - r[k][0] + cr[0]) + sq(p[1] - cu[1] - r[k][1] + cr[1]));
    }
    return sum / K <= 0.75 * tol ? 'pos' : 'form';
  }

  /**
   * Một nét chuẩn bị tách làm hai nét viết liền nhau (VD nét gập ㇕ của 口 viết thành một nét ngang và một nét sổ):
   * nối hai nét đó lại thì khớp với nét chuẩn rõ hơn hẳn so với chỉ một nửa.
   */
  function findSplits(user, ref, res, owner, tol) {
    res.forEach(function (s, i) {
      if (s.kind !== 'single' && s.kind !== 'missing') return;
      var best = null;
      for (var j = 0; j + 1 < user.length; j++) {
        if (!freeFor(owner, j, i) || !freeFor(owner, j + 1, i)) continue;
        var joined = prep(user[j].pts.concat(user[j + 1].pts));
        var c = distance(joined.k, ref[i].k).fwd;
        if (c <= tol[i] && c < 0.85 * s.cost && (!best || c < best.c)) best = { j: j, c: c };
      }
      if (!best) return;
      s.user.forEach(function (j) { owner[j] = -1; });       // nét đã ghép trước đó (nếu không thuộc cặp mới) thành nét thừa
      s.kind = 'split';
      s.user = [best.j, best.j + 1];
      s.reverse = false;
      s.off = '';
      s.cost = best.c;
      owner[best.j] = owner[best.j + 1] = i;
    });
  }

  function freeFor(owner, j, i) {
    return owner[j] === -1 || owner[j] === i;
  }

  /** Nét chuẩn gần như thẳng mà nét đã viết đi lệch hướng quá 45° (VD nét ngang viết thành nét sổ). */
  function turned(u, r, reversed) {
    var rx = r.k[K - 1][0] - r.k[0][0];
    var ry = r.k[K - 1][1] - r.k[0][1];
    var rc = Math.sqrt(rx * rx + ry * ry);
    if (r.len < 15 || rc < 0.75 * r.len) return false;      // nét ngắn, nét cong, nét gập: không xét
    var a = u.k[reversed ? K - 1 : 0];
    var b = u.k[reversed ? 0 : K - 1];
    var ux = b[0] - a[0];
    var uy = b[1] - a[1];
    var uc = Math.sqrt(ux * ux + uy * uy);
    return uc > 1e-6 && (ux * rx + uy * ry) / (uc * rc) < Math.SQRT1_2;
  }

  /** Hai nét chuẩn liền nhau bị viết liền thành một nét. */
  function findMerges(user, ref, res, owner) {
    for (var i = 0; i + 1 < res.length; i++) {
      var s1 = res[i];
      var s2 = res[i + 1];
      var cands = [];
      if (s1.kind === 'missing' && s2.kind === 'single') cands.push(s2.user[0]);
      else if (s2.kind === 'missing' && s1.kind === 'single') cands.push(s1.user[0]);
      else if (s1.kind === 'missing' && s2.kind === 'missing') {
        owner.forEach(function (o, j) { if (o === -1) cands.push(j); });
      } else continue;

      var joined = prep(ref[i].pts.concat(ref[i + 1].pts));
      var t = tolerance(joined.len);
      var best = null;
      cands.forEach(function (j) {
        var c = distance(user[j].k, joined.k).fwd;
        var now = owner[j] === -1 ? Infinity : res[owner[j]].cost;
        if (c <= t && c < now && (!best || c < best.c)) best = { j: j, c: c };
      });
      if (!best) continue;
      [s1, s2].forEach(function (s) {
        s.kind = 'merge';
        s.user = [best.j];
        s.reverse = false;
        s.off = '';
        s.cost = best.c;
      });
      owner[best.j] = i;
      i++;                         // nét i + 1 đã xét cùng nét i
    }
  }

  /** Đánh dấu nét viết sai thứ tự: những nét nằm ngoài dãy dài nhất các nét viết đúng thứ tự. */
  function markOrder(res) {
    var items = [];
    res.forEach(function (s, i) {
      if (!s.user.length) return;
      var second = s.kind === 'merge' && i > 0 && res[i - 1].kind === 'merge' && res[i - 1].user[0] === s.user[0];
      items.push({ i: i, pos: s.user[0] + (second ? 0.5 : 0) });
    });

    var len = [];
    var prev = [];
    var end = -1;
    items.forEach(function (it, x) {
      len[x] = 1;
      prev[x] = -1;
      for (var y = 0; y < x; y++) {
        if (items[y].pos < it.pos && len[y] + 1 > len[x]) {
          len[x] = len[y] + 1;
          prev[x] = y;
        }
      }
      if (end < 0 || len[x] > len[end]) end = x;        // ngang nhau thì giữ dãy bắt đầu sớm (lấy nét 1 làm mốc)
    });
    var keep = {};
    for (var x = end; x >= 0; x = prev[x]) keep[x] = true;

    items.forEach(function (it, x) {
      if (keep[x]) return;
      var s = res[it.i];
      s.order = true;
      // so với nét gần nhất trước / sau nó (theo thứ tự chuẩn) được viết đúng thứ tự
      var p = x - 1;
      while (p >= 0 && !keep[p]) p--;
      var q = x + 1;
      while (q < items.length && !keep[q]) q++;
      if (p >= 0 && it.pos < items[p].pos) s.after = res[items[p].i].n;
      else if (q < items.length) s.before = res[items[q].i].n;
    });
  }

  function describe(res, extras, ref) {
    var shapeBad = extras.length + res.filter(function (s) { return s.kind !== 'single' || s.off; }).length;
    if (res.length >= 3 && shapeBad >= Math.max(3, 0.6 * res.length)) {
      return ['Chữ bạn viết còn khác chữ chuẩn khá nhiều. Xem cách viết bên cạnh rồi thử lại nhé.'];
    }

    var out = [];
    var missing = res.filter(function (s) { return s.kind === 'missing'; }).map(function (s) { return s.n; });
    if (missing.length) out.push('Thiếu nét ' + missing.join(', ') + '.');
    if (extras.length) {
      out.push('Thừa ' + extras.length + ' nét (nét thứ ' +
        extras.map(function (j) { return j + 1; }).join(', ') + ' bạn viết).');
    }
    res.forEach(function (s, i) {
      if (s.kind === 'split') out.push('Nét ' + s.n + ' phải viết liền một nét, bạn đã tách làm hai.');
      var next = res[i + 1];
      if (s.kind === 'merge' && next && next.kind === 'merge' && next.user[0] === s.user[0]) {
        out.push('Nét ' + s.n + ' và nét ' + next.n + ' phải viết riêng, bạn đã viết liền làm một.');
      }
    });
    var wrongOrder = res.filter(function (s) { return s.order; });
    if (wrongOrder.length > 2) {
      out.push('Sai thứ tự ở ' + wrongOrder.length + ' nét (nét ' + wrongOrder.map(function (s) { return s.n; }).join(', ') +
        '): so số thứ tự trên chữ bạn viết với chữ chuẩn.');
    } else {
      wrongOrder.forEach(function (s) {
        if (s.after) out.push('Nét ' + s.n + ' phải viết sau nét ' + s.after + '.');
        else if (s.before) out.push('Nét ' + s.n + ' phải viết trước nét ' + s.before + '.');
      });
    }
    res.forEach(function (s, i) {
      if (s.reverse) out.push('Nét ' + s.n + ' viết ngược chiều: phải viết ' + direction(ref[i].pts) + '.');
    });
    var off = { pos: [], form: [], short: [], long: [] };
    res.forEach(function (s) {
      if (s.kind === 'single' && s.off) off[s.off].push(s.n);
    });
    if (off.pos.length) out.push('Nét ' + off.pos.join(', ') + ' lệch vị trí.');
    if (off.form.length) out.push('Nét ' + off.form.join(', ') + ' sai hình dạng.');
    if (off.short.length) out.push('Nét ' + off.short.join(', ') + ' viết quá ngắn.');
    if (off.long.length) out.push('Nét ' + off.long.join(', ') + ' viết quá dài.');

    if (out.length > 6) out = out.slice(0, 5).concat(['… và ' + (out.length - 5) + ' lỗi khác.']);
    return out;
  }

  /** Chiều viết đúng của một nét, theo đoạn đầu nét: "từ trái sang phải", "từ trên xuống"… */
  function direction(pts) {
    var r = resample(pts, 11);
    var dx = r[4][0] - r[0][0];
    var dy = r[4][1] - r[0][1];
    var ax = Math.abs(dx);
    var ay = Math.abs(dy);
    if (ax > 2 * ay) return dx > 0 ? 'từ trái sang phải' : 'từ phải sang trái';
    if (ay > 2 * ax) return dy > 0 ? 'từ trên xuống' : 'từ dưới lên';
    return (dy > 0 ? 'từ trên xuống' : 'từ dưới lên') + ', chéo sang ' + (dx > 0 ? 'phải' : 'trái');
  }

  // ================================================================ Hình học

  /** Một nét: các điểm gốc, độ dài và K điểm cách đều nhau trên nét. */
  function prep(points) {
    return { pts: points, len: lengthOf(points), k: resample(points, K) };
  }

  function move(p, T) {
    return [T.sx * p[0] + T.tx, T.sy * p[1] + T.ty];
  }

  /** Điểm trong khung chữ chuẩn → điểm trên bảng viết (khung 0–1). */
  function back(p, T) {
    return { x: (p[0] - T.tx) / T.sx / BOX, y: (p[1] - T.ty) / T.sy / BOX };
  }

  function distance(u, r) {
    var f = 0;
    var b = 0;
    for (var k = 0; k < K; k++) {
      f += dist(u[k], r[k]);
      b += dist(u[K - 1 - k], r[k]);
    }
    return { fwd: f / K, rev: b / K };
  }

  /** Chiều dài "thô" của nét (đi qua 9 điểm cách đều): không bị nét run tay làm dài ra. */
  function span(k) {
    var len = 0;
    var last = 0;
    for (var i = 4; i < K; i += 4) {
      len += dist(k[last], k[i]);
      last = i;
    }
    return len + dist(k[last], k[K - 1]);
  }

  function lengthOf(pts) {
    var len = 0;
    for (var i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]);
    return len;
  }

  /** Lấy n điểm cách đều nhau theo chiều dài nét. */
  function resample(pts, n) {
    var total = lengthOf(pts);
    var out = [pts[0].slice()];
    if (total < 1e-6) {
      while (out.length < n) out.push(pts[0].slice());
      return out;
    }
    var step = total / (n - 1);
    var target = step;
    var walked = 0;
    for (var i = 1; i < pts.length && out.length < n - 1; i++) {
      var a = pts[i - 1];
      var b = pts[i];
      var seg = dist(a, b);
      while (seg > 0 && walked + seg >= target && out.length < n - 1) {
        var t = (target - walked) / seg;
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        target += step;
      }
      walked += seg;
    }
    var last = pts[pts.length - 1];
    while (out.length < n) out.push(last.slice());
    return out;
  }

  function bounds(strokes) {
    var b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    strokes.forEach(function (s) {
      s.forEach(function (p) {
        b.x0 = Math.min(b.x0, p[0]);
        b.y0 = Math.min(b.y0, p[1]);
        b.x1 = Math.max(b.x1, p[0]);
        b.y1 = Math.max(b.y1, p[1]);
      });
    });
    return b;
  }

  function centroid(pts) {
    var x = 0;
    var y = 0;
    pts.forEach(function (p) { x += p[0]; y += p[1]; });
    return [x / pts.length, y / pts.length];
  }

  function dist(a, b) {
    return Math.sqrt(sq(a[0] - b[0]) + sq(a[1] - b[1]));
  }

  function sq(x) { return x * x; }

  function clamp(x, lo, hi) {
    return Math.max(lo, Math.min(hi, x));
  }

  /**
   * Đường vẽ SVG (M, L, H, V, C, S, Q, T, Z, chữ hoa lẫn chữ thường) → dãy điểm.
   * Đường cong chia nhỏ thành đoạn thẳng; cung tròn (A) không có trong KanjiVG nên coi như đoạn thẳng.
   */
  function pathPoints(d) {
    var tokens = String(d || '').match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
    var pts = [];
    var i = 0;
    var cmd = '';
    var x = 0;
    var y = 0;
    var startX = 0;
    var startY = 0;
    var ctrl = null;               // điểm điều khiển cuối của đường cong trước (để S / T lấy đối xứng)
    var ctrlType = '';

    function isCmd(t) { return /^[A-Za-z]$/.test(t); }
    function num() { return parseFloat(tokens[i++]); }

    function bezier(cx1, cy1, cx2, cy2, ex, ey, cubic) {
      for (var s = 1; s <= 12; s++) {
        var t = s / 12;
        var u = 1 - t;
        if (cubic) {
          pts.push([u * u * u * x + 3 * u * u * t * cx1 + 3 * u * t * t * cx2 + t * t * t * ex,
                    u * u * u * y + 3 * u * u * t * cy1 + 3 * u * t * t * cy2 + t * t * t * ey]);
        } else {
          pts.push([u * u * x + 2 * u * t * cx1 + t * t * ex, u * u * y + 2 * u * t * cy1 + t * t * ey]);
        }
      }
      x = ex;
      y = ey;
    }

    while (i < tokens.length) {
      if (isCmd(tokens[i])) cmd = tokens[i++];
      else if (!cmd) { i++; continue; }
      var rel = cmd === cmd.toLowerCase();
      var C = cmd.toUpperCase();
      var ox = rel ? x : 0;
      var oy = rel ? y : 0;
      var nextCtrl = null;
      var x1, y1, x2, y2;
      if (C === 'Z') {
        x = startX;
        y = startY;
        pts.push([x, y]);
        cmd = '';
        continue;
      }
      if (i >= tokens.length || isCmd(tokens[i])) { cmd = ''; continue; }
      switch (C) {
        case 'M':
          x = ox + num();
          y = oy + num();
          startX = x;
          startY = y;
          pts.push([x, y]);
          cmd = rel ? 'l' : 'L';     // các cặp số tiếp theo sau M là lệnh L
          break;
        case 'L':
          x = ox + num();
          y = oy + num();
          pts.push([x, y]);
          break;
        case 'H':
          x = ox + num();
          pts.push([x, y]);
          break;
        case 'V':
          y = oy + num();
          pts.push([x, y]);
          break;
        case 'C':
          x1 = ox + num(); y1 = oy + num(); x2 = ox + num(); y2 = oy + num();
          nextCtrl = [x2, y2];
          bezier(x1, y1, x2, y2, ox + num(), oy + num(), true);
          break;
        case 'S':
          x1 = ctrlType === 'C' && ctrl ? 2 * x - ctrl[0] : x;
          y1 = ctrlType === 'C' && ctrl ? 2 * y - ctrl[1] : y;
          x2 = ox + num(); y2 = oy + num();
          nextCtrl = [x2, y2];
          bezier(x1, y1, x2, y2, ox + num(), oy + num(), true);
          break;
        case 'Q':
          x1 = ox + num(); y1 = oy + num();
          nextCtrl = [x1, y1];
          bezier(x1, y1, 0, 0, ox + num(), oy + num(), false);
          break;
        case 'T':
          x1 = ctrlType === 'Q' && ctrl ? 2 * x - ctrl[0] : x;
          y1 = ctrlType === 'Q' && ctrl ? 2 * y - ctrl[1] : y;
          nextCtrl = [x1, y1];
          bezier(x1, y1, 0, 0, ox + num(), oy + num(), false);
          break;
        case 'A':
          i += 5;
          x = ox + num();
          y = oy + num();
          pts.push([x, y]);
          break;
        default:
          i++;
      }
      if (isNaN(x) || isNaN(y)) break;   // dữ liệu hỏng: dừng ở đây
      ctrl = nextCtrl;
      ctrlType = nextCtrl ? (C === 'C' || C === 'S' ? 'C' : 'Q') : '';
    }
    return pts.length ? pts : [[0, 0]];
  }

  /** Ghép cặp chi phí nhỏ nhất (thuật toán Hungary) cho ma trận vuông; trả về cột được chọn cho mỗi hàng. */
  function hungarian(a) {
    var n = a.length;
    var u = [];
    var v = [];
    var p = [];
    var way = [];
    var i, j;
    for (j = 0; j <= n; j++) {
      u.push(0);
      v.push(0);
      p.push(0);
      way.push(0);
    }
    for (i = 1; i <= n; i++) {
      p[0] = i;
      var j0 = 0;
      var minv = [];
      var used = [];
      for (j = 0; j <= n; j++) {
        minv.push(Infinity);
        used.push(false);
      }
      do {
        used[j0] = true;
        var i0 = p[j0];
        var delta = Infinity;
        var j1 = 0;
        for (j = 1; j <= n; j++) {
          if (used[j]) continue;
          var cur = a[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) {
            minv[j] = cur;
            way[j] = j0;
          }
          if (minv[j] < delta) {
            delta = minv[j];
            j1 = j;
          }
        }
        for (j = 0; j <= n; j++) {
          if (used[j]) {
            u[p[j]] += delta;
            v[j] -= delta;
          } else {
            minv[j] -= delta;
          }
        }
        j0 = j1;
      } while (p[j0] !== 0);
      do {
        var j2 = way[j0];
        p[j0] = p[j2];
        j0 = j2;
      } while (j0);
    }
    var col = [];
    for (j = 1; j <= n; j++) col[p[j] - 1] = j - 1;
    return col;
  }
})();
