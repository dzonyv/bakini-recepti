import type { IconName } from "../components/Icon"
import type { Screen } from "../lib/route"

export type HelpTopic = {
  id: string

  icon: IconName

  title: string

  /** Short numbered steps, using the button names exactly as the app shows them. */
  steps: string[]

  /** Extra words people may search for. */
  keywords: string

  /** "Pokaži mi" opens this screen. */
  screen?: Screen

  adminOnly?: boolean
}

/** The user guide in the "Pomoć" screen. Keep button names in sync with the app. */
export const HELP_TOPICS: HelpTopic[] = [
  {
    id: "recepti",
    icon: "search",
    title: "Pronalaženje recepata",
    steps: [
      "Na ekranu „Recepti” upišite naziv jela ili sastojak u polje za pretragu, na primer „pasulj”. Kvačice (č, ć, š) nisu potrebne. Pretraga nalazi i ime iz polja „Od koga je recept”, na primer „baka”.",
      "Dodirnite kategoriju ispod pretrage, na primer „Glavno jelo”, da vidite samo ta jela.",
      "„Filteri” biraju težinu, vreme pripreme i redosled. Potvrdite sa „Prikaži recepte”.",
      "Recept otvarate dodirom bilo gde na njegovoj kartici; srce samo dodaje recept u omiljene.",
      "Ne znate šta da kuvate? Dodirnite „Iznenadi me” i otvoriće se nasumičan recept.",
      "Oznaka „Novo” stoji na receptima koje su drugi dodali od vaše prethodne posete.",
    ],
    keywords: "pretraga traži kategorija filter iznenadi nasumično novo baka poreklo od koga",
    screen: { kind: "list" },
  },
  {
    id: "dodavanje",
    icon: "plus",
    title: "Dodavanje recepta",
    steps: [
      "Dodirnite „Dodaj” u donjoj traci (na računaru „Dodaj recept”).",
      "Najlakše je ispričati recept: u delu „AI pomoćnik” dodirnite „Diktiraj ceo recept” i recite naziv, sastojke sa količinama i korake. Zatim dodirnite „Napravi predlog”.",
      "Recept iz sveske ili sa isečka dodirnite „Fotografiši recept”. AI prepiše tekst u polje „Tekst recepta”; ispravite pogrešno pročitane reči, pa dodirnite „Napravi predlog”.",
      "Proverite šta je AI upisao i ispravite ako treba.",
      "U polje „Od koga je recept” možete upisati čiji je recept, na primer „Baka Mila”. Nije obavezno, a AI ga ne popunjava. Ime se vidi ispod naziva recepta i u štampanom kuvaru.",
      "Fotografiju dodajte preko „Dodaj fotografiju”.",
      "Na kraju dodirnite „Sačuvaj recept” na dnu ekrana.",
    ],
    keywords: "novi recept diktiranje glas ai fotografija slika sačuvaj sveska rukopis isečak od koga poreklo baka",
    screen: { kind: "new" },
  },
  {
    id: "kuvanje",
    icon: "chef",
    title: "Kuvanje korak po korak",
    steps: [
      "Otvorite recept i dodirnite „Kuvaj korak po korak”.",
      "Prvo vidite sastojke, pa dodirnite „Počni”. Zatim „Sledeći” i „Prethodni” vode kroz korake, jedan po jedan, velikim slovima.",
      "Dok je ovaj prikaz otvoren, ekran telefona se ne gasi.",
      "Na telefonu možete i bez toga: „Ne gasi ekran” na receptu drži ekran upaljenim.",
      "Dodirnite „Gotovo” ili × kad završite.",
    ],
    keywords: "režim kuvanja koraci ekran se gasi ne gasi",
  },
  {
    id: "tajmer",
    icon: "clock",
    title: "Tajmer",
    steps: [
      "U koracima recepta vreme je zeleno dugme, na primer „40 minuta” ili „pola sata”.",
      "Dodirnite ga i tajmer počinje da odbrojava. Vidi se iznad donje navigacije (na računaru u uglu ekrana), i kad pređete na drugi ekran.",
      "Dok tajmer radi, dugme u koraku pokazuje preostalo vreme; ponovni dodir ne pokreće isti tajmer dvaput.",
      "Kad radi više tajmera, vidi se onaj koji prvi ističe; „+ još” prikazuje ostale. Istovremeno može raditi najviše 5.",
      "Kad vreme istekne, telefon zavibrira i oglasi se zvuk.",
      "× zaustavlja tajmer, a kvačica sklanja tajmer koji je istekao.",
    ],
    keywords: "odbrojavanje minuta vreme alarm zvuk",
  },
  {
    id: "porcije",
    icon: "check",
    title: "Porcije i označavanje",
    steps: [
      "Kod sastojaka su dugmad − i + za broj porcija. Količine se same preračunaju.",
      "„Vrati” vraća broj porcija iz recepta.",
      "Dodirnite sastojak kad ga pripremite i biće precrtan. Dodirnite korak kad ga završite i dobiće zelenu kvačicu.",
    ],
    keywords: "porcija količina preračunaj štikliraj precrtaj",
  },
  {
    id: "omiljeni",
    icon: "heart",
    title: "Omiljeni recepti",
    steps: [
      "Dodirnite srce na kartici ili na receptu.",
      "Svi omiljeni su na ekranu „Omiljeni” u donjoj traci. Vaši omiljeni su samo vaši.",
    ],
    keywords: "srce omiljeno sačuvaj",
    screen: { kind: "favorites" },
  },
  {
    id: "spisak",
    icon: "basket",
    title: "Spisak za kupovinu",
    steps: [
      "Na receptu izaberite broj porcija, pa dodirnite „Na spisak za kupovinu”.",
      "Sastojke koje imate u ostavi aplikacija preskače. Isti sastojak iz više recepata spaja u jedan red.",
      "Spisak je u „Kuhinja” → „Spisak”. Tu možete upisati i bilo šta drugo, na primer „hleb”.",
      "U prodavnici dodirnite stavku kad je kupite, a na kraju „Obriši kupljeno”.",
    ],
    keywords: "kupovina prodavnica nabavka spisak",
    screen: { kind: "shopping" },
  },
  {
    id: "jelovnik",
    icon: "calendar",
    title: "Nedeljni jelovnik",
    steps: [
      "Na receptu podesite broj porcija, dodirnite „U jelovnik” i izaberite dan. Recept se dodaje za taj broj porcija.",
      "Ili otvorite „Kuhinja” → „Jelovnik” i kod dana dodirnite „Izaberi jelo”. Jelo se dodaje za onoliko porcija koliko piše u receptu.",
      "Ispod svakog jela dugmad − i + menjaju broj porcija za taj dan.",
      "Strelice menjaju nedelju.",
      "„Sve na spisak za kupovinu” stavlja sastojke cele nedelje na spisak, preračunate za porcije iz jelovnika.",
    ],
    keywords: "plan nedelja dan ručak večera meni porcije osobe",
    screen: { kind: "menu" },
  },
  {
    id: "ostava",
    icon: "home",
    title: "Ostava",
    steps: [
      "U „Kuhinja” → „Ostava” dodajte sastojke koje imate kod kuće.",
      "Ispod se pojavljuju recepti koje možete skuvati, sa onim što vam još nedostaje.",
      "Sastojci iz ostave se ne dodaju na spisak za kupovinu.",
    ],
    keywords: "kod kuće imam šta mogu da skuvam",
    screen: { kind: "pantry" },
  },
  {
    id: "dnevnik",
    icon: "book",
    title: "Moj dnevnik",
    steps: [
      "Na dnu recepta je „Moj dnevnik”, koji vidite samo vi.",
      "„Zabeleži današnje kuvanje” beleži da ste skuvali recept, pa vidite koliko puta i kojih dana.",
      "Recept se beleži jednom dnevno; posle toga piše „Danas skuvano”. × pored datuma briše zapis tog dana.",
      "U „Moja beleška” zapišite svoju napomenu, na primer „manje soli”, i dodirnite „Sačuvaj belešku”.",
    ],
    keywords: "beleška napomena skuvao istorija",
  },
  {
    id: "deljenje",
    icon: "share",
    title: "Deljenje i štampanje",
    steps: [
      "„Podeli” na receptu šalje link preko Vibera, WhatsApp-a ili poruke. Na računaru kopira link.",
      "Link otvara recept i osobi bez naloga, ali samo taj recept i samo za čitanje. Članu porodice otvara recept u aplikaciji.",
      "Link važi 30 dana; kada ponovo podelite recept, poslati link važi još 30. Ko ga dobije može da ga prosledi dalje.",
      "„Prekini deljenje” na receptu isključuje link. Vide ga onaj ko je podelio recept, autor recepta i administrator.",
      "Ako je recept u međuvremenu obrisan ili je link pogrešno prekucan, otvara se bakina ceduljica, a „Otvori kuvar” vraća na recepte.",
      "Na računaru „Štampaj” daje jednu čistu stranu sa sastojcima i koracima.",
    ],
    keywords:
      "podeli pošalji prekini deljenje bez naloga link viber whatsapp štampa papir ne postoji obrisan pogrešan 404",
  },
  {
    id: "kuvar",
    icon: "printer",
    title: "Porodični kuvar za štampu",
    steps: [
      "Na listi recepata dodirnite „Napravi kuvar” (ili „Nalog” → „Porodični kuvar”).",
      "Izaberite „Moji omiljeni”, „Moji recepti” ili „Svi recepti”, po želji i kategoriju, pa označite recepte. „Označi sve prikazane” bira ceo spisak. U kuvar staje najviše 60 recepata.",
      "Dodirnite „Napravi knjižicu”. Promenite naslov na prvoj strani i dopišite posvetu, na primer „Za unuke, za praznike”.",
      "Dodirnite „Štampaj ili sačuvaj PDF”. U prozoru za štampu izaberite štampač ili „Sačuvaj kao PDF” i isključite „Zaglavlja i podnožja”.",
      "Knjižica ima naslovnu stranu, sadržaj po kategorijama i svaki recept na svojoj strani. „Sa fotografijama” isključite za kraću knjižicu i manje mastila.",
      "U jednostavnom prikazu otvorite „Moji omiljeni” i dodirnite „Odštampaj omiljene kao knjižicu”.",
    ],
    keywords: "kuvar knjižica knjiga pdf štampa poklon praznici božić sveska odštampaj",
    screen: { kind: "cookbook" },
  },
  {
    id: "slova",
    icon: "textSize",
    title: "Veličina slova",
    steps: [
      "Otvorite „Nalog” (na računaru krug sa inicijalima gore desno).",
      "U „Veličina slova” izaberite „Normalna”, „Veća” ili „Najveća”.",
      "Izbor važi samo na tom uređaju.",
    ],
    keywords: "slova veća sitno ne vidim",
    screen: { kind: "account" },
  },
  {
    id: "jednostavan-prikaz",
    icon: "user",
    title: "Jednostavan prikaz",
    steps: [
      "Otvorite „Nalog” i uključite „Jednostavan prikaz”. Važi samo na tom uređaju.",
      "Početni ekran tada ima samo „Moji omiljeni”, „Nađi recept”, „Svi recepti” i „Dodaj recept”, a gore su uvek „Nazad” i „Početna”.",
      "U receptu dodirnite „Počni kuvanje” i koraci idu jedan po jedan, velikim slovima.",
      "„Dodaj recept” nudi tri načina: „Ispričajte recept” (aplikacija zapiše ono što kažete), „Fotografišite recept” (iz sveske ili sa isečka) i „Upišite korak po korak”.",
      "Posle pričanja ili fotografije proverite zapisan tekst i dodirnite „Zapiši recept”. Zatim recept prolazite pitanje po pitanje i ispravljate pre čuvanja.",
      "Član porodice može da uključi prikaz i linkom koji se završava sa „?prikaz=jednostavan”, otvorenim na tom telefonu.",
      "Za sve mogućnosti aplikacije dodirnite „Nalog i pomoć” na početnom ekranu i isključite „Jednostavan prikaz”.",
    ],
    keywords: "jednostavno lako baka deda stariji velika dugmad prikaz pojednostavljen",
    screen: { kind: "account" },
  },
  {
    id: "pocetni-ekran",
    icon: "leaf",
    title: "Na početni ekran telefona",
    steps: [
      "Android (Chrome): meni ⋮ gore desno → „Dodaj na početni ekran” → „Dodaj”.",
      "iPhone (Safari): dugme za deljenje (kvadrat sa strelicom) → „Dodaj na početni ekran” → „Dodaj”.",
      "Aplikacija se zatim otvara preko ikonice lista, kao prava aplikacija.",
    ],
    keywords: "ikonica instaliraj aplikacija telefon prečica",
  },
  {
    id: "bez-interneta",
    icon: "offline",
    title: "Bez interneta u kuhinji",
    steps: [
      "Dok ste na internetu, otvorite recepte koje ćete kuvati. Telefon pamti poslednjih 30 otvorenih recepata, najduže 30 dana.",
      "Kada nema signala, aplikacija se i dalje otvori i piše „Niste povezani na internet”. Pod „Sačuvani recepti” su recepti koje ste otvorili.",
      "Recept možete da čitate, menjate broj porcija, štiklirate sastojke, „Kuvaj korak po korak” i tajmeri rade.",
      "Omiljeni, jelovnik, spisak za kupovinu, izmene i dodavanje recepta rade kada se veza vrati. Tada dodirnite „Osveži”.",
      "„Odjavi se” briše sačuvane recepte sa telefona, pa ih sledeća osoba na istom telefonu ne vidi.",
    ],
    keywords: "internet signal mreža offline bez veze kuhinja sačuvani wifi",
  },
  {
    id: "nova-verzija",
    icon: "refresh",
    title: "Nova verzija aplikacije",
    steps: [
      "Kad stigne nova verzija, pri dnu ekrana se pojavi „Nova verzija je dostupna”.",
      "Dodirnite „Osveži”. Ostajete prijavljeni.",
      "Posle osvežavanja „Šta je novo” ukratko pokazuje novine.",
      "Novine iz svih verzija vidite kad dodirnete broj verzije (npr. v1.1.0) na dnu ekrana.",
    ],
    keywords: "ažuriranje osveži novo verzija šta je novo",
  },
  {
    id: "administracija",
    icon: "shield",
    title: "Za administratora: novi članovi",
    steps: [
      "Novi član posle registracije čeka odobrenje. Broj članova koji čekaju vidi se kod „Nalog”.",
      "Otvorite „Nalog” → „Administracija” → „Članovi” i dodirnite „Odobri”.",
      "„Onemogući” zatvara pristup, a „Aktiviraj” ga vraća. Recepti onemogućenog člana ostaju.",
      "Tuđi recept uklanjate na njegovoj stranici dugmetom „Ukloni recept (administrator)”.",
      "U „Kategorije” i „Sastojci” uređujete katalog.",
    ],
    keywords: "odobri član nalog admin kategorije sastojci",
    screen: { kind: "admin" },
    adminOnly: true,
  },
]
