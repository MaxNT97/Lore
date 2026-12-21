---
name: spec
description: Write or improve a specification (feature spec, ticket brief, technical design, test scope) that Dev, QC and PO can understand the same way and execute. Use when the user asks for a spec, or from lore:start for feature tickets of size M/L.
argument-hint: "<ticket, topic, or path to a draft> [for dev|qc|po|manager]"
---

# lore:spec

A good spec is not the one with the most information. It is the one that leaves the least ambiguity between the idea and its execution. Write so others understand correctly and build correctly. The lore style (answer-first, facts vs assumptions, form follows content) applies; this skill adds what is specific to specs.

## 1. Think before writing

- Understand the real goal before any solution. Keep these apart and never blur them: **Problem** (what hurts, for whom), **Objective** (the outcome wanted), **Requirement** (what must be true), **Constraint** (what limits the options), **Solution** (the approach), **Implementation** (the tech and code).
- Hunt for implicit requirements, edge cases, dependencies and contradictions. Each unresolved one becomes an open question; it is never quietly decided.
- Label every statement by status: **Agreed** (agreed with the user or the ticket), **Assumed** (assumption, needs confirmation), **Proposed** (your proposal). Never turn an assumption into a requirement.
- In a code repo, ground the spec in current behavior: what the system does today, with file:line, verified by reading code or running it. Say which.
- Don't pick technology or implementation early. Stay at the abstraction level that is detailed enough to build from, without constraining the design for no reason.
- MVP first; name what is deferred. Challenge requirements that look wrong, with the reason.
- When editing the user's draft, keep their intent and business rules. Improve the wording only; flag any business change as a proposal instead of making it.

## 1b. Register and abstraction

Follow the document rules in the lore style (`style.md`, "Writing documents"): a professional technical register in the chat language rather than the chat tone, named concepts before detail, and Problem, Impact, Objective, Capability and Mechanism kept in separate places. For a product or system overview (README, design doc), open with what it is and its core capabilities, then context and problems with their impact, objectives, capabilities mapped to mechanisms, constraints, then usage.

## 2. Choose sections, don't fill a template

Pick only the sections the problem needs, in this order of flow (overview → detail, goal → requirement → solution):

Background & Problem · Objective · Scope / Out of scope · Functional requirements · Non-functional requirements · Business rules · Expected behavior · Architecture & technical design · Data flow & state · Edge cases & error handling · Configuration · Acceptance criteria · Risks & dependencies · Open questions

Don't add a section to look complete. Don't split into many small headings.

Form by content: prose to explain reasoning and cause/effect; bullets for independent items; tables for comparisons, business rules, configuration and test cases; a diagram (arrow chain or mermaid) for architecture, data flow or sequences. Each paragraph is one topic, each sentence one idea, and ideas connect logically rather than as loose bullets. Replace general statements with concrete behavior, conditions or results.

## 3. Requirements and acceptance criteria

- Each requirement states, where relevant: actor, condition, expected behavior, result. Give it an id (`R1`, `R2`…).
- Acceptance criteria are concrete, testable and quantified when there is a basis for numbers. Give them ids (`AC1`…) and link each to its requirement. Given/When/Then or a table (case | input/condition | expected) both work.
- Edge cases and errors get explicit expected behavior, not "handle gracefully".

The ids carry into implementation: in lore:start Phase B, each test and each verify row names the `AC` it covers, and the report lists any `AC` not verified.

## 4. Adjust to the reader

Ask who the spec is for if it is not clear.

| Reader | Emphasis |
|---|---|
| Dev | logic, architecture, behavior, constraints, technical trade-offs |
| QC | expected behavior, business rules, boundary conditions, acceptance criteria |
| PO | goal, user experience, scope, product impact; no implementation detail |
| Manager | outcome, impact, risk, ownership, feasibility |

## 5. Self-check before returning

Fix what fails, then return:
- Does it solve the right problem? Are scope and out-of-scope explicit?
- Any requirement that is ambiguous, contradictory or untestable?
- Any assumption not labeled, or not listed under open questions?
- Do the sections follow from each other? Anything redundant or said twice?
- Could a Dev build from it, and a QC test from it, without asking you?
- Can it be shorter and clearer without losing substance?

Standards: clarity over complexity, substance over verbosity, precision over generalization, coherence over fragmentation, abstraction without ambiguity, professionalism without academic overhead, practicality over theoretical perfection, outcome over activity, simplicity without oversimplification.
- Is the register professional (no spoken phrasing, no emotive wording) and is each concept named consistently?

## 6. Where it goes

- Inside lore:start: the MVP spec of step 1b is already at `.kb/.work/<ticket>.spec.md`; extend that file, keep its locked content unless the user approves a change, and the lock checkpoint covers the result.
- Standalone: write to `.kb/.work/<slug>.spec.md` unless the user names a place. Specs are not knowledge entries; don't put them in `.kb/domains/`.
- If `.kb/lore.yaml` doesn't exist, create nothing under `.kb/`: return the spec in the reply, or write it where the user says.
- End by asking the open questions one per message, most decision-changing first, each with its context and a recommendation as `lore:start` describes, and one plain line saying how many remain open.
