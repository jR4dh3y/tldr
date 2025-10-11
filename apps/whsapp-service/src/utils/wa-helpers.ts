import { client } from "../wa.js";

export async function getGroupName(id: string): Promise<string | undefined> {
  try {
    const chat = await client.getChatById(id);
    return (chat as any)?.name as string | undefined;
  } catch {
    return undefined;
  }
}

export async function trySendSeen(id: string) {
  try {
    const chat = await client.getChatById(id);
    if ((chat as any).sendSeen) await (chat as any).sendSeen();
  } catch (e) {
    console.warn("sendSeen failed", e);
  }
}
