import {spawnSync} from 'node:child_process';
const result=spawnSync(process.execPath,['--test','tests/card-ledger-db.test.mjs'],{stdio:'inherit'});
process.exitCode=result.status ?? 1;
