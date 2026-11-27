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
  - **Conception du Splash Screen (`web/index.html`)** : Écran d'accueil avec logo pulsant qui émet une requête d'éveil vers l'API et redirige automatiquement vers le tableau de bord une fois l'initialisation achevée.
  - **Refonte du Dashboard (`web/dashboard.html`)** : Interface moderne alignée sur les maquettes Figma avec typographie soignée, cartes d'équipements modulaires, pastilles de couleur et icônes PNG dédiées.
  - **Gestion de l'obsolescence (*Stale Policy*)** : Si aucune donnée n'est reçue pendant plus de 30 secondes, le serveur l'indique (`stale: true`) et le frontend bascule les cartes à l'état `INCONNU` avec une pastille rouge.
  - **Surveillance matérielle en direct** : Ajout d'une barre d'alerte en pied de page affichant un avertissement critique si un capteur est déconnecté.
  - **Création de la route `/api/health`** : Point d'entrée pour les robots de supervision (UptimeRobot) pour maintenir le conteneur cloud actif.
- **Décisions** :
  - **Décision D10** : Architecture bi-page (Splash + Dashboard) pour absorber le démarrage à froid de l'infrastructure cloud sans pénaliser l'utilisateur.
  - **Décision D11** : Règle de sécurité : un équipement hors ligne n'est jamais considéré comme éteint.
- **Blocages & Résolutions** :
  - *Problème* : Lors des périodes d'inactivité, Render met le service en veille, provoquant un temps de réponse initial de 30 à 45 secondes.
  - *Résolution* : Le splash screen informe visuellement l'utilisateur pendant que le ping réseau réveille l'instance en arrière-plan.
- **Prochaines étapes** : Préparer la transition vers le matériel réel et fiabiliser la détection.
- **Preuves** : Tests de simulation de coupure validant le basculement automatique des cartes en `INCONNU` après 30 secondes.

---

## Lundi 23 novembre 2026 — Correction Détection Courant RMS, Parsing Tolérant & Rigueur Métrologique

- **Objectifs** : Résoudre le faux positif critique de détection de courant sur matériel réel, fiabiliser la gestion d'erreur serveur ("ERR"), corriger les unités physiques et documenter les limites de sécurité.
- **Réalisé** :
  - **Calcul efficace RMS sur SCT-013 (`hardware/esp32/smartoffice_reel.ino`)** :
    - Élimination de la lecture analogique instantanée brute qui lisait en permanence le point de repos à 1.65 V (~2048 ADC soit 1 A fictif).
    - Implémentation de la fonction `mesurerCourantRMS_mA()` : échantillonnage sur 40 ms (2 périodes à 50 Hz), soustraction dynamique du point milieu DC, calcul RMS et application du ratio $2000:1$ avec charge $100\ \Omega$.
    - Émission de la valeur efficace en mA (ex: 520 mA pour 0.52 A, 0 au repos).
  - **Parsing tolérant aux fautes (`server/index.js`)** :
    - Réécriture complète de l'ingestion `POST /api/measurements` : si un champ vaut `"ERR"` ou une sentinelle (`-999.0`), le serveur assigne `value: null` et `state: "INCONNU"` pour le composant concerné et valide la trame en HTTP 201 Created.
    - L'alerte "Capteur HS" se déclenche désormais fidèlement sur le tableau de bord web.
    - Rejet HTTP 400 strictement conservé pour les trames corrompues (< 3 champs).
  - **Correction métrologique de l'unité de la LDR** :
    - Remplacement de l'unité abusive `"lux"` par `"ADC"` dans le serveur, le schéma de données et l'affichage web.
  - **Assainissement des délais bloquants firmware** :
    - Remplacement des `delay()` résiduels dans `connecterWiFi()` par une machine d'état asynchrone non-bloquante avec `millis()`.
  - **Documentation et transparence académique** :
    - Formalisation de la décision **D12** sur `client.setInsecure()` comme compromis de prototypage et rappel de la piste d'industrialisation (certificat racine X.509).
    - Ajustement du rapport de stage (`docs/rapport-de-stage.md`) en étiquetant `[À MESURER]` les valeurs non mesurées physiquement et en rappelant que la validation a été opérée sous Wokwi.
- **Décisions** :
  - **Décision D12** : Documentation du compromis TLS `client.setInsecure()`.
  - **Décision D13** : Calcul efficace RMS 40 ms pour le SCT-013.
  - **Décision D14** : Adoption de l'unité standard `"ADC"` pour la photorésistance.
