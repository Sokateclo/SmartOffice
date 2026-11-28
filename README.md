# SmartOffice

Prototype IoT pour une salle : l'ESP32 acquiert la température DS18B20, quatre mesures ADC LDR et l'ADC du pont batterie. Il envoie ces valeurs brutes au serveur. Le serveur calcule les états, convertit et formate les mesures, puis le site affiche uniquement trois cartes : climatiseur, éclairage global et batterie.

## Fonctionnement

- DS18B20 sur GPIO 15.
- LDR sur GPIO 35, 32, 33 et 36; vote majoritaire serveur : éclairage ON si au moins trois ADC sont supérieurs à 250.
- Entrée du pont batterie sur GPIO 34; R1 = 10 kΩ en haut, R2 = 4,7 kΩ vers GND.
- LEDs d'état sur GPIO 25, 26, 27 et 14; l'ESP32 applique les états retournés par le serveur.
- Alimentation : bloc de quatre piles 1,5 V vers VIN (6 V nominal).
- Trame brute toutes les 10 secondes : `tempC,ldr35ADC,ldr32ADC,ldr33ADC,ldr36ADC,batteryADC`.
- Seuils gérés côté serveur : climatiseur ON si T ≤ 29,0 °C; batterie faible sous 3,40 V; batterie chargée au-dessus de 4,10 V.

## Site et diagnostics

Le tableau de bord n'affiche que les trois états utiles : climatiseur, éclairage global et batterie. Le bouton **Télécharger les journaux** exporte les derniers événements ESP32, serveur et navigateur en JSON.

Les logs sont conservés en mémoire côté serveur (500 derniers événements); ils sont perdus au redémarrage du service. L'ESP32 écrit aussi les valeurs brutes et les erreurs dans le moniteur série à 115200 bauds, avec une file locale des derniers événements en attente d'envoi.

## Démarrage local

```sh
cd server
npm install
npm start
```

L'API écoute sur `http://localhost:3000` par défaut. Renseigner les identifiants Wi-Fi dans `hardware/esp32/demo_mvp.ino` avant téléversement.

## Routes utiles

- `POST /api/measurements` : reçoit les six mesures brutes et retourne les états calculés pour les LEDs.
- `GET /api/latest` : retourne les trois mesures formatées pour le site.
- `POST /api/logs` et `GET /api/logs?limit=500` : collecte et récupération des journaux.
- `GET /api/health` : disponibilité du service et état de la dernière mesure.

Voir [architecture](docs/architecture.md), [schéma de données](docs/data-schema.md) et le [guide de câblage](docs/materiel-reel.md).
