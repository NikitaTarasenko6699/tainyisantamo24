export interface NotificationSummaryPayload {
  polls: Array<{
    id: string;
    createdAt: string;
    hasVoted: boolean;
  }>;
  incomingChatMessages: Array<{
    id: string;
    channel: 'to_recipient' | 'to_santa';
    createdAt: string;
  }>;
}

export interface UnreadComputationResult {
  unseenPollIds: string[];
  unseenChatByChannel: {
    to_recipient: string[];
    to_santa: string[];
  };
  pollsBadgeCount: number;
  chatBadgeCount: number;
  newlyArrivedIds: string[];
}

export function computeUnreadNotifications(
  summary: NotificationSummaryPayload,
  seenPollIds: ReadonlySet<string>,
  seenChatIds: ReadonlySet<string>,
  alreadyNotifiedIds: ReadonlySet<string>,
): UnreadComputationResult {
  const unseenPollIds = summary.polls
    .filter((p) => !p.hasVoted && !seenPollIds.has(p.id))
    .map((p) => p.id);

  const unseenToRecipient: string[] = [];
  const unseenToSanta: string[] = [];

  for (const msg of summary.incomingChatMessages) {
    if (!seenChatIds.has(msg.id)) {
      if (msg.channel === 'to_recipient') {
        unseenToRecipient.push(msg.id);
      } else {
        unseenToSanta.push(msg.id);
      }
    }
  }

  const allUnseenIds = [
    ...unseenPollIds,
    ...unseenToRecipient,
    ...unseenToSanta,
  ];
  const newlyArrivedIds = allUnseenIds.filter((id) => !alreadyNotifiedIds.has(id));

  return {
    unseenPollIds,
    unseenChatByChannel: {
      to_recipient: unseenToRecipient,
      to_santa: unseenToSanta,
    },
    pollsBadgeCount: unseenPollIds.length,
    chatBadgeCount: unseenToRecipient.length + unseenToSanta.length,
    newlyArrivedIds,
  };
}
