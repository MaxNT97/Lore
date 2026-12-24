---
name: discuss
description: Talk through the open step of a lore flow (a ticket in lore:start, a new repository in lore:new) before deciding it - clarify the problem, the options or a doubt over several messages, without the step's question coming back after every reply. The step stays open; nothing is decided until the user returns to it. Use only when the user runs /lore:discuss.
argument-hint: "[topic]"
---

# lore:discuss

Discussion mode for the step that is open now. Its purpose is to make the problem of that step clear enough to decide: what it is about, what the options mean, what a doubt or an answer would change. The step itself is decided afterwards, through its own question.

## Which step

The flow open in this conversation; otherwise the briefs in `.kb/.work/*.md` whose `phase` is not `done`. With more than one, ask which one in a single line of plain text, listing them by ticket and current step. With none, say there is no open step in one line and talk the topic through as an ordinary conversation, with nothing recorded.

When this is the first command of the session, read first what the flow reads on resume: for `lore:new`, `${CLAUDE_PLUGIN_ROOT}/style.md`, the sections of `lore:start` that `lore:new` names and the phase file of the brief's `phase`; for `lore:start`, the brief, the phase file and `.kb/.lore/refs/reporting.md`. The step's question has to be asked again later with the same rules.

Read from the brief: `phase`, `step`, the open question of the step, its open items under `## Questions`, and the spec when one exists.

## Language and register

Replies use the chat tone, in the brief's `chat_language` (else `chat_language` in `.kb/lore.yaml`), including the footer line and the `discussing:` value. The leaving message is an approval gate in the document register. `## Discussions` lines are written in the language the brief is written in.

## Entering

1. Set `discussing: <topic, in a few words>` in the brief frontmatter (the topic from the argument, else the open question of the step, named in the chat language).
2. Record the open question, unless `## Discussions` already has it for this step: `- [<step name>] Open question: <the decision>; options: <each in a few words>; recommended: <option>` (the section goes after `## Questions`; create it when absent). When the step's options were not presented yet, write what the step will decide and `options: not presented yet`. Leaving takes the "before" from this line, so it survives a new session.
3. The first message: one line saying which step is open, what it waits for, and that it stays open during the discussion. With a topic, go straight into it. Without one, name the one to three points of the step that seem least clear, each in one sentence, and ask in plain text which to take first, or what the user wants to clarify.

A dialog answer whose free text starts with `/lore:discuss` enters discussion mode exactly as the command does.

## During the discussion

- **No dialog, no pull back.** Never call `AskUserQuestion`, never re-ask the step's question, and never add the `Still on…` reminder. A question to the user is asked in plain text, one at a time.
- **Clarify, do not decide.** Explain, compare, give an opinion when asked, labeled as verified (with its source), assumption or judgment. Answer in the depth the user asks, also for a question that belongs to a later step. Facts the code, git, the kb or the ticket can answer are looked up, not asked: reading and read-only commands are allowed, under the same rules on sensitive files and secrets as the flow.
- **No later work.** Change no file other than the brief, create no branch, write no code, plan or spec text. A sample, a sketch or a comparison table in chat is fine when it makes a point clearer.
- **The interruption rules still sort what comes up.** A question that belongs to a later step is recorded for it; something that reopens a settled step is named, with what would be redone, and decided only on return. A preference for a later step is recorded for that step, and when it narrows the current options it may change the current recommendation: say the new recommendation rests on that preference, keep the option it excludes in the question, and still confirm the preference at its own step.
- **Keep the record.** When a point becomes clear, add one line under `## Discussions`: `- [<step name>] <what was clarified, in one sentence>`. Questions and preferences go under `## Questions`, as the interruption rules describe. Never a transcript.
- **End each reply with one short line**: the topic, the step it serves, and how to go back, e.g. `Discussing the log choice for Options; say "back" when you are ready to decide.` (in the chat language).
- When the points look clear enough to decide, say so once in that line. Never leave the mode on your own.

## Leaving

The discussion ends when the user asks to go back in any words ("back", "quay lại"), sends a bare "ok", runs `/lore:discuss` again without a topic, or gives the step's answer outright. A message that asks something is never the step's answer and never a way out, even when it starts with "ok". A bare "ok" ends the discussion and re-asks; it does not accept the recommendation. `/lore:discuss <new topic>` switches the topic and stays in the mode.

On leaving, remove `discussing:` from the brief, then one message:

1. **What was clarified**, as a short list.
2. **What changed for the decision**: the context, an option, the recommendation or the spec, each as before → after, the "before" taken from the open-question line. When nothing changed, say so in one line. A change to a locked spec is proposed here, never written: it follows the spec rules of the flow (show the change, approve it, log it under `## Deviations`).
3. **The step's question again**, through `AskUserQuestion`, with the options and recommendation updated by what changed, as the flow's question rules describe.

When the user gives the answer outright, skip the question: parts 1 and 2 shrink to one line, or to none when nothing was clarified. Points named at entry that are still open are stated with the assumption lore will use and recorded under `## Questions` as `[default]`. Record the answer and continue as the flow prescribes after that step's answer.

## Resume

A brief that still has `discussing:` (a new session, or after `/compact`) is in discussion mode: the flow's first message says what was being discussed, with the points recorded under `## Discussions`, and continues the discussion; the user can go back at once.
