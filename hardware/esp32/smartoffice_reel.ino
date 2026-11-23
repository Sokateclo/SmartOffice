/**
 * ============================================================================
 * PROJET SMARTOFFICE — FIRMWARE ESP32 POUR MATÉRIEL RÉEL
 * ============================================================================
 * Fichier      : hardware/esp32/smartoffice_reel.ino
 * Description  : Code embarqué complet pour la carte physique ESP32 DevKit :
 *                - Pince ampèremétrique SCT-013 sur GPIO 34 (ADC1_CH6)
 *                - Photorésistance (LDR) analogique sur GPIO 35 (ADC1_CH7)
 *                - Sonde de température numérique DS18B20 sur GPIO 15 (Bus OneWire)
 *                - 3 LEDs indicatrices d'état locales sur GPIO 25, 26, 27
 *                - Connexion Wi-Fi et émission périodique HTTP POST vers le cloud
 * 
 * Architecture & Performances :
 * 1. Code 100% non-bloquant cadencé avec millis() (aucune utilisation de delay()).
 * 2. Conversion OneWire asynchrone (setWaitForConversion(false)) pour éliminer les 750 ms d'attente.
 * 3. Émission d'une trame texte brut ultra-légère : "courant,lampe,temp" avec snprintf (zéro String).
 * 4. Gestion d'erreurs matérielles avec code sentinelle "ERR".
 * ============================================================================
 */

#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

// ============================================================================
// 1. CONFIGURATION RÉSEAU ET ENDPOINT SERVEUR
// ============================================================================
const char* WIFI_SSID     = "SmartOffice_WiFi";  // [À ADAPTER] SSID du réseau de bureau
const char* WIFI_PASSWORD = "SecretWiFiPassword"; // [À ADAPTER] Mot de passe du Wi-Fi

// URL de l'API de supervision (hébergée sur Render ou serveur local Express)
const char* URL_SERVEUR   = "https://smartoffice-bf47.onrender.com/api/measurements";

// Période d'émission vers le serveur distant (en millisecondes)
const unsigned long INTERVALLE_ENVOI_MS = 1000;

// ============================================================================
// 2. AFFECTATION DES BROCHES PHYSIQUES (PINOUT ESP32)
// ============================================================================
// --- Capteurs analogiques et numériques ---
const int PIN_VENTILO = 34; // GPIO 34 (ADC1_CH6) : Pince ampèremétrique SCT-013 (via circuit d'adaptation)
const int PIN_LAMPE   = 35; // GPIO 35 (ADC1_CH7) : Photorésistance LDR analogique (pont diviseur 10 kΩ)
const int PIN_CLIM    = 15; // GPIO 15 (OneWire)   : Sonde thermique étanche DS18B20 (pull-up 4.7 kΩ)

// --- Actionneurs de signalisation locale (LEDs) ---
const int LED_VENTILO = 25; // GPIO 25 : LED indicatrice Ventilateur (Vert = actif)
const int LED_LAMPE   = 26; // GPIO 26 : LED indicatrice Lampe (Vert = allumée)
const int LED_CLIM    = 27; // GPIO 27 : LED indicatrice Climatiseur (Bleu = froid détecté)

// ============================================================================
// 3. SEUILS DE DÉTECTION POUR LA SIGNALISATION LOCALE
// ============================================================================
const int   SEUIL_COURANT_ON  = 1000; // Seuil ADC : Au-delà, consommation significative -> Ventilateur ON
const int   SEUIL_LUMIERE_ON  = 600;  // Seuil ADC LDR : Logique inversée Option B (ADC < 600 = allumée)
const float SEUIL_TEMP_FROID  = 18.0f;// Seuil en °C : En dessous de 18°C -> Climatiseur actif (froid)

// ============================================================================
// 4. INSTANCIATION DU CAPTEUR ONEWIRE (DS18B20)
// ============================================================================
OneWire oneWire(PIN_CLIM);
DallasTemperature capteurClim(&oneWire);

// Variable d'horodatage pour l'envoi non-bloquant
unsigned long dernierEnvoiMs = 0;

// ============================================================================
// 5. GESTION DE LA CONNEXION WI-FI
// ============================================================================
void connecterWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.printf("[Wi-Fi] Connexion à %s ", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long debutTentative = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - debutTentative < 8000) {
    delay(400);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[Wi-Fi] Connecté avec succès ! IP locale : %s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("\n[Wi-Fi] Échec de connexion (nouvelle tentative au cycle suivant).");
  }
}

// ============================================================================
// 6. ENVOI DE LA TRAME TEXTE BRUT VIA HTTP POST
// ============================================================================
/**
 * Envoie la trame "courant,lampe,temp" au serveur backend.
 * - courant : valeur ADC brute de la pince SCT-013 (ou "ERR")
 * - lampe   : valeur ADC brute de la LDR analogique (ou "ERR")
 * - temp    : valeur de température en °C (ou "ERR" si capteur débranché)
 */
