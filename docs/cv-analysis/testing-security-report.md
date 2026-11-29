# Analyze CV frontend testing and security audit

Step 03.16 audited the frontend from checkpoint `d391b80`. Production analysis remains disabled. The local flows use synthetic fixtures and the live notification and persistence contracts were exercised only in disposable Chrome profiles. No real CV analysis, external document upload, backend change or user-feed injection took place.

## Execution and status

| Area | Status | Evidence |
| --- | --- | --- |
| Functional analysis | PASS | Node and Chrome covered upload, replace/remove, saved-source selection and revision checks, both preview surfaces, snapshot visibility and localization, settings and catalogs, readiness, progress, cancellation, retries and recovery. |
| Results, recommendations and review | PASS | Chrome checked score 78/100 and all six category cards and criteria dialogs, 5/8/2 feedback and 9/6/3 sections, filters and bookmarks, Before/After, reviewed edits, confirmation, structured applications and stale/invalid recovery. Fixtures covered complete, partial, empty, unavailable and malformed collections. The lifecycle ignored late results. |
| Data integrity and isolation | PASS | Node and isolated IndexedDB tests checked independent copy ID and draft promotion, unchanged source/snapshot, reviewed replacement and conflict rejection, cancellation without writes, concurrent/idempotent saves, abort rollback/retry, corrupted reads, revocation, immutable history and independent deletion. Hidden content, layout and ordering preservation were checked with structured fixtures. |
| Analyze Again and libraries | PASS | Chrome exercised same, updated and different CV, saved-analysis/suggestion filtering and deletion, exact historical preview, stale historical preview refusal, read-only results and isolated editor save retry. |
| Notification integration | PASS | Both new typed events passed in a disposable contract harness, including missing/current targets, Dashboard navigation, blocked navigation, privacy, deduplication and workspace revocation. All six legacy events, unread and 99+ counters, bulk deletion and synthetic feed silence passed. |
| Responsive and keyboard | PASS | Chrome at 320, 390, 768, 820, 1024, 1440 and 1920 px checked horizontal overflow, long/multilingual content, comparison stacking, dialogs, saved lists, results actions, notification panel and editor handoff. Keyboard flows covered focus indicators, tab order, dialog trapping, Escape, focus restoration, status and ARIA states, and reduced-motion settings. Sampled visible result controls at 320 px had a minimum height of 24 CSS px. Targeted palette checks for body text, action text and focus outlines yielded contrast ratios of 5.54:1 through 15.73:1 on their sampled backgrounds. |
| CV Builder regression | PASS | Chrome checked Create CV, My CVs, edits/draft promotion, duplicate/rename/delete, Dashboard navigation, Optimize CV, template selection and accent restoration, and international formatting. The production export flow generated a 31,916-byte one-sheet PDF through Chromium CDP from the application's rendered print window. A real DOCX downloaded, passed ZIP integrity and contained the expected synthetic name. |
| Frontend security | PASS | Controlled file checks, plain-text rendering, safe local routing, result ID/reference validation, workspace guards, stale revisions, vetted edit targets, minimized persistence, no analysis network requests, and synthetic isolation passed within the scope below. |
| Production checks | PASS | 30 automated tests, focused lint, Git whitespace check and build. No demo service, fixture controls or audit harness markers appeared in production JavaScript. Production Analyze My CV was verified disabled in Chrome. |
| Native clipboard and native print dialog | NOT TESTED | Headless Chromium denied browser clipboard access. Clipboard success and failure were verified with stubs and the denial path was observed. PDF output was rendered through CDP with the native dialog call intercepted. Personal testing should cover the OS clipboard and Save as PDF dialog. |
| Screen readers, physical devices, Safari and Firefox | NOT TESTED | Safari WebDriver was installed but remote automation was disabled. Firefox was unavailable. No browser settings were changed. |
| Live backend and production security | NOT TESTED | Real authorization, extraction, model isolation, AI scoring, server-side idempotency and account-backed data handling are outside this step and remain release blockers. |

Browser execution used Chrome 158 in fresh temporary profiles. Tests that retained an old DevTools preview target were rerun in separate profiles. Notification and large-result contract data came from an isolated development harness outside the checkout. The production export, template and design checks used only synthetic CV records. Node tests ran on Node 26.

## Corrected defects

| Severity | Finding and root cause | Fix and verification |
| --- | --- | --- |
| Medium | Sparse category or criterion arrays could pass iteration checks because JavaScript array callbacks skip holes. | Validate every index. The automated regression rejects both forms before a result can render or be stored. |
| Medium | Setup preview could resolve the latest saved record by ID even if it differed from the selected revision. | Reuse the exact-source resolver used by analyzed-result preview. Chrome verified rejection following a revision change, explicit reselection, then successful preview and focus restoration. |
| Low | Repeated PDF preview clicks before React committed could replace the tracked URL, orphaning the earlier URL. | Keep one synchronous owner per preview and revoke idempotently on close, replacement or unmount. An automated URL ownership test and ten Chrome repeat-click cycles cover the fix. |

No Critical or High frontend defect was substantiated in the executed scope. Full parser and server assurances are pending integration.

## Security and privacy scope

