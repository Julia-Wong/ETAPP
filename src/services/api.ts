import { UserProfile } from '../types/models';
import {
  buildTransactionsAndSummaries,
  formatFriendCodeDisplay,
  generateFriendCode,
  getAvatarColor,
  getInitials,
  normalizeFriendCodeCore,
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
    let code = formatFriendCodeDisplay(existingProfile.friend_code);
    if (!code) {
      code =
        formatFriendCodeDisplay(authUser.user_metadata?.friend_code) || generateFriendCode();
      await supabase.from('users').update({ friend_code: code }).eq('id', authUser.id);
    } else if (code !== existingProfile.friend_code) {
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

  const code =
    formatFriendCodeDisplay(authUser.user_metadata?.friend_code) || generateFriendCode();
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
        const displayCode = formatFriendCodeDisplay(u.friend_code);
        userMap[u.id] = {
          id: u.id,
          name: u.name || 'User',
          email: u.email || '',
          code: displayCode,
          handle: u.email ? `@${u.email.split('@')[0]}` : displayCode || '@user',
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
    const payload: Record<string, any> = {
      id: params.user.id,
      name: params.user.name,
      email: params.user.email || '',
    };
    const cleanCode = formatFriendCodeDisplay(params.user.friend_code);
    if (cleanCode) {
      payload.friend_code = cleanCode;
    }
    await supabase.from('users').upsert([payload], { onConflict: 'id' });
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

  return data.map((u: any) => {
    const displayCode = formatFriendCodeDisplay(u.friend_code);
    return {
      id: u.id,
      initials: getInitials(u.name || 'User'),
      name: u.name || 'User',
      handle: u.email ? `@${u.email.split('@')[0]}` : displayCode || '@user',
      color: getAvatarColor(u.id || u.name),
      code: displayCode,
    };
  });
};

export const fetchUserFriendCode = async (userId: string): Promise<string | null> => {
  const { data } = await supabase
    .from('users')
    .select('friend_code')
    .eq('id', userId)
    .maybeSingle();

  if (data?.friend_code) {
    return formatFriendCodeDisplay(data.friend_code);
  }
  return null;
};

export const addFriendByCode = async (params: {
  myUserId?: string | null;
  user?: UserProfile;
  myFriendCode?: string;
  formattedCode: string;
}) => {
  // 1. Resolve the current user's ID reliably from props or live Supabase session
  let currentUserId = params.myUserId || params.user?.id || null;
  if (!currentUserId) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    currentUserId = session?.user?.id || null;
  }

  if (!currentUserId) {
    return {
      status: 'error' as const,
      message: 'Could not verify your active session. Please log out and sign back in.',
    };
  }

  // 2. Ensure the current user exists in public.users without overwriting an existing friend_code with empty string
  const { data: myRow } = await supabase
    .from('users')
    .select('id, friend_code')
    .eq('id', currentUserId)
    .maybeSingle();

  if (!myRow && params.user?.name) {
    const validOwnCode =
      formatFriendCodeDisplay(params.user.friend_code) ||
      formatFriendCodeDisplay(params.myFriendCode || '') ||
      generateFriendCode();

    await supabase.from('users').upsert(
      [
        {
          id: currentUserId,
          name: params.user.name,
          email: params.user.email || '',
          friend_code: validOwnCode,
        },
      ],
      { onConflict: 'id' }
    );
  }

  // 3. Normalize the target friend code (strip '#', spaces, and symbols)
  const targetCore = normalizeFriendCodeCore(params.formattedCode);
  if (!targetCore) {
    return {
      status: 'not_found' as const,
      message: 'Please enter a valid friend code (e.g. #A1B2C3).',
    };
  }

  // Check if the user entered their own friend code
  const myOwnCore = normalizeFriendCodeCore(
    myRow?.friend_code || params.myFriendCode || params.user?.friend_code || ''
  );
  if (myOwnCore && targetCore === myOwnCore) {
    return {
      status: 'self' as const,
      message: "You can't add yourself as a friend.",
    };
  }

  let matchedFriend: { id: string; name: string; email: string; friend_code: string } | null =
    null;

  // Strategy A: Try calling the RLS-bypassing RPC function if created in Supabase
  const { data: rpcRows, error: rpcError } = await supabase.rpc('lookup_user_by_friend_code', {
    search_code: targetCore,
  });

  if (!rpcError && Array.isArray(rpcRows) && rpcRows.length > 0) {
    matchedFriend = rpcRows[0];
  }

  // Strategy B: Wildcard ilike search on public.users (avoids '#' URL-encoding issues & handles with/without '#')
  if (!matchedFriend) {
    const { data: ilikeRows, error: ilikeError } = await supabase
      .from('users')
      .select('id, name, email, friend_code')
      .ilike('friend_code', `%${targetCore}%`)
      .limit(10);

    if (ilikeError) {
      console.log('Friend code ilike search error:', ilikeError.message);
    }

    if (ilikeRows && ilikeRows.length > 0) {
      const exactMatch = ilikeRows.find(
        (u: any) => normalizeFriendCodeCore(u.friend_code) === targetCore
      );
      matchedFriend = exactMatch || ilikeRows[0];
    }
  }

  // Strategy C: Full table scan with JavaScript normalization + RLS diagnostic check
  if (!matchedFriend) {
    const { data: allVisibleUsers, error: scanError } = await supabase
      .from('users')
      .select('id, name, email, friend_code');

    if (scanError) {
      return {
        status: 'error' as const,
        message: `Database query failed: ${scanError.message}`,
      };
    }

    if (allVisibleUsers && allVisibleUsers.length > 0) {
      const found = allVisibleUsers.find(
        (u: any) => normalizeFriendCodeCore(u.friend_code) === targetCore
      );
      if (found) {
        matchedFriend = found;
      } else {
        const otherUsersCount = allVisibleUsers.filter(
          (u: any) => u.id !== currentUserId
        ).length;

        if (otherUsersCount === 0) {
          return {
            status: 'error' as const,
            message:
              'Supabase Row Level Security (RLS) is blocking your app from viewing other users in public.users. Please run the SELECT policy SQL in your Supabase SQL Editor.',
          };
        }
      }
    }
  }

  if (!matchedFriend) {
    return {
      status: 'not_found' as const,
      message: `No user found with friend code #${targetCore}. Make sure the code exists in your public.users table.`,
    };
  }

  if (matchedFriend.id === currentUserId) {
    return {
      status: 'self' as const,
      message: "You can't add yourself as a friend.",
    };
  }

  // 4. Check if friendship already exists in either direction
  const { data: existingRows } = await supabase
    .from('friendships')
    .select('id')
    .or(
      `and(user_id.eq.${currentUserId},friend_id.eq.${matchedFriend.id}),and(user_id.eq.${matchedFriend.id},friend_id.eq.${currentUserId})`
    );

  if (existingRows && existingRows.length > 0) {
    return {
      status: 'already_friends' as const,
      friendName: matchedFriend.name,
      message: `${matchedFriend.name} is already in your friends list!`,
    };
  }

  // 5. Insert the friendship link
  const { error: insertError } = await supabase
    .from('friendships')
    .insert([{ user_id: currentUserId, friend_id: matchedFriend.id }]);

  if (insertError) {
    return { status: 'error' as const, message: insertError.message };
  }

  return {
    status: 'added' as const,
    friendName: matchedFriend.name,
    message: `You and ${matchedFriend.name} are now connected.`,
  };
};