/* tables.js — сортировка и фильтрация таблиц (ЛР №6, необязательное улучшение).
   Без скрипта таблицы остаются обычными и полностью читаемыми. */
(function () {
  'use strict';

  function cellValue(row, idx, type) {
    var td = row.children[idx];
    var v = td.getAttribute('data-sort') || td.textContent.trim();
    return type === 'num' ? parseFloat(String(v).replace(',', '.')) : v.toLowerCase();
  }

  document.querySelectorAll('table[data-sortable]').forEach(function (table) {
    var tbody = table.tBodies[0];
    table.querySelectorAll('th .sort-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var th = btn.closest('th');
        var idx = Array.prototype.indexOf.call(th.parentNode.children, th);
        var dir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
        table.querySelectorAll('th[aria-sort]').forEach(function (h) { h.setAttribute('aria-sort', 'none'); });
        th.setAttribute('aria-sort', dir);
        var type = btn.getAttribute('data-type');
        var rows = Array.prototype.slice.call(tbody.rows);
        rows.sort(function (a, b) {
          var x = cellValue(a, idx, type), y = cellValue(b, idx, type);
          var r = type === 'num' ? x - y : String(x).localeCompare(String(y), 'ru');
          return dir === 'ascending' ? r : -r;
        });
        rows.forEach(function (r) { tbody.appendChild(r); });
      });
    });
  });

  function applyFilter(id) {
    var table = document.getElementById(id);
    if (!table) return;
    var q = document.querySelector('[data-filter-for="' + id + '"]');
    var st = document.querySelector('[data-filter-status-for="' + id + '"]');
    var text = q ? q.value.trim().toLowerCase() : '';
    var status = st ? st.value : '';
    var shown = 0;
    Array.prototype.forEach.call(table.tBodies[0].rows, function (row) {
      var ok = row.textContent.toLowerCase().indexOf(text) !== -1 &&
               (!status || row.textContent.indexOf(status) !== -1);
      row.hidden = !ok;
      if (ok) shown++;
    });
    var cnt = document.querySelector('[data-count="' + id + '"]');
    if (cnt) cnt.textContent = shown;
  }

  document.querySelectorAll('[data-filter-for],[data-filter-status-for]').forEach(function (el) {
    var id = el.getAttribute('data-filter-for') || el.getAttribute('data-filter-status-for');
    el.addEventListener('input', function () { applyFilter(id); });
  });
})();
