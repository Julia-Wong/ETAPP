import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { supabase } from '../services/supabase';

export default function SendScreen({ initialWhoOwes = 'they', onAddTransaction }: any) {
  const [step, setStep] = useState(1);
  const [selectedFriend, setSelectedFriend] = useState<string | null>(null);
  const [whoOwes, setWhoOwes] = useState<'they' | 'i'>(initialWhoOwes);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const [friends, setFriends] = useState<any[]>([]);
  const [myUserId, setMyUserId] = useState<string | null>(null);

  useEffect(() => {
    setWhoOwes(initialWhoOwes);

    // Fetch real users from Supabase to show in the friends list
    const fetchUsers = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      setMyUserId(session.user.id);

      const { data, error } = await supabase
        .from('users')
        .select('*')
        .neq('id', session.user.id); // Get everyone EXCEPT myself

      if (data) {
        const formattedFriends = data.map((u: any) => ({
          id: u.id,
          initials: u.name ? u.name.substring(0, 2).toUpperCase() : '??',
          name: u.name,
          handle: u.friend_code || '@user',
          color: '#6b4eff', 
          code: u.friend_code
        }));
        setFriends(formattedFriends);
      }
    };

    fetchUsers();
  }, [initialWhoOwes]);

  const handleNumpadPress = (val: string) => {
    if (val === 'back') {
      setAmount(prev => prev.slice(0, -1));
    } else {
      if (val === '.' && amount.includes('.')) return;
      if (amount.length < 7) {
        setAmount(prev => prev + val);
      }
    }
  };

  const selectedFriendObj = friends.find(f => f.id === selectedFriend);
  const isReady = selectedFriend !== null && amount.length > 0 && amount !== '.';
  
  const amountColor = whoOwes === 'they' ? '#00C875' : '#FF4D4D';
  const amountPrefix = whoOwes === 'they' ? '+' : '-';
  const helperText = selectedFriendObj ? (whoOwes === 'they' ? `${selectedFriendObj.name} owes you` : `You owe ${selectedFriendObj.name}`) : 'Select a friend';

  const displayAmount = amount ? amount : '0';

  // Format the new transaction and send it to the Brain
  const handleConfirmSend = async () => {
    if (!selectedFriendObj || !myUserId) return;
    const isThey = whoOwes === 'they';

    // Figure out who is the payer and who is the payee
    const payerId = isThey ? selectedFriendObj.id : myUserId;
    const payeeId = isThey ? myUserId : selectedFriendObj.id;
    const rawAmount = parseFloat(amount);

    // 1. Send it to the cloud database
    const { error } = await supabase
      .from('transactions')
      .insert([
        {
          payer_id: payerId,
          payee_id: payeeId,
          amount: rawAmount,
          description: note || 'Shared Expense',
          status: 'pending'
        }
      ]);

    if (error) {
      alert("Error saving transaction: " + error.message);
      return;
    }

    // 2. Keep the local app Brain happy for now
    const newTx = {
      id: Date.now().toString(),
      friendId: selectedFriendObj.id,
      initials: selectedFriendObj.initials,
      color: selectedFriendObj.color,
      name: selectedFriendObj.name,
      handle: selectedFriendObj.handle,
      code: selectedFriendObj.code,
      note: `"${note || 'Shared Expense'}"`,
      amount: `${isThey ? '+' : '-'}$${amount}`,
      status: isThey ? 'owes you' : 'you owe',
      isPositive: isThey,
      rawAmount: rawAmount
    };
    
    if (onAddTransaction) onAddTransaction(newTx);
    setStep(3);
  };

  return null;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fc' },
  header: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#999' },
  section: { paddingHorizontal: 20, marginBottom: 20 },
  sectionLabel: { fontSize: 12, color: '#999', fontWeight: 'bold', marginBottom: 12, letterSpacing: 0.5 },
  friendsList: { flexDirection: 'row', overflow: 'visible' },
  friendItem: { alignItems: 'center', marginRight: 16 },
  avatar: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  avatarText: { color: 'white', fontWeight: 'bold', fontSize: 18 },
  friendName: { fontSize: 13, color: '#666' },
  toggleContainer: { flexDirection: 'row', gap: 12 },
  toggleBtn: { flex: 1, backgroundColor: 'white', paddingVertical: 14, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#e0e0e0' },
  toggleText: { fontSize: 14, fontWeight: 'bold', color: '#666' },
  amountContainer: { alignItems: 'center', paddingVertical: 10, marginBottom: 10 },
  amountText: { fontSize: 64, fontWeight: 'bold' },
  helperText: { fontSize: 14, color: '#999', marginTop: 4 },
  inputContainer: { paddingHorizontal: 20, marginBottom: 20 },
  textInput: { backgroundColor: 'white', borderWidth: 1, borderColor: '#f0f0f0', borderRadius: 16, padding: 16, fontSize: 15, color: '#333' },
  numpad: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, justifyContent: 'center' },
  numKey: { width: '30%', aspectRatio: 2.2, backgroundColor: 'white', margin: '1.5%', borderRadius: 12, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 1 },
  numText: { fontSize: 24, fontWeight: '500', color: '#333' },
  submitBtn: { backgroundColor: '#cbbaf5', marginHorizontal: 20, marginTop: 15, paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  submitBtnReady: { backgroundColor: '#6b4eff' },
  submitBtnText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  bottomSpacer: { height: 120 },
  backBtn: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  backText: { color: '#6b4eff', fontSize: 16, fontWeight: '500' },
  confirmContent: { paddingHorizontal: 20 },
  confirmFriendCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', padding: 20, borderRadius: 20, marginBottom: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.02, shadowRadius: 8, elevation: 1 },
  avatarLarge: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  avatarTextLarge: { color: 'white', fontWeight: 'bold', fontSize: 22 },
  confirmToText: { fontSize: 12, color: '#999', marginBottom: 2 },
  confirmName: { fontSize: 18, fontWeight: 'bold', color: '#333', marginBottom: 2 },
  confirmHandle: { fontSize: 13, color: '#999' },
  detailsBlock: { backgroundColor: 'white', borderRadius: 20, paddingHorizontal: 20, marginBottom: 30 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  detailLabel: { fontSize: 14, color: '#666' },
  detailValue: { fontSize: 14, fontWeight: '600', color: '#333' },
  sendBtn: { backgroundColor: '#6b4eff', paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  sendBtnText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  successContainer: { flex: 1, backgroundColor: '#f8f9fc', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  successContent: { width: '100%', alignItems: 'center' },
  successIconBg: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#D4F5E1', justifyContent: 'center', alignItems: 'center', marginBottom: 24 },
  successTitle: { fontSize: 24, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 12 },
  successSubtitle: { fontSize: 15, color: '#666', textAlign: 'center', marginBottom: 8, paddingHorizontal: 20 },
  successNote: { fontSize: 15, color: '#999', fontStyle: 'italic', marginBottom: 24 },
  pendingBadge: { flexDirection: 'row', alignItems: 'center', marginBottom: 40 },
  pendingBadgeText: { color: '#F5A623', fontSize: 13, fontWeight: '600' },
  newTransactionBtn: { width: '100%', backgroundColor: '#6b4eff', paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  newTransactionText: { color: 'white', fontSize: 16, fontWeight: 'bold' }
});