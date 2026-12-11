type ForgeResult<T> = { ok: boolean; result?: T; error?: string };

export async function callForge<T>(name: string, payload: Record<string, unknown>): Promise<ForgeResult<T>> {
  const { invoke } = await import("@forge/bridge");
  const call = invoke(name, payload) as Promise<ForgeResult<T>>;
  if (import.meta.env.DEV) {
    return await Promise.race([
      call,
      new Promise<ForgeResult<T>>((_, reject) => {
        setTimeout(() => reject(new Error("bridge")), 800);
      }),
    ]);
  }
  return await call;
}

export async function signOut() {
  const { router } = await import("@forge/bridge");
  const open = router.open("https://id.atlassian.com/logout");
  if (import.meta.env.DEV) {
    await Promise.race([
      open,
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error("bridge")), 800);
      }),
    ]);
    return;
  }
  await open;
}

export async function openUrl(url: string) {
  const { router } = await import("@forge/bridge");
  await router.open(url);
}
