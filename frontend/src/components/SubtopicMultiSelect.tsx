import React, { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, Search, Check, X, BookOpen } from 'lucide-react';
import { SubtopicGroup } from '../constants/taxonomy';
import { QuestionItem, Subject } from '../types';
import { getQuestionValidSubtopics } from '../utils/questionClassification';
import { getCanonicalSubjectTheme } from '../utils/subjectTheme';

interface SubtopicMultiSelectProps {
  hierarchy: SubtopicGroup[];
  selectedSubtopics: string[];
  onChange: (subtopics: string[]) => void;
  questions?: QuestionItem[];
  align?: 'left' | 'right';
  fullWidth?: boolean;
  primaryOnly?: boolean;
  onTogglePrimaryOnly?: (primaryOnly: boolean) => void;
  activeSubject?: Subject;
}

interface PopoverPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

export const SubtopicMultiSelect: React.FC<SubtopicMultiSelectProps> = ({
  hierarchy,
  selectedSubtopics,
  onChange,
  questions,
  align = 'left',
  fullWidth = false,
  primaryOnly = false,
  onTogglePrimaryOnly,
  activeSubject = 'chemistry',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const theme = getCanonicalSubjectTheme(activeSubject);
  const [collapsedTopics, setCollapsedTopics] = useState<Record<string, boolean>>({});
  const [popoverPos, setPopoverPos] = useState<PopoverPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listScrollRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const desiredWidth = Math.min(430, vw - 16);
    const width = Math.max(desiredWidth, Math.min(rect.width, vw - 16));

    let left = align === 'right' ? rect.right - width : rect.left;
    left = Math.max(8, Math.min(left, vw - width - 8));

    const gap = 6;
    const spaceBelow = vh - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const viewportCap = Math.min(480, Math.max(200, vh - 120));

    let top = rect.bottom + gap;
    let maxHeight = Math.min(viewportCap, Math.max(180, spaceBelow));

    if (spaceBelow < 220 && spaceAbove > spaceBelow + 40) {
      maxHeight = Math.min(viewportCap, Math.max(180, spaceAbove));
      top = Math.max(8, rect.top - gap - maxHeight);
    }

    setPopoverPos({ top, left, width, maxHeight });
  }, [align]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleScrollOrResize = () => {
      updatePosition();
    };

    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;
    const raf = requestAnimationFrame(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleMouseDownOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDownOutside);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleMouseDownOutside);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen]);

  const subtopicCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!questions) return counts;
    questions.forEach((q) => {
      const subs = getQuestionValidSubtopics(q, !primaryOnly);
      const seen = new Set<string>();
      subs.forEach((s) => {
        if (s && !seen.has(s)) {
          seen.add(s);
          counts[s] = (counts[s] || 0) + 1;
        }
      });
    });
    return counts;
  }, [questions, primaryOnly]);

  const selectedSet = useMemo(() => new Set(selectedSubtopics), [selectedSubtopics]);

  const filteredHierarchy = useMemo(() => {
    if (!searchTerm.trim()) return hierarchy;
    const q = searchTerm.toLowerCase();
    return hierarchy
      .map((group) => {
        const topicMatch = group.topicName.toLowerCase().includes(q);
        const matchingSubtopics = group.subtopics.filter((s) =>
          s.name.toLowerCase().includes(q)
        );
        if (topicMatch) return group;
        if (matchingSubtopics.length > 0) {
          return { ...group, subtopics: matchingSubtopics };
        }
        return null;
      })
      .filter((g): g is SubtopicGroup => g !== null);
  }, [hierarchy, searchTerm]);

  const allAvailableSubtopics = useMemo(() => {
    const list: string[] = [];
    hierarchy.forEach((g) =>
      g.subtopics.forEach((s) => {
        if (!list.includes(s.name)) list.push(s.name);
      })
    );
    return list;
  }, [hierarchy]);

  const handleToggleSubtopic = (name: string) => {
    if (selectedSet.has(name)) {
      onChange(selectedSubtopics.filter((s) => s !== name));
    } else {
      onChange([...selectedSubtopics, name]);
    }
  };

  const handleToggleTopicGroup = (group: SubtopicGroup) => {
    const groupNames = group.subtopics.map((s) => s.name);
    const allSelected = groupNames.every((n) => selectedSet.has(n));
    if (allSelected) {
      const removeSet = new Set(groupNames);
      onChange(selectedSubtopics.filter((s) => !removeSet.has(s)));
    } else {
      const merged = Array.from(new Set([...selectedSubtopics, ...groupNames]));
      onChange(merged);
    }
  };

  const handleSelectAll = () => {
    onChange(allAvailableSubtopics);
  };

  const handleClearAll = () => {
    onChange([]);
  };

  const toggleCollapse = (key: string) => {
    setCollapsedTopics((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const selectedCount = selectedSubtopics.length;

  const buttonLabel = useMemo(() => {
    if (selectedCount === 0) return 'All Subtopics';
    if (selectedCount === 1) {
      const single = selectedSubtopics[0];
      const parts = single.split(':');
      return parts.length > 1 ? parts[1].trim() : single;
    }
    return `${selectedCount} Subtopics`;
  }, [selectedCount, selectedSubtopics]);

  const dropdownPortal =
    isOpen &&
    popoverPos &&
    typeof document !== 'undefined' &&
    createPortal(
      <div
        ref={menuRef}
        role="listbox"
        aria-multiselectable="true"
        onClick={(e) => e.stopPropagation()}
        style={{
          top: popoverPos.top,
          left: popoverPos.left,
          width: popoverPos.width,
          maxHeight: popoverPos.maxHeight,
          boxShadow: 'var(--shadow-popover)',
        }}
        className="fixed z-[9999] flex flex-col overflow-hidden max-h-[min(480px,calc(100vh-120px))] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg text-[var(--ink-primary)] select-none"
      >
        {/* Top Header */}
        <div className="flex-shrink-0 p-2.5 bg-[var(--bg-inset)] border-b border-[var(--border-hairline)] space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-caption)] pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search official subtopics..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-md pl-8 pr-7 py-1.5 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-caption)] focus:outline-none focus:border-[var(--border-strong)] transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-caption)] hover:text-[var(--ink-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between flex-wrap gap-y-1.5 text-[11px] px-0.5">
            <span className="text-[var(--ink-muted)] font-medium tabular-nums">
              {selectedCount} of {allAvailableSubtopics.length} selected
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {onTogglePrimaryOnly && (
                <>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onTogglePrimaryOnly(!primaryOnly)}
                    title={
                      primaryOnly
                        ? 'Showing only questions where selected subtopic is the Primary topic. Click to include Secondary matches.'
                        : 'Primary matches appear first, followed by Secondary matches. Click to match Primary topic only.'
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                      primaryOnly
                        ? theme.badgeClass
                        : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--border-hairline)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {primaryOnly ? 'Primary Only' : 'Primary + Related'}
                  </button>
                  <span className="text-[var(--border-strong)]">·</span>
                </>
              )}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleSelectAll}
                className={`${theme.textClass} hover:underline font-semibold`}
              >
                Select All
              </button>
              <span className="text-[var(--border-strong)]">·</span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleClearAll}
                disabled={selectedCount === 0}
                className="text-rose-600 dark:text-rose-400 hover:underline font-semibold disabled:opacity-40 disabled:no-underline"
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        {/* Isolated Inner Scroll Container */}
        <div
          ref={listScrollRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1.5 bg-[var(--bg-surface)]"
        >
          {filteredHierarchy.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--ink-muted)]">
              No matching subtopics found.
            </div>
          ) : (
            filteredHierarchy.map((group) => {
              const groupKey = group.topicName;
              const isCollapsed = collapsedTopics[groupKey] && !searchTerm.trim();
              const groupNames = group.subtopics.map((s) => s.name);
              const selectedInGroup = groupNames.filter((n) => selectedSet.has(n)).length;
              const allGroupSelected =
                groupNames.length > 0 && selectedInGroup === groupNames.length;
              const partialGroupSelected = selectedInGroup > 0 && !allGroupSelected;

              return (
                <div
                  key={groupKey}
                  className="rounded-lg border border-[var(--border-hairline)] overflow-hidden bg-[var(--bg-inset)]"
                >
                  {/* Topic Group Header */}
                  <div className="flex items-center justify-between px-2.5 py-2 bg-[var(--bg-subtle)] gap-2">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => toggleCollapse(groupKey)}
                      className="flex items-center gap-1.5 min-w-0 flex-1 text-left group"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-caption)] shrink-0" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--ink-caption)] shrink-0" />
                      )}
                      <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                        {group.topicName}
                      </span>
                    </button>

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleToggleTopicGroup(group)}
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border transition-colors shrink-0 ${
                        allGroupSelected
                          ? `${theme.bgSolidClass} border-transparent text-white`
                          : partialGroupSelected
                          ? theme.badgeClass
                          : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {allGroupSelected ? 'Deselect' : 'All'}
                    </button>
                  </div>

                  {/* Subtopic Option Rows */}
                  {!isCollapsed && (
                    <div className="divide-y divide-[var(--border-hairline)] bg-[var(--bg-surface)]">
                      {group.subtopics.map((sub) => {
                        const isChecked = selectedSet.has(sub.name);
                        const count = questions ? (subtopicCounts[sub.name] || 0) : sub.count;
                        return (
                          <div
                            key={sub.name}
                            role="option"
                            aria-selected={isChecked}
                            tabIndex={-1}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleToggleSubtopic(sub.name)}
                            className={`flex items-center justify-between gap-2.5 px-3 py-2 cursor-pointer transition-colors text-xs ${
                              isChecked
                                ? theme.badgeClass
                                : 'hover:bg-[var(--bg-inset)] text-[var(--ink-secondary)]'
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <div
                                className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                                  isChecked
                                    ? `${theme.bgSolidClass} border-transparent text-white`
                                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                                }`}
                              >
                                {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                              <span className="leading-snug break-words font-medium">
                                {sub.name}
                              </span>
                            </div>

                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 tabular-nums bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--ink-muted)]">
                              {count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>,
      document.body
    );

  return (
    <div className={`relative ${fullWidth ? 'w-full' : ''}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center justify-between gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors select-none ${
          fullWidth ? 'w-full' : 'min-w-[140px] max-w-[220px]'
        } ${
          selectedCount > 0
            ? theme.badgeClass
            : 'bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <BookOpen className={`w-3.5 h-3.5 shrink-0 ${theme.textClass}`} />
          <span className="truncate">{buttonLabel}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {selectedCount > 0 && (
            <span
              role="button"
              tabIndex={0}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                handleClearAll();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  handleClearAll();
                }
              }}
              title="Clear subtopic filter"
              className={`p-0.5 rounded hover:bg-[var(--bg-subtle)] ${theme.textClass} transition-colors`}
            >
              <X className="w-3 h-3" />
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-[var(--ink-caption)] transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {dropdownPortal}
    </div>
  );
};
