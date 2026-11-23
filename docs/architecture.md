# Architecture Technique Détaillée — SmartOffice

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
1. **Non-intrusivité absolue** : Aucune coupure de câble secteur, aucun contact direct avec la haute tension 230 V. Toutes les mesures reposent sur des grandeurs induites (courant indirect, luminosité émise, température de flux d'air).
2. **Système en lecture seule** : Absence délibérée de tout relais ou actionneur de coupure de puissance afin d'éviter tout risque de déclenchement intempestif sur les équipements du bureau.
3. **Partitionnement optimal des calculs** :
   - L'ESP32 est dédié à l'acquisition haute fréquence et à la réactivité locale instantanée.
   - Le serveur absorbe les traitements mathématiques (filtrage glissant), la logique métier et la sérialisation JSON.
4. **Gestion de la défaillance (*Fail-Safe*)** : Une perte de communication ou une donnée périmée classe l'équipement comme `INCONNU` et non comme `OFF`.

---

## 2. Couche Embarquée & Acquisition (ESP32)

### 2.1 Affectation des Broches et Conditionnement Matériel

| Équipement | Broche | Type | Composant Associé | Principe Physique & Conditionnement |
| :--- | :--- | :--- | :--- | :--- |
| **Ventilateur** | `GPIO 34` | Entrée ADC | Potentiomètre rotatif | Simule une pince ampèremétrique non-invasive **SCT-013**. Tension analogique 0 à 3.3 V proportionnelle au courant. |
| **Lampe LED** | `GPIO 35` | Entrée ADC | Module Photorésistance (LDR) | Montage pont diviseur à **logique inversée** : sous fort éclairement, la résistance de la LDR diminue et la tension ADC mesurée chute. |
| **Climatiseur** | `GPIO 15` | Numérique | Sonde OneWire **DS18B20** | Mesure thermique directe en °C à la grille de soufflage. Requiert une résistance de tirage (*pull-up*) de 4.7 kΩ reliée au rail 3.3 V. |
| **LED Ventilateur** | `GPIO 25` | Sortie TOR | LED Verte + résistance 220 Ω | Signalisation locale immédiate de fonctionnement du ventilateur. |
| **LED Lampe** | `GPIO 26` | Sortie TOR | LED Verte + résistance 220 Ω | Signalisation locale immédiate de présence d'éclairage. |
| **LED Climatiseur** | `GPIO 27` | Sortie TOR | LED Bleue + résistance 220 Ω | Signalisation locale immédiate de production active de froid. |

### 2.2 Choix d'Ingénierie Logicielle Embarquée

- **Temps réel non-bloquant (`millis()`)** : Proscription des appels bloquants `delay()` dans la boucle principale. L'horodatage interne cadencé par `millis()` permet un rafraîchissement des LEDs locales à chaque passage de boucle (~quelques microsecondes de latence).
- **Conversion thermique asynchrone** : Activation de `capteurClim.setWaitForConversion(false)`. La demande de conversion 12-bit du DS18B20 s'exécute en tâche de fond sur le bus OneWire sans jamais immobiliser le processeur de l'ESP32 pendant les 750 ms requises.
- **Éradication de la fragmentation mémoire** : Proscription des objets dynamiques de la classe `String` pour la transmission. L'ESP32 utilise un tampon statique fixe `char payload[50]` et `snprintf()`, garantissant une stabilité continue du pointeur de tas (*heap*) même après des semaines d'exécution ininterrompue.
- **Code sentinelle de défaillance** : Si la sonde DS18B20 est débranchée ou renvoie une valeur anormale ($\le -100^\circ\text{C}$), l'ESP32 émet la valeur sentinelle `-999.0` interceptée par le serveur.

---

## 3. Protocole de Communication Réseau (Ingress IoT)

### Format de la charge utile (Payload)
L'ESP32 émet vers la route `POST /api/measurements` une chaîne de caractères ultra-légère au format CSV :

```http
POST /api/measurements HTTP/1.1
Host: smartoffice-bf47.onrender.com
Content-Type: text/plain
Content-Length: 17

1024,450,22.5
```

- **Champ 1** : Valeur ADC brute du potentiomètre / courant (0 à 4095).
- **Champ 2** : Valeur ADC brute de la photorésistance LDR (0 à 4095).
- **Champ 3** : Température brute mesurée en degrés Celsius avec 1 décimale (ou `-999.0` en cas de défaut).

### Avantages majeurs du format CSV face au JSON sur microcontrôleur :
1. **Taille du paquet divisée par 10** (~15 à 20 octets contre ~250 octets en JSON).
2. **Économie drastique de bande passante et d'énergie**.
3. **Zéro allocation dynamique sur le microcontrôleur**.

---

## 4. Couche Backend & Traitement (Node.js / Express)

Hébergé sur un conteneur cloud Linux (Render), le serveur Node.js constitue le centre névralgique de calcul et de distribution.

### 4.1 Traitement des flux entrants
1. **Réception et découpage** : Le middleware `express.text()` réceptionne le texte brut et sépare les composantes via `.split(',')`.
2. **Filtrage par Moyenne Mobile (Moving Average)** :
   - Maintien en RAM de deux files glissantes (FIFO) de taille $N = 5$ pour l'ADC ventilateur et l'ADC lampe.
   - Amortissement des micro-variations et du bruit intrinsèque des convertisseurs ADC de l'ESP32.
3. **Conversions physiques & Seuils d'évaluation** :
   - **Courant ventilateur** : $\text{Courant (A)} = \left(\frac{\text{ADC}_{\text{moy}}}{4095}\right) \times 2.0\text{ A}$. Seuil d'activation : $> 0.50\text{ A} \rightarrow \text{ON}$.
   - **Luminosité lampe** : Seuil d'activation : $\text{ADC}_{\text{moy}} < 600 \rightarrow \text{ON}$ (Option B, logique inversée).
   - **Climatiseur** :
     - Si $T \le -100^\circ\text{C} \rightarrow \text{INCONNU}$ (capteur défaillant).
     - Si $T < 18.0^\circ\text{C} \rightarrow \text{COOLING\_DETECTED}$ (soufflage actif de froid).
     - Sinon $\rightarrow \text{OFF}$.

### 4.2 Gestion de l'Obsolescence (*Stale Data Policy*)
- Le serveur mémorise l'horodatage exact `derniereHeureReception` de chaque trame POST valide.
- Lors d'une requête web `GET /api/latest`, le serveur compare :
  $$\Delta t = \text{Date.now}() - \text{derniereHeureReception}$$
- Si $\Delta t > 30\,000\text{ ms}$ (30 secondes), le serveur injecte la propriété `"stale": true` et bascule l'état de la carte en `"connection": "offline"`.

---

## 5. Couche Présentation Web (Frontend)

L'interface web est conçue en architecture *Vanilla Web* (HTML5 / CSS3 moderne / JavaScript ES6+) sans dépendance externe lourde.

### 5.1 Architecture à Deux Étapes (UX Flow)
1. **Écran d'Accueil / Splash Screen (`index.html`)** :
   - Résout la contrainte du *Cold Start* propre aux hébergements gratuits sur Render (mise en sommeil après inactivité).
   - Envoie une requête d'éveil immédiate au backend et guide visuellement l'utilisateur avant de basculer sur `dashboard.html`.
2. **Tableau de Bord Dynamique (`dashboard.html`)** :
   - Polling périodique cadencé à **1 seconde** (`setInterval(fetchData, 1000)`).
   - Pastille globale de statut : Vert = En ligne, Rouge = Hors ligne ou Données périmées.
   - Cartes modulaires pour chaque équipement affichant l'icône, la valeur courante et la pastille colorée de l'état.
   - **Bandeau d'alerte en pied de page** : Signale en temps réel toute anomalie critique (ex: rupture de la sonde DS18B20 ou données périmées).

---

## 6. Diagramme de Séquence des Échanges

```mermaid
sequenceDiagram
    autonumber
    participant ESP as ESP32 (Wokwi)
    participant SRV as Serveur Node.js (Render)
    participant WEB as Dashboard Web Client

    Note over ESP: Acquisition capteurs (ADC, DS18B20)<br/>Mise à jour LEDs locales
    ESP->>SRV: POST /api/measurements (CSV: "1024,450,22.5")
    Note over SRV: Filtrage moyenne mobile (RAM)<br/>Conversion physique & États<br/>Mémorisation dernière trame
    SRV-->>ESP: 201 Created ("OK")

    loop Polling toutes les 1000 ms
        WEB->>SRV: GET /api/latest
        alt Données fraîches (< 30s)
            SRV-->>WEB: 200 OK { stale: false, connection: "online", measurements: [...] }
            Note over WEB: Mise à jour statut Vert<br/>Actualisation des 3 cartes
        else Données périmées (> 30s)
            SRV-->>WEB: 200 OK { stale: true, connection: "offline", measurements: [...] }
            Note over WEB: Statut Rouge "Données périmées"<br/>Cartes basculées en INCONNU
        end
    end
```
