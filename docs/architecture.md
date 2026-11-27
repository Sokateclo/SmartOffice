# Architecture technique — SmartOffice MVP

SmartOffice supervise la température et l'éclairage d'une salle. Le prototype comprend un ESP32 DevKit, une sonde DS18B20, une photorésistance LDR, deux LEDs de signalisation et un serveur web.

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

La LDR est câblée en pont diviseur avec la photorésistance vers 3,3 V et la résistance de 10 kΩ vers GND. L'ESP32 lit les capteurs et met à jour les deux LEDs localement. Les mesures invalides ne déclenchent pas la LED de température.

## Communication et serveur

Une fois par seconde, l'ESP32 transmet une trame texte CSV `temp,ldr` à `POST /api/measurements`. Le champ `temp` contient la température en degrés Celsius et `ldr` la valeur ADC; `ERR` indique une lecture de température invalide. Le serveur Node.js traite les champs indépendamment, lisse la valeur LDR par une moyenne mobile de cinq lectures et expose les résultats via `GET /api/latest`.

| Équipement | Identifiant | Règle d'état |
|---|---|---|
| Climatiseur supervisé | `climatiseur-1` | `ON` si T ≤ 29,0 °C; `OFF` si T > 29,0 °C |
| Éclairage supervisé | `lampe-1` | `ON` si ADC > 1000; `OFF` si ADC ≤ 1000 |

Une valeur invalide est publiée comme `null` avec l'état `INCONNU`. Si aucune trame n'arrive pendant plus de 30 secondes, le serveur marque les données comme périmées et la connexion comme hors ligne.

## Interface web

Le frontend affiche deux cartes, pour le climatiseur et l'éclairage, ainsi que l'état de connexion et les alertes de capteur. Un écran de chargement accompagne le démarrage du service hébergé.

## Limites du prototype

Les mesures sont conservées en mémoire vive par le serveur. Le firmware utilise `client.setInsecure()` pour établir la connexion HTTPS sans embarquer de certificat racine; une mise en production nécessiterait une validation TLS et une authentification de l'appareil.
