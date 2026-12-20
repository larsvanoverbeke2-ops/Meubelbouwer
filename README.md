# Meubelbouwer

Ontwerp een kast op maat en bouw ze stap voor stap, met een 3D-animatie van elk onderdeel, elke vijs en elke lijmverbinding.

Open `index.html` in je browser. Er is geen installatie, account of server nodig.

## Wat je kunt doen

- Kies een **boekenkast**, **deurkast** of **ladekast** en vul de afmetingen in.
- Maak een **brede kast in delen**: vul de totale breedte in (tot 12 000 mm) en het aantal delen (tot 6). Een deel kan 2000 mm breed zijn, dus 3 delen gaan tot 6000 mm. Is een deel breder dan 1200 mm, dan kun je kiezen voor een tussenschot in het midden. Elk deel is een losse kast met een eigen indeling, die je op het einde aan de andere vijst.
- Bij lades kiest de app de **dikte van de ladebodem** volgens de breedte (8, 10 of 12 mm). Je kunt ze ook zelf kiezen, van 6 tot 18 mm.
- Leg er een **werkblad** op (18, 28 of 38 mm) met een oversteek vooraan en opzij. Het loopt door over alle delen.
- Kies **Ladekast zonder grepen** voor een strakke kast: je opent de lades via de schuine bovenrand van het front, en een regel achter elke groef sluit het zicht in de lade af. Deuren zonder greep krijgen een druksnapper.
- Maak de lades dieper met **Lengte lades: Maximaal** of een **ladebak van 12 mm**, en kies een **kleur**.
- **Klik in 3D op een lade of deur** om alleen die te openen of te sluiten. Bij een open lade zie je de binnenmaat.
- Speel het **stappenplan** af. Met **Toon maten** zie je bij elke stap de maatlijnen in 3D. Sleep om de kast te draaien, scrol om te zoomen en schuif met Shift of de rechtermuisknop.
- Kies de **maat van de platen** die je koopt of vul een eigen maat in. Standaard mengt de app de gangbare meubelpanelen van 18 mm dik (800, 1200, 2500 en 3050 mm lang, 200 tot 800 mm breed), zodat er zo weinig mogelijk overblijft. Past de rug niet op een plaat, dan krijgt hij een naad op een vaste plank of een achterlat. Past een ander onderdeel niet, dan zegt de app wat je kunt aanpassen.
- Bekijk de **zaaglijst** met een zaagplan dat zo weinig mogelijk plaat verspilt. In een egale kleur mogen stukken ook dwars liggen. Alles staat per plaatdikte, met een letter per onderdeel. Klik op een plaat om het zaagplan groot te zien.
- Zie hoeveel **vijzen, beslag en lijm** je nodig hebt.
- **Afdrukken / PDF** maakt een bouwboekje met een afbeelding per stap.
- **Nieuw project** begint opnieuw met een gewone boekenkast. Met **Ongedaan maken** krijg je je vorige kast terug, ook nadat je de pagina hebt vernieuwd.
- **Link kopiëren** bewaart je ontwerp in een link. Je laatste ontwerp blijft ook in je browser staan.

Toetsen: pijl links en rechts voor de vorige en volgende stap, spatie voor afspelen of pauze.

## Goed om te weten

- Alle maten zijn in mm. Bij een deurkast of ladekast komt het front nog voor de opgegeven diepte.
- De doorbuiging van planken en de hoeveelheid lijm zijn schattingen.
- Controleer de maten van jouw scharnieren en ladegeleiders in hun handleiding voor je zaagt.
- Maak de kast altijd vast aan de muur.

## Bestanden

| Bestand | Inhoud |
| --- | --- |
| `js/model.js` | De berekening: onderdelen, vijzen, lijm, stappen en zaagplan |
| `js/scene.js` | De 3D-weergave en animatie |
| `js/app.js` | De bediening en de afdruk |
| `lib/three.min.js` | [three.js](https://threejs.org) r159, MIT-licentie |
