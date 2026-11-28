/*
 * Luyện nghe:
 *  - Chép chính tả: nghe câu, gõ lại, so sánh từng từ / từng chữ
 *  - Nghe hiểu: nghe câu, chọn nghĩa tiếng Việt đúng
 * Câu lấy từ ví dụ của từ vựng, ngữ pháp và bài đọc của bạn. Phím Esc: nghe lại.
 */
(function () {
  'use strict';

  angular.module('tangoApp').controller('ListeningController', ListeningController);

  ListeningController.$inject = ['$scope', '$document', '$timeout', '$rootScope', 'Api', 'Tts', 'Txt', 'Prefs', 'Study'];
  function ListeningController($scope, $document, $timeout, $rootScope, Api, Tts, Txt, Prefs, Study) {
    var vm = this;
    vm.ttsOk = Tts.supported;
    vm.cfg = angular.extend({ mode: 'dictation', source: 'ALL', count: 10, rate: 0.9 }, Prefs.get('listeningCfg', {}));
    vm.cfg.lang = Study.lang();            // nghe câu của ngôn ngữ đang học
    vm.sources = [
      { id: 'ALL', name: 'Tất cả' }, { id: 'WORDS', name: 'Câu ví dụ từ vựng' },
      { id: 'GRAMMAR', name: 'Ví dụ ngữ pháp' }, { id: 'READING', name: 'Bài đọc' }
    ];
    vm.counts = [5, 10, 20];
    vm.rates = [0.6, 0.8, 0.9, 1];
    vm.state = 'setup';

    vm.start = function () {
      vm.error = null;
      Prefs.set('listeningCfg', vm.cfg);
      var meaning = vm.cfg.mode === 'meaning';
      // bài nghe hiểu cần thêm câu để làm phương án nhiễu
      Api.sentences({ lang: vm.cfg.lang, source: vm.cfg.source, count: meaning ? Math.max(vm.cfg.count + 6, 10) : vm.cfg.count, translated: meaning })
        .then(function (list) {
          if (meaning && list.length < 4) {
            vm.error = 'Cần ít nhất 4 câu có nghĩa tiếng Việt để làm bài nghe hiểu.';
            return;
          }
          vm.lang = vm.cfg.lang;
          vm.mode = vm.cfg.mode;
          var used = list.slice(0, vm.cfg.count);
          vm.items = used.map(function (s) {
            var item = { s: s, input: '', checked: false, plays: 0 };
            if (meaning) {
              var others = shuffle(list.filter(function (o) { return o !== s && o.translation !== s.translation; }))
                .slice(0, 3).map(function (o) { return o.translation; });
              item.options = shuffle(others.concat([s.translation]));
              item.answer = item.options.indexOf(s.translation);
              item.chosen = -1;
            }
            return item;
          });
          vm.i = 0;
          vm.state = 'playing';
          show();
        }).catch(function (err) {
          vm.error = Api.message(err);
        });
    };

    function show() {
      vm.it = vm.items[vm.i];
      $timeout(function () { vm.play(); }, 350);
    }

    vm.play = function (slow) {
      if (!vm.it) return;
      vm.it.plays++;
      Tts.speak(vm.it.s.text, vm.lang, slow ? 0.6 : +vm.cfg.rate);
    };

    /** Chép chính tả: so sánh với câu gốc. */
    vm.check = function () {
      var it = vm.it;
      if (!it) return;
      if (it.checked) { vm.next(); return; }
      if (!it.input || !it.input.trim()) return;
      it.result = Txt.diff(it.s.text, it.input, vm.lang);
      it.score = it.result.score;
      it.checked = true;
    };

    vm.markCorrect = function () {
      if (vm.it && vm.it.checked) vm.it.score = 100;
    };

    /** Nghe hiểu: chọn nghĩa. */
    vm.choose = function (i) {
      var it = vm.it;
      if (!it || it.checked) return;
      it.chosen = i;
      it.checked = true;
      it.score = i === it.answer ? 100 : 0;
    };

    vm.optionClass = function (it, i) {
      if (!it.checked) return '';
      if (i === it.answer) return 'right';
      if (i === it.chosen) return 'wrong';
      return 'dim';
    };

    vm.next = function () {
      if (!vm.it || !vm.it.checked) return;
      if (vm.i < vm.items.length - 1) {
        vm.i++;
        show();
      } else {
        finish();
      }
    };

    vm.badge = function (score) { return score >= 85 ? 'good' : (score >= 50 ? 'mid' : 'low'); };

    function finish() {
      Tts.stop();
      vm.state = 'result';
      vm.it = null;
      var total = vm.items.reduce(function (n, it) { return n + (it.score || 0); }, 0);
      vm.avg = Math.round(total / vm.items.length);
      Api.logPractice({ skill: 'LISTENING', language: vm.lang, items: vm.items.length, score: vm.avg })
        .then(function () { $rootScope.refreshDue(); })
        .catch(function (err) { $rootScope.toast(Api.message(err), 'error'); });
    }

    vm.quit = function () {
      if (window.confirm('Dừng bài nghe? Kết quả bài đang làm sẽ không được lưu.')) {
        Tts.stop();
        vm.state = 'setup';
      }
    };

    function onKey(e) {
      if (vm.state !== 'playing' || e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        $scope.$apply(function () { vm.play(); });
      } else if (vm.mode === 'meaning' && /^[1-4]$/.test(e.key) && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) {
        $scope.$apply(function () { vm.choose(+e.key - 1); });
      } else if (e.key === 'Enter' && vm.mode === 'meaning' && vm.it && vm.it.checked && e.target.tagName !== 'BUTTON') {
        $scope.$apply(vm.next);
      }
    }
    $document.on('keydown', onKey);
    $scope.$on('$destroy', function () { $document.off('keydown', onKey); });
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
})();
