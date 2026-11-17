# Registre des Décisions

| Date | Décision | Justification |
| :--- | :--- | :--- |
| 16/11 | Choix de l'ESP32 plutôt que l'ESP8266 | L'ESP8266 n'a qu'une seule entrée analogique. L'ESP32 en a 18 et possède un double-cœur (idéal pour le temps réel avec Wi-Fi). |
| 16/11 | Envoi de texte brut (CSV) au lieu de JSON | Le JSON fragmentait la mémoire de l'ESP32 (Strings). Le texte brut est ultra-léger. C'est le serveur qui reconstruit le JSON. |
| 16/11 | Code Arduino non-bloquant (`millis()`) | Les `delay()` bloquaient le processeur et empêchaient les LEDs de réagir instantanément. Le code non-bloquant garantit le temps réel. |
| 17/11 | Ajout d'UptimeRobot | Le serveur Render gratuit se met en veille (Cold Start). UptimeRobot le ping toutes les 5 min pour le garder éveillé. |
| 17/11 | Gestion du "Stale" (Données périmées) | Conformité au cahier des charges (Section 6) : Un équipement dont on n'a plus de nouvelles passe en INCONNU, il n'est pas considéré comme éteint. |