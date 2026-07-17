const RFC3339 = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(?:Z|([+-])(\d{2}):(\d{2}))$/

export interface StrictRfc3339 {
  lexeme: string
  instantNanoseconds: bigint
}

function leapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return leapYear(year) ? 29 : 28
  return [4, 6, 9, 11].includes(month) ? 30 : 31
}

// Proleptic Gregorian days since 1970-01-01. Inputs are validated first, so
// this arithmetic never relies on Date's rollover/normalization semantics.
function daysFromCivil(year: number, month: number, day: number): number {
  const adjustedYear = year - (month <= 2 ? 1 : 0)
  const era = Math.floor(adjustedYear / 400)
  const yearOfEra = adjustedYear - era * 400
  const adjustedMonth = month + (month > 2 ? -3 : 9)
  const dayOfYear = Math.floor((153 * adjustedMonth + 2) / 5) + day - 1
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear
  return era * 146_097 + dayOfEra - 719_468
}

export function parseStrictRfc3339(value: unknown): StrictRfc3339 | null {
  if (typeof value !== 'string') return null
  const match = RFC3339.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  const second = Number(match[6])
  const fraction = match[7] ?? ''
  const offsetSign = match[8]
  const offsetHour = Number(match[9] ?? 0)
  const offsetMinute = Number(match[10] ?? 0)
  if (year < 1 || year > 9_999
    || month < 1 || month > 12
    || day < 1 || day > daysInMonth(year, month)
    || hour < 0 || hour > 23
    || minute < 0 || minute > 59
    || second < 0 || second > 59
    || offsetHour < 0 || offsetHour > 23
    || offsetMinute < 0 || offsetMinute > 59) return null

  const offset = (offsetHour * 60 + offsetMinute) * (offsetSign === '-' ? -1 : 1)
  const seconds = BigInt(daysFromCivil(year, month, day)) * 86_400n
    + BigInt(hour * 3_600 + minute * 60 + second - offset * 60)
  const nanoseconds = BigInt(fraction.padEnd(9, '0') || '0')
  return { lexeme: value, instantNanoseconds: seconds * 1_000_000_000n + nanoseconds }
}

export function compareStrictRfc3339(left: StrictRfc3339, right: StrictRfc3339): number {
  return left.instantNanoseconds < right.instantNanoseconds
    ? -1
    : left.instantNanoseconds > right.instantNanoseconds ? 1 : 0
}
