/*
 * Luyện nói: trình duyệt nghe bạn nói rồi so với câu mẫu để chấm điểm phát âm.
 *  - Đọc theo: câu hiện sẵn, đọc to
 *  - Nghe & nhắc lại (shadowing): câu bị che, nghe máy đọc rồi nhắc lại
 *  - Dịch nói: nhìn câu tiếng Việt, nói bằng tiếng Anh / tiếng Nhật
 */
(function () {
  'use strict';

  angular.module('tangoApp').controller('SpeakingController', SpeakingController);

  SpeakingController.$inject = ['$scope', '$rootScope', 'Api', 'Tts', 'Stt', 'Txt', 'Prefs', 'Study'];
  function SpeakingController($scope, $rootScope, Api, Tts, Stt, Txt, Prefs, Study) {
    var vm = this;
    var handle = null;

    vm.sttOk = Stt.supported;
    vm.ttsOk = Tts.supported;
    vm.cfg = angular.extend({ mode: 'read', source: 'ALL', count: 5 }, Prefs.get('speakingCfg', {}));
    vm.cfg.lang = Study.lang();            // luyện nói ngôn ngữ đang học
    vm.modes = [
      { id: 'read', name: 'Đọc theo', desc: 'Câu hiện sẵn, bạn đọc to', icon: 'reading' },
      { id: 'shadow', name: 'Nghe & nhắc lại', desc: 'Câu bị che, nghe rồi nói lại', icon: 'headphones' },
      { id: 'translate', name: 'Dịch nói', desc: 'Nhìn câu tiếng Việt, nói bằng ngoại ngữ', icon: 'translate' }
    ];
    vm.sources = [
      { id: 'ALL', name: 'Tất cả' }, { id: 'WORDS', name: 'Câu ví dụ từ vựng' },
      { id: 'GRAMMAR', name: 'Ví dụ ngữ pháp' }, { id: 'READING', name: 'Bài đọc' }
    ];
    vm.counts = [5, 10, 15];
    vm.state = 'setup';

    vm.start = function () {
      vm.error = null;
      Prefs.set('speakingCfg', vm.cfg);
      Api.sentences({ lang: vm.cfg.lang, source: vm.cfg.source, count: vm.cfg.count, translated: vm.cfg.mode === 'translate' })
        .then(function (list) {
          vm.lang = vm.cfg.lang;
          vm.mode = vm.cfg.mode;
          vm.items = list.map(function (s) { return { s: s, attempts: 0, best: null, revealed: vm.mode === 'read' }; });
          vm.i = 0;
          vm.it = vm.items[0];
          vm.state = 'playing';
          if (vm.mode === 'shadow') vm.listenSample();
        }).catch(function (err) {
          vm.error = Api.message(err);
        });
    };

    vm.listenSample = function (slow) {
      if (vm.it) Tts.speak(vm.it.s.text, vm.lang, slow ? 0.6 : null);
    };

    /** Bấm micro: nghe → so sánh với câu mẫu → chấm điểm (giữ điểm cao nhất). */
    vm.record = function () {
      if (vm.listening) {
        if (handle) handle.stop();
        return;
      }
      vm.micError = null;
      vm.interim = '';
      Tts.stop();
      vm.listening = true;
      var it = vm.it;
      handle = Stt.listen(vm.lang, function (text) { vm.interim = text; });
      handle.promise.then(function (candidates) {
        var best = null;
        var bestText = '';
        candidates.forEach(function (c) {
          var d = Txt.diff(it.s.text, c, vm.lang);
          if (!best || d.score > best.score) { best = d; bestText = c; }
        });
        it.attempts++;
        it.result = best;
        it.transcript = bestText;
        it.revealed = true;
        it.best = Math.max(it.best || 0, best.score);
      }).catch(function (code) {
        if (code !== 'aborted') vm.micError = Stt.message(code);
      }).finally(function () {
        vm.listening = false;
        handle = null;
      });
    };

    /** Trình duyệt không nhận dạng được giọng nói: tự chấm. */
    vm.selfRate = function (score) {
      vm.it.attempts++;
      vm.it.revealed = true;
      vm.it.best = Math.max(vm.it.best || 0, score);
    };

    vm.reveal = function () { vm.it.revealed = true; };

    vm.next = function () {
      Stt.abort();
      if (vm.i < vm.items.length - 1) {
        vm.i++;
        vm.it = vm.items[vm.i];
        vm.interim = '';
        vm.micError = null;
        if (vm.mode === 'shadow') vm.listenSample();
      } else {
        finish();
      }
    };

    vm.feedback = function (score) {
      if (score >= 90) return 'Xuất sắc! Phát âm rất rõ ràng.';
      if (score >= 70) return 'Tốt lắm! Chỉ sai một chút.';
      if (score >= 50) return 'Khá rồi, thử lại lần nữa nhé.';
      return 'Máy chưa nghe rõ. Nghe mẫu rồi nói chậm, rõ từng từ nhé.';
    };
    vm.badge = function (score) { return score >= 85 ? 'good' : (score >= 50 ? 'mid' : 'low'); };

    function finish() {
      vm.state = 'result';
      var done = vm.items.filter(function (it) { return it.attempts > 0; });
      vm.avg = done.length ? Math.round(done.reduce(function (n, it) { return n + it.best; }, 0) / done.length) : 0;
      vm.it = null;
      if (!done.length) return;
      Api.logPractice({ skill: 'SPEAKING', language: vm.lang, items: done.length, score: vm.avg })
        .then(function () { $rootScope.refreshDue(); })
        .catch(function (err) { $rootScope.toast(Api.message(err), 'error'); });
    }

    vm.quit = function () {
      Stt.abort();
      vm.state = 'setup';
    };

    $scope.$on('$destroy', function () { Stt.abort(); });
  }
})();
