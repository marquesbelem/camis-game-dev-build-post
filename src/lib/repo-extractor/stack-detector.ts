import type { ProjectCategory } from '@/types/repo';

export interface StackDetectionInput {
  languages: string[];
  treePaths: string[];
  topics: string[];
  readmeText?: string;
  packageJsonRaw?: string | null;
  pyprojectRaw?: string | null;
  requirementsRaw?: string | null;
  cargoTomlRaw?: string | null;
  goModRaw?: string | null;
  unityProjectVersionRaw?: string | null;
  unityManifestRaw?: string | null;
  godotProjectRaw?: string | null;
  robloxProjectRaw?: string | null;
}

export interface StackDetectionResult {
  techStack: string[];
  gameEngine: string | null;
  projectCategory: ProjectCategory;
}

const NPM_TECH_MAP: Array<[string, string]> = [
  ['next', 'Next.js'],
  ['react', 'React'],
  ['vue', 'Vue.js'],
  ['nuxt', 'Nuxt'],
  ['svelte', 'Svelte'],
  ['@angular/core', 'Angular'],
  ['tailwindcss', 'Tailwind CSS'],
  ['typescript', 'TypeScript'],
  ['express', 'Express'],
  ['@nestjs/core', 'NestJS'],
  ['fastify', 'Fastify'],
  ['prisma', 'Prisma'],
  ['drizzle-orm', 'Drizzle ORM'],
  ['phaser', 'Phaser'],
  ['three', 'Three.js'],
  ['pixi.js', 'PixiJS'],
  ['babylonjs', 'Babylon.js'],
  ['@babylonjs/core', 'Babylon.js'],
  ['react-native', 'React Native'],
  ['expo', 'Expo'],
  ['vitest', 'Vitest'],
  ['playwright', 'Playwright'],
  ['jest', 'Jest'],
];

function addUnique(list: string[], value: string) {
  if (!value) return;
  const normalized = value.trim();
  if (!list.some((item) => item.toLowerCase() === normalized.toLowerCase())) {
    list.push(normalized);
  }
}

