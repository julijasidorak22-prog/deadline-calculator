// ===== Поле даты: ввод с клавиатуры и календарь =====
// Встроенный <input type="date"> не подходит: когда его календарь открыт,
// он перехватывает клавиатуру. Свой календарь фокус у поля не забирает.

// Приводит набранное к виду дд.мм.гггг: «05112026» и «5.11.2026» → «05.11.2026»
function formatDateText(text) {
  // Дата в формате ГГГГ-ММ-ДД: так её могут вставить из буфера обмена
  const iso = text.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    return `${iso[3]}.${iso[2]}.${iso[1]}`;
  }

  const maxLengths = [2, 2, 4]; // день, месяц, год
  const parts = [""];
  for (const char of text) {
    const last = parts.length - 1;
    if (/\d/.test(char)) {
      if (parts[last].length < maxLengths[last]) {
        parts[last] += char;
      } else if (last < 2) {
        parts.push(char);
      }
    } else if (last < 2 && parts[last]) {
      // Разделитель: часть закончена, одну цифру дополняем нулём
      parts[last] = parts[last].padStart(2, "0");
      parts.push("");
    }
  }
  return parts.join(".");
}

// «05.11.2026» → «2026-11-05». Если дата неполная или такой нет — пустая строка
function parseDateText(text) {
  const match = formatDateText(text).match(/^(\d{2})\.(\d{2})\.(\d{2}|\d{4})$/);
  if (!match) {
    return "";
  }
  const [, day, month] = match;
  const year = match[3].length === 2 ? `20${match[3]}` : match[3];
  const key = `${year}-${month}-${day}`;
  // 31 февраля JS превратит в 3 марта — по несовпадению и узнаём ошибку
  return toDateKey(parseInputDate(key)) === key ? key : "";
}

// field    — обёртка поля, кнопки и календаря;
// onChange — функция, которую вызываем, когда дата изменилась.
function createDatePicker({ field, onChange }) {
  const input = field.querySelector(".date__input");
  const toggleButton = field.querySelector(".date__toggle");
  const calendar = field.querySelector(".date__calendar");
  const title = field.querySelector(".date__title");
  const grid = field.querySelector(".date__grid");
  let shownMonth = new Date(); // первый день показанного месяца

  const getValue = () => parseDateText(input.value);

  function setValue(key) {
    input.value = formatDateText(key);
    onChange();
  }

  function renderCalendar() {
    const year = shownMonth.getFullYear();
    const month = shownMonth.getMonth();
    const selectedKey = getValue();
    const todayKey = toDateKey(new Date());

    title.textContent = shownMonth.toLocaleDateString("ru-RU", {
      month: "long",
      year: "numeric",
    });
    grid.replaceChildren();

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(year, month, day);
      const key = toDateKey(date);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "date__day";
      button.textContent = day;
      button.setAttribute("aria-label", formatDate(date));
      button.classList.toggle("date__day_off", isNonWorkingDay(date));
      button.classList.toggle("date__day_today", key === todayKey);
      button.classList.toggle("date__day_selected", key === selectedKey);
      if (day === 1) {
        // Неделя с понедельника: у воскресенья getDay() = 0, а столбец — седьмой
        button.style.gridColumnStart = date.getDay() || 7;
      }
      button.addEventListener("click", () => {
        setValue(key);
        input.focus();
        close();
      });
      grid.append(button);
    }
  }

  function showMonth(year, month) {
    shownMonth = new Date(year, month, 1);
    renderCalendar();
  }

  // Открываем на месяце введённой даты, а если её нет — на текущем
  function open() {
    const key = getValue();
    const date = key ? parseInputDate(key) : new Date();
    showMonth(date.getFullYear(), date.getMonth());
    calendar.hidden = false;
    toggleButton.setAttribute("aria-expanded", "true");
  }

  function close() {
    calendar.hidden = true;
    toggleButton.setAttribute("aria-expanded", "false");
  }

  input.addEventListener("click", () => {
    if (calendar.hidden) {
      open();
      if (getValue()) {
        input.select(); // дата уже есть — новая сразу заменит её
      }
    }
  });

  input.addEventListener("input", () => {
    // Точки ставим, только когда печатают в конце: иначе курсор прыгал бы
    if (input.selectionStart === input.value.length) {
      input.value = formatDateText(input.value);
    }
    onChange();
    // Дата набрана целиком — календарь больше не нужен
    if (input.value.length === 10 && getValue()) {
      close();
    }
  });

  input.addEventListener("keydown", (evt) => {
    if (evt.key === "Enter") {
      close(); // Enter отправит форму
    }
  });

  field.addEventListener("keydown", (evt) => {
    if (evt.key === "Escape" && !calendar.hidden) {
      input.focus();
      close();
    }
  });

  toggleButton.addEventListener("click", () => {
    if (calendar.hidden) {
      input.focus();
      open();
    } else {
      close();
    }
  });

  field.querySelectorAll("[data-months]").forEach((button) => {
    button.addEventListener("click", () => {
      showMonth(
        shownMonth.getFullYear(),
        shownMonth.getMonth() + Number(button.dataset.months),
      );
    });
  });

  // Нажатия мышью в календаре не забирают фокус у поля
  calendar.addEventListener("mousedown", (evt) => evt.preventDefault());
  toggleButton.addEventListener("mousedown", (evt) => evt.preventDefault());

  // Фокус ушёл за пределы поля — закрываем и приводим дату к полному виду
  field.addEventListener("focusout", (evt) => {
    if (!field.contains(evt.relatedTarget)) {
      const key = getValue();
      if (key) {
        input.value = formatDateText(key);
      }
      close();
    }
  });

  return { getValue, setValue, isEmpty: () => input.value.trim() === "" };
}
