/*
 * Titre : SmartOffice - Firmware ESP32 MVP (1 salle)
 * Description : Lecture DS18B20 (GPIO 15), LDR (GPIO 35), batterie (GPIO 34), LEDs et CSV.
 * Auteur : SONOUNAMETO Kafui Ted-Clovis (BFT GROUP)
 */

#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

// Configuration Wi-Fi et serveur Render
const char* WIFI_SSID     = "WIFI_SSID";
const char* WIFI_PASSWORD = "WIFI_PASSWORD";
const char* URL_SERVEUR   = "https://smartoffice-bf47.onrender.com/api/measurements";
const unsigned long INTERVALLE_ENVOI_MS = 1000;

// Affectation des broches ESP32 DevKit
const int PIN_DS18B20   = 15;
const int PIN_LDR       = 35;
const int PIN_BATTERIE  = 34;
const int PIN_LED_TEMP  = 25;
const int PIN_LED_LIGHT = 26;
const int PIN_LED_BATTERIE = 27;

// Pont batterie a recabler avant utilisation : 10 kOhm en haut, 4.7 kOhm en bas.
// R1 : batterie+ -> GPIO 34 ; R2 : GPIO 34 -> GND.
const float R1_KOHM = 10.0f;
const float R2_KOHM = 4.7f;
const float SEUIL_BATTERIE_FAIBLE_V = 3.4f;
const float TENSION_BATTERIE_MIN_V = 2.0f;
const unsigned long INTERVALLE_FLASH_BATTERIE_MS = 2000;
const unsigned long DUREE_FLASH_BATTERIE_MS = 150;

// Seuils metier (clim ON si <= 29.0 C, lumiere ON si ADC > 1000)
const float SEUIL_TEMP_MAX   = 29.0f;
const int   SEUIL_LUMIERE_ON = 1000;

// Bus OneWire et compteurs temporels non bloquants
OneWire oneWire(PIN_DS18B20);
DallasTemperature capteurClim(&oneWire);
unsigned long dernierEnvoiMs = 0;
unsigned long dernierEssaiWiFiMs = 0;
unsigned long dernierFlashBatterieMs = 0;
unsigned long debutFlashBatterieMs = 0;
bool flashBatterieActif = false;

// Produit une impulsion courte toutes les 2 secondes sans bloquer loop().
void actualiserAlerteBatterie(bool batterieFaible) {
  const unsigned long maintenant = millis();

  if (!batterieFaible) {
    flashBatterieActif = false;
    digitalWrite(PIN_LED_BATTERIE, LOW);
    return;
  }

  if (flashBatterieActif && maintenant - debutFlashBatterieMs >= DUREE_FLASH_BATTERIE_MS) {
    flashBatterieActif = false;
    digitalWrite(PIN_LED_BATTERIE, LOW);
  }

  if (!flashBatterieActif && maintenant - dernierFlashBatterieMs >= INTERVALLE_FLASH_BATTERIE_MS) {
    dernierFlashBatterieMs = maintenant;
    debutFlashBatterieMs = maintenant;
    flashBatterieActif = true;
    digitalWrite(PIN_LED_BATTERIE, HIGH);
  }
}

// Reconnexion Wi-Fi asynchrone toutes les 10 secondes
void verifierConnexionWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  if (millis() - dernierEssaiWiFiMs >= 10000) {
    dernierEssaiWiFiMs = millis();
    Serial.println("[Wi-Fi] Reconnexion asynchrone...");
    WiFi.disconnect();
    WiFi.reconnect();
  }
}

