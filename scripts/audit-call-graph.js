#!/usr/bin/env node

/**
 * Build a simple export usage map using the TypeScript compiler API.
 * Outputs JSON with export declarations and their reference counts.
 */

const ts = require("typescript");
const fs = require("fs");
const path = require("path");

const cwd = process.cwd();
const outputPath =
  process.argv[2] || path.join(cwd, ".audit", "call-graph-unused.json");

function loadProgram() {
  const configPath = ts.findConfigFile(
    cwd,
    ts.sys.fileExists,
    "tsconfig.json"
  );
  if (!configPath) {
    throw new Error("Could not find tsconfig.json");
  }
  const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
  if (configFile.error) {
    throw new Error(ts.formatDiagnosticsWithColorAndContext([configFile.error], {
      getCanonicalFileName: (f) => f,
      getCurrentDirectory: () => cwd,
      getNewLine: () => ts.sys.newLine,
    }));
  }
  const parsed = ts.parseJsonConfigFileContent(
    configFile.config,
    ts.sys,
    path.dirname(configPath),
    undefined,
    configPath
  );
  const program = ts.createProgram({
    rootNames: parsed.fileNames,
    options: parsed.options,
  });
  return { program, configPath, parsed };
}

function ensureExportEntry(map, fileName, exportName) {
  if (!map.has(fileName)) {
    map.set(fileName, new Map());
  }
  const fileMap = map.get(fileName);
  if (!fileMap.has(exportName)) {
    fileMap.set(exportName, {
      file: fileName,
      export: exportName,
      references: new Set(),
      pos: null,
      kind: null,
    });
  }
  return fileMap.get(exportName);
}

function recordReference(entry, ref) {
  if (!entry) return;
  entry.references.add(ref);
}

function normalizeFileName(fileName) {
  return path.normalize(fileName);
}

function getLineAndCharacter(sourceFile, node) {
  const { line, character } = sourceFile.getLineAndCharacterOfPosition(
    node.getStart()
  );
  return { line: line + 1, column: character + 1 };
}

function symbolName(symbol) {
  if (!symbol) return null;
  if (symbol.getName) {
    return symbol.getName();
  }
  if (typeof symbol.escapedName === "string") {
    return symbol.escapedName;
  }
  return null;
}

function resolveTargetSymbol(checker, symbol) {
  if (!symbol) return null;
  try {
    if ((symbol.flags & ts.SymbolFlags.Alias) !== 0) {
      return resolveTargetSymbol(checker, checker.getAliasedSymbol(symbol));
    }
  } catch (err) {
    // getAliasedSymbol can throw when target cannot be resolved; ignore
  }
  return symbol;
}

function isRuntimeDeclaration(decl) {
  if (!decl) return false;
  if (decl.kind === ts.SyntaxKind.VariableDeclaration) return true;
  if (decl.kind === ts.SyntaxKind.FunctionDeclaration) return true;
  if (decl.kind === ts.SyntaxKind.ClassDeclaration) return true;
  if (decl.kind === ts.SyntaxKind.InterfaceDeclaration) return false;
  if (decl.kind === ts.SyntaxKind.TypeAliasDeclaration) return false;
  if (decl.kind === ts.SyntaxKind.EnumDeclaration) return true;
  if (decl.kind === ts.SyntaxKind.ModuleDeclaration) return true;
  if (decl.kind === ts.SyntaxKind.ExportSpecifier) return true;
  if (decl.kind === ts.SyntaxKind.ImportSpecifier) return false;
  return true;
}

function collectExports(program) {
  const checker = program.getTypeChecker();
  const exportMap = new Map();

  for (const sourceFile of program.getSourceFiles()) {
    if (sourceFile.isDeclarationFile) continue;
    const symbol = checker.getSymbolAtLocation(sourceFile);
    if (!symbol) continue;
    const exportedSymbols = checker.getExportsOfModule(symbol) || [];
    for (const exported of exportedSymbols) {
      const name = symbolName(exported);
      if (!name) continue;
      const declarations = exported.getDeclarations() || [];
      const declarationInFile = declarations.find(
        (decl) => decl.getSourceFile() === sourceFile
      );
      const declaration = declarationInFile || declarations[0];
      if (!declaration) continue;
      const normalizedFile = normalizeFileName(sourceFile.fileName);
      const entry = ensureExportEntry(exportMap, normalizedFile, name);
      entry.kind = ts.SyntaxKind[declaration.kind];
      entry.pos = getLineAndCharacter(sourceFile, declaration);
      entry.declarationKind = declaration.kind;
    }
  }

  return { exportMap, checker };
}

