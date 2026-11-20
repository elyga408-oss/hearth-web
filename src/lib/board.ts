import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  type BoardItem,
  type BoardItemType,
  getDb,
} from "./firebase";
import { DEMO_FAMILY } from "../demo/clatterbuck";

const familyPath = (familyId: string) => `families/${familyId}`;
const itemsPath = (familyId: string) => `families/${familyId}/boardItems`;

export async function ensureFamilyMembership(
  familyId: string,
  uid: string,
  displayName: string,
): Promise<void> {
  const db = getDb();
  const familyRef = doc(db, familyPath(familyId));
  const snap = await getDoc(familyRef);
  if (!snap.exists()) {
    await setDoc(familyRef, {
      name: DEMO_FAMILY.name,
      memberUids: [uid],
      memberNames: { [uid]: displayName || "Member" },
      createdAtMs: Date.now(),
    });
    // Seed Clatterbuck demo board once for empty family.
    for (const item of DEMO_FAMILY.boardSeed) {
      await setDoc(doc(db, itemsPath(familyId), item.id), {
        type: item.type,
        title: item.title,
        body: item.body,
        createdBy: item.createdBy,
        createdAtMs: item.createdAtMs,
      });
    }
    return;
  }
  const data = snap.data() as {
    memberUids?: string[];
    memberNames?: Record<string, string>;
  };
  const uids = new Set(data.memberUids || []);
  if (!uids.has(uid)) {
    uids.add(uid);
    await setDoc(
      familyRef,
      {
        memberUids: [...uids],
        memberNames: {
          ...(data.memberNames || {}),
          [uid]: displayName || "Member",
        },
      },
      { merge: true },
    );
  }
}

export async function listBoardItems(familyId: string): Promise<BoardItem[]> {
  const db = getDb();
  const q = query(
    collection(db, itemsPath(familyId)),
    orderBy("createdAtMs", "desc"),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      type: data.type as BoardItemType,
      title: String(data.title || ""),
      body: String(data.body || ""),
      createdBy: String(data.createdBy || ""),
      createdAtMs: Number(data.createdAtMs || 0),
    };
  });
}

export async function addBoardItem(
  familyId: string,
  item: Omit<BoardItem, "id" | "createdAtMs"> & { createdAtMs?: number },
): Promise<string> {
  const db = getDb();
  const ref = await addDoc(collection(db, itemsPath(familyId)), {
    type: item.type,
    title: item.title,
    body: item.body,
    createdBy: item.createdBy,
    createdAtMs: item.createdAtMs ?? Date.now(),
  });
  return ref.id;
}

export async function removeBoardItem(
  familyId: string,
  itemId: string,
): Promise<void> {
  await deleteDoc(doc(getDb(), itemsPath(familyId), itemId));
}

export function demoBoardItems(): BoardItem[] {
  return DEMO_FAMILY.boardSeed.map((item) => ({ ...item }));
}
