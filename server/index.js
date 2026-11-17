const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.text()); 
app.use(express.static(path.join(__dirname, '../web')));

let derniereMesure = null; 
let derniereHeureReception = 0; // NOUVEAU : On mémorise quand on a reçu la donnée

app.post('/api/measurements', (req, res) => {
    try {
        const parts = req.body.split(',');
        const courant = parseFloat(parts[0]);
        const lumiere = parseInt(parts[1]);
        const temperature = parseFloat(parts[2]);

        derniereMesure = {
            deviceId: "esp32-salle-1",
            roomId: "salle-1",
            ts: Date.now(),
            connection: "online",
            measurements: [
                { equipmentId: "ventilateur-1", type: "current", value: courant, unit: "A", state: courant > 0.5 ? "ON" : "OFF" },
                { equipmentId: "lampe-1", type: "light", value: lumiere, unit: "lux", state: lumiere < 600 ? "ON" : "OFF" },
                { equipmentId: "climatiseur-1", type: "temperature", value: temperature, unit: "°C", state: temperature < 18.0 ? "COOLING_DETECTED" : "OFF" }
            ]
        };
        
        derniereHeureReception = Date.now(); // NOUVEAU : On note l'heure exacte
        res.status(201).send("OK");
    } catch (error) {
        res.status(400).send("Format invalide");
    }
});

app.get('/api/latest', (req, res) => {
    // Si on n'a jamais reçu de données
    if (!derniereMesure) {
        return res.json({ error: "Aucune mesure", stale: true });
    }

    // NOUVEAU : On vérifie si la dernière donnée date de plus de 60 secondes (60000 ms)
    const tempsEcoule = Date.now() - derniereHeureReception;
    const estObsolete = tempsEcoule > 60000; 

    res.json({
        ...derniereMesure,
        stale: estObsolete // On ajoute un drapeau "stale" (périmé)
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Serveur démarré sur le port ${PORT}`);
});