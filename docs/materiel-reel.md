# Guide de Câblage et Spécifications du Matériel Réel — SmartOffice

Ce document décrit en détail l'intégration physique, le câblage électrique et le conditionnement des capteurs réels sur la carte de développement **ESP32 DevKit V1** pour le déploiement du système **SmartOffice**.

---

## 1. Tableau d'Affectation des Broches (Pinout ESP32)

| Broche ESP32 | Direction | Composant Physique | Protocole / Interface | Description du Rôle |
| :--- | :---: | :--- | :--- | :--- |
| **GPIO 34** | Entrée | **Pince SCT-013** | Analogique (ADC1_CH6) | Mesure du courant alternatif du ventilateur (via circuit de décalage DC à 1.65 V) |
| **GPIO 35** | Entrée | **Photorésistance (LDR)** | Analogique (ADC1_CH7) | Mesure de l'éclairage ambiant (pont diviseur avec résistance $10\text{ k}\Omega$) |
| **GPIO 15** | Entrée/Sortie | **Sonde DS18B20 (DQ)** | Bus 1-Wire numérique | Acquisition de la température de soufflage du climatiseur (Pull-up $4.7\text{ k}\Omega$) |
| **GPIO 25** | Sortie | **LED Verte (Ventilateur)** | Numérique (TOR) | Indicateur d'état en marche du ventilateur (avec résistance $220\ \Omega$) |
| **GPIO 26** | Sortie | **LED Verte (Lampe)** | Numérique (TOR) | Indicateur d'état allumé de la lampe (avec résistance $220\ \Omega$) |
| **GPIO 27** | Sortie | **LED Bleue (Climatiseur)**| Numérique (TOR) | Indicateur de refroidissement actif du climatiseur (avec résistance $220\ \Omega$) |
| **3V3** | Alimentation | Rails VCC capteurs | Alimentation 3.3 V continu | Alimentation stabilisée pour les capteurs et ponts diviseurs |
| **GND** | Masse | Masse commune | Référence 0 V | Masse commune reliant l'ESP32, les capteurs et les circuits d'adaptation |

---

## 2. Câblage du Capteur de Luminosité : Photorésistance (LDR) Analogique

L'éclairage est supervisé par une **photorésistance (LDR)** montée en pont diviseur de tension connecté sur l'entrée analogique **GPIO 35 (ADC1_CH7)** :

### 2.1 Schéma de Câblage
* **Patte 1 de la LDR** $\rightarrow$ Reliée directement à l'alimentation **3.3 V**.
* **Patte 2 de la LDR** $\rightarrow$ Reliée à la fois :
  1. Au **GPIO 35** de l'ESP32.
  2. À une résistance de rappel de **$10\text{ k}\Omega$**, dont l'autre extrémité est reliée au **GND** (masse).

```
          3.3V
           │
         [LDR]
           │
           ├─── GPIO 35 (ADC1 ESP32)
           │
        [10 kΩ]
           │
          GND
```

