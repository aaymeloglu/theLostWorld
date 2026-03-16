# Adventure Fidelity Design

## Overview

The current adventure JSON files under `src/engine/adventures/` are not faithful to the source chart images in `~/Downloads/DOTLW-VASSAL-Module/images`. The corrective work needs to do two things together:

1. replace the hallucinated chart text with verified image-derived content for adventures A through O
2. extend the engine so every functional chart component represented in those images can be executed by the game state machine

The source images are the authority. Existing JSON content is not.

## Decisions

- Use the adventure chart images as the canonical source of truth.
- Keep adventure content in per-chart JSON files, but replace the loose frame schema with a richer, auditable model.
- Preserve literal chart text separately from engine-facing semantics so transcription fidelity and gameplay behavior can evolve independently.
- Interpret adventure frames as ordered effect lists rather than a single action plus flags.
- Add explicit pending adventure resolution state for player choices and post-combat continuation.
- Implement all discovered chart behaviors through the engine rather than leaving unsupported placeholders.
- Use TDD for all engine and schema changes after the image text has been fully read and verified.

## Data Model

Each adventure JSON file should preserve:

- chart metadata: ID, title, source image path, landmark mapping
- per-frame identity: frame number and any source audit metadata needed for review
- literal chart text: captions, instruction text, completion text, and conditional text as shown on the chart
- icon/tool conditions: camera, specific tools, discovery callouts, and other chart-side modifiers
- structured engine effects: one or more executable effects per frame
- structured choices: when a frame presents alternatives such as “play an Experience Card or return to camp”

The engine-facing representation should be expressive enough to handle multiple effects in one frame, conditional outcomes, and deferred outcomes that only resolve after combat.

## Engine Semantics

Replace the current `FrameAction` single-action model with an adventure interpreter that applies ordered effects. That interpreter should support:

- immediate effects that resolve as soon as the frame is entered
- pending choices that wait for a player decision
- deferred post-combat outcomes for frames that combine combat with completion, exit, or reward text
- post-frame summaries for UI narration before normal turn flow resumes

The expanded adventure effect vocabulary should cover the image set, including:

- gain or lose VP
- draw Event Cards
- draw, discard, lose, or return Experience Cards
- lose tools
- lose rifle ammo or a round of ammo
- gain allies
- return to camp
- exit adventure
- complete adventure
- battle a specific creature or Indians
- tool-conditioned or camera-conditioned bonuses
- movement modifiers such as backward movement on the current or next move
- chart-directed branch choices

## State And Reducer Changes

Add explicit adventure-resolution state to `GameState` so reducer-owned logic can represent:

- a pending player choice inside an adventure frame
- a pending combat continuation for battle frames with follow-up outcomes
- a transient adventure summary after a frame resolves

Keep the current adventure entry and movement actions, but add a generic adventure-choice resolution action so the engine, not React components, owns branching rules.

Combat integration must be extended so adventure frames with battle-plus-follow-up semantics resume their queued outcomes after combat resolves instead of dropping those consequences.

## Extraction Workflow

Use a two-pass workflow:

1. build local OCR/review artifacts by scripting panel extraction from the chart images into `.context/adventure-ocr/`
2. manually verify every frame against the source image before updating checked-in JSON

The checked-in adventure JSON should only reflect verified text. OCR is an acceleration tool, not an authority.

## Testing

After the image set has been read and verified, implement through TDD:

- failing schema/data-validation tests for the corrected JSON structure
- failing interpreter tests for each new effect family
- failing reducer tests for adventure choices and post-combat continuation
- representative end-to-end adventure flow tests across multiple charts
- source-fact audit tests that lock a handful of specific frame texts/effects to known image content

## Out Of Scope

- replacing the chart images with newly designed UI art
- speculative mechanics not present in the image set
- partial support that leaves verified chart behaviors unimplemented
