import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Star } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatShortDate } from '../lib/format';

export function PublicFeedbackPage({ eventId }: { eventId: string }) {
  const [eventInfo, setEventInfo] = useState<{ id: string; name: string; category: string; date: string; venue: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewerName, setReviewerName] = useState('');
  const [comment, setComment] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    apiRequest<{ event: { id: string; name: string; category: string; date: string; venue: string } }>(
      `/api/public/feedback/${encodeURIComponent(eventId)}`,
      { skipAuth: true }
    )
      .then((res) => setEventInfo(res.event))
      .catch((err) => setError(err instanceof Error ? err.message : 'Event not found.'))
      .finally(() => setLoading(false));
  }, [eventId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await apiRequest(`/api/public/feedback/${encodeURIComponent(eventId)}`, {
        method: 'POST',
        skipAuth: true,
        body: { reviewerName: reviewerName || 'Guest', rating, comment, suggestion },
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit feedback.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFCF4] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#1A1614]" />
      </div>
    );
  }

  if (!eventInfo) {
    return (
      <div className="min-h-screen bg-[#FFFCF4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FFFFFF] rounded-xl border border-[#1A1614]/10 p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-[#1A1614] mb-2">Feedback Link Unavailable</h1>
          <p className="text-sm text-[#1A1614]/70 mb-5">{error || 'This event could not be found.'}</p>
          <a href="/" className="text-sm font-medium text-[#941C50] hover:underline">Return Home</a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFCF4] py-12 px-4 sm:px-6">
      <div className="max-w-lg mx-auto bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 p-6 sm:p-8">
        <p className="text-xs text-[#941C50] font-medium mb-1">
          {eventInfo.category} · {formatShortDate(eventInfo.date)}
        </p>
        <h1 className="font-display text-2xl font-semibold text-[#1A1614] mb-1">
          Share your experience
        </h1>
        <p className="text-sm text-[#1A1614]/70 mb-6">{eventInfo.name} · {eventInfo.venue}</p>

        {done ? (
          <div className="p-6 rounded-xl bg-[#F7E8EE]/45 border border-[#941C50]/25 text-center">
            <CheckCircle2 className="w-7 h-7 text-[#941C50] mx-auto mb-2" />
            <h2 className="font-display text-xl font-semibold text-[#1A1614] mb-1">Thank you</h2>
            <p className="text-sm text-[#1A1614]/75">
              Your feedback helps organizers refine future celebrations.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <p className="text-sm text-[#A50E0E] bg-[#FCE8E6] p-3 rounded-lg">{error}</p>}

            <div>
              <span className="block text-xs font-medium text-[#1A1614]/75 mb-2">Overall Rating</span>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1.5 cursor-pointer"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`w-7 h-7 transition-colors ${
                        star <= rating ? 'fill-[#C59E5B] text-[#C59E5B]' : 'text-[#1A1614]/25'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="fb-name" className="block text-xs font-medium text-[#1A1614]/75 mb-1.5">
                Your Name (optional)
              </label>
              <input
                id="fb-name"
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="Guest"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>

            <div>
              <label htmlFor="fb-comment" className="block text-xs font-medium text-[#1A1614]/75 mb-1.5">
                What stood out most?
              </label>
              <textarea
                id="fb-comment"
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share what you enjoyed or what could have been smoother..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>

            <div>
              <label htmlFor="fb-sug" className="block text-xs font-medium text-[#1A1614]/75 mb-1.5">
                Any suggestions for next time?
              </label>
              <textarea
                id="fb-sug"
                rows={2}
                value={suggestion}
                onChange={(e) => setSuggestion(e.target.value)}
                placeholder="Optional improvement ideas..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-sm font-semibold hover:bg-[#2E2724] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit Feedback
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
