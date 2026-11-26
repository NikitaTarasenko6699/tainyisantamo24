export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Validates that a pairing map is a valid Secret Santa assignment:
 * - Every participant gives to exactly one participant and receives from one.
 * - No self-assignments (A -> A).
 * - No mutual 2-cycles (A -> B and B -> A).
 */
export function validatePairings(
  participantIds: string[],
  pairings: Record<string, string>,
): ValidationResult {
  if (participantIds.length < 3) {
    return {
      valid: false,
      reason: 'Для игры без взаимных пар нужно минимум 3 участника.',
    };
  }

  const uniqueIds = new Set(participantIds);
  if (uniqueIds.size !== participantIds.length) {
    return { valid: false, reason: 'Список участников содержит дубликаты.' };
  }

  const assignedReceivers = new Set<string>();

  for (const giverId of participantIds) {
    const receiverId = pairings[giverId];
    if (!receiverId || !uniqueIds.has(receiverId)) {
      return {
        valid: false,
        reason: `У участника ${giverId} отсутствует корректный получатель.`,
      };
    }
    if (receiverId === giverId) {
      return {
        valid: false,
        reason: `Участник ${giverId} не может дарить подарок сам себе.`,
      };
    }
    if (pairings[receiverId] === giverId) {
      return {
        valid: false,
        reason: `Обнаружена взаимная пара между ${giverId} и ${receiverId}.`,
      };
    }
    if (assignedReceivers.has(receiverId)) {
      return {
        valid: false,
        reason: `Участник ${receiverId} выбран получателем более одного раза.`,
      };
    }
    assignedReceivers.add(receiverId);
  }

  if (assignedReceivers.size !== participantIds.length) {
    return { valid: false, reason: 'Не все участники получили своего Санту.' };
  }

  return { valid: true };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Generates random Secret Santa pairings for >= 3 participants with:
 * 1) No self-assignments (A -> A)
 * 2) No mutual 2-cycles (A -> B and B -> A)
 *
 * Uses uniform rejection sampling over shuffles (expected ~4.5 attempts for n >= 4)
 * with a deterministic Hamiltonian cycle fallback so it always succeeds.
 */
export function generateSecretSantaPairings(
  participantIds: string[],
  rng: () => number = Math.random,
): Record<string, string> {
  if (participantIds.length < 3) {
    throw new Error('Для жеребьёвки без взаимных пар нужно минимум 3 участника.');
  }
  const uniqueIds = Array.from(new Set(participantIds));
  if (uniqueIds.length !== participantIds.length) {
    throw new Error('Список участников содержит дубликаты.');
  }

  const maxAttempts = 500;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const receivers = shuffle(uniqueIds, rng);
    const candidate: Record<string, string> = {};
    for (let i = 0; i < uniqueIds.length; i++) {
      candidate[uniqueIds[i]] = receivers[i];
    }
    if (validatePairings(uniqueIds, candidate).valid) {
      return candidate;
    }
  }

  // Guaranteed fallback: single random Hamiltonian cycle of length n >= 3
  const cycle = shuffle(uniqueIds, rng);
  const fallback: Record<string, string> = {};
  for (let i = 0; i < cycle.length; i++) {
    fallback[cycle[i]] = cycle[(i + 1) % cycle.length];
  }
  return fallback;
}
