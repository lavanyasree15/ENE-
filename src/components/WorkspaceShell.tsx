import { useEffect, useRef, useState } from 'react';
import { BrandLogo } from './BrandLogo';
import {
  CalendarDays,
  CheckSquare,
  FileText,
  Gauge,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  Mic,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCircle2,
  Users,
  UtensilsCrossed,
  Wand2,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type {
  BudgetPlanDoc,
  DashboardPayload,
  EventCategory,
  EventDoc,
  GuestDoc,
  ReviewDoc,
  SafeUser,
  SentimentSummary,
  TaskDoc,
  WorkspaceSection,
} from '../lib/types';
import { AdminSection } from './workspace/AdminSection';
import { BudgetSection } from './workspace/BudgetSection';
import { EmergencySection } from './workspace/EmergencySection';
import { EventDnaSection } from './workspace/EventDnaSection';
import { EventsSection } from './workspace/EventsSection';
import { ExperiencePlanSection } from './workspace/ExperiencePlanSection';
import { GuestsSection } from './workspace/GuestsSection';
import { OverviewSection } from './workspace/OverviewSection';
import { PosterStudioSection } from './workspace/PosterStudioSection';
import { ProfileSection } from './workspace/ProfileSection';
import { ReportsSection } from './workspace/ReportsSection';
import { ReviewsSection } from './workspace/ReviewsSection';
import { SimulatorSection } from './workspace/SimulatorSection';
import { SurpriseSection } from './workspace/SurpriseSection';
import { TasksSection } from './workspace/TasksSection';
import { VoicePlannerSection } from './workspace/VoicePlannerSection';
import { DreamSpaceStudio } from './dreamspace/DreamSpaceStudio';

interface WorkspaceShellProps {
  user: SafeUser;
  token: string;
  presetCategory?: EventCategory;
  onClearPresetCategory?: () => void;
  onOpenPreview?: (payload: { event: EventDoc; budget: BudgetPlanDoc | null }) => void;
  onUserUpdated: (user: SafeUser) => void;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{
  id: WorkspaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'events', label: 'Events', icon: CalendarDays },
  { id: 'dreamspace', label: 'DreamSpace AI', icon: Layers },
  { id: 'dna', label: 'Vibe Matcher', icon: Wand2 },
  { id: 'experience', label: 'Menu, Vendors & Script', icon: UtensilsCrossed },
  { id: 'voice', label: 'Voice Planner', icon: Mic },
  { id: 'surprise', label: 'Surprise Me', icon: Sparkles },
  { id: 'posters', label: 'Poster Studio', icon: ImageIcon },
  { id: 'budget', label: 'Budget Slider', icon: SlidersHorizontal },
  { id: 'simulator', label: 'What-If Simulator', icon: Gauge },
  { id: 'emergency', label: 'Emergency Plan', icon: ShieldAlert },
  { id: 'tasks', label: 'Schedule & Tasks', icon: CheckSquare },
  { id: 'guests', label: 'Guests & Check-In', icon: Users },
  { id: 'reviews', label: 'Reviews & Sentiment', icon: MessageSquareQuote },
  { id: 'reports', label: 'Reports (PDF)', icon: FileText },
];

export function WorkspaceShell({
  user,
  token,
  presetCategory,
  onClearPresetCategory,
  onOpenPreview: _onOpenPreview,
  onUserUpdated,
  onLogout,
}: WorkspaceShellProps) {
  const [section, setSection] = useState<WorkspaceSection>(presetCategory ? 'events' : 'overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loadingDash, setLoadingDash] = useState(true);
  const [loadingStarter, setLoadingStarter] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [eventBudget, setEventBudget] = useState<BudgetPlanDoc | null>(null);
  const [tasks, setTasks] = useState<TaskDoc[]>([]);
  const [guests, setGuests] = useState<GuestDoc[]>([]);
  const [reviews, setReviews] = useState<ReviewDoc[]>([]);
  const [sentiment, setSentiment] = useState<SentimentSummary | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [autoFocusDreamspace, setAutoFocusDreamspace] = useState(false);
  const [pendingDreamspaceEvent, setPendingDreamspaceEvent] = useState<EventDoc | null>(null);
  const [pendingDreamspaceBudget, setPendingDreamspaceBudget] = useState<BudgetPlanDoc | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const events = dashboard?.events ?? [];
  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? events[0] ?? null;

  async function refreshDashboard() {
    setLoadingDash(true);
    try {
      const res = await apiRequest<DashboardPayload>('/api/dashboard');
      setDashboard(res);
      if (!selectedEventId && res.events.length > 0) {
        setSelectedEventId(res.events[0].id);
      } else if (selectedEventId && !res.events.some((e) => e.id === selectedEventId)) {
        setSelectedEventId(res.events[0]?.id || '');
      }
    } catch {
      // Handled gracefully
    } finally {
      setLoadingDash(false);
    }
  }

  async function loadEventDetails(eventId: string) {
    if (!eventId) {
      setEventBudget(null);
      setTasks([]);
      setGuests([]);
      setReviews([]);
      setSentiment(null);
      return;
    }
    try {
      const res = await apiRequest<{
        event: EventDoc;
        budget: BudgetPlanDoc;
        tasks: TaskDoc[];
        guests: GuestDoc[];
        reviews: ReviewDoc[];
        sentiment: SentimentSummary | null;
      }>(`/api/events/${eventId}`);
      setEventBudget(res.budget);
      setTasks(res.tasks);
      setGuests(res.guests);
      setReviews(res.reviews);
      setSentiment(res.sentiment);
    } catch {
      // Ignore
    }
  }

  useEffect(() => {
    refreshDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedEvent?.id) {
      loadEventDetails(selectedEvent.id);
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'subscribe', eventId: selectedEvent.id }));
      }
    }
  }, [selectedEvent?.id]);

  // Real WebSocket connection with automatic reconnect and idempotent state updates
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | undefined;

    function connect() {
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const socket = new WebSocket(`${proto}://${window.location.host}/ws`);
      wsRef.current = socket;

      socket.onopen = () => {
        socket.send(JSON.stringify({ type: 'auth', token }));
      };

      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as {
            type: string;
            eventId?: string;
            data?: Record<string, unknown>;
          };
          if (msg.type === 'auth:ok') {
            setWsConnected(true);
            if (selectedEventId) {
              socket.send(JSON.stringify({ type: 'subscribe', eventId: selectedEventId }));
            }
          } else if (msg.type === 'task:created' && msg.data?.task) {
            const incoming = msg.data.task as TaskDoc;
            setTasks((prev) => (prev.some((t) => t.id === incoming.id) ? prev : [incoming, ...prev]));
          } else if (msg.type === 'task:updated' && msg.data?.task) {
            const incoming = msg.data.task as TaskDoc;
            setTasks((prev) => prev.map((t) => (t.id === incoming.id ? incoming : t)));
          } else if (msg.type === 'task:deleted' && msg.data?.id) {
            const id = String(msg.data.id);
            setTasks((prev) => prev.filter((t) => t.id !== id));
          } else if ((msg.type === 'guest:updated' || msg.type === 'rsvp:received') && msg.data?.guest) {
            const incoming = msg.data.guest as GuestDoc;
            setGuests((prev) =>
              prev.some((g) => g.id === incoming.id)
                ? prev.map((g) => (g.id === incoming.id ? incoming : g))
                : [incoming, ...prev]
            );
          } else if (msg.type === 'guest:deleted' && msg.data?.id) {
            const id = String(msg.data.id);
            setGuests((prev) => prev.filter((g) => g.id !== id));
          } else if (msg.type === 'review:created' && msg.data?.review) {
            const incoming = msg.data.review as ReviewDoc;
            setReviews((prev) => (prev.some((r) => r.id === incoming.id) ? prev : [incoming, ...prev]));
          }
        } catch {
          // Ignore malformed WS message
        }
      };

      socket.onclose = () => {
        setWsConnected(false);
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 4000);
        }
      };
    }

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [token, selectedEventId]);

  async function handleLoadStarter() {
    setLoadingStarter(true);
    try {
      await apiRequest('/api/dashboard/load-starter', { method: 'POST' });
      await refreshDashboard();
    } finally {
      setLoadingStarter(false);
    }
  }

  function handleSelectEvent(evt: EventDoc, target?: WorkspaceSection) {
    setSelectedEventId(evt.id);
    if (target) setSection(target);
  }

  function navigate(sec: WorkspaceSection) {
    setSection(sec);
    setMobileMenuOpen(false);
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#FFFFFF] text-[#1A1614] border-r border-[#1A1614]/10">
      <div className="px-4 py-3.5 flex items-center justify-between border-b border-[#1A1614]/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo className="w-8 h-8" variant="badge" />
          <div className="flex flex-col leading-none min-w-0">
            <span className="font-display text-lg font-bold tracking-tight text-[#1A1614] whitespace-nowrap">
              ENE-Repeat
            </span>
            <span className="text-[10px] font-medium tracking-[0.02em] text-[#941C50] whitespace-nowrap mt-0.5 truncate">
              Event N Experiences
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-[#1A1614]/60 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Event Switcher */}
      {events.length > 0 && (
        <div className="px-4 py-3 border-b border-[#1A1614]/10 bg-[#FFFCF4]/60">
          <label htmlFor="sidebar-event-select" className="block text-[11px] font-medium text-[#941C50] mb-1">
            Active Event
          </label>
          <select
            id="sidebar-event-select"
            value={selectedEvent?.id || ''}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/15 text-xs text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
          >
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-3">
        <div className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors text-left cursor-pointer ${
                  active
                    ? 'bg-[#F7E8EE]/75 text-[#1A1614] font-semibold'
                    : 'text-[#1A1614]/75 font-medium hover:bg-[#FFFCF4] hover:text-[#1A1614]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#941C50]' : 'text-[#1A1614]/55'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 pt-3 border-t border-[#1A1614]/10 space-y-0.5">
          <button
            type="button"
            onClick={() => navigate('profile')}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
              section === 'profile'
                ? 'bg-[#F7E8EE]/75 text-[#1A1614] font-semibold'
                : 'text-[#1A1614]/75 font-medium hover:bg-[#FFFCF4] hover:text-[#1A1614]'
            }`}
          >
            <UserCircle2 className={`w-4 h-4 shrink-0 ${section === 'profile' ? 'text-[#941C50]' : 'text-[#1A1614]/55'}`} />
            <span>Profile Settings</span>
          </button>
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                section === 'admin'
                  ? 'bg-[#F7E8EE]/75 text-[#1A1614] font-semibold'
                  : 'text-[#941C50] font-medium hover:bg-[#FFFCF4]'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Admin Console</span>
            </button>
          )}
        </div>
      </nav>

      <div className="p-4 border-t border-[#1A1614]/10 bg-[#FFFCF4]/45 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#1A1614] truncate">{user.name}</p>
          <p className="text-[11px] text-[#1A1614]/60 truncate">{user.role === 'admin' ? 'Admin' : 'Organizer'}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="p-2 rounded-lg text-[#1A1614]/65 hover:bg-[#FDF7E4] hover:text-[#1A1614] cursor-pointer"
          aria-label="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FFFCF4] text-[#1A1614]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-[#14100F]/50" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Top Header */}
        <header className="sticky top-0 z-30 h-14 bg-[#FFFFFF]/92 backdrop-blur-md border-b border-[#1A1614]/10 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-[#1A1614] hover:bg-[#FDF7E4] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-xs text-[#1A1614]/60 truncate">
              ENE-Repeat <span className="mx-1.5 text-[#1A1614]/30">/</span>
              <span className="text-[#1A1614] font-semibold capitalize">
                {section === 'dna' ? 'Vibe Matcher' : section === 'experience' ? 'Experience Studio' : section}
              </span>
            </p>
          </div>
          {selectedEvent && (
            <p className="hidden sm:block text-xs text-[#941C50] font-medium truncate max-w-xs">
              {selectedEvent.name}
            </p>
          )}
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto">
          {section === 'overview' && (
            <OverviewSection
              user={user}
              dashboard={dashboard}
              loading={loadingDash}
              loadingStarter={loadingStarter}
              onLoadStarter={handleLoadStarter}
              onNavigate={navigate}
              onSelectEvent={handleSelectEvent}
            />
          )}
          {section === 'events' && (
            <EventsSection
              events={events}
              selectedEventId={selectedEvent?.id || ''}
              presetCategory={presetCategory}
              defaultLocation={user.city}
              defaultLanguage={user.preferredLanguage}
              onClearPreset={onClearPresetCategory}
              onSelectEvent={(evt) => setSelectedEventId(evt.id)}
              onEventCreatedForAI={(payload) => {
                setSelectedEventId(payload.event.id);
                setEventBudget(payload.budget);
                setPendingDreamspaceEvent(payload.event);
                setPendingDreamspaceBudget(payload.budget);
                setAutoFocusDreamspace(true);
                onClearPresetCategory?.();
                setSection('dreamspace');
                void refreshDashboard();
              }}
              onChanged={refreshDashboard}
            />
          )}
          {section === 'dna' && (
            <EventDnaSection
              event={selectedEvent}
              onEventUpdated={(updated) => {
                setDashboard((prev) =>
                  prev
                    ? { ...prev, events: prev.events.map((e) => (e.id === updated.id ? updated : e)) }
                    : prev
                );
              }}
            />
          )}
          {section === 'dreamspace' && (
            <DreamSpaceStudio
              linkedEvent={pendingDreamspaceEvent ?? selectedEvent}
              linkedBudget={pendingDreamspaceBudget ?? eventBudget}
              autoFocusLinked={autoFocusDreamspace}
              onConsumeAutoFocus={() => {
                setAutoFocusDreamspace(false);
                setPendingDreamspaceEvent(null);
                setPendingDreamspaceBudget(null);
              }}
            />
          )}
          {section === 'experience' && (
            <ExperiencePlanSection
              event={selectedEvent}
              onEventUpdated={(updated) => {
                setDashboard((prev) =>
                  prev
                    ? { ...prev, events: prev.events.map((e) => (e.id === updated.id ? updated : e)) }
                    : prev
                );
              }}
            />
          )}
          {section === 'budget' && (
            <BudgetSection
              event={selectedEvent}
              events={events}
              initialBudget={eventBudget}
              onBudgetSaved={(budget) => {
                setEventBudget(budget);
                refreshDashboard();
              }}
              onSelectEvent={(id) => setSelectedEventId(id)}
              onEventCreated={async (createdEvent, budget) => {
                setEventBudget(budget);
                await refreshDashboard();
                setSelectedEventId(createdEvent.id);
              }}
              onOpenEvents={() => setSection('events')}
              onLoadStarter={handleLoadStarter}
              loadingStarter={loadingStarter}
            />
          )}
          {section === 'voice' && (
            <VoicePlannerSection
              onEventCreated={async (evt) => {
                await refreshDashboard();
                setSelectedEventId(evt.id);
              }}
            />
          )}
          {section === 'surprise' && <SurpriseSection />}
          {section === 'posters' && (
            <PosterStudioSection
              event={selectedEvent}
              onEventUpdated={(updated) => {
                setDashboard((prev) =>
                  prev
                    ? { ...prev, events: prev.events.map((e) => (e.id === updated.id ? updated : e)) }
                    : prev
                );
              }}
            />
          )}
          {section === 'simulator' && <SimulatorSection event={selectedEvent} />}
          {section === 'emergency' && (
            <EmergencySection
              event={selectedEvent}
              events={events}
              onSelectEvent={(id) => setSelectedEventId(id)}
              onOpenEvents={() => setSection('events')}
              onLoadStarter={handleLoadStarter}
              loadingStarter={loadingStarter}
            />
          )}
          {section === 'tasks' && (
            <TasksSection
              event={selectedEvent}
              events={events}
              tasks={tasks}
              wsConnected={wsConnected}
              onTasksChange={(next) => {
                setTasks(next);
                refreshDashboard();
              }}
              onEventUpdated={(updated) => {
                setDashboard((prev) =>
                  prev
                    ? { ...prev, events: prev.events.map((e) => (e.id === updated.id ? updated : e)) }
                    : prev
                );
              }}
              onSelectEvent={(id) => setSelectedEventId(id)}
              onOpenEvents={() => setSection('events')}
              onLoadStarter={handleLoadStarter}
              loadingStarter={loadingStarter}
            />
          )}
          {section === 'guests' && (
            <GuestsSection
              event={selectedEvent}
              events={events}
              guests={guests}
              onGuestsChange={(next) => {
                setGuests(next);
                refreshDashboard();
              }}
              onEventUpdated={(updated) => {
                setDashboard((prev) =>
                  prev
                    ? { ...prev, events: prev.events.map((e) => (e.id === updated.id ? updated : e)) }
                    : prev
                );
              }}
              onSelectEvent={(id) => setSelectedEventId(id)}
              onOpenEvents={() => setSection('events')}
              onLoadStarter={handleLoadStarter}
              loadingStarter={loadingStarter}
            />
          )}
          {section === 'reviews' && (
            <ReviewsSection
              event={selectedEvent}
              events={events}
              reviews={reviews}
              sentiment={sentiment}
              onReviewsChange={setReviews}
              onSentimentChange={setSentiment}
              onSelectEvent={(id) => setSelectedEventId(id)}
              onOpenEvents={() => setSection('events')}
              onLoadStarter={handleLoadStarter}
              loadingStarter={loadingStarter}
            />
          )}
          {section === 'reports' && (
            <ReportsSection
              event={selectedEvent}
              events={events}
              onSelectEvent={(id) => setSelectedEventId(id)}
              onOpenEvents={() => setSection('events')}
              onLoadStarter={handleLoadStarter}
              loadingStarter={loadingStarter}
            />
          )}
          {section === 'profile' && (
            <ProfileSection user={user} onUserUpdated={onUserUpdated} onLogout={onLogout} />
          )}
          {section === 'admin' && user.role === 'admin' && <AdminSection />}
        </main>
      </div>
    </div>
  );
}
