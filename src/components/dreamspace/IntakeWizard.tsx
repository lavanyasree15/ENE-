import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Camera,
  Check,
  IndianRupee,
  MapPin,
  Palette,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  getDecorPresetForEvent,
  mapCategoryToDreamspace,
  resolveDecorBudget,
} from '../../lib/decorPresets';
import {
  DREAMSPACE_BUDGET_CATEGORIES,
  DREAMSPACE_EVENT_TYPES,
  DREAMSPACE_VENUE_TYPES,
  type BudgetPlanDoc,
  type DreamspaceBudgetCategory,
  type DreamspaceCategoryCapMap,
  type DreamspaceEventType,
  type DreamspaceVenueType,
  type EventDoc,
} from '../../lib/types';

export interface PendingVenuePhoto {
  id: string;
  dataUrl: string;
  originalName: string;
  angleLabel: string;
}

export interface IntakeSubmitPayload {
  linkedEventId?: string;
  eventName: string;
  eventType: DreamspaceEventType;
  eventDate: string;
  location: string;
  expectedGuests: number;
  totalBudget: number;
  categoryLimits: DreamspaceCategoryCapMap;
  venueType: DreamspaceVenueType;
  venueDimensions?: { lengthFt?: number; widthFt?: number; heightFt?: number };
  indoorOutdoor: 'Indoor' | 'Outdoor' | 'Hybrid';
  preferences: {
    theme: string;
    colors: string;
    floralPreferences: string;
    lightingStyle: string;
    stageBackdrop: string;
    styleDirection: 'Traditional' | 'Modern' | 'Fusion';
    additionalInstructions: string;
  };
  pendingPhotos: PendingVenuePhoto[];
}

interface IntakeWizardProps {
  linkedEvent?: EventDoc | null;
  linkedBudget?: BudgetPlanDoc | null;
  submitting: boolean;
  onSubmit: (payload: IntakeSubmitPayload) => Promise<void>;
  onCancel?: () => void;
}

const STEPS = [
  { id: 0, label: 'Event Basics', icon: Calendar },
  { id: 1, label: 'Budget & Caps', icon: IndianRupee },
  { id: 2, label: 'Venue & Photos', icon: Building2 },
  { id: 3, label: 'Decor Style', icon: Palette },
];

const ANGLE_OPTIONS = [
  'Main Stage Wall',
  'Wide Hall View',
  'Entrance / Foyer',
  'Dining Area',
  'Ceiling & Lighting',
  'Side Angle',
];

