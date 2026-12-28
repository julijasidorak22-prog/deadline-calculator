// ===== Экспорт срока в календарь (.ics, стандарт RFC 5545) =====

// Запятые, точки с запятой и переносы строк в тексте нужно экранировать
function escapeIcsText(text) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

// Строка файла не должна быть длиннее 75 байт, продолжение начинается с пробела.
// Русская буква занимает 2 байта, поэтому считаем байты, а не символы.
function foldIcsLine(line) {
  const encoder = new TextEncoder();
  let result = "";
  let size = 0;
  for (const char of line) {
    const charSize = encoder.encode(char).length;
    if (size + charSize > 75) {
      result += "\r\n ";
      size = 1;
    }
    result += char;
    size += charSize;
  }
  return result;
}

// Событие на весь день с напоминанием за 3 дня.
// DTEND не входит в событие, поэтому это следующий день.
function buildIcs(type, startDate, deadline) {
  const toIcsDate = (date) => toDateKey(date).replaceAll("-", "");
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+/, "");
  const description =
    `Дата события: ${formatDate(startDate)}\n` +
    `Основание: ${type.basis}\n` +
    "Расчёт справочный, проверьте срок перед подачей.";

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//deadline-calculator//RU",
    "BEGIN:VEVENT",
    `UID:${type.id}-${toDateKey(startDate)}@deadline-calculator`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${toIcsDate(deadline)}`,
    `DTEND;VALUE=DATE:${toIcsDate(addDays(deadline, 1))}`,
    `SUMMARY:${escapeIcsText(`Последний день: ${type.title}`)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-P3D",
    "DESCRIPTION:Через 3 дня истекает срок",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(foldIcsLine)
    .join("\r\n");
}

// Скачиваем файл: создаём временную ссылку и «нажимаем» на неё
function downloadIcs(type, startDate, deadline) {
  const blob = new Blob([buildIcs(type, startDate, deadline)], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `srok-${toDateKey(deadline)}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
