/**
 * ============================================================================
 * PROJET SMARTOFFICE - FIRMWARE ESP32 (SIMULATION WOKWI & DÉPLOIEMENT RÉEL)
 * ============================================================================
 * 
 * DESCRIPTION :
 * Microprogramme embarqué pour carte ESP32 assurant la supervision non invasive
 * d'équipements de bureau (Ventilateur, Éclairage, Climatisation).
 * 
 * PRINCIPE DE FONCTIONNEMENT :
 * 1. Acquisition en temps réel des signaux analogiques et numériques des capteurs.
 * 2. Contrôle immédiat et ultra-réactif des actionneurs locaux (3 LEDs d'état).
 * 3. Envoi périodique non-bloquant (via millis()) d'une trame allégée en texte brut (CSV)
 *    par requête HTTP POST vers le serveur distant (Node.js hébergé sur Render).
 * 
 * OPTIMISATION EMBARQUÉE CLÉ :
 * Contrairement aux approches classiques générant du JSON directement sur le
 * microcontrôleur (source de fragmentation mémoire RAM via la classe String),
 * l'ESP32 transmet une charge utile brute compacte ("adcVentilo,adcLampe,tempBrute")
 * via un tampon statique char[]. C'est le serveur backend qui se charge du filtrage
 * lourd (moyenne mobile) et de la reconstruction du JSON normalisé.
 * 
 * Auteur       : Équipe SmartOffice
 * Version      : 2.1 (Optimisation CSV & Temps Réel Non-Bloquant)
 * Environnement : Arduino IDE / Wokwi Simulator
 * ============================================================================
 */

// --- BIBLIOTHÈQUES NÉCESSAIRES ---
#include <OneWire.h>            // Protocole de communication OneWire (1 fil)
#include <DallasTemperature.h>  // Gestionnaire de capteurs de température Maxim/Dallas (DS18B20)
#include <WiFi.h>               // Pile réseau Wi-Fi native pour ESP32
#include <HTTPClient.h>         // Client HTTP pour l'émission des requêtes REST (POST/GET)

// ============================================================================
// CONFIGURATION RÉSEAU ET SERVEUR
// ============================================================================
// Endpoint cible du serveur backend Node.js (hébergé sur la plateforme cloud Render)
const String URL_SERVEUR = "https://smartoffice-bf47.onrender.com/api/measurements";

// Identifiants Wi-Fi pour l'environnement de simulation Wokwi
const char* WIFI_SSID     = "Wokwi-GUEST"; // Réseau virtuel Wokwi
const char* WIFI_PASSWORD = "";            // Réseau ouvert sans mot de passe

// ============================================================================
// AFFECTATION DES BROCHES (PINOUT ESP32)
// ============================================================================
// --- Capteurs (Entrées) ---
const int PIN_VENTILO = 34; // GPIO 34 (ADC1_CH6, analogique en lecture seule) : Potentiomètre simulant le capteur de courant SCT-013
const int PIN_LAMPE   = 35; // GPIO 35 (ADC1_CH7, analogique en lecture seule) : Module Photorésistance LDR (luminosité ambiante)
const int PIN_CLIM    = 15; // GPIO 15 (Numérique / OneWire) : Sonde de température numérique DS18B20 (soufflage climatiseur)

// --- Actionneurs (Sorties) ---
const int LED_VENTILO = 25; // GPIO 25 : LED indicatrice d'état du ventilateur (Vert = en marche)
const int LED_LAMPE   = 26; // GPIO 26 : LED indicatrice d'état de l'éclairage (Vert = allumé)
const int LED_CLIM    = 27; // GPIO 27 : LED indicatrice d'état du climatiseur (Bleu = froid détecté)

