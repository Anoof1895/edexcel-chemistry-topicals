import React, { useMemo, useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Columns,
  Eye,
  CheckCircle2,
  Search,
  Layers,
  RotateCcw,
  Calendar,
  CalendarRange,
  SlidersHorizontal,
  X,
  Loader2,
} from 'lucide-react';
import { FilterState, ViewMode, QuestionItem, Subject, StatusFilter } from '../types';
import { SubtopicMultiSelect } from './SubtopicMultiSelect';
import { FilterMultiSelect, FilterOption } from './FilterMultiSelect';
import { SubtopicGroup } from '../constants/taxonomy';
import { getCanonicalSubjectTheme } from '../utils/subjectTheme';

export type { SubtopicGroup };

interface TopBarProps {
  filters: FilterState;
  onFilterChange: (updates: Partial<FilterState>) => void;
  availableUnits: string[];
  subtopicHierarchy: SubtopicGroup[];
  availableYears: number[];
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  totalFiltered: number;
  totalMarks: number;
  onResetFilters: () => void;
  allQuestions?: QuestionItem[];
  activeSubject?: Subject;
}

const STATUS_OPTIONS: Array<{
  value: StatusFilter;
  label: string;
  shortLabel: string;
  dotClass: string;
}> = [
  { value: 'all', label: 'All Questions', shortLabel: 'All Status', dotClass: 'bg-[var(--ink-caption)]' },
  { value: 'unattempted', label: 'Unattempted', shortLabel: 'Unattempted', dotClass: 'bg-slate-400 dark:bg-slate-500' },
  { value: 'incorrect', label: 'Incorrect', shortLabel: 'Incorrect', dotClass: 'bg-rose-500 dark:bg-rose-400' },
  { value: 'review', label: 'Review Needed', shortLabel: 'Review', dotClass: 'bg-amber-500 dark:bg-amber-400' },
  { value: 'mastered', label: 'Mastered', shortLabel: 'Mastered', dotClass: 'bg-emerald-600 dark:bg-emerald-400' },
];

