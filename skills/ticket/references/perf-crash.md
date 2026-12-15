# Perf / crash

- Gate 1: collect the crash log or stack trace, version, OS, frequency and the data size involved. For perf: the metric, current value and target.
- Gate 2: symbolicate or map the stack to the source; for perf, profile before guessing (CPU profile, heap snapshot, timing logs). State the measurement, not a hunch.
- Gate 3: compare the fix's cost (complexity, memory, risk) with the gain measured in gate 2.
- Gate 4: record the baseline numbers with the method so they can be re-run.
- Gate 5: crash → a test with the input that crashed; perf → the same measurement before and after, same machine and data.
- Gate 7: report the numbers and what conditions they were not measured under.
