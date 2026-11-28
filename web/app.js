/* Affichage des etats des trois cartes et collecte des diagnostics web. */

const API_URL = '/api/latest';
const LOG_URL = '/api/logs';
const dernierEnvoiLog = new Map();
window.addEventListener('error', (event) => {
    journaliserWeb('error', 'uncaught_browser_error', {
        message: event.message || 'resource_load_error',
        source: event.filename || '',
        line: event.lineno || 0
    });
});
window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    journaliserWeb('error', 'unhandled_promise_rejection', {
        message: reason && reason.message ? reason.message : String(reason)
    });
});
let derniereSanteApi = null;
let lectureEnCours = false;

function journaliserWeb(level, event, details = {}) {
    const cle = `${event}:${JSON.stringify(details)}`;
    const maintenant = Date.now();
    if (maintenant - (dernierEnvoiLog.get(cle) || 0) < 15000) return;
    dernierEnvoiLog.set(cle, maintenant);
    const entree = { source: 'web', level, event, details, clientTs: new Date(maintenant).toISOString() };
    const consoleMethod = level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'info';
    console[consoleMethod]('[SmartOffice]', event, details);
    fetch(LOG_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entree),
        keepalive: true
    }).then((response) => {
        if (!response.ok) throw new Error(`logs_http_${response.status}`);
    }).catch((error) => {
        console.warn('[SmartOffice] log_upload_failed', error.message);
    });
}

// Ecran de demarrage Render.
if (document.querySelector('.splash-body')) {
    const loadingText = document.getElementById('loading-text');
    async function init() {
        if (loadingText) loadingText.innerText = 'Connexion au serveur...';
        try {
            const response = await fetch('/api/health', { cache: 'no-store' });
            if (!response.ok) throw new Error(`health_http_${response.status}`);
            journaliserWeb('info', 'web_server_reached', { route: '/api/health' });
        } catch (error) {
            journaliserWeb('warn', 'web_server_unavailable_at_start', { message: error.message });
        }
        if (loadingText) loadingText.innerText = 'Initialisation de l interface...';
        setTimeout(() => { window.location.href = 'dashboard.html'; }, 1000);
    }
    init();
}

if (document.getElementById('cards')) {
    const aboutBtn = document.getElementById('about-btn');
    const aboutModal = document.getElementById('about-modal');
    const aboutClose = document.getElementById('about-close');
    const downloadLogsBtn = document.getElementById('download-logs-btn');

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
        aboutModal.addEventListener('click', (event) => {
            if (event.target === aboutModal) closeModal();
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && aboutModal.classList.contains('open')) closeModal();
        });
    }

    function setCardData(id, state, value, label, percentage = null) {
        const card = document.querySelector(`.card[data-id="${id}"]`);
        if (!card) return;
        card.querySelector('.val').textContent = value || '—';
        card.querySelector('.state-text').textContent = label || state || 'INCONNU';
        card.classList.remove('on', 'off', 'low', 'unknown');
        if (state === 'ON' || state === 'OK' || state === 'FULL' || state === 'PLEINE') card.classList.add('on');
        else if (state === 'OFF') card.classList.add('off');
        else if (state === 'FAIBLE') card.classList.add('low');
        else card.classList.add('unknown');

        if (id === 'battery') {
            const progress = card.querySelector('.battery-progress');
            const fill = card.querySelector('.battery-progress-fill');
            const validPercentage = Number.isInteger(percentage) && percentage >= 0 && percentage <= 100;
            const level = validPercentage ? percentage : 0;
            if (progress) {
                progress.setAttribute('aria-valuenow', String(level));
                progress.setAttribute('aria-valuetext', validPercentage ? `${level} %` : 'Indisponible');
            }
            if (fill) {
                fill.style.width = `${level}%`;
                fill.classList.remove('good', 'warning', 'critical', 'unknown');
                fill.classList.add(!validPercentage ? 'unknown' : level < 10 ? 'critical' : level <= 20 ? 'warning' : 'good');
            }
        }
    }

    function afficherIndisponible(message) {
        const statusDot = document.getElementById('global-status');
        const statusText = document.getElementById('global-status-text');
        if (statusDot) statusDot.className = 'dot offline';
        if (statusText) statusText.textContent = message;
        setCardData('temp', 'INCONNU', '—', 'INCONNU');
        setCardData('light', 'INCONNU', '—', 'INCONNU');
        setCardData('battery', 'INCONNU', '—', 'INCONNU');
    }

    async function telechargerJournaux() {
        try {
            const response = await fetch(`${LOG_URL}?limit=500`, { cache: 'no-store' });
            if (!response.ok) throw new Error(`logs_http_${response.status}`);
            const blob = new Blob([JSON.stringify(await response.json(), null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const lien = document.createElement('a');
            lien.href = url;
            lien.download = `smartoffice-logs-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
            lien.click();
            URL.revokeObjectURL(url);
            journaliserWeb('info', 'logs_downloaded', {});
        } catch (error) {
            journaliserWeb('error', 'logs_download_failed', { message: error.message });
            document.getElementById('alert-text').textContent = `Téléchargement des journaux impossible : ${error.message}`;
        }
    }
    if (downloadLogsBtn) downloadLogsBtn.addEventListener('click', telechargerJournaux);

    async function fetchData() {
        if (lectureEnCours) return;
        lectureEnCours = true;
        try {
            const response = await fetch(API_URL, { cache: 'no-store' });
            if (!response.ok) throw new Error(`api_http_${response.status}`);
            const data = await response.json();
            if (!Array.isArray(data.measurements)) throw new Error('api_invalid_measurements');

            const etatApi = data.stale || data.measurements.length === 0 ? 'stale' : 'online';
            if (etatApi !== derniereSanteApi) {
                journaliserWeb(etatApi === 'online' ? 'info' : 'warn', `api_${etatApi}`, {
                    connection: data.connection || 'unknown',
                    measurementCount: data.measurements.length
                });
                derniereSanteApi = etatApi;
            }

            const statusDot = document.getElementById('global-status');
            const statusText = document.getElementById('global-status-text');
            const alerts = document.getElementById('alert-text');
            const online = data.connection === 'online';
            if (statusDot) statusDot.className = online ? 'dot online' : 'dot offline';
            if (statusText) statusText.textContent = data.connectionLabel || 'Etat indisponible';
            const update = document.getElementById('lastUpdate');
            if (update) update.textContent = data.receivedLabel || '--';

            const cardIds = {
                'climatiseur-1': 'temp',
                'eclairage-1': 'light',
                'batterie-1': 'battery'
            };
            for (const measure of data.measurements) {
                const cardId = cardIds[measure.equipmentId];
                if (cardId) setCardData(
                    cardId, measure.state, measure.displayValue, measure.displayState,
                    cardId === 'battery' ? measure.value : null
                );
            }
            if (alerts) alerts.textContent = (data.alerts || []).length
                ? `Alerte : ${data.alerts.join(' | ')}`
                : 'Aucune alerte pour le moment.';
        } catch (error) {
            afficherIndisponible('Serveur/API injoignable');
            const alerts = document.getElementById('alert-text');
            if (alerts) alerts.textContent = `Erreur de communication : ${error.message}`;
            journaliserWeb('error', 'api_request_failed', { message: error.message });
        } finally {
            lectureEnCours = false;
        }
    }

    journaliserWeb('info', 'dashboard_loaded', { page: 'dashboard.html' });
    fetchData();
    setInterval(fetchData, 2500);
}
