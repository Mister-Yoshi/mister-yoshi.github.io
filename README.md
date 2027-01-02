# 🚆 Hoggynesische Spoorwegen (HS) · Chemin de fer Hoggynésiens

De website van de **Hoggynesische Spoorwegen**: een startpagina voor de browser met live vertrektijden vanaf Assen, snelle links naar kaartjes en reizen, en een paar losse HS-tools.

*Le site des Chemins de fer Hoggynésiens : une page d'accueil bilingue avec les départs en direct depuis Assen, des liens vers les billets et quelques outils HS.*

🔗 **Live:** <https://mister-yoshi.github.io>

---

## De startpagina (`index.html`)

Een app-achtige pagina in de HS-huisstijl: rood, blauw en grijs, met het treintje dat over de rails onder de kop rijdt. Alles op de pagina is tweetalig (Nederlands en Frans). Met de knoppen **NL / FR** kies je Nederlands, Frans of allebei.

Je wisselt van tabblad via de zijbalk (op de telefoon een balk onderin) of met de toetsen **1–7**. Met **/** spring je naar de zoekbalk.

### 🏠 Start
- Begroeting die past bij het tijdstip, met datum en klok
- **Zoekbalk**: zoekt tijdens het typen in alle links van de pagina en anders via Google (bedienbaar met de pijltjestoetsen)
- **Volgende trein vanaf Assen**: tijd, bestemming, spoor en hoe lang het nog duurt. Als de treindienst voorbij is, zie je de eerste trein van de ochtend
- **Netwerkstatus** van de HS (beheren doe je in HS-Diensten → HS Storingen)
- Snelle links, onder andere Treinposities, NS, NMBS, SNCF Connect en DB

### 🚉 Vertrek
- Drie onderdelen als knoppen bovenaan: **Trein**, **Bus** en **Storingen** (met het aantal storingen). Je laatste keuze wordt onthouden, en een storing rond Assen staat als balk boven de vertrekstaat
- **Live vertrekstaat**, standaard station Assen. Met **📍 GPS** kies je het dichtstbijzijnde station, met **↺ Assen** ga je terug (keuze wordt onthouden). Echte NS-data:
  - tijd, vertraging, bestemming, spoor (met een opvallend bordje bij een spoorwijziging) en soort trein (IC of SPR)
  - **tik op een trein** voor alle tussenhaltes met tijden, vertraging en sporen
  - **materieel** per trein, zoals `VIRM-6` of `ICM-3 + ICM-4`, met een waarschuwing als de trein korter is dan normaal
  - meldingen van NS en het aantal verstoringen, met een link naar ns.nl/storingen
  - **"Dienst voorbij"**: na de laatste trein verschijnt een rustig scherm met de eerste trein van de ochtend
- **Storingen en werkzaamheden van NS**: actuele storingen (rood) en werkzaamheden (oranje), met oorzaak, verwachte duur, extra reistijd en vervangend vervoer. Meldingen rond Assen staan bovenaan
- **Live busborden** in dezelfde stijl als de vertrekstaat, standaard voor *Busstation Marsdijk* en *Noorderstaete* in Assen. Tik op een busrit voor de tussenhaltes en het ritnummer. Met **Wijzig halte** zoek en kies je zelf een andere bushalte (data via [Transitous](https://transitous.org/sources/), open data o.a. van OVapi/NDOV)
- Bewust **zonder animaties**: vaste maten en vaste rijen, zodat er niets verspringt. Ververst elke minuut
- Zijn er geen gegevens, dan staat er "Geen live data". De pagina toont nooit verzonnen vertrektijden

### 🗺️ Kaart
- **Live kaart met alle treinen die NS volgt**, elke 10 seconden bijgewerkt (posities via de Virtual Train API van NS)
- Kleuren per soort: geel IC, blauw SPR, grijs overig, met een pijltje voor de rijrichting. Filter op IC, SPR of Overig
- Tik op een trein voor het treinnummer en de snelheid, de **tussenhaltes** of de trein openen in de **OBIS**
- Slepen, scrollen of knijpen om te zoomen, knoppen voor Assen en je eigen locatie. Stations verschijnen bij inzoomen
- Kaarttegels © OpenStreetMap-bijdragers (standaard OSM-tegels, donker gemaakt in de browser)

### 🧭 Reisplanner
- **Reis plannen met de NS-API**: van station naar station, op vertrek- of aankomsttijd
- Stations zoeken tijdens het typen (ook Belgische en Duitse stations), met knop ⇅ om om te wisselen. De laatste keuze wordt onthouden
- Per reis: vertrek- en aankomsttijd met vertraging, reisduur, aantal overstappen, soorten treinen en drukte
- Open een reis voor alle delen: tijden, sporen (met spoorwijziging), richting, overstaptijd, meldingen en vervallen treinen
- Keuze **Trein** of **Bus, tram en metro**: de tweede planner (via Transitous) plant alleen met bus, tram, metro en veer (treinen via de NS-planner), met per rit een knop **Tussenhaltes**
- Knoppen **Eerder** en **Later**
- Net als Vertrek zonder animaties

### 🎫 Kaartjes
- Kaartjes kopen bij **NS** en **NMBS**

### 🌍 Internationaal
- **NMBS / B-Europe**, **NS International**, **Eurostar**, **GoVolta**, **Ouigo** en **SNCF Connect**
- Bij NMBS en Eurostar krijg je eerst een korte **tip** voordat je naar de website gaat

### 🧰 Diensten
- Eigen pagina [`hs_diensten.html`](hs_diensten.html): inlogscherm (passkey of dienstcode met toetsenblok) met een korte animatie na het inloggen, daarna de tegels, passkeys en OV-haltegegevens. De knop Diensten op de startpagina gaat hierheen. Na 5 foute codes wacht de Worker eerst even (1 min, oplopend tot 15 min)
- **HS Bijstand**, **HS Ticketing**, **HS DMI** (cabinescherm-simulator), Gemini, GitHub en de **statusbalk**

### ⚙️ Overig
- **Statusbalk in twee helften**: links de HS-storingen (CFH in het Frans), rechts de actuele NS-storingen (groen: geen storingen, oranje: storingen, rood: landelijke verstoring). Tik op de NS-helft voor alle storingen
- **Statusbalk met beheer**: kies *operationeel*, *storing*, *werkzaamheden* of *staking*, eventueel met een eigen tekst in het Nederlands en het Frans. De keuze wordt centraal in de Worker opgeslagen (KV `HS_KV`, route `?hsstatus`) en geldt dus voor iedereen, in elke browser; wijzigen kan alleen met Diensten-toegang. Open pagina’s nemen een nieuwe status binnen een minuut over
- **Weer en locatie** via GPS (Open-Meteo en OpenStreetMap), elke 10 minuten bijgewerkt
- **Achtergrond**: een willekeurige foto uit de map [`achtergronden/`](achtergronden/)
- Werkt op desktop en op de telefoon

---

## Andere pagina's in deze repo

| Bestand | Wat het is |
| --- | --- |
| [`hs_in_dienst.html`](hs_in_dienst.html) | **HS In dienst**: in en uit dienst melden, overstappen tellen, pauzes. Met GPS vind je het dichtstbijzijnde station en kies je de trein waarop je overstapt uit de live NS-vertrektijden |
| [`hs_obis.html`](hs_obis.html) | **HS OBIS & RIS**: reizigersscherm in de trein (volgende halte, aankomst, spoor, aansluitingen, NL/FR). Met **NS live** vul je een treinnummer in en toont het scherm de echte rit: huidige halte, volgende haltes, eindstation en echte aansluitende treinen. Treinen van andere vervoerders krijgen ST (Stoptrein) of S (Sneltrein); bij een Arriva-trein verschijnt een eigen scherm in Arriva-stijl. Werkt ook als `hs_obis.html?trein=1634` |
| [`HS_DMI.html`](HS_DMI.html) | **HS DMI**: simulator van een HCTS-cabinescherm, met snelheidsbewaking, remingrijpen, overgangen tussen HCTS en HTC (cabinesein), stroomafnemer en wisseling van tractiesysteem, geluiden, treintypes ICNG, TGV Réseau, TGV Duplex (tot 320 km/h) en ICMm (alleen HTC), Nederlands, Frans en Engels, en een cabinemodus voor het aanraakscherm |
| [`hs_qr_ticketing_styled.html`](hs_qr_ticketing_styled.html) | **HS Ticketing**: maakt ondertekende kaartjes met een **QR-code** (link; met een gewone camera opent `kaartje.html`) of een **Aztec-code volgens UIC 918.9** (DOSIPAS `U2` + FCB3, ECDSA P-256, uitgever `HS` als tekst, gecontroleerd met de officiële [UIC-barcodebibliotheek](https://github.com/UnionInternationalCheminsdeFer/UIC-barcode)). De scanner leest beide. De hele pagina zit achter het Diensten-slot (code of passkey) |
| [`hs_aztec.html`](hs_aztec.html) | Oude link, stuurt door naar HS Ticketing |
| [`manifest-controle.json`](manifest-controle.json) | **HS Controle**: de scanner als app op Android. Omdat de HS-app (manifest.json, bereik `./`) de hele site al dekt, opent Chrome de scanner in de HS-app; daarom staat **Controleren** als eerste snelkoppeling in `manifest.json` (icoon ingedrukt houden, of als los icoon op het startscherm), naast In dienst en Mijn planning (`hs_diensten.html#mijnplanning`) (Chrome → App installeren, of de knop op het slot). Start bij Controleren; passkey staat in de app bovenaan; na 5 minuten in de achtergrond opnieuw inloggen; camera uit zodra je weggaat. Iconen `images/controle-*.png`. |
| [`uic-lezer.js`](uic-lezer.js) | Lezer voor kaartjes van andere vervoerders (UIC 918.3, 918.9 en ERA/UIC SSB zoals bij NMBS, FCB v1.3/v2/v3, DB-record 0080BL, tekstlayout RCT2), met DSA- en ECDSA-controle. Schema's automatisch omgezet uit de officiële UIC ASN.1. Wordt pas geladen als de scanner een kaartje van een andere vervoerder ziet |
| [`kaartje.html`](kaartje.html) | Foutpagina die opent als een HS-kaartje met een gewone camera wordt gescand |
| [`HS_MentaleBijstand.html`](HS_MentaleBijstand.html) | **HS / CFH Mentale Bijstand**: pagina over mentaal welzijn |
| [`hs_omloop_generator_v5.html`](hs_omloop_generator_v5.html) | Stuurt door naar **Omloopcode** in HS-Diensten (`hs-omloopcode.js`, alleen beheerder): een **verzonnen** omloopcode (HS-RO-…/HS-SO-…) met plaatje voor Instagram, TikTok, Tumblr of Reddit. Hoort **niet** bij HS-net: de echte omlopen rekent HS Net uit (zie hieronder). Geschiedenis alleen op het apparaat (`hs_ocode`). |
| `manifest.json`, `sw.js` | Onderdelen voor installatie als app (PWA) |

---

## Hoe de live treindata werkt

De NS-API heeft een sleutel nodig, en die mag niet in een openbare repo staan. Daarom loopt alles via een **Cloudflare Worker**:

```
startpagina  →  Cloudflare Worker (met NS-sleutel als secret)  →  NS Reisinformatie API + Virtual Train API
```

- De Worker haalt de vertrektijden van Assen (`ASN`) op en vraagt per trein het materieel op
- Voor de OBIS levert de Worker de rit met soort trein en eindstation (`?journey=`) en vertrektijden per station via UIC-code (`?uic=`)
- Voor HS In dienst levert de Worker vertrektijden van elk station (`?station=CODE`) en stations met coördinaten
- Voor de bus zoekt de Worker haltes (`?bushalte=…`) en vertrektijden (`?bus=…`) op bij Transitous
- Voor de kaart haalt de Worker de live treinposities op (`?vehicles=1`)
- Voor de tussenhaltes vraagt de Worker de rit op (`?journey=<treinnummer>`)
- Voor de storingen haalt de Worker de actieve meldingen op (`?disruptions=1`)
- Voor de reisplanner levert de Worker de stationslijst (`?stations=1`) en reisadviezen (`?from=…&to=…`)
- Als er geen treinen meer rijden, zoekt de Worker de eerste trein van de ochtend op
- De Worker accepteert alleen verzoeken van `https://mister-yoshi.github.io`. Open je `index.html` rechtstreeks vanaf je computer, dan zie je daarom "Geen live data"
- In de HTML staat alleen het adres van de Worker, **nooit de NS-sleutel**
- De code van het tabblad **Diensten** staat ook in de Worker (secret `DIENSTEN_CODE`). Pas je die aan in Cloudflare, dan geldt de nieuwe code meteen op elk apparaat
- **Diensten** kan ook met een passkey (vingerafdruk, gezicht of schermvergrendeling). De Worker controleert de handtekening en bewaart alleen de publieke sleutels, in een KV-namespace met de koppelnaam `HS_KV`. De code blijft werken als reserve
- **HS Ticketing** laat kaartjes ondertekenen door de Worker (`?tsign`, ECDSA P-256). De privé-sleutel maakt de Worker zelf aan en bewaart hem in `HS_KV`; de pagina haalt alleen de publieke sleutel op (`?tpub`) en controleert daarmee, ook offline
- Voor kaartjes van **andere vervoerders** haalt de Worker de publieke sleutel uit het UIC-sleutelregister (`?uickey=RICS:sleutel`, register een dag in de cache). De scanner controleert daarmee de handtekening; dat zegt alleen iets over de echtheid, niet of het kaartje al gebruikt is
- De scanner stelt de camera af waar de telefoon dat toestaat: hij kiest een achtercamera met autofocus, stelt continu scherp en toont een **zaklampknop**, een **zoomschuif** en een knop voor een andere camera (vooral Chrome op Android; op een iPhone meestal alleen de zaklamp). Bij grote camerabeelden leest hij om en om het hele beeld en een uitsnede rond de code.
- Bij UIC-kaartjes met alleen een gedrukte layout (**RCT2**, zoals NS en NMBS internationaal) leest de scanner van, naar, geldigheid, klasse, naam en prijs uit die layout (vaste plaatsen zoals KDE Itinerary ze gebruikt), en toont hij **Geldig op datum / Verlopen / Nog niet geldig**. Het kaartnummer van NS en NMBS wordt getoond zoals op het kaartje (zonder `_0`).
- **SNCF**-codes (132 tekens, Carte Avantage, Secutix) en printcodes in **PDF417** worden ook gelezen. Ze hebben geen openbare handtekening: de scanner meldt dan *Alleen inhoud gelezen*.
- **Duitse OV-kaartjes (VDV-KA)**, zoals DB-dagkaarten (bv. 24hTicket NRW) en het Deutschlandticket: de scanner herstelt de inhoud met de openbare sleutels van de VDV-PKI (ISO 9796-2, RSA met SHA-1) en controleert zo meteen de echtheid. De CA-sleutels zitten in `uic-lezer.js` (verzameld door KDE Itinerary, CC0).

---

## Licentie en bronnen

De code in deze repo valt onder de [MIT-licentie](LICENSE).

Live gegevens komen van de NS-API's (vertrektijden, materieel, reisadvies, storingen) en van [Transitous](https://transitous.org/sources/) (bustijden en haltes, open data o.a. van OVapi/NDOV). Weer via Open-Meteo, plaatsnaam via OpenStreetMap/Nominatim.

---

© 2026 Hoggynesische Spoorwegen · Chemin de fer Hoggynésiens · Gemaakt met Gemini & Claude

## HS In dienst voor Wear OS

**Gekoppeld met de telefoon** (vanaf versie 1.4): in HS In dienst op de telefoon tik je op ⌚ in de kop → *Horloge koppelen*. Je krijgt een code van 6 cijfers (5 minuten geldig, één keer). Op het horloge kies je *⌚ Koppelen* en tik je de code in. Eén keer koppelen is genoeg: het horloge krijgt een eigen login voor jouw personeelsnummer (alleen je dienst, 90 dagen na het laatste gebruik geldig). Daarna lopen aanmelden, overstappen, pauzes en uit dienst gelijk via de Worker (`?hsdsync`): bij openen en elke minuut tijdens de dienst; zonder verbinding wachten de acties op het horloge (⏳). Uit dienst op het horloge komt ook in de geschiedenis van de telefoon. Ontkoppelen kan op de telefoon (⌚ → Ontkoppelen), op het horloge (⌚ op het beginscherm) of in HS-Diensten → Ingelogd.

**Stand van je ritten** (vanaf 1.6 ook op het horloge): in *Jouw dienst* krijgt elke rit een label (op tijd, +7, spoor 3b, rijdt niet, geen live data) met de bron eronder: HS-ritten uit HS Net met de storing uit Beheer, NS-ritten live via de Worker, bus/tram/metro zonder live koppeling. Rijdt je volgende rit niet, dan komt er een rode balk met de vervangende bus en *Bijsturing vragen*; het gekoppelde horloge toont je volgende rit en trilt één keer als die niet rijdt (alleen als de app open is of bij het volgende gelijkzetten).

In de map `wearos/` staat een horloge-app (Kotlin, Compose for Wear OS) voor in en uit dienst melden, overstappen tellen en pauzes, met een tegel (+1 overstap) en een complicatie voor de wijzerplaat. Alles blijft op het horloge. GitHub Actions bouwt de APK bij elke wijziging; de nieuwste staat in de branch `wear-apk` (`HS-In-dienst-WearOS.apk`).

### Abonnementen en internationale HS-kaartjes

- Bij **Maken** kies je een abonnement: geen, **HS/CFH 40%** of **HS/CFH 100%**. In de QR staat het in de ondertekende gegevens, in de Aztec (UIC 918.9) als kortingskaart in het FCB3-tarief (`reductionCard`). De scanner toont het bij de reiziger.
- **Internationaal** maakt een kaartje zoals NS en NMBS International: **UIC 918.3 v2** met `U_HEAD` en een gedrukte **RCT2-layout** (`U_TLAY`), in het Nederlands, Frans of Engels, met optionele prijs. Ondertekend met dezelfde HS-sleutel (ECDSA P-256, 64 bytes), RICS-code `9999` voor HS. De Worker maakt het via `?t9183`. Gecontroleerd met de officiële UIC-barcodebibliotheek (Java): structuur en handtekening kloppen.
- **Geboortedatum (intern)**: bij Maken bepaalt de geboortedatum op de reisdag de categorie: Kind (4-11), Jongere (12-25), Volwassene (26-64) of 65+. Leeg is volwassene. Alleen de categorie gaat in het kaartje (FCB `passengerType` in de Aztec, tekst in de internationale layout), de geboortedatum zelf niet.

## App en onderhoud

- **Snelkoppelingen**: lang drukken op het app-icoon geeft direct Vertrek, Grens, Kaartjes of In dienst
- **Updatemelding**: staat er een nieuwe versie op GitHub, dan verschijnt onderin *Nieuwe versie beschikbaar · Verversen*
- **Pushmeldingen bij HS-storingen**: met *Meld storingen* in de statustegel op Start krijg je een melding zodra de HS-status verandert (in jouw taal). Op iPhone werkt dit alleen vanuit de app op het beginscherm. De Worker versleutelt en verstuurt de meldingen zelf (Web Push met VAPID; sleutels en abonnementen in KV `HS_KV`)
- **Icoontje in de statusbalk**: Android tekent het kleine meldingsicoon in één kleur (alleen de doorzichtigheid telt). Daarom heeft elke melding `badge: images/hs-badge.png` (de drie HS-blokjes in wit op doorzichtig, 96 × 96); het grote icoon blijft `icon-192.png`.
- **Worker in de repo**: `worker/ns-worker.js` gaat bij elke push automatisch naar Cloudflare (`.github/workflows/worker.yml`). Eenmalig nodig: de geheimen `CF_API_TOKEN` (recht *Workers Scripts: Edit*) en `CF_ACCOUNT_ID`. Geheimen en koppelingen in Cloudflare (NS_KEY, DIENSTEN_CODE, HS_KV) blijven daarbij staan
- **Gedeelde basis**: `hs.css` (merkkleuren en NL/FR-wissel) en `hs.js` (`T()`, `esc()`, `ls()`, `HS.lang()`, `HS.logo()`) worden gebruikt door de startpagina, HS Ticketing, HS Bijstand en In dienst

## HS Reisinformatie (`hs_reisinformatie.html`)

- Reisinformatieborden in stationsstijl voor HS-stations, met live vertrektijden van NS (elke 30 s ververst)
- **Vertrekbord**: de volgende 7 treinen met tijd, vertraging, treinsoort, bestemming, via-stations, NS-meldingen, vervallen treinen en spoor (geel = gewijzigd spoor)
- **Perronbord**: de eerstvolgende trein van één spoor, met via-stations, materieel als treintekening en onderin de volgende trein
- Lijnnummers (vanaf 13 december): regionale vervoerders krijgen hun lijncode uit de treinserielijst van treinposities.nl (bijv. Blauwnet 8500 → RS22, Arriva 37300 → RE1, Eurobahn 20060 → RE13); NS-treinen soort + treinserie zonder de laatste 2 cijfers (IC 3612 → IC36, IC 712 → IC7, Sprinter 4235 → S42). Het treinnummer staat er klein onder
- **Eigen stations** bestaan niet meer: alleen HS-stations (HS Net) en NS-stations (live). Een oude link met `own=` of `d=` opent het keuzescherm met de uitleg "Eigen stations bestaan niet meer".
- **Schiphol Airport (DVM)**: alleen bij Schiphol Airport kun je voor het perronbord *Perron 1/2* of *Perron 5/6* kiezen. Het bord toont dan de treinen van beide sporen, met het spoor zodra dat kort voor vertrek bekend is (tot dan “1-2” en “Spoor wordt kort voor vertrek bepaald”). Een toewijzing van 1-2 naar 2 telt niet als spoorwijziging
- **Reservering verplicht** (geel): Eurostar, Nightjet/European Sleeper en TGV altijd; ICE alleen van 26 juni t/m 31 augustus 2026 (volgens NS International). Op het vertrekbord vóór de via-stations, op het perronbord als eigen regel met een R-teken
- **Echte data en HS-data blijven gescheiden**: borden van NS-stations tonen alleen live data met de echte vervoerder (NS, NS International, Arriva, …); het HS-logo is daar alleen het merk van het scherm. Alleen eigen (HS-)stations tonen HS-ritten
- Talen: NL, FR of om de 8 seconden wisselend; het HS-logo is nagetekend als witte lijntekening in de stijl van de stationsborden
- Instellen via het startscherm, of direct met een link: `hs_reisinformatie.html?s=ASN&n=Assen&m=ov&l=w` (perronbord: `m=pr&t=2`). Tik op het bord voor volledig scherm of de instellingen
- Gebruikt de Worker-route `?station=` met de nieuwe opties `n` (aantal vertrekken, max. 30) en `stock` (`0` = geen materieel, `t:2` = alleen voor spoor 2)

## HS Materieel (`hs_materieel.html`)

- Per treinsoort een pagina met specificaties (topsnelheid, spanning, beveiliging, HSL, rijtuigen, fabrikant…) en wat er echt bij de HS rijdt: aantal treinstellen en de lijnen uit HS Net (ook die van het concept, met "vanaf"-datum). Startpagina: tabblad **Materieel** met een kaart per soort
- De techniek komt uit `hs-net.js` (`HS.net.TYPES`), de teksten en extra gegevens (NL/FR) uit `hs-materieel.js`. Foto's alleen van eigen beelden (Nimbus TGV: `images/nimbus-tgv*.jpg`)

## HS Spoorboekje (`hs_spoorboekje.html`)

- Spoorboekje uit HS Net, A4 staand: voorblad, inhoud, per lijn en richting (werkdagen en weekend apart) de ritten in kolommen, met treinnummer, doorrijden, aankomst/vertrek en vertrekspoor; reeksen met een vaste tussentijd worden "en verder elke … min". Achterin een stationsregister met codes en paginanummers. Kies huidig of concept, lijnen en taal (NL, FR of beide); "PDF maken" opent het afdrukvenster (Opslaan als PDF). Alleen de dienstregeling: geen storingen, werkzaamheden of extra ritten

## HS Vertrekstaat (`hs_vertrekstaat.html`)

- Vertrekstaat per station in HS-kleuren, A4 of A3 staand: per uur de vertrekken in twee kolommen met minuut, lijn, bestemming, hoogstens drie belangrijke tussenstations (hoofdstad, HS International, grote en overstapstations) en spoor. Werkdag of weekend, huidig of concept, NL/FR. Past alles niet op één poster, dan eerst kleinere letters, daarna meer posters. Tegel in HS-Diensten; `?s=<station-id>&v=nx&dag=we` opent direct

## HS Net (`hs_net.html`)

- **Indeling**: links vijf werkruimtes (Net: stations, spoor, lijnen · Dienst: dienstregeling en planning · Vloot: materieel en treindienst · Controle · Instellingen); op de telefoon staan ze onderaan. Gereedschap staat verticaal op de kaart, met sneltoetsen V (selecteren), S (station), T (spoor), L (lijn), B (buitenland), P (locatie). Bovenaan zoek je stations en lijnen (toets /) en wissel je tussen de huidige dienstregeling en het concept. Onderaan een statusbalk: controle van het net, aantallen, concept en opslaan
- **Proefwissel**: in Discord `/wissel proef:True` loopt alles na wat de wissel nodig heeft (opslag, concept, archiefnaam, netcontrole, rekenmotor, bereikbaarheid van het infokanaal) en toont het sein als voorbeeld, zonder iets te veranderen. Op GitHub: Actions › Proefwissel dienstregeling (`tests/wissel-proef.mjs`) speelt de nacht na met het echte net: 23:01 niets, 00:01 wissel + archief + één sein, 06:00 geen tweede sein
- **Back-up**: elke nacht (± 03:30) maakt `.github/workflows/hs-backup.yml` met `scripts/hs_backup.py` een back-up naar de branch `hs-backups`: `laatste/hsnet.json` (altijd de nieuwste, alleen bij wijzigingen), `momentopnames/` op de 1e en 16e van de maand, `archief/` met oude dienstregelingen. Terugzetten: bestand downloaden en laden in HS Net › Instellingen › Back-up
- **Dienstregelingswissel**: op de ingangsdatum (00:01, nachtelijke controle van de Worker; vangnet: het eerste bezoek daarna) wordt het concept echt de dienstregeling in de Worker, gaat de oude dienstregeling naar het archief (KV `hsarch`, `?hsarch` = lijst, `?hsarch=<id>` = die dienstregeling) en komt het sein in Discord. `/hs <station>` geeft de volgende vertrekken van een HS-station (de Worker rekent met dezelfde motor `hs-net.js`, die bij het uploaden wordt meegebundeld: `worker/hs-shim.js` + `hs-net.js` + `worker/ns-worker.js`); `/vandaag` geeft op verzoek het dagoverzicht (status, treinen vandaag met eerste en laatste trein, werkzaamheden, bijzondere dag, aftellen naar de volgende dienstregeling). `/wissel` in Discord toont wat nu geldt, wat eraan komt, wat er verandert en of de laatste wissel gelukt is; `/controleer` kijkt het net na. In Spoorboekje en Vertrekstaat kun je ook een gearchiveerde dienstregeling kiezen
- **Discord**: bij elk opslaan meldt de Worker in het systeemkanaal (`DISCORD_CHANNEL_ID`) wat er in de huidige en in de concept-dienstregeling veranderd is (lijnen, stations, spoor); opslaan binnen 15 minuten werkt hetzelfde bericht bij. Op de ingangsdatum komt er één sein "Vandaag gaat de nieuwe dienstregeling in" in het infokanaal (nachtelijke controle om 00:01, met als vangnet het eerste bezoek daarna)
- **Rechterpaneel**: tik je een station, spoor of locatie aan, dan toont het paneel een overzicht (bij een station: lijnen hier als knoppen, de volgende 5 vertrekken) met daaronder de gegevens om te bewerken; ‹ gaat terug naar de lijst. Stationslijst met lijnkleuren, Instellingen met snelknoppen naar elk onderdeel
- Het eigen netwerk van de Hoggynesische Spoorwegen, op de kaart van Hoggynesië (uit Azgaar, `data/hsr-geo.json`, gemaakt met `data/azgaar-extract.py`): grens, provincies, rivieren, 821 plaatsen met Adlersteen als hoofdstad, en de hoofdsteden van de buurlanden (Königsreihe, Katana) voor HS International
- **Stations**: tik op een plaats; naam NL/FR, code, sporen, HS International-halte. Buitenlandse HS International-stations (NL/BE/FR/DE) zet je aan de rand van de kaart
- **Spoor**: gewoon spoor of HSL met maximumsnelheid; voorgestelde rijtijden volgen de snelste route over het spoor en de kaartschaal (instelbaar, Azgaar: 3 km per kaartpunt)
- **Lijnen**: soort (IC, ICD, SPR, ST, HS, HSI), eigen lijnnummer en kleur, haltes op volgorde, rijtijden (leeg = voorstel), dienstregeling per werkdag en eventueel afwijkend weekend (elke 10–120 min, eerste/laatste vertrek, treinnummers, beide richtingen)
- **Treinnummers** per dienstregeling: *Automatisch (NS)*: lijnnummer + 2 × het uur van vertrek; de ene richting even, de andere oneven; de tweede trein in hetzelfde uur +100, de derde +200 (IC 4000 om 10:00 → 4020, om 10:30 → 4120; terug 4021, 4121). Het lijnnummer moet minstens 100 zijn. *Zelf*: een eerste nummer, daarna per rit +2. *Geen*: zonder nummers. Zonder keuze: Zelf als er een eerste nummer is, anders Automatisch. De editor toont de eerste nummers en waarschuwt als een andere lijn dezelfde nummers kan krijgen (`HS.net.nrMode/autoNrFor/nrRange`). Knop **🔢 Treinnummers automatisch** (bovenaan bij Lijnen, twee keer tikken): zet alle treinlijnen met een lijnnummer vanaf 100 in één keer op Automatisch (werkdagen en weekend) en meldt welke lijnen zijn overgeslagen of dezelfde nummers kunnen krijgen. Daarna nog opslaan; ongedaan maken kan met ↶.
- **Treinseries zoals de NS**: het lijnnummer is de treinserie, met 100 treinnummers per serie (IC 5 = 500–599, HST 126 = 12600–12699; oude lijnnummers vanaf 1000 tellen zoals ze zijn). Binnen de serie: 2 × uur, terug oneven, de tweede trein in hetzelfde uur +50, de derde en vierde in de serie erna. Op de borden staat de serie (**IC 5**); een **HST** toont overal zijn treinnummer (**HST 12634**, TGV in FR/DE): stationsborden, dotmatrix, vertrekstaat, reisplanner, OBIS, lijnkaart, startpagina, Mijn HS en planning (`HS.net.labT`).
- Knop **🔀 Treinseries hernummeren** (bij Lijnen): geeft elke lijn een vrije serie in de reeks van zijn soort: IC/ICD 5–39, S/ST/SPR 41–86, NT 100–125, HST 126–200. Lijnen die vaker dan twee keer per uur rijden (ook avond, weekend en extra treinen op bijzondere dagen) krijgen de series erna erbij (`HS.net.serNeed`). Twee knoppen: **🎲 Willekeurig** (elke klik een nieuwe verdeling) en **↕ Op volgorde** (lijnenlijst, met ruimte ertussen). Tabel oud → nieuw; past een reeks niet, dan verandert er niets. HSI en bussen blijven zoals ze zijn. Na Toepassen staan alle lijnen op automatische nummering. Test: `tests/net-series.js`.
- Plaatsnamen zoals op een echte kaart: uitgezoomd alleen de hoofdstad en de grootste plaatsen, hoe verder je inzoomt hoe meer, zonder overlap
- **⚙ Instellingen**: kaartschaal, **HS Lijnkaart** downloaden als PNG of SVG (kaart met alle lijnen, stations en legenda, in NL of FR), terug naar de opgeslagen versie, en **Wis alles** om opnieuw te beginnen
- Opslag centraal in de Worker (`?hsnet`, KV): lezen mag iedereen, opslaan alleen met Diensten-toegang; tot het opslaan blijft een concept op het apparaat
- **Puur HS-data**: het HS-net raakt nooit live NS-data, en In dienst blijft voor echte ritten

## HS-motor en HS Reisplanner

- `hs-net.js` (laden na `hs.js`): de gedeelde rekenmotor voor het HS-net: ritten per lijn en dag (werkdag/weekend), vertrekken per station (ook na middernacht), rijtijden over het spoor, en een reisplanner (Connection Scan, minimale overstaptijd). Gebruikt door HS Net, de stationsborden en de reisplanner
- In HS Net heeft elke halte nu een spoor heen, een spoor terug en een stoptijd (standaard 1 min)
- **Stationsborden, HS-modus**: kies *HS-station* in het instelscherm (of `hs_reisinformatie.html?hs=<station-id>`). Alleen HS-data: lijnlabel en kleur uit HS Net, treinnummer, via, spoor per halte, materieel uit de lijn, "Reservering verplicht" bij HSI. Een HS-storing uit Beheer staat als balk onderaan
- **HS Reisplanner** (`hs_reisplanner.html`): van/naar uit het HS-net (NL/FR), vertrek of aankomst, overstaptijd, tot 5 adviezen met overstappen, sporen, tussenstops, materieel, afstand en een kaartje van de reis; eerder/later; storingsbalk bovenaan
- **Vertrek, tabblad HS**: een apart vierde tabblad naast Trein, Bus en Storingen met de HS-dienstregeling van één HS-station (keuze wordt onthouden), met links naar de HS Reisplanner en het HS-stationsbord. Laadt `hs-net.js` pas bij openen, ververst stil elke 30 s, raakt de NS-borden niet
- **OBIS, blok HS-rit**: kies een HS-lijn, datum en rit uit HS Net; de haltes, tijden, sporen en overstappen (andere HS-lijnen op die halte) worden ingevuld, soort en lijnnummer gezet. Alleen HS-data, los van NS live (NS live wordt gestopt als je een HS-rit laadt). Daarna Afspelen zoals altijd
- **HS Ticketing, HS-net**: schakel bij *Stations* tussen *NS en buitenland* (de bestaande lijst) en *HS-net* (alleen HS-stations uit HS Net, nooit gemengd). In HS-net staan afstand over het spoor en de prijs eronder: km × prijs per km, × factor in 1e klas, min 40% of 100% bij een HS-abonnement. Bij *Internationaal* wordt de prijs ingevuld (zolang je hem niet zelf wijzigt). De HS Reisplanner heeft per advies een knop *Kaartje maken* die dit invult
- **HS Net → Instellingen → Tarief**: prijs per km (standaard € 0,20) en de factor voor 1e klas (standaard 1,5). Geldt na Opslaan voor iedereen; de Worker bewaart ze in `cfg.ppk` en `cfg.k1`
- **HS Lijnkaart** (`hs_lijnkaart.html`): kaart voor reizigers met alle HS-lijnen in hun kleur, HSL apart getekend, plaatsnamen pas bij inzoomen, namen zonder overlap. Tik op een lijn voor haltes, frequentie, materieel en reservering; tik op een station voor de lijnen daar, de volgende vertrekken en links naar stationsbord en reisplanner. Pannen, zoomen en knijpen; deelbare link met `#l=<lijn>` of `#s=<station>`. Alleen HS-data
- **HS Net, spoor: netspanning en beveiliging** (zoals in de HS DMI): per spoorstuk kies je *25 kV AC*, *3 kV DC* of *niet geëlektrificeerd*, en *HCTS* (voorheen ETCS) of *HTC*. Nieuw spoor krijgt standaard: HSL = 25 kV AC + HCTS, gewoon spoor = 3 kV DC + HTC. Met *Kaartlaag* (tab Spoor) kleur je de kaart op netspanning of beveiliging. Bij een lijn staat onder het voorbeeld waar het systeem onderweg wisselt. Opgeslagen als `sp[].e` (`"25"`, `"3"`, `"0"`) en `sp[].p` (`"hcts"`, `"htc"`)

## HS-storingen met uitval en vervangende bussen

- In **HS-storingen beheren** (Diensten) kies je naast type en tekst nu ook: getroffen **trajecten** (station → station uit HS Net, meerdere mogelijk), optioneel **alleen bepaalde lijnen**, en **tot wanneer** (of *onbekend*)
- **Storing / werkzaamheden**: HS-ritten die over een getroffen traject rijden, vallen op dat stuk uit (de rest van de rit rijdt wel). Per uitgevallen trein rijdt automatisch een **vervangende bus** over dat stuk (rijtijd trein × 1,6, 1 min per halte; dubbele bussen op hetzelfde moment worden samengevoegd)
- **Staking**: zonder trajecten vallen alle (gekozen) lijnen uit, met trajecten alleen daar; geen bussen
- Werkt door in: stationsborden HS-modus ("Rijdt niet" + busvertrekken), HS-tabblad bij Vertrek, HS Reisplanner (plant met de bus mee), HS Lijnkaart (getroffen deel rood gestreept, melding bij de lijn), OBIS HS-rit (storingsmodus gaat aan als de rit uitvalt)
- Na de eindtijd geeft de Worker vanzelf weer *operationeel*. Velden in `?hsstatus`: `dis:[{a,b}]`, `ln:[ids]`, `until` (ms). Oude meldingen zonder deze velden blijven werken
- Alleen HS-data; NS wordt nooit aangepast

## HS Net: automatisch spoor, tijden per halte, HST/TGV

- **Automatisch spoor**: bij het aantikken, verplaatsen of weghalen van haltes kiest HS Net zelf het spoor heen en terug. Regel (links rijden, Franse stijl): richting Adlersteen = even spoor, van Adlersteen af = oneven; bezet door een andere lijn op dat station → volgende vrije even/oneven spoor; eindstation: heen en terug hetzelfde spoor. Zelf getypte sporen blijven staan; maak een veld leeg voor een nieuw voorstel
- **Tijden doorrekenen**: bij de beginhalte kies je de vertrektijd (snelkeuze :00, :15, :30, :45 of zelf). Bij elke halte staan meteen aankomst en vertrek, heen (→) en terug (←). Bij de eindhalte stel je het vertrek van de terugrit in (`tt.wk.ra`). Rijtijd of stoptijd wijzigen rekent alles opnieuw. De eerste vertrektijd is dezelfde als *Eerste* in de dienstregeling
- **HST / TGV**: de soort *HS* heet nu overal **HST** (NL) en **TGV** (FR); opgeslagen blijft `HS`
- **HS DMI**: ETCS heet nu **HCTS**
- **HS DMI 1.2**: snelheidsmeter tot 500 km/u in gelijke stappen voor alle treinen (de Nimbus rijdt 450), snelknoppen 350, 400 en 450

## HS Net: Dienst, aansluitingen, spoor leggen en HSL

- **Tabblad 🕒 Dienst**: kies een station en werkdag/weekend en zie alle treinen daar (aankomst, vertrek, lijn, richting, treinnummer, spoor). **Spoorconflicten** (twee treinen tegelijk op hetzelfde spoor, 2 min marge; keren op het eindpunt telt niet) staan rood, in een lijst bovenaan en als rood getal op het tabblad
- **Aansluitingen** (lijneditor): kies op een gedeelde halte op welke trein deze lijn wacht (lijn + richting), welke richting van deze lijn, en de overstaptijd. *Aansluiting maken* schuift de vertrektijd van deze lijn (heen: `tt.wk.a`, terug: `tt.wk.ra`) zodat de overstap precies klopt; andere lijnen blijven gelijk. Bewaard in `ln[].cn`; met *Afstemmen* opnieuw toepassen na wijzigingen
- **Sporen automatisch kiezen**: zet alle sporen van de lijn opnieuw volgens de regel (ook zelf getypte)
- **Ontbrekend spoor leggen**: legt rechtstreeks spoor tussen haltes van de lijn die nog niet verbonden zijn (HST/HSI: HSL, anders gewoon spoor)
- **Opwaarderen naar HSL / LGV**: zet al het gewone spoor waar de lijn overheen rijdt om naar HSL (300 km/u, 25 kV AC, HCTS); twee keer tikken ter bevestiging. Rijtijden zonder eigen waarde worden vanzelf korter
- **Back-up (JSON)** (Instellingen, of 💾 bij Lijnen): *Opslaan als JSON* downloadt het hele HS-net (stations, spoor, lijnen, dienstregeling, instellingen); *Laden uit JSON* zet het terug als concept (daarna Opslaan). Vóór *Wis alles* en vóór laden wordt automatisch een kopie op het apparaat bewaard: *Terugzetten van vóór Wis alles*
- **Spoor automatisch leggen** (tabblad Spoor): één knop verbindt de stations met zo kort mogelijk spoor. Eerst de haltes van lijnen die nog niet bereikbaar zijn, dan een minimaal net over alle stations (dichtstbijzijnde eerst, geen stuk vlak langs een ander station), plus enkele korte verbindingen die een grote omweg wegnemen. Soort: automatisch (HSL tussen opeenvolgende HST/HSI-haltes), alles gewoon spoor of alles HSL; keuze: alle stations of alleen haltes van lijnen. Bestaand spoor blijft; er wordt eerst een kopie bewaard (Instellingen → Terugzetten). Twee keer tikken; de knop toont vooraf het aantal stukken en kilometers
- **Spoorstuk bewerken in een pop-up**: tik op een spoorlijn op de kaart (ook als er een lijn overheen loopt) of in de lijst; soort, snelheid, netspanning, beveiliging en verwijderen staan in een pop-up op de kaart. Sluiten met ✕, Klaar of Esc

## HS Net: ongedaan maken, sporen per station, halteerpatroon

- **Ongedaan maken / opnieuw**: knoppen ↶ ↷ bovenaan, of Ctrl+Z en Ctrl+Y (Ctrl+Shift+Z). Tot 60 stappen terug, alleen in deze sessie
- **Aantal sporen per station** (tabblad Stations, veld *Sporen*): het automatische spoor blijft binnen dat aantal; *Dienst* meldt "spoor bestaat niet" als een lijn een hoger spoornummer gebruikt, en toont welke sporen in gebruik zijn
- **Stopt hier?** per tussenhalte in de lijneditor: *stopt altijd*, *elke 2e rit (1e, 3e…)*, *elke 2e rit (2e, 4e…)* of *rijdt door*. Overgeslagen haltes kosten geen stoptijd; borden, reisplanner, lijnkaart en OBIS volgen dit vanzelf (`stops[].hp`: `e`, `o`, `n`)

## HS Net: materieel, omloop en dienstregelingboekje

- **Materieel per lijn**: kies ICNG, TGV Réseau, TGV Duplex of ICMm (of eigen tekst), het aantal treinstellen en de keertijd. HS Net controleert langs de route of het type de netspanning en beveiliging aankan (ICNG/TGV: 25 kV AC + 3 kV DC, HCTS + HTC; ICMm: alleen 3 kV DC en HTC — aanname, aan te passen in `TYPES` in `hs-net.js`), en rekent rijtijden met de maximale snelheid van het type (ICNG 200, TGV 320, ICMm 140)
- **Omloop**: hoe lang heen en terug duurt (met 2× keertijd) en hoeveel treinen (en treinstellen) nodig zijn bij het interval
- **📖 Dienstregeling (boekje)**: opent een nette tabel per richting (stations × ritten, met spoor), werkdag en weekend, met knop *Afdrukken / PDF*

## HS Net: treinstellen en omlopen (materieel licht)

- Tab **🚆 Materieel** in HS Net: voer treinstellen in met nummer, soort (ICNG 5, ICNG 8, TGV, SLT, …) en eventueel een depotstation. Een reeks kan in één keer (bijv. 4001 t/m 4020). Opgeslagen als `fl:[{nr, mt, dp?}]` (max. 2500, nummers uniek).
- **Altijd genoeg stellen** (vinkje, standaard aan, `cfg.fla`): bij elke keer opslaan vult HS Net ontbrekende treinstellen vanzelf aan met de gekozen reserve (`cfg.flr`). Na het aanvullen wordt over 7 dagen gecontroleerd of echt elke rit een stel heeft; zo niet, dan komen er stellen bij tot alles bezet is. In Net controleren kun je op de melding "ritten zonder treinstel" tikken om meteen aan te vullen.
- Knop **⚡ Stellen automatisch aanmaken**: HS Net rekent voor de komende 7 dagen (ook weekend en bijzondere dagen) uit hoeveel stellen elke soort nodig heeft. Daarna maakt het de ontbrekende stellen aan, met een eigen nummerreeks per soort (bijv. ICNG 5 vanaf 4001, ICNG 8 vanaf 4501, SLT vanaf 2601), een reserve naar keuze (0–20 %, standaard 10 %) en als depot het station waar het stel ’s ochtends begint. Bestaande stellen blijven staan; nogmaals drukken vult alleen aan wat ontbreekt. Zelf stellen toevoegen kan onder "Zelf stellen toevoegen".
- HS Net rekent **elke dag zelf de omlopen** uit (`HS.net.stock(trip)`, `omloop(nr, dag)`, `stockNext(trip, nr)` in `hs-net.js`):
  - elke rit (ook elke tak van een vleugellijn en elke extra rit) krijgt de stellen van zijn soort, zoveel als bij de lijn is ingesteld;
  - een stel dat ergens aankomt, rijdt na de keertijd van de lijn de eerstvolgende rit vanaf dat station;
  - is er daar geen stel vrij, dan komt er een stel dat die dag nog niet reed (liefst met dat station als depot);
  - staat er daar geen stel, dan rijdt een vrij stel van elders leeg naar het beginstation als dat op tijd kan (ruwe rijtijd plus 15 min marge);
  - elke dag begint opnieuw vanuit de depots.
- In de tab zie je per soort hoeveel stellen er in dienst zijn en of er ritten zonder stel zijn (dan zijn er te weinig stellen). Tik op een nummer voor de omloop van die dag. Met de datumkiezer bekijk je een andere dag.
- De nummers staan op het **perronbord groot** (onder het materieel: "Treinstel 4501"), op **Live** (tik op een trein: treinstel en "rijdt hierna als …") en in de **OBIS** (tekst rechtsonder, bij HS-net als bron).
- Zonder treinstellen verandert er niets: dan tonen de borden alleen het materieeltype zoals eerst.

## Insta-generator: nieuw op het net

In `hs_insta.html` staat naast storingen en werkzaamheden de groep **Nieuw op het net**: nieuwe stations uit het concept verschijnen vanzelf (met de ingangsdatum), en met *Nieuw station of spoor, of vernieuwd* kies je zelf een station of een stuk spoor (van – tot), nieuw of vernieuwd, en de datum. Teksten (lijnen die stoppen of erover rijden, rechtstreekse bestemmingen, km en reistijd) komen uit HS Net zoals het op die datum is. Beeld: kaartje met het nieuwe stuk in groen (vernieuwd in blauw), een eigen foto (blijft op het toestel) of geen. NL/FR, post en story.

Daarnaast de groep **Sjablonen**: *Nieuwe dienstregeling* (nieuwe en vervallen lijnen en nieuwe stations uit het concept), *Lijn in de kijker* (kaartje van de lijn in de lijnkleur, haltes, reistijd, frequentie, materieel), *Aanbieding* (een HS-abonnement), *Vacature* (functie met eigen taakomschrijving; treindienstleiders horen bij HSInfra / CFH Infra, met het eigen logo `images/hsinfra-logo.png`; de personeelsregeling geldt ook voor Infra), *Groet of feestdagen* (met de bijzondere dagen uit HS Net) en *Wist je dat?* (weetjes berekend uit het net; knop *Ander weetje*). Elk sjabloon kan een eigen foto krijgen en een datum.

## Previews bij gedeelde links (Discord, WhatsApp, Telegram…)

Elke pagina heeft Open Graph-tags (titel, beschrijving NL/FR, afbeelding) tussen `<!-- og:start -->` en `<!-- og:end -->`; de afbeeldingen (1200×630) staan in `images/og/`. Beide worden gemaakt door `node scripts/og.mjs` (Playwright nodig). Tekst aanpassen of een pagina toevoegen: de lijst `PAGES` in dat script wijzigen, het script draaien en `V` ophogen als de afbeeldingen veranderen (Discord bewaart previews een tijd).

## Meldingen van reizigers (overlast en problemen)

Reizigers melden op **`hs_melden.html`** (tegel *Melden* op de startpagina, en in Mijn HS → Reisinfo): soort (overlast, agressie of onveilig, vies of kapot, station, reisinformatie, anders), waar (trein met rijtuig, of station) en wat er aan de hand is. Geen naam of contactgegevens: de melding blijft op het toestel en de melder volgt daar status en berichten. Maximaal 5 meldingen per uur per adres.

Elke nieuwe melding en elke reactie van een melder gaat naar het Discord-systeemkanaal én als **privébericht** van de bot naar de eigenaar (`DISCORD_OWNER_ID`; 🚨 bij agressie). Personeel handelt af in **HS Diensten → Meldingen**: oppakken (met Personeel ID uit HS In dienst), berichten aan de melder, opgelost, heropenen. Reageert de melder op een opgeloste melding, dan gaat hij weer open. Opslag: Worker-KV `hsmld:<nr>`; tests in `tests/mld.mjs`.

## Planning en bijsturing (HS-Diensten → Planning, HS In dienst → Jouw dienst)

De beheerder plant in **HS-Diensten → Planning** per dag een dienst voor een collega uit het register: echte ritten uit het HS-net (station en tijd kiezen, dan de rit en waar je uitstapt), plus pauzes en reserve. Per collega een kaart met zijn dienst; waarschuwingen als iets niet aansluit of een overstap krap is.

- **Plannen** (een andere dag, of vandaag als er nog niets stond) geldt meteen.
- **Bijsturen** (vandaag, er stond al een dienst): wat al gereden is blijft staan. De collega ziet in **HS In dienst** een gele melding met oud → nieuw en tikt *Akkoord* of *Niet akkoord* (met reden). Tot het akkoord geldt de oude dienst; bij niet akkoord blijft hij gelden tot er opnieuw wordt bijgestuurd.
- **Bijsturing vragen**: de collega kiest een reden; waar hij is en zijn volgende rit gaan mee. De aanvraag komt in de postbak van Planning, in *Wacht op jou* en als privébericht van HS Systeem in Discord. Geen reactie vóór de **terugval** (15 minuten, of 5 minuten voor de volgende rit als dat eerder is): de collega volgt zijn oorspronkelijke dienst. De beheerder kan ook antwoorden met *Geen wijziging*.
- **Aanmelden en uit dienst**: elke dienst heeft een begin- en eindstation met tijd. Standaard is dat de **standplaats** uit HS-personeel (anders het eerste en laatste station van de ritten). Sluit de eerste of laatste rit niet aan, dan waarschuwt Planning en stelt een trein voor om te **passagieren** (meerijden als reiziger, paars, telt niet als dienstrit). Een ander eindstation vandaag is een bijsturing (met akkoord); als de collega al is aangemeld, ligt het begin vast.
- **Uit dienst elders**: meldt een collega zich in HS In dienst af op een ander station dan gepland, dan vraagt de app eerst: *Eerst naar …* (met de meerijdrit), *Toch hier uit dienst* of *Bijsturing vragen*. Uit dienst gaat naar het logboek (`op: "uit"`); elders krijgt de bijsturing ook een Discord-bericht.
- **Mijn planning** (HS-Diensten, tegel voor iedereen met een dienstfunctie en een personeelsnummer): eigen diensten van vandaag en 6 dagen vooruit in een weekstrook (groen geaccepteerd, blauw nog accepteren, oranje bijsturing wacht op akkoord). Per dag **Akkoord** om de planning te accepteren (`op: "bev"`, in het logboek, Discord-bericht "Planning geaccepteerd" voor de beheerder; aanpassen van de dienst = opnieuw accepteren). Planning toont per kaart "Geaccepteerd door de collega" of "Nog niet geaccepteerd". Accepteren kan ook in **HS In dienst** (knop onder "Jouw dienst", vandaag en morgen). Met de **hoofdcode** accepteer je je eigen dienst in Planning met **Voor mezelf accepteren**: zet daarvoor in HS-personeel **Dit ben ik** bij je eigen nummer (`ik`, maar één nummer); de Worker staat `bev` met de hoofdcode alleen toe voor dat nummer. Akkoord op een bijsturing telt ook als geaccepteerd en geeft "Bijsturing geaccepteerd" op Discord. Vandaag: niet akkoord of bijsturing vragen gaat via HS In dienst. Worker: `op: "mine", n: 7` (standaard 2 dagen voor HS In dienst). Venster `hs-mijnplanning.js`.
- **Vrij en verlof**: een collega op een dag Vrij (turquoise) of Verlof (paars) zetten, zonder ritten, met een korte notitie. Losse dag: in de editor de soort Dienst/Vrij/Verlof kiezen (`op: "save"` met `vrij`). Reeks: knop "Vrij / verlof plannen" in het overzicht (`op: "vrijreeks"`, van–tot, max 31 dagen; staat er al een dienst, dan eerst vragen en alleen met `vervang`; een lopende dienst van vandaag blijft). "Toch een dienst" maakt er weer een gewone dienst van. Pushmelding "Je bent vrij" / "Je hebt verlof van … tot en met …". Geen accepteren nodig; telt niet mee in Vandaag/Wie is waar (wel een regel "Vrij of verlof vandaag"); Mijn planning en HS In dienst ("Vandaag ben je vrij 🌿") tonen het. Geen reden of ziekte.
- **HS-stations of NS-stations** (Planning → Toevoegen, schakelaar; ook bij Aanmelden en Uit dienst): de stationslijst toont alleen het gekozen net, HS en NS lopen nooit door elkaar. Bij NS komen de stations (`?stations=1`), de vertrekken op de gekozen dag en tijd (`?station=CODE&dateTime=`) en de haltes met echte aankomsttijden (`?journey=NR&dateTime=`) van NS via de Worker; zonder NS-data staat er "Geen live data". Een NS-trein kan als **Rit** (dienstrit) of als **Passagieren** (`pg: 1`); hij wordt bewaard als `k: "ns"` met `a`/`b` = `NS:<stationscode>`, het NS-lijnnummer als soort (IC5) en de sporen. Pauze en reserve op een NS-station krijgen ook `a: "NS:…"`. Overal (planning, Mijn planning, HS In dienst) staat er een geel **NS**-label bij. HS-net wordt niet aangeraakt.
- **Pauze zonder station**: laat bij Pauze het station leeg ("geen station"); de Worker bewaart de pauze dan zonder `an`. Test: `tests/planning.js` (deel 7).
- **Reisdag inlezen** (Planning → Toevoegen → Reisdag inlezen, beheerder): een **bladwijzerknop** ("📥 HS reisdag", sleep hem naar de bladwijzerbalk; op een telefoon de code kopiëren). Op een "ritten van"-pagina van treinposities.nl leest de knop in je eigen browser per rit nummer, lijn, vervoerder, stations, geplande tijden, perrons en materieel, en opent HS-Diensten met `#reisdag=<base64url JSON>` (het hekje gaat naar geen server; de deelcode wordt niet gebruikt). HS-Diensten bewaart de reisdag in de sessie (`hs_tp`), haalt het hekje weg en opent Planning met "Reisdag klaar". De ritten worden **echte treinen** (`k: "ns"`): geel met de vervoerder (NS, DB, Arriva …), apart van HS-ritten, niet op HS-borden of in HS-meldingen. Aanmelden 15 min voor de eerste, uit dienst 10 min na de laatste trein; gaten van meer dan een uur krijgen knoppen Pauze/Reserve. Is de dag voorbij, dan kies je een andere dag voor dezelfde ritten. Ophalen door de Worker kan niet: treinposities weigert die (403). Verandert treinposities zijn pagina, dan moet de knop (`BM` in `hs-planning.js`) mee; test met een nagebouwde pagina in `tests/fixtures/` (`tests/planning.js`).
- **Reisdag inladen in HS In dienst** (link "📥 Reisdag van treinposities.nl inladen" onder het aanmeldformulier, `hs-reisdag.js`): een tweede bladwijzer ("📋 HS In dienst-code", `HSReisdag.bm("copy")`) leest dezelfde "ritten van"-pagina, maar kopieert een code `HSRD1.<base64url JSON>` (lukt kopiëren niet, dan toont hij de code). Plak hem in het plakveld (ook een HS-Diensten-link met `#reisdag=` of de kale code werkt; de treinposities-link zelf niet: treinposities.nl laat HS niet toe, ook geen browser op een server). Je ziet de treinen, vult je naam in en de dag komt als **afgeronde dienst** in je dienstgeschiedenis (alleen op dit toestel, `tp: 1`): eerste trein = begin, de rest overstappen, einde = aankomst van de laatste. Daarna gaat delen meteen open (dienstkaart-link of plaatje). Dezelfde dag nog eens inladen vervangt hem. De bladwijzer van Planning en die van In dienst gebruiken hetzelfde leesstuk uit `hs-reisdag.js`. Test: `tests/reisdag-dienst.js`.
- **Vandaag en Wie is waar** (HS-Diensten → Treindienst, kort lijstje op Vandaag, beheerder en verkeersleiding): tellers (in dienst van gepland, vraagt bijsturing, te laat, nog niet geaccepteerd vandaag en morgen) en een lijst van iedereen met een dienst vandaag: in de trein, pauze, aangemeld, straks, te laat (5 min na aanmelden zonder stand), klaar. "Te laat" en "nog niet geaccepteerd" komen ook in Wacht op jou. Venster/blok `hs-vandaag.js`.
- **Stand**: HS In dienst (`hs-rooster.js`, alleen ingelogd en met een dienst vandaag) stuurt bij aanmelden, overstap, pauze en uitstappen `op: "stand"` ({k: in|rit|pz, st, tr}). Opslag apart van de dienst in HsKern `rsstand` (oude dagen worden opgeruimd), zodat de rev van de dienst niet verandert. Geen telefoonlocatie; geen stand = "Geen live data".
- **Rit rijdt niet** (`hs-rijdtniet.js`, Worker `rvTick`): echte treinen worden bij NS nagekeken, bus/tram/metro/veer bij Transitous. Labels in de Planning: op tijd, +n, overstap krap, rijdt niet, nog niet bekend. Rijdt een rit niet, dan krijgt de collega een melding en kiest in een venster met Was en Wordt: volgende nemen, andere route, reserve of laten vervallen. Kiest hij niet binnen 10 minuten (of heeft hij geen meldingen aan), dan komt de vraag ook bij de bijsturing. De eigenaar krijgt meteen een Discord-bericht met dezelfde keuzes als knoppen. HS-ritten doen niet mee.
- Collega's zien alleen hun eigen dienst (HS In dienst: vandaag en morgen; Mijn planning: 7 dagen). Alles gaat via de bijsturing; niets onderling. Elke stap staat in het logboek van de dienst.

- **Meldingen over je dienst**: in HS In dienst één knop (🔔). Daarna krijgt de collega een pushmelding bij alles wat zijn dienst verandert: nieuw gepland, aangepast, bijgestuurd (met *tik om akkoord te geven*), verwijderd en het antwoord op een aanvraag. Een minuutklok in de Worker stuurt een herinnering als een bijsturing na 10 minuten (of 5 minuten voor de rit) niet bevestigd is, en een melding als de terugval verloopt. Elke melding komt één keer en vervangt de vorige over dezelfde dienst; tikken opent HS In dienst bij je dienst. Op Android komt hij ook op een gekoppeld horloge. In NL, FR of DE, per toestel.

Opslag: Worker `?hsrooster` in HsKern (`hsrooster`, per dag en collega, met versienummer zodat akkoord en bijsturen elkaar niet overschrijven; ouder dan 14 dagen wordt opgeruimd). Tests: `tests/rooster.mjs` (Worker) en `tests/planning.js` (van begin tot eind in de browser).

## HS-Diensten: werkplekken

Bovenin staan werkplekken als tabs. De beheerder ziet Vandaag, Reizigers, Treindienst, Net, Borden en schermen, Communicatie en Beheer; collega's zien Vandaag en alleen de werkplekken met hulpmiddelen voor hun functie.

- **Vandaag**: wat op jou wacht, je vastgezette hulpmiddelen, het net nu, je eigen dienst en (beheerder en verkeersleiding) wie waar is.
- **Vastgezet → Aanpassen**: kies zelf wat daar staat. Je keuze blijft op dit apparaat; *Standaard* zet de eerste keuze terug.
- Op de telefoon staan onderin Vandaag, Planning of In dienst, Alles en Zoeken.
- **Instellingen** (Beheer of Overig): Discord-taal, ingelogde apparaten, je pincode, passkeys en haltegegevens. Link: `hs_diensten.html#instellingen`.

## DSB-HS: melden bij de spoorwegbeveiliging

De **Dienst Spoorwegbeveiliging** (DSB-HS, in het Frans SSF-CFH, in het Duits BSD-HE) is een dienst van HS. Bij echt gevaar bel je 112.

- **Melden** (HS-Diensten → DSB-HS melden, of de rode knop **DSB** onderin HS In dienst zolang je in dienst bent): kies wat er is en hoe dringend het is (Kom nu, Volgende halte, Ter info). De trein waarin je bent ingestapt staat er al, ook zonder planning. Uitleg en berichten kunnen daarna; intrekken kan tot de DSB hem oppakt.
- **Meldkamer** (functie *Beveiliging (DSB)* in HS-personeel, en de beheerder): zelf gaan of een collega sturen, ter plaatse, afgehandeld, of alleen gezien. De verkeersleiding leest mee en kan berichten sturen.
- Een melding van een reiziger stuur je door met **Doorsturen naar de DSB-HS** in Meldingen. De reiziger ziet daar niets van.
- Afgehandelde meldingen verdwijnen na 30 dagen.

## Rechten per functie (HS-Diensten)

Iedereen ziet in HS-Diensten alleen wat hij voor zijn werk nodig heeft. De functie komt uit **HS-personeel**; een account met beheerrechten (of de hoofdcode) ziet alles.

| Functie | Ziet en mag |
|---|---|
| Conducteur | HS In dienst, kaartjes controleren, UvB schrijven (en zijn eigen UvB's), meldingen in zijn eigen trein, storingen bekijken |
| Machinist | HS In dienst, HS DMI, storingen bekijken |
| Stationsmedewerker | HS In dienst, reisinformatieborden, kaartjes controleren, meldingen op zijn station, storingen bekijken |
| Verkeersleiding | HS In dienst, storingen zetten, planning bekijken en bijsturen (niet plannen of verwijderen), lijnkaart live |
| Kantoor / overig | alleen zijn account en HS Bijstand |

"Eigen trein" en "eigen station" komen uit zijn dienst van vandaag in de planning, plus zijn huidige trein uit HS In dienst. Wat niet mag, staat niet op het scherm én de Worker weigert het (403). Storingen bekijken opent een alleen-lezen venster. De reizigerspagina's (lijnkaart, spoorboekje, vertrekstaat) blijven gewoon openbaar op de site.

## UvB (Uitstel van Betaling)

Personeel schrijft een UvB in **HS Diensten → UvB’s**, of vanuit **Scan** met de knop *UvB schrijven* bij een afgekeurd kaartje of abonnement (reden, abonnement en rit zijn dan al ingevuld). De reiziger is alleen een naam met de eerste letter van de achternaam, of zijn HS-abonnement; geen adres of geboortedatum. Personeel ID, trein en instapstation komen uit HS In dienst.

Bedrag = ritprijs (uit HS Net, zoals bij Kaartjes) + toeslag: **50 euro**, **70 euro** bij een tweede UvB voor dezelfde persoon binnen een jaar (kwijtgescholden UvB’s tellen niet). Betalen binnen 14 dagen.

De reiziger ziet de UvB in **Mijn HS / Mon CFH** (tabblad UvB): via de QR-code of link (`hs_abonnement.html#u=…`, werkt één keer), of vanzelf als de UvB aan zijn abonnement hangt. Afhandelen = seinen naar HS-Personeel: *ik heb betaald*, *bezwaar* of *vraag*, met reden. Personeel antwoordt, zet hem op betaald of scheldt hem kwijt; nieuwe UvB’s en reacties gaan ook naar het Discord-systeemkanaal (zonder naam van de reiziger). Opslag: Worker-KV `hsuvb:<nr>`; tests in `tests/uvb.mjs`.

## Regionale dochter (merknaam) per gewest

In **HS Net → Instellingen → Regionale dochter** stel je één merk in: naam (NL en FR) en kleur, en per gewest (Nederlands-Vlaams, Frans, Rutledge) of de regionale treinen door **HS** of door **het merk** worden gereden. Een lijn wordt regionaal met het vinkje *Regionaal* in de lijneditor.

Op de vertrekborden (HS Reisinformatie, startpagina → Vertrek → HS) en het grote perronbord staat bij een regionale lijn dan de merknaam, in de merkkleur. Nooit gemixt: in het Nederlands-Vlaamse gewest alleen de Nederlandse naam, in het Franse gewest alleen de Franse; Rutledge volgt de taal van het bord. Het gewest van elk station komt uit de kaart (`data/hsr-geo.json`) en wordt bij het opslaan in HS Net meegeschreven (`st.gw`). De regel zit in `HS.net.brand()` (getest in `tests/run.js`).

## HS OBIS vervangbus (`hs_obis_bus.html`, tegel in HS Diensten)

- Reizigersscherm voor de vervangende bussen van HS Touring (HS-logo, "HS Touring" in de voetbalk). 16:9, schaalt mee met het scherm; tik voor volledig scherm.
- Helemaal donker (ook de kopbalk), lettertype Atkinson Hyperlegible Next (gemaakt voor leesbaarheid op afstand). Bij NL + FR staat het Frans kleiner onder of naast het Nederlands. Grote cijfers zonder vakken: over hoeveel minuten (rood), aankomsttijd, eindtijd. Aansluitingen: tijd, soort, bestemming, spoor.
- **Bron HS Net**: de vervangende bussen die HS Net uitrekent bij werkzaamheden en storingen (`HS.net.busTrips`, vandaag en morgen). Kies een bus of "Automatisch" (de rijdende of eerstvolgende). Bovenaan staat welke trein hij vervangt, onderaan de reden (`whyText`).
- **Bron Handmatig**: haltes als "naam ; UU:MM" per regel, plus "vervangt" en reden. Bekende HS-stations krijgen ook aansluitingen.
- Standen: vertrek (welkom, vertrektijd, haltes), onderweg (volgende halte, aankomsttijd, minuten, "Wij naderen" vanaf 2 min), aan de halte ("U bent in", vertrektijd) en eindhalte. Halteplek: het busstation.
- Aansluitende treinen bij de halte uit de HS Net-dienstregeling (niet live), vanaf 4 min na aankomst en binnen 75 min.
- Tijd: klok volgen, afspelen (1 min = 2 s / 1 s / 0,4 s) of per halte (ook met ← →). Schermtaal NL, FR of NL + FR. Geen omroep.

## Bus, tram en metro in de Planning en HS In dienst

- In de Planning (HS-Diensten) staat bij Toevoegen de tab **Bus/tram/metro**: halte zoeken (Worker `?bushalte`), dan de vertrekken van die halte op de gekozen dag en tijd (Worker `?btmdep=<stopId>&time=<ISO>`, Transitous; bus, tram, metro, veer en touringcar, nooit treinen) met een filter per lijn, dan de uitstaphalte uit de haltes van die rit (`?bustrip`). Echte OV-data, los van HS; zonder data "Geen live data".
- **✎ Uit tekst** (ook bij Toevoegen): plak je dag, één rit per regel, bijvoorbeeld `S61 Assen - Meppel | 09:52 - 10:21` of `BUS 99 (Perron B) Sneek Busstation - Harlingen Havenplein | 12:46 - 13:39`. Opzoeken zoekt elke regel in de echte dienstregeling (treinen bij NS, bus/tram/metro/veer via Transitous, stations die alleen in HS Net staan in HS Net). Vindt NS een trein niet (bijvoorbeeld een Duits station als Weener), dan zoekt hij hem bij Transitous; wat NS vindt, blijft van NS. Groen = gevonden met treinnummer en spoor, geel = meerdere ritten passen (kies er één), rood = niet gevonden met de reden. Daarna in één keer toevoegen (als passagieren of als rit) en de dienst opslaan zoals altijd.
- Bestaat een dienst alleen uit bus, tram of metro (en pauzes), dan staan aanmelden en uit dienst vanzelf op de eerste en de laatste halte in plaats van op de standplaats (zelf aanpassen kan nog steeds).
- Je reist altijd mee als passagier. Opgeslagen als `k: "ns"` met `pg: 1`, `bt` (`bus`, `tram`, `metro` of `veer`), `nr` = lijn, `c` = soort, `op`, `dir`, `col` (lijnkleur), `sp` = perron. Daardoor werken meerijden, overstappen en dienstmeldingen zoals bij een NS-trein.
- HS In dienst, Mijn planning en het deelplaatje tonen de rit als "Bus 300" (in de lijnkleur, met perron en vervoerder, zonder NS-logo). De reisdag-import van treinposities.nl blijft alleen voor treinen.
- Test: `tests/btm.js`.

## Treinontwerp (HS-Diensten → Net, alleen beheerder)

- Eigen kleurstellingen voor HS-treinen, getekend op hetzelfde zijaanzicht als HS Materieel (vormen per soort: neus, dubbeldeks, pantograaf, aandrijfmodule). Hogesnelheidstreinen (TGV Réseau, TGV Duplex, Nimbus) hebben voorop een motorwagen zonder reizigers (cabine, dienstdeur, roosters, stroomafnemer; bij de Duplex lager dan de rijtuigen); de stroomafnemer is eenarmig en raakt de rijdraad. Code: `hs-ontwerp.js`.
- Opgebouwd uit **lagen** (boven = voor): bak (altijd onderaan, vast), dak, onderkant, ramen, deuren, band (1–4 strepen; recht, schuin of golf; hele trein, alleen kop of midden; hoogte en dikte), vlak (begin/eind, boven/onder, schuinte), tekst (eigen letter, grootte, plek, cursief) en logo (onder de ramen of op de neus; driekleur, wit of zwart). Lagen verbergen, verschuiven, weghalen; ongedaan maken.
- Treinsoort kiezen; hetzelfde ontwerp meteen op drie andere soorten. Downloaden als PNG (2400 × 680) of SVG (letter Outfit ingebed).
- Opslaan in de Worker (`?hsontwerp`: GET iedereen, POST alleen beheerder `save`/`del`; HsKern `hsontwerp`, hoogstens 40). De Worker houdt alleen bekende lagen en eigenschappen over (`ontwerpClean()`). Het ontwerp waaraan je werkt blijft ook op het apparaat (`hs_ontwerp`).
- Waar ontwerpen verder verschijnen (Materieel, lijnkaart, sociale media) is nog niet gekozen.
- Tests: `tests/ontwerp.js` (venster), `tests/ontwerp.mjs` (Worker).

## Achtergronden (HS-Diensten, tegel, voor iedereen met een login)

- Achtergrond voor dit scherm (echte pixels van het apparaat, bv. een Mac met Retina), telefoon (1080×2400, iPhone 1179×2556) of pc (Mac 2560×1664, 1920×1080, 2560×1440, 4K) in stijl A "Perron": groot HS-logo met de driekleurige streep, 1 tot 3 treinen op de rails onderaan (de eerste vooraan), bedrijfsnaam naar keuze (HS, CFH, HE of geen).
- Treinen: de standaardkleurstelling per treinsoort of een eigen ontwerp uit Treinontwerp (`?hsontwerp`, alleen lezen). Getekend met `HSOntwerp._svg(d, ty, embed, id, true)`: kale trein zonder lucht en perron, extra lang zodat hij links het beeld uit rijdt.
- Kleuren: nacht, HS-rood, HS-blauw, licht. Bij de telefoon blijft boven ruimte voor de klok.
- Alles in de browser (SVG → canvas → PNG); er gaat niets naar de Worker. Laatste keuze per apparaat in `localStorage` `hs_achtergrond`.
- Bestand: `hs-achtergrond.js`. Test: `tests/achtergrond.js`.

## Treinstatistieken (`hs_treinstats.html`, tegel in HS Diensten)

- Sleep de export ‘Mijn ritten’ van treinposities.nl (CSV) erin. Het bestand blijft in de browser; alleen je keuzes worden onthouden (`hs_tstats`: stijl, km, blokken, formaat, taal), de ritten niet.
- Leest UTF-8 en Windows-1252, met puntkomma of komma en aanhalingstekens. Kolommen op naam: datum, treinnummer, vervoerder, treinsoort, van, naar, vertrek, vertrekvertraging, aankomst, aankomstvertraging, materieelsoort, materieel, afstand, reisklasse, drukte, conducteur, reisvoertuig.
- Alleen ritten met een datum na vandaag tellen als gepland en vallen weg. Ritten zonder tijden (00:00) tellen mee voor ritten en km, niet voor uren, vertrektijden en op tijd. Bussen kun je aan- of uitzetten: alles met "bus" in treinnummer of soort (ook "Stopbus/Snelbus ipv trein") en ander vervangend vervoer ("Metro ipv trein"); ze krijgen het label BUS of METRO. De kolom *reisvoertuig* (het treinstel waarin je zat) geeft het record "Vaakst in hetzelfde stel" en, op het vertrekbord, het aantal treinstellen waarin je zat; *drukte* wordt niet gebruikt.
- **Kilometers** (keuze in stap 2): *Zoals treinposities.nl* (standaard) telt alleen de afstand uit de CSV, een rit zonder km telt als 0, zodat het getal klopt met de site; de pagina zegt hoeveel ritten geen km hebben en hoeveel *Aangevuld* erbij zou doen. *Aangevuld*: eerst km van een andere rit op hetzelfde traject (ook omgekeerd), anders geschat uit de ligging van de stations (NS-stationslijst via de Worker, hemelsbreed × 1,25); geschatte km krijgen "≈" en het plaatje zegt "km aangevuld".
- Periode: alles, per jaar, per maand of een eigen datumbereik.
- **Stijl** (stap 3):
  - *Dashboard*: ritten, km, uren, reisdagen en stations; kalender met elke reisdag (jaar, maand, anders de laatste 12 maanden) en de langste reeks dagen op rij; vertrektijden per uur (spits 7–9 en 16–19 in rood) en per weekdag; aankomst in vier delen (op tijd = minder dan 3 min, 3–5, 6–15, 16+) met gemiddelde; records (langste rit, vroegste vertrek, laatste aankomst, meeste vertraging, vaakst gezien materieel met aantal treinstellen, gecontroleerd); top trajecten alleen als er ruimte over is.
  - *Vertrekbord*: zoals het HS-overzichtsbord van HS Reisinformatie (kopbalk met logo en km, schuine driekleur, kolommen Keer/Trein/Traject/Plek). Per traject: aantal, treinsoort-label (IC blauw, ICE/ICD/ECD e.d. rood, rest grijs), meest gereden materieel, gemiddelde vertraging in rood, km per rit en samen, plek in een geel spoorvak. Daaronder op tijd/uren/reisdagen, records, materieel als labels en de gele balk met de langste rit.
  - *Internationaal*: alleen ritten waarbij het vertrek- of aankomststation buiten Nederland ligt (land `l` uit de NS-stationslijst `?stations=1`, ook gebruikt voor het schatten van km; zonder stationslijst geen landen). Twee varianten: **Paspoort** (elk land als stempel met eenvoudige vlag, eerste reisdatum en aantal, “HS · INTERNATIONAL”, in het Frans “CFH · INTERNATIONAL”; ritten, km, uren, landen, grensritten; verst van huis en langste rit; treinsoorten) en **HS International-bord** (bestemmingen met vlag, treinsoort, vervoerder, route, km en materieel; landen met aantal stations; op tijd, onderweg, meeste vertraging; gele balk verst van huis). *Thuis* = het station waar je in alle ritten het vaakst vertrekt; *verst van huis* is hemelsbreed. Een grensrit = begin- en eindstation in een ander land.
  - Blokken per stijl aan of uit. Past iets niet, dan valt het weg met een melding (vertrekbord: eerst minder regels, tot 3).
- Formaat post 4:5, story 9:16 of vierkant, tekst NL of FR. Opslaan als PNG of delen (op de telefoon via het deelmenu).
- Test: `tests/treinstats.js` met `tests/fixtures/treinposities-voorbeeld.csv` (verzonnen ritten).

## Startpagina: mijn trajecten, treinnummer opzoeken, snelkoppelingen

- **Start (opgeruimd)**: zoekbalk en klok kleiner, daaronder links *Vertrek* (de volgende 3 NS-treinen uit je gekozen station) en *Mijn trajecten*, rechts de status, *HS-net vandaag* (ritten, uitval, eerstvolgende werkzaamheden of bijzondere dag, nieuwe dienstregeling) en *Volgende HS-trein* (uit je HS-vertrekstation, anders de hoofdstad). Snelle links: met *Aanpassen* tik je tegels weg of terug (per apparaat, `hs_lkhide`).
- **Weer bij aankomst**: bij de eerste reis van elk traject en bij je busrit de verwachting (Open-Meteo, per uur) op je uitstapplek en aankomsttijd: temperatuur, wat voor weer, wind in Beaufort, gevoelstemperatuur, "regen vanaf …" en een paraplu-label. Station-coördinaten uit de NS-stationslijst, haltes uit Transitous (Worker geeft nu `la`/`lo` per halte mee).
- **Busrit** op Start: *Ik zit in de bus* → halte waar je instapte (je bushaltes van Vertrek of zoeken) → je bus (vertrokken in het laatste half uur) → waar je uitstapt. Toont verwachte aankomst, vertraging, aantal haltes en het weer daar; ververst elke 30 s en verdwijnt vanzelf na aankomst (`hs_bride`).
- **Instellingen** (tab in de zijbalk, `hs_set`): pushmelding HS-storingen (verhuisd van de statustegel), en meldingen *Uitstappen bijna* (2 min vooraf), *Trein vertrekt bijna* (10 min, eerste traject) en *Regen bij aankomst*. Die laatste drie werken zolang de startpagina open is (ook op de achtergrond). Verder aan/uit voor het weer en het treintje.
- **Treintje onder de kopbalk** telt af naar je trein: de eerste reis van Mijn trajecten, anders de volgende trein uit het gekozen station. Over de laatste 30 minuten schuift het naar het sein rechts (rood, groen bij vertrek). Geen doorlopende animatie; op het Vertrek-tabblad en bij "minder beweging" springt het zonder overgang. Zonder data staat het stil met "Geen live data".
- **Mijn trajecten · NS** op Start: tot 4 vaste NS-reizen (per apparaat, `hs_mtr`). Per traject de eerstvolgende reis (vertrektijd, vertraging, soort trein, spoor, overstappen, reistijd), de twee daarna en een melding als er iets aan de hand is (gekleurde rand en label: normaal, verstoring, rit vervalt). Gegevens van de NS-reisplanner via de Worker (`?from=&to=`), elke 2 minuten ververst zolang Start open is. Tik op een traject: de reisplanner (echt OV, NS) met van en naar ingevuld. Met ✕ verwijder je een traject.
- **Treinnummer in de zoekbalk**: typ een nummer ("9005", "HS 9005", "750", "NS 750").
  - HS: de rit uit HS Net (vandaag, of de dichtstbijzijnde van gisteren of morgen) met haltes, sporen, vertraging door storingen, materieel, treinstelnummers en de volgende rit van het stel. Geen live data.
  - NS: de rit via de Worker (`?journey=`) met haltes, sporen, vertraging en de treinstelnummers.
- **Snelkoppelingen** (lang drukken op het app-icoon, als de startpagina als app is geïnstalleerd): Vertrek, Reisplanner, Storingen en Lijnkaart (`manifest.json`).

## Kaartstijl (HS Net en Lijnkaart)

- Gedeelde ondergrond (`baseMap()` in beide pagina's): zee met zachte ringen langs de kust, een dunne lichte kustlijn, buurlanden en ander land donker en gearceerd met de naam schuingedrukt, Hoggynesië lichter met een gestippelde landsgrens (geen rode rand meer), provinciegrenzen als fijne stippels en helderdere rivieren binnen de kust.
- Plaatsnamen hebben een rand in de landkleur, zodat ze overal leesbaar zijn.
- Schaalbalk (km, volgt het zoomniveau en de schaal uit de instellingen) en een noordpijl linksonder.
- De donkere afbeelding om te delen uit HS Net gebruikt dezelfde ondergrond.

## Eén lijn per spoor (standaard)

- In HS Net en de Lijnkaart staat er standaard één smalle lijn per spoorstuk. Rijden er meer lijnen over hetzelfde spoor, dan is die lijn om en om gestreept in hun kleuren. Een gekozen lijn staat er doorgetrokken en iets dikker bovenop.
- Met de knop **≣** bij de zoomknoppen zet je de lijnen weer naast elkaar (bundel). De keuze wordt per apparaat onthouden (`hslk_bundel`, `hsnet_bundel`).

## HS Lijnkaart: nettere lijnbundels

- Lijnen die over hetzelfde spoor rijden liggen als bundel gecentreerd over het spoor. Elke lijn houdt door stations heen dezelfde plek in de bundel (de volgorde wordt vanaf het drukste stuk doorgegeven, en de zijkant volgt een vaste richting per spoorstuk). Daardoor geen kruisende lijnen en geen uitstulpingen meer bij stations, zoals vroeger bij Rutledge Centraal het water in. Dit zit in `HS.net.bundle`, dus ook de kaarten in HS Net tekenen zo.
- Op de Lijnkaart (en Live) zijn de lijnen iets dunner en liggen ze dichter op elkaar. Een station waar meer lijnen naast elkaar langs komen is een witte pil dwars over de bundel, zoals op een metrokaart (hoofdstad geel, internationaal lichtblauw).

## HS Net: station verplaatsen

- In het venster van een station: **↔ Verplaatsen**, met
  - **Iets landinwaarts**: schuift het station een stukje van de kust af (zoals bij spoorpunten);
  - **Tik op de kaart**: tik op de nieuwe plek; tik je dicht bij een plaats (stip), dan komt het station precies daar.
  - **Slepen**: zolang Verplaatsen open staat (of tijdens Tik op de kaart) kun je het station zelf over de kaart trekken.
  - Het station komt precies waar je tikt of loslaat. Alleen als je het in zee zet, schuift het een stukje landinwaarts; laat je het pal op een plaats (stip) los, dan komt het op die plaats.
- **Rijtijden gelijk houden** (standaard aan): vóór het verplaatsen worden de huidige rijtijden van alle stukken van en naar het station, én van stukken waarvan de route erdoorheen loopt, vastgezet (`rt` bij de haltes, ook bij takken en in een concept-dienstregeling). De dienstregeling, aansluitingen en omlopen blijven dan op de minuut gelijk.
- Het station houdt zijn id, dus lijnen, spoor, planning, treinstellen en borden blijven werken. Daarna draait Net controleren vanzelf. Ongedaan maken kan gewoon.

## HS Net: net controleren

- Knop **🩺** in de balk bovenaan: loopt het hele net na en toont fouten (⛔), waarschuwingen (⚠️) en info (ℹ️), gegroepeerd per onderdeel. Tik op een regel om naar de lijn, het station, het spoorstuk of de tab te gaan. Het getal op de knop is het aantal fouten (of waarschuwingen).
- Wat wordt nagelopen:
  - lijnen: minder dan 2 haltes, verwijderde haltes, geen spoor tussen twee haltes, materieel dat de spanning of beveiliging niet aankan, materieel dat niet op de HSL mag (waarschuwing, de lijn wordt dan geknipt), geen dienstregeling;
  - spoorstukken met een verwijderd eindpunt;
  - planning, bijzondere dagen, extra ritten en treinstellen die naar iets verwijderds verwijzen;
  - spoorconflicten (werkdag en weekend) en sporen die niet bestaan;
  - ritten zonder treinstel (als er een vloot is);
  - stations zonder treinen, en stations waar treinen alleen doorrijden zonder te stoppen (info; haltes van takken tellen mee);
  - ook de lijnen van een concept-dienstregeling.
- **Opslaan controleert eerst.** Zijn er fouten, dan opent de lijst; tik binnen 15 seconden nog eens op Opslaan om toch op te slaan.

## HS Net: concept-dienstregeling

- In **📅 Planning**, bovenaan: **Nieuwe dienstregeling (concept)**. Geef een naam en een ingangsdatum en tik op *Concept maken*: het concept begint als kopie van de huidige lijnen.
- **✏️ Concept bewerken**: de tabs Lijnen, Dienst en Treindienst werken dan op het concept (gele balk op de kaart: "Je bewerkt het concept …", met *Terug naar huidige*). Stations, spoor, extra ritten, planning en materieel gelden voor beide.
- Het overzicht toont hoeveel lijnen gewijzigd, nieuw of vervallen zijn. Je kunt de naam en datum aanpassen, het concept *Nu laten ingaan* of *Weggooien*.
- Opgeslagen als `nx:{d, n, nf, ln}`. **Op de ingangsdatum rijden alle borden, de reisplanner, Live, de omlopen en de Insta-generator vanzelf volgens het concept** (`HS.net.lines(datum)`, `line(id, datum)`, `nxOn(datum)` in `hs-net.js`). Lijnen houden hun id, dus planning en spoorwijzigingen blijven werken.
- Daarna wordt het concept bij de eerstvolgende keer openen (of opslaan) vanzelf de huidige dienstregeling.

## HS DMI: rit uit HS Net

- Kaart **Rit uit HS Net / Trajet CFH** (in cabinemodus onder *Hoofdmenu*): kies een HS-lijn en richting en druk op *Start rit* (bij stilstand). Het treintype wordt dat van de lijn als het in de DMI bestaat
- Onderweg volgt de DMI het spoor uit HS Net: snelheid per spoorstuk (begrensd door het treintype), lagere snelheden 4 km vooruit als *next limit* met remcurve; in HTC het cabinesein (40/60/80/130/140) en het volgende sein
- **Vaste regel**: een station ligt altijd in **HTC**-gebied onder **3 kV**, de HSL is altijd **HCTS** onder **25 kV**. Bij het op- en afrijden van de HSL ligt 4 km van het station (`HSLZ`) dus altijd een systeemwissel met een spanningssluis (en in HS Godot een ander GSM-R-kanaal). In HS Net blijft het spoorstuk gewoon HSL; `hslZones()` in de DMI knipt het op. Rijdt een trein zonder stoppen van HSL naar HSL, dan blijft hij op de HSL.
- **HCTS/HTC-overgangen** en **spanningswissels** (25 kV AC ⇄ 3 kV DC, met scheidingssectie) worden 2 km vooraf aangekondigd. Ligt een wissel bij een halte, dan gebeurt het tijdens het halteren (geen scheidingssectie op het perron)
- **Haltes**: remcurve naar 0 bij de volgende halte, stoppen binnen 40 m = aangekomen, 30 s halteren, dan vertrek naar de volgende halte. Locatievak toont de volgende halte en afstand. Halte voorbij gereden (>150 m): melding, rit gaat door. Eindpunt: rit klaar

## HS 3D-rit (`hs_rit3d.html`)

Zelf rijden met de **Nimbus TGV** van **Rutledge Centraal** naar **Rutledge Airport** (andere stations: `?van=<id of naam>&naar=<id of naam>`, als een HS-lijn daar rechtstreeks rijdt). Link vanaf HS Materieel bij de Nimbus. Ontwerp A: cabinezicht over de lange neus, de DMI rechtsonder, de rijremhendel links.

- **De echte DMI rijdt de rit.** `HS_DMI.html?hs3d=1` zit in een iframe en praat via `postMessage` (alleen met de eigen origin) met de pagina: in `start` (lijn, richting, van, naar, trein `nimbus`, taal), `lv` (hendel −1..1), `hold` (vertrek nog niet vrij), `ack`; uit `ready`, `route` (spoorstukken en haltes precies zoals de DMI ze uit HS Net opbouwt, plus het spoorstuk erna) en per beeld `st` (snelheid, positie, niveau, cabinesein, bewaking, stroomafnemer). Snelheid, bewaking (waarschuwing, remingrijpen, noodrem + ACK) en het cabinesein komen dus uit de DMI; de 3D-wereld zet de trein alleen op die plek. In de 3D-rit staat ATO uit en vervangt de hendel de gewenste snelheid; bij aankomst springt de positie niet naar het stopbord. De gewone DMI bewaart de Nimbus niet als zijn trein.
- **Overgangen in de rit**: `start` met `at` (meters) begint halverwege, `pan` (`on` 0 of 1) legt de stroomafnemer neer of op, en `st` meldt `tc` (spanningswissel: naar, fase, afstand) en `tr` (overgang HCTS/HTC: naar, afstand).
- **HS Godot** (`Mister-Yoshi/hs-godot`) gebruikt dezelfde DMI in een webview (add-on Godot WRY): de DMI stuurt elk bericht ook naar `window.ipc.postMessage` (JSON-tekst) als dat bestaat; Godot stuurt terug met `window.postMessage(bericht, location.origin)`. Met `rang` (`len`, `van`, `naar`) in `start` rangeert hij zonder lijn uit HS Net: stand SH, cabinesein 40, bijvoorbeeld van een Technicentre naar een perron. Met `beeld` (`fps`) stuurt de DMI zijn beeld als jpeg mee, zodat het op het scherm in de cabine staat; `tik` (`x`, `y` van 0 tot 1) is een tik op dat scherm. Nooit de DMI in Godot nabouwen.
- **Route uit HS Net**: eerst de lijn van de Nimbus (`mt: "nimbus"`, nu HST 151), anders een andere HST-lijn die rechtstreeks rijdt; lengte met `km()` × schaal (Centraal – Airport: 14,7 km), per spoorstuk snelheid, netspanning (`sp.e`) en beveiliging (`sp.p`).
- **Sporen en wissels**: elk station krijgt het aantal sporen uit HS Net (`st.sp`), eilandperrons tussen 1|2, 3|4 … (voorstel), en is een kopstation als elke lijn er begint of eindigt (Rutledge Centraal) of anders een doorgaand station (Rutledge Airport). De trein vertrekt van het spoor uit de lijn (`stops[].tr`, terug `tb`) en rijdt via een wisselstraat naar het doorgaande dubbelspoor, en bij aankomst weer naar zijn spoor. Over afbuigende wissels geldt de snelheid van het station (`st.wv`: 80 km/h standaard, of 100; in HS Net bij het station in te stellen), op een HSL altijd 160. Die snelheid gaat als `lim` mee naar de DMI, dus het cabinesein en het inrijsein tonen hem ook (80 = geel met 8). Ligt het spoor in het verlengde van het doorgaande spoor (bijv. spoor 8 van 16), dan rijdt de trein rechtdoor.
- **Bovenleiding**: portaal om de 60 m, rijdraad op de hoogte van de opgezette stroomafnemer; 3 kV DC = zwaardere portalen en twee rijdraden, 25 kV AC = één rijdraad, niet geëlektrificeerd = geen draad.
- **Seinen** (`hs-seinen3d.js`, links van het spoor): HTC-lichtsein naar een echt Belgisch lichtsein, met lampkappen en cijfers van puntlampjes. Groen = 140, geel met 13, 8 of 6 = 130, 80 of 60, dubbel geel met 4 = 40, rood = stop (zolang de trein in het blok staat; het vertreksein tot *Vertrek*), rood met wit = op zicht (nog niet gebruikt in de rit). Op spoor met HCTS staat op die plek een ETCS-stopbord.
- **Borden langs de baan** (naar de Belgische borden op treinbestuurder.be, zelf getekend): aankondiging (geel), oorsprong (wit met cirkel), referte (groen), einde zone, BIS, HKM/HKV, aankondigingsbakens (een streep per 50 m), blauwe pijl, kilometer- en hectometerpalen. De snelheidsborden volgen vanzelf de snelheden uit HS Net. Tijdelijke borden, einde zone ac, HKM, HKV en de blauwe pijl zitten in de set, maar komen in de rit nog niet voor.
- **Grens HTC ⇄ HCTS** na het eindstation (bij Rutledge Airport: de HSL naar Adlersbrunn): bord in **ontwerp B** (zwart vierkant met witte rand; bovenaan CAB of HTC, eronder het oude systeem wit doorgestreept), **Eurobalise**-groep BG 1 500 m ervoor (aankondiging) en BG 2 bij het bord (wissel), telkens twee balises.
- **Stations**: perron links, kap, naamborden (taal van het gewest) en een **levend perronbord**: het echte `hs_reisinformatie.html?hs=<id>&m=pq&tv=1` in een iframe, in 3D gezet met CSS3D (`lib/three/CSS3DRenderer.js`) achter een "gat" in het WebGL-beeld. Laadt pas binnen 900 m.
- **Nimbus in de DMI**: optrekken tot 1,0 m/s², volle bedrijfsrem 1,3 m/s² (hendel op −100 %), noodrem 1,6 m/s² (`TRAINS.nimbus.b` / `.eb`; andere treinen remmen met de hendel zoals voorheen).
- **Rijden**: hendel ±100 % (pijltjes, `0` = nul), *Vertrek* sluit de deuren en zet het vertreksein op groen, `A` = ACK, `V` = cabine/buiten. Stop je binnen 20 m van het stopbord, dan gaan de deuren links open en zie je je afwijking en rittijd. Meer dan 150 m voorbij het stopbord = opnieuw.
- Test: `tests/rit3d.js` (WebGL via SwiftShader, rijdt de hele rit met de echte DMI).

## HS Net: locaties (luchthavens en andere POI's)

- Knop **＋ Locatie** boven de kaart: tik ergens en er komt een locatie, met een voorgestelde naam naar de dichtstbijzijnde plaats en gekoppeld aan het dichtstbijzijnde station. In de pop-up: naam NL/FR, soort (✈ luchthaven, ⚓ haven, 🏟 stadion, 🏥 ziekenhuis, 🎓 universiteit, 🎡 attractie, 🏛 overheid, 📍 overig) en het station. Tik in *Bekijken* op een locatie om haar te bewerken
- Bewaard als `poi:[{id,n,nf,t,x,y,s}]` (ook in de JSON-back-up en ongedaan maken)
- **HS Lijnkaart**: locaties met icoon en stippellijn naar hun station (naam bij inzoomen); bij een station staan de locaties erbij
- **HS Reisplanner**: je kunt op een locatie zoeken (bijv. "✈ Luchthaven Stein"); de reis gaat naar het gekoppelde station
- **Stationsborden (HS)**: een bestemming met een luchthaven krijgt ✈ achter de naam
- **Locatie als station**: in de pop-up van een locatie maakt *🚉 Station van maken* er een echt station van op dezelfde plek (naam en icoon blijven). Elk station heeft ook *Is ook een locatie* (✈, ⚓, 🏟…): het icoon staat dan achter de naam op HS Net en de lijnkaart, en ✈ op de stationsborden (`st[].pt`)
- **Station bewerken in een pop-up**: tik op een station op de kaart (of in de lijst) en naam, code, sporen, locatiesoort, HS International en verwijderen staan in een pop-up op de kaart, net als bij spoor en locaties. Er staat altijd maar één pop-up open; Esc sluit hem
- **🔧 Conflicten automatisch oplossen** (tabblad Dienst): verdeelt per station de sporen opnieuw zodat geen twee treinen tegelijk op hetzelfde spoor staan (werkdag en weekend samen). Eerst blijft het huidige spoor staan als dat kan, dan hetzelfde even/oneven spoor, dan een ander, binnen het aantal sporen van het station; niet-bestaande sporen worden ook rechtgezet. Wat niet met sporen alleen kan (te weinig sporen), wordt gemeld met de stations erbij. Ongedaan maken met ↶
- **Automatisch rijden (ATO)** (vinkje bij *Rit uit HS Net*, standaard aan): de trein rijdt de rit zelf. Hij houdt de laagste van: spoorsnelheid, een zachte remcurve (0,5 m/s²) naar lagere snelheden en naar de halte, en de toegestane snelheid min 2 km/u; stopt precies bij de halte, haltert 30 s en vertrekt weer. Overgangen en remingrepen worden zelf bevestigd en de pantograaf gaat automatisch. Vinkje uit = zelf rijden
- **Reden en automatische tekst NL/FR** (HS-storingen beheren): kies per soort een reden (storing: sein, wissel, bovenleiding, defecte trein, aanrijding, persoon op het spoor, koperdiefstal, weer, brand, politie, brug, stroom; werkzaamheden: spoor, bovenleiding, wissels, station, brug, HSL-onderhoud, seinen; staking: treinpersoneel, machinisten, algemeen, onderhoud). Uit soort, reden, trajecten (stations), lijnen en eindtijd wordt de melding vanzelf in het Nederlands én Frans gemaakt. Zelf aanpassen kan; dan blijft jouw tekst staan tot je op ↻ tikt. Vrije tekst wordt niet automatisch vertaald (geen vertaaldienst); de standaardteksten wel. Bewaard als `r` in `?hsstatus`
- **Storingen direct op de borden**: het HS-stationsbord haalt elke 10 s (en bij terugkomen in het tabblad) de status op. Komt er een storing bij of eindigt hij, dan worden uitval, bussen en de storingsbalk meteen bijgewerkt. Het HS-tabblad bij Vertrek ververst elke 15 s (zonder beweging)
- **Scrollende storingsbalk**: past de tekst niet in de balk, dan schuift hij rustig van rechts naar links in een lus. Op een wisselend NL/FR-bord staan beide talen achter elkaar. Met "minder beweging" in het systeem loopt de tekst in plaats daarvan over twee regels
- **Vertraging nabootsen** (HS-storingen beheren, bij storing of werkzaamheden: *Gevolg → Vertraging*): kies het aantal minuten en eventueel *wisselend* (per trein 50–150%). Treinen die over de gekozen trajecten (en lijnen) rijden, rijden vanaf dat stuk zoveel later; geen uitval of bussen. Borden tonen de geplande tijd met +X, de reisplanner rekent met de echte tijden (dus aansluitingen kunnen wegvallen) en toont +X, de melding NL/FR wordt vanzelf gemaakt. In `?hsstatus`: `mode:"vt"`, `dl`, `vr`
- **Afbouwen na een storing**: als een storing voorbij is (eindtijd bereikt of *Opgelost*), rijdt niet alles meteen weer. De Worker zet de status op *Herstel* met de melding "De storing is voorbij. De vertraging neemt af; de treinen rijden weer normaal rond HH:MM" (FR: "La perturbation est terminée…"). Afbouwtijd: storing 30 min, werkzaamheden 20, staking 60 (bij vertraging minstens 2× de vertraging). Ritten die al geannuleerd waren blijven geannuleerd; bij uitval rijdt in de eerste 40% nog niets (bussen blijven), daarna treinen met afnemende vertraging (10 min → 0); bij vertraging loopt die lineair af naar 0. Daarna vanzelf *operationeel*. *Meteen normaal* slaat het afbouwen over. Velden: `rec`, `end`, `norm`
- **Storing op één station** (alleen bij *Storing*): kies het station. Treinen die er langs komen stoppen daar niet: ze **rijden om** als er een andere route over het spoor is (max. 30 min langer, extra tijd als vertraging), anders **rijden ze korter** (eindigen bij de halte ervoor) en wordt er een trein **ingelegd** vanaf de halte erna. Vervangende bussen rijden van de halte ervoor, langs het station, naar de halte erna (≈ 40 km/u). Borden tonen "Rijdt niet verder dan X", "Ingelegde trein" en "Rijdt om, stopt niet in X"; de reisplanner plant ermee en zegt het bij de rit; de lijnkaart toont het station met een rode cirkel. Werkt ook in de afbouwfase. Veld: `at`
- **Bussen op het gestoorde station**: voor élke trein die op dat station had moeten stoppen (ook omgereden treinen) rijdt een vervangende bus. De bus staat op het station op de tijd van de trein (vertrek 1 min later) en rijdt van de halte ervoor naar de halte erna, zodat het station gewoon bediend blijft
- **Bussen tot het herstel klaar is**: in de afbouwfase rijden de treinen weer (met afnemende vertraging), maar de vervangende bussen blijven naast die treinen rijden tot het tijdstip waarop alles weer normaal is (`norm`). Geldt voor storingen op trajecten en op één station; niet bij vertraging of staking (daar zijn geen bussen)
- **Ingekorte trein op het bord**: de nieuwe eindhalte staat als bestemming, met de oorspronkelijke bestemming doorgestreept erachter (bijv. "Adlersteen Centraal ~~Stein~~") en "Rijdt niet verder dan [nieuwe eindhalte]". Zo ook op het HS-tabblad bij Vertrek en in de reisplanner
- **Storing op één station, afbouw**: treinen blijven omgeleid of ingekort ("Rijdt niet verder dan …", met ingelegde treinen en bussen) tot het herstel klaar is; pas daarna rijden ze weer normaal
- **Storing op trajecten/lijnen, zo echt mogelijk**: een trein die over een getroffen stuk zou rijden, rijdt nu *niet verder dan* de halte vóór het stuk (bestemming = die halte, oorspronkelijke bestemming doorgestreept), het deel erin valt uit ("Rijdt niet", met de oorspronkelijke bestemming) en vanaf de halte na het stuk rijdt een *ingelegde trein* verder; daartussen rijden bussen. Dat is op elk station van de lijn te zien, en de reisplanner plant ermee. Geldt ook tijdens de afbouw (zolang er nog uitval is) en bij een staking op trajecten (dan zonder bussen)
- **Korte teksten op het bord**: de storingsbalk op het stationsbord toont alleen de nodige info, gemaakt uit de storing zelf (bijv. "Geen treinen Adlersteen Centraal – Stein · vervangende bussen · tot 18:00", "Geen treinen in Stein · vervangende bussen", "Vertraging +10 min · …", "Treinen rijden weer normaal rond 21:00"); de volledige tekst blijft voor reisplanner, lijnkaart en meldingen. Past het nog niet, dan scrollt hij. Ook de regels onder treinen zijn korter: "Niet verder dan X", "Stopt niet in X", "Ingelegde trein"
- **Eén station bij werkzaamheden en stakingen**: *Op één station* werkt nu bij alle drie de soorten. Treinen rijden om of rijden niet verder dan de halte ervoor, met een ingelegde trein vanaf de halte erna; bij storing en werkzaamheden rijden er bussen, bij een staking niet. De melding NL/FR en de korte boordtekst volgen de soort
- **Perronbord (HS) bij storingen**: valt de trein uit, dan staat er een groot vak met de *vervangende bus* (tijd, bestemming, "vertrekt bij het busstation"), gekoppeld aan de trein die hij vervangt. In de voet staat de eerstvolgende trein die wél rijdt (met +X bij vertraging; uitgevallen treinen doorgestreept met "Rijdt niet"), ingekorte treinen met de oorspronkelijke bestemming doorgestreept
- **Sneller en betrouwbaarder**: `hs-net.js` onthoudt routes, ritten en bussen per dag (cache), en leegt die bij elke wijziging van het net of de storing en zodra een storing afloopt. Borden, planner en lijnkaart rekenen daardoor met precies dezelfde ritten, ook met veel lijnen
- **Extra treintypes** (echte specificaties, omgebouwd naar het HS-systeem: 25 kV AC + 3 kV DC; MR08 met HCTS + HTC (mag op de HSL); MR80 (alleen 3 kV, HCTS + HTC) en sprinters SLT/SNG/FLIRT (alleen HTC) mogen niet op de HSL: hun route en rijtijden gaan automatisch over gewoon spoor, en is de HSL onvermijdbaar, dan rijdt de lijn alleen tot de halte vóór de HSL en rijdt het stuk ná de HSL als losse pendel (in beide richtingen, met de oorspronkelijke tijden)): MR08 (Desiro ML, mag op de HSL tot 160 km/u), MR80 (Break), SLT, SNG, FLIRT 3 (alle 160 km/u), en voor spoor zonder bovenleiding GTW 2/6 en 2/8 (diesel, 140 km/u) en WINK (HVO-diesel + batterij + pantograaf, 140 km/u). Elektrische treinen krijgen een waarschuwing op niet-geëlektrificeerd spoor
- **Lijnnummers** zijn uniek: bij een nieuwe lijn staat al een vrij nummer ingevuld, onder het veld staat een suggestie (na het hoogste nummer van dezelfde categorie) en een nummer dat al bestaat wordt niet opgeslagen
- **Nachtonderbreking**: borden volgen precies de lijntijden in HS Net. Per station loopt het dienstvenster van de eerste tot de laatste vertrektijd van elke lijn die er stopt; buiten die vensters tonen vertrekbord, perronbord en het HS-tabblad in Vertrek geen tijden ("Geen treinen"), binnen een venster alleen de vertrekken tot het einde ervan. Heeft een station een nachtlijn, dan loopt het venster door en blijven de tijden staan
- **Nachttrein (NT)** als soort in de lijnmaker (FR: Train de nuit); kies je NT bij een lijn met de standaardtijden, dan wordt de dienstregeling 00:00–05:00, elk uur
- **Dienstregelingsboekje** staat op zwart en heeft een knop "Opslaan als PNG" (de pagina wordt in de pagina zelf op een canvas getekend, op 2× resolutie, zonder externe scripts)
- **Lijnkaart-export** (PNG/SVG in Instellingen) toont alleen de lijnen en de stations, zonder kaal spoor en zonder tekst op de kaart zelf; kop en legenda blijven
- **Nachtonderbreking-knop** in HS-storingen beheren: berekent uit de lijntijden van HS Net wanneer de laatste rit klaar is en de eerste rit weer begint, zet de status "Nachtonderbreking" (NL/FR-tekst met de tijden, blauwe balk op de borden) en de Worker zet hem op het tijdstip van de eerste trein vanzelf terug op operationeel (geen afbouw). Rijden er nachttreinen, dan rekent de knop zonder de nachttreinen en vallen die in het venster uit (zonder bussen); zijn er geen lijnen, dan van nu tot 05:00
- **Storing op één station: gevolg kiezen**: omleiden of inkorten met bussen (standaard), treinuitval (de hele rit valt uit, bussen behalve bij een staking), treinen rijden door zonder te stoppen (met bussen, behalve bij een staking), of vertraging (+X min, eventueel wisselend) voor treinen die er stoppen of langskomen
- **HS-storingen betrouwbaarder**: een traject treft alle treinen tussen die stations (ook sprinters die om de HSL heen rijden); alleen treinseries kiezen (zonder traject) treft die lijnen bij elk soort storing; bij één station telt de treinseriekeuze; een uitgevallen stuk aan het begin of eind blijft zichtbaar als "Rijdt niet". In het storingsvenster staat live hoeveel ritten de komende 3 uur worden aangepast, met een waarschuwing als het er geen zijn
- **Storingsvenster vernieuwd**: kop met HS-streep, soort als vier knoppen met icoon, kaartjes "Wat en waar" en "Bericht voor reizigers" (NL/FR als tekstvakken), uitleg inklapbaar, en onderin een vaste balk met het live voorbeeld (gekleurde chips) en de knoppen; op de telefoon in één kolom
- **Tab Lijnkaart op de startpagina**: de HS-lijnkaart ingebed (hs_lijnkaart.html?embed=1), met een bolletje op de tab bij een storing. De lijnkaart ververst de storing elke 15 s, toont bovenaan een kaart "live verstoring" met de getroffen lijnen, en per getroffen lijn "Wat is er aan de hand?", de gevolgen per stuk en een alternatief (snelste reis nu over het getroffen stuk, met bussen en andere lijnen) met een link naar de reisplanner
- **Storingsvenster: Waar?** kies tussen *Tussen stations* (één of meer stukken "Tussen X en Y"), *Op één station* of *Hele treinseries*; treinseries kunnen daarnaast als filter
- **Testrit onderweg annuleren** (HS Net → Planning → Extra ritten, knop "⛔ Testrit nu annuleren" op de dag zelf; daarna Opslaan): de trein rijdt nog tot het eerstvolgende station, ook als hij daar volgens plan zou doorrijden (staat hij al ergens of is hij nog niet vertrokken, dan blijft hij daar), en blijft daar op zijn spoor staan tot je op "🚮 Trein weghalen" tikt (en Opslaat), en anders hoogstens 5 minuten zodat hij het overige verkeer niet in de weg staat. Het perronbord van dat spoor toont zolang "⛔ Niet instappen · Rit geannuleerd · niet voor reizigers" met de reden; verdere stations zien de trein niet meer. Op Live staat hij als "Geannuleerd · staat in …". Met "Annulering terugdraaien" rijdt hij weer volgens plan.
- **Afkoppelen / koppelen (vleugeltrein)** (HS Net → Lijnen → "Afkoppelen / koppelen onderweg"): kies het station waar de trein splitst en de stations van de tak. Tot dat station rijden beide delen samen (Materieel + "Gekoppeld met"); daar rijdt het eerste deel verder over de lijn en het tweede deel over de tak (zelfde treinnummer als de hoofdtrein; alleen intern, in HS Net en de Planning, heet het losse deel bijv. 1910B tot het weer gekoppeld is). Terug worden ze daar weer gekoppeld; splitsen/koppelen duurt 4 min. De tak staat op de lijnkaart (in de editor gestreept), op de borden ("Katana / Assen"), in de reisplanner en Live.
- **Aftellen op de borden**: vanaf een half uur voor vertrek staat er "over N min" (vertrekbord: rechts naast het spoor; Perronbord groot: op de regel van het treinnummer). Blauw = op tijd, rood = vertraagd (telt af naar de verwachte tijd), geel "nu" in de laatste minuut. Niet bij uitval, bussen, doorrijdende treinen en testritten. Een nachttrein (of de eerste trein na een pauze in de dienst) verschijnt een half uur van tevoren in plaats van "Einde dienstregeling"; op Perronbord groot met "🌙 Nachttrein · de gewone dienst is voorbij".
- **Avond en einde dienst** (HS Net → Lijnen → dienstregeling, per werkdag/weekend, optioneel): "Avonddienst vanaf" + "Dan elke" (bijv. vanaf 20:00 elke 30 min) en een eigen "Laatste trein" per richting, zoals in Assen waar na middernacht alleen nog treinen naar Groningen gaan. Een tijdbalk toont de ritten per richting (blauw = overdag, geel = avond). Leeg laten = de lijn rijdt zoals altijd. Borden, reisplanner, Live, nachtstand en "Eerste trein morgen" volgen vanzelf.
- **Zoekbalk startpagina: stations** – naast je links vind je HS-stations (uit HS Net; knoppen Vertrekbord, Perronbord groot, Lijnkaart) en NS-stations (echte NS-lijst; Vertrektijden, Perronbord groot), elk in een eigen groep en nooit gemengd. "Perronbord" opent het keuzescherm van reisinformatie met station en bord al ingevuld (`pick=1`), zodat je alleen nog het spoor kiest. De lijst wordt niet meer afgesneden door het begroetingsvak.
- **Spoorkeuze bij HS-stations** (reisinformatie, perronborden): je kiest het spoor uit knoppen met precies de sporen die het station in HS Net heeft (aantal sporen plus sporen die lijnen en extra ritten gebruiken). Per spoor staat wat er nu als eerste vertrekt (tijd, lijn, bestemming; ook "vervalt", doorrijdende trein of ⛔ testrit). Ververst elke 30 s zolang het keuzescherm open is. Stations zonder sporen in HS Net houden het vrije tekstvak.
- **Perronbord groot** (reisinformatie, soort bord "Perronbord groot", `m=pq`): kaart met vertrektijd, op tijd/vertraging, bestemming(en) met treinnummer, materieel en spoor; rechts de route met de splitsing ("rijtuigen 05 t/m 01"); onderaan perronsectoren, rijtuignummers en bestemming per treindeel. Verder: "Daarna" (volgende trein) onderin de kaart; Ⓡ Reservering verplicht; storingschip met oorzaak (alleen als de rit zelf geraakt is); bij uitval een gele kaart met de vervangende bus; TGV PBA/PBKA met uitgekruiste motorwagens; doorrijdende trein (gele kaart en blok "Blijf achter de gele lijn"); testrit en geannuleerde testrit ("Niet instappen", lege rijtuigen); einde dienstregeling met "Eerste trein morgen". Nog niet de standaard: kies "Perronbord groot" of gebruik `m=pq`.
- **Materieel ICNG 5 / ICNG 8 en koppelen** (HS Net → Lijnen): kies ICNG 5 of ICNG 8 (bestaande lijnen met "ICNG" zijn nu ICNG 5). Met "Gekoppeld met" rijdt een lijn met twee soorten, bijv. ICNG 8 + ICNG 5 of 2× ICNG 5; de trein rijdt dan met de laagste snelheid en alleen waar beide soorten mogen. Het perronbord tekent elk treinstel met het juiste aantal bakken (ICNG 5: 5, ICNG 8: 8, TGV Réseau en TGV Duplex: 8).
- **Lijnen volgen het spoor**: op de lijnkaart (ook Live en de startpagina-tab), in de HS Net-editor en in de lijnkaart-export loopt elke lijn over het spoor dat in HS Net ligt, ook tussen haltes waar hij niet stopt (dezelfde route als de rijtijden, rekening houdend met het materieel, bijv. sprinters niet over de HSL). Lijnen op hetzelfde spoorstuk liggen netjes naast elkaar. Elke lijn is één doorlopende lijn met nette bochten en houdt een vaste kant in de bundel, zodat lijnen niet van kant wisselen of elkaar kruisen (`HS.net.bundle`). Ligt er tussen twee haltes geen spoor, dan tekent de kaart een gele stippellijn met "⚠ geen spoor" en toont de editor bij de lijn welke haltes het zijn. Na een spoorwijziging worden de routes vanzelf opnieuw berekend.
- **Welk spoor een trein gebruikt (lijnkaart)**: tik op de Live-kaart op een trein, dan licht zijn route op over het spoor (HSL-stukken rood gestreept met hun nummer) en het paneel toont "Rijdt over": klassiek / HSL n stuk voor stuk, met km, tussenstations en waar de trein nu is. Bij een gekozen lijn staat hetzelfde overzicht, met de HSL-nummers op de kaart. De knop 🛤 (onder de zoomknoppen) zet de laag **Spoorgebruik** aan: het spoor kleurt van rustig (blauw) naar druk (rood) naar het drukste uur van vandaag; tik op een spoorstuk voor de lijnen en ritten (ook extra ritten en testritten) die er vandaag overheen rijden.
- **Testrit op beginstation en eindstation** (Perronbord groot): het vertrekspoor toont de testrit zodra hij de eerstvolgende trein op dat spoor is (borden halen HS Net elke 30 s op), met "Niet instappen", de reden, vertrektijd en bestemming. Op het eindstation staat hij vanaf 15 min voor aankomst als "komt aan · Niet instappen" (Aankomst / Afgerangeerd ±), daarna 5 min als "rangeren" met aftelling en "Daarna op dit spoor"; bij het wegrijden het rode scherm "Niet instappen – de trein rijdt leeg weg naar het opstelterrein". Een onderweg geannuleerde testrit doet hetzelfde op zijn nieuwe eindstation. Het rode scherm komt nu bij het wegrijden, niet meer bij aankomst. Franse statuslabels worden kleiner als ze lang zijn, zodat ze niet afgesneden worden.
- **Live treinen** (startpagina, eigen tab 🚆 "Live"; volledig scherm: `hs_lijnkaart.html?live=1`): waar elke HS-trein nu rijdt, ook extra ritten en testritten (rode stippelrand met "T"). Posities komen uit de HS-dienstregeling met storingen, omrijden en vertragingen (geen GPS: HS is een eigen net); bussen staan er niet op. De treinen schuiven elke 2 s op, het pijltje wijst de rijrichting. Tik op een trein voor nummer, bestemming, waar hij is, vertraging, materieel en alle haltes met tijden en sporen; rechts staat de lijst "Nu onderweg". De gewone lijnkaart blijft zonder treinen.
- **Testrit / niet voor reizigers** (HS Net → Planning → Extra ritten): vink "Testrit / niet voor reizigers" aan en vul een reden in (NL en FR). Op het perronbord van de haltes waar hij staat of vertrekt: "⛔ Niet instappen · Niet voor reizigers" met de reden, en rond vertrek een rood scherm "Niet instappen". Hij staat niet op het vertrekbord en niet in de reisplanner, en bij storingen komen er geen vervangende bussen. Op doorrijdstations blijft het gewoon "Doorrijdende trein".
- **Sporen kiezen bij extra ritten/testritten**: per halte kies je het spoor uit een keuzelijst met de sporen die het station in HS Net heeft (Stations → Sporen). Een ⚠ achter een spoor betekent dat het op dat moment al gebruikt wordt door een gewone lijn of een andere extra rit; onder de halte staat door wie, of welke sporen nog vrij zijn. Heeft een station nog geen aantal sporen, dan blijft het een vrij tekstvak.
- **Nimbus TGV** (materieel in de lijneditor): eigen HS-hogesnelheidstrein (fictief) tot 450 km/u, 8 rijtuigen per stel, hoogstens 2 stellen gekoppeld (16 rijtuigen), 25 kV + 3 kV, HCTS + HTC. Hij rijdt alleen zo hard op HSL die op 450 km/u staat; op HSL van 300 km/u is hij even snel als een TGV. De snelheid per HSL zet je in HS Net → Spoor → kaartje "HSL/LGV-lijnen" (keuze per HSL, 200–450 km/u). Een ⚠ betekent dat een stuk van die HSL op 160 km/u of lager staat.
- **Lijnen verbergen** (HS Net → Lijnen): met het oogje achter een lijn verberg je hem op de editorkaart en toon je hem weer; "Alles tonen" en "Alles verbergen" doen het voor alle lijnen tegelijk, en het oogje onder de zoomknoppen op de kaart zet alle lijnen in één klik uit of aan. Dit is alleen weergave in je eigen browser: de lijn blijft gewoon rijden en wordt niet uit het net gehaald. Een geselecteerde lijn is altijd zichtbaar.
- **HSL/LGV-lijnen** (HS Net → Spoor): aaneengesloten HSL-spoor krijgt vanzelf een nummer (HSL/LGV 1, 2, 3 … van west naar oost). In de spoor-popup kun je per stuk een eigen nummer zetten (veld "HSL-nummer"), of met "Nummers vastzetten" alle automatische nummers vastleggen zodat ze niet verschuiven als er spoor bijkomt. In de storingseditor (startpagina) en bij geplande werkzaamheden kies je "Waar? → ⚡ HSL" en vink je een of meer HSL's aan: alleen die sporen gaan dicht. Treinen die over de HSL zouden rijden, rijden om over het gewone spoor als dat hoogstens 30 min extra kost (vertraging op de borden, "rijdt om"); anders rijden ze niet verder en nemen bussen het over. Sprinters en andere treinen op het gewone spoor merken er niets van.
- **Planning in HS Net** (tab 📅 Planning):
  - *Geplande werkzaamheden*: soort, van–tot, waar (tussen stations / één station / treinseries), gevolg en NL/FR-tekst (vanzelf gemaakt), met voorbeeld van het aantal aangepaste ritten. Ze staan vooraf in de reisplanner (op de gekozen datum) en gaan op het begin- en eindmoment vanzelf in en uit; borden, reisplanner en lijnkaart tonen ze als statusbalk, en een dag (lijnkaart/planner: 2 dagen) van tevoren als "Gepland". Ze kunnen tegelijk met een live storing gelden.
  - *Bijzondere dagen*: per datum werkdagdienst, weekenddienst of geen treinen, eventueel met extra treinen (dubbele frequentie) voor gekozen lijnen.
  - *Geen treinen: nacht of onderbreking*: van … tot … rijdt er niets, één keer of elke week op gekozen dagen, voor alle treinen of gekozen series; aan en uit te zetten. Twee soorten: 🌙 **Nachtonderbreking** (gewone nacht) en **Treindienst onderbroken** met een reden (jaarwisseling, feestdag, evenement, storm of eigen tekst in NL en FR). Bij de tweede staat op de reizigersschermen groot "Geen treinverkeer", met de reden en vanaf wanneer er weer treinen rijden; de statusbalk noemt het "Treindienst onderbroken". Nooit een lijst "Rijdt niet"; een half uur voor het einde staan de eerste treinen er weer. Een trein die onderweg is, stopt op zijn eerstvolgende halte. De HS-status gaat vanzelf mee. Een bijzondere dag "Geen treinen" met een tijdvak werkt als treindienst onderbroken, met de naam van die dag als reden.
  - *Uitval* (tabblad onder Dienst, 01-01-2027): welke treinen vallen precies uit, per dag (vanaf gisteren). Elke regel: vertrektijd, treinsoort en treinnummer, route, materieel en oorzaak; bij een deel van de rit het stuk dat vervalt. Filters op hele rit/deels, treinsoort, oorzaak en zoeken op nummer of station; de lijst is te kopiëren. Bron: live storing, planning (ook nog niet opgeslagen), nachtonderbreking en geannuleerde extra ritten. Omgeleide of vertraagde treinen staan er niet bij. Het losse deel van een vleugeltrein heeft een letter (1910B). Dezelfde lijst staat in HS-Diensten als tegel **Uitval** (`hs-uitval.js`), voor de beheerder en iedereen die storingen mag bekijken (conducteur, machinist, stationsmedewerker, verkeersleiding), ook via de knop in Storingen en rechtstreeks met `hs_diensten.html#uitval`. Daar telt alleen de opgeslagen planning.
  - Bewaard in het net (NET.plan, NET.cal); de Worker controleert de velden en ruimt werkzaamheden op die meer dan 7 dagen voorbij zijn.
- **Perronbord bij verstoringen**: "Rijdt niet" als grote rode badge met kruis, meldingen ("Niet verder dan …") als gele balk met ⚠, bij vertraging de verwachte vertrektijd, vervangende bus als geel bord, en de storingsbalk met icoon (⚠ 🚧 ✊ 🌙)
- **Perronbord: balk met de soort verstoring** (Storing / Werkzaamheden / Staking / Nachtonderbreking / Gepland, met icoon) onder de treinsoort rechtsboven, alleen als deze rit zelf door de storing is aangepast (uitval, ingekort, omgeleid, vertraagd, ingelegd of bus); de lange storingsbalk onderaan staat alleen op het vertrekbord
- **Vertrekscherm op het perronbord**: van 60 s vóór tot 30 s na het vertrek van de eerste trein op het spoor verschijnt een rood HS-scherm "Trein vertrekt / Départ en cours" met een knipperend verbodsteken (niet meer instappen, afstand houden van de perronrand), de lijn en de bestemming. Niet bij uitgevallen treinen of bussen; zonder knipperen bij "minder beweging"
- **Extra ritten** (HS Net → Planning): zelf een trein inleggen voor een speciale rit met soort, treinnummer, naam, kleur, materieel, datum (eventueel elke dag t/m een einddatum), vertrektijd en route; per station "Stopt" of "Rijdt door" en een spoor. De tijden komen uit de rijtijd van het materieel (1 min halteren). Extra ritten staan niet op de lijnkaart, maar wel op de borden en in de reisplanner (niet in- of uitstappen waar hij doorrijdt), en storingen/bussen werken er ook op. Op doorrijdstations toont alleen het perronbord (niet het vertrekbord) "Doorrijdende trein – blijf op veilige afstand", met rond het moment van doorkomst een donkerblauw-geel waarschuwingsscherm
- **Rekenmotor sneller**: ritten per dag, een vertrekindex per station en de verbindingen voor de reisplanner worden bewaard tot het net of de storing verandert; vertrekken zoeken binair. Vertrekken voor 40 stations: ~170 ms → ~6 ms (tests/bench.js), met precies dezelfde uitkomsten
- **Zomer- en wintertijd waterdicht**: vertrektijden uit de dienstregeling zijn kloktijden, rijtijden zijn echte minuten (een nachttrein over de klokwissel komt op de goede kloktijd aan); dagen worden als kalenderdagen geteld (de dag van de wintertijd duurt 25 uur), dus geen dubbele of verschoven ritten meer
- **Testset**: `node tests/run.js` controleert met een vast testnet en een vaste klok storingen (traject, station, treinserie, staking), voorbeeld, HSL-regels en pendels, nacht, geplande werkzaamheden, bijzondere dagen, extra ritten en zomer-/wintertijd. Draait automatisch bij elke push (GitHub Actions → "Tests HS-rekenmotor")
- **Storingen precies**: combinatietest (`tests/matrix.js`, onderdeel van `node tests/run.js`) loopt 380 combinaties af van soort × plek × gevolg × treinseriefilter × eindtijd, plus live storing + geplande werkzaamheden tegelijk, en controleert vaste regels (niets over een gesloten traject of door een gesloten station, bus bij uitval, filter gerespecteerd, geen dubbele ritten, na de eindtijd normaal, bij vertraging geen uitval). Gevonden en opgelost: een tweede storing kon een al uitgevallen stuk weer laten rijden
- **Waarom per rit**: elke aangepaste rit weet door welke storing hij is aangepast. Het perronbord toont onder het gevolg "Door werkzaamheden in Herentals (13:20–14:50)", het stationspaneel van de lijnkaart toont per vertrek gevolg en oorzaak, en het storingsvenster (en de planning in HS Net) heeft een uitklaplijst "Toon de ritten" met per rit wat er gebeurt

- **🚦 Treindienst (HS Net)**: een losse laag bovenop de dienstregeling voor spoorwijzigingen, zoals een treindienstleider. Doe je er niets mee, dan verandert er niets. Per station zie je de spoorbezetting van nu tot twee uur verder (conflicten rood gestreept). Tik op een trein om zijn spoor te wijzigen: **alleen deze rit**, **vandaag alle ritten van deze lijn hier** (beide vervallen vanzelf) of **vanaf nu altijd** (past de lijn of extra rit in HS Net aan, na een tweede tik). **Spoor buiten dienst** verplaatst alle ritten van één spoor in een tijdvak naar het dichtstbijzijnde vrije spoor en meldt ritten die nergens passen. Onder **Actieve wijzigingen** draai je elke wijziging terug, of alles tegelijk. Na **Opslaan** tonen de borden het: Perronbord groot op het nieuwe spoor een gele chip "Gewijzigd spoor · was 3" (FR "Voie modifiée · était 3") en een wit omrand spoornummer, op het oude spoor tot vertrek een doorgestreepte bestemming met "→ Vertrekt van spoor 8"; het vertrekbord toont het spoor wit met rode rand en "Spoor gewijzigd"; de Live-kaart toont het nieuwe spoor in de haltelijst. Opgeslagen als `td` in het HS-net (Worker ruimt verlopen regels op).

- **Extra rit onderweg annuleren (ook gewone ritten)**: in HS Net → Planning heeft elke extra rit van vandaag de knop "Rit nu annuleren" (bij testritten "Testrit nu annuleren"), plus "Trein weghalen" en "Annulering terugdraaien". De trein stopt op het eerstvolgende station. Daar toont Perronbord groot eerst "geannuleerd", de bestemming doorgestreept en het rode blok **"Iedereen uitstappen"** (FR "Tout le monde descend") met aankomst- en afrangeertijd; zodra hij staat "Niet instappen · rangeren" met aftellen tot hij leeg wegrijdt (max. 5 min of eerder via "Trein weghalen"). Op de stations erna blijft de rit tot zijn geplande tijd staan als **"vervalt"** met "Extra rit geannuleerd in …" (ook op het vertrekbord). Wordt hij geannuleerd voordat hij vertrekt, dan vervalt de hele rit.

- **Vervangende bussen alleen waar het moet**: treinen rijden zo ver als het kan en keren op het station het dichtst bij het dichte stuk (ook een station waar ze normaal doorrijden); aan de andere kant rijdt een ingelegde trein verder. Bij werkzaamheden op één station met "Geen treinen door het station (keren), bussen" keren de treinen op de halte ervoor en erna in plaats van over de hele rit uit te vallen. Een bus rijdt alleen voor stations zonder andere trein, of als er geen trein (eventueel met overstap) is die ongeveer even snel is (busrijtijd + 10 min). Valt een hele treinserie uit, dan rijdt de bus dus alleen waar geen andere trein rijdt. Busrijtijd: afstand over de weg (1,25 × hemelsbreed) met ± 70 km/u plus 1 min per halte. Staking en nachtonderbreking: geen bussen (zoals altijd).

- **Reisplanner-kaart volgt het spoor**: elk treindeel van een reisadvies loopt over het spoor dat de trein echt rijdt (ook langs stations waar hij niet stopt en over een omweg bij een storing); vervangende bussen staan gestreept. Op de achtergrond staat het spoor zelf (HSL rood getint).

- **S-Trein (S) / Trains S**: nieuwe soort in de lijn-editor, als aanvulling op de sprinters. Logo: witte cirkel met S en het lijnnummer in de lijnkleur, op vertrekbord, Perronbord groot, reisplanner, lijnkaart en editor. Sprinters tonen voortaan "SPR" (eerst "S") zodat ze niet met S-treinen verward worden.
- **S-netten**: in HS Net → Lijnen voeg je S-lijnen samen tot een regionaal net (naam NL/FR). Exporteren als PNG (NL of FR) of SVG: het land eromheen (kust, buurlanden, provincies, rivieren, plaatsen), al het spoor dun, de S-lijnen over het spoor, stations met namen en een legenda. Op de lijnkaart staan de S-netten in de lijst; kiezen zoomt in en licht alleen die lijnen op (ook via `hs_lijnkaart.html#n=<id>`).

- **Startpagina: tab Storingen**: NS en HS elk in een eigen sub-tab, niet meer in Vertrek live. NS: storingen en werkzaamheden (zoals voorheen). HS: "Nu" (de actuele status en geplande werkzaamheden die nu bezig zijn) en "Gepland" (alle werkzaamheden die nog komen, met periode en "over N dagen"). Ververst elke minuut zolang de tab open is. De NS- en HS-helften van de statusbalk openen deze tab.

- **Perronbord groot: scrollende haltes**: bij een lange route staan alle haltes op het bord en scrollt de lijst langzaam omhoog (eerst 3,5 s stil bovenaan, ± één halte per seconde, 3,5 s stil bij de eindhalte, vervagen en opnieuw), ook bij splitsende treinen met hun aftakking. Past de route, dan staat hij stil. De verversing laat de lijst niet opnieuw beginnen; alleen een nieuwe trein begint bovenaan. Met "minder beweging" aan blijft de korte lijst met "…".

## Talen: Nederlands, Français, Deutsch

Alle HS-pagina's (behalve de DMI) hebben een keuzelijst **Nederlands / Français / Deutsch**; er staat altijd precies één taal aan (`hsstart4`, gedeeld door alle pagina's; Duits = `{nl:true, fr:false, de:true}`). In het Duits bouwt een pagina gewoon haar Nederlandse tekst op en vertaalt `hs.js` die met het woordenboek `hs-de.js` (`x` = hele tekst, `p` = patronen met getallen/namen, `w` = merknamen binnen een tekst), ook alles wat later verschijnt. Wat er niet in staat blijft Nederlands. Merk in het Duits: Hoggynesische Eisenbahnen (HE), Meine HE, HE-Dienste, HE-Reiseplaner; hogesnelheid heet TGV. Borden (`hs_reisinformatie.html`, `data-hsnotr`) volgen hun eigen taal per bord/gewest.

## Gewesten en talen (verenigde kaart)

De HSR heeft zes gewesten uit de Azgaar-kaart (`data/hsr-geo.json`, gemaakt met `data/azgaar-extract.py` uit een volledige JSON-export): Nederlands-Vlaamse, Française, Rutledge, **Adlersteen Hoofdstad Gewest / Région de la capitale d’Adlersteen**, **Süd-Hoggynesien** (Zuid-Hoggynesië, Hoch-Hoggynesisch) en **Hoggynésie du Nord**. HS-net geeft elk station bij laden en opslaan zijn gewest.

In HS-net → Instellingen → Regionale dochter kies je per gewest de taal op de borden (NL, FR, DE of taal van het bord) en wie de regionale treinen rijdt. Adlersteen is altijd Nederlands. De reisinformatieborden volgen de taal van het gewest (ook een FR- of wisselbord in Adlersteen toont Nederlands); in een Duitstalig gewest zijn ze Duits (Abfahrt, Gleis, Zug …). Het OBIS heeft een vakje **DE** (alleen, nooit samen met NL of FR); storingstekst als `NL ; FR ; DE`. De DMI blijft NL/FR. In het Duits heet HS **Hoggynesische Eisenbahnen** (HE).

### Sneeuw op de borden (`hs-sneeuw.js`)

- **Inplannen** in HS Net, tab Planning, blok "❄ Sneeuw op de borden": van–tot (datum en tijd, hoogstens 31 dagen), waar (overal, per gewest of per station), hoeveel (een beetje, flink, sneeuwstorm) en op welke borden (grote borden, dotmatrix of allebei). Opgeslagen als `NET.sn`; de Worker houdt het netjes en ruimt perioden op die meer dan 7 dagen voorbij zijn. Alleen beeld: treinen en tijden veranderen niet.
- **Grote borden** (vertrekbord, perronbord, informatiebord): de sneeuw valt over het bord, maar niet over tekst, labels en spoorvakjes (ontwerp C).
- **Dotmatrixbord**: sneeuwvlokken rond de kast (het LED-scherm blijft vrij) en kleine vlokjes van witte lampjes in het lege deel van de onderste balk (`snow` in het model van `hs-dotmatrix.js`).
- `HS.net.snowAt(station, tijd, "big"|"dm")` geeft 0–3. Per bord: `sn=1` altijd sneeuw, `sn=0` nooit (keuze "Sneeuw op het bord" op de keuzepagina). Bij "minder beweging" staat de sneeuw stil. Test: `tests/sneeuw.js`.

## HS Social (`hs_social.html`)

Beeldstudio voor sociale media, als HS-dienst (tegel en snelknop in HS Diensten; alleen open na de personeelslogin). Kies links een onderwerp, in het midden het formaat (Post 1:1, Story 9:16, Breed 16:9) en rechts de gegevens, de taal op het plaatje (NL, FR of NL + FR) en het bijschrift. *Download PNG* slaat het plaatje op.

Onderwerpen: Storingen en reisinformatie (zie hieronder), Nieuw op het net, Promotie (zie hieronder), Station in beeld (lijnen, eerste en laatste trein), Lijn op de kaart (route, rijtijd, frequentie, materieel), Materieel (ook push-pull loc + rijtuigen), Dienstregelingswissel (verschil met de concept-dienstregeling), HS in cijfers, Reizigers (Mijn HS, maximumtarief, melden, abonnement), Personeel (vacature HS of HSInfra) en Groet / wist-je-dat. Alle cijfers komen uit HS-net; ingevulde teksten blijven op het apparaat.

### Opbouw van de app

- **Links** de onderwerpen in groepen: Actueel (Storingen met teller, Promotie met "nieuw" de eerste twee weken na een nieuwe functie, Dienstregelingswissel), Het net en Mensen.
- **Midden** het plaatje met de formaten (Post 1:1, Post 4:5, Story 9:16, Breed 16:9) erboven en eronder een strip met alle formaten klein; tik om te wisselen.
- **Rechts** drie stappen: 1 Inhoud (keuzes en de taal op het plaatje), 2 Teksten (alle invulvelden; "automatisch" = leeg laten geeft de tekst uit HS-net), 3 Delen (bijschrift met hashtags om aan/uit te tikken, ⬇ PNG, ⬇ Alle formaten, ↗ Delen via het deelmenu van de telefoon, bijschrift kopiëren). Het sjabloon bepaalt de velden; de pagina zet keuzes bij stap 1 en tekstvelden bij stap 2.
- Bovenaan ↶/↷ (ongedaan maken en opnieuw, ook Ctrl+Z) en **Recent**: de laatste 8 plaatjes die je downloadde of deelde, met een klein voorbeeld (alleen op dit apparaat); tik om terug te zetten.
- **Telefoon**: onderaan drie tabbladen (Onderwerp, Bewerken, Delen). Delen kopieert ook het bijschrift, want Instagram neemt de tekst uit het deelmenu niet over.
- **Materieel met 3D-foto** (`hs-treinfoto.js`): de gekozen trein uit HS Materieel op dubbelspoor in de avondzon. Kies de hoek (schuin van voren, van opzij, de neus) en of de deuren open staan; *Beeld → Tekening* geeft de oude tekening. Werkt voor alle 14 treinen met een 3D-model en in alle formaten. De foto wordt op het apparaat zelf gemaakt (een paar seconden). Locs met rijtuigen en apparaten zonder WebGL krijgen de tekening. Test: `FOTO=1 node tests/social-materieel.js`.
- Test: `tests/social-ui.js`.

### Promotie (ontwerp B, kaart met beeld)

- Drie soorten: **Nieuwe functie** (vaste lijst `FEAT` met wat recent nieuw is bij HS, nieuwste bovenaan, plus "Eigen functie"), **HS-net** (automatisch uit HS Net: nieuwe dienstregeling uit het concept met ingangsdatum, nieuwe lijnen, lijnen die vaker rijden, nieuwe stations en de treinseries; alleen echte gegevens) en **Actie** (thema Standaard/Kerst/Zomer/Lente, titel, tekst, grote tekst met regel erboven en eronder, periode en een knop: Bekijk in Mijn HS, Plan je reis, eigen tekst of geen).
- Opbouw: kop met beeldmerk en naam, een kaart met het beeld, daaronder een label (✦ Nieuw bij HS / HS-net / Actie · periode), de titel en de tekst, bij acties de rode knop; voet met het onderwerp en #HS.
- Beeld: automatisch (klein dotmatrixbord met de dienstregeling van een HS-station, treinseries als labels, of het HS-net met de lijn of het station fel), de HS-net-kaart, of een **eigen foto** (blijft alleen op de pagina, wordt niet bewaard).
- Formaten zoals de rest; Post 4:5 en Story 9:16 zijn het mooist. Talen NL, FR en DE (Duitse teksten staan in het sjabloon; vaste schermteksten in `hs-de.js`).
- **Nieuwe dienstregeling** (soort `ndr`, `drDraw()`/`drFolder()`): een opengevouwen folder in HS-kleuren op de donkere HS-achtergrond, met "NIEUW" (NOUVEAU/NEU) schuin op het linkerpaneel, een **kaartje van het echte HS-net** schuin op het middenpaneel (alle lijnen door het gekozen station in hun eigen kleur, standaard Adlersteen Centraal; zwarte stip = het station, kleine stippen = overstappunten; de zoom past zich aan het net aan) en rechts een schuine HS-trein (rood-blauw-grijze blokken) met een geel vinkje. Keuzes: **jaarlijks** (label "Jaarlijkse dienstregeling", kop met het jaartal in HS-geel; een wissel in december telt voor het jaar erna) of **halfjaarlijks** ("Vanaf … rijdt HS anders"), de datum (standaard die van de concept-dienstregeling in HS Net), het station in het kaartje en optioneel **Wat verandert er?** (maximaal 3 echte verschillen uit de concept-dienstregeling: nieuwe lijn, vaker rijden, nieuw station). Titel en regel eronder zijn te overschrijven (NL/FR/DE).
- Nieuwe functie toevoegen: zet hem bovenaan in `FEAT` in `hs_social.html` (id, datum, beeld `dm`/`ser`/`map`, onderwerp, titel en tekst in NL/FR/DE). Test: `tests/social-promo.js`.

### Uitval (`hs-uitvalkaart.js`, ontwerp B)
Welke treinen rijden niet, per lijn en richting, met treinnummer, vertrektijd en de **reden**. Zelfde lijst als HS Net en HS-Diensten (`HS.net.uitval`). Kies dag, oorzaak, reden (automatisch uit de storing, uit de lijst, eigen tekst of geen), ook treinen die een deel rijden, treinsoort en weergave. Vandaag standaard alleen treinen die nog moeten komen. Past niet alles op één plaatje, dan meer plaatjes (1/2, 2/2); bij heel veel uitval (staking) het aantal per lijn. Redenen staan in `R` (kort, op het plaatje) en `Z` (als stukje zin, voor het bijschrift) met dezelfde sleutels als `RSN` in `hs-storing.js`. Test: `tests/social-uitval.js`.

### Storingen en reisinformatie (`hs-meldkaart.js`, ontwerp B)

- Kies een **melding**: de actuele storing uit de HS-status, geplande werkzaamheden en stakingen uit HS Net, en **aankomende reisinformatie** (berichten van de soort Informatie en bijzondere dagen, tot vier weken vooruit). *Eigen bericht (alleen tekst)* geeft het oude tekstplaatje.
- Opbouw: label in de kleur van de soort (storing rood, werkzaamheden geel, staking paars, reisinformatie blauw), plaats of titel groot, ondertitel; daaronder het tijdblok (van → tot, "tot nader bericht", of hele dagen zonder 00:00) en de regels (treinen, bussen, tip) uit `hs-impact.js`. Voet met het HS-beeldmerk (drie blokken), de reisplanner en #HS.
- **Kaartje** als achtergrond van de kop, helemaal uit HS-net: stations en sporen op hun echte plek, blauw waar treinen rijden, rood gestreept dicht spoor, gele bussen langs het spoor, rood station waar geen treinen komen of stoppen. Met de **kust (met gloed), de landsgrens en de gewesten** uit `data/hsr-geo.json`, zodat geen trein door het water lijkt te rijden. Het zoomt zelf in op de melding en zet die onder de kop; namen botsen niet met elkaar, de kop of de legenda. Bij een bijzondere dag met lijnen worden die lijnen uitgelicht. Een Informatie-bericht heeft geen plek en krijgt **geen kaartje**: dan een tekstplaatje met grote titel, driekleurige streep, datums en de hele tekst. De titel komt uit het bericht ("Reisinformatie – X" of de eerste regel wordt X). Een periode van 20 uur of langer staat als dagen ("van do 24 dec → tot en met ma 4 jan"; eindigt het vóór 06:00, dan telt de dag ervoor). Iconen zijn getekend (geen emoji), zodat ze overal in kleur staan.
- Titel, ondertitel en elke regel zijn te overschrijven (NL, FR en DE apart); leeg = de tekst uit HS-net. Bij een andere melding worden je eigen teksten gewist.
- Formaten: Post 1:1, **Post 4:5** (1080×1350), Story 9:16 en Breed 16:9 (kaart rechts, tekst links).
- Test: `tests/social-melding.js` (elke melding in elk formaat, alle stations op het land, eigen teksten, FR en DE).

## HS Insta-generator (`hs_insta.html`)

Maakt Instagram-plaatjes van meldingen op het HS-net. Tegel bij Diensten op de startpagina.

- Kies een melding: de actuele storing of een geplande werkzaamheid uit HS Net. Je kunt ook een eigen bericht maken.
- De teksten worden vanzelf ingevuld uit de dienstregeling:
  - welke treinen keren en waar;
  - welke treinen niet rijden, omrijden of niet stoppen;
  - welke vervangende bussen er rijden;
  - een tip met een lijn die gewoon rijdt.
- Ook **reisinformatie** delen (groep "Reisinformatie" in de lijst): berichten van de soort Informatie uit HS Net Planning en bijzondere dagen, tot vier weken vooruit. Label "Reisinformatie / Info voyageurs" in blauw, zonder kaartje.
  - Informatiebericht: de eerste zin wordt de titel, de rest komt onder "Wat verandert er?", plus "Je reis" met een verwijzing naar de reisplanner.
  - Bijzondere dag: naam als titel, de dienst (geen treinen, weekenddienst, extra treinen) als ondertitel, en de regels "Welke treinen", "Advies" en "Je reis".
- Zonder kaartje worden de regels groter en beginnen ze direct onder de datum. Past het onderschrift niet naast de naam van HS/CFH, dan komt de naam erboven.
- Het kaartje toont het spoor rond de melding. Blauw is spoor waar treinen rijden, rood is dicht spoor en geel gestreept zijn de bussen.
- Alle teksten zijn aan te passen, in NL en FR apart.
- Formaten: post (1080×1350) en story (1080×1920). Je kunt één plaatje downloaden of alle vier (NL/FR, post en story) in één keer.

## HS Reisinformatie: startscherm (ontwerp A)

- Twee kolommen: links **1 Station** (tabbladen HS-station / NS-station; HS-stations als doorzoekbare lijst met de treinsoorten die er stoppen en het gewest) en **3 Taal op het bord** (Automatisch = taal van het gewest, bij NS om de 8 s NL/FR; of vast NL, FR, DE) met uitleg; rechts **2 Soort bord** als kaarten met een kleine schets (Vertrekbord, Perronbord, Informatiebord, Dotmatrixbord), de instellingen van dat bord, een **live voorbeeld** (het echte bord, verkleind, `pv=1`) en de knoppen *Bord tonen*, *Link kopiëren* en *Nieuw venster*.
- Het startscherm zelf is in één taal tegelijk (NL, FR of DE, rechtsboven; bewaard als `hsri_ui`), los van de taal op het bord. Op de telefoon staat alles onder elkaar.
- De borden zelf zijn niet veranderd.

## HS Reisinformatie: dotmatrixbord (`m=dm`, `hs-dotmatrix.js`)

- Voor **kleinere HS-stations** en voor **NS-stations**, als keuze op het startscherm (*Dotmatrixbord*).
- **NS-station** (`?s=ASN&m=dm`): echte NS-vertrektijden (dezelfde Worker-bron als de andere NS-borden; zonder data "Geen live data"), het **NS-lijnnummer** uit de NS-gegevens zelf (`product.lineNumber`: IC5, S42, RE18; zonder lijnnummer, zoals de ICE, alleen de soort; geen eigen berekening, op alle NS-borden van HS Reisinformatie) wisselend met het echte NS-treinnummer in het kadertje, op de kast het NS-logo in wit (`images/ns-logo-wit.png`, door de gebruiker aangeleverd) en "Nederlandse Spoorwegen" (`logo:"ns"` in het model). Onderaan alleen de datum: geen HS-meldingen op een NS-bord. Na 5 minuten zonder geslaagde update toont het bord "Geen live data" in plaats van oude tijden.
- **Robuust**: `HSDot.set()` schoont het model eerst op (`HSDot.clean`: lege bestemming wordt "—", rare minuten worden 0, te lange teksten afgekapt, `set(null)` mag); hetzelfde model twee keer = niets opnieuw tekenen. Een fout bij het tekenen stopt het bord niet. Verborgen bord wordt pas gemeten als het zichtbaar is (ResizeObserver); na het laden van de letter (Outfit) en na terugkomen in de tab wordt alles opnieuw getekend; op de achtergrond staat de klok stil. Laadt het NS-logo niet, dan staat alleen de naam op de kast.
- Grafietkast met schroefjes en een glasglans, het HS-logo en de naam (HS / CFH) op de kast; in het scherm alleen lampjes. Stijl A: soort/lijn en spoor als **gevuld vlak met uitgespaarde letters** (soort blauw, treinnummer wit, spoor amber, spoorwijziging wit, vervallen rood); "Vertrek" in amber. Kleuren: bestemming, station en klok wit; vertrektijd, minuten en aftelbalk amber; vertraging ("+5") geel; soort in een HS-blauw kadertje (en "Vertrek" lichtblauw); vervallen en storing rood. Geen schuine vormen in het scherm.
- Alles punt voor punt: het bord wordt op een klein canvas getekend (1 pixel = 1 lampje). De lampjes zijn ongeveer 2,6 beeldpunten groot; het aantal lampjes past zich aan het scherm aan (op een gewoon scherm ruim 25 lampjes per regel), zodat de letters scherp en leesbaar blijven en daarna lampje voor lampje in de kleur die erop staat.
- **Perron** (standaard): kopregel met station, "Vertrek" en klok; vier vertrekken met soort in een kadertje (tijdens de tussenstops wisselt het naar het **treinnummer** in wit; zonder nummer blijft de soort staan), bestemming (4 s, daarna **alle tussenstops**; past dat niet, dan schuift de tekst rustig naar links en blijft hij aan het eind staan), vertrektijd, spoor in een kadertje (wit = gewijzigd), aftelbalk van zes vakjes in het laatste kwartier (of "+5" bij vertraging) en minuten ("nu" bij vertrek); onderin een meldingsband (storing/staking rood en lopend, werkzaamheden en reisinformatie amber, anders de datum).
- **Halte** (`dz=2`): kopregel en twee vertrekken met spoor en minuten. Ook bij NS-stations.
- Taal per gewest zoals de andere borden: NL/FR/DE ("vervalt / supprimé / entfällt", "via / über", "14h32" in het Frans, TGV in FR/DE).
- Test: `tests/reisinfo-dm.js`.

## HS Reisinformatie: informatiebord (`m=in`)

Een derde soort bord naast het vertrekbord en het perronbord. Kies "Informatiebord" bij Soort bord.

- Bij een HS-station toont het bord vanzelf de meldingen van het HS-net:
  - de storing die nu loopt;
  - werkzaamheden die nu bezig zijn;
  - werkzaamheden die binnen 30 dagen beginnen, met "Gepland · over N dagen".
- De tekst over treinen en bussen komt uit de dienstregeling. Hij staat in `hs-impact.js`, dat de Insta-generator ook gebruikt.
- Eigen tekst invoeren kan niet (meer): de berichten komen alleen uit HS Net of van NS. Oude links met `tx`/`txf` worden genegeerd.
  - In de URL: `ia=0` om de HS-meldingen uit te zetten.
- Zijn er meerdere berichten, dan wisselt het bord ze elke 12 seconden af, met bolletjes en een teller.
- Zonder meldingen toont het bord algemene informatie: alles rijdt volgens de dienstregeling, plan je reis, en veiligheid op het perron.
- Bij een NS-station komen de meldingen van NS zelf (Worker `?disruptions=1`): storingen en werkzaamheden die dit station raken, plus landelijke calamiteiten (maximaal 6). Onderaan staat "Bron: NS · Gebruik de NS-app". HS-gegevens komen hier nooit op.
- Zonder NS-meldingen toont een NS-station "Geen storingen rond …", de tip om de NS-app te gebruiken, en veiligheid.

## HS OBIS: modern scherm (standaard)

Bij Scherm is "OBIS" nu de moderne 16:9-versie. De oude layout staat er nog als "OBIS klassiek".

- **Links:** de volgende halte groot ("U bent in" of "Wij naderen" waar dat past), met afgeronde tegels:
  - onderweg: aankomst, spoor en "over N min" (rood), plus een voortgangsbalk;
  - stilstaand: vertrek (rood) en spoor.
- Daaronder staan de overstappen als chips, of als lijst met aansluitingen als de trein stilstaat.
- **Rechts:** een verticale lijst met de vorige halte, de huidige halte (rood), de komende haltes en altijd het eindstation.
- **Onderbalk:** "Op tijd", de vertraging of de storing (rood), met rechts de vrije tekst.
- Er staat geen deurkant op het scherm.
- Het scherm schaalt mee met de schermgrootte, ook in volledig scherm.
- De bedieningspagina is vernieuwd:
  - een vaste app-balk bovenaan;
  - op een breed scherm staan het scherm en de omroeptekst links (ze blijven staan tijdens het scrollen), de bediening rechts en de haltes eronder;
  - op een telefoon staat alles onder elkaar, met Afspelen bovenaan.
- Opgeloste fouten:
  - "RIS donker" stond ook bij OBIS;
  - het moderne scherm verscheen ook onder OBIS klassiek;
  - de tijden in de haltelijst werden afgekapt;
  - op een telefoon liep de pagina breder dan het scherm.

## HS OBIS: beter gekoppeld aan HS Net

- **Meelopen met de klok:** een HS-rit van vandaag loopt vanzelf mee. Het scherm toont de juiste halte en of de trein rijdt of stilstaat, en ververst HS Net elke minuut.
  - Zelf bedienen (Volgende, Vorige, Afspelen, Reset of de klok) zet meelopen uit.
- **Echte aansluitingen:** per halte de vertrekken uit HS Net tot een uur na aankomst, met tijd, spoor en bestemming. Deze rit en dezelfde lijn in dezelfde richting staan er niet bij.
  - De lijnen staan ook in het overstapveld van de haltes.
- **Storingen en werkzaamheden van HS-net:** raakt een storing of werkzaamheid de rit, dan gaat de storingsmelding vanzelf aan, met oorzaak en gevolg in NL en FR. Bij werkzaamheden staat er "Werkzaamheden" in plaats van "Storing".
- **Vertraging per halte** komt uit de dienstregeling, bijvoorbeeld bij een storing met vertraging.
- HS-gegevens en NS live blijven gescheiden: NS live laden zet de HS-rit uit.
- **Bron kiezen** bovenaan de bediening: **HS-net**, **NS live** of **Handmatig**. Je ziet alleen de bediening van de gekozen bron.
  - Wisselen wist het scherm, zodat HS- en NS-gegevens nooit samen te zien zijn.
  - Onderaan het scherm staat "Bron: HS Net" of "Bron: NS".
  - Handmatig onthoudt je eigen haltes.
  - `?trein=` opent NS live.

## HS OBIS: splitsen en koppelen

- De kaart "✂️ Deze trein splitst in …" of "🔗 In … wordt een treindeel aangekoppeld" verschijnt vanaf de halte ervoor tot het vertrek van dat station.
  - Op de kaart staan beide treindelen met nummer en bestemming of herkomst. Je eigen deel krijgt 📍 "U zit hier".
  - Een regel uitleg zegt welk deel waarheen rijdt.
- **HS:** komt uit de vleugeltreinen in HS Net (`l.vl`). De tak staat ook als eigen lijn in de rittenlijst ("tak naar …").
- **NS live:** de Worker geeft per halte de treindelen (materieelnummers) en bij meerdere vertrekken hun bestemming (`?journey=` → `parts`, `ds`). Minder delen naar de volgende halte betekent splitsen, meer delen betekent koppelen.
- **Handmatig:** stel het zelf in op de kaart "Splitsen of koppelen". Daar kies je ook of dit deel voorop of achteraan zit.

## HS Net: bijzondere dagen met een tijdvak

- Bij een bijzondere dag (feestdag of evenement) kun je nu ook kiezen **van** welk uur **tot** welk uur hij geldt. Laat je dat leeg, dan geldt hij de hele dag.
- Alleen ritten die in dat tijdvak vertrekken, rijden volgens de bijzondere dienst (weekenddienst, geen treinen of extra treinen). Ervoor en erna rijdt de gewone dienst.
- Een eindtijd die vroeger is dan de begintijd betekent tot de volgende ochtend, bijvoorbeeld oudjaar van 20:00 tot 02:00.
- Met **t/m datum** geldt het voor meerdere dagen achter elkaar (maximaal 14). Het loopt door van de eerste dag om de begintijd tot de laatste dag om de eindtijd, en de dagen ertussen helemaal. Een voorbeeld: zaterdag 20:00 tot zondag 06:00 geen treinen.
- Opslag: `cal[].d2` (laatste datum), `cal[].h0` en `cal[].h1` ("HH:MM"). De Worker bewaart ze.
- **Bijzondere dagen** uit HS Net komen op het informatiebord van een HS-station als "Informatie". Ze verschijnen vanaf een week van tevoren ("over 3 dagen") en blijven staan tot ze voorbij zijn ("Nu").
  - De tekst zegt wanneer het is (dag, tijdvak of meerdere dagen), welke treinseries het betreft en welke dienst er rijdt.
  - Ze staan na de storingen en werkzaamheden.
- Op het **vertrekbord** van een HS-station staan ze in de balk onderaan ("ℹ Informatie", blauw), als er geen storing of werkzaamheid is. Een storing gaat altijd voor.
- Op het perronbord komen ze nooit.

## HS Net: spoorpunten (spoor zonder station)

- In de modus **Spoor** tik je gewoon op de kaart waar geen station is. Er komt dan een **spoorpunt** (◆): een knooppunt van het spoor zonder station. Zo kun je spoor leggen door gebied dat (nog) geen station krijgt.
  - Tik nog een keer op het laatste punt om te stoppen.
  - Een bestaand spoorpunt kun je weer aantikken om verder te leggen of af te takken.
  - Tik je op een plaats (stip op de kaart), dan komt het spoorpunt precies op die plaats en onthoudt het de naam. Maak je er later een station van, dan staat die naam al ingevuld.
  - De kustlijn van de kaart is grof. Spoorpunten en nieuwe stations aan de kust komen daarom een paar kaartpunten landinwaarts te staan, zodat ze niet "in het water" staan. Plaatsen in een buurland en punten echt op zee blijven waar ze zijn. De naam van de plaats staat bij het spoorpunt.
- Treinen rijden door spoorpunten heen, maar stoppen er niet. Spoorpunten staan niet in de stationslijst, de reisplanner, op de borden of als doorrijstation op het perronbord.
- Tik in Bekijken op een spoorpunt om er een **station van te maken** (met een naam; het spoor blijft liggen), of om het met zijn spoor te **verwijderen**.
- Opslag: `NET.wp` = `[{id, x, y}]`. Spoorstukken (`sp`) kunnen naar een spoorpunt wijzen.

## HS Net: meer takken per lijn (tot vier)

- Bij Afkoppelen / koppelen onderweg kun je met **＋ Nog een tak** tot vier takken maken.
- Elke tak heeft:
  - een eigen splits- of koppelstation (dat mag hetzelfde zijn);
  - een eigen nummer erbij (standaard 100, 200, 300, 400);
  - een eigen materieel. Voor tak 2 tot en met 4 kies je dat apart, of je laat het "zoals het tweede deel".
- Op hetzelfde station vertrekt elk volgend deel een minuut later. Terug komt het een minuut eerder aan en wordt het gekoppeld.
- Opslag: `l.vl` is de eerste tak, `l.vlx` = `[{at, stops, dn, mt, mtn}]` de volgende. Afgeleide lijnen: `~v`, `~v2`, `~v3`, `~v4`.
- **Borden:** het vertrekbord toont alle bestemmingen ("A / B / C"), het perronbord een regel per tak. Het grote perronbord toont alle delen met rijtuignummers en bestemming. De haltelijst rechts toont wel alleen het hoofddeel en de eerste tak.
- **OBIS:** de kaart Splitsen of koppelen noemt alle andere delen, bijvoorbeeld "9101 + 9201".

## HS Net: Informatie (bijv. nieuwe dienstregeling)

- In HS Net → Planning kies je bij Soort nu ook **Informatie**: een bericht met begin, einde en tekst in NL en FR. Het heeft geen gevolgen voor de treinen.
- Waar het verschijnt:
  - **Startpagina → Storingen → HS:** in een nieuwe kolom **Informatie**, samen met de bijzondere dagen, vanaf twee weken van tevoren tot het voorbij is.
  - **Informatiebord:** als "Informatie", vanaf een week van tevoren, na de storingen en werkzaamheden.
  - **Vertrekbord:** in de blauwe infobalk, als er geen storing is.
- De engine slaat Informatie over bij het berekenen van storingen. De Worker bewaart het soort `info`.


## OV-haltegegevens (bus, tram, metro) via OVapi

- **Bron:** de Busrit op Start gebruikt OVapi als hoofdbron. De haltelijst per lijn komt uit `data/ovbtm/` (64 stukken op lijnnummer, `scripts/ov_btm.py`), de live tijden per halte via de Worker (`?ov=<TimingPointCodes>`). Vindt de pagina de rit niet bij OVapi, dan neemt Transitous het over ("Via Transitous" onder de kaart).
- **Vertrek-tabblad (bus) en halte zoeken:** ook via OVapi. `data/ovbtm/haltes.json` bevat alle haltes met hun OVapi-codes (perrons van één halte samen); zoeken gebeurt in de pagina, vertrektijden via `?ov=`. Opgeslagen haltes van vóór deze wijziging worden vanzelf omgezet. Tik op een rit: haltes uit OVapi. Lukt iets niet, dan Transitous (de bron staat onder het bord). De OV-reisplanner blijft Transitous, want OVapi kan geen reizen plannen.
- **Vernieuwen:** de GitHub Action `ov-btm.yml` haalt elke nacht rond 04:07 `gtfs-nl.zip` op bij OVapi, maakt de bestanden opnieuw en commit alleen als er iets veranderd is. Alleen ritpatronen die de komende 14 dagen rijden; rond een nieuwe dienstregeling staan oud en nieuw er dus even allebei in. Maximale duur 20 minuten, nooit twee tegelijk.
- **Knop in Diensten** ("Haltegegevens vernieuwen", achter de Diensten-code): start dezelfde Action via de Worker. Daarna 30 minuten wachten en maximaal 4 keer per dag (bijgehouden in KV, `ovupd`).

### Eenmalig: GH_TOKEN voor de knop
1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → *Generate new token*.
2. Naam bijv. `hs-trein ov-btm`, verloopdatum naar keuze. *Repository access*: **Only select repositories** → `mister-yoshi.github.io`.
3. *Permissions* → *Repository permissions* → **Actions: Read and write** (de rest op No access laten). *Generate token* en kopieer hem.
4. Cloudflare → Workers & Pages → `hs-trein` → Settings → **Variables and Secrets** → *Add* → type **Secret**, naam `GH_TOKEN`, waarde = het token → *Deploy*.

Zonder token werkt alles behalve de knop: de nachtelijke run draait gewoon.


## Rooktest startpagina

`tests/start-smoke.js` opent `index.html` in een echte browser (Playwright/Chromium) met nepdata uit `tests/fixtures/` en controleert 16 dingen: Start (vertrek, HS-net vandaag, volgende HS-trein, Mijn trajecten met weer, treintje), taalwissel naar FR, alle tabbladen, Vertrek (treinbord, busborden via OVapi, ritdetails), de Busrit via OVapi, Instellingen en of Start op een smal scherm (390 px) past. Er gaat geen verzoek naar buiten. Draait automatisch bij elke push (`.github/workflows/start.yml`); een rood kruisje betekent dat er iets stuk is, met in het log welke controle faalde.


## Discord-bot "HS Systeem"

Draait in de Worker op `/discord` (interactions via HTTP, geen gateway: de bot staat in de ledenlijst altijd als offline, maar werkt gewoon).

- **Commando's:** `/vertrek station` (NS), `/bus halte` (OVapi, aanvullen via `data/ovbtm/haltes-<letter>.json`), `/status` (NS, OVapi, Worker, nachtelijke run, rooktest; alleen voor jou zichtbaar) en `/haltes` (haltegegevens vernieuwen, alleen de eigenaar, met dezelfde wachttijd als de knop).
- **`/reis van naar [tijd] [aankomst]`**: NS-reisplanner, 4 reizen met vertrek/aankomst, vertraging, overstappen, treinen met nummer en sporen (gewijzigd spoor vet) en een eventuele storingsmelding. Een tijd die al ruim voorbij is, gaat over morgen.
- **`/trein nummer`**: waar een NS-trein nu rijdt (🚆 bij de huidige halte), alle haltes met tijd, vertraging en spoor, en het materieel.
- **HS-reisinfo:** als je in de Startpagina een HS-storing, werkzaamheid, staking of nachtonderbreking opslaat, plaatst de bot een bericht (traject, lijnen, vertraging, verwacht tot). "Opgelost" komt als antwoord op dat bericht. Kanaal: `DISCORD_INFO_CHANNEL_ID` (optioneel), anders het systeemkanaal.
- **Systeemberichten:** na elke run van `ov-btm.yml` meldt de Action het aan de Worker (`?ovnotify=<run_id>`). De Worker controleert bij GitHub dat het een echte recente run is en plaatst één bericht in het kanaal. 's Nachts zonder wijzigingen blijft het stil.
- **Commando's aanmelden** gebeurt vanzelf bij het eerste verzoek (versie `DC_CMDV` in de Worker; ophogen als er een commando bijkomt).
- **Instellingen in Cloudflare:** geheimen `DISCORD_APP_ID`, `DISCORD_PUBLIC_KEY`, `DISCORD_BOT_TOKEN`; variabelen `DISCORD_CHANNEL_ID` (systeemkanaal) en `DISCORD_OWNER_ID` (jouw Discord-gebruikers-ID). In de Developer Portal: *Interactions Endpoint URL* = `https://hs-trein.mitchell-middelbosch.workers.dev/discord`.


## HS-net: tijden, eerste/laatste rit en concept-sporen

- **Tijdvelden** in HS Net geven een wijziging pas door als je het veld verlaat. Eerder bouwde het formulier zich opnieuw op zodra het uur ingevuld was, waardoor de rest van wat je typte wegviel.
- **Eerste en laatste rit van alle lijnen** (tab Lijnen, zonder lijn geselecteerd): per lijn werkdag en weekend in één overzicht. Weekend leeg = zoals op werkdagen. In de conceptmodus pas je zo de lijnen van het concept aan.
- **Sporen en stations in het concept:** in de conceptmodus krijgt het concept een eigen kopie van sporen en stations. Bewaard wordt alleen het verschil (`nx.dsp`, `nx.dst` = `{add, del}`), zodat wijzigingen in het huidige net blijven. Vanaf de ingangsdatum liggen de nieuwe sporen er (`nxPrep` in `hs-net.js`, en de Worker zet ze bij het eerstvolgende opslaan definitief in het net). Beperking: plannen vóór de ingangsdatum voor een datum erna rekent nog met het huidige spoor.


## HS-status "Informatie"

Vijfde keuze in de storingsdialoog: alleen een bericht voor reizigers (drukte, evenement, aangepaste dienst op feestdagen), optioneel met een eindtijd. Treinen rijden gewoon: de rekenmotor negeert het (`hs-net.js`), borden en reisplanner tonen het als blauwe informatiebalk, de Worker stuurt een pushmelding en Discord krijgt "🔵 Informatie" (en "⚪ Informatie vervallen" als je hem weghaalt). Na de eindtijd is het vanzelf weg, zonder afbouw.


## Startpagina opgesplitst

`index.html` (was 331 KB) bevat nu alleen de opbouw van de pagina (22 KB). De stijl staat in `start/start.css`, de code in negen bestanden `start/1-kern.js` t/m `start/9-start.js` (volgorde is belangrijk), het logo in `images/hs-logo.png`. Uitleg per bestand: [`start/README.md`](start/README.md). Gecontroleerd met een vergelijking van alle tabbladen vóór en na (geen verschil in tekst of globale namen), de rooktest (18/18) en de rekenmotortests.

### Storingsbeheer, stap voor stap (januari 2027)
- **Vier stappen**: Wat, Waar, Gevolg, Tot wanneer. Per stap één vraag met grote knoppen; een stap verder kan pas als de vorige klopt. Rechts groeit mee wat reizigers lezen (NL, FR of DE), hoeveel ritten er anders lopen en de kaart van het net. In de stap Waar kun je de stations op de kaart aantikken.
- **Meer meldingen tegelijk** (hoogstens 12): een storing naast werkzaamheden of een bericht. Elk scherm laat ze allemaal zien en de dienstregeling rekent met allemaal. De belangrijkste staat voorop: storing, staking, stationssluiting, werkzaamheden, afbouw, nacht, informatie.
- **Alles vooruit plannen**: elke soort kan later beginnen, door de beheerder en de verkeersleiding. Begin en einde gaan vanzelf; de pushmelding gaat weg als het begint.
- **Snel verlengen**: + 30 min of + 1 uur met één tik. De automatische tekst krijgt de nieuwe tijd, in een eigen tekst verandert alleen de eindtijd. Zonder pushmelding.
- **Opnieuw gebruiken**: eerdere meldingen staan bij stap 1 klaar als begin van een nieuwe.
- **Push aan of uit** bij elke melding. Standaard aan bij een nieuwe, uit bij een wijziging. Borden en Discord veranderen altijd mee.
- **Logboek**: wie wat wanneer heeft gedaan, ook wat vanzelf ging.

## Storingsbeheer verhuisd naar HS-Diensten (indeling vervangen in januari 2027, zie hierboven)

Het storingsvenster staat niet meer op de startpagina maar in **HS-Diensten** (tegel *HS Storingen*), in een eigen bestand `hs-storing.js`. Je bent daar al ingelogd, dus het opent meteen. Oude links (`index.html#beheer`) sturen je door naar `hs_diensten.html?na=beheer`; zonder inlog kom je eerst op het inlogscherm.

Nieuw ontwerp: groot venster met links de stappen (1 soort als vijf schuine HS-tegels, 2 waar, 3 gevolg en reden, 4 treinseries, 5 tot wanneer) en rechts wat reizigers zien: een bordje in de kleur van de soort met het NL- en FR-bericht (bewerkbaar) en hoeveel ritten de komende 3 uur anders lopen. Bovenin staat wat nu live is, met een eigen NL/FR-knop.

- Stations kies je door te typen (naam of code, bijv. `RUT`), met suggesties; ⇄ draait een stuk om.
- Eindtijd met snelknoppen *over 30 min / 1 / 2 / 4 uur* en *Onbekend*, met uitleg wanneer alles weer normaal is.
- Vertraging met snelknoppen 5, 10, 15 en 30 min.
- *Meteen normaal* en *Nachtonderbreking* vragen om een tweede tik, omdat ze meteen live gaan.
- De telling klopt per rit: `disPreview` geeft nu ook `per` (rijden niet, ingekort, omgeleid, vertraagd), zodat de groepen samen het aantal ritten zijn.
- Informatie zonder bericht wordt niet opgeslagen; bij wisselen van soort maakt de tekst zichzelf opnieuw.
- **Meerdere stations**: bij *Op station(s)* voeg je met *＋ Nog een station* meer stations toe. De status krijgt `ats` (lijst) en `at` (het eerste station, voor oudere pagina's). De rekenmotor maakt per station een eigen storing met hetzelfde soort, gevolg en eindtijd; lijnkaart, reisinformatie, Insta-generator en Discord tonen alle stations.

### Stationssluiting (tijdelijk)

Zesde soort in Storingsbeheer (🔒, oranje `#ff8a3d`): het **hele station** gaat dicht.
- Kies een of meer stations, **Meteen** (met eindtijd of onbekend) of **Vooruit plannen** (begin en heropening verplicht), een reden en de **pendelbus**.
- Pendelbus: per gesloten station wordt het dichtstbijzijnde open station waar HS-treinen stoppen voorgesteld (`HS.net.pbFor`), te wijzigen in de lijst, of helemaal uit te zetten (`nopb`).
- Status in de Worker: `type: "stationssluiting"`, `ats`/`at`, altijd `mode: "ds"`, optioneel `from` (gepland), `until`, `pb: {gesloten: pendelstation}`, `nopb`. Geen trajecten, lijnen of vertraging. *Opgelost* of het einde = meteen weer open (geen afbouw, `hsRecover`).
- Rekenmotor: treinen rijden op de gewone tijden door zonder te stoppen (`om.sl`); begint of eindigt een rit in het gesloten station, dan een halte eerder/later. **De pendelbus rijdt net zo vaak als de treinen**: per trein die er zou stoppen één bus (`pbus`). Komt de trein eerst langs het pendelstation, dan vertrekt de bus 3 min na aankomst naar het gesloten station; komt hij daarna, dan is de bus 4 min voor vertrek bij de trein.
- `HS.net.closed(id, t)` geeft de sluiting van een station op tijd t. Borden: oranje melding *Station gesloten tot …* met de pendelbus en daaronder de pendelbussen; dotmatrixbord in de band; informatiescherm als eerste bericht; andere stations: balk en "Stopt niet in …". Reisplanner: melding bij een gesloten vertrek- of aankomststation. Lijnkaart: station grijs met 🔒.
- Tests: `tests/run.js` (motor), `tests/sluiting.mjs` (Worker), `tests/sluiting-ui.js` (venster, borden, planner).

## Collega's koppelen op een dienst

Collega's die samen rijden (bijv. machinist en conducteur) worden per dag aan elkaar gekoppeld. Drie manieren, één koppeling (HsKern `rskop`: per dag groepen van personeelsnummers, met bron *planning*, *code* of *ploeg*; een collega zit per dag in één groep):
- **Planning (A)**: bij elke dienst *Gekoppeld met* met het aantal gezamenlijke ritten; voorstel als twee diensten dezelfde trein (nummer en tijd) rijden; *＋ Collega koppelen*; ✕ ontkoppelt. Beheerder altijd, verkeersleiding alleen vandaag (`kop`/`ontkop`).
- **Code (B)**: in HS In dienst *Code tonen* (4 cijfers, 5 minuten, één keer, alleen vandaag; `kcode`) en *Code invoeren* (`kjoin`, max 10 pogingen per 10 min). Jezelf ontkoppelen kan ook. Alleen wie een dienstfunctie heeft.
- **Ploegen (C)**: in de Planning → *Ploegen* (alleen beheerder; HsKern `hsploeg`). *Ploeg inplannen*: kies een voorbeelddienst van de dag en de dagen; iedereen krijgt dezelfde ritten (verschoven naar die dag) en wordt gekoppeld. Wie al een dienst of vrij heeft, wordt overgeslagen.
- **Aanhaken** (in *Ploeg inplannen*, Worker-op `plghaak`, alleen beheerder): heeft een lid van de ploeg die dag al dienst (of is hij volgens HS In dienst al **in dienst**), dan kies je bij welke van zijn ritten de anderen instappen (vandaag alleen ritten die nog niet weg zijn). Wie aanhaakt krijgt vanaf die rit dezelfde ritten en hetzelfde einde, meldt zich 15 minuten ervoor aan op het opstapstation (vandaag nooit eerder dan nu), krijgt `haak: {pid, van, nr}` in zijn dienst en wordt met de collega gekoppeld (meldingen "Samen op dienst"). Wie al een dienst of vrij heeft, wordt overgeslagen. Tests: `tests/kop.mjs`, `tests/kop-ui.js`.
- **Zelf aanhaken (aanvraag)**: wie vandaag nog geen dienst heeft, ziet in HS In dienst het blok *Aanhaken bij een collega* met *Code invoeren*. Na de code van een collega met dienst (koppelen, `kjoin`) kies je bij welke van zijn ritten je instapt (alleen ritten die nog niet weg zijn) en stuur je een **aanvraag** (Worker-op `haak`; `haakweg` = intrekken). Die komt in HsKern `rshaak` (key `vandaag|pid`, niet naar KV) en met een Discord-bericht in de Planning bij *Wacht op jou* (`list` geeft `haak`), plus het telbolletje van de tegel. De bijsturing (beheerder of verkeersleiding) kiest **Goedkeuren** of **Afwijzen** (`haakok`). Goedkeuren maakt de dienst zoals bij aanhaken in de ploeg (`haakDienst()`: zelfde ritten vanaf die rit, zelfde einde, aanmelden 15 min ervoor) en koppelt; afwijzen geeft een pushmelding (`haaknee`). Heb je al een dienst, dan kan het niet (dan vraag je bijsturing). Tests: `tests/kop.mjs`, `tests/kop-ui.js`.
- Tonen: Mijn planning (*Samen met*, en bij elke rit 👥 wie er ook in zit) en HS In dienst (wie, functie, gezamenlijke ritten, in of uit dienst). Melding (Web Push) aan de anderen bij koppelen, bijsturen of schrappen van de dienst van een gekoppelde collega.
- Tests: `tests/kop.mjs` (Worker), `tests/kop-ui.js` (planning, HS In dienst, Mijn planning, ploegen).

## Tekstbord (HS Reisinformatie, `m=tb`)

Apart bord met grote blokletters voor berichten, zoals de berichtenborden op Belgische stations, in HS-stijl: amber op zwart met een smalle HS-kop (logo, driekleur, stationsnaam, klok).
- `hs-tekstbord.js` (`HSTekst.mount/set`): eigen 5×7-blokletter, hoofdletters zonder accenten; ongeveer 20 tekens per regel (14 op een smalle telefoon), zoveel regels als passen. Lange berichten gaan over pagina’s, die om de 8 seconden wisselen, zonder animatie.
- Inhoud: dezelfde berichten als het informatiebord (storingen, stationssluiting met pendelbus, werkzaamheden, bijzondere dagen), alleen wat nu geldt. Geen berichten: "Goede reis" / "Bon voyage" / "Gute Reise".
- Eén taal per bord (taal van het gewest of `l=`). Alleen voor HS-stations; keuze *Tekstbord* in het menu. Test: `tests/tekstbord.js`.

## HS Nieuws (`hs_nieuws.html`)

Nieuwspagina van de HS, in de donkere HS-stijl (keuze A uit de mockup).
- Berichten: persbericht, net, nieuw of info, met datum en eventueel ★ uitgelicht (bovenaan). Per taal een kop en tekst; de lezer ziet zijn eigen taal, anders een taal die er wel is, met een melding.
- Werkzaamheden en reisinformatie uit HS Net komen er vanzelf bij (van 14 dagen terug tot 21 dagen vooruit), met "uit HS Net" erbij.
- Filters per soort, een eigen link per bericht (`hs_nieuws.html#id`) en Delen. Ook in de app onder Meer.
- Schrijven: tegel **Nieuwsberichten** in HS-Diensten (`hs-nieuws.js`, alleen beheerder). Nieuw bericht blijft als concept op het apparaat tot je publiceert. Bij elk bericht een plaatje voor Instagram (1:1 of verhaal 9:16) in de gekozen taal.
- Worker `?hsnieuws`: GET iedereen, POST alleen beheerder (`save`/`del`), HsKern `hsnieuws`, hoogstens 30 berichten.
- Tests: `tests/nieuws.js`, `tests/nieuws.mjs`.

## Grensborden (HS-Diensten, alleen beheerder)

Ruitvormige grensborden zoals vroeger langs het spoor, maar dan schoon: klassiek emaille, zwart op crème, met vier boutjes en een binnenrand.
- Boven: het spoorwegbedrijf dat ophoudt, doorgestreept. Onder: het bedrijf dat begint. ⇅ draait het om (de andere kant van de grens).
- Merken: HS-logo, HS-letters (HS, CFH of HE: dat is hetzelfde bedrijf, je kiest de taal), **SHB** (Südhoggynesische Bundesbahnen, in een ovaal), **CFN** (Chemins de fer nationaux du Nord-Hoggynesiën, in een cirkel), HSInfra of eigen tekst. Bedoeld voor de oude grensovergangen van vóór de hereniging.
- Allebei, alleen boven of alleen onder; met of zonder paal. PNG (transparant, 3× groot), SVG (letter erin) of kopiëren.
- `hs-grensbord.js` (`HSGrens.open`). Test: `tests/grensbord.js`.

## Halbord (HS Reisinformatie, `m=hb`)

Groot vertrekbord zoals in de hal van Belgische stations (ontwerp C).
- Twee panelen met elk 8 treinen, samen één lijst. Elk teken staat in een eigen vakje; de via staat kleiner onder de bestemming, de vertraging (`+0H05`) onder de tijd en het spoor in een groot groen vak. Boven: stationsnaam en klok.
- Trein: soort (IC, L, SPR, ST …), hogesnelheid als `HST` (FR/DE `TGV`). Rit valt uit: rood met een X en "Rijdt niet". Gewijzigd spoor in het rood. Tijd altijd `18:13`, ook in het Frans.
- Op de laatste plek rechts (alleen HS-stations): het bericht van het informatiebord, storing in het rood; lange berichten wisselen om de 8 s van pagina.
- HS- en NS-stations (NS: echte NS-vertrektijden, geen HS-berichten), niet voor eigen stations. Ook in het tv-kiesscherm.
- Uitvoering: *Led* (standaard) of *Klapbord* (`hk=s`, Solari): zwarte klapvakjes met naad, witte letters, tijd geel, spoor op groen. Na de eerste stand met treinen klappen alleen de vakjes die veranderen één keer om (niet bij `prefers-reduced-motion`). Keuze in het menu en op het tv-kiesscherm.
- `hs-halbord.js` (`HSHal.mount/set`). Test: `tests/halbord.js`.

## Kaartjesautomaat (`hs_automaat.html`)

Eén pagina, twee vormen: op de **pc** een schermautomaat (groot aanraakscherm, toetsenbord op het scherm), op de **telefoon** een tik-automaat. Stappen: bestemming → kaartsoort → betalen → kaartje.
- **Bestemming**: vertrek = station van de automaat (`?st=<id>`, anders het laatst gekozen station, te wijzigen). Veel gekozen = stations met de meeste lijnen, met reistijd en trein uit HS Net. Zoeken op NL- of FR-naam.
- **Kaartsoort**: enkele reis of retour, 1e of 2e klas, reisdag (vandaag, morgen, tot 60 dagen), 1 tot 4 reizigers (volwassene, jongere, kind, 65+; categorie alleen als label, de prijs volgt HS Net zoals bij HS Ticketing en tegoed). Gesloten station (stationssluiting): melding met de pendelbus.
- **Betalen**: *HS-tegoed* (de rekening uit Mijn HS op dit apparaat, ondertekende aankoop via `?rk` `buy`, nu ook met categorie) of *Simulatie* (`?hsauto`: geen geld, wel echte HS-kaartjes; maximaal 12 aankopen per adres per dag; logboek in HsKern `autolog`). Nooit bankgegevens.
- **Kaartje**: retour = twee kaartjes, één per reiziger per richting. Telefoon: meteen in Mijn HS (`hs_mijn_tk`, met de sleutel voor de wisselende code). Pc: per kaartje een QR met een eenmalige link (`hs_abonnement.html#c=…`). Bonnetje printen.
- Taal: eigen keuze NL/FR/DE op het scherm (één taal tegelijk), standaard de taal van het gewest van het vertrekstation.
- Links: reisplanner (bij elk reisadvies, `?van=&naar=&d=`) en Mijn HS (tegoed). Tests: `tests/automaat.js` (pagina), `tests/automaat.mjs` (Worker).

## Treinstickers (HS-Diensten, alleen beheerder)

Tegel **Treinstickers** (`hs-sticker.js`, venster `#skd`, link `#treinstickers`). Soorten: **Kaartje oké?** (4 stickers: kaartje oké / koop vooraf / code die danst / fiets mee) en **Samen reizen** (6: eerst eruit / rugzak af / je tas zit niet / oortjes in / deur vrij / een groet), allebei in NMBS-stijl zoals de afvalsticker: gekleurd vlak met witte binnenrand, eigen tekening met schaduw die van de rand afloopt, schuin reekslabel, slogan met rijm, korte uitleg en rechts de donkere balk met de naam en onderaan het transparante HS-logo precies in het midden; één taal per sticker (NL of FR, reizigers in het Frans met *vous*), 14 × 7 of 10 × 5 cm; **huisregels** (strook van 10 cm breed voor naast de deur, stijl C: witte plaat met donkere kop "Welkom aan boord", driekleur, acht regels met eigen schuine pictogrammen (kaartje, fluitsignaal, bagage, afval, plek afstaan, stilte, fiets, rookvrij) en onderaan camera’s/privacy; Nederlands groot met Frans eronder, reizigers in het Frans met *vous*), **klantenservice** (plaat op A4-breedte, 29,7 cm: klantenservice in NL/FR/DE/EN en *Rechten en plichten* in vier vakken; telefoon, website NL/FR en de toezichthouder per taal komen uit de bedrijfsgegevens: standaard het **Ministerie van Transport der HSR**), **afval** (liggend 14 × 7 of 10 × 5 cm, één taal NL/FR/DE/EN: turquoise vlak met witte binnenrand, een eigen getekend rood blikje met de HS-blokjes dat van de sticker afloopt, een worp-boogje, slogan "Mik raak: afval hoort in de bak." (FR met *vous*: "Visez juste : vos déchets à la poubelle.") en rechts een donkere merkbalk met driekleur, de naam in hoofdletters en onderaan het transparante HS-logo precies in het midden, net als de reeksen; opbouw naar een NMBS-sticker, maar met eigen tekening en tekst) en **camerabewaking** in HS-stijl (donkere kop met logo en driekleur, wit vlak) met het camerapictogram zoals op de stickers in de trein (rode lijn met zwarte rand, grijze vulling).
- Meertalig op één sticker: NL, FR, DE en/of EN aan of uit. Formaat 10 × 14 of 7 × 10 cm. PNG op 300 dpi, SVG (met de letter Outfit erin, `fonts/bord/outfit-500.woff2` en `-700`), of kopiëren.
- **Bedrijfsgegevens** (bedrijf, straat, postcode, plaats, e-mail, website, datum camerawet) staan op één plek in de Worker: `?hsorg` (GET voor iedereen, POST alleen beheerder, HsKern `hsorg`). *Opslaan voor alles* = geldt voor elke sticker en alles wat later de gegevens gebruikt. Standaard: HS N.V., Republieksplein 10, Adlersteen, Hoggynesië.
- **Bedrijfsnaam per taal**: NL en EN `nm` (standaard HS N.V.), FR `nmf` (CFH S.A.), DE `nmd` (HE AG); staat op de camerasticker (eerste taal) en in de klantenservice-teksten, met een vaste spatie zodat de naam niet breekt. Engels heeft geen eigen merknaam: Engelse stickers en teksten zeggen **HS – CFH** (balk, kop, My HS – CFH, the HS – CFH house rules).
- Tests: `tests/sticker.js` (venster), `tests/hsorg.mjs` (Worker).

## HS-abonnementen

Persoonlijke abonnementen met een **Aztec-code die elke 30 seconden wisselt** (een screenshot werkt dus niet).

- **Soorten** (`hs-abo.js`): *Personeel* (vrij reizen op het hele net + korting in de winkels op HS-stations), *HS 100%* (altijd vrij, ook HSL en TGV), *HS 100% Dal Vrij*, *HS 100% Weekend Vrij*, *HS 40% Dal Voordeel*, *HS 40% Weekend Voordeel*. Klasse 1 of 2 per abonnement. Daluren: ma–vr vóór 06:30, 09:00–16:00 en vanaf 18:30, het hele weekend, Nederlandse feestdagen (zonder Koningsdag: Nieuwjaar, Goede Vrijdag, Pasen, Bevrijdingsdag, Hemelvaart, Pinksteren, Kerst) en alle bijzondere dagen uit HS Net. Weekend: vrijdag 18:00 tot maandag 04:00. De Worker gebruikt dezelfde regels (hs-abo.js wordt meegebundeld).
- **Uitgeven en aanpassen alleen in HS-Diensten** (tegel *HS Abonnementen*, `hs-abonnementen.js`): naam op de pas, soorten, klasse, periode; koppellink maken, intrekken, verwijderen.
- **Privacy**: per houder alleen een naam of bijnaam. Geen geboortedatum, foto of e-mail. Alles staat in de Worker (KV), niet in de repo.
- **Koppelen**: de houder opent de koppellink (`hs_abonnement.html#k=…`, eenmalig, 7 dagen) op de telefoon. Daar komt een toestelsleutel; een nieuwe koppellink ontkoppelt de oude telefoon.
- **Code**: `HSAB1.<nummer>.<stap>.<handtekening>` (HMAC met de toestelsleutel, stap = 30 s).
- **Controleren** in HS Ticketing → Controleren: de scanner herkent de code en vraagt de Worker (online). Codes ouder dan ongeveer een minuut worden afgekeurd.
- Worker: `?hsab` (beheer, met Diensten-toegang), `?hsabk` (koppelen), `?hsabs` (pas verversen), `?hsabc` (controle). Test: `tests/abo.mjs`.

### Mijn HS (klantenomgeving)

`hs_abonnement.html` is nu **Mijn HS**: zonder account, alles op het eigen toestel, met drie tabbladen.

- **Abonnement**: alle gekoppelde abonnementen (meerdere kan), met de wisselende Aztec-code.
- **Kaartjes**: kaartjes die HS voor je maakt. In HS Ticketing staat bij een kaartje de knop *Naar Mijn HS*: die geeft een link (`hs_abonnement.html#t=…`) met de code en een samenvatting. QR (`hs-qr.js`) en Aztec (UIC 918.9 / 918.3) worden getoond; de controle blijft de handtekening in de code.
- **NS-vertrekbord (startpagina, Vertrek), ontwerp A "klassiek bord" (2026-12)**: één donkerblauwe tabel in HS-kleuren met kop *Vertrek · station*, HS-blokjes en klok; kolommen Vertrek, vertraging, Lijn (NS-lijnnummer `product.lineNumber` in een geel vakje; zonder lijnnummer een rustig grijsblauw vakje met kleine soort + treinnummer; alle vakjes even breed), Naar / via (melding of "via …"), Spoor (wit vakje, geel bij spoorwijziging) en Trein (soort + materieel). Op de telefoon vallen Trein en de losse vertragingskolom weg (vertraging onder de tijd). Geen animatie. Ook het blok *Vertrek · Assen* op Start en het ritvenster tonen het lijnnummer.
- **Eerste en laatste trein**: HS Net → instellingen → *Eerste en laatste trein* (`cfg.ft`, standaard werkdagen en weekend 05:30–01:30). Nieuwe lijnen krijgen deze tijden; *Toepassen op alle lijnen* (twee keer tikken) zet ze op alle lijnen (werkdagen, en weekend waar de lijn een weekendregeling heeft). Nachttreinen (NT) blijven ongemoeid. Een laatste trein vóór de eerste rijdt na middernacht.
- **Push-pull-materieel**: in HS-net kun je bij een lijn onder *Push-pull (loc + rijtuigen)* een loc kiezen (Vectron 200 km/u, TRAXX 186 160 km/u, HLE 18 200 km/u), en dan zelf de rijtuigen (ICRm, DD-AR/DDZ, M6, M7, Viaggio Comfort) en het aantal (2–14, incl. stuurstand). De trein rijdt altijd de snelheid van de loc; spanning en beveiliging zijn die van de loc (allemaal omgebouwd naar 25 kV AC + 3 kV DC, HCTS + HTC). Lijnvelden `mt` (loc), `rtt` (rijtuigsoort), `rtn` (aantal); `HS.net.RTG` en `tyOf()` maken er één samenstelling van.
- **HS Diensten, nieuw ontwerp (2026-12, ontwerp B donker)**: na het ontgrendelen een zijbalk (Overzicht, Meldingen en UvB’s met teller, Storingen, Abonnementen, Ticketing, groepen Onderweg / Net en dienstregeling / Stations / Communicatie, HS Bijstand, Instellingen, vergrendelen); een zoekbalk (`/`) die tools, meldingen, UvB’s en abonnementen doorzoekt; snelknoppen; *Wacht op jou* met open meldingen (agressie eerst) en UvB-reacties uit de Worker (`?hsmld`/`?hsuvb` op `list`, ververst elke minuut en na het sluiten van een venster); *Vandaag* met HS-status, in dienst (uit HS In dienst) en de aantallen; tegels per groep met lijn-iconen. Passkeys en OV-haltegegevens staan onder Instellingen. Op de telefoon een balk onderaan (Overzicht, Meldingen, UvB’s, Zoeken, Meer). De vensters Abonnementen, UvB’s, Meldingen en Storingen zijn ongewijzigd.
- **Maximaal tarief**: HS Net → instellingen → Tarief heeft *Maximaal tarief €* (`cfg.max`, standaard 33,20, 0 = geen maximum). De ritprijs in 2e klas is nooit hoger dan dit bedrag; 1e klas = maximum × de 1e-klasfactor, abonnementskorting gaat er daarna af. Geldt in HS Ticketing en bij de ritprijs van een UvB.
- **Kaartje rechtstreeks naar een abonnementhouder**: bovenaan het formulier staat *Voor abonnementhouder (optioneel)*: kies iemand, de naam wordt ingevuld en het kaartje gaat na het maken meteen naar zijn Mijn HS. Daarnaast staat onder een gemaakt kaartje de keuzelijst *Naar Mijn HS van…* met alle (niet ingetrokken) abonnementhouders. Kies iemand en de Worker bewaart het kaartje bij dat abonnement (`op:"tk"`, KV `hsabtk:<nr>`, max. 20, 90 dagen). Bij de volgende verversing van Mijn HS (`?hsabs` geeft `tk` mee) komt het er vanzelf in, elk kaartje maar één keer (`hs_mijn_tkin`). Nog niet gekoppeld? Dan wacht het kaartje tot de reiziger koppelt.
- **Pushmeldingen voor abonnementhouders**: in Mijn HS staat onder de pas *Meldingen aanzetten*. De telefoon meldt zich per abonnement aan (`?hsabp`, met hetzelfde toestelbewijs als `?hsabs`, max. 3 telefoons) en krijgt dan een melding bij intrekken, weer geldig maken, aanpassen en een kaartje dat klaarstaat (met traject; een tik opent Kaartjes via `#tab=tk`). Dezelfde pushsleutel als de storingsmeldingen (`vapid-v1` in KV, de Worker maakt hem zelf aan: niets in Cloudflare instellen). Nieuwe koppellink = oude telefoon krijgt geen meldingen meer; verlopen aanmeldingen (404/410) worden opgeruimd. iPhone: alleen als Mijn HS op het beginscherm staat. Test: `tests/abpush.mjs`.
- **Reisinfo**: de HS-status (storing, werkzaamheden …) en vertrektijden van maximaal 4 eigen stations uit het HS-net.
- Op de startpagina staat de tegel *Mijn HS*.

## HS-app op de telefoon (stap A)

Op een scherm tot 760 px breed wordt de startpagina een app (`start/10-app.js`, stijl onderaan `start/start.css`); op de computer verandert niets.

- Kop met het HS-logo, de status (tik = storingen) en NL/FR, en de schakelaar **Reizen / Personeel** (marineblauw / bordeaux).
- **Reizen**: Start, Plannen, Vertrek, Mijn HS, Meer (Storingen, Grens, Lijnkaart, Live, Materieel, Kaartjes, Instellingen, taal). Start toont zoeken, je abonnement, de volgende HS-trein, de status, vertrektijden en trajecten.
- **Personeel**: eerst inloggen met de Diensten-code (of passkey via HS-Diensten, `?na=app`). Dan Dienst (uit HS In dienst: werktijd, overstappen, pauze; **overstap invoeren** en pauze kan hier), de live storing en snelknoppen; onderaan Dienst, Storing, Scan, HS Net, Meer.
- De gekozen kant wordt onthouden (`hs_app_kant`).

## Stationsbord (HS-Diensten, alleen beheerder)

- Tegel **Stationsbord** (`hs-bord.js`, venster `#bdd`, ook via `hs_diensten.html#stationsbord`): een naambord zoals op het perron, als **PNG** (1920 breed) of **SVG**, of kopiëren.
- Station uit HS-net (lijst) of zelf getypt; naam in **NL**, **FR** of **NL + FR** (twee regels, alleen als de namen verschillen).
- Stijlen: **A** klassiek blauw met witte rand, **B** HS-stijl (logo en rood-blauw-grijze streep), **C** wit, **D** perrongeel. Formaat lang (9:1) of kort (4:1).
- **Letter naar keuze**: Outfit, Source Sans 3, Open Sans of Istok Web, allemaal met een open licentie (SIL OFL) in `fonts/bord/` met hun licentiebestand. De SVG bevat de letter zelf (base64), zodat hij overal hetzelfde blijft. Commerciële letters (zoals Frutiger of NS Sans) staan er bewust niet in.
- Lange namen: eerst kleiner (tot 70%), daarna smaller geschaald; nooit afgekapt. Keuzes op dit apparaat (`hs_bord`). Test: `tests/diensten-popups.js`.

## Dienst delen (Mijn planning)

- In **Mijn planning** staat bij een dag met dienst de knop **Dienst delen op sociale media** (`hs-dienstdeel.js`, getekend in een canvas binnen het venster).
- Drie stijlen: **A Dienstverloop** (tijdlijn van aanmelden tot uit dienst), **B Kaartje** (de HS-ritten op de echte HS-netkaart, het stuk lijn tussen begin en eind van elke rit), **C Dienstkaartje** (aanmelden → uit dienst, treinen, tellers). Formaten story 1080×1920, post 1080×1350, vierkant 1080×1080; taal van het plaatje NL, FR of DE.
- **HS en NS gescheiden**: NS-ritten (`k: "ns"`) staan geel met het NS-logo en het NS-lijnnummer, nooit op de HS-kaart (in B als lijst eronder), en tellen niet mee voor kilometers (die komen alleen uit HS-net, `HS.net.km`). Een dag met alleen NS krijgt een gele variant "Mijn NS-ritten".
- **Privacy**: nooit een naam; personeelsnummer standaard uit; "Pas na de dienst delen" is een keuze (standaard uit, dus delen wanneer je wilt); exacte tijden, treinnummers en het NS-logo zijn uit te zetten (zonder NS-logo blijft het gele NS-label). Keuzes op dit apparaat (`hs_ddeel`).
- Delen via het deelmenu van het toestel (Web Share met bestand) of downloaden als PNG. Test: `tests/dienstdeel.js`.

## Collega's (Mijn planning)

- Tweede tab **Collega's** in Mijn planning (`hs-mijnplanning.js`), via `?hsrooster` op `team`. Alleen voor wie een dienstfunctie heeft (machinist, conducteur, stationsmedewerker, verkeersleiding; recht `dienst`); kantoor/overig krijgt 403 "rol".
- Per dag (vandaag + 6) wie werkt (op begintijd) en wie geen dienst heeft; zoeken op naam of station, filter op functie; aantikken = de hele dienst, alleen lezen.
- De Worker stuurt alleen: ingekorte naam (voornaam + initiaal), functie, begin/eind en de ritten/pauzes/reserve van de geldende dienst. Niet: akkoord, logboek, aanvragen, open bijsturing, opmerkingen. Vrij en verlof = gewoon "geen dienst", zonder reden. Altijd zichtbaar (geen afschermen). Jezelf staat er niet in.
- Tests: `tests/rooster.mjs` (Worker), `tests/dienstdeel.js` (scherm).

## Overstappen volgens planning (HS In dienst)

- In dienst met een dienst uit de planning: op de vertrektijd van elke volgende rit komt de overstap vanzelf in het logboek (geplande tijd, trein, opstap- en uitstapstation, label "volgens planning"), met een melding en **Ongedaan**. Ook als de app dicht was: bij openen wordt bijgewerkt. Meerijden en NS-ritten tellen mee. Code: `autoTick()` in `hs-rooster.js` (elke 20 s, bij terugkomen in de app en bij elke nieuwe planning).
- Een pauze uit de planning start en stopt vanzelf (`S.p`/`S.pak`); een voorbije pauze komt er in één keer bij.
- Nooit dubbel: je begintrein (vertrok rond het in dienst melden) telt niet als overstap; een overstap die je zelf binnen 10 minuten van de vertrektijd logde telt als gedaan; Ongedaan gemaakt komt niet terug (`S.apx`). Zonder begintrein wordt de eerste rit je trein (geen overstap).
- Bijsturing telt pas na je akkoord (tot dan geldt de oude dienst).
- Schakelaar **Overstappen volgens planning** onder "Volgende rit volgens je dienst" (standaard aan, per dienst; `S.aoff`). Niet in de Wear OS-app. Test: `tests/overstap-auto.js`.

## Rooktest-melding (HS Systeem op Discord)

- De laatste stap van de rooktest (`.github/workflows/start.yml`) stuurt altijd de uitslag naar de Worker (`?cimeld`, POST): geslaagd of mislukt, commit, duur en welke stappen mislukten.
- Beveiligd met het geheim `CI_MELD_CODE`: dezelfde waarde als Cloudflare-secret van `hs-trein` én als GitHub Actions-secret. Zonder het geheim slaat de stap zichzelf over.
- HS Systeem stuurt de eigenaar (`DISCORD_OWNER_ID`) een persoonlijk bericht (groen ✅ of rood ❌, met link naar de run); lukt dat niet, dan in het systeemkanaal. Test: `tests/cimeld.mjs`.

## HS Reisinformatie op tv (Chromecast met Google TV)

- **App**: GitHub bouwt de tv-app (`tv/`) bij elke wijziging; de nieuwste staat in branch `tv-apk` (`HS-Reisinformatie-TV.apk`). Installeren: zet op de tv bij de ontwikkelaarsopties *USB-foutopsporing* (en *Netwerkfoutopsporing*) aan, dan `adb connect IP-VAN-DE-TV:5555` en `adb install -r HS-Reisinformatie-TV.apk`.
- **Menu** (`hs_tv.html`, beginscherm): *Jouw kanalen* (tot 9 bewaarde borden, ＋ Kanaal bewaart het laatste bord, ✎ om weg te halen), *Rondrit* (om de 1, 2, 5 of 10 min naar het volgende kanaal), *Meer*: Borden (het kiesscherm), Reizigersinfo (tabs Nu, Komende dagen, NS; ▲▼ kiezen, OK lezen), HS Nieuws (één groot bericht, wisselt om de 20 s, ◀ ▶) en Indeling, plus *Verder kijken* en een statusbalk.
- **Winkelscherm** (`m=wk`, bijvoorbeeld voor een stationswinkel): eigen tegel in het menu, los van de reizigersborden, met een eigen station (`hs_tv.wk`) en de Indeling. Een rustige vertreklijst met treinnummers en gele sporen, met de zijbalk en de band. Alleen hier staan zijbalk en band; de gewone reizigersborden blijven zoals ze zijn.
- **Indeling** (“Wat wil je zien?”, voor het Winkelscherm): zijbalk links of rechts met klok, HS Nieuws, storingen en de volgende treinen vanaf een tweede HS-station; band onderaan (LET OP) met storingen/werkzaamheden, nieuws of allebei, teksten wisselen om de 8 s zonder te schuiven, leeg = verbergen of “HS rijdt normaal”; nachtstand (na de laatste trein een zachte klok met de eerste trein). Geen weer: Hoggynesië is verzonnen.
- **Afstandsbediening**: OK = kiezen (op een bord: menu), Terug = menu, ◀ ▶ = ander bord of tab, CH+ / CH− = volgend/vorig kanaal, 1 … 9 = dat kanaal.
- **Kiesscherm** (Borden, `hs_tv.html?v=borden`): HS of NS (echte NS-borden, alleen Nederlandse stations), eerst de beginletter, dan de stations met die letter; soort bord (vertrek, perron met spoor, informatie, dotmatrix), taal (gewest, NL, FR, DE) en *Automatisch starten*. Bediening met de pijltjes en OK van de afstandsbediening.
- **Tegen inbranden**: op de borden loopt het hele beeld om de 2 minuten een vaste ronde van 9 standen af (tot 10 pixels opzij), in het menu komt na 10 minuten zonder toets een donkere schermbeveiliging met een verschuivende klok, en de nachtstand dimt na de laatste trein.
- **Op het bord**: OK of terug = menu, ◀ ▶ = ander soort bord. Zijbalk en band (alleen op het Winkelscherm) en de nachtstand komen uit `hs-tvbord.js` (gedeeld: `hs-tvapp.js`); het bord krijgt het overgebleven vak via `window.HSFitBox`. Geen knoppen of muis; het scherm blijft aan; het beeld schuift af en toe een paar pixels (tegen inbranden); 's nachts en na een weggevallen verbinding herlaadt het bord.
- **Automatisch starten** met de tv: zet het aan in het kiesscherm en geef één keer toestemming: `adb shell appops set nl.hs.tv SYSTEM_ALERT_WINDOW allow`.
- Het bord is gewoon de pagina van de site: verbeteringen aan de borden staan meteen ook op de tv, zonder nieuwe app.

## OV-verbod (HS-Diensten, alleen beheerder)
- Tegel **OV-verbod** (`hs-ovban.js`): iemand **op naam** blokkeren, met een facultatief nummer (eigen nummer, of ↻ HS geeft het volgende `OVB-`nummer), reden, toelichting voor de reiziger en einddatum.
- Zolang het verbod loopt: kopen op die naam lukt niet (automaat, ook simulatie, HS-tegoed in Mijn HS, abonnement maken), en kaartjes en abonnementen op die naam zijn ongeldig, ook al gekochte (Mijn HS toont een stempel ONGELDIG, HS Ticketing zegt "Ongeldig · OV-verbod"). De Worker controleert zelf (`?hsovb`, HsKern `ovban`).
- Grondslag: het verbod volgt uit de **HS-reglementering**. Dat staat op het rode scherm, bij de claim en in HS Ticketing; de huisregels-sticker (Treinstickers) heeft een regel "Wie de regels overtreedt, kan een OV-verbod krijgen" (NL + FR), en er is een losse sticker OV-verbod (Treinstickers → OV-verbod, NL/FR/DE/EN, 10 × 14 of 7 × 10 cm).
- De naam telt zonder hoofdletters, accenten en dubbele spaties. Een andere schrijfwijze ("J. de Vries") is een andere naam.
- De reiziger kan vanuit het rode blok een **claim** indienen (één tegelijk). In het tabblad Claims: toekennen (verbod eraf, kaartjes weer geldig), afwijzen met antwoord of verkorten. Alles staat in het logboek.

## HS Materieel: Nimbus TGV in 3D (versie 2, 31-12-2026)
- Het hele stel in 3D op de pagina van de Nimbus TGV: 8 rijtuigen, 202 m, in code gebouwd naar `images/nimbus-tgv.jpg`. Drie ES-modules: `hs-nimbus-vorm.js` (profiel van de neus, beschildering, draaistel, koppeling, hulpjes), `hs-nimbus3d.js` (`buildNimbus()`, standen, viewer) en `hs-nimbus-binnen.js` (interieur en cabine). Altijd met **hetzelfde `?v=`-nummer** laden, anders laadt de vormmodule dubbel.
- **Kopwagens (keuze B):** personeelsdeur in de zijkant (`setPers()`), een dichte wand, daarachter reizigers. Geen doorgang naar de cabine.
- **Stoelen:** precies `n` uit `COMP`: 36, 60, 24 (1e klas) en 84, 84, 84, 84, 52 (2e klas), samen 508 (120 + 388).
- **Tweetalig:** vaste opschriften staan er in NL en FR (Stiltecoupé/Voiture silence, Personeel/Personnel, de knoppen op de lessenaar). Elk scherm toont één taal: om en om een Nederlandse en een Franse OBIS, en in de bistro om en om een Nederlands en een Frans menu.
- **Bistro (ontwerp B):** `bistro()` in `hs-nimbus-binnen.js`: toog met vitrine en ruimte voor personeel, raambar met 12 krukken, zitbank met twee tafels. De plekken staan in `BISTRO`; HS Godot gebruikt ze om te lopen en te zitten. De krukken en de bank tellen niet mee in de 508 stoelen.
- **Schermen:** OBIS en DMI zijn beelden van de echte pagina's (`images/nimbus-obis.png` en `images/nimbus-obis-fr.png` van `hs_obis.html`, opnieuw maken met `node scripts/nimbus-obis.mjs <hsnet.json>`; `images/nimbus-dmi.png` van `HS_DMI.html?hs3d=1`; voorbeeldrit), niet nagebouwd. Treinscherm en GSM-R zijn getekend.
- **Ramen:** de bak bewaart ramen en deuropeningen half doorzichtig; `openRamen()` zet ze open zodra het interieur gebouwd is (bij de eerste keer Binnenkijken of Cabine), anders donker glas.
- **Koppeling:** Scharfenberg Type 10 achter twee boegdeuren (de neuspunt), `KOP` en `setKop()`: de helften gaan iets uit elkaar en schuiven dan in de neus (`neusNis()`), zoals bij een echte TGV; de trekstang schuift in een vaste houder; twee gekoppelde neuzen staan 1,02 m uit elkaar.
- **Cabine:** `EYE` = ogen van de machinist, `ruit()` = voorruit, één vloeiende vorm vanaf dat punt.
- Knoppen: Draaien, Stroomafnemers, Deuren, Koppeling, Binnenkijken, Cabine, Foto, Volledig scherm. three.js r160 staat in `lib/three/`. Test `tests/nimbus3d.js` (alleen lokaal): onder meer beide zijwanden dicht, 508 stoelen en geen doorkijk naar de koppeling.

## HS-treinen in 3D (alle treinen in HS Materieel)

Naast de Nimbus staan de andere 13 treinen in 3D in [HS Materieel](hs_materieel.html): TGV Réseau, TGV Duplex, ICNG 5 en 8, ICMm, MR08, MR80, SLT, SNG, FLIRT, GTW 2/6 en 2/8 en WINK. Draaien, deuren, stroomafnemer, binnenkijken per bak (Duplex: boven en beneden), cabine; TGV's ook de Scharfenbergkoppeling achter de neusdeuren.

- Lengte, draaistellen en zitplaatsen naar de echte trein (`SPEC` in `hs-treinen3d.js`); de rijafstand van de stoelen wordt zo berekend dat het aantal plaatsen precies uitkomt. Voor de SNG is geen aantal ingevuld.
- Kleuren van stoelen, vloer en lessenaar naar foto's van de echte trein; buitenkant in HS-kleuren zonder merken. Neus, plek van deuren en indeling per bak zijn een eigen versie.
- **TGV Duplex** (31-12-2026): eigen binnenmodule `hs-duplex-binnen.js`, naar de officiële plattegrond van de echte trein. `DUPLEX` = rijen per rijtuig en dek (F, B, FTB = tafel, L = bagagerek, E = open ruimte, fWb = rolstoelplaats), samen 182 + 328 plaatsen; `DX` = vaste maten (hal, trap, deur, zaalvloer 18 cm lager dan de hal). Alles is gebouwd met de instap bij x = 0; rijtuig 2 t/m 5 staan andersom (`duplexFlip`). Eén brede schuifdeur per kant (`blad: 1`), trap van negen treden over het draaistel, wc en bagagerek op beide dekken, bar boven in rijtuig 5. In de viewer: Naar boven / Naar beneden / Instaphal (`oms.dek[1..3]`, `oms.kijk`).
- **TGV Réseau** (31-12-2026): zelfde aanpak in `hs-reseau-binnen.js` (`RESEAU`), naar de plattegrond van de vernieuwde uitvoering: 110 + 250 plaatsen. Instaphal naast het draaistel met één schuifdeur per kant, eerste en laatste rijtuig met een eigen gedeelte een trede hoger, bar in rijtuig 5 met twee rijen raampjes en 10 plaatsen 2e klas; rijtuig 7 t/m 9 staan andersom (`reseauFlip`). Hulpstukken (schotten, glasdeur, bagagerek, wc, `rijen`) komen uit `hs-duplex-binnen.js`.
- **ICNG 5 en 8 en MR80** (31-12-2026): `hs-ic-binnen.js`, plattegrond in `ICPLAN` (per bak `D` deurmiddens, `R` ramen, `V` vakken). ICNG: één brede deur per opening (`blad: 1`, 1,6 m), 6 of 9 per zijde; halverwege een echte scheiding met twee eigen draaistellen (`spilp`), dus 7 of 10 stuks; vier stroomafnemers, waarvan er één beweegt en drie als `Stroomafnemer_n_neer…` neerliggen; 54 + 204 en 81 + 336 plaatsen; zones met gekleurd licht, ronde wc, fiets- en rolstoelplekken. MR80: gemoderniseerde uitvoering met 32 + 216 plaatsen, banken 3+2 in de kopbakken, losse stoelen 2+2 in het middenrijtuig, 1e klas en bagageruimte (met deur, `luik`) achter de cabine van bak 1, multifunctionele ruimte met rolstoel-wc in het middenrijtuig. De MR80-balkondeuren zijn losse knopen `Glasdeur_…_A`.
- Waterdicht: `tests/trein3d.js` schiet vanuit de cabine en de eerste vier bakken (TGV's: alle rijtuigen, elk dek en de hal) 500 stralen rondom; raakt er één niets, dan zit er een gat en faalt de test. Dagkanten steken daarom altijd iets voorbij de binnenlijst.
- Een trein toevoegen: regel in `SPEC`, kop in `KOP`, stijl in `STIJL`, en in `tests/export-trein.js` bij `DOEL`.
- `.glb` voor Godot: `hs_3dexport.html?trein=mr08`.

## HS 3D-export (Nimbus TGV voor Godot)
- `hs_3dexport.html` + `hs-3dexport.js` maakt van hetzelfde model een **.glb** met `GLTFExporter`: hele stel, één rijtuig of een draaistel, met of zonder interieur en animaties.
- Meters, Y omhoog, lengte langs X, bovenkant rails op 0, neus van rijtuig 1 op x = 0. Een los rijtuig loopt van 0 tot zijn lengte.
- Deuren (31-12-2026): elke reizigersdeur is een groep `Rijtuig_4_Deur_1L` met twee bladen `_A` en `_B` (45 mm dik, echt raam) die eerst 9 cm naar buiten komen en dan elk 50 cm opzij schuiven. De deurlijst (`lijstBuiten`, `lijstBinnen`) loopt van de bak tot de binnenwand, met drempel. De personeelsdeur scharniert op zijn binnenrand. Tussen de rijtuigen een open vouwbalg (`balg()`) met loopplaat en een kopwand met doorgang.
- Cabine (31-12-2026): lessenaar, dashboard, vloer en achterwand volgen de bekleding (`yAt(x, z, k)`), schermen in een doorlopend paneel, `ruitRand()` geeft de rubberen rand van de voorruit, machinistenstoel op een zuil (`stoelVorm(1, true)`). De test schiet stralen rondom: geen enkele kier.
- Stoelen: alles uit één kussenvorm (`kus()` in `hs-nimbus-vorm.js`): rug met zijkussens, hoofdsteun met oren en doek, schaal met klaptafel, net en handgreep.
- Namen: `Rijtuig_4`, `Rijtuig_4_Deur_1L`, `Rijtuig_1_Personeelsdeur_L`, `Rijtuig_4_Interieur_Stoel_12A`, `Stroomafnemer_1`, `Draaistel_3`, `Rijtuig_1_Cabine_Hendel`, `Rijtuig_1_Cabine_DMI_Beeld`, `Rijtuig_1_Cabine_Koppelknop`. Animaties `Deuren_open`, `Personeelsdeur_open`, `Stroomafnemer_op`, `Koppeling_uit`.
- Hele stel: ca. 18,5 MB, 1,2 miljoen driehoeken; stoelen delen één vorm per klasse. Geen materialen met alleen een achterkant (`BackSide`) gebruiken: glTF kent die niet. Test `tests/export3d.js` (draait ook op GitHub).

## HS Ticketing: kaartjes die alleen een link zijn
- Sommige kaartjes bevatten geen reisgegevens maar alleen een link, zoals Zwitserse kaartjes met `https://www.ticketcontrol.ch?ID=…`. De scanner herkent die (`linkTk` in `hs_qr_ticketing_styled.html`, tabel `LINKTK`) en toont soort, land, controlenummer en site, met het oordeel **Online controleren** en een knop naar de controlesite. Groen of rood geeft hij niet: dat kan alleen die site.
- Een andere link wordt **Link, geen kaartje**, met de site erbij. De knop staat er alleen bij https; de scanner opent nooit zelf iets en bewaart niets. Nieuwe soorten komen erbij als regel in `LINKTK`.

## Jaaroverzicht (HS-Diensten, alleen beheerder)
- Tegel **Jaaroverzicht** (`hs-jaaroverzicht.js`): één plaatje "HS in 2026" voor sociale media, met alleen HS-cijfers (niets persoonlijks).
- Cijfers: treinritten (met een staafje per maand), HST-ritten, treinkilometers, stations en lijnen, km spoor en HSL, voertuigen en typen, drukste station, en het aantal nieuwsberichten van dat jaar.
- De ritten zijn **doorgerekend** met de dienstregeling uit HS Net voor elke dag van het jaar, niet gemeten.
- **Storingen en werkzaamheden** telt de Worker sinds 30 december 2026 (`?hsjaar`, HsKern `hsjaar`): een storing uit Beheer telt één keer, ook als je hem aanpast (een andere soort of na operationeel telt opnieuw); geplande werkzaamheden uit HS Net tellen per stuk; uren hinder = duur van storingen, stakingen en stationssluitingen. Wat er eerder in het jaar gebeurde, vult de beheerder aan in het venster ("Storingen aanvullen").
- Formaat 4:5 (bericht) of 9:16 (verhaal), taal NL, FR of DE, opslaan als PNG. Link: `hs_diensten.html#jaaroverzicht`.

## Inlogscherm van HS-Diensten (2-1-2027)
- Links de klok en wat er speelt op het net (alleen wat reizigers ook zien), rechts inloggen in stappen: nummer, dan pincode of passkey. Het zesde cijfer logt vanzelf in.
- **Mijn eigen apparaat** aan: 30 dagen ingelogd, nummer bewaard, nooit automatisch op slot. Uit (gedeelde pc): 12 uur, nummer niet bewaard en na 30 minuten zonder gebruik op slot. Telefoons gaan niet automatisch op slot, die hebben hun eigen schermslot.
- Foute pincodes tellen per account én apparaat, dus een ander kan jou niet buitensluiten. Extra remmen per adres en per account voor onbekende apparaten.
- Inlog op een nieuw apparaat: HS-melding naar de collega. Inlog met de hoofdcode: Discord-bericht aan de eigenaar.
- Pincode vergeten: de eigenaar krijgt een Discord-bericht en ziet de aanvraag bij HS-personeel. Altijd eerst bij de collega zelf controleren.
