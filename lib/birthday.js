/**
 * Parses DOB string (`YYYY-MM-DD` or `DD-MM-YYYY`) into `{ year, month, day }`.
 */
export function parseDobParts(dob) {
  if (!dob || typeof dob !== 'string') return null;
  const clean = dob.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split('-').map(Number);
    return { year: y, month: m, day: d };
  }
  if (/^\d{2}-\d{2}-\d{4}$/.test(clean)) {
    const [d, m, y] = clean.split('-').map(Number);
    return { year: y, month: m, day: d };
  }
  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return null;
  return {
    year: parsed.getFullYear(),
    month: parsed.getMonth() + 1,
    day: parsed.getDate(),
  };
}

export function normalizeDobToIso(dob) {
  const parts = parseDobParts(dob);
  if (!parts) return '';
  return `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(
    2,
    '0'
  )}-${String(parts.day).padStart(2, '0')}`;
}

export function formatDobDisplay(dob) {
  const parts = parseDobParts(dob);
  if (!parts) return '—';
  const dateObj = new Date(parts.year, parts.month - 1, parts.day);
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dateObj);
}

/**
 * Computes birthday countdown & age relative to Asia/Kolkata local calendar date.
 */
export function computeBirthdayStatus(dob, referenceDate = new Date()) {
  const parts = parseDobParts(dob);
  if (!parts) {
    return { isBirthdayToday: false, daysUntil: null, age: null };
  }

  // Use IST (Asia/Kolkata) calendar day so birthday matches user's local date reliably on Vercel UTC
  const istNowStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(referenceDate);
  const [curYear, curMonth, curDay] = istNowStr.split('-').map(Number);

  const todayMidnight = Date.UTC(curYear, curMonth - 1, curDay);
  let nextBdayMidnight = Date.UTC(curYear, parts.month - 1, parts.day);

  if (nextBdayMidnight < todayMidnight) {
    nextBdayMidnight = Date.UTC(curYear + 1, parts.month - 1, parts.day);
  }

  const daysUntil = Math.round(
    (nextBdayMidnight - todayMidnight) / (1000 * 60 * 60 * 24)
  );
  const isBirthdayToday =
    parts.month === curMonth && parts.day === curDay;

  let age = curYear - parts.year;
  if (
    curMonth < parts.month ||
    (curMonth === parts.month && curDay < parts.day)
  ) {
    age -= 1;
  }

  return {
    isBirthdayToday,
    daysUntil,
    age: age >= 0 ? age : null,
  };
}

export function getBirthdayAlerts(customers = [], withinDays = 14) {
  const today = [];
  const upcoming = [];

  for (const c of customers) {
    const status = computeBirthdayStatus(c.dob);
    if (status.daysUntil === null) continue;

    const item = {
      _id: String(c._id),
      name: c.name,
      phone: c.phone,
      dob: c.dob,
      formattedDob: formatDobDisplay(c.dob),
      age: status.age,
      daysUntil: status.daysUntil,
      isBirthdayToday: status.isBirthdayToday,
    };

    if (status.isBirthdayToday) {
      today.push(item);
    } else if (status.daysUntil > 0 && status.daysUntil <= withinDays) {
      upcoming.push(item);
    }
  }

  upcoming.sort((a, b) => a.daysUntil - b.daysUntil);
  return { today, upcoming };
}
