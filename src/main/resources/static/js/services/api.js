/* Gọi REST API của Spring Boot. Mỗi hàm trả về Promise chứa dữ liệu JSON. */
(function () {
  'use strict';

  angular.module('tangoApp').factory('Api', Api);

  Api.$inject = ['$http'];
  function Api($http) {
    function data(res) { return res.data; }

    /** Bỏ các tham số rỗng để URL gọn gàng. */
    function clean(params) {
      var out = {};
      angular.forEach(params, function (v, k) {
        if (v !== undefined && v !== null && v !== '' && v !== false) out[k] = v;
      });
      return out;
    }

    function get(url, params) { return $http.get(url, { params: clean(params) }).then(data); }
    function post(url, body) { return $http.post(url, body).then(data); }
    function put(url, body) { return $http.put(url, body).then(data); }
    function del(url) { return $http.delete(url); }

    return {
      // Thống kê & cài đặt
      /** lang: số lượt luyện kỹ năng chỉ tính ngôn ngữ này */
      stats: function (lang) { return get('api/stats', { lang: lang }); },
      settings: function () { return get('api/settings'); },
      saveSettings: function (s) { return put('api/settings', s); },

      // Sổ từ vựng
      words: function (params) { return get('api/words', params); },
      createWord: function (w) { return post('api/words', w); },
      updateWord: function (id, w) { return put('api/words/' + id, w); },
      deleteWord: function (id) { return del('api/words/' + id); },
      resetWord: function (id) { return post('api/words/' + id + '/reset'); },
      bulkImport: function (words, skipDuplicates) {
        return post('api/words/bulk', { words: words, skipDuplicates: !!skipDuplicates });
      },
      tags: function (lang) { return get('api/words/tags', { lang: lang }); },

      // Ngữ pháp
      grammar: function (params) { return get('api/grammar', params); },
      grammarLevels: function (lang) { return get('api/grammar/levels', { lang: lang }); },
      createGrammar: function (g) { return post('api/grammar', g); },
      updateGrammar: function (id, g) { return put('api/grammar/' + id, g); },
      deleteGrammar: function (id) { return del('api/grammar/' + id); },
      resetGrammar: function (id) { return post('api/grammar/' + id + '/reset'); },

      // Chữ Hán
      kanjiList: function (params) { return get('api/kanji', params); },
      kanjiLevels: function () { return get('api/kanji/levels'); },
      createKanji: function (k) { return post('api/kanji', k); },
      updateKanji: function (id, k) { return put('api/kanji/' + id, k); },
      deleteKanji: function (id) { return del('api/kanji/' + id); },
      resetKanji: function (id) { return post('api/kanji/' + id + '/reset'); },
      kanjiLookup: function (text) { return get('api/kanji/lookup', { text: text }); },
      kanjiStrokes: function (ch) { return get('api/kanji/strokes', { char: ch }); },

      // Bài đọc
      readings: function (lang) { return get('api/reading', { lang: lang }); },
      reading: function (id) { return get('api/reading/' + id); },
      createReading: function (p) { return post('api/reading', p); },
      updateReading: function (id, p) { return put('api/reading/' + id, p); },
      deleteReading: function (id) { return del('api/reading/' + id); },
      completeReading: function (id, result) { return post('api/reading/' + id + '/complete', result); },

      // Bài viết
      writings: function (lang) { return get('api/writing', { lang: lang }); },
      createWriting: function (w) { return post('api/writing', w); },
      updateWriting: function (id, w) { return put('api/writing/' + id, w); },
      deleteWriting: function (id) { return del('api/writing/' + id); },

      // Luyện kỹ năng
      sentences: function (params) { return get('api/practice/sentences', params); },
      logPractice: function (log) { return post('api/practice/log', log); },

      // Ôn tập (type: 'WORD' | 'GRAMMAR' | 'KANJI')
      due: function () { return get('api/review/due'); },
      review: function (type, id, rating) {
        return post('api/review/' + String(type).toLowerCase() + '/' + id, { rating: rating });
      },

      // Kiểm tra từ vựng
      quiz: function (params) { return get('api/quiz', params); },
      saveQuiz: function (result) { return post('api/quiz/results', result); },

      /** Câu thông báo lỗi dễ hiểu từ phản hồi của server. */
      message: function (err) {
        if (err && err.data && err.data.message) return err.data.message;
        if (err && err.status === -1) return 'Không kết nối được máy chủ. Ứng dụng Spring Boot còn đang chạy không?';
        return 'Có lỗi xảy ra' + (err && err.status ? ' (HTTP ' + err.status + ')' : '');
      }
    };
  }
})();
