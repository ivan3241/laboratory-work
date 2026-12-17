/* forms.js — необязательное улучшение форм (ЛР №6).
   Страницы работают и без скрипта: валидацию выполняет браузер (HTML5). */
(function () {
  'use strict';

  // Счётчик символов для textarea[data-counter="id"]
  document.querySelectorAll('textarea[data-counter]').forEach(function (ta) {
    var out = document.getElementById(ta.getAttribute('data-counter'));
    if (!out) return;
    var upd = function () { out.textContent = ta.value.length; };
    ta.addEventListener('input', upd);
    upd();
  });

  // Совпадение паролей: input[data-match="id"]
  document.querySelectorAll('input[data-match]').forEach(function (el) {
    var src = document.getElementById(el.getAttribute('data-match'));
    if (!src) return;
    var check = function () {
      el.setCustomValidity(el.value && el.value !== src.value ? 'Пароли не совпадают' : '');
    };
    el.addEventListener('input', check);
    src.addEventListener('input', check);
  });

  // Демонстрационная отправка: сервера нет, поэтому после успешной проверки
  // отменяем переход и показываем сообщение.
  document.querySelectorAll('form[data-demo]').forEach(function (form) {
    var status = form.querySelector('.form-status');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (status) {
        status.textContent = 'Форма заполнена верно. Данные не отправляются: это учебная демонстрация.';
        status.classList.add('ok');
      }
    });
    form.addEventListener('reset', function () {
      if (status) { status.textContent = ''; status.classList.remove('ok'); }
      var c = form.querySelector('textarea[data-counter]');
      if (c) setTimeout(function () { c.dispatchEvent(new Event('input')); }, 0);
    });
  });
})();
