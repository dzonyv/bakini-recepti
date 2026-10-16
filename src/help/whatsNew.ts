import type { IconName } from "../components/Icon"

export type WhatsNewItem = {
  icon: IconName

  title: string

  text: string

  /** Help topic opened by "Više u Pomoći". */
  topic: string
}

/**
 * "Šta je novo" after a reload into a new version. Add an entry with a new id when a release has
 * something members should know about; the newest entry is shown once per device.
 */
export const WHATS_NEW: {
  id: string
  items: WhatsNewItem[]
} = {
  id: "2026-10-16-kuhinja",
  items: [
    { icon: "basket", title: "Spisak za kupovinu", text: "Sastojci sa recepta jednim dodirom, bez onoga što imate u ostavi.", topic: "spisak" },
    { icon: "calendar", title: "Nedeljni jelovnik", text: "Rasporedite jela po danima, pa celu nedelju na spisak.", topic: "jelovnik" },
    { icon: "clock", title: "Tajmer iz koraka", text: "Dodirnite vreme u koraku i tajmer kreće sam.", topic: "tajmer" },
    { icon: "book", title: "Moj dnevnik", text: "Zabeležite kad ste kuvali i svoju napomenu uz recept.", topic: "dnevnik" },
  ],
}
