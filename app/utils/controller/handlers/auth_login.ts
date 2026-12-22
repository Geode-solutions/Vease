// Third party imports
import { getAuth } from "firebase/auth";
import { useFirebaseApp } from "vuefire";

// Local imports
import { type VerifiedLogin, loginTabWithCustomToken } from "@vease/utils/verified_login";

interface AuthLoginParams {
  customToken: string;
}

// Handlers run outside any injection context: useFirebaseApp falls back to the default app there
async function authLogin(params: unknown): Promise<VerifiedLogin> {
  // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
  const { customToken } = params as AuthLoginParams;
  const login = await loginTabWithCustomToken(getAuth(useFirebaseApp()), customToken);
  return login;
}

export { authLogin };
