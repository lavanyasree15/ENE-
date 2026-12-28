import { ArrowRight, CalendarPlus, Loader2, Mic, Sparkles, Wand2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { daysUntil, formatINR, formatRelativeTime, formatShortDate } from '../../lib/format';
import { getCategoryImage } from '../../lib/media';
import type { DashboardPayload, EventDoc, SafeUser, WorkspaceSection } from '../../lib/types';
import { MediaImage } from '../MediaImage';

interface OverviewSectionProps {
  user: SafeUser;
  dashboard: DashboardPayload | null;
  loading: boolean;
  loadingStarter: boolean;
  onLoadStarter: () => void;
  onNavigate: (section: WorkspaceSection) => void;
  onSelectEvent: (event: EventDoc, target?: WorkspaceSection) => void;
}

export function OverviewSection({
  user,
  dashboard,
  loading,
  loadingStarter,
  onLoadStarter,
  onNavigate,
  onSelectEvent,
}: OverviewSectionProps) {
  if (loading && !dashboard) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-xl bg-[#FDF7E4]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-xl bg-[#FDF7E4]" />
          ))}
        </div>
        <div className="h-64 rounded-xl bg-[#FDF7E4]" />
      </div>
    );
  }

  const stats = dashboard?.stats ?? {
    totalEvents: 0,
    upcomingEvents: 0,
    completedEvents: 0,
    pendingTasks: 0,
    totalGuests: 0,
    confirmedGuests: 0,
    totalBudget: 0,
    totalActual: 0,
  };
  const events = dashboard?.events ?? [];
  const activity = dashboard?.activity ?? [];
  const budgets = dashboard?.budgets ?? [];

  const budgetChartData = events.slice(0, 6).map((evt) => {
    const b = budgets.find((item) => item.eventId === evt.id);
    return {
      name: evt.name.length > 18 ? `${evt.name.slice(0, 16)}…` : evt.name,
      Planned: evt.budget,
      Actual: b?.actualTotal ?? 0,
    };
  });

  return (
    <div className="space-y-8">
      {/* Header Welcome */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#941C50] mb-1">
            {user.organization ? `${user.organization} · ` : ''}Organizer Workspace
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
            Welcome back, {user.name.split(' ')[0]}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('voice')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#1A1614]/20 bg-[#FFFFFF] text-xs font-medium text-[#1A1614] hover:border-[#1A1614]/45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5 text-[#941C50]" />
            Voice Draft
          </button>
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-medium hover:bg-[#2E2724] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            New Event
          </button>
        </div>
      </div>

      {/* Empty State with Starter Workspace */}
      {events.length === 0 ? (
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#1A1614]/12 p-8 md:p-12 text-center">
          <h2 className="font-display text-2xl font-semibold text-[#1A1614] mb-2">
            Start your first celebration
          </h2>
          <p className="text-sm text-[#1A1614]/70 max-w-lg mx-auto mb-7 leading-relaxed">
            Create an event from scratch, draft one by voice in English or Telugu, or load three starter events
            (a college farewell, coastal wedding, and completed summit) to explore budgets, tasks, RSVP links, and AI tools right away.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onLoadStarter}
              disabled={loadingStarter}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C59E5B] text-[#14100F] text-sm font-semibold hover:bg-[#D6B06E] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loadingStarter ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Load Starter Events
            </button>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-sm font-medium hover:bg-[#2E2724] transition-colors cursor-pointer"
            >
              Create Custom Event
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <p className="text-xs text-[#1A1614]/65">Total Events</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#1A1614] mt-2">
                {stats.totalEvents}
              </p>
              <p className="text-xs text-[#941C50] mt-1">
                {stats.upcomingEvents} active · {stats.completedEvents} completed
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <p className="text-xs text-[#1A1614]/65">Pending Tasks</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#1A1614] mt-2">
                {stats.pendingTasks}
              </p>
              <p className="text-xs text-[#1A1614]/60 mt-1">Synced live across tabs</p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <p className="text-xs text-[#1A1614]/65">Confirmed Guests</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#1A1614] mt-2">
                {stats.confirmedGuests}
              </p>
              <p className="text-xs text-[#1A1614]/60 mt-1">
                of {stats.totalGuests} invited headcount
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <p className="text-xs text-[#1A1614]/65">Budget Overview</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#1A1614] mt-2">
                {formatINR(stats.totalBudget)}
              </p>
              <p className="text-xs text-[#1A1614]/60 mt-1">
                {formatINR(stats.totalActual)} recorded spend
              </p>
            </div>
          </div>

          {/* Budget Chart + Activity Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#1A1614]">Planned vs Recorded Spend</h2>
                  <p className="text-xs text-[#1A1614]/60">Across your active and completed events</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('budget')}
                  className="text-xs font-medium text-[#941C50] hover:underline cursor-pointer"
                >
                  Open Budget Slider
                </button>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={budgetChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#FDF7E4" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#1A1614' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#1A1614' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => (v >= 100000 ? `${(v / 100000).toFixed(1)}L` : `${Math.round(v / 1000)}k`)}
                    />
                    <Tooltip
                      formatter={(val) => formatINR(Number(val))}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: 'rgba(20,43,70,0.15)',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="Planned" fill="#1A1614" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Actual" fill="#C59E5B" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-lg font-semibold text-[#1A1614]">Recent Activity</h2>
                <span className="text-xs text-[#1A1614]/55">Latest updates</span>
              </div>
              {activity.length === 0 ? (
                <p className="text-sm text-[#1A1614]/60 my-auto text-center py-8">
                  Updates from tasks, budgets, and RSVPs will appear here.
                </p>
              ) : (
                <div className="divide-y divide-[#1A1614]/8 overflow-y-auto max-h-64 pr-1">
                  {activity.slice(0, 7).map((item) => (
                    <div key={item.id} className="py-3 first:pt-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-xs font-semibold text-[#1A1614]">{item.action}</p>
                        <span className="font-mono text-[11px] text-[#1A1614]/50 shrink-0 tabular-nums">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[#1A1614]/70 mt-0.5 line-clamp-2">{item.detail}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Your Events Strip */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-semibold text-[#1A1614]">Your Events</h2>
              <button
                type="button"
                onClick={() => onNavigate('events')}
                className="text-xs font-medium text-[#941C50] hover:underline cursor-pointer"
              >
                Manage All
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {events.map((evt) => {
                const days = daysUntil(evt.date);
                return (
                  <div
                    key={evt.id}
                    className="bg-[#FFFFFF] rounded-xl border border-[#1A1614]/10 overflow-hidden flex flex-col hover:border-[#1A1614]/30 transition-colors"
                  >
                    <div className="h-36 overflow-hidden bg-[#1A1614]">
                      <MediaImage
                        src={getCategoryImage(evt.category)}
                        alt={evt.name}
                        className="w-full h-full object-cover"
                        fallbackLabel={evt.category}
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-xs text-[#941C50] font-medium mb-1">
                          {evt.category} · {evt.status}
                          {days !== null && days >= 0 ? ` · ${days}d left` : ''}
                        </p>
                        <h3 className="font-display text-lg font-semibold text-[#1A1614] leading-snug">
                          {evt.name}
                        </h3>
                        <p className="text-xs text-[#1A1614]/65 mt-1">
                          {formatShortDate(evt.date)} · {evt.venue}
                        </p>
                        <p className="font-mono tabular-nums text-xs text-[#1A1614]/80 mt-2">
                          {evt.expectedGuests} guests · {formatINR(evt.budget)}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 mt-4 pt-3 border-t border-[#1A1614]/10 text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => onSelectEvent(evt, 'dna')}
                          className="inline-flex items-center gap-1 text-[#1A1614] hover:text-[#941C50] cursor-pointer"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          Vibe Matcher
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectEvent(evt, 'tasks')}
                          className="inline-flex items-center gap-1 text-[#1A1614]/70 hover:text-[#1A1614] ml-auto cursor-pointer"
                        >
                          Open Workspace
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

    </div>
  );
}
