import { formatDuration, formatINR, formatShortDate } from './format';
import type {
  BudgetPlanDoc,
  EventCategory,
  EventDNA,
  EventDoc,
  EventSchedulePlan,
  FoodMenuPlan,
  GamesEntertainmentPlan,
  PosterConcept,
  ResourceVendorPlan,
  SpeechesAnnouncementsPlan,
} from './types';

export interface PreviewTask {
  title: string;
  phase: 'Pre-Event' | 'Setup' | 'Live Show' | 'Wrap-Up';
  assignee: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
}

export interface EventBlueprint {
  dna: EventDNA;
  budget: BudgetPlanDoc;
  schedulePlan: EventSchedulePlan;
  foodMenu: FoodMenuPlan;
  resourcePlan: ResourceVendorPlan;
  entertainmentPlan: GamesEntertainmentPlan;
  posterConcept: PosterConcept;
  speechesPlan: SpeechesAnnouncementsPlan;
  tasks: PreviewTask[];
  source: 'instant' | 'ai';
}

const BUDGET_SPLITS: Record<
  EventCategory,
  Array<{ category: BudgetPlanDoc['allocations'][number]['category']; pct: number; tip: string }>
> = {
  Wedding: [
    { category: 'Venue', pct: 26, tip: 'Prioritize indoor-outdoor courtyards with built-in rain cover.' },
    { category: 'Food & Catering', pct: 32, tip: 'Offer curated seasonal stations to keep quality high and waste low.' },
    { category: 'Decoration', pct: 18, tip: 'Reuse ceremony florals and drapery across the reception stage.' },
    { category: 'Entertainment', pct: 9, tip: 'Pair live acoustic sets at dusk with a DJ for the late reception.' },
    { category: 'Photography', pct: 10, tip: 'Reserve golden-hour portraits 45 minutes prior to guest arrival.' },
    { category: 'Miscellaneous', pct: 5, tip: 'Hold buffer for valet, permits, and welcome refreshments.' },
  ],
  'College Fest': [
    { category: 'Venue', pct: 18, tip: 'Lock auditorium slots and outdoor power distribution early.' },
    { category: 'Food & Catering', pct: 22, tip: 'Coordinate combo meal coupons or student food stalls.' },
    { category: 'Decoration', pct: 15, tip: 'Use bold lighting washes and modular backdrop banners.' },
    { category: 'Entertainment', pct: 28, tip: 'Allocate top share to stage sound, truss, and headline acts.' },
    { category: 'Photography', pct: 8, tip: 'Assign a reels crew alongside still photography.' },
    { category: 'Miscellaneous', pct: 9, tip: 'Reserve for ID lanyards, security, first aid, and generator backup.' },
  ],
  Birthday: [
    { category: 'Venue', pct: 22, tip: 'Book private rooftops or garden lounges with flexible curfew.' },
    { category: 'Food & Catering', pct: 34, tip: 'Include a custom cake plus shareable grazing boards.' },
    { category: 'Decoration', pct: 19, tip: 'Anchor the room with one focal tablescape and warm lighting.' },
    { category: 'Entertainment', pct: 12, tip: 'Curate personalized playlists, trivia, or an acoustic trio.' },
    { category: 'Photography', pct: 8, tip: 'Pair candid photography with an instant print guestbook.' },
    { category: 'Miscellaneous', pct: 5, tip: 'Cover thoughtful favors, printed menus, and transport.' },
  ],
  Workshop: [
    { category: 'Venue', pct: 26, tip: 'Choose bright rooms with modular tables and power strips.' },
    { category: 'Food & Catering', pct: 24, tip: 'Keep sessions energized with coffee breaks and light lunches.' },
    { category: 'Decoration', pct: 8, tip: 'Focus on crisp directional signage and facilitator backdrops.' },
    { category: 'Entertainment', pct: 12, tip: 'Budget for hands-on kits, projector rigs, and wireless mics.' },
    { category: 'Photography', pct: 8, tip: 'Capture group demos and short participant testimonials.' },
    { category: 'Miscellaneous', pct: 22, tip: 'Allocate for workbooks, certificates, badges, and stationery.' },
  ],
  'Corporate Event': [
    { category: 'Venue', pct: 28, tip: 'Confirm high-speed Wi-Fi, breakout rooms, and loading docks.' },
    { category: 'Food & Catering', pct: 28, tip: 'Keep lunch light and energize breaks with artisanal coffee.' },
    { category: 'Decoration', pct: 10, tip: 'Invest in crisp stage signage and branded wayfinding.' },
    { category: 'Entertainment', pct: 14, tip: 'Book keynote AV setup and networking mixer ambience.' },
    { category: 'Photography', pct: 10, tip: 'Capture headshots, keynotes, and same-day press stills.' },
    { category: 'Miscellaneous', pct: 10, tip: 'Hold buffer for badges, AV spares, and speaker logistics.' },
  ],
  'Farewell Party': [
    { category: 'Venue', pct: 20, tip: 'Choose courtyards or halls with room for photo corners.' },
    { category: 'Food & Catering', pct: 30, tip: 'Mix mocktail bars with easy starters and buffet mains.' },
    { category: 'Decoration', pct: 17, tip: 'Build memory walls, polaroid timelines, and warm bulb canopies.' },
    { category: 'Entertainment', pct: 19, tip: 'Balance superlative awards, tribute videos, and open dance.' },
    { category: 'Photography', pct: 9, tip: 'Guarantee group batch photos before sunset fades.' },
    { category: 'Miscellaneous', pct: 5, tip: 'Budget for keepsake mementos, sashes, and tribute cards.' },
  ],
  Conference: [
    { category: 'Venue', pct: 30, tip: 'Audit seating sightlines and microphone acoustics across tiers.' },
    { category: 'Food & Catering', pct: 26, tip: 'Run parallel buffet lines to avoid turnaround delays.' },
    { category: 'Decoration', pct: 9, tip: 'Clean architectural backdrop with legible projection zones.' },
    { category: 'Entertainment', pct: 15, tip: 'Include LED wall, dual wireless mics, and recording.' },
    { category: 'Photography', pct: 9, tip: 'Deliver highlight clips for next-day attendee recaps.' },
    { category: 'Miscellaneous', pct: 11, tip: 'Plan for registration tablets, lanyards, and tech standby.' },
  ],
  'Cultural Gala': [
    { category: 'Venue', pct: 24, tip: 'Favor heritage halls or coastal terraces with good acoustics.' },
    { category: 'Food & Catering', pct: 29, tip: 'Design a regional tasting menu telling a cultural story.' },
    { category: 'Decoration', pct: 19, tip: 'Highlight brass accents, woven textiles, and warm lanterns.' },
    { category: 'Entertainment', pct: 15, tip: 'Alternate live classical performances with ensemble acts.' },
    { category: 'Photography', pct: 8, tip: 'Capture candid emotion and craftsmanship details.' },
    { category: 'Miscellaneous', pct: 5, tip: 'Green room hospitality, printed programs, and ushers.' },
  ],
  Celebration: [
    { category: 'Venue', pct: 24, tip: 'Pick a flexible space allowing custom lighting and flow.' },
    { category: 'Food & Catering', pct: 30, tip: 'Plan vegetarian and vegan options upfront.' },
    { category: 'Decoration', pct: 17, tip: 'Anchor the room with a cohesive 3-color palette.' },
    { category: 'Entertainment', pct: 14, tip: 'Match music tempo to arrival, dinner, and peak hours.' },
    { category: 'Photography', pct: 9, tip: 'Brief photographers on key family or team moments.' },
    { category: 'Miscellaneous', pct: 6, tip: 'Keep a small reserve for last-minute guest additions.' },
  ],
};

