import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Loader2, Sparkles } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatShortDate } from '../../lib/format';
import { POSTER_BACKDROPS } from '../../lib/media';
import type { EventDoc, PosterConcept } from '../../lib/types';

interface PosterStudioSectionProps {
  event: EventDoc | null;
  onEventUpdated?: (event: EventDoc) => void;
}

const INVITE_LANGUAGES = ['English', 'Telugu', 'Hindi', 'Tamil', 'Kannada'] as const;

type FormatKey = 'square' | 'portrait' | 'story' | 'whatsapp';

const FORMATS: Record<FormatKey, { label: string; width: number; height: number }> = {
  square: { label: 'Instagram Square (1:1)', width: 1080, height: 1080 },
  portrait: { label: 'Instagram Portrait (4:5)', width: 1080, height: 1350 },
  story: { label: 'Instagram Story (9:16)', width: 1080, height: 1920 },
  whatsapp: { label: 'WhatsApp Invite (16:9)', width: 1200, height: 675 },
};

const VISUAL_THEMES = [
  { id: 'ocean', label: 'Ocean Twilight', overlay: 'rgba(14,31,51,0.72)', accent: '#E6C792', text: '#FFFFFF' },
  { id: 'gold', label: 'Lantern Gold', overlay: 'rgba(20,43,70,0.68)', accent: '#C59E5B', text: '#FFFFFF' },
  { id: 'cream', label: 'Editorial Cream', overlay: 'rgba(245,240,230,0.82)', accent: '#1A1614', text: '#1A1614' },
];

