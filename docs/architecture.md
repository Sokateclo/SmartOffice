# Architecture Technique

## 1. Chaîne d'acquisition (ESP32)
- **Ventilateur** : Potentiomètre sur GPIO 34 (simule le capteur de courant SCT-013).
- **Lampe** : LDR sur GPIO 35 (logique inversée, ADC < 600 = allumée).
- **Climatiseur** : DS18B20 sur GPIO 15 (Bus OneWire, résistance 4.7kΩ).
- **Signalisation locale** : 3 LEDs (Rouge, Verte, Jaune) sur GPIO 25, 26, 27.

## 2. Traitement et Optimisation (Le point fort du projet)
- **Filtrage** : Moyenne mobile sur 10 échantillons.
- **Temps réel** : Utilisation de `millis()` (code non-bloquant) au lieu de `delay()`.
- **Allègement** : L'ESP32 n'envoie pas de JSON (trop lourd), mais une simple chaîne de caractères : `"courant,lampe,temperature"` (ex: `1.24,450,22.5`).

## 3. Serveur & Base de données (Node.js)
- Serveur Express minimaliste hébergé sur Render.
- Reçoit le texte brut, le découpe, et reconstruit un JSON propre pour le frontend.
- **Gestion du "Stale"** : Si aucune donnée n'est reçue depuis 30 secondes, le serveur prévient le frontend que les données sont périmées.

## 4. Interface Web (Frontend)
- **Page 1 (`index.html`)** : Splash screen qui réveille le serveur Render (évite les timeouts).
- **Page 2 (`dashboard.html`)** : Interroge le serveur toutes les 3 secondes.
- **Sécurité** : Si les données sont "stale" (périmées), les cartes passent en INCONNU et la pastille passe au rouge. Un équipement hors ligne n'est jamais considéré comme éteint.