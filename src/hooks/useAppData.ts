import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import {
    confirmTransactionById,
    deleteTransactionById,
    ensureAndFetchUserProfile,
    fetchUserAppData,
} from '../services/api';
import { supabase } from '../services/supabase';
import { FriendSummary, NotificationItem, TransactionItem, UserProfile } from '../types/models';

export function useAppData() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<UserProfile>({
    id: '',
    name: '',
    email: '',
    friend_code: '',
  });
  const [initialLoading, setInitialLoading] = useState(true);
  const [needsProfile, setNeedsProfile] = useState(false);

  const isInSignupFlowRef = useRef(false);

  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [pendingRequests, setPendingRequests] = useState<TransactionItem[]>([]);
  const [friendSummaries, setFriendSummaries] = useState<FriendSummary[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);

  const loadAppData = useCallback(
    async (userId: string) => {
      if (!userId) return;
      const result = await fetchUserAppData(userId, readNotificationIds);
      setTransactions(result.formattedTransactions);
      setPendingRequests(result.pendingRequests);
      setFriendSummaries(result.friendSummaries);
      setFriends(result.friendSummaries);
      setNotifications(result.liveNotifications);
    },
    [readNotificationIds]
  );

  useEffect(() => {
    let active = true;

    const checkSession = async (isInitialBoot = false) => {
      if (isInSignupFlowRef.current && !isInitialBoot) {
        return;
      }

      if (isInitialBoot) {
        setInitialLoading(true);
      }

      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (!active) return;

        if (sessionError || !session?.user) {
          setIsAuthenticated(false);
          setNeedsProfile(false);
          return;
        }

        const authUser = session.user;
        const resolvedProfile = await ensureAndFetchUserProfile(authUser);

        if (!active) return;

        if (!resolvedProfile) {
          setIsAuthenticated(false);
          setNeedsProfile(true);
        } else {
          setUser(resolvedProfile);
          setNeedsProfile(false);
          setIsAuthenticated(true);
          await loadAppData(authUser.id);
        }
      } finally {
        if (active && isInitialBoot) {
          setInitialLoading(false);
        }
      }
    };

    checkSession(true);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setIsAuthenticated(false);
        setUser({ id: '', name: '', email: '', friend_code: '' });
        setTransactions([]);
        setFriends([]);
        setFriendSummaries([]);
        return;
      }
      setTimeout(() => {
        if (active && !isInSignupFlowRef.current) {
          checkSession(false);
        }
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadAppData]);

  const handleRefreshData = async () => {
    if (user.id) {
      await loadAppData(user.id);
    }
  };

  const handleAcceptPending = async (txId: string) => {
    const { error } = await confirmTransactionById(txId);
    if (error) {
      Alert.alert('Error', 'Could not confirm request: ' + error.message);
      return;
    }
    await handleRefreshData();
  };

  const handleDeclinePending = async (txId: string) => {
    const { error } = await deleteTransactionById(txId);
    if (error) {
      Alert.alert('Error', 'Could not decline request: ' + error.message);
      return;
    }
    await handleRefreshData();
  };

  const handleMarkNotificationsRead = (updated: NotificationItem[]) => {
    setNotifications(updated);
    const readIds = updated.filter((n) => !n.unread).map((n) => n.id);
    setReadNotificationIds((prev) => Array.from(new Set([...prev, ...readIds])));
  };

  const handleLoginSuccess = async (userData: UserProfile) => {
    isInSignupFlowRef.current = false;
    setUser(userData);
    setNeedsProfile(false);
    setIsAuthenticated(true);
    if (userData?.id) {
      await loadAppData(userData.id);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsAuthenticated(false);
    setUser({ id: '', name: '', email: '', friend_code: '' });
    setTransactions([]);
    setFriends([]);
    setFriendSummaries([]);
  };

  const setSignupFlowActive = (inFlow: boolean) => {
    isInSignupFlowRef.current = inFlow;
  };

  return {
    isAuthenticated,
    user,
    initialLoading,
    needsProfile,
    friends,
    transactions,
    pendingRequests,
    friendSummaries,
    notifications,
    unreadCount: notifications.filter((n) => n.unread).length,
    handleRefreshData,
    handleAcceptPending,
    handleDeclinePending,
    handleMarkNotificationsRead,
    handleLoginSuccess,
    handleLogout,
    setSignupFlowActive,
  };
}