import type {
  ParticipantActivityItem,
  ParticipantStats,
  PollItem,
  WishlistPost,
} from '../types';

interface TimestampedVote {
  userId: string;
  votedAt?: string;
}

export function buildParticipantActivity(
  userId: string,
  wishlist: WishlistPost[],
  polls: PollItem[],
): {
  activity: ParticipantActivityItem[];
  stats: ParticipantStats;
  authoredPosts: WishlistPost[];
} {
  const activity: ParticipantActivityItem[] = [];
  const authoredPosts: WishlistPost[] = [];

  let likesGivenCount = 0;
  let dislikesGivenCount = 0;
  let commentsCount = 0;
  let pollVotesCount = 0;

  for (const post of wishlist) {
    if (post.authorId === userId) {
      authoredPosts.push(post);
      activity.push({
        id: `act-post-${post.id}`,
        type: 'post_created',
        timestamp: post.createdAt,
        targetTab: 'wishlist',
        targetId: post.id,
        postTitle: post.title,
        postAuthorName: post.authorName,
        postPrice: post.price,
        postImageUrl: post.imageUrl,
      });
    }

    for (const like of post.likes as TimestampedVote[]) {
      if (like.userId === userId) {
        likesGivenCount += 1;
        activity.push({
          id: `act-like-${post.id}-${userId}`,
          type: 'post_liked',
          timestamp: like.votedAt || post.updatedAt || post.createdAt,
          targetTab: 'wishlist',
          targetId: post.id,
          postTitle: post.title,
          postAuthorName: post.authorName,
          postPrice: post.price,
        });
      }
    }

    for (const dislike of post.dislikes as TimestampedVote[]) {
      if (dislike.userId === userId) {
        dislikesGivenCount += 1;
        activity.push({
          id: `act-dislike-${post.id}-${userId}`,
          type: 'post_disliked',
          timestamp: dislike.votedAt || post.updatedAt || post.createdAt,
          targetTab: 'wishlist',
          targetId: post.id,
          postTitle: post.title,
          postAuthorName: post.authorName,
          postPrice: post.price,
        });
      }
    }

    for (const comment of post.comments) {
      if (comment.authorId === userId) {
        commentsCount += 1;
        activity.push({
          id: `act-comment-${comment.id}`,
          type: 'comment_added',
          timestamp: comment.createdAt,
          targetTab: 'wishlist',
          targetId: post.id,
          postTitle: post.title,
          postAuthorName: post.authorName,
          commentText: comment.text,
        });
      }
    }
  }

  for (const poll of polls) {
    for (const opt of poll.options) {
      for (const voter of opt.voters as TimestampedVote[]) {
        if (voter.userId === userId) {
          pollVotesCount += 1;
          activity.push({
            id: `act-poll-${poll.id}-${opt.id}-${userId}`,
            type: 'poll_voted',
            timestamp: voter.votedAt || poll.createdAt,
            targetTab: 'polls',
            targetId: poll.id,
            pollQuestion: poll.question,
            pollOptionText: opt.text,
          });
        }
      }
    }
  }

  activity.sort((a, b) => {
    const diff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });

  authoredPosts.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return {
    activity,
    authoredPosts,
    stats: {
      postsCount: authoredPosts.length,
      likesGivenCount,
      dislikesGivenCount,
      commentsCount,
      pollVotesCount,
      totalActivityCount: activity.length,
    },
  };
}
