/*
 * Tango 単語 – ứng dụng AngularJS 1.8 (giao diện), gọi REST API của Spring Boot.
 * Cấu trúc: app.js (module, route, filter) · services/ · directives.js · controllers/ · views/
 */
(function () {
  'use strict';

  angular.module('tangoApp', ['ngRoute'])
    .config(configure)
    .run(start)
    .filter('langName', langNameFilter)
    .filter('statusName', statusNameFilter)
    .filter('interval', intervalFilter)
    .filter('dueText', dueTextFilter);

  /** Các trang thuộc nhóm "Kỹ năng" (để tô sáng nút Kỹ năng trên điện thoại). */
  var SKILL_SECTIONS = ['skills', 'grammar', 'kana', 'kanji', 'listening', 'speaking', 'reading', 'writing', 'quiz', 'exam', 'official'];

  // ------------------------------------------------------------------ Route
  configure.$inject = ['$routeProvider', '$locationProvider', '$compileProvider'];
  function configure($routeProvider, $locationProvider, $compileProvider) {
    $compileProvider.debugInfoEnabled(false);
    $locationProvider.hashPrefix('');            // URL dạng #/review thay vì #!/review

    /**
     * route('/words', 'words', 'Sổ từ vựng') → views/words.html + WordsController
     *  opt.only: trang chỉ dành cho một ngôn ngữ (đang học ngôn ngữ kia thì về Tổng quan)
     *  opt.back: trang mở một nội dung cụ thể; đổi ngôn ngữ thì quay về trang danh sách này
     */
    function route(path, name, title, view, opt) {
      opt = opt || {};
      var r = {
        templateUrl: 'views/' + (view || name) + '.html',
        controller: name.charAt(0).toUpperCase() + name.slice(1) + 'Controller',
        controllerAs: 'vm',
        title: title,
        only: opt.only,
        back: opt.back
      };
      if (opt.only) r.resolveRedirectTo = onlyFor(opt.only, title);
      $routeProvider.when(path, r);
    }
    var JA_ONLY = { only: 'JA' };
    route('/', 'dashboard', 'Tổng quan');
    route('/review', 'review', 'Ôn tập');
    route('/words', 'words', 'Sổ từ vựng');
    route('/grammar', 'grammar', 'Ngữ pháp');
    route('/grammar/practice', 'grammarPractice', 'Luyện ngữ pháp', 'grammar-practice');
    route('/kana', 'kana', 'Bảng chữ Kana', null, JA_ONLY);
    route('/kanji', 'kanji', 'Kanji', null, JA_ONLY);
    route('/kanji/practice', 'kanjiPractice', 'Luyện Kanji', 'kanji-practice', JA_ONLY);
    route('/listening', 'listening', 'Luyện nghe');
    route('/speaking', 'speaking', 'Luyện nói');
    route('/reading', 'readingList', 'Luyện đọc', 'reading');
    route('/reading/:id', 'reader', 'Luyện đọc', 'reader', { back: '/reading' });
    route('/writing', 'writing', 'Luyện viết');
    route('/skills', 'skills', 'Luyện kỹ năng');
    route('/quiz', 'quiz', 'Kiểm tra từ vựng');
    route('/exam', 'exam', 'Thi thử JLPT N5', null, JA_ONLY);
    route('/official', 'official', 'Đề JLPT chính thức', null, JA_ONLY);
    route('/settings', 'settings', 'Cài đặt');
    $routeProvider.otherwise({ redirectTo: '/' });
  }

  /** Mở trang chỉ dành cho tiếng Nhật (Kana, Kanji, Thi thử) lúc đang học tiếng Anh → về Tổng quan kèm lời nhắc. */
  function onlyFor(lang, title) {
    redirect.$inject = ['$rootScope', 'Study'];
    function redirect($rootScope, Study) {
      if (Study.lang() === lang) return undefined;          // đúng ngôn ngữ: mở trang bình thường
      $rootScope.toast(title + ' chỉ có khi học ' + langLower(lang) + '. Đổi ngôn ngữ ở đầu menu.');
      return '/';
    }
    return redirect;
  }

  /** Số thẻ cần học hôm nay của một ngôn ngữ (từ vựng + ngữ pháp + Kanji). */
  function dueCount(l) {
    return l.dueReviews + l.newAvailable + l.grammarDue + l.grammarNewAvailable + l.kanjiDue + l.kanjiNewAvailable;
  }

  // ------------------------------------------------------------------ Khởi động
  start.$inject = ['$rootScope', '$location', '$route', '$timeout', 'Api', 'Tts', 'Prefs', 'Study', 'Auth'];
  function start($rootScope, $location, $route, $timeout, Api, Tts, Prefs, Study, Auth) {
    // Thông báo nhỏ ở góc màn hình
    $rootScope.toasts = [];
    $rootScope.toast = function (text, type) {
      var t = { text: text, type: type || 'info' };
      $rootScope.toasts.push(t);
      $timeout(function () {
        var i = $rootScope.toasts.indexOf(t);
        if (i >= 0) $rootScope.toasts.splice(i, 1);
      }, 3500);
    };

    // Đăng nhập (chỉ production bật): khách xem, chủ app sửa
    $rootScope.auth = Auth.state;
    $rootScope.canEdit = Auth.canEdit;
    $rootScope.login = { open: false };
    $rootScope.openLogin = function () {
      $rootScope.login = { open: true, username: '', password: '', error: '', busy: false };
    };
    $rootScope.closeLogin = function () { $rootScope.login.open = false; };
    $rootScope.submitLogin = function () {
      var f = $rootScope.login;
      if (!f.username || !f.password || f.busy) return;
      f.busy = true;
      f.error = '';
      Auth.login(f.username, f.password).then(function () {
        f.open = false;
        $rootScope.toast('Đã đăng nhập. Mọi thay đổi sẽ được lưu.', 'success');
        $route.reload();
      }).catch(function (err) {
        f.password = '';
        f.error = Api.message(err);
      }).finally(function () {
        f.busy = false;
      });
    };
    $rootScope.logout = function () {
      Auth.logout().then(function () {
        $rootScope.toast('Đã đăng xuất');
        $route.reload();
      });
    };
    Auth.load().catch(angular.noop);

    // Ngôn ngữ đang học: cả ứng dụng chỉ hiện nội dung của ngôn ngữ này
    $rootScope.studyLang = Study.lang();
    $rootScope.setStudyLang = function (lang) {
      if (!Study.set(lang)) return;
      $rootScope.studyLang = lang;
      $rootScope.toast('Đang học ' + langLower(lang));
      var r = $route.current && $route.current.$$route;
      if (r && r.only && r.only !== lang) $location.url('/');           // Kana, Kanji, Thi thử → Tổng quan
      else if (r && r.back) $location.url(r.back);                       // đang mở một bài đọc → danh sách bài
      else if (!angular.equals($location.search(), {})) $location.search({});   // bỏ ?c=, ?mode=… (trang tự tải lại)
      else $route.reload();
    };

    // Số thẻ cần học hôm nay của ngôn ngữ đang học (hiện trên menu "Ôn tập")
    $rootScope.refreshDue = function () {
      var lang = Study.lang();
      return Api.stats(lang).then(function (s) {
        var l = s.languages.filter(function (x) { return x.language === lang; })[0];
        $rootScope.dueTotal = l ? dueCount(l) : 0;
        return s;
      }, angular.noop);
    };

    $rootScope.isSkillSection = function () {
      return SKILL_SECTIONS.indexOf($rootScope.section) >= 0;
    };

    $rootScope.$on('$routeChangeStart', function () {
      Tts.stop();                                 // đổi trang thì dừng đọc
    });
    $rootScope.$on('$routeChangeSuccess', function (e, current) {
      $rootScope.path = $location.path();
      $rootScope.section = $location.path().split('/')[1] || '';
      var title = current && current.$$route && current.$$route.title;
      document.title = (title ? title + ' · ' : '') + 'Tango 単語';
      $rootScope.refreshDue();
    });

    // Giao diện sáng / tối: '' = theo hệ thống
    var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    $rootScope.setTheme = function (theme) {
      if (theme) document.documentElement.setAttribute('data-theme', theme);
      else document.documentElement.removeAttribute('data-theme');
      Prefs.set('theme', theme || '');
    };
    $rootScope.isDark = function () {
      var t = document.documentElement.getAttribute('data-theme');
      return t ? t === 'dark' : !!(media && media.matches);
    };
    $rootScope.toggleTheme = function () {
      $rootScope.setTheme($rootScope.isDark() ? 'light' : 'dark');
    };
    if (media && media.addEventListener) {
      media.addEventListener('change', function () { $rootScope.$evalAsync(); });
    }
  }

  // ------------------------------------------------------------------ Filter
  var LANG_NAMES = { EN: 'Tiếng Anh', JA: 'Tiếng Nhật' };

  /** 'JA' → "tiếng Nhật" (viết thường chữ đầu, để đặt giữa câu) */
  function langLower(code) {
    var name = LANG_NAMES[code] || code || '';
    return name.charAt(0).toLowerCase() + name.slice(1);
  }

  /** EN → "Tiếng Anh"; {{ 'JA' | langName:true }} → "tiếng Nhật" (viết thường chữ đầu) */
  function langNameFilter() {
    return function (code, lowerFirst) {
      return lowerFirst ? langLower(code) : (LANG_NAMES[code] || code || '');
    };
  }

  function statusNameFilter() {
    var names = { NEW: 'Chưa học', LEARNING: 'Đang học', MASTERED: 'Đã thuộc' };
    return function (s) { return names[s] || s; };
  }

  /** Số ngày → "3 ngày", "1,5 tháng", "2 năm" */
  function intervalFilter() {
    function one(x) { return (Math.round(x * 10) / 10).toString().replace('.', ','); }
    return function (days) {
      if (days === undefined || days === null) return '';
      if (days <= 0) return 'Hôm nay';
      if (days < 30) return days + ' ngày';
      if (days < 365) return one(days / 30) + ' tháng';
      return one(days / 365) + ' năm';
    };
  }

  /** "2026-11-12" → "Ôn sau 3 ngày" / "Ôn hôm nay" / "Quá hạn 2 ngày" */
  function dueTextFilter() {
    return function (iso) {
      if (!iso) return '';
      var p = iso.split('-');
      var due = new Date(+p[0], +p[1] - 1, +p[2]);
      var today = new Date();
      today.setHours(0, 0, 0, 0);
      var diff = Math.round((due - today) / 86400000);
      if (diff < 0) return 'Quá hạn ' + (-diff) + ' ngày';
      if (diff === 0) return 'Ôn hôm nay';
      if (diff === 1) return 'Ôn ngày mai';
      return 'Ôn sau ' + diff + ' ngày';
    };
  }
})();
