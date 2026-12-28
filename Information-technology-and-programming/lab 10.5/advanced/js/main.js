"use strict";

const get = (id) => document.getElementById(id);
const { channels, limit, ttl, cache, createQueue, load } = telemetry;
const table = get("channels");
const status = get("status");
const controls = ["load", "compare", "measure", "scenario", "cache", "clear"].map(get);
const rows = new Map();
let operation = null;

for (const channel of channels) {
  const row = table.insertRow();
  rows.set(channel.id, [channel.name, "—", "—", "Ожидает запуска"].map((text) => {
    const cell = row.insertCell();
    cell.textContent = text;
    return cell;
  }));
}

/** Обновляет значения одной строки, сохраняя заголовок подсистемы. */
function update(channel, value, source, message) {
  const [, valueCell, sourceCell, statusCell] = rows.get(channel.id);
  valueCell.textContent = value == null ? "—" : `${value} ${channel.unit}`;
  sourceCell.textContent = source;
  statusCell.textContent = message;
}

/** Добавляет запись журнала текущего запуска. */
function log(message) {
  const item = document.createElement("li");
  item.textContent = message;
  get("journal").append(item);
}

/** Показывает результаты выбранного эксперимента. */
function report(pairs) {
  const block = get("experiments");
  block.replaceChildren();
  for (const [label, value] of pairs) {
    const item = document.createElement("div");
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value;
    item.append(term, detail);
    block.append(item);
  }
}

/**
 * Блокирует запуск второй операции и всегда освобождает элементы управления.
 * @param {(signal: AbortSignal) => Promise<string>} task
 */
async function run(task) {
  if (operation) return;
  if (location.protocol === "file:") {
    status.textContent = "Запустите локальный HTTP-сервер по инструкции в README.";
    return;
  }

  operation = new AbortController();
  const { signal } = operation;
  controls.forEach((element) => { element.disabled = true; });
  get("cancel").disabled = false;
  status.textContent = "Выполняется…";
  get("journal").replaceChildren();

  try {
    const message = await task(signal);
    status.textContent = signal.aborted ? "Операция отменена." : message;
  } catch (error) {
    status.textContent = signal.aborted ? "Операция отменена." : `Ошибка. ${error.message}`;
  } finally {
    operation = null;
    controls.forEach((element) => { element.disabled = false; });
    get("cancel").disabled = true;
  }
}

/**
 * Загружает каналы через очередь и оставляет доступные значения при сбоях.
 * @param {AbortSignal} signal
 */
async function refresh(signal) {
  const queue = createQueue(limit);
  const scenario = get("scenario").value;
  const useCache = get("cache").checked;
  let completed = 0;
  let fallback = 0;

  const requests = channels.map((channel) => {
    update(channel, null, "—", "В очереди");
    return queue(() => {
      signal.throwIfAborted();
      update(channel, null, "—", "Загрузка");
      return load(channel, { scenario, signal, useCache, log });
    })
      .then(({ value, source }) => update(channel, value, source, "Получено"))
      .catch((error) => {
        if (signal.aborted) {
          update(channel, null, "—", "Отменено");
        } else {
          const saved = cache.get(channel.id);
          if (saved) {
            fallback += 1;
            const age = Math.floor((Date.now() - saved.storedAt) / 1000);
            update(channel, saved.value, "Резерв из кэша", `${error.message} Возраст данных: ${age} с.`);
          } else {
            update(channel, null, "—", error.message);
          }
        }
        throw error;
      })
      .finally(() => {
        completed += 1;
        if (!signal.aborted) status.textContent = `Завершено каналов: ${completed} из ${channels.length}.`;
      });
  });

  const results = await Promise.allSettled(requests);
  const failures = results.filter(({ status: result }) => result === "rejected").length;
  return `Получено: ${channels.length - failures} из ${channels.length}. Сбоев: ${failures}. Резервных значений: ${fallback}.`;
}

/** Сравнивает два агрегатора на одном массиве запросов. */
async function compare(signal) {
  report([]);
  const queue = createQueue(limit);
  const start = performance.now();
  const order = ["radio", "thermal", "orbit", "computer", "power"];
  const requests = order.map((id) => {
    const channel = channels.find((entry) => entry.id === id);
    return queue(() => load(channel, { scenario: "partial", signal, writeCache: false, log }));
  });

  const complete = Promise.allSettled(requests);
  const first = await Promise.all(requests)
    .then(() => "Все запросы успешны")
    .catch((error) => `Отклонён через ${Math.round(performance.now() - start)} мс. ${error.message}`);
  const results = await complete;
  signal.throwIfAborted();

  const successful = results.filter(({ status: result }) => result === "fulfilled").length;
  report([
    ["Promise.all", first],
    ["Promise.allSettled", `${successful} успешных, ${results.length - successful} с ошибкой. Завершение через ${Math.round(performance.now() - start)} мс.`],
  ]);
  return "Сравнение завершено.";
}

/** Замеряет один штатный набор при заданном ограничении очереди. */
async function measureOnce(maxActive, signal) {
  const queue = createQueue(maxActive);
  const start = performance.now();
  const requests = channels.map((channel) =>
    queue(() => load(channel, { scenario: "normal", signal, writeCache: false })));
  const complete = Promise.allSettled(requests);
  try {
    await Promise.all(requests);
    return performance.now() - start;
  } finally {
    await complete;
  }
}

/** Сопоставляет последовательное выполнение и параллельность в два канала. */
async function measure(signal) {
  report([]);
  const sequential = await measureOnce(1, signal);
  const parallel = await measureOnce(limit, signal);
  report([
    ["Последовательно", `${Math.round(sequential)} мс`],
    ["Параллельно, до двух каналов", `${Math.round(parallel)} мс`],
    ["Отношение длительностей", `${(sequential / parallel).toFixed(2)}×`],
  ]);
  return "Замер завершён.";
}

get("load").addEventListener("click", () => run(refresh));
get("compare").addEventListener("click", () => run(compare));
get("measure").addEventListener("click", () => run(measure));
get("cancel").addEventListener("click", () => {
  status.textContent = "Отмена…";
  get("cancel").disabled = true;
  operation?.abort();
});
get("clear").addEventListener("click", () => {
  cache.clear();
  status.textContent = "Кэш очищен.";
});
get("cache").title = `Время жизни свежей записи: ${ttl / 1000} с.`;
