import { useState } from 'react';
import { CalendarPlus, Check, Copy, Loader2, Sparkles, Star } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { apiRequest } from '../../lib/api';
import { formatRelativeTime } from '../../lib/format';
import type { EventDoc, ReviewDoc, SentimentSummary } from '../../lib/types';

interface ReviewsSectionProps {
  event: EventDoc | null;
  events?: EventDoc[];
  reviews: ReviewDoc[];
  sentiment: SentimentSummary | null;
  onReviewsChange: (reviews: ReviewDoc[]) => void;
  onSentimentChange: (sentiment: SentimentSummary) => void;
  onSelectEvent?: (eventId: string) => void;
  onOpenEvents?: () => void;
  onLoadStarter?: () => void;
  loadingStarter?: boolean;
}

const SAMPLE_PREVIEW_REVIEWS: Array<{
  id: string;
  reviewerName: string;
  rating: number;
  comment: string;
  suggestion: string;
  timeLabel: string;
}> = [
  {
    id: 'rv-pv-1',
    reviewerName: 'Divya Krishnan',
    rating: 5,
    comment: 'The floral entrance and lighting looked magical, and dinner service moved effortlessly.',
    suggestion: '',
    timeLabel: 'Sample review',
  },
  {
    id: 'rv-pv-2',
    reviewerName: 'Rohan Desai',
    rating: 4,
    comment: 'Great energy and music choices throughout the evening. Check-in was super smooth.',
    suggestion: 'Add slightly more signage near the parking drop-off.',
    timeLabel: 'Sample review',
  },
  {
    id: 'rv-pv-3',
    reviewerName: 'Neha Verma',
    rating: 5,
    comment: 'Loved the interactive games and warm hospitality—easily one of the best events we attended.',
    suggestion: 'Extend the dessert counter by 30 minutes next time.',
    timeLabel: 'Sample review',
  },
];

