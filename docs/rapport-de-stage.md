# Plan Détaillé du Rapport de Stage — Projet SmartOffice

Ce document constitue le canevas directeur complet et structuré du rapport de stage. Les sections annotées d'un marqueur `[À REMPLIR]` doivent être personnalisées par l'étudiant avec ses données spécifiques, ses ressentis et les informations administratives de son établissement et de l'entreprise d'accueil (**BFT GROUP**).

---

# PAGE DE GARDE [À REMPLIR]
* **Titre du rapport** : Conception et Déploiement d'un Dispositif IoT Portatif de Supervision Environnementale : Le Système SmartOffice
* **Nom et Prénom de l'étudiant** : SONOUNAMETO Kafui Ted-Clovis
* **Filière / Spécialité** : [À REMPLIR : 2ème année — Systèmes Embarqués / Informatique & IoT]
* **Nom de l'établissement d'enseignement** : [À REMPLIR : Nom de l'École ou de l'Université]
* **Nom de l'entreprise d'accueil** : **BFT GROUP**
* **Tuteur en entreprise** : [À REMPLIR : Titre, Prénom et Nom du tuteur]
* **Tuteur pédagogique / universitaire** : [À REMPLIR : Titre, Prénom et Nom de l'enseignant référent]
* **Dates du stage** : [À REMPLIR]
* **Année universitaire** : 2026 – 2027

---

# REMERCIEMENTS [À REMPLIR]
> *Conseils de rédaction : Remercier le tuteur en entreprise chez BFT GROUP pour son encadrement technique, les membres de l'équipe pour leur accueil, le tuteur académique ainsi que les proches.*

[À REMPLIR : Rédiger ici les remerciements personnalisés.]

---

# RÉSUMÉ / ABSTRACT

### Résumé (Français)
Dans un contexte où la sobriété énergétique et le confort thermique représentent des enjeux majeurs dans les bureaux tertiaires, les équipements laissés allumés ou les dérives thermiques constituent une problématique courante. Le projet **SmartOffice** répond à ce besoin par un dispositif IoT portatif de supervision environnementale pour une salle, alimenté de manière autonome par **6V (4 piles de 1.5V sur la broche VIN)**. Basé sur un microcontrôleur **ESP32**, il intègre une sonde thermique **DS18B20** (climatiseur `ON` si $T \le 29.0^\circ\text{C}$, `OFF` si $T > 29.0^\circ\text{C}$), une photorésistance **LDR** analogique (détection d'éclairage $> 1000\text{ ADC}$), deux LEDs locales de signalisation, un serveur **Node.js / Express** déployé sur Render et un tableau de bord web temps réel.

### Abstract (English)
In office environments, energy efficiency and thermal comfort are major concerns. **SmartOffice** is a portable IoT environmental monitoring device for a single room, powered by an external **6V battery pack (4×1.5V on the VIN pin)**. Built around an **ESP32** microcontroller, it combines a **DS18B20** digital temperature probe (air conditioning `ON` when $T \le 29.0^\circ\text{C}$, `OFF` when $T > 29.0^\circ\text{C}$), an analog **LDR** light sensor (lighting detection $> 1000\text{ ADC}$), two local indicator LEDs, a cloud-hosted **Node.js / Express** backend on Render, and a real-time web dashboard.

---

# GLOSSAIRE ET ACRONYMES
* **ADC** : Analog-to-Digital Converter (Convertisseur Analogique-Numérique, ADC1 de l'ESP32)
* **API** : Application Programming Interface
* **CORS** : Cross-Origin Resource Sharing
* **CSV** : Comma-Separated Values (Valeurs Séparées par des Virgules)
* **ESP32** : Microcontrôleur 32-bit Wi-Fi produit par Espressif Systems
* **GPIO** : General Purpose Input/Output
* **IoT** : Internet of Things (Internet des Objets)
* **LDR** : Light Dependent Resistor (Photorésistance analogique)
* **MVP** : Minimum Viable Product (Produit Minimum Viable)
* **PaaS** : Platform as a Service (Render)
* **VIN** : Broche d'alimentation externe régulée (6V $\rightarrow$ 3.3V interne)

---

# INTRODUCTION GÉNÉRALE

### 1. Contexte global et enjeux
* La maîtrise énergétique et le suivi des conditions ambiantes dans les locaux professionnels.
* L'intérêt de l'IoT portatif sans modification de l'installation électrique existante.

### 2. Présentation du sujet de stage
* Conception d'un démonstrateur MVP portatif supervisant **une salle** (température + éclairage).
* Alimentation autonome par **4 piles de 1.5V (6V sur VIN)** et transmission Wi-Fi vers le cloud.

### 3. Annonce du plan
* Entreprise (BFT GROUP) $\rightarrow$ Déroulement et Réalisation du projet SmartOffice $\rightarrow$ Résultats et Validation.

---

# CHAPITRE 1 : L'ENTREPRISE D'ACCUEIL (BFT GROUP)

### 1.1 Identification de l'entreprise
BFT Group, pour *Banking and Financial Technologies Group*, est une startup béninoise spécialisée dans la technologie financière (fintech), tournée vers l'inclusion financière. Elle propose des services allant de l'évaluation de la maturité digitale à la mise en place d'infrastructures sécurisées, en passant par le déploiement de plateformes, la formation et le support technique pour les institutions de microfinance (IMF), les banques postales, les sociétés d'assurance et les régulateurs.

### 1.2 Situation géographique
Le siège de BFT Group est situé à Cotonou (Bénin), dans le quartier Cadjehoun, Immeuble Festival des Glaces (2e étage, bureau 204), 04 BP 1148 Cotonou. L'entreprise déclare également une présence dans douze pays africains, avec des partenaires tels que la FUCEC (Togo), la FECECAM (Bénin), la FCBB (Burkina Faso) et le PAMECAS (Sénégal).

### 1.3 Historique et membres fondateurs
Créée en 2017 (à l'origine appelée Benin FinTech, certaines sources mentionnant 2019 pour l'immatriculation), l'entreprise a été fondée par trois entrepreneurs africains, dont Olivier KOUETE (Directeur général et cofondateur) et Amos AVOCE (ancien du Groupe ADS), avec Cherif ADJAHO au poste de secrétaire général. Elle a développé des produits phares comme SmartPay et SmartAgri.

### 1.4 Mission, activités et organisation
Sa mission consiste à fournir des solutions technologiques adaptées aux réalités africaines (finance digitale, monétique, data management, cybersécurité, paiement électronique) afin de renforcer l'inclusion financière. Son organisation s'articule autour d'une direction générale et de plusieurs départements clés.

---

# CHAPITRE 2 : DÉROULEMENT DU STAGE ET PROJET SMARTOFFICE

### 2.1 Contexte, Périmètre MVP et Cahier des Charges
* **Périmètre retenu** : Supervision d'une salle unique avec 2 grandeurs physiques :
  * **Température (`DS18B20`, GPIO 15)** : État `ON` si $T \le 29.0^\circ\text{C}$ (climatisation fonctionnelle), `OFF` si $T > 29.0^\circ\text{C}$ (alerte surchauffe).
  * **Éclairage (`LDR`, GPIO 35)** : État `ON` si $\text{ADC} > 1000$ (logique directe : lumière = valeur haute), `OFF` sinon.
* **Signalisation locale** : 2 LEDs sur `GPIO 25` (Température) et `GPIO 26` (Lumière).
* **Autonomie matérielle** : Alimentation externe **6V (4 piles × 1.5V)** raccordée sur la broche **VIN**.
* **Règle de sécurité** : *Un capteur défaillant ou déconnecté passe à l'état `INCONNU`, jamais `OFF`.*

### 2.2 Architecture Technique du Système
* **Couche Embarquée (Edge)** : ESP32 DevKit, DS18B20 sur bus 1-Wire (pull-up $4.7\text{ k}\Omega$), LDR sur ADC1 avec pont diviseur $10\text{ k}\Omega$, LEDs locales.
* **Protocole de Communication** : Trame CSV ultra-légère `"temp,ldr"` (ex: `"31.5,3800"`) formatée par `snprintf()` sans allocation dynamique `String`.
* **Couche Backend (Node.js / Express sur Render)** :
  * Parsing tolérant à `"ERR"` (`value: null`, `state: "INCONNU"`).
  * Lissage de la LDR par moyenne mobile glissante (5 échantillons en RAM).
  * Évaluation des seuils (`temp <= 29.0` et `ldr > 1000`) et gestion du statut *Stale* (> 30 s).
* **Couche Présentation Web** :
  * Écran d'accueil (`index.html`) amortissant le *Cold Start* de Render.
  * Tableau de bord (`dashboard.html`) à 2 cartes (**Climatiseur**, **Éclairage**), barre d'alerte matériel HS et fenêtre modale **"À propos du projet"**.

### 2.3 Réalisation et Étapes de Développement
* **Phase 1** : Prototypage initial sous simulateur Wokwi.
* **Phase 2** : Développement du serveur Express, déploiement cloud sur Render et création du dashboard web.
* **Phase 3** : Recentrage MVP sur matériel réel (`demo_mvp.ino`), câblage physique du DS18B20 et de la LDR, intégration de l'alimentation **6V (4×1.5V sur VIN)**.

### 2.4 Difficultés Rencontrées et Solutions Apportées
* **1. Sonde DS18B20 retournant `-127°C`** : Ajout de la résistance de pull-up de $4.7\text{ k}\Omega$ sur GPIO 15 et passage en lecture asynchrone (`setWaitForConversion(false)`), avec gestion d'erreur `"ERR"`.
* **2. Évolution de la logique LDR** : Passage d'une maquette simulée inversée au montage réel en logique directe (LDR côté 3.3V, $10\text{ k}\Omega$ au GND) avec seuil validé à $> 1000\text{ ADC}$.
* **3. Fragmentation RAM et délais bloquants** : Suppression de `String` au profit de `snprintf()` et cadencement non-bloquant avec `millis()`.
* **4. Démarrage à froid (*Cold Start*) sur Render** : Splash screen de pré-chargement et route `/api/health`.

---

# CHAPITRE 3 : RÉSULTATS, TESTS ET VALIDATION

### 3.1 Scénarios Testés sur le Prototype MVP
1. Température maintenue à $T \le 29.0^\circ\text{C}$ $\rightarrow$ passage à l'état `ON` sur le dashboard et allumage de la LED sur GPIO 25.
2. Élévation de température au-dessus de $29.0^\circ\text{C}$ ($T > 29.0^\circ\text{C}$) $\rightarrow$ passage à `OFF` (alerte surchauffe) et extinction de la LED.
3. Éclairage de la LDR ($\text{ADC} > 1000$) $\rightarrow$ passage à `ON` et allumage de la LED sur GPIO 26.
4. Déconnexion de la sonde DS18B20 $\rightarrow$ émission `"ERR"`, état `INCONNU` et alerte "Capteur HS" dans le bandeau inférieur.
5. Coupure Wi-Fi $> 30\text{ s}$ $\rightarrow$ basculement automatique en mode *Stale* (`Hors ligne (Données périmées)`).
6. Fonctionnement autonome sur piles **6V (4×1.5V sur VIN)**.

### 3.2 Analyse des Performances [À REMPLIR]
* [À REMPLIR : Captures d'écran du dashboard en fonctionnement réel, mesures de température relevées et durée d'autonomie constatée sur piles].

---

# CONCLUSION GÉNÉRALE ET PERSPECTIVES

### 1. Bilan Technique
* Réalisation complète d'un dispositif IoT portatif, fiable et opérationnel de bout en bout (ESP32 $\rightarrow$ Wi-Fi $\rightarrow$ Render $\rightarrow$ Dashboard).

### 2. Bilan Personnel [À REMPLIR]
* [À REMPLIR : Apports du stage chez BFT GROUP sur le plan technique et professionnel].

### 3. Perspectives d'Évolution
* Extension à plusieurs salles (ajout de capteurs LDR supplémentaires sur les broches ADC1 libres).
* Intégration d'une pince ampèremétrique pour la mesure de consommation électrique globale.
* Persistance des données en base SQLite / PostgreSQL pour l'historisation.
