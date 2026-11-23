# Journal de Projet — SmartOffice

Ce journal retrace chronologiquement l'ensemble des travaux, réalisations, décisions, résolutions d'incidents et jalons franchis au cours du cycle de développement de **SmartOffice**.

Format d'une entrée : **Objectifs** · **Réalisé** · **Décisions & Arbitrages** · **Blocages & Résolutions** · **Prochaines étapes** · **Preuves**.

---

## Vendredi 13 novembre 2026 — Initialisation & Spécifications

- **Objectifs** : Initialiser le dépôt Git, définir le schéma initial des données et esquisser le prototype sous Wokwi.
- **Réalisé** :
  - Création du dépôt `smartoffice-iot` et de son arborescence (`docs/`, `simulation/`, `server/`, `web/`).
  - Rédaction de la première ébauche du contrat d'échange JSON (`docs/data-schema.md`).
  - Schéma de base du circuit Wokwi (`simulation/wokwi/diagram.json`) avec ESP32 et capteurs analogiques.
- **Décisions** :
  - Choix d'un système de supervision strictement en lecture seule (non-invasif).
  - Adoption de la nomenclature des états : `ON`, `OFF`, `COOLING_DETECTED`, `INCONNU`.
- **Blocages** : —
- **Prochaines étapes** : Câbler le circuit Wokwi et tester les lectures brutes des capteurs.
- **Preuves** : Commit initial `chore: initial project structure`.

---

## Samedi 14 novembre 2026 — Circuit Wokwi, Audit LDR & Débogage DS18B20

- **Objectifs** : Finaliser le câblage virtuel Wokwi, intégrer la sonde de température DS18B20 et les 3 LEDs d'état locales.
- **Réalisé** :
  - Câblage des actionneurs de signalisation : 3 LEDs locales sur GPIO 25 (ventilateur), GPIO 26 (lampe) et GPIO 27 (climatiseur).
  - Intégration de la sonde numérique OneWire DS18B20 sur GPIO 15 en remplacement de la thermistance analogique NTC.
  - Audit approfondi du module LDR sur GPIO 35 : identification de la logique analogique inversée (la tension chute sous fort éclairement).
- **Décisions** :
  - **Décision D4** : Adoption du capteur DS18B20 pour son immunité au bruit et sa conversion directe en °C.
  - **Décision D5** : Validation de l'Option B pour la LDR (adaptation logicielle avec seuil `moyenneLampe < 600` sans complexifier le câblage).
- **Blocages & Résolutions** :
  - *Problème* : Le DS18B20 retournait systématiquement `-127.0°C` (`DEVICE_DISCONNECTED_C`).
  - *Résolution* : Ajout de la résistance de rappel (*pull-up*) de 4.7 kΩ entre la broche de données (GPIO 15) et le 3.3V, et respect de la phase d'intégration thermique 12-bit.
- **Prochaines étapes** : Activer la pile Wi-Fi ESP32 et développer le backend Node.js.
- **Preuves** : Traces série Wokwi validant la stabilité des mesures et la lecture correcte de la température.

---

## Dimanche 15 novembre 2026 — Connexion Wi-Fi & Première API Node.js

- **Objectifs** : Connecter l'ESP32 au Wi-Fi virtuel Wokwi, concevoir le premier serveur Node.js / Express et relier un premier dashboard web.
- **Réalisé** :
  - Connexion Wi-Fi fonctionnelle avec le SSID `Wokwi-GUEST`.
  - Développement de la première version d'Express (`server/index.js`, `server/package.json`) avec réception HTTP POST et stockage tampon en RAM.
  - Ébauche du tableau de bord web (`web/app.js`, `web/style.css`) avec interrogation périodique.
- **Décisions** :
  - Hébergement unifié : le serveur Express sert également les fichiers statiques du dossier `web/`.
  - Choix de la plateforme PaaS Render pour le déploiement cloud.
- **Blocages & Résolutions** : —
- **Prochaines étapes** : Optimiser la charge mémoire de l'ESP32 et fluidifier l'interface utilisateur.
- **Preuves** : Réponses HTTP 201 Created validées lors des tests d'ingestion.

---

## Lundi 16 novembre 2026 — Optimisation Embarquée (CSV) & Temps Réel Non-Bloquant

- **Objectifs** : Éliminer la latence du microprogramme ESP32, éradiquer la fragmentation de la RAM et fiabiliser la réactivité des LEDs.
- **Réalisé** :
  - **Refactorisation non-bloquante** : Remplacement de tous les appels bloquants `delay()` par une temporisation cadencée avec `millis()`.
  - **Mesure de température asynchrone** : Configuration du DS18B20 avec `capteurClim.setWaitForConversion(false)`, éliminant l'attente bloquante de 750 ms.
  - **Bascule vers le format CSV** : Abandon de la sérialisation JSON sur l'ESP32. Émission d'une chaîne texte brut ultra-compacte (`"%d,%d,%.1f"`) via un tampon `char[]` statique et l'en-tête `Content-Type: text/plain`.
  - **Mise à niveau du backend Express** : Ajout du middleware `express.text()`, parsing CSV et prise en charge du filtre à moyenne mobile (5 échantillons) directement sur le serveur.
  - Synchronisation instantanée des LEDs locales (latence quasi-nulle).
