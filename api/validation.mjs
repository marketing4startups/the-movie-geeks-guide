export const BALLOT_SIZE = 5;
export const FILM_COUNT = 100;
export const POINTS_BY_POSITION = Object.freeze([5, 4, 3, 2, 1]);

const TOKEN_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

export function normalizePicks(value) {
  if (!Array.isArray(value) || value.length !== BALLOT_SIZE) {
    throw new ValidationError(`A ballot must contain exactly ${BALLOT_SIZE} films.`);
  }

  const picks = value.map((rank) => {
    if (!Number.isInteger(rank) || rank < 1 || rank > FILM_COUNT) {
      throw new ValidationError(`Film ranks must be whole numbers from 1 to ${FILM_COUNT}.`);
    }
    return rank;
  });

  if (new Set(picks).size !== BALLOT_SIZE) {
    throw new ValidationError('A film can only appear once on a ballot.');
  }

  return picks;
}

export function normalizeToken(value) {
  if (typeof value !== 'string' || !TOKEN_PATTERN.test(value)) {
    throw new ValidationError('A valid ballot token is required.');
  }
  return value.toLowerCase();
}

export function receiptCode(id) {
  const numeric = Number(id);
  if (!Number.isSafeInteger(numeric) || numeric < 1) return 'MGG-UNKNOWN';
  return `MGG-${numeric.toString(36).toUpperCase().padStart(4, '0')}`;
}

export function publicReceipt(vote) {
  return {
    code: receiptCode(vote.id),
    createdAt: new Date(vote.createdAt).toISOString(),
    picks: Array.isArray(vote.picks) ? vote.picks : undefined,
  };
}
