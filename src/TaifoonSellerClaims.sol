// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title TaifoonSellerClaims — the sellers of resold sales are paid by claim (_SELLER_CLAIMS_v1_, coord lang/cue/seller-claims.cue).
///
/// Every settled sale accrues the seller's part to its listing; the listing's verified payout is the payee. Once per epoch the
/// off-box signer (coord-sign, purpose payout.root) signs ONE root of cumulative balances per payee, and only within the seller
/// parts of the buyer money it read into our vault in the epoch's blocks. Anyone may publish that root and claim for a payee by
/// proof: the contract pays cumulative − claimed[payee] from the vault the buyers paid into (transferFrom on its allowance), so
/// the seller pulls on its own clock or our keeper pushes a batch. No person signs a payout.
///
/// The bounds are the contract's own, set by the owner: one signer, a per-claim cap (a larger balance is paid over several
/// claims), a per-day cap over all claims, a pause. Roots chain: each published root has a later epoch, starts after the
/// last root's blocks, ends before the current block, and never lowers the total. An older accepted root stays claimable
/// (amounts only grow, so it pays at most what the newest would). The owner cannot move money: there is no sweep and no upgrade.
///
/// Leaf (OpenZeppelin StandardMerkleTree): keccak256(bytes.concat(keccak256(abi.encode(payee, token, cumulative)))), sorted pairs.
/// The same leaf, tree and digest in JS: taifoon-agents packages/resale/core/claims.mjs; vectors test/fixtures/claims-vectors.json.
contract TaifoonSellerClaims is EIP712, Ownable2Step, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Root {
        bytes32 root;
        uint64 epoch;
        uint256 total;
        uint64 fromBlock;
        uint64 toBlock;
    }

    struct Claim {
        address payee;
        uint256 cumulative;
        bytes32[] proof;
    }

    bytes32 public constant ROOT_TYPEHASH =
        keccak256("Root(bytes32 root,uint64 epoch,uint256 total,uint64 fromBlock,uint64 toBlock)");

    IERC20 public immutable token;
    /// The vault the buyers paid into; this contract draws on its allowance and never holds a float.
    address public immutable fundsFrom;

    address public signer;
    uint256 public perClaimCap;
    uint256 public perDayCap;

    /// The latest published root; rootOf[epoch] for every accepted epoch.
    Root public latest;
    mapping(uint64 => bytes32) public rootOf;
    mapping(address => uint256) public claimed;
    mapping(uint256 => uint256) public paidOnDay;

    event RootPublished(uint64 indexed epoch, bytes32 root, uint256 total, uint64 fromBlock, uint64 toBlock);
    event Claimed(address indexed payee, uint64 indexed epoch, uint256 amount, uint256 claimedTotal);
    event SignerSet(address signer);
    event CapsSet(uint256 perClaimCap, uint256 perDayCap);

    error BadSignature();
    error StaleRoot();
    error BadBlocks();
    error TotalLowered();
    error UnknownRoot();
    error BadProof();
    error NothingOwed();
    error DayCapReached();
    error BadCaps();
    error ZeroAddress();

    constructor(
        address owner_,
        IERC20 token_,
        address fundsFrom_,
        address signer_,
        uint256 perClaimCap_,
        uint256 perDayCap_
    ) EIP712("TaifoonSellerClaims", "1") Ownable(owner_) {
        if (address(token_) == address(0) || fundsFrom_ == address(0) || signer_ == address(0)) {
            revert ZeroAddress();
        }
        token = token_;
        fundsFrom = fundsFrom_;
        _setSigner(signer_);
        _setCaps(perClaimCap_, perDayCap_);
    }

    // ── read ──────────────────────────────────────────────────────────────────────────────────────────────────────

    function rootDigest(Root calldata r) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(ROOT_TYPEHASH, r.root, r.epoch, r.total, r.fromBlock, r.toBlock)));
    }

    function leafOf(address payee, uint256 cumulative) public view returns (bytes32) {
        return keccak256(bytes.concat(keccak256(abi.encode(payee, address(token), cumulative))));
    }

    /// What a claim against `epoch` would pay `payee` now (0 when nothing is owed, the proof is wrong or the day is spent).
    function claimable(uint64 epoch, address payee, uint256 cumulative, bytes32[] calldata proof)
        external
        view
        returns (uint256)
    {
        bytes32 root = rootOf[epoch];
        if (root == bytes32(0) || !MerkleProof.verifyCalldata(proof, root, leafOf(payee, cumulative))) return 0;
        return _due(payee, cumulative);
    }

    // ── publish and claim (anyone) ────────────────────────────────────────────────────────────────────────────────

    /// Accept a signed root: a later epoch, blocks after the last root's and before this block, a total never lower.
    function publish(Root calldata r, bytes calldata signature) public whenNotPaused {
        if (ECDSA.recover(rootDigest(r), signature) != signer) revert BadSignature();
        Root memory last = latest;
        if (r.epoch <= last.epoch) revert StaleRoot();
        if (r.fromBlock <= last.toBlock || r.toBlock < r.fromBlock || r.toBlock >= block.number) revert BadBlocks();
        if (r.total < last.total) revert TotalLowered();
        latest = r;
        rootOf[r.epoch] = r.root;
        emit RootPublished(r.epoch, r.root, r.total, r.fromBlock, r.toBlock);
    }

    /// Publish `r` when it is newer than the latest, then claim against it (the one call a seller makes).
    function claim(
        address payee,
        uint256 cumulative,
        bytes32[] calldata proof,
        Root calldata r,
        bytes calldata signature
    ) external returns (uint256) {
        if (r.epoch > latest.epoch) publish(r, signature);
        else if (rootOf[r.epoch] != r.root) revert UnknownRoot();
        return _claim(r.epoch, payee, cumulative, proof);
    }

    /// The keeper's batch against an accepted epoch; a claim that owes nothing is skipped, a wrong proof reverts the batch.
    function claimMany(uint64 epoch, Claim[] calldata claims) external returns (uint256 paid) {
        for (uint256 i; i < claims.length; ++i) {
            if (_due(claims[i].payee, claims[i].cumulative) == 0) continue;
            paid += _claim(epoch, claims[i].payee, claims[i].cumulative, claims[i].proof);
        }
    }

    // ── owner ─────────────────────────────────────────────────────────────────────────────────────────────────────

    function setSigner(address signer_) external onlyOwner {
        _setSigner(signer_);
    }

    function setCaps(uint256 perClaimCap_, uint256 perDayCap_) external onlyOwner {
        _setCaps(perClaimCap_, perDayCap_);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    // ── internal ──────────────────────────────────────────────────────────────────────────────────────────────────

    function _claim(uint64 epoch, address payee, uint256 cumulative, bytes32[] calldata proof)
        internal
        whenNotPaused
        nonReentrant
        returns (uint256 amount)
    {
        bytes32 root = rootOf[epoch];
        if (root == bytes32(0)) revert UnknownRoot();
        if (!MerkleProof.verifyCalldata(proof, root, leafOf(payee, cumulative))) revert BadProof();
        if (cumulative <= claimed[payee]) revert NothingOwed();
        amount = _due(payee, cumulative);
        if (amount == 0) revert DayCapReached();
        uint256 day = block.timestamp / 1 days;
        paidOnDay[day] += amount;
        uint256 total = claimed[payee] + amount;
        claimed[payee] = total;
        token.safeTransferFrom(fundsFrom, payee, amount);
        emit Claimed(payee, epoch, amount, total);
    }

    /// min(cumulative − claimed, the per-claim cap, what is left of the day's cap)
    function _due(address payee, uint256 cumulative) internal view returns (uint256 due) {
        uint256 done = claimed[payee];
        if (cumulative <= done) return 0;
        due = cumulative - done;
        if (due > perClaimCap) due = perClaimCap;
        uint256 spent = paidOnDay[block.timestamp / 1 days];
        uint256 left = spent >= perDayCap ? 0 : perDayCap - spent;
        if (due > left) due = left;
    }

    function _setSigner(address signer_) internal {
        if (signer_ == address(0)) revert ZeroAddress();
        signer = signer_;
        emit SignerSet(signer_);
    }

    function _setCaps(uint256 perClaimCap_, uint256 perDayCap_) internal {
        if (perClaimCap_ == 0 || perDayCap_ < perClaimCap_) revert BadCaps();
        perClaimCap = perClaimCap_;
        perDayCap = perDayCap_;
        emit CapsSet(perClaimCap_, perDayCap_);
    }
}
