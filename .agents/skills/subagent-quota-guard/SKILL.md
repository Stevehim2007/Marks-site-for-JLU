---
name: subagent-quota-guard
description: >-
  Enforces strict subagent quota, model tier, concurrency, lifecycle cleanup, and
  shared-spec rules. MUST be activated BEFORE invoking any subagent (`invoke_subagent`)
  or multi-agent workflow (`run_workflow`). Limits concurrent subagents to at most 4,
  defaults to flash_lite or Gemini Helium (allowing stronger models like Neon only for
  genuinely very complex tasks), kills finished subagents immediately, and shares one
  requirements document across subagents to avoid repeating prompt context.
---

# Subagent Quota & Concurrency Guard

Follow these four mandatory rules whenever delegating work to subagents (`invoke_subagent`) or orchestrating multi-agent workflows (`run_workflow`).

## 1. Concurrency Cap (Max 4 At Once)
- Never have more than **4** active subagents running simultaneously.
- In `invoke_subagent` calls: launch at most **4** subagents per wave; wait for a wave to complete and clean it up before launching the next wave.
- In `run_workflow` scripts: set `wave_size <= 4` (never fan out more than 4 concurrent `agent()` calls inside `parallel()`).

## 2. Tiered Subagent Model Selection (Default `flash_lite` / `Helium`)
- **Simple / repetitive / mechanical tasks** (OCR extraction, batch formatting, boilerplate edits, log scanning): ALWAYS pass `Model: "flash_lite"` (or `model="flash_lite"` in `run_workflow`).
- **Standard reasoning tasks** (code review, normal refactoring, architecture research): default to **Gemini Helium** tiers such as `Model: "Gemini Helium (Medium)"` or `Model: "Gemini Helium (Low)"` (or `"Gemini Helium (High)"`).
- **Genuinely very complex tasks** (deep algorithmic/security analysis, hard cross-module debugging, high-stakes architecture design where Helium is insufficient): stronger models such as **Gemini Neon** (or `pro`) ARE permitted, but use them sparingly and only for the specific complex subtask—never for routine fan-out batches.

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
- [ ] Every subagent `Model` uses `flash_lite` or `Gemini Helium (...)` (or stronger model like Neon only if genuinely very complex)?
- [ ] Previous finished subagents already killed via `manage_subagents`?
