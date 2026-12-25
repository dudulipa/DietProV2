import { CloudOff, Globe, type LucideIcon, Plus, Search, SearchX, Star } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { type FoodFilter, toggleFavorite } from '@/db/repositories/foodRepo';
import { useFoodSearch } from '@/hooks/useFoodSearch';
import type { FoodItem } from '@/types/domain';
import { SOURCE_LABELS } from '@/utils/labels';
import { formatNumber } from '@/utils/units';
import { defaultPortion, describePortion, practicalServings } from './portion';

const FILTERS: { value: FoodFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'recent', label: 'Recentes' },
  { value: 'favorites', label: 'Favoritos' },
  { value: 'mine', label: 'Meus alimentos' },
  { value: 'recipes', label: 'Receitas' },
];

const EMPTY_FILTER: Record<FoodFilter, { title: string; description?: string }> = {
  all: { title: 'Nenhum alimento encontrado' },
  recent: { title: 'Nada recente ainda', description: 'O que você registrar aparece aqui para repetir em um toque.' },
  favorites: { title: 'Nenhum favorito ainda', description: 'Toque na estrela de um alimento para deixá-lo sempre à mão.' },
  mine: { title: 'Nenhum alimento seu ainda', description: 'Cadastre o que não está na tabela, com os valores do rótulo.' },
  recipes: { title: 'Nenhuma receita ainda', description: 'Monte um prato com vários ingredientes e registre por porção.' },
};

export interface Shortcut {
  icon: LucideIcon;
  label: string;
  /** Nome completo, para leitores de tela. */
  name: string;
  onClick: () => void;
}

interface FoodSearchModalProps {
  title: string;
  onSelect: (food: FoodItem) => void;
  onClose: () => void;
  /** Ausentes ao escolher ingrediente de receita, onde só interessa achar um alimento. */
  shortcuts?: Shortcut[];
  onCreateFood: (name: string) => void;
  onCreateRecipe?: () => void;
  footer?: ReactNode;
}

