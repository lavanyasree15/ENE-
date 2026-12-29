import { useEffect, useState } from 'react';
import { CalendarPlus, Check, Clock, Loader2, Plus, Sparkles, Trash2, Wifi } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatShortDate } from '../../lib/format';
import type { EventDoc, EventSchedulePlan, TaskDoc, TaskPriority, TaskStatus } from '../../lib/types';

interface TasksSectionProps {
  event: EventDoc | null;
  events?: EventDoc[];
  tasks: TaskDoc[];
  wsConnected: boolean;
  onTasksChange: (tasks: TaskDoc[]) => void;
  onEventUpdated?: (event: EventDoc) => void;
  onSelectEvent?: (eventId: string) => void;
  onOpenEvents?: () => void;
  onLoadStarter?: () => void;
  loadingStarter?: boolean;
}

const PHASES: TaskDoc['phase'][] = ['Pre-Event', 'Setup', 'Live Show', 'Wrap-Up'];

const STARTER_CHECKLIST: Array<{
  id: string;
  title: string;
  phase: TaskDoc['phase'];
  assignee: string;
  priority: TaskPriority;
}> = [
  { id: 'tpl-1', title: 'Finalize guest count and venue capacity layout', phase: 'Pre-Event', assignee: 'Event Lead', priority: 'High' },
  { id: 'tpl-2', title: 'Confirm catering menu tasting and dietary counts', phase: 'Pre-Event', assignee: 'F&B Lead', priority: 'High' },
  { id: 'tpl-3', title: 'Share QR RSVP links and follow up on pending guests', phase: 'Pre-Event', assignee: 'Guest Desk', priority: 'Medium' },
  { id: 'tpl-4', title: 'Install welcome arch, lighting truss, and focal stage backdrop', phase: 'Setup', assignee: 'Decor Team', priority: 'Critical' },
  { id: 'tpl-5', title: 'Soundcheck wireless mics, backup cables, and offline playlists', phase: 'Setup', assignee: 'AV Lead', priority: 'High' },
  { id: 'tpl-6', title: 'Staff registration desk and test QR check-in scanner', phase: 'Live Show', assignee: 'Hospitality', priority: 'High' },
  { id: 'tpl-7', title: 'Cue host speeches, dining service, and highlight photo moments', phase: 'Live Show', assignee: 'Program Lead', priority: 'Medium' },
  { id: 'tpl-8', title: 'Settle vendor balances and collect lost-and-found items', phase: 'Wrap-Up', assignee: 'Finance Lead', priority: 'Medium' },
  { id: 'tpl-9', title: 'Send thank-you message and feedback link to attendees', phase: 'Wrap-Up', assignee: 'Guest Desk', priority: 'Low' },
];

