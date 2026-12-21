import { db, mapKnowledgeRow, type KnowledgePoint } from './db.js';

export interface AiConfig {
  scope: string;
  provider_type: 'openai_compat' | 'gemini';
  base_url: string;
  api_key: string;
  model: string;
  cache_mode: 'chapter_rag' | 'prefix_cache' | 'gemini_context_cache';
  gemini_cache_name: string;
  gemini_cache_expires_at: string;
  gemini_cache_scope: string;
  gemini_cache_tokens: number;
  updated_at?: string;
}

export interface GeneratedQuestion {
  type: 'cloze' | 'recitation';
  chapter: string;
  section: string;
  topic: string;
  prompt: string;
  blanks: string[];
  answer_points: string[];
  full_answer: string;
  hint: string;
  explanation: string;
  importance: number;
  source_book: string;
  page_ref: string;
}

export interface AiGradeResult {
  score: number;
  is_pass: boolean;
  matched_points: string[];
  missed_points: string[];
  feedback: string;
}

const DEFAULT_CONFIG: AiConfig = {
  scope: 'global',
  provider_type: 'openai_compat',
  base_url: 'https://api.deepseek.com/v1',
  api_key: '',
  model: 'deepseek-chat',
  cache_mode: 'chapter_rag',
  gemini_cache_name: '',
  gemini_cache_expires_at: '',
  gemini_cache_scope: 'all',
  gemini_cache_tokens: 0,
};

export function getAiConfigByScope(scope: string): AiConfig | null {
  const row = db.prepare(`SELECT * FROM ai_settings WHERE scope = ?`).get(scope) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    scope: String(row.scope),
    provider_type: row.provider_type === 'gemini' ? 'gemini' : 'openai_compat',
    base_url: String(row.base_url || DEFAULT_CONFIG.base_url),
    api_key: String(row.api_key || ''),
    model: String(row.model || DEFAULT_CONFIG.model),
    cache_mode:
      row.cache_mode === 'gemini_context_cache' || row.cache_mode === 'prefix_cache'
        ? row.cache_mode
        : 'chapter_rag',
    gemini_cache_name: String(row.gemini_cache_name || ''),
    gemini_cache_expires_at: String(row.gemini_cache_expires_at || ''),
    gemini_cache_scope: String(row.gemini_cache_scope || 'all'),
    gemini_cache_tokens: Number(row.gemini_cache_tokens || 0),
    updated_at: String(row.updated_at || ''),
  };
}

export function getEffectiveAiConfig(userId: number): { config: AiConfig; sourceScope: 'user' | 'global' | 'none' } {
  const userCfg = getAiConfigByScope(`user:${userId}`);
  if (userCfg && userCfg.api_key.trim()) {
    return { config: userCfg, sourceScope: 'user' };
  }
  const globalCfg = getAiConfigByScope('global');
  if (globalCfg && globalCfg.api_key.trim()) {
    return { config: globalCfg, sourceScope: 'global' };
  }
  return { config: globalCfg || userCfg || { ...DEFAULT_CONFIG }, sourceScope: 'none' };
}

