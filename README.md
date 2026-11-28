# SmartOffice MVP

SmartOffice est un prototype IoT portatif qui supervise la température et l'éclairage d'une salle avec quatre LDR, et estime la tension du bloc de piles. Un ESP32 transmet les mesures à un serveur Node.js; le tableau de bord présente les quatre lectures lumineuses, leur état majoritaire, la température et la batterie.

## Périmètre

- Une salle supervisée par un ESP32 DevKit.
- DS18B20 sur GPIO 15 pour la température.
- Quatre LDR sur GPIO 35, 32, 33 et 36; l'état global est ON si au moins trois valeurs dépassent 250 ADC.
- Deux LEDs locales : température sur GPIO 25 et éclairage sur GPIO 26.
- Alimentation par quatre piles de 1,5 V (6 V) raccordées à VIN.
- Mesure locale de la tension du bloc via GPIO 34 et un pont diviseur (10 kΩ côté batterie, 4,7 kΩ côté GND); deux LEDs signalent batterie faible (GPIO 27) et chargée (GPIO 14). La valeur affichée est une estimation non calibrée.
- Transmission toutes les 10 secondes au format CSV `temp,ldr35,ldr32,ldr33,ldr36,batterie`.
- Serveur Node.js / Express et tableau de bord web hébergés ensemble.

## Règles d'état

| Équipement | Identifiant | État `ON` | État `OFF` |
|---|---|---|---|
| Climatiseur supervisé | `climatiseur-1` | T ≤ 29,0 °C | T > 29,0 °C |
| Éclairage global | `lightingSummary` | `ON` si au moins 3 LDR dépassent 250 ADC | `OFF` si moins de 3 LDR dépassent 250 ADC |
| `lampe-1` à `lampe-4` | `light` | Chaque équipement passe à `ON` si sa lecture dépasse 250 ADC |
| Batterie | `batterie-1` | `FAIBLE` sous 3,40 V, `FULL` au-dessus de 4,10 V, sinon `OK` |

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

- `POST /api/measurements` reçoit `temp,ldr35,ldr32,ldr33,ldr36,batterie`.
- `GET /api/latest` renvoie les trois mesures et leurs états.
- `GET /api/health` indique la disponibilité du serveur.

Voir [docs/architecture.md](docs/architecture.md) et [docs/data-schema.md](docs/data-schema.md) pour les détails.
