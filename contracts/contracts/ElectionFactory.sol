// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "./Election.sol";

/// @title ElectionFactory
/// @notice Entry point of the platform. Any approved admin can deploy a new,
///         fully isolated Election contract (with its own CandidateManager
///         and VoterRegistry). Keeps a registry of all elections for
///         discoverability by the frontend/backend indexer.
contract ElectionFactory is Ownable, Pausable {
    address[] public deployedElections;
    mapping(address => bool) public isApprovedAdmin;
    mapping(address => address[]) public electionsByCreator;

    event ElectionCreated(
        address indexed electionAddress,
        address indexed creator,
        string title,
        uint256 startTime,
        uint256 endTime
    );
    event AdminApproved(address indexed admin);
    event AdminRevoked(address indexed admin);

    error NotApprovedAdmin();

    modifier onlyApprovedAdmin() {
        if (!isApprovedAdmin[msg.sender] && msg.sender != owner()) {
            revert NotApprovedAdmin();
        }
        _;
    }

    constructor(address platformOwner) Ownable(platformOwner) {
        isApprovedAdmin[platformOwner] = true;
    }

    function approveAdmin(address admin) external onlyOwner {
        isApprovedAdmin[admin] = true;
        emit AdminApproved(admin);
    }

    function revokeAdmin(address admin) external onlyOwner {
        isApprovedAdmin[admin] = false;
        emit AdminRevoked(admin);
    }

    /// @notice Deploys a new Election + wires child-contract permissions
    ///         atomically, so the frontend gets back one usable address.
    function createElection(
        string calldata _title,
        string calldata _description,
        uint256 _startTime,
        uint256 _endTime
    ) external onlyApprovedAdmin whenNotPaused returns (address) {
        Election election = new Election(msg.sender, _title, _description, _startTime, _endTime);
        election.initializeChildPermissions();

        deployedElections.push(address(election));
        electionsByCreator[msg.sender].push(address(election));

        emit ElectionCreated(address(election), msg.sender, _title, _startTime, _endTime);
        return address(election);
    }

    function getElections() external view returns (address[] memory) {
        return deployedElections;
    }

    function getElectionsByCreator(address creator) external view returns (address[] memory) {
        return electionsByCreator[creator];
    }

    function totalElections() external view returns (uint256) {
        return deployedElections.length;
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }
}
