import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  FileText,
  Trash2,
  ArrowUp,
  ArrowDown,
  Download,
  Plus,
  Check,
  Layers,
  Search,
  Calendar,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Printer,
  AlertCircle,
  X,
  Eye,
  Sparkles,
  Zap,
  ChevronDown,
  Shuffle,
  PlayCircle,
  Award,
  GripVertical,
  AlertTriangle,
} from 'lucide-react';
import {
  QuestionItem,
  FilterState,
  Subject,
  MockExamPreset,
  getPresetsForSubject,
} from '../types';
import { FilterMultiSelect, FilterOption } from './FilterMultiSelect';
import { SubtopicMultiSelect } from './SubtopicMultiSelect';
import { SubtopicGroup, buildStaticSubtopicHierarchy } from '../constants/taxonomy';
import {
  getQuestionType,
  getQuestionSubject,
  doesQuestionMatchUnit,
  getQuestionValidSubtopics,
  isPrimarySubtopicMatch,
} from '../utils/questionClassification';
import { sortQuestionsLatestFirst, formatPaperSeriesYear } from './QuestionList';
import { ImageCanvas } from './ImageCanvas';
import { resolveQuestionImageUrl, resolveMarkSchemeImageUrl } from '../utils/imageUrl';
import { useProgress } from '../context/ProgressContext';
import { getCanonicalSubjectTheme } from '../utils/subjectTheme';
import {
  autoGenerateExam,
  detectUnitCategory,
  fisherYatesShuffle,
  ExamStructure,
  SmartGenerateMode,
} from '../utils/examGenerator';
import { calculateExamDurationMinutes, formatDuration } from '../utils/examDuration';
import { MockSittingModal } from './MockSittingModal';
import { FullPaperPresetsModal } from './FullPaperPresetsModal';

export { autoGenerateExam };
export type { SmartGenerateMode, ExamStructure };

interface TestMakerPageProps {
  subject?: Subject;
  questions: QuestionItem[];
  cartQuestionIds: string[];
  onAddToCart: (id: string) => void;
  onRemoveFromCart: (id: string) => void;
  onClearCart: () => void;
  onReorderCart: (newIds: string[]) => void;
  testTitle: string;
  onSetTestTitle: (title: string) => void;
}

const PAGE_SIZE = 15;

const DEFAULT_EXAM_TITLES: Record<Subject, string> = {
  chemistry: 'Custom Chemistry Mock Exam',
  physics: 'Custom Physics Mock Exam',
  mathematics: 'Custom Mathematics Mock Exam',
};

const QUICK_TARGET_PRESETS = [
  { marks: 20, label: '20m', desc: 'Quiz' },
  { marks: 40, label: '40m', desc: 'Homework' },
  { marks: 50, label: '50m', desc: 'Test' },
] as const;

