"use strict";

const fields = ["id", "subsystem", "level", "time", "power"];
const severity = { error: 0, warn: 1, info: 2 };
const collator = new Intl.Collator("ru");
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const standard = [
  { id: "E-01", subsystem: "Связь", level: "info", time: "08:10", power: 12 },
  { id: "E-04", subsystem: "Электропитание", level: "error", time: "08:20", power: 52 },
  { id: "E-03", subsystem: "Термоконтроль", level: "warn", time: "08:16", power: 28 },
  { id: "E-02", subsystem: "Электропитание", level: "error", time: "08:20", power: 46 },
  { id: "E-05", subsystem: "Связь", level: "error", time: "08:18", power: 20 },
  { id: "E-06", subsystem: "Электропитание", level: "info", time: "08:30", power: 32 },
  { id: "E-07", subsystem: "Термоконтроль", level: "warn", time: "08:26", power: 24 },
];

const scenarios = {
  standard,
  single: [standard[1]],
  empty: [],
  invalid: [...standard, { ...standard[0], id: "E-08", time: "25:00" }],
};

// Структура, допустимые значения и уникальность идентификаторов.
function validate(rows) {
  if (!Array.isArray(rows)) return { ok: false, message: "Ожидается массив записей." };

  const records = Array.from(rows);
  const isValid = (row) => row !== null && typeof row === "object"
    && typeof row.id === "string" && /^E-\d+$/.test(row.id)
    && typeof row.subsystem === "string" && row.subsystem.trim().length > 0
    && !/[\r\n]/.test(row.subsystem)
    && typeof row.level === "string" && Object.hasOwn(severity, row.level)
    && typeof row.time === "string" && timePattern.test(row.time)
    && Number.isFinite(row.power) && row.power >= 0;

  if (!records.every(isValid)) {
    const index = records.findIndex((row) => !isValid(row));
    return { ok: false, message: `Неверные поля в записи № ${index + 1}.` };
  }

  const ids = new Set();
  const hasDuplicate = records.some(({ id }) => {
    if (ids.has(id)) return true;
    ids.add(id);
    return false;
  });
  return hasDuplicate
    ? { ok: false, message: "Идентификаторы записей должны быть уникальными." }
    : { ok: true, message: `Проверка пройдена. Записей: ${rows.length}.` };
}

function analyze(rows, cutoff) {
  const validation = validate(rows);
  if (!validation.ok) return { validation };

  // Агрегаты и вложенная группировка.
  const totals = rows.reduce(({ sum, max }, { power }) => ({
    sum: sum + power,
    max: max === null ? power : Math.max(max, power),
  }), { sum: 0, max: null });

  const problemPower = rows
    .filter(({ level }) => level === "error" || level === "warn")
    .reduce((sum, { power }) => sum + power, 0);

  const groups = rows.reduce((bySubsystem, row) => {
    if (!bySubsystem.has(row.subsystem)) bySubsystem.set(row.subsystem, new Map());
    const byLevel = bySubsystem.get(row.subsystem);
    const group = byLevel.get(row.level) ?? { count: 0, sum: 0 };
    group.count += 1;
    group.sum += row.power;
    byLevel.set(row.level, group);
    return bySubsystem;
  }, new Map());

  // Сортируется копия. Нулевой результат обоих сравнений сохраняет порядок.
  const sorted = [...rows].sort(
    (a, b) => severity[a.level] - severity[b.level] || a.time.localeCompare(b.time),
  );
  const powerValues = rows.map(({ power }) => power).sort((a, b) => a - b);
  const names = [...new Set(rows.map(({ subsystem }) => subsystem))]
    .sort(collator.compare)
    .join(" · ");

  const matches = ({ subsystem, level, time }) => subsystem === "Электропитание"
    && level === "error" && timePattern.test(cutoff) && time > cutoff;
  const found = rows.find(matches);
  const foundIndex = rows.findIndex(matches);

  return { validation, totals, problemPower, groups, sorted, powerValues, names, found, foundIndex };
}

// CSV с запятыми и удвоенными кавычками. Каждая запись занимает одну строку.
function csvCell(value) {
  const text = String(value);
  return /[",]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function exportCsv(rows) {
  return [
    fields.join(","),
    ...rows.map((row) => fields.map((field) => csvCell(row[field])).join(",")),
  ].join("\n");
}

function parseCsvRow(line) {
  const cell = /"((?:[^"]|"")*)"|([^",]*)/y;
  const values = [];

  while (true) {
    const match = cell.exec(line);
    if (!match) throw new Error("Неверное оформление поля CSV.");
    values.push(match[1] === undefined ? match[2] : match[1].replaceAll('""', '"'));
    if (cell.lastIndex === line.length) return values;
    if (line[cell.lastIndex] !== ",") throw new Error("После поля ожидается запятая.");
    cell.lastIndex += 1;
  }
}