- **Décisions** :
  - **Décision D7** : Transfert de la charge de mise en forme JSON de l'ESP32 vers le serveur Node.js.
  - **Décision D8** : Architecture temps réel stricte non-bloquante sur le microcontrôleur.
  - **Décision D9** : Centralisation du filtrage anti-bruit des entrées analogiques dans la RAM du serveur.
- **Blocages & Résolutions** :
  - *Problème* : L'instanciation répétée d'objets `String` pour fabriquer du JSON entraînait des saturations de tas (*heap fragmentation*) sur l'ESP32.
  - *Résolution* : L'utilisation de tableaux statiques `char[]` et de `snprintf()` a totalement assaini l'empreinte mémoire du firmware.
- **Prochaines étapes** : Moderniser l'interface graphique web et pallier les limites du *Cold Start* de Render.
- **Preuves** : Trame CSV visualisée dans les logs série (`"1024,450,22.5"`) et consommée avec succès par l'API.

---

## Mardi 17 novembre 2026 — Refonte UX/UI, Gestion du "Stale" & Anti-Cold Start

- **Objectifs** : Améliorer l'expérience utilisateur, gérer les délais de réveil de Render et appliquer la politique de sécurité des données périmées.
- **Réalisé** :
  - **Conception du Splash Screen (`web/index.html`)** : Écran d'accueil élégant avec logo pulsant qui émet une requête d'éveil vers l'API et redirige automatiquement vers le tableau de bord une fois l'initialisation achevée.
  - **Refonte du Dashboard (`web/dashboard.html`)** : Interface moderne alignée sur les maquettes Figma avec typographie soignée, cartes d'équipements modulaires, pastilles de couleur et icônes PNG dédiées.
  - **Gestion de l'obsolescence (*Stale Policy*)** : Si aucune donnée n'est reçue pendant plus de 30 secondes, le serveur l'indique (`stale: true`) et le frontend bascule les cartes à l'état `INCONNU` avec une pastille rouge.
  - **Surveillance matérielle en direct** : Ajout d'une barre d'alerte en pied de page affichant un avertissement critique si la sonde DS18B20 est déconnectée (`tempBrute = -999.0` $\rightarrow$ état `INCONNU`).
  - **Création de la route `/api/health`** : Point d'entrée pour les robots de monitoring (UptimeRobot) pour maintenir le conteneur cloud actif.
- **Décisions** :
  - **Décision D10** : Architecture bi-page (Splash + Dashboard) pour absorber le démarrage à froid de l'infrastructure cloud sans pénaliser l'utilisateur.
  - **Décision D11** : Règle de sécurité : un équipement hors ligne n'est jamais considéré comme éteint.
- **Blocages & Résolutions** :
  - *Problème* : Lors des périodes d'inactivité, Render met le service en veille, provoquant un temps de réponse initial de 30 à 45 secondes.
  - *Résolution* : Le splash screen informe visuellement l'utilisateur pendant que le ping réseau réveille l'instance en arrière-plan.
- **Prochaines étapes** : Réaliser une passe complète de consolidation et de documentation du code source.
- **Preuves** : Tests de simulation de coupure validant le basculement automatique des cartes en `INCONNU` après 30 secondes.

---

## Mercredi 18 novembre 2026 — Consolidation Globale du Code & Documentation Exhaustive

- **Objectifs** : Atteindre un niveau d'excellence irréprochable sur l'ensemble de la documentation et commenter pédagogiquement chaque ligne du code source.
- **Réalisé** :
  - **Documentation du projet** :
    - Réécriture complète de `README.md` servant de portail de référence pour le projet.
    - Mise à niveau exhaustive de `docs/architecture.md` (détail des 4 couches, tableau des broches, diagramme de séquence Mermaid).
    - Mise à jour de `docs/data-schema.md` spécifiant à la fois la trame amont CSV et le contrat aval JSON.
    - Consolidation du registre d'ingénierie `docs/decisions.md` (11 décisions documentées avec justifications).
    - Rédaction du guide backend complet dans `server/README.md`.
  - **Commentage exhaustif du code source** :
    - `simulation/wokwi/sketch.ino` : Documentation pédagogique approfondie (C++/Arduino), détaillant les contraintes matérielles, le mode asynchrone OneWire, le cadencement non-bloquant et l'optimisation mémoire `snprintf`.
    - `server/index.js` : Documentation structurée de chaque middleware, de l'algorithme de moyenne mobile en RAM, des règles d'évaluation d'état et des routes REST.
    - `web/app.js` : Documentation complète de la logique biface (Splash screen vs Dashboard), du polling 1 s, de la gestion des données périmées et des alertes capteurs.
    - `web/index.html` & `web/dashboard.html` : Commentage de la structure sémantique HTML et des liaisons avec le JavaScript.
    - `web/style.css` : Structuration modulaire en 8 sections avec documentation des variables `:root` et des chartes de couleurs.
- **Décisions** : Adoption d'un standard de documentation technique homogène, ultra-explicite et accessible à tous les mainteneurs du projet.
- **Blocages & Résolutions** : —
- **Prochaines étapes** : Démonstration finale et préparation du passage au matériel physique lors de la visite technique.
- **Preuves** : Validation syntaxique globale (`node -c`), intégrité de l'arborescence et code prêt pour la production.
