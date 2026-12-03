import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Alert, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FriendSummary } from '../types/models';

interface SettleUpModalProps {
  visible: boolean;
  selectedFriend: FriendSummary;
  isSettling: boolean;
  onClose: () => void;
  onConfirmSettleUp: () => void;
}

export default function SettleUpModal({
  visible,
  selectedFriend,
  isSettling,
  onClose,
  onConfirmSettleUp,
}: SettleUpModalProps) {
  const friendFirstName = selectedFriend.name.split(' ')[0];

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

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Settle Up</Text>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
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
              {friendFirstName} is complete, tap "Confirm Paid" below to record the settlement in
              the database.
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.confirmBtn, isSettling && { opacity: 0.7 }]}
            onPress={onConfirmSettleUp}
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
  );
}

const styles = StyleSheet.create({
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
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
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