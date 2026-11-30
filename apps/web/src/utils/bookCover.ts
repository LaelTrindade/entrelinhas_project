export function generateBookCover(title: string, author: string, colorHex = '#174A68'): string {
  const safeTitle = title.slice(0, 34);
  const safeAuthor = author.slice(0, 30);

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="300" height="420" viewBox="0 0 300 420">
      <rect width="300" height="420" rx="12" fill="${colorHex}" />
      <rect x="18" y="18" width="264" height="384" rx="8" fill="none" stroke="#FFFFFF" stroke-opacity="0.25" stroke-width="2" />
      <rect x="0" y="0" width="16" height="420" fill="#000000" fill-opacity="0.18" />
      <text x="36" y="72" fill="#EAF3F8" font-family="Arial, sans-serif" font-size="12" font-weight="bold" letter-spacing="2">DOMÍNIO PÚBLICO</text>
      <foreignObject x="36" y="105" width="228" height="170">
        <div xmlns="http://www.w3.org/1999/xhtml" style="color:#FFFFFF; font-family:Arial, sans-serif; font-size:24px; font-weight:700; line-height:1.25; word-wrap:break-word;">
          ${safeTitle}
        </div>
      </foreignObject>
      <line x1="36" y1="315" x2="110" y2="315" stroke="#EAF3F8" stroke-width="3" stroke-opacity="0.6" />
      <text x="36" y="348" fill="#EAF3F8" font-family="Arial, sans-serif" font-size="15" font-weight="500">${safeAuthor}</text>
      <text x="36" y="382" fill="#FFFFFF" fill-opacity="0.65" font-family="Arial, sans-serif" font-size="11">Acervo Entrelinhas</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}