import React, { useMemo, useCallback } from 'react';
import {
  FlaskConical,
  Atom,
  Compass,
  FileText,
  ArrowRight,
  Search,
  Printer,
  BookOpen,
  Sigma,
  PenTool,
  CheckCircle2,
} from 'lucide-react';
import { AppView, QuestionItem } from '../types';
import { useProgress } from '../context/ProgressContext';
import { CANONICAL_SUBJECT_THEMES } from '../utils/subjectTheme';
import { SUBJECT_CATALOG_DEFAULTS } from '../constants/subjectMetadata';

interface HomePageProps {
  onNavigate: (view: AppView) => void;
  questions: QuestionItem[];
  physicsQuestions?: QuestionItem[];
  mathematicsQuestions?: QuestionItem[];
  onOpenCommandPalette?: () => void;
  onOpenDataBooklet?: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  onNavigate,
  questions,
  physicsQuestions = [],
  mathematicsQuestions = [],
  onOpenCommandPalette,
  onOpenDataBooklet,
}) => {
  const { questionStatuses } = useProgress();

  const {
    chemTotal,
    chemPapers,
    chemMarks,
    physTotal,
    physPapers,
    physMarks,
    mathTotal,
    mathPapers,
    mathMarks,
  } = useMemo(() => {
    const chemTot = questions.length || SUBJECT_CATALOG_DEFAULTS.chemistry.questions;
    const chemP =
      new Set(
        questions.map((q) => q.paperId || `${q.unitCode}_${q.year}_${q.session}`)
      ).size || SUBJECT_CATALOG_DEFAULTS.chemistry.papers;
    const chemM =
      questions.reduce((sum, q) => sum + (q.marks || 0), 0) ||
      SUBJECT_CATALOG_DEFAULTS.chemistry.marks;

    const physTot = physicsQuestions.length || SUBJECT_CATALOG_DEFAULTS.physics.questions;
    const physP =
      new Set(
        physicsQuestions.map(
          (q) => q.paperId || `${q.unitCode}_${q.year}_${q.session}`
        )
      ).size || SUBJECT_CATALOG_DEFAULTS.physics.papers;
    const physM =
      physicsQuestions.reduce((sum, q) => sum + (q.marks || 0), 0) ||
      SUBJECT_CATALOG_DEFAULTS.physics.marks;

    const mathTot = mathematicsQuestions.length || SUBJECT_CATALOG_DEFAULTS.mathematics.questions;
    const mathP =
      new Set(
        mathematicsQuestions.map(
          (q) => q.paperId || `${q.unitCode}_${q.year}_${q.session}`
        )
      ).size || SUBJECT_CATALOG_DEFAULTS.mathematics.papers;
    const mathM =
      mathematicsQuestions.reduce((sum, q) => sum + (q.marks || 0), 0) ||
      SUBJECT_CATALOG_DEFAULTS.mathematics.marks;

    return {
      chemTotal: chemTot,
      chemPapers: chemP,
      chemMarks: chemM,
      physTotal: physTot,
      physPapers: physP,
      physMarks: physM,
      mathTotal: mathTot,
      mathPapers: mathP,
      mathMarks: mathM,
    };
  }, [questions, physicsQuestions, mathematicsQuestions]);

  // Live Mastery Progress calculation per subject prefix
  const { chemCompleted, physCompleted, mathCompleted } = useMemo(() => {
    let chem = 0;
    let phys = 0;
    let math = 0;

    for (const [qId, status] of Object.entries(questionStatuses || {})) {
      const isDone =
        status === 'mastered' ||
        status === 'correct' ||
        (status as string) === 'completed';
      if (!isDone) continue;

      const lower = qId.toLowerCase();
      if (lower.startsWith('wch')) {
        chem++;
      } else if (lower.startsWith('wph')) {
        phys++;
      } else if (
        lower.startsWith('wma') ||
        lower.startsWith('wme') ||
        lower.startsWith('wst')
      ) {
        math++;
      }
    }

    return {
      chemCompleted: chem,
      physCompleted: phys,
      mathCompleted: math,
    };
  }, [questionStatuses]);

  const totalQuestionsCombined = chemTotal + physTotal + mathTotal;
  const totalPapersCombined = chemPapers + physPapers + mathPapers;
  const totalMarksCombined = chemMarks + physMarks + mathMarks;

  const chemProgressPct = Math.min(100, (chemCompleted / chemTotal) * 100);
  const physProgressPct = Math.min(100, (physCompleted / physTotal) * 100);
  const mathProgressPct = Math.min(100, (mathCompleted / mathTotal) * 100);

  const triggerCommandPalette = useCallback(() => {
    if (onOpenCommandPalette) {
      onOpenCommandPalette();
    } else {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })
      );
    }
  }, [onOpenCommandPalette]);

  const triggerDataBooklet = useCallback(() => {
    if (onOpenDataBooklet) {
      onOpenDataBooklet();
    } else {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'd', bubbles: true })
      );
    }
  }, [onOpenDataBooklet]);

  const chemTheme = CANONICAL_SUBJECT_THEMES.chemistry;
  const physTheme = CANONICAL_SUBJECT_THEMES.physics;
  const mathTheme = CANONICAL_SUBJECT_THEMES.mathematics;

  const subjectCards = [
    {
      key: 'chemistry',
      title: 'Chemistry',
      badge: 'WCH11–16 · Full Suite',
      subtitle: 'Pearson Edexcel IAL · AS & A2',
      Icon: FlaskConical,
      theme: chemTheme,
      chips: ['UNIT 1', 'UNIT 2', 'UNIT 3', 'UNIT 4', 'UNIT 5', 'UNIT 6'],
      total: chemTotal,
      papers: chemPapers,
      marks: chemMarks,
      completed: chemCompleted,
      progressPct: chemProgressPct,
      highlights: [
        'Organic mechanisms, NMR spectra & titration curves',
        `WCH11–WCH16 reconciled (${chemMarks.toLocaleString()} marks)`,
      ],
      topicalView: 'chemistry-topical' as AppView,
      testMakerView: 'chemistry-test-maker' as AppView,
    },
    {
      key: 'physics',
      title: 'Physics',
      badge: 'WPH11–16 · Full Suite',
      subtitle: 'Pearson Edexcel IAL · AS & A2',
      Icon: Atom,
      theme: physTheme,
      chips: ['UNIT 1', 'UNIT 2', 'UNIT 3', 'UNIT 4', 'UNIT 5', 'UNIT 6'],
      total: physTotal,
      papers: physPapers,
      marks: physMarks,
      completed: physCompleted,
      progressPct: physProgressPct,
      highlights: [
        'Apparatus diagrams, circuits & nuclear decay curves',
        `WPH11–WPH16 reconciled (${physMarks.toLocaleString()} marks)`,
      ],
      topicalView: 'physics-topical' as AppView,
      testMakerView: 'physics-test-maker' as AppView,
    },
    {
      key: 'mathematics',
      title: 'Mathematics',
      badge: 'P1–P4, M1, S1 · Full Suite',
      subtitle: 'Pearson Edexcel IAL · AS & A2',
      Icon: Sigma,
      theme: mathTheme,
      chips: ['P1', 'P2', 'P3', 'P4', 'M1', 'S1'],
      total: mathTotal,
      papers: mathPapers,
      marks: mathMarks,
      completed: mathCompleted,
      progressPct: mathProgressPct,
      highlights: [
        'Pure Mathematics, Mechanics & Statistics solutions',
        `WMA11–14, WME01, WST01 (${mathMarks.toLocaleString()} marks)`,
      ],
      topicalView: 'mathematics-topical' as AppView,
      testMakerView: 'mathematics-test-maker' as AppView,
    },
  ];

  return (
    <main className="relative flex-1 overflow-y-auto bg-[var(--bg-paper)] text-[var(--ink-primary)] min-h-0 select-none transition-colors">
      {/* Editorial Masthead Band */}
      <section className="w-full border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-[62ch]">
              <h1 className="font-editorial text-[30px] sm:text-[40px] font-semibold tracking-[-0.025em] leading-[1.1] text-[var(--ink-primary)]">
                Edexcel IAL Workspace
              </h1>
              <p className="mt-3 text-[15px] leading-[1.6] text-[var(--ink-muted)]">
                Authentic past paper questions organized strictly by Pearson Edexcel International A-Level
                specification subtopics, with side-by-side mark schemes and a deterministic PDF mock exam builder.
              </p>
            </div>

            <button
              type="button"
              onClick={triggerCommandPalette}
              className="w-full lg:w-[390px] shrink-0 cursor-pointer rounded-lg bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Search className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                <span className="text-xs sm:text-[13px] text-[var(--ink-muted)] truncate">
                  Jump to unit, subtopic, or paper (WCH11)...
                </span>
              </span>
              <kbd className="kbd-keycap shrink-0">Ctrl K</kbd>
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Body */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        {/* Hairline Telemetry Stat Strip */}
        <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
          <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--border-hairline)]">
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-center gap-2 mb-1.5">
                <span className={`w-2.5 h-2.5 rounded-[2px] shrink-0 ${chemTheme.swatchClass}`} />
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Total Questions
                </span>
              </div>
              <div className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--ink-primary)] font-mono tabular-nums">
                {totalQuestionsCombined.toLocaleString()}
              </div>
              <div className="text-[12px] text-[var(--ink-caption)] mt-1">
                3 Edexcel IAL Subjects
              </div>
            </div>

            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-center gap-2 mb-1.5">
                <span className={`w-2.5 h-2.5 rounded-[2px] shrink-0 ${physTheme.swatchClass}`} />
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Past Papers
                </span>
              </div>
              <div className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--ink-primary)] font-mono tabular-nums">
                {totalPapersCombined.toLocaleString()}
              </div>
              <div className="text-[12px] text-[var(--ink-caption)] mt-1">
                Jan 2019 – Jun 2026
              </div>
            </div>

            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-center gap-2 mb-1.5">
                <span className={`w-2.5 h-2.5 rounded-[2px] shrink-0 ${mathTheme.swatchClass}`} />
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Active Units
                </span>
              </div>
              <div className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--ink-primary)] font-mono tabular-nums">
                18
              </div>
              <div className="text-[12px] text-[var(--ink-caption)] mt-1">
                6 Chem · 6 Phys · 6 Math
              </div>
            </div>

            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] shrink-0 bg-[#15803D] dark:bg-[#4ADE80]" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Available Marks
                </span>
              </div>
              <div className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--ink-primary)] font-mono tabular-nums">
                {totalMarksCombined.toLocaleString()}
              </div>
              <div className="text-[12px] text-[var(--ink-caption)] mt-1">
                Audit-Reconciled Rubrics
              </div>
            </div>
          </div>
        </div>

        {/* Subject Portals Section */}
        <section>
          <div className="mb-5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <div>
              <h2 className="font-editorial text-[22px] sm:text-[25px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                Pearson Edexcel IAL Portals
              </h2>
              <p className="text-[13px] text-[var(--ink-muted)] mt-0.5">
                Select a subject portal to practice topical questions or assemble custom mock assessments
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {subjectCards.map((card) => {
              const Icon = card.Icon;
              return (
                <div
                  key={card.key}
                  className={`rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] border-t-[3px] ${card.theme.borderTopClass} hover:border-[#0F172A]/45 dark:hover:border-slate-500 p-5 sm:p-6 flex flex-col justify-between transition-colors duration-150`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div
                        className={`w-9 h-9 rounded-md border flex items-center justify-center ${card.theme.badgeClass}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono tabular-nums font-semibold border ${card.theme.badgeClass}`}
                      >
                        {card.badge}
                      </span>
                    </div>

                    <h3 className="font-editorial text-[21px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                      {card.title}
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)] font-mono tabular-nums mt-0.5 mb-3">
                      {card.subtitle}
                    </p>

                    <div className="flex flex-wrap gap-1 mb-4">
                      {card.chips.map((chip) => (
                        <span
                          key={chip}
                          className="font-mono text-[10px] tabular-nums px-2 py-0.5 rounded bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--ink-secondary)]"
                        >
                          {chip}
                        </span>
                      ))}
                    </div>

                    <ul className="text-xs text-[var(--ink-secondary)] space-y-1.5 mb-4 tabular-nums">
                      <li className="flex items-start gap-2">
                        <span
                          className={`w-1.5 h-1.5 rounded-[1px] mt-1.5 shrink-0 ${card.theme.swatchClass}`}
                        />
                        <span>
                          <strong className="font-semibold text-[var(--ink-primary)] font-mono">
                            {card.total.toLocaleString()}
                          </strong>{' '}
                          Questions ({card.papers} papers · 2019–2026)
                        </span>
                      </li>
                      {card.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span
                            className={`w-1.5 h-1.5 rounded-[1px] mt-1.5 shrink-0 ${card.theme.swatchClass}`}
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-auto pt-2">
                    <div className="mb-3 p-2.5 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
                      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums mb-1.5">
                        <span className="text-[var(--ink-muted)] flex items-center gap-1">
                          <CheckCircle2 className={`w-3 h-3 ${card.theme.textClass}`} />
                          <span>Mastery Progress</span>
                        </span>
                        <span className="text-[var(--ink-primary)] font-semibold">
                          {card.completed.toLocaleString()} / {card.total.toLocaleString()}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${card.theme.bgSolidClass}`}
                          style={{
                            width: `${
                              card.completed > 0 ? Math.max(2, card.progressPct) : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-[var(--border-hairline)]">
                      <button
                        type="button"
                        onClick={() => onNavigate(card.topicalView)}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[var(--action-primary-bg)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-fg)] font-semibold text-xs transition-colors"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Launch Topical Explorer</span>
                        <ArrowRight className="w-3 h-3 ml-auto" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(card.testMakerView)}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[var(--bg-surface)] hover:bg-[var(--bg-inset)] text-[var(--ink-secondary)] font-semibold text-xs border border-[var(--border-hairline)] transition-colors"
                      >
                        <FileText className={`w-3.5 h-3.5 ${card.theme.textClass}`} />
                        <span>Custom Test Maker</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* System Architecture 3-Column Strip */}
        <section className="pt-8 border-t border-[var(--border-hairline)]">
          <div className="mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-editorial text-[21px] sm:text-[24px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                Engineered for Edexcel IAL
              </h2>
              <p className="text-[13px] text-[var(--ink-muted)] mt-0.5">
                Rigorous specification alignment and distraction-free revision tooling across all 18 units
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className={`p-2 rounded-md border ${physTheme.badgeClass}`}>
                    <Printer className="w-4 h-4" />
                  </div>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${physTheme.badgeClass}`}
                  >
                    3-Stage Solver
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[var(--ink-primary)] mb-1.5">
                  Smart Mock Exam Solver &amp; A4 PDF Slicer
                </h3>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed mb-4">
                  Deterministic 3-stage exact mark-sum algorithm assembles official-length papers
                  with vertical multi-page A4 slicing for tall question crops.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-3 border-t border-[var(--border-hairline)]">
                {[
                  { label: '80m AS', cls: chemTheme.textClass },
                  { label: '90m IA2', cls: physTheme.textClass },
                  { label: '50m Practical', cls: 'text-[#15803D] dark:text-[#4ADE80]' },
                  { label: '75m Math', cls: mathTheme.textClass },
                ].map((preset) => (
                  <span
                    key={preset.label}
                    className={`font-mono text-[10px] tabular-nums px-2 py-0.5 rounded bg-[var(--bg-inset)] border border-[var(--border-hairline)] ${preset.cls}`}
                  >
                    {preset.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className={`p-2 rounded-md border ${chemTheme.badgeClass}`}>
                    <PenTool className="w-4 h-4" />
                  </div>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${chemTheme.badgeClass}`}
                  >
                    5MP Canvas
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[var(--ink-primary)] mb-1.5">
                  Split Viewer &amp; Interactive Annotation
                </h3>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed mb-4">
                  In-browser pen, highlighter, and text working out with instant split-pane mark
                  scheme comparison, Dark Paper mode, and anti-spoiler MCQ bar.
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[var(--border-hairline)] text-[11px] text-[var(--ink-muted)]">
                <span>Shortcuts</span>
                <div className="flex items-center gap-1.5">
                  <kbd className="kbd-keycap">Space / M</kbd>
                  <kbd className="kbd-keycap">J / K</kbd>
                  <kbd className="kbd-keycap">A–D</kbd>
                </div>
              </div>
            </div>

            <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className={`p-2 rounded-md border ${mathTheme.badgeClass}`}>
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${mathTheme.badgeClass}`}
                  >
                    Reference Suite
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[var(--ink-primary)] mb-1.5">
                  Interactive Data Booklet &amp; Reference Suite
                </h3>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed mb-4">
                  18-column Periodic Table, 1H/13C NMR shift bars, Physics Appendix 7/8,
                  and Math Yellow Booklet + S1 Normal distribution tables.
                </p>
              </div>
              <div className="pt-3 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={triggerDataBooklet}
                  className="w-full flex items-center justify-between px-3 py-1.5 rounded-md bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <BookOpen className={`w-3.5 h-3.5 ${mathTheme.textClass}`} />
                    <span>Open Data Booklet</span>
                  </span>
                  <kbd className="kbd-keycap">D</kbd>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="pt-6 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row items-center justify-between text-xs text-[var(--ink-muted)] gap-4">
          <p>
            © {new Date().getFullYear()} Edexcel IAL Revision Platform. All question
            papers and mark schemes are copyright Pearson Edexcel.
          </p>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => onNavigate('chemistry-topical')}
              className="hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors font-medium"
            >
              Chemistry (Units 1–6)
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => onNavigate('physics-topical')}
              className="hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors font-medium"
            >
              Physics (Units 1–6)
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => onNavigate('mathematics-topical')}
              className="hover:text-[#7E22CE] dark:hover:text-[#C084FC] transition-colors font-medium"
            >
              Mathematics (P1–P4, M1, S1)
            </button>
          </div>
        </footer>
      </div>
    </main>
  );
};

export default HomePage;
