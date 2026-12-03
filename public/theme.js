/*!
 * Переключатель тем для экосистемы nmchv.ru
 * (nmchv.ru · wiki.nmchv.ru · geotrainer.nmchv.ru).
 *
 * Темы: 'dark' (по умолчанию), 'light' и 'korean' (только на главном сайте nmchv.ru).
 * Кнопка переключает по кругу: тёмная → светлая → корейская → тёмная.
 * Старые копии файла на wiki. и geotrainer. значение 'korean' не знают и игнорируют —
 * там остаётся своя светлая/тёмная тема, так что ничего не ломается.
 *
 * Файл лежит во всех трёх проектах. Подключается в <head>
 * синхронным <script src="…/theme.js"></script> — так тема выставляется
 * до первой отрисовки и страница не «мигает».
 *
 * Выбор посетителя хранится в cookie на домене .nmchv.ru (общий для всех
 * поддоменов) и дублируется в localStorage. Пока выбора нет — открывается
 * тёмная тема (настройки системы не учитываются).
 *
 * Кнопка — любой элемент с атрибутом data-theme-toggle. Обработчик
 * делегированный, поэтому работает и для кнопок, которые рисует JavaScript.
 */
(function () {
  'use strict';

  var KEY = 'nmchv-theme';
  var DEFAULT = 'dark';                  // 'system' | 'dark' | 'light' | 'korean'
  var ORDER = ['dark', 'light', 'korean']; // порядок переключения кнопкой
  var COLORS = { dark: '#08090b', light: '#f5f7fa', korean: '#f6f0df' }; // для <meta name="theme-color">
  var ICONS = { korean: '/favicon-korean.svg' };  // значок вкладки; для остальных тем — /favicon.svg
  var LABELS = {                                  // подпись кнопки = на какую тему она переключит
    ru: { light: 'Включить светлую тему', dark: 'Включить тёмную тему', korean: 'Включить корейскую тему' },
    en: { light: 'Switch to light theme', dark: 'Switch to dark theme', korean: 'Switch to Korean theme' }
  };

  function valid(v) { return ORDER.indexOf(v) !== -1; }
  function nextOf(theme) { return ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length]; }

  var root = document.documentElement;
  var query = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function readCookie() {
    var m = document.cookie.match(new RegExp('(?:^|; )' + KEY + '=(light|dark|korean)'));
    return m ? m[1] : null;
  }

  function stored() {
    var v = readCookie();
    if (!v) {
      try { v = localStorage.getItem(KEY); } catch (e) { v = null; }
    }
    return valid(v) ? v : null;
  }

  function save(v) {
    var host = location.hostname;
    var shared = /(^|\.)nmchv\.ru$/.test(host) ? '; Domain=.nmchv.ru' : '';
    var secure = location.protocol === 'https:' ? '; Secure' : '';
    try {
      document.cookie = KEY + '=' + v + shared + '; Path=/; Max-Age=31536000; SameSite=Lax' + secure;
    } catch (e) { /* cookie недоступна — останется localStorage */ }
    try { localStorage.setItem(KEY, v); } catch (e) { /* приватный режим */ }
  }

  function systemTheme() {
    return query && query.matches ? 'light' : 'dark';
  }

  function resolve() {
    return stored() || (valid(DEFAULT) ? DEFAULT : systemTheme());
  }

  function labelFor(btn, theme) {
    var next = nextOf(theme);
    var custom = btn.getAttribute('data-label-' + next);
    if (custom) return custom;
    var lang = (root.getAttribute('lang') || 'ru').slice(0, 2).toLowerCase();
    return (LABELS[lang] || LABELS.en)[next];
  }

  function syncButtons(theme) {
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < buttons.length; i++) {
      var label = labelFor(buttons[i], theme);
      buttons[i].setAttribute('aria-label', label);
      buttons[i].setAttribute('title', label);
    }
  }

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', COLORS[theme]);
    var icon = document.querySelector('link[rel="icon"]');
    if (icon) icon.setAttribute('href', ICONS[theme] || '/favicon.svg');
    syncButtons(theme);
    try {
      window.dispatchEvent(new CustomEvent('nmchv:themechange', { detail: { theme: theme } }));
    } catch (e) { /* старые браузеры */ }
  }

  var animTimer;
  var transition = null;
  function set(theme, animate) {
    if (!valid(theme)) return;
    save(theme);
    var calm = reduceMotion && reduceMotion.matches;
    // Плавная смена: браузер делает снимок старой темы и растворяет его поверх новой
    // на видеокарте — без пересчёта переходов у каждого элемента страницы.
    if (animate && !calm && typeof document.startViewTransition === 'function') {
      if (transition) { try { transition.skipTransition(); } catch (e) { /* уже завершён */ } }
      try {
        var vt = document.startViewTransition(function () { apply(theme); });
        transition = vt;
        vt.finished.then(function () { if (transition === vt) transition = null; }, function () { if (transition === vt) transition = null; });
        return;
      } catch (e) { transition = null; /* старый движок — ниже обычный путь */ }
    }
    // Запасной вариант для браузеров без View Transitions: короткие CSS-переходы цветов.
    if (animate && !calm) {
      root.classList.add('theme-anim');
      clearTimeout(animTimer);
      animTimer = setTimeout(function () { root.classList.remove('theme-anim'); }, 400);
    }
    apply(theme);
  }

  function toggle() {
    set(nextOf(root.getAttribute('data-theme')), true);
  }

  // 1. Тема выставляется сразу, до отрисовки страницы.
  apply(resolve());

  // 2. Кнопки подписываем, когда документ готов; клики ловим делегированием.
  document.addEventListener('DOMContentLoaded', function () { syncButtons(root.getAttribute('data-theme')); });
  document.addEventListener('click', function (e) {
    var el = e.target;
    var btn = el && el.closest ? el.closest('[data-theme-toggle]') : null;
    if (btn) { e.preventDefault(); toggle(); }
  });

  // 3. Пока посетитель сам ничего не выбрал — следуем за системной темой.
  if (query) {
    var onSystem = function () { if (!stored() && !valid(DEFAULT)) apply(systemTheme()); };
    if (query.addEventListener) query.addEventListener('change', onSystem);
    else if (query.addListener) query.addListener(onSystem);
  }

  // 4. Синхронизация между вкладками и при возврате на вкладку (cookie общая для поддоменов).
  window.addEventListener('storage', function (e) {
    if (e.key === KEY && valid(e.newValue)) apply(e.newValue);
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    var v = stored();
    if (v && v !== root.getAttribute('data-theme')) apply(v);
  });

  window.NmchvTheme = {
    get: function () { return root.getAttribute('data-theme'); },
    set: function (t) { set(t, true); },
    toggle: toggle,
    refresh: function () { syncButtons(root.getAttribute('data-theme')); } // перечитать подписи кнопок (после смены языка)
  };
})();
