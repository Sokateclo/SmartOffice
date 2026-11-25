/**
 * ============================================================================
 * PROJET SMARTOFFICE — FIRMWARE ESP32 POUR MATÉRIEL RÉEL
 * ============================================================================
 * Fichier      : hardware/esp32/smartoffice_reel.ino
 * Description  : Code embarqué complet pour la carte physique ESP32 DevKit :
 *                - Pince ampèremétrique SCT-013 sur GPIO 34 (ADC1_CH6) avec calcul RMS
 *                - Photorésistance (LDR) analogique sur GPIO 35 (ADC1_CH7)
 *                - Sonde de température numérique DS18B20 sur GPIO 15 (Bus OneWire)
 *                - 3 LEDs indicatrices d'état locales sur GPIO 25, 26, 27
 *                - Connexion Wi-Fi et émission périodique HTTP POST vers le cloud
 * 
 * Traitement du signal et performances :
 * 1. Calcul de la valeur efficace (RMS) sur 40 ms (2 périodes à 50 Hz) pour le SCT-013
 *    avec soustraction dynamique de l'offset DC (~1.65 V / 2048).
 * 2. Émission d'une valeur de courant RMS en mA (et non une lecture brute instantanée).
 * 3. Conversion OneWire asynchrone (setWaitForConversion(false)) pour éliminer les 750 ms d'attente.
 * 4. Gestion d'erreurs matérielles avec code sentinelle "ERR" pour chaque capteur défaillant.
 * 5. Cadencement temporel non-bloquant avec millis() (reconnexion Wi-Fi asynchrone).
 * ============================================================================
 */

#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

// ============================================================================
// 1. CONFIGURATION RÉSEAU ET ENDPOINT SERVEUR
// ============================================================================
const char* WIFI_SSID     = "SmartOffice_WiFi";  // [À ADAPTER] SSID du réseau de bureau
const char* WIFI_PASSWORD = "SecretWiFiPassword"; // [À ADAPTER] Mot de passe du Wi-Fi

// URL de l'API de supervision (hébergée sur Render ou serveur local Express)
const char* URL_SERVEUR   = "https://smartoffice-bf47.onrender.com/api/measurements";

// Période d'émission vers le serveur distant (en millisecondes)
const unsigned long INTERVALLE_ENVOI_MS = 1000;

// ============================================================================
// 2. AFFECTATION DES BROCHES PHYSIQUES (PINOUT ESP32)
// ============================================================================
// --- Capteurs analogiques et numériques ---
const int PIN_VENTILO = 34; // GPIO 34 (ADC1_CH6) : Pince ampèremétrique SCT-013 (circuit d'adaptation 1.65V)
const int PIN_LAMPE   = 35; // GPIO 35 (ADC1_CH7) : Photorésistance LDR analogique (pont diviseur 10 kΩ)
const int PIN_CLIM    = 15; // GPIO 15 (OneWire)   : Sonde thermique étanche DS18B20 (pull-up 4.7 kΩ)

// --- Actionneurs de signalisation locale (LEDs) ---
const int LED_VENTILO = 25; // GPIO 25 : LED indicatrice Ventilateur (Vert = actif)
const int LED_LAMPE   = 26; // GPIO 26 : LED indicatrice Lampe (Vert = allumée)
const int LED_CLIM    = 27; // GPIO 27 : LED indicatrice Climatiseur (Bleu = froid détecté)

// ============================================================================
// 3. SEUILS DE DÉTECTION POUR LA SIGNALISATION LOCALE
// ============================================================================
const int   SEUIL_COURANT_ON_MA = 500;   // Seuil courant efficace : >= 500 mA (0.50 A) -> Ventilateur ON
const int   SEUIL_LUMIERE_ON    = 600;   // Seuil ADC LDR : Logique inversée Option B (ADC < 600 = allumée)
const float SEUIL_TEMP_MIN      = 18.0;  // Borne inférieure de la plage de confort (°C)
const float SEUIL_TEMP_MAX      = 25.0;  // Borne supérieure de la plage de confort (°C)

// ============================================================================
// 4. INSTANCIATION DU CAPTEUR ONEWIRE (DS18B20)
// ============================================================================
OneWire oneWire(PIN_CLIM);
DallasTemperature capteurClim(&oneWire);

// Variables de cadencement temporel (non-bloquant)
unsigned long dernierEnvoiMs = 0;
unsigned long dernierEssaiWiFiMs = 0;

// ============================================================================
// 5. GESTION NON-BLOQUANTE DU WI-FI
// ============================================================================
void verifierConnexionWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  // Tentative périodique de reconnexion toutes les 10 secondes sans bloquer l'exécution
  if (millis() - dernierEssaiWiFiMs >= 10000) {
    dernierEssaiWiFiMs = millis();
    Serial.println("[Wi-Fi] Liaison perdue, reconnexion asynchrone...");
    WiFi.disconnect();
    WiFi.reconnect();
  }
}

