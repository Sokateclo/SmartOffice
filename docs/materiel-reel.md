# Guide de Câblage et Spécifications du Matériel Réel — SmartOffice (MVP)

Ce document décrit le câblage physique retenu pour la démonstration finale **MVP (1 pièce)** sur la carte **ESP32 DevKit V1**.

---

## 1. Tableau d'Affectation des Broches (Pinout MVP)

| Broche ESP32 | État | Composant Physique | Protocole / Interface | Description du Rôle |
| :--- | :---: | :--- | :--- | :--- |
| **GPIO 15** | ✅ Câblé | **Sonde DS18B20 (DQ)** | Bus 1-Wire numérique | Température de la pièce (Pull-up $4.7\text{ k}\Omega$ vers 3.3 V) |
| **GPIO 35** | ✅ Câblé | **Photorésistance (LDR)** | Analogique (ADC1_CH7) | État de l'éclairage de la pièce (LDR côté 3.3 V, résistance $10\text{ k}\Omega$ au GND) |
| **GPIO 25** | ✅ Câblé | **LED Température** | Sortie numérique | Indicateur local de confort thermique ($18^\circ\text{C} \le T \le 25^\circ\text{C}$) |
| **3V3 / GND** | ✅ Câblé | Rails d'alimentation | 3.3 V / Masse | Alimentation commune et référence 0 V |

---

## 2. Câblage de la Sonde de Température DS18B20 (GPIO 15)

La sonde numérique étanche **DS18B20** mesure la température ambiante ou au soufflage :

* **Fil Rouge (VDD)** $\rightarrow$ `3V3` de l'ESP32
* **Fil Noir (GND)** $\rightarrow$ `GND` commun
* **Fil Jaune / Blanc (DQ - Données)** $\rightarrow$ **GPIO 15** de l'ESP32
* **Résistance de rappel (*Pull-up*)** : Une résistance de **$4.7\text{ k}\Omega$** est obligatoirement câblée entre **GPIO 15** et le **3.3 V**. Sans elle, la sonde renvoie `-127.0°C` (transmis en `"ERR"` par l'ESP32).

---

## 3. Câblage de la Photorésistance (LDR) Unique (GPIO 35)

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

* **Logique directe** : Lumière forte $\rightarrow$ ADC haut ($\approx 4000$) ; obscurité $\rightarrow$ ADC bas ($\approx 0$).
* **Seuil validé** : $\text{ADC} > 1500 \rightarrow \text{ON}$ (éclairé), sinon $\text{OFF}$.

---

## 4. Perspectives d'Extension (Hors Périmètre MVP)

Pour des raisons de contraintes matérielles et de calendrier, les composants suivants sont retirés du démonstrateur final mais restent documentés comme **perspectives d'extension** :

### 4.1 Extension Multi-Zones (3 LDR supplémentaires)
L'ESP32 dispose d'autres canaux ADC1 compatibles Wi-Fi (**GPIO 32, GPIO 33, GPIO 36**) permettant de superviser jusqu'à 4 zones d'éclairage simultanément avec le même montage pont diviseur $10\text{ k}\Omega$.

### 4.2 Extension Mesure de Courant : Pince SCT-013 (GPIO 34)
La mesure de consommation électrique globale (**Consommation Bâtiment**) via une pince ampèremétrique non-invasive **SCT-013** sur **GPIO 34 (ADC1_CH6)** nécessitera la réalisation sur plaque d'essai du circuit d'adaptation suivant :
* **Pont diviseur $10\text{ k}\Omega / 10\text{ k}\Omega$** pour centrer le signal alternatif autour d'une masse virtuelle à $1.65\text{ V}$.
* **Condensateur de découplage $22\ \mu\text{F}$** entre le point milieu et le GND.
* **Résistance de charge (*Burden*) $100\ \Omega$ ou $33\ \Omega$** aux bornes de la pince.
* **Pose sécurisée** : Enserrer uniquement la Phase isolée sur un câble d'extension dédié (ou installation au tableau électrique par un électricien habilité).
