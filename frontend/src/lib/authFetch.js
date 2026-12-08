// Adds the login token to every request that goes to YOUR backend, so none of the
// existing pages need to be edited. Import it once, in main.jsx, before <App />.
import { API_BASE } from "./apiBase";

const TOKEN_KEY = "reachpulse_token";
const originalFetch = window.fetch.bind(window);

const urlOf = (input) =>
  typeof input === "string" ? input : input instanceof URL ? input.href : input.url;

window.fetch = async (input, init) => {
  const url = urlOf(input);
  const isApi = url.startsWith(`${API_BASE}/`);
  const token = localStorage.getItem(TOKEN_KEY);

  // Only our own backend ever receives the token.
  if (isApi && token) {
    const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
    if (!headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
    init = { ...init, headers };
  }

  const response = await originalFetch(input, init);

  // Session expired or the account was disabled: send the person to the login page.
  if (
    response.status === 401 &&
    isApi &&
    token &&
    !url.includes("/api/auth/") &&
    window.location.pathname !== "/login"
  ) {
    localStorage.removeItem(TOKEN_KEY);
    window.location.assign("/login");
  }

  return response;
};