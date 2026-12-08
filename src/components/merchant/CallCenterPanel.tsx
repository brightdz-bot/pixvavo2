import React, { useMemo, useState } from 'react';
import {
  CallCenterAgent,
  CallCenterStatus,
  Order,
  OrderCallCenterMeta
} from '../../types';
import {
  Headphones,
  UserPlus,
  Shuffle,
  CheckCircle2,
  PhoneMissed,
  Clock,
  XCircle,
  Trash2,
  Users,
  X
} from 'lucide-react';

export const CALL_CENTER_STATUS_CONFIG: Record<
  CallCenterStatus,
  { label: string; shortLabel: string; badgeClass: string; btnClass: string }
> = {
  pending: {
    label: 'لم يُتصل به بعد',
    shortLabel: 'جديد',
    badgeClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700',
    btnClass:
      'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
  },
  no_answer_1: {
    label: 'لم يرد (المحاولة 1)',
    shortLabel: 'لم يرد 1',
    badgeClass:
      'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800',
    btnClass:
      'bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
  },
  no_answer_2: {
    label: 'لم يرد (المحاولة 2)',
    shortLabel: 'لم يرد 2',
    badgeClass:
      'bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border border-orange-300 dark:border-orange-800',
    btnClass:
      'bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/40 dark:hover:bg-orange-950/70 text-orange-800 dark:text-orange-300 border border-orange-300 dark:border-orange-800'
  },
  no_answer_3: {
    label: 'لم يرد (المحاولة 3)',
    shortLabel: 'لم يرد 3',
    badgeClass:
      'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800',
    btnClass:
      'bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
  },
  callback: {
    label: 'إعادة الاتصال لاحقاً',
    shortLabel: 'إعادة اتصال',
    badgeClass:
      'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800',
    btnClass:
      'bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800'
  },
  unreachable: {
    label: 'رقم مغلق / خاطئ',
    shortLabel: 'مغلق/خاطئ',
    badgeClass:
      'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700',
    btnClass:
      'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700'
  },
  confirmed: {
    label: 'تم التأكيد هاتفياً',
    shortLabel: 'مؤكد',
    badgeClass:
      'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800',
    btnClass: 'bg-emerald-600 hover:bg-emerald-500 text-white'
  },
  cancelled: {
    label: 'ملغي عبر المكالمة',
    shortLabel: 'ملغي',
    badgeClass:
      'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800',
    btnClass: 'bg-rose-600 hover:bg-rose-500 text-white'
  }
};

interface Props {
  orders: Order[];
  agents: CallCenterAgent[];
  customAgentIds: Set<string>;
  orderCallCenter: Record<string, OrderCallCenterMeta>;
  selectedAgentFilter: string;
  onSelectAgentFilter: (agentId: string) => void;
  onAddCustomAgent?: (name: string, phone?: string) => Promise<void> | void;
  onRemoveCustomAgent?: (agentId: string) => Promise<void> | void;
  onAutoDistribute?: () => Promise<void> | void;
  canManageAgents?: boolean;
  onClose?: () => void;
}

