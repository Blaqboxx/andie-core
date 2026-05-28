# ANDIE Architecture Contract

This contract defines non-negotiable engineering constraints for ANDIE Core.

## Core Safety Constraints

1. No direct infrastructure execution in core modules.
2. All remediation paths require governance checks.
3. Telemetry verification must gate stabilization claims.
4. Rollback feasibility must be evaluated before commit semantics.
5. Explanations must include evidence and confidence.

## Explainability Requirements

Operational outputs should expose:

- supporting evidence
- causal path summaries
- confidence levels
- rollback risk indicators
- policy source and profile
- telemetry basis

## Governance Requirements

No execution path may bypass:

- capability scopes
- policy validation
- environment restrictions
- approval requirements

## Testing Requirements

Changes affecting causality, forecasting, remediation, governance, rollback logic, or telemetry verification must include regression tests.
