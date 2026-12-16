import { execFile } from 'node:child_process';
import { realpath } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { promisify } from 'node:util';
import { BoardRejection } from './board.mjs';

/** Git subdirectories of the same worktree share a writer key. A non-Git workspace uses its real directory. */
export async function checkoutIdentity(cwd){
  try {
    if(typeof cwd!=='string'||!isAbsolute(cwd))throw Error('Not an absolute workspace path');
    const directory=await realpath(cwd);
    let root;
    try {
      const result=await promisify(execFile)('git',['-C',directory,'rev-parse','--show-toplevel'],{
        // Avoid environment overrides of repository identity. Git's native local discovery does not need network.
        env:{PATH:process.env.PATH??'/usr/bin:/bin',LC_ALL:'C',GIT_CONFIG_NOSYSTEM:'1',
          GIT_CONFIG_GLOBAL:'/dev/null',GIT_TERMINAL_PROMPT:'0'},
        encoding:'utf8',timeout:2000,maxBuffer:16384,
      });
      root=result.stdout.replace(/\r?\n$/,'');
    } catch (error) {
      if(error.code===128&&/not a git repository/.test(error.stderr??''))return directory;
      throw error;
    }
    if(!isAbsolute(root))throw Error('Git did not identify a worktree');
    return await realpath(root);
  } catch {
    throw new BoardRejection('Could not establish the checkout identity. Check the workspace directory and Git before running.');
  }
}
