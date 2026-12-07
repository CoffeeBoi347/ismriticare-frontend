# iSmritiCare frontend (React + Vite)

Caregiver and Vaidya workspaces, connected to the iSmritiCare FastAPI backend.

## How the pieces connect

```
Browser (React) ──sign in──▶ Supabase Auth           (supabase-js keeps the session fresh)
       │
       └──/api/v1/* + Bearer <access token>──▶ FastAPI backend ──secret key──▶ Supabase Postgres
                                                     └──▶ AI service (Saransh) or AI_MOCK
```
- The browser only holds the **publishable** key. It never reads or writes database tables directly.
- Every API call sends the Supabase access token, and the backend verifies it.
- **The role comes from the backend.** Everyone signs up as a caregiver. Vaidya accounts are promoted in SQL (`supabase/seed_roles.sql` in the backend), and the app opens the Vaidya workspace for them automatically.

## Run locally (two terminals)

**Terminal 1: backend**
```bash
cd ismriticare-backend
uvicorn main:app --reload          # http://127.0.0.1:8000
```

**Terminal 2: frontend**
```bash
cd iSmritiCare-FrontEnd
npm install
cp .env.example .env.local         # fill in VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
npm run dev                         # http://localhost:5173
```
In dev, Vite forwards `/api/*` to `BACKEND_URL` (default `http://127.0.0.1:8000`). The browser sees one origin, so there's no CORS setup.

## One-time Supabase setup
1. Run backend migrations `001_core.sql` then `002_frontend_fields.sql` in the SQL editor.
2. Auth → URL Configuration: set the Site URL and allow the frontend URLs used for sign-in and password-reset redirects (for example `http://localhost:5173` and your deployed frontend URL).
3. Auth → Providers → Email: enabled, **Confirm email off** (for the demo). Email sign-in checks the password first and then sends a code; new email accounts also confirm their password before signup. Configure the Magic Link template to show `{{ .Token }}` for sign-in codes and the Confirm Signup template to show it if email confirmation is enabled.
4. Mobile sign-in needs the Phone provider, and Supabase asks for an SMS provider (Twilio etc.) before it can be enabled. If you don't have one, use **email** sign-in.
5. Create the Vaidya account through the app's sign-up, then promote it with `seed_roles.sql`.

The email-code step is sequenced in the frontend; Supabase email OTP is not a server-enforced MFA factor. Production enforcement of both password and OTP requires a server-side challenge or a supported Supabase MFA factor.

## Demo data (do this before judging)
Run `supabase/seed_demo.sql` from the backend, with your caregiver and Vaidya emails at the top.
It creates **Kamala Devi** with 14 days of check-ins: restless evenings, a severe-agitation alert the Vaidya resolved,
an approved evening-routine plan, sleep improving afterwards, and a fall still in review. Today is left empty for a live check-in.

## Demo script (≈4 minutes)
1. **Caregiver** signs up → Care profiles → add a patient → assign the Vaidya → give consent.
2. **Daily check-in** → fall: yes, hit head: yes → an **Emergency** escalation appears immediately.
3. **AI assistant** → "Maa ko neend nahi aa rahi" → a verified answer with sources (mock until the AI service is connected).
   Then "Papa bathroom mein gir gaye" → escalated to the Vaidya, and the AI is never called.
4. **Vaidya** signs in → dashboard counts → Review queue → acknowledge / record a decision.
5. Vaidya → Care plans → new plan → approve → the **caregiver overview** shows the approved plan.

Mock AI tricks (backend `AI_MOCK=true`): include `#abstain`, `#unsupported`, `#block` or `#down` in a question.

## Print tools and guided tour
The caregiver **Reports** page offers a weekly care report, a one-page doctor-visit summary, an emergency information sheet, and four wallet-size QR “Find me” cards. These are frontend-only print views: they reuse existing API data, are formatted for browser printing or Save as PDF, and do not save contact edits or patient data in local storage. The Vaidya patient record also has a **Print summary** action.

Use **Take the tour** in the workspace header to restart the role-specific, seven-step tour. Demo accounts ending in `@ismriticare.demo` see it automatically once per account.

## Production build
```bash
VITE_API_URL=https://your-backend.example.com/api/v1 npm run build   # output in dist/
```
Add the deployed frontend URL to `FRONTEND_ORIGINS` in the backend `.env`.

## Code map
| File | What |
|---|---|
| `src/api.js` | fetch wrapper: adds the Bearer token, unwraps `{data}`, turns `{error}` into `ApiError` |
| `src/hooks.js` | `useLoad(loader, key)` data hook + contexts |
| `src/labels.js` | bilingual labels for backend enums (must match backend `clinical/policy.py`) |
| `src/App.jsx` | landing page, sign-in, role routing |
| `src/caregiver.jsx` | overview, profiles/care team/consent, check-in, assistant, reports |
| `src/consultant.jsx` | dashboard, review queue, patient record, care plans and print summary |
| `src/print.jsx` | QR card, emergency sheet, weekly and doctor-visit print views |
| `src/reportData.js` | pure helpers for date ranges and report aggregation |
| `src/tour.jsx` | accessible, role-specific guided tour |
| `src/viz.jsx` | 14-day trend chart, safety-pipeline trace, success mark |
| `src/live.css` | styles for the connected components, animations, mobile tab bar (light + dark) |

Not built yet: profile photos (removed: they were browser-only and never saved), inviting a second caregiver to a patient.
