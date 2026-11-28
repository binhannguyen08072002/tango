/*
 * Trang Bảng chữ Kana: xem bảng Hiragana / Katakana, nghe phát âm, luyện mặt chữ.
 *
 * Ba cách luyện:
 *  - write:  nhìn romaji, TỰ VIẾT chữ lên bảng, máy chấm theo thứ tự nét (dữ liệu KanjiVG, cùng máy chấm với chữ Hán)
 *  - type:   nhìn chữ, gõ romaji
 *  - choose: nhìn romaji, chọn chữ
 * Thứ tự: lần lượt theo bảng (từ đầu đến cuối) hoặc ngẫu nhiên. Mỗi lượt đi qua mỗi chữ đã chọn đúng một lần,
 * hết lượt thì xem kết quả và luyện lại riêng các chữ sai. Đang luyện thì ẩn bảng chữ để viết bằng trí nhớ.
 */
(function () {
  'use strict';

  angular.module('tangoApp').controller('KanaController', KanaController);

  var AUTO_CHECK_MS = 600;     // viết đủ nét rồi dừng bút chừng này thì máy tự chấm
  var NEXT_MS = 900;           // trả lời đúng thì tự sang chữ tiếp sau chừng này
  var PRELOAD = 4;             // tải trước thứ tự nét của vài chữ sắp tới

  KanaController.$inject = ['$scope', '$timeout', '$document', 'Ja', 'Tts', 'Prefs', 'KanjiData', 'StrokeCheck'];
  function KanaController($scope, $timeout, $document, Ja, Tts, Prefs, KanjiData, StrokeCheck) {
    var vm = this;
    var timer = null;            // tự sang chữ tiếp
    var autoTimer = null;        // tự chấm chữ vừa viết

    vm.script = Prefs.get('kanaScript', 'hira');     // 'hira' | 'kata'
    vm.groups = Ja.groups;
    vm.allRows = [];
    Ja.groups.forEach(function (g) { vm.allRows = vm.allRows.concat(g.rows); });
    vm.selected = Prefs.get('kanaRows', { a: true, k: true, s: true, t: true, n: true });
    vm.mode = Prefs.get('kanaMode', 'write');        // 'write' | 'type' | 'choose'
    vm.order = Prefs.get('kanaOrder', 'seq');        // 'seq': lần lượt theo bảng · 'random': ngẫu nhiên
    vm.pad = {};                                      // bảng viết (draw-pad)
    vm.p = null;                                      // lượt luyện đang chạy

    vm.display = function (kana) { return vm.script === 'kata' ? Ja.toKatakana(kana) : kana; };
    vm.setScript = function (s) { vm.script = s; Prefs.set('kanaScript', s); };
    vm.play = function (cell) {
      if (!cell) return;
      vm.active = cell;
      Tts.speak(vm.display(cell[0]), 'JA');
    };

    // ------------------------------------------------------------ Chọn hàng, cách luyện, thứ tự
    vm.toggleRow = function (id) {
      vm.selected[id] = !vm.selected[id];
      Prefs.set('kanaRows', vm.selected);
    };
    vm.selectRows = function (which) {
      vm.selected = {};
      vm.allRows.forEach(function (r) {
        vm.selected[r.id] = which === 'all' || (which === 'basic' && r.group === 'basic');
      });
      Prefs.set('kanaRows', vm.selected);
    };
    vm.setMode = function (m) { vm.mode = m; Prefs.set('kanaMode', m); };
    vm.setOrder = function (o) { vm.order = o; Prefs.set('kanaOrder', o); };

    /** Các chữ của những hàng đã chọn, theo đúng thứ tự trong bảng */
    vm.pool = function () {
      var cells = [];
      vm.allRows.forEach(function (r) {
        if (vm.selected[r.id]) cells = cells.concat(r.cells.filter(Boolean));
      });
      return cells;
    };

    // ------------------------------------------------------------ Một lượt luyện
    /** cells: luyện lại một nhóm chữ (vd. các chữ sai); không truyền thì lấy các hàng đang chọn */
    vm.start = function (cells) {
      var pool = (cells || vm.pool()).slice();
      if (!pool.length) return;
      vm.p = {
        pool: pool,
        queue: vm.order === 'random' ? shuffle(pool.slice()) : pool.slice(),
        i: -1, correct: 0, total: 0, streak: 0, best: 0,
        mistakes: {}, mistakeList: [], wrongCells: [], cur: null, done: false
      };
      next();
    };

    vm.stop = function () {
      cancelTimers();
      vm.p = null;
    };

    vm.next = next;

    function next() {
      cancelTimers();
      var p = vm.p;
      if (!p) return;
      p.i++;
      if (p.i >= p.queue.length) {
        p.cur = null;
        p.done = true;
        return;
      }
      var cell = p.queue[p.i];
      p.cur = { cell: cell, input: '', answered: false, correct: false };
      if (vm.mode === 'choose') p.cur.options = options(cell, p.pool);
      if (vm.mode === 'write') startWriting(p.cur);
    }

    /** Ghi nhận câu trả lời lần đầu của một chữ (viết lại sau khi sai thì không tính điểm lại) */
    function record(c) {
      var p = vm.p;
      p.total++;
      Tts.speak(vm.display(c.cell[0]), 'JA');
      if (c.correct) {
        p.correct++;
        p.streak++;
        p.best = Math.max(p.best, p.streak);
        timer = $timeout(next, NEXT_MS);
      } else {
        p.streak = 0;
        p.mistakes[c.cell[0]] = (p.mistakes[c.cell[0]] || 0) + 1;
        if (p.wrongCells.indexOf(c.cell) < 0) p.wrongCells.push(c.cell);
        p.mistakeList = Object.keys(p.mistakes).map(function (k) {
          return { kana: k, romaji: Ja.romajiOfKana(k), count: p.mistakes[k] };
        }).sort(function (a, b) { return b.count - a.count; });
      }
    }

    // ------------------------------------------------------------ Nhìn chữ, gõ romaji
    vm.answerType = function () {
      var c = vm.p && vm.p.cur;
      if (!c) return;
      if (c.answered) { next(); return; }
      if (!c.input || !c.input.trim()) return;
      c.answered = true;
      c.correct = Ja.checkKana(c.input, c.cell);
      record(c);
    };

    // ------------------------------------------------------------ Nhìn romaji, chọn chữ
    vm.answerChoose = function (opt) {
      var c = vm.p && vm.p.cur;
      if (!c || c.answered) return;
      c.chosen = opt;
      c.answered = true;
      c.correct = opt === c.cell || opt[1] === c.cell[1];
      record(c);
    };

    vm.optionClass = function (opt) {
      var c = vm.p.cur;
      if (!c.answered) return '';
      if (opt === c.cell) return 'right';
      if (opt === c.chosen) return 'wrong';
      return 'dim';
    };

    function options(cell, pool) {
      var others = shuffle(pool.filter(function (c) { return c !== cell && c[1] !== cell[1]; })).slice(0, 3);
      return shuffle(others.concat([cell]));
    }

    // ------------------------------------------------------------ Nhìn romaji, tự viết
    /**
     * Mỗi chữ cần viết có thể gồm nhiều ký tự: âm ghép きゃ = き + ゃ (viết lần lượt từng ký tự).
     * c.chars: các ký tự · c.ci: đang viết ký tự thứ mấy · c.ref: thứ tự nét chuẩn của ký tự đó
     */
    function startWriting(c) {
      c.chars = Array.from(vm.display(c.cell[0]));
      c.ci = 0;
      c.revealed = false;
      if (vm.pad.clear) vm.pad.clear();
      loadRef(c);
      preload();
    }

    function loadRef(c) {
      var ch = c.chars[c.ci];
      c.ref = null;
      c.refFailed = false;
      KanjiData.strokes(ch).then(function (d) {
        if (!isCurrent(c, ch)) return;
        c.ref = d;
        autoCheck();
      }, function () {
        if (isCurrent(c, ch)) c.refFailed = true;      // chưa tải được: xem chữ mẫu rồi tự chấm
      });
    }

    function isCurrent(c, ch) {
      return vm.p && vm.p.cur === c && c.chars[c.ci] === ch;
    }

    /** Tải sẵn thứ tự nét của vài chữ sắp tới để viết xong là chấm ngay */
    function preload() {
      var p = vm.p;
      p.queue.slice(p.i + 1, p.i + 1 + PRELOAD).forEach(function (cell) {
        Array.from(vm.display(cell[0])).forEach(function (ch) { KanjiData.strokes(ch).catch(angular.noop); });
      });
    }

    $scope.$watch('vm.pad.count', function (now, before) {
      if (now > before) autoCheck();      // chỉ tự chấm ngay sau khi viết xong một nét (hoàn tác thì không)
      else cancelAuto();
    });
    $scope.$watch('vm.pad.busy', function (busy) { if (busy) cancelAuto(); });

    /** Viết đủ số nét thì chờ một chút (để kịp viết thêm hay hoàn tác) rồi tự chấm */
    function autoCheck() {
      cancelAuto();
      var c = vm.p && vm.p.cur;
      if (vm.mode !== 'write' || !c || !c.chars || c.answered || !c.ref || vm.pad.busy) return;
      if ((vm.pad.count || 0) < c.ref.strokes.length) return;
      vm.autoPending = true;
      autoTimer = $timeout(function () {
        autoTimer = null;
        vm.autoPending = false;
        vm.check();
      }, AUTO_CHECK_MS);
    }

    /** Chấm ký tự vừa viết. Âm ghép: đúng ký tự đầu thì xoá bảng, viết tiếp ký tự sau. */
    vm.check = function () {
      var c = vm.p && vm.p.cur;
      if (!c || !c.chars || c.answered || !c.ref || !vm.pad.count || vm.pad.busy) return;
      cancelAuto();
      var r = StrokeCheck.judge(c.ref.strokes, vm.pad.strokes());
      c.result = r;
      if (r.pass && c.ci < c.chars.length - 1) {
        c.ci++;
        c.result = null;
        vm.pad.clear();
        loadRef(c);
        return;
      }
      finishWriting(c, r.pass);
      vm.pad.show(r.marks);
    };

    /** Không nhớ ra: xem chữ mẫu, tính là chưa đúng */
    vm.giveUp = function () {
      var c = vm.p && vm.p.cur;
      if (!c || !c.chars || c.answered) return;
      c.gaveUp = true;
      finishWriting(c, false);
    };

    /** Máy chấm nhầm (viết đúng mà bị chấm sai): tính lại là đúng */
    vm.accept = function () {
      var c = vm.p && vm.p.cur;
      if (!c || !c.result || c.correct || c.retry) return;
      c.correct = true;
      c.accepted = true;
      var p = vm.p;
      p.correct++;
      p.streak++;
      p.best = Math.max(p.best, p.streak);
      p.mistakes[c.cell[0]]--;
      if (!p.mistakes[c.cell[0]]) delete p.mistakes[c.cell[0]];
      p.wrongCells.splice(p.wrongCells.indexOf(c.cell), 1);
      p.mistakeList = p.mistakeList.filter(function (m) { return p.mistakes[m.kana]; });
    };

    /** Chưa tải được thứ tự nét: tự so với chữ mẫu */
    vm.grade = function (ok) {
      var c = vm.p && vm.p.cur;
      if (!c || !c.revealed || c.answered) return;
      finishWriting(c, !!ok);
    };
    vm.reveal = function () {
      var c = vm.p && vm.p.cur;
      if (!c || c.revealed) return;
      c.revealed = true;
      c.play = (c.play || 0) + 1;
    };

    /** Viết lại chữ vừa sai (hay vừa xem mẫu) cho nhớ: không tính điểm lại, ẩn chữ mẫu để viết bằng trí nhớ */
    vm.retry = function () {
      var c = vm.p && vm.p.cur;
      if (!c || !c.answered) return;
      cancelTimers();
      c.retry = true;
      c.answered = false;
      c.revealed = false;
      c.result = null;
      c.gaveUp = false;
      if (c.refFailed) c.ci = 0;
      vm.pad.clear();
      if (!c.ref) loadRef(c);
    };

    vm.replay = function () {
      var c = vm.p && vm.p.cur;
      if (c) c.play = (c.play || 0) + 1;
    };

    function finishWriting(c, pass) {
      c.answered = true;
      c.revealed = true;
      c.play = (c.play || 0) + 1;
      if (c.retry) {
        // viết lại: chỉ báo kết quả, đúng thì sang chữ tiếp
        c.retryPass = pass;
        Tts.speak(vm.display(c.cell[0]), 'JA');
        if (pass) timer = $timeout(next, NEXT_MS);
        return;
      }
      c.correct = pass;
      record(c);
    }

    /** Dòng kết luận sau khi chấm */
    vm.verdict = function (c) {
      if (c.retry) return c.retryPass ? 'Viết lại đúng rồi!' : 'Vẫn chưa đúng, xem lại thứ tự nét nhé.';
      if (c.accepted) return 'Đã tính là viết đúng.';
      if (c.gaveUp) return 'Xem kỹ thứ tự nét rồi bấm "Viết lại" để tự viết một lần:';
      if (c.result) return c.result.summary;
      return c.correct ? 'Chính xác!' : 'Chưa đúng.';
    };

    // ------------------------------------------------------------ Phím tắt (chế độ tự viết)
    function onKey(e) {
      if (vm.mode !== 'write' || !vm.p || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName)) return;
      var c = vm.p.cur;
      if (!c) return;                    // hết lượt: chọn nút ở màn kết quả
      if (e.key === 'Enter') {
        e.preventDefault();
        $scope.$apply(function () {
          if (c.answered) next();
          else if (c.ref) vm.check();
          else if (c.refFailed && !c.revealed) vm.reveal();
        });
      } else if ((e.key === 'r' || e.key === 'R') && c.answered) {
        $scope.$apply(vm.retry);
      }
    }
    $document.on('keydown', onKey);

    function cancelAuto() {
      if (autoTimer) $timeout.cancel(autoTimer);
      autoTimer = null;
      vm.autoPending = false;
    }

    function cancelTimers() {
      $timeout.cancel(timer);
      cancelAuto();
    }

    $scope.$on('$destroy', function () {
      cancelTimers();
      $document.off('keydown', onKey);
    });
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
})();
