# Issue tracker: Local Markdown

Issues and specs live as Markdown files in `.scratch/`.

## Conventions

- One feature per directory: `.scratch/<feature-slug>/`.
- Specs live at `.scratch/<feature-slug>/spec.md`.
- Each implementation ticket has its own file at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`.
- Record triage state in a `Status:` line near the top; use the states in `triage-labels.md`.
- Append comments and conversation history under `## Comments`.

## Tracker operations

- Publish a spec or ticket by creating its file at the corresponding path above.
- Fetch a ticket by reading its referenced path. Resolve a number within the relevant feature directory; ask for the feature if the number is ambiguous.
- Update status by editing the `Status:` line and append the reason under `## Comments`.

## Wayfinding operations

- Map: `.scratch/<effort>/map.md`, containing Notes, Decisions so far, and Fog.
- Child ticket: `.scratch/<effort>/issues/NN-<slug>.md`, with the question in the body and `Type: research`, `prototype`, `grilling`, or `task`.
- Wayfinding tickets use `Status: open`, `claimed`, or `resolved`; these describe execution progress separately from triage states.
- Record dependencies in `Blocked by: NN, NN`. A ticket is unblocked when all listed tickets are resolved.
- Frontier: open, unblocked, unclaimed tickets in number order.
- Claim by saving `Status: claimed` before work.
- Resolve by appending `## Answer`, setting `Status: resolved`, and adding the answer summary and ticket link to the map's Decisions so far.
