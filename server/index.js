/* SmartOffice: calcul des etats, formatage, API et collecte des journaux. */

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json({ limit: '16kb' }));
app.use(express.text({ type: ['text/plain', 'text/*'] }));
app.use(express.static(path.join(__dirname, '../web')));

const DELAI_EXPIRATION_MS = 30000;
const NB_MAX_LOGS = 500;
const PINS_LDR = [35, 32, 33, 36];
const SEUIL_TEMP = 29.0;
const SEUIL_LDR = 250;
const SEUIL_BATTERIE_FAIBLE_V = 3.40;
const SEUIL_BATTERIE_PLEINE_V = 4.10;
const R1_KOHM = 10.0;
const R2_KOHM = 4.7;
const ADC_MAX = 4095;
const ADC_REF_V = 3.3;
const DERNIER_CANAL_LDR = 4;

let derniereMesure = null;
let derniereHeureReception = 0;
const journaux = [];

function ajouterLog(source, level, event, details = {}) {
    const entree = {
        ts: new Date().toISOString(),
        source,
        level,
        event: String(event).slice(0, 80),
        details
    };
    journaux.push(entree);
    if (journaux.length > NB_MAX_LOGS) journaux.shift();
    console.log(`[${entree.source}][${entree.level}] ${entree.event}`, entree.details);
}

function lireEntierADC(champ) {
    if (champ === 'ERR' || champ === '') return null;
    const valeur = Number(champ);
    return Number.isInteger(valeur) && valeur >= 0 && valeur <= ADC_MAX ? valeur : null;
}

function formaterTemperature(champ) {
    if (champ === 'ERR' || champ === '') return null;
    const valeur = Number(champ);
    return Number.isFinite(valeur) && valeur > -100 && valeur <= 125
        ? Number(valeur.toFixed(1))
        : null;
}

function formaterMesure(equipmentId, type, value, unit, state, displayValue, displayState) {
    return { equipmentId, type, value, unit, state, displayValue, displayState };
}

function mesuresIndisponibles(libelle = 'MESURE INCONNUE') {
    return [
        formaterMesure('climatiseur-1', 'temperature', null, '\u00B0C', 'INCONNU', '--', libelle),
        formaterMesure('eclairage-1', 'light', null, 'ADC', 'INCONNU', '--', libelle),
        formaterMesure('batterie-1', 'battery', null, 'V', 'INCONNU', '--', libelle)
    ];
}

app.post('/api/measurements', (req, res) => {
    if (typeof req.body !== 'string' || req.body.trim() === '') {
        ajouterLog('server', 'warn', 'measurement_rejected', { reason: 'empty_body' });
        return res.status(400).send('Body must contain six raw comma-separated readings');
    }

    const champs = req.body.trim().split(',').map((champ) => champ.trim());
    if (champs.length !== 6) {
        ajouterLog('server', 'warn', 'measurement_rejected', {
            reason: 'wrong_field_count', fieldCount: champs.length, raw: req.body.slice(0, 160)
        });
        return res.status(400).send('Expected: tempC,ldr35,ldr32,ldr33,ldr36,batteryADC');
    }

    const temperature = formaterTemperature(champs[0]);
    const ldrs = champs.slice(1, DERNIER_CANAL_LDR + 1).map(lireEntierADC);
    const batteryADC = lireEntierADC(champs[5]);
    const nbLdrsClaire = ldrs.filter((valeur) => valeur !== null && valeur > SEUIL_LDR).length;
    const nbLdrsIndisponibles = ldrs.filter((valeur) => valeur === null).length;

    let etatClim = 'INCONNU';
    if (temperature !== null) etatClim = temperature <= SEUIL_TEMP ? 'ON' : 'OFF';

    let etatLumineux = 'INCONNU';
    if (nbLdrsClaire >= 3) etatLumineux = 'ON';
    else if (nbLdrsClaire + nbLdrsIndisponibles < 3) etatLumineux = 'OFF';

    let tensionBatterie = null;
    let etatBatterie = 'INCONNU';
    if (batteryADC !== null) {
        const rapportPont = R2_KOHM / (R1_KOHM + R2_KOHM);
        tensionBatterie = (batteryADC / ADC_MAX) * ADC_REF_V / rapportPont;
        tensionBatterie = Number(tensionBatterie.toFixed(2));
        if (tensionBatterie < SEUIL_BATTERIE_FAIBLE_V) etatBatterie = 'FAIBLE';
        else if (tensionBatterie > SEUIL_BATTERIE_PLEINE_V) etatBatterie = 'FULL';
        else etatBatterie = 'OK';
    }

    const valeurLumiere = nbLdrsIndisponibles === 0 ? nbLdrsClaire : null;
    const affichageLumiere = `${nbLdrsClaire}/4 au-dessus de ${SEUIL_LDR} ADC`;
    const libelleLumiere = etatLumineux === 'INCONNU' ? 'MESURE INCOMPLETE' : `ECLAIRAGE ${etatLumineux}`;
    const libelleBatterie = etatBatterie === 'FAIBLE' ? 'BATTERIE FAIBLE'
        : etatBatterie === 'FULL' ? 'BATTERIE CHARGEE'
            : etatBatterie === 'OK' ? 'BATTERIE NORMALE' : 'BATTERIE INCONNUE';

    const ts = Date.now();
    const receivedLabel = new Intl.DateTimeFormat('fr-FR', {
        hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Porto-Novo'
    }).format(new Date(ts));
    derniereMesure = {
        deviceId: 'esp32-salle-1',
        roomId: 'salle-1',
        ts,
        receivedLabel,
        connection: 'online',
        stale: false,
        lightingSummary: { state: etatLumineux, activeSensors: nbLdrsClaire, sensorCount: 4 },
        measurements: [
            formaterMesure(
                'climatiseur-1', 'temperature', temperature, '\u00B0C', etatClim,
                temperature === null ? 'Capteur indisponible' : `${temperature.toFixed(1)} \u00B0C`,
                etatClim === 'INCONNU' ? 'CLIMATISATION INCONNUE' : `CLIMATISATION ${etatClim}`
            ),
            formaterMesure(
                'eclairage-1', 'light', valeurLumiere, 'ADC', etatLumineux,
                affichageLumiere, libelleLumiere
            ),
            formaterMesure(
                'batterie-1', 'battery', tensionBatterie, 'V', etatBatterie,
                tensionBatterie === null ? 'Capteur indisponible' : `${tensionBatterie.toFixed(2)} V`,
                libelleBatterie
            )
        ],
        alerts: [
            ...(etatClim === 'INCONNU' ? ['Sonde DS18B20 indisponible'] : []),
            ...(etatLumineux === 'INCONNU' ? ['Lecture LDR incomplete'] : []),
            ...(etatBatterie === 'INCONNU' ? ['Lecture batterie indisponible'] : []),
            ...(etatBatterie === 'FAIBLE' ? ['Batterie faible (tension estimee)'] : [])
        ]
    };
    derniereHeureReception = ts;

    const raw = {
        tempC: champs[0],
        ldr: Object.fromEntries(PINS_LDR.map((pin, index) => [`gpio${pin}`, ldrs[index]])),
        batteryADC
    };
    ajouterLog('esp32', 'info', 'measurement_received', {
        raw,
        states: { climate: etatClim, lighting: etatLumineux, battery: etatBatterie }
    });

    const etatsRetour = `CLIM=${etatClim};LIGHT=${etatLumineux};BATTERY=${etatBatterie}`;
    return res.status(201).type('text/plain').send(etatsRetour);
});

