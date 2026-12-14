// The error a failing disk write throws
function ioError(): Error {
  return Object.assign(new Error("EIO: i/o error, write"), { code: "EIO" });
}

export { ioError };
