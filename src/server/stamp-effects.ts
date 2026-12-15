import { pool } from "@/server/db";
import { getMemberById, type ProgramChange } from "@/server/loyalty";
import { sendStampAddedPush } from "@/server/push-notifications";
import { syncWalletPasses } from "@/server/wallet";

const BATCH_SIZE = 5;
const MAX_ATTEMPTS = 10;
type Job = { member_id: string; version: number; attempts: number };

// Slow external calls that run after the staff member already has the new balance.
// The push is best effort; wallet updates stay queued until they succeed.
export async function runStampEffects(push?: { memberId: string; stamps: number; programs: ProgramChange[] }) {
  const results = await Promise.allSettled([
    processWalletQueue(),
    push ? sendStampAddedPush(push.memberId, push.stamps, push.programs) : Promise.resolve(),
  ]);
  for (const result of results) if (result.status === "rejected") console.error("Stamp side effect failed", result.reason);
}

export async function processWalletQueue() {
  // The lock outlives the provider timeouts, and frees the job if this process dies midway.
  const jobs = await pool.query<Job>(
    `UPDATE wallet_sync_queue SET locked_until = now() + interval '2 minutes', attempts = attempts + 1
     WHERE member_id IN (
       SELECT member_id FROM wallet_sync_queue
       WHERE next_attempt_at <= now() AND (locked_until IS NULL OR locked_until < now())
       ORDER BY next_attempt_at LIMIT $1 FOR UPDATE SKIP LOCKED
     ) RETURNING member_id, version, attempts`, [BATCH_SIZE],
  );
  await Promise.all(jobs.rows.map(processJob));
}

async function processJob(job: Job) {
  let version = job.version;
  try {
    for (;;) {
      const member = await getMemberById(job.member_id);
      if (member) await syncWalletPasses(member);
      const done = await pool.query("DELETE FROM wallet_sync_queue WHERE member_id = $1 AND version = $2", [job.member_id, version]);
      if (done.rowCount) return;
      // New stamps arrived during the update: send the newer balance before releasing the job.
      const current = await pool.query<{ version: number }>(
        "UPDATE wallet_sync_queue SET locked_until = now() + interval '2 minutes' WHERE member_id = $1 RETURNING version", [job.member_id],
      );
      if (!current.rowCount) return;
      version = current.rows[0].version;
    }
  } catch (error) {
    console.error(`Wallet sync failed (attempt ${job.attempts})`, error);
    if (job.attempts >= MAX_ATTEMPTS) {
      await pool.query("DELETE FROM wallet_sync_queue WHERE member_id = $1 AND version = $2", [job.member_id, version]);
    }
    const delaySeconds = Math.min(3600, 30 * 2 ** (job.attempts - 1));
    await pool.query(
      "UPDATE wallet_sync_queue SET locked_until = NULL, next_attempt_at = now() + make_interval(secs => $2) WHERE member_id = $1",
      [job.member_id, delaySeconds],
    );
  }
}
