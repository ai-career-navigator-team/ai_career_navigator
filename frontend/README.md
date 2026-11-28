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
