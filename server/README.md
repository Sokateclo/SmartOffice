# Serveur SmartOffice MVP

Le service Node.js / Express reçoit les mesures de température et de luminosité envoyées par l'ESP32, calcule l'état des deux équipements et sert le tableau de bord web.

## Prérequis et démarrage

Installer une version récente de Node.js, puis depuis ce dossier exécuter :

```sh
npm install
npm start
```

Le port par défaut est `3000`; la variable d'environnement `PORT` peut le remplacer.

## API

### `POST /api/measurements`

Le corps de la requête est du texte brut au format CSV `temp,ldr`, par exemple :

```text
28.4,1530
```

`temp` est une température en °C. `ldr` est une lecture ADC comprise entre 0 et 4095. Le champ température peut valoir `ERR` si le DS18B20 ne fournit pas de mesure valide. Une trame traitée est acquittée avec HTTP 201.

### `GET /api/latest`

Retourne la dernière mesure reçue et deux éléments dans `measurements` :

| Identifiant | Type | Règle `ON` | Règle `OFF` |
|---|---|---|---|
| `climatiseur-1` | `temperature` | T ≤ 29,0 °C | T > 29,0 °C |
| `lampe-1` | `light` | ADC > 1000 | ADC ≤ 1000 |

La valeur de luminosité publiée est la moyenne mobile des cinq dernières lectures valides. Une mesure invalide est renvoyée avec `value: null` et `state: "INCONNU"`. Les données deviennent périmées après 30 secondes sans nouvelle trame.

### `GET /api/health`

Renvoie l'état du processus, sa durée de fonctionnement et l'âge de la dernière mesure reçue.

## Configuration du déploiement

Le serveur sert également les fichiers statiques du dossier `web/`. Le firmware de l'ESP32 doit envoyer les trames vers `POST /api/measurements` à l'adresse de déploiement configurée dans `hardware/esp32/demo_mvp.ino`.
