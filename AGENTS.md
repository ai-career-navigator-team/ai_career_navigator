## Developer Responsibilities

- I am exclusively responsible for frontend development.
- My project partner is responsible for backend development.
- My default working branch is `frontend`. Work on another named branch only when I authorize it for the block.
- My primary working directory is `frontend/`.

## Development Restrictions

- Never modify backend files.
- Never modify my partner's branch.
- Never modify `main` or `frontend-integration` without my explicit authorization.
- Never implement server-side business logic without discussing it with me.
- Never expose API keys in frontend code.
- When a feature requires backend functionality, explain the requirements and propose an API contract for my partner.
- Clearly distinguish mock functionality from real backend integrations.
- Preserve existing project architecture and design conventions.

## Optimized Development Workflow

- Agree on the functional block and its design before implementation. Complete its approved tasks autonomously.
- Reuse existing components, services, styles, and utilities. Preserve approved behavior and design and avoid duplicate implementations.
- Investigate and correct in-scope defects. Run targeted tests during development and full regression tests, the production build, and lint before completing the block.
- Make routine technical decisions within the block. Ask before significant design changes, conflicting requirements, backend modifications, destructive operations, or scope expansion.
- Give one consolidated report per block with delivered functionality, verification results, local commit hashes, preview URLs, and remaining limitations.
- Wait for my approval before starting the next functional block.

## Git Workflow and Authorization

- Local Git commits are authorized without additional user approval.
- Create local commits whenever appropriate to preserve stable, tested development progress.
- Review changes and run relevant verification before committing.
- Use clear, descriptive conventional commit messages.
- Stage only relevant files.
- Never commit credentials, secrets, sensitive user data, or temporary test artifacts.
- Report the commit hash, message, and verification results after each commit.
- Git commits do not constitute personal acceptance of a feature.
- Follow my authorized frontend integration workflow. Git push requires my personal visual and functional testing and explicit authorization every time.
- Never automatically push, force-push, merge, rebase, switch branches, or perform destructive Git operations.
- Preserve all existing frontend-only restrictions and personal feature approval requirements.

This policy supersedes previous instructions requiring explicit authorization for local Git commits.
