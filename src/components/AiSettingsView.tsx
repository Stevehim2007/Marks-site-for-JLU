import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { api, ApiError } from '../api';
import type { AiConfigView, ChapterMeta, User } from '../types';

interface Props {
  user: User;
  chapters: ChapterMeta[];
}

const PRESETS = [
  {
    name: 'DeepSeek',
    provider_type: 'openai_compat' as const,
    base_url: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    cache_mode: 'chapter_rag' as const,
  },
  {
    name: 'Gemini 原生（支持整书云端持久缓存）',
    provider_type: 'gemini' as const,
    base_url: 'https://generativelanguage.googleapis.com',
    model: 'gemini-2.5-flash',
    cache_mode: 'gemini_context_cache' as const,
  },
  {
    name: '通义千问 (DashScope)',
    provider_type: 'openai_compat' as const,
    base_url: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    cache_mode: 'chapter_rag' as const,
  },
  {
    name: '硅基流动 (SiliconFlow)',
    provider_type: 'openai_compat' as const,
    base_url: 'https://api.siliconflow.cn/v1',
    model: 'Qwen/Qwen2.5-72B-Instruct',
    cache_mode: 'chapter_rag' as const,
  },
  {
    name: 'Kimi (Moonshot)',
    provider_type: 'openai_compat' as const,
    base_url: 'https://api.moonshot.cn/v1',
    model: 'moonshot-v1-8k',
    cache_mode: 'chapter_rag' as const,
  },
  {
    name: '本地 Ollama',
    provider_type: 'openai_compat' as const,
    base_url: 'http://localhost:11434/v1',
    model: 'qwen2.5:7b',
    cache_mode: 'chapter_rag' as const,
  },
];