export function TasksSection({
  event,
  events = [],
  tasks,
  wsConnected,
  onTasksChange,
  onEventUpdated,
  onSelectEvent,
  onOpenEvents,
  onLoadStarter,
  loadingStarter = false,
}: TasksSectionProps) {
  const [title, setTitle] = useState('');
  const [phase, setPhase] = useState<TaskDoc['phase']>('Pre-Event');
  const [assignee, setAssignee] = useState('');
  const [dueDate, setDueDate] = useState(event?.date || '');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [filterPhase, setFilterPhase] = useState<'All' | TaskDoc['phase']>('All');
  const [saving, setSaving] = useState(false);
  const [generatingSchedule, setGeneratingSchedule] = useState(false);
  const [autoAddTasks, setAutoAddTasks] = useState(true);
  const [scheduleMsg, setScheduleMsg] = useState('');
  const [error, setError] = useState('');
  const [previewDone, setPreviewDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setDueDate(event?.date || '');
    setScheduleMsg('');
    setError('');
  }, [event?.id, event?.date]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!event || !title.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await apiRequest<{ task: TaskDoc }>(`/api/events/${event.id}/tasks`, {
        method: 'POST',
        body: { title, phase, assignee, dueDate: dueDate || event.date, priority },
      });
      if (!tasks.some((t) => t.id === res.task.id)) {
        onTasksChange([res.task, ...tasks]);
      }
      setTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add task.');
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(task: TaskDoc, status: TaskStatus) {
    try {
      const res = await apiRequest<{ task: TaskDoc }>(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        body: { status },
      });
      onTasksChange(tasks.map((t) => (t.id === task.id ? res.task : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update task.');
    }
  }

  async function handleDelete(id: string) {
    try {
      await apiRequest(`/api/tasks/${id}`, { method: 'DELETE' });
      onTasksChange(tasks.filter((t) => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove task.');
    }
  }

  async function handleGenerateSchedule() {
    if (!event) return;
    setGeneratingSchedule(true);
    setError('');
    setScheduleMsg('');
    try {
      const res = await apiRequest<{ schedulePlan: EventSchedulePlan; createdTasks: TaskDoc[] }>(
        '/api/ai/schedule-plan',
        { method: 'POST', body: { eventId: event.id, addTasks: autoAddTasks } }
      );
      if (onEventUpdated) onEventUpdated({ ...event, schedulePlan: res.schedulePlan });
      if (res.createdTasks && res.createdTasks.length > 0) {
        const existingIds = new Set(tasks.map((t) => t.id));
        const fresh = res.createdTasks.filter((t) => !existingIds.has(t.id));
        onTasksChange([...fresh, ...tasks]);
        setScheduleMsg(`Generated ${res.schedulePlan.slots.length} timeline slots and added ${fresh.length} organizer tasks.`);
      } else {
        setScheduleMsg(`Generated ${res.schedulePlan.slots.length} timeline slots.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate schedule.');
    } finally {
      setGeneratingSchedule(false);
    }
  }

  if (!event) {
    const templateVisible =
      filterPhase === 'All'
        ? STARTER_CHECKLIST
        : STARTER_CHECKLIST.filter((t) => t.phase === filterPhase);
    const tplCompleted = STARTER_CHECKLIST.filter((t) => previewDone[t.id]).length;
    const tplPct = Math.round((tplCompleted / STARTER_CHECKLIST.length) * 100);

    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#941C50] mb-1">
              Checklist Template Preview · {tplCompleted} of {STARTER_CHECKLIST.length} checked
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
              Schedule & Task Manager
            </h1>
            <p className="text-sm text-[#1A1614]/70 mt-1">
              Preview a proven four-phase event checklist below. Create or load an event to generate AI run-of-show timelines and sync live tasks with your team.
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

        {/* Progress Bar */}
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium text-[#1A1614]">Template Checklist Progress</span>
            <span className="font-mono tabular-nums font-semibold text-[#1A1614]">{tplPct}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#FDF7E4] overflow-hidden">
            <div className="h-full bg-[#941C50] transition-all duration-300" style={{ width: `${tplPct}%` }} />
          </div>
        </div>

        {/* Phase Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#FDF7E4] rounded-lg w-fit">
          {(['All', ...PHASES] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterPhase(tab)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filterPhase === tab ? 'bg-[#FFFFFF] text-[#1A1614] shadow-sm' : 'text-[#1A1614]/70 hover:text-[#1A1614]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Interactive Starter Checklist */}
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl divide-y divide-[#1A1614]/8">
          {templateVisible.map((task) => {
            const done = Boolean(previewDone[task.id]);
            return (
              <div key={task.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => setPreviewDone((prev) => ({ ...prev, [task.id]: !done }))}
                    className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 mt-0.5 cursor-pointer transition-colors ${
                      done ? 'bg-[#941C50] border-[#941C50] text-white' : 'border-[#1A1614]/30 hover:border-[#1A1614]'
                    }`}
                    aria-label={done ? 'Mark incomplete' : 'Mark complete'}
                  >
                    {done && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <div>
                    <p className={`text-sm font-medium ${done ? 'line-through text-[#1A1614]/50' : 'text-[#1A1614]'}`}>
                      {task.title}
                    </p>
                    <p className="text-xs text-[#1A1614]/60 mt-0.5">
                      {task.phase} · {task.assignee} · {task.priority}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-[#1A1614]/45 shrink-0">Template</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const completed = tasks.filter((t) => t.status === 'Completed').length;
  const pct = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  const visible = filterPhase === 'All' ? tasks : tasks.filter((t) => t.phase === filterPhase);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#941C50] mb-1">
            {event.name} · {completed} of {tasks.length} completed
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
            Schedule & Tasks
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {events.length > 0 && onSelectEvent && (
            <select
              aria-label="Select event for tasks"
              value={event.id}
              onChange={(e) => onSelectEvent(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/15 text-xs font-medium text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          )}
          {wsConnected && (
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#941C50]">
              <Wifi className="w-3.5 h-3.5" />
              Live Sync Active
            </div>
          )}
        </div>
      </div>

      {/* AI Detailed Run-of-Show Timeline & Task Generator */}
      <div className="bg-[#1A1614] text-[#FFFCF4] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#E6C792] flex items-center gap-1.5 mb-1">
            <Clock className="w-3.5 h-3.5" />
            AI Activity Timeline & Task Allocation ({event.startTime || '18:00'} – {event.endTime || '22:00'})
          </p>
          <p className="text-sm text-[#FFFCF4]/85">
            Generate a minute-by-minute run-of-show schedule and automatically assign organizer tasks by phase.
          </p>
          <label className="mt-2 inline-flex items-center gap-2 text-xs text-[#FFFCF4]/80 cursor-pointer">
            <input
              type="checkbox"
              checked={autoAddTasks}
              onChange={(e) => setAutoAddTasks(e.target.checked)}
              className="rounded accent-[#C59E5B]"
            />
            Also add generated tasks to the task list below
          </label>
        </div>
        <button
          type="button"
          onClick={handleGenerateSchedule}
          disabled={generatingSchedule}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold hover:bg-[#D6B06E] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {generatingSchedule ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {generatingSchedule ? 'Generating…' : event.schedulePlan ? 'Regenerate Timeline' : 'Generate Schedule & Tasks'}
        </button>
      </div>

      {scheduleMsg && <div className="p-3.5 rounded-lg bg-[#F7E8EE]/55 text-sm text-[#1A1614]">{scheduleMsg}</div>}

      {event.schedulePlan && event.schedulePlan.slots.length > 0 && (
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-[#1A1614]/10 mb-4">
            <h2 className="font-display text-xl font-semibold text-[#1A1614]">Detailed Run-of-Show Timeline</h2>
            <p className="text-xs text-[#1A1614]/65">{event.schedulePlan.summary}</p>
          </div>
          <div className="divide-y divide-[#1A1614]/8">
            {event.schedulePlan.slots.map((slot, idx) => (
              <div key={idx} className="py-3 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-start text-xs">
                <div className="md:col-span-2 font-mono tabular-nums text-[#941C50] font-semibold">
                  {slot.time} <span className="text-[#1A1614]/45 font-normal">({slot.duration})</span>
                </div>
                <div className="md:col-span-6">
                  <p className="text-sm font-semibold text-[#1A1614]">{slot.title}</p>
                  <p className="text-[#1A1614]/70 mt-0.5 leading-relaxed">{slot.description}</p>
                </div>
                <div className="md:col-span-2 text-[#1A1614]/70">Zone: {slot.zone}</div>
                <div className="md:col-span-2 text-[#1A1614]/75 md:text-right font-medium">Lead: {slot.lead}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Progress Bar */}
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-medium text-[#1A1614]">Completion Progress</span>
          <span className="font-mono tabular-nums font-semibold text-[#1A1614]">{pct}%</span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-[#FDF7E4] overflow-hidden">
          <div className="h-full bg-[#941C50] transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      {/* Add Task Form */}
      <form onSubmit={handleAdd} className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-4">
          <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Task Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Confirm stage lighting truss"
            className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Phase</label>
          <select value={phase} onChange={(e) => setPhase(e.target.value as TaskDoc['phase'])} className="w-full px-2.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm">
            {PHASES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Assignee</label>
          <input value={assignee} onChange={(e) => setAssignee(e.target.value)} placeholder="Owner" className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Due Date</label>
          <input type="date" value={dueDate || event.date} onChange={(e) => setDueDate(e.target.value)} className="w-full px-2.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
        </div>
        <div className="md:col-span-1">
          <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Priority</label>
          <select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)} className="w-full px-2 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-xs">
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Critical">Critical</option>
          </select>
        </div>
        <div className="md:col-span-1">
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold flex items-center justify-center cursor-pointer hover:bg-[#2E2724]"
            aria-label="Add task"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          </button>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#FDF7E4] rounded-lg w-fit">
        {(['All', ...PHASES] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilterPhase(tab)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              filterPhase === tab ? 'bg-[#FFFFFF] text-[#1A1614] shadow-sm' : 'text-[#1A1614]/70 hover:text-[#1A1614]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Task List */}
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl divide-y divide-[#1A1614]/8">
        {visible.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#1A1614]/65">No tasks in this phase yet.</p>
        ) : (
          visible.map((task) => {
            const done = task.status === 'Completed';
            return (
              <div key={task.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => updateStatus(task, done ? 'Pending' : 'Completed')}
                    className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 mt-0.5 cursor-pointer transition-colors ${
                      done ? 'bg-[#941C50] border-[#941C50] text-white' : 'border-[#1A1614]/30 hover:border-[#1A1614]'
                    }`}
                    aria-label={done ? 'Mark incomplete' : 'Mark complete'}
                  >
                    {done && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <div>
                    <p className={`text-sm font-medium ${done ? 'line-through text-[#1A1614]/50' : 'text-[#1A1614]'}`}>
                      {task.title}
                    </p>
                    <p className="text-xs text-[#1A1614]/60 mt-0.5">
                      {task.phase} · {task.assignee || 'Unassigned'} · Due {formatShortDate(task.dueDate)} · {task.priority}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                  <select
                    value={task.status}
                    onChange={(e) => updateStatus(task, e.target.value as TaskStatus)}
                    className="px-2.5 py-1.5 rounded-md bg-[#FFFCF4] border border-[#1A1614]/15 text-xs"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDelete(task.id)}
                    className="p-1.5 text-[#1A1614]/50 hover:text-[#A50E0E] cursor-pointer"
                    aria-label="Delete task"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
