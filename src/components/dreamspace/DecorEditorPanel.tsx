import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  History,
  Loader2,
  Redo2,
  RotateCcw,
  ShieldCheck,
  Undo2,
  Wand2,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type {
  DreamspaceConceptDoc,
  DreamspaceEditArea,
  DreamspaceEditPreview,
  DreamspaceVersionDoc,
} from '../../lib/types';

interface DecorEditorPanelProps {
  concept: DreamspaceConceptDoc;
  originalBudget: number;
  onConceptUpdated: (updated: DreamspaceConceptDoc) => void;
}

const EDIT_AREAS: Array<{ id: DreamspaceEditArea; label: string; prompts: string[] }> = [
  {
    id: 'stage',
    label: 'Stage / Mandap',
    prompts: ['Make the stage slightly grander with brass trims', 'Simplify stage drapes to reduce cost', 'Shift stage style more traditional with marigold framing'],
  },
  {
    id: 'entrance',
    label: 'Entrance',
    prompts: ['Add warm brass lanterns along the entrance aisle', 'Change entrance florals to white jasmine & greens', 'Use a minimal linen welcome arch to save budget'],
  },
  {
    id: 'seating',
    label: 'Guest Seating',
    prompts: ['Add ocean-blue sashes to guest chairs', 'Keep seating minimal with candlelit aisle jars'],
  },
  {
    id: 'dining',
    label: 'Dining Area',
    prompts: ['Add compact warm candle centrepieces on dining tables', 'Simplify buffet skirting to save budget'],
  },
  {
    id: 'lighting',
    label: 'Lighting',
    prompts: ['Reduce lighting cost by keeping warm fairy canopy only', 'Shift lighting warmer and more romantic with amber uplights'],
  },
  {
    id: 'floral',
    label: 'Floral Decoration',
    prompts: ['Swap exotic roses for local marigold and jasmine to save cost', 'Change flower colours from pink to cream and gold'],
  },
  {
    id: 'backdrop',
    label: 'Backdrop & Props',
    prompts: ['Give the photo backdrop a sleek modern geometric look', 'Add subtle traditional temple-arch motifs'],
  },
];

