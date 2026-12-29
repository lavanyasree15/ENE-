import { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CalendarPlus, Download, FileText, Loader2, Sparkles } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatINR, formatShortDate } from '../../lib/format';
import type { EventDoc, ReportPayload } from '../../lib/types';

interface ReportsSectionProps {
  event: EventDoc | null;
  events?: EventDoc[];
  onSelectEvent?: (eventId: string) => void;
  onOpenEvents?: () => void;
  onLoadStarter?: () => void;
  loadingStarter?: boolean;
}

const REPORT_BLUEPRINT_SECTIONS = [
  { title: 'Theme & Venue Layout', desc: 'Color palette, dress code, ambience direction, decor elements, and zone layout.' },
  { title: 'Budget Breakdown', desc: 'Itemized planned vs. actual spend across every category with percentage shares.' },
  { title: 'Activity Timeline', desc: 'Minute-by-minute run-of-show slots with durations, zones, and team leads.' },
  { title: 'Food Menu', desc: 'Welcome drinks, starters, mains, live counters, desserts, and per-plate estimate.' },
  { title: 'Vendors & Equipment', desc: 'Vendor roles, booking deadlines, cost estimates, and equipment checklists.' },
  { title: 'Games & Entertainment', desc: 'Icebreakers, main activities, stage performances, and timing cues.' },
  { title: 'Guests & Check-In', desc: 'RSVP statuses, plus-ones, meal count totals, and live arrival check-ins.' },
  { title: 'Invites, Script & Sentiment', desc: 'WhatsApp/email copy, host speeches, and post-event guest rating summaries.' },
];

