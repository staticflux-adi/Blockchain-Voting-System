// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

/// @title CandidateManager
/// @notice Stores candidate profiles and vote tallies for a single Election.
contract CandidateManager is Ownable {
    struct Candidate {
        uint256 id;
        string name;
        string ipfsHash;   // photo + bio manifest on IPFS
        uint256 voteCount;
        bool exists;
    }

    address public electionContract;

    Candidate[] private _candidates;

    event CandidateAdded(uint256 indexed id, string name, string ipfsHash);
    event VoteIncremented(uint256 indexed candidateId, uint256 newCount);
    event ElectionContractSet(address indexed electionContract);

    error OnlyElectionContract();
    error CandidateDoesNotExist();
    error EmptyName();
    error ZeroAddress();

    modifier onlyElectionContract() {
        if (msg.sender != electionContract) revert OnlyElectionContract();
        _;
    }

    constructor(address admin) Ownable(admin) {}

    function setElectionContract(address _election) external onlyOwner {
        if (_election == address(0)) revert ZeroAddress();
        electionContract = _election;
        emit ElectionContractSet(_election);
    }

    /// @notice Only callable by Election contract, and only pre-vote (Election
    ///         enforces the ElectionState.CREATED gate before calling this).
    function addCandidate(string calldata name, string calldata ipfsHash)
        external
        onlyElectionContract
        returns (uint256)
    {
        if (bytes(name).length == 0) revert EmptyName();
        uint256 id = _candidates.length;
        _candidates.push(Candidate({
            id: id,
            name: name,
            ipfsHash: ipfsHash,
            voteCount: 0,
            exists: true
        }));
        emit CandidateAdded(id, name, ipfsHash);
        return id;
    }

    function incrementVote(uint256 candidateId) external onlyElectionContract {
        if (candidateId >= _candidates.length || !_candidates[candidateId].exists) {
            revert CandidateDoesNotExist();
        }
        _candidates[candidateId].voteCount++;
        emit VoteIncremented(candidateId, _candidates[candidateId].voteCount);
    }

    function getCandidate(uint256 candidateId) external view returns (Candidate memory) {
        if (candidateId >= _candidates.length || !_candidates[candidateId].exists) {
            revert CandidateDoesNotExist();
        }
        return _candidates[candidateId];
    }

    function getAllCandidates() external view returns (Candidate[] memory) {
        return _candidates;
    }

    function candidateCount() external view returns (uint256) {
        return _candidates.length;
    }

    /// @notice Returns the id of the current leader and its vote count.
    ///         O(n) — fine for typical candidate-list sizes (<100).
    function getWinner() external view returns (uint256 winnerId, uint256 winnerVotes) {
        uint256 len = _candidates.length;
        for (uint256 i = 0; i < len; ) {
            if (_candidates[i].voteCount > winnerVotes) {
                winnerVotes = _candidates[i].voteCount;
                winnerId = i;
            }
            unchecked { ++i; }
        }
    }
}
