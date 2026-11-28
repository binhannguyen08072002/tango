/*
 * Trang Ôn tập (lặp lại ngắt quãng): máy chấm, không cần tự chấm.
 *  - Từ vựng: thấy nghĩa tiếng Việt → gõ từ (tiếng Nhật: chữ Hán, kana hoặc romaji), rồi thấy từ → gõ nghĩa tiếng Việt.
 *  - Kanji:   viết lại chữ Hán theo âm Hán Việt và nghĩa, rồi viết một từ ghép có chữ đó (VD 水 → 水泳 すいえい).
 *  - Ngữ pháp: 3 câu ví dụ của mẫu: gõ phần ngữ pháp còn thiếu, hoặc sắp xếp lại câu.
 * Thẻ mới: xem nội dung trước rồi mới kiểm tra. Xong một thẻ, máy tự đánh giá mức nhớ (Quên / Khó / Nhớ) để xếp lịch ôn.
 * Phím tắt: Enter kiểm tra / tiếp tục, P nghe phát âm.
 */
(function () {
  'use strict';

  angular.module('tangoApp').controller('ReviewController', ReviewController);

  var AUTO_CHECK_MS = 700;         // viết đủ nét rồi dừng bút chừng này thì máy tự chấm chữ Hán
  var GRAMMAR_STEPS = 3;           // số câu ví dụ kiểm tra cho mỗi mẫu ngữ pháp
  var RATING_NAMES = { 1: 'Quên', 2: 'Khó', 3: 'Nhớ' };

  ReviewController.$inject = ['$scope', '$document', '$rootScope', '$timeout', '$q', 'Api', 'Tts', 'Ja', 'Txt', 'KanjiData',
    'Prefs', 'Study', 'AnswerCheck', 'StrokeCheck', 'Auth'];
  function ReviewController($scope, $document, $rootScope, $timeout, $q, Api, Tts, Ja, Txt, KanjiData,
                            Prefs, Study, AnswerCheck, StrokeCheck, Auth) {
    var vm = this;

    vm.filter = Study.lang();                         // chỉ ôn thẻ của ngôn ngữ đang học
    vm.kind = Prefs.get('reviewKind', 'ALL');         // ALL | WORD | GRAMMAR | KANJI
    if (vm.filter === 'EN' && vm.kind === 'KANJI') vm.kind = 'ALL';
    vm.wordMode = Prefs.get('reviewWordMode', 'both'); // both | produce (Việt → từ) | recall (từ → Việt)
    vm.autoplay = Prefs.get('autoplay', true);
    vm.furigana = Prefs.get('furigana', true);
    vm.all = [];          // mọi thẻ cần học hôm nay
    vm.queue = [];        // hàng đợi theo bộ lọc đang chọn
    vm.done = 0;
    vm.loading = true;
    vm.pad = {};
    vm.ratingNames = RATING_NAMES;

    vm.romaji = Ja.romajiOf;
    vm.tagList = function (item) {
      return item && item.tags ? item.tags.split(',').map(function (t) { return t.trim(); }).filter(Boolean) : [];
    };
    vm.langWord = function () { return vm.filter === 'JA' ? 'Nhật' : 'Anh'; };

    /** Số thẻ (và số thẻ mới) theo ngôn ngữ và loại thẻ. */
    vm.count = function (lang, kind) {
      var total = 0;
      var fresh = 0;
      kind = kind || vm.kind;
      vm.all.forEach(function (c) {
        if (lang !== 'ALL' && c.language !== lang) return;
        if (kind !== 'ALL' && c.type !== kind) return;
        total++;
        if (c.newCard) fresh++;
      });
      return { total: total, fresh: fresh, due: total - fresh };
    };

    vm.setKind = function (k) {
      vm.kind = k;
      Prefs.set('reviewKind', k);
      blur();                 // để Enter điều khiển thẻ, không bấm lại nút vừa chọn
      buildQueue();
    };

    vm.savePrefs = function () {
      Prefs.set('reviewWordMode', vm.wordMode);
      Prefs.set('autoplay', vm.autoplay);
      Prefs.set('furigana', vm.furigana);
      blur();
      if (vm.current && vm.current.type === 'WORD' && vm.phase !== 'done' && !answeredAny()) show();   // đổi chiều ôn từ
    };

    function blur() {
      var el = document.activeElement;
      if (el && el !== document.body && el.blur) el.blur();
    }

    /** Ngôn ngữ còn lại có thẻ cần học không (để gợi ý chuyển sang khi học xong). */
    vm.other = function () {
      var code = vm.filter === 'EN' ? 'JA' : 'EN';
      var n = vm.count(code, 'ALL').total;
      return n ? { code: code, n: n } : null;
    };

    // ================================================================ Một thẻ: xem (thẻ mới) → các bước kiểm tra → kết quả

    function show() {
      cancelAuto();
      var card = vm.current = vm.queue[0] || null;
      vm.w = card ? card.word : null;
      vm.g = card ? card.grammar : null;
      vm.k = card ? card.kanji : null;
      vm.gEx = vm.g ? Txt.parseExamples(vm.g.examples, vm.g.language) : [];
      vm.kEx = vm.k ? KanjiData.parseExamples(vm.k.examples).map(function (e) {
        e.parts = KanjiData.mark(e.word, vm.k.character);
        return e;
      }) : [];
      vm.kPlay = 1;
      vm.steps = card ? buildSteps(card) : [];
      vm.si = 0;
      vm.step = vm.steps[0] || null;
      vm.phase = card && card.newCard ? 'learn' : 'quiz';
      vm.rating = null;
      if (vm.pad.clear) vm.pad.clear();

      // Từ tiếng Nhật: âm Hán Việt của từng chữ Hán trong từ (学校 → 学 HỌC, 校 HIỆU)
      vm.wKanji = [];
      if (vm.w && vm.w.language === 'JA') {
        KanjiData.lookup(vm.w.term).then(function (map) {
          if (vm.current === card) vm.wKanji = Object.keys(map).map(function (c) { return map[c]; });
        }, angular.noop);
      }
      if (vm.k) prepareStrokes(card);
      if (card && vm.phase === 'quiz') enterStep();
      else if (card && vm.autoplay) say();
    }

    /** Thẻ mới: xem xong thì bắt đầu kiểm tra. */
    vm.startQuiz = function () {
      if (vm.phase !== 'learn') return;
      vm.phase = 'quiz';
      enterStep();
    };

    function buildSteps(card) {
      if (card.word) {
        var steps = [];
        if (vm.wordMode !== 'recall') steps.push(step('produce'));
        if (vm.wordMode !== 'produce') steps.push(step('recall'));
        return steps;
      }
      if (card.kanji) {
        var list = [step('write', { ch: card.kanji.character })];
        var compound = pickCompound(card.kanji);
        if (compound) {
          var chars = Array.from(compound.word).map(function (c) {
            return { ch: c, kanji: KanjiData.isKanji(c), result: null };
          });
          list.push(step('compound', { ex: compound, chars: chars, ci: firstKanji(chars, 0) }));
        }
        return list;
      }
      return grammarSteps(card.grammar);
    }

    function step(type, extra) {
      return angular.extend({ type: type, input: '', answered: false, result: null }, extra || {});
    }

    /** Từ ghép có chữ đang ôn và ít nhất 2 chữ Hán (VD 水 → 水泳, 花 → 花火); chọn ngẫu nhiên mỗi lần ôn. */
    function pickCompound(k) {
      var list = KanjiData.parseExamples(k.examples).filter(function (e) {
        var chars = Array.from(e.word);
        return e.reading && chars.indexOf(k.character) >= 0 && chars.filter(KanjiData.isKanji).length >= 2;
      });
      return list.length ? list[Math.floor(Math.random() * list.length)] : null;
    }

    function firstKanji(chars, from) {
      for (var i = from; i < chars.length; i++) if (chars[i].kanji) return i;
      return -1;
    }

    /** Ngữ pháp: tối đa 3 câu ví dụ, xen kẽ "điền chỗ trống" (gõ) và "sắp xếp câu". Không có ví dụ thì gõ nghĩa của mẫu. */
    function grammarSteps(g) {
      var examples = shuffle(Txt.parseExamples(g.examples, g.language).filter(function (ex) {
        return ex.hasKey || ex.chunks.length >= 3;
      })).slice(0, GRAMMAR_STEPS);
      if (!examples.length) return [step('gmeaning')];
      return examples.map(function (ex, i) {
        var canCloze = ex.hasKey;
        var canOrder = ex.chunks.length >= 3;
        var type = canCloze && canOrder ? (i % 2 === 0 ? 'cloze' : 'order') : (canCloze ? 'cloze' : 'order');
        if (type === 'order') {
          var tokens = ex.chunks.map(function (t, k) { return { id: k, text: t }; });
          var bank = tokens.slice();
          for (var tries = 0; tries < 10; tries++) {
            shuffle(bank);
            if (!bank.every(function (t, k) { return t.id === k; })) break;
          }
          return step('order', { ex: ex, bank: bank, picked: [] });
        }
        return step('cloze', { ex: ex, options: clozeOptions(ex), hint: false });
      });
    }

    /** Phương án gợi ý: đáp án + phương án sai do người soạn ghi trong [ ]. */
    function clozeOptions(ex) {
      var seen = {};
      return shuffle([ex.key].concat(ex.distractors).filter(function (k) {
        var plain = Txt.stripRuby(k);
        if (!k || seen[plain]) return false;
        seen[plain] = true;
        return true;
      }));
    }

    function enterStep() {
      var s = vm.step;
      if (!s) return;
      if (s.type === 'write' || s.type === 'compound') {
        if (vm.pad.clear) vm.pad.clear();
        autoCheck();
      }
      if (vm.autoplay && s.type === 'recall') say();
    }

    vm.isTyping = function () {
      var t = vm.step && vm.step.type;
      return vm.phase !== 'learn' && (t === 'produce' || t === 'recall' || t === 'cloze' || t === 'gmeaning' || t === 'kmeaning');
    };
    vm.isWriting = function () {
      var t = vm.step && vm.step.type;
      return vm.phase === 'quiz' && (t === 'write' || t === 'compound');
    };

    // ---------------------------------------------------------------- Gõ câu trả lời
    /** Enter trong ô trả lời: chưa trả lời thì chấm, trả lời rồi thì đi tiếp. */
    vm.submit = function () {
      var s = vm.step;
      if (!s || vm.phase === 'learn') return;
      if (s.answered) { vm.next(); return; }
      if (!String(s.input || '').trim()) return;
      var r;
      if (s.type === 'produce') r = AnswerCheck.term(s.input, vm.w);
      else if (s.type === 'recall') r = AnswerCheck.meaning(s.input, vm.w.meaning);
      else if (s.type === 'cloze') r = AnswerCheck.cloze(s.input, s.ex.key, vm.g.language);
      else if (s.type === 'gmeaning') r = AnswerCheck.meaning(s.input, vm.g.meaning);
      else if (s.type === 'kmeaning') r = kanjiMeaning(s.input);
      else return;
      if (s.type === 'cloze' && s.hint && r.level === 'ok') r = { level: 'near', note: 'Đúng nhưng có xem gợi ý' };
      finishStep(r);
    };

    /** Bài ngữ pháp: xem phương án rồi chọn (đúng vẫn chỉ tính "gần đúng"). */
    vm.showHint = function () {
      if (vm.step && vm.step.type === 'cloze' && !vm.step.answered) vm.step.hint = true;
    };
    vm.chooseOption = function (opt) {
      var s = vm.step;
      if (!s || s.type !== 'cloze' || s.answered) return;
      s.input = Txt.stripRuby(opt);
      s.chosen = opt;
      finishStep(opt === s.ex.key ? { level: 'near', note: 'Đúng nhưng có xem gợi ý' } : { level: 'wrong', note: '' });
    };

    /** Không tải được thứ tự nét: gõ âm Hán Việt hoặc nghĩa của chữ. */
    function kanjiMeaning(input) {
      var hv = AnswerCheck.meaning(input, (vm.k.hanViet || '').toLowerCase());
      return hv.level === 'ok' ? hv : AnswerCheck.meaning(input, vm.k.meaning);
    }

    // ---------------------------------------------------------------- Sắp xếp câu
    vm.pick = function (t) {
      var s = vm.step;
      if (!s || s.answered) return;
      s.bank.splice(s.bank.indexOf(t), 1);
      s.picked.push(t);
    };
    vm.unpick = function (t) {
      var s = vm.step;
      if (!s || s.answered) return;
      s.picked.splice(s.picked.indexOf(t), 1);
      s.bank.push(t);
    };
    vm.checkOrder = function () {
      var s = vm.step;
      if (!s || s.type !== 'order' || s.answered || s.bank.length) return;
      // so theo chữ: hai cụm giống nhau đổi chỗ cho nhau vẫn tính đúng
      var right = s.picked.map(function (t) { return t.text; }).join('|') === s.ex.chunks.join('|');
      finishStep({ level: right ? 'ok' : 'wrong', note: '' });
    };
    vm.sep = function () { return vm.g && vm.g.language === 'JA' ? '' : ' '; };

    // ---------------------------------------------------------------- Viết chữ Hán (bảng viết + máy chấm nét)
    var refs = {};          // chữ → dữ liệu nét chuẩn
    var autoTimer = null;

    function prepareStrokes(card) {
      vm.steps.forEach(function (s) {
        if (s.type === 'write') loadStrokes(s.ch, card);
        if (s.type === 'compound') s.chars.forEach(function (c) { if (c.kanji) loadStrokes(c.ch, card); });
      });
    }

    function loadStrokes(ch, card) {
      if (refs[ch]) return;
      KanjiData.strokes(ch).then(function (d) {
        refs[ch] = d;
        if (vm.current === card) autoCheck();
      }, function () {
        if (vm.current !== card) return;
        // mất mạng, chưa có dữ liệu nét: chữ chính thì gõ âm Hán Việt / nghĩa, từ ghép thì bỏ qua
        vm.steps.forEach(function (s, i) {
          if (s.type === 'write' && s.ch === ch && !s.answered) vm.steps[i] = step('kmeaning');
          if (s.type === 'compound' && !s.answered && s.chars.some(function (c) { return c.ch === ch; })) s.skipped = true;
        });
        vm.steps = vm.steps.filter(function (s) { return !s.skipped; });
        vm.step = vm.steps[vm.si] || vm.steps[vm.steps.length - 1];
      });
    }

    /** Chữ đang viết: chữ chính, hoặc chữ thứ ci của từ ghép. */
    vm.writingChar = function () {
      var s = vm.step;
      if (!s) return null;
      if (s.type === 'write') return s.ch;
      if (s.type === 'compound' && s.ci >= 0) return s.chars[s.ci].ch;
      return null;
    };
    vm.charDone = function () {
      var s = vm.step;
      if (!s) return true;
      if (s.type === 'write') return s.answered;
      return s.type === 'compound' && (s.ci < 0 || s.chars[s.ci].result !== null);
    };
    vm.strokeCount = function () {
      var ref = refs[vm.writingChar()];
      return ref ? ref.strokes.length : 0;
    };

    $scope.$watch('vm.pad.count', function (now, before) {
      if (now > before) autoCheck();      // chỉ tự chấm ngay sau khi viết xong một nét (hoàn tác thì không)
      else cancelAuto();
    });
    $scope.$watch('vm.pad.busy', function (busy) { if (busy) cancelAuto(); });

    /** Viết đủ số nét thì chờ một chút (để kịp viết thêm hay hoàn tác) rồi tự chấm. */
    function autoCheck() {
      cancelAuto();
      if (!vm.isWriting() || vm.charDone() || vm.pad.busy) return;
      var ref = refs[vm.writingChar()];
      if (!ref || (vm.pad.count || 0) < ref.strokes.length) return;
      vm.autoPending = true;
      autoTimer = $timeout(function () {
        autoTimer = null;
        vm.autoPending = false;
        vm.checkWriting();
      }, AUTO_CHECK_MS);
    }

    function cancelAuto() {
      if (autoTimer) $timeout.cancel(autoTimer);
      autoTimer = null;
      vm.autoPending = false;
    }

    vm.checkWriting = function () {
      var ch = vm.writingChar();
      var ref = refs[ch];
      if (!vm.isWriting() || vm.charDone() || !ref || !vm.pad.count || vm.pad.busy) return;
      cancelAuto();
      var r = StrokeCheck.judge(ref.strokes, vm.pad.strokes());
      vm.pad.show(r.marks);
      markChar(r.pass ? 'ok' : 'wrong', r);
    };

    vm.giveUpWriting = function () {
      if (!vm.isWriting() || vm.charDone()) return;
      cancelAuto();
      markChar('wrong', null);
    };

    function markChar(level, check) {
      var s = vm.step;
      if (s.type === 'write') {
        s.check = check;
        vm.kPlay++;
        finishStep({ level: level, note: check ? '' : 'Bạn chưa nhớ ra chữ này' });
        return;
      }
      var c = s.chars[s.ci];
      c.result = level;
      c.check = check;
      c.play = 1;
      if (firstKanji(s.chars, s.ci + 1) < 0) finishCompound(s);
    }

    /** Từ ghép: viết đúng hết các chữ Hán = đúng; đúng ít nhất một nửa = gần đúng. */
    function finishCompound(s) {
      var kanji = s.chars.filter(function (c) { return c.kanji; });
      var right = kanji.filter(function (c) { return c.result === 'ok'; }).length;
      var level = right === kanji.length ? 'ok' : (right * 2 >= kanji.length ? 'near' : 'wrong');
      finishStep({ level: level, note: right < kanji.length ? 'Viết đúng ' + right + '/' + kanji.length + ' chữ Hán' : '' });
      Tts.speak(s.ex.reading || s.ex.word, 'JA');
    }

    /** Từ ghép: sang chữ Hán tiếp theo. */
    vm.nextChar = function () {
      var s = vm.step;
      if (!s || s.type !== 'compound' || s.answered) return;
      var next = firstKanji(s.chars, s.ci + 1);
      if (next < 0) return;
      s.ci = next;
      if (vm.pad.clear) vm.pad.clear();
      autoCheck();
    };

    // ---------------------------------------------------------------- Kết thúc bước, đi tiếp
    function finishStep(r) {
      var s = vm.step;
      s.answered = true;
      s.result = r;
      if (s.type === 'produce' || s.type === 'kmeaning' || (s.type === 'recall' && r.level !== 'ok')) say();
      if (s.type === 'cloze' || s.type === 'order') Tts.speak(s.ex.plain, vm.g.language);
      if (s.type === 'write' && vm.autoplay) say();
      if (vm.si === vm.steps.length - 1) vm.phase = 'done';   // bước cuối: hiện luôn kết quả cả thẻ
    }

    /** Máy chấm nhầm (đáp án đúng mà bị chấm sai, VD từ đồng nghĩa): tính lại là đúng. */
    vm.accept = function (s) {
      s = s || vm.step;
      if (!s || !s.result || s.result.level === 'ok') return;
      s.result = { level: 'ok', note: 'Bạn đã sửa lại là đúng' };
      s.accepted = true;
    };

    vm.next = function () {
      if (!vm.current || vm.busy) return;
      if (vm.phase === 'learn') { vm.startQuiz(); return; }
      var s = vm.step;
      if (vm.phase === 'quiz') {
        if (!s || !s.answered) {
          if (s && s.type === 'compound' && vm.charDone() && s.ci >= 0) vm.nextChar();
          return;
        }
        if (vm.si < vm.steps.length - 1) {
          vm.si++;
          vm.step = vm.steps[vm.si];
          enterStep();
        } else {
          vm.phase = 'done';
        }
        return;
      }
      submitRating();
    };

    /** Mức nhớ cả thẻ: đúng hết = Nhớ; sai từ một nửa số bước (hoặc viết sai chữ Hán chính) = Quên; còn lại = Khó. */
    vm.ratingOf = function () {
      var levels = vm.steps.filter(function (s) { return s.result; }).map(function (s) { return s.result.level; });
      if (!levels.length) return 3;
      var first = vm.steps[0];
      if (first && (first.type === 'write' || first.type === 'kmeaning') && first.result && first.result.level === 'wrong') return 1;
      var wrong = levels.filter(function (l) { return l === 'wrong'; }).length;
      if (!wrong && levels.every(function (l) { return l === 'ok'; })) return 3;
      if (wrong * 2 >= levels.length) return 1;
      return 2;
    };

    var guestNoticeShown = false;

    function submitRating() {
      var card = vm.current;
      var item = card.word || card.grammar || card.kanji;
      var rating = vm.ratingOf();
      vm.busy = true;
      // Khách (bản dùng thử): vẫn ôn hết lượt như thật, chỉ không gửi kết quả lên server
      var saved = Auth.canEdit() ? Api.review(card.type, item.id, rating) : $q.resolve(card).then(function (c) {
        if (!guestNoticeShown) $rootScope.toast('Bản dùng thử: kết quả ôn không được lưu.');
        guestNoticeShown = true;
        return c;
      });
      saved.then(function (updated) {
        remove(card);
        vm.done++;
        if (rating === 1) {
          // Quên: thẻ quay lại sau vài thẻ nữa trong phiên này
          vm.all.push(updated);
          vm.queue.splice(Math.min(3, vm.queue.length), 0, updated);
        }
        show();
        if (Auth.canEdit()) $rootScope.refreshDue();
      }).catch(function (err) {
        $rootScope.toast(Api.message(err), 'error');
      }).finally(function () {
        vm.busy = false;
      });
    }

    function answeredAny() {
      return vm.steps.some(function (s) { return s.answered; });
    }

    // ---------------------------------------------------------------- Hiển thị
    vm.levelClass = function (level) { return level === 'ok' ? 'right' : (level === 'near' ? 'near' : 'wrong'); };
    vm.verdict = function (s) {
      if (!s || !s.result) return '';
      if (s.accepted) return 'Đã tính là đúng';
      if (s.result.level === 'ok') return 'Chính xác!';
      if (s.result.level === 'near') return 'Gần đúng';
      return s.type === 'write' || s.type === 'compound' ? 'Chưa đúng, cách viết đúng:' : 'Chưa đúng, đáp án là:';
    };
    vm.stepName = function (s) {
      var names = {
        produce: 'Việt → ' + vm.langWord(), recall: vm.langWord() + ' → Việt', write: 'Viết chữ Hán', compound: 'Viết từ ghép',
        cloze: 'Điền ngữ pháp', order: 'Sắp xếp câu', gmeaning: 'Nhớ nghĩa mẫu câu', kmeaning: 'Nhớ âm, nghĩa'
      };
      return names[s.type] || '';
    };
    vm.placeholder = function () {
      var t = vm.step && vm.step.type;
      var ja = vm.current && vm.current.language === 'JA';
      if (t === 'produce') return ja ? 'VD: がっこう / gakkou / 学校' : 'Gõ từ tiếng Anh…';
      if (t === 'cloze') return ja ? 'Gõ phần còn thiếu: kana, chữ Hán hoặc romaji' : 'Gõ phần còn thiếu…';
      return 'Gõ tiếng Việt…';
    };
    vm.canSay = function () {
      var s = vm.step;
      // chưa trả lời bước "Việt → từ" thì không đọc (đọc lên là lộ đáp án)
      return !(vm.phase === 'quiz' && s && !s.answered && (s.type === 'produce' || s.type === 'cloze'));
    };
    vm.say = function (e) {
      if (e) e.stopPropagation();
      if (vm.canSay()) say();
    };
    vm.sayText = function (e, text) {
      if (e) e.stopPropagation();
      if (vm.current) Tts.speak(Txt.stripRuby(text), vm.current.language);
    };
    vm.sayExample = function (e, ex) {
      if (e) e.stopPropagation();
      Tts.speak(ex.reading || ex.word, 'JA');
    };
    vm.replay = function (e) {
      if (e) e.stopPropagation();
      vm.kPlay++;
    };

    function say() {
      if (vm.w) Tts.speak(Ja.speakText(vm.w), vm.w.language);
      else if (vm.g) {
        var s = vm.step;
        var text = s && s.ex ? s.ex.plain : (vm.gEx.length ? vm.gEx[0].plain : '');
        if (text) Tts.speak(text, vm.g.language);
      } else if (vm.k) Tts.speak(KanjiData.speech(vm.k), 'JA');
    }

    function remove(card) {
      var i = vm.queue.indexOf(card);
      if (i >= 0) vm.queue.splice(i, 1);
      var j = vm.all.indexOf(card);
      if (j >= 0) vm.all.splice(j, 1);
    }

    function buildQueue() {
      vm.queue = vm.all.filter(function (c) {
        return c.language === vm.filter && (vm.kind === 'ALL' || c.type === vm.kind);
      });
      show();
    }

    // ---------------------------------------------------------------- Phím tắt (ô trả lời tự xử lý Enter)
    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || !vm.current || e.isComposing) return;
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName)) return;
      var k = e.key;
      if (k === 'Enter') {
        e.preventDefault();
        $scope.$apply(function () {
          if (vm.isWriting() && !vm.charDone()) vm.checkWriting();
          else if (vm.step && vm.step.type === 'order' && !vm.step.answered) vm.checkOrder();
          else vm.next();
        });
      } else if (k === 'p' || k === 'P') {
        $scope.$apply(function () { vm.say(); });
      }
    }
    $document.on('keydown', onKey);
    $scope.$on('$destroy', function () {
      $document.off('keydown', onKey);
      cancelAuto();
    });

    Api.due().then(function (cards) {
      vm.all = cards;
      // tra trước một lần các chữ Hán trong mọi từ tiếng Nhật của phiên học
      var jaTerms = cards.filter(function (c) { return c.word && c.language === 'JA'; })
        .map(function (c) { return c.word.term; }).join('');
      var ready = jaTerms ? KanjiData.lookup(jaTerms).catch(angular.noop) : null;
      return ready ? ready.then(buildQueue) : buildQueue();
    }).catch(function (err) {
      vm.error = Api.message(err);
    }).finally(function () {
      vm.loading = false;
    });
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
})();
