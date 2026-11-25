/**
 * ============================================================================
 * PROJET SMARTOFFICE - SERVEUR BACKEND & API REST (NODE.JS / EXPRESS)
 * ============================================================================
 * 
 * DESCRIPTION :
 * Point central de l'architecture logicielle SmartOffice (Version Démo 5 capteurs).
 * Ce serveur Express assure :
 * 1. La réception des télémesures CSV émises par l'ESP32 : "temp,ldr1,ldr2,ldr3,ldr4".
 * 2. Le parsing tolérant aux erreurs : chaque champ "ERR" ou sentinelle (-127/-999)
 *    est converti en value: null et state: "INCONNU" pour le capteur concerné.
 * 3. Le lissage numérique par moyenne mobile glissante (5 échantillons) pour les 4 LDR.
 * 4. La qualification métier des états :
 *    - Température (DS18B20) : "ON" si entre 18.0°C et 25.0°C, sinon "OFF" (ou "INCONNU").
 *    - Lumière (4x LDR directe) : "ON" si valeur ADC > 1500, sinon "OFF" (ou "INCONNU").
 * 5. La distribution JSON sur GET /api/latest avec gestion de l'obsolescence (stale 30s).
 * 6. L'hébergement statique de l'interface web (../web).
 * ============================================================================
 */

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

// ============================================================================
// CONFIGURATION DES MIDDLEWARES
// ============================================================================
app.use(cors());
app.use(express.text());
app.use(express.static(path.join(__dirname, '../web')));

// ============================================================================
// ÉTAT EN MÉMOIRE VIVE (RAM) & MOYENNES MOBILES
// ============================================================================
let derniereMesure = null;
let derniereHeureReception = 0;
const DELAI_EXPIRATION_MS = 30000;

const TAILLE_MOYENNE = 5;
const histLampes = [[], [], [], []]; // 4 tampons glissants pour ldr1..ldr4

/**
 * Calcule la moyenne arithmétique d'un tableau de nombres.
 * @param {number[]} tableau
 * @returns {number}
 */
function calculerMoyenne(tableau) {
    if (tableau.length === 0) return 0;
    const somme = tableau.reduce((acc, val) => acc + val, 0);
    return somme / tableau.length;
}

// ============================================================================
// ROUTES DE L'API REST
// ============================================================================

/**
 * 1. POST /api/measurements
 * Format CSV attendu (5 valeurs) : "temp,ldr1,ldr2,ldr3,ldr4"
 * Exemple : "22.5,3800,4100,3900,4200" ou "ERR,3800,4100,3900,4200"
 */
app.post('/api/measurements', (req, res) => {
    try {
        if (!req.body || typeof req.body !== 'string') {
            return res.status(400).send("Corps de requete vide ou non textuel");
        }

        const elements = req.body.trim().split(',');
        if (elements.length < 5) {
            return res.status(400).send("Format invalide : 5 valeurs attendues (temp,ldr1,ldr2,ldr3,ldr4)");
        }

        // --- A. TRAITEMENT DE LA TEMPÉRATURE (DS18B20) ---
        const rawTemp = elements[0].trim();
        let valeurTemp = null;
        let etatClim = "INCONNU";

        if (rawTemp !== "ERR") {
            const parsedTemp = parseFloat(rawTemp);
            if (!isNaN(parsedTemp) && parsedTemp > -100.0 && parsedTemp <= 125.0) {
                valeurTemp = parseFloat(parsedTemp.toFixed(1));
                etatClim = (valeurTemp >= 18.0 && valeurTemp <= 25.0) ? "ON" : "OFF";
            }
        }

        // --- B. TRAITEMENT DES 4 LDR (LOGIQUE DIRECTE : ADC > 1500 => ON) ---
        const mesuresLampes = [];
        for (let i = 0; i < 4; i++) {
            const rawLdr = elements[i + 1].trim();
            let valeurLdr = null;
            let etatLdr = "INCONNU";

            if (rawLdr !== "ERR") {
                const parsedLdr = parseInt(rawLdr, 10);
                if (!isNaN(parsedLdr) && parsedLdr >= 0 && parsedLdr <= 4095) {
                    histLampes[i].push(parsedLdr);
                    if (histLampes[i].length > TAILLE_MOYENNE) histLampes[i].shift();

                    const moyLdr = calculerMoyenne(histLampes[i]);
                    valeurLdr = Math.round(moyLdr);
                    etatLdr = valeurLdr > 1500 ? "ON" : "OFF";
                }
            }

            mesuresLampes.push({
                equipmentId: `lampe-${i + 1}`,
                type: "light",
                value: valeurLdr,
                unit: "ADC",
                state: etatLdr,
                confidence: valeurLdr !== null ? 0.90 : 0.0
            });
        }

        // --- C. ASSEMBLAGE DE LA TRAME JSON ---
        const maintenant = Date.now();
        const measurements = [
            {
                equipmentId: "climatiseur-1",
                type: "temperature",
                value: valeurTemp,
                unit: "°C",
                state: etatClim,
                confidence: valeurTemp !== null ? 0.85 : 0.0
            },
            ...mesuresLampes
        ];

        derniereMesure = {
            deviceId: "esp32-salle-1",
            roomId: "salle-1",
            ts: maintenant,
            connection: "online",
            measurements
        };

        derniereHeureReception = maintenant;
        res.status(201).send("OK");

    } catch (error) {
        console.error("[POST /api/measurements] Erreur :", error.message);
        res.status(400).send("Format de trame invalide");
    }
});

/**
 * 2. GET /api/latest
 * Renvoie le dernier état mesuré avec le drapeau d'obsolescence (stale > 30 s).
 */
app.get('/api/latest', (req, res) => {
    if (!derniereMesure) {
        return res.json({
            message: "En attente de donnees de l'ESP32...",
            stale: true,
            connection: "waiting",
            measurements: []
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
 * 3. GET /api/health
 * Sonde de supervision pour UptimeRobot / Render.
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
