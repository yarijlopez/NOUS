import { useRef, useState } from 'react';
import type { PatchHunk, PatchPreview } from '../../../shared/contracts/ipc/patch-review';
import { Icon } from '../components/Icon';
import { Panel, Pill } from '../components/ui';
import { PatchCopies } from './PatchCopies';

import { patchReviewText as TEXT } from '../i18n/patch-review';

type Decision = 'accepted' | 'rejected';
type Choices = Partial<Record<number, Decision>>;
type Props = { projectId: string; initialText?: string; onClose?: () => void };
const button =
  'inline-flex min-h-8 items-center justify-center gap-1.5 rounded-control border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-sub disabled:cursor-default disabled:opacity-50';
const primary =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-control bg-accent-soft px-4 py-2 text-md font-semibold text-accent-ink disabled:cursor-default disabled:opacity-50';
const editor =
  'block min-h-32 w-full resize-y rounded-control border border-line bg-sub p-3 font-mono text-md leading-relaxed text-ink select-text';

function Decide({
  target,
  decide,
  choice,
}: {
  target: string;
  decide: (d: Decision) => void;
  choice?: Decision | undefined;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={button + ' aria-pressed:bg-success-soft aria-pressed:text-success'}
        aria-pressed={choice === 'accepted'}
        onClick={() => decide('accepted')}
      >
        <Icon name="check" size={14} />
        {TEXT.accept} {target}
      </button>
      <button
        type="button"
        className={button + ' aria-pressed:bg-danger-soft aria-pressed:text-danger'}
        aria-pressed={choice === 'rejected'}
        onClick={() => decide('rejected')}
      >
        <Icon name="close" size={14} />
        {TEXT.reject} {target}
      </button>
    </div>
  );
}

