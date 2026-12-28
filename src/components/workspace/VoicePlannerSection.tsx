import { useRef, useState } from 'react';
import { CheckCircle2, Loader2, Mic, MicOff, Sparkles } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { EVENT_CATEGORIES, type EventCategory, type EventDoc } from '../../lib/types';

interface VoicePlannerSectionProps {
  onEventCreated: (event: EventDoc) => Promise<void>;
}

interface ParsedFields {
  name: string;
  category: EventCategory;
  expectedGuests: number;
  budget: number;
  location: string;
  venue: string;
  date: string;
  audienceType: string;
  purpose: string;
  preferredLanguage: 'English' | 'Telugu' | 'Hindi';
  themePreferences: string;
}

type SpeechRecognitionCtor = new () => {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function VoicePlannerSection({ onEventCreated }: VoicePlannerSectionProps) {
  const [lang, setLang] = useState<'en-IN' | 'te-IN'>('en-IN');
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parsed, setParsed] = useState<ParsedFields | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const recogRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);

  function toggleListening() {
    setError('');
    setSuccessMsg('');
    if (listening && recogRef.current) {
      recogRef.current.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setError('Live microphone speech recognition is not supported in this browser. You can type or paste your event description below.');
      return;
    }

    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += `${event.results[i][0].transcript} `;
      }
      setTranscript(combined.trim());
    };
    recognition.onerror = (ev) => {
      setError(`Microphone error: ${ev.error}. You can edit the transcript manually below.`);
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recogRef.current = recognition;
    recognition.start();
    setListening(true);
  }

  async function handleExtract() {
    if (transcript.trim().length < 6) {
      setError('Please describe your event first.');
      return;
    }
    setParsing(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await apiRequest<{ parsed: ParsedFields }>('/api/ai/voice-parse', {
        method: 'POST',
        body: { transcript, languageHint: lang === 'te-IN' ? 'Telugu' : 'English' },
      });
      setParsed(res.parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not extract event details.');
    } finally {
      setParsing(false);
    }
  }

  async function handleConfirmCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!parsed) return;
    setCreating(true);
    setError('');
    try {
      const res = await apiRequest<{ event: EventDoc }>('/api/events', {
        method: 'POST',
        body: { ...parsed, status: 'Planning' },
      });
      setSuccessMsg(`Created "${res.event.name}" and initialized its budget.`);
      setParsed(null);
      setTranscript('');
      await onEventCreated(res.event);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save event.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
          Voice-to-Event Planner
        </h1>
        <p className="text-sm text-[#1A1614]/70 mt-1">
          Speak naturally in English or Telugu. Review and edit every extracted field before creating the event.
        </p>
      </div>

      {/* Microphone Capture Panel */}
      <div className="bg-[#1A1614] text-[#FFFCF4] rounded-2xl p-6 sm:p-8 flex flex-col items-center text-center">
        <div className="flex items-center gap-1 p-1 bg-[#14100F] rounded-lg mb-6">
          <button
            type="button"
            onClick={() => setLang('en-IN')}
            className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              lang === 'en-IN' ? 'bg-[#FFFCF4] text-[#1A1614]' : 'text-[#FFFCF4]/75 hover:text-white'
            }`}
          >
            English (India)
          </button>
          <button
            type="button"
            onClick={() => setLang('te-IN')}
            className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              lang === 'te-IN' ? 'bg-[#FFFCF4] text-[#1A1614]' : 'text-[#FFFCF4]/75 hover:text-white'
            }`}
          >
            Telugu (తెలుగు)
          </button>
        </div>

        <button
          type="button"
          onClick={toggleListening}
          className={`w-20 h-20 rounded-full flex items-center justify-center transition-transform hover:scale-105 cursor-pointer ${
            listening
              ? 'bg-[#C59E5B] text-[#14100F] shadow-lg shadow-[#C59E5B]/30'
              : 'bg-[#E6C792] text-[#14100F]'
          }`}
          aria-label={listening ? 'Stop voice recording' : 'Start voice recording'}
        >
          {listening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
        </button>

        {/* Animated Waveform Bars */}
        <div className="flex items-center justify-center gap-1.5 h-8 mt-5" aria-hidden="true">
          {[12, 22, 16, 28, 18, 26, 14, 24, 15, 20, 11].map((peak, idx) => (
            <span
              key={idx}
              className="w-1 rounded-full bg-[#E6C792] transition-all duration-150"
              style={{
                height: listening ? `${peak}px` : '4px',
                opacity: listening ? 1 : 0.35,
                animation: listening ? `pulse ${0.55 + (idx % 4) * 0.12}s ease-in-out infinite alternate` : 'none',
              }}
            />
          ))}
        </div>

        <p className="text-xs text-[#FFFCF4]/75 mt-3 max-w-md">
          {listening
            ? 'Listening… speak clearly and click the microphone button when finished.'
            : 'Example: "I want to organize a college farewell for 300 students with a budget of two lakh rupees in Hyderabad."'}
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>
      )}
      {successMsg && (
        <div className="p-4 rounded-xl bg-[#F7E8EE]/45 border border-[#941C50]/25 text-sm text-[#1A1614] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#941C50]" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Editable Transcript */}
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <label htmlFor="voice-transcript" className="text-xs font-semibold text-[#1A1614]">
            Transcript (editable)
          </label>
          <button
            type="button"
            onClick={() =>
              setTranscript(
                lang === 'te-IN'
                  ? 'హైదరాబాద్‌లో 300 మంది విద్యార్థులకు రెండు లక్షల రూపాయల బడ్జెట్‌తో కాలేజీ ఫేర్‌వెల్ పార్టీ ఏర్పాటు చేయాలి.'
                  : 'I want to organize a college farewell for 300 students with a budget of two lakh rupees in Hyderabad with warm courtyard lighting.'
              )
            }
            className="text-xs font-medium text-[#941C50] hover:underline cursor-pointer"
          >
            Insert Example
          </button>
        </div>

        <textarea
          id="voice-transcript"
          rows={3}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Your spoken text will appear here, or type an event request directly..."
          className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
        />

        <button
          type="button"
          onClick={handleExtract}
          disabled={parsing || !transcript.trim()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] disabled:opacity-60 cursor-pointer"
        >
          {parsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#C59E5B]" />}
          Extract Event Details
        </button>
      </div>

      {/* Confirmation Form */}
      {parsed && (
        <form onSubmit={handleConfirmCreate} className="bg-[#FFFFFF] border border-[#941C50]/35 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1A1614]">Review & Confirm Details</h2>
            <p className="text-xs text-[#1A1614]/65 mt-1">
              Edit anything below. Nothing is saved until you click Confirm & Create Event.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Event Name</label>
              <input
                required
                value={parsed.name}
                onChange={(e) => setParsed({ ...parsed, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Category</label>
              <select
                value={parsed.category}
                onChange={(e) => setParsed({ ...parsed, category: e.target.value as EventCategory })}
                className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              >
                {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Expected Guests</label>
              <input
                type="number"
                value={parsed.expectedGuests}
                onChange={(e) => setParsed({ ...parsed, expectedGuests: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Budget (₹)</label>
              <input
                type="number"
                value={parsed.budget}
                onChange={(e) => setParsed({ ...parsed, budget: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Date</label>
              <input
                type="date"
                value={parsed.date}
                onChange={(e) => setParsed({ ...parsed, date: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Location</label>
              <input
                value={parsed.location}
                onChange={(e) => setParsed({ ...parsed, location: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Venue</label>
              <input
                value={parsed.venue}
                onChange={(e) => setParsed({ ...parsed, venue: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Audience</label>
              <input
                value={parsed.audienceType}
                onChange={(e) => setParsed({ ...parsed, audienceType: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setParsed(null)}
              className="px-4 py-2 rounded-lg border border-[#1A1614]/20 text-xs font-medium cursor-pointer"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold hover:bg-[#D6B06E] disabled:opacity-60 cursor-pointer"
            >
              {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Confirm & Create Event
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
