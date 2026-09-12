// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

/// @title VoterRegistry
/// @notice Maintains the whitelist of wallets eligible to vote in a single
///         Election instance, and tracks whether each has already voted.
/// @dev Deployed fresh per-Election by the Election contract's constructor,
///      so eligibility state never leaks across elections.
contract VoterRegistry is Ownable {
    /// @dev address of the Election contract allowed to call markVoted()
    address public electionContract;

    mapping(address => bool) private _isRegistered;
    mapping(address => bool) private _hasVoted;

    uint256 public totalRegistered;

    event VoterRegistered(address indexed voter, uint256 timestamp);
    event VoterRemoved(address indexed voter, uint256 timestamp);
    event VoterMarkedVoted(address indexed voter, uint256 timestamp);
    event ElectionContractSet(address indexed electionContract);

    error AlreadyRegistered();
    error NotRegistered();
    error AlreadyVoted();
    error OnlyElectionContract();
    error ZeroAddress();

    modifier onlyElectionContract() {
        if (msg.sender != electionContract) revert OnlyElectionContract();
        _;
    }

    constructor(address admin) Ownable(admin) {}

    /// @notice One-time wiring so the Election contract (and only it) can
    ///         call markVoted(). Set by the Election contract itself at
    ///         deploy time — see Election.constructor.
    function setElectionContract(address _election) external onlyOwner {
        if (_election == address(0)) revert ZeroAddress();
        electionContract = _election;
        emit ElectionContractSet(_election);
    }

    function registerVoter(address voter) public onlyOwner {
        if (voter == address(0)) revert ZeroAddress();
        if (_isRegistered[voter]) revert AlreadyRegistered();
        _isRegistered[voter] = true;
        totalRegistered++;
        emit VoterRegistered(voter, block.timestamp);
    }

    /// @notice Gas-efficient batch registration for admin voter uploads.
    function batchRegisterVoters(address[] calldata voters) external onlyOwner {
        uint256 len = voters.length;
        for (uint256 i = 0; i < len; ) {
            if (voters[i] != address(0) && !_isRegistered[voters[i]]) {
                _isRegistered[voters[i]] = true;
                totalRegistered++;
                emit VoterRegistered(voters[i], block.timestamp);
            }
            unchecked { ++i; }
        }
    }

    function removeVoter(address voter) external onlyOwner {
        if (!_isRegistered[voter]) revert NotRegistered();
        _isRegistered[voter] = false;
        totalRegistered--;
        emit VoterRemoved(voter, block.timestamp);
    }

    /// @notice Called exactly once by Election.vote() after a successful cast.
    function markVoted(address voter) external onlyElectionContract {
        if (!_isRegistered[voter]) revert NotRegistered();
        if (_hasVoted[voter]) revert AlreadyVoted();
        _hasVoted[voter] = true;
        emit VoterMarkedVoted(voter, block.timestamp);
    }

    function isEligible(address voter) external view returns (bool) {
        return _isRegistered[voter] && !_hasVoted[voter];
    }

    function isRegistered(address voter) external view returns (bool) {
        return _isRegistered[voter];
    }

    function hasVoted(address voter) external view returns (bool) {
        return _hasVoted[voter];
    }
}