export function saveAiConfig(scope: string, input: Partial<AiConfig>): AiConfig {
  const existing = getAiConfigByScope(scope) || { ...DEFAULT_CONFIG, scope };
  const merged: AiConfig = {
    scope,
    provider_type: input.provider_type === 'gemini' ? 'gemini' : input.provider_type === 'openai_compat' ? 'openai_compat' : existing.provider_type,
    base_url: (input.base_url ?? existing.base_url).trim().replace(/\/+$/, ''),
    api_key: input.api_key !== undefined && input.api_key !== '__KEEP__' ? input.api_key.trim() : existing.api_key,
    model: (input.model ?? existing.model).trim(),
    cache_mode:
      input.cache_mode === 'gemini_context_cache' || input.cache_mode === 'prefix_cache' || input.cache_mode === 'chapter_rag'
        ? input.cache_mode
        : existing.cache_mode,
    gemini_cache_name: input.gemini_cache_name ?? existing.gemini_cache_name,
    gemini_cache_expires_at: input.gemini_cache_expires_at ?? existing.gemini_cache_expires_at,
    gemini_cache_scope: input.gemini_cache_scope ?? existing.gemini_cache_scope,
    gemini_cache_tokens: input.gemini_cache_tokens ?? existing.gemini_cache_tokens,
  };

  db.prepare(`
    INSERT INTO ai_settings (
      scope, provider_type, base_url, api_key, model, cache_mode,
      gemini_cache_name, gemini_cache_expires_at, gemini_cache_scope, gemini_cache_tokens, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(scope) DO UPDATE SET
      provider_type=excluded.provider_type,
      base_url=excluded.base_url,
      api_key=excluded.api_key,
      model=excluded.model,
      cache_mode=excluded.cache_mode,
      gemini_cache_name=excluded.gemini_cache_name,
      gemini_cache_expires_at=excluded.gemini_cache_expires_at,
      gemini_cache_scope=excluded.gemini_cache_scope,
      gemini_cache_tokens=excluded.gemini_cache_tokens,
      updated_at=datetime('now')
  `).run(
    merged.scope,
    merged.provider_type,
    merged.base_url,
    merged.api_key,
    merged.model,
    merged.cache_mode,
    merged.gemini_cache_name,
    merged.gemini_cache_expires_at,
    merged.gemini_cache_scope,
    merged.gemini_cache_tokens,
  );

  return getAiConfigByScope(scope) || merged;
}

