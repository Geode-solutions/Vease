// Third party imports
import { describe, expect, test, vi } from "vitest";

// Local imports
import { cloudLoadUrl } from "~~/node_scripts/cloud_link.js";

vi.setConfig({ testTimeout: 10_000 });

const FRONT_URL = "https://vease.example.com";
const HOST = "vease-abc-ew.a.run.app";
const TOKEN = "instance_token-123";

describe("cloudLoadUrl()", () => {
  test("cloud_load builds the cloud_url link with #cloud_token", () => {
    const url = new URL(cloudLoadUrl(FRONT_URL, HOST, TOKEN));

    expect(url.origin).toBe(FRONT_URL);
    expect(url.searchParams.get("cloud_url")).toBe(HOST);
    // In the fragment: browsers never send it to the servers, which would log it
    expect(url.searchParams.has("cloud_token")).toBe(false);
    expect(new URLSearchParams(url.hash.slice(1)).get("cloud_token")).toBe(TOKEN);
  });
});
