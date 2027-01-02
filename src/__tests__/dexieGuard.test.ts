import { describe, expect, it } from "vitest";
import * as ts from "typescript";

/**
 * Penjaga dua kelas bug Dexie yang benar-benar pernah terjadi:
 *
 * 1. **Akses tabel di luar cakupan transaksi** (rilis v1.140.0 → v1.140.1).
 *    `markSessionDone` membaca `db.reports` di dalam transaksi
 *    `markSessionDoneWithCloseoutDraft` yang hanya memuat `students`, `sessions`,
 *    dan `captureDrafts`. Dexie memanggil `IDBTransaction.objectStore("reports")`
 *    untuk tabel yang tidak dibuka transaksi → `NotFoundError: The specified
 *    object store was not found`, dan seluruh simpan sesi terjadwal gagal.
 *
 * 2. **Index yang tidak terdaftar** (v16, auditLog `action`). `db.<tabel>.where(...)`
 *    atau `.orderBy(...)` pada keyPath tanpa index melempar SchemaError saat
 *    halaman dibuka / aksi dijalankan.
 *
 * Kedua pemindai bekerja statis di atas sumber `src/**` (tanpa membuka
 * IndexedDB), dan punya self-test dengan fixture buatan supaya terbukti bisa
 * gagal — bukan sekadar "selalu hijau karena tidak memeriksa apa pun".
 */

// ── Sumber aplikasi (tanpa berkas tes) ─────────────────────────────
const RAW_SOURCES = import.meta.glob("../**/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
}) as unknown as Record<string, string>;

function loadSourceFiles(): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  for (const [key, text] of Object.entries(RAW_SOURCES)) {
    // Hanya berkas di luar src/__tests__: kuncinya selalu diawali "../".
    if (!key.startsWith("../") || key.includes("__tests__") || key.endsWith(".d.ts")) continue;
    out.set("src/" + key.replace(/^(\.\.\/)+/, ""), text);
  }
  return out;
}

const REAL_FILES = loadSourceFiles();

// ── Penjaga 1: cakupan transaksi ───────────────────────────────────
const TABLE_NAMES: ReadonlySet<string> = new Set([
  "students", "sessions", "reports", "payments", "settings", "raporGrades",
  "followUps", "expenses", "iaeeProjects", "auditLog", "studyNotes", "captureDrafts",
]);

type FnNode = ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction;

interface ImportRef {
  module: string;
  imported: string;
  namespace: boolean;
}

interface ReexportRef {
  module: string;
  star: boolean;
  entries: { exported: string; imported: string }[];
}

interface ModuleRecord {
  file: string;
  sf: ts.SourceFile;
  localFns: Map<string, FnNode>;
  imports: Map<string, ImportRef>;
  exports: Map<string, string>;
  reexports: ReexportRef[];
}

interface AuditState {
  files: ReadonlyMap<string, string>;
  records: Map<string, ModuleRecord>;
}

type FnTarget = { node: FnNode; rec: ModuleRecord } | { namespaceOf: string };

interface SiteResult {
  file: string;
  line: number;
  fn: string;
  mode: string;
  scope: string[];
  accessed: string[];
  missing: string[];
  scopeUnresolved: string[];
  dynamic: string[];
  nestedTx: string[];
}

function unwrap(n: ts.Expression): ts.Expression {
  let cur = n;
  while (
    ts.isParenthesizedExpression(cur) || ts.isAsExpression(cur) ||
    ts.isNonNullExpression(cur) || ts.isSatisfiesExpression(cur)
  ) {
    cur = cur.expression;
  }
  return cur;
}

