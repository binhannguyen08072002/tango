/* Trang Sổ từ vựng: tìm kiếm, lọc, thêm / sửa / xoá, nhập nhiều từ, xuất CSV. Phím tắt: N thêm từ mới. */
(function () {
  'use strict';

  angular.module('tangoApp').controller('WordsController', WordsController);

  WordsController.$inject = ['$scope', '$document', '$timeout', '$rootScope', 'Api', 'Tts', 'Ja', 'KanjiData', 'Prefs', 'Study'];
  function WordsController($scope, $document, $timeout, $rootScope, Api, Tts, Ja, KanjiData, Prefs, Study) {
    var vm = this;
    var saved = Prefs.get('wordsFilter', {});
    var requestId = 0;
    var searchTimer = null;
    var hvTimer = null;
    vm.hv = {};                        // id từ tiếng Nhật → âm Hán Việt (学校 → HỌC HIỆU)
    vm.lang = Study.lang();            // sổ chỉ hiện từ của ngôn ngữ đang học

    vm.f = {
      q: '',
      lang: vm.lang,
      status: saved.status || '',
      tag: null,                       // null (không phải '') để ô chọn hiện "Mọi nhãn"
      sort: saved.sort || 'newest'
    };
    vm.page = 0;
    vm.size = 30;
    vm.tags = [];

    vm.romaji = Ja.romajiOf;
    vm.tagList = function (w) {
      return w && w.tags ? w.tags.split(',').map(function (t) { return t.trim(); }).filter(Boolean) : [];
    };
    vm.say = function (w) { Tts.speak(Ja.speakText(w), w.language); };

    // ------------------------------------------------------------ Danh sách
    vm.load = function () {
      var id = ++requestId;
      vm.loading = true;
      return Api.words({
        lang: vm.f.lang, q: vm.f.q, tag: vm.f.tag, status: vm.f.status,
        sort: vm.f.sort, page: vm.page, size: vm.size
      }).then(function (page) {
        if (id !== requestId) return;                // bỏ qua phản hồi cũ khi gõ nhanh
        vm.result = page;
        loadHanViet(page.content);
      }).catch(function (err) {
        $rootScope.toast(Api.message(err), 'error');
      }).finally(function () {
        if (id === requestId) vm.loading = false;
      });
    };

    vm.onSearch = function () {
      $timeout.cancel(searchTimer);
      searchTimer = $timeout(function () { vm.page = 0; vm.load(); }, 250);
    };

    vm.onFilter = function () {
      vm.page = 0;
      Prefs.set('wordsFilter', { status: vm.f.status, sort: vm.f.sort });
      vm.load();
    };

    vm.isFiltered = function () { return !!(vm.f.q || vm.f.status || vm.f.tag); };
    vm.clearFilters = function () {
      vm.f.q = '';
      vm.f.status = '';
      vm.f.tag = null;
      vm.onFilter();
    };

    vm.go = function (page) {
      vm.page = page;
      vm.load();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    vm.exportUrl = function () { return 'api/words/export?lang=' + vm.lang; };

    function loadTags() {
      Api.tags(vm.f.lang).then(function (tags) { vm.tags = tags; });
    }

    /** Âm Hán Việt cho các từ tiếng Nhật trên trang (chỉ khi mọi chữ Hán của từ đều có trong sổ Kanji). */
    function loadHanViet(words) {
      var ja = words.filter(function (w) { return w.language === 'JA'; });
      if (!ja.length) { vm.hv = {}; return; }
      KanjiData.lookup(ja.map(function (w) { return w.term; }).join('')).then(function (map) {
        var out = {};
        ja.forEach(function (w) {
          var hv = KanjiData.hanViet(w.term, map);
          if (hv) out[w.id] = hv;
        });
        vm.hv = out;
      }, angular.noop);
    }

    // ------------------------------------------------------------ Thêm / sửa
    vm.openNew = function () {
      vm.editing = null;
      vm.form = { language: vm.lang };
      vm.errors = {};
      vm.formHv = '';
      vm.showForm = true;
    };

    vm.openEdit = function (w) {
      vm.editing = w;
      vm.form = {
        language: w.language, term: w.term, reading: w.reading, meaning: w.meaning,
        example: w.example, exampleMeaning: w.exampleMeaning, tags: w.tags, notes: w.notes
      };
      vm.errors = {};
      vm.formHv = vm.hv[w.id] || '';
      vm.showForm = true;
    };

    /** Gõ từ tiếng Nhật có chữ Hán → hiện âm Hán Việt ngay dưới ô nhập. */
    vm.onTermChange = function () {
      $timeout.cancel(hvTimer);
      var term = vm.form && vm.form.language === 'JA' ? vm.form.term : '';
      if (!term) { vm.formHv = ''; return; }
      hvTimer = $timeout(function () {
        KanjiData.lookup(term).then(function (map) {
          if (vm.form && vm.form.term === term) vm.formHv = KanjiData.hanViet(term, map);
        }, angular.noop);
      }, 250);
    };

    vm.formRomaji = function () {
      return vm.form ? Ja.romajiOf({ language: vm.form.language, term: vm.form.term, reading: vm.form.reading }) : '';
    };
    vm.sayForm = function () {
      if (vm.form && vm.form.term) Tts.speak(Ja.speakText(vm.form), vm.form.language);
    };

    vm.save = function (addAnother) {
      if (vm.saving) return;
      vm.errors = {};
      if (!vm.form.term || !vm.form.term.trim()) vm.errors.term = 'Hãy nhập từ vựng';
      if (!vm.form.meaning || !vm.form.meaning.trim()) vm.errors.meaning = 'Hãy nhập nghĩa của từ';
      if (Object.keys(vm.errors).length) return;

      var editing = vm.editing;
      vm.saving = true;
      (editing ? Api.updateWord(editing.id, vm.form) : Api.createWord(vm.form)).then(function (saved) {
        Prefs.set('lastLang', saved.language);
        $rootScope.toast(editing ? 'Đã lưu thay đổi' : 'Đã thêm “' + saved.term + '”', 'success');
        if (addAnother && !editing) {
          vm.form = { language: saved.language, tags: vm.form.tags };
          vm.formHv = '';
          $timeout(function () {
            var input = document.getElementById('f-term');
            if (input) input.focus();
          });
        } else {
          vm.showForm = false;
        }
        vm.load();
        loadTags();
        $rootScope.refreshDue();
      }).catch(function (err) {
        vm.errors = (err.data && err.data.errors) || {};
        $rootScope.toast(Api.message(err), 'error');
      }).finally(function () {
        vm.saving = false;
      });
    };

    vm.remove = function (w) {
      if (!window.confirm('Xoá từ “' + w.term + '” khỏi sổ? Không thể hoàn tác.')) return;
      Api.deleteWord(w.id).then(function () {
        $rootScope.toast('Đã xoá “' + w.term + '”');
        if (vm.result.content.length === 1 && vm.page > 0) vm.page--;
        vm.load();
        loadTags();
        $rootScope.refreshDue();
      }).catch(function (err) {
        $rootScope.toast(Api.message(err), 'error');
      });
    };

    vm.reset = function (w) {
      if (!window.confirm('Học lại “' + w.term + '” từ đầu? Tiến độ ôn tập của từ này sẽ bị xoá.')) return;
      Api.resetWord(w.id).then(function () {
        $rootScope.toast('“' + w.term + '” đã trở về trạng thái chưa học');
        vm.load();
        $rootScope.refreshDue();
      }).catch(function (err) {
        $rootScope.toast(Api.message(err), 'error');
      });
    };

    // ------------------------------------------------------------ Nhập nhiều từ
    vm.samples = {
      EN: 'achieve | /əˈtʃiːv/ | đạt được | She achieved her goal. | Cô ấy đã đạt được mục tiêu. | verb\nhabit | thói quen',
      JA: '食べる | たべる | ăn | パンを食べます。 | Tôi ăn bánh mì. | N5\n猫 | con mèo'
    };

    vm.openImport = function () {
      vm.imp = { language: vm.lang, text: '', skipDuplicates: true, rows: [], valid: 0 };
      vm.showImport = true;
    };

    vm.loadFile = function (text, name) {
      vm.imp.text = text;
      vm.imp.fileName = name;
      vm.parseImport();
    };

    vm.parseImport = function () {
      vm.imp.rows = parseRows(vm.imp.text, vm.imp.language);
      vm.imp.valid = vm.imp.rows.filter(function (r) { return !r.error; }).length;
    };

    vm.doImport = function () {
      var words = vm.imp.rows.filter(function (r) { return !r.error; }).map(function (r) {
        return {
          language: r.language, term: r.term, reading: r.reading, meaning: r.meaning,
          example: r.example, exampleMeaning: r.exampleMeaning, tags: r.tags
        };
      });
      if (!words.length || vm.importing) return;
      vm.importing = true;
      Api.bulkImport(words, vm.imp.skipDuplicates).then(function (r) {
        var msg = 'Đã thêm ' + r.created + ' từ';
        if (r.duplicates) msg += ', bỏ qua ' + r.duplicates + ' từ trùng';
        if (r.invalid) msg += ', ' + r.invalid + ' dòng không hợp lệ';
        $rootScope.toast(msg, 'success');
        vm.showImport = false;
        vm.page = 0;
        vm.load();
        loadTags();
        $rootScope.refreshDue();
      }).catch(function (err) {
        $rootScope.toast(Api.message(err), 'error');
      }).finally(function () {
        vm.importing = false;
      });
    };

    // ------------------------------------------------------------ Phím tắt
    function onKey(e) {
      if (e.key === 'Escape' && (vm.showForm || vm.showImport)) {
        $scope.$apply(function () { vm.showForm = false; vm.showImport = false; });
        return;
      }
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if ((e.key === 'n' || e.key === 'N') && !typing && !vm.showForm && !vm.showImport && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        $scope.$apply(vm.openNew);
      }
    }
    $document.on('keydown', onKey);
    $scope.$on('$destroy', function () {
      $document.off('keydown', onKey);
      $timeout.cancel(searchTimer);
      $timeout.cancel(hvTimer);
    });

    loadTags();
    vm.load();
  }

  /**
   * Đọc văn bản dán vào: mỗi dòng một từ, cột cách nhau bằng Tab (copy từ Excel), dấu | hoặc dấu phẩy (CSV).
   * 2 cột: từ | nghĩa. Từ 3 cột: từ | cách đọc | nghĩa | ví dụ | nghĩa ví dụ | nhãn | (EN/JA)
   */
  function parseRows(text, defaultLang) {
    var lines = (text || '').split(/\r?\n/)
      .map(function (l) { return l.trim(); })
      .filter(function (l) { return l && l.charAt(0) !== '#'; });

    var rows = [];
    lines.forEach(function (line, i) {
      var cols = line.indexOf('\t') >= 0 ? line.split('\t')
        : line.indexOf('|') >= 0 ? line.split('|')
        : splitCsv(line);
      cols = cols.map(function (c) { return c.trim(); });
      if (i === 0 && /^(term|từ|từ vựng|word)$/i.test(cols[0])) return;   // dòng tiêu đề

      var r = cols.length === 2
        ? { term: cols[0], meaning: cols[1] }
        : { term: cols[0], reading: cols[1], meaning: cols[2], example: cols[3], exampleMeaning: cols[4], tags: cols[5] };
      var lang = (cols[6] || '').toUpperCase();
      r.language = lang === 'EN' || lang === 'JA' ? lang : defaultLang;

      if (!r.term) r.error = 'Thiếu từ';
      else if (!r.meaning) r.error = 'Thiếu nghĩa';
      else if (r.term.length > 200) r.error = 'Từ dài quá 200 ký tự';
      else if (r.meaning.length > 500) r.error = 'Nghĩa dài quá 500 ký tự';
      rows.push(r);
    });
    return rows;
  }

  /** Tách một dòng CSV, hỗ trợ "giá trị có, dấu phẩy" và "" bên trong ngoặc kép. */
  function splitCsv(line) {
    var out = [];
    var cur = '';
    var quoted = false;
    for (var i = 0; i < line.length; i++) {
      var c = line.charAt(i);
      if (quoted) {
        if (c === '"' && line.charAt(i + 1) === '"') { cur += '"'; i++; }
        else if (c === '"') quoted = false;
        else cur += c;
      } else if (c === '"') {
        quoted = true;
      } else if (c === ',') {
        out.push(cur);
        cur = '';
      } else {
        cur += c;
      }
    }
    out.push(cur);
    return out;
  }
})();
