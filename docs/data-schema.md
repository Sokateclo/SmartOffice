# Schéma de données — SmartOffice MVP

Le protocole relie l'ESP32 au serveur Node.js, puis le serveur au tableau de bord web. Il ne transporte que les mesures de température et de luminosité d'une salle.

## Trame ESP32 vers serveur

L'ESP32 envoie une requête `POST /api/measurements` avec le type de contenu `text/plain`. Le corps suit le format CSV suivant, dans cet ordre :

```text
temp,ldr
```

Exemple :

```text
28.4,1530
```

`temp` est la température en °C. `ldr` est une valeur entière ADC comprise entre 0 et 4095, lue sur GPIO 35. Le firmware envoie `ERR` dans le champ `temp` lorsque le DS18B20 ne fournit pas une mesure valide. Une trame de mesure valide est acceptée avec le statut HTTP 201.

## États des équipements

Le serveur applique les règles suivantes. La température est évaluée sur la mesure reçue; la LDR est évaluée sur la moyenne mobile des cinq dernières valeurs valides.

| Identifiant | Type | Valeur et unité | État `ON` | État `OFF` |
|---|---|---|---|---|
| `climatiseur-1` | `temperature` | Température en °C | T ≤ 29,0 °C | T > 29,0 °C |
| `lampe-1` | `light` | Valeur ADC | ADC > 1000 | ADC ≤ 1000 |

Une mesure invalide produit `value: null` et `state: "INCONNU"` pour l'équipement concerné. Les deux équipements sont traités séparément.

## Réponse du serveur

`GET /api/latest` retourne un objet JSON de la forme suivante :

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
    }
  ]
}
```

`ts` est l'horodatage Unix en millisecondes. `stale` passe à `true` et `connection` à `"offline"` après plus de 30 secondes sans nouvelle trame. Les mesures périmées ne doivent pas être interprétées comme un état `OFF`.

## Attributs d'une mesure

| Attribut | Type | Description |
|---|---|---|
| `equipmentId` | chaîne | `climatiseur-1` ou `lampe-1` |
| `type` | chaîne | `temperature` ou `light` |
| `value` | nombre ou `null` | Valeur mesurée ou absence de mesure valide |
| `unit` | chaîne | `°C` pour la température, `ADC` pour la LDR |
| `state` | chaîne | `ON`, `OFF` ou `INCONNU` |
| `confidence` | nombre | Indicateur associé à la validité de la mesure |
