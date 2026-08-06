export const formatNumber = (value: number, locale = 'tr-TR') =>
  new Intl.NumberFormat(locale).format(Math.max(0, Math.round(value)));

export const formatDistance = (kilometers: number) => {
  const safeKilometers = Math.max(0, kilometers);
  if (safeKilometers < 1) {
    return `${Math.round(safeKilometers * 1_000)} m`;
  }
  return `${safeKilometers.toFixed(1).replace('.', ',')} km`;
};

export const formatMinutes = (minutes: number) => {
  const safeMinutes = Math.max(0, Math.round(minutes));
  if (safeMinutes < 60) return `${safeMinutes} dk`;
  const hours = Math.floor(safeMinutes / 60);
  const remaining = safeMinutes % 60;
  return remaining ? `${hours} sa ${remaining} dk` : `${hours} sa`;
};

export const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

export const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
