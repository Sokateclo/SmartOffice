/**
 * ============================================================================
 * PROJET SMARTOFFICE - SERVEUR BACKEND & API REST (NODE.JS / EXPRESS)
 * ============================================================================
 * 
 * DESCRIPTION :
 * Point central de l'architecture logicielle SmartOffice.
 * Ce serveur Express assure :
 * 1. La réception des télémesures brutes transmises par l'ESP32 en texte brut (CSV).
 * 2. Le lissage numérique des signaux par filtre à moyenne mobile (Moving Average).
 * 3. La conversion des grandeurs électriques et physiques (ADC -> Ampères, Lux, °C).
 * 4. La qualification métier des états des équipements (ON, OFF, COOLING_DETECTED, INCONNU).
 * 5. La distribution des données au format JSON normalisé pour le tableau de bord web.
 * 6. La surveillance de fraîcheur des données (détection du statut "stale" après 30 s).
 * 7. L'hébergement des fichiers statiques de l'application web frontend.
 * 
 * HÉBERGEMENT :
 * Conçu pour un déploiement PaaS (ex: Render) avec port dynamique (process.env.PORT).
 * 
 * Auteur  : Équipe SmartOffice
 * Version : 2.1 (Ingestion CSV, Filtrage RAM & API Standardisée)
 * ============================================================================
 */

const express = require('express');
const cors = require('cors');
const path = require('path');

// Initialisation de l'application Express
const app = express();

// ============================================================================
// CONFIGURATION DES MIDDLEWARES
// ============================================================================

// Autorise les requêtes cross-origin (CORS) pour le développement et l'accès distant
app.use(cors());

// Middleware crucial : Traitement des corps de requêtes en texte brut ('text/plain')
// C'est ici que sont décodées les trames CSV ultra-légères envoyées par l'ESP32
app.use(express.text());

// Service automatique des fichiers statiques du tableau de bord web (HTML, CSS, JS, Images)
// Rend le dossier "../web" directement accessible à la racine de l'URL
app.use(express.static(path.join(__dirname, '../web')));

// ============================================================================
// VARIABLES D'ÉTAT EN MÉMOIRE VIVE (RAM)
// ============================================================================

// Stocke la dernière trame formatée pour consultation immédiate par le frontend
let derniereMesure = null;

// Horodatage (epoch ms) de la dernière réception valide depuis le microcontrôleur
let derniereHeureReception = 0;

// Constante de caducité : Après 30 secondes sans trame, les données sont déclarées périmées ("stale")
const DELAI_EXPIRATION_MS = 30000;

// ============================================================================
// FILTRE DE MOYENNE MOBILE CÔTÉ SERVEUR (MOVING AVERAGE)
// ============================================================================
// L'ESP32 ayant été allégé pour garantir le temps réel strict, le filtrage
// anti-bruit des entrées analogiques (ADC) est déporté sur le serveur Node.js.
const TAILLE_MOYENNE = 5; // Nombre d'échantillons conservés dans la fenêtre glissante
let histVentilo = [];     // Historique glissant pour le potentiomètre / courant ventilateur
let histLampe = [];       // Historique glissant pour la photorésistance LDR

/**
 * Calcule la moyenne arithmétique d'un tableau de valeurs numériques.
 * 
 * @param {number[]} tableau - Liste des valeurs échantillonnées.
 * @returns {number} La moyenne calculée, ou 0 si le tableau est vide.
 */
function calculerMoyenne(tableau) {
    if (tableau.length === 0) return 0;
    const somme = tableau.reduce((cumul, valeur) => cumul + valeur, 0);
    return somme / tableau.length;
}

// ============================================================================
// ROUTES DE L'API REST
// ============================================================================

/**
 * ----------------------------------------------------------------------------
 * 1. ENDPOINT D'INGESTION DES MESURES : POST /api/measurements
 * ----------------------------------------------------------------------------
 * Reçoit la trame CSV transmise par l'ESP32 toutes les secondes.
 * Format attendu : "adcVentilo,adcLampe,tempBrute" (ex: "1024,450,22.5")
 */
