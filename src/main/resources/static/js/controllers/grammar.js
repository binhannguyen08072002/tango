/* Trang Ngữ pháp: sổ tay mẫu ngữ pháp kèm ví dụ (thêm / sửa / xoá, nghe ví dụ). */
(function () {
  'use strict';

  angular.module('tangoApp').controller('GrammarController', GrammarController);

  var LEVELS = { EN: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'], JA: ['N5', 'N4', 'N3', 'N2', 'N1'] };

  GrammarController.$inject = ['$scope', '$document', '$timeout', '$rootScope', 'Api', 'Tts', 'Txt', 'Prefs', 'Study'];
  function GrammarController($scope, $document, $timeout, $rootScope, Api, Tts, Txt, Prefs, Study) {
    var vm = this;
    var requestId = 0;
    var timer = null;

    vm.f = { lang: Study.lang(), level: null, q: '' };      // chỉ mẫu ngữ pháp của ngôn ngữ đang học
    vm.furigana = Prefs.get('furigana', true);
    vm.open = {};
    vm.levels = [];
    vm.levelOptions = LEVELS;

    vm.load = function () {
      var id = ++requestId;
      vm.loading = true;
      return Api.grammar({ lang: vm.f.lang, level: vm.f.level, q: vm.f.q }).then(function (list) {
        if (id !== requestId) return;
        vm.items = list.map(function (g) {
          g.ex = Txt.parseExamples(g.examples, g.language);
          return g;
        });
      }).catch(toastError).finally(function () {
        if (id === requestId) vm.loading = false;
      });
    };

    function loadLevels() {
      Api.grammarLevels(vm.f.lang).then(function (levels) {
        vm.levels = levels;
        if (vm.f.level && levels.indexOf(vm.f.level) < 0) vm.f.level = null;
      });
    }

    vm.onSearch = function () {
      $timeout.cancel(timer);
      timer = $timeout(vm.load, 250);
    };
    vm.toggle = function (g) { vm.open[g.id] = !vm.open[g.id]; };
    vm.saveFurigana = function () { Prefs.set('furigana', !!vm.furigana); };
    vm.say = function (ex, g) { Tts.speak(ex.plain, g.language); };
    vm.plainTitle = function (g) { return Txt.stripRuby(g.title); };

    // ------------------------------------------------------------ Thêm / sửa
    vm.openNew = function () {
      vm.editing = null;
      vm.form = { language: vm.f.lang };
      vm.errors = {};
      vm.formEx = [];
      vm.showForm = true;
    };

    vm.openEdit = function (g) {
      vm.editing = g;
      vm.form = {
        language: g.language, title: g.title, level: g.level, meaning: g.meaning,
        structure: g.structure, explanation: g.explanation, examples: g.examples, tags: g.tags
      };
      vm.errors = {};
      vm.preview();
      vm.showForm = true;
    };

    /** Xem trước ví dụ ngay khi gõ, để biết đã đánh dấu [ ] đúng chưa. */
    vm.preview = function () {
      vm.formEx = Txt.parseExamples(vm.form.examples, vm.form.language);
    };

    vm.save = function () {
      if (vm.saving) return;
      vm.errors = {};
      if (!vm.form.title || !vm.form.title.trim()) vm.errors.title = 'Hãy nhập mẫu ngữ pháp';
      if (!vm.form.meaning || !vm.form.meaning.trim()) vm.errors.meaning = 'Hãy nhập ý nghĩa';
      if (Object.keys(vm.errors).length) return;

      var editing = vm.editing;
      vm.saving = true;
      (editing ? Api.updateGrammar(editing.id, vm.form) : Api.createGrammar(vm.form)).then(function (saved) {
        $rootScope.toast(editing ? 'Đã lưu thay đổi' : 'Đã thêm “' + Txt.stripRuby(saved.title) + '”', 'success');
        Prefs.set('lastLang', saved.language);
        vm.showForm = false;
        vm.open[saved.id] = true;
        loadLevels();
        vm.load();
        $rootScope.refreshDue();
      }).catch(function (err) {
        vm.errors = (err.data && err.data.errors) || {};
        toastError(err);
      }).finally(function () {
        vm.saving = false;
      });
    };

    vm.remove = function (g) {
      if (!window.confirm('Xoá mẫu ngữ pháp “' + Txt.stripRuby(g.title) + '”? Không thể hoàn tác.')) return;
      Api.deleteGrammar(g.id).then(function () {
        $rootScope.toast('Đã xoá “' + Txt.stripRuby(g.title) + '”');
        loadLevels();
        vm.load();
        $rootScope.refreshDue();
      }).catch(toastError);
    };

    vm.reset = function (g) {
      if (!window.confirm('Học lại “' + Txt.stripRuby(g.title) + '” từ đầu? Tiến độ ôn tập sẽ bị xoá.')) return;
      Api.resetGrammar(g.id).then(function () {
        $rootScope.toast('Đã đưa về trạng thái chưa học');
        vm.load();
        $rootScope.refreshDue();
      }).catch(toastError);
    };

    function toastError(err) {
      $rootScope.toast(Api.message(err), 'error');
    }

    function onKey(e) {
      if (e.key === 'Escape' && vm.showForm) $scope.$apply(function () { vm.showForm = false; });
    }
    $document.on('keydown', onKey);
    $scope.$on('$destroy', function () {
      $document.off('keydown', onKey);
      $timeout.cancel(timer);
    });

    loadLevels();
    vm.load();
  }
})();
