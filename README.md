# SmartOffice — Supervision IoT d'une salle

Prototype ESP32 de supervision à distance de l'état probable des équipements
d'une salle (ventilateur, lampes, climatiseur, multiprise).
Système **en lecture seule** : aucune commande électrique à distance,
aucune modification de l'installation existante.

> **Statut** : V1 en cours — validation par simulation (Wokwi).
> Le matériel définitif sera choisi après visite technique de la salle.

## Le problème

Dans un bureau, des équipements restent parfois en marche après le départ
des occupants, sans moyen simple de vérifier leur état à distance.

## La réponse

Un boîtier autonome, transportable, non invasif :

- **ESP32** comme unité centrale,
- capteurs adaptés à chaque équipement (courant, lumière, température),
- transmission Wi-Fi vers un serveur,
- tableau de bord web consultable à distance.

## Architecture

    ESP32  ──Wi-Fi──▶  Serveur (API + stockage)  ──▶  Tableau de bord web

États manipulés : `ON`, `OFF`, `INCONNU`, `HORS LIGNE`.
Le climatiseur est traité à part (`COOLING_DETECTED`) : la température
de soufflage ne prouve pas l'alimentation électrique.

## Stack et outils

| Domaine | Outil / techno |
|---------|----------------|
| Carte | ESP32 DevKit |
| Firmware | Arduino (C++) |
| Simulation | Wokwi |
| Serveur | Node.js + Express |
| Base de données | à choisir (SQLite en V1 si possible) |
| Frontend | HTML / CSS / JS |
| Versionnage | Git + GitHub (dépôt privé) |

## Organisation du dépôt

    smartoffice-iot/
    ├── docs/           documentation du projet (voir ci-dessous)
    ├── simulation/     prototype virtuel Wokwi (circuit + firmware)
    ├── server/         API de réception et stockage
    └── web/            tableau de bord

## Documentation

Tout le détail vit dans `docs/` :

- [`docs/cahier-des-charges.md`](docs/cahier-des-charges.md) — cadrage fonctionnel et technique
- [`docs/architecture.md`](docs/architecture.md) — architecture matérielle et logicielle
- [`docs/data-schema.md`](docs/data-schema.md) — format des trames échangées
- [`docs/guide-utilisation.md`](docs/guide-utilisation.md) — lancer la simulation, le serveur, le dashboard
- [`docs/decisions.md`](docs/decisions.md) — registre des décisions techniques
- [`docs/journal.md`](docs/journal.md) — journal de projet (suit l'avancement)

## Sécurité et limites (rappel)

- Aucun câble secteur coupé, dénudé ou ouvert.
- Aucun raccordement direct au 230 V sur la carte.
- Aucune intervention sur le circuit du climatiseur.
- Un équipement `HORS LIGNE` n'est jamais considéré comme éteint.

## Licence

Aucune pour le moment (dépôt privé).