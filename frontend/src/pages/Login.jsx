import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "./AuthLayout";

const labelCls = "flex flex-col gap-1.5 text-sm font-semibold text-gray-800";
const inputCls =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-[15px] font-normal text-gray-900 " +
  "focus-visible:border-emerald-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-100";
const buttonCls =
  "mt-1 w-full rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white transition hover:bg-emerald-700 " +
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 disabled:cursor-not-allowed disabled:opacity-60";

export default function Login() {
  const { login, checkSetup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  // Only on a brand-new install (no users yet) do we offer to create the first admin.
  useEffect(() => {
    checkSetup().then(setNeedsSetup).catch(() => {});
  }, [checkSetup]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(form.email, form.password);
      navigate(location.state?.from?.pathname || "/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Log in to ReachPulse" subtitle="Pick up where your campaigns left off.">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <label className={labelCls}>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={onChange}
            required
            className={inputCls}
          />
        </label>

        <label className={labelCls}>
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={onChange}
            required
            className={inputCls}
          />
        </label>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className={buttonCls}>
          {busy ? "Logging in…" : "Log in"}
        </button>
      </form>

      <p className="mt-6 text-sm text-gray-500">
        {needsSetup ? (
          <>
            First time here?{" "}
            <Link to="/signup" className="font-semibold text-emerald-700 hover:underline">
              Create the admin account
            </Link>
          </>
        ) : (
          "Need access? Ask your admin to create an account for you."
        )}
      </p>
    </AuthLayout>
  );
}