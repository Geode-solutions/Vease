// Third party imports
import { getAuth } from "firebase/auth";
import { useFirebaseApp } from "vuefire";

// Local imports
import { type VerifiedLogin, loginTabWithCustomToken } from "@vease/utils/verified_login";

interface AuthLoginParams {
  custom_token: string;
}

// Handlers run outside any injection context: useFirebaseApp falls back to the default app there
async function authLogin(params: unknown): Promise<VerifiedLogin> {
  // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
  const { custom_token } = params as AuthLoginParams;
  const login = await loginTabWithCustomToken(getAuth(useFirebaseApp()), custom_token);
  return login;
}

export { authLogin };