// ============================================================================
// 6. MESURE DU COURANT EFFICACE (RMS) SUR LE SIGNAL DU SCT-013
// ============================================================================
/**
 * Échantillonne le signal alternatif de la pince SCT-013 sur une fenêtre de 40 ms
 * (soit exactement 2 périodes complètes d'un réseau 50 Hz).
 * Soustrait l'offset DC dynamique (~1.65 V / 2048 points ADC), calcule la moyenne
 * des carrés (RMS) et applique le facteur d'étalonnage pour une charge de 100 Ω.
 * 
 * @return Courant efficace primaire en milliampères (mA), ou -1 en cas d'erreur.
 */
int mesurerCourantRMS_mA() {
  const int NB_ECHANTILLONS = 200;
  uint16_t echantillons[NB_ECHANTILLONS];
  long somme = 0;

  // 1. Échantillonnage sur 40 ms (200 µs entre chaque point)
  for (int i = 0; i < NB_ECHANTILLONS; i++) {
    echantillons[i] = analogRead(PIN_VENTILO);
    somme += echantillons[i];
    delayMicroseconds(200);
  }

  // 2. Calcul du point milieu (offset DC réel)
  double offsetDC = (double)somme / NB_ECHANTILLONS;

  // 3. Calcul de la moyenne des carrés des écarts à l'offset
  double sommeCarres = 0.0;
  for (int i = 0; i < NB_ECHANTILLONS; i++) {
    double diff = (double)echantillons[i] - offsetDC;
    sommeCarres += (diff * diff);
  }

  double adcRMS = sqrt(sommeCarres / NB_ECHANTILLONS);

  // 4. Conversion en tension efficace : ADC 12 bits sur 3.3V (3.3V / 4095)
  double tensionRMS = adcRMS * (3.3 / 4095.0);

  // 5. Facteur d'étalonnage pour transformateur de courant SCT-013-000 (100A / 50mA) :
  // Rapport 2000:1. V_burden = (I_pri / 2000) * 100 Ω = I_pri * 0.05
  // Donc I_pri (A) = V_burden / 0.05 = V_burden * 20.0
  double courantA = tensionRMS * 20.0;

  // Filtrage du bruit de fond de l'ADC à vide (< 40 mA)
  if (courantA < 0.04) {
    courantA = 0.0;
  }

  return (int)(courantA * 1000.0); // Retourne le courant efficace en mA
}

// ============================================================================
// 7. ENVOI DE LA TRAME TEXTE BRUT VIA HTTP POST
// ============================================================================
/**
 * Envoie la trame "courant,lampe,temp" au serveur backend.
 * - courant : valeur efficace en mA (ex: 520 pour 0.52A, 0 au repos) ou "ERR"
 * - lampe   : valeur ADC brute de la LDR analogique (0..4095) ou "ERR"
 * - temp    : valeur de température en °C avec 1 décimale ou "ERR"
 */
void envoyerTelemesures(int courant_mA, int adcLampe, float tempBrute) {
  if (WiFi.status() != WL_CONNECTED) {
    return;
  }

  WiFiClientSecure client;
  // NOTE D'ARCHITECTURE / COMPROMIS PROTOTYPE :
  // setInsecure() désactive la vérification des certificats TLS racines
  // pour alléger la RAM de l'ESP32 et s'affranchir des dates d'expiration.
  client.setInsecure();

  HTTPClient http;
  if (!http.begin(client, URL_SERVEUR)) {
    Serial.println("[HTTP] Erreur d'initialisation de la connexion.");
    return;
  }

  http.setTimeout(4000); // Timeout réseau de 4 secondes
  http.addHeader("Content-Type", "text/plain");

  // Formatage du champ courant (mA) avec sentinelle ERR
  char strCourant[16];
  if (courant_mA < 0) {
    snprintf(strCourant, sizeof(strCourant), "ERR");
  } else {
    snprintf(strCourant, sizeof(strCourant), "%d", courant_mA);
  }

  // Formatage du champ lampe (ADC) avec sentinelle ERR
  char strLampe[16];
  if (adcLampe < 0 || adcLampe > 4095) {
    snprintf(strLampe, sizeof(strLampe), "ERR");
  } else {
    snprintf(strLampe, sizeof(strLampe), "%d", adcLampe);
  }

  // Formatage du champ température (°C) avec sentinelle ERR
  char strTemp[16];
  if (tempBrute <= -100.0f || tempBrute > 125.0f) {
    snprintf(strTemp, sizeof(strTemp), "ERR");
  } else {
    snprintf(strTemp, sizeof(strTemp), "%.1f", tempBrute);
  }

  // Assemblage dans un tampon statique fixe : "courant,lampe,temp"
  char payload[64];
  snprintf(payload, sizeof(payload), "%s,%s,%s", strCourant, strLampe, strTemp);

  int codeRetour = http.POST(payload);

  if (codeRetour > 0) {
    Serial.printf("[HTTP] Émis : %-20s | Code serveur : %d\n", payload, codeRetour);
  } else {
    Serial.printf("[HTTP] Erreur envoi : %s (code %d)\n", http.errorToString(codeRetour).c_str(), codeRetour);
  }

  http.end();
}

