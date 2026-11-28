/* Trang Cài đặt: số từ mới mỗi ngày, mục tiêu, giọng đọc, giao diện, dữ liệu. */
(function () {
  'use strict';

  angular.module('tangoApp').controller('SettingsController', SettingsController);

  SettingsController.$inject = ['$scope', '$rootScope', 'Api', 'Tts', 'Prefs'];
  function SettingsController($scope, $rootScope, Api, Tts, Prefs) {
    var vm = this;
    vm.ttsOk = Tts.supported;
    vm.tts = {
      voiceEN: Prefs.get('voiceEN', '') || null,     // null để ô chọn hiện "Tự chọn giọng tốt nhất"
      voiceJA: Prefs.get('voiceJA', '') || null,
      rate: Prefs.get('rate', 0.9),
      autoplay: Prefs.get('autoplay', true)
    };
    vm.theme = Prefs.get('theme', '');

    Api.settings().then(function (s) {
      vm.study = {
        newPerDay: s.newPerDay, newGrammarPerDay: s.newGrammarPerDay,
        newKanjiPerDay: s.newKanjiPerDay, dailyGoal: s.dailyGoal
      };
    }).catch(function (err) {
      $rootScope.toast(Api.message(err), 'error');
    });

    vm.saveStudy = function () {
      if (!vm.study || vm.saving) return;
      vm.saving = true;
      Api.saveSettings(vm.study).then(function () {
        $rootScope.toast('Đã lưu cài đặt học tập', 'success');
        $rootScope.refreshDue();
      }).catch(function (err) {
        $rootScope.toast(Api.message(err), 'error');
      }).finally(function () {
        vm.saving = false;
      });
    };

    function refreshVoices() {
      vm.voiceList = { EN: Tts.voicesFor('EN'), JA: Tts.voicesFor('JA') };
    }
    refreshVoices();
    $scope.$on('tts:voices', refreshVoices);

    vm.saveVoice = function (lang) { Prefs.set('voice' + lang, vm.tts['voice' + lang] || ''); };
    vm.saveRate = function () { Prefs.set('rate', Number(vm.tts.rate) || 0.9); };
    vm.saveAutoplay = function () { Prefs.set('autoplay', !!vm.tts.autoplay); };
    vm.currentVoice = function (lang) {
      var v = Tts.pick(lang);
      return v ? v.name : '';
    };
    vm.test = function (lang) {
      Tts.speak(lang === 'JA' ? 'こんにちは。毎日、日本語を勉強しています。' : 'Hello! I practice English every day.', lang);
    };

    vm.setTheme = function (theme) {
      vm.theme = theme;
      $rootScope.setTheme(theme);
    };
  }
})();
