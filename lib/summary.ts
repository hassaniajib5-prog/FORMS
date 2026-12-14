export type Summary = {
  total: number;
  submitted: number;
  pending: number;
  completed: number;
  draft: number;
  completionPercent: number;
  allFieldsPercent: number;
};

export const EMPTY_SUMMARY: Summary = {
  total: 0,
  submitted: 0,
  pending: 0,
  completed: 0,
  draft: 0,
  completionPercent: 0,
  allFieldsPercent: 0,
};
