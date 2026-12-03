import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NotificationItem } from '../types/models';

export default function NotificationsScreen({
  onBack,
  notifications = [],
  setNotifications,
}: any) {
  const markAllAsRead = () => {
    const updated = notifications.map((n: NotificationItem) => ({ ...n, unread: false }));
    setNotifications(updated);
  };

  const markSingleRead = (id: string) => {
    const updated = notifications.map((n: NotificationItem) =>
      n.id === id ? { ...n, unread: false } : n
    );
    setNotifications(updated);
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="chevron-back" size={20} color="#6b4eff" />
          <Text style={styles.backText}>Home</Text>
        </TouchableOpacity>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Notifications</Text>
          {notifications.some((n: NotificationItem) => n.unread) && (
            <TouchableOpacity onPress={markAllAsRead}>
              <Text style={styles.markReadText}>Mark all read</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.list}>
        {notifications.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="notifications-off-outline" size={36} color="#ccc" />
            <Text style={styles.emptyText}>No notifications yet</Text>
          </View>
        ) : (
          notifications.map((item: NotificationItem) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.card, item.unread && styles.unreadCard]}
              onPress={() => markSingleRead(item.id)}
              activeOpacity={0.8}
            >
              <View style={styles.iconWrap}>
                <Ionicons name={item.icon as any} size={24} color={item.iconColor || '#6b4eff'} />
              </View>
              <View style={styles.textWrap}>
                <Text style={[styles.itemText, item.unread && styles.unreadText]}>
                  {item.text}
                </Text>
                <Text style={styles.timeText}>{item.time}</Text>
              </View>
              {item.unread && <View style={styles.unreadDot} />}
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fc' },
  header: { backgroundColor: 'white', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20 },
  backBtn: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  backText: { color: '#6b4eff', fontSize: 16, fontWeight: '500' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1a1a1a' },
  markReadText: { color: '#6b4eff', fontSize: 14, fontWeight: '600' },
  list: { padding: 20 },
  emptyBox: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 40,
    alignItems: 'center',
    gap: 12,
  },
  emptyText: { color: '#999', fontSize: 15 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  unreadCard: { backgroundColor: '#F5F3FF', borderColor: '#E0D9FF' },
  iconWrap: { marginRight: 14 },
  textWrap: { flex: 1 },
  itemText: { fontSize: 14, color: '#333', lineHeight: 20, marginBottom: 4 },
  unreadText: { fontWeight: '600' },
  timeText: { fontSize: 12, color: '#999' },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#6b4eff',
    marginLeft: 10,
  },
});