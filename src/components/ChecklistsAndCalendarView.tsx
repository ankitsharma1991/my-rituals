import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  ClipboardCheck,
  Download,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AppConfig,
  CalendarObservance,
  ChecklistTemplate,
  PersonalReminder,
  UserProfile,
} from '../types/rituals';

interface ChecklistsAndCalendarViewProps {
  mode: 'materials' | 'calendar';
  config: AppConfig;
  user: UserProfile;
  initialChecklistId?: string | null;
  onUserUpdated: (user: UserProfile) => void;
}

export function ChecklistsAndCalendarView({
  mode,
  config,
  user,
  initialChecklistId,
  onUserUpdated,
}: ChecklistsAndCalendarViewProps) {
  const [checklists, setChecklists] = useState<ChecklistTemplate[]>([]);
  const [checkedMap, setCheckedMap] = useState<Record<string, string[]>>({});
  const [selectedChecklistId, setSelectedChecklistId] = useState<string>('');
  const [customItemName, setCustomItemName] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [customUnit, setCustomUnit] = useState('piece');

  // Calendar & Family Planner state
  const [observances, setObservances] = useState<CalendarObservance[]>([]);
  const [reminders, setReminders] = useState<PersonalReminder[]>([]);
  const [relFilter, setRelFilter] = useState('all');
  const [remTitle, setRemTitle] = useState('');
  const [remDate, setRemDate] = useState('2026-11-24');
  const [remFamily, setRemFamily] = useState('');
  const [remNotes, setRemNotes] = useState('');

  const [famName, setFamName] = useState('');
  const [famRelation, setFamRelation] = useState('');

  useEffect(() => {
    if (mode === 'materials') {
      api.getChecklists().then((res) => {
        setChecklists(res.checklists);
        setCheckedMap(res.checkedMap);
        if (initialChecklistId && res.checklists.some((c) => c.id === initialChecklistId)) {
          setSelectedChecklistId(initialChecklistId);
        } else if (res.checklists[0]) {
          setSelectedChecklistId(res.checklists[0].id);
        }
      });
    } else {
      api.getCalendar().then((res) => {
        setObservances(res.observances);
        setReminders(res.reminders);
      });
    }
  }, [mode, initialChecklistId]);

  const activeChecklist = checklists.find((c) => c.id === selectedChecklistId);
  const checkedIds = activeChecklist ? checkedMap[activeChecklist.id] || [] : [];

  const handleToggleItem = async (itemId: string) => {
    if (!activeChecklist) return;
    const res = await api.toggleChecklistItem(activeChecklist.id, itemId);
    setCheckedMap((prev) => ({
      ...prev,
      [activeChecklist.id]: res.checkedItemIds,
    }));
  };

  const handleAddCustomItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChecklist || !customItemName.trim()) return;
    const res = await api.addChecklistItem(activeChecklist.id, {
      name: customItemName,
      quantity: customQty,
      unit: customUnit,
      mandatory: false,
      instructions: 'Added for household preparation.',
      category: 'Household Note',
    });
    setChecklists((prev) =>
      prev.map((c) => (c.id === res.checklist.id ? res.checklist : c))
    );
    setCustomItemName('');
  };

  const handleDownloadChecklist = () => {
    if (!activeChecklist) return;
    const lines = [
      `MY RITUALS — ${activeChecklist.moduleLabel}`,
      `${activeChecklist.title} (${activeChecklist.religionName} · ${activeChecklist.traditionName})`,
      '',
      ...activeChecklist.items.map((item) => {
        const done = checkedIds.includes(item.id) ? '[x]' : '[ ]';
        return `${done} ${item.name} — ${item.quantity} ${item.unit} (${item.mandatory ? 'Required' : 'Optional'})\n    ${item.instructions}`;
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeChecklist.id}_checklist.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) return;
    const res = await api.addReminder({
      title: remTitle,
      date: remDate,
      familyMemberName: remFamily || undefined,
      notes: remNotes,
    });
    setReminders((prev) => [res.reminder, ...prev]);
    setRemTitle('');
    setRemNotes('');
  };

  const handleDeleteReminder = async (id: string) => {
    await api.deleteReminder(id);
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  const handleAddFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!famName.trim() || !famRelation.trim()) return;
    const res = await api.addFamilyMember({ name: famName, relation: famRelation });
    onUserUpdated(res.user);
    setFamName('');
    setFamRelation('');
  };

  if (mode === 'materials') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#292A28]">
              Materials & Preparation Checklists
            </h1>
            <p className="text-sm text-[#77746F] mt-1">
              Tradition-specific preparation guides using respectful, community-appropriate terminology.
            </p>
          </div>
          {activeChecklist && (
            <button
              type="button"
              onClick={handleDownloadChecklist}
              className="min-h-[44px] px-4 rounded-xl border border-[#E9DCC5] bg-white text-xs font-semibold text-[#292A28] inline-flex items-center gap-2 self-start sm:self-auto hover:border-[#A9563F]"
            >
              <Download className="w-4 h-4 text-[#A9563F]" />
              Download Checklist
            </button>
          )}
        </div>

        {/* Select Tradition Checklist */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {checklists.map((chk) => (
            <button
              key={chk.id}
              type="button"
              onClick={() => setSelectedChecklistId(chk.id)}
              className={`min-h-[42px] px-4 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 ${
                selectedChecklistId === chk.id
                  ? 'bg-[#292A28] text-white border-[#292A28]'
                  : 'bg-white text-[#292A28] border-[#E9DCC5]'
              }`}
            >
              {chk.religionName} · {chk.traditionName}
            </button>
          ))}
        </div>

        {activeChecklist && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white border border-[#E9DCC5] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E9DCC5]">
                <div>
                  <p className="text-xs text-[#A9563F] font-medium">
                    {activeChecklist.moduleLabel}
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-[#292A28]">
                    {activeChecklist.title}
                  </h2>
                </div>
                <span className="text-xs font-semibold text-[#292A28] tabular-nums shrink-0">
                  {checkedIds.length} / {activeChecklist.items.length} ready
                </span>
              </div>

              <div className="divide-y divide-[#E9DCC5]/70">
                {activeChecklist.items.map((item) => {
                  const checked = checkedIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleToggleItem(item.id)}
                      className="w-full py-3.5 text-left flex items-start gap-3.5 hover:bg-[#FAF9F6]/60 px-2 rounded-xl transition-colors"
                    >
                      <span
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                          checked
                            ? 'bg-[#81917A] border-[#81917A] text-white'
                            : 'border-[#77746F]/40 bg-white'
                        }`}
                      >
                        {checked && <Check className="w-4 h-4" />}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              checked
                                ? 'line-through text-[#77746F]'
                                : 'text-[#292A28]'
                            }`}
                          >
                            {item.name}
                          </span>
                          <span className="text-xs font-medium text-[#292A28] tabular-nums">
                            {item.quantity} {item.unit} · {item.mandatory ? 'Mandatory' : 'Optional'}
                          </span>
                        </div>
                        <p className="text-xs text-[#77746F] mt-1 leading-relaxed">
                          {item.category} — {item.instructions}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-4">
              <form
                onSubmit={handleAddCustomItem}
                className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
                  <ClipboardCheck className="w-4 h-4 text-[#A9563F]" />
                  <span>Add Custom Preparation Item</span>
                </div>
                <input
                  value={customItemName}
                  onChange={(e) => setCustomItemName(e.target.value)}
                  placeholder="Item name (e.g. Fresh linen cloth)"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={customQty}
                    onChange={(e) => setCustomQty(e.target.value)}
                    placeholder="Qty"
                    className="min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm tabular-nums"
                  />
                  <input
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value)}
                    placeholder="Unit"
                    className="min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#292A28] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Add to Checklist
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // CALENDAR & FAMILY PLANNER MODE
  const filteredObservances = observances.filter(
    (o) => relFilter === 'all' || o.religionId === relFilter
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#292A28]">
          Religious Calendar & Family Planner
        </h1>
        <p className="text-sm text-[#77746F] mt-1">
          Multi-tradition observances with regional calendar context, personal reminders, and family profiles.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Observances */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold text-[#292A28]">
              Upcoming Observances
            </h2>
            <select
              value={relFilter}
              onChange={(e) => setRelFilter(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-xs font-medium"
            >
              <option value="all">All Calendars</option>
              {config.religions
                .filter((r) => r.id !== 'undisclosed' && r.id !== 'other')
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="space-y-3">
            {filteredObservances.map((obs) => (
              <div
                key={obs.id}
                className="bg-white border border-[#E9DCC5] rounded-2xl p-4 sm:p-5"
              >
                <div className="flex items-center justify-between text-xs text-[#77746F] tabular-nums">
                  <span className="font-medium text-[#A9563F]">
                    {obs.religionName} · {obs.calendarSystem}
                  </span>
                  <span>{obs.date}</span>
                </div>
                <h3 className="text-base font-semibold text-[#292A28] mt-1">
                  {obs.title}
                </h3>
                <p className="text-xs text-[#77746F] mt-1 leading-relaxed">
                  {obs.description}
                </p>
                <p className="text-xs text-[#292A28] mt-2">
                  Scope: {obs.observanceType} · Region: {obs.region}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Family Planner & Personal Reminders */}
        <div className="lg:col-span-5 space-y-6">
          {/* Personal Reminders */}
          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
              <Calendar className="w-4 h-4 text-[#A9563F]" />
              <span>Family Reminders</span>
            </div>

            <form onSubmit={handleAddReminder} className="space-y-2.5">
              <input
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="Reminder title (e.g. Monthly Prayer)"
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={remDate}
                  onChange={(e) => setRemDate(e.target.value)}
                  className="min-h-[42px] px-2.5 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs tabular-nums"
                />
                <select
                  value={remFamily}
                  onChange={(e) => setRemFamily(e.target.value)}
                  className="min-h-[42px] px-2.5 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs"
                >
                  <option value="">Whole Family</option>
                  {user.familyMembers.map((fm) => (
                    <option key={fm.id} value={fm.name}>
                      {fm.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                value={remNotes}
                onChange={(e) => setRemNotes(e.target.value)}
                placeholder="Optional note"
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs"
              />
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-[#A9563F] text-white text-xs font-semibold"
              >
                Save Reminder
              </button>
            </form>

            <div className="divide-y divide-[#E9DCC5] pt-2">
              {reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="py-2.5 flex items-start justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#292A28]">{rem.title}</p>
                    <p className="text-[#77746F] tabular-nums">
                      {rem.date}
                      {rem.familyMemberName ? ` · For ${rem.familyMemberName}` : ''}
                    </p>
                    {rem.notes && <p className="text-[#77746F] mt-0.5">{rem.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteReminder(rem.id)}
                    aria-label="Delete reminder"
                    className="p-1.5 text-[#77746F] hover:text-[#A9563F]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Family Members */}
          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
              <Users className="w-4 h-4 text-[#A9563F]" />
              <span>Family Members ({user.familyMembers.length})</span>
            </div>

            <div className="space-y-2">
              {user.familyMembers.map((fm) => (
                <div
                  key={fm.id}
                  className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E9DCC5] flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#292A28]">{fm.name}</p>
                    <p className="text-[#77746F]">{fm.relation}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.removeFamilyMember(fm.id);
                      onUserUpdated(res.user);
                    }}
                    aria-label={`Remove ${fm.name}`}
                    className="p-1.5 text-[#77746F] hover:text-[#A9563F]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddFamily} className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E9DCC5]">
              <input
                value={famName}
                onChange={(e) => setFamName(e.target.value)}
                placeholder="Member name"
                className="min-h-[42px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs"
              />
              <input
                value={famRelation}
                onChange={(e) => setFamRelation(e.target.value)}
                placeholder="Relation (e.g. Mother)"
                className="min-h-[42px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs"
              />
              <button
                type="submit"
                className="col-span-2 min-h-[42px] rounded-xl bg-[#292A28] text-white text-xs font-semibold"
              >
                Add Family Member
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
