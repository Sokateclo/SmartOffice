# Serveur SmartOffice (à implémenter dimanche 15)

Cible : Node.js + Express + stockage en mémoire pour la V1
(passage à SQLite si le temps le permet).

Endpoints prévus :
- `POST /api/measurements` — reçoit la trame ESP32
- `GET  /api/latest`       — renvoie la dernière trame (format `data-schema.md`)
- `GET  /api/history`      — historique (V1 : dernières N trames)

Sécurité minimale : jeton partagé dans l'en-tête `X-Device-Token`.