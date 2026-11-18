const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.text()); 
app.use(express.static(path.join(__dirname, '../web')));

let derniereMesure = null; 
let derniereHeureReception = 0;

// On crée des tableaux pour le filtrage côté serveur (Moving Average)
const TAILLE_MOYENNE = 5; // On peut se le permettre, on a de la RAM !
let histVentilo = [];
let histLampe = [];

function calculerMoyenne(tableau) {
    if (tableau.length === 0) return 0;
    const somme = tableau.reduce((a, b) => a + b, 0);
    return somme / tableau.length;
}

app.post('/api/measurements', (req, res) => {
    try {
        // On reçoit : "1024,450,22.5" ou "1024,450,-999.0"
        const parts = req.body.split(',');
        const adcVentilo = parseInt(parts[0]);
        const adcLampe = parseInt(parts[1]);
        const tempBrute = parseFloat(parts[2]);

        // --- A. FILTRAGE (Moyenne mobile côté serveur) ---
        histVentilo.push(adcVentilo);
        if (histVentilo.length > TAILLE_MOYENNE) histVentilo.shift();
        
        histLampe.push(adcLampe);
        if (histLampe.length > TAILLE_MOYENNE) histLampe.shift();

        const moyVentilo = calculerMoyenne(histVentilo);
        const moyLampe = calculerMoyenne(histLampe);

        // --- B. CONVERSIONS ---
        const courantAmperes = (moyVentilo / 4095.0) * 2.0;

        // --- C. DÉTERMINATION DES ÉTATS ---
        const etatVentilo = courantAmperes > 0.5 ? "ON" : "OFF";
        const etatLampe = moyLampe < 600 ? "ON" : "OFF";
        
        let etatClim = "OFF";
        let valeurTemp = tempBrute;

        if (tempBrute <= -100) {
            etatClim = "INCONNU";
            valeurTemp = null;
        } else if (tempBrute < 18.0) {
            etatClim = "COOLING_DETECTED";
        }

        // --- D. CRÉATION DU JSON ---
        derniereMesure = {
            deviceId: "esp32-salle-1",
            roomId: "salle-1",
            ts: Date.now(),
            connection: "online",
            measurements: [
                { equipmentId: "ventilateur-1", type: "current", value: courantAmperes.toFixed(2), unit: "A", state: etatVentilo },
                { equipmentId: "lampe-1", type: "light", value: Math.round(moyLampe), unit: "lux", state: etatLampe },
                { equipmentId: "climatiseur-1", type: "temperature", value: valeurTemp, unit: "°C", state: etatClim }
            ]
        };
        
        derniereHeureReception = Date.now(); 
        res.status(201).send("OK");
    } catch (error) {
        res.status(400).send("Format invalide");
    }
});

app.get('/api/latest', (req, res) => {
    if (!derniereMesure) return res.json({ error: "Aucune mesure", stale: true });

    const tempsEcoule = Date.now() - derniereHeureReception;
    const estObsolete = tempsEcoule > 30000; 

    res.json({ ...derniereMesure, stale: estObsolete });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Serveur démarré sur le port ${PORT}`));