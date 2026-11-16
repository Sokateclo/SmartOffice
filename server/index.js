const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Seuil d'expiration des données (30 secondes selon docs/data-schema.md)
const STALE_TIMEOUT_MS = 30 * 1000;

// Mémorisation en RAM de la dernière trame reçue
let latestData = null;

// Middlewares
app.use(cors());
app.use(express.json());

// Service des fichiers statiques du tableau de bord web
app.use(express.static(path.join(__dirname, '../web')));

/**
 * POST /api/measurements
 * Ingestion de la trame de télémesures envoyée par l'ESP32
 */
app.post('/api/measurements', (req, res) => {
  const payload = req.body;

  if (!payload || !payload.deviceId || !Array.isArray(payload.measurements)) {
    return res.status(400).json({
      error: 'Format de trame invalide : deviceId et measurements[] requis'
    });
  }

  const now = Date.now();

  // Mémorisation en mémoire RAM avec horodatage de réception serveur
  latestData = {
    ...payload,
    receivedAt: now
  };

  console.log(`[${new Date(now).toISOString()}] Trame reçue de ${payload.deviceId} (${payload.roomId || 'salle-1'}) - ${payload.measurements.length} mesures`);

  return res.status(201).json({
    status: 'ok',
    receivedAt: now
  });
});

/**
 * GET /api/latest
 * Renvoie le dernier état pour le frontend (format conforme à data-schema.md)
 */
app.get('/api/latest', (req, res) => {
  if (!latestData) {
    return res.json({
      message: 'En attente de données...',
      connection: 'waiting',
      stale: true,
      measurements: [],
      equipments: []
    });
  }

  const now = Date.now();
  const isStale = (now - latestData.receivedAt) > STALE_TIMEOUT_MS;

  const response = {
    roomId: latestData.roomId || 'salle-1',
    ts: latestData.ts || latestData.receivedAt,
    receivedAt: latestData.receivedAt,
    stale: isStale,
    device: {
      id: latestData.deviceId,
      connection: isStale ? 'offline' : (latestData.connection || 'online')
    },
    equipments: latestData.measurements.map(m => ({
      id: m.equipmentId,
      type: m.type,
      state: m.state,
      value: m.value,
      unit: m.unit,
      confidence: m.confidence !== undefined ? m.confidence : 0.8
    })),
    measurements: latestData.measurements
  };

  return res.json(response);
});

// Route d'information / état de santé
app.get('/api/health', (req, res) => {
  res.json({
    status: 'up',
    uptime: process.uptime(),
    hasData: latestData !== null
  });
});

// Redirection vers index.html pour les autres requêtes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../web/index.html'));
});

// Démarrage du serveur
app.listen(PORT, () => {
  console.log(`Serveur SmartOffice démarré sur http://localhost:${PORT}`);
  console.log(`Tableau de bord servi depuis ../web`);
});
