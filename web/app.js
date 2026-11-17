const API_URL = "/api/latest"; 

// ==========================================
// LOGIQUE DE LA PAGE 1 (SPLASH SCREEN)
// ==========================================
if (document.querySelector('.splash-body')) {
    const loadingText = document.getElementById('loading-text');
    
    async function init() {
        loadingText.innerText = "Connexion au serveur...";
        try {
            await fetch(API_URL, { cache: 'no-store' });
        } catch (e) {
            console.log("Serveur en cours de réveil...");
        }
        
        loadingText.innerText = "Initialisation de l'interface...";
        setTimeout(() => {
            window.location.href = "dashboard.html";
        }, 1500);
    }
    
    init();
}

// ==========================================
// LOGIQUE DE LA PAGE 2 (DASHBOARD)
// ==========================================
if (document.getElementById('cards')) {
    
    function setCardData(id, state, valueText) {
        const card = document.querySelector(`.card[data-id="${id}"]`);
        if (!card) return;

        card.querySelector('.val').innerText = valueText;
        card.querySelector('.state-text').innerText = state;

        card.classList.remove('on', 'off', 'cooling', 'unknown');
        
        if (state === 'ON') card.classList.add('on');
        else if (state === 'OFF') card.classList.add('off');
        else if (state === 'COOLING_DETECTED') card.classList.add('cooling');
        else card.classList.add('unknown');
    }

    async function fetchData() {
        try {
            const response = await fetch(API_URL, { cache: 'no-store' });
            const data = await response.json();

            // --- GESTION DES DONNÉES PÉRIMÉES (STALE) ---
            if (data.stale || !data.measurements) {
                document.getElementById('global-status').className = 'dot offline';
                document.getElementById('global-status-text').innerText = 'Hors ligne (Données périmées)';
                document.getElementById('alert-text').innerText = "Aucune alerte pour le moment.";
                
                setCardData('fan', 'INCONNU', '—');
                setCardData('light', 'INCONNU', '—');
                setCardData('temp', 'INCONNU', '—');
                return; 
            }

            // --- DONNÉES FRAÎCHES ---
            document.getElementById('global-status').className = 'dot online';
            document.getElementById('global-status-text').innerText = 'En ligne';
            document.getElementById('lastUpdate').innerText = new Date().toLocaleTimeString();

            let alerteTexte = "Aucune alerte pour le moment.";

            data.measurements.forEach(m => {
                if (m.type === 'current') setCardData('fan', m.state, m.value + ' A');
                if (m.type === 'light') setCardData('light', m.state, m.value + ' Lux');
                
                if (m.type === 'temperature') {
                    if (m.state === 'INCONNU') {
                        setCardData('temp', 'INCONNU', 'Capteur HS');
                        alerteTexte = "⚠️ Alerte : Le capteur du climatiseur est défaillant !";
                    } else {
                        setCardData('temp', m.state, m.value + ' °C');
                    }
                }
            });

            document.getElementById('alert-text').innerText = alerteTexte;

        } catch (error) {
            document.getElementById('global-status').className = 'dot offline';
            document.getElementById('global-status-text').innerText = 'Hors ligne (Serveur injoignable)';
        }
    }

    fetchData();
    setInterval(fetchData, 3000);
}