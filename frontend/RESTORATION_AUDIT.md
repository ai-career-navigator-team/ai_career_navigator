# Frontend restoration audit

The restoration uses the published My Skills design at `d2e3746`, Interview Simulator at `fdbd8f2`, Analyze CV from `origin/frontend` (acceptance checkpoint `8981e5f`), and My Matches at `9d39dd1`. The integration baseline is `23209da`. API-backed screens use the existing account session and PostgreSQL records.

| Page | Current scope and remaining gaps |
| --- | --- |
| Dashboard | Progress, recommendations, activity, and notifications use the API. |
| Career Test | Existing assessment, history, and results remain available. Await the teammate’s unpublished designs. |
| My Skills | Published landing, profile, skill list, add/edit/remove dialogs and assessment setup. The API has no editable category or standalone assessment-attempt flow. The published assessment ends at setup. Dedicated Comparison, Development and Explore designs remain unpublished. The cards lead to the existing comparison and catalog workflows. |
| AI Career Match | My Matches restores statistics, filters, grid/list, saved-career toggles and a detail view using actual match evidence. The published detail action was a notice. A dedicated detail design would need teammate input. |
| My Roadmap | Existing planning and milestone workflows remain available. Await the teammate’s unpublished designs. |
| Learning Hub | Current catalog, practice, bookmarks, notebooks, certificates and reminders remain connected. Certificates are self-reported. |
| Job and Internship Finder | Existing organization search, opportunity analysis, and application tracking remain connected. Live vacancies require Adzuna credentials. |
| Interview Simulator | Restored setup summary and choices, custom-question editor, session, history controls, score evolution, results review and print report. The API supplies no configurable duration, company/experience/focus metadata, full skipped-question text, or verified skill radar data. The UI uses available metrics and transcript entries. |
| My Resume | Analyze CV restores drag-and-drop upload, saved CV picker, settings, progress, result navigation, feedback, recommendations, and report library. Independent saved suggestions, structured targeting and Optimize workflow lack backend contracts. Browser print is available as a report export. |
| AI Assistant | Current conversations, bookmarks and optional résumé consent remain connected. |
| My Profile | Current account-owned profile settings and photo workflow remain connected. |
| Support | Current account ticket and staff workflows remain connected. |
| Settings | Existing preferences and email workflows remain connected. Live account email needs Resend. |

Google and Apple login remain disabled on account entry pages pending provider registration and callback/account linking. Restored feature copy has bilingual main actions and server-localized reports. Some labels inherited from the original English-only views still require translation.
