import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSceneUi } from '../layout/SceneUi';
import { sheetForGuide, type SceneSheet } from '../layout/sceneRouting';
import { InkDialog } from './InkDialog';

export function InkSheet({ id, title, eyebrow, wide, onClose, children }: {
  id: SceneSheet;
  title: string;
  eyebrow?: string;
  wide?: boolean;
  onClose?: () => void;
  children: ReactNode;
}) {
  const { closeSheet, guide, back } = useSceneUi();
  const hint = guide && sheetForGuide(guide) === id ? guide.hint : undefined;
  return (
    <InkDialog key={id} title={title} eyebrow={hint ?? eyebrow} onClose={onClose ?? closeSheet} sheetId={id} wide={wide}>
      <div className="ink-dialog-body sheet-body">
        {back && <button type="button" className="sheet-origin ink-action" onClick={back.restore}><ChevronLeft size={16} aria-hidden="true" />返回{back.label}</button>}
        {children}
      </div>
    </InkDialog>
  );
}
