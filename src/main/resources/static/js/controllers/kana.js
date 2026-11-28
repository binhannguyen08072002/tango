/* Trang Bảng chữ Kana: xem bảng Hiragana / Katakana, nghe phát âm, luyện nhận mặt chữ. */
(function () {
  'use strict';

  angular.module('tangoApp').controller('KanaController', KanaController);

  KanaController.$inject = ['$scope', '$timeout', 'Ja', 'Tts', 'Prefs'];
  function KanaController($scope, $timeout, Ja, Tts, Prefs) {
    var vm = this;
    var timer = null;

    vm.script = Prefs.get('kanaScript', 'hira');     // 'hira' | 'kata'
    vm.groups = Ja.groups;
    vm.allRows = [];
    Ja.groups.forEach(function (g) { vm.allRows = vm.allRows.concat(g.rows); });
    vm.selected = Prefs.get('kanaRows', { a: true, k: true, s: true, t: true, n: true });
    vm.mode = Prefs.get('kanaMode', 'type');         // 'type': nhìn kana gõ romaji · 'choose': nhìn romaji chọn kana
    vm.p = null;                                      // phiên luyện tập đang chạy

    vm.display = function (kana) { return vm.script === 'kata' ? Ja.toKatakana(kana) : kana; };
    vm.setScript = function (s) { vm.script = s; Prefs.set('kanaScript', s); };
    vm.play = function (cell) {
      if (!cell) return;
      vm.active = cell;
      Tts.speak(vm.display(cell[0]), 'JA');
    };

    // ------------------------------------------------------------ Chọn hàng để luyện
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
    vm.pool = function () {
      var cells = [];
      vm.allRows.forEach(function (r) {
        if (vm.selected[r.id]) cells = cells.concat(r.cells.filter(Boolean));
      });
      return cells;
    };

    // ------------------------------------------------------------ Luyện tập
    vm.start = function () {
      var pool = vm.pool();
      if (!pool.length) return;
      vm.p = { pool: pool, correct: 0, total: 0, streak: 0, best: 0, mistakes: {}, mistakeList: [], retry: [], cur: null };
      next();
    };

    vm.stop = function () {
      $timeout.cancel(timer);
      vm.p = null;
    };

    vm.answerType = function () {
      var c = vm.p && vm.p.cur;
      if (!c) return;
      if (c.answered) { next(); return; }
      if (!c.input || !c.input.trim()) return;
      c.answered = true;
      c.correct = Ja.checkKana(c.input, c.cell);
      record(c);
    };

    vm.answerChoose = function (opt) {
      var c = vm.p && vm.p.cur;
      if (!c || c.answered) return;
      c.chosen = opt;
      c.answered = true;
      c.correct = opt === c.cell || opt[1] === c.cell[1];
      record(c);
    };

    vm.next = next;

    vm.optionClass = function (opt) {
      var c = vm.p.cur;
      if (!c.answered) return '';
      if (opt === c.cell) return 'right';
      if (opt === c.chosen) return 'wrong';
      return 'dim';
    };

    function next() {
      $timeout.cancel(timer);
      var p = vm.p;
      if (!p) return;
      var cell;
      if (p.retry.length && Math.random() < 0.4) {
        cell = p.retry.shift();                       // chữ hay sai được hỏi lại sớm
      } else {
        do {
          cell = p.pool[Math.floor(Math.random() * p.pool.length)];
        } while (p.pool.length > 1 && p.cur && cell === p.cur.cell);
      }
      p.cur = { cell: cell, input: '', answered: false, correct: false };
      if (vm.mode === 'choose') p.cur.options = options(cell, p.pool);
    }

    function record(c) {
      var p = vm.p;
      p.total++;
      Tts.speak(vm.display(c.cell[0]), 'JA');
      if (c.correct) {
        p.correct++;
        p.streak++;
        p.best = Math.max(p.best, p.streak);
        timer = $timeout(next, 750);
      } else {
        p.streak = 0;
        p.mistakes[c.cell[0]] = (p.mistakes[c.cell[0]] || 0) + 1;
        p.retry.push(c.cell);
        p.mistakeList = Object.keys(p.mistakes).map(function (k) {
          return { kana: k, romaji: Ja.romajiOfKana(k), count: p.mistakes[k] };
        }).sort(function (a, b) { return b.count - a.count; });
      }
    }

    function options(cell, pool) {
      var others = shuffle(pool.filter(function (c) { return c !== cell && c[1] !== cell[1]; })).slice(0, 3);
      return shuffle(others.concat([cell]));
    }

    $scope.$on('$destroy', function () { $timeout.cancel(timer); });
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
})();
