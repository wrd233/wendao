import { type KeyboardEvent, type MouseEvent } from 'react';
import type { GlossaryId } from '../../data/glossary';
import { tokenizeGlossaryText } from '../../engine/glossaryEngine';
import { GlossaryButton } from './GlossaryButton';
import { useGlossary } from './GlossaryContext';
import { RichRuleText } from './RichRuleText';

export function TermText({
  text,
  exclude,
  nested = false,
  interactiveParent = false,
  className,
}: {
  text: string;
  exclude?: GlossaryId;
  nested?: boolean;
  /** Set true when rendered inside an interactive card so we avoid nested native <button> elements. */
  interactiveParent?: boolean;
  className?: string;
}) {
  const glossary = useGlossary();
  if (!text) return null;
  if (!glossary) return <RichRuleText text={text} />;

  const tokens = tokenizeGlossaryText(text, exclude);
  if (tokens.length === 1 && !tokens[0].entry) {
    return <RichRuleText text={text} />;
  }

  const triggerTerm = (id: GlossaryId, target: HTMLElement) => {
    if (nested) glossary.openNestedTerm(id);
    else glossary.openTerm(id, target);
  };

  return (
    <>
      {tokens.map((token, index) => {
        const entry = token.entry;
        if (!entry) return <RichRuleText key={index} text={token.text} />;
        const id = entry.id as GlossaryId;
        const termClass = className ? `glossary-term ${className}` : 'glossary-term';

        if (interactiveParent) {
          const handleClick = (event: MouseEvent<HTMLSpanElement>) => {
            event.preventDefault();
            event.stopPropagation();
            triggerTerm(id, event.currentTarget);
          };
          const handleKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              event.stopPropagation();
              triggerTerm(id, event.currentTarget);
            }
          };
          return (
            <span
              key={`${id}-${index}`}
              role="button"
              tabIndex={0}
              data-glossary-term={id}
              className={termClass}
              aria-label={`查看词条：${entry.term}`}
              onClick={handleClick}
              onKeyDown={handleKeyDown}
            >
              {token.text}
            </span>
          );
        }

        return <GlossaryButton key={`${id}-${index}`} id={id} term={entry.term} nested={nested} className={termClass} />;
      })}
    </>
  );
}
