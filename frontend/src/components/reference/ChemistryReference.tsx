import React, { useMemo } from 'react';
import { Copy, Check } from 'lucide-react';
import {
  CHEMISTRY_CONSTANTS,
  CHEMISTRY_KEY_EQUATIONS,
  CHEMISTRY_INDICATORS,
  IR_SPECTROSCOPY_DATA,
  PROTON_NMR_SHIFTS,
  CARBON_NMR_SHIFTS,
  ELECTRODE_POTENTIALS,
} from '../../constants/referenceData';
import { MathFormula } from '../MathFormula';
import { PeriodicTableInteractive, PeriodicTableView } from './PeriodicTableInteractive';

export type ChemistryTab = 'periodic_table' | 'constants_indicators' | 'spectroscopy' | 'redox';

interface ChemistryReferenceProps {
  chemistryTab: ChemistryTab;
  searchQuery: string;
  periodicView: PeriodicTableView;
  onChangePeriodicView: (view: PeriodicTableView) => void;
  copiedId: string | null;
  onCopy: (text: string, id: string) => void;
}

const groupByTopic = <T extends { topic: string }>(items: T[]) => {
  const groups: Record<string, T[]> = {};
  for (const item of items) {
    if (!groups[item.topic]) {
      groups[item.topic] = [];
    }
    groups[item.topic].push(item);
  }
  return groups;
};

