/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useState } from 'react';
import { AuthView } from './components/AuthView';
import { BookEventPage, type BookingDraft } from './components/BookEventPage';
import { LandingPage, type BookEventPreset } from './components/LandingPage';
import { apiRequest, setSessionToken } from './lib/api';
import type { BudgetPlanDoc, EventCategory, EventDoc, SafeUser } from './lib/types';

const BookingPreviewPage = lazy(() =>
  import('./components/BookingPreviewPage').then((m) => ({ default: m.BookingPreviewPage }))
);
const PublicFeedbackPage = lazy(() =>
  import('./components/PublicFeedbackPage').then((m) => ({ default: m.PublicFeedbackPage }))
);
const PublicJoinPage = lazy(() =>
  import('./components/PublicJoinPage').then((m) => ({ default: m.PublicJoinPage }))
);
const PublicRsvpPage = lazy(() =>
  import('./components/PublicRsvpPage').then((m) => ({ default: m.PublicRsvpPage }))
);
const WorkspaceShell = lazy(() =>
  import('./components/WorkspaceShell').then((m) => ({ default: m.WorkspaceShell }))
);

function ViewFallback() {
  return (
    <div className="min-h-screen bg-[#FFFCF4] flex items-center justify-center p-6">
      <div className="w-6 h-6 rounded-full border-2 border-[#1A1614]/20 border-t-[#941C50] animate-spin" />
    </div>
  );
}

