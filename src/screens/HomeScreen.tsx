import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function HomeScreen({
  onNavigate,
  user,
  pendingRequests = [],
  onAcceptPending,
  onDeclinePending,
  transactions = [],
  friendSummaries = [],
  unreadCount = 0,
}: any) {
  const [selectedPending, setSelectedPending] = useState<any>(null);
  const firstName = user?.name?.trim()?.split(' ')[0] || 'there';

  let youAreOwed = 0;
  let youOwe = 0;

  friendSummaries.forEach((friend: any) => {
    if (!friend.isSettled) {
      if (friend.netBalance > 0) {
        youAreOwed += friend.netBalance;
      } else if (friend.netBalance < 0) {
        youOwe += Math.abs(friend.netBalance);
      }
    }
  });

  const netBalance = youAreOwed - youOwe;
  const isNetPositive = netBalance >= 0;
  const formatMoney = (num: number) => `$${Math.abs(num).toFixed(2)}`;

  return (
    <>
      <ScrollView style={styles.container} bounces={false} showsVerticalScrollIndicator={false}>
        <View style={styles.headerBackground}>
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.greeting}>Welcome back,</Text>
              <Text style={styles.name}>{firstName} 👋</Text>
            </View>
            <TouchableOpacity
              style={styles.notificationBtn}
              onPress={() => onNavigate('Notifications')}
            >
              <Ionicons name="notifications-outline" size={24} color="white" />
              {unreadCount > 0 ? (
                <View style={styles.notificationBadge}>
                  <Text style={styles.badgeText}>{unreadCount}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
          </View>

          <View style={styles.balanceCard}>
            <Text style={styles.balanceTitle}>NET BALANCE</Text>
            <Text style={styles.balanceAmount}>
              {Math.abs(netBalance) < 0.01 ? '$0.00' : `${isNetPositive ? '+' : '-'}${formatMoney(netBalance)}`}
            </Text>
            <View style={styles.splitBalances}>
              <View style={styles.splitBox}>
                <Text style={styles.splitLabel}>You are owed</Text>
                <Text style={styles.owedAmount}>{formatMoney(youAreOwed)}</Text>
              </View>
              <View style={styles.splitBox}>
                <Text style={styles.splitLabel}>You owe</Text>
                <Text style={styles.oweAmount}>{formatMoney(youOwe)}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.mainContent}>
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.actionItem}
              onPress={() => onNavigate('Send', { whoOwes: 'i' })}
            >
              <View style={[styles.actionIconBg, { backgroundColor: '#F0EFFF' }]}>
                <Ionicons name="trending-up" size={24} color="#6b4eff" />
              </View>
              <Text style={styles.actionText}>Log Debt</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionItem}
              onPress={() => onNavigate('Send', { whoOwes: 'they' })}
            >
              <View style={[styles.actionIconBg, { backgroundColor: '#EFFFF4' }]}>
                <Ionicons name="trending-down" size={24} color="#28a745" />
              </View>
              <Text style={styles.actionText}>Request</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionItem} onPress={() => onNavigate('History')}>
              <View style={[styles.actionIconBg, { backgroundColor: '#FFF6E5' }]}>
                <Ionicons name="time-outline" size={24} color="#F5A623" />
              </View>
              <Text style={styles.actionText}>History</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionItem} onPress={() => onNavigate('Friends')}>
              <View style={[styles.actionIconBg, { backgroundColor: '#FFEBEB' }]}>
                <Ionicons name="compass-outline" size={24} color="#dc3545" />
              </View>
              <Text style={styles.actionText}>Friends</Text>
            </TouchableOpacity>
          </View>

          {pendingRequests.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>Needs Confirmation ({pendingRequests.length})</Text>
              {pendingRequests.map((req: any) => (
                <TouchableOpacity
                  key={req.id}
                  style={styles.responseCard}
                  onPress={() => setSelectedPending(req)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.avatar, { backgroundColor: req.color }]}>
                    <Text style={styles.avatarText}>{req.initials}</Text>
                  </View>
                  <View style={styles.responseDetails}>
                    <Text style={styles.responseMainText}>
                      <Text style={styles.boldText}>{req.name} </Text>
                      {req.isPositive ? 'owes you' : 'says you owe them'}
                    </Text>
                    <Text
                      style={[
                        styles.responseAmount,
                        { color: req.isPositive ? '#28a745' : '#dc3545' },
                      ]}
                    >
                      ${req.rawAmount.toFixed(2)}
                    </Text>
                    <Text style={styles.responseNote}>"{req.note}"</Text>
                  </View>
                  <View style={styles.responseActions}>
                    <TouchableOpacity
                      style={styles.rejectBtn}
                      onPress={() => onDeclinePending && onDeclinePending(req.id)}
                    >
                      <Ionicons name="close" size={20} color="#dc3545" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.acceptBtn}
                      onPress={() => onAcceptPending && onAcceptPending(req.id)}
                    >
                      <Ionicons name="checkmark" size={20} color="#28a745" />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              ))}
            </>
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Friends</Text>
            <TouchableOpacity onPress={() => onNavigate('Friends')}>
              <Text style={styles.seeAllText}>See all</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.friendList}>
            {friendSummaries.length === 0 ? (
              <View style={{ padding: 20, alignItems: 'center' }}>
                <Text style={{ color: '#999', fontSize: 15 }}>
                  No friends yet. Add some to get started!
                </Text>
              </View>
            ) : (
              friendSummaries.slice(0, 4).map((friend: any) => (
                <TouchableOpacity
                  key={friend.id}
                  style={styles.friendItem}
                  onPress={() => onNavigate('History', { friend })}
                >
                  <View style={[styles.avatar, { backgroundColor: friend.color }]}>
                    <Text style={styles.avatarText}>{friend.initials}</Text>
                  </View>
                  <Text style={styles.friendName}>{friend.name}</Text>
                  <Text
                    style={
                      friend.isSettled
                        ? styles.amountSettled
                        : friend.isPositive
                        ? styles.amountPositive
                        : styles.amountNegative
                    }
                  >
                    {friend.isSettled ? 'Settled' : friend.amount}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </View>

          <Text style={[styles.sectionTitle, { marginTop: 30 }]}>Recent Activity</Text>
          {transactions.length === 0 ? (
            <View style={styles.emptyActivityCard}>
              <Text style={{ color: '#999', fontSize: 14 }}>
                No transactions logged yet.
              </Text>
            </View>
          ) : (
            transactions.slice(0, 5).map((tx: any) => (
              <TouchableOpacity
                key={tx.id}
                style={styles.activityCard}
                onPress={() => onNavigate('History', { friend: tx })}
              >
                <View style={[styles.avatar, { backgroundColor: tx.color }]}>
                  <Text style={styles.avatarText}>{tx.initials}</Text>
                </View>
                <View style={styles.activityDetails}>
                  <Text style={styles.activityMainText}>
                    {tx.isPositive ? `${tx.name} → You` : `You → ${tx.name}`}
                  </Text>
                  <Text style={styles.activitySubText}>
                    "{tx.note}" · {tx.dbStatus === 'pending' ? 'Pending' : tx.isSettlement ? 'Settled' : 'Confirmed'}
                  </Text>
                </View>
                <Text
                  style={
                    tx.isSettlement
                      ? styles.amountSettled
                      : tx.isPositive
                      ? styles.amountPositive
                      : styles.amountNegative
                  }
                >
                  {tx.amount}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>

      <Modal
        animationType="slide"
        transparent={true}
        visible={!!selectedPending}
        onRequestClose={() => setSelectedPending(null)}
      >
        {selectedPending && (
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Pending Request</Text>
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={() => setSelectedPending(null)}
                >
                  <Ionicons name="close" size={20} color="#666" />
                </TouchableOpacity>
              </View>
              <View style={styles.modalUserCard}>
                <View
                  style={[
                    styles.avatar,
                    { backgroundColor: selectedPending.color, width: 56, height: 56, borderRadius: 28 },
                  ]}
                >
                  <Text style={[styles.avatarText, { fontSize: 20 }]}>
                    {selectedPending.initials}
                  </Text>
                </View>
                <View style={styles.modalUserDetails}>
                  <Text style={styles.modalSayingText}>{selectedPending.name}</Text>
                  <Text
                    style={[
                      styles.modalAmountPositive,
                      !selectedPending.isPositive && { color: '#dc3545' },
                    ]}
                  >
                    {selectedPending.amount}
                  </Text>
                  <Text style={styles.modalOweText}>
                    {selectedPending.isPositive ? 'they owe you' : 'you owe them'}
                  </Text>
                </View>
              </View>
              <View style={styles.modalMessageBox}>
                <Text style={styles.modalMessageLabel}>Message</Text>
                <Text style={styles.modalMessageText}>"{selectedPending.note}"</Text>
                <Text style={styles.modalDate}>
                  {selectedPending.createdAt
                    ? new Date(selectedPending.createdAt).toLocaleDateString()
                    : 'Recent'}
                </Text>
              </View>
              <View style={styles.modalWarningBox}>
                <Text style={styles.modalWarningText}>
                  <Text style={{ fontWeight: 'bold', color: '#B86B11' }}>Confirm transaction: </Text>
                  Accepting this request marks it as confirmed in the database and updates your running balance with{' '}
                  {selectedPending.name}.
                </Text>
              </View>
              <View style={styles.modalActionRow}>
                <TouchableOpacity
                  style={styles.modalDeclineBtn}
                  onPress={() => {
                    const id = selectedPending.id;
                    setSelectedPending(null);
                    if (onDeclinePending) onDeclinePending(id);
                  }}
                >
                  <Ionicons name="close" size={20} color="#dc3545" style={{ marginRight: 6 }} />
                  <Text style={styles.modalDeclineText}>Decline</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalAcceptBtn}
                  onPress={() => {
                    const id = selectedPending.id;
                    setSelectedPending(null);
                    if (onAcceptPending) onAcceptPending(id);
                  }}
                >
                  <Ionicons name="checkmark" size={20} color="white" style={{ marginRight: 6 }} />
                  <Text style={styles.modalAcceptText}>Accept</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#6b4eff' },
  headerBackground: { paddingTop: 60, paddingHorizontal: 20, paddingBottom: 40, backgroundColor: '#6b4eff' },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
    zIndex: 999,
  },
  greeting: { color: 'rgba(255, 255, 255, 0.8)', fontSize: 16 },
  name: { color: 'white', fontSize: 28, fontWeight: 'bold', marginTop: 4 },
  notificationBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationBadge: {
    position: 'absolute',
    top: 10,
    right: 12,
    backgroundColor: '#ff4d4d',
    width: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#6b4eff',
  },
  badgeText: { color: 'white', fontSize: 9, fontWeight: 'bold' },
  balanceCard: { backgroundColor: 'rgba(255, 255, 255, 0.15)', borderRadius: 24, padding: 24 },
  balanceTitle: { color: 'rgba(255, 255, 255, 0.7)', fontSize: 12, fontWeight: '600', letterSpacing: 1 },
  balanceAmount: { color: 'white', fontSize: 42, fontWeight: 'bold', marginTop: 8, marginBottom: 20 },
  splitBalances: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  splitBox: { flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.1)', padding: 16, borderRadius: 16 },
  splitLabel: { color: 'rgba(255, 255, 255, 0.8)', fontSize: 12, marginBottom: 4 },
  owedAmount: { color: '#00E676', fontSize: 18, fontWeight: 'bold' },
  oweAmount: { color: '#FF7A7A', fontSize: 18, fontWeight: 'bold' },
  mainContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 30,
    paddingBottom: 100,
    marginTop: -20,
    minHeight: 600,
    zIndex: 2,
    elevation: 2,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    marginBottom: 30,
    elevation: 3,
    marginTop: -60,
  },
  actionItem: { alignItems: 'center', gap: 8 },
  actionIconBg: { width: 56, height: 56, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  actionText: { fontSize: 12, color: '#666', fontWeight: '500' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', marginBottom: 15 },
  seeAllText: { color: '#6b4eff', fontSize: 14, fontWeight: '600' },
  responseCard: {
    backgroundColor: '#FFFBE6',
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  avatarText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  responseDetails: { flex: 1 },
  responseMainText: { fontSize: 14, color: '#666' },
  boldText: { fontWeight: 'bold', color: '#333' },
  responseAmount: { fontSize: 16, fontWeight: 'bold', color: '#28a745', marginVertical: 4 },
  responseNote: { fontSize: 12, color: '#999' },
  responseActions: { flexDirection: 'row', gap: 12 },
  rejectBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFEBEB',
  },
  acceptBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EFFFF4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  friendList: {
    backgroundColor: 'white',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  friendItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  friendName: { flex: 1, fontSize: 16, fontWeight: '600', color: '#333' },
  amountPositive: { fontSize: 16, fontWeight: 'bold', color: '#28a745' },
  amountNegative: { fontSize: 16, fontWeight: 'bold', color: '#dc3545' },
  amountSettled: { fontSize: 15, fontWeight: '600', color: '#999' },
  emptyActivityCard: {
    backgroundColor: 'white',
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  activityDetails: { flex: 1 },
  activityMainText: { fontSize: 16, fontWeight: '600', color: '#333', marginBottom: 4 },
  activitySubText: { fontSize: 13, color: '#999' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    minHeight: 400,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#1a1a1a' },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalUserCard: {
    backgroundColor: '#f8f9fc',
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalUserDetails: { flex: 1 },
  modalSayingText: { fontSize: 14, color: '#666', marginBottom: 4 },
  modalAmountPositive: { fontSize: 28, fontWeight: 'bold', color: '#00C875', marginBottom: 4 },
  modalOweText: { fontSize: 14, color: '#666' },
  modalMessageBox: { borderWidth: 1, borderColor: '#f0f0f0', borderRadius: 16, padding: 16, marginBottom: 16 },
  modalMessageLabel: { fontSize: 12, color: '#999', marginBottom: 8 },
  modalMessageText: { fontSize: 16, color: '#333', fontWeight: '500', marginBottom: 8 },
  modalDate: { fontSize: 12, color: '#999' },
  modalWarningBox: { backgroundColor: '#FFFBE6', padding: 16, borderRadius: 12, marginBottom: 24 },
  modalWarningText: { fontSize: 13, color: '#885000', lineHeight: 18 },
  modalActionRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingBottom: 20 },
  modalDeclineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFEBEB',
    backgroundColor: 'white',
  },
  modalDeclineText: { color: '#dc3545', fontSize: 16, fontWeight: 'bold' },
  modalAcceptBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: '#00C875',
  },
  modalAcceptText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
});