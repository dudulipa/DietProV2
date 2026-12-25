import { ChartNoAxesColumn, Table2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { cx } from '@/utils/cx';
import { LegendKey, type LegendMark } from './chartParts';

interface ChartCardProps {
  title: string;
  /** Leitura principal do gráfico, em uma frase. */
  summary: string;
  legend: { mark: LegendMark; color: string; label: string }[];
  /** Os mesmos dados em texto, do mais recente para o mais antigo. */
  table: { columns: string[]; rows: string[][] };
  /** Mensagem no lugar do gráfico quando não há o que desenhar. */
  empty?: string | false;
  children: ReactNode;
}

export function ChartCard({ title, summary, legend, table, empty, children }: ChartCardProps) {
  const [showTable, setShowTable] = useState(false);
  const Icon = showTable ? ChartNoAxesColumn : Table2;

  return (
    <Card
      title={title}
      className="min-w-0"
      action={
        !empty && (
          <button
            type="button"
            aria-label={`${title}: ver como ${showTable ? 'gráfico' : 'tabela'}`}
            onClick={() => setShowTable(!showTable)}
            className="-my-2 -mr-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-medium text-text-secondary hover:text-text-primary"
          >
            <Icon size={16} aria-hidden />
            {showTable ? 'Gráfico' : 'Tabela'}
          </button>
        )
      }
    >
      <p className="-mt-1 text-lg font-semibold tracking-tight text-balance">{summary}</p>
      {empty ? (
        <p className="grid h-56 place-items-center px-6 text-center text-sm text-pretty text-text-secondary">{empty}</p>
      ) : showTable ? (
        <div tabIndex={0} role="region" aria-label={`Tabela: ${title}`} className="mt-3 h-72 overflow-y-auto overscroll-contain">
          <table className="w-full text-right text-sm">
            <thead className="sticky top-0 bg-bg-surface text-xs text-text-secondary">
              <tr>
                {table.columns.map((column, index) => (
                  <th key={column} scope="col" className={cx('pb-2 font-medium', index === 0 && 'text-left')}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map(([head, ...cells]) => (
                <tr key={head} className="border-t border-border-subtle">
                  <th scope="row" className="py-2 text-left font-normal whitespace-nowrap text-text-secondary">
                    {head}
                  </th>
                  {cells.map((cell, index) => (
                    <td key={table.columns[index + 1]} className="py-2 pl-2 whitespace-nowrap">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="mt-3 h-60 text-xs">{children}</div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-text-secondary">
            {legend.map(({ mark, color, label }) => (
              <li key={label} className="flex items-center gap-1.5">
                <LegendKey mark={mark} color={color} />
                {label}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
