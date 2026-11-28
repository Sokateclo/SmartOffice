# Journal de projet — SmartOffice

Ce journal suit les étapes de réalisation du prototype de supervision d'une salle. Les dates ci-dessous reprennent les jalons de développement consignés dans le projet.

## 13 novembre 2026 — Initialisation

- Création de l'arborescence du dépôt et définition du besoin de supervision de la température et de l'éclairage.
- Choix d'une architecture de mesure en lecture seule autour d'un ESP32.
- Préparation du contrat de données et du circuit de validation virtuel.

## 14 novembre 2026 — Acquisition des mesures

- Raccordement de la sonde DS18B20 au GPIO 15 et intégration du bus 1-Wire.
- Raccordement des entrées analogiques LDR et vérification des lectures ADC.
- Résolution des lectures DS18B20 à `-127 °C` par l'ajout d'une résistance de rappel de 4,7 kΩ entre la ligne de données et le 3,3 V.
- Validation des deux LEDs locales sur les GPIO 25 et 26.

## 15–17 novembre 2026 — Transmission et interface

- Mise en place du serveur Node.js / Express pour recevoir les trames de mesure et servir le tableau de bord.
- Développement du frontend avec deux cartes d'état et des alertes de mesure.
- Déploiement du service sur Render et ajout d'un écran de chargement pour son démarrage à froid.
- Ajout de la détection de données périmées après 30 secondes sans réception.

## 18–23 novembre 2026 — Fiabilisation

- Adoption d'un format texte CSV compact entre l'ESP32 et le serveur.
- Passage au cadencement non bloquant avec `millis()` et lancement asynchrone de la conversion DS18B20.
- Traitement indépendant des mesures valides et invalides afin qu'une panne isolée soit affichée comme `INCONNU`.
- Validation du traitement indépendant des mesures de luminosité.

## 24–27 novembre 2026 — Câblage final et validation du MVP

- Assemblage portatif avec une alimentation de quatre piles de 1,5 V raccordées à VIN.
- Validation du seuil climatiseur : `ON` si T ≤ 29,0 °C et `OFF` si T > 29,0 °C.
- Validation de la synthèse lumineuse : `ON` si au moins trois LDR dépassent 250 ADC.
- Vérification de la transmission vers le serveur, de l'affichage des équipements et du signalement d'une mesure invalide.

## 28 novembre 2026 — Affichage de l'estimation batterie

- Ajout d'une lecture analogique du bloc de piles sur GPIO 34, avec un pont diviseur de 10 kΩ côté batterie et 4,7 kΩ côté GND.
- Ajout d'une mesure de batterie et d'une carte batterie au tableau de bord.
- Ajout d'une LED d'alerte dédiée sur GPIO 27, activée par une impulsion non bloquante de 150 ms toutes les 2 secondes lorsque la tension estimée est faible.
- L'estimation est signalée comme non calibrée.

## 28 novembre 2026 — Extension multi-capteurs et économie d'énergie

- Passage à quatre LDR sur GPIO 35, 32, 33 et 36; l'état global est activé si au moins trois valeurs dépassent 250 ADC.
- Ajout de la LED batterie chargée sur GPIO 14, allumée au-dessus de 4,10 V; la LED batterie faible reste sur GPIO 27 sous 3,40 V.
- Adoption d'une trame à six champs et de sept cartes web : synthèse d'éclairage, quatre LDR, température et batterie.
- Réduction du trafic Wi-Fi à une trame toutes les dix secondes, activation de Wi-Fi power save et conversion DS18B20 asynchrone en 10 bits.
