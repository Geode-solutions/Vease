// Third party imports
import { describe, expect, test, vi } from "vitest";

// Local imports
import { cloudLoadUrl, describeResponse } from "~~/node_scripts/cloud_link.js";

vi.setConfig({ testTimeout: 10_000 });

const FRONT_URL = "https://vease.example.com";
const HOST = "vease-abc-ew.a.run.app";
const TOKEN = "instance_token-123";

describe("cloud_link", () => {
  test("cloud_load builds the cloud_url link with #cloud_token", () => {
    const url = new URL(cloudLoadUrl(FRONT_URL, HOST, TOKEN));

    expect(url.origin).toBe(FRONT_URL);
    expect(url.searchParams.get("cloud_url")).toBe(HOST);
    // In the fragment: browsers never send it to the servers, which would log it
    expect(url.searchParams.has("cloud_token")).toBe(false);
    expect(new URLSearchParams(url.hash.slice(1)).get("cloud_token")).toBe(TOKEN);
  });

  test("an error message never shows the tokens of a cloud API response", () => {
    const description = describeResponse({
      token: TOKEN,
      idToken: "id-token",
      refreshToken: "refresh-token",
      status: "ready",
    });

    expect(description).not.toContain(TOKEN);
    expect(description).not.toContain("id-token");
    expect(description).not.toContain("refresh-token");
    expect(description).toContain("ready");
  });
});