export function IntakeWizard({ linkedEvent, linkedBudget, submitting, onSubmit, onCancel }: IntakeWizardProps) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const initialPreset = getDecorPresetForEvent(linkedEvent?.category, linkedEvent?.themePreferences);

  const [eventName, setEventName] = useState(linkedEvent?.name || '');
  const [eventType, setEventType] = useState<DreamspaceEventType>(mapCategoryToDreamspace(linkedEvent?.category));
  const [eventDate, setEventDate] = useState(linkedEvent?.date || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const [location, setLocation] = useState(linkedEvent?.location || '');
  const [expectedGuests, setExpectedGuests] = useState(linkedEvent?.expectedGuests || 150);

  const [totalBudget, setTotalBudget] = useState(resolveDecorBudget(linkedEvent, linkedBudget));
  const [showCaps, setShowCaps] = useState(false);
  const [categoryLimits, setCategoryLimits] = useState<DreamspaceCategoryCapMap>({});

  const [venueType, setVenueType] = useState<DreamspaceVenueType>(
    initialPreset.indoorOutdoor === 'Outdoor' ? 'Outdoor garden' : 'Convention hall'
  );
  const [indoorOutdoor, setIndoorOutdoor] = useState<'Indoor' | 'Outdoor' | 'Hybrid'>(
    initialPreset.indoorOutdoor
  );
  const [lengthFt, setLengthFt] = useState('');
  const [widthFt, setWidthFt] = useState('');
  const [heightFt, setHeightFt] = useState('');
  const [pendingPhotos, setPendingPhotos] = useState<PendingVenuePhoto[]>([]);

  const [theme, setTheme] = useState(linkedEvent?.themePreferences || initialPreset.theme);
  const [colors, setColors] = useState(linkedEvent ? initialPreset.colors : '');
  const [floralPreferences, setFloralPreferences] = useState(
    linkedEvent ? initialPreset.floralPreferences : ''
  );
  const [lightingStyle, setLightingStyle] = useState(linkedEvent ? initialPreset.lightingStyle : '');
  const [stageBackdrop, setStageBackdrop] = useState(linkedEvent ? initialPreset.stageBackdrop : '');
  const [styleDirection, setStyleDirection] = useState<'Traditional' | 'Modern' | 'Fusion'>(
    initialPreset.styleDirection
  );
  const [additionalInstructions, setAdditionalInstructions] = useState(linkedEvent?.purpose || '');

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError('');
    const remaining = Math.max(0, 8 - pendingPhotos.length);
    const list = Array.from(files).slice(0, remaining);

    for (const file of list) {
      if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
        setError('Please upload JPEG, PNG, or WebP venue photographs.');
        continue;
      }
      if (file.size > 6 * 1024 * 1024) {
        setError(`${file.name} is larger than 6 MB. Please select a smaller photo.`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPendingPhotos((prev) => {
            if (prev.length >= 8) return prev;
            const angle = ANGLE_OPTIONS[prev.length % ANGLE_OPTIONS.length];
            return [
              ...prev,
              {
                id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                dataUrl: reader.result as string,
                originalName: file.name,
                angleLabel: angle,
              },
            ];
          });
        }
      };
      reader.readAsDataURL(file);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const updateCap = (cat: DreamspaceBudgetCategory, raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) {
      setCategoryLimits((prev) => {
        const next = { ...prev };
        delete next[cat];
        return next;
      });
      return;
    }
    const n = Number(cleaned);
    if (Number.isFinite(n) && n >= 0) {
      setCategoryLimits((prev) => ({ ...prev, [cat]: Math.round(n) }));
    }
  };

  const goNext = () => {
    setError('');
    if (step === 0) {
      if (eventName.trim().length < 2) {
        setError('Please enter your event name to continue.');
        return;
      }
      if (!eventDate) {
        setError('Please choose an event date.');
        return;
      }
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleFinalSubmit = async () => {
    setError('');
    if (eventName.trim().length < 2 || !eventDate) {
      setStep(0);
      setError('Event name and date are required.');
      return;
    }
    const dims = {
      lengthFt: Number(lengthFt) > 0 ? Number(lengthFt) : undefined,
      widthFt: Number(widthFt) > 0 ? Number(widthFt) : undefined,
      heightFt: Number(heightFt) > 0 ? Number(heightFt) : undefined,
    };
    await onSubmit({
      linkedEventId: linkedEvent?.id,
      eventName: eventName.trim(),
      eventType,
      eventDate,
      location: location.trim() || 'India',
      expectedGuests: Math.max(10, Number(expectedGuests) || 150),
      totalBudget,
      categoryLimits,
      venueType,
      venueDimensions: dims.lengthFt || dims.widthFt || dims.heightFt ? dims : undefined,
      indoorOutdoor,
      preferences: {
        theme: theme.trim(),
        colors: colors.trim(),
        floralPreferences: floralPreferences.trim(),
        lightingStyle: lightingStyle.trim(),
        stageBackdrop: stageBackdrop.trim(),
        styleDirection,
        additionalInstructions: additionalInstructions.trim(),
      },
      pendingPhotos,
    });
  };

  const perGuestEst = Math.round(totalBudget / Math.max(1, expectedGuests));

  return (
    <div className="rounded-2xl border border-[#1A1614]/12 bg-[#FFFFFF] shadow-sm overflow-hidden">
      {/* Stepper Bar */}
      <div className="bg-[#1A1614] px-6 py-4 text-[#FFFCF4]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto">
            {STEPS.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === step;
              const done = idx < step;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (idx < step || eventName.trim().length >= 2) setStep(idx);
                  }}
                  className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                    active
                      ? 'bg-[#C59E5B] text-[#1A1614]'
                      : done
                      ? 'bg-[#E6C792]/20 text-[#E6C792]'
                      : 'bg-white/5 text-[#FFFCF4]/65 hover:bg-white/10'
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs text-[#FFFCF4]/70 hover:text-white underline underline-offset-4"
            >
              Back to projects
            </button>
          )}
        </div>
      </div>

      <div className="p-6 md:p-8">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="step-0"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <h3 className="font-display text-2xl text-[#1A1614]">Tell us about your event</h3>
                <p className="text-sm text-[#1A1614]/65 mt-1">
                  Every concept, material estimate, and camera walkthrough adapts dynamically to your celebration.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-1.5">
                    Event Name *
                  </label>
                  <input
                    type="text"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    placeholder="e.g., Ananya & Karthik Reception"
                    className="w-full rounded-xl border border-[#1A1614]/15 bg-white px-4 py-2.5 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#E6C792]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-1.5">
                    Event Date *
                  </label>
                  <input
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full rounded-xl border border-[#1A1614]/15 bg-white px-4 py-2.5 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#E6C792]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-2">
                  Event Type
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DREAMSPACE_EVENT_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setEventType(type)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                        eventType === type
                          ? 'border-[#1A1614] bg-[#1A1614] text-[#FFFCF4]'
                          : 'border-[#1A1614]/12 bg-white text-[#1A1614] hover:border-[#941C50]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#941C50]" /> City / Location
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., Hyderabad, Telangana"
                    className="w-full rounded-xl border border-[#1A1614]/15 bg-white px-4 py-2.5 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#E6C792]"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-1.5">
                    <Users className="w-3.5 h-3.5 text-[#941C50]" /> Expected Guests
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={20000}
                    value={expectedGuests}
                    onChange={(e) => setExpectedGuests(Math.max(10, Number(e.target.value) || 10))}
                    className="w-full rounded-xl border border-[#1A1614]/15 bg-white px-4 py-2.5 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#E6C792]"
                  />
                </div>
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <h3 className="font-display text-2xl text-[#1A1614]">Set your strict decoration budget</h3>
                <p className="text-sm text-[#1A1614]/65 mt-1">
                  Our backend Budget Intelligence Engine enforces this cap across all three concepts — never silently overspending.
                </p>
              </div>

              <div className="rounded-2xl bg-[#FFFCF4] border border-[#C59E5B]/30 p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#1A1614]/60">
                      Total Decoration Budget (INR)
                    </span>
                    <div className="font-display text-4xl text-[#1A1614] mt-1 tabular-nums">
                      ₹{totalBudget.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-[#1A1614]/60 block">Estimated per guest</span>
                    <span className="text-lg font-bold text-[#941C50] tabular-nums">
                      ₹{perGuestEst.toLocaleString('en-IN')} / guest
                    </span>
                  </div>
                </div>

                <input
                  type="range"
                  min={25000}
                  max={2500000}
                  step={5000}
                  value={Math.min(2500000, totalBudget)}
                  onChange={(e) => setTotalBudget(Number(e.target.value))}
                  className="w-full accent-[#C59E5B] h-2 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-[#1A1614]/55 mt-2 tabular-nums">
                  <span>₹25,000</span>
                  <span>₹3,00,000</span>
                  <span>₹10,00,000</span>
                  <span>₹25,00,000</span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {[75000, 150000, 300000, 500000, 1000000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTotalBudget(preset)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        totalBudget === preset
                          ? 'bg-[#1A1614] text-[#FFFCF4]'
                          : 'bg-white border border-[#1A1614]/12 text-[#1A1614] hover:border-[#C59E5B]'
                      }`}
                    >
                      ₹{(preset / 100000).toFixed(preset < 100000 ? 2 : 1).replace(/\.0$/, '')}L
                    </button>
                  ))}
                  <input
                    type="number"
                    min={10000}
                    max={50000000}
                    value={totalBudget}
                    onChange={(e) => setTotalBudget(Math.max(10000, Number(e.target.value) || 10000))}
                    aria-label="Exact INR budget"
                    className="w-36 rounded-lg border border-[#1A1614]/15 bg-white px-3 py-1.5 text-xs text-[#1A1614] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowCaps((v) => !v)}
                  className="text-xs font-semibold text-[#941C50] hover:text-[#1A1614] underline underline-offset-4"
                >
                  {showCaps ? 'Hide optional category-specific limits' : '+ Set optional category-specific budget limits (skippable)'}
                </button>
                {showCaps && (
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {DREAMSPACE_BUDGET_CATEGORIES.map((cat) => (
                      <div key={cat} className="rounded-xl border border-[#1A1614]/10 bg-white p-3">
                        <label className="block text-[11px] font-semibold text-[#1A1614]/75 mb-1">
                          {cat}
                        </label>
                        <input
                          type="number"
                          min={0}
                          placeholder="Auto-allocate"
                          value={categoryLimits[cat] ?? ''}
                          onChange={(e) => updateCap(cat, e.target.value)}
                          className="w-full rounded-lg border border-[#1A1614]/15 px-2.5 py-1.5 text-xs text-[#1A1614] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#E6C792]"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <h3 className="font-display text-2xl text-[#1A1614]">Venue layout & real photographs</h3>
                <p className="text-sm text-[#1A1614]/65 mt-1">
                  Dimensions and photos are optional — uploading multiple angles lets live AI rendering preserve your real architecture.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-2">
                    Venue Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {DREAMSPACE_VENUE_TYPES.map((vt) => (
                      <button
                        key={vt}
                        type="button"
                        onClick={() => {
                          setVenueType(vt);
                          if (vt === 'Outdoor garden' || vt === 'Open ground') setIndoorOutdoor('Outdoor');
                          else if (vt === 'Convention hall' || vt === 'Hotel ballroom') setIndoorOutdoor('Indoor');
                        }}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          venueType === vt
                            ? 'border-[#1A1614] bg-[#1A1614] text-[#FFFCF4]'
                            : 'border-[#1A1614]/12 bg-white text-[#1A1614] hover:border-[#941C50]'
                        }`}
                      >
                        {vt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-2">
                    Setting
                  </label>
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    {(['Indoor', 'Outdoor', 'Hybrid'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setIndoorOutdoor(opt)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          indoorOutdoor === opt
                            ? 'border-[#941C50] bg-[#E6C792]/30 text-[#1A1614]'
                            : 'border-[#1A1614]/12 bg-white text-[#1A1614]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-1.5">
                    Dimensions in feet (Optional)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      min={0}
                      placeholder="Length ft"
                      value={lengthFt}
                      onChange={(e) => setLengthFt(e.target.value)}
                      className="rounded-lg border border-[#1A1614]/15 bg-white px-2.5 py-2 text-xs text-[#1A1614]"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Width ft"
                      value={widthFt}
                      onChange={(e) => setWidthFt(e.target.value)}
                      className="rounded-lg border border-[#1A1614]/15 bg-white px-2.5 py-2 text-xs text-[#1A1614]"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Height ft"
                      value={heightFt}
                      onChange={(e) => setHeightFt(e.target.value)}
                      className="rounded-lg border border-[#1A1614]/15 bg-white px-2.5 py-2 text-xs text-[#1A1614]"
                    />
                  </div>
                </div>
              </div>

              {/* Multi-angle venue photo upload */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70">
                    <Camera className="w-3.5 h-3.5 text-[#941C50]" /> Upload Actual Venue Photos (Optional, up to 8)
                  </label>
                  <span className="text-[11px] text-[#1A1614]/55">{pendingPhotos.length} / 8 added</span>
                </div>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFilesSelected(e.target.files)}
                />

                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={pendingPhotos.length >= 8}
                  className="w-full rounded-2xl border-2 border-dashed border-[#1A1614]/20 bg-white/70 hover:bg-[#FFFCF4] px-4 py-6 text-center transition disabled:opacity-50"
                >
                  <Upload className="w-6 h-6 mx-auto text-[#941C50] mb-2" />
                  <p className="text-sm font-medium text-[#1A1614]">Click to upload photos from different venue angles</p>
                  <p className="text-xs text-[#1A1614]/55 mt-0.5">JPEG, PNG, or WebP · Max 6 MB each · Skippable</p>
                </button>

                {pendingPhotos.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {pendingPhotos.map((photo) => (
                      <div key={photo.id} className="rounded-xl border border-[#1A1614]/12 bg-white overflow-hidden">
                        <div className="relative h-24 bg-[#FFFCF4]">
                          <img src={photo.dataUrl} alt={photo.angleLabel} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setPendingPhotos((prev) => prev.filter((p) => p.id !== photo.id))}
                            className="absolute top-1.5 right-1.5 rounded-full bg-[#1A1614]/80 p-1 text-white hover:bg-red-700"
                            aria-label="Remove venue photo"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="p-2">
                          <select
                            value={photo.angleLabel}
                            onChange={(e) =>
                              setPendingPhotos((prev) =>
                                prev.map((p) => (p.id === photo.id ? { ...p, angleLabel: e.target.value } : p))
                              )
                            }
                            className="w-full rounded border border-[#1A1614]/15 px-1.5 py-1 text-[11px] text-[#1A1614]"
                          >
                            {ANGLE_OPTIONS.map((ang) => (
                              <option key={ang} value={ang}>
                                {ang}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div>
                <h3 className="font-display text-2xl text-[#1A1614]">Decoration preferences</h3>
                <p className="text-sm text-[#1A1614]/65 mt-1">
                  All fields here are optional — leave blank to let DreamSpace AI propose three distinct directions.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-2">
                  Style Direction
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Traditional', 'Modern', 'Fusion'] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => setStyleDirection(dir)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                        styleDirection === dir
                          ? 'border-[#1A1614] bg-[#1A1614] text-[#FFFCF4]'
                          : 'border-[#1A1614]/12 bg-white text-[#1A1614] hover:border-[#C59E5B]'
                      }`}
                    >
                      {dir}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-1.5">
                    Preferred Theme (Optional)
                  </label>
                  <input
                    type="text"
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                    placeholder="e.g., Coastal Ivory Courtyard"
                    className="w-full rounded-xl border border-[#1A1614]/15 bg-white px-3.5 py-2.5 text-sm text-[#1A1614]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-1.5">
                    Preferred Colours (Optional)
                  </label>
                  <input
                    type="text"
                    value={colors}
                    onChange={(e) => setColors(e.target.value)}
                    placeholder="e.g., Cream, Ocean Blue, Gold"
                    className="w-full rounded-xl border border-[#1A1614]/15 bg-white px-3.5 py-2.5 text-sm text-[#1A1614]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-1.5">
                    Floral Preferences (Optional)
                  </label>
                  <input
                    type="text"
                    value={floralPreferences}
                    onChange={(e) => setFloralPreferences(e.target.value)}
                    placeholder="e.g., Jasmine, white roses, eucalyptus"
                    className="w-full rounded-xl border border-[#1A1614]/15 bg-white px-3.5 py-2.5 text-sm text-[#1A1614]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-1.5">
                    Lighting Style (Optional)
                  </label>
                  <input
                    type="text"
                    value={lightingStyle}
                    onChange={(e) => setLightingStyle(e.target.value)}
                    placeholder="e.g., Warm fairy canopy & brass lanterns"
                    className="w-full rounded-xl border border-[#1A1614]/15 bg-white px-3.5 py-2.5 text-sm text-[#1A1614]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-1.5">
                  Stage & Backdrop Preferences (Optional)
                </label>
                <input
                  type="text"
                  value={stageBackdrop}
                  onChange={(e) => setStageBackdrop(e.target.value)}
                  placeholder="e.g., Curved arched stage with layered sheer drapes"
                  className="w-full rounded-xl border border-[#1A1614]/15 bg-white px-3.5 py-2.5 text-sm text-[#1A1614]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1614]/70 mb-1.5">
                  Additional Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  value={additionalInstructions}
                  onChange={(e) => setAdditionalInstructions(e.target.value)}
                  placeholder="Any cultural motifs, wheelchair access aisle, branding rules, or things to avoid..."
                  className="w-full rounded-xl border border-[#1A1614]/15 bg-white px-3.5 py-2.5 text-sm text-[#1A1614]"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        {/* Footer navigation */}
        <div className="mt-8 flex items-center justify-between border-t border-[#1A1614]/10 pt-5">
          <button
            type="button"
            disabled={step === 0 || submitting}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="flex items-center gap-1.5 rounded-xl border border-[#1A1614]/15 px-4 py-2.5 text-xs font-semibold text-[#1A1614] hover:bg-[#FFFCF4] disabled:opacity-40"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={goNext}
              className="flex items-center gap-1.5 rounded-xl bg-[#1A1614] px-5 py-2.5 text-xs font-semibold text-[#FFFCF4] hover:bg-[#941C50] transition"
            >
              Continue <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinalSubmit}
              className="flex items-center gap-2 rounded-xl bg-[#C59E5B] px-6 py-2.5 text-xs font-bold text-[#1A1614] hover:bg-[#D6B06E] transition disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              {submitting ? 'Validating budget & saving...' : 'Validate Budget & Create Project'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
