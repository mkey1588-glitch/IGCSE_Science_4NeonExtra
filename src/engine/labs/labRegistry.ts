import * as THREE from 'three';
import { LabControlSpec, LabEngineType, LabRuntimeContext, LabTelemetry } from '../../types/curriculum';
import {
  B6_DEFAULTS,
  B8_DEFAULTS,
  evaluateB6Photosynthesis,
  evaluateB8Potometer,
} from '../../models/biodomeModels';
import { ILabSimulation } from './LabBase';
import { BioCellLab } from './BioCellLab';
import { BioEcoLab } from './BioEcoLab';
import { BioPhysioLab } from './BioPhysioLab';
import { BioGeneticsLab } from './BioGeneticsLab';
import { ChemKineticsLab } from './ChemKineticsLab';
import { ChemAtomLab } from './ChemAtomLab';
import { ChemAnalysisLab } from './ChemAnalysisLab';
import { ChemOrganicLab } from './ChemOrganicLab';
import { PhysMechanicsLab } from './PhysMechanicsLab';
import { PhysWavesLab } from './PhysWavesLab';
import { PhysElectricLab } from './PhysElectricLab';
import { PhysCosmicLab } from './PhysCosmicLab';

export interface LabPresetSpec {
  title: string;
  apparatus: string;
  controls: LabControlSpec[];
}

export function createLabSimulation(engine: LabEngineType): ILabSimulation {
  switch (engine) {
    case 'bio-cell':
      return new BioCellLab();
    case 'bio-eco':
      return new BioEcoLab();
    case 'bio-physio':
      return new BioPhysioLab();
    case 'bio-genetics':
      return new BioGeneticsLab();
    case 'chem-kinetics':
      return new ChemKineticsLab();
    case 'chem-atom':
      return new ChemAtomLab();
    case 'chem-analysis':
      return new ChemAnalysisLab();
    case 'chem-organic':
      return new ChemOrganicLab();
    case 'phys-mechanics':
      return new PhysMechanicsLab();
    case 'phys-waves':
      return new PhysWavesLab();
    case 'phys-electric':
      return new PhysElectricLab();
    case 'phys-cosmic':
      return new PhysCosmicLab();
  }
}

