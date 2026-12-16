# Bug: UI / behavior

- Gate 1: get the exact screen, the input sequence and the platform (OS, build, theme, language). Ask for a screenshot or video if the symptom is visual.
- Gate 2: reproduce it first (test, story or app). Trace from the event handler or state change to the render; check focus, selection and async ordering. Visual bugs: check the CSS cascade and the stacking context before the JS.
- Gate 3: prefer a fix at the source of wrong state over a guard at the render site; name the other screens that share the component.
- Gate 5: a unit or component test reproducing the exact input sequence; for pure CSS, describe the manual check and the screens to compare.
- Gate 6: list the shared components touched and check their other usages.
