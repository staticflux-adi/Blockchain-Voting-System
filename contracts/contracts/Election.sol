// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./CandidateManager.sol";
import "./VoterRegistry.sol";

/// @title Election
/// @notice Orchestrates a single election: candidate setup, voter whitelisting,
///         voting window enforcement, one-vote-per-wallet, and result tallying.
/// @dev Composes CandidateManager + VoterRegistry (deployed by this contract's
///      constructor) rather than inheriting, so each concern stays isolated
///      and independently auditable. Inherits OZ Ownable, Pausable and
///      ReentrancyGuard for access control, emergency-stop, and reentrancy
///      protection respectively.
contract Election is Ownable, Pausable, ReentrancyGuard {
    enum ElectionState { CREATED, ACTIVE, ENDED }

    string public title;
    string public description;
    uint256 public startTime;
    uint256 public endTime;
    ElectionState public state;

    CandidateManager public candidateManager;
    VoterRegistry public voterRegistry;

    uint256 public totalVotesCast;

    event CandidateAdded(uint256 indexed candidateId, string name);
    event VoterRegistered(address indexed voter);
    event ElectionStarted(uint256 startTime);
    event VoteCast(address indexed voter, uint256 timestamp); // candidate id intentionally NOT emitted (privacy)
    event ElectionEnded(uint256 endTime, uint256 winnerId, uint256 winnerVotes);

    error InvalidTimeWindow();
    error WrongState(ElectionState required, ElectionState actual);
    error VotingNotOpen();
    error VotingClosed();
    error NotEligible();
    error ElectionNotYetEnded();

    modifier inState(ElectionState required) {
        if (state != required) revert WrongState(required, state);
        _;
    }

    /// @param admin The election creator / owner (transferred from Factory)
    constructor(
        address admin,
        string memory _title,
        string memory _description,
        uint256 _startTime,
        uint256 _endTime
    ) Ownable(admin) {
        if (_startTime >= _endTime || _endTime <= block.timestamp) {
            revert InvalidTimeWindow();
        }
        title = _title;
        description = _description;
        startTime = _startTime;
        endTime = _endTime;
        state = ElectionState.CREATED;

        // Deploy child contracts, owned by this Election's admin, then wire
        // them so only this Election contract can call their privileged fns.
        candidateManager = new CandidateManager(admin);
        voterRegistry = new VoterRegistry(admin);
    }

    // ---------------------------------------------------------------------
    // Admin: setup phase (only while CREATED)
    // ---------------------------------------------------------------------

    function addCandidate(string calldata name, string calldata ipfsHash)
        external
        onlyOwner
        inState(ElectionState.CREATED)
    {
        uint256 id = candidateManager.addCandidate(name, ipfsHash);
        emit CandidateAdded(id, name);
    }

    function registerVoter(address voter) external onlyOwner inState(ElectionState.CREATED) {
        voterRegistry.registerVoter(voter);
        emit VoterRegistered(voter);
    }

    function batchRegisterVoters(address[] calldata voters)
        external
        onlyOwner
        inState(ElectionState.CREATED)
    {
        voterRegistry.batchRegisterVoters(voters);
    }

    /// @notice Wire child-contract permissions. Must be called once by admin
    ///         right after deployment (Factory does this atomically).
    function initializeChildPermissions() external onlyOwner {
        candidateManager.setElectionContract(address(this));
        voterRegistry.setElectionContract(address(this));
    }

    function startElection() external onlyOwner inState(ElectionState.CREATED) {
        state = ElectionState.ACTIVE;
        emit ElectionStarted(block.timestamp);
    }

    // ---------------------------------------------------------------------
    // Voter: voting phase
    // ---------------------------------------------------------------------

    /// @notice Cast a vote for `candidateId`. Enforced, in order:
    ///         1) contract not paused (emergency stop)
    ///         2) election is ACTIVE and within [startTime, endTime]
    ///         3) caller is registered and has not already voted
    ///         4) reentrancy guard (defense-in-depth; no external calls to
    ///            untrusted contracts occur here, but this is best practice
    ///            for any state-changing public function)
    function vote(uint256 candidateId) external whenNotPaused nonReentrant {
        if (state != ElectionState.ACTIVE) revert VotingNotOpen();
        if (block.timestamp < startTime || block.timestamp > endTime) revert VotingClosed();
        if (!voterRegistry.isEligible(msg.sender)) revert NotEligible();

        // Effects before interactions (CEI pattern)
        voterRegistry.markVoted(msg.sender);
        candidateManager.incrementVote(candidateId);
        totalVotesCast++;

        emit VoteCast(msg.sender, block.timestamp);
    }

    // ---------------------------------------------------------------------
    // Admin: closing phase
    // ---------------------------------------------------------------------

    /// @notice Can be called by owner once endTime has passed, finalizing
    ///         state and emitting the winner. Also independently computable
    ///         by anyone via getResults()/getWinner() without this call.
    function endElection() external onlyOwner inState(ElectionState.ACTIVE) {
        if (block.timestamp < endTime) revert ElectionNotYetEnded();
        state = ElectionState.ENDED;
        (uint256 winnerId, uint256 winnerVotes) = candidateManager.getWinner();
        emit ElectionEnded(block.timestamp, winnerId, winnerVotes);
    }

    /// @notice Emergency pause — freezes vote() only; does not alter state
    ///         machine, so admin can unpause and resume the same election.
    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    // ---------------------------------------------------------------------
    // Public read / verification
    // ---------------------------------------------------------------------

    function getResults() external view returns (CandidateManager.Candidate[] memory) {
        return candidateManager.getAllCandidates();
    }

    function getWinner() external view returns (CandidateManager.Candidate memory) {
        (uint256 winnerId, ) = candidateManager.getWinner();
        return candidateManager.getCandidate(winnerId);
    }

    function hasVoted(address voter) external view returns (bool) {
        return voterRegistry.hasVoted(voter);
    }

    function isEligible(address voter) external view returns (bool) {
        return voterRegistry.isEligible(voter);
    }

    function getElectionMeta()
        external
        view
        returns (
            string memory _title,
            string memory _description,
            uint256 _startTime,
            uint256 _endTime,
            ElectionState _state,
            uint256 _totalVotesCast,
            uint256 _totalRegistered
        )
    {
        return (
            title,
            description,
            startTime,
            endTime,
            state,
            totalVotesCast,
            voterRegistry.totalRegistered()
        );
    }
}
