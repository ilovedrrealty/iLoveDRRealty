# Property selection before confirmed Admin actions — source only

The edit/archive form now offers title/location search, a status dropdown and
ten results per page. Names, locations, status and IDs help distinguish similar
listings. An optional ID input remains for an Admin who already has the exact
property reference. Selecting a row only fills that reference. It never
previews, confirms, executes, changes an account or asks a model to act.

This reuses `GET /admin/listings`, whose existing `require_admin` dependency
delegates to actual `get_current_user`. Its current title/location `q`, status,
page and page_size contract is unchanged. All statuses are existing Admin
statuses; no new public search or user capability is granted. Backend endpoint
authorization remains decisive. The picker also checks the actual assistant
session before and after each read, requiring the same current Admin actor and
CSRF token before releasing labels. `model_enabled` is not needed for a plain
authorized read, and no provider/model call is added.

Requests go only to the configured existing HTTPS/loopback API origin and fixed
`/admin/listings` path. Query text is trimmed and limited to 120 characters, at
least two when nonempty; an explicit browse action permits an empty query.
Typing is debounced by 300 ms. Page size is exactly ten and page is limited to
1–1000. Fetch uses cookies, client `cache: no-store`, no redirects, no referrer,
abort propagation and a 15-second read timeout. The existing Admin endpoint does
not set a response no-store header; this frontend change does not claim to add
that server/cache policy. The existing assistant session adapter retains its
own transport limits.

That Admin route returns full private Admin rows. Its response is transiently
parsed under a 1 MiB stream bound, then immediately projected to only ID,
title (300), location (200) and known status. No full row, contact information,
description, media, query or labels are logged, stored in browser storage or
passed into the action API. Oversized, malformed, duplicate-ID, mismatched
status or pagination responses fail closed. A large legitimate full-row page
can therefore be unavailable rather than partially displayed; a future narrow
server projection would avoid that payload limitation but is not introduced
here. Error bodies are discarded and never shown.

Changing query, status or page synchronously clears results, selected labels and
the action target before a new await. Generation, abort and current-scope
guards suppress stale completions even if a transport ignores abort. Hiding,
closing, focus/visibility return, storage events and actor/workspace changes
erase private picker state. Navigation permanently retires the instance until
an explicit mount/scope activation. Focus return does not search again.
An observed access change also retires the action form and closes/clears the
read assistant, while preserving any existing opaque action recovery sentinel.

The existing action API, preview DTO, action controller, recovery continuity
sentinel and 28 action tests are preserved. The selected UUID is still only a
proposal: the server exact preview, current authorization, payload/version
binding, expiry, typed phrase and separate confirmation remain authoritative.
Search labels may become outdated after a read; no title is invented in the
unchanged server receipt (archive currently previews status and exact ID).
The request ID is never released or replaced by a picker lifecycle event.

New synthetic picker/transport test definitions are UNRUN. They exercise
projection/bounds, controlled debounce and out-of-order callbacks, actor/token
changes, selection invalidation, pagination and privacy retirement without a
live service. Type checking, focused tests, Vite and compiled EN/ES browser
verification still require a separate reviewed hosted lane. No production,
database, role, environment setting, paid service or account was changed.
