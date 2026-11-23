# Firmware et Spécifications Matérielles ESP32 Réel — SmartOffice

Ce dossier contient le code source du microprogramme embarqué destiné à être flashé sur la carte physique **ESP32 DevKit** pour le déploiement sur site.

---

## 🛠️ Matériel Définitif Retenu

À l'issue des phases d'ingénierie et de prototypage, les composants matériels retenus pour la version physique finale de SmartOffice sont :

1. **Unité Centrale** : Carte de développement **ESP32 DevKit V1** (Microcontrôleur 32-bit double-cœur, Wi-Fi 802.11 b/g/n, convertisseurs ADC 12 bits).
2. **Capteur de Courant** : Pince ampèremétrique non-invasive **SCT-013-000** (100 A / 50 mA) branchée sur **GPIO 34 (ADC1_CH6)** via son circuit de conditionnement (point milieu 1.65 V + résistance burden 100 Ω).
3. **Capteurs de Luminosité** : **3x Photorésistances (LDR) analogiques** montées en ponts diviseurs de tension avec résistances de 10 kΩ, connectées sur les entrées analogiques de l'**ADC1** (notamment **GPIO 35** pour la lampe principale).
4. **Capteur de Température** : Sonde numérique étanche en acier inoxydable **DS18B20** interfacée sur le bus numérique 1-Wire (**GPIO 15**) avec résistance de rappel (*pull-up*) de 4.7 kΩ.
5. **Actionneurs Locaux** : 3 LEDs de signalisation montées sur le boîtier (GPIO 25 pour le ventilateur, GPIO 26 pour la lampe, GPIO 27 pour le climatiseur).

---

## ⚖️ Note d'Arbitrage : Abandon du Module GY-301 au Profit des LDR

Au cours des études comparatives, l'utilisation du module numérique UART/I2C **GY-301** (capteur d'éclairement en Lux) a été testée et évaluée.

La décision finale a été prise d'**abandonner le capteur GY-301** pour revenir à une solution à base de **photorésistances (LDR) analogiques** pour les raisons techniques et économiques suivantes :

* **Coût unitaire nettement inférieur** : Une LDR associée à une résistance standard de 10 kΩ coûte une fraction du prix d'un module intégrant un capteur numérique complexe et un contrôleur de bus.
* **Modularité et compacité d'intégration** : Les LDRs peuvent être facilement déportées, intégrées discrètement dans des embouts plastiques imprimés en 3D ou orientées précisément vers plusieurs sources lumineuses distinctes (ex: 3 points de mesure).
* **Sobriété logicielle et robustesse** : La lecture analogique directe via l'**ADC1 de l'ESP32** est instantanée, immunisée contre les blocages de trames séries UART, et s'aligne parfaitement avec l'architecture éprouvée lors des simulations Wokwi.

---

## 🚀 Compilation et Téléversement

1. Ouvrir le fichier `smartoffice_reel.ino` dans l'Arduino IDE ou VS Code avec l'extension PlatformIO.
2. Sélectionner la carte : **DOIT ESP32 DEVKIT V1** (ou équivalent ESP32 Dev Module).
3. Installer les bibliothèques requises via le gestionnaire de bibliothèques :
   * `OneWire` (par Jim Studt, Paul Stoffregen)
   * `DallasTemperature` (par Miles Burton)
4. Renseigner les identifiants Wi-Fi locaux dans `smartoffice_reel.ino` :
   ```cpp
   const char* WIFI_SSID     = "Mon_WiFi_Bureau";
   const char* WIFI_PASSWORD = "Mon_Mot_De_Passe";
   ```
5. Compiler et téléverser sur la carte connectée en USB (vitesse du moniteur série : 115200 bauds).
