# claude-mods

A Claude Code plugin marketplace holding my mods. Each mod lives in its own folder under `plugins/` and is listed in `.claude-plugin/marketplace.json`.

## Mods

| Mod | What it does |
| --- | --- |
| [`subagent-model-router`](plugins/subagent-model-router) | Before each subagent starts (from the `Agent` tool, a Workflow script or another plugin), a cheap classifier (Haiku) judges the task and runs it on the cheapest model (Haiku, Sonnet, Opus or Fable) that will do it as correctly as the parent's model would. A model more expensive than the parent's is used only after you approve it in a dialog; declining or dismissing keeps the parent's model. It leaves explicit models, forks, teammates and resumed agents alone, and falls back to the parent's model on any doubt or error. Options: `enabled`, `classifierModel`, `floor`, `skipTypes` (comma-separated agent types whose own model must win: an explicit model outranks an agent definition's `model:` frontmatter, so list custom agents with a pinned model here), `notify` (`toast` or `off`), `upgrades` (`ask` or `never`). `/subagent-router` lists this session's routing decisions with an estimated saving (each run's own tokens priced on both models at list price, minus the classifier calls), and every decision, including "kept the main model", is written to the debug log (`claude --debug`). |

## Install

At the prompt of a Claude Code terminal session:

```
/plugin marketplace add bkndry/claude-mods
/plugin install subagent-model-router@claude-mods
```

Or in one line: `/plugin install subagent-model-router --marketplace bkndry/claude-mods`

From a shell:

```
claude plugin install subagent-model-router --marketplace bkndry/claude-mods
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `bkndry/claude-mods`, then Add plugin.

A private repository installs only for people who can read it on GitHub and whose machine already holds a git credential for github.com (an SSH key, or `gh auth login` then `gh auth setup-git`).

## Developing

- Run a mod from its folder with hot reload: `claude --plugin-dir plugins/<mod>`
- Check it: `claude plugin validate plugins/<mod>` and `claude plugin test plugins/<mod>`
- Try the marketplace locally: `claude plugin marketplace add <path to this repo>`, then `/reload-plugins` after edits.
- Add a mod: put its folder under `plugins/`, add an entry to `.claude-plugin/marketplace.json`.
