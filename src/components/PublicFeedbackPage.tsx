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
      <div className="min-h-screen bg-[#F5F0E6] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#142B46]" />
      </div>
    );
  }

  if (!eventInfo) {
    return (
      <div className="min-h-screen bg-[#F5F0E6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FCF9F4] rounded-xl border border-[#142B46]/10 p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-[#142B46] mb-2">Feedback Link Unavailable</h1>
          <p className="text-sm text-[#142B46]/70 mb-5">{error || 'This event could not be found.'}</p>
          <a href="/" className="text-sm font-medium text-[#2C7E79] hover:underline">Return Home</a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F0E6] py-12 px-4 sm:px-6">
      <div className="max-w-lg mx-auto bg-[#FCF9F4] rounded-2xl border border-[#142B46]/10 p-6 sm:p-8">
        <p className="text-xs text-[#2C7E79] font-medium mb-1">
          {eventInfo.category} · {formatShortDate(eventInfo.date)}
        </p>
        <h1 className="font-display text-2xl font-semibold text-[#142B46] mb-1">
          Share your experience
        </h1>
        <p className="text-sm text-[#142B46]/70 mb-6">{eventInfo.name} · {eventInfo.venue}</p>

        {done ? (
          <div className="p-6 rounded-xl bg-[#CBECE9]/45 border border-[#2C7E79]/25 text-center">
            <CheckCircle2 className="w-7 h-7 text-[#2C7E79] mx-auto mb-2" />
            <h2 className="font-display text-xl font-semibold text-[#142B46] mb-1">Thank you</h2>
            <p className="text-sm text-[#142B46]/75">
              Your feedback helps organizers refine future celebrations.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <p className="text-sm text-[#A50E0E] bg-[#FCE8E6] p-3 rounded-lg">{error}</p>}

            <div>
              <span className="block text-xs font-medium text-[#142B46]/75 mb-2">Overall Rating</span>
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
                        star <= rating ? 'fill-[#E6A64C] text-[#E6A64C]' : 'text-[#142B46]/25'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="fb-name" className="block text-xs font-medium text-[#142B46]/75 mb-1.5">
                Your Name (optional)
              </label>
              <input
                id="fb-name"
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="Guest"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              />
            </div>

            <div>
              <label htmlFor="fb-comment" className="block text-xs font-medium text-[#142B46]/75 mb-1.5">
                What stood out most?
              </label>
              <textarea
                id="fb-comment"
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share what you enjoyed or what could have been smoother..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              />
            </div>

            <div>
              <label htmlFor="fb-sug" className="block text-xs font-medium text-[#142B46]/75 mb-1.5">
                Any suggestions for next time?
              </label>
              <textarea
                id="fb-sug"
                rows={2}
                value={suggestion}
                onChange={(e) => setSuggestion(e.target.value)}
                placeholder="Optional improvement ideas..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg bg-[#142B46] text-[#F5F0E6] text-sm font-semibold hover:bg-[#1E3B5E] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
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
