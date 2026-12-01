import type { ReactNode } from 'react';
import { useSceneUi } from '../layout/SceneUi';
import { sheetForGuide, type SceneSheet } from '../layout/sceneRouting';
import { InkDialog } from './InkDialog';

export function InkSheet({ id, title, eyebrow, wide, children }: {
  id: SceneSheet;
  title: string;
  eyebrow?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const { closeSheet, guide } = useSceneUi();
  const hint = guide && sheetForGuide(guide) === id ? guide.hint : undefined;
  return (
    <InkDialog key={id} title={title} eyebrow={hint ?? eyebrow} onClose={closeSheet} sheetId={id} wide={wide}>
      <div className="ink-dialog-body sheet-body">{children}</div>
    </InkDialog>
  );
}
