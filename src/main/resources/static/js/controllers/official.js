/*
 * Trang Đề JLPT chính thức: làm đề N5 trong bộ đề chính thức của JLPT (公式問題集 2012 và 第二集 2018,
 * gồm các câu đã ra trong kỳ thi thật). Đề (PDF) và file nghe (MP3) mở thẳng trên trang chính thức jlpt.jp,
 * ứng dụng không sao chép; ở đây chỉ có phiếu trả lời, đồng hồ theo thời gian của đề và đáp án để tự chấm.
 * Bài đang làm dở được lưu lại (đóng trang thì đồng hồ dừng), mở lại trang là làm tiếp được.
 */
(function () {
  'use strict';

  angular.module('tangoApp').controller('OfficialController', OfficialController);

  var OPTIONS = { 3: [1, 2, 3], 4: [1, 2, 3, 4] };
  var ICONS = { vocab: '字', grammar: '文', listening: '聴' };

  OfficialController.$inject = ['$scope', '$http', '$interval', '$timeout', '$rootScope', 'Api', 'Prefs'];
  function OfficialController($scope, $http, $interval, $timeout, $rootScope, Api, Prefs) {
    var vm = this;
    var timer = null;

    vm.state = 'loading';                     // loading → list → part → result
    vm.icons = ICONS;
    vm.cfg = angular.extend({ test: null, scope: 'all' }, Prefs.get('officialCfg', {}));
    vm.history = Prefs.get('officialHistory', []);

    $http.get('data/jlpt-official.json').then(function (res) {
      vm.page = res.data.page;
      vm.tests = res.data.tests.map(prepareTest);
      if (!testById(vm.cfg.test)) vm.cfg.test = vm.tests[0].id;
      vm.saved = Prefs.get('officialRun', null);
      if (vm.saved && !testById(vm.saved.test)) vm.saved = null;
      vm.state = 'list';
    }, function () {
      vm.loadError = 'Không tải được danh sách đề (data/jlpt-official.json).';
      vm.state = 'list';
    });

    function href(base, url) { return /^https?:\/\//.test(url) ? url : base + url; }

    function prepareTest(t) {
      t.total = 0;
      t.minutes = 0;
      t.files.forEach(function (f) { f.href = href(t.base, f.url); });
      t.sections.forEach(function (s) {
        s.total = 0;
        s.pdfs.forEach(function (p) { p.href = href(t.base, p.url); });
        s.mondai.forEach(function (m) {
          m.answers = m.key.split('').map(Number);
          m.opts = OPTIONS[m.options || 4];
          if (m.audio) m.audioHref = href(t.base, m.audio);
          s.total += m.answers.length;
        });
        t.total += s.total;
        t.minutes += s.minutes;
      });
      // mọi file của đề (đề từng phần, phiếu mẫu, đáp án, lời thoại) để liệt kê ở trang chọn đề
      t.links = [].concat.apply([], t.sections.map(function (s) { return s.pdfs; })).concat(t.files);
      return t;
    }

    function testById(id) { return (vm.tests || []).filter(function (t) { return t.id === id; })[0]; }
    function sectionOf(t, id) { return t.sections.filter(function (s) { return s.id === id; })[0]; }

    vm.selected = function () { return testById(vm.cfg.test); };
    vm.historyOf = function (id) { return vm.history.filter(function (h) { return h.test === id; }); };
    vm.savedTitle = function () {
      var t = vm.saved && testById(vm.saved.test);
      return t ? t.title : '';
    };
    vm.savedPart = function () {
      var t = vm.saved && testById(vm.saved.test);
      return t ? sectionOf(t, vm.saved.ids[vm.saved.index]).name : '';
    };

    // ------------------------------------------------------------ Bắt đầu / làm tiếp
    vm.start = function () {
      var t = vm.selected();
      if (!t) return;
      if (vm.saved && !window.confirm('Bạn đang làm dở một đề. Bỏ bài đó để làm đề mới?')) return;
      Prefs.set('officialCfg', vm.cfg);
      var ids = vm.cfg.scope === 'all' ? t.sections.map(function (s) { return s.id; }) : [vm.cfg.scope];
      var answers = {};
      ids.forEach(function (id) {
        answers[id] = sectionOf(t, id).mondai.map(function (m) { return m.answers.map(function () { return 0; }); });
      });
      vm.run = { test: t.id, scope: vm.cfg.scope, ids: ids, index: 0, answers: answers, remaining: null };
      openPart(0, null);
    };

    vm.resume = function () {
      vm.run = vm.saved;
      vm.cfg.test = vm.run.test;
      openPart(vm.run.index, vm.run.remaining);
    };

    vm.discard = function () {
      if (!window.confirm('Bỏ bài đang làm dở? Các câu đã tô sẽ mất.')) return;
      Prefs.set('officialRun', null);
      vm.saved = null;
    };

    function openPart(i, remaining) {
      stopTimer();
      vm.run.index = i;
      vm.t = testById(vm.run.test);
      vm.sec = sectionOf(vm.t, vm.run.ids[i]);
      vm.ans = vm.run.answers[vm.sec.id];
      vm.run.remaining = remaining !== null && remaining !== undefined ? remaining : vm.sec.minutes * 60;
      vm.state = 'part';
      save();
      timer = $interval(function () {
        vm.run.remaining--;
        save();
        if (vm.run.remaining <= 0) {
          $rootScope.toast('Hết giờ! Phần ' + vm.sec.name.toLowerCase() + ' đã được nộp.', 'info');
          vm.submitPart(true);
        }
      }, 1000);
      $timeout(function () { window.scrollTo(0, 0); });
    }

    function save() { Prefs.set('officialRun', vm.run); }

    function stopTimer() {
      if (timer) $interval.cancel(timer);
      timer = null;
    }

    vm.clock = function (sec) {
      var s = Math.max(0, sec === undefined ? vm.run.remaining : sec);
      return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
    };

    /** Tô / bỏ tô một ô trên phiếu trả lời. */
    vm.pick = function (mi, qi, n) {
      if (vm.state !== 'part') return;
      vm.ans[mi][qi] = vm.ans[mi][qi] === n ? 0 : n;
      save();
    };

    vm.filled = function (answers) {
      return answers.reduce(function (n, row) { return n + row.filter(Boolean).length; }, 0);
    };

    vm.submitPart = function (auto) {
      if (!auto) {
        var left = vm.sec.total - vm.filled(vm.ans);
        if (left > 0 && !window.confirm('Còn ' + left + ' câu chưa tô. Nộp phần này?')) return;
      }
      stopTimer();
      if (vm.run.index < vm.run.ids.length - 1) openPart(vm.run.index + 1, null);
      else finish();
    };

    vm.quit = function () {
      if (!window.confirm('Dừng làm bài? Bài đang làm sẽ không được chấm.')) return;
      stopTimer();
      Prefs.set('officialRun', null);
      vm.saved = null;
      vm.state = 'list';
    };

    // ------------------------------------------------------------ Chấm điểm
    function finish() {
      stopTimer();
      Prefs.set('officialRun', null);
      vm.saved = null;
      var t = vm.t;
      var res = { test: t.id, date: new Date().toISOString(), scope: vm.run.scope, parts: {} };
      vm.result = vm.run.ids.map(function (id) {
        var s = sectionOf(t, id);
        var answers = vm.run.answers[id];
        var part = { s: s, answers: answers, correct: 0, mondai: [] };
        s.mondai.forEach(function (m, mi) {
          var c = m.answers.filter(function (a, qi) { return answers[mi][qi] === a; }).length;
          part.mondai.push({ m: m, correct: c });
          part.correct += c;
        });
        res.parts[id] = { c: part.correct, t: s.total };
        return part;
      });
      vm.score = scoreOf(res.parts);
      res.score = vm.score;
      vm.history.unshift(res);
      vm.history = vm.history.slice(0, 30);
      Prefs.set('officialHistory', vm.history);
      logPractice();
      vm.state = 'result';
      $timeout(function () { window.scrollTo(0, 0); });
    }

    /** Quy đổi sang thang điểm JLPT N5 (ước tính theo tỉ lệ câu đúng): ngôn ngữ + đọc 0–120, nghe 0–60. */
    function scoreOf(parts) {
      var lc = 0;
      var lt = 0;
      ['vocab', 'grammar'].forEach(function (id) {
        if (parts[id]) { lc += parts[id].c; lt += parts[id].t; }
      });
      var s = {};
      if (lt) s.lang = Math.round(120 * lc / lt);
      if (parts.listening) s.listen = Math.round(60 * parts.listening.c / parts.listening.t);
      if (parts.vocab && parts.grammar && parts.listening) {
        s.total = s.lang + s.listen;
        s.pass = s.total >= 80 && s.lang >= 38 && s.listen >= 19;
      }
      return s;
    }

    /** Ghi vào thống kê kỹ năng (tiếng Nhật): Kanji (もんだい 1–2 phần từ vựng), ngữ pháp, đọc hiểu, nghe. */
    function logPractice() {
      var logs = [];
      vm.result.forEach(function (p) {
        function add(skill, filter) {
          var rows = p.mondai.filter(filter);
          var total = rows.reduce(function (n, r) { return n + r.m.answers.length; }, 0);
          var ok = rows.reduce(function (n, r) { return n + r.correct; }, 0);
          if (total) logs.push({ skill: skill, language: 'JA', items: total, score: Math.round(100 * ok / total) });
        }
        if (p.s.id === 'vocab') add('KANJI', function (r) { return r.m.no <= 2; });
        if (p.s.id === 'grammar') {
          add('GRAMMAR', function (r) { return r.m.no <= 3; });
          add('READING', function (r) { return r.m.no >= 4; });
        }
        if (p.s.id === 'listening') add('LISTENING', function () { return true; });
      });
      logs.forEach(function (l) { Api.logPractice(l).catch(angular.noop); });
      $rootScope.refreshDue();
    }

    vm.pct = function (c, t) { return t ? Math.round(100 * c / t) : 0; };

    /** Màu ô trên phiếu: lúc làm bài chỉ hiện ô đã tô; lúc xem kết quả hiện đúng / sai / đáp án. */
    vm.bubbleClass = function (answers, m, mi, qi, n) {
      var chosen = answers[mi][qi];
      if (vm.state !== 'result') return chosen === n ? 'on' : '';
      if (n === m.answers[qi]) return chosen === n ? 'right' : 'answer';
      return chosen === n ? 'wrong' : '';
    };
    vm.rowClass = function (answers, m, mi, qi) {
      if (vm.state !== 'result') return '';
      var chosen = answers[mi][qi];
      return chosen === m.answers[qi] ? 'ok' : (chosen ? 'bad' : 'skip');
    };

    vm.again = function () { vm.start(); };
    vm.backToList = function () { vm.state = 'list'; };
    vm.clearHistory = function () {
      if (!window.confirm('Xoá lịch sử làm đề chính thức?')) return;
      vm.history = [];
      Prefs.set('officialHistory', []);
    };
    vm.testTitle = function (id) {
      var t = testById(id);
      return t ? t.title : id;
    };

    $scope.$on('$destroy', stopTimer);       // rời trang: dừng đồng hồ, bài vẫn được lưu để làm tiếp
  }
})();
