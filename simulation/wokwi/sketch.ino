#include <OneWire.h>
#include <DallasTemperature.h>


// DÉFINITION DES BROCHES
const int PIN_VENTILO = 34; // Capteur de courant (Potentiomètre)
const int PIN_LAMPE   = 35; // Capteur de lumière (LDR)
const int PIN_CLIM    = 15; // Capteur de température (DS18B20)


// SIGNALEMENT DU FONCTIONNEMENT (LEDs)
const int LED_VENTILO = 25; // Vert
const int LED_LAMPE   = 26; // Jaune
const int LED_CLIM    = 27; // Rouge


// 2. SEUILS DE DÉTECTION
const int SEUIL_COURANT_ON = 1000;
const int SEUIL_LUMIERE_ON = 600;
const float SEUIL_TEMP_FROID = 18.0;


// 3. PARAMÈTRES DU FILTRE
const int TAILLE_MOYENNE = 10;
int historiqueVentilo[TAILLE_MOYENNE];
int historiqueLampe[TAILLE_MOYENNE];
float historiqueClim[TAILLE_MOYENNE];
int indexLecture = 0;


// --- INITIALISATION DU DS18B20 (C'était ce qui manquait !) ---
OneWire oneWire(PIN_CLIM);
DallasTemperature capteurClim(&oneWire);


void setup() {
 Serial.begin(115200);
 delay(500);
  pinMode(LED_VENTILO, OUTPUT);
 pinMode(LED_LAMPE, OUTPUT);
 pinMode(LED_CLIM, OUTPUT);
  // Démarrage du capteur de température
 capteurClim.begin();
  Serial.println("--- SMARTOFFICE V1 : DEMARRAGE ---");
}


void loop() {
 // --- A. LECTURES ---
 int lectureVentilo = analogRead(PIN_VENTILO);
 int lectureLampe   = analogRead(PIN_LAMPE);
  capteurClim.requestTemperatures();
 delay(750);
 float lectureClim = capteurClim.getTempCByIndex(0);


 // --- B. FILTRAGE ---
 historiqueVentilo[indexLecture] = lectureVentilo;
 historiqueLampe[indexLecture]   = lectureLampe;
 historiqueClim[indexLecture]    = lectureClim;
  indexLecture = (indexLecture + 1) % TAILLE_MOYENNE;


 int moyenneVentilo = calculerMoyenneInt(historiqueVentilo);
 int moyenneLampe   = calculerMoyenneInt(historiqueLampe);
 float moyenneClim  = calculerMoyenneFloat(historiqueClim);


 // --- C. CONVERSIONS ---
 float courantAmperes = (moyenneVentilo / 4095.0) * 2.0;


 // --- D. ÉTATS ---
 bool ventiloAllume = (moyenneVentilo > SEUIL_COURANT_ON);
 bool lampeAllumee  = (moyenneLampe < SEUIL_LUMIERE_ON);
 bool climRefroidit = (moyenneClim < SEUIL_TEMP_FROID);


 // --- E. LEDs ---
 digitalWrite(LED_VENTILO, ventiloAllume ? HIGH : LOW);
 digitalWrite(LED_LAMPE, lampeAllumee ? HIGH : LOW);
 digitalWrite(LED_CLIM, climRefroidit ? HIGH : LOW);


 // --- F. AFFICHAGE ---
 Serial.println("--------------------------------");
 Serial.print("Ventilateur : ADC="); Serial.print(moyenneVentilo);
 Serial.print(" | Courant="); Serial.print(courantAmperes, 2); Serial.print("A");
 Serial.print(" | Etat="); Serial.println(ventiloAllume ? "ON" : "OFF");


 Serial.print("Lampe LED   : ADC="); Serial.print(moyenneLampe);
 Serial.print(" | Etat="); Serial.println(lampeAllumee ? "ON" : "OFF");


 Serial.print("Climatiseur : Temp="); Serial.print(moyenneClim, 1); Serial.print("C");
 Serial.print(" | Etat="); Serial.println(climRefroidit ? "COOLING_DETECTED" : "OFF");


 delay(2000);
}


// Fonctions de moyenne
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

