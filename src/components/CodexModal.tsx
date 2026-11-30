import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, BookOpen, CheckCircle2, Clock, FlaskConical, Network, Search, X } from 'lucide-react';
import { ALL_TOPICS, DISCIPLINE_META, getTopicsByDiscipline } from '../data/curriculum';
import { Discipline } from '../types/curriculum';
import { useGame } from '../state/gameStore';

export const CodexModal: React.FC = () => {
  const {
    viewMode,
    setViewMode,
    progress,
    getTopicStatus,
    openLabForTopic,
    openNexusForTopic,
    lastClosedLabTopicId,
  } = useGame();
  const [filterDisc, setFilterDisc] = useState<'all' | Discipline>('all');
  const [query, setQuery] = useState('');

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const launchButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_TOPICS.filter((t) => {
      if (filterDisc !== 'all' && t.discipline !== filterDisc) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.syllabusCode.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.shortTitle.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q) ||
        t.realLifeScenario.setting.toLowerCase().includes(q) ||
        t.realLifeScenario.everydayExample.toLowerCase().includes(q) ||
        t.keyFormulas.some((f) => f.toLowerCase().includes(q)) ||
        t.objectives.some((o) => o.statement.toLowerCase().includes(q))
      );
    });
  }, [filterDisc, query]);

  // Predictable focus management: focus returned topic's launch button after closing a lab, or search box when opening Codex
  useEffect(() => {
    if (viewMode !== 'codex') return;
    requestAnimationFrame(() => {
      if (lastClosedLabTopicId && launchButtonRefs.current[lastClosedLabTopicId]) {
        launchButtonRefs.current[lastClosedLabTopicId]?.focus();
      } else {
        searchInputRef.current?.focus();
      }
    });
  }, [viewMode, lastClosedLabTopicId]);

  if (viewMode !== 'codex') return null;

  const discStats = (d: Discipline) => {
    const list = getTopicsByDiscipline(d);
    const verified = list.filter((t) => getTopicStatus(t.id) === 'verified').length;
    const mastered = list.filter((t) => progress.masteredTopicIds.includes(t.id)).length;
    return { total: list.length, verified, mastered };
  };

  const totalObjectives = ALL_TOPICS.reduce((acc, t) => acc + t.objectives.length, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="codex-modal-title"
      className="fixed inset-0 z-40 bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-0 sm:p-3 sm:pt-20"
    >
      <div className="glass-panel w-full max-w-6xl h-full sm:h-[calc(100vh-96px)] sm:rounded-3xl flex flex-col overflow-hidden">
        {/* Header & Discipline Readiness Meters */}
        <div className="p-4 sm:p-5 border-b border-slate-800 space-y-3 sm:space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-2">
                <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>CAMBRIDGE IGCSE TRIPLE SCIENCE CODEX</span>
              </div>
              <h2 id="codex-modal-title" className="text-lg sm:text-2xl font-bold text-white mt-0.5 leading-snug">
                Full Syllabus Matrix ({ALL_TOPICS.length} Units · {totalObjectives} Core &amp; Extended)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setViewMode('island')}
              aria-label="Close IGCSE Codex"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Close</span>
            </button>
          </div>

          {/* 3 Subject Readiness Cards */}
          <div className="hidden sm:grid sm:grid-cols-3 gap-3">
            {(['biology', 'chemistry', 'physics'] as const).map((d) => {
              const st = discStats(d);
              const meta = DISCIPLINE_META[d];
              const pct = Math.round(((st.verified + st.mastered) / (st.total * 2)) * 100);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={filterDisc === d}
                  onClick={() => setFilterDisc(filterDisc === d ? 'all' : d)}
                  className={`text-left rounded-2xl p-3.5 border transition-all cursor-pointer ${
                    filterDisc === d
                      ? `${meta.bgClass} ${meta.borderClass}`
                      : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-sm font-bold ${meta.textClass}`}>{meta.label}</span>
                    <span className="text-[10px] font-mono text-slate-400">{meta.syllabus}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-300 mt-1.5">
                    <span>{st.verified}/{st.total} Verified Labs</span>
                    <span>{st.mastered}/{st.total} Exam Mastered</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden mt-2">
                    <div
                      className="h-full transition-all duration-500"
                      style={{ width: `${Math.max(4, pct)}%`, backgroundColor: meta.color }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Search & Discipline Filter Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <label htmlFor="codex-search" className="sr-only">
                Search IGCSE syllabus topics
              </label>
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                ref={searchInputRef}
                id="codex-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search IGCSE topic (e.g., Transport in Plants, B8, B6, Optics)..."
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-950/85 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div role="group" aria-label="Filter by science discipline" className="flex items-center gap-1.5 overflow-x-auto">
              {(['all', 'biology', 'chemistry', 'physics'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filterDisc === f}
                  onClick={() => setFilterDisc(f)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                    filterDisc === f
                      ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                      : 'bg-slate-900/70 text-slate-300 border border-slate-800 hover:text-white'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Units Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((t) => {
            const meta = DISCIPLINE_META[t.discipline];
            const status = getTopicStatus(t.id);
            const mastered = progress.masteredTopicIds.includes(t.id);

            return (
              <article
                key={t.id}
                data-testid={`codex-topic-${t.id}`}
                className="rounded-2xl p-4 bg-slate-900/75 border border-slate-800 hover:border-slate-600 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold ${meta.badgeClass}`}>
                        {t.id}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">{t.syllabusCode}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {status === 'verified' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> VERIFIED
                        </span>
                      )}
                      {status === 'historical-v1' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-full">
                          <Clock className="w-3 h-3" aria-hidden="true" /> HISTORICAL CREDIT
                        </span>
                      )}
                      {mastered && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-full">
                          <Award className="w-3 h-3" aria-hidden="true" /> MASTERED
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="text-sm font-bold text-white">{t.title}</h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    <span className="text-cyan-300 font-medium">Real Life:</span> {t.realLifeScenario.everydayExample}
                  </p>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {t.objectives.map((o) => (
                      <span
                        key={o.code}
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                          o.tier === 'Extended'
                            ? 'bg-violet-500/15 text-violet-300'
                            : 'bg-sky-500/15 text-sky-300'
                        }`}
                        title={o.statement}
                      >
                        {o.code} {o.tier}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center gap-2">
                  <button
                    ref={(el) => {
                      launchButtonRefs.current[t.id] = el;
                    }}
                    type="button"
                    onClick={() => openLabForTopic(t.id, 'codex')}
                    aria-label={`Launch ${t.id} ${t.title} Experiment`}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 hover:from-emerald-500/35 hover:to-cyan-500/35 border border-cyan-400/30 text-cyan-200 text-xs font-semibold cursor-pointer"
                  >
                    <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Launch {t.id} Experiment</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openNexusForTopic(t.id)}
                    aria-label={`Explore ${t.id} concept links in Synergy Nexus`}
                    className="px-3 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/30 border border-violet-400/30 text-violet-200 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Network className="w-3.5 h-3.5" aria-hidden="true" /> Links ({t.connectedTopicIds.length})
                  </button>
                </div>
              </article>
            );
          })}

          {filtered.length === 0 && (
            <div className="col-span-full text-center py-10 text-sm text-slate-400">
              No syllabus units match &ldquo;{query}&rdquo;. Try searching by topic code (B6, B8, C7, P3b) or keyword.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
