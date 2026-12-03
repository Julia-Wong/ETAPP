import { useState } from 'react';
import { ActivityIndicator, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import BottomTabBar from '../components/BottomTabBar';
import { useAppData } from '../hooks/useAppData';
import AuthScreen from '../screens/AuthScreen';
import FriendsScreen from '../screens/FriendsScreen';
import HistoryScreen from '../screens/HistoryScreen';
import HomeScreen from '../screens/HomeScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SendScreen from '../screens/SendScreen';
import { FriendSummary } from '../types/models';

export default function App() {
  const {
    isAuthenticated,
    user,
    initialLoading,
    needsProfile,
    friends,
    transactions,
    pendingRequests,
    friendSummaries,
    notifications,
    unreadCount,
    handleRefreshData,
    handleAcceptPending,
    handleDeclinePending,
    handleMarkNotificationsRead,
    handleLoginSuccess,
    handleLogout,
    setSignupFlowActive,
  } = useAppData();

  const [activeTab, setActiveTab] = useState('Home');
  const [sendParams, setSendParams] = useState<'they' | 'i'>('they');
  const [historyFriend, setHistoryFriend] = useState<FriendSummary | null>(null);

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
        onSignupFlowChange={setSignupFlowActive}
        onLogin={handleLoginSuccess}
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
            onLogout={handleLogout}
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

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>{renderScreen()}</View>
      {activeTab !== 'Notifications' && (
        <BottomTabBar activeTab={activeTab} onSelectTab={(tab) => navigateToTab(tab)} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fc' },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#f8f9fc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: { textAlign: 'center', marginTop: 12, color: '#666', fontSize: 15 },
  content: { flex: 1 },
});