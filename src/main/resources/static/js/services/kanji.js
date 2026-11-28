/*
 * Dữ liệu chữ Hán dùng chung:
 *  - thứ tự nét (giữ trong bộ nhớ, mỗi chữ chỉ tải một lần)
 *  - tra âm Hán Việt cho từ tiếng Nhật: 学校 → HỌC HIỆU
 *  - đọc phần "từ ví dụ" của chữ Hán (mỗi dòng: từ | cách đọc | nghĩa)
 */
(function () {
  'use strict';

  angular.module('tangoApp').factory('KanjiData', KanjiData);

  var KANJI_RE = /[㐀-䶿一-鿿豈-﫿々]/;

  KanjiData.$inject = ['$q', 'Api'];
  function KanjiData($q, Api) {
    var strokeCache = {};   // chữ → promise dữ liệu nét
    var known = {};         // chữ → thông tin chữ Hán (null = chưa có trong sổ)

    function isKanji(ch) {
      return KANJI_RE.test(ch);
    }

    function strokes(ch) {
      if (!strokeCache[ch]) {
        strokeCache[ch] = Api.kanjiStrokes(ch).catch(function (err) {
          delete strokeCache[ch];
          return $q.reject(err);
        });
      }
      return strokeCache[ch];
    }

    /** Tra các chữ Hán trong một đoạn chữ. Trả về map chữ → thông tin (chỉ những chữ có trong sổ). */
    function lookup(text) {
      var chars = Array.from(text || '').filter(isKanji);
      var missing = chars.filter(function (c, i) { return chars.indexOf(c) === i && !(c in known); });
      var ready = missing.length
        ? Api.kanjiLookup(missing.join('')).then(function (list) {
          missing.forEach(function (c) { known[c] = null; });
          list.forEach(function (k) { known[k.character] = k; });
        })
        : $q.resolve();
      return ready.then(function () {
        var map = {};
        chars.forEach(function (c) { if (known[c]) map[c] = known[c]; });
        return map;
      });
    }

    /**
     * "学校" + map → "HỌC HIỆU". Chỉ trả về khi mọi chữ Hán trong từ đều có trong sổ
     * (thiếu một chữ thì trả về '' để không hiện âm Hán Việt nửa vời). 々 lặp lại âm của chữ trước.
     */
    function hanViet(text, map) {
      var out = [];
      var chars = Array.from(text || '').filter(isKanji);
      for (var i = 0; i < chars.length; i++) {
        var c = chars[i];
        if (c === '々' && out.length) { out.push(out[out.length - 1]); continue; }
        var k = map && map[c];
        if (!k || !k.hanViet) return '';
        out.push(k.hanViet.split(/[,;、]/)[0].trim());
      }
      return out.join(' ');
    }

    /** "まな(ぶ)、-まな.ぶ" → "まなぶ、まなぶ": bỏ ký hiệu để giọng đọc đọc trơn. */
    function speakable(s) {
      return String(s || '').replace(/[()（）.\-]/g, '').trim();
    }

    /** Câu cho giọng đọc khi học một chữ: từ ví dụ đầu tiên, nếu không có thì đọc âm Kun / On. */
    function speech(k) {
      var ex = parseExamples(k && k.examples)[0];
      if (ex) return ex.reading || ex.word;
      return speakable([k && k.kunyomi, k && k.onyomi].filter(Boolean).join('、')) || (k && k.character) || '';
    }

    /** "学校 | がっこう | trường học" → { word, reading, meaning } */
    function parseExamples(text) {
      return String(text || '').split(/\r?\n/)
        .map(function (l) { return l.trim(); })
        .filter(Boolean)
        .map(function (l) {
          var p = l.split('|').map(function (s) { return s.trim(); });
          return { word: p[0], reading: p[1] || '', meaning: p.slice(2).join(' | ') };
        });
    }

    return {
      isKanji: isKanji,
      strokes: strokes,
      lookup: lookup,
      hanViet: hanViet,
      parseExamples: parseExamples,
      speakable: speakable,
      speech: speech,
      /** Tách từ thành từng chữ, đánh dấu chữ đang học: 学校 + 学 → [{t:'学', on:true}, {t:'校'}] */
      mark: function (word, ch) {
        return Array.from(word || '').map(function (t) { return { t: t, on: t === ch }; });
      },
      /** Gọi sau khi thêm / sửa / xoá chữ Hán để tra lại từ đầu. */
      forget: function () { known = {}; }
    };
  }
})();
