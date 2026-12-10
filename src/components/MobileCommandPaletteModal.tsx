import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';

export interface MobileCommandItem {
  code: string;
  label: string;
  category: string;
  action: () => void;
}

interface MobileCommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  commands: MobileCommandItem[];
}

export const MobileCommandPaletteModal: React.FC<MobileCommandPaletteModalProps> = ({
  open,
  onClose,
  commands,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.label.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
    );
  }, [commands, query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Buscar comandos CAD"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm bg-[#161a24] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[70vh]">
        <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar comandos..."
            className="flex-1 min-w-0 bg-transparent text-sm text-slate-100 placeholder:text-slate-400 outline-none"
          />
          <button
            type="button"
            aria-label="Fechar busca de comandos"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto divide-y divide-white/8">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-400">
              Nenhum comando encontrado para &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((cmd) => (
              <button
                key={cmd.code}
                type="button"
                onClick={() => {
                  cmd.action();
                  setQuery('');
                  onClose();
                }}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/6 active:bg-white/10 cursor-pointer"
              >
                <span className="font-mono-tabular text-xs font-semibold text-slate-100">
                  {cmd.code}
                </span>
                <span className="text-[11px] text-slate-400 truncate">{cmd.label}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
