# Planning, verification, and reviewed learning scaffolding

## Problem

This repo did not have a lightweight enforced planning contract, a reusable task verification gate, or a boxed reviewed-learning path for non-trivial work.

## Smallest useful wedge

Add additive scaffolding only:

- planning docs under `context/plans/`
- a feature workflow doc
- a planning pack doc
- task plan, verification, readiness, and extraction scripts
- a pull-request readiness workflow
- reviewed-learning docs under `context/learned/`
- seeded checkpoint files so the verifier contract works here too

## Assumptions

- the repo keeps its current ownership model
- additive scaffolding is safer than rewriting the current command surface in one pass
- pull requests can point at a concrete plan file for readiness validation

## Risks

- the workflow will fail if the PR body points at a non-plan document
- tighter wiring into existing scripts and docs still needs a follow-up pass

## Owner path
- `prismtek-site`

## Files likely to change

- `context/plans/README.md`
- `docs/FEATURE_WORKFLOW.md`
- `docs/PLANNING_PACK.md`
- `docs/LEARNED_SKILLS.md`
- `context/learned/README.md`
- `context/learned/generated-skills/README.md`
- `scripts/plan_feature.py`
- `scripts/task_worktree.sh`
- `scripts/task_verify.py`
- `scripts/check_task_readiness.py`
- `scripts/extract_skill_from_task.py`
- `.github/workflows/task-readiness.yml`
- `TASK_STATE.md`
- `WORK_IN_PROGRESS.md`

## Verification plan

- open a pull request whose task contract points at this file
- ensure `task-readiness.yml` can find the required headings
- ensure existing site checks are unaffected by the additive files

## Rollback plan

Revert the additive scaffolding PR.

## Deferred ideas

- wire the new scripts into existing commands
- add first-class task-plan references in docs and runbooks
- integrate the learning review path more tightly later
