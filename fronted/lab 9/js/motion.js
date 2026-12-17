/* motion.js — единая анимационная концепция (ЛР №7, необязательное улучшение).
   Имитация SPA: шапка остаётся на месте, при переходе по внутренней ссылке
   содержимое плавно уходит (класс is-leaving), затем открывается новая страница,
   где содержимое плавно появляется (CSS-анимации). Работает и с file://.
   Без скрипта и при prefers-reduced-motion ссылки работают обычным образом. */
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // возврат кнопкой «Назад» (bfcache): снять состояние «уходит»
  window.addEventListener('pageshow', function () {
    document.body.classList.remove('is-leaving');
  });

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;

    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    if (url.protocol !== location.protocol || url.host !== location.host) return;       // внешние и mailto/tel
    if (url.pathname === location.pathname && url.search === location.search) return;   // якорь на этой же странице
    if (!/\.html?$/i.test(url.pathname) && !/\/$/.test(url.pathname)) return;           // только страницы сайта

    e.preventDefault();
    document.body.classList.add('is-leaving');
    setTimeout(function () { location.href = a.href; }, 260);
  });
})();
