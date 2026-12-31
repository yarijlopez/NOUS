import { useEffect, useState } from 'react';
import type { NoteChoice, NoteRef } from '../../../shared/contracts/ipc/notes';
import { t } from '../i18n/es';

interface Props {
  projectId: string;
  selected: NoteRef | undefined;
  onChange: (ref: NoteRef | undefined) => void;
  disabled: boolean;
}

const key = ({ id, version }: NoteRef) => id + '/' + version;

export function TaskNotePicker({ projectId, selected, onChange, disabled }: Props) {
  const [choices, setChoices] = useState<NoteChoice[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void window.nous.notes
      .choices(projectId)
      .then((result) => {
        if (!active) return;
        if (result.ok) setChoices(result.value);
        else setError(result.error.message);
      })
      .catch(() => {
        if (active) setError(t('tarea.errorNotas'));
      });
    return () => {
      active = false;
    };
  }, [projectId]);
  const value = selected ? key(selected) : '';
  return (
    <>
      <label className="task-note">
        {t('tarea.nota')}
        <select
          disabled={disabled || (!selected && !choices?.length)}
          value={value}
          onChange={(event) => {
            const note = choices?.find((n) => key(n) === event.target.value);
            onChange(note && { id: note.id, version: note.version });
          }}
        >
          <option value="">
            {choices && !choices.length && !selected ? t('tarea.sinVigentes') : t('tarea.sinNota')}
          </option>
          {selected && !choices?.some((n) => key(n) === value) && (
            <option value={value} disabled>
              {choices || error ? t('tarea.notaInvalida') : t('cargando')}
            </option>
          )}
          {choices?.map((n) => (
            <option key={key(n)} value={key(n)}>
              {t(`tarea.${n.kind}`)} · {n.title} · v{n.version}
            </option>
          ))}
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
