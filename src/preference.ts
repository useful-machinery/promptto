import { registeredProviders, type ProviderId } from "./providers.js";

type Store = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function createPreference(getStorage: () => Store, key = "promptto.provider") {
  let memory: ProviderId | null = null;
  let persistent = true;
  return {
    read(clients?: string | null) {
      if (persistent) {
        try {
          const store = getStorage();
          const id = store.getItem(key);
          if (id === "codex") {
            // Keep the existing desktop handler, even when storage is read-only.
            memory = "chatgpt";
            store.setItem(key, memory);
          } else {
            memory = registeredProviders().find(p => p.id === id)?.id ?? null;
          }
        } catch {
          persistent = false;
        }
      }
      return registeredProviders(clients).find(p => p.id === memory);
    },
    save(id: ProviderId | null) {
      if (id !== null && !registeredProviders().some(p => p.id === id)) throw new Error("Unknown provider.");
      memory = id;
      if (persistent) {
        try {
          if (id === null) getStorage().removeItem(key);
          else getStorage().setItem(key, id);
        } catch {
          persistent = false;
        }
      }
      return persistent;
    }
  };
}
