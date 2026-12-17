export interface Activity {
  id: string;
  label: string;
  owner: string;
  days: number;
  after: readonly string[];
}

export interface Mitigation {
  id: string;
  label: string;
  owner: string;
  cost: number;
  qualified: boolean;
  durations: Readonly<Record<string, number>>;
}

export interface Scenario {
  id: string;
  label: string;
  cause: string;
  owner: string;
  durations: Readonly<Record<string, number>>;
  mitigations: readonly Mitigation[];
}

export interface Plan {
  start: string;
  holidays: readonly string[];
  activities: readonly Activity[];
  budget: number;
  committedDay: number;
}

export interface ScheduledActivity extends Activity {
  earlyStart: number;
  earlyFinish: number;
  slack: number;
}

function checkDurations(values: Readonly<Record<string, number>>, activities: readonly Activity[]) {
  const activityIds = new Set(activities.map(activity => activity.id));
  for (const [id, days] of Object.entries(values)) {
    if (!activityIds.has(id) || !Number.isInteger(days) || days < 0) {
      throw new Error('Invalid duration or activity reference at ' + id);
    }
  }
}

export function schedule(activities: readonly Activity[], durations: Readonly<Record<string, number>> = {}) {
  checkDurations(durations, activities);
  const byId = new Map(activities.map(activity => [activity.id, activity]));
  if (byId.size !== activities.length || byId.size === 0) throw new Error('Activity IDs must be unique');
  const ordered = new Map<string, ScheduledActivity>();
  const visiting = new Set<string>();
  const successors = new Map(activities.map(activity => [activity.id, [] as string[]]));

  function visit(id: string): ScheduledActivity {
    const finished = ordered.get(id);
    if (finished) return finished;
    if (visiting.has(id)) throw new Error('Circular dependency at ' + id);
    const activity = byId.get(id);
    if (!activity) throw new Error('Unknown dependency ' + id);
    const days = durations[id] ?? activity.days;
    if (!Number.isInteger(days) || days < 0) throw new Error('Invalid duration at ' + id);

    visiting.add(id);
    const earliest = activity.after.map(parent => {
      const predecessor = visit(parent);
      successors.get(parent)!.push(id);
      return predecessor.earlyFinish;
    });
    const earlyStart = Math.max(0, ...earliest);
    const row = { ...activity, days, earlyStart, earlyFinish: earlyStart + days, slack: 0 };
    visiting.delete(id);
    ordered.set(id, row);
    return row;
  }

  activities.forEach(activity => visit(activity.id));
  const rows = [...ordered.values()];
  const ready = Math.max(...rows.map(row => row.earlyFinish));
  for (const row of [...rows].reverse()) {
    const downstream = successors.get(row.id)!.map(id => {
      const next = ordered.get(id)!;
      return next.earlyStart + next.slack;
    });
    const latestFinish = Math.min(ready, ...downstream);
    row.slack = latestFinish - row.earlyFinish;
  }

  return { ready, rows, critical: rows.filter(row => row.slack === 0).map(row => row.id) };
}

export function workingDate(start: string, days: number, holidays: readonly string[]) {
  const date = new Date(start + 'T00:00:00Z');
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== start
    || !Number.isInteger(days) || days < 0) throw new Error('Invalid working calendar');
  const valid = () => date.getUTCDay() >= 1 && date.getUTCDay() <= 5
    && !holidays.includes(date.toISOString().slice(0, 10));
  if (!valid()) throw new Error('Plan must start on a working day');
  for (let elapsed = 0; elapsed < days;) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (valid()) elapsed += 1;
  }
  return date.toISOString().slice(0, 10);
}

export function forecast(plan: Plan, scenario: Scenario) {
  const current = schedule(plan.activities, scenario.durations);
  const candidates = scenario.mitigations.map(option => {
    const proposed = schedule(plan.activities, { ...scenario.durations, ...option.durations });
    const daysRecovered = current.ready - proposed.ready;
    const reason = !option.qualified ? 'Qualification required'
      : option.cost > plan.budget ? 'Above delegated approval limit'
      : daysRecovered <= 0 ? 'Leaves the readiness date unchanged'
      : '';
    return { ...option, proposed, daysRecovered, eligible: !reason, reason };
  });
  const viable = candidates.filter(option => option.eligible);
  const feasible = viable.filter(option => option.proposed.ready <= plan.committedDay);
  const recommended = feasible.sort((a, b) => a.cost - b.cost || b.daysRecovered - a.daysRecovered)[0]
    ?? viable.sort((a, b) => b.daysRecovered - a.daysRecovered || a.cost - b.cost)[0];
  return {
    current,
    candidates,
    recommended,
    slip: Math.max(0, current.ready - plan.committedDay),
    residual: Math.max(0, (recommended?.proposed.ready ?? current.ready) - plan.committedDay),
  };
}
