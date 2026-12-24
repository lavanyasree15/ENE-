import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  CheckSquare,
  FileText,
  Gauge,
  Image as ImageIcon,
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

interface WorkspaceShellProps {
  user: SafeUser;
  token: string;
  presetCategory?: EventCategory;
  onUserUpdated: (user: SafeUser) => void;
  onLogout: () => void;
}

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{ id: WorkspaceSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    label: 'Workspace',
    items: [
      { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'events', label: 'Events', icon: CalendarDays },
    ],
  },
  {
    label: 'AI Planning Studios',
    items: [
      { id: 'dna', label: 'Event DNA', icon: Wand2 },
      { id: 'experience', label: 'Menu, Vendors & Script', icon: UtensilsCrossed },
      { id: 'voice', label: 'Voice Planner', icon: Mic },
      { id: 'surprise', label: 'Surprise Me', icon: Sparkles },
      { id: 'posters', label: 'Poster Studio', icon: ImageIcon },
    ],
  },
  {
    label: 'Budget & Readiness',
    items: [
      { id: 'budget', label: 'Budget Slider', icon: SlidersHorizontal },
      { id: 'simulator', label: 'What-If Simulator', icon: Gauge },
      { id: 'emergency', label: 'Emergency Plan', icon: ShieldAlert },
    ],
  },
  {
    label: 'Operations',
    items: [
      { id: 'tasks', label: 'Schedule & Tasks', icon: CheckSquare },
      { id: 'guests', label: 'Guests & Check-In', icon: Users },
      { id: 'reviews', label: 'Reviews & Sentiment', icon: MessageSquareQuote },
      { id: 'reports', label: 'Reports (PDF)', icon: FileText },
    ],
  },
];

export function WorkspaceShell({ user, token, presetCategory, onUserUpdated, onLogout }: WorkspaceShellProps) {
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
    <div className="flex flex-col h-full bg-[#FCF9F4] text-[#142B46] border-r border-[#142B46]/10">
      <div className="px-4 py-3.5 flex items-center justify-between border-b border-[#142B46]/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-lg bg-[#142B46] text-[#E6A64C] font-display font-bold text-base flex items-center justify-center shrink-0"
          >
            E
          </span>
          <div className="flex flex-col leading-none min-w-0">
            <span className="font-display text-lg font-bold tracking-tight text-[#142B46] whitespace-nowrap">
              ENE-Repeat
            </span>
            <span className="text-[10px] font-medium tracking-[0.02em] text-[#2C7E79] whitespace-nowrap mt-0.5 truncate">
              Event N Experiences
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-[#142B46]/60 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Event Switcher */}
      {events.length > 0 && (
        <div className="px-4 py-3 border-b border-[#142B46]/10 bg-[#F5F0E6]/60">
          <label htmlFor="sidebar-event-select" className="block text-[11px] font-medium text-[#2C7E79] mb-1">
            Active Event
          </label>
          <select
            id="sidebar-event-select"
            value={selectedEvent?.id || ''}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg bg-[#FCF9F4] border border-[#142B46]/15 text-xs text-[#142B46] focus:outline-none focus:ring-2 focus:ring-[#2C7E79]/30"
          >
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 text-[11px] font-medium text-[#142B46]/50 mb-1.5">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors text-left cursor-pointer ${
                      active
                        ? 'bg-[#CBECE9]/75 text-[#142B46] font-semibold'
                        : 'text-[#142B46]/75 font-medium hover:bg-[#F5F0E6] hover:text-[#142B46]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#2C7E79]' : 'text-[#142B46]/55'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        <div>
          <p className="px-2.5 text-[11px] font-medium text-[#142B46]/50 mb-1.5">Account</p>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => navigate('profile')}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                section === 'profile'
                  ? 'bg-[#CBECE9]/75 text-[#142B46] font-semibold'
                  : 'text-[#142B46]/75 font-medium hover:bg-[#F5F0E6] hover:text-[#142B46]'
              }`}
            >
              <UserCircle2 className={`w-4 h-4 shrink-0 ${section === 'profile' ? 'text-[#2C7E79]' : 'text-[#142B46]/55'}`} />
              <span>Profile Settings</span>
            </button>
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => navigate('admin')}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                  section === 'admin'
                    ? 'bg-[#CBECE9]/75 text-[#142B46] font-semibold'
                    : 'text-[#2C7E79] font-medium hover:bg-[#F5F0E6]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Admin Console</span>
              </button>
            )}
          </div>
        </div>
      </nav>

      <div className="p-4 border-t border-[#142B46]/10 bg-[#F5F0E6]/45 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#142B46] truncate">{user.name}</p>
          <p className="text-[11px] text-[#142B46]/60 truncate">{user.role === 'admin' ? 'Admin' : 'Organizer'}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="p-2 rounded-lg text-[#142B46]/65 hover:bg-[#E8E0D1] hover:text-[#142B46] cursor-pointer"
          aria-label="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F0E6] text-[#142B46]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-[#0E1F33]/50" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Top Header */}
        <header className="sticky top-0 z-30 h-14 bg-[#FCF9F4]/92 backdrop-blur-md border-b border-[#142B46]/10 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-[#142B46] hover:bg-[#E8E0D1] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-xs text-[#142B46]/60 truncate">
              ENE-Repeat <span className="mx-1.5 text-[#142B46]/30">/</span>
              <span className="text-[#142B46] font-semibold capitalize">
                {section === 'dna' ? 'Event DNA' : section === 'experience' ? 'Experience Studio' : section}
              </span>
            </p>
          </div>
          {selectedEvent && (
            <p className="hidden sm:block text-xs text-[#2C7E79] font-medium truncate max-w-xs">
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
              onSelectEvent={(evt) => setSelectedEventId(evt.id)}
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
              initialBudget={eventBudget}
              onBudgetSaved={(budget) => {
                setEventBudget(budget);
                refreshDashboard();
              }}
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
          {section === 'emergency' && <EmergencySection event={selectedEvent} />}
          {section === 'tasks' && (
            <TasksSection
              event={selectedEvent}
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
            />
          )}
          {section === 'guests' && (
            <GuestsSection
              event={selectedEvent}
              guests={guests}
              onGuestsChange={(next) => {
                setGuests(next);
                refreshDashboard();
              }}
            />
          )}
          {section === 'reviews' && (
            <ReviewsSection
              event={selectedEvent}
              reviews={reviews}
              sentiment={sentiment}
              onReviewsChange={setReviews}
              onSentimentChange={setSentiment}
            />
          )}
          {section === 'reports' && <ReportsSection event={selectedEvent} />}
          {section === 'profile' && (
            <ProfileSection user={user} onUserUpdated={onUserUpdated} onLogout={onLogout} />
          )}
          {section === 'admin' && user.role === 'admin' && <AdminSection />}
        </main>
      </div>
    </div>
  );
}
