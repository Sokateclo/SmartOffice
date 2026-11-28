# Câblage ESP32 — SmartOffice MVP

Ce montage utilise un ESP32 DevKit, une sonde DS18B20, quatre LDR, deux LEDs d'état, deux LEDs batterie et un bloc de quatre piles de 1,5 V.

## Raccordements

| Élément | Raccordement |
|---|---|
| DS18B20 — VDD | 3,3 V de l'ESP32 |
| DS18B20 — GND | GND de l'ESP32 |
| DS18B20 — DATA | GPIO 15; ajouter une résistance de rappel de 4,7 kΩ entre DATA et 3,3 V |
| LDR 1 à 4 | Entrées analogiques GPIO 35, 32, 33 et 36, selon le câblage du diviseur |
| Résistances de mesure LDR | Chaque LDR forme un pont diviseur avec une résistance de 10 kΩ vers GND |
| LED température | GPIO 25, avec résistance série de 220 Ω, puis GND |
| LED éclairage | GPIO 26, avec résistance série de 220 Ω, puis GND |
| LED rouge d'alerte batterie | GPIO 27, avec résistance série de 220 Ω, puis GND |
| LED verte batterie chargée | GPIO 14, avec résistance série de 220 Ω, puis GND |
| Bloc de quatre piles | Positif 6 V vers VIN et négatif vers GND |
| Mesure de batterie — résistance haute R1 | 10 kΩ entre le positif du bloc de piles et GPIO 34 |
| Mesure de batterie — résistance basse R2 | 4,7 kΩ entre GPIO 34 et GND |

GPIO 32, 33, 35 et 36, ainsi que GPIO 34, sont lus comme entrées analogiques 12 bits. La valeur des LDR augmente avec l'éclairement dans le câblage indiqué. Le pont de batterie doit partager le GND avec l'ESP32. Avec R1 en haut et R2 en bas, 6 V donnent environ 1,92 V sur GPIO 34.

## Règles de signalisation

- Le serveur calcule les états de température, d'éclairage majoritaire et de batterie, puis les retourne dans la réponse HTTP.
- L'ESP32 applique les états reçus aux LEDs GPIO 25, 26, 27 et 14; il ne compare pas les capteurs aux seuils.
- La LED faible clignote 150 ms toutes les 2 secondes lorsque le serveur renvoie `BATTERY=FAIBLE`.
- Une lecture invalide du DS18B20 (valeur sentinelle `-127 °C`) est transmise telle quelle; le serveur la rejette et renvoie un état inconnu.

## Firmware

Ouvrir `demo_mvp.ino` dans l'IDE Arduino, installer les bibliothèques OneWire et DallasTemperature, puis renseigner le SSID et le mot de passe Wi-Fi. Le firmware transmet toutes les 10 secondes les valeurs brutes `tempC,ldr35ADC,ldr32ADC,ldr33ADC,ldr36ADC,batteryADC`. Le serveur calcule l'estimation de tension, les états et les libellés. Le moniteur série à 115200 bauds affiche les valeurs brutes, les réponses HTTP et les erreurs; les événements ESP32 sont transférés à `/api/logs` quand le réseau est disponible.

Respecter la polarité du bloc de piles et vérifier le câblage hors tension avant de mettre le prototype sous tension. Ne pas placer la résistance de 4,7 kΩ côté positif avec la résistance de 10 kΩ vers GND : dans cette configuration, 6 V produiraient environ 4,08 V sur GPIO 34.
