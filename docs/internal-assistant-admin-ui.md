# Confirmed property actions in the dashboard — source only

This source adds the first bounded Admin action interface inside the existing
internal assistant panel. The existing assistant launcher gate is unchanged.
The independent `VITE_INTERNAL_ASSISTANT_ACTIONS_ENABLED === 'true'` gate is
also false when absent. No environment setting, provider, paid model, backend
feature, role, database, migration or live deployment is activated here.

Current active, verified Admin authorization comes from the actual backend
session before every preview, confirmation and status check. The session's
`model_enabled` describes read-chat availability, not action permission. Direct
property actions do not invoke a model. The backend's two default-false action
gates and current-account checks remain authoritative. Other roles retain the
existing read-only assistant and do not render or dispatch the action interface.

The structured EN/ES form supports a private draft, edits to the twelve bounded
core fields and soft archive of an existing property ID. There is no arbitrary
JSON, model-issued execution, URL, SQL or settings interface. Uploading files,
publishing/review status, broader fields, communication, payments, settings and
other authorized Admin adapters remain future work. Empty edit fields are
omitted, so this first form does not clear nullable facts.

Preview sends only a fresh cryptographic request UUID, finite action, existing
target ID where required and normalized core facts. The typed adapter bounds
the exact preview/execute/status request bodies to 20,000/1,024/256 bytes, and
JSON replies to 65,536 bytes. It requires no-store JSON, fixed same-backend
paths, actual-session CSRF, cookies, no redirect, and finite response shapes.
The API origin reuses the existing configured HTTPS/loopback rule. It neither
sets nor trusts a caller Origin, role or account in the JSON body.

The server's escaped before/after facts, declared side effects, expiry and exact
confirmation phrase are shown before execution. Confirmation requires typing
that entire phrase and a separate explicit submit. Execute sends only the
issued request/preview IDs and hash, `confirmed: true`, and exact phrase. It
does not resend facts or automatically retry. Only a validated terminal server
receipt is shown as applied; issued preview bindings must remain exact.

A failed/disconnected/invalid response after dispatch is an unknown outcome.
The same durable request UUID is retained, with no private preview or draft.
New intents and automatic write replay are blocked until an explicit status
lookup resolves that request. Pending status requires a fresh human
confirmation; executed status is displayed without executing again. The
reference can also be entered manually after a refresh/reauthentication, as
the same current Admin. The backend alone decides whether an original pending
preview's actual session still permits confirmation; another token cannot
execute it. Discarding a known pending preview is explicit and never executes
or deletes a journal row.

All drafts, responses and tokens stay in memory. Closing, hiding, focus return
and visibility changes synchronously abort/retire proposals and callbacks,
retaining only an opaque recovery reference. Navigation/logout permanently
retire this controller until an explicit mount/scope effect. A new actor, role
or workspace clears the old reference too. Every reply is withheld until a
second actual session check matches the current actor, Admin role and initial
CSRF. Access changes in either assistant surface clear the other's private
state. An abort is never presented as proof that a server commit failed.

The new synthetic transport/controller test definitions are UNRUN. They do
not call a backend, database, provider or browser. Existing read-assistant,
contact-sharing and assignment source is preserved outside the explicit panel
integration. Their older acceptance is not claimed for this new union. New
hosted type/build, focused controller tests and EN/ES compiled UI checks remain
required after independent source review; all production migration/recovery
requirements remain unchanged.
