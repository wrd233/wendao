import type { GlossaryId } from '../../data/glossary';
import { useGlossary } from './GlossaryContext';

// A known term on the mountain needs neither the full dictionary nor its
// regular expression. Its definition is loaded with the popover on demand.
export function GlossaryButton({ id, term, nested, className = 'glossary-term' }: {
  id: GlossaryId;
  term: string;
  nested?: boolean;
  className?: string;
}) {
  const glossary = useGlossary();
  if (!glossary) return <>{term}</>;
  return (
    <button
      type="button"
      data-glossary-term={id}
      className={className}
      aria-label={`查看词条：${term}`}
      onClick={(event) => {
        event.stopPropagation();
        if (nested) glossary.openNestedTerm(id);
        else glossary.openTerm(id, event.currentTarget);
      }}
    >
      {term}
    </button>
  );
}
