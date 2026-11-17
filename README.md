# SmartOffice — Supervision IoT d'une salle

Prototype ESP32 de supervision à distance de l'état des équipements d'une salle (ventilateur, lampes, climatiseur).
Système **en lecture seule** (aucune commande électrique à distance).

## 🏗️ Architecture
- **Matériel** : ESP32 (simulé sur Wokwi)
- **Communication** : Wi-Fi -> Requêtes HTTP (texte brut) -> Serveur Node.js
- **Hébergement** : Render (Cloud)
- **Frontend** : HTML / CSS / JS (Dashboard responsive avec gestion du "stale" / hors-ligne)

## 📂 Structure
- `docs/` : Cahier des charges, architecture, décisions techniques, journal de bord.
- `simulation/wokwi/` : Code Arduino C++ et schéma du circuit virtuel.
- `server/` : API Express pour recevoir et distribuer les données.
- `web/` : Interface utilisateur du tableau de bord.