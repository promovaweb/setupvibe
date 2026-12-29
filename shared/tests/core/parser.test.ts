import "../../../linux/src/edition.ts";
/** argv parser and registry tests. */
import { describe, expect, test } from "bun:test";
import { parse } from "../../core/cli/parser.ts";
import { root } from "../../core/cli/commands.ts";
import { AppError } from "../../core/app/errors.ts";
import { ExitCode } from "../../core/app/exit-codes.ts";

describe("parser", () => {
  test("resolves nested subcommands, arguments and options", () => {
    const p = parse(root, ["config", "set", "output.format", "json", "--json"]);
    expect(p.path).toEqual(["config", "set"]);
    expect(p.args).toEqual(["output.format", "json"]);
    expect(p.options.json).toBe(true);
  });

  test("accepts --key=value and aliases", () => {
    const p = parse(root, ["tui", "--tab=about"]);
    expect(p.options.tab).toBe("about");
    const h = parse(root, ["-h"]);
    expect(h.options.help).toBe(true);
  });

  test("a lone - is a value: the standard input", () => {
    const words = ["docker", "stack", "save", "app", "--file"];
    expect(parse(root, [...words, "-", "--json"]).options).toMatchObject({ file: "-", json: true });
    expect(() => parse(root, [...words, "--json"])).toThrow("requires a value");
  });

  test("--skill accepts an optional value", () => {
    expect(parse(root, ["--skill"]).options.skill).toBe(true);
    expect(parse(root, ["--skill", "mcp"]).options.skill).toBe("mcp");
  });

  test("rejects an unknown option with USAGE", () => {
    try {
      parse(root, ["about", "--nothing"]);
      throw new Error("should fail");
    } catch (e) {
      expect(e).toBeInstanceOf(AppError);
      expect((e as AppError).code).toBe(ExitCode.USAGE);
    }
  });

  // SPECSFY: SPEC-0019 AC-003 US-001 FR-001 NFR-001
  test("rejects a missing required argument", () => {
    expect(() => parse(root, ["config", "get"])).toThrow(/Missing arguments/);
  });

  // SPECSFY: SPEC-0019 AC-003 US-001 FR-001 NFR-001
  test("rejects a value outside the accepted list", () => {
    expect(() => parse(root, ["tui", "--tab", "nothing"])).toThrow(/Accepted/);
    expect(() => parse(root, ["docs", "nothing"])).toThrow(/Accepted/);
  });

  test("a repeatable option joins its values by line breaks; any other keeps the last one", () => {
    const command = { name: "root", description: "", options: [
      { name: "--key", aliases: ["-k"], description: "", argument: { name: "key" }, repeatable: true },
      { name: "--name", description: "", argument: { name: "name" } },
    ] };
    expect(parse(command, ["--key", "a b", "-k", "c", "--key=d=e"]).options).toEqual({ key: "a b\nc\nd=e" });
    expect(parse(command, ["--key", "a"]).options).toEqual({ key: "a" });
    expect(parse(command, ["--key=", "--key", "a"]).options).toEqual({ key: "\na" });
    expect(parse(command, ["--name", "a", "--name", "b"]).options).toEqual({ name: "b" });
  });

  test("a repeatable option checks each value against the accepted list", () => {
    const command = { name: "root", description: "", options: [{ name: "--type", description: "", argument: { name: "type", values: ["a", "b"] }, repeatable: true }] };
    expect(parse(command, ["--type", "a", "--type", "b"]).options.type).toBe("a\nb");
    expect(() => parse(command, ["--type", "a", "--type", "c"])).toThrow(/Accepted/);
    expect(() => parse(command, ["--type", "a", "--type"])).toThrow(/requires a value/);
  });

  test("-- ends option parsing", () => {
    const p = parse(root, ["config", "get", "--", "--json"]);
    expect(p.args).toEqual(["--json"]);
    expect(p.options.json).toBeUndefined();
  });
});