app.post('/api/measurements', (req, res) => {
    try {
        // Validation basique de la présence d'un corps de requête
        if (!req.body || typeof req.body !== 'string') {
            return res.status(400).send("Corps de requete vide ou non textuel");
        }

        // Découpage de la chaîne CSV à l'aide de la virgule comme séparateur
        const elements = req.body.trim().split(',');
        if (elements.length < 3) {
            return res.status(400).send("Nombre de parametres insuffisant (attendu: 3)");
        }

        // Extraction et conversion typée des valeurs reçues
        const adcVentilo = parseInt(elements[0], 10);
        const adcLampe   = parseInt(elements[1], 10);
        const tempBrute  = parseFloat(elements[2]);

        // Vérification de la validité numérique des données extraites
        if (isNaN(adcVentilo) || isNaN(adcLampe) || isNaN(tempBrute)) {
            return res.status(400).send("Donnees numeriques corrompues");
        }

        // --- A. FILTRAGE PAR MOYENNE MOBILE GLISSANTE ---
        // Ajout au tampon du ventilateur et maintien de la taille maximale (FIFO)
        histVentilo.push(adcVentilo);
        if (histVentilo.length > TAILLE_MOYENNE) histVentilo.shift();

        // Ajout au tampon de la lampe et maintien de la taille maximale (FIFO)
        histLampe.push(adcLampe);
        if (histLampe.length > TAILLE_MOYENNE) histLampe.shift();

        // Calcul des moyennes lissées
        const moyVentilo = calculerMoyenne(histVentilo);
        const moyLampe   = calculerMoyenne(histLampe);

        // --- B. CONVERSIONS PHYSIQUES ---
        // Conversion de l'ADC (0..4095) en courant simulé (plage 0 à 2.0 Ampères)
        const courantAmperes = (moyVentilo / 4095.0) * 2.0;

        // --- C. QUALIFICATION DES ÉTATS MÉTIER SELON LES RÈGLES VALIDÉES ---
        // 1. Ventilateur : Considéré en marche si le courant moyen dépasse 0.5 A
        const etatVentilo = courantAmperes > 0.5 ? "ON" : "OFF";

        // 2. Éclairage : Règle "Option B" (LDR à logique inversée : tension basse = forte lumière)
        // Lampe considérée allumée si la valeur ADC moyenne est inférieure à 600
        const etatLampe = moyLampe < 600 ? "ON" : "OFF";

        // 3. Climatiseur : Analyse de la sonde de soufflage DS18B20
        let etatClim = "OFF";
        let valeurTemp = tempBrute;

        if (tempBrute <= -100.0) {
            // Code sentinelle émis par l'ESP32 en cas de sonde déconnectée ou défaillante (-999.0)
            etatClim = "INCONNU";
            valeurTemp = null; // Aucune température physique affichable
        } else if (tempBrute < 18.0) {
            // Seuil de détection du froid : En dessous de 18°C, le climatiseur souffle activement du froid
            etatClim = "COOLING_DETECTED";
        }

        // --- D. CONSTRUCTION DU MODÈLE DE DONNÉES STANDARDISÉ (docs/data-schema.md) ---
        const maintenant = Date.now();
        derniereMesure = {
            deviceId: "esp32-salle-1",
            roomId: "salle-1",
            ts: maintenant,
            connection: "online",
            measurements: [
                {
                    equipmentId: "ventilateur-1",
                    type: "current",
                    value: courantAmperes.toFixed(2),
                    unit: "A",
                    state: etatVentilo,
                    confidence: 0.85
                },
                {
                    equipmentId: "lampe-1",
                    type: "light",
                    value: Math.round(moyLampe),
                    unit: "lux",
                    state: etatLampe,
                    confidence: 0.90
                },
                {
                    equipmentId: "climatiseur-1",
                    type: "temperature",
                    value: valeurTemp,
                    unit: "°C",
                    state: etatClim,
                    confidence: 0.80
                }
            ],
            // Compatibilité avec les formats alternatifs de restitution
            equipments: [
                { id: "ventilateur-1", type: "current", state: etatVentilo, value: courantAmperes.toFixed(2), unit: "A" },
                { id: "lampe-1", type: "light", state: etatLampe, value: Math.round(moyLampe), unit: "lux" },
                { id: "climatiseur-1", type: "temperature", state: etatClim, value: valeurTemp, unit: "°C" }
            ]
        };

        // Enregistrement de l'heure de réception pour le calcul ultérieur de péremption
        derniereHeureReception = maintenant;

        // Réponse HTTP 201 Created pour confirmer la bonne réception
        res.status(201).send("OK");

    } catch (error) {
        console.error("[POST /api/measurements] Erreur de traitement :", error.message);
        res.status(400).send("Format de trame invalide");
    }
});

/**
 * ----------------------------------------------------------------------------
 * 2. ENDPOINT DE CONSULTATION TEMPS RÉEL : GET /api/latest
 * ----------------------------------------------------------------------------
 * Utilisé par le tableau de bord web (polling périodique toutes les secondes).
 * Renvoie la dernière trame disponible accompagnée du drapeau d'obsolescence (stale).
 */
app.get('/api/latest', (req, res) => {
    // Cas où le serveur vient de démarrer et n'a encore reçu aucun paquet de l'ESP32
    if (!derniereMesure) {
        return res.json({
            message: "En attente de donnees de l'ESP32...",
            stale: true,
            connection: "waiting",
            measurements: []
        });
    }

    // Calcul de la fraîcheur des données :
    // Si le temps écoulé depuis la dernière trame dépasse 30 secondes, les données sont "stale"
    const tempsEcoule = Date.now() - derniereHeureReception;
    const estObsolete = tempsEcoule > DELAI_EXPIRATION_MS;

    // Restitution de la trame enrichie du statut d'obsolescence
    res.json({
        ...derniereMesure,
        stale: estObsolete,
        connection: estObsolete ? "offline" : "online"
    });
});

/**
 * ----------------------------------------------------------------------------
 * 3. ROUTE DE SANTÉ / SUPERVISION : GET /api/health
 * ----------------------------------------------------------------------------
 * Permet aux services de monitoring (ex: UptimeRobot) de maintenir le conteneur
 * Render actif pour éviter les délais de démarrage à froid ("Cold Start").
 */
app.get('/api/health', (req, res) => {
    res.json({
        status: "up",
        uptime: process.uptime(),
        timestamp: Date.now(),
        hasData: derniereMesure !== null,
        lastDataAgeMs: derniereMesure ? (Date.now() - derniereHeureReception) : null
    });
});

// ============================================================================
// DÉMARRAGE DE L'ÉCOUTE RÉSEAU
// ============================================================================
// Le port est injecté par la plateforme d'hébergement (Render) ou fixé à 3000 en local
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log("==================================================");
    console.log(`  Serveur SmartOffice operationnel sur le port ${PORT}`);
    console.log(`  Tableau de bord : http://localhost:${PORT}/dashboard.html`);
    console.log("==================================================");
});
