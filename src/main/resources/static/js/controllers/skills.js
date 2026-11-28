/* Trang Luyện kỹ năng: lối vào Ngữ pháp, Kanji, Nghe, Nói, Đọc, Viết, Kiểm tra, Kana (dùng nhiều trên điện thoại). */
(function () {
  'use strict';

  angular.module('tangoApp').controller('SkillsController', SkillsController);

  // only: thẻ chỉ hiện khi học ngôn ngữ đó; desc dạng {EN, JA} khi mô tả khác nhau theo ngôn ngữ
  var CARDS = [
    { key: 'LISTENING', href: '#/listening', icon: 'headphones', name: 'Nghe', desc: 'Chép chính tả và nghe hiểu với giọng đọc chuẩn, chỉnh được tốc độ.' },
    { key: 'SPEAKING', href: '#/speaking', icon: 'mic', name: 'Nói', desc: 'Đọc theo, nghe và nhắc lại, dịch nói; máy chấm phát âm.' },
    { key: 'READING', href: '#/reading', icon: 'reading', name: 'Đọc', desc: { EN: 'Bài đọc kèm bản dịch và câu hỏi đọc hiểu.', JA: 'Bài đọc có furigana, bản dịch, câu hỏi đọc hiểu.' } },
    { key: 'WRITING', href: '#/writing', icon: 'pen', name: 'Viết', desc: { EN: 'Dịch câu Việt → Anh và viết nhật ký theo đề.', JA: 'Dịch câu Việt → Nhật và viết nhật ký theo đề.' } },
    { key: 'GRAMMAR', href: '#/grammar', icon: 'grammar', name: 'Ngữ pháp', desc: 'Sổ tay mẫu câu, bài điền chỗ trống và sắp xếp câu.' },
    { key: 'KANJI', only: 'JA', href: '#/kanji', kana: '字', name: 'Kanji', desc: 'Chữ Hán kèm âm Hán Việt, hoạt hình thứ tự nét, tập viết và luyện đọc.' },
    { key: null, only: 'JA', href: '#/exam', kana: '試', name: 'Thi thử JLPT N5', desc: 'Đề ngẫu nhiên đủ 3 phần như thi thật, bấm giờ, quy đổi điểm JLPT.' },
    { key: null, only: 'JA', href: '#/official', kana: '公', name: 'Đề JLPT chính thức', desc: 'Bộ đề N5 chính thức 2012 và 2018 của JLPT: mở đề gốc, tô phiếu trả lời, bấm giờ, chấm điểm.' },
    { key: 'VOCAB', href: '#/quiz', icon: 'quiz', name: 'Kiểm tra từ vựng', desc: 'Chọn nghĩa, chọn từ, gõ từ, nghe và gõ.' },
    { key: null, only: 'JA', href: '#/kana', kana: 'あ', name: 'Bảng Kana', desc: 'Hiragana, Katakana: nghe phát âm, luyện nhận mặt chữ.' },
    { key: null, href: '#/words', icon: 'book', name: 'Sổ từ vựng', desc: 'Thêm từ, nhập cả danh sách từ Excel, xuất CSV.' }
  ];

  SkillsController.$inject = ['Api', 'Study'];
  function SkillsController(Api, Study) {
    var vm = this;
    var lang = Study.lang();
    vm.cards = CARDS.filter(function (c) { return !c.only || c.only === lang; }).map(function (c) {
      return angular.extend({}, c, { desc: angular.isObject(c.desc) ? c.desc[lang] : c.desc });
    });
    vm.stats = {};
    Api.stats(lang).then(function (s) {
      s.skills.forEach(function (k) { vm.stats[k.skill] = k; });
    });
  }
})();
