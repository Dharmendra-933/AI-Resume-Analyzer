import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
export default {
  output: 'export',
  trailingSlash: true,
  outputFileTracingRoot: root,
  turbopack: {root},
  experimental: {cpus: 2},
};
