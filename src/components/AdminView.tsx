import React, { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Plus, Shield, Trash2, Users } from 'lucide-react';
import { api, ApiError } from '../api';
import type { InviteCodeItem } from '../types';

interface AdminUserRow {
  id: number;
  username: string;
  display_name: string;
  role: 'admin' | 'user';
  invite_code_used: string | null;
  attempt_count: number;
  created_at: string;
}

export const AdminView: React.FC = () => {
  const [invites, setInvites] = useState<InviteCodeItem[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [customCode, setCustomCode] = useState('');
  const [note, setNote] = useState('');
  const [maxUses, setMaxUses] = useState(1);
  const [batchCount, setBatchCount] = useState(1);
  const [expiresInDays, setExpiresInDays] = useState(30);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [error, setError] = useState('');

  async function loadAll() {
    const [invRes, usrRes] = await Promise.all([
      api<{ invites: InviteCodeItem[] }>('/api/admin/invites'),
      api<{ users: AdminUserRow[] }>('/api/admin/users'),
    ]);
    setInvites(invRes.invites);
    setUsers(usrRes.users);
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleCreateInvite(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api('/api/admin/invites', {
        method: 'POST',
        body: JSON.stringify({
          code: batchCount === 1 && customCode.trim() ? customCode.trim() : undefined,
          note,
          maxUses,
          count: batchCount,
          expiresInDays: expiresInDays > 0 ? expiresInDays : undefined,
        }),
      });
      setCustomCode('');
      setNote('');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '生成邀请码失败');
    }
  }

  async function toggleInvite(inv: InviteCodeItem) {
    await api(`/api/admin/invites/${inv.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: inv.is_active !== 1 }),
    });
    await loadAll();
  }

  async function deleteInvite(id: number) {
    await api(`/api/admin/invites/${id}`, { method: 'DELETE' });
    await loadAll();
  }

  async function toggleRole(u: AdminUserRow) {
    await api(`/api/admin/users/${u.id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: u.role === 'admin' ? 'user' : 'admin' }),
    });
    await loadAll();
  }

  function copyCode(inv: InviteCodeItem) {
    void navigator.clipboard.writeText(inv.code);
    setCopiedId(inv.id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div className="space-y-6">
      {/* Create Invite Code */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 font-bold text-stone-900">
          <KeyRound className="w-5 h-5 text-red-700" />
          生成注册邀请码
        </div>

        <form onSubmit={handleCreateInvite} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs text-stone-500 mb-1">自定义码（留空自动生成）</label>
            <input
              type="text"
              disabled={batchCount > 1}
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
              placeholder="如 JLU-CS-2026"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-mono uppercase disabled:bg-stone-100 outline-none focus:border-red-700"
            />
          </div>
          <div>
            <label className="block text-xs text-stone-500 mb-1">备注</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="如：计院同学群"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-red-700"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-stone-500 mb-1">可用次数</label>
              <input
                type="number"
                min={1}
                max={1000}
                value={maxUses}
                onChange={(e) => setMaxUses(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 px-2.5 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-500 mb-1">批量个数</label>
              <input
                type="number"
                min={1}
                max={20}
                value={batchCount}
                onChange={(e) => setBatchCount(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 px-2.5 py-2 text-sm outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-stone-500 mb-1">有效天数（0=永久）</label>
            <input
              type="number"
              min={0}
              max={365}
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(Number(e.target.value))}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-red-800 hover:bg-red-900 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            立即生成
          </button>
        </form>

        {error && <div className="text-xs text-red-700 bg-red-50 px-3 py-2 rounded-lg">{error}</div>}

        {/* Invite Table */}
        <div className="overflow-x-auto pt-2">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-stone-500 border-b border-stone-200">
              <tr>
                <th className="py-2 pr-3">邀请码</th>
                <th className="py-2 pr-3">备注</th>
                <th className="py-2 pr-3">使用进度</th>
                <th className="py-2 pr-3">状态</th>
                <th className="py-2 pr-3">过期时间</th>
                <th className="py-2 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {invites.map((inv) => {
                const exhausted = inv.used_count >= inv.max_uses;
                return (
                  <tr key={inv.id} className="hover:bg-stone-50/70">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-stone-900">
                      <button
                        type="button"
                        onClick={() => copyCode(inv)}
                        className="inline-flex items-center gap-1.5 hover:text-red-800 cursor-pointer"
                        title="点击复制"
                      >
                        {inv.code}
                        {copiedId === inv.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-stone-400" />
                        )}
                      </button>
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-stone-600">{inv.note || '-'}</td>
                    <td className="py-2.5 pr-3 text-xs font-mono">
                      {inv.used_count} / {inv.max_uses}
                    </td>
                    <td className="py-2.5 pr-3 text-xs">
                      {inv.is_active !== 1 ? (
                        <span className="px-2 py-0.5 rounded-full bg-stone-200 text-stone-600">已停用</span>
                      ) : exhausted ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">已用尽</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">可用</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-stone-500">
                      {inv.expires_at ? new Date(inv.expires_at).toLocaleDateString() : '永久'}
                    </td>
                    <td className="py-2.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => void toggleInvite(inv)}
                        className="text-xs text-stone-600 hover:text-stone-900 underline cursor-pointer"
                      >
                        {inv.is_active === 1 ? '停用' : '启用'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteInvite(inv.id)}
                        className="text-stone-400 hover:text-red-700 align-middle cursor-pointer"
                        title="删除"
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 font-bold text-stone-900">
          <Users className="w-5 h-5 text-red-700" />
          已注册用户（{users.length}）
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-stone-500 border-b border-stone-200">
              <tr>
                <th className="py-2 pr-3">用户名 / 昵称</th>
                <th className="py-2 pr-3">角色</th>
                <th className="py-2 pr-3">注册邀请码</th>
                <th className="py-2 pr-3">刷题数</th>
                <th className="py-2 pr-3">注册时间</th>
                <th className="py-2 text-right">权限</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-stone-50/70">
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-stone-900">{u.display_name}</div>
                    <div className="text-xs text-stone-400">@{u.username}</div>
                  </td>
                  <td className="py-2.5 pr-3 text-xs">
                    {u.role === 'admin' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-medium">
                        <Shield className="w-3 h-3" /> 管理员
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">普通用户</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-xs text-stone-600">{u.invite_code_used || '-'}</td>
                  <td className="py-2.5 pr-3 text-xs font-mono">{u.attempt_count}</td>
                  <td className="py-2.5 pr-3 text-xs text-stone-500">{u.created_at}</td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => void toggleRole(u)}
                      className="text-xs text-red-800 hover:underline cursor-pointer"
                    >
                      {u.role === 'admin' ? '设为普通' : '设为管理员'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
