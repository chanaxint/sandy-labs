/**
 * iyzico's request signature (IYZWSv2), as its official SDKs make it (iyzipay-node 2.0.71,
 * iyzipay-java): HMAC-SHA256 with the secret key over `randomKey + path + body` (the path
 * without its query string; the body exactly as sent, or nothing for a request without one),
 * hex; then `apiKey:<key>&randomKey:<random>&signature:<hex>` in base64 after "IYZWSv2 ".
 * Pure (node:crypto only), so the unit tests check it against a known value.
 */
import { createHmac, randomUUID } from "node:crypto";

export function iyzicoAuthorization(apiKey: string, secretKey: string, path: string, body: string | null, randomKey: string = randomUUID()): { authorization: string; randomKey: string } {
  const signature = createHmac("sha256", secretKey)
    .update(randomKey + path.split("?")[0] + (body ?? ""))
    .digest("hex");
  const content = `apiKey:${apiKey}&randomKey:${randomKey}&signature:${signature}`;
  return { authorization: `IYZWSv2 ${Buffer.from(content, "utf8").toString("base64")}`, randomKey };
}
