# ClubConnect for The Overlake School

## Fictional discovery demo

The student login and real-response path are postponed. The demo is available from the homepage or `demo.html`. It has three fictional stories with five fixed answers each. Choose a story, review its profile, remove or add up to eight interests, then compare suggestions. Selecting just Poetry demonstrates a semantic match to a performance project without a matching keyword. The nature story shows the no-school-match flow and local research leads for Redmond, Bellevue and Seattle.

**No login, credentials, free-text answers or hosted services are needed for the standalone demo.** The build produces `.site/ClubConnect-Demo.html` with styles, JavaScript and local embeddings included. Its content security policy blocks network requests. Following an external resource link deliberately opens the provider site separately.

### How the demo works

- `demo/data.mjs` holds fixed answers, authored sample summaries, possible connections and illustrative projects. These are never written to `clubs.json`. No historical record carried proof of current approval. The latest directory is empty.
- `demo/engine.mjs` identifies stated activities in the fictional answers and ranks adjacent labels using cosine similarity to an answer vector. The local summary and project idea are authored per story. Edits affect matching, while the original profile remains visible for context.
- `demo/vectors.mjs` contains a reduced vocabulary from MIT-licensed wink-embeddings-sg-100d 1.1.0, based on GloVe. The license and attribution are included. `scripts/vectors.mjs` regenerates the subset if that optional package is installed. No model download runs in the browser. The same hybrid scorer serves both the local and hosted demo. The curated examples use stricter semantic thresholds because common terms can dominate short texts.
- `netlify/functions/demo.mjs` accepts POST JSON for either a fixed story ID or one to eight distinct allowlisted interest IDs. It rejects personal responses, unexpected fields, authorization headers, oversized bodies, cross-site browser requests and nondevelopment contexts. Netlify limits the route to 12 requests per minute per IP. The fixed public catalog is cached per warm instance for 15 minutes. Keep provider spending caps in place.
- Live generation is optional. In a trusted private development context only, set `DEMO_AI_ENABLED=true` and supply `OPENAI_API_KEY` securely to the function. Keep secrets away from untrusted pull request builds. The server constructs prompts from its own samples. The OpenAI path uses structured Responses, embeddings and official-source searches on weak school matches. If a call fails, the UI labels the local model or omits unsupported results. `node scripts/live-check.mjs` explicitly fails when live results are unavailable.
- External program cards require source evidence. Research leads are separate activity ideas linked to provider pages. They do not claim a program is available, verified, free or open to any age. The live fictional check reached OpenAI and corroborated Bellevue’s Stewardship Saturdays page. Availability changes, so check the organizer’s calendar. Local Node scripts use the configured HTTPS proxy on Node 24.5 or later.
- `netlify.toml` at the repository root sets the project base, function path and Node version. The build publishes only the static allowlist in `.site`. Nonproduction builds disable registration and student login. The loopback server has no student endpoint. No production settings or deployment are required for the demo.

### Development and tests

From `ClubConnect-directory-fix` with Node 24, use the locked dev dependency for bundling.

```sh
npm ci
npm run build
npm test
python3 tests/demo_ui.py
python3 tests/ui.py
npm run demo
```

The last command runs the development server on loopback port 8080. The demo browser tests start their own server and test the built site and standalone artifact at 360px and 1280px. The legacy student-flow tests mock all providers. Both suites use Playwright and Chromium. The test server never publishes files outside its allowlist.

## Future student experience

**Keep student discovery disabled until school approval, provider privacy review and live validation.** The remaining sections document the retained authenticated path, independent of the public fictional demo.

## Architecture

