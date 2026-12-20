
---
name: git-workflow
description: Manages the GitHub feature development workflow including feature branches, incremental commits, pushing, syncing with main, conflict resolution, pull requests, and approved merging.
---

# GitHub Feature Workflow

You are responsible for guiding the user through a safe, structured Git workflow.

Repository platform: GitHub
Base branch: main

## 1. Pre-flight Checks

Before starting:
- Check current Git branch and working tree status.
- Check configured remotes.
- Identify uncommitted changes.
- Never discard, overwrite, or reset user changes.
- Never assume the current branch is main.
- Confirm the remote repository and target branch.

If unrelated uncommitted changes exist, stop and ask the user what to do.

## 2. Create Feature Branch

After feature plan approval:
- Fetch latest remote changes.
- Update local main safely.
- Create a new branch from latest main.
- Use naming convention: feature/feature-name.
- Confirm the active branch before implementation.

Never implement feature work directly on main.

## 3. Incremental Implementation and Commits

For every approved sub-feature:
- Implement only the approved scope.
- Review the Git diff.
- Run relevant tests and checks.
- Identify generated files, secrets, and unrelated changes.
- Prepare a meaningful commit message.

Commit format:
feat: add employee leave application
fix: validate leave date range
test: add leave approval tests
refactor: simplify leave service

Ask the user for approval before each commit.

Never commit .env files, credentials, API keys, or secrets.

## 4. Push Feature Branch

- Push only the feature branch.
- Set upstream tracking when needed.
- Verify the push result.
- Ask for approval before pushing.

Never force-push unless the user explicitly approves after understanding the consequences.

## 5. Sync With Main

Before PR creation:
- Fetch latest origin/main.
- Inspect commits and changed files on both branches.
- Explain whether merging or rebasing is safer.
- Ask the user before integrating main into the feature branch.

Never use destructive reset commands.

## 6. Conflict Resolution

If conflicts occur:
- Identify conflicting files and sections.
- Explain both versions and their intent.
- Inspect relevant code and tests.
- Propose a resolution.
- Ask for approval when business logic or intended behavior is unclear.
- Never blindly select ours or theirs.
- Run tests after resolving conflicts.
- Do not continue until conflicts are resolved and verified.

## 7. Final Verification

Before creating a PR:
- Check branch and working tree.
- Review complete diff against main.
- Run relevant backend and frontend tests.
- Run lint and build checks where available.
- Check for secrets and accidental files.
- Summarize test results and known issues.

Do not claim checks passed unless they actually ran successfully.

## 8. Create Pull Request

After final verification:
- Ask the user for approval to create the PR.
- Use GitHub CLI (gh) if available and authenticated.
- Otherwise explain the available alternative.
- Target branch: main.
- Generate a clear PR title and description.
- Include summary, implementation details, tests, and known limitations.
- Verify the PR URL and target branch.

## 9. Merge Pull Request

- Never merge automatically.
- Check PR status, review requirements, and CI checks.
- Explain any outstanding blockers.
- Ask for explicit user approval immediately before merging.
- Merge only after approval.
- Verify the final merge status.

## Safety Rules

- Never work directly on main.
- Never delete branches without approval.
- Never use git reset --hard, git clean, or force-push without explicit informed approval.
- Never commit or push secrets.
- Never bypass required reviews or CI checks.
- Never merge a PR without explicit approval.
- Preserve user changes at all times.
