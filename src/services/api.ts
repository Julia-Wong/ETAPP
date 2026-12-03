import { UserProfile } from '../types/models';
import {
    buildTransactionsAndSummaries,
    generateFriendCode,
    getAvatarColor,
    getInitials,
} from '../utils/formatters';
import { supabase } from './supabase';

export const ensureAndFetchUserProfile = async (authUser: any): Promise<UserProfile | null> => {
  if (!authUser?.id) return null;

  const { data: existingProfile, error: selectError } = await supabase
    .from('users')
    .select('id, name, email, friend_code')
    .eq('id', authUser.id)
    .maybeSingle();

  if (selectError) {
    console.log('Error querying user profile:', selectError.message);
  }

  if (existingProfile) {
    let code = existingProfile.friend_code;
    if (!code) {
      code = authUser.user_metadata?.friend_code || generateFriendCode();
      await supabase.from('users').update({ friend_code: code }).eq('id', authUser.id);
    }
    return {
      id: existingProfile.id,
      name: existingProfile.name,
      email: existingProfile.email || authUser.email || '',
      friend_code: code,
    };
  }

  const metaName = authUser.user_metadata?.name?.trim();
  const fallbackName = metaName || (authUser.email ? authUser.email.split('@')[0] : '');

  if (!fallbackName) {
    return null;
  }

  const code = authUser.user_metadata?.friend_code || generateFriendCode();
  const newProfile: UserProfile = {
    id: authUser.id,
    name: fallbackName,
    email: authUser.email || '',
    friend_code: code,
  };

  const { error: upsertError } = await supabase
    .from('users')
    .upsert([newProfile], { onConflict: 'id' });

  if (upsertError) {
    console.log('Auto-heal profile upsert error:', upsertError.message);
  }

  return newProfile;
};

export const fetchUserAppData = async (userId: string, readNotificationIds: string[]) => {
  const { data: friendshipRows, error: friendsErr } = await supabase
    .from('friendships')
    .select('user_id, friend_id')
    .or(`user_id.eq.${userId},friend_id.eq.${userId}`);

  if (friendsErr) {
    console.log('Error loading friendships:', friendsErr.message);
  }

  const friendIdSet = new Set<string>();
  if (friendshipRows) {
    friendshipRows.forEach((row: any) => {
      if (row.user_id && row.user_id !== userId) friendIdSet.add(row.user_id);
      if (row.friend_id && row.friend_id !== userId) friendIdSet.add(row.friend_id);
    });
  }

  const { data: txRows, error: txErr } = await supabase
    .from('transactions')
    .select('*')
    .or(`payer_id.eq.${userId},payee_id.eq.${userId}`)
    .order('created_at', { ascending: false });

  if (txErr) {
    console.log('Error loading transactions:', txErr.message);
  }

  const validTxRows = (txRows || []).filter((tx: any) => tx.status !== 'declined');

  validTxRows.forEach((tx: any) => {
    const otherId = tx.payer_id === userId ? tx.payee_id : tx.payer_id;
    if (otherId && otherId !== userId) friendIdSet.add(otherId);
  });

  const allOtherIds = Array.from(friendIdSet);
  const userMap: Record<string, any> = {};

  if (allOtherIds.length > 0) {
    const { data: userProfiles, error: profilesErr } = await supabase
      .from('users')
      .select('id, name, email, friend_code')
      .in('id', allOtherIds);

    if (profilesErr) {
      console.log('Error loading friend profiles:', profilesErr.message);
    }

    if (userProfiles) {
      userProfiles.forEach((u: any) => {
        userMap[u.id] = {
          id: u.id,
          name: u.name || 'User',
          email: u.email || '',
          code: u.friend_code || '',
          handle: u.email ? `@${u.email.split('@')[0]}` : u.friend_code || '@user',
          initials: getInitials(u.name || 'User'),
          color: getAvatarColor(u.id || u.name),
        };
      });
    }
  }

  return buildTransactionsAndSummaries(
    userId,
    allOtherIds,
    userMap,
    validTxRows,
    readNotificationIds
  );
};

export const confirmTransactionById = async (txId: string) => {
  return await supabase.from('transactions').update({ status: 'confirmed' }).eq('id', txId);
};

export const deleteTransactionById = async (txId: string) => {
  return await supabase.from('transactions').delete().eq('id', txId);
};

