import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from '../services/supabase';

export default function HistoryScreen({
  initialFriend = null,
  onBack,
  friendSummaries = [],
  transactions = [],
  onRefresh,
  onAcceptPending,
  onDeclinePending,
}: any) {
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(
    initialFriend?.friendId || initialFriend?.id || null
  );
  const [settleModalVisible, setSettleModalVisible] = useState(false);
  const [isSettling, setIsSettling] = useState(false);

  useEffect(() => {
    if (initialFriend) {
      setSelectedFriendId(initialFriend.friendId || initialFriend.id);
    } else {
      setSelectedFriendId(null);
    }
  }, [initialFriend]);

  const selectedFriend = friendSummaries.find(
    (f: any) => f.friendId === selectedFriendId || f.id === selectedFriendId
  );

  const friendTransactions = selectedFriend
    ? transactions.filter((tx: any) => tx.friendId === selectedFriend.friendId)
    : [];

  const handleCopyEmail = async (emailToCopy: string) => {
    if (!emailToCopy) {
      Alert.alert('Unavailable', 'No email address on file for this friend.');
      return;
    }
    try {
      await Clipboard.setStringAsync(emailToCopy);
      Alert.alert('Copied!', `Copied ${emailToCopy} to clipboard.`);
    } catch {
      Alert.alert('Error', 'Could not copy email address.');
    }
  };

  const handleSettleUp = async () => {
    if (!selectedFriend || selectedFriend.isSettled || isSettling) return;

    setIsSettling(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const myUserId = session.user.id;

      const isTheyOweMe = selectedFriend.isPositive;
      const payerId = isTheyOweMe ? selectedFriend.friendId : myUserId;
      const payeeId = isTheyOweMe ? myUserId : selectedFriend.friendId;

      const { error } = await supabase.from('transactions').insert([
        {
          payer_id: payerId,
          payee_id: payeeId,
          amount: selectedFriend.rawAmount,
          description: 'Settled Up 🎉',
          status: 'completed',
        },
      ]);

      if (error) {
        Alert.alert('Error settling up', error.message);
        return;
      }

      setSettleModalVisible(false);
      if (onRefresh) {
        await onRefresh();
      }
    } finally {
      setIsSettling(false);
    }
  };

  const handleBack = () => {
    setSelectedFriendId(null);
    if (onBack) onBack();
  };

  if (!selectedFriend) {
    return (
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Transactions</Text>
          <Text style={styles.subtitle}>Tap a friend to see your full history & settle up</Text>
        </View>

        <View style={styles.listContainer}>
          {friendSummaries.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No transaction history yet</Text>
              <Text style={styles.emptySubtitle}>
                Add a friend or head to the Send tab to log your first shared expense.
              </Text>
            </View>
          ) : (
            friendSummaries.map((friend: any) => {
              const isSettled = friend.isSettled;

              return (
                <TouchableOpacity
                  key={friend.friendId}
                  style={styles.card}
                  activeOpacity={0.7}
                  onPress={() => setSelectedFriendId(friend.friendId)}
                >
                  <View>
                    <View style={[styles.avatar, { backgroundColor: friend.color }]}>
                      <Text style={styles.avatarText}>{friend.initials}</Text>
                    </View>
                    {friend.hasBadge && (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{friend.pendingCount}</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.details}>
                    <Text style={styles.name}>{friend.name}</Text>
                    <Text style={styles.note}>"{friend.note}"</Text>
                  </View>
                  <View style={styles.rightSection}>
                    {!isSettled ? (
                      <>
                        <Text
                          style={[
                            styles.amount,
                            { color: friend.isPositive ? '#28a745' : '#dc3545' },
                          ]}
                        >
                          {friend.amount}
                        </Text>
                        <Text style={styles.status}>{friend.status}</Text>
                      </>
                    ) : (
                      <Text style={styles.settledText}>Settled</Text>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#ccc" style={styles.chevron} />
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </ScrollView>
    );
  }

  const isCurrentlySettled = selectedFriend.isSettled;
  const friendFirstName = selectedFriend.name.split(' ')[0];

  return (
    <>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.friendHeader}>
          <TouchableOpacity style={styles.backBtn} onPress={handleBack}>
            <Ionicons name="chevron-back" size={20} color="#6b4eff" />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.friendProfileInfo}>
            <View style={[styles.avatarLarge, { backgroundColor: selectedFriend.color }]}>
              <Text style={styles.avatarTextLarge}>{selectedFriend.initials}</Text>
            </View>
            <View>
              <Text style={styles.friendNameLarge}>{selectedFriend.name}</Text>
              <Text style={styles.friendHandleLarge}>
                {selectedFriend.email || selectedFriend.handle}{' '}
                {selectedFriend.code ? `· ${selectedFriend.code}` : ''}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.balanceBanner,
              !selectedFriend.isPositive && !isCurrentlySettled && styles.balanceBannerNegative,
              isCurrentlySettled && styles.balanceBannerSettled,
            ]}
          >
            <View>
              <Text style={styles.bannerLabel}>
                {isCurrentlySettled
                  ? 'All settled up'
                  : selectedFriend.isPositive
                  ? 'They owe you'
                  : 'You owe them'}
              </Text>
              <Text
                style={[
                  styles.bannerAmount,
                  !selectedFriend.isPositive && !isCurrentlySettled && { color: '#dc3545' },
                  isCurrentlySettled && { color: '#666' },
                ]}
              >
                {isCurrentlySettled ? '$0.00' : `$${selectedFriend.rawAmount.toFixed(2)}`}
              </Text>
            </View>
            {!isCurrentlySettled && (
              <TouchableOpacity
                style={styles.settleBtn}
                onPress={() => setSettleModalVisible(true)}
              >
                <Text style={styles.settleBtnText}>Settle Up</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.historyContent}>
          {friendTransactions.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptySubtitle}>No transactions with {selectedFriend.name} yet.</Text>
            </View>
          ) : (
            friendTransactions.map((tx: any) => (
              <View key={tx.id} style={styles.historyCard}>
                <View style={styles.historyCardRow}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={styles.historyNote}>"{tx.note}"</Text>
                    <Text style={styles.historyDate}>
                      {tx.createdAt
                        ? new Date(tx.createdAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : 'Recent'}
                    </Text>
                    <View style={styles.confirmedRow}>
                      <Ionicons
                        name={
                          tx.dbStatus === 'pending'
                            ? 'time-outline'
                            : 'checkmark-circle-outline'
                        }
                        size={14}
                        color={tx.dbStatus === 'pending' ? '#F5A623' : '#28a745'}
                      />
                      <Text
                        style={[
                          styles.confirmedText,
                          tx.dbStatus === 'pending' && { color: '#F5A623' },
                        ]}
                      >
                        {tx.isSettlement
                          ? 'Settlement Payment'
                          : tx.dbStatus === 'pending'
                          ? 'Pending Confirmation'
                          : 'Confirmed'}
                      </Text>
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text
                      style={[
                        styles.historyAmount,
                        {
                          color: tx.isSettlement
                            ? '#6b4eff'
                            : tx.isPositive
                            ? '#28a745'
                            : '#dc3545',
                        },
                      ]}
                    >
                      {tx.amount}
                    </Text>
                    <Text style={styles.historyStatus}>
                      {tx.isSettlement
                        ? 'Balance Paid'
                        : tx.isPositive
                        ? `${friendFirstName} owes you`
                        : `You owe ${friendFirstName}`}
                    </Text>
                  </View>
                </View>

                {tx.dbStatus === 'pending' && (
                  <View style={styles.pendingActionRow}>
                    <TouchableOpacity
                      style={styles.pendingDeclineBtn}
                      onPress={() => onDeclinePending && onDeclinePending(tx.id)}
                    >
                      <Text style={styles.pendingDeclineText}>Decline</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.pendingAcceptBtn}
                      onPress={() => onAcceptPending && onAcceptPending(tx.id)}
                    >
                      <Text style={styles.pendingAcceptText}>Confirm Transaction</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <Modal
        animationType="slide"
        transparent={true}
        visible={settleModalVisible}
        onRequestClose={() => setSettleModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Settle Up</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setSettleModalVisible(false)}
              >
                <Ionicons name="close" size={20} color="#666" />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.modalSummaryCard,
                !selectedFriend.isPositive && {
                  backgroundColor: '#FFEBEB',
                  borderColor: '#FFD6D6',
                },
              ]}
            >
              <View
                style={[
                  styles.avatar,
                  {
                    backgroundColor: selectedFriend.color,
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    marginRight: 15,
                  },
                ]}
              >
                <Text style={styles.avatarText}>{selectedFriend.initials}</Text>
              </View>
              <View>
                <Text style={styles.modalSummaryLabel}>
                  {selectedFriend.isPositive
                    ? `${friendFirstName} owes you`
                    : `You owe ${friendFirstName}`}
                </Text>
                <Text
                  style={[
                    styles.modalSummaryAmount,
                    !selectedFriend.isPositive && { color: '#dc3545' },
                  ]}
                >
                  ${selectedFriend.rawAmount.toFixed(2)}
                </Text>
              </View>
            </View>

            <Text style={styles.modalSectionLabel}>SETTLE VIA E-TRANSFER</Text>
            <View style={styles.paymentMethodCard}>
              <View style={styles.paymentIconBg}>
                <Ionicons name="cash-outline" size={20} color="#6b4eff" />
              </View>
              <View style={styles.paymentMethodDetails}>
                <Text style={styles.paymentMethodTitle}>E-Transfer Email</Text>
                <Text style={styles.paymentMethodSub}>
                  {selectedFriend.email || 'No email provided'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.copyBtn}
                onPress={() => handleCopyEmail(selectedFriend.email)}
              >
                <Ionicons
                  name="copy-outline"
                  size={14}
                  color="#6b4eff"
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.copyBtnText}>Copy</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.amountRow}>
              <Text style={styles.amountRowLabel}>Amount to settle</Text>
              <Text style={styles.amountRowValue}>
                ${selectedFriend.rawAmount.toFixed(2)}
              </Text>
            </View>
            <View style={styles.infoBanner}>
              <Text style={styles.infoBannerText}>
                Once the ${selectedFriend.rawAmount.toFixed(2)} payment between you and{' '}
                {friendFirstName} is complete, tap "Confirm Paid" below to record the settlement in the database.
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.confirmBtn, isSettling && { opacity: 0.7 }]}
              onPress={handleSettleUp}
              disabled={isSettling}
            >
              <Ionicons
                name="checkmark-circle-outline"
                size={20}
                color="white"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.confirmBtnText}>
                {isSettling
                  ? 'Recording...'
                  : `Confirm Paid · $${selectedFriend.rawAmount.toFixed(2)}`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fc' },
  header: { paddingHorizontal: 20, paddingTop: 80, paddingBottom: 20, backgroundColor: '#ffffff' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#999' },
  listContainer: { padding: 20, paddingBottom: 100 },
  emptyCard: {
    backgroundColor: 'white',
    padding: 30,
    borderRadius: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  emptyTitle: { fontSize: 16, fontWeight: 'bold', color: '#333', marginBottom: 8 },
  emptySubtitle: { fontSize: 14, color: '#999', textAlign: 'center', lineHeight: 20 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 24,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f0f0f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 1,
  },
  avatar: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#F5A623',
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  badgeText: { color: 'white', fontSize: 10, fontWeight: 'bold' },
  details: { flex: 1, marginLeft: 16 },
  name: { fontSize: 16, fontWeight: '600', color: '#333', marginBottom: 4 },
  note: { fontSize: 13, color: '#999' },
  rightSection: { alignItems: 'flex-end', marginRight: 10 },
  amount: { fontSize: 15, fontWeight: 'bold', marginBottom: 4 },
  status: { fontSize: 12, color: '#999' },
  settledText: { fontSize: 15, fontWeight: '600', color: '#888' },
  chevron: { marginLeft: 4 },
  friendHeader: { backgroundColor: '#ffffff', paddingHorizontal: 20, paddingTop: 80, paddingBottom: 20 },
  backBtn: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  backText: { color: '#6b4eff', fontSize: 16, fontWeight: '500' },
  friendProfileInfo: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  avatarLarge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  avatarTextLarge: { color: 'white', fontWeight: 'bold', fontSize: 24 },
  friendNameLarge: { fontSize: 20, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 4 },
  friendHandleLarge: { fontSize: 14, color: '#999' },
  balanceBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EFFFF4',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D4F5E1',
  },
  balanceBannerNegative: { backgroundColor: '#FFEBEB', borderColor: '#FFD6D6' },
  balanceBannerSettled: { backgroundColor: '#f0f0f0', borderColor: '#e0e0e0' },
  bannerLabel: { fontSize: 13, color: '#666', marginBottom: 4 },
  bannerAmount: { fontSize: 24, fontWeight: 'bold', color: '#00C875' },
  settleBtn: { backgroundColor: '#50C878', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  settleBtnText: { color: 'white', fontWeight: 'bold', fontSize: 14 },
  historyContent: { padding: 20, paddingBottom: 100 },
  historyCard: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 24,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  historyCardRow: { flexDirection: 'row', justifyContent: 'space-between' },
  historyNote: { fontSize: 16, fontWeight: '600', color: '#333', marginBottom: 6 },
  historyDate: { fontSize: 13, color: '#999', marginBottom: 10 },
  confirmedRow: { flexDirection: 'row', alignItems: 'center' },
  confirmedText: { color: '#28a745', fontSize: 12, marginLeft: 4 },
  historyAmount: { fontSize: 18, fontWeight: 'bold', marginBottom: 6 },
  historyStatus: { fontSize: 12, color: '#999' },
  pendingActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  pendingDeclineBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFEBEB',
    alignItems: 'center',
  },
  pendingDeclineText: { color: '#dc3545', fontWeight: '600', fontSize: 13 },
  pendingAcceptBtn: {
    flex: 2,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#00C875',
    alignItems: 'center',
  },
  pendingAcceptText: { color: 'white', fontWeight: 'bold', fontSize: 13 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    minHeight: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#1a1a1a' },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFFFF4',
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D4F5E1',
    marginBottom: 24,
  },
  modalSummaryLabel: { fontSize: 14, color: '#666', marginBottom: 4 },
  modalSummaryAmount: { fontSize: 28, fontWeight: 'bold', color: '#00C875' },
  modalSectionLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#999',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  paymentMethodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f0f0f0',
    padding: 16,
    borderRadius: 16,
    marginBottom: 24,
  },
  paymentIconBg: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#F0EFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  paymentMethodDetails: { flex: 1 },
  paymentMethodTitle: { fontSize: 15, fontWeight: '600', color: '#333', marginBottom: 2 },
  paymentMethodSub: { fontSize: 13, color: '#999' },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0EFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  copyBtnText: { color: '#6b4eff', fontSize: 12, fontWeight: '600' },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  amountRowLabel: { fontSize: 15, color: '#666' },
  amountRowValue: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  infoBanner: { backgroundColor: '#F5F8FF', padding: 16, borderRadius: 12, marginBottom: 24 },
  infoBannerText: { color: '#0047AB', fontSize: 13, lineHeight: 18 },
  confirmBtn: {
    flexDirection: 'row',
    backgroundColor: '#00C875',
    paddingVertical: 16,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  confirmBtnText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
});