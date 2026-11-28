/*
 * Titre : SmartOffice - Serveur Backend Node.js / Express (MVP)
 * Description : Ingestion CSV "temp,ldr,batterie", lissage LDR, seuils metier et API REST.
 * Auteur : SONOUNAMETO Kafui Ted-Clovis (BFT GROUP)
 */

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

// Configuration des middlewares Express et des fichiers statiques
app.use(cors());
app.use(express.text());
app.use(express.static(path.join(__dirname, '../web')));

// Etat en memoire vive et historique de la moyenne mobile LDR
let derniereMesure = null;
let derniereHeureReception = 0;
const DELAI_EXPIRATION_MS = 30000;
const TAILLE_MOYENNE = 5;
const histLdr = [];

// Calcule la moyenne arithmetique d'un tableau numerique
function calculerMoyenne(tableau) {
    if (tableau.length === 0) return 0;
    const somme = tableau.reduce((acc, val) => acc + val, 0);
    return somme / tableau.length;
}

// Reception de la trame CSV "temp,ldr,batterie" depuis l'ESP32
app.post('/api/measurements', (req, res) => {
    try {
        if (!req.body || typeof req.body !== 'string') {
            return res.status(400).send("Corps de requete vide ou non textuel");
        }

        const elements = req.body.trim().split(',');
        if (elements.length < 2 || elements.length > 3) {
            return res.status(400).send("Format invalide : valeurs attendues (temp,ldr[,batterie])");
        }

        // Traitement de la temperature (ON si <= 29.0 C, OFF sinon, INCONNU si ERR)
        const rawTemp = elements[0].trim();
        let valeurTemp = null;
        let etatClim = "INCONNU";

        if (rawTemp !== "ERR") {
            const parsedTemp = parseFloat(rawTemp);
            if (!isNaN(parsedTemp) && parsedTemp > -100.0 && parsedTemp <= 125.0) {
                valeurTemp = parseFloat(parsedTemp.toFixed(1));
                etatClim = valeurTemp <= 29.0 ? "ON" : "OFF";
            }
        }

        // Traitement de la luminosite avec lissage sur 5 echantillons (ON si ADC > 1000)
        const rawLdr = elements[1].trim();
        let valeurLdr = null;
        let etatLdr = "INCONNU";

        if (rawLdr !== "ERR") {
            const parsedLdr = parseInt(rawLdr, 10);
            if (!isNaN(parsedLdr) && parsedLdr >= 0 && parsedLdr <= 4095) {
                histLdr.push(parsedLdr);
                if (histLdr.length > TAILLE_MOYENNE) histLdr.shift();
                valeurLdr = Math.round(calculerMoyenne(histLdr));
                etatLdr = valeurLdr > 1000 ? "ON" : "OFF";
            }
        }

        // Tension estimee du bloc de piles; ERR ou champ absent => INCONNU.
        // La valeur reste explicitement non calibree pour le tableau de bord.
        const rawBatterie = elements.length === 3 ? elements[2].trim() : "ERR";
        let valeurBatterie = null;
        let etatBatterie = "INCONNU";

        if (rawBatterie !== "ERR" && rawBatterie !== "") {
            const parsedBatterie = Number(rawBatterie);
            if (Number.isFinite(parsedBatterie) && parsedBatterie >= 0 && parsedBatterie <= 20) {
                valeurBatterie = parseFloat(parsedBatterie.toFixed(2));
                etatBatterie = valeurBatterie < 3.4 && valeurBatterie > 2.0 ? "FAIBLE" : "UNVERIFIED";
            }
        }

        // Assemblage du JSON consolide pour le frontend
        const maintenant = Date.now();
        derniereMesure = {
            deviceId: "esp32-salle-1",
            roomId: "salle-1",
            ts: maintenant,
            connection: "online",
            measurements: [
                {
                    equipmentId: "climatiseur-1",
                    type: "temperature",
                    value: valeurTemp,
                    unit: "°C",
                    state: etatClim,
                    confidence: valeurTemp !== null ? 0.85 : 0.0
                },
                {
                    equipmentId: "lampe-1",
                    type: "light",
                    value: valeurLdr,
                    unit: "ADC",
                    state: etatLdr,
                    confidence: valeurLdr !== null ? 0.90 : 0.0
                },
                {
                    equipmentId: "batterie-1",
                    type: "battery",
                    value: valeurBatterie,
                    unit: "V",
                    state: etatBatterie,
                    confidence: valeurBatterie !== null ? 0.20 : 0.0
                }
            ]
        };

        derniereHeureReception = maintenant;
        res.status(201).send("OK");
    } catch (error) {
        console.error("[POST /api/measurements] Erreur :", error.message);
        res.status(400).send("Format de trame invalide");
    }
});

// Renvoie le dernier etat mesure avec detection d'obsolescence (> 30 s)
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

// Sonde de disponibilite pour Render et UptimeRobot
app.get('/api/health', (req, res) => {
    res.json({
        status: "up",
        uptime: process.uptime(),
        timestamp: Date.now(),
        hasData: derniereMesure !== null,
        lastDataAgeMs: derniereMesure ? (Date.now() - derniereHeureReception) : null
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Serveur SmartOffice MVP operationnel sur le port ${PORT}`);
});
