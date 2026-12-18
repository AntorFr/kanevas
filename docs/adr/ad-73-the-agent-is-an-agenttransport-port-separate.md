# AD-73 — The agent is an `AgentTransport` port, separate from the text transport

## Status

In force.

## Context

The text transport reused from Antre-du-maitre is designed for a turn without tools; the assistant needs tools.

## Decision

The assistant talks to a port `AgentTransport` (`transport.ts`) with two adapters: `claude-agent` (Agent SDK, AD-54) and `bouchon` (AD-78). For `claude-agent`: the catalogue tools are exposed through an in-process MCP server named `kanevas`; `tools` is empty (no SDK built-in tool: no files, shell or network); `settingSources` is empty (the SDK loads no pod setting); `allowedTools` holds only the catalogue's `mcp__kanevas__<tool>`; `permissionMode` is `dontAsk`; `maxTurns` is 12; an `AbortController` stops the call; the token is passed only in the call's `env`, read only through `jeton.ts`, never logged or returned. Events are collected by the orchestration around the tools, not by the adapters.

## Rejected options

Reusing the text transport (no tools); the SDK built-in tools (a back door into the pod).

## Consequences

A tool such as an image or a proposal is added to the catalogue without changing the port. Errors are `ErreurAssistant` with a fixed message, never the cause, which could quote the token. The `claude-agent` adapter is exercised in tests through a fake `query`.
