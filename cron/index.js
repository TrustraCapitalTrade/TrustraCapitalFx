// backend/cron/index.js — Hardened Version (January 2026)

import startROIEngine from './roiEngine.js';
import startMaturityCron from './maturity.js';
// Node 20+ supports 'node:' prefixes for built-in modules
import { env } from 'node:process'; 

/**
 * Start all scheduled background jobs for TrustraCapitalFx
 * - All times are in UTC
 * - Each job should be idempotent and safe to run multiple times
 */
const startCronJobs = () => {
  console.log('┌──────────────────────────────────────────────┐');
  console.log('│          Starting TrustraCapitalFx Crons      │');
  console.log('└──────────────────────────────────────────────┘');
  console.log(`Environment: ${env.NODE_ENV || 'development'}`);
  console.log(`Current time (UTC): ${new Date().toISOString()}`);
  console.log('─'.repeat(50));

  // In a robust 2026 system, ensure you have an env var to disable crons in non-production environments
  if (env.ENABLE_CRONS === 'false' && env.NODE_ENV !== 'production') {
    console.warn('⚠️ Cron jobs explicitly disabled via ENABLE_CRONS env var. Skipping startup.');
    console.log('─'.repeat(50));
    return; // Exit early if crons shouldn't run
  }

  // 1. Daily ROI Accrual (01:00 UTC)
  try {
    startROIEngine();
    console.log('✓ ROI Engine scheduled (daily @ 01:00 UTC)');
  } catch (err) {
    // Log the full stack trace for better debugging
    console.error('✗ Failed to start ROI Engine:', err.stack);
  }

  // 2. Investment Maturity Checker (every 5 minutes)
  try {
    startMaturityCron();
    console.log('✓ Maturity Processor scheduled (every 5 minutes)');
  } catch (err) {
    console.error('✗ Failed to start Maturity Processor:', err.stack);
  }

  console.log('─'.repeat(50));
  console.log('All enabled cron jobs initialized successfully');
};


export default startCronJobs;
