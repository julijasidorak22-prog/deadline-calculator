// Запуск: node --test
// Файлы приложения — обычные скрипты, поэтому выполняем их в общем контексте,
// как это делает браузер.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const context = vm.createContext({ TextEncoder, console });
const code = ["data", "holidays", "dates", "calendar", "history"]
  .map((name) =>
    fs.readFileSync(path.join(__dirname, `../scripts/${name}.js`), "utf8"),
  )
  .join("\n");
const app = vm.runInContext(
  `${code}
  ({ deadlineTypes, calculateDeadline, parseInputDate, toDateKey, buildIcs, addToHistory, daysBetween })`,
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
