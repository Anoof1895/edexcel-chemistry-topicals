import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Bookmark,
  Paperclip,
  FilterX,
  ChevronLeft,
  ChevronRight,
  List,
  X,
} from 'lucide-react';
import { QuestionItem, MasteryStatus } from '../types';
import {
  getQuestionType,
  getQuestionSubject,
  getQuestionMainSubtopic,
  getQuestionRelatedSubtopics,
  isPrimarySubtopicMatch,
} from '../utils/questionClassification';
import { getCanonicalSubjectTheme } from '../utils/subjectTheme';

interface QuestionListProps {
  questions: QuestionItem[];
  totalQuestionsCount?: number;
  subjectBookmarksCount?: number;
  selectedQuestionId: string | null;
  onSelectQuestion: (question: QuestionItem) => void;
  bookmarks: Set<string>;
  onToggleBookmark: (id: string) => void;
  questionStatuses: Record<string, MasteryStatus>;
  onCycleStatus: (id: string) => void;
  activeTab: 'all' | 'bookmarked';
  onTabChange: (tab: 'all' | 'bookmarked') => void;
  onClearFilters: () => void;
  isDrawerOpen?: boolean;
  onCloseDrawer?: () => void;
  selectedSubtopics?: string[];
}

export const cleanSubtopic = (title: string = ''): string => {
  return title.replace(/^(\d+(\.\d+)*(-\d+(\.\d+)*)?:\s*|topic\s+\d+:\s*)/i, '').trim();
};

export const formatPaperSeriesYear = (q: QuestionItem): string => {
  const session = q.session || '';
  let shortSession = session;
  const lower = session.toLowerCase();
  if (lower.includes('jan')) shortSession = 'Jan';
  else if (lower.includes('june') || lower.includes('may')) shortSession = 'June';
  else if (lower.includes('oct') || lower.includes('nov')) shortSession = 'Oct';

  const seriesPart =
    shortSession && q.year
      ? `${shortSession} ${q.year}`
      : q.series || `${q.unit} · ${q.year}`;
  const codePart = q.paperCode || q.paper_code || q.unitCode || '';
  return codePart ? `${seriesPart} · ${codePart}` : seriesPart;
};

export const getStatusConfig = (status: MasteryStatus = 'unattempted') => {
  switch (status) {
    case 'mastered':
    case 'correct':
      return {
        label: status === 'correct' ? 'Correct' : 'Mastered',
        shortLabel: status === 'correct' ? 'Correct' : 'Mastered',
        bg: 'bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0] dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 dark:text-[#4ADE80] dark:border-emerald-500/30',
        dot: 'bg-[#15803D] dark:bg-[#4ADE80]',
      };
    case 'review':
    case 'incorrect':
      return {
        label: status === 'incorrect' ? 'Incorrect' : 'Review Needed',
        shortLabel: status === 'incorrect' ? 'Incorrect' : 'Review',
        bg: 'bg-[#FFFBEB] hover:bg-[#FEF3C7] text-[#B45309] border-[#FDE68A] dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-[#FBBF24] dark:border-amber-500/30',
        dot: 'bg-[#B45309] dark:bg-[#FBBF24]',
      };
    case 'unattempted':
    default:
      return {
        label: 'Unattempted',
        shortLabel: 'Unattempted',
        bg: 'bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] border-[var(--border-hairline)]',
        dot: 'bg-[var(--ink-caption)]',
      };
  }
};

export const SERIES_WEIGHT: Record<string, number> = {
  october: 3,
  oct: 3,
  'oct/nov': 3,
  november: 3,
  nov: 3,
  june: 2,
  jun: 2,
  'may/june': 2,
  may: 2,
  january: 1,
  jan: 1,
};

function getSeriesWeight(q: QuestionItem): number {
  const sessionKey = (q.session || '').toLowerCase().trim();
  if (SERIES_WEIGHT[sessionKey]) return SERIES_WEIGHT[sessionKey];

  const seriesKey = (q.series || '')
    .toLowerCase()
    .replace(/\b\d{4}\b/g, '')
    .trim();
  if (SERIES_WEIGHT[seriesKey]) return SERIES_WEIGHT[seriesKey];

  const combined = `${sessionKey} ${seriesKey} ${(q.paperId || (q as any).paper_id || '').toLowerCase()}`;
  if (combined.includes('oct') || combined.includes('nov')) return 3;
  if (combined.includes('jun') || combined.includes('may')) return 2;
  if (combined.includes('jan')) return 1;
  return 0;
}

