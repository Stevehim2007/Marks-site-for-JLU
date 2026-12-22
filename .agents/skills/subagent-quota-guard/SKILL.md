---
name: subagent-quota-guard
description: >-
  Enforces strict subagent quota, model tier, concurrency, lifecycle cleanup, and
  shared-spec rules. MUST be activated BEFORE invoking any subagent (`invoke_subagent`)
  or multi-agent workflow (`run_workflow`). Limits concurrent subagents to at most 4,
  restricts models to Gemini Helium or flash_lite, kills finished subagents immediately,
  and shares one requirements document across subagents to avoid repeating prompt context.
---

# Subagent Quota & Concurrency Guard

Follow these four mandatory rules whenever delegating work to subagents (`invoke_subagent`) or orchestrating multi-agent workflows (`run_workflow`).

## 1. Concurrency Cap (Max 4 At Once)
- Never have more than **4** active subagents running simultaneously.
- In `invoke_subagent` calls: launch at most **4** subagents per wave; wait for a wave to complete and clean it up before launching the next wave.
- In `run_workflow` scripts: set `wave_size <= 4` (never fan out more than 4 concurrent `agent()` calls inside `parallel()`).

## 2. Allowed Subagent Models Only (`Helium` or `flash_lite`)
- **Simple / repetitive / mechanical tasks** (OCR extraction, batch formatting, boilerplate edits, log scanning): ALWAYS pass `Model: "flash_lite"` (or `model="flash_lite"` in `run_workflow`).
- **Tasks requiring stronger reasoning** (code review, complex refactoring, architecture research): pass a **Gemini Helium** tier such as `Model: "Gemini Helium (Medium)"` or `Model: "Gemini Helium (Low)"` (or `"Gemini Helium (High)"` only when strictly necessary).
- **Forbidden**: Do NOT spawn subagents with `inherit` (if parent is Neon/Pro), `pro`, or `Gemini Neon (...)` models unless the user explicitly overrides this rule in the current turn.

## 3. Shared Requirements Document (Zero Repeated Context)
- Whenever launching **2 or more** subagents (or a workflow with multiple batches) that share background rules, schemas, conventions, or requirements:
  1. Write all shared instructions, schemas, acceptance criteria, and file lists **once** into a single markdown file (e.g. `<Artifact Directory Path>/scratch/shared-spec.md`).
  2. Keep each subagent's `Prompt` ultra-short: state **only** its specific slice/target plus:
     `请先使用 read_file 读取共享需求文档 <absolute_path>，严格按其中规范执行并返回结果。`
  3. Do NOT paste duplicated long specifications into every subagent prompt.

## 4. Immediate Cleanup After Use
- As soon as a subagent finishes and you have collected its result, **immediately** terminate it with `manage_subagents(Action="kill", ConversationIds=[...])` (or `Action="kill_all"` once a wave is finished).
- Before killing any subagent that used `Workspace: "branch"` or `"share"`, make sure its edits/outputs are integrated first.
- Exception: idle `browser` subagents only when actively awaiting user login/follow-up on the same tab; once the browser flow is completely done, kill it too if no longer needed.

## Quick Pre-Flight Checklist
- [ ] Shared spec file written to scratch (if >= 2 subagents)?
- [ ] Active subagent count + new launches <= 4?
- [ ] Every subagent `Model` is `flash_lite` or `Gemini Helium (...)`?
- [ ] Previous finished subagents already killed via `manage_subagents`?
