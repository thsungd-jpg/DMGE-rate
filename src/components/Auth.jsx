import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { PBox, PBtn, PInput } from './ui';
import { Wordmark } from './Brand';
import { supabase } from '../utils/supabaseClient';
import './auth.css';

function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.9z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.9z" />
    </svg>
  );
}

const TITLES = {
  login: 'Welcome back',
  register: 'Create your account',
  forgot_password: 'Reset your password',
  update_password: 'Choose a new password',
};

/** The title in the scrapbook type: the last word is the glowing one ("Welcome <em>back</em>"). */
function Title({ text }) {
  const i = text.lastIndexOf(' ');
  return <>{text.slice(0, i + 1)}<em>{text.slice(i + 1)}</em></>;
}

const SUBMIT = {
  login: 'Sign in',
  register: 'Create account',
  forgot_password: 'Send reset link',
  update_password: 'Update password',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6; // Supabase's minimum for this project (the hint under the password says so too)

/** What each field still needs before the form can go, in the order the fields appear: the first one gets the focus. */
function fieldErrors(mode, form) {
  const e = {};
  if (mode === 'register' && !form.name.trim()) e.name = 'Add your name.';
  if (mode !== 'update_password') {
    const email = form.email.trim();
    if (!email) e.email = 'Add your email address.';
    else if (!EMAIL_RE.test(email)) e.email = "That email doesn't look right. Try name@studio.com.";
  }
  if (mode !== 'forgot_password') {
    if (!form.password) e.password = mode === 'login' ? 'Add your password.' : `Choose a password of at least ${MIN_PASSWORD} characters.`;
    else if (mode !== 'login' && form.password.length < MIN_PASSWORD) e.password = `Use at least ${MIN_PASSWORD} characters.`;
  }
  return e;
}

/** Supabase's messages in the product's own words. Anything not listed shows as Supabase wrote it, which is still better than nothing. */
function friendlyError(err) {
  const m = String(err?.message || '');
  const min = m.match(/at least (\d+) characters/i)?.[1];
  if (/invalid login credentials/i.test(m)) return "That email and password don't match an account. Check both, or reset your password below.";
  if (/already (been )?registered|already exists/i.test(m)) return 'There is already an account with this email. Sign in instead.';
  if (/email not confirmed/i.test(m)) return 'Confirm your email first: open the link in the email we sent when you signed up.';
  if (/rate limit|too many requests|only request this after/i.test(m)) return 'Too many tries in a row. Wait a few minutes, then try again.';
  if (/signups not allowed/i.test(m)) return "New accounts can't be made right now. Please try again later.";
  if (/database error|unexpected failure|internal server error/i.test(m)) return 'Something went wrong on our side. Please try again in a moment.';
  if (/different from the old password/i.test(m)) return 'Choose a password you have not used here before.';
  if (/weak|easy to guess|pwned/i.test(m)) return 'That password is too easy to guess. Try a longer one.';
  if (min) return `Use at least ${min} characters for your password.`;
  if (/invalid.*email|unable to validate email/i.test(m)) return "That email doesn't look right. Try name@studio.com.";
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(m)) return "Couldn't reach DMGE. Check your connection and try again.";
  return m || 'Something went wrong. Please try again.';
}

/**
 * variant "card": the sign-in card embedded in the landing's final chapter.
 * variant "page": standalone centered card (the Sign in page, and where the password-recovery link lands).
 * variant "bare": the form alone, for a dialog that titles itself (the guest's account step, src/app/GuestAccount.jsx); onModeChange says which form shows.
 * Each field has a real label, and a field that is missing or wrong says so under itself (aria-invalid + aria-describedby), with the focus moved to the
 * first one. What Supabase answers is shown above the button in plain words (friendlyError). The Supabase calls themselves are unchanged.
 */
