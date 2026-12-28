"use strict";

const telemetry = (() => {
  const channels = [
    { id: "power", name: "Электропитание", unit: "%", delay: 220 },
    { id: "thermal", name: "Термоконтроль", unit: "°C", delay: 340 },
    { id: "radio", name: "Радиосвязь", unit: "дБм", delay: 460 },
    { id: "orbit", name: "Орбита", unit: "км", delay: 580 },
    { id: "computer", name: "Бортовой компьютер", unit: "%", delay: 300 },
  ];
  const limit = 2;
  const ttl = 15000;
  const timeoutMs = 750;
  const cache = new Map();

  class RetryableError extends Error {}
  class TimeoutError extends RetryableError {}

  /**
   * Ожидает с поддержкой отмены и освобождает таймер и обработчик.
   * @returns {Promise<void>}
   */
  function delay(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(signal.reason);
        return;
      }

      const timer = setTimeout(() => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      }, ms);

      function onAbort() {
        clearTimeout(timer);
        reject(signal.reason);
      }

      signal.addEventListener("abort", onAbort, { once: true });
    });
  }

  /**
   * Ограничивает число одновременно выполняемых заданий.
   * @returns {(task: Function) => Promise<unknown>}
   */
  function createQueue(maxActive) {
    const waiting = [];
    let active = 0;

    function startNext() {
      while (active < maxActive && waiting.length > 0) {
        const { task, resolve, reject } = waiting.shift();
        active += 1;
        Promise.resolve()
          .then(task)
          .then(resolve, reject)
          .finally(() => {
            active -= 1;
            startNext();
          });
      }
    }

    return (task) => new Promise((resolve, reject) => {
      waiting.push({ task, resolve, reject });
      startNext();
    });
  }

  /**
   * Загружает один канал. Задержки и сбои сценариев задаются локально.
   * @returns {Promise<number>}
   */
  async function fetchChannel(channel, scenario, attempt, signal) {
    signal.throwIfAborted();
    const isSlowOrbit = scenario === "timeout" && channel.id === "orbit";
    await delay(isSlowOrbit ? 1100 : channel.delay, signal);

    if (scenario === "offline" || globalThis.navigator?.onLine === false) {
      throw new RetryableError("Нет подключения к сети.");
    }
    if (scenario === "partial" && channel.id === "radio") {
      throw new RetryableError("Радиоканал недоступен.");
    }
    if (scenario === "partial" && channel.id === "thermal" && attempt === 1) {
      throw new RetryableError("Временная ошибка термоконтроля.");
    }

    const response = await fetch(`data/telemetry.json?channel=${channel.id}`, {
      signal,
      cache: "no-store",
    });
    if (!response.ok) {
      if (response.status >= 500) throw new RetryableError(`HTTP ${response.status}.`);
      throw new Error(`HTTP ${response.status}.`);
    }

    const data = await response.json();
    if (!Number.isFinite(data[channel.id])) throw new Error("Показание отсутствует.");
    return data[channel.id];
  }

  /**
   * Применяет таймаут к одной попытке и отменяет запрос-проигравший.
   * @returns {Promise<number>}
   */
  async function withTimeout(task, signal) {
    signal.throwIfAborted();
    const attemptController = new AbortController();
    const forwardAbort = () => attemptController.abort(signal.reason);
    signal.addEventListener("abort", forwardAbort, { once: true });

    let timer;
    try {
      const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new TimeoutError(`Таймаут ${timeoutMs} мс.`)), timeoutMs);
      });
      return await Promise.race([task(attemptController.signal), deadline]);
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", forwardAbort);
      attemptController.abort();
    }
  }

  /**
   * Повторяет временный отказ до трёх попыток с паузами 120 и 240 мс.
   * @returns {Promise<number>}
   */
  async function retry(channel, scenario, signal, log) {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      signal.throwIfAborted();
      try {
        return await withTimeout(
          (attemptSignal) => fetchChannel(channel, scenario, attempt, attemptSignal),
          signal,
        );
      } catch (error) {
        const canRetry = error instanceof RetryableError || error instanceof TypeError;
        if (signal.aborted || attempt === 3 || !canRetry) throw error;
        const wait = 120 * 2 ** (attempt - 1);
        log(`${channel.name} · ${error.message} Повтор через ${wait} мс.`);
        await delay(wait, signal);
      }
    }
  }

  /**
   * Возвращает данные канала, указывая, когда получено показание.
   * @returns {Promise<{value: number, storedAt: number, source: string}>}
   */
  async function load(channel, { scenario, signal, useCache, writeCache = true, log = () => {} }) {
    signal.throwIfAborted();
    const saved = cache.get(channel.id);
    if (useCache && saved && Date.now() - saved.storedAt < ttl) {
      return { ...saved, source: "Свежий кэш" };
    }

    const value = await retry(channel, scenario, signal, log);
    const result = { value, storedAt: Date.now() };
    if (writeCache) cache.set(channel.id, result);
    return { ...result, source: "Сеть" };
  }

  return { channels, limit, ttl, cache, createQueue, load };
})();

if (typeof module !== "undefined") module.exports = telemetry;
