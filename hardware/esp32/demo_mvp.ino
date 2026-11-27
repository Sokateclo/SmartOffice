/**
 * ============================================================================
 * PROJET SMARTOFFICE — CODE DE DÉMONSTRATION MVP FINAL (1 SALLE)
 * ============================================================================
 * Fichier      : hardware/esp32/demo_mvp.ino
 * Périmètre    : 1 seule salle (Version MVP finale de démonstration)
 * Alimentation : Dispositif portatif alimenté par source externe 6V (4 piles x 1.5V sur la broche VIN)
 * 
 * Capteurs câblés :
 *  - Température : Sonde numérique DS18B20 sur GPIO 15 (Bus OneWire + pull-up 4.7 kΩ)
 *  - Lumière     : 1 Photorésistance (LDR) sur GPIO 35 (ADC1_CH7, logique directe)
 * 
 * Actionneurs locaux (2 LEDs) :
 *  - GPIO 25 : LED Température (ON si la température est maintenue sous 29°C : clim fonctionnelle)
 *  - GPIO 26 : LED Lumière (allumée si valeur ADC LDR > 1000 : pièce éclairée)
 * 
 * Format d'envoi HTTP POST (texte brut) : "temp,ldr" (ex: "31.5,3800")
 * ============================================================================
 */

#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

// ============================================================================
// 1. CONFIGURATION WI-FI & SERVEUR RENDER
// ============================================================================
const char* WIFI_SSID     = "WIFI_SSID";     // [À REMPLACER] SSID du réseau Wi-Fi
const char* WIFI_PASSWORD = "WIFI_PASSWORD"; // [À REMPLACER] Mot de passe Wi-Fi

const char* URL_SERVEUR   = "https://smartoffice-bf47.onrender.com/api/measurements";
const unsigned long INTERVALLE_ENVOI_MS = 1000;

// ============================================================================
// 2. AFFECTATION DES BROCHES (ESP32 DEVKIT)
// ============================================================================
const int PIN_DS18B20   = 15; // Sonde de température OneWire (+ pull-up 4.7 kΩ)
const int PIN_LDR       = 35; // Photorésistance LDR (ADC1_CH7 : LDR sur 3.3V, 10 kΩ au GND)

const int PIN_LED_TEMP  = 25; // LED locale Température (ON si <= 29.0 °C : clim fonctionnelle)
const int PIN_LED_LIGHT = 26; // LED locale Lumière (ON si ADC > 1000)

// ============================================================================
// 3. SEUILS MÉTIER VALIDÉS
// ============================================================================
const float SEUIL_TEMP_MAX   = 29.0f; // ON si la température est maintenue sous 29°C (clim fonctionnelle)
const int   SEUIL_LUMIERE_ON = 1000;  // Seuil LDR directe (ADC) : > 1000 -> ON

// ============================================================================
// 4. BUS ONEWIRE (DS18B20) & VARIABLES TEMPORELLES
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
    Serial.println("[Wi-Fi] Connexion perdue, reconnexion asynchrone...");
    WiFi.disconnect();
    WiFi.reconnect();
  }
}

// ============================================================================
// 6. ENVOI HTTP POST AU SERVEUR RENDER ("temp,ldr")
// ============================================================================
/**
 * Formate et envoie la trame CSV "temp,ldr" sans utiliser String.
 * Si la sonde DS18B20 renvoie -127°C (débranchée), transmet "ERR" pour temp.
 */
void envoyerTelemesures(float tempC, int adcLdr) {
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

  // Formatage de la température avec gestion de l'erreur -127 -> "ERR"
  char strTemp[16];
  if (tempC <= -100.0f || tempC > 125.0f) {
    snprintf(strTemp, sizeof(strTemp), "ERR");
  } else {
    snprintf(strTemp, sizeof(strTemp), "%.1f", tempC);
  }

  // Assemblage du payload CSV compact : "temp,ldr"
  char payload[32];
  snprintf(payload, sizeof(payload), "%s,%d", strTemp, adcLdr);

  int httpCode = http.POST(payload);
  if (httpCode > 0) {
    Serial.printf("[HTTP] Envoyé : %-14s | Code : %d\n", payload, httpCode);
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
  Serial.println("  SMARTOFFICE — DÉMO MVP FINAL (1 SALLE, ALIM 6V VIN)");
  Serial.println("=======================================================");

  pinMode(PIN_LED_TEMP, OUTPUT);
  pinMode(PIN_LED_LIGHT, OUTPUT);
  digitalWrite(PIN_LED_TEMP, LOW);
  digitalWrite(PIN_LED_LIGHT, LOW);

  pinMode(PIN_LDR, INPUT);
  analogReadResolution(12); // Résolution 12 bits (0..4095)

  // Initialisation asynchrone du DS18B20
  capteurClim.begin();
  capteurClim.setWaitForConversion(false);
  Serial.println("[DS18B20] Initialisé sur GPIO 15 (ON si <= 29.0°C).");
  Serial.println("[LDR]     Configurée sur GPIO 35 (seuil > 1000 ADC).");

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
  // 1. Lecture de la LDR sur GPIO 35 (logique directe : lumière => ADC > 1000)
  int adcLdr = analogRead(PIN_LDR);

  // 2. Lecture asynchrone du DS18B20 sur GPIO 15
  capteurClim.requestTemperatures();
  float tempBrute = capteurClim.getTempCByIndex(0);

  // 3. LEDs locales (Température sur GPIO 25, Lumière sur GPIO 26)
  // ON si la température est maintenue sous 29°C (clim fonctionnelle)
  bool climAllumee = (tempBrute > -100.0f && tempBrute <= SEUIL_TEMP_MAX);
  digitalWrite(PIN_LED_TEMP, climAllumee ? HIGH : LOW);

  bool lumiereAllumee = (adcLdr > SEUIL_LUMIERE_ON);
  digitalWrite(PIN_LED_LIGHT, lumiereAllumee ? HIGH : LOW);

  // 4. Envoi périodique vers le serveur Render
  if (millis() - dernierEnvoiMs >= INTERVALLE_ENVOI_MS) {
    dernierEnvoiMs = millis();
    verifierConnexionWiFi();
    envoyerTelemesures(tempBrute, adcLdr);
  }

  yield();
}
