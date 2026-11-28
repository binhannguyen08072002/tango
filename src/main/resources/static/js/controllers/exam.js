/*
 * Trang Thi thử JLPT N5: bốc ngẫu nhiên câu hỏi từ data/jlpt-n5.txt theo đúng các dạng của đề thật,
 * 3 phần như đề thật (chữ & từ vựng · ngữ pháp & đọc hiểu · nghe hiểu), bấm giờ, chấm điểm theo thang JLPT.
 * Câu hỏi là câu tự soạn theo dạng đề, không phải đề thi thật.
 */
(function () {
  'use strict';

  angular.module('tangoApp')
    .controller('ExamController', ExamController)
    .directive('examText', examTextDirective);

  /** Các dạng câu hỏi. count: [rút gọn, đầy đủ]; với đọc hiểu là số bài đọc. */
  var TYPES = {
    'vocab.kanji': { part: 'vocab', mondai: 'もんだい 1', name: 'Cách đọc chữ Hán', guide: 'Từ được gạch chân đọc thế nào? Chọn cách đọc đúng.', count: [7, 12] },
    'vocab.write': { part: 'vocab', mondai: 'もんだい 2', name: 'Cách viết chữ Hán', guide: 'Từ được gạch chân viết bằng chữ Hán thế nào?', count: [5, 8] },
    'vocab.context': { part: 'vocab', mondai: 'もんだい 3', name: 'Điền từ', guide: 'Chọn từ thích hợp điền vào （　）.', count: [6, 10] },
    'vocab.paraphrase': { part: 'vocab', mondai: 'もんだい 4', name: 'Câu cùng nghĩa', guide: 'Chọn câu có nghĩa gần nhất với câu có phần gạch chân.', count: [3, 5] },
    'grammar.form': { part: 'grammar', mondai: 'もんだい 1', name: 'Ngữ pháp', guide: 'Chọn từ / mẫu ngữ pháp thích hợp điền vào （　）.', count: [9, 16] },
    'grammar.star': { part: 'grammar', mondai: 'もんだい 2', name: 'Sắp xếp câu ★', guide: 'Sắp xếp 4 cụm thành câu đúng rồi chọn cụm nằm ở ô ★.', count: [4, 5] },
    'reading': { part: 'grammar', mondai: 'もんだい 3', name: 'Đọc hiểu', guide: 'Đọc đoạn văn rồi trả lời câu hỏi.', count: [2, 4], passages: true },
    'listening.task': { part: 'listening', mondai: 'もんだい 1', name: 'Hiểu nhiệm vụ', guide: 'Nghe câu hỏi và hội thoại, chọn việc nhân vật sẽ làm / đáp án đúng.', count: [3, 6] },
    'listening.point': { part: 'listening', mondai: 'もんだい 2', name: 'Hiểu ý chính', guide: 'Nghe câu hỏi trước, rồi nghe hội thoại để tìm thông tin.', count: [3, 5] },
    'listening.utterance': { part: 'listening', mondai: 'もんだい 3', name: 'Chọn câu nói', guide: 'Đọc tình huống, nghe 3 câu và chọn câu nên nói.', count: [3, 5] },
    'listening.response': { part: 'listening', mondai: 'もんだい 4', name: 'Đáp lời ngay', guide: 'Nghe một câu nói và 3 câu đáp, chọn câu đáp phù hợp.', count: [4, 6] }
  };

  var PARTS = [
    { id: 'vocab', name: 'Chữ và từ vựng', jp: '文字・語彙', minutes: [12, 20] },
    { id: 'grammar', name: 'Ngữ pháp và đọc hiểu', jp: '文法・読解', minutes: [25, 40] },
    { id: 'listening', name: 'Nghe hiểu', jp: '聴解', minutes: [0, 0] }
  ];

  var AUDIO_OPTIONS = { 'listening.utterance': true, 'listening.response': true };
  var NUMS = ['いち', 'に', 'さん', 'よん'];

  ExamController.$inject = ['$scope', '$http', '$interval', '$timeout', '$document', '$rootScope', 'Api', 'Tts', 'Prefs'];
  function ExamController($scope, $http, $interval, $timeout, $document, $rootScope, Api, Tts, Prefs) {
    var vm = this;
    var bank = null;
    var timer = null;
    var playToken = 0;

    vm.parts = PARTS;
    vm.types = TYPES;
    vm.ttsOk = Tts.supported;
    vm.cfg = angular.extend({ scope: 'all', size: 0 }, Prefs.get('examCfg', {}));
    vm.history = Prefs.get('examHistory', []);
    vm.state = 'loading';                    // loading → setup → part → result

    $http.get('data/jlpt-n5.txt', { transformResponse: function (d) { return d; } }).then(function (res) {
      bank = parseBank(res.data);
      vm.bankSize = bank.length;
      vm.state = 'setup';
    }, function () {
      vm.loadError = 'Không tải được ngân hàng câu hỏi (data/jlpt-n5.txt).';
      vm.state = 'setup';
    });

    // ------------------------------------------------------------ Bắt đầu
    vm.start = function () {
      if (!bank) return;
      Prefs.set('examCfg', vm.cfg);
      var partIds = vm.cfg.scope === 'all' ? PARTS.map(function (p) { return p.id; }) : [vm.cfg.scope];
      vm.run = {
        size: vm.cfg.size,
        parts: partIds.map(function (id) {
          var p = PARTS.filter(function (x) { return x.id === id; })[0];
          return { id: id, name: p.name, jp: p.jp, minutes: p.minutes[vm.cfg.size], groups: buildGroups(id, vm.cfg.size) };
        }),
        index: 0
      };
      vm.run.parts.forEach(function (p) {
        p.questions = [];
        p.groups.forEach(function (g) { g.questions.forEach(function (q) { p.questions.push(q); }); });
        p.questions.forEach(function (q, i) { q.no = i + 1; });
      });
      openPart(0);
    };

    function buildGroups(partId, size) {
      var groups = [];
      Object.keys(TYPES).forEach(function (type) {
        var t = TYPES[type];
        if (t.part !== partId) return;
        var pool = bank.filter(function (q) { return q.type === type; });
        var picked;
        if (t.passages) {
          var passages = unique(pool.map(function (q) { return q.passage; }));
          var chosen = shuffle(passages).slice(0, t.count[size]);
          picked = pool.filter(function (q) { return chosen.indexOf(q.passage) >= 0; });
          picked.sort(function (a, b) { return chosen.indexOf(a.passage) - chosen.indexOf(b.passage); });
        } else {
          picked = shuffle(pool.slice()).slice(0, t.count[size]);
        }
        if (!picked.length) return;
        groups.push({ type: type, info: t, questions: picked.map(prepare) });
      });
      return groups;
    }

    /** Sao chép câu hỏi, trộn thứ tự đáp án. */
    function prepare(src) {
      var order = shuffle(src.options.map(function (o, i) { return i; }));
      return {
        type: src.type, stem: src.stem, passage: src.passage, script: src.script, situation: src.situation,
        explanation: src.explanation,
        options: order.map(function (i) { return src.options[i]; }),
        answer: order.indexOf(src.answer),
        chosen: -1, played: false, showText: false
      };
    }

    function openPart(i) {
      vm.run.index = i;
      vm.part = vm.run.parts[i];
      vm.state = 'part';
      stopTimer();
      if (vm.part.id === 'listening') {
        vm.li = 0;
        showListening();
      } else {
        vm.remaining = vm.part.minutes * 60;
        timer = $interval(function () {
          vm.remaining--;
          if (vm.remaining <= 0) {
            $rootScope.toast('Hết giờ! Bài phần này đã được nộp.', 'info');
            vm.submitPart(true);
          }
        }, 1000);
      }
      $timeout(function () { window.scrollTo(0, 0); });
    }

    vm.clock = function () {
      var s = Math.max(0, vm.remaining || 0);
      return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
    };

    vm.answeredCount = function (part) {
      return part.questions.filter(function (q) { return q.chosen >= 0; }).length;
    };

    vm.choose = function (q, i) {
      if (vm.state !== 'part') return;
      q.chosen = i;
    };

    vm.submitPart = function (auto) {
      if (!auto && vm.part.id !== 'listening') {
        var left = vm.part.questions.length - vm.answeredCount(vm.part);
        if (left > 0 && !window.confirm('Còn ' + left + ' câu chưa làm. Nộp phần này?')) return;
      }
      stopTimer();
      stopAudio();
      if (vm.run.index < vm.run.parts.length - 1) openPart(vm.run.index + 1);
      else finish();
    };

    // ------------------------------------------------------------ Nghe hiểu (từng câu một)
    function showListening() {
      vm.lq = vm.part.questions[vm.li];
      vm.playing = false;
      if (vm.ttsOk) $timeout(function () { vm.play(); }, 400);
    }

    vm.isAudioOptions = function (q) { return !!AUDIO_OPTIONS[q.type]; };

    vm.play = function () {
      var q = vm.lq;
      if (!q) return;
      var lines = [];
      var lines2 = [];
      var question = plain(q.stem);
      var script = (q.script || '').split('/').map(function (s) { return plain(s.replace(/^\s*[^：:\s]{1,4}[：:]/, '')); })
        .filter(Boolean);
      if (q.type === 'listening.task' || q.type === 'listening.point') {
        lines = [question].concat(script, [question]);
      } else if (q.type === 'listening.utterance') {
        lines = [question];
        lines2 = q.options;
      } else {
        lines = script;
        lines2 = q.options;
      }
      lines2.forEach(function (o, i) { lines.push(NUMS[i] + '、' + plain(o)); });
      playSequence(lines, function () { q.played = true; });
    };

    function playSequence(lines, done) {
      var token = ++playToken;
      vm.playing = true;
      var i = 0;
      function next() {
        if (token !== playToken) return;
        if (i >= lines.length) { vm.playing = false; if (done) done(); return; }
        var text = lines[i++];
        Tts.speak(text, 'JA', null, function () {
          if (token !== playToken) return;
          $timeout(next, 450);
        });
      }
      next();
    }

    function stopAudio() {
      playToken++;
      vm.playing = false;
      Tts.stop();
    }

    vm.nextListening = function () {
      stopAudio();
      if (vm.li < vm.part.questions.length - 1) {
        vm.li++;
        showListening();
      } else {
        vm.submitPart(true);
      }
    };

    // ------------------------------------------------------------ Kết quả
    function finish() {
      stopTimer();
      stopAudio();
      vm.state = 'result';
      var res = { date: new Date().toISOString(), size: vm.run.size, parts: {} };
      vm.run.parts.forEach(function (p) {
        p.correct = p.questions.filter(function (q) { return q.chosen === q.answer; }).length;
        p.total = p.questions.length;
        p.groups.forEach(function (g) {
          g.correct = g.questions.filter(function (q) { return q.chosen === q.answer; }).length;
        });
        res.parts[p.id] = { c: p.correct, t: p.total };
      });
      vm.score = scoreOf(res.parts);
      res.score = vm.score;
      vm.wrong = [];
      vm.run.parts.forEach(function (p) {
        p.questions.forEach(function (q) { if (q.chosen !== q.answer) vm.wrong.push(q); });
      });
      vm.history.unshift(res);
      vm.history = vm.history.slice(0, 20);
      Prefs.set('examHistory', vm.history);
      logPractice();
      $timeout(function () { window.scrollTo(0, 0); });
    }

    /** Quy đổi sang thang điểm JLPT N5 (ước tính): ngôn ngữ + đọc 0–120, nghe 0–60. */
    function scoreOf(parts) {
      var lc = 0;
      var lt = 0;
      ['vocab', 'grammar'].forEach(function (id) {
        if (parts[id]) { lc += parts[id].c; lt += parts[id].t; }
      });
      var s = {};
      if (lt) s.lang = Math.round(120 * lc / lt);
      if (parts.listening && parts.listening.t) s.listen = Math.round(60 * parts.listening.c / parts.listening.t);
      if (s.lang !== undefined && s.listen !== undefined && parts.vocab && parts.grammar) {
        s.total = s.lang + s.listen;
        s.pass = s.total >= 80 && s.lang >= 38 && s.listen >= 19;
      }
      return s;
    }

    function logPractice() {
      vm.run.parts.forEach(function (p) {
        var byType = {};
        p.groups.forEach(function (g) { byType[g.type] = g; });
        var grammarQs = [].concat(byType['grammar.form'] ? byType['grammar.form'].questions : [],
          byType['grammar.star'] ? byType['grammar.star'].questions : []);
        var logs = [];
        if (grammarQs.length) logs.push({ skill: 'GRAMMAR', qs: grammarQs });
        if (byType.reading) logs.push({ skill: 'READING', qs: byType.reading.questions });
        if (p.id === 'listening') logs.push({ skill: 'LISTENING', qs: p.questions });
        logs.forEach(function (l) {
          var ok = l.qs.filter(function (q) { return q.chosen === q.answer; }).length;
          Api.logPractice({ skill: l.skill, language: 'JA', items: l.qs.length, score: Math.round(100 * ok / l.qs.length) })
            .catch(angular.noop);
        });
      });
      $rootScope.refreshDue();
    }

    vm.pct = function (c, t) { return t ? Math.round(100 * c / t) : 0; };
    vm.partName = function (id) {
      var p = PARTS.filter(function (x) { return x.id === id; })[0];
      return p ? p.name : id;
    };
    vm.optionClass = function (q, i) {
      if (vm.state !== 'result') return q.chosen === i ? 'on' : '';
      if (i === q.answer) return 'right';
      if (i === q.chosen) return 'wrong';
      return 'dim';
    };
    vm.scriptLines = function (q) {
      return (q.script || '').split('/').map(function (s) { return s.trim(); }).filter(Boolean);
    };
    vm.isFirstOfPassage = function (group, idx) {
      return idx === 0 || group.questions[idx - 1].passage !== group.questions[idx].passage;
    };
    vm.again = function () { vm.state = 'setup'; };

    vm.quit = function () {
      if (window.confirm('Dừng bài thi? Kết quả sẽ không được lưu.')) {
        stopTimer();
        stopAudio();
        vm.state = 'setup';
      }
    };

    vm.clearHistory = function () {
      if (!window.confirm('Xoá toàn bộ lịch sử thi thử?')) return;
      vm.history = [];
      Prefs.set('examHistory', []);
    };

    function stopTimer() {
      if (timer) $interval.cancel(timer);
      timer = null;
    }

    // ------------------------------------------------------------ Phím tắt & rời trang
    function onKey(e) {
      if (vm.state !== 'part' || !vm.part || vm.part.id !== 'listening' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName)) return;
      if (/^[1-4]$/.test(e.key) && +e.key <= vm.lq.options.length) {
        $scope.$apply(function () { vm.choose(vm.lq, +e.key - 1); });
      } else if (e.key === 'Enter' && vm.lq.chosen >= 0) {
        e.preventDefault();
        $scope.$apply(vm.nextListening);
      } else if (e.key === 'r' || e.key === 'R') {
        $scope.$apply(vm.play);
      }
    }
    $document.on('keydown', onKey);
    $scope.$on('$locationChangeStart', function (e) {
      if (vm.state === 'part' && !window.confirm('Đang làm bài thi. Rời trang này?')) e.preventDefault();
    });
    $scope.$on('$destroy', function () {
      $document.off('keydown', onKey);
      stopTimer();
      stopAudio();
    });
  }

  // ------------------------------------------------------------ Đọc file ngân hàng câu hỏi
  function parseBank(text) {
    var out = [];
    var type = null;
    var passage = null;
    var script = null;
    var situation = null;
    String(text || '').replace(/\r/g, '').split('\n').forEach(function (raw) {
      var line = raw.trim();
      if (!line || line.charAt(0) === '#') return;
      if (line.charAt(0) === '@') {
        type = line.slice(1).trim();
        passage = null;
        return;
      }
      var m = /^(q|passage|text|script|situation):\s?(.*)$/.exec(line);
      if (!m || !type) return;
      var key = m[1];
      var val = m[2];
      if (key === 'passage') passage = { title: val, lines: [] };
      else if (key === 'text') { if (passage) passage.lines.push(val); }
      else if (key === 'script') script = val;
      else if (key === 'situation') situation = val;
      else {
        var q = parseQuestion(val);
        if (!q) return;
        q.type = type;
        q.passage = passage;
        q.script = script;
        q.situation = situation;
        script = null;
        situation = null;
        out.push(q);
      }
    });
    return out;
  }

  /** "đề | A | B | C | 2 | giải thích" → {stem, options, answer (từ 0), explanation} */
  function parseQuestion(val) {
    var parts = val.split('|').map(function (s) { return s.trim(); });
    var stem = parts.shift();
    var options = [];
    var answer = -1;
    while (parts.length) {
      var p = parts.shift();
      if (/^\d+$/.test(p)) { answer = +p - 1; break; }
      options.push(p);
    }
    if (options.length < 2 || answer < 0 || answer >= options.length) return null;
    return { stem: stem, options: options, answer: answer, explanation: parts.join(' | ') || null };
  }

  /** Bỏ furigana và ký hiệu gạch chân để đọc bằng giọng máy. */
  function plain(s) {
    return String(s || '').replace(/\{[^{}]*\}/g, '').replace(/\[\[|\]\]/g, '').trim();
  }

  function unique(a) {
    return a.filter(function (x, i) { return a.indexOf(x) === i; });
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /** Hiện chữ của đề: [[gạch chân]] và furigana 漢字{かんじ}. Dựng DOM bằng textContent nên an toàn. */
  examTextDirective.$inject = ['Txt'];
  function examTextDirective(Txt) {
    return {
      restrict: 'A',
      link: function (scope, el, attrs) {
        scope.$watch(attrs.examText, function (value) {
          var node = el[0];
          while (node.firstChild) node.removeChild(node.firstChild);
          String(value || '').split(/(\[\[[\s\S]*?\]\])/).forEach(function (seg) {
            if (!seg) return;
            var target = node;
            var u = /^\[\[([\s\S]*)\]\]$/.exec(seg);
            if (u) {
              target = document.createElement('u');
              node.appendChild(target);
              seg = u[1];
            }
            Txt.rubyParts(seg).forEach(function (p) {
              if (p.rt === undefined) {
                target.appendChild(document.createTextNode(p.text));
              } else {
                var ruby = document.createElement('ruby');
                ruby.appendChild(document.createTextNode(p.base));
                var rt = document.createElement('rt');
                rt.textContent = p.rt;
                ruby.appendChild(rt);
                target.appendChild(ruby);
              }
            });
          });
        });
      }
    };
  }
})();
