# SmartOffice — Supervision IoT Non-Invasive d'une Salle

[![ESP32](https://img.shields.io/badge/Microcontrôleur-ESP32-blue.svg)](https://www.espressif.com/)
[![Simulation Wokwi](https://img.shields.io/badge/Simulation-Wokwi-green.svg)](https://wokwi.com/)
[![Backend](https://img.shields.io/badge/Serveur-Node.js%20%2F%20Express-lightgrey.svg)](https://expressjs.com/)
[![Cloud](https://img.shields.io/badge/Hébergement-Render-purple.svg)](https://render.com/)

**SmartOffice** est un système IoT complet de supervision à distance permettant de vérifier l'état de fonctionnement probable des équipements électriques d'un bureau ou d'une salle de réunion (ventilateur, éclairage, climatiseur).

> 🛡️ **Principe fondamental : Système en lecture seule**  
> Le dispositif n'exécute aucune commande d'actionnement électrique à distance et ne modifie en rien l'installation électrique existante (aucun câble 230 V dénudé ou coupé).

---

## 🏗️ Architecture Globale du Système

Le système est découpé en trois couches interconnectées :

```
┌─────────────────────────────────┐
│     ESP32 (Wokwi / Matériel)     │
│  - Potentiomètre (Courant)       │
│  - Photorésistance (Lumière LDR) │
│  - DS18B20 (Température 1-Wire)  │
│  - 3 LEDs indicatrices locales  │
└────────────────┬────────────────┘
                 │ HTTP POST (CSV compact : "adcVentilo,adcLampe,tempBrute")
                 ▼
┌─────────────────────────────────┐
│     Serveur Backend (Node.js)    │
│  - Hébergement Cloud (Render)   │
│  - Filtrage Moyenne Mobile (RAM)│
│  - Conversions & Règles métier  │
│  - Gestion péremption (Stale 30s)│
└────────────────┬────────────────┘
                 │ HTTP GET /api/latest (JSON normalisé)
                 ▼
┌─────────────────────────────────┐
│    Interface Web (Dashboard)    │
│  - Page 1 : Splash Screen       │
│  - Page 2 : Dashboard dynamique │
│  - Alertes matérielles en direct│
└─────────────────────────────────┘
```

---

## 🔌 Composants et Affectation des Broches (ESP32)

| Broche GPIO | Type | Rôle Matériel | Équipement Supervisé | Logique de Détection |
| :--- | :--- | :--- | :--- | :--- |
| **GPIO 34** | Entrée Analogique | Potentiomètre (simule pince SCT-013) | **Ventilateur** | Courant > 0.50 A $\rightarrow$ `ON` |
| **GPIO 35** | Entrée Analogique | Module Photorésistance LDR | **Lampe LED** | Logique inversée : ADC < 600 $\rightarrow$ `ON` |
| **GPIO 15** | Entrée Numérique | Sonde DS18B20 (Bus OneWire + 4.7kΩ) | **Climatiseur** | T° < 18.0 °C $\rightarrow$ `COOLING_DETECTED` |
| **GPIO 25** | Sortie Numérique | LED verte locale | Ventilateur | Allumée si ventilateur actif |
| **GPIO 26** | Sortie Numérique | LED verte locale | Lampe | Allumée si lumière allumée |
| **GPIO 27** | Sortie Numérique | LED bleue locale | Climatiseur | Allumée si refroidissement actif |

---

## ⚡ Points Forts Techniques et Optimisations

1. **Firmware ESP32 Allégé et Non-Bloquant** :
   - Émission temporelle cadencée avec `millis()` (suppression des `delay()` bloquants).
   - Mesure asynchrone de la température (`capteurClim.setWaitForConversion(false)`).
   - Transmission en texte brut CSV (`"%d,%d,%.1f"`) via un tampon `char[]` statique, évitant la fragmentation de la mémoire RAM du microcontrôleur.
2. **Traitement et Filtrage Déportés sur le Serveur** :
   - Le serveur Node.js absorbe le calcul de moyenne mobile glissante (sur 5 échantillons).
   - Détermination des états métier et horodatage serveur.
3. **Robustesse et Gestion de l'Obsolescence (*Stale Data*)** :
   - Si l'ESP32 cesse d'émettre pendant plus de 30 secondes, les équipements basculent automatiquement à l'état de précaution `INCONNU` (un équipement déconnecté n'est jamais présumé éteint).
4. **UX Web en Deux Étapes** :
   - `index.html` : Écran d'accueil absorbant le réveil du serveur cloud (*Cold Start* sur Render).
   - `dashboard.html` : Tableau de bord temps réel avec polling 1 s, cartes dynamiques et bandeau d'alertes matérielles.

---

## 📂 Organisation du Dépôt

```
smartoffice-iot/
├── docs/                      # Documentation de référence du projet
│   ├── architecture.md        # Architecture matérielle, réseau et logicielle
│   ├── data-schema.md         # Spécification des contrats de données (CSV et JSON)
│   ├── decisions.md           # Registre d'ingénierie et justification des choix
│   └── journal.md             # Journal chronologique de développement
├── server/                    # Serveur backend Node.js / Express
│   ├── index.js               # Code source du serveur et des routes d'API
│   ├── package.json           # Dépendances (express, cors) et scripts
│   └── README.md              # Guide d'installation et de déploiement
├── simulation/                # Environnement de simulation virtuel
│   └── wokwi/
│       ├── diagram.json       # Câblage du circuit virtuel sous Wokwi
│       └── sketch.ino         # Code C++/Arduino embarqué pour l'ESP32
└── web/                       # Application web frontend
    ├── assets/                # Images et icônes (logo, ventilateur, lampe, clim)
    ├── index.html             # Écran d'accueil et de chargement (Splash Screen)
    ├── dashboard.html         # Tableau de bord principal de supervision
    ├── app.js                 # Logique JavaScript (polling, alertes, rendu)
    └── style.css              # Styles responsive et chartes de couleurs
```

---

## 🚀 Guide de Démarrage Rapide

### 1. Simulation Wokwi (Firmware)
1. Ouvrir le projet dans [Wokwi ESP32](https://wokwi.com/).
2. Charger les fichiers `simulation/wokwi/sketch.ino` et `simulation/wokwi/diagram.json`.
3. Lancer la simulation : l'ESP32 se connecte au Wi-Fi virtuel `Wokwi-GUEST` et émet vers le serveur.

### 2. Lancement Local du Serveur
```bash
cd server
npm install
npm start
```
Le serveur écoute sur `http://localhost:3000`.

### 3. Consultation du Tableau de Bord
Ouvrir dans votre navigateur :
- `http://localhost:3000/index.html` (avec redirection automatique vers le tableau de bord).
- `http://localhost:3000/dashboard.html` (accès direct).

---

## 📄 Licence
Projet académique et R&D — SmartOffice Team.
