import { Platform, Share } from 'react-native';
import { bytesToBase64 } from './reportFiles';

export function resolveExportDirectory(fileSystem) {
  return fileSystem?.cacheDirectory || fileSystem?.documentDirectory || null;
}

export function mimeTypeForKind(kind) {
  return kind === 'pdf'
    ? 'application/pdf'
    : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
}

export async function saveExportFile(fileSystem, filename, bytes) {
  const candidates = [fileSystem?.cacheDirectory, fileSystem?.documentDirectory].filter(Boolean);
  if (candidates.length === 0) {
    throw new Error('Direktori penyimpanan tidak tersedia.');
  }

  let lastError = null;
  const content = bytesToBase64(bytes);

  for (const rawDir of candidates) {
    const directory = rawDir.endsWith('/') ? rawDir : `${rawDir}/`;
    const uri = `${directory}${filename}`;
    try {
      if (typeof fileSystem.makeDirectoryAsync === 'function') {
        await fileSystem.makeDirectoryAsync(directory, { intermediates: true });
      }
      await fileSystem.writeAsStringAsync(uri, content, {
        encoding: fileSystem.EncodingType?.Base64 ?? 'base64',
      });
      return uri;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error('Gagal menyimpan berkas laporan.');
}

export async function downloadExportFile(fileSystem, filename, bytes, mimeType) {
  if (Platform.OS === 'web' && typeof document !== 'undefined' && typeof Blob !== 'undefined') {
    const blob = new Blob([bytes], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Jangan revoke sekarang: layar konfirmasi masih memakai URL ini untuk bagikan/unduh ulang.
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return { uri: url, savedToDevice: true };
  }

  const cacheUri = await saveExportFile(fileSystem, filename, bytes);

  if (Platform.OS === 'android' && fileSystem?.StorageAccessFramework) {
    const saf = fileSystem.StorageAccessFramework;
    const initialUri =
      typeof saf.getUriForDirectoryInRoot === 'function'
        ? saf.getUriForDirectoryInRoot('Download')
        : undefined;
    const permissions = await saf.requestDirectoryPermissionsAsync(initialUri);
    if (permissions?.granted && permissions?.directoryUri) {
      const safUri = await saf.createFileAsync(permissions.directoryUri, filename, mimeType);
      await saf.writeAsStringAsync(safUri, bytesToBase64(bytes), {
        encoding: fileSystem.EncodingType?.Base64 ?? 'base64',
      });
      return { uri: cacheUri, safUri, savedToDevice: true };
    }
    return { uri: cacheUri, savedToDevice: false };
  }

  if (Platform.OS === 'ios') {
    try {
      await Share.share({ title: filename, url: cacheUri });
      return { uri: cacheUri, savedToDevice: true };
    } catch {
      return { uri: cacheUri, savedToDevice: false };
    }
  }

  return { uri: cacheUri, savedToDevice: false };
}
