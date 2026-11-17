// ... (Le début de ton code app.js reste identique) ...

    async function fetchData() {
        try {
            const response = await fetch(API_URL, { cache: 'no-store' });
            const data = await response.json();

            // Si le serveur dit que les données sont périmées (stale)
            if (data.stale || !data.measurements) {
                document.getElementById('global-status').className = 'dot offline';
                document.getElementById('global-status-text').innerText = 'Hors ligne (Données périmées)';
                
                // On remet les cartes en "INCONNU" pour ne pas afficher de fausses infos
                setCardData('fan', 'INCONNU', '—');
                setCardData('light', 'INCONNU', '—');
                setCardData('temp', 'INCONNU', '—');
                return; 
            }

            // Si on a des données fraîches
            document.getElementById('global-status').className = 'dot online';
            document.getElementById('global-status-text').innerText = 'En ligne';
            document.getElementById('lastUpdate').innerText = new Date().toLocaleTimeString();

            data.measurements.forEach(m => {
                if (m.type === 'current') setCardData('fan', m.state, m.value + ' A');
                if (m.type === 'light') setCardData('light', m.state, m.value + ' Lux');
                if (m.type === 'temperature') setCardData('temp', m.state, m.value + ' °C');
            });

        } catch (error) {
            document.getElementById('global-status').className = 'dot offline';
            document.getElementById('global-status-text').innerText = 'Hors ligne (Serveur injoignable)';
        }
    }

// ... (La suite reste identique) ...