app.post('/api/logs', (req, res) => {
    const batch = Array.isArray(req.body) ? req.body : [req.body];
    if (batch.length === 0 || batch.length > 20) {
        return res.status(400).json({ error: 'Log batch must contain 1 to 20 entries' });
    }

    for (const entree of batch) {
        if (!entree || typeof entree !== 'object' || Array.isArray(entree)) continue;
        const source = ['esp32', 'web'].includes(entree.source) ? entree.source : 'web';
        const level = ['debug', 'info', 'warn', 'error'].includes(entree.level) ? entree.level : 'info';
        const details = entree.details && typeof entree.details === 'object'
            ? entree.details
            : { message: String(entree.details || '').slice(0, 500) };
        ajouterLog(source, level, entree.event || 'client_event', details);
    }
    return res.status(201).json({ stored: batch.length });
});

app.get('/api/logs', (req, res) => {
    const requested = Number.parseInt(req.query.limit, 10);
    const limit = Number.isInteger(requested) ? Math.min(Math.max(requested, 1), NB_MAX_LOGS) : 100;
    res.set('Cache-Control', 'no-store');
    return res.json({ count: Math.min(journaux.length, limit), capacity: NB_MAX_LOGS, logs: journaux.slice(-limit) });
});

app.get('/api/latest', (req, res) => {
    if (!derniereMesure) {
        return res.json({
            message: 'Waiting for ESP32 readings', stale: true, connection: 'waiting',
            connectionLabel: 'En attente de l ESP32', receivedLabel: '--',
            lightingSummary: { state: 'INCONNU', activeSensors: 0, sensorCount: 4 },
            measurements: mesuresIndisponibles('EN ATTENTE'), alerts: ['Aucune mesure recue']
        });
    }
    const stale = Date.now() - derniereHeureReception > DELAI_EXPIRATION_MS;
    return res.json({
        ...derniereMesure,
        stale,
        connection: stale ? 'offline' : 'online',
        connectionLabel: stale ? 'Mesures ESP32 perimees' : 'En ligne',
        ...(stale ? {
            receivedLabel: derniereMesure.receivedLabel,
            measurements: mesuresIndisponibles('DONNEES PERIMEES'),
            alerts: ['Transmission ESP32 interrompue depuis plus de 30 secondes']
        } : {})
    });
});

app.get('/api/health', (req, res) => res.json({
    status: 'up', uptime: process.uptime(), timestamp: Date.now(),
    hasData: derniereMesure !== null,
    lastDataAgeMs: derniereMesure ? Date.now() - derniereHeureReception : null,
    logCount: journaux.length
}));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    ajouterLog('server', 'info', 'server_started', { port: PORT });
});