function importCsv(text) {
  const [header, ...lines] = text.replace(/^\uFEFF/, "").trimEnd().split(/\r\n|\n|\r/);
  const headerCells = parseCsvRow(header);
  if (headerCells.length !== fields.length || !fields.every((field, i) => field === headerCells[i])) {
    throw new Error(`Ожидается заголовок ${fields.join(",")}.`);
  }

  const rows = lines.map((line, index) => {
    let values;
    try {
      values = parseCsvRow(line);
    } catch (error) {
      throw new Error(`Строка ${index + 2}. ${error.message}`);
    }
    if (values.length !== fields.length) {
      throw new Error(`Строка ${index + 2} должна содержать ${fields.length} полей.`);
    }
    const [id, subsystem, level, time, power] = values;
    const decimal = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
    const value = decimal.test(power.trim()) ? Number(power) : NaN;
    return { id, subsystem, level, time, power: value };
  });

  const validation = validate(rows);
  if (!validation.ok) throw new Error(validation.message);
  return rows;
}

function demonstrateShortCircuit(length = 10000) {
  const levels = Array.from({ length }, (_, index) => index === 1 ? "error" : "info");
  let someCalls = 0;
  let everyCalls = 0;
  const someResult = levels.some((level) => {
    someCalls += 1;
    return level === "error";
  });
  const everyResult = levels.every((level) => {
    everyCalls += 1;
    return level === "info";
  });
  return { length, someResult, everyResult, someCalls, everyCalls };
}

// Отрисовка без интерпретации импортированных значений как HTML.
function renderRows(tbody, rows, columns) {
  tbody.replaceChildren();
  if (rows.length === 0) {
    const cell = tbody.insertRow().insertCell();
    cell.colSpan = columns;
    cell.textContent = "Нет записей.";
    return;
  }
  for (const values of rows) {
    const row = tbody.insertRow();
    for (const value of values) row.insertCell().textContent = String(value);
  }
}

function renderMetrics(block, pairs) {
  block.replaceChildren();
  for (const [label, value] of pairs) {
    const item = document.createElement("div");
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = String(value);
    item.append(term, detail);
    block.append(item);
  }
}

function initialize() {
  const get = (id) => document.getElementById(id);
  const scenario = get("scenario");
  const cutoff = get("cutoff");
  const csv = get("csv");
  const csvStatus = get("csv-status");
  let current = scenarios[scenario.value] ?? scenarios.standard;

  function render() {
    const result = analyze(current, cutoff.value);
    const status = get("validation");
    status.textContent = result.validation.message;
    status.classList.toggle("validation--error", !result.validation.ok);
    get("export").disabled = !result.validation.ok;

    if (!result.validation.ok) {
      renderRows(get("events"), [], 5);
      renderRows(get("groups"), [], 4);
      renderMetrics(get("metrics"), []);
      renderMetrics(get("results"), []);
      return;
    }

    renderMetrics(get("metrics"), [
      ["Сумма значений, Вт", result.totals.sum],
      ["Максимум, Вт", result.totals.max ?? "—"],
      ["Сумма по warn и error, Вт", result.problemPower],
    ]);
    renderRows(get("events"), result.sorted.map((row) => fields.map((field) => row[field])), 5);

    const groups = Array.from(result.groups, ([subsystem, byLevel]) =>
      Array.from(byLevel, ([level, { count, sum }]) => [subsystem, level, count, sum])).flat();
    renderRows(get("groups"), groups, 4);
    renderMetrics(get("results"), [
      ["Мощность по возрастанию, Вт", result.powerValues.join(", ") || "—"],
      ["Подсистемы по алфавиту", result.names || "—"],
      ["Первое совпадение в исходном массиве", result.found?.id ?? "Не найдено"],
      ["Индекс совпадения с нуля", result.foundIndex],
    ]);
  }

  scenario.addEventListener("change", () => {
    current = scenarios[scenario.value];
    csv.value = "";
    csvStatus.textContent = "";
    render();
  });
  cutoff.addEventListener("input", render);

  get("export").addEventListener("click", () => {
    csv.value = exportCsv(current);
    csvStatus.textContent = `Экспортировано записей: ${current.length}.`;
  });

  get("import").addEventListener("click", () => {
    try {
      current = importCsv(csv.value);
      scenario.value = "imported";
      render();
      csvStatus.textContent = `Импортировано и обработано записей: ${current.length}.`;
    } catch (error) {
      csvStatus.textContent = error.message;
    }
  });

  const demo = demonstrateShortCircuit();
  get("short-circuit").textContent = `Из ${demo.length} элементов some проверил ${demo.someCalls} (${demo.someResult}), every проверил ${demo.everyCalls} (${demo.everyResult}). На второй позиции находится error.`;
  render();
}

if (typeof document !== "undefined") {
  initialize();
}

if (typeof module !== "undefined") {
  module.exports = { scenarios, validate, analyze, exportCsv, importCsv, demonstrateShortCircuit };
}