- Node fixtures covered valid DOCX ZIP packaging and PDF intake, wrong extension/MIME/signature, empty and oversized files, and a truncated DOCX. The frontend's 20,000,000-byte cap and preliminary format checks are not extraction or malware scanning. A valid PDF signature alone does not prove the rest of the file is readable. The frontend neither inflates DOCX entry data nor enforces decompressed-size or parser resource limits.
- Browser testing confirmed inert markup characters in a finding stayed literal text. Source review of result rendering, evidence, typed destinations and preview showed text rendering and app-created blob URLs. It found no analysis HTML rendering or arbitrary notification URL routing. The structured edit allowlist and defensive tests reject unchecked field names and conflicting or stale values. No full third-party browser or document parser security certification was attempted.
- Isolated persistence tests checked raw upload, hidden snapshot and working-copy exclusion from saved reports. Analysis notifications use constant messages and opaque IDs. Runtime source review and browser interception found no CV content logging or external analysis transmission in the tested flows. Demo records stayed out of the real CV library and global feed in the sandbox profiles.

## Performance

These are local observations, not an SLA. Loopback timings vary with Chrome startup, Vite, device emulation and concurrent workloads.

| Measurement | Observation |
| --- | --- |
| Production setup | 90–747 ms from browser navigation to script-observed ready setup on measured final-build runs. Approximately 269 kB encoded JavaScript resources through that point. |
| Large supported fixture | 305 visible strength cards and 304 recommendations. Initial validator-to-DOM time went from about 165 ms to 93 ms. Results descendants fell from 16,841 to 8,356 by leaving collapsed feedback/recommendation bodies unmounted. Counts retain memoized validation per collection. |
| Repeated interactions | Five setup PDF open/close cycles 195 ms, five results cycles 478 ms, and four category dialog cycles 128 ms in one run, including test waits. Ten PDF URLs were created and all ten were released. |
| Cancellation and cleanup | Zero tracked mock abort listeners and zero pending mock service timers after the tested cancellation and revocation flows. Source review confirmed matching registration and removal for panel and catalog popup listeners. |
| Build sizes | CV Builder about 440.6 kB minified / 116.3 kB gzip. Shared entry about 437.4 / 134.8 kB. DOCX export about 246.6 / 65.4 kB. MyProfile about 8,075.4 / 2,261.5 kB. |

The chunk-size warning is driven by the lazy MyProfile chunk, which includes the city dataset used by `CountryCitySelector` from `country-state-city`. The installed city data alone is about 7.7 MiB. The audit left warning thresholds and the unrelated profile data architecture unchanged. Hundreds of collapsed result rows still create thousands of elements. No device frame-rate, heap ceiling, sustained memory or network-throttled performance claim is made.

## Release gates and acceptance

The approved API, model, rubric, recommendation and notification documents still describe the implemented boundaries. Existing upload signature checks and client scope checks are not substitutes for authenticated workspace ownership, safe server extraction and bounded decompression, prompt-injection controls, validated outputs and evidence, retention/deletion, idempotent lifecycle handling or authoritative account-backed persistence. Agree on source and entry identity, scoring applicability and weight normalization, and server event delivery before enabling live analysis.

Decisions in this audit were to preserve visible designs, reuse the exact revision resolver, defer hidden card content, and measure isolated local fixtures. A full WCAG certification, profile bundle refactor, and production backend integration were outside the approved scope.

For personal acceptance, run the synthetic analysis at narrow and wide widths, preview and replace a PDF, confirm keyboard and Escape behavior, try Before/After and clipboard copy, use the isolated copy fixture, and confirm demo actions leave the bell unchanged. Test native PDF printing, clipboard, screen-reader announcements and device/browser behavior where applicable.

## Step 03.17 personal approval

The user explicitly approved the Step 03.16 audit and accepted the implemented Analyze CV design, functionality and reported testing for the frontend milestone. The accepted scope includes document selection and preview, settings and readiness, analysis lifecycle and recovery, scoring and results, detailed feedback, section analysis, recommendation review, analysis actions and saved libraries, copy-first editing, backend handoff documentation, notification integration, and the frontend security and regression audit.

Final verification at the clean `frontend` checkpoint `98233f4` passed all 30 automated tests and a fresh production build. An isolated Chrome smoke test on that build confirmed **Analyze My CV** remained disabled and demo controls were absent with fixture query flags. The production JavaScript scan found no development mock, synthetic fixture or audit-harness markers. This checkpoint changes documentation only and preserves the accepted runtime. The broader Chrome coverage above is from Step 03.16.

The lazy MyProfile chunk still produces the known build warning at approximately 8.08 MB minified and 2.26 MB gzip. Native clipboard success, the native print dialog, screen readers, physical devices, Safari, Firefox and the live backend remain unverified. The Step 03.16 manual checks and their limitations still apply.

Frontend milestone approval does not authorize live production analysis. Release remains blocked on authenticated workspace and document ownership, safe extraction and bounded decompression, prompt-injection controls, authoritative versioned scoring and result validation, source and entry identity, idempotent lifecycle operations, account-backed persistence and retention, and authoritative notification delivery. Production analysis must remain disabled pending separate authorization after those gates are met.
