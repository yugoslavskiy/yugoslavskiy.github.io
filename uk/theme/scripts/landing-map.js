// Карта империи на главной: выбор шага по году, один автопрогон от первого шага до последнего,
// описание шага (если у шагов есть подписи). Данные шагов лежат в атрибутах кнопок лет; на главной ряд кнопок скрыт,
// шаг выбирает шкала лет (home-matrix.js), она же забирает себе кнопку прогона. Условные знаки показаны все и не меняются от шага к шагу.
// Страница открывается первым шагом; при отключённой анимации - последним, без прогона.
// В страницу записана копия шагов на день сборки. При открытии скрипт берёт свежий файл шагов
// с сайта карты (data-src) и перерисовывает блок, если отпечаток файла (stamp) не тот, что у копии.
// Файл не пришёл или не прошёл проверку - остаётся копия.
// Поверх картинки встаёт живая карта: страница карты в режиме главной (data-live) в iframe. На ней то же, что на
// картинке, её можно приближать и двигать, отъехать дальше кадра картинки нельзя. Картинка остаётся под картой:
// она видна, пока карта грузится, и если карта не показалась.
(function () {
    var SVG = 'http://www.w3.org/2000/svg', FORMAT = 1;
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // кадр в метрах проекции: строка «x0,y0,x1,y1» из страницы или список из файла шагов
    function rectOf(v) {
        var r = typeof v === 'string' ? v.split(',') : v;
        if (!r || r.length !== 4) return null;
        r = [Number(r[0]), Number(r[1]), Number(r[2]), Number(r[3])];
        for (var i = 0; i < 4; i++) if (!isFinite(r[i])) return null;
        return (r[2] > r[0] && r[3] > r[1]) ? r : null;
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-emp]'), function (root) {
        var svg = root.querySelector('.emp-svg'), bord = root.querySelector('.emp-bord');
        var steps = root.querySelectorAll('.emp-step'), years = root.querySelectorAll('.emp-y');
        var year = root.querySelector('.emp-year'), area = root.querySelector('.emp-area');
        var legend = root.querySelectorAll('.emp-legend li'), text = root.querySelector('.emp-text');
        var more = root.querySelector('.emp-more'), play = root.querySelector('.emp-play'), strip = root.querySelector('.emp-years');
        var lang = root.getAttribute('data-lang') || 'ru';
        // язык страницы карты: свой, а если у карты его нет - английский
        var mapLang = root.getAttribute('data-map-lang') || lang;
        // месяцы и вид даты: дату шага на языке без текстов в файле карты скрипт пишет сам из поля d
        var months = (root.getAttribute('data-months') || '').split(' '), dateFormat = root.getAttribute('data-date-format') || '';
        var current = years.length - 1, timer = null;
        var auto = !calm && 'IntersectionObserver' in window;   // карта сама пройдёт шаги от первого до последнего
        var picked = false;                     // читатель сам выбрал шаг, открыл описание или экскурсию: автопрогон не нужен
        var fresh = null;                       // свежие шаги, которые ждут конца прогона
        var settled = false, wantRun = false;   // автопрогон ждёт ответа сайта карты, но недолго
        // живая карта: адрес страницы карты, кадр всей картинки в метрах проекции (поле frame файла шагов)
        var panel = root.querySelector('.emp-panel'), liveUrl = root.getAttribute('data-live') || '';
        var liveEmbed = root.getAttribute('data-embed') || 'empire';   // режим главной на сайте карты
        var liveRect = rectOf(root.getAttribute('data-rect') || ''), liveFrame = null, liveReady = false, liveOrigin = '';
        var liveWait = false;                   // живую карту пробовали поставить, а кадра не было

        // Неразрывные пробелы в тексте шага: короткое слово не остаётся в конце строки, число не отрывается от слова
        // за ним, тире не начинает строку, составное слово и диапазон лет не рвутся по дефису. Слова не меняются.
        var NB_SHORT = /(^|[\s\u00a0(\u00ab\u201e\u201c"])([A-Za-z\u0400-\u04ff]{1,2}) (?=\S)/g;
        var NB_SHORT_LATIN = /(^|[\s\u00a0(\u00ab\u201e\u201c"])([A-Za-z\u00c0-\u024f]{1,2}) (?=\S)/g;   // польский, чешский: «że», «až»
        function nb(t) {
            if (lang === 'ru' || lang === 'uk') t = t.replace(NB_SHORT, '$1$2\u00a0').replace(NB_SHORT, '$1$2\u00a0');   // два прохода: короткие слова подряд
            else if (lang === 'pl' || lang === 'cs') t = t.replace(NB_SHORT_LATIN, '$1$2\u00a0').replace(NB_SHORT_LATIN, '$1$2\u00a0');
            return t.replace(/(\d) (?=[A-Za-z\u0400-\u04ff])/g, '$1\u00a0').replace(/ ([-\u2013\u2014]) /g, '\u00a0$1 ')
                    .replace(/([A-Za-z\u0400-\u04ff\d])-(?=[A-Za-z\u0400-\u04ff\d])/g, '$1-\u2060');
        }

        function show(i) {
            current = i;
            for (var k = 0; k < steps.length; k++) {
                steps[k].classList.toggle('on', k === i);
                years[k].setAttribute('aria-pressed', k === i ? 'true' : 'false');
            }
            var data = years[i].dataset;
            year.textContent = years[i].textContent;
            area.textContent = data.area;
            text.textContent = '';
            var date = document.createElement('b');
            date.textContent = nb(data.date) + '. ';
            text.appendChild(date);
            text.appendChild(document.createTextNode(nb(data.text)));
            // узкий экран: ряд лет прокручивается, выбранный год - по центру; страницу не двигаем
            if (strip.scrollWidth > strip.clientWidth) strip.scrollLeft = years[i].offsetLeft - strip.offsetLeft - (strip.clientWidth - years[i].offsetWidth) / 2;
            edges();
            livePost({ t: 'emp', op: 'step', i: i });
        }

        // край ряда лет затухает только там, где ряд продолжается
        function edges() {
            var rest = strip.scrollWidth - strip.clientWidth, x = strip.scrollLeft;
            strip.style.setProperty('--fl', x > 1 ? '28px' : '0px');
            strip.style.setProperty('--fr', rest - x > 1 ? '28px' : '0px');
        }

        function mark(running) {
            var label = running ? play.dataset.stop : play.dataset.play;
            play.classList.toggle('run', running);
            play.setAttribute('aria-label', label);
            play.title = label;
        }

        function stop() {
            wantRun = false;
            if (timer) { clearTimeout(timer); timer = null; }
            mark(false);
            if (fresh) setTimeout(apply, 0);   // после того, как обработчик покажет выбранный шаг
        }

        // Прогон: обычный шаг - секунда, переломные даты стоят дольше, около 50 шагов - около минуты.
        // Дату даёт поле d шага (data-d); от года задержка у последнего его шага. Мало шагов - ровный темп.
        var HOLD = ['1721', '1917', '1922', '1991', '2014', '2022-02-24'];
        function pause(i) {
            if (years.length <= 20) return 1300;
            var d = years[i].dataset.d || '', next = years[i + 1] ? years[i + 1].dataset.d || '' : '';
            for (var k = 0; k < HOLD.length; k++) {
                if (d.indexOf(HOLD[k]) === 0 && next.indexOf(HOLD[k]) !== 0) return 2500;
            }
            return 1000;
        }

        function start() {
            if (more.getAttribute('aria-expanded') === 'true') more.click();   // на прогоне описание не прочитать
            show(0);
            mark(true);
            timer = setTimeout(function next() {
                if (current >= years.length - 1) return stop();
                show(current + 1);
                if (current >= years.length - 1) return stop();
                timer = setTimeout(next, pause(current));
            }, pause(0));
        }

        // ---------- свежие шаги с сайта карты ----------
        function local(texts) { return (texts && (texts[lang] || (months.length === 12 && texts.en) || texts.ru)) || ''; }

        // дата шага: из файла карты на языке страницы, иначе - из поля d по месяцам и виду даты сайта
        function stepDate(s) {
            var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.d || '');
            if ((s.date && s.date[lang]) || !p || months.length !== 12 || !dateFormat) return local(s.date);
            return dateFormat.replace('{day}', String(+p[3])).replace('{month}', months[+p[2] - 1]).replace('{year}', p[1]);
        }

        // площадь: «16.96 million km²» файла карты - в виде языка страницы, если карта его не знает
        var areaFormat = root.getAttribute('data-area-format') || '';
        function stepArea(s) {
            var n = /^[\d.]+/.exec((s.area && s.area.en) || '');
            if ((s.area && s.area[lang]) || !n || !areaFormat) return local(s.area);
            return areaFormat.replace('{n}', n[0].replace('.', ','));
        }

        function str(v) { return typeof v === 'string'; }

        function valid(m) {
            if (!m || m.v !== FORMAT || !(m.w > 0) || !(m.h > 0) || !str(m.stamp)) return false;
            if (!str(m.land) || !m.land || !str(m.borders) || !str(m.grat) || !m.legend) return false;
            if (!m.steps || !(m.steps.length >= 2)) return false;
            for (var i = 0; i < m.steps.length; i++) {
                var s = m.steps[i];
                if (!s || !str(s.year) || !str(s.red) || !s.red || !str(s.pale) || !str(s.dots)) return false;
                if (!local(s.date) || !local(s.area)) return false;   // подписи шага (text) может не быть
            }
            return true;
        }

        function path(cls, d) {
            var p = document.createElementNS(SVG, 'path');
            p.setAttribute('class', cls);
            p.setAttribute('d', d);
            return p;
        }

        function redraw(m) {
            // число шагов прежнее - читатель остаётся на своём шаге, иначе на последнем
            var keep = m.steps.length === years.length ? current : m.steps.length - 1;
            var focused = strip.contains(document.activeElement), k;
            svg.setAttribute('viewBox', '0 0 ' + m.w + ' ' + m.h);
            root.querySelector('.emp-grat').setAttribute('d', m.grat);
            root.querySelector('.emp-land').setAttribute('d', m.land);
            bord.setAttribute('d', m.borders);
            for (k = 0; k < steps.length; k++) svg.removeChild(steps[k]);
            while (strip.firstChild) strip.removeChild(strip.firstChild);
            m.steps.forEach(function (s, i) {
                var g = document.createElementNS(SVG, 'g');
                g.setAttribute('class', i === keep ? 'emp-step on' : 'emp-step');   // без затухания и проявления
                if (s.pale) g.appendChild(path('emp-pale', s.pale));
                g.appendChild(path('emp-red', s.red));
                if (s.dots) { g.appendChild(path('emp-dot0', s.dots)); g.appendChild(path('emp-dot', s.dots)); }
                svg.insertBefore(g, bord);
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'emp-y';
                b.setAttribute('aria-pressed', 'false');
                b.setAttribute('data-area', stepArea(s));
                b.setAttribute('data-date', stepDate(s));
                b.setAttribute('data-text', local(s.text));
                b.setAttribute('data-d', s.d || s.year);   // дата шага: по ней шкала лет ставит шаг внутри года
                b.textContent = s.year;
                strip.appendChild(b);
            });
            strip.style.setProperty('--emp-n', m.steps.length);
            for (k = 0; k < legend.length; k++) {
                var words = m.legend[legend[k].getAttribute('data-k')], label = local(words);
                // знаки на языке, которого нет в файле карты, написала сборка: английскими их не заменять
                if (label && !(areaFormat && !words[lang])) {
                    while (legend[k].lastChild && legend[k].lastChild.nodeType === 3) legend[k].removeChild(legend[k].lastChild);
                    legend[k].appendChild(document.createTextNode(label));
                }
            }
            root.setAttribute('data-stamp', m.stamp);
            steps = root.querySelectorAll('.emp-step');
            years = root.querySelectorAll('.emp-y');
            frame();
            // кадр свежей картинки: нет его в файле - живая карта не ставится, остаётся картинка;
            // файл пришёл после попытки поставить живую карту без кадра (в странице кадра нет) - карта ставится сейчас
            liveRect = rectOf(m.frame && m.frame.rect);
            if (!liveRect) liveDrop();
            else if (liveWait) liveMake();
            else liveSize();
            show(keep);
            if (focused) years[keep].focus();
        }

        // Кадр широкой главной по контурам шагов: середина закрашенного и высота кадра без пустых полос сверху и снизу
        // (те же величины для записанной копии считает сборка, фильтр landing_map).
        function frame() {
            var box = svg.viewBox.baseVal, top = Infinity, bottom = -Infinity;
            for (var k = 0; k < steps.length; k++) {
                var b = steps[k].getBBox();
                if (!b.width && !b.height) continue;
                top = Math.min(top, b.y);
                bottom = Math.max(bottom, b.y + b.height);
            }
            if (!(bottom > top) || !(box.width > 0) || !(box.height > 0)) return;
            root.style.setProperty('--emp-mid', (50 * (top + bottom) / box.height).toFixed(2) + '%');
            root.style.setProperty('--emp-low', (Math.min(box.height, bottom - top + 50) / box.width).toFixed(4));
            root.style.setProperty('--emp-high', (Math.min(box.height, bottom - top + 102) / box.width).toFixed(4));
        }

        function apply() {
            if (!fresh || timer) return;
            var m = fresh;
            fresh = null;
            redraw(m);
        }

        // ответ пришёл или ждать больше нечего: можно начинать отложенный автопрогон
        function settle() {
            if (settled) return;
            settled = true;
            apply();
            if (wantRun) { wantRun = false; start(); }
            // живая карта - после загрузки страницы, чтобы не спорить с ней за сеть
            if (document.readyState === 'complete') liveMake(); else window.addEventListener('load', liveMake);
        }

        // ---------- живая карта поверх картинки ----------
        function liveTheme() {
            var t = document.documentElement.getAttribute('data-theme');
            if (t === 'light' || t === 'dark') return t;
            return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
        }

        // часть картинки, видимая в блоке, в метрах проекции: это кадр карты и предел её отъезда
        function liveView() {
            var p = panel.getBoundingClientRect(), s = svg.getBoundingClientRect();
            if (!liveRect || !(s.width > 0) || !(s.height > 0)) return null;
            var kx = (liveRect[2] - liveRect[0]) / s.width, ky = (liveRect[3] - liveRect[1]) / s.height;
            return [liveRect[0] + (p.left - s.left) * kx, liveRect[3] - (p.bottom - s.top) * ky,
                    liveRect[0] + (p.right - s.left) * kx, liveRect[3] - (p.top - s.top) * ky];
        }

        function livePost(m) {
            if (liveFrame && liveReady && liveFrame.contentWindow) liveFrame.contentWindow.postMessage(m, liveOrigin);
        }

        // Места блока поверх карты - год с площадью и кнопка «Полная карта» - в долях окна карты от левого
        // верхнего угла: названия стран карта под них не ставит. Запас по ширине - под строку площади, которая
        // на узком экране от шага к шагу меняет длину: места тогда не меняются при смене шага.
        var liveOver = [root.querySelector('.emp-readout'), root.querySelector('.emp-full--map')];
        function liveBusy() {
            var p = panel.getBoundingClientRect(), out = [];
            if (!(p.width > 0) || !(p.height > 0)) return out;
            for (var k = 0; k < liveOver.length; k++) {
                var r = liveOver[k] && liveOver[k].getBoundingClientRect();
                if (!r || !(r.width > 0) || !(r.height > 0)) continue;   // скрытая кнопка места не занимает
                var b = [(r.left - 12 - p.left) / p.width, (r.top - 6 - p.top) / p.height,
                         (r.right + 12 - p.left) / p.width, (r.bottom + 6 - p.top) / p.height];
                for (var j = 0; j < 4; j++) b[j] = Math.round(Math.min(1, Math.max(0, b[j])) * 1000) / 1000;
                if (b[2] > b[0] && b[3] > b[1]) out.push(b);
            }
            return out;
        }

        function liveSize() {
            var v = liveView();
            if (v) livePost({ t: 'emp', op: 'frame', rect: v, busy: liveBusy() });
        }

        function liveDrop() {
            if (liveFrame && liveFrame.parentNode) liveFrame.parentNode.removeChild(liveFrame);
            liveFrame = null;
            liveReady = false;
            root.classList.remove('emp--live');
        }

        function liveMake() {
            var saving = navigator.connection && navigator.connection.saveData;
            liveDrop();
            liveWait = false;
            if (!liveUrl || saving || !window.postMessage || !window.ResizeObserver) return;
            var v = liveView();
            if (!v) { liveWait = true; return; }   // кадра ещё нет: карта встанет, когда придёт свежий файл шагов
            var a = document.createElement('a');
            a.href = liveUrl;
            liveOrigin = a.protocol + '//' + a.host;
            liveFrame = document.createElement('iframe');
            liveFrame.className = 'emp-live';
            liveFrame.title = svg.getAttribute('aria-label') || '';
            liveFrame.setAttribute('referrerpolicy', 'no-referrer');
            for (var k = 0; k < 4; k++) v[k] = Math.round(v[k]);
            var busy = liveBusy();
            for (k = 0; k < busy.length; k++) busy[k] = busy[k].join(',');
            // язык карты - для подписей самой карты (русская версия - без ключа); названия стран от него не зависят
            liveFrame.src = liveUrl + '?embed=' + encodeURIComponent(liveEmbed) + '&bare=1' + (mapLang !== 'ru' ? '&lang=' + mapLang : '') +
                '&theme=' + liveTheme() + '&rect=' + v.join(',') + (busy.length ? '&busy=' + busy.join(';') : '');
            panel.insertBefore(liveFrame, svg.nextSibling);
        }

        window.addEventListener('message', function (e) {
            if (!liveFrame || e.source !== liveFrame.contentWindow || e.origin !== liveOrigin || !e.data || e.data.t !== 'emp') return;
            if (e.data.ev === 'ready') { liveReady = true; liveSize(); livePost({ t: 'emp', op: 'step', i: current }); }
            else if (e.data.ev === 'painted') { livePost({ t: 'emp', op: 'step', i: current }); root.classList.add('emp--live'); }
            else if (e.data.ev === 'error') liveDrop();   // карта не показалась: остаётся картинка
        });
        if (window.ResizeObserver) new ResizeObserver(liveSize).observe(panel);
        // смена темы: карта пересоздаётся в новых цветах, на это время видна картинка
        function liveRetheme() { if (liveFrame) liveMake(); }
        if (window.MutationObserver) new MutationObserver(liveRetheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        if (window.matchMedia) {
            var scheme = window.matchMedia('(prefers-color-scheme: dark)');
            if (scheme.addEventListener) scheme.addEventListener('change', liveRetheme);
        }

        play.addEventListener('click', function () { picked = true; if (timer) stop(); else start(); });
        strip.addEventListener('click', function (e) {
            var i = Array.prototype.indexOf.call(years, e.target);
            if (i < 0) return;
            picked = true;
            stop();
            show(i);
        });
        strip.addEventListener('keydown', function (e) {
            var d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
            if (!d || current + d < 0 || current + d >= years.length) return;
            picked = true;
            stop();
            show(current + d);
            years[current].focus();
            e.preventDefault();
        });
        strip.addEventListener('scroll', edges, { passive: true });
        window.addEventListener('resize', edges);
        more.addEventListener('click', function () {
            var open = more.getAttribute('aria-expanded') !== 'true';
            if (open) { picked = true; stop(); }
            more.setAttribute('aria-expanded', open ? 'true' : 'false');
            text.hidden = !open;
        });
        // экскурсия открывает подсказку поверх карты: прогон на паузу
        var tour = document.getElementById('tour-start');
        if (tour) tour.addEventListener('click', function () { picked = true; stop(); });

        show(auto ? 0 : current);

        var src = root.getAttribute('data-src');
        if (src && window.fetch) {
            var ctl = window.AbortController ? new AbortController() : null;
            setTimeout(settle, 1200);                                        // медленную сеть автопрогон не ждёт
            setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
            fetch(src, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl ? ctl.signal : undefined })
                .then(function (r) { return r.ok ? r.json() : null; })
                .then(function (m) {
                    if (valid(m) && m.stamp !== root.getAttribute('data-stamp')) { fresh = m; apply(); }
                    settle();
                })
                .catch(settle);
        } else {
            settle();
        }

        // один прогон сам, когда карта первый раз хотя бы наполовину на экране
        if (auto) {
            var seen = new IntersectionObserver(function (entries) {
                if (entries[0].isIntersecting) {
                    seen.disconnect();
                    setTimeout(function () { if (picked) return; if (settled) start(); else wantRun = true; }, 700);
                }
            }, { threshold: 0.4 });
            seen.observe(root.querySelector('.emp-panel'));
        }
    });
})();