function isExported(node: ts.Node): boolean {
  if (!ts.canHaveModifiers(node)) return false;
  return (ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
}

function collectTopLevel(rec: ModuleRecord): void {
  for (const st of rec.sf.statements) {
    if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier)) {
      const mod = st.moduleSpecifier.text;
      const clause = st.importClause;
      if (!clause) continue;
      if (clause.name) {
        rec.imports.set(clause.name.text, { module: mod, imported: "default", namespace: false });
      }
      const nb = clause.namedBindings;
      if (nb && ts.isNamespaceImport(nb)) {
        rec.imports.set(nb.name.text, { module: mod, imported: "*", namespace: true });
      } else if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) {
          rec.imports.set(el.name.text, {
            module: mod,
            imported: el.propertyName ? el.propertyName.text : el.name.text,
            namespace: false,
          });
        }
      }
    } else if (ts.isFunctionDeclaration(st) && st.name) {
      rec.localFns.set(st.name.text, st);
      if (isExported(st)) rec.exports.set(st.name.text, st.name.text);
    } else if (ts.isVariableStatement(st)) {
      const exported = isExported(st);
      for (const d of st.declarationList.declarations) {
        if (!ts.isIdentifier(d.name) || !d.initializer) continue;
        const init = unwrap(d.initializer);
        if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) {
          rec.localFns.set(d.name.text, init);
          if (exported) rec.exports.set(d.name.text, d.name.text);
        }
      }
    } else if (ts.isExportDeclaration(st)) {
      if (st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier)) {
        const mod = st.moduleSpecifier.text;
        if (st.exportClause && ts.isNamedExports(st.exportClause)) {
          for (const el of st.exportClause.elements) {
            rec.reexports.push({
              module: mod,
              star: false,
              entries: [{
                exported: el.name.text,
                imported: el.propertyName ? el.propertyName.text : el.name.text,
              }],
            });
          }
        } else if (!st.exportClause) {
          rec.reexports.push({ module: mod, star: true, entries: [] });
        }
      } else if (st.exportClause && ts.isNamedExports(st.exportClause)) {
        for (const el of st.exportClause.elements) {
          rec.exports.set(el.name.text, el.propertyName ? el.propertyName.text : el.name.text);
        }
      }
    }
  }
}

