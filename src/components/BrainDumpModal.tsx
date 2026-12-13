import React, { useState } from 'react';
import { ArrowRight, Check, Lightbulb, Plus, Trash2, X } from 'lucide-react';
import { BrainDumpItem, RingPalette, VALIDATION_LIMITS } from '../types/habit';

interface BrainDumpModalProps {
  open: boolean;
  items: BrainDumpItem[];
  palette: RingPalette;
  onClose: () => void;
  onAdd: (text: string) => Promise<void> | void;
  onToggle: (id: string) => Promise<void> | void;
  onRemove: (id: string) => Promise<void> | void;
  onConvertToGoal: (text: string, id: string) => void;
}

export const BrainDumpModal: React.FC<BrainDumpModalProps> = ({
  open,
  items,
  palette,
  onClose,
  onAdd,
  onToggle,
  onRemove,
  onConvertToGoal,
}) => {
  const [draft, setDraft] = useState('');

  if (!open) return null;

  const openCount = items.filter((i) => !i.done).length;
  const maxItemsReached = items.length >= VALIDATION_LIMITS.MAX_BRAIN_DUMP_ITEMS;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || maxItemsReached) return;
    setDraft('');
    await onAdd(clean);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-[32px] sm:rounded-[32px] bg-[#FAFBF9] dark:bg-[#171E1B] border border-white/80 dark:border-slate-800 p-6 shadow-2xl max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mb-3" />

        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/60 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white"
              style={{ backgroundColor: palette.primary }}
            >
              <Lightbulb className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white font-display">
                Quick Brain Dump
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-num">
                {openCount} open · {items.length}/{VALIDATION_LIMITS.MAX_BRAIN_DUMP_ITEMS} captured
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close brain dump"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-2">
          <input
            type="text"
            maxLength={85}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={maxItemsReached}
            placeholder={
              maxItemsReached
                ? 'Inbox full — check off or convert items first'
                : 'Park a distracting thought or idea…'
            }
            className="flex-1 h-11 rounded-xl bg-[#EEF2EF] dark:bg-slate-900 px-3.5 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim() || maxItemsReached}
            aria-label="Capture thought"
            className="h-11 px-4 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shrink-0 disabled:opacity-45 whitespace-nowrap"
            style={{ backgroundColor: palette.primary }}
          >
            <Plus className="w-4 h-4" />
            <span>Capture</span>
          </button>
        </form>

        <div className="mt-4 space-y-2 overflow-y-auto pr-1 flex-1">
          {items.length === 0 ? (
            <div className="rounded-2xl bg-[#EEF2EF]/70 dark:bg-slate-900/60 p-6 text-center">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Your mind is clear.
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Whenever an intrusive to-do pops up during deep work, park it here or promote it directly into a timed goal.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-[#EEF2EF]/90 dark:bg-slate-900/75 px-3.5 py-2.5 flex items-center justify-between gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => void onToggle(item.id)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      item.done
                        ? 'border-transparent text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                    }`}
                    style={item.done ? { backgroundColor: palette.primary } : undefined}
                  >
                    {item.done && <Check className="w-3 h-3" />}
                  </span>
                  <span
                    className={`text-xs truncate ${
                      item.done
                        ? 'line-through text-slate-400'
                        : 'font-semibold text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {item.text}
                  </span>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  {!item.done && (
                    <button
                      type="button"
                      onClick={() => onConvertToGoal(item.text, item.id)}
                      className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <span>To Goal</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onRemove(item.id)}
                    aria-label={`Delete ${item.text}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
