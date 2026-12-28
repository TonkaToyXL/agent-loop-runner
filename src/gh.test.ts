import { describe, it, expect } from "vitest";
import { checksSummary, isMergeReady, isValidRepo, CheckRun, PrView } from "./gh.js"; // Or just './gh' since it's vitest/ts

describe("isValidRepo", () => {
  it.each(["owner/name", "Owner_1/repo.name-2"])("accepts %j", (repo) => {
    expect(isValidRepo(repo)).toBe(true);
  });

  it.each(["", "../foo", "owner/..", "./foo", "owner/.", "owner", "owner/", "/name", "owner/name/extra", "owner/name\n"])(
    "rejects %j",
    (repo) => {
      expect(isValidRepo(repo)).toBe(false);
    },
  );
});

describe("checksSummary", () => {
  it("all checks pass means green=true and failing empty", () => {
    const checks: CheckRun[] = [
      { name: "test1", state: "SUCCESS", bucket: "pass" },
      { name: "test2", state: "SUCCESS", bucket: "pass" },
    ];
    expect(checksSummary(checks)).toEqual({ green: true, failing: [] });
  });

  it("one FAILURE means green=false and failing contains that name", () => {
    const checks: CheckRun[] = [
      { name: "test1", state: "SUCCESS", bucket: "pass" },
      { name: "test2", state: "FAILURE", bucket: "fail" },
    ];
    expect(checksSummary(checks)).toEqual({ green: false, failing: ["test2"] });
  });

  it("one ERROR means green=false and failing contains that name", () => {
    const checks: CheckRun[] = [
      { name: "test1", state: "SUCCESS", bucket: "pass" },
      { name: "test2", state: "ERROR", bucket: "fail" },
    ];
    expect(checksSummary(checks)).toEqual({ green: false, failing: ["test2"] });
  });

  it("one PENDING with rest passing means green=false and failing empty", () => {
    const checks: CheckRun[] = [
      { name: "test1", state: "SUCCESS", bucket: "pass" },
      { name: "test2", state: "PENDING", bucket: "pending" },
    ];
    expect(checksSummary(checks)).toEqual({ green: false, failing: [] });
  });

  it("one IN_PROGRESS with rest passing means green=false and failing empty", () => {
    const checks: CheckRun[] = [
      { name: "test1", state: "SUCCESS", bucket: "pass" },
      { name: "test2", state: "IN_PROGRESS", bucket: "pending" },
    ];
    expect(checksSummary(checks)).toEqual({ green: false, failing: [] });
  });

  it("empty checks array means green=false and failing empty", () => {
    const checks: CheckRun[] = [];
    expect(checksSummary(checks)).toEqual({ green: false, failing: [] });
  });
});

describe("isMergeReady", () => {
  const basePr: PrView = {
    number: 1,
    title: "Test PR",
    url: "https://github.com/test/repo/pull/1",
    mergeable: "MERGEABLE",
    state: "OPEN",
    headRefName: "feature",
    baseRefName: "main",
    isDraft: false,
  };

  it("OPEN and MERGEABLE and all green means true", () => {
    const pr: PrView = { ...basePr };
    const checks: CheckRun[] = [
      { name: "test1", state: "SUCCESS", bucket: "pass" },
    ];
    expect(isMergeReady(pr, checks)).toBe(true);
  });

  it("draft PR means false", () => {
    const pr: PrView = { ...basePr, isDraft: true };
    const checks: CheckRun[] = [
      { name: "test1", state: "SUCCESS", bucket: "pass" },
    ];
    expect(isMergeReady(pr, checks)).toBe(false);
  });

  it("CLOSED PR means false", () => {
    const pr: PrView = { ...basePr, state: "CLOSED" };
    const checks: CheckRun[] = [
      { name: "test1", state: "SUCCESS", bucket: "pass" },
    ];
    expect(isMergeReady(pr, checks)).toBe(false);
  });

  it("CONFLICTING mergeable means false", () => {
    const pr: PrView = { ...basePr, mergeable: "CONFLICTING" };
    const checks: CheckRun[] = [
      { name: "test1", state: "SUCCESS", bucket: "pass" },
    ];
    expect(isMergeReady(pr, checks)).toBe(false);
  });

  it.each(["BLOCKED", "BEHIND", "DIRTY"])("merge state %s means false with green checks", (mergeStateStatus) => {
    const pr: PrView = { ...basePr, mergeStateStatus };
    const checks: CheckRun[] = [{ name: "test1", state: "SUCCESS", bucket: "pass" }];
    expect(isMergeReady(pr, checks)).toBe(false);
  });

  it("changes requested means false with green checks", () => {
    const pr: PrView = { ...basePr, mergeStateStatus: "CLEAN", reviewDecision: "CHANGES_REQUESTED" };
    const checks: CheckRun[] = [{ name: "test1", state: "SUCCESS", bucket: "pass" }];
    expect(isMergeReady(pr, checks)).toBe(false);
  });

  it("clean and approved with green checks means true", () => {
    const pr: PrView = { ...basePr, mergeStateStatus: "CLEAN", reviewDecision: "APPROVED" };
    const checks: CheckRun[] = [{ name: "test1", state: "SUCCESS", bucket: "pass" }];
    expect(isMergeReady(pr, checks)).toBe(true);
  });

  it("MERGEABLE but checks failing means false", () => {
    const pr: PrView = { ...basePr };
    const checks: CheckRun[] = [
      { name: "test1", state: "FAILURE", bucket: "fail" },
    ];
    expect(isMergeReady(pr, checks)).toBe(false);
  });

  it("MERGEABLE but checks pending means false", () => {
    const pr: PrView = { ...basePr };
    const checks: CheckRun[] = [
      { name: "test1", state: "PENDING", bucket: "pending" },
    ];
    expect(isMergeReady(pr, checks)).toBe(false);
  });
});
