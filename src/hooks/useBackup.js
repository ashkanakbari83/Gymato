// JSON export / import and reset of the locally stored data.
import { STATE_VERSION } from '../lib/constants.js';
import { clearState, ensureSeed, withDefaults } from '../lib/storage.js';

/** JSON export / import and reset of the locally stored data. */
export function useBackup({ db, workout, setDb, setWorkout, notify, t }) {
  const exportData = () => {
    const blob = new Blob([JSON.stringify({ ...db, activeWorkout: workout ?? null }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'jimato-backup.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(t('backup.ready'));
  };

  const importData = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => notify(t('backup.invalid'));
    reader.onload = async () => {
      try {
        const data = JSON.parse(reader.result);
        const valid =
          data && typeof data === 'object' && !Array.isArray(data) &&
          data.version === STATE_VERSION &&
          Array.isArray(data.users) && data.users.length > 0 &&
          Array.isArray(data.programs) && Array.isArray(data.requests);
        if (!valid) throw new Error('invalid');
        if (!confirm(t('backup.confirmRestore'))) return;
        await ensureSeed(); // an older backup may need the newer starter content added
        const restored = withDefaults(data);
        if (!restored.users.some((u) => u.id === restored.activeUser)) restored.activeUser = restored.users[0].id;
        setDb(restored);
        setWorkout(restored.activeWorkout ?? null);
        notify(t('backup.restored'));
      } catch {
        notify(t('backup.invalid'));
      }
    };
    reader.readAsText(file);
  };

  const resetData = () => {
    if (!confirm(t('backup.confirmReset'))) return;
    clearState();
    location.reload();
  };

  return { exportData, importData, resetData };
}
