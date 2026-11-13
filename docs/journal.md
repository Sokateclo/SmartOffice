# Journal de projet — SmartOffice

Format d'une entrée : objectifs · réalisé · décisions · blocages ·
prochaines étapes · preuves (captures, liens, commits).

---

## Vendredi 13 novembre 2026 — Préparation

- **Objectifs** : créer le dépôt, définir le schéma de données, préparer
  le simulateur Wokwi.
- **Réalisé** : dépôt `smartoffice-iot` créé, arborescence initiale,
  `docs/data-schema.md`, `simulation/wokwi/sketch.ino` et `diagram.json`
  de base.
- **Décisions** :
  - Trame JSON unique ESP32 → serveur → web.
  - États `ON` / `OFF` / `INCONNU` / `HORS LIGNE`, plus
    `COOLING_DETECTED` spécifique au climatiseur.
  - Simulation par 3 entrées analogiques (potentiomètre = courant,
    LDR = lumière, NTC = température).
- **Blocages** : —
- **Prochaines étapes** : samedi → construire le circuit Wokwi, valider
  les 3 lectures et le JSON série.
- **Preuves** : commit `chore: initial project structure`.