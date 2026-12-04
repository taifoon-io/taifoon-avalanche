// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {TaifoonSellerClaims} from "../src/TaifoonSellerClaims.sol";

contract MockUSDC is ERC20("USD Coin", "USDC") {
    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

/// The vectors are packages/resale/core/claims.mjs's (script/vectors.mjs): the same leaf, tree, Root type and domain on both sides.
contract TaifoonSellerClaimsTest is Test {
    address VAULT;
    address constant OWNER = address(0x0e1);
    uint256 constant SIGNER_PK = 0xA11CE;
    uint256 constant PER_CLAIM = 5_000_000;
    uint256 constant PER_DAY = 1_000_000_000;

    string json;
    MockUSDC usdc;
    TaifoonSellerClaims c;

    function setUp() public {
        json = vm.readFile("test/fixtures/claims-vectors.json");
        vm.chainId(vm.parseJsonUint(json, ".domain.chainId"));
        address token = vm.parseJsonAddress(json, ".token");
        VAULT = vm.parseJsonAddress(json, ".fundsFrom");
        deployCodeTo("TaifoonSellerClaims.t.sol:MockUSDC", token);
        usdc = MockUSDC(token);
        deployCodeTo(
            "TaifoonSellerClaims.sol:TaifoonSellerClaims",
            abi.encode(OWNER, token, VAULT, vm.addr(SIGNER_PK), PER_CLAIM, PER_DAY),
            vm.parseJsonAddress(json, ".domain.verifyingContract")
        );
        c = TaifoonSellerClaims(vm.parseJsonAddress(json, ".domain.verifyingContract"));
        usdc.mint(VAULT, 100_000_000);
        vm.prank(VAULT);
        usdc.approve(address(c), type(uint256).max);
        vm.roll(53_200_000);
        vm.warp(1_793_000_000);
    }

    // ── helpers ───────────────────────────────────────────────────────────────────────────────────────────────────

    function _root(uint256 e) internal view returns (TaifoonSellerClaims.Root memory r) {
        string memory p = string.concat(".epochs[", vm.toString(e), "]");
        r.root = vm.parseJsonBytes32(json, string.concat(p, ".root"));
        r.epoch = uint64(vm.parseJsonUint(json, string.concat(p, ".epoch")));
        r.total = vm.parseJsonUint(json, string.concat(p, ".total"));
        r.fromBlock = uint64(vm.parseJsonUint(json, string.concat(p, ".fromBlock")));
        r.toBlock = uint64(vm.parseJsonUint(json, string.concat(p, ".toBlock")));
    }

    function _sign(TaifoonSellerClaims.Root memory r, uint256 pk) internal view returns (bytes memory) {
        (uint8 v, bytes32 rs, bytes32 s) = vm.sign(pk, c.rootDigest(r));
        return abi.encodePacked(rs, s, v);
    }

    function _leaf(uint256 e, uint256 i)
        internal
        view
        returns (address payee, uint256 cumulative, bytes32[] memory proof)
    {
        string memory p = string.concat(".epochs[", vm.toString(e), "]");
        payee = vm.parseJsonAddressArray(json, string.concat(p, ".payees"))[i];
        cumulative = vm.parseJsonUintArray(json, string.concat(p, ".cumulatives"))[i];
        proof = vm.parseJsonBytes32Array(json, string.concat(p, ".leaves[", vm.toString(i), "].proof"));
    }

    function _count(uint256 e) internal view returns (uint256) {
        return vm.parseJsonAddressArray(json, string.concat(".epochs[", vm.toString(e), "].payees")).length;
    }

    function _publish(uint256 e) internal returns (TaifoonSellerClaims.Root memory r) {
        r = _root(e);
        c.publish(r, _sign(r, SIGNER_PK));
    }

    // ── the vectors ───────────────────────────────────────────────────────────────────────────────────────────────

    function test_vectors_match_the_js() public view {
        assertEq(c.ROOT_TYPEHASH(), vm.parseJsonBytes32(json, ".typehash"), "typehash");
        for (uint256 e; e < 2; ++e) {
            string memory p = string.concat(".epochs[", vm.toString(e), "]");
            assertEq(c.rootDigest(_root(e)), vm.parseJsonBytes32(json, string.concat(p, ".digest")), "digest");
            for (uint256 i; i < _count(e); ++i) {
                (address payee, uint256 cum,) = _leaf(e, i);
                bytes32 want = vm.parseJsonBytes32(json, string.concat(p, ".leaves[", vm.toString(i), "].leaf"));
                assertEq(c.leafOf(payee, cum), want, "leaf");
            }
        }
    }

    // ── claims ────────────────────────────────────────────────────────────────────────────────────────────────────

    function test_every_leaf_claims_its_cumulative_over_capped_claims() public {
        TaifoonSellerClaims.Root memory r = _publish(0);
        uint256 paid;
        for (uint256 i; i < _count(0); ++i) {
            (address payee, uint256 cum, bytes32[] memory proof) = _leaf(0, i);
            while (c.claimed(payee) < cum) paid += c.claim(payee, cum, proof, r, "");
            assertEq(usdc.balanceOf(payee), cum, "paid the cumulative");
            vm.expectRevert(TaifoonSellerClaims.NothingOwed.selector);
            c.claim(payee, cum, proof, r, "");
        }
        assertEq(paid, r.total, "the root's total, exactly");
        assertEq(usdc.balanceOf(VAULT), 100_000_000 - r.total);
    }

    function test_a_claim_is_capped_and_resumes() public {
        TaifoonSellerClaims.Root memory r = _publish(0);
        (address payee, uint256 cum, bytes32[] memory proof) = _leaf(0, 1); // 8,000,000 > the 5,000,000 cap
        assertEq(cum, 8_000_000);
        assertEq(c.claim(payee, cum, proof, r, ""), PER_CLAIM);
        assertEq(c.claim(payee, cum, proof, r, ""), 3_000_000);
    }

    function test_the_next_epoch_pays_the_difference_and_binds_a_late_payee() public {
        TaifoonSellerClaims.Root memory r1 = _publish(0);
        for (uint256 i; i < _count(0); ++i) {
            (address payee, uint256 cum, bytes32[] memory proof) = _leaf(0, i);
            while (c.claimed(payee) < cum) c.claim(payee, cum, proof, r1, "");
        }
        TaifoonSellerClaims.Root memory r2 = _root(1);
        bytes memory sig = _sign(r2, SIGNER_PK);
        for (uint256 i; i < _count(1); ++i) {
            (address payee, uint256 cum, bytes32[] memory proof) = _leaf(1, i);
            if (c.claimed(payee) == cum) continue; // unchanged since epoch 1
            c.claim(payee, cum, proof, r2, sig); // the first claim publishes epoch 2; each pays only what grew
            assertEq(usdc.balanceOf(payee), cum);
        }
        (, uint64 epoch,,,) = c.latest();
        assertEq(epoch, 2);
        assertEq(usdc.balanceOf(address(0xa4)), 7_204, "the listing bound later is paid what it accrued before");
        // an older root still verifies, and pays nothing more
        (address p0, uint256 c0, bytes32[] memory pr0) = _leaf(0, 1);
        vm.expectRevert(TaifoonSellerClaims.NothingOwed.selector);
        c.claim(p0, c0, pr0, r1, "");
    }

    function test_claimMany_pays_a_batch_and_skips_what_is_paid() public {
        _publish(0);
        TaifoonSellerClaims.Claim[] memory batch = new TaifoonSellerClaims.Claim[](_count(0));
        for (uint256 i; i < batch.length; ++i) {
            (address payee, uint256 cum, bytes32[] memory proof) = _leaf(0, i);
            batch[i] = TaifoonSellerClaims.Claim(payee, cum, proof);
        }
        assertEq(c.claimMany(1, batch), 8_315 + PER_CLAIM + 2_500_000);
        assertEq(c.claimMany(1, batch), 3_000_000, "only the capped remainder");
        assertEq(c.claimMany(1, batch), 0);
    }

    function test_the_day_cap_bounds_every_claim() public {
        vm.prank(OWNER);
        c.setCaps(PER_CLAIM, 6_000_000);
        TaifoonSellerClaims.Root memory r = _publish(0);
        (address a2, uint256 c2, bytes32[] memory p2) = _leaf(0, 1);
        (address a3, uint256 c3, bytes32[] memory p3) = _leaf(0, 2);
        assertEq(c.claim(a2, c2, p2, r, ""), PER_CLAIM);
        assertEq(c.claim(a3, c3, p3, r, ""), 1_000_000, "what is left of the day");
        vm.expectRevert(TaifoonSellerClaims.DayCapReached.selector);
        c.claim(a3, c3, p3, r, "");
        vm.warp(block.timestamp + 1 days);
        assertEq(c.claim(a3, c3, p3, r, ""), 1_500_000);
    }

    // ── refusals ──────────────────────────────────────────────────────────────────────────────────────────────────

    function test_refuses_a_root_not_signed_by_the_signer() public {
        TaifoonSellerClaims.Root memory r = _root(0);
        bytes memory sig = _sign(r, 0xB0B);
        vm.expectRevert(TaifoonSellerClaims.BadSignature.selector);
        c.publish(r, sig);
    }

    function test_refuses_a_wrong_proof_or_amount() public {
        TaifoonSellerClaims.Root memory r = _publish(0);
        (address payee, uint256 cum, bytes32[] memory proof) = _leaf(0, 0);
        vm.expectRevert(TaifoonSellerClaims.BadProof.selector);
        c.claim(payee, cum + 1, proof, r, "");
        vm.expectRevert(TaifoonSellerClaims.BadProof.selector);
        c.claim(address(0xbad), cum, proof, r, "");
    }

    function test_refuses_an_unknown_root() public {
        TaifoonSellerClaims.Root memory r = _publish(0);
        (address payee, uint256 cum, bytes32[] memory proof) = _leaf(0, 0);
        r.root = keccak256("another");
        vm.expectRevert(TaifoonSellerClaims.UnknownRoot.selector);
        c.claim(payee, cum, proof, r, "");
    }

    function test_roots_chain() public {
        TaifoonSellerClaims.Root memory r1 = _publish(0);
        _refuse(r1, TaifoonSellerClaims.StaleRoot.selector);

        TaifoonSellerClaims.Root memory r = _root(1);
        r.fromBlock = r1.toBlock; // overlaps the last root's blocks
        _refuse(r, TaifoonSellerClaims.BadBlocks.selector);

        r = _root(1);
        r.toBlock = uint64(block.number); // not yet final
        _refuse(r, TaifoonSellerClaims.BadBlocks.selector);

        r = _root(1);
        r.total = r1.total - 1;
        _refuse(r, TaifoonSellerClaims.TotalLowered.selector);

        _publish(1);
    }

    /// sign first (rootDigest is a call), then expect the publish to revert
    function _refuse(TaifoonSellerClaims.Root memory r, bytes4 why) internal {
        bytes memory sig = _sign(r, SIGNER_PK);
        vm.expectRevert(why);
        c.publish(r, sig);
    }

    function test_owner_bounds() public {
        TaifoonSellerClaims.Root memory r = _root(0);
        bytes memory sig = _sign(r, SIGNER_PK);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, address(this)));
        c.setSigner(address(this));
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, address(this)));
        c.pause();

        vm.prank(OWNER);
        c.pause();
        vm.expectRevert(Pausable.EnforcedPause.selector);
        c.publish(r, sig);
        vm.prank(OWNER);
        c.unpause();

        vm.prank(OWNER);
        c.setSigner(vm.addr(0xB0B)); // a rotation retires the old signer's roots
        vm.expectRevert(TaifoonSellerClaims.BadSignature.selector);
        c.publish(r, sig);
        c.publish(r, _sign(r, 0xB0B));

        vm.prank(OWNER);
        vm.expectRevert(TaifoonSellerClaims.BadCaps.selector);
        c.setCaps(10, 9);
    }

    function test_the_owner_cannot_take_the_vaults_money() public {
        _publish(0);
        vm.startPrank(OWNER);
        (bool ok,) = address(c).call(abi.encodeWithSignature("sweep(address)", OWNER));
        assertFalse(ok, "no sweep");
        vm.stopPrank();
        assertEq(usdc.balanceOf(OWNER), 0);
    }

    // ── fuzz: one payee, any balance, any caps: the claims sum to the cumulative, never more ──────────────────────

    function testFuzz_claims_sum_to_the_cumulative(uint96 cumulative, uint32 perClaim) public {
        cumulative = uint96(bound(cumulative, 1, 100_000_000));
        perClaim = uint32(bound(perClaim, 1, 100_000_000));
        vm.prank(OWNER);
        c.setCaps(perClaim, PER_DAY);
        address payee = address(0xfeed);
        bytes32 leaf = c.leafOf(payee, cumulative); // a one-leaf tree: the root is the leaf, the proof is empty
        TaifoonSellerClaims.Root memory r = TaifoonSellerClaims.Root(leaf, 1, cumulative, 1, 2);
        bytes memory sig = _sign(r, SIGNER_PK);
        bytes32[] memory none;
        uint256 paid;
        for (uint256 n; n < 200 && c.claimed(payee) < cumulative; ++n) {
            paid += c.claim(payee, cumulative, none, r, sig);
        }
        if (c.claimed(payee) == cumulative) {
            assertEq(paid, cumulative);
            assertEq(usdc.balanceOf(payee), cumulative);
        } else {
            assertEq(paid, 200 * uint256(perClaim));
        }
        assertLe(c.claimed(payee), cumulative);
    }
}
