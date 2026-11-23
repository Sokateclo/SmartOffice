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
 *    - Gère les alertes matérielles critiques (ex: capteur déconnecté / "Capteur HS").
 * 
 * Auteur  : Équipe SmartOffice
 * Version : 2.2 (Tolérance "Capteur HS", Unités ADC & Alertes Multiples)
 * ============================================================================
 */

// Endpoint de l'API REST utilisé pour la récupération des mesures
const API_URL = "/api/latest";

// ============================================================================
// PARTIE 1 : LOGIQUE DE L'ÉCRAN DE CHARGEMENT / SPLASH SCREEN (index.html)
// ============================================================================
if (document.querySelector('.splash-body')) {
    
    const loadingText = document.getElementById('loading-text');

    async function init() {
        if (loadingText) loadingText.innerText = "Connexion au serveur...";

        try {
            await fetch(API_URL, { cache: 'no-store' });
        } catch (error) {
            console.log("[Splash] Serveur en cours de réveil (Cold Start Render)...");
        }

        if (loadingText) loadingText.innerText = "Initialisation de l'interface...";

        setTimeout(() => {
            window.location.href = "dashboard.html";
        }, 1500);
    }

    init();
}

// ============================================================================
// PARTIE 2 : LOGIQUE DU TABLEAU DE BORD DE SUPERVISION (dashboard.html)
// ============================================================================
if (document.getElementById('cards')) {

    /**
     * Met à jour l'affichage d'une carte d'équipement individuelle dans le DOM.
     * 
     * @param {string} id - L'identifiant de la carte (data-id) : 'fan', 'light' ou 'temp'.
     * @param {string} state - L'état calculé ('ON', 'OFF', 'COOLING_DETECTED', 'INCONNU').
     * @param {string} valueText - La chaîne formatée de la grandeur physique mesurée.
     */
    function setCardData(id, state, valueText) {
        const card = document.querySelector(`.card[data-id="${id}"]`);
        if (!card) return;

        const valElement = card.querySelector('.val');
        if (valElement) valElement.innerText = valueText;

        const stateTextElement = card.querySelector('.state-text');
        if (stateTextElement) stateTextElement.innerText = state;

        card.classList.remove('on', 'off', 'cooling', 'unknown');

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
     */
    async function fetchData() {
        const globalStatusDot = document.getElementById('global-status');
        const globalStatusText = document.getElementById('global-status-text');
        const lastUpdateText = document.getElementById('lastUpdate');
        const alertBannerText = document.getElementById('alert-text');

        try {
            const response = await fetch(API_URL, { cache: 'no-store' });
            if (!response.ok) throw new Error(`Serveur injoignable (HTTP ${response.status})`);

            const data = await response.json();

            // ----------------------------------------------------------------
            // CAS A : GESTION DES DONNÉES PÉRIMÉES (STALE) OU ABSENTES
            // ----------------------------------------------------------------
            if (data.stale || !data.measurements || data.measurements.length === 0) {
                if (globalStatusDot)  globalStatusDot.className = 'dot offline';
                if (globalStatusText) globalStatusText.innerText = 'Hors ligne (Données périmées)';
                if (alertBannerText)  alertBannerText.innerText = "⚠️ Attention : Transmission ESP32 interrompue depuis plus de 30 secondes.";

                setCardData('fan',   'INCONNU', '—');
                setCardData('light', 'INCONNU', '—');
                setCardData('temp',  'INCONNU', '—');
                return;
            }

            // ----------------------------------------------------------------
            // CAS B : DONNÉES VALIDES ET FRAÎCHES (< 30 SECONDES)
            // ----------------------------------------------------------------
            if (globalStatusDot)  globalStatusDot.className = 'dot online';
            if (globalStatusText) globalStatusText.innerText = 'En ligne';
            if (lastUpdateText)   lastUpdateText.innerText = new Date().toLocaleTimeString();

            let alertes = [];

            data.measurements.forEach(m => {
                // 1. Capteur de courant du ventilateur
                if (m.type === 'current') {
                    if (m.state === 'INCONNU' || m.value === null) {
                        setCardData('fan', 'INCONNU', 'Capteur HS');
                        alertes.push("Pince de courant (SCT-013) défaillante");
                    } else {
                        setCardData('fan', m.state, `${m.value} ${m.unit || 'A'}`);
                    }
                }

                // 2. Capteur optique d'éclairage (Photorésistance LDR)
                if (m.type === 'light') {
                    if (m.state === 'INCONNU' || m.value === null) {
                        setCardData('light', 'INCONNU', 'Capteur HS');
                        alertes.push("Capteur de luminosité (LDR) défaillant");
                    } else {
                        setCardData('light', m.state, `${m.value} ${m.unit || 'ADC'}`);
                    }
                }

                // 3. Capteur thermique du climatiseur (DS18B20)
                if (m.type === 'temperature') {
                    if (m.state === 'INCONNU' || m.value === null) {
                        setCardData('temp', 'INCONNU', 'Capteur HS');
                        alertes.push("Sonde thermique (DS18B20) défaillante ou débranchée");
                    } else {
                        setCardData('temp', m.state, `${m.value} ${m.unit || '°C'}`);
                    }
                }
            });

            // Mise à jour de la barre d'alertes
            if (alertBannerText) {
                if (alertes.length > 0) {
                    alertBannerText.innerText = `⚠️ Alerte : ${alertes.join(' | ')} !`;
                } else {
                    alertBannerText.innerText = "Aucune alerte pour le moment.";
                }
            }

        } catch (error) {
            // ----------------------------------------------------------------
            // CAS C : ÉCHEC DE COMMUNICATION (PANNE SERVEUR OU RÉSEAU)
            // ----------------------------------------------------------------
            if (globalStatusDot)  globalStatusDot.className = 'dot offline';
            if (globalStatusText) globalStatusText.innerText = 'Hors ligne (Serveur injoignable)';
            if (alertBannerText)  alertBannerText.innerText = "❌ Erreur de liaison : Impossible de joindre l'API backend.";
        }
    }

    fetchData();
    setInterval(fetchData, 1000);
}
