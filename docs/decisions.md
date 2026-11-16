# Registre des décisions

| # | Date | Décision | Alternatives écartées | Raison |
|---|------|----------|-----------------------|--------|
| D1 | 13/11 | Dépôt privé au départ | Public | Projet non finalisé |
| D2 | 13/11 | Wokwi pour la V1 | Matériel réel | Pas encore acheté, validation gratuite |
| D3 | 13/11 | JSON sur une ligne | CSV, binaire | Lisible, extensible, debug simple |
| D4 | 13/11 | États + `COOLING_DETECTED` | Réutiliser `ON` | Ne pas surinterpréter la mesure de température |
| D5 | 14/11 | Utilisation du capteur numérique DS18B20 (OneWire) | Thermistance analogique NTC | Mesure numérique directe et calibrée en °C, immunité aux bruits ADC de l'ESP32, protocole standard 1-Wire sur GPIO 15 |
| D6 | 14/11 | Traitement logiciel de la LDR inversée (Option B : seuil `moyenneLampe < 600`) | Option A : Refonte du pont diviseur matériel | Le module LDR produit une tension plus basse sous forte luminosité. Corriger le seuil dans le firmware évite une complexification inutile du câblage physique |
