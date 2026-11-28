# Câblage ESP32 — SmartOffice MVP

Ce montage utilise un ESP32 DevKit, une sonde DS18B20, une LDR, deux LEDs d'état, une LED d'alerte batterie et un bloc de quatre piles de 1,5 V.

## Raccordements

| Élément | Raccordement |
|---|---|
| DS18B20 — VDD | 3,3 V de l'ESP32 |
| DS18B20 — GND | GND de l'ESP32 |
| DS18B20 — DATA | GPIO 15; ajouter une résistance de rappel de 4,7 kΩ entre DATA et 3,3 V |
| LDR | Entre 3,3 V et GPIO 35 |
| Résistance de 10 kΩ | Entre GPIO 35 et GND, pour former le pont diviseur |
| LED température | GPIO 25, avec résistance série de 220 Ω, puis GND |
| LED éclairage | GPIO 26, avec résistance série de 220 Ω, puis GND |
| LED rouge d'alerte batterie | GPIO 27, avec résistance série de 220 Ω, puis GND |
| Bloc de quatre piles | Positif 6 V vers VIN et négatif vers GND |
| Mesure de batterie — résistance haute R1 | 10 kΩ entre le positif du bloc de piles et GPIO 34 |
| Mesure de batterie — résistance basse R2 | 4,7 kΩ entre GPIO 34 et GND |

GPIO 35 et GPIO 34 sont des entrées ADC1; la conversion est configurée sur 12 bits. La valeur de GPIO 35 augmente avec l'éclairement dans le câblage indiqué. Le pont de batterie doit partager le GND avec l'ESP32. Avec R1 en haut et R2 en bas, 6 V donnent environ 1,92 V sur GPIO 34.

## Règles de signalisation

- La LED de température sur GPIO 25 s'allume pour une mesure valide lorsque T ≤ 29,0 °C.
- La LED d'éclairage sur GPIO 26 s'allume lorsque la valeur ADC de la LDR est supérieure à 1000.
- Si la tension estimée descend sous 3,4 V et reste au-dessus de 2,0 V, la LED rouge sur GPIO 27 émet une impulsion de 150 ms toutes les 2 secondes. Cette alerte ne masque pas l'état de température.
- Une lecture invalide du DS18B20 est transmise comme `ERR` et n'allume pas la LED de température.

## Firmware

Ouvrir `demo_mvp.ino` dans l'IDE Arduino, installer les bibliothèques OneWire et DallasTemperature, puis renseigner le SSID et le mot de passe Wi-Fi. Le firmware transmet périodiquement la trame texte `temp,ldr,batterie` au serveur configuré dans le code. La valeur batterie est une estimation issue de la conversion ADC, pas une mesure calibrée.

Respecter la polarité du bloc de piles et vérifier le câblage hors tension avant de mettre le prototype sous tension. Ne pas placer la résistance de 4,7 kΩ côté positif avec la résistance de 10 kΩ vers GND : dans cette configuration, 6 V produiraient environ 4,08 V sur GPIO 34.
