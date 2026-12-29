import React, { useState, useMemo } from 'react';
import { Copy, Check, AlertTriangle, Calculator } from 'lucide-react';
import {
  MathFormulaItem,
  PURE_MATH_FORMULAE,
  MECHANICS_FORMULAE,
  STATISTICS_FORMULAE,
  NORMAL_TABLE_5COL,
  NORMAL_PERCENTAGE_POINTS,
  calculatePhi,
} from '../../constants/referenceData';
import { MathFormula } from '../MathFormula';

export type MathTab = 'pure' | 'mechanics' | 'statistics';
export type MathFilter = 'all' | 'in_booklet' | 'must_memorise';

interface MathReferenceProps {
  mathTab: MathTab;
  mathFilter: MathFilter;
  onChangeMathFilter: (filter: MathFilter) => void;
  searchQuery: string;
  copiedId: string | null;
  onCopy: (text: string, id: string) => void;
}

const stripLatex = (str: string) =>
  str
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}\^_$]/g, ' ')
    .toLowerCase();

export const MathReference: React.FC<MathReferenceProps> = ({
  mathTab,
  mathFilter,
  onChangeMathFilter,
  searchQuery,
  copiedId,
  onCopy,
}) => {
  const [zLookup, setZLookup] = useState<string>('');
  const [showPhiTable, setShowPhiTable] = useState<boolean>(true);
  const query = searchQuery.trim().toLowerCase();

  const matchFormulaItem = (item: MathFormulaItem) => {
    if (!query) return true;
    const cleanLatex = stripLatex(item.latex);
    return (
      item.title.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query) ||
      item.unit.toLowerCase().includes(query) ||
      cleanLatex.includes(query) ||
      item.latex.toLowerCase().includes(query) ||
      Boolean(
        item.description &&
          (item.description.toLowerCase().includes(query) ||
            stripLatex(item.description).includes(query))
      )
    );
  };

  const filteredPureMath = useMemo(() => {
    let items = PURE_MATH_FORMULAE;
    if (mathFilter === 'in_booklet') items = items.filter((item) => item.inBooklet);
    else if (mathFilter === 'must_memorise') items = items.filter((item) => !item.inBooklet);
    return items.filter(matchFormulaItem);
  }, [query, mathFilter]);

  const filteredMechanics = useMemo(() => {
    let items = MECHANICS_FORMULAE;
    if (mathFilter === 'in_booklet') items = items.filter((item) => item.inBooklet);
    else if (mathFilter === 'must_memorise') items = items.filter((item) => !item.inBooklet);
    return items.filter(matchFormulaItem);
  }, [query, mathFilter]);

  const filteredStatistics = useMemo(() => {
    let items = STATISTICS_FORMULAE;
    if (mathFilter === 'in_booklet') items = items.filter((item) => item.inBooklet);
    else if (mathFilter === 'must_memorise') items = items.filter((item) => !item.inBooklet);
    return items.filter(matchFormulaItem);
  }, [query, mathFilter]);

  const groupedPureMath = useMemo(() => {
    const groups: Record<string, typeof PURE_MATH_FORMULAE> = {};
    for (const item of filteredPureMath) {
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push(item);
    }
    return groups;
  }, [filteredPureMath]);

  const groupedMechanics = useMemo(() => {
    const groups: Record<string, typeof MECHANICS_FORMULAE> = {};
    for (const item of filteredMechanics) {
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push(item);
    }
    return groups;
  }, [filteredMechanics]);

  const groupedStatistics = useMemo(() => {
    const groups: Record<string, typeof STATISTICS_FORMULAE> = {};
    for (const item of filteredStatistics) {
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push(item);
    }
    return groups;
  }, [filteredStatistics]);

  const parsedZ = useMemo(() => {
    if (!zLookup.trim()) return null;
    const val = parseFloat(zLookup.trim());
    return isNaN(val) ? null : val;
  }, [zLookup]);

  const renderMathFormulaCard = (item: MathFormulaItem) => {
    const isCopied = copiedId === item.id;
    const isLongFormula = item.latex.length > 42;

    if (isLongFormula) {
      return (
        <div
          key={item.id}
          className="p-3 flex flex-col gap-2 group hover:bg-[var(--bg-inset)] transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums font-bold bg-[var(--bg-inset)] text-[var(--ink-secondary)] border border-[var(--border-hairline)] shrink-0">
                {item.unit}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold tracking-wide shrink-0 ${
                  item.inBooklet
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50'
                    : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50'
                }`}
              >
                {item.inBooklet ? 'IN BOOKLET' : 'MUST MEMORISE'}
              </span>
              <span className="text-xs font-semibold text-[var(--ink-primary)] leading-snug">
                {item.title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onCopy(item.latex, item.id)}
              aria-label={`Copy LaTeX for ${item.title}`}
              className="p-1.5 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[#7E22CE] dark:hover:text-[#C084FC] opacity-60 group-hover:opacity-100 transition-colors shrink-0"
              title="Copy LaTeX formula"
            >
              {isCopied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="w-full overflow-x-auto px-3 py-2 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--ink-primary)] flex items-center min-h-[38px]">
            <MathFormula latex={item.latex} className="text-xs sm:text-[13px] whitespace-nowrap" />
          </div>

          {item.description && (
            <div className="text-[11px] text-[var(--ink-secondary)] italic">
              {item.description.includes('\\') ? (
                <MathFormula latex={item.description} className="text-[11px]" />
              ) : (
                item.description
              )}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        key={item.id}
        className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 group hover:bg-[var(--bg-inset)] transition-colors"
      >
        <div className="sm:max-w-[44%] min-w-[140px] space-y-1 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums font-bold bg-[var(--bg-inset)] text-[var(--ink-secondary)] border border-[var(--border-hairline)] shrink-0">
              {item.unit}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold tracking-wide shrink-0 ${
                item.inBooklet
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50'
                  : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50'
              }`}
            >
              {item.inBooklet ? 'IN BOOKLET' : 'MUST MEMORISE'}
            </span>
          </div>
          <div className="text-xs font-semibold text-[var(--ink-primary)] leading-snug">
            {item.title}
          </div>
          {item.description && (
            <div className="text-[11px] text-[var(--ink-secondary)] italic">
              {item.description.includes('\\') ? (
                <MathFormula latex={item.description} className="text-[11px]" />
              ) : (
                item.description
              )}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-2 flex-1 min-w-0 max-w-full">
          <div className="overflow-x-auto max-w-full px-2.5 py-1.5 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--ink-primary)] flex items-center min-h-[36px]">
            <MathFormula latex={item.latex} className="text-xs sm:text-sm whitespace-nowrap" />
          </div>
          <button
            type="button"
            onClick={() => onCopy(item.latex, item.id)}
            className="p-1.5 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[#7E22CE] dark:hover:text-[#C084FC] opacity-60 group-hover:opacity-100 transition-colors shrink-0"
            title="Copy LaTeX formula"
          >
            {isCopied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    );
  };

  if (mathTab === 'pure') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] pb-1">
          <span>Pure Mathematics (Units P1–P4)</span>
          <span className="font-mono tabular-nums">{filteredPureMath.length} formulae</span>
        </div>
        {filteredPureMath.length === 0 ? (
          <div className="text-center py-12 rounded-lg border border-dashed border-[var(--border-hairline)] p-6 space-y-1.5">
            <p className="text-xs font-semibold text-[var(--ink-secondary)]">
              No formulae found for this filter
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">
              Try switching between &quot;All Formulae&quot;, &quot;In Yellow Booklet&quot;, or &quot;Must Memorise&quot;
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {Object.entries(groupedPureMath).map(([category, items]) => (
              <div
                key={category}
                className="rounded-lg border border-[var(--border-hairline)] overflow-hidden bg-[var(--bg-surface)]"
              >
                <div className="bg-[var(--bg-inset)] px-3.5 py-2 border-b border-[var(--border-hairline)] flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-[var(--ink-primary)] uppercase tracking-[0.06em]">
                    {category}
                  </h4>
                  <span className="text-[10px] font-mono font-medium text-[var(--ink-muted)] tabular-nums">
                    {items.length} {items.length === 1 ? 'formula' : 'formulae'}
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {items.map(renderMathFormulaCard)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (mathTab === 'mechanics') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] pb-1">
          <span>Mechanics (Unit M1)</span>
          <span className="font-mono tabular-nums">{filteredMechanics.length} formulae</span>
        </div>

        {mathFilter === 'in_booklet' && (
          <div className="rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wide">
                  Official Notice: No Formula Sheet for Mechanics 1 (M1)
                </h4>
                <p className="text-xs text-amber-800 dark:text-amber-300/90 leading-relaxed">
                  The official Pearson Edexcel Yellow Booklet (Issue 2) provides <strong>no formulae</strong> for Mechanics 1. All kinematic (SUVAT), dynamic (Newton&apos;s laws, friction), momentum, impulse, moments, and vector equations are expected to be known and must be memorised.
                </p>
              </div>
            </div>
            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() => onChangeMathFilter('must_memorise')}
                className="px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
              >
                Show M1 Must-Memorise Formulae ({MECHANICS_FORMULAE.length})
              </button>
            </div>
          </div>
        )}

        {filteredMechanics.length > 0 && (
          <div className="space-y-3">
            {Object.entries(groupedMechanics).map(([category, items]) => (
              <div
                key={category}
                className="rounded-lg border border-[var(--border-hairline)] overflow-hidden bg-[var(--bg-surface)]"
              >
                <div className="bg-[var(--bg-inset)] px-3.5 py-2 border-b border-[var(--border-hairline)] flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-[var(--ink-primary)] uppercase tracking-[0.06em]">
                    {category}
                  </h4>
                  <span className="text-[10px] font-mono font-medium text-[var(--ink-muted)] tabular-nums">
                    {items.length} {items.length === 1 ? 'formula' : 'formulae'}
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {items.map(renderMathFormulaCard)}
                </div>
              </div>
            ))}
          </div>
        )}

        {filteredMechanics.length === 0 && mathFilter !== 'in_booklet' && (
          <div className="text-center py-12 rounded-lg border border-dashed border-[var(--border-hairline)] p-6 space-y-1.5">
            <p className="text-xs font-semibold text-[var(--ink-secondary)]">
              No formulae found for this filter
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] pb-1">
        <span>Statistics (Unit S1)</span>
        <span className="font-mono tabular-nums">{filteredStatistics.length} formulae &amp; tables</span>
      </div>

      {filteredStatistics.length > 0 && (
        <div className="space-y-3">
          {Object.entries(groupedStatistics).map(([category, items]) => (
            <div
              key={category}
              className="rounded-lg border border-[var(--border-hairline)] overflow-hidden bg-[var(--bg-surface)]"
            >
              <div className="bg-[var(--bg-inset)] px-3.5 py-2 border-b border-[var(--border-hairline)] flex items-center justify-between">
                <h4 className="text-xs font-semibold text-[var(--ink-primary)] uppercase tracking-[0.06em]">
                  {category}
                </h4>
                <span className="text-[10px] font-mono font-medium text-[var(--ink-muted)] tabular-nums">
                  {items.length} {items.length === 1 ? 'formula' : 'formulae'}
                </span>
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {items.map(renderMathFormulaCard)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Table 1: Standard Normal Cumulative Distribution Function Phi(z) */}
      {(mathFilter === 'all' || mathFilter === 'in_booklet') && (
        <div className="rounded-lg border border-[#E9D5FF] dark:border-[rgba(192,132,252,0.35)] overflow-hidden bg-[var(--bg-surface)]">
          <div className="bg-[#FAF5FF] dark:bg-[rgba(168,85,247,0.16)] px-3.5 py-2.5 border-b border-[#E9D5FF] dark:border-[rgba(192,132,252,0.28)] flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <h4 className="text-xs font-semibold text-[#7E22CE] dark:text-[#C084FC] uppercase tracking-[0.06em]">
                  Table 1: Standard Normal Distribution Φ(z)
                </h4>
                <span className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50">
                  IN BOOKLET
                </span>
              </div>
              <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                Cumulative probability <span className="font-mono font-semibold text-[var(--ink-secondary)]">Φ(z) = P(Z &le; z)</span> for{' '}
                <span className="font-mono">Z ~ N(0, 1)</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPhiTable(!showPhiTable)}
              className="px-2.5 py-1 rounded-md bg-[var(--bg-surface)] text-[#7E22CE] dark:text-[#C084FC] hover:bg-[var(--bg-inset)] border border-[#E9D5FF] dark:border-[rgba(192,132,252,0.35)] text-[11px] font-semibold transition-colors"
            >
              {showPhiTable ? 'Collapse Table' : 'Expand Table'}
            </button>
          </div>

          {/* Interactive z Search / Lookup Box */}
          <div className="p-3 bg-[var(--bg-inset)] border-b border-[var(--border-hairline)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                <Calculator className="w-3.5 h-3.5 text-[#7E22CE] dark:text-[#C084FC]" />
                <span>Interactive z Lookup</span>
              </div>
              <span className="text-[10px] text-[var(--ink-muted)] font-mono">Instant CDF probability</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-[var(--ink-muted)] font-bold">
                  z =
                </span>
                <input
                  type="number"
                  step="0.01"
                  placeholder="Enter z value (e.g. 1.96, 0.5, 2.33, -1.5)"
                  value={zLookup}
                  onChange={(e) => setZLookup(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-md text-xs font-mono tabular-nums text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[#7E22CE] dark:focus:border-[#C084FC]"
                />
              </div>
              {zLookup && (
                <button
                  type="button"
                  onClick={() => setZLookup('')}
                  className="px-2.5 py-1.5 rounded-md text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  Clear
                </button>
              )}
            </div>

            {parsedZ !== null && !isNaN(parsedZ) && (
              <div className="p-2.5 rounded-md bg-[var(--bg-surface)] border border-[#E9D5FF] dark:border-[rgba(192,132,252,0.35)] grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-[10px] text-[var(--ink-muted)] block font-medium">
                    Φ(z) = P(Z &le; {parsedZ})
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#7E22CE] dark:text-[#C084FC] text-sm">
                    {calculatePhi(parsedZ).toFixed(4)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--ink-muted)] block font-medium">
                    P(Z &gt; {parsedZ}) = 1 &minus; Φ(z)
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[var(--ink-primary)] text-sm">
                    {(1 - calculatePhi(parsedZ)).toFixed(4)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--ink-muted)] block font-medium">
                    Central: P(&minus;|z| &le; Z &le; |z|)
                  </span>
                  <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 text-sm">
                    {(2 * calculatePhi(Math.abs(parsedZ)) - 1).toFixed(4)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 5-Column-Pair Table (Page 16 Yellow Booklet) */}
          {showPhiTable && (
            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-center text-xs border-collapse tabular-nums font-mono">
                <thead className="bg-[var(--bg-inset)] text-[10.5px] text-[var(--ink-secondary)] font-bold sticky top-0 z-10">
                  <tr className="border-b border-[var(--border-hairline)]">
                    <th
                      colSpan={2}
                      className="py-1 px-1 border-r border-[var(--border-hairline)] text-[#7E22CE] dark:text-[#C084FC]"
                    >
                      0.00 – 0.49
                    </th>
                    <th
                      colSpan={2}
                      className="py-1 px-1 border-r border-[var(--border-hairline)] text-[#7E22CE] dark:text-[#C084FC]"
                    >
                      0.50 – 0.99
                    </th>
                    <th
                      colSpan={2}
                      className="py-1 px-1 border-r border-[var(--border-hairline)] text-[#7E22CE] dark:text-[#C084FC]"
                    >
                      1.00 – 1.49
                    </th>
                    <th
                      colSpan={2}
                      className="py-1 px-1 border-r border-[var(--border-hairline)] text-[#7E22CE] dark:text-[#C084FC]"
                    >
                      1.50 – 1.99
                    </th>
                    <th colSpan={2} className="py-1 px-1 text-[#7E22CE] dark:text-[#C084FC]">
                      2.00 – 4.00
                    </th>
                  </tr>
                  <tr className="border-b border-[var(--border-hairline)] font-mono text-[10px] text-[var(--ink-muted)] bg-[var(--bg-subtle)]">
                    <th className="py-0.5 px-1 w-[8%]">z</th>
                    <th className="py-0.5 px-1 w-[12%] border-r border-[var(--border-hairline)]">
                      Φ(z)
                    </th>
                    <th className="py-0.5 px-1 w-[8%]">z</th>
                    <th className="py-0.5 px-1 w-[12%] border-r border-[var(--border-hairline)]">
                      Φ(z)
                    </th>
                    <th className="py-0.5 px-1 w-[8%]">z</th>
                    <th className="py-0.5 px-1 w-[12%] border-r border-[var(--border-hairline)]">
                      Φ(z)
                    </th>
                    <th className="py-0.5 px-1 w-[8%]">z</th>
                    <th className="py-0.5 px-1 w-[12%] border-r border-[var(--border-hairline)]">
                      Φ(z)
                    </th>
                    <th className="py-0.5 px-1 w-[8%]">z</th>
                    <th className="py-0.5 px-1 w-[12%]">Φ(z)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] font-mono text-[11px]">
                  {NORMAL_TABLE_5COL.map((row, rowIdx) => {
                    const targetZStr =
                      parsedZ !== null ? (Math.round(parsedZ * 100) / 100).toFixed(2) : null;
                    const isM1 = targetZStr !== null && row.c1.z === targetZStr;
                    const isM2 = targetZStr !== null && row.c2.z === targetZStr;
                    const isM3 = targetZStr !== null && row.c3.z === targetZStr;
                    const isM4 = targetZStr !== null && row.c4.z === targetZStr;
                    const isM5 = targetZStr !== null && row.c5.z === targetZStr;

                    return (
                      <tr
                        key={rowIdx}
                        className="hover:bg-[var(--bg-inset)] transition-colors"
                      >
                        <td
                          className={`py-0.5 px-1 text-[var(--ink-muted)] bg-[var(--bg-inset)] font-medium ${
                            isM1 ? 'bg-[#7E22CE] dark:bg-[#9333EA] text-white font-bold' : ''
                          }`}
                        >
                          {row.c1.z}
                        </td>
                        <td
                          className={`py-0.5 px-1 border-r border-[var(--border-hairline)] font-semibold text-[var(--ink-primary)] ${
                            isM1
                              ? 'bg-[#FAF5FF] dark:bg-[rgba(168,85,247,0.25)] text-[#7E22CE] dark:text-[#C084FC] font-bold'
                              : ''
                          }`}
                        >
                          {row.c1.phi}
                        </td>

                        <td
                          className={`py-0.5 px-1 text-[var(--ink-muted)] bg-[var(--bg-inset)] font-medium ${
                            isM2 ? 'bg-[#7E22CE] dark:bg-[#9333EA] text-white font-bold' : ''
                          }`}
                        >
                          {row.c2.z}
                        </td>
                        <td
                          className={`py-0.5 px-1 border-r border-[var(--border-hairline)] font-semibold text-[var(--ink-primary)] ${
                            isM2
                              ? 'bg-[#FAF5FF] dark:bg-[rgba(168,85,247,0.25)] text-[#7E22CE] dark:text-[#C084FC] font-bold'
                              : ''
                          }`}
                        >
                          {row.c2.phi}
                        </td>

                        <td
                          className={`py-0.5 px-1 text-[var(--ink-muted)] bg-[var(--bg-inset)] font-medium ${
                            isM3 ? 'bg-[#7E22CE] dark:bg-[#9333EA] text-white font-bold' : ''
                          }`}
                        >
                          {row.c3.z}
                        </td>
                        <td
                          className={`py-0.5 px-1 border-r border-[var(--border-hairline)] font-semibold text-[var(--ink-primary)] ${
                            isM3
                              ? 'bg-[#FAF5FF] dark:bg-[rgba(168,85,247,0.25)] text-[#7E22CE] dark:text-[#C084FC] font-bold'
                              : ''
                          }`}
                        >
                          {row.c3.phi}
                        </td>

                        <td
                          className={`py-0.5 px-1 text-[var(--ink-muted)] bg-[var(--bg-inset)] font-medium ${
                            isM4 ? 'bg-[#7E22CE] dark:bg-[#9333EA] text-white font-bold' : ''
                          }`}
                        >
                          {row.c4.z}
                        </td>
                        <td
                          className={`py-0.5 px-1 border-r border-[var(--border-hairline)] font-semibold text-[var(--ink-primary)] ${
                            isM4
                              ? 'bg-[#FAF5FF] dark:bg-[rgba(168,85,247,0.25)] text-[#7E22CE] dark:text-[#C084FC] font-bold'
                              : ''
                          }`}
                        >
                          {row.c4.phi}
                        </td>

                        <td
                          className={`py-0.5 px-1 text-[var(--ink-muted)] bg-[var(--bg-inset)] font-medium ${
                            isM5 ? 'bg-[#7E22CE] dark:bg-[#9333EA] text-white font-bold' : ''
                          }`}
                        >
                          {row.c5.z}
                        </td>
                        <td
                          className={`py-0.5 px-1 font-semibold text-[var(--ink-primary)] ${
                            isM5
                              ? 'bg-[#FAF5FF] dark:bg-[rgba(168,85,247,0.25)] text-[#7E22CE] dark:text-[#C084FC] font-bold'
                              : ''
                          }`}
                        >
                          {row.c5.phi}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Table 2: Percentage Points of the Normal Distribution */}
      {(mathFilter === 'all' || mathFilter === 'in_booklet') && (
        <div className="rounded-lg border border-[#E9D5FF] dark:border-[rgba(192,132,252,0.35)] overflow-hidden bg-[var(--bg-surface)]">
          <div className="bg-[#FAF5FF] dark:bg-[rgba(168,85,247,0.16)] px-3.5 py-2.5 border-b border-[#E9D5FF] dark:border-[rgba(192,132,252,0.28)] flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <h4 className="text-xs font-semibold text-[#7E22CE] dark:text-[#C084FC] uppercase tracking-[0.06em]">
                  Table 2: Normal Distribution Percentage Points
                </h4>
                <span className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50">
                  IN BOOKLET
                </span>
              </div>
              <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                Critical values of <span className="font-mono font-semibold text-[var(--ink-secondary)]">z</span> such that{' '}
                <span className="font-mono">P(Z &gt; z) = p</span>
              </p>
            </div>
            <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[#7E22CE] dark:text-[#C084FC] border border-[#E9D5FF] dark:border-[rgba(192,132,252,0.35)]">
              Standard N(0, 1)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-inset)] text-[10.5px] text-[var(--ink-muted)] uppercase font-semibold border-b border-[var(--border-hairline)]">
                <tr>
                  <th className="px-3 py-2">p = P(Z &gt; z)</th>
                  <th className="px-3 py-2 border-r border-[var(--border-hairline)]">
                    z (Critical)
                  </th>
                  <th className="px-3 py-2">p = P(Z &gt; z)</th>
                  <th className="px-3 py-2">z (Critical)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] font-mono text-[11px]">
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                  const p1 = NORMAL_PERCENTAGE_POINTS[idx];
                  const p2 = NORMAL_PERCENTAGE_POINTS[idx + 6];
                  const id1 = `norm-pt-${idx}`;
                  const id2 = `norm-pt-${idx + 6}`;
                  const isCopied1 = copiedId === id1;
                  const isCopied2 = copiedId === id2;
                  return (
                    <tr
                      key={idx}
                      className="hover:bg-[var(--bg-inset)] transition-colors"
                    >
                      <td className="px-3 py-1.5 font-semibold text-[var(--ink-secondary)]">
                        {p1.p}
                      </td>
                      <td className="px-3 py-1.5 border-r border-[var(--border-hairline)]">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-bold text-[#7E22CE] dark:text-[#C084FC]">
                            {p1.z}
                          </span>
                          <button
                            type="button"
                            onClick={() => onCopy(`z = ${p1.z} (p = ${p1.p})`, id1)}
                            className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[#7E22CE] dark:hover:text-[#C084FC] transition-colors"
                            title="Copy value"
                          >
                            {isCopied1 ? (
                              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-1.5 font-semibold text-[var(--ink-secondary)]">
                        {p2.p}
                      </td>
                      <td className="px-3 py-1.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-bold text-[#7E22CE] dark:text-[#C084FC]">
                            {p2.z}
                          </span>
                          <button
                            type="button"
                            onClick={() => onCopy(`z = ${p2.z} (p = ${p2.p})`, id2)}
                            className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[#7E22CE] dark:hover:text-[#C084FC] transition-colors"
                            title="Copy value"
                          >
                            {isCopied2 ? (
                              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
