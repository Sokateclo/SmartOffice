/* SmartOffice: acquisition locale, pilotage autonome et transfert des mesures. */

#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <freertos/semphr.h>
#include <string.h>

const char* WIFI_SSID = "WIFI_SSID";
const char* WIFI_PASSWORD = "WIFI_PASSWORD";
const char* URL_MESURES = "https://smartoffice-bf47.onrender.com/api/measurements";
const char* URL_LOGS = "https://smartoffice-bf47.onrender.com/api/logs";

const unsigned long INTERVALLE_ENVOI_MS = 1000;
const unsigned long INTERVALLE_LECTURE_MS = 1000;
const unsigned long INTERVALLE_CONVERSION_MS = 200;
const unsigned long INTERVALLE_RECONNEXION_MS = 10000;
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

const float SEUIL_TEMP_CLIM_ON_C = 29.0f;
const int SEUIL_LDR_ON_ADC = 250;
const float R1_KOHM = 10.0f;
const float R2_KOHM = 4.7f;
const float ADC_REF_V = 3.3f;
const float ADC_MAX = 4095.0f;
const float BATTERIE_PCT_MIN_V = 3.3f;
const float BATTERIE_PCT_MAX_V = 4.2f;
const float BATTERIE_MIN_VALID_V = 2.5f;
const float BATTERIE_MAX_VALID_V = 4.25f;

OneWire oneWire(PIN_DS18B20);
DallasTemperature capteurClim(&oneWire);

enum EtatBatterie : uint8_t {
  BATTERIE_INCONNUE,
  BATTERIE_FAIBLE,
  BATTERIE_OK,
  BATTERIE_PLEINE
};

struct MesureLocale {
  float temperatureC;
  int ldr[4];
  int batterieADC;
  float batterieV;
  float batteriePct;
  bool temperatureValide;
  bool batterieValide;
  bool climOn;
  bool lumiereOn;
  uint8_t ldrActives;
  EtatBatterie etatBatterie;
  uint32_t sequence;
};

struct EntreeLog {
  char level[8];
  char event[32];
  char details[72];
  uint32_t sequence;
};

const int CAPACITE_LOGS = 12;
EntreeLog fileLogs[CAPACITE_LOGS];
int indexLogDebut = 0;
int nombreLogs = 0;
uint32_t prochaineSequenceLog = 1;
SemaphoreHandle_t mutexLogs = nullptr;
TaskHandle_t handleTacheReseau = nullptr;

MesureLocale mesureCourante = {};
MesureLocale travailLocal = {};
portMUX_TYPE mutexMesure = portMUX_INITIALIZER_UNLOCKED;

unsigned long derniereLectureMs = 0;
unsigned long derniereEtatMs = 0;
unsigned long dernierEssaiWifiMs = 0;
unsigned long debutConversionMs = 0;
unsigned long dernierFlashMs = 0;
unsigned long debutFlashMs = 0;
bool conversionEnCours = false;
bool flashActif = false;
bool premiereLecture = true;
bool premiereMesure = true;
wl_status_t dernierStatutWifi = WL_IDLE_STATUS;

void enregistrerLog(const char* level, const char* event, const char* details) {
  Serial.printf("[ESP32][%s] %s | %s\n", level, event, details);
  if (mutexLogs == nullptr || xSemaphoreTake(mutexLogs, pdMS_TO_TICKS(20)) != pdTRUE) return;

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
  fileLogs[index].sequence = prochaineSequenceLog++;
  xSemaphoreGive(mutexLogs);
}

MesureLocale copieMesureCourante() {
  MesureLocale copie;
  portENTER_CRITICAL(&mutexMesure);
  copie = mesureCourante;
  portEXIT_CRITICAL(&mutexMesure);
  return copie;
}

