import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, RotateCcw } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '../../lib/api';
import { formatINR } from '../../lib/format';
import type { EventDoc, SimulationResult } from '../../lib/types';

interface SimulatorSectionProps {
  event: EventDoc | null;
}

export function SimulatorSection({ event }: SimulatorSectionProps) {
  const baseGuests = event?.expectedGuests ?? 200;
  const baseBudget = event?.budget ?? 250000;
  const baseCap = event?.venueCapacity ?? 250;
  const baseDate = event?.date ?? new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const baseResources = Math.max(6, Math.ceil(baseGuests / 25));

  const [newGuests, setNewGuests] = useState(baseGuests);
  const [newBudget, setNewBudget] = useState(baseBudget);
  const [newCap, setNewCap] = useState(baseCap);
  const [newDate, setNewDate] = useState(baseDate);
  const [newResources, setNewResources] = useState(baseResources);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setNewGuests(baseGuests);
    setNewBudget(baseBudget);
    setNewCap(baseCap);
    setNewDate(baseDate);
    setNewResources(baseResources);
  }, [event?.id, baseGuests, baseBudget, baseCap, baseDate, baseResources]);

  useEffect(() => {
    const timer = setTimeout(() => {
      apiRequest<SimulationResult>('/api/simulator/run', {
        method: 'POST',
        body: {
          baseGuests,
          baseBudget,
          baseVenueCapacity: baseCap,
          baseDate,
          baseResources,
          newGuests,
          newBudget,
          newVenueCapacity: newCap,
          newDate,
          newResources,
        },
      })
        .then((res) => {
          setResult(res);
          setError('');
        })
        .catch((err) => setError(err instanceof Error ? err.message : 'Simulation failed.'));
    }, 180);
    return () => clearTimeout(timer);
  }, [baseGuests, baseBudget, baseCap, baseDate, baseResources, newGuests, newBudget, newCap, newDate, newResources]);

  function reset() {
    setNewGuests(baseGuests);
    setNewBudget(baseBudget);
    setNewCap(baseCap);
    setNewDate(baseDate);
    setNewResources(baseResources);
  }

  const chartData = result
    ? [
        { metric: 'Food Plates', Before: result.before.foodPlates, After: result.after.foodPlates },
        { metric: 'Chairs', Before: result.before.chairsNeeded, After: result.after.chairsNeeded },
        { metric: 'Beverage (L)', Before: result.before.beveragesLiters, After: result.after.beveragesLiters },
        { metric: 'Parking', Before: result.before.parkingSlots, After: result.after.parkingSlots },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2C7E79] mb-1">
            {event ? `${event.name} · Baseline` : 'Scenario Sandbox'}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#142B46] tracking-tight">
            What-If Event Simulator
          </h1>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#142B46]/20 bg-[#FCF9F4] text-xs font-medium text-[#142B46] hover:bg-[#E8E0D1]/50 cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset to Baseline
        </button>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-5 bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#142B46]">Adjust Variables</h2>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium">Guest Count</span>
              <span className="font-mono tabular-nums font-semibold">{newGuests} guests</span>
            </div>
            <input
              type="range"
              min={20}
              max={Math.max(800, baseGuests * 2)}
              step={10}
              value={newGuests}
              onChange={(e) => setNewGuests(Number(e.target.value))}
              className="ene-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium">Total Budget</span>
              <span className="font-mono tabular-nums font-semibold">{formatINR(newBudget)}</span>
            </div>
            <input
              type="range"
              min={25000}
              max={Math.max(2500000, baseBudget * 2)}
              step={10000}
              value={newBudget}
              onChange={(e) => setNewBudget(Number(e.target.value))}
              className="ene-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium">Venue Capacity</span>
              <span className="font-mono tabular-nums font-semibold">{newCap} seats</span>
            </div>
            <input
              type="range"
              min={30}
              max={Math.max(1000, baseCap * 2)}
              step={10}
              value={newCap}
              onChange={(e) => setNewCap(Number(e.target.value))}
              className="ene-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium">Available Crew / Resources</span>
              <span className="font-mono tabular-nums font-semibold">{newResources} staff</span>
            </div>
            <input
              type="range"
              min={2}
              max={45}
              step={1}
              value={newResources}
              onChange={(e) => setNewResources(Number(e.target.value))}
              className="ene-slider"
            />
          </div>

          <div>
            <label htmlFor="sim-date" className="block text-xs font-medium mb-1.5">Target Event Date</label>
            <input
              id="sim-date"
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
            />
          </div>
        </div>

        {/* Comparison Output */}
        <div className="lg:col-span-7 space-y-5">
          {result && result.warnings.length > 0 && (
            <div className="bg-[#FEF3DC] border border-[#E6A64C]/50 rounded-xl p-4 space-y-1.5">
              {result.warnings.map((w, i) => (
                <p key={i} className="text-xs text-[#142B46] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#B57B27] shrink-0 mt-0.5" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          )}

          {result && (
            <>
              <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#142B46]/10 text-xs text-[#142B46]/60 font-medium">
                      <th className="py-3 px-5">Impact Metric</th>
                      <th className="py-3 px-4 text-right">Before</th>
                      <th className="py-3 px-4 text-center"></th>
                      <th className="py-3 px-4 text-right">After</th>
                      <th className="py-3 px-5 text-right">Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#142B46]/8 text-xs font-mono tabular-nums">
                    <tr>
                      <td className="py-3 px-5 font-sans font-medium text-[#142B46]">Food Plates (+12% buffer)</td>
                      <td className="py-3 px-4 text-right">{result.before.foodPlates}</td>
                      <td className="py-3 px-2 text-center text-[#142B46]/40"><ArrowRight className="w-3.5 h-3.5 mx-auto" /></td>
                      <td className="py-3 px-4 text-right font-semibold">{result.after.foodPlates}</td>
                      <td className="py-3 px-5 text-right text-[#2C7E79]">
                        {result.deltas.foodPlates >= 0 ? `+${result.deltas.foodPlates}` : result.deltas.foodPlates}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-5 font-sans font-medium text-[#142B46]">Round Tables (8-seat)</td>
                      <td className="py-3 px-4 text-right">{result.before.tablesOf8}</td>
                      <td className="py-3 px-2 text-center text-[#142B46]/40"><ArrowRight className="w-3.5 h-3.5 mx-auto" /></td>
                      <td className="py-3 px-4 text-right font-semibold">{result.after.tablesOf8}</td>
                      <td className="py-3 px-5 text-right text-[#2C7E79]">
                        {result.deltas.tablesOf8 >= 0 ? `+${result.deltas.tablesOf8}` : result.deltas.tablesOf8}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-5 font-sans font-medium text-[#142B46]">Venue Capacity Fill</td>
                      <td className="py-3 px-4 text-right">{result.before.venueUtilizationPct}%</td>
                      <td className="py-3 px-2 text-center text-[#142B46]/40"><ArrowRight className="w-3.5 h-3.5 mx-auto" /></td>
                      <td className="py-3 px-4 text-right font-semibold">{result.after.venueUtilizationPct}%</td>
                      <td className={`py-3 px-5 text-right font-sans font-medium ${result.after.venueStatus === 'Over Capacity' ? 'text-[#A50E0E]' : 'text-[#2C7E79]'}`}>
                        {result.after.venueStatus}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-5 font-sans font-medium text-[#142B46]">Per-Guest Budget</td>
                      <td className="py-3 px-4 text-right">{formatINR(result.before.perGuestBudget)}</td>
                      <td className="py-3 px-2 text-center text-[#142B46]/40"><ArrowRight className="w-3.5 h-3.5 mx-auto" /></td>
                      <td className="py-3 px-4 text-right font-semibold">{formatINR(result.after.perGuestBudget)}</td>
                      <td className="py-3 px-5 text-right text-[#2C7E79]">
                        {result.deltas.perGuestBudget >= 0 ? `+${formatINR(result.deltas.perGuestBudget)}` : formatINR(result.deltas.perGuestBudget)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-5 font-sans font-medium text-[#142B46]">Setup Lead Time (hrs)</td>
                      <td className="py-3 px-4 text-right">{result.before.setupLeadHours}h</td>
                      <td className="py-3 px-2 text-center text-[#142B46]/40"><ArrowRight className="w-3.5 h-3.5 mx-auto" /></td>
                      <td className="py-3 px-4 text-right font-semibold">{result.after.setupLeadHours}h</td>
                      <td className="py-3 px-5 text-right text-[#2C7E79]">
                        {result.deltas.setupLeadHours >= 0 ? `+${result.deltas.setupLeadHours}h` : `${result.deltas.setupLeadHours}h`}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5">
                <h3 className="font-display text-base font-semibold text-[#142B46] mb-3">Resource Comparison</h3>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D1" vertical={false} />
                      <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#142B46' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#142B46' }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Bar dataKey="Before" fill="#8ED6D1" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="After" fill="#142B46" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-[#CBECE9]/35 border border-[#2C7E79]/20 rounded-xl p-5 space-y-1.5">
                <p className="text-xs font-semibold text-[#142B46]">Recommended Adjustments</p>
                {result.recommendations.map((rec, i) => (
                  <p key={i} className="text-xs text-[#142B46]/80">• {rec}</p>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
