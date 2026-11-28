/*
 * Đọc một bài: furigana, cỡ chữ, bản dịch, máy đọc từng câu (tô sáng câu đang đọc),
 * bôi đen chữ để thêm vào sổ từ vựng, câu hỏi đọc hiểu.
 */
(function () {
  'use strict';

  angular.module('tangoApp').controller('ReaderController', ReaderController);

  ReaderController.$inject = ['$scope', '$document', '$routeParams', '$timeout', '$rootScope', 'Api', 'Tts', 'Txt', 'Prefs'];
  function ReaderController($scope, $document, $routeParams, $timeout, $rootScope, Api, Tts, Txt, Prefs) {
    var vm = this;
    var playToken = 0;
    var selTimer = null;

    vm.furigana = Prefs.get('furigana', true);
    vm.fontSize = Prefs.get('readerFont', 19);
    vm.rate = Prefs.get('readerRate', 0.9);
    vm.showTrans = false;
    vm.current = -1;
    vm.playing = false;

    Api.reading($routeParams.id).then(function (p) {
      vm.p = p;
      vm.lang = p.language;
      vm.sentences = [];
      vm.paras = p.content.split(/\r?\n/).filter(function (l) { return l.trim(); }).map(function (para) {
        return Txt.splitSentences(para).map(function (text) {
          var s = { i: vm.sentences.length, text: text, plain: Txt.stripRuby(text) };
          vm.sentences.push(s);
          return s;
        });
      });
      vm.transParas = (p.translation || '').split(/\r?\n/).filter(function (l) { return l.trim(); });
      vm.answers = p.questions.map(function () { return -1; });
    }).catch(function (err) {
      vm.error = Api.message(err);
    });

    // ------------------------------------------------------------ Hiển thị
    vm.bigger = function (d) {
      vm.fontSize = Math.min(32, Math.max(14, vm.fontSize + d));
      Prefs.set('readerFont', vm.fontSize);
    };
    vm.saveFurigana = function () { Prefs.set('furigana', !!vm.furigana); };
    vm.saveRate = function () { Prefs.set('readerRate', +vm.rate); };

    // ------------------------------------------------------------ Máy đọc
    vm.togglePlay = function () {
      if (vm.playing) { vm.stop(); return; }
      playFrom(vm.current >= 0 ? vm.current : 0);
    };

    function playFrom(start) {
      var token = ++playToken;
      vm.playing = true;
      (function step(k) {
        if (token !== playToken) return;
        if (k >= vm.sentences.length) {
          vm.playing = false;
          vm.current = -1;
          return;
        }
        vm.current = k;
        Tts.speak(vm.sentences[k].plain, vm.lang, +vm.rate, function () { step(k + 1); });
      })(start);
    }

    vm.stop = function () {
      playToken++;
      vm.playing = false;
      Tts.stop();
    };

    /** Bấm vào một câu: đọc riêng câu đó (bỏ qua nếu đang bôi đen chữ). */
    vm.playSentence = function (s) {
      var sel = window.getSelection ? window.getSelection().toString() : '';
      if (sel && sel.trim()) return;
      var token = ++playToken;
      vm.playing = false;
      vm.current = s.i;
      Tts.speak(s.plain, vm.lang, +vm.rate, function () {
        if (token === playToken) vm.current = -1;
      });
    };

    // ------------------------------------------------------------ Bôi đen → thêm vào sổ từ
    function onSelectionChange() {
      $timeout.cancel(selTimer);
      selTimer = $timeout(function () {
        var sel = window.getSelection();
        var box = document.querySelector('.reader-text');
        var text = sel ? sel.toString().replace(/\s+/g, ' ').trim() : '';
        if (!text || text.length > 40 || !box || !sel.rangeCount || !box.contains(sel.anchorNode)) {
          vm.selPop = null;
          return;
        }
        var rect = sel.getRangeAt(0).getBoundingClientRect();
        vm.selPop = { text: text, top: rect.top - 10, left: rect.left + rect.width / 2 };
      }, 200);
    }
    function hidePopup() {
      if (vm.selPop) $scope.$evalAsync(function () { vm.selPop = null; });
    }
    $document.on('selectionchange', onSelectionChange);
    window.addEventListener('scroll', hidePopup, true);

    /** Tìm câu chứa đoạn được chọn và đoán cách đọc từ furigana (nếu chọn trọn cụm chữ Hán). */
    function lookup(selection) {
      for (var n = 0; n < vm.sentences.length; n++) {
        var s = vm.sentences[n];
        var parts = Txt.rubyParts(s.text);
        var plain = '';
        var map = [];
        parts.forEach(function (p, pi) {
          var t = p.rt !== undefined ? p.base : p.text;
          for (var k = 0; k < t.length; k++) map.push({ pi: pi, off: k });
          plain += t;
        });
        var at = plain.indexOf(selection);
        if (at < 0) continue;
        var end = at + selection.length;
        var reading = '';
        var usedRuby = false;
        var ok = true;
        for (var c = at; c < end && ok; c++) {
          var part = parts[map[c].pi];
          if (part.rt !== undefined) {
            if (map[c].off === 0 && c + part.base.length <= end) {
              reading += part.rt;
              c += part.base.length - 1;
              usedRuby = true;
            } else {
              ok = false;
            }
          } else {
            reading += part.text.charAt(map[c].off);
          }
        }
        return { sentence: s.plain, reading: ok && usedRuby ? reading : '' };
      }
      return { sentence: '', reading: '' };
    }

    vm.openQuickAdd = function () {
      var found = lookup(vm.selPop.text);
      vm.quick = {
        language: vm.lang,
        term: vm.selPop.text,
        reading: found.reading,
        meaning: '',
        example: found.sentence,
        exampleMeaning: '',
        tags: vm.p.level || ''
      };
      vm.selPop = null;
      if (window.getSelection) window.getSelection().removeAllRanges();
    };

    vm.saveQuick = function () {
      if (!vm.quick.meaning || !vm.quick.meaning.trim()) {
        vm.quickError = 'Hãy nhập nghĩa của từ';
        return;
      }
      vm.quickError = null;
      Api.createWord(vm.quick).then(function (w) {
        $rootScope.toast('Đã thêm “' + w.term + '” vào sổ từ vựng', 'success');
        vm.quick = null;
        $rootScope.refreshDue();
      }).catch(function (err) {
        vm.quickError = Api.message(err);
      });
    };

    vm.sayQuick = function () {
      if (vm.quick) Tts.speak(vm.quick.reading || vm.quick.term, vm.lang);
    };

    // ------------------------------------------------------------ Câu hỏi đọc hiểu
    vm.choose = function (qi, oi) {
      if (vm.result) return;
      vm.answers[qi] = oi;
    };
    vm.allAnswered = function () {
      return vm.answers && vm.answers.every(function (a) { return a >= 0; });
    };

    vm.submit = function () {
      var qs = vm.p.questions;
      var correct = 0;
      qs.forEach(function (q, i) { if (vm.answers[i] === q.answer) correct++; });
      var score = qs.length ? Math.round(100 * correct / qs.length) : null;
      vm.result = { correct: correct, total: qs.length, score: score };
      Api.completeReading(vm.p.id, { score: score, questions: qs.length }).then(function (p) {
        vm.p.timesRead = p.timesRead;
        vm.p.bestScore = p.bestScore;
        $rootScope.toast(qs.length ? 'Đúng ' + correct + '/' + qs.length + ' câu' : 'Đã đánh dấu đọc xong', 'success');
      }).catch(function (err) {
        $rootScope.toast(Api.message(err), 'error');
      });
    };

    vm.retry = function () {
      vm.result = null;
      vm.answers = vm.p.questions.map(function () { return -1; });
    };

    vm.optionClass = function (q, qi, oi) {
      if (!vm.result) return vm.answers[qi] === oi ? 'picked' : '';
      if (oi === q.answer) return 'right';
      if (vm.answers[qi] === oi) return 'wrong';
      return 'dim';
    };

    function onKey(e) {
      if (e.key === 'Escape') {
        $scope.$apply(function () { vm.quick = null; vm.selPop = null; });
      }
    }
    $document.on('keydown', onKey);

    $scope.$on('$destroy', function () {
      vm.stop();
      $timeout.cancel(selTimer);
      $document.off('selectionchange', onSelectionChange);
      $document.off('keydown', onKey);
      window.removeEventListener('scroll', hidePopup, true);
    });
  }
})();