function collectReferences(program, exportMap, checker, resolutionOptions) {
  const sourceFiles = program.getSourceFiles().filter(
    (sf) => !sf.isDeclarationFile
  );
  const compilerOptions = resolutionOptions.compilerOptions;
  const configDir = resolutionOptions.configDir;
  const baseUrl = compilerOptions.baseUrl
    ? path.resolve(configDir, compilerOptions.baseUrl)
    : configDir;
  const paths = compilerOptions.paths || {};

  function resolveWithPaths(moduleName) {
    const tryExtensions = ["", ".ts", ".tsx", ".js", ".jsx", ".cjs", ".mjs", ".d.ts"];
    const indexFiles = [
      "/index.ts",
      "/index.tsx",
      "/index.js",
      "/index.jsx",
      "/index.cjs",
      "/index.mjs",
      "/index.d.ts",
    ];
    const patterns = Object.entries(paths);
    for (const [alias, replacements] of patterns) {
      const starIndex = alias.indexOf("*");
      if (starIndex === -1) {
        if (alias === moduleName) {
          for (const replacement of replacements) {
            const candidateBase = path.resolve(baseUrl, replacement);
            for (const ext of tryExtensions) {
              const candidate = candidateBase + ext;
              if (fs.existsSync(candidate)) {
                return candidate;
              }
            }
            for (const idx of indexFiles) {
              const candidate = candidateBase + idx;
              if (fs.existsSync(candidate)) {
                return candidate;
              }
            }
          }
        }
      } else {
        const prefix = alias.slice(0, starIndex);
        const suffix = alias.slice(starIndex + 1);
        if (
          moduleName.startsWith(prefix) &&
          moduleName.endsWith(suffix)
        ) {
          const matched = moduleName.slice(
            prefix.length,
            moduleName.length - suffix.length
          );
          for (const replacement of replacements) {
            const replaced = replacement.replace("*", matched);
            const candidateBase = path.resolve(baseUrl, replaced);
            for (const ext of tryExtensions) {
              const candidate = candidateBase + ext;
              if (fs.existsSync(candidate)) {
                return candidate;
              }
            }
            for (const idx of indexFiles) {
              const candidate = candidateBase + idx;
              if (fs.existsSync(candidate)) {
                return candidate;
              }
            }
          }
        }
      }
    }
    return null;
  }

  for (const sourceFile of sourceFiles) {
    function markSymbolUsage(symbol, node) {
      const target = resolveTargetSymbol(checker, symbol);
      if (!target) return;
      const decls = target.getDeclarations() || [];
      for (const decl of decls) {
        const targetSource = decl.getSourceFile();
        if (!targetSource || targetSource.isDeclarationFile) continue;
        const targetFile = normalizeFileName(targetSource.fileName);
        const name = symbolName(target);
        if (!name) continue;
        const entry = ensureExportEntry(exportMap, targetFile, name);
        recordReference(entry, normalizeFileName(sourceFile.fileName));
      }
    }

    function markAllExportsUsed(resolvedModule) {
      if (!resolvedModule) return;
      if (process.env.CALL_GRAPH_DEBUG) {
        const name =
          resolvedModule.getName && resolvedModule.getName() !== "__global"
            ? resolvedModule.getName()
            : symbolName(resolvedModule) || "<anonymous>";
        console.error(`[call-graph] markAllExportsUsed -> ${name}`);
      }
      const exports = checker.getExportsOfModule(resolvedModule) || [];
      for (const exp of exports) {
        const decls = exp.getDeclarations() || [];
        for (const decl of decls) {
          const targetSource = decl.getSourceFile();
          if (!targetSource || targetSource.isDeclarationFile) continue;
          const targetFile = normalizeFileName(targetSource.fileName);
          const name = symbolName(exp);
          const entry = ensureExportEntry(exportMap, targetFile, name);
          recordReference(entry, normalizeFileName(sourceFile.fileName));
        }
      }
    }

    function resolveModuleSymbol(moduleSpecifier, containingFile) {
      if (!moduleSpecifier || !moduleSpecifier.text) return null;
      const moduleSymbol = checker.getSymbolAtLocation(moduleSpecifier);
      if (moduleSymbol) {
        const target = resolveTargetSymbol(checker, moduleSymbol);
        if (target) return target;
      }
      const { resolvedModule } = ts.resolveModuleName(
        moduleSpecifier.text,
        containingFile.fileName,
        compilerOptions,
        ts.sys
      );
      if (resolvedModule && resolvedModule.resolvedFileName) {
        const targetSource = program.getSourceFile(resolvedModule.resolvedFileName);
        if (targetSource) {
          const symbol = checker.getSymbolAtLocation(targetSource);
          if (symbol) {
            return symbol;
          }
        }
      }
      const resolvedPath = resolveWithPaths(moduleSpecifier.text);
      if (resolvedPath) {
        if (process.env.CALL_GRAPH_DEBUG) {
          console.error(
            `[call-graph] resolved via paths ${moduleSpecifier.text} -> ${resolvedPath}`
          );
        }
        const targetSource = program.getSourceFile(resolvedPath);
        if (targetSource) {
          const symbol = checker.getSymbolAtLocation(targetSource);
          if (symbol) {
            return symbol;
          }
        }
      }
      return null;
    }

    function visit(node) {
      if (ts.isImportSpecifier(node)) {
        markSymbolUsage(checker.getSymbolAtLocation(node.name), node);
      } else if (ts.isImportClause(node)) {
        if (node.name) {
          markSymbolUsage(checker.getSymbolAtLocation(node.name), node);
        }
        if (node.namedBindings) {
          if (ts.isNamespaceImport(node.namedBindings)) {
            const moduleSymbol = resolveModuleSymbol(
              node.parent.moduleSpecifier,
              sourceFile
            );
            markAllExportsUsed(moduleSymbol);
          }
        }
      } else if (ts.isExportSpecifier(node)) {
        const target = checker.getExportSpecifierLocalTargetSymbol(node);
        if (target) {
          markSymbolUsage(target, node);
        }
      } else if (ts.isImportEqualsDeclaration(node)) {
        markSymbolUsage(checker.getSymbolAtLocation(node.name), node);
      } else if (ts.isExportDeclaration(node) && !node.moduleSpecifier) {
        if (node.exportClause && ts.isNamedExports(node.exportClause)) {
          for (const element of node.exportClause.elements) {
            const target = checker.getExportSpecifierLocalTargetSymbol(element);
            if (target) {
              markSymbolUsage(target, element);
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    }

    visit(sourceFile);
  }
}

function writeUnusedReport(exportMap, output) {
  const results = [];
  for (const [, exports] of exportMap) {
    for (const [, entry] of exports) {
      const references = Array.from(entry.references);
      results.push({
        file: entry.file,
        export: entry.export,
        references,
        referenceCount: references.length,
        pos: entry.pos,
        kind: entry.kind,
      });
    }
  }
  const sorted = results.sort((a, b) => {
    if (a.referenceCount === b.referenceCount) {
      return a.file.localeCompare(b.file) || a.export.localeCompare(b.export);
    }
    return a.referenceCount - b.referenceCount;
  });
  fs.writeFileSync(output, JSON.stringify(sorted, null, 2));
}

function main() {
  try {
    const { program, configPath, parsed } = loadProgram();
    const configDir = path.dirname(configPath);
    const compilerOptions = program.getCompilerOptions();
    const { exportMap, checker } = collectExports(program);
    collectReferences(program, exportMap, checker, {
      compilerOptions,
      configDir,
      parsed,
    });
    const outputDir = path.dirname(outputPath);
    fs.mkdirSync(outputDir, { recursive: true });
    writeUnusedReport(exportMap, outputPath);
    console.log(`Call graph audit written to ${outputPath}`);
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  }
}

main();
