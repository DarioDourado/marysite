const LONG = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'long', timeZone: 'UTC' });

/** `2026-11-12` → `12 de novembro de 2026` (a data não tem hora: lida em UTC para não mudar de dia). */
export const formatLongDate = (isoDate: string): string => LONG.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
