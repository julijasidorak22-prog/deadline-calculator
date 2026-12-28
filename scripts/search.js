// ===== Поиск по видам сроков =====

// Разбивает текст на слова: без регистра, «ё» = «е», номера статей целиком (213.24)
function splitWords(text) {
  return (
    text
      .toLowerCase()
      .replace(/ё/g, "е")
      .match(/\d+(\.\d+)*|[a-zа-я]+/g) || []
  );
}

// Подходит ли слово из описания под слово запроса.
// Числа сравниваем строго, чтобы «15» не находило ст. 155, но «213» находило 213.8.
// У длинных слов отбрасываем две последние буквы: так «расходы» найдут «расходах»,
// а «кассация» — «кассационная».
function matchesWord(word, query) {
  if (/^\d/.test(query)) {
    return word === query || word.startsWith(`${query}.`);
  }
  const stem = query.length >= 6 ? query.slice(0, -2) : query;
  return word.startsWith(stem);
}

// Ищем сначала в названии, кодексе и норме. Если там пусто — ещё и в подсказке
// о дате события: например, слово «реестр» есть только в ней.
function searchDeadlineTypes(types, query) {
  const queryWords = splitWords(query);
  const findIn = (getText) =>
    types.filter((type) => {
      const words = splitWords(getText(type));
      return queryWords.every((queryWord) =>
        words.some((word) => matchesWord(word, queryWord)),
      );
    });

  const getMainText = (type) => `${type.title} ${type.group} ${type.basis}`;
  const found = findIn(getMainText);
  return found.length > 0
    ? found
    : findIn((type) => `${getMainText(type)} ${type.start}`);
}