export default function App() {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';

  // Public guest routes (no authentication required)
  const rsvpMatch = pathname.match(/^\/rsvp\/([^/]+)\/?$/);
  const feedbackMatch = pathname.match(/^\/feedback\/([^/]+)\/?$/);
  const joinMatch = pathname.match(/^\/join\/([^/]+)\/?$/);

  const [view, setView] = useState<'landing' | 'book' | 'auth' | 'preview' | 'workspace'>(() =>
    pathname.replace(/\/+$/, '') === '/book' ? 'book' : 'landing'
  );
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [presetCategory, setPresetCategory] = useState<EventCategory | undefined>(undefined);
  const [bookPreset, setBookPreset] = useState<BookEventPreset | undefined>(undefined);
  const [pendingBooking, setPendingBooking] = useState<BookingDraft | null>(null);
  const [previewPayload, setPreviewPayload] = useState<{ event: EventDoc; budget: BudgetPlanDoc | null } | null>(null);
  const [autoGeneratePreview, setAutoGeneratePreview] = useState(false);
  const [user, setUser] = useState<SafeUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  async function saveBookingToBackend(draft: BookingDraft): Promise<{ event: EventDoc; budget: BudgetPlanDoc }> {
    return apiRequest<{ event: EventDoc; budget: BudgetPlanDoc }>('/api/events', {
      method: 'POST',
      body: {
        name: draft.name,
        category: draft.category,
        date: draft.date,
        startTime: draft.startTime,
        endTime: draft.endTime,
        venue: draft.venue,
        venueCapacity: draft.venueCapacity,
        expectedGuests: draft.expectedGuests,
        budget: draft.budget,
        location: draft.location,
        audienceType: draft.audienceType,
        purpose: draft.purpose,
        preferredLanguage: draft.preferredLanguage,
        themePreferences: draft.themePreferences,
        status: 'Planning',
      },
    });
  }

  function navigateView(next: 'landing' | 'book' | 'auth' | 'preview' | 'workspace') {
    setView(next);
    if (typeof window !== 'undefined') {
      const targetPath = next === 'book' ? '/book' : '/';
      if (
        window.location.pathname !== targetPath &&
        !window.location.pathname.startsWith('/rsvp') &&
        !window.location.pathname.startsWith('/feedback') &&
        !window.location.pathname.startsWith('/join')
      ) {
        window.history.replaceState(null, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  if (rsvpMatch) {
    return (
      <Suspense fallback={<ViewFallback />}>
        <PublicRsvpPage token={decodeURIComponent(rsvpMatch[1])} />
      </Suspense>
    );
  }

  if (joinMatch) {
    return (
      <Suspense fallback={<ViewFallback />}>
        <PublicJoinPage eventId={decodeURIComponent(joinMatch[1])} />
      </Suspense>
    );
  }

  if (feedbackMatch) {
    return (
      <Suspense fallback={<ViewFallback />}>
        <PublicFeedbackPage eventId={decodeURIComponent(feedbackMatch[1])} />
      </Suspense>
    );
  }

  if (view === 'preview' && previewPayload && user && token) {
    return (
      <Suspense fallback={<ViewFallback />}>
        <BookingPreviewPage
          event={previewPayload.event}
          budget={previewPayload.budget}
          autoGenerate={autoGeneratePreview}
          onEventUpdated={(updatedEvent) =>
            setPreviewPayload((prev) => (prev ? { ...prev, event: updatedEvent } : { event: updatedEvent, budget: null }))
          }
          onOpenWorkspace={() => {
            setAutoGeneratePreview(false);
            navigateView('workspace');
          }}
          onBackHome={() => {
            setAutoGeneratePreview(false);
            navigateView('landing');
          }}
          onBookAnother={() => {
            setAutoGeneratePreview(false);
            setPreviewPayload(null);
            navigateView('book');
          }}
        />
      </Suspense>
    );
  }

  if (view === 'workspace' && user && token) {
    return (
      <Suspense fallback={<ViewFallback />}>
        <WorkspaceShell
          user={user}
          token={token}
          presetCategory={presetCategory}
          onClearPresetCategory={() => setPresetCategory(undefined)}
          onOpenPreview={(payload) => {
            setPresetCategory(undefined);
            setPreviewPayload(payload);
            setAutoGeneratePreview(true);
            navigateView('preview');
          }}
          onUserUpdated={setUser}
          onLogout={() => {
            setSessionToken(null);
            setToken(null);
            setUser(null);
            setPresetCategory(undefined);
            setPendingBooking(null);
            setPreviewPayload(null);
            setAutoGeneratePreview(false);
            navigateView('landing');
          }}
        />
      </Suspense>
    );
  }

  if (view === 'book') {
    return (
      <BookEventPage
        preset={bookPreset}
        isAuthenticated={Boolean(user && token)}
        onBackHome={() => navigateView('landing')}
        onOpenAuth={(mode, draft, selectedCategory) => {
          if (draft) {
            setPendingBooking(draft);
          } else {
            setPendingBooking(null);
          }
          const nextCategory = selectedCategory ?? draft?.category ?? bookPreset?.category;
          setPresetCategory(nextCategory);
          if (user && token && nextCategory) {
            navigateView('workspace');
            return;
          }
          setAuthMode(mode);
          navigateView('auth');
        }}
        onConfirmBooking={async (draft) => {
          const saved = await saveBookingToBackend(draft);
          setPendingBooking(null);
          setPresetCategory(draft.category);
          setPreviewPayload(saved);
          navigateView('preview');
        }}
      />
    );
  }

  if (view === 'auth') {
    return (
      <AuthView
        initialMode={authMode}
        presetCategory={presetCategory}
        onBack={() => navigateView(pendingBooking ? 'book' : 'landing')}
        onAuthenticated={async (nextUser, nextToken, nextPreset) => {
          setUser(nextUser);
          setToken(nextToken);
          setPresetCategory(nextPreset);
          if (pendingBooking) {
            try {
              const saved = await saveBookingToBackend(pendingBooking);
              setPresetCategory(pendingBooking.category);
              setPreviewPayload(saved);
              setPendingBooking(null);
              navigateView('preview');
              return;
            } catch {
              setPendingBooking(null);
            }
          }
          navigateView('workspace');
        }}
      />
    );
  }

  return (
    <LandingPage
      onOpenAuth={(mode, category) => {
        setAuthMode(mode);
        setPresetCategory(category);
        navigateView('auth');
      }}
      onOpenBookEvent={(preset) => {
        setBookPreset(preset);
        navigateView('book');
      }}
    />
  );
}
