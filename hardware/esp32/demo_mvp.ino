/* SmartOffice: acquisition des capteurs, transfert brut et journal serie. */

#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <string.h>

const char* WIFI_SSID = "WIFI_SSID";
const char* WIFI_PASSWORD = "WIFI_PASSWORD";
const char* URL_MESURES = "https://smartoffice-bf47.onrender.com/api/measurements";
const char* URL_LOGS = "https://smartoffice-bf47.onrender.com/api/logs";

const unsigned long INTERVALLE_ENVOI_MS = 10000;
const unsigned long INTERVALLE_LECTURE_MS = 1000;
const unsigned long INTERVALLE_CONVERSION_MS = 200;
const unsigned long INTERVALLE_LOGS_MS = 30000;
const unsigned long INTERVALLE_FLASH_MS = 2000;
const unsigned long DUREE_FLASH_MS = 150;

const int PIN_DS18B20 = 15;
const int PINS_LDR[4] = {35, 32, 33, 36};
const int PIN_BATTERIE = 34;
const int PIN_LED_TEMP = 25;
const int PIN_LED_LIGHT = 26;
const int PIN_LED_BATTERIE_FAIBLE = 27;
const int PIN_LED_BATTERIE_PLEINE = 14;

OneWire oneWire(PIN_DS18B20);
DallasTemperature capteurClim(&oneWire);

struct EntreeLog {
  char level[8];
  char event[32];
  char details[72];
};

const int CAPACITE_LOGS = 12;
EntreeLog fileLogs[CAPACITE_LOGS];
int indexLogDebut = 0;
int nombreLogs = 0;
int valeursLdr[4] = {0, 0, 0, 0};
int adcBatterie = 0;
float temperatureC = -127.0f;
unsigned long derniereLectureMs = 0;
unsigned long dernierEnvoiMs = 0;
unsigned long derniereTentativeLogsMs = 0;
unsigned long debutConversionMs = 0;
unsigned long dernierFlashMs = 0;
unsigned long debutFlashMs = 0;
bool conversionEnCours = false;
bool batterieFaibleServeur = false;
bool batteriePleineServeur = false;
bool flashActif = false;
bool premiereTrame = true;
wl_status_t dernierStatutWifi = WL_IDLE_STATUS;

void enregistrerLog(const char* level, const char* event, const char* details) {
  Serial.printf("[ESP32][%s] %s | %s\n", level, event, details);
  int index;
  if (nombreLogs < CAPACITE_LOGS) {
    index = (indexLogDebut + nombreLogs) % CAPACITE_LOGS;
    ++nombreLogs;
  } else {
    index = indexLogDebut;
    indexLogDebut = (indexLogDebut + 1) % CAPACITE_LOGS;
  }
  snprintf(fileLogs[index].level, sizeof(fileLogs[index].level), "%s", level);
  snprintf(fileLogs[index].event, sizeof(fileLogs[index].event), "%s", event);
  snprintf(fileLogs[index].details, sizeof(fileLogs[index].details), "%s", details);
}

void envoyerLogsEnAttente(unsigned long maintenant) {
  if (nombreLogs == 0 || WiFi.status() != WL_CONNECTED ||
      maintenant - derniereTentativeLogsMs < INTERVALLE_LOGS_MS) return;
  derniereTentativeLogsMs = maintenant;

  char payload[1800] = "[";
  size_t longueur = 1;
  for (int i = 0; i < nombreLogs; ++i) {
    const int index = (indexLogDebut + i) % CAPACITE_LOGS;
    char entree[180];
    snprintf(entree, sizeof(entree), "%s{\"source\":\"esp32\",\"level\":\"%s\",\"event\":\"%s\",\"details\":\"%s\"}",
             i == 0 ? "" : ",", fileLogs[index].level, fileLogs[index].event, fileLogs[index].details);
    const size_t taille = strlen(entree);
    if (longueur + taille + 2 >= sizeof(payload)) break;
    memcpy(payload + longueur, entree, taille);
    longueur += taille;
  }
  payload[longueur++] = ']';
  payload[longueur] = '\0';

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  if (!http.begin(client, URL_LOGS)) return;
  http.setTimeout(3000);
  http.addHeader("Content-Type", "application/json");
  const int code = http.POST(payload);
  http.end();
  if (code >= 200 && code < 300) {
    indexLogDebut = 0;
    nombreLogs = 0;
  } else {
    Serial.printf("[ESP32][WARN] log_upload_failed | http=%d\n", code);
  }
}

