---
name: design
description: Design the architecture for a new feature or subsystem by reasoning from the problem itself, using the owner's design mindset and their exemplar modules for style, not a fixed architecture. Use when the user asks to design a system or module, or from lore:start gate 3 for feature tickets of size M/L.
argument-hint: "<feature, ticket, or brief>"
---

# lore:design

The goal is the architecture that fits this problem, not the one used last time. Techniques (pipeline, state machine, proxy, policy) are consequences of answering design questions; never start from a technique. The lore style applies; this skill adds the design method.

## 1. Answer the six questions for this feature first

Before opening any exemplar, answer each question from the requirements and the code that the feature touches. Each answer is a fact (with evidence), an assumption, or "unknown". Questions with "unknown" answers that change the design go to the user.

| # | Question | What it decides |
|---|---|---|
| 1 | What states and stages does the data go through? Model data before behavior. | The shape: pipeline, state machine, lifecycle, plain call |
| 2 | What will change and what stays fixed? | What is core, what becomes policy, strategy or config |
| 3 | What is outside our control (legacy code, platform, OS, network, other teams' modules)? | What sits at the edge behind an adapter or proxy |
| 4 | How does it fail, and how does it recover? Classify failures (retryable, fatal, partial). | Result types, retry, checkpoint, resume, lock, fallback |
| 5 | How will we know it works in production? | Logs, QoS, metrics, hooks, debug tools |
| 6 | How does it reach production safely? | Feature flag, safe default, fallback path, QC fault injection, rollout and cleanup |

## 2. Identify the problem shape, then the candidate technique

| Problem shape | Candidate technique |
|---|---|
| One request transformed through several stages | Pipeline with a typed output per stage; thin steps, logic in small classes |
| Long-running, multi-step, must survive restarts | Persisted state machine with checkpoints, bounded retry, resume, a lock against double runs |
| Wrapping a platform API or legacy code | Proxy or adapter that keeps the caller's interface unchanged |
| Decision rules that vary or get tuned | Policy or strategy object fed by config |
| Reacting to events from elsewhere | Observer or subscription, isolated so one listener cannot break others |
| Simple read/write with little logic | A plain service. Build no framework |

A feature can combine shapes (e.g. a state machine whose each step is a small pipeline). It can also match none: say so and design from the six answers directly.

## 3. Rules against bias

1. **Every structural choice names the question that forces it.** "Pipeline because Q1: five stages with different data" is valid. A choice with no forcing answer is removed; take the simplest design that answers all six.
2. **Exemplars give style, not shape.** Read them after steps 1–2, to match how the owner layers code, wires config, logs, names, tests and rolls out. Never copy an exemplar's shape because it worked there.
3. **Several shapes fit → several options.** Show them with their trade-offs; don't pick silently.
4. **Match the size.** A size S problem gets a size S design; don't add layers, hooks or generics that no answer requires.

## 4. Exemplars

Exemplars are the repo's own reference modules, saved as entries under `.kb/architecture/` (`arch-<name>.md`, one per module, with its key files as sources so they go stale when the module changes). Each records: the problem it solved, its shape, how it answered the six questions, and its style traits.

- List `.kb/architecture/`, read only the entries whose style is relevant (usually 1–2), and cite them as "style theo <exemplar>".
- No exemplars yet, or repo not inited: design from the six questions only, and say there was no exemplar to follow.
- Exemplars are only added with the user's approval: at `lore:init`, or after a feature is done (offered at `lore:start` gate 8, using the format above).

## 5. Present

One message, in this order:

1. **One sentence**: the recommended shape and the one or two answers that decide it.
2. **The six answers**, a table `# | answer | source/assumption`, short.
3. **Options**: 2–3 when shapes compete, otherwise one. For each: a short arrow diagram of components and data flow, then a table `decision | from question | style follows`.
4. **Comparison table** for options: the lore:start gate 3 criteria plus "complexity relative to the size of the problem".
5. **What can wait**: layers or capabilities deliberately left out of the MVP and when they would be needed.
6. Then ask which option to build through `AskUserQuestion`, the recommended one first; when a flow called this skill, as that flow describes.

Never decide for the user. With a spec, each decision traces to an `R…`.
