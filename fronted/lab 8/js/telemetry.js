/* telemetry.js — «живая» телеметрия на схеме СПС (ЛР №7, sps.html).
   Имитирует поток данных: значения меняются раз в 2 секунды, состояние
   (Норма / Предупреждение / Тревога) вычисляется по порогам, а CSS-анимации
   показывают изменение значения, заполнение шкалы и пульсацию индикатора.
   Порог тревоги температуры берётся из поля «Порог тревоги» формы настроек. */
(function () {
  'use strict';
  var root = document.getElementById('viz');
  if (!root) return;

  var LABEL = { ok: 'Норма', warn: 'Предупреждение', error: 'Тревога' };
  var CLASS = { ok: 'status-ok', warn: 'status-warn', error: 'status-error' };

  // mean — «нормальное» значение, step — шаг случайного блуждания
  var metrics = [
    { id: 'temp',     name: 'Температура', min: 0,  max: 100, warn: 70,   alarm: 80,   mean: 45.2,  step: 2.5,  digits: 1, value: 45.2 },
    { id: 'pressure', name: 'Давление',    min: 80, max: 130, warn: 110,  alarm: 120,  mean: 101.3, step: 1.2,  digits: 1, value: 101.3 },
    { id: 'voltage',  name: 'Напряжение',  min: 0,  max: 5,   warn: 3.6,  alarm: 4.2,  mean: 3.28,  step: 0.05, digits: 2, value: 3.28 },
    { id: 'vibration',name: 'Вибрация',    min: 0,  max: 0.2, warn: 0.08, alarm: 0.12, mean: 0.02,  step: 0.01, digits: 2, value: 0.02 }
  ];

  var announce = document.getElementById('live-announce');
  var tempMetric = metrics[0];
  var thresholdInput = document.getElementById('threshold');

  function syncThreshold() {
    var v = thresholdInput ? parseFloat(thresholdInput.value) : NaN;
    tempMetric.alarm = isNaN(v) ? 80 : v;
    tempMetric.warn = tempMetric.alarm - 10;
  }
  if (thresholdInput) thresholdInput.addEventListener('input', function () { syncThreshold(); render(false); });
  syncThreshold();

  function stateOf(m) { return m.value >= m.alarm ? 'error' : (m.value >= m.warn ? 'warn' : 'ok'); }
  function fmt(m) { return m.value.toFixed(m.digits).replace('.', ','); }

  function render(animate) {
    metrics.forEach(function (m) {
      var tile = root.querySelector('[data-metric="' + m.id + '"]');
      if (!tile) return;
      var st = stateOf(m);
      var valueEl = tile.querySelector('.metric-value');
      var badge = tile.querySelector('.status');
      var text = fmt(m);
      var level = Math.max(0, Math.min(1, (m.value - m.min) / (m.max - m.min)));

      if (valueEl.textContent !== text) {
        valueEl.textContent = text;
        if (animate) {                         // перезапуск анимации value-update
          valueEl.classList.remove('value-changed');
          void valueEl.offsetWidth;
          valueEl.classList.add('value-changed');
        }
      }
      tile.style.setProperty('--level', level.toFixed(3));
      if (tile.getAttribute('data-state') !== st) {
        tile.setAttribute('data-state', st);
        badge.className = 'status ' + CLASS[st];
        badge.textContent = LABEL[st];
        if (animate && announce) announce.textContent = m.name + ': ' + LABEL[st].toLowerCase() + ', ' + text;
      }
    });
  }

  function tick() {
    metrics.forEach(function (m) {
      var pull = (m.mean - m.value) * 0.18;                   // возврат к норме
      var noise = (Math.random() - 0.5) * 2 * m.step;
      m.value += pull + noise;
      if (Math.random() < 0.04) m.value = m.alarm + Math.random() * (m.max - m.alarm) * 0.5;  // редкий выброс
      m.value = Math.max(m.min, Math.min(m.max, m.value));
    });
    render(true);
  }

  var timer = null;
  function start() { if (!timer) timer = setInterval(tick, 2000); }
  function stop() { clearInterval(timer); timer = null; }

  // кнопка паузы (WCAG 2.2.2): останавливает и CSS-анимации, и обновление данных
  var toggle = document.getElementById('scheme-toggle');
  if (toggle) toggle.addEventListener('click', function () {
    var paused = root.hasAttribute('data-paused');
    if (paused) { root.removeAttribute('data-paused'); start(); } else { root.setAttribute('data-paused', ''); stop(); }
    toggle.setAttribute('aria-pressed', String(!paused));
    toggle.textContent = paused ? 'Пауза анимации' : 'Продолжить анимацию';
  });

  // демонстрация тревоги по кнопке
  var sim = document.getElementById('sim-alarm');
  if (sim) sim.addEventListener('click', function () {
    tempMetric.value = Math.min(tempMetric.max, tempMetric.alarm + 7.5);
    render(true);
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop(); else if (!root.hasAttribute('data-paused')) start();
  });

  render(false);
  start();
})();
