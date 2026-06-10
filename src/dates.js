const DAY_MS = 24 * 60 * 60 * 1000;

export function todayLocalDate(offsetMinutes = 480) {
  return toLocalDate(new Date(), offsetMinutes);
}

export function resolveDateToken(token, offsetMinutes = 480) {
  const value = (token || "").trim();
  const today = todayLocalDate(offsetMinutes);

  if (!value || value === "today" || value === "今天") return today;
  if (value === "yesterday" || value === "昨天") return shiftLocalDate(today, -1);
  if (value === "前天") return shiftLocalDate(today, -2);

  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) return value;

  const monthDayMatch = value.match(/^(\d{1,2})[/-月](\d{1,2})(?:日)?$/);
  if (monthDayMatch) {
    const year = today.slice(0, 4);
    return `${year}-${pad2(monthDayMatch[1])}-${pad2(monthDayMatch[2])}`;
  }

  throw new Error(`Cannot parse date: ${token}`);
}

export function toLocalDate(dateInput, offsetMinutes = 480) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const shifted = new Date(date.getTime() + offsetMinutes * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

export function localDayRange(dateString, offsetMinutes = 480) {
  const offset = formatOffset(offsetMinutes);
  return {
    date: dateString,
    since: `${dateString}T00:00:00${offset}`,
    until: `${dateString}T23:59:59${offset}`
  };
}

export function formatDisplayDate(dateString) {
  const [year, month, day] = dateString.split("-");
  return `${year}年${Number(month)}月${Number(day)}日`;
}

export function weekdayOf(dateString) {
  return new Date(`${dateString}T00:00:00.000Z`).getUTCDay();
}

export function shiftLocalDate(dateString, days) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  return new Date(date.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

function formatOffset(offsetMinutes) {
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absolute = Math.abs(offsetMinutes);
  const hours = Math.floor(absolute / 60);
  const minutes = absolute % 60;
  return `${sign}${pad2(hours)}:${pad2(minutes)}`;
}

function pad2(value) {
  return String(value).padStart(2, "0");
}