export const CallCenterPanel: React.FC<Props> = ({
  orders,
  agents,
  customAgentIds,
  orderCallCenter,
  selectedAgentFilter,
  onSelectAgentFilter,
  onAddCustomAgent,
  onRemoveCustomAgent,
  onAutoDistribute,
  canManageAgents = true,
  onClose
}) => {
  const [newAgentName, setNewAgentName] = useState('');
  const [newAgentPhone, setNewAgentPhone] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const activeAgents = useMemo(() => agents.filter(a => a.isActive), [agents]);

  const unassignedNewCount = useMemo(
    () =>
      orders.filter(
        o => o.status === 'new' && !orderCallCenter[o.id]?.assignedAgentId
      ).length,
    [orders, orderCallCenter]
  );

  // Per-agent KPI leaderboard
  const agentStats = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        phone?: string;
        assigned: number;
        confirmed: number;
        cancelled: number;
        followUp: number;
        pending: number;
        confirmRate: number;
      }
    >();

    for (const ag of agents) {
      map.set(ag.id, {
        id: ag.id,
        name: ag.name,
        phone: ag.phone,
        assigned: 0,
        confirmed: 0,
        cancelled: 0,
        followUp: 0,
        pending: 0,
        confirmRate: 0
      });
    }

    for (const order of orders) {
      const meta = orderCallCenter[order.id];
      const agentId = meta?.confirmedByAgentId || meta?.assignedAgentId;
      if (!agentId) continue;
      if (!map.has(agentId)) {
        map.set(agentId, {
          id: agentId,
          name: meta?.confirmedByAgentName || meta?.assignedAgentName || 'موظف',
          assigned: 0,
          confirmed: 0,
          cancelled: 0,
          followUp: 0,
          pending: 0,
          confirmRate: 0
        });
      }
      const row = map.get(agentId)!;
      row.assigned += 1;
      const isConfirmedOrder =
        order.status === 'confirmed' ||
        order.status === 'shipping' ||
        order.status === 'delivered' ||
        meta?.callStatus === 'confirmed';
      if (isConfirmedOrder) {
        row.confirmed += 1;
      } else if (order.status === 'cancelled' || meta?.callStatus === 'cancelled') {
        row.cancelled += 1;
      } else if (
        meta?.callStatus === 'no_answer_1' ||
        meta?.callStatus === 'no_answer_2' ||
        meta?.callStatus === 'no_answer_3' ||
        meta?.callStatus === 'callback' ||
        meta?.callStatus === 'unreachable'
      ) {
        row.followUp += 1;
      } else {
        row.pending += 1;
      }
    }

    return Array.from(map.values())
      .map(r => ({
        ...r,
        confirmRate: r.assigned > 0 ? Math.round((r.confirmed / r.assigned) * 1000) / 10 : 0
      }))
      .sort((a, b) => b.confirmRate - a.confirmRate || b.confirmed - a.confirmed);
  }, [orders, agents, orderCallCenter]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAgentName.trim() || !onAddCustomAgent) return;
    setIsBusy(true);
    try {
      await onAddCustomAgent(newAgentName.trim(), newAgentPhone.trim() || undefined);
      setNewAgentName('');
      setNewAgentPhone('');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDistribute = async () => {
    if (!onAutoDistribute) return;
    setIsBusy(true);
    try {
      await onAutoDistribute();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200/80 dark:border-indigo-900/60 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Headphones className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              مركز تأكيد المكالمات وتوزيع الفريق (Call Center)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              وزّع الطلبات الجديدة تلقائياً على فريق التأكيد، وتابع حالات «لم يرد 1/2/3» ونسبة تأكيد كل موظف
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageAgents && onAutoDistribute && (
            <button
              type="button"
              disabled={isBusy || activeAgents.length === 0 || unassignedNewCount === 0}
              onClick={handleDistribute}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-45"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>توزيع الطلبات غير المسندة ({unassignedNewCount})</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="إخفاء اللوحة"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Add Confirmation Agent Inline Form */}
      {canManageAgents && onAddCustomAgent && (
        <form
          onSubmit={handleAdd}
          className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 ml-1">
            <UserPlus className="w-3.5 h-3.5 text-indigo-600" />
            <span>إضافة موظف تأكيد:</span>
          </div>
          <input
            type="text"
            value={newAgentName}
            onChange={e => setNewAgentName(e.target.value)}
            placeholder="الاسم (مثال: سارة / أمين)"
            className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
          <input
            type="text"
            dir="ltr"
            value={newAgentPhone}
            onChange={e => setNewAgentPhone(e.target.value)}
            placeholder="الهاتف (اختياري)"
            className="w-36 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
          />
          <button
            type="submit"
            disabled={isBusy || !newAgentName.trim()}
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer disabled:opacity-45"
          >
            إضافة للفريق
          </button>
        </form>
      )}

      {/* Agent Leaderboard Table */}
      {agentStats.length === 0 ? (
        <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-center text-xs text-slate-500 space-y-1">
          <Users className="w-6 h-6 text-slate-400 mx-auto" />
          <p className="font-bold text-slate-700 dark:text-slate-300">
            لا يوجد موظفو تأكيد مسجلون بعد
          </p>
          <p className="text-[11px]">
            أضف أسماء فريق التأكيد أعلاه (أو من تبويب «الفريق والصلاحيات») لتوزيع الطلبات وقياس نسبة التأكيد لكل موظف.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="pb-2.5 font-semibold">موظف التأكيد</th>
                <th className="pb-2.5 font-semibold">المسندة</th>
                <th className="pb-2.5 font-semibold">مؤكد</th>
                <th className="pb-2.5 font-semibold">متابعة / لم يرد</th>
                <th className="pb-2.5 font-semibold">ملغي</th>
                <th className="pb-2.5 font-semibold">نسبة التأكيد %</th>
                <th className="pb-2.5 font-semibold text-left">تصفية / إدارة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {agentStats.map(ag => {
                const isSelected = selectedAgentFilter === ag.id;
                const isRemovable = customAgentIds.has(ag.id);
                return (
                  <tr
                    key={ag.id}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-2.5 font-bold text-slate-900 dark:text-white">
                      <div>{ag.name}</div>
                      {ag.phone && (
                        <div className="text-[10px] font-mono text-slate-400">{ag.phone}</div>
                      )}
                    </td>
                    <td className="py-2.5 font-bold tabular-nums">{ag.assigned}</td>
                    <td className="py-2.5 font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {ag.confirmed}
                      </span>
                    </td>
                    <td className="py-2.5 font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <PhoneMissed className="w-3 h-3" />
                        {ag.followUp}
                        {ag.pending > 0 && (
                          <span className="text-[10px] text-slate-400">
                            (+{ag.pending} جديد)
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-2.5 font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <XCircle className="w-3 h-3" />
                        {ag.cancelled}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              ag.confirmRate >= 65
                                ? 'bg-emerald-500'
                                : ag.confirmRate >= 40
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                            }`}
                            style={{ width: `${Math.min(100, ag.confirmRate)}%` }}
                          />
                        </div>
                        <span className="font-black tabular-nums text-slate-900 dark:text-white">
                          {ag.confirmRate}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 text-left">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectAgentFilter(isSelected ? 'all' : ag.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            isSelected
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-indigo-50'
                          }`}
                        >
                          {isSelected ? 'عرض الكل' : 'عرض طلباته'}
                        </button>
                        {canManageAgents && isRemovable && onRemoveCustomAgent && (
                          <button
                            type="button"
                            onClick={() => onRemoveCustomAgent(ag.id)}
                            title="حذف الموظف"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Quick legend for Call Center follow-up */}
      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-indigo-500" />
          <span>اضغط على أي طلب لتسجيل نتيجة المكالمة (لم يرد 1/2/3، إعادة اتصال، تأكيد، إلغاء)</span>
        </span>
      </div>
    </div>
  );
};
