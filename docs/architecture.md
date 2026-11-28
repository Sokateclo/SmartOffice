# Architecture technique — SmartOffice MVP

SmartOffice supervise la température et l'éclairage d'une salle et fournit une estimation de la tension du bloc de piles. Le prototype comprend un ESP32 DevKit, une sonde DS18B20, une photorésistance LDR, deux LEDs d'état, une LED d'alerte batterie et un serveur web.

```text
DS18B20 (GPIO 15) ─┐                         ┌─ LED température (GPIO 25)
                   ├─ ESP32 ── Wi-Fi/HTTP ── Node.js/Render ── Dashboard web
LDR (GPIO 35) ─────┘                         └─ LED éclairage (GPIO 26)
          Alimentation : 4 piles de 1,5 V (6 V) vers VIN
```

## Matériel et acquisition

| Élément | Broche ESP32 | Rôle |
|---|---:|---|
| DS18B20 | GPIO 15 | Mesure numérique de la température en °C, avec une résistance de rappel de 4,7 kΩ vers 3,3 V |
| LDR et résistance de 10 kΩ | GPIO 35 (ADC1) | Mesure analogique de la luminosité, valeur ADC de 0 à 4095 |
| LED température | GPIO 25 | Allumée lorsque la température valide est inférieure ou égale à 29,0 °C |
| LED éclairage | GPIO 26 | Allumée lorsque la valeur LDR dépasse 1000 ADC |
| Bloc de quatre piles de 1,5 V | VIN | Alimentation portative de 6 V |
| Pont diviseur de batterie (10 kΩ en haut, 4,7 kΩ en bas) | GPIO 34 (ADC1) | Estimation locale de la tension du bloc |
| LED rouge d'alerte batterie avec résistance de 220 Ω | GPIO 27 | Impulsion de 150 ms toutes les 2 secondes sous 3,4 V |

La LDR est câblée en pont diviseur avec la photorésistance vers 3,3 V et la résistance de 10 kΩ vers GND. Le pont de mesure de batterie partage le GND : 10 kΩ relie le positif des piles à GPIO 34 et 4,7 kΩ relie GPIO 34 à GND. L'ESP32 lit les entrées et met à jour les deux LEDs d'état localement. La LED batterie dédiée émet une impulsion non bloquante en cas de tension estimée faible.

## Communication et serveur

Une fois par seconde, l'ESP32 transmet une trame texte CSV `temp,ldr,batterie` à `POST /api/measurements`. `temp` contient la température en degrés Celsius, `ldr` la valeur ADC, et `batterie` une estimation non calibrée en volts calculée à partir du pont diviseur sur GPIO 34. `ERR` indique une lecture de température invalide. Le serveur Node.js traite les champs indépendamment, lisse la valeur LDR par une moyenne mobile de cinq lectures et expose les résultats via `GET /api/latest`. L'ancienne trame `temp,ldr` reste acceptée; la mesure batterie est alors inconnue.

| Équipement | Identifiant | Règle d'état |
|---|---|---|
| Climatiseur supervisé | `climatiseur-1` | `ON` si T ≤ 29,0 °C; `OFF` si T > 29,0 °C |
| Éclairage supervisé | `lampe-1` | `ON` si ADC > 1000; `OFF` si ADC ≤ 1000 |
| Batterie | `batterie-1` | Affiche la tension estimée; état `FAIBLE` sous 3,4 V (au-dessus de 2,0 V), sinon `UNVERIFIED` |

Une valeur invalide est publiée comme `null` avec l'état `INCONNU`. Si aucune trame n'arrive pendant plus de 30 secondes, le serveur marque les données comme périmées et la connexion comme hors ligne.

## Interface web

Le frontend affiche trois cartes, pour le climatiseur, l'éclairage et la tension batterie estimée, ainsi que l'état de connexion et les alertes. La carte batterie indique explicitement que la valeur est non calibrée. Un écran de chargement accompagne le démarrage du service hébergé.

## Limites du prototype

Les mesures sont conservées en mémoire vive par le serveur. Le firmware utilise `client.setInsecure()` pour établir la connexion HTTPS sans embarquer de certificat racine; une mise en production nécessiterait une validation TLS et une authentification de l'appareil.
