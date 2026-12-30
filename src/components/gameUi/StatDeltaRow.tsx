interface Delta {
  label: string;
  before: number;
  after: number;
  unit?: string;
  format?: (n: number) => string;
}
export function StatDeltaRow({ rows }: { rows: Delta[] }) {
  return (
    <div className="ui-stats num-tabular">
      {rows.map(({ label, before, after, unit = '', format = String }) => (
        <div key={label}>
          {label}{' '}
          <span>
            {format(before)}
            {unit}
          </span>
          <b data-sign={Math.sign(after - before)}>
            {after > before ? '▲' : after < before ? '▼' : '＝'} {format(after)}
            {unit}
          </b>
        </div>
      ))}
    </div>
  );
}
