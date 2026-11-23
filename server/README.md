# Serveur Backend SmartOffice — API REST & Ingestion IoT

Ce dossier contient le serveur backend de supervision de SmartOffice, développé avec **Node.js** et **Express**. Il fait le pont entre le microcontrôleur ESP32 et le tableau de bord web.

---

## 🎯 Rôle et Responsabilités

1. **Ingestion des télémesures** : Réception des trames brutes en texte simple (CSV compact) émises par l'ESP32 via HTTP POST.
2. **Filtrage numérique (Moving Average)** : Lissage des fluctuations des signaux analogiques (courant et luminosité) sur un tampon circulaire de 5 échantillons en RAM.
3. **Conversion & Qualification métier** :
   - Conversion des valeurs ADC brutes en grandeurs physiques réelles (Ampères, Lux, °C).
   - Détermination des états des équipements (`ON`, `OFF`, `COOLING_DETECTED`, `INCONNU`).
4. **Distribution temps réel** : Exposition de l'API REST `GET /api/latest` renvoyant un JSON normalisé conforme à [`docs/data-schema.md`](../docs/data-schema.md).
5. **Gestion de l'obsolescence (*Stale*)** : Détection des interruptions de transmission. Si aucune donnée n'est reçue pendant plus de 30 secondes, les données sont étiquetées `stale: true` et la carte est considérée comme `offline`.
6. **Hébergement statique** : Distribution des pages web (`index.html`, `dashboard.html`, CSS, JS, icônes) via `express.static`.

---

## 🔌 Spécification des Endpoints de l'API

### 1. `POST /api/measurements` (Ingestion IoT)
- **Émetteur** : Microcontrôleur ESP32
- **En-tête** : `Content-Type: text/plain`
- **Format du corps** : `adcVentilo,adcLampe,tempBrute`
- **Exemple de payload** : `1024,450,22.5`
- **Réponses** :
  - `201 Created` : `"OK"`
  - `400 Bad Request` : Erreur de formatage ou paramètres manquants

### 2. `GET /api/latest` (Consommation Frontend)
- **Consommateur** : Interface Web (`app.js`)
- **Format de réponse** : `application/json`
- **Exemple de réponse** :
```json
{
  "deviceId": "esp32-salle-1",
  "roomId": "salle-1",
  "ts": 1731924560000,
  "connection": "online",
  "stale": false,
  "measurements": [
    { "equipmentId": "ventilateur-1", "type": "current", "value": "0.50", "unit": "A", "state": "ON", "confidence": 0.85 },
    { "equipmentId": "lampe-1", "type": "light", "value": 450, "unit": "lux", "state": "ON", "confidence": 0.90 },
    { "equipmentId": "climatiseur-1", "type": "temperature", "value": 16.5, "unit": "°C", "state": "COOLING_DETECTED", "confidence": 0.80 }
  ]
}
```

### 3. `GET /api/health` (Sonde de vie)
- **Usage** : Ping régulier par des services tiers (ex: UptimeRobot) pour éviter le *Cold Start* sur les hébergements gratuits (Render).
- **Réponse** :
```json
{
  "status": "up",
  "uptime": 1245.2,
  "timestamp": 1731924560000,
  "hasData": true,
  "lastDataAgeMs": 1050
}
```

---

## 🚀 Installation et Lancement Local

### Prérequis
- [Node.js](https://nodejs.org/) (version 18+ recommandée)
- npm

### 1. Installation des dépendances
```bash
cd server
npm install
```

### 2. Démarrage du serveur
```bash
npm start
```
Le serveur démarre par défaut sur le port 3000 :
- Tableau de bord : `http://localhost:3000/dashboard.html`
- Écran de chargement : `http://localhost:3000/index.html`
- Endpoint API : `http://localhost:3000/api/latest`

---

## ☁️ Déploiement en Production (Render)

1. Connecter le dépôt GitHub à Render.
2. Créer un nouveau **Web Service** :
   - **Root Directory** : `server`
   - **Build Command** : `npm install`
   - **Start Command** : `npm start`
   - **Environment** : `Node`
3. Le serveur utilise automatiquement la variable d'environnement `process.env.PORT` attribuée par Render.