export function ReportsSection({
  event,
  events = [],
  onSelectEvent,
  onOpenEvents,
  onLoadStarter,
  loadingStarter = false,
}: ReportsSectionProps) {
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!event) {
      setReport(null);
      return;
    }
    setLoading(true);
    setError('');
    apiRequest<ReportPayload>(`/api/events/${event.id}/report`)
      .then(setReport)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load report.'))
      .finally(() => setLoading(false));
  }, [event?.id]);

  if (!event) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#941C50] mb-1">
              Multi-Section PDF Export Blueprint
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
              Complete Event Management Report
            </h1>
            <p className="text-sm text-[#1A1614]/70 mt-1">
              Every event automatically compiles a shareable PDF report covering the eight sections below. Create or load an event to preview real numbers and export your PDF.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {onLoadStarter && events.length === 0 && (
              <button
                type="button"
                onClick={onLoadStarter}
                disabled={loadingStarter}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-[#1A1614] text-xs font-semibold hover:bg-[#FDF7E4] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loadingStarter ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#941C50]" />}
                Load Sample Events
              </button>
            )}
            {onOpenEvents && (
              <button
                type="button"
                onClick={onOpenEvents}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] transition-colors cursor-pointer"
              >
                <CalendarPlus className="w-4 h-4" />
                Create Event
              </button>
            )}
          </div>
        </div>

        {/* Summary Banner */}
        <div className="bg-[#1A1614] text-[#FFFCF4] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-[#E6C792] flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              Ready for Stakeholder & Vendor Sharing
            </p>
            <h2 className="font-display text-2xl font-semibold">8 Organized PDF Sections</h2>
            <p className="text-xs text-[#FFFCF4]/75">
              Automatically pulls live budget totals, tasks, guest meal counts, timelines, menus, and sentiment ratings from MongoDB Atlas.
            </p>
          </div>
          <div className="font-mono text-xs text-[#E6C792] bg-[#FFFCF4]/8 border border-[#FFFCF4]/15 rounded-lg px-4 py-3 shrink-0">
            Format: A4 Multi-Table PDF
          </div>
        </div>

        {/* Blueprint Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {REPORT_BLUEPRINT_SECTIONS.map((sec, idx) => (
            <div key={sec.title} className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5 flex flex-col gap-2">
              <span className="font-mono text-[11px] font-semibold text-[#941C50]">
                0{idx + 1}
              </span>
              <h3 className="font-display text-base font-semibold text-[#1A1614]">{sec.title}</h3>
              <p className="text-xs text-[#1A1614]/70 leading-relaxed">{sec.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  function downloadPdf() {
    if (!report) return;
    const doc = new jsPDF();
    const getLastY = () =>
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 72;

    // Header Band
    doc.setFillColor(20, 43, 70);
    doc.rect(0, 0, 210, 38, 'F');
    doc.setTextColor(245, 240, 230);
    doc.setFontSize(19);
    doc.text('ENE-Repeat Event Management Report', 14, 17);
    doc.setFontSize(10);
    doc.setTextColor(142, 214, 209);
    doc.text(`${report.event.name} · ${report.event.category} · ${report.event.location}`, 14, 26);
    doc.text(`Generated: ${new Date(report.generatedAt).toLocaleString()}`, 14, 33);

    // Core Summary Metrics
    doc.setTextColor(20, 43, 70);
    doc.setFontSize(10.5);
    doc.text(
      `Date: ${formatShortDate(report.event.date)}   |   Time: ${report.event.startTime || '—'} to ${report.event.endTime || '—'}   |   Venue: ${report.event.venue}`,
      14,
      48
    );
    doc.text(
      `Guests Expected: ${report.event.expectedGuests}   |   RSVP Confirmed: ${report.metrics.acceptedHeadcount}   |   Checked In: ${report.metrics.checkedInCount}`,
      14,
      55
    );
    doc.text(
      `Tasks Completed: ${report.metrics.completedTasks}/${report.metrics.totalTasks}   |   Budget: INR ${report.budget.totalBudget.toLocaleString('en-IN')}   |   Avg Rating: ${report.metrics.averageRating || 'N/A'} / 5`,
      14,
      62
    );

    let y = 72;

    if (report.event.dna) {
      autoTable(doc, {
        startY: y,
        head: [['Theme & Creative Identity', 'Details']],
        body: [
          ['Theme Name', report.event.dna.themeName],
          ['Summary', report.event.dna.themeSummary],
          ['Dress Code', report.event.dna.dressCode],
          ['Ambience', report.event.dna.ambience],
          ['Color Palette', report.event.dna.colorPalette.map((c) => `${c.name} (${c.hex})`).join(', ')],
          ['Decorations', report.event.dna.decorationIdeas.join(' • ')],
          ...(report.event.dna.venueArrangements?.length
            ? [['Venue Arrangements', report.event.dna.venueArrangements.join(' • ')]]
            : []),
        ],
        headStyles: { fillColor: [20, 43, 70] },
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        columnStyles: { 0: { cellWidth: 42, fontStyle: 'bold' } },
      });
      y = getLastY() + 8;
    }

    autoTable(doc, {
      startY: y,
      head: [['Budget Category', 'Share %', 'Planned (INR)', 'Actual (INR)']],
      body: report.budget.allocations.map((a) => [
        a.category,
        `${a.percentage}%`,
        a.plannedAmount.toLocaleString('en-IN'),
        a.actualAmount.toLocaleString('en-IN'),
      ]),
      headStyles: { fillColor: [148, 28, 80] },
      styles: { fontSize: 8.5 },
    });
    y = getLastY() + 8;

    if (report.event.schedulePlan?.slots?.length) {
      autoTable(doc, {
        startY: y,
        head: [['Time', 'Duration', 'Activity', 'Zone', 'Lead']],
        body: report.event.schedulePlan.slots.map((s) => [s.time, s.duration, s.title, s.zone, s.lead]),
        headStyles: { fillColor: [44, 126, 121] },
        styles: { fontSize: 8.2 },
      });
      y = getLastY() + 8;
    }

    if (report.event.foodMenu) {
      const m = report.event.foodMenu;
      autoTable(doc, {
        startY: y,
        head: [[`Food Menu — ${m.dietaryFocus} (Est. INR ${m.estimatedPerPlateINR.toLocaleString('en-IN')}/plate)`, 'Selections']],
        body: [
          ['Welcome Drinks', m.welcomeDrinks.join(', ')],
          ['Starters', m.starters.join(', ')],
          ['Main Course', m.mainCourse.join(', ')],
          ['Live Counters', m.liveCounters.join(', ')],
          ['Desserts', m.desserts.join(', ')],
        ],
        headStyles: { fillColor: [20, 43, 70] },
        styles: { fontSize: 8.2 },
        columnStyles: { 0: { cellWidth: 48, fontStyle: 'bold' } },
      });
      y = getLastY() + 8;
    }

    if (report.event.resourcePlan) {
      autoTable(doc, {
        startY: y,
        head: [['Vendor Role', 'Scope', 'Book Before', 'Priority', 'Est. INR']],
        body: report.event.resourcePlan.vendors.map((v) => [
          v.role,
          v.scope,
          v.bookBefore,
          v.priority,
          v.estimatedCostINR.toLocaleString('en-IN'),
        ]),
        headStyles: { fillColor: [148, 28, 80] },
        styles: { fontSize: 8 },
      });
      y = getLastY() + 8;

      if (report.event.resourcePlan.equipment.length) {
        autoTable(doc, {
          startY: y,
          head: [['Equipment Item', 'Qty', 'Zone', 'Purpose']],
          body: report.event.resourcePlan.equipment.map((eq) => [eq.item, eq.quantity, eq.zone, eq.purpose]),
          headStyles: { fillColor: [44, 126, 121] },
          styles: { fontSize: 8 },
        });
        y = getLastY() + 8;
      }
    }

    if (report.event.entertainmentPlan) {
      const ep = report.event.entertainmentPlan;
      autoTable(doc, {
        startY: y,
        head: [['Games & Entertainment', 'Timing / Duration', 'Details']],
        body: [
          ...ep.icebreakers.map((i) => [`Icebreaker: ${i.name}`, i.duration, i.description]),
          ...ep.mainActivities.map((a) => [`Activity: ${a.name}`, `${a.duration} (${a.energy})`, a.description]),
          ...ep.entertainmentIdeas.map((e) => [`Act: ${e.act}`, e.slotTiming, `${e.vibe} (Est. INR ${e.estimatedCostINR.toLocaleString('en-IN')})`]),
        ],
        headStyles: { fillColor: [20, 43, 70] },
        styles: { fontSize: 8 },
      });
      y = getLastY() + 8;
    }

    if (report.tasks.length > 0) {
      autoTable(doc, {
        startY: y,
        head: [['Task', 'Phase', 'Assignee', 'Priority', 'Status']],
        body: report.tasks.slice(0, 25).map((t) => [t.title, t.phase, t.assignee || 'Unassigned', t.priority, t.status]),
        headStyles: { fillColor: [44, 126, 121] },
        styles: { fontSize: 8 },
      });
      y = getLastY() + 8;
    }

    if (report.guests && report.guests.length > 0) {
      autoTable(doc, {
        startY: y,
        head: [['Guest Name', 'Group', 'RSVP', 'Plus Ones', 'Meal', 'Checked In']],
        body: report.guests.slice(0, 30).map((g) => [
          g.name,
          g.group,
          g.rsvpStatus,
          String(g.plusOnes),
          g.mealPreference,
          g.checkedIn ? 'Yes' : 'No',
        ]),
        headStyles: { fillColor: [20, 43, 70] },
        styles: { fontSize: 8 },
      });
      y = getLastY() + 8;
    }

    if (report.event.posterConcept || report.event.speechesPlan || report.sentiment) {
      const rows: string[][] = [];
      if (report.event.posterConcept) {
        rows.push([
          `WhatsApp Invite (${report.event.posterConcept.language || report.event.preferredLanguage})`,
          report.event.posterConcept.whatsappBlurb,
        ]);
        if (report.event.posterConcept.emailSubject) {
          rows.push(['Email Subject', report.event.posterConcept.emailSubject]);
        }
        if (report.event.posterConcept.socialCaption) {
          rows.push(['Social Caption', report.event.posterConcept.socialCaption]);
        }
      }
      if (report.event.speechesPlan) {
        rows.push([`Opening (${report.event.speechesPlan.language})`, report.event.speechesPlan.openingAnnouncement]);
        rows.push(['Welcome Speech', report.event.speechesPlan.welcomeSpeech]);
      }
      if (report.sentiment) {
        rows.push([
          'Guest Sentiment',
          `${report.sentiment.overallMood} (${report.sentiment.positivePercent}% positive, ${report.sentiment.neutralPercent}% neutral, ${report.sentiment.negativePercent}% negative)`,
        ]);
      }
      autoTable(doc, {
        startY: y,
        head: [['Invitations, Script & Post-Event Notes', 'Summary']],
        body: rows,
        headStyles: { fillColor: [148, 28, 80] },
        styles: { fontSize: 8 },
        columnStyles: { 0: { cellWidth: 46, fontStyle: 'bold' } },
      });
    }

    const safe = report.event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'event';
    doc.save(`${safe}-complete-management-report.pdf`);
  }

  const mealEntries = Object.entries(report?.guestMealCounts || {});
  const includedCount = [
    Boolean(report?.event.dna),
    Boolean(report?.event.schedulePlan),
    Boolean(report?.event.foodMenu),
    Boolean(report?.event.resourcePlan),
    Boolean(report?.event.entertainmentPlan),
    Boolean(report?.event.speechesPlan),
    Boolean(report?.tasks.length),
    Boolean(report?.sentiment),
  ].filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#941C50] mb-1">
            {event.name} · {includedCount} sections ready for PDF export
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
            Complete Event Management Report
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {events.length > 0 && onSelectEvent && (
            <select
              aria-label="Select event for report"
              value={event.id}
              onChange={(e) => onSelectEvent(e.target.value)}
              className="px-3 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/15 text-xs font-medium text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={downloadPdf}
            disabled={!report}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download Complete PDF Report
          </button>
        </div>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}
      {loading && <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#1A1614]" /></div>}

      {report && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <p className="text-xs text-[#1A1614]/60">Planned Budget</p>
              <p className="font-mono tabular-nums text-xl font-semibold text-[#1A1614] mt-1">
                {formatINR(report.budget.totalBudget)}
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <p className="text-xs text-[#1A1614]/60">Actual Recorded</p>
              <p className="font-mono tabular-nums text-xl font-semibold text-[#9E7434] mt-1">
                {formatINR(report.budget.actualTotal)}
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <p className="text-xs text-[#1A1614]/60">Guest Check-In</p>
              <p className="font-mono tabular-nums text-xl font-semibold text-[#941C50] mt-1">
                {report.metrics.checkedInCount} / {report.metrics.acceptedHeadcount}
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <p className="text-xs text-[#1A1614]/60">Tasks & Rating</p>
              <p className="font-mono tabular-nums text-xl font-semibold text-[#1A1614] mt-1">
                {report.metrics.completedTasks}/{report.metrics.totalTasks} · {report.metrics.averageRating || '—'}★
              </p>
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
            <h2 className="font-display text-base font-semibold text-[#1A1614] mb-3">
              Included Report Sections
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              {[
                { label: 'Theme & Venue Layout', ready: Boolean(report.event.dna) },
                { label: 'Budget Breakdown', ready: true },
                { label: 'Activity Timeline', ready: Boolean(report.event.schedulePlan?.slots?.length) },
                { label: 'Food Menu', ready: Boolean(report.event.foodMenu) },
                { label: 'Vendors & Equipment', ready: Boolean(report.event.resourcePlan) },
                { label: 'Games & Entertainment', ready: Boolean(report.event.entertainmentPlan) },
                { label: 'Speeches & Announcements', ready: Boolean(report.event.speechesPlan) },
                { label: 'Guest Sentiment', ready: Boolean(report.sentiment) },
              ].map((s) => (
                <div
                  key={s.label}
                  className={`px-3 py-2 rounded-lg border flex items-center justify-between ${
                    s.ready
                      ? 'bg-[#F7E8EE]/35 border-[#941C50]/30 text-[#1A1614]'
                      : 'bg-[#FFFCF4] border-[#1A1614]/10 text-[#1A1614]/55'
                  }`}
                >
                  <span className="truncate font-medium">{s.label}</span>
                  <span className="font-mono text-[10px] ml-2">{s.ready ? 'Ready' : 'Pending'}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#1A1614]/10 font-display text-base font-semibold text-[#1A1614]">
                Budget Breakdown
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#1A1614]/10 text-[#1A1614]/60">
                    <th className="py-3 px-5">Category</th>
                    <th className="py-3 px-4 text-right">Share</th>
                    <th className="py-3 px-4 text-right">Planned</th>
                    <th className="py-3 px-5 text-right">Actual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A1614]/8 font-mono tabular-nums">
                  {report.budget.allocations.map((a) => (
                    <tr key={a.category}>
                      <td className="py-3 px-5 font-sans font-medium text-[#1A1614]">{a.category}</td>
                      <td className="py-3 px-4 text-right">{a.percentage}%</td>
                      <td className="py-3 px-4 text-right">{formatINR(a.plannedAmount)}</td>
                      <td className="py-3 px-5 text-right">{formatINR(a.actualAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <h3 className="font-display text-base font-semibold text-[#1A1614] mb-3">
                Guest Meal Counts
              </h3>
              {mealEntries.length === 0 ? (
                <p className="text-xs text-[#1A1614]/60">No active guest RSVP entries yet.</p>
              ) : (
                <ul className="divide-y divide-[#1A1614]/8 text-xs">
                  {mealEntries.map(([meal, count]) => (
                    <li key={meal} className="py-2.5 flex items-center justify-between">
                      <span className="font-medium text-[#1A1614]">{meal}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#941C50]">{count}</span>
                    </li>
                  ))}
                </ul>
              )}
              {report.event.foodMenu && (
                <p className="mt-4 pt-3 border-t border-[#1A1614]/10 text-[11px] text-[#1A1614]/70">
                  Est. menu: {formatINR(report.event.foodMenu.estimatedPerPlateINR)}/plate ({report.event.foodMenu.dietaryFocus})
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