export function maskApiKey(key: string): string {
  if (!key) return '';
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

export function formatKnowledgeCorpus(points: KnowledgePoint[]): string {
  const byChapter = new Map<string, KnowledgePoint[]>();
  for (const kp of points) {
    const list = byChapter.get(kp.chapter) || [];
    list.push(kp);
    byChapter.set(kp.chapter, list);
  }

  const lines: string[] = [
    '# 吉林大学《马克思主义基本原理》双教材融合知识库（马原-吉井 + 马原-学小帮）',
    '',
  ];

  for (const [chapter, list] of byChapter.entries()) {
    lines.push(`## ${chapter}`);
    for (const kp of list) {
      lines.push(`### [${kp.section || '核心考点'}] ${kp.title}（重要度:${kp.importance}/3 | 来源:${kp.page_ref || kp.source_book}）`);
      lines.push(kp.summary);
      if (kp.key_terms.length) lines.push(`- 关键词：${kp.key_terms.join('、')}`);
      if (kp.mnemonics) lines.push(`- 巧记口诀：${kp.mnemonics}`);
      if (kp.pitfalls) lines.push(`- 易错点拨：${kp.pitfalls}`);
      if (kp.exam_history) lines.push(`- 历年考情：${kp.exam_history}`);
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function getKnowledgeCorpusStats(): { totalPoints: number; totalChars: number; estimatedTokens: number } {
  const rows = db.prepare(`SELECT * FROM knowledge_points ORDER BY id ASC`).all() as Record<string, unknown>[];
  const points = rows.map(mapKnowledgeRow);
  const text = formatKnowledgeCorpus(points);
  // Rough token estimate for Chinese-heavy markdown (~0.75 tokens per char)
  const estimatedTokens = Math.round(text.length * 0.78);
  return { totalPoints: points.length, totalChars: text.length, estimatedTokens };
}

function getAllKnowledgeByScope(scope: string): KnowledgePoint[] {
  const rows =
    scope && scope !== 'all'
      ? (db.prepare(`SELECT * FROM knowledge_points WHERE chapter = ? ORDER BY id ASC`).all(scope) as Record<string, unknown>[])
      : (db.prepare(`SELECT * FROM knowledge_points ORDER BY id ASC`).all() as Record<string, unknown>[]);
  return rows.map(mapKnowledgeRow);
}

function selectRagKnowledge(chapter: string, knowledgeId?: number, highPriorityOnly?: boolean): KnowledgePoint[] {
  if (knowledgeId) {
    const single = db.prepare(`SELECT * FROM knowledge_points WHERE id = ?`).get(knowledgeId) as Record<string, unknown> | undefined;
    if (single) return [mapKnowledgeRow(single)];
  }

  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (chapter && chapter !== 'all') {
    conditions.push('chapter = ?');
    params.push(chapter);
  }
  if (highPriorityOnly) {
    conditions.push('importance >= 2');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM knowledge_points ${where} ORDER BY RANDOM() LIMIT 6`)
    .all(...params) as Record<string, unknown>[];
  return rows.map(mapKnowledgeRow);
}

function selectStableChapterPrefix(chapter: string): KnowledgePoint[] {
  const targetChapter = chapter && chapter !== 'all' ? chapter : '第一章 世界的物质性及发展规律';
  const rows = db
    .prepare(`SELECT * FROM knowledge_points WHERE chapter = ? ORDER BY id ASC`)
    .all(targetChapter) as Record<string, unknown>[];
  return rows.map(mapKnowledgeRow);
}

function geminiBaseUrl(config: AiConfig): string {
  const base = (config.base_url || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
  return base.includes('/v1beta') ? base : `${base}/v1beta`;
}

function normalizeGeminiModel(model: string): string {
  const m = model.trim() || 'gemini-2.5-flash';
  return m.startsWith('models/') ? m : `models/${m}`;
}

export async function createGeminiContextCache(
  config: AiConfig,
  scope = 'all',
  ttlSeconds = 3600,
): Promise<{ name: string; expireTime: string; totalTokens: number }> {
  if (!config.api_key) throw new Error('请先填写 Gemini API Key');
  const points = getAllKnowledgeByScope(scope);
  if (points.length === 0) throw new Error('知识库为空，无法创建缓存');

  const corpus = formatKnowledgeCorpus(points);
  const url = `${geminiBaseUrl(config)}/cachedContents?key=${encodeURIComponent(config.api_key)}`;
  const model = normalizeGeminiModel(config.model);

  const systemText =
    '你是吉林大学《马克思主义基本原理》专属出题与批改助手。下方已永久加载完整的双教材知识库，请在后续所有对话中严格依据此知识库出题（填空题/默写题）或批改默写，严禁脱离教材编造结论。';

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      displayName: `jlu-marx-${scope === 'all' ? 'full' : 'chapter'}`,
      systemInstruction: {
        role: 'system',
        parts: [{ text: systemText }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: corpus }],
        },
      ],
      ttl: `${Math.max(300, Math.min(86400, ttlSeconds))}s`,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    const errMsg = (data.error as { message?: string } | undefined)?.message || JSON.stringify(data);
    throw new Error(`创建 Gemini Context Cache 失败 (${resp.status}): ${errMsg}`);
  }

  const name = String(data.name || '');
  const expireTime = String(data.expireTime || new Date(Date.now() + ttlSeconds * 1000).toISOString());
  const usage = data.usageMetadata as { totalTokenCount?: number } | undefined;
  const totalTokens = Number(usage?.totalTokenCount || Math.round(corpus.length * 0.78));

  saveAiConfig(config.scope, {
    cache_mode: 'gemini_context_cache',
    gemini_cache_name: name,
    gemini_cache_expires_at: expireTime,
    gemini_cache_scope: scope,
    gemini_cache_tokens: totalTokens,
  });

  return { name, expireTime, totalTokens };
}

export async function renewGeminiContextCache(config: AiConfig, ttlSeconds = 3600): Promise<{ expireTime: string }> {
  if (!config.api_key || !config.gemini_cache_name) {
    throw new Error('当前没有可续期的 Gemini 持久缓存');
  }
  const url = `${geminiBaseUrl(config)}/${config.gemini_cache_name}?key=${encodeURIComponent(config.api_key)}`;
  const resp = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ttl: `${Math.max(300, Math.min(86400, ttlSeconds))}s` }),
  });
  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    const errMsg = (data.error as { message?: string } | undefined)?.message || JSON.stringify(data);
    throw new Error(`续期失败 (${resp.status}): ${errMsg}`);
  }
  const expireTime = String(data.expireTime || new Date(Date.now() + ttlSeconds * 1000).toISOString());
  saveAiConfig(config.scope, { gemini_cache_expires_at: expireTime });
  return { expireTime };
}

export async function deleteGeminiContextCache(config: AiConfig): Promise<void> {
  if (config.api_key && config.gemini_cache_name) {
    const url = `${geminiBaseUrl(config)}/${config.gemini_cache_name}?key=${encodeURIComponent(config.api_key)}`;
    await fetch(url, { method: 'DELETE' }).catch(() => undefined);
  }
  saveAiConfig(config.scope, {
    gemini_cache_name: '',
    gemini_cache_expires_at: '',
    gemini_cache_tokens: 0,
  });
}

function isGeminiCacheValid(config: AiConfig): boolean {
  if (config.provider_type !== 'gemini' || !config.gemini_cache_name || !config.gemini_cache_expires_at) {
    return false;
  }
  return new Date(config.gemini_cache_expires_at).getTime() > Date.now() + 30_000;
}

interface LlmCallResult {
  text: string;
  usage: { promptTokens: number; completionTokens: number; cachedTokens: number };
}

async function callOpenAiCompat(
  config: AiConfig,
  systemPrompt: string,
  userPrompt: string,
  jsonMode = true,
): Promise<LlmCallResult> {
  const url = `${config.base_url.replace(/\/+$/, '')}/chat/completions`;
  const body: Record<string, unknown> = {
    model: config.model,
    temperature: 0.5,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  };
  if (jsonMode) {
    body.response_format = { type: 'json_object' };
  }

  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.api_key}`,
    },
    body: JSON.stringify(body),
  });

  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    const msg = (data.error as { message?: string } | undefined)?.message || JSON.stringify(data);
    throw new Error(`AI 接口报错 (${resp.status}): ${msg}`);
  }

  const choices = data.choices as Array<{ message?: { content?: string } }> | undefined;
  const text = choices?.[0]?.message?.content || '';
  const usage = data.usage as {
    prompt_tokens?: number;
    completion_tokens?: number;
    prompt_cache_hit_tokens?: number;
    prompt_tokens_details?: { cached_tokens?: number };
  } | undefined;

  return {
    text,
    usage: {
      promptTokens: Number(usage?.prompt_tokens || 0),
      completionTokens: Number(usage?.completion_tokens || 0),
      cachedTokens: Number(usage?.prompt_cache_hit_tokens || usage?.prompt_tokens_details?.cached_tokens || 0),
    },
  };
}

async function callGemini(
  config: AiConfig,
  systemPrompt: string | null,
  userPrompt: string,
  cachedContentName: string | null,
  jsonMode = true,
): Promise<LlmCallResult> {
  const model = normalizeGeminiModel(config.model);
  const url = `${geminiBaseUrl(config)}/${model}:generateContent?key=${encodeURIComponent(config.api_key)}`;

  const payload: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.5,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };

  if (cachedContentName) {
    payload.cachedContent = cachedContentName;
  } else if (systemPrompt) {
    payload.systemInstruction = { role: 'system', parts: [{ text: systemPrompt }] };
  }

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    const msg = (data.error as { message?: string } | undefined)?.message || JSON.stringify(data);
    throw new Error(`Gemini 接口报错 (${resp.status}): ${msg}`);
  }

  const candidates = data.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
  const text = candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  const usage = data.usageMetadata as {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    cachedContentTokenCount?: number;
  } | undefined;

  return {
    text,
    usage: {
      promptTokens: Number(usage?.promptTokenCount || 0),
      completionTokens: Number(usage?.candidatesTokenCount || 0),
      cachedTokens: Number(usage?.cachedContentTokenCount || 0),
    },
  };
}

