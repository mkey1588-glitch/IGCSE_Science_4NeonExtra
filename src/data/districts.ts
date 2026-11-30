import { District } from '../types/curriculum';

export const DISTRICTS: District[] = [
  {
    id: 'biodome',
    name: 'Emerald BioDome & Agro-Farm',
    subtitle: 'Greenhouses, Reserve & Micro-Genetics Pavilion',
    primaryDiscipline: 'biology',
    secondaryDiscipline: 'chemistry',
    position: [-24, 1.5, -18],
    accentColor: '#10b981',
    description:
      'Solara Isle’s geodesic hydroponic farm, pollinator sanctuary, and botanical microscopy bay. Every wilting tomato vine and pond bloom reveals cellular, genetic, and ecological principles.',
    realWorldAnchor: 'Urban farming, grocery produce freshness, composting & wildlife conservation',
    npcName: 'Dr. Maya Lin',
    npcRole: 'Chief Agro-Ecologist',
    crisisHeadline: 'Saline storm surge wilting BioDome crops & algal bloom threatening the reserve',
    resolvedHeadline: 'BioDome hydroponics thriving at peak photosynthesis and balanced biodiversity',
  },
  {
    id: 'clinic',
    name: 'Solara Community Clinic',
    subtitle: 'Cardiopulmonary Bay, Diagnostics & Immunology Wing',
    primaryDiscipline: 'biology',
    secondaryDiscipline: 'physics',
    position: [22, 1.8, -16],
    accentColor: '#34d399',
    description:
      'A coastal community hospital and sports-medicine clinic where marathon runners, patients with fevers, dialysis units, and vaccination drives turn human physiology into life-saving decisions.',
    realWorldAnchor: 'Sports recovery, fever care, vaccination, optometry & kidney dialysis',
    npcName: 'Dr. Amara Osei',
    npcRole: 'Lead Clinical Physiologist',
    crisisHeadline: 'Heatwave marathon cases overloading ER — thermoregulation & cardiac calibration needed',
    resolvedHeadline: 'Clinic diagnostics stabilized; immunization & physiological monitoring optimal',
  },
  {
    id: 'foundry',
    name: 'Artisan Kitchen & Materials Foundry',
    subtitle: 'Culinary Lab, Polymer Workshop & Equilibrium Reactor',
    primaryDiscipline: 'chemistry',
    secondaryDiscipline: 'biology',
    position: [-26, 1.4, 15],
    accentColor: '#f59e0b',
    description:
      'Where everyday cooking—baking bread, pressure cookers, hand warmers—meets industrial chemistry: catalysts, Haber ammonia synthesis, polymer recycling, and atomic bonding.',
    realWorldAnchor: 'Home baking, pressure cooking, eco-packaging polymers & fertilizer synthesis',
    npcName: 'Chef & Chem-Eng. Mateo Silva',
    npcRole: 'Culinary & Process Chemist',
    crisisHeadline: 'Bakery fermentation stalled & eco-fertilizer reactor yield dropping dangerously low',
    resolvedHeadline: 'Precision thermal chemistry, clean catalysts & zero-waste polymer loop online',
  },
  {
    id: 'harbor',
    name: 'Harbor Waterworks & Electro-Refinery',
    subtitle: 'Desalination Pier, Drydock & Analytical Assay Lab',
    primaryDiscipline: 'chemistry',
    secondaryDiscipline: 'physics',
    position: [0, 0.8, 28],
    accentColor: '#fbbf24',
    description:
      'The island’s busy marina, drinking-water treatment plant, and hydrogen fuel dock. Test seawater ions, halt ferry hull rusting, neutralize acidic runoff, and split water with renewable power.',
    realWorldAnchor: 'Tap water purification, boat hull corrosion, pool pH testing & hydrogen ferries',
    npcName: 'Capt. Nadia Kowalski',
    npcRole: 'Marine Environmental Chemist',
    crisisHeadline: 'Acidic storm runoff corroding ferry hulls & contaminating harbor drinking reserves',
    resolvedHeadline: 'Crystal-clear harbor water, cathodic hull protection & green H₂ fuel dock active',
  },
  {
    id: 'gridworks',
    name: 'Gridworks Power & Mobility Depot',
    subtitle: 'Wind-Solar Substation, Electric Bus Track & Isotope Vault',
    primaryDiscipline: 'physics',
    secondaryDiscipline: 'chemistry',
    position: [26, 2.0, 14],
    accentColor: '#06b6d4',
    description:
      'Solara’s clean-energy nervous system: giant wind turbines, high-voltage step-up transformers, an electric bus crash-test lane, and a shielded medical-isotope storage bunker.',
    realWorldAnchor: 'Home electrical wiring, EV braking distances, power lines & medical radiation safety',
    npcName: 'Eng. Kenji Takahashi',
    npcRole: 'Grid & Applied Physicist',
    crisisHeadline: 'Coastal gale tripped the step-up transformer & wet-road EV braking sensors need calibration',
    resolvedHeadline: 'High-voltage smart grid humming at 96% efficiency with zero-emission transit',
  },
  {
    id: 'observatory',
    name: 'Lighthouse Observatory & Optics Tower',
    subtitle: 'Cliffside Beacon, Acoustic Sonar Pier & Deep-Space Dome',
    primaryDiscipline: 'physics',
    secondaryDiscipline: 'biology',
    position: [0, 5.2, -32],
    accentColor: '#38bdf8',
    description:
      'Perched atop Solara’s volcanic ridge, housing the fiber-optic lighthouse beacon, marine ultrasound sonar, corrective lens workshop, and a deep-space telescope tracking galaxies.',
    realWorldAnchor: 'Eyeglasses, fiber-optic internet, medical ultrasound, seasons & stargazing',
    npcName: 'Prof. Elena Vance',
    npcRole: 'Astrophysicist & Optics Director',
    crisisHeadline: 'Dense sea fog scattering lighthouse beam while sonar & deep-space spectrograph drift',
    resolvedHeadline: 'Precision TIR fiber beacon, seabed sonar & Hubble redshift array locked on target',
  },
];

export const DISTRICT_MAP: Record<string, District> = Object.fromEntries(
  DISTRICTS.map((d) => [d.id, d])
);
