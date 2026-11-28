/*
 * Titre : SmartOffice - Controleur Frontend JavaScript (MVP)
 * Description : Gere le splash screen, la mise a jour des 2 cartes et la modale A propos.
 * Auteur : SONOUNAMETO Kafui Ted-Clovis (BFT GROUP)
 */

const API_URL = "/api/latest";

// Gestion de l'ecran de chargement (index.html)
if (document.querySelector('.splash-body')) {
    const loadingText = document.getElementById('loading-text');

    async function init() {
        if (loadingText) loadingText.innerText = "Connexion au serveur...";
        try {
            await fetch(API_URL, { cache: 'no-store' });
        } catch (error) {
            console.log("[Splash] Serveur en cours de reveil...");
        }
        if (loadingText) loadingText.innerText = "Initialisation de l'interface...";
        setTimeout(() => {
            window.location.href = "dashboard.html";
        }, 1500);
    }

    init();
}

// Gestion du tableau de bord MVP (dashboard.html)
if (document.getElementById('cards')) {
    const aboutBtn = document.getElementById('about-btn');
    const aboutModal = document.getElementById('about-modal');
    const aboutClose = document.getElementById('about-close');

    // Ouverture et fermeture de la modale A propos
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

    // Met a jour la valeur et la classe CSS d'une carte d'equipement
    function setCardData(id, state, valueText, displayState = state) {
        const card = document.querySelector(`.card[data-id="${id}"]`);
        if (!card) return;

        const valElement = card.querySelector('.val');
        if (valElement) valElement.innerText = valueText;

        const stateTextElement = card.querySelector('.state-text');
        if (stateTextElement) stateTextElement.innerText = displayState;

        card.classList.remove('on', 'off', 'low', 'unknown');
        if (state === 'ON') {
            card.classList.add('on');
        } else if (state === 'OFF') {
            card.classList.add('off');
        } else if (state === 'LOW' || state === 'FAIBLE') {
            card.classList.add('low');
        } else {
            card.classList.add('unknown');
        }
    }

    // Interroge GET /api/latest chaque seconde et actualise l'interface
    async function fetchData() {
        const globalStatusDot = document.getElementById('global-status');
        const globalStatusText = document.getElementById('global-status-text');
        const lastUpdateText = document.getElementById('lastUpdate');
        const alertBannerText = document.getElementById('alert-text');

        try {
            const response = await fetch(API_URL, { cache: 'no-store' });
            if (!response.ok) throw new Error(`Serveur injoignable (HTTP ${response.status})`);

            const data = await response.json();

            if (data.stale || !data.measurements || data.measurements.length === 0) {
                if (globalStatusDot)  globalStatusDot.className = 'dot offline';
                if (globalStatusText) globalStatusText.innerText = 'Hors ligne (Donnees perimees)';
                if (alertBannerText)  alertBannerText.innerText = "Attention : Transmission ESP32 interrompue depuis plus de 30 secondes.";

                setCardData('temp',  'INCONNU', '-');
                setCardData('light', 'INCONNU', '-');
                setCardData('battery', 'INCONNU', '-');
                return;
            }

            if (globalStatusDot)  globalStatusDot.className = 'dot online';
            if (globalStatusText) globalStatusText.innerText = 'En ligne';
            if (lastUpdateText)   lastUpdateText.innerText = new Date().toLocaleTimeString();

            const alertes = [];

            data.measurements.forEach(m => {
                if (m.type === 'temperature') {
                    if (m.state === 'INCONNU' || m.value === null) {
                        setCardData('temp', 'INCONNU', 'Capteur HS');
                        alertes.push("Sonde thermique (DS18B20) defaillante");
                    } else {
                        setCardData('temp', m.state, `${m.value} ${m.unit || '°C'}`);
                    }
                }

                if (m.type === 'light') {
                    if (m.state === 'INCONNU' || m.value === null) {
                        setCardData('light', 'INCONNU', 'Capteur HS');
                        alertes.push("Capteur de luminosite (LDR) defaillant");
                    } else {
                        setCardData('light', m.state, `${m.value} ${m.unit || 'ADC'}`);
                    }
                }

                if (m.type === 'battery') {
                    if (m.state === 'INCONNU' || m.value === null || !Number.isFinite(Number(m.value))) {
                        setCardData('battery', 'INCONNU', 'Indisponible');
                    } else {
                        const batterieFaible = m.state === 'LOW' || m.state === 'FAIBLE';
                        const displayState = batterieFaible ? 'BATTERIE FAIBLE' : 'À VÉRIFIER';
                        setCardData(
                            'battery',
                            m.state,
                            `${Number(m.value).toFixed(2)} ${m.unit || 'V'}`,
                            displayState
                        );
                        if (batterieFaible) alertes.push('Batterie faible (tension estimée)');
                    }
                }
            });

            if (alertBannerText) {
                alertBannerText.innerText = alertes.length > 0
                    ? `Alerte : ${alertes.join(' | ')} !`
                    : "Aucune alerte pour le moment.";
            }
        } catch (error) {
            if (globalStatusDot)  globalStatusDot.className = 'dot offline';
            if (globalStatusText) globalStatusText.innerText = 'Hors ligne (Serveur injoignable)';
            if (alertBannerText)  alertBannerText.innerText = "Erreur de liaison : Impossible de joindre l'API backend.";
        }
    }

    fetchData();
    setInterval(fetchData, 1000);
}
