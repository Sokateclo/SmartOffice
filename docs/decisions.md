# Registre des décisions — SmartOffice

Ce registre conserve les choix structurants du MVP et leur justification.

| ID | Décision | Justification |
|---|---|---|
| D1 | Supervision non invasive et en lecture seule | Le prototype observe les équipements sans intervenir sur l'installation électrique du bâtiment. |
| D2 | ESP32 DevKit comme unité d'acquisition | Le Wi-Fi intégré et les entrées numériques et analogiques réunissent les besoins du prototype. |
| D3 | DS18B20 sur GPIO 15 pour la température | Le capteur fournit directement une mesure numérique en °C sur un bus 1-Wire; une résistance de rappel de 4,7 kΩ relie la ligne de données au 3,3 V. |
| D4 | LDR sur GPIO 35 avec une résistance de 10 kΩ vers GND | Le pont diviseur produit une valeur ADC croissante avec l'éclairement; l'unité reste ADC, sans conversion non étalonnée en lux. |
| D5 | Deux LEDs locales sur GPIO 25 et GPIO 26 | Elles signalent respectivement l'état de température et l'état de luminosité. |
| D6 | Alimentation portative par quatre piles de 1,5 V raccordées à VIN | Le bloc fournit 6 V au prototype. |
| D7 | Transmission compacte en CSV `temp,ldr,batterie` | Le format texte réduit le travail de sérialisation sur le microcontrôleur et reste simple à traiter côté serveur; la tension batterie est marquée comme estimation non calibrée. |

La signalisation batterie utilise une LED dédiée sur GPIO 27 : une impulsion non bloquante de 150 ms toutes les 2 secondes lorsque l'estimation est inférieure à 3,4 V et supérieure à 2,0 V.
| D8 | Boucle embarquée non bloquante avec `millis()` | Le cadencement permet de lire les capteurs, d'actualiser les LEDs et de transmettre les données sans immobiliser durablement la boucle. |
| D9 | Traitement indépendant des capteurs invalides | Une valeur invalide produit `null` et `INCONNU` pour l'équipement concerné, tout en conservant l'autre mesure. |
| D10 | Moyenne mobile de cinq échantillons LDR | Le lissage atténue les variations ponctuelles de la mesure ADC. |
| D11 | Expiration des données après 30 secondes sans réception | Des données anciennes sont marquées périmées et affichées comme hors ligne plutôt que présentées comme actuelles. |
| D12 | États binaires et seuils du MVP | `climatiseur-1` est `ON` si T ≤ 29,0 °C; `lampe-1` est `ON` si ADC > 1000. |
| D13 | Hébergement du serveur Node.js et du frontend sur Render | Un service unique expose l'API et les fichiers statiques du tableau de bord. Le démarrage à froid est pris en compte par l'écran de chargement. |
| D14 | Stockage temporaire en mémoire du serveur | Le MVP expose la dernière mesure et ne requiert pas de base de données persistante. |
| D15 | **Décisions abandonnées** | La piste du capteur de courant SCT-013 et celle d'un réseau de quatre LDR ont été abandonnées au profit du MVP à deux capteurs. |
