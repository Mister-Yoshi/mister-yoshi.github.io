# HS (Hoggynesische Spoorwegen): werkafspraken voor Claude

Lees eerst **TODO.md**: daar staan de losse eindjes en ideeën. Werk die lijst bij als iets af is of erbij komt.

## Het project
- Fictief spoorbedrijf in het fictieve land Hoggynesië. Namen: **HS** (NL, Hoggynesische Spoorwegen), **CFH** (FR, Chemin de Fer Hoggynesiéns), **HE** (DE, Hoggynesische Eisenbahnen).
- Site op GitHub Pages, branch **`HS-Look`**. Cloudflare Worker `worker/ns-worker.js` (naam `hs-trein`) gaat bij elke push automatisch naar Cloudflare (`.github/workflows/worker.yml`).
- Schrijf in het **Nederlands** met de gebruiker.
- Achtergrond per onderdeel: README.md.

## Kaart van de repo
Alles is statische HTML/JS (geen build-stap) plus één Cloudflare Worker. Gedeelde scripts laden met `?v=`-versie; ophogen bij wijziging.

**Gedeelde basis**
- `hs.js` / `hs.css`: hulpjes voor alle pagina's (`T()`, `esc()`, `ls()`, `HS.lang()`, taalkeuze, logo). `hs-de.js`: Duitse vertaallaag.
- `hs-net.js`: de **rekenmotor** van het HS-net (stations, lijnen, dienstregeling, ritten, routes, storingen, concept-dienstregeling). Haalt het net bij de Worker. Ook meegebundeld in de Worker.
- `hs-impact.js`: gevolgen van een storing/werkzaamheid (borden, Insta-generator).
- `sw.js`: service worker (eigen bestanden offline; live data nooit bewaard).

**Startpagina en app** — `index.html` + `start/` (zie `start/README.md`): `1-kern` basis en tabs, `2-status-zoeken`, `3-reisplanner` (NS), `4-storingen` (NS), `5-bus` (Transitous), `6-vertrek` (HS-sectie), `7-instellingen-weer`, `8-ovapi-busrit` (OVapi, haltes uit `data/ovbtm`), `9-start`, `10-app` (telefoon-app met Reizen/Personeel). Stijl in `start/start.css`.