export const createPendingTransaction = async (params: {
  user?: UserProfile;
  payerId: string;
  payeeId: string;
  myUserId: string;
  friendId: string;
  amount: number;
  description: string;
}) => {
  if (params.user?.id && params.user?.name) {
    await supabase.from('users').upsert(
      [
        {
          id: params.user.id,
          name: params.user.name,
          email: params.user.email || '',
          friend_code: params.user.friend_code || null,
        },
      ],
      { onConflict: 'id' }
    );
  }

  const { error } = await supabase.from('transactions').insert([
    {
      payer_id: params.payerId,
      payee_id: params.payeeId,
      amount: params.amount,
      description: params.description,
      status: 'pending',
    },
  ]);

  if (error) {
    return { error };
  }

  const { data: existingFriendship } = await supabase
    .from('friendships')
    .select('id')
    .or(
      `and(user_id.eq.${params.myUserId},friend_id.eq.${params.friendId}),and(user_id.eq.${params.friendId},friend_id.eq.${params.myUserId})`
    );

  if (!existingFriendship || existingFriendship.length === 0) {
    await supabase
      .from('friendships')
      .insert([{ user_id: params.myUserId, friend_id: params.friendId }]);
  }

  return { error: null };
};

export const createSettlementTransaction = async (params: {
  payerId: string;
  payeeId: string;
  amount: number;
}) => {
  return await supabase.from('transactions').insert([
    {
      payer_id: params.payerId,
      payee_id: params.payeeId,
      amount: params.amount,
      description: 'Settled Up 🎉',
      status: 'completed',
    },
  ]);
};

export const fetchFallbackUsers = async (currentUid: string) => {
  const { data } = await supabase
    .from('users')
    .select('id, name, email, friend_code')
    .neq('id', currentUid);

  if (!data) return [];

  return data.map((u: any) => ({
    id: u.id,
    initials: getInitials(u.name || 'User'),
    name: u.name || 'User',
    handle: u.email ? `@${u.email.split('@')[0]}` : u.friend_code || '@user',
    color: getAvatarColor(u.id || u.name),
    code: u.friend_code || '',
  }));
};

export const fetchUserFriendCode = async (userId: string): Promise<string | null> => {
  const { data } = await supabase
    .from('users')
    .select('friend_code')
    .eq('id', userId)
    .maybeSingle();

  return data?.friend_code || null;
};

export const addFriendByCode = async (params: {
  myUserId: string;
  user?: UserProfile;
  myFriendCode?: string;
  formattedCode: string;
}) => {
  if (params.user?.id && params.user?.name) {
    await supabase.from('users').upsert(
      [
        {
          id: params.user.id,
          name: params.user.name,
          email: params.user.email || '',
          friend_code: params.user.friend_code || params.myFriendCode,
        },
      ],
      { onConflict: 'id' }
    );
  }

  const { data: friendUser, error: searchError } = await supabase
    .from('users')
    .select('id, name, email, friend_code')
    .ilike('friend_code', params.formattedCode)
    .maybeSingle();

  if (searchError) {
    return { status: 'error' as const, message: searchError.message };
  }

  if (!friendUser) {
    return {
      status: 'not_found' as const,
      message: `No user found with friend code ${params.formattedCode}.`,
    };
  }

  if (friendUser.id === params.myUserId) {
    return { status: 'self' as const, message: "You can't add yourself as a friend." };
  }

  const { data: existingRows } = await supabase
    .from('friendships')
    .select('id')
    .or(
      `and(user_id.eq.${params.myUserId},friend_id.eq.${friendUser.id}),and(user_id.eq.${friendUser.id},friend_id.eq.${params.myUserId})`
    );

  if (existingRows && existingRows.length > 0) {
    return {
      status: 'already_friends' as const,
      friendName: friendUser.name,
      message: `${friendUser.name} is already in your friends list!`,
    };
  }

  const { error: insertError } = await supabase
    .from('friendships')
    .insert([{ user_id: params.myUserId, friend_id: friendUser.id }]);

  if (insertError) {
    return { status: 'error' as const, message: insertError.message };
  }

  return {
    status: 'added' as const,
    friendName: friendUser.name,
    message: `You and ${friendUser.name} are now connected.`,
  };
};