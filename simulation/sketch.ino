// SmartOffice V1 - simulation Wokwi
// 3 entrées analogiques :
//   PIN_FAN   (34) potentiomètre  -> courant ventilateur
//   PIN_LIGHT (35) photorésistance -> lumière lampe
//   PIN_TEMP  (32) NTC             -> température soufflage clim

#define PIN_FAN   34
#define PIN_LIGHT 35
#define PIN_TEMP  32

// Seuils provisoires, à calibrer sur les résultats expérimentaux
const int   FAN_ON_ADC     = 400;    // 0..4095
const int   LIGHT_ON_ADC   = 1500;
const float TEMP_COOLING_C = 18.0f;

const int N = 8;
int bufFan[N], bufLight[N], bufTemp[N];
int idx = 0;

int average(int *buf) {
  long s = 0;
  for (int i = 0; i < N; i++) s += buf[i];
  return (int)(s / N);
}

const char* stateFan(int adc)   { return adc > FAN_ON_ADC   ? "ON" : "OFF"; }
const char* stateLight(int adc) { return adc > LIGHT_ON_ADC ? "ON" : "OFF"; }
const char* stateTemp(float t)  {
  return (t < TEMP_COOLING_C) ? "COOLING_DETECTED" : "OFF";
}

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("{\"boot\":\"SmartOffice V1\"}");
}

void loop() {
  bufFan[idx]   = analogRead(PIN_FAN);
  bufLight[idx] = analogRead(PIN_LIGHT);
  bufTemp[idx]  = analogRead(PIN_TEMP);
  idx = (idx + 1) % N;

  int fFan   = average(bufFan);
  int fLight = average(bufLight);
  int fTemp  = average(bufTemp);

  // Conversion NTC provisoire (linéaire) - à remplacer par Steinhart-Hart
  float tempC = (fTemp / 4095.0f) * 70.0f - 10.0f;

  Serial.printf(
    "{\"ts\":%lu,"
    "\"fan\":{\"adc\":%d,\"state\":\"%s\"},"
    "\"light\":{\"adc\":%d,\"state\":\"%s\"},"
    "\"temp\":{\"adc\":%d,\"celsius\":%.1f,\"state\":\"%s\"}}\n",
    millis(), fFan, stateFan(fFan),
    fLight, stateLight(fLight),
    fTemp, tempC, stateTemp(tempC)
  );

  delay(2000);
}