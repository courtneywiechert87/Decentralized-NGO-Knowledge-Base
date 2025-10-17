import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, stringUtf8CV, uintCV, buffCV, listCV, tupleCV, optionalCV, responseOkCV, responseErrorCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_HASH = 101;
const ERR_INVALID_TITLE = 102;
const ERR_INVALID_CATEGORY = 103;
const ERR_INVALID_DESCRIPTION = 104;
const ERR_INVALID_EVIDENCE = 105;
const ERR_INVALID_NGO_ID = 106;
const ERR_ENTRY_ALREADY_EXISTS = 107;
const ERR_ENTRY_NOT_FOUND = 108;
const ERR_AUTHORITY_NOT_VERIFIED = 110;
const ERR_INVALID_VERSION = 111;
const ERR_INVALID_STATUS = 112;
const ERR_MAX_ENTRIES_EXCEEDED = 113;
const ERR_INVALID_EVIDENCE_COUNT = 115;
const ERR_INVALID_URL_LENGTH = 116;
const ERR_INVALID_PARAM = 120;

interface Entry {
  hash: Uint8Array;
  title: string;
  category: bigint;
  description: string;
  evidence: string[];
  submitter: string;
  timestamp: bigint;
  version: bigint;
  citationCount: bigint;
  status: string;
}

