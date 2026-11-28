# Schéma des mesures

L'ESP32 envoie une trame CSV texte contenant la température, les quatre LDR et une estimation de batterie.

```text
temp,ldr35,ldr32,ldr33,ldr36,batterie
26.4,310,280,190,405,4.18
```

- `temp` : température Celsius; `ERR` si le DS18B20 est indisponible.
- `ldr35`, `ldr32`, `ldr33`, `ldr36` : valeurs ADC entières de 0 à 4095, chacune pouvant être `ERR` si indisponible.
- `batterie` : estimation de la tension en volts calculée avec le pont diviseur sur GPIO 34.

Une requête valide comporte exactement six champs et reçoit HTTP 201. Les champs invalides sont traités individuellement comme `null` / `INCONNU`.

## Équipements

| Identifiant | Type | Valeur | États |
|---|---|---|---|
| `climatiseur-1` | `temperature` | °C | `ON` si T ≤ 29,0 °C, `OFF` sinon |
| `lampe-1` | `light` | ADC de GPIO 35 | `ON` si ADC > 250, sinon `OFF` |
| `lampe-2` | `light` | ADC de GPIO 32 | `ON` si ADC > 250, sinon `OFF` |
| `lampe-3` | `light` | ADC de GPIO 33 | `ON` si ADC > 250, sinon `OFF` |
| `lampe-4` | `light` | ADC de GPIO 36 | `ON` si ADC > 250, sinon `OFF` |
| `batterie-1` | `battery` | Volts estimés | `FAIBLE` si V < 3,40 V; `FULL` si V > 4,10 V; sinon `OK` |

La synthèse d'éclairage est exposée séparément dans `lightingSummary`. Son état vaut `ON` si trois valeurs LDR ou plus sont supérieures à 250, `OFF` si moins de trois valeurs sont supérieures au seuil et qu'aucune valeur invalide ne pourrait faire basculer le résultat, et `INCONNU` sinon.

## Exemple de réponse `GET /api/latest`

```json
{
  "deviceId": "esp32-salle-1",
  "roomId": "salle-1",
  "ts": 1795860000000,
  "connection": "online",
  "stale": false,
  "lightingSummary": {
    "state": "ON",
    "activeSensors": 3,
    "requiredSensors": 3,
    "sensorCount": 4,
    "threshold": 250
  },
  "measurements": [
    { "equipmentId": "climatiseur-1", "type": "temperature", "value": 26.4, "unit": "°C", "state": "ON" },
    { "equipmentId": "lampe-1", "type": "light", "pin": 35, "value": 310, "unit": "ADC", "state": "ON" },
    { "equipmentId": "lampe-2", "type": "light", "pin": 32, "value": 280, "unit": "ADC", "state": "ON" },
    { "equipmentId": "lampe-3", "type": "light", "pin": 33, "value": 190, "unit": "ADC", "state": "OFF" },
    { "equipmentId": "lampe-4", "type": "light", "pin": 36, "value": 405, "unit": "ADC", "state": "ON" },
    { "equipmentId": "batterie-1", "type": "battery", "value": 4.18, "unit": "V", "state": "FULL" }
  ]
}
```
