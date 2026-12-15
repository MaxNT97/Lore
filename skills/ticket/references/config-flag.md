# Config / feature flag

- Gate 1: name the flag or config key, its source (remote config, build define, env, local file), the default, and who flips it.
- Gate 2: find every read of the key and the code paths for each value; check caching and when a new value takes effect (restart, reload, live).
- Gate 3: options cover the default value, the behavior when the key is missing or malformed, and backward compatibility with old clients or configs.
- Gate 5: tests for each value, including missing.
- Gate 7: state which values and transitions were verified and how to roll back.
