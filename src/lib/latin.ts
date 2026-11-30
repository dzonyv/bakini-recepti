import { srRS } from "@clerk/localizations"

// Serbian Cyrillic maps to Latin letter by letter; the two-letter Latin spellings come first.
const CYRILLIC_TO_LATIN: Record<string, string> = {
  Љ: "Lj",
  Њ: "Nj",
  Џ: "Dž",
  љ: "lj",
  њ: "nj",
  џ: "dž",
  А: "A",
  Б: "B",
  В: "V",
  Г: "G",
  Д: "D",
  Ђ: "Đ",
  Е: "E",
  Ж: "Ž",
  З: "Z",
  И: "I",
  Ј: "J",
  К: "K",
  Л: "L",
  М: "M",
  Н: "N",
  О: "O",
  П: "P",
  Р: "R",
  С: "S",
  Т: "T",
  Ћ: "Ć",
  У: "U",
  Ф: "F",
  Х: "H",
  Ц: "C",
  Ч: "Č",
  Ш: "Š",
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  ђ: "đ",
  е: "e",
  ж: "ž",
  з: "z",
  и: "i",
  ј: "j",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  ћ: "ć",
  у: "u",
  ф: "f",
  х: "h",
  ц: "c",
  ч: "č",
  ш: "š",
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

type Strings = {
  [key: string]: string | Strings
}

const VERIFY_CODE = {
  formTitle: "Kôd za potvrdu",
  resendButton: "Niste dobili kôd? Pošalji ponovo",
}

// Strings Clerk's sr-RS leaves out (it falls back to English) that members can meet: the
// sign-in and sign-up forms, the bot check, and confirming identity before a password change.
const MISSING: Strings = {
  formFieldInputPlaceholder__emailAddress: "Unesite e-mail adresu",
  formFieldInputPlaceholder__emailAddress_username: "Unesite e-mail ili korisničko ime",
  formFieldInputPlaceholder__firstName: "Ime",
  formFieldInputPlaceholder__lastName: "Prezime",
  formFieldInputPlaceholder__password: "Unesite lozinku",
  formFieldInputPlaceholder__signUpPassword: "Smislite lozinku",
  formFieldInputPlaceholder__username: "Unesite korisničko ime",
  formFieldInputPlaceholder__phoneNumber: "Unesite broj telefona",
  formFieldInputPlaceholder__backupCode: "Unesite rezervni kôd",
  formFieldInput__emailAddress_format: "Primer: ime@primer.rs",
  signIn: {
    start: {
      titleCombined: "Nastavi na {{applicationName}}",
    },
    passwordCompromised: {
      title: "Lozinka je kompromitovana",
    },
    passwordUntrusted: {
      title: "Lozinka nije pouzdana",
    },
    protectCheck: {
      loading: "Učitavanje…",
      retryButton: "Pokušaj ponovo",
      subtitle: "Sačekajte trenutak dok proveravamo zahtev.",
      title: "Provera zahteva",
    },
    emailLink: {
      clientMismatch: {
        title: "Link za potvrdu ne važi na ovom uređaju",
        subtitle: "Otvorite link na uređaju i u browseru u kom ste započeli prijavu.",
      },
      verifiedTransferable: {
        title: "E-mail je potvrđen",
        subtitle: "Vratite se na prvobitnu karticu da biste nastavili.",
      },
    },
  },
  signUp: {
    start: {
      actionLink__use_email: "Koristi e-mail",
      actionLink__use_phone: "Koristi telefon",
    },
    protectCheck: {
      loading: "Učitavanje…",
      retryButton: "Pokušaj ponovo",
      subtitle: "Sačekajte trenutak dok proveravamo zahtev.",
      title: "Provera zahteva",
    },
    emailLink: {
      clientMismatch: {
        title: "Link za potvrdu ne važi na ovom uređaju",
        subtitle: "Otvorite link na uređaju i u browseru u kom ste započeli registraciju.",
      },
    },
  },
  reverification: {
    alternativeMethods: {
      actionLink: "Pomoć",
      actionText: "Nemate nijedno od ovoga?",
      blockButton__backupCode: "Koristi rezervni kôd",
      blockButton__emailCode: "Pošalji kôd na {{identifier}}",
      blockButton__passkey: "Koristi passkey",
      blockButton__password: "Nastavi sa lozinkom",
      blockButton__phoneCode: "Pošalji SMS kôd na {{identifier}}",
      blockButton__totp: "Koristi aplikaciju za autentifikaciju",
      getHelp: {
        blockButton__emailSupport: "Pišite podršci",
        content: "Ako ne možete da potvrdite nalog, javite se administratoru porodičnih recepata.",
        title: "Pomoć",
      },
      subtitle: "Imate problem? Možete koristiti bilo koji od ovih načina potvrde.",
      title: "Drugi način potvrde",
    },
    backupCodeMfa: {
      subtitle: "Unesite rezervni kôd koji ste dobili pri uključivanju potvrde u dva koraka.",
      title: "Unesite rezervni kôd",
    },
    emailCode: {
      ...VERIFY_CODE,
      subtitle: "Unesite kôd poslat na vaš e-mail da biste nastavili.",
      title: "Potrebna je potvrda",
    },
    noAvailableMethods: {
      message: "Potvrda nije moguća: nijedan način potvrde nije podešen.",
      subtitle: "Došlo je do greške",
      title: "Nalog ne može da se potvrdi",
    },
    passkey: {
      blockButton__passkey: "Koristi passkey",
      subtitle: "Passkey potvrđuje vaš identitet. Uređaj može tražiti otisak prsta, lice ili otključavanje ekrana.",
      title: "Koristite passkey",
    },
    password: {
      actionLink: "Drugi način potvrde",
      subtitle: "Unesite trenutnu lozinku da biste nastavili.",
      title: "Potrebna je potvrda",
    },
    phoneCode: {
      ...VERIFY_CODE,
      subtitle: "Unesite kôd poslat na vaš telefon da biste nastavili.",
      title: "Potrebna je potvrda",
    },
    phoneCodeMfa: {
      ...VERIFY_CODE,
      subtitle: "Unesite kôd poslat na vaš telefon da biste nastavili.",
      title: "Potrebna je potvrda",
    },
    totpMfa: {
      formTitle: "Kôd za potvrdu",
      subtitle: "Unesite kôd iz aplikacije za autentifikaciju da biste nastavili.",
      title: "Potrebna je potvrda",
    },
  },
  unstable__errors: {
    action_blocked: "Radnja trenutno nije moguća. Pokušajte kasnije.",
    form_new_password_matches_current: "Nova lozinka ne sme biti ista kao trenutna.",
    form_password_matches_identifier: "Lozinka ne sme biti ista kao e-mail adresa, broj telefona ili korisničko ime.",
    form_password_untrusted__sign_in:
      "Lozinka je možda kompromitovana. Prijavite se na drugi način; posle prijave ćete morati da promenite lozinku.",
    oauth_access_denied: "Niste dozvolili pristup nalogu.",
    protect_check_execution_failed: "Provera nije završena. Pokušajte ponovo.",
    protect_check_invalid_script: "Provera ne može da se učita. Pokušajte kasnije.",
    protect_check_invalid_sdk_url: "Provera ne može da počne. Pokušajte kasnije.",
    protect_check_required:
      "Za ovu prijavu je potrebna dodatna provera. Pokušajte ponovo ili se prijavite na drugi način.",
    protect_check_script_load_failed: "Provera ne može da se učita, možda zbog veze sa internetom. Pokušajte ponovo.",
    protect_check_timed_out: "Provera nije završena na vreme. Pokušajte ponovo.",
    protect_check_unsupported_environment: "Provera ne radi u ovom browseru. Otvorite aplikaciju u običnom browseru.",
  },
}

/** Adds the missing strings without replacing anything Clerk already translates. */
function fillMissing<T>(base: T, extra: Strings): T {
  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  for (const [key, value] of Object.entries(extra)) {
    const current = result[key]
    if (typeof value === "string") {
      if (current === undefined) result[key] = value
    } else {
      result[key] = fillMissing(current && typeof current === "object" ? current : {}, value)
    }
  }
  return result as T
}

// Strings that replace Clerk's own on the sign-in screen: Clerk's sr-RS uses "ti" and the male
// form ("Dobro došao"), while the app addresses members with "Vi". The waitlist strings are the
// "request access" path members without an account take.
const REPLACED: Strings = {
  signIn: {
    start: {
      title: "Prijavite se",
      subtitle: "Dobro došli u porodični kuvar.",
      actionText: "Nemate nalog?",
      actionText__join_waitlist: "Nemate nalog?",
      actionLink__join_waitlist: "Zatražite pristup",
    },
  },
  waitlist: {
    start: {
      title: "Zatražite pristup",
      subtitle: "Unesite e-mail adresu. Kada vam odobre pristup, na nju stiže poziv.",
      formButton: "Zatražite pristup",
      actionText: "Već imate nalog?",
      actionLink: "Prijavite se",
    },
    success: {
      title: "Zahtev je poslat",
      subtitle: "Poziv stiže na vaš e-mail čim vam odobre pristup.",
      message: "Uskoro ćete biti preusmereni…",
    },
  },
}

/** Replaces the given strings, keeping everything else. */
function replace<T>(base: T, extra: Strings): T {
  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  for (const [key, value] of Object.entries(extra)) {
    const current = result[key]
    result[key] =
      typeof value === "string" ? value : replace(current && typeof current === "object" ? current : {}, value)
  }
  return result as T
}

// Clerk's sr-RS strings mix Cyrillic and Latin; the app is Serbian in Latin script only.
export const srLatin = replace(fillMissing(transliterate(srRS), MISSING), REPLACED)
