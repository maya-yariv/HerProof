export async function downloadElementAsPdf(element) {
  await document.fonts.ready;
  const { default: html2pdf } = await import('html2pdf.js');

  await html2pdf()
    .set({
      margin: 12,
      filename: 'HerProof-recommendations.pdf',
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', scrollY: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'] },
    })
    .from(element)
    .save();
}