### 2.2 Principe et Règle d'Évaluation (Option B)
Sous l'effet d'une source lumineuse directe (ex: lampe LED allumée), la résistance de la LDR chute. La tension aux bornes du diviseur varie proportionnellement. Conformément aux calibrations de la décision **D5** (Option B) :
* **Lampe allumée** : Valeur ADC $< 600$ (la LED verte sur GPIO 26 s'allume).
* **Lampe éteinte (obscurité)** : Valeur ADC $\ge 600$ (la LED verte sur GPIO 26 s'éteint).

---

## 3. Circuit d'Adaptation et de Conditionnement de la Pince SCT-013

### 3.1 Problématique Électrique
La pince ampèremétrique **SCT-013-000** est un transformateur de courant (TC) non-invasif générant un courant secondaire alternatif sinusoïdal proportionnel au courant primaire.
L'ADC de l'ESP32 impose deux contraintes strictes :
1. **Plage de tension strictement positive** : $0\text{ V} \dots 3.3\text{ V}$ (toute tension négative endommagerait l'entrée analogique).
2. **Mesure en tension uniquement** : L'ADC échantillonne une différence de potentiel.

### 3.2 Schéma et Rôle des Composants

```
             3.3V (ESP32)
                │
               [R1: 10 kΩ]
                │
                ├───(+)─[C1: 10 µF]─── GND (Masse)
                │
                ├───[R_burden: 100 Ω]───┐
                │                       │
      SCT-013 (Borne 1)       SCT-013 (Borne 2)
                                        │
                                        ▼
                                 GPIO 34 (ADC1_CH6)
```

#### Rôle précis des composants :
* **Deux résistances $R_1 = 10\text{ k}\Omega$ et $R_2 = 10\text{ k}\Omega$ (Diviseur de tension)** :  
  Créent un point milieu de polarisation (masse virtuelle) centré à mi-tension d'alimentation :
  $$V_{\text{offset}} = 3.3\text{ V} \times \frac{10\text{ k}\Omega}{10\text{ k}\Omega + 10\text{ k}\Omega} = 1.65\text{ V}$$
  Le signal alternatif oscille ainsi symétriquement autour de 1.65 V ($1.65\text{ V} \pm V_{\text{peak}}$), restant confiné en toute sécurité dans l'intervalle $0 \dots 3.3\text{ V}$.
* **Condensateur de découplage $C_1 = 10\ \mu\text{F}$** :  
  Maintient la stabilité du point milieu à 1.65 V en offrant une basse impédance pour les signaux alternatifs à 50 Hz et en filtrant les bruits résiduels.
* **Résistance de charge (*Burden resistor*) $R_{\text{burden}} = 100\ \Omega$** :  
  Connectée en parallèle aux bornes du secondaire du transformateur de courant. Elle convertit le courant induit en tension mesurable selon la loi d'Ohm ($U = R \times I$).

### 3.3 Règle de Sécurité pour la Pince SCT-013
> ⚠️ **IMPORTANT : Règle de pose de la pince ampèremétrique**  
> La pince doit impérativement enserrer **uniquement le conducteur de Phase** (ou uniquement le Neutre) sur une rallonge dénudée extérieurement ou une goulotte dédiée. Si la pince enserre un câble bipolaire complet (Phase + Neutre), les flux magnétiques opposés s'annulent et la mesure reste nulle ($0\text{ A}$).

---

## 4. Câblage de la Sonde de Température DS18B20 (Bus OneWire)

La sonde thermique numérique **DS18B20** est encapsulée en boîtier étanche en acier inoxydable pour être fixée directement sur la grille de soufflage du climatiseur :

* **Fil Rouge (VDD)** $\rightarrow$ `3V3` de l'ESP32
* **Fil Noir (GND)** $\rightarrow$ `GND` commun
* **Fil Jaune / Blanc (DQ - Données)** $\rightarrow$ **GPIO 15** de l'ESP32
* **Résistance de rappel (*Pull-up*)** : Une résistance de **$4.7\text{ k}\Omega$** doit obligatoirement être connectée entre la broche de données (**GPIO 15**) et l'alimentation **3.3 V**. Sans cette résistance, la ligne de données flotte et la sonde retourne systématiquement l'erreur `-127.0°C` (`DEVICE_DISCONNECTED_C`).

---

## 5. Câblage des Actionneurs de Signalisation (LEDs)

Trois LEDs montées sur le boîtier de supervision permettent un diagnostic immédiat sur site :

1. **LED Verte (Ventilateur)** : Anode sur **GPIO 25** via une résistance de $220\ \Omega$, cathode au `GND`.
2. **LED Verte (Éclairage)** : Anode sur **GPIO 26** via une résistance de $220\ \Omega$, cathode au `GND`.
3. **LED Bleue (Climatiseur)** : Anode sur **GPIO 27** via une résistance de $220\ \Omega$, cathode au `GND`.

---

## 6. Schéma Récapitulatif d'Interconnexion

```
 ┌───────────────────────────────────────────────────────────────┐
 │                          ESP32 DEVKIT                         │
 │                                                               │
 │ [3V3] ────────┬──────────────┬──────────────┬───────────────┐ │
 │               │              │              │               │ │
 │             [LDR]         DS18B20        Pont R1/R2         │ │
 │           (Patte 1)        (VDD)          (10k / 3V3)       │ │
 │               │              │ (R=4.7k)     │               │ │
 │               │              ├──────────────┤               │ │
 │ [GPIO 15] ────┼──────────────┴(DQ)          │               │ │
 │ [GPIO 35] ────┴(Patte 2 LDR)                │               │ │
 │               │                             │               │ │
 │            [10 kΩ]                          │               │ │
 │               │                             │               │ │
 │ [GPIO 34] ────┼─────────────────────┬───────┴─[R_burden]    │ │
 │               │                     │         (100 Ω)       │ │
 │               │                     │            │          │ │
 │               │                  SCT-013──────SCT-013       │ │
 │               │                 (Borne 1)    (Borne 2)      │ │
 │ [GPIO 25] ────┼──[220Ω]───(LED Verte Ventilateur)           │ │
 │ [GPIO 26] ────┼──[220Ω]───(LED Verte Lampe)                 │ │
 │ [GPIO 27] ────┼──[220Ω]───(LED Bleue Clim)                  │ │
 │               │                                             │ │
 │ [GND] ────────┴──────────────┬──────────────┬───────────────┘ │
 └──────────────────────────────┴──────────────┴─────────────────┘
```
