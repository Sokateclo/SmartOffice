#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFi.h>
#include <HTTPClient.h>

const String URL_SERVEUR = "https://smartoffice-bf47.onrender.com/api/measurements";

const int PIN_VENTILO = 34;
const int PIN_LAMPE   = 35;
const int PIN_CLIM    = 15;

const int LED_VENTILO = 25;
const int LED_LAMPE   = 26;
const int LED_CLIM    = 27;

const int SEUIL_COURANT_ON = 1000;
const int SEUIL_LUMIERE_ON = 600;
const float SEUIL_TEMP_FROID = 18.0;

const int TAILLE_MOYENNE = 10;
int historiqueVentilo[TAILLE_MOYENNE];
int historiqueLampe[TAILLE_MOYENNE];
float historiqueClim[TAILLE_MOYENNE];
int indexLecture = 0;

OneWire oneWire(PIN_CLIM);
DallasTemperature capteurClim(&oneWire);

unsigned long dernierEnvoi = 0;       
const unsigned long INTERVALLE = 2000; 
float derniereTempLue = 25.0;         

void setup() {
  Serial.begin(115200);

  pinMode(LED_VENTILO, OUTPUT);
  pinMode(LED_LAMPE, OUTPUT);
  pinMode(LED_CLIM, OUTPUT);

  capteurClim.begin();
  capteurClim.setWaitForConversion(false);

  for (int i = 0; i < TAILLE_MOYENNE; i++) {
    historiqueVentilo[i] = 0;
    historiqueLampe[i] = 0;
    historiqueClim[i] = 25.0; 
  }

  Serial.println("--- SMARTOFFICE : DEMARRAGE ---");

  Serial.print("Connexion au Wi-Fi");
  WiFi.begin("Wokwi-GUEST", "");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\n Wi-Fi connecté !");
}

void loop() {
  int lectureVentilo = analogRead(PIN_VENTILO);
  int lectureLampe   = analogRead(PIN_LAMPE);

  capteurClim.requestTemperatures(); 

  historiqueVentilo[indexLecture] = lectureVentilo;
  historiqueLampe[indexLecture]   = lectureLampe;
  historiqueClim[indexLecture]    = derniereTempLue;

  indexLecture = (indexLecture + 1) % TAILLE_MOYENNE;

  int moyenneVentilo = calculerMoyenneInt(historiqueVentilo);
  int moyenneLampe   = calculerMoyenneInt(historiqueLampe);
  float moyenneClim  = calculerMoyenneFloat(historiqueClim);

  float courantAmperes = (moyenneVentilo / 4095.0) * 2.0;

  bool ventiloAllume = (moyenneVentilo > SEUIL_COURANT_ON);
  bool lampeAllumee  = (moyenneLampe < SEUIL_LUMIERE_ON);
  bool climRefroidit = (moyenneClim < SEUIL_TEMP_FROID);

  digitalWrite(LED_VENTILO, ventiloAllume ? HIGH : LOW);
  digitalWrite(LED_LAMPE, lampeAllumee ? HIGH : LOW);
  digitalWrite(LED_CLIM, climRefroidit ? HIGH : LOW);

  if (millis() - dernierEnvoi >= INTERVALLE) {
    dernierEnvoi = millis(); 

    derniereTempLue = capteurClim.getTempCByIndex(0);
    
    // Création de la chaîne d'erreur si le capteur est débranché
    String tempString = (derniereTempLue <= -100.0) ? "ERR" : String(derniereTempLue, 1);
    String payload = String(courantAmperes, 2) + "," + String(moyenneLampe) + "," + tempString;

    Serial.println("--------------------------------");
    Serial.print("Ventilateur : ADC="); Serial.print(moyenneVentilo);
    Serial.print(" | Etat="); Serial.println(ventiloAllume ? "ON" : "OFF");
    Serial.print("Lampe LED   : ADC="); Serial.print(moyenneLampe);
    Serial.print(" | Etat="); Serial.println(lampeAllumee ? "ON" : "OFF");
    Serial.print("Climatiseur : Temp="); Serial.print(tempString);
    Serial.print(" | Etat="); Serial.println(climRefroidit ? "COOLING_DETECTED" : "OFF");

    if (WiFi.status() == WL_CONNECTED) {
      HTTPClient http;
      http.begin(URL_SERVEUR);
      http.setTimeout(5000);
      http.addHeader("Content-Type", "text/plain");

      int httpResponseCode = http.POST(payload);

      if (httpResponseCode > 0) {
        Serial.print("Envoi réussi. Code HTTP: ");
        Serial.println(httpResponseCode);
      } else {
        Serial.print("Erreur d'envoi. Code: ");
        Serial.println(httpResponseCode);
      }
      http.end();
    } else {
      Serial.println("Pas de Wi-Fi, envoi annulé.");
    }
  }
}

int calculerMoyenneInt(int tableau[]) {
  long somme = 0;
  for (int i = 0; i < TAILLE_MOYENNE; i++) somme += tableau[i];
  return (int)(somme / TAILLE_MOYENNE);
}

float calculerMoyenneFloat(float tableau[]) {
  float somme = 0;
  for (int i = 0; i < TAILLE_MOYENNE; i++) somme += tableau[i];
  return somme / TAILLE_MOYENNE;
}