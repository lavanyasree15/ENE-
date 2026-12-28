import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  RefreshCw,
  Wand2,
} from 'lucide-react';
import {
  DREAMSPACE_BUDGET_CATEGORIES,
  type DreamspaceAreaKey,
  type DreamspaceConceptDoc,
  type DreamspaceJobDoc,
} from '../../lib/types';

interface ConceptComparisonGridProps {
  concepts: DreamspaceConceptDoc[];
  totalBudget: number;
  selectedConceptId: string;
  activeJobsByConcept: Record<string, DreamspaceJobDoc | undefined>;
  onSelectConcept: (conceptId: string) => void;
  onGenerateImages: (conceptId: string) => void;
  onGenerateVideo: (conceptId: string) => void;
  onOpenEditor: (conceptId: string) => void;
  onOpenWalkthrough: (conceptId: string) => void;
}

const AREA_TABS: Array<{ key: DreamspaceAreaKey; short: string }> = [
  { key: 'stage', short: 'Stage' },
  { key: 'entrance', short: 'Entrance' },
  { key: 'seating', short: 'Seating' },
  { key: 'dining', short: 'Dining' },
  { key: 'lighting_overall', short: 'Lighting' },
];

export function ConceptComparisonGrid({
  concepts,
  totalBudget,
  selectedConceptId,
  activeJobsByConcept,
  onSelectConcept,
  onGenerateImages,
  onGenerateVideo,
  onOpenEditor,
  onOpenWalkthrough,
}: ConceptComparisonGridProps) {
  const [activeAreaByConcept, setActiveAreaByConcept] = useState<Record<string, DreamspaceAreaKey>>({});
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {concepts.map((concept, idx) => {
        const isSelected = concept.conceptId === selectedConceptId || concept.selected;
        const activeArea = activeAreaByConcept[concept.conceptId] || 'stage';
        const imgAsset = concept.images[activeArea];
        const hasValidImage = Boolean(imgAsset?.url) && !failedUrls[`${concept.conceptId}:${activeArea}:${imgAsset?.url}`];
        const hasAnyImage = AREA_TABS.some((t) => Boolean(concept.images[t.key]?.url));
        const job = activeJobsByConcept[concept.conceptId];
        const isJobRunning = job && (job.status === 'queued' || job.status === 'running');
        const usedPct = Math.min(100, Math.round((concept.budgetTotal / Math.max(1, totalBudget)) * 100));
        const isExpanded = expandedId === concept.conceptId;

        return (
          <div
            key={concept.conceptId}
            className={`flex flex-col rounded-2xl border bg-[#FFFFFF] overflow-hidden transition shadow-sm ${
              isSelected
                ? 'border-[#C59E5B] ring-2 ring-[#C59E5B]/35'
                : 'border-[#1A1614]/12 hover:border-[#941C50]/40'
            }`}
          >
            {/* Visual area header */}
            <div className="relative aspect-[16/10] bg-[#1A1614] overflow-hidden">
              {hasValidImage && imgAsset?.url ? (
                <img
                  key={`${concept.conceptId}-${activeArea}-${imgAsset.url}`}
                  src={imgAsset.url}
                  alt={`${concept.conceptName} — ${imgAsset.label}`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedUrls((prev) => ({
                      ...prev,
                      [`${concept.conceptId}:${activeArea}:${imgAsset.url}`]: true,
                    }))
                  }
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center h-full px-6 text-center text-[#FFFCF4]/75">
                  <Layers className="w-8 h-8 text-[#E6C792] mb-2" />
                  <p className="text-xs font-medium">
                    {imgAsset?.label || `Concept ${idx + 1} Ready`}
                  </p>
                  <p className="text-[11px] text-[#FFFCF4]/55 mt-0.5">
                    Click "Generate 5 Visuals" to render stage, entrance, seating, dining & lighting.
                  </p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#1A1614]/85 via-transparent to-transparent pointer-events-none" />

              <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                <span className="rounded-lg bg-[#1A1614]/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#C59E5B]">
                  {concept.styleTier}
                </span>
                {imgAsset?.url && (
                  <span
                    className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${
                      imgAsset.mode === 'live'
                        ? 'bg-[#941C50] text-white'
                        : 'bg-[#FFFCF4]/95 text-[#1A1614]'
                    }`}
                  >
                    {imgAsset.mode === 'live'
                      ? imgAsset.labelText?.includes('Hugging Face')
                        ? 'AI · Hugging Face'
                        : imgAsset.referenceUsed
                        ? 'AI · Venue Preserved'
                        : 'AI Visualization'
                      : 'Curated Preview'}
                  </span>
                )}
              </div>

              {isSelected && (
                <span className="absolute top-3 right-3 flex items-center gap-1 rounded-lg bg-[#C59E5B] px-2.5 py-1 text-[10px] font-bold text-[#1A1614]">
                  <Check className="w-3 h-3" /> Selected
                </span>
              )}

              {/* Area selector pills */}
              <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                <div className="flex gap-1 overflow-x-auto">
                  {AREA_TABS.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() =>
                        setActiveAreaByConcept((prev) => ({ ...prev, [concept.conceptId]: tab.key }))
                      }
                      className={`rounded-md px-2 py-1 text-[10px] font-semibold whitespace-nowrap transition cursor-pointer ${
                        activeArea === tab.key
                          ? 'bg-[#FFFCF4] text-[#1A1614]'
                          : 'bg-[#1A1614]/70 text-[#FFFCF4]/80 hover:bg-[#1A1614]'
                      }`}
                    >
                      {tab.short}
                    </button>
                  ))}
                </div>
                {imgAsset?.label && (
                  <span className="hidden sm:inline-block rounded-md bg-[#1A1614]/75 px-2 py-1 text-[10px] font-medium text-[#E6C792] whitespace-nowrap shrink-0">
                    {imgAsset.label}
                  </span>
                )}
              </div>
            </div>

            {/* Active job progress bar */}
            {isJobRunning && (
              <div className="bg-[#1A1614] px-4 py-2.5 text-[#FFFCF4]">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="w-3 h-3 animate-spin text-[#E6C792]" />
                    {job.stageMessage}
                  </span>
                  <span className="tabular-nums text-[#C59E5B] font-semibold">{job.progressPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#E6C792] transition-all duration-300"
                    style={{ width: `${job.progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Content */}
            <div className="flex flex-1 flex-col p-5 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl text-[#1A1614] leading-tight">{concept.conceptName}</h3>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#941C50]">
                    {concept.generationMode === 'live' ? 'Gemini Plan' : 'Demo Plan'}
                  </span>
                </div>
                <p className="text-xs font-medium text-[#941C50] mt-1">{concept.tagline}</p>
                <p className="text-xs text-[#1A1614]/75 mt-2 leading-relaxed">{concept.themeDescription}</p>
              </div>

              {/* Palette swatches */}
              <div className="flex items-center gap-2 flex-wrap">
                {concept.colorPalette.map((sw) => (
                  <div
                    key={`${sw.name}-${sw.hex}`}
                    className="flex items-center gap-1.5 rounded-lg border border-[#1A1614]/10 bg-white px-2 py-1"
                    title={sw.usage}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: sw.hex }}
                    />
                    <span className="text-[10px] font-medium text-[#1A1614]">{sw.name}</span>
                  </div>
                ))}
              </div>

              {/* Budget bar */}
              <div className="rounded-xl bg-[#FFFCF4] p-3.5 border border-[#1A1614]/8">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[#1A1614]/60 font-semibold">
                      Estimated Total
                    </span>
                    <div className="text-lg font-bold text-[#1A1614] tabular-nums">
                      ₹{concept.budgetTotal.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase tracking-wider text-[#941C50] font-semibold">
                      Remaining
                    </span>
                    <div className="text-sm font-bold text-[#941C50] tabular-nums">
                      ₹{concept.remainingBudget.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-[#1A1614]/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#C59E5B]"
                    style={{ width: `${usedPct}%` }}
                  />
                </div>
                <p className="text-[10px] text-[#1A1614]/55 mt-1.5">
                  {usedPct}% of ₹{totalBudget.toLocaleString('en-IN')} cap · Planning estimate (not a guaranteed quote)
                </p>
              </div>

              {/* Highlights */}
              <ul className="space-y-1 text-xs text-[#1A1614]/80">
                {concept.highlights.slice(0, 3).map((hl, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#C59E5B] shrink-0" />
                    <span>{hl}</span>
                  </li>
                ))}
              </ul>

              {/* Expandable 10-category cost breakdown */}
              <div>
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : concept.conceptId)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#1A1614]/10 bg-white px-3 py-2 text-xs font-semibold text-[#1A1614] hover:bg-[#FFFCF4]"
                >
                  <span>Category Cost Breakdown (10 zones)</span>
                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                {isExpanded && (
                  <div className="mt-2 rounded-xl border border-[#1A1614]/10 bg-white p-3 space-y-1.5 text-[11px]">
                    {DREAMSPACE_BUDGET_CATEGORIES.map((cat) => (
                      <div key={cat} className="flex justify-between gap-2 text-[#1A1614]/80">
                        <span>{cat}</span>
                        <span className="font-semibold tabular-nums text-[#1A1614]">
                          ₹{(concept.estimatedCosts[cat] || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Honest label for active image */}
              {imgAsset?.url && (
                <div className="space-y-1">
                  <p className="text-[10px] text-[#1A1614]/60 italic">{imgAsset.labelText}</p>
                  {imgAsset.mode === 'demo' && imgAsset.error && (
                    <p className="text-[10px] text-[#941C50] leading-snug">{imgAsset.error}</p>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="mt-auto pt-2 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={Boolean(isJobRunning)}
                    onClick={() => onGenerateImages(concept.conceptId)}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1A1614] px-3 py-2.5 text-[11px] font-semibold text-[#FFFCF4] hover:bg-[#941C50] disabled:opacity-50"
                  >
                    {hasAnyImage ? <RefreshCw className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
                    {hasAnyImage ? 'Refresh Visuals' : 'Generate 5 Visuals'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isJobRunning)}
                    onClick={() => {
                      onGenerateVideo(concept.conceptId);
                      onOpenWalkthrough(concept.conceptId);
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#1A1614]/20 bg-white px-3 py-2.5 text-[11px] font-semibold text-[#1A1614] hover:bg-[#FFFCF4] disabled:opacity-50"
                  >
                    <Film className="w-3.5 h-3.5 text-[#941C50]" />
                    Walkthrough
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectConcept(concept.conceptId)}
                    className={`rounded-xl px-3 py-2 text-[11px] font-bold transition ${
                      isSelected
                        ? 'bg-[#E6C792]/35 text-[#1A1614] border border-[#941C50]/30'
                        : 'bg-[#FFFCF4] text-[#1A1614] border border-[#1A1614]/12 hover:border-[#C59E5B]'
                    }`}
                  >
                    {isSelected ? 'Favourite Selected' : 'Select Favourite'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenEditor(concept.conceptId)}
                    className="flex items-center justify-center gap-1 rounded-xl bg-[#C59E5B] px-3 py-2 text-[11px] font-bold text-[#1A1614] hover:bg-[#D6B06E]"
                  >
                    <Wand2 className="w-3.5 h-3.5" /> Customize Area
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
