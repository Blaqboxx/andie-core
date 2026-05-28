# andie-core

ANDIE Core is the governed operational cognition engine.

## Scope

- Operational reasoning and temporal infrastructure cognition
- Evidence-gated causal inference and forecasting
- Explainable remediation planning
- Governance-aware recommendation synthesis
- Telemetry-grounded verification logic
- Rollback-first execution cognition

## Hard Boundaries

- Core must never directly execute infrastructure actions.
- Core emits governed execution requests only.
- Execution is performed by adapter services.
- Governance checks are mandatory for all execution paths.

## Required Execution Flow

core cognition -> governed execution request -> adapter execution layer -> telemetry verification -> rollback evaluation -> operational memory persistence

## Design Principles

- Evidence before action
- Temporal causality over static correlation
- Confidence-weighted inference
- Least-privilege and deny-by-default governance
- Explainability and audit traceability
- Regression-testable cognition behavior

## Status

This repository currently contains UI and orchestration-facing code. The long-term role remains governed cognition and reasoning, with strict separation from adapter execution concerns.
