# Guide de Câblage et Spécifications du Matériel Réel — SmartOffice

Ce document décrit l'intégration physique des capteurs sur la carte **ESP32 DevKit V1** pour le déploiement réel du système **SmartOffice**.

---

## 1. Tableau d'Affectation des Broches (Pinout ESP32)

| Broche ESP32 | État | Composant Physique | Protocole / Interface | Description du Rôle |
| :--- | :---: | :--- | :--- | :--- |
| **GPIO 15** | ✅ Câblé | **Sonde DS18B20 (DQ)** | Bus 1-Wire numérique | Température de soufflage du climatiseur (Pull-up $4.7\text{ k}\Omega$) |
| **GPIO 35** | ✅ Câblé | **LDR 1 (Éclairage Salle 1)** | Analogique (ADC1_CH7) | Pont diviseur : LDR côté 3.3 V, résistance $10\text{ k}\Omega$ côté GND |
| **GPIO 32** | ✅ Câblé | **LDR 2 (Éclairage Salle 2)** | Analogique (ADC1_CH4) | Pont diviseur : LDR côté 3.3 V, résistance $10\text{ k}\Omega$ côté GND |
| **GPIO 33** | ✅ Câblé | **LDR 3 (Éclairage Salle 3)** | Analogique (ADC1_CH5) | Pont diviseur : LDR côté 3.3 V, résistance $10\text{ k}\Omega$ côté GND |
| **GPIO 36** | ✅ Câblé | **LDR 4 (Éclairage Salle 4)** | Analogique (ADC1_CH0) | Pont diviseur : LDR côté 3.3 V, résistance $10\text{ k}\Omega$ côté GND |
| **GPIO 25** | ✅ Câblé | **LED Température** | Sortie numérique | Indicateur local de confort thermique ($18^\circ\text{C} \le T \le 25^\circ\text{C}$) |
| **GPIO 34** | ⏳ Phase 2 | **Pince SCT-013** | Analogique (ADC1_CH6) | **Consommation Bâtiment** — Non encore câblé (circuit à réaliser en Phase 2) |
| **3V3 / GND** | ✅ Câblé | Rails d'alimentation | 3.3 V / Masse | Alimentation commune et référence 0 V |

---

## 2. Câblage des 4 Photorésistances (LDR) Analogiques — Logique Directe

Les 4 salles d'éclairage sont supervisées par 4 photorésistances (LDR) raccordées sur les broches ADC1 (compatibles avec l'utilisation simultanée du Wi-Fi).

### 2.1 Schéma de Câblage (identique pour GPIO 35, 32, 33 et 36)
* **Patte 1 de la LDR (en haut)** $\rightarrow$ Reliée directement au rail **3.3 V**.
* **Patte 2 de la LDR (en bas)** $\rightarrow$ Reliée simultanément :
  1. À l'entrée analogique **GPIO 35, 32, 33 ou 36** de l'ESP32.
  2. À une résistance de rappel de **$10\text{ k}\Omega$** dont l'autre extrémité va au **GND**.

```
          3.3V
           │
         [LDR]  (en haut)
           │
           ├─── GPIO 35 / 32 / 33 / 36 (ADC1 ESP32)
           │
        [10 kΩ] (en bas)
           │
          GND
```

### 2.2 Principe Physique et Seuil Validé
Avec ce câblage, la **logique est directe** :
* Plus la luminosité augmente, plus la résistance de la LDR diminue, et plus la tension mesurée par l'ESP32 monte vers $3.3\text{ V}$ ($\text{ADC} \approx 4000$).
* Dans l'obscurité, la tension chute vers $0\text{ V}$ ($\text{ADC} \approx 0$).
* **Seuil retenu côté serveur** : $\text{ADC} > 1500 \rightarrow \text{ON}$ (éclairé), sinon $\text{OFF}$.

---

## 3. Câblage de la Sonde de Température DS18B20 (Bus OneWire)

La sonde numérique étanche **DS18B20** mesure la température du climatiseur :

* **Fil Rouge (VDD)** $\rightarrow$ `3V3` de l'ESP32
* **Fil Noir (GND)** $\rightarrow$ `GND` commun
* **Fil Jaune / Blanc (DQ - Données)** $\rightarrow$ **GPIO 15** de l'ESP32
* **Résistance de rappel (*Pull-up*)** : Une résistance de **$4.7\text{ k}\Omega$** est obligatoirement câblée entre **GPIO 15** et le **3.3 V**. Sans elle, la sonde renvoie `-127.0°C` (transmis en `"ERR"` par l'ESP32).

---

## 4. Capteur de Courant SCT-013 (Consommation Bâtiment — Phase 2 à réaliser)

> ⏳ **Statut actuel** : Pour la démonstration intermédiaire, le capteur **SCT-013 n'est pas encore câblé** pour des raisons matérielles. Le circuit d'adaptation sera réalisé directement sur plaque d'essai lors de la Phase 2 (la simulation sous outil CAO a été abandonnée). La spécification ci-dessous est conservée pour cette prochaine étape.

### 4.1 Principe Physique (Transformateur de Courant)
La pince **SCT-013** mesure la **Consommation Bâtiment** globale par induction magnétique sans contact électrique avec le 230 V. Elle délivre un signal alternatif centré autour de 0 V, qu'il est indispensable de décaler dans la plage positive $0 \dots 3.3\text{ V}$ de l'ESP32.

### 4.2 Schéma d'Adaptation Conservé pour la Phase 2

```
             3.3V (ESP32)
                │
               [R1: 10 kΩ]
                │
                ├───(+)─[C1: 22 µF]─── GND (Masse)
                │
                ├───[R_burden: 100 Ω / 33 Ω]───┐
                │                              │
      SCT-013 (Borne 1)              SCT-013 (Borne 2)
                                               │
                                               ▼
                                        GPIO 34 (ADC1_CH6)
```

* **Pont diviseur $R_1 = 10\text{ k}\Omega$ / $R_2 = 10\text{ k}\Omega$** : Génère le point milieu à $1.65\text{ V}$.
* **Condensateur $C_1 = 22\ \mu\text{F}$** : Stabilise la référence à $1.65\text{ V}$.
* **Résistance de charge (*Burden*) $100\ \Omega$ ou $33\ \Omega$** : Convertit le courant secondaire en tension mesurable.

### 4.3 Options d'Installation Prévues
* **Option 1 (Démo Serveur / Phase de test)** : Pince sur un câble d'alimentation dédié ou une rallonge sacrifiée (Phase isolée) afin de ne pas détériorer la multiprise d'origine de l'entreprise.
* **Option 2 (Tableau Électrique)** : Pose par un électricien habilité sur le circuit général ou un départ spécifique.
