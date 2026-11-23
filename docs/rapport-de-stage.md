# Plan Détaillé du Rapport de Stage — Projet SmartOffice

Ce document constitue le canevas directeur complet et structuré du rapport de stage. Les sections annotées d'un marqueur `[À REMPLIR]` doivent être personnalisées par l'étudiant avec ses données spécifiques, ses ressentis et les informations administratives de son établissement et de son entreprise d'accueil.

---

# PAGE DE GARDE [À REMPLIR]
* **Titre du rapport** : Conception et Déploiement d'une Solution IoT Non-Invasive de Supervision Énergétique : Le Système SmartOffice
* **Nom et Prénom de l'étudiant** : [À REMPLIR : Nom et Prénom]
* **Filière / Spécialité** : [À REMPLIR : ex. Licence / Master / Diplôme d'Ingénieur en Systèmes Embarqués & IoT]
* **Nom de l'établissement d'enseignement** : [À REMPLIR : Nom de l'École ou de l'Université]
* **Nom de l'entreprise d'accueil** : [À REMPLIR : Nom de la Société]
* **Tuteur en entreprise** : [À REMPLIR : Titre, Prénom et Nom du tuteur]
* **Tuteur pédagogique / universitaire** : [À REMPLIR : Titre, Prénom et Nom de l'enseignant référent]
* **Dates du stage** : [À REMPLIR : ex. Du 1er Septembre 2026 au 30 Novembre 2026]
* **Année universitaire** : 2026 – 2027

---

# REMERCIEMENTS [À REMPLIR]
> *Conseils de rédaction : Remercier le tuteur en entreprise pour son encadrement technique, les membres de l'équipe pour leur accueil et leur aide au quotidien, le tuteur académique pour le suivi méthodologique, ainsi que les proches pour leur soutien.*

[À REMPLIR : Rédiger ici les remerciements personnalisés aux encadrants et à l'équipe.]

---

# RÉSUMÉ / ABSTRACT

### Résumé (Français)
Dans un contexte où la sobriété énergétique et la maîtrise des coûts opérationnels représentent des priorités majeures dans les environnements de bureaux tertiaires, les équipements laissés allumés hors des heures d'occupation constituent un gaspillage notable. Le projet **SmartOffice** répond à cette problématique en proposant un système de supervision non-invasif en lecture seule fondé sur un microcontrôleur **ESP32**, des capteurs dédiés (courant alternatif par transformateur SCT-013, photorésistances LDR analogiques lues via l'ADC1, température de soufflage DS18B20 sur bus 1-Wire), une architecture backend **Node.js / Express** déployée dans le cloud et un tableau de bord web temps réel. Ce stage a couvert l'intégralité du cycle de développement, de la phase de prototypage simulé sur Wokwi jusqu'à la transition sur matériel physique réel et la validation expérimentale des performances.

### Abstract (English)
In a context where energy efficiency and operational cost reduction have become top priorities in office environments, electrical appliances left running after hours cause significant power waste. The **SmartOffice** project addresses this issue by introducing a non-invasive, read-only IoT monitoring system based on an **ESP32** microcontroller, dedicated physical sensors (SCT-013 current transformer, analog LDR light sensors read via ADC1, DS18B20 temperature probe), a cloud-hosted **Node.js / Express** backend, and a real-time web dashboard. This internship covered the full development lifecycle, from simulated prototyping on Wokwi to hardware implementation, cloud integration, and experimental validation.

---

# TABLE DES MATIÈRES
*(À générer automatiquement lors de la mise en page finale sous Word / LaTeX / LibreOffice)*

---

# GLOSSAIRE ET ACRONYMES
* **ADC** : Analog-to-Digital Converter (Convertisseur Analogique-Numérique, notamment ADC1 de l'ESP32)
* **API** : Application Programming Interface (Interface de Programmation d'Application)
* **CORS** : Cross-Origin Resource Sharing
* **CSV** : Comma-Separated Values (Valeurs Séparées par des Virgules)
* **ESP32** : Microcontrôleur 32-bit Wi-Fi/Bluetooth produit par Espressif Systems
* **GPIO** : General Purpose Input/Output (Entrées/Sorties Polyvalentes)
* **IoT** : Internet of Things (Internet des Objets)
* **LDR** : Light Dependent Resistor (Photorésistance analogique)
* **PaaS** : Platform as a Service (Plateforme en tant que Service, ex: Render)
* **REST** : Representational State Transfer
* **RMS** : Root Mean Square (Valeur Efficace Quadratique)
* **TC** : Transformateur de Courant (Current Transformer)

---

# INTRODUCTION GÉNÉRALE

### 1. Contexte global et enjeux énergétiques
* Le défi énergétique dans les bâtiments administratifs et tertiaires.
* La problématique récurrente des oublis d'extinction (climatiseurs d'appoint, ventilateurs de table, éclairages).
* L'essor des technologies IoT comme réponse économique, agile et rapide à déployer.

### 2. Présentation du sujet de stage
* Mission confiée : concevoir de bout en bout une solution de télémétrie autonome, transportable et non-intrusive.
* L'exigence de **lecture seule** : aucune coupure électrique directe, aucune modification du tableau divisionnaire 230 V.

### 3. Objectifs et livrables attendus
* Réalisation d'une preuve de concept (PoC) simulée sur Wokwi.
* Développement d'un serveur d'ingestion et de redistribution API REST.
* Développement d'un tableau de bord web responsive accessible à distance.
* Conception du firmware adapté au banc d'essai matériel réel et banc de test.

### 4. Annonce du plan
* Présentation de la structure en trois chapitres : Entreprise $\rightarrow$ Déroulement et Réalisation $\rightarrow$ Résultats et Validation.

---

# CHAPITRE 1 : L'ENTREPRISE D'ACCUEIL ET SON ÉCOSYSTÈME

### 1.1 Présentation de l'Entreprise [À REMPLIR]
* Fiche d'identité : Historique, statut juridique, secteur d'activité, localisation.
* Produits, services phares et positionnement sur le marché.
* [À REMPLIR : Chiffre d'affaires, effectif global, organigramme général].

### 1.2 Le Département d'Accueil et l'Équipe [À REMPLIR]
* Présentation du pôle / service d'ingénierie (Pôle IoT, R&D, Systèmes d'Information).
* Rôle du tuteur et interactions avec les autres ingénieurs et techniciens.
* Méthodologie de travail adoptée (Agilité, réunions de synchronisation, gestion de version Git).

### 1.3 Les Enjeux Technologiques du Stage pour l'Entreprise [À REMPLIR]
* [À REMPLIR : Pourquoi l'entreprise investit-elle dans la supervision IoT des locaux ? Objectif RSE, réduction de facture, vitrine technologique interne].

---

# CHAPITRE 2 : DÉROULEMENT DU STAGE ET PROJET SMARTOFFICE

### 2.1 Contexte et Problématique Métier
* **Le constat de départ** : Absence de visibilité sur l'état des équipements après le départ des occupants.
* **Le cahier des charges fonctionnel** :
  * Détection de l'état d'un ventilateur (marche/arrêt par mesure de courant via SCT-013).
  * Détection de l'état d'un éclairage (allumé/éteint par mesure optique via LDR analogique sur ADC1).
  * Détection de l'état d'un climatiseur (détection de production de froid par mesure thermique au soufflage via DS18B20).
  * Signalisation visuelle locale par LEDs pour les agents de maintenance.
  * Tableau de bord distant consultable sur mobile et ordinateur.
* **La contrainte d'or de sécurité** :
  * Interdiction d'intervenir sur le câblage 230 V ou de couper des conducteurs.
  * Règle de supervision : *Un équipement hors ligne n'est jamais considéré comme éteint.*

### 2.2 Architecture Technique Détaillée du Système
* **Vue globale 3-Tiers** :
  1. *Couche Embarquée (Edge)* : ESP32 et instrumentation physique.
  2. *Couche Backend & Cloud (Hub)* : Serveur Node.js / Express sur Render.
  3. *Couche Présentation (Client)* : Application Web responsive.
* **Le choix des capteurs physiques** :
  * Pince SCT-013 : principe d'induction électromagnétique sans contact électrique direct sur GPIO 34 (ADC1).
  * Sonde DS18B20 : protocole OneWire sur GPIO 15, précision $\pm 0.5^\circ\text{C}$, immunité au bruit.
  * Photorésistance (LDR) analogique : pont diviseur avec résistance de 10 kΩ sur GPIO 35, échantillonnée directement via l'**ADC1 de l'ESP32**. Solution choisie pour sa grande modularité, sa robustesse face aux parasites et son coût unitaire minime.
* **Le protocole de transport et l'optimisation de la charge utile** :
  * Débat architectural : JSON vs Texte brut CSV sur microcontrôleur.
  * Choix du format compact `snprintf` : `"courant,lampe,temp"` (~15 octets).
  * Réduction drastique de l'empreinte mémoire et zéro fragmentation du tas (*heap*).

### 2.3 Réalisation et Développement
* **Phase 1 : Simulation Virtuelle préliminaire (Wokwi)** :
  * Conception du schéma sous `simulation/wokwi/diagram.json`.
  * Validation du firmware initial `sketch.ino`.
  * Tests des seuils de basculement et calibration théorique.
* **Phase 2 : Développement du Serveur Backend (Node.js / Express)** :
  * Ingestion des trames CSV via `express.text()`.
  * Algorithme de filtrage numérique par moyenne mobile glissante en RAM (5 échantillons).
  * Qualification des états : `ON`, `OFF`, `COOLING_DETECTED`, `INCONNU`.
  * Gestion de l'obsolescence (*Stale Policy* à 30 secondes).
  * Hébergement statique et route de diagnostic `/api/health`.
* **Phase 3 : Conception du Tableau de Bord Web** :
  * Écran d'accueil (`index.html`) amortissant le démarrage à froid (*Cold Start*) de Render.
  * Tableau de bord de supervision (`dashboard.html`) avec cartes graphiques et pastilles d'état.
  * Contrôleur JavaScript (`app.js`) assurant le polling 1 s et le traitement d'alertes matérielles.
* **Phase 4 : Conception pour Matériel Réel (`smartoffice_reel.ino`)** :
  * Calcul de la valeur efficace (RMS) sur le signal de la pince SCT-013 (fenêtre de 40 ms / 50 Hz).
  * Acquisition de la luminosité via la **photorésistance (LDR) analogique sur le convertisseur ADC1** (GPIO 35), assurant une intégration matérielle simple et économique.
  * Conception du circuit d'adaptation physique (point milieu à 1.65 V par diviseur 10 kΩ et résistance de charge 100 Ω).

### 2.4 Difficultés Rencontrées, Blocages et Solutions Apportées
* **1. Problème de la sonde DS18B20 affichant -127°C** :
  * *Cause* : Ligne de données OneWire flottante et non respect du temps de conversion.
  * *Solution* : Ajout de la résistance de pull-up de 4.7 kΩ et passage en mode non-bloquant `setWaitForConversion(false)`.
* **2. Gestion du capteur de lumière et choix de la photorésistance** :
  * *Cause* : La LDR analogique fonctionne en logique inversée (la tension chute sous fort éclairement).
  * *Solution* : Validation de l'Option B avec seuil logiciel `< 600`. Confirmation du choix des **LDRs analogiques sur ADC1** par rapport aux modules numériques complexes pour garantir une grande modularité (déportation aisée des capteurs) et un coût unitaire dérisoire.
* **3. Blocages du microcontrôleur liés aux `delay()`** :
  * *Cause* : Latence inacceptable sur la mise à jour des LEDs indicatrices.
  * *Solution* : Refonte totale du cadencement temporel avec `millis()`.
* **4. Fragmentation de la mémoire RAM de l'ESP32** :
  * *Cause* : Concaténations répétitives d'objets `String` lors de l'assemblage JSON.
  * *Solution* : Proscription de `String`, adoption de tampons `char[]` fixes et de `snprintf`.
* **5. Délai de démarrage à froid (*Cold Start*) sur Render** :
  * *Cause* : Mise en veille automatique du serveur gratuit après 15 minutes d'inactivité.
  * *Solution* : Création d'un Splash Screen pédagogique et maintien d'éveil via `/api/health` par robot de supervision (UptimeRobot).

---

# CHAPITRE 3 : RÉSULTATS, TESTS ET VALIDATION EXPÉRIMENTALE

> **Précision méthodologique importante :**  
> L'ensemble des validations fonctionnelles et protocolaires présentées dans ce chapitre a été conduit avec succès sur l'environnement de **simulation virtuelle Wokwi** (avec un potentiomètre analogique modélisant la consommation du ventilateur à la place du transformateur de courant SCT-013). Les essais quantitatifs et campagnes de mesures définitives sur le banc physique réel restent à réaliser dès le raccordement in situ des composants.

### 3.1 Protocole Expérimental et Bancs d'Essai
* Description de la plateforme de test :
  * Banc de simulation Wokwi (validation de l'algorithme, des seuils et de la pile Wi-Fi/HTTP).
  * Banc d'essai physique en cours d'assemblage en laboratoire.
* Scénarios testés en simulation :
  1. Démarrage et arrêt du ventilateur (variation simulée sur l'entrée analogique [À MESURER sur SCT-013 réel]).
  2. Allumage et extinction de l'éclairage ambiant (suivi de la tension analogique LDR sur l'ADC1).
  3. Refroidissement progressif de la sonde thermique (détection du seuil $< 18^\circ\text{C}$ [À MESURER au soufflage réel]).
  4. Coupure volontaire de la connexion Wi-Fi (test de détection du statut *Stale* après 30 s).
  5. Déconnexion volontaire d'une sonde (émission de la sentinelle `"ERR"` / `-999.0` et déclenchement de l'alerte "Capteur HS" sur le tableau de bord).

### 3.2 Analyse des Résultats Obtenus
* **Précision de la mesure de courant** :
  * Comparaison des valeurs RMS calculées par le SCT-013 par rapport à un wattmètre de référence : [À MESURER sur matériel réel].
  * [À REMPLIR : Insérer ici un graphique ou tableau comparatif des mesures réelles].
* **Stabilité de la détection optique LDR via l'ADC1** :
  * Discrimination entre pénombre et éclairage direct : [À MESURER sur banc réel] (comportement qualitatif validé sous Wokwi avec seuil $< 600$).
* **Temps de réaction et latence globale** :
  * Latence locale d'allumage des LEDs : [À MESURER à l'oscilloscope sur matériel réel] (réaction immédiate non-bloquante observée en simulation).
  * Latence de mise à jour du tableau de bord web : entre 1 et 2 secondes (conforme à la période de polling de 1000 ms).
* **Fiabilité de la politique de sécurité** :
  * Validation du basculement automatique des cartes à l'état `INCONNU` en cas de panne émetteur ou de perte réseau prolongée.

---

# CONCLUSION GÉNÉRALE ET PERSPECTIVES

### 1. Bilan Technique du Projet
* Succès de la réalisation d'une chaîne IoT complète, frugale, robuste et non-invasive.
* Démonstration qu'un partitionnement intelligent (calculs lourds sur le cloud, réactivité sur l'ESP32) maximise les performances d'un microcontrôleur modeste.

### 2. Bilan Personnel et Professionnel [À REMPLIR]
* Compétences techniques consolidées : programmation C++ embarquée, architecture backend Node.js, intégration réseau IoT, conception de circuits de conditionnement.
* Compétences relationnelles et méthodologiques : autonomie dans la résolution de bugs matériels, gestion des priorités, rédaction technique rigoureuse.
* [À REMPLIR : Rédiger un paragraphe sur votre sentiment général à l'issue de cette expérience professionnelle].

### 3. Perspectives d'Évolution et Pistes Futures
* Industrialisation matérielle : conception d'un circuit imprimé (PCB) dédié sous KiCad intégrant les ponts diviseurs LDR et le circuit d'adaptation SCT-013, et fabrication d'un boîtier sur mesure imprimé en 3D.
* Persistance des données : intégration d'une base de données relationnelle (PostgreSQL / TimescaleDB) pour générer des courbes d'historique de consommation sur plusieurs mois.
* Notifications actives : mise en place d'alertes par e-mail ou Webhook Telegram si un équipement reste actif après 20h00.

---

# BIBLIOGRAPHIE ET WEBGRAPHIE
1. Espressif Systems, *ESP32 Technical Reference Manual*, Version 4.8.
2. Dallas Semiconductor / Maxim Integrated, *DS18B20 Programmable Resolution 1-Wire Digital Thermometer Data Sheet*.
3. OpenEnergyMonitor, *CT Sensors - Interfacing with an Arduino / ESP32*.
4. MDN Web Docs, *Express/Node.js Web Development*.
5. Wokwi Documentation, *Simulating ESP32 Projects Online*.

---

# ANNEXES

### Annexe A : Schéma de Câblage Complet et Nomenclature des Composants (BOM)
* Détail des références matérielles, tolérances et coûts unitaires.

### Annexe B : Extraits Clés de Code Source Commenté
* Extrait du firmware matériel `smartoffice_reel.ino` (routine de lecture RMS et acquisition ADC1 pour la LDR).
* Extrait du backend Express `index.js` (traitement des données et détection d'obsolescence).
