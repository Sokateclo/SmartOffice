# Registre des décisions — SmartOffice

| ID | Décision | Justification |
|---|---|---|
| D1 | Supervision non invasive et en lecture seule | Le prototype observe les équipements sans intervenir sur l'installation électrique du bâtiment. |
| D2 | ESP32 DevKit comme unité d'acquisition | Le Wi-Fi intégré et les entrées numériques et analogiques répondent aux besoins du prototype. |
| D3 | DS18B20 sur GPIO 15 | Le capteur fournit une mesure numérique en °C sur un bus 1-Wire avec une résistance pull-up de 4,7 kΩ. |
| D4 | Quatre LDR sur GPIO 35, 32, 33 et 36 | La règle d'éclairage global exige au moins trois mesures supérieures à 250 ADC. |
| D5 | LEDs d'état sur GPIO 25 et 26 | Elles signalent respectivement l'état de température et la majorité lumineuse. |
| D6 | LEDs de batterie sur GPIO 27 et 14 | L'ESP32 applique les seuils localement : GPIO 27 clignote sous 3,4 V; GPIO 14 s'allume au-dessus de 4,1 V. |
| D7 | Cellule rechargeable 1S, 4,2 V maximum, avec module de recharge | La tension est surveillée par un pont diviseur relié à GPIO 34; le point de mesure doit rester dans la plage sûre de l'ADC. |
| D8 | Transmission CSV `tempC,ldr35ADC,ldr32ADC,ldr33ADC,ldr36ADC,batteryVoltageV` | Les états et la tension sont calculés localement; le serveur recalcule les valeurs du tableau de bord. |
| D9 | Cadencement non bloquant | `millis()` et la conversion asynchrone maintiennent la boucle réactive. |
| D10 | Traitement indépendant des capteurs invalides | Une valeur invalide produit `null` et `INCONNU` pour la mesure concernée. |
| D11 | Expiration des données après 30 secondes | Les données anciennes sont affichées comme périmées plutôt que présentées comme actuelles. |
| D12 | Réactivité locale sans deep sleep | L'acquisition et les LEDs continuent hors ligne; Wi-Fi power save est activé et l'envoi est isolé dans une tâche réseau. |
| D13 | Journaux centralisés et exportables | Les événements ESP32 et web sont transmis à l'API de logs, conservés en mémoire limitée et téléchargeables depuis le tableau de bord. |
| D14 | Hébergement Node.js et frontend sur Render | Un seul service expose l'API et les fichiers du tableau de bord; l'écran de chargement absorbe le démarrage à froid. |
| D15 | Stockage temporaire en mémoire | Les journaux et la dernière mesure restent volatils et ne requièrent pas de base persistante. |

L'estimation de charge par tension est indicative, car elle n'est pas étalonnée pour la cellule et dépend des conditions de mesure.

## Décisions abandonnées

La piste du capteur de courant SCT-013 a été abandonnée; le prototype reste centré sur la température, les quatre LDR et l'estimation de batterie.
