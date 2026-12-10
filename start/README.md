# Startpagina (`index.html`)

`index.html` bevat alleen de opbouw van de pagina. De stijl en de code staan hier, in losse bestanden.

| Bestand | Wat erin staat |
|---|---|
| `start.css` | alle stijl van de startpagina (latere regels winnen van eerdere) |
| `1-kern.js` | basis: `$`, `both`, `TX`, taal, status-soorten, tegels en links, NS-vertrekbord, grensstations, tabbladen |
| `2-status-zoeken.js` | tabbladen (`go`), Kaartjes Nationaal/Internationaal (`kSub`), controle Diensten-sleutel (inloggen zelf staat in `hs_diensten.html`), HS-storingsdialoog (storing, werkzaamheden, staking, informatie, nachtonderbreking), tijd/taal/weer, zoekbalk |
| `3-reisplanner.js` | NS-reisplanner |
| `4-storingen.js` | NS-storingen, tab Storingen (NS en HS), tussenhaltes van een trein |
| `5-bus.js` | bus via Transitous (vangnet), OV-reisplanner, tussenhaltes van een busrit |
| `6-vertrek.js` | Vertrek: HS-sectie en onderdelen als tabbladen |
| `7-instellingen-weer.js` | Instellingen (per apparaat) en weer bij aankomst |
| `8-ovapi-busrit.js` | OVapi (bus/tram/metro), Busrit (haltegegevens vernieuwen staat in `hs_diensten.html`) |
| `9-start.js` | tab Start, treinnummer zoeken, Mijn trajecten, station via GPS, updatemelding, pushmeldingen |

**Volgorde is belangrijk.** De bestanden worden in deze volgorde geladen (gewone `<script src>`, geen modules), dus alles blijft gewoon globaal, net als toen het één blok was. Een functie die al tijdens het laden nodig is, moet in een eerder bestand staan (daarom staat `TX` in `1-kern.js`).

Na een wijziging: het versienummer `?v=…` in `index.html` ophogen (voor alle bestanden tegelijk), en eventueel de cache-naam in `sw.js`. De rooktest (`tests/start-smoke.js`) draait bij elke push van `index.html` of `start/`.
