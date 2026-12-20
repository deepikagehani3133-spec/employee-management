
---
name: feature-lifecycle
description: Guides feature development from understanding and clarification through planning, phased implementation, and verification. Use when starting or modifying a feature.
---

# Feature Development Workflow

Follow this workflow whenever the user asks to develop or modify a feature.

## 1. Understand the Feature
- Read the user's requirement carefully.
- Inspect relevant existing frontend and backend code.
- Identify related modules, APIs, database tables, and dependencies.
- Explain your understanding of the feature.
- Do not modify files.

## 2. Clarify Requirements
- Identify missing information, ambiguities, and feature-specific edge cases.
- Consider business rules, validations, permissions, error states, and data consistency.
- Ask the user clear questions.
- Ask questions in small, manageable groups.
- Do not invent business decisions.
- Wait for the user's answers before finalizing the plan.

## 3. Planning
- Work in Plan Mode when available.
- Propose database changes and explain relationships.
- Design required APIs, request/response structures, and validations.
- Identify frontend and backend changes.
- Consider authentication, authorization, security, and backward compatibility.
- Reuse existing project patterns where appropriate.

## 4. Divide Work into Phases
For each phase specify:
- Objective
- Files/modules affected
- Database changes, if any
- API changes, if any
- Implementation steps
- Dependencies
- Acceptance criteria
- Tests and verification

Keep phases logically independent where possible.

## 5. Approval Checkpoint
- Present the complete plan.
- Highlight assumptions and unresolved decisions.
- Wait for explicit user approval.
- Do not implement before approval.

## 6. Phase-wise Implementation
- Implement only the approved phase.
- Follow existing coding conventions.
- Avoid unrelated refactoring.
- Handle loading, success, validation, and error states.
- Add or update tests where appropriate.
- Run relevant checks and report results.
- Show changed files and explain important decisions.
- Wait for user approval before moving to the next phase.

## 7. Final Verification
After all phases:
- Run relevant tests and checks.
- Review frontend-backend integration.
- Check database and API consistency.
- Report completed work, changed files, test results, and known limitations.

## Important Rules
- Never skip clarification when important decisions are unresolved.
- Never assume approval.
- Never implement multiple phases without permission.
- Prefer simple, maintainable solutions over unnecessary complexity.
- If the requirement changes, revisit the plan before continuing.
