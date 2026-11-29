/* Mise a jour des trois cartes SmartOffice depuis l'API. */
const API_URL = '/api/latest';
let lectureEnCours = false;

if (document.querySelector('.splash-body')) {
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 700);
}

if (document.getElementById('cards')) {
    const modal = document.getElementById('about-modal');
    const boutonAPropos = document.getElementById('about-btn');
    const boutonFermer = document.getElementById('about-close');
    boutonAPropos?.addEventListener('click', () => {
        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
    });
    boutonFermer?.addEventListener('click', () => {
        modal.classList.remove('open');
        modal.setAttribute('aria-hidden', 'true');
    });

    function afficherCarte(id, state, value, label = state) {
        const card = document.querySelector(`.card[data-id="${id}"]`);
        if (!card) return;
        const valueElement = card.querySelector('.val');
        const stateElement = card.querySelector('.state-text');
        if (valueElement) valueElement.textContent = value ?? '-';
        if (stateElement) stateElement.textContent = label || 'INCONNU';
        card.classList.remove('on', 'off', 'low', 'unknown');
        if (state === 'ON' || state === 'OK' || state === 'PLEINE') card.classList.add('on');
        else if (state === 'OFF') card.classList.add('off');
        else if (state === 'FAIBLE') card.classList.add('low');
        else card.classList.add('unknown');
    }

    function afficherErreur(message) {
        const dot = document.getElementById('global-status');
        const status = document.getElementById('global-status-text');
        if (dot) dot.className = 'dot offline';
        if (status) status.textContent = 'Hors ligne';
        afficherCarte('temp', 'INCONNU', '-', 'INCONNU');
        afficherCarte('light', 'INCONNU', '-', 'INCONNU');
        afficherCarte('battery', 'INCONNU', null, 'INCONNU');
        document.getElementById('alert-text').textContent = message;
    }

    async function actualiser() {
        if (lectureEnCours) return;
        lectureEnCours = true;
        try {
            const response = await fetch(API_URL, { cache: 'no-store' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            const statusDot = document.getElementById('global-status');
            const statusText = document.getElementById('global-status-text');
            if (statusDot) statusDot.className = data.connection === 'online' ? 'dot online' : 'dot offline';
            if (statusText) statusText.textContent = data.connectionLabel || 'Etat indisponible';
            document.getElementById('lastUpdate').textContent = data.receivedLabel || '-';

            const cartes = { 'climatiseur-1': 'temp', 'eclairage-1': 'light', 'batterie-1': 'battery' };
            for (const measure of data.measurements || []) {
                const id = cartes[measure.equipmentId];
                if (!id) continue;
                const value = id === 'light' && Number.isInteger(measure.value)
                    ? `${measure.value}/4`
                    : measure.displayValue;
                afficherCarte(id, measure.state, value, measure.displayState);
            }
            document.getElementById('alert-text').textContent = (data.alerts || []).join(' | ') || 'Aucune alerte critique.';
        } catch (error) {
            afficherErreur(`Connexion au serveur impossible : ${error.message}`);
        } finally {
            lectureEnCours = false;
        }
    }

    actualiser();
    setInterval(actualiser, 1000);
}
