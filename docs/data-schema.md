# Contrat des données

## ESP32 vers serveur

L'ESP32 calcule localement les états et continue de piloter les LEDs hors ligne. Quand le Wi-Fi est disponible, il transmet un corps `text/plain` de six champs :

```text
tempC,ldr35ADC,ldr32ADC,ldr33ADC,ldr36ADC,batteryVoltageV
26.25,180,450,620,390,3.78
```

`tempC` est la lecture DS18B20 en °C; `ERR` signale une lecture invalide. Les quatre champs LDR sont des ADC entiers de 0 à 4095. Le dernier champ est la tension batterie en volts, calculée par l'ESP32 depuis le pont diviseur; il vaut `ERR` si la lecture est hors plage. L'envoi est tenté chaque seconde, sans bloquer l'acquisition locale.

## Calculs du serveur

Le serveur valide les champs et reproduit les calculs pour fournir le JSON du tableau de bord. Le firmware calcule indépendamment les mêmes états pour piloter les LEDs hors ligne.

| Équipement | Règle côté serveur | Résultat |
|---|---|---|
| `climatiseur-1` | Température DS18B20 | `ON` si T ≤ 29,0 °C; sinon `OFF`; lecture invalide : `INCONNU` |
| `eclairage-1` | Vote des quatre ADC LDR avec seuil strict > 250 | `ON` si au moins trois LDR dépassent 250; `OFF` si moins de trois peuvent l'atteindre; sinon `INCONNU` |
| `batterie-1` | Tension batterie en volts; pourcentage linéaire entre 3,3 V = 0 % et 4,2 V = 100 % | `FAIBLE` sous 3,4 V; `FULL` au-dessus de 4,1 V; `OK` entre les seuils; `INCONNU` si mesure invalide |

Le pourcentage est une interpolation linéaire simple, pas une mesure exacte de charge. La conversion ADC doit être comparée à un multimètre et calibrée. Une tension hors plage de 2,5 à 4,25 V est signalée comme invalide.

HTTP 201 renvoie les états calculés pour diagnostic, par exemple `CLIM=ON;LIGHT=ON;BATTERY=FULL`. Le firmware ne dépend pas de cette réponse pour piloter ses LEDs.

## Serveur vers site

`GET /api/latest` retourne les trois équipements visibles : `climatiseur-1`, `eclairage-1` et `batterie-1`. Le serveur fournit déjà les libellés et valeurs formatées (`displayValue`, `displayState`), dont la tension et le pourcentage batterie.

Les données deviennent périmées après 30 secondes sans trame. Une lecture invalide est isolée et présentée comme `INCONNU`.

## Journaux

- `POST /api/logs` accepte un événement JSON ou un lot provenant de l'ESP32 ou du navigateur.
- `GET /api/logs?limit=500` renvoie au plus 500 événements récents conservés en mémoire.
- Le tableau de bord propose le téléchargement JSON.
- Le firmware garde jusqu'à 12 événements en RAM et les affiche dans le moniteur série à 115200 bauds; l'envoi distant attend le retour du Wi-Fi.

Les journaux côté serveur sont supprimés au redémarrage de l'instance.
