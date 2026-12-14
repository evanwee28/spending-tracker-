import { cp,rm } from 'node:fs/promises';
await rm('docs',{recursive:true,force:true});
await cp('dist','docs',{recursive:true});
