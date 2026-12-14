// Third party imports
import Bowser from "bowser";
import { vi } from "vitest";

// The stub only implements the getOS member the extensions composable reads
function isBowserParser(stub: object): stub is Bowser.Parser.Parser {
  return "getOS" in stub;
}

// Requires the test file to vi.mock bowser
function mockPlatform(osName: string): void {
  const parserStub = {
    getOS: (): { name: string } => ({ name: osName }),
  };
  if (!isBowserParser(parserStub)) {
    throw new Error("The Bowser parser stub has no getOS");
  }
  vi.mocked(Bowser.getParser).mockReturnValue(parserStub);
}

export { mockPlatform };