export function detectStackAndEngine(input: StackDetectionInput): StackDetectionResult {
  const stack: string[] = [];
  let gameEngine: string | null = null;
  let webCount = 0;
  let backendCount = 0;
  let mobileCount = 0;
  let aiDataCount = 0;
  let gamedevSignals = 0;

  const lowerPaths = input.treePaths.map((p) => p.toLowerCase());
  const lowerTopics = input.topics.map((t) => t.toLowerCase());

  // 1. GameDev Engines (Unity, Godot, Roblox/Luau, Scratch)
  const hasUnityFiles =
    Boolean(input.unityProjectVersionRaw) ||
    Boolean(input.unityManifestRaw) ||
    lowerPaths.some((p) => p.includes('projectsettings/projectversion.txt') || p.endsWith('.unity'));

  if (hasUnityFiles) {
    gamedevSignals += 3;
    const versionMatch = input.unityProjectVersionRaw?.match(
      /m_EditorVersion:\s*([0-9]{1,4}(?:\.[0-9A-Za-z]{1,8}){0,4})(?=\s|$)/
    );
    gameEngine = versionMatch ? `Unity ${versionMatch[1]}` : 'Unity';
    addUnique(stack, gameEngine);
    addUnique(stack, 'C#');

    if (input.unityManifestRaw?.includes('com.unity.render-pipelines.universal')) {
      addUnique(stack, 'URP');
    }
    if (input.unityManifestRaw?.includes('com.unity.inputsystem')) {
      addUnique(stack, 'Unity Input System');
    }
    if (input.unityManifestRaw?.includes('com.unity.netcode')) {
      addUnique(stack, 'Netcode');
    }
  }

  const hasGodotFiles =
    Boolean(input.godotProjectRaw) ||
    lowerPaths.some((p) => p.endsWith('project.godot') || p.endsWith('.gd'));

  if (hasGodotFiles) {
    gamedevSignals += 3;
    if (!gameEngine) gameEngine = 'Godot Engine';
    addUnique(stack, 'Godot Engine');
    if (lowerPaths.some((p) => p.endsWith('.gd'))) {
      addUnique(stack, 'GDScript');
    }
  }

  const hasRobloxFiles =
    Boolean(input.robloxProjectRaw) ||
    lowerPaths.some((p) => p.endsWith('default.project.json') || p.endsWith('.luau') || p.endsWith('.rbxl') || p.endsWith('.rbxlx'));

  if (hasRobloxFiles) {
    gamedevSignals += 3;
    if (!gameEngine) gameEngine = 'Roblox Studio';
    addUnique(stack, 'Roblox Studio');
    addUnique(stack, 'Luau');
  }

  if (lowerPaths.some((p) => p.endsWith('.sb3'))) {
    gamedevSignals += 2;
    if (!gameEngine) gameEngine = 'Scratch';
    addUnique(stack, 'Scratch');
  }

  // 2. Node / JS / TS ecosystem via package.json
  if (input.packageJsonRaw) {
    try {
      const pkg = JSON.parse(input.packageJsonRaw) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
        bin?: unknown;
      };
      const allDeps = {
        ...(pkg.dependencies ?? {}),
        ...(pkg.devDependencies ?? {}),
      };

      for (const [depKey, label] of NPM_TECH_MAP) {
        if (depKey in allDeps) {
          addUnique(stack, label);
          if (['Next.js', 'React', 'Vue.js', 'Nuxt', 'Svelte', 'Angular', 'Tailwind CSS'].includes(label)) {
            webCount += 1;
          }
          if (['Express', 'NestJS', 'Fastify', 'Prisma', 'Drizzle ORM'].includes(label)) {
            backendCount += 1;
          }
          if (['React Native', 'Expo'].includes(label)) {
            mobileCount += 2;
          }
          if (['Phaser', 'Three.js', 'PixiJS', 'Babylon.js'].includes(label)) {
            gamedevSignals += 2;
            if (!gameEngine && ['Phaser', 'PixiJS', 'Babylon.js'].includes(label)) {
              gameEngine = label;
            }
          }
        }
      }

      if (pkg.bin && webCount === 0 && gamedevSignals === 0) {
        addUnique(stack, 'Node.js (CLI)');
      } else if (stack.length > 0 && !stack.includes('Node.js') && backendCount > 0) {
        addUnique(stack, 'Node.js');
      }
    } catch {
      // Ignore malformed package.json safely
    }
  }

  // 3. Python ecosystem
  const pythonContent = `${input.pyprojectRaw ?? ''}\n${input.requirementsRaw ?? ''}`.toLowerCase();
  if (pythonContent.trim()) {
    addUnique(stack, 'Python');
    if (pythonContent.includes('fastapi')) {
      addUnique(stack, 'FastAPI');
      backendCount += 2;
    }
    if (pythonContent.includes('django')) {
      addUnique(stack, 'Django');
      backendCount += 2;
    }
    if (pythonContent.includes('flask')) {
      addUnique(stack, 'Flask');
      backendCount += 1;
    }
    if (pythonContent.includes('pygame')) {
      addUnique(stack, 'Pygame');
      gamedevSignals += 2;
      if (!gameEngine) gameEngine = 'Pygame';
    }
    if (
      pythonContent.includes('pytorch') ||
      pythonContent.includes('torch') ||
      pythonContent.includes('tensorflow') ||
      pythonContent.includes('scikit-learn') ||
      pythonContent.includes('pandas')
    ) {
      if (pythonContent.includes('torch')) addUnique(stack, 'PyTorch');
      if (pythonContent.includes('pandas')) addUnique(stack, 'Pandas');
      if (pythonContent.includes('scikit-learn')) addUnique(stack, 'Scikit-learn');
      aiDataCount += 2;
    }
  }

  // 4. Rust / Go
  if (input.cargoTomlRaw) {
    addUnique(stack, 'Rust');
    if (input.cargoTomlRaw.toLowerCase().includes('bevy')) {
      addUnique(stack, 'Bevy');
      gamedevSignals += 2;
      if (!gameEngine) gameEngine = 'Bevy';
    }
    if (input.cargoTomlRaw.toLowerCase().includes('actix') || input.cargoTomlRaw.toLowerCase().includes('axum')) {
      backendCount += 2;
    }
  }

  if (input.goModRaw) {
    addUnique(stack, 'Go');
    backendCount += 1;
  }

  // 5. Fallback to repository languages & topics
  for (const lang of input.languages) {
    addUnique(stack, lang);
  }

  if (lowerTopics.some((t) => ['gamedev', 'game-development', 'unity', 'godot', 'roblox', 'indiegame'].includes(t))) {
    gamedevSignals += 2;
  }

  let projectCategory: ProjectCategory = 'software';
  if (gamedevSignals >= 2) {
    projectCategory = 'gamedev';
  } else if (mobileCount >= 2) {
    projectCategory = 'mobile';
  } else if (aiDataCount >= 2) {
    projectCategory = 'ai_data';
  } else if (webCount >= 1) {
    projectCategory = 'web';
  } else if (backendCount >= 1) {
    projectCategory = 'backend';
  } else if (lowerTopics.includes('cli') || lowerPaths.some((p) => p.includes('bin/'))) {
    projectCategory = 'cli_tool';
  }

  return {
    techStack: stack.slice(0, 8),
    gameEngine,
    projectCategory,
  };
}