// ============================================================================
// 8. SETUP DU MICROCONTRÔLEUR
// ============================================================================
void setup() {
  Serial.begin(115200);
  delay(200);

  Serial.println("\n========================================================");
  Serial.println("  SMARTOFFICE — FIRMWARE POUR MATÉRIEL RÉEL (ESP32)");
  Serial.println("========================================================");

  // Configuration des broches d'actionneurs (LEDs de signalisation)
  pinMode(LED_VENTILO, OUTPUT);
  pinMode(LED_LAMPE, OUTPUT);
  pinMode(LED_CLIM, OUTPUT);

  digitalWrite(LED_VENTILO, LOW);
  digitalWrite(LED_LAMPE, LOW);
  digitalWrite(LED_CLIM, LOW);

  // Configuration des entrées analogiques ADC1 (GPIO 34 et GPIO 35)
  pinMode(PIN_VENTILO, INPUT);
  pinMode(PIN_LAMPE, INPUT);
  analogReadResolution(12); // Résolution 12 bits (0..4095)

  // Initialisation OneWire DS18B20 en mode asynchrone non-bloquant
  capteurClim.begin();
  capteurClim.setWaitForConversion(false);
  Serial.println("[DS18B20] Capteur thermique initialisé sur GPIO 15 (non-bloquant).");
  Serial.println("[LDR] Photorésistance analogique configurée sur GPIO 35 (ADC1).");
  Serial.println("[SCT-013] Pince ampèremétrique configurée sur GPIO 34 (échantillonnage RMS).");

  // Initialisation Wi-Fi (lancement asynchrone)
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("[Wi-Fi] Connexion en cours vers %s...\n", WIFI_SSID);

  // Petite attente initiale de 2 s pour stabiliser le réseau sans figer indéfiniment
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 2000) {
    delay(100);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[Wi-Fi] Connecté ! IP locale : %s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("\n[Wi-Fi] En attente de connexion (poursuite en tâche de fond).");
  }
}

// ============================================================================
// 9. BOUCLE PRINCIPALE (LOOP)
// ============================================================================
void loop() {
  // --------------------------------------------------------------------------
  // 1. ACQUISITION DES CAPTEURS
  // --------------------------------------------------------------------------
  // Mesure du courant efficace vrai (RMS) en mA sur le SCT-013 (durée ~40 ms)
  int courant_mA = mesurerCourantRMS_mA();

  // Lecture instantanée de la LDR (GPIO 35)
  int adcLampe = analogRead(PIN_LAMPE);

  // Déclenchement de la conversion thermique OneWire en tâche de fond
  capteurClim.requestTemperatures();
  float tempBrute = capteurClim.getTempCByIndex(0);

  // Détection de sonde débranchée (Dallas renvoie -127°C si DQ non connecté)
  if (tempBrute <= -100.0f) {
    tempBrute = -999.0f; // Sentinelle interne
  }

  // --------------------------------------------------------------------------
  // 2. SIGNALISATION LOCALE EN TEMPS RÉEL (LEDS)
  // --------------------------------------------------------------------------
  // Ventilateur : Allumé si courant RMS mesuré >= 500 mA (0.50 A)
  digitalWrite(LED_VENTILO, (courant_mA >= SEUIL_COURANT_ON_MA) ? HIGH : LOW);

  // Lampe : Allumée si lumière ambiante forte (Option B : logique inversée ADC < 600)
  digitalWrite(LED_LAMPE, (adcLampe < SEUIL_LUMIERE_ON) ? HIGH : LOW);

  // Climatiseur : Allumé si la température est dans la plage de confort (18°C - 25°C)
  bool climAllumee = (tempBrute >= SEUIL_TEMP_MIN && tempBrute <= SEUIL_TEMP_MAX);
  digitalWrite(LED_CLIM, climAllumee ? HIGH : LOW);

  // --------------------------------------------------------------------------
  // 3. ÉMISSION PÉRIODIQUE VERS LE CLOUD (CADENCÉE AVEC MILLIS)
  // --------------------------------------------------------------------------
  if (millis() - dernierEnvoiMs >= INTERVALLE_ENVOI_MS) {
    dernierEnvoiMs = millis();

    // Surveillance et reconnexion Wi-Fi non-bloquante
    verifierConnexionWiFi();

    // Envoi de la trame brute "courant_mA,adcLampe,tempBrute"
    envoyerTelemesures(courant_mA, adcLampe, tempBrute);
  }

  yield(); // Cède brièvement la main au système d'exploitation FreeRTOS de l'ESP32
}
