export type PadelEvent = { team: string | null; undone: boolean | number };

export type PadelScore = {
  points: [number, number];
  pointLabels: [string, string];
  games: [number, number];
  sets: [number, number];
};

export function pointLabel(points: [number, number], team: 0 | 1) {
  const mine = points[team];
  const theirs = points[team === 0 ? 1 : 0];
  if (mine >= 3 && theirs >= 3) {
    if (mine > theirs) return "AD";
    if (mine === theirs) return "40";
    return "40";
  }
  return ["0", "15", "30", "40"][Math.min(mine, 3)];
}

export function scoreFromEvents(events: PadelEvent[]): PadelScore {
  const points: [number, number] = [0, 0];
  const games: [number, number] = [0, 0];
  const sets: [number, number] = [0, 0];
  for (const event of events) {
    if (event.team !== "a" && event.team !== "b") continue;
    if (event.undone) continue;
    const team = event.team === "a" ? 0 : 1;
    points[team] += 1;
    const other = team === 0 ? 1 : 0;
    if (points[team] >= 4 && points[team] - points[other] >= 2) {
      games[team] += 1;
      points[0] = 0;
      points[1] = 0;
      if (games[team] >= 6 && games[team] - games[other] >= 2) {
        sets[team] += 1;
        games[0] = 0;
        games[1] = 0;
      }
    }
  }
  return { points, pointLabels: [pointLabel(points, 0), pointLabel(points, 1)], games, sets };
}