export const ChemistryReference: React.FC<ChemistryReferenceProps> = ({
  chemistryTab,
  searchQuery,
  periodicView,
  onChangePeriodicView,
  copiedId,
  onCopy,
}) => {
  const query = searchQuery.trim().toLowerCase();

  const filteredChemConstants = useMemo(() => {
    if (!query) return CHEMISTRY_CONSTANTS;
    return CHEMISTRY_CONSTANTS.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        c.symbol.toLowerCase().includes(query) ||
        c.value.toLowerCase().includes(query)
    );
  }, [query]);

  const filteredChemEquations = useMemo(() => {
    if (!query) return CHEMISTRY_KEY_EQUATIONS;
    return CHEMISTRY_KEY_EQUATIONS.filter(
      (eq) =>
        eq.title.toLowerCase().includes(query) ||
        eq.formula.toLowerCase().includes(query) ||
        eq.topic.toLowerCase().includes(query)
    );
  }, [query]);

  const filteredIndicators = useMemo(() => {
    if (!query) return CHEMISTRY_INDICATORS;
    return CHEMISTRY_INDICATORS.filter(
      (ind) =>
        ind.name.toLowerCase().includes(query) ||
        ind.phRange.toLowerCase().includes(query) ||
        ind.acidColour.toLowerCase().includes(query) ||
        ind.alkalineColour.toLowerCase().includes(query)
    );
  }, [query]);

  const filteredIr = useMemo(() => {
    if (!query) return IR_SPECTROSCOPY_DATA;
    return IR_SPECTROSCOPY_DATA.filter(
      (item) =>
        item.group.toLowerCase().includes(query) ||
        (item.bond && item.bond.toLowerCase().includes(query)) ||
        item.environment.toLowerCase().includes(query) ||
        item.range.toLowerCase().includes(query)
    );
  }, [query]);

  const filteredProtonNmr = useMemo(() => {
    if (!query) return PROTON_NMR_SHIFTS;
    return PROTON_NMR_SHIFTS.filter(
      (item) =>
        item.structure.toLowerCase().includes(query) ||
        item.shiftRange.toLowerCase().includes(query) ||
        (item.example && item.example.toLowerCase().includes(query))
    );
  }, [query]);

  const filteredCarbonNmr = useMemo(() => {
    if (!query) return CARBON_NMR_SHIFTS;
    return CARBON_NMR_SHIFTS.filter(
      (item) =>
        item.structure.toLowerCase().includes(query) ||
        item.shiftRange.toLowerCase().includes(query)
    );
  }, [query]);

  const filteredRedox = useMemo(() => {
    if (!query) return ELECTRODE_POTENTIALS;
    return ELECTRODE_POTENTIALS.filter(
      (item) =>
        item.equation.toLowerCase().includes(query) ||
        item.potential.toLowerCase().includes(query) ||
        (item.latex && item.latex.toLowerCase().includes(query))
    );
  }, [query]);

  const groupedChemEquations = useMemo(
    () => groupByTopic(filteredChemEquations),
    [filteredChemEquations]
  );

  const groupedIr = useMemo(() => {
    const groups: Record<string, typeof IR_SPECTROSCOPY_DATA> = {};
    for (const item of filteredIr) {
      if (!groups[item.group]) {
        groups[item.group] = [];
      }
      groups[item.group].push(item);
    }
    return groups;
  }, [filteredIr]);

  if (chemistryTab === 'periodic_table') {
    return (
      <PeriodicTableInteractive
        searchQuery={searchQuery}
        periodicView={periodicView}
        onChangeView={onChangePeriodicView}
        copiedId={copiedId}
        onCopy={onCopy}
      />
    );
  }

  if (chemistryTab === 'constants_indicators') {
    return (
      <div className="space-y-4">
        {/* Constants */}
        <div>
          <div className="rounded-lg border border-[var(--border-hairline)] overflow-hidden bg-[var(--bg-surface)] mb-4">
            <div className="bg-[var(--bg-inset)] px-3.5 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h4 className="text-xs font-semibold text-[var(--ink-primary)] uppercase tracking-[0.06em]">
                Physical Constants (Page 100)
              </h4>
              <span className="text-[10px] font-mono font-medium text-[var(--ink-muted)] tabular-nums">
                {filteredChemConstants.length} constants
              </span>
            </div>
            <div className="divide-y divide-[var(--border-hairline)]">
              {filteredChemConstants.map((c, i) => {
                const id = `chem-c-${i}`;
                const isCopied = copiedId === id;
                return (
                  <div
                    key={id}
                    className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 group hover:bg-[var(--bg-inset)] transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[var(--ink-primary)]">
                        {c.name}
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-2 max-w-full overflow-x-auto">
                      <div className="flex items-center justify-end gap-1.5 font-mono text-xs overflow-x-auto max-w-full">
                        <span className="px-1.5 py-0.5 rounded bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[#C2410C] dark:text-[#FB923C]">
                          <MathFormula latex={c.symbolLatex || c.symbol} className="text-xs" />
                        </span>
                        <span className="text-[var(--ink-muted)]">=</span>
                        <span className="font-bold text-[var(--ink-primary)]">{c.value}</span>
                        <span className="text-[var(--ink-muted)] text-[11px]">
                          {c.unit}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onCopy(`${c.symbol} = ${c.value} ${c.unit}`, id)}
                        className="p-1.5 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[#C2410C] dark:hover:text-[#FB923C] opacity-60 group-hover:opacity-100 transition-colors shrink-0"
                        title="Copy"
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
              })}
            </div>
          </div>
        </div>

        {/* Specification Equations */}
        <div>
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] pb-1 mb-2">
            <h4 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Key Specification Equations
            </h4>
            <span className="font-mono tabular-nums">{filteredChemEquations.length} equations</span>
          </div>
          <div className="space-y-3">
            {Object.entries(groupedChemEquations).map(([topic, eqs]) => (
              <div
                key={topic}
                className="rounded-lg border border-[var(--border-hairline)] overflow-hidden bg-[var(--bg-surface)]"
              >
                <div className="bg-[var(--bg-inset)] px-3.5 py-2 border-b border-[var(--border-hairline)] flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-[var(--ink-primary)] uppercase tracking-[0.06em]">
                    {topic}
                  </h4>
                  <span className="text-[10px] font-mono font-medium text-[var(--ink-muted)] tabular-nums">
                    {eqs.length} {eqs.length === 1 ? 'formula' : 'formulae'}
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {eqs.map((eq) => {
                    const isCopied = copiedId === eq.id;
                    return (
                      <div
                        key={eq.id}
                        className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 group hover:bg-[var(--bg-inset)] transition-colors"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-xs font-semibold text-[var(--ink-primary)] leading-snug">
                            {eq.title}
                          </div>
                          {eq.description && (
                            <div className="text-[10.5px] text-[var(--ink-muted)] italic">
                              {eq.description}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-2 max-w-full">
                          <div className="text-right px-2.5 py-1.5 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--ink-primary)] flex items-center justify-center min-h-[36px] overflow-x-auto max-w-full">
                            <MathFormula latex={eq.latex || eq.formula} className="text-xs sm:text-sm" />
                          </div>
                          <button
                            type="button"
                            onClick={() => onCopy(eq.formula, eq.id)}
                            className="p-1.5 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[#C2410C] dark:hover:text-[#FB923C] opacity-60 group-hover:opacity-100 transition-colors shrink-0"
                            title="Copy"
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
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Acid-Base Indicators Table */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)] mb-2">
            Indicators (Page 103 — at 298 K)
          </h4>
          <div className="space-y-1.5">
            {filteredIndicators.map((ind, i) => (
              <div
                key={i}
                className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ink-primary)]">{ind.name}</span>
                  <span className="font-mono text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C]">
                    pK_in = {ind.pKin}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="capitalize font-medium text-[var(--ink-secondary)]">
                    {ind.acidColour}
                  </span>
                  <span className="font-mono font-semibold text-[#C2410C] dark:text-[#FB923C] px-1.5 py-0.5 rounded bg-[#FFF7ED] dark:bg-[rgba(249,115,22,0.16)] border border-[#FED7AA] dark:border-[rgba(251,146,60,0.35)]">
                    pH {ind.phRange}
                  </span>
                  <span className="capitalize font-medium text-[var(--ink-secondary)]">
                    {ind.alkalineColour}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (chemistryTab === 'spectroscopy') {
    return (
      <div className="space-y-4">
        {/* IR Spectroscopy Grouped Table */}
        <div className="rounded-lg border border-[var(--border-hairline)] overflow-hidden bg-[var(--bg-surface)]">
          <div className="bg-[var(--bg-inset)] px-3.5 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h4 className="text-xs font-semibold text-[var(--ink-primary)] uppercase tracking-[0.06em]">
              Infrared Spectroscopy (Page 101)
            </h4>
            <span className="text-[10px] font-mono font-medium text-[var(--ink-muted)] tabular-nums">
              {filteredIr.length} ranges
            </span>
          </div>

          <div className="grid grid-cols-12 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-[11px] font-semibold text-[var(--ink-secondary)] px-3.5 py-2">
            <div className="col-span-7">Group</div>
            <div className="col-span-5 text-right font-mono">Wavenumber range / cm⁻¹</div>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {Object.entries(groupedIr).map(([groupTitle, items]) => (
              <div key={groupTitle}>
                <div className="bg-[var(--bg-inset)] px-3.5 py-1.5 border-y border-[var(--border-hairline)] text-xs font-semibold text-[#C2410C] dark:text-[#FB923C]">
                  {groupTitle}
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {items.map((item, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 items-center px-3.5 py-2 text-xs hover:bg-[var(--bg-inset)] transition-colors"
                    >
                      <div className="col-span-7 font-medium text-[var(--ink-secondary)] pr-2">
                        {item.environment}
                      </div>
                      <div className="col-span-5 text-right font-mono font-semibold text-xs text-[var(--ink-primary)]">
                        {item.range}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 1H NMR Shifts */}
        <div className="rounded-lg border border-[var(--border-hairline)] overflow-hidden bg-[var(--bg-surface)]">
          <div className="bg-[var(--bg-inset)] px-3.5 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <div>
              <h4 className="text-xs font-semibold text-[var(--ink-primary)] uppercase tracking-[0.06em]">
                ¹H NMR Chemical Shifts (Page 102)
              </h4>
              <p className="text-[10px] text-[var(--ink-muted)]">
                δ / ppm relative to tetramethylsilane (TMS = 0.0 ppm)
              </p>
            </div>
            <span className="text-[10px] font-mono font-medium text-[var(--ink-muted)] tabular-nums">
              {filteredProtonNmr.length} ranges
            </span>
          </div>

          <div className="px-3.5 py-1.5 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)]">
            <div className="flex justify-between text-[9px] font-mono text-[var(--ink-muted)] pb-0.5">
              <span>12.0 (Downfield)</span>
              <span>10.0</span>
              <span>8.0</span>
              <span>6.0</span>
              <span>4.0</span>
              <span>2.0</span>
              <span>0.0 ppm (TMS)</span>
            </div>
            <div className="h-1 bg-[var(--border-hairline)] rounded-full w-full" />
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {filteredProtonNmr.map((item, idx) => {
              const min = item.minShift ?? 0;
              const max = item.maxShift ?? 12;
              const leftPct = Math.max(0, Math.min(100, ((12.1 - max) / 12.1) * 100));
              const widthPct = Math.max(2, Math.min(100 - leftPct, ((max - min) / 12.1) * 100));

              return (
                <div
                  key={idx}
                  className="p-3 hover:bg-[var(--bg-inset)] transition-colors space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold font-mono text-xs text-[var(--ink-primary)]">
                        {item.structure}
                      </div>
                      {item.example && (
                        <div className="text-[10.5px] text-[var(--ink-muted)] italic">
                          ({item.example})
                        </div>
                      )}
                    </div>
                    <span className="font-mono font-semibold text-xs text-[#C2410C] dark:text-[#FB923C] bg-[#FFF7ED] dark:bg-[rgba(249,115,22,0.16)] border border-[#FED7AA] dark:border-[rgba(251,146,60,0.35)] px-2 py-0.5 rounded shrink-0">
                      {item.shiftRange}
                    </span>
                  </div>

                  <div className="h-1.5 rounded-full bg-[var(--bg-inset)] relative overflow-hidden border border-[var(--border-hairline)]">
                    <div
                      className="absolute h-full rounded-full bg-[#C2410C] dark:bg-[#FB923C]"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 13C NMR Shifts */}
        <div className="rounded-lg border border-[var(--border-hairline)] overflow-hidden bg-[var(--bg-surface)]">
          <div className="bg-[var(--bg-inset)] px-3.5 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <div>
              <h4 className="text-xs font-semibold text-[var(--ink-primary)] uppercase tracking-[0.06em]">
                ¹³C NMR Chemical Shifts (Page 102)
              </h4>
              <p className="text-[10px] text-[var(--ink-muted)]">
                δ / ppm relative to tetramethylsilane (TMS = 0 ppm)
              </p>
            </div>
            <span className="text-[10px] font-mono font-medium text-[var(--ink-muted)] tabular-nums">
              {filteredCarbonNmr.length} ranges
            </span>
          </div>

          <div className="px-3.5 py-1.5 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)]">
            <div className="flex justify-between text-[9px] font-mono text-[var(--ink-muted)] pb-0.5">
              <span>220 (Downfield)</span>
              <span>180</span>
              <span>140</span>
              <span>100</span>
              <span>60</span>
              <span>20</span>
              <span>0 ppm (TMS)</span>
            </div>
            <div className="h-1 bg-[var(--border-hairline)] rounded-full w-full" />
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {filteredCarbonNmr.map((item, idx) => {
              const min = item.minShift ?? 0;
              const max = item.maxShift ?? 222;
              const leftPct = Math.max(0, Math.min(100, ((225 - max) / 225) * 100));
              const widthPct = Math.max(2, Math.min(100 - leftPct, ((max - min) / 225) * 100));

              return (
                <div
                  key={idx}
                  className="p-3 hover:bg-[var(--bg-inset)] transition-colors space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold font-mono text-xs text-[var(--ink-primary)]">
                        {item.structure}
                      </div>
                      {item.example && (
                        <div className="text-[10.5px] text-[var(--ink-muted)] italic">
                          ({item.example})
                        </div>
                      )}
                    </div>
                    <span className="font-mono font-semibold text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 px-2 py-0.5 rounded shrink-0">
                      {item.shiftRange}
                    </span>
                  </div>

                  <div className="h-1.5 rounded-full bg-[var(--bg-inset)] relative overflow-hidden border border-[var(--border-hairline)]">
                    <div
                      className="absolute h-full rounded-full bg-emerald-600 dark:bg-emerald-400"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] pb-1 border-b border-[var(--border-hairline)]">
        <span className="font-semibold text-[var(--ink-secondary)]">
          Standard Electrode Potentials at 298 K (Page 104)
        </span>
        <span className="font-mono text-[11px] tabular-nums">{filteredRedox.length} of 31 half-equations</span>
      </div>

      <div className="border border-[var(--border-hairline)] rounded-lg overflow-hidden divide-y divide-[var(--border-hairline)] bg-[var(--bg-surface)]">
        {filteredRedox.map((item) => {
          const id = `redox-${item.id}`;
          const isCopied = copiedId === id;
          const isPositive = item.numericValue > 0;
          const isZero = item.numericValue === 0;
          const isSHE = item.id === 11 || isZero;

          return (
            <div
              key={item.id}
              className={`px-3 py-2 flex items-center justify-between gap-3 text-xs group transition-colors ${
                isSHE
                  ? 'bg-[#FFF7ED] dark:bg-[rgba(249,115,22,0.16)]'
                  : 'hover:bg-[var(--bg-inset)]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span
                  className={`font-mono text-[10px] w-5 h-5 rounded flex items-center justify-center shrink-0 font-bold ${
                    isSHE
                      ? 'bg-[#C2410C] dark:bg-[#EA580C] text-white'
                      : 'bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--ink-muted)]'
                  }`}
                >
                  {item.id}
                </span>

                <div className="overflow-x-auto overflow-y-hidden py-0.5 select-text min-w-0 text-[var(--ink-primary)]">
                  {item.latex ? (
                    <MathFormula
                      latex={item.latex}
                      displayMode={false}
                      className="text-[12.5px] sm:text-[13px]"
                    />
                  ) : (
                    <span className="font-mono font-bold text-[var(--ink-primary)]">
                      {item.equation}
                    </span>
                  )}
                </div>

                {isSHE && (
                  <span className="hidden sm:inline-flex items-center text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-[#FFF7ED] dark:bg-[rgba(249,115,22,0.2)] text-[#C2410C] dark:text-[#FB923C] border border-[#FED7AA] dark:border-[rgba(251,146,60,0.4)] shrink-0">
                    SHE Reference
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`font-mono font-semibold text-xs px-2.5 py-0.5 rounded-full border ${
                    isZero
                      ? 'bg-[#FFF7ED] dark:bg-[rgba(249,115,22,0.2)] text-[#C2410C] dark:text-[#FB923C] border-[#FED7AA] dark:border-[rgba(251,146,60,0.4)] font-bold'
                      : isPositive
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50'
                      : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/50'
                  }`}
                >
                  {item.potential} V
                </span>
                <button
                  type="button"
                  onClick={() => onCopy(`${item.equation}  E° = ${item.potential} V`, id)}
                  className="p-1 rounded bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[#C2410C] dark:hover:text-[#FB923C] opacity-60 group-hover:opacity-100 transition-colors"
                  title="Copy half-equation and E°"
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
        })}
      </div>
    </div>
  );
};
