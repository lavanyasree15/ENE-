import { useState } from 'react';
import { Check, Copy, Loader2, Sparkles, Star } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { apiRequest } from '../../lib/api';
import { formatRelativeTime } from '../../lib/format';
import type { EventDoc, ReviewDoc, SentimentSummary } from '../../lib/types';

interface ReviewsSectionProps {
  event: EventDoc | null;
  reviews: ReviewDoc[];
  sentiment: SentimentSummary | null;
  onReviewsChange: (reviews: ReviewDoc[]) => void;
  onSentimentChange: (sentiment: SentimentSummary) => void;
}

export function ReviewsSection({
  event,
  reviews,
  sentiment,
  onReviewsChange,
  onSentimentChange,
}: ReviewsSectionProps) {
  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  if (!event) {
    return (
      <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#142B46] mb-2">Reviews & Sentiment Analytics</h2>
        <p className="text-sm text-[#142B46]/70">Select an event to collect ratings and analyze feedback.</p>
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
        { name: 'Positive', value: sentiment.positivePercent, color: '#2C7E79' },
        { name: 'Neutral', value: sentiment.neutralPercent, color: '#E6A64C' },
        { name: 'Negative', value: sentiment.negativePercent, color: '#B84A39' },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2C7E79] mb-1">
            {event.name} · {reviews.length} reviews · Avg {avgRating} / 5
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#142B46] tracking-tight">
            Reviews & Sentiment
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#142B46]/20 bg-[#FCF9F4] text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#2C7E79]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Link Copied' : 'Share Feedback Form'}
          </button>
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={analyzing || reviews.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#142B46] text-[#F5F0E6] text-xs font-semibold hover:bg-[#1E3B5E] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {analyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[#E6A64C]" />}
            Run AI Sentiment
          </button>
        </div>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      {/* AI Sentiment Insights */}
      {sentiment && (
        <div className="bg-[#FCF9F4] border border-[#142B46]/12 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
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
            <p className="font-display text-lg font-semibold text-[#142B46]">{sentiment.overallMood}</p>
            <p className="text-xs text-[#142B46]/65 font-mono tabular-nums mt-1">
              +{sentiment.positivePercent}% · ~{sentiment.neutralPercent}% · -{sentiment.negativePercent}%
            </p>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
            <div>
              <h3 className="font-semibold text-[#2C7E79] mb-1.5">Most Appreciated</h3>
              <ul className="space-y-1 text-[#142B46]/80">
                {sentiment.appreciatedActivities.map((i, idx) => <li key={idx}>• {i}</li>)}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-[#B57B27] mb-1.5">Common Complaints</h3>
              <ul className="space-y-1 text-[#142B46]/80">
                {sentiment.commonComplaints.length ? sentiment.commonComplaints.map((i, idx) => <li key={idx}>• {i}</li>) : <li>None reported</li>}
              </ul>
            </div>
            <div className="sm:col-span-2 pt-3 border-t border-[#142B46]/10">
              <h3 className="font-semibold text-[#142B46] mb-1.5">Improvement Suggestions</h3>
              <ul className="space-y-1 text-[#142B46]/80">
                {sentiment.improvementSuggestions.map((i, idx) => <li key={idx}>• {i}</li>)}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Manual Review Entry */}
      <form onSubmit={handleSubmit} className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[#142B46]">Add Feedback Entry</h2>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(n)} className="p-0.5 cursor-pointer" aria-label={`Rate ${n}`}>
                <Star className={`w-5 h-5 ${n <= rating ? 'fill-[#E6A64C] text-[#E6A64C]' : 'text-[#142B46]/25'}`} />
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} placeholder="Guest name" className="px-3 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm" />
          <input required value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Written feedback..." className="md:col-span-2 px-3 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm" />
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input value={suggestion} onChange={(e) => setSuggestion(e.target.value)} placeholder="Improvement suggestion (optional)" className="flex-1 px-3 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm" />
          <button type="submit" disabled={submitting} className="px-5 py-2 rounded-lg bg-[#142B46] text-[#F5F0E6] text-xs font-semibold cursor-pointer whitespace-nowrap">
            {submitting ? 'Saving…' : 'Save Review'}
          </button>
        </div>
      </form>

      {/* Reviews List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reviews.length === 0 ? (
          <p className="md:col-span-2 text-sm text-[#142B46]/65 bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-8 text-center">
            No reviews collected yet. Share the feedback link or add a review above.
          </p>
        ) : (
          reviews.map((r) => (
            <div key={r.id} className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-sm text-[#142B46]">{r.reviewerName}</span>
                <span className="font-mono text-xs text-[#E6A64C] tabular-nums">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
              </div>
              <p className="text-sm text-[#142B46]/80 leading-relaxed">{r.comment}</p>
              {r.suggestion && <p className="text-xs text-[#2C7E79] mt-2">Suggestion: {r.suggestion}</p>}
              <p className="text-[11px] text-[#142B46]/45 mt-2">{formatRelativeTime(r.createdAt)}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
