/*
 * Nhận dạng giọng nói bằng Web Speech API (Chrome, Edge). Dùng cho trang Luyện nói.
 * Chrome gửi âm thanh lên máy chủ nhận dạng của Google nên cần có mạng.
 */
(function () {
  'use strict';

  angular.module('tangoApp').factory('Stt', Stt);

  var MESSAGES = {
    'not-allowed': 'Trình duyệt chưa được phép dùng micro. Bấm vào biểu tượng ổ khoá trên thanh địa chỉ để cho phép.',
    'service-not-allowed': 'Trình duyệt chặn dịch vụ nhận dạng giọng nói. Hãy dùng Chrome hoặc Edge.',
    'audio-capture': 'Không tìm thấy micro. Kiểm tra lại micro hoặc tai nghe nhé.',
    'network': 'Nhận dạng giọng nói cần kết nối mạng. Kiểm tra Internet rồi thử lại.',
    'no-speech': 'Chưa nghe thấy gì. Bấm micro rồi nói to, rõ hơn một chút nhé.',
    'language-not-supported': 'Trình duyệt không hỗ trợ nhận dạng ngôn ngữ này.',
    'unsupported': 'Trình duyệt này không hỗ trợ nhận dạng giọng nói. Hãy dùng Chrome hoặc Edge trên máy tính.'
  };

  Stt.$inject = ['$q', '$rootScope'];
  function Stt($q, $rootScope) {
    var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    var active = null;

    /**
     * Bắt đầu nghe. Trả về { promise, stop }.
     * promise trả về danh sách câu nhận dạng được (phương án tốt nhất đứng đầu).
     */
    function listen(lang, onInterim) {
      if (!Recognition) return { promise: $q.reject('unsupported'), stop: angular.noop };
      abort();

      var deferred = $q.defer();
      var rec = new Recognition();
      var finals = [];
      var error = null;
      rec.lang = lang === 'JA' ? 'ja-JP' : 'en-US';
      rec.interimResults = true;
      rec.maxAlternatives = 3;
      rec.continuous = false;

      rec.onresult = function (e) {
        finals = [];
        var interim = '';
        for (var i = 0; i < e.results.length; i++) {
          var res = e.results[i];
          if (res.isFinal) {
            var alts = [];
            for (var k = 0; k < res.length; k++) alts.push(res[k].transcript);
            finals.push(alts);
          } else {
            interim += res[0].transcript;
          }
        }
        if (onInterim) {
          var shown = finals.map(function (a) { return a[0]; }).join(' ') + (interim ? ' ' + interim : '');
          $rootScope.$evalAsync(function () { onInterim(shown.trim()); });
        }
      };
      rec.onerror = function (e) { error = e.error; };
      rec.onend = function () {
        active = null;
        $rootScope.$evalAsync(function () {
          if (!finals.length) { deferred.reject(error || 'no-speech'); return; }
          var candidates = finals.length === 1 ? finals[0] : [finals.map(function (a) { return a[0]; }).join(' ')];
          deferred.resolve(candidates);
        });
      };

      try {
        rec.start();
        active = rec;
      } catch (e) {
        deferred.reject('unsupported');
      }
      return {
        promise: deferred.promise,
        stop: function () { try { rec.stop(); } catch (e) { /* đã dừng */ } }
      };
    }

    function abort() {
      if (active) {
        try { active.abort(); } catch (e) { /* đã dừng */ }
        active = null;
      }
    }

    return {
      supported: !!Recognition,
      listen: listen,
      abort: abort,
      message: function (code) { return MESSAGES[code] || 'Không nhận dạng được giọng nói (' + code + ').'; }
    };
  }
})();
