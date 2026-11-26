const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.text()); 
app.use(express.static(path.join(__dirname, '../web')));

let derniereMesure = null; 
let derniereHeureReception = 0;

app.post('/api/measurements', (req, res) => {
    try {
        const parts = req.body.split(',');
        
        // On attend 2 valeurs : temp,ldr
        if (parts.length !== 2) {
            console.log("Erreur: Reçu", parts.length, "valeurs au lieu de 2");
            return res.status(400).send("Format invalide. Attendu: temp,ldr");
        }

        const tempBrute = parseFloat(parts[0]);
        const adcLdr = parseInt(parts[1]);

        let etatClim = "OFF";
        let valeurTemp = tempBrute;

        if (isNaN(valeurTemp) || valeurTemp <= -100) {
            etatClim = "INCONNU";
            valeurTemp = null;
        } else if (valeurTemp >= 18.0 && valeurTemp <= 25.0) {
            etatClim = "ON";
        }

        const etatLampe = (adcLdr > 1500) ? "ON" : "OFF";

        derniereMesure = {
            deviceId: "esp32-salle-1",
            roomId: "salle-1",
            ts: Date.now(),
            connection: "online",
            measurements: [
                { equipmentId: "climatiseur-1", type: "temperature", value: valeurTemp, unit: "°C", state: etatClim },
                { equipmentId: "lampe-1", type: "light", value: adcLdr, unit: "ADC", state: etatLampe }
            ]
        };
        
        derniereHeureReception = Date.now(); 
        res.status(201).send("OK");
    } catch (error) {
        res.status(400).send("Format invalide");
    }
});

app.get('/api/latest', (req, res) => {
    if (!derniereMesure) {
        return res.json({ error: "Aucune mesure", stale: true });
    }

    const tempsEcoule = Date.now() - derniereHeureReception;
    const estObsolete = tempsEcoule > 30000; 

    res.json({ ...derniereMesure, stale: estObsolete });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Serveur démarré sur le port ${PORT}`);
});