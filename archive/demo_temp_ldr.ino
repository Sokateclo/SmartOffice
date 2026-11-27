/**
 * ============================================================================
 * PROJET SMARTOFFICE — CODE DE DÉMONSTRATION INTERMÉDIAIRE (TEMP + 4x LDR)
 * ============================================================================
 * Fichier      : hardware/esp32/demo_temp_ldr.ino
 * Description  : Firmware de présentation pour la démonstration de la chaîne
 *                complète : ESP32 -> Wi-Fi Entreprise -> Serveur Render -> Web.
 * 
 * Capteurs câblés et actifs :
 *  - Sonde thermique numérique DS18B20 sur GPIO 15 (Bus OneWire + pull-up 4.7 kΩ)
 *  - 4 Photorésistances (LDR) analogiques sur ADC1 :
 *      * LDR 1 (Salle 1) : GPIO 35 (ADC1_CH7)
 *      * LDR 2 (Salle 2) : GPIO 32 (ADC1_CH4)
 *      * LDR 3 (Salle 3) : GPIO 33 (ADC1_CH5)
 *      * LDR 4 (Salle 4) : GPIO 36 (ADC1_CH0 / VP)
 *    Câblage physique : LDR côté 3.3V, résistance 10 kΩ côté GND (logique directe :
 *    lumière forte = valeur ADC haute ~4000, obscurité = valeur ADC basse ~0).
 * 
 * Actionneur local :
 *  - LED d'état température sur GPIO 25 (allumée si température entre 18°C et 25°C).
 * 
 * Format d'envoi HTTP POST (texte brut) : "temp,ldr1,ldr2,ldr3,ldr4"
 * ============================================================================
 */

#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

// ============================================================================
// 1. CONFIGURATION WI-FI ENTREPRISE & SERVEUR RENDER
// ============================================================================
const char* WIFI_SSID     = "WIFI_SSID";     // [À REMPLACER] Nom du réseau Wi-Fi
const char* WIFI_PASSWORD = "WIFI_PASSWORD"; // [À REMPLACER] Mot de passe Wi-Fi

const char* URL_SERVEUR   = "https://smartoffice-bf47.onrender.com/api/measurements";
const unsigned long INTERVALLE_ENVOI_MS = 1000;

// ============================================================================
// 2. AFFECTATION DES BROCHES (ESP32 DEVKIT)
// ============================================================================
const int PIN_DS18B20 = 15; // Sonde de température OneWire
const int PIN_LDR_1   = 35; // Éclairage Salle 1 (ADC1_CH7)
const int PIN_LDR_2   = 32; // Éclairage Salle 2 (ADC1_CH4)
const int PIN_LDR_3   = 33; // Éclairage Salle 3 (ADC1_CH5)
const int PIN_LDR_4   = 36; // Éclairage Salle 4 (ADC1_CH0 / VP)

const int PIN_LED_TEMP = 25; // LED locale d'état climatisation / confort

// ============================================================================
// 3. SEUILS MÉTIER LOCAUX
// ============================================================================
const float SEUIL_TEMP_MIN = 18.0f; // Plage de confort min (°C)
const float SEUIL_TEMP_MAX = 25.0f; // Plage de confort max (°C)

// ============================================================================
// 4. BUS ONEWIRE (DS18B20)
// ============================================================================
OneWire oneWire(PIN_DS18B20);
DallasTemperature capteurClim(&oneWire);

unsigned long dernierEnvoiMs = 0;
unsigned long dernierEssaiWiFiMs = 0;

// ============================================================================
// 5. GESTION NON-BLOQUANTE DU WI-FI
// ============================================================================
void verifierConnexionWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  if (millis() - dernierEssaiWiFiMs >= 10000) {
    dernierEssaiWiFiMs = millis();
    Serial.println("[Wi-Fi] Connexion perdue, reconnexion en cours...");
    WiFi.disconnect();
    WiFi.reconnect();
  }
}

// ============================================================================
// 6. ENVOI HTTP POST AU SERVEUR RENDER
// ============================================================================
/**
 * Formate et envoie la trame CSV "temp,ldr1,ldr2,ldr3,ldr4" sans utiliser String.
 * Si la sonde DS18B20 renvoie -127°C (débranchée), transmet "ERR" pour temp.
 */
