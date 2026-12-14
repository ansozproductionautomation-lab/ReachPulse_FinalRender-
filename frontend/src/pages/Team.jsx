import { Fragment, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { PAGES, DEFAULT_PERMISSIONS } from "../lib/permissions";

// Shared Tailwind class strings (ReachPulse green: #0b8a52, hover #076b3f, mint #e3f6ec)
const input =
  "w-full rounded-lg border border-[#d7e0db] bg-white px-3 py-2.5 text-[15px] font-normal text-[#14231b] " +
  "placeholder:text-[#8a998f] focus-visible:border-[#0b8a52] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#e3f6ec]";
const label = "flex flex-col gap-1.5 text-sm font-semibold text-[#14231b]";
const primaryBtn =
  "rounded-lg bg-[#0b8a52] px-4 py-2.5 font-semibold text-white hover:bg-[#076b3f] " +
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#e3f6ec] disabled:cursor-not-allowed disabled:opacity-60";
const ghostBtn =
  "rounded-lg border border-[#d7e0db] bg-transparent px-3 py-1.5 text-sm font-semibold text-[#076b3f] " +
  "hover:bg-[#e3f6ec] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#e3f6ec]";
const card = "mb-5 rounded-xl border border-[#d7e0db] bg-white p-5";
const errorBox = "rounded-lg bg-[#fdecea] px-3 py-2.5 text-sm text-[#b3261e]";
const th = "border-b border-[#d7e0db] px-2.5 py-2 text-left text-xs font-semibold uppercase tracking-wide text-[#5b6b62]";
const td = "border-b border-[#d7e0db] px-2.5 py-3";

// On/off switch for one page.
function Toggle({ checked, onChange, text }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#d7e0db] bg-white px-3 py-2.5 hover:bg-gray-50">
      <span className="text-sm font-medium text-[#14231b]">{text}</span>
      <span className="relative inline-flex h-6 w-11 shrink-0">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span className="absolute inset-0 rounded-full bg-gray-300 transition peer-checked:bg-[#0b8a52] peer-focus-visible:ring-4 peer-focus-visible:ring-[#e3f6ec]" />
        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

// The list of page switches.
function PermissionGrid({ value, onChange }) {
  const toggle = (key, on) =>
    onChange(on ? [...new Set([...value, key])] : value.filter((k) => k !== key));

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold text-[#14231b]">Page access</span>
        <div className="flex gap-3 text-xs font-semibold">
          <button
            type="button"
            onClick={() => onChange(PAGES.map((p) => p.key))}
            className="text-[#076b3f] hover:underline"
          >
            Select all
          </button>
          <button type="button" onClick={() => onChange([])} className="text-[#5b6b62] hover:underline">
            Clear
          </button>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {PAGES.map((page) => (
          <Toggle
            key={page.key}
            text={page.label}
            checked={value.includes(page.key)}
            onChange={(on) => toggle(page.key, on)}
          />
        ))}
      </div>
    </div>
  );
}

// Admin-only page: create accounts, choose what each person can open, switch them on/off.
export default function Team() {
  const { user, authFetch } = useAuth();
  const [users, setUsers] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", role: "agent", password: "", permissions: DEFAULT_PERMISSIONS });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(null); // { email, password } shown once
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(null); // { id, permissions }
  const [savingAccess, setSavingAccess] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await authFetch("/api/users");
      setUsers(d.users);
      setLoadError("");
    } catch (err) {
      setLoadError(err.message);
    }
  }, [authFetch]);

  useEffect(() => { load(); }, [load]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const create = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const body = { ...form, permissions: form.role === "agent" ? form.permissions : undefined };
      const d = await authFetch("/api/users", { method: "POST", body: JSON.stringify(body) });
      setShown({ email: d.user.email, password: d.temporaryPassword });
      setCopied(false);
      setForm({ name: "", email: "", role: "agent", password: "", permissions: DEFAULT_PERMISSIONS });
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (u) => {
    try {
      await authFetch(`/api/users/${u.id}`, { method: "PATCH", body: JSON.stringify({ active: !u.active }) });
      load();
    } catch (err) {
      setLoadError(err.message);
    }
  };

  const resetPassword = async (u) => {
    try {
      const d = await authFetch(`/api/users/${u.id}/reset-password`, { method: "POST", body: JSON.stringify({}) });
      setShown({ email: u.email, password: d.temporaryPassword });
      setCopied(false);
    } catch (err) {
      setLoadError(err.message);
    }
  };

  const saveAccess = async () => {
    setSavingAccess(true);
    try {
      await authFetch(`/api/users/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ permissions: editing.permissions }),
      });
      setEditing(null);
      load();
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setSavingAccess(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shown.password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-5 pb-16 pt-8 text-[#14231b]">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="mb-1 text-3xl font-bold tracking-tight">Team</h1>
          <p className="text-[#5b6b62]">
            Only admins can create accounts. Choose which pages each person can open, and share the password yourself.
          </p>
        </div>
        <Link to="/dashboard" className="font-semibold text-[#076b3f] hover:underline">
          ← Back to dashboard
        </Link>
      </header>

      {shown && (
        <div
          role="status"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0b8a52] bg-[#e3f6ec] px-4 py-3.5"
        >
          <div>
            Password for <strong>{shown.email}</strong>:{" "}
            <code className="select-all rounded-md bg-white px-2 py-0.5 text-[15px]">{shown.password}</code>
            <span className="text-[13px] text-[#5b6b62]"> Shown only once. Copy it now.</span>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={copy} className={primaryBtn + " !py-1.5 text-sm"}>
              {copied ? "Copied" : "Copy"}
            </button>
            <button type="button" onClick={() => setShown(null)} className={ghostBtn}>
              Done
            </button>
          </div>
        </div>
      )}

      <section className={card}>
        <h2 className="mb-4 text-lg font-semibold">Add a team member</h2>
        <form onSubmit={create} noValidate className="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-2">
          <label className={label}>
            Full name
            <input name="name" value={form.name} onChange={onChange} required className={input} />
          </label>
          <label className={label}>
            Email
            <input name="email" type="email" value={form.email} onChange={onChange} required className={input} />
          </label>
          <label className={label}>
            Role
            <select name="role" value={form.role} onChange={onChange} className={input}>
              <option value="agent">Agent</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label className={label}>
            Password
            <input
              name="password"
              type="text"
              autoComplete="off"
              value={form.password}
              onChange={onChange}
              placeholder="Leave empty to generate one"
              className={input}
            />
          </label>

          <div className="sm:col-span-2">
            {form.role === "agent" ? (
              <PermissionGrid
                value={form.permissions}
                onChange={(permissions) => setForm({ ...form, permissions })}
              />
            ) : (
              <p className="rounded-lg bg-[#e3f6ec] px-3 py-2.5 text-sm text-[#076b3f]">
                Admins can open every page, including Team.
              </p>
            )}
          </div>

          {error && (
            <p role="alert" className={errorBox + " sm:col-span-2"}>
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className={primaryBtn + " sm:col-span-2"}>
            {busy ? "Creating…" : "Create account"}
          </button>
        </form>
      </section>

      <section className={card}>
        <h2 className="mb-4 text-lg font-semibold">Accounts</h2>
        {loadError && (
          <p role="alert" className={errorBox + " mb-3"}>
            {loadError}
          </p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={th}>Name</th>
                <th className={th}>Email</th>
                <th className={th}>Role</th>
                <th className={th}>Access</th>
                <th className={th}>Status</th>
                <th className={th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isMe = u.id === user.id;
                const isAdmin = u.role === "admin";
                const isEditing = editing?.id === u.id;
                return (
                  <Fragment key={u.id}>
                    <tr>
                      <td className={td}>
                        {u.name}
                        {isMe && <span className="text-[#5b6b62]"> (you)</span>}
                      </td>
                      <td className={td}>{u.email}</td>
                      <td className={td + " capitalize"}>{u.role}</td>
                      <td className={td + " text-[#5b6b62]"}>
                        {isAdmin ? "All pages" : `${u.permissions.length} of ${PAGES.length} pages`}
                      </td>
                      <td className={td}>
                        <span
                          className={
                            "inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold " +
                            (u.active ? "bg-[#e3f6ec] text-[#076b3f]" : "bg-[#eceeed] text-[#5b6b62]")
                          }
                        >
                          {u.active ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className={td}>
                        <div className="flex flex-wrap justify-end gap-2">
                          {!isAdmin && !isMe && (
                            <button
                              type="button"
                              onClick={() =>
                                setEditing(isEditing ? null : { id: u.id, permissions: u.permissions })
                              }
                              className={ghostBtn}
                            >
                              {isEditing ? "Close" : "Edit access"}
                            </button>
                          )}
                          <button type="button" onClick={() => resetPassword(u)} className={ghostBtn}>
                            Reset password
                          </button>
                          {!isMe && (
                            <button type="button" onClick={() => toggleActive(u)} className={ghostBtn}>
                              {u.active ? "Disable" : "Enable"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>

                    {isEditing && (
                      <tr>
                        <td colSpan="6" className="border-b border-[#d7e0db] bg-[#f8faf9] px-4 py-4">
                          <PermissionGrid
                            value={editing.permissions}
                            onChange={(permissions) => setEditing({ ...editing, permissions })}
                          />
                          <div className="mt-3 flex items-center gap-2">
                            <button type="button" onClick={saveAccess} disabled={savingAccess} className={primaryBtn + " !py-2 text-sm"}>
                              {savingAccess ? "Saving…" : "Save access"}
                            </button>
                            <button type="button" onClick={() => setEditing(null)} className={ghostBtn}>
                              Cancel
                            </button>
                            <span className="text-xs text-[#5b6b62]">Applies the next time they open or refresh the app.</span>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {users.length === 0 && !loadError && (
                <tr>
                  <td colSpan="6" className="px-2.5 py-6 text-center text-[#5b6b62]">
                    No accounts yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}