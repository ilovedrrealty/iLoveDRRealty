# Public customer flow verification (2026-12-15)

Prepared against public product integration `6b859d8ccaf5bd23966e7f1f5c59f97e429768a4` (PDF/deal `fde27d6ed33e14043eb101b88b9aa01e40e75648` plus signup/viewing `9ee7e6087bef021bc333397273dcd1796d9e403e`). The workflow tests its own exact reviewed Git SHA, including these additive harness files; no separate old source checkout is built.

Only push events on `ilovedrrealty/iLoveDRRealty`, branch `codex/customer-public-flows-20261215`, first attempt, exact workflow SHA. Root owns committing, push, hosted execution, inspection and publication. Preparing these files did not perform those actions or run a local install, browser, or build.

## Finite acceptance

- 77 focused Node tests with explicit TAP reporter: existing signup-interests-viewing-request (10), signup-viewing-api (7), signup-international-phone (3), auth-locale (4), google-auth-fallback (5), property-deal plus roi-calculator/listing-export/public-image-url (48 together).
- One strict Landing typecheck and one actual Next static export while the empty owned loopback API supplies the single listing static parameter. No Dashboard build, server or Admin journeys.
- Ten public journeys, five each in EN/ES: multiple signup interests with full `+549` number; guest uncertain response and reload deduplication; rejected past time followed by safe editing; held profile identity changing between accounts; property-bound analyzer/PDF workflow. Profile uses 1280px, signup/guest/analyzer 390px. Six mobile geometry assertions.
- Twelve actual native PDF downloads: EN/ES × listing/partial/complete × basic/detailed. Verify actual PDF bytes, language, canonical URL annotations, restorable listing-bound detailed scenario, page text/bounds/header/footer, distinct synthetic photo images, explicit missing inputs and known cash arithmetic. Private poison fields must not appear.
- Eight additional photo/cancellation cases: CORS refusal and real bounded 8MiB+1 JPEG body in each locale (four transient PDFs with explicit photo placeholders and zero decoder calls), plus cancel/unmount while the actual photo route is held in each locale. No export on withdrawn or changed source until review.
- Every page of all 16 generated PDFs is rendered by pinned PDF.js; normal 12 downloads and all page PNGs are retained. Bounds: 12 pages/document, 192 PNGs, 5MiB/file, total retained evidence 20MiB. The artifact guard requires each exact contiguous page name declared in `review.json`. Human visual review remains required; text and pixel checks alone do not establish visual quality.

## Isolation and diagnostics

A synthetic API and Next output are served on loopback in a Docker network namespace with network `none`. Browser and build join only that namespace. External browser reads are aborted against a finite allowlist; external writes and unexpected owned writes fail. No backend runtime, credentials, real accounts, DB, OAuth, messaging or payment provider is connected. `navigator.onLine` is explicitly true for functional loopback checks. Source bytes are verified against the exact checked-out commit before/after each container phase. Installation alone uses registry network, `npm ci --ignore-scripts`, the committed lockfile, no inherited credentials or npm config.

Pinned Node image: `node:24.22.1-bookworm-slim@sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c`.
Pinned browser image: `mcr.microsoft.com/playwright@sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0`.
Browser-only package tarballs and SHA512 hashes are in `prepare-assets.py`: playwright-core 1.64.1 and pdfjs-dist 6.5.438. Workflow actions are immutable commit pins, contents read only, credentials not persisted, artifacts retained one day.

On browser failure the finite report identifies stage/step, known PDF assertion code, UI busy/error state, decoder count, and actual photo fetch start/response/header/refusal counts. One bounded EN oversized-photo CDP window resumes all pauses, detaches, and retains only fixed source error classifications plus public compiled asset locations (no raw error text or protocol payload). The oversized fixture matches the corrected V14 body/length from ops `7193322dd4d27d640dcccb2c8046826ffe611452`, not the stale V12 false advertised-length fixture. A timeout or handled exception is diagnostic evidence, not alone a confirmed product defect.

## Prepared validation

JavaScript `node --check` (three modules), Python AST parsing (four scripts), and native Git shell `sh -n` passed. The local environment has no YAML parser installed; the straightforward workflow was structurally reviewed, with full GitHub parsing pending publication. No local runtime/browser/build or remote workflow has been executed by this harness agent. Repository visibility is not assumed or changed; the workflow guard checks the exact repository, branch, push SHA and first run attempt. Root must inspect the hosted logs and retained PNG pages before declaring success or visual quality.

Reused source: old public browser/fixture/PDF checks from operations `7193322dd4d27d640dcccb2c8046826ffe611452` and the saved reference runner. Removed Admin/Dashboard journeys and builds, replaced cross-repository source pins with exact current FE Git SHA, added current accessible Signup IDs, actual international keyboard input, bounded every-page retention and fixed diagnostics. All additions are confined to this directory and the matching new workflow.

First hosted run `49664915201` / job `152973251015` completed with all selected **76/76 source tests passing** (zero failures, skips or cancellations). The verification result checker incorrectly expected 95 from an erroneous prior count; corrected to the actual unchanged 76-test selection. TSC/build/browser were not reached. Product source was not changed by this correction. A new Root-reviewed verification commit/run is required; the unchanged failed run must not be retried.

Product follow-up `b441bd9bc1258bbfb9a9b9ca36c8b0f43c1e7614` fixes the changed-sign-in recovery controls and adds one actual-component regression case. Root reran this exact nine-file selection serially under 256 MiB: **77/77 PASS** with zero failures, skips or cancellations. The current validator expects 77; the historical first-run count above remains unchanged.