// Formate et envoie la trame CSV "temp,ldr,batterie" sans allocation String
void envoyerTelemesures(float tempC, int adcLdr, float tensionBat) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[HTTP] Envoi ignore : Wi-Fi non connecte.");
    return;
  }

  WiFiClientSecure client;
  client.setInsecure(); // Compromis prototype sans certificat racine

  HTTPClient http;
  if (!http.begin(client, URL_SERVEUR)) {
    Serial.println("[HTTP] Initialisation impossible.");
    return;
  }

  http.setTimeout(4000);
  http.addHeader("Content-Type", "text/plain");

  // Conversion de la valeur sentinelle -127 en "ERR"
  char strTemp[16];
  if (tempC <= -100.0f || tempC > 125.0f) {
    snprintf(strTemp, sizeof(strTemp), "ERR");
  } else {
    snprintf(strTemp, sizeof(strTemp), "%.1f", tempC);
  }

  char payload[50];
  snprintf(payload, sizeof(payload), "%s,%d,%.2f", strTemp, adcLdr, tensionBat);

  int httpCode = http.POST(payload);
  if (httpCode > 0) {
    Serial.printf("[HTTP] Envoye : %-14s | Code : %d\n", payload, httpCode);
  } else {
    Serial.printf("[HTTP] Erreur POST : %s (code %d)\n", http.errorToString(httpCode).c_str(), httpCode);
  }

  http.end();
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\nSMARTOFFICE - DEMO MVP (1 SALLE, ALIM 6V VIN)");

  pinMode(PIN_LED_TEMP, OUTPUT);
  pinMode(PIN_LED_LIGHT, OUTPUT);
  pinMode(PIN_LED_BATTERIE, OUTPUT);
  digitalWrite(PIN_LED_TEMP, LOW);
  digitalWrite(PIN_LED_LIGHT, LOW);
  digitalWrite(PIN_LED_BATTERIE, LOW);

  pinMode(PIN_LDR, INPUT);
  pinMode(PIN_BATTERIE, INPUT);
  analogReadResolution(12);

  // Lecture asynchrone du DS18B20 pour ne pas bloquer loop()
  capteurClim.begin();
  capteurClim.setWaitForConversion(false);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("[Wi-Fi] Connexion a %s", WIFI_SSID);

  unsigned long debut = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - debut < 4000) {
    delay(200);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[Wi-Fi] Connecte ! IP : %s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("\n[Wi-Fi] Connexion differee en arriere-plan.");
  }
}

void loop() {
  // Lecture des capteurs (LDR en logique directe, DS18B20 asynchrone)
  int adcLdr = analogRead(PIN_LDR);
  capteurClim.requestTemperatures();
  float tempBrute = capteurClim.getTempCByIndex(0);

  // Mise a jour immediate des LEDs locales
  bool climAllumee = (tempBrute > -100.0f && tempBrute <= SEUIL_TEMP_MAX);

  // Mesure de la batterie via le pont diviseur externe.
  int adcBatterie = analogRead(PIN_BATTERIE);
  float tensionLue = (adcBatterie / 4095.0f) * 3.3f;
  float rapportPont = R2_KOHM / (R1_KOHM + R2_KOHM);
  float tensionBatterie = tensionLue / rapportPont;

  // L'alerte batterie utilise sa LED dédiée et ne masque pas l'état de température.
  bool batterieFaible = tensionBatterie < SEUIL_BATTERIE_FAIBLE_V &&
                         tensionBatterie > TENSION_BATTERIE_MIN_V;
  digitalWrite(PIN_LED_TEMP, climAllumee ? HIGH : LOW);
  actualiserAlerteBatterie(batterieFaible);

  bool lumiereAllumee = (adcLdr > SEUIL_LUMIERE_ON);
  digitalWrite(PIN_LED_LIGHT, lumiereAllumee ? HIGH : LOW);

  // Envoi periodique vers le serveur Render
  if (millis() - dernierEnvoiMs >= INTERVALLE_ENVOI_MS) {
    dernierEnvoiMs = millis();
    Serial.printf("[Batterie] %.2f V%s\n", tensionBatterie,
                  batterieFaible ? " (faible)" : "");
    verifierConnexionWiFi();
    envoyerTelemesures(tempBrute, adcLdr, tensionBatterie);
  }

  yield();
}
