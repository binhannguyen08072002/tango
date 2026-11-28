/*
 * Trang Tổng quan của ngôn ngữ đang học: thẻ cần học, cân bằng 4 kỹ năng, tiến độ, gợi ý.
 * Mục tiêu hôm nay, chuỗi ngày học và biểu đồ hoạt động tính chung cho cả hai ngôn ngữ.
 */
(function () {
  'use strict';

  angular.module('tangoApp').controller('DashboardController', DashboardController);

  var WEEKS = 21;                               // số tuần hiển thị trên biểu đồ hoạt động
  var RING = 2 * Math.PI * 52;                  // chu vi vòng tròn mục tiêu (r = 52)
  var DAY_NAMES = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  var SKILLS = {
    VOCAB: { name: 'Từ vựng', href: '#/review' },
    GRAMMAR: { name: 'Ngữ pháp', href: '#/grammar' },
    KANJI: { name: 'Kanji', href: '#/kanji' },
    LISTENING: { name: 'Nghe', href: '#/listening' },
    SPEAKING: { name: 'Nói', href: '#/speaking' },
    READING: { name: 'Đọc', href: '#/reading' },
    WRITING: { name: 'Viết', href: '#/writing' }
  };

  DashboardController.$inject = ['Api', 'Study'];
  function DashboardController(Api, Study) {
    var vm = this;
    vm.lang = Study.lang();
    vm.loading = true;
    vm.greeting = greeting();
    vm.todayLabel = longDate(new Date());

    // số lượt luyện kỹ năng chỉ tính ngôn ngữ đang học
    Api.stats(vm.lang).then(function (s) {
      vm.s = s;
      vm.L = s.languages.filter(function (l) { return l.language === vm.lang; })[0];
      var done = s.reviewsToday + s.quizQuestionsToday + s.practiceToday;
      var ratio = s.dailyGoal > 0 ? Math.min(1, done / s.dailyGoal) : 0;
      vm.goal = {
        done: done,
        target: s.dailyGoal,
        left: Math.max(0, s.dailyGoal - done),
        reached: done >= s.dailyGoal,
        offset: (RING * (1 - ratio)).toFixed(2),
        ring: RING.toFixed(2)
      };
      vm.heat = heatmap(s.activity);
      vm.quizToday = s.quizQuestionsToday
        ? Math.round(100 * s.quizCorrectToday / s.quizQuestionsToday) + '%'
        : '–';
      vm.skills = skills(s.skills);
      vm.tips = tips(vm.L, vm.lang, vm.skills);
    }).catch(function (err) {
      vm.error = Api.message(err);
    }).finally(function () {
      vm.loading = false;
    });

    vm.dueTotal = function (l) {
      return l ? l.dueReviews + l.newAvailable + l.grammarDue + l.grammarNewAvailable + l.kanjiDue + l.kanjiNewAvailable : 0;
    };
  }

  function greeting() {
    var h = new Date().getHours();
    if (h < 5) return 'Khuya rồi, học chút rồi ngủ nhé!';
    if (h < 11) return 'Chào buổi sáng!';
    if (h < 13) return 'Chào buổi trưa!';
    if (h < 18) return 'Chào buổi chiều!';
    return 'Chào buổi tối!';
  }

  function longDate(d) {
    return DAY_NAMES[d.getDay()] + ', ' + d.getDate() + ' tháng ' + (d.getMonth() + 1) + ', ' + d.getFullYear();
  }

  function addDays(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() + n);
    return x;
  }

  function iso(d) {
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function level(n) {
    if (n === 0) return 0;
    if (n < 10) return 1;
    if (n < 30) return 2;
    if (n < 60) return 3;
    return 4;
  }

  /** Thanh ngang cho từng kỹ năng (cùng một màu, dài theo số lượt trong 7 ngày). */
  function skills(list) {
    var max = list.reduce(function (m, k) { return Math.max(m, k.week); }, 0);
    return list.map(function (k) {
      var meta = SKILLS[k.skill] || { name: k.skill, href: '#/' };
      return {
        key: k.skill, name: meta.name, href: meta.href, today: k.today, week: k.week,
        width: max ? Math.max(2, Math.round(100 * k.week / max)) : 0
      };
    });
  }

  /**
   * Biểu đồ dạng lịch: mỗi cột là một tuần (Thứ Hai → Chủ nhật), ô càng đậm học càng nhiều.
   * Trả về danh sách ô xếp theo cột để CSS grid (grid-auto-flow: column) tự dàn.
   */
  function heatmap(activity) {
    var counts = {};
    activity.forEach(function (a) { counts[a.date] = a.reviews + a.quizQuestions + a.practice; });

    var today = addDays(new Date(), 0);
    var start = addDays(today, -((today.getDay() + 6) % 7) - (WEEKS - 1) * 7);   // Thứ Hai của tuần đầu
    function monthOf(w) { return addDays(start, w * 7).getMonth(); }

    var items = [{ cls: 'm' }];
    ['T2', '', 'T4', '', 'T6', '', 'CN'].forEach(function (t) { items.push({ cls: 'dl', text: t }); });

    var total = 0;
    var activeDays = 0;
    for (var w = 0; w < WEEKS; w++) {
      var showMonth = w === 0 ? monthOf(1) === monthOf(0) : monthOf(w) !== monthOf(w - 1);
      items.push({ cls: 'm', text: showMonth ? 'Th' + (monthOf(w) + 1) : '' });
      for (var d = 0; d < 7; d++) {
        var date = addDays(start, w * 7 + d);
        if (date > today) { items.push({ cls: 'cell future' }); continue; }
        var n = counts[iso(date)] || 0;
        if (n) { total += n; activeDays++; }
        items.push({
          cls: 'cell l' + level(n),
          tip: DAY_NAMES[date.getDay()] + ' ' + date.getDate() + '/' + (date.getMonth() + 1) + ': ' + (n ? n + ' lượt học' : 'chưa học')
        });
      }
    }
    return { items: items, total: total, activeDays: activeDays };
  }

  /** Vài gợi ý nên làm gì tiếp theo với ngôn ngữ đang học. */
  function tips(L, lang, skillRows) {
    var list = [];

    // ưu tiên nhắc 4 kỹ năng nghe, nói, đọc, viết trước, rồi mới tới ngữ pháp và Kanji
    var order = ['LISTENING', 'SPEAKING', 'READING', 'WRITING', 'GRAMMAR', 'KANJI'];
    var neglected = skillRows.filter(function (k) { return order.indexOf(k.key) >= 0 && k.week === 0; })
      .sort(function (a, b) { return order.indexOf(a.key) - order.indexOf(b.key); })[0];
    if (neglected) {
      var nameLower = neglected.key === 'KANJI' ? neglected.name : neglected.name.toLowerCase();
      list.push({
        icon: '!', title: 'Tuần này bạn chưa luyện ' + nameLower,
        text: 'Học cân bằng cả 4 kỹ năng giúp dùng được ngoại ngữ thật sự, không chỉ nhớ từ.',
        href: neglected.href, action: 'Luyện ' + nameLower
      });
    }
    if (lang === 'JA' && L.mastered < 20) {
      list.push({
        icon: 'あ', title: 'Luyện bảng chữ Hiragana & Katakana',
        text: 'Thuộc mặt chữ kana là bước đầu tiên để đọc được tiếng Nhật. Mỗi ngày 5 phút là đủ.',
        href: '#/kana', action: 'Luyện Kana'
      });
    }
    if (lang === 'JA' && L.kanjiTotal > 0 && L.kanjiMastered < 20) {
      list.push({
        icon: '字', title: 'Học Kanji qua âm Hán Việt',
        text: 'Lợi thế của người Việt: 学校 đọc Hán Việt là HỌC HIỆU, nghĩa là trường học. Xem thứ tự nét rồi tập viết vài lần là nhớ.',
        href: '#/kanji', action: 'Mở sổ Kanji'
      });
    }
    if (L.total < 100) {
      list.push({
        icon: '+', title: 'Thêm từ mới từ bài học của bạn',
        text: 'Ghi lại từ gặp trong sách, phim, bài hát… Trong trang Đọc, bôi đen một từ là thêm được ngay.',
        href: '#/words', action: 'Thêm từ'
      });
    }
    return list.slice(0, 3);
  }
})();