export function FoodSearchModal({ title, onSelect, onClose, shortcuts, onCreateFood, onCreateRecipe, footer }: FoodSearchModalProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FoodFilter>('all');
  const { local, online, searchOnline } = useFoodSearch(query, filter);
  const onlineRef = useRef<HTMLElement>(null);
  const searchFromButton = () => {
    onlineRef.current?.focus(); // o botão some ao iniciar a busca e levaria o foco junto
    searchOnline();
  };
  const term = query.trim();
  const createButton =
    filter === 'recipes'
      ? onCreateRecipe && { label: 'Criar receita', onClick: onCreateRecipe }
      : filter === 'mine' || term
        ? { label: term ? `Criar “${term}” como alimento personalizado` : 'Criar alimento', onClick: () => onCreateFood(term) }
        : undefined;

  return (
    <Modal title={title} onClose={onClose} tall wide footer={footer}>
      <div className="sticky top-0 z-10 -mx-4 bg-bg-surface px-4 pb-3 md:-mx-6 md:px-6">
        <div className="relative">
          <Search aria-hidden size={20} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-text-secondary" />
          <input
            type="search"
            data-autofocus
            aria-label="Buscar alimento"
            placeholder="Arroz, banana, frango…"
            autoComplete="off"
            enterKeyHint="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && online.status === 'ready' && searchOnline()}
            className="min-h-12 w-full rounded-xl border border-border-subtle bg-bg-elevated pr-3.5 pl-11 text-base transition-colors duration-150 focus:border-accent-primary focus:outline-none"
          />
        </div>
        {shortcuts && (
          <div className="mt-2 flex gap-2">
            {shortcuts.map((shortcut) => (
              <ShortcutButton key={shortcut.label} {...shortcut} />
            ))}
          </div>
        )}
        <SegmentedControl label="Filtrar" value={filter} options={FILTERS} onChange={setFilter} scroll className="mt-2" />
      </div>

      {local && local.length > 0 && (
        <ul className="-mx-2">
          {local.map((food) => (
            <FoodRow key={food.id} food={food} onSelect={onSelect} />
          ))}
        </ul>
      )}
      {local?.length === 0 && (
        <EmptyState
          icon={SearchX}
          title={term ? `Nada encontrado para “${term}” ${filter === 'all' ? 'neste aparelho' : 'neste filtro'}` : EMPTY_FILTER[filter].title}
          description={term ? undefined : EMPTY_FILTER[filter].description}
        >
          {createButton && (
            <Button variant="secondary" icon={Plus} onClick={createButton.onClick}>
              {createButton.label}
            </Button>
          )}
          {term && filter !== 'all' && (
            <Button variant="secondary" onClick={() => setFilter('all')}>
              Buscar em todos
            </Button>
          )}
        </EmptyState>
      )}

      {online.status !== 'idle' && (
        <section ref={onlineRef} tabIndex={-1} aria-label="Open Food Facts" className="mt-5 border-t border-border-subtle pt-4 outline-none">
          {online.status === 'ready' ? (
            <Button variant="secondary" icon={Globe} className="w-full" onClick={searchFromButton}>
              Buscar no Open Food Facts
            </Button>
          ) : (
            <h3 className="mb-1 text-sm font-medium text-text-secondary">Resultados online (Open Food Facts)</h3>
          )}
          {online.status === 'loading' && (
            <div role="status" aria-label="Buscando online" className="grid gap-2 pt-2">
              {[1, 2, 3].map((key) => (
                <Skeleton key={key} className="h-12 rounded-xl bg-bg-elevated" />
              ))}
            </div>
          )}
          {online.status === 'offline' && (
            <p className="flex items-center gap-2 py-3 text-sm text-text-secondary">
              <CloudOff size={16} aria-hidden /> Disponível quando você estiver conectado.
            </p>
          )}
          {online.status === 'error' && (
            <div className="flex items-center justify-between gap-3 py-1 text-sm text-text-secondary">
              O Open Food Facts não respondeu.
              <Button variant="ghost" onClick={searchFromButton}>
                Tentar de novo
              </Button>
            </div>
          )}
          {online.status === 'done' &&
            (online.foods.length > 0 ? (
              <ul className="-mx-2">
                {online.foods.map((food) => (
                  <FoodRow key={food.id} food={food} onSelect={onSelect} />
                ))}
              </ul>
            ) : (
              <p className="py-3 text-sm text-text-secondary">Nenhum outro produto encontrado online.</p>
            ))}
        </section>
      )}

      {createButton && local && local.length > 0 && (
        <Button variant="ghost" icon={Plus} className="mt-3 w-full" onClick={createButton.onClick}>
          {createButton.label}
        </Button>
      )}
    </Modal>
  );
}

const ShortcutButton = ({ icon: Icon, label, name, onClick }: Shortcut) => (
  <button
    type="button"
    aria-label={name}
    onClick={onClick}
    className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-bg-elevated text-sm font-medium transition-colors duration-150 hover:border-border-strong"
  >
    <Icon size={18} aria-hidden className="text-accent-primary" />
    {label}
  </button>
);

function FoodRow({ food, onSelect }: { food: FoodItem; onSelect: (food: FoodItem) => void }) {
  const portion = defaultPortion(food);
  const serving = practicalServings(food).find((size) => size.id === portion.servingId);
  const grams = serving?.grams ?? portion.quantity;
  return (
    <li className="flex items-center">
      <button
        type="button"
        onClick={() => onSelect(food)}
        className="flex min-h-15 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors duration-150 hover:bg-bg-elevated"
      >
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm font-medium sm:text-base">{food.name}</span>
          <span className="block truncate text-xs text-text-secondary sm:text-sm">
            {describePortion(serving, portion.quantity, food.unitType)} · {food.brand ?? SOURCE_LABELS[food.source]}
          </span>
        </span>
        <span className="shrink-0 text-right text-sm font-semibold sm:text-base">
          {formatNumber((food.per100g.calories * grams) / 100)}
          <span className="ml-1 text-xs font-normal text-text-secondary">kcal</span>
        </span>
      </button>
      <IconButton
        icon={Star}
        label={food.isFavorite ? `Remover ${food.name} dos favoritos` : `Favoritar ${food.name}`}
        aria-pressed={food.isFavorite}
        onClick={() => void toggleFavorite(food)}
        className={food.isFavorite ? '[&>svg]:fill-current' : undefined}
      />
    </li>
  );
}