function parseMinutes(timeStr?: string, fallback = 18 * 60): number {
  if (!timeStr) return fallback;
  const [h, m] = timeStr.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallback;
  return h * 60 + m;
}

function formatClock(totalMins: number): string {
  const norm = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function buildPalette(themePref: string): EventDNA['colorPalette'] {
  const lower = themePref.toLowerCase();
  if (lower.includes('burgundy') || lower.includes('royal')) {
    return [
      { name: 'Royal Burgundy', hex: '#941C50', usage: 'Stage drapery, floral accents & RSVP seal' },
      { name: 'Ivory Silk', hex: '#FFFCF4', usage: 'Linens, backdrops & invitation stock' },
      { name: 'Antique Gold', hex: '#C59E5B', usage: 'Brass lanterns, cutlery & typography' },
      { name: 'Deep Obsidian', hex: '#1A1614', usage: 'Table menus, signage frames & contrast' },
    ];
  }
  if (lower.includes('garden') || lower.includes('botanical') || lower.includes('sage')) {
    return [
      { name: 'Eucalyptus Sage', hex: '#5D7B6F', usage: 'Table runners, florals & welcome board' },
      { name: 'Warm Cream', hex: '#FAF6EE', usage: 'Drapery, canopy & printed cards' },
      { name: 'Brushed Brass', hex: '#B89758', usage: 'Candlesticks, signage & framing' },
      { name: 'Deep Forest', hex: '#283A33', usage: 'Text accents & seating tags' },
    ];
  }
  if (lower.includes('charcoal') || lower.includes('black')) {
    return [
      { name: 'Obsidian Night', hex: '#1A1614', usage: 'Stage backdrop & lounge drapery' },
      { name: 'Champagne Gold', hex: '#C59E5B', usage: 'Lighting wash & foil lettering' },
      { name: 'Pearl Ivory', hex: '#F7F3EB', usage: 'Contrast florals & napkins' },
      { name: 'Warm Slate', hex: '#4E4744', usage: 'Secondary signage & seating' },
    ];
  }
  return [
    { name: 'Champagne Gold', hex: '#C59E5B', usage: 'Lantern canopies, foil accents & signage' },
    { name: 'Alabaster Ivory', hex: '#FFFCF4', usage: 'Main linens, floral base & invites' },
    { name: 'Wine Rose', hex: '#941C50', usage: 'Signature focal blooms & callouts' },
    { name: 'Espresso Ink', hex: '#1A1614', usage: 'Editorial menus & table typography' },
  ];
}

function buildLocalizedCopy(event: EventDoc, duration: string) {
  const dateLabel = formatShortDate(event.date);
  const timeLabel = `${event.startTime || '18:00'} – ${event.endTime || '22:00'} (${duration})`;
  const venueLabel = `${event.venue}, ${event.location}`;
  const lang = event.preferredLanguage;

  if (lang === 'Telugu') {
    return {
      headline: `${event.name} కు ఆహ్వానం`,
      tagline: `${event.themePreferences || 'ప్రత్యేక వేడుక'} · మీ అందరికీ ఆహ్వానం`,
      whatsappBlurb: `నమస్కారం! ${event.name} (${event.category}) కు మిమ్మల్ని సాదరంగా ఆహ్వానిస్తున్నాము.\n📅 తేదీ: ${dateLabel}\n⏰ సమయం: ${timeLabel}\n📍 వేదిక: ${venueLabel}\nమీ రాక మాకు ఎంతో ఆనందం కలిగిస్తుంది!`,
      emailSubject: `సాదర ఆహ్వానం: ${event.name} (${dateLabel})`,
      emailBody: `ప్రియమైన అతిథులకు,\n\n${dateLabel} న ${venueLabel} లో జరగనున్న ${event.name} వేడుకకు మిమ్మల్ని కుటుంబ సమేతంగా ఆహ్వానిస్తున్నాము.\nసమయం: ${timeLabel}\nథీమ్: ${event.themePreferences}\n\nదయచేసి మీ రాకను త్వరగా తెలియజేయగలరు.`,
      socialCaption: `${event.name} కోసం రంగం సిద్ధమైంది! ${dateLabel} న ${event.location} లో కలుద్దాం.`,
      welcomeSpeech: `అందరికీ నమస్కారం! ఈ రోజు ${venueLabel} లో జరుగుతున్న ${event.name} వేడుకకు విచ్చేసిన ప్రతి ఒక్కరికీ హృదయపూర్వక స్వాగతం. మీ అందరి సమక్షంలో ఈ మధురమైన క్షణాలను పంచుకోవడం మాకు ఎంతో ఆనందంగా ఉంది.`,
      openingAnnouncement: `గౌరవనీయ అతిథులారా, మరికొద్ది నిమిషాల్లో ${event.name} కార్యక్రమం ప్రారంభం కాబోతోంది. దయచేసి మీ ఆసనాల్లో కూర్చోగలరు.`,
      transitionCue: `ఇప్పుడు మన తర్వాతి ప్రత్యేక కార్యక్రమం ప్రారంభించబోతున్నాము — మీ కరతాళ ధ్వనులతో ఆహ్వానిద్దాం!`,
      closingVoteOfThanks: `ఈ రోజు ${event.name} ను విజయవంతం చేసిన ప్రతి అతిథికి, నిర్వాహకులకు మరియు వేదిక బృందానికి మా హృదయపూర్వక ధన్యవాదాలు.`,
      reminders: [
        `గుర్తు: ${event.name} రేపు ${dateLabel}, ${event.startTime || '18:00'} కు ${venueLabel} లో ప్రారంభమవుతుంది.`,
        `మరికొద్ది గంటల్లో కలుద్దాం! ${event.name} కోసం దయచేసి సమయానికి విచ్చేయండి.`,
      ],
    };
  }

  if (lang === 'Hindi') {
    return {
      headline: `${event.name} में आपका स्वागत है`,
      tagline: `${event.themePreferences || 'विशेष उत्सव'} · सादर आमंत्रण`,
      whatsappBlurb: `नमस्ते! आपको ${event.name} (${event.category}) में सादर आमंत्रित किया जाता है।\n📅 दिनांक: ${dateLabel}\n⏰ समय: ${timeLabel}\n📍 स्थान: ${venueLabel}\nकृपया पधारकर इस अवसर को यादगार बनाएं!`,
      emailSubject: `सादर निमंत्रण: ${event.name} — ${dateLabel}`,
      emailBody: `प्रिय अतिथि,\n\nहमें आपको ${dateLabel} को ${venueLabel} में आयोजित ${event.name} में आमंत्रित करते हुए अत्यंत प्रसन्नता हो रही है।\nसमय: ${timeLabel}\nथीम: ${event.themePreferences}\n\nकृपया अपनी उपस्थिति की पुष्टि करें।`,
      socialCaption: `${event.name} की तैयारियां जोरों पर! ${dateLabel} को ${event.location} में मिलते हैं।`,
      welcomeSpeech: `आप सभी को नमस्कार! आज ${venueLabel} में आयोजित ${event.name} में पधारे सभी अतिथियों का हार्दिक स्वागत है। आपकी उपस्थिति ने इस शाम को और भी खास बना दिया है।`,
      openingAnnouncement: `कृपया ध्यान दें, ${event.name} का कार्यक्रम कुछ ही क्षणों में प्रारंभ होने जा रहा है। सभी अतिथि अपना स्थान ग्रहण करें।`,
      transitionCue: `आइए अब बढ़ते हैं आज के अगले विशेष आकर्षण की ओर!`,
      closingVoteOfThanks: `${event.name} को सफल और यादगार बनाने के लिए आप सभी अतिथियों और टीम का दिल से धन्यवाद।`,
      reminders: [
        `स्मरण: ${event.name} कल ${dateLabel} को ${event.startTime || '18:00'} बजे ${venueLabel} में है।`,
        `जल्द मिलते हैं! कृपया ${event.name} के लिए समय पर पधारें।`,
      ],
    };
  }

  if (lang === 'Tamil') {
    return {
      headline: `${event.name} அழைப்பிதழ்`,
      tagline: `${event.themePreferences || 'சிறப்பு நிகழ்வு'} · அன்புடன் அழைக்கிறோம்`,
      whatsappBlurb: `வணக்கம்! ${event.name} (${event.category}) விழாவிற்கு உங்களை அன்புடன் அழைக்கிறோம்.\n📅 தேதி: ${dateLabel}\n⏰ நேரம்: ${timeLabel}\n📍 இடம்: ${venueLabel}`,
      emailSubject: `அன்பான அழைப்பு: ${event.name} (${dateLabel})`,
      emailBody: `அன்புள்ள விருந்தினர்களுக்கு,\n\n${dateLabel} அன்று ${venueLabel} இல் நடைபெறும் ${event.name} நிகழ்வில் கலந்துகொள்ள உங்களை அன்புடன் அழைக்கிறோம்.\nநேரம்: ${timeLabel}`,
      socialCaption: `${event.name} விழாவுக்கு தயாராகுங்கள்! ${dateLabel} அன்று ${event.location} இல் சந்திப்போம்.`,
      welcomeSpeech: `அனைவருக்கும் வணக்கம்! ${venueLabel} இல் நடைபெறும் ${event.name} நிகழ்விற்கு வருகை தந்துள்ள உங்கள் அனைவரையும் மனதார வரவேற்கிறோம்.`,
      openingAnnouncement: `${event.name} நிகழ்ச்சி இன்னும் சில நிமிடங்களில் தொடங்க உள்ளது. தயவுசெய்து உங்கள் இருக்கைகளில் அமரவும்.`,
      transitionCue: `இப்போது அடுத்த சிறப்பு நிகழ்ச்சிக்கு செல்லலாம்!`,
      closingVoteOfThanks: `${event.name} நிகழ்வை சிறப்பாக மாற்றிய உங்கள் அனைவருக்கும் மனமார்ந்த நன்றிகள்.`,
      reminders: [
        `நினைவூட்டல்: ${event.name} நாளை ${dateLabel}, ${event.startTime || '18:00'} மணிக்கு ${venueLabel} இல்.`,
        `விரைவில் சந்திப்போம்! ${event.name} நிகழ்விற்கு சரியான நேரத்தில் வருகை தாருங்கள்.`,
      ],
    };
  }

  if (lang === 'Kannada') {
    return {
      headline: `${event.name} ಆಹ್ವಾನ`,
      tagline: `${event.themePreferences || 'ವಿಶೇಷ ಕಾರ್ಯಕ್ರಮ'} · ಪ್ರೀತಿಯ ಆಹ್ವಾನ`,
      whatsappBlurb: `ನಮಸ್ಕಾರ! ${event.name} (${event.category}) ಕಾರ್ಯಕ್ರಮಕ್ಕೆ ನಿಮ್ಮನ್ನು ಹೃತ್ಪೂರ್ವಕವಾಗಿ ಆಹ್ವಾನಿಸುತ್ತಿದ್ದೇವೆ.\n📅 ದಿನಾಂಕ: ${dateLabel}\n⏰ ಸಮಯ: ${timeLabel}\n📍 ಸ್ಥಳ: ${venueLabel}`,
      emailSubject: `ಪ್ರೀತಿಯ ಆಹ್ವಾನ: ${event.name} (${dateLabel})`,
      emailBody: `ಆತ್ಮೀಯ ಅತಿಥಿಗಳೇ,\n\n${dateLabel} ರಂದು ${venueLabel} ನಲ್ಲಿ ನಡೆಯಲಿರುವ ${event.name} ಕಾರ್ಯಕ್ರಮಕ್ಕೆ ನಿಮ್ಮನ್ನು ಆಹ್ವಾನಿಸುತ್ತಿದ್ದೇವೆ.\nಸಮಯ: ${timeLabel}`,
      socialCaption: `${event.name} ಸಂಭ್ರಮಕ್ಕೆ ಸಿದ್ಧರಾಗಿ! ${dateLabel} ರಂದು ${event.location} ನಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.`,
      welcomeSpeech: `ಎಲ್ಲರಿಗೂ ನಮಸ್ಕಾರ! ${venueLabel} ನಲ್ಲಿ ನಡೆಯುತ್ತಿರುವ ${event.name} ಕಾರ್ಯಕ್ರಮಕ್ಕೆ ಆಗಮಿಸಿದ ಎಲ್ಲರಿಗೂ ಹೃತ್ಪೂರ್ವಕ ಸ್ವಾಗತ.`,
      openingAnnouncement: `ಕೆಲವೇ ನಿಮಿಷಗಳಲ್ಲಿ ${event.name} ಆರಂಭವಾಗಲಿದೆ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಆಸನಗಳನ್ನು ಅಲಂಕರಿಸಿ.`,
      transitionCue: `ಈಗ ನಮ್ಮ ಮುಂದಿನ ವಿಶೇಷ ಕಾರ್ಯಕ್ರಮವನ್ನು ಆನಂದಿಸೋಣ!`,
      closingVoteOfThanks: `${event.name} ಯಶಸ್ಸಿಗೆ ಸಹಕರಿಸಿದ ಎಲ್ಲರಿಗೂ ಹೃತ್ಪೂರ್ವಕ ಧನ್ಯವಾದಗಳು.`,
      reminders: [
        `ನೆನಪು: ${event.name} ನಾಳೆ ${dateLabel}, ${event.startTime || '18:00'} ಗಂಟೆಗೆ ${venueLabel} ನಲ್ಲಿ.`,
        `ಶೀಘ್ರದಲ್ಲೇ ಭೇಟಿಯಾಗೋಣ! ದಯವಿಟ್ಟು ಸಮಯಕ್ಕೆ ಸರಿಯಾಗಿ ಆಗಮಿಸಿ.`,
      ],
    };
  }

  return {
    headline: event.name,
    tagline: event.themePreferences || 'Imagine It. Plan It. Experience It.',
    whatsappBlurb: `You're warmly invited to *${event.name}* (${event.category})!\n📅 Date: ${dateLabel}\n⏰ Time: ${timeLabel}\n📍 Venue: ${venueLabel}\n✨ Theme: ${event.themePreferences}\n\nPlease RSVP soon — we can't wait to celebrate together!`,
    emailSubject: `You're Invited: ${event.name} · ${dateLabel}`,
    emailBody: `Dear Guest,\n\nWe are delighted to invite you to ${event.name}, hosted at ${venueLabel} on ${dateLabel} from ${timeLabel}.\n\nTheme & Attire: ${event.themePreferences}\nAudience: ${event.audienceType}\n\nKindly confirm your attendance and meal preference using your RSVP link.\n\nWarm regards,\n${event.ownerName || 'The Organizing Team'}`,
    socialCaption: `Countdown begins for ${event.name} in ${event.location}! Join us on ${dateLabel} (${timeLabel}) at ${event.venue}.`,
    welcomeSpeech: `Good evening everyone, and a very warm welcome to ${event.name} here at ${venueLabel}. Thank you to each of you for joining us from near and far. Over the next ${duration}, we have thoughtfully curated moments, conversations, and hospitality centered on ${event.purpose || `bringing ${event.audienceType} together`}. Please relax, connect, and enjoy the experience.`,
    openingAnnouncement: `Ladies and gentlemen, thank you for arriving at ${event.venue}. We will begin our main program for ${event.name} shortly — please find your seats and enjoy the welcome refreshments.`,
    transitionCue: `We hope you're enjoying ${event.name}! Up next, let's gather near the main zone as we move into the centerpiece session of the schedule.`,
    closingVoteOfThanks: `Before we close, a heartfelt thank you to every guest, host, vendor, and volunteer who made ${event.name} unforgettable. Safe travels home, and please share your feedback via the event link.`,
    reminders: [
      `Reminder: ${event.name} is tomorrow (${dateLabel}) starting at ${event.startTime || '18:00'} at ${venueLabel}. Dress code inspired by ${event.themePreferences}.`,
      `Doors open soon for ${event.name}! Check in smoothly at the welcome desk at ${event.venue}.`,
    ],
  };
}

export function buildInstantBlueprint(event: EventDoc, existingBudget?: BudgetPlanDoc | null): EventBlueprint {
  const now = new Date().toISOString();
  const duration = formatDuration(event.startTime, event.endTime);
  const startMin = parseMinutes(event.startTime, 17 * 60 + 30);
  let endMin = parseMinutes(event.endTime, startMin + 240);
  if (endMin <= startMin) endMin += 24 * 60;
  const totalMins = Math.max(90, endMin - startMin);

  const splits = BUDGET_SPLITS[event.category] ?? BUDGET_SPLITS.Celebration;
  const budget: BudgetPlanDoc = existingBudget ?? {
    eventId: event.id,
    totalBudget: event.budget,
    estimatedTotal: event.budget,
    actualTotal: 0,
    perGuestCost: Math.round(event.budget / Math.max(1, event.expectedGuests)),
    isOverBudget: false,
    overBy: 0,
    allocations: splits.map((s) => ({
      category: s.category,
      percentage: s.pct,
      plannedAmount: Math.round((event.budget * s.pct) / 100),
      actualAmount: 0,
      recommendation: s.tip,
    })),
    notes: [
      `Recommended catering buffer: ${Math.ceil(event.expectedGuests * 1.12)} plates (+12%).`,
      `Estimated seating setup: ${Math.ceil(event.expectedGuests / 8)} round tables of 8 guests.`,
    ],
    updatedAt: now,
  };

  const palette = buildPalette(event.themePreferences);
  const localized = buildLocalizedCopy(event, duration);
  const isWorkshopOrConf = event.category === 'Workshop' || event.category === 'Conference' || event.category === 'Corporate Event';

  const dna: EventDNA = event.dna ?? {
    themeName: event.themePreferences || `${event.category} Signature Edition`,
    themeSummary: `Tailored ${event.category.toLowerCase()} concept for ${event.expectedGuests} ${event.audienceType.toLowerCase()} in ${event.location}, balancing refined visual styling within a ${formatINR(event.budget)} budget.`,
    colorPalette: palette,
    decorationIdeas: isWorkshopOrConf
      ? [
          `Minimalist stage backdrop with legible ${event.name} title typography and soft perimeter uplighting`,
          'Wayfinding totems and registration desk floral accents matching the color palette',
          'Clean roundtable mats, water carafes, and labeled break-out station boards',
          'Dedicated sponsor/photo wall positioned with balanced front lighting',
        ]
      : [
          `Focal floral & fabric entryway arch at ${event.venue} framed by warm brass lanterns`,
          `Tiered candlelit centerpieces on guest tables using ${palette[0].name} and ${palette[1].name} tones`,
          'Warm festoon / fairy canopy draped across the primary lawn or ceiling span',
          'Custom welcome easel and keepsake photo corner with clean architectural backdrop',
        ],
    venueArrangements: [
      `Main Stage / Focal Zone positioned opposite the entrance for unobstructed sightlines across ${event.expectedGuests} guests`,
      `Seating Layout: ${isWorkshopOrConf ? 'Cluster/cabaret tables of 6 for interaction and notebooks' : `${Math.ceil(event.expectedGuests / 8)} banquet tables of 8 with wide 1.5m service aisles`}`,
      'Welcome & Check-In Desk near the outer foyer to eliminate entry queues',
      'Dedicated dining/refreshment wing separated cleanly from the main acoustic zone',
    ],
    dressCode: isWorkshopOrConf
      ? 'Smart Business Casual in neutral or palette-complementing tones'
      : `Festive Editorial matching ${palette[0].name} & ${palette[1].name}`,
    musicSuggestions: isWorkshopOrConf
      ? ['Ambient instrumental lo-fi during registration & breaks', 'Clean upbeat acoustic cues for transitions']
      : ['Warm live acoustic / classical instrumental during arrival', 'Upbeat curated lounge & celebration playlist for peak hours'],
    ambience: `Warm, well-paced ${event.category.toLowerCase()} atmosphere across ${duration} in ${event.location}.`,
    invitationStyle: `Editorial ${event.preferredLanguage} digital invite with refined border framing, accurate timing, and QR RSVP access.`,
    activitySuggestions: isWorkshopOrConf
      ? ['Rapid introduction round', 'Hands-on breakout lab', 'Live Q&A panel', 'Closing takeaway showcase']
      : ['Interactive welcome wall', 'Couple/host trivia game', 'Live music set', 'Group keepsake portrait'],
    generatedAt: now,
  };

  const slotFractions = isWorkshopOrConf
    ? [
        { frac: 0, dur: 25, title: 'Check-In, Badges & Welcome Coffee', desc: 'QR pass check-in, participant kit handover, and informal networking.', zone: 'Foyer Desk', lead: 'Hospitality Lead' },
        { frac: 0.12, dur: 20, title: 'Opening Remarks & Session Briefing', desc: `Host welcome in ${event.preferredLanguage}, agenda overview, and expectations.`, zone: 'Main Hall', lead: 'Emcee / Host' },
        { frac: 0.22, dur: Math.round(totalMins * 0.28), title: 'Core Session / Keynote Block', desc: `Deep-dive content tailored for ${event.audienceType}.`, zone: 'Main Stage', lead: 'Lead Facilitator' },
        { frac: 0.52, dur: 25, title: 'Refreshment & Networking Break', desc: 'Tea, coffee, light bites, and open corridor conversations.', zone: 'Dining Wing', lead: 'Catering Team' },
        { frac: 0.64, dur: Math.round(totalMins * 0.24), title: 'Interactive Lab / Group Activity', desc: 'Collaborative exercises, table discussions, or live showcase.', zone: 'Breakout Floor', lead: 'Program Coordinator' },
        { frac: 0.89, dur: Math.max(15, Math.round(totalMins * 0.11)), title: 'Q&A, Feedback & Closing Vote of Thanks', desc: 'Takeaways, group photo, certificates/favors, and feedback QR.', zone: 'Main Hall', lead: 'Organizer Lead' },
      ]
    : [
        { frac: 0, dur: 30, title: 'Guest Arrival & Welcome Drinks', desc: 'Welcome desk QR check-in, chilled refreshments, and ambient music.', zone: 'Entrance Foyer', lead: 'Hospitality Lead' },
        { frac: 0.15, dur: 20, title: 'Opening Announcement & Welcome Speech', desc: `Warm opening address delivered in ${event.preferredLanguage}.`, zone: 'Main Stage', lead: 'Host / Emcee' },
        { frac: 0.25, dur: Math.round(totalMins * 0.2), title: 'Signature Moments & Photo Session', desc: 'Key rituals, highlights, and golden-hour group portraits.', zone: 'Focal Backdrop', lead: 'Photo & Stage Crew' },
        { frac: 0.46, dur: 35, title: 'Interactive Games & Icebreakers', desc: `Engaging audience activities crafted for ${event.audienceType}.`, zone: 'Center Floor', lead: 'Entertainment Host' },
        { frac: 0.62, dur: Math.round(totalMins * 0.24), title: 'Main Dining & Live Counters', desc: `Full service for ~${Math.ceil(event.expectedGuests * 1.12)} buffered plates with music.`, zone: 'Dining Lawn', lead: 'Catering Manager' },
        { frac: 0.88, dur: Math.max(15, Math.round(totalMins * 0.12)), title: 'Closing Tribute & Send-Off', desc: 'Vote of thanks, dessert service, favors, and guest feedback link.', zone: 'Main Stage', lead: 'Organizer Lead' },
      ];

  const schedulePlan: EventSchedulePlan = event.schedulePlan ?? {
    summary: `Balanced ${duration} run-of-show from ${formatClock(startMin)} to ${formatClock(endMin)} for ${event.expectedGuests} guests.`,
    slots: slotFractions.map((s) => ({
      time: formatClock(startMin + totalMins * s.frac),
      duration: `${Math.max(15, s.dur)} min`,
      title: s.title,
      description: s.desc,
      zone: s.zone,
      lead: s.lead,
    })),
    generatedAt: now,
  };

  const cateringShare = budget.allocations.find((a) => a.category === 'Food & Catering')?.plannedAmount ?? Math.round(event.budget * 0.28);
  const perPlate = Math.max(250, Math.round(cateringShare / Math.max(1, event.expectedGuests)));
  const foodMenu: FoodMenuPlan = event.foodMenu ?? {
    dietaryFocus: isWorkshopOrConf ? 'Energizing Vegetarian & Global Cafe Menu' : 'Balanced Celebration Feast (Veg & Non-Veg Options)',
    estimatedPerPlateINR: perPlate,
    welcomeDrinks: isWorkshopOrConf
      ? ['Fresh Lime Mint Cooler', 'South Indian Filter Coffee', 'Masala Chai & Herbal Infusion']
      : ['Rose & Cardamom Sherbet', 'Fresh Tender Coconut Cooler', 'Sparkling Citrus Mocktail'],
    starters: isWorkshopOrConf
      ? ['Herb Paneer Skewers', 'Crispy Vegetable Sliders', 'Roasted Almond & Fruit Cups']
      : ['Crispy Corn Pepper Fry', 'Paneer Tikka / Tandoori Bites', 'Mini Veg & Spice Kebabs'],
    mainCourse: isWorkshopOrConf
      ? ['Fragrant Veg Pulao / Jeera Rice', 'Dal Tadka & Paneer Butter Masala', 'Artisan Flatbreads & Fresh Salad']
      : ['Hyderabadi Veg/Signature Biryani', 'Rich Paneer Curry & Mirchi ka Salan', 'Garlic Naan, Dal Makhani & Raita'],
    liveCounters: isWorkshopOrConf
      ? ['Build-Your-Own Wrap Bar', 'Artisanal Coffee Pour-Over Desk']
      : ['Live Chaat / Pani Puri Counter', 'Fresh Dosa / Appam Station'],
    desserts: isWorkshopOrConf
      ? ['Warm Chocolate Brownie Bites', 'Seasonal Cut Fruit Platter']
      : ['Warm Gulab Jamun with Rabri', 'Signature Saffron Kulfi / Pastry'],
    serviceNote: `Plan for ${Math.ceil(event.expectedGuests * 1.12)} plates (+12% buffer) with labeled Vegetarian, Vegan, and Jain tags.`,
    generatedAt: now,
  };

  const venuePlanned = budget.allocations.find((a) => a.category === 'Venue')?.plannedAmount ?? Math.round(event.budget * 0.24);
  const decorPlanned = budget.allocations.find((a) => a.category === 'Decoration')?.plannedAmount ?? Math.round(event.budget * 0.16);
  const entPlanned = budget.allocations.find((a) => a.category === 'Entertainment')?.plannedAmount ?? Math.round(event.budget * 0.14);
  const photoPlanned = budget.allocations.find((a) => a.category === 'Photography')?.plannedAmount ?? Math.round(event.budget * 0.09);

  const resourcePlan: ResourceVendorPlan = event.resourcePlan ?? {
    vendors: [
      { role: 'Venue & Power Partner', scope: `Hall hold, seating tables, cooling & power backup for ${event.expectedGuests} guests`, estimatedCostINR: venuePlanned, bookBefore: '6–8 weeks prior', priority: 'Essential' },
      { role: 'Catering & Beverage Team', scope: `Full menu execution & ${Math.ceil(event.expectedGuests * 1.12)} buffered plates`, estimatedCostINR: cateringShare, bookBefore: '4–6 weeks prior', priority: 'Essential' },
      { role: 'Decor & Lighting Designer', scope: `${event.themePreferences} styling, florals & stage backdrop`, estimatedCostINR: decorPlanned, bookBefore: '4 weeks prior', priority: 'Essential' },
      { role: isWorkshopOrConf ? 'AV & Sound Engineer' : 'Sound, DJ & Live Act', scope: 'Wireless mics, speakers, stage wash & music curation', estimatedCostINR: entPlanned, bookBefore: '3–4 weeks prior', priority: 'Recommended' },
      { role: 'Photography & Reels Crew', scope: 'Still coverage, group shots & short highlight reel', estimatedCostINR: photoPlanned, bookBefore: '4 weeks prior', priority: 'Recommended' },
    ],
    equipment: [
      { item: 'Round/Cluster Banquet Tables', quantity: `${Math.ceil(event.expectedGuests / (isWorkshopOrConf ? 6 : 8))}`, zone: 'Main Floor', purpose: 'Guest seating' },
      { item: 'Chairs with Covers', quantity: `${Math.ceil(event.expectedGuests * 1.05)}`, zone: 'Main Floor', purpose: 'Seating + 5% spare' },
      { item: 'Wireless Microphones & PA Rig', quantity: '2–3 mics', zone: 'Main Stage', purpose: 'Speeches, host cues & audio' },
      { item: 'Backup Power Generator / UPS', quantity: '1 unit', zone: 'Utility Zone', purpose: 'Zero downtime guarantee' },
      { item: 'QR Check-In Tablets / Stands', quantity: `${Math.max(1, Math.ceil(event.expectedGuests / 120))}`, zone: 'Entry Desk', purpose: 'Fast guest registration' },
    ],
    staffing: [
      { role: 'Event Lead & Stage Manager', count: 2, shift: 'Full day + wrap-up' },
      { role: 'Hospitality & Check-In Ushers', count: Math.max(2, Math.ceil(event.expectedGuests / 75)), shift: 'Arrival to peak' },
      { role: 'Catering & Floor Stewards', count: Math.max(4, Math.ceil(event.expectedGuests / 25)), shift: 'Setup to dinner close' },
      { role: 'AV & Lighting Technician', count: event.expectedGuests > 250 ? 2 : 1, shift: 'Soundcheck to wrap-up' },
    ],
    generatedAt: now,
  };

  const entertainmentPlan: GamesEntertainmentPlan = event.entertainmentPlan ?? {
    icebreakers: [
      {
        name: isWorkshopOrConf ? 'Two Truths & One Goal' : 'Memory Wall & Polaroid Notes',
        duration: '15 min',
        description: isWorkshopOrConf
          ? 'Participants share quick introductions and their single goal for the session.'
          : 'Guests leave a favorite memory or wish note paired with an instant photo.',
        materials: 'Cards, fine markers, display board',
        audienceFit: event.audienceType,
      },
      {
        name: 'Table Connection Bingo',
        duration: '20 min',
        description: 'Quick prompt cards encouraging guests at each table to spark warm conversations.',
        materials: 'Printed bingo cards & pens',
        audienceFit: 'All ages & mixed groups',
      },
    ],
    mainActivities: [
      {
        name: isWorkshopOrConf ? 'Live Case Sprint & Share-Out' : 'Custom Trivia & Rapid-Fire Quiz',
        duration: '30 min',
        description: isWorkshopOrConf
          ? 'Teams solve a focused prompt and share 2-minute takeaways on stage.'
          : `Lighthearted questions about ${event.name} and inside stories with small keepsake prizes.`,
        energy: 'Moderate',
        materials: 'Stage mic, scoreboard, small favors',
      },
      {
        name: isWorkshopOrConf ? 'Fireside Q&A Spotlight' : 'Best Moment Awards / Superlatives',
        duration: '25 min',
        description: isWorkshopOrConf
          ? 'Open moderated floor Q&A connecting attendees directly with speakers.'
          : 'Warm shout-outs, fun titles, and group photo ops celebrating guests.',
        energy: 'High Energy',
        materials: 'Wireless mic, trophy/ribbon cards',
      },
    ],
    entertainmentIdeas: [
      {
        act: isWorkshopOrConf ? 'Ambient Acoustic / Instrumental Loop' : 'Live Unplugged Duo / Trio',
        slotTiming: 'Arrival & Dining',
        vibe: 'Warm, relaxed conversation-friendly backdrop',
        estimatedCostINR: Math.round(entPlanned * 0.55),
      },
      {
        act: isWorkshopOrConf ? 'Digital Live Poll & Quiz Wrap' : 'DJ / Curated Celebration Set',
        slotTiming: 'Closing Hour',
        vibe: 'Upbeat energy to end on a high note',
        estimatedCostINR: Math.round(entPlanned * 0.45),
      },
    ],
    generatedAt: now,
  };

  const posterConcept: PosterConcept = event.posterConcept ?? {
    headline: localized.headline,
    tagline: localized.tagline,
    subline: `${formatShortDate(event.date)} · ${event.venue}, ${event.location}`,
    invitationCopy: localized.emailBody,
    whatsappBlurb: localized.whatsappBlurb,
    emailSubject: localized.emailSubject,
    emailBody: localized.emailBody,
    socialCaption: localized.socialCaption,
    socialHashtags: [`#${event.category.replace(/\s+/g, '')}`, `#${event.location.replace(/\s+/g, '')}`, '#ENERepeat', '#CelebrationPlan'],
    language: event.preferredLanguage,
    layoutTip: `Pair ${palette[0].name} accents with crisp serif title typography over a moody ${event.category.toLowerCase()} backdrop.`,
    accentHex: palette[0].hex,
    generatedAt: now,
  };

  const speechesPlan: SpeechesAnnouncementsPlan = event.speechesPlan ?? {
    language: event.preferredLanguage,
    welcomeSpeech: localized.welcomeSpeech,
    openingAnnouncement: localized.openingAnnouncement,
    transitionCue: localized.transitionCue,
    closingVoteOfThanks: localized.closingVoteOfThanks,
    reminderMessages: localized.reminders,
    generatedAt: now,
  };

  const tasks: PreviewTask[] = [
    { title: `Finalize venue layout & rain backup at ${event.venue}`, phase: 'Pre-Event', assignee: 'Venue Lead', priority: 'Critical' },
    { title: `Confirm catering headcount (${Math.ceil(event.expectedGuests * 1.12)} buffered plates)`, phase: 'Pre-Event', assignee: 'Hospitality Lead', priority: 'High' },
    { title: `Send ${event.preferredLanguage} invitations via WhatsApp, email & RSVP link`, phase: 'Pre-Event', assignee: 'Guest Coordinator', priority: 'High' },
    { title: 'Complete stage, lighting & wireless mic soundcheck', phase: 'Setup', assignee: 'AV Technician', priority: 'Critical' },
    { title: 'Set up QR check-in desk, badges & welcome drinks', phase: 'Setup', assignee: 'Registration Desk', priority: 'Medium' },
    { title: `Cue opening speech & keep ${duration} run-of-show on time`, phase: 'Live Show', assignee: 'Stage Manager', priority: 'High' },
    { title: 'Collect guest feedback QR responses & settle final vendor invoices', phase: 'Wrap-Up', assignee: 'Organizer Lead', priority: 'Medium' },
  ];

  return {
    dna,
    budget,
    schedulePlan,
    foodMenu,
    resourcePlan,
    entertainmentPlan,
    posterConcept,
    speechesPlan,
    tasks,
    source: event.dna || event.foodMenu || event.schedulePlan ? 'ai' : 'instant',
  };
}
