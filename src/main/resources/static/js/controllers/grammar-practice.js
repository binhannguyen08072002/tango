/*
 * Luyện ngữ pháp: bài tập tạo tự động từ câu ví dụ.
 *  - Điền chỗ trống: phần trong [ ] bị che, chọn 1 trong 4 phương án
 *  - Sắp xếp câu: bấm các cụm từ theo đúng thứ tự
 * Phím tắt: 1-4 chọn đáp án, Enter sang câu tiếp.
 */
(function () {
  'use strict';

  angular.module('tangoApp').controller('GrammarPracticeController', GrammarPracticeController);

  GrammarPracticeController.$inject = ['$scope', '$document', '$rootScope', 'Api', 'Tts', 'Txt', 'Prefs', 'Study'];
  function GrammarPracticeController($scope, $document, $rootScope, Api, Tts, Txt, Prefs, Study) {
    var vm = this;
    vm.cfg = angular.extend({ level: null, count: 10 }, Prefs.get('grammarPracticeCfg', {}));
    vm.cfg.lang = Study.lang();                    // luyện ngữ pháp của ngôn ngữ đang học
    if (!vm.cfg.level) vm.cfg.level = null;
    vm.counts = [5, 10, 15, 20];
    vm.furigana = Prefs.get('furigana', true);
    vm.state = 'setup';

    function loadLevels() {
      Api.grammarLevels(vm.cfg.lang).then(function (levels) {
        vm.levels = levels;
        if (vm.cfg.level && levels.indexOf(vm.cfg.level) < 0) vm.cfg.level = null;   // trình độ của ngôn ngữ kia
      });
    }

    vm.start = function () {
      vm.error = null;
      Prefs.set('grammarPracticeCfg', vm.cfg);
      Api.grammar({ lang: vm.cfg.lang, level: vm.cfg.level }).then(function (list) {
        var questions = build(list, vm.cfg.count);
        if (!questions.length) {
          vm.error = 'Chưa có câu ví dụ nào để luyện. Hãy thêm ví dụ cho các mẫu ngữ pháp (đánh dấu phần ngữ pháp bằng [ ]).';
          return;
        }
        vm.lang = vm.cfg.lang;
        vm.questions = questions;
        vm.i = 0;
        vm.score = 0;
        vm.q = questions[0];
        vm.state = 'playing';
      }).catch(function (err) {
        vm.error = Api.message(err);
      });
    };

    /** Tạo câu hỏi xen kẽ hai dạng từ các câu ví dụ. */
    function build(list, count) {
      var pool = [];
      list.forEach(function (g) {
        Txt.parseExamples(g.examples, g.language).forEach(function (ex) {
          var cloze = ex.hasKey;
          var order = ex.chunks.length >= 3;
          if (cloze || order) pool.push({ g: g, ex: ex, cloze: cloze, order: order });
        });
      });
      shuffle(pool);
      var allKeys = pool.filter(function (p) { return p.cloze; }).map(function (p) { return p.ex.key; });

      return pool.slice(0, count).map(function (p, i) {
        var type = p.cloze && p.order ? (i % 2 === 0 ? 'cloze' : 'order') : (p.cloze ? 'cloze' : 'order');
        var q = { type: type, g: p.g, ex: p.ex, answered: false, correct: false };
        if (type === 'cloze') {
          var seen = {};
          seen[Txt.stripRuby(p.ex.key)] = true;
          var options = [p.ex.key];
          // phương án nhiễu: tác giả tự ghi → phần ngữ pháp của câu khác cùng mẫu → câu bất kỳ
          var sameKeys = pool.filter(function (x) { return x.g === p.g && x.cloze && x.ex !== p.ex; })
            .map(function (x) { return x.ex.key; });
          p.ex.distractors.concat(shuffle(sameKeys), shuffle(allKeys.slice())).forEach(function (k) {
            var plain = Txt.stripRuby(k);
            if (options.length < 4 && k && !seen[plain]) {
              seen[plain] = true;
              options.push(k);
            }
          });
          q.options = shuffle(options);
          q.answer = q.options.indexOf(p.ex.key);
          q.chosen = -1;
        } else {
          var tokens = p.ex.chunks.map(function (t, k) { return { id: k, text: t }; });
          var bank = tokens.slice();
          for (var tries = 0; tries < 10; tries++) {
            shuffle(bank);
            if (!bank.every(function (t, k) { return t.id === k; })) break;
          }
          q.bank = bank;
          q.picked = [];
        }
        return q;
      });
    }

    // ------------------------------------------------------------ Trả lời
    vm.choose = function (i) {
      var q = vm.q;
      if (!q || q.type !== 'cloze' || q.answered || i >= q.options.length) return;
      q.chosen = i;
      q.answered = true;
      q.correct = i === q.answer;
      afterAnswer(q);
    };

    vm.pick = function (t) {
      var q = vm.q;
      if (q.answered) return;
      q.bank.splice(q.bank.indexOf(t), 1);
      q.picked.push(t);
    };

    vm.unpick = function (t) {
      var q = vm.q;
      if (q.answered) return;
      q.picked.splice(q.picked.indexOf(t), 1);
      q.bank.push(t);
    };

    vm.checkOrder = function () {
      var q = vm.q;
      if (q.answered || q.bank.length) return;
      q.answered = true;
      // so sánh theo chữ (hai cụm giống nhau đổi chỗ cho nhau vẫn tính đúng)
      q.correct = q.picked.map(function (t) { return t.text; }).join('|') === q.ex.chunks.join('|');
      afterAnswer(q);
    };

    function afterAnswer(q) {
      if (q.correct) vm.score++;
      Tts.speak(q.ex.plain, q.g.language);
    }

    vm.next = function () {
      if (!vm.q || !vm.q.answered) return;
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

    vm.sep = function () { return vm.lang === 'JA' ? '' : ' '; };

    function finish() {
      vm.state = 'result';
      vm.pct = Math.round(100 * vm.score / vm.questions.length);
      vm.wrong = vm.questions.filter(function (q) { return !q.correct; });
      vm.q = null;
      Api.logPractice({ skill: 'GRAMMAR', language: vm.lang, items: vm.questions.length, score: vm.pct })
        .then(function () { $rootScope.refreshDue(); })
        .catch(function (err) { $rootScope.toast(Api.message(err), 'error'); });
    }

    vm.say = function (q) { Tts.speak(q.ex.plain, q.g.language); };

    vm.quit = function () {
      if (window.confirm('Dừng bài luyện? Kết quả bài đang làm sẽ không được lưu.')) vm.state = 'setup';
    };

    // ------------------------------------------------------------ Phím tắt
    function onKey(e) {
      if (vm.state !== 'playing' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName)) return;
      if (/^[1-4]$/.test(e.key) && vm.q && vm.q.type === 'cloze') {
        $scope.$apply(function () { vm.choose(+e.key - 1); });
      } else if (e.key === 'Enter' && vm.q) {
        e.preventDefault();
        $scope.$apply(function () {
          if (vm.q.answered) vm.next();
          else if (vm.q.type === 'order') vm.checkOrder();
        });
      }
    }
    $document.on('keydown', onKey);
    $scope.$on('$destroy', function () { $document.off('keydown', onKey); });

    loadLevels();
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
})();
