export type ServiceKey = 'account' | 'food-catalog' | 'game-engine' | 'leaderboard' | 'admin';
export type AccessLevel = 'public' | 'guest_or_player' | 'player' | 'admin';

export interface RouteRule {
  methods: ReadonlyArray<'GET' | 'POST' | 'PUT' | 'DELETE'>;
  pattern: RegExp;
  service: ServiceKey;
  access: AccessLevel;
  ownerParamGroup?: number;
  rewrite?: (downstreamPath: string, userId?: string) => string;
}

export interface RouteMatch {
  service: ServiceKey;
  access: AccessLevel;
  targetPath: string;
  ownerUserId?: string;
}

const ROUTE_RULES: RouteRule[] = [
  // Account
  {
    methods: ['POST'],
    pattern: /^\/auth\/register$/,
    service: 'account',
    access: 'public',
  },
  {
    methods: ['GET'],
    pattern: /^\/users\/me$/,
    service: 'account',
    access: 'player',
    rewrite: (_path, userId) => `/users/${encodeURIComponent(userId ?? '')}`,
  },
  {
    methods: ['PUT'],
    pattern: /^\/users\/me$/,
    service: 'account',
    access: 'player',
    rewrite: (_path, userId) => `/users/${encodeURIComponent(userId ?? '')}/profile`,
  },
  {
    methods: ['DELETE'],
    pattern: /^\/users\/me$/,
    service: 'account',
    access: 'player',
    rewrite: (_path, userId) => `/users/${encodeURIComponent(userId ?? '')}`,
  },
  {
    methods: ['GET'],
    pattern: /^\/users\/[^/]+$/,
    service: 'account',
    access: 'public',
  },

  // Food Catalog (public read only; /foods/sample is internal)
  {
    methods: ['GET'],
    pattern: /^\/(criteria|categories)$/,
    service: 'food-catalog',
    access: 'public',
  },
  {
    methods: ['GET'],
    pattern: /^\/foods$/,
    service: 'food-catalog',
    access: 'public',
  },
  {
    methods: ['GET'],
    pattern: /^\/foods\/(?!sample$)[^/]+$/,
    service: 'food-catalog',
    access: 'public',
  },

  // Game Engine (guests or signed-in players)
  {
    methods: ['POST'],
    pattern: /^\/games$/,
    service: 'game-engine',
    access: 'guest_or_player',
  },
  {
    methods: ['GET'],
    pattern: /^\/games\/daily$/,
    service: 'game-engine',
    access: 'guest_or_player',
  },
  {
    methods: ['GET', 'DELETE'],
    pattern: /^\/games\/[^/]+$/,
    service: 'game-engine',
    access: 'guest_or_player',
  },
  {
    methods: ['GET'],
    pattern: /^\/games\/[^/]+\/rounds\/current$/,
    service: 'game-engine',
    access: 'guest_or_player',
  },
  {
    methods: ['POST'],
    pattern: /^\/games\/[^/]+\/rounds\/\d+\/answer$/,
    service: 'game-engine',
    access: 'guest_or_player',
  },

  // Leaderboard & Stats
  {
    methods: ['GET'],
    pattern: /^\/leaderboard$/,
    service: 'leaderboard',
    access: 'public',
  },
  {
    methods: ['GET'],
    pattern: /^\/leaderboard\/daily\/[^/]+$/,
    service: 'leaderboard',
    access: 'public',
  },
  {
    methods: ['GET'],
    pattern: /^\/stats\/foods\/hardest$/,
    service: 'leaderboard',
    access: 'public',
  },
  {
    methods: ['GET'],
    pattern: /^\/stats\/users\/([^/]+)(\/history)?$/,
    service: 'leaderboard',
    access: 'player',
    ownerParamGroup: 1,
  },

  // Admin Service
  {
    methods: ['GET'],
    pattern: /^\/admin\/(dashboard|audit-log|usda\/search|categories)$/,
    service: 'admin',
    access: 'admin',
  },
  {
    methods: ['POST'],
    pattern: /^\/admin\/foods(\/import)?$/,
    service: 'admin',
    access: 'admin',
  },
  {
    methods: ['PUT'],
    pattern: /^\/admin\/(users\/[^/]+\/status|daily-challenge\/[^/]+)$/,
    service: 'admin',
    access: 'admin',
  },
  {
    methods: ['DELETE'],
    pattern: /^\/admin\/(results|users)\/[^/]+$/,
    service: 'admin',
    access: 'admin',
  },
];

export function matchGatewayRoute(
  method: string,
  requestPath: string,
  userId?: string,
): RouteMatch | null {
  const normalizedMethod = method.toUpperCase();
  const strippedPath = requestPath.replace(/^\/api(?=\/|$)/, '') || '/';

  for (const rule of ROUTE_RULES) {
    if (!rule.methods.includes(normalizedMethod as 'GET' | 'POST' | 'PUT' | 'DELETE')) {
      continue;
    }
    const match = rule.pattern.exec(strippedPath);
    if (match) {
      return {
        service: rule.service,
        access: rule.access,
        targetPath: rule.rewrite ? rule.rewrite(strippedPath, userId) : strippedPath,
        ownerUserId:
          rule.ownerParamGroup !== undefined ? decodeURIComponent(match[rule.ownerParamGroup] ?? '') : undefined,
      };
    }
  }

  return null;
}
