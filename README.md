# SmartOffice MVP

SmartOffice est un prototype IoT portatif qui supervise la température, l'éclairage et estime la tension du bloc de piles d'une salle. Un ESP32 transmet les mesures d'un DS18B20, d'une LDR et de son entrée batterie à un serveur Node.js; un tableau de bord web présente les résultats et les alertes.

## Périmètre

- Une salle supervisée par un ESP32 DevKit.
- DS18B20 sur GPIO 15 pour la température.
- LDR sur GPIO 35 pour la luminosité.
- Deux LEDs locales : température sur GPIO 25 et éclairage sur GPIO 26.
- Alimentation par quatre piles de 1,5 V (6 V) raccordées à VIN.
- Mesure locale de la tension du bloc via GPIO 34 et un pont diviseur (10 kΩ côté batterie, 4,7 kΩ côté GND); la tension affichée est une estimation non calibrée.
- Transmission des mesures au format CSV `temp,ldr,batterie`.
- Serveur Node.js / Express et tableau de bord web hébergés ensemble.

## Règles d'état

| Équipement | Identifiant | État `ON` | État `OFF` |
|---|---|---|---|
| Climatiseur supervisé | `climatiseur-1` | T ≤ 29,0 °C | T > 29,0 °C |
| Éclairage | `lampe-1` | ADC > 1000 | ADC ≤ 1000 |
| Batterie | `batterie-1` | État `FAIBLE` si 2,0 V < V estimée < 3,4 V; sinon `UNVERIFIED` |

Une lecture invalide est affichée à l'état `INCONNU`. Les données sont marquées périmées après 30 secondes sans nouvelle trame.

## Structure du dépôt

- `hardware/esp32/` : firmware et guide de câblage.
- `server/` : API Node.js et instructions de lancement.
- `web/` : interface du tableau de bord.
- `docs/` : architecture, format des données, décisions et journal.
- `rapport_stage.tex` : rapport de stage LaTeX.

## Lancement local du serveur

Depuis `server/`, installer les dépendances puis lancer le service :

```sh
npm install
npm start
```

L'API écoute sur le port `3000` par défaut. La configuration réseau du firmware se trouve dans `hardware/esp32/demo_mvp.ino`.

## Contrat API

- `POST /api/measurements` reçoit le corps texte `temp,ldr,batterie` (l'ancien format à deux champs reste accepté).
- `GET /api/latest` renvoie les trois mesures et leurs états.
- `GET /api/health` indique la disponibilité du serveur.

Voir [docs/architecture.md](docs/architecture.md) et [docs/data-schema.md](docs/data-schema.md) pour les détails.
