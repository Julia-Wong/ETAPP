import { Ionicons } from '@expo/vector-icons';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TransactionItem } from '../types/models';

interface PendingRequestModalProps {
  selectedPending: TransactionItem | null;
  onClose: () => void;
  onAccept: (txId: string) => void;
  onDecline: (txId: string) => void;
}

export default function PendingRequestModal({
  selectedPending,
  onClose,
  onAccept,
  onDecline,
}: PendingRequestModalProps) {
  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={!!selectedPending}
      onRequestClose={onClose}
    >
      {selectedPending && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Pending Request</Text>
              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <Ionicons name="close" size={20} color="#666" />
              </TouchableOpacity>
            </View>
            <View style={styles.modalUserCard}>
              <View
                style={[
                  styles.avatar,
                  {
                    backgroundColor: selectedPending.color,
                    width: 56,
                    height: 56,
                    borderRadius: 28,
                  },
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
                <Text style={{ fontWeight: 'bold', color: '#B86B11' }}>
                  Confirm transaction:{' '}
                </Text>
                Accepting this request marks it as confirmed in the database and updates your
                running balance with {selectedPending.name}.
              </Text>
            </View>
            <View style={styles.modalActionRow}>
              <TouchableOpacity
                style={styles.modalDeclineBtn}
                onPress={() => {
                  const id = selectedPending.id;
                  onClose();
                  onDecline(id);
                }}
              >
                <Ionicons name="close" size={20} color="#dc3545" style={{ marginRight: 6 }} />
                <Text style={styles.modalDeclineText}>Decline</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalAcceptBtn}
                onPress={() => {
                  const id = selectedPending.id;
                  onClose();
                  onAccept(id);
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
  modalUserCard: {
    backgroundColor: '#f8f9fc',
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  avatarText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  modalUserDetails: { flex: 1 },
  modalSayingText: { fontSize: 14, color: '#666', marginBottom: 4 },
  modalAmountPositive: { fontSize: 28, fontWeight: 'bold', color: '#00C875', marginBottom: 4 },
  modalOweText: { fontSize: 14, color: '#666' },
  modalMessageBox: {
    borderWidth: 1,
    borderColor: '#f0f0f0',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  modalMessageLabel: { fontSize: 12, color: '#999', marginBottom: 8 },
  modalMessageText: { fontSize: 16, color: '#333', fontWeight: '500', marginBottom: 8 },
  modalDate: { fontSize: 12, color: '#999' },
  modalWarningBox: {
    backgroundColor: '#FFFBE6',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  modalWarningText: { fontSize: 13, color: '#885000', lineHeight: 18 },
  modalActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 20,
  },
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