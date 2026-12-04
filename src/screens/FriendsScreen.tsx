import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { addFriendByCode, fetchDiscoverableUsers, fetchUserFriendCode } from '../services/api';
import { supabase } from '../services/supabase';
import { FriendSummary } from '../types/models';
import { formatFriendCodeDisplay, normalizeFriendCodeCore } from '../utils/formatters';

const RLS_FIX_SQL = `alter table public.users disable row level security;
alter table public.friendships disable row level security;
alter table public.transactions disable row level security;`;

export default function FriendsScreen({
  onNavigate,
  user,
  friends = [],
  onFriendsUpdated,
}: any) {
  const [myUserId, setMyUserId] = useState<string | null>(user?.id || null);
  const [myFriendCode, setMyFriendCode] = useState<string>(
    formatFriendCodeDisplay(user?.friend_code || '')
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [addCode, setAddCode] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [discoverableUsers, setDiscoverableUsers] = useState<any[]>([]);

  const loadDirectoryAndCode = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const uid = user?.id || session?.user?.id;
    if (!uid) return;

    setMyUserId(uid);

    const dbCode = await fetchUserFriendCode(uid);
    if (dbCode) {
      setMyFriendCode(dbCode);
    }

    const allOthers = await fetchDiscoverableUsers(uid);
    setDiscoverableUsers(allOthers);
  }, [user]);

  useEffect(() => {
    if (user?.id) {
      setMyUserId(user.id);
    }
    if (user?.friend_code) {
      setMyFriendCode(formatFriendCodeDisplay(user.friend_code));
    }
    loadDirectoryAndCode();
  }, [user, loadDirectoryAndCode]);

  const handleCopyCode = async () => {
    if (!myFriendCode) return;
    try {
      await Clipboard.setStringAsync(myFriendCode);
      Alert.alert('Copied!', `Copied ${myFriendCode} to clipboard.`);
    } catch {
      Alert.alert('Error', 'Could not copy your friend code.');
    }
  };

  const handleCopySqlFix = async () => {
    try {
      await Clipboard.setStringAsync(RLS_FIX_SQL);
      Alert.alert(
        'SQL Copied!',
        'Now open supabase.com -> SQL Editor, paste those 3 lines, and click Run.'
      );
    } catch {
      Alert.alert('Error', 'Could not copy SQL.');
    }
  };

  const cleanInputCore = normalizeFriendCodeCore(addCode);
  const canSubmitAdd = cleanInputCore.length >= 2 && !isAdding;

  const executeAddFriend = async (codeOrEmail: string) => {
    if (isAdding) return;

    setIsAdding(true);
    try {
      const result = await addFriendByCode({
        myUserId,
        user,
        myFriendCode,
        formattedCode: codeOrEmail,
      });

      if (result.status === 'rls_blocked') {
        Alert.alert('Supabase RLS Locked', result.message, [
          { text: 'Copy SQL Fix', onPress: handleCopySqlFix },
          { text: 'OK', style: 'cancel' },
        ]);
      } else if (result.status === 'error') {
        Alert.alert('Could Not Add Friend', result.message);
      } else if (result.status === 'not_found') {
        Alert.alert('Friend Code Not Found', result.message);
      } else if (result.status === 'self') {
        Alert.alert('Oops!', result.message);
      } else if (result.status === 'already_friends') {
        Alert.alert('Already Friends', result.message);
        setAddCode('');
        if (onFriendsUpdated) await onFriendsUpdated();
        await loadDirectoryAndCode();
      } else if (result.status === 'added') {
        Alert.alert('Friend Added!', result.message);
        setAddCode('');
        if (onFriendsUpdated) await onFriendsUpdated();
        await loadDirectoryAndCode();
      }
    } finally {
      setIsAdding(false);
    }
  };

  const handleAddFriend = async () => {
    if (!canSubmitAdd) return;
    await executeAddFriend(addCode.trim());
  };

  const filteredFriends = friends.filter((friend: FriendSummary) => {
    const search = searchQuery.trim().toLowerCase();
    if (!search) return true;
    return (
      (friend.name || '').toLowerCase().includes(search) ||
      (friend.handle || '').toLowerCase().includes(search) ||
      (friend.code || '').toLowerCase().includes(search)
    );
  });

  // Filter out users who are already in the user's friends list
  const existingFriendIds = new Set(
    friends.map((f: FriendSummary) => f.friendId || f.id)
  );
  const suggestions = discoverableUsers.filter((u) => !existingFriendIds.has(u.id));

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
          <Text style={styles.sectionLabel}>ADD BY FRIEND CODE OR EMAIL</Text>
          <View style={styles.addRow}>
            <TextInput
              style={styles.addInput}
              placeholder="Enter code (e.g. #A1B2C3) or email"
              placeholderTextColor="#b0b0b0"
              value={addCode}
              onChangeText={setAddCode}
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={handleAddFriend}
            />
            <TouchableOpacity
              style={[
                styles.addBtn,
                { backgroundColor: canSubmitAdd ? '#6b4eff' : '#cbbaf5' },
              ]}
              onPress={handleAddFriend}
              disabled={!canSubmitAdd}
            >
              <Text style={styles.addBtnText}>{isAdding ? '...' : 'Add'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {suggestions.length > 0 && (
          <View style={styles.suggestionsSection}>
            <Text style={styles.sectionLabel}>
              PEOPLE ON TAB ({suggestions.length})
            </Text>
            <View style={styles.friendsList}>
              {suggestions.map((person) => (
                <View key={person.id} style={styles.friendItem}>
                  <View style={[styles.avatar, { backgroundColor: person.color || '#6b4eff' }]}>
                    <Text style={styles.avatarText}>{person.initials}</Text>
                  </View>
                  <View style={styles.friendInfo}>
                    <Text style={styles.friendName}>{person.name}</Text>
                    <Text style={styles.friendHandle}>
                      {person.code} {person.email ? `· ${person.email}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.quickAddBtn}
                    onPress={() => executeAddFriend(person.code)}
                    disabled={isAdding}
                  >
                    <Text style={styles.quickAddBtnText}>+ Add</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={styles.listSection}>
          <Text style={styles.sectionLabel}>YOUR FRIENDS ({filteredFriends.length})</Text>
          <View style={styles.friendsList}>
            {filteredFriends.length === 0 ? (
              <Text style={styles.emptyText}>
                No friends added yet. Enter a friend's code above to connect!
              </Text>
            ) : (
              filteredFriends.map((friend: FriendSummary) => (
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
  suggestionsSection: { marginBottom: 24 },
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
  friendItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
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
  quickAddBtn: {
    backgroundColor: '#6b4eff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  quickAddBtnText: { color: 'white', fontWeight: 'bold', fontSize: 13 },
  viewBtn: {
    backgroundColor: '#f0efff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
  },
  viewBtnText: { color: '#6b4eff', fontWeight: '600', fontSize: 14 },
  bottomSpacer: { height: 100, backgroundColor: '#f8f9fc' },
});