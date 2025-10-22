/**
 * Forbidden Imports Check
 * Prevents usage of deprecated code in the codebase
 * Run this as part of CI or pre-commit hooks
 */

import * as fs from 'fs';
import * as path from 'path';

interface ForbiddenPattern {
  pattern: RegExp;
  message: string;
}

const FORBIDDEN_IMPORTS: ForbiddenPattern[] = [
  {
    pattern: /from ['"].*infographicPromptBuilder['"]/,
    message: 'infographicPromptBuilder is deprecated - use generateImageConfig in recipeGeneration.ts',
  },
  {
    pattern: /import.*infographicPromptBuilder/,
    message: 'infographicPromptBuilder is deprecated - use generateImageConfig in recipeGeneration.ts',
  },
  {
    pattern: /from ['"].*\/legacy\//,
    message: 'Importing from legacy/ directory is forbidden - code is deprecated and will be removed',
  },
  {
    pattern: /from ['"]@\/legacy\//,
    message: 'Importing from legacy/ directory is forbidden - code is deprecated and will be removed',
  },
  {
    pattern: /from ['"]legacy\//,
    message: 'Importing from legacy/ directory is forbidden - code is deprecated and will be removed',
  },
];

const SOURCE_DIRS = ['app', 'components', 'services', 'stores', 'hooks', 'utils'];
const EXTENSIONS = ['.ts', '.tsx'];

function getAllFiles(dir: string, fileList: string[] = []): string[] {
  const files = fs.readdirSync(dir);

  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      // Skip node_modules and other common directories
      if (file === 'node_modules' || file === '.git' || file === 'dist' || file === 'build') {
        return;
      }
      getAllFiles(filePath, fileList);
    } else if (EXTENSIONS.some(ext => file.endsWith(ext))) {
      fileList.push(filePath);
    }
  });

  return fileList;
}

function checkFile(filePath: string): { violations: string[]; hasViolations: boolean } {
  const content = fs.readFileSync(filePath, 'utf-8');
  const violations: string[] = [];
  
  // Split into lines and filter out comments
  const lines = content.split('\n');
  const activeLines = lines.filter(line => {
    const trimmed = line.trim();
    return !trimmed.startsWith('//') && !trimmed.startsWith('*') && !trimmed.startsWith('/*');
  });
  
  const activeContent = activeLines.join('\n');

  for (const { pattern, message } of FORBIDDEN_IMPORTS) {
    if (pattern.test(activeContent)) {
      violations.push(`${filePath}: ${message}`);
    }
  }

  return { violations, hasViolations: violations.length > 0 };
}

function main() {
  console.log('🔍 Checking for forbidden imports...\n');

  const allFiles: string[] = [];
  for (const dir of SOURCE_DIRS) {
    const dirPath = path.join(process.cwd(), dir);
    if (fs.existsSync(dirPath)) {
      getAllFiles(dirPath, allFiles);
    }
  }

  console.log(`Checking ${allFiles.length} files...\n`);

  const allViolations: string[] = [];

  for (const file of allFiles) {
    const { violations, hasViolations } = checkFile(file);
    if (hasViolations) {
      allViolations.push(...violations);
    }
  }

  if (allViolations.length > 0) {
    console.error('❌ Found forbidden imports:\n');
    allViolations.forEach(violation => {
      console.error(`  - ${violation}`);
    });
    console.error('\n');
    process.exit(1);
  }

  console.log('✅ No forbidden imports found!\n');
  process.exit(0);
}

main();

