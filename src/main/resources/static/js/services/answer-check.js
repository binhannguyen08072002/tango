/*
 * Chấm câu trả lời gõ tay ở trang Ôn tập (máy chấm, không cần tự chấm).
 *  - term(input, word):       nhớ ra từ. Tiếng Nhật: chữ Hán, hiragana, katakana hoặc romaji; tiếng Anh: không phân biệt hoa thường
 *  - meaning(input, text):    nhớ ra nghĩa tiếng Việt. Chỉ cần đúng một nghĩa; gõ không dấu vẫn tính đúng
 *  - cloze(input, key, lang): điền phần ngữ pháp còn thiếu trong câu (key dạng 起{お}きます, có furigana)
 * Kết quả: { level: 'ok' | 'near' | 'wrong', note: 'lời nhắc' }
 *   ok = đúng · near = gần đúng (sai chính tả nhẹ, thiếu ý, sai bảng chữ) · wrong = sai
 */
(function () {
  'use strict';

  angular.module('tangoApp').factory('AnswerCheck', AnswerCheck);

  var NEGATIONS = ['khong', 'chang', 'chua', 'dung', 'cha'];   // thêm các chữ này là đổi hẳn nghĩa

  AnswerCheck.$inject = ['Ja', 'Txt'];
  function AnswerCheck(Ja, Txt) {
    return {
      term: term,
      meaning: meaning,
      cloze: cloze,
      senses: senses,
      rubyReading: rubyReading
    };

    // ------------------------------------------------------------ Từ: Việt → Nhật / Anh
    function term(input, word) {
      if (!clean(input) || !word) return result('wrong');
      return word.language === 'JA' ? jaTerm(input, word) : enTerm(input, word.term);
    }

    function jaTerm(input, word) {
      if (Ja.check(input, word)) {
        // gõ bằng hiragana một từ viết bằng katakana: đúng âm nhưng sai bảng chữ
        var wantKatakana = /[ァ-ヺ]/.test(word.term) && !/[ぁ-ゖ一-鿿]/.test(word.term);
        if (wantKatakana && /[ぁ-ゖ]/.test(input) && !/[ァ-ヺ]/.test(input)) {
          return result('near', 'Từ này viết bằng katakana: ' + word.term);
        }
        return result('ok');
      }
      // sai đúng một chữ kana ở từ dài (thiếu っ, ー, ゃ…): gần đúng
      var answer = Ja.toHiragana(jaNorm(input));
      var readings = jaForms(word).map(jaNorm).filter(Ja.isKana).map(Ja.toHiragana);
      var oneOff = Ja.isKana(answer) && readings.some(function (r) { return r.length >= 4 && lev(r, answer) === 1; });
      return oneOff ? result('near', 'Sai một chữ kana') : result('wrong');
    }

    function jaForms(word) {
      var out = [];
      [word.term, word.reading].forEach(function (c) {
        if (!c) return;
        out.push(c);
        c.split(/[\/;；,，、]/).forEach(function (p) { if (p.trim()) out.push(p.trim()); });
      });
      return out;
    }

    function enTerm(input, text) {
      var answer = enWord(input);
      var alts = String(text || '').split(/[\/;,]/).map(enWord).filter(Boolean);
      if (alts.indexOf(answer) >= 0) return result('ok');
      var typo = alts.some(function (t) { return lev(t, answer) <= typoAllowance(t.length); });
      return typo ? result('near', 'Sai chính tả nhẹ, viết đúng là: ' + text) : result('wrong');
    }

    /** "To Achieve!" → "achieve": bỏ to / a / an / the ở đầu, dấu câu, khoảng trắng thừa. */
    function enWord(s) {
      return enText(String(s || '').replace(/\([^)]*\)/g, ' ')).replace(/^(to|a|an|the) /, '');
    }

    function enText(s) {
      return clean(s).toLowerCase()
        .replace(/[’‘`´]/g, "'")
        .replace(/[^a-z0-9'\s-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    // ------------------------------------------------------------ Nghĩa tiếng Việt
    function meaning(input, text) {
      var answer = viNorm(input);
      if (!answer) return result('wrong');
      var answerPlain = plain(answer);
      var alts = senses(text);
      var i;
      for (i = 0; i < alts.length; i++) {
        if (viNorm(alts[i]) === answer) return result('ok');
      }
      for (i = 0; i < alts.length; i++) {
        if (plain(viNorm(alts[i])) === answerPlain) return result('ok', 'Viết đủ dấu: ' + alts[i]);
      }
      for (i = 0; i < alts.length; i++) {
        var target = plain(viNorm(alts[i]));
        if (target && lev(answerPlain, target) <= typoAllowance(target.length)) {
          return result('near', 'Đúng nghĩa nhưng sai chính tả: ' + alts[i]);
        }
      }
      var words = answerPlain.split(' ');
      for (i = 0; i < alts.length; i++) {
        var sense = plain(viNorm(alts[i])).split(' ');
        var at = runAt(words, sense);
        if (at >= 0) {
          var extra = words.slice(0, at).concat(words.slice(at + sense.length));
          var flips = extra.some(function (w) { return NEGATIONS.indexOf(w) >= 0; });
          if (!flips && extra.length <= 2) return result('ok');          // có đủ một nghĩa, thêm vài chữ
        }
        if (runAt(sense, words) >= 0 && words.length * 2 >= sense.length) {
          return result('near', 'Chưa đủ ý: ' + alts[i]);
        }
      }
      return result('wrong');
    }

    /**
     * Các nghĩa của một từ: tách theo dấu phẩy, chấm phẩy, "hoặc"; bỏ ghi chú trong ngoặc;
     * "nhờ anh/chị" → "nhờ anh", "nhờ chị". Cả câu nghĩa đầy đủ cũng được tính.
     */
    function senses(text) {
      var out = [];
      var add = function (s) { if (s && out.indexOf(s) < 0) out.push(s); };
      String(text || '').split(/[;,；，]|\s+hoặc\s+/).forEach(function (part) {
        var p = dropNotes(part);
        if (p) expandSlash(p).forEach(add);
      });
      add(dropNotes(text));
      return out;
    }

    function dropNotes(s) {
      return String(s || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function expandSlash(p) {
      if (p.indexOf('/') < 0) return [p];
      var variants = [''];
      p.split(' ').forEach(function (w) {
        var opts = w.split('/').filter(Boolean);
        if (!opts.length) return;
        var next = [];
        variants.forEach(function (v) {
          opts.forEach(function (o) { next.push(v ? v + ' ' + o : o); });
        });
        variants = next.slice(0, 16);
      });
      return variants;
    }

    // ------------------------------------------------------------ Điền ngữ pháp
    function cloze(input, key, lang) {
      if (!clean(input)) return result('wrong');
      if (lang !== 'JA') return enText(input) === enText(Txt.stripRuby(key)) ? result('ok') : result('wrong');
      var written = Txt.stripRuby(key).replace(/[\s　]+/g, '');
      var reading = rubyReading(key).replace(/[\s　]+/g, '');
      var forms = [{ term: written, reading: reading, language: 'JA' }];
      // trợ từ へ đọc là "e" (gõ romaji "e" cũng đúng)
      if (/へ$/.test(reading)) forms.push({ term: written, reading: reading.replace(/へ$/, 'え'), language: 'JA' });
      var answer = jaNorm(input);
      var ok = forms.some(function (f) {
        return Ja.check(input, f) || Ja.toHiragana(answer) === Ja.toHiragana(jaNorm(f.reading));
      });
      return ok ? result('ok') : result('wrong');
    }

    /** 起{お}きます → おきます: phần chữ Hán có furigana đổi thành cách đọc. */
    function rubyReading(text) {
      return Txt.rubyParts(text).map(function (p) { return p.rt !== undefined ? p.rt : p.text; }).join('');
    }

    // ------------------------------------------------------------ Tiện ích
    function result(level, note) {
      return { level: level, note: note || '' };
    }

    function clean(s) {
      return String(s || '').normalize('NFKC').trim();
    }

    function jaNorm(s) {
      return clean(s).toLowerCase().replace(/[\s　]+/g, '').replace(/[.!?。！？、,，~〜]+$/, '');
    }

    function viNorm(s) {
      return String(s || '').normalize('NFC').toLowerCase()
        .replace(/\([^)]*\)/g, ' ')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    /** Bỏ dấu tiếng Việt: "trường học" → "truong hoc". */
    function plain(s) {
      return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
    }

    function typoAllowance(len) {
      return len < 5 ? 0 : (len < 10 ? 1 : 2);
    }

    /** Vị trí dãy small nằm liền nhau trong big (-1 nếu không có). */
    function runAt(big, small) {
      if (!small.length || small.length > big.length) return -1;
      outer: for (var i = 0; i + small.length <= big.length; i++) {
        for (var j = 0; j < small.length; j++) {
          if (big[i + j] !== small[j]) continue outer;
        }
        return i;
      }
      return -1;
    }

    /** Khoảng cách Levenshtein (số lần thêm / xoá / thay một ký tự). */
    function lev(a, b) {
      a = Array.from(a);
      b = Array.from(b);
      if (!a.length) return b.length;
      if (!b.length) return a.length;
      var prev = [];
      var cur = [];
      var i;
      var j;
      for (j = 0; j <= b.length; j++) prev[j] = j;
      for (i = 1; i <= a.length; i++) {
        cur = [i];
        for (j = 1; j <= b.length; j++) {
          cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        prev = cur;
      }
      return prev[b.length];
    }
  }
})();
