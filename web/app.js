/* Mise a jour des trois cartes SmartOffice depuis l'API. */
const API_URL = '/api/latest';
// Les cles correspondent aux equipmentId renvoyes par /api/latest.
const CARTES_PAR_EQUIPEMENT = {
    'climatiseur-1': 'temp',
    'eclairage-1': 'light',
    'batterie-1': 'battery'
};
const CLASSES_ETAT = {
    ON: 'on',
    OK: 'on',
    PLEINE: 'on',
    OFF: 'off',
    FAIBLE: 'low'
};
let lectureEnCours = false;

// Redirige l'ecran d'accueil vers le tableau de bord.
if (document.querySelector('.splash-body')) {
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 700);
}

if (document.getElementById('cards')) {
    const els = {
        modal: document.getElementById('about-modal'),
        aboutBtn: document.getElementById('about-btn'),
        aboutClose: document.getElementById('about-close'),
        dot: document.getElementById('global-status'),
        statusText: document.getElementById('global-status-text'),
        lastUpdate: document.getElementById('lastUpdate'),
        alertText: document.getElementById('alert-text')
    };

    els.aboutBtn?.addEventListener('click', () => {
        els.modal?.classList.add('open');
        els.modal?.setAttribute('aria-hidden', 'false');
    });
    els.aboutClose?.addEventListener('click', () => {
        els.modal?.classList.remove('open');
        els.modal?.setAttribute('aria-hidden', 'true');
    });

    function afficherCarte(id, state, value, label = state) {
        const card = document.querySelector(`.card[data-id="${id}"]`);
        if (!card) return;
        const valueElement = card.querySelector('.val');
        const stateElement = card.querySelector('.state-text');
        if (valueElement) valueElement.textContent = value ?? '-';
        if (stateElement) stateElement.textContent = label || 'INCONNU';
        card.classList.remove('on', 'off', 'low', 'unknown');
        card.classList.add(CLASSES_ETAT[state] || 'unknown');
    }

    // Met a jour le statut commun aux reponses API et aux erreurs reseau.
    function afficherConnexion(connection, label) {
        if (els.dot) els.dot.className = connection === 'online' ? 'dot online' : 'dot offline';
        if (els.statusText) els.statusText.textContent = label;
    }

    function afficherErreur(message) {
        afficherConnexion('offline', 'Hors ligne');
        for (const id of Object.values(CARTES_PAR_EQUIPEMENT)) {
            afficherCarte(id, 'INCONNU', '-', 'INCONNU');
        }
        if (els.alertText) els.alertText.textContent = message;
    }

    // /api/latest fournit du JSON; une seule requete reste active a la fois.
    async function actualiser() {
        if (lectureEnCours) return;
        lectureEnCours = true;
        try {
            const response = await fetch(API_URL, { cache: 'no-store' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            afficherConnexion(data.connection, data.connectionLabel || 'Etat indisponible');
            if (els.lastUpdate) els.lastUpdate.textContent = data.receivedLabel || '-';

            for (const measure of data.measurements || []) {
                const id = CARTES_PAR_EQUIPEMENT[measure.equipmentId];
                if (!id) continue;
                const value = id === 'light' && Number.isInteger(measure.value)
                    ? `${measure.value}/4`
                    : measure.displayValue;
                afficherCarte(id, measure.state, value, measure.displayState);
            }
            if (els.alertText) {
                els.alertText.textContent = (data.alerts || []).join(' | ') || 'Aucune alerte critique.';
            }
        } catch (error) {
            afficherErreur(`Connexion au serveur impossible : ${error.message}`);
        } finally {
            lectureEnCours = false;
        }
    }

    actualiser();
    setInterval(actualiser, 1000);
}
