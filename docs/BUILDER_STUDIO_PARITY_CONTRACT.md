# Builder Studio Parity Contract

Builder Studio is a downstream browser-first builder surface.
It does not need to duplicate the AutoMindLab Enterprise App Factory or the BMO workstation.
It does need to expose the same parity signals before an app concept or builder output is treated as ready.

## Required parity signals

Builder Studio should surface:

- scorecard status
- proof status
- release-readiness state
- unsupported-surface warnings
- next repair action

## Minimum rule

Builder Studio must not describe output as complete when:

- the app plan is missing core routes, entities, or modules
- unsupported component-backed surfaces are still required
- release-readiness is below the benchmark threshold
- proof or validation notes are missing

## Ownership boundary

Builder Studio owns browser planning and downstream output review.
It does not become a remote shell or workstation runtime.