void actualiserLedBatterie(unsigned long maintenant, EtatBatterie etat) {
  digitalWrite(PIN_LED_BATTERIE_PLEINE, etat == BATTERIE_PLEINE ? HIGH : LOW);

  if (etat != BATTERIE_FAIBLE) {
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

int lireBatterieADC() {
  uint32_t somme = 0;
  const int NB_ECHANTILLONS = 16;
  for (int i = 0; i < NB_ECHANTILLONS; ++i) {
    somme += analogRead(PIN_BATTERIE);
  }
  return static_cast<int>((somme + NB_ECHANTILLONS / 2) / NB_ECHANTILLONS);
}

void calculerEtAppliquerEtats(MesureLocale& mesure) {
  mesure.temperatureValide = isfinite(mesure.temperatureC) &&
      mesure.temperatureC > -100.0f && mesure.temperatureC <= 125.0f;
  mesure.climOn = mesure.temperatureValide && mesure.temperatureC <= SEUIL_TEMP_CLIM_ON_C;

  mesure.ldrActives = 0;
  for (int i = 0; i < 4; ++i) {
    if (mesure.ldr[i] > SEUIL_LDR_ON_ADC) ++mesure.ldrActives;
  }
  mesure.lumiereOn = mesure.ldrActives >= 3;

  const float rapportPont = R2_KOHM / (R1_KOHM + R2_KOHM);
  const float tensionAuGPIO = (mesure.batterieADC / ADC_MAX) * ADC_REF_V;
  mesure.batterieV = tensionAuGPIO / rapportPont;
  mesure.batterieValide = isfinite(mesure.batterieV) &&
      mesure.batterieV >= BATTERIE_MIN_VALID_V && mesure.batterieV <= BATTERIE_MAX_VALID_V;

  if (!mesure.batterieValide) {
    mesure.batteriePct = -1.0f;
    mesure.etatBatterie = BATTERIE_INCONNUE;
  } else {
    mesure.batteriePct = (mesure.batterieV - BATTERIE_PCT_MIN_V) * 100.0f /
        (BATTERIE_PCT_MAX_V - BATTERIE_PCT_MIN_V);
    mesure.batteriePct = constrain(mesure.batteriePct, 0.0f, 100.0f);
    if (mesure.batterieV < 3.4f) mesure.etatBatterie = BATTERIE_FAIBLE;
    else if (mesure.batterieV > 4.1f) mesure.etatBatterie = BATTERIE_PLEINE;
    else mesure.etatBatterie = BATTERIE_OK;
  }

  digitalWrite(PIN_LED_TEMP, mesure.climOn ? HIGH : LOW);
  digitalWrite(PIN_LED_LIGHT, mesure.lumiereOn ? HIGH : LOW);
  actualiserLedBatterie(millis(), mesure.etatBatterie);
}

const char* texteEtatBatterie(EtatBatterie etat) {
  switch (etat) {
    case BATTERIE_FAIBLE: return "FAIBLE";
    case BATTERIE_OK: return "OK";
    case BATTERIE_PLEINE: return "FULL";
    default: return "INCONNUE";
  }
}

void envoyerMesureAuServeur(const MesureLocale& mesure) {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  if (!http.begin(client, URL_MESURES)) {
    enregistrerLog("error", "http_begin_failed", "measurements");
    return;
  }

  http.setTimeout(2500);
  http.addHeader("Content-Type", "text/plain");
  char temperature[16];
  char batterie[16];
  if (mesure.temperatureValide) snprintf(temperature, sizeof(temperature), "%.2f", mesure.temperatureC);
  else snprintf(temperature, sizeof(temperature), "ERR");
  if (mesure.batterieValide) {
    const int batteriePct = static_cast<int>(lroundf(mesure.batteriePct));
    snprintf(batterie, sizeof(batterie), "%d", batteriePct);
  } else snprintf(batterie, sizeof(batterie), "ERR");

  char payload[96];
  snprintf(payload, sizeof(payload), "%s,%d,%d,%d,%d,%s",
           temperature, mesure.ldr[0], mesure.ldr[1], mesure.ldr[2], mesure.ldr[3], batterie);
  const int code = http.POST(payload);
  Serial.printf("[ESP32][HTTP] payload=%s code=%d\n", payload, code);
  if (code != 201) {
    char details[40];
    snprintf(details, sizeof(details), "http_code=%d", code);
    enregistrerLog("warn", "measurement_post_failed", details);
  }
  http.end();
}

void envoyerLogsEnAttente() {
  if (WiFi.status() != WL_CONNECTED || mutexLogs == nullptr) return;
  if (xSemaphoreTake(mutexLogs, pdMS_TO_TICKS(50)) != pdTRUE) return;
  if (nombreLogs == 0) {
    xSemaphoreGive(mutexLogs);
    return;
  }

  char payload[1800] = "[";
  size_t longueur = 1;
  int nombreCopie = 0;
  uint32_t derniereSequenceCopiee = 0;
  for (int i = 0; i < nombreLogs; ++i) {
    const int index = (indexLogDebut + i) % CAPACITE_LOGS;
    char entree[180];
    snprintf(entree, sizeof(entree), "%s{\"source\":\"esp32\",\"level\":\"%s\",\"event\":\"%s\",\"details\":\"%s\"}",
             i == 0 ? "" : ",", fileLogs[index].level, fileLogs[index].event, fileLogs[index].details);
    const size_t taille = strlen(entree);
    if (longueur + taille + 2 >= sizeof(payload)) break;
    memcpy(payload + longueur, entree, taille);
    longueur += taille;
    ++nombreCopie;
    derniereSequenceCopiee = fileLogs[index].sequence;
  }
  payload[longueur++] = ']';
  payload[longueur] = '\0';
  xSemaphoreGive(mutexLogs);
  if (nombreCopie == 0) return;

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  if (!http.begin(client, URL_LOGS)) return;
  http.setTimeout(2500);
  http.addHeader("Content-Type", "application/json");
  const int code = http.POST(payload);
  http.end();

  if (code >= 200 && code < 300 && xSemaphoreTake(mutexLogs, pdMS_TO_TICKS(50)) == pdTRUE) {
    while (nombreLogs > 0 && fileLogs[indexLogDebut].sequence <= derniereSequenceCopiee) {
      indexLogDebut = (indexLogDebut + 1) % CAPACITE_LOGS;
      --nombreLogs;
    }
    xSemaphoreGive(mutexLogs);
  }
}

void executerTacheReseau(void* parametre) {
  (void)parametre;
  uint32_t derniereMesureEnvoyee = 0;
  unsigned long dernierEssaiLogs = 0;
  unsigned long prochainEnvoiMs = 0;
  for (;;) {
    ulTaskNotifyTake(pdTRUE, pdMS_TO_TICKS(1000));
    const unsigned long maintenant = millis();
    if (WiFi.status() != WL_CONNECTED) {
      if (maintenant - dernierEssaiWifiMs >= INTERVALLE_RECONNEXION_MS) {
        dernierEssaiWifiMs = maintenant;
        WiFi.reconnect();
      }
      continue;
    }

    if (maintenant >= prochainEnvoiMs) {
      const MesureLocale mesure = copieMesureCourante();
      if (mesure.sequence != 0 && mesure.sequence != derniereMesureEnvoyee) {
        prochainEnvoiMs = millis() + INTERVALLE_ENVOI_MS;
        envoyerMesureAuServeur(mesure);
        derniereMesureEnvoyee = mesure.sequence;
      }
    }

    if (millis() - dernierEssaiLogs >= INTERVALLE_LOGS_MS) {
      dernierEssaiLogs = millis();
      envoyerLogsEnAttente();
    }
  }
}

void setup() {
  Serial.begin(115200);
  mutexLogs = xSemaphoreCreateMutex();

  pinMode(PIN_LED_TEMP, OUTPUT);
  pinMode(PIN_LED_LIGHT, OUTPUT);
  pinMode(PIN_LED_BATTERIE_FAIBLE, OUTPUT);
  pinMode(PIN_LED_BATTERIE_PLEINE, OUTPUT);
  for (int pin : PINS_LDR) pinMode(pin, INPUT);
  pinMode(PIN_BATTERIE, INPUT);
  digitalWrite(PIN_LED_TEMP, LOW);
  digitalWrite(PIN_LED_LIGHT, LOW);
  digitalWrite(PIN_LED_BATTERIE_FAIBLE, LOW);
  digitalWrite(PIN_LED_BATTERIE_PLEINE, LOW);
  analogReadResolution(12);
  analogSetPinAttenuation(PIN_BATTERIE, ADC_11db);

  capteurClim.begin();
  capteurClim.setResolution(10);
  capteurClim.setWaitForConversion(false);

  WiFi.mode(WIFI_STA);
  WiFi.setSleep(true);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  enregistrerLog("info", "boot", "local_control_started");

  const BaseType_t cree = xTaskCreatePinnedToCore(
      executerTacheReseau, "smartoffice_net", 8192, nullptr, 1, &handleTacheReseau, 0);
  if (cree != pdPASS) {
    handleTacheReseau = nullptr;
    enregistrerLog("error", "network_task_failed", "local_control_continues");
  }
}

void loop() {
  const unsigned long maintenant = millis();
  const wl_status_t statutWifi = WiFi.status();
  if (statutWifi != dernierStatutWifi) {
    dernierStatutWifi = statutWifi;
    enregistrerLog(statutWifi == WL_CONNECTED ? "info" : "warn",
                   "wifi_state_changed", statutWifi == WL_CONNECTED ? "connected" : "offline_local_mode");
  }

  if (premiereLecture || maintenant - derniereLectureMs >= INTERVALLE_LECTURE_MS) {
    premiereLecture = false;
    derniereLectureMs = maintenant;
    for (int i = 0; i < 4; ++i) travailLocal.ldr[i] = analogRead(PINS_LDR[i]);
    travailLocal.batterieADC = lireBatterieADC();
    if (!conversionEnCours) {
      capteurClim.requestTemperatures();
      debutConversionMs = maintenant;
      conversionEnCours = true;
    }
  }

  if (conversionEnCours && maintenant - debutConversionMs >= INTERVALLE_CONVERSION_MS) {
    travailLocal.temperatureC = capteurClim.getTempCByIndex(0);
    conversionEnCours = false;
  }

  actualiserLedBatterie(maintenant, travailLocal.etatBatterie);
  if (premiereMesure || maintenant - derniereEtatMs >= INTERVALLE_LECTURE_MS) {
    premiereMesure = false;
    derniereEtatMs = maintenant;
    calculerEtAppliquerEtats(travailLocal);
    ++travailLocal.sequence;

    Serial.printf("[ESP32][RAW] tempC=%.2f ldr35=%d ldr32=%d ldr33=%d ldr36=%d batteryADC=%d ",
                  travailLocal.temperatureC, travailLocal.ldr[0], travailLocal.ldr[1],
                  travailLocal.ldr[2], travailLocal.ldr[3], travailLocal.batterieADC);
    if (travailLocal.batterieValide) {
      Serial.printf("batteryV=%.3f batteryPct=%.0f%%\n", travailLocal.batterieV, travailLocal.batteriePct);
    } else {
      Serial.println("batteryV=ERR batteryPct=ERR");
    }
    Serial.printf("[ESP32][STATE] CLIM=%s;LIGHT=%s(%u/4);BATTERY=%s\n",
                  travailLocal.temperatureValide ? (travailLocal.climOn ? "ON" : "OFF") : "INCONNU",
                  travailLocal.lumiereOn ? "ON" : "OFF", travailLocal.ldrActives,
                  texteEtatBatterie(travailLocal.etatBatterie));

    portENTER_CRITICAL(&mutexMesure);
    mesureCourante = travailLocal;
    portEXIT_CRITICAL(&mutexMesure);
    if (handleTacheReseau != nullptr) xTaskNotifyGive(handleTacheReseau);
  }
  yield();
}
