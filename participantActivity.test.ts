import assert from 'node:assert/strict';
import test from 'node:test';
import type { PollItem, WishlistPost } from '../types';
import { buildParticipantActivity } from './participantActivity';

const SAMPLE_WISHLIST: WishlistPost[] = [
  {
    id: 'p1',
    authorId: 'u1',
    authorName: 'Алиса',
    authorEmoji: '🦊',
    title: 'Керамическая кружка',
    description: 'Тёплая кружка',
    price: 12000,
    articleOrUrl: '',
    imageUrl: '',
    targetNote: '',
    likes: [{ userId: 'u2', displayName: 'Макс', avatarEmoji: '🦌' }],
    dislikes: [],
    comments: [
      {
        id: 'c1',
        postId: 'p1',
        authorId: 'u2',
        authorName: 'Макс',
        authorEmoji: '🦌',
        text: 'Классная кружка!',
        createdAt: '2026-11-25T12:00:00.000Z',
      },
    ],
    createdAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-25T10:00:00.000Z',
  },
  {
    id: 'p2',
    authorId: 'u2',
    authorName: 'Макс',
    authorEmoji: '🦌',
    title: 'Настолка Бункер',
    description: 'Для компании',
    price: 8900,
    articleOrUrl: '',
    imageUrl: '',
    targetNote: '',
    likes: [],
    dislikes: [{ userId: 'u1', displayName: 'Алиса', avatarEmoji: '🦊' }],
    comments: [],
    createdAt: '2026-11-25T11:00:00.000Z',
    updatedAt: '2026-11-25T11:00:00.000Z',
  },
];

const SAMPLE_POLLS: PollItem[] = [
  {
    id: 'poll-1',
    question: 'Бюджет подарка?',
    allowMultiple: false,
    createdAt: '2026-11-25T09:00:00.000Z',
    options: [
      {
        id: 'opt-1',
        text: '5 000 – 10 000 ₸',
        voters: [{ userId: 'u2', displayName: 'Макс', avatarEmoji: '🦌' }],
      },
    ],
  },
];

test('buildParticipantActivity aggregates posts, likes, comments, and poll votes sorted newest-first', () => {
  const result = buildParticipantActivity('u2', SAMPLE_WISHLIST, SAMPLE_POLLS);

  assert.equal(result.stats.postsCount, 1);
  assert.equal(result.stats.likesGivenCount, 1);
  assert.equal(result.stats.dislikesGivenCount, 0);
  assert.equal(result.stats.commentsCount, 1);
  assert.equal(result.stats.pollVotesCount, 1);
  assert.equal(result.stats.totalActivityCount, 4);

  assert.equal(result.authoredPosts.length, 1);
  assert.equal(result.authoredPosts[0].id, 'p2');

  assert.deepEqual(
    result.activity.map((a) => a.type),
    ['comment_added', 'post_created', 'post_liked', 'poll_voted'],
  );
  assert.equal(result.activity[0].commentText, 'Классная кружка!');
  assert.equal(result.activity[3].pollOptionText, '5 000 – 10 000 ₸');
});

test('buildParticipantActivity captures dislikes and returns empty activity for new user', () => {
  const u1 = buildParticipantActivity('u1', SAMPLE_WISHLIST, SAMPLE_POLLS);
  assert.equal(u1.stats.dislikesGivenCount, 1);
  assert.equal(u1.stats.postsCount, 1);

  const empty = buildParticipantActivity('u999', SAMPLE_WISHLIST, SAMPLE_POLLS);
  assert.equal(empty.stats.totalActivityCount, 0);
  assert.deepEqual(empty.activity, []);
});
