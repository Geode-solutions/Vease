// Third party imports
import type { VueWrapper } from "@vue/test-utils";

async function fill(wrapper: VueWrapper, testId: string, value: string): Promise<void> {
  await wrapper.find(`[data-testid="${testId}"] input`).setValue(value);
}

function submitButton(wrapper: VueWrapper): ReturnType<VueWrapper["find"]> {
  return wrapper.find('[data-testid="submitButton"]');
}

export { fill, submitButton };
