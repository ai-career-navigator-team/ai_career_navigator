# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

## My Skill Profile storage

My Skill Profile stores skills in the versioned `ai-career-skills` IndexedDB database. Version 1 uses a scope index for loading and unique scoped indexes for skill IDs and normalized names. Writes complete in a transaction. Edits and removals check the stored revision to detect a change made from another tab.

The storage scope uses the active User Context profile ID when available, then normalized email or username. A workspace ID supplied by the profile further partitions the collection. An unidentified profile uses a separate browser-local guest collection. The UI reloads the collection whenever the scope changes. The repository stores skill data and scope identifiers without storing authentication tokens or passwords.

Sign-in and durable account identity are still placeholders in this frontend. The account collection becomes available again when the same profile identity is supplied. Changing a fallback email or username selects a different scope. This is local UI isolation within a browser origin. Anyone with access to the browser profile or same-origin scripts can inspect IndexedDB. Clearing site data removes records, and collections do not synchronize across browsers or devices. Reload the profile to see edits made in another tab.

## Assessment question formats

| Assessment type | Supported question formats |
| --- | --- |
| Knowledge | Single Choice, Multiple Choice, Written Answer |
| Practical | Practical Exercise, Written Answer |
| Scenario-Based | Scenario-Based |
| Mixed | All five formats |

The Assessment Session Development Preview uses fixed Project Planning fixtures and saves progress in a dedicated browser database. The malformed fixture option exercises source validation. Genuine assessments require a production question source.

Sessions use IndexedDB record schema 1 and session model 4. Each repository has a scoped session key and a scope-and-skill lookup that admits only one unfinished attempt per skill. Revision checks guard updates and discards. Recovery uses the saved question snapshot and re-anchors the elapsed clock. Invalid or unsupported records are preserved. Preview storage is separate from production sessions and skill records. Use `?failSave=1` on the preview to simulate the first save failing after you open a session.

Use `?count=30` on the development preview to exercise the full-size navigator. Supported fixture counts are 5, 10, 15, 20, and 30. Completion measures answered questions. Skipped questions are included in the unanswered count, and review flags are independent of answer status.

Assessment submission uses a separately versioned immutable snapshot. A revision-checked transaction journals it before calling the provider, and a second transaction records acceptance or a definitive rejection. Interrupted submissions replay the same snapshot and submission ID. The development provider is local and simulated. Use `?failSubmit=1` to simulate a rejection. Submitted attempts await evaluation and do not update skill proficiency or assessment statistics.

After submitting a development fixture, select **View Results** and use **Evaluation Preview** to apply one of six lifecycle states. The revision-checked evaluation record is attached to the submitted attempt in the isolated preview database. Provider classifications apply only to answered question IDs, and subjective classifications require an explicit provider capability. Evaluation scores and assessed proficiency come from the validated provider result. Skill profiles remain independent of these results.