function createState(files: ReadonlyMap<string, string>): AuditState {
  const records = new Map<string, ModuleRecord>();
  for (const [file, text] of files) {
    const sf = ts.createSourceFile(
      file, text, ts.ScriptTarget.Latest, true,
      file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const rec: ModuleRecord = {
      file, sf, localFns: new Map(), imports: new Map(), exports: new Map(), reexports: [],
    };
    collectTopLevel(rec);
    records.set(file, rec);
  }
  return { files, records };
}

function resolveSpecifier(state: AuditState, fromFile: string, spec: string): string | null {
  if (!spec.startsWith(".")) return null;
  const parts = fromFile.split("/");
  parts.pop();
  for (const seg of spec.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  const base = parts.join("/");
  for (const cand of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) {
    if (state.files.has(cand)) return cand;
  }
  return null;
}

function resolveExport(state: AuditState, modFile: string, exportName: string, seen: Set<string>): FnTarget | null {
  const key = `${modFile}#${exportName}`;
  if (seen.has(key)) return null;
  seen.add(key);
  const rec = state.records.get(modFile);
  if (!rec) return null;
  const localName = rec.exports.get(exportName);
  if (localName !== undefined) {
    const local = rec.localFns.get(localName);
    if (local) return { node: local, rec };
    if (rec.imports.has(localName)) return resolveImport(state, rec, localName, seen);
  }
  for (const re of rec.reexports) {
    const mod = resolveSpecifier(state, rec.file, re.module);
    if (!mod) continue;
    if (re.star) {
      const r = resolveExport(state, mod, exportName, seen);
      if (r) return r;
    } else {
      const e = re.entries.find((x) => x.exported === exportName);
      if (e) {
        const r = resolveExport(state, mod, e.imported, seen);
        if (r) return r;
      }
    }
  }
  return null;
}

function resolveImport(state: AuditState, rec: ModuleRecord, localName: string, seen: Set<string>): FnTarget | null {
  const imp = rec.imports.get(localName);
  if (!imp) return null;
  const mod = resolveSpecifier(state, rec.file, imp.module);
  if (!mod) return null;
  if (imp.namespace) return { namespaceOf: mod };
  return resolveExport(state, mod, imp.imported, seen);
}

function findFunction(state: AuditState, rec: ModuleRecord, name: string): FnTarget | null {
  const local = rec.localFns.get(name);
  if (local) return { node: local, rec };
  if (rec.imports.has(name)) return resolveImport(state, rec, name, new Set());
  return null;
}

interface ScopeResult {
  tables: Set<string>;
  unresolved: string[];
}

function isParameterOfEnclosingFunction(id: ts.Identifier): boolean {
  let cur: ts.Node | undefined = id.parent;
  while (cur) {
    if (ts.isFunctionLike(cur)) {
      return cur.parameters.some((p) => ts.isIdentifier(p.name) && p.name.text === id.text);
    }
    cur = cur.parent;
  }
  return false;
}

function findVariableDecl(sf: ts.SourceFile, id: ts.Identifier): ts.VariableDeclaration | null {
  let best: ts.VariableDeclaration | null = null;
  let bestStart = -1;
  const visit = (node: ts.Node): void => {
    if (
      ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === id.text &&
      node.initializer
    ) {
      const start = node.getStart(sf);
      if (start < id.getStart(sf) && start > bestStart) {
        best = node;
        bestStart = start;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return best;
}

function resolveTables(expr: ts.Expression, rec: ModuleRecord, seen: Set<ts.Node>): ScopeResult {
  const out: ScopeResult = { tables: new Set(), unresolved: [] };
  const n = unwrap(expr);
  if (seen.has(n)) return out;
  seen.add(n);

  if (ts.isPropertyAccessExpression(n)) {
    if (ts.isIdentifier(n.expression) && n.expression.text === "db" && TABLE_NAMES.has(n.name.text)) {
      out.tables.add(n.name.text);
      return out;
    }
    out.unresolved.push(n.getText(rec.sf));
    return out;
  }
  if (ts.isArrayLiteralExpression(n)) {
    for (const el of n.elements) {
      const inner = ts.isSpreadElement(el) ? el.expression : el;
      const sub = resolveTables(inner, rec, seen);
      sub.tables.forEach((t) => out.tables.add(t));
      out.unresolved.push(...sub.unresolved);
    }
    return out;
  }
  if (ts.isConditionalExpression(n)) {
    for (const branch of [n.whenTrue, n.whenFalse]) {
      const sub = resolveTables(branch, rec, seen);
      sub.tables.forEach((t) => out.tables.add(t));
      out.unresolved.push(...sub.unresolved);
    }
    return out;
  }
  if (ts.isIdentifier(n)) {
    if (isParameterOfEnclosingFunction(n)) {
      out.unresolved.push(n.text);
      return out;
    }
    const decl = findVariableDecl(rec.sf, n);
    if (decl?.initializer) return resolveTables(decl.initializer, rec, seen);
    out.unresolved.push(n.text);
    return out;
  }
  out.unresolved.push(n.getText(rec.sf));
  return out;
}

interface CollectorCtx {
  tables: Set<string>;
  dynamic: string[];
  nestedTx: string[];
  visited: Set<ts.Node>;
}

function collectImmediateLocals(fn: FnNode): Map<string, FnNode> {
  const locals = new Map<string, FnNode>();
  if (!fn.body || !ts.isBlock(fn.body)) return locals;
  for (const st of fn.body.statements) {
    if (ts.isFunctionDeclaration(st) && st.name) {
      locals.set(st.name.text, st);
    } else if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        if (!ts.isIdentifier(d.name) || !d.initializer) continue;
        const init = unwrap(d.initializer);
        if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) locals.set(d.name.text, init);
      }
    }
  }
  return locals;
}

function collectFromFunction(state: AuditState, fn: FnNode, rec: ModuleRecord, ctx: CollectorCtx): void {
  if (ctx.visited.has(fn)) return;
  ctx.visited.add(fn);
  const locals = collectImmediateLocals(fn);
  if (fn.body) walkNode(state, fn.body, rec, ctx, locals);
}

function walkNode(
  state: AuditState, node: ts.Node, rec: ModuleRecord, ctx: CollectorCtx, locals: Map<string, FnNode>,
): void {
  if (ts.isCallExpression(node)) {
    const callee = unwrap(node.expression);

    if (
      ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) &&
      callee.expression.text === "db" && callee.name.text === "table"
    ) {
      const a0 = node.arguments[0];
      if (a0 && ts.isStringLiteral(a0)) ctx.tables.add(a0.text);
      else ctx.dynamic.push(`db.table(${a0 ? a0.getText(rec.sf) : "?"})`);
    }

    // Transaksi bersarang punya cakupannya sendiri; dicatat untuk ditinjau,
    // bukan dianggap akses tabel transaksi luar.
    if (
      ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) &&
      callee.expression.text === "db" && callee.name.text === "transaction"
    ) {
      const line = rec.sf.getLineAndCharacterOfPosition(node.getStart(rec.sf)).line + 1;
      ctx.nestedTx.push(`${rec.file}:${line}`);
      return;
    }

    if (ts.isIdentifier(callee)) {
      const target = locals.has(callee.text)
        ? { node: locals.get(callee.text) as FnNode, rec }
        : findFunction(state, rec, callee.text);
      if (target && "node" in target) collectFromFunction(state, target.node, target.rec, ctx);
      for (const a of node.arguments) walkNode(state, a, rec, ctx, locals);
      return;
    }

    if (ts.isPropertyAccessExpression(callee)) {
      const base = unwrap(callee.expression);
      // Panggilan namespace: X.foo()
      if (ts.isIdentifier(base) && rec.imports.get(base.text)?.namespace) {
        const target = resolveImport(state, rec, base.text, new Set());
        if (target && "namespaceOf" in target) {
          const fn = resolveExport(state, target.namespaceOf, callee.name.text, new Set());
          if (fn && "node" in fn) collectFromFunction(state, fn.node, fn.rec, ctx);
        }
      }
      // obj.method(): objek bukan db; argumen tetap ditelusuri.
      for (const a of node.arguments) walkNode(state, a, rec, ctx, locals);
      walkNode(state, callee.expression, rec, ctx, locals);
      return;
    }

    node.forEachChild((c) => walkNode(state, c, rec, ctx, locals));
    return;
  }

  if (ts.isPropertyAccessExpression(node)) {
    if (ts.isIdentifier(node.expression) && node.expression.text === "db" && TABLE_NAMES.has(node.name.text)) {
      ctx.tables.add(node.name.text);
      return;
    }
  }

  if (ts.isElementAccessExpression(node)) {
    if (ts.isIdentifier(node.expression) && node.expression.text === "db") {
      ctx.dynamic.push(`db[${node.argumentExpression.getText(rec.sf)}]`);
      return;
    }
  }

  // Identifier yang merujuk fungsi proyek sebagai nilai: `list.map(helper)`.
  if (ts.isIdentifier(node)) {
    const parent = node.parent;
    const asValueArg = parent !== undefined && (
      (ts.isCallExpression(parent) && parent.arguments.includes(node)) ||
      (ts.isArrayLiteralExpression(parent) && parent.elements.includes(node))
    );
    if (asValueArg) {
      const target = locals.has(node.text)
        ? { node: locals.get(node.text) as FnNode, rec }
        : findFunction(state, rec, node.text);
      if (target && "node" in target) collectFromFunction(state, target.node, target.rec, ctx);
    }
    return;
  }

  // Deklarasi fungsi lokal hanya dianalisis bila dipanggil (lewat `locals`).
  if (ts.isFunctionDeclaration(node)) return;

  node.forEachChild((c) => walkNode(state, c, rec, ctx, locals));
}