export function DecorEditorPanel({ concept, originalBudget, onConceptUpdated }: DecorEditorPanelProps) {
  const [selectedArea, setSelectedArea] = useState<DreamspaceEditArea>('stage');
  const [instruction, setInstruction] = useState('');
  const [preview, setPreview] = useState<DreamspaceEditPreview | null>(null);
  const [busyPreview, setBusyPreview] = useState(false);
  const [busyApply, setBusyApply] = useState(false);
  const [message, setMessage] = useState('');
  const [messageTone, setMessageTone] = useState<'success' | 'warn'>('success');
  const [error, setError] = useState('');
  const [justUpdatedImg, setJustUpdatedImg] = useState(false);
  const [versions, setVersions] = useState<DreamspaceVersionDoc[]>([]);
  const [activeVersionIndex, setActiveVersionIndex] = useState(concept.activeVersionIndex || 0);

  const areaConfig = EDIT_AREAS.find((a) => a.id === selectedArea) || EDIT_AREAS[0];
  const currentSection = concept.decorationSections.find((s) => s.area === selectedArea);

  const loadVersions = async () => {
    try {
      const res = await apiRequest<{ versions: DreamspaceVersionDoc[]; activeVersionIndex: number }>(
        `/api/dreamspace/concepts/${concept.conceptId}/versions`
      );
      setVersions(res.versions);
      setActiveVersionIndex(res.activeVersionIndex);
    } catch {
      // Non-blocking
    }
  };

  useEffect(() => {
    setPreview(null);
    setMessage('');
    setError('');
    setJustUpdatedImg(false);
    void loadVersions();
  }, [concept.conceptId]);

  const handlePreview = async () => {
    if (instruction.trim().length < 4) {
      setError('Describe the decoration change you want first.');
      return;
    }
    setError('');
    setMessage('');
    setBusyPreview(true);
    try {
      const res = await apiRequest<{ proposal: DreamspaceEditPreview }>(
        `/api/dreamspace/concepts/${concept.conceptId}/edit`,
        {
          method: 'POST',
          body: { area: selectedArea, instruction: instruction.trim(), previewOnly: true },
        }
      );
      setPreview(res.proposal);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to estimate edit impact.');
    } finally {
      setBusyPreview(false);
    }
  };

  const handleApply = async (opts: { rebalanceToBudget?: boolean; approveOverBudget?: boolean } = {}) => {
    if (instruction.trim().length < 4) return;
    setError('');
    setMessage('');
    setJustUpdatedImg(false);
    setBusyApply(true);
    try {
      const res = await apiRequest<{
        concept: DreamspaceConceptDoc;
        proposal: DreamspaceEditPreview;
        imageUpdated: boolean;
        imageError?: string;
      }>(`/api/dreamspace/concepts/${concept.conceptId}/edit`, {
        method: 'POST',
        body: {
          area: selectedArea,
          instruction: instruction.trim(),
          rebalanceToBudget: opts.rebalanceToBudget,
          approveOverBudget: opts.approveOverBudget,
          regenerateImage: true,
        },
      });
      onConceptUpdated(res.concept);
      setPreview(null);
      setInstruction('');
      if (res.imageUpdated) {
        setJustUpdatedImg(true);
        setMessageTone('success');
        setMessage(
          `Updated "${areaConfig.label}" decor image, cost & details to match your edit. Affected video scenes: ${res.proposal.affectedVideoScenes.join(', ')}.`
        );
      } else {
        setMessageTone('warn');
        setMessage(
          `Saved "${areaConfig.label}" cost & details, but live image refresh did not complete${
            res.imageError ? ` (${res.imageError})` : '.'
          } Affected video scenes: ${res.proposal.affectedVideoScenes.join(', ')}.`
        );
      }
      await loadVersions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not apply edit.');
    } finally {
      setBusyApply(false);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    setError('');
    setMessage('');
    setBusyApply(true);
    try {
      const res = await apiRequest<{ concept: DreamspaceConceptDoc; activeVersionIndex: number }>(
        `/api/dreamspace/concepts/${concept.conceptId}/versions/${versionId}/restore`,
        { method: 'POST' }
      );
      onConceptUpdated(res.concept);
      setActiveVersionIndex(res.activeVersionIndex);
      setMessage('Restored selected design version.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to restore design version.');
    } finally {
      setBusyApply(false);
    }
  };

  const canUndo = activeVersionIndex > 0 && Boolean(versions[activeVersionIndex - 1]);
  const canRedo = activeVersionIndex < versions.length - 1 && Boolean(versions[activeVersionIndex + 1]);

  const previewAsset =
    selectedArea === 'entrance'
      ? concept.images.entrance
      : selectedArea === 'seating'
      ? concept.images.seating
      : selectedArea === 'dining'
      ? concept.images.dining
      : selectedArea === 'lighting'
      ? concept.images.lighting_overall
      : concept.images.stage;
  const previewImg = previewAsset?.url;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {/* Main Interactive Editor */}
      <div className="xl:col-span-2 space-y-5">
        <div className="rounded-2xl border border-[#1A1614]/12 bg-[#FFFFFF] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl text-[#1A1614]">Interactive AI Area Editor</h3>
              <p className="text-xs text-[#1A1614]/65 mt-0.5">
                Editing <span className="font-semibold text-[#1A1614]">{concept.conceptName}</span> · Estimated total ₹
                {concept.budgetTotal.toLocaleString('en-IN')} / ₹{originalBudget.toLocaleString('en-IN')} cap
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!canUndo || busyApply}
                onClick={() => canUndo && handleRestoreVersion(versions[activeVersionIndex - 1].id)}
                className="flex items-center gap-1 rounded-lg border border-[#1A1614]/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1A1614] hover:bg-[#FFFCF4] disabled:opacity-40"
                title="Undo"
              >
                <Undo2 className="w-3.5 h-3.5" /> Undo
              </button>
              <button
                type="button"
                disabled={!canRedo || busyApply}
                onClick={() => canRedo && handleRestoreVersion(versions[activeVersionIndex + 1].id)}
                className="flex items-center gap-1 rounded-lg border border-[#1A1614]/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1A1614] hover:bg-[#FFFCF4] disabled:opacity-40"
                title="Redo"
              >
                <Redo2 className="w-3.5 h-3.5" /> Redo
              </button>
              {versions[0] && activeVersionIndex > 0 && (
                <button
                  type="button"
                  disabled={busyApply}
                  onClick={() => handleRestoreVersion(versions[0].id)}
                  className="flex items-center gap-1 rounded-lg border border-[#C59E5B]/50 bg-[#C59E5B]/15 px-2.5 py-1.5 text-xs font-semibold text-[#1A1614]"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Original
                </button>
              )}
            </div>
          </div>

          {/* Selectable area chips */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1A1614]/65 mb-2">
              1. Select Decoration Area
            </label>
            <div className="flex flex-wrap gap-2">
              {EDIT_AREAS.map((area) => (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => {
                    setSelectedArea(area.id);
                    setPreview(null);
                    setJustUpdatedImg(false);
                  }}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    selectedArea === area.id
                      ? 'border-[#1A1614] bg-[#1A1614] text-[#FFFCF4]'
                      : 'border-[#1A1614]/12 bg-white text-[#1A1614] hover:border-[#941C50]'
                  }`}
                >
                  {area.label}
                </button>
              ))}
            </div>
          </div>

          {/* Current area snapshot */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 rounded-xl bg-[#FFFCF4] p-4 border border-[#1A1614]/8">
            <div
              className={`relative md:col-span-2 aspect-video rounded-lg overflow-hidden bg-[#1A1614] ${
                justUpdatedImg ? 'ring-2 ring-emerald-500' : ''
              }`}
            >
              {previewImg ? (
                <img src={previewImg} alt={areaConfig.label} className="w-full h-full object-cover" />
              ) : (
                <div className="flex items-center justify-center h-full text-[11px] text-[#FFFCF4]/60 px-3 text-center">
                  Generate visuals to preview this area
                </div>
              )}
              {previewImg && (
                <span
                  className={`absolute top-2 left-2 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                    previewAsset?.mode === 'live'
                      ? 'bg-[#941C50] text-white'
                      : 'bg-[#FFFCF4]/95 text-[#1A1614]'
                  }`}
                >
                  {previewAsset?.mode === 'live'
                    ? previewAsset.labelText?.includes('Hugging Face')
                      ? 'AI · Hugging Face'
                      : 'AI Visualization'
                    : 'Demo Preview'}
                </span>
              )}
              {justUpdatedImg && !busyApply && (
                <span className="absolute top-2 right-2 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  Updated
                </span>
              )}
              {busyApply && (
                <div className="absolute inset-0 bg-[#1A1614]/70 flex flex-col items-center justify-center text-[#FFFCF4] text-[11px] font-medium gap-1.5 px-3 text-center">
                  <Loader2 className="w-5 h-5 animate-spin text-[#E6C792]" />
                  Regenerating decor image with your changes...
                </div>
              )}
            </div>
            <div className="md:col-span-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#1A1614]">{currentSection?.title || areaConfig.label}</h4>
                <span className="text-xs font-bold text-[#941C50] tabular-nums">
                  ₹{(currentSection?.estimatedCostINR || 0).toLocaleString('en-IN')} est.
                </span>
              </div>
              <p className="text-xs text-[#1A1614]/75 leading-relaxed">{currentSection?.description}</p>
              {currentSection?.materials && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {currentSection.materials.slice(0, 4).map((m) => (
                    <span
                      key={m}
                      className="rounded bg-white px-2 py-0.5 text-[10px] font-medium text-[#1A1614] border border-[#1A1614]/10"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Instruction input */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1A1614]/65 mb-2">
              2. Describe Your Modification
            </label>
            <textarea
              rows={2}
              value={instruction}
              onChange={(e) => {
                setInstruction(e.target.value);
                setPreview(null);
              }}
              placeholder={`e.g., ${areaConfig.prompts[0]}`}
              className="w-full rounded-xl border border-[#1A1614]/15 bg-white px-4 py-2.5 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#E6C792]"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {areaConfig.prompts.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setInstruction(p);
                    setPreview(null);
                  }}
                  className="rounded-lg bg-white border border-[#1A1614]/10 px-2.5 py-1 text-[11px] text-[#941C50] hover:border-[#941C50]"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Step action */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busyPreview || busyApply || instruction.trim().length < 4}
              onClick={handlePreview}
              className="flex items-center gap-2 rounded-xl bg-[#1A1614] px-5 py-2.5 text-xs font-semibold text-[#FFFCF4] hover:bg-[#941C50] disabled:opacity-50"
            >
              {busyPreview ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              Preview Budget Impact
            </button>
            <span className="text-[11px] text-[#1A1614]/60">
              Budget deltas are always recalculated server-side before saving.
            </span>
          </div>

          {/* Budget Impact Preview Box */}
          {preview && (
            <div
              className={`rounded-2xl border p-5 space-y-3 ${
                preview.exceedsBudget
                  ? 'border-red-300 bg-red-50'
                  : 'border-[#941C50]/35 bg-[#E6C792]/15'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                      preview.exceedsBudget ? 'text-red-900' : 'text-[#1A1614]'
                    }`}
                  >
                    {preview.exceedsBudget ? (
                      <AlertTriangle className="w-4 h-4 text-red-700" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-[#941C50]" />
                    )}
                    {preview.exceedsBudget
                      ? `Over original budget by ₹${preview.overByINR.toLocaleString('en-IN')}`
                      : 'Fits cleanly inside your original budget'}
                  </span>
                  <p className="text-xs text-[#1A1614]/80 mt-1">{preview.summary}</p>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-xs text-[#1A1614]/60">Estimated Cost Delta</div>
                  <div
                    className={`text-lg font-bold ${
                      preview.costDeltaINR > 0 ? 'text-amber-800' : 'text-[#941C50]'
                    }`}
                  >
                    {preview.costDeltaINR >= 0 ? '+' : ''}₹{preview.costDeltaINR.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-[#1A1614]/70">
                    New total: ₹{preview.projectedTotalINR.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="text-xs text-[#1A1614]/80">
                <span className="font-semibold">Affected video scenes:</span>{' '}
                Scenes {preview.affectedVideoScenes.join(', ')} (you can refresh the walkthrough video anytime).
              </div>

              {preview.alternatives.length > 0 && (
                <div className="rounded-xl bg-white/80 p-3 text-xs text-[#1A1614]/85">
                  <span className="font-bold block mb-1">Cost-Saving Alternatives:</span>
                  <ul className="list-disc pl-4 space-y-1">
                    {preview.alternatives.map((alt, i) => (
                      <li key={i}>{alt}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {!preview.exceedsBudget ? (
                  <button
                    type="button"
                    disabled={busyApply}
                    onClick={() => handleApply()}
                    className="flex items-center gap-1.5 rounded-xl bg-[#C59E5B] px-5 py-2.5 text-xs font-bold text-[#1A1614] hover:bg-[#D6B06E] disabled:opacity-60"
                  >
                    {busyApply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    Apply & Regenerate Area
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={busyApply}
                      onClick={() => handleApply({ rebalanceToBudget: true })}
                      className="flex items-center gap-1.5 rounded-xl bg-[#1A1614] px-4 py-2.5 text-xs font-bold text-[#FFFCF4] disabled:opacity-60"
                    >
                      Rebalance Inside ₹{originalBudget.toLocaleString('en-IN')} & Apply
                    </button>
                    <button
                      type="button"
                      disabled={busyApply}
                      onClick={() => handleApply({ approveOverBudget: true })}
                      className="rounded-xl border border-red-400 bg-white px-4 py-2.5 text-xs font-semibold text-red-900 hover:bg-red-100 disabled:opacity-60"
                    >
                      Approve Revised Budget & Apply
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {message && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
                messageTone === 'success'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                  : 'border-[#C59E5B]/50 bg-[#FDF7E4] text-[#1A1614]'
              }`}
            >
              {message}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
              {error}
            </div>
          )}
        </div>
      </div>

      {/* Design Version History */}
      <div className="rounded-2xl border border-[#1A1614]/12 bg-[#FFFFFF] p-5 h-fit">
        <h4 className="flex items-center gap-2 font-display text-lg text-[#1A1614] mb-3">
          <History className="w-4 h-4 text-[#941C50]" /> Version History
        </h4>
        <div className="space-y-2.5">
          {versions.length === 0 ? (
            <p className="text-xs text-[#1A1614]/60">Original version will be saved automatically on your first edit.</p>
          ) : (
            versions.map((ver, idx) => {
              const isCurrent = idx === activeVersionIndex;
              return (
                <div
                  key={ver.id}
                  className={`rounded-xl border p-3 transition ${
                    isCurrent
                      ? 'border-[#1A1614] bg-[#1A1614] text-[#FFFCF4]'
                      : 'border-[#1A1614]/10 bg-white text-[#1A1614]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">v{ver.versionNumber} · {ver.label}</span>
                    {ver.costDeltaINR !== 0 && (
                      <span
                        className={`text-[10px] font-bold tabular-nums ${
                          isCurrent ? 'text-[#C59E5B]' : 'text-[#941C50]'
                        }`}
                      >
                        {ver.costDeltaINR > 0 ? '+' : ''}₹{ver.costDeltaINR.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                  {ver.instruction && (
                    <p className={`text-[11px] mt-1 ${isCurrent ? 'text-[#FFFCF4]/75' : 'text-[#1A1614]/65'}`}>
                      "{ver.instruction}"
                    </p>
                  )}
                  {!isCurrent && (
                    <button
                      type="button"
                      disabled={busyApply}
                      onClick={() => handleRestoreVersion(ver.id)}
                      className="mt-2 text-[11px] font-semibold text-[#941C50] hover:underline"
                    >
                      Restore this version
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
