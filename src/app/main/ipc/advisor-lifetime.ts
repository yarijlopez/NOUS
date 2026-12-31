import type { WebContents } from 'electron';

// Ni el acceso ni una consulta conservan permiso para continuar sin su vista de origen.
export function bindAdvisorWindow(owner: WebContents | undefined, controller: AbortController) {
  const cancel = () => controller.abort();
  if (!owner || owner.isDestroyed()) {
    cancel();
    return () => {};
  }
  owner.once('destroyed', cancel);
  owner.once('did-start-loading', cancel);
  owner.once('render-process-gone', cancel);
  return () => {
    owner.off('destroyed', cancel);
    owner.off('did-start-loading', cancel);
    owner.off('render-process-gone', cancel);
  };
}
