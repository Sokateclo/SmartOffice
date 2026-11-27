/**
 * ============================================================================
 * PROJET SMARTOFFICE - CONTRÔLEUR FRONTEND JAVASCRIPT (VERSION MVP)
 * ============================================================================
 * Gère le Splash Screen (index.html), le Tableau de Bord (dashboard.html)
 * à 2 cartes (Climatiseur & Éclairage) et la modale "À propos".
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
// PARTIE 2 : TABLEAU DE BORD MVP (dashboard.html)
// ============================================================================
if (document.getElementById('cards')) {

    // --- GESTION DE LA MODALE "À PROPOS" ---
    const aboutBtn = document.getElementById('about-btn');
    const aboutModal = document.getElementById('about-modal');
    const aboutClose = document.getElementById('about-close');

    if (aboutBtn && aboutModal && aboutClose) {
        const openModal = () => {
            aboutModal.classList.add('open');
            aboutModal.setAttribute('aria-hidden', 'false');
        };
        const closeModal = () => {
            aboutModal.classList.remove('open');
            aboutModal.setAttribute('aria-hidden', 'true');
        };

        aboutBtn.addEventListener('click', openModal);
        aboutClose.addEventListener('click', closeModal);
        aboutModal.addEventListener('click', (e) => {
            if (e.target === aboutModal) closeModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && aboutModal.classList.contains('open')) {
                closeModal();
            }
        });
    }

    /**
     * Met à jour une carte d'équipement dans le DOM.
     * @param {string} id - Identifiant data-id de la carte ('temp' ou 'light')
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
        } else {
            card.classList.add('unknown');
        }
    }

    /**
     * Interroge GET /api/latest toutes les secondes et actualise les 2 cartes.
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

                setCardData('temp',  'INCONNU', '—');
                setCardData('light', 'INCONNU', '—');
                return;
            }

            // --- CAS B : DONNÉES FRAÎCHES ---
            if (globalStatusDot)  globalStatusDot.className = 'dot online';
            if (globalStatusText) globalStatusText.innerText = 'En ligne';
            if (lastUpdateText)   lastUpdateText.innerText = new Date().toLocaleTimeString();

            const alertes = [];

            data.measurements.forEach(m => {
                if (m.type === 'temperature') {
                    if (m.state === 'INCONNU' || m.value === null) {
                        setCardData('temp', 'INCONNU', 'Capteur HS');
                        alertes.push("Sonde thermique (DS18B20) défaillante");
                    } else {
                        setCardData('temp', m.state, `${m.value} ${m.unit || '°C'}`);
                    }
                }

                if (m.type === 'light') {
                    if (m.state === 'INCONNU' || m.value === null) {
                        setCardData('light', 'INCONNU', 'Capteur HS');
                        alertes.push("Capteur de luminosité (LDR) défaillant");
                    } else {
                        setCardData('light', m.state, `${m.value} ${m.unit || 'ADC'}`);
                    }
                }
            });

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