function findTransactionCalls(sf: ts.SourceFile): ts.CallExpression[] {
  const sites: ts.CallExpression[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const callee = unwrap(node.expression);
      if (
        ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) &&
        callee.expression.text === "db" && callee.name.text === "transaction"
      ) {
        sites.push(node);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return sites;
}

function enclosingFnName(node: ts.Node): string {
  let cur: ts.Node | undefined = node.parent;
  while (cur) {
    if (ts.isFunctionDeclaration(cur) && cur.name) return cur.name.text;
    if (
      (ts.isArrowFunction(cur) || ts.isFunctionExpression(cur)) && cur.parent &&
      ts.isVariableDeclaration(cur.parent) && ts.isIdentifier(cur.parent.name)
    ) {
      return cur.parent.name.text;
    }
    cur = cur.parent;
  }
  return "(anonim)";
}

function auditTransactions(files: ReadonlyMap<string, string>): SiteResult[] {
  const state = createState(files);
  const results: SiteResult[] = [];
  for (const rec of state.records.values()) {
    for (const call of findTransactionCalls(rec.sf)) {
      const args = call.arguments;
      const line = rec.sf.getLineAndCharacterOfPosition(call.getStart(rec.sf)).line + 1;
      const fn = enclosingFnName(call);
      const modeArg = args[0] ? unwrap(args[0]) : null;
      const mode = modeArg && ts.isStringLiteral(modeArg) ? modeArg.text : "(dinamis)";
      const scope = new Set<string>();
      const scopeUnresolved: string[] = [];
      for (const a of args.slice(1, -1)) {
        const r = resolveTables(unwrap(a), rec, new Set());
        r.tables.forEach((t) => scope.add(t));
        scopeUnresolved.push(...r.unresolved);
      }
      let cb: FnTarget | null = null;
      const cbArg = args.length > 1 ? unwrap(args[args.length - 1]) : null;
      if (cbArg && (ts.isArrowFunction(cbArg) || ts.isFunctionExpression(cbArg))) {
        cb = { node: cbArg, rec };
      } else if (cbArg && ts.isIdentifier(cbArg)) {
        cb = findFunction(state, rec, cbArg.text);
      }
      const ctx: CollectorCtx = { tables: new Set(), dynamic: [], nestedTx: [], visited: new Set() };
      if (cb && "node" in cb) collectFromFunction(state, cb.node, cb.rec, ctx);
      else scopeUnresolved.push("callback tidak dikenal");
      const missing = [...ctx.tables].filter((t) => !scope.has(t));
      results.push({
        file: rec.file, line, fn, mode,
        scope: [...scope], accessed: [...ctx.tables], missing,
        scopeUnresolved, dynamic: ctx.dynamic, nestedTx: ctx.nestedTx,
      });
    }
  }
  return results;
}

function fixtures(files: Record<string, string>): ReadonlyMap<string, string> {
  return new Map(Object.entries(files));
}

describe("penjaga cakupan transaksi Dexie — pemindai", () => {
  it("mengikuti helper yang dipanggil lewat barrel re-export", () => {
    const sites = auditTransactions(fixtures({
      "src/db.ts": "export const db = {};",
      "src/a.ts": [
        'import { db } from "./db";',
        'import { bantu } from "./repos";',
        "export async function simpan() {",
        '  return db.transaction("rw", db.sessions, async () => { await bantu(); });',
        "}",
      ].join("\n"),
      "src/repos/index.ts": 'export { bantu } from "./bantu";',
      "src/repos/bantu.ts": [
        'import { db } from "../db";',
        "export async function bantu() { return db.sessions.toArray(); }",
      ].join("\n"),
    }));
    expect(sites).toHaveLength(1);
    expect(sites[0].missing).toEqual([]);
    expect(sites[0].scopeUnresolved).toEqual([]);
    expect(sites[0].accessed).toEqual(["sessions"]);
  });

  it("menangkap helper yang membaca tabel di luar cakupan (bug v1.140.0)", () => {
    const sites = auditTransactions(fixtures({
      "src/db.ts": "export const db = {};",
      "src/a.ts": [
        'import { db } from "./db";',
        'import { bantu } from "./bantu";',
        "export async function simpan() {",
        '  return db.transaction("rw", db.sessions, async () => { await bantu(); });',
        "}",
      ].join("\n"),
      "src/bantu.ts": [
        'import { db } from "./db";',
        "export async function bantu() { return db.reports.toArray(); }",
      ].join("\n"),
    }));
    expect(sites).toHaveLength(1);
    expect(sites[0].missing).toEqual(["reports"]);
  });

  it("membaca daftar tabel dari array lokal dan kondisional", () => {
    const sites = auditTransactions(fixtures({
      "src/a.ts": [
        "const db = {};",
        "export async function simpan(draftId: string) {",
        "  const tables = draftId ? [db.students, db.sessions] : [db.students];",
        '  return db.transaction("rw", tables, async () => { await db.students.toArray(); });',
        "}",
      ].join("\n"),
    }));
    expect(sites).toHaveLength(1);
    expect(sites[0].scope.sort()).toEqual(["sessions", "students"]);
    expect(sites[0].missing).toEqual([]);
    expect(sites[0].scopeUnresolved).toEqual([]);
  });

  it("menandai cakupan tabel yang tidak bisa diresolusi (harus ditinjau)", () => {
    const sites = auditTransactions(fixtures({
      "src/a.ts": [
        "const db = {};",
        "const daftar = ambil();",
        "export async function simpan() {",
        '  return db.transaction("rw", daftar, async () => { await db.sessions.toArray(); });',
        "}",
      ].join("\n"),
    }));
    expect(sites[0].scopeUnresolved).toEqual(["ambil()"]);
  });

  it("menangkap akses lewat db.table() literal dan menandai argumen dinamis", () => {
    const sites = auditTransactions(fixtures({
      "src/a.ts": [
        "const db = {};",
        "export async function simpan() {",
        '  return db.transaction("rw", db.sessions, async () => {',
        '    await db.table("reports").toArray();',
        "  });",
        "}",
      ].join("\n"),
    }));
    expect(sites[0].missing).toEqual(["reports"]);

    const dynamic = auditTransactions(fixtures({
      "src/a.ts": [
        "const db = {};",
        "export async function simpan(nama: string) {",
        '  return db.transaction("rw", db.sessions, async () => {',
        "    await db.table(nama).toArray();",
        "  });",
        "}",
      ].join("\n"),
    }));
    expect(dynamic[0].dynamic.length).toBeGreaterThan(0);
  });

  it("menandai transaksi bersarang di dalam transaksi", () => {
    const sites = auditTransactions(fixtures({
      "src/a.ts": [
        "const db = {};",
        "export async function simpan() {",
        '  return db.transaction("rw", db.sessions, async () => {',
        '    await db.transaction("rw", db.reports, async () => {});',
        "  });",
        "}",
      ].join("\n"),
    }));
    expect(sites).toHaveLength(2);
    expect(sites[0].nestedTx.length).toBeGreaterThan(0);
  });
});

describe("penjaga cakupan transaksi Dexie — sumber aplikasi", () => {
  const sites = auditTransactions(REAL_FILES);

  it("memindai situs transaksi aplikasi", () => {
    expect(sites.length).toBeGreaterThan(30);
  });

  it("tidak ada akses tabel di luar cakupan transaksi", () => {
    const offenders = sites
      .filter((s) => s.missing.length > 0)
      .map((s) => `${s.file}:${s.line} (${s.fn}) mengakses [${s.missing.join(", ")}] di luar [${s.scope.join(", ")}]`);
    expect(offenders).toEqual([]);
  });

  it("tidak ada transaksi bersarang", () => {
    const nested = sites.flatMap((s) => s.nestedTx.map((n) => `${s.file}:${s.line} (${s.fn}) → ${n}`));
    expect(nested).toEqual([]);
  });

  it("situs dengan cakupan dinamis hanya yang sudah ditelaah manual", () => {
    // Tiga situs ini memang memakai daftar tabel yang dihitung dari array yang
    // sama dengan yang diiterasi di callback-nya:
    //  - backup.ts readSnapshot/importBackup: `tables = BACKUP_TABLES.map(t => backupDb[t])`
    //    dan callback membaca/menulis tabel yang sama lewat indeks `table`.
    //  - dangerZoneActions.ts jalankanResetSemuaData: `tabel = RESET_TABLES.map(t => t.ambil())`
    //    dan callback memanggil `.clear()` pada tiap `t` dari daftar itu.
    // Situs dinamis BARU akan gagal di sini sampai pemindai diajari atau
    // ditelaah manual dan ditambahkan ke daftar.
    const dynamic = sites
      .filter((s) => s.scopeUnresolved.length > 0 || s.dynamic.length > 0)
      .map((s) => `${s.file}#${s.fn}`)
      .sort();
    expect(dynamic).toEqual([
      "src/lib/backup.ts#importBackup",
      "src/lib/backup.ts#readSnapshot",
      "src/screens/settings/dangerZoneActions.ts#jalankanResetSemuaData",
    ]);
  });
});

// ── Penjaga 2: index Dexie ─────────────────────────────────────────
/**
 * Skema final dihitung dari seluruh `this.version(n).stores({...})` di
 * `src/db/db.ts` (versi belakangan menggantikan spesifikasi tabel yang sama,
 * `null` menghapus tabel — persis aturan Dexie). Satu sumber: kalau db.ts
 * berubah, penjaga ini ikut berubah tanpa disunting manual.
 */
function parseDexieSchema(source: string): Map<string, Set<string>> {
  const schema = new Map<string, Set<string>>();
  const sf = ts.createSourceFile("db.ts", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "stores"
    ) {
      const arg = node.arguments[0];
      if (arg && ts.isObjectLiteralExpression(arg)) {
        for (const prop of arg.properties) {
          if (!ts.isPropertyAssignment(prop)) continue;
          const name = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null;
          if (!name) continue;
          if (prop.initializer.kind === ts.SyntaxKind.NullKeyword) {
            schema.delete(name);
            continue;
          }
          if (!ts.isStringLiteral(prop.initializer)) continue;
          const indexes = new Set<string>();
          for (const raw of prop.initializer.text.split(",")) {
            const tok = raw.trim();
            if (!tok) continue;
            indexes.add(tok.replace(/^[&*+]+/, ""));
          }
          schema.set(name, indexes);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return schema;
}

interface IndexAudit {
  checked: number;
  problems: string[];
  unresolved: string[];
}

function objectCriteriaSafe(keys: readonly string[], indexes: ReadonlySet<string>): boolean {
  // Dexie: satu key → index key itu; banyak key → cukup salah satu terindeks
  // atau ada index gabungan yang mencakup semua key.
  if (keys.length === 0) return false;
  if (keys.some((k) => indexes.has(k))) return true;
  if (keys.length === 1) return false;
  if (indexes.has(`[${keys.join("+")}]`)) return true;
  for (const idx of indexes) {
    const m = /^\[(.+)\]$/.exec(idx);
    if (!m) continue;
    const parts = m[1].split("+");
    if (keys.every((k) => parts.includes(k))) return true;
  }
  return false;
}

function auditDexieIndexes(files: ReadonlyMap<string, string>, schema: Map<string, Set<string>>): IndexAudit {
  const problems: string[] = [];
  const unresolved: string[] = [];
  let checked = 0;

  for (const [file, text] of files) {
    const sf = ts.createSourceFile(
      file, text, ts.ScriptTarget.Latest, true,
      file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node)) {
        const callee = unwrap(node.expression);
        if (ts.isPropertyAccessExpression(callee) && (callee.name.text === "where" || callee.name.text === "orderBy")) {
          const method = callee.name.text;
          const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
          const recv = unwrap(callee.expression);
          const table = ts.isPropertyAccessExpression(recv) && ts.isIdentifier(recv.expression) &&
            recv.expression.text === "db" && schema.has(recv.name.text) ? recv.name.text : null;
          const indexes = table ? schema.get(table) : undefined;
          const a0 = node.arguments[0];
          if (!table || !indexes) {
            unresolved.push(`${file}:${line} .${method}(…) receiver tidak dikenal`);
          } else if (method === "orderBy") {
            if (a0 && ts.isStringLiteral(a0)) {
              checked += 1;
              if (!indexes.has(a0.text)) problems.push(`${file}:${line} ${table}.orderBy("${a0.text}") tanpa index`);
            } else {
              unresolved.push(`${file}:${line} ${table}.orderBy(argumen non-literal)`);
            }
          } else if (a0 && ts.isStringLiteral(a0)) {
            checked += 1;
            if (!indexes.has(a0.text)) problems.push(`${file}:${line} ${table}.where("${a0.text}") tanpa index`);
          } else if (a0 && (ts.isArrowFunction(a0) || ts.isFunctionExpression(a0))) {
            checked += 1; // where(fn) memindai seluruh tabel; tidak butuh index
          } else if (a0 && ts.isObjectLiteralExpression(a0)) {
            const keys: string[] = [];
            let unknown = false;
            for (const p of a0.properties) {
              if (ts.isShorthandPropertyAssignment(p)) keys.push(p.name.text);
              else if (ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) keys.push(p.name.text);
              else unknown = true;
            }
            if (unknown) {
              unresolved.push(`${file}:${line} ${table}.where({…}) dengan key aneh`);
            } else {
              checked += 1;
              if (!objectCriteriaSafe(keys, indexes)) {
                problems.push(`${file}:${line} ${table}.where({${keys.join(", ")}}) tanpa index yang cocok`);
              }
            }
          } else if (a0 && ts.isArrayLiteralExpression(a0) && a0.elements.every((e) => ts.isStringLiteral(e))) {
            const keys = a0.elements.map((e) => (e as ts.StringLiteral).text);
            checked += 1;
            if (!indexes.has(`[${keys.join("+")}]`)) {
              problems.push(`${file}:${line} ${table}.where([${keys.join(", ")}]) tanpa index gabungan`);
            }
          } else {
            unresolved.push(`${file}:${line} ${table}.${method}(argumen tidak dikenal)`);
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return { checked, problems, unresolved };
}

describe("penjaga index Dexie — pemindai", () => {
  const dbSource = [
    "class DB {",
    "  constructor() {",
    '    this.version(1).stores({ students: "id, name", payments: "id, [studentId+month]" });',
    '    this.version(2).stores({ auditLog: "id, timestamp, entityType, action" });',
    "  }",
    "}",
  ].join("\n");
  const schema = parseDexieSchema(dbSource);

  it("menerima where/orderBy pada index yang terdaftar", () => {
    const audit = auditDexieIndexes(fixtures({
      "src/a.ts": [
        "const db = {};",
        "db.students.where(\"name\").equals(\"Ani\");",
        'db.students.orderBy("name").toArray();',
        'db.auditLog.where("action").equals("ai.call").toArray();',
        'db.payments.where({ studentId: "s1", month: "2026-01" }).toArray();',
      ].join("\n"),
    }), schema);
    expect(audit.problems).toEqual([]);
    expect(audit.unresolved).toEqual([]);
    expect(audit.checked).toBe(4);
  });

  it("menangkap where/orderBy pada keyPath yang tidak terindeks", () => {
    const audit = auditDexieIndexes(fixtures({
      "src/a.ts": [
        "const db = {};",
        'db.students.where("level").equals("MYP");',
        'db.students.orderBy("active").toArray();',
        'db.payments.where("studentId").equals("s1");',
      ].join("\n"),
    }), schema);
    expect(audit.problems).toHaveLength(3);
  });
});

describe("penjaga index Dexie — sumber aplikasi", () => {
  it("setiap where/orderBy aplikasi memakai index yang dideklarasikan db.ts", () => {
    const dbSource = REAL_FILES.get("src/db/db.ts");
    expect(dbSource, "src/db/db.ts harus terbaca").toBeTruthy();
    const schema = parseDexieSchema(dbSource ?? "");
    expect(schema.size).toBeGreaterThan(5);
    const audit = auditDexieIndexes(REAL_FILES, schema);
    expect(audit.unresolved).toEqual([]);
    expect(audit.problems).toEqual([]);
    expect(audit.checked).toBeGreaterThan(50);
  });
});
