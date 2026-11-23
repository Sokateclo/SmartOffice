/**
 * ============================================================================
 * PROJET SMARTOFFICE - SERVEUR BACKEND & API REST (NODE.JS / EXPRESS)
 * ============================================================================
 * 
 * DESCRIPTION :
 * Point central de l'architecture logicielle SmartOffice.
 * Ce serveur Express assure :
 * 1. La réception des télémesures brutes transmises par l'ESP32 en texte brut (CSV).
 * 2. Le parsing tolérant aux erreurs : chaque champ "ERR" ou sentinelle invalide (-999.0)
 *    est transformé en value: null et state: "INCONNU" pour l'équipement concerné,
 *    sans rejeter l'ensemble de la trame.
 * 3. Le lissage numérique des signaux par filtre à moyenne mobile (Moving Average).
 * 4. La conversion des grandeurs électriques et physiques (mA -> A, ADC, °C).
 * 5. La qualification métier des états des équipements (ON, OFF, COOLING_DETECTED, INCONNU).
 * 6. La distribution des données au format JSON normalisé pour le tableau de bord web.
 * 7. La surveillance de fraîcheur des données (détection du statut "stale" après 30 s).
 * 8. L'hébergement des fichiers statiques de l'application web frontend.
 * 
 * HÉBERGEMENT :
 * Conçu pour un déploiement PaaS (ex: Render) avec port dynamique (process.env.PORT).
 * 
 * Auteur  : Équipe SmartOffice
 * Version : 2.2 (Tolérance aux pannes, RMS Courant & Unités Standardisées)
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
const TAILLE_MOYENNE = 5; // Nombre d'échantillons conservés dans la fenêtre glissante
let histVentilo = [];     // Historique glissant pour le courant efficace (mA)
let histLampe = [];       // Historique glissant pour la photorésistance LDR (ADC)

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
 * Format attendu : "courant,lampe,temperature" (ex: "1024,450,22.5" ou "ERR,450,22.5")
 */
app.post('/api/measurements', (req, res) => {
    try {
        // Validation basique de la présence d'un corps de requête textuel
        if (!req.body || typeof req.body !== 'string') {
            return res.status(400).send("Corps de requete vide ou non textuel");
        }

        // Découpage de la chaîne CSV à l'aide de la virgule comme séparateur
        const elements = req.body.trim().split(',');
        if (elements.length < 3) {
            return res.status(400).send("Nombre de parametres insuffisant (attendu: 3)");
        }

        const rawCourant = elements[0].trim();
        const rawLampe   = elements[1].trim();
        const rawTemp    = elements[2].trim();

        // --------------------------------------------------------------------
        // A. TRAITEMENT DU VENTILATEUR (COURANT EN MA -> A)
        // --------------------------------------------------------------------
        let valeurCourant = null;
        let etatVentilo = "INCONNU";

        if (rawCourant !== "ERR") {
            const parsedCourant = parseFloat(rawCourant);
            if (!isNaN(parsedCourant) && parsedCourant >= 0) {
                // Ajout à l'historique uniquement si la valeur est valide
                histVentilo.push(parsedCourant);
                if (histVentilo.length > TAILLE_MOYENNE) histVentilo.shift();

                const moyVentilo = calculerMoyenne(histVentilo);
                // Le firmware réel envoie les mA RMS (ex: 500 mA pour 0.5 A, ou 1024 en test/Wokwi)
                // Conversion en Ampères en divisant par 1000
                const courantAmperes = moyVentilo / 1000.0;
                valeurCourant = courantAmperes.toFixed(2);
                etatVentilo = courantAmperes >= 0.5 ? "ON" : "OFF";
            }
        }

        // --------------------------------------------------------------------
        // B. TRAITEMENT DE LA LAMPE (LDR ANALOGIQUE - VALEUR BRUTE ADC)
        // --------------------------------------------------------------------
        let valeurLampe = null;
        let etatLampe = "INCONNU";

        if (rawLampe !== "ERR") {
            const parsedLampe = parseInt(rawLampe, 10);
            if (!isNaN(parsedLampe) && parsedLampe >= 0 && parsedLampe <= 4095) {
                histLampe.push(parsedLampe);
                if (histLampe.length > TAILLE_MOYENNE) histLampe.shift();

                const moyLampe = calculerMoyenne(histLampe);
                valeurLampe = Math.round(moyLampe);
                // Option B (logique inversée) : ADC < 600 -> Lampe allumée
                etatLampe = moyLampe < 600 ? "ON" : "OFF";
            }
        }

        // --------------------------------------------------------------------
        // C. TRAITEMENT DU CLIMATISEUR (SONDE DE TEMPÉRATURE DS18B20 EN °C)
        // --------------------------------------------------------------------
        let valeurTemp = null;
        let etatClim = "INCONNU";

        if (rawTemp !== "ERR") {
            const parsedTemp = parseFloat(rawTemp);
            // Détection de validité : rejet des codes sentinelles d'erreur (-999.0 ou -127.0)
            if (!isNaN(parsedTemp) && parsedTemp > -100.0 && parsedTemp <= 125.0) {
                valeurTemp = parseFloat(parsedTemp.toFixed(1));
                etatClim = valeurTemp < 18.0 ? "COOLING_DETECTED" : "OFF";
            }
        }

        // --------------------------------------------------------------------
        // D. ASSEMBLAGE DU MODÈLE DE DONNÉES STANDARDISÉ
        // --------------------------------------------------------------------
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
                    value: valeurCourant,
                    unit: "A",
                    state: etatVentilo,
                    confidence: valeurCourant !== null ? 0.85 : 0.0
                },
                {
                    equipmentId: "lampe-1",
                    type: "light",
                    value: valeurLampe,
                    unit: "ADC", // L'unité exacte d'une photorésistance est l'ADC (0..4095)
                    state: etatLampe,
                    confidence: valeurLampe !== null ? 0.90 : 0.0
                },
                {
                    equipmentId: "climatiseur-1",
                    type: "temperature",
                    value: valeurTemp,
                    unit: "°C",
                    state: etatClim,
                    confidence: valeurTemp !== null ? 0.80 : 0.0
                }
            ],
            equipments: [
                { id: "ventilateur-1", type: "current", state: etatVentilo, value: valeurCourant, unit: "A" },
                { id: "lampe-1", type: "light", state: etatLampe, value: valeurLampe, unit: "ADC" },
                { id: "climatiseur-1", type: "temperature", state: etatClim, value: valeurTemp, unit: "°C" }
            ]
        };

        derniereHeureReception = maintenant;
        res.status(201).send("OK");

    } catch (error) {
        console.error("[POST /api/measurements] Erreur inattendue :", error.message);
        res.status(400).send("Format de trame invalide");
    }
});

/**
 * ----------------------------------------------------------------------------
 * 2. ENDPOINT DE CONSULTATION TEMPS RÉEL : GET /api/latest
 * ----------------------------------------------------------------------------
 */
app.get('/api/latest', (req, res) => {
    if (!derniereMesure) {
        return res.json({
            message: "En attente de donnees de l'ESP32...",
            stale: true,
            connection: "waiting",
            measurements: [],
            equipments: []
        });
    }

    const tempsEcoule = Date.now() - derniereHeureReception;
    const estObsolete = tempsEcoule > DELAI_EXPIRATION_MS;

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
// DÉMARRAGE DU SERVEUR
// ============================================================================
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log("==================================================");
    console.log(`  Serveur SmartOffice operationnel sur le port ${PORT}`);
    console.log(`  Tableau de bord : http://localhost:${PORT}/dashboard.html`);
    console.log("==================================================");
});
