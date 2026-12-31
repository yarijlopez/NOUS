/** RF-STUDIO-009. Una selección nunca puede intercalarse entre validar el proyecto e iniciar una tarea. */
export class ProjectGate {
  #tail = Promise.resolve();

  run<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.#tail.then(operation);
    this.#tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
}
