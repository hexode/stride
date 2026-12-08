import { validStore, type Store } from "./core.ts";
/** Serialized writes. A failed operation must not poison the queue or report success. */
export class SaveQueue {
  private tail: Promise<void> = Promise.resolve();
  private revision = 0;
  private write: (value: Store) => Promise<void>;
  constructor(write: (value: Store) => Promise<void>) {
    this.write = write;
  }
  save(value: Store): Promise<boolean> {
    if (!validStore(value))
      return Promise.reject(Error("Invalid data. The change was not saved."));
    const snapshot = structuredClone(value),
      revision = ++this.revision;
    const operation = this.tail
      .catch(() => {})
      .then(() => this.write(snapshot));
    this.tail = operation;
    return operation.then(() => revision === this.revision);
  }
  flush() {
    return this.tail;
  }
}
