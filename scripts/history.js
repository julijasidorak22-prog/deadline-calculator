// ===== История расчётов в localStorage =====
// Храним только вид срока и дату события, а сам срок каждый раз считаем заново:
// если исправим норму или календарь, старые записи тоже станут верными.

const HISTORY_KEY = "deadline-history";
const HISTORY_LIMIT = 10;

// Запись годится, если вид срока ещё существует, а дата похожа на дату
function isValidRecord(record) {
  return (
    Boolean(record) &&
    deadlineTypes.some((type) => type.id === record.typeId) &&
    /^\d{4}-\d{2}-\d{2}$/.test(record.startDate)
  );
}

// try/catch нужен, потому что localStorage бывает недоступен
// (приватный режим, запрет в настройках), а данные в нём — повреждены.
function loadHistory() {
  try {
    const records = JSON.parse(localStorage.getItem(HISTORY_KEY));
    return Array.isArray(records) ? records.filter(isValidRecord) : [];
  } catch (err) {
    return [];
  }
}

function saveHistory(records) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(records));
  } catch (err) {
    console.warn("История не сохранена:", err);
  }
}

// Новый расчёт ставим первым; повтор не дублируем, а поднимаем наверх
function addToHistory(records, record) {
  const others = records.filter(
    (item) =>
      item.typeId !== record.typeId || item.startDate !== record.startDate,
  );
  return [record, ...others].slice(0, HISTORY_LIMIT);
}
