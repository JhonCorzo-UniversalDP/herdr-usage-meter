# herdr-usage-meter

A [herdr-app](https://github.com) mod that puts your Claude Code plan usage in one small chip in the top or bottom bar.

## The number on the chip

- It shows the **current session** usage.
- When the **weekly** or **Fable** limit reaches **80%**, that limit takes over if it is higher than the session.

Example: session 21%, weekly 50%, Fable 35% → the chip shows **21%**.

Colors: green under 75%, amber 75–89%, red 90% and up.

## The popup

Click the chip to see all three limits as colored progress bars, each with when it restarts.

## Data

It reads the same endpoint as Claude Code's `/usage` (`api.anthropic.com/api/oauth/usage`), using the local Claude Code login in `~/.claude/.credentials.json`. The token goes only to Anthropic and is never printed or stored. It reads every 5 minutes and backs off when the server sends Retry-After.

## Status

Design stage. Design ideas: https://claude.ai/artifact/BT7Tdv2Lz2vCj7SS96wUQ7
