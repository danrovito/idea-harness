# Security

idea-harness runs hook scripts on your machine inside Claude Code, and its hooks are part of what keeps an agent inside its scope. A way to bypass a hook (writing outside Allowed files, running a blocked command, escaping the allow-list) is a security issue.

## Reporting

Please do not open a public issue for security problems. Use GitHub's private vulnerability reporting on this repository (Security tab, "Report a vulnerability").

Include the hook involved, the exact input or command that got through, and what you expected to be blocked.

## Scope note

The hooks are guardrails for an agent, not a sandbox against a determined attacker. For untrusted or overnight runs, also use an isolated worktree or container.
