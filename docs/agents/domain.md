# Domain docs

## Layout and reading rules

This project uses a single-context layout:

- Root `CONTEXT.md` defines domain terms and shared concepts.
- `docs/adr/` contains numbered architectural decision records.

Before exploring or changing domain behavior, read `CONTEXT.md` and ADRs relevant to the area. If these files do not exist, proceed silently. Create them lazily through domain modeling as terms and decisions are resolved.

## Vocabulary

Use glossary terms from `CONTEXT.md` in issues, code discussions, hypotheses, and tests. When a needed concept is missing, identify the gap for domain modeling.

## Decision conflicts

If a proposal conflicts with an ADR, identify the ADR and explain the reason to revisit it before proceeding with the conflicting change.
