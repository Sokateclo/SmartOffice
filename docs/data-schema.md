# Contrat des données

## ESP32 vers serveur

L'ESP32 envoie des lectures brutes, sans seuils, calcul de tension ou état métier. Le corps `text/plain` contient exactement six champs :

```text
tempC,ldr35ADC,ldr32ADC,ldr33ADC,ldr36ADC,batteryADC
26.25,180,450,620,390,2391
```

`tempC` est la lecture du DS18B20 en degrés Celsius; la sentinelle `-127.00` reste transmise telle quelle si la sonde est indisponible. Les quatre champs LDR et `batteryADC` sont des entiers ADC 12 bits de 0 à 4095. Une lecture ADC impossible peut être transmise comme `ERR`.

Le serveur calcule seul la température arrondie, le vote LDR, la tension estimée à partir du pont diviseur, les seuils, les états, les libellés et les alertes. En réponse HTTP 201 à l'ESP32, il renvoie `CLIM=ON;LIGHT=ON;BATTERY=OK`; le microcontrôleur ne fait qu'appliquer ces états aux sorties LED.

## Serveur vers site

`GET /api/latest` retourne uniquement les trois équipements visibles : `climatiseur-1`, `eclairage-1` et `batterie-1`. Les valeurs destinées à l'affichage sont fournies déjà formatées dans `displayValue` et `displayState`.

| Identifiant | Calcul serveur | États |
|---|---|---|
| `climatiseur-1` | Température arrondie à 0,1 °C | `ON` si T ≤ 29,0 °C; `OFF` si T > 29,0 °C |
| `eclairage-1` | Vote des quatre LDR, chacune comparée à 250 ADC | `ON` si au moins trois dépassent le seuil; `OFF` si moins de trois peuvent l'atteindre; sinon `INCONNU` |
| `batterie-1` | ADC converti en volts avec R1 = 10 kΩ, R2 = 4,7 kΩ | `FAIBLE` sous 3,40 V; `FULL` au-dessus de 4,10 V; `OK` sinon |

Les données deviennent périmées après 30 secondes sans nouvelle trame. Les valeurs invalides sont présentées comme `INCONNU`.

## Journaux de diagnostic

- `POST /api/logs` accepte un événement JSON ou un lot d'événements provenant de `esp32` ou `web`.
- `GET /api/logs?limit=500` renvoie les événements récents, jusqu'à 500 entrées conservées en mémoire.
- Le bouton **Télécharger les journaux** du tableau de bord enregistre la réponse au format JSON.
- Le firmware conserve aussi jusqu'à 12 événements en RAM et les affiche dans le moniteur série à 115200 bauds; les logs distants ne sont transférés que lorsque le Wi-Fi fonctionne.

Les journaux serveur sont volatils et disparaissent au redémarrage de l'instance.
