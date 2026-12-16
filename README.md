# herdr-usage-meter

A [herdr-app](https://github.com) mod that puts your Claude Code plan usage in one small chip in the top or bottom bar.

## The number on the chip

- It shows the **current session** usage.
- When the **weekly** or **Fable** limit reaches **80%**, it takes over if it is higher than the session; the highest one wins.
- **Fable at 100% no longer counts.** A full Fable limit only pauses that model, and other models still work, so the number goes back to session or weekly.

Example: session 21%, weekly 50%, Fable 35% → **21%**. Session 30%, weekly 55%, Fable 100% → **30%**.

Colors: green under 75%, amber 75–89%, red 90% and up.

Chip (design C): the number plus two mini bars for session and weekly; the one that sets the number is colored.

## The popup (design P1)

Click the chip to see the three limits as the same compact colored progress bars, each with when it restarts, plus a refresh button.

## Data

It reads the same endpoint as Claude Code's `/usage` (`api.anthropic.com/api/oauth/usage`), using the local Claude Code login in `~/.claude/.credentials.json`. The token goes only to Anthropic and is never printed or stored. It reads every 5 minutes and backs off when the server sends Retry-After.

## Status

Design stage. Design ideas: https://claude.ai/artifact/BT7Tdv2Lz2vCj7SS96wUQ7
