import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "./AuthLayout";

const labelCls = "flex flex-col gap-1.5 text-sm font-semibold text-gray-800";
const inputCls =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-[15px] font-normal text-gray-900 " +
  "focus-visible:border-emerald-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-100";
const buttonCls =
  "mt-1 w-full rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white transition hover:bg-emerald-700 " +
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 disabled:cursor-not-allowed disabled:opacity-60";

// First-run only: creates the admin account. Once an admin exists,
// this page sends everyone to /login (accounts are created from the Team page).
export default function Signup() {
  const { setupAdmin, checkSetup } = useAuth();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    checkSetup()
      .then((needsSetup) => (needsSetup ? setReady(true) : navigate("/login", { replace: true })))
      .catch(() => setReady(true)); // if the check fails, let the server decide on submit
  }, [checkSetup, navigate]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password.length < 8) return setError("Password must be at least 8 characters.");
    if (form.password !== form.confirm) return setError("Passwords don't match.");
    setBusy(true);
    try {
      await setupAdmin(form.name, form.email, form.password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!ready) {
    return <div className="grid min-h-screen place-items-center text-gray-500">Loading…</div>;
  }

  return (
    <AuthLayout
      title="Set up your admin account"
      subtitle="This account will manage who can use ReachPulse."
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <label className={labelCls}>
          Full name
          <input name="name" autoComplete="name" value={form.name} onChange={onChange} required className={inputCls} />
        </label>

        <label className={labelCls}>
          Email
          <input name="email" type="email" autoComplete="email" value={form.email} onChange={onChange} required className={inputCls} />
        </label>

        <label className={labelCls}>
          Password
          <input name="password" type="password" autoComplete="new-password" value={form.password} onChange={onChange} required className={inputCls} />
          <span className="text-xs font-normal text-gray-500">At least 8 characters.</span>
        </label>

        <label className={labelCls}>
          Confirm password
          <input name="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={onChange} required className={inputCls} />
        </label>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className={buttonCls}>
          {busy ? "Creating account…" : "Create admin account"}
        </button>
      </form>

      <p className="mt-6 text-sm text-gray-500">
        Already set up?{" "}
        <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}