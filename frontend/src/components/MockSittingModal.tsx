import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Play,
  Pause,
  Clock,
  CheckCircle2,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  HelpCircle,
  Award
} from 'lucide-react';
import { QuestionItem, Subject } from '../types';
import { ImageCanvas } from './ImageCanvas';
import { resolveQuestionImageUrl, resolveMarkSchemeImageUrl } from '../utils/imageUrl';
import { getQuestionType } from '../utils/questionClassification';
import { useProgress } from '../context/ProgressContext';
import { getCanonicalSubjectTheme } from '../utils/subjectTheme';

interface MockSittingModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  questions: QuestionItem[];
  durationMinutes: number;
  subject: Subject;
}

export const MockSittingModal: React.FC<MockSittingModalProps> = ({
  isOpen,
  onClose,
  title,
  questions,
  durationMinutes,
  subject,
}) => {
  const { setQuestionStatus, questionStatuses, userAnswers, setMcqAnswer } = useProgress();
  const subjectTheme = getCanonicalSubjectTheme(subject);

  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [sittingMode, setSittingMode] = useState<'test' | 'practice'>('test');
  const [showMarkSchemeInPractice, setShowMarkSchemeInPractice] = useState<boolean>(false);
  const [isExamSubmitted, setIsExamSubmitted] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState<boolean>(false);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);
  const [showResultBanner, setShowResultBanner] = useState<boolean>(false);

  // Live Countdown Timer State
  const initialSeconds = Math.max(60, durationMinutes * 60);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(initialSeconds);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(true);

  // Local student scores and answers for this sitting
  const [localAnswers, setLocalAnswers] = useState<Record<string, string>>({});
  const [studentScores, setStudentScores] = useState<Record<string, number>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Set<string>>(new Set());

  const containerRef = useRef<HTMLDivElement>(null);

  // Reset exam session when opened
  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(0);
      setSecondsRemaining(Math.max(60, durationMinutes * 60));
      setIsTimerRunning(true);
      setIsExamSubmitted(false);
      setShowMarkSchemeInPractice(false);
      setShowSubmitConfirm(false);
      setShowExitConfirm(false);
      setShowResultBanner(false);
      setLocalAnswers({ ...userAnswers });
    }
  }, [isOpen, durationMinutes]);

  // Timer Tick Effect
  useEffect(() => {
    if (!isOpen || !isTimerRunning || isExamSubmitted) return;

    const interval = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsExamSubmitted(true);
          setShowResultBanner(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen, isTimerRunning, isExamSubmitted]);

  // Sync fullscreen state with browser events
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Escape Key Confirmation Protection
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          // Handled by browser fullscreen exit
          return;
        }
        e.preventDefault();
        if (showSubmitConfirm) {
          setShowSubmitConfirm(false);
          return;
        }
        if (showExitConfirm) {
          setShowExitConfirm(false);
          return;
        }
        if (isExamSubmitted) {
          onClose();
        } else {
          setShowExitConfirm(true);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, showSubmitConfirm, showExitConfirm, isExamSubmitted, onClose]);

  if (!isOpen || questions.length === 0) return null;

  const activeQuestion = questions[currentIndex];
  const qNumDisplay =
    activeQuestion.questionNumber ??
    (activeQuestion as any)?.question_number ??
    (activeQuestion.id ? activeQuestion.id.split('_').pop()?.replace(/^q/i, '') : '') ??
    String(currentIndex + 1);
  const isActiveMcq = Boolean(activeQuestion.is_mcq || getQuestionType(activeQuestion) === 'mcq');
  const officialAnswer = activeQuestion.correctAnswer || activeQuestion.correct_answer || (activeQuestion as any).answer || null;

  const totalMarks = questions.reduce((sum, q) => sum + (q.marks || 0), 0);
  const earnedMarks = Object.values(studentScores).reduce((sum, val) => sum + val, 0);

  // Format Timer mm:ss or hh:mm:ss
  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) {
      return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const isTimeCritical = secondsRemaining < 300 && secondsRemaining > 0; // < 5 mins

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  const toggleFlag = (id: string) => {
    setFlaggedQuestions((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectMcq = (choice: 'A' | 'B' | 'C' | 'D') => {
    setLocalAnswers((prev) => ({ ...prev, [activeQuestion.id]: choice }));
    setMcqAnswer(activeQuestion.id, choice);

    if (officialAnswer) {
      const isCorrect = officialAnswer === choice;
      if (sittingMode === 'practice') {
        setQuestionStatus(activeQuestion.id, isCorrect ? 'mastered' : 'review');
        setStudentScores((prev) => ({ ...prev, [activeQuestion.id]: isCorrect ? (activeQuestion.marks || 1) : 0 }));
      } else {
        // In test mode: record score for submission, defer status updates until submit
        setStudentScores((prev) => ({ ...prev, [activeQuestion.id]: isCorrect ? (activeQuestion.marks || 1) : 0 }));
      }
    }
  };

  const handleFinalSubmit = () => {
    setIsExamSubmitted(true);
    setShowResultBanner(true);
    setIsTimerRunning(false);
    setShowSubmitConfirm(false);
    // Grade MCQs automatically
    const newScores: Record<string, number> = { ...studentScores };
    questions.forEach((q) => {
      const isMcq = Boolean(q.is_mcq || getQuestionType(q) === 'mcq');
      const ans = q.correctAnswer || q.correct_answer || (q as any).answer;
      if (isMcq && ans) {
        const studentAns = localAnswers[q.id];
        if (studentAns === ans) {
          newScores[q.id] = q.marks || 1;
          setQuestionStatus(q.id, 'mastered');
        } else if (studentAns) {
          newScores[q.id] = 0;
          setQuestionStatus(q.id, 'review');
        }
      }
    });
    setStudentScores(newScores);
  };

  const calcGrade = (score: number, max: number) => {
    if (max <= 0) return 'Ungraded';
    const pct = (score / max) * 100;
    if (pct >= 85) return 'Grade A*';
    if (pct >= 75) return 'Grade A';
    if (pct >= 65) return 'Grade B';
    if (pct >= 55) return 'Grade C';
    if (pct >= 45) return 'Grade D';
    if (pct >= 35) return 'Grade E';
    return 'Grade U';
  };

  const modalContent = (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Mock Exam Room"
      className="fixed inset-0 z-[80] flex flex-col bg-[var(--bg-paper)] text-[var(--ink-primary)] select-none overflow-hidden"
    >
      {/* Top Examination HUD Header */}
      <header className="min-h-14 px-2.5 sm:px-4 py-1.5 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex flex-wrap sm:flex-nowrap items-center justify-between shrink-0 gap-2 sm:gap-3 z-20">
        {/* Left: Title & Subject Unit Badge */}
        <div className="flex items-center gap-2 min-w-0 overflow-hidden flex-1 sm:flex-initial">
          <h2 className="font-editorial text-sm sm:text-base font-semibold text-[var(--ink-primary)] truncate min-w-0 max-w-[180px] sm:max-w-xs md:max-w-md">
            {title}
          </h2>

          {activeQuestion.unit && (
            <span className={`hidden sm:inline-flex text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded border shrink-0 ${subjectTheme.badgeClass}`}>
              {activeQuestion.unitCode || activeQuestion.unit}
            </span>
          )}
        </div>

        {/* Center: Live Timer & Mode Segmented Control */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {!isExamSubmitted && (
            <div className="flex items-center bg-[var(--bg-inset)] p-0.5 rounded-md border border-[var(--border-hairline)] text-xs">
              <button
                type="button"
                onClick={() => {
                  setSittingMode('test');
                  setShowMarkSchemeInPractice(false);
                }}
                className={`px-2 sm:px-2.5 py-1 rounded transition-colors font-semibold ${
                  sittingMode === 'test'
                    ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <span>Test</span>
                <span className="hidden sm:inline"> Mode</span>
              </button>
              <button
                type="button"
                onClick={() => setSittingMode('practice')}
                className={`px-2 sm:px-2.5 py-1 rounded transition-colors font-semibold ${
                  sittingMode === 'practice'
                    ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <span>Practice</span>
                <span className="hidden sm:inline"> Mode</span>
              </button>
            </div>
          )}

          {/* Countdown Clock Display */}
          <div
            className={`flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md border font-mono tabular-nums text-xs sm:text-sm font-bold ${
              isTimeCritical
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700/60 text-rose-700 dark:text-rose-300'
                : 'bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--ink-primary)]'
            }`}
          >
            <Clock className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isTimeCritical ? 'text-rose-600 dark:text-rose-400' : subjectTheme.textClass}`} />
            <span>{formatTime(secondsRemaining)}</span>
            {!isExamSubmitted && (
              <button
                type="button"
                onClick={() => setIsTimerRunning((r) => !r)}
                aria-label={isTimerRunning ? 'Pause Timer' : 'Resume Timer'}
                title={isTimerRunning ? 'Pause Timer' : 'Resume Timer'}
                className="ml-0.5 p-0.5 hover:text-[var(--ink-primary)] text-[var(--ink-muted)] transition-colors"
              >
                {isTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>

        {/* Right Actions: Fullscreen, Submit, Close */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isExamSubmitted ? (
            <button
              type="button"
              onClick={() => setShowSubmitConfirm(true)}
              className="px-2.5 sm:px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-semibold text-xs transition-colors whitespace-nowrap"
            >
              Finish<span className="hidden sm:inline"> Exam</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-700/60 text-emerald-700 dark:text-emerald-300 font-semibold text-xs whitespace-nowrap">
              <Award className="w-4 h-4" />
              <span>Exam Complete</span>
            </div>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="hidden sm:flex p-1.5 rounded-md bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] border border-[var(--border-hairline)] transition-colors"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Exit Exam Room"
            className="p-1.5 rounded-md bg-[var(--bg-inset)] hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[var(--ink-muted)] hover:text-rose-600 dark:hover:text-rose-300 border border-[var(--border-hairline)] transition-colors"
            title="Exit Exam Room"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Question Navigation Strip (Q1, Q2, Q3...) */}
      <nav className="h-11 px-4 bg-[var(--bg-inset)] border-b border-[var(--border-hairline)] flex items-center gap-1.5 overflow-x-auto shrink-0 scrollbar-thin">
        {questions.map((q, idx) => {
          const isCurrent = idx === currentIndex;
          const isFlagged = flaggedQuestions.has(q.id);
          const hasAnswer = Boolean(localAnswers[q.id]);
          const status = questionStatuses[q.id];
          const showGrading = isExamSubmitted || sittingMode === 'practice';
          const isGradedMaster = showGrading && status === 'mastered';
          const isGradedReview = showGrading && status === 'review';

          let indicatorColor = 'bg-[var(--border-strong)]';
          if (isGradedMaster) indicatorColor = 'bg-emerald-600 dark:bg-emerald-400';
          else if (isGradedReview) indicatorColor = 'bg-rose-600 dark:bg-rose-400';
          else if (hasAnswer) indicatorColor = 'bg-[var(--subject-accent)]';
          else if (isFlagged) indicatorColor = 'bg-amber-500';

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                setCurrentIndex(idx);
                setShowMarkSchemeInPractice(false);
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors shrink-0 border ${
                isCurrent
                  ? subjectTheme.selectedCardClass
                  : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${indicatorColor}`} />
              <span>Q{idx + 1}</span>
              {isFlagged && <Bookmark className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />}
            </button>
          );
        })}
      </nav>

      {/* Main Examination Question Viewing Workspace */}
      <main className="flex-1 min-h-0 min-w-0 flex flex-col xl:flex-row overflow-y-auto xl:overflow-hidden relative">
        {/* Left / Center: Question Canvas */}
        <div className="flex-1 min-w-0 min-h-[420px] xl:min-h-0 flex flex-col xl:h-full overflow-hidden border-b xl:border-b-0 xl:border-r border-[var(--border-hairline)]">
          {/* Question Meta Bar */}
          <div className="h-11 px-4 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[var(--ink-primary)] font-mono tabular-nums">
                Question {currentIndex + 1} of {questions.length} (Q{qNumDisplay})
              </span>
              <span className="px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)] font-mono font-semibold border border-[var(--border-hairline)]">
                {activeQuestion.marks} {activeQuestion.marks === 1 ? 'mark' : 'marks'}
              </span>
              <span className="text-[var(--ink-muted)] truncate hidden sm:inline">
                {activeQuestion.topic} / {activeQuestion.subtopic}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleFlag(activeQuestion.id)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-semibold transition-colors ${
                  flaggedQuestions.has(activeQuestion.id)
                    ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700/60 text-amber-700 dark:text-amber-300'
                    : 'bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{flaggedQuestions.has(activeQuestion.id) ? 'Flagged' : 'Flag'}</span>
              </button>

              {/* Reveal Mark Scheme button (Practice Mode or Exam Submitted) */}
              {(sittingMode === 'practice' || isExamSubmitted) && (
                <button
                  type="button"
                  onClick={() => setShowMarkSchemeInPractice((v) => !v)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-semibold transition-colors ${
                    showMarkSchemeInPractice
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700/60 text-emerald-700 dark:text-emerald-300'
                      : 'bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {showMarkSchemeInPractice ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showMarkSchemeInPractice ? 'Hide Mark Scheme' : 'Reveal Mark Scheme'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Question Image Canvas */}
          <div className="flex-1 overflow-hidden relative">
            <ImageCanvas
              src={resolveQuestionImageUrl(activeQuestion)}
              title={`Question ${qNumDisplay}`}
              badgeText={`${activeQuestion.marks}m`}
              badgeColor={subjectTheme.badgeColor}
              activeSubject={subject}
              enableAnnotation={true}
              questionId={activeQuestion.id}
            />
          </div>

          {/* Interactive MCQ Answer Bar */}
          {isActiveMcq && (
            <div className="p-3 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[var(--ink-muted)] uppercase tracking-wider">
                  Select Answer:
                </span>
                <div className="flex items-center gap-1.5">
                  {(['A', 'B', 'C', 'D'] as const).map((choice) => {
                    const isSelected = localAnswers[activeQuestion.id] === choice;
                    const isCorrect = isExamSubmitted && officialAnswer === choice;
                    const isWrong = isExamSubmitted && isSelected && !isCorrect;

                    return (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => handleSelectMcq(choice)}
                        className={`w-9 h-9 rounded-md font-bold font-mono text-sm border transition-colors ${
                          isCorrect
                            ? 'bg-emerald-700 dark:bg-emerald-600 text-white border-emerald-600'
                            : isWrong
                            ? 'bg-rose-600 text-white border-rose-500'
                            : isSelected
                            ? 'bg-[var(--action-primary-bg)] text-[var(--action-primary-fg)] border-[var(--action-primary-bg)]'
                            : 'bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                        }`}
                      >
                        {choice}
                      </button>
                    );
                  })}
                </div>
              </div>

              {officialAnswer && (sittingMode === 'practice' || isExamSubmitted) && (
                <div className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  Answer: {officialAnswer}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Companion Mark Scheme */}
        {(showMarkSchemeInPractice || isExamSubmitted) && (
          <div className="flex-1 min-w-0 min-h-[420px] xl:min-h-0 flex flex-col xl:h-full overflow-hidden bg-[var(--bg-paper)] xl:border-l border-[var(--border-hairline)]">
            <div className="h-11 px-4 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0 text-xs">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400 font-mono flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Mark Scheme · Q{qNumDisplay}
              </span>

              {/* Self-Scoring / Grading Buttons */}
              <div className="flex items-center gap-1">
                <span className="text-[var(--ink-muted)] text-[11px] mr-1">Grade:</span>
                {Array.from(
                  new Set([0, Math.ceil((activeQuestion.marks || 1) / 2), activeQuestion.marks || 1])
                ).map((pts) => {
                  const isAwarded = studentScores[activeQuestion.id] === pts;
                  return (
                    <button
                      key={pts}
                      type="button"
                      onClick={() => {
                        setStudentScores((prev) => ({ ...prev, [activeQuestion.id]: pts }));
                        if (pts === activeQuestion.marks) setQuestionStatus(activeQuestion.id, 'mastered');
                        else if (pts === 0) setQuestionStatus(activeQuestion.id, 'review');
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold border transition-colors ${
                        isAwarded
                          ? 'bg-emerald-700 dark:bg-emerald-600 text-white border-emerald-600'
                          : 'bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {pts}m
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 overflow-hidden relative">
              <ImageCanvas
                src={resolveMarkSchemeImageUrl(activeQuestion)}
                title={`Mark Scheme: Q${qNumDisplay}`}
                badgeText="Answers"
                badgeColor="emerald"
                activeSubject={subject}
                placeholderTitle="Mark scheme unavailable"
                placeholderMessage="The mark scheme isn't available for this question."
              />
            </div>
          </div>
        )}
      </main>

      {/* Bottom Paging Toolbar */}
      <footer className="h-12 px-4 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] flex items-center justify-between shrink-0 text-xs z-20">
        <button
          type="button"
          disabled={currentIndex <= 0}
          onClick={() => {
            setCurrentIndex((i) => Math.max(0, i - 1));
            setShowMarkSchemeInPractice(false);
          }}
          className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-primary)] font-semibold disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>

        <div className="flex items-center gap-3">
          <span className="font-mono text-[var(--ink-muted)] text-xs tabular-nums">
            {currentIndex + 1} / {questions.length} Questions
          </span>
          {isExamSubmitted && (
            <span className="px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60 font-semibold font-mono tabular-nums">
              Score: {earnedMarks} / {totalMarks} ({Math.round((earnedMarks / (totalMarks || 1)) * 100)}%)
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={currentIndex >= questions.length - 1}
          onClick={() => {
            setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
            setShowMarkSchemeInPractice(false);
          }}
          className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-primary)] font-semibold disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <span>Next</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </footer>

      {/* Submission Confirmation Modal */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50">
          <div
            className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg p-6 space-y-4"
            style={{ boxShadow: 'var(--shadow-popover)' }}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/60 flex items-center justify-center text-amber-700 dark:text-amber-300">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-editorial text-base font-semibold text-[var(--ink-primary)]">Submit Examination?</h3>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Are you ready to finish? Time remaining: {formatTime(secondsRemaining)}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] space-y-1.5 text-xs text-[var(--ink-secondary)]">
              <div className="flex justify-between">
                <span>Total Questions:</span>
                <span className="font-mono font-bold text-[var(--ink-primary)]">{questions.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Questions Attempted:</span>
                <span className={`font-mono font-bold ${subjectTheme.textClass}`}>
                  {Object.keys(localAnswers).length} of {questions.length}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Flagged for Review:</span>
                <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{flaggedQuestions.size}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="px-4 py-2 rounded-md bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] font-semibold text-xs transition-colors"
              >
                Keep Working
              </button>
              <button
                type="button"
                onClick={handleFinalSubmit}
                className="px-5 py-2 rounded-md bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-semibold text-xs transition-colors"
              >
                Yes, Submit Exam
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit Confirmation Modal (replaces native window.confirm on Escape) */}
      {showExitConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Exit Mock Exam Confirmation"
          className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-slate-950/50"
          onClick={() => setShowExitConfirm(false)}
        >
          <div
            className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg p-6 space-y-4"
            style={{ boxShadow: 'var(--shadow-popover)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-700/60 flex items-center justify-center text-rose-700 dark:text-rose-300">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-editorial text-base font-semibold text-[var(--ink-primary)]">
                  Exit Mock Exam Room?
                </h3>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Your current timer and unsubmitted exam session will end.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="px-4 py-2 rounded-md bg-[var(--bg-inset)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] font-semibold text-xs transition-colors"
              >
                Keep Working
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitConfirm(false);
                  onClose();
                }}
                className="px-5 py-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors"
              >
                Exit Exam Room
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Exam Final Grade Report Overlay (dismissible) */}
      {isExamSubmitted && showResultBanner && (
        <div
          className="absolute top-16 right-4 sm:right-6 z-30 w-72 rounded-lg bg-[var(--bg-surface)] border border-emerald-400 dark:border-emerald-700/60 p-4"
          style={{ boxShadow: 'var(--shadow-popover)' }}
        >
          <div className="flex items-center justify-between pb-2 border-b border-[var(--border-hairline)]">
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              Mock Result
            </span>
            <button
              type="button"
              onClick={() => setShowResultBanner(false)}
              aria-label="Dismiss result summary"
              className="p-0.5 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="py-3 text-center">
            <div className="text-2xl font-bold text-[var(--ink-primary)] font-mono tabular-nums">
              {earnedMarks} / {totalMarks}
            </div>
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mt-0.5">
              {calcGrade(earnedMarks, totalMarks)} ({Math.round((earnedMarks / (totalMarks || 1)) * 100)}%)
            </div>
          </div>
          <p className="text-[11px] text-[var(--ink-muted)] text-center leading-snug">
            Review each question alongside its mark scheme and self-grade written answers.
          </p>
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