export function sortQuestionsLatestFirst(a: QuestionItem, b: QuestionItem): number {
  const unitA = (a.unit || a.unitCode || '').toString();
  const unitB = (b.unit || b.unitCode || '').toString();
  const unitCompare = unitA.localeCompare(unitB, undefined, { numeric: true, sensitivity: 'base' });
  if (unitCompare !== 0) return unitCompare;

  const yearA = Number(a.year) || 0;
  const yearB = Number(b.year) || 0;
  if (yearB !== yearA) return yearB - yearA;

  const weightA = getSeriesWeight(a);
  const weightB = getSeriesWeight(b);
  if (weightB !== weightA) return weightB - weightA;

  const paperA = (a.paperId || (a as any).paper_id || '').toString().toLowerCase();
  const paperB = (b.paperId || (b as any).paper_id || '').toString().toLowerCase();
  if (paperA !== paperB) {
    return paperA.localeCompare(paperB, undefined, { numeric: true, sensitivity: 'base' });
  }

  const rawQNumA = String(a.questionNumber ?? (a as any).question_number ?? '').replace(/^q/i, '').trim();
  const rawQNumB = String(b.questionNumber ?? (b as any).question_number ?? '').replace(/^q/i, '').trim();
  const qNumA = parseInt(rawQNumA, 10);
  const qNumB = parseInt(rawQNumB, 10);
  if (!Number.isNaN(qNumA) && !Number.isNaN(qNumB) && qNumA !== qNumB) {
    return qNumA - qNumB;
  }
  return rawQNumA.localeCompare(rawQNumB, undefined, { numeric: true, sensitivity: 'base' });
}

const PAGE_SIZE = 20;

function getPaginationItems(current: number, total: number): (number | '...')[] {
  if (total <= 6) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 3) {
    return [1, 2, 3, 4, '...', total];
  }
  if (current >= total - 2) {
    return [1, '...', total - 3, total - 2, total - 1, total];
  }
  return [1, '...', current - 1, current, current + 1, '...', total];
}

