/** Names one after another, as the language joins them: "a, b and c". */
export const listOf = (locale: string, names: readonly string[]) =>
  new Intl.ListFormat(locale, { type: 'conjunction' }).format(names);
