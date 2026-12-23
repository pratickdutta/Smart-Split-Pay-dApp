import { useState } from 'react';
import { CircleAlert, Minus, Plus } from 'lucide-react';
import { clampPeople, formatXlm } from '../services/format';
import { formatStroops, shareStroops, toStroops } from '../services/split';
import SplitBar from './SplitBar';

export function FieldError({ id, children }) {
  return (
    <p id={id} className="mt-2 flex gap-1.5 text-sm text-danger">
      <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}


/** Total, number of people, the bar and each share. Used by the landing page and the form. */
export default function AmountFields({ total, people, onTotal, onPeople, error, onBlurTotal }) {
  const [typed, setTyped] = useState(null);
  const stroops = toStroops(total);
  const share = stroops === null ? null : formatXlm(formatStroops(shareStroops(stroops, people)));
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-6 sm:flex-row">
        <div className="min-w-0 flex-1">
          <label htmlFor="total" className="text-sm font-medium">Total bill in XLM</label>
          <div className="relative mt-2">
            <input
              id="total" type="text" inputMode="decimal" autoComplete="off" maxLength={20}
              value={total} onChange={e => onTotal(e.target.value)} onBlur={onBlurTotal}
              aria-invalid={!!error} aria-describedby={error ? 'total-error' : undefined}
              className="field h-16 pr-16 text-[2rem] font-semibold sm:text-[2.5rem]"
            />
            <span aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-medium text-ink-2">XLM</span>
          </div>
          {error && <FieldError id="total-error">{error}</FieldError>}
        </div>
        <div className="sm:w-44">
          <label htmlFor="people" className="text-sm font-medium">People, including you</label>
          <div className="mt-2 flex items-center gap-2 sm:h-16">
            <button type="button" className="btn btn-secondary w-12 shrink-0 px-0" aria-label="Remove a person" disabled={people <= 2} onClick={() => onPeople(people - 1)}>
              <Minus size={20} aria-hidden="true" />
            </button>
            <input
              id="people" type="number" inputMode="numeric" min={2} max={10}
              value={typed ?? people}
              onChange={e => {
                const n = Number(e.target.value);
                setTyped(e.target.value);
                if (Number.isInteger(n) && n >= 2 && n <= 10) onPeople(n);
              }}
              onBlur={() => { if (typed !== null) onPeople(clampPeople(typed || people)); setTyped(null); }}
              className="field px-1 text-center"
            />
            <button type="button" className="btn btn-secondary w-12 shrink-0 px-0" aria-label="Add a person" disabled={people >= 10} onClick={() => onPeople(people + 1)}>
              <Plus size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
      <SplitBar people={people} />
      <p className="text-lg font-semibold" aria-live="polite">
        {share ? `${share} XLM each` : 'Enter the total to see each share'}
      </p>
    </div>
  );
}
