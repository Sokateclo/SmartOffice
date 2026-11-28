# Serveur SmartOffice

Le service Node.js / Express reçoit les mesures brutes de l'ESP32, applique les seuils, calcule les trois états métier et formate les valeurs pour le tableau de bord.

## Démarrage

Depuis ce dossier :

```sh
npm install
npm start
```

Le port par défaut est `3000` (`PORT` peut le remplacer).

## API

### `POST /api/measurements`

Reçoit six valeurs `text/plain` au format `tempC,ldr35ADC,ldr32ADC,ldr33ADC,ldr36ADC,batteryADC`. Exemple :

```text
26.25,180,450,620,390,2391
```

Le serveur calcule les états température, lumière et batterie, puis répond HTTP 201 avec les états à appliquer aux LEDs : `CLIM=ON;LIGHT=ON;BATTERY=OK`.

### `GET /api/latest`

Retourne les trois mesures déjà formatées pour les cartes du site. Les quatre LDR sont résumées par la règle majoritaire (au moins trois ADC > 250). Les valeurs deviennent périmées après 30 secondes sans nouvelle trame.

### Journaux

- `POST /api/logs` accepte un événement ou un lot JSON provenant de l'ESP32 ou du navigateur.
- `GET /api/logs?limit=500` renvoie les événements disponibles.
- Le tableau de bord propose un bouton de téléchargement JSON.
- Le serveur garde les 500 derniers événements en mémoire; ils ne survivent pas au redémarrage.
- L'ESP32 conserve une file RAM de 12 événements à transférer quand le Wi-Fi est connecté. Les mesures brutes et les erreurs s'affichent aussi dans le moniteur série à 115200 bauds.

### `GET /api/health`

Renvoie l'état du service, l'âge de la dernière mesure et le nombre de journaux en mémoire.

Le serveur sert également les fichiers statiques de `web/`.
