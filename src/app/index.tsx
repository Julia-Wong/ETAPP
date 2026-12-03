import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AuthScreen from '../screens/AuthScreen';
import FriendsScreen from '../screens/FriendsScreen';
import HistoryScreen from '../screens/HistoryScreen';
import HomeScreen from '../screens/HomeScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SendScreen from '../screens/SendScreen';
import { supabase } from '../services/supabase';

const AVATAR_COLORS = ['#6b4eff', '#9B51E0', '#00C875', '#F5A623', '#FF4D4D', '#00A8FF'];

const getAvatarColor = (seed: string) => {
  if (!seed) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

const getInitials = (name: string) => {
  if (!name || !name.trim()) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export const generateFriendCode = () => {
  return '#' + Math.floor(Math.random() * 16777215).toString(16).toUpperCase().padStart(6, '0');
};

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<{ id: string; name: string; email: string; friend_code: string }>({
    id: '',
    name: '',
    email: '',
    friend_code: '',
  });
  const [initialLoading, setInitialLoading] = useState(true);
  const [needsProfile, setNeedsProfile] = useState(false);

  // Prevents onAuthStateChange from interrupting the multi-step signup/welcome flow in AuthScreen
  const isInSignupFlowRef = useRef(false);

  const [friends, setFriends] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [friendSummaries, setFriendSummaries] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);

  const [activeTab, setActiveTab] = useState('Home');
  const [sendParams, setSendParams] = useState<'they' | 'i'>('they');
  const [historyFriend, setHistoryFriend] = useState<any>(null);

  const ensureAndFetchUserProfile = useCallback(async (authUser: any) => {
    if (!authUser?.id) return null;

    const { data: existingProfile, error: selectError } = await supabase
      .from('users')
      .select('id, name, email, friend_code')
      .eq('id', authUser.id)
      .maybeSingle();

    if (selectError) {
      console.log('Error querying user profile:', selectError.message);
    }

    if (existingProfile) {
      let code = existingProfile.friend_code;
      if (!code) {
        code = authUser.user_metadata?.friend_code || generateFriendCode();
        await supabase.from('users').update({ friend_code: code }).eq('id', authUser.id);
      }
      return {
        id: existingProfile.id,
        name: existingProfile.name,
        email: existingProfile.email || authUser.email || '',
        friend_code: code,
      };
    }

    // Auto-heal: If user exists in auth.users and has metadata (or email), create the public.users row
    const metaName = authUser.user_metadata?.name?.trim();
    const fallbackName = metaName || (authUser.email ? authUser.email.split('@')[0] : '');

    if (!fallbackName) {
      return null;
    }

    const code = authUser.user_metadata?.friend_code || generateFriendCode();
    const newProfile = {
      id: authUser.id,
      name: fallbackName,
      email: authUser.email || '',
      friend_code: code,
    };

    const { error: upsertError } = await supabase
      .from('users')
      .upsert([newProfile], { onConflict: 'id' });

    if (upsertError) {
      console.log('Auto-heal profile upsert error:', upsertError.message);
      return newProfile;
    }

    return newProfile;
  }, []);

  const loadAppData = useCallback(async (userId: string) => {
    if (!userId) return;

    // 1. Fetch friendships in both directions
    const { data: friendshipRows, error: friendsErr } = await supabase
      .from('friendships')
      .select('user_id, friend_id')
      .or(`user_id.eq.${userId},friend_id.eq.${userId}`);

    if (friendsErr) {
      console.log('Error loading friendships:', friendsErr.message);
    }

    const friendIdSet = new Set<string>();
    if (friendshipRows) {
      friendshipRows.forEach((row: any) => {
        if (row.user_id && row.user_id !== userId) friendIdSet.add(row.user_id);
        if (row.friend_id && row.friend_id !== userId) friendIdSet.add(row.friend_id);
      });
    }

    // 2. Fetch all transactions involving the current user
    const { data: txRows, error: txErr } = await supabase
      .from('transactions')
      .select('*')
      .or(`payer_id.eq.${userId},payee_id.eq.${userId}`)
      .order('created_at', { ascending: false });

    if (txErr) {
      console.log('Error loading transactions:', txErr.message);
    }

    const validTxRows = (txRows || []).filter((tx: any) => tx.status !== 'declined');

    validTxRows.forEach((tx: any) => {
      const otherId = tx.payer_id === userId ? tx.payee_id : tx.payer_id;
      if (otherId && otherId !== userId) friendIdSet.add(otherId);
    });

    // 3. Fetch user profiles for all connected friends/counterparties
    const allOtherIds = Array.from(friendIdSet);
    const userMap: Record<string, any> = {};

    if (allOtherIds.length > 0) {
      const { data: userProfiles, error: profilesErr } = await supabase
        .from('users')
        .select('id, name, email, friend_code')
        .in('id', allOtherIds);

      if (profilesErr) {
        console.log('Error loading friend profiles:', profilesErr.message);
      }

      if (userProfiles) {
        userProfiles.forEach((u: any) => {
          userMap[u.id] = {
            id: u.id,
            name: u.name || 'User',
            email: u.email || '',
            code: u.friend_code || '',
            handle: u.email ? `@${u.email.split('@')[0]}` : (u.friend_code || '@user'),
            initials: getInitials(u.name || 'User'),
            color: getAvatarColor(u.id || u.name),
          };
        });
      }
    }

    // 4. Format all transactions with live friend profiles
    const formattedTransactions = validTxRows.map((tx: any) => {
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

    setTransactions(formattedTransactions);

    // 5. Filter pending requests
    const currentPending = formattedTransactions.filter((tx: any) => tx.dbStatus === 'pending');
    setPendingRequests(currentPending);

    // 6. Compute per-friend running balance across confirmed & completed transactions
    const balancesByFriend: Record<string, number> = {};
    const latestNoteByFriend: Record<string, string> = {};
    const txHistoryByFriend: Record<string, any[]> = {};

    allOtherIds.forEach((fid) => {
      balancesByFriend[fid] = 0;
      txHistoryByFriend[fid] = [];
    });

    formattedTransactions.forEach((tx: any) => {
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

    const summaries = allOtherIds.map((fid) => {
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
      const friendPendingCount = currentPending.filter((p: any) => p.friendId === fid).length;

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

    setFriendSummaries(summaries);
    setFriends(summaries);

    // 7. Build real-time notifications from live transactions
    const liveNotifications = formattedTransactions.slice(0, 15).map((tx: any) => {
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

    setNotifications(liveNotifications);
  }, [readNotificationIds]);

  useEffect(() => {
    let active = true;

    const checkSession = async (isInitialBoot = false) => {
      // Do not interrupt AuthScreen while user is in the middle of signup / welcome screen
      if (isInSignupFlowRef.current && !isInitialBoot) {
        return;
      }

      if (isInitialBoot) {
        setInitialLoading(true);
      }

      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();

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

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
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
  }, [ensureAndFetchUserProfile, loadAppData]);

  const handleRefreshData = async () => {
    if (user.id) {
      await loadAppData(user.id);
    }
  };

  const handleAcceptPending = async (txId: string) => {
    const { error } = await supabase
      .from('transactions')
      .update({ status: 'confirmed' })
      .eq('id', txId);

    if (error) {
      Alert.alert('Error', 'Could not confirm request: ' + error.message);
      return;
    }

    await handleRefreshData();
  };

  const handleDeclinePending = async (txId: string) => {
    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', txId);

    if (error) {
      Alert.alert('Error', 'Could not decline request: ' + error.message);
      return;
    }

    await handleRefreshData();
  };

  const handleMarkNotificationsRead = (updated: any[]) => {
    setNotifications(updated);
    const readIds = updated.filter((n) => !n.unread).map((n) => n.id);
    setReadNotificationIds((prev) => Array.from(new Set([...prev, ...readIds])));
  };

  const unreadCount = notifications.filter((n) => n.unread).length;

  const navigateToTab = (tab: string, params?: any) => {
    if (params?.whoOwes) setSendParams(params.whoOwes);
    if (params?.friend) {
      const matchingSummary = friendSummaries.find(
        (f) => f.friendId === params.friend.id || f.friendId === params.friend.friendId
      );
      setHistoryFriend(matchingSummary || params.friend);
    } else if (tab === 'History') {
      setHistoryFriend(null);
    }
    setActiveTab(tab);
  };

  if (initialLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6b4eff" />
        <Text style={styles.loadingText}>Loading your account...</Text>
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return (
      <AuthScreen
        startOnCompleteProfile={needsProfile}
        onSignupFlowChange={(inFlow: boolean) => {
          isInSignupFlowRef.current = inFlow;
        }}
        onLogin={async (userData: any) => {
          isInSignupFlowRef.current = false;
          setUser(userData);
          setNeedsProfile(false);
          setIsAuthenticated(true);
          if (userData?.id) {
            await loadAppData(userData.id);
          }
        }}
      />
    );
  }

  const renderScreen = () => {
    switch (activeTab) {
      case 'Home':
        return (
          <HomeScreen
            onNavigate={navigateToTab}
            user={user}
            pendingRequests={pendingRequests}
            onAcceptPending={handleAcceptPending}
            onDeclinePending={handleDeclinePending}
            transactions={transactions}
            friendSummaries={friendSummaries}
            unreadCount={unreadCount}
          />
        );
      case 'Notifications':
        return (
          <NotificationsScreen
            onBack={() => setActiveTab('Home')}
            notifications={notifications}
            setNotifications={handleMarkNotificationsRead}
          />
        );
      case 'History':
        return (
          <HistoryScreen
            initialFriend={historyFriend}
            onBack={() => setHistoryFriend(null)}
            friendSummaries={friendSummaries}
            transactions={transactions}
            onRefresh={handleRefreshData}
            onAcceptPending={handleAcceptPending}
            onDeclinePending={handleDeclinePending}
          />
        );
      case 'Send':
        return (
          <SendScreen
            initialWhoOwes={sendParams}
            user={user}
            friends={friends}
            onTransactionAdded={handleRefreshData}
            onNavigate={navigateToTab}
          />
        );
      case 'Friends':
        return (
          <FriendsScreen
            onNavigate={navigateToTab}
            user={user}
            friends={friendSummaries}
            onFriendsUpdated={handleRefreshData}
          />
        );
      case 'Profile':
        return (
          <ProfileScreen
            user={user}
            friendsCount={friendSummaries.length}
            transactionsCount={transactions.length}
            onLogout={async () => {
              await supabase.auth.signOut();
              setIsAuthenticated(false);
              setUser({ id: '', name: '', email: '', friend_code: '' });
              setTransactions([]);
              setFriends([]);
              setFriendSummaries([]);
            }}
          />
        );
      default:
        return (
          <HomeScreen
            onNavigate={navigateToTab}
            user={user}
            pendingRequests={pendingRequests}
            onAcceptPending={handleAcceptPending}
            onDeclinePending={handleDeclinePending}
            transactions={transactions}
            friendSummaries={friendSummaries}
            unreadCount={unreadCount}
          />
        );
    }
  };

  const tabs = [
    { name: 'Home', icon: 'home-outline' },
    { name: 'History', icon: 'time-outline' },
    { name: 'Send', icon: 'swap-vertical', isCenter: true },
    { name: 'Friends', icon: 'people-outline' },
    { name: 'Profile', icon: 'person-outline' },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>{renderScreen()}</View>
      {activeTab !== 'Notifications' && (
        <View style={styles.tabBar}>
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab.name}
              style={styles.tabItem}
              onPress={() => navigateToTab(tab.name)}
              activeOpacity={0.7}
            >
              {tab.isCenter ? (
                <View style={styles.centerButton}>
                  <Ionicons name={tab.icon as any} size={28} color="white" />
                </View>
              ) : (
                <View style={styles.regularTab}>
                  <Ionicons
                    name={tab.icon as any}
                    size={24}
                    color={activeTab === tab.name ? '#6b4eff' : '#999'}
                  />
                  <Text style={[styles.tabText, { color: activeTab === tab.name ? '#6b4eff' : '#999' }]}>
                    {tab.name}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fc' },
  loadingContainer: { flex: 1, backgroundColor: '#f8f9fc', justifyContent: 'center', alignItems: 'center' },
  loadingText: { textAlign: 'center', marginTop: 12, color: '#666', fontSize: 15 },
  content: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'white',
    paddingBottom: Platform.OS === 'ios' ? 20 : 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  regularTab: { alignItems: 'center' },
  tabText: { fontSize: 10, marginTop: 4, fontWeight: '500' },
  centerButton: {
    width: 56,
    height: 56,
    backgroundColor: '#6b4eff',
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -30,
    shadowColor: '#6b4eff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
  },
});