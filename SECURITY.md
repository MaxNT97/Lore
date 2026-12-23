# Security policy

## Reporting a vulnerability

Please report security issues privately through GitHub's "Report a vulnerability" form on the repository's Security tab (https://github.com/MaxNT97/Lore/security/advisories/new). Do not open a public issue for a vulnerability.

Include what is affected (a hook, a tool under `tools/`, a skill), the steps to reproduce, and the impact. You will receive an acknowledgement, and a fix will be released as a new plugin version.

## Supported versions

Only the latest released version is supported.

## Scope

Lore runs locally: its hooks execute Node.js scripts from the plugin's `tools/` folder, and it reads and writes files in the repository's `.kb/` folder. Reports about these scripts reading or writing outside their documented scope (see PRIVACY.md), running commands the developer did not approve, or exposing secrets are in scope.
