import { useMemo, useState } from 'react';
import { History, Search, Trash2 } from 'lucide-react';
import type { ConversationEntry } from '../types/orbis';

interface HistoryViewProps {
  entries: ConversationEntry[];
  onClearHistory: () => void;
  onReusePrompt: (text: string) => void;
}

export function HistoryView({
  entries,
  onClearHistory,
  onReusePrompt,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...entries].reverse();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.text.toLowerCase().includes(q) ||
        (item.actionTag || '').toLowerCase().includes(q)
    );
  }, [entries, query]);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Historique
          </h2>
          <p className="text-xs sm:text-sm mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {entries.length} message{entries.length > 1 ? 's' : ''} enregistré{entries.length > 1 ? 's' : ''}
          </p>
        </div>
        {entries.length > 0 && !confirmClear && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-[42px] px-3.5 rounded-2xl border border-rose-400/30 bg-rose-500/10 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Effacer
          </button>
        )}
      </div>

      {confirmClear && (
        <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-rose-300">
            Effacer définitivement tout l&apos;historique des discussions ?
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="h-9 px-3.5 rounded-xl text-xs font-semibold orbis-surface-2 cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                onClearHistory();
                setConfirmClear(false);
              }}
              className="h-9 px-3.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 cursor-pointer"
            >
              Confirmer
            </button>
          </div>
        </div>
      )}

      <div className="relative">
        <Search
          className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2"
          style={{ color: 'var(--text-muted)' }}
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher dans l'historique..."
          className="orbis-input w-full h-11 pl-10 pr-4 rounded-2xl text-sm"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="orbis-surface rounded-3xl p-8 text-center flex flex-col items-center gap-3">
          <div
            className="h-12 w-12 rounded-2xl flex items-center justify-center"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <History className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            {query ? 'Aucun résultat trouvé' : 'Aucune discussion pour le moment'}
          </p>
          <p className="text-xs max-w-xs" style={{ color: 'var(--text-muted)' }}>
            {query
              ? 'Essayez un autre mot-clé.'
              : 'Dites « ORBIS » puis posez une question pour retrouver vos échanges ici.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => (
            <div key={item.id} className="orbis-surface rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{
                    color: item.role === 'user' ? 'var(--accent-text)' : 'var(--text-muted)',
                  }}
                >
                  {item.role === 'user' ? 'Vous' : 'ORBIS'}
                  {item.actionTag ? ` · ${item.actionTag}` : ''}
                </span>
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {item.timestamp}
                </span>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {item.text}
              </p>
              {item.role === 'user' && (
                <button
                  type="button"
                  onClick={() => onReusePrompt(item.text)}
                  className="mt-1 text-xs font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Relancer cette commande
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
