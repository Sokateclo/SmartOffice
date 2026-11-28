# Journal de projet — SmartOffice

Ce journal suit les étapes de réalisation du prototype de supervision d'une salle. Les dates ci-dessous reprennent les jalons de développement consignés dans le projet.

## 13 novembre 2026 — Initialisation

- Création de l'arborescence du dépôt et définition du besoin de supervision de la température et de l'éclairage.
- Choix d'une architecture de mesure en lecture seule autour d'un ESP32.
- Préparation du contrat de données et du circuit de validation virtuel.

## 14 novembre 2026 — Acquisition des mesures

- Raccordement de la sonde DS18B20 au GPIO 15 et intégration du bus 1-Wire.
- Raccordement de la LDR au GPIO 35 et vérification de la lecture analogique.
- Résolution des lectures DS18B20 à `-127 °C` par l'ajout d'une résistance de rappel de 4,7 kΩ entre la ligne de données et le 3,3 V.
- Validation des deux LEDs locales sur les GPIO 25 et 26.

## 15–17 novembre 2026 — Transmission et interface

- Mise en place du serveur Node.js / Express pour recevoir les trames de mesure et servir le tableau de bord.
- Développement du frontend avec deux cartes d'état et des alertes de mesure.
- Déploiement du service sur Render et ajout d'un écran de chargement pour son démarrage à froid.
- Ajout de la détection de données périmées après 30 secondes sans réception.

## 18–23 novembre 2026 — Fiabilisation

- Adoption du format texte CSV `temp,ldr` entre l'ESP32 et le serveur.
- Passage au cadencement non bloquant avec `millis()` et lancement asynchrone de la conversion DS18B20.
- Traitement indépendant des mesures valides et invalides afin qu'une panne isolée soit affichée comme `INCONNU`.
- Ajout d'une moyenne mobile de cinq échantillons pour la mesure de luminosité.

## 24–27 novembre 2026 — Câblage final et validation du MVP

- Assemblage portatif avec une alimentation de quatre piles de 1,5 V raccordées à VIN.
- Validation du seuil climatiseur : `ON` si T ≤ 29,0 °C et `OFF` si T > 29,0 °C.
- Validation du seuil d'éclairage : `ON` si ADC > 1000 et `OFF` si ADC ≤ 1000.
- Vérification de la transmission vers le serveur, de l'affichage des deux équipements et du signalement d'une mesure invalide.

## 28 novembre 2026 — Affichage de l'estimation batterie

- Ajout d'une lecture analogique du bloc de piles sur GPIO 34, avec un pont diviseur de 10 kΩ côté batterie et 4,7 kΩ côté GND.
- Extension de la trame CSV à `temp,ldr,batterie` et ajout d'une troisième carte au tableau de bord.
- Ajout d'une LED d'alerte dédiée sur GPIO 27, activée par une impulsion non bloquante de 150 ms toutes les 2 secondes lorsque la tension estimée est faible.
- L'estimation est signalée comme non calibrée; le serveur conserve la compatibilité avec les trames à deux champs.