// ============================================================================
// SEUILS DE DÉTECTION POUR LA SIGNALISATION LOCALE (LEDs)
// ============================================================================
// Ces seuils permettent aux LEDs de refléter l'état instantané directement sur le boîtier
const int   SEUIL_COURANT_ON = 1000; // Seuil ADC (0..4095) : Au-delà, consommation significative détectée -> Ventilateur ON
const int   SEUIL_LUMIERE_ON = 600;  // Seuil ADC LDR (0..4095) : Logique inversée du module (lumière forte = tension basse) -> Lampe ON
const float SEUIL_TEMP_MIN = 18.0;   // Borne inférieure de la plage de confort (°C)
const float SEUIL_TEMP_MAX = 25.0;   // Borne supérieure de la plage de confort (°C)

// ============================================================================
// INSTANCIATION DES OBJETS DU BUS ONEWIRE (DS18B20)
// ============================================================================
// Création d'une instance OneWire sur la broche numérique dédiée (GPIO 15)
// Remarque matérielle : Une résistance de rappel (pull-up) de 4.7 kΩ est obligatoire entre GPIO 15 et le 3.3V
OneWire oneWire(PIN_CLIM);

// Transmission de la référence OneWire à la bibliothèque DallasTemperature
DallasTemperature capteurClim(&oneWire);

// ============================================================================
// VARIABLES DE CADENCEMENT TEMPOREL (CODE NON-BLOQUANT)
// ============================================================================
unsigned long dernierEnvoi = 0;       // Horodatage du dernier envoi HTTP réussi (en millisecondes)
const unsigned long INTERVALLE = 1000; // Période d'émission vers le serveur cloud (1000 ms = 1 seconde)

// ============================================================================
// FONCTION DE CONFIGURATION INITIALE : setup()
// ============================================================================
void setup() {
  // 1. Initialisation de la liaison série pour le débogage console
  Serial.begin(115200);
  delay(200); // Court temps de stabilisation du port série

  Serial.println("\n==============================================");
  Serial.println("  SMARTOFFICE - INITIALISATION DU MICROPROGRAMME");
  Serial.println("==============================================");

  // 2. Configuration des broches des LEDs indicatrices en mode sortie numérique
  pinMode(LED_VENTILO, OUTPUT);
  pinMode(LED_LAMPE, OUTPUT);
  pinMode(LED_CLIM, OUTPUT);

  // État initial : extinction préventive de toutes les LEDs
  digitalWrite(LED_VENTILO, LOW);
  digitalWrite(LED_LAMPE, LOW);
  digitalWrite(LED_CLIM, LOW);

  // 3. Initialisation du capteur de température OneWire DS18B20
  capteurClim.begin();

  // Mode asynchrone non-bloquant :
  // false = la méthode requestTemperatures() lance la conversion thermique
  // sans bloquer le microcontrôleur pendant les 750 ms requises en précision 12-bit !
  capteurClim.setWaitForConversion(false);
  Serial.println("[DS18B20] Capteur initialise en mode asynchrone (non-bloquant).");

  // 4. Établissement de la connexion Wi-Fi
  Serial.printf("[Wi-Fi] Connexion au point d'acces : %s\n", WIFI_SSID);
  WiFi.mode(WIFI_STA); // Mode station (client Wi-Fi standard)
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  // Boucle d'attente active de connexion avec temporisation visuelle
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  // Confirmation de connexion et affichage des paramètres réseau
  Serial.println("\n[Wi-Fi] Connexion etablie avec succes !");
  Serial.print("[Wi-Fi] Adresse IP attribuee : ");
  Serial.println(WiFi.localIP());
  Serial.println("----------------------------------------------\n");
}

