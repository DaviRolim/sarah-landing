import type { Firestore } from 'firebase/firestore';

/**
 * Áudios gravados nos formulários de onboarding.
 *
 * Ficam no próprio Firestore (e não no Storage, que exige o plano pago):
 * cada áudio é dividido em pedaços de até ~700 KB, um documento por pedaço,
 * porque um documento do Firestore aceita no máximo 1 MB.
 */
export const AUDIOS_COLLECTION = 'onboarding_audios';

/** Duração máxima de cada gravação, em segundos. */
export const AUDIO_MAX_SECONDS = 5 * 60;

const CHUNK_BYTES = 700_000;
/** Pedaços por gravação no Firestore: um lote aceita até 10 MB. */
const CHUNKS_PER_BATCH = 10;

export type AudioRef = { id: string; mimeType: string; duration: number; chunks: number };

/** Formato de gravação que o navegador suporta (Chrome/Firefox: webm, Safari: mp4). */
export function pickAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
}

export const canRecordAudio = () =>
  typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

export const audioExtension = (mimeType: string) =>
  mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm';

export const formatDuration = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export async function uploadAudio(
  db: Firestore,
  meta: { slug: string; question: string },
  blob: Blob,
  duration: number,
): Promise<AudioRef> {
  const { collection, doc, writeBatch, Bytes, serverTimestamp } = await import('firebase/firestore');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const total = Math.max(1, Math.ceil(bytes.length / CHUNK_BYTES));
  const col = collection(db, AUDIOS_COLLECTION);
  const id = doc(col).id;
  const mimeType = blob.type || 'audio/webm';

  for (let start = 0; start < total; start += CHUNKS_PER_BATCH) {
    const batch = writeBatch(db);
    for (let i = start; i < Math.min(total, start + CHUNKS_PER_BATCH); i++) {
      batch.set(doc(col, `${id}_${i}`), {
        audioId: id,
        index: i,
        total,
        mimeType,
        slug: meta.slug,
        question: meta.question,
        data: Bytes.fromUint8Array(bytes.subarray(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES)),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }

  return { id, mimeType, duration: Math.round(duration), chunks: total };
}

/** Junta os pedaços de volta em um arquivo de áudio (só o admin tem permissão de leitura). */
export async function fetchAudio(db: Firestore, ref: AudioRef): Promise<Blob> {
  const { collection, getDocs, query, where } = await import('firebase/firestore');
  const snap = await getDocs(query(collection(db, AUDIOS_COLLECTION), where('audioId', '==', ref.id)));
  const parts = snap.docs.map((d) => d.data()).sort((a, b) => a.index - b.index);
  if (parts.length !== ref.chunks) throw new Error(`Áudio incompleto: ${parts.length} de ${ref.chunks} partes.`);
  return new Blob(
    parts.map((p) => p.data.toUint8Array()),
    { type: ref.mimeType },
  );
}
