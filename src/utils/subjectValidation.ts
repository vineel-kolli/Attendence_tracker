const MIN_SUBJECT_LENGTH = 2;
const MAX_SUBJECT_LENGTH = 50;

// These represent empty or non-class timetable cells.
// Activities such as Counselling, Sports and Library are valid.
const EMPTY_CELL_TERMS = new Set([
  'free',
  'break',
  'lunch',
  'recess',
  'interval',
  'empty',
  'nil',
  'na',
  'n/a',
  '-',
  '--',
  '---',
  'holiday',
  'off',
  'none',
  'vacant',
]);

export function validateSubjectName(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .slice(0, MAX_SUBJECT_LENGTH);
}

export function isValidSubjectName(name: string): boolean {
  const cleaned = validateSubjectName(name);

  return (
    cleaned.length >= MIN_SUBJECT_LENGTH &&
    cleaned.length <= MAX_SUBJECT_LENGTH &&
    !EMPTY_CELL_TERMS.has(cleaned.toLowerCase())
  );
}
