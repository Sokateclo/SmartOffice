const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
// On indique à Express qu'il va recevoir du texte brut, pas du JSON
app.use(express.text()); 

app.use(express.static(path.join(__dirname, '../web')));

let derniereMesure = {}; 

// 1. Route pour recevoir les données de l'ESP32 (Texte Brut)
app.post('/api/measurements', (req, res) => {
    console.log("📥 Texte reçu de l'ESP32 :", req.body);

    try {
        // On coupe le texte reçu (ex: "1.24,450,22.5") à chaque virgule
        const parts = req.body.split(',');
        
        const courant = parseFloat(parts[0]);
        const lumiere = parseInt(parts[1]);
        const temperature = parseFloat(parts[2]);

        // Le serveur reconstruit le JSON propre pour le site web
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

        res.status(201).send("OK");
    } catch (error) {
        console.error("Erreur de format de données", error);
        res.status(400).send("Format invalide");
    }
});

app.get('/api/latest', (req, res) => {
    res.json(derniereMesure);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Serveur démarré sur le port ${PORT}`);
});