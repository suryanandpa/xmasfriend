/**
 * Server-only constrained matching engine for the single-group draw.
 *
 * Imported exclusively by `lib/server/store.ts` and executed inside route
 * handlers. This module, the organiser constraints, and the resulting mapping
 * must never be sent to the browser.
 */

export interface EngineParticipant {
  id: string;
  name: string;
}

export interface EngineConstraint {
  kind: "fixed" | "forbidden";
  giverId: string;
  recipientId: string;
}

export interface EngineValidation {
  feasible: boolean;
  reasons: string[];
}

type Adjacency = Map<string, string[]>;

const edgeKey = (giverId: string, recipientId: string) =>
  `${giverId}\u0000${recipientId}`;

const unique = (items: string[]) => Array.from(new Set(items));

function fixedMaps(participants: EngineParticipant[], constraints: EngineConstraint[]) {
  const names = new Map(participants.map((person) => [person.id, person.name]));
  const fixedByGiver = new Map<string, string>();
  const fixedByRecipient = new Map<string, string>();
  const ids = new Set(names.keys());

  for (const constraint of constraints) {
    if (constraint.kind !== "fixed") continue;
    if (!ids.has(constraint.giverId) || !ids.has(constraint.recipientId)) continue;
    if (constraint.giverId === constraint.recipientId) continue;
    if (!fixedByGiver.has(constraint.giverId)) {
      fixedByGiver.set(constraint.giverId, constraint.recipientId);
    }
    if (!fixedByRecipient.has(constraint.recipientId)) {
      fixedByRecipient.set(constraint.recipientId, constraint.giverId);
    }
  }

  return { names, ids, fixedByGiver, fixedByRecipient };
}

function localIssues(participants: EngineParticipant[], constraints: EngineConstraint[]) {
  const { names, ids } = fixedMaps(participants, constraints);
  const issues: string[] = [];
  const firstFixedRecipientForGiver = new Map<string, string>();
  const firstFixedGiverForRecipient = new Map<string, string>();
  const fixedEdges = new Set<string>();
  const forbiddenEdges = new Set<string>();

  for (const constraint of constraints) {
    const { giverId, recipientId, kind } = constraint;

    if (!ids.has(giverId) || !ids.has(recipientId)) {
      issues.push("A rule refers to someone who is no longer in this group.");
      continue;
    }

    const giver = names.get(giverId) ?? "Someone";
    const recipient = names.get(recipientId) ?? "someone";

    if (giverId === recipientId) {
      issues.push(`${giver} can’t be paired with themselves.`);
      continue;
    }

    if (kind === "fixed") {
      const existingRecipient = firstFixedRecipientForGiver.get(giverId);
      if (existingRecipient && existingRecipient !== recipientId) {
        issues.push(
          `${giver} is already fixed to give to ${names.get(existingRecipient) ?? "someone else"}, so they can’t also be fixed to give to ${recipient}.`,
        );
      } else {
        firstFixedRecipientForGiver.set(giverId, recipientId);
      }

      const existingGiver = firstFixedGiverForRecipient.get(recipientId);
      if (existingGiver && existingGiver !== giverId) {
        issues.push(
          `${recipient} is already set to receive from ${names.get(existingGiver) ?? "someone else"}, so ${giver} can’t also be fixed to give to them.`,
        );
      } else {
        firstFixedGiverForRecipient.set(recipientId, giverId);
      }

      fixedEdges.add(edgeKey(giverId, recipientId));
    } else {
      forbiddenEdges.add(edgeKey(giverId, recipientId));
    }
  }

  for (const key of fixedEdges) {
    if (!forbiddenEdges.has(key)) continue;
    const [giverId, recipientId] = key.split("\u0000");
    issues.push(
      `${names.get(giverId ?? "") ?? "Someone"} can’t be both fixed and forbidden to give to ${names.get(recipientId ?? "") ?? "the same person"}.`,
    );
  }

  return unique(issues);
}

function buildResidualGraph(
  participants: EngineParticipant[],
  constraints: EngineConstraint[],
) {
  const { fixedByGiver, fixedByRecipient } = fixedMaps(participants, constraints);
  const forbidden = new Set(
    constraints
      .filter((constraint) => constraint.kind === "forbidden")
      .map((constraint) => edgeKey(constraint.giverId, constraint.recipientId)),
  );

  const forcedGivers = new Set(fixedByGiver.keys());
  // `fixedByRecipient` maps recipient -> giver, so the claimed recipients are its keys.
  const forcedRecipients = new Set(fixedByRecipient.keys());
  const givers = participants
    .map((person) => person.id)
    .filter((id) => !forcedGivers.has(id));
  const recipients = participants
    .map((person) => person.id)
    .filter((id) => !forcedRecipients.has(id));
  const recipientSet = new Set(recipients);

  const adjacency: Adjacency = new Map();
  for (const giverId of givers) {
    adjacency.set(
      giverId,
      recipients.filter(
        (recipientId) =>
          recipientId !== giverId &&
          recipientSet.has(recipientId) &&
          !forbidden.has(edgeKey(giverId, recipientId)),
      ),
    );
  }

  return { givers, recipients, recipientSet, adjacency, fixedByGiver };
}

