# Guide de câblage SmartOffice

Le prototype utilise un ESP32 DevKit, un DS18B20, quatre LDR, quatre LEDs avec résistances de limitation, un pont diviseur de tension et quatre piles de 1,5 V.

## Alimentation

- Positif du bloc 6 V vers VIN de l'ESP32.
- Négatif du bloc vers le GND commun.
- Le pont diviseur de batterie doit partager cette masse.

## Broches

| ESP32 | Composant | Rôle |
|---|---|---|
| GPIO 15 | DS18B20 DQ | Température; pull-up 4,7 kΩ vers 3,3 V |
| GPIO 35 | LDR 1 | Lecture ADC |
| GPIO 32 | LDR 2 | Lecture ADC |
| GPIO 33 | LDR 3 | Lecture ADC |
| GPIO 36 | LDR 4 | Lecture ADC (entrée seulement) |
| GPIO 34 | Point milieu du diviseur batterie | Lecture ADC de la tension estimée |
| GPIO 25 | LED température, résistance 220 Ω | État climatiseur |
| GPIO 26 | LED éclairage, résistance 220 Ω | Majorité des LDR |
| GPIO 27 | LED rouge batterie, résistance 220 Ω | Impulsion batterie faible |
| GPIO 14 | LED verte batterie, résistance 220 Ω | Batterie chargée |

## Ponts de mesure

Pour chaque LDR, utiliser un pont diviseur : LDR entre 3,3 V et son GPIO, résistance de 10 kΩ entre le GPIO et GND. La lecture ADC augmente avec l'éclairement.

Pour mesurer le bloc de piles, câbler R1 = 10 kΩ entre le positif 6 V et GPIO 34, puis R2 = 4,7 kΩ entre GPIO 34 et GND. Le point milieu vaut environ 1,92 V pour 6 V en entrée. Vérifier le câblage avant de connecter GPIO 34.

## Calculs serveur et signalisation locale

- Les seuils climatiseur, majorité LDR et batterie sont évalués par le serveur.
- L'ESP32 applique les états renvoyés par le serveur aux LEDs GPIO 25, 26, 27 et 14; il ne recalcule pas ces états.
- Lorsque le serveur retourne `BATTERY=FAIBLE`, la LED rouge GPIO 27 émet 150 ms toutes les 2 secondes.

Les seuils batterie sont des consignes de démonstration; la tension calculée par le serveur depuis l'ADC reste une estimation non calibrée et doit être rapprochée de la chimie réelle des piles.
