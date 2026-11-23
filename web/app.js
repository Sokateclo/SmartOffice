/**
 * ============================================================================
 * PROJET SMARTOFFICE - CONTRÔLEUR FRONTEND JAVASCRIPT (APP.JS)
 * ============================================================================
 * 
 * DESCRIPTION :
 * Script JavaScript universel pour le frontend de SmartOffice.
 * Il orchestre deux logiques distinctes selon la page HTML active :
 * 
 * 1. LOGIQUE SPLASH SCREEN (index.html - détection de '.splash-body') :
 *    - Effectue un ping réseau vers l'API backend pour réveiller le serveur
 *      (atténuation du temps de démarrage à froid / Cold Start de Render).
 *    - Met à jour le message d'état visuel et redirige vers le tableau de bord.
 * 
 * 2. LOGIQUE TABLEAU DE BORD (dashboard.html - détection de '#cards') :
 *    - Interroge périodiquement (toutes les 1 seconde) l'endpoint GET /api/latest.
 *    - Analyse la fraîcheur des données reçues (indicateur 'stale').
 *    - Met à jour l'en-tête global (pastille d'état, texte, heure de rafraîchissement).
 *    - Met à jour les 3 cartes d'équipements (Ventilateur, Lampe LED, Climatiseur).
 *    - Gère les alertes matérielles critiques (ex: capteur de température déconnecté).
 * 
 * Auteur  : Équipe SmartOffice
 * Version : 2.1 (Gestion Stale, Alertes Matérielles & Polling 1s)
 * ============================================================================
 */

// Endpoint de l'API REST utilisé pour la récupération des mesures
// Chemin relatif permettant un fonctionnement transparent en local comme en production (Render)
const API_URL = "/api/latest";

// ============================================================================
// PARTIE 1 : LOGIQUE DE L'ÉCRAN DE CHARGEMENT / SPLASH SCREEN (index.html)
// ============================================================================
if (document.querySelector('.splash-body')) {
    
    // Récupération de l'élément textuel affichant l'état d'avancement
    const loadingText = document.getElementById('loading-text');

    /**
     * Initialise la phase d'accueil en réveillant le serveur backend.
     * Cette fonction asynchrone lance un appel HTTP sans mise en cache.
     * Même si le serveur met du temps à répondre ou échoue temporairement,
     * la redirection vers le dashboard est garantie après une temporisation.
     */
    async function init() {
        if (loadingText) loadingText.innerText = "Connexion au serveur...";

        try {
            // Requête préliminaire envoyée à l'API pour stimuler le conteneur Render
            await fetch(API_URL, { cache: 'no-store' });
        } catch (error) {
            // Si le serveur est en veille ("Cold Start"), l'erreur est interceptée proprement
            console.log("[Splash] Serveur en cours de réveil (Cold Start Render)...");
        }

        // Notification d'étape suivante pour rassurer l'utilisateur
        if (loadingText) loadingText.innerText = "Initialisation de l'interface...";

        // Redirection automatique vers la vue principale après 1.5 seconde
        setTimeout(() => {
            window.location.href = "dashboard.html";
        }, 1500);
    }

    // Déclenchement automatique de l'initialisation au chargement du DOM
    init();
}

