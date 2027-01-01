# Changelog

Sve značajne promene biće dokumentovane u ovom fajlu. Format prati
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) i projekat koristi
[Semantic Versioning](https://semver.org/spec/v2.0.0.html); pravila i komanda `pnpm release` opisani su u
`AGENTS.md` (odeljak „Versioning”).

## [Unreleased]

### Changed

- Na telefonu je donja navigacija sada kapsula koja lebdi iznad sadržaja: stranica se vidi i može da se dodirne oko nje, a obojena pločica klizi do izabrane stavke. Natpisi su ostali, a „Dodaj” je sada u istom redu sa ostalim stavkama. Na računaru se navigacija ne menja.

### Fixed

- Sa najvećim slovima na manjim telefonima ekran za kuvanje više ne izlazi van ivice: vide se dugme za zatvaranje i „Počni”, „Sledeći” i „Gotovo”. Dugačak naziv recepta tu zauzima najviše dva reda, pa ostaje više mesta za korak.
- U administraciji duga adresa e-pošte prelazi u novi red, pa dugmad „Odbij” i „Onemogući” ostaju na ekranu. Nazivi kartica se sa velikim slovima više ne preklapaju.
- U jelovniku su dugmad za broj porcija pune veličine i sa velikim slovima; ranije su bila preuska, a „+” je mogao da bude odsečen.
- U prozoru za potvrdu, na primer pri brisanju recepta, dugmad su uvek vidljiva, a dugačak tekst se pomera iznad njih, sa senkom na ivici kada ima još da se pročita.
- Dugme sa vremenom u koraku recepta je više, pa se lakše pogađa prstom i ređe se greškom označi korak umesto da se pokrene tajmer.
- Na ekranu „Nalog” sa velikim slovima strelice i broj zahteva koji čekaju više ne izlaze iz okvira.
- Brojač zahteva na čekanju i tekst označenih sastojaka, koraka i kupljenih stavki imaju jači kontrast.
- Recept bez slike u jelovniku i ostavi ima sličicu prave veličine, na sredini polja. Sastojak bez količine u prikazu za kuvanje poravnat je sa ostalima.
- Pri učitavanju na telefonu naziv aplikacije više ne skače u stranu.
- Na telefonu kartica „Niste povezani na internet” više nije zalepljena za sliku recepta: između njih je isti razmak kao na ostalim stranicama.
- Tajmer više ne prekriva traku „Niste povezani na internet”, a ta traka i „Nova verzija je dostupna” više ne prekrivaju kraj stranice, dugmad za čuvanje recepta ni izbor recepata za porodični kuvar.
- Tajmer više ne prekriva „Napravi knjižicu” u porodičnom kuvaru ni „Odustani” u formi za recept na računaru.
- Na malim ekranima i sa najvećim slovima tajmer može da se zaustavi, a tekst obaveštenja o novoj verziji ostaje čitljiv pored dugmeta „Osveži”.
- Kada nema dovoljno mesta za izbor recepata uz tajmere i obaveštenje, dugme „Napravi knjižicu” čeka na kraju spiska.
- U formi za recept dugmad „Sačuvaj recept” i „Odustani” ostaju pri dnu ekrana i kada rade tajmeri ili nema interneta; ranije su pri kraju forme mogla da nestanu.
- Na uskim telefonima sa velikim slovima natpisi „Sačuvaj recept” i „Čuvanje…” se više ne lome usred reči.
- U niskom prozoru na računaru zaglavlje i navigacija se u formi za recept pomeraju sa stranicom, pa ostaje više mesta za polja.
- U niskom prozoru dugme „Dodaj korak” ostaje vidljivo na kraju forme i kada se uz tajmer prikaže obaveštenje o prekidu veze.
- U jednostavnom prikazu, bez interneta i na podeljenom receptu trake i tajmeri stoje pri dnu ekrana umesto da lebde iznad praznog mesta.
- Slika recepta na telefonu počinje odmah ispod zaglavlja, tekst pri učitavanju recepta više nije uz samu ivicu ekrana, a opis recepta je odvojen od dugmeta „Kuvaj korak po korak”.
- Tajmer iz koraka „Kuvati sat i 20 minuta” sada traje sat i 20 minuta, a ne samo 20 minuta. Sati i minuti napisani zajedno („1 sat i 20 minuta”, „2 h 30 min”, „1h20min”), kao i „sat i po” i „2 sata i po”, računaju se kao jedno trajanje i jedan tajmer. Za „dva sata i 20 minuta”, gde aplikacija ne ume da pročita broj sati, tajmer se više ne nudi umesto da traje samo 20 minuta.
- Raspon sa neispravnim razlomkom, na primer „0/0-2 sata” ili „1/2/3-4 sata”, više ne nudi tajmer. Raspon napisan dugom crtom ili znakom minus bez razmaka („20—30 minuta”) čita se kao i onaj sa običnom crticom.

### Security

- Ažurirani su paketi `ws` (8.23.4) i `parse5` (8.1.1) zbog novoobjavljenih bezbednosnih propusta visokog rizika; aplikacija se za članove ne menja.

## [1.6.0] - 2026-12-18

### Added

- „Podeli” šalje link koji se otvara i bez naloga: ko ga dobije vidi samo taj recept, može da menja broj porcija, kuva korak po korak i štampa. Članu porodice isti link otvara recept u aplikaciji. Link važi 30 dana, a ponovno deljenje ga produžava ili, u poslednjoj nedelji, šalje nov. „Prekini deljenje” na receptu ga isključuje; mogu ga isključiti onaj ko ga je napravio, autor recepta i administrator. Prekinut ili istekao link ne može ponovo da proradi ako zakasni zahtev za produženje, a dok se prekid ili postojeći link proverava, „Podeli” čeka. Ranije poslati linkovi i dalje rade samo za članove.
- Uz recept može da se upiše od koga je, na primer „Baka Mila” ili „Tetka Vesna, Valjevo”. Polje „Od koga je recept” nije obavezno i postoji u običnoj i u jednostavnoj formi. Ime se vidi ispod naziva recepta kao „Od: Baka Mila”, na kartici u listi, u jednostavnom prikazu, u štampanom porodičnom kuvaru i u receptima sačuvanim za rad bez interneta. Pretraga po imenu, na primer „baka”, nalazi i ove recepte. AI predlog ovo polje ne popunjava.
- Administrator može da ukloni tuđi recept: na stranici recepta je dugme „Ukloni recept (administrator)”, uz potvrdu. Uklanjaju se i omiljeni, jelovnici, beleške, dnevnik kuvanja i fotografija tog recepta.
- Jelovnik pamti broj porcija za svaki dan. „U jelovnik” na receptu dodaje jelo za broj porcija koji je prikazan (u izboru dana piše za koliko), a u jelovniku ga dugmad − i + menjaju. „Sve na spisak za kupovinu” preračunava sastojke za te porcije: recept sa 400 g brašna za 4 osobe, zakazan za 6, stavlja na spisak 600 g. Jela zakazana ranije ostaju na broju porcija iz recepta.

### Fixed

- „Šta je novo” se na malom telefonu i sa većim slovima otvara od početka. Ranije se duži spisak otvarao pri dnu, a sa najvećim slovima je prozor bio viši od ekrana, pa se naslov i prve novosti nisu videli.
- Filteri, izbor jela za jelovnik i izbor dana na receptu staju na ekran i sa većim slovima. Ranije su bili viši od ekrana, pa se naslov ili poslednje dugme nisu videli.
- Sa većim slovima trake „Nova verzija je dostupna” i „Niste povezani na internet”, meni naloga i dugačak spisak tajmera više ne izlaze preko ivice ekrana.
- Ako telefon odbije deljenje recepta, aplikacija kopira link ili ga prikazuje za ručno kopiranje. Ako sami zatvorite meni, link se ne kopira.
- Aplikacija može da se instalira na telefon i računar, a ikonica lista se prikazuje. Na sajtu su umesto ikonica bili neispravni fajlovi, pa je Chrome odbijao instalaciju. Ko je ranije dodao prečicu na početni ekran, treba da je obriše i doda ponovo.
- Dugme „Nazad” u receptu vraća prvobitnu pretragu, kategoriju, filtere, učitane stranice i mesto na listi, čak i kada se na recept vratite iz druge pretrage preko istorije pregledača. Isto važi za izabranu nedelju u jelovniku i za liste u jednostavnom prikazu. Novi odlazak na „Recepti” počinje od početka, a odjava ili prijava drugog naloga briše zapamćeno.
- Upozorenje pre brisanja sopstvenog recepta sada kaže sve što nestaje: omiljeni, jelovnici, beleške i istorija kuvanja svih članova za taj recept, kao i fotografija. Administratorsko upozorenje pominje i istoriju kuvanja.
- „Moj dnevnik” prikazuje „Skuvano 100+ puta” kada je recept skuvan više od 100 puta, umesto da broj stane na 100.
- Traka za pomeranje u prozoru „Šta je novo” i u prozoru sa filterima više ne viri preko zaobljenih uglova.
- Kada se adresa promeni sa izmene jednog recepta na izmenu drugog, forma sada prikazuje i čuva drugi recept. Ranije je ostajala forma prethodnog recepta, koja je čuvala izmene u njega, a zatim otvarala drugi recept.
- Prelazak sa jednog recepta na drugi preko adrese (i bez interneta) počinje novi recept od početka: broj porcija, štiklirani sastojci i koraci, kuvanje korak po korak i otvoreni prozori ne prelaze sa prethodnog recepta.
- Adresa recepta ili kategorije sa neispravnim znakom `%` (npr. `#/recept/abc%`) sada javlja da recept ili stranica ne postoji umesto da aplikacija prestane da radi. Isto važi i kada se takva adresa otvori direktno: ranije je tada ostajala poruka „Veza je ponovo tu”, a „Osveži” nije pomagalo.
- Pretraga recepata više ne zavisi od zareza, crtica i drugih znakova: „zivka cacak” nalazi „Baka Živka, Čačak”.
- Poruka posle dodavanja na spisak za kupovinu ima ispravan oblik reči: „1 sastojak iz 1 recepta” umesto „1 sastojaka iz 1 recepata”.
- Dvostruki dodir na „Na spisak za kupovinu” u receptu ili na „Sve na spisak za kupovinu” u jelovniku više ne dodaje sastojke dva puta: dugme je onemogućeno dok se zahtev ne završi.
- Količina „1 1/2 kašike” se sada čita kao 1,5 kašike; ranije je sačuvana kao 1 sa jedinicom „1/2 kašike”. Prepoznaju se i znaci ½, ⅓, ⅔, ¼, ¾ i ⅛, sami ili posle celog broja („1½ šolje”).
- Tajmer iz koraka „Ostaviti 1/2 sata” sada traje pola sata, a ne dva sata. Razlomci i mešoviti brojevi („1/2 sata”, „1 1/2 sat”, „½ sata”, „1½ sat”, i sa razmacima oko crte ili posebnim znakom za razlomak, kao „1 / 2 sata” i „1⁄2 sata”) računaju se kao jedno trajanje, a zapis koji aplikacija ne razume ostaje običan tekst umesto da pokrene pogrešan tajmer.
- Dva recepta sa istim nazivom više ne dele tajmer: tajmer pokrenut u jednom receptu ne prikazuje se kao da radi u drugom. Tajmer pokrenut u receptu i dalje se vidi u režimu kuvanja istog recepta.
- Režim kuvanja više ne puca kada neko u međuvremenu sačuva recept sa manje koraka: ostaje na poslednjem postojećem koraku i kratko javlja „Recept je izmenjen.”
- Kada se veza prekine dok pišete belešku u „Moj dnevnik”, beleška ostaje na ekranu: dugmad za čuvanje i beleženje kuvanja čekaju vezu, a poruka kaže da se napisano ne gubi dok je stranica otvorena. Ranije je dnevnik nestajao zajedno sa nesačuvanim tekstom.
- U jednostavnom prikazu bez interneta zaglavlje otvorenog recepta ima dugme „Sačuvani recepti”, pa se iz recepta može vratiti na listu.
- Recept sačuvan na uređaju pre više od 30 dana više se ne otvara bez interneta ni preko linka, isto kao što ga ni lista „Sačuvani recepti” ne prikazuje. Recept koji obrišete ili uklonite kao administrator odmah nestaje i iz sačuvanih recepata na tom uređaju, zajedno sa fotografijom.

### Security

- Recept može imati ukupno najviše 20.000 znakova teksta (naziv, opis, jedinice, napomene i koraci), a član može dodati najviše 30 recepata u 24 sata. Ranije je jedan član mogao da ubaci dovoljno ogromnih recepata da lista recepata prestane da radi svima. Stariji duži recepti ostaju čitljivi i mogu da se menjaju, ali ne i da porastu, ni u broju znakova ni u zauzetom prostoru.
- Lista recepata, predlozi iz ostave, „Iznenadi me”, porodični kuvar i brisanje sastojka čitaju najviše 12 MiB recepata, pa ih ni veoma dugački recepti ne mogu oboriti. Kada je zbog toga pregledan samo deo kolekcije, „Učitaj još” u pretrazi i „Još recepata” pri izboru jela za jelovnik nastavljaju tamo gde je stalo, a gde to nije moguće (sortiranje po nazivu, ostava), aplikacija to kaže, a izbor recepata za kuvar tada nudi prikaz od najnovijih, koji čita dalje i ne gubi izabrane recepte. „Omiljeni” i „Moji recepti” čitaju samo recepte tog člana, pa na njih tuđi recepti ne utiču. Kada su izabrani recepti zajedno predugački za jedan kuvar, uz poruku ostaje dugme „Promeni izbor”, a u jednostavnom prikazu „Napravi od manje recepata”.
- Recept zakazan u jelovniku na hiljade dana ranije nije mogao da se obriše; sada se veze sa obrisanim receptom brišu u delovima.
- Recept više ne može da prikaže sliku sa tuđeg sajta. Server odbija adresu slike koju ne postavlja sama aplikacija, a stare takve adrese se ne prikazuju (ni iz recepata sačuvanih na uređaju) i brišu se pri sledećem čuvanju recepta, pa član ne može da sazna ko je i kada otvorio njegov recept. Content-Security-Policy dozvoljava slike samo sa aplikacije, iz Convex storage-a i Clerk profilnih slika.
- Fotografija recepta ide na server koji pre čuvanja proverava nalog, recept, tip i veličinu: fajl koji nije JPEG, PNG ili WebP do 5 MB se ne čuva uopšte. Ranije je svaki prijavljen član mogao da pošalje neograničeno fajlova bilo koje veličine, koji su ostajali bar dan.
- Broj fotografija koje se mogu poslati je ograničen: član najviše 20 na sat i 60 na dan, cela porodica 300 na dan. Kad se granica dostigne, forma to jasno kaže, a recept ostaje sačuvan bez fotografije.
- Noćno čišćenje neprikačenih fotografija više ne učitava sve recepte i radi u delovima dok ne prođe sve fajlove, pa ne pada ni sa velikim receptima ni sa mnogo fajlova.
- Ažurirane biblioteke zbog objavljenih bezbednosnih propusta: Convex 1.51 sa `ws` 8.23 (ranije 8.21), Vitest 5.1 i Vite 8.3.8 (GHSA-p4f5-76q4-ffq7: razvojni server otvoren ka mreži dozvoljavao je izvršavanje koda; objavljena aplikacija nije bila pogođena).

## [1.5.1] - 2026-12-01

### Changed

- Ceo recept na kartici sada otvara recept, i fotografija, ne samo naslov. Srce i dalje samo dodaje u omiljene.
- Vreme pripreme piše se u satima kad je duže od sata: „2 h 30 min” i „6 h” umesto „150 min” i „360 min”. Važi za kartice, recept, jednostavan prikaz i knjižicu.
- „Veličina slova” u meniju naloga vodi pravo do tog podešavanja, a ne na vrh ekrana „Nalog”.
- Izabrana opcija (kategorija, filteri, težina u formi, veličina slova, „Ekran ostaje upaljen”) više nije popunjena ciglastom bojom kao glavno dugme, nego ima svetlu podlogu i ciglasti okvir, kao u jednostavnom prikazu. Ciglasto ostaje samo za glavnu akciju na ekranu.
- Na otvorenom receptu u navigaciji ostaje označena lista iz koje je recept otvoren (Recepti, Omiljeni ili Kuhinja).
- Na telefonu forma za recept zauzima ceo ekran: donja navigacija se sklanja, a traka „Sačuvaj recept” je uz donju ivicu. Ime u pozdravu na početnoj stoji u jednom redu, a „Napravi kuvar” i „Iznenadi me” su ispod njega, jedno pored drugog. Fotografije na karticama su niže, pa na ekran stane više recepata. „Dodaj” u donjoj traci više nije podebljano, pa ne izgleda kao izabrana stavka.
- Jelovnik: dugme kod dana sada se zove „Izaberi jelo” (ranije „Dodaj recept”, kao dugme za nov recept).
- „Moj dnevnik”: dugme je „Zabeleži današnje kuvanje”, a rečenica iznad liste datuma kaže samo koliko puta je recept skuvan, jer je poslednji datum odmah ispod.
- Porodični kuvar: izbor „Moji omiljeni / Moji recepti / Svi recepti” je prekidač, a ne čipovi kao kategorije. „Napravi knjižicu” nema strelicu.
- Administracija: kad je dostignut najveći broj administratora, to piše jednom iznad liste članova, umesto onemogućenog dugmeta „Admin limit dostignut” u svakom redu.
- Prijava: kartica više nema linije preko naslova i polja, „Nastavi” je ravno ciglasto dugme bez strelice, a jezičak kartice kaže „Samo za porodicu” umesto da ponavlja „Prijava”.
- Sitnice: „Odjavi se” ima ikonu izlaza umesto strelice nazad, teme u „Pomoći” se otvaraju strelicom ˅, savet o štikliranju je iznad sastojaka i kaže „Kliknite ili dodirnite”, predlozi sastojaka u formi izgledaju kao u ostavi, a u formi piše „npr. brašno”.

### Fixed

- Navigacija na računaru više nije providna: tekst i slike se ne vide kroz nju pri skrolovanju, i ne prekriva donju ivicu zaglavlja.
- Naslovi su ponovo podebljani (npr. „Spisak je prazan” i dani u jelovniku izgledali su kao običan tekst).
- Tekst koji član upisuje u polja više nije podebljan, a sivi primeri u praznim poljima su tamniji i čitljiviji.
- Ikona u praznom stanju (npr. „Spisak je prazan”) stoji na sredini, iznad teksta, a ne uz levu ivicu.
- Zaglavlje, navigacija i sadržaj počinju od iste leve ivice; Ostava više nije uvučena u odnosu na tabove Kuhinje, a na širokom ekranu nema svetlije ploče iza sadržaja.
- U formi su „Vreme pripreme” i „Broj porcija” poravnati, a strelice za pomeranje prvog i poslednjeg reda jasno su neaktivne.
- Sastojci na računaru: između količine i naziva više nema velike praznine.
- Onemogućeno dugme više nema kursor „čekaj”.

## [1.5.0] - 2026-12-01

### Added

- „Porodični kuvar”: član izabere recepte (iz omiljenih, svojih, svih ili jedne kategorije, najviše 60), a aplikacija od njih složi knjižicu za štampu ili PDF. Prva strana ima naslov (predlog je „Kuvar porodice” i prezime člana), posvetu po želji, broj recepata i mesec; zatim ide sadržaj po kategorijama, a svaki recept je na svojoj strani sa fotografijom, sastojcima i koracima. „Štampaj ili sačuvaj PDF” sačeka da se fotografije učitaju, a fotografije se mogu i isključiti. Ulaz je dugme „Napravi kuvar” na listi recepata i u omiljenima, i „Porodični kuvar” u meniju „Nalog”. U jednostavnom prikazu „Odštampaj omiljene kao knjižicu” na ekranu „Moji omiljeni” odmah pravi knjižicu od omiljenih.
- Recepti i bez interneta: aplikacija se otvara i kada u kuhinji nema signala i prikazuje recepte koje je član ranije otvorio na tom telefonu (poslednjih 30, najduže 30 dana), sa fotografijama. Bez veze rade čitanje, broj porcija, štikliranje, „Kuvaj korak po korak” i tajmeri; omiljeni, jelovnik, spisak, izmene, dodavanje recepta i AI čekaju vezu, a obaveštenje „Niste povezani na internet” to objašnjava. „Odjavi se” briše sačuvane recepte i fotografije sa uređaja. Uputstvo je u „Pomoć” → „Bez interneta u kuhinji”.

### Changed

- Nov izgled prijave i ekrana „čeka odobrenje”. Zahtev za pristup šalje se iz aplikacije i na srpskom, umesto sa Clerk-ove stranice na engleskom.
- Jednostavan prikaz: „Nalog i pomoć” na početnom ekranu više nije podvučen link nego kartica sa ikonicom u krugu, kratkim objašnjenjem („Ime, veličina slova, prikaz i uputstvo”) i strelicom. Prečica „Običan prikaz” sa početnog ekrana je uklonjena: prikaz se menja samo prekidačem „Jednostavan prikaz” u „Nalog”, pa se iz njega ne izlazi slučajno. Footer se završava uz donju ivicu ekrana, bez praznog prostora ispod, a ime autora se ne prelama u dva reda.
- Aplikacija se na telefonu brže prikazuje: fontovi Nunito i Lora sada dolaze sa sajta aplikacije umesto sa Google Fonts, pa browser pre prvog prikaza ne čeka dodatne zahteve ka Google-u.
- Repozitorijum je pripremljen za javni pristup: noćni izvoz produkcijske baze prešao je u zaseban privatni repozitorijum, dodati su MIT licenca, `SECURITY.md` i indeks ADR-ova, README opisuje današnju aplikaciju, a planski dokumenti iz Spring Boot faze ostali su samo u grani `spring-boot`.

## [1.4.0] - 2026-11-19

### Added

- Jednostavan prikaz za članove kojima je obična aplikacija na telefonu previše sitna ili složena. Uključuje se u „Nalog” → „Jednostavan prikaz” ili linkom koji se završava sa `?prikaz=jednostavan`, i važi samo na tom uređaju. Početni ekran ima četiri velika dugmeta („Moji omiljeni”, „Nađi recept”, „Svi recepti”, „Dodaj recept”), recepti su u jednoj koloni, a na receptu ostaju samo sastojci, koraci, srce i veliko dugme „Počni kuvanje”. Gore su uvek „Nazad” i „Početna” ispisani rečima. Recept se dodaje na jedan od tri načina, svaki na svom ekranu: „Ispričajte recept” (AI zapiše ono što član kaže), „Fotografišite recept” (AI pročita stranu iz sveske ili isečak) ili „Upišite korak po korak”. Zapisan ili pročitan tekst član proveri, a zatim recept prolazi pitanje po pitanje (naziv, vrsta jela, sastojci, priprema, porcije i vreme, fotografija jela). „Ispričajte recept” se ne nudi u browseru koji ne prepoznaje govor, a količina se upisuje u jednom redu, na primer „500 g”, „1/2 kašike” ili „po ukusu”. Uključivanje podiže „Normalna” slova na „Veća”. „Običan prikaz” na početnom ekranu, uz potvrdu, vraća sve mogućnosti.

## [1.3.0] - 2026-11-14

### Added

- Stranica „Ova stranica ne postoji.” sa bakinom ceduljicom. Pojavljuje se za adresu koju aplikacija ne poznaje i za recept koji je obrisan ili čiji je link pogrešan, a dugme „Otvori kuvar” vraća na recepte. Ranije je nepoznata adresa bez objašnjenja otvarala početnu, a obrisan recept samo poruku greške.
- Ista ceduljica sada se prikazuje i za pogrešnu putanju bez `#` (na primer `bakini-recepti.vercel.app/nesto`), umesto Vercelove crne stranice na engleskom. Odgovor i dalje ima status 404.

### Changed

- Manje okvira u aplikaciji. Dugmad su blaga popunjena površina umesto belih kutija sa ivicom. Na stranici recepta podaci (vreme, porcije, težina), sastojci, koraci i „Moj dnevnik” više nisu u zasebnim karticama nego su odvojeni razmakom i tankim linijama. U formi su redovi sastojaka i koraka odvojeni linijom umesto okvirom, a AI pomoćnik je obojena površina. Teme u Pomoći čine jednu listu. Zelena ivica ostala je samo na savetima. Izabrana opcija (veličina slova, filteri, težina u formi, „Ekran ostaje upaljen”) svuda je popunjena ciglastom bojom, kao kategorije na početnoj.
- „Moj dnevnik” izgleda kao list iz sveske: topao papir sa tamnijim hrbatom levo, a „Moja beleška” ima linije i crvenu marginu kao školska sveska.
- Jelovnik je jedna lista dana umesto sedam kartica; današnji dan ima zelenu traku levo. Oznaka „AI pomoćnik” više nije u okviru, dugmad za diktiranje nemaju zelenu ivicu, a kartica „Čeka odobrenje” u administraciji nema debelu ivicu.
- Na telefonu se dugmad na receptu („Kuvaj korak po korak”, „U jelovnik”, „Izmeni recept”…) šire tako da svaki red bude ravan.

### Fixed

- Na računaru je kategorija recepta stajala zalepljena uz fotografiju; sada ispod slike ima razmak.
- Kod recepta bez fotografije listić je stajao uz gornju ivicu slike, na kartici i na stranici recepta; sada je na sredini.
- AI pomoćnik je javljao „trenutno nije dostupan” i „nije odgovorio na vreme”: besplatni MiniMax model je uklonjen sa OpenRouter-a, a Gemma modeli su često zauzeti. Prvi model je sada Gemini 3.5 Flash-Lite, koji odgovara za sekundu-dve, a besplatni Nvidia Nemotron i dots su rezerva (isti i za fotografije). Svaki pokušaj čeka odgovor do 90 sekundi umesto 45.

## [1.2.1] - 2026-10-21

### Fixed

- AI pomoćnik je javljao „trenutno nije dostupan” kad besplatni Nvidia model nije radio. Podrazumevani modeli su sada od više provajdera (MiniMax prvi), nacrt koji nije prošao provere prijavljuje se kao takav umesto greške provajdera iz drugog pokušaja, a Convex log beleži i kratku poruku OpenRouter-a.
- Kad AI ne odgovori zbog greške provajdera, zahtev se ne računa u limit od 5 AI predloga na sat.

## [1.2.0] - 2026-10-20

### Added

- Recept sa fotografije: u AI pomoćniku forme „Fotografiši recept” šalje fotografiju strane iz sveske, kartice ili isečka; AI prepiše tekst u polje „Tekst recepta”, član ispravi pogrešno pročitane reči i zatim pravi predlog kao kod diktata. Fotografija se ne čuva, a pre slanja se ponovo kodira bez EXIF podataka (ADR 0019).

### Changed

- Broj verzije u footeru izgleda isto kao ime autora: bez podvlačenja, a podvuče se tek kad se pređe mišem.
- Svaki PR dobija Vercel preview sa sopstvenom Convex bazom i demo receptima, odvojenom od porodičnih podataka (podešavanje u `docs/14-convex-migration.md`, „Preview okruženja”).
- Format koda: oxfmt 0.72.0 sa podešavanjima u `.oxfmtrc.json`; CI proverava format, a `pnpm format` više ne menja ceo repozitorijum.

## [1.1.0] - 2026-10-20

### Added

- Footer na dnu svakog ekrana (i na prijavi i ekranu za čekanje odobrenja): „© 2026 BakiniRecepti · v1.1.0 · Razvio Nikola Vlačić”; ime vodi na GitHub profil u novoj kartici, a verzija se čita iz `package.json`. Na kratkim ekranima footer stoji na dnu prozora, a na telefonu iznad donje navigacije i panela tajmera.
- „Šta je novo” po verzijama: dodir na broj verzije u footeru otvara novosti iz svake verzije, najnovija na vrhu. Posle ažuriranja prozor se i dalje sam otvori jednom, a uređaji koji su već videli novosti iz 1.0.0 ne dobijaju ih ponovo.

### Changed

- Verzije se vode po Semantic Versioning pravilima: `pnpm release patch|minor|major` na grani povećava verziju u `package.json` i premešta „Unreleased” pod novu verziju, a `pnpm release tag` posle spajanja pravi tag na `main`.

## [1.0.0] - 2026-10-17

### Changed

- Moj dnevnik: beleženje je jasno dugme „Zabeleži da sam danas skuvao/la”, a zabeležen dan se prikazuje kao „Danas skuvano” (slučajan zapis briše × pored datuma). Recept se beleži najviše jednom dnevno (proverava server); ranije ponovljeni zapisi istog dana spajaju se migracijom. Datumi u istoriji imaju i dan u nedelji („pet, 17. okt. 2026.”).
- Tajmeri: isti tajmer iz koraka više ne može da se pokrene dvaput (dugme u koraku dok tajmer radi pokazuje preostalo vreme, a ponovni dodir istakne postojeći), istovremeno radi najviše 5 tajmera, a natpis je „Korak 7 · 40 minuta” sa nazivom recepta ispod. Na telefonu su tajmeri jedan panel preko cele širine iznad navigacije koji pokazuje tajmer koji prvi ističe, a „+ još” rasklapa ostale.
- Na telefonu je naslov „BakiniRecepti” u zaglavlju centriran; kartice recepata pišu „4 porcije” umesto „4 porcija”.
- Administracija → Članovi: sopstveni nalog je uvek na vrhu, ostali članovi su poređani od najnovije registracije, a onemogućeni nalozi su na dnu (umesto abecednog reda).
- Forma recepta: pre kucanja prikazuje se 10 predloga sastojaka (ostali kroz pretragu) odmah ispod polja za pretragu. Administracija: bez ponovljenog naslova ispod kartica, a broj aktivnih administratora više ne dodiruje prvi red.
- Raspored: na računaru su „Recepti”, „Omiljeni” i „Ostava” u navigaciji iste veličine kao „Dodaj recept”; u „Veličini slova” naslov je u kartici, a „Normalna” i „Najveća” se više ne lome na pola reči (uz najveća slova treće dugme prelazi u novi red); u formi recepta strelice i korpa prelaze ispod naslova koraka ili sastojka kada nema mesta, a „Sačuvaj recept” uz veća slova ne izlazi iz ekrana.
- Nalog je na jednom mestu: na telefonu samo „Nalog” u donjoj navigaciji (sa brojem naloga koji čekaju odobrenje), na računaru avatar sa menijem u zaglavlju, u kom je i „Veličina slova”; meni više ne izlazi iz ekrana uz veća slova.
- Sve potvrde (brisanje, odobravanje i onemogućavanje naloga, pražnjenje ostave, zamena AI predlogom) su prozor u stilu aplikacije sa velikim dugmadima na srpskom umesto sistemskog prozora browsera; „Odustani” je unapred izabrano, a Escape ili klik pored prozora odustaje.
- Posle prelaska na drugi ekran fokus prelazi na njegov sadržaj (čitači ekrana, tastatura).
- Naslov stranice je „BakiniRecepti” umesto „Figma Make App”, sa srpskim opisom, jezikom stranice `sr-Latn` i ikonicom lista u boji aplikacije na kartici browsera.
- Ostava: sastojci koje imate kao velika zelena dugmad sa ×, pretraga sa predlozima ispod, a predlozi recepata kao kartice sa fotografijom, procentom sastojaka koje imate i spiskom onoga što nedostaje.
- Prijava: jednostavan ekran sa logom, kratkim pozdravom i Clerk formom u bojama i slovima aplikacije (veća polja i dugmad); isti izgled ima i prozor za podešavanje naloga. Ekran „nalog čeka odobrenje” ima dugme „Odjavi se” umesto Clerk-ove ikonice i sam se osveži kada administrator odobri nalog.
- Detalj recepta: velika fotografija sa dugmadima „Nazad” i srcem preko nje, pločice za vreme, porcije i težinu, sastojci kao tabela sa podebljanom količinom („0,5 kg”) i numerisani koraci u karticama.
- Forma recepta: težina kao tri velika dugmeta, broj porcija sa −/+, veliko polje „Dodaj fotografiju”, sastojci i koraci u karticama sa dugmadima strelica i korpe, a „Sačuvaj recept” stalno vidljivo na dnu ekrana.
- Administracija u tri kartice (Članovi, Kategorije, Sastojci): nalozi koji čekaju odobrenje su na vrhu u istaknutoj kartici, a kategorije i sastojci su kratka lista u kojoj se stavka uređuje posle dugmeta sa olovkom.

- Navigacija za telefon na dnu ekrana (Recepti, Omiljeni, istaknuto „Dodaj”, Ostava, Nalog); administracija je u meniju naloga. Novi ekran „Moj nalog” sa podešavanjem veličine slova (Normalna / Veća / Najveća, pamti se na uređaju).
- Lista recepata: pozdrav po imenu, jedna velika pretraga, kategorije kao dugmad i filteri (težina, vreme „Do 30 min / 1 sat / 2 sata”, redosled) u panelu koji se otvara odozdo umesto sedam polja; veća i kontrastnija dugmad i kartice, težina u boji.

- Nalog u zaglavlju: pozdrav desno uz avatar, avatar sa inicijalima u bojama aplikacije (ili fotografijom člana) umesto Clerk-ove ljubičaste ikonice, i meni sa podešavanjima naloga, administracijom (uz broj naloga koji čekaju) i odjavom; na telefonu se pozdrav ne prikazuje.

- Brže učitavanje: forma (sa AI pomoćnikom i obradom fotografija), ostava i administracija učitavaju se tek kada se otvore, a React, Clerk i Convex su u zasebnim fajlovima koje browser pamti između novih verzija aplikacije. Umesto jednog fajla od 500 KB, aplikacija se učitava kao 22 KB sopstvenog koda i tri fajla biblioteka; ukupna veličina biblioteka je ista, ali se preuzimaju paralelno i keširaju.

### Added

- Uputstvo u aplikaciji: „Pomoć i uputstvo” (Nalog na telefonu, meni naloga na računaru) sa 15 tema u numerisanim koracima, pretragom i dugmetom „Pokaži mi” koje otvara pravi ekran. Teme za administratora vide samo administratori.
- Saveti na licu mesta: zelena kartica se pojavi jednom, tamo gde je funkcija (tajmer, kuvanje korak po korak, gde je uputstvo). „Razumem” je sklanja na tom uređaju.
- „Šta je novo”: posle prelaska na novu verziju jednom se prikaže kratak spisak novina, sa prečicom „Više u Pomoći”. Pri prvoj poseti se ne prikazuje.
- „Moj dnevnik” na receptu (vidi ga samo autor): „Skuvao/la sam danas” beleži kuvanje („Skuvano 3 puta, poslednji put 12. okt. 2026.”, sa uklanjanjem pogrešnog zapisa), a „Moja beleška” čuva ličnu napomenu uz recept.
- Kuhinja: stavka „Ostava” u navigaciji postaje „Kuhinja” sa tri kartice: Spisak, Jelovnik i Ostava.
- Spisak za kupovinu (lični): „Na spisak za kupovinu” na receptu dodaje sastojke za izabrani broj porcija. Preskače ono što je u ostavi, a isti sastojak sa istom jedinicom spaja u jedan red („za: Prebranac, Sarma”). Stavke se mogu upisati i ručno, štiklirati i obrisati („Obriši kupljeno”).
- Nedeljni jelovnik (lični): recepti po danima od ponedeljka do nedelje, sa prelaskom na prethodnu i sledeću nedelju. Recept se dodaje sa recepta („U jelovnik”, izbor dana) ili iz jelovnika (pretraga), a „Sve na spisak za kupovinu” prebacuje sastojke cele nedelje na spisak.
- „Iznenadi me” pored pozdrava na listi recepata otvara nasumičan recept.
- Tajmer iz koraka: vreme u koraku („40 minuta”, „20-25 min”, „pola sata”, „sat vremena”) je dugme koje pokreće odbrojavanje. Tajmeri ostaju dok se prelazi sa ekrana na ekran, prikazuju se i u režimu kuvanja, a kad vreme istekne, telefon zavibrira i oglasi se zvuk.
- Oznaka „Novo” na receptima koje su drugi članovi dodali od prethodne posete na tom uređaju.
- „Štampaj” na receptu (na računaru): jedna čista strana sa sastojcima i koracima, bez dugmadi i navigacije.
- Kuvanje: na receptu dugme „Kuvaj korak po korak” otvara prikaz preko celog ekrana, prvo sa sastojcima, a zatim sa jednim korakom po strani velikim slovima (dugmad „Prethodni” i „Sledeći”, strelice na tastaturi); dok je otvoren, ekran se ne gasi.
- „Ne gasi ekran” na receptu drži ekran telefona upaljenim dok je recept otvoren (samo na telefonu i tabletu, u browserima koji to podržavaju).
- Broj porcija na receptu se menja sa −/+, a količine sastojaka se preračunavaju („0,5 kg” → „0,75 kg”), uz dugme „Vrati”.
- Sastojci i koraci se dodirom označavaju kao završeni (precrtani sastojak, zelena kvačica na koraku).
- „Podeli” šalje link do recepta preko menija telefona (Viber, WhatsApp…), a na računaru kopira link.
- Aplikacija se može dodati na početni ekran telefona sa ikonicom lista i otvara se bez adresne trake.
- Kada je objavljena nova verzija aplikacije, pri dnu ekrana se pojavi kartica „Nova verzija je dostupna” sa dugmetom „Osveži” (provera svakog minuta i pri povratku na aplikaciju; ne prikazuje se u formi recepta). Ako se ekran stare verzije posle objavljivanja ne može učitati, stranica se sama jednom osveži umesto da prikaže grešku.
- Noćna rezervna kopija produkcijske baze sa fotografijama (GitHub Actions, čuva se 14 dana) i uputstvo za vraćanje podataka.
- Objavljivanje na Vercel-u: `vercel.json` jednim build-om objavljuje Convex funkcije na produkciju i frontend, preskače preview build-ove i postavlja bezbednosna zaglavlja (CSP za sada u režimu samo izveštavanja). Uputstvo je u `docs/14-convex-migration.md`.
- Upozorenje „Napustiti formu bez čuvanja?” kada se iz forme sa nesačuvanim receptom izlazi navigacijom, dugmetom „Odustani” ili dugmetom nazad u browseru; pri zatvaranju kartice pita browser.

- AI nacrt recepta u Clerk + Convex verziji: diktiranje ili kucanje celog recepta, od kog besplatni OpenRouter model pravi nacrt za proveru u formi (samo sastojci i kategorije iz kataloga, upozorenja za ono što treba dopuniti), uz kvote po članu i dnevno; diktiranje opisa i koraka. Tekst koji nije recept ne stiže do modela. Kategorija se prepoznaje i kada model vrati njen naziv ili blizak oblik („Desert” → Deserti).

- Ostava u Clerk + Convex verziji: ekran „Ostava” za sastojke koje član ima kod kuće (privatno, bez količina) i predlozi recepata po udelu sastojaka koje već ima, sa spiskom onoga što nedostaje. Obrisan sastojak iz kataloga nestaje i iz ostava.

- Fotografije recepata u Clerk + Convex verziji: izbor, pregled, zamena i uklanjanje u formi; browser pre slanja uklanja EXIF i GPS podatke, ispravlja orijentaciju i smanjuje velike fotografije; neuspelo slanje fotografije ne gubi sačuvan recept. Demo recepti dobijaju svoje fotografije (`pnpm convex:seed`). Napuštena otpremanja se brišu jednom dnevno.

- Administracija u Clerk + Convex verziji: ekran „Admin” (samo za administratore, sa brojem naloga koji čekaju) za odobravanje i odbijanje novih naloga, onemogućavanje i ponovno aktiviranje članova i postavljanje administratora (najviše dva), uz zaštitu sopstvenog i drugih admin naloga; uređivanje kategorija (naziv, redosled, isključivanje, brisanje nekorišćenih) i sastojaka (dodavanje, preimenovanje, brisanje nekorišćenih).

- Učitavanje bez teksta koji treperi: početni ekran sa logom pre učitavanja JavaScript-a, zatim kostur aplikacije (zaglavlje, navigacija, sive kartice) dok se proveravaju sesija i nalog; na brzoj vezi se ne vidi ništa, a na sporoj se pojavljuje posle 0,4 s. Browser se unapred povezuje sa Clerk i Convex serverima.

- Favoriti u Clerk + Convex verziji: srce na kartici i u detalju recepta, poseban ekran „Omiljeni”, favoriti su privatni za svakog člana i nestaju sa obrisanim receptom.
- Filteri po težini i vremenu pripreme (od–do) i sortiranje po vremenu dodavanja, vremenu pripreme i nazivu.
- Trenutni ekran je deo adrese (`#/omiljeni`, `#/recept/<id>`…): refresh ostaje na istom ekranu, link vodi direktno na recept, a dugme „nazad” u browser-u radi; posle prijave otvara se traženi ekran.

- Unos, izmena i brisanje recepata u Clerk + Convex verziji: izbor sastojaka iz kataloga sa pretragom bez dijakritika, decimalni zarez u količinama, pomeranje sastojaka i koraka, potvrda brisanja i zaštita od istovremenih izmena (poruka i učitavanje najnovije verzije). Menja i briše samo autor.

### Removed

- Spring Boot backend, PostgreSQL/Flyway migracije, S3 konfiguracija, stari API klijent i Playwright e2e testovi uklonjeni su sa `main` grane; sačuvani su u grani `spring-boot` i tagu `spring-boot-v1`. Aplikacija na `main` radi isključivo sa Clerk-om i Convex-om.

### Security

- Fotografija koja već pripada jednom receptu ne može se zakačiti za drugi, pa izmena ili brisanje fotografije u jednom receptu ne može obrisati fotografiju drugog.
- Backend više nema podrazumevani profil ni ugrađen JWT secret: razvojni ključ postoji samo u `local` profilu (`mvnw spring-boot:run` ga i dalje bira automatski), pa pakovana aplikacija bez eksplicitnog profila ne startuje.
- Bootstrap administratora zahteva i `ADMIN_BOOTSTRAP_PASSWORD` koja mora odgovarati lozinki naloga, pa nalog koji je neko drugi registrovao na tu email adresu ne može postati administrator.
- `prod` profil poverava `X-Forwarded-*` zaglavljima samo internih proxy adresa, pa auth rate limit računa stvarnu IP adresu klijenta iza reverse proxy-ja.
- Token za slike šalje se samo na tačne putanje slika recepta i demo slika.

### Fixed

- Lista recepata, omiljeni i predlozi iz ostave posle prethodne izmene odmah su prikazivali „Došlo je do greške”: učitavanje po stranicama se pretplaćivalo iznova pri svakom prikazu. Sada se pretplata menja samo kada se promene pretraga, filteri ili broj stranica.
- Ponovno čuvanje recepta posle neuspele fotografije više ne prepisuje izmenu napravljenu u međuvremenu u drugoj kartici; umesto toga prikazuje poruku o sukobu.
- „Učitaj još” u listi recepata, omiljenima i predlozima iz ostave radi i posle 96 rezultata.
- Količine sa tri decimale (npr. `1,001`) se ponovo mogu sačuvati; spisak za kupovinu sabira i preračunava male količine na tri decimale, pa `0,001 kg` + `0,001 kg` daje `0,002 kg` umesto `0`.
- Beleška u dnevniku i nova stavka na spisku više ne brišu tekst dopisan dok se prethodni unos čuva, a ista stavka se ne šalje dvaput.
- AI nacrt izbacuje sastojke koji nisu pomenuti u diktatu i to navodi u upozorenju; „jaja” i „mleka” se prepoznaju kao „Jaje” i „Mleko”. Rok od 45 sekundi sada važi i dok se odgovor preuzima.
- Broj porcija recepta je najviše 99, isto kao pri preračunavanju i dodavanju na spisak; recepti sačuvani sa više porcija zadržavaju svoj broj.
- Merge u `main` nije pokretao objavljivanje na Vercel-u (Ignored Build Step je preskakao i produkcijski build); odluka se sada donosi i po grani `main`, a log ispisuje vrednosti po kojima je doneta.
- Prijava i registracija su delom bile na engleskom („Enter your email address”, provera zahteva, potvrda lozinke pri izmeni naloga): dodati su srpski tekstovi koje Clerk-ov prevod nema. CSP sada dozvoljava i Clerk-ovu zaštitu od botova i posle provere na produkciji je obavezan (više nije samo izveštaj).
- AI nacrt recepta često nije uspevao („AI nije sastavio pouzdan nacrt”, „AI pomoćnik je vratio prazan odgovor”): besplatni modeli troše budžet na razmišljanje, pa je odgovor bio prazan ili odsečen. Sada se koriste stalni modeli koji vraćaju JSON, sa kratkim razmišljanjem i većim budžetom, modelu se šalju samo sastojci iz diktata, a neuspeo odgovor se jednom ponavlja sa drugim modelom bez dodatne potrošnje kvote.
- Značka sa brojem naloga koji čekaju u stavci „Admin” više nije prevelika.
- Izmena recepta koji ima uploadovanu ili demo sliku više ne pada na validaciji; demo slika se može ukloniti ili zameniti.
- Uploadovane i demo slike se prikazuju: frontend ih više ne učitava bez tokena pre autentifikovanog preuzimanja.
- `null` stavke u listama koraka/sastojaka, nepodržan HTTP metod, content type i nedostajući multipart deo vraćaju 422/405/415/400 umesto 500.
- Kreiranje recepta odbija količine koje bi baza zaokružila ili koje ne staju u `NUMERIC(10,3)`, isto kao izmena.
- Brisanje sastojka koji je u nečijoj ostavi vraća jasnu poruku; AI nacrt ne pada kada se nazivi iz kataloga normalizuju u isti ključ.
- Upload slike proverava vlasništvo pre dekodiranja; preuzimanje slike ne drži konekciju baze tokom poziva storage-a; neuspešno čišćenje slika se loguje.
- Započet novi recept se čuva u sesiji browsera i vraća posle isteka sesije; ekran za prijavu obaveštava da je sesija istekla.
- AI predlog traži potvrdu pre nego što zameni već unet sadržaj forme.
- Slika se proverava (JPEG/PNG, do 5 000 000 bajtova) pri izboru, pre čuvanja recepta; svaki prevelik upload dosledno vraća 413.
- Ponovni pokušaj posle neuspelog uploada slike čuva i kasnije izmene forme umesto da ih tiho odbaci.
- Lista i detalj recepta ostaju prikazani tokom osvežavanja (npr. promene omiljenog), bez treperenja i ponovnog učitavanja slika.
- Ukupan broj predloga iz ostave broji samo recepte koji se mogu prikazati.
- V11 dodaje indekse za `recipe(category_id)` i `recipe_image_object(recipe_id)`.
- Fotografije sa telefona se prikazuju uspravno: server primenjuje EXIF orijentaciju pri obradi JPEG slike.
- Velike fotografije (preko 5 MB) se automatski smanjuju u browseru pre uploada umesto da budu odbijene.
- Neočekivana greška u prikazu pokazuje poruku sa dugmetom za osvežavanje umesto prazne stranice.
- Istekle i davno opozvane auth sesije se brišu jednom dnevno (`auth.session-cleanup-cron`).
- Demo slike se keširaju u browseru, pa se ne preuzimaju ponovo pri svakom prikazu liste.
- AI pomoćnik radi isključivo sa receptima: tekst bez ijednog sastojka iz kataloga odbija se pre poziva modela, model za tekst koji nije recept vraća `isRecipe: false` (`422 AI_NOT_A_RECIPE`), a nacrt znatno duži od izgovorenog teksta se odbacuje.

### Documentation

- OpenAPI i API specifikacija usklađeni sa implementacijom za AI (429/504), upload slike (`{imageUrl}`, 400/413/415/422), admin katalog (403/422 i šeme odgovora) i ostavu (404 i šeme); dokumentovani globalni 405/415 odgovori.
- `07-database-design.md` opisuje stvarne tabele `auth_session`, `pantry_item`, `recipe_image_object` i redosled migracija V1–V11.

- Dodata tri demo recepta na srpskom sa generisanim slikama dostupnim prijavljenim korisnicima; poboljšane poruke za mrežne/server greške i limit obnavljanja sesije na telefonu.
- Dodata administracija kategorija i sastojaka, paginirani pregled korisnika sa filterom i pouzdanim brojem aktivnih administratora.
- Dodata trajna ostava po korisniku i predlozi iz zajedničkih recepata po jedinstvenim sastojcima.
- Dodat upload JPEG/PNG slika u privatni S3 kompatibilni storage sa sanitizacijom i trajnim cleanup zadacima; sačuvan prikaz starih HTTPS slika.
- AI nacrti označavaju nepoznata polja, uz server limit poziva, timeout i ograničenje odgovora.

### Added

- Vertikalni presek Clerk + Convex verzije (docs/14-convex-migration.md, ADR 0015): prijava preko Clerk-a sa srpskim prevodom u latinici, nalozi koji čekaju odobrenje administratora, lista recepata sa pretragom bez dijakritika i filterom po kategoriji, prikaz recepta. Podešava se preko `VITE_CONVEX_URL` i `VITE_CLERK_PUBLISHABLE_KEY` (docs/14-convex-migration.md).
- Dodata početna administracija korisnika: bezbedan environment bootstrap prvog administratora, limit od dva aktivna administratora, međusobnu zaštitu admin naloga, pregled korisnika, dodela `USER`/`ADMIN` uloga i ban/reaktivacija regularnih naloga kroz zaštićeni API i UI.


- Dodat AI voice-to-recipe tok: browser diktira kompletan recept, backend preko OpenRouter-a vraća pregledni nacrt svih polja, a korisnik ga proverava pre čuvanja. API ključ ostaje isključivo u backend environment-u.

- Povezan React frontend sa autentifikacijom, PostgreSQL receptima i favoritima: serverska pretraga/paginacija, kreiranje/izmena/brisanje, strukturisani sastojci, potvrda brisanja i obrada konflikta verzije.
- API klijent sa tokenom u memoriji, HttpOnly refresh sesijom, zaštitom od zastarelih odgovora i loading/error/retry stanjima; Vitest i desktop/mobile Playwright testovi.
- V7 početni katalog od 32 sastojka za unos prvog recepta na novoj bazi; postojeće stavke se ne prepisuju.


- Dovršene favorite rute: paginirana lista sopstvenih omiljenih recepata i idempotentno uklanjanje, uz PostgreSQL, security i OpenAPI testove.

- Implementiran PUT /api/v1/recipes/{id} sa potpunom zamenom sadržaja, ownership proverom i optimistic locking odgovorom 409, uz validaciju, očuvanje favorita i PostgreSQL testove konkurentnih upisa.

- Implementiran zaštićeni GET /api/v1/recipes sa pretragom, kombinovanim filterima, stabilnim sortiranjem i paginacijom; owner-scoped favorites učitavaju se grupno, uz PostgreSQL, security i OpenAPI testove.

- Dodati zaštićeni recipe endpoint-i za kreiranje, čitanje i brisanje sopstvenog recepta, kao i idempotentno dodavanje u favorite, sa request validacijom, ownership proverama, PostgreSQL Testcontainers i OpenAPI proverom.

- Dodat JWT authentication tok sa rotirajućim refresh sesijama, HttpOnly cookie-jem i endpoint-ima za register, login, refresh, logout i trenutnog korisnika.

- Dodata runtime OpenAPI dokumentacija i Swagger UI za implementirane javne endpoint-e, uz isključivanje dokumentacije u `prod` profilu.

- Dodat centralizovani RFC 9457 Problem Details handler sa validation, malformed-request, not-found i internal-error odgovorima, trace ID-jem i field greškama.

- Dodati javni `/api/v1/categories` i `/api/v1/ingredients` endpoint-i sa DTO odgovorima, paginacijom i MockMvc/PostgreSQL proverom.

- Dodati immutable recipe API DTO modeli, shared page response i ručni mapperi između API ugovora, application komandi i domain modela.

- Dodat recipe application service za kreiranje, ownership read/delete i idempotent favorite use-case-ove, sa validacijom komande, unit i PostgreSQL Testcontainers testovima.

- Dodati Spring Data repository ugovori za user, category, ingredient, recipe, recipe children i favorites, uz PostgreSQL query testove.

- Dodati JPA domain modeli, enum-i i Hibernate `validate` mapiranja za postojeću PostgreSQL schema-u, uz PostgreSQL Testcontainers proveru.

- Dodate inicijalne Flyway PostgreSQL migracije za korisnike, kategorije, sastojke, recepte, korake, ingredient stavke i favorite, uz seed kategorija i Testcontainers proveru.

- Dodata Spring Boot konfiguracija za `local`, `test` i `prod` profile, uz PostgreSQL datasource environment ugovor i typed CORS konfiguraciju.

- Inicijalna planning dokumentacija za frontend analizu, backend arhitekturu,
  API, PostgreSQL model, test strategiju i GitHub workflow.
- Repository metadata, contribution pravila, environment primer i PostgreSQL
  Docker Compose predlog.
- Minimalni Spring Boot backend skeleton sa Java 21, Maven Wrapper-om, Actuator
  health konfiguracijom i context-load testom.

### Changed

- Recepti su sada zajednička porodična zbirka za sve autentifikovane korisnike; izmene i brisanje ostaju ograničeni na autora, a favorites su nezavisni po korisniku.

- Frontend je dobio konzistentan SVG sistem ikonica, unapređenu navigaciju, kartice i responzivnu vizuelnu hijerarhiju u Figma stilu.

- Usklađeni README, backend uputstva, implementacioni plan, rizici i auth scope sa kodom; označeni preostali MVP koraci i status isFavorite ispravke.

- Proširena projektna agent uputstva za budući full-stack razvoj.

### Fixed

- Dodavanje favorita proverava vlasništvo i za postojeće veze; istovremeni PUT zahtevi koriste atomic insert bez duplikata ili unique constraint greške.

- Recipe detail sada vraća stvarno isFavorite stanje prijavljenog vlasnika, uz ownership proveru i regresione testove.

### Security

- Dodata Dependabot ažuriranja za npm, Maven i GitHub Actions zavisnosti. Frontend CI sada prekida PR pri high npm ranjivosti; Vite je ažuriran na 8.0.16 radi otklanjanja postojećih advisories.

- Access i refresh tokeni disabled naloga više ne daju pristup; malformed i expired JWT-ovi ostaju neautentifikovani, uz PostgreSQL-backed integracione provere.

- Dodato konfigurabilno in-memory rate ograničenje za auth rute: register/login po 5 i refresh 10 pokušaja po IP-u i ruti u 15 minuta, uz `429 RATE_LIMITED` i `Retry-After`; register minimum lozinke je usklađen na 5 karaktera za početni porodični MVP.

- Zaštićeni endpoint-i sada vraćaju RFC 9457 `401`/`403` Problem Details bez curenja security detalja; CORS je povezan sa eksplicitnom allowlist konfiguracijom i preflight proverama.

- `.env.example` je eksplicitno dozvoljen u Git-u, dok realni `.env` fajlovi
  ostaju ignorisani.