void envoyerTelemesures(float tempC, int ldr1, int ldr2, int ldr3, int ldr4) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[HTTP] Envoi ignoré : Wi-Fi non connecté.");
    return;
  }

  WiFiClientSecure client;
  client.setInsecure(); // Compromis prototype : évite l'embarquement du certificat racine

  HTTPClient http;
  if (!http.begin(client, URL_SERVEUR)) {
    Serial.println("[HTTP] Impossible d'initialiser la requête.");
    return;
  }

  http.setTimeout(4000);
  http.addHeader("Content-Type", "text/plain");

  // Formatage sécurisé de la température (gestion du -127 -> ERR)
  char strTemp[16];
  if (tempC <= -100.0f || tempC > 125.0f) {
    snprintf(strTemp, sizeof(strTemp), "ERR");
  } else {
    snprintf(strTemp, sizeof(strTemp), "%.1f", tempC);
  }

  // Assemblage du payload CSV : "temp,ldr1,ldr2,ldr3,ldr4"
  char payload[64];
  snprintf(payload, sizeof(payload), "%s,%d,%d,%d,%d", strTemp, ldr1, ldr2, ldr3, ldr4);

  int httpCode = http.POST(payload);
  if (httpCode > 0) {
    Serial.printf("[HTTP] Envoyé : %-25s | Code : %d\n", payload, httpCode);
  } else {
    Serial.printf("[HTTP] Erreur POST : %s (code %d)\n", http.errorToString(httpCode).c_str(), httpCode);
  }

  http.end();
}

// ============================================================================
// 7. SETUP
// ============================================================================
void setup() {
  Serial.begin(115200);
  delay(200);

  Serial.println("\n=======================================================");
  Serial.println("  SMARTOFFICE — DÉMO INTERMÉDIAIRE (DS18B20 + 4x LDR)");
  Serial.println("=======================================================");

  pinMode(PIN_LED_TEMP, OUTPUT);
  digitalWrite(PIN_LED_TEMP, LOW);

  pinMode(PIN_LDR_1, INPUT);
  pinMode(PIN_LDR_2, INPUT);
  pinMode(PIN_LDR_3, INPUT);
  pinMode(PIN_LDR_4, INPUT);
  analogReadResolution(12); // Résolution 12 bits (0..4095)

  // Initialisation asynchrone du DS18B20
  capteurClim.begin();
  capteurClim.setWaitForConversion(false);
  Serial.println("[DS18B20] Initialisé sur GPIO 15.");
  Serial.println("[LDR x4]  Configurées sur GPIO 35, 32, 33, 36 (logique directe).");

  // Connexion initiale au Wi-Fi
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("[Wi-Fi] Connexion à %s", WIFI_SSID);

  unsigned long debut = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - debut < 4000) {
    delay(200);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[Wi-Fi] Connecté ! IP : %s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("\n[Wi-Fi] Connexion différée en arrière-plan.");
  }
}

// ============================================================================
// 8. LOOP PRINCIPALE
// ============================================================================
void loop() {
  // 1. Lecture des 4 LDR (logique directe : lumière = valeur haute ~4000)
  int ldr1 = analogRead(PIN_LDR_1);
  int ldr2 = analogRead(PIN_LDR_2);
  int ldr3 = analogRead(PIN_LDR_3);
  int ldr4 = analogRead(PIN_LDR_4);

  // 2. Lecture asynchrone du DS18B20
  capteurClim.requestTemperatures();
  float tempBrute = capteurClim.getTempCByIndex(0);

  // 3. LED locale de confort thermique (GPIO 25)
  bool climAllumee = (tempBrute >= SEUIL_TEMP_MIN && tempBrute <= SEUIL_TEMP_MAX);
  digitalWrite(PIN_LED_TEMP, climAllumee ? HIGH : LOW);

  // 4. Envoi périodique vers le serveur Render
  if (millis() - dernierEnvoiMs >= INTERVALLE_ENVOI_MS) {
    dernierEnvoiMs = millis();
    verifierConnexionWiFi();
    envoyerTelemesures(tempBrute, ldr1, ldr2, ldr3, ldr4);
  }

  yield();
}
