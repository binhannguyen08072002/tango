/*
 * Tiện ích tiếng Nhật: bảng Kana, đổi kana → romaji, chấm câu trả lời.
 * Ví dụ: kanaToRomaji('とうきょう') = 'toukyou', check('taberu', {term:'食べる', reading:'たべる'}) = true
 */
(function () {
  'use strict';

  angular.module('tangoApp').factory('Ja', Ja);

  // Mỗi ô: [hiragana, romaji Hepburn, các cách gõ khác...]; null = ô trống
  var BASIC = [
    { id: 'a', name: 'あ', cells: [['あ', 'a'], ['い', 'i'], ['う', 'u'], ['え', 'e'], ['お', 'o']] },
    { id: 'k', name: 'か', cells: [['か', 'ka'], ['き', 'ki'], ['く', 'ku'], ['け', 'ke'], ['こ', 'ko']] },
    { id: 's', name: 'さ', cells: [['さ', 'sa'], ['し', 'shi', 'si'], ['す', 'su'], ['せ', 'se'], ['そ', 'so']] },
    { id: 't', name: 'た', cells: [['た', 'ta'], ['ち', 'chi', 'ti'], ['つ', 'tsu', 'tu'], ['て', 'te'], ['と', 'to']] },
    { id: 'n', name: 'な', cells: [['な', 'na'], ['に', 'ni'], ['ぬ', 'nu'], ['ね', 'ne'], ['の', 'no']] },
    { id: 'h', name: 'は', cells: [['は', 'ha'], ['ひ', 'hi'], ['ふ', 'fu', 'hu'], ['へ', 'he'], ['ほ', 'ho']] },
    { id: 'm', name: 'ま', cells: [['ま', 'ma'], ['み', 'mi'], ['む', 'mu'], ['め', 'me'], ['も', 'mo']] },
    { id: 'y', name: 'や', cells: [['や', 'ya'], null, ['ゆ', 'yu'], null, ['よ', 'yo']] },
    { id: 'r', name: 'ら', cells: [['ら', 'ra'], ['り', 'ri'], ['る', 'ru'], ['れ', 're'], ['ろ', 'ro']] },
    { id: 'w', name: 'わ', cells: [['わ', 'wa'], null, null, null, ['を', 'wo', 'o']] },
    { id: 'nn', name: 'ん', cells: [['ん', 'n', 'nn'], null, null, null, null] }
  ];
  var DAKUTEN = [
    { id: 'g', name: 'が', cells: [['が', 'ga'], ['ぎ', 'gi'], ['ぐ', 'gu'], ['げ', 'ge'], ['ご', 'go']] },
    { id: 'z', name: 'ざ', cells: [['ざ', 'za'], ['じ', 'ji', 'zi'], ['ず', 'zu'], ['ぜ', 'ze'], ['ぞ', 'zo']] },
    { id: 'd', name: 'だ', cells: [['だ', 'da'], ['ぢ', 'ji', 'di'], ['づ', 'zu', 'du'], ['で', 'de'], ['ど', 'do']] },
    { id: 'b', name: 'ば', cells: [['ば', 'ba'], ['び', 'bi'], ['ぶ', 'bu'], ['べ', 'be'], ['ぼ', 'bo']] },
    { id: 'p', name: 'ぱ', cells: [['ぱ', 'pa'], ['ぴ', 'pi'], ['ぷ', 'pu'], ['ぺ', 'pe'], ['ぽ', 'po']] }
  ];
  var YOON = [
    { id: 'ky', name: 'きゃ', cells: [['きゃ', 'kya'], ['きゅ', 'kyu'], ['きょ', 'kyo']] },
    { id: 'sh', name: 'しゃ', cells: [['しゃ', 'sha', 'sya'], ['しゅ', 'shu', 'syu'], ['しょ', 'sho', 'syo']] },
    { id: 'ch', name: 'ちゃ', cells: [['ちゃ', 'cha', 'tya'], ['ちゅ', 'chu', 'tyu'], ['ちょ', 'cho', 'tyo']] },
    { id: 'ny', name: 'にゃ', cells: [['にゃ', 'nya'], ['にゅ', 'nyu'], ['にょ', 'nyo']] },
    { id: 'hy', name: 'ひゃ', cells: [['ひゃ', 'hya'], ['ひゅ', 'hyu'], ['ひょ', 'hyo']] },
    { id: 'my', name: 'みゃ', cells: [['みゃ', 'mya'], ['みゅ', 'myu'], ['みょ', 'myo']] },
    { id: 'ry', name: 'りゃ', cells: [['りゃ', 'rya'], ['りゅ', 'ryu'], ['りょ', 'ryo']] },
    { id: 'gy', name: 'ぎゃ', cells: [['ぎゃ', 'gya'], ['ぎゅ', 'gyu'], ['ぎょ', 'gyo']] },
    { id: 'j', name: 'じゃ', cells: [['じゃ', 'ja', 'zya'], ['じゅ', 'ju', 'zyu'], ['じょ', 'jo', 'zyo']] },
    { id: 'by', name: 'びゃ', cells: [['びゃ', 'bya'], ['びゅ', 'byu'], ['びょ', 'byo']] },
    { id: 'py', name: 'ぴゃ', cells: [['ぴゃ', 'pya'], ['ぴゅ', 'pyu'], ['ぴょ', 'pyo']] }
  ];

  var GROUPS = [
    { id: 'basic', title: 'Âm cơ bản', desc: '46 chữ nền tảng, nên học thuộc đầu tiên.', cols: 5, rows: BASIC },
    { id: 'dakuten', title: 'Âm đục', desc: 'Thêm dấu ゛ (dakuten) hoặc ゜ (handakuten) vào chữ cơ bản.', cols: 5, rows: DAKUTEN },
    { id: 'yoon', title: 'Âm ghép', desc: 'Chữ cột i (き, し, ち...) ghép với ゃ ゅ ょ viết nhỏ.', cols: 3, rows: YOON }
  ];
  GROUPS.forEach(function (g) {
    g.cells = [];
    g.rows.forEach(function (r) {
      r.group = g.id;
      g.cells = g.cells.concat(r.cells);
    });
  });

  // Bảng tra kana → romaji (gồm cả kana nhỏ và âm mở rộng của katakana: ファ, ティ, ...)
  var ROMAJI = {};
  GROUPS.forEach(function (g) {
    g.cells.forEach(function (c) { if (c) ROMAJI[c[0]] = c[1]; });
  });
  angular.extend(ROMAJI, {
    'ぁ': 'a', 'ぃ': 'i', 'ぅ': 'u', 'ぇ': 'e', 'ぉ': 'o', 'ゃ': 'ya', 'ゅ': 'yu', 'ょ': 'yo', 'ゎ': 'wa',
    'ゐ': 'wi', 'ゑ': 'we', 'ゔ': 'vu',
    'ふぁ': 'fa', 'ふぃ': 'fi', 'ふぇ': 'fe', 'ふぉ': 'fo', 'てぃ': 'ti', 'でぃ': 'di', 'とぅ': 'tu', 'どぅ': 'du',
    'うぃ': 'wi', 'うぇ': 'we', 'うぉ': 'wo', 'ゔぁ': 'va', 'ゔぃ': 'vi', 'ゔぇ': 've', 'ゔぉ': 'vo',
    'しぇ': 'she', 'じぇ': 'je', 'ちぇ': 'che', 'つぁ': 'tsa', 'いぇ': 'ye'
  });

  function Ja() {
    return {
      groups: GROUPS,
      toHiragana: toHiragana,
      toKatakana: toKatakana,
      isKana: isKana,
      kanaToRomaji: kanaToRomaji,
      romajiOf: romajiOf,
      romajiOfKana: function (k) { return ROMAJI[k] || ''; },
      speakText: speakText,
      check: check,
      checkKana: checkKana
    };
  }

  function toHiragana(s) {
    return (s || '').replace(/[ァ-ヶ]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0x60);
    });
  }

  function toKatakana(s) {
    return (s || '').replace(/[ぁ-ゖ]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) + 0x60);
    });
  }

  /** Chuỗi chỉ gồm hiragana / katakana (và dấu ー). */
  function isKana(s) {
    return !!s && /^[぀-ヿ\s]+$/.test(s);
  }

  function lookup(s, i) {
    var two = s.substr(i, 2);
    if (two.length === 2 && ROMAJI[two]) return { r: ROMAJI[two], len: 2 };
    return ROMAJI[s.charAt(i)] ? { r: ROMAJI[s.charAt(i)], len: 1 } : null;
  }

  /** "がっこう" → "gakkou", "コーヒー" → "koohii", "きんえん" → "kin'en" */
  function kanaToRomaji(text) {
    var s = toHiragana(text);
    var out = '';
    var i = 0;
    while (i < s.length) {
      var ch = s.charAt(i);
      var next;
      if (ch === 'っ') {                       // âm ngắt: gấp đôi phụ âm sau
        next = lookup(s, i + 1);
        if (next) out += next.r.indexOf('ch') === 0 ? 't' : next.r.charAt(0);
        i++;
      } else if (ch === 'ー') {                // trường âm: lặp lại nguyên âm trước
        var m = out.match(/[aeiou]$/);
        if (m) out += m[0];
        i++;
      } else if (ch === 'ん') {
        next = lookup(s, i + 1);
        out += next && /^[aiueoy]/.test(next.r) ? "n'" : 'n';
        i++;
      } else {
        var t = lookup(s, i);
        if (t) { out += t.r; i += t.len; } else { out += ch; i++; }
      }
    }
    return out;
  }

  /** Romaji của một từ tiếng Nhật (chỉ khi có cách đọc bằng kana). */
  function romajiOf(word) {
    if (!word || word.language !== 'JA') return '';
    var kana = isKana(word.reading) ? word.reading : (isKana(word.term) ? word.term : null);
    return kana ? kanaToRomaji(kana) : '';
  }

  /** Văn bản đưa cho giọng đọc: tiếng Nhật ưu tiên cách đọc (kana) để đọc đúng âm. */
  function speakText(word) {
    if (!word) return '';
    return word.language === 'JA' ? (word.reading || word.term) : word.term;
  }

  // ---------------------------------------------------------- Chấm điểm

  /** Quy các cách gõ romaji khác nhau về một dạng: shi = si, tsu = tu, ja = zya, nn = n, ... */
  function canonBasic(s) {
    return (s || '').toLowerCase()
      .replace(/[^a-z]/g, '')
      .replace(/cch/g, 'tch')
      .replace(/tchi/g, 'tti').replace(/tch/g, 'tty')
      .replace(/shi/g, 'si').replace(/sh/g, 'sy')
      .replace(/chi/g, 'ti').replace(/ch/g, 'ty')
      .replace(/tsu/g, 'tu').replace(/fu/g, 'hu')
      .replace(/ji/g, 'zi').replace(/j/g, 'zy')
      .replace(/di/g, 'zi').replace(/du/g, 'zu').replace(/dy/g, 'zy')
      .replace(/wo/g, 'o')
      .replace(/m(?=[bmp])/g, 'n')
      .replace(/nn/g, 'n');
  }

  /** Dễ tính hơn cho cả một từ: bỏ qua trường âm (toukyou = tokyo = tōkyō), trợ từ は đọc là "wa". */
  function canonLoose(s) {
    var plain = (s || '').toLowerCase()
      .replace(/[āâ]/g, 'a').replace(/[īî]/g, 'i').replace(/[ūû]/g, 'u')
      .replace(/[ēê]/g, 'e').replace(/[ōô]/g, 'o');
    return canonBasic(plain)
      .replace(/([aiueo])\1+/g, '$1')
      .replace(/ou/g, 'o').replace(/ei/g, 'e')
      .replace(/ha$/, 'wa');
  }

  /** Chuẩn hoá để so sánh: chữ thường, katakana → hiragana, bỏ dấu câu cuối. */
  function normalize(s) {
    var t = (s || '').normalize ? (s || '').normalize('NFKC') : (s || '');
    return toHiragana(t.toLowerCase())
      .replace(/[\s　]+/g, ' ')
      .trim()
      .replace(/[.!?。！？、,，~〜]+$/, '')
      .trim();
  }

  /**
   * Câu trả lời gõ tay có đúng không?
   * Tiếng Nhật chấp nhận kanji, hiragana, katakana hoặc romaji (taberu, tabéru không được).
   */
  function check(input, word) {
    var answer = normalize(input);
    if (!answer || !word) return false;

    var candidates = [];
    [word.term, word.reading].forEach(function (c) {
      if (!c) return;
      candidates.push(c);
      c.split(/[\/;；,，、]/).forEach(function (part) { candidates.push(part); });
    });
    for (var i = 0; i < candidates.length; i++) {
      if (normalize(candidates[i]) === answer) return true;
    }

    var looksLikeRomaji = /[a-z]/.test(answer) && !/[぀-ヿ㐀-鿿]/.test(answer);
    if (word.language === 'JA' && looksLikeRomaji) {
      var kana = isKana(word.reading) ? word.reading : (isKana(word.term) ? word.term : null);
      if (kana) return canonLoose(answer) === canonLoose(kanaToRomaji(kana));
    }
    return false;
  }

  /** Chấm bài luyện Kana: cell = ['し', 'shi', 'si'] */
  function checkKana(input, cell) {
    var a = canonBasic(input);
    if (!a) return false;
    for (var i = 1; i < cell.length; i++) {
      if (canonBasic(cell[i]) === a) return true;
    }
    return false;
  }
})();
