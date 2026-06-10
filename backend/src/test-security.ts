import { app } from './server/server';
import { db } from './db';
import { MOCK_TELEGRAM_USER } from './server/middleware/auth';

const TEST_PORT = 5999;

async function runTests() {
  console.log('🧪 Starting Security & Anti-Cheat Validation Tests...');

  // Start temporary test server
  const server = app.listen(TEST_PORT, async () => {
    console.log(`[Test Server] Temporary API runner active on port ${TEST_PORT}`);

    try {
      // 1. Reset user state in local database if present
      console.log('\n--- Test 1: Dynamic User Registration ---');
      const user = await db.getUser(MOCK_TELEGRAM_USER.telegramId);
      if (user) {
        // Clear cheater flag and reset balance for clean test run
        await db.updateUser(MOCK_TELEGRAM_USER.telegramId, {
          balance: 0,
          clickPower: 1,
          passiveIncomePerHour: 0,
          upgrades: {},
          flaggedAsCheater: false,
          boosterExpiresAt: null,
        });
        console.log('[Test Setup] Reset existing mock user account.');
      }

      // Fetch profile
      const meResponse = await fetch(`http://localhost:${TEST_PORT}/api/me`, {
        headers: { 'Authorization': 'bypass_token' },
      });
      const meData = (await meResponse.json()) as any;
      console.log('Result profile:', meData);
      if (meResponse.status === 200 && meData.telegramId === MOCK_TELEGRAM_USER.telegramId) {
        console.log('✅ PASS: Profile loaded and user auto-provisioned.');
      } else {
        throw new Error('FAIL: Profile endpoint returned unexpected status or user details.');
      }

      // 2. Submit valid clicks
      console.log('\n--- Test 2: Submitting Legit Clicks ---');
      const validClicks = 10;
      const validDuration = 2000; // 5 clicks per second (below 12 cap)
      const validResponse = await fetch(`http://localhost:${TEST_PORT}/api/clicks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bypass_token',
        },
        body: JSON.stringify({ clicks: validClicks, durationMs: validDuration }),
      });
      const validData = (await validResponse.json()) as any;
      console.log('Result balance update:', validData);
      if (validResponse.status === 200 && validData.balance === 10 && !validData.flaggedAsCheater) {
        console.log('✅ PASS: Legit clicks accepted. Balance incremented.');
      } else {
        throw new Error('FAIL: Valid clicks rejected or balance mismatch.');
      }

      // 3. Submit spam clicks (Cheat Attempt)
      console.log('\n--- Test 3: Submitting Spam Click Attack (Anti-Cheat) ---');
      const cheatClicks = 150;
      const cheatDuration = 1000; // 150 clicks per second (far exceeds 12 cap)
      const cheatResponse = await fetch(`http://localhost:${TEST_PORT}/api/clicks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bypass_token',
        },
        body: JSON.stringify({ clicks: cheatClicks, durationMs: cheatDuration }),
      });
      const cheatData = (await cheatResponse.json()) as any;
      console.log('Result anti-cheat rejection (expected 400):', cheatData);
      if (cheatResponse.status === 400 && cheatData.user.flaggedAsCheater) {
        console.log('✅ PASS: Spammer flagged as cheater! Clicks rejected.');
      } else {
        throw new Error('FAIL: Cheater was not flagged or request did not fail with 400.');
      }

      // 4. Test referrals and manipulation-proof logic
      console.log('\n--- Test 4: Referral System and Anti-Manipulation ---');
      
      const referrerId = '8888';
      const refereeId = '12345';
      
      // Delete referee if exists
      await db.deleteUser(refereeId);
      
      // Reset referrer
      await db.updateUser(referrerId, {
        referredById: null,
        clicksCount: 0,
      });

      // Register referee referred by referrer (8888)
      console.log('[Test Referral] Registering referee user (12345) referred by referrer (8888)...');
      const regResponse = await fetch(`http://localhost:${TEST_PORT}/api/me?startParam=ref_${referrerId}`, {
        headers: {
          'x-mock-telegram-id': refereeId,
          'x-mock-username': 'test_referee',
          'x-mock-first-name': 'Test Referee',
        },
      });
      const regData = (await regResponse.json()) as any;
      
      if (regResponse.status === 200 && regData.referredById === referrerId) {
        console.log('✅ PASS: Referee successfully registered and linked to referrer.');
      } else {
        throw new Error(`FAIL: Referee registration failed or referredById not set. Status: ${regResponse.status}`);
      }

      // Check referrer stats: should have activeReferralCount = 0 and referralBonus = 0 (referee has 0 clicks)
      let refUser = await db.getUser(referrerId);
      if (refUser && refUser.activeReferralCount === 0 && refUser.referralBonus === 0) {
        console.log('✅ PASS: Referrer bonus is 0 when referee has 0 clicks.');
      } else {
        throw new Error('FAIL: Referrer has unexpected bonus stats for inactive referee.');
      }

      // Submit clicks for referee: 50 clicks (still below 100 threshold)
      console.log('[Test Referral] Submitting 50 clicks for referee (below threshold)...');
      const clickResponse1 = await fetch(`http://localhost:${TEST_PORT}/api/clicks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-mock-telegram-id': refereeId,
        },
        body: JSON.stringify({ clicks: 50, durationMs: 5000 }),
      });
      const clickData1 = (await clickResponse1.json()) as any;
      if (clickResponse1.status === 200 && clickData1.clicksCount === 50 && clickData1.referralBonus === 0) {
        console.log('✅ PASS: Referee clicks count incremented. No bonus yet.');
      } else {
        throw new Error(`FAIL: Referee click update failed. clicksCount: ${clickData1?.clicksCount}, referralBonus: ${clickData1?.referralBonus}`);
      }

      // Verify referrer still has 0 bonus
      refUser = await db.getUser(referrerId);
      if (refUser && refUser.referralBonus === 0) {
        console.log('✅ PASS: Referrer still has 0 bonus when referee is at 50 clicks.');
      } else {
        throw new Error('FAIL: Referrer received bonus before referee crossed 100 click threshold.');
      }

      // Submit clicks for referee to cross 100 clicks (add 60 clicks -> 110 total)
      console.log('[Test Referral] Submitting 60 clicks for referee (crossing threshold to 110)...');
      const clickResponse2 = await fetch(`http://localhost:${TEST_PORT}/api/clicks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-mock-telegram-id': refereeId,
        },
        body: JSON.stringify({ clicks: 60, durationMs: 6000 }),
      });
      const clickData2 = (await clickResponse2.json()) as any;
      if (clickResponse2.status === 200 && clickData2.clicksCount === 110 && clickData2.referralBonus === 0.5) {
        console.log('✅ PASS: Referee crossed 100 clicks and received +0.5 Tap Value invitee bonus.');
      } else {
        throw new Error(`FAIL: Referee failed to receive invitee bonus. clicksCount: ${clickData2?.clicksCount}, referralBonus: ${clickData2?.referralBonus}`);
      }

      // Verify referrer now has activeReferralCount = 1 and referralBonus = 0.5
      refUser = await db.getUser(referrerId);
      if (refUser && refUser.activeReferralCount === 1 && refUser.referralBonus === 0.5) {
        console.log('✅ PASS: Referrer received +0.5 Tap Value active friend bonus.');
      } else {
        throw new Error(`FAIL: Referrer stats incorrect. activeCount: ${refUser?.activeReferralCount}, bonus: ${refUser?.referralBonus}`);
      }

      // Test self-referral prevention (manipulation check)
      console.log('[Test Referral] Attempting self-referral (manipulation check)...');
      const selfRegResponse = await fetch(`http://localhost:${TEST_PORT}/api/me?startParam=ref_${refereeId}`, {
        headers: {
          'x-mock-telegram-id': refereeId,
        },
      });
      const selfRegData = (await selfRegResponse.json()) as any;
      if (selfRegData.referredById !== refereeId) {
        console.log('✅ PASS: Self-referral blocked. referredById remains unchanged/correct.');
      } else {
        throw new Error('FAIL: User was able to refer themselves!');
      }

      // Verify friends leaderboard endpoint
      console.log('[Test Referral] Fetching friends leaderboard for referrer...');
      const friendsResponse = await fetch(`http://localhost:${TEST_PORT}/api/friends`, {
        headers: {
          'x-mock-telegram-id': referrerId,
        },
      });
      const friendsList = (await friendsResponse.json()) as any[];
      if (friendsResponse.status === 200 && friendsList.length === 1 && friendsList[0].telegramId === refereeId) {
        console.log('✅ PASS: Friends list returned correct referee user.');
      } else {
        throw new Error('FAIL: Friends list endpoint failed or returned incorrect list.');
      }

      // 5. Cleanup cheater status so developer is not blocked in local browser
      console.log('\n--- Cleanup: Restoring Mock User Account ---');
      await db.updateUser(MOCK_TELEGRAM_USER.telegramId, {
        flaggedAsCheater: false,
        balance: 1000,
        referredById: null,
        clicksCount: 0,
      });
      await db.deleteUser(refereeId);
      console.log('[Cleanup] Reset mock user cheater flag, set balance to 1,000 and cleaned up referee user.');

      console.log('\n=========================================');
      console.log('🎉 ALL SECURITY & ANTI-CHEAT TESTS PASSED!');
      console.log('=========================================');
    } catch (error: any) {
      console.error('\n❌ TEST SUITE FAILED:', error.message);
      process.exitCode = 1;
    } finally {
      // Shutdown test server
      server.close(() => {
        console.log('[Test Server] Shut down. Exiting test suite.');
        process.exit();
      });
    }
  });
}

runTests();
