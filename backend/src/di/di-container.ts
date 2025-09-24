const container = new Map<string, unknown>();

export function registerSingleton<T>(key: string, factory: () => T): void {
  if (!container.has(key)) {
    container.set(key, factory());
  }
}

export function resolve<T>(key: string): T {
  const instance = container.get(key);
  if (!instance) {
    throw new Error(`No binding found for key: ${key}`);
  }
  return instance as T;
}
