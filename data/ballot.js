export const MAX_BALLOT_SIZE = 10;

export function normalizeBallot(ranks, validRanks, limit = MAX_BALLOT_SIZE) {
  if (!Array.isArray(ranks)) return [];

  const seen = new Set();
  const ballot = [];

  for (const rank of ranks) {
    if (!Number.isInteger(rank) || !validRanks.has(rank) || seen.has(rank)) continue;
    seen.add(rank);
    ballot.push(rank);
    if (ballot.length === limit) break;
  }

  return ballot;
}

export function sortFilmsByBallot(films, ballot, direction = 'asc') {
  const ballotOrder = new Map(ballot.map((rank, index) => [rank, index]));
  const rankDirection = direction === 'desc' ? -1 : 1;

  return [...films].sort((a, b) => {
    const aPosition = ballotOrder.get(a.rank);
    const bPosition = ballotOrder.get(b.rank);

    if (aPosition !== undefined || bPosition !== undefined) {
      if (aPosition === undefined) return 1;
      if (bPosition === undefined) return -1;
      return aPosition - bPosition;
    }

    return (a.rank - b.rank) * rankDirection;
  });
}