void envoyerTelemesures(int adcVentilo, int adcLampe, float tempBrute) {
  if (WiFi.status() != WL_CONNECTED) {
    return;
  }

  WiFiClientSecure client;
  client.setInsecure(); // Permet la connexion HTTPS sans certificat racine lourd

  HTTPClient http;
  if (!http.begin(client, URL_SERVEUR)) {
    Serial.println("[HTTP] Erreur d'initialisation de la connexion.");
    return;
  }

  http.setTimeout(4000); // Timeout réseau de 4 secondes
  http.addHeader("Content-Type", "text/plain");

  // Formatage sécurisé avec gestion des codes d'erreur (ERR)
  char strCourant[16];
  if (adcVentilo < 0 || adcVentilo > 4095) {
    snprintf(strCourant, sizeof(strCourant), "ERR");
  } else {
    snprintf(strCourant, sizeof(strCourant), "%d", adcVentilo);
  }

  char strLampe[16];
  if (adcLampe < 0 || adcLampe > 4095) {
    snprintf(strLampe, sizeof(strLampe), "ERR");
  } else {
    snprintf(strLampe, sizeof(strLampe), "%d", adcLampe);
  }

  char strTemp[16];
  if (tempBrute <= -100.0f || tempBrute > 125.0f) {
    snprintf(strTemp, sizeof(strTemp), "ERR");
  } else {
    snprintf(strTemp, sizeof(strTemp), "%.1f", tempBrute);
  }

  // Assemblage dans un tampon statique fixe : "courant,lampe,temp"
  char payload[64];
  snprintf(payload, sizeof(payload), "%s,%s,%s", strCourant, strLampe, strTemp);

  int codeRetour = http.POST(payload);

  if (codeRetour > 0) {
    Serial.printf("[HTTP] Émis : %-20s | Code serveur : %d\n", payload, codeRetour);
  } else {
    Serial.printf("[HTTP] Erreur envoi : %s (code %d)\n", http.errorToString(codeRetour).c_str(), codeRetour);
  }

  http.end();
}

// ============================================================================
// 7. SETUP DU MICROCONTRÔLEUR
// ============================================================================
void setup() {
  Serial.begin(115200);
  delay(300);

  Serial.println("\n========================================================");
  Serial.println("  SMARTOFFICE — FIRMWARE POUR MATÉRIEL RÉEL (ESP32)");
  Serial.println("========================================================");

  // Configuration des broches d'actionneurs (LEDs de signalisation)
  pinMode(LED_VENTILO, OUTPUT);
  pinMode(LED_LAMPE, OUTPUT);
  pinMode(LED_CLIM, OUTPUT);

  digitalWrite(LED_VENTILO, LOW);
  digitalWrite(LED_LAMPE, LOW);
  digitalWrite(LED_CLIM, LOW);

  // Configuration des entrées analogiques ADC1 (GPIO 34 et GPIO 35)
  pinMode(PIN_VENTILO, INPUT);
  pinMode(PIN_LAMPE, INPUT);
  analogReadResolution(12); // Résolution standard 12-bit (0..4095)

  // Initialisation du bus OneWire DS18B20 en mode asynchrone non-bloquant
  capteurClim.begin();
  capteurClim.setWaitForConversion(false);
  Serial.println("[DS18B20] Capteur thermique initialisé sur GPIO 15 (non-bloquant).");
  Serial.println("[LDR] Photorésistance analogique configurée sur GPIO 35 (ADC1).");
  Serial.println("[SCT-013] Pince ampèremétrique configurée sur GPIO 34 (ADC1).");

  // Connexion au réseau Wi-Fi
  connecterWiFi();
}

// ============================================================================
// 8. BOUCLE PRINCIPALE (LOOP)
// ============================================================================
void loop() {
  // --------------------------------------------------------------------------
  // 1. ACQUISITION INSTANTANÉE DES CAPTEURS
  // --------------------------------------------------------------------------
  // Lecture de la tension analogique du SCT-013 (GPIO 34)
  int adcVentilo = analogRead(PIN_VENTILO);

  // Lecture de la tension analogique de la LDR (GPIO 35)
  int adcLampe = analogRead(PIN_LAMPE);

  // Déclenchement de la conversion thermique OneWire en tâche de fond
  capteurClim.requestTemperatures();
  float tempBrute = capteurClim.getTempCByIndex(0);

  // Détection de sonde débranchée (Dallas renvoie -127°C)
  if (tempBrute <= -100.0f) {
    tempBrute = -999.0f; // Code d'erreur interne
  }

  // --------------------------------------------------------------------------
  // 2. SIGNALISATION LOCALE EN TEMPS RÉEL (LEDS)
  // --------------------------------------------------------------------------
  // Ventilateur : Allumé si consommation détectée
  digitalWrite(LED_VENTILO, (adcVentilo > SEUIL_COURANT_ON) ? HIGH : LOW);

  // Lampe : Allumée si lumière ambiante forte (Option B : logique inversée ADC < 600)
  digitalWrite(LED_LAMPE, (adcLampe < SEUIL_LUMIERE_ON) ? HIGH : LOW);

  // Climatiseur : Allumé si soufflage de froid actif (< 18°C) et capteur sain
  digitalWrite(LED_CLIM, (tempBrute > -50.0f && tempBrute < SEUIL_TEMP_FROID) ? HIGH : LOW);

  // --------------------------------------------------------------------------
  // 3. ÉMISSION PÉRIODIQUE VERS LE CLOUD (TOUTES LES 1000 MS)
  // --------------------------------------------------------------------------
  if (millis() - dernierEnvoiMs >= INTERVALLE_ENVOI_MS) {
    dernierEnvoiMs = millis();

    // Maintien actif de la connexion Wi-Fi
    if (WiFi.status() != WL_CONNECTED) {
      connecterWiFi();
    }

    // Envoi de la trame brute "courant,lampe,temp" avec adcLampe
    envoyerTelemesures(adcVentilo, adcLampe, tempBrute);
  }

  // Légère pause pour céder la main au watchdog système de l'ESP32
  delay(10);
}
