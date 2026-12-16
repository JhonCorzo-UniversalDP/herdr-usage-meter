# herdr-usage-meter

A [herdr-app](https://github.com) mod that puts your Claude Code plan usage in one small chip in the top or bottom bar.

## The number on the chip

- It shows the **current session** usage.
- When the **weekly** limit reaches **80%**, it takes over if it is higher than the session.
- **Fable never sets the number.** It is a model-only limit: when it is full you can still work with other models. From 80% it shows as a small side tag ("Fable 93%", or "Fable paused" when full), and it is never red. Red means you are blocked.

Example: session 21%, weekly 50%, Fable 35% → the chip shows **21%**.

Colors: green under 75%, amber 75–89%, red 90% and up.

## The popup

Click the chip to see session and weekly as colored progress bars, with Fable nested under weekly as a model limit. Each says when it restarts.

## Data

It reads the same endpoint as Claude Code's `/usage` (`api.anthropic.com/api/oauth/usage`), using the local Claude Code login in `~/.claude/.credentials.json`. The token goes only to Anthropic and is never printed or stored. It reads every 5 minutes and backs off when the server sends Retry-After.

## Status

Design stage. Design ideas: https://claude.ai/artifact/BT7Tdv2Lz2vCj7SS96wUQ7
