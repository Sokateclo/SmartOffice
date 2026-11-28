# Guide de câblage SmartOffice

Le prototype utilise un ESP32 DevKit, une sonde DS18B20, quatre LDR, quatre LEDs avec résistances de limitation, un pont diviseur de tension et une cellule rechargeable 1S de 4,2 V maximum avec son module de recharge.

## Alimentation et mesure de la cellule

- Alimenter la carte depuis la sortie prévue à cet effet sur le module de recharge, en respectant sa documentation et la tension admise par la carte. Ne pas connecter directement une cellule à une broche GPIO.
- Pour mesurer la cellule, relier R1 = 10 kΩ entre le positif de la cellule et GPIO 34, puis R2 = 4,7 kΩ entre GPIO 34 et GND. Le négatif de la cellule, le GND du module et le GND de l'ESP32 doivent être communs.
- Avec une cellule à 4,2 V, ce pont fournit théoriquement environ 1,34 V sur GPIO 34. Vérifier ce point au multimètre avant branchement et conserver une marge sous la limite ADC de la carte.
- La conversion ADC et l'estimation de charge ne sont pas étalonnées : comparer les valeurs à un multimètre avant de se fier aux indicateurs.

## Broches

| ESP32 | Composant | Rôle |
|---|---|---|
| GPIO 15 | DS18B20 DQ | Température; pull-up 4,7 kΩ vers 3,3 V |
| GPIO 35, 32, 33, 36 | LDR 1 à 4 | Lecture ADC |
| GPIO 34 | Point milieu du pont cellule | Lecture ADC |
| GPIO 25 | LED température, résistance 220 Ω | État climatiseur |
| GPIO 26 | LED éclairage, résistance 220 Ω | État global des LDR |
| GPIO 27 | LED rouge batterie, résistance 220 Ω | Clignote sous 3,4 V |
| GPIO 14 | LED verte batterie, résistance 220 Ω | S'allume au-dessus de 4,1 V |

Pour chaque LDR, utiliser un pont diviseur : LDR entre 3,3 V et son GPIO, résistance de 10 kΩ entre GPIO et GND. Dans le câblage du prototype, la valeur ADC augmente avec l'éclairement.

## Signalisation et comportement

- L'ESP32 calcule localement les états; le serveur reproduit ces calculs pour le tableau de bord.
- La LED d'éclairage GPIO 26 suit la décision majoritaire : au moins trois LDR sur quatre au-dessus de 250 ADC.
- Sous 3,4 V, la LED GPIO 27 clignote par impulsions non bloquantes de 150 ms toutes les deux secondes. Au-dessus de 4,1 V, GPIO 14 s'allume; dans la plage intermédiaire, ces deux voyants restent éteints.
- Le pourcentage affiché est une interpolation linéaire entre 3,3 V = 0 % et 4,2 V = 100 %, pas une mesure exacte de capacité restante. Une valeur hors plage de 2,5 à 4,25 V devient `INCONNU`.
- Vérifier la polarité des LEDs : anode (patte longue) vers la sortie GPIO via la résistance, cathode (patte courte) vers GND. Une LED branchée à l'envers ne s'allumera pas même si l'état logiciel vaut `ON`.
