// Главная: одна шкала лет на карту и матрицу, переключатели народов, цвет ячеек матрицы.
// Данные - <script id="home-mx-data"> (сборка, generate_index_page): у техники - процедуры [год начала, год конца, народ, [акторы]],
// народы [ключ, имя, имя после «против»], полосы колонизаторов [имя, год начала, год конца, [акторы]], строки интерфейса.
// Шкала стоит под картой вместо ряда лет (landing-map.js хранит шаги в скрытых кнопках .emp-y и слушает их нажатия):
// конец промежутка - время карты с долей года, карта стоит на своей последней дате не позже него;
// матрица показывает технику, которую колонизатор применял против выбранных народов за промежуток.
// Техника против всех выбранных народов - сплошной красный, против части - бледный, без текста в базе - бледная ячейка.
// Ячейки в столбце стоят в этом же порядке; шкала и народы меняют только цвет, переставляет кнопка «Отсортировать» у легенды.
// У матрицы шкала прилипает под шапкой; на низком экране (телефон боком), пока на экране карта, - к низу окна.
(function () {
  const cfgEl = document.getElementById('home-mx-data'), fig = document.querySelector('figure.emp');
  const head = document.querySelector('#matrix-header'), mxWrap = document.querySelector('#matrix-enterprise');

  if (!cfgEl || !fig || !head || !mxWrap) return;
  let cfg;
  try { cfg = JSON.parse(cfgEl.textContent); } catch (e) { return; }
  const DATA = cfg.techniques || {}, BANDS = cfg.bands || [], PEOPLE = cfg.peoples || [], T = cfg.t || {};
  if (!BANDS.length || !PEOPLE.length) return;
  const fmt = (s, v) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);

  const N = BANDS.length, Y0 = BANDS[0][1], Y1 = BANDS[N - 1][2];
  // шкала: каждая полоса - равная доля бегунка, годы внутри полосы - равномерно
  const pos = y => { for (let i = 0; i < N; i++) { const [, a, b] = BANDS[i]; if (y <= b) return (i + (y - a) / (b - a)) / N * 100; } return 100; };
  const yearAtF = pct => { pct = Math.max(0, Math.min(100, pct)); const i = Math.min(N - 1, Math.floor(pct / 100 * N)); const f = pct / 100 * N - i; const [, a, b] = BANDS[i]; return a + f * (b - a); };
  const yearAt = pct => Math.round(yearAtF(pct));
  // конец промежутка: to - год для матрицы, toF - время карты (целый год - до его конца), toX - где стоит ручка
  const END = 0.9999;
  const st = {peoples: new Set(PEOPLE.map(x => x[0])), from: Y0, to: Y1, toF: Y1 + END, toX: Y1, band: null};
  const setTo = (y, exact, x) => {
    if (exact) { st.toF = Math.max(st.from, Math.min(Y1 + END, y)); st.to = Math.min(Y1, Math.floor(st.toF)); st.toX = x != null ? x : Math.min(Y1, st.toF); }
    else { st.to = st.toX = y; st.toF = y + END; }
  };
  const glyph = p => '<span class="cx-d" aria-hidden="true">' + PEOPLE.map(([q]) => '<i class="' + (q === p ? 'on' : '') + '"></i>').join('') + '</span>';

  const TIME = '<div class="cx-time"><div class="cx-row"><p class="cx-yrs"></p><span class="cx-mapat"></span></div>' +
      '<div class="cx-track" role="group" aria-label="' + esc(T.years || '') + '">' + BANDS.slice(1).map((b, i) => '<span class="cx-tick" style="left:' + (i + 1) * 100 / N + '%"></span>').join('') + '<span class="cx-fill"></span>' +
      '<span class="cx-th" data-k="from" role="slider" tabindex="0" aria-label="' + esc(T.from || '') + '" aria-valuemin="' + Y0 + '" aria-valuemax="' + Y1 + '"></span>' +
      '<span class="cx-th" data-k="to" role="slider" tabindex="0" aria-label="' + esc(T.to || '') + '" aria-valuemin="' + Y0 + '" aria-valuemax="' + Y1 + '"></span></div>' +
      '<div class="cx-bands">' + BANDS.map(([n, a, b], i) => '<button type="button" class="cx-b" data-i="' + i + '"><b>' + esc(n) + '</b><small>' + a + '–' + b + '</small></button>').join('') + '</div></div>';
  // над матрицей - народы и легенда
  const bar = document.createElement('div'); bar.className = 'cx';
  bar.innerHTML =
    '<div class="cx-peoples" role="group" aria-label="' + esc(T.peoples || '') + '">' + PEOPLE.map(([p, n]) => '<button type="button" class="cx-p" data-p="' + esc(p) + '"><span class="cx-ck"></span>' + glyph(p) + esc(n) + '</button>').join('') + '</div>' +
    '<p class="cx-key"><button type="button" class="cx-sort">' + esc(T.sort || '') + '</button></p>';
  head.appendChild(bar);
  // шкала - под картой, на месте ряда лет; кнопка показа карты по годам переезжает в неё
  const tl = document.createElement('div'); tl.className = 'cx cx-tl'; tl.innerHTML = TIME;
  const slot = document.createElement('div'); slot.className = 'cx-slot'; slot.appendChild(tl);
  fig.querySelector('.emp-foot').after(slot);
  const play = fig.querySelector('.emp-play');
  tl.querySelector('.cx-row').prepend(play);

  const $ = s => bar.querySelector(s) || tl.querySelector(s), $$ = s => [...new Set([...bar.querySelectorAll(s), ...tl.querySelectorAll(s)])];
  const track = $('.cx-track'), fill = $('.cx-fill'), th = {from: $('[data-k=from]'), to: $('[data-k=to]')};

  const idOf = href => { const m = (href || '').match(/techniques\/(T\d+)(?:\/(\d+))?/); return m ? m[1] + (m[2] ? '.' + m[2] : '') : null; };
  // у техники - и процедуры её подтехник
  const rowsOf = id => { let r = DATA[id] || []; if (!id.includes('.')) Object.keys(DATA).filter(k => k.startsWith(id + '.')).forEach(k => r = r.concat(DATA[k])); return r; };
  const cells = [...mxWrap.querySelectorAll('.dc-mx-t, .dc-mx-sub a')].map(a => {
    const id = idOf(a.getAttribute('href')); if (!id) return null;
    const d = document.createElement('span'); d.className = 'cx-d'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = PEOPLE.map(() => '<i></i>').join('');
    const sr = document.createElement('span'); sr.className = 'cx-sr'; a.append(d, sr);
    return {a, rows: rowsOf(id), d, sr};
  }).filter(Boolean);
  // dc.js переносит слова в ячейках заново (шрифты догрузились, сменилась ширина) и стирает их содержимое: точки ставятся обратно
  new MutationObserver(() => { for (const c of cells) if (!c.a.contains(c.d)) c.a.append(c.d, c.sr); })
    .observe(mxWrap, {subtree: true, childList: true});

  // порядок ячеек в столбце: против всех выбранных народов, против части, без текста; внутри группы - место из сборки
  // (data-i: техники по алфавиту, подтехники по номеру). Страница приходит уже в этом порядке для всех лет и народов.
  // Сам порядок не меняется, что бы читатель ни двигал: ячейки переставляет только кнопка у легенды, сразу, без движения.
  const lists = [...mxWrap.querySelectorAll('.dc-mx-list, .dc-mx-sub')];
  // сборка без мест (прежняя страница в кэше): место - порядок в странице
  for (const ul of lists) [...ul.children].forEach((li, i) => { if (li.dataset.i == null) li.dataset.i = i; });
  const rankOf = li => { const a = li.querySelector(':scope > a, :scope > .dc-mx-row > a'); return !a ? 3 : a.classList.contains('cx-all') ? 0 : a.classList.contains('cx-part') ? 1 : 2; };
  const inOrder = ul => [...ul.children].map(li => [rankOf(li), +li.dataset.i, li]).sort((p, q) => p[0] - q[0] || p[1] - q[1]).map(p => p[2]);
  const unsorted = ul => { const w = inOrder(ul); return [...ul.children].some((li, i) => li !== w[i]) ? w : null; };
  const sortBtn = bar.querySelector('.cx-sort');
  // кнопка бледная, пока ячейки уже стоят по порядку
  const sortState = () => sortBtn.setAttribute('aria-disabled', lists.some(unsorted) ? 'false' : 'true');
  sortBtn.addEventListener('click', () => {
    for (const ul of lists) { const w = unsorted(ul); if (w) ul.append(...w); }
    sortState();
  });

  // карта: её даты - риски на шкале; карта стоит на последней дате не позже конца промежутка
  const ys = () => [...fig.querySelectorAll('.emp-y')];
  const yrOf = b => parseInt(b.textContent, 10);
  // место даты на шкале - с долей года: у одного года бывает несколько дат карты
  const fy = b => { const m = (b.dataset.d || '').match(/^(\d{4})-(\d\d)-(\d\d)$/); if (!m) return yrOf(b);
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3]), a = Date.UTC(+m[1], 0, 1); return +m[1] + (t - a) / (Date.UTC(+m[1] + 1, 0, 1) - a); };
  const yearWord = y => fmt(T.year || '{y}', {y});
  const dateOf = b => b.dataset.date || yearWord(b.textContent);
  const mapStep = () => ys().findIndex(b => b.getAttribute('aria-pressed') === 'true');
  const stepFor = y => { let k = 0; ys().forEach((b, i) => { if (fy(b) <= y + 1e-9) k = i; }); return k; };
  // ручка на дате карты встаёт на её риску (близкие риски на шкале чуть разведены)
  let tickAt = {};
  const xOf = i => tickAt[i] != null ? yearAtF(tickAt[i]) : null;
  const now = document.createElement('span'); now.className = 'cx-now'; track.insertBefore(now, th.from);
  const marks = () => {
    track.querySelectorAll('.cx-m').forEach(m => m.remove());
    // риски не ближе 5 px друг к другу (8 px на сенсорном экране): 50 дат на телефоне не сливаются в гребёнку
    const W = track.clientWidth, coarse = matchMedia('(pointer: coarse)').matches, MIN = coarse ? 8 : 5;
    const all = ys().map((b, i) => ({b, i, x: pos(fy(b)) / 100 * W}));
    let pts;
    if (!coarse && all.length * MIN <= W) {
      // мышь: все даты карты, близкие риски расходятся на 5 px - каждую можно нажать
      for (let j = 1; j < all.length; j++) all[j].x = Math.max(all[j].x, all[j - 1].x + MIN);
      for (let j = all.length - 1; j >= 0; j--) all[j].x = Math.min(all[j].x, j === all.length - 1 ? W : all[j + 1].x - MIN);
      pts = all;
    } else { let last = -Infinity; pts = all.filter(p => { if (p.x - last < MIN) return false; last = p.x; return true; }); }
    tickAt = {};
    pts.forEach(({b, i, x}) => {
      tickAt[i] = W ? x / W * 100 : pos(fy(b));
      const m = document.createElement('span'); m.className = 'cx-m'; m.dataset.s = i; m.style.left = tickAt[i] + '%'; m.title = fmt(T.tick, {d: dateOf(b)}); track.insertBefore(m, fill);
    });
  };
  const syncMap = () => { const i = stepFor(st.toF), b = ys()[i]; if (b && mapStep() !== i) b.click(); };

  let keyHtml = null;
  function render() {
    const sel = PEOPLE.map(x => x[0]).filter(p => st.peoples.has(p)), band = st.band != null ? BANDS[st.band] : null;
    $$('.cx-p').forEach(b => b.setAttribute('aria-pressed', st.peoples.has(b.dataset.p)));
    $('.cx-yrs').innerHTML = st.from + '–' + st.to + (band ? '<span>' + esc(band[0]) + '</span>' : '');
    fill.style.left = pos(st.from) + '%'; fill.style.width = (pos(st.toX) - pos(st.from)) + '%';
    for (const k of ['from', 'to']) { th[k].style.left = pos(k === 'to' ? st.toX : st.from) + '%'; th[k].setAttribute('aria-valuenow', st[k]); th[k].setAttribute('aria-valuetext', yearWord(st[k])); }
    $$('.cx-b').forEach(b => { b.classList.toggle('in', st.band === +b.dataset.i); b.setAttribute('aria-pressed', st.band === +b.dataset.i); });
    th.from.setAttribute('aria-valuemax', st.to); th.to.setAttribute('aria-valuemin', st.from);
    const i = mapStep(), b = ys()[i];
    now.hidden = !b; if (b) now.style.left = (tickAt[i] != null ? tickAt[i] : pos(fy(b))) + '%';
    const ma = $('.cx-mapat'); ma.textContent = b ? fmt(T.mapat, {d: dateOf(b)}) : '';
    // дата словами не встала в строку с годами - остаётся год; не встал и он - строкой ниже, целиком
    const yr = $('.cx-yrs'); if (b && ma.offsetTop > yr.offsetTop + 4) ma.textContent = fmt(T.mapat, {d: yearWord(b.textContent)});
    if (b) th.to.setAttribute('aria-valuetext', yearWord(st.to) + ', ' + fmt(T.mapat, {d: dateOf(b)}));
    tl.classList.toggle('cx-has-band', !!band);
    // пункты легенды перерисовываются, только когда изменились: автоперевод браузера переводит новые узлы заново,
    // и на каждом шаге карты подписи мигали; кнопка сортировки остаётся последней в том же ряду
    const key = (sel.length > 1
      ? '<span><i class="cx-k cx-k-all"></i>' + esc(T.all2) + '</span><span><i class="cx-k cx-k-part"></i>' + esc(T.part) + '</span>'
      : '<span><i class="cx-k cx-k-all"></i>' + esc(T.all1) + '</span>') +
      '<span><i class="cx-k cx-k-none"></i>' + esc(T.none) + '</span>' +
      PEOPLE.filter(([p]) => st.peoples.has(p)).map(([p, n]) => '<span>' + glyph(p) + esc(n) + '</span>').join('');
    if (key !== keyHtml) {
      for (const x of $$('.cx-key > span')) x.parentNode.removeChild(x);
      sortBtn.insertAdjacentHTML('beforebegin', key); keyHtml = key;
    }
    const fits = r => band ? r[3].some(x => band[3].includes(x)) : (r[1] >= st.from && r[0] <= st.to);
    for (const c of cells) {
      const has = new Set(c.rows.filter(r => fits(r) && st.peoples.has(r[2])).map(r => r[2]));
      const k = has.size && has.size === sel.length ? 'all' : has.size ? 'part' : 'none';
      c.a.classList.remove('cx-all', 'cx-part', 'cx-none'); c.a.classList.add('cx-' + k);
      c.d.hidden = k === 'none';
      [...c.d.children].forEach((el, n) => { const p = PEOPLE[n][0]; el.className = !st.peoples.has(p) ? 'off' : has.has(p) ? 'on' : ''; });
      const sr = has.size ? ', ' + fmt(T.against, {list: PEOPLE.filter(([p]) => has.has(p)).map(x => x[2]).join(T.and || ', ')}) : '';
      if (sr !== c.text) c.sr.textContent = c.text = sr;
    }
    sortState();
  }

  let touched = false;
  // читатель взялся за шкалу или полосу - автопрогон карты останавливается
  const halt = () => { if (play && play.classList.contains('run')) play.click(); };
  $$('.cx-p').forEach(b => b.addEventListener('click', () => {
    const p = b.dataset.p;
    if (st.peoples.has(p)) { if (st.peoples.size > 1) st.peoples.delete(p); } else st.peoples.add(p);
    render();
  }));
  $$('.cx-b').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.i; touched = true; halt();
    if (st.band === i) { st.band = null; st.from = Y0; setTo(Y1); } else { st.band = i; st.from = BANDS[i][1]; setTo(BANDS[i][2]); }
    syncMap(); render();
  }));
  const setYear = (k, y, exact, x) => {
    touched = true; halt();
    y = Math.max(Y0, Math.min(exact ? Y1 + END : Y1, y));
    if (k === 'from') st.from = Math.min(Math.round(y), st.to); else setTo(Math.max(y, st.from), exact, x);
    st.band = null; th.from.classList.toggle('on-top', k === 'from'); th.to.classList.toggle('on-top', k === 'to'); syncMap(); render();
  };
  const pctOf = e => { const r = track.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
  let drag = null;
  for (const k of ['from', 'to']) {
    th[k].addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); drag = k; th[k].setPointerCapture(e.pointerId); th[k].focus(); });
    // конец промежутка тянется с долей года: карта проходит и даты внутри одного года
    th[k].addEventListener('pointermove', e => { if (drag !== k) return; if (k === 'to') setYear(k, yearAtF(pctOf(e)), true); else setYear(k, yearAt(pctOf(e))); });
    th[k].addEventListener('pointerup', () => { drag = null; });
    th[k].addEventListener('keydown', e => {
      const y = st[k];
      let n = null;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') n = y - 1;
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') n = y + 1;
      else if (e.key === 'PageDown') n = BANDS.map(b => b[1]).concat([Y1]).filter(v => v < y).pop() ?? Y0;
      else if (e.key === 'PageUp') n = BANDS.map(b => b[1]).concat([Y1]).find(v => v > y) ?? Y1;
      else if (e.key === 'Home') n = Y0; else if (e.key === 'End') n = Y1;
      // конец промежутка стрелками: по годам и по датам карты внутри года
      if (k === 'to' && e.key.startsWith('Arrow')) {
        const d = (e.key === 'ArrowRight' || e.key === 'ArrowUp') ? 1 : -1, bs = ys(), stops = [];
        // конец года - остановка только там, где у года нет своих дат карты: иначе шаг ничего не меняет
        const has = new Set(bs.map(yrOf));
        for (let v = Y0; v <= Y1; v++) if (!has.has(v)) stops.push([v + END, null]);
        bs.forEach((b, i) => stops.push([fy(b), i]));
        stops.sort((p, q) => p[0] - q[0]);
        const nx = d > 0 ? stops.find(p => p[0] > st.toF + 1e-6) : stops.slice().reverse().find(p => p[0] < st.toF - 1e-6 && p[0] >= st.from);
        e.preventDefault(); if (nx) setYear('to', nx[0], true, nx[1] != null ? xOf(nx[1]) : null); return;
      }
      if (n != null) { e.preventDefault(); setYear(k, n); }
    });
  }
  track.addEventListener('pointerdown', e => {
    if (e.target.classList.contains('cx-th')) return;
    const tick = e.target.classList.contains('cx-m') ? +e.target.dataset.s : -1;
    const yf = tick >= 0 ? fy(ys()[tick]) : yearAtF(pctOf(e));
    const k = yf < st.from ? 'from' : yf > st.toX ? 'to' : (yf - st.from <= st.toX - yf ? 'from' : 'to');
    // риска ставит карту ровно на свою дату, даже если в том же году есть дата позже
    if (k === 'to') setYear('to', yf, true, tick >= 0 ? xOf(tick) : null);
    else setYear(k, tick >= 0 ? yrOf(ys()[tick]) : Math.round(yf));
    drag = k; th[k].setPointerCapture(e.pointerId);
  });

  // карта сама прошла шаг (автопрогон, свежие шаги с сайта карты) - конец промежутка идёт за ней
  const strip = fig.querySelector('.emp-years');
  // автопрогон, который запустил не читатель, водит матрицу, только пока карта на экране; иначе карта сразу на последней дате
  const panel = fig.querySelector('.emp-panel'), hdr = document.querySelector('.dc-top'), root = document.documentElement;
  if (play) play.addEventListener('click', e => { if (e.isTrusted) touched = true; }, true);
  const calm = () => {
    if (touched) return;
    const r = panel.getBoundingClientRect(), top = hdr ? hdr.getBoundingClientRect().bottom : 0;
    if (r.bottom > top + 40 && r.top < innerHeight) return;
    if (play && play.classList.contains('run')) play.click();
    const all = ys(); if (all.length && mapStep() !== all.length - 1) all[all.length - 1].click();
  };
  new MutationObserver(recs => {
    if (recs.some(r => r.type === 'childList')) marks();
    calm();
    const i = mapStep(); if (i < 0) return;
    if (stepFor(st.toF) !== i) { const b = ys()[i]; if (st.from > yrOf(b)) st.from = Y0; setTo(fy(b), true, xOf(i)); st.band = null; }
    render();
  }).observe(strip, {subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed']});
  marks();
  const i0 = mapStep(); if (i0 >= 0) setTo(fy(ys()[i0]), true, xOf(i0));

  // у матрицы шкала прилипает под шапкой
  const mxs = document.querySelector('#matrix-section');
  let raf = 0;
  // телефон боком: карта занимает весь экран, шкала под ней за кадром - пока карта видна, шкала стоит у нижнего края окна.
  // Мерка - сама линия бегунка: шкала отлипает, когда линия на своём месте в странице целиком вошла в окно.
  // tOff - низ линии от верха шкалы на её месте, hs - высота прилипшей шкалы
  const low = matchMedia('(max-width: 719px), (max-height: 500px)');
  let hs = 44, tOff = 88;
  const stick = () => {
    raf = 0;
    const top = hdr ? Math.round(hdr.getBoundingClientRect().bottom) : 0, r = slot.getBoundingClientRect(), m = mxs.getBoundingClientRect(), p = panel.getBoundingClientRect();
    if (!tl.classList.contains('cx-stuck')) tOff = track.getBoundingClientRect().bottom - r.top;
    const onTop = r.top < top && m.bottom > top + 160;
    const onBot = !onTop && low.matches && r.top + tOff > innerHeight + 1 && p.bottom > top + 40 && p.top < innerHeight - hs;
    const on = onTop || onBot;
    calm();
    if (on !== tl.classList.contains('cx-stuck')) { slot.style.minHeight = on ? tl.offsetHeight + 'px' : ''; tl.classList.toggle('cx-stuck', on); }
    tl.classList.toggle('cx-bot', onBot);
    tl.style.top = onTop ? top + 'px' : ''; tl.style.paddingLeft = on ? r.left + 'px' : ''; tl.style.paddingRight = on ? (root.clientWidth - r.right) + 'px' : '';
    if (onBot) hs = tl.offsetHeight;
    root.style.setProperty('--cx-top', top + 'px'); root.style.setProperty('--cx-stuck-h', onTop ? tl.offsetHeight + 'px' : '0px');
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(stick); }, {passive: true});
  let mw = innerWidth;
  // поворот телефона: шкала на миг встаёт на своё место, чтобы заново измерить линию бегунка
  addEventListener('resize', () => { if (innerWidth !== mw) { mw = innerWidth; tl.classList.remove('cx-stuck', 'cx-bot'); slot.style.minHeight = ''; tl.style.top = tl.style.paddingLeft = tl.style.paddingRight = ''; marks(); } if (!raf) raf = requestAnimationFrame(stick); });
  // место шкалы меняется и без прокрутки: догрузились шрифты, картинка карты встала в блок, шапка сменила высоту
  const restick = () => { if (!raf) raf = requestAnimationFrame(stick); };
  if (window.ResizeObserver) { const ro = new ResizeObserver(restick); ro.observe(panel); if (hdr) ro.observe(hdr); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(restick);
  addEventListener('load', restick);
  stick();
  render();

  // подписи полос: по слогам - только слово шире строки, как в ячейках матрицы
  const pen = document.createElement('canvas').getContext('2d');
  const names = [...tl.querySelectorAll('.cx-b b')], txt = names.map(b => b.textContent);
  const fitBands = () => names.forEach((b, i) => {
    // мерка - колонка полосы без отступов, а не сама подпись; полосы скрыты (шкала прилипла) - мерить нечего
    const btn = b.parentNode, ps = getComputedStyle(btn), room = btn.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight) - 1;
    if (room <= 0) return;
    const cs = getComputedStyle(b);
    pen.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    b.innerHTML = txt[i].split(/(\s+)/).map(w => w.trim() && pen.measureText(w).width > room ? '<span class="cx-hy">' + esc(w) + '</span>' : esc(w)).join('');
  });
  fitBands();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitBands);
  // ширина полос сменилась (поворот, окно, шкала отлипла и полосы снова видны) - переносы заново
  const bandsEl = tl.querySelector('.cx-bands'); let bw = -1;
  if (window.ResizeObserver) new ResizeObserver(() => { const w = bandsEl.clientWidth; if (w && w !== bw) { bw = w; fitBands(); } }).observe(bandsEl);
  else addEventListener('resize', fitBands);
})();