function parseJsonLoose<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error('AI 返回内容不是合法 JSON，请重试或更换支持 JSON 输出的模型');
  }
}

export async function testAiConnection(config: AiConfig): Promise<{ ok: boolean; latencyMs: number; reply: string }> {
  if (!config.api_key) throw new Error('请先填写 API Key');
  const t0 = Date.now();
  const res =
    config.provider_type === 'gemini'
      ? await callGemini(config, '你是一个连接测试助手。', '请只回复“连接成功”四个字。', null, false)
      : await callOpenAiCompat(config, '你是一个连接测试助手。', '请只回复“连接成功”四个字。', false);
  return { ok: true, latencyMs: Date.now() - t0, reply: res.text.trim().slice(0, 60) };
}

export async function generateAiQuestions(
  config: AiConfig,
  opts: {
    chapter?: string;
    type?: 'cloze' | 'recitation' | 'mixed';
    count?: number;
    knowledgeId?: number;
    highPriorityOnly?: boolean;
    customFocus?: string;
  },
): Promise<{
  questions: GeneratedQuestion[];
  memoryModeUsed: string;
  usage: { promptTokens: number; completionTokens: number; cachedTokens: number };
}> {
  if (!config.api_key) {
    throw new Error('尚未配置 AI API Key，请前往「AI 配置」页面完成设置，或联系管理员配置全局 AI。');
  }

  const count = Math.max(1, Math.min(5, Number(opts.count || 2)));
  const chapter = opts.chapter || 'all';
  const typePref = opts.type || 'mixed';
  const typeInstruction =
    typePref === 'cloze'
      ? '全部出填空题 (type="cloze")'
      : typePref === 'recitation'
        ? '全部出默写题 (type="recitation")'
        : '混合出填空题 (cloze) 和默写题 (recitation)';

  const jsonSpec = `严格返回如下 JSON 对象（不要任何多余解释文字）：
{
  "questions": [
    {
      "type": "cloze 或 recitation",
      "chapter": "标准章节名",
      "section": "小节名",
      "topic": "考点名称",
      "prompt": "填空题用4个下划线____挖去1~4个核心关键词；默写题明确写清要默写的原理及要点个数",
      "blanks": ["填空题按顺序填标准答案，默写题填空数组[]"],
      "answer_points": ["默写题逐条拆分的采分点，填空题填空数组[]"],
      "full_answer": "完整标准答案原文",
      "hint": "巧记口诀或关键提示，没有则空字符串",
      "explanation": "易错提醒、考频或原理简析",
      "importance": 2,
      "source_book": "AI总结(基于吉井/学小帮)",
      "page_ref": "对应的参考页码或考点"
    }
  ]
}`;

  const userTask = [
    `请根据知识库内容，为吉林大学马原考试现场命制 ${count} 道高质量题目：`,
    `- 题型要求：${typeInstruction}`,
    chapter !== 'all' ? `- 限定章节：${chapter}` : '- 章节范围：跨章节随机抽选重点',
    opts.highPriorityOnly ? '- 侧重方向：优先选择高频/必考/论述题核心考点' : '',
    opts.customFocus ? `- 额外出题要求：${opts.customFocus}` : '',
    '- 质量要求：严格忠于知识库原文；填空题的 ____ 数量必须与 blanks 数组长度完全相等；默写题必须拆清 answer_points 采分点。',
    '',
    jsonSpec,
  ]
    .filter(Boolean)
    .join('\n');

  let llmRes: LlmCallResult;
  let memoryModeUsed = '本地结构化知识库精准切片 (RAG)';

  // Mode 1: Active Gemini Explicit Context Cache (zero re-upload!)
  if (
    config.provider_type === 'gemini' &&
    config.cache_mode === 'gemini_context_cache' &&
    isGeminiCacheValid(config) &&
    !opts.knowledgeId &&
    (config.gemini_cache_scope === 'all' || config.gemini_cache_scope === chapter)
  ) {
    llmRes = await callGemini(config, null, userTask, config.gemini_cache_name, true);
    memoryModeUsed = `Gemini 持久上下文缓存 (${config.gemini_cache_tokens.toLocaleString()} tokens 已驻留云端，零重复上传)`;
  } else if (config.cache_mode === 'prefix_cache' && !opts.knowledgeId) {
    // Mode 2: Deterministic Chapter System Prefix (auto-hits DeepSeek / OpenAI / Qwen Prompt Caching)
    const points = selectStableChapterPrefix(chapter);
    const corpus = formatKnowledgeCorpus(points);
    const stableSystem = `你是吉林大学《马克思主义基本原理》智能出题引擎。以下是固定缓存的本章完整结构化知识库，请严格依据以下内容命制高质量填空题与默写题：\n\n${corpus}`;
    llmRes =
      config.provider_type === 'gemini'
        ? await callGemini(config, stableSystem, userTask, null, true)
        : await callOpenAiCompat(config, stableSystem, userTask, true);
    memoryModeUsed = `固定章节前缀缓存模式 (${points.length}条考点稳定前缀，自动命中厂商 KV 缓存)`;
  } else {
    // Mode 3: Universal Local Persistent Knowledge Base + Targeted RAG Slice
    const points = selectRagKnowledge(chapter, opts.knowledgeId, opts.highPriorityOnly);
    const corpus = formatKnowledgeCorpus(points);
    const systemPrompt = `你是吉林大学《马克思主义基本原理》智能出题引擎。以下已从本地持久化双教材知识库中精准抽取本次目标考点（共 ${points.length} 条），请严格依据这些原文命制高质量填空题与默写题，切勿脱离教材编造：\n\n${corpus}`;
    llmRes =
      config.provider_type === 'gemini'
        ? await callGemini(config, systemPrompt, userTask, null, true)
        : await callOpenAiCompat(config, systemPrompt, userTask, true);
    memoryModeUsed = `本地持久知识库精准切片 (${points.length}条考点，无需上传整书)`;
  }

  const parsed = parseJsonLoose<{ questions?: GeneratedQuestion[] }>(llmRes.text);
  const list = Array.isArray(parsed.questions) ? parsed.questions : [];
  const normalized: GeneratedQuestion[] = list
    .filter((q) => q && typeof q.prompt === 'string' && q.prompt.trim().length > 0)
    .map((q) => {
      const type = q.type === 'recitation' ? 'recitation' : 'cloze';
      const blanks = type === 'cloze' && Array.isArray(q.blanks) ? q.blanks.map(String) : [];
      const answerPoints =
        type === 'recitation' && Array.isArray(q.answer_points) ? q.answer_points.map(String) : [];
      return {
        type,
        chapter: String(q.chapter || (chapter !== 'all' ? chapter : '导论')),
        section: String(q.section || ''),
        topic: String(q.topic || 'AI 精选考点'),
        prompt: String(q.prompt).trim(),
        blanks,
        answer_points: answerPoints,
        full_answer: String(q.full_answer || ''),
        hint: String(q.hint || ''),
        explanation: String(q.explanation || ''),
        importance: Math.max(1, Math.min(3, Number(q.importance || 2))),
        source_book: String(q.source_book || 'AI总结'),
        page_ref: String(q.page_ref || 'AI知识库生成'),
      };
    });

  if (normalized.length === 0) {
    throw new Error('AI 未能生成有效题目，请重试');
  }

  return {
    questions: normalized,
    memoryModeUsed,
    usage: llmRes.usage,
  };
}

