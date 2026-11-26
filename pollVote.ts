import type { PollItem, PublicUser } from '../types';

export function applyOptimisticPollVote(
  poll: PollItem,
  optionId: string,
  user: Pick<PublicUser, 'id' | 'displayName' | 'avatarEmoji'>,
): PollItem {
  const targetExists = poll.options.some((opt) => opt.id === optionId);
  if (!targetExists) return poll;

  const voterEntry = {
    userId: user.id,
    displayName: user.displayName,
    avatarEmoji: user.avatarEmoji,
  };

  if (!poll.allowMultiple) {
    const targetOption = poll.options.find((opt) => opt.id === optionId);
    const alreadyPicked = Boolean(
      targetOption?.voters.some((v) => v.userId === user.id),
    );

    return {
      ...poll,
      options: poll.options.map((opt) => {
        const withoutUser = opt.voters.filter((v) => v.userId !== user.id);
        if (opt.id === optionId && !alreadyPicked) {
          return {
            ...opt,
            voters: [...withoutUser, voterEntry],
          };
        }
        return {
          ...opt,
          voters: withoutUser,
        };
      }),
    };
  }

  return {
    ...poll,
    options: poll.options.map((opt) => {
      if (opt.id !== optionId) return opt;
      const alreadyPicked = opt.voters.some((v) => v.userId === user.id);
      return {
        ...opt,
        voters: alreadyPicked
          ? opt.voters.filter((v) => v.userId !== user.id)
          : [...opt.voters, voterEntry],
      };
    }),
  };
}