export function getLabPresetSpec(preset: string): LabPresetSpec {
  switch (preset) {
    case 'b1-classification':
    case 'b2-cells':
    case 'b3-osmosis':
      return {
        title: preset === 'b2-cells' ? '3D Optical Microscopy & Cell Ultrastructure' : '3D Plant Cell Osmosis & Turgor Chamber',
        apparatus: 'Cutaway plant cell with cellulose wall, partially permeable membrane, central vacuole, chloroplasts & live H₂O particle flow.',
        controls: [
          { id: 'externalSalt', label: 'External Seawater Salt Concentration', unit: '% NaCl', min: 0, max: 5, step: 0.1, defaultValue: preset === 'b3-osmosis' ? 3.5 : 0.4 },
          { id: 'magnification', label: 'Microscope Magnification (M = I/A)', unit: '×', min: 100, max: 1000, step: 50, defaultValue: preset === 'b2-cells' ? 250 : 600 },
        ],
      };

    case 'b4-molecules':
      return {
        title: '3D Biochemical Food-Test Reagent Rack',
        apparatus: 'Four glass assay tubes running live Iodine, heated Benedict’s, Biuret, and Ethanol Emulsion color-shift diagnostics.',
        controls: [
          {
            id: 'sampleType',
            label: 'Bakery Food Sample',
            unit: '',
            min: 0,
            max: 3,
            step: 1,
            defaultValue: 0,
            kind: 'select',
            choices: [
              { value: 0, label: '0: Plain Flour (Starch)' },
              { value: 1, label: '1: Soy Honey Shake (Sugar + Protein)' },
              { value: 2, label: '2: Sourdough Blend (Starch + Reducing Sugar)' },
              { value: 3, label: '3: Olive Seed Paste (Protein + Lipid)' },
            ],
          },
          { id: 'waterBathTemp', label: 'Benedict’s Water Bath Temp', unit: '°C', min: 20, max: 95, step: 5, defaultValue: 25 },
        ],
      };

    case 'b5-enzymes':
      return {
        title: '3D Lock-and-Key Enzyme Active-Site Reactor',
        apparatus: 'Globular protein catalyst with complementary active site that physically unfolds and denatures under thermal stress.',
        controls: [
          { id: 'temperature', label: 'Body / Reactor Temperature', unit: '°C', min: 10, max: 65, step: 1, defaultValue: 52 },
          { id: 'ph', label: 'Solution pH', unit: 'pH', min: 2, max: 12, step: 0.2, defaultValue: 7.2 },
        ],
      };

    case 'b10-immunity':
    case 'b15-antibiotics':
      return {
        title: preset === 'b10-immunity' ? '3D Antigen-Antibody & Herd Immunity Chamber' : '3D Antibiotic Stewardship & MRSA Lab',
        apparatus: '3D pathogen swarm comparing susceptible bacteria, mutated resistant strains, and non-cellular viruses.',
        controls: [
          { id: 'coverage', label: preset === 'b10-immunity' ? 'Population Vaccination Coverage' : 'Antibiotic Course Completion', unit: '%', min: 0, max: 100, step: 5, defaultValue: 45 },
          ...(preset === 'b15-antibiotics'
            ? [
                {
                  id: 'pathogenType',
                  label: 'Target Microbe Type',
                  unit: '',
                  min: 0,
                  max: 1,
                  step: 1,
                  defaultValue: 1,
                  kind: 'select' as const,
                  choices: [
                    { value: 0, label: 'Bacteria (Cell Wall Present)' },
                    { value: 1, label: 'Influenza Virus (No Cell Wall)' },
                  ],
                },
              ]
            : []),
        ],
      };

    case 'b21-biotech':
      return {
        title: '3D Industrial Sterile Bioreactor & Fermenter',
        apparatus: 'Jacket-cooled glass fermenter with motorized stirring impeller, air sparger, and live recombinant yield telemetry.',
        controls: [
          { id: 'fermentTemp', label: 'Cooling Jacket Temp', unit: '°C', min: 15, max: 55, step: 1, defaultValue: 48 },
          { id: 'aeration', label: 'Sterile O₂ Air Sparger', unit: '%', min: 10, max: 100, step: 5, defaultValue: 40 },
        ],
      };

    case 'b6-photosynthesis':
      return {
        title: '3D Elodea Photosynthesis Limiting-Factor Bench',
        apparatus: 'Movable LED grow-lamp, aquatic Elodea shoot, CO₂ injector, thermostat, and real-time 3D rising O₂ bubble counter.',
        controls: [
          { id: 'lightIntensity', label: 'LED Light Intensity', unit: '%', min: 5, max: 100, step: 5, defaultValue: B6_DEFAULTS.lightIntensity },
          { id: 'co2Level', label: 'Dissolved CO₂ Supply', unit: '%', min: 0.01, max: 0.2, step: 0.01, defaultValue: B6_DEFAULTS.co2Level },
          { id: 'temperature', label: 'Greenhouse Temperature', unit: '°C', min: 10, max: 45, step: 1, defaultValue: B6_DEFAULTS.temperature },
        ],
      };

    case 'b8-transpiration':
      return {
        title: '3D Bubble Potometer — Transpiration & Water Uptake',
        apparatus:
          'Leafy tomato shoot sealed underwater into a 1.0 mm² graduated capillary bubble potometer with airflow fan and humidity chamber. Measured water uptake (mm³/min) closely estimates transpiration.',
        controls: [
          { id: 'airflow', label: 'Fan Airflow Speed', unit: 'm/s', min: 0, max: 4.0, step: 0.5, defaultValue: B8_DEFAULTS.airflow },
          { id: 'humidity', label: 'Relative Humidity', unit: '%', min: 20, max: 90, step: 5, defaultValue: B8_DEFAULTS.humidity },
          { id: 'temperature', label: 'BioDome Temperature', unit: '°C', min: 15, max: 35, step: 1, defaultValue: B8_DEFAULTS.temperature },
          { id: 'leafArea', label: 'Shoot Leaf Surface Area', unit: 'cm²', min: 50, max: 150, step: 10, defaultValue: B8_DEFAULTS.leafArea },
        ],
      };

    case 'b19-ecosystems':
    case 'b20-eutrophication':
      return {
        title: '3D Solara Lagoon Eutrophication & Food-Web Dome',
        apparatus: 'Live coastal tank tracking surface algal bloom thickness, water turbidity, aerobic decomposer O₂ depletion, and fish vitality.',
        controls: [
          { id: 'nitrateRunoff', label: 'Farm Nitrate Fertiliser Leaching', unit: 'mg/L', min: 5, max: 100, step: 5, defaultValue: 80 },
        ],
      };

    case 'b7-digestion':
      return {
        title: '3D Duodenum Bile Emulsification & Lipase Lab',
        apparatus: 'Simulated small intestine showing large fat globules physically shattering into high-surface-area micro-droplets.',
        controls: [
          { id: 'bileLevel', label: 'Gallbladder Bile Emulsification', unit: '%', min: 0, max: 100, step: 5, defaultValue: 15 },
          { id: 'duodenumPh', label: 'Duodenum pH (Alkaline Neutralisation)', unit: 'pH', min: 2, max: 10, step: 0.2, defaultValue: 3.0 },
        ],
      };

    case 'b11-lungs':
      return {
        title: '3D Thorax, Expanding Lungs & Boyle Diaphragm Rig',
        apparatus: 'Interactive 3D trachea, dual inflating lungs, and contracting diaphragm demonstrating inverse pressure-volume ventilation.',
        controls: [
          { id: 'breathRate', label: 'Breathing Frequency', unit: '/min', min: 8, max: 32, step: 1, defaultValue: 12 },
          { id: 'diaphragmPull', label: 'Diaphragm Contraction Depth', unit: '%', min: 20, max: 100, step: 5, defaultValue: 40 },
        ],
      };

    case 'b9-heart':
    case 'b12-respiration':
    case 'b13-kidney':
    case 'b14-homeostasis':
      return {
        title: '3D Double-Circulation Cardiac, Respiration & Homeostasis Suite',
        apparatus: 'Beating 3D left/right ventricles pumping oxygenated crimson & deoxygenated blue blood loops with live metabolic telemetry.',
        controls: [
          { id: 'exercise', label: 'Metabolic / Exercise Intensity', unit: '%', min: 10, max: 100, step: 5, defaultValue: 75 },
          { id: 'oxygen', label: 'O₂ Recovery & Hydration Supply', unit: '%', min: 20, max: 100, step: 5, defaultValue: 45 },
        ],
      };

    case 'b16-reproduction':
    case 'b17-genetics':
      return {
        title: '3D DNA Double Helix & Mendelian Punnett Breeder',
        apparatus: 'Rotating complementary base-pair DNA helix paired with a 16-plant 3D offspring greenhouse testing genotype ratios.',
        controls: [
          {
            id: 'parent1',
            label: 'Parent 1 Genotype',
            unit: '',
            min: 0,
            max: 2,
            step: 1,
            defaultValue: 2,
            kind: 'select',
            choices: [
              { value: 0, label: 'aa (Homozygous Recessive)' },
              { value: 1, label: 'Aa (Heterozygous)' },
              { value: 2, label: 'AA (Homozygous Dominant)' },
            ],
          },
          {
            id: 'parent2',
            label: 'Parent 2 Genotype',
            unit: '',
            min: 0,
            max: 2,
            step: 1,
            defaultValue: 0,
            kind: 'select',
            choices: [
              { value: 0, label: 'aa (Homozygous Recessive)' },
              { value: 1, label: 'Aa (Heterozygous)' },
              { value: 2, label: 'AA (Homozygous Dominant)' },
            ],
          },
        ],
      };

    case 'b18-selection':
      return {
        title: '3D Natural Selection & Allele Frequency Simulator',
        apparatus: 'Volcanic-rock beetle colony evolving across 20 generations under visual bird predation pressure.',
        controls: [
          { id: 'generation', label: 'Elapsed Generations', unit: 'Gen', min: 1, max: 20, step: 1, defaultValue: 2 },
          { id: 'predation', label: 'Seabird Predation Pressure', unit: '%', min: 10, max: 100, step: 5, defaultValue: 70 },
        ],
      };

    case 'c1-states':
      return {
        title: '3D Kinetic Particle States & Heating-Curve Chamber',
        apparatus: '36 interactive molecules transitioning from vibrating crystal lattice through sliding liquid to high-velocity gas.',
        controls: [
          { id: 'temperature', label: 'Chamber Thermal Energy', unit: '°C', min: -25, max: 135, step: 5, defaultValue: -15 },
        ],
      };

    case 'c5-energetics':
      return {
        title: '3D Bond-Energy Calorimeter & Enthalpy Pathway Lab',
        apparatus: 'Insulated 3D calorimeter glowing exothermic amber or endothermic cyan from Σ(Bonds Broken) − Σ(Bonds Formed).',
        controls: [
          { id: 'bondsBroken', label: 'Reactant Bonds Broken (+)', unit: 'kJ/mol', min: 300, max: 950, step: 10, defaultValue: 680 },
          { id: 'bondsFormed', label: 'Product Bonds Formed (−)', unit: 'kJ/mol', min: 300, max: 1050, step: 10, defaultValue: 620 },
        ],
      };

    case 'c6-rates':
      return {
        title: '3D Collision Theory, Catalyst & Gas Syringe Lab',
        apparatus: 'Animated reacting particles pushing a live 3D gas syringe plunger as temperature, concentration, and catalyst vary.',
        controls: [
          { id: 'temperature', label: 'Reaction Temperature', unit: '°C', min: 15, max: 65, step: 5, defaultValue: 25 },
          { id: 'concentration', label: 'Acid Concentration', unit: 'mol/dm³', min: 0.4, max: 2.0, step: 0.2, defaultValue: 0.8 },
          {
            id: 'catalyst',
            label: 'Solid Catalyst Plate (Lowers Ea)',
            unit: '',
            min: 0,
            max: 1,
            step: 1,
            defaultValue: 0,
            kind: 'select',
            choices: [
              { value: 0, label: 'No Catalyst' },
              { value: 1, label: 'Catalyst Engaged (Lower Ea)' },
            ],
          },
        ],
      };

    case 'c2-bonding':
    case 'c3-moles':
      return {
        title: preset === 'c3-moles' ? '3D Stoichiometry Mole & 24 dm³ Gas Volume Lab' : '3D Bohr Atomic Shells & Ionic Crystal Lattice Lab',
        apparatus: 'Live orbiting 2,8,8 electron shells alongside a rotating 3D NaCl electrostatic crystal lattice.',
        controls: [
          { id: 'atomicNumber', label: 'Atomic Number (Protons = Electrons)', unit: 'Z', min: 1, max: 18, step: 1, defaultValue: 8 },
          { id: 'moles', label: 'Reactant Amount (n = m/Mr)', unit: 'mol', min: 0.1, max: 1.0, step: 0.05, defaultValue: 0.25 },
        ],
      };

    case 'c8-periodic':
      return {
        title: '3D Group I Alkali Metals Reactivity Trough',
        apparatus: 'Glass water trough testing lithium, sodium, and potassium fizzing speed, H₂ evolution, and lilac flame ignition.',
        controls: [
          {
            id: 'alkaliMetal',
            label: 'Select Group I Alkali Metal',
            unit: '',
            min: 0,
            max: 2,
            step: 1,
            defaultValue: 0,
            kind: 'select',
            choices: [
              { value: 0, label: 'Lithium (Li — Period 2)' },
              { value: 1, label: 'Sodium (Na — Period 3)' },
              { value: 2, label: 'Potassium (K — Period 4)' },
            ],
          },
        ],
      };

    case 'c9-metals':
      return {
        title: '3D Marine Drydock Sacrificial Protection & Reactivity Lab',
        apparatus: 'Submerged steel ferry hull testing barrier vs sacrificial redox electron donation across the metal reactivity series.',
        controls: [
          {
            id: 'anodeMetal',
            label: 'Attached Hull Metal Block',
            unit: '',
            min: 0,
            max: 3,
            step: 1,
            defaultValue: 0,
            kind: 'select',
            choices: [
              { value: 0, label: 'None (Bare Steel Hull)' },
              { value: 1, label: 'Copper (Less Reactive Than Iron)' },
              { value: 2, label: 'Zinc (More Reactive — Sacrificial!)' },
              { value: 3, label: 'Magnesium (Highly Reactive — Sacrificial!)' },
            ],
          },
        ],
      };

    case 'c4-electrolysis':
      return {
        title: '3D DC Electrolysis Cell & Green H₂ Fuel Splitter',
        apparatus: 'Transparent electrolytic cell with migrating cations/anions, electrode gas streams, and live copper electroplating.',
        controls: [
          { id: 'voltage', label: 'DC Power Supply Voltage', unit: 'V', min: 0, max: 12, step: 0.5, defaultValue: 2.5 },
          {
            id: 'electrolyte',
            label: 'Aqueous Electrolyte',
            unit: '',
            min: 0,
            max: 1,
            step: 1,
            defaultValue: 0,
            kind: 'select',
            choices: [
              { value: 0, label: 'Concentrated NaCl(aq) Brine → H₂ + Cl₂' },
              { value: 1, label: 'Copper(II) Sulfate CuSO₄(aq) → Cu Plating' },
            ],
          },
        ],
      };

    case 'c7-titration':
    case 'c10-environment':
      return {
        title: '3D Precision Burette Acid-Base Titration & Water Neutraliser',
        apparatus: 'Graduated burette dripping NaOH(aq) into acidic harbor runoff with live universal indicator color shift & pH S-curve.',
        controls: [
          { id: 'naohVolume', label: 'Volume of NaOH(aq) Added', unit: 'cm³', min: 0, max: 50, step: 0.5, defaultValue: 8.0 },
        ],
      };

    case 'c12-analysis':
      return {
        title: '3D Bunsen Flame Emission & Forensic Ion Assay',
        apparatus: 'Nichrome wire loop dipping unknown harbor water salts into a roaring Bunsen flame to reveal characteristic emission spectra.',
        controls: [
          {
            id: 'cation',
            label: 'Test Metal Cation Sample',
            unit: '',
            min: 0,
            max: 4,
            step: 1,
            defaultValue: 1,
            kind: 'select',
            choices: [
              { value: 0, label: 'Li⁺ — Lithium' },
              { value: 1, label: 'Na⁺ — Sodium' },
              { value: 2, label: 'K⁺ — Potassium' },
              { value: 3, label: 'Ca²⁺ — Calcium' },
              { value: 4, label: 'Cu²⁺ — Copper(II)' },
            ],
          },
        ],
      };

    case 'c11-organic':
      return {
        title: '3D Catalytic Cracking, Bromine Water & Polymer Studio',
        apparatus: '3D 10-carbon hydrocarbon chain cracking over hot alumina into unsaturated ethene + live bromine water test tube.',
        controls: [
          {
            id: 'process',
            label: 'Organic Process Stage',
            unit: '',
            min: 0,
            max: 2,
            step: 1,
            defaultValue: 0,
            kind: 'select',
            choices: [
              { value: 0, label: '0: Saturated Decane (C₁₀H₂₂)' },
              { value: 1, label: '1: Catalytic Cracking → Octane + Ethene' },
              { value: 2, label: '2: Addition Polymerisation → Poly(ethene)' },
            ],
          },
          { id: 'crackerTemp', label: 'Alumina Catalyst Temp', unit: '°C', min: 200, max: 700, step: 25, defaultValue: 300 },
        ],
      };

    case 'p1a-kinematics':
    case 'p1c-energy':
      return {
        title: '3D Eco-Bus Braking Kinematics & Kinetic Energy Track',
        apparatus: 'Live 3D electric bus test lane measuring braking deceleration, Ek = ½mv², and v–t graph stopping area.',
        controls: [
          { id: 'initialSpeed', label: 'Bus Cruise Speed u', unit: 'm/s', min: 10, max: 32, step: 1, defaultValue: 24 },
          { id: 'deceleration', label: 'Wet-Road Brake Deceleration', unit: 'm/s²', min: 2.0, max: 8.5, step: 0.5, defaultValue: 4.0 },
        ],
      };

    case 'p1b-forces':
      return {
        title: '3D Hooke’s Law Spring Rig & Crumple-Zone Impulse Lab',
        apparatus: 'Animated helical steel spring extending linearly with load F = kx alongside bus crash impulse F = Δp/Δt telemetry.',
        controls: [
          { id: 'force', label: 'Hanging Load Force F', unit: 'N', min: 2, max: 28, step: 2, defaultValue: 12 },
          { id: 'springK', label: 'Spring Constant k', unit: 'N/m', min: 20, max: 80, step: 5, defaultValue: 40 },
          { id: 'crumpleTime', label: 'Crumple-Zone Impact Time Δt', unit: 's', min: 0.1, max: 0.6, step: 0.05, defaultValue: 0.15 },
        ],
      };

    case 'p2a-gas':
      return {
        title: '3D Boyle’s Law Gas Piston & Molecular Pressure Rig',
        apparatus: 'Transparent cylindrical gas piston compressing 32 bouncing molecules to demonstrate p₁V₁ = p₂V₂.',
        controls: [
          { id: 'volume', label: 'Cylinder Volume V', unit: 'cm³', min: 12, max: 60, step: 1, defaultValue: 45 },
          { id: 'temperature', label: 'Gas Temperature', unit: '°C', min: 0, max: 100, step: 5, defaultValue: 25 },
        ],
      };

    case 'p2b-thermal':
      return {
        title: '3D Specific Heat Calorimeter & Infrared Radiation Bench',
        apparatus: 'Matte-black vs polished-silver thermal cylinders coupled with an electric immersion heater solving E = mcΔT.',
        controls: [
          { id: 'heaterPower', label: 'Immersion Heater Power', unit: 'W', min: 400, max: 2400, step: 100, defaultValue: 1200 },
          { id: 'waterMass', label: 'Water Mass m', unit: 'kg', min: 0.4, max: 2.0, step: 0.2, defaultValue: 1.0 },
          { id: 'heatTime', label: 'Heating Duration t', unit: 's', min: 20, max: 200, step: 10, defaultValue: 80 },
        ],
      };

    case 'p3a-ripple':
      return {
        title: '3D Harbor Ripple Tank & Breakwater Diffraction Sim',
        apparatus: 'Live 3D water wave surface illustrating v = fλ and circular diffraction spreading through an adjustable harbor slit.',
        controls: [
          { id: 'frequency', label: 'Wave Frequency f', unit: 'Hz', min: 0.8, max: 3.6, step: 0.2, defaultValue: 2.4 },
          { id: 'gapWidth', label: 'Breakwater Gap Width', unit: 'm', min: 0.6, max: 3.0, step: 0.1, defaultValue: 2.6 },
        ],
      };

    case 'p3b-optics':
      return {
        title: '3D Laser Optical Bench — Snell’s Law & Total Internal Reflection',
        apparatus: 'High-visibility 3D laser ray passing from glass into air, flipping cleanly into 100% TIR above critical angle c.',
        controls: [
          { id: 'incidentAngle', label: 'Incident Angle Inside Glass i', unit: '°', min: 5, max: 65, step: 1, defaultValue: 26 },
          { id: 'refractiveIndex', label: 'Glass Refractive Index n', unit: '', min: 1.3, max: 1.75, step: 0.05, defaultValue: 1.5 },
        ],
      };

    case 'p3c-sound-em':
      return {
        title: '3D Marine Ultrasound Sonar & Oscilloscope Bench',
        apparatus: 'Acoustic ping transmitter measuring harbor seabed echoes via d = vt/2 with live frequency waveform.',
        controls: [
          { id: 'ultrasoundFreq', label: 'Acoustic Pulse Frequency', unit: 'kHz', min: 5, max: 60, step: 5, defaultValue: 15 },
          { id: 'seabedDepth', label: 'Harbor Channel Depth', unit: 'm', min: 20, max: 120, step: 5, defaultValue: 40 },
        ],
      };

    case 'p4a-mag-static':
      return {
        title: '3D Soft-Iron Solenoid Electromagnet Crane',
        apparatus: 'Copper-wound soft-iron core surrounded by live 3D magnetic flux loops lifting ferromagnetic substation relays.',
        controls: [
          { id: 'current', label: 'Solenoid DC Current I', unit: 'A', min: 0, max: 6, step: 0.5, defaultValue: 1.5 },
          { id: 'turns', label: 'Number of Wire Turns N', unit: 'turns', min: 40, max: 200, step: 20, defaultValue: 100 },
        ],
      };

    case 'p4b-circuits':
      return {
        title: '3D Ohm’s Law Circuit & Electron-Drift Workbench',
        apparatus: 'Live closed circuit showing electron drift speed, incandescent bulb luminosity (P = IV), and fuse safety threshold.',
        controls: [
          { id: 'voltage', label: 'Supply EMF Voltage V', unit: 'V', min: 2, max: 24, step: 1, defaultValue: 12 },
          { id: 'resistance', label: 'Lamp & Load Resistance R', unit: 'Ω', min: 2, max: 16, step: 1, defaultValue: 10 },
        ],
      };

    case 'p4c-transformers':
      return {
        title: '3D High-Voltage Step-Up Transformer & Power Grid',
        apparatus: 'Laminated soft-iron transformer core stepping up AC wind-farm voltage to slash I²R transmission line thermal loss.',
        controls: [
          { id: 'turnsRatio', label: 'Secondary/Primary Turns Ratio Ns/Np', unit: '×', min: 1, max: 20, step: 1, defaultValue: 2 },
        ],
      };

    case 'p5a-nuclear':
    case 'p5b-radioactivity':
      return {
        title: '3D Nuclear Vault — α / β / γ Shielding & Half-Life Decay',
        apparatus: 'Collimated radiation emitter firing α, β⁻, and γ beams through interchangeable Paper, Aluminium, and Lead shields.',
        controls: [
          {
            id: 'barrier',
            label: 'Absorber Shield Material',
            unit: '',
            min: 0,
            max: 3,
            step: 1,
            defaultValue: 0,
            kind: 'select',
            choices: [
              { value: 0, label: '0: None (Open Air)' },
              { value: 1, label: '1: Thin Paper (Stops α)' },
              { value: 2, label: '2: 5 mm Aluminium (Stops α + β)' },
              { value: 3, label: '3: Thick Lead Wall (Shields γ)' },
            ],
          },
          { id: 'halfLives', label: 'Elapsed Decay Time', unit: 't½', min: 0, max: 4, step: 0.5, defaultValue: 0.5 },
        ],
      };

    case 'p6a-solarsystem':
      return {
        title: '3D Planetary Orrery, Seasons Tilt & Orbital Speed Lab',
        apparatus: 'Sun-Earth-Comet 3D gravitational orrery modeling axial seasons, Keplerian orbital speed v = 2πr/T, and comet acceleration.',
        controls: [
          { id: 'axialTilt', label: 'Earth Axial Tilt', unit: '°', min: 0, max: 45, step: 0.5, defaultValue: 5 },
          { id: 'orbitRadius', label: 'Orbital Radius r', unit: '×10⁸ km', min: 0.8, max: 2.6, step: 0.1, defaultValue: 1.5 },
        ],
      };

    case 'p6b-universe':
      return {
        title: '3D Stellar Evolution Forge & Hubble Redshift Spectrograph',
        apparatus: 'Animated star evolving from Protostar through Main-Sequence fusion to Supernova alongside deep-space redshift telemetry.',
        controls: [
          {
            id: 'starStage',
            label: 'Stellar Life-Cycle Stage',
            unit: '',
            min: 0,
            max: 3,
            step: 1,
            defaultValue: 1,
            kind: 'select',
            choices: [
              { value: 0, label: '0: Nebula → Protostar' },
              { value: 1, label: '1: Main Sequence (Stable H→He)' },
              { value: 2, label: '2: Red Supergiant' },
              { value: 3, label: '3: Supernova (Heavy Elements!)' },
            ],
          },
          { id: 'galaxyDist', label: 'Target Galaxy Distance d', unit: 'Mpc', min: 10, max: 200, step: 10, defaultValue: 60 },
        ],
      };

    default:
      return {
        title: '3D Interactive IGCSE Virtual Experiment',
        apparatus: 'Real-time 3D WebGL scientific apparatus with quantitative IGCSE telemetry.',
        controls: [
          { id: 'temperature', label: 'Temperature', unit: '°C', min: 10, max: 100, step: 5, defaultValue: 35 },
        ],
      };
  }
}

/**
 * Pure non-WebGL evaluator sharing the exact same scientific equations and evidence rules as the 3D labs.
 * Used automatically whenever WebGL cannot initialise (accessibility / low-spec classroom devices / headless tests).
 */
export function evaluateLabTelemetryNoWebGL(
  engine: LabEngineType,
  preset: string,
  params: Record<string, number>,
  context: LabRuntimeContext = {}
): LabTelemetry {
  if (preset === 'b6-photosynthesis') {
    return evaluateB6Photosynthesis(params).telemetry;
  }
  if (preset === 'b8-transpiration') {
    return evaluateB8Potometer(params, context.b8Readings ?? []).telemetry;
  }
  const sim = createLabSimulation(engine);
  const scene = new THREE.Scene();
  sim.build(scene, preset);
  return sim.update(0.016, 1.0, params, preset, context);
}

