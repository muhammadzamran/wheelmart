'use strict';

/**
 * WheelMart — server entry point.
 *
 * Only responsibility: boot the application and listen.
 * All configuration lives in src/config, all app setup in src/app.js.
 */

const env = require('./config/env');
const createApp = require('./app');

const app = createApp();

app.listen(env.port, '0.0.0.0', () => {
  console.log(
    `[wheelmart] ${env.nodeEnv} server running at http://localhost:${env.port}`
  );
});
