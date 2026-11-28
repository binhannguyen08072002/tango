/*
 * Trang Kanji: sổ chữ Hán dạng lưới, mở từng chữ để xem thứ tự nét, tập viết, cách đọc, từ ví dụ.
 * Tập viết: viết đủ nét là máy tự chấm (StrokeCheck) và tô màu từng nét.
 * Mở thẳng một chữ: #/kanji?c=学 (chữ chưa có trong sổ thì mở form thêm chữ).
 * Phím tắt khi đang xem một chữ: ← → chữ trước / sau, R vẽ lại, Esc đóng.
 */
(function () {
  'use strict';

  angular.module('tangoApp').controller('KanjiController', KanjiController);

  var LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
  var STATUSES = [
    { key: '', name: 'Tất cả' },
    { key: 'NEW', name: 'Chưa học' },
    { key: 'LEARNING', name: 'Đang học' },
    { key: 'MASTERED', name: 'Đã thuộc' }
  ];

  var AUTO_CHECK_MS = 600;      // viết đủ nét rồi dừng bút chừng này thì máy tự chấm

  KanjiController.$inject = ['$scope', '$document', '$location', '$rootScope', '$timeout', 'Api', 'Tts', 'KanjiData', 'Prefs', 'StrokeCheck'];
  function KanjiController($scope, $document, $location, $rootScope, $timeout, Api, Tts, KanjiData, Prefs, StrokeCheck) {
    var vm = this;
    var saved = Prefs.get('kanjiFilter', {});
    var relatedId = 0;
    var autoStrokes = null;      // số nét máy vừa tự điền vào form

    vm.f = { q: '', level: saved.level || null, status: saved.status || '' };
    vm.statuses = STATUSES;
    vm.levelOptions = LEVELS;
    vm.levels = [];
    vm.items = [];
    vm.counts = {};
    vm.all = null;               // toàn bộ sổ (lọc ngay trên máy cho nhanh)

    vm.stage = Prefs.get('kanjiStage', 'strokes');   // strokes | write
    vm.nums = Prefs.get('kanjiNums', false);
    vm.ghost = Prefs.get('kanjiGhost', true);
    vm.play = 0;
    vm.pad = {};

    // ------------------------------------------------------------ Danh sách
    vm.load = function () {
      return Api.kanjiList().then(function (list) {
        vm.all = list;
        vm.error = null;
        vm.levels = levelsOf(list);
        if (vm.f.level && vm.levels.indexOf(vm.f.level) < 0) vm.f.level = null;
        if (vm.cur) vm.cur = byId(vm.cur.id) || vm.cur;
        vm.apply();
        return list;
      }).catch(function (err) {
        vm.error = Api.message(err);
      });
    };

    /** Lọc theo cấp độ, ô tìm kiếm và trạng thái; đếm số chữ mỗi trạng thái. */
    vm.apply = function () {
      if (!vm.all) return;
      var q = (vm.f.q || '').trim();
      var plainQ = plain(q);
      var found = vm.all.filter(function (k) {
        return (!vm.f.level || k.level === vm.f.level) && (!q || matches(k, q, plainQ));
      });
      vm.counts = { '': found.length, NEW: 0, LEARNING: 0, MASTERED: 0 };
      found.forEach(function (k) { vm.counts[k.status]++; });
      vm.items = found.filter(function (k) { return !vm.f.status || k.status === vm.f.status; });
      Prefs.set('kanjiFilter', { level: vm.f.level, status: vm.f.status });
    };

    vm.setStatus = function (s) {
      vm.f.status = s;
      vm.apply();
    };
    vm.isFiltered = function () { return !!(vm.f.q || vm.f.level || vm.f.status); };
    vm.clearFilters = function () {
      vm.f.q = '';
      vm.f.level = null;
      vm.f.status = '';
      vm.apply();
    };

    // ------------------------------------------------------------ Xem một chữ
    vm.openDetail = function (k) {
      vm.showForm = false;
      vm.cur = k;
      vm.ex = KanjiData.parseExamples(k.examples).map(function (e) {
        e.parts = KanjiData.mark(e.word, k.character);
        return e;
      });
      vm.step = null;
      vm.play++;
      vm.strokeTotal = null;
      vm.ref = null;
      vm.clearPad();
      vm.showDetail = true;

      var ch = k.character;
      KanjiData.strokes(ch).then(function (d) {
        if (!vm.cur || vm.cur.character !== ch) return;
        vm.strokeTotal = d.strokes.length;
        vm.ref = d;
        autoCheck();
      }, function () {
        if (vm.cur && vm.cur.character === ch) vm.strokeTotal = 0;
      });

      // Âm Hán Việt của từng từ ví dụ (khi mọi chữ trong từ đều có trong sổ)
      var words = vm.ex.map(function (e) { return e.word; }).join('');
      var ex = vm.ex;
      KanjiData.lookup(words).then(function (map) {
        ex.forEach(function (e) { e.hv = KanjiData.hanViet(e.word, map); });
      }, angular.noop);

      // Những từ trong sổ từ vựng có chứa chữ này
      var id = ++relatedId;
      vm.related = null;
      Api.words({ lang: 'JA', q: ch, size: 8 }).then(function (page) {
        if (id === relatedId) vm.related = page;
      }, angular.noop);
    };

    vm.close = function () { vm.showDetail = false; };

    vm.move = function (d) {
      var i = vm.items.indexOf(vm.cur);
      if (i >= 0 && vm.items[i + d]) vm.openDetail(vm.items[i + d]);
    };
    vm.canMove = function (d) {
      var i = vm.items.indexOf(vm.cur);
      return i >= 0 && !!vm.items[i + d];
    };
    vm.position = function () {
      var i = vm.items.indexOf(vm.cur);
      return i >= 0 ? (i + 1) + '/' + vm.items.length : '';
    };

    vm.setStage = function (s) {
      vm.stage = s;
      Prefs.set('kanjiStage', s);
      if (s === 'strokes') vm.play++;
      cancelAuto();
      vm.result = null;          // bảng viết được tạo lại, chữ đã viết mất theo
    };

    // ------------------------------------------------------------ Tập viết: máy tự chấm
    var autoTimer = null;
    $scope.$watch('vm.pad.count', function (now, before) {
      if (now > before) autoCheck();     // chỉ tự chấm ngay sau khi viết xong một nét (hoàn tác thì không)
      else cancelAuto();
    });
    $scope.$watch('vm.pad.busy', function (busy) { if (busy) cancelAuto(); });
    $scope.$on('$destroy', cancelAuto);

    /** Viết đủ số nét thì chờ một chút (để kịp viết thêm hay hoàn tác) rồi tự chấm. */
    function autoCheck() {
      cancelAuto();
      if (!vm.showDetail || vm.stage !== 'write' || !vm.ref || vm.result || vm.pad.busy) return;
      if ((vm.pad.count || 0) < vm.ref.strokes.length) return;
      autoTimer = $timeout(function () {
        autoTimer = null;
        vm.checkWriting();
      }, AUTO_CHECK_MS);
    }

    function cancelAuto() {
      if (autoTimer) $timeout.cancel(autoTimer);
      autoTimer = null;
    }

    vm.checkWriting = function () {
      if (!vm.ref || !vm.pad.count || vm.pad.busy || vm.result) return;
      cancelAuto();
      vm.result = StrokeCheck.judge(vm.ref.strokes, vm.pad.strokes());
      vm.pad.show(vm.result.marks);
    };

    /** Hoàn tác nét cuối (kể cả sau khi đã chấm: sửa nét đó rồi máy chấm lại). */
    vm.undoStroke = function () {
      vm.result = null;
      if (vm.pad.undo) vm.pad.undo();
    };

    vm.clearPad = function () {
      cancelAuto();
      vm.result = null;
      if (vm.pad.clear) vm.pad.clear();
    };
    vm.replay = function () {
      vm.step = null;
      vm.play++;
    };
    /** Xem từng nét: bấm → bắt đầu từ nét 1, bấm ← từ nét cuối. */
    vm.stepBy = function (d) {
      var total = vm.strokeTotal;
      if (!total) return;
      var s = vm.step === null ? (d > 0 ? 0 : total + 1) : vm.step;
      vm.step = Math.max(1, Math.min(total, s + d));
    };
    vm.saveNums = function () { Prefs.set('kanjiNums', !!vm.nums); };
    vm.saveGhost = function () { Prefs.set('kanjiGhost', !!vm.ghost); };

    vm.sayEx = function (e) { Tts.speak(e.reading || e.word, 'JA'); };
    vm.sayReading = function (text) { Tts.speak(KanjiData.speakable(text), 'JA'); };
    vm.sayWord = function (w) { Tts.speak(w.reading || w.term, 'JA'); };

    // ------------------------------------------------------------ Thêm / sửa
    vm.openNew = function (ch) {
      vm.editing = null;
      vm.form = { character: ch || '', level: vm.f.level || 'N5' };
      vm.errors = {};
      autoStrokes = null;
      vm.showDetail = false;
      vm.showForm = true;
      vm.onCharChange();
    };

    vm.openEdit = function (k) {
      vm.editing = k;
      vm.form = {
        character: k.character, hanViet: k.hanViet, meaning: k.meaning, onyomi: k.onyomi, kunyomi: k.kunyomi,
        strokes: k.strokes, level: k.level, examples: k.examples, notes: k.notes
      };
      vm.errors = {};
      autoStrokes = null;
      vm.showDetail = false;
      vm.showForm = true;
      vm.onCharChange();
    };

    vm.cancelForm = function () {
      vm.showForm = false;
      if (vm.editing) vm.showDetail = true;      // sửa xong / huỷ thì quay lại chữ đang xem
    };

    /**
     * Gõ chữ Hán xong: xem trước nét viết, báo nếu đã có trong sổ, tự điền số nét.
     * Số nét do máy tự điền sẽ đổi theo chữ mới; số nét bạn tự gõ thì giữ nguyên.
     */
    vm.onCharChange = function () {
      var ch = (vm.form.character || '').trim();
      vm.formChar = Array.from(ch).length === 1 && KanjiData.isKanji(ch) ? ch : null;
      vm.formDup = null;
      var auto = function () { return !vm.form.strokes || vm.form.strokes === autoStrokes; };
      if (!vm.formChar) {
        if (autoStrokes && vm.form.strokes === autoStrokes) vm.form.strokes = null;
        autoStrokes = null;
        return;
      }
      vm.formDup = (vm.all || []).filter(function (k) {
        return k.character === ch && (!vm.editing || k.id !== vm.editing.id);
      })[0] || null;
      if (auto()) {
        KanjiData.strokes(ch).then(function (d) {
          if (vm.form && vm.formChar === ch && auto()) vm.form.strokes = autoStrokes = d.strokes.length;
        }, angular.noop);
      }
    };

    vm.save = function () {
      if (vm.saving) return;
      vm.errors = {};
      var ch = (vm.form.character || '').trim();
      if (!ch) vm.errors.character = 'Hãy nhập chữ Hán';
      else if (!vm.formChar) vm.errors.character = 'Chỉ nhập đúng một chữ Hán';
      if (!vm.form.meaning || !vm.form.meaning.trim()) vm.errors.meaning = 'Hãy nhập nghĩa';
      if (Object.keys(vm.errors).length) return;

      var editing = vm.editing;
      var body = angular.extend({}, vm.form, { character: ch, strokes: vm.form.strokes || null });
      vm.saving = true;
      (editing ? Api.updateKanji(editing.id, body) : Api.createKanji(body)).then(function (k) {
        $rootScope.toast(editing ? 'Đã lưu thay đổi' : 'Đã thêm chữ “' + k.character + '”', 'success');
        vm.showForm = false;
        KanjiData.forget();
        $rootScope.refreshDue();
        return vm.load().then(function () {
          var fresh = byId(k.id);
          if (fresh) vm.openDetail(fresh);
        });
      }).catch(function (err) {
        vm.errors = (err.data && err.data.errors) || {};
        $rootScope.toast(Api.message(err), 'error');
      }).finally(function () {
        vm.saving = false;
      });
    };

    vm.remove = function (k) {
      if (!window.confirm('Xoá chữ “' + k.character + '” khỏi sổ? Tiến độ ôn tập của chữ này cũng mất, không thể hoàn tác.')) return;
      Api.deleteKanji(k.id).then(function () {
        $rootScope.toast('Đã xoá chữ “' + k.character + '”');
        vm.showDetail = false;
        vm.cur = null;
        KanjiData.forget();
        vm.load();
        $rootScope.refreshDue();
      }).catch(function (err) {
        $rootScope.toast(Api.message(err), 'error');
      });
    };

    vm.reset = function (k) {
      if (!window.confirm('Học lại chữ “' + k.character + '” từ đầu? Tiến độ ôn tập của chữ này sẽ bị xoá.')) return;
      Api.resetKanji(k.id).then(function () {
        $rootScope.toast('Chữ “' + k.character + '” đã trở về trạng thái chưa học');
        vm.load();
        $rootScope.refreshDue();
      }).catch(function (err) {
        $rootScope.toast(Api.message(err), 'error');
      });
    };

    // ------------------------------------------------------------ Phím tắt
    function onKey(e) {
      if (e.key === 'Escape' && (vm.showForm || vm.showDetail)) {
        $scope.$apply(function () {
          if (vm.showForm) vm.cancelForm();
          else vm.close();
        });
        return;
      }
      if (!vm.showDetail || vm.showForm || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        $scope.$apply(function () { vm.move(e.key === 'ArrowLeft' ? -1 : 1); });
      } else if ((e.key === 'r' || e.key === 'R') && vm.stage === 'strokes') {
        $scope.$apply(vm.replay);
      }
    }
    $document.on('keydown', onKey);
    $scope.$on('$destroy', function () { $document.off('keydown', onKey); });

    // ------------------------------------------------------------ Khởi động
    var wanted = Array.from(String($location.search().c || ''))[0];
    vm.load().then(function () {
      if (!wanted || !vm.all) return;
      var k = vm.all.filter(function (x) { return x.character === wanted; })[0];
      if (k) vm.openDetail(k);
      else if (KanjiData.isKanji(wanted)) vm.openNew(wanted);
    });

    function byId(id) {
      return (vm.all || []).filter(function (k) { return k.id === id; })[0] || null;
    }
  }

  function levelsOf(list) {
    var seen = {};
    list.forEach(function (k) { if (k.level) seen[k.level] = true; });
    return Object.keys(seen).sort(function (a, b) {
      var ia = LEVELS.indexOf(a);
      var ib = LEVELS.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0 || ib >= 0) return ia >= 0 ? -1 : 1;
      return a.localeCompare(b);
    });
  }

  /** "HỌC" → "hoc", "ĐIỆN" → "dien": gõ âm Hán Việt không dấu vẫn tìm được. */
  function plain(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  }

  /** Cùng cách tìm với server: dán cả một từ (学校) thì ra các chữ trong từ đó. */
  function matches(k, q, plainQ) {
    if (q.indexOf(k.character) >= 0) return true;
    var lower = q.toLowerCase();
    var text = [k.meaning, k.onyomi, k.kunyomi, k.examples].some(function (s) {
      return s && s.toLowerCase().indexOf(lower) >= 0;
    });
    return text || (!!k.hanViet && plain(k.hanViet).indexOf(plainQ) >= 0);
  }
})();