/** Hopcroft–Karp maximum bipartite matching over the residual problem. */
function maximumMatching(
  givers: string[],
  allowedRecipients: Set<string>,
  adjacency: Adjacency,
): Map<string, string> {
  const pairGiver = new Map<string, string>();
  const pairRecipient = new Map<string, string>();
  const distance = new Map<string, number>();

  const bfs = () => {
    const queue: string[] = [];
    let foundAugmentingPath = false;

    for (const giver of givers) {
      if (!pairGiver.has(giver)) {
        distance.set(giver, 0);
        queue.push(giver);
      } else {
        distance.delete(giver);
      }
    }

    for (let head = 0; head < queue.length; head += 1) {
      const giver = queue[head] as string;
      const currentDistance = distance.get(giver) ?? 0;
      const edges = adjacency.get(giver) ?? [];

      for (const recipient of edges) {
        if (!allowedRecipients.has(recipient)) continue;
        const matchedGiver = pairRecipient.get(recipient);
        if (matchedGiver === undefined) {
          foundAugmentingPath = true;
        } else if (!distance.has(matchedGiver)) {
          distance.set(matchedGiver, currentDistance + 1);
          queue.push(matchedGiver);
        }
      }
    }

    return foundAugmentingPath;
  };

  const dfs = (giver: string): boolean => {
    const currentDistance = distance.get(giver) ?? 0;
    const edges = adjacency.get(giver) ?? [];

    for (const recipient of edges) {
      if (!allowedRecipients.has(recipient)) continue;
      const matchedGiver = pairRecipient.get(recipient);

      if (
        matchedGiver === undefined ||
        (distance.get(matchedGiver) === currentDistance + 1 && dfs(matchedGiver))
      ) {
        pairGiver.set(giver, recipient);
        pairRecipient.set(recipient, giver);
        return true;
      }
    }

    distance.delete(giver);
    return false;
  };

  while (bfs()) {
    for (const giver of givers) {
      if (!pairGiver.has(giver)) dfs(giver);
    }
  }

  return pairGiver;
}

function maximumMatchingFor(
  givers: string[],
  allowedRecipients: Set<string>,
  adjacency: Adjacency,
): number {
  return maximumMatching(givers, allowedRecipients, adjacency).size;
}

export function validateEngineConstraints(
  participants: EngineParticipant[],
  constraints: EngineConstraint[],
): EngineValidation {
  const reasons = localIssues(participants, constraints);
  if (reasons.length > 0) return { feasible: false, reasons: unique(reasons) };

  if (participants.length < 2) {
    return {
      feasible: false,
      reasons: ["At least two people are needed before a draw can take place."],
    };
  }

  const { givers, recipients, recipientSet, adjacency, fixedByGiver } =
    buildResidualGraph(participants, constraints);
  const names = new Map(participants.map((person) => [person.id, person.name]));

  for (const giverId of givers) {
    if ((adjacency.get(giverId) ?? []).length === 0) {
      reasons.push(
        `${names.get(giverId) ?? "Someone"} has nobody left they are allowed to give to.`,
      );
    }
  }

  if (givers.length !== recipients.length) {
    reasons.push("The remaining givers and recipients can’t be paired evenly.");
  } else if (
    reasons.length === 0 &&
    maximumMatchingFor(givers, recipientSet, adjacency) !== givers.length
  ) {
    reasons.push(
      "No complete draw exists that satisfies every rule together. Try removing or changing a rule.",
    );
  }

  // Defensive: make sure fixed edges themselves are well-formed.
  for (const [giverId, recipientId] of fixedByGiver) {
    if (giverId === recipientId) reasons.push("A fixed rule pairs someone with themselves.");
  }

  return { feasible: reasons.length === 0, reasons: unique(reasons) };
}

function cryptoRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 0) return 0;
  if (typeof crypto === "undefined" || !crypto.getRandomValues) {
    return Math.floor(Math.random() * maxExclusive);
  }

  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0] ?? 0;
  } while (value >= limit);

  return value % maxExclusive;
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = cryptoRandomInt(index + 1);
    const current = copy[index] as T;
    copy[index] = copy[swapIndex] as T;
    copy[swapIndex] = current;
  }
  return copy;
}

/**
 * Builds a constraint-respecting perfect matching in polynomial time:
 * repeatedly commit a random edge only if the remaining graph still has a
 * perfect matching. Existence is checked first with Hopcroft–Karp.
 */
export function generateEngineAssignment(
  participants: EngineParticipant[],
  constraints: EngineConstraint[],
): Map<string, string> {
  const validation = validateEngineConstraints(participants, constraints);
  if (!validation.feasible) {
    throw new Error("Cannot generate a draw from infeasible constraints.");
  }

  const { givers, recipientSet, adjacency, fixedByGiver } = buildResidualGraph(
    participants,
    constraints,
  );
  const result = new Map<string, string>(fixedByGiver);
  const remainingRecipients = new Set(recipientSet);
  const remainingGivers = new Set(givers);

  for (const giver of shuffled(givers)) {
    const candidates = shuffled(
      (adjacency.get(giver) ?? []).filter((recipient) =>
        remainingRecipients.has(recipient),
      ),
    );

    let selected: string | null = null;

    for (const candidate of candidates) {
      remainingGivers.delete(giver);
      remainingRecipients.delete(candidate);

      const stillPossible =
        remainingGivers.size === remainingRecipients.size &&
        maximumMatchingFor([...remainingGivers], remainingRecipients, adjacency) ===
          remainingGivers.size;

      if (stillPossible) {
        selected = candidate;
        break;
      }

      remainingGivers.add(giver);
      remainingRecipients.add(candidate);
    }

    if (selected === null) {
      throw new Error("Draw construction failed unexpectedly.");
    }

    result.set(giver, selected);
  }

  return result;
}
