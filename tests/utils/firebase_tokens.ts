import { SignJWT, exportJWK, generateKeyPair } from "jose";
import { FIREBASE_PROJECT_ID } from "#shared/firebase";

const ALGORITHM = "RS256";
const KEY_ID = "test-key";

interface FirebaseSigner {
  // The answer of Google's keys URL, with the public key of this signer
  keysResponse: () => Response;
  signToken: (expirationTime?: string) => Promise<string>;
}

// Signs ID tokens like Firebase does, with a key made for the test
async function createFirebaseSigner(): Promise<FirebaseSigner> {
  const { publicKey, privateKey } = await generateKeyPair(ALGORITHM);
  const publicJwk = { ...(await exportJWK(publicKey)), kid: KEY_ID, alg: ALGORITHM, use: "sig" };

  function keysResponse(): Response {
    return Response.json({ keys: [publicJwk] });
  }

  async function signToken(expirationTime = "1h"): Promise<string> {
    const token = await new SignJWT({ email_verified: true })
      .setProtectedHeader({ alg: ALGORITHM, kid: KEY_ID })
      .setSubject("user-id")
      .setIssuer(`https://securetoken.google.com/${FIREBASE_PROJECT_ID}`)
      .setAudience(FIREBASE_PROJECT_ID)
      .setIssuedAt()
      .setExpirationTime(expirationTime)
      .sign(privateKey);
    return token;
  }

  return { keysResponse, signToken };
}

export { createFirebaseSigner };
