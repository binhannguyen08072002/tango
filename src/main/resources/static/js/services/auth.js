/*
 * Đăng nhập của chủ app.
 *  - Chạy trên máy: server tắt đăng nhập (authEnabled=false), giao diện coi người dùng là chủ app, không hiện gì thêm.
 *  - Production: khách xem được mọi trang; muốn thêm, sửa, xoá, lưu kết quả ôn thì chủ app đăng nhập.
 *
 * Bảo mật nằm ở server (Spring Security). Ở đây chỉ để hiện đúng nút và lời nhắc: ẩn nút trên giao diện không bảo vệ được gì,
 * người dùng vẫn gọi thẳng API được, nên server mới là nơi chặn.
 *
 * CSRF: server đặt cookie XSRF-TOKEN, $http của AngularJS tự đọc cookie đó và gửi lại trong header X-XSRF-TOKEN
 * với mọi request POST/PUT/DELETE. Không cần viết thêm code.
 */
(function () {
  'use strict';

  angular.module('tangoApp')
    .factory('Auth', Auth)
    .factory('authInterceptor', authInterceptor)
    .config(['$httpProvider', function ($httpProvider) {
      $httpProvider.interceptors.push('authInterceptor');
    }]);

  Auth.$inject = ['$http', '$httpParamSerializer'];
  function Auth($http, $httpParamSerializer) {
    // Trước khi hỏi server xong: coi như không có đăng nhập (giống chạy trên máy), tránh nháy lời nhắc
    var state = { enabled: false, authenticated: true, username: null };

    function apply(me) {
      state.enabled = me.authEnabled;
      state.authenticated = me.authenticated;
      state.username = me.username;
      return state;
    }

    /** Hỏi server mình là ai. Đồng thời nhận cookie XSRF-TOKEN mới (đăng nhập, đăng xuất xong token đổi). */
    function load() {
      return $http.get('api/auth/me').then(function (res) { return apply(res.data); });
    }

    return {
      state: state,
      load: load,

      /** Được thêm, sửa, xoá, lưu kết quả không */
      canEdit: function () { return !state.enabled || state.authenticated; },

      /** Spring Security nhận username/password dạng form (như thẻ <form> HTML), không phải JSON */
      login: function (username, password) {
        return $http.post('api/auth/login', $httpParamSerializer({ username: username, password: password }), {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        }).then(load);
      },

      logout: function () {
        return $http.post('api/auth/logout').then(load, load);
      },

      /** Server trả 401 dù giao diện nghĩ đang đăng nhập: phiên đã hết (vd. đổi mật khẩu) */
      expired: function () {
        if (state.enabled) state.authenticated = false;
      }
    };
  }

  authInterceptor.$inject = ['$q', '$injector'];
  function authInterceptor($q, $injector) {
    return {
      responseError: function (res) {
        if (res.status === 401 && !/api\/auth\/login$/.test(res.config.url)) {
          $injector.get('Auth').expired();     // lấy qua $injector: Auth dùng $http, tiêm thẳng sẽ bị vòng lặp phụ thuộc
        }
        return $q.reject(res);   // controller vẫn tự hiện thông báo lỗi như trước
      }
    };
  }
})();
