import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/security/auth-guard";

export async function POST() {
  const authCtx = await getAuthContext();
  if (!authCtx || !["SUPER_ADMIN", "MODERATOR"].includes(authCtx.profile.base_role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  revalidateTag("store-public", { expire: 0 });
  revalidateTag("catalog-public", { expire: 0 });

  return NextResponse.json({ ok: true });
}