- `index.html`, `app.js` and `styles.css` render the existing five questions, profile editor and two types of results. Explicit interests start selected. Adjacent activities and their connections are suggestions. Inferred labels start unchecked. Edit a label, toggle it, remove it, or add comma-separated entries. Only checked labels go to matching. The summary reflects the original questionnaire.
- `netlify/functions/discover.mjs` handles JSON POST requests at `/.netlify/functions/discover`. Actions are `status`, `send`, `verify`, `profile` and `match`. Email OTP uses Supabase Auth with account creation disabled. Both AI actions check the bearer token through Supabase's user endpoint and require a confirmed Overlake address. Only the access token returns to the browser. Sign-out discards local state. Issued tokens remain valid until expiry, so configure a short lifetime.
- The function rejects bodies above 24,000 bytes, malformed fields, common contact patterns, and invalid AI output. Supply exactly five answers of at most 1,000 characters each, or 1–15 selected labels of at most 60 characters each. Netlify limits traffic to 30 requests per minute per IP. An additional six requests per minute per account applies within each warm instance. This second counter resets on cold starts and is not shared across replicas. Configure Supabase email and verification throttles too.
- `lib/openai.mjs` uses structured Responses for profiles and program extraction, with response storage disabled. The embedding endpoint receives labels and public listing text. No authentication email, user ID or token is included in prompts. The app saves no profile database or local storage. The browser discards raw answers after profile generation. Provider retention and operational logs still require school review.
- `lib/matching.mjs` compares each selected interest to each directory entry. Its score is 45% keyword coverage plus 55% nonnegative cosine similarity from `text-embedding-3-small`. The strongest interest supplies the explanation. Return up to five results scoring at least 0.24. Missing or invalid vectors leave keyword evidence only. These are initial heuristics, not calibrated probabilities. Public listing embeddings are batched per request. Review cost and latency before scaling the directory.
- `lib/opportunities.mjs` runs when any selected interest lacks a school match scoring at least 0.40. One OpenAI web search combines fixed catalog labels and broad categories from all selections for Redmond, Bellevue and Seattle. Search never receives raw answers or arbitrary student queries. The demo caches up to 64 distinct selection sets for 15 minutes. For conservation or service, a separate check of Bellevue’s official stewardship page can succeed even if search fails. Up to five cited HTTPS pages on specified city, library, aquarium and museum hosts are fetched without redirects. The extractor must return matching page excerpts for name, activity, city and youth eligibility. Missing cost or deadline is shown as unknown. Unsupported details, unusable dates and unverified candidates are omitted. A second relevance pass compares verified program descriptions with selections. External cards link to the official sources.
- Automated quote matching cannot establish that every excerpt refers to the same event or that enrollment remains open. Dynamic pages, redirects and incomplete listings can lead to no results. Check official pages, supervision, safety, age ranges, fees, dates and availability before relying on any listing. No program has been manually certified by this repository.

## Directory and registration

`clubs.json` is the source for both browsing and recommendations. The current file is an empty array. Only add school-approved public records. Each needs a nonempty string `name`. Supported fields include `category`, `description`, `days`, `time`, `location`, `join` and `featuredStatus`. Keep private contacts out. Rebuild the function after updates because it bundles the directory.

The existing registration form posts separately to Netlify Forms. Its email field alone does not authenticate registrants. Leave real submissions disabled in development and review them privately before any publication. The legacy spreadsheet-bound `Code.gs` and `netlify/functions/clubs.js` do not automatically populate the current directory. Discovery neither reads the sheet nor changes registrations. Existing spreadsheet fields include Featured Requested and Featured Status in Club Database S/T and HTML Form Responses U/V. Preserve existing integrations when maintaining the sheet.

## Deployment prerequisites

The Netlify build runs `npm run build` under `ClubConnect-directory-fix` and publishes `.site`. Review the authenticated service separately after the fictional demo phase. Use a restricted nonproduction context first. Verify Netlify's traffic rules and timeouts, outbound HTTPS, and function access to the bundled directory. Do not publish secrets, logs or developer settings in the static folder.

| Function environment variable | Required setting |
| --- | --- |
| DISCOVERY_APPROVED | Leave unset or false. Only an authorized administrator may set true after approvals and safeguards are complete. |
| SUPABASE_URL | Project origin in the form `https://PROJECT.supabase.co` without a trailing slash |
| SUPABASE_PUBLISHABLE_KEY | Publishable key for that project, scoped to Functions. Never use the service role. |
| OPENAI_API_KEY | Private project key with Responses, web search and embeddings access. Scope to Functions and set budget alerts. |
| DISCOVERY_MODEL | Optional Responses model, default `gpt-4.1-mini`. Requires strict structured outputs. |
| DISCOVERY_SEARCH_MODEL | Optional search model, default `gpt-5.4-mini`. Must support web search with domain filters and low reasoning effort. |

Provision eligible accounts in a dedicated Supabase project, disable open signup, manage departures, enable email OTP and include `{{ .Token }}` in the email templates. Confirm delivery and expiry settings. Domain membership alone cannot establish enrollment. No Supabase database schema is needed.

Before allowing students, review school and family notice or consent requirements, provider terms for minors, data minimization, retention and deletion, logging, access controls, abuse monitoring, costs, and human review of safety and accuracy. Contact filters and model instructions cannot detect every personal detail. Disable discovery immediately by removing the approval setting and applying the updated function configuration if safeguards lapse.

## Authenticated flow validation

```sh
node --test tests/*.test.mjs
python3 tests/ui.py
```

The browser suite needs Python Playwright and Chromium. Install with `python3 -m pip install playwright` and `python3 -m playwright install chromium` in an isolated development environment if missing. The tests use mocked providers, fictional records and a loopback server. They never send email or submit registrations. Verify real OTP, rejection of revoked users, model availability, source accuracy, edge limits and function latency separately in an approved isolated environment. Do not use real student information for tests.

### API references

- [OpenAI Responses and web-search types](https://github.com/openai/openai-node/blob/master/src/resources/responses/responses.ts) and [embeddings](https://github.com/openai/openai-node/blob/master/src/resources/embeddings.ts)
- [Supabase email OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless) and [Auth client](https://github.com/supabase/supabase-js/blob/master/packages/core/auth-js/src/GoTrueClient.ts)
- [Netlify rate limiting](https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/)
