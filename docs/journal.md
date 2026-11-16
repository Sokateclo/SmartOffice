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

---

## Samedi 14 novembre 2026 — Finalisation Wokwi, audit LDR & debug DS18B20

- **Objectifs** : finaliser le schéma de circuit Wokwi, câbler les 3 LEDs d'état, calibrer les capteurs et intégrer le filtre à moyenne mobile.
- **Réalisé** :
  - Câblage virtuel des actionneurs : 3 LEDs indicatrices sur GPIO 25 (ventilateur), GPIO 26 (lampe) et GPIO 27 (climatiseur).
  - Remplacement de la thermistance analogique NTC par une sonde numérique 1-Wire DS18B20 sur GPIO 15.
  - Audit approfondi du module LDR sur GPIO 35 : identification de la logique inversée (forte lumière = chute de la tension ADC).
  - Implémentation du filtre à moyenne mobile glissante sur 10 échantillons pour stabiliser les signaux analogiques.
- **Décisions** :
  - Décision D5 : adoption du capteur numérique DS18B20 pour sa précision directe en °C et son protocole 1-Wire.
  - Décision D6 : sélection de l'Option B pour la LDR (adaptation logicielle avec seuil `moyenneLampe < 600` au lieu d'une refonte du pont diviseur).
- **Blocages** :
  - La sonde DS18B20 retournait systématiquement la valeur `-127.0°C` (`DEVICE_DISCONNECTED_C`).
  - *Résolution* : ajout d'une résistance de tirage (pull-up) de 4.7 kΩ entre la broche de données OneWire (GPIO 15) et le 3.3V, et respect du temps d'intégration de 750 ms requis pour la conversion thermique 12-bit (`sensors.requestTemperatures()` suivi d'un `delay(750)`).
- **Prochaines étapes** : dimanche → activer la pile Wi-Fi ESP32, mettre en place l'envoi HTTP POST et développer l'API backend Node.js.
- **Preuves** : logs série Wokwi validant la stabilité des moyennes et l'exactitude des températures DS18B20.

---

## Dimanche 15 novembre 2026 — Wi-Fi, ingestion HTTP & backend Express

- **Objectifs** : connecter l'ESP32 au réseau, envoyer la trame JSON par HTTP POST et concevoir le serveur backend pour alimenter le dashboard web.
- **Réalisé** :
  - Connexion Wi-Fi stabilisée sur l'environnement simulé via le point d'accès `Wokwi-GUEST`.
  - Intégration du client HTTP sécurisé (`WiFiClientSecure` / `HTTPClient`) pour envoyer périodiquement le JSON conforme à `data-schema.md` vers l'endpoint Render (`https://smartoffice-api.onrender.com/api/measurements`).
  - Développement complet du serveur Node.js / Express (`server/index.js`, `server/package.json`) avec routes d'ingestion `POST /api/measurements` et de consultation `GET /api/latest`.
  - Mémorisation tampon en mémoire vive (RAM) avec détection d'obsolescence (`stale: true` après 30 secondes).
  - Configuration de `express.static` pour servir les assets frontend (`../web`).
  - Mise à niveau du frontend (`web/app.js`, `web/style.css`) : polling régulier toutes les 3 s et mise à jour dynamique des couleurs d'état (Vert = ON, Gris = OFF, Bleu = COOLING).
- **Décisions** :
  - Centralisation de l'hébergement : le serveur Node.js sert à la fois les routes d'API REST et les fichiers statiques du dashboard web.
  - Cible de déploiement cloud retenue sur Render.
- **Blocages** : —
- **Prochaines étapes** : déploiement en production sur Render, validation du pipeline de bout en bout et préparation des tests terrain.
- **Preuves** : tests d'API concluants (réponses 201 Created sur le POST et 200 OK sur le GET), synchronisation en temps réel visible sur le dashboard.
