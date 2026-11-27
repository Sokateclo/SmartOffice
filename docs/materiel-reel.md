# Guide de Câblage et Spécifications du Matériel Réel — SmartOffice (MVP)

Ce document décrit le câblage physique définitif retenu pour la démonstration **MVP (1 salle, 2 capteurs, 2 LEDs)** sur la carte **ESP32 DevKit V1**.

---

## 1. Alimentation Portative (6V sur broche VIN)

Afin de rendre le dispositif entièrement autonome et transportable dans la salle :
* **Source d'énergie** : Coupleur de **4 piles alcalines de 1.5 V** en série, fournissant une tension totale de **6.0 V**.
* **Raccordement** :
  * Pôle positif ($+6\text{ V}$) $\rightarrow$ Broche **VIN** de l'ESP32 (alimente le régulateur LDO interne AMS1117 qui abaisse proprement la tension à $3.3\text{ V}$).
  * Pôle négatif ($\text{GND}$) $\rightarrow$ Broche **GND** commune du montage.

---

## 2. Tableau d'Affectation des Broches (Pinout MVP)

| Broche ESP32 | État | Composant Physique | Protocole / Interface | Description du Rôle |
| :--- | :---: | :--- | :--- | :--- |
| **VIN** | Câblé | **Boîtier 4 piles × 1.5V (6V)** | Alimentation DC | Alimentation portative externe |
| **GPIO 15** | Câblé | **Sonde DS18B20 (DQ)** | Bus 1-Wire numérique | Température de la salle (Pull-up $4.7\text{ k}\Omega$ vers 3.3 V) |
| **GPIO 35** | Câblé | **Photorésistance (LDR)** | Analogique (ADC1_CH7) | État de l'éclairage (LDR côté 3.3 V, résistance $10\text{ k}\Omega$ au GND) |
| **GPIO 25** | Câblé | **LED Température** | Sortie numérique | Indicateur local de climatisation fonctionnelle ($T \le 29.0^\circ\text{C}$, + $220\ \Omega$) |
| **GPIO 26** | Câblé | **LED Lumière** | Sortie numérique | Indicateur local d'éclairage actif ($\text{ADC} > 1000$, + $220\ \Omega$) |
| **3V3 / GND** | Câblé | Rails capteurs / LEDs | 3.3 V / Masse | Alimentation logique des capteurs et référence 0 V commune |

---

## 3. Câblage de la Sonde de Température DS18B20 (GPIO 15)

La sonde numérique étanche **DS18B20** mesure la température ambiante de la salle :

* **Fil Rouge (VDD)** $\rightarrow$ `3V3` de l'ESP32
* **Fil Noir (GND)** $\rightarrow$ `GND` commun
* **Fil Jaune / Blanc (DQ - Données)** $\rightarrow$ **GPIO 15** de l'ESP32
* **Résistance de rappel (*Pull-up*)** : Une résistance de **$4.7\text{ k}\Omega$** est obligatoirement câblée entre **GPIO 15** et le **3.3 V**. Sans elle, la sonde renvoie `-127.0°C` (transmis en `"ERR"` par l'ESP32).

* **Seuil métier** : $T \le 29.0^\circ\text{C} \rightarrow$ `ON` (climatisation fonctionnelle), sinon $T > 29.0^\circ\text{C} \rightarrow$ `OFF` (alerte surchauffe).

---

## 4. Câblage de la Photorésistance (LDR) Unique (GPIO 35)

L'éclairage de la salle est supervisé par une unique photorésistance (LDR) raccordée sur l'entrée analogique **GPIO 35 (ADC1_CH7)**, compatible avec le Wi-Fi :

* **Patte 1 de la LDR (en haut)** $\rightarrow$ Reliée directement au rail **3.3 V**.
* **Patte 2 de la LDR (en bas)** $\rightarrow$ Reliée simultanément :
  1. Au **GPIO 35** de l'ESP32.
  2. À une résistance de **$10\text{ k}\Omega$** allant au **GND**.

```
          3.3V
           │
         [LDR]  (en haut)
           │
           ├─── GPIO 35 (ADC1_CH7)
           │
        [10 kΩ] (en bas)
           │
          GND
```

* **Logique directe** : Lumière forte $\rightarrow$ ADC haut ; obscurité $\rightarrow$ ADC bas.
* **Seuil validé** : $\text{ADC} > 1000 \rightarrow$ `ON` (pièce éclairée), sinon `OFF`.

---

## 5. Câblage des 2 LEDs de Signalisation Locale

* **LED Température (`GPIO 25`)** : Anode sur `GPIO 25` via une résistance de $220\ \Omega$, cathode au `GND`. S'allume si $T \le 29.0^\circ\text{C}$ (clim fonctionnelle).
* **LED Lumière (`GPIO 26`)** : Anode sur `GPIO 26` via une résistance de $220\ \Omega$, cathode au `GND`. S'allume si $\text{ADC} > 1000$.
