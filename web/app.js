/**
 * ============================================================================
 * PROJET SMARTOFFICE - CONTRÔLEUR FRONTEND JAVASCRIPT (APP.JS)
 * ============================================================================
 * Gère le Splash Screen (index.html) et le Tableau de Bord (dashboard.html)
 * avec 5 capteurs actifs (Climatiseur DS18B20 + 4x Éclairage Salles 1 à 4)
 * et la carte "Consommation Bâtiment" maintenue en INCONNU pour la Phase 2.
 * ============================================================================
 */

const API_URL = "/api/latest";

// ============================================================================
// PARTIE 1 : SPLASH SCREEN (index.html)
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
// PARTIE 2 : TABLEAU DE BORD (dashboard.html)
// ============================================================================
if (document.getElementById('cards')) {

    /**
     * Met à jour une carte d'équipement dans le DOM.
     * @param {string} id - Identifiant data-id de la carte
     * @param {string} state - État ('ON', 'OFF', 'INCONNU')
     * @param {string} valueText - Valeur formatée avec unité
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
            card.classList.add('on');
        } else if (state === 'OFF') {
            card.classList.add('off');
        } else if (state === 'COOLING_DETECTED') {
            card.classList.add('cooling');
        } else {
            card.classList.add('unknown');
        }
    }

    // Correspondance entre equipmentId envoyé par le serveur et data-id HTML
    const CARD_MAPPING = {
        "climatiseur-1": { cardId: "temp",    label: "Sonde thermique (DS18B20)", defaultUnit: "°C" },
        "lampe-1":       { cardId: "light-1", label: "Éclairage Salle 1 (LDR 1)", defaultUnit: "ADC" },
        "lampe-2":       { cardId: "light-2", label: "Éclairage Salle 2 (LDR 2)", defaultUnit: "ADC" },
        "lampe-3":       { cardId: "light-3", label: "Éclairage Salle 3 (LDR 3)", defaultUnit: "ADC" },
        "lampe-4":       { cardId: "light-4", label: "Éclairage Salle 4 (LDR 4)", defaultUnit: "ADC" }
    };

    /**
     * Interroge GET /api/latest toutes les secondes et actualise l'interface.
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

            // --- CAS A : DONNÉES PÉRIMÉES (STALE) OU ABSENTES ---
            if (data.stale || !data.measurements || data.measurements.length === 0) {
                if (globalStatusDot)  globalStatusDot.className = 'dot offline';
                if (globalStatusText) globalStatusText.innerText = 'Hors ligne (Données périmées)';
                if (alertBannerText)  alertBannerText.innerText = "⚠️ Attention : Transmission ESP32 interrompue depuis plus de 30 secondes.";

                Object.values(CARD_MAPPING).forEach(cfg => setCardData(cfg.cardId, 'INCONNU', '—'));
                setCardData('power', 'INCONNU', 'Phase 2 (Non câblé)');
                return;
            }

            // --- CAS B : DONNÉES FRAÎCHES ---
            if (globalStatusDot)  globalStatusDot.className = 'dot online';
            if (globalStatusText) globalStatusText.innerText = 'En ligne';
            if (lastUpdateText)   lastUpdateText.innerText = new Date().toLocaleTimeString();

            const alertes = [];

            data.measurements.forEach(m => {
                const mapping = CARD_MAPPING[m.equipmentId];
                if (!mapping) return;

                if (m.state === 'INCONNU' || m.value === null) {
                    setCardData(mapping.cardId, 'INCONNU', 'Capteur HS');
                    alertes.push(`${mapping.label} défaillant`);
                } else {
                    setCardData(mapping.cardId, m.state, `${m.value} ${m.unit || mapping.defaultUnit}`);
                }
            });

            // Carte Consommation Bâtiment maintenue en INCONNU tant que le SCT-013 n'est pas câblé
            setCardData('power', 'INCONNU', 'Phase 2 (Non câblé)');

            if (alertBannerText) {
                alertBannerText.innerText = alertes.length > 0
                    ? `⚠️ Alerte : ${alertes.join(' | ')} !`
                    : "Aucune alerte pour le moment.";
            }

        } catch (error) {
            if (globalStatusDot)  globalStatusDot.className = 'dot offline';
            if (globalStatusText) globalStatusText.innerText = 'Hors ligne (Serveur injoignable)';
            if (alertBannerText)  alertBannerText.innerText = "❌ Erreur de liaison : Impossible de joindre l'API backend.";
        }
    }

    fetchData();
    setInterval(fetchData, 1000);
}
