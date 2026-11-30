# gemini-cli-autonomy-kit

[한국어 README](README.ko.md)

Make [Gemini CLI](https://github.com/google-gemini/gemini-cli) work through a coding task on its own, the way Claude Code does, without approving every `ls`, `git diff` and `npm test` by hand. Deleting files, pushing, publishing and touching secrets still need you.

The kit is three files for your Gemini CLI user directory, plus an installer:

| File | Goes to | What it does |
|---|---|---|
| `policies/autonomy.toml` | `~/.gemini/policies/` | Policy-engine rules: allow read-only, test and build commands; ask before destructive or remote ones; block a short list of dangerous commands and secret files |
| `config/settings.json` | merged into `~/.gemini/settings.json` | Starts in `auto_edit` mode (file edits without prompts) and turns YOLO mode off |
| `config/GEMINI.md` | `~/.gemini/GEMINI.md` | Working rules: read before editing, smallest change, verify by running, keep going after failures, report honestly |

## What runs without asking

| Decision | Examples |
|---|---|
| **Allow** | `ls`, `cat`, `grep`, `rg`, `find`, `git status/diff/log/show/add/commit`, `git checkout -b`, `npm test`, `npm run lint/build`, `npm ci`, `pytest`, `go test`, `cargo test`, `npx tsc`, PowerShell `Get-ChildItem`, `Select-String` |
| **Ask** | `rm`, `mv`, `Remove-Item`, `git push`, `git reset`, `git clean`, `git rebase`, `npm install <pkg>`, `pip install`, `npm publish`, `docker`, `kill`, `ssh`, `find … -delete`, anything with `>` redirection, anything not listed |
| **Block** | `sudo`, `rm -rf /`, `rm -rf ~`, `git push --force`, `curl … \| bash`, `irm … \| iex`, `dd`, `mkfs`, `shutdown`, `chmod -R 777`, `env`, `printenv`, reading or editing `.env`, `oauth_creds.json`, `credentials.json`, private keys |

Gemini CLI checks each part of a chained command (`a && b`) separately, so `git status && rm -rf build` still asks.

## Install

Requires Node.js 20+ and Gemini CLI.

```bash
git clone https://github.com/clicksye/gemini-cli-autonomy-kit
cd gemini-cli-autonomy-kit
node install.mjs           # shows what will change
node install.mjs --apply   # installs; existing files are backed up as *.bak-<time>
```

Restart Gemini CLI and run `/policies list` to confirm the rules loaded.

- If you already have `~/.gemini/GEMINI.md`, the installer leaves your text alone, writes the rules to `autonomy-kit.md` and adds `@./autonomy-kit.md` at the end of your file.
- Existing `settings.json` keys are kept; only the two keys above are set.
- `node install.mjs --remove` removes the policy and the rules file. Restore a `settings.json.bak-*` file if you want the old settings back.

> **Why the user directory?** Gemini CLI currently ignores policies in a project's `.gemini/policies` folder ([issue #18186](https://github.com/google-gemini/gemini-cli/issues/18186)), so the rules have to live in `~/.gemini/policies`.

## Optional: start with a clean environment

Your terminal may hold keys for other services (`OPENAI_API_KEY`, `GITHUB_TOKEN`, cloud credentials). The agent's shell inherits them. `bin/gemini-clean-env.mjs` starts Gemini CLI without them:

```bash
node bin/gemini-clean-env.mjs --check                 # list what would be removed (names only)
node bin/gemini-clean-env.mjs                         # start Gemini CLI
node bin/gemini-clean-env.mjs -- --model <name>   # pass arguments after --
```

`GEMINI_API_KEY` is kept. To keep it out of your shell profile altogether, put `GEMINI_API_KEY=...` in `~/.config/gemini-autonomy/gemini.env` (or pass `--key-file <path>`), outside any project folder.

## Customize

Edit `~/.gemini/policies/autonomy.toml`. Higher `priority` wins; the kit uses 950/900 for blocks, 800 for asks and 100 for allows. To always allow `npm install`, for example:

```toml
[[rule]]
toolName = "run_shell_command"
commandPrefix = "npm install"
decision = "allow"
priority = 850
```

See the [policy engine reference](https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/policy-engine.md) for all fields.

## Tests

The tests load `autonomy.toml` into Gemini CLI's own policy engine (`@google/gemini-cli-core`) from a temporary user directory and check more than 60 commands and 15 secret-file paths against the expected decision.

```bash
npm install
npm test
```

## Limits

- This is a guardrail, not a sandbox. Allowed commands such as `npm test` run project code, which can do anything that code does. Use Gemini CLI's sandbox (`--sandbox`) for untrusted repositories.
- Prefix rules match how a command starts. A determined workaround (an alias, a script file) can get past them; the working rules tell the agent not to try, and anything unlisted still asks.

## License

MIT
