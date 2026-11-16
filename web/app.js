const API_URL = "/api/latest"; // Sur Render, l'API est sur le même domaine

// ==========================================
// LOGIQUE DE LA PAGE 1 (SPLASH SCREEN)
// ==========================================
if (document.querySelector('.splash-body')) {
    const loadingText = document.getElementById('loading-text');
    
    async function wakeUpServer() {
        try {
            loadingText.innerText = "Connexion au serveur...";
            // On fait un premier appel pour réveiller Render
            const response = await fetch(API_URL);
            
            if (response.ok) {
                loadingText.innerText = "Connexion réussie ! Redirection...";
                // On attend 1.5 secondes puis on change de page
                setTimeout(() => {
                    window.location.href = "dashboard.html";
                }, 1500);
            } else {
                throw new Error("Serveur indisponible");
            }
        } catch (error) {
            loadingText.innerText = "Erreur de connexion. Nouvelle tentative...";
            // Si Render met du temps à se réveiller, on réessaie toutes les 3 secondes
            setTimeout(wakeUpServer, 3000);
        }
    }
    
    wakeUpServer();
}

// ==========================================
// LOGIQUE DE LA PAGE 2 (DASHBOARD)
// ==========================================
if (document.getElementById('cards')) {
    
    function setCardData(id, state, valueText) {
        const card = document.querySelector(`.card[data-id="${id}"]`);
        if (!card) return;

        // Mise à jour de la valeur
        card.querySelector('.val').innerText = valueText;
        
        // Mise à jour du texte de l'état
        card.querySelector('.state-text').innerText = state;

        // Mise à jour des classes CSS (couleurs)
        card.classList.remove('on', 'off', 'cooling', 'unknown');
        
        if (state === 'ON') card.classList.add('on');
        else if (state === 'OFF') card.classList.add('off');
        else if (state === 'COOLING_DETECTED') card.classList.add('cooling');
        else card.classList.add('unknown');
    }

    async function fetchData() {
        try {
            const response = await fetch(API_URL);
            const data = await response.json();

            // Si on a des données
            if (data && data.measurements) {
                // Mise à jour du statut global (Header)
                document.getElementById('global-status').className = 'dot online';
                document.getElementById('global-status-text').innerText = 'En ligne';
                document.getElementById('lastUpdate').innerText = new Date().toLocaleTimeString();

                // Mise à jour des cartes
                data.measurements.forEach(m => {
                    if (m.type === 'current') setCardData('fan', m.state, m.value + ' A');
                    if (m.type === 'light') setCardData('light', m.state, m.value + ' Lux');
                    if (m.type === 'temperature') setCardData('temp', m.state, m.value + ' °C');
                });
            }
        } catch (error) {
            console.error("Erreur de récupération des données", error);
            // En cas de perte de connexion
            document.getElementById('global-status').className = 'dot offline';
            document.getElementById('global-status-text').innerText = 'Hors ligne';
        }
    }

    // Lancer la récupération au chargement, puis toutes les 3 secondes
    fetchData();
    setInterval(fetchData, 3000);
}