import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { supabase } from '../services/supabase';

export default function FriendsScreen({ onNavigate }: any) {
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [myFriendCode, setMyFriendCode] = useState('');
  const [friendCodeError, setFriendCodeError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [addCode, setAddCode] = useState('');
  const [friends, setFriends] = useState<any[]>([]);

  const handleCopyCode = async () => {
    if (!myFriendCode) return;
    try {
      await Clipboard.setStringAsync(myFriendCode);
      Alert.alert('Copied!', `Copied ${myFriendCode}`);
    } catch (error) {
      Alert.alert('Error', 'Could not copy your friend code.');
    }
  };

  // 1. Load your profile and your existing friends on startup
  const fetchFriendsList = async (userId: string) => {
    const { data: friendships } = await supabase
      .from('friendships')
      .select('friend_id')
      .eq('user_id', userId);

    if (friendships && friendships.length > 0) {
      const friendIds = friendships.map(f => f.friend_id);
      
      const { data: friendProfiles } = await supabase
        .from('users')
        .select('*')
        .in('id', friendIds);

      if (friendProfiles) {
        const formatted = friendProfiles.map(u => ({
          id: u.id,
          initials: u.name ? u.name.substring(0, 2).toUpperCase() : '??',
          name: u.name,
          handle: u.friend_code || '@user',
          code: u.friend_code,
          color: '#6b4eff'
        }));
        setFriends(formatted);
      }
    } else {
      setFriends([]);
    }
  };

  useEffect(() => {
    const loadProfile = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      setMyUserId(session.user.id);

      const { data, error } = await supabase
        .from('users')
        .select('friend_code')
        .eq('id', session.user.id)
        .single();

      if (data?.friend_code) {
        setMyFriendCode(data.friend_code);
      }
      
      fetchFriendsList(session.user.id);
    };

    loadProfile();
  }, []);

  // 2. The function to search the database and add a new friend
  const handleAddFriend = async () => {
    if (!addCode.trim() || !myUserId) return;
    
    // Make sure the code always starts with a #
    let formattedCode = addCode.trim().toUpperCase();
    if (!formattedCode.startsWith('#')) {
      formattedCode = '#' + formattedCode;
    }

    // Search the database for that exact code
    const { data: friendUser, error: searchError } = await supabase
      .from('users')
      .select('*')
      .eq('friend_code', formattedCode)
      .single();

    if (searchError || !friendUser) {
      Alert.alert('Not Found', "We couldn't find anyone with that friend code.");
      return;
    }

    if (friendUser.id === myUserId) {
      Alert.alert('Oops!', "You can't add yourself as a friend.");
      return;
    }

    // Link you and the friend together in the database
    const { error: insertError } = await supabase
      .from('friendships')
      .insert([{ user_id: myUserId, friend_id: friendUser.id }]);

    if (insertError) {
      Alert.alert('Notice', 'You are already friends with this person!');
    } else {
      Alert.alert('Success!', `You added ${friendUser.name} to your friends list.`);
      setAddCode('');
      fetchFriendsList(myUserId); // Refresh the list so they appear immediately
    }
  };

  // Filter friends based on what the user types in the search bar
  const filteredFriends = friends.filter((friend) => {
    const search = searchQuery.trim().toLowerCase();
    return (
      friend.name.toLowerCase().includes(search) ||
      friend.code.toLowerCase().includes(search)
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
              <Text style={styles.codeValue}>{friendCodeError || myFriendCode || 'Loading...'}</Text>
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
              placeholder="Enter code e.g. #AR2934"
              placeholderTextColor="#b0b0b0"
              value={addCode}
              onChangeText={setAddCode}
              autoCapitalize="characters"
            />
            <TouchableOpacity
              style={[styles.addBtn, { backgroundColor: addCode.length > 2 ? '#6b4eff' : '#cbbaf5' }]}
              onPress={handleAddFriend}
              disabled={addCode.length <= 2}
            >
              <Text style={styles.addBtnText}>Add</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.listSection}>
          <Text style={styles.sectionLabel}>YOUR FRIENDS</Text>
          <View style={styles.friendsList}>
            {filteredFriends.length === 0 && (
              <Text style={{ textAlign: 'center', color: '#999', paddingVertical: 20, fontSize: 14 }}>
                No friends found. Try adding someone!
              </Text>
            )}
            {filteredFriends.map((friend) => (
              <View key={friend.id} style={styles.friendItem}>
                <View style={[styles.avatar, { backgroundColor: friend.color }]}>
                  <Text style={styles.avatarText}>{friend.initials}</Text>
                </View>
                <View style={styles.friendInfo}>
                  <Text style={styles.friendName}>{friend.name}</Text>
                  <Text style={styles.friendHandle}>{friend.code}</Text>
                </View>
              </View>
            ))}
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
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f5f6f8', marginHorizontal: 20, paddingHorizontal: 15, borderRadius: 12, marginBottom: 20 },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#333' },
  content: { backgroundColor: '#f8f9fc', borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 24, minHeight: 600 },
  codeCard: { backgroundColor: '#6b4eff', borderRadius: 20, padding: 20, marginBottom: 24, shadowColor: '#6b4eff', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  codeHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  codeLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600', letterSpacing: 0.5, marginBottom: 4 },
  codeValue: { color: 'white', fontSize: 32, fontWeight: 'bold' },
  copyBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  codeFooter: { color: 'rgba(255,255,255,0.8)', fontSize: 12 },
  addSection: { marginBottom: 24 },
  sectionLabel: { fontSize: 12, color: '#999', fontWeight: 'bold', marginBottom: 12, letterSpacing: 0.5 },
  addRow: { flexDirection: 'row', gap: 10 },
  addInput: { flex: 1, backgroundColor: 'white', borderWidth: 1, borderColor: '#eee', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, fontSize: 14 },
  addBtn: { borderRadius: 16, paddingHorizontal: 24, justifyContent: 'center', alignItems: 'center' },
  addBtnText: { color: 'white', fontWeight: 'bold', fontSize: 15 },
  listSection: { flex: 1 },
  friendsList: { backgroundColor: 'white', borderRadius: 24, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.02, shadowRadius: 8, elevation: 1 },
  friendItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  avatar: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  avatarText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  friendInfo: { flex: 1 },
  friendName: { fontSize: 15, fontWeight: '600', color: '#333', marginBottom: 2 },
  friendHandle: { fontSize: 12, color: '#999' },
  bottomSpacer: { height: 100, backgroundColor: '#f8f9fc' },
});