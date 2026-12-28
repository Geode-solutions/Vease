// Third-party imports
import {
  type Auth,
  type User,
  browserSessionPersistence,
  setPersistence,
  signInWithCustomToken,
  signOut,
} from "firebase/auth";

const JWT_PARTS = 3;
const BASE64_BLOCK = 4;

const UNVERIFIED_EMAIL_MESSAGE =
  "Please verify your email address before logging in. If you did not receive the email, check your spam or quarantine folder.";

interface VerifiedLogin {
  email: string;
}

// A signed-in user whose email is not verified is signed out again
async function ensureVerifiedUser(auth: Auth, user: User): Promise<User> {
  await user.reload();
  if (!user.emailVerified) {
    await signOut(auth);
    throw new Error(UNVERIFIED_EMAIL_MESSAGE);
  }
  return user;
}

/* The ID token of a user whose email is verified. A token keeps the state of its issue time: one
   issued before the verification is refused by the APIs for up to an hour, so it is refreshed. The
   next getIdToken calls then return the refreshed token too */
async function verifiedIdToken(
  user: Pick<User, "getIdToken" | "getIdTokenResult">,
): Promise<string> {
  const { token, claims } = await user.getIdTokenResult();
  if (claims.email_verified === true) {
    return token;
  }
  return user.getIdToken(true);
}

// Callable outside a component (the controller handlers): the caller passes the auth
async function loginWithCustomToken(auth: Auth, customToken: string): Promise<User> {
  const { user } = await signInWithCustomToken(auth, customToken);
  return ensureVerifiedUser(auth, user);
}

function decodeBase64url(text: string): string {
  const base64 = text.replaceAll("-", "+").replaceAll("_", "/");
  const padded = base64.padEnd(Math.ceil(base64.length / BASE64_BLOCK) * BASE64_BLOCK, "=");
  const bytes = Uint8Array.from(atob(padded), (char) => char.codePointAt(0) ?? 0);
  return new TextDecoder().decode(bytes);
}

/* A custom token is a JWT whose payload carries the uid to sign in as. It is read without
   verification: signInWithCustomToken verifies the token itself */
function customTokenUid(customToken: string): string {
  const parts = customToken.split(".");
  try {
    if (parts.length !== JWT_PARTS) {
      throw new Error("Not a JWT");
    }
    const claims: unknown = JSON.parse(decodeBase64url(parts[1] ?? ""));
    if (typeof claims === "object" && claims !== null && "uid" in claims) {
      const { uid } = claims;
      if (typeof uid === "string" && uid !== "") {
        return uid;
      }
    }
  } catch {
    // Reported below with the other malformed tokens
  }
  throw new Error("Invalid custom token");
}

function verifiedEmail(user: User): VerifiedLogin {
  if (user.email === null) {
    throw new Error("The signed-in user has no email address");
  }
  return { email: user.email };
}

/* Signs the tab in as the user of the custom token, for as long as the tab lives. The same verified
   user already signed in is a no-op; another user is signed out first and replaced. Firebase shares
   the stored session between the tabs of the origin, so that sign-out reaches its other tabs too.
   The session persistence is a setting of the tab's whole Firebase Auth, not of this sign-in: a later
   login in the same tab, after a logout, also lasts until the tab closes (it survives reloads). Other
   tabs keep the default, stored persistence */
async function loginTabWithCustomToken(auth: Auth, customToken: string): Promise<VerifiedLogin> {
  const uid = customTokenUid(customToken);
  const { currentUser } = auth;
  if (currentUser?.emailVerified === true && currentUser.uid === uid) {
    return verifiedEmail(currentUser);
  }
  if (currentUser !== null) {
    await signOut(auth);
  }
  await setPersistence(auth, browserSessionPersistence);
  return verifiedEmail(await loginWithCustomToken(auth, customToken));
}

export {
  UNVERIFIED_EMAIL_MESSAGE,
  ensureVerifiedUser,
  loginTabWithCustomToken,
  loginWithCustomToken,
  verifiedIdToken,
};
export type { VerifiedLogin };
