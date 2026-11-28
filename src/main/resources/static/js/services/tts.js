/*
 * Phát âm bằng Web Speech API có sẵn trong trình duyệt (miễn phí, không cần server).
 * Chrome và Edge có sẵn giọng tiếng Anh + tiếng Nhật chất lượng tốt.
 */
(function () {
  'use strict';

  angular.module('tangoApp').factory('Tts', Tts);

  Tts.$inject = ['$window', '$rootScope', '$timeout', 'Prefs'];
  function Tts($window, $rootScope, $timeout, Prefs) {
    var synth = $window.speechSynthesis;
    var voices = [];
    var current = null;   // giữ tham chiếu để Chrome không thu hồi câu đang đọc (khi đó onend sẽ không chạy)

    function loadVoices() {
      voices = synth ? synth.getVoices() : [];
      $rootScope.$broadcast('tts:voices');
      $rootScope.$evalAsync();
    }
    if (synth) {
      loadVoices();
      if (synth.addEventListener) synth.addEventListener('voiceschanged', loadVoices);
      else synth.onvoiceschanged = loadVoices;
    }

    function voicesFor(lang) {
      var prefix = lang === 'JA' ? 'ja' : 'en';
      return voices.filter(function (v) {
        return (v.lang || '').toLowerCase().replace('_', '-').indexOf(prefix) === 0;
      });
    }

    /** Giọng tự nhiên (Natural / Google / Online) được ưu tiên. */
    function score(v, lang) {
      var s = 0;
      if (/natural|neural/i.test(v.name)) s += 4;
      if (/google/i.test(v.name)) s += 3;
      if (/online/i.test(v.name)) s += 2;
      if (lang === 'EN' && /en[-_]us/i.test(v.lang)) s += 1;
      return s;
    }

    function pick(lang) {
      var list = voicesFor(lang);
      if (!list.length) return null;
      var saved = Prefs.get('voice' + lang, '');
      for (var i = 0; i < list.length; i++) {
        if (saved && list[i].voiceURI === saved) return list[i];
      }
      return list.slice().sort(function (a, b) { return score(b, lang) - score(a, lang); })[0];
    }

    /**
     * Đọc to một đoạn văn bản.
     * @param lang  'EN' | 'JA'
     * @param rate  tốc độ (bỏ trống = theo Cài đặt)
     * @param onEnd gọi khi đọc xong (hoặc bị dừng)
     */
    function speak(text, lang, rate, onEnd) {
      if (!synth || !text) {
        if (onEnd) $timeout(onEnd);
        return;
      }
      var u = new SpeechSynthesisUtterance(text);
      u.lang = lang === 'JA' ? 'ja-JP' : 'en-US';
      var v = pick(lang);
      if (v) u.voice = v;
      u.rate = rate || Prefs.get('rate', 0.9);
      if (onEnd) {
        var done = false;
        var finish = function () {
          if (done) return;
          done = true;
          $rootScope.$evalAsync(onEnd);
        };
        u.onend = finish;
        u.onerror = finish;
      }
      current = u;
      var busy = synth.speaking || synth.pending;
      synth.cancel();
      // Chrome đôi khi bỏ qua lệnh đọc ngay sau cancel(), nên chờ một chút
      if (busy) setTimeout(function () { synth.speak(u); }, 60);
      else synth.speak(u);
    }

    function stop() {
      if (synth) synth.cancel();
      current = null;
    }

    return {
      supported: !!synth,
      speak: speak,
      stop: stop,
      voicesFor: voicesFor,
      pick: pick
    };
  }
})();
