# ClassFlow automated browser acceptance — isolated Playwright tests

These six Chromium tests exercise the actual Vite React UI with **local in-browser Supabase HTTP mocks**. They run without real user passwords, service-role keys, or writes to the live ClassFlow project. The test environment is \`https://classflow-e2e.supabase.co\`, an intentionally nonexistent sentinel; the network route is intercepted.

## Scenarios

1. Lecturer creates and opens a class session.
2. Lecturer confirms quota and venue, rotates QR, exports named CSV, and CSV injection is neutralized.
3. Student uses mock browser geolocation to QR check in exactly once, retains the server-side state after reload, and cancels.
4. Out-of-radius GPS is rejected; student submits a correction request.
5. Lecturer approves a pending correction and sees an audit entry.
6. Lecturer publishes a poll; student votes and submits feedback; lecturer refreshes to see results.

The in-memory fake supports only calls exercised by these tests, and every unexpected mock API request fails the test. The generated CSV content and download name are inspected.

## Run and interpret

On every PR to \`main\` or relevant push to the feature branch, GitHub Actions runs \`.github/workflows/classflow-browser-e2e.yml\`. The workflow installs Chromium, builds the React app with **synthetic** values, then runs \`npx playwright test --config playwright.config.mjs\`.

Run locally under \`client/\` with:

\`\`\`bash
npm ci
npm install --no-save --no-package-lock @playwright/test@1.58.2
npx playwright install chromium
VITE_SUPABASE_URL=https://classflow-e2e.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=test-publishable-key-not-real VITE_CLASSFLOW_ENABLE_LOCAL_AI=false npm run build
npx playwright test --config playwright.config.mjs
\`\`\`

**Test evidence is not live integration evidence.** In-memory mocks test browser control flow and rendering, not server security or Supabase correctness. Separate \`attendance-db\` PostgreSQL CI tests check 15 SQL contracts (including real SQL permission logic on a simulated Supabase schema). Previously the student exercised real QR/GPS/check-in with actual phones and logins. A new change to authentication, GPS, database policies, Vercel hosting, or the Python model services still requires targeted integration testing.

For privacy, no actual test user email/password and no admin/service-role key is stored in the tests. The actual Vercel build is separate: it injects its own public Supabase project settings. YOLO/Gemini are not verified by these browser mocks and require a real model/environment to judge output quality.
