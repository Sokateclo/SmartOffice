# Architecture SmartOffice

Le microcontrôleur assure l'acquisition brute et la transmission. Le serveur porte les seuils, calculs, conversions, états et libellés affichés. Il retourne les états calculés à l'ESP32 pour piloter les LEDs.

```text
DS18B20 + 4 LDR + ADC batterie
             │ mesures brutes toutes les 10 s
             ▼
ESP32 ─ HTTPS ─► Node.js / Express ─► site web : 3 cartes
  ▲                   │                    │
  └── états LED ◄─────┘                    └── logs récupérables en JSON
```

## Acquisition ESP32

| Broche | Élément | Rôle |
|---|---|---|
| GPIO 15 | DS18B20 | Lecture température en °C |
| GPIO 35, 32, 33, 36 | Quatre LDR | Lectures ADC brutes |
| GPIO 34 | Point milieu du pont batterie | Lecture ADC brute |
| GPIO 25, 26, 27, 14 | LEDs locales | Appliquent les états retournés par le serveur |

La trame `text/plain` contient les six champs `tempC,ldr35ADC,ldr32ADC,ldr33ADC,ldr36ADC,batteryADC`. Elle est émise toutes les 10 secondes. L'ESP32 ne contient pas de seuils de température, de lumière ou de batterie, ni de calcul de tension. Il conserve un petit journal d'événements en RAM et écrit mesures et erreurs dans le moniteur série.

## Logique serveur

- Climatiseur `ON` si T ≤ 29,0 °C.
- Éclairage global `ON` si au moins trois LDR sur quatre dépassent 250 ADC.
- Conversion du canal ADC batterie par le diviseur R1 = 10 kΩ et R2 = 4,7 kΩ; état faible sous 3,40 V et chargé au-dessus de 4,10 V.
- Formatage de température, tension, états, alertes et réponse aux sorties LED.
- Données considérées périmées après 30 secondes sans réception.

Le tableau de bord ne présente que les cartes climatiseur, éclairage global et batterie. Il affiche également l'état de connexion, l'heure de réception et les alertes.

## Journaux

Le serveur collecte les événements `esp32` et `web` sur `POST /api/logs`, garde les 500 derniers en mémoire et les expose sur `GET /api/logs?limit=500`. Le bouton de téléchargement du site exporte ces événements en JSON. Les journaux serveur sont perdus lors d'un redémarrage; les événements ESP32 en attente sont conservés dans une file RAM de 12 entrées et restent disponibles dans le moniteur série.

## Économie d'énergie

Le Wi-Fi utilise son mode économie d'énergie. Les transmissions espacées à 10 secondes réduisent le trafic et restent sous le délai d'expiration de 30 secondes. La conversion DS18B20 est asynchrone en 10 bits; le firmware ne bloque pas la boucle avec un délai pendant les mesures.
