/*
 * Xử lý chữ: furigana, ví dụ ngữ pháp, tách câu, đếm từ, so sánh câu trả lời.
 * Quy tắc giống TextUtils.java ở phía server.
 *
 *  - Furigana:      私{わたし}は → <ruby>私<rt>わたし</rt></ruby>は
 *  - Ví dụ ngữ pháp: "I [have lived/live] here. | Tôi đã sống ở đây."
 *                     [ ] = phần ngữ pháp (đáp án đúng/phương án sai); tiếng Nhật cách cụm bằng dấu cách
 */
(function () {
  'use strict';

  angular.module('tangoApp').factory('Txt', Txt);

  var KANJI = /[㐀-䶿一-鿿豈-﫿々〆ヶ]/;
  var CLOSERS = '"\'”’)」』）';
  var OPENERS = '"“\'‘(「『（';
  var JA_SKIP = /[\s　、。，．,.!?！？「」『』（）()・…〜~"'“”‘’:：;；]/;

  Txt.$inject = ['Ja'];
  function Txt(Ja) {
    return {
      rubyParts: rubyParts,
      stripRuby: stripRuby,
      parseExample: parseExample,
      parseExamples: parseExamples,
      splitSentences: splitSentences,
      countWords: countWords,
      diff: diff
    };

    /** "私{わたし}は" → [{base: '私', rt: 'わたし'}, {text: 'は'}] */
    function rubyParts(text) {
      var s = String(text || '');
      var out = [];
      var re = /\{([^{}]*)\}/g;
      var last = 0;
      var m;
      while ((m = re.exec(s)) !== null) {
        var b = m.index;
        while (b > last && KANJI.test(s.charAt(b - 1))) b--;
        if (b === m.index) continue;                 // không có chữ Hán ngay trước {…}: để nguyên
        if (b > last) out.push({ text: s.slice(last, b) });
        out.push({ base: s.slice(b, m.index), rt: m[1] });
        last = re.lastIndex;
      }
      if (last < s.length) out.push({ text: s.slice(last) });
      return out;
    }

    function stripRuby(text) {
      return String(text || '').replace(/\{[^{}]*\}/g, '');
    }

    /** Phân tích một dòng ví dụ ngữ pháp. */
    function parseExample(line, lang) {
      var depth = 0;
      var cut = -1;
      for (var i = 0; i < line.length; i++) {
        var c = line.charAt(i);
        if (c === '[') depth++;
        else if (c === ']') depth = Math.max(0, depth - 1);
        else if (c === '|' && depth === 0) { cut = i; break; }
      }
      var raw = (cut < 0 ? line : line.slice(0, cut)).trim();
      var translation = cut < 0 ? '' : line.slice(cut + 1).trim();
      var ja = lang === 'JA';
      var squash = function (s) { return ja ? s.replace(/[\s　]+/g, '') : s.replace(/\s+/g, ' '); };

      var m = raw.match(/\[([^\]]*)\]/);
      var before = raw;
      var after = '';
      var alts = [];
      if (m) {
        before = raw.slice(0, m.index);
        after = raw.slice(m.index + m[0].length);
        alts = m[1].split('/').map(function (a) { return a.trim(); }).filter(Boolean);
      }
      var key = alts[0] || '';
      var resolved = before + key + after;

      // Các cụm để làm bài sắp xếp câu; dấu câu cuối câu được giữ cố định
      var chunks = resolved.trim().split(/[\s　]+/).filter(Boolean);
      var tail = '';
      if (chunks.length) {
        var lastChunk = chunks[chunks.length - 1];
        var pm = lastChunk.match(/[.!?。！？]+$/);
        if (pm && lastChunk.length > pm[0].length) {
          tail = pm[0];
          chunks[chunks.length - 1] = lastChunk.slice(0, -pm[0].length);
        }
      }
      return {
        translation: translation,
        hasKey: !!key,
        before: squash(before),
        key: squash(key),
        after: squash(after),
        distractors: alts.slice(1).map(squash),
        display: squash(resolved),
        plain: squash(stripRuby(resolved)).trim(),
        chunks: chunks,
        tail: tail
      };
    }

    function parseExamples(text, lang) {
      return String(text || '').split(/\r?\n/)
        .map(function (l) { return l.trim(); })
        .filter(Boolean)
        .map(function (l) { return parseExample(l, lang); });
    }

    /** Tách một đoạn văn thành câu (giữ nguyên furigana). */
    function splitSentences(text) {
      var out = [];
      String(text || '').split(/\r?\n/).forEach(function (para) {
        var p = para.trim();
        var start = 0;
        for (var i = 0; i < p.length; i++) {
          var c = p.charAt(i);
          var end = -1;
          if (c === '。' || c === '！' || c === '？') {
            end = i + 1;
          } else if (c === '.' || c === '!' || c === '?') {
            var j = i + 1;
            while (j < p.length && CLOSERS.indexOf(p.charAt(j)) >= 0) j++;
            if (j >= p.length) {
              end = j;
            } else if (/\s/.test(p.charAt(j))) {
              var k = j;
              while (k < p.length && /\s/.test(p.charAt(k))) k++;
              var next = p.charAt(k);
              if (next && (isUpper(next) || /\d/.test(next) || OPENERS.indexOf(next) >= 0)) end = j;
            }
          }
          if (end > 0) {
            while (end < p.length && CLOSERS.indexOf(p.charAt(end)) >= 0) end++;
            var s = p.slice(start, end).trim();
            if (s) out.push(s);
            start = end;
            i = end - 1;
          }
        }
        var rest = p.slice(start).trim();
        if (rest) out.push(rest);
      });
      return out;
    }

    function isUpper(ch) {
      return ch !== ch.toLowerCase() && ch === ch.toUpperCase();
    }

    /** Số từ (tiếng Anh) hoặc số chữ (tiếng Nhật). */
    function countWords(text, lang) {
      var plain = stripRuby(text);
      if (lang === 'JA') return (plain.match(/[\p{L}\p{N}]/gu) || []).length;
      return plain.split(/\s+/).filter(function (w) { return /[\p{L}\p{N}]/u.test(w); }).length;
    }

    /** Tiếng Anh so theo từng từ, tiếng Nhật so theo từng chữ (katakana = hiragana, bỏ dấu câu). */
    function tokenize(text, lang) {
      var s = stripRuby(text);
      if (lang === 'JA') {
        return Array.from(s).map(function (ch) {
          return { text: ch, norm: Ja.toHiragana(ch.normalize('NFKC').toLowerCase()) };
        }).filter(function (t) { return t.norm && !JA_SKIP.test(t.norm); });
      }
      return s.split(/\s+/).filter(Boolean).map(function (w) {
        return { text: w, norm: w.normalize('NFKC').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]/gu, '') };
      }).filter(function (t) { return t.norm; });
    }

    /**
     * So sánh câu mẫu với câu của người học (thuật toán dãy con chung dài nhất).
     * ops: ok (đúng) · miss (thiếu / sai so với câu mẫu) · extra (thừa).
     * score 0–100 cân bằng giữa "đủ ý" và "không thừa".
     */
    function diff(expected, actual, lang) {
      var a = tokenize(expected, lang);
      var b = tokenize(actual, lang);
      var n = a.length;
      var m = b.length;
      var dp = [];
      for (var i = 0; i <= n; i++) dp.push(new Array(m + 1).fill(0));
      for (var x = n - 1; x >= 0; x--) {
        for (var y = m - 1; y >= 0; y--) {
          dp[x][y] = a[x].norm === b[y].norm ? dp[x + 1][y + 1] + 1 : Math.max(dp[x + 1][y], dp[x][y + 1]);
        }
      }
      var ops = [];
      var p = 0;
      var q = 0;
      while (p < n && q < m) {
        if (a[p].norm === b[q].norm) { ops.push({ type: 'ok', text: a[p].text }); p++; q++; }
        else if (dp[p + 1][q] >= dp[p][q + 1]) { ops.push({ type: 'miss', text: a[p].text }); p++; }
        else { ops.push({ type: 'extra', text: b[q].text }); q++; }
      }
      while (p < n) ops.push({ type: 'miss', text: a[p++].text });
      while (q < m) ops.push({ type: 'extra', text: b[q++].text });

      var matched = n && m ? dp[0][0] : 0;
      var recall = n ? matched / n : 0;
      var precision = m ? matched / m : 0;
      var score = recall + precision ? Math.round(200 * recall * precision / (recall + precision)) : 0;
      return { ops: ops, score: score, matched: matched, total: n, sep: lang === 'JA' ? '' : ' ' };
    }
  }
})();
