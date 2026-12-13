# Résumé du rapport de stage - SmartOffice

## Cadre et Entreprise (BFT Group)

Stage académique de 2ème année (INSTI-Lokossa, Génie Électrique et Informatique - Option Informatique et Télécommunications) réalisé du **02 au 28 novembre 2026** au sein de **BFT Group** (*Banking and Financial Technologies Group*), startup fintech basée à Cotonou (Bénin, quartier Cadjehoun) tournée vers l'inclusion financière, la microfinance et la cybersécurité.

* **Fondation et direction** : Née en 2017 ; PDG : **M. Amos Amour AVOCE** ; Co-fondateur : **M. KOUETE Olivier Talonlack**.
* **Équipe d'encadrement** : **M. Aimé DEGBEY** (Chef du service Recherche et Développement) et **M. Kim Myung Godwin Emmanuel ETOUH** (tuteur de stage).

## Résumé technique (MVP)

SmartOffice est un prototype IoT portatif et non invasif (en lecture seule, sans intervention sur le réseau 230 V) de supervision environnementale d'une salle. L'ESP32 lit les capteurs en temps réel, pilote les LEDs locales puis transmet chaque seconde une trame CSV vers un serveur Node.js / Express hébergé sur Render. Le tableau de bord web affiche trois cartes : **Climatiseur**, **Éclairage** et **Batterie**.

* **Climatiseur (DS18B20, GPIO 15)** : état `ON` lorsque `T <= 29,0 °C`, `OFF` si `T > 29,0 °C`, `INCONNU` si `"ERR"`.
* **Éclairage (4 LDR, GPIO 35, 32, 33, 36)** : état `ON` si au moins 3 lectures sur 4 dépassent `250` ADC, `OFF` sinon.
* **Batterie (GPIO 34)** : suivi basé sur des seuils de tension (`PLEINE` > 4,10 V, `FAIBLE` < 3,40 V, `OK` entre les deux, `INCONNU` hors plage), sans pourcentage, pour privilégier la fiabilité et la simplicité.

## Architecture et câblage

* **DS18B20** sur `GPIO 15` (bus 1-Wire avec résistance pull-up de 4,7 kΩ vers 3,3 V).
* **4 LDR** sur `GPIO 35, 32, 33 et 36` (ponts diviseurs avec résistances de 10 kΩ au GND).
* **Batterie** sur `GPIO 34` (pont diviseur 10 kΩ côté positif / 4,7 kΩ côté GND, cellule 1S 4,2 V max).
* **4 LEDs locales** : climatiseur (`GPIO 25`), éclairage (`GPIO 26`), batterie faible (`GPIO 27`, clignote sous 3,40 V) et batterie pleine (`GPIO 14`, allumée au-dessus de 4,10 V).
* **Trame CSV transmise** : `temp,ldr1,ldr2,ldr3,ldr4,batterieV` (la surveillance de débogage sur moniteur série est réservée aux erreurs critiques).

## Difficultés rencontrées

* Lecture DS18B20 à `-127 °C`, corrigée par la résistance pull-up de 4,7 kΩ et la sentinelle `"ERR"`.
* Délais bloquants, remplacés par un cadencement non bloquant avec `millis()`.
* Démarrage à froid (*Cold Start*) du service Render, masqué par l'écran de chargement web.
* Traitement isolé des capteurs défaillants (`INCONNU` sans rejeter le reste de la trame).

## Conclusion et Perspectives

Le prototype SmartOffice valide une chaîne IoT *Edge-to-Cloud* complète et réactive en temps réel. À terme, une évolution pourra intégrer un capteur de courant et le mode *Deep Sleep* pour renforcer le suivi et l'autonomie énergétique.
