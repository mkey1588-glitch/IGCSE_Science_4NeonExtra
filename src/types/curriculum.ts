export type Discipline = 'biology' | 'chemistry' | 'physics';

export type DistrictId =
  | 'biodome'
  | 'clinic'
  | 'foundry'
  | 'harbor'
  | 'gridworks'
  | 'observatory';

export type LabEngineType =
  | 'bio-cell'
  | 'bio-eco'
  | 'bio-physio'
  | 'bio-genetics'
  | 'chem-kinetics'
  | 'chem-atom'
  | 'chem-analysis'
  | 'chem-organic'
  | 'phys-mechanics'
  | 'phys-waves'
  | 'phys-electric'
  | 'phys-cosmic';

export interface LearningObjective {
  code: string;
  tier: 'Core' | 'Extended';
  statement: string;
}

export interface QuizQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  tier: 'Core' | 'Extended';
}

export interface TopicUnit {
  id: string; // e.g., 'B1', 'C4', 'P3b'
  syllabusCode: string; // e.g., '0610 §1', '0620 §4', '0625 §3.2'
  discipline: Discipline;
  title: string;
  shortTitle: string;
  districtId: DistrictId;
  questId: string;
  labEngine: LabEngineType;
  labPreset: string;
  summary: string;
  realLifeScenario: {
    setting: string;
    everydayExample: string;
    whyItMatters: string;
  };
  keyFormulas: string[];
  objectives: LearningObjective[];
  connectedTopicIds: string[];
  examTip: string;
  masteryQuestion: QuizQuestion;
}

export interface District {
  id: DistrictId;
  name: string;
  subtitle: string;
  primaryDiscipline: Discipline;
  secondaryDiscipline: Discipline;
  position: [number, number, number];
  accentColor: string;
  description: string;
  realWorldAnchor: string;
  npcName: string;
  npcRole: string;
  crisisHeadline: string;
  resolvedHeadline: string;
}

export interface QuestStage {
  id: string;
  title: string;
  topicId: string;
  narrative: string;
  actionLabel: string;
}

export interface Quest {
  id: string;
  order: number;
  title: string;
  districtId: DistrictId;
  disciplines: Discipline[];
  everydayHook: string;
  briefing: string;
  interconnectionInsight: string;
  xpReward: number;
  stages: QuestStage[];
  synergyIds: string[];
}

export interface SynergyBridge {
  id: string;
  fromTopicId: string;
  toTopicId: string;
  title: string;
  realWorldLink: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  xpReward: number;
}

export interface LabControlSpec {
  id: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  kind?: 'slider' | 'select';
  choices?: { value: number; label: string }[];
}

export interface LabTelemetry {
  metrics: { label: string; value: string; accent?: string }[];
  chartTitle: string;
  chartXLabel: string;
  chartYLabel: string;
  chartSeries: { label: string; color: string; points: [number, number][] }[];
  statusNote: string;
  goalMet: boolean;
  goalProgressText: string;
}

export interface LabPresetConfig {
  topicId: string;
  engine: LabEngineType;
  mode: string;
  experimentTitle: string;
  apparatusSummary: string;
  missionGoal: string;
  controls: LabControlSpec[];
  evaluate: (params: Record<string, number>) => {
    goalMet: boolean;
    progressText: string;
  };
}

export type GameViewMode = 'island' | 'lab' | 'nexus' | 'quests' | 'codex';

export interface PlayerProgress {
  started: boolean;
  xp: number;
  completedLabTopicIds: string[];
  masteredTopicIds: string[];
  forgedSynergyIds: string[];
  completedQuestIds: string[];
  activeQuestId: string;
  visitedDistrictIds: DistrictId[];
  soundEnabled: boolean;
  showExtendedOnly: boolean;
}
