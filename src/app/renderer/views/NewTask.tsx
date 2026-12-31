import { useLayoutEffect, useRef, useState } from 'react';
import { t } from '../i18n/es';
import { Assistant } from '../terminal/Assistant';
import type { TaskPreset } from '../shell/TaskContext';
import '../terminal/asistente.css';
import '../terminal/sesion.css';
import './new-task.css';

type Props = {
  projectId: string;
  preset?: TaskPreset | undefined;
  name: string;
  review: (text: string) => void;
  close: () => void;
};
export default function NewTask({ projectId, name, preset, review, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [sending, lock] = useState(false);
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    element?.querySelector('textarea')?.focus();
    return () => element?.close();
  }, []);
  return (
    <dialog
      className="new-task"
      ref={dialog}
      aria-label={t('tarea.titulo')}
      onCancel={(e) => {
        e.preventDefault();
        if (!sending) close();
      }}
    >
      <Assistant
        projectId={projectId}
        full={false}
        show={true}
        task={{ name, preset }}
        attachment={undefined}
        setAttachment={() => undefined}
        selection={() => ''}
        reviewPatch={review}
        sending={lock}
        close={() => {
          if (!sending) close();
        }}
      />
    </dialog>
  );
}
