# Architecture SmartOffice

SmartOffice supervise une salle avec un ESP32 DevKit, une sonde DS18B20, quatre photorésistances, une mesure analogique du bloc de piles et un tableau de bord web Node.js.

```text
DS18B20 GPIO 15 ─┐
4 LDR GPIO 35/32/33/36 ─ ESP32 ─ Wi-Fi ─ Render / Express ─ Tableau de bord web
Pont batterie GPIO 34 ─┘  ├─ LEDs d'état : GPIO 25, 26
                          └─ LEDs batterie : GPIO 27, 14
```

## Broches et fonctions

| Élément | Broche | Fonction |
|---|---:|---|
| DS18B20 | GPIO 15 | Température; climatiseur `ON` si T ≤ 29 °C |
| LDR 1 à 4 | GPIO 35, 32, 33, 36 | Lectures ADC individuelles; majorité `ON` si au moins 3 valeurs > 250 |
| LED température | GPIO 25 | État local du climatiseur |
| LED éclairage | GPIO 26 | État majoritaire des quatre LDR |
| Pont diviseur batterie (10 kΩ haut, 4,7 kΩ bas) | GPIO 34 | Estimation de la tension du bloc |
| LED batterie faible | GPIO 27 | Impulsion de 150 ms toutes les 2 s sous 3,40 V |
| LED batterie chargée | GPIO 14 | Allumée au-dessus de 4,10 V |

Les entrées analogiques sont échantillonnées en 12 bits. Le pont batterie partage le GND avec l'ESP32 : 10 kΩ relie le positif des piles à GPIO 34 et 4,7 kΩ relie GPIO 34 à GND. La tension affichée reste une estimation non calibrée.

## Échange de données

Toutes les 10 secondes, l'ESP32 envoie `temp,ldr35,ldr32,ldr33,ldr36,batterie` à `POST /api/measurements`. Les valeurs LDR sont émises dans l'ordre des broches GPIO 35, 32, 33 et 36. `ERR` représente une lecture indisponible. Le serveur calcule l'état global `ON` si au moins trois lectures dépassent 250 ADC, `OFF` si moins de trois peuvent l'atteindre, et `INCONNU` si les lectures manquantes empêchent de conclure.

Le serveur expose la dernière trame via `GET /api/latest`. Le tableau de bord présente une synthèse lumineuse, quatre lectures LDR individuelles, la température et la tension batterie, soit sept cartes.

## Optimisation énergétique firmware

- Le modem Wi-Fi utilise le mode économie d'énergie (`WiFi.setSleep(true)`).
- Les trames HTTP sont envoyées toutes les 10 secondes au lieu d'une fois par seconde, tout en restant sous le délai d'expiration serveur de 30 secondes.
- Le DS18B20 est configuré en 10 bits et converti de façon asynchrone; la boucle n'attend pas la conversion.
- La LED batterie faible ne s'allume que brièvement, 150 ms toutes les 2 secondes, sans `delay()` dans la boucle.

Le Wi-Fi et le tableau de bord restent actifs; le firmware n'utilise donc pas le deep sleep, qui interromprait la réception continue et la liaison périodique.
