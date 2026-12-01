import type { IconName } from "../components/Icon"

export type WhatsNewItem = {
  icon: IconName

  title: string

  text: string

  /** Help topic opened by "Više u Pomoći". */
  topic?: string
}

export type WhatsNewRelease = {
  /** The release in package.json and CHANGELOG.md that brought these items. */
  version: string

  items: WhatsNewItem[]
}

/**
 * "Šta je novo", newest release first. Add an entry when a release has something members should
 * know about (AGENTS.md, "Versioning"); after an update the newest entry is shown once per device,
 * and the version in the footer opens all of them.
 */
export const WHATS_NEW: WhatsNewRelease[] = [
  {
    version: "1.5.1",
    items: [
      {
        icon: "book",
        title: "Recept se otvara sa cele kartice",
        text: "Dodirnite bilo gde na kartici recepta, i na fotografiju. Srce i dalje samo dodaje recept u omiljene.",
        topic: "recepti",
      },
      {
        icon: "clock",
        title: "Vreme u satima",
        text: "Dugi recepti sada pišu „2 h 30 min” umesto „150 min”.",
      },
    ],
  },
  {
    version: "1.5.0",
    items: [
      {
        icon: "offline",
        title: "Recepti i bez interneta",
        text: "Recepti koje ste otvarali na ovom telefonu otvaraju se i kad u kuhinji nema signala, zajedno sa tajmerima i kuvanjem korak po korak.",
        topic: "bez-interneta",
      },
      {
        icon: "printer",
        title: "Porodični kuvar",
        text: "Izaberite recepte, a aplikacija od njih napravi knjižicu sa sadržajem i fotografijama, za štampu ili PDF.",
        topic: "kuvar",
      },
    ],
  },
  {
    version: "1.4.0",
    items: [
      {
        icon: "user",
        title: "Jednostavan prikaz",
        text: "Velika dugmad i samo ono najvažnije: recepti, kuvanje i dodavanje recepta pričom, fotografijom ili pitanje po pitanje. Uključite ga u „Nalog”, važi samo na tom telefonu.",
        topic: "jednostavan-prikaz",
      },
    ],
  },
  {
    version: "1.3.0",
    items: [
      {
        icon: "book",
        title: "Baka čuva i pogrešne linkove",
        text: "Ako link vodi na recept koji je obrisan ili na stranicu koje nema, baka ostavi ceduljicu i vrati vas u kuvar.",
        topic: "deljenje",
      },
    ],
  },
  {
    version: "1.2.0",
    items: [
      {
        icon: "camera",
        title: "Recept sa fotografije",
        text: "Fotografišite recept iz bakine sveske ili sa isečka, a AI ga prepiše i popuni formu.",
        topic: "dodavanje",
      },
    ],
  },
  {
    version: "1.1.0",
    items: [
      {
        icon: "bulb",
        title: "Novosti uvek pri ruci",
        text: "Dodirnite broj verzije na dnu ekrana i pogledajte šta je stiglo u svakoj verziji.",
        topic: "nova-verzija",
      },
    ],
  },
  {
    version: "1.0.0",
    items: [
      {
        icon: "basket",
        title: "Spisak za kupovinu",
        text: "Sastojci sa recepta jednim dodirom, bez onoga što imate u ostavi.",
        topic: "spisak",
      },
      {
        icon: "calendar",
        title: "Nedeljni jelovnik",
        text: "Rasporedite jela po danima, pa celu nedelju na spisak.",
        topic: "jelovnik",
      },
      {
        icon: "clock",
        title: "Tajmer iz koraka",
        text: "Dodirnite vreme u koraku i tajmer kreće sam.",
        topic: "tajmer",
      },
      {
        icon: "book",
        title: "Moj dnevnik",
        text: "Zabeležite kad ste kuvali i svoju napomenu uz recept.",
        topic: "dnevnik",
      },
    ],
  },
]
