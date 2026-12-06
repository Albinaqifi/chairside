# E01 · Scheduling (milestone M1)

**Outcome:** the front desk can run a working day in Chairside: patients, a calendar per
provider, booking, moving, cancelling, arriving, completing. No messages yet.

**Why now:** appointments are what every message is about. And booking speed is the first
thing a receptionist judges (risk R-09), so it should be in front of a real one early.

Order: T01a → T01b → T02a → T02b → T04a and T08a side by side (two checkouts, D-110) → T04b and T08b
side by side (D-111) → T05a and T08c side by side (D-112, D-113) → T05b → T05c → T05d → T09a → T09b → T09d → T09c → T09e → T03a → T03b → T06a → T06b → T06e → T06c → T06f → T06g → T06d → T06h →
T07a → T07b → T07c, T10 → T08d → T11 → T12 → T13. With E00 (D-087, D-090, D-091, D-093, D-096, D-108, D-110, D-111, D-112, D-113,
D-114, D-115, D-118, D-119, D-120, D-121, D-122, D-123, D-124, D-125, D-126, D-128):
E00-T05a → T01a → T01b → E00-T04c → E00-T04d → E00-T04e → T02a → T02b → E00-T06b → E00-T05b → E00-T07 →
T04a and T08a → T04b and T08b → T05a and T08c → T05b → T05c → T05d → T09 and the rest, so a receptionist sees a patient list before
Playwright and staging exist. T01 is split in two (D-091): the schema and the provider link (T01a), the seed (T01b). T02 is
split in two (D-096): the list and the search (T02a), adding a patient (T02b); editing a patient's
details moved to T03, the profile. T04 is split in two (D-108): the day view (T04a); the provider
filter, a provider's own column, the "now" line and the reading on use (T04b). T08 is split in two
(D-110): the Settings page and the clinic's details (T08a), beside T04a; the opening hours and closed
days (T08b), after T04a, whose calendar shows them. T08b is split again (D-111): the opening hours
(T08b), beside T04b; the closed days (T08c), on the same tab, after it. T05, booking, moves up beside
T08c, ahead of T09 and T03 (owner, D-112). T05 is split in two (D-113): booking an existing patient
from New appointment (T05a), beside T08c; the overlap warning with "Book anyway", a click on the grid
and a new patient in one go (T05b), after it. Only active patients are booked (owner, D-113). T05b is
split again (D-114), as T05a came to far more lines than estimated: the overlap warning with "Book
anyway", one booking per click and a warning for breaks, hours and closed days (T05b); a click on an
empty slot, and a double click's second press changes nothing in the drawer (T05c); a new patient in
one go (T05d). T08c was merged with its last review's change open, a double click on a closed day's
Remove while the list's heading is above the window: it is T08d, after T10 and before T11 (owner, D-115).
T09 is split in three (D-118), each a Settings tab or part of one: the treatment types (T09a), first, as
a clinic made by `clinic:create` has none and books nothing; the providers (T09b); their order and
weekly breaks (T09c), on T09b's tab. T09b is split again (D-119), as T09a came to 940 lines against an
estimate of 300: the providers' list and add (T09b); changing a provider and making one inactive or
active again (T09d); T09c follows T09d. T09c is split in two (D-120): the providers' order (T09c) and their weekly breaks
(T09e). T03 is split in two (D-121), as the profile and the edit with its lock came to about 900 lines of product
code: the profile (T03a); editing a patient, the status and the lock (T03b). T12, after T11, is the audit
log's id case (T03a's `data` leftover; owner, 2026-10-29: not now, before E07-T01). T13, after T12, refuses an edit saved from a form opened before another person's save (T03b's `message` leftover; owner, 2026-10-29: not now, before E02). T06 is split in four (D-122), as the state machine and its writes, the drawer, the guards of drawers and dialogs, the move and two corrections came to far more than one session: the state machine and the status changes, no screen (T06a); the drawer with its status buttons and the cancel dialog (T06b); moving a visit, the day too (owner), the module and the action (T06c), and the drawer's move form and restoring one (T06f, D-124); Book next visit and a visit under way on the profile and the list (owner: on both; T06d). T06b is split again (D-123), as its list came to about 650 lines of product code against 400 once the code was read: the drawer from a block with the status buttons the state machine allows, but Cancel (T06b); the cancel dialog, the two guards of drawers and dialogs and the booking drawer's Enter fix (T06e), after it and before the move, whose form sits in the same drawer. T06d is split (D-126): a visit under way on the profile and the list (T06d); Book next visit with a Day field in the booking drawer (T06h). T07 is split in two (D-128), as the week's read, its layout and its screen with the toggle, the navigation and the click-through to a day came to well over one session: the week's read and layout, no screen (T07a); the screen (T07b). T07b shipped without a week visit's drawer, which is T07c (D-128).

---

### E01-T01a · Schema: providers, treatment types, patients, appointments, hours

- **Role:** builder · **Risk:** critical (migrations and policies; the permission check) · **Depends on:** E00-T03, E00-T05a
- **Read:** `data-model` (Conventions; sections 1 and 2 incl. "No double booking" and the state machine) · D-018, D-019, D-020, D-033, D-040, D-043, D-062, D-063, D-091 · Q-15 · the architect section of `handoffs/E01-T01a.md`

**Why.** The tables the whole scheduling epic uses, with the constraints that make double
booking and cross-clinic links impossible, and the link that gives a person their provider's
permissions. The first half of E01-T01 (D-091); the seed's rows are E01-T01b.

**Do.**
- Migrations for `providers`, `provider_breaks`, `treatment_types`, `patients`,
  `appointments`, `clinic_hours`, `closed_days`, as in `data-model.md`, each with `clinic_id`,
  policy, composite foreign keys and a check for each list of values (D-018's statuses among
  them). Grants: select, insert and update; delete only on `provider_breaks`, `clinic_hours` and
  `closed_days`. Patients and appointments are archived, cancelled or anonymised, providers and
  treatment types made inactive: never deleted.
- **Columns:** `patients.import_job_id` comes with `import_jobs` (E04-T01) and
  `appointments.source_message_id` with `messages` (E02-T01), not now (D-091).
  `appointments.created_by` is the user who booked it (`users.id`), as `audit_log.actor_id` is.
  `patients.language` is a two-letter code, checked by its form, not a list (`en` in development,
  D-053). The guardian follows D-033 (Q-15: the owner accepted building on it, 2026-10-06).
- The exclusion constraint on appointments, with the `overlap_ok` exemption. A time range holds
  its start, not its end, so back-to-back visits do not overlap.
- `pg_trgm`, and the trigram indexes E01-T02's search uses: the full name
  (`first_name || ' ' || last_name`) and `phone_e164`.
- Drizzle schemas in the owning modules (`scheduling`, `patients`, `tenancy`).
- **The provider link** (E00-T04b review suggestion 2, `slice`): `memberships.provider_id` with
  its foreign key `(clinic_id, provider_id)`. `clinics_for_user()` also returns the linked
  provider's kind (D-091), so `ClinicChoice` carries it; `allowed()` (`src/app/_lib/actions.ts`)
  and `membershipExtras()` (`src/app/(staff)/navigation.ts`), which say `providerKind: null`
  today, both read it there, and so will T04 (a dentist opens on their own column) and T10 (a
  dentist sees their own patients).

**Out of scope.** The seed's rows (E01-T01b). Any other function, and any screen. Message,
consent and task tables (E02). What making a linked provider inactive does (E01-T09).

**Acceptance.**
- [ ] The meta-test passes with the new tables, and inside clinic A no new table shows, changes or
      takes a row of clinic B (integration tests).
- [ ] Integration tests prove: two overlapping appointments for one provider are refused; back to
      back is allowed; overlap is allowed for two providers, when one is cancelled or no-show, and
      with `overlap_ok`; restoring a cancelled appointment into an overlap is refused.
- [ ] An appointment cannot reference another clinic's patient, provider or treatment type; a
      break or a membership cannot reference another clinic's provider (integration tests).
- [ ] A value outside each list (statuses, source, kind and the rest) is refused by the database
      (tests).
- [ ] A person linked to a provider gets that provider's kind in both the sidebar and the action
      wrapper's permission check: an owner linked to a dentist sees In the chair and may run a
      `visit.record` action, unlinked does not (tests). `clinics_for_user()` still returns only
      that user's active memberships, each with its own provider's kind or none (integration test).
- [ ] `data-model.md` matches the migrations exactly (any difference is fixed in the doc and logged).
- [ ] `pnpm check` and `pnpm build` pass.

---

### E01-T01b · The scheduling seed: providers, patients and a week of appointments

- **Role:** builder · **Risk:** normal · **Depends on:** E01-T01a
- **Read:** `data-model` (section 2) · D-033, D-040, D-044, D-049, D-090, D-091 · demo lines 1369–1404 (the sample clinic's providers and patients; their emails and phones are not copied: the fake-data rules) and 1518 (treatments) · the architect sections of `handoffs/E01-T01b.md`

**Why.** Every scheduling screen after it (T02's patients, T04's calendar, T10's Today) needs a
clinic that looks like a working week, from one command. The second half of E01-T01 (D-091).

**Do.**
- **A seed file** after E00-T05a's, which stays as it is. Harbour Street Dental: the demo's three
  providers (two dentists, one hygienist) with chairs, hues and a lunch break each; open Monday to
  Friday, 08:00 to 18:00; a closed day after the seeded week; the demo's ten treatment types with
  their lengths; about 40 patients (some without a phone, one with a guardian, two siblings
  sharing a phone, one archived); a week of appointments. The second clinic: the same hours, one
  provider, a few patients and appointments. Rows are written compactly: a line per patient, the
  week from a small plan per provider and day.
- **The week:** Monday to Friday of the week the seed runs in (of the next week on a Saturday or
  Sunday), in the clinic's time zone; statuses that fit the day: past days completed, no-show or
  cancelled; the day itself mixed by the time of day (earlier visits completed, no-show or arrived,
  later ones booked, confirmed or cancelled), so any weekday holds every status; later days booked,
  confirmed or cancelled. Rows depend on the day only, never on the hour the seed runs. A confirmed
  visit has `confirmed_at` and `confirmed_via`, a cancelled one `cancelled_at` and `cancelled_by`, a
  completed one `completed_at`, each a moment taken from the day. No two appointments of one
  provider overlap unless one has `overlap_ok`, whatever their statuses, and none lies outside
  opening hours or in its provider's break.
- **The day:** a parameter of `seedDatabase()` that a test can set; without it the seed reads the
  clock once, when it starts, so E00-T05a's calls (`seedDatabase(urls)`) stay as they are. No time
  library: the clinic's day comes from `Intl.DateTimeFormat` with its `timeZone`, and each moment is
  written as the local date and time with the zone's name (`2026-10-26 09:00 Europe/Skopje`), which
  PostgreSQL turns into the moment. Never the computer's zone (`getDay()`, `setHours()`): CI runs
  the tests again in `Pacific/Auckland`.
- **The links:** the seeded dentist's and hygienist's memberships (E00-T05a's) point at their
  providers. The seed only inserts today, so this is a new step that sets a link where none is set;
  the owner stays unlinked.
- **The fake-data rules:** names from the invented lists, in both scripts (D-049); treatment names
  and providers' short names join new invented lists in `fake-data.ts`: extend a list, never narrow
  the check (E00-T05a review suggestion 2). Phones from the block, emails at `example.test`,
  `language` `en` (D-053). The check reads every row of the new file, the week's included: the
  cases of `fake-data.test.ts` stay as they are, and a new case may read the week's rows for a
  fixed day.
- **Fixed ids** in `seeded.ts`'s form, one per row, each used once across every seed file: a
  repeated id drops a row without a word, and an id with a 0 version or variant digit is refused by
  `z.uuid()` (E00-T05a tester note 2).
- **The tests:** the database cases are new cases in `tests/integration/seed.test.ts`, after its
  one seeding: the integration files run one at a time in no fixed order, and a second file that
  seeds would make that file's first check fail whenever it ran first. E00-T05a's two expected
  summaries there (the first run's and the second run's) gain the new file's entry; nothing else in
  that test changes (owner, 2026-10-06).
- `README.md`: what the seed holds now.

**Out of scope.** Tables and the provider link (E01-T01a). Linking the seeded owner. Messages and
every later row (each schema task brings its own). Any screen.

**Acceptance.**
- [ ] `pnpm db:reset` twice on one day gives the same rows and ids, apart from password hashes,
      each password row's own id and the times rows were written (tester, comparing the two);
      `pnpm db:seed` once more adds nothing and ends without an error.
- [ ] For a fixed weekday, the rows the new file gives are that day's week, hold every status and
      at least one appointment that day; for a Saturday and for a Sunday, they are the next week.
      For each of the seven days, no two appointments of one provider overlap unless one has
      `overlap_ok`, and none lies outside opening hours or in its provider's break (unit tests, no
      database; CI runs them in `Pacific/Auckland` too).
- [ ] After the seed, every row of the new file is in the database, none refused or dropped
      (counts per table), and `clinics_for_user()` gives the seeded dentist and hygienist their
      providers' kinds, the seeded owner none (new cases in `seed.test.ts`).
- [ ] The patients include one without a phone, one archived, one with a guardian, two sharing a
      phone, and names in both scripts (a test reads the seed file).
- [ ] No id is used twice across the seed files, and each passes `z.uuid()` (unit test).
- [ ] The fake-data check reads every row of the new file, and fails on a treatment name or a
      provider's short name that is not in the lists (tester: one change of each, each restored).
- [ ] `pnpm check` and `pnpm build` pass.

---

### E01-T02a · Patients: the list and the search

- **Role:** builder · **Risk:** critical (permissions: the test of every action and every role,
  D-093; a migration: the trigram indexes removed, D-096) · **Depends on:** E01-T01a, E01-T01b,
  E00-T04a … E00-T04e
- **Read:** `scope` (Navigation and roles; Patients list and profile) · `design-ref` (demo lines
  316–347; logic 1849–1858) · `data-model` (`patients`, `appointments`) · `test-strategy`
  (Permissions) · D-015, D-021, D-091, D-093, D-095, D-096, D-097 · the architect section of
  `handoffs/E01-T02a.md`

**Why.** Staff must find a patient in seconds by name or phone. The first half of E01-T02 (D-096):
the clinic's patients, listed and found; adding one is E01-T02b, editing one E01-T03. It is the
first screen with patient rows, so two guards come with it: the logger's safety net, and the test
that every action asks for the permission `scope-v1.md` gives each role.

**Do.**
- **The logger's safety net** (E01-T01a critical review, `data`), before this task's code handles
  patient rows: `src/lib/personal-fields.ts` also drops a field whose name ends in `e164`
  (`phone_e164`, `phoneE164`), the patient phone column, and `title` (an appointment's label, such
  as a treatment), unless a log field of that name must stay (then say why in the note); a
  `logger.test.ts` case for each.
- **The trigram indexes go** (owner, D-096): a migration drops `patients_full_name_trgm_idx`,
  `patients_phone_e164_trgm_idx` and `pg_trgm`, which 0002 created for them alone; `schema.ts`
  loses them and its comment that the search uses them. Under Row-Level Security an index serves
  only leakproof operators, and `LIKE`, `ILIKE` and pg_trgm's `%` are not (E01-T01a review,
  `speed`).
- **The search**, a function of the `patients` module (`src/modules/patients/index.ts`): the
  clinic's patients whose full name holds what is typed, or whose phone holds the digits typed,
  however they are written (`+389 70 001 234`, `00389…`, `070 001 234`: a leading `00` or `0`
  dropped). At most 50 rows, by last name, then first name; with nothing typed, the first 50.
  Every status, an archived or deceased patient marked. It reads the clinic's patients through the
  clinic's own key, which the 300 ms criterion measures. No value is cast to a name in its query
  (`$1::regconfig`, `::regclass`): `withoutQueryValues()` cleans SQLSTATE class 22 and 42601 only,
  so such a value would stay in a logged error (Discovered, E00-T03 test, `data`).
- **The rows** (demo lines 316–347): name; age and phone; last visit; next visit. The age at the
  clinic's today. The phone as the clinic's people write it, formatted on the server with
  libphonenumber-js (D-097): the national form for the clinic's own country, the international one
  otherwise. Last visit, the last completed appointment's date; next visit, the next booked or
  confirmed one's date and time: from a function of the `scheduling` module
  (`src/modules/scheduling/index.ts`), never its tables read from `patients` (module rule 1).
  Above the rows: the count of the clinic's patients, the filter "All" (other filters arrive with
  their epics), and "Import from Excel" to the import page for whoever the sidebar shows Import to
  (`import.run`); an empty state when nothing matches. The demo's care plan, treatment and offers
  columns wait for their epics, with nothing in their place.
- **The search box keeps nothing in the browser** (E00-T04d review, `data`, D-095): it is in no
  staff form, so it is `autoComplete="off"` itself, and its words go in the request's body (a
  `staffRead` action for every member: every member sees every patient, Q-11, D-096), never in
  the page's address (`?q=…`), which the browser's history and the host's request log keep.
- **Dates and times in the clinic's time zone** (`clinics.timezone`, D-015), set once in
  `src/i18n/request.ts` for every page, so later screens reuse it; next-intl's provider passes it
  on to client components. Today none is set: next-intl warns and uses the computer's zone, so the
  server and the browser can show one visit at different times (Discovered, E00-T04a). The zone is
  read in the clinic's transaction (D-091), and that file also runs for the login page and the
  clinic picker, where `currentStaff()` redirects (the note says more).
- **Every action, every role** (E00-T04c critical review, `data`, D-093): the one table-driven test
  `test-strategy.md` asks for, a unit test in `src/app/`. It finds every action itself: it imports
  every file under `src/app` whose first statement is `'use server'` (lint makes each value export
  there a wrapper-made action), and it fails when any other file there, tests and
  `_lib/actions.ts` aside, calls `staffAction`, `staffRead` or `userAction`. Its own table gives
  each action the row of `scope-v1.md`'s table it belongs to, written from `scope-v1.md`, never
  from `PERMISSION_TABLE`; a `userAction` is listed as one. It calls each staff action as each
  member (an owner, an owner linked to a dentist, a dentist, a hygienist, the front desk, the front
  desk with import, the front desk with export), with `currentStaff()` and `withTenant` stand-ins
  as in `dev/components/actions.test.ts` and an input no schema takes: a member the row refuses
  gets `forbidden`, one it allows anything else (the wrapper checks the permission before the
  input). An action without an entry fails it, and so does an entry without an action.

**Out of scope.** Adding a patient (E01-T02b); editing one, and the profile (E01-T03). Consent
switches (E02). The care plan, treatment and offers columns, and the other filters.

**Acceptance.**
- [ ] Search finds a seeded patient by part of the name, and by part of the phone typed as digits
      only, with spaces, with `+389` or in the national form (`070 …`) (integration test).
- [ ] Search over 20,000 generated patients returns in under 300 ms (integration test).
- [ ] A user of the second clinic finds none of the first clinic's patients (integration test).
- [ ] A visit's date and time show in the clinic's time zone whatever the computer's zone (test);
      the login page and the clinic picker still open, signed out and before a clinic is chosen.
- [ ] The logger drops a field named `phone_e164`, `phoneE164` or `title` (`logger.test.ts`).
- [ ] After `pnpm db:reset` neither trigram index nor `pg_trgm` exists (tester, in the database),
      and `data-model.md` says so.
- [ ] One test runs every staff action as every member and matches `scope-v1.md`'s table; an action
      added without an entry fails it, and so does a wrapper called outside a `'use server'` file
      (tester: a scratch file each, removed after).
- [ ] The search box is `autocomplete="off"` (unit test, as `demo-form.test.ts`'s); after a search
      the address holds none of its words (tester).
- [ ] The list as the demo's for the columns that exist, an archived patient marked (screenshot in
      the handoff note).
- [ ] `pnpm check` and `pnpm build` pass.

---

### E01-T02b · Patients: add a patient

- **Role:** builder · **Risk:** normal (no migration, policy or wrapper; `StaffForm` changes in its
  comment only, D-098) · **Depends on:** E01-T02a
