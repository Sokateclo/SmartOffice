# Schéma et Contrats de Données — SmartOffice V2

Ce document définit les formats d'échange de données au sein de l'écosystème **SmartOffice** :
1. **Flux Amont (Ingress)** : Microcontrôleur ESP32 $\rightarrow$ Serveur Backend (`POST /api/measurements`).
2. **Flux Aval (Egress)** : Serveur Backend $\rightarrow$ Tableau de bord Web (`GET /api/latest`).

---

## 1. Flux Amont : ESP32 $\rightarrow$ Serveur (Ingress IoT)

Afin d'optimiser les ressources mémoire de l'ESP32 et de garantir un temps réel strict, l'émission depuis le microcontrôleur s'effectue en texte brut compact (CSV) avec l'en-tête `Content-Type: text/plain`.

### 1.1 Format de la Trame CSV

```
adcVentilo,adcLampe,tempBrute
```

### 1.2 Spécification des Champs

| Position | Nom | Type | Unité / Plage | Description | Exemple |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | `adcVentilo` | Entier | $0 \dots 4095$ | Valeur brute de l'ADC (GPIO 34) simulant le capteur de courant | `1024` |
| **2** | `adcLampe` | Entier | $0 \dots 4095$ | Valeur brute de l'ADC (GPIO 35) de la LDR (logique inversée) | `450` |
| **3** | `tempBrute` | Décimal | $-55.0 \dots +125.0$ °C | Température mesurée par la sonde numérique OneWire DS18B20 (ou `-999.0` si HS) | `22.5` |

---

## 2. Flux Aval : Serveur $\rightarrow$ Interface Web (`GET /api/latest`)

Le serveur Node.js agrège les échantillons, calcule les moyennes mobiles, qualifie les états et expose une trame JSON riche et standardisée consommée par le tableau de bord web.

### 2.1 Exemple de Réponse JSON

```json
{
  "deviceId": "esp32-salle-1",
  "roomId": "salle-1",
  "ts": 1731924560000,
  "connection": "online",
  "stale": false,
  "measurements": [
    {
      "equipmentId": "ventilateur-1",
      "type": "current",
      "value": "0.50",
      "unit": "A",
      "state": "ON",
      "confidence": 0.85
    },
    {
      "equipmentId": "lampe-1",
      "type": "light",
      "value": 450,
      "unit": "lux",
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

### 2.2 Dictionnaire des Attributs

| Champ | Type | Obligatoire | Rôle et Sémantique |
| :--- | :--- | :---: | :--- |
| `deviceId` | string | oui | Identifiant unique de la carte d'acquisition (`esp32-salle-1`) |
| `roomId` | string | oui | Identifiant de la pièce supervisée (`salle-1`) |
| `ts` | number | oui | Horodatage de la mesure en millisecondes (Epoch ms) |
| `connection` | string | oui | Connectivité globale de la carte : `"online"` ou `"offline"` |
| `stale` | boolean | oui | `true` si aucune trame n'a été reçue depuis plus de 30 secondes |
| `measurements[]` | array | oui | Liste des mesures pour chaque équipement |
| `.equipmentId` | string | oui | Identifiant de l'équipement (`ventilateur-1`, `lampe-1`, `climatiseur-1`) |
| `.type` | string | oui | Type physique : `"current"`, `"light"`, `"temperature"` |
| `.value` | string\|number\|null | oui | Valeur numérique physique calculée (ou `null` si capteur défaillant) |
| `.unit` | string | oui | Unité de mesure standard : `"A"`, `"lux"`, `"°C"` |
| `.state` | string | oui | État déduit de l'équipement (voir ci-dessous) |
| `.confidence` | number | non | Indice de confiance algorithmique ($0.0 \dots 1.0$) |

---

## 3. Nomenclature des États

Le système distingue strictement l'état de la liaison réseau de l'état des équipements individuels :

- `ON` : Fonctionnement avéré de l'équipement (critère de consommation ou de luminosité franchi).
- `OFF` : Absence constatée de fonctionnement selon les seuils validés.
- `COOLING_DETECTED` : Spécifique au climatiseur. Indique une température de soufflage $< 18^\circ\text{C}$ (production effective de froid). Ne présume pas de la consommation électrique directe du compresseur.
- `INCONNU` : Valeur absente, signal incohérent, capteur débranché (ex: DS18B20 renvoyant `-999.0`), ou données périmées (*stale*).
- `offline` (niveau carte) : Absence d'émission Wi-Fi de l'ESP32 vers le serveur.

> ⚠️ **Règle d'or de supervision** :  
> Un équipement en état `HORS LIGNE` ou `INCONNU` n'est **jamais** considéré comme éteint (`OFF`). Il conserve son statut d'incertitude pour alerter l'opérateur.

---

## 4. Politique de Fraîcheur des Données (*Stale Policy*)

Le serveur maintient le timestamp de la dernière réception :
- $\Delta t \le 30\text{ s}$ : Données considérées fraîches $\rightarrow$ `stale: false`, `connection: "online"`.
- $\Delta t > 30\text{ s}$ : Données considérées périmées $\rightarrow$ `stale: true`, `connection: "offline"`.
- Côté frontend : Dès que `stale === true`, l'interface affiche *Hors ligne (Données périmées)* et bascule toutes les cartes sur l'état de sécurité `INCONNU`.
