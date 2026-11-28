/*
 * Luyện viết:
 *  - Dịch câu: nhìn câu tiếng Việt, viết bằng tiếng Anh / tiếng Nhật, so với câu mẫu
 *  - Nhật ký: viết theo đề gợi ý, cố dùng các từ đang học, dán bản sửa (của thầy cô, bạn bè, AI) để so sánh
 */
(function () {
  'use strict';

  angular.module('tangoApp').controller('WritingController', WritingController);

  var PROMPTS = {
    EN: [
      { text: 'Introduce yourself: your name, your job or school, your hobbies and why you are learning English.', vi: 'Giới thiệu bản thân' },
      { text: 'Describe a typical day in your life.', vi: 'Một ngày của bạn' },
      { text: 'Write about your favourite food and how to make it.', vi: 'Món ăn yêu thích và cách làm' },
      { text: 'What did you do last weekend?', vi: 'Cuối tuần vừa rồi bạn đã làm gì?' },
      { text: 'Describe your hometown. What do you like about it?', vi: 'Quê hương của bạn' },
      { text: 'What are your goals for this year? How will you achieve them?', vi: 'Mục tiêu năm nay' },
      { text: 'Write about a book, film or song you love and explain why.', vi: 'Cuốn sách, bộ phim hay bài hát yêu thích' },
      { text: 'Is it better to live in a big city or in the countryside? Give your reasons.', vi: 'Sống ở thành phố hay nông thôn tốt hơn?' }
    ],
    JA: [
      { text: '自己紹介{じこしょうかい}をしてください。', vi: 'Tự giới thiệu bản thân' },
      { text: '私{わたし}の一日{いちにち}', vi: 'Một ngày của tôi' },
      { text: '好{す}きな食{た}べ物{もの}', vi: 'Món ăn yêu thích' },
      { text: '先週{せんしゅう}の週末{しゅうまつ}', vi: 'Cuối tuần trước' },
      { text: '私{わたし}の町{まち}', vi: 'Thành phố của tôi' },
      { text: '今年{ことし}の目標{もくひょう}', vi: 'Mục tiêu năm nay' },
      { text: '私{わたし}の家族{かぞく}', vi: 'Gia đình tôi' },
      { text: '日本{にほん}で行{い}きたいところ', vi: 'Nơi muốn đến ở Nhật Bản' }
    ]
  };

  WritingController.$inject = ['$scope', '$document', '$rootScope', 'Api', 'Tts', 'Txt', 'Prefs', 'Study'];
  function WritingController($scope, $document, $rootScope, Api, Tts, Txt, Prefs, Study) {
    var vm = this;
    var lang = Study.lang();               // dịch câu và nhật ký đều theo ngôn ngữ đang học
    vm.tab = Prefs.get('writingTab', 'translate');
    vm.furigana = Prefs.get('furigana', true);

    vm.setTab = function (tab) {
      vm.tab = tab;
      Prefs.set('writingTab', tab);
      if (tab === 'journal' && !vm.entries) loadEntries();
    };

    // ================================================================ Dịch câu
    vm.cfg = angular.extend({ source: 'ALL', count: 5 }, Prefs.get('writingCfg', {}));
    vm.cfg.lang = lang;
    vm.sources = [
      { id: 'ALL', name: 'Tất cả' }, { id: 'WORDS', name: 'Câu ví dụ từ vựng' },
      { id: 'GRAMMAR', name: 'Ví dụ ngữ pháp' }, { id: 'READING', name: 'Bài đọc' }
    ];
    vm.counts = [5, 10, 15];
    vm.state = 'setup';

    vm.start = function () {
      vm.error = null;
      Prefs.set('writingCfg', vm.cfg);
      Api.sentences({ lang: vm.cfg.lang, source: vm.cfg.source, count: vm.cfg.count, translated: true }).then(function (list) {
        vm.lang = vm.cfg.lang;
        vm.items = list.map(function (s) { return { s: s, input: '', checked: false }; });
        vm.i = 0;
        vm.it = vm.items[0];
        vm.state = 'playing';
      }).catch(function (err) {
        vm.error = Api.message(err);
      });
    };

    vm.check = function () {
      var it = vm.it;
      if (!it) return;
      if (it.checked) { vm.next(); return; }
      if (!it.input || !it.input.trim()) return;
      it.result = Txt.diff(it.s.text, it.input, vm.lang);
      it.score = it.result.score;
      it.checked = true;
    };

    /** Enter = kiểm tra / sang câu tiếp; Shift+Enter = xuống dòng (bỏ qua khi đang gõ bộ gõ tiếng Nhật). */
    vm.onKeydown = function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        vm.check();
      }
    };

    vm.markCorrect = function () { if (vm.it && vm.it.checked) vm.it.score = 100; };
    vm.say = function (text, lang) { Tts.speak(Txt.stripRuby(text), lang || vm.lang); };
    vm.badge = function (score) { return score >= 85 ? 'good' : (score >= 50 ? 'mid' : 'low'); };

    vm.next = function () {
      if (vm.i < vm.items.length - 1) {
        vm.i++;
        vm.it = vm.items[vm.i];
        return;
      }
      vm.state = 'result';
      vm.it = null;
      vm.avg = Math.round(vm.items.reduce(function (n, it) { return n + (it.score || 0); }, 0) / vm.items.length);
      Api.logPractice({ skill: 'WRITING', language: vm.lang, items: vm.items.length, score: vm.avg })
        .then(function () { $rootScope.refreshDue(); })
        .catch(function (err) { $rootScope.toast(Api.message(err), 'error'); });
    };

    // ================================================================ Nhật ký
    vm.view = 'list';

    function loadEntries() {
      Api.writings(lang).then(function (list) { vm.entries = list; }).catch(toastError);
    }

    vm.newEntry = function () {
      vm.editing = null;
      vm.entry = { language: lang, prompt: pickPrompt(lang), content: '', correction: '', notes: '' };
      vm.corrDiff = null;
      vm.view = 'edit';
      loadChallenge();
    };

    vm.openEntry = function (e) {
      vm.editing = e;
      vm.entry = { language: e.language, prompt: e.prompt, content: e.content, correction: e.correction || '', notes: e.notes || '' };
      vm.view = 'edit';
      vm.updateCorrection();
      loadChallenge();
    };

    function pickPrompt(lang, current) {
      var list = PROMPTS[lang].filter(function (p) { return p.text !== current; });
      return list[Math.floor(Math.random() * list.length)].text;
    }
    vm.nextPrompt = function () { vm.entry.prompt = pickPrompt(vm.entry.language, vm.entry.prompt); };
    vm.promptHint = function () {
      var found = PROMPTS[vm.entry.language].filter(function (p) { return p.text === vm.entry.prompt; })[0];
      return found ? found.vi : '';
    };

    vm.count = function () { return Txt.countWords(vm.entry && vm.entry.content, vm.entry && vm.entry.language); };
    vm.target = function () { return vm.entry.language === 'JA' ? 200 : 80; };
    vm.progress = function () { return Math.min(100, Math.round(100 * vm.count() / vm.target())); };
    vm.unit = function (lang) { return lang === 'JA' ? 'chữ' : 'từ'; };

    /** Thử thách: dùng các từ đang học trong bài viết. */
    function loadChallenge() {
      var lang = vm.entry.language;
      vm.challenge = [];
      Api.words({ lang: lang, status: 'LEARNING', sort: 'newest', size: 4 }).then(function (page) {
        if (page.content.length >= 3) { vm.challenge = page.content; return; }
        return Api.words({ lang: lang, sort: 'newest', size: 4 }).then(function (p2) { vm.challenge = p2.content; });
      }).catch(angular.noop);
    }

    vm.used = function (w) {
      var text = (vm.entry && vm.entry.content) || '';
      if (w.language === 'JA') return text.indexOf(w.term) >= 0 || (!!w.reading && text.indexOf(w.reading) >= 0);
      var escaped = w.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp('(^|[^\\p{L}])' + escaped + '($|[^\\p{L}])', 'iu').test(text);
    };

    vm.updateCorrection = function () {
      vm.corrDiff = vm.entry.correction && vm.entry.correction.trim()
        ? Txt.diff(vm.entry.correction, vm.entry.content, vm.entry.language)
        : null;
    };

    vm.save = function () {
      if (vm.saving) return;
      if (!vm.entry.content || !vm.entry.content.trim()) {
        $rootScope.toast('Bài viết đang trống', 'error');
        return;
      }
      var editing = vm.editing;
      var payload = angular.extend({}, vm.entry, { prompt: Txt.stripRuby(vm.entry.prompt) });
      vm.saving = true;
      (editing ? Api.updateWriting(editing.id, payload) : Api.createWriting(payload)).then(function (saved) {
        $rootScope.toast(editing ? 'Đã lưu thay đổi' : 'Đã lưu bài viết (' + saved.wordCount + ' ' + vm.unit(saved.language) + ')', 'success');
        vm.editing = saved;
        loadEntries();
        $rootScope.refreshDue();
      }).catch(toastError).finally(function () {
        vm.saving = false;
      });
    };

    vm.remove = function (e) {
      if (!window.confirm('Xoá bài viết này? Không thể hoàn tác.')) return;
      Api.deleteWriting(e.id).then(function () {
        $rootScope.toast('Đã xoá bài viết');
        if (vm.editing && vm.editing.id === e.id) vm.view = 'list';
        loadEntries();
      }).catch(toastError);
    };

    vm.backToList = function () { vm.view = 'list'; };

    function toastError(err) { $rootScope.toast(Api.message(err), 'error'); }

    if (vm.tab === 'journal') loadEntries();
  }
})();
