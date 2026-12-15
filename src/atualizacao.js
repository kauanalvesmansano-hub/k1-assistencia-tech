// Atualização automática: confere a última versão publicada no GitHub, baixa o APK e abre o instalador.
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';

export const BUILD_ATUAL = Number(process.env.EXPO_PUBLIC_BUILD || 0);
const REPO = 'kauanalvesmansano-hub/k1-assistencia-tech';

export async function verificarAtualizacao() {
  if (Platform.OS !== 'android' || !BUILD_ATUAL) return null;
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=5`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) return null;
    const lista = await r.json();
    let melhor = null;
    for (const rel of lista) {
      const n = Number((String(rel.tag_name).match(/build(\d+)/) || [])[1] || 0);
      const apk = (rel.assets || []).find((a) => a.name.endsWith('.apk'));
      if (apk && n > BUILD_ATUAL && (!melhor || n > melhor.build)) melhor = { build: n, url: apk.browser_download_url, tamanho: apk.size };
    }
    return melhor;
  } catch (e) { return null; }
}

export async function instalarAtualizacao(nova, aoProgresso) {
  const destino = FileSystem.cacheDirectory + `k1-build${nova.build}.apk`;
  const dl = FileSystem.createDownloadResumable(nova.url, destino, {}, (p) => {
    if (aoProgresso && p.totalBytesExpectedToWrite > 0) aoProgresso(p.totalBytesWritten / p.totalBytesExpectedToWrite);
  });
  const info = await FileSystem.getInfoAsync(destino);
  let uri = destino;
  if (!info.exists || (nova.tamanho && info.size !== nova.tamanho)) ({ uri } = await dl.downloadAsync());
  else if (aoProgresso) aoProgresso(1);
  const conteudo = await FileSystem.getContentUriAsync(uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: conteudo,
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
    type: 'application/vnd.android.package-archive',
  });
}