interface EntryVersion {
  prevVersion: bigint | null;
  updateTimestamp: bigint;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class KnowledgeEntryMock {
  state: {
    nextEntryId: bigint;
    maxEntries: bigint;
    submissionFee: bigint;
    authorityContract: string | null;
    entries: Map<bigint, Entry>;
    entriesByHash: Map<string, bigint>;
    entryVersions: Map<bigint, EntryVersion>;
  } = {
    nextEntryId: 0n,
    maxEntries: 10000n,
    submissionFee: 500n,
    authorityContract: null,
    entries: new Map(),
    entriesByHash: new Map(),
    entryVersions: new Map(),
  };
  blockHeight: bigint = 0n;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: bigint; from: string; to: string | null }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextEntryId: 0n,
      maxEntries: 10000n,
      submissionFee: 500n,
      authorityContract: null,
      entries: new Map(),
      entriesByHash: new Map(),
      entryVersions: new Map(),
    };
    this.blockHeight = 0n;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: false };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: false };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setSubmissionFee(newFee: bigint): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.submissionFee = newFee;
    return { ok: true, value: true };
  }

  setMaxEntries(newMax: bigint): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.maxEntries = newMax;
    return { ok: true, value: true };
  }

  submitEntry(
    hash: Uint8Array,
    title: string,
    category: bigint,
    description: string,
    evidence: string[],
    ngoId: string
  ): Result<bigint> {
    if (this.state.nextEntryId >= this.state.maxEntries) return { ok: false, value: ERR_MAX_ENTRIES_EXCEEDED };
    if (hash.length !== 32) return { ok: false, value: ERR_INVALID_HASH };
    if (title.length === 0 || title.length > 100) return { ok: false, value: ERR_INVALID_TITLE };
    if (category >= 100n) return { ok: false, value: ERR_INVALID_CATEGORY };
    if (description.length > 5000) return { ok: false, value: ERR_INVALID_DESCRIPTION };
    if (evidence.length > 10) return { ok: false, value: ERR_INVALID_EVIDENCE_COUNT };
    if (evidence.some(url => url.length > 200)) return { ok: false, value: ERR_INVALID_URL_LENGTH };
    if (ngoId === this.caller) return { ok: false, value: ERR_INVALID_NGO_ID };
    const hashKey = hash.toString();
    if (this.state.entriesByHash.has(hashKey)) return { ok: false, value: ERR_ENTRY_ALREADY_EXISTS };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };

    this.stxTransfers.push({ amount: this.state.submissionFee, from: this.caller, to: this.state.authorityContract });

    const id = this.state.nextEntryId;
    const entry: Entry = {
      hash,
      title,
      category,
      description,
      evidence,
      submitter: this.caller,
      timestamp: this.blockHeight,
      version: 1n,
      citationCount: 0n,
      status: "active",
    };
    this.state.entries.set(id, entry);
    this.state.entriesByHash.set(hashKey, id);
    this.state.nextEntryId++;
    return { ok: true, value: id };
  }

  getEntry(id: bigint): Entry | null {
    return this.state.entries.get(id) || null;
  }

  updateEntry(
    id: bigint,
    newHash: Uint8Array,
    newTitle: string,
    newDescription: string,
    newEvidence: string[]
  ): Result<boolean> {
    const entry = this.state.entries.get(id);
    if (!entry) return { ok: false, value: false };
    if (entry.submitter !== this.caller) return { ok: false, value: false };
    if (newHash.length !== 32) return { ok: false, value: false };
    if (newTitle.length === 0 || newTitle.length > 100) return { ok: false, value: false };
    if (newDescription.length > 5000) return { ok: false, value: false };
    if (newEvidence.length > 10) return { ok: false, value: false };
    if (newEvidence.some(url => url.length > 200)) return { ok: false, value: false };
    const oldHashKey = entry.hash.toString();
    const newHashKey = newHash.toString();
    if (oldHashKey !== newHashKey && this.state.entriesByHash.has(newHashKey)) {
      return { ok: false, value: false };
    }

    const updated: Entry = {
      ...entry,
      hash: newHash,
      title: newTitle,
      description: newDescription,
      evidence: newEvidence,
      timestamp: this.blockHeight,
      version: entry.version + 1n,
    };
    this.state.entries.set(id, updated);
    if (oldHashKey !== newHashKey) {
      this.state.entriesByHash.delete(oldHashKey);
      this.state.entriesByHash.set(newHashKey, id);
    }
    this.state.entryVersions.set(id, {
      prevVersion: entry.version,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  incrementCitation(id: bigint): Result<boolean> {
    const entry = this.state.entries.get(id);
    if (!entry) return { ok: false, value: false };
    this.state.entries.set(id, { ...entry, citationCount: entry.citationCount + 1n });
    return { ok: true, value: true };
  }

  changeStatus(id: bigint, newStatus: string): Result<boolean> {
    const entry = this.state.entries.get(id);
    if (!entry) return { ok: false, value: false };
    if (entry.submitter !== this.caller) return { ok: false, value: false };
    if (!["active", "deprecated", "archived"].includes(newStatus)) return { ok: false, value: false };
    this.state.entries.set(id, { ...entry, status: newStatus });
    return { ok: true, value: true };
  }

  getEntryDetails(id: bigint): Entry | null {
    return this.getEntry(id);
  }

  verifyHash(id: bigint, providedHash: Uint8Array): boolean {
    const entry = this.getEntry(id);
    if (!entry) return false;
    return entry.hash.toString() === providedHash.toString();
  }

  getEntryCount(): Result<bigint> {
    return { ok: true, value: this.state.nextEntryId };
  }

  checkEntryExistence(hash: Uint8Array): Result<boolean> {
    return { ok: true, value: this.state.entriesByHash.has(hash.toString()) };
  }
}

describe("KnowledgeEntry", () => {
  let contract: KnowledgeEntryMock;

  beforeEach(() => {
    contract = new KnowledgeEntryMock();
    contract.reset();
  });

  it("submits an entry successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const hash = new Uint8Array(32).fill(1);
    const result = contract.submitEntry(
      hash,
      "Test Title",
      1n,
      "Test Description",
      ["http://example.com"],
      "ST3NGO"
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0n);

    const entry = contract.getEntry(0n);
    expect(entry?.title).toBe("Test Title");
    expect(entry?.category).toBe(1n);
    expect(entry?.description).toBe("Test Description");
    expect(entry?.evidence).toEqual(["http://example.com"]);
    expect(entry?.submitter).toBe("ST1TEST");
    expect(entry?.version).toBe(1n);
    expect(entry?.citationCount).toBe(0n);
    expect(entry?.status).toBe("active");
    expect(contract.stxTransfers).toEqual([{ amount: 500n, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects duplicate entry hashes", () => {
    contract.setAuthorityContract("ST2TEST");
    const hash = new Uint8Array(32).fill(1);
    contract.submitEntry(
      hash,
      "Test Title",
      1n,
      "Test Description",
      ["http://example.com"],
      "ST3NGO"
    );
    const result = contract.submitEntry(
      hash,
      "Another Title",
      2n,
      "Another Description",
      ["http://another.com"],
      "ST4NGO"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ENTRY_ALREADY_EXISTS);
  });

  it("rejects submission without authority contract", () => {
    const hash = new Uint8Array(32).fill(1);
    const result = contract.submitEntry(
      hash,
      "Test Title",
      1n,
      "Test Description",
      ["http://example.com"],
      "ST3NGO"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("rejects invalid hash length", () => {
    contract.setAuthorityContract("ST2TEST");
    const hash = new Uint8Array(31).fill(1);
    const result = contract.submitEntry(
      hash,
      "Test Title",
      1n,
      "Test Description",
      ["http://example.com"],
      "ST3NGO"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_HASH);
  });

  it("rejects invalid title length", () => {
    contract.setAuthorityContract("ST2TEST");
    const hash = new Uint8Array(32).fill(1);
    const result = contract.submitEntry(
      hash,
      "",
      1n,
      "Test Description",
      ["http://example.com"],
      "ST3NGO"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_TITLE);
  });

  it("updates an entry successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const oldHash = new Uint8Array(32).fill(1);
    contract.submitEntry(
      oldHash,
      "Old Title",
      1n,
      "Old Description",
      ["http://old.com"],
      "ST3NGO"
    );
    const newHash = new Uint8Array(32).fill(2);
    const result = contract.updateEntry(0n, newHash, "New Title", "New Description", ["http://new.com"]);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const entry = contract.getEntry(0n);
    expect(entry?.title).toBe("New Title");
    expect(entry?.description).toBe("New Description");
    expect(entry?.evidence).toEqual(["http://new.com"]);
    expect(entry?.version).toBe(2n);
    const version = contract.state.entryVersions.get(0n);
    expect(version?.prevVersion).toBe(1n);
    expect(version?.updater).toBe("ST1TEST");
  });

  it("rejects update for non-existent entry", () => {
    contract.setAuthorityContract("ST2TEST");
    const hash = new Uint8Array(32).fill(1);
    const result = contract.updateEntry(99n, hash, "New Title", "New Description", ["http://new.com"]);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects update by non-submitter", () => {
    contract.setAuthorityContract("ST2TEST");
    const hash = new Uint8Array(32).fill(1);
    contract.submitEntry(
      hash,
      "Test Title",
      1n,
      "Test Description",
      ["http://example.com"],
      "ST3NGO"
    );
    contract.caller = "ST3FAKE";
    const newHash = new Uint8Array(32).fill(2);
    const result = contract.updateEntry(0n, newHash, "New Title", "New Description", ["http://new.com"]);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("increments citation count successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const hash = new Uint8Array(32).fill(1);
    contract.submitEntry(
      hash,
      "Test Title",
      1n,
      "Test Description",
      ["http://example.com"],
      "ST3NGO"
    );
    const result = contract.incrementCitation(0n);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const entry = contract.getEntry(0n);
    expect(entry?.citationCount).toBe(1n);
  });

  it("changes status successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const hash = new Uint8Array(32).fill(1);
    contract.submitEntry(
      hash,
      "Test Title",
      1n,
      "Test Description",
      ["http://example.com"],
      "ST3NGO"
    );
    const result = contract.changeStatus(0n, "deprecated");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const entry = contract.getEntry(0n);
    expect(entry?.status).toBe("deprecated");
  });

  it("rejects invalid status change", () => {
    contract.setAuthorityContract("ST2TEST");
    const hash = new Uint8Array(32).fill(1);
    contract.submitEntry(
      hash,
      "Test Title",
      1n,
      "Test Description",
      ["http://example.com"],
      "ST3NGO"
    );
    const result = contract.changeStatus(0n, "invalid");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("verifies hash correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    const hash = new Uint8Array(32).fill(1);
    contract.submitEntry(
      hash,
      "Test Title",
      1n,
      "Test Description",
      ["http://example.com"],
      "ST3NGO"
    );
    const result = contract.verifyHash(0n, hash);
    expect(result).toBe(true);
    const wrongHash = new Uint8Array(32).fill(2);
    const wrongResult = contract.verifyHash(0n, wrongHash);
    expect(wrongResult).toBe(false);
  });

  it("returns correct entry count", () => {
    contract.setAuthorityContract("ST2TEST");
    const hash1 = new Uint8Array(32).fill(1);
    contract.submitEntry(
      hash1,
      "Title1",
      1n,
      "Desc1",
      ["http://1.com"],
      "ST3NGO"
    );
    const hash2 = new Uint8Array(32).fill(2);
    contract.submitEntry(
      hash2,
      "Title2",
      2n,
      "Desc2",
      ["http://2.com"],
      "ST4NGO"
    );
    const result = contract.getEntryCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2n);
  });

  it("checks entry existence correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    const hash = new Uint8Array(32).fill(1);
    contract.submitEntry(
      hash,
      "Test Title",
      1n,
      "Test Description",
      ["http://example.com"],
      "ST3NGO"
    );
    const result = contract.checkEntryExistence(hash);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const wrongHash = new Uint8Array(32).fill(2);
    const result2 = contract.checkEntryExistence(wrongHash);
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("sets submission fee successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setSubmissionFee(1000n);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.submissionFee).toBe(1000n);
    const hash = new Uint8Array(32).fill(1);
    contract.submitEntry(
      hash,
      "Test Title",
      1n,
      "Test Description",
      ["http://example.com"],
      "ST3NGO"
    );
    expect(contract.stxTransfers).toEqual([{ amount: 1000n, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects max entries exceeded", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.state.maxEntries = 1n;
    const hash1 = new Uint8Array(32).fill(1);
    contract.submitEntry(
      hash1,
      "Title1",
      1n,
      "Desc1",
      ["http://1.com"],
      "ST3NGO"
    );
    const hash2 = new Uint8Array(32).fill(2);
    const result = contract.submitEntry(
      hash2,
      "Title2",
      2n,
      "Desc2",
      ["http://2.com"],
      "ST4NGO"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_ENTRIES_EXCEEDED);
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2TEST");
  });

  it("rejects invalid authority contract", () => {
    const result = contract.setAuthorityContract("SP000000000000000000002Q6VF78");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });
});