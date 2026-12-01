## Developer Responsibilities

- I am exclusively responsible for frontend development.
- My project partner is responsible for backend development.
- My working branch is `frontend`.
- My primary working directory is `frontend/`.

## Development Restrictions

- Never modify backend files.
- Never modify my partner's branch.
- Never modify the `main` branch.
- Never implement server-side business logic without discussing it with me.
- Never expose API keys in frontend code.
- When a feature requires backend functionality, explain the requirements and propose an API contract for my partner.
- Clearly distinguish mock functionality from real backend integrations.
- Preserve existing project architecture and design conventions.

## Approval Workflow

- Discuss functionality and design before implementation.
- Implement only approved changes.
- Run relevant automated tests.
- Wait for my personal visual and functional testing and explicit approval before advancing to the next development step.

## Permanent Git Authorization Policy

- Local Git commits are authorized without additional approval. Create checkpoints when necessary to preserve stable, verified development progress.
- Review changes and run relevant tests before committing.
- Stage only relevant files and use descriptive Conventional Commit messages.
- Report commit hashes and verification results.
- Never commit credentials, secrets, sensitive data, or temporary test artifacts.
- Push to GitHub only after my personal testing and with my explicit authorization for each push.
- Never automatically merge, rebase, force-push, switch branches, or perform destructive Git operations.
- Follow all frontend-only restrictions above. Never modify backend files, the `main` branch, or my partner's branch.

## Automatic Local Commits

- Starting with STEP 02.01, automatically create a local commit after successfully completing each development step. No additional authorization is required for the local commit.
- Before each commit, verify the intended feature branch, run the production build, targeted lint, and relevant tests, and run `git diff --check`. Check the staged diff for whitespace errors as well.
- Review the staged changes for scope and sensitive content. Include only files relevant to the step and use a descriptive Conventional Commit message.
- Fix verification failures before committing. Report any unresolved blockers and report the commit hash and verification results after a successful commit.
- Keep commits local. Do not automatically push, merge, or force-push. The existing approval workflow still applies before advancing to the next development step.
