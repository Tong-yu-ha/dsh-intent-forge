# dsh-intent-forge

> One vague sentence in, several working UI prototypes out.
> A [DeepSeek Harness](https://github.com/deepseek-ai) plugin for people who can't write prompts — or can't articulate what they want yet.

The plugin plays **architect** and **the user** at the same time:

1. **Architect** turns "I want something for my shop's books" into a structured brief: goal, users, scenarios, must-haves, explicit non-goals, constraints, acceptance criteria, risks.
2. **Advocate** is a simulated user agent that answers on the user's behalf, in first person ("if it takes three taps I'll stop using it", "don't make me sign up"), and pushes concrete patches until the brief converges.
3. **Renderer** turns the same brief into 5 **structurally different** single-file HTML prototypes (different skeleton, density, and input model), each usable offline by double-clicking.

The person never has to act as the AI architect. They only look at the results and say "too flashy" / "text too small" / "I need export" — the next batch changes structure, not just colors.

- Pure ESM, zero runtime dependencies, Node ≥ 22.
- Tools: `forge_start`, `forge_revise`, `forge_status`.
- Outputs: `START-HERE.html`, `gallery.html`, `BRIEF.md`, `SCORECARD.md`, `PROMPT-PACK.md`, `run.json`, auditable `rounds/`, and `variants/<style>/index.html`.
- 7 styles: paper / aurora / terminal / editorial / candy / brutalist / mono.
- Anti-self-confirmation scoring: architect defaults count half, duplicates are discounted, filler is length-capped, scoring is order- and round-independent (covered by tests).

Full documentation, install steps, and design notes (in Chinese): **[README.zh.md](./README.zh.md)**.

## Quick start

```bash
node --test                 # 26 unit tests
node scripts/smoke.mjs      # watch the clarification loop converge
node scripts/selftest.mjs . # run the real tools with a fake host ctx
```

## License

MIT