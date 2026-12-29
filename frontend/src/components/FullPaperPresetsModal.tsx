import React from 'react';
import { createPortal } from 'react-dom';
import { X, Award, Clock, Compass } from 'lucide-react';
import { MockExamPreset } from '../types';

interface FullPaperPresetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  presets: MockExamPreset[];
  selectedPresetId: string | null;
  onApplyPreset: (preset: MockExamPreset) => void;
  accentClasses: {
    primary: string;
    text: string;
    bg: string;
    bgLight: string;
    border: string;
    gradient: string;
  };
}

export const FullPaperPresetsModal: React.FC<FullPaperPresetsModalProps> = ({
  isOpen,
  onClose,
  presets,
  selectedPresetId,
  onApplyPreset,
  accentClasses,
}) => {
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Official Pearson Edexcel IAL Presets"
      onClick={onClose}
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-slate-950/50"
    >
      <div
        className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg max-w-xl w-full p-5 sm:p-6 relative overflow-hidden"
        style={{ boxShadow: 'var(--shadow-popover)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="h-[2px] w-full absolute top-0 left-0 right-0"
          style={{ backgroundColor: 'var(--subject-accent)' }}
        />

        {/* Modal Header */}
        <div className="flex items-start justify-between pb-4 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-md border ${accentClasses.bgLight} ${accentClasses.text} ${accentClasses.border}`}>
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-editorial text-lg font-semibold text-[var(--ink-primary)] flex items-center gap-2 flex-wrap">
                Official Pearson Edexcel IAL Presets
                <span className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded border ${accentClasses.bgLight} ${accentClasses.text} ${accentClasses.border}`}>
                  Full Unit Papers
                </span>
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Generate complete unit paper simulations calibrated to official Edexcel IAL mark totals and time allocations.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close presets modal"
            className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Presets Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-4 max-h-[60vh] overflow-y-auto">
          {presets.map((preset) => {
            const isSelected = selectedPresetId === preset.id;
            return (
              <button
                type="button"
                key={preset.id}
                onClick={() => {
                  onApplyPreset(preset);
                  onClose();
                }}
                className={`group p-3.5 rounded-lg border text-left cursor-pointer transition-colors ${
                  isSelected
                    ? `${accentClasses.bgLight} ${accentClasses.border}`
                    : 'bg-[var(--bg-inset)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className={`text-xs font-semibold ${isSelected ? accentClasses.text : 'text-[var(--ink-primary)]'}`}>
                    {preset.label}
                  </span>
                  <span className="text-xs font-mono font-semibold px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-primary)] tabular-nums">
                    {preset.targetMarks}m
                  </span>
                </div>

                <p className="text-[11px] text-[var(--ink-muted)] line-clamp-2 mb-2.5">
                  {preset.description}
                </p>

                <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)] pt-2 border-t border-[var(--border-hairline)]">
                  <span className="flex items-center gap-1 font-mono tabular-nums">
                    <Clock className="w-3 h-3 text-[var(--ink-muted)]" />
                    {preset.durationLabel}
                  </span>
                  <span className="font-semibold text-[var(--ink-secondary)]">
                    {preset.tier}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Modal Footer Note */}
        <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs text-[var(--ink-muted)]">
          <span className="flex items-center gap-1.5">
            <Compass className={`w-3.5 h-3.5 ${accentClasses.text}`} />
            Randomizes authentic questions while preserving unit topic distribution.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-inset)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--border-strong)] text-xs font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