export const QuestionList: React.FC<QuestionListProps> = ({
  questions,
  totalQuestionsCount,
  subjectBookmarksCount,
  selectedQuestionId,
  onSelectQuestion,
  bookmarks,
  onToggleBookmark,
  questionStatuses,
  onCycleStatus,
  activeTab,
  onTabChange,
  onClearFilters,
  isDrawerOpen = false,
  onCloseDrawer,
  selectedSubtopics = [],
}) => {
  const sortedQuestions = questions;

  const [currentPage, setCurrentPage] = useState<number>(() => {
    if (selectedQuestionId && sortedQuestions.length > 0) {
      const idx = sortedQuestions.findIndex((q) => q.id === selectedQuestionId);
      if (idx !== -1) return Math.floor(idx / PAGE_SIZE) + 1;
    }
    return 1;
  });
  const listRef = useRef<HTMLDivElement>(null);
  const prevTabRef = useRef<'all' | 'bookmarked'>(activeTab);

  const totalPages = Math.max(1, Math.ceil(sortedQuestions.length / PAGE_SIZE));

  useEffect(() => {
    if (!selectedQuestionId || sortedQuestions.length === 0) return;
    const idx = sortedQuestions.findIndex((q) => q.id === selectedQuestionId);
    if (idx !== -1) {
      const targetPage = Math.floor(idx / PAGE_SIZE) + 1;
      setCurrentPage(targetPage);
    }
  }, [selectedQuestionId, sortedQuestions]);

  useEffect(() => {
    if (!selectedQuestionId || !listRef.current) return;
    const raf = requestAnimationFrame(() => {
      const safeId =
        typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(selectedQuestionId) : selectedQuestionId;
      const activeEl = listRef.current?.querySelector<HTMLElement>(`[data-question-id="${safeId}"]`);
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });

    return () => cancelAnimationFrame(raf);
  }, [selectedQuestionId, currentPage, sortedQuestions.length, activeTab]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [currentPage, totalPages]);

  useEffect(() => {
    if (prevTabRef.current !== activeTab) {
      prevTabRef.current = activeTab;
      setCurrentPage(1);
    }
  }, [activeTab]);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) return;
    setCurrentPage(page);
    listRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const paginatedQuestions = useMemo(() => {
    return sortedQuestions.slice(startIndex, startIndex + PAGE_SIZE);
  }, [sortedQuestions, startIndex]);

  const listSubject = useMemo(() => getQuestionSubject(sortedQuestions[0]), [sortedQuestions]);
  const listSubjectTheme = getCanonicalSubjectTheme(listSubject);

  return (
    <>
      {/* Mobile/Tablet Backdrop (< 1024px) */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={onCloseDrawer}
        />
      )}

      {/* Question List Sidebar / Slide-Over Drawer */}
      <aside
        role={isDrawerOpen ? 'dialog' : undefined}
        aria-modal={isDrawerOpen ? 'true' : undefined}
        aria-label="Question Navigator"
        className={`
          border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col shrink-0 select-none overflow-hidden transition-transform duration-200
          fixed inset-y-0 left-0 z-[70] w-80 max-w-[88vw] lg:shadow-none
          lg:static lg:w-80 lg:z-auto lg:translate-x-0
          ${isDrawerOpen ? 'translate-x-0 flex' : '-translate-x-full lg:translate-x-0 hidden lg:flex'}
        `}
      >
        {/* Mobile/Tablet Drawer Header (< 1024px) */}
        <div className="h-12 px-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between lg:hidden shrink-0">
          <div className="flex items-center gap-2">
            <List className={`w-4 h-4 ${listSubjectTheme.textClass}`} />
            <span className="font-semibold text-xs text-[var(--ink-primary)]">
              Question Navigator
            </span>
            <span
              className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded border ${listSubjectTheme.badgeClass}`}
            >
              {questions.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Close question navigator"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-inset)] transition-colors"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Single-Line Header Tabs: All vs Bookmarked */}
        <div className="p-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onTabChange('all')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors border whitespace-nowrap ${
              activeTab === 'all'
                ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] border-transparent'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-inset)] border-transparent'
            }`}
          >
            <span>All</span>
            <span
              className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                activeTab === 'all'
                  ? 'bg-white/15 dark:bg-slate-900/15 text-current'
                  : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)]'
              }`}
            >
              {totalQuestionsCount !== undefined ? totalQuestionsCount : questions.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('bookmarked')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors border whitespace-nowrap ${
              activeTab === 'bookmarked'
                ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/35'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-inset)] border-transparent'
            }`}
          >
            <Bookmark
              className={`w-3.5 h-3.5 shrink-0 ${
                (subjectBookmarksCount ?? bookmarks.size) > 0 ? 'fill-amber-500 text-amber-500' : ''
              }`}
            />
            <span>Bookmarked</span>
            <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-[var(--bg-inset)] text-[var(--ink-secondary)]">
              {subjectBookmarksCount ?? bookmarks.size}
            </span>
          </button>
        </div>

        {/* Scrollable Questions List Container */}
        <div
          ref={listRef}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2 py-2 space-y-1.5 bg-[var(--bg-inset)]"
        >
          {paginatedQuestions.length === 0 ? (
            activeTab === 'bookmarked' ? (
              <div className="p-8 text-center text-[var(--ink-muted)]">
                <Bookmark className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-xs font-semibold text-[var(--ink-primary)]">
                  No bookmarks yet
                </p>
                <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                  Press [B] or click the bookmark icon on any question to save it for review.
                </p>
              </div>
            ) : (
              <div className="p-8 text-center text-[var(--ink-muted)]">
                <FilterX className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-xs font-semibold text-[var(--ink-primary)]">
                  No questions match your filters
                </p>
                <p className="text-[11px] text-[var(--ink-muted)] mt-1 mb-3">
                  Try clearing search terms or selecting different topics.
                </p>
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="px-3 py-1.5 rounded-md bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] border border-[var(--border-hairline)] transition-colors"
                >
                  Reset Filters
                </button>
              </div>
            )
          ) : (
            paginatedQuestions.map((q) => {
              const isSelected = q.id === selectedQuestionId;
              const isBookmarked = bookmarks.has(q.id);
              const status = questionStatuses[q.id] || 'unattempted';
              const statusCfg = getStatusConfig(status);
              const qType = getQuestionType(q);
              const qSubject = getQuestionSubject(q);
              const qTheme = getCanonicalSubjectTheme(qSubject);
              const isMath = qSubject === 'mathematics';
              const paperInfo = formatPaperSeriesYear(q);
              const primarySubtopic = getQuestionMainSubtopic(q) || q.topic || '';
              const cleanedPrimary = cleanSubtopic(primarySubtopic);
              const relatedList = getQuestionRelatedSubtopics(q);
              const isSecondaryFilterMatch =
                selectedSubtopics.length > 0 && !isPrimarySubtopicMatch(q, selectedSubtopics);

              return (
                <div
                  key={q.id}
                  role="button"
                  tabIndex={0}
                  data-question-id={q.id}
                  onClick={() => {
                    onSelectQuestion(q);
                    if (onCloseDrawer) {
                      onCloseDrawer();
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectQuestion(q);
                      if (onCloseDrawer) {
                        onCloseDrawer();
                      }
                    }
                  }}
                  className={`group relative min-w-0 overflow-hidden rounded-lg py-2.5 px-3 cursor-pointer transition-colors border-y border-r border-l-[3px] ${
                    isSelected
                      ? `${qTheme.selectedCardClass} text-[var(--ink-primary)]`
                      : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] border-l-transparent hover:bg-[var(--bg-subtle)] hover:border-l-[var(--border-strong)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {/* Top Row: Q Number, Mark Badge, Type Pill, Stem Pill, Bookmark Action */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`font-mono tabular-nums font-bold text-sm tracking-tight ${
                          isSelected ? qTheme.textClass : 'text-[var(--ink-primary)]'
                        }`}
                      >
                        Q
                        {q.questionNumber ||
                          (q as any).question_number ||
                          q.id?.split('_').pop()?.replace(/^q/i, '') ||
                          ''}
                      </span>

                      <span className="font-mono tabular-nums text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--bg-inset)] text-[var(--ink-secondary)] border border-[var(--border-hairline)]">
                        {q.marks}m
                      </span>

                      {!isMath && (
                        <span
                          className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                            qType === 'mcq'
                              ? 'bg-[#FAF5FF] dark:bg-purple-500/15 text-[#7E22CE] dark:text-[#C084FC] border-[#E9D5FF] dark:border-purple-400/35'
                              : 'bg-[#EFF6FF] dark:bg-blue-500/15 text-[#1D4ED8] dark:text-[#60A5FA] border-[#BFDBFE] dark:border-blue-400/35'
                          }`}
                        >
                          {qType === 'mcq' ? 'MCQ' : 'Theory'}
                        </span>
                      )}

                      {q.hasStem && (
                        <span
                          title="Contains stitched shared question stem"
                          className="flex items-center gap-0.5 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[var(--bg-inset)] text-[var(--ink-secondary)] border border-[var(--border-hairline)]"
                        >
                          <Paperclip className="w-2.5 h-2.5" />
                          Stem
                        </span>
                      )}
                    </div>

                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleBookmark(q.id);
                        }}
                        aria-label={isBookmarked ? `Remove bookmark for Q${q.questionNumber}` : `Bookmark Q${q.questionNumber}`}
                        title={isBookmarked ? 'Remove bookmark [B]' : 'Bookmark question [B]'}
                        className={`p-1 rounded hover:bg-[var(--bg-inset)] transition-colors ${
                          isBookmarked
                            ? 'text-amber-500'
                            : 'text-[var(--ink-caption)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-amber-500' : ''}`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Sub-row: Paper series and year */}
                  <div className="text-[11px] tabular-nums text-[var(--ink-muted)] font-medium mt-1 flex items-center gap-1.5">
                    <span>{paperInfo}</span>
                  </div>

                  {/* Subtopic Badges */}
                  <div className="mt-1.5 flex flex-col gap-1">
                    <div
                      className={`transition-colors ${
                        isSelected
                          ? `text-xs font-medium line-clamp-2 ${qTheme.textClass}`
                          : 'text-[11px] text-[var(--ink-muted)] group-hover:text-[var(--ink-primary)] font-medium truncate'
                      }`}
                      title={
                        relatedList.length > 0
                          ? `Primary: ${primarySubtopic}\nRelated: ${relatedList.join('; ')}`
                          : primarySubtopic
                      }
                    >
                      <span className="inline-flex items-center gap-1 font-medium">
                        {cleanedPrimary || primarySubtopic}
                      </span>
                    </div>

                    {relatedList.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap">
                        {relatedList.slice(0, isSelected ? 3 : 2).map((s, sIdx) => {
                          const isMatchedSecondary =
                            isSecondaryFilterMatch && selectedSubtopics.includes(s);
                          return (
                            <span
                              key={sIdx}
                              title={`Related concept: ${s}`}
                              className={`inline-flex items-center text-[9px] font-normal px-1.5 py-0.5 rounded border truncate max-w-[200px] ${
                                isMatchedSecondary
                                  ? `${qTheme.badgeClass} font-medium`
                                  : 'bg-[var(--bg-inset)] text-[var(--ink-muted)] border-[var(--border-hairline)]'
                              }`}
                            >
                              +{cleanSubtopic(s)}
                            </span>
                          );
                        })}
                        {!isSelected && relatedList.length > 2 && (
                          <span className="text-[9px] text-[var(--ink-caption)] font-mono">
                            +{relatedList.length - 2} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Bottom Row: Status Pill */}
                  <div className="flex items-center justify-between pt-2 mt-2 border-t border-[var(--border-hairline)] text-[10px]">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCycleStatus(q.id);
                      }}
                      title={`Status: ${statusCfg.label}. Click to cycle: Unattempted -> Review Needed -> Mastered`}
                      className={`flex items-center gap-1.5 px-2 py-0.5 rounded font-medium border transition-colors ${statusCfg.bg}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                      <span>{statusCfg.label}</span>
                    </button>

                    {isSelected && (
                      <span className="text-[9px] font-mono text-[var(--ink-caption)] hidden sm:inline">
                        <kbd className="kbd-keycap">J</kbd>/<kbd className="kbd-keycap">K</kbd> nav
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination Bar */}
        {questions.length > 0 && (
          <div className="p-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col items-center gap-1.5 shrink-0">
            <div className="flex items-center justify-between w-full px-1 text-[11px] tabular-nums text-[var(--ink-muted)]">
              <span>
                Showing{' '}
                <span className="font-mono tabular-nums font-semibold text-[var(--ink-primary)]">
                  {startIndex + 1}
                </span>
                –
                <span className="font-mono tabular-nums font-semibold text-[var(--ink-primary)]">
                  {Math.min(startIndex + PAGE_SIZE, questions.length)}
                </span>{' '}
                of{' '}
                <span className="font-mono tabular-nums font-semibold text-[var(--ink-primary)]">
                  {questions.length}
                </span>
              </span>
              <span className="text-[10px] font-mono tabular-nums text-[var(--ink-caption)]">
                Page {currentPage} of {totalPages}
              </span>
            </div>

            <div className="flex items-center justify-center gap-1 w-full">
              <button
                type="button"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage <= 1}
                aria-label="Previous page"
                className={`w-7 h-7 flex items-center justify-center rounded-md text-xs font-semibold transition-colors ${
                  currentPage <= 1
                    ? 'text-[var(--ink-caption)] cursor-not-allowed opacity-40'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-inset)]'
                }`}
                title="Previous Page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {getPaginationItems(currentPage, totalPages).map((item, idx) => {
                if (item === '...') {
                  return (
                    <span
                      key={`dots-${idx}`}
                      className="w-5 text-center text-[var(--ink-caption)] text-xs select-none"
                    >
                      ...
                    </span>
                  );
                }

                const isCurrent = item === currentPage;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handlePageChange(item)}
                    className={`min-w-[28px] h-7 px-1.5 flex items-center justify-center rounded-md text-xs font-mono tabular-nums font-semibold transition-colors border ${
                      isCurrent
                        ? `${listSubjectTheme.badgeClass} font-bold`
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-inset)] border-transparent'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage >= totalPages}
                aria-label="Next page"
                className={`w-7 h-7 flex items-center justify-center rounded-md text-xs font-semibold transition-colors ${
                  currentPage >= totalPages
                    ? 'text-[var(--ink-caption)] cursor-not-allowed opacity-40'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-inset)]'
                }`}
                title="Next Page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
};

export default QuestionList;
