# Registre des Décisions d'Architecture (ADR) — SmartOffice

Ce registre consigne l'ensemble des décisions techniques et d'ingénierie prises au cours du cycle de vie du projet SmartOffice, avec leur justification et les alternatives écartées.

---

| Identifiant | Date | Décision Prise | Alternatives Écartées | Justification Technique |
| :---: | :---: | :--- | :--- | :--- |
| **D1** | 13/11 | **Système non-invasif en lecture seule** | Commande à distance par relais, compteurs connectés sur tableau 230 V | Priorité absolue à la sécurité électrique et à la portabilité du système. Aucune intervention sur les câbles secteur du bâtiment, respect strict des normes de sécurité. |
| **D2** | 13/11 | **Prototypage préliminaire sur Wokwi** | Banc d'essai physique immédiat | Validation gratuite et rapide du code firmware, de l'affectation des GPIOs et du protocole réseau avant investissement dans le matériel définitif. |
| **D3** | 14/11 | **Choix du microcontrôleur ESP32 DevKit** | ESP8266, Arduino Uno + Shield Ethernet, Raspberry Pi Pico | L'ESP8266 ne dispose que d'une seule entrée ADC (or nous avons 2 capteurs analogiques). L'ESP32 propose 18 canaux ADC, le Wi-Fi natif et un processeur double-cœur adapté au temps réel. |
| **D4** | 14/11 | **Sonde numérique 1-Wire DS18B20** | Thermistance analogique NTC | La thermistance NTC nécessitait une conversion complexe (équation de Steinhart-Hart) sujette au bruit de l'ADC. Le DS18B20 fournit une valeur numérique directe en °C et s'interface sur un bus 1-fil avec résistance 4.7 kΩ. |
| **D5** | 14/11 | **Traitement logiciel de la LDR inversée (Option B)** | Option A : Modification matérielle du pont diviseur | Le module LDR commercial abaisse sa tension de sortie sous forte lumière. Adapter le seuil logiciellement (`moyenneLampe < 600`) simplifie le câblage tout en restant parfaitement fiable. |
| **D6** | 14/11 | **État dédié `COOLING_DETECTED`** | Réutilisation de l'état binaire `ON` | Mesurer une baisse de température au soufflage ($< 18^\circ\text{C}$) prouve la production active de froid, mais ne prouve pas l'alimentation électrique directe du climatiseur. La sémantique reste rigoureuse. |
| **D7** | 16/11 | **Transmission en texte brut CSV (ESP32 $\rightarrow$ Serveur)** | Émission JSON directement par l'ESP32 (`ArduinoJson` / `String`) | La sérialisation JSON sur ESP32 fragmentait la mémoire RAM (heap) et surchargeait la bande passante (~250 octets par requête). Le texte brut compact (`"%d,%d,%.1f"`, ~15 octets) résout le problème à la source. |
| **D8** | 16/11 | **Code embarqué non-bloquant (`millis()`)** | Utilisation de `delay()` | Les appels `delay()` figeaient l'ESP32 et retardaient la réaction des LEDs locales. `millis()` et `setWaitForConversion(false)` garantissent une réactivité locale instantanée en microsecondes. |
| **D9** | 16/11 | **Déport du filtrage moyenne mobile sur le serveur** | Filtrage glissant calculé sur l'ESP32 | Le serveur Node.js dispose d'une mémoire RAM abondante et d'un CPU puissant. Déporter le lissage des 5 échantillons allège le microcontrôleur et centralise la logique de calibration. |
| **D10** | 17/11 | **Mitigation du Cold Start Render (Splash Screen + Healthcheck)** | Serveur VPS dédié payant | L'offre d'hébergement gratuite de Render met les conteneurs en sommeil après inactivité. La page `index.html` absorbe le temps de réveil et l'endpoint `GET /api/health` permet à UptimeRobot de maintenir le conteneur éveillé. |
| **D11** | 17/11 | **Gestion de l'obsolescence (*Stale Policy* à 30 s)** | Conserver indéfiniment la dernière valeur reçue | Si l'ESP32 est déconnecté, afficher le dernier état comme "éteint" ou "allumé" serait trompeur. Après 30 secondes sans trame, les équipements basculent automatiquement à l'état de précaution `INCONNU`. |
