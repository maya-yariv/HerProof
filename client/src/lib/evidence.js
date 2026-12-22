import JSZip from 'jszip';

export async function createEvidenceZip(proof) {
  const zip = new JSZip();
  const folder = zip.folder('HerProof');
  if (proof) folder.file(proof.name, proof);
  return zip.generateAsync({ type: 'blob' });
}
