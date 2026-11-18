/* =========================================================================
 * PROJET SMARTOFFICE - CODE ESP32
 * Description : Ce programme lit des capteurs analogiques (ventilateur, lampe),
 * un capteur de température numérique (DS18B20), calcule des moyennes mobiles 
 * pour lisser les mesures, pilote des LEDs de statut localement et envoie 
 * périodiquement les données à un serveur distant via une requête HTTP POST.
 * ========================================================================= */

// Inclusion des bibliothèques nécessaires
#include <OneWire.h>              // Protocole 1-Wire pour communiquer avec le capteur de température DS18B20
#include <DallasTemperature.h>    // Gestion simplifiée du capteur de température DS18B20
#include <WiFi.h>                 // Gestion de la connexion Wi-Fi de l'ESP32
#include <HTTPClient.h>           // Gestion des requêtes HTTP (GET, POST, etc.) vers le serveur

// URL du serveur distant où envoyer les mesures
const String URL_SERVEUR = "https://smartoffice-bf47.onrender.com/api/measurements";

// --- DÉFINITION DES BROCHES (PINS) ---
// Entrées : Capteurs connectés sur les broches ADC de l'ESP32
const int PIN_VENTILO = 34;       // Broche analogique mesurant le courant/état du ventilateur
const int PIN_LAMPE   = 35;       // Broche analogique mesurant la luminosité ambiante de la lampe
const int PIN_CLIM    = 15;       // Broche numérique/1-Wire pour le capteur de température de la clim

// Sorties : LEDs de signalisation locale sur l'ESP32
const int LED_VENTILO = 25;       // LED témoin de l'état du ventilateur
const int LED_LAMPE   = 26;       // LED témoin de l'état de la lampe
const int LED_CLIM    = 27;       // LED témoin de l'état du climatiseur

// --- SEUILS DE DÉCLENCHEMENT ---
const int SEUIL_COURANT_ON = 1000;    // Seuil ADC au-delà duquel on considère que le ventilateur consomme / est allumé
const int SEUIL_LUMIERE_ON = 600;     // Seuil de luminosité en dessous duquel on considère la lampe comme allumée (pièce sombre ou lampe proche)
const float SEUIL_TEMP_FROID = 18.0;  // Température limite en dessous de laquelle la clim est en mode refroidissement actif

// --- CONFIGURATION DU LISSEAGE (MOYENNE MOBILE) ---
// On stocke les 10 dernières valeurs pour calculer une moyenne et éviter les parasites (bruit électrique)
const int TAILLE_MOYENNE = 10;
int historiqueVentilo[TAILLE_MOYENNE];
int historiqueLampe[TAILLE_MOYENNE];
float historiqueClim[TAILLE_MOYENNE];
int indexLecture = 0;                 // Pointeur circulaire pour enregistrer la prochaine valeur dans les tableaux

// --- INITIALISATION DES OBJETS CAPTEURS ---
OneWire oneWire(PIN_CLIM);               // Initialisation du bus OneWire sur la broche 15
DallasTemperature capteurClim(&oneWire); // Association du bus au capteur Dallas

// --- GESTION DU TEMPS ET DES INTERVALLES ---
unsigned long dernierEnvoi = 0;          // Mémorise le timestamp de la dernière requête HTTP
const unsigned long INTERVALLE = 2000;   // Intervalle d'envoi des données vers le serveur en millisecondes (2 secondes)
float derniereTempLue = 25.0;            // Valeur par défaut de la température en cas de démarrage

void setup() {
  // Initialisation de la liaison série pour le débogage (vitesse 115200 bauds)
  Serial.begin(115200);

  // Configuration des broches des LEDs en sortie (OUTPUT)
  pinMode(LED_VENTILO, OUTPUT);
  pinMode(LED_LAMPE, OUTPUT);
  pinMode(LED_CLIM, OUTPUT);

  // Initialisation du capteur de température
  capteurClim.begin();
  capteurClim.setWaitForConversion(false); // Mode asynchrone : évite de bloquer le programme pendant la mesure de température

  // Remplissage initial des tableaux d'historique avec des valeurs neutres à 0 ou 25°C
  for (int i = 0; i < TAILLE_MOYENNE; i++) {
    historiqueVentilo[i] = 0;
    historiqueLampe[i] = 0;
    historiqueClim[i] = 25.0;
  }

  Serial.println("\n--- SMARTOFFICE : DEMARRAGE ---");

  // Connexion au réseau Wi-Fi (ici Wokwi-GUEST pour le simulateur)
  Serial.print("Connexion au Wi-Fi");
  WiFi.begin("Wokwi-GUEST", "");
  
  // Boucle d'attente tant que la connexion n'est pas établie
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\n Wi-Fi connecté avec succès !");
}

