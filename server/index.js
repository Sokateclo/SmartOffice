/* SmartOffice : ingestion des mesures multi-capteurs et API du tableau de bord. */

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.text());
app.use(express.static(path.join(__dirname, '../web')));

let derniereMesure = null;
let derniereHeureReception = 0;
const DELAI_EXPIRATION_MS = 30000;
const PINS_LDR = [35, 32, 33, 36]; // ordre identique a la trame emise par le firmware
const SEUIL_LDR = 250;

app.post('/api/measurements', (req, res) => {
    if (!req.body || typeof req.body !== 'string') {
        return res.status(400).send('Corps de requete vide ou non textuel');
    }

    const champs = req.body.trim().split(',').map((champ) => champ.trim());
    if (champs.length !== 6) {
        return res.status(400).send('Format attendu : temp,ldr35,ldr32,ldr33,ldr36,batterie');
    }

    const maintenant = Date.now();
    const temperature = champs[0] === 'ERR' || champs[0] === '' ? null : Number(champs[0]);
    const temperatureValide = Number.isFinite(temperature) && temperature > -100 && temperature <= 125;
    const valeurTemp = temperatureValide ? Number(temperature.toFixed(1)) : null;
    const etatClim = valeurTemp === null ? 'INCONNU' : (valeurTemp <= 29.0 ? 'ON' : 'OFF');

    const lecturesLdr = champs.slice(1, 5).map((champ) => {
        if (champ === 'ERR' || champ === '') return null;
        const valeur = Number(champ);
        return Number.isInteger(valeur) && valeur >= 0 && valeur <= 4095 ? valeur : null;
    });
    const ldrsAuDessusDuSeuil = lecturesLdr.filter((valeur) => valeur !== null && valeur > SEUIL_LDR).length;
    const ldrsInvalides = lecturesLdr.filter((valeur) => valeur === null).length;
    let etatLumineux = 'INCONNU';
    if (ldrsAuDessusDuSeuil >= 3) etatLumineux = 'ON';
    else if (ldrsAuDessusDuSeuil + ldrsInvalides < 3) etatLumineux = 'OFF';

    const champBatterie = champs[5];
    const tensionLue = champBatterie === 'ERR' || champBatterie === '' ? NaN : Number(champBatterie);
    const batterieValide = Number.isFinite(tensionLue) && tensionLue >= 0 && tensionLue <= 20;
    const valeurBatterie = batterieValide ? Number(tensionLue.toFixed(2)) : null;
    let etatBatterie = 'INCONNU';
    if (valeurBatterie !== null) {
        if (valeurBatterie > 4.10) etatBatterie = 'FULL';
        else if (valeurBatterie < 3.40) etatBatterie = 'FAIBLE';
        else etatBatterie = 'OK';
    }

    const mesuresLdr = lecturesLdr.map((valeur, index) => ({
        equipmentId: `lampe-${index + 1}`,
        type: 'light',
        pin: PINS_LDR[index],
        value: valeur,
        unit: 'ADC',
        state: valeur === null ? 'INCONNU' : (valeur > SEUIL_LDR ? 'ON' : 'OFF'),
        confidence: valeur === null ? 0 : 0.90
    }));

    derniereMesure = {
        deviceId: 'esp32-salle-1',
        roomId: 'salle-1',
        ts: maintenant,
        connection: 'online',
        lightingSummary: {
            state: etatLumineux,
            activeSensors: ldrsAuDessusDuSeuil,
            requiredSensors: 3,
            sensorCount: 4,
            threshold: SEUIL_LDR
        },
        measurements: [
            {
                equipmentId: 'climatiseur-1',
                type: 'temperature',
                value: valeurTemp,
                unit: '\u00B0C',
                state: etatClim,
                confidence: valeurTemp === null ? 0 : 0.85
            },
            ...mesuresLdr,
            {
                equipmentId: 'batterie-1',
                type: 'battery',
                value: valeurBatterie,
                unit: 'V',
                state: etatBatterie,
                confidence: valeurBatterie === null ? 0 : 0.20
            }
        ]
    };

    derniereHeureReception = maintenant;
    return res.status(201).send('OK');
});

app.get('/api/latest', (req, res) => {
    if (!derniereMesure) {
        return res.json({
            message: 'En attente de donnees de l ESP32...',
            stale: true,
            connection: 'waiting',
            lightingSummary: { state: 'INCONNU', activeSensors: 0, requiredSensors: 3, sensorCount: 4 },
            measurements: []
        });
    }

    const obsolete = Date.now() - derniereHeureReception > DELAI_EXPIRATION_MS;
    return res.json({
        ...derniereMesure,
        stale: obsolete,
        connection: obsolete ? 'offline' : 'online'
    });
});

app.get('/api/health', (req, res) => {
    res.json({
        status: 'up',
        uptime: process.uptime(),
        timestamp: Date.now(),
        hasData: derniereMesure !== null,
        lastDataAgeMs: derniereMesure ? Date.now() - derniereHeureReception : null
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Serveur SmartOffice operationnel sur le port ${PORT}`));
