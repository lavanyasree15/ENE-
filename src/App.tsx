/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AuthView } from './components/AuthView';
import { BookEventPage, type BookingDraft } from './components/BookEventPage';
import { LandingPage, type BookEventPreset } from './components/LandingPage';
import { PublicFeedbackPage } from './components/PublicFeedbackPage';
import { PublicRsvpPage } from './components/PublicRsvpPage';
import { WorkspaceShell } from './components/WorkspaceShell';
import { apiRequest, setSessionToken } from './lib/api';
import type { EventCategory, EventDoc, SafeUser } from './lib/types';

export default function App() {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';

  // Public guest routes (no authentication required)
  const rsvpMatch = pathname.match(/^\/rsvp\/([^/]+)\/?$/);
  const feedbackMatch = pathname.match(/^\/feedback\/([^/]+)\/?$/);

  const [view, setView] = useState<'landing' | 'book' | 'auth' | 'workspace'>(() =>
    pathname.replace(/\/+$/, '') === '/book' ? 'book' : 'landing'
  );
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [presetCategory, setPresetCategory] = useState<EventCategory | undefined>(undefined);
  const [bookPreset, setBookPreset] = useState<BookEventPreset | undefined>(undefined);
  const [pendingBooking, setPendingBooking] = useState<BookingDraft | null>(null);
  const [user, setUser] = useState<SafeUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  async function saveBookingToBackend(draft: BookingDraft): Promise<EventDoc> {
    const res = await apiRequest<{ event: EventDoc }>('/api/events', {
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
    return res.event;
  }

  function navigateView(next: 'landing' | 'book' | 'auth' | 'workspace') {
    setView(next);
    if (typeof window !== 'undefined') {
      const targetPath = next === 'book' ? '/book' : '/';
      if (window.location.pathname !== targetPath && !window.location.pathname.startsWith('/rsvp') && !window.location.pathname.startsWith('/feedback')) {
        window.history.replaceState(null, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  if (rsvpMatch) {
    return <PublicRsvpPage token={decodeURIComponent(rsvpMatch[1])} />;
  }

  if (feedbackMatch) {
    return <PublicFeedbackPage eventId={decodeURIComponent(feedbackMatch[1])} />;
  }

  if (view === 'workspace' && user && token) {
    return (
      <WorkspaceShell
        user={user}
        token={token}
        presetCategory={presetCategory}
        onUserUpdated={setUser}
        onLogout={() => {
          setSessionToken(null);
          setToken(null);
          setUser(null);
          setPresetCategory(undefined);
          setPendingBooking(null);
          navigateView('landing');
        }}
      />
    );
  }

  if (view === 'book') {
    return (
      <BookEventPage
        preset={bookPreset}
        isAuthenticated={Boolean(user && token)}
        onBackHome={() => navigateView('landing')}
        onOpenAuth={(mode, draft) => {
          if (draft) setPendingBooking(draft);
          setPresetCategory(draft?.category ?? bookPreset?.category);
          setAuthMode(mode);
          navigateView('auth');
        }}
        onConfirmBooking={async (draft) => {
          await saveBookingToBackend(draft);
          setPendingBooking(null);
          setPresetCategory(draft.category);
          navigateView('workspace');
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
              await saveBookingToBackend(pendingBooking);
              setPresetCategory(pendingBooking.category);
            } catch {
              // Workspace still opens so user can review/create manually
            } finally {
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
