import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeUnreadNotifications,
  type NotificationSummaryPayload,
} from './notifications';

const SUMMARY: NotificationSummaryPayload = {
  polls: [
    { id: 'poll-1', createdAt: '2026-11-25T10:00:00.000Z', hasVoted: true },
    { id: 'poll-2', createdAt: '2026-11-25T10:05:00.000Z', hasVoted: false },
    { id: 'poll-3', createdAt: '2026-11-25T10:06:00.000Z', hasVoted: false },
  ],
  incomingChatMessages: [
    { id: 'm1', channel: 'to_santa', createdAt: '2026-11-25T10:01:00.000Z' },
    { id: 'm2', channel: 'to_recipient', createdAt: '2026-11-25T10:02:00.000Z' },
  ],
};

test('computes unseen poll and chat badge counts accurately', () => {
  const res = computeUnreadNotifications(
    SUMMARY,
    new Set(['poll-2']),
    new Set(['m2']),
    new Set(),
  );

  assert.deepEqual(res.unseenPollIds, ['poll-3']);
  assert.equal(res.pollsBadgeCount, 1);
  assert.deepEqual(res.unseenChatByChannel.to_santa, ['m1']);
  assert.deepEqual(res.unseenChatByChannel.to_recipient, []);
  assert.equal(res.chatBadgeCount, 1);
  assert.deepEqual(res.newlyArrivedIds, ['poll-3', 'm1']);
});

test('excludes already-notified ids from newlyArrivedIds to avoid repeat sound', () => {
  const res = computeUnreadNotifications(
    SUMMARY,
    new Set(),
    new Set(),
    new Set(['poll-2', 'poll-3', 'm1', 'm2']),
  );

  assert.equal(res.pollsBadgeCount, 2);
  assert.equal(res.chatBadgeCount, 2);
  assert.deepEqual(res.newlyArrivedIds, []);
});
