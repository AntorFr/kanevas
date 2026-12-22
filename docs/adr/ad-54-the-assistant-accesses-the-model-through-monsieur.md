# AD-54 — The assistant reaches the model through the administrator's Claude subscription

## Status

In force.

## Context

The assistant needs a model. The Agent SDK is driven with a Claude subscription token set by the instance administrator.

## Decision

The assistant uses the `claude-agent` transport (AD-73) with the subscription of the instance's owner. The risk is known and accepted: the Agent SDK documentation does not allow using the claude.ai login or its limits in a third-party product without Anthropic's agreement, and Kanevas serves accounts other than the owner's. Credentials are set by the administrator (AD-109, AD-112).

## Consequences

Without a token the assistant is unavailable (AD-77).
