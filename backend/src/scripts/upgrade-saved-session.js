import { connectDatabase,disconnectDatabase } from '../config/database.js';
import { inspectLegacySession,upgradeLegacySession } from '../services/legacy-session-upgrade.js';
let text='';
for await (const part of process.stdin) { text+=part; if(text.length>4096)throw new Error('Input too large.'); }
const input=JSON.parse(text);text='';
if(typeof input.refreshToken!=='string')throw new Error('Saved refresh token required.');
await connectDatabase(undefined,{autoIndex:false,autoCreate:false});
try {
  if(process.argv.includes('--apply')) {
    if(process.env.CONFIRM_LOCAL_SESSION_UPGRADE!=='yes')throw new Error('Explicit operator confirmation required.');
    // Stdout is a private redirected pipe to DPAPI helper, never a terminal or log.
    process.stdout.write(JSON.stringify(await upgradeLegacySession(input.refreshToken)));
  } else {
    const {user,record}=await inspectLegacySession(input.refreshToken);
    process.stdout.write(JSON.stringify({valid:true,role:user.role,mustChangePassword:user.mustChangePassword,mfaEnabled:user.mfaEnabled,expiresAt:record.expiresAt}));
  }
} catch(error) {
  process.stderr.write(JSON.stringify({code:error.code||'SESSION_UPGRADE_FAILED',message:error.message}));process.exitCode=1;
} finally { await disconnectDatabase(); }
