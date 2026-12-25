import { parseSave, serializeGame, type SaveState } from './persistence';

/** Hands the game to the browser as a file to keep. */
export function downloadBackup(day: number) {
  const url = URL.createObjectURL(new Blob([serializeGame()], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `pottery-game-day-${day}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Returns null if the file is not a backup of this game. */
export const readBackup = async (file: File): Promise<SaveState | null> => parseSave(await file.text());
