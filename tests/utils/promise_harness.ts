interface Gate {
  promise: Promise<string>;
  open: () => void;
  fail: (error: Error) => void;
}

async function isPending(promise: Promise<unknown>): Promise<boolean> {
  const pending = Symbol("pending");
  const first = await Promise.race([promise, Promise.resolve(pending)]);
  return first === pending;
}

// Handles the rejection at once, so that fake timers can run before it is checked
async function rejectionOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("The promise resolved");
}

function gate(): Gate {
  const { promise, resolve, reject } = Promise.withResolvers<string>();
  return {
    promise,
    open: (): void => {
      resolve("imported");
    },
    fail: (error): void => {
      reject(error);
    },
  };
}

export { gate, isPending, rejectionOf };
export type { Gate };
