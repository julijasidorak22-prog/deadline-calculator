// ===== Находим элементы на странице =====
const form = document.querySelector(".form");
const typeInput = document.querySelector("#deadline-type");
const typeList = document.querySelector("#deadline-options");
const dateField = document.querySelector(".date");
const basisHint = document.querySelector("#deadline-basis");
const startHint = document.querySelector("#start-hint");
const errorText = document.querySelector("#form-error");

const resultBlock = document.querySelector(".result");
const resultDate = resultBlock.querySelector(".result__date");
const resultLeft = resultBlock.querySelector(".result__left");
const resultNote = resultBlock.querySelector(".result__note");
const resultWarning = resultBlock.querySelector(".result__warning");
const icsButton = document.querySelector("#ics-button");

const historyBlock = document.querySelector(".history");
const historyList = historyBlock.querySelector(".history__list");
const historyClearButton = document.querySelector("#history-clear");

// Последний расчёт — нужен кнопке «Добавить в календарь»
let currentResult = null;

// ===== Подписи для единиц измерения =====
const unitLabels = {
  day: "дн.",
  month: "мес.",
  workday: "раб. дн.",
};

// ===== Находим вид срока по id =====
function getDeadlineType(id) {
  return deadlineTypes.find((type) => type.id === id);
}

// ===== Ошибки и результат =====
function hideResult() {
  currentResult = null;
  resultBlock.classList.add("result_hidden");
}

function showError(message) {
  errorText.textContent = message;
  hideResult();
}

function clearError() {
  errorText.textContent = "";
}

// Сколько осталось до конца срока. Сегодня берём без времени, иначе
// последний день срока превратился бы в «истёк».
function getDaysLeftText(deadline) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = daysBetween(today, deadline);
  if (days < 0) {
    return "Срок истёк";
  }
  return days === 0
    ? "Срок истекает сегодня"
    : `Осталось календарных дней: ${days}`;
}

// ===== Собираем пояснение к расчёту =====
function buildNote(type, startDate, result) {
  const period = `${type.amount} ${unitLabels[type.unit]}`;
  // formatDate уже заканчивается на «г.», поэтому после даты ставим «;», а не точку
  let note = `${period} с ${formatDate(startDate)}; основание: ${type.basis}.`;

  // Даты сравниваем через getTime() — число миллисекунд.
  // Сравнивать сами объекты через !== нельзя: это два разных объекта,
  // и они всегда «не равны», даже если дата одна и та же.
  if (result.deadline.getTime() !== result.original.getTime()) {
    const weekday = result.original.toLocaleDateString("ru-RU", {
      weekday: "long",
    });
    note +=
      ` Срок истекал в нерабочий день (${weekday}, ${formatDate(result.original)})` +
      " и перенесён на ближайший рабочий день.";
  }
  return note;
}

function showResult(type, startDate, result) {
  currentResult = { type, startDate, deadline: result.deadline };
  const leftText = getDaysLeftText(result.deadline);
  resultDate.textContent = formatDate(result.deadline);
  resultLeft.textContent = leftText;
  resultLeft.classList.toggle(
    "result__left_expired",
    leftText === "Срок истёк",
  );
  resultNote.textContent = buildNote(type, startDate, result);
  // Предупреждаем, если праздники какого-то года не внесены в календарь
  resultWarning.textContent = result.missingYears.length
    ? `Внимание: праздники не учтены (${result.missingYears.join(", ")} г.) — проверьте срок по производственному календарю.`
    : "";
  resultBlock.classList.remove("result_hidden");
}

// ===== Подсказки для выбранного срока =====
const defaultStartHint = startHint.textContent;

function updateHints() {
  const type = typePicker.getSelectedType();
  basisHint.textContent = type ? `Основание: ${type.basis}` : "";
  startHint.textContent = type
    ? `${type.start}. Срок начинается на следующий день.`
    : defaultStartHint;
}

// ===== История =====
function renderHistory() {
  const records = loadHistory();
  historyList.replaceChildren();
  records.forEach((record) => {
    const type = getDeadlineType(record.typeId);
    const startDate = parseInputDate(record.startDate);
    const { deadline } = calculateDeadline(startDate, type);

    const item = document.createElement("li");
    item.className = "history__item";
    const button = document.createElement("button");
    button.className = "history__button";
    button.type = "button";
    const name = document.createElement("span");
    name.className = "history__name";
    name.textContent = type.title;
    const dates = document.createElement("span");
    dates.className = "history__dates";
    dates.textContent = `${formatDate(startDate)} → ${formatDate(deadline)}`;
    button.append(name, dates);
    // Нажатие возвращает расчёт в форму
    button.addEventListener("click", () => {
      typePicker.select(record.typeId);
      datePicker.setValue(record.startDate);
      updateHints();
      calculate();
      resultBlock.scrollIntoView({ block: "center" });
    });
    item.append(button);
    historyList.append(item);
  });
  historyBlock.classList.toggle("history_hidden", records.length === 0);
}

// ===== Расчёт =====
function calculate() {
  clearError();

  // 1. Проверяем, что всё заполнено
  const type = typePicker.getSelectedType();
  if (!type) {
    showError("Выберите вид срока из списка");
    return;
  }
  if (datePicker.isEmpty()) {
    showError("Укажите дату события");
    return;
  }
  const dateKey = datePicker.getValue(); // «ГГГГ-ММ-ДД» или пустая строка
  if (!dateKey) {
    showError("Такой даты нет — введите день, месяц и год: дд.мм.гггг");
    return;
  }
  if (dateKey < "2000-01-01" || dateKey > "2100-12-31") {
    showError("Проверьте год в дате события");
    return;
  }

  // 2. Считаем
  const startDate = parseInputDate(dateKey);
  const result = calculateDeadline(startDate, type);

  // 3. Защита: в data.js указана неизвестная единица
  if (!result) {
    showError("Не удалось рассчитать срок: проверьте настройки вида срока");
    return;
  }

  // 4. Показываем результат и запоминаем расчёт
  showResult(type, startDate, result);
  saveHistory(
    addToHistory(loadHistory(), {
      typeId: type.id,
      startDate: dateKey,
    }),
  );
  renderHistory();
}

// ===== Обработчики =====
form.addEventListener("submit", (evt) => {
  // Без этого браузер перезагрузит страницу при отправке формы
  evt.preventDefault();
  calculate();
});

// Поля изменились — прячем старый результат, чтобы его не приняли за новый
const typePicker = createTypePicker({
  input: typeInput,
  list: typeList,
  onChange: () => {
    updateHints();
    clearError();
    hideResult();
  },
});
const datePicker = createDatePicker({
  field: dateField,
  onChange: () => {
    clearError();
    hideResult();
  },
});

icsButton.addEventListener("click", () => {
  if (currentResult) {
    const { type, startDate, deadline } = currentResult;
    downloadIcs(type, startDate, deadline);
  }
});

historyClearButton.addEventListener("click", () => {
  saveHistory([]);
  renderHistory();
});

// ===== Запуск =====
typeInput.value = ""; // браузер мог восстановить текст, но не сам выбор
renderHistory();
