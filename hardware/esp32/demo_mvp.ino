/* SmartOffice MVP: lecture brute et transmission des capteurs. */
#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

const char* WIFI_SSID = "WIFI_SSID";
const char* WIFI_PASSWORD = "WIFI_PASSWORD";
const char* URL_SERVEUR = "https://smartoffice-bf47.onrender.com/api/measurements";
const int PIN_DS18B20 = 15;
const int PINS_LDR[4] = {35, 32, 33, 36};
const int PIN_BATTERIE = 34;
const float R1_KOHM = 10.0f, R2_KOHM = 4.7f;
const float ADC_REF_V = 3.3f, ADC_MAX = 4095.0f;
const unsigned long PERIODE_MS = 1000;
OneWire oneWire(PIN_DS18B20);
DallasTemperature ds18b20(&oneWire);

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  analogSetPinAttenuation(PIN_BATTERIE, ADC_11db);
  ds18b20.begin();
  ds18b20.setResolution(10);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long debut = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - debut < 10000) delay(250);
  if (WiFi.status() != WL_CONNECTED) Serial.println("Erreur critique: Wi-Fi indisponible");
}

void loop() {
  unsigned long debut = millis();
  ds18b20.requestTemperatures();
  float temperature = ds18b20.getTempCByIndex(0);
  int ldr[4];
  for (int i = 0; i < 4; ++i) ldr[i] = analogRead(PINS_LDR[i]);
  float adcBatterie = analogRead(PIN_BATTERIE);
  float batterieV = (adcBatterie / ADC_MAX * ADC_REF_V) / (R2_KOHM / (R1_KOHM + R2_KOHM));
  if (WiFi.status() == WL_CONNECTED) {
    WiFiClientSecure client;
    client.setInsecure();
    HTTPClient http;
    if (http.begin(client, URL_SERVEUR)) {
      http.setConnectTimeout(500);
      http.setTimeout(700);
      http.addHeader("Content-Type", "text/plain");
      char payload[96], temp[16], batterie[16];
      if (temperature > -100.0f && temperature <= 125.0f) snprintf(temp, sizeof(temp), "%.2f", temperature);
      else snprintf(temp, sizeof(temp), "ERR");
      snprintf(batterie, sizeof(batterie), "%.3f", batterieV);
      snprintf(payload, sizeof(payload), "%s,%d,%d,%d,%d,%s", temp, ldr[0], ldr[1], ldr[2], ldr[3], batterie);
      int code = http.POST(payload);
      if (code < 0) Serial.printf("Erreur critique HTTP: %d\n", code);
      http.end();
    } else Serial.println("Erreur critique: initialisation HTTP impossible");
  } else {
    WiFi.reconnect();
  }
  while (millis() - debut < PERIODE_MS) delay(1);
}
