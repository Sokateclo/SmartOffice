# Serveur SmartOffice

Le service Node.js / Express reçoit les mesures de l'ESP32, recalcule les états pour le tableau de bord et expose trois cartes : climatiseur, éclairage global et batterie. Les LEDs sont pilotées localement par l'ESP32.

## Démarrage

Depuis ce dossier :

```sh
npm install
npm start
```

Le port par défaut est `3000` (`PORT` peut le remplacer).

## API

### `POST /api/measurements`

Reçoit six valeurs `text/plain` au format `tempC,ldr35ADC,ldr32ADC,ldr33ADC,ldr36ADC,batteryVoltageV`. Exemple :

```text
26.25,180,450,620,390,3.780
```

Les quatre lectures LDR sont des valeurs ADC; le dernier champ est la tension batterie calculée par l'ESP32. Le serveur recalcule les états et répond HTTP 201 avec `CLIM=...;LIGHT=...;BATTERY=...` pour diagnostic. `CLIM=ON` si T ≤ 29,0 °C; l'éclairage vaut `ON` si au moins trois LDR dépassent 250 ADC. L'ESP32 n'attend pas cette réponse pour piloter les LEDs.

Pour la batterie, le serveur reçoit la tension en volts et calcule un pourcentage linéaire entre 3,3 V = 0 % et 4,2 V = 100 %. Il expose `FAIBLE` sous 3,4 V, `FULL` au-dessus de 4,1 V et `OK` entre les seuils. Hors de 2,5 à 4,25 V, l'état est `INCONNU`. La mesure reste indicative tant que le pont et l'ADC ne sont pas calibrés.

### `GET /api/latest`

Retourne les trois mesures formatées pour les cartes du site. Les quatre LDR sont résumées par la règle majoritaire. Les valeurs deviennent périmées après 30 secondes sans nouvelle trame.

### Journaux et santé

- `POST /api/logs` accepte un événement ou un lot JSON provenant de l'ESP32 ou du navigateur.
- `GET /api/logs?limit=500` renvoie les événements disponibles; le tableau de bord propose un téléchargement JSON.
- Les 500 derniers événements et la dernière mesure sont gardés en mémoire et disparaissent au redémarrage du service.
- `GET /api/health` renvoie l'état du service, l'âge de la dernière mesure et le nombre de journaux en mémoire.

Le serveur sert également les fichiers statiques du dossier `web/`.
