// Запуск: node --test
// Файлы приложения — обычные скрипты, поэтому выполняем их в общем контексте,
// как это делает браузер.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const context = vm.createContext({ TextEncoder, console });
const code = ["data", "holidays", "dates", "calendar", "history", "search", "date-picker"]
  .map((name) =>
    fs.readFileSync(path.join(__dirname, `../scripts/${name}.js`), "utf8"),
  )
  .join("\n");
const app = vm.runInContext(
  `${code}
  ({ deadlineTypes, calculateDeadline, parseInputDate, toDateKey, buildIcs, addToHistory, daysBetween, searchDeadlineTypes, formatDateText, parseDateText })`,
  context,
);

function run(typeId, date) {
  const type = app.deadlineTypes.find((item) => item.id === typeId);
  const result = app.calculateDeadline(app.parseInputDate(date), type);
  return {
    deadline: app.toDateKey(result.deadline),
    missing: [...result.missingYears],
  };
}

const cases = [
  ["месяц без соответствующего числа + перенос", "apk-appeal", "2026-01-31", "2026-03-02"],
  ["перенос через майские праздники", "apk-appeal", "2026-04-10", "2026-05-12"],
  ["срок через границу года", "apk-appeal", "2026-12-15", "2027-01-15"],
  ["31 декабря 2026 нерабочее, перенос за каникулы", "apk-cassation", "2026-10-31", "2027-01-11"],
  ["1 января переносится за каникулы", "gpk-appeal", "2026-12-01", "2027-01-11"],
  ["рабочие дни через новогодние каникулы", "gpk-private", "2026-12-28", "2027-01-27"],
  ["рабочая суббота 20.02.2027 считается", "court-order-cancel", "2027-02-10", "2027-02-25"],
  ["банкротство: месяц, а не 10 дней", "bankruptcy-appeal", "2026-10-15", "2026-11-16"],
  ["кассация ГПК: три месяца", "gpk-cassation", "2026-06-15", "2026-09-15"],
  ["кассация КАС: шесть месяцев", "kas-cassation", "2026-03-16", "2026-09-16"],
  ["наблюдение: 30 календарных дней", "bankruptcy-claim-observation", "2026-10-01", "2026-11-02"],
  ["реестр: два месяца, перенос за каникулы", "bankruptcy-claim-register", "2026-11-05", "2027-01-11"],
  ["собрание кредиторов: 20 календарных дней", "bankruptcy-meeting", "2026-12-01", "2026-12-21"],
  ["заочное решение: 7 рабочих дней", "gpk-default-cancel", "2026-12-24", "2027-01-13"],
  ["протокол КАС: 3 рабочих дня", "kas-protocol", "2026-12-28", "2027-01-11"],
  ["судебные расходы: три месяца", "apk-costs", "2026-11-30", "2027-03-01"],
  ["претензия: календарные дни", "claim-answer", "2026-10-01", "2026-11-02"],
];

cases.forEach(([name, typeId, date, expected]) => {
  test(name, () => assert.equal(run(typeId, date).deadline, expected));
});

test("предупреждает о годах без календаря", () => {
  // Рабочие дни конца 2025 года входят в срок, хотя истекает он в 2026-м
  assert.deepEqual(run("gpk-private", "2025-12-25").missing, [2025]);
  assert.deepEqual(run("apk-appeal", "2025-12-25").missing, []);
  assert.deepEqual(run("apk-appeal", "2027-12-10").missing, [2028]);
});

test("у каждого срока уникальный id и все поля", () => {
  const ids = app.deadlineTypes.map((type) => type.id);
  assert.equal(new Set(ids).size, ids.length);
  app.deadlineTypes.forEach((type) => {
    assert.ok(type.group && type.title && type.start && type.basis, type.id);
    assert.ok(["day", "month", "workday"].includes(type.unit), type.id);
  });
});

test("ics: событие на день срока, строки не длиннее 75 байт", () => {
  const ics = app.buildIcs(
    app.deadlineTypes[0],
    app.parseInputDate("2026-04-10"),
    app.parseInputDate("2026-05-12"),
  );
  assert.match(ics, /DTSTART;VALUE=DATE:20260512\r\n/);
  assert.match(ics, /DTEND;VALUE=DATE:20260513\r\n/);
  ics
    .split("\r\n")
    .forEach((line) => assert.ok(Buffer.byteLength(line) <= 75, line));
});

test("история: без повторов и не больше 10 записей", () => {
  let records = [];
  for (let day = 10; day < 25; day += 1) {
    records = app.addToHistory(records, {
      typeId: "apk-appeal",
      startDate: `2026-03-${day}`,
    });
  }
  assert.equal(records.length, 10);
  records = app.addToHistory(records, {
    typeId: "apk-appeal",
    startDate: "2026-03-20",
  });
  assert.equal(records.length, 10);
  assert.equal(records[0].startDate, "2026-03-20");
});

const find = (query) =>
  [...app.searchDeadlineTypes(app.deadlineTypes, query)].map((type) => type.id);

test("поиск: другая форма слова, регистр и «ё»", () => {
  assert.deepEqual(find("РАСХОДЫ"), ["apk-costs", "gpk-costs", "kas-costs"]);
  assert.ok(find("кассация апк").includes("apk-cassation"));
  assert.ok(find("упрощенное").includes("gpk-simplified-appeal"));
});

test("поиск: номер статьи", () => {
  assert.deepEqual(find("213.24"), ["bankruptcy-claim-register"]);
  assert.deepEqual(find("ст. 15"), ["bankruptcy-meeting"]); // не ст. 155
  assert.equal(find("213").length, 2);
});

test("поиск: слово из подсказки, пустой запрос и нет совпадений", () => {
  assert.ok(find("реестр").includes("bankruptcy-claim-register"));
  assert.equal(find("").length, app.deadlineTypes.length);
  assert.deepEqual(find("ипотека"), []);
});

test("дата: набор с клавиатуры и вставка", () => {
  const cases = {
    "0": "0",
    "05": "05",
    "051": "05.1",
    "05112026": "05.11.2026",
    "5.": "05.",
    "5.1.2026": "05.01.2026",
    "05/11/2026": "05.11.2026",
    "2026-11-05": "05.11.2026",
    "05.11.2026 г.": "05.11.2026",
    "абв": "",
  };
  Object.entries(cases).forEach(([text, expected]) =>
    assert.equal(app.formatDateText(text), expected, text),
  );
});

test("дата: проверка, что такой день есть", () => {
  assert.equal(app.parseDateText("05.11.2026"), "2026-11-05");
  assert.equal(app.parseDateText("5.11.26"), "2026-11-05");
  assert.equal(app.parseDateText("29.02.2028"), "2028-02-29");
  ["31.02.2026", "29.02.2026", "01.13.2026", "00.01.2026", "05.11", ""].forEach(
    (text) => assert.equal(app.parseDateText(text), "", text),
  );
});
