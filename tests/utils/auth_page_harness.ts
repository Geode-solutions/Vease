// Local imports
import { useAuthPage } from "@vease/composables/auth_page";

// The composable's refs are module-level singletons; every test resets them.
function resetAuthPageState(): ReturnType<typeof useAuthPage> {
  const authPage = useAuthPage();
  authPage.isLogin.value = true;
  authPage.loading.value = false;
  authPage.error.value = "";
  authPage.successMessage.value = "";
  authPage.email.value = "";
  authPage.password.value = "";
  authPage.confirmPassword.value = "";
  authPage.showForgotPassword.value = false;
  authPage.forgotPasswordEmail.value = "";
  authPage.forgotPasswordLoading.value = false;
  return authPage;
}

export { resetAuthPageState };
