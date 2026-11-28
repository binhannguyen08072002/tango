/*
 * Ngôn ngữ đang học: Tiếng Anh (EN) hoặc Tiếng Nhật (JA), chọn ở đầu menu.
 * Mọi trang chỉ hiện nội dung của ngôn ngữ này; Kana, Kanji và Thi thử JLPT chỉ có khi học tiếng Nhật.
 * Đổi ngôn ngữ thì gọi $rootScope.setStudyLang(...) (khai báo trong app.js) để trang tải lại.
 */
(function () {
  'use strict';

  angular.module('tangoApp').factory('Study', Study);

  var LANGS = ['EN', 'JA'];

  Study.$inject = ['Prefs'];
  function Study(Prefs) {
    // lần đầu: lấy ngôn ngữ của từ / mẫu câu vừa thêm gần nhất, chưa có thì tiếng Anh
    var lang = Prefs.get('studyLang', null) || Prefs.get('lastLang', 'EN');
    if (LANGS.indexOf(lang) < 0) lang = 'EN';

    return {
      langs: LANGS,
      /** 'EN' hoặc 'JA' */
      lang: function () { return lang; },
      /** Đổi ngôn ngữ; trả về true nếu thật sự có thay đổi. */
      set: function (next) {
        if (LANGS.indexOf(next) < 0 || next === lang) return false;
        lang = next;
        Prefs.set('studyLang', next);
        return true;
      }
    };
  }
})();