// ============================================================================
// PARTIE 2 : LOGIQUE DU TABLEAU DE BORD DE SUPERVISION (dashboard.html)
// ============================================================================
if (document.getElementById('cards')) {

    /**
     * Met à jour l'affichage d'une carte d'équipement individuelle dans le DOM.
     * Modifie la valeur affichée, le libellé textuel de l'état, et les classes CSS
     * pour refléter visuellement la couleur appropriée (Vert, Gris, Bleu, Jaune).
     * 
     * @param {string} id - L'identifiant de la carte (data-id) : 'fan', 'light' ou 'temp'.
     * @param {string} state - L'état calculé de l'équipement ('ON', 'OFF', 'COOLING_DETECTED', 'INCONNU').
     * @param {string} valueText - La chaîne formatée de la grandeur physique mesurée (ex: '0.42 A', '18.5 °C').
     */
    function setCardData(id, state, valueText) {
        // Sélection de l'élément carte par son attribut data-id
        const card = document.querySelector(`.card[data-id="${id}"]`);
        if (!card) return;

        // Mise à jour de la valeur numérique mesurée (ex: '0.50 A')
        const valElement = card.querySelector('.val');
        if (valElement) valElement.innerText = valueText;

        // Mise à jour du libellé de l'état (ex: 'ON', 'OFF', 'COOLING_DETECTED')
        const stateTextElement = card.querySelector('.state-text');
        if (stateTextElement) stateTextElement.innerText = state;

        // Réinitialisation préalable de toutes les classes d'état CSS
        card.classList.remove('on', 'off', 'cooling', 'unknown');

        // Application de la classe CSS active selon l'état déterminé
        if (state === 'ON') {
            card.classList.add('on');           // Vert : Équipement en fonctionnement
        } else if (state === 'OFF') {
            card.classList.add('off');          // Gris : Équipement à l'arrêt
        } else if (state === 'COOLING_DETECTED') {
            card.classList.add('cooling');      // Bleu : Production active de froid
        } else {
            card.classList.add('unknown');      // Jaune/Orange : État incertain ou défaut capteur
        }
    }

    /**
     * Interroge périodiquement le serveur backend via l'API REST GET /api/latest.
     * Cette fonction analyse la fraîcheur des données, met à jour le statut global,
     * dispatche les mesures sur les cartes respectives et déclenche les alertes.
     */
    async function fetchData() {
        const globalStatusDot = document.getElementById('global-status');
        const globalStatusText = document.getElementById('global-status-text');
        const lastUpdateText = document.getElementById('lastUpdate');
        const alertBannerText = document.getElementById('alert-text');

        try {
            // Exécution de la requête HTTP sans mise en mémoire cache (garantit des données fraîches)
            const response = await fetch(API_URL, { cache: 'no-store' });
            
            // Si le serveur distant retourne une erreur HTTP (ex: 502 Bad Gateway), on lève une exception
            if (!response.ok) throw new Error(`Serveur injoignable (HTTP ${response.status})`);

            // Décodage du corps JSON retourné par le serveur
            const data = await response.json();

            // ----------------------------------------------------------------
            // CAS A : GESTION DES DONNÉES PÉRIMÉES (STALE) OU ABSENTES
            // ----------------------------------------------------------------
            // RÈGLE MÉTIER CRITIQUE : Selon le cahier des charges, si aucune trame
            // n'a été émise par l'ESP32 depuis plus de 30 secondes, les équipements
            // ne doivent JAMAIS être considérés comme éteints (OFF), mais comme INCONNUS.
            if (data.stale || !data.measurements || data.measurements.length === 0) {
                if (globalStatusDot)  globalStatusDot.className = 'dot offline';
                if (globalStatusText) globalStatusText.innerText = 'Hors ligne (Données périmées)';
                if (alertBannerText)  alertBannerText.innerText = "⚠️ Attention : Transmission ESP32 interrompue depuis plus de 30 secondes.";

                // Bascule de sécurité de toutes les cartes vers l'état de précaution 'INCONNU'
                setCardData('fan',   'INCONNU', '—');
                setCardData('light', 'INCONNU', '—');
                setCardData('temp',  'INCONNU', '—');
                return; // Fin du cycle de traitement
            }

            // ----------------------------------------------------------------
            // CAS B : DONNÉES VALIDES ET FRAÎCHES (< 30 SECONDES)
            // ----------------------------------------------------------------
            // Mise à jour de l'indicateur global : salle connectée et opérationnelle
            if (globalStatusDot)  globalStatusDot.className = 'dot online';
            if (globalStatusText) globalStatusText.innerText = 'En ligne';
            if (lastUpdateText)   lastUpdateText.innerText = new Date().toLocaleTimeString();

            // Message d'alerte par défaut (nominal)
            let messageAlerte = "Aucune alerte pour le moment.";

            // Itération sur le tableau des mesures pour alimenter chaque carte dédiée
            data.measurements.forEach(m => {
                // 1. Capteur de courant du ventilateur
                if (m.type === 'current') {
                    setCardData('fan', m.state, `${m.value} A`);
                }

                // 2. Capteur optique d'éclairage (LDR)
                if (m.type === 'light') {
                    setCardData('light', m.state, `${m.value} Lux`);
                }

                // 3. Capteur thermique du climatiseur (DS18B20)
                if (m.type === 'temperature') {
                    if (m.state === 'INCONNU') {
                        // Diagnostic de défaillance matérielle (sonde débranchée ou fil coupé)
                        setCardData('temp', 'INCONNU', 'Capteur HS');
                        messageAlerte = "⚠️ Alerte critique : La sonde thermique du climatiseur (DS18B20) est défaillante ou débranchée !";
                    } else {
                        setCardData('temp', m.state, `${m.value} °C`);
                    }
                }
            });

            // Mise à jour dynamique de la barre d'alerte en pied de page
            if (alertBannerText) alertBannerText.innerText = messageAlerte;

        } catch (error) {
            // ----------------------------------------------------------------
            // CAS C : ÉCHEC DE COMMUNICATION (PANNE SERVEUR OU RÉSEAU LOCAL)
            // ----------------------------------------------------------------
            // Déclenché si le serveur Render est éteint, en cours de redémarrage, ou sans connexion internet
            if (globalStatusDot)  globalStatusDot.className = 'dot offline';
            if (globalStatusText) globalStatusText.innerText = 'Hors ligne (Serveur injoignable)';
            if (alertBannerText)  alertBannerText.innerText = "❌ Erreur de liaison : Impossible de joindre l'API backend.";
        }
    }

    // Exécution immédiate d'un premier cycle au chargement de la page
    fetchData();

    // Mise en place de la boucle de rafraîchissement périodique (toutes les 1 seconde = 1000 ms)
    setInterval(fetchData, 1000);
}
