# CI Lint Job Design

## Overview

The repository already defines `npm run lint` as `eslint .`, but the CI workflow only runs tests. The change is to add linting to CI without collapsing it into the test job.

## Decisions

- **Structure:** Add a separate `lint` job rather than extending the existing `test` job.
- **Scope:** Keep the trigger conditions and Node setup unchanged.
- **Behavior:** Run `npm ci` and `npm run lint` in the new job so lint failures surface independently from test failures.

## Trade-Offs

- A separate job makes failures easier to interpret and allows GitHub Actions to run lint and tests in parallel.
- The workflow will duplicate a small amount of setup work, but the repository is small and the clarity benefit is higher.

## Verification

- Validate the workflow syntax with a local YAML parse.
- Run `npm run lint` and `npm test` locally after the workflow edit to confirm the referenced commands succeed.
