/*
 * SmartOffice - Firmware ESP32 multi-capteurs
 * CSV transmis : temp,ldr35,ldr32,ldr33,ldr36,batterie
 */

#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

const char* WIFI_SSID = "WIFI_SSID";
const char* WIFI_PASSWORD = "WIFI_PASSWORD";
const char* URL_SERVEUR = "https://smartoffice-bf47.onrender.com/api/measurements";

// Le delai de 10 s reduit les reveils radio et reste sous le timeout serveur (30 s).
const unsigned long INTERVALLE_ENVOI_MS = 10000;
const unsigned long INTERVALLE_LECTURE_MS = 1000;
const unsigned long INTERVALLE_CONVERSION_MS = 200; // DS18B20 configure en 10 bits
const unsigned long INTERVALLE_FLASH_BATTERIE_MS = 2000;
const unsigned long DUREE_FLASH_BATTERIE_MS = 150;

const int PIN_DS18B20 = 15;
const int PINS_LDR[4] = {35, 32, 33, 36};
const int PIN_BATTERIE = 34;
const int PIN_LED_TEMP = 25;
const int PIN_LED_LIGHT = 26;
const int PIN_LED_BATTERIE_FAIBLE = 27;
const int PIN_LED_BATTERIE_PLEINE = 14;

const int SEUIL_LDR = 250;
const float SEUIL_TEMP_MAX = 29.0f;
const float SEUIL_BATTERIE_FAIBLE_V = 3.40f;
const float SEUIL_BATTERIE_PLEINE_V = 4.10f;
// Pont diviseur : 10 kOhm entre batterie+ et GPIO34, 4,7 kOhm entre GPIO34 et GND.
const float R1_KOHM = 10.0f;
const float R2_KOHM = 4.7f;

OneWire oneWire(PIN_DS18B20);
DallasTemperature capteurClim(&oneWire);

int valeursLdr[4] = {0, 0, 0, 0};
int adcBatterie = 0;
float temperatureC = -127.0f;
float tensionBatterie = 0.0f;
unsigned long derniereLectureMs = 0;
unsigned long dernierEnvoiMs = 0;
unsigned long debutConversionMs = 0;
unsigned long dernierFlashBatterieMs = 0;
unsigned long debutFlashBatterieMs = 0;
bool conversionEnCours = false;
bool flashBatterieActif = false;
bool premiereTrame = true;

// true si au moins trois LDR depassent le seuil ADC calibre.
bool salleEclairee(const int lectures[4]) {
  int nombreEclaire = 0;
  for (int i = 0; i < 4; ++i) {
    if (lectures[i] > SEUIL_LDR) ++nombreEclaire;
  }
  return nombreEclaire >= 3;
}

void lireBatterie() {
  adcBatterie = analogRead(PIN_BATTERIE);
  const float tensionBroche = (adcBatterie / 4095.0f) * 3.3f;
  const float rapportPont = R2_KOHM / (R1_KOHM + R2_KOHM);
  tensionBatterie = tensionBroche / rapportPont;
}

void actualiserLedsBatterie(unsigned long maintenant) {
  const bool batteriePleine = tensionBatterie > SEUIL_BATTERIE_PLEINE_V;
  const bool batterieFaible = tensionBatterie < SEUIL_BATTERIE_FAIBLE_V;
  digitalWrite(PIN_LED_BATTERIE_PLEINE, batteriePleine ? HIGH : LOW);

  if (!batterieFaible) {
    flashBatterieActif = false;
    digitalWrite(PIN_LED_BATTERIE_FAIBLE, LOW);
    return;
  }

  if (flashBatterieActif && maintenant - debutFlashBatterieMs >= DUREE_FLASH_BATTERIE_MS) {
    flashBatterieActif = false;
    digitalWrite(PIN_LED_BATTERIE_FAIBLE, LOW);
  }
  if (!flashBatterieActif && maintenant - dernierFlashBatterieMs >= INTERVALLE_FLASH_BATTERIE_MS) {
    dernierFlashBatterieMs = maintenant;
    debutFlashBatterieMs = maintenant;
    flashBatterieActif = true;
    digitalWrite(PIN_LED_BATTERIE_FAIBLE, HIGH);
  }
}

void envoyerTelemesures() {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClientSecure client;
  client.setInsecure(); // Prototype : prevoir un certificat racine pour un deploiement securise.
  HTTPClient http;
  if (!http.begin(client, URL_SERVEUR)) return;
  http.setTimeout(4000);
  http.addHeader("Content-Type", "text/plain");

  char strTemp[16];
  if (temperatureC <= -100.0f || temperatureC > 125.0f) {
    snprintf(strTemp, sizeof(strTemp), "ERR");
  } else {
    snprintf(strTemp, sizeof(strTemp), "%.1f", temperatureC);
  }

  char payload[80];
  snprintf(payload, sizeof(payload), "%s,%d,%d,%d,%d,%.2f",
           strTemp, valeursLdr[0], valeursLdr[1], valeursLdr[2], valeursLdr[3], tensionBatterie);
  const int codeHttp = http.POST(payload);
  Serial.printf("[HTTP] POST %s | code %d\n", payload, codeHttp);
  http.end();
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED_TEMP, OUTPUT);
  pinMode(PIN_LED_LIGHT, OUTPUT);
  pinMode(PIN_LED_BATTERIE_FAIBLE, OUTPUT);
  pinMode(PIN_LED_BATTERIE_PLEINE, OUTPUT);
  pinMode(PIN_BATTERIE, INPUT);
  for (int pin : PINS_LDR) pinMode(pin, INPUT);
  digitalWrite(PIN_LED_TEMP, LOW);
  digitalWrite(PIN_LED_LIGHT, LOW);
  digitalWrite(PIN_LED_BATTERIE_FAIBLE, LOW);
  digitalWrite(PIN_LED_BATTERIE_PLEINE, LOW);
  analogReadResolution(12);

  capteurClim.begin();
  capteurClim.setResolution(10); // Conversion plus courte et consommation de mesure reduite.
  capteurClim.setWaitForConversion(false);

  WiFi.mode(WIFI_STA);
  WiFi.setSleep(true); // Modem-sleep pendant les periodes sans trafic.
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.println("SmartOffice : connexion Wi-Fi en cours");
}

void loop() {
  const unsigned long maintenant = millis();

  if (maintenant - derniereLectureMs >= INTERVALLE_LECTURE_MS) {
    derniereLectureMs = maintenant;
    for (int i = 0; i < 4; ++i) valeursLdr[i] = analogRead(PINS_LDR[i]);
    lireBatterie();
    digitalWrite(PIN_LED_LIGHT, salleEclairee(valeursLdr) ? HIGH : LOW);
    const bool climAllumee = temperatureC > -100.0f && temperatureC <= SEUIL_TEMP_MAX;
    digitalWrite(PIN_LED_TEMP, climAllumee ? HIGH : LOW);
    if (!conversionEnCours) {
      capteurClim.requestTemperatures();
      debutConversionMs = maintenant;
      conversionEnCours = true;
    }
  }

  // La LED de faible batterie est actualisee a chaque tour pour tenir l'impulsion de 150 ms.
  actualiserLedsBatterie(maintenant);

  if (conversionEnCours && maintenant - debutConversionMs >= INTERVALLE_CONVERSION_MS) {
    temperatureC = capteurClim.getTempCByIndex(0);
    conversionEnCours = false;
  }

  if (premiereTrame || maintenant - dernierEnvoiMs >= INTERVALLE_ENVOI_MS) {
    premiereTrame = false;
    dernierEnvoiMs = maintenant;
    envoyerTelemesures();
  }
  yield();
}
