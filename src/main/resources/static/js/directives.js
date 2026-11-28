/* Các directive dùng chung: icon SVG, tooltip, tự focus, đóng hộp thoại, đọc file. */
(function () {
  'use strict';

  var ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    cards: '<rect x="3" y="7" width="13" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/>',
    book: '<path d="M2 4h7a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H2z"/><path d="M22 4h-7a3 3 0 0 0-3 3v14a2 2 0 0 1 2-2h8z"/>',
    quiz: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    sound: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    ear: '<path d="M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3.5 3.5 0 1 1-7 0"/><path d="M15 8.5a2.5 2.5 0 0 0-5 0v1a2 2 0 1 1 0 4"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/>',
    grammar: '<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>',
    headphones: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><path d="M12 18v4"/>',
    reading: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8M16 17H8M10 9H8"/>',
    pen: '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4M2 10h4M2 14h4M2 18h4"/><path d="M21.4 5.6a1 1 0 0 0-3-3l-5 5a2 2 0 0 0-.5.8l-.8 2.9a.5.5 0 0 0 .6.6l2.9-.8a2 2 0 0 0 .8-.5z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    pause: '<path d="M8 4v16M16 4v16"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-1"/>',
    translate: '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>',
    sparkle: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>'
  };

  angular.module('tangoApp')
    .directive('icon', iconDirective)
    .directive('tip', tipDirective)
    .directive('autoFocus', autoFocusDirective)
    .directive('backdropClose', backdropCloseDirective)
    .directive('fileText', fileTextDirective)
    .directive('rubyText', rubyTextDirective)
    .directive('kanjiStrokes', kanjiStrokesDirective)
    .directive('drawPad', drawPadDirective)
    .directive('studySwitch', studySwitchDirective);

  var SVG_NS = 'http://www.w3.org/2000/svg';

  /**
   * Nút chọn ngôn ngữ đang học (Tiếng Anh / Tiếng Nhật), dùng ở thanh menu và đầu trang trên điện thoại.
   * <div study-switch></div> — đổi lựa chọn thì cả ứng dụng chỉ hiện nội dung của ngôn ngữ đó.
   */
  function studySwitchDirective() {
    return {
      restrict: 'A',
      scope: true,
      template:
        '<span class="study-label">Đang học</span>' +
        '<div class="study-opts" role="radiogroup" aria-label="Ngôn ngữ đang học">' +
          '<button type="button" role="radio" ng-repeat="l in ::langs" class="{{::l.cls}}" ' +
                  'ng-class="{on: $root.studyLang === l.code}" aria-checked="{{$root.studyLang === l.code}}" ' +
                  'ng-click="$root.setStudyLang(l.code)">' +
            '<i aria-hidden="true"></i>{{::l.name}}</button>' +
        '</div>',
      link: function (scope, el) {
        el.addClass('study-switch');
        scope.langs = [
          { code: 'EN', cls: 'en', name: 'Tiếng Anh' },
          { code: 'JA', cls: 'ja', name: 'Tiếng Nhật' }
        ];
      }
    };
  }

  /**
   * Hình chữ Hán vẽ từng nét theo đúng thứ tự (dữ liệu KanjiVG). Đặt trong khung .k-stage (có sẵn đường kẻ ô).
   * <div kanji-strokes="'学'" play="vm.play" upto="vm.step" numbers="vm.showNums" ghost="false"></div>
   *  - play:    tăng số này để vẽ lại từ đầu (số > 0 lúc mở là tự vẽ luôn)
   *  - upto:    hiện tới nét thứ N (xem từng nét), null = cả chữ
   *  - numbers: hiện số thứ tự nét
   *  - ghost:   chữ mờ để tập tô
   */
  kanjiStrokesDirective.$inject = ['KanjiData'];
  function kanjiStrokesDirective(KanjiData) {
    return {
      restrict: 'A',
      scope: { ch: '<kanjiStrokes', play: '<?', upto: '<?', numbers: '<?', ghost: '<?' },
      link: function (scope, el) {
        var svg = null;
        var paths = [];
        var timers = [];
        var loadId = 0;
        var animating = false;
        el.addClass('kstrokes');

        function clearTimers() {
          timers.forEach(clearTimeout);
          timers = [];
          animating = false;
        }

        function make(tag, attrs) {
          var node = document.createElementNS(SVG_NS, tag);
          Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
          return node;
        }

        function lengthOf(p) {
          try { return p.getTotalLength() || 100; } catch (e) { return 100; }
        }

        function build(data) {
          svg = make('svg', { viewBox: '0 0 109 109', role: 'img', 'aria-label': 'Thứ tự nét chữ ' + scope.ch });
          var g = make('g', { 'class': 'ks-paths' });
          paths = data.strokes.map(function (d) {
            var p = make('path', { d: d });
            g.appendChild(p);
            return p;
          });
          svg.appendChild(g);

          var ng = make('g', { 'class': 'ks-nums' });
          data.numbers.forEach(function (n) {
            var t = make('text', { x: n.x, y: n.y });
            t.textContent = n.n;
            ng.appendChild(t);
          });
          svg.appendChild(ng);
          el[0].appendChild(svg);
          render();
        }

        /** Số thứ tự nét, chữ mờ. */
        function decorate() {
          svg.setAttribute('class', scope.numbers ? 'show-nums' : '');
          el.toggleClass('ghost', !!scope.ghost);
        }

        /** Trạng thái tĩnh: cả chữ, hoặc tới nét thứ N (nét đang xem tô màu, nét sau để mờ). */
        function render() {
          if (!svg) return;
          clearTimers();
          var upto = scope.upto;
          paths.forEach(function (p, i) {
            p.style.transition = '';
            p.style.strokeDasharray = '';
            p.style.strokeDashoffset = '';
            var cls = '';
            if (upto !== null && upto !== undefined) cls = i < upto - 1 ? 'done' : (i === upto - 1 ? 'now' : 'todo');
            p.setAttribute('class', cls);
          });
          decorate();
        }

        /** Vẽ lần lượt từng nét. */
        function animate() {
          if (!svg) return;
          render();
          paths.forEach(function (p) {
            var len = lengthOf(p);
            p.style.strokeDasharray = len + ' ' + len;
            p.style.strokeDashoffset = String(len);
          });
          svg.getBoundingClientRect();   // để trình duyệt áp dụng trạng thái "chưa vẽ" trước khi chạy hiệu ứng
          animating = true;
          var t = 150;
          paths.forEach(function (p) {
            var dur = Math.max(260, Math.min(900, lengthOf(p) * 9));
            timers.push(setTimeout(function () {
              p.style.transition = 'stroke-dashoffset ' + dur + 'ms linear';
              p.style.strokeDashoffset = '0';
            }, t));
            t += dur + 120;
          });
          timers.push(setTimeout(function () { animating = false; }, t));
        }

        function load() {
          var id = ++loadId;
          clearTimers();
          svg = null;
          paths = [];
          el.empty();
          if (!scope.ch) return;
          el.addClass('ks-loading');
          KanjiData.strokes(scope.ch).then(function (data) {
            if (id !== loadId) return;
            el.removeClass('ks-loading');
            build(data);
            if (scope.play) animate();
          }, function (err) {
            if (id !== loadId) return;
            el.removeClass('ks-loading');
            var box = document.createElement('div');
            box.className = 'ks-fallback';
            var big = document.createElement('span');
            big.className = 'ks-char';
            big.lang = 'ja';
            big.textContent = scope.ch;
            box.appendChild(big);
            if (!scope.ghost) {
              var msg = document.createElement('small');
              msg.textContent = (err && err.data && err.data.message) || 'Chưa tải được thứ tự nét';
              box.appendChild(msg);
            }
            el[0].appendChild(box);
            el.toggleClass('ghost', !!scope.ghost);
          });
        }

        scope.$watch('ch', load);
        scope.$watch('play', function (now, before) { if (now && now !== before) animate(); });
        scope.$watchGroup(['upto', 'numbers', 'ghost'], function (now, before) {
          if (!svg) return;
          // "Vẽ lại" vừa đặt upto về null: đừng dừng hiệu ứng đang chạy
          var stepChanged = now[0] !== before[0] && !(animating && (now[0] === null || now[0] === undefined));
          if (stepChanged) render(); else decorate();
        });
        scope.$on('$destroy', clearTimers);
      }
    };
  }

  /**
   * Bảng tập viết bằng chuột / ngón tay.
   * <div draw-pad="vm.pad"></div> → vm.pad có:
   *  - count: số nét đã viết · busy: đang viết dở một nét · marked: đang hiện kết quả chấm (bảng bị khoá)
   *  - clear(), undo() · strokes(): các nét đã viết, mỗi nét là dãy điểm {x, y} trong khung 0–1
   *  - show(marks): tô màu từng nét theo kết quả chấm (StrokeCheck), đánh số thứ tự, vẽ nét còn thiếu
   */
  function drawPadDirective() {
    var MARK = { ok: ['--good', '#0ca30c'], warn: ['--warn', '#fab219'], bad: ['--bad', '#d03b3b'] };

    return {
      restrict: 'A',
      scope: { api: '=drawPad' },
      link: function (scope, el) {
        var canvas = document.createElement('canvas');
        canvas.className = 'pad-canvas';
        canvas.setAttribute('aria-label', 'Bảng tập viết');
        el[0].appendChild(canvas);
        var ctx = canvas.getContext('2d');
        var strokes = [];
        var current = null;
        var marks = null;            // kết quả chấm đang hiện: { colors, labels, ghosts }
        var ratio = window.devicePixelRatio || 1;

        var api = scope.api || {};
        scope.api = api;
        api.count = 0;
        api.busy = false;
        api.marked = false;
        api.clear = function () { strokes = []; api.count = 0; unmark(); };
        api.undo = function () { strokes.pop(); api.count = strokes.length; unmark(); };
        api.strokes = function () {
          return strokes.map(function (s) { return s.map(function (p) { return { x: p.x, y: p.y }; }); });
        };
        api.show = function (m) {
          marks = m || null;
          api.marked = !!marks;
          el.toggleClass('locked', api.marked);
          redraw();
        };

        function unmark() {
          marks = null;
          api.marked = false;
          el.removeClass('locked');
          redraw();
        }

        function css(name, fallback) {
          return getComputedStyle(el[0]).getPropertyValue(name).trim() || fallback;
        }

        function markColor(kind) {
          var m = MARK[kind] || MARK.bad;
          return css(m[0], m[1]);
        }

        function resize() {
          var w = el[0].clientWidth || 300;
          canvas.width = Math.round(w * ratio);
          canvas.height = Math.round(w * ratio);
          canvas.style.width = w + 'px';
          canvas.style.height = w + 'px';
          redraw();
        }

        function redraw() {
          var w = canvas.width / ratio;
          var line = Math.max(4, w * 0.035);
          ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
          ctx.clearRect(0, 0, w, w);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          if (marks && marks.ghosts && marks.ghosts.length) {
            // nét còn thiếu: chấm chấm, đặt đúng chỗ so với chữ bạn viết
            ctx.save();
            ctx.setLineDash([line * 0.2, line * 1.15]);
            ctx.lineWidth = line * 0.9;
            ctx.strokeStyle = markColor('bad');
            ctx.globalAlpha = 0.7;
            marks.ghosts.forEach(function (s) { trace(s, w); });
            ctx.restore();
          }
          ctx.lineWidth = line;
          var ink = css('--text', '#121211');
          strokes.forEach(function (s, i) {
            ctx.strokeStyle = marks ? markColor(marks.colors[i]) : ink;
            trace(s, w);
          });
          if (marks && marks.labels) numbers(w);
        }

        function trace(s, w) {
          ctx.beginPath();
          s.forEach(function (p, i) {
            if (i === 0) ctx.moveTo(p.x * w, p.y * w);
            else ctx.lineTo(p.x * w, p.y * w);
          });
          if (s.length === 1) ctx.lineTo(s[0].x * w + 0.5, s[0].y * w);
          ctx.stroke();
        }

        /** Số thứ tự bạn đã viết mỗi nét, đặt ngay trước chỗ đặt bút (giống số trên chữ chuẩn). */
        function numbers(w) {
          var r = Math.max(8, w * 0.034);
          var placed = [];
          ctx.font = '700 ' + Math.round(r * 1.2) + 'px ' + css('--font', 'sans-serif');
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          strokes.forEach(function (s, i) {
            var ax = s[0].x * w;
            var ay = s[0].y * w;
            var dx = 0;
            var dy = 0;
            for (var k = 1; k < s.length; k++) {
              dx = s[k].x * w - ax;
              dy = s[k].y * w - ay;
              if (dx * dx + dy * dy >= 2.25 * r * r) break;
            }
            var back = dx * dx + dy * dy > 1 ? Math.atan2(-dy, -dx) : Math.atan2(-1, -1);   // ngược hướng đi của nét
            var spot = null;
            [0, 0.9, -0.9, 1.8, -1.8, 2.6, -2.6].some(function (t) {
              var x = Math.max(r, Math.min(w - r, ax + Math.cos(back + t) * r * 1.7));
              var y = Math.max(r, Math.min(w - r, ay + Math.sin(back + t) * r * 1.7));
              var free = placed.every(function (p) { return (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y) > 3.6 * r * r; });
              if (!spot || free) spot = [x, y];
              return free;
            });
            placed.push(spot);
            var kind = marks.colors[i];
            ctx.beginPath();
            ctx.arc(spot[0], spot[1], r, 0, 2 * Math.PI);
            ctx.fillStyle = markColor(kind);
            ctx.fill();
            ctx.fillStyle = kind === 'warn' ? '#121211' : '#ffffff';
            ctx.fillText(String(marks.labels[i]), spot[0], spot[1] + r * 0.08);
          });
        }

        function point(e) {
          var r = canvas.getBoundingClientRect();
          return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
        }

        canvas.addEventListener('pointerdown', function (e) {
          if (api.marked) return;            // đang hiện kết quả chấm: không viết thêm
          e.preventDefault();
          if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
          current = [point(e)];
          strokes.push(current);
          api.busy = true;
          scope.$evalAsync();                // báo cho trang biết bạn đang viết tiếp (huỷ việc tự chấm đang chờ)
          redraw();
        });
        canvas.addEventListener('pointermove', function (e) {
          if (!current) return;
          current.push(point(e));
          redraw();
        });
        function end() {
          if (!current) return;
          current = null;
          scope.$evalAsync(function () {
            api.busy = false;
            api.count = strokes.length;
          });
        }
        canvas.addEventListener('pointerup', end);
        canvas.addEventListener('pointercancel', end);

        resize();
        var observer = window.ResizeObserver ? new ResizeObserver(resize) : null;
        if (observer) observer.observe(el[0]);
        scope.$on('$destroy', function () { if (observer) observer.disconnect(); });
      }
    };
  }

  /**
   * Hiển thị chữ có furigana: <span ruby-text="'私{わたし}は'" furigana="vm.furigana"></span>
   * Dựng DOM bằng textContent nên an toàn với nội dung người dùng nhập.
   */
  rubyTextDirective.$inject = ['Txt'];
  function rubyTextDirective(Txt) {
    return {
      restrict: 'A',
      link: function (scope, el, attrs) {
        function furiganaOn() {
          return attrs.furigana === undefined ? true : !!scope.$eval(attrs.furigana);
        }
        function render() {
          var node = el[0];
          while (node.firstChild) node.removeChild(node.firstChild);
          var on = furiganaOn();
          Txt.rubyParts(scope.$eval(attrs.rubyText)).forEach(function (p) {
            if (p.rt === undefined) {
              node.appendChild(document.createTextNode(p.text));
            } else if (on) {
              var ruby = document.createElement('ruby');
              ruby.appendChild(document.createTextNode(p.base));
              var rt = document.createElement('rt');
              rt.textContent = p.rt;
              ruby.appendChild(rt);
              node.appendChild(ruby);
            } else {
              node.appendChild(document.createTextNode(p.base));
            }
          });
        }
        scope.$watchGroup([function () { return scope.$eval(attrs.rubyText); }, furiganaOn], render);
      }
    };
  }

  /** <span icon="sound"></span> → biểu tượng SVG */
  function iconDirective() {
    return {
      restrict: 'A',
      link: function (scope, el, attrs) {
        el.addClass('ic');
        el.attr('aria-hidden', 'true');
        el.html('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
          'stroke-linecap="round" stroke-linejoin="round">' + (ICONS[attrs.icon] || '') + '</svg>');
      }
    };
  }

  /** <button tip="Nội dung gợi ý"> → tooltip khi rê chuột / focus */
  function tipDirective() {
    var box = null;
    function ensureBox() {
      if (!box) {
        box = document.createElement('div');
        box.className = 'tooltip';
        box.setAttribute('role', 'tooltip');
        document.body.appendChild(box);
      }
      return box;
    }
    function hide() { if (box) box.classList.remove('show'); }

    return {
      restrict: 'A',
      link: function (scope, el, attrs) {
        function show() {
          var text = attrs.tip;
          if (!text) return;
          var b = ensureBox();
          b.textContent = text;
          b.classList.add('show');
          var r = el[0].getBoundingClientRect();
          var left = Math.max(8, Math.min(r.left + r.width / 2 - b.offsetWidth / 2, window.innerWidth - b.offsetWidth - 8));
          var top = r.top - b.offsetHeight - 8;
          if (top < 8) top = r.bottom + 8;
          b.style.left = left + 'px';
          b.style.top = top + 'px';
        }
        el.on('mouseenter focus', show);
        el.on('mouseleave blur click', hide);
        scope.$on('$destroy', hide);
      }
    };
  }

  /** Tự đặt con trỏ vào ô nhập khi ô xuất hiện. */
  autoFocusDirective.$inject = ['$timeout'];
  function autoFocusDirective($timeout) {
    return {
      restrict: 'A',
      link: function (scope, el) {
        $timeout(function () { el[0].focus(); }, 30);
      }
    };
  }

  /** Bấm ra vùng tối bên ngoài hộp thoại để đóng (không đóng khi kéo chọn chữ từ trong ra ngoài). */
  function backdropCloseDirective() {
    return {
      restrict: 'A',
      link: function (scope, el, attrs) {
        var downOnBackdrop = false;
        el.on('mousedown', function (e) { downOnBackdrop = e.target === el[0]; });
        el.on('click', function (e) {
          if (downOnBackdrop && e.target === el[0]) scope.$apply(attrs.backdropClose);
          downOnBackdrop = false;
        });
      }
    };
  }

  /** <input type="file" file-text="vm.load($text, $name)"> → đọc nội dung file chữ (UTF-8) */
  function fileTextDirective() {
    return {
      restrict: 'A',
      link: function (scope, el, attrs) {
        el.on('change', function () {
          var file = el[0].files && el[0].files[0];
          if (!file) return;
          var reader = new FileReader();
          reader.onload = function () {
            var text = String(reader.result || '').replace(/^﻿/, '');
            scope.$apply(function () { scope.$eval(attrs.fileText, { $text: text, $name: file.name }); });
          };
          reader.readAsText(file, 'UTF-8');
          el[0].value = '';
        });
      }
    };
  }
})();
