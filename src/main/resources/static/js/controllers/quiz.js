/*
 * Trang Kiểm tra: 4 dạng bài (Từ → Nghĩa, Nghĩa → Từ, Gõ từ, Nghe & gõ).
 * Phím tắt: 1-4 chọn đáp án, Enter sang câu tiếp.
 */
(function () {
  'use strict';

  angular.module('tangoApp').controller('QuizController', QuizController);

  var MODES = [
    { id: 'MEANING', name: 'Từ → Nghĩa', desc: 'Nhìn từ, chọn nghĩa đúng', icon: 'cards' },
    { id: 'TERM', name: 'Nghĩa → Từ', desc: 'Nhìn nghĩa, chọn từ đúng', icon: 'list' },
    { id: 'TYPING', name: 'Gõ từ', desc: 'Nhìn nghĩa, tự gõ lại từ', icon: 'keyboard' },
    { id: 'LISTENING', name: 'Nghe & gõ', desc: 'Nghe phát âm rồi gõ lại', icon: 'ear' }
  ];

  QuizController.$inject = ['$scope', '$document', '$timeout', '$location', '$rootScope', 'Api', 'Tts', 'Ja', 'Prefs', 'Study'];
  function QuizController($scope, $document, $timeout, $location, $rootScope, Api, Tts, Ja, Prefs, Study) {
    var vm = this;
    var urlMode = String($location.search().mode || '').toUpperCase();

    vm.modes = MODES;
    vm.counts = [5, 10, 20, 30];
    vm.ttsOk = Tts.supported;
    vm.cfg = angular.extend({ mode: 'MEANING', count: 10, tag: null, weakFirst: false }, Prefs.get('quizCfg', {}));
    vm.cfg.lang = Study.lang();            // kiểm tra từ của ngôn ngữ đang học
    if (!vm.cfg.tag) vm.cfg.tag = null;    // null (không phải '') để ô chọn hiện "Tất cả các từ"
    if (MODES.some(function (m) { return m.id === urlMode; })) vm.cfg.mode = urlMode;
    if (!vm.ttsOk && vm.cfg.mode === 'LISTENING') vm.cfg.mode = 'MEANING';
    vm.state = 'setup';                    // setup → playing → result
    vm.romaji = Ja.romajiOf;

    vm.modeName = function (id) {
      var m = MODES.filter(function (x) { return x.id === id; })[0];
      return m ? m.name : id;
    };

    function loadTags() {
      Api.tags(vm.cfg.lang).then(function (tags) {
        vm.tags = tags;
        if (vm.cfg.tag && tags.indexOf(vm.cfg.tag) < 0) vm.cfg.tag = null;
      });
    }

    vm.isMC = function () { return vm.mode === 'MEANING' || vm.mode === 'TERM'; };

    // ------------------------------------------------------------ Bắt đầu
    vm.start = function () {
      if (vm.starting) return;
      vm.starting = true;
      vm.error = null;
      Prefs.set('quizCfg', vm.cfg);
      Api.quiz({
        lang: vm.cfg.lang, mode: vm.cfg.mode, count: vm.cfg.count,
        tag: vm.cfg.tag, weakFirst: vm.cfg.weakFirst
      }).then(function (questions) {
        begin(questions, vm.cfg.mode, vm.cfg.lang);
      }).catch(function (err) {
        vm.error = Api.message(err);
      }).finally(function () {
        vm.starting = false;
      });
    };

    function begin(questions, mode, lang) {
      vm.mode = mode;
      vm.lang = lang;
      vm.questions = questions.map(function (q) {
        return angular.extend(q, { answered: false, correct: false, chosen: -1, input: '', overridden: false });
      });
      vm.i = 0;
      vm.score = 0;
      vm.rescheduled = 0;
      vm.state = 'playing';
      showQuestion();
    }

    function showQuestion() {
      vm.q = vm.questions[vm.i];
      vm.typed = '';
      if (vm.mode === 'LISTENING') $timeout(function () { vm.listen(false); }, 300);
    }

    // ------------------------------------------------------------ Trả lời
    vm.listen = function (slow) {
      if (vm.q) Tts.speak(Ja.speakText(vm.q.word), vm.q.word.language, slow ? 0.6 : null);
    };
    vm.sayWord = function (w) { Tts.speak(Ja.speakText(w), w.language); };

    vm.choose = function (index) {
      var q = vm.q;
      if (!q || q.answered || !vm.isMC() || index >= q.options.length) return;
      q.chosen = index;
      q.input = q.options[index];
      q.answered = true;
      q.correct = index === q.answerIndex;
      afterAnswer(q);
    };

    vm.submit = function () {
      var q = vm.q;
      if (!q) return;
      if (q.answered) { vm.next(); return; }
      if (!vm.typed || !vm.typed.trim()) return;
      q.input = vm.typed.trim();
      q.answered = true;
      q.correct = Ja.check(q.input, q.word);
      afterAnswer(q);
    };

    function afterAnswer(q) {
      if (q.correct) vm.score++;
      // Đọc to từ vựng sau khi trả lời để nhớ luôn cách phát âm
      if (Prefs.get('autoplay', true) && !(vm.mode === 'LISTENING' && q.correct)) vm.sayWord(q.word);
    }

    /** Gõ đúng nhưng máy chấm sai (ví dụ cách viết khác) → tự tính là đúng. */
    vm.override = function () {
      var q = vm.q;
      if (q && q.answered && !q.correct) {
        q.correct = true;
        q.overridden = true;
        vm.score++;
      }
    };

    vm.next = function () {
      if (!vm.q || !vm.q.answered) return;
      if (vm.i < vm.questions.length - 1) {
        vm.i++;
        showQuestion();
      } else {
        finish();
      }
    };

    vm.optionClass = function (q, i) {
      if (!q.answered) return '';
      if (i === q.answerIndex) return 'right';
      if (i === q.chosen) return 'wrong';
      return 'dim';
    };

    vm.promptLabel = function () {
      return {
        MEANING: 'Từ này nghĩa là gì?',
        TERM: 'Chọn từ có nghĩa là',
        TYPING: 'Gõ từ có nghĩa là',
        LISTENING: 'Nghe rồi gõ lại từ bạn nghe được'
      }[vm.mode];
    };

    vm.placeholder = function () {
      return vm.lang === 'JA' ? 'Gõ kana, kanji hoặc romaji (vd: taberu)' : 'Gõ từ tiếng Anh…';
    };

    // ------------------------------------------------------------ Kết quả
    function finish() {
      vm.state = 'result';
      vm.q = null;
      vm.wrong = vm.questions.filter(function (q) { return !q.correct; });
      vm.pct = Math.round(100 * vm.score / vm.questions.length);
      Api.saveQuiz({
        language: vm.lang,
        mode: vm.mode,
        total: vm.questions.length,
        correct: vm.score,
        wrongWordIds: vm.wrong.map(function (q) { return q.wordId; })
      }).then(function (r) {
        vm.rescheduled = r.rescheduled;
        $rootScope.refreshDue();
      }).catch(function (err) {
        $rootScope.toast(Api.message(err), 'error');
      });
    }

    vm.resultTitle = function () {
      if (vm.pct === 100) return 'Xuất sắc! Không sai câu nào 🎉';
      if (vm.pct >= 80) return 'Rất tốt!';
      if (vm.pct >= 50) return 'Khá ổn, cố thêm chút nữa!';
      return 'Cần ôn thêm, đừng nản nhé!';
    };

    vm.retryWrong = function () {
      var again = shuffle(vm.wrong.map(function (q) { return angular.extend({}, q); }));
      begin(again, vm.mode, vm.lang);
    };

    vm.quit = function () {
      if (window.confirm('Thoát bài kiểm tra? Kết quả bài đang làm sẽ không được lưu.')) vm.state = 'setup';
    };

    // ------------------------------------------------------------ Phím tắt
    function onKey(e) {
      if (vm.state !== 'playing' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName)) return;
      if (/^[1-4]$/.test(e.key) && vm.isMC()) {
        $scope.$apply(function () { vm.choose(+e.key - 1); });
      } else if (e.key === 'Enter' && vm.q && vm.q.answered) {
        e.preventDefault();
        $scope.$apply(vm.next);
      }
    }
    $document.on('keydown', onKey);
    $scope.$on('$destroy', function () { $document.off('keydown', onKey); });

    loadTags();
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
})();
