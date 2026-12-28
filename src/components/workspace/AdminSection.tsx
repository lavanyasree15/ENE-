import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatINR, formatShortDate } from '../../lib/format';
import type { EventDoc, SafeUser } from '../../lib/types';

interface AdminOverview {
  stats: {
    totalUsers: number;
    activeOrganizers: number;
    totalEvents: number;
    flaggedEvents: number;
    totalTasks: number;
    totalGuests: number;
    totalReviews: number;
    totalPlannedBudget: number;
  };
  users: SafeUser[];
  events: EventDoc[];
}

export function AdminSection() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<AdminOverview>('/api/admin/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleSuspend(user: SafeUser) {
    try {
      await apiRequest(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        body: { suspended: !user.suspended },
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  async function moderateEvent(evt: EventDoc, status: EventDoc['status']) {
    try {
      await apiRequest(`/api/admin/events/${evt.id}/moderate`, {
        method: 'PATCH',
        body: { status },
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Moderation failed.');
    }
  }

  if (loading && !data) {
    return <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#1A1614]" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">Admin Console</h1>
        <p className="text-sm text-[#1A1614]/70 mt-1">
          Platform metrics, organizer accounts, and event moderation controls.
        </p>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <p className="text-xs text-[#1A1614]/60">Registered Users</p>
              <p className="font-mono tabular-nums text-2xl font-semibold mt-1">{data.stats.totalUsers}</p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <p className="text-xs text-[#1A1614]/60">Total Events</p>
              <p className="font-mono tabular-nums text-2xl font-semibold mt-1">{data.stats.totalEvents}</p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <p className="text-xs text-[#1A1614]/60">Flagged for Review</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#9E7434] mt-1">{data.stats.flaggedEvents}</p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <p className="text-xs text-[#1A1614]/60">Planned Volume</p>
              <p className="font-mono tabular-nums text-xl font-semibold mt-1">{formatINR(data.stats.totalPlannedBudget)}</p>
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#1A1614]/10 font-display text-base font-semibold">Users</div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#1A1614]/10 text-[#1A1614]/60">
                    <th className="py-3 px-5">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A1614]/8">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-5 font-medium text-[#1A1614]">{u.name}</td>
                      <td className="py-3 px-4">{u.email}</td>
                      <td className="py-3 px-4">{u.role}</td>
                      <td className="py-3 px-4">{u.suspended ? 'Suspended' : 'Active'}</td>
                      <td className="py-3 px-5 text-right">
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => toggleSuspend(u)}
                            className="px-2.5 py-1 rounded bg-[#FDF7E4] hover:bg-[#E8DECE] text-xs font-medium cursor-pointer"
                          >
                            {u.suspended ? 'Reinstate' : 'Suspend'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#1A1614]/10 font-display text-base font-semibold">Events Moderation</div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#1A1614]/10 text-[#1A1614]/60">
                    <th className="py-3 px-5">Event</th>
                    <th className="py-3 px-4">Organizer</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A1614]/8">
                  {data.events.map((evt) => (
                    <tr key={evt.id}>
                      <td className="py-3 px-5 font-medium text-[#1A1614]">{evt.name}</td>
                      <td className="py-3 px-4">{evt.ownerName}</td>
                      <td className="py-3 px-4">{formatShortDate(evt.date)}</td>
                      <td className="py-3 px-4">{evt.status}</td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => moderateEvent(evt, evt.status === 'Flagged' ? 'Planning' : 'Flagged')}
                          className="px-2.5 py-1 rounded bg-[#FDF7E4] hover:bg-[#E8DECE] text-xs font-medium cursor-pointer"
                        >
                          {evt.status === 'Flagged' ? 'Clear Flag' : 'Flag Event'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
