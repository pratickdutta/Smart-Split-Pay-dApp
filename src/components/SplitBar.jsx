import { Check, Clock, X } from 'lucide-react';

const LOOK = {
  waiting: 'border border-petrol bg-petrol-tint',
  preparing: 'border-2 border-petrol bg-petrol-tint',
  signing: 'border-2 border-petrol bg-petrol-tint',
  sending: 'border-2 border-petrol bg-petrol-tint',
  paid: 'border border-petrol bg-petrol-tint',
  failed: 'border border-danger bg-danger-tint text-danger',
  unconfirmed: 'border border-dashed border-warn bg-warn-tint text-warn',
};
const ICON = { failed: X, unconfirmed: Clock };

/** The whole bill: one segment per person. Decorative, every fact is also in text. */
export default function SplitBar({ people, rows }) {
  const states = rows ? rows.map(r => r.status) : Array(people - 1).fill('waiting');
  const hideLabels = states.length + 1 > 6 ? 'max-[520px]:hidden' : '';
  return (
    <div aria-hidden="true" className="flex h-10 gap-[3px] text-xs font-semibold">
      <span className="flex min-w-0 flex-1 items-center justify-center rounded border border-control bg-kept">
        <span className={hideLabels}>You</span>
      </span>
      {states.map((state, i) => {
        const Icon = ICON[state];
        return (
          <span key={i} data-state={state} className={`segment relative flex min-w-0 flex-1 items-center justify-center overflow-hidden rounded ${LOOK[state]}`}>
            {state === 'paid' ? <Check size={14} className="relative z-10 text-white" /> : Icon ? <Icon size={14} /> : <span className={hideLabels}>{i + 1}</span>}
          </span>
        );
      })}
    </div>
  );
}
