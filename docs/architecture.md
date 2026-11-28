# Architecture SmartOffice

L'ESP32 acquiert les capteurs, calcule les états et pilote les LEDs localement. Une tâche réseau distincte transmet les mesures au serveur Node.js lorsqu'une connexion Wi-Fi est disponible; le serveur calcule les valeurs JSON pour le tableau de bord.

```text
DS18B20 + 4 LDR + pont de mesure cellule rechargeable
                    │ six champs chaque seconde si en ligne
                    ▼
ESP32 ─ HTTPS ─► Node.js / Express ─► site web : 3 cartes
  │                    │                    │
  └── LEDs locales     └── journaux JSON   └── états formatés
```

## Acquisition ESP32

| Broche | Élément | Rôle |
|---|---|---|
| GPIO 15 | DS18B20 | Température brute en °C |
| GPIO 35, 32, 33, 36 | Quatre LDR | Lectures ADC brutes |
| GPIO 34 | Point milieu du diviseur batterie | Lecture ADC brute |
| GPIO 25, 26, 27, 14 | LEDs | États calculés localement par l'ESP32 |

La trame `text/plain` contient `tempC,ldr35ADC,ldr32ADC,ldr33ADC,ldr36ADC,batteryVoltageV`. Le dernier champ est en volts et est calculé par l'ESP32 à partir de l'ADC et du pont diviseur. L'acquisition et les LEDs continuent hors ligne; les mesures et états sont affichés sur le moniteur série.

## Logique serveur

- Climatiseur `ON` si T ≤ 29,0 °C.
- Éclairage global `ON` si au moins trois LDR sur quatre dépassent 250 ADC.
- Batterie : R1 = 10 kΩ côté batterie, R2 = 4,7 kΩ côté GND; le calcul suit le rapport R2/(R1+R2). Le pourcentage est interpolé linéairement entre 3,3 V = 0 % et 4,2 V = 100 %.
- Sous 3,4 V, GPIO 27 clignote; au-dessus de 4,1 V, GPIO 14 s'allume. Les états sont calculés localement et reproduits côté serveur pour le tableau de bord.
- Une mesure hors plage de 2,5 à 4,25 V est inconnue. La tension et le pourcentage restent indicatifs tant que le canal ADC et le pont ne sont pas calibrés au multimètre.
- Les données sont périmées après 30 secondes sans nouvelle trame.

Le tableau de bord ne montre que trois cartes : climatiseur, éclairage global et batterie. Il affiche aussi l'état de connexion, l'heure de réception, les alertes et le téléchargement des journaux.

## Journaux

Le serveur collecte les événements ESP32 et navigateur sur `POST /api/logs`, garde les 500 derniers en mémoire et les expose sur `GET /api/logs?limit=500`. Les journaux disparaissent au redémarrage. L'ESP32 garde une file de 12 événements en RAM et les écrit aussi dans le moniteur série à 115200 bauds.

## Économie d'énergie

Le Wi-Fi utilise le mode économie d'énergie et les mesures sont transmises chaque seconde quand la connexion et le serveur le permettent. La conversion DS18B20 est asynchrone en 10 bits; le firmware n'attend pas par un délai bloquant pendant chaque conversion.
