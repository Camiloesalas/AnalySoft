import type { FrameworkStrategy } from './framework-types';

import { nodeStrategy } from './node-strategy';
import {
  laravelStrategy,
  springStrategy,
  djangoStrategy,
  goStrategy,
  csharpStrategy,
  railsStrategy,
  swiftStrategy,
  rustStrategy,
} from './backend-strategies';

export type { FrameworkStrategy };

export const FRAMEWORK_STRATEGIES: FrameworkStrategy[] = [
  nodeStrategy,
  laravelStrategy,
  springStrategy,
  djangoStrategy,
  goStrategy,
  csharpStrategy,
  railsStrategy,
  swiftStrategy,
  rustStrategy,
];
