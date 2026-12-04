const request = require("supertest");

jest.mock("./services/blockchain.service", () => ({
  getElectionOnChainState: jest.fn(),
  isWalletEligible: jest.fn(),
  verifyVoteTransaction: jest.fn(),
}));
jest.mock("./routes/admin.routes", () => require("express").Router());

const app = require("./app");

describe("GET /health", () => {
  it("returns the service health status and timestamp", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
    expect(typeof response.body.timestamp).toBe("number");
  });
});