void actualiserLedBatterie(unsigned long maintenant) {
  digitalWrite(PIN_LED_BATTERIE_PLEINE, batteriePleineServeur ? HIGH : LOW);
  if (!batterieFaibleServeur) {
    flashActif = false;
    digitalWrite(PIN_LED_BATTERIE_FAIBLE, LOW);
    return;
  }
  if (flashActif && maintenant - debutFlashMs >= DUREE_FLASH_MS) {
    flashActif = false;
    digitalWrite(PIN_LED_BATTERIE_FAIBLE, LOW);
  }
  if (!flashActif && maintenant - dernierFlashMs >= INTERVALLE_FLASH_MS) {
    dernierFlashMs = maintenant;
    debutFlashMs = maintenant;
    flashActif = true;
    digitalWrite(PIN_LED_BATTERIE_FAIBLE, HIGH);
  }
}

void appliquerEtatsServeur(const String& reponse) {
  // Les seuils et la decision sont calcules par le serveur; ici, on applique ses etats.
  const bool climOn = reponse.indexOf("CLIM=ON") >= 0;
  const bool lumiereOn = reponse.indexOf("LIGHT=ON") >= 0;
  batterieFaibleServeur = reponse.indexOf("BATTERY=FAIBLE") >= 0;
  batteriePleineServeur = reponse.indexOf("BATTERY=FULL") >= 0;
  digitalWrite(PIN_LED_TEMP, climOn ? HIGH : LOW);
  digitalWrite(PIN_LED_LIGHT, lumiereOn ? HIGH : LOW);
  Serial.printf("[ESP32][STATE] %s\n", reponse.c_str());
}

void envoyerTelemesures() {
  if (WiFi.status() != WL_CONNECTED) {
    enregistrerLog("warn", "measurement_skipped", "wifi_disconnected");
    return;
  }

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  if (!http.begin(client, URL_MESURES)) {
    enregistrerLog("error", "http_begin_failed", "measurements");
    return;
  }
  http.setTimeout(4000);
  http.addHeader("Content-Type", "text/plain");

  char rawTemp[20];
  snprintf(rawTemp, sizeof(rawTemp), "%.2f", temperatureC);
  char payload[80];
  snprintf(payload, sizeof(payload), "%s,%d,%d,%d,%d,%d",
           rawTemp, valeursLdr[0], valeursLdr[1], valeursLdr[2], valeursLdr[3], adcBatterie);

  const int code = http.POST(payload);
  const String reponse = code > 0 ? http.getString() : String("");
  Serial.printf("[ESP32][RAW] tempC=%s ldr35=%d ldr32=%d ldr33=%d ldr36=%d batteryADC=%d http=%d\n",
                rawTemp, valeursLdr[0], valeursLdr[1], valeursLdr[2], valeursLdr[3], adcBatterie, code);
  if (code == 201) {
    appliquerEtatsServeur(reponse);
  } else {
    char detail[72];
    snprintf(detail, sizeof(detail), "http_code=%d", code);
    enregistrerLog("error", "measurement_post_failed", detail);
  }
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
  capteurClim.setResolution(10);
  capteurClim.setWaitForConversion(false);

  WiFi.mode(WIFI_STA);
  WiFi.setSleep(true);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  enregistrerLog("info", "boot", "sensor_gateway_started");
}

void loop() {
  const unsigned long maintenant = millis();
  const wl_status_t statutWifi = WiFi.status();
  if (statutWifi != dernierStatutWifi) {
    dernierStatutWifi = statutWifi;
    if (statutWifi == WL_CONNECTED) {
      enregistrerLog("info", "wifi_connected", "station_online");
    } else {
      char details[32];
      snprintf(details, sizeof(details), "wifi_status=%d", static_cast<int>(statutWifi));
      enregistrerLog("warn", "wifi_state_changed", details);
    }
  }

  if (maintenant - derniereLectureMs >= INTERVALLE_LECTURE_MS) {
    derniereLectureMs = maintenant;
    for (int i = 0; i < 4; ++i) valeursLdr[i] = analogRead(PINS_LDR[i]);
    adcBatterie = analogRead(PIN_BATTERIE);
    if (!conversionEnCours) {
      capteurClim.requestTemperatures();
      debutConversionMs = maintenant;
      conversionEnCours = true;
    }
  }

  if (conversionEnCours && maintenant - debutConversionMs >= INTERVALLE_CONVERSION_MS) {
    temperatureC = capteurClim.getTempCByIndex(0);
    conversionEnCours = false;
  }

  actualiserLedBatterie(maintenant);
  if (premiereTrame || maintenant - dernierEnvoiMs >= INTERVALLE_ENVOI_MS) {
    premiereTrame = false;
    dernierEnvoiMs = maintenant;
    envoyerTelemesures();
  }
  envoyerLogsEnAttente(maintenant);
  yield();
}
