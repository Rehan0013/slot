import dbConnect from "@/lib/db";
import RevokedToken from "@/models/RevokedToken";

export async function revokeTokenJti(
  jti: string | undefined,
  expSeconds?: number
): Promise<void> {
  if (!jti) return;

  const now = Date.now();
  const expiresAtMs = expSeconds ? expSeconds * 1000 : now + 7 * 24 * 60 * 60 * 1000;
  if (expiresAtMs <= now) return;

  await dbConnect();
  await RevokedToken.updateOne(
    { jti },
    { $set: { expiresAt: new Date(expiresAtMs) } },
    { upsert: true }
  );
}

export async function isTokenJtiRevoked(jti: string | undefined): Promise<boolean> {
  if (!jti) return false;

  await dbConnect();
  const revoked = await RevokedToken.exists({
    jti,
    expiresAt: { $gt: new Date() },
  });
  return Boolean(revoked);
}