function Changes({ hunk }: { hunk: PatchHunk }) {
  let before = hunk.oldStart;
  let after = hunk.newStart;
  return (
    <div
      className="max-h-[38vh] overflow-auto rounded-control border border-line bg-panel font-mono text-md leading-relaxed select-text"
      role="region"
      aria-label={TEXT.content(hunk.id)}
      tabIndex={0}
    >
      <div className="w-max min-w-full">
        <div className="bg-sub px-3 py-2 whitespace-pre text-muted">
          {'@@ -' +
            hunk.oldStart +
            ',' +
            hunk.oldCount +
            ' +' +
            hunk.newStart +
            ',' +
            hunk.newCount +
            ' @@' +
            hunk.label}
        </div>
        {hunk.lines.map((line, i) => {
          const plus = line[0] === '+';
          const minus = line[0] === '-';
          const oldNumber = plus ? '' : before++;
          const newNumber = minus ? '' : after++;
          const color = plus ? 'bg-success-soft' : minus ? 'bg-danger-soft' : '';
          return (
            <div key={i} className={'flex items-baseline py-0.5 pr-4 text-ink ' + color}>
              <span className="w-[10ch] shrink-0 pr-2 text-right text-muted select-none">{oldNumber}</span>
              <span className="w-[10ch] shrink-0 border-r border-line pr-2 text-right text-muted select-none">
                {newNumber}
              </span>
              <span
                className={
                  'w-6 shrink-0 text-center font-bold ' + (plus ? 'text-success' : minus ? 'text-danger' : '')
                }
              >
                {line[0]}
              </span>
              <code className="whitespace-pre">{line.slice(1)}</code>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function common(chunks: PatchHunk[], choices: Choices) {
  const first = chunks[0];
  if (!first) return;
  const status = choices[first.id];
  return chunks.every((h) => choices[h.id] === status) ? status : undefined;
}

// Al cambiar de proyecto se destruyen también los borradores, decisiones y respuestas tardías.
export default function PatchReview(props: Props) {
  return <Review key={props.projectId} {...props} />;
}
function Review({ projectId, initialText = '', onClose }: Props) {
  const [text, setText] = useState(initialText);
  const [verifyHead, setVerifyHead] = useState(false);
  const [verifyWorktree, setVerifyWorktree] = useState(false);
  const [preview, show] = useState<PatchPreview>();
  const [fileIndex, selectFile] = useState(0);
  const [choices, setChoices] = useState<Choices>({});
  const [busy, setBusy] = useState(false);
  const [error, report] = useState('');
  const [receipt, prepare] = useState('');
  const [notice, notify] = useState('');
  const copyArea = useRef<HTMLTextAreaElement>(null);
  const original = useRef<HTMLTextAreaElement>(null);
  const filePicker = useRef<HTMLSelectElement>(null);
  const hunks = preview?.files.flatMap((f) => f.hunks) ?? [];
  const current = preview?.files[fileIndex];
  const accepted = hunks.filter((h) => choices[h.id] === 'accepted').map((h) => h.id);
  const rejected = hunks.filter((h) => choices[h.id] === 'rejected').length;
  const pending = hunks.length - accepted.length - rejected;
  const tooLong = text.length > 100_000;
  const api = window.nous.patchReview;

  function resetOutput() {
    prepare('');
    report('');
    notify('');
  }
  function restart() {
    resetOutput();
    setChoices({});
    selectFile(0);
  }
  function choose(chunks: PatchHunk[], choice: Decision) {
    resetOutput();
    setChoices((prev) => {
      const next = { ...prev };
      for (const h of chunks) next[h.id] = choice;
      return next;
    });
  }
  async function inspect() {
    if (busy || tooLong || !text.trim()) return;
    restart();
    setBusy(true);
    try {
      const response = await api.preview({ projectId, text, verifyHead, verifyWorktree });
      if (response.ok) {
        if (
          verifyHead &&
          (!response.value.reference || Boolean(response.value.reference.worktree) !== verifyWorktree)
        ) {
          report(TEXT.mismatch);
          return;
        }
        show(response.value);
        requestAnimationFrame(() => filePicker.current?.focus());
      } else report(response.error.message);
    } catch {
      report(TEXT.failed);
    } finally {
      setBusy(false);
    }
  }
  function failedExport(message: string) {
    if (preview?.reference) {
      show(undefined);
      restart();
      requestAnimationFrame(() => original.current?.focus());
    }
    report(message);
  }
  async function exportChosen() {
    if (busy || !accepted.length) return;
    resetOutput();
    setBusy(true);
    try {
      const response = await api.exportSelection({
        projectId,
        text,
        selected: accepted,
        ...(preview?.reference ? { reference: preview.reference } : {}),
      });
      if (!response.ok) {
        failedExport(response.error.message);
      } else {
        prepare(response.value.text);
        requestAnimationFrame(() => copyArea.current?.focus());
      }
    } catch {
      failedExport(TEXT.failed);
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    if (!receipt || busy) return;
    setBusy(true);
    try {
      await navigator.clipboard.writeText(receipt);
      notify(TEXT.copied);
    } catch {
      requestAnimationFrame(() => {
        copyArea.current?.focus();
        copyArea.current?.select();
      });
      notify(TEXT.manual);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel
      className="min-w-0"
      title={TEXT.title}
      actions={
        <div className="flex items-center gap-2">
          <Pill icon="lock" variant="accent">
            {TEXT.scope}
          </Pill>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={TEXT.close}
              title={TEXT.close}
              className="grid size-8 place-items-center rounded-control text-muted hover:bg-sub"
            >
              <Icon name="close" size={16} />
            </button>
          )}
        </div>
      }
    >
      <p className="mb-4 text-md text-muted">{TEXT.intro}</p>
      <fieldset disabled={busy} className="min-w-0 space-y-4 text-md text-ink" aria-busy={busy}>
        {!preview || !current ? (
          <>
            <label className="grid min-w-0 gap-2">
              <span className="font-semibold">{TEXT.source}</span>
              <textarea
                ref={original}
                className={editor}
                rows={9}
                aria-label={TEXT.source}
                placeholder={TEXT.example}
                value={text}
                spellCheck={false}
                autoComplete="off"
                onChange={(e) => {
                  setText(e.target.value);
                  report('');
                }}
              />
            </label>
            <p className="text-md text-muted">
              {TEXT.paste} {TEXT.hint}
            </p>
            <div className="space-y-1 rounded-control border border-line bg-sub p-3">
              <label className="inline-flex min-h-7 items-center gap-2 font-semibold">
                <input
                  className="size-4"
                  type="checkbox"
                  checked={verifyHead}
                  onChange={(e) => {
                    setVerifyHead(e.target.checked);
                    setVerifyWorktree(false);
                    report('');
                  }}
                />
                {TEXT.gitCheck}
              </label>
              <p className="text-sm text-muted">{verifyWorktree ? TEXT.localDetail : TEXT.gitDetail}</p>
              {verifyHead && (
                <label className="inline-flex min-h-7 items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={verifyWorktree}
                    onChange={(e) => {
                      setVerifyWorktree(e.target.checked);
                      report('');
                    }}
                  />
                  {TEXT.localCheck}
                </label>
              )}
            </div>
            {tooLong && (
              <p role="alert" className="text-danger">
                {TEXT.tooLong}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                className={button}
                disabled={!text}
                onClick={() => {
                  setText('');
                  report('');
                  original.current?.focus();
                }}
              >
                {TEXT.clear}
              </button>
              <button
                type="button"
                className={primary}
                disabled={busy || tooLong || !text.trim()}
                onClick={() => void inspect()}
              >
                <Icon name="compare" size={16} />
                {busy ? TEXT.selecting : TEXT.review}
              </button>
            </div>
          </>
        ) : (
          <>
            {preview.reference ? (
              <div className="rounded-control border border-line bg-sub px-3 py-2">
                <span className="font-semibold text-success" title={preview.reference.head}>
                  {preview.reference.worktree
                    ? TEXT.localCompared(preview.reference.head)
                    : TEXT.compared(preview.reference.head)}
                </span>
                <p className="text-sm text-muted">
                  {preview.reference.worktree ? TEXT.localHelp : TEXT.baseHelp}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted">{TEXT.noBase}</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span role="status" className="font-semibold tabular-nums">
                {TEXT.count(accepted.length, hunks.length, rejected, pending)}
              </span>
              <Decide target={TEXT.all} choice={common(hunks, choices)} decide={(d) => choose(hunks, d)} />
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3 rounded-control border border-line bg-sub p-3">
              <label className="grid min-w-0 flex-1 basis-56 gap-1 text-sm font-semibold text-muted">
                {TEXT.choose}
                <select
                  ref={filePicker}
                  aria-label={TEXT.choose}
                  className="min-h-9 w-full min-w-0 rounded-control border border-line bg-panel px-2 font-mono text-md text-ink"
                  value={fileIndex}
                  onChange={(e) => selectFile(Number(e.target.value))}
                >
                  {preview.files.map((f, i) => (
                    <option key={f.path} value={i}>
                      {TEXT.option(
                        i + 1,
                        preview.files.length,
                        f.path,
                        f.hunks.filter((h) => choices[h.id]).length,
                        f.hunks.length,
                      )}
                    </option>
                  ))}
                </select>
              </label>
              <Decide
                target={TEXT.file}
                choice={common(current.hunks, choices)}
                decide={(d) => choose(current.hunks, d)}
              />
            </div>
            <h3 className="flex min-w-0 items-start gap-2 font-mono text-md font-semibold">
              <Icon name="folder" size={16} className="mt-0.5 shrink-0" />
              <span className="wrap-anywhere">{current.path}</span>
            </h3>
            <div key={current.path} className="max-h-[48vh] space-y-4 overflow-auto p-1">
              {current.hunks.map((h) => {
                const choice = choices[h.id] ?? 'pending';
                return (
                  <section key={h.id} aria-label={TEXT.block + ' ' + h.id}>
                    <header className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold">
                          {TEXT.block} {h.id}
                        </h4>
                        <Pill
                          variant={
                            choice === 'pending' ? 'waiting' : choice === 'accepted' ? 'good' : 'error'
                          }
                        >
                          {TEXT[choice]}
                        </Pill>
                      </div>
                      <Decide
                        target={TEXT.actionBlock(h.id)}
                        choice={choice === 'pending' ? undefined : choice}
                        decide={(d) => choose([h], d)}
                      />
                    </header>
                    <Changes hunk={h} />
                  </section>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={button}
                  onClick={() => {
                    restart();
                    show(undefined);
                    requestAnimationFrame(() => original.current?.focus());
                  }}
                >
                  {TEXT.edit}
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={pending === hunks.length}
                  onClick={restart}
                >
                  {TEXT.reset}
                </button>
              </div>
              <button
                type="button"
                className={primary}
                disabled={busy || !accepted.length}
                onClick={() => void exportChosen()}
              >
                {busy && !receipt ? TEXT.selecting : TEXT.export}
              </button>
            </div>
            {!receipt ? (
              <p className="text-md text-muted">{TEXT.exportHint}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{TEXT.selected}</h3>
                  <button type="button" className={primary} onClick={() => void copy()}>
                    {TEXT.copy}
                  </button>
                </div>
                <textarea
                  ref={copyArea}
                  aria-label={TEXT.selected}
                  className={editor}
                  rows={7}
                  readOnly
                  spellCheck={false}
                  value={receipt}
                />
                <p role="status" className="text-md text-muted">
                  {notice || TEXT.finalHint}
                </p>
              </>
            )}
          </>
        )}
        <PatchCopies
          projectId={projectId}
          visible={!preview || Boolean(receipt && preview.reference?.worktree)}
          input={
            receipt && preview?.reference?.worktree
              ? {
                  projectId,
                  text,
                  selected: accepted,
                  reference: { ...preview.reference, worktree: true },
                }
              : undefined
          }
          setBusy={setBusy}
          report={report}
          reset={() => {
            restart();
            show(undefined);
          }}
        />
      </fieldset>
      {error && (
        <p role="alert" className="mt-3 flex items-start gap-2 text-md text-danger">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
    </Panel>
  );
}
