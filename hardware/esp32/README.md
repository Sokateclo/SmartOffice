# Câblage ESP32 — SmartOffice MVP

Ce montage utilise un ESP32 DevKit, une sonde DS18B20, une LDR, deux LEDs et un bloc de quatre piles de 1,5 V.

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
| Bloc de quatre piles | Positif 6 V vers VIN et négatif vers GND |

Le GPIO 35 est une entrée ADC1; sa conversion est configurée sur 12 bits. La valeur augmente avec l'éclairement dans le câblage indiqué.

## Règles de signalisation

- La LED de température sur GPIO 25 s'allume pour une mesure valide lorsque T ≤ 29,0 °C.
- La LED d'éclairage sur GPIO 26 s'allume lorsque la valeur ADC de la LDR est supérieure à 1000.
- Une lecture invalide du DS18B20 est transmise comme `ERR` et n'allume pas la LED de température.

## Firmware

Ouvrir `demo_mvp.ino` dans l'IDE Arduino, installer les bibliothèques OneWire et DallasTemperature, puis renseigner le SSID et le mot de passe Wi-Fi. Le firmware transmet périodiquement la trame texte `temp,ldr` au serveur configuré dans le code.

Respecter la polarité du bloc de piles et vérifier le câblage hors tension avant de mettre le prototype sous tension.
