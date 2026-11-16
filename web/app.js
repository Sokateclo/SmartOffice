const API_URL = "/api/latest"; // Relatif, fonctionne sur Render et en local

// ==========================================
// LOGIQUE DE LA PAGE 1 (SPLASH SCREEN)
// ==========================================
if (document.querySelector('.splash-body')) {
    const loadingText = document.getElementById('loading-text');
    
    async function init() {
        loadingText.innerText = "Connexion au serveur...";
        try {
            // On lance un appel pour réveiller le serveur
            await fetch(API_URL, { cache: 'no-store' });
        } catch (e) {
            console.log("Serveur en cours de réveil (Cold Start Render)...");
        }
        
        // Quoi qu'il arrive, on passe au dashboard après 2 secondes
        loadingText.innerText = "Initialisation de l'interface...";
        setTimeout(() => {
            window.location.href = "dashboard.html";
        }, 2000);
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
            
            // Si le serveur répond avec une erreur HTTP (ex: 502 Bad Gateway)
            if (!response.ok) throw new Error("Serveur injoignable");
            
            const data = await response.json();

            // Si on a des vraies données de mesures
            if (data && data.measurements && data.measurements.length > 0) {
                document.getElementById('global-status').className = 'dot online';
                document.getElementById('global-status-text').innerText = 'En ligne';
                document.getElementById('lastUpdate').innerText = new Date().toLocaleTimeString();

                data.measurements.forEach(m => {
                    if (m.type === 'current') setCardData('fan', m.state, m.value + ' A');
                    if (m.type === 'light') setCardData('light', m.state, m.value + ' Lux');
                    if (m.type === 'temperature') setCardData('temp', m.state, m.value + ' °C');
                });
            } else {
                // Le serveur est en ligne, mais n'a pas encore reçu de données de Wokwi
                document.getElementById('global-status').className = 'dot online';
                document.getElementById('global-status-text').innerText = 'En attente de données...';
            }
        } catch (error) {
            // Vrai problème : le serveur Render est éteint ou on a perdu internet
            document.getElementById('global-status').className = 'dot offline';
            document.getElementById('global-status-text').innerText = 'Hors ligne';
        }
    }

    fetchData();
    setInterval(fetchData, 3000);
}