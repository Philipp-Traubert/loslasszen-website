import { jsPDF } from 'jspdf';
import paper from '../assets/b67594e9b3c439245fdadadaacf25076d0420eda Large.jpeg';
import branch from '../assets/branch-transparent.webp';
import logo from '../assets/logo.png';
import font from '../assets/TenorSans-Regular.ttf?url';

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('Bild konnte nicht geladen werden'));
  image.src = src;
});

async function background() {
  const [paperImage, branchImage, logoImage] = await Promise.all([loadImage(paper), loadImage(branch), loadImage(logo)]);
  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('PDF-Gestaltung konnte nicht geladen werden');
  ctx.fillStyle = '#faf9f6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = .14;
  const paperHeight = canvas.width * paperImage.height / paperImage.width;
  for (let y = 0; y < canvas.height; y += paperHeight) ctx.drawImage(paperImage, 0, y, canvas.width, paperHeight);
  ctx.globalAlpha = .2;
  ctx.drawImage(branchImage, -65, 110, 900, 900 * branchImage.height / branchImage.width);
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, .13)';
  ctx.shadowBlur = 35;
  ctx.shadowOffsetY = 9;
  ctx.fillStyle = 'rgba(255, 255, 255, .87)';
  ctx.beginPath();
  ctx.roundRect(78, 80, 1084, 1460, 24);
  ctx.fill();
  ctx.restore();
  const logoWidth = 210;
  ctx.drawImage(logoImage, (canvas.width - logoWidth) / 2, 1580, logoWidth, logoWidth * logoImage.height / logoImage.width);
  return canvas.toDataURL('image/jpeg', .92);
}

export async function makeReflectionPdf(questions: string[], answers: string[], date: string) {
  const [image, fontBytes] = await Promise.all([background(), fetch(font).then((response) => {
    if (!response.ok) throw new Error('Schrift konnte nicht geladen werden');
    return response.arrayBuffer();
  })]);
  const bytes = new Uint8Array(fontBytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  pdf.addFileToVFS('TenorSans.ttf', btoa(binary));
  pdf.addFont('TenorSans.ttf', 'TenorSans', 'normal');
  pdf.setFont('TenorSans');
  let y = 0;
  const addPage = (first: boolean) => {
    if (!first) pdf.addPage();
    pdf.addImage(image, 'JPEG', 0, 0, 210, 297, 'reflection-background');
    pdf.setTextColor(45, 37, 38);
    pdf.setFontSize(first ? 23 : 17);
    pdf.text(first ? 'Deine Notizen' : 'Deine Notizen · Fortsetzung', 25, 32);
    y = 51;
    if (first && date) {
      const [year, month, day] = date.split('-');
      pdf.setFontSize(9);
      pdf.setTextColor(105, 75, 79);
      pdf.text(`Datum der Sitzung: ${day}.${month}.${year}`, 25, 43);
      y += 5;
    }
  };
  addPage(true);
  const blocks = questions.map((question, i) => {
    pdf.setFontSize(10);
    const questionLines: string[] = pdf.splitTextToSize(question, 160);
    pdf.setFontSize(11);
    const answerLines: string[] = pdf.splitTextToSize(answers[i].trim() || '–', 160);
    return { questionLines, answerLines };
  });
  const textHeight = blocks.reduce((sum, block) => sum + block.questionLines.length * 5 + block.answerLines.length * 5.5 + 3, 0);
  const gap = Math.max(8, Math.min(20, (255 - y - textHeight) / blocks.length));
  for (const { questionLines, answerLines } of blocks) {
    if (y + questionLines.length * 5 + 10 > 255) addPage(false);
    pdf.setDrawColor(225, 214, 214);
    pdf.setLineWidth(.2);
    pdf.line(25, y - 5, 185, y - 5);
    pdf.setTextColor(72, 49, 52);
    pdf.setFontSize(10);
    for (const line of questionLines) { pdf.text(line, 25, y); y += 5; }
    y += 3;
    pdf.setTextColor(45, 37, 38);
    pdf.setFontSize(11);
    for (const line of answerLines) {
      if (y > 255) { addPage(false); pdf.setFontSize(11); }
      pdf.text(line, 25, y);
      y += 5.5;
    }
    y += gap;
  }
  return pdf.output('blob');
}
