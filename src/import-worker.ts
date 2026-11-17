import { importFiles } from './domain/import-files';

self.onmessage = async (event: MessageEvent<{ files: File[]; demo: boolean }>) => {
  try { self.postMessage({ result: await importFiles(event.data.files, event.data.demo) }); }
  catch (error) { self.postMessage({ error: error instanceof Error ? error.message : String(error) }); }
};
