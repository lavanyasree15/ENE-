import { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';
import { apiRequest, setSessionToken } from '../lib/api';
import { EVENT_MEDIA } from '../lib/media';
import type { EventCategory, SafeUser } from '../lib/types';
import { MediaImage } from './MediaImage';

interface AuthViewProps {
  initialMode: 'login' | 'register';
  presetCategory?: EventCategory;
  onBack: () => void;
  onAuthenticated: (user: SafeUser, token: string, presetCategory?: EventCategory) => void;
}

export function AuthView({ initialMode, presetCategory, onBack, onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'claim-admin'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organization, setOrganization] = useState('');
  const [city, setCity] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<'English' | 'Telugu' | 'Hindi'>('English');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showAdminClaimOption, setShowAdminClaimOption] = useState(false);

  useEffect(() => {
    apiRequest<{ adminConfigured: boolean; usesEnvPasscode: boolean; claimed: boolean }>(
      '/api/admin/setup-status',
      { skipAuth: true }
    )
      .then((res) => {
        if (!res.adminConfigured && !res.usesEnvPasscode && !res.claimed) {
          setShowAdminClaimOption(true);
        }
      })
      .catch(() => {
        // Non-critical check
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: SafeUser }>('/api/auth/login', {
          method: 'POST',
          skipAuth: true,
          body: { email, password },
        });
        setSessionToken(res.token);
        onAuthenticated(res.user, res.token, presetCategory);
      } else if (mode === 'register') {
        const res = await apiRequest<{ token: string; user: SafeUser }>('/api/auth/register', {
          method: 'POST',
          skipAuth: true,
          body: { name, email, password, organization, city, preferredLanguage },
        });
        setSessionToken(res.token);
        onAuthenticated(res.user, res.token, presetCategory);
      } else {
        const res = await apiRequest<{ token: string; user: SafeUser }>('/api/admin/claim', {
          method: 'POST',
          skipAuth: true,
          body: { name, email, password },
        });
        setSessionToken(res.token);
        onAuthenticated(res.user, res.token);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete request.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#FFFCF4]">
      {/* Left editorial photo panel */}
      <div className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-10 bg-[#1A1614] text-[#FFFCF4] overflow-hidden">
        <MediaImage
          src={presetCategory === 'Wedding' ? EVENT_MEDIA.wedding : EVENT_MEDIA.farewell}
          alt="Celebration courtyard atmosphere"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
          fallbackLabel="ENE-Repeat"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#14100F]/92 via-[#1A1614]/65 to-[#14100F]/50" />

        <div className="relative z-10">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm text-[#FFFCF4]/85 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </button>
        </div>

        <div className="relative z-10">
          <p className="font-display text-3xl font-semibold leading-tight mb-3">
            ENE-Repeat
          </p>
          <p className="text-sm text-[#E6C792] mb-4">Event N Experiences</p>
          <p className="text-sm text-[#FFFCF4]/80 leading-relaxed max-w-sm">
            Organize weddings, college fests, birthdays, farewells, and summits with structured AI planning,
            real-time task tracking, and shareable RSVP passes.
          </p>
        </div>
      </div>

      {/* Right form panel */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20">
        <div className="w-full max-w-md mx-auto">
          <button
            type="button"
            onClick={onBack}
            className="lg:hidden inline-flex items-center gap-1.5 text-sm text-[#1A1614]/70 hover:text-[#1A1614] mb-6 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Home
          </button>

          <div className="lg:hidden mb-6">
            <p className="font-display text-2xl font-bold tracking-tight text-[#1A1614] leading-none">
              ENE-Repeat
            </p>
            <p className="text-[11px] font-medium text-[#941C50] mt-1">
              Event N Experiences
            </p>
          </div>

          <h1 className="font-display text-3xl font-semibold text-[#1A1614] mb-2">
            {mode === 'login'
              ? 'Sign in to your workspace'
              : mode === 'register'
              ? 'Create your organizer account'
              : 'First-run Admin Setup'}
          </h1>
          <p className="text-sm text-[#1A1614]/70 mb-7">
            {presetCategory && mode === 'register'
              ? `Ready to plan your ${presetCategory}. Register to open your event workspace.`
              : mode === 'claim-admin'
              ? 'Claim the initial platform administrator account. This setup locks once completed.'
              : 'Manage events, budgets, guests, posters, and live schedules in one place.'}
          </p>

          {/* Mode Tabs */}
          <div className="flex items-center gap-1 p-1 bg-[#FDF7E4] rounded-lg mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'login' ? 'bg-[#FFFFFF] text-[#1A1614] shadow-sm' : 'text-[#1A1614]/70 hover:text-[#1A1614]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'register' ? 'bg-[#FFFFFF] text-[#1A1614] shadow-sm' : 'text-[#1A1614]/70 hover:text-[#1A1614]'
              }`}
            >
              Create Account
            </button>
            {showAdminClaimOption && (
              <button
                type="button"
                onClick={() => { setMode('claim-admin'); setError(''); }}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'claim-admin' ? 'bg-[#FFFFFF] text-[#1A1614] shadow-sm' : 'text-[#1A1614]/70 hover:text-[#1A1614]'
                }`}
              >
                Admin Setup
              </button>
            )}
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#FCE8E6] border border-[#D93025]/25 text-sm text-[#A50E0E]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(mode === 'register' || mode === 'claim-admin') && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                Password {mode !== 'login' ? '(minimum 8 characters)' : ''}
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={mode === 'login' ? 1 : 8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
              />
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="auth-org" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                    Organization / College
                  </label>
                  <input
                    id="auth-org"
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                  />
                </div>
                <div>
                  <label htmlFor="auth-city" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                    City
                  </label>
                  <input
                    id="auth-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Hyderabad"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="auth-lang" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                    Preferred Language
                  </label>
                  <select
                    id="auth-lang"
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value as 'English' | 'Telugu' | 'Hindi')}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                  >
                    <option value="English">English</option>
                    <option value="Telugu">Telugu</option>
                    <option value="Hindi">Hindi</option>
                  </select>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-sm font-semibold hover:bg-[#941C50] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'claim-admin' && !loading && <ShieldCheck className="w-4 h-4 text-[#C59E5B]" />}
              {mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                ? 'Create Account'
                : 'Claim Admin & Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