export const AiSettingsView: React.FC<Props> = ({ user, chapters }) => {
  const [target, setTarget] = useState<'personal' | 'global'>(user.role === 'admin' ? 'global' : 'personal');
  const [personalCfg, setPersonalCfg] = useState<AiConfigView | null>(null);
  const [globalCfg, setGlobalCfg] = useState<AiConfigView | null>(null);
  const [effectiveSource, setEffectiveSource] = useState<string>('none');
  const [corpusStats, setCorpusStats] = useState<{ totalPoints: number; totalChars: number; estimatedTokens: number }>({
    totalPoints: 0,
    totalChars: 0,
    estimatedTokens: 0,
  });

  const [providerType, setProviderType] = useState<'openai_compat' | 'gemini'>('openai_compat');
  const [baseUrl, setBaseUrl] = useState('https://api.deepseek.com/v1');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('deepseek-chat');
  const [cacheMode, setCacheMode] = useState<'chapter_rag' | 'prefix_cache' | 'gemini_context_cache'>('chapter_rag');

  const [cacheScope, setCacheScope] = useState('all');
  const [cacheTtl, setCacheTtl] = useState(3600);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadSettings() {
    const res = await api<{
      personal: AiConfigView | null;
      global: AiConfigView | null;
      effectiveSource: string;
      corpusStats: { totalPoints: number; totalChars: number; estimatedTokens: number };
    }>('/api/ai/settings');
    setPersonalCfg(res.personal);
    setGlobalCfg(res.global);
    setEffectiveSource(res.effectiveSource);
    setCorpusStats(res.corpusStats);

    const active = target === 'global' && user.role === 'admin' ? res.global : res.personal;
    hydrateForm(active);
  }

  function hydrateForm(cfg: AiConfigView | null) {
    if (!cfg) {
      setProviderType('openai_compat');
      setBaseUrl('https://api.deepseek.com/v1');
      setModel('deepseek-chat');
      setCacheMode('chapter_rag');
      setApiKey('');
      return;
    }
    setProviderType(cfg.provider_type);
    setBaseUrl(cfg.base_url);
    setModel(cfg.model);
    setCacheMode(cfg.cache_mode);
    setApiKey('');
  }

  useEffect(() => {
    void loadSettings();
  }, []);

  useEffect(() => {
    const active = target === 'global' && user.role === 'admin' ? globalCfg : personalCfg;
    hydrateForm(active);
    setMessage('');
    setError('');
  }, [target]);

  const currentSaved = target === 'global' && user.role === 'admin' ? globalCfg : personalCfg;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await api('/api/ai/settings', {
        method: 'PUT',
        body: JSON.stringify({
          target,
          provider_type: providerType,
          base_url: baseUrl,
          api_key: apiKey.trim() ? apiKey.trim() : '__KEEP__',
          model,
          cache_mode: cacheMode,
        }),
      });
      setMessage('配置已保存！');
      await loadSettings();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const res = await api<{ ok: boolean; latencyMs: number; reply: string }>('/api/ai/test', {
        method: 'POST',
        body: JSON.stringify({ target }),
      });
      setMessage(`连接成功！耗时 ${res.latencyMs}ms，模型回复：「${res.reply}」`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '连接失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateGeminiCache() {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const res = await api<{ name: string; expireTime: string; totalTokens: number }>('/api/ai/gemini-cache', {
        method: 'POST',
        body: JSON.stringify({ target, scope: cacheScope, ttlSeconds: cacheTtl }),
      });
      setMessage(`已一次性注入云端持久缓存！（共 ${res.totalTokens.toLocaleString()} tokens，后续出题零重复上传）`);
      await loadSettings();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '创建持久缓存失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleRenewGeminiCache() {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await api('/api/ai/gemini-cache', {
        method: 'PATCH',
        body: JSON.stringify({ target, ttlSeconds: cacheTtl }),
      });
      setMessage('持久缓存有效期已延长（无需重新上传知识库）！');
      await loadSettings();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '续期失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteGeminiCache() {
    setBusy(true);
    try {
      await api(`/api/ai/gemini-cache?target=${target}`, { method: 'DELETE' });
      setMessage('已清理云端缓存记录');
      await loadSettings();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Persistent Memory Explainer */}
      <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/70 border border-amber-200/80 p-5 space-y-3">
        <div className="flex items-center gap-2 font-bold text-amber-950 text-base">
          <Database className="w-5 h-5 text-amber-700" />
          AI 如何实现「不用每次上传整本教材，持久保持记忆」？
        </div>
        <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
          本站已将两本教材（共 <strong>{corpusStats.totalPoints}</strong> 条结构化考点，约{' '}
          <strong>{corpusStats.estimatedTokens.toLocaleString()}</strong> tokens）永久持久化到本地 SQLite 数据库，提供三种省钱高效的记忆策略：
        </p>
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-white/80 border border-amber-200/60 p-3 space-y-1">
            <div className="font-semibold text-stone-900">1. 本地知识库精准切片（通用推荐）</div>
            <p className="text-stone-600 leading-relaxed">
              兼容 DeepSeek / 通义千问 / Kimi / Ollama 等所有接口。永远无需上传整书，出题时只从本地精准抽取 3~6 条目标考点注入（仅几百 token，单次成本不到 1 分钱）。
            </p>
          </div>
          <div className="rounded-xl bg-white/80 border border-amber-200/60 p-3 space-y-1">
            <div className="font-semibold text-stone-900">2. 固定章节前缀缓存（Prefix Cache）</div>
            <p className="text-stone-600 leading-relaxed">
              将单章完整考点固定为不变的 System Prompt 前缀，连续刷同一章时自动命中 DeepSeek / OpenAI / Qwen 服务器端 KV 缓存，输入费用立降 50%~90%。
            </p>
          </div>
          <div className="rounded-xl bg-white/80 border border-amber-200/60 p-3 space-y-1">
            <div className="font-semibold text-stone-900">3. Gemini 显式云端持久缓存</div>
            <p className="text-stone-600 leading-relaxed">
              真正的「上传一次、长期记住」：将整本结构化知识库一次性写入 Gemini <code>cachedContents</code>，后续出题请求体零教材文本、只发几十字指令。
            </p>
          </div>
        </div>
      </div>

      {/* Scope Switcher */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {user.role === 'admin' && (
              <div className="inline-flex rounded-xl bg-stone-100 p-1">
                <button
                  type="button"
                  onClick={() => setTarget('global')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    target === 'global' ? 'bg-white text-red-800 shadow-xs' : 'text-stone-600'
                  }`}
                >
                  全局共享配置（全站同学可用）
                </button>
                <button
                  type="button"
                  onClick={() => setTarget('personal')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    target === 'personal' ? 'bg-white text-red-800 shadow-xs' : 'text-stone-600'
                  }`}
                >
                  我的个人覆盖配置
                </button>
              </div>
            )}
            {user.role !== 'admin' && <h3 className="font-bold text-stone-900">我的 AI 模型配置</h3>}
          </div>

          <span className="text-xs px-2.5 py-1 rounded-full bg-stone-100 text-stone-600">
            当前生效：
            <strong className="text-stone-900">
              {effectiveSource === 'user' ? '个人配置' : effectiveSource === 'global' ? '管理员全局配置' : '未配置'}
            </strong>
          </span>
        </div>

        {/* Presets */}
        <div>
          <div className="text-xs font-medium text-stone-500 mb-2">快速填入常用厂商预设：</div>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => {
                  setProviderType(p.provider_type);
                  setBaseUrl(p.base_url);
                  setModel(p.model);
                  setCacheMode(p.cache_mode);
                }}
                className="px-3 py-1.5 rounded-xl border border-stone-200 hover:border-red-300 hover:bg-red-50/50 text-xs font-medium text-stone-700 transition cursor-pointer"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">接口协议</label>
              <select
                value={providerType}
                onChange={(e) => {
                  const v = e.target.value as 'openai_compat' | 'gemini';
                  setProviderType(v);
                  if (v === 'gemini' && !baseUrl.includes('googleapis')) {
                    setBaseUrl('https://generativelanguage.googleapis.com');
                    setModel('gemini-2.5-flash');
                    setCacheMode('gemini_context_cache');
                  }
                }}
                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm outline-none focus:border-red-700"
              >
                <option value="openai_compat">OpenAI 兼容接口（DeepSeek / Qwen / Kimi / Ollama 等）</option>
                <option value="gemini">Google Gemini 原生接口（支持 Context Caching）</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">知识库记忆 / 缓存策略</label>
              <select
                value={cacheMode}
                onChange={(e) => setCacheMode(e.target.value as typeof cacheMode)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm outline-none focus:border-red-700"
              >
                <option value="chapter_rag">本地持久知识库精准切片（通用、省 token）</option>
                <option value="prefix_cache">固定章节前缀缓存（DeepSeek/OpenAI/Qwen 自动 KV 缓存）</option>
                {providerType === 'gemini' && (
                  <option value="gemini_context_cache">Gemini 云端持久上下文缓存（上传一次整书）</option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">API Base URL</label>
              <input
                type="text"
                required
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-mono outline-none focus:border-red-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">模型名称 (Model)</label>
              <input
                type="text"
                required
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="如 deepseek-chat / gemini-2.5-flash"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-mono outline-none focus:border-red-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">
              API Key{' '}
              {currentSaved?.has_api_key && (
                <span className="text-emerald-700 font-normal">
                  （已保存：{currentSaved.api_key_masked}，留空则保持不变）
                </span>
              )}
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={currentSaved?.has_api_key ? '留空保持已保存的 Key，输入新 Key 则覆盖' : 'sk-... 或 AIza...'}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-mono outline-none focus:border-red-700"
            />
          </div>

          {message && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {message}
            </div>
          )}
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              保存配置
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleTest}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-stone-300 hover:bg-stone-50 text-stone-700 text-sm font-medium cursor-pointer"
            >
              <Zap className="w-4 h-4 text-amber-600" />
              测试连通性
            </button>
          </div>
        </form>

        {/* Gemini Context Cache Control Panel */}
        {providerType === 'gemini' && (
          <div className="mt-6 pt-5 border-t border-stone-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-stone-900 text-sm">
                <Sparkles className="w-4 h-4 text-red-700" />
                Gemini 云端持久上下文缓存管理（一次注入，长期记住）
              </div>
              {currentSaved?.gemini_cache_active ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                  <Cpu className="w-3.5 h-3.5" />
                  缓存生效中（{currentSaved.gemini_cache_tokens.toLocaleString()} tokens）
                </span>
              ) : (
                <span className="text-xs text-stone-400">尚未创建云端缓存或已过期</span>
              )}
            </div>

            {currentSaved?.gemini_cache_active && (
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div>
                    缓存句柄：<code className="font-mono">{currentSaved.gemini_cache_name}</code>
                  </div>
                  <div className="flex items-center gap-1 text-emerald-700">
                    <Clock className="w-3.5 h-3.5" />
                    过期时间：{new Date(currentSaved.gemini_cache_expires_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRenewGeminiCache}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-medium hover:bg-emerald-800 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> 延长有效期
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDeleteGeminiCache}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> 删除
                  </button>
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs text-stone-500 mb-1">注入知识范围</label>
                <select
                  value={cacheScope}
                  onChange={(e) => setCacheScope(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none"
                >
                  <option value="all">全书完整知识库（约 {corpusStats.estimatedTokens.toLocaleString()} tokens，推荐）</option>
                  {chapters.map((ch) => (
                    <option key={ch.name} value={ch.name}>
                      仅 {ch.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">云端驻留时长 (TTL)</label>
                <select
                  value={cacheTtl}
                  onChange={(e) => setCacheTtl(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none"
                >
                  <option value={3600}>1 小时</option>
                  <option value={10800}>3 小时（期末冲刺推荐）</option>
                  <option value={21600}>6 小时</option>
                  <option value={86400}>24 小时</option>
                </select>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleCreateGeminiCache}
                className="py-2 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
              >
                一键注入全书至 Gemini 持久缓存
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