- **Blocages & Résolutions** :
  - *Problème* : L'envoi de `"ERR"` provoquait une erreur 400 ("Donnees numeriques corrompues") et bloquait la transmission.
  - *Résolution* : Séparation stricte de la validation structurelle de la trame et de l'évaluation unitaire par capteur.
- **Preuves** : Tests automatisés validés pour les payloads `"1024,450,22.5"`, `"ERR,450,22.5"` et `"1024,ERR,-999.0"`.


---

## Mercredi 25 novembre 2026 — Calibration du DS18B20 réel & Mise à jour du seuil à 20°C

- **Objectifs** : Câblage du matériel réel.
- **Réalisé** : Test du DS18B20 réel (validé à ~19.5°C). Changement du seuil métier à 20°C dans le code (`simulation/wokwi/sketch.ino`, `hardware/esp32/smartoffice_reel.ino`, `server/index.js`) et la documentation (`docs/decisions.md`, `docs/journal.md`).
- **Décisions & Arbitrages** : **Décision D15** — Abaissement de la contrainte thermique à $20.0^\circ\text{C}$ pour détecter le refroidissement plus tôt en conditions réelles.
- **Blocages & Résolutions** : —
- **Prochaines étapes** : Câblage du SCT-013.
- **Preuves** : Mesures DS18B20 validées à ~19.5°C sur banc réel.


---

## Mercredi 25 novembre 2026 (Suite) — Plage de confort 18-25°C & Plan de câblage SCT-013

- **Objectifs** : Finaliser la documentation du câblage SCT-013 et adapter la logique métier du climatiseur à une plage de confort.
- **Réalisé** : Validation du condensateur $22\ \mu\text{F}$. Rédaction du plan de câblage SCT-013 dans `docs/materiel-reel.md` (options d'installation Démo Serveur et Tableau Électrique). Modification de la logique de seuil métier pour la climatisation (plage $18^\circ\text{C} - 25^\circ\text{C} \rightarrow$ `ON`, hors plage $\rightarrow$ `OFF`).
- **Décisions & Arbitrages** : **Décisions D16 & D17** — Plage de confort 18-25°C et préservation de la multiprise d'origine par l'usage d'une rallonge dédiée.
- **Blocages & Résolutions** : —
- **Prochaines étapes** : Assemblage physique du circuit SCT-013 et intégration des 4 LDRs.
- **Preuves** : Mises à jour validées sur les firmwares (`sketch.ino`, `smartoffice_reel.ino`), le serveur (`server/index.js`) et la documentation.


---

## Vendredi 27 novembre 2026 — Finalisation MVP, Alimentation 6V (VIN) & Seuil 29°C

- **Objectifs** : Finaliser la version MVP de démonstration (1 salle, 2 capteurs, 2 LEDs) et rendre le dispositif portatif.
- **Réalisé** :
  - Validation du câblage physique définitif : DS18B20 sur `GPIO 15` (+ pull-up $4.7\text{ k}\Omega$), LDR unique sur `GPIO 35` (+ $10\text{ k}\Omega$), LED Température sur `GPIO 25`, LED Lumière sur `GPIO 26`.
  - Passage à une alimentation portative autonome de **6V (4 piles de 1.5V branchées sur la broche VIN)**.
  - Mise à jour de la logique métier dans `hardware/esp32/demo_mvp.ino` et `server/index.js` : température `ON` si $T \ge 29.0^\circ\text{C}$ (trop chaud) et lumière `ON` si $\text{ADC} > 1000$.
  - Simplification du dashboard (`web/dashboard.html`, `web/app.js`, `web/style.css`) à 2 cartes (**Climatiseur** et **Éclairage**) avec ajout de la fenêtre modale **"À propos du projet"**.
  - Mise à jour complète de `README.md`, `docs/materiel-reel.md`, `docs/decisions.md` et `docs/rapport-de-stage.md`.
- **Décisions & Arbitrages** : **Décisions D21, D22 & D23** — Abandon définitif du capteur de courant et des LDR multiples, seuil d'alerte chaleur à $29.0^\circ\text{C}$, seuil LDR à $1000\text{ ADC}$ et alimentation 6V sur VIN.
- **Blocages & Résolutions** : —
- **Prochaines étapes** : Démonstration finale devant le jury / BFT GROUP.
- **Preuves** : Tests API locaux validés avec les trames `"31.5,3800"`, `"24.0,500"` et `"ERR,1200"`.
