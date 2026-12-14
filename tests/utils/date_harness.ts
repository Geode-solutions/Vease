// The date the given number of milliseconds before now
function ago(now: Date, milliseconds: number): Date {
  return new Date(now.getTime() - milliseconds);
}

export { ago };