export const TopBar: React.FC<TopBarProps> = ({
  filters,
  onFilterChange,
  availableUnits,
  subtopicHierarchy,
  availableYears,
  viewMode,
  onViewModeChange,
  totalFiltered,
  totalMarks,
  onResetFilters,
  allQuestions,
  activeSubject,
}) => {
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isSecondaryPopoverOpen, setIsSecondaryPopoverOpen] = useState(false);
  const secondaryTriggerRef = useRef<HTMLButtonElement>(null);
  const secondaryPopoverRef = useRef<HTMLDivElement>(null);
  const [secondaryPos, setSecondaryPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null);

  const updateSecondaryPosition = useCallback(() => {
    const el = secondaryTriggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(320, vw - 16);
    const left = Math.max(8, Math.min(rect.left, vw - width - 8));
    const top = rect.bottom + 8;
    const maxHeight = Math.min(480, Math.max(200, vh - top - 16));
    setSecondaryPos({ top, left, maxHeight });
  }, []);

  useLayoutEffect(() => {
    if (!isSecondaryPopoverOpen) return;
    updateSecondaryPosition();
    window.addEventListener('resize', updateSecondaryPosition);
    window.addEventListener('scroll', updateSecondaryPosition, true);
    return () => {
      window.removeEventListener('resize', updateSecondaryPosition);
      window.removeEventListener('scroll', updateSecondaryPosition, true);
    };
  }, [isSecondaryPopoverOpen, updateSecondaryPosition]);

  // Debounced search input state
  const [searchInput, setSearchInput] = useState(filters.searchQuery);
  const isSearchPending = searchInput !== filters.searchQuery;

  useEffect(() => {
    if (!isMobileDrawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileDrawerOpen]);

  useEffect(() => {
    setSearchInput(filters.searchQuery);
  }, [filters.searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== filters.searchQuery) {
        onFilterChange({ searchQuery: searchInput });
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [searchInput, filters.searchQuery, onFilterChange]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        secondaryTriggerRef.current &&
        !secondaryTriggerRef.current.contains(target) &&
        secondaryPopoverRef.current &&
        !secondaryPopoverRef.current.contains(target)
      ) {
        setIsSecondaryPopoverOpen(false);
      }
    };
    if (isSecondaryPopoverOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isSecondaryPopoverOpen]);

  const isMath = useMemo(() => {
    if (activeSubject) return activeSubject === 'mathematics';
    return (
      allQuestions?.some(
        (q) =>
          q.unitCode?.startsWith('WMA') ||
          q.unitCode?.startsWith('WME') ||
          q.unitCode?.startsWith('WST')
      ) ||
      availableUnits.some(
        (u) =>
          u.startsWith('WMA') ||
          u.startsWith('WME') ||
          u.startsWith('WST') ||
          u.includes('Pure') ||
          u.includes('Mechanics 1') ||
          u.includes('Statistics 1')
      )
    );
  }, [activeSubject, allQuestions, availableUnits]);

  const isPhysics = useMemo(() => {
    if (activeSubject) return activeSubject === 'physics';
    return (
      allQuestions?.some((q) => q.unitCode?.startsWith('WPH')) ||
      availableUnits.some((u) => u.startsWith('WPH'))
    );
  }, [activeSubject, allQuestions, availableUnits]);

  const currentSubject: Subject =
    activeSubject ?? (isMath ? 'mathematics' : isPhysics ? 'physics' : 'chemistry');
  const subjectTheme = getCanonicalSubjectTheme(currentSubject);

  const activeSegBtnClass =
    'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] font-semibold';

  // Precompute options with question counts
  const unitOptions: FilterOption[] = useMemo(() => {
    const counts = new Map<string, number>();
    if (allQuestions) {
      allQuestions.forEach((q) => {
        if (q.unit) counts.set(q.unit, (counts.get(q.unit) || 0) + 1);
      });
    }
    return availableUnits.map((u) => ({
      value: u,
      label: u,
      count: counts.get(u),
    }));
  }, [availableUnits, allQuestions]);

  // Unit-filtered questions (NOT filtered by selectedSubtopics) for accurate SubtopicMultiSelect counts
  const unitFilteredQuestions = useMemo(() => {
    const base = allQuestions || [];
    if (filters.selectedUnits.length === 0) return base;
    return base.filter((q) =>
      filters.selectedUnits.some((fu) => {
        if (fu === q.unit || fu === q.unitCode) return true;
        const fuPrefix = fu.split(':')[0].trim().toLowerCase();
        const qPrefix = (q.unit || '').split(':')[0].trim().toLowerCase();
        return Boolean(fuPrefix && qPrefix && fuPrefix === qPrefix);
      })
    );
  }, [allQuestions, filters.selectedUnits]);

  const yearOptions: FilterOption[] = useMemo(() => {
    const counts = new Map<string, number>();
    if (allQuestions) {
      allQuestions.forEach((q) => {
        if (q.year) {
          const yStr = String(q.year);
          counts.set(yStr, (counts.get(yStr) || 0) + 1);
        }
      });
    }
    return availableYears.map((yr) => ({
      value: String(yr),
      label: String(yr),
      count: counts.get(String(yr)),
    }));
  }, [availableYears, allQuestions]);

  const seriesOptions: FilterOption[] = useMemo(() => {
    const seriesList = ['January', 'May/June', 'October'];
    const counts = new Map<string, number>();
    if (allQuestions) {
      allQuestions.forEach((q) => {
        const qSession = (q.session || '').toLowerCase();
        const qSeries = (q.series || '').toLowerCase();
        for (const s of seriesList) {
          const target = s.toLowerCase();
          let match = false;
          if (target === 'january') {
            match = qSession.includes('jan') || qSeries.includes('jan');
          } else if (target === 'may/june') {
            match =
              qSession.includes('june') ||
              qSession.includes('may') ||
              qSeries.includes('june') ||
              qSeries.includes('may');
          } else if (target === 'october') {
            match =
              qSession.includes('oct') ||
              qSession.includes('nov') ||
              qSeries.includes('oct') ||
              qSeries.includes('nov');
          }
          if (match) {
            counts.set(s, (counts.get(s) || 0) + 1);
          }
        }
      });
    }
    return seriesList.map((s) => ({
      value: s,
      label: s,
      count: counts.get(s),
    }));
  }, [allQuestions]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.selectedUnits.length > 0) count++;
    if (filters.selectedSubtopics.length > 0) count++;
    if (filters.selectedYears.length > 0) count++;
    if (filters.selectedSeries.length > 0) count++;
    if (filters.statusFilter !== 'all') count++;
    if (filters.questionType !== 'all') count++;
    if (filters.bookmarkedOnly) count++;
    if (filters.searchQuery.trim().length > 0) count++;
    return count;
  }, [filters]);

  const activeSecondaryCount = useMemo(() => {
    let count = 0;
    if (filters.selectedYears.length > 0) count++;
    if (filters.selectedSeries.length > 0) count++;
    if (filters.statusFilter !== 'all') count++;
    return count;
  }, [filters.selectedYears, filters.selectedSeries, filters.statusFilter]);

  const toggleYear = (yStr: string) => {
    const current = filters.selectedYears;
    const updated = current.includes(yStr)
      ? current.filter((y) => y !== yStr)
      : [...current, yStr];
    onFilterChange({ selectedYears: updated });
  };

  const toggleSeries = (s: string) => {
    const current = filters.selectedSeries;
    const updated = current.includes(s)
      ? current.filter((item) => item !== s)
      : [...current, s];
    onFilterChange({ selectedSeries: updated });
  };

  const hasActiveFilters = activeFilterCount > 0;

  return (
    <>
      <header className="relative z-30 h-11 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] px-2.5 sm:px-4 flex items-center justify-between gap-2 sm:gap-3 select-none shrink-0 transition-colors">
        {/* Context Badge */}
        <div className="hidden xl:flex items-center gap-2 shrink-0">
          <span className="font-semibold text-xs tracking-tight text-[var(--ink-primary)] flex items-center gap-1.5">
            <span>Topical Explorer</span>
            <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
              <span aria-hidden="true" className="mr-1.5 text-[var(--border-strong)]">&middot;</span>
              {isMath ? 'P1–S1' : 'U1–6'}
            </span>
          </span>
        </div>

        {/* MOBILE & TABLET COMPACT BAR (< 1024px) */}
        <div className="flex lg:hidden items-center gap-2 flex-1 min-w-0 justify-between">
          <div className="relative flex-1 min-w-0 max-w-md">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-caption)] pointer-events-none" />
            <input
              type="text"
              placeholder="Search topic or Q#..."
              aria-label="Search topic or question number"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-lg pl-8 pr-7 py-1.5 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-caption)] focus:outline-none focus:border-[var(--border-strong)] transition-colors"
            />
            {isSearchPending ? (
              <Loader2 className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-caption)] animate-spin pointer-events-none" />
            ) : searchInput ? (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  onFilterChange({ searchQuery: '' });
                }}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-[var(--ink-caption)] hover:text-[var(--ink-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(true)}
            className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
              hasActiveFilters
                ? subjectTheme.badgeClass
                : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
            }`}
          >
            <SlidersHorizontal
              className={`w-3.5 h-3.5 shrink-0 ${
                hasActiveFilters ? subjectTheme.textClass : 'text-[var(--ink-caption)]'
              }`}
            />
            <span>Filters</span>
            {hasActiveFilters && (
              <span
                className={`w-4 h-4 rounded-full ${subjectTheme.bgSolidClass} text-white font-bold font-mono tabular-nums text-[10px] flex items-center justify-center`}
              >
                {activeFilterCount}
              </span>
            )}
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              aria-label="Reset all filters"
              title="Reset All Filters"
              className="p-2 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          </div>

          <div className="hidden sm:flex md:flex items-center bg-[var(--bg-inset)] p-0.5 rounded-lg border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => onViewModeChange('question-only')}
              aria-label="Question only view"
              title="Question Only"
              className={`p-1.5 rounded-md text-xs transition-colors ${
                viewMode === 'question-only'
                  ? activeSegBtnClass
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('split')}
              aria-label="Side-by-side split view"
              title="Side-by-Side Split"
              className={`p-1.5 rounded-md text-xs transition-colors ${
                viewMode === 'split'
                  ? activeSegBtnClass
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('ms-only')}
              aria-label="Mark scheme only view"
              title="Mark Scheme"
              className={`p-1.5 rounded-md text-xs transition-colors ${
                viewMode === 'ms-only'
                  ? activeSegBtnClass
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* DESKTOP STREAMLINED FILTER TOOLBAR (>= 1024px) */}
        <div className="hidden lg:flex items-center gap-2 flex-1 min-w-0 justify-center max-w-4xl">
          <div className="relative w-36 xl:w-48">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-caption)] pointer-events-none" />
            <input
              type="text"
              placeholder="Search topic or Q#..."
              aria-label="Search topic or question number"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-lg pl-8 pr-7 py-1 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-caption)] focus:outline-none focus:border-[var(--border-strong)] transition-colors"
            />
            {isSearchPending ? (
              <Loader2 className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-caption)] animate-spin pointer-events-none" />
            ) : searchInput ? (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  onFilterChange({ searchQuery: '' });
                }}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-[var(--ink-caption)] hover:text-[var(--ink-primary)]"
              >
                <X className="w-3 h-3" />
              </button>
            ) : null}
          </div>

          <FilterMultiSelect
            labelSingular="Unit"
            labelPlural="Units"
            icon={<Layers className={`w-3.5 h-3.5 shrink-0 ${subjectTheme.textClass}`} />}
            options={unitOptions}
            selectedValues={filters.selectedUnits}
            onChange={(units) => onFilterChange({ selectedUnits: units })}
            activeSubject={currentSubject}
          />

          <SubtopicMultiSelect
            hierarchy={subtopicHierarchy}
            selectedSubtopics={filters.selectedSubtopics}
            onChange={(subs) => onFilterChange({ selectedSubtopics: subs })}
            questions={unitFilteredQuestions}
            primaryOnly={Boolean(filters.primarySubtopicsOnly)}
            onTogglePrimaryOnly={(val) => onFilterChange({ primarySubtopicsOnly: val })}
            activeSubject={currentSubject}
          />

          {/* Question Type (All | MCQ | Theory) Segmented Switch - Hidden in Mathematics */}
          {!isMath && (
            <div className="flex items-center bg-[var(--bg-inset)] border border-[var(--border-hairline)] p-0.5 rounded-lg text-xs shrink-0">
              {(['all', 'mcq', 'theory'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onFilterChange({ questionType: t })}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    filters.questionType === t
                      ? activeSegBtnClass
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium'
                  }`}
                >
                  {t === 'all' ? 'All' : t === 'mcq' ? 'MCQ' : 'Theory'}
                </button>
              ))}
            </div>
          )}

          {/* Secondary Filters Popover Trigger */}
          <div className="relative shrink-0">
            <button
              ref={secondaryTriggerRef}
              type="button"
              onClick={() => setIsSecondaryPopoverOpen((prev) => !prev)}
              className={`h-7 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                activeSecondaryCount > 0
                  ? subjectTheme.badgeClass
                  : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
              }`}
              title="Consolidated filters: Year, Series, Status"
            >
              <SlidersHorizontal
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeSecondaryCount > 0 ? subjectTheme.textClass : 'text-[var(--ink-caption)]'
                }`}
              />
              <span>Filters</span>
              {activeSecondaryCount > 0 && (
                <span
                  className={`font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded-full ${subjectTheme.bgSolidClass} text-white`}
                >
                  {activeSecondaryCount}
                </span>
              )}
            </button>

            {isSecondaryPopoverOpen &&
              secondaryPos &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  ref={secondaryPopoverRef}
                  style={{
                    top: secondaryPos.top,
                    left: secondaryPos.left,
                    maxHeight: secondaryPos.maxHeight,
                    boxShadow: 'var(--shadow-popover)',
                  }}
                  className="fixed z-[9999] w-80 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg p-3 space-y-3 select-none"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-[var(--border-hairline)]">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink-primary)]">
                      <SlidersHorizontal className={`w-3.5 h-3.5 ${subjectTheme.textClass}`} />
                      <span>More Filters</span>
                      {activeSecondaryCount > 0 && (
                        <span
                          className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded border ${subjectTheme.badgeClass}`}
                        >
                          {activeSecondaryCount} active
                        </span>
                      )}
                    </div>
                    {activeSecondaryCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onFilterChange({
                            selectedYears: [],
                            selectedSeries: [],
                            statusFilter: 'all',
                          })
                        }
                        className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline font-semibold"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {/* Exam Years */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1">
                        <Calendar className={`w-3 h-3 ${subjectTheme.textClass}`} />
                        <span>Exam Year</span>
                      </label>
                      {filters.selectedYears.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onFilterChange({ selectedYears: [] })}
                          className={`text-[10px] font-semibold hover:underline ${subjectTheme.textClass}`}
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {availableYears.map((yr) => {
                        const yStr = String(yr);
                        const isSelected = filters.selectedYears.includes(yStr);
                        return (
                          <button
                            key={yr}
                            type="button"
                            onClick={() => toggleYear(yStr)}
                            className={`px-2 py-0.5 rounded text-xs font-mono tabular-nums transition-colors border ${
                              isSelected
                                ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] border-transparent font-semibold'
                                : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            {yr}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Series / Season */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1">
                        <CalendarRange className={`w-3 h-3 ${subjectTheme.textClass}`} />
                        <span>Series / Season</span>
                      </label>
                      {filters.selectedSeries.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onFilterChange({ selectedSeries: [] })}
                          className={`text-[10px] font-semibold hover:underline ${subjectTheme.textClass}`}
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {['January', 'May/June', 'October'].map((s) => {
                        const isSelected = filters.selectedSeries.includes(s);
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => toggleSeries(s)}
                            className={`px-2.5 py-0.5 rounded text-xs font-medium transition-colors border ${
                              isSelected
                                ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] border-transparent font-semibold'
                                : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            {s}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Revision Status */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span>Revision Status</span>
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-xs">
                      {STATUS_OPTIONS.map((st) => {
                        const isSelected = filters.statusFilter === st.value;
                        return (
                          <button
                            key={st.value}
                            type="button"
                            onClick={() => onFilterChange({ statusFilter: st.value })}
                            className={`flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium text-left truncate transition-colors border ${
                              isSelected
                                ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] border-transparent font-semibold'
                                : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full shrink-0 ${st.dotClass}`} />
                            <span className="truncate">{st.shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>,
                document.body
              )}
          </div>

          {/* Stats Pill */}
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[11px] font-mono tabular-nums text-[var(--ink-secondary)] shrink-0">
            <span className={`font-semibold ${subjectTheme.textClass}`}>{totalFiltered}</span> Qs
            <span className="text-[var(--ink-caption)]">·</span>
            <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">{totalMarks}</span> marks
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              aria-label="Reset all filters"
              title="Reset All Filters"
              className="p-1.5 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Desktop View Mode Switcher (>= 1024px) */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-[var(--bg-inset)] p-0.5 rounded-lg border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => onViewModeChange('question-only')}
              title="Question Only (Focus Mode - Hides Answers)"
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors ${
                viewMode === 'question-only'
                  ? activeSegBtnClass
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Question</span>
            </button>

            <button
              type="button"
              onClick={() => onViewModeChange('split')}
              title="Side-by-Side Split View"
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors ${
                viewMode === 'split'
                  ? activeSegBtnClass
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Split</span>
            </button>

            <button
              type="button"
              onClick={() => onViewModeChange('ms-only')}
              title="Mark Scheme Only"
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors ${
                viewMode === 'ms-only'
                  ? activeSegBtnClass
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark Scheme</span>
            </button>
          </div>
        </div>
      </header>

      {/* SLIDE-OVER FILTER DRAWER FOR TABLET & MOBILE (< 1024px, portaled above AppNavbar) */}
      {isMobileDrawerOpen && typeof document !== 'undefined' &&
        createPortal(
        <div
          className="fixed inset-0 z-[70] bg-slate-950/50 lg:hidden flex justify-end"
          onClick={() => setIsMobileDrawerOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filter Questions"
            className="w-full sm:w-[26rem] h-full bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] flex flex-col"
            style={{ boxShadow: 'var(--shadow-popover)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="h-14 px-4 border-b border-[var(--border-hairline)] bg-[var(--bg-inset)] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className={`w-4 h-4 ${subjectTheme.textClass}`} />
                <span className="font-semibold text-sm text-[var(--ink-primary)]">
                  Filter Questions
                </span>
                {hasActiveFilters && (
                  <span
                    className={`text-xs font-mono font-semibold px-2 py-0.5 rounded border ${subjectTheme.badgeClass}`}
                  >
                    {activeFilterCount} active
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-semibold px-2 py-1 rounded"
                  >
                    Reset All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  aria-label="Close filter drawer"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] block mb-1.5">
                  Search Keywords
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-caption)]" />
                  <input
                    type="text"
                    placeholder="Search topic, question number, or keyword..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="w-full bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-lg pl-9 pr-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-caption)] focus:outline-none focus:border-[var(--border-strong)]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] block mb-1.5">
                  Specification Unit
                </label>
                <FilterMultiSelect
                  labelSingular="Unit"
                  labelPlural="Units"
                  icon={<Layers className={`w-3.5 h-3.5 shrink-0 ${subjectTheme.textClass}`} />}
                  options={unitOptions}
                  selectedValues={filters.selectedUnits}
                  onChange={(units) => onFilterChange({ selectedUnits: units })}
                  fullWidth
                  activeSubject={currentSubject}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] block mb-1.5">
                  Topic &amp; Subtopics
                </label>
                <SubtopicMultiSelect
                  hierarchy={subtopicHierarchy}
                  selectedSubtopics={filters.selectedSubtopics}
                  onChange={(subs) => onFilterChange({ selectedSubtopics: subs })}
                  questions={unitFilteredQuestions}
                  fullWidth
                  primaryOnly={Boolean(filters.primarySubtopicsOnly)}
                  onTogglePrimaryOnly={(val) => onFilterChange({ primarySubtopicsOnly: val })}
                  activeSubject={currentSubject}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] block mb-1.5">
                    Exam Year
                  </label>
                  <FilterMultiSelect
                    labelSingular="Year"
                    labelPlural="Years"
                    icon={<Calendar className={`w-3.5 h-3.5 shrink-0 ${subjectTheme.textClass}`} />}
                    options={yearOptions}
                    selectedValues={filters.selectedYears}
                    onChange={(years) => onFilterChange({ selectedYears: years })}
                    badgeFontMono
                    fullWidth
                    activeSubject={currentSubject}
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] block mb-1.5">
                    Series / Season
                  </label>
                  <FilterMultiSelect
                    labelSingular="Series"
                    labelPlural="Series"
                    icon={<CalendarRange className={`w-3.5 h-3.5 shrink-0 ${subjectTheme.textClass}`} />}
                    options={seriesOptions}
                    selectedValues={filters.selectedSeries}
                    onChange={(series) => onFilterChange({ selectedSeries: series })}
                    showSearch={false}
                    fullWidth
                    activeSubject={currentSubject}
                  />
                </div>
              </div>

              {!isMath && (
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] block mb-1.5">
                    Question Format
                  </label>
                  <div className="grid grid-cols-3 gap-1 bg-[var(--bg-inset)] p-1 rounded-lg border border-[var(--border-hairline)] text-xs">
                    {(['all', 'mcq', 'theory'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => onFilterChange({ questionType: t })}
                        className={`py-2 rounded-md font-semibold transition-colors ${
                          filters.questionType === t
                            ? activeSegBtnClass
                            : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {t === 'all' ? 'All' : t.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Revision Mastery Status Segmented Control (Zero Native <select>, Zero Emojis) */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] block mb-1.5">
                  Revision Mastery Status
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {STATUS_OPTIONS.map((st) => {
                    const isSelected = filters.statusFilter === st.value;
                    return (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => onFilterChange({ statusFilter: st.value })}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border text-left transition-colors ${
                          isSelected
                            ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] border-transparent font-semibold'
                            : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full shrink-0 ${st.dotClass}`} />
                        <span className="truncate">{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-hairline)] flex items-center justify-between text-xs">
                <span className="text-[var(--ink-muted)]">Matching questions:</span>
                <span className="font-semibold text-[var(--ink-primary)] font-mono tabular-nums">
                  <span className={subjectTheme.textClass}>{totalFiltered}</span> questions ·{' '}
                  <span className="text-[#15803D] dark:text-[#4ADE80]">{totalMarks}</span> marks
                </span>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] shrink-0">
              <button
                type="button"
                onClick={() => setIsMobileDrawerOpen(false)}
                className="w-full py-2.5 rounded-lg bg-[var(--action-primary-bg)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-fg)] font-semibold text-xs transition-colors flex items-center justify-center gap-2"
              >
                <span>Show {totalFiltered} Questions</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

export default TopBar;