void loop() {
  // 1. LECTURE INSTANTANÉE DES CAPTEURS ANALOGIQUES
  // analogRead() lit une valeur comprise entre 0 et 4095 sur l'ESP32 (ADC 12 bits)
  int lectureVentilo = analogRead(PIN_VENTILO);
  int lectureLampe   = analogRead(PIN_LAMPE);

  // Demande au capteur DS18B20 de lancer une conversion de température (non bloquante)
  capteurClim.requestTemperatures();

  // 2. ENREGISTREMENT DANS LES TABLEAUX CIRCULAIRES (Mise à jour de l'historique)
  historiqueVentilo[indexLecture] = lectureVentilo;
  historiqueLampe[indexLecture]   = lectureLampe;
  historiqueClim[indexLecture]    = derniereTempLue;

  // Incrémentation circulaire de l'index (revient à 0 quand il atteint TAILLE_MOYENNE)
  indexLecture = (indexLecture + 1) % TAILLE_MOYENNE;

  // 3. CALCUL DES MOYENNES MOBILES (Lissage des signaux)
  int moyenneVentilo = calculerMoyenneInt(historiqueVentilo);
  int moyenneLampe   = calculerMoyenneInt(historiqueLampe);
  float moyenneClim  = calculerMoyenneFloat(historiqueClim);

  // Conversion de la valeur ADC brute du ventilateur en Ampères (Exemple : échelle 0 à 4095 mappée sur 0 à 2.0A)
  float courantAmperes = (moyenneVentilo / 4095.0) * 2.0;

  // 4. ÉVALUATION LOGIQUE DES ÉTATS ET COMMANDE DES LEDS LOCALES
  bool ventiloAllume = (moyenneVentilo > SEUIL_COURANT_ON);  // Vrai si le courant dépasse le seuil
  bool lampeAllumee  = (moyenneLampe < SEUIL_LUMIERE_ON);    // Vrai si la luminosité est basse
  bool climRefroidit = (moyenneClim < SEUIL_TEMP_FROID);    // Vrai si la température est basse

  // Mise à jour physique des LEDs via digitalWrite (HIGH = Allumé, LOW = Éteint)
  digitalWrite(LED_VENTILO, ventiloAllume ? HIGH : LOW);
  digitalWrite(LED_LAMPE, lampeAllumee ? HIGH : LOW);
  digitalWrite(LED_CLIM, climRefroidit ? HIGH : LOW);

  // 5. GESTION DE L'ENVOI PÉRIODIQUE VERS LE SERVEUR (Toutes les 2 secondes)
  if (millis() - dernierEnvoi >= INTERVALLE) {
    dernierEnvoi = millis(); // Réinitialisation du chronomètre

    // Récupération effective de la température convertie par le capteur DS18B20
    derniereTempLue = capteurClim.getTempCByIndex(0);

    // Vérification d'erreur : si le capteur est débranché, il retourne généralement -127.0°C
    String tempString = (derniereTempLue <= -100.0) ? "ERR" : String(derniereTempLue, 1);
    
    // Construction de la chaîne de données (Payload) au format texte brut : "courant,lumiere,temperature"
    String payload = String(courantAmperes, 2) + "," + String(moyenneLampe) + "," + tempString;

    // Affichage détaillé des états dans le Moniteur Série pour le suivi en temps réel
    Serial.println("--------------------------------");
    Serial.print("Ventilateur : ADC="); Serial.print(moyenneVentilo);
    Serial.print(" | Etat="); Serial.println(ventiloAllume ? "ON" : "OFF");
    Serial.print("Lampe LED   : ADC="); Serial.print(moyenneLampe);
    Serial.print(" | Etat="); Serial.println(lampeAllumee ? "ON" : "OFF");
    Serial.print("Climatiseur : Temp="); Serial.print(tempString);
    Serial.print(" | Etat="); Serial.println(climRefroidit ? "COOLING_DETECTED" : "OFF");

    // Vérification de la connexion Wi-Fi avant d'envoyer la requête HTTP
    if (WiFi.status() == WL_CONNECTED) {
      HTTPClient http;
      
      http.begin(URL_SERVEUR);             // Initialisation de l'URL cible
      http.setTimeout(5000);               // Timeout de sécurité de 5 secondes max
      http.addHeader("Content-Type", "text/plain"); // Indique que le corps de la requête est du texte simple

      // Envoi de la requête HTTP POST contenant le payload
      int httpResponseCode = http.POST(payload);

      // Vérification du code de retour du serveur
      if (httpResponseCode > 0) {
        Serial.print("Envoi réussi. Code HTTP: ");
        Serial.println(httpResponseCode); // Ex: 200 OK
      } else {
        Serial.print("Erreur d'envoi. Code: ");
        Serial.println(httpResponseCode); // Code négatif en cas d'échec de connexion
      }
      http.end(); // Fermeture de la connexion HTTP pour libérer les ressources
    } else {
      Serial.println("Pas de Wi-Fi, envoi HTTP annulé.");
    }
  }
}

// --- FONCTIONS UTILITAIRES ---

// Fonction pour calculer la moyenne arithmétique d'un tableau d'entiers (utilisé pour les ADC)
int calculerMoyenneInt(int tableau[]) {
  long somme = 0;
  for (int i = 0; i < TAILLE_MOYENNE; i++) {
    somme += tableau[i];
  }
  return (int)(somme / TAILLE_MOYENNE);
}

// Fonction pour calculer la moyenne arithmétique d'un tableau de nombres décimaux (utilisé pour la température)
float calculerMoyenneFloat(float tableau[]) {
  float somme = 0;
  for (int i = 0; i < TAILLE_MOYENNE; i++) {
    somme += tableau[i];
  }
  return somme / TAILLE_MOYENNE;
}