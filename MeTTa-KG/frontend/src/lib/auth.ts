import { createSignal, createEffect } from "solid-js";

// Reactive token that syncs with localStorage
const [authToken, setAuthToken] = createSignal<string | null>(
  localStorage.getItem("rootToken")
);

// Sync changes to localStorage
createEffect(() => {
  const token = authToken();
  if (token) {
    localStorage.setItem("rootToken", token);
  } else {
    localStorage.removeItem("rootToken");
  }
});

export { authToken };

export function loadToken(token: string | null) {
  setAuthToken(token);
}

export function clearToken() {
  setAuthToken(null);
}

export function getAuthToken(): string | null {
  return authToken();
}