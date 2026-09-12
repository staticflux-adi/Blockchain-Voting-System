const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

describe("Election", function () {
  let factory, election, owner, voter1, voter2, voter3, outsider;
  let startTime, endTime;

  beforeEach(async function () {
    [owner, voter1, voter2, voter3, outsider] = await ethers.getSigners();

    const ElectionFactory = await ethers.getContractFactory("ElectionFactory");
    factory = await ElectionFactory.deploy(owner.address);

    const now = await time.latest();
    startTime = now + 60;      // starts in 1 min
    endTime = now + 3600;      // ends in 1 hr

    const tx = await factory.createElection(
      "Student Council 2026",
      "Annual student council election",
      startTime,
      endTime
    );
    const receipt = await tx.wait();
    const event = receipt.logs.find((l) => l.fragment && l.fragment.name === "ElectionCreated");
    const electionAddress = event.args.electionAddress;

    election = await ethers.getContractAt("Election", electionAddress);

    await election.addCandidate("Alice Johnson", "ipfs://Qm...alice");
    await election.addCandidate("Bob Martinez", "ipfs://Qm...bob");

    await election.registerVoter(voter1.address);
    await election.registerVoter(voter2.address);
    await election.registerVoter(voter3.address);
  });

  describe("Election creation via factory", function () {
    it("deploys an isolated Election with wired child contracts", async function () {
      const meta = await election.getElectionMeta();
      expect(meta._title).to.equal("Student Council 2026");
      expect(meta._state).to.equal(0); // CREATED
    });

    it("rejects invalid time windows (end before start)", async function () {
      const now = await time.latest();
      await expect(factory.createElection("Bad", "desc", now + 100, now + 50)).to.be.reverted;
    });
  });

  describe("Voter eligibility & one-vote enforcement", function () {
    beforeEach(async function () {
      await time.increaseTo(startTime + 1);
      await election.startElection();
    });

    it("allows a registered voter to vote exactly once", async function () {
      await expect(election.connect(voter1).vote(0))
        .to.emit(election, "VoteCast")
        .withArgs(voter1.address, anyValue);

      expect(await election.hasVoted(voter1.address)).to.equal(true);
    });

    it("reverts on double voting by the same wallet", async function () {
      await election.connect(voter1).vote(0);
      await expect(election.connect(voter1).vote(1)).to.be.revertedWithCustomError(
        election,
        "NotEligible"
      );
    });

    it("reverts for an unregistered wallet", async function () {
      await expect(election.connect(outsider).vote(0)).to.be.revertedWithCustomError(
        election,
        "NotEligible"
      );
    });

    it("correctly tallies votes across multiple voters", async function () {
      await election.connect(voter1).vote(0);
      await election.connect(voter2).vote(0);
      await election.connect(voter3).vote(1);

      const results = await election.getResults();
      expect(results[0].voteCount).to.equal(2);
      expect(results[1].voteCount).to.equal(1);
      expect(await election.totalVotesCast()).to.equal(3);
    });
  });

  describe("Voting window enforcement", function () {
    it("reverts if voting before election is started", async function () {
      await expect(election.connect(voter1).vote(0)).to.be.revertedWithCustomError(
        election,
        "VotingNotOpen"
      );
    });

    it("reverts if voting after endTime even if state is still ACTIVE", async function () {
      await time.increaseTo(startTime + 1);
      await election.startElection();
      await time.increaseTo(endTime + 1);

      await expect(election.connect(voter1).vote(0)).to.be.revertedWithCustomError(
        election,
        "VotingClosed"
      );
    });
  });

  describe("Access control", function () {
    it("only owner can add candidates", async function () {
      await expect(election.connect(outsider).addCandidate("Eve", "ipfs://x")).to.be.reverted;
    });

    it("only owner can register voters", async function () {
      await expect(election.connect(outsider).registerVoter(outsider.address)).to.be.reverted;
    });

    it("cannot add candidates after election has started", async function () {
      await time.increaseTo(startTime + 1);
      await election.startElection();
      await expect(election.addCandidate("Late Candidate", "ipfs://x")).to.be.revertedWithCustomError(
        election,
        "WrongState"
      );
    });
  });

  describe("Emergency pause", function () {
    it("owner can pause voting mid-election", async function () {
      await time.increaseTo(startTime + 1);
      await election.startElection();
      await election.pause();

      await expect(election.connect(voter1).vote(0)).to.be.revertedWithCustomError(
        election,
        "EnforcedPause"
      );

      await election.unpause();
      await expect(election.connect(voter1).vote(0)).to.not.be.reverted;
    });
  });

  describe("Winner calculation", function () {
    it("computes the correct winner after election ends", async function () {
      await time.increaseTo(startTime + 1);
      await election.startElection();

      await election.connect(voter1).vote(1);
      await election.connect(voter2).vote(1);
      await election.connect(voter3).vote(0);

      await time.increaseTo(endTime + 1);
      await expect(election.endElection())
        .to.emit(election, "ElectionEnded")
        .withArgs(anyValue, 1, 2);

      const winner = await election.getWinner();
      expect(winner.name).to.equal("Bob Martinez");
    });
  });
});
