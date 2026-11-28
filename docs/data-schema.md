# Schéma de données — SmartOffice MVP

L'ESP32 transmet les mesures au serveur Node.js, qui les expose ensuite au tableau de bord. La trame courante contient la température, la lecture LDR et une estimation non calibrée de la tension batterie.

## Trame ESP32 vers serveur

L'ESP32 envoie une requête `POST /api/measurements` avec le type de contenu `text/plain`. Le format courant est :

```text
temp,ldr,batterie
```

Exemple :

```text
28.4,1530,5.82
```

- `temp` : température en °C; `ERR` indique une lecture DS18B20 invalide.
- `ldr` : valeur ADC entière de 0 à 4095, lue sur GPIO 35.
- `batterie` : tension calculée en volts depuis GPIO 34. C'est une estimation non calibrée dépendant du pont diviseur; elle ne doit pas être considérée comme une mesure de précision.

Le serveur accepte aussi l'ancien format `temp,ldr`. Dans ce cas, la mesure batterie est publiée comme `null` et `INCONNU`. Une trame valide est acquittée avec HTTP 201.

## États des équipements

La température est évaluée à chaque trame; la LDR utilise la moyenne mobile des cinq dernières valeurs valides.

| Identifiant | Type | Valeur | État |
|---|---|---|---|
| `climatiseur-1` | `temperature` | °C | `ON` si T ≤ 29,0 °C; `OFF` si T > 29,0 °C |
| `lampe-1` | `light` | ADC | `ON` si ADC > 1000; `OFF` si ADC ≤ 1000 |
| `batterie-1` | `battery` | V estimés | `FAIBLE` si 2,0 V < V < 3,4 V; sinon `UNVERIFIED` |

Une valeur invalide ou absente produit `value: null` et `state: "INCONNU"` pour la mesure concernée. Les états `FAIBLE` et `UNVERIFIED` ne certifient pas l'exactitude de la tension.

## Réponse du serveur

`GET /api/latest` retourne notamment :

```json
{
  "deviceId": "esp32-salle-1",
  "roomId": "salle-1",
  "ts": 1732360000000,
  "connection": "online",
  "stale": false,
  "measurements": [
    {
      "equipmentId": "climatiseur-1",
      "type": "temperature",
      "value": 28.4,
      "unit": "°C",
      "state": "ON",
      "confidence": 0.85
    },
    {
      "equipmentId": "lampe-1",
      "type": "light",
      "value": 1530,
      "unit": "ADC",
      "state": "ON",
      "confidence": 0.9
    },
    {
      "equipmentId": "batterie-1",
      "type": "battery",
      "value": 5.82,
      "unit": "V",
      "state": "UNVERIFIED",
      "confidence": 0.2
    }
  ]
}
```

`ts` est l'horodatage Unix en millisecondes. `stale` passe à `true` et `connection` à `"offline"` après plus de 30 secondes sans nouvelle trame.
