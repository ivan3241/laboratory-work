/* script.js — Лабораторная работа №8. Основы JavaScript: DOM и события.
   Один файл подключён ко всем страницам. Каждый модуль запускается только там,
   где на странице есть нужные элементы, поэтому на остальных страницах ошибок нет.
   Без JavaScript сайт остаётся рабочим: контент и формы доступны, пропадает лишь интерактив. */
(function () {
  'use strict';

  /* =====================================================================
     0. Утилиты
     ===================================================================== */
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  /** Создаёт элемент с классом и текстом (textContent, а не innerHTML — защита от XSS). */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /** Обёртка над localStorage: JSON + защита от ошибок (приватный режим, запрет хранилища). */
  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (err) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* хранилище недоступно */ }
    }
  };

  const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n, digits = 2) => n.toFixed(digits).replace('.', ',');

  /* =====================================================================
     1. Валидация форм: сообщения об ошибках под полями
     ===================================================================== */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const PERSON_RE = /^[A-Za-zА-Яа-яЁё\s-]{2,60}$/;

  /** Показывает или убирает ошибку под полем. Возвращает true, если поле корректно. */
  function setError(input, message) {
    const field = input.closest('.field') || input.parentElement;
    let box = $('.error', field);
    if (!box) {                                    // у некоторых полей блока ошибки в разметке нет — создаём
      box = el('p', 'error');
      field.appendChild(box);
    }
    if (!box.id) box.id = (input.id || input.name) + '-error';
    box.textContent = message;
    field.classList.toggle('is-invalid', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (message) input.setAttribute('aria-describedby', box.id);
    else input.removeAttribute('aria-describedby');
    return !message;
  }

  /**
   * Подключает валидацию к форме.
   * rules — объект «имя поля → функция(input) → текст ошибки или пустая строка».
   * onValid вызывается, только если все поля прошли проверку.
   */
  function attachValidation(form, rules, onValid) {
    form.noValidate = true;                         // отключаем стандартные «облачка» браузера
    const status = $('.form-status', form);
    const names = Object.keys(rules);
    const check = (input) => setError(input, rules[input.name](input));

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      let firstInvalid = null;
      names.forEach((name) => {
        const input = form.elements[name];
        if (input && !check(input) && !firstInvalid) firstInvalid = input;
      });
      if (firstInvalid) {
        firstInvalid.focus();
        if (status) { status.textContent = 'Исправьте ошибки в форме.'; status.classList.remove('ok'); }
        return;
      }
      onValid(form, status);
    });

    // проверка при уходе из поля — только для заполненных полей (пустое поле не ругаем, пока не нажата «Отправить»;
    // иначе сообщение об ошибке сдвигает вёрстку прямо во время клика по другому элементу)
    form.addEventListener('focusout', (event) => {
      const input = event.target;
      if (rules[input.name] && input.type !== 'checkbox' && input.value.trim() !== '') check(input);
    });
    // «живое» исправление уже найденной ошибки
    const live = (event) => {
      const input = event.target;
      if (rules[input.name] && (input.closest('.field') || input).classList.contains('is-invalid')) check(input);
    };
    form.addEventListener('input', live);
    form.addEventListener('change', live);

    form.addEventListener('reset', () => {          // очистка ошибок и статуса
      names.forEach((name) => { if (form.elements[name]) setError(form.elements[name], ''); });
      if (status) { status.textContent = ''; status.classList.remove('ok'); }
    });
  }

  function showStatus(status, text) {
    if (!status) return;
    status.textContent = text;
    status.classList.add('ok');
  }

  /* =====================================================================
     2. Все страницы: тёмная тема, часы в подвале, анимация при скролле
     ===================================================================== */
  function initTheme() {
    const button = $('#theme-toggle');
    if (!button) return;
    const text = $('.theme-text', button);

    function apply(dark) {
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';   // токены тёмной темы из style.css
      document.body.classList.toggle('dark-theme', dark);                 // класс на body — как в задании
      button.setAttribute('aria-pressed', String(dark));
      text.textContent = dark ? 'Светлая тема' : 'Тёмная тема';
    }

    let dark = false;
    try { dark = localStorage.getItem('theme') === 'dark'; } catch (err) { /* нет хранилища */ }
    apply(dark);

    button.addEventListener('click', () => {
      dark = !document.body.classList.contains('dark-theme');
      apply(dark);
      try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (err) { /* ignore */ }
    });
  }

  function initClock() {
    const clock = $('#clock');
    if (!clock) return;
    function tick() {
      const now = new Date();
      clock.textContent = now.toLocaleString('ru-RU', {
        weekday: 'short', day: 'numeric', month: 'long',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
      clock.dateTime = now.toISOString();
    }
    tick();
    setInterval(tick, 1000);                        // обновление каждую секунду
  }

  /** Появление элементов при прокрутке (Intersection Observer API). */
  function initScrollReveal() {
    if (REDUCED_MOTION || !('IntersectionObserver' in window)) return;
    const candidates = $$('main .card, main table, main fieldset, main blockquote, main .slider, main .map-wrap, main .todo-list, main .relations')
      .filter((node) => !node.closest('#viz') && !node.closest('[hidden]'));
    const below = candidates.filter((node) => node.getBoundingClientRect().top > window.innerHeight);  // то, что уже на экране, не прячем

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const node = entry.target;
        node.classList.add('is-visible');
        observer.unobserve(node);
        setTimeout(() => node.classList.remove('reveal', 'is-visible'), 700);   // после показа возвращаем обычные стили
      });
    }, { threshold: 0.12 });

    below.forEach((node) => { node.classList.add('reveal'); observer.observe(node); });
  }

  /* =====================================================================
     3. Универсальный переключатель видимости (кнопка «показать / скрыть»)
     ===================================================================== */
  function initToggle(buttonSel, targetSel, labelShow, labelHide, startHidden) {
    const button = $(buttonSel);
    const target = $(targetSel);
    if (!button || !target) return;
    function setHidden(hidden) {
      target.classList.toggle('hidden', hidden);
      button.setAttribute('aria-expanded', String(!hidden));
      button.textContent = hidden ? labelShow : labelHide;
    }
    setHidden(startHidden);
    button.addEventListener('click', () => setHidden(!target.classList.contains('hidden')));
  }

  /* =====================================================================
     4. Главная: приветствие (модальное окно), форма обратной связи, слайдер
     ===================================================================== */
  function initGreeting() {
    const button = $('#greet-button');
    const dialog = $('#greet-dialog');
    if (!button || !dialog) return;

    /** Приветствие зависит от времени суток (условные конструкции if / else if). */
    function greetingText() {
      const hour = new Date().getHours();
      let part;
      if (hour >= 5 && hour < 12) part = 'Доброе утро';
      else if (hour >= 12 && hour < 18) part = 'Добрый день';
      else if (hour >= 18 && hour < 23) part = 'Добрый вечер';
      else part = 'Доброй ночи';
      return part + '! Добро пожаловать на личный сайт Ивана Попкова.';
    }

    button.addEventListener('click', () => {
      $('#greet-text').textContent = greetingText();
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else alert(greetingText());                  // запасной вариант для старых браузеров
    });
    $('#greet-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });  // клик по затемнению
  }

  function initFeedbackForm() {
    const form = $('#feedback-form');
    if (!form) return;

    const rules = {
      name(input) {
        const v = input.value.trim();
        if (!v) return 'Введите имя.';
        if (!PERSON_RE.test(v)) return 'Только буквы, пробел и дефис (от 2 до 60 символов).';
        return '';
      },
      email(input) {
        const v = input.value.trim();
        if (!v) return 'Введите адрес электронной почты.';
        if (!EMAIL_RE.test(v)) return 'Введите корректный адрес, например name@example.com.';
        return '';
      },
      subject(input) {
        const v = input.value.trim();
        if (!v) return 'Укажите тему сообщения.';
        if (v.length < 3) return 'Тема не короче 3 символов.';
        if (v.length > 100) return 'Тема не длиннее 100 символов.';
        return '';
      },
      message(input) {
        const n = input.value.trim().length;
        if (!n) return 'Введите сообщение.';
        if (n < 10) return 'Сообщение не короче 10 символов (сейчас ' + n + ').';
        if (n > 500) return 'Сообщение не длиннее 500 символов.';
        return '';
      },
      agree(input) { return input.checked ? '' : 'Необходимо согласие на обработку данных.'; }
    };

    attachValidation(form, rules, (f, status) => {
      const message = 'Спасибо, ' + f.elements.name.value.trim() + '! Форма заполнена верно. Данные не отправляются: это учебная демонстрация.';
      f.reset();                                    // reset очищает и статус, поэтому сообщение выводим после него
      showStatus(status, message);
    });
    form.addEventListener('reset', () => {
      const area = form.elements.message;
      setTimeout(() => area.dispatchEvent(new Event('input')), 0);
    });
  }

  /** Карусель: массив слайдов, кнопки, точки, стрелки клавиатуры. */
  function initSlider() {
    const root = $('#slider');
    if (!root) return;
    const slides = [
      { src: 'images/logo.svg', alt: 'Логотип личного сайта', caption: 'Логотип сайта' },
      { src: 'images/hobbies-960.jpg', alt: 'Четыре карточки увлечений', caption: 'Мои увлечения' },
      { src: 'images/foto-640.jpg', alt: 'Фото студента Ивана Попкова', caption: 'Обо мне' },
      { src: 'images/friends.svg', alt: 'Четыре друга', caption: 'Друзья' },
      { src: 'images/group.svg', alt: 'Студенты группы ПИЖ-б-о-26-2', caption: 'Моя группа' }
    ];
    const img = $('#slider-img');
    const caption = $('#slider-caption');
    const counter = $('#slider-counter');
    const dots = $('#slider-dots');
    let index = 0;

    slides.forEach((slide, i) => {                  // точки-индикаторы создаём из массива
      const dot = el('button', 'slider-dot');
      dot.type = 'button';
      dot.setAttribute('aria-label', 'Слайд ' + (i + 1) + ': ' + slide.caption);
      dot.addEventListener('click', () => show(i));
      dots.appendChild(dot);
    });

    function show(next) {
      index = (next + slides.length) % slides.length;     // зацикливание
      const slide = slides[index];
      img.classList.add('is-fading');                      // плавная смена: 0.3 с (как в прототипе)
      setTimeout(() => {
        img.src = slide.src;
        img.alt = slide.alt;
        caption.textContent = slide.caption;
        img.classList.remove('is-fading');
      }, REDUCED_MOTION ? 0 : 200);
      counter.textContent = (index + 1) + ' / ' + slides.length;
      $$('.slider-dot', dots).forEach((dot, i) => dot.setAttribute('aria-current', String(i === index)));
    }

    $('#slider-prev').addEventListener('click', () => show(index - 1));
    $('#slider-next').addEventListener('click', () => show(index + 1));
    root.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') { event.preventDefault(); show(index - 1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); show(index + 1); }
    });
    show(0);
  }

  /* =====================================================================
     5. «Обо мне»: подробности и интерактивная карта
     ===================================================================== */
  const MAP = { lonMin: 41.0, lonMax: 43.8, latMin: 44.6, latMax: 46.2 };   // условные границы карты
  const MAP_SEED = [
    { name: 'Ставрополь', x: 34.6, y: 72.5 },
    { name: 'село Дивное', x: 83.9, y: 18.1 }
  ];

  function initMap() {
    const area = $('#map-area');
    if (!area) return;
    const output = $('#map-coords');
    const list = $('#map-list');
    let markers = store.get('map-markers', null) || MAP_SEED.map((m) => Object.assign({}, m));
    let selected = null;                                     // индекс выбранной метки

    const toCoords = (m) => ({
      lat: MAP.latMax - (m.y / 100) * (MAP.latMax - MAP.latMin),
      lon: MAP.lonMin + (m.x / 100) * (MAP.lonMax - MAP.lonMin)
    });
    const describe = (m) => {
      const c = toCoords(m);
      return fmt(c.lat) + '° с. ш., ' + fmt(c.lon) + '° в. д. (x ' + fmt(m.x, 1) + '%, y ' + fmt(m.y, 1) + '%)';
    };
    const clamp = (v) => Math.max(0, Math.min(100, v));

    function render() {
      $$('.map-marker', area).forEach((node) => node.remove());
      list.textContent = '';
      markers.forEach((m, i) => {
        const pin = el('button', 'map-marker');
        pin.type = 'button';
        pin.style.left = m.x + '%';
        pin.style.top = m.y + '%';
        pin.title = m.name + ': ' + describe(m);
        pin.setAttribute('aria-label', 'Метка ' + (i + 1) + ': ' + m.name);
        pin.setAttribute('aria-pressed', String(i === selected));
        pin.dataset.index = i;
        pin.appendChild(el('span', 'map-marker-num', String(i + 1)));
        area.appendChild(pin);

        const item = el('li');
        item.appendChild(el('span', '', m.name + ' — ' + describe(m)));
        const remove = el('button', 'btn-link', 'удалить');
        remove.type = 'button';
        remove.addEventListener('click', () => { markers.splice(i, 1); selected = null; save(); });
        item.appendChild(remove);
        list.appendChild(item);
      });
      output.textContent = selected !== null && markers[selected]
        ? markers[selected].name + ': ' + describe(markers[selected])
        : 'метка не выбрана';
    }
    function save() { store.set('map-markers', markers); render(); }

    area.addEventListener('click', (event) => {
      const pin = event.target.closest('.map-marker');
      if (pin) {                                             // клик по метке: выбрать / снять выбор
        const i = Number(pin.dataset.index);
        selected = selected === i ? null : i;
        render();
        return;
      }
      const rect = area.getBoundingClientRect();
      const x = clamp(((event.clientX - rect.left) / rect.width) * 100);
      const y = clamp(((event.clientY - rect.top) / rect.height) * 100);
      if (selected !== null && markers[selected]) {         // есть выбранная метка — переносим
        markers[selected].x = x;
        markers[selected].y = y;
      } else if (markers.length < 12) {                      // иначе добавляем новую
        markers.push({ name: 'Метка ' + (markers.length + 1), x, y });
        selected = markers.length - 1;
      }
      save();
    });

    area.addEventListener('keydown', (event) => {
      const step = 2;
      const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (moves[event.key]) {
        const i = selected !== null ? selected : (event.target.dataset ? Number(event.target.dataset.index) : NaN);
        if (!markers[i]) return;
        event.preventDefault();
        selected = i;
        markers[i].x = clamp(markers[i].x + moves[event.key][0]);
        markers[i].y = clamp(markers[i].y + moves[event.key][1]);
        save();
        const pin = $('.map-marker[data-index="' + i + '"]', area);
        if (pin) pin.focus();
      } else if (event.key === 'Enter' && event.target === area && markers.length < 12) {
        markers.push({ name: 'Метка ' + (markers.length + 1), x: 50, y: 50 });
        selected = markers.length - 1;
        save();
      }
    });

    $('#map-clear').addEventListener('click', () => { markers = []; selected = null; save(); });
    $('#map-reset').addEventListener('click', () => { markers = MAP_SEED.map((m) => Object.assign({}, m)); selected = null; save(); });
    render();
  }

  /* =====================================================================
     6. «Друзья»: добавление друга (динамическое создание элементов)
     ===================================================================== */
  function initFriends() {
    const openBtn = $('#add-friend-btn');
    const form = $('#add-friend-form');
    const cards = $('.friends');
    const tbody = $('#tbl-friends tbody');
    if (!openBtn || !form || !cards) return;
    const counter = $('[data-count="tbl-friends"]');
    let extra = store.get('friends-extra', []);

    function updateCount() { if (counter && tbody) counter.textContent = tbody.rows.length; }

    function addToDom(friend) {
      const card = el('li', 'card');
      card.dataset.extra = friend.id;
      card.appendChild(el('h3', '', friend.name));
      const ul = el('ul');
      ul.appendChild(el('li', '', friend.hobby || 'увлечение пока не указано'));
      card.appendChild(ul);
      const met = el('p', 'met');
      met.appendChild(el('span', 'term', 'Знакомство:'));
      met.appendChild(document.createTextNode(' добавлен вручную.'));
      card.appendChild(met);
      const remove = el('button', 'btn btn-secondary btn-small', 'Удалить');
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Удалить друга: ' + friend.name);
      remove.addEventListener('click', () => {
        extra = extra.filter((f) => f.id !== friend.id);
        store.set('friends-extra', extra);
        card.remove();
        const row = tbody && tbody.querySelector('tr[data-extra="' + friend.id + '"]');
        if (row) row.remove();
        updateCount();
      });
      card.appendChild(remove);
      cards.appendChild(card);

      if (tbody) {                                           // тот же друг — строка в таблице контактов
        const row = document.createElement('tr');
        row.dataset.extra = friend.id;
        [['Имя', friend.name], ['Телефон', '—'], ['Email', '—']].forEach(([label, value]) => {
          const td = el('td', '', value);
          td.dataset.label = label;
          row.appendChild(td);
        });
        tbody.appendChild(row);
      }
      updateCount();
    }

    function setOpen(open) {
      form.classList.toggle('hidden', !open);
      openBtn.setAttribute('aria-expanded', String(open));
      if (open) $('#af-name').focus();
    }
    openBtn.addEventListener('click', () => setOpen(form.classList.contains('hidden')));
    $('#af-cancel').addEventListener('click', () => { form.reset(); setOpen(false); });

    attachValidation(form, {
      name(input) {
        const v = input.value.trim();
        if (!v) return 'Введите имя друга.';
        if (!PERSON_RE.test(v)) return 'Только буквы, пробел и дефис (от 2 символов).';
        if ($$('.friends h3').some((h) => h.textContent.toLowerCase() === v.toLowerCase())) return 'Такой друг уже есть в списке.';
        return '';
      },
      hobby(input) { return input.value.trim().length > 60 ? 'Не длиннее 60 символов.' : ''; }
    }, (f, status) => {
      const friend = { id: String(Date.now()), name: f.elements.name.value.trim(), hobby: f.elements.hobby.value.trim() };
      extra.push(friend);
      store.set('friends-extra', extra);
      addToDom(friend);
      f.reset();
      showStatus(status, 'Друг «' + friend.name + '» добавлен.');
      f.elements.name.focus();
    });

    extra.forEach(addToDom);                                 // восстановление после перезагрузки
  }

  /* =====================================================================
     7. «Увлечения»: галерея и To-Do список (localStorage)
     ===================================================================== */
  function initGallery() {
    const main = $('#gallery-main');
    const caption = $('#gallery-caption');
    const thumbs = $$('.thumb');
    if (!main || !thumbs.length) return;
    thumbs.forEach((thumb) => {
      thumb.addEventListener('click', () => {
        main.classList.add('is-fading');
        setTimeout(() => {
          main.src = thumb.dataset.src;
          main.alt = thumb.dataset.alt;
          caption.textContent = thumb.dataset.caption;
          main.classList.remove('is-fading');
        }, REDUCED_MOTION ? 0 : 200);
        thumbs.forEach((t) => t.setAttribute('aria-pressed', String(t === thumb)));
      });
    });
  }

  function initTodo() {
    const form = $('#todo-form');
    const list = $('#todo-list');
    if (!form || !list) return;
    const empty = $('#todo-empty');
    const counter = $('#todo-counter');
    let todos = store.get('todos', null) || [
      { id: 1, text: 'Сделать лабораторную работу №8', done: false },
      { id: 2, text: 'Прогулка на велосипеде', done: true }
    ];
    let filter = 'all';

    // после изменения список перерисовывается; focusId возвращает клавиатурный фокус на тот же чекбокс
    const save = (focusId) => { store.set('todos', todos); render(focusId); };

    function render(focusId) {
      list.textContent = '';
      const visible = todos.filter((t) => filter === 'all' || (filter === 'done' ? t.done : !t.done));
      visible.forEach((task) => {
        const item = el('li', 'todo-item' + (task.done ? ' is-done' : ''));
        item.dataset.id = task.id;
        const label = el('label', 'check');
        const box = el('input');
        box.type = 'checkbox';
        box.checked = task.done;
        box.addEventListener('change', () => { task.done = box.checked; save(task.id); });   // отметка выполнения
        label.appendChild(box);
        label.appendChild(el('span', 'todo-text', task.text));
        const del = el('button', 'btn btn-secondary btn-small', 'Удалить');
        del.type = 'button';
        del.setAttribute('aria-label', 'Удалить задачу: ' + task.text);
        del.addEventListener('click', () => { todos = todos.filter((t) => t.id !== task.id); save(); });
        item.appendChild(label);
        item.appendChild(del);
        list.appendChild(item);
      });
      const left = todos.filter((t) => !t.done).length;
      counter.textContent = 'Осталось: ' + left + ' из ' + todos.length;
      empty.hidden = visible.length > 0;
      empty.textContent = todos.length ? 'В этом фильтре задач нет.' : 'Задач пока нет.';
      $$('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
      $('#todo-clear').disabled = !todos.some((t) => t.done);
      if (focusId) {
        const again = $('.todo-item[data-id="' + focusId + '"] input', list);
        if (again) again.focus();
      }
    }

    attachValidation(form, {
      task(input) {
        const v = input.value.trim();
        if (!v) return 'Введите текст задачи.';
        if (v.length < 3) return 'Задача не короче 3 символов.';
        return '';
      }
    }, (f) => {
      todos.push({ id: Date.now(), text: f.elements.task.value.trim(), done: false });
      f.reset();
      save();
      f.elements.task.focus();
    });

    $$('[data-filter]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.filter; render(); }));
    $('#todo-clear').addEventListener('click', () => { todos = todos.filter((t) => !t.done); save(); });
    render();
  }

  /* =====================================================================
     8. «Группа»: поиск по таблице (фильтр по фамилии)
     ===================================================================== */
  function initTableSearch() {
    $$('[data-search-for]').forEach((input) => {
      const table = document.getElementById(input.dataset.searchFor);
      const status = $('#student-search-status');
      if (!table) return;
      const col = Number(input.dataset.searchCol || 0);
      const rows = Array.from(table.tBodies[0].rows);
      function run() {
        const query = input.value.trim().toLowerCase();
        let shown = 0;
        rows.forEach((row) => {
          const ok = row.cells[col].textContent.toLowerCase().includes(query);
          row.hidden = !ok;                                  // скрываем / показываем строки
          if (ok) shown++;
        });
        if (status) status.textContent = query
          ? (shown ? 'Найдено: ' + shown + ' из ' + rows.length : 'Ничего не найдено по запросу «' + input.value.trim() + '».')
          : '';
      }
      input.addEventListener('input', run);
    });
  }

  /* =====================================================================
     9. sps.html: интерактивная схема (уровни C4, слои, связи), фильтр реестра, форма
     ===================================================================== */
  // Связи компонентов (по матрице интерфейсов; последняя — типовая связь Grafana → Prometheus)
  const RELATIONS = [
    { from: 'web', to: 'api', proto: 'REST, JSON' },
    { from: 'api', to: 'db', proto: 'SQL' },
    { from: 'mon', to: 'api', proto: 'метрики Prometheus' },
    { from: 'dash', to: 'mon', proto: 'запросы к Prometheus (HTTP)' }
  ];
  // Учебная декомпозиция контейнеров на компоненты (уровень «Компоненты» модели C4)
  const COMPONENTS = {
    web: ['Форма настроек устройства', 'Таблица телеметрии', 'Схема системы'],
    api: ['Маршрутизация запросов', 'Проверка параметров', 'Адаптер базы данных'],
    db: ['Таблицы настроек', 'Журнал телеметрии'],
    mon: ['Сбор метрик', 'Правила оповещений'],
    dash: ['Панели метрик', 'Индикаторы состояния']
  };
  const LAYER_NAMES = { ui: 'Представление', logic: 'Бизнес-логика', data: 'Данные', obs: 'Наблюдаемость' };

  function initSps() {
    const viz = $('#viz');
    if (!viz) return;
    const nodes = $$('.node', viz);
    const flows = $$('.flow[data-between]', viz);
    const layers = $$('.layer[data-layer]', viz);
    const box = $('#relations');
    const saved = store.get('sps-view', {});
    const state = { level: saved.level || 'containers', hidden: Array.isArray(saved.hidden) ? saved.hidden : [] };
    let selected = null;
    let visibleNames = null;                                 // результат фильтра реестра (null — фильтра нет)
    let componentsBuilt = false;

    const nodeById = (id) => nodes.find((n) => n.dataset.id === id);
    const nameOf = (id) => $('.node-name', nodeById(id)).textContent;
    const saveState = () => store.set('sps-view', state);

    /* --- уровни C4 --- */
    function setLevel(level) {
      state.level = level;
      $$('.view', viz).forEach((v) => { v.hidden = v.dataset.view !== level; });
      $$('[data-level]', viz).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.level === level)));
      if (level === 'components') buildComponents();
      saveState();
      applyHighlight();
    }
    $$('[data-level]', viz).forEach((b) => b.addEventListener('click', () => setLevel(b.dataset.level)));
    $$('[data-goto]', viz).forEach((b) => b.addEventListener('click', () => setLevel(b.dataset.goto)));

    /* --- слои: показать / скрыть, связи скрываются вместе со слоем --- */
    function applyLayers() {
      layers.forEach((l) => { l.hidden = state.hidden.includes(l.dataset.layer); });
      flows.forEach((f) => { f.hidden = f.dataset.between.split(' ').some((name) => state.hidden.includes(name)); });
      $$('[data-layer-toggle]', viz).forEach((b) => {
        const key = b.dataset.layerToggle;
        const hidden = state.hidden.includes(key);
        const infra = key === 'obs' ? 'инфраструктурный слой ' : 'слой ';
        b.textContent = (hidden ? 'Показать ' : 'Скрыть ') + infra + '«' + LAYER_NAMES[key] + '»';
        b.classList.toggle('is-off', hidden);
      });
    }
    $$('[data-layer-toggle]', viz).forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.layerToggle;
      state.hidden = state.hidden.includes(key) ? state.hidden.filter((k) => k !== key) : state.hidden.concat(key);
      saveState();
      applyLayers();
    }));

    /* --- уровень «Компоненты»: карточки строятся из объекта COMPONENTS --- */
    function buildComponents() {
      const host = $('#view-components');
      if (componentsBuilt) return;
      componentsBuilt = true;
      const wrap = el('div', 'comp-groups');
      nodes.forEach((node, i) => {
        const id = node.dataset.id;
        const layer = node.closest('.layer').dataset.layer;
        const group = el('div', 'comp-group comp-' + layer);
        group.dataset.container = id;
        group.style.setProperty('--i', i);
        const head = el('h4', '', nameOf(id));
        group.appendChild(head);
        const ul = el('ul', 'comp-list');
        (COMPONENTS[id] || []).forEach((name) => {
          const li = el('li', 'comp-card', name);
          li.dataset.state = node.dataset.state;
          ul.appendChild(li);
        });
        group.appendChild(ul);
        group.addEventListener('click', () => selectNode(id));
        wrap.appendChild(group);
      });
      host.appendChild(el('p', 'hint', 'Учебная декомпозиция контейнеров на компоненты. Клик по группе показывает связи контейнера.'));
      host.appendChild(wrap);
      applyHighlight();
    }

    /* --- выбор компонента и отображение связей --- */
    function selectNode(id) {
      selected = selected === id ? null : id;
      applyHighlight();
    }
    nodes.forEach((node) => {
      node.addEventListener('click', () => selectNode(node.dataset.id));
      node.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectNode(node.dataset.id); }
      });
    });

    function related(id) {
      const out = RELATIONS.filter((r) => r.from === id);
      const incoming = RELATIONS.filter((r) => r.to === id);
      return { out, incoming };
    }

    function applyHighlight() {
      const rel = selected ? related(selected) : null;
      const linked = new Set();
      if (rel) { rel.out.forEach((r) => linked.add(r.to)); rel.incoming.forEach((r) => linked.add(r.from)); }

      nodes.forEach((node) => {
        const id = node.dataset.id;
        const name = $('.node-name', node).textContent;
        node.classList.toggle('is-selected', id === selected);
        node.classList.toggle('is-related', linked.has(id));
        node.classList.toggle('is-dim', Boolean(selected) && id !== selected && !linked.has(id));
        node.classList.toggle('is-filtered', Boolean(visibleNames) && !visibleNames.has(name));
      });
      flows.forEach((f) => {
        const active = Boolean(selected) && (f.dataset.from === selected || f.dataset.to === selected);
        f.classList.toggle('is-active', active);
        f.classList.toggle('is-dim', Boolean(selected) && !active);
      });
      $$('.comp-group', viz).forEach((g) => {
        const id = g.dataset.container;
        g.classList.toggle('is-selected', id === selected);
        g.classList.toggle('is-dim', Boolean(selected) && id !== selected && !linked.has(id));
        g.classList.toggle('is-filtered', Boolean(visibleNames) && !visibleNames.has(nameOf(id)));
      });
      renderRelations(rel);
    }

    function renderRelations(rel) {
      box.textContent = '';
      box.appendChild(el('h3', '', 'Связи компонентов'));
      if (!selected) {
        box.appendChild(el('p', 'hint', 'Выберите компонент на схеме (клик или Enter) — будут подсвечены его связи.'));
        return;
      }
      box.appendChild(el('p', '', 'Выбран: ' + nameOf(selected) + '. ' + $('.node-back', nodeById(selected)).textContent));
      const ul = el('ul');
      rel.out.forEach((r) => ul.appendChild(el('li', '', 'Вызывает: ' + nameOf(r.to) + ' — ' + r.proto)));
      rel.incoming.forEach((r) => ul.appendChild(el('li', '', 'Вызывается из: ' + nameOf(r.from) + ' — ' + r.proto)));
      if (!ul.children.length) ul.appendChild(el('li', '', 'Связей в матрице интерфейсов нет.'));
      box.appendChild(ul);
    }

    /* --- фильтрация реестра компонентов: тип (группа), статус, технология/название --- */
    function initRegistryFilter() {
      const table = $('#tbl-components');
      const group = $('#flt-group');
      const status = $('#flt-status');
      const text = $('#flt-text');
      const result = $('#flt-result');
      if (!table || !group) return;
      const bodies = Array.from(table.tBodies);
      const total = bodies.reduce((n, b) => n + b.querySelectorAll('td[data-label="Компонент"]').length, 0);

      function run() {
        const q = text.value.trim().toLowerCase();
        const names = new Set();
        let shown = 0;
        bodies.forEach((body) => {
          const groupName = $('th[colspan]', body).textContent.trim();
          let any = false;
          Array.from(body.rows).forEach((row) => {
            if ($('th[colspan]', row)) return;               // строка-заголовок группы
            const cells = row.cells;
            const name = cells[0].textContent.trim();
            const st = cells[3].textContent.trim();
            const ok = (!group.value || groupName === group.value) &&
                       (!status.value || st === status.value) &&
                       (!q || (name + ' ' + cells[1].textContent + ' ' + cells[2].textContent).toLowerCase().includes(q));
            row.hidden = !ok;
            if (ok) { any = true; shown++; names.add(name); }
          });
          body.hidden = !any;                                // пустую группу скрываем целиком
        });
        const active = Boolean(group.value || status.value || q);
        visibleNames = active ? names : null;
        result.textContent = active
          ? (shown ? 'Показано ' + shown + ' из ' + total + ' компонентов.' : 'Ничего не найдено — измените условия фильтра.')
          : '';
        applyHighlight();                                    // те же условия применяются к схеме
      }
      [group, status].forEach((c) => c.addEventListener('change', run));
      text.addEventListener('input', run);
      $('#flt-reset').addEventListener('click', () => { group.value = ''; status.value = ''; text.value = ''; run(); });
    }

    /* --- форма настроек устройства: валидация + сохранение в localStorage --- */
    function initDeviceForm() {
      const form = $('#device-form');
      if (!form) return;
      const KEY = 'device-config';
      const rules = {
        device_name(input) {
          const v = input.value.trim();
          if (!v) return 'Укажите имя устройства.';
          if (v.length < 2) return 'Имя не короче 2 символов.';
          if (v.length > 40) return 'Имя не длиннее 40 символов.';
          return '';
        },
        poll_interval(input) {
          const v = input.value.trim();
          if (v === '' || isNaN(Number(v))) return 'Укажите интервал опроса числом.';
          const n = Number(v);
          if (n < 100 || n > 60000) return 'Допустимо значение от 100 до 60000 мс.';
          if (n % 100 !== 0) return 'Значение должно быть кратно 100 (шаг 100 мс).';
          return '';
        },
        threshold(input) {
          const v = input.value.trim();
          if (v === '' || isNaN(Number(v))) return 'Укажите порог числом, например 80,0.';
          const n = Number(v);
          if (n < 20 || n > 100) return 'Порог должен быть в пределах шкалы температуры: от 20 до 100.';
          return '';
        },
        comment(input) { return input.value.length > 300 ? 'Комментарий не длиннее 300 символов.' : ''; }
      };

      attachValidation(form, rules, (f, status) => {
        const cfg = {
          device_name: f.elements.device_name.value.trim(),
          sensor_type: f.elements.sensor_type.value,
          poll_interval: f.elements.poll_interval.value,
          threshold: f.elements.threshold.value,
          mode: f.elements.mode.value,
          logging: f.elements.logging.checked,
          comment: f.elements.comment.value
        };
        store.set(KEY, cfg);
        f.elements.threshold.dispatchEvent(new Event('input', { bubbles: true }));   // порог сразу виден в телеметрии
        showStatus(status, 'Настройки применены и сохранены в браузере.');
      });

      const cfg = store.get(KEY, null);                      // восстановление при загрузке
      if (cfg) {
        form.elements.device_name.value = cfg.device_name || '';
        form.elements.sensor_type.value = cfg.sensor_type || 'temperature';
        form.elements.poll_interval.value = cfg.poll_interval || '1000';
        form.elements.threshold.value = cfg.threshold || '80.0';
        form.elements.mode.value = cfg.mode || 'normal';
        form.elements.logging.checked = cfg.logging !== false;
        form.elements.comment.value = cfg.comment || '';
        form.elements.threshold.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }

    initRegistryFilter();
    initDeviceForm();
    applyLayers();
    setLevel(['context', 'containers', 'components'].includes(state.level) ? state.level : 'containers');
  }

  /* =====================================================================
     Запуск: порядок не важен, модули независимы
     ===================================================================== */
  function init() {
    initTheme();
    initClock();
    initGreeting();
    initFeedbackForm();
    initSlider();
    initToggle('#details-button', '#details', 'Показать подробности', 'Скрыть подробности', false);
    initMap();
    initFriends();
    initGallery();
    initTodo();
    initToggle('#schedule-toggle', '#schedule-content', 'Показать расписание', 'Скрыть расписание', true);
    initTableSearch();
    initSps();
    initScrollReveal();                                      // последним: к этому моменту разметка уже построена
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
