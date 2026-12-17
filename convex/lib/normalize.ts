// Serbian Latin search key: case- and diacritic-insensitive, so "corba" finds "čorba".
// "đ" has no Unicode decomposition and is spelled "dj" by convention.
export function normalize(value: string): string {
  return value
    .replace(/đ/g, "dj")
    .replace(/Đ/g, "Dj")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Key for comparing a search with a name: punctuation counts as a space, so "zivka cacak" finds
 * "Živka, Čačak". Symbols such as emoji stay. Text of punctuation alone is kept as it is, so a
 * search for it finds nothing instead of turning into an empty search that matches every recipe.
 */
export function searchKey(value: string): string {
  const text = normalize(value)
  return normalize(text.replace(/\p{P}+/gu, " ")) || text
}

/** URL- and key-safe form of a name: "Supe i corbe" -> "supe-i-corbe". */
export function slugify(value: string): string {
  return normalize(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}
