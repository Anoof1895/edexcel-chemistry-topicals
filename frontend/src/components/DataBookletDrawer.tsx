import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Search,
  BookOpen,
  FlaskConical,
  Zap,
  Sigma,
} from 'lucide-react';
import { Subject } from '../types';
import { PURE_MATH_FORMULAE } from '../constants/referenceData';
import {
  PhysicsReference,
  PhysicsTab,
  ChemistryReference,
  ChemistryTab,
  MathReference,
  MathTab,
  MathFilter,
  PeriodicTableView,
} from './reference';

interface DataBookletDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeSubject?: Subject;
  onExpandedChange?: (isExpanded: boolean) => void;
}

const stripLatex = (str: string) =>
  str
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}\^_$]/g, ' ')
    .toLowerCase();

export const DataBookletDrawer: React.FC<DataBookletDrawerProps> = ({
  isOpen,
  onClose,
  activeSubject = 'physics',
  onExpandedChange,
}) => {
  const [subject, setSubject] = useState<Subject>(activeSubject);
  const [physicsTab, setPhysicsTab] = useState<PhysicsTab>('constants');
  const [chemistryTab, setChemistryTab] = useState<ChemistryTab>('periodic_table');
  const [mathTab, setMathTab] = useState<MathTab>('pure');
  const [mathFilter, setMathFilter] = useState<MathFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [periodicView, setPeriodicView] = useState<PeriodicTableView>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'cards';
    }
    return 'grid';
  });

  const copyTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  // Sync subject when drawer opens or activeSubject changes
  useEffect(() => {
    if (isOpen) {
      setSubject(activeSubject);
    }
  }, [isOpen, activeSubject]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const copyToClipboard = (text: string, id: string) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => {
          setCopiedId(id);
          if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
          copyTimeoutRef.current = window.setTimeout(() => setCopiedId(null), 1500);
        })
        .catch(() => {
          // Ignore clipboard permission errors
        });
    }
  };

  const query = searchQuery.trim().toLowerCase();

  // Auto-switch to statistics tab if searching for statistical terms and pure math has 0 matches
  useEffect(() => {
    if (subject === 'mathematics' && query && mathTab === 'pure') {
      const isStatQuery = /(normal|phi|table|percentage|z-score|distribution|critical)/i.test(query);
      if (isStatQuery) {
        const hasPureMatch = PURE_MATH_FORMULAE.some((item) => {
          if (mathFilter === 'in_booklet' && !item.inBooklet) return false;
          if (mathFilter === 'must_memorise' && item.inBooklet) return false;
          const cleanLatex = stripLatex(item.latex);
          return (
            item.title.toLowerCase().includes(query) ||
            item.category.toLowerCase().includes(query) ||
            item.unit.toLowerCase().includes(query) ||
            cleanLatex.includes(query) ||
            item.latex.toLowerCase().includes(query)
          );
        });
        if (!hasPureMatch) {
          setMathTab('statistics');
        }
      }
    }
  }, [query, subject, mathTab, mathFilter]);

  const isGridActive =
    subject === 'chemistry' &&
    chemistryTab === 'periodic_table' &&
    !query &&
    periodicView === 'grid';

  useEffect(() => {
    onExpandedChange?.(isOpen && isGridActive);
  }, [isOpen, isGridActive, onExpandedChange]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-transparent md:pointer-events-none select-none"
      onClick={onClose}
    >
      {/* Drawer Container */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Official Data Booklet & Formulae"
        className={`w-full ${
          isGridActive ? 'md:w-[92vw] lg:w-[960px] max-w-5xl' : 'sm:w-[500px] md:w-[560px]'
        } h-full bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] flex flex-col z-10 select-text transition-[width] pointer-events-auto`}
        style={{ boxShadow: 'var(--shadow-popover)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="px-4 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] shrink-0 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--ink-primary)] flex items-center justify-center">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="font-editorial text-sm font-semibold text-[var(--ink-primary)] tracking-tight">
                    Data Booklet &amp; Formulae
                  </h2>
                  <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[var(--bg-inset)] text-[var(--ink-secondary)] border border-[var(--border-hairline)]">
                    Pearson IAL
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Exact specification constants, equations &amp; tables
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-flex items-center kbd-keycap">D / Shift+D</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Data Booklet drawer"
                className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                title="Close Drawer (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Subject Switcher Segmented Control */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center bg-[var(--bg-inset)] p-0.5 rounded-md text-xs w-full gap-0.5 border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setSubject('physics')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-1 rounded font-semibold transition-colors truncate ${
                  subject === 'physics'
                    ? 'bg-[#1D4ED8] dark:bg-[#2563EB] text-white'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Physics</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubject('chemistry');
                  setChemistryTab('periodic_table');
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-1 rounded font-semibold transition-colors truncate ${
                  subject === 'chemistry'
                    ? 'bg-[#C2410C] dark:bg-[#EA580C] text-white'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Chemistry</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubject('mathematics');
                  setMathTab('pure');
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-1 rounded font-semibold transition-colors truncate ${
                  subject === 'mathematics'
                    ? 'bg-[#7E22CE] dark:bg-[#9333EA] text-white'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Sigma className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Mathematics</span>
              </button>
            </div>
          </div>

          {/* Real-Time Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none" />
            <input
              type="text"
              placeholder={
                subject === 'physics'
                  ? 'Search constants or equations (e.g. g, Stokes, SHM)...'
                  : subject === 'mathematics'
                  ? 'Search formulae (e.g. binomial, suvat, normal)...'
                  : 'Search constants, indicators, NMR shifts, redox...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-md pl-9 pr-8 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--subject-accent)] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear formula search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Subtopic Tabs */}
          <div>
            {subject === 'physics' ? (
              <div className="grid grid-cols-3 gap-1 w-full text-xs">
                <button
                  type="button"
                  onClick={() => setPhysicsTab('constants')}
                  className={`py-1.5 px-1 rounded-md font-semibold text-center truncate transition-colors border ${
                    physicsTab === 'constants'
                      ? 'bg-[#EFF6FF] dark:bg-[rgba(59,130,246,0.16)] text-[#1D4ED8] dark:text-[#60A5FA] border-[#BFDBFE] dark:border-[rgba(96,165,250,0.35)]'
                      : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  Data Sheet (14)
                </button>
                <button
                  type="button"
                  onClick={() => setPhysicsTab('ias')}
                  className={`py-1.5 px-1 rounded-md font-semibold text-center truncate transition-colors border ${
                    physicsTab === 'ias'
                      ? 'bg-[#EFF6FF] dark:bg-[rgba(59,130,246,0.16)] text-[#1D4ED8] dark:text-[#60A5FA] border-[#BFDBFE] dark:border-[rgba(96,165,250,0.35)]'
                      : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  IAS Equations
                </button>
                <button
                  type="button"
                  onClick={() => setPhysicsTab('ia2')}
                  className={`py-1.5 px-1 rounded-md font-semibold text-center truncate transition-colors border ${
                    physicsTab === 'ia2'
                      ? 'bg-[#EFF6FF] dark:bg-[rgba(59,130,246,0.16)] text-[#1D4ED8] dark:text-[#60A5FA] border-[#BFDBFE] dark:border-[rgba(96,165,250,0.35)]'
                      : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  IA2 Equations
                </button>
              </div>
            ) : subject === 'mathematics' ? (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1 w-full text-xs">
                  <button
                    type="button"
                    onClick={() => setMathTab('pure')}
                    className={`py-1.5 px-1 rounded-md font-semibold text-center truncate transition-colors border ${
                      mathTab === 'pure'
                        ? 'bg-[#FAF5FF] dark:bg-[rgba(168,85,247,0.16)] text-[#7E22CE] dark:text-[#C084FC] border-[#E9D5FF] dark:border-[rgba(192,132,252,0.35)]'
                        : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    Pure (P1–P4)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMathTab('mechanics')}
                    className={`py-1.5 px-1 rounded-md font-semibold text-center truncate transition-colors border ${
                      mathTab === 'mechanics'
                        ? 'bg-[#FAF5FF] dark:bg-[rgba(168,85,247,0.16)] text-[#7E22CE] dark:text-[#C084FC] border-[#E9D5FF] dark:border-[rgba(192,132,252,0.35)]'
                        : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    Mechanics (M1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMathTab('statistics')}
                    className={`py-1.5 px-1 rounded-md font-semibold text-center truncate transition-colors border ${
                      mathTab === 'statistics'
                        ? 'bg-[#FAF5FF] dark:bg-[rgba(168,85,247,0.16)] text-[#7E22CE] dark:text-[#C084FC] border-[#E9D5FF] dark:border-[rgba(192,132,252,0.35)]'
                        : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    Statistics (S1)
                  </button>
                </div>

                {/* 3-Way Formula Filter Segmented Control */}
                <div className="flex items-center bg-[var(--bg-inset)] p-0.5 rounded-md text-xs gap-0.5 border border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => setMathFilter('all')}
                    className={`flex-1 py-1 px-1.5 rounded font-semibold text-center transition-colors truncate text-[11px] ${
                      mathFilter === 'all'
                        ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    All Formulae
                  </button>
                  <button
                    type="button"
                    onClick={() => setMathFilter('in_booklet')}
                    className={`flex-1 py-1 px-1.5 rounded font-semibold text-center transition-colors truncate text-[11px] flex items-center justify-center gap-1 ${
                      mathFilter === 'in_booklet'
                        ? 'bg-emerald-700 dark:bg-emerald-600 text-white'
                        : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                    <span className="truncate">In Yellow Booklet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMathFilter('must_memorise')}
                    className={`flex-1 py-1 px-1.5 rounded font-semibold text-center transition-colors truncate text-[11px] flex items-center justify-center gap-1 ${
                      mathFilter === 'must_memorise'
                        ? 'bg-amber-600 text-white'
                        : 'text-amber-700 dark:text-amber-400 hover:bg-amber-500/10'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                    <span className="truncate">Must Memorise</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1 w-full text-xs">
                <button
                  type="button"
                  onClick={() => setChemistryTab('periodic_table')}
                  className={`py-1.5 px-1 rounded-md font-semibold text-center truncate transition-colors border ${
                    chemistryTab === 'periodic_table'
                      ? 'bg-[#FFF7ED] dark:bg-[rgba(249,115,22,0.16)] text-[#C2410C] dark:text-[#FB923C] border-[#FED7AA] dark:border-[rgba(251,146,60,0.35)]'
                      : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  Periodic Table
                </button>
                <button
                  type="button"
                  onClick={() => setChemistryTab('constants_indicators')}
                  className={`py-1.5 px-1 rounded-md font-semibold text-center truncate transition-colors border ${
                    chemistryTab === 'constants_indicators'
                      ? 'bg-[#FFF7ED] dark:bg-[rgba(249,115,22,0.16)] text-[#C2410C] dark:text-[#FB923C] border-[#FED7AA] dark:border-[rgba(251,146,60,0.35)]'
                      : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  Constants
                </button>
                <button
                  type="button"
                  onClick={() => setChemistryTab('spectroscopy')}
                  className={`py-1.5 px-1 rounded-md font-semibold text-center truncate transition-colors border ${
                    chemistryTab === 'spectroscopy'
                      ? 'bg-[#FFF7ED] dark:bg-[rgba(249,115,22,0.16)] text-[#C2410C] dark:text-[#FB923C] border-[#FED7AA] dark:border-[rgba(251,146,60,0.35)]'
                      : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  IR &amp; NMR
                </button>
                <button
                  type="button"
                  onClick={() => setChemistryTab('redox')}
                  className={`py-1.5 px-1 rounded-md font-semibold text-center truncate transition-colors border ${
                    chemistryTab === 'redox'
                      ? 'bg-[#FFF7ED] dark:bg-[rgba(249,115,22,0.16)] text-[#C2410C] dark:text-[#FB923C] border-[#FED7AA] dark:border-[rgba(251,146,60,0.35)]'
                      : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  Redox (E°)
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Drawer Body Scroll Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[var(--bg-paper)]">
          {subject === 'physics' && (
            <PhysicsReference
              physicsTab={physicsTab}
              searchQuery={searchQuery}
              copiedId={copiedId}
              onCopy={copyToClipboard}
            />
          )}

          {subject === 'chemistry' && (
            <ChemistryReference
              chemistryTab={chemistryTab}
              searchQuery={searchQuery}
              periodicView={periodicView}
              onChangePeriodicView={setPeriodicView}
              copiedId={copiedId}
              onCopy={copyToClipboard}
            />
          )}

          {subject === 'mathematics' && (
            <MathReference
              mathTab={mathTab}
              mathFilter={mathFilter}
              onChangeMathFilter={setMathFilter}
              searchQuery={searchQuery}
              copiedId={copiedId}
              onCopy={copyToClipboard}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default DataBookletDrawer;
