# Serveur SmartOffice MVP

Le service Node.js / Express reçoit la température, les quatre lectures LDR et l'estimation de tension batterie envoyées par l'ESP32, calcule les états individuels et la majorité lumineuse, puis sert le tableau de bord web.

## Prérequis et démarrage

Installer une version récente de Node.js, puis depuis ce dossier exécuter :

```sh
npm install
npm start
```

Le port par défaut est `3000`; la variable d'environnement `PORT` peut le remplacer.

## API

### `POST /api/measurements`

Le corps de la requête est du texte brut au format CSV `temp,ldr35,ldr32,ldr33,ldr36,batterie`, par exemple :

```text
28.4,1530,5.82
```

`temp` est une température en °C. Chaque champ LDR est une lecture ADC de 0 à 4095, dans l'ordre GPIO 35, 32, 33, 36. `batterie` est une tension en volts calculée depuis le pont diviseur et affichée comme estimation non calibrée. La température ou une LDR invalide peut être transmise comme `ERR`. Une trame valide est acquittée avec HTTP 201.

### `GET /api/latest`

Retourne la dernière mesure reçue, six mesures d'équipement dans `measurements` et la synthèse `lightingSummary` :

| Identifiant | Type | Règle `ON` | Règle `OFF` |
|---|---|---|---|
| `climatiseur-1` | `temperature` | T ≤ 29,0 °C | T > 29,0 °C |
| `lampe-1` à `lampe-4` | `light` | `ON` si la lecture LDR correspondante est supérieure à 250 ADC, sinon `OFF` |
| `batterie-1` | `battery` | `FAIBLE` sous 3,40 V, `FULL` au-dessus de 4,10 V, sinon `OK` |

`lightingSummary.state` vaut `ON` lorsque trois LDR ou plus dépassent 250 ADC et `OFF` lorsqu'elles sont moins de trois; le résultat est `INCONNU` si une lecture manquante peut changer le résultat. Une mesure invalide est publiée avec `value: null` et `state: "INCONNU"`. Les états batterie ne valident pas la précision de la tension estimée. Les données deviennent périmées après 30 secondes sans nouvelle trame.

### `GET /api/health`

Renvoie l'état du processus, sa durée de fonctionnement et l'âge de la dernière mesure reçue.

## Configuration du déploiement

Le serveur sert également les fichiers statiques du dossier `web/`. Le firmware de l'ESP32 doit envoyer les trames vers `POST /api/measurements` à l'adresse de déploiement configurée dans `hardware/esp32/demo_mvp.ino`.