**Reizigerspagina's**
- `hs_reisinformatie.html`: stationsborden (overzicht, perron, informatiebord, dotmatrixbord `m=dm` voor kleine HS-stations via `hs-dotmatrix.js`; tekstbord `m=tb` (alleen HS-stations, berichten van het informatiebord in eigen 5×7-blokletters, amber met HS-kop, pagina’s wisselen om de 8 s zonder animatie, geen berichten = "Goede reis") via `hs-tekstbord.js`; halbord `m=hb` (groot bord in Belgische stijl: twee panelen VERTREK, vakje per letter, kolommen uur/bestemming/trein/spoor/vertraging `+0H05`, HST/TGV, uitval = rood met X, spoorwijziging rood, berichten van het informatiebord onderaan rechts (alleen HS), HS- en NS-stations, tijd altijd 18:13; uitvoering Led of Klapbord `hk=s` (Solari: zwarte klapvakjes, witte letters, tijd geel; na de eerste stand met treinen klappen alleen veranderde vakjes één keer om)) via `hs-halbord.js`, test `tests/halbord.js`; sneeuw ingepland in HS Net via `hs-sneeuw.js`, `NET.sn`), taal per gewest.
- `hs_automaat.html` = **Kaartjesautomaat**: pc = schermautomaat (toetsenbord op het scherm, QR per kaartje naar Mijn HS), telefoon = tik-automaat (kaartjes meteen in Mijn HS). Betalen met HS-tegoed (`?rk` buy) of simulatie (`?hsauto`, geen geld, max 12 per adres per dag). Eigen taalkeuze NL/FR/DE (standaard gewest), `?st=`, `?van=&naar=&d=`.
- **HS Reisinformatie op tv**: `hs_tv.html` = kiesscherm voor de tv (stijl A: HS of NS (echte NS-stations via `?stations`, alleen NL; NS-bord met `s=`, spoor met − en +), beginletter → stations met die letter (bladzijden: ▼ Meer stations, ▲ Vorige stations), bord ov/pq/in/dm/hb (halbord: Led of Klapbord), spoor, taal, automatisch starten, Start; bediening met pijltjes en OK, keuze in localStorage `hs_tv`, `?boot=1` opent meteen het laatste bord). **HS TV-menu** = beginscherm van `hs_tv.html` (`?v=borden` = kiesscherm): kanalen 1–9 (`hs_tv.ch`, cijfertoetsen, CH+/CH−, `&ch=n` op het bord), rondrit (`rot`), Reizigersinfo (Nu/Komende dagen/NS), HS Nieuws (20 s), Winkelscherm `m=wk` (eigen tegel in het menu, los van de reizigersborden: eigen station in `hs_tv.wk`, Start, Ander station (kiesscherm zonder borden), Indeling, Als kanaal; ontwerp B: bovenaan de volgende trein groot (aftellen, spoor), daaronder rijen met treinnummer en spoor; zijbalk als kaarten, zwevende band; alleen daar zijbalk en band; niet in de ◀ ▶-rij), Indeling (`lay`, voor het Winkelscherm: zijbalk links/rechts met klok, nieuws, storingen, volgende trein vanaf tweede station; band LET OP wisselt zonder te schuiven; nachtstand voor alle borden), Verder kijken; gedeeld in `hs-tvapp.js` (berichten uit `?hsstatus`, `NET.plan`, `?hsnieuws`, NS `?disruptions`), op het bord `hs-tvbord.js` (bord in `window.HSFitBox`); test `tests/tvapp.js`. Borden met `&tv=1`: geen knoppen of muis, OK of terug = menu, ◀ ▶ = ander bord, beeld schuift af en toe (inbranden), 's nachts herladen. Android TV-app in `tv/` (Kotlin, WebView, `nl.hs.tv`, zelfde sleutel als het horloge; brug `window.HSTV` setAuto/getAuto; CH+/CH− via `HSTVApp.stepCh`, terug in het menu via `HSTVback()`; opstarten met de tv via `BootReceiver`, toestemming met `adb shell appops set nl.hs.tv SYSTEM_ALERT_WINDOW allow`), gebouwd door `tv.yml` in branch `tv-apk`. Test `tests/tv.js`.
- `hs_reisplanner.html` (link naar de automaat bij elk reisadvies), `hs_vertrekstaat.html` (affiche), `hs_spoorboekje.html`, `hs_lijnkaart.html` (ook live treinposities `?live=1`), `hs_materieel.html` (+ `hs-materieel.js`).
- `hs_abonnement.html` = **Mijn HS**: kaartjes (wisselende code HSTK1), abonnementen (HSAB1), tegoed, UvB, meldingen, push. Gebruikt `hs-abo.js`, `hs-aztec.js`, `hs-qr.js`.
- `hs_nieuws.html` = **HS Nieuws** (stijl A, donker): nieuwsberichten uit de Worker (`?hsnieuws`) + werkzaamheden en reisinformatie uit HS Net (`NET.plan`, van 14 dagen terug tot 21 dagen vooruit, kop = losse eerste regel), uitgelicht bericht, filters per soort, eigen link per bericht (`#id`), delen; één taal (NL/FR/DE), anders terugvallen met melding; inhoud `.notr`. Schrijven in HS-Diensten met `hs-nieuws.js` (tegel Nieuwsberichten, alleen beheerder; concept in localStorage `hs_nieuws_c`; plaatje 1:1 en 9:16). Ook in de app onder Meer. Tests `tests/nieuws.js`, `tests/nieuws.mjs`.
- `hs_melden.html` (overlast/problemen), `HS_MentaleBijstand.html`, `kaartje.html` (foutpagina bij scannen met gewone camera), `hs_dienstkaart.html` (gedeelde dienstkaart).

**Aan boord en cabine**
- `hs_obis.html` (OBIS + RIS, HS-ritten en NS live), `hs_obis_bus.html` (vervangbus), `HS_DMI.html` (HCTS/HTC-cabinescherm, ritten uit HS Net; groot door ingebedde geluiden).

