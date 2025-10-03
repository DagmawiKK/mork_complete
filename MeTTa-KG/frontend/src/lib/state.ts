import { createMemo, createSignal } from "solid-js";

// Reactive, persisted root token
const [rootToken, _setRootToken] = createSignal<string | null>(
  localStorage.getItem("rootToken")
);

export function setRootToken(token: string | null) {
  if (token) localStorage.setItem("rootToken", token);
  else localStorage.removeItem("rootToken");
  _setRootToken(token);
}

export { rootToken };

export const [namespace, setNamespace] = createSignal<string[]>([""]);

export const formatedNamespace = createMemo(() => {
  if (namespace().length <= 1) return "/";
  return "/" + namespace().join("/");
});
