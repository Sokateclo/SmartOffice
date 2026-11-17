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
        const courant = parseFloat(parts[0]);
        const lumiere = parseInt(parts[1]);
        const temperatureBrute = parts[2];

        // Gestion de l'état du climatiseur
        let etatClim = "OFF";
        let valeurTemp = parseFloat(temperatureBrute);

        if (temperatureBrute === "ERR" || isNaN(valeurTemp) || valeurTemp <= -100) {
            etatClim = "INCONNU"; // Capteur défaillant
            valeurTemp = null;
        } else if (valeurTemp < 18.0) {
            etatClim = "COOLING_DETECTED";
        }

        derniereMesure = {
            deviceId: "esp32-salle-1",
            roomId: "salle-1",
            ts: Date.now(),
            connection: "online",
            measurements: [
                { equipmentId: "ventilateur-1", type: "current", value: courant, unit: "A", state: courant > 0.5 ? "ON" : "OFF" },
                { equipmentId: "lampe-1", type: "light", value: lumiere, unit: "lux", state: lumiere < 600 ? "ON" : "OFF" },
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
    if (!derniereMesure) {
        return res.json({ error: "Aucune mesure", stale: true });
    }

    // Délai de 30 secondes avant de considérer que c'est périmé
    const tempsEcoule = Date.now() - derniereHeureReception;
    const estObsolete = tempsEcoule > 30000; 

    res.json({
        ...derniereMesure,
        stale: estObsolete
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Serveur démarré sur le port ${PORT}`);
});