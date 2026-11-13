# SmartOffice — Supervision IoT d'une salle

Prototype ESP32 de supervision à distance des équipements d'une salle
(ventilateurs, lampes, climatiseur, multiprise), **sans aucune commande
électrique à distance**.

> Statut : V1 en cours (simulation Wokwi). Le matériel définitif sera
> validé après visite technique de la salle.

## Contexte

Dans un bureau, des équipements restent parfois en marche après le départ
des occupants. SmartOffice vise à détecter leur **état probable** et à le
consulter à distance. Le système est en lecture seule : il n'agit jamais
sur l'alimentation.

## Architecture cible

ESP32 → Wi-Fi → serveur (API + stockage) → tableau de bord web

- **Capteurs** (méthodes à valider) : courant/consommation (ventilateur,
  multiprise), détection optique (LED), température de soufflage (climatiseur).
- **États** : `ON`, `OFF`, `INCONNU`, `HORS LIGNE`.
- **Sécurité** : aucune modification du 230 V, pas de raccordement direct
  au secteur sur la carte, pas d'intervention sur le circuit du climatiseur.

## Structure du dépôt

- `docs/` — cahier des charges, schéma de données, architecture, journal.
- `simulation/wokwi/` — prototype virtuel (circuit + firmware).
- `server/` — API de réception et stockage (à venir).
- `web/` — tableau de bord.

## Démarrage rapide (simulation)

1. Ouvrir <https://wokwi.com/projects/new/esp32>
2. Remplacer `sketch.ino` et `diagram.json` par les fichiers du dépôt.
3. Lancer la simulation, ouvrir le moniteur série (115200 bauds).
4. On doit voir une ligne JSON toutes les 2 s.

## Planning V1

| Jour | Objectif |
|------|----------|
| Ven 13 | Dépôt, schéma de données, squelette simulateur |
| Sam 14 | Circuit Wokwi + acquisition 3 capteurs |
| Dim 15 | Transmission HTTP vers serveur local |
| Lun 16 | Tableau de bord web temps réel |
| Mar 17 | Test de bout en bout + démonstration |

## Sécurité et limites

- Aucun câble secteur coupé, dénudé ou ouvert.
- La température du climatiseur ne prouve pas son alimentation électrique :
  l'interface affiche « refroidissement détecté », pas « ON ».
- Un équipement `HORS LIGNE` n'est **jamais** considéré comme éteint.

## Licence

Aucune pour le moment (dépôt privé).