import React, { useMemo, useCallback } from 'react';
import {
  FlaskConical,
  Atom,
  Compass,
  FileText,
  ArrowRight,
  Search,
  BookOpen,
  Sigma,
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

  // Live completion count per subject prefix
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
      key: 'mathematics',
      title: 'Mathematics',
      code: 'P1–P4, M1, S1',
      unitsSummary: 'WMA11–14, WME01, WST01 · AS & A2',
      Icon: Sigma,
      theme: mathTheme,
      total: mathTotal,
      papers: mathPapers,
      marks: mathMarks,
      completed: mathCompleted,
      progressPct: mathProgressPct,
      description: 'Pure Mathematics, Mechanics, and Statistics with full mark schemes.',
      topicalView: 'mathematics-topical' as AppView,
      testMakerView: 'mathematics-test-maker' as AppView,
    },
    {
      key: 'physics',
      title: 'Physics',
      code: 'WPH11–16',
      unitsSummary: 'Units 1–6 · AS & A2',
      Icon: Atom,
      theme: physTheme,
      total: physTotal,
      papers: physPapers,
      marks: physMarks,
      completed: physCompleted,
      progressPct: physProgressPct,
      description: 'Mechanics, waves, fields, circuits, and practical apparatus questions.',
      topicalView: 'physics-topical' as AppView,
      testMakerView: 'physics-test-maker' as AppView,
    },
    {
      key: 'chemistry',
      title: 'Chemistry',
      code: 'WCH11–16',
      unitsSummary: 'Units 1–6 · AS & A2',
      Icon: FlaskConical,
      theme: chemTheme,
      total: chemTotal,
      papers: chemPapers,
      marks: chemMarks,
      completed: chemCompleted,
      progressPct: chemProgressPct,
      description: 'Organic mechanisms, NMR spectra, equilibria, and titration curves.',
      topicalView: 'chemistry-topical' as AppView,
      testMakerView: 'chemistry-test-maker' as AppView,
    },
  ];

  return (
    <main className="relative flex-1 overflow-y-auto bg-[var(--bg-paper)] text-[var(--ink-primary)] min-h-0 select-none">
      {/* Masthead Band */}
      <section className="w-full border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="max-w-[60ch]">
              <h1 className="font-editorial text-[30px] sm:text-[38px] font-semibold tracking-[-0.025em] leading-[1.1] text-[var(--ink-primary)]">
                Edexcel IAL
              </h1>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-[var(--ink-muted)]">
                Practice past paper questions sorted by specification topic, check mark schemes
                side by side, and assemble custom mock papers.
              </p>
              <p className="mt-3 text-xs text-[var(--ink-caption)] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  <strong className="font-semibold text-[var(--ink-secondary)]">
                    {totalQuestionsCombined.toLocaleString()}
                  </strong>{' '}
                  questions
                </span>
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="font-semibold text-[var(--ink-secondary)]">
                      {totalPapersCombined.toLocaleString()}
                    </strong>{' '}
                    past papers (2019–2026)
                  </span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="font-semibold text-[var(--ink-secondary)]">
                      {totalMarksCombined.toLocaleString()}
                    </strong>{' '}
                    marks
                  </span>
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={triggerCommandPalette}
              className="w-full lg:w-[360px] shrink-0 cursor-pointer rounded-md bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Search className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                <span className="text-xs sm:text-[13px] text-[var(--ink-muted)] truncate">
                  Jump to unit, topic, or paper (WCH11)...
                </span>
              </span>
              <kbd className="kbd-keycap shrink-0">Ctrl K</kbd>
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Body */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-8">
        {/* Subject Cards */}
        <section>
          <div className="mb-4">
            <h2 className="font-editorial text-[21px] sm:text-[23px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
              Subjects
            </h2>
            <p className="text-[13px] text-[var(--ink-muted)] mt-0.5">
              Choose a subject to browse topical questions or build a custom paper.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {subjectCards.map((card) => {
              const Icon = card.Icon;
              return (
                <div
                  key={card.key}
                  className={`rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] border-t-[3px] ${card.theme.borderTopClass} hover:border-[var(--border-strong)] p-5 flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div
                        className={`w-9 h-9 rounded-md border flex items-center justify-center ${card.theme.badgeClass}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-mono tabular-nums font-medium text-[var(--ink-muted)]">
                        {card.code}
                      </span>
                    </div>

                    <h3 className="font-editorial text-[20px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                      {card.title}
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
                      {card.unitsSummary}
                    </p>

                    <p className="text-xs text-[var(--ink-secondary)] leading-relaxed mt-3">
                      {card.description}
                    </p>

                    <p className="text-xs text-[var(--ink-muted)] mt-3 tabular-nums">
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {card.total.toLocaleString()}
                      </span>{' '}
                      questions · {card.papers} papers · {card.marks.toLocaleString()} marks
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[var(--border-hairline)]">
                    <div className="mb-3.5">
                      <div className="flex items-center justify-between text-[11px] tabular-nums mb-1.5">
                        <span className="text-[var(--ink-muted)]">Completed</span>
                        <span className="text-[var(--ink-secondary)] font-medium">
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

                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => onNavigate(card.topicalView)}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[var(--action-primary-bg)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-fg)] font-semibold text-xs transition-colors"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Practice Questions</span>
                        <ArrowRight className="w-3 h-3 ml-auto" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(card.testMakerView)}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[var(--bg-surface)] hover:bg-[var(--bg-inset)] text-[var(--ink-secondary)] font-semibold text-xs border border-[var(--border-hairline)] transition-colors"
                      >
                        <FileText className={`w-3.5 h-3.5 ${card.theme.textClass}`} />
                        <span>Test Maker</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Compact Study Tools & Shortcuts Row */}
        <section className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--ink-muted)]">
            <span className="font-medium text-[var(--ink-primary)]">Quick tools</span>
            <button
              type="button"
              onClick={triggerDataBooklet}
              className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] font-medium transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Data &amp; Formulae</span>
              <kbd className="kbd-keycap">D</kbd>
            </button>
            <button
              type="button"
              onClick={triggerCommandPalette}
              className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] font-medium transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Quick Jump</span>
              <kbd className="kbd-keycap">Ctrl K</kbd>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11px] text-[var(--ink-muted)]">
            <span>Navigation:</span>
            <kbd className="kbd-keycap">&larr; / &rarr;</kbd>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <kbd className="kbd-keycap">Space</kbd>
              <span className="text-[var(--ink-caption)]">mark scheme</span>
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <kbd className="kbd-keycap">B</kbd>
              <span className="text-[var(--ink-caption)]">bookmark</span>
            </span>
          </div>
        </section>

        {/* Footer */}
        <footer className="pt-5 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row items-center justify-between text-xs text-[var(--ink-muted)] gap-3">
          <p>
            Past paper questions and mark schemes are copyright Pearson Edexcel.
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('mathematics-topical')}
              className="hover:text-[#7E22CE] dark:hover:text-[#C084FC] transition-colors font-medium"
            >
              Mathematics
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('physics-topical')}
              className="hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors font-medium"
            >
              Physics
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('chemistry-topical')}
              className="hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors font-medium"
            >
              Chemistry
            </button>
          </div>
        </footer>
      </div>
    </main>
  );
};

export default HomePage;
