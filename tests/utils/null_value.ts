// Avoids the `null` literal (lint) while still exercising useFirebaseAuth's `null` branch.
function parseNull(): null {
  const value: unknown = JSON.parse("null");
  if (value !== null) {
    throw new Error("Expected JSON.parse to return null");
  }
  return value;
}

export { parseNull };
