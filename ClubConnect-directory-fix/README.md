# ClubConnect for The Overlake School

The public directory works independently of interest discovery. **Discovery is closed by default.** Keep it closed to students until the school approves the service and its privacy controls. Use fictional answers and isolated test accounts during development.

## Run locally

Use Node.js 24 and Python 3 from the repository's `ClubConnect-directory-fix` folder. The site uses static HTML, CSS, and JavaScript. The function uses native fetch and has no runtime package installation.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

A static server supports directory browsing. It cannot run Netlify Functions or accept Netlify Forms. The closed discovery message is expected. For offline development run the tests below, which need no account, secret or approval flag. For an authorized integration environment use the Netlify CLI's `netlify dev --dir . --functions netlify/functions` in this directory with isolated function settings. Never put a credentials file under the public site root.

## Architecture

- `index.html`, `app.js` and `styles.css` render the existing five questions, profile editor and two types of results. Explicit interests start selected. Adjacent activities and their connections are suggestions. Inferred labels start unchecked. Edit a label, toggle it, remove it, or add comma-separated entries. Only checked labels go to matching. The summary reflects the original questionnaire.
- `netlify/functions/discover.mjs` handles JSON POST requests at `/.netlify/functions/discover`. Actions are `status`, `send`, `verify`, `profile` and `match`. Email OTP uses Supabase Auth with account creation disabled. Both AI actions check the bearer token through Supabase's user endpoint and require a confirmed Overlake address. Only the access token returns to the browser. Sign-out discards local state. Issued tokens remain valid until expiry, so configure a short lifetime.
- The function rejects bodies above 24,000 bytes, malformed fields, common contact patterns, and invalid AI output. Supply exactly five answers of at most 1,000 characters each, or 1–15 selected labels of at most 60 characters each. Netlify limits traffic to 30 requests per minute per IP. An additional six requests per minute per account applies within each warm instance. This second counter resets on cold starts and is not shared across replicas. Configure Supabase email and verification throttles too.
- `lib/openai.mjs` uses structured Responses for profiles and program extraction, with response storage disabled. The embedding endpoint receives labels and public listing text. No authentication email, user ID or token is included in prompts. The app saves no profile database or local storage. The browser discards raw answers after profile generation. Provider retention and operational logs still require school review.
- `lib/matching.mjs` compares each selected interest to each directory entry. Its score is 45% keyword coverage plus 55% nonnegative cosine similarity from `text-embedding-3-small`. The strongest interest supplies the explanation. Return up to five results scoring at least 0.24. Missing or invalid vectors leave keyword evidence only. These are initial heuristics, not calibrated probabilities. Public listing embeddings are batched per request. Review cost and latency before scaling the directory.
- `lib/opportunities.mjs` runs when the strongest score is below 0.40 or no club qualifies. A broad fixed activity category goes to OpenAI web search for Redmond, Bellevue and Seattle. Search never receives raw answers or arbitrary student queries. Up to three cited HTTPS pages on specified city, library, aquarium and museum hosts are fetched without redirects. The extractor must return matching page excerpts for name, activity, city and youth eligibility. Missing cost or deadline is shown as unknown. Unsupported details, unusable dates and unverified candidates are omitted. A second relevance pass compares verified program descriptions with selections. External cards link to the official sources.
- Automated quote matching cannot establish that every excerpt refers to the same event or that enrollment remains open. Dynamic pages, redirects and incomplete listings can lead to no results. Check official pages, supervision, safety, age ranges, fees, dates and availability before relying on any listing. No program has been manually certified by this repository.

## Directory and registration

`clubs.json` is the source for both browsing and recommendations. The current file is an empty array. Only add school-approved public records. Each needs a nonempty string `name`. Supported fields include `category`, `description`, `days`, `time`, `location`, `join` and `featuredStatus`. Keep private contacts out. Rebuild the function after updates because it bundles the directory.

The existing registration form posts separately to Netlify Forms. Its email field alone does not authenticate registrants. Leave real submissions disabled in development and review them privately before any publication. The legacy spreadsheet-bound `Code.gs` and `netlify/functions/clubs.js` do not automatically populate the current directory. Discovery neither reads the sheet nor changes registrations. Existing spreadsheet fields include Featured Requested and Featured Status in Club Database S/T and HTML Form Responses U/V. Preserve existing integrations when maintaining the sheet.

## Deployment prerequisites

Use the Netlify base directory `ClubConnect-directory-fix`, publish directory `.` relative to that base, functions directory `netlify/functions`, and Node 24. No frontend build step is required. Use a restricted nonproduction context first. Verify Netlify's traffic rules and timeouts, outbound HTTPS, and function access to the bundled directory. Do not publish secrets, logs or developer settings in the static folder.

| Function environment variable | Required setting |
| --- | --- |
| DISCOVERY_APPROVED | Leave unset or false. Only an authorized administrator may set true after approvals and safeguards are complete. |
| SUPABASE_URL | Project origin in the form `https://PROJECT.supabase.co` without a trailing slash |
| SUPABASE_PUBLISHABLE_KEY | Publishable key for that project, scoped to Functions. Never use the service role. |
| OPENAI_API_KEY | Private project key with Responses, web search and embeddings access. Scope to Functions and set budget alerts. |
| DISCOVERY_MODEL | Optional Responses model, default `gpt-4.1-mini`. Verify support for strict structured outputs and web search. |

Provision eligible accounts in a dedicated Supabase project, disable open signup, manage departures, enable email OTP and include `{{ .Token }}` in the email templates. Confirm delivery and expiry settings. Domain membership alone cannot establish enrollment. No Supabase database schema is needed.

Before allowing students, review school and family notice or consent requirements, provider terms for minors, data minimization, retention and deletion, logging, access controls, abuse monitoring, costs, and human review of safety and accuracy. Contact filters and model instructions cannot detect every personal detail. Disable discovery immediately by removing the approval setting and applying the updated function configuration if safeguards lapse.

## Validation

```sh
node --test tests/*.test.mjs
python3 tests/ui.py
```

The browser suite needs Python Playwright and Chromium. Install with `python3 -m pip install playwright` and `python3 -m playwright install chromium` in an isolated development environment if missing. The tests use mocked providers, fictional records and a loopback server. They never send email or submit registrations. Verify real OTP, rejection of revoked users, model availability, source accuracy, edge limits and function latency separately in an approved isolated environment. Do not use real student information for tests.

### API references

- [OpenAI Responses and web-search types](https://github.com/openai/openai-node/blob/master/src/resources/responses/responses.ts) and [embeddings](https://github.com/openai/openai-node/blob/master/src/resources/embeddings.ts)
- [Supabase email OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless) and [Auth client](https://github.com/supabase/supabase-js/blob/master/packages/core/auth-js/src/GoTrueClient.ts)
- [Netlify rate limiting](https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/)
