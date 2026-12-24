import {spawn} from 'node:child_process';
const input=process.argv.slice(2);
const args=input.filter(arg => arg !== '--strictPort').map(arg => arg === '--host' ? '--hostname' : arg);
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','dev',...args],{stdio:'inherit'});
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>child.kill(signal));
child.on('exit',code=>process.exit(code??0));