export function PosterStudioSection({ event, onEventUpdated }: PosterStudioSectionProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [format, setFormat] = useState<FormatKey>('square');
  const [backdropSrc, setBackdropSrc] = useState<string>(POSTER_BACKDROPS[0].src);
  const [themeId, setThemeId] = useState('ocean');
  const [title, setTitle] = useState(event?.name || 'Coastal Evening Celebration');
  const [tagline, setTagline] = useState('Imagine It. Plan It. Experience It.');
  const [dateLine, setDateLine] = useState(
    event
      ? `${formatShortDate(event.date)} · ${event.startTime ? `${event.startTime} – ${event.endTime}` : `Until ${event.endTime}`}`
      : '18 May 2027 · 6:30 PM – 10:30 PM'
  );
  const [venueLine, setVenueLine] = useState(event ? `${event.venue}, ${event.location}` : 'Grand Courtyard Pavilion');
  const [contentLanguage, setContentLanguage] = useState<string>(event?.preferredLanguage || 'English');
  const [copyTab, setCopyTab] = useState<'whatsapp' | 'email' | 'social'>('whatsapp');
  const [concept, setConcept] = useState<PosterConcept | null>(event?.posterConcept || null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!event) return;
    setTitle(event.name);
    setDateLine(
      `${formatShortDate(event.date)} · ${event.startTime ? `${event.startTime} – ${event.endTime}` : `Until ${event.endTime}`}`
    );
    setVenueLine(`${event.venue}, ${event.location}`);
    setConcept(event.posterConcept || null);
    if (event.posterConcept?.tagline) setTagline(event.posterConcept.tagline);
  }, [event?.id]);

  // Draw crisp high-resolution poster with application-code typography overlays
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const spec = FORMATS[format];
    const theme = VISUAL_THEMES.find((t) => t.id === themeId) || VISUAL_THEMES[0];
    canvas.width = spec.width;
    canvas.height = spec.height;

    const renderOverlay = () => {
      // Measured atmospheric scrim
      const grad = ctx.createLinearGradient(0, 0, 0, spec.height);
      grad.addColorStop(0, theme.id === 'cream' ? 'rgba(245,240,230,0.45)' : 'rgba(14,31,51,0.38)');
      grad.addColorStop(0.5, theme.overlay);
      grad.addColorStop(1, theme.id === 'cream' ? 'rgba(245,240,230,0.92)' : 'rgba(14,31,51,0.92)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, spec.width, spec.height);

      // Subtle architectural frame border
      const pad = Math.round(spec.width * 0.055);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(pad, pad, spec.width - pad * 2, spec.height - pad * 2);

      // Brand header
      ctx.fillStyle = theme.accent;
      ctx.textAlign = 'center';
      ctx.font = `600 ${Math.round(spec.width * 0.025)}px "DM Sans", sans-serif`;
      ctx.fillText(
        `${(event?.category || 'CELEBRATION').toUpperCase()}  ·  ENE-REPEAT`,
        spec.width / 2,
        pad + Math.round(spec.height * 0.075)
      );

      // Wrapped Title
      ctx.fillStyle = theme.text;
      const titleSize = Math.round(spec.width * (format === 'whatsapp' ? 0.056 : 0.072));
      ctx.font = `700 ${titleSize}px "Bricolage Grotesque", sans-serif`;
      const words = title.split(' ');
      const lines: string[] = [];
      let current = '';
      const maxWidth = spec.width - pad * 3.2;
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && current) {
          lines.push(current);
          current = word;
        } else {
          current = test;
        }
      }
      if (current) lines.push(current);

      const blockStart = spec.height * (format === 'story' ? 0.44 : 0.42);
      const lineHeight = titleSize * 1.15;
      lines.slice(0, 3).forEach((line, i) => {
        ctx.fillText(line, spec.width / 2, blockStart + i * lineHeight);
      });

      // Tagline
      ctx.fillStyle = theme.accent;
      ctx.font = `italic 500 ${Math.round(spec.width * 0.028)}px "DM Sans", sans-serif`;
      ctx.fillText(tagline, spec.width / 2, blockStart + Math.min(lines.length, 3) * lineHeight + 28);

      // Divider rule
      const ruleY = spec.height - pad - Math.round(spec.height * 0.16);
      ctx.fillStyle = theme.accent;
      ctx.fillRect(spec.width / 2 - 48, ruleY, 96, 2);

      // Accurate Event Date & Venue overlay
      ctx.fillStyle = theme.text;
      ctx.font = `600 ${Math.round(spec.width * 0.029)}px "DM Sans", sans-serif`;
      ctx.fillText(dateLine, spec.width / 2, ruleY + 52);

      ctx.globalAlpha = 0.85;
      ctx.font = `400 ${Math.round(spec.width * 0.025)}px "DM Sans", sans-serif`;
      ctx.fillText(venueLine, spec.width / 2, ruleY + 94);
      ctx.globalAlpha = 1;
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // Object-cover math
      const imgRatio = img.width / img.height;
      const canvasRatio = spec.width / spec.height;
      let drawW = spec.width;
      let drawH = spec.height;
      let offsetX = 0;
      let offsetY = 0;
      if (imgRatio > canvasRatio) {
        drawW = spec.height * imgRatio;
        offsetX = -(drawW - spec.width) / 2;
      } else {
        drawH = spec.width / imgRatio;
        offsetY = -(drawH - spec.height) / 2;
      }
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
      renderOverlay();
    };
    img.onerror = () => {
      ctx.fillStyle = '#1A1614';
      ctx.fillRect(0, 0, spec.width, spec.height);
      renderOverlay();
    };
    img.src = backdropSrc;
  }, [format, backdropSrc, themeId, title, tagline, dateLine, venueLine, event?.category]);

  async function handleGenerateCopy() {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ concept: PosterConcept }>('/api/ai/poster-concept', {
        method: 'POST',
        body: {
          eventId: event?.id,
          eventName: title,
          category: event?.category || 'Celebration',
          date: dateLine,
          venue: venueLine,
          visualTheme: VISUAL_THEMES.find((t) => t.id === themeId)?.label || 'Ocean Twilight',
          format: FORMATS[format].label,
          preferredLanguage: contentLanguage,
        },
      });
      setConcept(res.concept);
      if (event && onEventUpdated) onEventUpdated({ ...event, posterConcept: res.concept });
      setTagline(res.concept.tagline);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate poster copy.');
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'poster';
    link.download = `${safeName}-${format}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function copyChannel(key: string, text: string) {
    navigator.clipboard?.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1800);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
            Poster & Invitation Studio
          </h1>
          <p className="text-sm text-[#1A1614]/70 mt-1">
            Compose downloadable social posters with curated event backdrops, AI-written copy, and accurate event overlays.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Download PNG
        </button>
      </div>

      {/* Honest Backdrop Labeling */}
      <p className="text-xs text-[#1A1614]/65 bg-[#FFFFFF] border border-[#1A1614]/10 rounded-lg px-4 py-2.5">
        Backdrops use curated high-resolution event photography stored locally; typography and invitation copy are rendered live via HTML5 Canvas. Custom live image-generation API integration can be connected in production via environment secrets.
      </p>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls */}
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6 space-y-5">
          <div>
            <label className="block text-xs font-medium text-[#1A1614]/75 mb-1.5">Poster Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as FormatKey)}
              className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
            >
              {(Object.entries(FORMATS) as Array<[FormatKey, { label: string }]>).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1A1614]/75 mb-1.5">Visual Theme</label>
            <div className="grid grid-cols-3 gap-2">
              {VISUAL_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeId(t.id)}
                  className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    themeId === t.id
                      ? 'bg-[#1A1614] text-[#FFFCF4] border-[#1A1614]'
                      : 'bg-[#FFFCF4] text-[#1A1614] border-[#1A1614]/15'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1A1614]/75 mb-1.5">Photography Backdrop</label>
            <div className="grid grid-cols-3 gap-2">
              {POSTER_BACKDROPS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBackdropSrc(b.src)}
                  className={`relative h-14 rounded-lg overflow-hidden border-2 transition-colors cursor-pointer ${
                    backdropSrc === b.src ? 'border-[#C59E5B]' : 'border-transparent'
                  }`}
                  title={b.label}
                >
                  <img src={b.src} alt={b.label} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#1A1614]/10">
            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Event Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Tagline</label>
              <input value={tagline} onChange={(e) => setTagline(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Date & Time</label>
              <input value={dateLine} onChange={(e) => setDateLine(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Venue</label>
              <input value={venueLine} onChange={(e) => setVenueLine(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
            </div>
          </div>

          <div>
            <label htmlFor="invite-language" className="block text-xs font-medium text-[#1A1614]/75 mb-1.5">
              Invitation Language (Multilingual)
            </label>
            <select
              id="invite-language"
              value={contentLanguage}
              onChange={(e) => setContentLanguage(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
            >
              {INVITE_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>{lang}</option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleGenerateCopy}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold hover:bg-[#D6B06E] disabled:opacity-60 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Generate WhatsApp, Email & Social Copy
          </button>

          {concept && (
            <div className="p-4 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/10 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1 bg-[#FDF7E4] p-0.5 rounded-md">
                  {(['whatsapp', 'email', 'social'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setCopyTab(ch)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold capitalize cursor-pointer ${
                        copyTab === ch ? 'bg-[#FFFFFF] text-[#1A1614] shadow-sm' : 'text-[#1A1614]/70'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
                {concept.language && (
                  <span className="text-[11px] font-medium text-[#941C50]">{concept.language}</span>
                )}
              </div>

              {copyTab === 'whatsapp' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#1A1614]">WhatsApp Message</span>
                    <button
                      type="button"
                      onClick={() => copyChannel('wa', concept.whatsappBlurb || `${title}\n${dateLine}\n${venueLine}`)}
                      className="inline-flex items-center gap-1 text-[#941C50] hover:underline cursor-pointer"
                    >
                      {copied === 'wa' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied === 'wa' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-[#1A1614]/80 leading-relaxed whitespace-pre-line">{concept.whatsappBlurb}</p>
                </div>
              )}

              {copyTab === 'email' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#1A1614]">Email Invitation</span>
                    <button
                      type="button"
                      onClick={() =>
                        copyChannel(
                          'em',
                          `Subject: ${concept.emailSubject || title}\n\n${concept.emailBody || concept.invitationCopy}`
                        )
                      }
                      className="inline-flex items-center gap-1 text-[#941C50] hover:underline cursor-pointer"
                    >
                      {copied === 'em' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied === 'em' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="font-semibold text-[#1A1614]/90">
                    Subject: {concept.emailSubject || `You're Invited: ${title}`}
                  </p>
                  <p className="text-[#1A1614]/80 leading-relaxed whitespace-pre-line">
                    {concept.emailBody || concept.invitationCopy}
                  </p>
                </div>
              )}

              {copyTab === 'social' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#1A1614]">Social Media Post</span>
                    <button
                      type="button"
                      onClick={() =>
                        copyChannel(
                          'soc',
                          `${concept.socialCaption || concept.invitationCopy}\n\n${(concept.socialHashtags || []).join(' ')}`
                        )
                      }
                      className="inline-flex items-center gap-1 text-[#941C50] hover:underline cursor-pointer"
                    >
                      {copied === 'soc' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied === 'soc' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-[#1A1614]/80 leading-relaxed whitespace-pre-line">
                    {concept.socialCaption || concept.invitationCopy}
                  </p>
                  {concept.socialHashtags && concept.socialHashtags.length > 0 && (
                    <p className="text-[#941C50] font-medium">
                      {concept.socialHashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}
                    </p>
                  )}
                </div>
              )}

              <p className="text-[#1A1614]/60 pt-2 border-t border-[#1A1614]/10">
                Design tip: {concept.layoutTip}
              </p>
            </div>
          )}
        </div>

        {/* Live Canvas Preview */}
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6 flex flex-col items-center justify-center">
          <canvas
            ref={canvasRef}
            className="max-w-full max-h-[620px] w-auto h-auto rounded-lg shadow-lg border border-[#1A1614]/15"
          />
          <p className="text-xs font-mono text-[#1A1614]/55 mt-3 tabular-nums">
            {FORMATS[format].width} × {FORMATS[format].height} px · PNG export
          </p>
        </div>
      </div>
    </div>
  );
}
