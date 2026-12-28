import { useEffect, useMemo, useRef, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Gamepad2,
  Languages,
  ListChecks,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Mic2,
  Package,
  Printer,
  Share2,
  Sparkles,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { buildInstantBlueprint } from '../lib/blueprint';
import { formatDuration, formatINR, formatShortDate } from '../lib/format';
import { getCategoryImage } from '../lib/media';
import type { BudgetPlanDoc, EventDoc } from '../lib/types';
import { MediaImage } from './MediaImage';

interface BookingPreviewPageProps {
  event: EventDoc;
  budget: BudgetPlanDoc | null;
  autoGenerate?: boolean;
  onEventUpdated: (event: EventDoc) => void;
  onOpenWorkspace: () => void;
  onBackHome: () => void;
  onBookAnother: () => void;
}

export function BookingPreviewPage({
  event,
  budget: initialBudget,
  autoGenerate = false,
  onEventUpdated,
  onOpenWorkspace,
  onBackHome,
  onBookAnother,
}: BookingPreviewPageProps) {
  const autoTriggeredRef = useRef(false);
  const [currentEvent, setCurrentEvent] = useState<EventDoc>(event);
  const [currentBudget, setCurrentBudget] = useState<BudgetPlanDoc | null>(initialBudget);
  const [enhancing, setEnhancing] = useState(false);
  const [enhanceMsg, setEnhanceMsg] = useState('');
  const [enhanceError, setEnhanceError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [inviteTab, setInviteTab] = useState<'whatsapp' | 'email' | 'social'>('whatsapp');

  const blueprint = useMemo(
    () => buildInstantBlueprint(currentEvent, currentBudget),
    [currentEvent, currentBudget]
  );
  const duration = formatDuration(currentEvent.startTime, currentEvent.endTime);

  function copyText(key: string, text: string) {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  }

  async function handleEnhanceWithAI() {
    setEnhancing(true);
    setEnhanceError('');
    setEnhanceMsg('');
    try {
      const res = await apiRequest<{
        event: EventDoc;
        budget: BudgetPlanDoc;
        generatedModules: number;
      }>(`/api/events/${currentEvent.id}/generate-blueprint`, {
        method: 'POST',
        body: {
          dietaryPreference: 'Mixed (Vegetarian & Non-Vegetarian)',
          tone: 'Warm & Celebratory',
        },
      });
      setCurrentEvent(res.event);
      setCurrentBudget(res.budget);
      onEventUpdated(res.event);
      setEnhanceMsg(`Enhanced ${res.generatedModules}/7 modules with live AI and saved to your workspace.`);
    } catch (err) {
      setEnhanceError(
        err instanceof Error
          ? err.message
          : 'Live AI enhancement is unavailable right now — your instant personalized blueprint is still ready below.'
      );
    } finally {
      setEnhancing(false);
    }
  }

  useEffect(() => {
    if (autoGenerate && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      void handleEnhanceWithAI();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoGenerate]);

  function handleDownloadPdf() {
    const doc = new jsPDF();
    const getLastY = () =>
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 72;

    doc.setFillColor(26, 22, 20);
    doc.rect(0, 0, 210, 40, 'F');
    doc.setTextColor(255, 252, 244);
    doc.setFontSize(19);
    doc.text('ENE-Repeat Event Blueprint Preview', 14, 17);
    doc.setFontSize(10);
    doc.setTextColor(230, 199, 146);
    doc.text(`${currentEvent.name} · ${currentEvent.category} · ${currentEvent.location}`, 14, 26);
    doc.text(`Language: ${currentEvent.preferredLanguage} · Duration: ${duration}`, 14, 34);

    doc.setTextColor(26, 22, 20);
    doc.setFontSize(10);
    doc.text(
      `Date: ${formatShortDate(currentEvent.date)} | Time: ${currentEvent.startTime || '—'}–${currentEvent.endTime || '—'} (${duration}) | Venue: ${currentEvent.venue}`,
      14,
      50
    );
    doc.text(
      `Guests: ${currentEvent.expectedGuests} | Budget: INR ${currentEvent.budget.toLocaleString('en-IN')} | Audience: ${currentEvent.audienceType}`,
      14,
      57
    );

    let y = 66;
    autoTable(doc, {
      startY: y,
      head: [['Theme, Decor & Venue Arrangements', 'Details']],
      body: [
        ['Theme', blueprint.dna.themeName],
        ['Summary', blueprint.dna.themeSummary],
        ['Color Palette', blueprint.dna.colorPalette.map((c) => `${c.name} (${c.hex})`).join(', ')],
        ['Dress Code', blueprint.dna.dressCode],
        ['Decorations', blueprint.dna.decorationIdeas.join(' • ')],
        ['Venue Arrangements', (blueprint.dna.venueArrangements || []).join(' • ')],
      ],
      headStyles: { fillColor: [26, 22, 20] },
      styles: { fontSize: 8.2, cellPadding: 2.5 },
      columnStyles: { 0: { cellWidth: 44, fontStyle: 'bold' } },
    });
    y = getLastY() + 7;

    autoTable(doc, {
      startY: y,
      head: [['Budget Category', 'Share %', 'Planned (INR)', 'Recommendation']],
      body: blueprint.budget.allocations.map((a) => [
        a.category,
        `${a.percentage}%`,
        a.plannedAmount.toLocaleString('en-IN'),
        a.recommendation,
      ]),
      headStyles: { fillColor: [148, 28, 80] },
      styles: { fontSize: 8 },
    });
    y = getLastY() + 7;

    autoTable(doc, {
      startY: y,
      head: [['Time', 'Duration', 'Activity', 'Zone', 'Lead']],
      body: blueprint.schedulePlan.slots.map((s) => [s.time, s.duration, s.title, s.zone, s.lead]),
      headStyles: { fillColor: [26, 22, 20] },
      styles: { fontSize: 8 },
    });
    y = getLastY() + 7;

    autoTable(doc, {
      startY: y,
      head: [['Food Menu Course', `Selections (Est. INR ${blueprint.foodMenu.estimatedPerPlateINR}/plate)`]],
      body: [
        ['Welcome Drinks', blueprint.foodMenu.welcomeDrinks.join(', ')],
        ['Starters', blueprint.foodMenu.starters.join(', ')],
        ['Main Course', blueprint.foodMenu.mainCourse.join(', ')],
        ['Live Counters', blueprint.foodMenu.liveCounters.join(', ')],
        ['Desserts', blueprint.foodMenu.desserts.join(', ')],
      ],
      headStyles: { fillColor: [148, 28, 80] },
      styles: { fontSize: 8 },
      columnStyles: { 0: { cellWidth: 40, fontStyle: 'bold' } },
    });
    y = getLastY() + 7;

    autoTable(doc, {
      startY: y,
      head: [['Vendor Role', 'Scope', 'Book Before', 'Est. INR']],
      body: blueprint.resourcePlan.vendors.map((v) => [
        v.role,
        v.scope,
        v.bookBefore,
        v.estimatedCostINR.toLocaleString('en-IN'),
      ]),
      headStyles: { fillColor: [26, 22, 20] },
      styles: { fontSize: 8 },
    });
    y = getLastY() + 7;

    autoTable(doc, {
      startY: y,
      head: [['Task', 'Phase', 'Assignee', 'Priority']],
      body: blueprint.tasks.map((t) => [t.title, t.phase, t.assignee, t.priority]),
      headStyles: { fillColor: [148, 28, 80] },
      styles: { fontSize: 8 },
    });

    const safe = currentEvent.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'event';
    doc.save(`${safe}-preview-report.pdf`);
  }

  return (
    <div className="min-h-screen bg-[#FFFCF4] text-[#1A1614] pb-20">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#1A1614] text-[#FFFCF4] border-b border-[#C59E5B]/25 print:hidden">
        <div className="max-w-7xl mx-auto px-6 h-[72px] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer text-left"
          >
            <span className="w-8 h-8 rounded-lg bg-[#941C50] border border-[#C59E5B]/60 text-[#FFFCF4] font-display font-bold text-base flex items-center justify-center">
              E
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-bold tracking-tight text-[#FFFCF4]">ENE-Repeat</span>
              <span className="text-[10px] font-medium text-[#E6C792] mt-0.5">Booking Preview Output</span>
            </span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#FFFCF4]/25 text-xs font-medium text-[#FFFCF4] hover:bg-[#FFFCF4]/10 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#FFFCF4]/25 text-xs font-medium text-[#FFFCF4] hover:bg-[#FFFCF4]/10 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold hover:bg-[#D6B06E] cursor-pointer whitespace-nowrap"
            >
              Open Workspace
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Personalized Booking Hero Banner */}
      <section className="relative bg-[#1A1614] text-[#FFFCF4] border-b border-[#C59E5B]/20">
        <div className="max-w-7xl mx-auto px-6 py-10 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#E6C792]">
              <CheckCircle2 className="w-4 h-4 text-[#E6C792]" />
              <span>
                Booking Confirmed & Saved ·{' '}
                {blueprint.source === 'ai' ? 'Enhanced with Live AI' : 'Personalized Preview Generated'}
              </span>
            </div>

            <h1 className="font-display text-[clamp(2rem,4vw,3.2rem)] leading-[1.08] font-semibold tracking-tight text-[#FFFFFF]">
              {currentEvent.name}
            </h1>

            <p className="text-sm text-[#FFFCF4]/80 leading-relaxed max-w-2xl">
              Here is your customized event blueprint built directly from the details you entered — covering theme,
              palette, decor, venue layout, schedule, menu, vendors, tasks, games, multilingual invitations, and
              speeches.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
              <div className="p-3 rounded-xl bg-[#FFFFFF]/8 border border-[#FFFCF4]/12">
                <p className="text-[#E6C792] flex items-center gap-1.5 mb-1">
                  <CalendarDays className="w-3.5 h-3.5" /> Date
                </p>
                <p className="font-semibold text-[#FFFFFF]">{formatShortDate(currentEvent.date)}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#FFFFFF]/8 border border-[#FFFCF4]/12">
                <p className="text-[#E6C792] flex items-center gap-1.5 mb-1">
                  <Clock className="w-3.5 h-3.5" /> Duration
                </p>
                <p className="font-mono font-semibold text-[#FFFFFF]">
                  {currentEvent.startTime || '—'}–{currentEvent.endTime || '—'} ({duration})
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#FFFFFF]/8 border border-[#FFFCF4]/12">
                <p className="text-[#E6C792] flex items-center gap-1.5 mb-1">
                  <MapPin className="w-3.5 h-3.5" /> Venue
                </p>
                <p className="font-semibold text-[#FFFFFF] truncate">{currentEvent.venue}, {currentEvent.location}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#FFFFFF]/8 border border-[#FFFCF4]/12">
                <p className="text-[#E6C792] flex items-center gap-1.5 mb-1">
                  <Users className="w-3.5 h-3.5" /> Scale & Budget
                </p>
                <p className="font-mono font-semibold text-[#FFFFFF]">
                  {currentEvent.expectedGuests} · {formatINR(currentEvent.budget)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 print:hidden">
              <button
                type="button"
                onClick={handleEnhanceWithAI}
                disabled={enhancing}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#941C50] border border-[#C59E5B]/45 text-[#FFFCF4] text-xs font-semibold hover:bg-[#AD2460] disabled:opacity-60 cursor-pointer"
              >
                {enhancing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#E6C792]" />}
                {enhancing ? 'Generating Full AI Plan…' : 'Enhance All Sections with Live AI'}
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#FFFCF4]/30 text-[#FFFCF4] text-xs font-medium hover:bg-[#FFFCF4]/10 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Complete PDF Report
              </button>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#FFFCF4]/70">
                <Languages className="w-3.5 h-3.5 text-[#E6C792]" />
                {currentEvent.preferredLanguage}
              </span>
            </div>

            {enhanceMsg && (
              <p className="text-xs text-[#E6C792] font-medium pt-1">{enhanceMsg}</p>
            )}
            {enhanceError && (
              <p className="text-xs text-[#F4B4B4] pt-1">{enhanceError}</p>
            )}
          </div>

          <div className="lg:col-span-5">
            <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#C59E5B]/35 shadow-2xl">
              <MediaImage
                src={getCategoryImage(currentEvent.category)}
                alt={currentEvent.name}
                className="w-full h-full object-cover"
                fallbackLabel={currentEvent.category}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#14100F]/82 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium text-[#E6C792]">{currentEvent.category}</p>
                  <p className="font-display text-lg font-semibold text-[#FFFFFF]">
                    {blueprint.dna.themeName}
                  </p>
                </div>
                <div className="text-right font-mono text-xs text-[#FFFCF4]">
                  <p className="text-[#E6C792]">Per Guest</p>
                  <p className="font-semibold">{formatINR(Math.round(currentEvent.budget / Math.max(1, currentEvent.expectedGuests)))}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Blueprint Grid */}
      <main className="max-w-7xl mx-auto px-6 py-10 space-y-8">
        {/* 1. Theme, Palette, Decor & Venue Arrangements */}
        <section className="bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#1A1614]/10 pb-4">
            <div>
              <p className="text-xs font-semibold text-[#941C50] mb-1">01 · Creative Identity & Venue Design</p>
              <h2 className="font-display text-2xl font-semibold text-[#1A1614]">{blueprint.dna.themeName}</h2>
            </div>
            <p className="text-xs text-[#5E544F]">Dress Code: <span className="font-medium text-[#1A1614]">{blueprint.dna.dressCode}</span></p>
          </div>
          <p className="text-sm text-[#5E544F] leading-relaxed">{blueprint.dna.themeSummary}</p>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {blueprint.dna.colorPalette.map((swatch) => (
              <div key={swatch.hex + swatch.name} className="rounded-xl overflow-hidden border border-[#1A1614]/10 bg-[#FFFCF4]">
                <div className="h-16 w-full" style={{ backgroundColor: swatch.hex }} />
                <div className="p-3">
                  <p className="font-semibold text-xs text-[#1A1614]">{swatch.name}</p>
                  <p className="font-mono text-[11px] text-[#5E544F]">{swatch.hex}</p>
                  <p className="text-[11px] text-[#5E544F] mt-1 leading-snug">{swatch.usage}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#1A1614] mb-3">Decoration Ideas</h3>
              <ul className="space-y-2 text-sm text-[#5E544F]">
                {blueprint.dna.decorationIdeas.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#941C50] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold text-[#1A1614] mb-3">Venue Arrangements</h3>
              <ul className="space-y-2 text-sm text-[#5E544F]">
                {(blueprint.dna.venueArrangements || []).map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#C59E5B] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 2. Budget Breakdown + 3. Activity Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-5 bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 p-6 space-y-5">
            <div>
              <p className="text-xs font-semibold text-[#941C50] mb-1">02 · Budget & Expense Breakdown</p>
              <h2 className="font-display text-xl font-semibold text-[#1A1614]">
                {formatINR(blueprint.budget.totalBudget)} Allocation
              </h2>
            </div>
            <div className="space-y-3.5">
              {blueprint.budget.allocations.map((row) => (
                <div key={row.category}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-[#1A1614]">{row.category}</span>
                    <span className="font-mono tabular-nums text-[#5E544F]">
                      {row.percentage}% · {formatINR(row.plannedAmount)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#FDF7E4] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#941C50]"
                      style={{ width: `${Math.min(100, row.percentage * 2.7)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#5E544F] mt-1">{row.recommendation}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-7 bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 p-6 space-y-5">
            <div>
              <p className="text-xs font-semibold text-[#941C50] mb-1">03 · Detailed Event Schedule</p>
              <h2 className="font-display text-xl font-semibold text-[#1A1614]">
                Run-of-Show Timeline ({duration})
              </h2>
              <p className="text-xs text-[#5E544F] mt-1">{blueprint.schedulePlan.summary}</p>
            </div>
            <div className="divide-y divide-[#1A1614]/8">
              {blueprint.schedulePlan.slots.map((slot, i) => (
                <div key={i} className="py-3 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-5">
                  <div className="w-28 shrink-0">
                    <p className="font-mono text-xs font-semibold text-[#941C50]">{slot.time}</p>
                    <p className="font-mono text-[11px] text-[#5E544F]">{slot.duration}</p>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-[#1A1614]">{slot.title}</p>
                    <p className="text-xs text-[#5E544F] mt-0.5">{slot.description}</p>
                    <p className="text-[11px] text-[#9E7434] mt-1">
                      Zone: {slot.zone} · Lead: {slot.lead}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* 4. Food Menu + 5. Vendors & Equipment */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#941C50] mb-1 flex items-center gap-1.5">
                  <UtensilsCrossed className="w-3.5 h-3.5" /> 04 · Recommended Food Menu
                </p>
                <h2 className="font-display text-xl font-semibold text-[#1A1614]">{blueprint.foodMenu.dietaryFocus}</h2>
              </div>
              <span className="font-mono text-xs font-semibold text-[#941C50] shrink-0">
                ~{formatINR(blueprint.foodMenu.estimatedPerPlateINR)}/plate
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {[
                { title: 'Welcome Drinks', items: blueprint.foodMenu.welcomeDrinks },
                { title: 'Starters', items: blueprint.foodMenu.starters },
                { title: 'Main Course', items: blueprint.foodMenu.mainCourse },
                { title: 'Live Counters', items: blueprint.foodMenu.liveCounters },
                { title: 'Desserts', items: blueprint.foodMenu.desserts },
              ].map((c) => (
                <div key={c.title} className="p-3.5 rounded-xl bg-[#FFFCF4] border border-[#1A1614]/8">
                  <p className="font-semibold text-[#1A1614] mb-1.5">{c.title}</p>
                  <ul className="space-y-1 text-[#5E544F]">
                    {c.items.map((dish, idx) => (
                      <li key={idx}>• {dish}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="text-xs text-[#5E544F] border-t border-[#1A1614]/10 pt-3">{blueprint.foodMenu.serviceNote}</p>
          </section>

          <section className="lg:col-span-6 bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 p-6 space-y-4">
            <div>
              <p className="text-xs font-semibold text-[#941C50] mb-1 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" /> 05 · Vendors, Equipment & Staffing
              </p>
              <h2 className="font-display text-xl font-semibold text-[#1A1614]">Resource Allocation Plan</h2>
            </div>
            <div className="divide-y divide-[#1A1614]/8 text-xs">
              {blueprint.resourcePlan.vendors.map((v, i) => (
                <div key={i} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#1A1614]">{v.role} · <span className="font-normal text-[#9E7434]">{v.bookBefore}</span></p>
                    <p className="text-[#5E544F] mt-0.5">{v.scope}</p>
                  </div>
                  <span className="font-mono font-semibold text-[#1A1614] shrink-0">{formatINR(v.estimatedCostINR)}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#1A1614]/10 text-xs">
              <div>
                <p className="font-semibold text-[#1A1614] mb-1.5">Key Equipment</p>
                <ul className="space-y-1 text-[#5E544F]">
                  {blueprint.resourcePlan.equipment.map((eq, i) => (
                    <li key={i}>• {eq.item} ({eq.quantity})</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-[#1A1614] mb-1.5">Staffing Crew</p>
                <ul className="space-y-1 text-[#5E544F]">
                  {blueprint.resourcePlan.staffing.map((st, i) => (
                    <li key={i}>• {st.role} ×{st.count}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>

        {/* 6. Games & Entertainment + 7. Organizer Task Allocation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 p-6 space-y-4">
            <div>
              <p className="text-xs font-semibold text-[#941C50] mb-1 flex items-center gap-1.5">
                <Gamepad2 className="w-3.5 h-3.5" /> 06 · Games, Activities & Entertainment
              </p>
              <h2 className="font-display text-xl font-semibold text-[#1A1614]">Engagement Lineup</h2>
            </div>
            <div className="space-y-3 text-xs">
              {[...blueprint.entertainmentPlan.icebreakers, ...blueprint.entertainmentPlan.mainActivities].map((act, i) => (
                <div key={i} className="p-3.5 rounded-xl bg-[#FFFCF4] border border-[#1A1614]/8">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-[#1A1614]">{act.name}</p>
                    <span className="font-mono text-[#941C50]">{act.duration}</span>
                  </div>
                  <p className="text-[#5E544F] mt-1">{act.description}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-6 bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 p-6 space-y-4">
            <div>
              <p className="text-xs font-semibold text-[#941C50] mb-1 flex items-center gap-1.5">
                <ListChecks className="w-3.5 h-3.5" /> 07 · Organizer Task Allocation
              </p>
              <h2 className="font-display text-xl font-semibold text-[#1A1614]">Action Checklist</h2>
            </div>
            <div className="divide-y divide-[#1A1614]/8 text-xs">
              {blueprint.tasks.map((task, i) => (
                <div key={i} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#1A1614]">{task.title}</p>
                    <p className="text-[#5E544F] mt-0.5">{task.phase} · Assignee: {task.assignee}</p>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#941C50] shrink-0">
                    {task.priority}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* 8. Multilingual Invitations (WhatsApp, Email, Social) & Speeches */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <p className="text-xs font-semibold text-[#941C50] mb-1">08 · Multilingual Invitations ({currentEvent.preferredLanguage})</p>
                <h2 className="font-display text-xl font-semibold text-[#1A1614]">WhatsApp, Email & Social Copy</h2>
              </div>
              <div className="flex gap-1 bg-[#FDF7E4] p-1 rounded-lg text-xs">
                {([
                  { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
                  { id: 'email', label: 'Email', icon: Mail },
                  { id: 'social', label: 'Social', icon: Share2 },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setInviteTab(t.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      inviteTab === t.id ? 'bg-[#1A1614] text-[#FFFCF4]' : 'text-[#5E544F]'
                    }`}
                  >
                    <t.icon className="w-3 h-3" />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {inviteTab === 'whatsapp' && (
              <div className="p-4 rounded-xl bg-[#FFFCF4] border border-[#1A1614]/10 space-y-3 text-xs">
                <p className="whitespace-pre-line leading-relaxed text-[#1A1614]">{blueprint.posterConcept.whatsappBlurb}</p>
                <button
                  type="button"
                  onClick={() => copyText('wa', blueprint.posterConcept.whatsappBlurb)}
                  className="inline-flex items-center gap-1.5 text-[#941C50] font-semibold hover:underline cursor-pointer"
                >
                  {copiedKey === 'wa' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'wa' ? 'Copied' : 'Copy WhatsApp Invite'}
                </button>
              </div>
            )}

            {inviteTab === 'email' && (
              <div className="p-4 rounded-xl bg-[#FFFCF4] border border-[#1A1614]/10 space-y-3 text-xs">
                <p className="font-semibold text-[#1A1614]">Subject: {blueprint.posterConcept.emailSubject}</p>
                <p className="whitespace-pre-line leading-relaxed text-[#1A1614]">{blueprint.posterConcept.emailBody}</p>
                <button
                  type="button"
                  onClick={() => copyText('em', `Subject: ${blueprint.posterConcept.emailSubject}\n\n${blueprint.posterConcept.emailBody}`)}
                  className="inline-flex items-center gap-1.5 text-[#941C50] font-semibold hover:underline cursor-pointer"
                >
                  {copiedKey === 'em' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'em' ? 'Copied' : 'Copy Email Invite'}
                </button>
              </div>
            )}

            {inviteTab === 'social' && (
              <div className="p-4 rounded-xl bg-[#FFFCF4] border border-[#1A1614]/10 space-y-3 text-xs">
                <p className="whitespace-pre-line leading-relaxed text-[#1A1614]">{blueprint.posterConcept.socialCaption}</p>
                <p className="text-[#941C50] font-medium">{(blueprint.posterConcept.socialHashtags || []).join(' ')}</p>
                <button
                  type="button"
                  onClick={() => copyText('soc', `${blueprint.posterConcept.socialCaption}\n${(blueprint.posterConcept.socialHashtags || []).join(' ')}`)}
                  className="inline-flex items-center gap-1.5 text-[#941C50] font-semibold hover:underline cursor-pointer"
                >
                  {copiedKey === 'soc' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'soc' ? 'Copied' : 'Copy Social Post'}
                </button>
              </div>
            )}
          </section>

          <section className="lg:col-span-6 bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 p-6 space-y-4">
            <div>
              <p className="text-xs font-semibold text-[#941C50] mb-1 flex items-center gap-1.5">
                <Mic2 className="w-3.5 h-3.5" /> 09 · Speeches & Announcements ({blueprint.speechesPlan.language})
              </p>
              <h2 className="font-display text-xl font-semibold text-[#1A1614]">Stage Script Preview</h2>
            </div>
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#FFFCF4] border border-[#1A1614]/8">
                <p className="font-semibold text-[#1A1614] mb-1">Welcome Speech</p>
                <p className="text-[#5E544F] leading-relaxed">{blueprint.speechesPlan.welcomeSpeech}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FFFCF4] border border-[#1A1614]/8">
                <p className="font-semibold text-[#1A1614] mb-1">Opening Announcement</p>
                <p className="text-[#5E544F] leading-relaxed">{blueprint.speechesPlan.openingAnnouncement}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FFFCF4] border border-[#1A1614]/8">
                <p className="font-semibold text-[#1A1614] mb-1">Closing Vote of Thanks</p>
                <p className="text-[#5E544F] leading-relaxed">{blueprint.speechesPlan.closingVoteOfThanks}</p>
              </div>
            </div>
          </section>
        </div>

        {/* Bottom Action Strip */}
        <section className="bg-[#941C50] text-[#FFFCF4] rounded-2xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 print:hidden">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#FFFFFF]">
              Ready to customize posters, guests, RSVP links & tasks?
            </h2>
            <p className="text-sm text-[#FFFCF4]/82 mt-1">
              Your event is saved inside your ENE-Repeat workspace where you can edit every detail, share QR passes, and run live updates.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onBookAnother}
              className="px-5 py-2.5 rounded-lg border border-[#FFFCF4]/35 text-sm font-medium text-[#FFFCF4] hover:bg-[#FFFCF4]/10 cursor-pointer"
            >
              Book Another
            </button>
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#FFFCF4] text-[#941C50] text-sm font-semibold hover:bg-[#FDF7E4] cursor-pointer"
            >
              Open Full Workspace
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
