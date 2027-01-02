import { useEffect, useRef, useState } from 'react';
import type {
  PatchCopyInput,
  PatchCopyLast,
  PatchCopyReceipt,
} from '../../../shared/contracts/ipc/patch-review';
import { Icon } from '../components/Icon';
import { Pill } from '../components/ui';
import { patchReviewText as TEXT } from '../i18n/patch-review';

type Props = {
  projectId: string;
  visible: boolean;
  input: PatchCopyInput | undefined;
  setBusy: (busy: boolean) => void;
  reset: () => void;
  report: (message: string) => void;
};

const button =
  'inline-flex min-h-9 items-center gap-2 rounded-control border border-line px-3 py-2 text-sm font-semibold hover:bg-sub disabled:opacity-50';

export function PatchCopies({ projectId, input, visible, setBusy, reset, report }: Props) {
  const [last, setLast] = useState<PatchCopyLast | null>(null);
  const [result, setResult] = useState<PatchCopyReceipt>();
  const [refresh, reload] = useState(0);
  const [keptBackup, setKeptBackup] = useState(false);
  const receipt = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    void window.nous.patchReview
      .latestCopy(projectId)
      .then((response) => {
        if (!live) return;
        if (response.ok) setLast(response.value);
        else report(response.error.message);
      })
      .catch(() => {
        if (live) report(TEXT.copyError);
      });
    return () => {
      live = false;
    };
  }, [projectId, refresh, report]);

  async function run(create: PatchCopyInput | undefined) {
    report('');
    setKeptBackup(false);
    setResult(undefined);
    setBusy(true);
    try {
      const response = create
        ? await window.nous.patchReview.applyCopy(create)
        : await window.nous.patchReview.checkCopy(projectId);
      if (!response.ok) {
        if (create && response.error.code !== 'E-POLICY') reset();
        report(response.error.message);
        reload((n) => n + 1);
        return;
      }
      if (create) reset();
      setKeptBackup(
        Boolean(
          create?.applyToProject && response.value.status === 'verificada' && !response.value.application,
        ),
      );
      setLast(response.value);
      setResult(response.value);
      requestAnimationFrame(() => receipt.current?.focus());
    } catch {
      if (create) reset();
      report(TEXT.copyFailed);
      reload((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  if (!visible || (!input && !last)) return null;
  return (
    <section className="grid min-w-0 gap-3 border-t border-line pt-3">
      {input && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex-1 basis-56 text-md text-muted">{TEXT.copyHint}</p>
            <button type="button" className={button} onClick={() => void run(input)}>
              <Icon name="folder" size={16} />
              {TEXT.applyCopy}
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex-1 basis-56 text-md text-muted">{TEXT.applyHint}</p>
            <button
              type="button"
              className={button + ' bg-accent-soft text-accent-ink'}
              onClick={() => void run({ ...input, applyToProject: true })}
            >
              <Icon name="check" size={16} />
              {TEXT.applyProject}
            </button>
          </div>
        </>
      )}
      {last && (
        <div
          ref={receipt}
          tabIndex={-1}
          className="grid min-w-0 gap-2 rounded-control border border-line p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="status" className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold">{result ? TEXT.copyResult : TEXT.copyTitle}</h3>
              <Pill
                variant={last.status === 'verificada' ? 'good' : 'waiting'}
                icon={last.status === 'verificada' ? 'check' : 'alert'}
              >
                {TEXT.copyStatus[last.status]}
              </Pill>
            </div>
            <button type="button" className={button} onClick={() => void run(undefined)}>
              {TEXT.copyCheck}
            </button>
          </div>
          <code className="text-md wrap-anywhere select-text">{TEXT.copyFolder(last.id)}</code>
          {keptBackup && (
            <p role="status" className="text-md">
              {TEXT.keptBackup}
            </p>
          )}
          {last.application && (
            <div role="status" className="grid gap-1 border-t border-line pt-2 text-md wrap-anywhere">
              <h4 className="font-semibold">
                {TEXT.applicationTitle} · {TEXT.application[last.application.status]}
              </h4>
              {last.application.files.map(({ path, state }) => (
                <p key={path}>
                  <code>{path}</code> · {TEXT.application[state]}
                </p>
              ))}
              <p className="text-muted">
                {last.application.status === 'aplicada'
                  ? TEXT.applicationDone
                  : last.application.status === 'previa'
                    ? TEXT.applicationUnchanged
                    : TEXT.applicationHelp}
              </p>
            </div>
          )}
          {result && (
            <div className="space-y-2 text-md wrap-anywhere select-text">
              {result.missing.length > 0 && (
                <p>
                  {TEXT.missing} · {result.missing.join(', ')}
                </p>
              )}
              {result.changed.length > 0 && (
                <p>
                  {TEXT.changed} · {result.changed.join(', ')}
                </p>
              )}
              {result.status !== 'verificada' && <p>{TEXT.copyWarning}</p>}
              <details>
                <summary className="min-h-7 cursor-pointer font-semibold">{TEXT.copyDetails}</summary>
                {result.files.map((file, i) => (
                  <p key={file.path}>{TEXT.copyFile(i + 1, file.path)}</p>
                ))}
                <code className="text-sm">{TEXT.copyDiff(result.diff)}</code>
              </details>
            </div>
          )}
          <p className="text-sm text-muted">{TEXT.copyCheckHint}</p>
        </div>
      )}
    </section>
  );
}
