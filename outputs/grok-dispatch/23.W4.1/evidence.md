# Grok dispatch evidence — 23.W4.1

Append-only log (Story 224.W1.2 AC5). Re-runs preserve prior entries.

### 2026-07-20T02:52:14.857Z — run 23-wave-4-2026-07-20T02:42:04.381Z

- engine: grok
- prompt_file: /Users/rafaelcosta/Projects/academia-lendaria-ads-studio-epic-20-campaign-readiness/docs/stories/epic-23/evidence/W4-GROK-EXECUTION-PROMPT.md
- cmd: grok --prompt-file "/Users/rafaelcosta/Projects/academia-lendaria-ads-studio-epic-20-campaign-readiness/docs/stories/epic-23/evidence/W4-GROK-EXECUTION-PROMPT.md" -m grok-4.5 --permission-mode dontAsk --no-subagents --disable-web-search --no-memory
- recovery: timeout+handoff
- workdir: /Users/rafaelcosta/Projects/academia-lendaria-ads-studio-epic-20-campaign-readiness/.claude/worktrees/story-23.W4.1
- story_path: docs/stories/epic-23/STORY-23.W4.1-integridade-jornada-fonte-unica-batch-timeline.md
