import { useState } from 'react';
import { Check, Clock, Loader2, Plus, Sparkles, Trash2, Wifi } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatShortDate } from '../../lib/format';
import type { EventDoc, EventSchedulePlan, TaskDoc, TaskPriority, TaskStatus } from '../../lib/types';

interface TasksSectionProps {
  event: EventDoc | null;
  tasks: TaskDoc[];
  wsConnected: boolean;
  onTasksChange: (tasks: TaskDoc[]) => void;
  onEventUpdated?: (event: EventDoc) => void;
}

const PHASES: TaskDoc['phase'][] = ['Pre-Event', 'Setup', 'Live Show', 'Wrap-Up'];

export function TasksSection({ event, tasks, wsConnected, onTasksChange, onEventUpdated }: TasksSectionProps) {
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

  if (!event) {
    return (
      <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#142B46] mb-2">Schedule & Task Manager</h2>
        <p className="text-sm text-[#142B46]/70">Select an event to coordinate timelines and assign tasks.</p>
      </div>
    );
  }

  const completed = tasks.filter((t) => t.status === 'Completed').length;
  const pct = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  const visible = filterPhase === 'All' ? tasks : tasks.filter((t) => t.phase === filterPhase);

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2C7E79] mb-1">
            {event.name} · {completed} of {tasks.length} completed
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#142B46] tracking-tight">
            Schedule & Tasks
          </h1>
        </div>
        {wsConnected && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2C7E79]">
            <Wifi className="w-3.5 h-3.5" />
            Live WebSocket Sync Active
          </div>
        )}
      </div>

      {/* AI Detailed Run-of-Show Timeline & Task Generator */}
      <div className="bg-[#142B46] text-[#F5F0E6] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#8ED6D1] flex items-center gap-1.5 mb-1">
            <Clock className="w-3.5 h-3.5" />
            AI Activity Timeline & Task Allocation ({event.startTime || '18:00'} – {event.endTime || '22:00'})
          </p>
          <p className="text-sm text-[#F5F0E6]/85">
            Generate a minute-by-minute run-of-show schedule and automatically assign organizer tasks by phase.
          </p>
          <label className="mt-2 inline-flex items-center gap-2 text-xs text-[#F5F0E6]/80 cursor-pointer">
            <input
              type="checkbox"
              checked={autoAddTasks}
              onChange={(e) => setAutoAddTasks(e.target.checked)}
              className="rounded accent-[#E6A64C]"
            />
            Also add generated tasks to the task list below
          </label>
        </div>
        <button
          type="button"
          onClick={handleGenerateSchedule}
          disabled={generatingSchedule}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#E6A64C] text-[#0E1F33] text-xs font-semibold hover:bg-[#edb462] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {generatingSchedule ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {generatingSchedule ? 'Generating…' : event.schedulePlan ? 'Regenerate Timeline' : 'Generate Schedule & Tasks'}
        </button>
      </div>

      {scheduleMsg && <div className="p-3.5 rounded-lg bg-[#CBECE9]/55 text-sm text-[#142B46]">{scheduleMsg}</div>}

      {event.schedulePlan && event.schedulePlan.slots.length > 0 && (
        <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-[#142B46]/10 mb-4">
            <h2 className="font-display text-xl font-semibold text-[#142B46]">Detailed Run-of-Show Timeline</h2>
            <p className="text-xs text-[#142B46]/65">{event.schedulePlan.summary}</p>
          </div>
          <div className="divide-y divide-[#142B46]/8">
            {event.schedulePlan.slots.map((slot, idx) => (
              <div key={idx} className="py-3 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-start text-xs">
                <div className="md:col-span-2 font-mono tabular-nums text-[#2C7E79] font-semibold">
                  {slot.time} <span className="text-[#142B46]/45 font-normal">({slot.duration})</span>
                </div>
                <div className="md:col-span-6">
                  <p className="text-sm font-semibold text-[#142B46]">{slot.title}</p>
                  <p className="text-[#142B46]/70 mt-0.5 leading-relaxed">{slot.description}</p>
                </div>
                <div className="md:col-span-2 text-[#142B46]/70">Zone: {slot.zone}</div>
                <div className="md:col-span-2 text-[#142B46]/75 md:text-right font-medium">Lead: {slot.lead}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Progress Bar */}
      <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-medium text-[#142B46]">Completion Progress</span>
          <span className="font-mono tabular-nums font-semibold text-[#142B46]">{pct}%</span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-[#E8E0D1] overflow-hidden">
          <div className="h-full bg-[#2C7E79] transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      {/* Add Task Form */}
      <form onSubmit={handleAdd} className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-4">
          <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Task Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Confirm stage lighting truss"
            className="w-full px-3 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Phase</label>
          <select value={phase} onChange={(e) => setPhase(e.target.value as TaskDoc['phase'])} className="w-full px-2.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm">
            {PHASES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Assignee</label>
          <input value={assignee} onChange={(e) => setAssignee(e.target.value)} placeholder="Owner" className="w-full px-3 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm" />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Due Date</label>
          <input type="date" value={dueDate || event.date} onChange={(e) => setDueDate(e.target.value)} className="w-full px-2.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm" />
        </div>
        <div className="md:col-span-1">
          <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Priority</label>
          <select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)} className="w-full px-2 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-xs">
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
            className="w-full py-2.5 rounded-lg bg-[#142B46] text-[#F5F0E6] text-xs font-semibold flex items-center justify-center cursor-pointer hover:bg-[#1E3B5E]"
            aria-label="Add task"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          </button>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E8E0D1] rounded-lg w-fit">
        {(['All', ...PHASES] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilterPhase(tab)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              filterPhase === tab ? 'bg-[#FCF9F4] text-[#142B46] shadow-sm' : 'text-[#142B46]/70 hover:text-[#142B46]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Task List */}
      <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl divide-y divide-[#142B46]/8">
        {visible.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#142B46]/65">No tasks in this phase yet.</p>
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
                      done ? 'bg-[#2C7E79] border-[#2C7E79] text-white' : 'border-[#142B46]/30 hover:border-[#142B46]'
                    }`}
                    aria-label={done ? 'Mark incomplete' : 'Mark complete'}
                  >
                    {done && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <div>
                    <p className={`text-sm font-medium ${done ? 'line-through text-[#142B46]/50' : 'text-[#142B46]'}`}>
                      {task.title}
                    </p>
                    <p className="text-xs text-[#142B46]/60 mt-0.5">
                      {task.phase} · {task.assignee || 'Unassigned'} · Due {formatShortDate(task.dueDate)} · {task.priority}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                  <select
                    value={task.status}
                    onChange={(e) => updateStatus(task, e.target.value as TaskStatus)}
                    className="px-2.5 py-1.5 rounded-md bg-[#F5F0E6] border border-[#142B46]/15 text-xs"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDelete(task.id)}
                    className="p-1.5 text-[#142B46]/50 hover:text-[#A50E0E] cursor-pointer"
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
