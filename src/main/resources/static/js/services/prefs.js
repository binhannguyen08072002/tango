/* Lưu các lựa chọn nhỏ của người dùng (giao diện, giọng đọc, bộ lọc...) trong localStorage của trình duyệt. */
(function () {
  'use strict';

  angular.module('tangoApp').factory('Prefs', Prefs);

  function Prefs() {
    var PREFIX = 'tango.';
    return {
      get: function (key, fallback) {
        try {
          var raw = window.localStorage.getItem(PREFIX + key);
          return raw === null ? fallback : JSON.parse(raw);
        } catch (e) {
          return fallback;
        }
      },
      set: function (key, value) {
        try {
          window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
        } catch (e) { /* chế độ ẩn danh hoặc bị chặn: bỏ qua */ }
      }
    };
  }
})();
