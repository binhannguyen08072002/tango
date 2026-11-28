/* Trang Đọc: thư viện bài đọc, thêm / sửa bài đọc kèm câu hỏi đọc hiểu. */
(function () {
  'use strict';

  angular.module('tangoApp').controller('ReadingListController', ReadingListController);

  ReadingListController.$inject = ['$scope', '$document', '$rootScope', 'Api', 'Txt', 'Prefs', 'Study'];
  function ReadingListController($scope, $document, $rootScope, Api, Txt, Prefs, Study) {
    var vm = this;
    vm.lang = Study.lang();                   // chỉ bài đọc của ngôn ngữ đang học
    vm.furigana = Prefs.get('furigana', true);

    vm.load = function () {
      return Api.readings(vm.lang).then(function (list) {
        vm.items = list.map(decorate);
      }).catch(toastError);
    };

    function decorate(p) {
      p.size = Txt.countWords(p.content, p.language);
      p.unit = p.language === 'JA' ? 'chữ' : 'từ';
      // tốc độ đọc ước lượng cho người đang học: 100 từ / 200 chữ mỗi phút
      p.minutes = Math.max(1, Math.round(p.size / (p.language === 'JA' ? 200 : 100)));
      p.preview = Txt.stripRuby(p.content).slice(0, 170);
      return p;
    }

    // ------------------------------------------------------------ Thêm / sửa
    vm.openNew = function () {
      vm.editing = null;
      vm.form = { language: vm.lang, questions: [] };
      vm.errors = {};
      vm.showForm = true;
    };

    vm.openEdit = function (p) {
      vm.editing = p;
      vm.form = {
        language: p.language, title: p.title, level: p.level, content: p.content,
        translation: p.translation, tags: p.tags,
        questions: p.questions.map(function (q) {
          var options = q.options.slice();
          while (options.length < 4) options.push('');
          return { question: q.question, options: options, answer: q.answer, explanation: q.explanation };
        })
      };
      vm.errors = {};
      vm.showForm = true;
    };

    vm.addQuestion = function () {
      vm.form.questions.push({ question: '', options: ['', '', '', ''], answer: 0, explanation: '' });
    };
    vm.removeQuestion = function (i) { vm.form.questions.splice(i, 1); };

    vm.save = function () {
      if (vm.saving) return;
      vm.errors = {};
      if (!vm.form.title || !vm.form.title.trim()) vm.errors.title = 'Hãy nhập tiêu đề';
      if (!vm.form.content || !vm.form.content.trim()) vm.errors.content = 'Hãy nhập nội dung bài đọc';

      // Làm sạch câu hỏi: bỏ lựa chọn trống, giữ đúng vị trí đáp án
      var questions = [];
      for (var i = 0; i < vm.form.questions.length; i++) {
        var q = vm.form.questions[i];
        var options = [];
        var answer = -1;
        q.options.forEach(function (o, k) {
          var v = (o || '').trim();
          if (!v) return;
          if (k === q.answer) answer = options.length;
          options.push(v);
        });
        var text = (q.question || '').trim();
        if (!text && !options.length) continue;
        if (!text || options.length < 2 || answer < 0) {
          vm.errors.questions = 'Câu hỏi số ' + (i + 1) + ' cần có nội dung, ít nhất 2 lựa chọn và đáp án đúng không được để trống.';
          break;
        }
        questions.push({ question: text, options: options, answer: answer, explanation: q.explanation });
      }
      if (Object.keys(vm.errors).length) return;

      var payload = angular.extend({}, vm.form, { questions: questions });
      var editing = vm.editing;
      vm.saving = true;
      (editing ? Api.updateReading(editing.id, payload) : Api.createReading(payload)).then(function (saved) {
        $rootScope.toast(editing ? 'Đã lưu bài đọc' : 'Đã thêm bài “' + Txt.stripRuby(saved.title) + '”', 'success');
        vm.showForm = false;
        vm.load();
      }).catch(function (err) {
        vm.errors = (err.data && err.data.errors) || {};
        toastError(err);
      }).finally(function () {
        vm.saving = false;
      });
    };

    vm.remove = function (p) {
      if (!window.confirm('Xoá bài đọc “' + Txt.stripRuby(p.title) + '”? Không thể hoàn tác.')) return;
      Api.deleteReading(p.id).then(function () {
        $rootScope.toast('Đã xoá bài đọc');
        vm.load();
      }).catch(toastError);
    };

    function toastError(err) {
      $rootScope.toast(Api.message(err), 'error');
    }

    function onKey(e) {
      if (e.key === 'Escape' && vm.showForm) $scope.$apply(function () { vm.showForm = false; });
    }
    $document.on('keydown', onKey);
    $scope.$on('$destroy', function () { $document.off('keydown', onKey); });

    vm.load();
  }
})();
