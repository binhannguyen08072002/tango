/*
 * Luyện Kanji: câu hỏi tạo tự động từ sổ chữ Hán.
 *  - meaning:   nhìn chữ → chọn âm Hán Việt và nghĩa
 *  - reading:   nhìn từ ví dụ (学校) → chọn cách đọc (がっこう)
 *  - recognize: nhìn âm Hán Việt và nghĩa → chọn đúng mặt chữ (chữ nhiễu có số nét gần giống)
 *  - write:     nhìn âm Hán Việt và nghĩa → tự viết; viết đủ nét là máy tự chấm (thứ tự, chiều, vị trí từng nét)
 * Phím tắt: 1-4 chọn đáp án, Enter chấm bài / câu tiếp.
 * Bài viết khi chưa tải được thứ tự nét (mất mạng): xem đáp án rồi tự chấm, 1 viết đúng, 2 chưa đúng.
 */
(function () {
  'use strict';

  angular.module('tangoApp').controller('KanjiPracticeController', KanjiPracticeController);

  var MODES = [
    { id: 'meaning', icon: 'eye', name: 'Đoán nghĩa', desc: 'Nhìn chữ, chọn âm Hán Việt và nghĩa.' },
    { id: 'reading', icon: 'sound', name: 'Cách đọc', desc: 'Nhìn từ có chữ Hán, chọn cách đọc đúng.' },
    { id: 'recognize', icon: 'search', name: 'Nhận mặt chữ', desc: 'Nhìn âm Hán Việt và nghĩa, chọn đúng chữ.' },
    { id: 'write', icon: 'pen', name: 'Tập viết', desc: 'Tự viết theo trí nhớ, máy chấm thứ tự và chiều từng nét.' }
  ];

  var AUTO_CHECK_MS = 700;      // viết đủ nét rồi dừng bút chừng này thì máy tự chấm

  KanjiPracticeController.$inject = ['$scope', '$document', '$rootScope', '$timeout', 'Api', 'Tts', 'KanjiData', 'Prefs', 'StrokeCheck'];
  function KanjiPracticeController($scope, $document, $rootScope, $timeout, Api, Tts, KanjiData, Prefs, StrokeCheck) {
    var vm = this;
    vm.modes = MODES;
    vm.counts = [5, 10, 15, 20];
    vm.cfg = angular.extend({ mode: 'meaning', level: null, count: 10, learnedOnly: false }, Prefs.get('kanjiPracticeCfg', {}));
    if (!vm.cfg.level) vm.cfg.level = null;
    vm.state = 'setup';
    vm.pad = {};

    Api.kanjiLevels().then(function (levels) {
      vm.levels = levels;
      if (vm.cfg.level && levels.indexOf(vm.cfg.level) < 0) vm.cfg.level = null;
    });

    vm.start = function () {
      if (vm.starting) return;
      vm.error = null;
      vm.starting = true;
      Prefs.set('kanjiPracticeCfg', vm.cfg);
      Api.kanjiList().then(function (all) {
        var pool = all.filter(function (k) {
          return (!vm.cfg.level || k.level === vm.cfg.level) && (!vm.cfg.learnedOnly || k.status !== 'NEW');
        });
        var questions = build(vm.cfg.mode, pool, all, vm.cfg.count, KanjiData);
        if (!questions.length) {
          vm.error = emptyMessage(vm.cfg, pool, all);
          return;
        }
        vm.mode = vm.cfg.mode;
        vm.questions = questions;
        vm.i = 0;
        vm.score = 0;
        vm.q = questions[0];
        vm.state = 'playing';
        if (vm.mode === 'write') {
          // tải sẵn thứ tự nét của cả bài để chấm (lần đầu mỗi chữ cần mạng)
          questions.forEach(function (q) { KanjiData.strokes(q.k.character).catch(angular.noop); });
        }
      }).catch(function (err) {
        vm.error = Api.message(err);
      }).finally(function () {
        vm.starting = false;
      });
    };

    // ------------------------------------------------------------ Trả lời
    vm.choose = function (i) {
      var q = vm.q;
      if (!q || q.write || q.answered || i >= q.options.length) return;
      q.chosen = i;
      q.answered = true;
      q.correct = i === q.answer;
      if (q.correct) vm.score++;
      say(q);
    };

    // ------------------------------------------------------------ Bài viết: máy tự chấm
    var autoTimer = null;

    /** Mỗi câu viết: lấy thứ tự nét chuẩn để chấm (chưa hiện ra cho bạn xem). */
    $scope.$watch('vm.q', function (q) {
      cancelAuto();
      if (!q || !q.write || q.ref || q.refFailed) return;
      KanjiData.strokes(q.k.character).then(function (d) {
        q.ref = d;
        autoCheck();
      }, function () {
        q.refFailed = true;          // không tải được: xem đáp án rồi tự chấm như cũ
      });
    });
    $scope.$watch('vm.pad.count', function (now, before) {
      if (now > before) autoCheck();     // chỉ tự chấm ngay sau khi viết xong một nét (hoàn tác thì không)
      else cancelAuto();
    });
    $scope.$watch('vm.pad.busy', function (busy) { if (busy) cancelAuto(); });
    $scope.$on('$destroy', cancelAuto);

    /** Viết đủ số nét thì chờ một chút (để kịp viết thêm hay hoàn tác) rồi tự chấm. */
    function autoCheck() {
      cancelAuto();
      var q = vm.q;
      if (vm.state !== 'playing' || !q || !q.write || q.answered || !q.ref || vm.pad.busy) return;
      if ((vm.pad.count || 0) < q.ref.strokes.length) return;
      vm.autoPending = true;
      autoTimer = $timeout(function () {
        autoTimer = null;
        vm.autoPending = false;
        vm.check();
      }, AUTO_CHECK_MS);
    }

    function cancelAuto() {
      if (autoTimer) $timeout.cancel(autoTimer);
      autoTimer = null;
      vm.autoPending = false;
    }

    /** Bài viết: máy chấm chữ bạn viết theo thứ tự nét chuẩn. */
    vm.check = function () {
      var q = vm.q;
      if (!q || !q.write || q.answered || !q.ref || !vm.pad.count || vm.pad.busy) return;
      cancelAuto();
      var r = StrokeCheck.judge(q.ref.strokes, vm.pad.strokes());
      q.result = r;
      q.correct = r.pass;
      if (r.pass) vm.score++;
      q.answered = true;
      q.revealed = true;
      q.play = 1;
      vm.pad.show(r.marks);
      say(q);
    };

    /** Không nhớ ra chữ: xem đáp án, tính là viết chưa đúng. */
    vm.giveUp = function () {
      var q = vm.q;
      if (!q || !q.write || q.answered) return;
      cancelAuto();
      q.gaveUp = true;
      q.correct = false;
      q.answered = true;
      q.revealed = true;
      q.play = 1;
      say(q);
    };

    /** Máy chấm nhầm (chữ viết đúng mà bị chấm sai): tính lại là đúng. */
    vm.accept = function () {
      var q = vm.q;
      if (!q || !q.result || q.correct) return;
      q.correct = true;
      q.accepted = true;
      vm.score++;
    };

    /** Chưa tải được thứ tự nét: xem đáp án (chữ chuẩn được vẽ lại từng nét) rồi tự chấm. */
    vm.reveal = function () {
      var q = vm.q;
      if (!q || !q.write || q.revealed) return;
      q.revealed = true;
      q.play = 1;
      say(q);
    };

    vm.grade = function (ok) {
      var q = vm.q;
      if (!q || !q.write || !q.revealed || q.answered) return;
      q.answered = true;
      q.correct = !!ok;
      if (ok) vm.score++;
    };

    /** Dòng kết luận trong khung nhận xét. */
    vm.verdict = function (q) {
      if (!q.write) return q.correct ? 'Chính xác!' : 'Chưa đúng, đáp án là:';
      if (q.accepted) return 'Đã tính là viết đúng.';
      if (q.result) return q.result.summary;
      return q.correct ? 'Chính xác!' : 'Viết lại vài lần cho nhớ nhé:';
    };

    vm.replay = function () { if (vm.q) vm.q.play = (vm.q.play || 0) + 1; };

    vm.next = function () {
      if (!vm.q || !vm.q.answered) return;
      if (vm.pad.clear) vm.pad.clear();
      if (vm.i < vm.questions.length - 1) {
        vm.i++;
        vm.q = vm.questions[vm.i];
      } else {
        finish();
      }
    };

    vm.optionClass = function (q, i) {
      if (!q.answered) return '';
      if (i === q.answer) return 'right';
      if (i === q.chosen) return 'wrong';
      return 'dim';
    };

    vm.say = function (q) { say(q); };

    vm.quit = function () {
      if (!window.confirm('Dừng bài luyện? Kết quả bài đang làm sẽ không được lưu.')) return;
      cancelAuto();
      vm.state = 'setup';
    };

    function say(q) {
      if (q.ex) Tts.speak(q.ex.reading || q.ex.word, 'JA');
      else Tts.speak(KanjiData.speech(q.k), 'JA');
    }

    function finish() {
      vm.state = 'result';
      vm.pct = Math.round(100 * vm.score / vm.questions.length);
      vm.wrong = vm.questions.filter(function (q) { return !q.correct; });
      vm.q = null;
      Api.logPractice({ skill: 'KANJI', language: 'JA', items: vm.questions.length, score: vm.pct })
        .then(function () { $rootScope.refreshDue(); })
        .catch(function (err) { $rootScope.toast(Api.message(err), 'error'); });
    }

    // ------------------------------------------------------------ Phím tắt
    function onKey(e) {
      if (vm.state !== 'playing' || !vm.q || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName)) return;
      var q = vm.q;
      if (e.key === 'Enter') {
        e.preventDefault();
        $scope.$apply(function () {
          if (q.answered) vm.next();
          else if (q.write && q.ref) vm.check();
          else if (q.write && q.refFailed && !q.revealed) vm.reveal();
        });
      } else if (/^[1-4]$/.test(e.key)) {
        $scope.$apply(function () {
          if (!q.write) vm.choose(+e.key - 1);
          else if (q.refFailed && q.revealed && (e.key === '1' || e.key === '2')) vm.grade(e.key === '1');
        });
      }
    }
    $document.on('keydown', onKey);
    $scope.$on('$destroy', function () { $document.off('keydown', onKey); });
  }

  // ------------------------------------------------------------ Tạo câu hỏi
  function build(mode, pool, all, count, kd) {
    if (mode === 'reading') return buildReading(pool, all, count, kd);
    var list = shuffle(pool.slice()).slice(0, count);
    if (mode === 'write') {
      return list.map(function (k) { return { k: k, write: true, answered: false, correct: false }; });
    }
    if (all.length < 4) return [];
    return list.map(function (k) {
      var others = shuffle(all.filter(function (x) { return x.id !== k.id; }));
      var picks;
      if (mode === 'recognize') {
        // chữ nhiễu có số nét gần giống, nhìn dễ nhầm hơn
        var n = k.strokes || 0;
        picks = others.slice().sort(function (a, b) {
          return Math.abs((a.strokes || 0) - n) - Math.abs((b.strokes || 0) - n);
        });
      } else {
        // khác cả âm Hán Việt lẫn nghĩa để không có hai đáp án đúng
        picks = others.filter(function (x) { return label(x) !== label(k) && x.meaning !== k.meaning; });
      }
      var options = shuffle([k].concat(picks.slice(0, 3)));
      return { k: k, options: options, answer: options.indexOf(k), chosen: -1, answered: false, correct: false };
    });
  }

  /** Câu hỏi cách đọc: mỗi từ ví dụ là một câu, phương án nhiễu là cách đọc của từ khác. */
  function buildReading(pool, all, count, kd) {
    function examplesOf(list) {
      var out = [];
      list.forEach(function (k) {
        kd.parseExamples(k.examples).forEach(function (e) {
          if (e.reading && e.word !== e.reading) out.push({ k: k, ex: e });
        });
      });
      return out;
    }
    var items = examplesOf(pool);
    var readings = unique(examplesOf(all).map(function (x) { return x.ex.reading; }));
    if (readings.length < 4) return [];

    // mỗi chữ một từ trước, đủ chữ rồi mới lấy thêm từ thứ hai
    var seen = {};
    var first = [];
    var rest = [];
    shuffle(items).forEach(function (x) {
      (seen[x.k.id] ? rest : first).push(x);
      seen[x.k.id] = true;
    });
    return first.concat(rest).slice(0, count).map(function (x) {
      var wrong = shuffle(readings.filter(function (r) { return r !== x.ex.reading; })).slice(0, 3);
      var options = shuffle([x.ex.reading].concat(wrong));
      return {
        k: x.k, ex: x.ex, parts: kd.mark(x.ex.word, x.k.character),
        options: options, answer: options.indexOf(x.ex.reading), chosen: -1, answered: false, correct: false
      };
    });
  }

  function emptyMessage(cfg, pool, all) {
    if (!all.length) return 'Sổ Kanji đang trống. Hãy thêm vài chữ Hán trước.';
    if (!pool.length) {
      return cfg.learnedOnly
        ? 'Chưa có chữ nào đã học' + (cfg.level ? ' ở cấp ' + cfg.level : '') + '. Hãy ôn vài chữ ở trang Ôn tập, hoặc bỏ chọn “Chỉ chữ đã học”.'
        : 'Không có chữ nào ở cấp ' + cfg.level + '.';
    }
    if (cfg.mode === 'reading') return 'Chưa đủ từ ví dụ có cách đọc để làm bài. Hãy thêm từ ví dụ (từ | cách đọc | nghĩa) cho các chữ.';
    return 'Cần ít nhất 4 chữ trong sổ để tạo câu hỏi trắc nghiệm.';
  }

  function label(k) { return (k.hanViet || '').split(/[,;、]/)[0].trim(); }

  function unique(list) {
    return list.filter(function (x, i) { return list.indexOf(x) === i; });
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
})();