// ============================================================================
// BOUCLE PRINCIPALE D'EXÉCUTION : loop()
// ============================================================================
void loop() {
  // --------------------------------------------------------------------------
  // ÉTAPE 1 : ACQUISITION BRUTE INSTANTANÉE DES CAPTEURS
  // --------------------------------------------------------------------------
  // Lecture de la tension du potentiomètre (simule le transformateur de courant du ventilateur)
  // L'ADC de l'ESP32 offre une résolution de 12 bits (valeurs comprises entre 0 et 4095)
  int adcVentilo = analogRead(PIN_VENTILO);

  // Lecture de la tension de la photorésistance LDR (lumière de la pièce)
  // RAPPEL : Le module électronique fonctionne en logique inversée
  int adcLampe = analogRead(PIN_LAMPE);

  // Déclenchement de la mesure de température en arrière-plan (asynchrone)
  capteurClim.requestTemperatures();

  // Récupération de la température convertie en degrés Celsius (index 0 = premier capteur trouvé sur le bus)
  float tempBrute = capteurClim.getTempCByIndex(0);

  // Détection de défaillance matérielle :
  // Si le capteur est déconnecté ou le bus défaillant, DallasTemperature renvoie -127.0°C (DEVICE_DISCONNECTED_C)
  // On assigne alors un code sentinelle explicite (-999.0) pour avertir le serveur
  if (tempBrute <= -100.0) {
    tempBrute = -999.0;
  }

  // --------------------------------------------------------------------------
  // ÉTAPE 2 : PILOTAGE DIRECT DES ACTIONNEURS LOCAUX (TEMPS RÉEL STRICT)
  // --------------------------------------------------------------------------
  // Les LEDs réagissent instantanément à chaque itération de la boucle (aucune latence)
  digitalWrite(LED_VENTILO, (adcVentilo > SEUIL_COURANT_ON) ? HIGH : LOW);
  digitalWrite(LED_LAMPE,   (adcLampe < SEUIL_LUMIERE_ON)   ? HIGH : LOW);
  bool climAllumee = (tempBrute >= SEUIL_TEMP_MIN && tempBrute <= SEUIL_TEMP_MAX);
  digitalWrite(LED_CLIM, climAllumee ? HIGH : LOW);

  // --------------------------------------------------------------------------
  // ÉTAPE 3 : TRANSMISSION PÉRIODIQUE VERS LE CLOUD (TOUTES LES 1000 MS)
  // --------------------------------------------------------------------------
  // Utilisation de la fonction millis() pour cadencer l'envoi sans jamais figer l'ESP32
  if (millis() - dernierEnvoi >= INTERVALLE) {
    dernierEnvoi = millis(); // Réarmement du chronomètre d'envoi

    // Vérification de la persistance de la liaison Wi-Fi
    if (WiFi.status() == WL_CONNECTED) {
      HTTPClient http;

      // Configuration de la requête HTTP vers l'endpoint Render
      http.begin(URL_SERVEUR);
      http.setTimeout(5000); // Délai d'attente maximum (timeout) de 5 secondes

      // Définition de l'en-tête HTTP : texte brut simple pour minimiser l'overhead réseau
      http.addHeader("Content-Type", "text/plain");

      // FORMATAGE OPTIMISÉ DU PAYLOAD :
      // Utilisation d'un tableau de caractères statique (char[]) et de snprintf()
      // afin de proscrire l'utilisation de String et d'éradiquer tout risque
      // de fragmentation de la mémoire heap de l'ESP32 sur de longues durées.
      // Format généré : "adcVentilo,adcLampe,tempBrute" (ex: "1024,450,22.5")
      char payload[50];
      snprintf(payload, sizeof(payload), "%d,%d,%.1f", adcVentilo, adcLampe, tempBrute);

      // Émission de la requête POST synchrone
      int httpResponseCode = http.POST(payload);

      // Traitement et affichage du code de statut HTTP retourné
      if (httpResponseCode > 0) {
        Serial.printf("[HTTP] Succes | Donnees: %-16s | Code: %d\n", payload, httpResponseCode);
      } else {
        Serial.printf("[HTTP] Echec  | Erreur reseau : %s (Code: %d)\n", http.errorToString(httpResponseCode).c_str(), httpResponseCode);
      }

      // Libération propre des connexions et ressources sockets
      http.end();
    } else {
      Serial.println("[Wi-Fi] Avertissement : Connexion perdue, tentative de reconnexion...");
    }
  }
}
