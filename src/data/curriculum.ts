import { BIOLOGY_TOPICS } from './biologyTopics';
import { CHEMISTRY_TOPICS } from './chemistryTopics';
import { PHYSICS_TOPICS } from './physicsTopics';
import { Discipline, DistrictId, TopicUnit } from '../types/curriculum';

export const ALL_TOPICS: TopicUnit[] = [
  ...BIOLOGY_TOPICS,
  ...CHEMISTRY_TOPICS,
  ...PHYSICS_TOPICS,
];

export const TOPIC_MAP: Record<string, TopicUnit> = Object.fromEntries(
  ALL_TOPICS.map((t) => [t.id, t])
);

export const DISCIPLINE_META: Record<
  Discipline,
  {
    label: string;
    syllabus: string;
    color: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    badgeClass: string;
  }
> = {
  biology: {
    label: 'Biology',
    syllabus: 'Cambridge IGCSE 0610',
    color: '#10b981',
    bgClass: 'bg-emerald-500/15',
    textClass: 'text-emerald-400',
    borderClass: 'border-emerald-500/35',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35',
  },
  chemistry: {
    label: 'Chemistry',
    syllabus: 'Cambridge IGCSE 0620',
    color: '#f59e0b',
    bgClass: 'bg-amber-500/15',
    textClass: 'text-amber-400',
    borderClass: 'border-amber-500/35',
    badgeClass: 'bg-amber-500/20 text-amber-300 border border-amber-400/35',
  },
  physics: {
    label: 'Physics',
    syllabus: 'Cambridge IGCSE 0625',
    color: '#06b6d4',
    bgClass: 'bg-cyan-500/15',
    textClass: 'text-cyan-400',
    borderClass: 'border-cyan-500/35',
    badgeClass: 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/35',
  },
};

export function getTopicsByDistrict(districtId: DistrictId): TopicUnit[] {
  return ALL_TOPICS.filter((t) => t.districtId === districtId);
}

export function getTopicsByDiscipline(discipline: Discipline): TopicUnit[] {
  return ALL_TOPICS.filter((t) => t.discipline === discipline);
}

export function getScientistRank(xp: number): {
  title: string;
  level: number;
  nextXp: number;
  progress: number;
} {
  const ranks = [
    { xp: 0, title: 'Island Apprentice' },
    { xp: 400, title: 'Field Investigator' },
    { xp: 1000, title: 'Lab Specialist' },
    { xp: 1800, title: 'Systems Synthesist' },
    { xp: 2800, title: 'Chief Eco-Scientist' },
    { xp: 4200, title: 'Triple-Science Fellow' },
    { xp: 6000, title: 'Grand Polymath of Solara' },
  ];

  let idx = 0;
  for (let i = 0; i < ranks.length; i++) {
    if (xp >= ranks[i].xp) idx = i;
  }
  const current = ranks[idx];
  const next = ranks[idx + 1] ?? { xp: current.xp + 2000, title: 'Max' };
  const span = Math.max(1, next.xp - current.xp);
  const progress = Math.min(1, (xp - current.xp) / span);
  return {
    title: current.title,
    level: idx + 1,
    nextXp: next.xp,
    progress,
  };
}