- **Read:** `scope` (Patients list and profile) · `data-model` (`patients`) · `design-ref` (the
  list's header, demo lines 316–322; the demo has no patient form: "Screens the demo does not
  have") · D-033, D-040, D-053, D-092, D-093, D-095, D-096, D-097, D-098 · the architect section of
  `handoffs/E01-T02b.md`

**Why.** The front desk adds a patient who is not in the list yet. The second half of E01-T02
(D-096). E01-T03 edits a patient in this task's form; E01-T05's quick new patient and E04's import
write through its module function.

**Do.**
- **`patients.create`** in the module (`src/modules/patients/index.ts`): one patient of the
  transaction's clinic, its id returned; a mistake of the desk is returned as a code, never thrown,
  and the action turns it into `refuse(code)`.
  - **The phone** (D-097), read with the clinic's own `default_country` (`clinicPlace(tx)`), never
    with a country the page sends: in the national form it takes that country, with `+` or `00` its
    own; stored as E.164. It is trimmed, and the invisible marks a copied number carries removed
    (`\p{Cf}`: WhatsApp, Teams and Outlook wrap a number in direction marks), before it is read.
    Refused as `phone_impossible`: a length no number of its country has, letters, a calling code
    no country has, an extension (`ext. 5`: the package splits it off, and no message reaches it),
    an E.164 form of more than 15 digits (the column's check; the package lets
    `+49 30 1234567890123` through), and a number read with its trunk 0 still in it: its
    `nationalNumber` starts with `0` and `isValid()` is false (`070 001 23`, a digit missing: the
    package keeps the 0 and calls it possible, `+38907000123`, though no Macedonian number has 7
    digits after its 0). A valid number whose own digits start with 0 is kept (`+39 06 1234 5678`,
    a line in Rome), and so is a possible number the package does not know (`+389 99 123 456`), so
    a new range is never refused at the desk: `isValid()` alone never refuses. A clinic country the
    package does not support is the clinic's fault, not the desk's: an Error, answered `internal`,
    never `phone_impossible`.
  - **The email** trimmed and lower-cased, then checked. **An optional field** sent empty (a form
    sends `''`) is stored as null, `notes` as `''` (its column is not null).
- **The page** `/patients/new`, opened by "New patient" beside "Import from Excel" on the list, for
  whoever has `patients.manage` (every member): a `StaffForm` with first name, last name, date of
  birth, phone, email, language, guardian name (a line under it says the phone and email are then
  the guardian's, D-033) and notes (labelled "not a clinical record"). Language: the browser's own
  select of a new `languages` group in the message file, its keys the codes stored (`en` alone
  until the translation pass: the name of the one language there is, not a new language, D-053),
  the first selected; the module stores any two lower-case letters. A page, not a drawer: E01-T05's
  booking drawer is the quick way to add a patient while booking.
- **Where a problem shows** (D-098): what the input alone settles is the schema's, at its field (a
  name missing, an email that is no email, a date that is no date). The date of birth is the
  browser's date field, which sends a date it cannot read (half typed) as `''`: it is stored as
  none, like a field left empty, by design. The phone needs the clinic's country, so its problem is
  the handler's refusal, shown above Send through `StaffForm`'s `refusals`, in words that name the
  phone and never repeat the number. How `StaffForm` shows an answer does not change (only its
  comment does, below). The schema's problems come first; the phone's refusal shows once they are
  fixed.
- **A likely duplicate, shown before Send** (D-033): when what is typed matches a patient of the
  clinic with the same name and date of birth, or the same name and the same phone or email (the
  same name: the same first and last name, each trimmed and compared in any case, with `lower()`,
  as the search compares), a warning above Send names that patient (name and date of birth); Send
  still saves. A shared phone alone is never a warning (siblings). The check is a `staffRead` for
  every member, called as a field is left, with the frame's clinic and its words in the request's
  body (D-092, D-095); it saves nothing, and it is no record view, so it writes no audit row
  (D-098). It reads the typed phone with `patients.create`'s reader, so it compares E.164 numbers;
  an impossible phone matches no one. The date of birth it shows is a calendar date, formatted in
  UTC (`CLAUDE.md`, D-098).
- **After a patient is created** the page goes to the list (the form's `onDone`, `router.push`),
  which reads the clinic's patients again: its count includes them, and so do its rows while the
  clinic has no more than 50 (the seed's clinic has 40). The action calls
  `revalidatePath('/patients')` when it succeeds, or Back would show the list from before, kept by
  the router. Never `redirect()` in the handler: the wrapper answers a throw `internal`. The action
  answers the new id only. `StaffForm`'s sent-once guard covers a double click (E00-T04c), so no
  client-made id is needed (E00-T03 test's double-submit line, its E01-T02 part).
- **The list shows each render's rows** (E01-T02a critical review, `slice`): `PatientList` keeps
  the rows of its first `initial` in its state, so Patients clicked again, or a refresh in place
  (`router.refresh()`), shows the first load's rows until something is typed (after a create the
  list is a new one: opening the form unmounted it). A later render of the page shows its count
  and rows when nothing is typed, and searches again when something is. Its key by the page's
  clinic stays (D-098).
- **Audit:** `patient.created`, with no personal value in its row (`audit.record` refuses a
  personal field name).
- **Nothing typed about a patient stays in the browser** (E00-T04d review and delta review, `data`,
  D-095): no field of the patient form sets an `autocomplete` of its own (WebKit gives such a field
  back after Back). `staff-form.tsx`'s comment says so, in place of "a field that needs the
  browser's suggestions sets its own" (the comment only).
- **The logger's net** (E01-T02a test, `data`): `src/lib/personal-fields.ts` also drops a field
  whose name ends in `title` (`appointmentTitle`), `treatment` or `treatmentType`, with a
  `logger.test.ts` case each. The patient search's input is renamed from `query` to `text`, a name
  the net already drops (**owner, 2026-10-08:** the two lines of `search-answer.test.ts` that name
  it change that name and nothing else, agent rule 8). Only the read's input is renamed
  (`actions.ts`, `search-answer.ts`, the page's `forPage`): `PatientTable`'s own `query` prop keeps
  its name, so `patient-list.test.ts` does not change. `query` itself stays out of the net: a
  failed query's error keeps its SQL (placeholders only) under that name, which two
  `logger.test.ts` cases expect.
- Its actions in E01-T02a's permission test, under "Calendar, patients, booking".

**Out of scope.** Editing a patient, and the profile (E01-T03). Merging duplicates (E04-T06).
Consent switches (E02). A refusal marked at its field (Discovered, D-098). A search that treats
Latin and Cyrillic as one (the owner's, later).

**Acceptance.**
- [ ] A phone typed in the national form (`070 …`), with `+389` or with `00389` is stored as the
      same E.164 number, and one pasted with direction marks reads as typed; a possible number the
      package does not know is kept, and so is a valid foreign number whose digits start with 0
      (`+39 06 1234 5678`, in the reader's unit test only: rows that tests store take phones from
      the seed's block, agent rule 5) (unit and integration tests).
- [ ] An impossible phone (too long, too short, letters, an extension, more than 15 digits as
      `+49 30 1234567890123`, a digit missing as in `070 001 23`) is refused: no patient row, no
      audit row, and the message above Send names the phone (integration test; unit test of the
      form's text).
- [ ] An email is stored lower-cased and an invalid one is refused at its field; an optional field
      left empty is stored empty, never answered "Fill this in." (unit test).
- [ ] Typing the name and date of birth of a patient already in the list shows the warning, and
      Send still saves; in the second clinic the same typing shows none, the check finding none of
      the first clinic's patients (the check's integration test, in each clinic's transaction;
      tester, in a browser).
- [ ] Two siblings with the same phone and their own first names are created with no warning (test).
- [ ] Every create writes one audit row with no personal value in it (integration test).
- [ ] After a patient is created the list (the seed's clinic) counts and shows them, an earlier
      list reached by Back too; the form holds nothing of them, and a second Send creates no second
      patient (tester, in a browser, on `pnpm build` and `pnpm start`).
- [ ] On the list, Patients clicked again shows the clinic's current count and rows (tester).
- [ ] The warning's date of birth shows its own day with the formatter in `America/New_York`
      (1 January; unit test).
- [ ] No field of the patient form has an `autocomplete` of its own (unit test, as
      `demo-form.test.ts`'s).
- [ ] The logger drops `appointmentTitle`, `treatment` and `treatmentType`, its other cases
      unchanged (`logger.test.ts`); the search sends what is typed as `text`
      (`search-answer.test.ts`).
- [ ] The permission test passes with this task's actions in its table.
- [ ] `pnpm check` and `pnpm build` pass.

---

### E01-T03a · Patient profile

**Done** (split from E01-T03 and refined by the architect when E01-T09e was Done, 2026-10-28, D-121; merged 2026-10-29, PR #90).

- **Role:** builder · **Risk:** normal (no area of `test-strategy.md`'s table: the record-view row is the
  wrapper's own, no new permission, table or message) · **Depends on:** E01-T02b, E01-T05a, E01-T04a
  (the clinic's today in its zone) — all Done
- **Read:** `scope` (Patients list and profile) · `design-ref` (demo lines 348–446; logic 1860–1880) ·
  `security-privacy.md` section 10 (a record view) · D-033, D-040, D-096, D-098, D-121 ·
  `handoffs/E01-T02b.md` ("what is already there": the phone as written, the fields) · the architect
  section of `handoffs/E01-T03a.md`

**Why.** One place that answers "what is going on with this patient?", and the page every later patient
screen (messages, care plan, treatment plan) hangs on. Half of the old E01-T03: with the edit and its
lock (T03b) it came to about 900 lines of product code with comments (D-121).

**Do.**
- **`/patients/[id]`** (`src/app/(staff)/patients/[id]/page.tsx`). An id that is no UUID, or no patient of the
  clinic (another clinic's included, which Row-Level Security hides), answers not found (`notFound()`),
  and writes no audit row.
- **`readPatient`**, a `staffRead` with `permission: 'every_member'` (Q-11, D-096) and an `audit` declaration
  (`patient.viewed`, entity `patient`, the patient's id): one row per render of the page, written in the
  read's own transaction, none for a refusal. The page calls `.forPage`. Opening it from the list or by
  address is a view; a list, a search or a hover is not (`security-privacy.md` section 10). The list's
  links to a profile never set `prefetch={true}`: an audited page rendered by a prefetch would write a
  row nobody opened (Discovered, E00-T03 review).
- **`patients` (new `profile.ts`, exported from `index.ts`).** `patientProfile(tx, id)`: the row's fields the
  page shows (names, date of birth, phone as `phoneAsWritten` shows it, email, language, guardian name,
  notes, status, `createdAt`), or null. `ageOn(dateOfBirth, today)`: whole years on a calendar day, a pure
  function (a birthday not yet come, 29 February in a year without one, a day of birth after `today`
  is none).
- **`scheduling` (new function in `visits.ts`).** `patientVisits(tx, patientId, now)`: the next visit and the
  history of one patient, each with its provider's name and its treatment type's name. Next: the first
  `booked` or `confirmed` appointment that has not ended at `now`, as `lastAndNextVisits` reads it (keep
  one rule: share the filter, do not copy it). History: `completed` appointments, newest first, at most 20.
  Cancelled and no-show are neither. Provider and treatment type are scheduling's own tables.
- **The page** composes them in the action (modules never read each other's tables, rule 1): header (name,
  age, phone, email, "Patient since", the language, the date of birth; a status badge for archived and
  deceased, the demo has none), the next-appointment card, visit history, notes under the label "Not a
  clinical record", the guardian: when a guardian is named the page says the phone and email are theirs
  (D-033). Two columns as the demo's, one on a phone. A moment (`createdAt`, a visit's start) goes through
  next-intl's formatter and the clinic's zone; the date of birth is a calendar date, formatted from
  `new Date('YYYY-MM-DD')` with `timeZone: 'UTC'` and tested in a zone behind UTC (D-098). A time is the
  24-hour clock. A patient with no date of birth, phone, email or visit shows a plain "none" text, never
  a made-up value.
- **Sections that later epics fill are not rendered**, not even as empty cards: Messages (E02),
  Communication (E02), Care plan (E05), Treatment plan (E06), "Send plan to patient" (v1.1).
- **A row of the patients list opens the profile** (the name is the link). The patient list's Discovered
  note about keys and clinics stays as it is (`patient-list.tsx`'s key).
- Every text in `en.json`; the page renders `<PageClinic clinicId={…} />`; the page starts from
  `currentStaff()` (conventions).

**Out of scope.** Editing, the status, the lock and the edit link (E01-T03b). A **Book appointment** button
(owner, 2026-10-28: not now; Discovered, `speed`, to be weighed after the receptionist trial). Messages,
care plan, treatment plan, communication switches, orthodontic cards. Appointment details (E01-T06). A
patient of deleted or anonymised state (nothing sets one yet, D-098's Discovered line).

**Acceptance.**
- [ ] The profile of a seeded patient shows their real data: name, age, phone, email, "Patient since", the
      language, the guardian when named, notes, the next appointment with provider and treatment, and the
      completed visits newest first, at most 20 (integration for the reads; component test for the page;
      screenshots of the two columns in the handoff note, the seed's invented data only).
- [ ] An archived or deceased patient is clearly marked (component test).
- [ ] Opening the profile writes one `patient.viewed` row (ids and the entity only); the list, a search and a
      hover write none; an unknown id, a non-UUID and **a patient of the other clinic** answer not found and
      write no row (integration as each role; e2e: a click on a list row, one row).
- [ ] Cancelled and no-show visits are neither the next visit nor in the history; a visit that ended
      unmarked is not the next (integration).
- [ ] `ageOn`: the birthday today, tomorrow, yesterday, 29 February, a date of birth in the future (unit).
      The date of birth and a moment are shown right in a zone behind UTC and one far ahead (component
      test names the zones, D-098, D-099).
- [ ] None of Messages, Care plan, Treatment plan, Communication or a Book button is rendered (component
      test: their texts are absent).
- [ ] No personal value in a log line, an error or an audit row (the wrapper's own checks hold; one test reads
      the audit row's metadata).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T03b · Editing a patient, and no archive while a visit is ahead

**Done** (split from E01-T03 and refined by the architect when E01-T09e was Done, 2026-10-28, D-121; checked against the built profile and made Ready when E01-T03a was Done, 2026-10-29; merged 2026-10-29, PR #92).

- **Role:** builder · **Risk:** normal (the status gate guards messages, but no area of `test-strategy.md`'s
  table changes: no tenant table, login, permission or message; the lock is a read-side change in booking)
  · **Depends on:** E01-T03a (the profile; the audited read), E01-T02b (the form), E01-T05d (the
  booking) — all Done
- **Read:** `scope` (Patients list and profile) · D-033, D-040, D-092, D-093, D-095, D-098, D-113, D-114,
  D-121 · `handoffs/E01-T02b.md` (the patient form) · `handoffs/E01-T03a.md` (the architect's and the
  builder's sections, and the fix round: the lower-cased id) · `handoffs/E01-T05a.md` (the reviewer's
  suggestion 1, the tester's lines) · `handoffs/E01-T05d.md` (the new patient's own id) · the architect
  sections of `handoffs/E01-T03b.md`

**Why.** Details change: a new phone, a corrected name, a returning archived patient. The status is the
owner's rule (D-114): a patient with a visit ahead is not archived or marked deceased, since E02 sends
no reminder to either, silently.

**Do.**
- **An Edit button on the profile** (for `patients.manage`, every member) opens **`/patients/[id]/edit`**: the
  new-patient form (E01-T02b) filled with the patient's values, and the status (a select: active, archived,
  deceased; any change from any status is allowed, so an archived patient is made active here, D-113).
  Share the form's fields with the new-patient page instead of copying them (`patient-fields.ts`,
  `NewPatientForm`); the new page and the booking drawer's quick patient behave as before. No field sets
  an `autocomplete` of its own (D-093, D-095). The page is an audited read like the profile's
  (`patient.viewed`, one row per view); not found as the profile's. It calls the profile's own
  `readPatient.forPage` (T03a: the same fields, the same view row, the same 404) rather than a second
  read; the phone it fills in is `PatientProfile.phone`, the number as the clinic writes it (D-097), so a
  form saved untouched must read back to the stored number (acceptance below). Saving goes to the
  profile, with a toast; the profile's render is a view again, which is one more `patient.viewed` row.
- **`patients.update(tx, id, changes, now)`.** Locks the patient's row `for update` first. Reads the phone
  with the clinic's country and the email as `create` does (`phone_impossible` refused); returns the names of
  the fields that changed, `not_found` for none. **A save that changes nothing is refused as
  `nothing_changed`, shown above the button ("Nothing was changed."), with nothing written, no
  `updated_at` and no audit row:** the wrapper writes exactly one audit row for every handler that
  returns (`actions.ts`, step 6), so the only way to write none is a refusal, which rolls back. Compare
  the values as they will be stored (the phone as E.164, the email lower-cased, names and notes
  trimmed, an empty optional field as null). The action's input is `patientId: z.uuid().transform(lower
  case)` as `readPatient`'s is, since its audit `entityId` is read from the input (T03a, fix round 1);
  no throw in the transform.
  Setting `archived` or `deceased` is **refused as `visits_ahead`** while the patient has a visit ahead that
  holds the chair: a `scheduling.visitsAhead(tx, patientId, now)` that returns the appointments not
  cancelled, not no-show, not completed, that have not ended at `now`, soonest first, limit 20, with provider
  and treatment type. The action asks it after the lock and refuses  (a code only); the page then reads
  the list with a `staffRead` of its own and shows it above the button (date, time in the clinic's zone, provider, treatment) and says to cancel or move
  them first. Until E01-T06 exists the desk cannot, so such a patient stays active; that is the owner's
  rule (D-114). Nothing changes by itself.
- **The booking and the edit take turns on the patient's row** (E01-T05a review, `message`). Today
  `patients.patientStatus` reads without a lock; the booking action's read takes the row **`for share`**
  (held to the end of its transaction, with the provider's `for update` after it: the same order as the
  edit's, patient first, so no deadlock). The edit's `for update` then waits for a booking in flight, and
  sees its visit; a booking that starts after the edit waits for it and sees the new status. The new
  patient in one go (E01-T05d) inserts the patient in the same transaction: unchanged. `FOR SHARE` needs
  the app role's UPDATE privilege on `patients`, which it has; check it with a probe before relying on it.
- **Audit `patient.updated`** through `staffAction`: entity `patient`, metadata `{ fields: ['phone', …] }`:
  the names of the changed fields as **values** of the array (the audit check refuses a personal field name
  as a **key**, never as a value), never the values. One row per save that changed something.
- **The flaky case** (Discovered, E01-T09e builder, `message`): `appointments-book-new-patient.test.ts` ›
  "sent twice at once (anyway: true)" answered `internal` instead of `already_booked` once in a full run
  under load. This task changes the same locks, so it owns it: first read what the failing run's log line
  carries (a code, no value); the working guess is a lock or connection wait past the 5 s limit under
  load, in which case make the wait of the test's two transactions deterministic (a barrier, not a longer
  timeout) and say so; if it is a real race in the booking, fix it and prove it with a test that fails first.
  No expectation is loosened (rule 8).

**Out of scope.** The profile (T03a). Cancelling or moving a visit from the list (E01-T06). A merge of
duplicates (E04-T06). Deleting or anonymising (E07-T05). The consent switches (E02). A history of past edits.

**Acceptance.**
- [ ] A save changes the fields, trims and normalises as create does, writes one `patient.updated` row naming
      the fields changed and never their values, and goes to the profile with a toast (integration for
      the module and the row; component test for the page).
- [ ] A save with nothing changed is refused as `nothing_changed` and writes no row and no `updated_at`
      (integration); the edit form of **every seeded patient**, sent as it is filled in (their phone as the
      clinic writes it), is that refusal, so the phone reads back to the stored number (integration).
- [ ] The audit row of a save names the patient by the stored lower-case id, whether the address and the
      call wrote it in capitals or not (integration, as T03a's).
- [ ] An impossible phone is refused above the button, nothing written; a field the schema settles shows at
      its field (unit, component).
- [ ] Opening the edit page writes one `patient.viewed` row; a patient of the other clinic, an unknown id
      and a non-UUID answer not found on both pages, with no row written (integration as each role).
- [ ] The action as every role and as the other clinic's owner (`action-permissions.test.ts` has its entries).
- [ ] No field of the edit form has an `autocomplete` of its own (unit test).
- [ ] Archived or deceased is refused, nothing written, while a booked, confirmed or arrived visit that has not
      ended is ahead, and the page lists it; with only cancelled, no-show or completed visits, or visits
      ended, or none, it is saved; back to active is always saved (integration).
- [ ] An archive and a booking of that patient at once, in both orders and with concurrent transactions:
      one waits for the other, and no visit ahead holds the chair for a patient who is not active
      (integration, concurrent; the test fails without the `for share`).
- [ ] The flaky case: its cause named in the handoff note, the test deterministic or the race fixed, and
      the case run 20 times in a row green (integration).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers: an edit saved, an archive refused with
      a visit ahead) and `pnpm audit --prod` pass.

---

### E01-T04a · Calendar: the day view

- **Role:** builder · **Risk:** normal (a screen that reads: no table, policy, permission, wrapper
  or login changes) · **Depends on:** E01-T01a, E01-T01b, E00-T04a … E00-T04e (all Done)
- **Read:** `scope` (Calendar) · `design-ref` (demo lines 215–283; logic 1812–1834, 1845–1846,
  2092–2096; status colours 1377–1385; "Provider colours") · `data-model` (sections 1 and 2: opening
  hours, closed days, providers, breaks, appointments) · D-015, D-018, D-019, D-020, D-098, D-108 ·
  the architect section of `handoffs/E01-T04a.md`

**Why.** The calendar is where the front desk lives: before anyone books (E01-T05) or moves
(E01-T06) an appointment, they must see the day. Split from E01-T04 (D-108).

**Do.**
- **The page.** `/calendar` shows one day of the clinic: today in the clinic's zone, or the day its
  address names (`?day=YYYY-MM-DD`; anything else shows today). Previous, Today and Next are links to
  the day before, today and the day after; the address holds the day and nothing else. The title is
  the day, a date of the calendar formatted in UTC (`CLAUDE.md`, Dates and times); the line under it
  counts the day's appointments and its columns (the demo's `calSub`, without "waiting on a reply",
  which needs E02).
- **The read.** A `staffRead` naming `calendar.manage`, read by the page with `forPage`: for that
  day, the providers in `sort_order` (the active ones, and an inactive one with an appointment that
  day, so no appointment is ever hidden), each with its appointments that overlap the day and its
  breaks of that weekday; the clinic's hours that weekday and the day's `closed_days` row; each
  appointment's patient's name. Each table through a new function of its own module; the read puts
  them together, since the patients module already reads scheduling's (module rule 1). No audit
  row: a calendar is a list, not a record view (D-098).
- **The clinic's zone, never the computer's.** The day runs from the clinic's local midnight to the
  next; a block's place and its time come from its local start and end in that zone, so a day of 23
  or 25 hours places each block at its local time. Times through next-intl's formatter (D-015).
- **The grid** (demo lines 245–282, logic 1814–1831): a column per provider, its header the initials
  (first letters of the name's first and last words) in a circle of its tint, the name, and
  `chair · N% booked`; hour labels and half-hour lines; each appointment a block by its local start
  and length, with its time, its patient's name, its title and a tag line: its note when it has one,
  else its status's name, none for confirmed and completed (the demo's rule). By status: booked
  tagged "Booked", confirmed plain, arrived outlined in the provider's strong tint, completed faded,
  cancelled and no-show struck through on red; "No reply yet" needs a sent reminder (D-018) and comes
  with E02-T12. Two blocks of one column that overlap (a cancelled visit rebooked, "book anyway",
  D-020) sit side by side, each readable. Each break of the provider that weekday hatched, with its
  label (D-018). A legend of the statuses under the grid. The grid runs from the clinic's earliest
  opening to its latest closing in the week, in whole hours, widened to any appointment or break of
  the day outside them; 08:00 to 18:00 when the clinic has no hours.
- **Opening hours and % booked** (scope ✏️). Time outside the day's hours is shaded; a closed day (no
  hours that weekday, or a `closed_days` row) is shaded whole and says so, with the closed day's label;
  an appointment on it still shows. A column's % booked: the minutes of its appointments that are not
  cancelled or a no-show, inside the day's hours, over the hours' minutes less the provider's breaks,
  rounded; it may pass 100 when visits overlap; none on a closed day. A pure function, with its tests.
- **Provider colours in the theme:** the four tints of `design-ref` "Provider colours" as formulas
  over a hue set on the element from `providers.color_hue`, such as
  `--color-provider-tint: oklch(0.95 0.03 var(--provider-hue))`, in an `@theme inline` block. In a
  plain `@theme` block the variable is resolved on `:root`, where no hue is set, and gives no colour
  (E00-T04a review). The shade for outside hours is derived from a token the design has, named in
  the note.
- **The day helpers in one place** (D-108): `isCalendarDay`, `dayInZone`, `addDays` and `isoWeekday`
  move from `src/db/seed/seed-day.ts` to `src/lib/calendar-day.ts` with their tests, none dropped; the
  seed imports them from there, and `src/modules/patients/list.ts` drops its own `dayInZone` for it.
  `CLAUDE.md`'s `src/lib/` line names the file.

**Out of scope.** What a click on a block or an empty slot does (E01-T05 and E01-T06 add it, with
their drawers); "New appointment" and the hint "Click an empty slot to book" (E01-T05); the Day / Week
switch (E01-T07). The provider filter, a linked provider's own column, the "now" line and the reading
on use (E01-T04b). "No reply yet" (E02-T12). Drag and drop (later). An index for the day's query
(E07-T08). Adding the calendar to the accessibility check's pages, which hold no E01 screen yet.

**Acceptance.**
- [ ] With the seed (`pnpm db:reset`), the front desk's calendar shows, on each day of the seeded
      week, every Harbour Street appointment of that day in its provider's column, at its local start,
      as long as it lasts, with its status's look, and the lunch breaks hatched; nothing of the other
      clinic (the read's integration test with rows of two clinics; the screenshots).
- [ ] Each block's place and time are its local start and length in the clinic's zone, also on the
      days the clocks change and the day after each: 2026-03-29 and 2026-10-25 in Europe/Skopje,
      2026-03-08 and 2026-11-01 in America/New_York, a zone behind UTC; there an appointment at 23:30
      local is on its own day, not the next (tests that name their zones, whatever the computer's).
- [ ] Two overlapping appointments of one column both show, side by side, and so does a cancelled one
      with the visit rebooked in its place (test).
- [ ] Time outside the day's hours is shaded; a weekday without hours and a `closed_days` date are
      marked closed, the latter with its label (the seed's Monday after the week); an appointment on a
      closed day still shows (test).
- [ ] % booked: 0 with no appointments; a cancelled or no-show visit counts nothing; a visit partly
      outside the hours counts its inside part; a break is not open time; overlapping visits may pass
      100; a closed day shows none (unit tests).
- [ ] Previous, Next and Today go a day back, a day on and to the clinic's today; a `?day=` that is
      not a date of the calendar shows today; the address holds the day alone (test).
- [ ] An inactive provider with an appointment that day has its column; one without has none
      (integration test).
- [ ] The four day helpers are defined once, in `src/lib/calendar-day.ts`, and every test case of
      theirs still runs there (the note lists the moved cases).
- [ ] Visual match with the demo's day view: screenshots of the seeded day beside the demo's in the
      handoff note, and "Try it" steps for the owner.
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T04b · Calendar: the filter, a provider's own column, the "now" line and a fresh day

- **Role:** builder · **Risk:** normal (a screen: the membership's provider, read in the clinic's
  transaction, only picks the columns shown first; no table, policy, permission, wrapper, proxy or
  session change) · **Depends on:** E01-T04a (Done)
- **Read:** `scope` (Navigation and roles; Calendar) · `design-ref` (demo lines 228–232, 273–275;
  logic 2094–2096) · D-049 (the 24-hour clock), D-067, D-091, D-098, D-108 · the architect section of
  `handoffs/E01-T04b.md`

**Why.** A dentist wants their own day, a receptionist the columns they book for, and both a day that
is not stale when they look at it, without a screen that keeps itself signed in (owner, D-108). Split
from E01-T04 (D-108). With two answers of the owner on E01-T04a's day view (2026-10-12): the 24-hour
clock, as D-049 and the demo have it, before booking (E01-T05) adds times to choose; no lunch on a
closed day.

**Do.**
- **The provider filter** (demo lines 228–232, logic 2094): a chip per column of the day, the
  provider's short name (`providers.short_name`) beside a dot of its strong tint, a button whose
  pressed state says whether its column shows; a click turns the column off or on. At least one column
  of the day always shows: its last one on cannot be turned off, and a day on which the choice would
  show none shows all. The choice holds over Previous, Today and Next; it is the page's state, keyed by
  the page's clinic (D-098), so a reload starts again. The line under the title counts the columns
  shown and their appointments.
- **A provider's own column.** A member whose membership is linked to a provider
  (`memberships.provider_id`) opens the calendar on that column alone and can turn the others on; an
  unlinked member opens on all. The link is read by the calendar's read in the clinic's transaction,
  added to what `activeMembership()` returns, not through `clinics_for_user()` (D-091, "Revisit if");
  E01-T10 reads the same.
- **The "now" line** on today (demo lines 273–275): a line with a dot at its start, at the clinic's
  current time in its zone, by the browser's clock, moved each minute by the browser without a request.
  None on any other day, nor while the time is outside the grid.
- **A fresh day when used** (owner, D-108): the page reads its day again when the window regains focus
  or becomes visible, or a pointer, a key or a touch is used on it, at most once every 30 seconds after
  its last read; never on a timer. The filter's choice survives the read. A session that has ended
  sends the next use to the login page.
- **No break on a closed day** (owner, 2026-10-12): a day with a `closed_days` row or without hours
  shows no break; its appointments still show.
- **The 24-hour clock** (D-049; owner, 2026-10-12): every time of day on every page as "09:00" and
  "14:30", the calendar's hour labels as "08:00"; set once, for every page and client component, where
  the request's configuration is (`src/i18n/request.ts`), not at each call. Dates stay as they are
  ("Monday, October 12"). The tests that expect "9:00 AM" expect the 24-hour time instead: the format
  only, no case removed or loosened (agent rule 8; the owner's answer). `CLAUDE.md`'s "Dates and times"
  says so.

**Out of scope.** A refresh while nobody uses the page (D-108: E02 may ask again). The calendar in the
accessibility check and in a journey (E01-T11). Times in messages (E02-T03). Anything E01-T04a leaves
out: a click on a block or a slot (E01-T05, E01-T06), the week view (E01-T07).

**Acceptance.**
- [ ] The chips hide and show their columns, each a button that says whether its column shows; the
      last one on stays on; a day on which the choice would show none shows all; the choice holds over
      Previous, Next and Today; the line under the title counts what shows (tests).
- [ ] The seed's dentist and hygienist open on their own columns and can turn the others on; the owner
      and the front desk open on all (an integration test of the read as each; a test of the page).
- [ ] An appointment changed in the database shows on the next use of the page once 30 seconds have
      passed since its last read, and not on a use before; a page left alone for a minute sends no
      request (an end-to-end check that counts requests, the browser's clock moved by Playwright).
- [ ] With the session ended, the next use of the page shows the login page (end-to-end check).
- [ ] The "now" line is at the clinic's time on today, moves within a minute without a request, and is
      absent on any other day and outside the grid (tests, the browser's clock set, a zone behind UTC
      among them).
- [ ] A closed day, by its `closed_days` row or without hours, shows no break and still shows its
      appointments (test).
- [ ] Every time of day is in the 24-hour clock: the calendar's blocks and hour labels, the patient
      list's next visit, on the server and in the browser; dates unchanged (tests).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T05a · Book an existing patient: the new-appointment drawer

**As built** (Done 2026-10-19, PR #67; D-114): as planned, about 1,350 lines of product code with
comments against 500 estimated, so E01-T05b is split again. Also: a start the clocks skip is refused
(`start_skipped`), and one they repeat is the second, in standard time; a day already past can be
booked (a walk-in entered after the visit), and no message goes out for it (D-114). The double-click
guard covers the corner Close too (the tester's finding 1): a pointer's press on Close within half a
second of the opening is dropped, so Escape and a key on Close always close it, and a pointer on
Close from half a second on. Book sits under the fields, not in the demo's footer bar (owner,
2026-10-19). The text below is the plan as it was.

- **Role:** builder · **Risk:** normal (a screen and the scheduling module's first write, through
  `staffAction`: no change to a wrapper, `StaffForm`, a policy, a permission, a table or a migration)
  · **Depends on:** E01-T04b (Done), E01-T02b (Done)
- **Read:** `scope` (Calendar; New appointment drawer) · `design-ref` (demo lines 237, 1323–1362;
  logic 1619–1621, 1958–1964, 2116–2135; "Layout": the drawers) · `data-model` (`appointments`, "No
  double booking") · D-020, D-093, D-095, D-098, D-108, D-113 · `handoffs/E00-T04e.md` (the tester's
  note 1) · the architect section of `handoffs/E01-T05a.md`

**Why.** Booking is the single most used action and the first thing a receptionist judges (R-09): it
must be fast. This first slice books an existing patient at a free time, end to end; overlaps with
"Book anyway", a click on the grid and a new patient follow in E01-T05b (D-113).

**Do.**
- **`scheduling.createAppointment(tx, booking, now)`** books one appointment in the clinic of the
  transaction: a patient, an active provider and an active treatment type, whose name is its title; a
  start, a local time on a day of the clinic (minutes from the day's local midnight, as the calendar's
  are; the clinic's zone passed in, as `appointmentsOnDay` takes it), and a length in minutes; status
  `booked`, `source` `staff`, `overlap_ok` false, `created_by` the acting user. It refuses, writing
  nothing, a time that overlaps another appointment of the provider that is not cancelled or a no-show,
  one booked with `overlap_ok` too (`overlap`), and a provider or a treatment type that is not active
  or not the clinic's. Two bookings of one provider at once take turns, so the second sees the first.
  With it, the clinic's active treatment types, by name.
- **The booking action** (`calendar.manage`: every member, `scope-v1.md`'s "Calendar, patients,
  booking"), with one `appointment.created` audit row of ids. It refuses a patient who is not active
  (owner, D-113), asked of the patients module. When it is done, its answer brings the calendar's day
  again (Next.js 16's `refresh()`, or `revalidatePath` as `createPatient` does).
- **The drawer** (`Sheet`, demo lines 1323–1362), opened by **New appointment** in the calendar's
  header (demo line 237) at once, from the page's own state, never a navigation: a read on use on its
  way holds a navigation (E01-T04b tester, `speed`). Under its title the day the calendar shows and the
  time chosen ("Monday, October 12 · 10:30–11:00"). The **patient** field, focused first, with up to
  five suggestions from the patient search as one types (a name or a phone, `searchPatients`), each
  with its phone; an archived or deceased patient shows with their label and cannot be picked (owner,
  D-113). The **treatment** chips, buttons pressed or not, none chosen until one is picked, each setting
  the length to its own. **Start** (each quarter hour of the grid; on today the next quarter hour after
  the clinic's now while that is inside the day's hours, else the day's opening, or the grid's start),
  **length** (15, 30, 45, 60, 90 and 120 minutes, and the treatment's own) and **provider** (the active
  ones; first the first column shown), each the browser's own select. **Book** names the time and the
  provider's short name, as the demo's does (logic 2127).
- **After a booking** the drawer closes, a toast names the patient and the time (the demo's, logic
  2134), and the block is on the grid at once, in its provider's column, turned on if the filter had it
  off (logic 2133). A double click on Book books once.
- **The patient search keeps nothing in the browser** (E00-T04d review, `data`, D-095): inside the
  booking form, no `autocomplete` of its own; outside it, `autoComplete="off"`; its words go in the
  search's request body, never in the page's address, and are no field of the booking.
- **Fully usable by keyboard:** the arrow keys move through the suggestions, Enter picks one and never
  sends the form, Escape closes the list, then the drawer; Tab reaches every field and Book.
- **A double click on New appointment leaves the drawer open** (E00-T04e test, `speed`): today the
  second click lands on the overlay, which closes it on a click (Radix acts on the `click` after a
  pointer down outside), so a receptionist who double-clicks "New appointment" sees the drawer flash
  and go. The drawer's and the dialog's content (`src/ui/sheet.tsx`, `dialog.tsx`) ignore a pointer
  down outside them for as long as a double click lasts after they open (half a second, Windows'
  default); after that a click on the overlay closes them, and Escape and the close button always do.

**Out of scope.** E01-T05b's: the overlap warning before Book and "Book anyway", a click on an empty
slot, a new patient. The "text a booking confirmation" tick box (E02-T11, D-045). The open-treatment
hint (it needs treatment plans, E06). A warning for a time outside the hours, in a break or on a
closed day (the grid shades them). A day other than the one the calendar shows (the demo's drawer has
none). A form inside another form's drawer or dialog (E01-T06, D-113). The drawer in the accessibility
check and in a journey (E01-T11).

**Acceptance.**
- [ ] From New appointment, booking an existing patient takes: type part of the name, pick them, pick
      a treatment, Book; start, length and provider come filled in, the treatment sets the length. No
      more required steps (e2e).
- [ ] By keyboard alone, the focus first in the patient field: the arrow keys and Enter pick a
      suggestion, Enter there never sends the form, Tab reaches every field and Book (e2e, three
      browsers).
- [ ] After Book: the drawer closed, the toast, the block on the grid without a reload, in its
      provider's column also when the filter had it off; a double click on Book books one (e2e).
- [ ] The row as stored: the patient, provider and treatment chosen, the treatment's name as title,
      `booked`, `staff`, `overlap_ok` false, `created_by` the user; its start and end at the local time
      chosen in the clinic's zone, on the days the clocks change too (integration, Europe/Skopje and
      America/New_York); one `appointment.created` audit row, ids only (integration).
- [ ] A time that overlaps another visit of the provider (not cancelled or a no-show; one booked with
      `overlap_ok` too) is refused with a message above Book that asks for another time, nothing
      written; of two bookings of the same time at once, one is booked and the other gets that message
      (integration tests; the message in a component test).
- [ ] An archived or deceased patient shows with their label and cannot be picked (component test);
      the action refuses them, an inactive provider or treatment type, and another clinic's patient,
      provider or treatment type, with nothing written (integration).
- [ ] Every role can book: the permission test has the action under `calendar.manage`.
- [ ] The patient search has no `autocomplete` but `off` (unit test); after a search the address
      holds none of its words, and the booking's request none either (tester).
- [ ] A read on use while the drawer is open keeps everything typed and chosen in it (e2e, the
      browser's clock moved).
- [ ] A double click on "New appointment" (80, 150 and 250 ms between the clicks) leaves the drawer
      open in Chromium, Firefox and WebKit; a click on the overlay a second later closes it (tester,
      in a browser).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T05b · Booking: overlaps and "Book anyway", one booking per click, a warning for breaks and hours

**As built** (Done 2026-10-20, PR #70): as planned, about 290 lines of product code with comments, on
the estimate. Also: the booking's answer brings the day again on `already_booked` as well as on an
overlap; the warnings sit in one box in the amber every warning of the app has (the "Needs a call"
panel's), not the demo's orange text (owner, 2026-10-20). Left as known: a drawer left open past
midnight on today's calendar still books its own day but warns of nothing, as the calendar then holds
the next day (a code comment says so). The text below is the plan as it was.

- **Role:** builder · **Risk:** normal (as E01-T05a's: the drawer and the scheduling module's booking,
  through `staffAction`; no change to a wrapper, `StaffForm`, a policy, a permission, a table or a
  migration: `overlap_ok` is migration 0002's) · **Depends on:** E01-T05a (Done)
- **Read:** `scope` (Calendar; New appointment drawer) · `design-ref` (demo line 1350; logic 1963,
  2125) · `data-model` ("No double booking") · D-020, D-098, D-108, D-113, D-114 · the architect
  section of `handoffs/E01-T05b.md`

**Why.** Clinics squeeze in emergencies, so staff book over another visit on purpose (D-020): the
drawer says so before Book, instead of refusing after it. A visit booked anyway is no longer held by
the database's constraint, so there one click must book once, or E02 reminds the patient of each
copy. And a time in a break, outside the hours or on a closed day is more often a wrong pick than a
choice: one line says so, before a reminder goes out for it (owner, 2026-10-19). Split from E01-T05
(D-113), then again (D-114).

**Do.**
- **The overlap warning before Book** (demo line 1350, logic 1963, 2125): while start, length and
  provider overlap another visit of that provider on the day shown that holds the chair (not
  cancelled or a no-show; one booked anyway too), the drawer names each, its patient and its time,
  above Book, and Book becomes **Book anyway**, still naming the time and the provider. It reads the
  day the calendar holds now (a read on use and a booking's answer bring it up to date), not the one
  read when the drawer opened; nothing typed or chosen changes with it (D-108).
- **Book anyway** books it with `overlap_ok` (D-020): the action takes the person's "anyway", a field
  of the form sent only while the warning shows, and `scheduling.createAppointment` then stores
  `overlap_ok` true when the time does overlap as it is written, else an ordinary booking, which the
  constraint guards. Without "anyway" an overlap is refused as in E01-T05a. An overlap the drawer did
  not show (a visit booked since the day was read) is refused so, and the answer brings the day
  again, so the warning then names that visit and Book anyway is one press away.
- **One booking per click** (E01-T01a tester note 1 and E00-T03 tester note 3, `message`): a booking
  of the same patient with the same provider at the same start as a visit that holds the chair is
  refused (`already_booked`, its text above Book), with or without "anyway", nothing written. It is
  checked under the provider's row lock, as the overlap is, so two at once take turns: a double click
  on Book anyway, or the same booking sent twice, keeps one row, and E02 reminds the patient once.
  The wrappers do not make an action idempotent.
- **A warning for a break, the hours or a closed day** (owner, 2026-10-19; the demo warns for lunch,
  logic 1963): while the time overlaps a break of the provider, runs outside the day's opening hours
  in part, or falls on a day the clinic is closed (a closed day, with its label, or a weekday without
  hours), the drawer says which, in the same place above Book, a line each. Book stays Book and books
  it: nothing is refused for it.

**Out of scope.** A click on an empty slot, and a double click in the drawer (E01-T05c); a new
patient (E01-T05d). The drawer kept open while Book's request is on its way (E01-T06, D-114). The
confirmation tick box (E02-T11).

**Acceptance.**
- [ ] An overlap shows the warning with the other visit's patient and time, and Book anyway; Book
      anyway books it with `overlap_ok` true; one that reaches the server after the other visit was
      cancelled is booked with `overlap_ok` false (component and integration tests).
- [ ] Without "anyway" an overlap is still refused (E01-T05a's cases stand). A visit booked by
      someone else after the day was read: Book is refused, then the warning names that visit
      without a reload, and Book anyway books it (integration; e2e).
- [ ] A double click on Book anyway books one appointment (e2e); the same booking sent twice, and
      twice at once, with or without "anyway", keeps one row, and the other gets `already_booked`
      with nothing written (integration).
- [ ] The warning for a break, a time partly outside the hours, a closed day and a weekday without
      hours, each named; none inside the hours; Book books each (component test; one case e2e).
- [ ] The warning and Book's label follow start, length and provider as they change; a read on use
      while it shows keeps everything typed and chosen (component; e2e, the browser's clock moved).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T05c · Booking: a click on an empty slot, and a double click's second press changes nothing

- **Role:** builder · **Risk:** normal (a screen, and `src/ui/`'s drawer and dialog, as E01-T05a's
  guard; no action, wrapper, `StaffForm`, policy, table or migration) · **Depends on:** E01-T05b
  (Done)
- **Read:** `scope` (Calendar) · `design-ref` (demo line 260; logic 1819) · D-108, D-113, D-114 ·
  `handoffs/E01-T05a.md` (the tester's Discovered line 2; fix round 2's two Discovered lines) · the
  architect section of `handoffs/E01-T05c.md`

**Why.** The grid is where a receptionist sees a free time, and a click there is the quickest way to
book it (demo logic 1819). A double click is a desk habit on a calendar, and its second press lands
in the drawer the first one opened: today it takes the focus out of the patient field, and in
E01-T06's drawer it could press a status button (a no-show marked by mistake). Split from E01-T05b
(D-114).

**Do.**
- **A click on an empty slot** of a column (demo line 260, logic 1819) opens the booking drawer with
  that column's provider and the quarter hour the pointer is in, counted from the grid's top as the
  demo counts it (the grid's last quarter at its foot; always one the start select offers), on the
  day shown; a shaded time too, where E01-T05b's warning says why. It opens at once, from the
  calendar's state, never a navigation, as New appointment does: the drawer's choices are read when
  it opens (D-108), with the slot's start and provider in place of the first ones. A click on a block
  (an appointment, E01-T06's; a break) opens nothing, and nor does a click on the column of an
  inactive provider, shown for a visit it holds: no booking takes them (E01-T05a). The click is the
  pointer's, with the demo's `copy` cursor; the keyboard's and a screen reader's way stays New
  appointment.
- **A double click's second press changes nothing** (E01-T05a, fix round 2's Discovered lines:
  `speed`, the focus; `message`, E01-T06's buttons): for half a second after the drawer or the dialog
  opens, a pointer's press anywhere in it (a field, a chip, a select, Book) is dropped and moves no
  focus, wherever its opener sat (New appointment, an empty slot, E01-T06's block); the first field
  keeps the focus. Escape and keys always work, and a pointer from half a second on. In `src/ui/`,
  where E01-T05a's guard is, so E01-T06's drawer and dialog get it.
- **A double click on Book opens no second drawer** (E01-T05a tester, `speed`): the booking's answer
  can close the drawer before the second click, which then lands on the grid; a click on the grid
  within half a second of the drawer closing opens nothing.

**Out of scope.** A drag across slots to set the length (the demo has none). A block's click
(E01-T06). The week view's click (E01-T07). The closed days' Remove (E01-T08d, D-115).

**Acceptance.**
- [ ] A click on an empty slot opens the drawer with that column's provider and the quarter hour
      under the pointer, the grid's first and last quarter and a shaded time included; a click on a
      block (a visit, a break) opens nothing (e2e, three browsers; unit for the quarter hour); nor
      does a click on an inactive provider's column (component test).
- [ ] A double click (80, 150 and 250 ms between the clicks) on an empty slot and on New appointment,
      its second press on a chip, a select or Book: the drawer open, nothing chosen or sent, the
      focus in the patient field; Escape then closes it, and a press from half a second on picks as
      before (e2e, three browsers). The dialog drops such a press too (unit).
- [ ] A double click on Book: one booking, the drawer closed and not opened again (e2e).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T05d · Booking: a new patient in one go

- **Role:** builder · **Risk:** normal (as E01-T05a's and E01-T05b's: the booking action and the
  drawer; the patient is written through `patients.create`, E01-T02b, with its own audit row in the
  same transaction; no wrapper, `StaffForm`, permission, policy or table changes) · **Depends on:**
  E01-T05b, E01-T05c (both Done)
- **Read:** `scope` (New appointment drawer) · `design-ref` (demo lines 1333–1336; logic 2120, 2131) ·
  `test-strategy` (Duplicates, retries, states: the same booking sent twice) · D-033, D-095, D-097,
  D-098, D-113, D-114 · `handoffs/E01-T02b.md` (the patient form) · the architect section of
  `handoffs/E01-T05d.md`

**Why.** A caller who is not a patient yet is booked in the same go (`scope-v1.md`, quick add):
today the desk adds them on the patients page, then comes back to book. Split from E01-T05b (D-114).
About 280 lines of product code with comments, sized from E01-T05b and E01-T05c.

**Do.**
- **"Add “…” as new patient"** as the suggestion list's last option (demo line 1335, logic 2120:
  shown once three characters are typed and no patient is picked, whether the search found anyone or
  not), by pointer and by keyboard: the arrow keys reach it as an option and Enter takes it, as a
  suggestion. It turns the patient field into first name, last name, phone and email, fields of the
  booking form, not a form of its own (D-113), the focus in the first one; a button (`type="button"`)
  goes back to the search, the typed text in it again.
- **What was typed fills the fields:** words split at spaces, the last one the last name and the rest
  the first name (one word: the first name); a text of only digits, spaces and `+ - ( )` (a phone
  searched for) goes to the phone field, the names empty. A pure function, unit-tested.
- Without a phone and an email the drawer says, in one line under them, that no reminder can reach
  the patient, and Book still books (`scope-v1.md`: allowed, flagged).
- **One transaction:** the booking action takes either the picked patient's id or the new patient's
  fields, never both (its schema; the new patient's names, phone and email checked as the
  new-patient page's are, each shown at its field). For a new patient the handler first asks
  `can(…, 'patients.manage')` as the pages do (every role has it today, `permissions.ts`; refused as
  a code of its own, a review check), then writes the patient through `patients.create` (the phone
  read with the clinic's country, `phone_impossible` above Book with the new-patient page's text,
  D-098; the language the new-patient page starts on, the message file's first), then books it: a
  refused booking writes no patient (a refusal rolls the handler back, `refuse()`). Two audit rows of
  ids: `patient.created`, which the handler writes through `audit.record` (actor `user`, the member's
  user id, the action's `now`; no metadata, as the new-patient page's), and the wrapper's
  `appointment.created`.
- **The same booking sent twice books one patient once** (`test-strategy.md`, Duplicates; `message`:
  two patients with one phone get two reminders). `already_booked` matches the patient's id, which a
  second send of a new patient would make anew, and with "anyway" book again. So the drawer makes the
  new patient's id (`newId()`, `src/lib/ids.ts`) once per opening and sends it; `patients.create`
  takes it (optional: E01-T02b's page and E04's import leave it out) and writes nothing when a
  patient by that id exists (`ON CONFLICT (id) DO NOTHING`, which waits for a send at the same moment
  to commit), saying so. The handler then writes no `patient.created` and books that patient as a
  picked one, its status checked (`patient_not_bookable` for an id of no active patient of the
  clinic): the same booking again is `already_booked`.
- The new patient's words go in the booking's request body, never the page's address, and no field
  sets an `autocomplete` of its own (D-095).

**Out of scope.** A likely-duplicate warning in the drawer: the suggestions list the name's matches
first (E01-T02b's page keeps its own). The date of birth, the guardian and the notes (the profile,
E01-T03). The language: the new-patient page's first, changed on the profile (E01-T03).

**Acceptance.**
- [ ] A new patient is added and booked in one go, the names from the words typed; one
      `patient.created` and one `appointment.created` row, ids only (integration; e2e, three
      browsers).
- [ ] "Add “…” as new patient" shows from the third character, with or without suggestions, is
      reached by the arrow keys and taken by Enter; back to the search brings the typed text back
      (component). Typed words split into the names, a phone into the phone field (unit).
- [ ] Without a phone and an email it books, and the drawer says no reminder can reach the patient
      (component; integration).
- [ ] An impossible phone is refused above Book with nothing written; an email that is no email is
      shown at its field; a refused booking (an overlap without "anyway") writes no patient and no
      audit row (integration).
- [ ] The same booking with a new patient sent twice, and twice at once, with and without "anyway":
      one patient, one appointment, one `patient.created`; the other refused as `already_booked`
      (integration).
- [ ] No field of the new patient has an `autocomplete` of its own (unit); their words are in the
      request's body and in no address (tester).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T06 · Appointment drawer: details, move, status changes

**Split** (D-122): the task came to far more than one session (the state machine and its writes, the drawer,
the guards of drawers and dialogs, the move, two corrections to the profile and the booking drawer). Five
tasks, in this order: **E01-T06a** the state machine and the status changes (no screen) → **E01-T06b** the
drawer with its status buttons → **E01-T06e** the cancel dialog and the guards of drawers and dialogs
(T06b split again, D-123) → **E01-T06c** moving a visit, the module and the action → **E01-T06f** the drawer's
move form (T06c split, D-124) → **E01-T06g** Restore in the drawer (T06f split, D-125) → **E01-T06d** a visit under
way on the profile and the list → **E01-T06h** "Book next visit" with a Day field (T06d split, D-126). The criteria of the old task are spread over them; each
is in exactly one.

---

### E01-T06a · Appointment status: the state machine and its changes

**Done** (merged by the owner, PR #94, 2026-10-29). Split from E01-T06 and refined by the architect when E01-T03b was Done (D-122; checked against `main` at `ff88320`).

- **Role:** builder · **Risk:** normal (no area of `test-strategy.md`'s second-review table: no migration,
  wrapper, planner, link, consent or adapter changes; the board said critical while the task was an outline,
  and the definition in `workflow.md` is the table) · **Depends on:** E01-T05d (Done: the booking and its
  overlap rule)
- **Read:** `scope` (Appointment drawer) · `data-model` (Appointment state machine; No double booking) ·
  D-018, D-020, D-113, D-114, D-122 · `test-strategy` (Duplicates, retries, states) ·
  `src/modules/scheduling/booking.ts` (the rule to share) · `handoffs/E01-T05b.md` (the architect's section:
  `overlap_ok` means "booked over another visit")

**Why.** Status changes drive messages later: a visit marked wrong is a reminder to the wrong person, or none.
One pure function decides every change; nothing else may write `appointments.status`.

**Do.**
- **`nextAppointmentStatus(current, action, actor, facts)`**, pure, in `src/modules/scheduling/status-machine.ts`:
  the state machine of `data-model.md`, exactly. Actions: `confirm`, `arrive`, `complete`, `no_show`, `cancel`,
  `undo_arrival`, `undo_completion`, `restore`. Actors: `staff`, `patient` (E02-T09 calls it; no action in
  this task does). Facts: `startsAt <= now` (no-show only after the start), `confirmedAt` set (an undone
  arrival returns to `confirmed` if it was confirmed, else `booked`), `sameDay` and `aftercareSent` (undoing a
  completion; `aftercareSent` is `false` until E06 and the caller says so in a comment), `beforeCutoff` (the
  patient's cancel). Answers `{ ok: true, to }` or `{ ok: false, code }` with `not_allowed` or `too_early`.
  A patient may only `confirm` and `cancel`, and cancel only `beforeCutoff`.
- **`scheduling.changeAppointmentStatus(tx, change, now, emit)`**: reads the appointment (not found for another
  clinic's: Row-Level Security), for `restore` asks `patientIsActive(patientId)`, a function the action passes
  (as `patients.update` takes `hasVisitAhead`, E01-T03b: `scheduling` imports nothing; the action's function
  is `patients.patientStatus`, which takes the **patient's row `for share`**) and refuses a patient who is
  not active (`patient_not_bookable`: a restored visit holds the chair, D-113/D-114), then locks the
  appointment `for update`, then for `restore` the **provider's row `for update`**. Lock order: patient,
  appointment, provider; booking takes patient, provider and never locks an existing appointment, so no
  cycle. The row is read again under its lock. It writes: `confirm` sets `confirmed_at` = now and
  `confirmed_via` = `staff`; `complete` sets `completed_at`; `cancel` sets `cancelled_at`, `cancelled_by`
  (`staff` or `patient`: who cancelled, which the dialog of E01-T06b asks) and `cancel_reason` (trimmed, at
  most 200 characters, empty as null; **never in an audit row or a log**); `restore` clears the three cancel
  columns and `confirmed_at`/`confirmed_via`, sets `booked`; `undo_arrival` and `undo_completion` clear
  `completed_at`; `updated_at` = `now` always.
- **`restore` re-checks the chair** (acceptance of the old task): the provider must be active
  (`provider_not_bookable`), the same patient may not already hold the same provider at the same start
  (`already_booked`), and a clash with another visit that holds the chair is `overlap` unless `anyway`, which
  sets `overlap_ok` exactly when a clash exists as the row is written (the booking's rule). The overlap and
  same-visit queries move out of `booking.ts` into one shared place in `scheduling` (`chair.ts`); the booking
  uses them unchanged, its tests untouched.
- **The event hook.** `emit(tx, event)` is called once per successful change, inside the transaction, after
  the write, with `{ appointmentId, from, to, at }` (ids and statuses only). Its default, `appointmentChanged`
  in `src/modules/scheduling/events.ts`, does nothing; E02-T06 gives it a body that writes the planner's job
  in the same transaction. A refused change calls nothing.
- **The action** `changeAppointmentStatus` in `src/app/(staff)/calendar/appointment-actions.ts` (`'use server'`),
  a `staffAction` with `calendar.manage` (every member). Input: `appointmentId` (`z.uuid()` lower-cased by a
  transform, no throw: it is the audit `entityId`, E01-T03a, E01-T12), `action`, and for `cancel`
  `cancelledBy` and `reason`, for `restore` `anyway`. One audit row, `appointment.status_changed`, metadata
  `{ fromStatus, toStatus }` (statuses, no reason; not `from` and `to`, which the audit log refuses as personal
  field names, `personal-fields.ts`). Refusals returned with `refuse()`: `not_found`, `not_allowed`,
  `too_early`, `overlap`, `already_booked`, `provider_not_bookable`, `patient_not_bookable`. After a change:
  `refresh()` and `revalidatePath('/patients')`, as `bookAppointment` does (the patient list's next visit has
  changed); an `overlap` or `already_booked` refusal refreshes too (the visit that blocks it is new to the
  caller). Never `redirect()`.
- Entries in `action-permissions.test.ts` (every role, the other clinic's owner).

**Out of scope.** Every screen (E01-T06b). Moving a visit (E01-T06c). The patient's own cancel and confirm
(E02-T09 calls the function; its cut-off is the clinic's setting). Messages: the hook is a no-op.

**Acceptance.**
- [ ] A table-driven unit test covers every status × action × actor × fact: each pair of the machine's table
      is allowed, every other is `not_allowed` (and a `no_show` before the start is `too_early`).
- [ ] No-show cannot be set before the visit's start; at the start exactly it can (integration, with `now`).
- [ ] Every change the table allows writes the columns above and one `appointment.status_changed` row with
      old and new status and no reason (integration, as each role); a cancel with a reason keeps it in the
      row and out of the audit row and the log (test reads both).
- [ ] The hook fires exactly once per successful change and not for a refusal or a change refused after the
      write began (integration, a spy passed as `emit`).
- [ ] Restoring re-checks the chair: an overlap is refused as `overlap`; with `anyway` it is restored with
      `overlap_ok`; a visit the clash of which has gone is restored with `overlap_ok` false; the same visit
      booked again is `already_booked`; an inactive provider or an archived patient is refused (integration).
- [ ] Two changes of one visit at once (a cancel and an arrive, two cancels): one wins, the other is
      `not_allowed`, one audit row, the hook once (integration, concurrent).
- [ ] The other clinic's appointment is `not_found` for every action (tenant isolation).
- [ ] `booking.ts`'s tests still pass unchanged after the shared queries move.
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers: nothing changes) and `pnpm audit --prod` pass.

---

### E01-T06b · The appointment drawer: details and status buttons

**Done** (merged by the owner, PR #96, 2026-10-30; split from E01-T06, D-122; split again, D-123; refined by the architect when E01-T06a was Done, 2026-10-29, checked against `main` at `2550792`). The cancel dialog went to E01-T06e: it is the first form inside a drawer, and the two guards of drawers and dialogs come with it.

- **Role:** builder · **Risk:** normal (no area of `test-strategy.md`'s second-review table: no migration, wrapper, planner, link or consent change; the action and its permission exist since E01-T06a) · **Depends on:** E01-T06a (Done), E01-T05c (Done: the guard against a double click's second press), E01-T05d (Done)
- **Read:** `scope` (Appointment drawer) · `design-ref` (demo lines 1197–1258; logic 1937–1957) · `data-model` (Appointment state machine) · `src/modules/scheduling/status-machine.ts`, `status-change.ts` (E01-T06a) · `src/app/(staff)/settings/providers.tsx` (Make inactive: a `StaffForm` of its own with the id hidden) · D-098, D-108, D-122, D-123

**Why.** The desk marks a patient in the chair, done or no-show from the calendar, all day. A wrong press on a block must change nothing, and a button that the state machine would refuse must not be there: a visit marked wrong is a reminder to the wrong person, later.

**Do.**
- **The buttons are computed once, in the module.** `scheduling.appointmentsOnDay(tx, day, timeZone, now)` takes `now` and gives each appointment `actions: StatusAction[]`: the actions `nextAppointmentStatus` allows for a **staff** actor on that visit at `now` (so `no_show` appears once `startsAt <= now`, `undo_completion` only on the clinic's day of the completion, `confirm` only on a booked visit). It selects `confirmed_at` and `completed_at` for this and does not return them. The facts (`started`, `confirmed`, `sameDay`, `aftercareSent`, `beforeCutoff`) are built in **one function** that `changeAppointmentStatus` (`status-change.ts`, now inline) uses too, so the buttons and the change cannot drift apart. The client never imports the module. The calendar's read (`read-day.ts`) passes `now`; `AppointmentBlock` (`day.ts`) gains `patientId` and `actions`. `restore` and `cancel` are in the list when allowed; this task's drawer shows neither (below).
- **A block opens the drawer.** The block's text is wrapped in a `type="button"` that fills it (the key and the pointer both work; its name is the time, the patient, the title and the status; a break opens nothing; a click on a block does not reach the empty-slot layer behind it, E01-T05c). The state is the opened visit's **id** in `CalendarScreen`; the drawer looks the visit up in the day it is shown (any column, filtered or not), so a read on use updates it and a visit gone from the day closes it (D-108, D-098: the grid already shows the patient, no record view). The drawer is `appointment-drawer.tsx` next to `new-appointment.tsx`, 420 px. Header (demo lines 1197–1201): the patient's name in the serif title, under it the treatment (`title`), the day and time in the clinic's zone (24-hour, `useFormatter`), the provider's name and chair (from the column); the status pill in the grid's colours (export the grid's maps; no new colours).
- **Update status** (demo line 1212): the buttons for the actions the visit has, in this order and with these texts (the builder may adjust a text, in `en.json`): **In the chair** (`arrive`), **Done** (`complete`), **No-show** (`no_show`), **Confirm** (`confirm`; a booked visit, a phone call), **Undo in the chair** (`undo_arrival`), **Undo done** (`undo_completion`). **Cancel and Restore are not shown here** (T06e, T06c). Each is a `StaffForm` of its own with `appointmentId` and `action` hidden and one submit button, as Settings' Make inactive is (no `StaffForm` change); its `doneMessage` says what happened ("Marked in the chair."); `refusals` give a text to `not_allowed` ("This visit was changed meanwhile. Look at it again."), `too_early` ("A no-show can be marked once the visit has started."), and `not_found` ("This visit is no longer there."). A drawer with no button (a completed visit of another day, a cancelled or no-show one) shows a muted line instead, no empty heading. After a change the drawer stays open on the visit, which the action's `refresh()` has changed: the pill and the buttons follow the day's data at once, and the grid behind it too.
- **Patient profile** is a link to `/patients/[id]` at the foot (demo line 1255), `prefetch={false}` (a prefetch is a `patient.viewed` row, E01-T03a). **Nothing else**: no message timeline, aftercare box, treatment plan, "start visit", Book next visit (T06d) or Time and Chair selects (T06c).
- The booking drawer is left as it is (T06e touches it).

**Out of scope.** Cancel and its dialog, the two guards of drawers and dialogs, the booking drawer's Enter fix (E01-T06e). Moving and restoring (E01-T06c). Book next visit and "In the chair now" on the profile and the list (E01-T06d). The messages timeline, aftercare box, treatment plan, "start visit".

**Acceptance.**
- [ ] The buttons are exactly the changes the module allows: for every status, a visit before its start, at its start and after it, a completion today and on an earlier day of the clinic's zone (Skopje and New York, a 23- and a 25-hour day), `appointmentsOnDay`'s `actions` is the set of actions `changeAppointmentStatus` accepts for a staff actor on a copy of that visit (`restore` judged by the table alone: its chair re-check is T06c's) (integration; a minute).
- [ ] The facts are one function: `changeAppointmentStatus` and `appointmentsOnDay` both call it (a unit test that fails if a fact is changed in one place only, or a review check named in the handoff note).
- [ ] A click or Enter on a block opens the drawer with the patient's name, the treatment, the day and time (24-hour) in the clinic's zone, the provider, the status pill; a break block, an empty slot and the New appointment button behave as before (component tests; e2e in one browser).
- [ ] Each of the six transitions works from the drawer and shows on the grid and in the drawer at once, and a disallowed one has no button: In the chair, Back out of it (Undo in the chair), Done, Undo done, No-show on a visit already started (book one in the past in the same spec: a walk-in is allowed, D-114), Confirm (e2e, one spec per browser in three browsers, about a minute each; a component test for the buttons by status).
- [ ] A refusal (`not_allowed`, `too_early`, `not_found`) shows its text above the button and the drawer stays open; a visit that leaves the shown day (the day read again without it) closes the drawer (component tests, the answer held).
- [ ] A double click on a block (80, 150 and 250 ms between the clicks), whose second press lands on a status button: the drawer open and no status changed (e2e, three browsers).
- [ ] Opening the drawer writes no `patient.viewed` row; a click on Patient profile opens `/patients/[id]` and writes one (integration or e2e count of `audit_log`).
- [ ] The drawer opens from the keyboard (Tab to the block, Enter), is named for a screen reader, Escape closes it and the focus goes back to the block that opened it (not to the page's top; Radix does this for its own Trigger only, so the drawer's `onCloseAutoFocus` puts it back, WebKit and Firefox on a Mac do not focus a clicked button); the accessibility check passes with the drawer open (E01-T11 repeats it for the whole journey).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T06c · Moving a visit: the module function and the action

**Done** (merged by the owner, PR #100, 2026-10-30; split from E01-T06, D-122; split again, D-124: the drawer's move form and Restore are E01-T06f, then E01-T06g, D-125; refined by the architect when E01-T06e was Done, 2026-10-30, checked against `main` at `098da9c`). As built: about 330 lines of product code against 230 (comments and the six test builders), `move.ts`, `movable.ts`, `local-time.ts`, `exceptId` in `chair.ts`, the action in `appointment-actions.ts`, 49 integration cases and 11 of the tester's; no fix round, no finding of the reviewer or the tester. About 230 lines of product code (the module's move ~110, the start's moments shared with the booking ~25, the chair checks' `exceptId` ~10, the action ~75, `movable` ~10); no screen, as E01-T06a. E01-T06a came to 530 lines against 400: watch the count.

- **Role:** builder · **Risk:** normal (no area of `test-strategy.md`'s second-review table: no migration, policy, permission, wrapper, planner, link, consent or adapter change; E02's planner reads the hook later) · **Depends on:** E01-T06a (Done), E01-T05b (Done), E01-T06e (Done)
- **Read:** `scope` (Appointment drawer) · `data-model` ("No double booking") · `handoffs/E01-T06a.md` (the architect's and the builder's sections) · `src/modules/scheduling/booking.ts`, `chair.ts`, `status-change.ts`, `events.ts`, `appointments.ts` · `src/app/(staff)/calendar/appointment-actions.ts`, `day.ts` · D-020, D-113, D-114, D-122, D-124

**Why.** A visit that has to move keeps its place in the day's plan only if the move re-checks the chair as a booking does; a moved visit that kept "confirmed" would show a yes the patient gave for another time, and a reminder planned for the old time would go to a patient who was told another one.

**Do.**
- **The start's moments, once.** `createAppointment` makes its `starts_at` and `ends_at` in SQL from the day, the start in minutes and the zone, and refuses a local time the clocks skip (`start_skipped`). The move needs the same: pull those few lines into one function of the module (a new file, `local-time.ts`) that both call. The booking's behaviour and tests do not change (agent rule 8: none of its expectations moves).
- **The chair checks leave one visit out.** `sameVisitHoldsChair` and `chairClashes` (`chair.ts`) find any visit that holds the chair, **the moved visit itself included**: moving 09:00 to 09:15 with the same provider would overlap its own old place and be refused `overlap`, or `already_booked` for its own patient. Both take an optional `exceptId`; the booking and the restore pass none, so their behaviour is as it is.
- **`scheduling.moveAppointment(tx, move, now, emit)`** with `move` = `{ appointmentId, providerId, day, startMinute, timeZone, anyway, patientIsActive }`:
  - A **booked or confirmed** visit moves; any other status is `not_movable` (an arrived visit is in the chair, a cancelled or no-show one is restored, T06f). One exported function says which statuses move (`movable(status)`), used here and by `appointmentsOnDay`, so the drawer never works it out (D-123).
  - To another provider, day and/or start; the **length stays**, in real time (the new end is the new start plus the old end minus the old start).
  - Locks, in the restore's order: the patient's row `for share` (the caller's `patientIsActive`: a moved visit holds the chair at a new time, so only an active patient's is moved, D-113; `patient_not_bookable`), then the appointment `for update` (read again under the lock, so two moves of one visit take turns and the second sees the first's time), then the old and the new provider's rows `for update` **in id order** (D-122; the same order for every writer). A provider that is not active, or not the clinic's, is `provider_not_bookable`.
  - Refuses as the booking does, nothing written: `start_skipped`; `already_booked` (the patient has another visit with the new provider at that start that holds the chair); `overlap` without `anyway`; with `anyway`, `overlap_ok` is set **exactly** over a real clash as the row is written (a move that no longer clashes clears it; one that did clash and now does not, too). A move to the same provider and the same start is `nothing_changed` (checked after the lock, with the day and start turned into a moment in SQL, as the booking's are).
  - Writes `provider_id`, `starts_at`, `ends_at`, `status` = `booked`, `confirmed_at` and `confirmed_via` = null (the patient confirmed the old time; D-122, "Revisit if" there), `overlap_ok`, `updated_at` = `now`; the title, the treatment and the patient stay.
  - **The hook** (`events.ts`) fires once, after the write, in the same transaction, with the statuses before and after: `AppointmentChanged` gets an optional `moved?: boolean` (true for a move; absent for a status change, so T06a's tests are untouched). A booked visit moved has `from` = `to` = `booked`: E02-T06 (reacts to "moved", cancels what is planned for the old time and plans for the new one) reads the row on any event; its Do says so. A refusal calls nothing.
  - `AppointmentOnDay` (`appointments.ts`) gets `movable: boolean`, from the same function, and the calendar's block (`day.ts`, the mapping that passes `actions` on) carries it. No screen reads it yet (T06f).
- **The action** `moveAppointment`, in `appointment-actions.ts` (`calendar.manage`: every member): input `appointmentId` (lower-cased, as that file does), `providerId` (a uuid), `day` (`isShownDay`), `start` (`HH:MM`, read by `minutesOfStart`; a bad one is `invalid_input` at its field) and `anyway` (a hidden field, as the booking's). The handler reads the clinic's zone (`clinicPlace`) and passes `patients.patientStatus` as `patientIsActive` (as the restore does). Audit: `appointment.moved`, entity the appointment, metadata `{ fromStatus, toStatus, fields }` where `fields` are the names that changed (`provider`, `day`, `start`), no value (D-122 wrote `from` and `to`; the audit log refuses those two names as personal fields, `src/lib/personal-fields.ts`, as T06a found). It refreshes the day (`refresh()`) when done and when refused `overlap` or `already_booked` (the visit that blocks it is new to the caller, as the booking does), and revalidates `/patients` (a next visit changed). Answers `{ day, providerId }` (the new ones). Never `redirect()`.
**Out of scope.** The drawer's move form, the warnings for another day, Restore in the drawer (E01-T06f). Book next visit (E01-T06d). A move of the length (the form has none). Dragging a block (not in v1). The planner's reaction to the hook (E02-T06).

**Acceptance.** Integration tests against PostgreSQL, the module and the action; no new e2e case (no screen), the existing ones stay green.
- [ ] A booked and a confirmed visit move to another start, another provider, another day, and to a start that overlaps its own old place (09:00 to 09:15, same provider) with no `overlap` and no `already_booked`; the length is kept, also across a day the clocks change (Europe/Skopje and America/New_York, as `booking.test.ts` does).
- [ ] A moved confirmed visit is `booked` with no `confirmed_at` and `confirmed_via`; a moved booked one is `booked` still; the title, treatment, patient and `created_by` are as before; `updated_at` is `now`.
- [ ] A move onto another visit of the provider is `overlap`, nothing written; with `anyway` it moves with `overlap_ok` true; with `anyway` over no clash `overlap_ok` is false; moving a visit that was booked anyway to a free place clears it. Back to back is no overlap.
- [ ] `not_found` (another clinic's visit, as another clinic's owner), `not_movable` for arrived, completed, cancelled and no-show, `provider_not_bookable` (inactive, other clinic's), `patient_not_bookable` (archived), `start_skipped`, `nothing_changed`, `already_booked` (the same patient, the new provider, that start): each writes nothing and calls no hook.
- [ ] The hook once per move, with `moved` true and the statuses; the audit row once per move with `fromStatus`, `toStatus` and `fields` and no patient, time or provider id; none on a refusal (`audit` count).
- [ ] Two moves of one visit at once: one moves, the other is judged against the first's result; two visits moved into one provider's slot at once: one moves, the other is `overlap`; a move and a booking of the same slot at once: one of them (integration, as `booking.test.ts` races two bookings).
- [ ] Every action × every role in `src/app/action-permissions.test.ts`, as the others: all four members may, a signed-out caller and a stale clinic id are refused.
- [ ] `appointmentsOnDay` gives `movable` true for booked and confirmed only, from the same function as the move (unit).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T06f · The drawer's move form

**Done** (merged by the owner, PR #102, 2026-11-03; about 420 lines against 320; one fix round (the browser check of a provider made inactive meanwhile); no finding of the tester; the owner tried it, all fine; split from E01-T06c, D-124; Restore split off as E01-T06g, D-125; refined by the architect when E01-T06c was Done, 2026-10-30, checked against `main` at `db630bc`). The estimate was about 320 lines of product code with the texts (the move form ~170, the other day's warnings ~60, `bookingWarnings` leaving one visit out ~10, the warning box moved out of `new-appointment.tsx` into a file of its own ~0 net, the drawer's and the screen's wiring ~30, texts ~50). E01-T06a, T06b, T06c and T06e came to 1.3 to 3 times their estimate, so a builder who passes about 450 stops and writes it in the note.

- **Role:** builder · **Risk:** normal (screen code over an action that exists; no area of `test-strategy.md`'s second-review table) · **Depends on:** E01-T06c (Done: the action and `movable`), E01-T06e (Done: the drawer's guards), E01-T05b (Done: the warning box)
- **Read:** `scope` (Appointment drawer; New appointment drawer's warnings) · `design-ref` (demo lines 1197–1210, the drawer's time and provider selects; logic 1937–1957) · `handoffs/E01-T06c.md` (the builder's section: the answer, the refusals, the order of checks) · `src/app/(staff)/calendar/new-appointment.tsx` (`BookingForm`, `BookingWarning`), `booking-warnings.ts`, `booking-choices.ts`, `appointment-drawer.tsx`, `calendar-screen.tsx`, `read-on-use.ts` (`readAgain`), `actions.ts` (`readCalendarDay`), `appointment-actions.ts` (`moveAppointment`) · `src/app/(staff)/settings/closed-days.tsx` (a date field) · D-020, D-114, D-122, D-124, D-125

**Why.** The desk moves a visit all day: a patient rings to come an hour later, to see the other dentist, or on Thursday instead. A move with no warning box would book into a break or a closed day without a word, and the booking drawer already says so.

**Do.**
- **The move form in the drawer** for a visit with `movable`: a date (the browser's date field, as Settings' closed days), a time (a select of the quarter hours of the day's grid, as the booking drawer's, `booking-choices.ts`) and a provider (a select of the active providers, as the booking's), each starting on the visit's own; a **Move** button under the fields and the warning box above it (an overlap with **Move anyway**, a break, hours outside, a closed day), the booking's own. Its place in the drawer is the builder's, between the visit's details and "Update status" (the demo has the two selects at the top). A `StaffForm` calling `moveAppointment` with the visit and `anyway` as hidden fields (`anyway` only while the overlap shows, as the booking's); its refusals shown above the button, a text each: `overlap`, `already_booked`, `provider_not_bookable`, `patient_not_bookable`, `start_skipped`, `nothing_changed`, `not_movable`, `not_found`. No length field (the length stays, T06c). Texts in `en.json`.
  - **What the selects offer.** The times: `startChoices` of the grid of the day the form points at, and the typed time too when it is not among them (as `lengthChoices` adds the length chosen), so a change of day never moves the time under the person. The providers: `bookableProviders` of that day's columns. A visit whose own provider is inactive starts on the first active one (the move away is the only move there is); no active provider at all: the select disabled and the Move button says a provider is needed, as the booking's `noProviders` does.
  - **The warning box is moved, not changed.** `BookingWarning` goes from `new-appointment.tsx` into `booking-warning.tsx` (its output the same, the booking's tests untouched), and both forms render it. `bookingWarnings` gets an optional visit to leave out: a move of 09:00 to 09:15 overlaps its own old block, which must not warn; the booking passes none.
- **The warnings for the day it moves to.** The calendar holds one day; a move can go to another (owner, D-122). The form takes the warnings from the day it points at: the day the calendar holds when it is that day, else that day read through `readAgain(readCalendarDay, clinicId, day)` (it exists, with the frame's clinic from `useFrameClinic()`; its answer is the same view), asked when the date changes to a complete, valid date (the browser gives an empty value while it is half typed), the last answer only (a ticket, as the patient search does), the old warnings kept until the new answer comes. A read that did not work (`failed`, `clinic_changed`) empties the box and a muted line says that day could not be checked and that Move still checks it (a text in `en.json`): the server's check is the one that counts, an overlap is refused whatever the box showed. The read's grid and columns also give the times and providers offered. The date field has no `min`: a past day is allowed (a walk-in entered after the visit, D-114).
- **After a move** the calendar stays on the day it shows. A move on the same day shows the visit in its new place, pill `booked`, and the drawer stays open on it, its form starting again from the new place (keyed by the visit's place, so no old typing carries over); a move to another day takes the visit off the shown day, which closes the drawer as it does for any visit the day no longer holds (`calendar-screen.tsx`). The toast names the patient, the new day and time (24-hour clock, the clinic's zone, a date formatted as a date, D-098) and is still seen when the drawer closes with the move: say how you checked.
- **A double click on Move moves once.** The form starts again from the new place when the answer comes, so a second press that arrives after it would send "nothing changed" over a success. Give the Move button the status buttons' settle (T06b's one second, `SETTLE_MS`: the visit's place changing starts it, the pointer takes no press on the button for that time), so the second press does nothing; a key and assistive technology are not held, as there.
- **The guards of T06e hold:** the form tells `onSendingChange` and the drawer counts it (Escape, the overlay and Close leave it open while a move is on its way); nothing in the form acts on the pointer's press but buttons and the browser's own fields (no Radix Select); the Move button is the form's only submit.

**Out of scope.** Restore (E01-T06g). Book next visit and a visit under way on the profile and the list (E01-T06d). A change to the module or the action (T06c), to `StaffForm`, to the booking drawer's behaviour. A length field. Dragging. Touch. A provider id in capitals (the selects send the lower-case ids they were given).

**Acceptance.** Unit tests for the pure parts (`bookingWarnings` leaving a visit out, the choices with the typed time added, the day's ticket); a new e2e spec `tests/e2e/appointment-move.spec.ts`, on the production build, in all three browsers, each check on a day of its browser's own, its visits written as the migration role (as `appointment-drawer.spec.ts`).
- [ ] A visit with `movable` shows the form with its own date, time and provider; one without it (arrived, completed, cancelled, no-show) shows none.
- [ ] A move to another time, another provider and another day through the form: each written once (the database says so: `starts_at`, `provider_id`, one `appointment.moved` row), the pill `booked`; on the shown day the visit is in its new place at once and the drawer stays open on it; on another day the visit leaves the grid, the drawer closes and the toast names the patient, the day and time. A confirmed visit moved reads `booked`.
- [ ] The warning box: a break, hours outside, a closed day and an overlap, on the shown day and on another day (the other day's read held with `page.route`, the last answer winning when the date is changed twice, the old warnings kept until the answer), **Move anyway** only over an overlap and the hidden field sent only then; the visit's own old place never warns (09:00 to 09:15 with the same provider); a failed read empties the box and shows the muted line.
- [ ] The refusals above the button: an overlap that arose after the box was drawn (another desk booked the slot: the form shows `overlap` and the button becomes Move anyway after the read), `nothing_changed` for a press with nothing changed, a provider made inactive meanwhile; each writes nothing.
- [ ] A double click on Move moves once (80, 150 and 250 ms between the presses, as the other double-click specs) and shows no error; Escape and the overlay leave the drawer open while a move is on its way.
- [ ] The keyboard alone: Tab through the date, time, provider and Move, Enter moves; the focus back on the block when the drawer closes. The accessibility check (axe) with the form open and a warning showing.
- [ ] Every role can move (the four members; `action-permissions.test.ts` already lists the action).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T06g · Restore in the drawer

**Done** (merged by the owner, PR #104, 2026-11-03; about 150 lines of product code against 190, no fix round, no finding of the reviewer or the tester, who added one integration case; the owner tried it, all fine; split from E01-T06f, D-125; refined by the architect when E01-T06f was Done, checked against `main` at `d03248c`). The estimate was about 190 lines of product code with the texts (the restore form ~70, its overlap line ~20, `SHOWN` and the drawer's wiring ~25, the action's `anyway` ~8, the move form's `anyway` ~6, the warning box's prop ~8, texts ~30). E01-T06a, T06b, T06c, T06e and T06f came to 1.3 to 3 times their estimate, so a builder who passes about 280 stops and writes it in the note.

- **Role:** builder · **Risk:** normal (screen code over an action and a module that exist; the one change to the action is how its input reads a text; no migration, policy, permission, wrapper, planner, link or consent change, so no area of `test-strategy.md`'s second-review table) · **Depends on:** E01-T06f (Done: the warning box in `booking-warning.tsx`, the drawer's wiring), E01-T06e (Done), E01-T06a (Done: the restore and the action)
- **Read:** `scope` (Appointment drawer: restore with the same overlap warning as booking) · `handoffs/E01-T06f.md` (the builder's section, and the review's `anyway` suggestion) · `handoffs/E01-T06a.md` (the restore's refusals) · `src/app/(staff)/calendar/appointment-drawer.tsx`, `appointment-move.tsx` (`MoveForm`: the pattern to copy), `booking-warning.tsx`, `booking-warnings.ts`, `appointment-actions.ts` (`changeAppointmentStatus`) · D-020, D-114, D-122, D-124, D-125

**Why.** A cancel by mistake, or a patient who rings back after a no-show, is the desk's daily case, and until now the visit cannot be put back. A restore can land on a chair another visit took meanwhile, and a double booking the desk did not see is a wrong state nobody finds.

**Do.**
- **Restore** for a visit with `restore` among its `actions` (cancelled or no-show): `SHOWN` gets `restore` (last), so a visit that can only be restored no longer shows the muted "nothing to change" line. It is a `StaffForm` of its own in a file of its own (`appointment-restore.tsx`, as `MoveForm`), calling `changeAppointmentStatus` with `appointmentId` and `action=restore` hidden, and **`anyway` hidden only while the overlap shows**. Where it sits in the drawer's "Update status" section (the grid has two columns; a lone Restore may span them) is the builder's. Texts in `en.json` (the button, its done message, `refusals`).
  - **The overlap line.** The warning box above the button, from `bookingWarnings(held, { providerId: column.providerId, start: block.from, length: block.to - block.from }, block.id)` on the day the calendar holds (the visit is on it, or the drawer would be closed), **the overlap lines only**: `{ ...NO_WARNINGS, overlaps }`, no break, hours or closed-day line (a restore keeps the old place; the demo says nothing of them). With an overlap the button reads **Restore anyway** and sends `anyway`; without, **Restore**. `BookingWarning`'s `move` flag becomes a prop that names the verb (`book`, `move`, `restore`: the line under the overlaps says "Book anyway", "Move anyway" or "Restore anyway"; `restoreAnyway` joins `moveAnyway` in `en.json`), its output for the two callers unchanged (the booking's and the move's tests untouched, agent rule 8).
  - **The action's input reads the text a form sends.** `changeAppointmentStatus`'s restore branch has `anyway: z.boolean().default(false)` (`appointment-actions.ts`, line 48): a form sends the text `"true"`, so the branch would refuse every restore with the hidden field. Make it read both, so the integration tests that send a boolean stand: `z.union([z.boolean(), z.literal('true')]).optional().transform((sent) => sent === true || sent === 'true')` (the move's field is `z.literal('true').optional().transform(…)`; this one also keeps `true` and `false`). A transform that never throws. A case that the text `"true"` restores over an overlap and writes `overlap_ok`, and that an absent field is `false`.
  - **Refusals above the button, a text each:** `patient_not_bookable` (the patient archived or deceased since), `provider_not_bookable`, `already_booked` (the patient has the same visit again), `overlap` (another desk booked the slot after the box was drawn: the action's `refresh()` brings the day, so the box shows it and the button becomes Restore anyway), `not_allowed` (the visit is not cancelled or no-show any more), `not_found`. The one-second settle of T06b covers the double click: the restore changes the visit's `actions`, which the drawer's `offered` key already counts. The form tells `onSendingChange` (the drawer counts it).
  - **After a restore** the visit is `booked`, the drawer stays open on it and shows its move form and status buttons (they come from the visit's new `actions` and `movable`); the restore form is gone with its button. Say how you saw where the focus goes (Radix's focus scope takes it into the drawer; E01-T06e had the same with Cancel).
- **The move form's `anyway` follows the box** (E01-T06f review, `message`): `MoveForm` keeps the old day's warnings while a changed day's read is on its way (D-125), so a press then sends `anyway` for a day whose warnings the person has not seen, and the server, told "anyway", writes `overlap_ok` over a visit nobody showed. Send the hidden field, and read the button as Move anyway, **only while the box is of the day pointed at**: `anyway = warnings.overlaps.length > 0 && view.day === pointed` (`appointment-move.tsx` line 122; `pointedDay` returns `view`). The old warnings still show meanwhile (D-125 stands); only the "anyway" waits for the answer; an overlap the server finds is refused `overlap`, and the day's refresh makes the button Move anyway. A case in `appointment-move.test.ts` (the day changed from a day with an overlap to one not read yet: the button reads Move, no hidden `anyway`); no existing expectation moves.

**Out of scope.** Book next visit and a visit under way (E01-T06d). A restore to another time or provider (the visit comes back where it was; move it afterwards). A restore whose overlap lies on the next day for a visit across midnight: the box sees the held day only, so the button stays Restore and the server's `overlap` is the answer (the desk moves the visit or books another; `none`, a clinic does not run across midnight). Break, hours and closed-day lines for a restore. A change to the module (T06a), `StaffForm`, the sheet and dialog guards, the cancel dialog.

**Acceptance.** Unit tests for the pure and rendered parts (the restore form: Restore and Restore anyway, the hidden fields, each refusal's text; the move form's `anyway` on a changed day not yet read; the action's input reading `"true"`), and a new e2e spec `tests/e2e/appointment-restore.spec.ts`, on the production build, in all three browsers, each check on a day of its browser's own and **in a year no other spec uses** (2037 to 2039: the specs use 2026 and 2032 to 2036; E01-T06f's Discovered line is about two specs sharing days), its visits written as the migration role (as `appointment-drawer.spec.ts`).
- [ ] A cancelled and a no-show visit show Restore and no "nothing to change" line; a booked, arrived and completed one show none. Restore of each: the database says `status` booked, the three cancel columns and `confirmed_at`, `confirmed_via` null, one `appointment.status_changed` row (`fromStatus` the old status, `toStatus` booked, no reason), `overlap_ok` false; the pill reads Booked at once, the drawer stays open and shows the move form and the status buttons.
- [ ] Over an overlap (another visit of the provider holds the chair at that time): the box names it, the button reads Restore anyway, the hidden `anyway` is sent only then (the request body says so); the restore writes `overlap_ok` true. A restore whose place is free reads Restore, with no `anyway`.
- [ ] The refusals above the button, each writing nothing and no audit row: an overlap that arose after the box was drawn (the form shows `overlap` and the button becomes Restore anyway after the refresh); the patient archived meanwhile; the provider made inactive meanwhile (in the second clinic, a provider of its own, as E01-T06f's check does); `already_booked` (the patient's same visit booked again meanwhile); the visit restored by another desk meanwhile (`not_allowed`).
- [ ] A double click on Restore restores once (80, 150 and 250 ms between the presses): one `appointment.status_changed` row, no error shown; Escape and the overlay leave the drawer open while the restore is on its way.
- [ ] The move form's `anyway` waits for its day: the date changed from a day with an overlap to a day whose read is held with `page.route` (the box keeps the old overlap, the button reads Move, a press sends no `anyway`), and after the answer the button follows the new day (e2e in `appointment-move.spec.ts`, or the rendered case above if the held read cannot be had on that day).
- [ ] The keyboard alone: Tab to Restore, Enter restores; the focus is inside the drawer after. The accessibility check (axe) with Restore and its overlap line showing.
- [ ] Every role can restore (the four members; `action-permissions.test.ts` already lists the action).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T06d · A visit under way: "In the chair now" on the profile and the list

**Done** (merged by the owner, PR #106, 2026-11-05; about 60 lines of product code against 110, no fix round, no finding of the reviewer or the tester; the owner tried it, all fine; split from E01-T06, D-122; Book next visit split off as E01-T06h, D-126; refined by the architect when E01-T06g was Done, 2026-11-03, checked against `main` at `c70dbeb`). The estimate was about 110 lines of product code with the texts (the module's `inChair` ~35, the list's row and cell ~15, the profile's read and card ~35, texts ~10, the cache line ~5, a comment or two ~10). The cache line needed nothing: `refresh()` already brings the router's cache, so no `revalidatePath` was added.

- **Role:** builder · **Risk:** normal (a read in `scheduling` and the text of two screens; no migration, policy, permission, wrapper, planner, link or consent change, so no area of `test-strategy.md`'s second-review table) · **Depends on:** E01-T06b (Done: the desk marks a visit *arrived* from the drawer), E01-T03a (Done: the profile), E01-T02a (Done: the list)
- **Read:** `scope` (Patients list and profile: the "In the chair now" line) · `handoffs/E01-T03a.md` (its next-visit card) · `src/modules/scheduling/visits.ts` · `src/modules/patients/list.ts` · `src/app/(staff)/patients/patient-list.tsx`, `src/app/(staff)/patients/[id]/actions.ts`, `patient-profile.tsx` · D-122

**Why.** The desk marks a patient in the chair, then looks for them on the list or the profile: it reads "—" and "No appointment ahead", and the desk, thinking the visit is lost, books another. A patient sitting in the chair must read as one (`speed`; owner, 2026-10-29: on both).

**Do.**
- **The module (`visits.ts`), one definition for both screens.** An `arrived(…)` SQL fragment beside `upcoming`: the visit's status is `arrived`, **by status alone** (the desk completes it; no end check, so a patient who stays past the slot still reads as in the chair; D-122). `upcoming` is not changed: an arrived visit is still not `next`.
  - `lastAndNextVisits`: `PatientVisits` gets `inChair: boolean`, in the same query (`coalesce(bool_or(status = 'arrived'), false)`); a patient with no visit at all still has no entry in the map (the list reads `visit?.inChair ?? false`).
  - `patientVisits`: `PatientVisitsOf` gets `inChair: PatientVisit | null`, the arrived visit (the earliest start, then id, when there are several), read like `next` with the provider's and the treatment type's names.
- **The list.** `PatientRow` (`patients/list.ts`) gets `inChair: boolean`; `nextVisit` is unchanged. The next-visit cell reads **"In the chair now"** when `inChair`, else the date or "—" as now. (A patient who is in the chair and has a later visit booked shows the chair line only: one cell.) The booking drawer's patient search uses `PatientRow` too and shows neither field: its test fixtures gain `inChair: false`, nothing else there changes.
- **The profile.** `ProfileRead` (`[id]/actions.ts`) gets `inChair: ProfileVisit | null`. The next-visit card (`patient-profile.tsx`) keeps its heading and, with `inChair`, shows **"In the chair now"** as its big line and the visit's "{what} with {provider}" under it; when the patient also has a `next`, a muted line under that, "Then {when}" (the date as the card writes `next` now). With no `inChair` the card is as it is.
- **Texts** in `en.json`: `patients.inChairNow`, `patientProfile.inChairNow` and `patientProfile.then`.
- **The cache.** A status change already calls `revalidatePath('/patients')` (`appointment-actions.ts`). Check, with the e2e below, that Back to a profile or the list visited before shows the new state; if the profile does not, add `revalidatePath('/patients/[id]', 'page')` to that one place, nothing else.

**Out of scope.** Book next visit and the booking drawer's Day field (E01-T06h). An end to "in the chair now": a visit marked arrived and never completed reads as in the chair until the desk completes or undoes it (D-122; E01-T10's Today screen is where a forgotten one shows; the seed's arrived patients read so in a development database for ever). The profile's Book button (D-121). The list's filters. A change to the state machine, the drawer or the action.

**Acceptance.** Integration tests on the real database (as `patients-list.test.ts` and `patient-profile.test.ts` do), rendered tests for the two screens (the list's cell and the card, in the zones those tests already name), and one e2e spec, `tests/e2e/patient-in-chair.spec.ts`, on the production build in all three browsers, on a day of its browser's own **in 2039** (no other spec uses it; years in use: 2026 and 2032 to 2038), its visit written as the migration role.
- [ ] A patient with an arrived visit: the list row has `inChair` true and the profile read has `inChair` set to that visit (its provider, its treatment name); with only booked or confirmed visits (as before: `next`), only completed, cancelled or no-show visits, or none: `inChair` false and null, `next` as it was. An arrived visit counts whatever its end (one that ended an hour ago still does).
- [ ] Both together: arrived and a later booked visit: the list's `inChair` is true and its `nextVisit` the booked visit's start, and the profile has `inChair` and `next` both. A patient of the other clinic with an arrived visit shows to nobody of this one (the list and profile tests' tenant cases stand).
- [ ] The list and the profile agree: for a patient who is in the chair, one who is booked and one with neither, the list's cell and the profile's card read "In the chair now" and the profile's "Then …" only with a later visit; "—" and "No appointment ahead." for neither. Rendered, in a zone behind UTC for the date as before.
- [ ] e2e: mark a visit "In the chair" from the calendar's drawer: the list (`/patients`) and the profile read "In the chair now"; "Done" in the drawer, and both read as they did before (the completed visit is history; no appointment ahead). Reached by Back as well as by a fresh load.
- [ ] No existing expectation moves (a field is added to the fixtures, nothing is loosened).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T06h · Book next visit, with a Day field in the booking drawer

**Done** (merged by the owner, PR #108, 2026-12-01; about 265 lines of product code against 240, both parts in the one task, no fix round, no finding of the reviewer or the tester; the owner approved changing the Tab-order case of `booking.spec.ts` to read the date input as one stop, 2026-11-30; the owner tried it, all fine; split from E01-T06d, D-126, owner, 2026-11-03: the booking drawer gets a Day field, so "Book next visit" can book weeks ahead; refined by the architect when E01-T06d was Done, 2026-11-05, checked against `main` at `b4bd1cf`). The estimate was about 240 lines of product code with the texts (the Day field: the shared read of another day ~50 net of what leaves `appointment-move.tsx`, the form's field and what follows the day ~80, the toast and texts ~25; Book next visit: the button ~15, the drawer's `openFor` ~25, the screen's wiring ~15, texts ~5; comments ~25). The two parts come in this order: the Day field first. E01-T06f, the same read of another day on the move form, came to 420 lines against 320, and E01-T06a to T06g to 0.8 to 3 times their estimate, so a builder who passes about 350 with the Day field alone stops there: the field ships, and the button becomes E01-T06i (the architect writes it in the Done pass).

- **Role:** builder · **Risk:** normal (screen code of the two drawers; `bookAppointment` and its schema stay as they are, since `day` is already one of its fields; no migration, policy, permission, wrapper, planner, link or consent change, so no area of `test-strategy.md`'s second-review table; the one `message` risk is a booking on a day the person did not mean, which the field, the line under the drawer's title and the toast each name) · **Depends on:** E01-T06g (Done: the appointment drawer), E01-T05b and E01-T05d (Done: the booking drawer, its warnings and its patient field), E01-T06f (Done: the move form's read of another day), E01-T06d (Done)
- **Read:** `scope` (Appointment drawer: Book next visit; New appointment drawer) · `design-reference.md`'s two drawer rows · demo lines 1254 and 1955 · `src/app/(staff)/calendar/new-appointment.tsx`, `booking-choices.ts`, `booking-warnings.ts`, `booking-warning.tsx`, `appointment-move.tsx`, `move-choices.ts`, `read-on-use.ts` (`readAgain`), `appointment-drawer.tsx`, `calendar-screen.tsx`, `patient-field.tsx`, `src/ui/double-click-guard.ts` · `handoffs/E01-T06f.md` (the architect's and the builder's sections: the read of another day) · D-114, D-118, D-121, D-125, D-126

**Why.** After a visit the desk books the next one: a button that opens the booking drawer on the same patient and provider saves a search, and the Day field is what makes it a *next* visit, weeks ahead and not later the same day (`speed`; owner, D-126). The field is the booking drawer's own, for every booking, so the drawer never books on a day it does not show; its warnings must follow the day typed, or a booking on a closed day or over a visit would show the calendar's day's box over it (`message`).

**Do.**

*1 · The Day field (first).*
- **One read of another day for both forms.** The move form's state (the day last pointed at, the other day's read with its ticket so only the last answer counts, the bump after a send, `pointedDay`) leaves `appointment-move.tsx` for one hook in its own file, `pointed-day.ts`, which the booking form uses too. `MoveForm`'s behaviour does not change: its unit tests (`appointment-move.test.ts`, `move-choices.test.ts`) and e2e specs (`appointment-move*.spec.ts`) pass as they are. If the extraction would take more than about 40 changed lines out of `appointment-move.tsx` or needs a test changed, copy the pattern into the booking form instead and write one `none` line in `discovered.md`.
- **The field.** The booking form's hidden `day` becomes a field: a label "Day" and an `Input type="date"` named `day`, above the three selects (the owner sees its place; the form's last child still holds the warning box and the line "could not be checked"). It starts on the day the drawer opened on (`choices.day`) and takes any date: a day weeks ahead and a day already past both book (a past start is allowed, D-114). A blank or half-typed date is sent as it is and refused at the field by the schema (`isShownDay`), nothing written.
- **What follows the day typed**, as the move form does it (D-125): the starts offered are that day's grid with the time held always among them (`startChoicesWith`), so a change of day never moves the time under the person; the providers are that day's active columns, the one chosen kept while it is active on that day, else the first (`bookableProviders`); the warnings (`bookingWarnings`) are that day's; the hidden `anyway` goes only while the overlap shown is of the day pointed at (`movesAnyway`: the old box stays until a changed day's read answers, and then Book is Book, never Book anyway over a visit nobody showed); a read that did not work empties the box and a line says the day could not be checked (the server still refuses an overlap); a complete day the calendar holds is read from it, never again. The line under the drawer's title names the day typed (the last complete one while it is half typed).
- **Texts and the toast.** `calendar.booking.day`, and the line "could not be checked" (the move form's key reused or one of its own). The toast names the day when it is not the day the calendar shows: a new `calendar.booking.bookedOn` ({name}, {day}, {time}); the existing `booked` stays for the calendar's own day, so no existing expectation moves. The calendar keeps the day it shows after a booking on another day (as after a move) and turns the provider's column on.

*2 · Book next visit.*
- **The button** in the appointment drawer's foot, left of "Patient profile" (the demo's two: Book next visit the filled one, the profile secondary, both `flex-1`), for every visit the drawer opens, whatever its status: a cancelled visit's patient needs one too, and the server decides about the patient (`patient_not_bookable`, shown above Book). A plain `type="button"` (the foot is outside the drawer's forms). Text `calendar.appointment.bookNext`.
- **What it does.** One press closes the appointment drawer and opens the booking drawer at once, from the calendar's state, never a navigation (as New appointment and a click on a slot do): `NewAppointmentHandle` gets `openFor({ patient, providerId })` beside `openAt`; the screen's `onBookNext` is `setOpenId(null)` and `booking.current?.openFor(…)`, the patient the block's (`patientId`, first and last name, a `PickedPatient`), the provider the visit's column's. The drawer opens as New appointment does (the day the calendar shows, which is the visit's own day but for a visit that runs past midnight and shows from 00:00 on the next; its first start; **no treatment chosen**), with the patient picked (the field shows them; typing replaces them, as for any picked patient) and the visit's provider chosen when that provider is active, else the first (as a slot's). The profile's own Book button stays not now (D-121).
- **Guards.** The press of a double click that lands after the first changes nothing: the second press falls on the new drawer or its overlay, which take no press for half a second after they open (E01-T05c), and nothing is booked. The focus is inside the booking drawer after the press, on the keyboard as well: the appointment drawer's `onCloseAutoFocus` puts the focus back on the block (`focusBlock`), and it must not take the focus from the drawer that opened as it left.

**Out of scope.** The profile's Book button (D-121). A treatment taken from a plan (M6; no treatment is chosen, scope). A length taken from the old visit (a booking starts on 30 minutes until a treatment is picked). Taking the calendar to the day booked, and a minimum or maximum day. The booking confirmation message (E02-T11). A change to `bookAppointment`, its schema, or the move form's behaviour.

**Acceptance.** Rendered tests in the style of `new-appointment.test.ts` and unit tests for the pure parts (a date is no moment, so the day typed is formatted in UTC and tested in a zone behind it), and one e2e spec, `tests/e2e/booking-day.spec.ts`, on the production build in all three browsers, each on a day of its own in a year no other spec uses (search `tests/e2e` first: 2026 and 2031 to 2039 are in use), its visits written as the migration role. A full `pnpm test:e2e` is many minutes; the held and the failed read are one browser's each.
- [ ] The Day field: New appointment shows it starting on the calendar's day; a day typed weeks ahead (a weekday) is booked by Book: the row's start is that day in the clinic's zone (read as the migration role), the toast names the day, the calendar still shows its own day with the provider's column on. A day already past books too. (The one existing expectation that moves is `new-appointment.test.ts`'s "the day the calendar shows is sent hidden": the day is now a field with the same value; say so in the note. No other expectation moves.)
- [ ] The day typed decides what the drawer says: on a day the clinic is closed (a closed day, a weekday without hours) the closed line shows; on a day where the provider has a visit that overlaps the time, the overlap box shows and Book is Book anyway; change the day away from it and the box goes and Book is Book, with no `anyway` sent; the starts offered are the day's own and the time held stays chosen; a provider active on the first day and inactive on the second is replaced by the first active one.
- [ ] A changed day's read held with `page.route` (as `appointment-move.spec.ts` holds it): the old box stays, the button reads Book and sends no `anyway` until the answer; after it the box and the button follow the new day, and only the last answer counts when two reads cross. A failed read: the box empty, the line says the day could not be checked, and the server still refuses an overlap booked without `anyway`.
- [ ] A blank or half-typed day: Book is refused at the Day field, nothing written, and the line under the title still names the last complete day.
- [ ] Book next visit: from an appointment drawer one press opens the booking drawer with the patient's name picked, the visit's provider chosen, the calendar's day, no treatment chosen, and the appointment drawer gone; typing in the patient field replaces the patient; choosing a treatment and a day weeks ahead and pressing Book books that patient with that provider once, on that day (the rows read as the migration role: one appointment, one `appointment.created` audit row). The button shows for a booked, a completed and a cancelled visit.
- [ ] A double click on Book next visit leaves exactly one booking drawer open and books nothing (three browsers). By keyboard: Tab to the button, Enter, the focus is inside the booking drawer; Escape closes it.
- [ ] The move form behaves as before: `appointment-move*.spec.ts`, `appointment-move.test.ts` and `move-choices.test.ts` pass unchanged; the existing booking specs (`booking.spec.ts` and the rest) pass unchanged.
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass. The accessibility check with the Day field showing is E01-T11's, which already lists the booking drawer open.

---

### E01-T06e · The cancel dialog, and the guards of drawers and dialogs

**Done** (merged by the owner, PR #98, 2026-10-30; about 440 lines against 290, no fix round, no finding of the reviewer or the tester; split from E01-T06b, D-123; refined by the architect when E01-T06b was Done, checked against `main` at `788ef58`). The estimate was about 290 lines of product code with the texts (the cancel dialog and its drawer wiring ~140, `onSendingChange` and `busy` ~60, the submit stop ~10, the Enter fix ~5, the demo of a dialog inside a form on `/dev/components` ~40, texts ~35); E01-T05a, E01-T06b and E01-T09a came to up to three times their estimate, so watch the count.

- **Role:** builder · **Risk:** normal (`StaffForm` and the drawer and dialog components are screen code, not an area of `test-strategy.md`'s second-review table; the action and its permission are E01-T06a's) · **Depends on:** E01-T06b (Done)
- **Read:** `scope` (Appointment drawer) · `handoffs/E01-T06b.md` (the architect's and the builder's sections, and the tester's finding 1 with its fix) · `handoffs/E00-T04e.md` (the reviewer's suggestion 1) · `handoffs/E01-T05a.md` (the tester's Discovered line 1) · `handoffs/E01-T05d.md` (the review's and the delta review's suggestion 1) · `src/ui/sheet.tsx`, `dialog.tsx`, `double-click-guard.ts`, `src/app/_lib/staff-form.tsx`, `src/app/(staff)/calendar/appointment-drawer.tsx`, `appointment-actions.ts`, `patient-field.tsx` · D-113, D-114, D-118, D-122, D-123

**Why.** A cancel records who cancelled and why, and a later message depends on it; a cancel sent by the wrong form, or lost because a drawer closed over a request, is a wrong state nobody sees.

**Do.**
- **The cancel dialog.** **Cancel** joins the drawer's status buttons (`SHOWN` in `appointment-drawer.tsx`, last in the grid; shown when the visit's `actions` has `cancel`). It is the only button that is no `StaffForm`: it opens a `Dialog` over the drawer, so it sits in the same grid and takes the same one-second settle after the buttons change (T06b's fix). The dialog holds **Who cancelled** (the browser's own `NativeSelect`, options "The patient" = `patient` and "The clinic" = `staff`, **no option chosen at first**: a wrong default is a wrong record, so an empty choice is refused: the form's `missing` ("Fill this in.") shows at the field, `sentEmpty` in `form-answer.ts` says so) and an optional **reason** (a textarea, `maxLength` `CANCEL_REASON_MAX`, 200; the schema's `tooBig` shows at it). It is a `StaffForm` with `appointmentId` and `action=cancel` hidden; cancelling is its only send, and it closes on done. The drawer stays open on the cancelled visit. The action is `changeAppointmentStatus` as it is; the audit row carries no reason (T06a's test stands). Texts in `en.json` (the button, the title, the two labels, the done message, `refusals`: `not_allowed`, `not_found` as the drawer's).
- **A form inside the drawer or the dialog sends only itself** (E00-T04e review, `message`; D-113): React passes a `submit` on to every `onSubmit` above it in React's tree, a portal too, and `StaffForm` sends from `onSubmit`, so a dialog rendered inside another form would also send that form. The drawer's and the dialog's content stop a `submit` from leaving them (an `onSubmit` that calls `stopPropagation` on `SheetContent` and `DialogContent` in `src/ui/`); `StaffForm` is not changed for this. The cancel dialog is **not** inside a form (it hangs off a button in the grid), so the real case is T06c's move form; the proof is a demo on `/dev/components`, where a form holds a dialog that holds a form (the page and `DemoForm` already carry the D-093 check; no DOM test library is installed, and one would be a new dependency, the owner's).
- **A drawer or dialog stays open while its form's request is on its way** (E01-T05a tester, `slice`, D-114): Escape, Close and the overlay wait for the answer, so a refusal always shows above its button. `StaffForm` tells its caller when it is sending (a prop `onSendingChange(sending: boolean)`; it sends from `onSubmit`, so `useFormStatus` does not see it; the `pending` of its `useActionState` is the source); the sheet's and the dialog's content take a `busy` that blocks Escape (`onEscapeKeyDown`), the overlay (`onPointerDownOutside`, `onInteractOutside`) and Close. Used by the booking drawer (its one form), the appointment drawer (any of its status forms, so the state is one flag over several forms: a count or a set of the forms sending) and the cancel dialog.
- **The drawer keeps to controls the double click's guard stops** (E01-T05c tester, `message`): the guard drops a press by its `mousedown` and its `click`, so a control that acts on the pointer's press (Radix's Select, DropdownMenu) would still act within the half second. The cancel dialog's select is `NativeSelect`; the status controls are buttons.
- **Enter in the booking drawer's patient field takes the row highlighted** (E01-T05d's review and delta review, `message`: the wrong patient booked gets the reminders; owner, not now but here, D-118): `search` clears the highlight when a search **starts** (`setActive(-1)`, `patient-field.tsx` line 115), not when its **answer** sets the suggestions, so an arrow key pressed while the search runs keeps an index that the new rows may not have, or that is the "Add … as new patient" row's. Each answer that sets the suggestions (`setFound` in `search`) clears the highlight too.
- **While in these files:** reflow the over-long line in the doc comment above `AppointmentDrawer` (T06b delta review, `none`), and when `tests/e2e/booking.spec.ts` is touched, rename "a click on an empty slot…" so its name no longer says a visit's block "opens nothing" (a block opens the appointment drawer; the check is that no booking drawer opens).

**Out of scope.** Moving and restoring (E01-T06c). Book next visit (E01-T06d). A change to what `StaffForm` shows or sends beyond `onSendingChange`. A toast that screen readers read inside a drawer (E01-T11's pass, Discovered). Touch (the guard reads the same events; no check drives touch).

**Acceptance.**
- [ ] Cancelling from the dialog over the drawer runs the cancel only: one request and one `appointment.status_changed` row, the drawer's other forms send nothing (e2e in three browsers; the tester also by hand). A dialog inside a form does not send that form: the `/dev/components` demo, pressing the inner form's button sends the inner form's answer only (e2e in three browsers).
- [ ] Who cancelled is required (nothing chosen: refused at the field with `missing`, nothing written, the dialog stays open); `patient` and `staff` are written for the two options; the reason is kept in the row and in no audit row (E01-T06a's test stands; e2e reads the row).
- [ ] Escape, Close or the overlay while a request of the drawer or the dialog is on its way: it stays open and shows the answer, a refusal too, and the answer is shown whichever came first (e2e with the answer held, as `booking.spec.ts` holds the patient search's call with `page.route`; the booking drawer, the appointment drawer's status form and the cancel dialog, one browser each is enough for the held answer and the run's three browsers cover the rest). Escape closes it again once the answer is in. A form unmounted while it sends (its button gone because the visit changed) leaves the drawer closable (the flag is released when the form unmounts: a unit or e2e case).
- [ ] In the booking drawer, an arrow key pressed while a search runs, then its answer: no row is highlighted and Enter takes none; with fewer rows than before, not "Add … as new patient" either (e2e with the search's answer held, the way that same case of `booking.spec.ts` does: no component test, no DOM library; the helpers `pickedByEnter` and `newPatientByEnter` keep their unit tests).
- [ ] A double click on Cancel, the second press on the dialog's select or Cancel button: nothing is chosen or sent (e2e, three browsers; Firefox and WebKit open a native select on `mousedown`, which the guard must stop: look at it there).
- [ ] By keyboard alone: Tab to Cancel, Enter, choose a person with the keys, Enter on the button; Escape in the dialog closes the dialog only; after the cancel is done the focus is inside the drawer (the Cancel button is gone and Radix's return target with it), and the accessibility check passes with the dialog open (E01-T11 repeats it).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T07 · Calendar: week view

**Split** (D-128) into E01-T07a, the week's read and layout (no screen), E01-T07b, the screen, and
E01-T07c, a visit opening its drawer (split from T07b once its build passed the size D-128 names). The
outline's one task was a new read of seven days, a layout across them and a screen with a toggle, week
navigation, counts and a click-through that opens a drawer on another page: about 550 lines of product
code by the estimates below, and E01-T06a to T06h came to 0.8 to 3 times theirs.

---

### E01-T07a · Calendar: the week's read and layout

**Done** (merged by the owner, PR #112, 2026-12-02; about 150 lines of product code against 210, no fix round, no finding of the reviewer or the tester, 16 integration cases added; split from E01-T07, D-128).

- **Role:** builder · **Risk:** normal (a read and pure functions in `src/app`; no migration, policy, permission, wrapper, planner, link or consent change, so no area of `test-strategy.md`'s second-review table; the one `message` risk is a count that disagrees with the day view, which the integration case checks) · **Depends on:** E01-T04a, E01-T04b (Done: the day's read and layout, the filter)
- **Read:** `scope` (Calendar: Week view, and the week's days and counts) · `design-reference.md`'s calendar rows · demo lines 284–314 and 1835–1845 · `src/app/(staff)/calendar/read-day.ts`, `day.ts` (`layoutDay`, `CalendarDayView`, `Column`, `AppointmentBlock`), `actions.ts` (`readCalendarDay`), `filter.ts` · `src/lib/calendar-day.ts` · `src/modules/scheduling/appointments.ts` (`appointmentsOnDay`) · D-098, D-108 · `handoffs/E01-T04a.md` and `handoffs/E01-T04b.md` (the architect's and the builder's sections)

**Why.** The week view must show what the day view shows, not a second opinion: the same rows, laid out by the same function, so a count in a week's header is the day's own count. Doing the read and the layout first, with tests against the database, leaves the screen (E01-T07b) a drawing task (`message`: a visit counted or placed differently in the two views is a wrong picture of the clinic's day; `slice`: the week is what the desk looks at to plan).

**Do.**
- **A week starts on Monday, always.** `clinic_hours` and `provider_breaks` already count ISO weekdays (1 = Monday); the clinic has no setting for it and the message file is English only (`src/i18n/locale.ts`), so a week is Monday to Sunday and nothing reads a locale for it (the outline's "follow the clinic's locale" is dropped: nothing in the clinic's data could change it). `src/lib/calendar-day.ts` gets `weekStart(day)`: the Monday of the day's week (`addDays(day, 1 - isoWeekday(day))`), with its tests (a month, a year and a leap-day boundary; a Monday is its own start). Weeks that would leave the days the calendar can show (`0001-01-01` to `9999-12-31`, `isShownDay`) are cut there: `addDays` past `9999-12-31` returns a malformed string, so the week never calls it that far; its `previous` and `next` are `null` when the week before or after holds no shown day.
- **`readWeek(tx, asked, now)`** in `src/app/(staff)/calendar/read-week.ts`, beside `readDay` and from the same four modules in the one transaction: the zone, the hours and the providers once; each of the week's seven days read as `readDay` reads one (its closed day, the weekday's breaks, `appointmentsOnDay`) and laid out with `layoutDay`, so each is exactly the `CalendarDayView` the day view shows for it; the patients' names once for every appointment of the week (each patient id once). No change to a module: seven calls of `appointmentsOnDay` are fine for v1 (one query each in one transaction); a range query is E01-T11's to ask for if the staging timing says so. A visit that runs past midnight is in both days, as in the day view.
- **`layoutWeek`** (pure, `week.ts`, no database, no clock) gives `CalendarWeekView`: `start` (Monday) and `today`; `previous` and `next` (the Monday a week before and after, or null); **`days`**, the days shown, as the `CalendarDayView`s; **`lanes`**, one entry per provider that has a column on any shown day (the provider's id, name, short name, hue, chair, `active`), in the order the day view gives its columns (the provider list's order), so a lane is the same place on every day and an inactive provider with a visit on one day has an empty lane on the others; **`grid`**, the union of the shown days' grids (the earliest start, the latest end, whole hours), so every day's blocks sit on one axis.
- **The days shown** (`daysShown`, pure, with a table test): Monday to Friday always; Saturday and Sunday only when the clinic has opening hours on that weekday (a `closed_days` row on that date does not hide it: it shows as closed) or the day holds a visit of any status. The screen's header and the grid draw these and no other (owner sees it in T07b; the choice is the architect's, D-128).
- **The counts** (`dayCounts(view, shown)`, pure): for one day and the providers whose lanes show (the filter's `shown`, `filter.ts`), the appointments in those columns, of every status, as the day view's own line counts them (`day-calendar.tsx`: the sum over the shown columns), and how many of them are `no_show`. A visit in a hidden provider's column counts nowhere in the week, as in the day.
- **The action** `readCalendarWeek` in `actions.ts`, a `staffRead` with `calendar.manage` and `input: z.object({ day: z.string().refine(isShownDay).nullable() })` like `readCalendarDay`, returning `{ week, ownProviderId }` (the provider the membership is linked to; no treatment types: the week books nothing). The same refusal for a member without the permission and the same no-audit-row rule (a calendar is a list, D-098, `security-privacy.md` section 10). `.forPage` for the page (T07b).

**Out of scope.** Any screen, route or text: the toggle, the header, the grid, the navigation (E01-T07b). Breaks and the "now" line in a week (not drawn: `layoutDay`'s breaks only widen each day's grid and stay in the day's own view). Booking from a week. A range query in the module. Changing `layoutDay`, `readDay`, `readCalendarDay` or the day view.

**Acceptance.** Unit tests for the pure parts (`week.test.ts`, `calendar-day.test.ts`, the days and the zones named in each case; CI runs in UTC, so a case that depends on a zone names it, D-099) and one integration file, `tests/integration/calendar-week.test.ts`, against real PostgreSQL. No e2e spec of its own and no screen to try.
- [ ] `weekStart`: the Monday of any day; a Monday, a Sunday, `2028-02-29`, the first week of a year and of `0001-01-01` (a Monday); `previous` and `next` are null at both ends of the calendar's days and the last week of `9999` holds no day past `9999-12-31`.
- [ ] `daysShown`: Monday to Friday with no weekend hours and no weekend visit; Saturday with hours; Sunday with a visit only; a Saturday with hours but a `closed_days` row (shown, closed); a Saturday visit that is cancelled (still shown: any status).
- [ ] `layoutWeek`: the lanes are the union of the days' columns in the provider list's order (an inactive provider with a Wednesday visit is a lane on every shown day, empty but on Wednesday); the grid is the union and wider than a day's own when another day opens earlier or a visit runs past its day's hours; a week with the clocks changing (a Sunday of 23 or 25 hours, one zone ahead of UTC and one behind it, each named) places each block at its local minute.
- [ ] `dayCounts`: every status counts, `no_show` counted again as no-shows, a hidden provider's visits not counted, a visit past midnight counted in both days, no appointment in a day gives zeros.
- [ ] Integration: for the seed's week and for a week with a second clinic's visits in it, `readWeek`'s counts for every day equal `readDay`'s `appointmentCount` for the same day (all lanes shown), each shown day's `CalendarDayView` deep-equals `readDay`'s for that day, and a visit of the other clinic is in no day (a second clinic's own session reads only its own). `readCalendarWeek` is refused without `calendar.manage` and writes no audit row (as `readCalendarDay`).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers: no spec of this task's own) and `pnpm audit --prod` pass.

---

### E01-T07b · Calendar: the week view

**Done** (merged by the owner, PR #114, 2026-12-03; about 480 lines of product code without comments against 350, no fix round, no finding of the reviewer, the tester or the delta review; the owner tried it, all fine). Shipped **without the block's drawer**: the two points below about `open`, and the drawer parts of its acceptance, are E01-T07c's. (Split from E01-T07, D-128; refined by the architect when E01-T07a was Done, 2026-12-02, checked against `main` at `19530a2`). About 350 lines of product code with the texts and comments (the toggle and the week's navigation ~60, the page, the shared choice and the screen's branch ~60, the week's grid ~180, the filter's rule per day ~15, the texts ~30), plus the block's drawer ~60: a builder who passes about 350 before that part stops, ships the week without it and the drawer's click-through becomes E01-T07c (the architect writes it in the Done pass).

- **Role:** builder · **Risk:** normal (screen code; no new read, action, migration, policy, permission, link or consent change, so no area of `test-strategy.md`'s second-review table) · **Depends on:** E01-T07a (Done: the read, the layout and the counts), E01-T06b (Done: the appointment drawer a block opens), E01-T04b (Done: the filter)
- **Read:** `scope` (Calendar: Week view) · `design-reference.md`'s calendar rows (the week row names this task) · demo lines 228–236, 284–314, 1519 (`WPX`) and 1835–1845 · `src/app/(staff)/calendar/page.tsx`, `calendar-screen.tsx`, `calendar-screen.test.ts`, `day-calendar.tsx`, `day.ts` (`CalendarDayView`, `askedDay`, `outsideHours`), `week.ts`, `read-week.ts`, `actions.ts` (`readCalendarWeek`), `filter.ts`, `appointment-drawer.tsx` (`focusBlock`) · `handoffs/E01-T07a.md` (the builder's and the tester's sections) · D-098, D-108, D-128

**Why.** The desk plans a week at a glance and goes from it into a day (`slice`, `speed`). The week must not say something the day does not: its counts and blocks are the day view's own (`message`: a visit missed or counted wrongly is a wrong picture of the clinic's day).

**Do.**
- **Where:** `/calendar?view=week&day=YYYY-MM-DD`: `day` is any day of the week (the week of the clinic's today when absent); anything but `view=week` is the day view. The page reads `readCalendarWeek.forPage({ day })` for the week (and no day read), `day` through `askedDay` as now. A Day | Week toggle of two links in the header of both views (demo line 232), the active one `aria-current`; each keeps the address's `day`. Previous week, This week and Next week replace Previous, Today and Next in the week view (`week.previous` and `week.next`, Mondays; This week has no `day`); a null one is no link.
- **The filter holds over Day and Week** (the demo's one `filt`): the choice (`ColumnChoice`) moves from `CalendarScreen` into a client parent that holds it and renders the day's screen or the week's, keyed by the clinic as `CalendarScreen` is now (D-098). It starts from the first read's `ownProviderId`. The day screen's reads on use, drawers and "now" line stay as they are and are not in the week. `calendar-screen.test.ts` may change how it mounts the screen; its expectations stay.
- **Which lanes and visits show** (pure, with its own unit tests): each day's counts and blocks use the day view's own rule on that day's columns, `shownColumns(choice, <the day's column ids>)`, so a day in the week shows what its Day view shows. The lanes drawn are those shown on any shown day, in the layout's order. The chips are the day view's, one per week lane; their pressed state and a click go by `shownColumns` and `toggleColumn` over the week's lane ids. The two differ only when the choice names inactive providers alone (E01-T07a tester): days without their column then show every lane, as the Day view does, and no header says 0 for a day that has visits.
- **The header of a day** (a link to that day's view, `?day=`): its weekday and date (UTC-formatted, CLAUDE.md "Dates and times"), then "N appointments" and, when there are any, "· M no-show" from `dayCounts` over that day's shown columns; today's header tinted (a theme token; one derived in `globals.css` if none fits). A closed day says "Closed", with its label when it is a `closed_days` row, and its column is shaded. The line under the title is the day view's own text, "N appointments · M chairs": the days' counts added up, and the lanes drawn.
- **The grid:** `week.grid` for the axis (24-hour labels, D-049), 0.95 px a minute (the demo's `WPX`), a column per shown day, inside it one lane per drawn lane. Shade each day with `outsideHours(day.open, week.grid)`, **not** `day.shaded` (the day's own grid is narrower at times). A day with no column for a lane (an inactive provider with nothing booked that day) draws it empty. A visit is a compact block at its `from`/`to` and `lane`/`lanes`: the patient's last name, the status look of the day view (reuse `day-calendar.tsx`'s, exported, not copied: cancelled and no-show faded and struck through, completed faded), its `title` naming the time, the patient and the treatment (a message-file text). No breaks, no "now" line, no empty-slot click, no New appointment (D-128). The muted line under the grid (demo line 312, in our words). The week is as old as its render: no read on use, and nothing is done from it.
- **A block is a link with a name** that says more than the last name: the time, the full name, the treatment and the status, read by a screen reader (the day view's `sr-only` status), and each lane's list is named by its provider and day.
- **A click on a day header opens that day** (`/calendar?day=D`). **A click or Enter on a block opens that day with the visit's drawer** (`/calendar?day=D&open=<appointment id>`, `prefetch={false}`): the page passes `open` (one lower-case UUID, else none) to the day screen, which opens the drawer when the day it shows holds that visit and says nothing when it does not. The address keeps `open` until the next navigation, so a reload opens the drawer again.
- **The drawer opens once per arrival, never again by itself.** Every booking, status change and move calls `refresh()`, which renders the page again with the same address and a new `view`: a drawer set from each new `view` (as `read` follows `initial.view`) would reopen after the person closed it. Take `open` when the screen mounts, and again only when `open` itself changes.
- **Texts** in `src/i18n/en.json`: the toggle, the week's title (Monday to the last shown day, formatted in UTC, the year when not the current one), the week navigation, the counts' plurals, Closed, the block's title and name, the lane's name, the line under the grid.

**Out of scope.** Breaks, the "now" line, empty-slot clicks, booking and New appointment in the week. A read on use for the week. A week setting or a locale-driven first day (D-128). Changing `layoutDay`, `layoutWeek`, either read or action. The accessibility check on the week (E01-T11's).

**Acceptance.** Rendered tests for the header and grid (as `day-calendar.test.ts`), unit tests for the address's parts (`view`, `open`) and the shown lanes, and one e2e spec, `tests/e2e/calendar-week.spec.ts`, on the production build in all three browsers, on weeks of its own in a year no spec uses (search `tests/e2e` first: 2020, 2026, 2031 to 2042, 2044, 2048, 2052 and 2060 are named or in use), its visits written as the migration role.
- [ ] A week with visits of two providers on three days, one cancelled and one no-show: Week shows Monday to Friday (a Saturday only with hours or a visit that day), the headers' counts are right ("3 appointments · 1 no-show") and equal each day's own count, each visit is in its provider's lane at its time on the shared axis, a closed day says Closed and is shaded, today's header is tinted when today is in the week; an empty week shows its days with 0.
- [ ] The filter: a chip turned off in Day is a lane missing in Week and its visits in no count; turned on in Week it is back in Day; a member linked to a provider opens the week on their own lane. A choice of only an inactive provider's lane: their day shows that visit alone, another day's header counts what its Day view counts (unit or rendered).
- [ ] Previous week, This week and Next week: the Monday start, a week across a year's end, `?day=` of any day shows that week; Day and Week keep `day`; the calendar's first and last week have no link past them. A visit booked in Day shows in Week on the toggle.
- [ ] A day header opens that day's view; a click, and Enter on a focused block, open that day with the visit's drawer and its details; a block of a visit gone by then opens the day with no drawer and no error; a malformed or unknown `open` is ignored; no hydration error in the console on a load with `open`.
- [ ] A drawer opened from the week and closed stays closed after a booking or a status change on that day.
- [ ] By keyboard alone: Tab reaches the toggle, the week links, the chips, the day headers and the blocks in the page's order; each block's accessible name holds time, full name, treatment and status; Escape closes the drawer and the focus is on the day view's block.
- [ ] The Day view behaves as before: `calendar.spec.ts`, `day-calendar*.test.ts` and the booking and drawer specs pass; the only expectation that may move is the header's, for the toggle (say which in the note).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T07c · Calendar: a visit in the week opens its day with the drawer

**Done** (merged by the owner, PR #116, 2026-12-04; about 55 lines of product code with comments against 60; two fix rounds, both a test only: the reviewer's double-click wait and the tester's WebKit prefetch errors; no product defect found; the owner tried it, all fine). (Split from E01-T07b, whose build passed 350 lines before this part, D-128; refined in E01-T07b's Done pass, 2026-12-03, checked against `main` at `a2267a7`.) E01-T07b's builder built it once and it passed in three browsers, then took it out (`handoffs/E01-T07b.md`, "For E01-T07c"; in no commit).

- **Role:** builder · **Risk:** normal (screen code and one address parameter, looked up only among the visits the day's own read returned; no read, action, migration, policy, permission, link-token or consent change, so no area of `test-strategy.md`'s second-review table) · **Depends on:** E01-T07b (Done: the week), E01-T06b (Done: the appointment drawer)
- **Read:** `scope` (Calendar: Week view) · `src/app/(staff)/calendar/page.tsx`, `address.ts` and its test, `calendar-screen.tsx` and its test, `week-calendar.tsx` (`Visit`) and the cases of `week-calendar.test.ts` that read a visit's `href`, `day.ts` (`visitById`), `appointment-drawer.tsx` (`focusBlock`, `onCloseAutoFocus`), `src/ui/double-click-guard.ts` (the comment) · `tests/e2e/calendar-week.spec.ts` · D-128 · `handoffs/E01-T07b.md` (the builder's "For E01-T07c")

**Why.** The desk presses a visit in the week to see or change it, and today lands on the day and must find it and press it again (`speed`). The drawer holds status buttons, so one that opens again by itself, or takes a double click's second press, could change a visit nobody meant to change (`message`).

**Do.**
- **The address** `/calendar?day=D&open=<appointment id>`. `address.ts` gets `askedOpen` (one lower-case UUID, else null) and `visitHref(day, id)`. The week's visit link uses `visitHref`, still `prefetch={false}`; a day header stays `?day=D`. The page passes `open` to `CalendarScreen`; the week view ignores it.
- **The day screen opens the drawer** on `open` when the day it shows holds that visit, in any column (`visitById`); else it shows the day and says nothing. The address keeps `open` until the next navigation, so a reload, or Back to it from the patient's profile, opens the drawer again.
- **Once per arrival, never again by itself.** Every booking, status change and move calls `refresh()`, which renders the page again with the same address and a new `view`. Take `open` when the screen mounts, and again only when `open` itself changes, never from each new `view`. Taking a new `open` and closing a drawer whose visit is gone are one `if` / `else` while rendering, or the second overrides the first.
- The drawer itself is the day's, unchanged: closing it puts the focus on the day's block; Book next visit, the statuses, the move and Restore work as they do from a block.
- The comments that say the drawer is E01-T07c's say what happens now.
- **Existing expectations that move, these and no other** (agent rule 8: the behaviour changes by this task): the visit link's `href` in the two cases of `week-calendar.test.ts` that read it; the address expected after a press or Enter on a visit in `calendar-week.spec.ts` (the "a day and a visit open the day" case and the keyboard case), with the drawer now open there. `calendar-screen.test.ts` may pass `open` when it mounts the screen.

**Out of scope.** Any change to the drawer, its guards, the reads, the layout or the week's look. Opening a drawer by address from anywhere but the week's link. Taking `open` out of the address when the drawer closes.

**Acceptance.** Unit tests for `askedOpen` and `visitHref`, the rendered week's links, one case in `tests/integration/calendar-page.test.ts`, and the e2e cases in `calendar-week.spec.ts` on the production build in all three browsers.
- [ ] The page: `?day=D&open=<id>` hands the day screen that id; a missing, repeated, upper-case or malformed `open` hands it none; `view=week` with `open` is the week.
- [ ] A click, and Enter on a focused visit, in the week open that day with that visit's drawer (the patient's name, the time, the status), the focus inside it. A reload opens it again. No console or hydration error on a load with `open`.
- [ ] A visit gone since the week was read, and an unknown or malformed `open` typed in the address, show the day with no drawer and no error.
- [ ] A drawer opened from the week and closed stays closed after a status change made in it before closing, after a status change on another visit of that day, and after a booking there (close with the drawer's Close button: after a change the first Escape goes to the toast).
- [ ] By keyboard: Enter on a week visit, then Escape: the drawer closes and the focus is on that visit's block on the day.
- [ ] A double click on a week visit, 80 and 250 ms between the presses, for a visit under where the drawer comes (the week's last day) and one under the overlay (its first): the day shows with the drawer open, and no appointment is written or changed.
- [ ] The Day view and the week behave as before otherwise: `calendar.spec.ts`, the drawer specs and the rest of `calendar-week.spec.ts` pass, with no expectation moved beyond those named above.
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T08a · Settings: the page and the clinic's details

- **Role:** builder · **Risk:** normal (a screen and a form: no table, migration, policy, permission,
  wrapper or login change) · **Depends on:** E01-T01a, E01-T01b, E00-T04a … E00-T04e, E00-T05b (all
  Done). Runs beside E01-T04a, in a second checkout (board, "Now"; owner, D-110)
- **Read:** `scope` (Navigation and roles; Settings) · `design-ref` (demo lines 746–757; logic
  1912–1914) · `data-model` (`clinics`) · D-015, D-097, D-098, D-101, D-110 · the architect section of
  `handoffs/E01-T08a.md`

**Why.** After `clinic:create`, only the database can change a clinic's details. Its name and phone
go into every message (E02), and its time zone places every visit and every send: a zone saved wrong
puts a reminder an hour off for half the year. Split from E01-T08 (D-110).

**Do.**
- **The Settings page** (`/settings`), the owner's alone (`settings.manage`): it renders
  `<PageClinic>`, answers anyone else with `notFound()` as the new-patient page does, and reads with a
  `staffRead` naming `settings.manage`. Its tabs (`Tabs`; the demo's, line 753) hold one tab now,
  **Clinic**; each later tab comes with its task (Opening hours E01-T08b, Providers and Treatment
  types E01-T09, Staff E04-T02, Message channels E03-T06), none shown before.
- **The Clinic tab:** one `StaffForm` with name, phone, address, email, time zone, language, currency
  and phone country, filled from the clinic's row, keyed by the page's clinic (D-098). The name is
  required; the phone is read with the form's own phone country (`readPhone`, D-097) and stored in
  E.164, and shown as the clinic writes it (`phoneAsWritten`), both exported from `@/modules/patients`,
  never copied; the email trimmed and lower-cased. Zone, language, currency and phone country are the
  browser's own select (`NativeSelect`), offering the values their checks take; a stored value the
  options lack is offered as it is, so a save never changes a field nobody touched. Country and
  currency names through `Intl.DisplayNames` (data, as a formatted date is), languages' from the
  message file.
- **The checks.** What the input alone settles is the schema's, at its field (D-098):
  `newClinicProblems()` for name, zone, country, currency and language, the one check `clinic:create`
  makes, and the phone read with the input's country. The zone's database check (below) is the
  handler's refusal, shown above the button, naming the field.
- **A zone both the database and Intl know, by its name** (E00-T05b review, `message`; D-110): one of
  PostgreSQL's region names (`pg_timezone_names`, `Area/Location`, none under `Etc/`) or `UTC`, found
  in any case and stored as PostgreSQL spells it (`europe/skopje` → `Europe/Skopje`), and one Intl
  knows. So no fixed offset: a clinic saved with `+01:00` never moves to summer time, and PostgreSQL
  reads that text as an hour west of UTC where Intl reads it east; nor `Etc/GMT-1`. Intl's own list is
  not the source: it lacks `UTC` and `Europe/Kyiv`, and spells 18 zones the old way (`Europe/Kiev`,
  `Asia/Calcutta`), which the database does not know. One function in `tenancy`, for this form and for
  `clinic:create`: `createClinic()` checks the zone in its transaction and stores PostgreSQL's
  spelling, the script naming `--time-zone` when it refuses and writing nothing; `newClinicProblems()`
  also refuses a zone Intl reads as an offset, before anything connects. `docs/runbook.md`'s
  `--time-zone` line says so.
- **The save** (`tenancy`): one function that sets the eight details and `updated_at` (from `now`) by
  name, never `status` (the clinic's pause, the operator's, D-030) or `settings` (E02-T06, E03-T06).
  One audit row, `clinic.updated`, its entity the clinic, its metadata the names of the fields
  changed (as values: a key that is a personal field name fails `audit.record`). The next page shows
  what was saved: the sidebar's clinic name, every time in the new zone.
- **One test changes (owner, 2026-10-12):** `tests/integration/staff-pages.test.ts` opens every staff
  page as a front-desk member and expects each to render; for `/settings` it now expects "not found"
  for that member, in each case that opens every page, and a new case opens it as an owner. No other
  expectation of it changes (agent rule 8).

**Out of scope.** The calendar and everything E01-T04a changes beside this task (D-110):
`src/app/(staff)/calendar/`, `src/lib/calendar-day.ts` and `src/db/seed/seed-day.ts` with their tests,
the day's reads it adds to `src/modules/scheduling/`, `src/modules/tenancy/` and
`src/modules/patients/` (and `list.ts`'s `dayInZone`), the provider tints in `src/app/globals.css`,
`CLAUDE.md`'s `src/lib/` line. Opening hours and closed days (E01-T08b: the calendar reads their
tables). `clinics.settings` and its typed accessor (E02-T06). The database's guard on `status`
(E02-T01). The demo's City field (one `address`) and "Booking link for patients" (D-024). Adding the
page to the accessibility check, which holds no E01 screen yet.

**Acceptance.**
- [ ] The owner's changes are saved and audited, one row per save; an empty name, an impossible
      phone, an email that is no email, and a currency, language or phone country the checks refuse
      are each shown at their field, with nothing saved (tests).
- [ ] The zone, in the form and in `clinic:create`: `+01:00`, `Etc/GMT-1` and `Europe/Kiev` (Intl
      knows it, the test database does not) refused; `europe/skopje` saved as `Europe/Skopje`; `UTC`
      and `Europe/Kyiv` taken (unit and integration tests).
- [ ] A dentist, a hygienist and the front desk cannot open Settings or change anything: the page
      answers "not found" and each action `forbidden` (`src/app/action-permissions.test.ts`, the page
      test above).
- [ ] A save changes its own clinic only, and of it only the eight details and `updated_at`: `status`
      and `settings` stay as they were, another clinic's row unchanged (integration test, two clinics).
- [ ] After another zone is saved, every appointment keeps its moment (`starts_at`, `ends_at`
      unchanged) and the next page reads the new zone (integration tests). The calendar's side is
      E01-T08b's.
- [ ] The clinic's new name shows in the sidebar on the next page; "Try it" steps for the owner.
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T08b · Settings: opening hours

- **Role:** builder · **Risk:** normal (a form on a table the app role already writes, migration 0002:
  no table, migration, policy, permission, wrapper or login change) · **Depends on:** E01-T08a (the
  page and its tabs), E01-T04a (the calendar that shows the hours; `tenancy`'s reads) (both Done).
  Runs beside E01-T04b, in the second checkout (owner, D-111)
- **Read:** `scope` (Settings; Calendar) · `design-ref` (demo lines 770–777; logic 1847, 1919) ·
  `data-model` (`clinic_hours`) · D-098, D-110, D-111 · the architect section of `handoffs/E01-T08b.md`

**Why.** The calendar shades the hours a clinic is closed and counts % booked from its opening hours
(E01-T04a); today only the seed sets them. And the clinic's phone goes into every message (E02): a
phone country changed in Settings must not change the number by itself (E01-T08a, `message`). Split
from E01-T08 (D-110), and again (D-111): the closed days are E01-T08c.

**Do.**
- **The Opening hours tab** (demo lines 770–777), after Clinic: each weekday, Monday first, open or
  closed (a `Switch`) with its opening and closing time; one `StaffForm` for the week, keyed by the
  page's clinic (D-098), filled from `openingHours()`. A time is the browser's own select
  (`NativeSelect`) in steps of 15 minutes from 00:00 to 23:45, as the demo's booking times are (logic
  1847): its value `HH:MM`, its label through next-intl's formatter, as the calendar's hour labels
  are, so E01-T04b's 24-hour clock reaches it. A stored time the options lack (08:10) is offered as it
  is, so a save never changes a weekday nobody touched (the zone's rule in E01-T08a).
- **The checks** are the schema's, each at its field (D-098): an open weekday needs both times, and
  its closing after its opening; a closed weekday's times are not read. Every field is a flat name the
  schema declares (`action-input.ts` shows any other key as `*`).
- **The save** (`tenancy`): one function that writes the week and nothing else: a row per open
  weekday, inserted or updated with `updated_at` from `now`; no row for a closed one
  (`data-model.md`). One audit row, `clinic.hours_updated`, its entity the clinic, its metadata the
  weekdays changed (their ISO numbers). The clinic's row is locked while it runs, as
  `saveClinicDetails` does, so two saves at once each name their own changes and neither ends on a
  duplicate weekday. The next page shows the new hours: the calendar's shading and % booked.
- **The clinic's phone keeps its number** (E01-T08a's builder, `message`; D-111): the Clinic tab shows
  the stored phone with its country code (`+389 70 001 402`), formatted by `@/modules/patients`, where
  the phone package is (D-097), never copied. A phone country changed in the same save then leaves the
  number as it was; a number typed without its code is still read with the form's country, as the
  line under Phone country says.

**Out of scope.** Closed days (E01-T08c). Lunch and other breaks: provider breaks, E01-T09 (D-018).
Quiet hours (E03-T06). Moving or warning about the appointments outside new hours (the calendar still
shows them). What E01-T04b changes beside this task (D-111): `src/app/(staff)/calendar/`,
`src/i18n/request.ts` (the 24-hour clock), `activeMembership()` and its callers, the patient list's
times and their tests, `CLAUDE.md`'s "Dates and times". The page in the accessibility check and in a
journey (E01-T11).

**Acceptance.**
- [ ] Opening hours saved per weekday, a closed weekday without a row; an open weekday without both
      times, or closing at or before its opening, refused at its field, with nothing saved; a weekday
      stored as 08:10 kept by a save that does not touch it; one audit row per save, naming the
      weekdays changed (tests).
- [ ] A dentist, a hygienist and the front desk cannot change the hours: the action answers
      `forbidden` (`src/app/action-permissions.test.ts`).
- [ ] A save changes its own clinic's hours only, another clinic's unchanged (integration test, two
      clinics); two saves at once both succeed, the second after the first, each naming only its own
      changes (integration test).
- [ ] Settings and the calendar together: a weekday closed and hours changed in Settings show on the
      calendar's day (its read after the save: closed, the shaded parts, % booked), and a zone saved in
      the Clinic tab moves the day's appointments to the new zone's times, each keeping its moment
      (integration tests).
- [ ] The clinic's phone is shown with its country code; with the phone country changed and the phone
      left as shown, the stored number stays; a number typed without its code is read with the new
      country (tests).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T08c · Settings: closed days

**As built** (Done 2026-10-19, merged 2026-10-14, PR #66; D-115): as planned, about 380 lines of product
code with comments. Also: whenever the list's rows change, it takes no pointer click for a second
(`SETTLE_MS`), so a double click's second press reaches no Remove that a row's leaving moves under the
pointer (the tester's finding); the keyboard is never held, and after a Remove it is on the section's
heading. Merged with the delta review's change open: with the heading above the window, that focus
scrolls another day's Remove under the pointer before the guard starts. That is E01-T08d (owner,
D-115). The layout, which the demo lacks, is kept, and each Remove stays teal (owner, 2026-10-19). The
text below is the plan as it was.

- **Role:** builder · **Risk:** normal (a list and two small forms on a table the app role already
  writes, migration 0002: no table, migration, policy, permission, wrapper or login change) ·
  **Depends on:** E01-T08b (the Opening hours tab it joins), E01-T04a (both Done). Runs beside
  E01-T05, in the second checkout (owner, D-112)
- **Read:** `scope` (Settings; Calendar) · `data-model` (`closed_days`) · D-029, D-098, D-111, D-112 ·
  the architect section of `handoffs/E01-T08c.md`

**Why.** A holiday closes the clinic for the day: the calendar shows it closed (E01-T04a), and quiet
hours will count it as a quiet day, so no reminder goes out on it (D-029, E03-T06). Today only the
database can add one. Split from E01-T08b (D-111).

**Do.**
- **Closed days**, on the Opening hours tab under the week, outside the week's form (a form holds no
  other form): the clinic's closed days from its today on, by date, each with its label and a Remove
  button, or one line when none is ahead; one added by its date (the browser's own date field) and a
  label. A client component keyed by the page's clinic (D-098), its rows read with `settings.manage`,
  as the week is. After an add, its two fields are empty again. The section's line says what a closed
  day does today, the calendar shows it closed, and nothing about messages, which come later (E02,
  E03-T06).
- A closed day is a calendar date, never a moment: shown from `YYYY-MM-DD` in UTC (`CLAUDE.md`, Dates
  and times); the clinic's today from `dayInZone()` (`src/lib/calendar-day.ts`) with the clinic's zone
  (`tenancy.clinicPlace()`) and the wrapper's `now`. Today itself may be added and removed.
- **The checks:** a date that is no date (`isCalendarDay`) and an empty label (trimmed, at most 100
  characters) are the schema's, at their fields. A date already closed (`already_closed`) and one
  before the clinic's today (`in_the_past`) are the handler's refusals, shown above the button with a
  text that names the Date field (D-098; a refusal's text is fixed per code, so it never repeats the
  date typed); so is a Remove of a day no longer closed (`not_closed`: removed in another tab) or of one
  before the clinic's today. A date before today is refused before any query: `isCalendarDay` takes
  `0000-01-01`, which PostgreSQL does not.
- **The writes** (`tenancy`): add one, an insert that does nothing when the clinic has the date already
  (its unique key, migration 0002), answered `already_closed`, so a date closed meanwhile in another tab
  is the same refusal, never a failure; remove one by its date, none removed answered `not_closed`. No
  lock on the clinic's row: the key settles two adds at once. Each audited,
  `clinic.closed_day_added` or `clinic.closed_day_removed`, its entity the clinic, its metadata the
  date, never the label (free text). Each Remove is its own small `StaffForm` (the date hidden, the
  button its Send), so it sends the frame's clinic and answers one way (D-092). When one is done, the
  page is rendered again (`refresh()`, as the other saves): the list, and the calendar's next read.

**Out of scope.** Past closed days: not listed, added or removed. A half day (a closed day closes the
whole day). Moving or warning about the appointments on a day closed later (the calendar still shows
them). Quiet hours (E03-T06), which read the closed days. Any change to the calendar, which shows a
closed day already (E01-T04a) and which E01-T05 changes beside this task (D-112). The page in the
accessibility check and in a journey (E01-T11).

**Acceptance.**
- [ ] A closed day added and removed, one audit row each, naming the date and never the label; a date
      that is no date, and an empty or too long label, shown at their fields; a date already closed and
      one before the clinic's today refused above the button, with nothing saved; a Remove of a day no
      longer closed, or of one before the clinic's today, refused (tests).
- [ ] A dentist, a hygienist and the front desk can neither read, add nor remove closed days: each
      action answers `forbidden` (`src/app/action-permissions.test.ts`).
- [ ] A change touches its own clinic's closed days only: another clinic's row for the same date
      unchanged (integration test, two clinics).
- [ ] A closed day added in Settings shows on the calendar's day (its read: closed, with its label),
      and removing it opens the day again (integration test).
- [ ] In a zone behind UTC (tests that name `America/New_York`): at 22:00 on the 14th there (the 15th
      in UTC), the 14th is still the clinic's today, listed and accepted, and the 13th refused; a closed
      day shows on its own date, never the day before.
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T08d · Settings: a double click on a closed day's Remove changes nothing else, wherever the page scrolls

- **Role:** builder · **Risk:** normal (a screen: the closed days' client component and its e2e checks;
  no action, wrapper, `StaffForm`, query, table or migration) · **Depends on:** E01-T08c (Done). Runs
  after E01-T10, before E01-T11 (owner, D-115)
- **Read:** D-107, D-115 · `handoffs/E01-T08c.md`: the reviewer's delta review (its required change
  1), fix round 1's and fix round 2's builder sections · the architect section of
  `handoffs/E01-T08d.md`

**Why.** A closed day opened by mistake is one the calendar offers for booking and, from E03-T06, one
reminders go out on (D-029). E01-T08c's guard stops a double click's second press from removing a
second day when the rows move, but not when the page scrolls first: with the list's heading above the
window, the focus a Remove moves to the heading scrolls the page before the guard starts, and the
second press lands on another day's Remove (its delta review: Chromium and Firefox) or, higher in the
window, on the week's form. From E01-T08c's last review (`message`, D-115).

**Do.**
- **A double click's second press on the closed days changes nothing** (`message`): whatever the first
  press's answer moves or scrolls under the pointer in the second after it (another day's Remove, the
  week's switches, times and Save, the add form), the second press reaches none of it, with the list's
  heading above the window too. The way is the builder's: for example, the focus moved to the heading
  only in the commit that starts the guard, a guard from the moment a Remove is sent, or a pointer's
  Remove that scrolls nothing.
- **The keyboard keeps its place:** after a Remove the focus is on the section's heading, shown in the
  window, and Tab goes on from there; no guard holds the keyboard (E01-T08c).
- **The checks** in `tests/e2e/closed-days.spec.ts`, beside E01-T08c's: days of each browser's own,
  `inTurn`, the second click the page's own, made at the event it means (fix round 2; D-107), so no
  lateness of Playwright's decides a result.

**Out of scope.** The guard's cost, a deliberate click dropped for a second with no cue (E01-T08c's
tester and delta review: within the trade-off). The add form's double click in WebKit ("Fill this in."
on the emptied form, nothing saved; E01-T08c tester, `none`). A `min` on the date field (E01-T08c
review, `none`). A quieter Remove (owner, D-115). The drawers' and dialogs' guard (E01-T05c).

**Acceptance.**
- [ ] With 16 closed days or more, a 1280 × 800 window and the list's heading above it (the delta
      review's case): one click on a day's Remove, then the page's own click where the pointer rests at
      each moment something moves under it (the heading's `focus`, each `scroll` of the window, the
      row's leaving), at three heights in the window, the highest where the scroll brings the week's
      form under the pointer: one request sent, that day removed, every other day still closed, no
      weekday's switch or time changed. Red on today's `main` (`931ba96`) in Chromium and Firefox
      (e2e, three browsers; where WebKit's layout brings no control under the pointer, the check says
      so and asserts the rest).
- [ ] By keyboard, Enter on a Remove with the heading above the window: that day removed, the focus on
      the heading and the heading in the window; Tab then reaches the first day's Remove (e2e).
- [ ] E01-T08c's three double-click checks stay green, unchanged (rule 8).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T09 · Settings: providers and treatment types

Split in three (D-118), E01-T09b split again (D-119), E01-T09c split again (D-120): E01-T09a,
E01-T09b, E01-T09d, E01-T09c and E01-T09e, the next five sections, in that order. Every field of them is a select, a text, a checkbox or a range, so
none is a number field and the number texts (E00-T04c) wait for the first one, on the Discovered list.

---

### E01-T09a · Settings: treatment types

**As built** (Done 2026-10-28, PR #80): as planned, but about 940 lines of product code with comments
against the 300 estimated (D-119), no fix round. Also: the one-active-type-per-name rule is kept under
a transaction advisory lock of the clinic's catalogue (a clinic with no type has no row to lock), the
names compared in JavaScript so a database that does not lower Cyrillic still sees one name; a second
press on a type's state is refused (`already_inactive`, `already_active`), no audit row; a price above
the column's integer is `price_too_high`; the length schema takes any whole 1–1440 minutes, as the
select keeps a type's own length outside its steps. Left as known: a double click on Add sends the
empty form that replaces it (Discovered, `speed`; the closed days' add the same). The layout, which the
demo lacks, is kept (owner, 2026-10-28). The text below is the plan as it was.

- **Role:** builder · **Risk:** normal (a Settings tab and its actions, as E01-T08c's; no wrapper,
  `StaffForm`, permission, policy or table change) · **Depends on:** E01-T08a (the Settings page and
  its tabs), E01-T05a (the drawer that offers the types) — both Done
- **Read:** `scope` (Settings) · `data-model` (`treatment_types`, Conventions: money) · `design-ref`
  (demo line 1518, the treatments; "Screens the demo does not have") · D-043, D-093, D-098, D-110,
  D-113, D-118 · the architect section of `handoffs/E01-T09a.md`

**Why.** The catalogue is what the booking drawer's chips and lengths come from, and a clinic made by
`clinic:create` has none, so it books nothing (E01-T05a). Split from E01-T09 (D-118). About 300 lines
of product code with comments, sized from E01-T08c.

**Do.**
- **A Treatment types tab** on Settings, after Opening hours: the clinic's types, the active ones then
  the inactive, each by name; each row its name, its length, its price when it has one, "Needs
  aftercare" when set, and "Inactive" on an inactive one.
- **Add and edit** (one `StaffForm` each; the edit opens from the row): the name (required, trimmed,
  at most 100 characters); the length, the browser's own select (`NativeSelect`) from 5 to 240
  minutes in steps of 5, a type's own length outside them kept as its first choice (as the drawer's
  lengths, `booking-choices.ts`); the price, optional, a text field in the clinic's currency
  ("1500", "12.50"); "Needs aftercare", a checkbox. The schema checks the price's form (digits, at
  most two decimals after `.` or `,`; at its field); the handler turns it into minor units with the
  currency's own digits and refuses decimals the currency has none of (`price_decimals`, above the
  button, its text naming the field, D-098). `aftercare_priority` is left as it is (E06).
- **A second active type of the same name** (trimmed, any case) is refused: `name_taken`, above the
  button. Two at once: one is refused (the clinic's types locked in one order, or a check the second
  insert waits on).
- **Make inactive and active again**, never delete (`data-model.md`): a `StaffForm` of its own in the
  row, the id hidden, as a closed day's Remove (`settings/closed-days.tsx`). A double click's second press changes nothing (`message`: the row
  re-sorts, so another row's button, or this one as its opposite, comes under the pointer): the list
  takes no pointer click for a moment after its rows change, as the closed days' list does
  (`SETTLE_MS`, `settings/closed-days.tsx`; a page scrolled under the pointer is E01-T08d's case, not
  this task's). Making a type active again is refused when an active one has its name (`name_taken`).
- `scheduling` functions through its index: every type of the clinic (for Settings), add, change,
  set active; each sets `updated_at` from `now`. Audit rows of ids: `treatment_type.created`,
  `treatment_type.updated`, `treatment_type.deactivated`, `treatment_type.activated`.
- A change to a type does not touch the appointments booked with it: their title and length stay.

**Out of scope.** Providers and breaks (E01-T09b, E01-T09d, E01-T09c). The aftercare priority and texts (E06).
Numbers' own error texts (D-118: no number field here).

**Acceptance.**
- [ ] A type added on the tab is offered in the booking drawer with its length; a type made inactive
      is not, and a booking sent with it is refused (`treatment_not_bookable`, as today); its past
      appointments keep their title (integration; e2e, three browsers: add, then book with it).
- [ ] A double click on a row's Make inactive (80, 150 and 250 ms between the clicks) changes one
      type, once (e2e, three browsers).
- [ ] Edit keeps appointments already booked unchanged (integration).
- [ ] A price: "12.50" in a two-digit currency is stored as 1250, "1500" as 150000; "12.5" as 1250;
      decimals in a currency without them refused above the button; "12.345", "-5" and "abc" shown at
      the field; empty stores none (unit and integration).
- [ ] A second active type of the same name, any case, refused (`name_taken`), also when two are
      sent at once and when an inactive one is made active again (integration).
- [ ] Every change writes one audit row of ids; only `settings.manage` may read or change, every new
      action in `action-permissions.test.ts` (unit; integration as each role).
- [ ] A user of clinic A cannot change clinic B's type by its id (integration: refused, nothing written).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T09b · Settings: providers, the list and add

**As built** (Done 2026-10-28, PR #82): as planned, about 470 lines of product code with comments
against the 650 estimated, no fix round, no finding of the reviewer, the tester or the delta review.
Also: a provider's name may repeat (two people may share one), so the handler refuses nothing and the
form has no `refusals`; the hue "360" is `too_big` and reads "This is too long." (the number texts wait,
D-118), only a crafted request can send it. The layout and the plain colour range, which the demo
lacks, are kept (owner, 2026-10-28); a hue track on the range is struck. The text below is the plan as
it was.

- **Role:** builder · **Risk:** normal (a Settings tab and its actions, as E01-T09a's; no wrapper,
  `StaffForm`, `StaffField`, permission, policy or table change) · **Depends on:** E01-T09a (the tab
  pattern it repeats), E01-T04a (the calendar its criteria name) — both Done
- **Read:** `scope` (Settings) · `data-model` (`providers`) · `design-ref` (Provider colours; "Screens
  the demo does not have") · D-019, D-093, D-098, D-118, D-119 · the architect section of
  `handoffs/E01-T09b.md`

**Why.** A clinic made by `clinic:create` has no provider, so it books nothing (E01-T05a), as it had no
treatment type before E01-T09a. The first half of the providers (D-118); the second is E01-T09d
(D-119). About 650 lines of product code with comments, sized from E01-T09a's measured 940 for a tab
with four fields, an edit dialog and a row button (its estimate was 300).

**Do.**
- **A Providers tab** on Settings, before Treatment types: the clinic's providers in the calendar's
  order (`sort_order`, then name, then id), each its name, short name, kind, chair and a swatch of its
  colour, and "Inactive" on an inactive one (none can be made so before E01-T09d); one line that says
  none yet for an empty list. No button in a row yet.
- **Add:** one `StaffForm` under the list, as the treatment types' (E01-T09a): name (required,
  trimmed, at most 100 characters), short name (required, trimmed, at most 12), kind (the browser's own
  select: dentist, hygienist, other), chair label (required, trimmed, at most 100), colour: an
  `<input type="range">` from 0 to 359, the stored hue, starting at 200 (the theme's own), with the
  provider's tints beside it. The hue arrives as a text of whole digits and the schema reads it as
  E01-T09a's length is (a text, then a number, a problem at the field through `ctx.addIssue`): no number
  field (D-118). A new provider goes last: `sort_order` one above the clinic's highest, 0 for its first.
- **The tints** are the theme's (`globals.css`: `--color-provider-tint`, `-edge`, `-strong`, `-ink`
  read `--provider-hue`, which the swatch's element sets inline); no new colour. They follow the range
  as it is dragged (a client component); the form sends the hue.
- `scheduling` functions through its index: every provider of the clinic with its kind (a read of
  Settings' own: `listProviders` and its `Provider` serve the calendar and stay as they are), and add,
  which sets `created_at` and `updated_at` from `now`. No lock for the order: two adds at once may share
  a `sort_order`, which the calendar's order breaks by name and id and E01-T09c's move renumbers
  (D-119). Audit row of ids: `provider.created`.
- The calendar and the drawer change nothing: a new provider is a column and a choice through what they
  read today. The Settings page's comment names the tabs to come: Providers is no longer one.

**Out of scope.** Changing a provider, making one inactive or active again (E01-T09d). The order and
the breaks (E01-T09c). Linking a login to a provider (Staff, E04-T02). A provider's own working hours.

**Acceptance.**
- [ ] A provider added on the tab is a column on the calendar and a choice in the booking drawer, and
      books (integration; e2e, three browsers: add, then book with it).
- [ ] The first provider of a clinic with none has `sort_order` 0, the next one above the highest. A
      name or short name empty or too long, a chair empty, a hue outside 0–359 or not whole digits:
      shown at its field, nothing written (unit and integration, a crafted request too).
- [ ] The colour range's value is the stored hue and the swatch follows it (component).
- [ ] The tab lists the clinic's providers with kind, chair and swatch in the calendar's order, an
      inactive one with "Inactive" (integration, with an inactive one the test makes).
- [ ] Every add writes one audit row of ids (metadata `{}`); only `settings.manage` reads or adds, each
      new action in `action-permissions.test.ts`; clinic B's providers are not in clinic A's list
      (unit, integration as each role).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T09d · Settings: change a provider, make one inactive and active again

**As built** (Done 2026-10-28, PR #84): as planned, about 510 lines of product code with comments
against the 550 estimated, no fix round, no finding of the reviewer, the tester or the delta review.
Also: `ProviderFields` is exported for its component test; the kind's hidden field sends the stored
kind beside the disabled select; `visitsAhead` counts a visit `arrived` or under way. The layout is
kept (owner, 2026-10-28). One narrow race is left (Discovered, `data`, → E04-T00): the kind lock
reads the logins' links before it locks the provider's row, which cannot matter before E04-T02 links
a login. The text below is the plan as it was.

- **Role:** builder · **Risk:** normal (a Settings tab's row actions; the kind of a provider linked to
  a login is locked, so no one's permission changes, owner, D-118; no wrapper, `StaffForm`, permission,
  policy or table change) · **Depends on:** E01-T09b (the Providers tab), E01-T09a (the row buttons and
  their settle) — both Done
- **Read:** `scope` (Settings) · `data-model` (`memberships`, `providers`) · D-051, D-091, D-093,
  D-098, D-118, D-119 · the architect sections of `handoffs/E01-T09b.md` (the Ready pass and the Done
  pass, 2026-10-28) and its builder section

**Why.** A clinic's chairs and people change: a new name, a dentist who leaves. Split from E01-T09b
(D-119). About 550 lines of product code with comments, sized from E01-T09b's measured 470 for the add
half and E01-T09a's 940 for the whole of a tab; D-119 revisits the split above 650.

**Do.**
- **Edit** in each row, inactive ones too (a leaving person's name may change): the fields of the add
  form in a dialog (E01-T09a's, `EditType`), colour range and tints as the add form's (`ColourField`,
  exported by `providers.tsx`; its `ProviderFields` starts empty and takes the values to start with, as `TypeFields`
  does).
- **A provider linked to a login** (`memberships.provider_id`, a membership of the clinic active or
  disabled): the kind is shown and cannot be changed, with a line that says why; the handler refuses a
  kind that differs from the stored one (`provider_linked`, above the button), as an owner's aftercare
  approval follows a linked dentist's kind (D-051, owner, D-118). A disabled select sends nothing, so the
  dialog sends the kind in a hidden field and the handler accepts the stored one with the other fields.
  The auth module says which of the clinic's providers are linked: a function through its index that
  takes the `tx` (module rule 1; the app role may read `memberships`, under its policy), whose answer
  the Settings page reads in a `staffRead` of its own (`readProviders` and its tests stay as they are)
  and hands to the tab; the handler reads it again in its own transaction, so a crafted request cannot
  skip the check.
- **Make inactive and active again**, never delete: a `StaffForm` of its own in the row with the id
  hidden, as E01-T09a's, with the same double click guard (the list takes no pointer click for
  `SETTLE_MS` after its rows change: here the row does not move, but its button turns into Make active
  under the pointer, which is the same hazard). The keyboard goes to the section's heading after a
  change, as there. A second press on a state is refused (`already_inactive`, `already_active`), no
  audit row; the state is set by an update that holds only for the other state, so two presses at once
  change it once.
- **An inactive provider** gets no new booking (`provider_not_bookable`, as today) and keeps every
  appointment. A provider with visits ahead is made inactive and the toast says how many stay booked
  (owner, D-118). A visit ahead is one that is not cancelled, no-show or completed and ends after
  `now` (as `lastAndNextVisits` counts a visit under way). The action's answer carries the count and
  the row form's `onDone(value)` shows it with `useToast()` in place of `doneMessage`'s (`StaffForm`
  shows `doneMessage` first and calls `onDone` after it; one toast shows at a time, the next replaces
  it; `StaffForm` is not changed, D-093); the text is an ICU plural in `en.json`. With none ahead,
  `doneMessage` stands. The calendar shows them on their days, as it does today. A linked one is made
  inactive too, and its login keeps its access (owner, D-118): nothing of `memberships` changes, and the
  calendar already shows every column on a day where a member's own column is missing (`shownColumns`).
- `scheduling` functions through its index: change, set active, the count of visits ahead (`now`
  passed in); each sets `updated_at` from `now`. Audit rows of ids: `provider.updated`,
  `provider.deactivated`, `provider.activated`.

**Out of scope.** The order and the breaks (E01-T09c). Linking a login to a provider and its access
(Staff, E04-T02). Moving a leaving provider's visits (D-118, "Revisit if"). The add form's double click
(Discovered, `speed`, → E01-T11): repeat the pattern, do not fix it, and it is no finding of this task.
A shared hook for the settle: it is copied a third time as the treatment types' is, and the two tabs'
files stay as they are.

**Acceptance.**
- [ ] A provider's name, short name, kind (when not linked), chair and colour changed on the tab show
      on the calendar's column and in the drawer; appointments already booked are unchanged
      (integration; e2e).
- [ ] A linked provider's kind cannot be changed (the field locked; a crafted request refused as
      `provider_linked`, nothing written); the same kind saves with the other fields; making them
      inactive leaves the login as it was (the membership and `clinics_for_user()` unchanged;
      integration). The Edit of a seeded linked provider shows the kind locked (e2e, opened and closed,
      nothing saved).
- [ ] A provider made inactive: not a column on a day without their visits, not a choice in the
      drawer, a booking with them refused (`provider_not_bookable`), their visits ahead still booked
      and on the calendar, and the toast names how many; a cancelled, no-show or past visit is not
      counted; made active again, all of it back (integration; e2e, three browsers).
- [ ] A double click on a row's Make inactive (80, 150 and 250 ms between the clicks) changes one
      provider, once (e2e, three browsers).
- [ ] Every change writes one audit row of ids; only `settings.manage`; every new action in
      `action-permissions.test.ts`; clinic B's provider by its id refused, nothing written (unit,
      integration).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T09c · Settings: the providers' order

- **Role:** builder · **Risk:** normal (a Settings tab's row buttons; no wrapper, `StaffForm`,
  permission, policy or table change) · **Depends on:** E01-T09d (the Providers tab, its row buttons
  and their settle) — Done
- **Read:** `scope` (Settings) · `data-model` (`providers`) · D-093, D-119, D-120 · the architect
  section of `handoffs/E01-T09c.md` ("what is already there") · `handoffs/E01-T09d.md`, its builder
  section

**Why.** The calendar's columns follow the clinic's order, and a new provider is always last
(E01-T09b). A clinic wants its dentist before its hygienist. Split from the old E01-T09c (D-120): the
order alone, about 220 lines of product code with comments (the module 60, the action 45, the tab 75,
texts and page 40); the weekly breaks are E01-T09e.

**Do.**
- **Up and Down** in each row, for every provider, inactive ones too (their place is kept for when they
  are made active): each a `StaffForm` of its own with the provider's id and the direction hidden,
  beside Edit and Make inactive, named as those are (the row's group is labelled with the provider's
  name). The first row has no Up and the last no Down: the button is not rendered, and the other
  buttons stay where they are (the builder proposes the layout in the note, rule 10). The same
  double-click settle as the other row buttons (the list takes no pointer click for `SETTLE_MS` after
  its rows change; here the row itself moves under the pointer, so a second press would move the
  provider again), and the keyboard goes to the section's heading after a move, as there.
- `scheduling.moveProvider(tx, { providerId, direction }, now)` through the index: it locks every
  provider of the clinic in one statement (`for update`, ordered by `id`, so two moves cannot wait on
  each other), reads the order as the calendar does (`sort_order`, name, id), swaps the provider with its
  neighbour in that list and writes `sort_order` = position (0, 1, 2 …) of every provider whose value
  differs, `updated_at` from `now`. So providers that share a `sort_order` (two adds at once, D-119)
  are numbered apart by the first move. A provider not in the clinic is `not_found`, one with no
  neighbour that way `already_first` or `already_last`: refused, nothing written, no audit row.
- The action `moveProvider` in `provider-actions.ts`: `settings.manage`, input a UUID and
  `up` or `down`, the three refusals as codes shown above the button, one audit row `provider.moved`
  about the provider (metadata `{ direction }`, ids and codes only), `refresh()` when it is done, a
  short `doneMessage` ("Provider moved."). The calendar's columns, the filter chips and the booking
  drawer's provider select read `listProviders`, in the same order, so they follow with no change
  there (a test shows it).

**Out of scope.** The weekly breaks (E01-T09e). Dragging a row. A new provider's place (last,
E01-T09b). The keyboard staying on the moved row (it goes to the heading, as after Make inactive;
D-120, "Revisit if"). A shared hook for the settle: it is copied a fourth time and the tabs' files stay
as they are.

**Acceptance.**
- [ ] Up and Down change the tab's order, the calendar's columns and the drawer's provider select; the
      appointments are unchanged (integration; e2e, three browsers).
- [ ] The first row has no Up and the last no Down (component); a crafted request for either is
      `already_first` or `already_last`, a provider of clinic B or an unknown id `not_found`: nothing
      written, no audit row (integration).
- [ ] Two moves at once, of different providers and of the same one, leave every provider in exactly
      one place, the positions 0 … n−1 each once; providers that shared a `sort_order` are numbered
      apart (integration, concurrent transactions).
- [ ] An inactive provider is moved as an active one is, and stays inactive (integration).
- [ ] A double click on Up or Down (80, 150 and 250 ms between the clicks) moves the provider one step,
      once (e2e, three browsers).
- [ ] Every move writes one audit row of ids; only `settings.manage`; the action is in
      `action-permissions.test.ts` (unit, integration as each role).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T09e · Settings: the providers' weekly breaks

**Done** (refined by the architect when E01-T09c was Done, 2026-10-28, D-120; merged 2026-10-28, PR #88).

- **Role:** builder · **Risk:** normal (no area of `test-strategy.md`'s table: no tenant table, login, permission, link or message changes) · **Depends on:** E01-T09c (Done: the row buttons; the tab's file)
- **Read:** `scope` (Settings) · `data-model` (`provider_breaks`) · D-018, D-114, D-118, D-120 ·
  `handoffs/E01-T09d.md`, `handoffs/E01-T09c.md` ("what is already there" in each)

**Why.** A lunch break is hatched on the grid and warned about in the drawer (E01-T05b), but only the
seed can make one. The second half of the old E01-T09c; about 520 lines of product code with comments
(the module 110, the actions 100, the fields 40, the dialog 220, texts and page 50), which is why the
order did not share a session with it.

**Do.**
- **`scheduling` (`providers.ts`, exported from `index.ts` in the block of E01-T09b / d / c).**
  `clinicBreaks(tx)`: every break of the clinic, by weekday, start, id, with its provider's id, weekday, `starts` and
  `ends` as `HH:MM` values (the opening hours' `timeValue`, `src/app/(staff)/settings/opening-hours.ts`), label.
  `addProviderBreak(tx, { providerId, weekday, starts, ends, label }, now)`: first `thisProvider` with
  `for update` (the provider's row, as `changeProvider`), then reads that provider's breaks on that weekday
  and refuses `break_overlaps` when `starts < other.ends and other.starts < ends` (back to back is no
  overlap), else inserts. `removeProviderBreak(tx, breakId)`: deletes the clinic's row by id and returns its
  provider id, or `not_found`. Refusals are codes, nothing thrown (`not_found`, `break_overlaps`).
  `PROVIDER_BREAK_LABEL_MAX = 40`, exported as the name limits are. The label is trimmed and not empty.
- **Two actions** in `provider-actions.ts`, `settings.manage`, each in `action-permissions.test.ts`:
  `addBreak` (audit `provider.break_added`, `entityType: 'provider_break'`, `entityId: { result: 'id' }`,
  metadata the provider id and the weekday) and `removeBreak` (`provider.break_removed`, the break's id as
  entity). Both `refresh()`. The input schema: UUIDs, weekday 1 to 7, the two times as `HH:MM`
  (`minutesOfTimeValue`), `ends` after `starts` as a Zod issue at the `ends` field, the label.
- **The page** reads the clinic's breaks in `readBreaks`, a `staffRead` of its own (`readProviders` and
  `clinicProviders` stay as they are), and gives them to `Providers`.
- **A Breaks button in each row** (inactive ones too, before Edit) opens a dialog (E01-T09a's `EditType`
  pattern: its content mounts only while open) that lists the provider's breaks by weekday and start, each
  with weekday, times, label and a Remove (a `StaffForm` of its own, the break's id hidden), or one line when
  there is none, and under a line the form that adds one: weekday (a select, Monday first,
  `WEEKDAY_FIELDS`), start and end (selects of `timeChoices`, 15-minute steps, 24-hour clock; the
  start starts at 12:00 and the end at 13:00), label (required, at most 40 characters). The dialog's list
  takes no pointer click for `SETTLE_MS` after its rows change, as the closed days'. After an add the form
  is mounted anew and the keyboard is at the weekday; after a Remove at the dialog's heading.
  Weekday names and times by next-intl, texts in `en.json` (`settings.providers`).
- **A break may not overlap another of the same provider on the same weekday**: refused above the button
  as `break_overlaps`; `ends` after `starts` is the schema's, shown at the field. Kept by `scheduling` under
  the provider's row lock, not by a constraint, so two adds at once keep one; `data-model.md`'s row says
  so (already changed by this refinement).
- **Remove** deletes the row (breaks are deleted, `data-model.md`; the app role has DELETE on the table); a
  second press on a break already gone is `not_found`, no audit row.

**Out of scope.** Changing a break in place (remove and add). Breaks on one date only. A provider's own
working hours. Showing a break's overlap with the opening hours (the drawer already warns, E01-T05b).

**Acceptance.**
- [ ] An added break is hatched on the calendar on that weekday and warned about in the drawer; a
      removed one is gone from both (integration; e2e, three browsers).
- [ ] A break overlapping another of the same provider and weekday is refused, nothing written; back to
      back is accepted; two adds at once keep one (integration, concurrent transactions).
- [ ] A label empty or over 40 characters, `ends` not after `starts` and a weekday outside 1 to 7 are refused at
      the field or the schema, nothing written (unit, integration).
- [ ] A double click on a break's Remove removes one break, once (e2e, three browsers).
- [ ] Every change audited, only `settings.manage`, clinic B's provider or break refused (unit,
      integration).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T10 · Today screen, first version

**Ready** (refined in E01-T07c's Done pass, 2026-12-06, checked against `main` at `f92e08c`). About 330 lines of product code with texts and comments (the pure rules ~70, the screen ~170, the page ~35, the read on use moved out of the calendar's screen into a hook both use ~25 net, the texts ~30). E01-T04 to E01-T07 came to 0.8 to 3 times their estimates: a builder who passes about 400 before the read on use stops, ships Today without it, and the architect writes it as E01-T10b in the Done pass (as E01-T07c came from E01-T07b, D-128).

- **Role:** builder · **Risk:** normal (screen code over the calendar's own read: no new read, action, migration, policy, permission, link or consent change, so no area of `test-strategy.md`'s second-review table) · **Depends on:** E01-T04b (Done: the read and the member's provider), E01-T05a (Done: the booking drawer), E01-T06b … E01-T06h (Done: the appointment drawer)
- **Read:** `scope` (Today; Navigation and roles) · `design-reference.md`'s Today row · demo lines 62–137 (the head, the counts and the list; not the money panel, the four tiles or the right-hand panels), 1783–1792 and 1810 · `src/app/(staff)/page.tsx` · `calendar/page.tsx`, `calendar-screen.tsx` (the read on use, the two drawers), `actions.ts` (`readCalendarDay`), `day.ts` (`CalendarDayView`, `AppointmentBlock`, `visitById`), `read-on-use.ts`, `now-line.ts` (`minuteInZone`), `appointment-drawer.tsx` (`PILL`), `new-appointment.tsx` (`NewAppointmentHandle`), `src/ui/badge.tsx` · `tests/e2e/j1.spec.ts`, `accessibility.spec.ts`, `tests/integration/staff-pages.test.ts`, `calendar-page.test.ts` · D-098, D-108

**Why.** Today is the page every member lands on: what the day looks like, each visit one press from its drawer. It must say what the calendar says (`message`: a visit missed or counted wrongly is a wrong picture of the clinic's day), and a page the desk leaves open all day must not go stale (`speed`).

**Do.**
- **No new read.** The page reads `readCalendarDay.forPage({ day: null })`, the calendar's own read: today in the clinic's zone, the member's provider (`ownProviderId`) and the treatment types (calendar.manage, which every role has; no audit row, a list is no record view, D-098). The list is the appointment blocks of `view.columns`, flattened and sorted by `startsAt`, then id, so it is the calendar's day by construction, a visit that began yesterday and runs past midnight included. A read answered `forbidden` (no role has it taken away today; `navigation.test.ts` has a role the code does not know, which sees only Today) shows the head and no list, not an error page; any other failure throws, as the calendar's page does.
- **Who sees what** (owner, 2026-12-06). A dentist or a hygienist whose membership is linked to a provider (`ownProviderId` is not null) sees only that provider's visits, and the counts are of those; the owner, the front desk, and a dentist or hygienist linked to no provider see every provider's. Everyone's visits are in the calendar. A pure `visitsFor(view, role, ownProviderId)` in `src/app/(staff)/today.ts`, with its unit tests; the page passes `staff.clinic.role`.
- **The head.** The date (`view.today` is a calendar date: formatted from `new Date('YYYY-MM-DD')` with `timeZone: 'UTC'`, no year, "Friday, September 25"; tested in a zone behind UTC) over an `h1` greeting: "Good morning, {name}" before 12:00, "Good afternoon" from 12:00, "Good evening" from 18:00, by the clinic's clock when the page is rendered (`minuteInZone(systemClock.now(), timeZone)`; a pure `greetingFor(minute)`, tested at 11:59, 12:00, 17:59, 18:00 and 00:00), {name} the member's name (`staff.user.name`, whole: the demo's "Dr." and first name are not data we have). The role shows in the list's title, not the greeting (a choice inside the task's words): "Today's appointments", and "Your patients today" for a member who sees only their own. Two buttons: **Open calendar**, a link to `/calendar`, and **New appointment** (below). **Start a visit is not built**: the visit wrap-up is E06-T03; the scope line stays ✅ for M6.
- **The list**, in a section named by its title: a row for each visit with the time (24-hour, next-intl's formatter in the clinic's zone), the patient's full name, under it the treatment (`block.title`) and the staff note after " · " when there is one, the provider's colour dot and short name (`column.shortName`, `column.hue` as the calendar's chips), and the status pill (`Badge`; `PILL` in `appointment-drawer.tsx` moves to or is exported from one shared place, the only change to the drawer's file). A completed, cancelled or no-show row reads in the muted text colour, **never with `opacity`**: the demo's 0.55 fails the accessibility check's contrast rule (E00-T06b) on text. A row is a `<button type="button" data-appointment={id}>` (the drawer puts the focus back on `[data-appointment]` when it closes) named by time, full name, treatment, provider and status.
- **The counts** in the list's header, of the list shown, each with its status dot: **N confirmed** (confirmed, arrived and completed, as the demo counts them), **N booked** (booked: not confirmed yet) and **N cancelled / no-show**. The demo's middle count is "no reply", which means a reminder went out and nobody answered; before E02 sends one, no visit has "no reply", so it says Booked until E02-T12 and E02-T13 give it that word (scope-v1 says so). All three show, 0 included. No percentages, no rates: no invented numbers.
- **The drawer.** A press (click, Enter or Space) opens the appointment drawer, `AppointmentDrawer` as it is, from the screen's state: what is kept is the opened visit's id, and the visit shown is looked up in the held `view` in every column (`visitById`), so a status change's answer (`refresh()`) updates the pill, the buttons and the counts at once; a visit the day no longer holds (moved to another day, or gone after a read) closes it. Closing puts the focus on the row. `onMoved` has nothing to turn on here. Book next visit closes it and opens the booking drawer on the patient and the visit's provider, as the calendar's screen does.
- **New appointment** is the calendar's `NewAppointment` (button and drawer), given `view`, `treatmentTypes` and `shown` (the ids of the columns the list shows: the member's own, or every column); its `ref` serves Book next visit. A booking for today is in the list at once (the booking's `refresh()`); one for another day, which the drawer's Day field allows, shows its toast and no row.
- **A fresh list on use** (D-108), as the calendar's day: the window regains focus or becomes visible, or a pointer, a key or a touch on the page, reads again through `readCalendarDay` with `day: null` (so a page left open overnight shows the new day), at most every 30 seconds, never on a timer. The pattern is in `calendar-screen.tsx`; **move it into one hook that both screens use**, not a copy, without changing the day screen's behaviour or any of its tests. The head follows the read (`view.today`); the greeting is the page's render. A read that answers `clinic_changed` or fails shows the calendar's two notices (`calendar.clinicChanged`, `calendar.readFailed`).
- **A slot for the panels later epics add:** the screen takes an optional `aside` (the demo's right-hand column); with none given, the list takes the full width. The page gives none. **No fake panels**: no stat tiles, no results panel, no "Needs a call", "Needs attention", "Aftercare to review", "Due for a visit", "Orthodontics" or "Unfinished treatment" (E02, E05, E06, v1.1).
- **Empty:** no visits: "No appointments today." (or "No appointments for you today."). A closed day (`view.closed`) says so above the list with the day view's own texts, and still lists any visit it holds.
- **The page's `h1` is now the greeting**, not "Today" (the demo's). Page title in the tab stays "Today · Chairside". The screen is a client component keyed by the page's clinic (`key={staff.clinic.clinicId}`, D-098) with `<PageClinic>`. Format times with `useFormatter` in the client component, not on the server (`staff-pages.test.ts` mocks `next-intl/server` with `getTranslations` and `getLocale` only).
- **Texts** in `src/i18n/en.json` under `today`: the three greetings, the buttons, the two titles, the counts, the empty lines, a row's name. `calendar.appointment…` and `appointmentStatus…` keys are reused.
- **Existing expectations that move, these and no other** (agent rule 8: the behaviour changes by this task): the three that look for an `h1` named "Today": `j1.spec.ts` (the front desk lands on Today) and the two Today cases of `accessibility.spec.ts`; they look for the `h1` greeting (a name starting "Good morning|afternoon|evening, ") instead. `staff-pages.test.ts` renders the page: its mock may need what the page now calls. Any other that would have to move is a stop.

**Out of scope.** Start a visit (E06-T03). The tiles and every panel above. A way for a dentist or hygienist to see everyone's visits from Today (the calendar has them). An end to "In the chair now" for a visit of an earlier day (D-126; Today lists today's visits only). A new read, action or module function; any change to the drawer beyond sharing `PILL`. The accessibility check with the drawer open on Today (E01-T11's). A read on a timer.

**Acceptance.** Unit tests for `visitsFor`, the counts and `greetingFor`; a rendered test of the screen (as `day-calendar.test.ts`); integration tests of the page as `calendar-page.test.ts` does it; one e2e spec, `tests/e2e/today.spec.ts`, on the production build in all three browsers.
- [ ] **The list is the calendar's day** (integration): a clinic with visits of several providers and every status, one that began yesterday and ends today and one of another day: the page's list holds the same ids as `readCalendarDay` for today's day, in start order; another clinic's visits never.
- [ ] **Who sees what** (integration with a member of each role, and unit): the owner and the front desk see every provider's visits; a dentist and a hygienist linked to a provider see only theirs, and their counts are of those; a dentist linked to none sees all; the title is "Your patients today" only for the first.
- [ ] **Counts** (unit and rendered): a seeded day with every status gives the three counts as above, 0 shown when none; they follow a status change at once.
- [ ] **The head:** the greeting at the five edges above; the date in a zone behind UTC shows today, not the day before; Open calendar goes to `/calendar`.
- [ ] **A row** opens the drawer with that visit by click, Enter and Space; a status change in it updates the row's pill and the counts without a reload; Escape or Close puts the focus on the row (after a change the first Escape goes to the toast, as in the calendar); a visit moved to another day closes the drawer and leaves the list; Book next visit opens the booking drawer on that patient.
- [ ] **A double click on a row**, 80 and 250 ms between the presses: the drawer is open and no appointment is written or changed (the drawer's guard, as E01-T07c's case).
- [ ] **New appointment** opens the booking drawer; a booking for today (on a day the clinic is closed or after hours, "Book anyway") is a row at once, and one for another day is a toast and no row.
- [ ] **A fresh list on use:** a visit booked by another person (in the database, between two reads) shows after the next use at least 30 seconds after the last read, and not before, and none without use; the day screen's own cases still pass unchanged.
- [ ] **Empty and closed:** no visits shows the empty line; a closed day says so; a read answered `forbidden` shows the head and no list.
- [ ] **No invented numbers or panels:** the page holds the head, the counts and the list, and no other heading (a test says so); no `opacity` on a row's text.
- [ ] **Keyboard and accessibility:** Tab reaches Open calendar, New appointment and each row in the page's order; the accessibility check (`accessibility.spec.ts`) passes on Today with a visit of every status in the list (the spec's own rows, below).
- [ ] The e2e spec runs on rows of its own: today's seeded visits are there on a weekday and not on a weekend, so it adds its own as `calendar-week.spec.ts` does, finds them by their invented names, checks no count of the whole page (another spec may book on today meanwhile; the counts are the unit and rendered cases'), and removes its rows.
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T11 · Journey J2 and a hard look at scheduling

- **Role:** tester · **Risk:** normal · **Depends on:** E01-T02a … E01-T10, E00-T06b; E00-T06c if J2
  sets "now", decided when this task is refined (D-100)
- **Read:** `test-strategy` (End-to-end journeys; Tenant isolation; Permissions) · all E01 handoff notes

**Do.**
- Playwright journey **J2** (front-desk day), through the calendar: it books, moves and changes
  statuses there and finds each change on the day's grid (E01-T04a has no journey of its own,
  `slice`). The accessibility check (E00-T06b) on every page J2 opens, as on J1's, with the booking
  drawer open and its warning showing (E01-T05a … E01-T05d), with the Day field showing (E01-T06h), on
  the week view (E01-T07b) and the drawer a week visit opens (E01-T07c), on Today with its list showing a
  visit of every status and its drawer open (E01-T10), and on Settings opened as its owner, each
  tab (E01-T08a … E01-T08c, E01-T09; `slice`), which J2's front desk cannot open: no E01 screen is in
  it yet (each E01 task left its own out).
- Exploratory testing of the whole epic: wrong roles, the second clinic, double clicks,
  keyboard-only booking, odd times (23:30, across midnight), daylight-saving dates, very long names.
- Time five bookings of an existing patient by keyboard and report the median.
- **The first click after a pause** (E01-T04b tester, `speed`): while the calendar's read on use is on
  its way, Previous, Next, Today and the sidebar's links wait for it (React holds a navigation's
  transition until the read's ends; a read held 3 s showed Next after 3.1–3.4 s), and a click's own
  `pointerdown` starts such a read whenever 30 s have passed; the patient search has the same pattern.
  Time it on staging, with Book after a pause too, and report whether a receptionist would notice.
  Time the drawer's patient search there as well (E01-T05a builder, `speed`): it asks for the
  patient list's 50 rows, with their last and next visits, at each pause in typing, to show five; if
  a receptionist would notice, a limit in its input is the fix (a task).
- **A press right after a drawer opens** (E01-T05c builder, `speed`): for half a second after a
  drawer or dialog opens, a press in it is dropped without a sign (the double click's guard), so a
  chip pressed at once must be pressed again. Watch whether a receptionist hits it, by mouse and, if
  the desk has one, on a touch screen (the guard reads the same events; no check drives touch).
- **Two e2e cases that failed once and passed on the next run** (E01-T03b builder, `speed`; not
  reproduced): `provider-order.spec.ts` in WebKit, "a double click on a row's Up, 80 ms between the clicks"
  (two actions sent for one double click), and `calendar.spec.ts` in Firefox, "the window regaining focus …
  once 30 seconds after the last read" (a response wait timed out). Run both 20 times in each of those
  browsers on a loaded machine; a real double send is a bug and a task, a wait that is too short is fixed in
  the test without loosening what it checks (rule 8).
- **More timing failures since** (`slice`; the Discovered lines of 2026-10-30 to 2026-12-03, E01-T07c's
  included: `calendar.spec.ts` and three other specs book "the first patient by id", which can be another
  spec's patient and lose its visit to that spec's cleanup: select a seeded patient by id; and the two WebKit
  cases that fail in most full local runs, Escape after a refusal at `appointment-cancel-tester.spec.ts:124`
  and `appointment-drawer.spec.ts:308`). E01-T07a's, each
  passing in a separate run: `provider-edit.spec.ts:304` in WebKit, often (80 and 250 ms: the row not inactive
  within 5 s), `provider-order.spec.ts:307` in WebKit (two actions for one double click) and
  `booking-day-tester.spec.ts:177` in Firefox. No local run of the three browsers by its tester was green as
  a whole; the Monday run can turn red on any of them.
- **A toast read inside an open drawer** (E01-T06b builder, `none`): Radix's modal marks the rest of the
  page `aria-hidden`, the toast's region too, so "Marked in the chair." is seen but not read by a screen
  reader while a drawer is open; the status pill changing is the only other cue. Check it with a screen
  reader (or its accessibility tree) on the appointment drawer and the cancel dialog; a fix would be a live
  region inside the drawer or a toast layer outside the hidden tree (`src/ui/toast.tsx`, `sheet.tsx`), and a
  real gap becomes a task.
- Findings go to the handoff note; real bugs become tasks via the board.

**Owner action.** If a pilot receptionist is available (Q-09), let them try booking on staging now.

**Acceptance.**
- [ ] J2 passes in CI.
- [ ] Permission table test covers every E01 action.
- [ ] A written findings list exists; nothing critical is open.

**Milestone check (M1):** on staging, run a day for the demo clinic from the UI only.

---

### E01-T12 · The audit log stores every record id in one case

**Ready** (from E01-T03a's fix round, a `data` leftover, made a task by the architect in E01-T03a's Done pass, 2026-10-29; owner: not now, after the rest of E01 and before E07-T01).

- **Role:** builder · **Risk:** normal (no area of `test-strategy.md`'s table: the audit log's rows are not
  tenant data, a permission or a message; one function of `audit` changes) · **Depends on:** E01-T03a (Done:
  the first fix), E01-T09e (Done: the settings actions it covers)
- **Read:** `security-privacy.md` section 10 (the audit log) · `handoffs/E01-T03a.md` (the tester's
  finding 1 and the builder's fix round 1) · `src/modules/audit/record.ts`

**Why.** The record view is the one trace of who read a patient. A uuid is the same id to Postgres in any
case, but `audit_log.entity_id` is text: an action whose audit `entityId` comes from its input
(`({ input }) => input.patientId`) writes the id as the caller typed it, so a later "who viewed or changed
this record" (`entity_id = <id>`, E07-T01's viewer and the access report) misses the rows written under
capitals. Only a direct call to a server action can type one (the app's own pages hold the stored,
lower-case id), which is why it waits; E01-T03a lower-cases its own input, and E01-T03b's edit does the same.

**Do.**
- **One place:** `audit.record` stores `entityId` lower-cased, after it has checked that it is a UUID
  (`checkedEntry` keeps the check; the stored value, not the check, changes). Every writer passes through
  it: the action wrapper, `login-audit`, `clinic-create`, and the calendar's direct call. Do not edit each
  declaration, and do not touch `readPatient`'s transform (it stays; it is harmless and tested).
- A test that names the failure first: an action of each kind that takes its `entityId` from its input
  (the providers' `changeProvider`, the treatment types' `changeTreatmentType`, `moveProvider`, the
  breaks' remove) called with the id in capitals writes one row whose `entity_id` is the lower-case id.
  A unit test of `record`/`checkedEntry` for the id in capitals, in mixed case and already lower-case; an
  id that is no UUID is still refused as before.
- Say in `security-privacy.md` section 10 that `entity_id` is stored lower-case, one line.
- Does the same hold for ids inside `metadata`? Look, and write what you find in the note: none holds a
  record id today (`{ fields }`, `{ date }`); if one does, one line in `discovered.md`, not a fix here.

**Out of scope.** Rewriting existing rows (none are in production; the dev and test databases are rebuilt
by `pnpm db:reset`). A new column. A check in lint for the input's case.

**Acceptance.**
- [ ] The audit row of each action named above, called with its id in capitals, holds the lower-case id
      (integration; the test fails with the lower-casing taken out).
- [ ] `record` with an id in capitals, mixed case and lower case stores lower case; a non-UUID is still
      refused with the same error (unit).
- [ ] `readPatient`'s own test and E01-T03a's capital-letter case still pass unchanged.
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers) and `pnpm audit --prod` pass.

---

### E01-T13 · Editing a patient: a form opened before someone else's save is refused

**Ready** (from E01-T03b's review, a `message` leftover, made a task by the architect in E01-T03b's Done pass, 2026-10-29; owner: not now, after E01-T12 and before E02).

- **Role:** builder · **Risk:** normal (no area of `test-strategy.md`'s table: no new table, permission or
  message; one action's input and one check change) · **Depends on:** E01-T03b (Done: the edit page and
  `patients.update`).
- **Read:** `handoffs/E01-T03b.md` (the builder's section, the reviewer's suggestion 1) ·
  `src/modules/patients/update.ts` · `src/app/(staff)/patients/[id]/edit/`

**Why.** The edit form sends every field. A person who opens it, waits while a colleague corrects the phone,
and then saves a change to the notes puts the old phone back, and the audit row names the phone as changed.
E02 sends from the phone on file, so a number put back silently is a message to the wrong place, or none
(`message`). Two people editing one patient within minutes is rare at a front desk; the fix is small.

**Do.**
- The edit page reads the patient's `updated_at` with the profile and the form carries it back in a hidden
  field (a moment, no personal value). `patients.update` takes it as `readAt`; after the row lock, a row whose
  `updated_at` is not that moment is **refused as `changed_meanwhile`**, nothing written, no audit row. The
  page shows above the button: "Someone saved this patient since you opened the page. Reload to see their
  changes." with a Reload link to the same page. A new text in `en.json`, a key in the form's `refusals`.
- Compare moments as the database stores them (microseconds): read the value as text or as the column's own
  type and send it back unchanged; a probe first, since a JS `Date` keeps milliseconds only.
- The input is still checked by the schema (a moment; a missing or malformed one is `invalid_input`). The
  ordering with `nothing_changed` is: stale first (the form is out of date, whatever it holds), then nothing
  changed.
- The save's own `updated_at` is `now` as today, so the next form read after it is current.

**Out of scope.** A merge of two people's changes by field. The same check on the new-patient page (it has
none to go stale) or on Settings forms (a separate look if ever wanted). A version column.

**Acceptance.**
- [ ] A form read, then the patient saved by someone else (a different field), then the first form saved:
      refused as `changed_meanwhile`, nothing written, no audit row, the other person's value kept
      (integration, two sessions; the test fails with the check taken out).
- [ ] A form read and saved with nobody between: saved as before (E01-T03b's cases still pass unchanged).
- [ ] A form saved twice at once keeps E01-T03b's outcome: one `ok`, one refusal, one audit row.
- [ ] The refusal shows above the button with a Reload link; a malformed or missing moment is
      `invalid_input`, not the refusal (component, unit).
- [ ] Every role and the other clinic's owner (`action-permissions.test.ts`, as before).
- [ ] `pnpm check`, `pnpm build`, `pnpm test:e2e` (all three browsers: two windows, one saves, the other is
      refused) and `pnpm audit --prod` pass.
