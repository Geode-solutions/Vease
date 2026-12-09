// The date the given milliseconds before now
function ago(now: Date, milliseconds: number): Date {
  return new Date(now.getTime() - milliseconds);
}

export { ago };
