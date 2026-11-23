# Schéma et Contrats de Données — SmartOffice V2.2

Ce document définit les formats d'échange de données au sein de l'écosystème **SmartOffice** :
1. **Flux Amont (Ingress)** : Microcontrôleur ESP32 $\rightarrow$ Serveur Backend (`POST /api/measurements`).
2. **Flux Aval (Egress)** : Serveur Backend $\rightarrow$ Tableau de bord Web (`GET /api/latest`).

---

## 1. Flux Amont : ESP32 $\rightarrow$ Serveur (Ingress IoT)

Pour préserver la mémoire de l'ESP32 et garantir un cadencement temps réel strict, l'émission s'effectue en texte brut compact (CSV) avec l'en-tête `Content-Type: text/plain`.

### 1.1 Format de la Trame CSV

```
courant,lampe,temperature
```

Exemples nominaux :
- Matériel réel : `520,450,22.5` (520 mA RMS, 450 ADC, 22.5 °C)
- Simulation Wokwi : `1024,450,22.5` (1024 ADC/mA, 450 ADC, 22.5 °C)

Exemples avec défaillances capteurs :
- Pince de courant défaillante : `ERR,450,22.5`
- Capteur de lumière défaillant : `520,ERR,22.5`
- Sonde de température débranchée : `520,450,ERR` ou `520,450,-999.0`

### 1.2 Spécification des Champs et Gestion des Sentinelles

| Position | Champ | Type | Plage Nominale | Sentinelle d'Erreur | Description |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | `courant` | Entier / Flottant | $\ge 0$ (mA RMS) | `"ERR"` ou $< 0$ | Courant efficace en mA (réel) ou valeur analogique 0..4095 (Wokwi). Divisé par 1000 par le serveur pour obtenir les Ampères. |
| **2** | `lampe` | Entier | $0 \dots 4095$ (ADC) | `"ERR"` ou $< 0$ | Valeur brute de l'ADC (GPIO 35) de la photorésistance LDR. L'unité physique est **ADC** (et non Lux). |
| **3** | `temperature` | Décimal | $-50.0 \dots +125.0$ °C | `"ERR"` ou $\le -100.0$ (`-999.0`) | Température en °C de la sonde OneWire DS18B20 (ou sentinelle si sonde débranchée). |

### 1.3 Règle de Tolérance aux Pannes du Serveur
Le serveur Express effectue un parsing **tolérant par équipement** :
* Si un champ contient `"ERR"` ou une valeur aberrante (sentinelle `-999.0`), le serveur assigne `value: null` et `state: "INCONNU"` pour **cet équipement uniquement**.
* La trame globale est **validée et acceptée** avec un code HTTP `201 Created` (`"OK"`), permettant la mise à jour des équipements sains et le déclenchement de l'alerte "Capteur HS" sur le tableau de bord.
* Le code HTTP `400 Bad Request` est strictement réservé aux trames corrompues structurellement (moins de 3 champs séparés par des virgules ou corps vide).

---

## 2. Flux Aval : Serveur $\rightarrow$ Interface Web (`GET /api/latest`)

Le serveur Node.js agrège les échantillons, calcule les moyennes mobiles, qualifie les états et expose une trame JSON riche consommée par le tableau de bord web.

### 2.1 Exemple de Réponse JSON

#### Cas Nominal :
```json
{
  "deviceId": "esp32-salle-1",
  "roomId": "salle-1",
  "ts": 1732360000000,
  "connection": "online",
  "stale": false,
  "measurements": [
    {
      "equipmentId": "ventilateur-1",
      "type": "current",
      "value": "0.52",
      "unit": "A",
      "state": "ON",
      "confidence": 0.85
    },
    {
      "equipmentId": "lampe-1",
      "type": "light",
      "value": 450,
      "unit": "ADC",
      "state": "ON",
      "confidence": 0.90
    },
    {
      "equipmentId": "climatiseur-1",
      "type": "temperature",
      "value": 16.5,
      "unit": "°C",
      "state": "COOLING_DETECTED",
      "confidence": 0.80
    }
  ]
}
```

#### Cas avec Défaillance Matérielle (ex: sonde thermique débranchée `"ERR"` ou `-999.0`) :
```json
{
  "deviceId": "esp32-salle-1",
  "roomId": "salle-1",
  "ts": 1732360000000,
  "connection": "online",
  "stale": false,
  "measurements": [
    {
      "equipmentId": "ventilateur-1",
      "type": "current",
      "value": "0.52",
      "unit": "A",
      "state": "ON",
      "confidence": 0.85
    },
    {
      "equipmentId": "lampe-1",
      "type": "light",
      "value": 450,
      "unit": "ADC",
      "state": "ON",
      "confidence": 0.90
    },
    {
      "equipmentId": "climatiseur-1",
      "type": "temperature",
      "value": null,
      "unit": "°C",
      "state": "INCONNU",
      "confidence": 0.0
    }
  ]
}
```

### 2.2 Dictionnaire des Attributs

| Champ | Type | Obligatoire | Rôle et Sémantique |
| :--- | :--- | :---: | :--- |
| `deviceId` | string | oui | Identifiant unique de la carte d'acquisition (`esp32-salle-1`) |
| `roomId` | string | oui | Identifiant de la pièce supervisée (`salle-1`) |
| `ts` | number | oui | Horodatage de la mesure en millisecondes (Epoch ms) |
| `connection` | string | oui | Connectivité globale de la carte : `"online"` ou `"offline"` |
| `stale` | boolean | oui | `true` si aucune trame n'a été reçue depuis plus de 30 secondes |
| `measurements[]` | array | oui | Liste des mesures pour chaque équipement |
| `.equipmentId` | string | oui | Identifiant (`ventilateur-1`, `lampe-1`, `climatiseur-1`) |
| `.type` | string | oui | Type physique : `"current"`, `"light"`, `"temperature"` |
| `.value` | string\|number\|null | oui | Valeur numérique calculée (ou `null` si sentinelle d'erreur reçue) |
| `.unit` | string | oui | Unité standard : `"A"` pour le courant, `"ADC"` pour la LDR, `"°C"` pour la température |
| `.state` | string | oui | État qualifié : `"ON"`, `"OFF"`, `"COOLING_DETECTED"`, `"INCONNU"` |
| `.confidence` | number | non | Indice de confiance algorithmique ($0.0 \dots 1.0$) |

---

## 3. Nomenclature des États

- `ON` : Fonctionnement avéré (Courant $\ge 0.50\text{ A}$ ou Luminosité ADC $< 600$).
- `OFF` : Absence constatée de fonctionnement selon les seuils validés.
- `COOLING_DETECTED` : Spécifique au climatiseur ($T < 18^\circ\text{C}$).
- `INCONNU` : Valeur absente (`null`), capteur en défaut (`"ERR"` ou `-999.0`), ou données périmées (*stale*).
- `offline` (niveau carte) : Absence d'émission Wi-Fi de l'ESP32 depuis plus de 30 s.

> ⚠️ **Règle d'or de supervision** :  
> Un équipement en état `HORS LIGNE` ou `INCONNU` n'est **jamais** considéré comme éteint (`OFF`).
