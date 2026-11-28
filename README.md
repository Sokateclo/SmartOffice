# SmartOffice

Prototype IoT de supervision d'une salle. L'ESP32 lit et traite localement la température, quatre LDR et la batterie; ses LEDs et ses mesures continuent de fonctionner sans Wi-Fi. En ligne, il transmet les mesures au serveur pour alimenter le tableau de bord.

## Fonctionnement

- DS18B20 sur GPIO 15; climatiseur déclaré `ON` si la température est au plus 29,0 °C.
- LDR sur GPIO 35, 32, 33 et 36; éclairage global `ON` si au moins trois lectures ADC dépassent 250.
- Mesure de la cellule sur GPIO 34 à travers un pont diviseur, avec masse commune.
- LEDs locales : température GPIO 25, éclairage GPIO 26, batterie faible GPIO 27 et batterie suffisante GPIO 14.
- Batterie : pont R1 = 10 kΩ côté batterie, R2 = 4,7 kΩ côté GND, point milieu sur GPIO 34. Une estimation linéaire associe 3,3 V à 0 % et 4,2 V à 100 %; GPIO 27 clignote sous 3,4 V, GPIO 14 s'allume au-dessus de 4,1 V. Vérifier et calibrer la mesure avant de s'y fier.
- Trame envoyée chaque seconde si le Wi-Fi est disponible : `tempC,ldr35ADC,ldr32ADC,ldr33ADC,ldr36ADC,batteryVoltageV`.
- Le tableau de bord expose trois cartes : climatiseur, éclairage global et batterie.

## Site et diagnostics

Le bouton **Télécharger les journaux** exporte les événements ESP32, serveur et navigateur en JSON. Le serveur garde au plus 500 événements en mémoire; ils disparaissent au redémarrage. L'ESP32 affiche les valeurs brutes et les états HTTP dans le moniteur série à 115200 bauds et conserve jusqu'à 12 événements en attente d'envoi.

## Démarrage local

```sh
cd server
npm install
npm start
```

L'API écoute sur `http://localhost:3000` par défaut. Renseigner les identifiants Wi-Fi dans `hardware/esp32/demo_mvp.ino` avant téléversement.

## Routes utiles

- `POST /api/measurements` : reçoit les six lectures brutes et retourne les états calculés.
- `GET /api/latest` : retourne les trois mesures formatées pour le site.
- `POST /api/logs` et `GET /api/logs?limit=500` : collecte et récupération des journaux.
- `GET /api/health` : disponibilité du service et âge de la dernière mesure.

Voir [architecture](docs/architecture.md), [schéma de données](docs/data-schema.md) et le [guide de câblage](docs/materiel-reel.md).
