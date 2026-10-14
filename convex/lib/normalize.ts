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

/** URL- and key-safe form of a name: "Supe i corbe" -> "supe-i-corbe". */
export function slugify(value: string): string {
  return normalize(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}
