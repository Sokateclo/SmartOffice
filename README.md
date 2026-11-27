# SmartOffice — Supervision Environnementale IoT (MVP 1 Salle)

[![ESP32](https://img.shields.io/badge/Microcontrôleur-ESP32-blue.svg)](https://www.espressif.com/)
[![Backend](https://img.shields.io/badge/Serveur-Node.js%20%2F%20Express-lightgrey.svg)](https://expressjs.com/)
[![Cloud](https://img.shields.io/badge/Hébergement-Render-purple.svg)](https://render.com/)

**SmartOffice** est un dispositif IoT portatif de supervision environnementale pour **une salle unique**. Il permet de surveiller en temps réel la température d'une pièce (afin de vérifier que la climatisation maintient une température adéquate) ainsi que l'état de l'éclairage.

> 🔋 **Système portatif et autonome** : Alimenté par une source externe de **6V (4 piles de 1.5V branchées sur la broche VIN)** et connecté en Wi-Fi au tableau de bord cloud.

---

## 🏗️ Architecture MVP

```
┌────────────────────────────────────────┐
│   ESP32 DevKit (Alim. 6V : 4x1.5V VIN) │
│  - DS18B20 (Température, GPIO 15)      │
│  - 1x LDR (Luminosité, GPIO 35)        │
│  - 2 LEDs locales (GPIO 25 & GPIO 26)  │
└───────────────────┬────────────────────┘
                    │ HTTP POST ("temp,ldr", ex: "31.5,3800")
                    ▼
┌────────────────────────────────────────┐
│       Serveur Backend (Node.js)        │
│  - Hébergement Cloud (Render)          │
│  - Lissage Moyenne Mobile (5 éch.)     │
│  - Seuils : <= 29.0°C (ON) / > 1000 ADC │
│  - Gestion péremption (Stale 30 s)     │
└───────────────────┬────────────────────┘
                    │ HTTP GET /api/latest (JSON)
                    ▼
┌────────────────────────────────────────┐
│       Interface Web (Dashboard)        │
│  - 2 cartes : Climatiseur & Éclairage  │
│  - Modale "À propos du projet"         │
└────────────────────────────────────────┘
```

---

## 🔌 Brochage & Logique Métier (1 Salle, 2 Capteurs, 2 LEDs)

| Broche GPIO | Rôle | Composant | Seuil / Logique Validée |
| :--- | :--- | :--- | :--- |
| **VIN / GND** | Alimentation externe | Boîtier **4 piles × 1.5V (6V)** | Régulé en interne à 3.3 V par l'ESP32 |
| **GPIO 15** | Température | Sonde numérique **DS18B20** (+ pull-up $4.7\text{ k}\Omega$) | Le climatiseur est considéré en marche (`ON`) si la température de la salle est maintenue à $29^\circ\text{C}$ ou moins. Au-delà, une alerte de surchauffe est déclenchée (`OFF`). Erreur `-127` $\rightarrow$ `"ERR"` / `INCONNU`. |
| **GPIO 35** | Luminosité | **1x Photorésistance LDR** (+ $10\text{ k}\Omega$ au GND) | Logique directe : $\text{ADC} > 1000 \rightarrow$ `ON` ; sinon `OFF` |
| **GPIO 25** | LED Température | LED locale (+ $220\ \Omega$) | Allumée si $T \le 29.0^\circ\text{C}$ (clim fonctionnelle) |
| **GPIO 26** | LED Lumière | LED locale (+ $220\ \Omega$) | Allumée si $\text{ADC} > 1000$ |

---

## 📂 Fichiers Principaux du MVP

* **[hardware/esp32/demo_mvp.ino](hardware/esp32/demo_mvp.ino)** : Microprogramme ESP32 final (DS18B20, LDR, 2 LEDs, Wi-Fi, HTTP POST `"temp,ldr"`).
* **[server/index.js](server/index.js)** : API Express (`POST /api/measurements`, `GET /api/latest`, `GET /api/health`) et hébergement statique du frontend.
* **[web/dashboard.html](web/dashboard.html)**, **[web/app.js](web/app.js)**, **[web/style.css](web/style.css)** : Tableau de bord temps réel à 2 cartes avec modale *À propos*.
* **[docs/materiel-reel.md](docs/materiel-reel.md)** : Guide de câblage physique du MVP (DS18B20, LDR, 2 LEDs, alimentation 6V sur VIN).

---

## 🚀 Lancement Rapide (Serveur & Dashboard)

```bash
cd server
npm install
npm start
```
Accès local : `http://localhost:3000/dashboard.html`

---

## 👤 Auteur & Contexte
Projet conçu et développé par **SONOUNAMETO Kafui Ted-Clovis** dans le cadre de son stage académique de 2ème année, sous la tutelle de l'entreprise **BFT GROUP**.
