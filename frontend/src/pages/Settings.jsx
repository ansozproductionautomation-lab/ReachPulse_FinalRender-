import { useEffect, useState } from 'react';

// ASSUMPTIONS: adjust these two lines to match how your app calls the API.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';
const getToken = () => localStorage.getItem('token') || '';

async function api(path, options = {}) {
  const response = await fetch(`${API_URL}/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) {
    throw new Error(data.error || data.message || `Request failed (HTTP ${response.status}).`);
  }
  return data;
}

const card = {
  background: '#fff',
  border: '1px solid #e5e7eb',
  borderRadius: 16,
  padding: 24,
  marginBottom: 24,
};
const input = {
  width: '100%',
  padding: '12px 14px',
  border: '1px solid #d1d5db',
  borderRadius: 10,
  fontSize: 15,
  boxSizing: 'border-box',
};
const label = { display: 'block', fontWeight: 600, margin: '14px 0 6px' };
const button = {
  marginTop: 18,
  padding: '12px 20px',
  background: '#0a8f5a',
  color: '#fff',
  border: 0,
  borderRadius: 10,
  fontWeight: 600,
  cursor: 'pointer',
};

function Notice({ state }) {
  if (!state) return null;
  return (
    <p style={{ marginTop: 12, color: state.ok ? '#0a8f5a' : '#b91c1c' }}>{state.text}</p>
  );
}

export default function Settings() {
  const [me, setMe] = useState(null);
  const [name, setName] = useState('');
  const [profileMsg, setProfileMsg] = useState(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState(null);

  useEffect(() => {
    api('/auth/me')
      .then((data) => {
        setMe(data.user);
        setName(data.user.name || '');
      })
      .catch((error) => setProfileMsg({ ok: false, text: error.message }));
  }, []);

  async function saveProfile(event) {
    event.preventDefault();
    setProfileMsg(null);
    try {
      const data = await api('/auth/me', { method: 'PATCH', body: JSON.stringify({ name }) });
      setMe(data.user);
      setProfileMsg({ ok: true, text: 'Profile saved.' });
    } catch (error) {
      setProfileMsg({ ok: false, text: error.message });
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setPasswordMsg(null);

    if (newPassword !== confirmPassword) {
      setPasswordMsg({ ok: false, text: 'New passwords do not match.' });
      return;
    }

    try {
      await api('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg({ ok: true, text: 'Password changed.' });
    } catch (error) {
      setPasswordMsg({ ok: false, text: error.message });
    }
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '32px 16px' }}>
      <h1>Settings</h1>
      <p style={{ color: '#6b7280' }}>Manage your profile and password.</p>

      <form style={card} onSubmit={saveProfile}>
        <h2>Profile</h2>

        <label style={label} htmlFor="name">Full name</label>
        <input id="name" style={input} value={name} onChange={(e) => setName(e.target.value)} />

        <label style={label} htmlFor="email">Email</label>
        <input id="email" style={{ ...input, background: '#f3f4f6' }} value={me?.email || ''} disabled />

        <label style={label} htmlFor="role">Role</label>
        <input id="role" style={{ ...input, background: '#f3f4f6' }} value={me?.role || ''} disabled />

        <button style={button} type="submit">Save profile</button>
        <Notice state={profileMsg} />
      </form>

      <form style={card} onSubmit={changePassword}>
        <h2>Change password</h2>

        <label style={label} htmlFor="current">Current password</label>
        <input
          id="current"
          type="password"
          style={input}
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          autoComplete="current-password"
        />

        <label style={label} htmlFor="new">New password (min 8 characters)</label>
        <input
          id="new"
          type="password"
          style={input}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          autoComplete="new-password"
        />

        <label style={label} htmlFor="confirm">Confirm new password</label>
        <input
          id="confirm"
          type="password"
          style={input}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
        />

        <button style={button} type="submit">Change password</button>
        <Notice state={passwordMsg} />
      </form>
    </div>
  );
}