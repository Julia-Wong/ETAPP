import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { supabase } from '../services/supabase';

export default function FriendsScreen({
  onNavigate,
  user,
  friends = [],
  onFriendsUpdated,
}: any) {
  const [myUserId, setMyUserId] = useState<string | null>(user?.id || null);
  const [myFriendCode, setMyFriendCode] = useState<string>(user?.friend_code || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [addCode, setAddCode] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    if (user?.id) setMyUserId(user.id);
    if (user?.friend_code) setMyFriendCode(user.friend_code);

    const fetchOwnCode = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      setMyUserId(session.user.id);

      const { data } = await supabase
        .from('users')
        .select('friend_code')
        .eq('id', session.user.id)
        .maybeSingle();

      if (data?.friend_code) {
        setMyFriendCode(data.friend_code);
      }
    };

    if (!user?.friend_code) {
      fetchOwnCode();
    }
  }, [user]);

  const handleCopyCode = async () => {
    if (!myFriendCode) return;
    try {
      await Clipboard.setStringAsync(myFriendCode);
      Alert.alert('Copied!', `Copied ${myFriendCode} to clipboard.`);
    } catch {
      Alert.alert('Error', 'Could not copy your friend code.');
    }
  };

  const handleAddFriend = async () => {
    if (!addCode.trim() || !myUserId || isAdding) return;

    let formattedCode = addCode.trim().toUpperCase();
    if (!formattedCode.startsWith('#')) {
      formattedCode = '#' + formattedCode;
    }

    setIsAdding(true);
    try {
      // 1. Ensure current user exists in public.users so foreign key on friendships never fails
      if (user?.id && user?.name) {
        await supabase.from('users').upsert(
          [
            {
              id: user.id,
              name: user.name,
              email: user.email || '',
              friend_code: user.friend_code || myFriendCode,
            },
          ],
          { onConflict: 'id' }
        );
      }

      // 2. Look up the friend by friend_code
      const { data: friendUser, error: searchError } = await supabase
        .from('users')
        .select('id, name, email, friend_code')
        .ilike('friend_code', formattedCode)
        .maybeSingle();

      if (searchError) {
        Alert.alert('Database Error', searchError.message);
        return;
      }

      if (!friendUser) {
        Alert.alert('Not Found', `No user found with friend code ${formattedCode}.`);
        return;
      }

      if (friendUser.id === myUserId) {
        Alert.alert('Oops!', "You can't add yourself as a friend.");
        return;
      }

      // 3. Check if friendship already exists in either direction
      const { data: existingRows } = await supabase
        .from('friendships')
        .select('id')
        .or(
          `and(user_id.eq.${myUserId},friend_id.eq.${friendUser.id}),and(user_id.eq.${friendUser.id},friend_id.eq.${myUserId})`
        );

      if (existingRows && existingRows.length > 0) {
        Alert.alert('Already Friends', `${friendUser.name} is already in your friends list!`);
        setAddCode('');
        if (onFriendsUpdated) await onFriendsUpdated();
        return;
      }

      // 4. Insert the friendship link
      const { error: insertError } = await supabase
        .from('friendships')
        .insert([{ user_id: myUserId, friend_id: friendUser.id }]);

      if (insertError) {
        Alert.alert('Could Not Add Friend', insertError.message);
      } else {
        Alert.alert('Friend Added!', `You and ${friendUser.name} are now connected.`);
        setAddCode('');
        if (onFriendsUpdated) {
          await onFriendsUpdated();
        }
      }
    } finally {
      setIsAdding(false);
    }
  };

  const filteredFriends = friends.filter((friend: any) => {
    const search = searchQuery.trim().toLowerCase();
    if (!search) return true;
    return (
      (friend.name || '').toLowerCase().includes(search) ||
      (friend.handle || '').toLowerCase().includes(search) ||
      (friend.code || '').toLowerCase().includes(search)
    );
  });

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.title}>Friends</Text>
        <Text style={styles.subtitle}>Find people & manage friends</Text>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#b0b0b0" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search your friends..."
          placeholderTextColor="#b0b0b0"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <View style={styles.content}>
        <View style={styles.codeCard}>
          <View style={styles.codeHeaderRow}>
            <View>
              <Text style={styles.codeLabel}>YOUR FRIEND CODE</Text>
              <Text style={styles.codeValue}>{myFriendCode || 'Loading...'}</Text>
            </View>
            <TouchableOpacity style={styles.copyBtn} onPress={handleCopyCode}>
              <Ionicons name="copy-outline" size={20} color="white" />
            </TouchableOpacity>
          </View>
          <Text style={styles.codeFooter}>Share this code so friends can add you</Text>
        </View>

        <View style={styles.addSection}>
          <Text style={styles.sectionLabel}>ADD A NEW FRIEND</Text>
          <View style={styles.addRow}>
            <TextInput
              style={styles.addInput}
              placeholder="Enter friend code e.g. #A1B2C3"
              placeholderTextColor="#b0b0b0"
              value={addCode}
              onChangeText={setAddCode}
              autoCapitalize="characters"
            />
            <TouchableOpacity
              style={[
                styles.addBtn,
                { backgroundColor: addCode.trim().length >= 3 && !isAdding ? '#6b4eff' : '#cbbaf5' },
              ]}
              onPress={handleAddFriend}
              disabled={addCode.trim().length < 3 || isAdding}
            >
              <Text style={styles.addBtnText}>{isAdding ? '...' : 'Add'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.listSection}>
          <Text style={styles.sectionLabel}>YOUR FRIENDS ({filteredFriends.length})</Text>
          <View style={styles.friendsList}>
            {filteredFriends.length === 0 ? (
              <Text style={styles.emptyText}>
                No friends found. Enter a friend's code above to connect!
              </Text>
            ) : (
              filteredFriends.map((friend: any) => (
                <View key={friend.id} style={styles.friendItem}>
                  <View style={[styles.avatar, { backgroundColor: friend.color || '#6b4eff' }]}>
                    <Text style={styles.avatarText}>{friend.initials}</Text>
                  </View>
                  <View style={styles.friendInfo}>
                    <Text style={styles.friendName}>{friend.name}</Text>
                    <Text style={styles.friendHandle}>
                      {friend.code || friend.handle} ·{' '}
                      {friend.isSettled
                        ? 'Settled up'
                        : friend.isPositive
                        ? `Owes you $${friend.rawAmount.toFixed(2)}`
                        : `You owe $${friend.rawAmount.toFixed(2)}`}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.viewBtn}
                    onPress={() => onNavigate('History', { friend })}
                  >
                    <Text style={styles.viewBtnText}>View</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        </View>
      </View>
      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  header: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 15 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#999' },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f6f8',
    marginHorizontal: 20,
    paddingHorizontal: 15,
    borderRadius: 12,
    marginBottom: 20,
  },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#333' },
  content: {
    backgroundColor: '#f8f9fc',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 24,
    minHeight: 600,
  },
  codeCard: {
    backgroundColor: '#6b4eff',
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#6b4eff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  codeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  codeLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  codeValue: { color: 'white', fontSize: 32, fontWeight: 'bold' },
  copyBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  codeFooter: { color: 'rgba(255,255,255,0.8)', fontSize: 12 },
  addSection: { marginBottom: 24 },
  sectionLabel: {
    fontSize: 12,
    color: '#999',
    fontWeight: 'bold',
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  addRow: { flexDirection: 'row', gap: 10 },
  addInput: {
    flex: 1,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: '#333',
  },
  addBtn: {
    borderRadius: 16,
    paddingHorizontal: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtnText: { color: 'white', fontWeight: 'bold', fontSize: 15 },
  listSection: { flex: 1 },
  friendsList: {
    backgroundColor: 'white',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 1,
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    paddingVertical: 20,
    fontSize: 14,
  },
  friendItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  avatarText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  friendInfo: { flex: 1 },
  friendName: { fontSize: 15, fontWeight: '600', color: '#333', marginBottom: 2 },
  friendHandle: { fontSize: 12, color: '#999' },
  viewBtn: {
    backgroundColor: '#f0efff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
  },
  viewBtnText: { color: '#6b4eff', fontWeight: '600', fontSize: 14 },
  bottomSpacer: { height: 100, backgroundColor: '#f8f9fc' },
});