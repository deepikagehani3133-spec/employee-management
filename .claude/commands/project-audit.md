
---
description: Run a complete read-only audit of the existing project and generate PROJECT_STATUS.md
---

# Project Audit Workflow

Execute the following workflow in order.

## Phase 1: Initial inspection

- Identify the project root.
- Inspect the existing folder structure.
- Identify major modules and technology stack.
- Exclude generated folders such as node_modules, vendor, dist and build where appropriate.
- Do not read secrets or credential files.

## Phase 2: Delegate project analysis

Use the project-analyst subagent to perform a detailed codebase inspection.

Ask it to inspect:
- Backend
- Frontend
- Database
- APIs
- Authentication
- Features
- Tests
- TODOs and incomplete implementations

Wait for the subagent to finish.

## Phase 3: Review findings

Review the agent's findings.

Check that:
- Important conclusions have file-path evidence.
- Implemented and unverified features are distinguished.
- Missing functionality is not assumed without inspection.
- Duplicate or contradictory findings are resolved.

## Phase 4: Generate report

Create or update PROJECT_STATUS.md in the project root.

Include:

1. Executive summary
2. Project overview
3. Technology stack
4. Architecture
5. Folder structure
6. Backend analysis
7. Frontend analysis
8. Database analysis
9. API inventory
10. Feature implementation matrix
11. Testing analysis
12. Pending work
13. Potential risks
14. Recommended next steps

For each feature, include:
- Feature name
- Status
- Relevant files
- Existing implementation
- Missing components
- Verification limitations

## Phase 5: Final response

Show:
- Report file location
- Total modules identified
- Implemented features
- Partial features
- Missing features
- Unverified features
- Top recommended next steps

## Safety restrictions

This is an audit-only workflow.

- Do not modify application source code.
- Do not run database migrations.
- Do not install dependencies.
- Do not change configurations.
- Only create or update PROJECT_STATUS.md.
- Do not run destructive commands.
- Ask for permission before any action outside this scope.
