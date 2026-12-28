// ===== Поле «Вид срока»: список с поиском =====
// Обычный <select> не умеет искать, поэтому список рисуем сами.
// Роли combobox, listbox и option нужны программам экранного доступа.
//
// input    — поле, в которое вводят запрос;
// list     — блок со списком;
// onChange — функция, которую вызываем, когда выбор изменился.

function createTypePicker({ input, list, onChange }) {
  let selectedId = "";
  let options = []; // элементы списка, которые сейчас показаны
  let activeIndex = -1; // вариант, подсвеченный стрелками

  const isOpen = () => !list.hidden;
  const getSelectedType = () =>
    deadlineTypes.find((type) => type.id === selectedId);

  function setActive(index) {
    activeIndex = index;
    options.forEach((option, i) => {
      option.classList.toggle("picker__option_active", i === index);
    });
    if (index >= 0) {
      input.setAttribute("aria-activedescendant", options[index].id);
      options[index].scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  }

  // Рисуем варианты, сгруппированные по кодексам
  function renderOptions(types) {
    const groups = {};
    list.replaceChildren();
    types.forEach((type) => {
      if (!groups[type.group]) {
        const group = document.createElement("div");
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", type.group);
        const title = document.createElement("div");
        title.className = "picker__group";
        title.setAttribute("aria-hidden", "true");
        title.textContent = type.group;
        group.append(title);
        list.append(group);
        groups[type.group] = group;
      }
      const option = document.createElement("div");
      option.className = "picker__option";
      option.id = `option-${type.id}`;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", String(type.id === selectedId));
      option.textContent = type.title;
      option.addEventListener("click", () => {
        select(type.id);
        close();
      });
      groups[type.group].append(option);
    });

    if (types.length === 0) {
      const empty = document.createElement("div");
      empty.className = "picker__empty";
      empty.setAttribute("role", "status");
      empty.textContent = "Ничего не найдено — измените запрос";
      list.append(empty);
    }
    options = [...list.querySelectorAll(".picker__option")];
  }

  // Срок уже выбран — в поле его название, поэтому показываем весь список.
  // Иначе в поле запрос, и показываем только подходящее.
  function open() {
    const query = selectedId ? "" : input.value;
    renderOptions(searchDeadlineTypes(deadlineTypes, query));
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    setActive(
      options.findIndex((option) => option.id === `option-${selectedId}`),
    );
  }

  function close() {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    setActive(-1);
  }

  // Выбираем срок по id; пустая строка снимает выбор
  function select(id) {
    const isChanged = id !== selectedId;
    selectedId = id;
    if (id) {
      input.value = getSelectedType().title;
    }
    if (isChanged) {
      onChange();
    }
  }

  // Начали печатать — прежний выбор сбрасываем и ищем заново
  input.addEventListener("input", () => {
    select("");
    open();
    if (input.value.trim() && options.length > 0) {
      setActive(0); // Enter сразу выберет первый найденный
    }
  });

  input.addEventListener("focus", () => {
    input.select(); // чтобы новый запрос заменил старый текст
  });
  input.addEventListener("click", () => {
    if (!isOpen()) {
      open();
    }
  });

  input.addEventListener("keydown", (evt) => {
    if (evt.key === "ArrowDown" || evt.key === "ArrowUp") {
      evt.preventDefault();
      if (!isOpen()) {
        open();
        return;
      }
      if (options.length > 0) {
        const step = evt.key === "ArrowDown" ? 1 : -1;
        const start = activeIndex < 0 && step < 0 ? 0 : activeIndex;
        // С последнего варианта переходим на первый, с первого — на последний
        setActive((start + step + options.length) % options.length);
      }
    } else if (evt.key === "Enter" && isOpen()) {
      evt.preventDefault(); // выбираем вариант, а не отправляем форму
      if (activeIndex >= 0) {
        options[activeIndex].click();
      }
    } else if (evt.key === "Escape" && isOpen()) {
      evt.preventDefault();
      close();
    }
  });

  // Нажатие на список не должно забирать фокус у поля, иначе список закроется
  list.addEventListener("mousedown", (evt) => evt.preventDefault());
  input.addEventListener("blur", close);

  return { getSelectedType, select };
}