export async function gradeRecitationWithAi(
  config: AiConfig,
  question: { prompt: string; answer_points: string[]; full_answer: string },
  userAnswer: string,
): Promise<AiGradeResult> {
  if (!config.api_key) {
    throw new Error('尚未配置 AI API Key，无法使用 AI 智能批改（您仍可使用标准答案自评）');
  }

  const systemPrompt =
    '你是吉林大学《马克思主义基本原理》阅卷老师。请依据标准采分点对学生的默写答案进行语义批改：只要核心意思准确即可给分，不苛求一字不差，但核心马原术语（如客观实在性、社会必要劳动时间、唯物史观等）必须准确。';
  const userPrompt = `题目：${question.prompt}

标准采分点：
${question.answer_points.map((p, i) => `${i + 1}. ${p}`).join('\n') || question.full_answer}

完整标准答案：
${question.full_answer}

学生默写内容：
${userAnswer}

请严格返回 JSON：
{
  "score": 0到100的整数,
  "is_pass": true或false(60分及以上为true),
  "matched_points": ["学生答对的要点简述"],
  "missed_points": ["学生遗漏或表述不准确的要点简述"],
  "feedback": "简明扼要的批改点评与记忆建议（100字以内）"
}`;

  const res =
    config.provider_type === 'gemini'
      ? await callGemini(config, systemPrompt, userPrompt, null, true)
      : await callOpenAiCompat(config, systemPrompt, userPrompt, true);

  const parsed = parseJsonLoose<Partial<AiGradeResult>>(res.text);
  const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score ?? 0))));
  return {
    score,
    is_pass: typeof parsed.is_pass === 'boolean' ? parsed.is_pass : score >= 60,
    matched_points: Array.isArray(parsed.matched_points) ? parsed.matched_points.map(String) : [],
    missed_points: Array.isArray(parsed.missed_points) ? parsed.missed_points.map(String) : [],
    feedback: String(parsed.feedback || ''),
  };
}
