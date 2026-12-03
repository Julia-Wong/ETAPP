export interface UserProfile {
  id: string;
  name: string;
  email: string;
  friend_code: string;
}

export interface TransactionItem {
  id: string;
  payerId: string;
  payeeId: string;
  friendId: string;
  initials: string;
  color: string;
  name: string;
  email: string;
  handle: string;
  code: string;
  note: string;
  amount: string;
  status: string;
  dbStatus: string;
  isSettlement: boolean;
  isPositive: boolean;
  rawAmount: number;
  createdAt?: string;
}

export interface FriendSummary {
  id: string;
  friendId: string;
  initials: string;
  color: string;
  name: string;
  email: string;
  handle: string;
  code: string;
  note: string;
  netBalance: number;
  rawAmount: number;
  isPositive: boolean;
  isSettled: boolean;
  amount: string;
  status: string;
  hasBadge: boolean;
  pendingCount: number;
  history: TransactionItem[];
}

export interface NotificationItem {
  id: string;
  icon: string;
  iconColor: string;
  text: string;
  time: string;
  unread: boolean;
}