export const TestMakerPage: React.FC<TestMakerPageProps> = ({
  subject,
  questions,
  cartQuestionIds,
  onAddToCart,
  onRemoveFromCart,
  onClearCart,
  onReorderCart,
  testTitle,
  onSetTestTitle,
}) => {
  // Detect active subject using single source of truth
  const activeSubject: Subject = useMemo(() => {
    return subject || getQuestionSubject(questions[0]);
  }, [subject, questions]);

  const isMath = activeSubject === 'mathematics';
  const subjectTheme = getCanonicalSubjectTheme(activeSubject);

  // Subject reactive color classes for modals & pills
  const accentClasses = useMemo(() => {
    switch (activeSubject) {
      case 'mathematics':
        return {
          primary: 'purple',
          text: 'text-[#7E22CE] dark:text-[#C084FC]',
          bg: 'bg-[#7E22CE] dark:bg-[#9333EA]',
          bgLight: 'bg-[#FAF5FF] dark:bg-[rgba(168,85,247,0.16)]',
          border: 'border-[#E9D5FF] dark:border-[rgba(192,132,252,0.35)]',
          gradient: '',
        };
      case 'physics':
        return {
          primary: 'blue',
          text: 'text-[#1D4ED8] dark:text-[#60A5FA]',
          bg: 'bg-[#1D4ED8] dark:bg-[#2563EB]',
          bgLight: 'bg-[#EFF6FF] dark:bg-[rgba(59,130,246,0.16)]',
          border: 'border-[#BFDBFE] dark:border-[rgba(96,165,250,0.35)]',
          gradient: '',
        };
      case 'chemistry':
      default:
        return {
          primary: 'orange',
          text: 'text-[#C2410C] dark:text-[#FB923C]',
          bg: 'bg-[#C2410C] dark:bg-[#EA580C]',
          bgLight: 'bg-[#FFF7ED] dark:bg-[rgba(249,115,22,0.16)]',
          border: 'border-[#FED7AA] dark:border-[rgba(251,146,60,0.35)]',
          gradient: '',
        };
    }
  }, [activeSubject]);

  // Center preview state: question currently being inspected
  const [previewQuestionId, setPreviewQuestionId] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<'question' | 'ms' | 'split'>('split');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isExportingQP, setIsExportingQP] = useState<boolean>(false);
  const [isExportingMS, setIsExportingMS] = useState<boolean>(false);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [includeFormalHeader, setIncludeFormalHeader] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('edexcel_export_formal_header');
      return saved !== null ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });
  const [includeSourceTags, setIncludeSourceTags] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('edexcel_export_source_tags');
      return saved !== null ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });
  const [includeHeaderFooter, setIncludeHeaderFooter] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('edexcel_export_header_footer');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('edexcel_export_formal_header', JSON.stringify(includeFormalHeader));
    } catch {
      // ignore storage errors
    }
  }, [includeFormalHeader]);

  useEffect(() => {
    try {
      localStorage.setItem('edexcel_export_source_tags', JSON.stringify(includeSourceTags));
    } catch {
      // ignore storage errors
    }
  }, [includeSourceTags]);

  useEffect(() => {
    try {
      localStorage.setItem('edexcel_export_header_footer', JSON.stringify(includeHeaderFooter));
    } catch {
      // ignore storage errors
    }
  }, [includeHeaderFooter]);

  // In-Browser Sitting Mode & Full Paper Presets Modals
  const [isSittingModalOpen, setIsSittingModalOpen] = useState<boolean>(false);
  const [isPresetsModalOpen, setIsPresetsModalOpen] = useState<boolean>(false);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);

  // Native HTML5 Drag-and-Drop Reordering State & Refs
  const draggedIndexRef = useRef<number | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Generator Constraint Relaxation / Target Warning Toast
  const [generatorWarning, setGeneratorWarning] = useState<string | null>(null);
  const generatorWarningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showGeneratorWarning = (message: string) => {
    setGeneratorWarning(message);
    if (generatorWarningTimerRef.current) {
      clearTimeout(generatorWarningTimerRef.current);
    }
    generatorWarningTimerRef.current = setTimeout(() => {
      setGeneratorWarning(null);
    }, 6000);
  };

  // Lightweight Undo Stack for Cart Destruction Protection
  const [cartUndoStack, setCartUndoStack] = useState<string[][]>([]);
  const [showUndoToast, setShowUndoToast] = useState<boolean>(false);
  const undoToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pushCartUndoState = (prevIds: string[]) => {
    if (prevIds.length === 0) return;
    setCartUndoStack((stack) => [...stack.slice(-9), [...prevIds]]);
    setShowUndoToast(true);
    if (undoToastTimerRef.current) {
      clearTimeout(undoToastTimerRef.current);
    }
    undoToastTimerRef.current = setTimeout(() => {
      setShowUndoToast(false);
    }, 5000);
  };

  const handleUndoCartReplace = () => {
    if (cartUndoStack.length === 0) return;
    const previousCart = cartUndoStack[cartUndoStack.length - 1];
    setCartUndoStack((stack) => stack.slice(0, -1));
    onReorderCart(previousCart);
    if (previousCart.length > 0) {
      setPreviewQuestionId(previousCart[0]);
    }
    setShowUndoToast(false);
    if (undoToastTimerRef.current) {
      clearTimeout(undoToastTimerRef.current);
      undoToastTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (undoToastTimerRef.current) clearTimeout(undoToastTimerRef.current);
      if (generatorWarningTimerRef.current) clearTimeout(generatorWarningTimerRef.current);
    };
  }, []);

  // Responsive state
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState<boolean>(false);
  const [mobileTab, setMobileTab] = useState<'pool' | 'preview' | 'cart'>('pool');

  // Local filter state for searching available questions
  const [filters, setFilters] = useState<FilterState>({
    selectedUnits: [],
    selectedSubtopics: [],
    selectedYears: [],
    selectedSeries: [],
    searchQuery: '',
    statusFilter: 'all',
    questionType: 'all',
    bookmarkedOnly: false,
  });

  // Marks filter: 'all' | '1m' | '2-3m' | '4-5m' | '6m+' (Science) or 'all' | '1-4m' | '5-7m' | '8-10m' | '11m+' (Math)
  const [marksFilter, setMarksFilter] = useState<string>('all');

  // Smart Auto-Generate Mock Exam State (persisted per subject in localStorage)
  const targetMarksStorageKey = `${activeSubject}_test_target_marks`;
  const [targetMarks, setTargetMarks] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(targetMarksStorageKey);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= 5 && parsed <= 200) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return isMath ? 75 : 80;
  });
  const [isCustomTargetOpen, setIsCustomTargetOpen] = useState<boolean>(false);
  const [customTargetInput, setCustomTargetInput] = useState<string>(() => String(targetMarks));
  const [generateMode, setGenerateMode] = useState<SmartGenerateMode>('balanced');
  const [examStructure, setExamStructure] = useState<ExamStructure>(isMath ? 'theory_only' : 'authentic');
  const [isSmartGenerateOpen, setIsSmartGenerateOpen] = useState<boolean>(false);
  const [lastGeneratedInfo, setLastGeneratedInfo] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState(filters.searchQuery);
  const prevSubjectRef = useRef<Subject>(activeSubject);
  const prevSelectedUnitsRef = useRef<string[]>(filters.selectedUnits);

  // Persist targetMarks per subject
  useEffect(() => {
    try {
      localStorage.setItem(targetMarksStorageKey, String(targetMarks));
    } catch {
      // ignore storage errors
    }
  }, [targetMarks, targetMarksStorageKey]);

  // Keep custom target input synchronized whenever targetMarks changes programmatically
  useEffect(() => {
    if (!isCustomTargetOpen) {
      setCustomTargetInput(String(targetMarks));
    }
  }, [targetMarks, isCustomTargetOpen]);

  // Official Edexcel IAL Mock Presets for this subject
  const officialPresets: MockExamPreset[] = useMemo(() => {
    return getPresetsForSubject(activeSubject);
  }, [activeSubject]);

  // Clean cross-subject state reset ONLY when switching subjects inside Test Maker
  useEffect(() => {
    if (prevSubjectRef.current === activeSubject) return;
    prevSubjectRef.current = activeSubject;

    setFilters({
      selectedUnits: [],
      selectedSubtopics: [],
      selectedYears: [],
      selectedSeries: [],
      searchQuery: '',
      statusFilter: 'all',
      questionType: 'all',
      bookmarkedOnly: false,
    });
    setSearchInput('');
    setMarksFilter('all');
    setCurrentPage(1);
    setLastGeneratedInfo(null);
    setSelectedPresetId(null);

    let restoredTarget = activeSubject === 'mathematics' ? 75 : 80;
    try {
      const saved = localStorage.getItem(`${activeSubject}_test_target_marks`);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= 5 && parsed <= 200) restoredTarget = parsed;
      }
    } catch {
      // ignore storage errors
    }
    setTargetMarks(restoredTarget);
    setIsCustomTargetOpen(false);
    setExamStructure(activeSubject === 'mathematics' ? 'theory_only' : 'authentic');
    setPreviewQuestionId(questions[0]?.id || null);
    setCartUndoStack([]);
    setShowUndoToast(false);
    setGeneratorWarning(null);
    draggedIndexRef.current = null;
    setDraggedIndex(null);
    setDragOverIndex(null);

    const isDefaultTitle = Object.values(DEFAULT_EXAM_TITLES).includes(testTitle);
    if (isDefaultTitle && testTitle !== DEFAULT_EXAM_TITLES[activeSubject]) {
      onSetTestTitle(DEFAULT_EXAM_TITLES[activeSubject]);
    }
  }, [activeSubject]);

  // Dynamic unit-aware preset and exam structure switching (only when user changes selectedUnits)
  useEffect(() => {
    const prevUnits = prevSelectedUnitsRef.current;
    const unitsChanged =
      prevUnits.length !== filters.selectedUnits.length ||
      prevUnits.some((u, i) => u !== filters.selectedUnits[i]);
    prevSelectedUnitsRef.current = filters.selectedUnits;
    if (!unitsChanged) return;

    if (isMath) {
      setTargetMarks(75);
      setExamStructure('theory_only');
      setMarksFilter('all');
      return;
    }

    const category = detectUnitCategory(filters.selectedUnits);
    if (category === 'unit3_6') {
      setTargetMarks(50);
      setExamStructure('theory_only');
    } else if (category === 'ia2') {
      setTargetMarks(90);
      setExamStructure((prev) => (prev === 'theory_only' ? 'authentic' : prev));
    } else if (category === 'as') {
      setTargetMarks(80);
      setExamStructure((prev) => (prev === 'theory_only' ? 'authentic' : prev));
    }
  }, [filters.selectedUnits, isMath]);

  const { questionStatuses, bookmarks } = useProgress();

  // Debounced search input
  useEffect(() => {
    const timer = setTimeout(() => {
      if (filters.searchQuery !== searchInput) {
        setFilters((prev) => ({ ...prev, searchQuery: searchInput }));
        setCurrentPage(1);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [searchInput, filters.searchQuery]);

  // Available filter options
  const availableUnits = useMemo(() => {
    const units = new Set<string>();
    questions.forEach((q) => {
      if (q.unit) units.add(q.unit);
    });
    return Array.from(units).sort();
  }, [questions]);

  const unitOptions: FilterOption[] = useMemo(() => {
    return availableUnits.map((u) => ({ value: u, label: u }));
  }, [availableUnits]);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    questions.forEach((q) => {
      if (q.year) years.add(q.year);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [questions]);

  const yearOptions: FilterOption[] = useMemo(() => {
    return availableYears.map((yr) => ({ value: String(yr), label: String(yr) }));
  }, [availableYears]);

  const seriesList = ['January', 'May/June', 'October'];
  const seriesOptions: FilterOption[] = useMemo(() => {
    return seriesList.map((s) => ({ value: s, label: s }));
  }, []);

  // Unit-filtered questions (excluding subtopic filter) for accurate subtopic counts
  const unitFilteredQuestions = useMemo(() => {
    if (filters.selectedUnits.length === 0) return questions;
    return questions.filter((q) =>
      filters.selectedUnits.some((fu) => {
        return doesQuestionMatchUnit(q, fu);



      })
    );
  }, [questions, filters.selectedUnits]);

  // Canonical Subtopic Hierarchy
  const subtopicHierarchy: SubtopicGroup[] = useMemo(() => {
    return buildStaticSubtopicHierarchy(filters.selectedUnits, unitFilteredQuestions, activeSubject, Boolean(filters.primarySubtopicsOnly));
  }, [unitFilteredQuestions, filters.selectedUnits, activeSubject, filters.primarySubtopicsOnly]);

  // Filter the question pool
  const filteredPool = useMemo(() => {
    return questions
      .filter((q) => {
        // Unit filter
        if (filters.selectedUnits.length > 0) {
          const matchesUnit = filters.selectedUnits.some((fu) => {
            return doesQuestionMatchUnit(q, fu);
    
    

          });
          if (!matchesUnit) return false;
        }

        // Subtopics filter
        if (filters.selectedSubtopics.length > 0) {
          const qSubs = getQuestionValidSubtopics(q, !filters.primarySubtopicsOnly);
          const hasMatch = qSubs.some((s) => s && filters.selectedSubtopics.includes(s));
          if (!hasMatch) return false;
        }

        // Year filter
        if (filters.selectedYears.length > 0 && !filters.selectedYears.includes(String(q.year))) {
          return false;
        }

        // Series filter
        if (filters.selectedSeries.length > 0) {
          const qSession = (q.session || '').toLowerCase();
          const qSeries = (q.series || '').toLowerCase();
          const matchesSeries = filters.selectedSeries.some((s) => {
            const target = s.toLowerCase();
            if (target === 'january') {
              return qSession.includes('jan') || qSeries.includes('jan');
            }
            if (target === 'may/june') {
              return (
                qSession.includes('june') ||
                qSession.includes('may') ||
                qSeries.includes('june') ||
                qSeries.includes('may')
              );
            }
            if (target === 'october') {
              return (
                qSession.includes('oct') ||
                qSession.includes('nov') ||
                qSeries.includes('oct') ||
                qSeries.includes('nov')
              );
            }
            return qSeries.includes(target) || qSession.includes(target);
          });
          if (!matchesSeries) return false;
        }

        // Question Type filter
        if (filters.questionType !== 'all') {
          const qType = getQuestionType(q);
          if (qType !== filters.questionType) return false;
        }

        // Marks filter
        if (marksFilter !== 'all') {
          const marks = q.marks || 0;
          if (isMath) {
            if (marksFilter === '1-4m' && (marks < 1 || marks > 4)) return false;
            if (marksFilter === '5-7m' && (marks < 5 || marks > 7)) return false;
            if (marksFilter === '8-10m' && (marks < 8 || marks > 10)) return false;
            if (marksFilter === '11m+' && marks < 11) return false;
          } else {
            if (marksFilter === '1m' && marks !== 1) return false;
            if (marksFilter === '2-3m' && (marks < 2 || marks > 3)) return false;
            if (marksFilter === '4-5m' && (marks < 4 || marks > 5)) return false;
            if ((marksFilter === '6m' || marksFilter === '6m+') && marks < 6) return false;
          }
        }

        // Search query
        if (filters.searchQuery.trim()) {
          const query = filters.searchQuery.toLowerCase();
          const matchQNum = q.questionNumber.toLowerCase().includes(query);
          const matchTopic = (q.topic || '').toLowerCase().includes(query);
          const matchSubtopic = (q.subtopic || '').toLowerCase().includes(query);
          const matchSubs = (q.subtopics || []).some((s) => s.toLowerCase().includes(query));
          const matchStem = (q.stemSummary || '').toLowerCase().includes(query);
          const matchSeries = (q.series || '').toLowerCase().includes(query);
          const matchSession = (q.session || '').toLowerCase().includes(query);
          const matchPaper = (q.paperCode || q.paper_code || q.unitCode || '')
            .toLowerCase()
            .includes(query);
          if (
            !matchQNum &&
            !matchTopic &&
            !matchSubtopic &&
            !matchSubs &&
            !matchStem &&
            !matchSeries &&
            !matchSession &&
            !matchPaper
          ) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (filters.selectedSubtopics && filters.selectedSubtopics.length > 0) {
          const aPrimary = isPrimarySubtopicMatch(a, filters.selectedSubtopics);
          const bPrimary = isPrimarySubtopicMatch(b, filters.selectedSubtopics);
          if (aPrimary && !bPrimary) return -1;
          if (!aPrimary && bPrimary) return 1;
        }
        return sortQuestionsLatestFirst(a, b);
      });
  }, [questions, filters, marksFilter, isMath]);

  const totalPages = Math.max(1, Math.ceil(filteredPool.length / PAGE_SIZE));
  const pagedQuestions = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredPool.slice(start, start + PAGE_SIZE);
  }, [filteredPool, currentPage]);

  // Set active preview question default to first filtered question if none selected
  useEffect(() => {
    if (!previewQuestionId && filteredPool.length > 0) {
      setPreviewQuestionId(filteredPool[0].id);
    }
  }, [filteredPool, previewQuestionId]);

  const activePreviewQuestion = useMemo(() => {
    if (!previewQuestionId) return null;
    return questions.find((q) => q.id === previewQuestionId) || null;
  }, [questions, previewQuestionId]);

  // Current question index in filteredPool for keyboard navigation
  const currentFilteredIndex = useMemo(() => {
    if (!previewQuestionId) return -1;
    return filteredPool.findIndex((q) => q.id === previewQuestionId);
  }, [filteredPool, previewQuestionId]);

  const goToNextQuestion = () => {
    if (filteredPool.length === 0) return;
    const nextIdx = currentFilteredIndex < filteredPool.length - 1 ? currentFilteredIndex + 1 : 0;
    const nextQ = filteredPool[nextIdx];
    if (nextQ) {
      setPreviewQuestionId(nextQ.id);
      const targetPage = Math.floor(nextIdx / PAGE_SIZE) + 1;
      if (targetPage !== currentPage) setCurrentPage(targetPage);
    }
  };

  const goToPrevQuestion = () => {
    if (filteredPool.length === 0) return;
    const prevIdx = currentFilteredIndex > 0 ? currentFilteredIndex - 1 : filteredPool.length - 1;
    const prevQ = filteredPool[prevIdx];
    if (prevQ) {
      setPreviewQuestionId(prevQ.id);
      const targetPage = Math.floor(prevIdx / PAGE_SIZE) + 1;
      if (targetPage !== currentPage) setCurrentPage(targetPage);
    }
  };

  const handleToggleCartActive = () => {
    if (!activePreviewQuestion) return;
    if (cartQuestionIds.includes(activePreviewQuestion.id)) {
      pushCartUndoState(cartQuestionIds);
      onRemoveFromCart(activePreviewQuestion.id);
    } else {
      onAddToCart(activePreviewQuestion.id);
    }
  };

  // Global Keyboard Navigation in Test Maker
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName?.toUpperCase();
      if (
        tagName === 'INPUT' ||
        tagName === 'TEXTAREA' ||
        tagName === 'SELECT' ||
        tagName === 'BUTTON' ||
        target?.getAttribute('role') === 'checkbox' ||
        target?.closest('button, select, input, textarea, [role="checkbox"]') ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.key === 'Escape') {
        setIsPresetsModalOpen(false);
        return;
      }

      if (isPresetsModalOpen || isSittingModalOpen || document.querySelector('[role="dialog"], [aria-modal="true"]')) return;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        goToNextQuestion();
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        goToPrevQuestion();
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        setPreviewTab((prev) => (prev === 'split' ? 'question' : 'split'));
        return;
      }

      if (e.key === 'Enter' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        handleToggleCartActive();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isPresetsModalOpen,
    isSittingModalOpen,
    filteredPool,
    currentFilteredIndex,
    currentPage,
    activePreviewQuestion,
    cartQuestionIds,
  ]);

  // Full Cart Question objects preserving cart question ID order
  const cartQuestions = useMemo(() => {
    const qMap = new Map<string, QuestionItem>();
    questions.forEach((q) => qMap.set(q.id, q));
    return cartQuestionIds
      .map((id) => qMap.get(id))
      .filter((q): q is QuestionItem => q !== undefined);
  }, [questions, cartQuestionIds]);

  const totalCartMarks = useMemo(() => {
    return cartQuestions.reduce((sum, q) => sum + (q.marks || 0), 0);
  }, [cartQuestions]);

  // Estimated standard duration
  const targetTimeMinutes = useMemo(() => {
    return calculateExamDurationMinutes(totalCartMarks, activeSubject === 'physics', filters.selectedUnits);
  }, [totalCartMarks, activeSubject, filters.selectedUnits]);

  // 1-Click Official Edexcel Preset Selection Handler
  const handleApplyPreset = (preset: MockExamPreset) => {
    setSelectedPresetId(preset.id);
    setTargetMarks(preset.targetMarks);
    setIsCustomTargetOpen(false);
    onSetTestTitle(`${preset.label} Mock`);

    const structure: ExamStructure = preset.isMcqOnly
      ? 'mcq_sprint'
      : isMath || preset.tier === 'Practical'
      ? 'theory_only'
      : 'authentic';
    setExamStructure(structure);

    // Filter pool to the preset's unit component if not a multi-unit MCQ sprint
    const isMultiUnitSprint = preset.isMcqOnly || preset.unit === 'all';
    const unitPool = isMultiUnitSprint
      ? questions
      : questions.filter(
          (q) =>
            q.unitCode?.toUpperCase() === preset.unitCode.toUpperCase() ||
            q.unit?.toUpperCase().includes(preset.unitCode.toUpperCase()) ||
            (preset.unitCode.startsWith('WCH1') &&
              q.unit?.startsWith(`Unit ${preset.unitCode.slice(-1)}`)) ||
            (preset.unitCode.startsWith('WPH1') &&
              q.unit?.startsWith(`Unit ${preset.unitCode.slice(-1)}`))
        );

    const poolToUse = unitPool.length > 0 ? unitPool : questions;

    const { selected, actualMarks, relaxedConstraints } = autoGenerateExam(poolToUse, {
      subject: activeSubject,
      targetMarks: preset.targetMarks,
      questionCount: preset.questionCount,
      mode: 'balanced',
      structure,
      isMcqOnly: preset.isMcqOnly,
      questionStatuses,
      bookmarks,
    });

    if (selected.length > 0) {
      if (cartQuestionIds.length > 0) {
        pushCartUndoState(cartQuestionIds);
      }
      const newIds = selected.map((q) => q.id);
      onReorderCart(newIds);
      setPreviewQuestionId(newIds[0]);
      setLastGeneratedInfo(`${selected.length} Qs • ${actualMarks}m`);
      if (relaxedConstraints.length > 0 || actualMarks !== preset.targetMarks) {
        const reasonText =
          relaxedConstraints.length > 0
            ? `Relaxed constraints: ${relaxedConstraints.join(', ')}`
            : `Closest valid total: ${actualMarks}m / ${preset.targetMarks}m`;
        showGeneratorWarning(reasonText);
      }
    } else {
      showGeneratorWarning('No questions matched constraints for this preset.');
    }
  };

  // Progressive Fill Remaining Handler: Appends questions to cart up to targetMarks
  const handleFillRemaining = () => {
    const neededMarks = targetMarks - totalCartMarks;
    if (neededMarks <= 0) return;

    const hasActiveFilters =
      filters.selectedUnits.length > 0 ||
      filters.selectedSubtopics.length > 0 ||
      filters.selectedYears.length > 0 ||
      filters.selectedSeries.length > 0 ||
      filters.questionType !== 'all' ||
      marksFilter !== 'all' ||
      Boolean(filters.searchQuery.trim());

    if (hasActiveFilters && filteredPool.length === 0) {
      showGeneratorWarning('No questions match your current filters. Please adjust your filters before generating.');
      return;
    }

    const basePool = (filteredPool.length > 0 ? filteredPool : questions).filter(
      (q) => !cartQuestionIds.includes(q.id)
    );

    if (basePool.length === 0) {
      showGeneratorWarning('No remaining questions match your active filters.');
      return;
    }

    const { selected, actualMarks, relaxedConstraints } = autoGenerateExam(basePool, {
      subject: activeSubject,
      targetMarks: neededMarks,
      mode: generateMode,
      structure: examStructure,
      selectedUnits: filters.selectedUnits,
      selectedSubtopics: filters.selectedSubtopics,
      primarySubtopicsOnly: Boolean(filters.primarySubtopicsOnly),
      questionStatuses,
      bookmarks,
    });

    if (selected.length === 0) {
      showGeneratorWarning('Could not match remaining questions.');
      return;
    }

    const newIds = [...cartQuestionIds, ...selected.map((q) => q.id)];
    onReorderCart(newIds);
    if (!previewQuestionId && selected.length > 0) {
      setPreviewQuestionId(selected[0].id);
    }
    setLastGeneratedInfo(`+${selected.length} Qs • +${actualMarks}m added`);
    if (relaxedConstraints.length > 0 || actualMarks !== neededMarks) {
      const reasonText =
        relaxedConstraints.length > 0
          ? `Relaxed constraints: ${relaxedConstraints.join(', ')}`
          : `Added closest valid total (+${actualMarks}m / +${neededMarks}m).`;
      showGeneratorWarning(reasonText);
    }
  };

  const handleSmartGenerate = () => {
    const hasActiveFilters =
      filters.selectedUnits.length > 0 ||
      filters.selectedSubtopics.length > 0 ||
      filters.selectedYears.length > 0 ||
      filters.selectedSeries.length > 0 ||
      filters.questionType !== 'all' ||
      marksFilter !== 'all' ||
      Boolean(filters.searchQuery.trim());

    if (hasActiveFilters && filteredPool.length === 0) {
      showGeneratorWarning('No questions match your current filters. Please adjust your filters before generating.');
      return;
    }
    const pool = filteredPool.length > 0 ? filteredPool : questions;
    if (pool.length === 0) {
      showGeneratorWarning('No questions available in the current filter pool.');
      return;
    }
    const { selected, actualMarks, relaxedConstraints } = autoGenerateExam(pool, {
      subject: activeSubject,
      targetMarks,
      mode: generateMode,
      structure: examStructure,
      selectedUnits: filters.selectedUnits,
      selectedSubtopics: filters.selectedSubtopics,
      primarySubtopicsOnly: Boolean(filters.primarySubtopicsOnly),
      questionStatuses,
      bookmarks,
    });
    if (selected.length === 0) {
      showGeneratorWarning('Could not match questions to target marks.');
      return;
    }
    if (cartQuestionIds.length > 0) {
      pushCartUndoState(cartQuestionIds);
    }
    const newIds = selected.map((q) => q.id);
    onReorderCart(newIds);
    setPreviewQuestionId(newIds[0]);
    const unitDescriptor =
      filters.selectedUnits.length > 0 ? filters.selectedUnits.join(' & ') : 'Complete Specification';
    onSetTestTitle(`${unitDescriptor} Mock Exam (${actualMarks}m)`);
    setLastGeneratedInfo(`${selected.length} Qs • ${actualMarks}m`);
    if (relaxedConstraints.length > 0 || actualMarks !== targetMarks) {
      const reasonText =
        relaxedConstraints.length > 0
          ? `Relaxed constraints: ${relaxedConstraints.join(', ')}`
          : `Closest valid total (${actualMarks}m / ${targetMarks}m).`;
      showGeneratorWarning(reasonText);
    }
  };

  const handleClearCartWithUndo = () => {
    if (cartQuestionIds.length === 0) return;
    pushCartUndoState(cartQuestionIds);
    onClearCart();
  };

  const handleRemoveFromCartWithUndo = (id: string) => {
    pushCartUndoState(cartQuestionIds);
    onRemoveFromCart(id);
  };

  const handleShuffleCart = () => {
    if (cartQuestionIds.length <= 1) return;
    onReorderCart(fisherYatesShuffle(cartQuestionIds));
  };

  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    const newIds = [...cartQuestionIds];
    const temp = newIds[index - 1];
    newIds[index - 1] = newIds[index];
    newIds[index] = temp;
    onReorderCart(newIds);
  };

  const handleMoveDown = (index: number) => {
    if (index >= cartQuestionIds.length - 1) return;
    const newIds = [...cartQuestionIds];
    const temp = newIds[index + 1];
    newIds[index + 1] = newIds[index];
    newIds[index] = temp;
    onReorderCart(newIds);
  };

  // Native HTML5 Drag-and-Drop Reordering Handlers
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    draggedIndexRef.current = index;
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(index));
    } catch {
      // Ignore browser-specific setData restrictions
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault();
    if (draggedIndexRef.current !== null && draggedIndexRef.current !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, dropIndex: number) => {
    e.preventDefault();
    const fromIndex = draggedIndexRef.current;
    draggedIndexRef.current = null;
    setDraggedIndex(null);
    setDragOverIndex(null);
    if (fromIndex === null || fromIndex === dropIndex) return;

    const newIds = [...cartQuestionIds];
    const [movedId] = newIds.splice(fromIndex, 1);
    newIds.splice(dropIndex, 0, movedId);
    onReorderCart(newIds);
  };

  const handleDragEnd = () => {
    draggedIndexRef.current = null;
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  // PDF Export Handlers
  const handleExportQP = async () => {
    if (cartQuestions.length === 0) return;
    setIsExportingQP(true);
    setExportStatus('Generating Question Paper PDF...');
    try {
      const defaultTitle = isMath
        ? 'Custom Mathematics Mock Exam'
        : questions.some((q) => q.unitCode?.startsWith('WPH'))
        ? 'Custom Physics Mock Exam'
        : 'Custom Chemistry Mock Exam';

      const { generateQuestionPaperPDF } = await import('../utils/pdfGenerator');
      await generateQuestionPaperPDF({
        title: testTitle || defaultTitle,
        questions: cartQuestions,
        includeFormalHeader,
        includeSourceTags,
        includeHeaderFooter,
        onProgress: (_cur, _tot, text) => setExportStatus(text),
      });
    } catch (err) {
      console.error(err);
      showGeneratorWarning('Failed to generate Question Paper PDF. Please try again.');
    } finally {
      setIsExportingQP(false);
      setExportStatus('');
    }
  };

  const handleExportMS = async () => {
    if (cartQuestions.length === 0) return;
    setIsExportingMS(true);
    setExportStatus('Generating Mark Scheme PDF...');
    try {
      const defaultTitle = isMath
        ? 'Custom Mathematics Mock Exam'
        : questions.some((q) => q.unitCode?.startsWith('WPH'))
        ? 'Custom Physics Mock Exam'
        : 'Custom Chemistry Mock Exam';

      const { generateMarkSchemePDF } = await import('../utils/pdfGenerator');
      await generateMarkSchemePDF({
        title: testTitle || defaultTitle,
        questions: cartQuestions,
        includeFormalHeader,
        includeSourceTags,
        includeHeaderFooter,
        onProgress: (_cur, _tot, text) => setExportStatus(text),
      });
    } catch (err) {
      console.error(err);
      showGeneratorWarning('Failed to generate Mark Scheme PDF. Please try again.');
    } finally {
      setIsExportingMS(false);
      setExportStatus('');
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-[var(--bg-paper)] text-[var(--ink-primary)] select-none relative transition-colors">
      {/* ===================================================================== */}
      {/* MOBILE/TABLET TOP TAB BAR: [ Pool ] | [ Preview ] | [ Cart ] (< 1024px) */}
      {/* ===================================================================== */}
      <div className="flex lg:hidden items-center justify-center p-2 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] shrink-0">
        <div className="grid grid-cols-3 w-full max-w-lg bg-[var(--bg-inset)] p-1 rounded-lg border border-[var(--border-hairline)] gap-1">
          <button
            type="button"
            onClick={() => setMobileTab('pool')}
            className={`min-h-[38px] flex items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors px-2 ${
              mobileTab === 'pool'
                ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Pool ({filteredPool.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`min-h-[38px] flex items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors px-2 ${
              mobileTab === 'preview'
                ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              Preview {activePreviewQuestion ? `(Q${activePreviewQuestion.questionNumber})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('cart')}
            className={`min-h-[38px] flex items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors px-2 ${
              mobileTab === 'cart'
                ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              Cart ({cartQuestionIds.length} &middot; {totalCartMarks}m)
            </span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* LEFT COLUMN: Search & Filter Drawer + Question Pool                      */}
      {/* ========================================================================= */}
      <aside
        className={`
          border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col shrink-0 overflow-hidden
          w-full lg:w-[340px] lg:min-w-[320px] xl:w-[360px]
          ${mobileTab === 'pool' ? 'flex flex-1 lg:flex-none' : 'hidden lg:flex'}
        `}
      >
        {/* Filter Controls Header */}
        <div className="p-3 sm:p-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2.5 relative z-30">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-secondary)] flex items-center gap-1.5">
              <Search className={`w-3.5 h-3.5 ${subjectTheme.textClass}`} />
              Question Search
            </span>
            <span className={`text-[11px] ${subjectTheme.textClass} font-mono font-semibold tabular-nums`}>
              {filteredPool.length} found
            </span>
          </div>

          {/* Row 1: Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none" />
            <input
              type="text"
              placeholder="Search topic, question, or year..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-md pl-8 pr-3 py-1.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--subject-accent)] transition-colors"
            />
          </div>

          {/* Row 2: Unit (40%) & Subtopics (60%) Selectors */}
          <div className="grid grid-cols-5 gap-2">
            <div className="col-span-2 min-w-0">
              <FilterMultiSelect
                labelSingular="Unit"
                labelPlural="Units"
                icon={<Layers className={`w-3 h-3 ${subjectTheme.textClass} shrink-0`} />}
                options={unitOptions}
                selectedValues={filters.selectedUnits}
                onChange={(units) => {
                  setFilters((prev) => ({ ...prev, selectedUnits: units }));
                  setCurrentPage(1);
                }}
                activeSubject={activeSubject}
                fullWidth
              />
            </div>

            <div className="col-span-3 min-w-0">
              <SubtopicMultiSelect
                hierarchy={subtopicHierarchy}
                selectedSubtopics={filters.selectedSubtopics}
                onChange={(subs) => {
                  setFilters((prev) => ({ ...prev, selectedSubtopics: subs }));
                  setCurrentPage(1);
                }}
                primaryOnly={Boolean(filters.primarySubtopicsOnly)}
                onTogglePrimaryOnly={() => {
                  setFilters((prev) => ({
                    ...prev,
                    primarySubtopicsOnly: !prev.primarySubtopicsOnly,
                  }));
                  setCurrentPage(1);
                }}
                activeSubject={activeSubject}
                questions={unitFilteredQuestions}
                fullWidth
                align="right"
              />
            </div>
          </div>

          {/* Row 3: Year (50%) & Series (50%) Selectors */}
          <div className="grid grid-cols-2 gap-2">
            <FilterMultiSelect
              labelSingular="Year"
              labelPlural="Years"
              icon={<Calendar className={`w-3 h-3 ${subjectTheme.textClass} shrink-0`} />}
              options={yearOptions}
              selectedValues={filters.selectedYears}
              onChange={(years) => {
                setFilters((prev) => ({ ...prev, selectedYears: years }));
                setCurrentPage(1);
              }}
              activeSubject={activeSubject}
              badgeFontMono
              fullWidth
            />

            <FilterMultiSelect
              labelSingular="Series"
              labelPlural="Series"
              icon={<Calendar className={`w-3 h-3 ${subjectTheme.textClass} shrink-0`} />}
              options={seriesOptions}
              selectedValues={filters.selectedSeries}
              onChange={(series) => {
                setFilters((prev) => ({ ...prev, selectedSeries: series }));
                setCurrentPage(1);
              }}
              activeSubject={activeSubject}
              showSearch={false}
              fullWidth
              align="right"
            />
          </div>

          {/* Row 4: Dedicated Question Type & Marks Filter Rows */}
          <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
            {/* Line A: Question Type Segmented Switch & Reset (Non-Math) */}
            {!isMath && (
              <div className="flex items-center justify-between gap-2">
                <div className="grid grid-cols-3 bg-[var(--bg-inset)] border border-[var(--border-hairline)] p-0.5 rounded-md text-xs font-medium flex-1">
                  {(
                    [
                      { value: 'all', label: 'All' },
                      { value: 'mcq', label: 'MCQ' },
                      { value: 'theory', label: 'Theory' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => {
                        setFilters((prev) => ({ ...prev, questionType: t.value }));
                        setCurrentPage(1);
                      }}
                      className={`py-1 rounded text-center text-xs transition-colors ${
                        filters.questionType === t.value
                          ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] font-semibold'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Reset Filters */}
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setFilters({
                      selectedUnits: [],
                      selectedSubtopics: [],
                      selectedYears: [],
                      selectedSeries: [],
                      searchQuery: '',
                      statusFilter: 'all',
                      questionType: 'all',
                      bookmarkedOnly: false,
                    });
                    setMarksFilter('all');
                    setCurrentPage(1);
                  }}
                  aria-label="Reset search filters"
                  title="Reset Search Filters"
                  className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Line B: Marks Filter Pills Evenly Spaced (with inline Reset for Mathematics) */}
            <div className="flex items-center gap-1.5">
              <div className="flex-1 grid grid-cols-5 gap-1 bg-[var(--bg-inset)] border border-[var(--border-hairline)] p-0.5 rounded-md text-xs">
                {(isMath
                  ? (['all', '1-4m', '5-7m', '8-10m', '11m+'] as const)
                  : (['all', '1m', '2-3m', '4-5m', '6m+'] as const)
                ).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMarksFilter(m);
                      setCurrentPage(1);
                    }}
                    className={`py-1 rounded text-center text-xs font-medium transition-colors font-mono tabular-nums ${
                      marksFilter === m
                        ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] font-semibold'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {m === 'all' ? 'All m' : m}
                  </button>
                ))}
              </div>
              {isMath && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setFilters({
                      selectedUnits: [],
                      selectedSubtopics: [],
                      selectedYears: [],
                      selectedSeries: [],
                      searchQuery: '',
                      statusFilter: 'all',
                      questionType: 'all',
                      bookmarkedOnly: false,
                    });
                    setMarksFilter('all');
                    setCurrentPage(1);
                  }}
                  aria-label="Reset search filters"
                  title="Reset Search Filters"
                  className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Filtered Questions List */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-2 space-y-1.5 pb-20 lg:pb-2 bg-[var(--bg-paper)]">
          {pagedQuestions.length === 0 ? (
            <div className="p-8 text-center text-[var(--ink-muted)]">
              <AlertCircle className="w-6 h-6 mx-auto mb-2 text-[var(--ink-muted)]" />
              <p className="text-xs font-medium text-[var(--ink-secondary)]">No matching questions found.</p>
              <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                Try relaxing your search or unit filters.
              </p>
            </div>
          ) : (
            pagedQuestions.map((q) => {
              const isSelected = previewQuestionId === q.id;
              const isInCart = cartQuestionIds.includes(q.id);
              const qType = getQuestionType(q);
              const qSubject = getQuestionSubject(q);
              const qTheme = getCanonicalSubjectTheme(qSubject);
              const qIsMath = qSubject === 'mathematics';
              const paperInfo = formatPaperSeriesYear(q);

              return (
                <div
                  key={q.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setPreviewQuestionId(q.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setPreviewQuestionId(q.id);
                    }
                  }}
                  className={`min-w-0 overflow-hidden p-3 rounded-lg cursor-pointer transition-colors border-y border-r border-l-[3px] ${
                    isSelected
                      ? qTheme.selectedCardClass
                      : isInCart
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 border-y-emerald-200 border-r-emerald-200 dark:border-y-emerald-800/60 dark:border-r-emerald-800/60 border-l-emerald-600 dark:border-l-emerald-400'
                      : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-inset)] border-y-[var(--border-hairline)] border-r-[var(--border-hairline)] border-l-transparent hover:border-y-[var(--border-strong)] hover:border-r-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                      <span className={`font-mono tabular-nums font-bold text-xs ${qTheme.textClass} shrink-0`}>
                        Q{q.questionNumber}
                      </span>
                      <span className="font-mono tabular-nums text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border border-[var(--border-hairline)] shrink-0">
                        {q.marks}m
                      </span>
                      <span className="text-[10px] text-[var(--ink-muted)] font-mono truncate" title={q.unit}>
                        {q.unit}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {/* Mobile/Tablet Preview Switch button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewQuestionId(q.id);
                          setMobileTab('preview');
                        }}
                        className={`lg:hidden px-2 py-1 rounded-md bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] ${qTheme.textClass} text-[10px] font-semibold border border-[var(--border-hairline)]`}
                        title="View Diagram"
                      >
                        Inspect
                      </button>

                      {/* Quick Add / Remove Toggle */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isInCart) {
                            handleRemoveFromCartWithUndo(q.id);
                          } else {
                            onAddToCart(q.id);
                          }
                        }}
                        title={isInCart ? 'Remove from test' : 'Add to test'}
                        className={`flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[30px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                          isInCart
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60 hover:bg-emerald-100 dark:hover:bg-emerald-950/50'
                            : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border border-[var(--border-hairline)] hover:bg-[var(--action-primary-bg)] hover:text-[var(--action-primary-fg)] hover:border-[var(--action-primary-bg)]'
                        }`}
                      >
                        {isInCart ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--ink-primary)] truncate font-medium">
                    {q.mainSubtopic || q.subtopic || q.topic}
                  </p>
                  <p
                    className="text-[10px] text-[var(--ink-muted)] mt-0.5 truncate tabular-nums"
                    title={`${paperInfo}${!qIsMath ? ` · ${qType === 'mcq' ? 'MCQ' : 'Theory'}` : ''}`}
                  >
                    {paperInfo}
                    {!qIsMath && <> &middot; {qType === 'mcq' ? 'MCQ' : 'Theory'}</>}
                  </p>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="h-10 px-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between shrink-0 text-xs text-[var(--ink-muted)]">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              aria-label="Previous pool page"
              className="p-1 rounded hover:bg-[var(--bg-subtle)] disabled:opacity-30 disabled:pointer-events-none"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-[11px] tabular-nums">
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              aria-label="Next pool page"
              className="p-1 rounded hover:bg-[var(--bg-subtle)] disabled:opacity-30 disabled:pointer-events-none"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>

      {/* ========================================================================= */}
      {/* CENTER COLUMN: Live Question & Mark Scheme Preview Pane                  */}
      {/* ========================================================================= */}
      <main
        className={`
          flex-1 min-h-0 min-w-0 flex flex-col h-full bg-[var(--bg-paper)] overflow-hidden border-r border-[var(--border-hairline)]
          w-full
          ${mobileTab === 'preview' ? 'flex' : 'hidden lg:flex'}
        `}
      >
        {/* Preview Header Bar */}
        <div className="min-h-12 px-3 sm:px-5 py-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap sm:flex-nowrap items-center justify-between shrink-0 gap-2 min-w-0">
          {activePreviewQuestion ? (
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 overflow-hidden">
              {/* Back to Pool Button on Mobile/Tablet (< 1024px) */}
              <button
                type="button"
                onClick={() => setMobileTab('pool')}
                className={`lg:hidden flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-xs font-semibold whitespace-nowrap ${subjectTheme.textClass} shrink-0`}
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
                <span>Pool</span>
              </button>

              {/* Prev / Next question navigation */}
              <div className="hidden sm:flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={goToPrevQuestion}
                  disabled={filteredPool.length <= 1}
                  aria-label="Previous question"
                  title="Previous question (←, ↑, K)"
                  className="w-7 h-7 flex items-center justify-center rounded-md border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={goToNextQuestion}
                  disabled={filteredPool.length <= 1}
                  aria-label="Next question"
                  title="Next question (→, ↓, J)"
                  className="w-7 h-7 flex items-center justify-center rounded-md border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <span className={`font-mono tabular-nums font-bold text-sm ${subjectTheme.textClass} shrink-0`}>
                Q{activePreviewQuestion.questionNumber}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] text-xs font-mono tabular-nums font-semibold shrink-0">
                {activePreviewQuestion.marks}m
              </span>
              <span
                className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[11px] text-[var(--ink-secondary)] font-medium tabular-nums shrink-0 whitespace-nowrap"
                title={formatPaperSeriesYear(activePreviewQuestion)}
              >
                <Calendar className="w-3 h-3 text-[var(--ink-caption)] shrink-0" />
                <span>{formatPaperSeriesYear(activePreviewQuestion)}</span>
              </span>
              <span
                className="text-xs text-[var(--ink-secondary)] font-medium truncate hidden xl:inline min-w-0"
                title={`${activePreviewQuestion.unit} · ${activePreviewQuestion.mainSubtopic || activePreviewQuestion.subtopic || activePreviewQuestion.topic}`}
              >
                {activePreviewQuestion.unit} &middot;{' '}
                {activePreviewQuestion.mainSubtopic || activePreviewQuestion.subtopic || activePreviewQuestion.topic}
              </span>
            </div>
          ) : (
            <span className="text-xs text-[var(--ink-muted)]">
              No question selected for preview
            </span>
          )}

          {/* Preview Controls & Add/Remove Action */}
          <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3 w-full sm:w-auto shrink-0">
            {/* View Mode Toggle: Question / Split / MS */}
            <div className="flex items-center bg-[var(--bg-inset)] p-0.5 rounded-md border border-[var(--border-hairline)] text-xs">
              <button
                type="button"
                onClick={() => setPreviewTab('question')}
                className={`px-2 py-1 rounded transition-colors font-medium ${
                  previewTab === 'question'
                    ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Question
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('split')}
                title="Split View — stacks vertically on narrow screens, side-by-side on wide screens (Space)"
                className={`px-2.5 py-1 rounded transition-colors font-medium ${
                  previewTab === 'split'
                    ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Split
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('ms')}
                className={`px-2 py-1 rounded transition-colors font-medium ${
                  previewTab === 'ms'
                    ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Answers
              </button>
            </div>

            {/* Primary Add/Remove from Test Cart Button */}
            {activePreviewQuestion && (
              <button
                type="button"
                onClick={handleToggleCartActive}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  cartQuestionIds.includes(activePreviewQuestion.id)
                    ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700/60 hover:bg-rose-100 dark:hover:bg-rose-950/50'
                    : 'bg-[var(--action-primary-bg)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-fg)]'
                }`}
              >
                {cartQuestionIds.includes(activePreviewQuestion.id) ? (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Remove</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Test</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Preview Canvas Workspace */}
        <div
          className={`flex-1 min-h-0 min-w-0 relative ${
            previewTab === 'split'
              ? 'flex flex-col 2xl:grid 2xl:grid-cols-2 overflow-y-auto 2xl:overflow-hidden pb-16 lg:pb-0'
              : 'flex flex-col overflow-hidden pb-16 lg:pb-0'
          }`}
        >
          {activePreviewQuestion ? (
            <>
              {(previewTab === 'question' || previewTab === 'split') && (
                <div
                  className={`flex flex-col min-w-0 ${
                    previewTab === 'split'
                      ? 'min-h-[420px] flex-1 2xl:min-h-0 2xl:h-full overflow-hidden border-b 2xl:border-b-0 2xl:border-r border-[var(--border-hairline)]'
                      : 'flex-1 h-full overflow-hidden'
                  }`}
                >
                  <ImageCanvas
                    src={resolveQuestionImageUrl(activePreviewQuestion)}
                    title={`Question ${activePreviewQuestion.questionNumber}`}
                    badgeText={`${activePreviewQuestion.marks}m`}
                    badgeColor={subjectTheme.badgeColor}
                    activeSubject={activeSubject}
                    placeholderTitle="Question crop missing"
                    enableAnnotation={true}
                    questionId={activePreviewQuestion.id}
                    paperCitation={`${formatPaperSeriesYear(activePreviewQuestion)} · Q${activePreviewQuestion.questionNumber}`}
                  />
                </div>
              )}

              {(previewTab === 'ms' || previewTab === 'split') && (
                <div
                  className={`flex flex-col min-w-0 ${
                    previewTab === 'split'
                      ? 'min-h-[420px] flex-1 2xl:min-h-0 2xl:h-full overflow-hidden'
                      : 'flex-1 h-full overflow-hidden'
                  }`}
                >
                  <ImageCanvas
                    src={resolveMarkSchemeImageUrl(activePreviewQuestion)}
                    title="Mark Scheme"
                    badgeText="Answers"
                    badgeColor="emerald"
                    activeSubject={activeSubject}
                    placeholderTitle="Mark Scheme not indexed"
                    placeholderMessage="Official mark scheme slice not found for this item."
                    paperCitation={`${formatPaperSeriesYear(activePreviewQuestion)} · Q${activePreviewQuestion.questionNumber}`}
                  />
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-[var(--ink-muted)] text-xs">
              Select any question on the left to preview.
            </div>
          )}
        </div>
      </main>

      {/* ========================================================================= */}
      {/* FLOATING EXAM CART BADGE BUTTON (1024px - 1279px)                         */}
      {/* ========================================================================= */}
      <div className="fixed bottom-5 right-5 z-40 hidden lg:block xl:hidden">
        <button
          type="button"
          onClick={() => setIsCartDrawerOpen(true)}
          className="flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[var(--action-primary-bg)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-fg)] font-semibold text-xs border border-[var(--border-strong)] transition-colors select-none"
          style={{ boxShadow: 'var(--shadow-popover)' }}
          title="Open Exam Cart"
        >
          <FileText className="w-4 h-4" />
          <span>Exam Cart ({cartQuestionIds.length})</span>
          <span className="px-2 py-0.5 rounded-full bg-white/15 font-bold font-mono tabular-nums text-[11px]">
            {totalCartMarks}m
          </span>
        </button>
      </div>

      {/* Tablet/Laptop Backdrop for Cart Drawer (1024px - 1279px) */}
      {isCartDrawerOpen && mobileTab !== 'cart' && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 hidden lg:block xl:hidden"
          onClick={() => setIsCartDrawerOpen(false)}
        />
      )}

      {/* ========================================================================= */}
      {/* RIGHT COLUMN: Exam Paper Cart & PDF Builder Panel                         */}
      {/* ========================================================================= */}
      <aside
        className={`
          bg-[var(--bg-surface)] flex flex-col shrink-0 overflow-hidden transition-transform duration-200
          ${
            mobileTab === 'cart'
              ? 'flex flex-1 w-full relative z-20'
              : isCartDrawerOpen
              ? 'fixed inset-y-0 right-0 z-50 flex w-full sm:w-[26rem] border-l border-[var(--border-hairline)] translate-x-0'
              : 'fixed inset-y-0 right-0 z-50 hidden w-full sm:w-[26rem] translate-x-full'
          }
          xl:static xl:flex xl:w-80 2xl:w-96 xl:z-auto xl:border-l xl:border-[var(--border-hairline)] xl:translate-x-0
        `}
        style={isCartDrawerOpen && mobileTab !== 'cart' ? { boxShadow: 'var(--shadow-popover)' } : undefined}
      >
        {/* Cart Header */}
        <div className="p-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2 shrink-0 max-h-[60%] overflow-y-auto">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-secondary)] flex items-center gap-2">
              <FileText className={`w-4 h-4 ${subjectTheme.textClass}`} />
              Custom Exam Cart
            </h3>
            <div className="flex items-center gap-2">
              {cartQuestionIds.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleShuffleCart}
                    aria-label="Shuffle questions order"
                    title="Shuffle questions order"
                    className="p-1.5 rounded bg-[var(--bg-inset)] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCartWithUndo}
                    className="text-[11px] text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 font-medium transition-colors"
                    title="Remove all questions"
                  >
                    Clear All
                  </button>
                </>
              )}
              {/* Close Button on Mobile/Tablet/Small Laptop (< 1280px) */}
              <button
                type="button"
                onClick={() => {
                  setIsCartDrawerOpen(false);
                  if (mobileTab === 'cart') {
                    setMobileTab('preview');
                  }
                }}
                aria-label="Close exam cart"
                className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] xl:hidden transition-colors"
                title="Close Exam Cart"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Test Title Input */}
          <div>
            <input
              type="text"
              value={testTitle}
              onChange={(e) => onSetTestTitle(e.target.value)}
              placeholder="Exam Title (e.g. Unit 4 Kinetics & Equilibria Test)"
              aria-label="Exam Title"
              className="w-full bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-md px-2.5 py-1.5 text-xs text-[var(--ink-primary)] font-medium placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--subject-accent)] transition-colors"
            />
          </div>

          {/* Dynamic Mark Target Meter + 4-Tile Quick Presets (20m / 40m / 50m / Custom) */}
          <div className="p-2.5 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-hairline)] space-y-2">
            {/* Numbers & Status Badge */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                  {totalCartMarks}
                </span>
                <span className="text-xs font-semibold text-[var(--ink-muted)]">/</span>
                <span className="text-xs font-semibold font-mono tabular-nums text-[var(--ink-secondary)]">
                  {targetMarks} Marks
                </span>
              </div>

              {totalCartMarks === targetMarks ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 shrink-0">
                  <Check className="w-3 h-3" />
                  <span>Target Met</span>
                </span>
              ) : totalCartMarks > targetMarks ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/25 font-mono tabular-nums shrink-0">
                  +{totalCartMarks - targetMarks}m over target
                </span>
              ) : (
                <span className="text-[10px] font-mono tabular-nums font-medium text-[var(--ink-muted)] shrink-0">
                  {targetMarks - totalCartMarks}m needed
                </span>
              )}
            </div>

            {/* Visual Target Progress Bar */}
            <div
              className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden"
              role="progressbar"
              aria-label="Target marks progress"
              aria-valuenow={totalCartMarks}
              aria-valuemin={0}
              aria-valuemax={targetMarks}
            >
              <div
                className={`h-full transition-all duration-300 rounded-full ${
                  totalCartMarks === targetMarks
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : totalCartMarks > targetMarks
                    ? 'bg-amber-600 dark:bg-amber-500'
                    : ''
                }`}
                style={{
                  width: `${Math.min(100, Math.round((totalCartMarks / Math.max(1, targetMarks)) * 100))}%`,
                  ...(totalCartMarks !== targetMarks && totalCartMarks <= targetMarks
                    ? { backgroundColor: 'var(--subject-accent)' }
                    : {}),
                }}
              />
            </div>

            {/* 4-Tile Quick Preset Strip: [ 20m Quiz | 40m Homework | 50m Test | Custom ] */}
            <div className="flex items-center gap-1 pt-0.5">
              {QUICK_TARGET_PRESETS.map((pill) => {
                const isSelected = targetMarks === pill.marks && !isCustomTargetOpen;
                return (
                  <button
                    key={pill.marks}
                    type="button"
                    onClick={() => {
                      setTargetMarks(pill.marks);
                      setIsCustomTargetOpen(false);
                    }}
                    className={`flex-1 py-1 px-1 rounded-md text-center transition-colors border text-[11px] font-semibold min-w-0 ${
                      isSelected
                        ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] border-[var(--action-primary-bg)]'
                        : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <span className="font-mono tabular-nums block leading-tight">{pill.label}</span>
                    <span
                      className={`text-[9.5px] font-medium block truncate leading-tight ${
                        isSelected ? 'opacity-90' : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {pill.desc}
                    </span>
                  </button>
                );
              })}

              {/* 4th Tile: Custom Target Input / Button */}
              {isCustomTargetOpen ? (
                <div className="flex items-center gap-1 w-[68px] shrink-0">
                  <input
                    type="number"
                    min={5}
                    max={200}
                    aria-label="Custom target marks"
                    value={customTargetInput}
                    onChange={(e) => {
                      setCustomTargetInput(e.target.value);
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val) && val >= 5 && val <= 200) {
                        setTargetMarks(val);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === 'Escape') {
                        setIsCustomTargetOpen(false);
                      }
                    }}
                    onBlur={() => {
                      const val = parseInt(customTargetInput, 10);
                      if (isNaN(val) || val < 5) {
                        setTargetMarks(40);
                        setCustomTargetInput('40');
                      } else if (val > 200) {
                        setTargetMarks(200);
                        setCustomTargetInput('200');
                      }
                      setIsCustomTargetOpen(false);
                    }}
                    autoFocus
                    className="w-full h-8 px-1 text-center text-xs font-mono tabular-nums font-bold bg-[var(--bg-surface)] border border-[var(--subject-accent)] rounded-md text-[var(--ink-primary)] focus:outline-none"
                  />
                  <span className="text-[10px] text-[var(--ink-muted)] font-mono">m</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsCustomTargetOpen(true);
                    setCustomTargetInput(String(targetMarks));
                  }}
                  className={`px-2 py-1 rounded-md text-center transition-colors border text-[11px] font-semibold shrink-0 ${
                    targetMarks !== 20 && targetMarks !== 40 && targetMarks !== 50
                      ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] border-[var(--action-primary-bg)]'
                      : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <span className="font-mono tabular-nums block leading-tight">
                    {targetMarks !== 20 && targetMarks !== 40 && targetMarks !== 50
                      ? `${targetMarks}m`
                      : 'Custom'}
                  </span>
                  <span
                    className={`text-[8.5px] font-normal block leading-tight ${
                      targetMarks !== 20 && targetMarks !== 40 && targetMarks !== 50
                        ? 'opacity-80'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {targetMarks !== 20 && targetMarks !== 40 && targetMarks !== 50 ? 'Custom' : 'Edit'}
                  </span>
                </button>
              )}
            </div>

            {/* Compact Telemetry Strip */}
            <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] pt-1.5 border-t border-[var(--border-hairline)] text-center">
              <div className="px-1">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] block">
                  Questions
                </span>
                <span className="text-xs font-bold text-[var(--ink-primary)] font-mono tabular-nums">
                  {cartQuestions.length}
                </span>
              </div>
              <div className="px-1">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] block">
                  Total Marks
                </span>
                <span className="text-xs font-bold text-[var(--ink-primary)] font-mono tabular-nums">
                  {totalCartMarks}
                </span>
              </div>
              <div className="px-1">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] block">
                  Est. Time
                </span>
                <span className="text-xs font-bold text-[var(--ink-primary)] font-mono tabular-nums">
                  {formatDuration(targetTimeMinutes)}
                </span>
              </div>
            </div>
          </div>

          {/* Smart Auto-Generate Mock Exam Panel */}
          <div className="rounded-lg bg-[var(--bg-inset)] p-2.5 border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setIsSmartGenerateOpen(!isSmartGenerateOpen)}
              className="w-full flex items-center justify-between text-left focus:outline-none"
            >
              <div className="flex items-center gap-1.5">
                <span className={`p-1 rounded ${accentClasses.bgLight} ${accentClasses.text} border ${accentClasses.border}`}>
                  <Zap className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-semibold text-[var(--ink-primary)] tracking-tight">
                  Smart Auto-Generate
                </span>
                {lastGeneratedInfo && (
                  <span className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded ${accentClasses.bgLight} ${accentClasses.text} border ${accentClasses.border}`}>
                    {lastGeneratedInfo}
                  </span>
                )}
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[var(--ink-muted)] transition-transform duration-150 ${
                  isSmartGenerateOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isSmartGenerateOpen && (
              <div className="mt-2.5 space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                {/* Target Marks Presets */}
                <div>
                  <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)] font-medium mb-1">
                    <span>Target Paper Marks</span>
                    <span className={`font-mono tabular-nums font-semibold ${accentClasses.text}`}>
                      {targetMarks} marks
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(isMath
                      ? [
                          { marks: 25, label: '25m', desc: 'Mini Quiz' },
                          { marks: 40, label: '40m', desc: 'Half Paper' },
                          { marks: 75, label: '75m', desc: 'Full Paper' },
                          { marks: 100, label: '100m', desc: 'Extended' },
                        ]
                      : [
                          { marks: 25, label: '25m', desc: 'Mini Quiz' },
                          { marks: 50, label: '50m', desc: 'Unit 3/6' },
                          { marks: 80, label: '80m', desc: 'AS Paper' },
                          { marks: 90, label: '90m', desc: 'IA2 Paper' },
                        ]
                    ).map((preset) => (
                      <button
                        key={preset.marks}
                        type="button"
                        onClick={() => {
                          setTargetMarks(preset.marks);
                          setIsCustomTargetOpen(false);
                        }}
                        className={`py-1.5 px-1 rounded-md text-center transition-colors border ${
                          targetMarks === preset.marks
                            ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] font-semibold border-[var(--action-primary-bg)]'
                            : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="text-[11px] font-mono tabular-nums font-bold leading-tight">
                          {preset.label}
                        </div>
                        <div
                          className={`text-[8.5px] leading-tight truncate mt-0.5 ${
                            targetMarks === preset.marks
                              ? 'opacity-80'
                              : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {preset.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Exam Structure Selector (Chemistry & Physics only) */}
                {!isMath && (
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)] font-medium mb-1">
                      <span>Exam Structure</span>
                      <span className="text-[9px] text-[var(--ink-muted)] font-mono">
                        {examStructure === 'authentic'
                          ? 'Section A + B/C'
                          : examStructure === 'theory_only'
                          ? '0 MCQs'
                          : '100% MCQs'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'authentic', label: 'Authentic Mix' },
                          { id: 'theory_only', label: 'Theory Only' },
                          { id: 'mcq_sprint', label: 'MCQ Sprint' },
                        ] as const
                      ).map((struct) => (
                        <button
                          key={struct.id}
                          type="button"
                          onClick={() => setExamStructure(struct.id)}
                          className={`py-1 px-1 text-[10px] rounded text-center font-medium transition-colors border ${
                            examStructure === struct.id
                              ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] font-semibold border-[var(--action-primary-bg)]'
                              : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          {struct.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Selection Modes */}
                <div>
                  <div className="text-[10px] text-[var(--ink-muted)] font-medium mb-1">
                    Selection Mode
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'balanced', label: 'Balanced Mix' },
                        { id: 'review_first', label: 'Review First' },
                        { id: 'unattempted_only', label: 'Unattempted' },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setGenerateMode(mode.id)}
                        className={`py-1 px-1 text-[10px] rounded text-center font-medium transition-colors border ${
                          generateMode === mode.id
                            ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] font-semibold border-[var(--action-primary-bg)]'
                            : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Actions: Fill Remaining / Generate & Reshuffle + Official Presets */}
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={
                      totalCartMarks < targetMarks && totalCartMarks > 0
                        ? handleFillRemaining
                        : handleSmartGenerate
                    }
                    className="flex-1 py-2 px-3 rounded-md bg-[var(--action-primary-bg)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-fg)] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {totalCartMarks < targetMarks && totalCartMarks > 0 ? (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Fill Remaining ({targetMarks - totalCartMarks}m)</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-3.5 h-3.5" />
                        <span>Generate Test ({targetMarks}m)</span>
                      </>
                    )}
                  </button>

                  {cartQuestions.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSmartGenerate}
                      title="Reshuffle entire test with current settings"
                      className="p-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] transition-colors"
                    >
                      <Shuffle className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Official Edexcel IAL Presets Trigger */}
                <button
                  type="button"
                  onClick={() => setIsPresetsModalOpen(true)}
                  className="w-full py-1.5 px-2.5 rounded-md bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] font-medium text-[11px] flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <Award className={`w-3.5 h-3.5 ${accentClasses.text}`} />
                    <span>Official Edexcel Unit Presets</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[var(--ink-muted)]">
                    <span>Full Papers</span>
                    <ChevronDown className="w-3 h-3" />
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Selected Questions Reorderable List (with HTML5 Drag-and-Drop) */}
        <div className="flex-1 min-h-[140px] overflow-y-auto overflow-x-hidden p-2.5 space-y-1.5 bg-[var(--bg-paper)]">
          {cartQuestions.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-4 text-[var(--ink-muted)]">
              <FileText className="w-7 h-7 text-[var(--ink-muted)] mb-1.5" />
              <p className="text-xs font-semibold text-[var(--ink-secondary)]">
                Your Exam Cart is Empty
              </p>
              <p className="text-[11px] text-[var(--ink-muted)] mt-1 max-w-[14rem]">
                Search questions and click &quot;Add&quot; or use Smart Auto-Generate to assemble your test.
              </p>
            </div>
          ) : (
            cartQuestions.map((q, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === cartQuestions.length - 1;
              const isPreviewed = previewQuestionId === q.id;
              const qSubj = getQuestionSubject(q);
              const qTheme = getCanonicalSubjectTheme(qSubj);
              const qType = getQuestionType(q);
              const qIsMath = qSubj === 'mathematics';
              const paperInfo = formatPaperSeriesYear(q);
              const isDragging = draggedIndex === idx;
              const isDropTarget =
                dragOverIndex === idx && draggedIndex !== null && draggedIndex !== idx;
              const dropIndicatorClass = isDropTarget
                ? draggedIndex < idx
                  ? 'border-b-2 border-b-[var(--subject-accent)]'
                  : 'border-t-2 border-t-[var(--subject-accent)]'
                : '';

              return (
                <div
                  key={q.id}
                  draggable={true}
                  onDragStart={(e) => handleDragStart(e, idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDragEnter={(e) => handleDragEnter(e, idx)}
                  onDrop={(e) => handleDrop(e, idx)}
                  onDragEnd={handleDragEnd}
                  onClick={() => {
                    setPreviewQuestionId(q.id);
                    if (window.innerWidth < 1280) {
                      setMobileTab('preview');
                      setIsCartDrawerOpen(false);
                    }
                  }}
                  className={`p-2 rounded-lg border-y border-r border-l-[3px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isDragging
                      ? 'opacity-50 border-dashed border-[var(--subject-accent)] bg-[var(--subject-bg)]'
                      : isPreviewed
                      ? qTheme.selectedCardClass
                      : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-inset)] border-y-[var(--border-hairline)] border-r-[var(--border-hairline)] border-l-transparent'
                  } ${dropIndicatorClass}`}
                >
                  {/* Left: Drag Handle + Index & Question Info */}
                  <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                    <span
                      title="Drag to reorder question"
                      className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-grab active:cursor-grabbing shrink-0 flex items-center"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </span>
                    <span className="w-5 h-5 rounded bg-[var(--bg-inset)] border border-[var(--border-hairline)] flex items-center justify-center font-mono tabular-nums font-semibold text-[11px] text-[var(--ink-secondary)] shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`font-mono tabular-nums font-bold text-xs ${qTheme.textClass} shrink-0`}>
                          Q{q.questionNumber}
                        </span>
                        <span className="font-mono tabular-nums text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border border-[var(--border-hairline)] shrink-0">
                          {q.marks}m
                        </span>
                      </div>
                      <p
                        className="text-[10.5px] text-[var(--ink-secondary)] truncate mt-0.5 font-medium"
                        title={`${q.unit} · ${q.mainSubtopic || q.subtopic || q.topic}`}
                      >
                        {q.unit} &middot; {q.mainSubtopic || q.subtopic || q.topic}
                      </p>
                      <p
                        className="text-[10px] text-[var(--ink-muted)] truncate tabular-nums mt-0.5"
                        title={`${paperInfo}${!qIsMath ? ` · ${qType === 'mcq' ? 'MCQ' : 'Theory'}` : ''}`}
                      >
                        {paperInfo}
                        {!qIsMath && <> &middot; {qType === 'mcq' ? 'MCQ' : 'Theory'}</>}
                      </p>
                    </div>
                  </div>

                  {/* Right: Reorder & Remove Controls */}
                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={isFirst}
                      onClick={() => handleMoveUp(idx)}
                      aria-label="Move question up"
                      title="Move Question Up"
                      className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-25 disabled:pointer-events-none transition-colors"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => handleMoveDown(idx)}
                      aria-label="Move question down"
                      title="Move Question Down"
                      className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-25 disabled:pointer-events-none transition-colors"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveFromCartWithUndo(q.id)}
                      aria-label="Remove question from cart"
                      title="Remove from Cart"
                      className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[var(--ink-muted)] hover:text-rose-600 dark:hover:text-rose-300 transition-colors ml-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Action Bar: Sit Exam, PDF Export Options & Buttons */}
        <div className="p-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2 shrink-0">
          {/* Primary Action 1: In-Browser Timed Mock Exam Room */}
          <button
            type="button"
            disabled={cartQuestions.length === 0}
            onClick={() => setIsSittingModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-semibold text-xs transition-colors disabled:opacity-40 disabled:pointer-events-none"
          >
            <PlayCircle className="w-4 h-4 text-white shrink-0" />
            <span className="truncate">Sit Mock Exam In-Browser ({formatDuration(targetTimeMinutes)})</span>
          </button>

          {/* Compact Export Options Configuration Box */}
          <div className="p-2 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-hairline)] space-y-1.5">
            <div className="flex items-center justify-between pb-1 border-b border-[var(--border-hairline)]">
              <span className="text-[10px] font-semibold text-[var(--ink-muted)] uppercase tracking-wider">
                Export Options
              </span>
              <span
                className={`text-[9.5px] font-semibold px-1.5 py-0.5 rounded border ${
                  !includeHeaderFooter
                    ? 'bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-700/50'
                    : includeFormalHeader
                    ? 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700/50'
                    : `${accentClasses.bgLight} ${accentClasses.text} ${accentClasses.border}`
                }`}
              >
                {!includeHeaderFooter
                  ? 'Pure Questions'
                  : includeFormalHeader
                  ? 'Exam Mode'
                  : 'Worksheet Mode'}
              </span>
            </div>

            {/* Include Header & Page Footer Checkbox */}
            <label
              title="Uncheck for pure questions only (removes title bar, footer text, and page numbering)"
              className="flex items-center gap-2 cursor-pointer group"
            >
              <input
                type="checkbox"
                checked={includeHeaderFooter}
                onChange={(e) => setIncludeHeaderFooter(e.target.checked)}
                className="w-3.5 h-3.5 rounded bg-[var(--bg-surface)] border-[var(--border-strong)] cursor-pointer accent-slate-900 dark:accent-white shrink-0"
              />
              <span className="text-[11px] font-medium text-[var(--ink-secondary)] group-hover:text-[var(--ink-primary)] transition-colors select-none truncate">
                Header &amp; Page Footer
              </span>
            </label>

            {/* Formal Exam Header Checkbox */}
            <label
              title="Includes candidate boxes, instructions, and official title banner"
              className={`flex items-center gap-2 cursor-pointer group transition-opacity ${
                !includeHeaderFooter ? 'opacity-40 pointer-events-none' : ''
              }`}
            >
              <input
                type="checkbox"
                disabled={!includeHeaderFooter}
                checked={includeFormalHeader && includeHeaderFooter}
                onChange={(e) => setIncludeFormalHeader(e.target.checked)}
                className="w-3.5 h-3.5 rounded bg-[var(--bg-surface)] border-[var(--border-strong)] cursor-pointer accent-slate-900 dark:accent-white shrink-0"
              />
              <span className="text-[11px] font-medium text-[var(--ink-secondary)] group-hover:text-[var(--ink-primary)] transition-colors select-none truncate">
                Formal Cover &amp; Candidate Boxes
              </span>
            </label>

            {/* Include Source Citation Tag Checkbox */}
            <label
              title="Adds a small muted citation (e.g. WCH11/01 June 2025 · Orig. Q17(c)(ii)) above each question. Off = clean exam paper."
              className="flex items-center gap-2 cursor-pointer group"
            >
              <input
                type="checkbox"
                checked={includeSourceTags}
                onChange={(e) => setIncludeSourceTags(e.target.checked)}
                className="w-3.5 h-3.5 rounded bg-[var(--bg-surface)] border-[var(--border-strong)] cursor-pointer accent-slate-900 dark:accent-white shrink-0"
              />
              <span className="text-[11px] font-medium text-[var(--ink-secondary)] group-hover:text-[var(--ink-primary)] transition-colors select-none truncate">
                Question Source Tags
              </span>
            </label>
          </div>

          {exportStatus && (
            <div className={`text-[11px] text-center ${subjectTheme.textClass} font-medium py-0.5`}>
              {exportStatus}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={cartQuestions.length === 0 || isExportingQP || isExportingMS}
              onClick={handleExportQP}
              title={
                !includeHeaderFooter
                  ? 'Export Pure Questions PDF'
                  : includeFormalHeader
                  ? 'Export Formal Exam Paper PDF'
                  : 'Export Worksheet Question Paper PDF'
              }
              className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-md bg-[var(--action-primary-bg)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-fg)] font-semibold text-[11.5px] transition-colors disabled:opacity-40 disabled:pointer-events-none"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">
                {!includeHeaderFooter
                  ? 'Pure QP'
                  : includeFormalHeader
                  ? 'Exam QP'
                  : 'Export QP'}
              </span>
            </button>

            <button
              type="button"
              disabled={cartQuestions.length === 0 || isExportingQP || isExportingMS}
              onClick={handleExportMS}
              className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-md bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] text-emerald-700 dark:text-emerald-300 font-semibold text-[11.5px] border border-[var(--border-hairline)] hover:border-emerald-500/40 transition-colors disabled:opacity-40 disabled:pointer-events-none"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span className="whitespace-nowrap">Export MS (PDF)</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Official Edexcel IAL Full Paper Presets Modal */}
      <FullPaperPresetsModal
        isOpen={isPresetsModalOpen}
        onClose={() => setIsPresetsModalOpen(false)}
        presets={officialPresets}
        selectedPresetId={selectedPresetId}
        onApplyPreset={handleApplyPreset}
        accentClasses={accentClasses}
      />

      {/* In-Browser Exam Sitting Modal */}
      <MockSittingModal
        isOpen={isSittingModalOpen}
        onClose={() => setIsSittingModalOpen(false)}
        title={testTitle || DEFAULT_EXAM_TITLES[activeSubject]}
        questions={cartQuestions}
        durationMinutes={targetTimeMinutes}
        subject={activeSubject}
      />

      {/* Generator Relaxed Constraint / Closest Marks Warning Toast */}
      {generatorWarning && (
        <div
          role="alert"
          aria-live="polite"
          className={`fixed ${
            showUndoToast && cartUndoStack.length > 0 ? 'bottom-16' : 'bottom-5'
          } left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-[var(--bg-surface)] text-[var(--ink-primary)] text-xs font-medium border border-amber-400 dark:border-amber-600/60 max-w-md`}
          style={{ boxShadow: 'var(--shadow-popover)' }}
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="truncate">{generatorWarning}</span>
          <button
            type="button"
            onClick={() => setGeneratorWarning(null)}
            aria-label="Dismiss warning notification"
            className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors ml-1 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 5-Second Cart Destruction Protection Undo Toast */}
      {showUndoToast && cartUndoStack.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-lg bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] text-xs font-medium border border-[var(--border-strong)]"
          style={{ boxShadow: 'var(--shadow-popover)' }}
        >
          <span>Cart updated &mdash;</span>
          <button
            type="button"
            onClick={handleUndoCartReplace}
            className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 font-semibold transition-colors"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={() => setShowUndoToast(false)}
            aria-label="Dismiss undo notification"
            className="opacity-75 hover:opacity-100 transition-opacity"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export default TestMakerPage;