export function ReviewsSection({
  event,
  events = [],
  reviews,
  sentiment,
  onReviewsChange,
  onSentimentChange,
  onSelectEvent,
  onOpenEvents,
  onLoadStarter,
  loadingStarter = false,
}: ReviewsSectionProps) {
  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [previewReviews, setPreviewReviews] = useState(SAMPLE_PREVIEW_REVIEWS);

  if (!event) {
    const pvTotal = previewReviews.length;
    const pvAvg = pvTotal
      ? (previewReviews.reduce((s, r) => s + r.rating, 0) / pvTotal).toFixed(1)
      : '—';
    const posCount = previewReviews.filter((r) => r.rating >= 4).length;
    const neuCount = previewReviews.filter((r) => r.rating === 3).length;
    const negCount = previewReviews.filter((r) => r.rating <= 2).length;
    const posPct = pvTotal ? Math.round((posCount / pvTotal) * 100) : 0;
    const neuPct = pvTotal ? Math.round((neuCount / pvTotal) * 100) : 0;
    const negPct = Math.max(0, 100 - posPct - neuPct);
    const pvMood = posPct >= 65 ? 'Delighted & Energized' : negPct >= 40 ? 'Needs Attention' : 'Balanced Response';
    const pvPie = [
      { name: 'Positive', value: posPct, color: '#941C50' },
      { name: 'Neutral', value: neuPct, color: '#C59E5B' },
      { name: 'Negative', value: negPct, color: '#B84A39' },
    ];
    const pvSuggestions = previewReviews.map((r) => r.suggestion).filter(Boolean);

    function handlePreviewSubmit(e: React.FormEvent) {
      e.preventDefault();
      if (!comment.trim()) return;
      setPreviewReviews((prev) => [
        {
          id: `rv-pv-${Date.now()}`,
          reviewerName: reviewerName.trim() || 'Sample Guest',
          rating,
          comment: comment.trim(),
          suggestion: suggestion.trim(),
          timeLabel: 'Just now (preview)',
        },
        ...prev,
      ]);
      setReviewerName('');
      setComment('');
      setSuggestion('');
      setRating(5);
    }

    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#941C50] mb-1">
              Interactive Preview · {pvTotal} sample reviews · Avg {pvAvg} / 5
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
              Reviews & Sentiment
            </h1>
            <p className="text-sm text-[#1A1614]/70 mt-1">
              Try adding ratings below to see sentiment update live. Create or load an event to share a public feedback link, store reviews in MongoDB Atlas, and run AI sentiment summaries.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {onLoadStarter && events.length === 0 && (
              <button
                type="button"
                onClick={onLoadStarter}
                disabled={loadingStarter}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-[#1A1614] text-xs font-semibold hover:bg-[#FDF7E4] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loadingStarter ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#941C50]" />}
                Load Sample Events
              </button>
            )}
            {onOpenEvents && (
              <button
                type="button"
                onClick={onOpenEvents}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] transition-colors cursor-pointer"
              >
                <CalendarPlus className="w-4 h-4" />
                Create Event
              </button>
            )}
          </div>
        </div>

        {/* Live Preview Sentiment Summary */}
        <div className="bg-[#FFFFFF] border border-[#1A1614]/12 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 flex flex-col items-center justify-center">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pvPie} dataKey="value" innerRadius={48} outerRadius={74} paddingAngle={2}>
                    {pvPie.map((s) => (
                      <Cell key={s.name} fill={s.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => `${val}%`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <p className="font-display text-lg font-semibold text-[#1A1614]">{pvMood}</p>
            <p className="text-xs text-[#1A1614]/65 font-mono tabular-nums mt-1">
              +{posPct}% · ~{neuPct}% · -{negPct}%
            </p>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
            <div>
              <h3 className="font-semibold text-[#941C50] mb-1.5">Most Appreciated</h3>
              <ul className="space-y-1 text-[#1A1614]/80">
                <li>• Floral entrance & warm lighting ambience</li>
                <li>• Smooth check-in & welcoming hospitality</li>
                <li>• Interactive games and dinner pacing</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-[#9E7434] mb-1.5">Watch Areas</h3>
              <ul className="space-y-1 text-[#1A1614]/80">
                {negCount > 0 ? (
                  <li>• {negCount} lower rating(s) added in preview</li>
                ) : (
                  <li>• No major complaints reported</li>
                )}
              </ul>
            </div>
            <div className="sm:col-span-2 pt-3 border-t border-[#1A1614]/10">
              <h3 className="font-semibold text-[#1A1614] mb-1.5">Collected Suggestions</h3>
              <ul className="space-y-1 text-[#1A1614]/80">
                {pvSuggestions.length > 0 ? (
                  pvSuggestions.map((s, idx) => <li key={idx}>• {s}</li>)
                ) : (
                  <li>• Add a suggestion in the form below to see it captured here.</li>
                )}
              </ul>
            </div>
          </div>
        </div>

        {/* Try Adding a Feedback Entry */}
        <form onSubmit={handlePreviewSubmit} className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-lg font-semibold text-[#1A1614]">Try Adding Feedback (Preview)</h2>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => setRating(n)} className="p-0.5 cursor-pointer" aria-label={`Rate ${n}`}>
                  <Star className={`w-5 h-5 ${n <= rating ? 'fill-[#C59E5B] text-[#C59E5B]' : 'text-[#1A1614]/25'}`} />
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} placeholder="Guest name" className="px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
            <input required value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Written feedback..." className="md:col-span-2 px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input value={suggestion} onChange={(e) => setSuggestion(e.target.value)} placeholder="Improvement suggestion (optional)" className="flex-1 px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold cursor-pointer whitespace-nowrap">
              Add to Preview
            </button>
          </div>
        </form>

        {/* Preview Reviews List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {previewReviews.map((r) => (
            <div key={r.id} className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-sm text-[#1A1614]">{r.reviewerName}</span>
                <span className="font-mono text-xs text-[#C59E5B] tabular-nums">
                  {'★'.repeat(r.rating)}
                  {'☆'.repeat(5 - r.rating)}
                </span>
              </div>
              <p className="text-sm text-[#1A1614]/80 leading-relaxed">{r.comment}</p>
              {r.suggestion && <p className="text-xs text-[#941C50] mt-2">Suggestion: {r.suggestion}</p>}
              <p className="text-[11px] text-[#1A1614]/45 mt-2">{r.timeLabel}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : '—';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!event) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest<{ review: ReviewDoc }>(`/api/public/feedback/${event.id}`, {
        method: 'POST',
        body: { reviewerName: reviewerName || 'Attendee', rating, comment, suggestion },
      });
      onReviewsChange([res.review, ...reviews]);
      setReviewerName('');
      setComment('');
      setSuggestion('');
      setRating(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save review.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAnalyze() {
    if (!event) return;
    setAnalyzing(true);
    setError('');
    try {
      const res = await apiRequest<{ sentiment: SentimentSummary }>(`/api/events/${event.id}/reviews/analyze`, {
        method: 'POST',
      });
      onSentimentChange(res.sentiment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sentiment analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  }

  function copyLink() {
    if (!event) return;
    navigator.clipboard?.writeText(`${window.location.origin}/feedback/${event.id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const sentimentPie = sentiment
    ? [
        { name: 'Positive', value: sentiment.positivePercent, color: '#941C50' },
        { name: 'Neutral', value: sentiment.neutralPercent, color: '#C59E5B' },
        { name: 'Negative', value: sentiment.negativePercent, color: '#B84A39' },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#941C50] mb-1">
            {event.name} · {reviews.length} reviews · Avg {avgRating} / 5
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
            Reviews & Sentiment
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {events.length > 0 && onSelectEvent && (
            <select
              aria-label="Select event for reviews"
              value={event.id}
              onChange={(e) => onSelectEvent(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/15 text-xs font-medium text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#1A1614]/20 bg-[#FFFFFF] text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#941C50]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Link Copied' : 'Share Feedback Form'}
          </button>
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={analyzing || reviews.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {analyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[#C59E5B]" />}
            Run AI Sentiment
          </button>
        </div>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      {/* AI Sentiment Insights */}
      {sentiment && (
        <div className="bg-[#FFFFFF] border border-[#1A1614]/12 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 flex flex-col items-center justify-center">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={sentimentPie} dataKey="value" innerRadius={48} outerRadius={74} paddingAngle={2}>
                    {sentimentPie.map((s) => <Cell key={s.name} fill={s.color} />)}
                  </Pie>
                  <Tooltip formatter={(val) => `${val}%`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <p className="font-display text-lg font-semibold text-[#1A1614]">{sentiment.overallMood}</p>
            <p className="text-xs text-[#1A1614]/65 font-mono tabular-nums mt-1">
              +{sentiment.positivePercent}% · ~{sentiment.neutralPercent}% · -{sentiment.negativePercent}%
            </p>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
            <div>
              <h3 className="font-semibold text-[#941C50] mb-1.5">Most Appreciated</h3>
              <ul className="space-y-1 text-[#1A1614]/80">
                {sentiment.appreciatedActivities.map((i, idx) => <li key={idx}>• {i}</li>)}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-[#9E7434] mb-1.5">Common Complaints</h3>
              <ul className="space-y-1 text-[#1A1614]/80">
                {sentiment.commonComplaints.length ? sentiment.commonComplaints.map((i, idx) => <li key={idx}>• {i}</li>) : <li>None reported</li>}
              </ul>
            </div>
            <div className="sm:col-span-2 pt-3 border-t border-[#1A1614]/10">
              <h3 className="font-semibold text-[#1A1614] mb-1.5">Improvement Suggestions</h3>
              <ul className="space-y-1 text-[#1A1614]/80">
                {sentiment.improvementSuggestions.map((i, idx) => <li key={idx}>• {i}</li>)}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Manual Review Entry */}
      <form onSubmit={handleSubmit} className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[#1A1614]">Add Feedback Entry</h2>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(n)} className="p-0.5 cursor-pointer" aria-label={`Rate ${n}`}>
                <Star className={`w-5 h-5 ${n <= rating ? 'fill-[#C59E5B] text-[#C59E5B]' : 'text-[#1A1614]/25'}`} />
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} placeholder="Guest name" className="px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
          <input required value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Written feedback..." className="md:col-span-2 px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input value={suggestion} onChange={(e) => setSuggestion(e.target.value)} placeholder="Improvement suggestion (optional)" className="flex-1 px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
          <button type="submit" disabled={submitting} className="px-5 py-2 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold cursor-pointer whitespace-nowrap">
            {submitting ? 'Saving…' : 'Save Review'}
          </button>
        </div>
      </form>

      {/* Reviews List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reviews.length === 0 ? (
          <p className="md:col-span-2 text-sm text-[#1A1614]/65 bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-8 text-center">
            No reviews collected yet. Share the feedback link or add a review above.
          </p>
        ) : (
          reviews.map((r) => (
            <div key={r.id} className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-sm text-[#1A1614]">{r.reviewerName}</span>
                <span className="font-mono text-xs text-[#C59E5B] tabular-nums">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
              </div>
              <p className="text-sm text-[#1A1614]/80 leading-relaxed">{r.comment}</p>
              {r.suggestion && <p className="text-xs text-[#941C50] mt-2">Suggestion: {r.suggestion}</p>}
              <p className="text-[11px] text-[#1A1614]/45 mt-2">{formatRelativeTime(r.createdAt)}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
