# Analyze CV notifications

Step 03.15 uses the existing workspace-scoped Notification Provider, feed, repository and CV Builder route. Production Analyze My CV remains disabled pending authoritative analysis integration.

| Event | Title | Message | Action | Typed destination |
| --- | --- | --- | --- | --- |
| `cv.analysis.completed` | CV analysis completed | Your CV analysis and personalized recommendations are ready to review. | View Results | `{kind: "analysis-result", id: operationId}` |
| `cv.analysis.saved` | Analysis saved successfully | Your CV analysis and personalized recommendations have been saved. | View Analysis | `{kind: "saved-analysis", id: savedAnalysisId}` |

## Eligibility and replay

Completion requires a validated `live` completed result that still matches the authorized workspace and current operation. The overall score must be available and authoritative. Explicitly incomplete findings, section coverage or recommendations suppress the event. Unavailable optional collections follow the result validator's availability rules. Synthetic context, development results, partial results and invalid or stale callbacks are excluded.

Save notifications require confirmation of a newly committed record. The record must belong to the same workspace and operation and meet completion eligibility. Concurrent or repeated idempotent saves return the existing record without publishing the event. A notification failure leaves successful analysis and storage operations intact.

The event ID combines the event type and destination ID. The repository keeps consumed IDs after single and bulk deletion to suppress replay in the same browser feed. The existing feed uses workspace-scoped session storage. It does not provide cross-device delivery or deduplication.

The repository validates the fixed title and message, event ID and target type on write and read. Analysis events contain generic copy, opaque IDs and standard notification metadata. CV content, filenames, scores, evidence, personal information and snapshots are excluded.

## Opening a notification

Both destinations use the existing `/resume` router and navigation blocker. An active result is available while its authorized Analyze CV view retains the matching operation. Leaving the view, reloading or starting a new analysis can make the old result unavailable. Clicking View Results never saves an analysis. A saved notification reopens an authorized, validated report read-only by its independent saved report ID.

The destination is checked again before opening. An unavailable target shows **This analysis is no longer available.** A failed or cancelled navigation leaves the notification intact without changing its read state. Successful navigation marks the originating notification as read, closes the panel and focuses the results heading.

A successful real editable-copy save uses the existing CV created or draft notification. Promotion and updates use existing editor events. Synthetic copies, opening or cancelling a copy, editing suggestions, previews, deleting reports and restarting analysis do not publish analysis notifications.

## Future server integration

Generate authoritative events from committed jobs or saves, with stable event and destination identities and workspace checks on reads and opens. Agree on delivery, replay and idempotency guarantees, deletion tombstones, ordering and retention before replacing local feed persistence. Decide whether unsaved server results can be reopened under an explicit lifetime policy. Do not silently save them or attach report data to event payloads.

Browser verification uses an isolated contract harness and disposable profile. The harness is excluded from the production build.