export default function Auth({ onAuthSuccess, initialMode = 'login', variant = 'page', onModeChange }) {
  const [mode, setMode] = useState(initialMode); // 'login', 'register', 'forgot_password', 'update_password'
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errs, setErrs] = useState({}); // field by field, after a try to send the form
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const formRef = useRef(null);
  // each try to send with something missing moves the focus to the first field that needs it, as soon as the messages are in the page
  const [tries, setTries] = useState(0);
  useLayoutEffect(() => { if (tries) formRef.current?.querySelector('[aria-invalid="true"]')?.focus(); }, [tries]);
  const uid = useId();
  const ids = { name: `${uid}name`, email: `${uid}email`, password: `${uid}password`, hint: `${uid}hint` };

  // typing in a field clears what was said about it
  const setField = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errs[k]) setErrs((e) => { const next = { ...e }; delete next[k]; return next; });
  };
  const fieldProps = (k, hint) => ({
    id: ids[k],
    'aria-invalid': errs[k] ? true : undefined,
    'aria-describedby': (errs[k] ? `${ids[k]}-err` : hint) || undefined,
  });
  const fieldError = (k) => errs[k] && <p id={`${ids[k]}-err`} className="auth-field-err">{errs[k]}</p>;

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin }
      });
      if (authError) throw authError;
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const found = fieldErrors(mode, form);
    setErrs(found);
    if (Object.keys(found).length) {
      setTries((t) => t + 1);
      return;
    }
    setLoading(true);
    const email = form.email.trim(); // a space from autofill or a paste is not part of the address

    try {
      if (mode === 'login') {
        const { data, error: authError } = await supabase.auth.signInWithPassword({
          email,
          password: form.password,
        });
        if (authError) throw authError;
        onAuthSuccess(data.user);
      } else if (mode === 'register') {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password: form.password,
          options: { data: { name: form.name } }
        });
        if (authError) throw authError;

        if (data.user) {
           await supabase.from('profiles').insert([{
             user_id: data.user.id,
             data: {
               name: form.name,
               defaultBaseRate: 25,
               presets: [],
               branding: { companyName: "", logoBase64: "", surfaceColor: "", bgColor: "", textColor: "", accentColor: "" }
             }
           }]);
        }
        onAuthSuccess(data.user);
      } else if (mode === 'forgot_password') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (resetError) throw resetError;
        setMessage('Reset link sent. Check your email.');
      } else if (mode === 'update_password') {
        const { error: updateError } = await supabase.auth.updateUser({
          password: form.password
        });
        if (updateError) throw updateError;
        setMessage('Password updated. Signing you in…');

        // Give the user a moment to see the confirmation, then reveal the dashboard
        setTimeout(async () => {
          const { data } = await supabase.auth.getUser();
          onAuthSuccess(data.user);
        }, 2000);
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next) => { setMode(next); setErrs({}); setError(''); setMessage(''); onModeChange?.(next); }; // "bare": the dialog around the form titles itself by mode

  const formEl = (
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        {mode === 'register' && (
          <div style={{ marginBottom: 16 }}>
            <label className="lq-lbl auth-lbl" htmlFor={ids.name}>Full name</label>
            <PInput
              {...fieldProps('name')}
              value={form.name}
              onChange={setField('name')}
              placeholder="Your name"
              autoComplete="name"
            />
            {fieldError('name')}
          </div>
        )}

        {(mode === 'login' || mode === 'register' || mode === 'forgot_password') && (
          <div style={{ marginBottom: 16 }}>
            <label className="lq-lbl auth-lbl" htmlFor={ids.email}>Email</label>
            <PInput
              {...fieldProps('email')}
              type="email"
              value={form.email}
              onChange={setField('email')}
              placeholder="you@studio.com"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
            />
            {fieldError('email')}
          </div>
        )}

        {(mode === 'login' || mode === 'register' || mode === 'update_password') && (
          <div style={{ marginBottom: 20 }}>
            <label className="lq-lbl auth-lbl" htmlFor={ids.password}>{mode === 'update_password' ? 'New password' : 'Password'}</label>
            <PInput
              {...fieldProps('password', mode === 'login' ? undefined : ids.hint)}
              type="password"
              value={form.password}
              onChange={setField('password')}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
            {fieldError('password') || (mode !== 'login' && <div id={ids.hint} style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 8 }}>At least {MIN_PASSWORD} characters.</div>)}
            {mode === 'login' && (
              <button type="button" className="auth-link" onClick={() => switchMode('forgot_password')} style={{ marginTop: 10, marginLeft: 'auto', display: 'block' }}>
                Forgot password?
              </button>
            )}
          </div>
        )}

        {error && (
          <div role="alert" style={{ color: 'var(--danger)', background: 'var(--danger-soft)', borderRadius: 12, padding: '10px 14px', fontSize: 14, fontWeight: 500, marginBottom: 16 }}>
            {error}
          </div>
        )}

        {message && (
          <div role="status" style={{ color: 'var(--mint-deep)', background: 'var(--mint-soft)', borderRadius: 12, padding: '10px 14px', fontSize: 14, fontWeight: 500, marginBottom: 16 }}>
            {message}
          </div>
        )}

        <PBtn full color="var(--butter)" type="submit" disabled={loading} className="auth-go" style={{ marginBottom: 16 }}>
          {loading ? 'One moment…' : SUBMIT[mode]}
        </PBtn>

        {(mode === 'login' || mode === 'register') && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '4px 0 16px', color: 'var(--ink-2)', fontSize: 13 }}>
              <span style={{ height: 1, background: 'var(--line-strong)', flex: 1 }} />
              or
              <span style={{ height: 1, background: 'var(--line-strong)', flex: 1 }} />
            </div>

            <PBtn full color="var(--paper)" className="lq-btn--neutral" type="button" onClick={handleGoogleLogin} disabled={loading} style={{ marginBottom: 18 }}>
              <GoogleG /> Continue with Google
            </PBtn>
          </>
        )}

        <div style={{ textAlign: 'center', fontSize: 14, color: 'var(--ink-2)' }}>
          {mode === 'login' ? (
            <>New here? <button type="button" className="auth-link" onClick={() => switchMode('register')}>Create an account</button></>
          ) : mode === 'register' ? (
            <>Already have an account? <button type="button" className="auth-link" onClick={() => switchMode('login')}>Sign in</button></>
          ) : mode === 'update_password' ? null : (
            <>Back to <button type="button" className="auth-link" onClick={() => switchMode('login')}>sign in</button></>
          )}
        </div>
      </form>
  );

  // "bare": just the form, for a dialog that brings its own surface and title (the guest's "Keep this quote", src/app/GuestAccount.jsx)
  if (variant === 'bare') return <div className="auth-bare">{formEl}</div>;

  const Heading = variant === 'page' ? 'h1' : 'h2'; // the Sign in page's own heading; on the landing's card it sits under the page's
  const card = (
    <PBox bg="var(--paper)" className="auth-card" style={{ padding: 'clamp(22px, 5vw, 36px)', width: '100%', maxWidth: 460 }}>
      {variant === 'page' && (
        <div className="auth-mark">
          <Wordmark size={26} />
        </div>
      )}
      <Heading className="auth-title">
        <Title text={TITLES[mode]} />
      </Heading>
      {formEl}
    </PBox>
  );

  // The scrapbook world's page scope (.wp, src/world/pages.css): the inputs, buttons and paper tokens come from there. The standalone page sits on the scene (App draws it).
  if (variant === 'card') return <div className="wp wp--paper auth-wrap">{card}</div>;

  return (
    <main className="wp wp--paper auth-page">
      {card}
    </main>
  );
}
