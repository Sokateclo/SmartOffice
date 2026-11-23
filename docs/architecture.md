# Architecture Technique Détaillée — SmartOffice V2.2

Ce document décrit l'architecture technique complète du système **SmartOffice**, couvrant la chaîne d'acquisition embarquée, le protocole de communication, le traitement serveur et l'interface utilisateur.

---

## 1. Vue d'Ensemble et Principes Directeurs

```
[Capteurs & LEDs] ──GPIO──▶ [ ESP32 DevKit ] ──Wi-Fi / HTTP POST (CSV)──▶ [ Serveur Node.js (Render) ]
                                                                                   │
                                                                       HTTP GET /api/latest (JSON)
                                                                                   │
                                                                                   ▼
                                                                       [ Dashboard Web Client ]
```

### Principes directeurs de conception :
1. **Non-intrusivité absolue** : Aucune coupure de câble secteur, aucun contact direct avec la haute tension 230 V. Toutes les mesures reposent sur des grandeurs induites (courant alternatif par transformateur à pince, luminosité ambiante relative, température de flux d'air).
2. **Système en lecture seule** : Absence délibérée de tout relais ou actionneur de coupure de puissance afin d'éviter tout risque de déclenchement intempestif sur les équipements du bureau.
3. **Partitionnement optimal des calculs** :
   - L'ESP32 assure l'échantillonnage haute fréquence (calcul RMS sur 40 ms pour le courant) et la réactivité locale instantanée des LEDs.
   - Le serveur absorbe le filtrage glissant anti-bruit, la conversion en grandeurs physiques et la sérialisation JSON.
4. **Gestion de la défaillance (*Fail-Safe*) et Tolérance aux Pannes** :
   - Une perte de communication globale (> 30 s) classe la salle en état `stale` (cartes en `INCONNU`).
   - Une défaillance isolée d'un capteur (sentinelle `"ERR"` ou `-999.0`) classe l'équipement concerné en `INCONNU` avec `value: null`, sans rejeter les autres mesures saines. Un équipement déconnecté ou en panne n'est **jamais** considéré comme éteint (`OFF`).

---

## 2. Couche Embarquée & Acquisition (ESP32)

### 2.1 Affectation des Broches et Conditionnement Matériel

| Équipement | Broche | Type | Composant Physique | Principe Physique & Conditionnement |
| :--- | :--- | :--- | :--- | :--- |
| **Ventilateur** | `GPIO 34` | Entrée ADC | Pince ampèremétrique **SCT-013** | Transformateur de courant non-invasif. Signal alternatif centré sur 1.65 V via diviseur $2 \times 10\text{ k}\Omega$ + condensateur $10\ \mu\text{F}$ et résistance de charge (*burden*) de $100\ \Omega$. |
| **Lampe LED** | `GPIO 35` | Entrée ADC | Photorésistance (**LDR**) | Montage pont diviseur avec résistance $10\text{ k}\Omega$ à **logique inversée** : sous fort éclairement, la tension ADC chute ($< 600 \rightarrow$ allumée). L'unité de mesure est **ADC** (0..4095). |
| **Climatiseur** | `GPIO 15` | Numérique | Sonde OneWire **DS18B20** | Mesure thermique directe en °C à la grille de soufflage. Requiert une résistance de rappel (*pull-up*) de $4.7\text{ k}\Omega$ reliée au rail 3.3 V. |
| **LED Ventilateur** | `GPIO 25` | Sortie TOR | LED Verte + résistance $220\ \Omega$ | Signalisation locale de fonctionnement du ventilateur ($I_{\text{RMS}} \ge 500\text{ mA}$). |
| **LED Lampe** | `GPIO 26` | Sortie TOR | LED Verte + résistance $220\ \Omega$ | Signalisation locale d'éclairage allumé ($\text{ADC} < 600$). |
| **LED Climatiseur** | `GPIO 27` | Sortie TOR | LED Bleue + résistance $220\ \Omega$ | Signalisation locale de froid actif ($T < 18.0^\circ\text{C}$). |

### 2.2 Traitement Numérique du Courant (Calcul RMS sur SCT-013)
Contrairement à une lecture instantanée qui lirait en permanence la tension de repos (~2048 points soit 1.65 V) et conclurait à tort à un courant permanent de 1 A, le firmware réel exécute un **calcul efficace vrai (RMS)** :
1. **Échantillonnage sur 40 ms** : Exactement deux périodes complètes d'un réseau 50 Hz ($2 \times 20\text{ ms}$). 200 échantillons espacés de 200 µs.
2. **Soustraction dynamique de l'offset DC** : Calcul du point milieu moyen réel $\text{offset} = \frac{1}{N}\sum V_i$, éliminant les imprécisions de tolérance des résistances.
3. **Moyenne des carrés** : $\text{ADC}_{\text{RMS}} = \sqrt{\frac{1}{N}\sum (V_i - \text{offset})^2}$.
4. **Facteur d'étalonnage** :
   $$V_{\text{RMS}} = \text{ADC}_{\text{RMS}} \times \left(\frac{3.3}{4095}\right)$$
   $$I_{\text{RMS}} = V_{\text{RMS}} \times 20.0\text{ A}$$
   (Rapport 2000:1 avec charge $100\ \Omega \implies 1\text{ V} = 20\text{ A}$).
5. **Transmission en mA** : Le microcontrôleur transmet la valeur efficace en milliampères entiers (ex: `520` pour 0.52 A, `0` au repos).

### 2.3 Choix d'Ingénierie Logicielle Embarquée
- **Cadencement non-bloquant (`millis()`)** : Proscription des délais bloquants dans la boucle de mesure et reconnexion Wi-Fi asynchrone pour garantir une fluidité totale.
- **Conversion thermique asynchrone** : `capteurClim.setWaitForConversion(false)`.
- **Éradication de la fragmentation mémoire** : Formatage de la trame via `snprintf()` dans un tampon statique fixe `char[]`.
- **Codes sentinelles** : Émission de `"ERR"` en cas d'anomalie d'un capteur pour alerter le serveur sans bloquer la trame.

---

## 3. Protocole de Communication Réseau (Ingress IoT)

### Format de la charge utile (Payload)
L'ESP32 émet vers la route `POST /api/measurements` une chaîne de caractères CSV ultra-légère :

```http
POST /api/measurements HTTP/1.1
Host: smartoffice-bf47.onrender.com
Content-Type: text/plain
Content-Length: 14

520,450,22.5
```

- **Champ 1** : Courant efficace en mA (ou `"ERR"`).
- **Champ 2** : Valeur brute ADC de la LDR 0..4095 (ou `"ERR"`).
- **Champ 3** : Température en °C avec 1 décimale (ou sentinelle `"ERR"` / `-999.0`).

---

## 4. Couche Backend & Traitement (Node.js / Express)

### 4.1 Parsing Tolérant aux Fautes
1. **Validation minimale** : Rejet HTTP 400 uniquement si le corps est vide ou comporte moins de 3 champs séparés par des virgules.
2. **Traitement unitaire par capteur** :
   - Si un champ vaut `"ERR"` ou une valeur aberrante $\rightarrow$ `value = null`, `state = "INCONNU"`.
   - Si la valeur est saine $\rightarrow$ insertion dans le tampon glissant (`histVentilo`, `histLampe`) et lissage sur 5 échantillons.
3. **Conversions physiques & Seuils** :
   - **Ventilateur** : $\text{Courant (A)} = \frac{\text{moyenne (mA)}}{1000}$. Seuil : $\ge 0.50\text{ A} \rightarrow \text{ON}$.
   - **Lampe** : Valeur moyenne ADC. Unité : `"ADC"`. Seuil : $< 600 \rightarrow \text{ON}$.
   - **Climatiseur** : Température en °C. Seuil : $< 18.0^\circ\text{C} \rightarrow \text{COOLING\_DETECTED}$.

### 4.2 Gestion de l'Obsolescence (*Stale Policy*)
Après 30 secondes sans nouvelle trame reçue de l'ESP32, la route `GET /api/latest` injecte `"stale": true` et bascule `"connection": "offline"`.

---

## 5. Couche Présentation Web (Frontend)

- **UX à Deux Étapes** : Splash Screen (`index.html`) pour absorber le *Cold Start* de Render, puis Dashboard (`dashboard.html`).
- **Affichage Réactif & Alertes** :
  - Unités normalisées : `"A"` pour le ventilateur, `"ADC"` pour la lampe, `"°C"` pour la climatisation.
  - Alerte "Capteur HS" : Lorsqu'un équipement est à l'état `INCONNU` avec valeur `null`, la carte affiche `Capteur HS` et le bandeau d'alerte en pied de page spécifie le capteur défaillant.

---

## 6. Sécurité et Limites Assumées du Prototype

> ⚠️ **Note sur la sécurité TLS (`client.setInsecure()`)**  
> L'utilisation de `client.setInsecure()` sur l'ESP32 désactive la vérification de la chaîne de certification X.509. Ce choix est un **compromis assumé du prototype** permettant d'alléger la consommation mémoire vive et d'éviter les interruptions dues au renouvellement fréquent des certificats Let's Encrypt de Render. Pour un déploiement industriel en production, la recommandation consiste à embarquer le certificat racine (ISRG Root X1) ou à utiliser un jeton secret partagé (`X-Device-Token`).
