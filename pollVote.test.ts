import assert from 'node:assert/strict';
import test from 'node:test';
import type { PollItem } from '../types';
import { applyOptimisticPollVote } from './pollVote';

const USER = { id: 'u1', displayName: 'Алиса', avatarEmoji: '🦊' };
const OTHER = { userId: 'u2', displayName: 'Макс', avatarEmoji: '🦌' };

function makePoll(allowMultiple: boolean): PollItem {
  return {
    id: 'poll-1',
    question: 'Выбор?',
    allowMultiple,
    createdAt: '2026-11-25T10:00:00.000Z',
    options: [
      { id: 'opt-1', text: 'Первый', voters: [OTHER] },
      { id: 'opt-2', text: 'Второй', voters: [] },
    ],
  };
}

test('single-choice vote selects option, switches option, and toggles off cleanly', () => {
  const p0 = makePoll(false);
  const p1 = applyOptimisticPollVote(p0, 'opt-1', USER);
  assert.equal(p1.options[0].voters.length, 2);
  assert.equal(p1.options[1].voters.length, 0);

  // Switch to option 2
  const p2 = applyOptimisticPollVote(p1, 'opt-2', USER);
  assert.equal(p2.options[0].voters.length, 1);
  assert.equal(p2.options[1].voters.length, 1);
  assert.equal(p2.options[1].voters[0].userId, 'u1');

  // Toggle off option 2
  const p3 = applyOptimisticPollVote(p2, 'opt-2', USER);
  assert.equal(p3.options[0].voters.length, 1);
  assert.equal(p3.options[1].voters.length, 0);
});

test('multi-choice vote allows selecting multiple options and toggling independently', () => {
  const p0 = makePoll(true);
  const p1 = applyOptimisticPollVote(p0, 'opt-1', USER);
  const p2 = applyOptimisticPollVote(p1, 'opt-2', USER);
  assert.equal(p2.options[0].voters.length, 2);
  assert.equal(p2.options[1].voters.length, 1);

  const p3 = applyOptimisticPollVote(p2, 'opt-1', USER);
  assert.equal(p3.options[0].voters.length, 1);
  assert.equal(p3.options[1].voters.length, 1);
});

test('unknown optionId leaves poll unchanged', () => {
  const p0 = makePoll(false);
  const p1 = applyOptimisticPollVote(p0, 'missing', USER);
  assert.equal(p1, p0);
});
