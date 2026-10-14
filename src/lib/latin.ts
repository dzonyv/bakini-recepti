import { srRS } from "@clerk/localizations"

// Serbian Cyrillic maps to Latin letter by letter; the two-letter Latin spellings come first.
const CYRILLIC_TO_LATIN: Record<string, string> = {
  Љ: "Lj", Њ: "Nj", Џ: "Dž", љ: "lj", њ: "nj", џ: "dž",
  А: "A", Б: "B", В: "V", Г: "G", Д: "D", Ђ: "Đ", Е: "E", Ж: "Ž", З: "Z", И: "I", Ј: "J", К: "K",
  Л: "L", М: "M", Н: "N", О: "O", П: "P", Р: "R", С: "S", Т: "T", Ћ: "Ć", У: "U", Ф: "F", Х: "H",
  Ц: "C", Ч: "Č", Ш: "Š",
  а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "đ", е: "e", ж: "ž", з: "z", и: "i", ј: "j", к: "k",
  л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", ћ: "ć", у: "u", ф: "f", х: "h",
  ц: "c", ч: "č", ш: "š",
}

export function toLatin(text: string): string {
  return text.replace(/[Ѐ-ӿ]/g, (letter) => CYRILLIC_TO_LATIN[letter] ?? letter)
}

function transliterate<T>(value: T): T {
  if (typeof value === "string") return toLatin(value) as T
  if (Array.isArray(value)) return value.map(transliterate) as T
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, transliterate(item)])) as T
  return value
}

// Clerk's sr-RS strings mix Cyrillic and Latin; the app is Serbian in Latin script only.
export const srLatin = transliterate(srRS)
