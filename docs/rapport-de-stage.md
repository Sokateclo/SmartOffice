# Résumé du rapport de stage — SmartOffice

## Résumé

SmartOffice est un prototype IoT de supervision d'une salle, réalisé pendant un stage académique chez BFT Group. L'ESP32 calcule localement les états de température, de lumière et de batterie, pilote les LEDs même hors ligne, puis transmet ses mesures à un serveur Node.js / Express hébergé sur Render. Le site présente trois cartes : climatisation, éclairage global et batterie.

La décision climatique passe à `ON` lorsque T ≤ 29,0 °C; l'éclairage global passe à `ON` si au moins trois LDR dépassent 250 ADC. La tension batterie utilise le pont diviseur et une interpolation linéaire entre 3,3 V = 0 % et 4,2 V = 100 %. L'estimation reste à calibrer.

## Architecture et câblage

- DS18B20 sur GPIO 15 avec résistance pull-up de 4,7 kΩ.
- LDR sur GPIO 35, 32, 33 et 36.
- Pont de mesure batterie 10 kΩ côté positif et 4,7 kΩ côté GND, point milieu sur GPIO 34; masse commune.
- LEDs de climatisation, d'éclairage, de batterie faible et d'état batterie sur GPIO 25, 26, 27 et 14.
- Le module de recharge alimente l'ESP32 par sa sortie adaptée, suivant la plage admise par la carte.
- Le CSV transmis chaque seconde quand le Wi-Fi est disponible est `tempC,ldr35ADC,ldr32ADC,ldr33ADC,ldr36ADC,batteryVoltageV`.
- Le navigateur reçoit trois mesures déjà formatées. L'API collecte les journaux ESP32 et web et les rend exportables.

## Réalisation et validation

Le firmware utilise `millis()` pour les tâches périodiques, une conversion DS18B20 asynchrone en 10 bits, le mode économie d'énergie Wi-Fi et une tâche réseau dédiée. Le serveur valide chaque champ indépendamment et marque les données périmées après 30 secondes. L'ESP32 n'a pas besoin de la réponse serveur pour commander les LEDs.

La polarité de la LED d'éclairage a été inversée sur la plaque d'essai; la correction du branchement a rétabli son allumage lorsque le serveur renvoie `LIGHT=ON`. Les journaux série affichent notamment les mesures brutes, les états calculés et les réponses HTTP.

## Limite de l'estimation batterie

La conversion de l'ADC dépend de la référence réelle de la carte et du pont diviseur. La relation entre tension et pourcentage dépend aussi de la cellule, de sa température, de son courant de charge ou de décharge et de son temps de repos. L'indication de charge est donc un ordre de grandeur. Elle doit être comparée à un multimètre et étalonnée avant d'être utilisée comme mesure fiable.

## Difficultés techniques

- Lecture DS18B20 à `-127 °C`, corrigée par la résistance pull-up et la gestion des erreurs.
- Délais bloquants, remplacés par `millis()` et la conversion asynchrone.
- Démarrage à froid du service Render, pris en charge par l'écran de chargement.
- Gestion séparée des capteurs défaillants avec affichage `INCONNU`.
