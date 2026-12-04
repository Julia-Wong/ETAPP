import { FriendSummary, NotificationItem, TransactionItem } from '../types/models';

const AVATAR_COLORS = ['#6b4eff', '#9B51E0', '#00C875', '#F5A623', '#FF4D4D', '#00A8FF'];

export const getAvatarColor = (seed: string): string => {
  if (!seed) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

export const getInitials = (name: string): string => {
  if (!name || !name.trim()) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export const generateFriendCode = (): string => {
  return (
    '#' +
    Math.floor(Math.random() * 16777215)
      .toString(16)
      .toUpperCase()
      .padStart(6, '0')
  );
};

export const normalizeFriendCodeCore = (code: string): string => {
  if (!code) return '';
  return code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
};

export const formatFriendCodeDisplay = (code: string): string => {
  const core = normalizeFriendCodeCore(code);
  return core ? `#${core}` : '';
};

export const formatCurrency = (num: number): string => {
  return `$${Math.abs(num).toFixed(2)}`;
};

export const buildTransactionsAndSummaries = (
  userId: string,
  allOtherIds: string[],
  userMap: Record<string, any>,
  validTxRows: any[],
  readNotificationIds: string[]
): {
  formattedTransactions: TransactionItem[];
  pendingRequests: TransactionItem[];
  friendSummaries: FriendSummary[];
  liveNotifications: NotificationItem[];
} => {
  const formattedTransactions: TransactionItem[] = validTxRows.map((tx: any) => {
    const isPayee = tx.payee_id === userId;
    const otherId = isPayee ? tx.payer_id : tx.payee_id;
    const friendProfile = userMap[otherId] || {
      id: otherId,
      name: 'User',
      email: '',
      code: '',
      handle: '@user',
      initials: '??',
      color: '#6b4eff',
    };

    const rawAmount = Number(tx.amount) || 0;
    const dbStatus = tx.status || 'confirmed';
    const isSettlement =
      dbStatus === 'completed' ||
      dbStatus === 'settled' ||
      tx.description === 'Settled Up 🎉';

    return {
      id: tx.id,
      payerId: tx.payer_id,
      payeeId: tx.payee_id,
      friendId: otherId,
      initials: friendProfile.initials,
      color: friendProfile.color,
      name: friendProfile.name,
      email: friendProfile.email,
      handle: friendProfile.handle,
      code: friendProfile.code,
      note: tx.description || 'Shared Expense',
      amount: `${isPayee ? '+' : '-'}$${rawAmount.toFixed(2)}`,
      status: isSettlement
        ? 'settled'
        : dbStatus === 'pending'
        ? 'pending'
        : isPayee
        ? 'owes you'
        : 'you owe',
      dbStatus,
      isSettlement,
      isPositive: isPayee,
      rawAmount,
      createdAt: tx.created_at,
    };
  });

  const pendingRequests = formattedTransactions.filter((tx) => tx.dbStatus === 'pending');

  const balancesByFriend: Record<string, number> = {};
  const latestNoteByFriend: Record<string, string> = {};
  const txHistoryByFriend: Record<string, TransactionItem[]> = {};

  allOtherIds.forEach((fid) => {
    balancesByFriend[fid] = 0;
    txHistoryByFriend[fid] = [];
  });

  formattedTransactions.forEach((tx) => {
    const fid = tx.friendId;
    if (!fid) return;

    if (!txHistoryByFriend[fid]) txHistoryByFriend[fid] = [];
    txHistoryByFriend[fid].push(tx);

    if (!latestNoteByFriend[fid]) {
      latestNoteByFriend[fid] = tx.note;
    }

    if (tx.dbStatus === 'pending') {
      return;
    }

    if (tx.isSettlement) {
      if (tx.payeeId === userId) {
        balancesByFriend[fid] = (balancesByFriend[fid] || 0) - tx.rawAmount;
      } else {
        balancesByFriend[fid] = (balancesByFriend[fid] || 0) + tx.rawAmount;
      }
    } else {
      if (tx.payeeId === userId) {
        balancesByFriend[fid] = (balancesByFriend[fid] || 0) + tx.rawAmount;
      } else {
        balancesByFriend[fid] = (balancesByFriend[fid] || 0) - tx.rawAmount;
      }
    }
  });

  const friendSummaries: FriendSummary[] = allOtherIds.map((fid) => {
    const profile = userMap[fid] || {
      id: fid,
      name: 'User',
      email: '',
      code: '',
      handle: '@user',
      initials: '??',
      color: '#6b4eff',
    };
    const net = Math.round((balancesByFriend[fid] || 0) * 100) / 100;
    const isSettled = Math.abs(net) < 0.01;
    const isPositive = net >= 0;
    const absAmount = Math.abs(net);
    const friendPendingCount = pendingRequests.filter((p) => p.friendId === fid).length;

    return {
      id: fid,
      friendId: fid,
      initials: profile.initials,
      color: profile.color,
      name: profile.name,
      email: profile.email,
      handle: profile.handle,
      code: profile.code,
      note: latestNoteByFriend[fid] || 'No transactions yet',
      netBalance: net,
      rawAmount: absAmount,
      isPositive,
      isSettled,
      amount: isSettled ? '$0.00' : `${isPositive ? '+' : '-'}$${absAmount.toFixed(2)}`,
      status: isSettled ? 'settled' : isPositive ? 'owes you' : 'you owe',
      hasBadge: friendPendingCount > 0,
      pendingCount: friendPendingCount,
      history: txHistoryByFriend[fid] || [],
    };
  });

  const liveNotifications: NotificationItem[] = formattedTransactions.slice(0, 15).map((tx) => {
    let text = '';
    let icon = 'swap-horizontal';
    let iconColor = '#6b4eff';

    if (tx.isSettlement) {
      text = `Settled up $${tx.rawAmount.toFixed(2)} with ${tx.name}`;
      icon = 'checkmark-done-circle';
      iconColor = '#00C875';
    } else if (tx.dbStatus === 'pending') {
      text = tx.isPositive
        ? `Pending request: ${tx.name} owes you $${tx.rawAmount.toFixed(2)} for "${tx.note}"`
        : `${tx.name} requested $${tx.rawAmount.toFixed(2)} for "${tx.note}"`;
      icon = 'time-outline';
      iconColor = '#F5A623';
    } else {
      text = tx.isPositive
        ? `${tx.name} confirmed owing you $${tx.rawAmount.toFixed(2)} for "${tx.note}"`
        : `Confirmed: You owe ${tx.name} $${tx.rawAmount.toFixed(2)} for "${tx.note}"`;
      icon = 'checkmark-circle';
      iconColor = '#00C875';
    }

    const dateLabel = tx.createdAt
      ? new Date(tx.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
      : 'Recent';

    return {
      id: tx.id,
      icon,
      iconColor,
      text,
      time: dateLabel,
      unread: !readNotificationIds.includes(tx.id),
    };
  });

  return {
    formattedTransactions,
    pendingRequests,
    friendSummaries,
    liveNotifications,
  };
};