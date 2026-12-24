# ENE-Repeat — Architecture, Schema & Deployment Guide

## 1. Runtime Architecture

This live preview runs a full-stack TypeScript architecture served on port `3000`:

- **Frontend (`/src`)**: React 19, Vite, Tailwind CSS v4, Framer Motion, Recharts, `qrcode`, `jspdf` / `jspdf-autotable`.
- **Backend (`/server.ts` & `/server/*`)**: Express REST API + WebSocket server (`/ws`) attached to the same HTTP server.
- **Persistence (`/server/db.ts`)**: Atomic disk-persisted JSON document store (`data/store.json`) modeled directly on MongoDB collections so data survives reloads and server restarts while staying zero-dependency inside the container.
- **AI Engine (`/server/ai.ts`)**: Server-side `@google/genai` SDK (`gemini-helium` via `ai.interactions.create()`) enforcing structured JSON schemas for Event DNA, Voice-to-Event extraction, Surprise Me ideas, Poster concepts, Emergency Contingency Plans, and Feedback Sentiment Analysis.

## 2. Collection Schema (MongoDB Atlas Mapping)

Every collection in `data/store.json` maps 1:1 to MongoDB collections:

| Collection | Key Fields |
|---|---|
| `users` | `id`, `name`, `email` (unique), `passwordHash`, `passwordSalt`, `role`, `organization`, `city`, `preferredLanguage`, `suspended` |
| `events` | `id`, `ownerId`, `name`, `category`, `date`, `venue`, `venueCapacity`, `expectedGuests`, `budget`, `location`, `audienceType`, `purpose`, `status`, `dna`, `posterConcept` |
| `budgets` | `eventId`, `totalBudget`, `estimatedTotal`, `actualTotal`, `perGuestCost`, `isOverBudget`, `allocations[]` |
| `tasks` | `id`, `eventId`, `ownerId`, `title`, `phase`, `assignee`, `dueDate`, `priority`, `status`, `notes` |
| `guests` | `id`, `eventId`, `ownerId`, `name`, `email`, `phone`, `group`, `rsvpStatus`, `plusOnes`, `mealPreference`, `inviteToken`, `checkedIn` |
| `reviews` | `id`, `eventId`, `reviewerName`, `rating`, `comment`, `suggestion`, `createdAt` |
| `sentiments` | `eventId`, `overallMood`, `positivePercent`, `neutralPercent`, `negativePercent`, `positiveHighlights[]`, `commonComplaints[]`, `improvementSuggestions[]` |
| `emergencyPlans` | `id`, `eventId`, `scenario`, `summary`, `immediateActions[]`, `alternativeArrangements[]`, `budgetImpact`, `communicationDraft` |
| `savedIdeas` | `id`, `ownerId`, `category`, `budget`, `uniqueTheme`, `decorationConcept`, `activities[]`, `specialExperiences[]` |
| `activityLog` | `id`, `ownerId`, `eventId`, `actor`, `action`, `detail`, `createdAt` |

## 3. REST & WebSocket API

- **Auth & Admin**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/profile`, `GET /api/admin/setup-status`, `POST /api/admin/claim`, `GET /api/admin/overview`, `PATCH /api/admin/users/:id`, `PATCH /api/admin/events/:id/moderate`
- **Dashboard & Events**: `GET /api/dashboard`, `POST /api/dashboard/load-starter`, `GET /api/events`, `POST /api/events`, `GET /api/events/:id`, `PATCH /api/events/:id`, `DELETE /api/events/:id`
- **Budget & Simulator**: `POST /api/budgets/calculate`, `POST /api/simulator/run`
- **AI Studios**: `POST /api/ai/event-dna`, `POST /api/ai/voice-parse`, `POST /api/ai/surprise-me`, `POST /api/ai/poster-concept`, `POST /api/ai/emergency-plan`, `POST /api/events/:eventId/reviews/analyze`
- **Tasks & Guests**: `GET/POST /api/events/:eventId/tasks`, `PATCH/DELETE /api/tasks/:id`, `GET/POST /api/events/:eventId/guests`, `PATCH/DELETE /api/guests/:id`, `POST /api/guests/checkin-token`
- **Public Guest Flows**: `GET/POST /api/public/rsvp/:token`, `GET/POST /api/public/feedback/:eventId`
- **Reports**: `GET /api/events/:eventId/report`
- **WebSockets (`/ws`)**: `auth`, `subscribe`, `task:created`, `task:updated`, `task:deleted`, `guest:updated`, `rsvp:received`, `review:created`, `event:updated`, `activity:added`, `presence:update`.

## 4. Production Deployment Checklist

- **Environment variables**: `GEMINI_API_KEY` (server-side AI), `JWT_SECRET` (32+ random bytes), `ADMIN_PASSCODE` (optional env override).
- **Optional external services**: Point `server/db.ts` to MongoDB Atlas (`MONGODB_URI`), store exported poster assets in Cloudinary (`CLOUDINARY_URL`), or wire FastAPI/Groq/Hugging Face microservices behind the same `/api/*` contract.
- **Build & run**: `npm run build` then `npm start` on port `3000`.
