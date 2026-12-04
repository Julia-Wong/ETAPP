import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, SafeAreaView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { supabase } from '../services/supabase';
import { formatFriendCodeDisplay, generateFriendCode } from '../utils/formatters';

export default function AuthScreen({
  onLogin,
  onSignupFlowChange,
  startOnCompleteProfile = false,
}: any) {
  const [view, setView] = useState<'landing' | 'login' | 'signup' | 'welcome' | 'completeProfile'>(
    startOnCompleteProfile ? 'completeProfile' : 'landing'
  );
  const [showPassword, setShowPassword] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [friendCode, setFriendCode] = useState('');
  const [userId, setUserId] = useState('');
  const [requiresEmailVerification, setRequiresEmailVerification] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const displayFirstName = fullName.trim() ? fullName.trim().split(' ')[0] : '';

  const handleCopyWelcomeCode = async () => {
    if (!friendCode) return;
    try {
      await Clipboard.setStringAsync(friendCode);
      Alert.alert('Copied!', `Your friend code ${friendCode} has been copied.`);
    } catch {
      Alert.alert('Error', 'Could not copy friend code.');
    }
  };

  const handleFinishLogin = async () => {
    if (onSignupFlowChange) onSignupFlowChange(false);

    if (requiresEmailVerification) {
      setView('login');
      return;
    }

    onLogin({
      id: userId,
      name: fullName.trim(),
      email: email.trim().toLowerCase(),
      friend_code: formatFriendCodeDisplay(friendCode),
    });
  };

  const handleSignUp = async () => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      Alert.alert('Missing Name', 'Please enter your full name.');
      return;
    }
    if (!trimmedEmail || !password) {
      Alert.alert('Missing Fields', 'Please enter your email and password.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Weak Password', 'Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    if (onSignupFlowChange) onSignupFlowChange(true);

    try {
      const randomCode = generateFriendCode();

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            name: trimmedName,
            friend_code: randomCode,
          },
        },
      });

      if (authError) {
        if (onSignupFlowChange) onSignupFlowChange(false);
        Alert.alert('Sign Up Failed', authError.message);
        return;
      }

      if (!authData.user) {
        if (onSignupFlowChange) onSignupFlowChange(false);
        Alert.alert('Sign Up Failed', 'No user was returned from Supabase.');
        return;
      }

      setFriendCode(randomCode);
      setUserId(authData.user.id);

      const { error: dbError } = await supabase.from('users').upsert(
        [
          {
            id: authData.user.id,
            name: trimmedName,
            email: trimmedEmail,
            friend_code: randomCode,
          },
        ],
        { onConflict: 'id' }
      );

      if (dbError) {
        console.log('Direct public.users upsert warning:', dbError.message);
        const { data: triggerRow } = await supabase
          .from('users')
          .select('id, friend_code')
          .eq('id', authData.user.id)
          .maybeSingle();

        if (!triggerRow) {
          Alert.alert(
            'Database Permission Notice',
            `Your login was created, but public.users rejected the profile row (${dbError.message}). Make sure you ran the SQL RLS script in your Supabase SQL Editor.`
          );
        } else if (triggerRow.friend_code) {
          setFriendCode(formatFriendCodeDisplay(triggerRow.friend_code));
        }
      } else {
        // Verify exact friend_code stored in public.users
        const { data: savedRow } = await supabase
          .from('users')
          .select('friend_code')
          .eq('id', authData.user.id)
          .maybeSingle();

        if (savedRow?.friend_code) {
          setFriendCode(formatFriendCodeDisplay(savedRow.friend_code));
        }
      }

      if (!authData.session) {
        setRequiresEmailVerification(true);
        Alert.alert(
          'Email Confirmation Active',
          'Your account was created! Note: "Confirm email" is currently enabled in your Supabase Auth settings, so you must either confirm your email link or turn off "Confirm email" in Supabase -> Authentication -> Providers -> Email before logging in.'
        );
      } else {
        setRequiresEmailVerification(false);
      }

      setView('welcome');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogin = async () => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      Alert.alert('Missing Fields', 'Please enter your email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        if (error.message.toLowerCase().includes('email not confirmed')) {
          Alert.alert(
            'Email Not Confirmed',
            'Supabase blocked login because "Confirm email" is turned on in your Supabase dashboard. Go to Supabase -> Authentication -> Providers -> Email and toggle OFF "Confirm email".'
          );
        } else {
          Alert.alert('Sign In Failed', error.message);
        }
        return;
      }

      if (!data.user) {
        Alert.alert('Error', 'Unable to find your account.');
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from('users')
        .select('id, name, email, friend_code')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profileError) {
        console.log('Profile fetch warning:', profileError.message);
      }

      if (profile) {
        let code = formatFriendCodeDisplay(profile.friend_code);
        if (!code) {
          code =
            formatFriendCodeDisplay(data.user.user_metadata?.friend_code) ||
            generateFriendCode();
          await supabase.from('users').update({ friend_code: code }).eq('id', data.user.id);
        } else if (code !== profile.friend_code) {
          await supabase.from('users').update({ friend_code: code }).eq('id', data.user.id);
        }

        onLogin({
          id: profile.id,
          name: profile.name,
          email: profile.email || trimmedEmail,
          friend_code: code,
        });
        return;
      }

      const metaName = data.user.user_metadata?.name?.trim();
      const metaCode =
        formatFriendCodeDisplay(data.user.user_metadata?.friend_code) || generateFriendCode();

      if (metaName) {
        const recoveredProfile = {
          id: data.user.id,
          name: metaName,
          email: data.user.email || trimmedEmail,
          friend_code: metaCode,
        };

        const { error: healError } = await supabase
          .from('users')
          .upsert([recoveredProfile], { onConflict: 'id' });

        if (healError) {
          Alert.alert(
            'Database Sync Error',
            'Could not save your profile to public.users: ' + healError.message
          );
        }

        onLogin(recoveredProfile);
        return;
      }

      setUserId(data.user.id);
      setView('completeProfile');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveProfile = async () => {
    const name = fullName.trim();

    if (!name) {
      Alert.alert('Missing Name', 'Please enter your name.');
      return;
    }

    setIsSubmitting(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user || !user.email) {
        Alert.alert('Session Expired', 'Please sign in again.');
        setView('login');
        return;
      }

      const randomCode =
        formatFriendCodeDisplay(user.user_metadata?.friend_code) || generateFriendCode();

      const { error: saveError } = await supabase.from('users').upsert(
        {
          id: user.id,
          name,
          email: user.email,
          friend_code: randomCode,
        },
        { onConflict: 'id' }
      );

      if (saveError) {
        Alert.alert('Error', 'Could not save profile to database: ' + saveError.message);
        return;
      }

      setUserId(user.id);
      setEmail(user.email);
      setFriendCode(randomCode);
      setRequiresEmailVerification(false);
      setView('welcome');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (view === 'completeProfile') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Complete Your Profile</Text>
          <Text style={styles.subtitle}>Just one more step before you start splitting!</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.inputLabel}>YOUR NAME</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your full name"
            placeholderTextColor="#999"
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
          />
        </View>

        <View style={styles.bottomFixed}>
          <TouchableOpacity
            style={styles.primaryBtnPurple}
            onPress={handleSaveProfile}
            disabled={isSubmitting}
          >
            <Text style={styles.primaryBtnPurpleText}>
              {isSubmitting ? 'Saving...' : 'Continue'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (view === 'landing') {
    return (
      <View style={styles.landingContainer}>
        <View style={styles.landingContent}>
          <View style={styles.logoBox}>
            <Text style={styles.logoEmoji}>💸</Text>
          </View>
          <Text style={styles.appName}>Tab</Text>
          <Text style={styles.tagline}>Split expenses, not friendships.</Text>
          <View style={styles.pillRow}>
            <View style={styles.pill}>
              <Text style={styles.pillText}>Track debts</Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>Request money</Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>Settle up</Text>
            </View>
          </View>
        </View>
        <View style={styles.landingBottom}>
          <TouchableOpacity style={styles.primaryBtnWhite} onPress={() => setView('signup')}>
            <Text style={styles.primaryBtnWhiteText}>Create Account</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryBtn} onPress={() => setView('login')}>
            <Text style={styles.secondaryBtnText}>Log In</Text>
          </TouchableOpacity>
          <Text style={styles.termsText}>
            By continuing you agree to our Terms & Privacy Policy
          </Text>
        </View>
      </View>
    );
  }

  if (view === 'login') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => setView('landing')}>
            <Ionicons name="chevron-back" size={20} color="#6b4eff" />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Sign in to your account.</Text>
        </View>
        <View style={styles.form}>
          <Text style={styles.inputLabel}>EMAIL</Text>
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor="#999"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Text style={styles.inputLabel}>PASSWORD</Text>
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Your password"
              placeholderTextColor="#999"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color="#999"
              />
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.bottomFixed}>
          <TouchableOpacity
            style={styles.primaryBtnPurple}
            onPress={handleLogin}
            disabled={isSubmitting}
          >
            <Text style={styles.primaryBtnPurpleText}>
              {isSubmitting ? 'Signing In...' : 'Sign In'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (view === 'signup') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => setView('landing')}>
            <Ionicons name="chevron-back" size={20} color="#6b4eff" />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>Takes about 30 seconds.</Text>
        </View>
        <View style={styles.form}>
          <Text style={styles.inputLabel}>FULL NAME</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your full name"
            placeholderTextColor="#999"
            value={fullName}
            onChangeText={setFullName}
          />
          <Text style={styles.inputLabel}>EMAIL</Text>
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor="#999"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Text style={styles.inputLabel}>PASSWORD</Text>
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="At least 6 characters"
              placeholderTextColor="#999"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color="#999"
              />
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.bottomFixed}>
          <TouchableOpacity
            style={styles.primaryBtnPurple}
            onPress={handleSignUp}
            disabled={isSubmitting}
          >
            <Text style={styles.primaryBtnPurpleText}>
              {isSubmitting ? 'Creating Account...' : 'Create Account'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (view === 'welcome') {
    return (
      <SafeAreaView style={styles.containerCenter}>
        <View style={styles.welcomeContent}>
          <View style={styles.starIconBg}>
            <Ionicons name="sparkles-outline" size={32} color="#6b4eff" />
          </View>
          <Text style={styles.welcomeTitle}>
            Welcome{displayFirstName ? `, ${displayFirstName}` : ''}!
          </Text>
          <Text style={styles.welcomeSubtitle}>
            Your unique friend code has been saved to the database. Share it so friends can add
            you.
          </Text>
          <View style={styles.welcomeCodeCard}>
            <Text style={styles.welcomeCodeLabel}>YOUR FRIEND CODE</Text>
            <Text style={styles.welcomeCodeValue}>{friendCode}</Text>
            <TouchableOpacity style={styles.welcomeCopyBtn} onPress={handleCopyWelcomeCode}>
              <Ionicons name="copy-outline" size={16} color="white" style={{ marginRight: 6 }} />
              <Text style={styles.welcomeCopyText}>Copy Code</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.welcomeNoteCard}>
            <Text style={styles.welcomeNoteText}>
              📌 Save this code! Friends use it to add you. You can always find it in your Friends
              & Profile tabs.
            </Text>
          </View>
        </View>
        <View style={styles.bottomFixed}>
          <TouchableOpacity style={styles.primaryBtnPurple} onPress={handleFinishLogin}>
            <Text style={styles.primaryBtnPurpleText}>
              {requiresEmailVerification ? 'Go to Sign In' : 'Start Splitting 🎉'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  landingContainer: { flex: 1, backgroundColor: '#6b4eff', justifyContent: 'space-between' },
  landingContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  logoBox: {
    width: 80,
    height: 80,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  logoEmoji: { fontSize: 40 },
  appName: { fontSize: 42, fontWeight: 'bold', color: 'white', marginBottom: 12 },
  tagline: { fontSize: 16, color: 'rgba(255,255,255,0.9)', marginBottom: 30 },
  pillRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  pillText: { color: 'white', fontSize: 13, fontWeight: '600' },
  landingBottom: { paddingHorizontal: 20, paddingBottom: 50 },
  primaryBtnWhite: {
    backgroundColor: 'white',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  primaryBtnWhiteText: { color: '#6b4eff', fontSize: 16, fontWeight: 'bold' },
  secondaryBtn: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 24,
  },
  secondaryBtnText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  termsText: { textAlign: 'center', color: 'rgba(255,255,255,0.6)', fontSize: 12 },
  container: { flex: 1, backgroundColor: '#ffffff' },
  header: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20 },
  backBtn: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  backText: { color: '#6b4eff', fontSize: 16, fontWeight: '500' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 8 },
  subtitle: { fontSize: 15, color: '#999' },
  form: { paddingHorizontal: 20, marginTop: 10 },
  inputLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#666',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 16,
    padding: 16,
    fontSize: 16,
    color: '#333',
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  passwordInput: { flex: 1, paddingVertical: 16, fontSize: 16, color: '#333' },
  bottomFixed: { position: 'absolute', bottom: 40, left: 20, right: 20 },
  primaryBtnPurple: {
    backgroundColor: '#6b4eff',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  primaryBtnPurpleText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  containerCenter: { flex: 1, backgroundColor: '#ffffff', alignItems: 'center' },
  welcomeContent: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    width: '100%',
  },
  starIconBg: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F0EFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  welcomeTitle: { fontSize: 28, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 12 },
  welcomeSubtitle: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 40,
  },
  welcomeCodeCard: {
    backgroundColor: '#6b4eff',
    borderRadius: 24,
    padding: 30,
    alignItems: 'center',
    width: '100%',
    marginBottom: 24,
  },
  welcomeCodeLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
    marginBottom: 8,
  },
  welcomeCodeValue: {
    color: 'white',
    fontSize: 44,
    fontWeight: 'bold',
    letterSpacing: 2,
    marginBottom: 24,
  },
  welcomeCopyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  welcomeCopyText: { color: 'white', fontWeight: 'bold', fontSize: 14 },
  welcomeNoteCard: { backgroundColor: '#FFFBE6', padding: 20, borderRadius: 16, width: '100%' },
  welcomeNoteText: { color: '#B86B11', fontSize: 13, lineHeight: 20, textAlign: 'center' },
});