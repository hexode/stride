import type { Store } from "./core";
import { formatDate } from "./labels";
export function SettingsScreen({
  d,
  download,
  restore,
}: {
  d: Store;
  download: () => void;
  restore: (f?: File) => void;
}) {
  return (
    <>
      <h1>{"Settings"}</h1>
      <section className="panel">
        <h2>{"Backups"}</h2>
        <p className="muted">
          {
            "Data is stored on this device. There is no automatic synchronization."
          }
        </p>
        <button className="primary" onClick={download}>
          {"Export JSON"}
        </button>
        <label className="import">
          {"Import JSON"}
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              restore(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <p className="hint">
          {"Last export: "}
          {d.backupAt ? formatDate(d.backupAt) : "not created yet"}
        </p>
      </section>
      <section className="panel">
        <h2>{"Installation"}</h2>
        <p>
          {
            "On iPhone: Safari → Share → Add to Home Screen. The app is available offline after the first load."
          }
        </p>
      </section>
    </>
  );
}
