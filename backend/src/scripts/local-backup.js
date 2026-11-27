import { backupLocalDatabase, restoreLocalDatabase } from '../services/local-backup.js';
const action = process.argv[2];
if (!['backup', 'restore'].includes(action)) throw new Error('Kullanım: node src/scripts/local-backup.js backup|restore');
const options = { uri: process.env.LOCAL_BACKUP_MONGODB_URI, directory: process.env.LOCAL_BACKUP_DIRECTORY,
  toolsDirectory: process.env.MONGODB_TOOLS_DIRECTORY, storageRoot: process.env.LOCAL_BACKUP_STORAGE_DIRECTORY,
  quiesced: process.env.CONFIRM_WRITERS_STOPPED === 'yes' };
if (!options.uri || !options.directory || !options.toolsDirectory) throw new Error('LOCAL_BACKUP_MONGODB_URI, LOCAL_BACKUP_DIRECTORY, MONGODB_TOOLS_DIRECTORY gerekli.');
console.log(JSON.stringify(await (action === 'backup' ? backupLocalDatabase(options) : restoreLocalDatabase(options)), null, 2));
