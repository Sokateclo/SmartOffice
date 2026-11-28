# Câblage ESP32 — SmartOffice MVP

Le montage utilise un ESP32 DevKit, une sonde DS18B20, quatre LDR, deux LEDs d'état, deux LEDs de batterie et une cellule rechargeable 1S de 4,2 V maximum avec module de recharge.

## Raccordements

| Élément | Raccordement |
|---|---|
| DS18B20 — VDD / GND / DATA | 3,3 V / GND / GPIO 15; résistance pull-up 4,7 kΩ entre DATA et 3,3 V |
| LDR 1 à 4 | GPIO 35, 32, 33 et 36, avec pont diviseur adapté |
| LED température | GPIO 25 via résistance série 220 Ω vers GND |
| LED éclairage | GPIO 26 via résistance série 220 Ω vers GND |
| LED rouge batterie faible | GPIO 27 via résistance série 220 Ω vers GND |
| LED verte batterie acceptable | GPIO 14 via résistance série 220 Ω vers GND |
| Mesure cellule — R1 | 10 kΩ entre le positif de la cellule et GPIO 34 |
| Mesure cellule — R2 | 4,7 kΩ entre GPIO 34 et GND |

Le GND de l'ESP32, du module de recharge et du pont de mesure doit être commun. Avec une cellule à 4,2 V, le diviseur 10 kΩ / 4,7 kΩ présente théoriquement environ 1,34 V sur GPIO 34. Vérifier la tension au multimètre avant connexion. Alimenter l'ESP32 par la sortie adaptée du module et respecter la plage d'entrée de la carte; ne pas appliquer la cellule directement sur une broche GPIO.

## Signalisation

- L'ESP32 calcule localement les états et pilote les LEDs; une tâche réseau séparée transmet les valeurs en ligne sans bloquer l'acquisition.
- GPIO 25 suit l'état climatiseur; GPIO 26 suit l'état d'éclairage global (`ON` si au moins trois lectures LDR dépassent 250 ADC).
- Le pourcentage est interpolé linéairement entre 3,3 V = 0 % et 4,2 V = 100 %. Sous 3,4 V, GPIO 27 clignote 150 ms toutes les 2 secondes; au-dessus de 4,1 V, GPIO 14 s'allume. Dans la plage intermédiaire, les deux LEDs batterie restent éteintes.
- Une tension estimée hors de 2,5–4,5 V est considérée invalide et éteint les deux LEDs batterie. Le pont et l'ADC doivent être calibrés au multimètre.
- Vérifier la polarité : anode (patte longue) vers GPIO à travers la résistance, cathode (patte courte) vers GND. La LED d'éclairage du prototype ne s'allumait pas car elle était branchée à l'envers; sa polarité a été corrigée.

## Firmware et diagnostic

Ouvrir `demo_mvp.ino` dans l'IDE Arduino, installer OneWire et DallasTemperature, puis renseigner les identifiants Wi-Fi dans la configuration locale. Le firmware transmet chaque seconde `tempC,ldr35ADC,ldr32ADC,ldr33ADC,ldr36ADC,batteryVoltageV`; le dernier champ est la tension batterie en volts. Sans Wi-Fi, l'acquisition, les LEDs et le moniteur série continuent. Les événements ESP32 sont envoyés à `/api/logs` lorsque le réseau est disponible.
