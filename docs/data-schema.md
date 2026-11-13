# Schéma de données — SmartOffice V1

Format unique échangé entre l'ESP32, le serveur et le web. **Une trame
par cycle de mesure** (toutes les 2 s en simulation).

## Trame envoyée par l'ESP32

\`\`\`json
{
  "deviceId": "esp32-salle-1",
  "roomId": "salle-1",
  "ts": 1731567600000,
  "connection": "online",
  "measurements": [
    { "equipmentId": "ventilateur-1", "type": "current",
      "adc": 1234, "value": 0.42, "unit": "A",
      "state": "ON", "confidence": 0.85 },
    { "equipmentId": "lampe-1", "type": "light",
      "adc": 2800, "value": 850, "unit": "lux",
      "state": "ON", "confidence": 0.9 },
    { "equipmentId": "climatiseur-1", "type": "temperature",
      "adc": 1500, "value": 12.4, "unit": "°C",
      "state": "COOLING_DETECTED", "confidence": 0.7 }
  ]
}
\`\`\`

## Champs

| Champ | Type | Obligatoire | Notes |
|-------|------|-------------|-------|
| deviceId | string | oui | identifiant de la carte |
| roomId | string | oui | une salle en V1 |
| ts | number | oui | epoch ms (côté serveur : re-horodatage si dérive) |
| connection | string | oui | `online` / `offline` (état de la carte) |
| measurements[] | array | oui | une entrée par équipement |
| .equipmentId | string | oui | ex. `ventilateur-1` |
| .type | string | oui | `current` \| `light` \| `temperature` |
| .adc | number | non | valeur brute, utile pour le debug et la calibration |
| .value | number | oui | valeur physique |
| .unit | string | oui | `A` \| `lux` \| `°C` |
| .state | enum | oui | `ON` \| `OFF` \| `INCONNU` \| `COOLING_DETECTED` |
| .confidence | number | non | 0..1, à définir après calibration |

## États

- `ON` : fonctionnement détecté (critère dépendant du capteur).
- `OFF` : absence de fonctionnement selon les critères validés.
- `INCONNU` : mesure absente, incohérente, capteur en défaut.
- `HORS LIGNE` : état **global** de la carte, jamais un état d'équipement.

Règle : `HORS LIGNE` côté carte ≠ `OFF` côté équipement.

## Trame de réponse serveur → web (`GET /api/latest`)

\`\`\`json
{
  "roomId": "salle-1",
  "ts": 1731567600000,
  "receivedAt": 1731567601200,
  "stale": false,
  "device": { "id": "esp32-salle-1", "connection": "online" },
  "equipments": [
    { "id": "ventilateur-1", "type": "current", "state": "ON",
      "value": 0.42, "unit": "A", "confidence": 0.85 },
    { "id": "lampe-1", "type": "light", "state": "ON",
      "value": 850, "unit": "lux", "confidence": 0.9 },
    { "id": "climatiseur-1", "type": "temperature",
      "state": "COOLING_DETECTED", "value": 12.4, "unit": "°C",
      "confidence": 0.7 }
  ]
}
\`\`\`

`stale: true` si la dernière trame date de plus de N secondes (à fixer,
proposer 30 s en V1).