**Personeel**
- `hs_diensten.html` = **HS-Diensten**: inloggen (pincode/passkey/hoofdcode), tegels, vensters via `hs-popup.js`: `hs-storing.js` (storingsbeheer; ook stationssluiting met pendelbus, `HS.net.closed()`), `hs-abonnementen.js`, `hs-uvb.js`, `hs-meldingen.js`, `hs-tegoed.js`, `hs-personeel.js` (register, logins, logboek), `hs-planning.js` (Planning en bijsturing; verkeersleiding alleen bijsturen; HS-stations en NS-stations gescheiden, NS via de Worker; collega's koppelen met voorstel bij dezelfde ritten, Ploegen maken en inplannen; aanhaken bij een ploeglid dat al dienst heeft, `plghaak`; tab Bus/tram/metro: halte → lijn en vertrek → uitstappen uit de echte OV-dienstregeling (Worker `?btmdep`, `?bushalte`, `?bustrip`, Transitous), bewaard als `k:"ns"` met `pg:1` en `bt` = bus/tram/metro/veer, `col` = lijnkleur; altijd passagieren), `hs-storingzien.js` (storingen bekijken, alleen lezen), `hs-mijnplanning.js` (Mijn planning: eigen diensten, 7 dagen; tab Collega's via `hsrooster` op `team`, alleen lezen; delen op sociale media via `hs-dienstdeel.js`), `hs-vandaag.js` (Vandaag en Wie is waar, stand uit HS In dienst), `hs-status.js` (Worker-status), `hs-bord.js` (Stationsbord: naambord als PNG/SVG, 4 stijlen, letter naar keuze uit `fonts/bord/` (open licenties), alleen beheerder), `hs-grensbord.js` (Grensborden: ruitvormig bord langs het spoor, klassiek emaille zwart op crème, boven het doorgestreepte merk dat ophoudt, onder het merk dat begint; merken HS-logo, HS-letters (HS, CFH of HE: zelfde bedrijf, taal naar keuze), SHB (Südhoggynesische Bundesbahnen, ovaal), CFN (Chemins de fer nationaux du Nord-Hoggynesiën, cirkel), HSInfra of eigen tekst; voor de oude grensovergangen van vóór de hereniging; PNG transparant/SVG, alleen beheerder, keuze in localStorage `hs_grens`; test `tests/grensbord.js`), `hs-sticker.js` (Treinstickers: reeksen Kaartje oké? (4) en Samen reizen (6) in NMBS-stijl met transparant logo onderaan in de balk, NL of FR; huisregels (NL + FR, stijl C), klantenservice (A4, NL/FR/DE/EN, toezichthouder Ministerie van Transport der HSR, in het Frans Ministère des Transports de la RSH (République socialiste hoggynésienne), telefoon en websites uit `hsorg`; bedrijfsnaam per taal: NL/EN `nm` HS N.V., FR `nmf` CFH S.A., DE `nmd` HE AG; Engelse stickers en teksten noemen het bedrijf HS – CFH), afval (liggend, één taal, eigen blikje) en sticker camerabewaking in HS-stijl met het camerapictogram, meertalig NL/FR/DE/EN, PNG 300 dpi/SVG; bedrijfsgegevens via Worker `?hsorg` (HsKern `hsorg`), gelden voor alles, alleen beheerder slaat op), `hs-ontwerp.js` (Treinontwerp: eigen kleurstellingen in lagen op het zijaanzicht van HS Materieel (bak, dak, onderkant, ramen, deuren, band, vlak, tekst, logo), eigen tab in de zijbalk en tegel, alleen beheerder; Worker `?hsontwerp` (HsKern `hsontwerp`, hoogstens 40), PNG/SVG), `hs-achtergrond.js` (Achtergronden: telefoon/pc-achtergrond in stijl A Perron, logo + streep + 1 tot 3 treinen uit Treinontwerp (standaard of eigen ontwerp, `HSOntwerp._svg(..., bare)` = kale lange trein), kleur, bedrijfsnaam HS/CFH/HE, PNG in echt formaat; voor iedereen met een login, niets naar de Worker; test `tests/achtergrond.js`), `hs-omloopcode.js` (Omloopcode: verzonnen codes en plaatjes voor sociale media, **niet van HS-net**, alleen beheerder; `hs_omloop_generator_v5.html` stuurt door).
- `hs_in_dienst.html` = **HS In dienst** (gedeelde opslag `hs-dienst.js`, dienstkaart `hs-kaart.js`, jouw dienst uit de planning `hs-rooster.js`, ook overstappen en pauzes volgens planning: automatisch, met Ongedaan, schakelaar `S.aoff`; gekoppelde collega's en zelf koppelen met een code van 4 cijfers; zonder dienst zelf aanhaken bij een gekoppelde collega als aanvraag bij de bijsturing, `haak`/`haakweg`, goedkeuren in de Planning `haakok`; reisdag van treinposities.nl inladen via een plakveld: bladwijzer kopieert een code `HSRD1.…`, wordt een afgeronde dienst in de geschiedenis; bladwijzer-leesstuk gedeeld met Planning in `hs-reisdag.js`). Wear OS-versie in `wearos/` (Kotlin). **Horloge koppelen** (`hs-dsync.js`, knop ⌚ in de kop): code van 6 cijfers (5 min, één keer) → horloge krijgt een eigen login (`via:"horloge"`, 90 dagen na laatste gebruik, alleen recht `dienst`); daarna lopen telefoon en horloge gelijk via Worker `?hsdsync` (HsKern `dsync`, samenvoegen in `dsMerge()`: per veld de jongste wijziging `S.c`, logregels met id `i`/wijzigtijd `m`, weggehaald in `S.del`, afgelopen dienst `x`/`e`); stempelen in `HSDienst.write()` (`hs-dienst.js`). Horloge: `Store.kt` + `Sync.kt` (elke minuut tijdens de dienst, wachtrij zonder verbinding). Tests `tests/dsync.mjs`, `tests/dsync-web.js`. **Stand van je ritten** (`hs-ritstatus.js`): labels in Jouw dienst (op tijd, +n, spoor, rijdt niet, geen live data) met de bron eronder; HS-ritten uit HS Net met storing/werkzaamheden (hs-net.js wordt pas dan geladen), NS-ritten live per treinnummer (`?journey=nr&dateTime=`, elke 3 min) met de NS-storing (`?disruptions`) als uitleg, bus/tram/metro = geen live data. Rode balk met vervangende bus en Bijsturing vragen als je volgende rit niet rijdt; de volgende rit gaat als `S.nx` mee naar het horloge (trilt één keer bij ‘rijdt niet’). Test `tests/ritstatus.js`.
- `hs_qr_ticketing_styled.html` = **HS Ticketing**: UIC 918.9-kaartjes maken, scannen (camera of afbeelding), buitenlandse kaartjes via `uic-lezer.js`. `hs_aztec.html` stuurt door.
- `hs_net.html` = **HS Net**-editor (alleen eigenaar slaat op). `hs_treinstats.html` (treinposities-CSV → deelplaatje; stijlen Dashboard, Vertrekbord (HS-bord) en Internationaal (Paspoort of HS International-bord, land uit de NS-stationslijst), km zoals treinposities.nl of aangevuld), `hs_social.html` (beeldstudio; storingen en reisinformatie met kaartje via `hs-meldkaart.js`, kust uit `data/hsr-geo.json`) en `hs_insta.html` (beelden voor sociale media).

**Worker** (`worker/ns-worker.js`, routes als `?naam=`)
- NS-proxy: vertrek, ritten, materieel, reisplanner, storingen, voertuigen; OV via OVapi/Transitous.
- HS: `hsnet` (net, KV `hsnet-v1`), `hsstatus`, `hstk`/`tkrev` (kaartjes), `hsab*` (abonnementen), `hsuvb*`, `hsmld*`, `rk` (tegoed), `hspers`, `hsauth`, `hssess`, `unlock`/`check`/`pk` (inloggen), `dkshare`/`dk` (dienstkaart-link), `hsrooster` (planning en bijsturing; ook koppelen: `kop`/`ontkop`, code `kcode`/`kjoin`, ploegen `plg*`, aanhaken `plghaak`, zelf aanhaken als aanvraag `haak`/`haakweg`/`haakok` in HsKern `rshaak`; HsKern `rskop`, `rskcode`, `hsploeg`), `hsorg` (bedrijfsgegevens: GET iedereen, POST beheerder), `hsontwerp` (treinontwerpen: GET iedereen, POST beheerder `save`/`del`, `ontwerpClean()`), `hsnieuws` (HS Nieuws: GET iedereen, POST beheerder `save`/`del`, `nieuwsClean()`, HsKern `hsnieuws`, hoogstens 30, kop 120 en tekst 1000 tekens per taal), `hsauto` (kaartjesautomaat, simulatie; logboek HsKern `autolog`), `uickey` (UIC-sleutelregister), `push`, `hsdsync` (horloge koppelen `kcode`/`koppel`/`horloges`/`ontkoppel`/`los` en dienst gelijk `get`/`put`), `cimeld` (uitslag van de rooktest: alleen met secret `CI_MELD_CODE`, HS Systeem stuurt de eigenaar `DISCORD_OWNER_ID` een persoonlijk Discord-bericht, anders het systeemkanaal; laatste stap van `start.yml`; test `tests/cimeld.mjs`).
- Opslag: KV `HS_KV`; Durable Objects `HsKern` (tellers, lijsten, sessies, `hspers`, `hsauth`, `audit`, `hsrooster`, `rsstand`) en `HsTegoed` (saldo per rekening).
- Discord-bot "HS Systeem" (`/discord`), Web Push. Eén cron elke minuut (`* * * * *`, het gratis plan heeft 5 triggers per account): `rsTick` (herinnering bijsturing, terugval-melding) en om 22:01/23:01 UTC de dienstregelingswissel (`hsNxWissel`).
- Dienstmeldingen: abonnementen per personeelsnummer in HsKern `rspush`, `rsPush()` bij plannen/aanpassen/bijsturen/verwijderen/antwoord; test `tests/rspush.mjs`.
- Robuustheid: alle externe verzoeken via `xf()` (timeout 6 s, grensstations 4 s). Fout bij een bron = `502 {ok:false, error:"bron", src, why: traag|net|status|json, st}`; onverwachte fout = vangnet `500 {ok:false, error:"intern"}`, altijd mét CORS. Test: `tests/bron.mjs`.
- **KV-limieten (gratis plan)**: 1.000 lijst-, schrijf- en verwijderacties per dag. Gebruik nooit `KV.list` in iets dat vaak draait: de Worker houdt voor `hsmld:`, `hsuvb:`, `hsab:` en `pk:` een register bij in HsKern (`kvidx`, via `kvWrap()`), dat bij elke put/delete wordt bijgewerkt. Reservekopie van HsKern naar KV: alleen `hspers` en `hsauth` meteen (`KERN_NU`); de rest wordt gemarkeerd en elke nacht vanaf 03:00 Amsterdam één keer gekopieerd (`kernBackup()`, op `backup`, staat in de Systeemstatus); `rsstand`, `kvidx` en `gz` nooit (`KERN_NOKV`). Nieuwe nummers via `vrijNr()`: nooit een nummer dat al in KV staat. Test: `tests/backup.mjs`. Test: `tests/kvidx.mjs`. Het overzicht van HS-Diensten ververst meldingen/UvB's elke 5 minuten.
- **Systeemstatus** (`?hsgezond`, alleen beheerder; `hs-status.js`, balk `#wkb` en venster `#std`, link `#status`): de Worker telt zijn KV-acties per UTC-dag in het geheugen en zet ze af en toe in HsKern (`gz`, niet naar KV), houdt per bron (`xf()`/`bronNaam`) het laatste resultaat bij, KV-fouten (24 uur) en de minuutklok. Bij 25/50/75/100% van een daglimiet één Discord-bericht. Versie uit `HS_VERSIE` (gezet in `worker.yml`). Test: `tests/gezond.mjs`.
- Rate limits (foute hoofdcode per adres, pincode per account, dienstkaart-links, meldingen, tegoedrekeningen) via HsKern `rlTake` (tellen en controleren in één stap, adressen gehasht), niet via KV. Test: `tests/rl.mjs`.
- Geheimen (alleen in Cloudflare, type Secret): `NS_KEY`, `DIENSTEN_CODE`, `GH_TOKEN`, `CI_MELD_CODE` (ook als GitHub Actions-secret), Discord-sleutels, VAPID.

**Workflows** (`.github/workflows`): `worker.yml` (deploy), `tests.yml` (rekenmotor + Worker-tests), `start.yml` (rooktest, popups, dienst-sync, planning), `wissel-proef.yml`, `hs-backup.yml` (nachtelijke back-up HS Net), `ov-btm.yml` (OV-haltes, `scripts/ov_btm.py`), `wearos.yml` (horloge-app bouwen), `tv.yml` (tv-app bouwen).

**Overig**: `data/hsr-geo.json` (gewesten uit Azgaar, `data/azgaar-extract.py`), `scripts/og.mjs` (linkvoorbeelden), `images/og/`, `achtergronden/`.

## Geheimen
- De NS-sleutel en andere geheimen staan **nooit** in HTML of in de repo. Alleen de Worker-URL staat in de pagina's.
- Tokens en sleutels plakt de gebruiker zelf in Cloudflare, nooit in de chat. Claude vult nooit zelf inlogs of tokens in.

## Git
- Eerst fetch + rebase, dan pushen; nooit wijzigingen van de gebruiker overschrijven.
- Claude mag zelf pushen als iets getest is en werkt, **behalve** bij een mockup of als de gebruiker zegt "push als ik het toesta".
- Geen herindeling van de repo; nieuwe bestanden mogen.
- Commit-trailer: `Co-Authored-By: Claude <noreply@anthropic.com>`.

## Ontwerp en gesprek
- Nieuw ontwerp of facelift: **eerst een mockup**, pas bouwen als de gebruiker kiest.
- "(vraag)" of "nog niets doen" = alleen antwoorden, niet bouwen. "(talk)", "(praten)" of "(text)" = gesprek, niet bouwen.
- Vraag na wat de gebruiker zelf heeft weggehaald; niet gokken of terugbouwen.
- Geen beweging in de Vertrek-tab van de startpagina.

## Data
- Echte NS/OV-data en HS-data altijd gescheiden. **Nooit verzonnen live data**: geen data = "Geen live data".
- De scanner toont echte kaartjes maar bewaart niets.

## Talen
- **Eén taal tegelijk** op schermen: NL, FR of DE. Duits is de derde taal overal behalve in de DMI.
- Hogesnelheidstreinen: **HST** in NL, **TGV** in FR en DE.
- Stationslijsten: alleen NL-namen in NL, alleen FR-namen in FR.
- NS-inhoud wordt niet naar het Duits vertaald.
- HS In dienst: NL "je", FR "tu", DE "du"; DE gebruikt "Umstieg/Umstiege".
- Duits komt uit `hs-de.js` (x = vaste teksten, p = patronen). Na een wijziging het versienummer `hs-de.js?v=` ophogen.

## HS-conventies
- HS-kaartjes gebruiken RICS **9999**.
- De naam van de gebruiker staat nooit in gedeelde samenvattingen of mockups: gebruik "HS-Personeel".
- AI-gemaakte inhoud labelt de gebruiker zelf in bijschriften.

## Logins
- Personeel logt in met personeelsnummer + pincode (6 cijfers) of passkey. De hoofdcode (`DIENSTEN_CODE`) is alleen voor de beheerder.
- **Rechten per functie** (functie uit het register): beheerder alles; conducteur = dienst, kaartjes controleren, UvB schrijven (eigen), meldingen in zijn trein, storingen bekijken; machinist = dienst, DMI, storingen bekijken; stationsmedewerker = dienst, borden, kaartjes controleren, meldingen op zijn station, storingen bekijken; verkeersleiding = dienst, storingen zetten, planning bekijken en bijsturen (niet plannen), lijnkaart live; kantoor/overig = niets. Alles wat niet mag: niet tonen (HS-Diensten `DV()`/`permDom()`) én weigeren in de Worker (`perms()`/`can()`, 403 "rol"). Tests: `tests/rechten.mjs`, `tests/rechten.js`.
- Rollen: beheerder en personeel. **HS-net aanpassen kan alleen de eigenaar** (hoofdcode of passkey zonder personeelsnummer).

## Testen
- `node tests/run.js` (paginatests) en de Worker-tests `tests/*.mjs`. Bouw eerst de bundel:
  `cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs`
- Rooktest startpagina: `tests/start-smoke.js` (Playwright, lokale server op poort 8765).
- Na een wijziging aan gecachte bestanden: `CACHE` in `sw.js` ophogen.
